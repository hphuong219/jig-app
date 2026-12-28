#!/usr/bin/env python3
"""guard_chu.py — PreToolUse Agent: chủ màn chỉ được LÀM sau khi người dùng đã thấy kết quả XÉT và trả lời.

Vì sao (thử 1/12/2026, 4 phiên thật): CLAUDE.md dặn «XÉT → hỏi người dùng → LÀM», nhưng khi người dùng
nói «sửa đi» thì cả 4 phiên thường giao chủ màn «tìm nguyên nhân rồi sửa», bỏ qua cổng. Luật chữ thua lời
người dùng; ở đây máy chặn.

Áp cho agent có tên trong `[[chu]]` của `.shield/chu.toml` (không áp cho lead, lăng kính, agent chung):
  · đề bài phải có dòng `Kiểu: XÉT` hoặc `Kiểu: LÀM`, không có thì chặn;
  · `Kiểu: XÉT` thì cho qua;
  · `Kiểu: LÀM` chỉ cho qua khi trong transcript của phiên có một lần gọi XÉT đúng chủ đó, và SAU lần gọi
    đó có một tin nhắn thật của người dùng (không tính kết quả công cụ, thông báo `<task-notification>`,
    hay tin nhắn meta).
Hook không hiểu người dùng có gật hay không. Nó chỉ bảo đảm phiên đã dừng lại và người dùng đã lên tiếng.
"""
from __future__ import annotations

import json
import re
import sys
import tomllib
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

KIEU_RE = re.compile(r"Kiểu\W{0,4}\s*(XÉT|LÀM)", re.I)


def kieu(de: str) -> str | None:
    """vd: "Kiểu: XÉT — chỉ chẩn đoán" → "XÉT"; "**Kiểu:** LÀM MỘT AC" → "LÀM"; "sửa đi" → None"""
    m = KIEU_RE.search(unicodedata.normalize("NFC", de or ""))
    return m.group(1).upper() if m else None


def chu_man(root: Path) -> set[str]:
    p = root / ".shield" / "chu.toml"
    if not p.exists():
        return set()
    try:
        return {c["ten"] for c in tomllib.loads(p.read_text(encoding="utf-8")).get("chu", [])}
    except Exception:
        return set()


def _loi_nguoi_dung(e: dict) -> bool:
    """Tin nhắn người dùng gõ thật, không phải kết quả công cụ hay thông báo máy chèn vào."""
    if e.get("type") != "user" or e.get("isMeta") or e.get("isCompactSummary") or e.get("toolUseResult") is not None:
        return False
    c = (e.get("message") or {}).get("content")
    if isinstance(c, str):
        chu = c.strip()
    elif isinstance(c, list):
        if any(isinstance(x, dict) and x.get("type") == "tool_result" for x in c):
            return False
        chu = " ".join(x.get("text", "") for x in c if isinstance(x, dict) and x.get("type") == "text").strip()
    else:
        return False
    return bool(chu) and not chu.startswith("<")


def da_hoi_nguoi_dung(transcript: list[dict], ten: str) -> tuple[bool, str]:
    """(được LÀM?, lý do). Cần: một lần gọi XÉT `ten`, rồi một tin nhắn thật của người dùng sau nó."""
    xet_cuoi = None
    for i, e in enumerate(transcript):
        if e.get("type") != "assistant":
            continue
        for x in (e.get("message") or {}).get("content") or []:
            if (isinstance(x, dict) and x.get("type") == "tool_use" and x.get("name") in ("Agent", "Task")
                    and (x.get("input") or {}).get("subagent_type") == ten
                    and kieu((x.get("input") or {}).get("prompt", "")) == "XÉT"):
                xet_cuoi = i
    if xet_cuoi is None:
        return False, f"phiên này chưa gọi `{ten}` ở kiểu XÉT"
    if not any(_loi_nguoi_dung(e) for e in transcript[xet_cuoi + 1:]):
        return False, "người dùng chưa trả lời sau lần XÉT"
    return True, ""


def doc_transcript(path: str | None) -> list[dict]:
    if not path or not Path(path).exists():
        return []
    out = []
    for l in Path(path).read_text(encoding="utf-8").splitlines():
        try:
            out.append(json.loads(l))
        except json.JSONDecodeError:
            continue
    return out


def main() -> None:
    payload = C.read_payload()
    if payload.get("tool_name") not in ("Agent", "Task"):
        C.allow()
    root = C.find_root(payload)
    if root is None:
        C.allow()
    vao = payload.get("tool_input") or {}
    ten = vao.get("subagent_type")
    if ten not in chu_man(root):
        C.allow()
    k = kieu(vao.get("prompt", ""))
    if k is None:
        C.log_fire(root, "guard_chu", "block", f"{ten}: thiếu Kiểu", payload)
        C.block([f"guard_chu: đề bài cho `{ten}` phải có dòng `Kiểu: XÉT — chỉ chẩn đoán, KHÔNG sửa mã` "
                 "hoặc `Kiểu: LÀM MỘT AC`.",
                 "Việc mới thì bắt đầu bằng XÉT: chủ màn chẩn đoán, bạn đưa người dùng nguyên nhân, AC và cỡ, "
                 "rồi chờ người dùng trả lời."])
    if k == "XÉT":
        C.allow()
    ok, ly_do = da_hoi_nguoi_dung(doc_transcript(payload.get("transcript_path")), ten)
    if not ok:
        C.log_fire(root, "guard_chu", "block", f"{ten}: LÀM khi {ly_do}", payload)
        C.block([f"guard_chu: chưa được LÀM với `{ten}`, vì {ly_do}.",
                 f"Gọi `{ten}` ở kiểu XÉT, đưa người dùng nguyên nhân, AC và cỡ, rồi DỪNG chờ người dùng trả lời. "
                 "Lời ban đầu có chữ «sửa đi» không tính là đã duyệt.",
                 "Phiên lead mở lại sau khi Q2 đã duyệt: gọi XÉT một lần để chủ xác nhận plan còn đúng với mã, rồi hỏi lại."])
    C.allow()


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""guard_giao.py — PreToolUse Agent, SendMessage: lời giao LÀM phải giữ nguyên ý người dùng và có điểm dừng.

Vì sao (28/12/2026, AC-793): phiên điều phối tự nới điều người dùng đã duyệt rồi mở thêm hai vòng, dù
CLAUDE.md đã có luật dừng. Luật chữ bị quên; ở đây máy chặn.

Áp cho lời có `Kiểu: LÀM` gửi chủ màn hay QC (Agent), hoặc gửi tiếp cho một agent (SendMessage):
  · `Nguyên lời:` có câu trong «…» người dùng đã gõ thật, hoặc đã được BA chép lại;
  · `Xong khi:` và `Dừng khi:` có nội dung;
  · giao lại cùng AC cho cùng agent (vòng 2): thêm `Hậu quả:` nếu không sửa;
  · từ vòng 3: người dùng phải lên tiếng sau vòng trước.
Hook chỉ biết mục có mặt hay không, không biết viết đúng hay sai. Vòng chỉ đếm trong một phiên.
"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
from guard_chu import KIEU_RE, chu_man, kieu  # noqa: E402

QC = "jig-svc-qc"


def gon(s: str) -> str:
    """vd: "Sửa  ĐI\\n nhé" → "sửa đi nhé" """
    return " ".join(unicodedata.normalize("NFC", s or "").lower().split())


def muc(de: str, ten: str) -> str:
    """Nội dung sau `ten:` tới hết dòng. vd: ("**Dừng khi:** quá 1 giờ", "Dừng khi") → "quá 1 giờ" """
    m = re.search(rf"^[\W_]*{ten}[^\S\n]*[*_`]*[^\S\n]*:[*_`]*[^\S\n]*(.*)$", unicodedata.normalize("NFC", de), re.I | re.M)
    return m.group(1).strip() if m else ""


def ac(de: str) -> str:
    """AC của lời giao: ưu tiên dòng Kiểu. vd: "Kiểu: LÀM — KIỂM AC-7" → "AC-7"; không có → "" """
    de = unicodedata.normalize("NFC", de)
    m = KIEU_RE.search(de)
    dong = de[m.start():].split("\n", 1)[0] if m else ""
    t = re.search(r"AC-\d+", dong) or re.search(r"AC-\d+", de)
    return t.group(0) if t else ""


def loi_nguoi(e: dict) -> str:
    """Chữ người dùng gõ thật; tin của agent, thông báo máy và bản tóm tắt → "" """
    if e.get("type") != "user" or (e.get("origin") or {}).get("kind") != "human":
        return ""
    c = (e.get("message") or {}).get("content")
    if isinstance(c, list):
        c = " ".join(x.get("text", "") for x in c if isinstance(x, dict) and x.get("type") == "text")
    return c if isinstance(c, str) else ""


def doc(path: str | None) -> tuple[list[tuple[int, str]], list[tuple[int, str, str]]]:
    """(lời người dùng, các lần giao LÀM đã gửi được: vị trí, agent, AC). Đọc từng dòng vì transcript có thể rất lớn."""
    loi, giao, xong, ten = [], {}, set(), {}
    if not path or not Path(path).exists():
        return loi, []
    with open(path, encoding="utf-8") as f:
        for i, l in enumerate(f):
            if not ('"human"' in l or '"tool_result"' in l or '"Agent"' in l or '"Task"' in l or '"SendMessage"' in l):
                continue
            try:
                e = json.loads(l)
            except json.JSONDecodeError:
                continue
            if t := loi_nguoi(e):
                loi.append((i, gon(t)))
            for x in ((e.get("message") or {}).get("content") or []):
                if not isinstance(x, dict):
                    continue
                if x.get("type") == "tool_use" and x.get("name") in ("Agent", "Task", "SendMessage"):
                    v = x.get("input") or {}
                    giao[x.get("id")] = (i, v.get("subagent_type") or v.get("to") or "", v.get("prompt") or v.get("message") or "")
                elif x.get("type") == "tool_result" and x.get("tool_use_id") in giao and not x.get("is_error"):
                    xong.add(x["tool_use_id"])
                    r = e.get("toolUseResult")
                    if isinstance(r, dict) and r.get("agentId"):
                        ten[r["agentId"]] = giao[x["tool_use_id"]][1]
    return loi, [(i, ten.get(a, a), ac(d)) for k, (i, a, d) in giao.items()
                 if k in xong and isinstance(d, str) and kieu(d) == "LÀM"] + [(-1, k, v) for k, v in ten.items()]


def co_that(root: Path, cau: list[str], loi: list[tuple[int, str]]) -> bool:
    """Có ít nhất một câu trích là lời người dùng, trong phiên này hoặc trong sổ BA và trang yêu cầu."""
    cau = [g for c in cau if len(g := gon(c)) >= 2]
    if any(g in t for g in cau for _, t in loi):
        return True
    so = [root / ".claude/agent-memory/jig-svc-ba/loi-noi.md", *(root / "docs/prds").glob("**/yeu-cau.md")]
    return any(len(g) >= 8 and g in gon(p.read_text(encoding="utf-8")) for p in so if p.exists() for g in cau)


def thieu(root: Path, de: str, ai: str, transcript: str | None) -> list[str]:
    loi, truoc = doc(transcript)
    ten = {k: v for i, k, v in truoc if i == -1}
    ai = ten.get(ai, ai)
    out = []
    cau = re.findall(r"«([^»]+)»", muc(de, "Nguyên lời"))
    if not cau:
        out.append("`Nguyên lời:` câu người dùng đã duyệt, chép nguyên văn trong «…»")
    elif not co_that(root, cau, loi):
        out.append("`Nguyên lời:` không câu nào khớp lời người dùng đã gõ; chép lại, đừng diễn đạt lại")
    for m in ("Xong khi", "Dừng khi"):
        if len(muc(de, m)) < 8:
            out.append(f"`{m}:` điều kiện cụ thể, trên cùng dòng")
    cu = [i for i, a, k in truoc if i >= 0 and a == ai and k and k == ac(de)]
    if cu and len(muc(de, "Hậu quả")) < 8:
        out.append(f"`Hậu quả:` đây là vòng {len(cu) + 1} của {ac(de)}; không sửa thì người dùng mất gì? Không đáng thì hẹn bản kế")
    if len(cu) >= 2 and not any(i > cu[-1] for i, _ in loi):
        out.append(f"vòng {len(cu) + 1} của {ac(de)}: dừng, báo người dùng hậu quả và chi phí, chờ họ trả lời")
    return out


def main() -> None:
    p = C.read_payload()
    v = p.get("tool_input") or {}
    root = C.find_root(p)
    if root is None or p.get("tool_name") not in ("Agent", "Task", "SendMessage"):
        C.allow()
    gui = p["tool_name"] == "SendMessage"
    ai, de = (v.get("to"), v.get("message")) if gui else (v.get("subagent_type"), v.get("prompt"))
    if not isinstance(de, str) or kieu(de) != "LÀM" or (not gui and ai not in chu_man(root) | {QC}):
        C.allow()
    if t := thieu(root, de, ai or "", p.get("transcript_path")):
        C.log_fire(root, "guard_giao", "block", f"{ai}: " + "; ".join(t), p)
        C.block(["guard_giao: lời giao LÀM còn thiếu:", *("- " + x for x in t)])
    C.log_fire(root, "guard_giao", "allow", f"{ai}: {ac(de)}", p)
    C.allow()


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""guard_dod.py — Stop: không được đóng lượt khi sổ đã bị sửa tay khác máy.

Chặn khi khối `<!-- shield:gate -->…<!-- /shield:gate -->` trong STATE.md khác pack/<vòng>/GATE.md,
hoặc debt.jsonl có sự kiện `close` không kèm `receipt`. `stop_hook_active` thì cho qua để không lặp.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

BLOCK_RE = re.compile(r"<!--\s*shield:gate\s*-->(.*?)<!--\s*/shield:gate\s*-->", re.S)


def norm(s: str) -> str:
    return "\n".join(ln.rstrip() for ln in s.strip().splitlines())


def state_block(root: Path) -> str | None:
    """Nội dung khối shield:gate trong STATE.md, None nếu không có.
    vd: STATE.md có khối chứa "AD-7 | DA_KIEM" → "AD-7 | DA_KIEM"
    """
    p = root / "STATE.md"
    if not p.exists():
        return None
    m = BLOCK_RE.search(p.read_text(encoding="utf-8", errors="ignore"))
    return m.group(1) if m else None


def bad_closes(root: Path) -> list[str]:
    """ID nợ có `close` thiếu receipt trong debt.jsonl.
    vd: {"op":"close","id":"D-07"} → ["D-07"]
    """
    p = C.state_dir(root) / "debt.jsonl"
    out = []
    if not p.exists():
        return out
    for ln in p.read_text(encoding="utf-8").splitlines():
        try:
            e = json.loads(ln)
        except Exception:
            continue
        if e.get("op") == "close" and not str(e.get("receipt") or "").strip():
            out.append(str(e.get("id")))
    return out


def main() -> None:
    payload = C.read_payload()
    root = C.find_root(payload)
    if root is None or payload.get("stop_hook_active"):
        C.allow()
    rnd = C.current_round(root)
    reasons: list[str] = []
    blk = state_block(root)
    if blk is not None:
        gate = C.state_dir(root) / "pack" / str(rnd) / "GATE.md"
        if not gate.exists():
            reasons.append("STATE.md có khối shield:gate nhưng chưa có pack/GATE.md, chạy `shield gate` trước.")
        elif norm(blk) != norm(gate.read_text(encoding="utf-8")):
            reasons.append("Khối shield:gate trong STATE.md khác GATE.md mới nhất. Trạng thái không được ghi tay; chạy `shield gate` rồi chép khối máy sinh.")
    bad = bad_closes(root)
    if bad:
        reasons.append(f"debt.jsonl có `close` không kèm receipt: {', '.join(bad)}. Đóng nợ chỉ bằng biên lai.")
    if reasons:
        C.log_fire(root, "guard_dod", "block", " | ".join(reasons), payload)
        C.block_json("\n".join(reasons))
    C.log_fire(root, "guard_dod", "allow", "sổ khớp máy", payload)
    C.allow()


if __name__ == "__main__":
    main()

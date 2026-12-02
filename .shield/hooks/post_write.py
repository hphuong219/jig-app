#!/usr/bin/env python3
"""post_write.py — PostToolUse Write|Edit|MultiEdit: ghi path vừa chạm vào pack/<vòng>/TOUCHED.md.

Không chặn. Vết này nuôi guard_twin (bản song sinh đã chạm chưa) và guard_commit (lần ghi cuối).
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402


def main() -> None:
    payload = C.read_payload()
    root = C.find_root(payload)
    fp = str((payload.get("tool_input") or {}).get("file_path") or "")
    if root is None or not fp:
        C.allow()
    rel = C.rel_path(root, fp)
    rnd = C.current_round(root)
    p = C.pack_dir(root, rnd) / "TOUCHED.md"
    seen = C.touched_set(root, rnd)
    if rel not in seen:
        with p.open("a", encoding="utf-8") as f:
            f.write(f"- {rel}\n")
    C.log_fire(root, "post_write", "allow", rel, payload)
    C.allow()


if __name__ == "__main__":
    main()

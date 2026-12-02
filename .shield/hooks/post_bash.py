#!/usr/bin/env python3
"""post_bash.py — PostToolUse Bash: `make check` chạy qua Bash thì tự ghi bằng chứng CHECK.json.

Đọc tool_response.exit_code (tài liệu hook Claude Code), ghi pack/<vòng>/CHECK.json với hash cây
làm việc, giống `shield check`. Nhờ vậy dev chỉ cần chạy `make check` như thường; guard_commit đọc file này.
Không chặn gì.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

CHECK_RE = re.compile(r"(^|[;&|]\s*)make\s+check\b")


def main() -> None:
    payload = C.read_payload()
    root = C.find_root(payload)
    cmd = str((payload.get("tool_input") or {}).get("command") or "")
    if root is None or not CHECK_RE.search(cmd):
        C.allow()
    resp = payload.get("tool_response") or {}
    code = resp.get("exit_code")
    if code is None:
        # Không có exit code thì không được coi là bằng chứng: chỉ ghi vết.
        C.log_fire(root, "post_bash", "allow", "make check chạy nhưng payload không có exit_code", payload)
        C.allow()
    rnd = C.current_round(root)
    rec = {"cmd": cmd, "exit": int(code), "ts": C.now_iso(), "round": rnd,
           "tree": C.worktree_hash(root), "source": "post_bash"}
    (C.pack_dir(root, rnd) / "CHECK.json").write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
    C.log_fire(root, "post_bash", "allow", f"CHECK.json exit={code}", payload)
    C.allow()


if __name__ == "__main__":
    main()

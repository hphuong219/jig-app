#!/usr/bin/env python3
"""guard_sql.py — PreToolUse Bash: cấm ghi DB tay và ghi không namespace từ lăng kính có ghi.

Chặn `psql` (kể cả qua docker) có UPDATE/DELETE/DROP/TRUNCATE ngoài migrations/.
Khi env SHIELD_LENS là lens `writes = true`, mọi curl/psql ghi phải chứa `namespace` của lens.
"""
from __future__ import annotations

import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

PSQL_RE = re.compile(r"\bpsql\b")
DML_RE = re.compile(r"\b(UPDATE|DELETE|DROP|TRUNCATE)\b", re.I)
MIGRATION_RE = re.compile(r"migrations?/")
CURL_WRITE_RE = re.compile(r"\bcurl\b[^;&|\n]*(?:-X\s*(?:POST|PUT|PATCH|DELETE)|--data\b|-d\s|--json\b|-F\s)", re.I)


def psql_writes(cmd: str) -> bool:
    """psql có DML ngoài migrations không.
    vd: psql -c "DELETE FROM x" → True; psql -f migrations/1.sql → False
    """
    if not PSQL_RE.search(cmd):
        return False
    if MIGRATION_RE.search(cmd) and not DML_RE.search(re.sub(r"-f\s+\S+", "", cmd)):
        return False
    return bool(DML_RE.search(cmd))


def main() -> None:
    payload = C.read_payload()
    root = C.find_root(payload)
    cmd = str((payload.get("tool_input") or {}).get("command") or "")
    if root is None or not cmd:
        C.allow()
    if psql_writes(cmd):
        C.log_fire(root, "guard_sql", "block", "DML tay qua psql", payload)
        C.block(["SQL bị chặn: UPDATE/DELETE/DROP/TRUNCATE tay ngoài migrations/.",
                 "Đổi trạng thái thì đi qua API như người dùng thật, rồi soi kết quả bằng SELECT.",
                 "Migration thì chạy qua `make migrate` hoặc file trong migrations/."])
    lid = os.environ.get("SHIELD_LENS")
    if lid:
        lens = C.lens_by_id(root, lid)
        if lens and lens.get("writes") and (CURL_WRITE_RE.search(cmd) or PSQL_RE.search(cmd)):
            ns = str(lens.get("namespace") or "")
            if ns and ns not in cmd:
                C.log_fire(root, "guard_sql", "block", f"lens {lid} ghi không namespace", payload)
                C.block([f"Lăng kính `{lid}` ghi dữ liệu mà lệnh không chứa namespace `{ns}`.",
                         "Mọi dữ liệu thử phải mang tiền tố namespace để không làm bẩn phép đếm của trục khác.",
                         f"Sửa: thêm `{ns}` vào payload/khoá của lệnh."])
    C.log_fire(root, "guard_sql", "allow", "sạch", payload)
    C.allow()


if __name__ == "__main__":
    main()

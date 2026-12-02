#!/usr/bin/env python3
"""MIG-4 — backfill dữ liệu (UPDATE / DELETE / INSERT … SELECT) trên bảng ĐÃ CÓ ngay trong migration.

Luật (shield/luat/GO-KHOA-NHAT-QUAN.md M4): migration goose chạy trong MỘT transaction lúc pod khởi
động; backfill cả bảng giữ khoá dòng trên toàn bộ dữ liệu suốt transaction đó và chặn ghi của
traffic thật. Dữ liệu lớn chạy job theo lô (LIMIT + vòng lặp, commit từng lô), migration chỉ đổi schema.
Thân `$$ … $$` (trigger plpgsql) không tính. Seed `INSERT … VALUES` không tính.

vd: `UPDATE orders SET status_code = 'PAID' WHERE paid_at IS NOT NULL;` → phát hiện
    `INSERT INTO policies (code) VALUES ('a'), ('b');`                  → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402
from _sql import created_tables, first_line, is_migration, norm, statements  # noqa: E402

DML = re.compile(r"^(?:WITH\b.*?\)\s*)?(?:UPDATE\s+(?:ONLY\s+)?([\w.\"]+)\s+(?:AS\s+\w+\s+)?SET\b"
                 r"|DELETE\s+FROM\s+(?:ONLY\s+)?([\w.\"]+)"
                 r"|INSERT\s+INTO\s+([\w.\"]+)\s*(?:\([^)]*\))?\s*SELECT\b)", re.IGNORECASE)


def scan(path: str, text: str) -> list[Finding]:
    if not path.endswith(".sql") or not is_migration(path, text):
        return []
    stmts = statements(text)
    moi = created_tables(stmts)
    out = []
    for st in stmts:
        m = DML.match(st.text)
        if not m:
            continue
        bang = norm(next(g for g in m.groups() if g))
        if bang in moi:
            continue
        out.append(Finding(path, st.line, first_line(text, st), f"backfill `{bang}` trong migration — giữ khoá dòng suốt transaction khởi động"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "MIG-4", "title": "backfill dữ liệu trên bảng đã có ngay trong migration", "suffixes": (".sql",),
               "fix": "migration chỉ đổi schema; backfill chạy job theo lô (UPDATE … WHERE id IN (SELECT … LIMIT 1000)), idempotent, chạy lại được"})

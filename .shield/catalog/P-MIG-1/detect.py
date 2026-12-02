#!/usr/bin/env python3
"""MIG-1 — `CREATE INDEX` trên bảng ĐÃ CÓ không `CONCURRENTLY` (hoặc CONCURRENTLY trong transaction).

Luật (shield/luat/GO-KHOA-NHAT-QUAN.md M1): `CREATE INDEX` thường giữ khoá SHARE — chặn mọi INSERT/
UPDATE/DELETE suốt lúc dựng index. Bảng đã có dữ liệu phải dùng `CREATE INDEX CONCURRENTLY`, và vì
lệnh đó không chạy được trong transaction, file goose phải có `-- +goose NO TRANSACTION`.
Bảng tạo MỚI trong cùng file thì được miễn (rỗng, chưa ai ghi).

vd: `CREATE INDEX i ON orders (status);` (orders tạo ở migration khác)       → phát hiện
    `CREATE TABLE t (...); CREATE INDEX i ON t (x);`                           → sạch
    `CREATE INDEX CONCURRENTLY i ON orders (x);` thiếu `+goose NO TRANSACTION`  → phát hiện
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402
from _sql import created_tables, first_line, is_migration, norm, statements  # noqa: E402

INDEX = re.compile(r"^CREATE\s+(UNIQUE\s+)?INDEX\s+(CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?[\w\"]*\s*ON\s+(?:ONLY\s+)?([\w.\"]+)",
                   re.IGNORECASE)
NO_TX = re.compile(r"\+goose\s+NO\s+TRANSACTION", re.IGNORECASE)


def scan(path: str, text: str) -> list[Finding]:
    if not path.endswith(".sql") or not is_migration(path, text):
        return []
    stmts = statements(text)
    moi = created_tables(stmts)
    out = []
    for st in stmts:
        m = INDEX.match(st.text)
        if not m:
            continue
        if m.group(2):
            if not NO_TX.search(text):
                out.append(Finding(path, st.line, first_line(text, st), "CONCURRENTLY trong transaction — thiếu `-- +goose NO TRANSACTION`"))
            continue
        if norm(m.group(3)) in moi:
            continue
        out.append(Finding(path, st.line, first_line(text, st), f"CREATE INDEX trên bảng đã có `{norm(m.group(3))}` không CONCURRENTLY — chặn ghi"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "MIG-1", "title": "CREATE INDEX trên bảng đã có không CONCURRENTLY", "suffixes": (".sql",),
               "fix": "CREATE INDEX CONCURRENTLY ở file riêng có `-- +goose NO TRANSACTION`; index unique cho constraint thì ADD CONSTRAINT … USING INDEX"})

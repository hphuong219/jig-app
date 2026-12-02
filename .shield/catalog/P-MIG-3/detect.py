#!/usr/bin/env python3
"""MIG-3 — migration chạm bảng ĐÃ CÓ mà không đặt `lock_timeout`.

Luật (shield/luat/GO-KHOA-NHAT-QUAN.md M3): DDL cần khoá mạnh xếp hàng sau query đang chạy, và MỌI
query tới sau (kể cả SELECT) xếp hàng sau nó — một ALTER chờ 30 giây là 30 giây đứng cả bảng.
`SET lock_timeout` khiến migration tự bỏ cuộc thay vì làm nghẽn traffic; báo một lần mỗi file.

vd: file có `ALTER TABLE orders ADD COLUMN x int;` mà không `SET lock_timeout` → phát hiện (dòng ALTER)
    file mở đầu `SET lock_timeout = '5s';` rồi ALTER                          → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402
from _sql import created_tables, first_line, is_migration, norm, statements  # noqa: E402

DDL = re.compile(r"^(?:ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?([\w.\"]+)"
                 r"|CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?!CONCURRENTLY)(?:IF\s+NOT\s+EXISTS\s+)?[\w\"]*\s*ON\s+(?:ONLY\s+)?([\w.\"]+)"
                 r"|DROP\s+INDEX\s+(?!CONCURRENTLY)\S+()"
                 r"|CREATE\s+(?:OR\s+REPLACE\s+)?TRIGGER\s+[\w\"]+\s+.*?\bON\s+([\w.\"]+))", re.IGNORECASE)
TIMEOUT = re.compile(r"\block_timeout\b", re.IGNORECASE)


def scan(path: str, text: str) -> list[Finding]:
    if not path.endswith(".sql") or not is_migration(path, text):
        return []
    stmts = statements(text)
    if any(TIMEOUT.search(s.text) for s in stmts):
        return []
    moi = created_tables(stmts)
    for st in stmts:
        m = DDL.match(st.text)
        if not m:
            continue
        bang = next((g for g in m.groups() if g), "")
        if bang and norm(bang) in moi:
            continue
        return [Finding(path, st.line, first_line(text, st), f"DDL trên bảng đã có {('`' + norm(bang) + '`') if bang else ''} không đặt lock_timeout")]
    return []


if __name__ == "__main__":
    run(scan, {"id": "MIG-3", "title": "migration chạm bảng đã có không đặt lock_timeout", "suffixes": (".sql",),
               "fix": "đầu nửa Up: SET lock_timeout = '5s'; SET statement_timeout = '60s'; (file NO TRANSACTION thì đặt ở mỗi câu) — hỏng thì chạy lại, không làm nghẽn traffic"})

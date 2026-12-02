#!/usr/bin/env python3
"""MIG-2 — thêm ràng buộc trên bảng ĐÃ CÓ mà kiểm cả bảng trong lúc giữ khoá.

Luật (shield/luat/GO-KHOA-NHAT-QUAN.md M2): `ADD CONSTRAINT … FOREIGN KEY|CHECK` không `NOT VALID`
quét toàn bảng dưới khoá (FK còn khoá cả bảng được tham chiếu); `ADD … UNIQUE|PRIMARY KEY` dựng index
dưới ACCESS EXCLUSIVE; `SET NOT NULL` quét toàn bảng dưới ACCESS EXCLUSIVE.
Cách an toàn: `ADD CONSTRAINT … NOT VALID` rồi `VALIDATE CONSTRAINT` (migration sau); UNIQUE thì
`CREATE UNIQUE INDEX CONCURRENTLY` rồi `ADD CONSTRAINT … USING INDEX`.

vd: `ALTER TABLE orders ADD CONSTRAINT c CHECK (amount >= 0);`            → phát hiện
    `ALTER TABLE orders ADD CONSTRAINT c CHECK (amount >= 0) NOT VALID;`  → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402
from _sql import created_tables, first_line, is_migration, norm, statements  # noqa: E402

ALTER = re.compile(r"^ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?([\w.\"]+)\s+(.*)$", re.IGNORECASE)
VALIDATING = re.compile(r"\bFOREIGN\s+KEY\b|\bREFERENCES\b|\bCHECK\s*\(", re.IGNORECASE)
INDEX_BUILD = re.compile(r"\bADD\s+(CONSTRAINT\s+[\w\"]+\s+)?(UNIQUE|PRIMARY\s+KEY)\b(?!.*\bUSING\s+INDEX\b)", re.IGNORECASE)
SET_NOT_NULL = re.compile(r"\bALTER\s+(COLUMN\s+)?[\w\"]+\s+SET\s+NOT\s+NULL\b", re.IGNORECASE)
NOT_VALID = re.compile(r"\bNOT\s+VALID\b", re.IGNORECASE)


def scan(path: str, text: str) -> list[Finding]:
    if not path.endswith(".sql") or not is_migration(path, text):
        return []
    stmts = statements(text)
    moi = created_tables(stmts)
    out = []
    for st in stmts:
        m = ALTER.match(st.text)
        if not m or norm(m.group(1)) in moi:
            continue
        rest = m.group(2)
        bang = norm(m.group(1))
        if VALIDATING.search(rest) and not NOT_VALID.search(rest) and re.search(r"\bADD\b", rest, re.I):
            out.append(Finding(path, st.line, first_line(text, st), f"FK/CHECK trên `{bang}` không NOT VALID — quét cả bảng dưới khoá"))
        elif INDEX_BUILD.search(rest):
            out.append(Finding(path, st.line, first_line(text, st), f"ADD UNIQUE/PK trên `{bang}` dựng index dưới ACCESS EXCLUSIVE"))
        elif SET_NOT_NULL.search(rest):
            out.append(Finding(path, st.line, first_line(text, st), f"SET NOT NULL trên `{bang}` quét cả bảng dưới ACCESS EXCLUSIVE"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "MIG-2", "title": "thêm ràng buộc trên bảng đã có mà kiểm cả bảng dưới khoá", "suffixes": (".sql",),
               "fix": "ADD CONSTRAINT … NOT VALID rồi VALIDATE CONSTRAINT ở migration sau; UNIQUE: CREATE UNIQUE INDEX CONCURRENTLY + ADD CONSTRAINT … USING INDEX; NOT NULL: CHECK (x IS NOT NULL) NOT VALID → VALIDATE → SET NOT NULL"})

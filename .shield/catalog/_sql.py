"""_sql.py — tách câu lệnh trong file migration goose cho các bộ dò MIG-*.

Chỉ đọc nửa `-- +goose Up`; thân `$$ … $$` (plpgsql) và comment `--` bị xoá nhưng GIỮ dòng,
nên số dòng báo cáo vẫn trỏ đúng file gốc.

vd: statements("CREATE TABLE a (id int);\nCREATE INDEX i ON a (id);")
    → [Stmt(line=1, text="CREATE TABLE a (id int)"), Stmt(line=2, text="CREATE INDEX i ON a (id)")]
"""
from __future__ import annotations

import re
from dataclasses import dataclass

GOOSE_DOWN = re.compile(r"^\s*--\s*\+goose\s+Down\b", re.IGNORECASE | re.MULTILINE)
DOLLAR = re.compile(r"\$([A-Za-z_]*)\$.*?\$\1\$", re.DOTALL)
COMMENT = re.compile(r"--[^\n]*")
CREATE_TABLE = re.compile(r"\bCREATE\s+(?:UNLOGGED\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([\w.\"]+)", re.IGNORECASE)


@dataclass
class Stmt:
    line: int
    text: str


def is_migration(path: str, text: str) -> bool:
    """File này có phải migration không: nằm trong thư mục migrations, hoặc có chỉ thị goose.
    vd: is_migration("x/migrations/00002_a.sql", "") → True; is_migration("/tmp/a.sql", "-- +goose Up") → True
    """
    return "/migrations/" in path.replace("\\", "/") or "+goose" in text


def _blank(m: re.Match) -> str:
    return re.sub(r"[^\n]", " ", m.group(0))


def up_part(text: str) -> str:
    m = GOOSE_DOWN.search(text)
    return text[: m.start()] if m else text


def statements(text: str) -> list[Stmt]:
    """Cắt nửa Up thành câu lệnh theo `;`, bỏ thân `$$` và comment, giữ số dòng bắt đầu."""
    body = up_part(text)
    body = DOLLAR.sub(_blank, body)
    body = COMMENT.sub(_blank, body)
    out: list[Stmt] = []
    start = 0
    for i, ch in enumerate(body + ";"):
        if ch != ";":
            continue
        chunk = body[start:i]
        s = chunk.strip()
        if s:
            lead = len(chunk) - len(chunk.lstrip())
            line = body.count("\n", 0, start + lead) + 1
            out.append(Stmt(line, re.sub(r"\s+", " ", s)))
        start = i + 1
    return out


def norm(name: str) -> str:
    """Bỏ schema và ngoặc kép: `public."Orders"` → `orders`."""
    return name.replace('"', "").split(".")[-1].lower()


def created_tables(stmts: list[Stmt]) -> set[str]:
    return {norm(m.group(1)) for s in stmts for m in [CREATE_TABLE.search(s.text)] if m}


def first_line(text: str, stmt: Stmt) -> str:
    lines = text.splitlines()
    return lines[stmt.line - 1] if 0 < stmt.line <= len(lines) else stmt.text[:120]

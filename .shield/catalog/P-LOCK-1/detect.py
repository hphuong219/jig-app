#!/usr/bin/env python3
"""LOCK-1 — khoá rộng như khoá bảng: `LOCK TABLE`, advisory lock khoá HẰNG hoặc khoá chỉ có kênh.

Luật (shield/luat/GO-KHOA-NHAT-QUAN.md K7): khoá phải chứa định danh aggregate. Khoá hằng
(`hashtext('pricing_models.overlap')`) xếp hàng cả bảng; khoá `"order-contract|"+channel` xếp hàng
cả kênh — khi CFM gần như chỉ có kênh ACN, đó là khoá toàn cục.

vd: `Exec("SELECT pg_advisory_xact_lock(hashtext('x.overlap'))")`          → phát hiện (khoá hằng)
    `Exec("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", "c|"+channel)` → phát hiện (chỉ kênh)
    `Exec("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", "lh:"+channel+":"+key)` → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402

LOCK_TABLE = re.compile(r"\bLOCK\s+(TABLE\s+)?[\w.\"]+\s+IN\s+\w+|\bLOCK\s+TABLE\b", re.IGNORECASE)
ADVISORY = re.compile(r"pg_(try_)?advisory(_xact)?_lock(_shared)?\s*\(", re.IGNORECASE)
CONST_KEY = re.compile(r"pg_(?:try_)?advisory(?:_xact)?_lock(?:_shared)?\s*\(\s*(?:hashtext\w*\s*\(\s*'[^']*'|-?\d+\s*[,)])",
                       re.IGNORECASE)
CHANNEL = re.compile(r"^(?:\w+\.)*(channel|channelid|channel_id|kenh|kenhid|kenh_id)$", re.IGNORECASE)
STR_LIT = re.compile(r'"(?:\\.|[^"\\])*"|`[^`]*`')
IDENT = re.compile(r"[A-Za-z_][\w.]*")
GO_WORDS = {"nil", "true", "false", "Error", "err", "ctx", "fmt", "Sprintf", "string", "strconv", "Itoa"}
COMMENT = re.compile(r"^\s*(//|--|\*)")


def go_args(lines: list[str], i: int) -> str | None:
    """Biểu thức tham số sau chuỗi SQL của lời gọi advisory (gộp tối đa 3 dòng).
    vd: `Exec("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", "a|"+channel).Error` → `"a|"+channel`
    """
    joined = " ".join(lines[i:i + 3])
    m = re.search(r'pg_\w*advisory\w*\s*\([^"`]*["`]\s*,\s*(.+?)\)\s*(?:\.|$)', joined)
    return m.group(1) if m else None


def scan(path: str, text: str) -> list[Finding]:
    lines = text.splitlines()
    out = []
    for i, l in enumerate(lines):
        if COMMENT.match(l):
            continue
        if LOCK_TABLE.search(l) and not path.endswith(".go") or re.search(r'["`][^"`]*\bLOCK\s+TABLE\b', l, re.I):
            out.append(Finding(path, i + 1, l, "LOCK TABLE — khoá cả bảng"))
            continue
        if not ADVISORY.search(l):
            continue
        if CONST_KEY.search(l):
            out.append(Finding(path, i + 1, l, "advisory lock khoá hằng — xếp hàng cả bảng"))
            continue
        args = go_args(lines, i)
        if args is None:
            continue
        idents = [x for x in IDENT.findall(STR_LIT.sub(" ", args)) if x not in GO_WORDS]
        if not idents:
            out.append(Finding(path, i + 1, l, "advisory lock khoá là chuỗi hằng"))
        elif all(CHANNEL.match(x) for x in idents):
            out.append(Finding(path, i + 1, l, "advisory lock chỉ theo kênh — xếp hàng cả kênh"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "LOCK-1", "title": "khoá rộng như khoá bảng (LOCK TABLE · advisory khoá hằng · khoá chỉ theo kênh)",
               "suffixes": (".go", ".sql"),
               "fix": "khoá theo định danh aggregate (order_id, change_request_id…), sắp thứ tự cố định; ràng buộc unique/exclusion thay cho khoá bảng"})

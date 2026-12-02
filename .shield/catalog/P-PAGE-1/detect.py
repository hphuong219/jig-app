#!/usr/bin/env python3
"""PAGE-1 — ORDER BY thiếu tie-breaker unique khi có LIMIT/OFFSET.

Phân trang xác định: cột sắp xếp phải kết bằng một cột unique (thường `id`). Nhiều dòng chung
`created_at` là hành vi bình thường của đồng bộ theo lô; thiếu tie-breaker thì hai lần tải cùng
một trang cho hai plan khác nhau, bản ghi lặp hoặc mất.

Phạm vi kiểm: mỗi hàm top-level. Hàm có `Limit(`/`Offset(`/`LIMIT` và có `Order(...)`/`ORDER BY`
mà không cột sắp xếp nào là `id` → phát hiện tại dòng Order.

vd: `Order("updated_at DESC").Limit(limit).Offset(offset)` → phát hiện
    `Order("occurred_at DESC, id DESC").Find(...)` không Limit → sạch
    `Order("created_at DESC, id DESC").Limit(f.Limit)` → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, func_spans, run  # noqa: E402

ORDER_CALL = re.compile(r"(?<![A-Za-z0-9_])Order\(\s*(\"[^\"]*\"|`[^`]*`|[A-Za-z_][A-Za-z0-9_.]*)\s*\)")
RAW_ORDER = re.compile(r"ORDER\s+BY\s+([^;`\"]+?)(?:\s+LIMIT|\s+OFFSET|$)", re.IGNORECASE)
LIMIT = re.compile(r"\.Limit\(|\.Offset\(|\bLIMIT\b", re.IGNORECASE)
ID_COL = re.compile(r"(?:^|[\s,.\"`(])id(?:\b|[\s\"`)]|$)", re.IGNORECASE)
KEYISH = re.compile(r"\w+_id\b", re.IGNORECASE)


def _tie_broken(expr: str) -> bool:
    """Có tie-breaker không: cột `id`, hoặc ≥2 cột trong đó có cột `*_id` (khoá tổ hợp, vd channel_id + stream).

    vd: _tie_broken("updated_at DESC") → False · _tie_broken("created_at DESC, id DESC") → True
        _tie_broken("channel_id ASC, stream ASC") → True
    """
    e = expr.strip("\"`")
    if ID_COL.search(e):
        return True
    cols = [c.strip() for c in e.split(",") if c.strip()]
    return len(cols) >= 2 and any(KEYISH.search(c) for c in cols)


def _order_cols(func_lines: list[str]) -> list[tuple[int, str]]:
    """Trả (chỉ số dòng, biểu thức sắp xếp) cho mọi Order()/ORDER BY trong hàm.

    vd: ['.Order("a DESC").Limit(1)'] → [(0, '"a DESC"')]
    """
    out = []
    for k, l in enumerate(func_lines):
        for m in ORDER_CALL.finditer(l):
            out.append((k, m.group(1)))
        for m in RAW_ORDER.finditer(l):
            out.append((k, m.group(1)))
    return out


def scan(path: str, text: str) -> list[Finding]:
    lines = text.splitlines()
    out = []
    for s, e in func_spans(lines):
        body = lines[s:e + 1]
        joined = "\n".join(body)
        if not LIMIT.search(joined):
            continue
        orders = _order_cols(body)
        if not orders:
            continue
        # có tie-breaker ở bất kỳ Order nào của hàm → coi là ổn
        if any(_tie_broken(expr) for _, expr in orders):
            continue
        k, expr = orders[-1]  # dòng Order cuối cùng, nơi thiếu tie-breaker
        out.append(Finding(path, s + k + 1, body[k], f"phân trang theo {expr} không có cột id làm tie-breaker"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "PAGE-1", "title": "ORDER BY thiếu tie-breaker khi có LIMIT/OFFSET",
               "fix": "thêm `, id DESC` (hoặc cột unique tương đương) vào cuối mọi Order có Limit/Offset"})

#!/usr/bin/env python3
"""JSONB-1 — so sánh JSONB bằng chuỗi thô.

Postgres trả `{"a": 2, "b": 1}` có dấu cách, Go marshal trả `{"a":2,"b":1}`. So `string(a) == string(b)`
thì `changed` luôn true: sản phẩm đã duyệt bị kéo về pending mỗi lượt đồng bộ. Phải so cấu trúc
(unmarshal hai bên rồi DeepEqual, hoặc helper `sameContent`).

Bắt: một phép so `==`/`!=` mà cả hai vế là `string(...)`, hoặc một vế `string(...)` và vế kia là
định danh gợi json/payload/detail/raw/body. mode = warn.

vd: `if string(encodeJSON(p)) != string(row.Detail) {` → phát hiện
    `if !sameContent(p, row.Detail) {` → sạch
    `if string(b) == "x" {` → sạch (so với literal)
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402

CMP = re.compile(r"(?P<l>[A-Za-z_][\w.]*(?:\((?:[^()]|\([^()]*\))*\))?)\s*(==|!=)\s*(?P<r>[A-Za-z_][\w.]*(?:\((?:[^()]|\([^()]*\))*\))?)")
STR_CALL = re.compile(r"^string\(")
JSONISH = re.compile(r"json|payload|detail|raw|body|jsonb", re.IGNORECASE)


def _side_is_json(expr: str) -> bool:
    return bool(STR_CALL.match(expr)) or bool(JSONISH.search(expr))


def scan(path: str, text: str) -> list[Finding]:
    out = []
    for i, l in enumerate(text.splitlines()):
        s = l.strip()
        if s.startswith("//"):
            continue
        for m in CMP.finditer(l):
            left, right = m.group("l"), m.group("r")
            ls, rs = STR_CALL.match(left), STR_CALL.match(right)
            if (ls and rs) or (ls and _side_is_json(right)) or (rs and _side_is_json(left)):
                out.append(Finding(path, i + 1, l, "so JSONB bằng chuỗi thô: khác dấu cách/thứ tự khoá là 'đã đổi'"))
                break
    return out


if __name__ == "__main__":
    run(scan, {"id": "JSONB-1", "title": "so sánh JSONB bằng chuỗi thô",
               "fix": "unmarshal hai vế rồi so cấu trúc, dùng một helper sameContent cho cả boundary"})

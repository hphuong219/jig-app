#!/usr/bin/env python3
"""ERR-1 — nuốt lỗi: `err == nil {` không nhánh else, `_ = c.Bind(...)`, `_ = err`.

Khuôn `if x, err := f(); err == nil { dùng x }` không có else: lỗi biến mất, x rơi về zero
và tầng trên tưởng "không có dữ liệu". `_ = c.Bind(&body)` bỏ lỗi parse, body rỗng đi tiếp.

vd: `if pp, err := r.Get(ctx, id); err == nil {` (đóng khối không else) → phát hiện
    `if pp, err := r.Get(ctx, id); err == nil { ... } else { log }` → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, block_end, run  # noqa: E402

EQ_NIL = re.compile(r"\b\w*[eE]rr\s*==\s*nil\s*\{")
BLANK_BIND = re.compile(r"^\s*_\s*=\s*\w+\.(Bind|BindJSON|ShouldBind)\(")
BLANK_ERR = re.compile(r"^\s*_\s*=\s*\w*[eE]rr\s*$")


def scan(path: str, text: str) -> list[Finding]:
    lines = text.splitlines()
    out = []
    for i, l in enumerate(lines):
        if EQ_NIL.search(l) and not l.lstrip().startswith("//"):
            end = block_end(lines, i)
            closing = lines[end] if end < len(lines) else ""
            if "else" in closing:
                continue
            out.append(Finding(path, i + 1, l, "nhánh err == nil không else: lỗi biến mất, giá trị về zero"))
        elif BLANK_BIND.search(l):
            out.append(Finding(path, i + 1, l, "bỏ lỗi Bind: body rỗng đi tiếp như hợp lệ"))
        elif BLANK_ERR.search(l):
            out.append(Finding(path, i + 1, l, "gán err vào _"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "ERR-1", "title": "nuốt lỗi err == nil / _ = Bind",
               "fix": "xử nhánh lỗi tường minh: return, log có ngữ cảnh, hoặc else; Bind lỗi thì trả 400"})

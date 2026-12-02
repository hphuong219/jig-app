#!/usr/bin/env python3
"""OCC-1 — sentinel `version == 0` tắt khoá lạc quan.

Luật (shield/luat/GO-KHOA-NHAT-QUAN.md K1): đường ghi có màn hình phải mang version BẮT BUỘC. Mệnh đề
`WHERE version = ?` chỉ được thêm "khi version khác 0" ⇒ client bỏ trống trường `version` là ghi đè
vô điều kiện — đúng lỗi lost-update mà khoá sinh ra để chặn.

vd: `if expectedVersion != 0 { q = q.Where("version = ?", expectedVersion) }` → phát hiện
    `q.Where("id = ? AND version = ?", id, expected)` (vô điều kiện)          → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402

GUARD = re.compile(r"\bif\s+[\w.]*[Vv]ersion\w*\s*(!=\s*0|>\s*0|>=\s*1)\s*(&&[^{]*)?\{")
WHERE_VERSION = re.compile(r"version\s*=\s*\?", re.IGNORECASE)
WINDOW = 4


def scan(path: str, text: str) -> list[Finding]:
    if not path.endswith(".go"):
        return []
    lines = text.splitlines()
    out = []
    for i, l in enumerate(lines):
        if GUARD.search(l) and WHERE_VERSION.search("\n".join(lines[i:i + WINDOW + 1])):
            out.append(Finding(path, i + 1, l, "version=0 bỏ qua WHERE version — ghi đè vô điều kiện"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "OCC-1", "title": "sentinel version=0 tắt khoá lạc quan",
               "fix": "bắt buộc version trên đường có màn hình (thiếu ⇒ 400); đường nội bộ không cần khoá thì tách method riêng, không dùng chung tham số"})

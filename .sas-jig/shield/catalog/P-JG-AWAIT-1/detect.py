#!/usr/bin/env python3
"""JG-AWAIT-1 — đổi Host đang chọn sau `await` mà không kiểm còn đúng lượt.

Sinh từ dùng thử màn SSH 6/11/2026, lỗi #4 (nặng, FR-22): đang ở Host A, app tự nhảy sang B, chữ gõ rơi vào B —
`mo()` gán `chon=h` sau `await` (devops_cau.py:1521 của bản đó). Trong lúc chờ mạng người dùng đã chọn Host khác,
gán thẳng là ghi đè lựa chọn mới bằng kết quả cũ.

Đúng: trước chỗ gán phải có một lần kiểm sau await rồi `return`, so lượt hay so lựa chọn:
`if(n<daNap)return` · `if(muon!==h)…return` · `if(chon!==h)return`. Bộ dò chỉ đòi có một phép so như vậy đứng giữa
await đầu tiên và chỗ gán; không chứng minh được phép so là đúng — đó là việc của lăng kính trình duyệt.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from _jig import Finding, chay, doan, ham_async, khoi_js  # noqa: E402

META = {"id": "JG-AWAIT-1", "title": "gán Host đang chọn sau await mà không kiểm lượt (chữ gõ rơi vào Host khác)"}
CHON = ("chon",)  # biến giữ Host đang chọn trên trang SSH
GAN = re.compile(r"(?<![\w$.])(" + "|".join(CHON) + r")\s*=(?![=>])")
CHAN = re.compile(r"\bif\s*\([^()]*(?:<|>|!==?|===?)[^()]*\)\s*(?:\{[^{}]*\breturn\b|return\b)")


def scan(root: Path) -> list[Finding]:
    ra, da = [], set()
    for k in khoi_js(root):
        for a, b in ham_async(k.text):
            than = k.text[a:b]
            dau = re.search(r"\bawait\b", than)
            if not dau:
                continue
            for m in GAN.finditer(than, dau.end()):
                if CHAN.search(than, dau.end(), m.start()):
                    continue
                i = a + m.start()
                if (k.path, i) in da:  # hàm lồng nhau: một chỗ gán chỉ báo một lần
                    continue
                da.add((k.path, i))
                ra.append(Finding(k.path, k.dong(i), doan(k.text, i), "sau await phải kiểm lượt hoặc lựa chọn còn đúng rồi mới gán (FR-22)"))
    return ra


if __name__ == "__main__":
    sys.exit(chay(scan, META))

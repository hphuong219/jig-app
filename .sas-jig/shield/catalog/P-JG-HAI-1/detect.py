#!/usr/bin/env python3
"""JG-HAI-1 — xác nhận bằng bấm lần hai mà không đi qua `haiLan`.

Sinh từ dùng thử màn SSH 6/11/2026 (docs/prds/prd-cfm-devops-console-2026-11-06/dung-thu-ssh-2026-11-06.md, lỗi #1 #2 #3 #5):
bấm đúp × trên tab chưa lưu, bấm đúp Tải lại, bấm đúp Ghi đè, bấm đúp Ngắt — lần bấm thứ hai của cú bấm đúp lọt qua bước hỏi,
mất chữ hoặc mất thay đổi trên Host. Sửa bằng một hàm `haiLan(nút, câu hỏi, việc)` có độ trễ tối thiểu `HAI_MS` (FR-21).
Bộ dò bắt khuôn tự viết lại «bấm lần nữa để …» hay cờ `dataset.hoi` ngoài `haiLan`: mỗi chỗ tự viết là một chỗ quên độ trễ.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from _jig import Finding, chay, doan, khoi_js, khop_ngoac  # noqa: E402

META = {"id": "JG-HAI-1", "title": "xác nhận bấm lần hai tự viết, không qua haiLan (bấm đúp lọt bước hỏi)"}
# Chữ hỏi lần hai, hoặc chỗ ĐẶT cờ đang hỏi. Đọc cờ (`!n.dataset.hoi`) để biết nút đang hỏi thì không phải tự viết bước hỏi.
HOI = re.compile(r"click again|again to (?:close|delete|disconnect|overwrite|discard|remove|reload|stop)|dataset\.hoi\s*=(?!=)", re.I)
DINH_NGHIA = re.compile(r"\b(?:haiLan|huyHai)\s*=\s*\(?[\w$,\s]*\)?\s*=>\s*\{")  # haiLan và hàm huỷ đi kèm nó


def scan(root: Path) -> list[Finding]:
    ra = []
    for k in khoi_js(root):
        bo = [(m.start(), khop_ngoac(k.text, m.end())) for m in DINH_NGHIA.finditer(k.text)]  # thân của chính haiLan
        for m in HOI.finditer(k.text):
            i = m.start()
            if any(a <= i < b for a, b in bo):
                continue
            goi = k.text.rfind("haiLan(", 0, i)
            if goi >= 0 and i - goi < 300 and ";" not in k.text[goi:i]:
                continue  # câu hỏi là tham số của haiLan(…)
            ra.append(Finding(k.path, k.dong(i), doan(k.text, i), "dùng haiLan(nút, câu hỏi, việc) để có độ trễ chống bấm đúp (FR-21)"))
    return ra


if __name__ == "__main__":
    sys.exit(chay(scan, META))

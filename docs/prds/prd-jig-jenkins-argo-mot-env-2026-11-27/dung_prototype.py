#!/usr/bin/env python3
"""Dựng prototype.html từ prototype.src.html: nhúng nguyên ui/token.css và ui/thanh-phan.css của app (như prototype Workspace),
thêm chế độ Light/Dark bấm tay cho prototype. Chạy: python3 dung_prototype.py"""
import re
from pathlib import Path

D = Path(__file__).resolve().parent
UI = D.parents[2] / "ui"
token = (UI / "token.css").read_text(encoding="utf-8")
parts = (UI / "thanh-phan.css").read_text(encoding="utf-8")

# Theme bấm tay: khối dark của app chỉ theo hệ điều hành. Thêm [data-theme=dark] dùng đúng các giá trị đó,
# và để [data-theme=light] thắng khi máy đang ở dark.
m = re.search(r"@media \(prefers-color-scheme:dark\)\{:root\{(.*?)\}\}", token, re.S)
assert m, "token.css đổi khuôn khối dark"
dark = m.group(1)
token = token.replace(m.group(0), "@media (prefers-color-scheme:dark){:root:not([data-theme=light]){" + dark + "}}\n:root[data-theme=dark]{" + dark + "}")

src = (D / "prototype.src.html").read_text(encoding="utf-8")
out = src.replace("/*__TOKEN__*/", token).replace("/*__THANH_PHAN__*/", parts)
assert "__TOKEN__" not in out and "__THANH_PHAN__" not in out
(D / "prototype.html").write_text(out, encoding="utf-8")
print("prototype.html", len(out), "byte")

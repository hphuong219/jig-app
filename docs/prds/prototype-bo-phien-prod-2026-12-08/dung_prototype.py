#!/usr/bin/env python3
"""Dựng prototype.html từ prototype.src.html: nhúng nguyên ui/theme/midnight.css, ui/token.css và ui/thanh-phan.css của app
(như prototype Jenkins/Argo theo env). Prototype cho đề xuất bỏ phiên PROD (docs/prds/de-xuat-2026-12-08-bo-phien-prod.md).
Chạy: python3 dung_prototype.py"""
from pathlib import Path

D = Path(__file__).resolve().parent
UI = D.parents[2] / "ui"
mau = (UI / "theme" / "midnight.css").read_text(encoding="utf-8")
token = (UI / "token.css").read_text(encoding="utf-8")
parts = (UI / "thanh-phan.css").read_text(encoding="utf-8")

src = (D / "prototype.src.html").read_text(encoding="utf-8")
out = src.replace("/*__MAU__*/", mau).replace("/*__TOKEN__*/", token).replace("/*__THANH_PHAN__*/", parts)
assert all(k not in out for k in ("__MAU__", "__TOKEN__", "__THANH_PHAN__"))
(D / "prototype.html").write_text(out, encoding="utf-8")
print("prototype.html", len(out), "byte")

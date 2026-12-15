#!/usr/bin/env python3
"""Dựng prototype.html (tự chứa) từ prototype.src.html cho PRD chỉ báo tác vụ (AC-485, FR-262, M-K13).
Nhúng nguyên của app: ui/theme/midnight.css, ui/ui.css (@layer ui), phần CSS khung của shell.html (rail, topbar, Connections),
và icon lấy từ LINE của ui/jig.js, BRAND của ui/brand.js (chỉ những icon prototype dùng). Không nhúng token.css, thanh-phan.css của 1.22.
Chạy: python3 docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/dung_prototype.py"""
import json
import re
from pathlib import Path

D = Path(__file__).resolve().parent
GOC = D.parents[3]
UI = GOC / "ui"

mau = (UI / "theme" / "midnight.css").read_text(encoding="utf-8")
ui = (UI / "ui.css").read_text(encoding="utf-8")

# CSS khung riêng của shell (shell.html): từ sau /*__UI__*/ tới trước khối «Vùng làm việc» (iframe của màn, không cần ở đây)
shell = (GOC / "shell.html").read_text(encoding="utf-8")
a = shell.index("/*__UI__*/") + len("/*__UI__*/")
b = shell.index("/* ── Vùng làm việc", a)
khung = shell[a:b].strip()
assert ".tb-phai" in khung and "html.rail-icon" in khung, "shell.html đổi chỗ: xem lại mốc cắt CSS khung"

# Icon: LINE (nét) và BRAND (logo) chép nguyên chuỗi của app
jig = (UI / "jig.js").read_text(encoding="utf-8")
line_khoi = jig[jig.index("export const LINE = {"):]
line_khoi = line_khoi[: line_khoi.index("\n};")]
CAN_LINE = ["hourglass", "terminal", "search", "gear", "x", "alert", "info", "check", "merge", "refresh", "upload", "play", "activity"]
LINE = {}
for ten in CAN_LINE:
    m = re.search(r"^\s*'?" + re.escape(ten) + r"'?: '([^']*)'", line_khoi, re.M)
    assert m, "thiếu icon " + ten
    LINE[ten] = m.group(1)
brand_src = (UI / "brand.js").read_text(encoding="utf-8")
CAN_BRAND = ["jenkins", "gitlab", "argo", "amazonaws", "postman"]
BRAND = {}
for ten in CAN_BRAND:
    m = re.search(r'"' + re.escape(ten) + r'": \{ c: "([^"]+)", d: "([^"]+)" \}', brand_src)
    assert m, "thiếu logo " + ten
    BRAND[ten] = {"c": m.group(1), "d": m.group(2)}
icon_js = "const LINE=" + json.dumps(LINE, ensure_ascii=False) + ";\nconst BRAND=" + json.dumps(BRAND, ensure_ascii=False) + ";"

src = (D / "prototype.src.html").read_text(encoding="utf-8")
out = (src.replace("/*__MAU__*/", mau).replace("/*__UI__*/", ui)
          .replace("/*__KHUNG__*/", khung).replace("/*__ICON__*/", icon_js))
assert all(k not in out for k in ("/*__MAU__*/", "/*__UI__*/", "/*__KHUNG__*/", "/*__ICON__*/")), "còn placeholder"
assert "M-K13 đề xuất: chép vào ui.css khi LÀM" in out
(D / "prototype.html").write_text(out, encoding="utf-8")
print("prototype.html", len(out), "byte")

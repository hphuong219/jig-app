"""Ghép trang lúc khởi động (FR-70): phần dùng chung của mọi trang, lấy ở ui/. Trang của từng màn ghép ở man/<màn>/cau (FR-215).
CSP chỉ cho nội tuyến nên CSS, JS ghép vào HTML ở cầu, không nạp bằng link."""

from __future__ import annotations

import json
from pathlib import Path

from cau import config

# FR-167, F-L1 (theme Frost 2026-12-14): mọi ui/theme/*.css, midnight trước (cũng là :root mặc định), còn lại theo tên. Thứ tự lớp khai một lần ở đầu:
# @layer ui (ui/ui.css), man (CSS của màn), theme (trang trí riêng của theme, nếu cần thắng màn). Token theme nằm ngoài layer như cũ.
THEMES = sorted((p for p in (config.UI_DEV / "theme").glob("*.css")), key=lambda p: (p.stem != "midnight", p.stem))
THEME_IDS = [p.stem for p in THEMES]
THEME = "@layer ui, man, theme;\n" + "".join(p.read_text(encoding="utf-8") for p in THEMES)
# F-L2: script đầu <head> của mọi trang HTML (cau/server.py _send gọi dau): đặt data-theme từ jig-giao-dien.ten_theme trước lần vẽ đầu
HEAD_JS = "<script>" + (config.UI_DEV / "theme-dau.js").read_text(encoding="utf-8").replace("__THEMES__", json.dumps(THEME_IDS)) + "</script>"
UI = THEME + "".join((config.UI_DEV / t).read_text(encoding="utf-8") for t in ("token.css", "thanh-phan.css"))  # trang 1.22: bí danh token cũ trên Midnight
CSS = UI + (config.UI_DEV / "trang.css").read_text(encoding="utf-8")
# FR-169: trang dựng theo prototype: theme + ui/ui.css (@layer ui), CSS của màn đặt trong @layer man. Không có token.css, thanh-phan.css của 1.22.
MIDNIGHT = THEME + (config.UI_DEV / "ui.css").read_text(encoding="utf-8")
# Module dùng chung phục vụ ở /ui/<tệp> (CSP script-src 'self'): màn import { JIG } from '/ui/jig.js'
MODULES = {"jig.js": config.UI_DEV / "jig.js", "brand.js": config.UI_DEV / "brand.js"}

JS_SHARED = (config.UI_DEV / "chung.js").read_text(encoding="utf-8")  # chèn vào mọi trang ở chỗ __CHUNG__
TOOLS_CSS = config.UI_DEV / "cong-cu.css"  # CSS chung của bốn trang Công cụ (FR-126): Waiting, Jenkins, GitLab, Argo
TOOLS_JS = config.UI_DEV / "cong-cu.js"  # JS chung của bốn trang Công cụ, chèn ở chỗ __CONG_CU__


def page_file(page_dir: Path, name: str, css: Path) -> str:
    """<name>.html của màn với __PAGE_CSS__ là tệp css, __PAGE_JS__ là <name>.js, __CONG_CU__ là ui/cong-cu.js. Thứ tự thay như 1.22."""
    read = lambda p: p.read_text(encoding="utf-8")
    return (read(page_dir / (name + ".html")).replace("__PAGE_CSS__", read(css)).replace("__PAGE_JS__", read(page_dir / (name + ".js")))
            .replace("__CONG_CU__", read(TOOLS_JS)))


def tool_page(page: str, shared: str) -> bytes:
    """Trang Công cụ (FR-126) đã ghép, điền phần chung và hằng của Project lúc trả. __MIDNIGHT__: theme và ui.css của trang dựng theo prototype."""
    return (page.replace("__MIDNIGHT__", MIDNIGHT).replace("__CSS__", CSS).replace("__CHUNG__", shared).replace("__ENV__", json.dumps(config.ENV_ORDER))
            .replace("__REPO__", json.dumps(config.SERVICES)).encode("utf-8"))


def dau(body: bytes) -> bytes:
    """F-L2: chèn HEAD_JS ngay sau <head> đầu tiên của trang HTML; trang không có <head> thì giữ nguyên."""
    i = body.find(b"<head>")
    return body if i < 0 else body[:i + 6] + HEAD_JS.encode("utf-8") + body[i + 6:]


def module(name: str) -> bytes | None:
    """Tệp module dùng chung (/ui/jig.js, /ui/brand.js); tên lạ thì None. Đọc mỗi lần để sửa ui/ không phải khởi động lại cầu khi phát triển."""
    p = MODULES.get(name)
    return p.read_bytes() if p and p.is_file() else None

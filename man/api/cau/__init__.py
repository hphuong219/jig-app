"""Màn API (FR-215, FR-214): request đã lưu, collection, gửi theo env. Đường đã có tiền tố /api/.

FR-214: trang dựng theo prototype Midnight (man/api/trang/api.html, api.js module, api.css trong @layer man). Câu trả lời có danh sách request đi qua
api.view (cờ ghi, gql, env của Project). /api/doc và /api/luong/doc là đường chỉ đọc (request đọc không hỏi mã, như prototype); ghi đi /api/gui, /api/luong.
"""

from __future__ import annotations

from pathlib import Path

import du_an

from cau import config, pages
from man.api.cau import api, goi_api

PREFIX = ("/api",)
PAGE_DIR = Path(__file__).resolve().parent.parent / "trang"


def page(h, q):
    """Trang API Midnight: ghép lại mỗi lần mở (như 1.22 đọc api.html mỗi lần) để sửa trang không phải khởi động lại cầu."""
    return h._send(pages.tool_page(pages.page_file(PAGE_DIR, "api", PAGE_DIR / "api.css"), h.shared_js()), "text/html; charset=utf-8")


def env_of(d: dict) -> str:
    return api.env_name(str(d.get("env") or ""))


ROUTES = {
    ("GET", "/api"): page,
    ("GET", "/api/trang"): lambda h, q: h._json(api.view(goi_api.page(du_an.code()))),
    ("GET", "/api/mau"): lambda h, q: h._json({"mau": goi_api.sample_list()}),
    ("GET", "/api/bien"): lambda h, q: h._json(api.api_vars(q.get("env", [""])[0])),
    ("POST", "/api/cai"): lambda h, d: h._json(api.view(goi_api.save_settings(du_an.code(), d, list(config.ENV_ORDER)))),
    ("POST", "/api/req/luu"): lambda h, d: h._json(api.view(goi_api.save_request(du_an.code(), d.get("req") or {}))),
    ("POST", "/api/req/xoa"): lambda h, d: h._json(api.view(goi_api.delete_request(du_an.code(), str(d.get("id") or "")))),
    ("POST", "/api/nhap"): lambda h, d: h._json(api.view(goi_api.import_postman(du_an.code(), d.get("du_lieu"), list(config.ENV_ORDER), env_of(d) if d.get("env") else ""))),
    ("POST", "/api/nhap-mau"): lambda h, d: h._json(api.view(goi_api.import_sample(du_an.code(), str(d.get("ma") or ""), list(config.ENV_ORDER)))),
    ("POST", "/api/luong"): lambda h, d: h._json(api.api_flow(str(d.get("env") or ""), list(d.get("ids") or []), str(d.get("xac_nhan") or ""), str(d.get("ma_xn") or ""), d.get("dung_khi_sai") is not False)),
    ("POST", "/api/luong/doc"): lambda h, d: h._json(api.api_flow_read(str(d.get("env") or ""), list(d.get("ids") or []), d.get("dung_khi_sai") is not False)),
    ("POST", "/api/bo/xoa"): lambda h, d: h._json(api.view(goi_api.delete_set(du_an.code(), str(d.get("bo") or "")))),
    ("POST", "/api/chay/xoa"): lambda h, d: h._json(goi_api.delete_running(du_an.code(), env_of(d))),
    ("POST", "/api/gui"): lambda h, d: h._json(api.api_send(str(d.get("env") or ""), d.get("req") or {}, str(d.get("xac_nhan") or ""), str(d.get("ma_xn") or ""))),
    ("POST", "/api/doc"): lambda h, d: h._json(api.api_read(str(d.get("env") or ""), d.get("req") or {})),
}
SCOPE = {
    ("GET", "/api"): "page", ("GET", "/api/trang"): "project_get", ("GET", "/api/bien"): "project_get", ("GET", "/api/mau"): "mac_get",
    **{k: "project_post" for k in ROUTES if k[0] == "POST"},
}
NEW: dict = {}
BODY_MAX = {"/api/nhap": lambda: 8 * 1024 * 1024}

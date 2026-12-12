"""Màn API (FR-215, FR-214): request đã lưu, collection, gửi theo env. Đường đã có tiền tố /api/.

FR-214: trang dựng theo prototype Midnight (man/api/trang/api.html, api.js module, api.css trong @layer man). Câu trả lời có danh sách request đi qua
api.view (cờ ghi, gql, env của Project). /api/doc và /api/luong/doc là đường chỉ đọc (request đọc không hỏi mã, như prototype); ghi đi /api/gui, /api/luong.

AC-387 (FR-239): đăng ký phép kiểm C-PROD-1 «keycloak» với cau/prod_access (kc_prod.status, nen=False: chỉ kiểm khi Setup bấm Check, mở app không
gọi Keycloak). GET /api/prod: C-PROD-1 Keycloak PROD của Project đang xem, chỉ đọc kết quả. POST /api/prod/kiem {lai}: lai=false (mở PROD ở API)
kiểm khi chưa có kết quả; lai=true (Check again) bỏ kết quả cũ rồi kiểm. Sau đó ghi bản gộp của workspace vào prod_access (put, không gọi mạng).
"""

from __future__ import annotations

from pathlib import Path

import du_an

from cau import pages, prod_access, workspaces
from man.api.cau import api, goi_api, kc_prod

PREFIX = ("/api",)
PAGE_DIR = Path(__file__).resolve().parent.parent / "trang"


def page(h, q):
    """Trang API Midnight: ghép lại mỗi lần mở (như 1.22 đọc api.html mỗi lần) để sửa trang không phải khởi động lại cầu."""
    return h._send(pages.tool_page(pages.page_file(PAGE_DIR, "api", PAGE_DIR / "api.css"), h.shared_js()), "text/html; charset=utf-8")


def env_of(d: dict) -> str:
    return api.env_name(str(d.get("env") or ""))


def _ws() -> str:
    return str(workspaces.active().get("ma") or "")


def prod_check(d: dict) -> dict:
    """AC-387: kiểm Keycloak PROD của Project đang xem (lai: Check again), rồi đưa bản gộp của workspace vào prod_access (chỉ đọc kết quả, không gọi mạng)."""
    lai = d.get("lai") is True
    row = kc_prod.project_status(du_an.code(), fresh=lai, check=True)
    ws = _ws()
    try:
        prod_access.put(ws, "keycloak", kc_prod.status(ws))
    except Exception:  # noqa: BLE001 — bộ đệm chung không cập nhật được thì màn API vẫn có kết quả của mình
        pass
    return row


def save_settings(d: dict) -> dict:
    """/api/cai: lưu (xoá kết quả kiểm Keycloak của Project, goi_api.save_settings) rồi bỏ đệm C-PROD-1 Keycloak để Setup không giữ kết quả cũ."""
    k = goi_api.save_settings(du_an.code(), d, api.envs())
    if k.get("ok"):
        prod_access.forget("keycloak")
    return api.view(k)


ROUTES = {
    ("GET", "/api"): page,
    ("GET", "/api/trang"): lambda h, q: h._json(api.view(goi_api.page(du_an.code()))),
    ("GET", "/api/mau"): lambda h, q: h._json({"mau": goi_api.sample_list()}),
    ("GET", "/api/bien"): lambda h, q: h._json(api.api_vars(q.get("env", [""])[0])),
    ("POST", "/api/cai"): lambda h, d: h._json(save_settings(d)),
    ("GET", "/api/prod"): lambda h, q: h._json(kc_prod.project_status(du_an.code(), check=False)),  # AC-387: chỉ đọc kết quả, không gọi mạng
    ("POST", "/api/prod/kiem"): lambda h, d: h._json(prod_check(d)),  # AC-387: mở PROD ở API (lai=false), Check again (lai=true)
    ("POST", "/api/req/luu"): lambda h, d: h._json(api.view(goi_api.save_request(du_an.code(), d.get("req") or {}))),
    ("POST", "/api/req/xoa"): lambda h, d: h._json(api.view(goi_api.delete_request(du_an.code(), str(d.get("id") or "")))),
    ("POST", "/api/nhap"): lambda h, d: h._json(api.view(goi_api.import_postman(du_an.code(), d.get("du_lieu"), api.envs(), env_of(d) if d.get("env") else ""))),
    ("POST", "/api/nhap-mau"): lambda h, d: h._json(api.view(goi_api.import_sample(du_an.code(), str(d.get("ma") or ""), api.envs()))),
    ("POST", "/api/luong"): lambda h, d: h._json(api.api_flow(str(d.get("env") or ""), list(d.get("ids") or []), str(d.get("xac_nhan") or ""), str(d.get("ma_xn") or ""), d.get("dung_khi_sai") is not False,
                                                                str(d.get("ke_ma") or ""))),  # AC-388: ke_ma, dấu danh sách bước trang đã xem
    ("POST", "/api/luong/doc"): lambda h, d: h._json(api.api_flow_read(str(d.get("env") or ""), list(d.get("ids") or []), d.get("dung_khi_sai") is not False)),
    ("POST", "/api/bo/xoa"): lambda h, d: h._json(api.view(goi_api.delete_set(du_an.code(), str(d.get("bo") or "")))),
    ("POST", "/api/chay/xoa"): lambda h, d: h._json(goi_api.delete_running(du_an.code(), env_of(d))),
    ("POST", "/api/gui"): lambda h, d: h._json(api.api_send(str(d.get("env") or ""), d.get("req") or {}, str(d.get("xac_nhan") or ""), str(d.get("ma_xn") or ""))),
    ("POST", "/api/doc"): lambda h, d: h._json(api.api_read(str(d.get("env") or ""), d.get("req") or {})),
}
SCOPE = {
    ("GET", "/api"): "page", ("GET", "/api/trang"): "project_get", ("GET", "/api/bien"): "project_get", ("GET", "/api/mau"): "mac_get", ("GET", "/api/prod"): "project_get",
    **{k: "project_post" for k in ROUTES if k[0] == "POST"},
}
NEW: dict = {}
BODY_MAX = {"/api/nhap": lambda: 8 * 1024 * 1024}

# AC-387 (FR-239): Keycloak PROD trong sổ đăng ký C-PROD-1. nen=False: prod_access chỉ gọi khi fresh (Setup Check), và mỗi lần đó là Check again
# (kc_prod.status fresh=True bỏ kết quả cũ). AC-415 (FR-243): «đã cấu hình» = kc_prod.co (kc.server + realm PROD trong api.json, chỉ đọc tệp).
prod_access.register("keycloak", lambda ws: kc_prod.status(ws, fresh=True), nen=False, co=kc_prod.co)

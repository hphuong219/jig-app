"""Màn Setup (FR-215, FR-209 đến FR-213): trang Midnight bảy tab dọc dựng theo prototype/screens/setup.js. Đường 1.22 có tiền tố /cai-dat (khoá trong bảng,
shell và màn khác còn gọi /cai-dat/trang-thai); tên mới /setup, /setup/… ở NEW. Đường mới của trang Midnight khai thẳng dưới /setup/ (midnight.py).
Khoá app, kiểm dịch vụ, dò công cụ ở cau/ lõi (codes, connections, tools) vì SSH, Argo, phiên PROD cùng dùng."""

from __future__ import annotations

from pathlib import Path

import cai_dat

from cau import codes, connections, export, pages, prod_access, workspaces
from man.setup.cau import midnight, setup
from nguon.argo import login

PAGE_DIR = Path(__file__).resolve().parent.parent / "trang"
PREFIX = ("/setup", "/cai-dat")


def page(h, q):
    """Đọc mỗi lần mở trang như 1.22 (sửa trang không phải khởi động lại cầu khi phát triển)."""
    return h._send(pages.tool_page(pages.page_file(PAGE_DIR, "setup", PAGE_DIR / "setup.css"), h.shared_js()), "text/html; charset=utf-8")


def _b(d: dict, k: str) -> str:
    return str(d.get(k) or "")


def _ws() -> str:
    """Workspace của yêu cầu (routes.open_scope đã đặt theo header X-Jig-Workspace)."""
    return str(workspaces.active().get("ma") or "")


def prod_check(d: dict) -> dict:
    """AC-364: Check của hộp PROD access. Có nguon: xoá đệm nguồn đó rồi kiểm lại nguồn đó; không có: xoá đệm và kiểm lại cả bốn."""
    n, ws = _b(d, "nguon"), _ws()
    if n and n not in prod_access.NGUON:
        return {"loi": "Unknown PROD source."}
    prod_access.forget(n or None, ws)
    if n:
        prod_access.one(ws, n, fresh=True)
    return prod_access.view(ws, fresh=not n)


ROUTES = {
    ("GET", "/cai-dat"): page,
    ("GET", "/cai-dat/trang-thai"): lambda h, q: h._json(setup.setup_status()),
    ("POST", "/cai-dat/ma/dat-lai"): lambda h, d: h._json(codes.setup_reset_code(h.headers.get("X-Jig-App", ""))),
    ("POST", "/cai-dat/ma"): lambda h, d: h._json(codes.setup_set_code(str(d["moi"]), str(d.get("cu", "")))),
    ("POST", "/cai-dat/token"): lambda h, d: h._json(setup.setup_token(str(d["khoa"]), str(d["gia_tri"]))),
    ("POST", "/cai-dat/kiem"): lambda h, d: h._json(connections.setup_check(str(d["muc"]))),
    ("POST", "/cai-dat/argo"): lambda h, d: h._json(setup.setup_argo(str(d["token"]))),
    ("POST", "/cai-dat/cong-cu/do"): lambda h, d: h._json(setup.setup_tools(True)),
    ("POST", "/cai-dat/to-chuc"): lambda h, d: h._json(setup.setup_org_save(d.get("gia_tri") if isinstance(d.get("gia_tri"), dict) else {})),
    ("POST", "/cai-dat/to-chuc/kiem"): lambda h, d: h._json(setup.setup_org_check(str(d.get("ten") or ""), str(d.get("url") or ""))),
    ("POST", "/cai-dat/cong-cu"): lambda h, d: h._json(setup.setup_tool_check(str(d["ten"]), str(d.get("duong") or ""))),
    ("POST", "/cai-dat/xuat"): lambda h, d: h._json(export.setup_export(d.get("bat") is True, list(d.get("du_an") or []))),
    ("POST", "/cai-dat/cai-aws"): lambda h, d: h._json(cai_dat.install_aws()),
    ("POST", "/cai-dat/aws/dang-nhap"): lambda h, d: h._json(cai_dat.aws_login()),
    ("POST", "/cai-dat/aws/huy"): lambda h, d: h._json(cai_dat.aws_cancel()),
    ("POST", "/cai-dat/aws/ds"): lambda h, d: h._json(cai_dat.aws_list()),
    ("POST", "/cai-dat/aws/them"): lambda h, d: h._json(cai_dat.add_profile(list(d["ds"]))),
}
NEW = {"/setup" + p[len("/cai-dat"):]: p for _, p in ROUTES}  # bí danh /setup… của đường 1.22 (tính trước khi thêm đường Midnight)

# FR-209 đến FR-213: đường của trang Midnight (cả Mac, không gắn Project). Dựng bảng mới thay vì sửa ROUTES tại chỗ (AC-201: hằng viết hoa không ai sửa tại chỗ)
ROUTES = {**ROUTES, **{
    ("GET", "/setup/m"): lambda h, q: h._json(midnight.view()),
    ("GET", "/setup/cho"): lambda h, q: h._json(midnight.waiting()),  # AC-456: vòng poll khi chờ đăng nhập, cài, phiên bản; không đọc Keychain
    ("POST", "/setup/luu"): lambda h, d: h._json(midnight.save(_b(d, "tab"), d.get("gia_tri") if isinstance(d.get("gia_tri"), dict) else {})),
    ("POST", "/setup/ep/thu"): lambda h, d: h._json(midnight.ep_test(_b(d, "khoa"), _b(d, "url"))),
    ("POST", "/setup/ket-noi/thu"): lambda h, d: h._json({**midnight.check(_b(d, "u")), "m": midnight.view()}),
    ("POST", "/setup/ket-noi/token"): lambda h, d: h._json({**midnight.save_token(_b(d, "u"), _b(d, "gia_tri"), _b(d, "user")), "m": midnight.view()}),
    ("POST", "/setup/ket-noi/quen"): lambda h, d: h._json(midnight.forget(_b(d, "u"))),
    ("POST", "/setup/kiem-het"): lambda h, d: h._json(midnight.check_all(d.get("nhe") is True)),
    ("POST", "/setup/cong-cu/quet"): lambda h, d: h._json(midnight.tool_scan()),
    ("POST", "/setup/cong-cu/duong"): lambda h, d: h._json(midnight.tool_path(_b(d, "ten"), _b(d, "duong"))),
    ("POST", "/setup/chia-se/tat"): lambda h, d: h._json(midnight.sharing_off()),
    ("POST", "/setup/argo/dang-nhap"): lambda h, d: h._json(login.argo_login(d.get("rieng") is True)),  # M-ST4: Sign in to Argo bằng trình duyệt (1.22)
    ("POST", "/setup/argo/huy"): lambda h, d: h._json(login.argo_cancel()),
    ("POST", "/setup/argo-prod/dang-nhap"): lambda h, d: h._json(midnight.argo_prod_login()),  # FR-211, D-18: Sign in to Argo của phần PROD, token vào Keychain
    ("POST", "/setup/argo-prod/huy"): lambda h, d: h._json(midnight.argo_prod_cancel()),
    ("GET", "/setup/prod"): lambda h, q: h._json(prod_access.view(_ws())),  # AC-364 (FR-233): C-PROD-1 của bốn nguồn, không chặn
    ("POST", "/setup/prod/kiem"): lambda h, d: h._json(prod_check(d)),
    ("GET", "/setup/nghi"): lambda h, q: h._json(midnight.nghi()),  # AC-393: {ve_thap, nghi_phut, da_luu}, cả Mac (vo AC-372 đọc)
}}
SCOPE = {("GET", "/cai-dat"): "mac_page", ("GET", "/cai-dat/trang-thai"): "mac_get", ("GET", "/setup/m"): "mac_get", ("GET", "/setup/cho"): "mac_get", ("GET", "/setup/prod"): "mac_get", ("GET", "/setup/nghi"): "mac_get", **{k: "mac_post" for k in ROUTES if k[0] == "POST"}}
STARTUP = (midnight.apply,)  # nhớ mã, thời gian nghỉ PROD theo Setup › Security (tệp chưa có thì giữ mặc định 1.22)

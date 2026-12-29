"""Màn Secrets (FR-215): fetch, so env, Fill secrets, push, ma trận. Gọi AWS qua nguon/aws, bảng build qua nguon/jenkins. Đường đã có tiền tố /sm/."""

from __future__ import annotations

from pathlib import Path

from cau import pages, prod_access
from man.secret.cau import matrix, midnight, sm
from nguon.aws import prod as aws_prod
from nguon.aws import sso

# AC-382 (FR-238): phép kiểm C-PROD-1 của AWS PROD đăng ký lúc cầu nạp màn (không chờ trang nạp, AC-509), để Setup và Connections đọc qua
# prod_access.view(). fn(ws) chạy ở chế độ nền (chỉ cache SSO); quen: forget("aws") làm lượt kiểm kế tiếp hỏi sts.
# AC-416 (FR-244): co = «đã cấu hình» theo nguồn (Setup gán profile PROD hoặc có tệp PROD đã lưu), không theo Project khai PROD.
prod_access.register("aws", aws_prod.prod_ready, quen=aws_prod.forget_prod, co=aws_prod.cau_hinh)

PAGE_DIR = Path(__file__).resolve().parent.parent / "trang"
PAGE_MIDNIGHT = pages.page_file(PAGE_DIR, "sm", PAGE_DIR / "sm.css")  # PRD Jig Midnight §4.6: màn dựng theo prototype
PREFIX = ("/sm", "/secret")

q1 = lambda q, k: q.get(k, [""])[0]


def page(h, q):
    """/secret là màn Midnight. Lối vào cũ của trang 1.22 (tham số «cu», gỡ ở AC-392, FR-238) cũng ra màn Midnight: không còn nhánh theo tham số."""
    return h._send(pages.tool_page(PAGE_MIDNIGHT, h.shared_js()), "text/html; charset=utf-8")


ROUTES = {
    ("GET", "/secret"): page,
    # PRD Jig Midnight FR-200 đến FR-204
    ("GET", "/sm/profile"): lambda h, q: h._json(midnight.profiles("moi" in q)),
    ("GET", "/sm/dang-nhap"): lambda h, q: h._json(sso.view()),
    ("POST", "/sm/dang-nhap"): lambda h, d: h._json(sso.start(str(d.get("profile") or ""))),
    ("POST", "/sm/dang-nhap/huy"): lambda h, d: h._json(sso.cancel()),
    ("GET", "/sm/prod"): lambda h, q: h._json({"prod": midnight.prod_row("moi" in q)}),  # AC-382: C-PROD-1 của AWS PROD; moi: kiểm lại (sts)
    ("GET", "/sm/ds"): lambda h, q: h._json(midnight.secrets(q1(q, "profile"), "moi" in q)),
    ("GET", "/sm/gia-tri"): lambda h, q: h._json(midnight.reveal(q1(q, "env"), q1(q, "secret"), q1(q, "field"), q1(q, "dich"))),
    ("POST", "/sm/fetch-mot"): lambda h, d: h._json(midnight.fetch(d)),
    ("POST", "/sm/day-thu"): lambda h, d: h._json(midnight.push_plan(str(d.get("env") or ""), d.get("keys"), str(d.get("profile") or ""))),  # AC-698: keys của Save and push; profile: tab Secrets
    ("GET", "/sm/khac"): lambda h, q: h._json(midnight.changes(q1(q, "env"), q1(q, "profile"), q1(q, "secret"), q1(q, "field"))),  # value cũ, mới của các field khác AWS
    ("GET", "/sm/sso"): lambda h, q: h._json(sm.sm_sso("moi" in q)),
    ("GET", "/sm/tep"): lambda h, q: h._json(sm.sm_file()),
    ("GET", "/sm/doi-chieu"): lambda h, q: h._json(sm.view_compare(q1(q, "env"), q.get("che_do", ["build"])[0])),
    ("GET", "/sm/ma-tran"): lambda h, q: h._json(matrix.matrix()),
    ("GET", "/sm/vi-tri"): lambda h, q: h._json(matrix.locate(q1(q, "env"), q1(q, "service"))),
    ("GET", "/sm/truong"): lambda h, q: h._json(sm.sm_fields(q1(q, "env"))),
    ("POST", "/sm/so"): lambda h, d: h._json(sm.sm_compare(d)),
    ("POST", "/sm/so-env"): lambda h, d: h._json(sm.sm_compare_env(str(d.get("env_a", "")), str(d.get("env_b", "")))),
    ("POST", "/sm/xoa"): lambda h, d: h._json(sm.sm_delete(str(d["env"]), str(d["ten"]), str(d.get("ma_xn") or ""))),
    ("POST", "/sm/finder"): lambda h, d: h._json(midnight.show_in_finder(str(d.get("env") or ""), str(d.get("ten") or ""))),
    ("POST", "/sm/do"): lambda h, d: h._json(sm.sm_measure(str(d["env"]))),
    ("POST", "/sm/day-lap"): lambda h, d: h._json(sm.sm_push_plan(str(d["env"]), str(d["profile"]))),
    ("POST", "/sm/day"): lambda h, d: h._json(sm.sm_push(str(d["ma"]), str(d["xac_nhan"]), str(d.get("ma_xn") or ""), [str(x) for x in d.get("chon") or []])),
    ("POST", "/sm/them-thieu"): lambda h, d: h._json(sm.sm_add_missing(d, str(d.get("ma_xn") or ""))),
    ("POST", "/sm/so-truong"): lambda h, d: h._json(sm.sm_same_values(str(d.get("env") or ""), d.get("secret"), d.get("gt"))),  # AC-394: chỉ tên field trùng, không value
    ("POST", "/sm/dan"): lambda h, d: h._json(sm.sm_paste_log(str(d["env"]), str(d["service"]), d.get("so"))),
    ("POST", "/sm/luu"): lambda h, d: h._json(sm.sm_save(str(d["env"]), d["thay"], str(d.get("ma_xn") or ""))),
    ("POST", "/sm/bo-qua"): lambda h, d: h._json(matrix.ignore_add(d)),
    ("POST", "/sm/doi-chieu"): lambda h, d: h._json(sm.start_compare(str(d["env"]), str(d["che_do"]))),
}
SCOPE = {
    ("GET", "/secret"): "page", ("GET", "/sm/sso"): "mac_get",
    **{("GET", p): "project_get" for p in ("/sm/tep", "/sm/doi-chieu", "/sm/ma-tran", "/sm/vi-tri", "/sm/truong", "/sm/profile", "/sm/ds", "/sm/gia-tri", "/sm/khac", "/sm/dang-nhap", "/sm/prod")},
    **{k: "project_post" for k in ROUTES if k[0] == "POST"},  # gồm /sm/dang-nhap, /sm/dang-nhap/huy: phiên SSO là của cả Mac nhưng mở từ màn Secrets của một Project
}
NEW: dict = {}
PLANS = {"/sm/day": lambda: sm.push_plans}  # AC-619 (FR-238): Fetch cũ /sm/lap + /sm/fetch đã gỡ; Fetch là /sm/fetch-mot (midnight.fetch)
PLAN_ENV = {"/sm/day": lambda: sm.push_plans}

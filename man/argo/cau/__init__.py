"""Màn Argo CD (FR-215, FR-192 đến FR-199, FR-217): bảng một env có pod, Sync, Hard refresh, Why?, Pod logs (Live tail), Ask Claude, Reload secrets, Restart pods (xoá ReplicaSet),
Delete pod, Service links, đăng nhập (qua nguon/argo). Mọi đường đã có tiền tố /argo/.
AC-552 (FR-292): vi-sao, log, log/c, log/song, log/tai, hoi đọc được app vừa tìm thấy qua /argo/tim (doc=True); sync/mo, sync, lam-moi, xoa/mo, xoa, ban, links giữ từ chối."""

from __future__ import annotations

from pathlib import Path

from cau import pages
from man.argo.cau import argo, argo_hoi, argo_log, argo_xoa
from nguon.argo import login

PAGE_DIR = Path(__file__).resolve().parent.parent / "trang"
PAGE = pages.page_file(PAGE_DIR, "argo", PAGE_DIR / "argo.css")  # Midnight: CSS riêng của màn (tiền tố .ag-), trang bọc trong @layer man
PREFIX = ("/argo",)

q1 = lambda q, k: q.get(k, [""])[0]

ROUTES = {
    ("GET", "/argo"): lambda h, q: h._send(pages.tool_page(PAGE, h.shared_js()), "text/html; charset=utf-8"),
    ("GET", "/argo/app"): lambda h, q: h._json(argo.argo_list("moi" in q)),
    ("GET", "/argo/sync"): lambda h, q: h._json(argo.sync_state(q1(q, "app"))),  # FR-127: tiến độ của một app vừa sync
    ("GET", "/argo/commit"): lambda h, q: h._json(argo.commits(q.get("c", []))),  # FR-164: commit của service từ image tag, nhiều cặp repo=tag
    ("GET", "/argo/ban"): lambda h, q: h._json(argo.revision(q1(q, "app"), q1(q, "rev"))),  # FR-164: tin commit của revision manifest
    ("GET", "/argo/vi-sao"): lambda h, q: h._json(argo.aws(q1(q, "app"), "moi" in q) if q1(q, "phan") == "aws"  # AC-707: mở rộng dòng chỉ đọc khoá AWS, app của bảng
                                                   else argo.why(q1(q, "app"), "moi" in q, doc=True)),  # FR-165: Why?, ba phần đầu; AC-552: đọc được app vừa tìm thấy
    ("GET", "/argo/log"): lambda h, q: h._json(argo_log.view(q1(q, "app"), q1(q, "pod"), q1(q, "c"), q1(q, "prev") == "1", q1(q, "full") == "1", doc=True)),  # FR-165: Pod logs, chỉ đọc
    ("GET", "/argo/xoa/tien-do"): lambda h, q: h._json(argo_xoa.progress(q1(q, "id"))),  # FR-166: tiến độ của một việc xoá
    ("GET", "/argo/trang-thai"): lambda h, q: h._json(login.argo_view()),
    ("GET", "/argo/bang"): lambda h, q: h._json(argo.table(q1(q, "env"), "moi" in q, q1(q, "repo"), q1(q, "app"))),  # FR-192: bảng một env kèm pod, ReplicaSet, Secret (resource-tree), token theo cụm; repo=: một dòng (FR-193); app=: đọc theo tên (AC-706)
    ("GET", "/argo/tim"): lambda h, q: h._json(argo.tim(q1(q, "env"), q1(q, "q"), "moi" in q)),  # AC-550 (FR-290): tìm app của cụm theo chữ, chỉ đọc, không Activity
    ("GET", "/argo/links"): lambda h, q: h._json(argo.links(q1(q, "app"))),  # FR-196: Service nội bộ và HTTPRoute (managed-resources)
    ("GET", "/argo/quyen"): lambda h, q: h._json(argo.quyen(q1(q, "env"), "moi" in q)),  # AC-380 (C-PROD-2): can-i sync, delete từng app của env cụm prod
    ("GET", "/argo/log/c"): lambda h, q: h._json(argo_log.containers(q1(q, "app"), q1(q, "pod"), doc=True)),  # AC-512: container của pod, không Why?
    ("GET", "/argo/log/song"): lambda h, q: argo_log.follow(h, q1(q, "app"), q1(q, "pod"), q1(q, "c"), q1(q, "prev") == "1", q1(q, "w"), doc=True),  # FR-198: Live tail, NDJSON giữ mở
    ("POST", "/argo/sync/mo"): lambda h, d: h._json(argo.sync_plan(str(d["app"]))),  # FR-127: mở hộp Sync, chỉ đọc
    ("POST", "/argo/lam-moi"): lambda h, d: h._json(argo.hard_refresh(str(d["app"]))),  # FR-217: Hard refresh, chỉ GET ?refresh=hard; không kế hoạch, không gõ env, không Activity (Q-5)
    ("POST", "/argo/sync"): lambda h, d: h._json(argo.sync_run(str(d["ma"]), str(d.get("xac_nhan") or ""), str(d.get("ma_xn") or ""))),
    ("POST", "/argo/log/tai"): lambda h, d: h._json(argo_log.download(str(d["app"]), str(d["pod"]), str(d["c"]), bool(d.get("prev")), doc=True)),  # FR-165: Download đã che vào ~/Downloads
    ("POST", "/argo/log/finder"): lambda h, d: h._json(argo_log.show_in_finder(str(d.get("ten") or ""))),
    ("POST", "/argo/hoi"): lambda h, d: h._json(argo_hoi.ask(str(d["app"]), str(d.get("pod") or ""), str(d.get("c") or ""), bool(d.get("prev")))),  # FR-165: Ask Claude
    ("POST", "/argo/xoa/mo"): lambda h, d: h._json(argo_xoa.open_plan(str(d["app"]), str(d["viec"]), str(d.get("pod") or ""), str(d.get("secret") or ""))),  # FR-166: kế hoạch, chỉ đọc
    ("POST", "/argo/xoa"): lambda h, d: h._json(argo_xoa.run(str(d["ma"]), str(d.get("xac_nhan") or ""), str(d.get("ma_xn") or ""))),  # FR-166: GHI, quyền là token Argo (can-i)
    ("POST", "/argo/dang-nhap"): lambda h, d: h._json(login.argo_login(bool(d.get("rieng")))),
    ("POST", "/argo/huy"): lambda h, d: h._json(login.argo_cancel()),
    ("POST", "/argo/app"): lambda h, d: h._json(login.argo_app_report(d)),
}
SCOPE = {
    ("GET", "/argo"): "page", ("GET", "/argo/trang-thai"): "mac_get",
    **{("GET", p): "project_get" for p in ("/argo/app", "/argo/sync", "/argo/commit", "/argo/ban", "/argo/vi-sao", "/argo/log", "/argo/xoa/tien-do", "/argo/bang", "/argo/links", "/argo/log/song", "/argo/quyen", "/argo/log/c", "/argo/tim")},
    **{("POST", p): "project_post" for p in ("/argo/sync/mo", "/argo/sync", "/argo/lam-moi", "/argo/log/tai", "/argo/log/finder", "/argo/hoi", "/argo/xoa/mo", "/argo/xoa")},
    **{("POST", p): "mac_post" for p in ("/argo/dang-nhap", "/argo/huy", "/argo/app")},
}
NEW: dict = {}
PLANS = {"/argo/sync": lambda: argo.sync_plans, "/argo/xoa": lambda: argo_xoa.delete_plans}


class TypedEnv:
    """FR-171, FR-237 (AC-381): server đòi gõ env theo kế hoạch (cau/server._plan_env đọc .get(ma)["env"]). Env của kế hoạch là env sẽ gõ (trường go:
    «PROD» khi env đi cụm PROD, kể cả PREPROD uses PROD), không phải env thật: confirm.refusal của lõi từ chối «PREPROD» mà không sửa lõi. PLANS giữ kế hoạch gốc cho 409."""

    def __init__(self, store):
        self.store = store

    def get(self, code, default=None):
        p = self.store.get(code)
        if not isinstance(p, dict):
            return default
        return {"env": p.get("go") or argo.type_env(p.get("env") or "")}


PLAN_ENV = {"/argo/sync": lambda: TypedEnv(argo.sync_plans), "/argo/xoa": lambda: TypedEnv(argo_xoa.delete_plans)}  # Sync, xoá gõ ở mọi env: confirm.TYPE_ALWAYS

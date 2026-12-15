"""Màn Jenkins (FR-215): đường, bảng phạm vi, trang. Đường 1.22 không tiền tố (/bang, /ke-hoach…) vẫn là khoá trong bảng để mọi chốt
(phạm vi, PROD, kế hoạch) giữ nguyên; tên mới có tiền tố /jenkins/ ở NEW trỏ về cùng đường (cau/routes.canonical)."""

from __future__ import annotations

import json
from pathlib import Path

import du_an

from cau import pages
from man.jenkins.cau import bang, jenkins
from nguon.argo import anh as argo_anh
from nguon.jenkins import client as jk

PAGE_DIR = Path(__file__).resolve().parent.parent / "trang"
PAGE = pages.page_file(PAGE_DIR, "jenkins", PAGE_DIR / "jenkins.css")  # Midnight: CSS của màn trong @layer man, không còn ui/cong-cu.css
PREFIX = ("/jenkins",)

q1 = lambda q, k: q.get(k, [""])[0]

ROUTES = {
    ("GET", "/jenkins"): lambda h, q: h._send(pages.tool_page(PAGE, h.shared_js()), "text/html; charset=utf-8"),
    ("GET", "/bang"): lambda h, q: h._json(jk.status_table("moi" in q)),
    ("GET", "/toi"): lambda h, q: h._json(jk.me("moi" in q)),  # FR-161
    ("GET", "/lich-su"): lambda h, q: h._send(json.dumps(jenkins.history(), ensure_ascii=False).encode("utf-8")),
    ("GET", "/build"): lambda h, q: h._json(jenkins.view_build(q1(q, "url"))),
    ("GET", "/log"): lambda h, q: h._json(jenkins.view_log(q1(q, "url"), "loi" in q)),
    ("GET", "/viec/*"): lambda h, q: (lambda v: h._json(v) if v else h._json({"loi": "Job not found"}, 404))(jenkins.view_job(h.route[len("/viec/"):], du_an.state().pinned)),
    ("POST", "/ke-hoach"): lambda h, d: h._json(jenkins.build_plan(str(d["env"]), [str(x) for x in d["repo"]], [str(x) for x in d.get("param") or []])),
    ("POST", "/chay"): lambda h, d: h._json(jenkins.begin(str(d["ma"]), str(d["xac_nhan"]), str(d.get("ma_xn") or ""))),
    # Midnight (FR-179 đến FR-185): danh sách một env có stepper, Why failed?, Replay, Retrigger Helm, Rebuild, log chảy trực tiếp
    ("GET", "/jenkins/hang"): lambda h, q: h._json(bang.rows(q1(q, "env"), "moi" in q)),
    ("GET", "/jenkins/so-sanh"): lambda h, q: h._json(bang.compare()),
    ("GET", "/jenkins/vi-sao"): lambda h, q: h._json(bang.why(q1(q, "url"))),
    ("GET", "/jenkins/log-tu"): lambda h, q: h._json(jenkins.log_from(q1(q, "url"), int(q1(q, "tu") or 0))),
    ("GET", "/jenkins/rebuild/tham-so"): lambda h, q: h._json(jenkins.rebuild_view(q1(q, "url"))),  # FR-224: param của build gốc cho hộp Rebuild
    ("GET", "/jenkins/argo"): lambda h, q: h._json(argo_anh.rollout(q1(q, "env"), q1(q, "repo").split(","), "moi" in q)),  # cột Argo: image trên Argo sau build success
    ("POST", "/jenkins/replay/ke-hoach"): lambda h, d: h._json(jenkins.replay_plan([str(x) for x in d["url"]], "replay")),
    ("POST", "/jenkins/replay"): lambda h, d: h._json(jenkins.replay_begin(str(d["ma"]), "replay")),
    ("POST", "/jenkins/helm/ke-hoach"): lambda h, d: h._json(jenkins.replay_plan([str(d["url"])], "helm")),
    ("POST", "/jenkins/helm"): lambda h, d: h._json(jenkins.replay_begin(str(d["ma"]), "helm")),
    ("POST", "/jenkins/rebuild"): lambda h, d: h._json(jenkins.rebuild(str(d["url"]), d)),
}
SCOPE = {
    ("GET", "/jenkins"): "page",
    **{("GET", p): "project_get" for p in ("/bang", "/toi", "/lich-su", "/build", "/log", "/viec/*")},
    ("POST", "/ke-hoach"): "project_post", ("POST", "/chay"): "project_post",
    **{("GET", p): "project_get" for p in ("/jenkins/hang", "/jenkins/so-sanh", "/jenkins/vi-sao", "/jenkins/log-tu", "/jenkins/rebuild/tham-so", "/jenkins/argo")},
    **{("POST", p): "project_post" for p in ("/jenkins/replay/ke-hoach", "/jenkins/replay", "/jenkins/helm/ke-hoach", "/jenkins/helm", "/jenkins/rebuild")},
}
NEW = {"/jenkins/" + p.lstrip("/"): p for p in ("/bang", "/toi", "/lich-su", "/build", "/log", "/viec/*", "/ke-hoach", "/chay")}
PLANS = {"/chay": lambda: jenkins.plans, "/jenkins/replay": lambda: jenkins.replay_plans, "/jenkins/helm": lambda: jenkins.replay_plans}  # AD-W5: kế hoạch của Project khác thì 409 trước mọi chốt
PLAN_ENV = {"/chay": lambda: jenkins.plans, "/jenkins/replay": lambda: jenkins.replay_plans, "/jenkins/helm": lambda: jenkins.replay_plans}  # chốt PROD, gõ env (PREPROD, PROD) theo env của kế hoạch
STARTUP = (jenkins.load_jobs,)

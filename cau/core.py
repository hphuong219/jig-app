"""Đường của khung (FR-215): không thuộc màn nào. Shell, module ui/, phiên bản, Project và workspace, mã xác nhận, phiên PROD, Activity, Connections.
FR-173: không còn vai (/vai, /vai/cong-cu, /vai/xong) và Copy request for DevOps (/yeu-cau).
Khai như một màn (ROUTES, SCOPE) để cau/routes.py gom cùng các màn; cau/server.py không khai đường nào."""

from __future__ import annotations

import os
import time
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from cau import activity, codes, config, connections, pages, project, prod_session, runner, workspaces

SHELL = Path(config.BRIDGE_FILE).resolve().parent / "shell.html"  # khung: rail, topbar, Bảng lệnh, nhúng các màn
PREFIX: tuple = ()


def shell(h, q):
    # FR-167, FR-168: theme Midnight và ui/ui.css (@layer ui) cho rail, topbar, palette; token 1.22 (bí danh) cho phần Explorer chưa dời
    return h._send(SHELL.read_text(encoding="utf-8").replace("/*__MIDNIGHT__*/", pages.MIDNIGHT).replace("/*__UI__*/", pages.UI).encode("utf-8"), "text/html; charset=utf-8")


def ui_sample(h, q):
    """Trang tham khảo khi phát triển; bản dựng không chép tệp này nên đường không có trong app."""
    if not (config.UI_DEV / "mau.html").exists():
        return h._json({"loi": "Not found"}, 404)
    m = {"dark": "@media all{", "light": "@media not all{"}.get(parse_qs(urlparse(h.path).query).get("theme", [""])[0], "@media (prefers-color-scheme:dark){")
    return h._send((config.UI_DEV / "mau.html").read_text(encoding="utf-8").replace("__CSS__", pages.CSS.replace("@media (prefers-color-scheme:dark){", m)).encode("utf-8"), "text/html; charset=utf-8")


def ui_module(h, q):
    """FR-169: module dùng chung của trang Midnight (/ui/jig.js, /ui/brand.js). Chỉ tệp trong danh sách của cau/pages.MODULES."""
    body = pages.module(h.route[len("/ui/"):])
    if body is None:
        return h._json({"loi": "Not found"}, 404)
    return h._send(body, "text/javascript; charset=utf-8")


def log_view(h, q):
    filter_by = {k: q.get(k, [""])[0] for k in ("du_an", "env", "repo", "thao_tac")}
    if h.route == "/nhat-ky":
        return h._json(activity.log_view(filter_by))
    body = activity.log_csv(filter_by)
    h.send_response(200)
    h.send_header("Content-Type", "text/csv; charset=utf-8")
    h.send_header("Content-Disposition", "attachment; filename=jig-activity-" + time.strftime("%Y%m%d-%H%M") + ".csv")
    h.send_header("Content-Length", str(len(body)))
    h.send_header("X-Content-Type-Options", "nosniff")
    h.send_header("Cache-Control", "no-store")
    h.end_headers()
    return h.wfile.write(body)


ROUTES = {
    ("GET", "/"): shell,
    ("GET", "/ui/mau"): ui_sample,
    ("GET", "/ui/*"): ui_module,
    ("GET", "/phien-ban"): lambda h, q: h._json({"ung_dung": "cfm-devops", "so": os.environ.get("JIG_SO", "")}),  # app nhận ra cầu của mình; so = CFBundleVersion của app đã chạy cầu (FR-251, AC-406), rỗng khi chạy từ repo
    ("GET", "/phien-prod"): lambda h, q: h._json(prod_session.view()),  # FR-101: phiên PROD riêng, chỉ trạng thái, không token
    ("GET", "/ma/nho"): lambda h, q: h._json(codes.code_memory_view()),  # FR-88: trang chỉ hiển thị, cầu quyết
    ("GET", "/workspace"): lambda h, q: h._json(workspaces.view()),  # FR-129
    ("GET", "/nhat-ky"): log_view,
    ("GET", "/nhat-ky/xuat"): log_view,
    ("GET", "/ket-noi"): lambda h, q: h._json(connections.view("kiem" in q, "moi" in q)),
    ("POST", "/ma/quen"): lambda h, d: h._json(codes.forget_code(str(d.get("vi") or "nut"))),  # nút Forget code, app khi mở lại và khi thoát (FR-88)
    ("POST", "/ma/touch-id"): lambda h, d: h._json(codes.touch_id(h.headers.get("X-Jig-App", ""))),  # FR-102: chỉ app gọi, kèm khoá X-Jig-App
    ("POST", "/du-an/cap-nhat"): lambda h, d: h._json(project.updated(list(d["repos"]), str(d.get("ma") or ""))),
    ("POST", "/workspace/luu"): lambda h, d: h._json(workspaces.store(d)),  # FR-129
    ("POST", "/workspace/xoa"): lambda h, d: h._json(workspaces.delete(str(d["ma"]))),
    ("POST", "/workspace/doi"): lambda h, d: h._json(workspaces.switch(str(d["ma"]), str(d.get("du_an") or ""))),  # FR-130
    ("POST", "/du-an/doi"): lambda h, d: h._json(project.changed(str(d["ma"]))),
    ("POST", "/du-an/xoa"): lambda h, d: h._json(project.deleted(str(d["ma"]))),
    ("POST", "/du-an/quet-ma"): lambda h, d: h._json(project.rescan_of(str(d["ma"])) if d.get("ma") else project.rescan()),  # FR-141: quét lại mã ở Setup
    ("POST", "/du-an/tim"): lambda h, d: h._json(project.searched(str(d["link"]), str(d.get("luot") or ""), str(d.get("ma") or ""))),
    ("POST", "/du-an/tim/huy"): lambda h, d: h._json(project.find_stop(str(d["luot"]))),  # Cancel: giết mọi tiến trình con của lượt Find
    ("POST", "/tac-vu/huy"): lambda h, d: h._json(runner.cancel(d.get("id"))),  # D-102, AC-474: Cancel của tác vụ X-Jig-Task; id sai khuôn là 400
    ("GET", "/du-an/tim/tien-do"): lambda h, q: h._json(project.find_view((q.get("luot") or [""])[0])),
    ("POST", "/du-an/prod"): lambda h, d: h._json(project.prod_set(list(d["ds"]), d.get("bat") is True)),
    ("POST", "/du-an/repo-dung"): lambda h, d: h._json(project.repos_used(str(d.get("ma") or ""), list(d.get("tat") or []))),
    ("POST", "/du-an/sm"): lambda h, d: h._json(project.sm_done(str(d["env"]), str(d.get("profile") or ""), str(d["tag"]))),
    ("POST", "/du-an/them"): lambda h, d: h._json(project.added(str(d["ten"]), str(d["ma"]), str(d["tag"]), list(d["repos"]), d.get("chon") is not False, d.get("vao_ws") is True)),
    ("POST", "/phien-prod/dang-nhap"): lambda h, d: h._json(prod_session.sign_in(str(d.get("profile") or ""))),
    ("POST", "/phien-prod/dang-xuat"): lambda h, d: h._json(prod_session.sign_out()),
    ("POST", "/phien-prod/ve-thap"): lambda h, d: h._json(prod_session.set_idle_return(d.get("bat") is True)),
}
SCOPE = {
    **{k: "mac_get" for k in ROUTES if k[0] == "GET"},
    **{("POST", p): "project_post" for p in ("/du-an/cap-nhat", "/du-an/tim", "/du-an/sm", "/du-an/them", "/du-an/quet-ma", "/du-an/repo-dung")},
    **{("POST", p): "mac_post" for p in ("/ma/quen", "/ma/touch-id", "/workspace/luu", "/workspace/xoa", "/workspace/doi", "/du-an/doi", "/du-an/xoa", "/du-an/tim/huy", "/du-an/prod",
                                         "/phien-prod/dang-nhap", "/phien-prod/dang-xuat", "/phien-prod/ve-thap",
                                         "/tac-vu/huy")},
}
NEW: dict = {}

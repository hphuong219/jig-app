"""FR-133, AC-202: đường nào gắn với một Project, đường nào của cả Mac; yêu cầu chạy trong phạm vi nào.
FR-215: bảng đường và bảng phạm vi không khai ở đây mà gom từ cau/core.py (khung) và man/<màn>/cau/__init__.py (ROUTES, SCOPE của từng màn);
hai nơi khai cùng một đường thì báo lỗi ngay lúc nạp. Đường POST không có trong hai bảng thì coi là gắn Project (hỏng thì đóng).
Câu báo bằng tiếng Anh, nêu tên Project."""

from __future__ import annotations

import importlib
import json
from contextlib import contextmanager, nullcontext
from urllib.parse import parse_qs

import du_an

from cau import config, runner, workspaces

HEADER = "X-Jig-Project"
WS_HEADER = "X-Jig-Workspace"
SCOPES = ("project_get", "mac_get", "page", "mac_page", "project_post", "mac_post")


class RouteError(Exception):
    """Bảng đường của các màn mâu thuẫn: hai nơi khai cùng một đường, đường không có trong bảng phạm vi, phạm vi lạ."""


def owners() -> dict:
    """Tên → module khai đường: "core" là khung (cau/core.py), còn lại là màn theo thứ tự man.SCREENS."""
    import man
    return {"core": importlib.import_module("cau.core"), **{m: importlib.import_module(f"man.{m}.cau") for m in man.SCREENS}}


def collect(mods: dict) -> dict:
    """Gom ROUTES, SCOPE, NEW, PLANS, PLAN_ENV, RAW_POST, BODY_MAX của các màn. Trùng đường (kể cả tên mới), thiếu phạm vi hay phạm vi lạ thì RouteError."""
    t = {"routes": {}, "owner": {}, "scope": {}, "alias": {}, "plans": {}, "plan_env": {}, "raw": {}, "body_max": {}, "startup": [], "shutdown": [], "after_post": [], "extra_headers": []}
    for name, m in mods.items():
        for key, fn in getattr(m, "ROUTES", {}).items():
            if key in t["routes"]:
                raise RouteError(f"{key[0]} {key[1]} is declared by both {t['owner'][key]} and {name}")
            t["routes"][key], t["owner"][key] = fn, name
        for p, fn in getattr(m, "RAW_POST", {}).items():
            key = ("POST", p)
            if key in t["routes"] or p in t["raw"]:
                raise RouteError(f"POST {p} is declared by both {t['owner'].get(key)} and {name}")
            t["raw"][p], t["owner"][key] = fn, name
        own = [k for k, v in t["owner"].items() if v == name]
        scope = getattr(m, "SCOPE", {})
        for key in own:
            if scope.get(key) not in SCOPES:
                raise RouteError(f"{key[0]} {key[1]} of {name} has no scope in its SCOPE table")
        for key in scope:
            if t["owner"].get(key) != name:
                raise RouteError(f"SCOPE of {name} lists {key[0]} {key[1]}, which {name} does not declare")
        t["scope"].update(scope)
        for new, old in getattr(m, "NEW", {}).items():
            if new in t["alias"] or any(k[1] == new for k in t["routes"]):
                raise RouteError(f"{new} is declared twice (new name of {old} in {name})")
            if not any(k[1] == old for k in own) and old not in getattr(m, "RAW_POST", {}):
                raise RouteError(f"new name {new} of {name} points at {old}, which {name} does not declare")
            t["alias"][new] = old
        for k in ("plans", "plan_env", "body_max"):
            t[k].update(getattr(m, k.upper(), {}))
        if getattr(m, "AFTER_POST", None):  # việc sau mỗi câu trả lời của POST mang tiền tố của màn (kể cả đường lạ)
            t["after_post"] += [(p + "/", m.AFTER_POST) for p in m.PREFIX]
        t["extra_headers"] += list(getattr(m, "EXTRA_HEADERS", ()))
        t["startup"] += list(getattr(m, "STARTUP", ()))
        t["shutdown"] += list(getattr(m, "SHUTDOWN", ()))
    for new in t["alias"]:
        if any(k[1] == new for k in t["routes"]):
            raise RouteError(f"{new} is both a route and a new name")
    return t


TABLE = collect(owners())
ROUTES = TABLE["routes"]  # (phương thức, đường) → hàm(handler, q hay d); đường kết thúc bằng /* là tiền tố
RAW_POST = TABLE["raw"]  # đường POST thân thô: hàm(handler)
ALIAS = TABLE["alias"]  # tên mới có tiền tố của màn → đường 1.22 (bí danh trong một bản phát hành, FR-215)
PLANS, PLAN_ENV, BODY_MAX = TABLE["plans"], TABLE["plan_env"], TABLE["body_max"]
STARTUP, SHUTDOWN, AFTER_POST, EXTRA_HEADERS = TABLE["startup"], TABLE["shutdown"], TABLE["after_post"], TABLE["extra_headers"]
_by = lambda v: frozenset(k[1].removesuffix("*") for k, s in TABLE["scope"].items() if s == v)
PAGES = _by("page")  # trang của một Project: mã lạ thì trang báo lỗi, không rơi về Project khác
HEAD_PAGES = PAGES | _by("mac_page")  # trang nhận ?du_an= và có page_head (Setup là trang của cả Mac)
PROJECT_POST = _by("project_post")
MAC_POST = _by("mac_post")
PROJECT_GET = _by("project_get")  # đọc của một Project: header sai mã thì 400, không trả dữ liệu của Project khác. Đường GET còn lại của cả Mac hay gom mọi Project
PROJECT_GET_PREFIX = tuple(k[1][:-1] for k, s in TABLE["scope"].items() if s == "project_get" and k[1].endswith("*"))
GET_PREFIX = tuple((k[1][:-1], fn) for k, fn in ROUTES.items() if k[0] == "GET" and k[1].endswith("*"))


def canonical(raw: str) -> str:
    """Đường (kèm ?query) với tên mới đổi về đường 1.22 mà các bảng dùng làm khoá. Tên mới kết thúc bằng /* đổi theo tiền tố."""
    path, sep, query = raw.partition("?")
    if path in ALIAS:
        path = ALIAS[path]
    else:
        for new, old in ALIAS.items():
            if new.endswith("/*") and path.startswith(new[:-1]):
                path = old[:-1] + path[len(new) - 1:]
                break
    return path + sep + query


def find(method: str, path: str):
    """Hàm xử lý của đường, hay None."""
    fn = ROUTES.get((method, path))
    if fn is None and method == "GET":
        fn = next((f for pre, f in GET_PREFIX if path.startswith(pre)), None)
    return fn


MISSING = "This page did not say which project this is for, so nothing was sent. Refresh the page."
GONE_READ = "This project is no longer in Jig. Refresh this page."
OUTSIDE = "{ten} is not in the workspace you are using, so nothing was sent. Switch workspace first."


WS_GONE = "This workspace no longer exists, so nothing was sent. Pick another workspace."
PAGE_GONE = "This project is no longer in Jig."
PAGE_WS_GONE = "This workspace no longer exists."
BAD = "?"  # có gửi mà sai: khuôn lạ, hai giá trị khác nhau, hay mã không còn


def one(sent: list, right) -> str | None:
    """Giá trị duy nhất được gửi; None là không gửi, BAD là sai. Rỗng mà có mặt vẫn là có gửi (All projects)."""
    sent = [x.strip() for x in sent]
    if not sent:
        return None
    return sent[0] if len(set(sent)) == 1 and right(sent[0]) else BAD


def asked(headers, q: dict, path: str) -> str | None:
    """Mã Project của yêu cầu: header, và ?du_an= ở trang (khung nạp bằng địa chỉ nên không có header)."""
    return one([*(headers.get_all(HEADER) or []), *(q.get("du_an", []) if path in HEAD_PAGES else [])], lambda x: bool(du_an.CODE_RE.fullmatch(x)))


def asked_ws(headers, q: dict) -> str | None:
    return one([*(headers.get_all(WS_HEADER) or []), *q.get("ws", [])], lambda x: not x or bool(workspaces.CODE_RE.fullmatch(x)) and workspaces.find(x) is not None)


def bound(method: str, path: str) -> bool:
    if method == "POST":
        return path not in MAC_POST
    return path in PROJECT_GET or path in PAGES or path.startswith(PROJECT_GET_PREFIX)


@contextmanager
def within(ws: str | None, project):
    with workspaces.asked(ws), project:
        yield


def default_scope(ws: str | None):
    """Yêu cầu không nêu Project: Project đang dùng. Cửa sổ nêu workspace mà Project đang dùng không thuộc nó thì Project đầu của workspace đó."""
    w = workspaces.find(ws) if ws else None
    if w and w["du_an"] and du_an.selected()["ma"] not in w["du_an"]:
        return du_an.scope(w["du_an"][0])
    return du_an.scope_selected()


CANCEL_PATH = "/tac-vu/huy"


def open_scope(method: str, path: str, headers, query: str = ""):
    """Phạm vi Project (_open_scope) cộng tác vụ của X-Jig-Task (D-102, AC-474): id sai khuôn là 400; id đã bị Cancel thì không chạy gì,
    trả {huy, chua_gui}; còn lại cả yêu cầu chạy trong runner.task(id) để Cancel giết được tiến trình con nó mở."""
    sent = [x.strip() for x in headers.get_all(runner.TASK_HEADER) or []]
    tid = sent[0] if sent else ""
    if sent and (len(set(sent)) != 1 or not runner.TASK_ID.fullmatch(tid)):
        return None, ({"loi": "Bad request: " + runner.BAD_TASK}, 400)
    scope, refuse = _open_scope(method, path, headers, query)
    if refuse or not tid:
        return scope, refuse
    if path != CANCEL_PATH and runner.cancelled(tid):
        return None, (dict(runner.NOT_SENT), 200)
    return _with_task(scope, tid), None


@contextmanager
def _with_task(scope, tid: str):
    with scope, runner.task(tid):
        yield


def _open_scope(method: str, path: str, headers, query: str = ""):
    """(phạm vi, None) hay (None, (thân, mã HTTP)); thân là chuỗi thì là câu của trang báo lỗi. Đường ghi: thiếu header (khi đã bắt buộc) hay sai mã Project, mã workspace là 400,
    Project ngoài workspace của yêu cầu là 403. Đường đọc thiếu header: theo Project đang dùng; workspace lạ: All projects. Trang: mã lạ thì báo lỗi.
    Đường của cả Mac: POST chạy ngoài phạm vi Project, GET theo header nếu đúng; riêng đổi Project thì workspace lạ cũng bị từ chối."""
    q, write = parse_qs(query, keep_blank_values=True), method == "POST"
    code, ws = asked(headers, q, path), asked_ws(headers, q)
    if ws == BAD:
        if path in PAGES:
            return None, (PAGE_WS_GONE, 404)
        if write and (bound(method, path) or path == "/du-an/doi"):
            return None, ({"loi": WS_GONE, "sai_du_an": True}, 400)
        ws = None if write else ""
    if not bound(method, path):
        if write:
            return within(ws, nullcontext()), None
        try:
            return within(ws, du_an.scope(code) if code else default_scope(ws)), None
        except du_an.ProjectError:
            return within(ws, default_scope(ws)), None
    if code is None:
        if write and config.REQUIRE_PROJECT_HEADER:
            return None, ({"loi": MISSING, "sai_du_an": True}, 400)
        return within(ws, default_scope(ws)), None
    try:
        s = du_an.scope(code)
    except du_an.ProjectError:
        return None, (PAGE_GONE, 404) if path in PAGES else ({"loi": du_an.GONE if write else GONE_READ, "sai_du_an": True}, 400)
    if write:
        with workspaces.asked(ws):
            allowed = workspaces.active()["du_an"]
        if code not in allowed:
            return None, ({"loi": OUTSIDE.format(ten=(du_an.find(code) or {}).get("ten", code)), "sai_du_an": True}, 403)
    return within(ws, s), None


def script_text(x: object) -> str:
    """JSON nằm được trong <script>: không chuỗi nào đóng được thẻ."""
    return json.dumps(x).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")


def page_head() -> str:
    """FR-133: trang biết Project, workspace của mình lúc nạp, trước chung.js. Chưa có workspace nào và cửa sổ không nêu thì không có JIG_WS:
    trang không gửi X-Jig-Workspace, như 1.17 (SM-WC1)."""
    ws = f"window.JIG_WS={script_text(workspaces.active()['ma'])};" if workspaces.named() or workspaces.load()[0]["ds"] else ""
    return f"window.JIG_DU_AN={script_text(du_an.code())};{ws}window.JIG_ENVS={script_text([str(e).upper() for e in config.ENV_ORDER])};\n"  # FR-169: env của Project cho ui/jig.js


def error_page(text: str, css: str) -> bytes:
    """Trang báo lỗi: không có dữ liệu, không có JIG_DU_AN, JIG_WS của Project hay workspace nào."""
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Jig</title><style>{css}</style></head><body><main style="padding:var(--k-4)"><div class="j-bao j-bao--nang" role="alert">'
            f"<p>{text} Pick another one in the sidebar.</p></div></main></body></html>").encode("utf-8")

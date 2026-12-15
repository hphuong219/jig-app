"""nguon/jenkins/quyen_doc.py — C-PROD-2 của Jenkins PROD (FR-235, AC-602): đọc quyền Build, Replay theo job và quyền Approve (submit) theo build.
Chạy TRONG TIẾN TRÌNH CON (jenkins_cfm.py `quyen <env>`, `quyen-duyet <url>#<id input>…`), token chỉ ở đó. Hàm thuần nhận `jk` (client Guarded của
cụm prod), `J` (skill), `P` (du_an) làm tham số để test bằng Jenkins giả.

Chỉ GET. Không bao giờ GET `{job}/build` hay `…/buildWithParameters` (Jenkins cũ chạy build bằng GET), không POST gì. Jenkins core không lộ quyền
theo job, nên:
- đường A (Blue Ocean): `permissions.start` → build, `permissions.configure` → replay (lead chốt: Replay suy từ Configure);
- đường B (không Blue Ocean): đọc trang HTML của job và build cuối, tìm liên kết thanh bên; không nhận ra trang thì null.
- submit: bước `input` đang PAUSED có `submitter` (Blue Ocean steps): so id và nhóm (`whoAmI.authorities`) của user, admin được duyệt mọi bước;
  không có `submitter` thì theo quyền Build của job. Đường B không đọc được `submitter` → null.
Một lần đọc lỗi (5xx, quá giờ, mạng) → null cho mục đó, không ném ra ngoài."""

from __future__ import annotations

import re
import urllib.parse
from concurrent.futures import ThreadPoolExecutor

BLUE = "/blue/rest/organizations/jenkins"
CANT_SEE = "Your Jenkins PROD user cannot see this job."
CANT_BUILD = "Your Jenkins PROD user cannot build this job."
CANT_REPLAY = "Your Jenkins PROD user cannot replay this job (it needs Configure)."
NOT_CHECKED = "Permission not checked: Jenkins PROD did not report this permission."
NOT_CHECKED_SUBMIT = "Permission not checked: Jenkins PROD did not report who can approve."
NOT_APPROVER = "You are not an approver of this step (submitter: {})."
SUBMITTER_MAX = 200

# Thanh bên của trang job, build: bản cũ (div#tasks, a.task-link) và bản mới (jenkins-app-bar, app-sidebar)
SIDEBAR = re.compile(r'id="tasks"|class="[^"]*\btask-link\b|jenkins-app-bar|app-sidebar', re.I)
BUILD_LINK = re.compile(r'href="[^"]*/?build\?delay=', re.I)
REPLAY_LINK = re.compile(r'href="[^"]*/replay/?"', re.I)


def _one(build, replay, why_build: str = "", why_replay: str = "") -> dict:
    return {"quyen": {"build": build, "replay": replay},
            "ly_do": {"build": why_build if build is not True else "", "replay": why_replay if replay is not True else ""}}


def unseen() -> dict:
    return _one(False, False, CANT_SEE, CANT_SEE)


def unknown() -> dict:
    return _one(None, None, NOT_CHECKED, NOT_CHECKED)


def _flag(v):
    return v if isinstance(v, bool) else None


def blue_url(base: str, url: str) -> str:
    """`{base}/job/X/job/Y/…` → `{base}/blue/rest/organizations/jenkins/pipelines/X/pipelines/Y/…` (tên giữ nguyên mã hoá URL)."""
    base = base.rstrip("/")
    rest = url[len(base):] if url.startswith(base) else urllib.parse.urlsplit(url).path
    return base + BLUE + "".join("/pipelines/" + s for s in re.findall(r"/job/([^/]+)", rest)) + "/"


def chon_duong(jk, J, head=None) -> tuple[str, str]:
    """("A" | "B", X-Jenkins). Blue Ocean trả JSON có _class chứa «blueocean» thì A; 404, 403, lỗi khác thì B.
    head(jk, url) -> (json, x_jenkins): GET kèm header phiên bản; không có thì jk.get (không biết phiên bản)."""
    u = jk.url.rstrip("/") + BLUE + "/"
    try:
        d, ver = head(jk, u) if head else (jk.get(u), "")
    except (J.HttpError, OSError, ValueError):
        return "B", ""
    return ("A" if isinstance(d, dict) and "blueocean" in str(d.get("_class") or "").lower() else "B"), str(ver or "")[:40]


def ai_toi(jk, J, duong: str, toi: str) -> dict:
    """{id, nhom, admin}: id của /me (ready), nhóm của whoAmI (None khi không đọc được), admin của Blue Ocean (đường B: None)."""
    base = jk.url.rstrip("/")
    nhom = None
    try:
        d = jk.get(base + "/whoAmI/api/json", "name,authorities") or {}
        a = d.get("authorities") if isinstance(d, dict) else None
        nhom = [str(x) for x in a if isinstance(x, str)] if isinstance(a, list) else None
    except (J.HttpError, OSError, ValueError):
        pass
    admin = None
    if duong == "A":
        try:
            d = jk.get(base + BLUE + "/user/") or {}
            admin = _flag(((d.get("permission") if isinstance(d, dict) else None) or {}).get("administrator"))
        except (J.HttpError, OSError, ValueError):
            pass
    return {"id": str(toi or ""), "nhom": nhom, "admin": admin}


def _by_folder(jk, P, env: str, repos) -> dict:
    """{URL thư mục cha: [(repo, tên job)]} theo mẫu URL của Project (như table())."""
    out: dict = {}
    for r in repos:
        ju = P.url_job(jk.url, env, r).rstrip("/")
        parent, name = ju.rsplit("/job/", 1)
        out.setdefault(parent + "/", []).append((r, urllib.parse.unquote(name)))
    return out


def quyen_job_A(jk, J, P, env: str, repos) -> dict:
    """Đường A: một lượt GET mỗi thư mục cha (`…/pipelines/?limit=200`, tree=name,permissions; tree cắt mất permissions thì gọi lại một lần
    không tree). Job không có trong danh sách → thiếu Job/Read: false «cannot see». Thư mục 403 → mọi job false; 404 → bỏ qua (như table())."""
    out: dict = {}
    for parent, items in sorted(_by_folder(jk, P, env, repos).items()):
        u = blue_url(jk.url, parent) + "pipelines/?limit=200"
        try:
            lst = jk.get(u, "name,permissions")
            if isinstance(lst, list) and any(isinstance(x, dict) and "permissions" not in x for x in lst):
                lst = jk.get(u)
        except J.HttpError as e:
            if e.code == 404:
                continue
            for r, _ in items:
                out[r] = unseen() if e.code == 403 else unknown()
            continue
        except (OSError, ValueError):
            for r, _ in items:
                out[r] = unknown()
            continue
        if not isinstance(lst, list):
            for r, _ in items:
                out[r] = unknown()
            continue
        by = {str(x.get("name")): x.get("permissions") for x in lst if isinstance(x, dict)}
        for r, name in items:
            if name not in by:
                out[r] = unseen()
                continue
            p = by[name] if isinstance(by[name], dict) else {}
            b, rp = _flag(p.get("start")), _flag(p.get("configure"))
            out[r] = _one(b, rp, CANT_BUILD if b is False else NOT_CHECKED, CANT_REPLAY if rp is False else NOT_CHECKED)
    return out


def _job_B(jk, J, P, env: str, r: str) -> dict:
    ju = P.url_job(jk.url, env, r)
    try:
        page = jk.get(ju, raw=True) or ""
    except J.HttpError as e:
        return unseen() if e.code in (403, 404) else unknown()
    except (OSError, ValueError):
        return unknown()
    if not SIDEBAR.search(page):
        return unknown()
    b = bool(BUILD_LINK.search(page))
    try:
        last = jk.get(ju + "lastCompletedBuild/", raw=True) or ""
        rp = True if REPLAY_LINK.search(last) else (False if SIDEBAR.search(last) else None)
    except (J.HttpError, OSError, ValueError):  # 404: job chưa có build nào xong
        rp = None
    return _one(b, rp, CANT_BUILD, CANT_REPLAY if rp is False else NOT_CHECKED)


def quyen_job_B(jk, J, P, env: str, repos, par: int = 8) -> dict:
    """Đường B: trang job (`{job}/`) và build cuối (`{job}/lastCompletedBuild/`) dạng HTML, song song `par`. Có thanh bên: liên kết
    `build?delay=` → build, liên kết `/replay` → replay. Không nhận ra thanh bên → null. Job 403/404 → false «cannot see»."""
    repos = list(repos)
    with ThreadPoolExecutor(max(1, min(par, len(repos) or 1))) as tp:
        got = list(tp.map(lambda r: _job_B(jk, J, P, env, r), repos))
    return dict(zip(repos, got))


def build_of(jk, P, url: str, envs) -> tuple | None:
    """(env, repo, số) khi URL là build của Project dưới địa chỉ của client này."""
    for e in envs:
        for r in P.SERVICES:
            m = re.fullmatch(re.escape(P.url_job(jk.url, e, r)) + r"(\d+)/?", url)
            if m:
                return e, r, m.group(1)
    return None


def _sub(v, why: str = "") -> dict:
    return {"submit": v, "ly_do": "" if v is True else why}


def quyen_submit(jk, J, P, url: str, input_id: str, ai: dict, duong: str, envs, job_rights) -> dict:
    """{submit: true|false|null, ly_do}. job_rights(env) -> {repo: mục quyen_job} (chỉ gọi khi bước không có submitter)."""
    if duong != "A":
        return _sub(None, NOT_CHECKED_SUBMIT)
    k = build_of(jk, P, url, envs)
    if not k:
        return _sub(None, NOT_CHECKED_SUBMIT)
    env, repo, n = k
    u = blue_url(jk.url, P.url_job(jk.url, env, repo)) + f"runs/{n}/steps/"
    try:
        steps = jk.get(u, "id,state,input[id,submitter]")
    except (J.HttpError, OSError, ValueError):
        return _sub(None, NOT_CHECKED_SUBMIT)
    want = str(input_id or "").lower()
    step = next((s for s in steps or [] if isinstance(s, dict) and str(s.get("state") or "").upper() == "PAUSED"
                 and isinstance(s.get("input"), dict) and str(s["input"].get("id") or "").lower() == want), None) if isinstance(steps, list) else None
    if not step:
        return _sub(None, NOT_CHECKED_SUBMIT)
    who = [x.strip() for x in str(step["input"].get("submitter") or "").split(",") if x.strip()]
    if not who:
        q = ((job_rights(env) or {}).get(repo) or {}).get("quyen", {}).get("build")
        return _sub(q if isinstance(q, bool) else None, CANT_BUILD if q is False else NOT_CHECKED_SUBMIT)
    mine = {str(ai.get("id") or "").lower()} | {x.lower() for x in ai.get("nhom") or []}
    if any(x.lower() in mine for x in who if x):
        return _sub(True)
    if ai.get("admin") is True:
        return _sub(True)
    if ai.get("admin") is False and ai.get("nhom") is not None:
        return _sub(False, NOT_APPROVER.format(", ".join(who)[:SUBMITTER_MAX]))
    return _sub(None, NOT_CHECKED_SUBMIT)

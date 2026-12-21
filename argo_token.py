#!/usr/bin/env python3
"""argo_token.py — dùng token Argo do argo_sso.py hoặc argo_login.cjs lưu (Keychain, FR-100). Chạy TRÊN MAC. Không in token, không đụng devops.env.

  python3 argo_token.py trang-thai
  python3 argo_token.py chay health-check sit repo:tag     # gọi skill argo với token này

Skill ưu tiên biến môi trường hơn devops.env, nên chỉ cần đặt ARGO_NONPROD_TOKEN cho tiến trình con.
"""
from __future__ import annotations

import base64
import calendar
import contextlib
import http.client
import io
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from argparse import Namespace
from pathlib import Path

import keychain
import to_chuc
from jig_cfg import ROOT, SKILLS

FILE = Path(os.environ.get("CAU_ARGO_TOKEN", "~/.config/fa-cau/argo-nonprod.token")).expanduser()


TOKEN_VAR = {"nonprod": "ARGO_NONPROD_TOKEN", "prod": "ARGO_PROD_TOKEN"}  # FR-122: mỗi cụm một token


def read_token(which: str = "nonprod") -> str:
    """FR-100: Keychain trước; tệp của bản cũ chỉ còn khi chưa chuyển được (Keychain từ chối), vẫn dùng để không mất phiên.
    Cụm prod (FR-237): Keychain ARGO_PROD_TOKEN (Setup › Connections lưu bền); biến ARGO_PROD_TOKEN chỉ còn cho scope() của chính tiến trình này. Không tệp."""
    if which == "prod":  # FR-199, Q-M10: biến đã đặt (scope) trước, rồi Keychain ARGO_PROD_TOKEN
        t = os.environ.get("ARGO_PROD_TOKEN", "")
        if not t:
            try:
                t = keychain.get("ARGO_PROD_TOKEN")
            except keychain.KeychainError:
                t = ""
        return t
    try:
        t = keychain.get("ARGO_NONPROD_TOKEN")
    except keychain.KeychainError:
        t = ""
    if not t and FILE.is_file():
        try:
            t = FILE.read_text(encoding="utf-8").strip()
        except OSError:
            t = ""
    return t


def scope(which: str, t: str | None = None) -> str:
    """Tiến trình này chỉ mang token của một cụm: token cụm kia bị bỏ khỏi biến trước khi nhập skill, nên không thể đi tới Argo của cụm kia.
    t (AC-719): value người gọi đã đọc bằng read_token(which) thì dùng luôn, không đọc Keychain lần nữa."""
    if t is None:
        t = read_token(which)
    for c, var in TOKEN_VAR.items():
        os.environ.pop(var, None)
        if c == which and t:
            os.environ[var] = t
    return t


def _exp(t: str) -> float | None:
    """Trường exp của JWT (giây epoch), cùng luật keychain.info: không phải JWT, giải hỏng hay exp không phải số thì None. Không giữ value."""
    try:
        part = t.split(".")[1]
        e = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))["exp"]
    except (IndexError, KeyError, ValueError, TypeError, AttributeError):
        return None
    return float(e) if isinstance(e, (int, float)) and not isinstance(e, bool) else None


def _file_exp() -> float | None:
    """Tệp token của bản cũ (như read_token): exp của nó; không có tệp, tệp rỗng hay không phải JWT thì None."""
    try:
        t = FILE.read_text(encoding="utf-8").strip() if FILE.is_file() else ""
    except OSError:
        t = ""
    return _exp(t) if t else None


def _left(t: str) -> int:
    """AC-719: số phút còn lại của một value đã đọc (cùng luật status: không phải JWT, không exp hay hết hạn thì 0)."""
    e = _exp(t) if t else None
    return 0 if e is None else max(0, int((e - time.time()) // 60))


def _held(which: str) -> str:
    """AC-719 (phần Argo của AC-503, E-K6): tiến trình con đọc token của cụm đúng một lần, ở luồng chính trước mọi pool; còn hạn thì đặt
    vào biến (scope) và trả value, hết hạn hay thiếu thì "" (không scope, như trước). Không giữ ở biến module (D-111)."""
    t = read_token(which)
    if not _left(t):
        return ""
    scope(which, t)
    return t


def status(which: str = "nonprod") -> dict:
    """{co, con_phut}. AC-718 (phần Argo của AC-502, D-111): cờ có/không và exp lấy qua keychain.info (đệm của cầu, không value),
    không đọc value ra cầu. Thứ tự như read_token: prod thì biến ARGO_PROD_TOKEN của tiến trình (scope) trước; nonprod Keychain không có
    hay từ chối (info trả co False) thì tệp của bản cũ. Value không phải JWT: co False."""
    if which == "prod":
        t = os.environ.get("ARGO_PROD_TOKEN", "")
        e = _exp(t) if t else keychain.info("ARGO_PROD_TOKEN")["exp"]
    else:
        k = keychain.info("ARGO_NONPROD_TOKEN")
        e = k["exp"] if k["co"] else _file_exp()
    if e is None:
        return {"co": False, "con_phut": 0}
    return {"co": True, "con_phut": max(0, int((e - time.time()) // 60))}


def run(params_of: list[str]) -> None:
    which = to_chuc.cluster(params_of[1]) if len(params_of) > 1 else "nonprod"  # health-check sit repo:tag: env ở tham số thứ hai
    if not _held(which):
        sys.exit("Argo PROD token expired or missing. Sign in to Argo PROD in Setup." if which == "prod" else "Argo token expired or missing. Sign in again in Setup.")
    py = ROOT / ".venv/bin/python"
    py = str(py) if py.exists() else sys.executable
    env = dict(os.environ)
    os.chdir(ROOT)
    os.execve(py, [py, str(SKILLS / "argo/scripts/argo.py"), *params_of], env)


READY_LIMIT = 7  # giây: một GET userinfo; cầu cắt cứng tiến trình này ở 8 s (nguon/argo/cum.py)


def _ready(trang_thai: str, ma: str | None = None, danh_tinh: str | None = None) -> dict:
    return {"trang_thai": trang_thai, "ma": ma, "danh_tinh": danh_tinh}


def ready_of(which: str = "prod") -> dict:
    """AC-379 (FR-237, C-PROD-1): Argo của cụm này có nhận token đang giữ không. Không token: thieu/thieu_token; không tách được JWT: thieu/sai_dang;
    exp đã qua: het_phien, KHÔNG gọi mạng. Còn hạn: một GET /api/v1/session/userinfo (Bearer, ≤ READY_LIMIT giây).
    200 + loggedIn: san_sang, danh_tinh = username (rỗng thì email, sub); 200 + !loggedIn hay 401: het_phien; 403: tu_choi; HTTP khác: loi/<mã>;
    quá giờ: loi/qua_gio; DNS, từ chối kết nối, VPN tắt: loi/khong_toi. Không bao giờ trả token; ly_do do cầu đặt."""
    url = to_chuc.cluster_url("argo", which)
    if not url:
        return _ready("thieu", "chua_dat")
    t = read_token(which)
    if not t:
        return _ready("thieu", "thieu_token")
    try:
        part = t.split(".")[1]
        claims = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))
        exp = float(claims["exp"])
    except (IndexError, KeyError, TypeError, ValueError):
        return _ready("thieu", "sai_dang")
    if exp <= time.time():
        return _ready("het_phien", "401")
    ask = urllib.request.Request(url.rstrip("/") + "/api/v1/session/userinfo", headers={"Authorization": "Bearer " + t, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(ask, timeout=READY_LIMIT) as r:
            d = json.loads(r.read(65536) or b"{}")
    except urllib.error.HTTPError as e:
        code = str(e.code)
        return _ready("het_phien" if code == "401" else "tu_choi" if code == "403" else "loi", code)
    except TimeoutError:
        return _ready("loi", "qua_gio")
    except urllib.error.URLError as e:
        return _ready("loi", "qua_gio" if isinstance(e.reason, TimeoutError) else "khong_toi")
    except (OSError, ValueError):
        return _ready("loi", "khong_toi")
    if not isinstance(d, dict) or not d.get("loggedIn"):
        return _ready("het_phien", "401")
    who = next((str(d[k]) for k in ("username", "email", "sub") if isinstance(d.get(k), str) and d[k].strip()), None)
    return _ready("san_sang", None, who)


TEXT_RAW = 4000  # câu của Argo chưa che: cầu che (cau/ssh/ask.py) rồi mới cắt cho trang, nên ở đây chỉ chặn chuỗi quá dài


def one_app(A, i: dict, repo: str) -> dict:
    """Không ảnh nào khớp repo thì tag rỗng (giao diện ghi không rõ), không lấy ảnh đầu: ảnh đầu có thể là sidecar (FR-35)."""
    st = i.get("status") or {}
    image = next((x for x in (st.get("summary") or {}).get("images") or [] if repo in x), "")
    sync, health = st.get("sync") or {}, st.get("health") or {}
    op = st.get("operationState") or {}
    by = (op.get("operation") or {}).get("initiatedBy") or {}
    return {"ten": i["metadata"]["name"], "sync": sync.get("status") or "", "health": health.get("status") or "",
            "luc": op.get("finishedAt") or "", "tag": (A.extract_image_tag(image.split("@", 1)[0]) or "") if image else "",  # repo:v1.0.2@sha256:… → v1.0.2, không lấy digest
            "chu": str(health.get("message") or "")[:TEXT_RAW], "ban": revision_of(sync),  # FR-163, FR-164: câu health (cầu che), revision của manifest
            "ai": str(by.get("username") or ("automated" if by.get("automated") else ""))[:80],  # FR-192: Last sync «by …»
            "ns": str(((i.get("spec") or {}).get("destination") or {}).get("namespace") or ""), "dang": "operation" in i or op.get("phase") in ("Running", "Terminating"),
            "du_an_argo": str((i.get("spec") or {}).get("project") or "")}  # AC-380: project Argo của app (đường can-i), có sẵn trong GET /applications


def revision_of(sync: dict) -> str:
    """status.sync.revision; app nhiều nguồn thì nối các bản bằng dấu phẩy như detail()."""
    return str(sync.get("revision") or ",".join(str(x) for x in sync.get("revisions") or []))


def app_list(tag: str, envs: list[str], repos: list[str]) -> None:
    """App Argo của từng repo theo env cho tab Argo. Chỉ đọc: một lời gọi GET cho mọi env của một cụm. In một dòng JSON.
    FR-199: mỗi cụm (NON-PROD, PROD) đọc bằng token của chính nó, trong tiến trình con riêng của cụm đó (scope), không bao giờ gửi token cụm này tới cụm kia.
    Luật tên của skill khớp cả app cùng đuôi ở project khác. App có tag của project thì chỉ giữ các app đó; không app nào có tag
    (tên app thật không bắt buộc chứa tag) thì giữ mọi app khớp tên, và ô có từ hai app trở lên ghi vào `trung` để giao diện nói rõ
    là chỉ khớp theo tên, không nói đó là app của project. Env không đọc được ghi vào `khong_doc` (kèm lý do ở `ly_do`: dang-nhap, chua-dat, quyen, argo), khác với env không có app (FR-35)."""
    import subprocess
    groups: dict = {}
    for e in envs:
        groups.setdefault(to_chuc.cluster(e), []).append(e)
    if len(groups) > 1:  # mỗi cụm một tiến trình con: token của cụm này không bao giờ nằm cạnh token của cụm kia
        from concurrent.futures import ThreadPoolExecutor

        def read_group(which: str, part: list) -> dict:
            """AC-710 (E-A16): luồng của cụm tự dựng biến cho tiến trình con của nó; con đã capture_output, lỗi nào cũng thành {"loi": "argo"} trong luồng (D-130)."""
            try:
                own = {k: v for k, v in os.environ.items() if k not in [var for c, var in TOKEN_VAR.items() if c != which]}  # tiến trình con của cụm này không nhận biến token của cụm kia
                r = subprocess.run([sys.executable, str(Path(__file__).resolve()), "app-ds", tag, ",".join(part), *repos], capture_output=True, text=True, timeout=80, env=own)
                return json.loads(r.stdout.strip().splitlines()[-1])
            except (OSError, subprocess.SubprocessError, IndexError, ValueError):
                return {"loi": "argo"}

        with ThreadPoolExecutor(len(groups)) as ex:  # AC-710: hai cụm đọc cùng lúc (≤ 2 luồng); map giữ thứ tự nhóm, nên ghép và errs[0] như bản tuần tự (E-A15)
            got = list(ex.map(read_group, list(groups), list(groups.values())))
        table, duplicate, unread, why, errs = {}, {}, [], {}, []
        for part, k in zip(groups.values(), got):
            if k.get("loi"):
                errs.append(k["loi"])
                unread += [e.upper() for e in part]
                why.update({e.upper(): k["loi"] for e in part})
                continue
            for r_, by_env in (k.get("bang") or {}).items():
                table.setdefault(r_, {}).update(by_env)
            for r_, by_env in (k.get("trung") or {}).items():
                duplicate.setdefault(r_, {}).update(by_env)
            unread += k.get("khong_doc") or []
            why.update(k.get("ly_do") or {})
        if len(errs) == len(groups):
            print(json.dumps({"loi": errs[0]}))
            return
        print(json.dumps({"bang": table, "trung": duplicate, "khong_doc": unread, "ly_do": why}))
        return
    which = next(iter(groups), "nonprod")
    if which == "prod" and not to_chuc.cluster_url("argo", "prod"):
        print(json.dumps({"bang": {}, "trung": {}, "khong_doc": [e.upper() for e in envs], "ly_do": {e.upper(): "chua-dat" for e in envs}}))
        return
    if not _held(which):
        print(json.dumps({"loi": "dang-nhap"}))
        return
    sys.path.insert(0, str(SKILLS / "argo/scripts"))
    try:
        import argo as A
        A.instance_for_env = lambda e, _w=which: _w
        has = [e for e in envs if e.lower() in (*A.NONPROD_ENVS, "prod")]
        d = A.req("GET", has[0], "/api/v1/applications")[1] if has else {}  # đọc đủ: Argo CD 3.4 lọc `fields` sai (mất summary.images, health, revision)
        items = {i["metadata"]["name"]: i for i in (d or {}).get("items") or []}
        table, duplicate = {}, {}
        for r in repos:
            for e in has:
                name = A.match_apps(list(items), e, r)
                is_match = [n for n in name if tag and tag in n] or name
                if len(is_match) > 1 and not any(tag and tag in n for n in is_match):
                    duplicate.setdefault(r, {})[e.upper()] = len(is_match)
                table.setdefault(r, {})[e.upper()] = [one_app(A, items[n], r) for n in is_match]
        print(json.dumps({"bang": table, "trung": duplicate, "khong_doc": [e.upper() for e in envs if e not in has], "ly_do": {e.upper(): "argo" for e in envs if e not in has}}))
    except SystemExit as e:
        print(json.dumps({"loi": {3: "dang-nhap", 4: "quyen", 6: "chua-dat"}.get(e.code, "argo")}))
    except (OSError, KeyError, TypeError, ValueError):
        print(json.dumps({"loi": "argo"}))


TREE_PAR = 6  # §7 Pods trên bảng Argo: resource-tree mỗi app, tối đa 6 lời gọi song song
POD_STATUS = {"Healthy": "Running", "Progressing": "ContainerCreating", "Degraded": "Error", "Suspended": "Suspended", "Missing": "Unknown", "Unknown": "Unknown"}


def owner_of(n: dict, kind: str) -> str:
    return next((str(r.get("name") or "") for r in n.get("parentRefs") or [] if isinstance(r, dict) and r.get("kind") == kind), "")


def image_tag(images, repo: str) -> str:
    """Tag của ảnh khớp repo trong danh sách image của pod (repo:v1.0.2@sha256:… → v1.0.2); không ảnh nào khớp thì rỗng, không lấy ảnh đầu (sidecar)."""
    im = next((str(x) for x in images or [] if isinstance(x, str) and repo in x), "")
    name = im.split("@", 1)[0].rsplit("/", 1)[-1]
    return name.rsplit(":", 1)[-1] if ":" in name else ""


def tree_summary(nodes: list, repo: str = "") -> dict:
    """FR-192, FR-193: tóm tắt resource-tree của một app cho bảng và chi tiết dòng. Chỉ tên, trạng thái, số đếm; không manifest, không value.
    ReplicaSet đang chạy là RS có pod (nhiều nhất, rồi mới nhất); không pod nào thì RS mới nhất. Pod: status là Status Reason của Argo
    (CrashLoopBackOff, ContainerCreating, Terminating…), không có thì suy từ health; ready là health Healthy. repo: thêm tag image của từng pod."""
    nodes = [n for n in nodes or [] if isinstance(n, dict)]
    pods = []
    for n in nodes:
        if n.get("kind") != "Pod":
            continue
        info, h = info_of(n), (n.get("health") or {}).get("status") or ""
        pods.append({"ten": str(n.get("name") or ""), "tt": str(info.get("Status Reason") or POD_STATUS.get(h, h or "Unknown"))[:60], "ready": h == "Healthy",
                     "khoi_dong": int(re.sub(r"\D", "", info.get("Restart Count", "")) or 0), "luc": str(n.get("createdAt") or ""), "rs": owner_of(n, "ReplicaSet"), "ns": str(n.get("namespace") or ""),
                     **({"tag": image_tag(n.get("images"), repo)} if repo else {})})
    pods.sort(key=lambda x: x["ten"])
    rss = [n for n in nodes if n.get("kind") == "ReplicaSet"]
    count = {}
    for x in pods:
        if x["rs"]:
            count[x["rs"]] = count.get(x["rs"], 0) + 1
    rs = max(count, key=lambda k: (count[k], next((str(n.get("createdAt") or "") for n in rss if n.get("name") == k), ""))) if count else ""
    if not rs and rss:
        rs = str(max(rss, key=lambda n: str(n.get("createdAt") or "")).get("name") or "")
    dep = next((n for n in nodes if n.get("kind") == "Deployment"), {})
    secrets = [{"ten": str(n.get("name") or ""), "es": owner_of(n, "ExternalSecret")} for n in nodes if n.get("kind") == "Secret"]
    sec = next((x for x in secrets if x["es"]), secrets[0] if secrets else None)
    ns = str(dep.get("namespace") or (pods[0]["ns"] if pods else "") or "")
    _, es_node = es_of(nodes)
    return {"pods": [{k: v for k, v in x.items() if k != "ns"} for x in pods[:POD_MAX]], "rs": rs, "deploy": str(dep.get("name") or ""), "ns": ns,
            "secret": sec["ten"] if sec else "", "es": sec["es"] if sec else "", "so_secret": len([x for x in secrets if x["es"]]),
            **{k: str((es_node or {}).get(f) or "") for k, f in (("es_ns", "namespace"), ("es_nhom", "group"), ("es_ban", "version"))}}


def es_of(nodes: list) -> tuple[dict | None, dict | None]:
    """AC-707: ExternalSecret của Secret đầu tiên có parentRef ExternalSecret (cùng Secret mà tree_summary chọn cho es). Trả (đích đọc manifest, node ES của tree):
    node ES khớp (ns, tên) như secret_rows; không có node thì đích là parentRef kèm ns của Secret (như secret_rows) và node None. Không Secret nào có ES: (None, None)."""
    es_nodes = {(n.get("namespace") or "", n.get("name") or ""): n for n in nodes or [] if isinstance(n, dict) and n.get("kind") == "ExternalSecret"}
    for n in [n for n in nodes or [] if isinstance(n, dict) and n.get("kind") == "Secret"]:
        ref = next((r for r in n.get("parentRefs") or [] if isinstance(r, dict) and r.get("kind") == "ExternalSecret"), None)
        if ref and ref.get("name"):
            hit = es_nodes.get((ref.get("namespace") or n.get("namespace") or "", ref["name"]))
            return hit or {**ref, "namespace": ref.get("namespace") or n.get("namespace")}, hit
    return None, None


def rows_of(A, items: dict, env: str, tag: str, repos: list[str]) -> tuple[list, dict, list]:
    """Luật chọn dòng của bảng Argo một env (FR-35, FR-192): app khớp tên repo theo skill (match_apps); app có tag của Project thì chỉ giữ các app đó.
    Trả ([(repo, app)], {repo: số app chỉ khớp tên}, [repo không app]). app_table và app_find (AC-550: app đã trong bảng) dùng chung."""
    names, duplicate, none = [], {}, []
    for r in repos:
        name = A.match_apps(list(items), env, r)
        is_match = [n for n in name if tag and tag in n] or name
        if len(is_match) > 1 and not any(tag and tag in n for n in is_match):
            duplicate[r] = len(is_match)
        if not is_match:
            none.append(r)
        names += [(r, n) for n in is_match]
    return names, duplicate, none


FIND_MAX = 3000  # AC-550: trần app của một cụm trong một lần trả (con_cum khi bị cắt)
IMAGE_MAX = 5  # AC-550: số ảnh giữ mỗi app (summary.images; sidecar có thể đứng trước)


def image_path(image: str) -> str:
    """AC-550: đường repo của một ảnh: bỏ @digest, bỏ :tag ở đoạn cuối, bỏ host registry (đoạn đầu có «.», «:» hay là localhost).
    registry.example.io/cfm/kho/stock-svc:v2.1@sha256:… → cfm/kho/stock-svc."""
    parts = [p for p in str(image or "").split("@", 1)[0].split("/") if p]
    if len(parts) > 1 and ("." in parts[0] or ":" in parts[0] or parts[0] == "localhost"):
        parts = parts[1:]
    if parts:
        parts[-1] = parts[-1].split(":", 1)[0]
    return "/".join(p for p in parts if p)


def repo_hint(short: str, paths: list[str]) -> str:
    """AC-556 (FR-291): tên repo gợi ý cho app ngoài bảng = đoạn cuối của đường ảnh ĐẦU TIÊN (theo thứ tự summary.images) mà tên app bỏ «<env>-»
    kết thúc bằng nó. Không ảnh nào khớp thì rỗng: không lấy ảnh đầu bừa (sidecar istio/proxyv2 có thể đứng trước), không đoán từ tên app."""
    for p in paths:
        t = p.rsplit("/", 1)[-1]
        if t and short.endswith(t):
            return t
    return ""


def app_find(tag: str, envs: list[str], repos: list[str]) -> None:
    """AC-550 (FR-290) GET /argo/tim: danh sách gọn mọi app của cụm (envs: env của Project cùng cụm, env đầu chọn cụm) có tên mở đầu «<env>-».
    Một GET /api/v1/applications đọc đủ (không ?fields, như app_table); không resource-tree. Mỗi app: tên, namespace, project Argo, sync, health,
    revision, câu health (cầu che), ≤ IMAGE_MAX đường ảnh rút gọn, cua_du_an (app nằm trong bảng của Project ở env của nó, luật rows_of).
    Chữ tìm (q) không bao giờ vào đây: cầu lọc. In một dòng JSON."""
    err = io.StringIO()
    try:
        with contextlib.redirect_stderr(err):
            A = client(envs[0])
            d = A.req("GET", envs[0], "/api/v1/applications")[1] or {}
            items = {i["metadata"]["name"]: i for i in d.get("items") or [] if isinstance(i, dict) and (i.get("metadata") or {}).get("name")}
            own = {n for e in envs for _, n in rows_of(A, items, e, tag, repos)[0]}
            pre = tuple(e.lower() + "-" for e in envs)
            out = []
            for n in sorted(items):
                if not n.startswith(pre):
                    continue
                i = items[n]
                st = i.get("status") or {}
                anh = []
                for x in (st.get("summary") or {}).get("images") or []:
                    p = image_path(x)
                    if p and p not in anh:
                        anh.append(p)
                e = max((x for x in envs if n.startswith(x.lower() + "-")), key=len)
                goi_y = repo_hint(n[len(e) + 1:], anh)
                # AC-556: luật bảng (rows_of) với repo = goi_y; chỉ app đuôi goi_y mới có thể khớp ^env-.*goi_y$ nên lọc trước cho nhanh
                vao_bang = bool(goi_y) and n in {a for _, a in rows_of(A, {k: 1 for k in items if k.endswith(goi_y)}, e, tag, [goi_y])[0]}
                out.append({"ten": n, "ns": str(((i.get("spec") or {}).get("destination") or {}).get("namespace") or ""),
                            "du_an_argo": str((i.get("spec") or {}).get("project") or ""), "sync": str((st.get("sync") or {}).get("status") or ""),
                            "health": str((st.get("health") or {}).get("status") or ""), "ban": revision_of(st.get("sync") or {}),
                            "chu": str((st.get("health") or {}).get("message") or "")[:TEXT_RAW], "anh": anh[:IMAGE_MAX], "cua_du_an": n in own,
                            "goi_y": goi_y, "vao_bang": vao_bang})
        print(json.dumps({"apps": out[:FIND_MAX], "con_cum": len(out) > FIND_MAX}))
    except SystemExit as e:
        print(json.dumps({"loi": error_kind(e.code, err.getvalue())}))
    except (OSError, KeyError, TypeError, ValueError, AttributeError, IndexError):
        print(json.dumps({"loi": "argo"}))


def one_row(A, env: str, tag: str, repos: list[str], ten: str, err: io.StringIO) -> tuple[dict, list] | None:
    """AC-706 (FR-317): đọc lại một dòng theo tên = GET /applications/<ten> thay cho cả danh sách. Trả ({ten: app}, [(repo, ten)]) khi app đó đúng là một dòng
    của repos theo luật bảng (rows_of); None khi phải đọc cả danh sách: app không còn (404, hay 403 mà Argo thật trả cho app không có, E-A3), hay không còn khớp.
    Lỗi khác (phiên hết, Argo hỏng) đi ra như SystemExit như đường cũ. Phân loại theo stderr của riêng request này (E-A7)."""
    mark = len(err.getvalue())
    try:
        i = read_app(A, env, ten)
    except SystemExit as e:
        if error_kind(e.code, err.getvalue()[mark:]) in ("quyen", "khong-app"):
            return None
        raise
    if not isinstance(i, dict) or (i.get("metadata") or {}).get("name") != ten:
        return None
    names = rows_of(A, {ten: i}, env, tag, repos)[0]
    return ({ten: i}, names) if [n for _, n in names] == [ten] else None


def app_table(tag: str, env: str, repos: list[str], ten: str = "") -> None:
    """FR-192 GET /argo/bang: app của một env kèm tóm tắt resource-tree (pod, ReplicaSet, Secret). Chỉ đọc. In một dòng JSON.
    Một app đọc cây hỏng thì chỉ app đó mang `cay_loi`, các app khác vẫn có pod.
    ten (AC-706): chỉ dòng của app đó, 2 request (app, tree); app không còn thì đọc cả danh sách trong cùng lệnh. Đường theo tên không cập nhật trung/khong (B-7)."""
    from concurrent.futures import ThreadPoolExecutor
    err = io.StringIO()
    try:
        with contextlib.redirect_stderr(err):
            A = client(env)
            one = one_row(A, env, tag, repos, ten, err) if ten else None
            if one:
                items, names = one
                duplicate, none = {}, []
            else:
                d = A.req("GET", env, "/api/v1/applications")[1] or {}  # đọc đủ như app_list: Argo CD 3.4 lọc `fields` sai
                items = {i["metadata"]["name"]: i for i in d.get("items") or [] if isinstance(i, dict) and (i.get("metadata") or {}).get("name")}
                names, duplicate, none = rows_of(A, items, env, tag, repos)
            rows = [{**one_app(A, items[n], r), "repo": r} for r, n in names]

            def tree(row):
                try:
                    return row, tree_summary((A.req("GET", env, app_path(row["ten"], "/resource-tree"))[1] or {}).get("nodes") or [], row["repo"]), ""
                except SystemExit as e:
                    return row, None, error_kind(e.code, "")
                except (OSError, TypeError, ValueError, AttributeError):
                    return row, None, "argo"
            with ThreadPoolExecutor(TREE_PAR) as ex:
                for row, t, bad in ex.map(tree, rows):
                    if t:
                        row.update(t, ns=t["ns"] or row["ns"])
                    else:
                        row.update(pods=[], rs="", deploy="", secret="", es="", so_secret=0, cay_loi=bad)
        print(json.dumps({"apps": rows, "trung": duplicate, "khong": none}))
    except SystemExit as e:
        print(json.dumps({"loi": error_kind(e.code, err.getvalue())}))
    except (OSError, KeyError, TypeError, ValueError, AttributeError):
        print(json.dumps({"loi": "argo"}))


def live_of(it: dict) -> dict:
    """liveState của managed-resources là chuỗi JSON (có khi rỗng)."""
    v = it.get("liveState")
    try:
        return json.loads(v) if isinstance(v, str) and v else v if isinstance(v, dict) else {}
    except ValueError:
        return {}


def routes_view(env: str, app: str) -> None:
    """FR-196 GET /argo/links: Service (ClusterIP, cổng, context path từ HTTPRoute) và HTTPRoute (host, path) của một app, đọc managed-resources (liveState) như
    lệnh routes của skill. Không bịa https: scheme theo listener của Gateway mà route gắn (sectionName/port 443 là https), không biết thì http. In một dòng JSON."""
    err = io.StringIO()
    try:
        with contextlib.redirect_stderr(err):
            A = client(env)
            items = (A.req("GET", env, app_path(app, "/managed-resources"))[1] or {}).get("items") or []
            svcs, routes = [], []
            for it in items:
                if not isinstance(it, dict):
                    continue
                obj, kind, ns = live_of(it), it.get("kind"), str(it.get("namespace") or "")
                spec = obj.get("spec") or {}
                if kind == "Service":
                    svcs.append({"ten": str(it.get("name") or ""), "ns": ns, "kieu": str(spec.get("type") or "ClusterIP"),
                                 "ports": [int(x.get("port")) for x in spec.get("ports") or [] if isinstance(x, dict) and str(x.get("port") or "").isdigit()]})
                elif kind == "HTTPRoute":
                    tls = any(str(r.get("sectionName") or "").lower().startswith("https") or r.get("port") == 443 for r in spec.get("parentRefs") or [] if isinstance(r, dict))
                    for rule in spec.get("rules") or []:
                        backs = [(b.get("namespace") or ns, b.get("name")) for b in rule.get("backendRefs") or [] if isinstance(b, dict) and (b.get("kind") or "Service") == "Service"]
                        for m in rule.get("matches") or [{"path": {"value": "/"}}]:
                            pref = ((m or {}).get("path") or {}).get("value") or "/"
                            for h in spec.get("hostnames") or []:
                                routes.append({"ten": str(it.get("name") or ""), "host": str(h), "path": str(pref), "url": f"{'https' if tls else 'http'}://{h}{pref}",
                                               "svc": [list(b) for b in backs]})
            out = []
            for sv in svcs:
                prefs = sorted({r["path"] for r in routes if [sv["ns"], sv["ten"]] in r["svc"] and r["path"] != "/"}) or [""]
                for port in sv["ports"] or [80]:
                    out.append({"ten": sv["ten"], "ns": sv["ns"], "kieu": sv["kieu"], "port": port, "url": f"http://{sv['ten']}.{sv['ns']}.svc.cluster.local:{port}{prefs[0].rstrip('/')}"})
            print(json.dumps({"svc": out, "route": [{k: v for k, v in r.items() if k != "svc"} for r in routes]}))
    except SystemExit as e:
        print(json.dumps({"loi": error_kind(e.code, err.getvalue())}))
    except (OSError, KeyError, TypeError, ValueError, AttributeError):
        print(json.dumps({"loi": "argo"}))


def detail(i: dict, cut: int = 300) -> dict:
    """Những gì hộp Sync cần: bản Git sẽ lên, resource lệch, operation đang chạy. Chỉ tên và trạng thái, không có manifest hay value.
    status.sync.revision là bản Git mà Argo vừa so; nhiều nguồn thì nối các bản, và không ghim bản khi sync.
    cut: độ dài câu của Argo. Why? (FR-165) lấy dài hơn vì cầu che secret trước rồi mới cắt: cắt trước thì mẩu token bị cắt dở lọt khỏi bộ che."""
    meta, spec, st = i.get("metadata") or {}, i.get("spec") or {}, i.get("status") or {}
    many = spec.get("sources") or []
    source = (many[0] if many else spec.get("source")) or {}
    sync, op = st.get("sync") or {}, st.get("operationState") or {}
    auto = (spec.get("syncPolicy") or {}).get("automated")
    diff = [{"kind": r.get("kind") or "", "ten": r.get("name") or "", "ns": r.get("namespace") or "", "tt": r.get("status") or "", "bo": bool(r.get("requiresPruning"))}
            for r in st.get("resources") or [] if r.get("status") not in ("Synced", None)]
    failed = [{"kind": r.get("kind") or "", "ten": r.get("name") or "", "chu": (r.get("message") or "")[:200 if cut == 300 else cut]}
              for r in (op.get("syncResult") or {}).get("resources") or [] if r.get("status") == "SyncFailed" or r.get("hookPhase") in ("Failed", "Error")]
    return {"ten": meta.get("name") or "", "project": spec.get("project") or "", "dich": source.get("targetRevision") or "HEAD", "duong": source.get("path") or source.get("chart") or "",
            "ban": revision_of(sync), "nhieu": bool(many), "chart": bool(source.get("chart")), "sync": sync.get("status") or "",
            "health": (st.get("health") or {}).get("status") or "", "tu_dong": auto is not None and (auto or {}).get("enabled") is not False, "lech": diff,
            "dang": "operation" in i or op.get("phase") in ("Running", "Terminating"),
            "op": {"pha": op.get("phase") or "", "chu": (op.get("message") or "")[:cut], "bat_dau": op.get("startedAt") or "", "xong": op.get("finishedAt") or "", "ban": (op.get("syncResult") or {}).get("revision") or "",
                   "ai": ((op.get("operation") or {}).get("initiatedBy") or {}).get("username") or "", "hong": failed[:20]}}


class NotSet(SystemExit):
    """FR-172: env thuộc cụm PROD mà Setup › General chưa có địa chỉ Argo PROD (mã 6, kiểu lỗi chua-dat). Không gọi Argo nào."""

    def __init__(self, env: str = ""):
        super().__init__(6)


def sync_client(env: str):
    """FR-199, FR-172: token và skill của đúng cụm của env (PROD, PREPROD theo PREPROD uses). Tiến trình chỉ mang token của cụm đó (scope).
    Skill chọn địa chỉ, token theo instance_for_env: thay bằng cụm của Jig để PREPROD đi cụm PROD khi Setup chọn vậy."""
    which = to_chuc.cluster(env)
    if which == "prod" and not to_chuc.cluster_url("argo", "prod"):
        raise NotSet(env)
    if not _held(which):
        raise SystemExit(3)
    sys.path.insert(0, str(SKILLS / "argo/scripts"))
    import argo as A
    if env.lower() not in (*A.NONPROD_ENVS, "prod"):
        raise ValueError("env")
    A.instance_for_env = lambda e, _w=which: _w
    return A


client = sync_client  # tên chung: mọi lệnh đọc và ghi của tab Argo đi qua cụm của env


def read_app(A, env: str, app: str, refresh: bool | str = False) -> dict:
    """refresh: False (đọc như đang có), True hay "normal" (Argo so lại với Git), "hard" (FR-217: bỏ đệm manifest, đọc lại Git và cụm). Chỉ GET, không ghi."""
    mode = "hard" if refresh == "hard" else "normal" if refresh else ""
    return A.req("GET", env, "/api/v1/applications/" + urllib.parse.quote(app, safe="") + ("?refresh=" + mode if mode else ""))[1] or {}


def app_path(app: str, tail: str = "") -> str:
    return "/api/v1/applications/" + urllib.parse.quote(app, safe="") + tail


def revision_note(A, env: str, app: str, rev: str) -> dict:
    """Tin commit của một revision manifest (revisions/{rev}/metadata). Lỗi của skill đi ra như SystemExit, bên gọi tự xử."""
    m = A.req("GET", env, app_path(app, "/revisions/" + urllib.parse.quote(rev, safe="") + "/metadata"))[1] or {}
    text = str(m.get("message") or "").strip()
    return {"chu": text.splitlines()[0][:TEXT_RAW] if text else "", "ai": str(m.get("author") or "").split("<")[0].strip()[:80], "luc": str(m.get("date") or "")}


def error_kind(code, err: str) -> str:
    """Mã thoát của skill (3: phiên hết, 4: thiếu quyền RBAC) và stderr thành kiểu lỗi chung của tab Argo."""
    return {3: "dang-nhap", 4: "quyen", 6: "chua-dat"}.get(code, "khong-app" if "HTTP 404" in err else "argo")


def revision_view(env: str, app: str, rev: str) -> None:
    """FR-164: tin commit và tác giả của revision manifest cho cột Commit. Chỉ đọc. In một dòng JSON."""
    err = io.StringIO()
    try:
        with contextlib.redirect_stderr(err):
            A = sync_client(env)
            print(json.dumps(revision_note(A, env, app, rev)))
    except SystemExit as e:
        print(json.dumps({"loi": error_kind(e.code, err.getvalue())}))
    except (OSError, KeyError, TypeError, ValueError, AttributeError):
        print(json.dumps({"loi": "argo"}))


WHY_MAX = 30
WHY_HOUR = 3600
WHY_FIRST = {"Pod": 0, "Deployment": 1}  # resource không khoẻ: Pod và Deployment trước, còn lại giữ thứ tự của Argo


def unhealthy(nodes: list) -> list:
    """Node của resource-tree có health khác Healthy; node không có health (ConfigMap, Secret…) bỏ qua."""
    bad = [n for n in nodes or [] if isinstance(n, dict) and (n.get("health") or {}).get("status") and n["health"]["status"] != "Healthy"]
    bad.sort(key=lambda n: WHY_FIRST.get(n.get("kind"), 2))
    return [{"kind": n.get("kind") or "", "ten": n.get("name") or "", "ns": n.get("namespace") or "", "health": n["health"]["status"],
             "chu": str(n["health"].get("message") or "")[:TEXT_RAW]} for n in bad[:WHY_MAX]]


def iso_time(text: str) -> float | None:
    """Giờ Kubernetes (2026-11-30T10:00:00Z, eventTime có phần lẻ micro giây) thành epoch; không đọc được thì None."""
    m = re.match(r"^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?$", str(text or ""))
    if not m:
        return None
    t = calendar.timegm(time.strptime(m[1], "%Y-%m-%dT%H:%M:%S"))
    z = (m[2] or "Z").replace(":", "")
    return t if z == "Z" else t - (1 if z[0] == "+" else -1) * (int(z[1:3]) * 3600 + int(z[3:5]) * 60)


def warnings(items: list, now: float) -> list:
    """Event loại Warning trong 1 giờ gần nhất, mới nhất trước. Giờ lấy lastTimestamp, không có thì eventTime (event kiểu mới)."""
    found = []
    for e in items or []:
        if not isinstance(e, dict) or e.get("type") != "Warning":
            continue
        at = e.get("lastTimestamp") or e.get("eventTime") or ""
        t = iso_time(at)
        if t is None or now - t > WHY_HOUR:
            continue
        obj = e.get("involvedObject") or e.get("regarding") or {}
        found.append((t, {"ly_do": e.get("reason") or "", "kind": obj.get("kind") or "", "ten": obj.get("name") or "", "chu": str(e.get("message") or e.get("note") or "")[:TEXT_RAW],
                          "so": int(e.get("count") or (e.get("series") or {}).get("count") or 1), "luc": at}))
    found.sort(key=lambda x: x[0], reverse=True)
    return [x for _, x in found[:WHY_MAX]]


WHY_TEXT = {"quyen": "Your Argo account cannot read {0} of this app.", "dang-nhap": "Your Argo sign-in has ended. Sign in to Argo.", "khong-app": "Argo has no {0} for this app.",
            "argo": "Argo did not return the {0} of this app."}


class _Loi(io.TextIOBase):
    """D-130, E-A10: stderr theo luồng. Luồng đã đặt buf riêng (một phần của Why?) ghi vào buf đó; luồng khác (luồng chính, pool pod, Secret) ghi vào chung.
    Thay sys.stderr một lần cho cả lệnh; mỗi phần đọc «HTTP 404» trong buf của chính nó, không lẫn câu của phần chạy song song."""

    def __init__(self, chung: io.StringIO):
        super().__init__()
        self.chung, self.rieng = chung, threading.local()

    def writable(self) -> bool:
        return True

    def write(self, s: str) -> int:
        return (getattr(self.rieng, "buf", None) or self.chung).write(s)


WHY_PAR = 4  # AC-708 (D-126): metadata ∥ resource-tree ∥ events ∥ can-i; pool pod (POD_PAR) và Secret (1) mở trong phần tree khi tree về: tối đa 4 + 8 + 1


def why_view(env: str, app: str, doc: bool = False) -> None:
    """FR-165, ba phần đầu của Why?: lần sync cuối (detail), resource không khoẻ (resource-tree), Warning 1 giờ (events). Chỉ đọc, chỉ tên, trạng thái và câu,
    không manifest hay value. Đọc app hỏng thì cả khung lỗi; resource-tree hay events hỏng (403…) thì chỉ phần đó ghi câu riêng, phần khác vẫn trả.
    Câu chưa che: cầu che rồi mới tới trang (AC-252). In một dòng JSON. doc (AC-552, app ngoài Project chỉ đọc): không hỏi can-i, quyen_xoa null.
    AC-708: sau GET app, bốn phần đọc song song (WHY_PAR); SystemExit của skill bắt trong từng phần (D-130); ghép theo thứ tự khoá cũ khi mọi phần xong."""
    from concurrent.futures import ThreadPoolExecutor
    err = io.StringIO()
    loi = _Loi(err)
    try:
        with contextlib.redirect_stderr(loi):
            A = sync_client(env)
            i = read_app(A, env, app)
            k = detail(i, TEXT_RAW)
            health = ((i.get("status") or {}).get("health") or {})
            out = {"ten": k["ten"] or app, "env": env.upper(), "health": k["health"], "sync": k["sync"], "ban": k["ban"], "chu": str(health.get("message") or "")[:TEXT_RAW],
                   "op": k["op"], "hong": [], "loi_hong": "", "canh": [], "loi_canh": "", "lech": k["lech"][:WHY_MAX]}  # FR-197: Out of sync (resource lệch)

            def note():
                with contextlib.suppress(SystemExit, OSError, TypeError, AttributeError, ValueError):
                    t = revision_note(A, env, app, k["ban"])
                    return {"chu": t["chu"], "ai": t["ai"]}
                return None

            def tree(d):
                nodes = d.get("nodes") or []
                with ThreadPoolExecutor(1) as ex:  # AC-454: Secret/ExternalSecret đọc song song với pod
                    sec = ex.submit(secret_rows, A, env, app, nodes)
                    return {"hong": unhealthy(nodes), "pods": pod_rows(A, env, app, nodes), "secrets": sec.result()}

            def part(path, word, use):
                """Một phần: (kết quả, "") hay (None, câu lỗi). Lỗi lạ khác (KeyError…) đi ra qua result() như bản tuần tự: cả khung {"loi": "argo"}."""
                loi.rieng.buf = buf = io.StringIO()
                try:
                    return use(A.req("GET", env, app_path(app, path))[1] or {}), ""
                except SystemExit as e:
                    return None, WHY_TEXT[error_kind(e.code, buf.getvalue())].format(word)
                except (OSError, TypeError, AttributeError, ValueError):
                    return None, WHY_TEXT["argo"].format(word)
                finally:
                    loi.rieng.buf = None

            with ThreadPoolExecutor(WHY_PAR) as ex:
                f_tin = ex.submit(note) if k["ban"] and not k["nhieu"] and not k["chart"] else None
                f_hong = ex.submit(part, "/resource-tree", "resources", tree)
                f_canh = ex.submit(part, "/events", "events", lambda d: warnings(d.get("items") or [], time.time()))
                f_xoa = None if doc else ex.submit(can_delete, A, env, i, app)  # FR-166: hỏi Argo bằng chính token này, không theo vai của Jig; doc: không can-i
                t = f_tin.result() if f_tin else None
                if t is not None:
                    out["tin"] = t
                out.update(pods=[], loi_pods="", secrets=[])
                for part_, f in (("hong", f_hong), ("canh", f_canh)):
                    v, msg = f.result()
                    if msg:
                        out["loi_" + part_] = msg
                    elif part_ == "hong":
                        out.update(v)
                    else:
                        out["canh"] = v
                if out["loi_hong"]:
                    out["loi_pods"] = WHY_TEXT["argo"].format("pods") if "resources" not in out["loi_hong"] else out["loi_hong"].replace("resources", "pods")
                out["quyen_xoa"] = f_xoa.result() if f_xoa else None
        print(json.dumps(out))
    except SystemExit as e:
        print(json.dumps({"loi": error_kind(e.code, err.getvalue())}))
    except (OSError, KeyError, TypeError, ValueError, AttributeError):
        print(json.dumps({"loi": "argo"}))


POD_MAX = 20
POD_PAR = 8  # AC-454: số luồng đọc manifest pod cùng lúc


def info_of(n: dict) -> dict:
    return {str(x.get("name")): str(x.get("value") or "") for x in n.get("info") or [] if isinstance(x, dict)}


def manifest_of(A, env: str, app: str, n: dict, kind: str) -> dict:
    """Manifest sống của một resource, chỉ để rút tên container, số lần khởi động, khoá AWS. Không bao giờ in ra: pod có thể mang value trong env."""
    d = A.req("GET", env, app_path(app, "/resource?" + A.resource_query(app, n, kind)))[1] or {}
    m = d.get("manifest")
    return json.loads(m) if isinstance(m, str) else m if isinstance(m, dict) else {}


def pod_rows(A, env: str, app: str, nodes: list) -> list:
    """FR-165 Pod logs: pod của app, container, số lần khởi động. Pod không khoẻ trước, rồi mới nhất trước. Đọc manifest hỏng thì vẫn có hàng, không có container."""
    from concurrent.futures import ThreadPoolExecutor
    pods = [n for n in nodes if isinstance(n, dict) and n.get("kind") == "Pod"][:POD_MAX]

    def read(n):
        with contextlib.suppress(SystemExit, OSError, TypeError, AttributeError, ValueError):
            return manifest_of(A, env, app, n, "Pod")
        return {}
    with ThreadPoolExecutor(POD_PAR) as ex:  # AC-454: manifest từng pod đọc song song, map giữ thứ tự
        manifests = list(ex.map(read, pods))
    rows = []
    for n, m in zip(pods, manifests):
        health, info = n.get("health") or {}, info_of(n)
        statuses = (m.get("status") or {}).get("containerStatuses") or []
        restarts = sum(int(x.get("restartCount") or 0) for x in statuses if isinstance(x, dict)) if statuses else int(re.sub(r"\D", "", info.get("Restart Count", "")) or 0)
        rows.append({"ten": n.get("name") or "", "ns": n.get("namespace") or "", "health": health.get("status") or "", "chu": str(health.get("message") or info.get("Status Reason") or "")[:TEXT_RAW],
                     "khoi_dong": restarts, "luc": str((m.get("metadata") or {}).get("creationTimestamp") or n.get("createdAt") or ""),
                     "containers": [str(c.get("name")) for c in (m.get("spec") or {}).get("containers") or [] if isinstance(c, dict) and c.get("name")],
                     "hong": (health.get("status") or "Healthy") != "Healthy"})
    rows.sort(key=lambda r: r["luc"], reverse=True)
    rows.sort(key=lambda r: not r["hong"])
    return rows


def secret_rows(A, env: str, app: str, nodes: list) -> list:
    """FR-166: Secret của app và ExternalSecret sinh ra nó (parentRefs). es rỗng là Secret làm tay. aws: khoá AWS Secrets Manager trong spec của ExternalSecret, không có value."""
    es_nodes = {(n.get("namespace") or "", n.get("name") or ""): n for n in nodes if isinstance(n, dict) and n.get("kind") == "ExternalSecret"}
    rows = []
    for n in [n for n in nodes if isinstance(n, dict) and n.get("kind") == "Secret"]:
        ref = next((r for r in n.get("parentRefs") or [] if isinstance(r, dict) and r.get("kind") == "ExternalSecret"), None)
        es, aws = (ref or {}).get("name") or "", ""
        if es:
            with contextlib.suppress(SystemExit, OSError, TypeError, AttributeError, ValueError):
                aws = aws_keys(manifest_of(A, env, app, es_nodes.get((ref.get("namespace") or n.get("namespace") or "", es)) or {**ref, "namespace": ref.get("namespace") or n.get("namespace")}, "ExternalSecret").get("spec") or {})
        rows.append({"ten": n.get("name") or "", "ns": n.get("namespace") or "", "es": es, "aws": aws[:TEXT_RAW], "uid": n.get("uid") or ""})
    return rows


def aws_keys(spec: dict) -> str:
    """Khoá AWS Secrets Manager trong spec của một ExternalSecret (dataFrom[].extract.key rồi data[].remoteRef.key), bỏ trùng giữ thứ tự. Không value."""
    keys = [((x.get("extract") or {}).get("key") or "") for x in spec.get("dataFrom") or [] if isinstance(x, dict)] + [((x.get("remoteRef") or {}).get("key") or "") for x in spec.get("data") or [] if isinstance(x, dict)]
    return ", ".join(dict.fromkeys(k for k in keys if k))


def aws_view(env: str, app: str, es: str = "", ns: str = "", group: str = "", version: str = "") -> None:
    """AC-707 (FR-317): khoá AWS của ExternalSecret một dòng bảng, không chạy Why?. Đủ bốn tọa độ (cầu lấy từ đệm bảng, không từ trang): 1 GET manifest ES.
    Thiếu: GET resource-tree, chọn ES như tree_summary (es_of), rồi 1 GET ES. Lỗi đọc ES (403, 404, khác) thành aws rỗng (E-A9); lỗi cả app (đăng nhập,
    tree 403/404) thành {"loi"}. In một dòng JSON, chỉ tên khoá, không value."""
    err = io.StringIO()
    try:
        with contextlib.redirect_stderr(err):
            A = sync_client(env)
            if es and ns and group and version:
                target = {"name": es, "namespace": ns, "group": group, "version": version}
            else:
                target, _ = es_of((A.req("GET", env, app_path(app, "/resource-tree"))[1] or {}).get("nodes") or [])
            aws = ""
            if target:
                with contextlib.suppress(SystemExit, OSError, TypeError, AttributeError, ValueError):
                    aws = aws_keys(manifest_of(A, env, app, target, "ExternalSecret").get("spec") or {})
        print(json.dumps({"aws": aws[:TEXT_RAW]}))
    except SystemExit as e:
        print(json.dumps({"loi": error_kind(e.code, err.getvalue())}))
    except (OSError, KeyError, TypeError, ValueError, AttributeError):
        print(json.dumps({"loi": "argo"}))


def can_i(A, env: str, action: str, project: str, app: str):
    """FR-166, AC-380: GET account/can-i/applications/<action>/<project>/<app> bằng token Jig đang dùng. «yes» True, «no» False; lỗi hay lạ None.
    401 (token hết phiên) không nuốt: SystemExit(3) đi ra để người gọi báo dang-nhap cho cả lệnh."""
    if not project:
        return None
    try:
        d = A.req("GET", env, "/api/v1/account/can-i/applications/" + action + "/" + urllib.parse.quote(project, safe="") + "/" + urllib.parse.quote(app, safe=""))[1] or {}
    except SystemExit as e:
        if e.code == 3:
            raise
        return None
    except (OSError, TypeError, AttributeError, ValueError, http.client.HTTPException):
        return None
    v = str(d.get("value") or "").lower() if isinstance(d, dict) else ""
    return True if v == "yes" else False if v == "no" else None


def can_delete(A, env: str, i: dict, app: str):
    """FR-166: can-i delete của app theo project trong spec. True, False; None khi không hỏi được (cả 401: đường xoá tự báo phiên ở bước sau)."""
    try:
        return can_i(A, env, "delete", (i.get("spec") or {}).get("project") or "", app)
    except SystemExit:
        return None


RIGHT_ACTS = ("sync", "delete")  # AC-380 (C-PROD-2): Sync cần sync; Restart, Reload, Delete pod, Delete Secret là xoá resource con (cần delete)


def rights_view(env: str, pairs: list[str]) -> None:
    """AC-380 GET /argo/quyen: can-i sync và delete của từng app «<project Argo>/<app>», song song tối đa TREE_PAR lời gọi. Chỉ đọc. In một dòng JSON
    {"quyen": {app: {"sync": true|false|null, "delete": …}}}; can-i trả 401 thì {"loi": "dang-nhap"} cho cả lệnh. Không token trong kết quả."""
    from concurrent.futures import ThreadPoolExecutor
    err = io.StringIO()
    try:
        with contextlib.redirect_stderr(err):
            A = sync_client(env)
            apps = []
            for x in pairs:
                project, _, app = str(x).partition("/")
                if project and app and (project, app) not in apps:
                    apps.append((project, app))
            jobs = [(p, a, act) for p, a in apps for act in RIGHT_ACTS]
            with ThreadPoolExecutor(TREE_PAR) as ex:
                got = list(ex.map(lambda j: can_i(A, env, j[2], j[0], j[1]), jobs))
            out: dict = {}
            for (p, a, act), v in zip(jobs, got):
                out.setdefault(a, {})[act] = v
        print(json.dumps({"quyen": out}))
    except SystemExit as e:
        print(json.dumps({"loi": error_kind(e.code, err.getvalue())}))
    except (OSError, KeyError, TypeError, ValueError, AttributeError, ImportError):
        print(json.dumps({"loi": "argo"}))


def log_stream(env: str, app: str, ns: str, pod: str, container: str, previous: bool, tail: int, follow: bool = False) -> None:
    """FR-165: log của một container. tail=0 là cả log của lần chạy. Luồng NDJSON của Argo đọc từng dòng: mỗi dòng log in ra một mảng JSON [chữ, giờ]
    (giờ là timeStampStr của Argo, có thể rỗng), dòng cuối là {"end": true} hay {"loi": kiểu}. Chưa che: cầu che từng dòng trước khi trả trang hay ghi tệp (AC-252).
    FR-198 follow: Argo giữ luồng mở (follow=true) và đẩy dòng mới; mỗi dòng in ra ngay (flush) để cầu che rồi đẩy lên trang. Cầu giết tiến trình này khi trang đóng."""
    def stop(kind: str) -> None:
        print(json.dumps({"loi": kind}), flush=True)
    err = io.StringIO()
    try:
        with contextlib.redirect_stderr(err):
            A = sync_client(env)
            q = {"namespace": ns, "podName": pod, "container": container, "follow": "true" if follow else "false", "previous": "true" if previous else "false", **({"tailLines": str(tail)} if tail else {})}
            r = urllib.request.Request(A.base_url(env) + app_path(app, "/logs?" + urllib.parse.urlencode(q)), headers={"Authorization": "Bearer " + A.get_token(env)})
            resp = urllib.request.urlopen(r, context=A._CTX, timeout=None if follow else 60)
    except SystemExit as e:
        return stop(error_kind(e.code, err.getvalue()))
    except urllib.error.HTTPError as e:
        return stop({401: "dang-nhap", 403: "quyen", 404: "khong-pod"}.get(e.code, "argo"))
    except (OSError, ValueError, AttributeError, http.client.HTTPException):
        return stop("argo")
    w = sys.stdout
    try:
        with resp:
            for raw in resp:
                raw = raw.strip()
                if not raw:
                    continue
                d = json.loads(raw)
                if d.get("error"):
                    code = (d["error"] or {}).get("grpc_code") or (d["error"] or {}).get("code")
                    return stop({7: "quyen", 16: "dang-nhap", 5: "khong-pod"}.get(code, "argo"))
                res = d.get("result") or {}
                if res.get("content") is not None and not (res.get("last") and not res.get("content")):
                    w.write(json.dumps([str(res["content"]), str(res.get("timeStampStr") or res.get("timeStamp") or "")[:40]]) + "\n")
                    if follow:
                        w.flush()
                if res.get("last"):
                    break
            else:
                if getattr(resp, "length", None):  # có Content-Length mà luồng hết sớm: đứt giữa chừng, không phải hết log
                    return stop("argo")
                if follow:  # FR-198: luồng follow đóng mà không có dòng cuối (pod dừng, Argo cắt kết nối): báo, không im lặng
                    return stop("dut")
    except (OSError, ValueError, AttributeError, http.client.HTTPException):  # luồng đứt giữa chừng: không có dòng end, cầu coi là hỏng
        return stop("argo")
    print(json.dumps({"end": True}), flush=True)


def log_target(env: str, app: str, pod: str) -> None:
    """AC-512 (FR-275): đích của Pod logs mà không chạy Why? đầy đủ. Hai request: resource-tree của app (pod phải là node Pod của app, lấy namespace),
    rồi manifest của đúng pod đó để rút tên container. Không in manifest (xem manifest_of). In một dòng JSON {ns, containers, pod} hay {"loi": kiểu}."""
    err = io.StringIO()
    try:
        with contextlib.redirect_stderr(err):
            A = sync_client(env)
            nodes = (A.req("GET", env, app_path(app, "/resource-tree"))[1] or {}).get("nodes") or []
            n = next((x for x in nodes if isinstance(x, dict) and x.get("kind") == "Pod" and x.get("name") == pod), None)
            if n is None:
                print(json.dumps({"loi": "khong-pod"}))
                return
            mark = len(err.getvalue())
            try:
                m = manifest_of(A, env, app, n, "Pod")
            except SystemExit as e:  # pod vừa biến mất giữa hai request: Argo 404 ở resource
                kind = error_kind(e.code, err.getvalue()[mark:])
                print(json.dumps({"loi": "khong-pod" if kind == "khong-app" else kind}))
                return
            cs = [str(c.get("name")) for c in (m.get("spec") or {}).get("containers") or [] if isinstance(c, dict) and c.get("name")]
        print(json.dumps({"ns": str(n.get("namespace") or ""), "containers": cs, "pod": pod}))
    except SystemExit as e:
        print(json.dumps({"loi": error_kind(e.code, err.getvalue())}))
    except (OSError, KeyError, TypeError, ValueError, AttributeError):
        print(json.dumps({"loi": "argo"}))


def delete_client(env: str, app: str):
    """Skill argo của đúng cụm nonprod, chỉ nhắm đúng app của bảng Jig: skill tìm app theo tên repo, ở đây tên app là app (cầu đã chốt nó thuộc Project)."""
    A = sync_client(env)
    A.resolve_app = lambda e, repo: app if repo == app else A.die("unknown app")
    return A


def plan_names(A, env: str, app: str, kind: str) -> list:
    """Kế hoạch của `delete --kind <kind>` không --yes (đúng ngữ nghĩa của skill): tên resource từ dòng [DELETE]."""
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        A._write_targets(Namespace(env=env, kind=kind, repos=[app], yes=False, names=None), "DELETE")
    names = []
    for line in buf.getvalue().splitlines():
        if line.startswith("[DELETE] "):
            part = line[len("[DELETE] "):].split("  ")
            if len(part) >= 4 and part[-2] == kind:
                names.append(part[-1].strip())
    return names


def check_names(A, env: str, app: str, kind: str, names: list) -> None:
    """--yes --names không xoá: _write_targets của skill thoát mã 5 khi tên đã duyệt không còn."""
    if names:
        with contextlib.redirect_stdout(io.StringIO()):
            A._write_targets(Namespace(env=env, kind=kind, repos=[app], yes=True, names=",".join(names)), "DELETE")


def rs_node(A, env: str, app: str, name: str) -> dict | None:
    """Node ReplicaSet tên `name` trong resource-tree của app (skill chỉ đọc Pod, Secret từ cây nên ReplicaSet tra ở đây). Không có thì None."""
    nodes = (A.req("GET", env, app_path(app, "/resource-tree"))[1] or {}).get("nodes") or []
    return next((n for n in nodes if isinstance(n, dict) and n.get("kind") == "ReplicaSet" and n.get("name") == name), None)


def app_health(A, env: str, app: str) -> dict:
    """AC-513 (FR-193): health và sync của app cho dòng đang chạy việc ghi (xoa-xem … app, một GET app khi bước đổi). Đọc hỏng thì {}: việc chờ pod vẫn theo tree."""
    try:
        st = read_app(A, env, app).get("status") or {}
    except SystemExit:
        return {}
    return {"health": str((st.get("health") or {}).get("status") or ""), "sync": str((st.get("sync") or {}).get("status") or "")}


def delete_job(cmd: str, env: str, app: str, *rest: str) -> None:
    """FR-166. xoa-ke-hoach: tên Secret và Pod của kế hoạch (thêm `cay`: tóm tắt resource-tree cho Restart pods, một GET tree). xoa-kiem: tên đã duyệt còn đủ không
    (mã 5) và danh sách bây giờ. xoa: GHI, xoá đúng các tên đã duyệt của một kind bằng cmd_delete của skill (force=false, orphan=false), hỏi can-i ngay trước.
    xoa-xem: trạng thái pod và Secret để chờ. In một dòng JSON. AC-514 (FR-275): cờ --biet (ở đâu trong argv cũng được) là cầu đã biết can-i delete «yes»
    trong ≤ 60 s: không đọc app, không hỏi can-i, co_xoa true; Argo vẫn chặn DELETE theo RBAC (403 → quyen)."""
    known = "--biet" in rest
    rest = tuple(x for x in rest if x != "--biet")
    err = io.StringIO()
    try:
        with contextlib.redirect_stderr(err):
            A = delete_client(env, app)
            if cmd == "xoa-xem":
                nodes = (A.req("GET", env, app_path(app, "/resource-tree"))[1] or {}).get("nodes") or []
                pods = [{"ten": n.get("name") or "", "health": (n.get("health") or {}).get("status") or "", "chu": str((n.get("health") or {}).get("message") or "")[:TEXT_RAW],
                         "ly_do": info_of(n).get("Status Reason", ""), "khoi_dong": int(re.sub(r"\D", "", info_of(n).get("Restart Count", "")) or 0), "uid": n.get("uid") or ""}
                        for n in nodes if isinstance(n, dict) and n.get("kind") == "Pod"]
                for x, n in zip(pods, [n for n in nodes if isinstance(n, dict) and n.get("kind") == "Pod"]):
                    x["rs"] = owner_of(n, "ReplicaSet")
                return print(json.dumps({"pods": pods, "secrets": [{"ten": n.get("name") or "", "uid": n.get("uid") or ""} for n in nodes if isinstance(n, dict) and n.get("kind") == "Secret"],
                                         "rs": [{"ten": n.get("name") or "", "uid": n.get("uid") or "", "luc": n.get("createdAt") or ""} for n in nodes if isinstance(n, dict) and n.get("kind") == "ReplicaSet"],
                                         "cay": tree_summary(nodes), **({"app": app_health(A, env, app)} if rest[:1] == ("app",) else {})}))
            yes = True if known else can_delete(A, env, read_app(A, env, app), app)
            if cmd == "xoa-ke-hoach":
                tree = {"cay": tree_summary((A.req("GET", env, app_path(app, "/resource-tree"))[1] or {}).get("nodes") or [])} if rest[:1] == ("cay",) else {}
                return print(json.dumps({"secret": plan_names(A, env, app, "Secret"), "pod": plan_names(A, env, app, "Pod"), "co_xoa": yes, **tree}))
            if cmd == "xoa-kiem":
                for kind, names in (("Secret", rest[0]), ("Pod", rest[1])):
                    check_names(A, env, app, kind, [x for x in names.split(",") if x])
                if len(rest) > 2 and rest[2] and not rs_node(A, env, app, rest[2]):  # FR-195: ReplicaSet đã duyệt không còn: không xoá gì
                    raise SystemExit(5)
                return print(json.dumps({"ok": True, "secret": plan_names(A, env, app, "Secret"), "pod": plan_names(A, env, app, "Pod"), "co_xoa": yes}))
            if cmd == "xoa" and rest[0] == "ReplicaSet" and rest[1]:  # FR-195 (Q-G1): Restart pods là xoá ReplicaSet đang chạy, Deployment dựng lại
                if yes is not True:
                    return print(json.dumps({"loi": "quyen"}))
                n = rs_node(A, env, app, rest[1])
                if not n:
                    raise SystemExit(5)
                A.req("DELETE", env, app_path(app, "/resource?" + A.resource_query(app, n, "ReplicaSet", force="false", orphan="false")))
                return print(json.dumps({"ok": True}))
            if cmd == "xoa" and rest[0] in ("Secret", "Pod") and rest[1]:
                if yes is not True:
                    return print(json.dumps({"loi": "quyen"}))
                with contextlib.redirect_stdout(io.StringIO()):
                    A.cmd_delete(Namespace(env=env, kind=rest[0], repos=[app], yes=True, names=rest[1]))
                return print(json.dumps({"ok": True}))
            print(json.dumps({"loi": "argo"}))
    except SystemExit as e:
        print(json.dumps({"loi": "doi" if e.code == 5 else error_kind(e.code, err.getvalue())}))
    except (OSError, KeyError, TypeError, ValueError, AttributeError, IndexError):
        print(json.dumps({"loi": "argo"}))


def app_view(env: str, app: str, refresh: bool | str) -> None:
    """Một app cho hộp Sync. refresh: Argo so lại với Git trước khi trả lời; "hard": Hard refresh (FR-217), không đọc tin commit. In một dòng JSON."""
    err = io.StringIO()
    try:
        with contextlib.redirect_stderr(err):
            A = sync_client(env)
            k = detail(read_app(A, env, app, refresh))
            if refresh and refresh != "hard" and k["ban"] and not k["nhieu"] and not k["chart"]:  # tên commit chỉ để người đọc nhận ra bản; không đọc được thì bỏ qua
                with contextlib.suppress(SystemExit, OSError, TypeError, AttributeError):
                    m = A.req("GET", env, "/api/v1/applications/" + urllib.parse.quote(app, safe="") + "/revisions/" + urllib.parse.quote(k["ban"], safe="") + "/metadata")[1] or {}
                    k["tin"] = {"chu": str(m.get("message") or "").strip().splitlines()[0][:160] if m.get("message") else "", "ai": str(m.get("author") or "").split("<")[0].strip()[:80]}
        print(json.dumps(k))
    except SystemExit as e:
        print(json.dumps({"loi": error_kind(e.code, err.getvalue())}))
    except (OSError, KeyError, TypeError, ValueError):
        print(json.dumps({"loi": "argo"}))


def refusal_text(err: str) -> str:
    """Câu Argo trả khi từ chối (HTTP 4xx): chỉ trường message, không URL."""
    m = re.search(r'"message"\s*:\s*"((?:[^"\\]|\\.)*)"', err)
    try:
        return (json.loads('"' + m[1] + '"') if m else "")[:200]
    except ValueError:
        return ""


def sync_app(env: str, app: str, rev: str) -> None:
    """GHI: sync đúng một app, không prune, không force. Đọc lại ngay trước khi gửi: bản Git phải đúng bản người dùng đã xem, và không có sync nào đang chạy.
    App một nguồn, không tự sync thì ghim đúng bản đó; app tự sync thì Argo không nhận ghim, nên chỉ chốt bằng lần đọc lại.
    Gửi rồi mà không có câu trả lời thì là không rõ kết quả, không nói là hỏng. In một dòng JSON."""
    err, sent = io.StringIO(), False
    try:
        with contextlib.redirect_stderr(err):
            A = sync_client(env)
            k = detail(read_app(A, env, app, True))
            if k["dang"]:
                return print(json.dumps({"loi": "dang-chay"}))
            if not k["ban"] or k["ban"] != rev:
                return print(json.dumps({"loi": "doi-ban", "ban": k["ban"]}))
            body: dict = {"prune": False, "dryRun": False, "strategy": {"hook": {"force": False}}}
            if not k["nhieu"] and not k["tu_dong"]:
                body["revision"] = rev
            sent = True
            A.req("POST", env, "/api/v1/applications/" + urllib.parse.quote(app, safe="") + "/sync", body)
        print(json.dumps({"ok": True}))
    except SystemExit as e:
        t = err.getvalue()
        kind = {3: "dang-nhap", 4: "quyen", 6: "chua-dat"}.get(e.code) or ("tu-choi" if re.search(r"HTTP 4\d\d", t) else "khong-ro" if sent else "argo")
        print(json.dumps({"loi": kind, "chu": refusal_text(t) if kind == "tu-choi" else ""}))
    except (OSError, KeyError, TypeError, ValueError):
        print(json.dumps({"loi": "khong-ro" if sent else "argo"}))


if __name__ == "__main__":
    if sys.argv[1:2] == ["san-sang"]:  # AC-379: trước export_env (không cần biến của skill, không đọc thêm Keychain); một dòng JSON, không token
        print(json.dumps(ready_of(to_chuc.cluster(sys.argv[2]) if sys.argv[2:3] else "prod")))
        sys.exit(0)
    to_chuc.export_env()  # Argo của Setup (FR-84): skill đọc ARGO_NONPROD_URL từ biến trước devops.env; cầu nhập tệp này thì không đổi biến của cầu
    if sys.argv[1:2] == ["chay"]:
        run(sys.argv[2:])
    if sys.argv[1:2] == ["app-ds"]:
        app_list(sys.argv[2], sys.argv[3].split(","), sys.argv[4:])
        sys.exit(0)
    if sys.argv[1:2] == ["app-xem"]:
        app_view(sys.argv[2], sys.argv[3], "hard" if sys.argv[4:5] == ["cung"] else sys.argv[4:5] == ["moi"])  # cung: Hard refresh (FR-217)
        sys.exit(0)
    if sys.argv[1:2] == ["ban-xem"]:  # FR-164
        revision_view(sys.argv[2], sys.argv[3], sys.argv[4])
        sys.exit(0)
    if sys.argv[1:2] == ["why"]:  # FR-165
        why_view(sys.argv[2], sys.argv[3], sys.argv[4:5] == ["doc"])  # doc: AC-552, không can-i
        sys.exit(0)
    if sys.argv[1:2] == ["es-aws"]:  # AC-707: env app [es ns group version]
        aws_view(sys.argv[2], sys.argv[3], *sys.argv[4:8])
        sys.exit(0)
    if sys.argv[1:2] == ["log"]:  # FR-165: env app ns pod container previous(0|1) tail(0 = cả log) [follow]
        log_stream(sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5], sys.argv[6], sys.argv[7] == "1", int(sys.argv[8]), sys.argv[9:10] == ["follow"])
        sys.exit(0)
    if sys.argv[1:2] == ["log-dich"]:  # AC-512: env app pod -> {ns, containers}
        log_target(sys.argv[2], sys.argv[3], sys.argv[4])
        sys.exit(0)
    if sys.argv[1:2] == ["app-bang"]:  # FR-192: tag env [--ten app] repo… (AC-706: --ten tách trước danh sách repo theo vị trí)
        _ten = sys.argv[5] if sys.argv[4:5] == ["--ten"] and len(sys.argv) > 5 else ""
        app_table(sys.argv[2], sys.argv[3], sys.argv[6:] if _ten else sys.argv[4:], _ten)
        sys.exit(0)
    if sys.argv[1:2] == ["app-tim"]:  # AC-550 (FR-290): tag env,env… repo… (env cùng một cụm); q không vào argv
        app_find(sys.argv[2], [e for e in sys.argv[3].split(",") if e], sys.argv[4:])
        sys.exit(0)
    if sys.argv[1:2] == ["links"]:  # FR-196: env app
        routes_view(sys.argv[2], sys.argv[3])
        sys.exit(0)
    if sys.argv[1:2] and sys.argv[1] in ("xoa-ke-hoach", "xoa-kiem", "xoa", "xoa-xem"):  # FR-166
        delete_job(sys.argv[1], *sys.argv[2:])
        sys.exit(0)
    if sys.argv[1:2] == ["quyen"]:  # AC-380: env project/app…
        rights_view(sys.argv[2], sys.argv[3:])
        sys.exit(0)
    if sys.argv[1:2] == ["sync"]:
        sync_app(sys.argv[2], sys.argv[3], sys.argv[4])
        sys.exit(0)
    print(json.dumps(status()))

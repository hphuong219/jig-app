#!/usr/bin/env python3
"""du_an.py — Project là dữ liệu: repo nào, job Jenkins ở đâu, repo GitLab ở đâu, tag AWS nào. ClassForMe chỉ là project có sẵn.

Project khác do màn Setup dò từ link GitLab rồi người dùng duyệt, lưu ở <GOC>/du-an.json. Tệp không có token hay value nào.
FR-133, AD-W4: `scope(mã)` đặt Project cho luồng đang chạy. SERVICES, ENV_ORDER, SM_ENV, ENV_JENKINS, AUTO_APPROVE, current(), code(), tag()
đọc Project của phạm vi; ngoài phạm vi là Project đang dùng. Một phạm vi giữ nguyên một ảnh của Project từ đầu tới cuối.
Tiến trình con nhận Project qua JIG_DU_AN và đọc lại tệp lúc khởi động; mã lạ thì thoát, không lấy Project khác thay vào.
"""
from __future__ import annotations

import json
import os
import re
import threading
from collections.abc import Mapping, Sequence, Set
from contextlib import contextmanager
from contextvars import ContextVar
from pathlib import Path
from urllib.parse import quote

import to_chuc
from jig_cfg import ROOT

JENKINS_DEFAULT = to_chuc.FIELDS["jenkins"]["mac_dinh"]  # địa chỉ đang dùng: to_chuc.url("jenkins"), Setup đổi được (FR-84)
# thứ tự đi từ thấp lên cao. D-80 (FR-243): PROD theo nguồn, không theo Project: mỗi màn có danh sách env riêng = env thấp + PROD nếu nguồn của
# màn có cấu hình PROD (envs_man(co)). Env PROD luôn đi cụm prod (to_chuc.cluster), cụm chưa có địa chỉ thì màn hiện Not set (FR-172), không gửi gì.
PROD = "PROD"
KNOWN_ENVS = ["DEV", "SIT", "PT", "QA", "UAT", "STAGING", "PREPROD", "PROD"]
NOT_APPROVABLE = {"DEV", "SIT"}  # pipeline của hai env này không dừng ở bước duyệt
MANUAL_APPROVE = {"UAT", "PREPROD", "PROD"}  # Khoa 02/12: trigger xong Jig không tự approve; leader có quyền trên Jenkins duyệt (Waiting hay Jenkins)
CODE_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
REPO_NAME = re.compile(r"^[A-Za-z0-9][\w.-]{0,99}$")
CHUNK = re.compile(r"^[\w.{}-]{1,100}$")
CFM_ROOT = "AEH/agentic-development/{env}/classforme/classforme-viper"
CFM_GROUP = {t: "boundaries" for t in ("bff-marketplace", "bff-portal", "conversation", "file-asset", "governance-trust", "identity-account",
                                      "int-data-sync", "notification", "order-fulfilment", "storefront-catalog")}
CFM_GROUP.update({t: "experiences" for t in ("admin-console-web", "marketplace-web")})
CFM = {"ma": "classforme", "ten": "ClassForMe", "mau": 1, "sm_tag": "classforme", "envs": ["SIT", "PT", "UAT", "PREPROD"], "doi_chieu": True, "co_san": True, "gitlab_nhom": "aehtechx/agentic-development/classforme",
       "repos": {r: {"nhom": n, "jenkins": f"{CFM_ROOT}/{n}/{r}", "gitlab": f"aehtechx/agentic-development/classforme/classforme-viper/{n}/{r}"} for r, n in CFM_GROUP.items()}}

# L-05: chấm màu của Project (--ws-1…7 ở ui/token.css) lưu ở du-an.json, không suy từ thứ tự, để thêm hay xoá Project khác không đổi màu.
# Project mới lấy màu đầu tiên chưa ai dùng theo COLOR_ORDER; nâu ws-3 trùng màu nhãn UAT, xám ws-7 gần màu chữ phụ nên để sau cùng.
COLOR_ORDER = (1, 2, 4, 5, 6, 3, 7)


def _color(p: dict):
    c = p.get("mau")
    return c if type(c) is int and c in COLOR_ORDER else None


def next_color(used: list) -> int:
    free = [c for c in COLOR_ORDER if c not in used]
    return free[0] if free else COLOR_ORDER[len(used) % len(COLOR_ORDER)]


def _colored(ds: list) -> list:
    """Project của tệp cũ chưa có màu thì nhận màu ở đây; lần ghi tệp kế tiếp lưu luôn màu đó (mọi lần ghi đi qua read())."""
    used = [CFM["mau"], *(c for c in map(_color, ds) if c)]
    out = []
    for p in ds:
        c = _color(p)
        if c is None:
            c = next_color(used)
            used.append(c)
        out.append({**p, "mau": c})
    return out


class ProjectError(Exception):
    """Project của yêu cầu không còn, hay đã đổi định nghĩa giữa chừng. Chữ là câu cho người dùng; server trả 409."""


GONE = "This project is no longer in Jig. Refresh this page. Nothing was sent."
CHANGED = "{ten} changed in Setup while this was running. Refresh and try again. Nothing was sent."
guard = threading.RLock()  # mọi lượt đọc-sửa-ghi du-an.json; xoá hay sửa Project và giữ khoá job (cau/owner.py) loại trừ nhau ở đây
_versions: dict = {}  # mã -> số lần định nghĩa Project đổi trong tiến trình này
_switches = 0  # số lần đổi Project đang dùng


class State:
    """Ảnh một Project: dùng suốt một phạm vi, không sửa tại chỗ. pinned: phạm vi nêu đích danh Project (header, luồng nền);
    không pinned là yêu cầu chưa có header, lấy Project đang dùng lúc bắt đầu."""

    __slots__ = ("p", "code", "version", "switch", "pinned", "services", "used", "env_order", "sm_env", "env_jenkins", "auto_approve")

    def __init__(self, p: dict, pinned: bool):
        self.p, self.code, self.pinned = p, p["ma"], pinned
        self.version, self.switch = _versions.get(self.code, 0), _switches
        self.services = {r: m["nhom"] for r, m in p["repos"].items()}
        self.used = {r: m["nhom"] for r, m in p["repos"].items() if not m.get("tat")}  # Setup › Workspaces bỏ tick «Used»: repo vẫn thuộc Project, Secrets không đọc
        self.env_order = [e for e in p["envs"] if e != PROD]  # D-80 (AC-422): env của Project chỉ là env thấp; PROD theo nguồn (envs_man), kể cả apply() với envs cũ có PROD
        self.sm_env = [e.lower() for e in p["envs"] if e != "PROD"] + ["prod"]
        self.env_jenkins = {**{e.lower(): e for e in p["envs"]}, "prod": PROD}  # D-80: thư mục SM prod luôn là build PROD, không trượt sang env cao nhất
        self.auto_approve = (set(p["envs"]) - NOT_APPROVABLE) | {PROD}  # duyệt build PROD như Project có PROD; tự approve sau Trigger vẫn chặn ở MANUAL_APPROVE

    def outdated(self) -> bool:
        """Project bị xoá hay đổi repo sau khi phạm vi này mở."""
        return self.version != _versions.get(self.code, 0)

    def moved(self) -> bool:
        """Yêu cầu không nêu Project mà Project đang dùng đã đổi: kết quả là của Project cũ."""
        return not self.pinned and self.switch != _switches


_scope: ContextVar = ContextVar("jig_du_an", default=None)
_base: State = None  # Project đang dùng (dang trong du-an.json); gán nguyên ảnh mới, không sửa tại chỗ


def state() -> State:
    return _scope.get() or _base


class _Live:
    """Đọc Project của phạm vi ở mỗi lần dùng. Chỉ đọc: đổi Project là thay ảnh (apply, scope), không sửa tại chỗ."""

    __slots__ = ("_name",)
    __hash__ = None

    def __init__(self, name: str):
        self._name = name

    @property
    def _now(self):
        return getattr(state(), self._name)

    def __len__(self):
        return len(self._now)

    def __iter__(self):
        return iter(self._now)

    def __contains__(self, x):
        return x in self._now

    def __eq__(self, other):
        return self._now == (other._now if isinstance(other, _Live) else other)

    def __repr__(self):
        return repr(self._now)

    def copy(self):
        return self._now.copy()


class _LiveMap(_Live, Mapping):
    __slots__ = ()

    def __getitem__(self, k):
        return self._now[k]

    def keys(self):
        return self._now.keys()

    def values(self):
        return self._now.values()

    def items(self):
        return self._now.items()

    def __or__(self, other):
        return {**self._now, **other}

    def __ror__(self, other):
        return {**other, **self._now}


class _LiveSeq(_Live, Sequence):
    __slots__ = ()

    def __getitem__(self, i):
        return self._now[i]

    def __add__(self, other):
        return [*self._now, *other]

    def __radd__(self, other):
        return [*other, *self._now]


class _LiveSet(_Live, Set):
    __slots__ = ()

    @classmethod
    def _from_iterable(cls, it):
        return set(it)


_json_default = json.JSONEncoder.default


def _default(self, o):
    """json.dumps chỉ nhận dict, list thật; kiểu lạ khác vẫn lỗi như cũ."""
    return o._now if isinstance(o, _Live) and not isinstance(o, Set) else _json_default(self, o)


json.JSONEncoder.default = _default

SERVICES: Mapping = _LiveMap("services")
USED: Mapping = _LiveMap("used")  # repo đang dùng (chưa bị tắt ở Setup › Workspaces); Secrets đọc theo danh sách này
ENV_ORDER: Sequence = _LiveSeq("env_order")
SM_ENV: Sequence = _LiveSeq("sm_env")
ENV_JENKINS: Mapping = _LiveMap("env_jenkins")
AUTO_APPROVE: Set = _LiveSet("auto_approve")


def envs_low() -> list:
    """D-80 (FR-243): env thấp của Project trong phạm vi (ENV_ORDER bỏ PROD). Có thể rỗng: Project cũ chỉ có PROD."""
    return [e for e in ENV_ORDER if e != PROD]


def envs_man(co: bool) -> list:
    """Danh sách env của một màn: env thấp + PROD nếu nguồn của màn có cấu hình PROD (co). Đúng một PROD, ở cuối.
    co do màn tính (prod_access.cau_hinh, to_chuc.cluster_url); hàm này không gọi mạng, không đọc prod_access (prod_access import du_an)."""
    return envs_low() + ([PROD] if co else [])


@contextmanager
def _enter(s: State):
    t = _scope.set(s)
    try:
        yield s.p
    finally:
        _scope.reset(t)


def scope(ma: str):
    """Phạm vi của đúng Project `ma`. Mã lạ thì ProjectError, không rơi về Project đang dùng."""
    with guard:  # ảnh và số bản phải của cùng một lúc
        p = find(ma)
        if not p:
            raise ProjectError(GONE)
        s = State(p, True)
    return _enter(s)


def scope_selected():
    """Phạm vi của Project đang dùng lúc gọi (yêu cầu chưa có header)."""
    with guard:
        s = State(_base.p, False)
    return _enter(s)


def pin() -> None:
    """Luồng nền giữ Project của nơi mở nó, kể cả khi người dùng đã đổi sang Project khác."""
    s = state()
    n = State(s.p, True)
    n.version = s.version  # giữ số bản của nơi mở: Project đổi trong lúc mở luồng thì vẫn thấy là cũ
    _scope.set(n)


def scoped() -> bool:
    return _scope.get() is not None


def touch(ma: str) -> None:
    """Định nghĩa Project `ma` vừa đổi: phạm vi đã mở từ trước thành cũ (outdated)."""
    global _base
    with guard:
        _versions[ma] = _versions.get(ma, 0) + 1
        if _base.code == ma:
            _base = State(_base.p, False)


def file() -> Path:
    return ROOT / "du-an.json"


def read() -> dict:
    try:
        d = json.loads(file().read_text(encoding="utf-8"))
        # D-80 (AC-422): PROD theo nguồn, không theo Project. Khoá prod cũ và PROD trong envs bỏ lúc đọc, nên lần ghi sau tệp tự sạch
        ds = [{**p, "envs": [e for e in p["envs"] if e != PROD]} for p in d.get("ds") or [] if valid(p)]
        return {"dang": str(d.get("dang") or CFM["ma"]), "ds": _colored(ds), "ghi_de": {k: v for k, v in (d.get("ghi_de") or {}).items() if valid_repos(v)}}
    except (OSError, ValueError, AttributeError):
        return {"dang": CFM["ma"], "ds": [], "ghi_de": {}}


def write(d: dict) -> None:
    tmp = file().with_name(".du-an.tam")
    tmp.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(file())


def valid_repos(repos: dict) -> bool:
    try:
        return bool(repos) and all(REPO_NAME.match(r) and "{env}" in m["jenkins"] and all(CHUNK.match(s) and s != ".." for s in m["jenkins"].split("/")) for r, m in repos.items())
    except (KeyError, TypeError, AttributeError):
        return False


def valid(p: dict) -> bool:
    try:
        return bool(CODE_RE.match(p["ma"])) and p["ma"] != CFM["ma"] and bool(p["ten"]) and bool(CODE_RE.match(p["sm_tag"])) and isinstance(p["envs"], list) and all(e in KNOWN_ENVS for e in p["envs"]) and valid_repos(p["repos"])
    except (KeyError, TypeError, AttributeError):
        return False


def all_items() -> list:
    d = read()
    return [{**CFM, "repos": d["ghi_de"].get(CFM["ma"]) or CFM["repos"]}, *d["ds"]]


def find(ma: str) -> dict | None:
    return next((p for p in all_items() if p["ma"] == ma), None)


def secret_repos():
    """Repo dùng để lọc secret ở tab Secrets: repo đang dùng; None với Project có sẵn (ClassForMe đặt tên secret theo khuôn riêng, không lọc)."""
    return None if current().get("co_san") else USED


def set_unused(ma: str, off: list) -> bool:
    """Repo bỏ tick «Used» ở Setup › Workspaces: cờ tat trên repo, repo vẫn thuộc Project (Jenkins, Argo, Git như cũ; Secrets bỏ qua).
    Project có sẵn (ClassForMe) không đổi; phải còn ít nhất một repo đang dùng."""
    with guard:
        p = find(ma)
        off_set = {str(r) for r in off} & set((p or {}).get("repos") or {})
        if not p or p.get("co_san") or len(off_set) >= len(p["repos"]):
            return False
        d = read()
        d["ds"] = [{**x, "repos": {r: ({**m, "tat": True} if r in off_set else {k: v for k, v in m.items() if k != "tat"}) for r, m in x["repos"].items()}}
                   if x["ma"] == ma else x for x in d["ds"]]
        write(d)
        touch(ma)
        if _base.code == ma:
            apply(find(ma))
    return True


def set_repos(repos: dict, group: str = "", envs: list | None = None) -> bool:
    """Người dùng chọn lại repo của Project trong phạm vi. ClassForMe có sẵn trong mã nên phần đổi lưu riêng ở ghi_de. Project chưa có nhóm GitLab thì nhận nhóm của lượt quét."""
    if not valid_repos(repos):
        return False
    with guard:
        d, p = read(), current()
        m, add = p["ma"], {"repos": repos, "gitlab_nhom": p.get("gitlab_nhom") or group}
        if p.get("co_san"):
            d["ghi_de"][m] = repos
        else:
            if envs:  # env mới của lượt Find; env đang có không bị bỏ, PROD theo nguồn (D-80), không theo Project
                add["envs"] = sorted({*p["envs"], *(e for e in envs if e != "PROD")}, key=KNOWN_ENVS.index)
            d["ds"] = [{**x, **add} if x["ma"] == m else x for x in d["ds"]]
        write(d)
        touch(m)
        if _base.code == m:
            apply({**p, **add})
    return True


# FR-141 đến FR-146: khuôn mã theo Project. ClassForMe là khuôn `cfm` viết trong mã (đường so cũ, SM-WC1). Project khác có `khuon` do bộ quét khả năng
# (quet_kha_nang.py) ghi lúc thêm Project hay quét lại ở Setup: {"kieu": "node", "repos": {repo: {muc, khuon, ly_do, bang_chung, trong}}, "nguon_ngoai": [tiền tố], "quet": {...}}.
# `nguon_ngoai` người dùng khai tay trong du-an.json (Phương 26/11 câu 3); quét lại giữ nguyên.
MUC = ("co_the", "mot_phan", "chua_ho_tro", "chua_danh_gia")
KHUON_SO = ("node", "web")  # khuôn Jig so được ở 1.21; Go ngoài ClassForMe, Python… chỉ hiện mức


def khuon(p: dict | None = None) -> dict | None:
    """Khuôn đã chuẩn hoá của Project (mặc định: của phạm vi). ClassForMe: {"kieu": "cfm"}. Tệp hỏng hay thiếu: None, Compare tắt như trước 1.21."""
    p = p or current()
    if p.get("co_san"):
        return {"kieu": "cfm"}
    k = p.get("khuon")
    if not isinstance(k, dict) or not isinstance(k.get("repos"), dict):
        return None
    repos = {}
    for r, x in k["repos"].items():
        if isinstance(x, dict) and r in p["repos"] and x.get("muc") in MUC:
            repos[r] = {"muc": x["muc"], "khuon": str(x.get("khuon") or ""), "ly_do": str(x.get("ly_do") or "")[:200], "trong": bool(x.get("trong")),
                        "bang_chung": [str(b)[:160] for b in (x.get("bang_chung") or [])[:4]]}
    ngoai = [str(t).strip() for t in k.get("nguon_ngoai") or [] if isinstance(t, str) and re.fullmatch(r"[A-Z][A-Z0-9_]*\*?", t.strip())]
    # AC-623: Project thêm mang repo Go-ClassForMe đi đường so của ClassForMe. AC-630: tính lại lúc đọc, không chờ Rescan: có repo CFM_GROUP đúng đường GitLab
    # quét ra khuôn cfm là đủ, kể cả khi Project có repo web khuôn node/web (lượt Rescan cũ ghi "node"). Mỗi lượt so một khuôn: repo web ngoài CFM_GROUP không so.
    cfm = cfm_repos(p)
    kieu = "cfm" if cfm and (k.get("kieu") == "cfm" or any(repos.get(r, {}).get("khuon") == "cfm" and repos[r]["muc"] == "co_the" for r in cfm)) else "node"
    return {"kieu": kieu, "repos": repos, "nguon_ngoai": ngoai, "quet": k.get("quet") if isinstance(k.get("quet"), dict) else {}}


def cfm_repos(p: dict) -> list:
    """AC-623: repo của Project trùng repo ClassForMe (CFM_GROUP, cùng đường GitLab hay chưa ghi đường). Đường so ClassForMe kéo mã theo đường viết sẵn."""
    return [r for r, m in p["repos"].items() if r in CFM_GROUP and (m.get("gitlab") or CFM["repos"][r]["gitlab"]) == CFM["repos"][r]["gitlab"]]


def compared_repos(p: dict | None = None) -> list:
    """Repo đưa vào Compare with code: ClassForMe là 12 repo CFM_GROUP như trước; Project khác là repo «có thể» hay «một phần» có khuôn node, web."""
    p = p or current()
    k = khuon(p)
    if not k:  # Project chưa quét mã: như trước 1.21, chỉ có cờ doi_chieu (dữ liệu cũ, test) thì lấy repo trùng tên ClassForMe
        return [r for r in p["repos"] if r in CFM_GROUP] if p.get("doi_chieu") else []
    if k["kieu"] == "cfm":
        return [r for r in p["repos"] if r in CFM_GROUP] if p.get("co_san") else cfm_repos(p)
    return [r for r, x in k["repos"].items() if x["muc"] in ("co_the", "mot_phan") and x["khuon"] in KHUON_SO]


def unscanned(p: dict | None = None) -> list:
    """Repo chưa quét mã (thêm Project rồi thoát app giữa lượt quét nền) hay lượt quét hỏng vì mạng, token. Compare with code quét lại đúng các repo này.
    Repo trống, hết mức đọc, ngôn ngữ chưa hỗ trợ là kết quả thật, không quét lại. ClassForMe và dữ liệu cũ bật tay thì không có."""
    p = p or current()
    k = khuon(p)
    if p.get("co_san") or not k and p.get("doi_chieu"):
        return []
    rows = (k or {}).get("repos") or {}
    return [r for r in p["repos"] if r not in rows or rows[r]["muc"] == "chua_danh_gia" and rows[r]["ly_do"].startswith("Could not ")]


def compare_on(p: dict | None = None) -> bool:
    """Compare with code bấm được: đã bật, hay còn repo chưa quét mã (lúc Compare sẽ quét)."""
    p = p or current()
    return bool(p.get("doi_chieu") or unscanned(p))


def store_khuon(ma: str, k: dict, doi_chieu: bool) -> bool:
    """Ghi khuôn của một Project thêm (không phải ClassForMe). Giữ `nguon_ngoai` người dùng đã khai tay."""
    with guard:
        d = read()
        x = next((q for q in d["ds"] if q["ma"] == ma), None)
        if not x:
            return False
        cu = (x.get("khuon") or {}).get("nguon_ngoai") if isinstance(x.get("khuon"), dict) else None
        moi = {**x, "khuon": {**k, "nguon_ngoai": cu if cu is not None else k.get("nguon_ngoai", [])}, "doi_chieu": bool(doi_chieu)}
        d["ds"] = [moi if q["ma"] == ma else q for q in d["ds"]]
        write(d)
        touch(ma)
        if _base.code == ma:
            apply(moi)
    return True


def apply(p: dict) -> None:
    """Đặt Project đang dùng. Phạm vi đang mở (yêu cầu, luồng nền) vẫn giữ ảnh của nó."""
    global _base, _switches
    with guard:
        if _base and _base.code != p["ma"]:
            _switches += 1
        _base = State(p, False)


def current() -> dict:
    """Project của phạm vi; ngoài phạm vi là Project đang dùng."""
    return state().p


def code() -> str:
    return state().code


def selected() -> dict:
    """Project đang dùng của app, dù đang ở phạm vi nào: workspace và việc đổi Project chỉ hỏi cái này."""
    return _base.p


def tag() -> str:
    """Skill đặt plans/ và resources/ theo --project, nên đường tệp cũng đi theo tag này, không theo mã project."""
    return current()["sm_tag"]


def swap(new_code: str) -> bool:
    with guard:
        p = find(new_code)
        if not p:
            return False
        write({**read(), "dang": new_code})
        apply(p)
    return True


def add(p: dict, select: bool = True) -> bool:
    """select=False (FR-129): thêm từ form workspace, Project đang dùng không đổi."""
    with guard:
        if not valid(p) or find(p["ma"]):
            return False
        d, p = read(), {**p, "envs": [e for e in p["envs"] if e != PROD]}  # D-80 (AC-422): tệp không ghi PROD vào envs Project
        if _color(p) is None:
            p = {**p, "mau": next_color([CFM["mau"], *(x["mau"] for x in d["ds"])])}
        write({**d, "dang": p["ma"] if select else d["dang"], "ds": [*d["ds"], p]})
        touch(p["ma"])
        if select:
            apply(p)
    return True


def delete(delete_code: str) -> bool:
    with guard:
        d = read()
        child = [p for p in d["ds"] if p["ma"] != delete_code]
        if len(child) == len(d["ds"]):
            return False
        write({**d, "dang": CFM["ma"] if d["dang"] == delete_code else d["dang"], "ds": child})
        touch(delete_code)
        if _base.code == delete_code:
            apply(all_items()[0])
    return True


def _url(sample: str, env: str) -> str:
    return "".join("/job/" + quote(s, safe="") for s in sample.replace("{env}", env).split("/"))


def url_job(base: str, env: str, repo: str) -> str:
    return base.rstrip("/") + _url(current()["repos"][repo]["jenkins"], env) + "/"


def parent_url(base: str, env: str) -> dict:
    """Mỗi thư mục cha một URL: bảng trạng thái gọi một lần cho cả nhóm repo trong đó."""
    return {base.rstrip("/") + _url(m["jenkins"].rsplit("/", 1)[0], env) + "/" for m in current()["repos"].values()}


def gitlab(repo: str) -> str:
    return current()["repos"][repo].get("gitlab") or ""


def _bases() -> list:
    """(env, địa chỉ Jenkins của cụm env đó). Cụm PROD chưa đặt địa chỉ thì bỏ env đó, không dùng địa chỉ nonprod (FR-172)."""
    return [(e, b) for e in envs_man(True) if (b := to_chuc.cluster_url("jenkins", to_chuc.cluster(e)))]  # D-80: build PROD nhận được dù Project không khai PROD


def of_build(url: str) -> tuple | None:
    """(env, repo) nếu URL là build của project đang chọn, ở đúng Jenkins của cụm env đó."""
    return next(((e, r) for e, base in _bases() for r in SERVICES if re.fullmatch(re.escape(url_job(base, e, r)) + r"\d+/?", url)), None)


def build_correct(url: str) -> bool:
    return of_build(url) is not None


def of_project(text: str) -> bool:
    """Khối `pending` của skill mở đầu bằng URL build: phải đúng job của project, cùng tên repo ở product line khác không tính."""
    return any(url_job(base, e, r) in text for e, base in _bases() for r in SERVICES)


# Tiến trình con (FR-50, FR-133) đọc Project trong JIG_DU_AN, không ghi du-an.json. Mã lạ thì thoát: chạy tiếp là chạy ở Project khác.
_asked = os.environ.get("JIG_DU_AN")
if _asked and not find(_asked):
    raise SystemExit("JIG_LOI khong_du_an 0")
apply(find(_asked or read()["dang"]) or all_items()[0])

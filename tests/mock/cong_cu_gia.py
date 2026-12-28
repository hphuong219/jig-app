"""cong_cu_gia.py — Waiting, Jenkins, GitLab, Argo CD: trạng thái giả trong bộ nhớ, một nguồn cho cả bốn màn (duyệt ở Waiting thì Jenkins chạy tiếp, merge ở
GitLab thì Waiting bớt một). Khuôn JSON theo man/<màn>/cau và man/*/tests/trang_thai.cjs. Tuổi của dữ liệu mẫu tính từ lúc hỏi nên server chạy lâu vẫn như mới mở."""
from __future__ import annotations

import json
import random
import re
import secrets
import threading
import time
from datetime import datetime, timezone

import du_an
from cau import activity, confirm, prod_access, workspaces

import mam
from mam import HO, ME, bam

khoa = threading.RLock()
PHUT = 60_000
now = lambda: int(time.time() * 1000)  # noqa: E731
iso = lambda ms: datetime.fromtimestamp(ms / 1000, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")  # noqa: E731
q1 = lambda q, k, mac="": (q.get(k) or [mac])[0]  # noqa: E731
DUONG: dict = {}
KE: dict = {}  # mã kế hoạch → {"env", …}; server đọc env để đòi gõ tên env và mã
KE_HOACH_ENV = {p: (lambda: KE) for p in ("/chay", "/jenkins/replay", "/jenkins/helm", "/argo/sync", "/argo/xoa")}
GITLAB = "https://gitlab.corp.example"


def get(p):
    return lambda f: DUONG.__setitem__(("GET", p), lambda h, q: h._json(f(q))) or f


def post(p):
    return lambda f: DUONG.__setitem__(("POST", p), lambda h, d: h._json(f(d))) or f


def ke(**x) -> str:
    ma = secrets.token_hex(8)
    KE[ma] = {**x, "du_an": du_an.code(), "het": time.time() + 600}
    return ma


def lay_ke(ma: str) -> dict | None:
    k = KE.pop(str(ma), None)
    return k if k and k["het"] > time.time() and k["du_an"] == du_an.code() else None


HET_KE = {"loi": "Plan expired or already used. Build the plan again."}


def repos() -> list[str]:
    return [r for r in du_an.SERVICES if r != mam.CU]


def envs() -> list[str]:
    return [*du_an.envs_low(), "PROD"]


def tag(i: int, e: str) -> str:
    va = {"SIT": 3, "PT": 2, "UAT": 1}.get(e, 0) + i % 3
    return f"v1.{8 + i % 5}.{va}-{0x7a3f1 + i * 977:x}"


def mot_env(d_env) -> str:
    return str(d_env or "").strip().upper()


# ══ Jenkins ══
BUOC = ["Checkout", "Build", "Unit Test", "SonarQube", "Docker Push", "Approval", "Helm Deploy"]
GIAY = [4, 9, 7, 7, 5, 0, 9]  # giây mỗi bước của build do người dùng bấm trong mock
AP, NHANH = 5, 6
BUILDS: dict = {}  # (Project, env) → [build]
VIEC: dict = {}  # /viec/<id>
# SIT của EduAI theo đúng mẫu Lunar: repo, số, sha, tag, phút trước, người, kịch bản, app Argo ở cột Argo
SIT = [("assignment-practice", 153, "5be1c0a9", "", 3, ME, "run", None), ("bff-workshop", 183, "de8e9057", "", 7, "congnt", "ok", "cho"), ("workshop-web", 77, "a1b2c3d4", "", 8, ME, "ok", "lan"),
       ("learning-insights", 64, "77aa88bb", "", 9, ME, "ok", "khong-pod"), ("classroom-session", 360, "3c9d2e11", "v2.4.0", 10, ME, "ok", "song"), ("lesson-authoring", 45, "0badc0de", "", 11, ME, "ok", "khong-app"),
       ("eaw-notification", 212, "9e8fd664", "", 12, ME, "f:SonarQube", None), ("file-management", 91, "c0ffee12", "", 35.12, "congnt", "ok", "cho"), ("platform-operations", 30, "4e6cb76f", "", 300, ME, "ok", None)]


def ds_build(e: str) -> list[dict]:
    """Build mới nhất của từng repo ở env; mới nhất trước."""
    k = (du_an.code(), e)
    with khoa:
        if k in BUILDS:
            return BUILDS[k]
        ra = []
        if k == (mam.DA, "SIT"):
            for r, so, sha, rc, phut, ai, kb, _ in SIT:
                ra.append({"repo": r, "so": so, "sha": sha, "rc": rc, "tuoi": phut, "ms": 312_000, "ai": ai, "kb": kb})
        else:
            ds = repos()
            ds = ds if e in ("PT", "UAT") else ds[:12] if e == "PREPROD" else ds[:9]
            thu = sorted(range(len(ds)), key=lambda i: bam(f"{k}{ds[i]}"))
            kb = (["wait", "wait", "f:SonarQube", "rej", "f:Helm Deploy"] if e == "UAT" else ["wait"] if e == "PREPROD" else ["wait", "f:Unit Test"] if e == "PROD" else ["run", "f:SonarQube", "f:Helm Deploy", "rej"] if e == "PT" else ["run", "f:SonarQube"])
            truoc = {b["repo"]: b for b in ds_so(envs()[envs().index(e) - 1])} if e != envs()[0] else {}
            for n, i in enumerate(thu):
                r, h = ds[i], bam(ds[i] + e)
                t = tag(i, e)
                sha, rc = (truoc[r]["sha"], truoc[r]["rc"]) if r in truoc and h % 10 < 7 else (t.split("-")[1] + "000", t.split("-")[0])  # phần lớn env sau đang ở đúng tag của env trước
                ra.append({"repo": r, "so": 120 + h % 880, "sha": sha, "rc": rc, "tuoi": 6 + n * 17 + h % 9 + (90 * n if n > 5 else 0), "ms": (240 + h % 200) * 1000,
                           "ai": list(HO)[h % 4], "kb": kb[n] if n < len(kb) else "ok"})
        BUILDS[k] = ra
        return ra


def ds_so(e: str) -> list[dict]:
    """Build cho Compare: thêm build cũ đã xong của các repo mà bảng Latest builds của mẫu SIT không có."""
    ds = ds_build(e)
    if e != "SIT" or du_an.code() != mam.DA:
        return ds
    co = {b["repo"] for b in ds}
    return ds + [{"repo": r, "so": 40 + bam(r) % 300, "sha": tag(i, e).split("-")[1] + "000", "rc": tag(i, e).split("-")[0], "tuoi": 3000 + i * 400, "ms": 300_000, "ai": ME, "kb": "ok"} for i, r in enumerate(repos()) if r not in co]


def tinh(b: dict, e: str) -> dict:
    """Trạng thái lúc này. Build mẫu đứng yên theo kịch bản; build «song» (người dùng vừa bấm hay vừa duyệt) chạy theo đồng hồ, dừng ở Approval như thật."""
    n, kb = len(BUOC), b["kb"]
    duyet_env = e not in du_an.NOT_APPROVABLE
    st = ["na" if i == AP and not duyet_env else "todo" for i in range(n)]
    luc = b.get("luc") or now() - int(b["tuoi"] * PHUT)
    tt, cur, cho = "success", n - 1, None
    if kb == "song":
        t, cur = (now() - luc) / 1000, n
        for i in range(b.get("tu", 0), n):
            if i in b.get("bo_i", ()) or st[i] == "na":
                continue
            if i == AP and not b.get("duyet"):
                tt, cur, cho = "waiting", AP, luc + int((now() - luc) - t * 1000)
                break
            if i == NHANH and b.get("duyet"):
                t = (now() - b["duyet"]) / 1000
            if t < GIAY[i]:
                tt, cur = "running", i
                break
            t -= GIAY[i]
        cur = min(cur, n - 1)
    elif kb == "run":
        tt, cur = "running", BUOC.index("Docker Push")
    elif kb == "wait":
        tt, cur, cho = "waiting", AP, luc + b["ms"]
    elif kb == "rej":
        tt, cur = "rejected", AP
    elif kb.startswith("f:"):
        tt, cur = "failed", BUOC.index(kb[2:])
    for i in range(n):
        if st[i] == "na":
            continue
        if i < b.get("tu", 0) or i in b.get("bo_i", ()):
            st[i] = "skip"
        elif i < cur or tt == "success":
            st[i] = "done"
        elif i == cur:
            st[i] = {"running": "run", "waiting": "wait", "rejected": "rej", "failed": "fail"}[tt]
    return {"tt": tt, "cur": cur, "st": st, "luc": luc, "cho_tu": cho}


KQ = {"running": "BUILDING", "waiting": "BUILDING", "failed": "FAILURE", "rejected": "ABORTED", "success": "SUCCESS"}


def url_build(e: str, b: dict) -> str:
    import to_chuc
    return du_an.url_job(to_chuc.cluster_url("jenkins", to_chuc.cluster(e)), e, b["repo"]) + f"{b['so']}/"


def tim_build(url: str) -> tuple[str, dict] | None:
    for e in envs():
        for b in ds_build(e):
            if url_build(e, b).rstrip("/") == str(url).rstrip("/"):
                return e, b
    return None


def hang(e: str, b: dict) -> dict:
    x, web = tinh(b, e), du_an.SERVICES.get(b["repo"]) == "experiences"
    f = BUOC[x["cur"]]
    loai = {"SonarQube": ("sonar", "replay"), "Helm Deploy": ("helm", "helm")}.get(f, ("test", "rebuild"))
    return {"repo": b["repo"], "nhom": "web" if web else "api", "so": b["so"], "url": url_build(e, b), "tt": x["tt"], "kq": KQ[x["tt"]], "tag": b["rc"] or b["sha"], "sha": b["sha"], "rc": b["rc"], "luc": x["luc"],
            "ms": None if x["tt"] == "running" else b["ms"], "uoc": 480_000 if b["kb"] != "song" else 45_000, "ai": HO[b["ai"]], "ai_id": b["ai"], "cur": x["cur"],
            "buoc": [{"n": n, "st": s, "ms": GIAY[i] * 4000} for i, (n, s) in enumerate(zip(BUOC, x["st"]))], "tu_choi": b.get("ai_tu_choi", "Thu Tran") if x["tt"] == "rejected" else "",
            "dau": b.get("dau"), "bo": ["SonarQube"], "hong": {"n": f, "loai": loai[0], "sua": loai[1]} if x["tt"] == "failed" else None, "cho_tu": x["cho_tu"]}


def chen(e: str, repo: str, **x) -> dict:
    """Build mới của repo ở env, thay dòng cũ, bắt đầu ngay."""
    ds = ds_build(e)
    cu = next((b for b in ds if b["repo"] == repo), None)
    b = {"repo": repo, "so": (cu["so"] if cu else 100) + 1, "sha": cu["sha"] if cu else format(bam(repo + e), "08x")[:8], "rc": cu["rc"] if cu else "", "luc": now(), "tuoi": 0, "ms": 41_000, "ai": ME, "kb": "song", **x}
    with khoa:
        ds[:] = [b, *[y for y in ds if y["repo"] != repo]]
    return b


def bang() -> tuple[dict, dict]:
    o, tt = {}, {}
    for e in envs():
        for b in ds_so(e):
            r = hang(e, b)
            o.setdefault(b["repo"], {})[e] = {k: r[k] for k in ("so", "kq", "sha", "rc", "url", "luc", "ms", "ai", "ai_id")}
            tt.setdefault(b["repo"], {})[e] = r["tt"]
    return o, tt


def cum() -> list[dict]:
    import to_chuc
    return [{"cum": c, "url": to_chuc.cluster_url("jenkins", c), "env": [e for e in envs() if to_chuc.cluster(e) == c], "not_set": False} for c in ("nonprod", "prod")]


@get("/jenkins/hang")
def _hang(q):
    e = mot_env(q1(q, "env", "SIT"))
    if e not in envs():
        return {"loi": f"Environment {e} is not in this project."}
    ds = [hang(e, b) for b in ds_build(e)]
    return {"hang": ds, "env": e, "luc": time.strftime("%H:%M:%S"), "cum": cum(), "thieu": sorted(set(du_an.SERVICES) - {x["repo"] for x in ds})}


@get("/bang")
def _bang(q):
    """Màn Argo đọc bảng này để gắn nhãn «not the latest build»: build khớp tag app đang chạy, chỉ app Healthy mà OutOfSync là có build mới hơn."""
    b = bang()[0]
    for r, by in b.items():
        for e, x in by.items():
            a = next((a for a in ds_app(e) if a["repo"] == r), None)
            if a:
                x["rc"] = a["ban"] if a["health"] == "Healthy" else a["tag"]
    return {"bang": b, "luc": time.strftime("%H:%M:%S"), "cum": cum()}


@get("/jenkins/so-sanh")
def _so_sanh(q):
    b, tt = bang()
    return {"bang": b, "tt": tt, "luc": time.strftime("%H:%M:%S"), "cum": cum()}


DUONG[("GET", "/toi")] = lambda h, q: h._json({"toi": {"nonprod": {"id": ME, "ten": HO[ME]}, "prod": {"id": ME, "ten": HO[ME]}}})


@get("/jenkins/quyen")
def _quyen(q):
    import to_chuc
    if "env" not in q:
        return {"co": True}
    if to_chuc.cluster(q1(q, "env")) != "prod":
        return {"san_sang": None, "ap_dung": False, "co": True}
    return {"san_sang": prod_access.one(str(workspaces.active().get("ma") or ""), "jenkins"), "ap_dung": True, "co": True, "job": {r: {"build": True, "replay": True} for r in repos()},
            "duong": {}, "quyen_luc": int(time.time()), "kiem_quyen": False}


@get("/jenkins/argo")
def _jk_argo(q):
    """Cột Argo: build mẫu ở SIT theo mẫu Lunar; build người dùng vừa chạy xong thì pod cũ thay dần bằng pod mới trong 40 giây."""
    e, app, khong = mot_env(q1(q, "env")), {}, []
    kieu = {x[0]: x[7] for x in SIT} if e == "SIT" and du_an.code() == mam.DA else {}
    by = {b["repo"]: b for b in ds_build(e)} if e in envs() else {}
    for r in q1(q, "repo").split(","):
        b = by.get(r)
        k = kieu.get(r) or "song"
        if not b or k == "khong-app" and b["kb"] != "song":
            khong.append(r)
            continue
        moi, cu = b["rc"] or b["sha"], "3f2e1d0c"
        if b["kb"] == "song":
            het = now() - b["luc"] - sum(GIAY) * 1000
            k = "cho" if het < 8000 else "lan" if het < 30000 else "song"
        ten = lambda n, i, rs=r: f"{rs}-{format(bam(rs + str(n)), 'x')[:4]}-{format(bam(rs + str(i) + str(n)), 'x')[:5]}"  # noqa: E731
        p = lambda n, i, t, tt="Running", ok=True: {"ten": ten(n, i), "tt": tt, "ready": ok, "tag": t}  # noqa: E731
        pods = {"cho": [p(0, 0, cu), p(0, 1, cu)], "lan": [p(0, 0, cu, "Terminating", False), p(1, 0, moi), p(1, 1, moi, "ContainerCreating", False)], "khong-pod": [], "song": [p(1, 0, moi), p(1, 1, moi)]}[k]
        app[r] = {"ten": f"{e.lower()}-{r}", "sync": "Synced" if k == "song" else "OutOfSync" if k == "cho" else "Synced", "health": "Healthy" if k in ("song", "cho") else "Progressing", "tag": moi if k == "song" else cu,
                  "dang": k == "lan", "cay_loi": "", "pods": pods}
    return {"env": e, "app": app, "khong": khong}


VI_SAO = {
    "SonarQube": ("sonar", "SonarQube Quality Gate failed", ["Coverage on new code 61.4% (required ≥ 80%)", "2 new critical code smells in src/session/session.service.ts"],
                  ["[sonar] ANALYSIS SUCCESSFUL, you can find the results at https://sonar.internal/dashboard?id={r}", "[sonar] Waiting for Quality Gate…", "!ERROR: QUALITY GATE STATUS: FAILED — new_coverage 61.4 < 80", "!Quality Gate failed: ERROR",
                   "!ERROR: new_critical_violations 2 > 0", "ERROR: script returned exit code 1", "Finished: FAILURE"]),
    "Helm Deploy": ("helm", "helm upgrade timed out: pods not ready", ["Deployment {r} has 0/2 ready replicas after 300s", "Pod {r}-6c9f7d-x2kq8: ImagePullBackOff on {t}"],
                    ["+ helm upgrade --install {r} charts/{r} -n {n} --set image.tag={t} --wait --timeout 5m", "Release \"{r}\" has been upgraded. Waiting for resources…", "!Error: UPGRADE FAILED: timed out waiting for the condition",
                     "!  Warning  Failed  kubelet  Failed to pull image \"{r}:{t}\": not found", "ERROR: script returned exit code 1", "Finished: FAILURE"]),
    "Unit Test": ("test", "3 unit tests failed", ["SessionController › rejects expired token", "SessionService › closes room after 30 min idle (+1 more)"],
                  ["> jest --ci --coverage", " PASS  src/room/room.service.spec.ts", "! FAIL  src/session/session.controller.spec.ts", "!  ● SessionController › rejects expired token — expected 401, received 200", "Tests: 3 failed, 214 passed, 217 total",
                   "ERROR: script returned exit code 1"]),
}


@get("/jenkins/vi-sao")
def _vi_sao(q):
    x = tim_build(q1(q, "url"))
    if not x:
        return {"loi": "Only builds of the current project can be viewed."}
    e, b = x
    s = BUOC[tinh(b, e)["cur"]]
    loai, cau, gach, dong = VI_SAO.get(s, VI_SAO["Unit Test"])
    dien = lambda c: c.replace("{r}", b["repo"]).replace("{t}", b["rc"] or b["sha"]).replace("{n}", f"{du_an.tag()}-{e.lower()}")  # noqa: E731
    return {"url": q1(q, "url"), "env": e, "repo": b["repo"], "so": b["so"], "kq": "FAILURE", "stage": s, "loai": loai, "nguyen_nhan": dien(cau), "gach": [dien(g) for g in gach],
            "dong": [{"chu": dien(d.lstrip("!") if d[0] == "!" else d), "loi": d[0] == "!"} for d in dong]}


def log_build(e: str, b: dict) -> str:
    x, t, ra = tinh(b, e), 0, [f"Started by user {HO[b['ai']]}", "[Pipeline] Start of Pipeline"]
    for n, s, g in zip(BUOC, x["st"], GIAY):
        if s in ("todo", "na"):
            continue
        t += g
        gio = f"09:{t // 60:02d}:{t % 60:02d}"
        ra += [f"[Pipeline] stage {{ ({n}) }}", {"skip": f"Stage \"{n}\" skipped due to when conditional", "done": f"{gio} {n} finished in {g}s", "wait": f"{gio} Waiting for approval: Deploy {b['repo']} to {e}?", "rej": f"{gio} Rejected",
                                                 "fail": f"{gio} ERROR: {n} failed"}.get(s, f"{gio} {n} running…")]
    if x["tt"] == "failed":
        ra += [d.lstrip("!").replace("{r}", b["repo"]).replace("{t}", b["sha"]).replace("{n}", f"{du_an.tag()}-{e.lower()}") for d in VI_SAO.get(BUOC[x["cur"]], VI_SAO["Unit Test"])[3]]
    if x["tt"] in ("success", "rejected"):
        ra.append("Finished: " + KQ[x["tt"]])
    return "\n".join(ra) + "\n"


@get("/jenkins/log-tu")
def _log_tu(q):
    x = tim_build(q1(q, "url"))
    if not x:
        return {"loi": "Only builds of the current project can be viewed."}
    chu, tu, tt = log_build(*x), max(0, int(q1(q, "tu", "0") or 0)), tinh(x[1], x[0])["tt"]  # trang mở đầu bằng tu=-1
    return {"chu": chu[tu:], "tiep": len(chu), "con": tt in ("running", "waiting"), "kq": KQ[tt]}


def _log(q):
    x = tim_build(q1(q, "url")) or next(((e, b) for p in du_an.all_items() for e, b in [_o_du_an(p["ma"], q1(q, "url")) or (None, None)] if b), None)
    return {"log": log_build(*x)} if x else {"loi": "Only builds of the current project can be viewed."}


def _o_du_an(ma: str, url: str):
    with du_an.scope(ma):
        return tim_build(url)


get("/log")(_log)
get("/cho/log")(_log)


@get("/build")
def _build(q):
    x = tim_build(q1(q, "url"))
    if not x:
        return {"loi": "Only builds of the current project can be viewed.", "url": q1(q, "url")}
    r = hang(*x)
    return {"url": r["url"], "env": x[0], "repo": r["repo"], "so": r["so"], "dang": r["tt"] in ("running", "waiting"), "kq": "" if r["kq"] == "BUILDING" else r["kq"], "stage": [{"ten": s["n"], "tt": s["st"]} for s in r["buoc"]]}


@post("/jenkins/replay/ke-hoach")
def _replay_kh(d):
    return _ke_lai([str(u) for u in d["url"]], "replay")


@post("/jenkins/helm/ke-hoach")
def _helm_kh(d):
    return _ke_lai([str(d["url"])], "helm")


def _ke_lai(urls: list[str], kieu: str) -> dict:
    ds = [tim_build(u) for u in urls]
    if not ds or not all(ds):
        return {"loi": "Only builds of the current project can be replayed."}
    if len({e for e, _ in ds}) != 1:
        return {"loi": "Replay builds of one environment at a time."}
    e, muc = ds[0][0], []
    for u, (_, b) in zip(urls, ds):
        dien = [[" ", "stage('Unit Test') { … }"], [" ", "stage('SonarQube') {"], ["+", "    when { expression { false } }"], [" ", "     steps {"], [" ", f"      sonarScan(projectKey: '{b['repo']}')"]]
        muc.append({"url": u, "repo": b["repo"], "so": b["so"], "tag": b["sha"], "web": du_an.SERVICES.get(b["repo"]) == "experiences", "bo": ["SonarQube"] if kieu == "replay" else BUOC[:NHANH], "tiep": b["so"] + 1, "moi_hon": None,
                    "diff": dien if kieu == "replay" else [], "nap_them": 0, **({"stage": "Helm Deploy"} if kieu == "helm" else {})})
    return {"ma": ke(env=e, kieu=kieu, muc=muc), "env": e, "kieu": kieu, "muc": muc, "co_ma": True}


def _chay_lai(d):
    k = lay_ke(d["ma"])
    if not k:
        return dict(HET_KE)
    ra = []
    for m in k["muc"]:
        x = {"bo_i": (3,), "dau": {"kieu": "replay", "truoc": m["so"]}} if k["kieu"] == "replay" else {"tu": NHANH, "duyet": now(), "dau": {"kieu": "restart", "truoc": m["so"]}}
        b = chen(k["env"], m["repo"], **x)
        activity.log_action("trigger", "ok", env=k["env"], repo=m["repo"], doi_tuong=url_build(k["env"], b), ref=f"#{m['so']}", ghi_chu=f"{'Replay' if k['kieu'] == 'replay' else 'Retrigger Helm'} of #{m['so']}")
        ra.append({"repo": m["repo"], "so": m["so"], "moi": b["so"], "url_moi": url_build(k["env"], b), "tiep": b["so"]})
    return {"env": k["env"], "kieu": k["kieu"], "ket_qua": ra}


post("/jenkins/replay")(_chay_lai)
post("/jenkins/helm")(_chay_lai)


@get("/jenkins/rebuild/tham-so")
def _rb_ts(q):
    x = tim_build(q1(q, "url"))
    return {"params": [f"IMAGE_TAG={x[1]['sha']}"], "khac": [], "giong": True, "env": x[0], "repo": x[1]["repo"]} if x else {"loi": "Only builds of the current project can be rebuilt."}


def _lo(e: str, ds: list[tuple[str, dict]]) -> str:
    """Một lô trigger: các build chạy theo đồng hồ, /viec/<id> đọc lại trạng thái của chúng."""
    ma = secrets.token_urlsafe(8)
    VIEC[ma] = {"du_an": du_an.code(), "env": e, "repo": [r for r, _ in ds], "luc": time.strftime("%Y-%m-%d %H:%M:%S"), "b": [(e, chen(e, r, **x)) for r, x in ds]}
    for _, b in VIEC[ma]["b"]:
        activity.log_action("trigger", "ok", env=e, repo=b["repo"], doi_tuong=url_build(e, b), ref=b["rc"] or b["sha"], gate="passed")
    return ma


@post("/jenkins/rebuild")
def _rebuild(d):
    x = tim_build(str(d["url"]))
    if not x:
        return {"loi": "Only builds of the current project can be rebuilt."}
    e, b = x
    tu_choi = confirm.typed(e, d)
    if tu_choi:
        return tu_choi
    return {"viec": _lo(e, [(b["repo"], {})]), "env": e, "repo": b["repo"], "muc": [{"ten": b["repo"], "params": [f"IMAGE_TAG={b['sha']}"]}]}


@post("/ke-hoach")
def _ke_hoach(d):
    e, muc, log = mot_env(d["env"]), [], ""
    if e not in envs() or not d["repo"]:
        return {"loi": "Select at least one repo."}
    for s in d["repo"]:
        r, _, t = str(s).partition(":")
        if r not in du_an.SERVICES:
            return {"loi": f"Not in the current project: {s}"}
        cu = next((b for b in ds_build(e) if b["repo"] == r), {"rc": "", "sha": ""})
        t = t or cu["rc"] or cu["sha"] or "main"
        muc.append({"ten": r, "params": [f"IMAGE_TAG={t}"] if e != "SIT" else [], "dich": t, "gate": [], "trung": t in (cu["rc"], cu["sha"])})
        log += f"✅ {r} ref={t} → IMAGE_TAG={t} | ok\n"
    return {"ma": ke(env=e, muc=muc), "env": e, "muc": muc, "log": "SIT has no gate: building HEAD main.\n" if e == "SIT" else log, "duyet_tu_dong": e == "PT", "co_ma": True}


@post("/chay")
def _chay(d):
    k = lay_ke(d["ma"])
    if not k:
        return dict(HET_KE)
    ds = []
    for m in k["muc"]:
        t = m["dich"]
        ds.append((m["ten"], {"rc": t, "sha": format(bam(t + m["ten"]), "08x")[:8]} if re.match(r"v\d", t) else {"rc": "", "sha": t if t != "main" else format(bam(m["ten"] + str(now())), "08x")[:8]}))
    return {"viec": _lo(k["env"], ds)}


def xem_viec(v: dict) -> dict:
    tt = [tinh(b, e)["tt"] for e, b in v["b"]]
    trang = "dang_chay" if "running" in tt else "cho_duyet" if "waiting" in tt else "loi" if {"failed", "rejected"} & set(tt) else "xong"
    log = "Rechecking the gate just before POST…\n" + "".join(f"✅ {b['repo']} triggered, build: {url_build(e, b)}\n" for e, b in v["b"])
    log += {"dang_chay": "Watching until done…\n", "cho_duyet": f"Triggered. Jig does not approve {v['env']} builds: approve them in Waiting on me.\n"}.get(trang, "".join(f"{KQ[t]}  {url_build(e, b)}\n" for t, (e, b) in zip(tt, v["b"])))
    return {**{k: v[k] for k in ("du_an", "env", "repo", "luc")}, "trang_thai": trang, "build": [url_build(e, b) for e, b in v["b"]], "log": log}


def _viec(h, q):
    v = VIEC.get(h.route[len("/viec/"):])
    if v:
        return h._json(xem_viec(v))
    m = re.fullmatch(r"mau-(\d)", h.route[len("/viec/"):])
    return h._json({**LICH_SU[int(m[1])], "du_an": du_an.code(), "log": "✅ gate passed\nWatching until done…\nSUCCESS\n"}) if m else h._json({"loi": "Job not found"}, 404)


def _luc(phut: int) -> str:
    return time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(time.time() - phut * 60))


LICH_SU = [{"id": "mau-0", "luc": _luc(130), "env": "SIT", "repo": ["platform-operations", "eaw-conversation"], "trang_thai": "xong", "build": []}, {"id": "mau-1", "luc": _luc(1500), "env": "UAT", "repo": ["classroom-session"], "trang_thai": "xong", "build": []},
           {"id": "mau-2", "luc": _luc(2980), "env": "PT", "repo": ["eaw-payment", "ai-store", "bff-workshop"], "trang_thai": "loi", "build": []}]
DUONG[("GET", "/viec/*")] = _viec


def _lich_su(h, q):
    moi = [{"id": k, **{x: xem_viec(v)[x] for x in ("luc", "env", "repo", "trang_thai", "build")}} for k, v in VIEC.items() if v["du_an"] == du_an.code()]
    return h._send(json.dumps([*moi[::-1], *LICH_SU], ensure_ascii=False).encode())


DUONG[("GET", "/lich-su")] = _lich_su

# ══ GitLab ══
# repo, iid, tiêu đề, nguồn, đích, tác giả, đã duyệt, cần, pipeline, phút, thêm
MR = {mam.DA: [
    ("ai-store", 142, "feat(ai-store): stream token usage to learning-insights", "feature/AIS-311-token-usage", "develop", "congnt", ["thutt"], 2, "success", 18, {"env": ["AI_USAGE_STREAM"], "tep": [("src/usage/usage.stream.ts", 142, 8), ("src/usage/usage.module.ts", 12, 2), ("test/usage.e2e-spec.ts", 88, 0)],
     "mo": "Publishes a TokenUsed event per completion so learning-insights can bill per class. Behind flag AI_USAGE_STREAM."}),
    ("bff-workshop", 388, "fix: log 4xx responses at warn level, not error", "fix/log-level-4xx-20261127", "develop", "thutt", ["congnt", "huypq"], 2, "success", 42, {"mo": "Client errors were flooding the error channel. 4xx now logs at warn, 5xx stays error."}),
    ("classroom-session", 97, "chore: bump @nestjs/* to 10.4.15", "chore/nest-10.4", "develop", "huypq", [], 2, "failed", 75, {"tep": [("package.json", 9, 9), ("package-lock.json", 812, 640)], "mo": "Routine upgrade. Unit tests fail on the session gateway mock — fixing in a follow-up commit."}),
    ("workshop-web", 1204, "feat: drag and drop on the lesson timeline", "feature/WW-88-timeline-dnd", "develop", ME, [], 1, "running", 6, {"mo": "Teachers can reorder blocks by dragging. Keyboard: Space to lift, arrows to move."}),
    ("identity-workspace", 215, "feat(seats): transfer a seat between organizations", "feature/IW-140-seat-transfer", "develop", "congnt", ["huypq"], 2, "success", 190, {"xung_dot": True, "mo": "New POST /seats/:id/transfer. Needs a rebase on develop after the org-seats split."}),
    ("eaw-payment", 66, "fix: idempotency key on webhook retries", "fix/PAY-52-idempotency", "develop", "thutt", [], 2, "success", 25, {"env": ["PAYMENT_WEBHOOK_SECRET"], "thieu": ["UAT", "PREPROD"], "tep": [("src/webhook/webhook.controller.ts", 34, 6), ("src/webhook/idempotency.guard.ts", 58, 0)],
     "mo": "Stops double charges when the gateway retries a webhook."}),
    ("lesson-authoring", 310, "Draft: rich text editor v2", "feature/LA-77-editor-v2", "develop", "huypq", [], 2, "success", 300, {"nhap": True, "mo": "Work in progress."}),
    ("platform-console", 512, "feat: tenant audit log viewer", "feature/PC-31-audit-log", "develop", ME, ["thutt"], 1, "success", 55, {"mo": "Read-only list of tenant actions with filters by actor and date."}),
    ("file-management", 77, "perf: multipart presigned upload for files over 50 MB", "perf/FM-19-multipart", "develop", "congnt", [ME, "thutt"], 2, "success", 130, {"mo": "Uploads big videos in 10 MB parts, resumable."}),
    ("master-workshop-web", 431, "fix: sticky header overlaps content at 1180 px", "fix/MW-210-header", "develop", "thutt", [], 1, "success", 33, {"thread": 2, "mo": "Header height now comes from a CSS variable."}),
    ("eaw-notification", 58, "feat: weekly digest email template", "feature/NT-12-digest", "develop", "huypq", [], 2, "pending", 3, {"mo": "Sends a Monday digest of class activity to teachers."}),
    ("ai-store", 74, "chore: đồng bộ từ Viper b11da3a16a", "sync/viper-b11da3a16a", "main", "congnt", [], 0, "", 720, {}),
    ("bff-master-workshop", 297, "chore(viper-sonar): bỏ chặn quét khi project đang mang version — đưa về \"not provided\" cho mọi service", "chore/viper-sonar-not-provided-20261222", "main", "congnt", [], 0, "", 660, {}),
    ("workshop-web", 1192, "prototype: hai Workshop web thành MỘT file index.html tự chạy (sinh lại trên Linux)", "feat/prototype-1-file-20261211", "main", "huypq", [], 0, "", 4320, {"xung_dot": True}),
    ("organization-seats", 44, "feat: seat pool per organization", "feature/OS-9-seat-pool", "develop", "thutt", [], 1, "success", 1500, {"mo": "Replaces the pooling spike (!41)."}),
], "classforme": [
    ("order-fulfilment", 902, "feat: ClassSee adapter spec 1.2 lower-case webhook", "feature/V26-37-classsee", "main", "congnt", ["thutt"], 2, "success", 12, {"env": ["CLASSSEE_WEBHOOK_TOKEN"], "thieu": ["PROD"], "mo": "Accepts lower-case webhook event names as per ClassSee 1.2."}),
    ("marketplace-web", 455, "fix: timetable print layout", "fix/CFM-301-print", "main", "thutt", ["congnt", ME], 2, "success", 48, {"mo": "A4 landscape now fits a full week."}),
    ("admin-console-web", 88, "feat: bulk import teachers from CSV", "feature/CFM-280-import", "main", "huypq", [], 2, "running", 4, {"mo": "Validates rows before writing; shows a preview."}),
]}
XONG = ["fix: weekly chart timezone", "feat: expose seat usage per tenant", "chore: tidy Helm values", "fix: retry on 502 from the gateway", "feat: export attendance as CSV", "refactor: split session service", "docs: runbook for PT", "fix: null learner name", "test: cover room timeout", "chore: bump node to 20.18"]
GOP_CAU = {"draft_status": "It is a draft.", "conflict": "It has conflicts.", "ci_must_pass": "The pipeline must pass first.", "not_approved": "It still needs approval.", "discussions_not_resolved": "It has unresolved threads.", "not_open": "It is no longer open."}
KHO_MR: dict = {}


def ds_mr() -> list[dict]:
    ma = du_an.code()
    with khoa:
        if ma not in KHO_MR:
            ds = [dict(zip(("repo", "iid", "tieu_de", "nguon", "dich", "ai", "duyet", "can", "pipe", "tuoi"), x[:10]), **x[10], tt="opened") for x in MR.get(ma, [])]
            r = repos()
            for tt, n, buoc in (("merged", 20, 410), ("closed", 8, 2100)):
                for i in range(n):
                    ds.append({"repo": r[(i * 5 + (tt == "closed")) % len(r)], "iid": 240 - i * 7 - (3 if tt == "closed" else 0), "tieu_de": XONG[(i + (tt == "closed") * 3) % len(XONG)] if tt == "merged" else "spike: " + XONG[(i + 4) % len(XONG)].split(": ")[1],
                               "nguon": f"{'fix' if i % 2 else 'feature'}/{tt[:2].upper()}-{90 + i}", "dich": "develop", "ai": list(HO)[i % 4], "duyet": [ME, "congnt"] if tt == "merged" else [], "can": 2, "pipe": "success" if tt == "merged" else "failed",
                               "tuoi": 600 + i * buoc, "tt": tt})
            for i, m in enumerate(ds):
                m.update(pid=100 + i, sha=format(0xABC000 + i, "x").ljust(40, "0"))
            KHO_MR[ma] = ds
        return KHO_MR[ma]


def gop_tt(m: dict) -> str:
    return ("not_open" if m["tt"] != "opened" else "draft_status" if m.get("nhap") else "conflict" if m.get("xung_dot") else "ci_must_pass" if m["pipe"] in ("failed", "running", "pending") else "not_approved" if len(m["duyet"]) < m["can"]
            else "discussions_not_resolved" if m.get("thread") else "mergeable")


def hang_mr(m: dict) -> dict:
    g = du_an.gitlab(m["repo"])
    return {"pid": m["pid"], "repo": m["repo"], "iid": m["iid"], "tieu_de": m["tieu_de"], "url": f"{GITLAB}/{g}/-/merge_requests/{m['iid']}", "sha": m["sha"], "nguon": m["nguon"], "dich": m["dich"], "tac_gia": HO[m["ai"]], "tac_gia_user": m["ai"],
            "luc": iso(m.get("luc") or now() - m["tuoi"] * PHUT), "nhap": bool(m.get("nhap")), "xung_dot": bool(m.get("xung_dot")), "trang_thai": m["tt"], "squash": m["iid"] % 2 == 0, "xoa_nhanh": True, "thread": m.get("thread", 0), "threads": m.get("thread", 0),
            "env": {"bien": m["env"], "thieu": m.get("thieu", []), "xong": False} if m.get("env") else None, "pipeline": m["pipe"], "nguoi_duyet": [HO[x] for x in m["duyet"]], "nguoi_duyet_user": list(m["duyet"]), "can": m["can"], "da_duyet": ME in m["duyet"],
            "duoc": m["ai"] != ME and ME not in m["duyet"] and not m.get("nhap"), "gop": gop_tt(m), "quyen_gop": True, "pipeline_id": m["iid"] * 10}


def tim_mr(pid, iid) -> dict | None:
    return next((m for m in ds_mr() if m["pid"] == int(pid) and m["iid"] == int(iid)), None)


@get("/git/mr/ds")
def _mr_ds(q):
    tt, nhom = q1(q, "state", "opened"), du_an.current().get("gitlab_nhom") or ""
    return {"mr": [hang_mr(m) for m in ds_mr() if m["tt"] == tt], "nhom": nhom, "trang_thai": tt, "toi": {"user": ME, "ten": HO[ME]}, "nhom_url": f"{GITLAB}/groups/{nhom}/-/merge_requests", "loi_repo": {}, "khong_link": [], "day": [], "luc": time.strftime("%H:%M:%S")}


@get("/mr")
def _mr(q):
    return {"mr": [hang_mr(m) for m in ds_mr() if m["tt"] == "opened"], "nhom": du_an.current().get("gitlab_nhom") or ""}


@get("/git/mr/xem")
def _mr_xem(q):
    m = tim_mr(q1(q, "pid", "0"), q1(q, "iid", "0"))
    if not m:
        return {"loi": "This merge request is not in this project."}
    st = {"success": ["ok"] * 4, "failed": ["ok", "err", "", ""], "running": ["ok", "run", "", ""]}.get(m["pipe"], [""] * 4)
    tep = m.get("tep") or [(f"src/{m['repo'].split('-')[-1]}/{m['repo'].split('-')[0]}.service.ts", 48, 12), ("test/app.e2e-spec.ts", 31, 0)]
    return {"mr": hang_mr(m), "mo_ta": m.get("mo", ""), "nguoi_duyet": [{"ten": HO[x], "user": x} for x in m["duyet"]], "tep": [{"duong": a, "them": b, "bot": c} for a, b, c in tep], "tep_cat": False,
            "chang": [{"ten": n, "tt": s, "trang_thai": s, "job": 1} for n, s in zip(("build", "test", "sonar", "image"), st)] if m["pipe"] else [], "pipeline_url": "", "loi_phan": {}}


def gop_mot(pid, iid, sha: str) -> dict:
    m = tim_mr(pid, iid)
    if not m or m["tt"] != "opened":
        return {"loi": "This merge request is no longer open."}
    if m["sha"] != sha:
        return {"loi": "New commits arrived, so nothing was merged. Review it again."}
    if gop_tt(m) != "mergeable":
        return {"loi": "GitLab cannot merge it yet. " + GOP_CAU[gop_tt(m)]}
    m.update(tt="merged", luc=now())
    activity.log_action("merge-mr", "ok", repo=m["repo"], doi_tuong=f"!{m['iid']}", ref=m["sha"][:8], ghi_chu=f"{m['nguon']} -> {m['dich']}")
    return {"ok": True, "ten": f"{m['repo']} !{m['iid']}", "dich": m["dich"]}


def dong_mr(d) -> dict:
    m = tim_mr(d["pid"], d["iid"])
    if not m or m["tt"] != "opened":
        return {"loi": "This merge request is no longer open."}
    m.update(tt="closed", luc=now())
    activity.log_action("close-mr", "ok", repo=m["repo"], doi_tuong=f"!{m['iid']}", ref=m["sha"][:8], ghi_chu=m["nguon"])
    return {"ok": True}


post("/mr/gop")(lambda d: gop_mot(d["pid"], d["iid"], str(d["sha"])))
post("/cho/mr/gop")(lambda d: gop_mot(d["pid"], d["iid"], str(d["sha"])))
post("/git/mr/dong")(dong_mr)
post("/cho/mr/dong")(dong_mr)


@post("/mr/gop-nhieu")
def _gop_nhieu(d):
    ra, hong = [], False
    for x in d["muc"]:
        m = tim_mr(x["pid"], x["iid"])
        r = {"bo": True, "loi": "Not sent, because an earlier merge failed."} if hong else gop_mot(x["pid"], x["iid"], str(x["sha"]))
        hong = hong or not r.get("ok")
        ra.append({**r, "ten": f"{m['repo'] if m else ''} !{x['iid']}", "pid": x["pid"], "iid": x["iid"]})
    return {"kq": ra}


TAG_MOI: dict = {}


@get("/tags")
def _tags(q):
    r = q1(q, "repo")
    if r not in du_an.SERVICES:
        return {"loi": "This repo is not in the current project."}
    i, ds = bam(r) % 5, []
    for n in range(8):
        ds.append({"ten": f"v1.{12 - n // 3}.{(2 - n % 3) + i}" + ("" if n % 2 else "-rc-1"), "sha": format(bam(r + str(n)), "08x")[:8]})
    return {"tag": TAG_MOI.get(r, []) + ds}


@post("/tag/ke-hoach")
def _tag_kh(d):
    ver = str(d.get("phien_ban") or "").strip()
    if ver and not re.fullmatch(r"v\d+\.\d+\.\d+", ver):
        return {"loi": "Version must look like v1.2.3."}
    dong = []
    for x in d["dong"]:
        r, t = str(x["repo"]), tag(bam(str(x["repo"])) % 18, "SIT")
        v = ver or re.sub(r"\d+$", lambda m: str(int(m[0]) + 1), t.split("-")[0])
        dong.append({"repo": r, "ref": str(x.get("ref") or "") or t.split("-")[1], "ten": f"{v}-rc-{len(TAG_MOI.get(r, [])) + 1}", "sha": t.split("-")[1], "id": t.split("-")[1].ljust(40, "0"), "tieu_de": "Release " + r,
                     "canh_bao": ["Not the latest SIT build, the UAT gate may block it"] if bam(r) % 6 == 0 else []})
    return {"ma": ke(env="", dong=dong), "dong": dong}


@post("/tag/chay")
def _tag_chay(d):
    if d["xac_nhan"] != "TAG":
        return {"loi": "Type TAG to confirm.", "giu": True}
    k = lay_ke(d["ma"])
    if not k:
        return {"loi": "List expired or already used. Build it again."}
    for x in k["dong"]:
        TAG_MOI.setdefault(x["repo"], []).insert(0, {"ten": x["ten"], "sha": x["sha"]})
        activity.log_action("tag", "ok", repo=x["repo"], ref=f"{x['ten']} {x['sha']}")
    return {"dong": [{"repo": x["repo"], "ten": x["ten"], "sha": x["sha"], "ok": True, "loi": ""} for x in k["dong"]]}


# ══ Waiting ══
def cho_mot(p: dict) -> dict:
    """Việc đang chờ của một Project: build dừng ở Approval, MR đang mở cần tôi."""
    with du_an.scope(p["ma"]):
        b = []
        for e in envs():
            for x in ds_build(e):
                r = hang(e, x)
                if r["tt"] == "waiting":
                    b.append({"url": r["url"], "id": f"in{r['so']}", "env": e, "repo": r["repo"], "so": r["so"], "ai": r["ai"], "ai_id": r["ai_id"], "cua_toi": r["ai_id"] == ME, "luc": r["luc"], "cho_tu": r["cho_tu"], "tag": r["tag"], "rc_tag": r["rc"],
                              "image_tag": r["sha"], "so_input": 1, "co_tham_so": False, "duoc": True, "cum": "prod" if e == "PROD" else "nonprod", "du_an": p["ma"], "ten": p["ten"], "loai": "build", "quyen": {"submit": True}, "ly_do": {"submit": ""},
                              "stage": [{"ten": s["n"], "tt": s["st"]} for s in r["buoc"] if s["st"] != "na"]})
        mo = [{**hang_mr(m), "du_an": p["ma"], "ten": p["ten"], "loai": "mr"} for m in ds_mr() if m["tt"] == "opened"]
        return {"build": b, "mr": [m for m in mo if m["duoc"]], "mr_da": [m for m in mo if m["da_duyet"]], "nhom": p.get("gitlab_nhom") or ""}


def cho_ws() -> tuple[dict, list, list, list]:
    ws = workspaces.active()
    trong = [p for p in du_an.all_items() if p["ma"] in ws["du_an"]]
    return ws, trong, [cho_mot(p) for p in trong], [x for p in du_an.all_items() if p["ma"] not in ws["du_an"] for k in [cho_mot(p)] for x in k["build"] + k["mr"]]


@get("/cho/doc")
def _cho_doc(q):
    ws, ds, k, ngoai = cho_ws()
    build = sorted((b for x in k for b in x["build"]), key=lambda b: b["cho_tu"])
    mr = sorted((m for x in k for m in x["mr"]), key=lambda m: m["luc"])
    gio = time.strftime("%H:%M:%S")
    return {"ws": {"ma": ws["ma"], "ten": ws["ten"]}, "du_an": [{"ma": p["ma"], "ten": p["ten"]} for p in ds], "dang": du_an.code(), "envs": ["PT", "UAT", "PREPROD", "PROD"], "chua_dat": [], "build": build, "mr": mr, "mr_da": [m for x in k for m in x["mr_da"]],
            "nhom": [x["nhom"] for x in k], "loi": [], "mot_phan": [], "prod": prod_access.one(ws["ma"], "jenkins"), "prod_envs": ["PROD"], "prod_loi": [], "prod_co": {"co": True, "jenkins": True, "argo": True}, "dem": len(build) + len(mr), "luc": gio[:5],
            "doc": [{"jenkins": gio, "gitlab": gio} for _ in ds], "ngoai": {"ds": ngoai, "dem": len(ngoai), "loi": [], "dang_doc": [], "ma_loi": [], "ma_doc": []}}


@get("/cho-toi")
def _cho_toi(q):
    ws, ds, k, ngoai = cho_ws()
    build, mr, gio = [b for x in k for b in x["build"]], [m for x in k for m in x["mr"]], time.strftime("%H:%M")
    return {"build": build, "mr": mr, "loi": [], "mot_phan": [], "dem": len(build) + len(mr), "dang": du_an.code(), "ten_dang": du_an.current().get("ten", ""), "so_du_an": len(ds), "chu_ky": 5, "luc": gio,
            "nguon": [{"nguon": n, "loi": False, "luc": gio} for n in ("Jenkins", "GitLab")], "ws": {"ma": ws["ma"], "ten": ws["ten"]}, "ngoai": {"ds": ngoai, "dem": len(ngoai), "loi": [], "dang_doc": [], "ma_loi": [], "ma_doc": []}}


DUONG[("GET", "/cho/xu-ly")] = lambda h, q: h._json({"xu_ly": {}})


@post("/duyet/nhieu")
def _duyet(d):
    tiep, e = d.get("hanh_dong", "proceed") == "proceed", mot_env(d.get("env"))
    go = confirm.typed(e, d) if e else None
    if go:
        return {**go, "giu": True}
    if not tiep and len(str(d.get("ly_do") or "").strip()) < 3:
        return {"loi": "Write a short reason so the person who started it knows why.", "giu": True}
    ra = []
    for m in d["muc"]:
        x = tim_build(m["url"])
        if not x or tinh(x[1], x[0])["tt"] != "waiting":
            ra.append({"url": m["url"], "id": m["id"], "ten": m["url"], "loi": "This build is no longer waiting for approval."})
            continue
        env, b = x
        if tiep:
            b.update(kb="song", luc=now() - sum(GIAY[:AP]) * 1000, duyet=now())
        else:
            b.update(kb="rej", luc=now() - 60_000, ai_tu_choi=HO[ME])
        activity.log_action("approve" if tiep else "reject", "ok", env=env, repo=b["repo"], doi_tuong=m["url"], ref=b["rc"] or b["sha"], ghi_chu=str(d.get("ly_do") or ""))
        ra.append({"url": m["url"], "id": m["id"], "ten": f"{b['repo']} #{b['so']}", "ok": True})
    return {"kq": ra}


# ══ Argo CD ══
APPS: dict = {}
XOA: dict = {}
ARGO = "https://argocd.corp.example"
# health, sync ép theo env (SIT đúng số đếm của mẫu Lunar: 12 Healthy, 2 Progressing, 1 Degraded, 3 OutOfSync, 1 Missing)
EP = {"SIT": {"eaw-payment": ("Degraded", "Synced"), "file-management": ("Progressing", "Synced"), "identity-workspace": ("Progressing", "OutOfSync"), "learning-insights": ("Healthy", "OutOfSync"), "organization-seats": ("Suspended", "Synced"),
              "platform-console": ("Missing", "OutOfSync"), "workshop-web": ("Unknown", "Unknown")},
      "PT": {"eaw-conversation": ("Healthy", "OutOfSync")}, "UAT": {"lesson-authoring": ("Degraded", "Synced"), "organization-seats": ("Missing", "OutOfSync")}, "PREPROD": {"ai-store": ("Healthy", "OutOfSync")}, "PROD": {}}


def b36(n: int, dai: int) -> str:
    s = ""
    while len(s) < dai:
        n, r = divmod(n, 36) if n else (bam(s + "x"), 7)
        s += "0123456789abcdefghijklmnopqrstuvwxyz"[r]
    return s


def ds_app(e: str) -> list[dict]:
    k = (du_an.code(), e)
    with khoa:
        if k not in APPS:
            ds = []
            for i, r in enumerate(repos()):
                h, s = EP.get(e, {}).get(r, ("Healthy", "Synced")) if du_an.code() == mam.DA else (("Healthy", "OutOfSync") if i == 3 else ("Healthy", "Synced"))
                web = du_an.SERVICES[r] == "experiences"
                n = 0 if h in ("Missing", "Suspended") else 3 if r.startswith("bff") or r == "identity-workspace" else 1 if web or r == "file-management" else 2
                rs, t = f"{r}-{b36(bam(r + e + 'rs'), 9)}", tag(i, e)
                pods = []
                for j in range(n):
                    crash, len_ = h == "Degraded" and j == 0, h == "Progressing" and j == n - 1
                    pods.append({"ten": f"{rs}-{b36(bam(r + e + str(j)), 5)}", "tt": "CrashLoopBackOff" if crash else "ContainerCreating" if len_ else "Running", "ready": not crash and not len_, "khoi_dong": 14 if crash else int(bam(r + str(j)) % 5 == 0),
                                 "tuoi": 0.4 if len_ else 60 * (2 + bam(r + e) % 70), "rs": rs})
                ds.append({"ten": f"{e.lower()}-{r}" if du_an.code() != mam.DA else r, "repo": r, "nhom": du_an.SERVICES[r], "ns": f"{du_an.tag()}-{e.lower()}", "tag": t, "ban": re.sub(r"\.(\d+)-", lambda m: f".{int(m[1]) + 1}-", t) if s == "OutOfSync" else t,
                           "health": h, "sync": s, "tuoi": 5 + bam(r + e + "sync") % 4000, "ai": list(HO)[bam(r + e) % 4], "rs": rs, "secret": f"{r}-env", "es": f"{r}-external-secret", "aws": f"{du_an.tag()}/{e.lower()}/{r}", "pods": pods, "port": 80 if web else 3000, "web": web})
            APPS[k] = ds
        return APPS[k]


def tim_app(ten: str) -> tuple[str, dict] | None:
    """App theo tên. Tên app của EduAI trùng giữa các env (như mẫu): lấy env của bảng đọc gần nhất."""
    for e in [ENV_XEM.get(du_an.code(), "SIT"), *envs()]:
        a = next((x for x in ds_app(e) if x["ten"] == ten), None) if e in envs() else None
        if a:
            return e, a
    return None


ENV_XEM: dict = {}
KHONG_APP = {"loi": "khong-app", "cau": "This app is not in the Argo list of this project. Refresh the list."}


def song_app(a: dict) -> dict:
    """Sync vừa bấm: 6 giây là xong."""
    if a.get("sync_luc") and time.time() - a["sync_luc"] > 6 and a.get("dang"):
        a.update(dang=False, sync="Synced", health="Healthy", tag=a["ban"], tuoi=0, luc=now(), ai=ME)
        if not a["pods"]:
            a["pods"] = [{"ten": f"{a['rs']}-{b36(bam(a['repo'] + str(now())), 5)}", "tt": "Running", "ready": True, "khoi_dong": 0, "luc": now(), "tuoi": 0, "rs": a["rs"]}]
        for p in a["pods"]:
            p.update(tt="Running", ready=True)
    return a


def hang_app(a: dict) -> dict:
    song_app(a)
    luc = lambda x: iso(x.get("luc") or now() - int(x["tuoi"] * PHUT))  # noqa: E731
    return {**{k: a[k] for k in ("ten", "repo", "nhom", "ns", "tag", "ban", "health", "sync", "ai", "rs", "secret", "es")}, "deploy": a["repo"], "luc": luc(a), "so_secret": 1, "chu": "", "dang": bool(a.get("dang")), "cay_loi": "", "es_ns": a["ns"],
            "es_nhom": "external-secrets.io", "es_ban": "v1beta1", "du_an_argo": du_an.tag(), "pods": [{"ten": p["ten"], "tt": p["tt"], "ready": p["ready"], "khoi_dong": p["khoi_dong"], "luc": luc(p), "rs": p["rs"]} for p in a["pods"]]}


@get("/argo/bang")
def _argo_bang(q):
    import to_chuc
    e, repo, ten = mot_env(q1(q, "env")), q1(q, "repo"), q1(q, "app")
    if e not in envs():
        return {"loi": "env", "cau": "This environment is not in this project.", "env": e}
    if not repo:
        ENV_XEM[du_an.code()] = e
    c = to_chuc.cluster(e)
    ds = [hang_app(a) for a in ds_app(e) if (not repo or a["repo"] == repo) and (not ten or a["ten"] == ten)]
    return {"env": e, "cum": c, "url": to_chuc.cluster_url("argo", c), "not_set": False, "token": {"cum": c, "co": True, "con_phut": 6 * 1440, "not_set": False}, "apps": ds, "trung": {}, "khong": [mam.CU] if mam.CU in du_an.SERVICES and not repo else [],
            "luc": time.strftime("%H:%M"), "tag": du_an.tag(), **({"src": prod_access.one(str(workspaces.active().get("ma") or ""), "argo")} if c == "prod" else {})}


@get("/argo/app")
def _argo_app(q):
    b: dict = {}
    for e in envs():
        for a in ds_app(e):
            song_app(a)
            b.setdefault(a["repo"], {})[e] = [{k: a[k] for k in ("ten", "health", "sync", "tag", "ban")} | {"chu": ""}]
    return {"bang": b, "khong_doc": [], "ly_do": {}, "luc": time.strftime("%H:%M:%S"), "url": ARGO, "tag": du_an.tag()}


@get("/argo/quyen")
def _argo_quyen(q):
    import to_chuc
    e = mot_env(q1(q, "env"))
    if to_chuc.cluster(e) != "prod":
        return {"env": e, "cum": "nonprod", "src": None, "quyen": {}}
    return {"env": e, "cum": "prod", "src": prod_access.one(str(workspaces.active().get("ma") or ""), "argo"), "quyen": {a["ten"]: {"sync": True, "delete": True} for a in ds_app(e)}, "ly_do": ""}


@get("/argo/tim")
def _argo_tim(q):
    import to_chuc
    e, s = mot_env(q1(q, "env")), q1(q, "q").lower()
    head = {"env": e, "cum": to_chuc.cluster(e), "url": ARGO, "not_set": False, "token": {"co": True, "con_phut": 8640}, "q": s}
    ngoai = ["cfm-booking", "cfm-notification", "cfm-payment", "cfm-scheduler", "grafana-agent", "otel-collector"]
    return {**head, "apps": [{"ten": f"{e.lower()}-{x}", "ns": f"cfm-{e.lower()}", "du_an_argo": "classforme", "sync": "Synced", "health": "Healthy", "ban": "v2.1.0", "chu": "", "anh": [f"registry.example/{x}:v2.1.0"], "goi_y": "", "vao_bang": False, "khop": "ten"}
                             for x in ngoai if len(s) > 2 and s in x], "con": False, "con_cum": False, "luc": time.strftime("%H:%M")}


def app_hay_loi(f):
    def lam(q):
        x = tim_app(q1(q, "app"))
        return f(q, *x) if x else dict(KHONG_APP)
    return lam


@get("/argo/vi-sao")
@app_hay_loi
def _argo_vi_sao(q, e, a):
    if q1(q, "phan") == "aws":
        return {"ten": a["ten"], "env": e, "aws": a["aws"]}
    r, t = hang_app(a), lambda p: iso(now() - int(p * PHUT))
    crash = next((p for p in r["pods"] if p["tt"] == "CrashLoopBackOff"), None)
    canh = [{"ly_do": "BackOff", "chu": f"Back-off restarting failed container {a['repo']} in pod {crash['ten']}", "so": 14, "luc": t(2)}, {"ly_do": "Unhealthy", "chu": "Readiness probe failed: HTTP probe failed with statuscode: 503", "so": 6, "luc": t(6)},
            {"ly_do": "Pulled", "chu": f"Container image \"registry.example/{a['repo']}:{a['tag']}\" already present on machine", "so": 1, "luc": t(41)}] if crash else \
        [{"ly_do": "Missing", "chu": f"Deployment {a['repo']} does not exist in {a['ns']}", "so": 1, "luc": t(12)}] if a["health"] == "Missing" else []
    return {"ten": a["ten"], "env": e, "health": a["health"], "sync": a["sync"], "ban": a["ban"], "url": ARGO, "chu": "", "op": op_app(a), "hong": [{"kind": "Pod", "ten": p["ten"], "health": "Degraded" if crash else "Progressing", "chu": p["tt"]} for p in r["pods"] if not p["ready"]],
            "loi_hong": "", "canh": canh, "loi_canh": "", "lech": [{"kind": "Deployment", "ten": a["repo"], "ns": a["ns"]}] if a["sync"] == "OutOfSync" else [],
            "pods": [{"ten": p["ten"], "ns": a["ns"], "health": "Healthy" if p["ready"] else "Degraded", "luc": p["luc"], "chu": "" if p["tt"] == "Running" else p["tt"], "khoi_dong": p["khoi_dong"], "containers": [a["repo"], "istio-proxy"], "hong": not p["ready"]} for p in r["pods"]],
            "loi_pods": "", "secrets": [{"ten": a["secret"], "ns": a["ns"], "es": a["es"], "aws": a["aws"]}], "quyen_xoa": True, "quyen_xoa_cau": "", "day_luc": None}


def op_app(a: dict) -> dict:
    xong = a.get("luc") or now() - a["tuoi"] * PHUT
    if a.get("dang"):
        return {"pha": "Running", "bat_dau": iso(int(a["sync_luc"] * 1000)), "xong": "", "ai": ME, "ban": a["ban"], "chu": "", "hong": []}
    return {"pha": "Succeeded", "bat_dau": iso(int(a["sync_luc"] * 1000)) if a.get("sync_luc") else iso(xong - 9000), "xong": iso(xong), "ai": a["ai"], "ban": a["tag"], "chu": "successfully synced (all tasks run)", "hong": []}


@get("/argo/links")
@app_hay_loi
def _argo_links(q, e, a):
    host = f"{'' if e == 'PROD' else e.lower() + '.'}eduai.example"
    r = [{"ten": a["repo"], "host": host if a["web"] else f"api.{host}", "path": "/" if a["web"] else f"/{a['repo']}/", "url": f"https://{host}/" if a["web"] else f"https://api.{host}/{a['repo']}/"}]
    return {"env": e, "app": a["ten"], "svc": [{"ten": a["repo"], "ns": a["ns"], "kieu": "ClusterIP", "port": a["port"], "url": f"http://{a['repo']}.{a['ns']}.svc.cluster.local:{a['port']}"}], "route": [] if a["repo"] in ("eaw-notification", "platform-operations") else r}


@get("/argo/commit")
def _argo_commit(q):
    ra = {}
    for c in q.get("c", []):
        r, _, t = c.partition("=")
        ra[f"{r}|{t}"] = {"id": (t.split("-")[-1] + "000")[:8], "tieu_de": f"Release {t}", "tac_gia": list(HO)[bam(c) % 4]}
    return {"commit": ra}


DUONG[("GET", "/argo/ban")] = lambda h, q: h._json({"chu": f"Release {q1(q, 'rev')}", "ai": ME, "luc": iso(now() - 3 * 3600_000)})


@get("/argo/log/c")
@app_hay_loi
def _argo_log_c(q, e, a):
    return {"ns": a["ns"], "containers": [a["repo"], "istio-proxy"]} if any(p["ten"] == q1(q, "pod") for p in a["pods"]) else {"loi": "khong-pod", "cau": "This pod is no longer in this app. Refresh Why?."}


def dong_log(a: dict, r: random.Random) -> str:
    d, db = a["repo"].split("-")[-1], a["repo"].replace("-", "_")
    if a["health"] == "Degraded" and r.random() < 0.22:
        return "[Database] Error: connect ECONNREFUSED 10.20.4.18:5432"
    return r.choice([f"[HttpRequest] GET /api/v1/{d}/{r.randrange(100, 999)} 200 {r.randrange(3, 63)}ms", f"[HttpRequest] POST /api/v1/{d} 201 {r.randrange(20, 140)}ms", f"[Prisma] query took {r.randrange(1, 31)}ms SELECT \"id\",\"status\" FROM \"{db}\" WHERE …",
                     f"[Health] liveness ok · heap {r.randrange(80, 140)}MB", f"[Cache] redis latency {r.randrange(180, 480)}ms over 150ms budget" if r.random() < 0.4 else f"[HttpRequest] GET /api/v1/{d} 200 {r.randrange(3, 63)}ms",
                     f"[Auth] token verified sub=user_{r.randrange(9000)} password=[hidden by Jig]"])


def log_dau(a: dict, r: random.Random, n: int = 124) -> list[tuple[str, int]]:
    dau = [f"Starting {a['repo']}@{a['tag']} (node 20.18.1, NODE_ENV={a['ns'].split('-')[-1]})", f"[Config] loaded 23 keys from Secret {a['secret']}, DATABASE_URL=[hidden by Jig]", "[NestFactory] Nest application successfully started", f"Listening on :{a['port']}"]
    return [(d, 175_000 - i * 40) for i, d in enumerate(dau)] + [(dong_log(a, r), (n - i) * 1350) for i in range(n)]


@get("/argo/log")
@app_hay_loi
def _argo_log(q, e, a):
    ds = log_dau(a, random.Random(bam(q1(q, "pod"))))
    if q1(q, "prev") == "1":
        ds = ds[:40] + [(f"Error: connect ECONNREFUSED 10.20.4.18:5432 — database {a['repo'].replace('-', '_')} refused the connection", 0)]
    return {"dong": [d for d, _ in ds], "gio": [iso(now() - t) for _, t in ds], "tong": len(ds), "cat": False, "pod": q1(q, "pod"), "c": q1(q, "c"), "prev": q1(q, "prev") == "1", "full": q1(q, "full") == "1"}


def _argo_song(h, q):
    """Live tail: NDJSON giữ mở, 1 đến 3 dòng mỗi 0,9 giây, tối đa 10 phút."""
    x = tim_app(q1(q, "app"))
    if not x:
        return h._json(KHONG_APP)
    a, r = x[1], random.Random(bam(q1(q, "pod")))
    h.send_response(200)
    for k, v in (("Content-Type", "application/x-ndjson; charset=utf-8"), ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff"), ("Connection", "close")):
        h.send_header(k, v)
    h.end_headers()
    h.close_connection = True
    gui = lambda ds: (h.wfile.write("".join(json.dumps({"l": d, "t": iso(now() - t)}, ensure_ascii=False) + "\n" for d, t in ds).encode()), h.wfile.flush())  # noqa: E731
    try:
        gui(log_dau(a, r))
        for _ in range(660):
            time.sleep(0.9)
            gui([(dong_log(a, r), 0) for _ in range(r.randrange(1, 4))])
    except OSError:
        pass


DUONG[("GET", "/argo/log/song")] = _argo_song


@post("/argo/sync/mo")
def _sync_mo(d):
    x = tim_app(str(d["app"]))
    if not x:
        return {"loi": KHONG_APP["cau"]}
    e, a = x
    r = hang_app(a)
    return {"ten": a["ten"], "health": r["health"], "sync": r["sync"], "ban": a["ban"], "dang": r["dang"], "tu_dong": False, "lech": [{"kind": "Deployment", "ten": a["repo"], "ns": a["ns"], "tt": "OutOfSync"}] if r["sync"] != "Synced" else [], "op": op_app(a),
            "ma": ke(env=e, go=e, app=a["ten"]), "env": e, "go": e, "cum": "prod" if e == "PROD" else "nonprod", "repo": a["repo"], "co_ma": True, "url": ARGO, "han": 600}


@post("/argo/sync")
def _sync(d):
    k = lay_ke(d["ma"])
    if not k:
        return {"loi": "This sync box has expired. Open Sync again."}
    a = next(x for x in ds_app(k["env"]) if x["ten"] == k["app"])
    a.update(dang=True, sync_luc=time.time())
    activity.log_action("argo-sync", "ok", env=k["env"], repo=a["repo"], doi_tuong=a["ten"], ref=a["ban"])
    return {"ok": True, "app": a["ten"], "env": k["env"]}


@get("/argo/sync")
@app_hay_loi
def _sync_xem(q, e, a):
    r = hang_app(a)
    return {"ten": a["ten"], "health": r["health"], "sync": r["sync"], "ban": a["ban"], "dang": r["dang"], "tu_dong": False, "lech": [], "op": op_app(a)}


@post("/argo/lam-moi")
def _lam_moi(d):
    x = tim_app(str(d["app"]))
    time.sleep(0.5)
    return {"ok": True, "app": x[1]["ten"], "env": x[0], "health": x[1]["health"], "sync": x[1]["sync"]} if x else dict(KHONG_APP)


@post("/argo/xoa/mo")
def _xoa_mo(d):
    x, viec = tim_app(str(d["app"])), str(d["viec"])
    if not x:
        return dict(KHONG_APP)
    e, a = x
    ds = [p["ten"] for p in a["pods"]]
    pod = str(d.get("pod") or "")
    if viec == "pod" and pod not in ds:
        return {"loi": "khong-pod", "cau": "This pod is no longer in this app. Refresh the list."}
    if viec in ("rs", "restart") and not ds:
        return {"loi": "khong-rs", "cau": "This app has no running pods."}
    pods = [pod] if viec == "pod" else [] if viec in ("secret", "rs") else ds
    canh = {"nap": ["Pods get the values that are on AWS now."], "secret": ["Pods keep the old values until they restart."], "pod": ["Kubernetes makes a new pod in its place."], "restart": ["Kubernetes makes a new pod for each pod Jig deletes."],
            "rs": ["The service is unavailable until the new pods are Ready (usually 20–60 s)."]}.get(viec, [])
    return {"ma": ke(env=e, go=e, app=a["ten"], viec=viec, pods=pods, tat=ds), "env": e, "go": e, "cum": "prod" if e == "PROD" else "nonprod", "app": a["ten"], "repo": a["repo"], "viec": viec,
            "secret": {"ten": a["secret"], "ns": a["ns"], "es": a["es"], "aws": a["aws"]} if viec in ("nap", "secret") else None, "pods": pods, "rs": a["rs"] if viec == "rs" else "", "so_pod": len(ds), "canh": [*canh, "Jig cannot undo this."], "co_ma": True, "day_luc": None, "han": 600}


@post("/argo/xoa")
def _xoa(d):
    k = lay_ke(d["ma"])
    if not k:
        return {"loi": "het", "cau": "This box has expired. Open it again."}
    a = next(x for x in ds_app(k["env"]) if x["ten"] == k["app"])
    b = [f"Delete Secret {a['secret']}", f"Secret {a['secret']} is back"] if k["viec"] in ("nap", "secret") else []
    for p in k["pods"]:
        b += [f"Delete pod {p}", "New pod is Ready"]
    if k["viec"] == "rs":
        b = ["Delete ReplicaSet", "New ReplicaSet created", *[f"Pod {i + 1}/{len(k['tat'])} Ready" for i in range(len(k["tat"]))]]
    ma = secrets.token_hex(8)
    XOA[ma] = {"env": k["env"], "app": a, "buoc": b, "luc": time.time(), "thay": k["pods"] or (k["tat"] if k["viec"] == "rs" else []), "xong": False}
    activity.log_action({"nap": "argo-reload-secret", "secret": "argo-reload-secret", "pod": "argo-delete-pod"}.get(k["viec"], "argo-restart"), "ok", env=k["env"], repo=a["repo"], doi_tuong=a["ten"])
    return {"ok": True, "id": ma}


@get("/argo/xoa/tien-do")
def _xoa_td(q):
    j = XOA.get(q1(q, "id"))
    if not j:
        return {"loi": "khong-viec", "cau": "Jig no longer has this job."}
    t, moi = time.time() - j["luc"], 1.6  # giây mỗi bước
    i, a = int(t / moi), j["app"]
    if i >= len(j["buoc"]) and not j["xong"]:
        j["xong"] = True
        for p in a["pods"]:
            if p["ten"] in j["thay"]:
                p.update(ten=p["ten"].rsplit("-", 1)[0] + "-" + b36(bam(p["ten"] + str(now())), 5), tt="Running", ready=True, khoi_dong=0, luc=now())
        if j["thay"] and all(p["ready"] for p in a["pods"]) and a["health"] in ("Degraded", "Progressing"):
            a["health"] = "Healthy"
    return {"app": {"health": a["health"] if j["xong"] else "Progressing", "sync": a["sync"]}, "xong": j["xong"], "ket_qua": "ok" if j["xong"] else "", "cau": "", "nguyen_nhan": None,
            "buoc": [{"ten": b, "tt": "xong" if n < i else "dang" if n == i else "cho", "giay": moi if n < i else None, "chu": ""} for n, b in enumerate(j["buoc"])]}


def gan() -> None:
    for k in ("bff-workshop", "eaw-payment"):  # tên repo dùng trong mẫu phải còn trong Project
        assert k in mam.API

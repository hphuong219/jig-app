"""secret_gia.py — màn Secrets: mã thật của cầu trên tệp giả ở thư mục tạm; chỉ thay các hàm lá gọi AWS (nguon/aws) và phép so với mã nguồn."""
from __future__ import annotations

import json
import threading
import time
from pathlib import Path

import mam
from mam import bam

DUONG: dict = {}
AWS: dict = {}  # «AWS» trong bộ nhớ: tên secret → {env, svc, value, doi (epoch)}
DANG = threading.Lock()


def kho() -> dict:
    """SM giả: mỗi env mọi service của EduAI, và một nhóm của CFM để đếm «hidden»."""
    with DANG:
        if not AWS:
            for e in (*mam.ENVS, "PROD"):
                for s in mam.API:
                    AWS[mam.ten_secret(e, s)] = {"env": e, "svc": s, "value": mam.secret(e, s), "doi": time.time() - ((bam(e + s) % 40) * 37 + 20) * 60}
                for s in ("notification", "order-fulfilment", "identity-account"):
                    AWS[f"classforme/{e.lower()}/{s}"] = {"env": e, "svc": s, "value": mam.secret(e, s), "doi": time.time() - 86400}
        return AWS


def list_secrets(profile, region, project, envs, services, by_repo=False):
    time.sleep(0.25)
    e2 = {e.upper() for e in envs}
    own = [{"name": n, "env": x["env"], "svc": x["svc"], "arn": f"arn:aws:secretsmanager:ap-southeast-1:000000000000:secret:{n}-mock", "changed": x["doi"], "keys": sorted(x["value"]), "doc": True}
           for n, x in sorted(kho().items()) if x["env"] in e2 and n.startswith(project + "/")]
    return {"own": own, "hidden": sum(1 for n, x in kho().items() if x["env"] in e2 and not n.startswith(project + "/"))}


def get_values(profile, region, names, out):
    time.sleep(0.6)
    Path(out).write_text(json.dumps([{"secret_key": n, "secret_value": kho()[n]["value"]} for n in names if n in kho()]), encoding="utf-8")
    return 0, "", []


def plan_upload(profile, file, keys, skill):
    """Dry-run Push: so tệp với kho giả, ghi plans/upload_plan.json đúng khuôn skill (detail «+thêm -bớt ~đổi»)."""
    from cau import config
    time.sleep(0.4)
    muc = []
    for x in json.loads(Path(file).read_text(encoding="utf-8")):
        n, v = x["secret_key"], x.get("secret_value")
        if keys and n not in keys or n not in kho() or not isinstance(v, dict):
            continue
        cu = kho()[n]["value"]
        d = {"+": sorted(set(v) - set(cu)), "-": sorted(set(cu) - set(v)), "~": sorted(k for k in v if k in cu and v[k] != cu[k])}
        chu = " ".join(s + ",".join(f) for s, f in d.items() if f)
        muc.append({"secret_key": n, "status": "UPDATE" if chu else "SAME", "detail": chu})
    (config.ROOT / "plans").mkdir(exist_ok=True)
    (config.ROOT / "plans/upload_plan.json").write_text(json.dumps({"file": file, "profile": profile, "account": "000000000000", "items": muc}), encoding="utf-8")
    return 0, "mock dry run\n"


def run_sm(*a, **k):
    """Chỉ `upload --execute --plan <tệp>`: ghi value của tệp trên máy vào kho giả."""
    if a[:2] != ("upload", "--execute"):
        return 1, "Mock server: this action is not simulated\n"
    plan = json.loads(Path(a[a.index("--plan") + 1]).read_text(encoding="utf-8"))
    tep = {x["secret_key"]: x["secret_value"] for x in json.loads(Path(plan["file"]).read_text(encoding="utf-8"))}
    ok = [i["secret_key"] for i in plan["items"] if i["status"] == "UPDATE"]
    for n in ok:
        kho()[n].update(value=dict(tep[n]), doi=time.time())
    return 0, "".join(f"[OK] {n}\n" for n in ok)


def so_ma(env: str, che_do: str) -> dict:
    """Kết quả Compare with code giả cho một env: nhóm phát hiện theo hàm băm tên, thêm field thiếu thật trong tệp trên máy."""
    import du_an
    from man.secret.cau import sm

    p = sm.env_new_file(env)
    tep = {sm.aws.key_of(x["secret_key"]): x["secret_value"] for x in json.loads(p.read_text(encoding="utf-8"))} if p else {}
    nguon, dich, vang = {}, {}, []
    for s in [r for r in du_an.USED if r in mam.API]:
        sha = f"{bam(s) & 0xFFFFFFF:07x}0"
        nguon[s] = {"ref": che_do == "main" and "main" or sha, "sha": sha, "luc": "2026-12-2%d" % (bam(s) % 3)}
        if s not in tep:
            vang.append(s)
            continue
        h, x = bam(s + env) % 13, {"du": sorted(tep[s])[:4], "mac_dinh": ["HTTP_TIMEOUT_MS = 3000"]}
        bien = [k for i, k in enumerate(mam.KEYS) if bam(s + str(i)) % 5 == 0][:3] or ["SENTRY_DSN"]
        thieu = [k for k in bien if not str(tep[s].get(k) or "").strip()]
        if h in (5, 6):
            x["bat_buoc_thieu"] = thieu or bien
        elif h == 7:
            x["khong_mac_dinh"] = thieu or ["OTEL_ENDPOINT"]
        elif h == 8 and env != "sit":
            x["nham_moi_truong"] = ["CORS_ORIGINS"]
        elif h == 9:
            x["bi_mat_rong"] = ["SMTP_PASSWORD"]
        x["so_env"] = len(tep[s])
        x["so_ma"] = x["so_env"] + len(x.get("bat_buoc_thieu") or []) + len(x["mac_dinh"])
        dich[s] = x
    return {"env": env, "tep": p.name if p else "", "luc": time.strftime("%Y-%m-%d %H:%M"), "che_do": che_do, "nguon": nguon, "dich": dich, "vang_key": vang, "kiem_cheo": [], "khong_co_ma": []}


def ghi_so(env: str, che_do: str) -> None:
    from man.secret.cau import sm
    sm.compare_dir().mkdir(parents=True, exist_ok=True)
    sm.compare_path(env, che_do).write_text(json.dumps(so_ma(env, che_do), ensure_ascii=False), encoding="utf-8")


def _so_nen(env: str, che_do: str) -> None:
    import du_an
    from man.secret.cau import sm
    try:
        for buoc in ("Reading builds from Jenkins", "Pulling code", "Comparing env vars"):
            sm.compare_running.update(env=env, che_do=che_do, buoc=buoc, du_an=du_an.code())
            time.sleep(0.7)
        ghi_so(env, che_do)
    finally:
        sm.compare_running.clear()
        sm.compare_lock.release()


def dang_nhap(aws, args, profile="") -> None:
    """Sign in của SSO: open → wait (hiện mã) → xong sau vài giây, ghi cache giả của phiên."""
    from nguon.aws import sso
    try:
        time.sleep(1.2)
        sso.login.update(pha="wait", ma="WXKD-PLQM")
        for _ in range(40):
            time.sleep(0.1)
            if sso.login.get("pha") != "wait":
                return
        mam.cache_sso(sso.login.get("session") or "aeh")
        sso.forget()
        sso.login.update(pha="xong", ma="")
    finally:
        sso._lock.release()


def huy_dang_nhap() -> dict:
    from nguon.aws import sso
    sso.login.update(pha="huy", ma="")
    return {"ok": True}


def ke_hoach(routes) -> None:
    from man.secret.cau import sm
    routes.PLANS["/sm/day"] = lambda: sm.push_plans
    routes.PLAN_ENV["/sm/day"] = lambda: sm.push_plans


def gan() -> None:
    import du_an
    from man.secret.cau import sm, tep_tay
    from nguon.aws import client, sm_ds, sso

    client.SM_PY = sm.aws.SM_PY = __file__  # chỉ để «có skill»; run_sm đã thay
    client.run_sm = run_sm
    sm_ds.list_secrets, sm_ds.get_values, sm_ds.plan_upload = list_secrets, get_values, plan_upload
    sm_ds.probe = lambda items, envs: {"env": {e: [] for e in envs}, "sts": []}
    sm_ds.permissions = lambda pid, region, arns, role="": {a: {"ghi": True, "ly_do": ""} for a in arns}
    sm_ds.peek = lambda pid, role, arns: {a: {"ghi": True, "ly_do": ""} for a in arns}
    sso.sts = lambda profile, fresh=False: {"rc": 0, "arn": f"arn:aws:sts::000000000000:assumed-role/AWSReservedSSO_DevOpsEngineer_mock/{mam.ME}", "account": "000000000000", "luc": time.time()}
    sso.sts_peek = lambda profile: sso.sts(profile)
    sso._version = lambda aws: (2, 15)  # CLI cũ: màn hiện mã thiết bị
    sso._run, sso.cancel = dang_nhap, huy_dang_nhap

    def start_compare(env, che_do, file=None):
        if env not in sm.config.SM_ENV or che_do not in sm.COMPARE_MODES:
            return {"loi": "Invalid comparison request."}
        if not sm.env_new_file(env):
            return {"loi": f"No secret file for {env} yet."}
        if not sm.compare_lock.acquire(blocking=False):
            return {"loi": "Already comparing. Wait for it to finish."}
        sm.owner.spawn(_so_nen, env, che_do)
        return {"ok": True}
    sm.start_compare = start_compare
    sm.export_later = lambda: None
    with du_an.scope(mam.DA):
        for e in ("sit", "pt", "uat", "prod"):
            if sm.env_new_file(e):
                tep_tay.mine(sm.env_new_file(e).parent, e)  # tệp gieo không phải bản sửa tay
                if not sm.compare_path(e, "build").is_file():
                    ghi_so(e, "build")

    def vi_tri(h, q):
        e, s = q.get("env", [""])[0], q.get("service", [""])[0]
        k = sm.fill_compare(e) or {}
        x, sha = (k.get("dich") or {}).get(s) or {}, ((k.get("nguon") or {}).get(s) or {}).get("sha", "")
        ten = {str(v).split(" ")[0] for g, ds in x.items() if g != "du" for v in ds}
        return h._json({"vi_tri": {b: [{"tep": "src/config/env.ts", "dong": bam(b) % 90 + 10, "url": ""}] for b in ten}, "sha": sha})
    DUONG[("GET", "/sm/vi-tri")] = vi_tri
    DUONG[("POST", "/sm/finder")] = lambda h, d: h._json({"loi": "Finder is only on a Mac. Mock server: this action is not simulated"})

#!/usr/bin/env python3
"""sm_quyen_song_song.py — AC-700 (FR-316, E-S8): push_plan PROD kiểm quyền ghi song song với dry-run; sm_ds.permissions một lượt mỗi (profile, role).

Falsifier (`quyen` giả 1 s, dry-run giả 1 s):
  (a) `/sm/day-thu` PROD (push_plan) > 1,5 s, hay `quyen` không bắt đầu trước khi dry-run xong;
  (b) một lần push_plan PROD có > 1 tiến trình `quyen`; hai push_plan đồng thời > 1;
  (c) `muc[].quyen` khác bản tuần tự (luồng sớm tắt);
  (d) `quyen` trả ghi=false mà mục vẫn chọn được, hay thiếu trong `chan`;
  (e) `quyen` hỏng (rc khác 0) mà mục không mang ghi null cùng câu như bản tuần tự; `_run` ném ngoại lệ mà push_plan không ném cùng loại như bản tuần tự;
  (f) Refresh (sm_ds.forget) giữa lượt `quyen`: request sau gộp vào lượt cũ, hay lượt cũ ghi bản nhớ;
  (g) E-S8: dry-run hỏng thì luồng quyền vẫn ghi bản nhớ, không ghi `chan` vào job không có.

    python3 man/secret/tests/sm_quyen_song_song.py

Không gọi AWS, không tiến trình con: sm_ds._run, sm.sm_push_plan, sso.sts_peek, midnight.profiles, midnight.prod_row là bản giả trong tiến trình.
"""
import json
import os
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-sm-quyen-"))
(T / "goc").mkdir()
(T / "cfg").mkdir()
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_AWS_ENV_TEP=str(T / "aws-env.json"), AWS_CONFIG_FILE=str(T / "aws-config"), PYTHONDONTWRITEBYTECODE="1")
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""))
    sai += not ok


import du_an  # noqa: E402
from man.secret.cau import midnight, sm  # noqa: E402
from nguon.aws import sm_ds, sso  # noqa: E402

du_an.pin()
S1, S2 = "prod/classforme/order", "prod/classforme/notification"
A1, A2 = "arn:aws:secretsmanager:ap-southeast-1:1:secret:" + S1, "arn:aws:secretsmanager:ap-southeast-1:1:secret:" + S2
P = {"id": "cfm-prod", "envs": ["PROD"], "status": "ok", "region": "ap-southeast-1"}
midnight.profiles = lambda new=False: {"profile": [dict(P)]}
midnight.prod_row = lambda fresh=False: {"nguon": "aws", "trang_thai": "san_sang", "ly_do": "", "sua": "setup:prod:aws"}
sso.sts_peek = lambda pid: {"arn": "arn:aws:sts::1:assumed-role/ProdOps/u"}
sm.start_compare = lambda *a, **k: {"loi": "off in test"}

KHOA = threading.Lock()
D = {"quyen": 0, "dong": 0, "max": 0, "t_quyen": [], "t_plan": [], "ngu": 1.0, "rc": 0, "nem": False}


def run_gia(*args, limit=120, stdin=None):  # AC-702: list gửi bản nhớ tên key qua stdin
    if args[0] == "list":
        own = [{"name": n, "env": "PROD", "svc": n.split("/")[-1], "arn": a, "keys": ["K"], "doc": True} for n, a in ((S1, A1), (S2, A2))]
        return 0, json.dumps({"own": own, "hidden": 0}), ""
    if args[0] == "quyen":
        with KHOA:
            D["quyen"] += 1
            D["dong"] += 1
            D["max"] = max(D["max"], D["dong"])
            D["t_quyen"].append(time.monotonic())
            ngu, rc, nem = D["ngu"], D["rc"], D["nem"]
        try:
            time.sleep(ngu)
            if nem:
                raise RuntimeError("quyen giả hỏng")
            if rc:
                return rc, "", "sso expired"
            return 0, json.dumps({"quyen": {A1: {"ghi": False, "ly_do": "Denied by an IAM policy (implicitDeny)."}, A2: {"ghi": True, "ly_do": ""}}}), ""
        finally:
            with KHOA:
                D["dong"] -= 1
    return 2, "", "lệnh giả không biết " + args[0]


PLAN = {"hong": False}


def plan_gia(env, pid, known=True, keys=None):
    D["t_plan"].append(time.monotonic())
    time.sleep(1.0)
    D["t_plan"].append(time.monotonic())
    if PLAN["hong"]:
        return {"loi": "Could not compare with AWS."}
    ma = "ma-%d" % time.monotonic_ns()
    sm.push_plans[ma] = {"env": env, "profile": pid, "khoa": {S1, S2}, "het": time.time() + 300}
    return {"ma": ma, "muc": [{"key": S1, "chon": True, "detail": "~K"}, {"key": S2, "chon": True, "detail": "~K"}]}


sm_ds._run = run_gia
_hook = threading.excepthook
threading.excepthook = lambda a: None if str(a.exc_value) == "quyen giả hỏng" else _hook(a)  # check_later nền nhận cùng ngoại lệ giả: không in traceback
sm.sm_push_plan = plan_gia
som = getattr(midnight, "_rights_early", None)


def moi():
    """Bỏ mọi đệm (danh sách secret, quyền), chờ luồng nền cũ, đếm lại."""
    for _ in range(100):
        if not sm_ds._quyen_chay and not D["dong"]:
            break
        time.sleep(0.05)
    midnight.secrets(P["id"], True)  # Refresh: sm_ds.forget + đệm sm-ds mới (list giả không có quyen)
    for _ in range(100):
        if not sm_ds._quyen_chay and not D["dong"]:
            break
        time.sleep(0.05)
    sm_ds.forget()
    D.update(quyen=0, max=0, t_quyen=[], t_plan=[], ngu=1.0, rc=0, nem=False)
    PLAN["hong"] = False


def chay(tuan_tu: bool):
    """push_plan PROD; tuan_tu: tắt luồng sớm (bản tuần tự của AC-383) để so kết quả."""
    if som is not None:
        midnight._rights_early = (lambda *a: None) if tuan_tu else som
    t0 = time.monotonic()
    try:
        k = midnight.push_plan("PROD")
    except Exception as e:  # noqa: BLE001
        k = {"nem": type(e).__name__}
    return k, time.monotonic() - t0


def gon(k):
    return {"muc": [{x: m.get(x) for x in ("key", "chon", "quyen")} for m in k.get("muc") or []], "chan": (sm.push_plans.get(k.get("ma")) or {}).get("chan"),
            "nem": k.get("nem"), "loi": k.get("loi")}


try:
    # (a)(b)(d) một push_plan PROD
    moi()
    k, dt = chay(False)
    check("AC-700", "push_plan PROD (quyen 1 s, dry-run 1 s) ≤ 1,5 s", dt <= 1.5, round(dt, 2))
    check("AC-700", "quyen bắt đầu trước khi dry-run xong", bool(D["t_quyen"]) and D["t_quyen"][0] < D["t_plan"][-1], [D["t_quyen"], D["t_plan"]])
    check("AC-700", "một push_plan PROD: đúng 1 tiến trình quyen", D["quyen"] == 1, D["quyen"])
    m = {x["key"]: x for x in k.get("muc") or []}
    chan = (sm.push_plans.get(k.get("ma")) or {}).get("chan") or {}
    check("AC-700", "ghi=false: mục không chọn được và có trong chan; ghi=true vẫn chọn",
          m.get(S1, {}).get("quyen", {}).get("ghi") is False and m[S1]["chon"] is False and S1 in chan and m.get(S2, {}).get("chon") is True and S2 not in chan, [m, chan])
    song = gon(k)
    moi()
    kt, dtt = chay(True)
    check("AC-700", "muc[].quyen và chan bằng bản tuần tự", gon(kt) == song, [gon(kt), song])
    check("AC-700", "đối chứng: bản tuần tự ≥ 2 s (quyen sau dry-run)", dtt >= 1.9, round(dtt, 2))

    # (b) hai push_plan đồng thời
    moi()
    ra = []
    ts = [threading.Thread(target=lambda: ra.append(chay(False)[0])) for _ in range(2)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    check("AC-700", "hai push_plan PROD đồng thời: 1 tiến trình quyen, cả hai cùng quyen", D["quyen"] == 1 and len(ra) == 2 and gon(ra[0])["muc"] == gon(ra[1])["muc"] == song["muc"],
          [D["quyen"], [gon(x) for x in ra]])

    # (e) quyen hỏng: rc khác 0 → ghi null, câu như bản tuần tự
    kq = {}
    for tt in (False, True):
        moi()
        D["rc"] = 3
        kq[tt] = gon(chay(tt)[0])
    check("AC-700", "quyen rc=3: mục ghi null kèm «Permission not checked», bằng bản tuần tự, không chặn",
          kq[False] == kq[True] and all(x["quyen"]["ghi"] is None and "Permission not checked" in x["quyen"]["ly_do"] and x["chon"] for x in kq[False]["muc"]), kq)
    for tt in (False, True):
        moi()
        D["nem"] = True
        kq[tt] = gon(chay(tt)[0])
    check("AC-700", "_run ném ngoại lệ: push_plan ném cùng loại như bản tuần tự", kq[False] == kq[True] and kq[False]["nem"] == "RuntimeError", kq)

    # (f) Refresh giữa lượt quyen
    moi()
    role = sso.sts_peek("")["arn"]
    ra = {}
    D["ngu"] = 1.0
    ta = threading.Thread(target=lambda: ra.__setitem__("a", sm_ds.permissions(P["id"], "ap-southeast-1", [A1, A2], role)))
    ta.start()
    time.sleep(0.3)
    sm_ds.forget(P["id"])
    D["ngu"] = 1.5
    tb = threading.Thread(target=lambda: ra.__setitem__("b", sm_ds.permissions(P["id"], "ap-southeast-1", [A1, A2], role)))
    tb.start()
    ta.join()
    sau_a = sm_ds.peek(P["id"], role, [A1, A2])
    tb.join()
    check("AC-700", "forget giữa lượt: request sau chạy lượt mới (2 tiến trình quyen), không gộp vào lượt cũ", D["quyen"] == 2 and ra.get("a") and ra.get("b"), [D["quyen"], ra])
    check("AC-700", "forget giữa lượt: lượt cũ không ghi bản nhớ; lượt mới ghi", sau_a is None and sm_ds.peek(P["id"], role, [A1, A2]) is not None, sau_a)
    moi()
    ra = {}
    ta = threading.Thread(target=lambda: ra.__setitem__("a", sm_ds.permissions(P["id"], "ap-southeast-1", [A1, A2], role)))
    ta.start()
    time.sleep(0.3)
    sm_ds.forget()  # forget cả Mac (Sign in lại)
    sm_ds.permissions(P["id"], "ap-southeast-1", [A1, A2], role)
    ta.join()
    check("AC-700", "forget() cả Mac giữa lượt: request sau không gộp", D["quyen"] == 2, D["quyen"])

    # (g) E-S8: dry-run hỏng
    moi()
    PLAN["hong"] = True
    n0 = len(sm.push_plans)
    k, _ = chay(False)
    for _ in range(60):
        if not D["dong"] and not sm_ds._quyen_chay:
            break
        time.sleep(0.05)
    time.sleep(0.1)
    check("AC-700", "E-S8 dry-run hỏng: luồng quyền vẫn chạy xong và ghi bản nhớ, không thêm job", k.get("loi") and sm_ds.peek(P["id"], role, [A1, A2]) is not None and len(sm.push_plans) == n0,
          [k, D["quyen"]])
finally:
    if som is not None:
        midnight._rights_early = som
    for _ in range(100):
        if not D["dong"] and not sm_ds._quyen_chay:
            break
        time.sleep(0.05)

print("sm_quyen_song_song:", "HỎNG %d" % sai if sai else "đạt")
sys.exit(1 if sai else 0)

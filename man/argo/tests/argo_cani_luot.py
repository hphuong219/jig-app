#!/usr/bin/env python3
"""argo_cani_luot.py — AC-734: lượt can-i (tiến trình con) bắt đầu trước khi đệm argo-cani bị bỏ không ghi câu trả lời vào đệm mới.

    python3 man/argo/tests/argo_cani_luot.py

Đảm bảo: đăng nhập Argo, dán token (delete_buffer("argo-cani", every=True)) hay Sign in PROD (memory.clear()) xảy ra lúc một con can-i đang chạy
thì câu của token cũ không vào đệm mới (không chặn nhầm người mới 60 s, hay 300 s với 403 đã học); lượt đó vẫn trả kết quả của chính nó.
Danh tính PROD là danh tính lúc bắt đầu. quyen: request đến sau khi đệm bị thay chạy con riêng, không gộp vào lượt của token cũ.
Đường ghi: argo_xoa.open_plan, argo_xoa.run, argo_xoa.work (bước xoá), argo.sync_run (403 học), argo.quyen. Không bỏ đệm thì vẫn ghi như cũ.

Giả: argo.child (không tiến trình con, không Argo), argo.find_app, argo.read_target, argo.prod_src, argo.table, argo.envs, to_chuc.cluster,
to_chuc.cluster_state, activity.log_event/log_action. Đệm, single_flight, delete_buffer, memory.clear là của runner thật. HOME tạm, xoá khi xong.
Việc bỏ đệm chạy NGAY TRONG con giả (con đang chạy), nên không có trễ thật; ca quyen gộp lượt dùng threading.Event làm điểm hẹn.
Falsifier: mã trước AC-734 (2d87e0e) đỏ các ca «bỏ đệm»; đột biến bỏ phép so `is` trong can_i_put đỏ ca 1–5; bỏ id(dem) khỏi khoá quyen đỏ ca 5.
Tầng: check (< 1 s khi xanh, không tiến trình con, không mạng). Mỗi dòng «ok» hay «SAI»; thoát 1 khi có dòng SAI."""
from __future__ import annotations

import os
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-argo-cani-luot-"))
for k in ("ARGO_URL", "ARGO_NONPROD_URL", "ARGO_PROD_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "JIG_PREPROD_USES", "JIG_SECURITY_BIN", "JIG_KEYCHAIN",
          "JIG_DU_AN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T / "nha"), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  CAU_SETUP_TEP=str(T / "cfg/setup.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_ARGO_TOKEN=str(T / "argo.token"),
                  JIG_SECURITY_BIN="/usr/bin/false")
(T / "nha").mkdir(parents=True)
(T / "goc").mkdir()
(T / "goc/devops.env").write_text("")
sys.path.insert(0, str(G))

import du_an  # noqa: E402
import to_chuc  # noqa: E402
from cau import activity, runner  # noqa: E402
from man.argo.cau import argo, argo_xoa  # noqa: E402

bad = 0


def check(what: str, ok: bool, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + "AC-734 " + what + ("" if ok else f"  → {extra}"))


APP, PAPP = "sit-cfm-x", "prod-cfm-x"
ENV_OF = {APP: "SIT", PAPP: "PROD"}
WHO = {"ai": "lan@cfm"}
CON: list = []  # mọi lời gọi con giả: (lệnh, tham số)
TRONG: dict = {}  # lệnh -> hàm chạy TRONG lúc con đang chạy (bỏ đệm, đổi danh tính)
TRA: dict = {}  # lệnh -> câu trả lời của con giả


def fake_child(*params, limit=60, env=""):
    CON.append(params)
    cmd = params[0]
    f = TRONG.get(cmd)
    if f:
        f(params)
    r = TRA.get(cmd)
    return dict(r(params) if callable(r) else r) if r is not None else {"loi": "argo"}


argo.child = fake_child
argo.find_app = lambda a: ("x-svc", ENV_OF[a]) if a in ENV_OF else None
argo.read_target = lambda a: (ENV_OF[a], None) if a in ENV_OF else ("", argo.refusal("khong-app"))
argo.prod_src = lambda e: {"trang_thai": "san_sang", "danh_tinh": WHO["ai"]}
argo.envs = lambda: ["SIT", "PROD"]
argo.table = lambda e, *a, **k: {"apps": [{"ten": PAPP, "du_an_argo": "cfm"}]}
to_chuc.cluster = lambda e: "prod" if str(e).upper() == "PROD" else "nonprod"
to_chuc.cluster_state = lambda *a: {"not_set": False}
activity.log_event = lambda *a, **k: None
activity.log_action = lambda *a, **k: None
argo_xoa.POD_WAIT = 0
argo_xoa.POLL = 0


def bo_dem(_=None):
    runner.delete_buffer("argo-cani", every=True)  # đăng nhập Argo, dán token (AC-720)


def sign_in_prod(_=None):
    WHO["ai"] = "minh@cfm"  # người khác đăng nhập Argo PROD; _keep_argo_prod gọi memory.clear()
    runner.memory.clear()


def reset(trong=None, **tra) -> None:
    argo.can_i_forget()
    WHO["ai"] = "lan@cfm"
    CON.clear()
    TRONG.clear()
    TRA.clear()
    TRA.update(tra)
    if trong:
        TRONG.update(trong)


def get(app=APP, act="delete", ai=None, toi=300):
    return argo.can_i_get(ENV_OF[app], app, act, toi, ai)


def run_plan(app: str) -> dict:
    """Kế hoạch xoá pod sẵn trong delete_plans (như open_plan đã mở), rồi argo_xoa.run."""
    code = "ma-734-" + str(len(CON)) + str(time.time())
    argo_xoa.delete_plans[code] = {"app": app, "repo": "x-svc", "env": ENV_OF[app], "go": argo.type_env(ENV_OF[app]), "viec": "pod", "secret": None,
                                   "pods": ["p1"], "tat_ca": ["p1"], "rs": "", "luc": time.time()}
    return argo_xoa.run(code, argo.type_env(ENV_OF[app]), "")


def work_pod(app: str) -> dict:
    """Một việc xoá pod chạy đồng bộ (argo_xoa.work): bước «Delete pod p1» gọi con xoa."""
    jid = "viec-734-" + str(time.time())
    p = {"app": app, "repo": "x-svc", "env": ENV_OF[app], "viec": "pod", "secret": None, "pods": ["p1"], "tat_ca": ["p1"], "rs": ""}
    steps = [{"ten": "Delete pod p1", "tt": "cho", "giay": None, "chu": ""}, {"ten": "New pod is Ready", "tt": "cho", "giay": None, "chu": ""}]
    key = (du_an.code(), app)
    with argo_xoa.jobs_lock:
        argo_xoa.jobs[jid] = {"du_an": du_an.code(), "app": app, "xong": False, "ket_qua": "", "cau": "", "buoc": steps, "nguyen_nhan": None}
        argo_xoa.running.add(key)
    argo_xoa.work(jid, p, key)
    return argo_xoa.jobs[jid]


def sync(app: str) -> dict:
    code = "sync-734-" + str(time.time())
    argo.sync_plans[code] = {"app": app, "repo": "x-svc", "env": ENV_OF[app], "go": argo.type_env(ENV_OF[app]), "ban": "abc", "luc": time.time()}
    return argo.sync_run(code, argo.type_env(ENV_OF[app]), "")


XEM = {"pods": [{"ten": "p1", "health": "Healthy"}]}

try:
    du_an.pin()  # đường ghi đòi phạm vi Project (owner.need_scope) như request có header

    # ── ca 6 trước: không bỏ đệm thì mọi đường vẫn ghi (canh lỗi chặn nhầm mọi lần ghi; không có thì các ca «None» dưới xanh vô nghĩa) ──
    reset(**{"xoa-ke-hoach": {"co_xoa": False}})
    k = argo_xoa.open_plan(APP, "rs")
    check("không bỏ đệm: open_plan con trả co_xoa false → đệm delete False, trả quyen", k.get("loi") == "quyen" and get() is False, (k, get()))
    reset(**{"xoa-ke-hoach": {"co_xoa": True}})
    argo_xoa.open_plan(APP, "rs")
    check("không bỏ đệm: open_plan con trả co_xoa true → đệm delete True", get() is True, get())
    reset(**{"xoa-kiem": {"co_xoa": False, "pod": ["p1"]}})
    r = run_plan(APP)
    check("không bỏ đệm: run con xoa-kiem co_xoa false → đệm False, trả quyen", r.get("loi") == "quyen" and get() is False, (r, get()))
    reset(**{"xoa-xem": XEM, "xoa": {"loi": "quyen"}})
    j = work_pod(APP)
    check("không bỏ đệm: work bước xoá 403 → học delete False", j.get("thieu_quyen") is True and get() is False, (j.get("thieu_quyen"), get()))
    reset(**{"xoa-xem": XEM, "xoa": {}})
    work_pod(APP)
    check("không bỏ đệm: work bước xoá được (không --biet) → đệm delete True", get() is True and any("xoa" == c[0] and "--biet" not in c for c in CON), (get(), CON))
    reset(**{"sync": {"loi": "quyen"}})
    s = sync(APP)
    check("không bỏ đệm: sync_run 403 → học sync False (300 s)", s.get("kieu") == "quyen" and get(act="sync") is False, (s, get(act="sync")))
    reset(**{"quyen": {"quyen": {PAPP: {"sync": True, "delete": False}}}})
    q = argo.quyen("PROD")
    check("không bỏ đệm: quyen PROD ghi sync True, delete False dưới danh tính lúc đó",
          get(PAPP, "sync") is True and get(PAPP) is False and (q["quyen"][PAPP]["quyen"] == {"sync": True, "delete": False}), (q, get(PAPP)))

    # ── ca 1: open_plan, đệm bị bỏ trong lúc con xoa-ke-hoach chạy ──
    for v in (False, True):
        reset({"xoa-ke-hoach": bo_dem}, **{"xoa-ke-hoach": {"co_xoa": v}})
        k = argo_xoa.open_plan(APP, "rs")
        check(f"open_plan: bỏ đệm giữa con (co_xoa {v}) → không có câu trong đệm mới", get() is None, get())
        if v is False:
            check("open_plan: lượt bị bỏ đệm vẫn trả kết quả của chính nó (quyen)", k.get("loi") == "quyen", k)

    # ── ca 2: sync_run nhận 403, đệm bị bỏ trong lúc con sync chạy ──
    reset({"sync": bo_dem}, sync={"loi": "quyen"})
    s = sync(APP)
    check("sync_run: 403 khi đệm bị bỏ giữa con → không học sync False vào đệm mới (sync_plan không bị chặn 300 s)",
          s.get("kieu") == "quyen" and get(act="sync") is None, (s, get(act="sync")))

    # ── ca 3: run (xoa-kiem) và work (bước xoá) ──
    reset({"xoa-kiem": bo_dem}, **{"xoa-kiem": {"co_xoa": False, "pod": ["p1"]}})
    r = run_plan(APP)
    check("run: bỏ đệm giữa con xoa-kiem → không có câu trong đệm mới, vẫn trả quyen", r.get("loi") == "quyen" and get() is None, (r, get()))
    reset({"xoa": bo_dem}, **{"xoa-xem": XEM, "xoa": {"loi": "quyen"}})
    j = work_pod(APP)
    check("work: 403 lúc xoá khi đệm bị bỏ giữa con → không học False vào đệm mới, việc vẫn dừng thiếu quyền",
          j.get("thieu_quyen") is True and get() is None, (j.get("thieu_quyen"), get()))
    reset({"xoa": bo_dem}, **{"xoa-xem": XEM, "xoa": {}})
    work_pod(APP)
    check("work: xoá được khi đệm bị bỏ giữa con → không ghi True vào đệm mới", get() is None, get())

    # ── ca 4: PROD, người khác Sign in PROD (đổi danh tính + memory.clear) trong lúc con chạy ──
    reset({"xoa-ke-hoach": sign_in_prod}, **{"xoa-ke-hoach": {"co_xoa": False}})
    k = argo_xoa.open_plan(PAPP, "rs")
    check("PROD open_plan: Sign in PROD giữa con → không mục nào dưới danh tính mới, cũng không dưới danh tính cũ",
          k.get("loi") == "quyen" and get(PAPP, ai="minh@cfm") is None and get(PAPP, ai="lan@cfm") is None,
          (k, get(PAPP, ai="minh@cfm"), get(PAPP, ai="lan@cfm")))
    reset({"sync": sign_in_prod}, sync={"loi": "quyen"})
    sync(PAPP)
    check("PROD sync_run: Sign in PROD giữa con 403 → không học sync False dưới danh tính nào",
          get(PAPP, "sync", "minh@cfm") is None and get(PAPP, "sync", "lan@cfm") is None, (get(PAPP, "sync", "minh@cfm"), get(PAPP, "sync", "lan@cfm")))
    reset({"quyen": sign_in_prod}, quyen={"quyen": {PAPP: {"sync": False, "delete": False}}})
    argo.quyen("PROD")
    check("PROD quyen: Sign in PROD giữa con → không câu can-i nào dưới danh tính mới hay cũ",
          all(get(PAPP, a, w) is None for a in ("sync", "delete") for w in ("minh@cfm", "lan@cfm")))

    # ── ca 5: quyen gộp lượt — A đang chạy (token cũ), bỏ đệm, B tới: B chạy con riêng; câu của A không vào đệm mới ──
    reset()
    a_vao, a_di, b_vao = threading.Event(), threading.Event(), threading.Event()
    luot = {"n": 0}
    lk = threading.Lock()

    def tra_quyen(params):
        with lk:
            luot["n"] += 1
            n = luot["n"]
        if n == 1:  # lượt A (token cũ): delete False, chờ tới khi test cho đi
            a_vao.set()
            a_di.wait(5)
            return {"quyen": {PAPP: {"sync": True, "delete": False}}}
        b_vao.set()  # lượt B (token mới): delete True, trả ngay
        return {"quyen": {PAPP: {"sync": True, "delete": True}}}

    TRA["quyen"] = tra_quyen
    out: dict = {}

    def goi(ten):
        du_an.pin()
        out[ten] = argo.quyen("PROD")

    ta = threading.Thread(target=goi, args=("a",), daemon=True)
    ta.start()
    a_vao.wait(5)
    bo_dem()
    tb = threading.Thread(target=goi, args=("b",), daemon=True)
    tb.start()
    b_rieng = b_vao.wait(2)  # gộp vào A thì B không bao giờ mở con riêng
    a_di.set()
    ta.join(5)
    tb.join(5)
    check("quyen: request sau khi bỏ đệm chạy con riêng (2 lượt con), không gộp vào lượt của token cũ",
          b_rieng and len([c for c in CON if c[0] == "quyen"]) == 2, [c[0] for c in CON])
    check("quyen: lượt A (token cũ) xong sau B không đè câu của B trong đệm mới (delete True)", get(PAPP) is True, get(PAPP))
    check("quyen: B trả quyền của token mới", ((out.get("b") or {}).get("quyen") or {}).get(PAPP, {}).get("quyen") == {"sync": True, "delete": True}, out.get("b"))
finally:
    shutil.rmtree(T, ignore_errors=True)

print(f"\n{'SAI ' + str(bad) if bad else 'ok'}: argo_cani_luot")
sys.exit(1 if bad else 0)

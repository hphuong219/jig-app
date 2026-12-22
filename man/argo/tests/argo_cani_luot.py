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
AC-735 (khối cuối): đệm Why? 10 s (argo-why) không mang can-i của token cũ: Why? tự ghi can-i delete lúc đọc, gắn đệm chụp trước con; open_plan nap/secret
không nạp quyen_xoa từ đệm Why?. Dán token rồi Reload/Delete Secret không bị từ chối «quyen» theo câu cũ; cùng token vẫn đi --biet (AC-514); app ngoài Project không ghi.
Falsifier AC-735: argo.py/argo_xoa.py ở f201b39 đỏ 6 ca; đưa lại đoạn nạp ở open_plan đỏ 4; bỏ dem=dem hay chụp đệm sau con đỏ 3; ghi cả app ngoài Project đỏ 1.
AC-741 (khối cuối): đệm Why? 10 s gắn tem token: đổi token (bỏ argo-cani) hay danh tính PROD đổi thì Why? kế đọc lại; lượt cũ đang chạy không gộp, không ghi
đệm; cùng token giữ đệm; argo-why-ngoai (doc) không đổi; đệm chưa tem vẫn trúng. Lượt song song dùng threading.Event làm điểm hẹn.
Falsifier AC-741: argo.py ở 37fddcd (= 3990aa4) đỏ 8 dòng; bỏ phép so danh tính đỏ 2; ghi tem bằng memo không new=True đỏ 3 (tem cũ không bao giờ thay);
đột biến giữ hành vi (memory.pop thay delete_buffer; memo tem với 10**9 giây) xanh.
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
AC = "AC-734"  # mã AC của khối đang chạy (khối AC-735 ở cuối)


def check(what: str, ok: bool, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + AC + " " + what + ("" if ok else f"  → {extra}"))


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

    # ══ AC-735: đệm Why? 10 s không mang can-i của token cũ sang token mới (review 2.4.4 A-P2) ══
    # Why? (drawer, GET /argo/vi-sao) tự ghi can-i delete lúc đọc, gắn đệm argo-cani chụp trước con; open_plan (Reload, Delete Secret) không nạp lại
    # quyen_xoa từ đệm argo-why 10 s. Đăng nhập, dán token bỏ argo-cani nhưng không bỏ argo-why.
    AC = "AC-735"
    SEC = {"ten": "s1", "ns": "n", "es": "es1", "aws": "cfm/sit/x"}

    def why_tra(q):
        return {"ten": APP, "health": "Healthy", "sync": "Synced", "quyen_xoa": q, "secrets": [SEC], "pods": [{"ten": "p1", "health": "Healthy"}]}

    KH = {"co_xoa": True, "secret": ["s1"], "pod": ["p1"]}

    def reset35(trong=None, **tra) -> None:
        runner.memory.clear()  # bỏ cả đệm argo-why của ca trước
        reset(trong, **tra)

    def kh():
        return [c for c in CON if c[0] == "xoa-ke-hoach"]

    def n_why():
        return len([c for c in CON if c[0] == "why"])

    # ca 1 (falsifier chính): Why? token A nói không xoá được, đệm 10 s còn; dán token B (bỏ argo-cani); Reload secrets không bị từ chối theo câu cũ
    reset35(why=why_tra(False), **{"xoa-ke-hoach": KH})
    argo.why(APP)
    bo_dem()  # đăng nhập Argo, dán token, Setup lưu token (AC-720): bỏ argo-cani
    TRA["why"] = why_tra(True)  # token B xoá được (từ AC-741 Why? đọc lại sau đổi token: con giả phải trả câu của token mới)
    for kind in ("nap", "secret"):
        CON.clear()
        k = argo_xoa.open_plan(APP, kind)
        check(f"dán token, Why? đệm quyen_xoa false của token cũ, rồi open_plan {kind} → không từ chối quyen, con xoa-ke-hoach chạy",
              k.get("loi") is None and k.get("ma") and len(kh()) == 1, (k, CON))
        runner.delete_buffer("argo-cani", every=True)  # lượt kind sau cũng bắt đầu với đệm can-i trống
    reset35(why=why_tra(False), **{"xoa-ke-hoach": KH})
    argo.why(APP)
    bo_dem()
    TRA["why"] = why_tra(True)
    argo_xoa.open_plan(APP, "nap")
    check("sau ca 1: đệm argo-cani mới giữ câu của token mới (True), không phải False của Why? cũ", get() is True, get())

    # ca 2: tiết kiệm của AC-514 còn khi cùng token: Why? (drawer) rồi Reload/Delete Secret → con đi --biet, Why? không chạy lại
    for kind in ("nap", "secret"):
        reset35(why=why_tra(True), **{"xoa-ke-hoach": KH})
        argo.why(APP)
        k = argo_xoa.open_plan(APP, kind)
        check(f"cùng token: Why? quyen_xoa true rồi open_plan {kind} → con xoa-ke-hoach có --biet, Why? chỉ một lượt",
              k.get("ma") and len(kh()) == 1 and "--biet" in kh()[0] and n_why() == 1, (k, CON))
    reset35(why=why_tra(True), **{"xoa-ke-hoach": KH})
    k = argo_xoa.open_plan(APP, "nap")
    check("cùng token: open_plan nap khi chưa có Why? → một lượt Why?, con có --biet", k.get("ma") and n_why() == 1 and "--biet" in kh()[0], (k, CON))
    reset35(why=why_tra(True))
    argo.why(APP)
    check("Why? (drawer) quyen_xoa true ghi can-i delete True vào đệm chung", get() is True, get())

    # ca 3: Why? false thật, cùng token → từ chối quyen, không chạy con xoa-ke-hoach
    reset35(why=why_tra(False), **{"xoa-ke-hoach": KH})
    argo.why(APP)
    k = argo_xoa.open_plan(APP, "nap")
    check("cùng token: Why? quyen_xoa false rồi open_plan nap → từ chối quyen, không con xoa-ke-hoach", k.get("loi") == "quyen" and not kh(), (k, CON))
    reset35(why=why_tra(None), **{"xoa-ke-hoach": KH})
    argo.why(APP)
    check("Why? quyen_xoa không chắc (null) → không ghi can-i", get() is None, get())

    # ca 4: Why? đang chạy (token A) lúc đăng nhập: câu của lượt đó không vào đệm mới; Reload sau đó (đọc Why? đệm của lượt ấy) không bị từ chối
    reset35({"why": bo_dem}, why=why_tra(False), **{"xoa-ke-hoach": KH})
    w = argo.why(APP)
    check("Why? bỏ đệm argo-cani giữa con → câu false không vào đệm mới, lượt vẫn trả quyen_xoa của nó", get() is None and w.get("quyen_xoa") is False, (get(), w))
    TRONG.clear()
    CON.clear()
    TRA["why"] = why_tra(True)  # token mới xoá được
    k = argo_xoa.open_plan(APP, "nap")
    check("rồi open_plan nap → không từ chối theo câu của lượt cũ, con xoa-ke-hoach chạy", k.get("loi") is None and k.get("ma") and len(kh()) == 1, (k, CON))

    # ca 5: PROD — Sign in PROD người khác (đổi danh tính + memory.clear)
    reset35(why=why_tra(False), **{"xoa-ke-hoach": KH})
    argo.why(PAPP)
    check("PROD: Why? ghi can-i dưới danh tính lúc đọc", get(PAPP, ai="lan@cfm") is False, get(PAPP, ai="lan@cfm"))
    sign_in_prod()
    TRA["why"] = why_tra(True)
    CON.clear()
    k = argo_xoa.open_plan(PAPP, "nap")
    check("PROD: Sign in PROD rồi open_plan nap → Why? chạy lại, câu của người mới, con --biet",
          k.get("ma") and n_why() == 1 and "--biet" in kh()[0] and get(PAPP, ai="minh@cfm") is True and get(PAPP, ai="lan@cfm") is None, (k, CON))
    reset35({"why": sign_in_prod}, why=why_tra(False))
    argo.why(PAPP)
    check("PROD: Sign in PROD giữa con Why? → không câu nào dưới danh tính mới hay cũ",
          get(PAPP, ai="minh@cfm") is None and get(PAPP, ai="lan@cfm") is None, (get(PAPP, ai="minh@cfm"), get(PAPP, ai="lan@cfm")))

    # ca 6: app ngoài Project (đường doc) không ghi can-i; mục học từ 403 không bị Why? đè
    OUT = "sit-ngoai-x"
    reset35(why={**why_tra(False), "ten": OUT})
    with du_an.guard:
        runner.memory[runner.counter_lock("argo-ngoai")] = (float("inf"), {OUT: ("SIT", time.time())})
    w = argo.why(OUT, doc=True)
    with du_an.guard:
        trong = dict(argo._cani())
    check("app ngoài Project (doc): Why? không ghi mục argo-cani nào", w.get("ngoai") is True and not trong and CON and "doc" in CON[0], (w, trong, CON))
    reset35(**{"xoa-xem": XEM, "xoa": {"loi": "quyen"}})
    work_pod(APP)
    TRA["why"] = why_tra(True)
    argo.why(APP, True)
    check("mục học từ 403 (delete False) không bị Why? quyen_xoa true đè", get() is False, get())

    # ══ AC-741: đệm Why? 10 s (argo-why:<app>) gắn tem token: đổi token (bỏ argo-cani, hay danh tính PROD đổi) thì lần mở Why? kế đọc lại ══
    AC = "AC-741"
    TOK = {"q": False}  # câu quyen_xoa mà «token hiện hành» của con giả trả
    HEN = {"vao": threading.Event(), "di": threading.Event(), "chan": False}

    def why_tok(_p):
        q = TOK["q"]  # chụp lúc con bắt đầu: lượt bị chặn trả câu của token lúc nó mở
        if HEN["chan"]:
            HEN["chan"] = False
            HEN["vao"].set()
            HEN["di"].wait(5)
        return why_tra(q)

    def dem_why(app=APP):
        with du_an.guard:
            hit = runner.memory.get(runner.counter_lock("argo-why:" + app))
        return hit[1].get("quyen_xoa") if hit and isinstance(hit[1], dict) else "vang"

    # ca 1 (falsifier): token A trả False, dán token B (bỏ argo-cani), con giả sang True, mở Why? lại trong 10 s → đọc lại
    TOK["q"] = False
    reset35(why=why_tok)
    w1 = argo.why(APP)
    bo_dem()
    TOK["q"] = True
    w2 = argo.why(APP)
    check("đổi token rồi mở Why? trong 10 s → con why chạy lại, quyen_xoa của token mới (True, không câu từ chối)",
          w1.get("quyen_xoa") is False and n_why() == 2 and w2.get("quyen_xoa") is True and w2.get("quyen_xoa_cau") == "", (w1.get("quyen_xoa"), w2.get("quyen_xoa"), n_why()))
    check("đổi token: đệm can-i chung mang câu của token mới", get() is True, get())
    w3 = argo.why(APP)
    check("sau lần đọc lại, cùng token: Why? kế trúng đệm (không thêm con)", n_why() == 2 and w3.get("quyen_xoa") is True, n_why())

    # ca 2: cùng token, mở Why? hai lần liền → một con
    TOK["q"] = False
    reset35(why=why_tok)
    a, b = argo.why(APP), argo.why(APP)
    check("cùng token: Why? hai lần liền → con why một lần, cùng kết quả", n_why() == 1 and a.get("quyen_xoa") is False and b.get("quyen_xoa") is False, n_why())

    # ca 3: lượt Why? của token cũ đang chạy lúc đổi token: request sau không gộp vào nó; lượt cũ xong sau không ghi đè đệm
    TOK["q"] = False
    reset35(why=why_tok)
    HEN["vao"].clear()
    HEN["di"].clear()
    HEN["chan"] = True
    out: dict = {}
    t1 = threading.Thread(target=lambda: out.__setitem__("a", argo.why(APP)), daemon=True)
    t1.start()
    vao = HEN["vao"].wait(5)
    bo_dem()
    TOK["q"] = True
    t2 = threading.Thread(target=lambda: out.__setitem__("b", argo.why(APP)), daemon=True)
    t2.start()
    t2.join(2)  # gộp vào lượt cũ thì B chờ A (đang chặn) → chưa xong
    b_rieng = "b" in out
    HEN["di"].set()
    t1.join(5)
    t2.join(5)
    check("lượt cũ đang chạy: Why? sau đổi token chạy con riêng (không gộp), trả quyen_xoa của token mới",
          vao and b_rieng and n_why() == 2 and (out.get("b") or {}).get("quyen_xoa") is True, (vao, b_rieng, n_why(), out.get("b")))
    check("lượt cũ xong sau: vẫn trả câu của nó, không đè đệm argo-why (đệm là bản của lượt mới)",
          (out.get("a") or {}).get("quyen_xoa") is False and dem_why() is True, ((out.get("a") or {}).get("quyen_xoa"), dem_why()))
    CON.clear()
    w = argo.why(APP)
    check("sau ca lượt cũ: Why? kế trúng đệm của token mới, không thêm con", n_why() == 0 and w.get("quyen_xoa") is True, (n_why(), w.get("quyen_xoa")))

    # ca 4: PROD — danh tính đổi (Sign in PROD người khác) mà argo-cani không bị bỏ → Why? đọc lại
    TOK["q"] = False
    reset35(why=why_tok)
    argo.why(PAPP)
    WHO["ai"] = "minh@cfm"  # chỉ đổi danh tính, không memory.clear, không bỏ argo-cani
    TOK["q"] = True
    w = argo.why(PAPP)
    check("PROD: danh tính đổi → Why? đọc lại, quyen_xoa của người mới", n_why() == 2 and w.get("quyen_xoa") is True, (n_why(), w.get("quyen_xoa")))
    argo.why(PAPP)
    check("PROD: cùng danh tính → Why? kế trúng đệm", n_why() == 2, n_why())

    # ca 5: app ngoài Project (doc, AC-552) không đổi: đệm argo-why-ngoai giữ qua đổi token, không can-i, không tem
    OUT = "sit-ngoai-x"
    TOK["q"] = False
    reset35(why=lambda p: {**why_tok(p), "ten": OUT})
    with du_an.guard:
        runner.memory[runner.counter_lock("argo-ngoai")] = (float("inf"), {OUT: ("SIT", time.time())})
    argo.why(OUT, doc=True)
    bo_dem()
    w = argo.why(OUT, doc=True)
    with du_an.guard:
        tem = [k for k in runner.memory if "argo-why-tem" in str(k)]
    check("doc: đổi token không bỏ đệm argo-why-ngoai (một con), không con can-i, không tem",
          n_why() == 1 and w.get("ngoai") is True and w.get("quyen_xoa") is None and all(c[0] == "why" for c in CON) and not tem, (n_why(), CON, tem))

    # ca 6: đệm argo-why có sẵn mà chưa có tem (lần đầu sau memory.clear, test cũ ghi thẳng) → vẫn trúng đệm
    reset35(why=why_tok)
    with du_an.guard:
        runner.memory[runner.counter_lock("argo-why:" + APP)] = (time.time() + 10, why_tra(True))
    w = argo.why(APP)
    check("đệm argo-why có sẵn, chưa tem → trúng đệm, không con", n_why() == 0 and w.get("quyen_xoa") is True, (n_why(), w))
finally:
    shutil.rmtree(T, ignore_errors=True)

print(f"\n{'SAI ' + str(bad) if bad else 'ok'}: argo_cani_luot (AC-734, AC-735, AC-741)")
sys.exit(1 if bad else 0)

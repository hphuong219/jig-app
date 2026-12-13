#!/usr/bin/env python3
"""waiting_quyen.py — AC-603, AC-604 (FR-235, FR-236, D-112, C-PROD-2 phần 374b): quyền submit của build PROD đệm ở cầu.
waiting_src.read gắn quyen/ly_do/quyen_luc từ đệm (client.submit_overlays), không gọi Jenkins trong lượt poll; thiếu hay quá 60 s thì một lượt
nền `quyen-duyet` (single-flight theo địa chỉ PROD và id user Jenkins); quá 10 phút chưa kiểm lại → null; mục học 403 đè, Refresh không xoá.
Trong tiến trình: waiting_src.run (lệnh doc) và runner.run (quyen-duyet) là giả, đồng hồ giả (client._now). Không mạng, không tiến trình con.

AC-604 (374c): waiting_src.check_submit đọc mới quyền submit lúc POST (đúng các cặp truyền vào, một lệnh), ghi đệm, đè mục học 403; lỗi hay
quá giờ thì null, không ném.

    python3 man/jenkins/tests/waiting_quyen.py
"""
import json
import os
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import moi_truong as M  # noqa: E402

T, srv = M.dung(prefix="jig-jk-quyen-603-")
check = M.check
(T / "goc/devops.env").write_text("", encoding="utf-8")  # skill không chép mẫu devops.env (địa chỉ PROD thật)
TOKEN = "tester:SECRET-TOK-603"
BASE = "https://jk-prod.example"
os.environ.update(JENKINS_PROD_URL=BASE, JENKINS_PROD_TOKEN=TOKEN)

from cau import runner  # noqa: E402
from nguon.jenkins import client as C  # noqa: E402
from nguon.jenkins import waiting_src as WS  # noqa: E402

NOW = {"t": 1_000_000.0}
C._now = lambda: NOW["t"]


def url(n: int, env: str = "PROD") -> str:
    return f"{BASE}/job/pay/job/{env}/job/order-svc/{n}/"


def B(n: int, env: str = "PROD", cum: str = "prod") -> dict:
    return {"url": url(n, env), "id": f"Ap{n}", "env": env, "repo": "order-svc", "cum": cum, "so": n}


BUILDS = {"v": [B(1), B(2), B(3), B(9, "UAT", "nonprod")]}
DOC = []  # lời gọi tiến trình con đồng bộ của lượt poll (waiting_src.run)


def fake_doc(*params, limit=120, project="", new=False):
    DOC.append((params, threading.get_ident()))
    return 0, json.dumps({"du_an": "pay", "build": [dict(b) for b in BUILDS["v"]], "mr": [], "mr_da": [], "envs": ["UAT", "PROD"], "loi": {}, "cum_loi": {}})


WS.run = fake_doc

RUNS = []  # (params, project, luồng) của runner.run (quyen-duyet)
LIVE = {"n": 0, "max": 0}
GATE = threading.Event()
GATE.set()
TOI = {"v": "u1"}
RESP = {}
FAIL = {"v": False}
_lk = threading.Lock()


def fake_run(*params, limit=300, project="", env=None):
    with _lk:
        RUNS.append((params, project, threading.get_ident()))
        LIVE["n"] += 1
        LIVE["max"] = max(LIVE["max"], LIVE["n"])
    try:
        GATE.wait(5)
        if FAIL["v"]:
            return 1, "JIG_LOI khong_toi 0"
        return 0, "noise\n" + json.dumps({"toi": TOI["v"], "duong": "A", "duyet": {a: RESP.get(a, {"submit": None, "ly_do": "x"}) for a in params[1:]}, "luc": 1})
    finally:
        with _lk:
            LIVE["n"] -= 1


runner.run = fake_run


def set_user(uid: str) -> None:
    with C._prod_lock:
        C._prod[BASE] = (time.time() + 3600, {"nguon": "jenkins", "trang_thai": "san_sang", "id": uid})


def wait_bg(timeout: float = 5) -> bool:
    end = time.time() + timeout
    while time.time() < end:
        with C._rights_lock:
            if not C._bay:
                return True
        time.sleep(0.01)
    return False


def read() -> dict:
    return {b["url"]: b for b in WS.read("pay", "jenkins")["build"]}


def q(d: dict, n: int, env: str = "PROD") -> tuple:
    b = d[url(n, env)]
    return (b.get("quyen") or {}).get("submit"), (b.get("ly_do") or {}).get("submit"), b.get("quyen_luc")


main = threading.get_ident()
set_user("u1")
RESP.update({f"{url(1)}#Ap1": {"submit": True, "ly_do": ""}, f"{url(2)}#Ap2": {"submit": False, "ly_do": "You are not an approver of this step (submitter: ops)."},
             f"{url(3)}#Ap3": {"submit": None, "ly_do": "Permission not checked: Jenkins PROD did not report who can approve."}})

# 1, 7. Đệm trống: trả ngay null + «not checked yet», đúng một lượt nền với 3 cặp; lượt poll không chờ nền (nền đang kẹt GATE)
GATE.clear()
box = {}
th = threading.Thread(target=lambda: box.setdefault("d", read()))
t0 = time.time()
th.start()
th.join(2)
d = box.get("d") or {}
check("AC-603", "đệm trống: waiting_src.read trả ngay khi lượt nền còn kẹt (không chờ quyen-duyet)", not th.is_alive() and time.time() - t0 < 2 and d, time.time() - t0)
check("AC-603", "đệm trống: 3 build PROD submit null, «Permission not checked yet.», quyen_luc 0",
      all(q(d, n) == (None, "Permission not checked yet.", 0) for n in (1, 2, 3)), [q(d, n) for n in (1, 2, 3)] if d else d)
check("AC-603", "build nonprod không có khoá quyen, ly_do, quyen_luc", d and not {"quyen", "ly_do", "quyen_luc"} & set(d[url(9, "UAT")]), d.get(url(9, "UAT")) if d else d)
time.sleep(0.2)
check("AC-603", "xếp đúng 1 lượt quyen-duyet ở nền, đủ 3 cặp url#id, chỉ cặp PROD, mang Project, không ở luồng poll",
      len(RUNS) == 1 and RUNS[0][0][0] == "quyen-duyet" and sorted(RUNS[0][0][1:]) == sorted(f"{url(n)}#Ap{n}" for n in (1, 2, 3))
      and RUNS[0][1] == "pay" and RUNS[0][2] != main, RUNS)
check("AC-603", "lượt poll: đúng 1 tiến trình con đồng bộ (doc)", len(DOC) == 1 and DOC[0][0][0] == "doc", DOC)
NOW["t"] += 30
d = read()
check("AC-603", "lượt đọc thứ hai trong 60 s (nền chưa xong): không xếp thêm, vẫn null", len(RUNS) == 1 and q(d, 1)[0] is None, RUNS)
BUILDS["v"] = BUILDS["v"] + [B(4)]
d = read()
time.sleep(0.2)
check("AC-603", "build PROD mới trong lúc nền đang chạy: không mở lượt thứ hai chạy chồng (chờ lượt sau của cùng luồng)", len(RUNS) == 1 and LIVE["max"] == 1, [RUNS, LIVE])
GATE.set()
check("AC-603", "luồng nền xong và rời sổ single-flight", wait_bg(), C._bay)
check("AC-603", "cặp chờ chạy ở lượt sau của cùng luồng, chỉ cặp mới, không chồng", len(RUNS) == 2 and RUNS[1][0][1:] == (f"{url(4)}#Ap4",) and LIVE["max"] == 1, [RUNS, LIVE])

# 2. Sau khi nền ghi: giá trị con trả, quyen_luc > 0
NOW["t"] += 1
d = read()
check("AC-603", "sau lượt nền: submit true / false kèm câu submitter / null kèm câu Jenkins không lộ, quyen_luc > 0",
      q(d, 1)[:2] == (True, "") and q(d, 2)[:2] == (False, "You are not an approver of this step (submitter: ops).")
      and q(d, 3)[:2] == (None, "Permission not checked: Jenkins PROD did not report who can approve.") and all(q(d, n)[2] > 0 for n in (1, 2, 3)),
      [q(d, n) for n in (1, 2, 3)])
check("AC-603", "đệm còn tươi (< 60 s): không xếp kiểm nền", len(RUNS) == 2, RUNS)
for n in range(5):
    read()
check("AC-603", "lượt poll: số tiến trình con đồng bộ = số lượt đọc (chỉ doc), bất kể đệm", len(DOC) == 9 and all(p[0] == "doc" and t == main for p, t in DOC[2:]), len(DOC))

# 3. +61 s: vẫn giá trị cũ, xếp 1 lượt nền; +601 s không kiểm được: null
NOW["t"] += 61
n0 = len(RUNS)
d = read()
check("AC-603", "đệm quá 60 s: vẫn trả giá trị cũ (true/false)", q(d, 1)[0] is True and q(d, 2)[0] is False, [q(d, 1), q(d, 2)])
check("AC-603", "đệm quá 60 s: xếp đúng 1 lượt nền kiểm lại", wait_bg() and len(RUNS) == n0 + 1, RUNS[n0:])
FAIL["v"] = True
NOW["t"] += 120
n0 = len(RUNS)
read()
read()
check("AC-603", "nền lỗi: lượt poll sau trong 60 s không xếp lại (không thành vòng gọi mỗi lượt)", wait_bg() and len(RUNS) == n0 + 1, RUNS[n0:])
NOW["t"] += 601
d = read()
check("AC-603", "quá 10 phút không kiểm lại được (Q-374-5): null, «Permission not checked yet.»", q(d, 1)[:2] == (None, "Permission not checked yet.") and q(d, 2)[0] is None,
      [q(d, 1), q(d, 2)])
wait_bg()
FAIL["v"] = False

# 4. Đổi user u1 → u2: không dùng mục của u1
NOW["t"] += 61
d = read()
wait_bg()
d = read()
check("AC-603", "mốc: u1 đọc lại được (true)", q(d, 1)[0] is True, q(d, 1))
set_user("u2")
TOI["v"] = "u2"
RESP[f"{url(1)}#Ap1"] = {"submit": False, "ly_do": "You are not an approver of this step (submitter: ops)."}
d = read()
check("AC-603", "prod_user đổi u1 → u2: mục của u1 không dùng (null), xếp kiểm cho u2", C.prod_user() == "u2" and q(d, 1)[0] is None and q(d, 2)[0] is None, q(d, 1))
wait_bg()
d = read()
check("AC-603", "u2 có mục riêng theo toi của lượt nền", q(d, 1)[0] is False, q(d, 1))

# 5. learn_denied đè kết quả đọc; Refresh không xoá
RESP[f"{url(1)}#Ap1"] = {"submit": True, "ly_do": ""}
C.learn_denied(url(1), "Ap1")
NOW["t"] += 61
read()
wait_bg()
d = read()
check("AC-603", "đã học 403 rồi nền trả true: vẫn false kèm câu 403", q(d, 1)[:2] == (False, C.DENIED) and q(d, 1)[2] > 0, q(d, 1))
C.submit_rights_forget()
d = read()
check("AC-603", "submit_rights_forget (Refresh của Waiting): mục học 403 còn, mục đọc thường bỏ (null)", q(d, 1)[0] is False and q(d, 2)[0] is None, [q(d, 1), q(d, 2)])
wait_bg()
C.forget_prod()
set_user("u2")
d = read()
check("AC-603", "forget_prod (Refresh màn Jenkins, lưu token): mục học 403 vẫn còn", q(d, 1)[:2] == (False, C.DENIED), q(d, 1))
NOW["t"] += C.LEARN_TTL + 1
wait_bg()
d = read()
check("AC-603", "mục học 403 hết hạn sau 10 phút", q(d, 1)[0] is not False or q(d, 1)[1] != C.DENIED, q(d, 1))
wait_bg()

# 6. Chỉ build nonprod: không khoá quyen, không xếp gì
BUILDS["v"] = [B(9, "UAT", "nonprod"), B(8, "UAT", "nonprod")]
NOW["t"] += 1000
C.submit_rights_forget()
n0 = len(RUNS)
d = read()
time.sleep(0.1)
check("AC-603", "chỉ build nonprod: không có quyen, không xếp lượt nền", all("quyen" not in b for b in d.values()) and len(RUNS) == n0, RUNS[n0:])

# 8. Khoá đệm không chứa token (D-111), khoá theo id user
with C._rights_lock:
    dump = repr((C._rights, C._hoc, C._bay, C._hoi))
    users = {k[1] for k in C._rights if len(k) == 5} | {k[1] for k in C._hoc}
check("AC-603", "đệm quyền không chứa chuỗi token Jenkins PROD; khoá theo id user", "SECRET-TOK-603" not in dump and TOKEN not in dump and users <= {"u1", "u2"} and users, [users, dump[:300]])
check("AC-603", "luồng nền là daemon, không còn luồng quyen-duyet sau khi xong", wait_bg() and not [t for t in threading.enumerate() if t.name == "jig-quyen-duyet"],
      [t.name for t in threading.enumerate()])

# ── AC-604 (374c): check_submit lúc POST ──
wait_bg()
set_user("u2")
TOI["v"] = "u2"
FAIL["v"] = False
BUILDS["v"] = [B(1), B(2), B(3), B(5)]
NOW["t"] += 2000
RESP.update({f"{url(n)}#Ap{n}": {"submit": True, "ly_do": ""} for n in (1, 2, 3, 5)})
read()
wait_bg()
d = read()
check("AC-604", "mốc: đệm nói true cho build 1, 2, 3, 5 (u2)", all(q(d, n)[0] is True for n in (1, 2, 3, 5)), [q(d, n) for n in (1, 2, 3, 5)])

# 9. Đệm true, đọc mới false → check_submit false, đệm đổi theo
RESP[f"{url(1)}#Ap1"] = {"submit": False, "ly_do": "You are not an approver of this step (submitter: ops)."}
NOW["t"] += 5
n0 = len(RUNS)
r = WS.check_submit("pay", [(url(1), "Ap1"), (url(2), "Ap2")])
check("AC-604", "đệm true, đọc mới false: check_submit trả false kèm câu submitter (không dùng đệm cũ)",
      r.get((url(1), "Ap1")) == {"submit": False, "ly_do": "You are not an approver of this step (submitter: ops).", "luc": int(NOW["t"])}, repr(r))
check("AC-604", "cặp còn true: submit true, ly_do rỗng, luc là lần đọc mới", r.get((url(2), "Ap2")) == {"submit": True, "ly_do": "", "luc": int(NOW["t"])}, repr(r))
d = read()
check("AC-604", "đệm đổi theo lần đọc mới: lượt poll sau thấy false cho build 1, quyen_luc mới, không xếp nền (đệm tươi)",
      q(d, 1) == (False, "You are not an approver of this step (submitter: ops).", int(NOW["t"])) and q(d, 2)[0] is True and len(RUNS) == n0 + 1,
      [q(d, 1), q(d, 2), RUNS[n0:]])

# 10. Chỉ cặp đã truyền, một tiến trình con, đồng bộ ở luồng gọi, mang Project
check("AC-604", "check_submit: đúng một lệnh quyen-duyet, chỉ 2 cặp truyền vào (không build 3, 5), ở luồng gọi, mang Project, giới hạn 20 s",
      len(RUNS) == n0 + 1 and RUNS[n0][0] == ("quyen-duyet", f"{url(1)}#Ap1", f"{url(2)}#Ap2") and RUNS[n0][1] == "pay" and RUNS[n0][2] == main, RUNS[n0:])
n0 = len(RUNS)
check("AC-604", "không cặp nào: không gọi gì, trả {}", WS.check_submit("pay", []) == {} and len(RUNS) == n0, RUNS[n0:])
r = WS.check_submit("pay", [(url(2), "Ap2"), (url(2), "Ap2")])
check("AC-604", "cặp trùng gộp một", len(RUNS) == n0 + 1 and RUNS[n0][0] == ("quyen-duyet", f"{url(2)}#Ap2") and list(r) == [(url(2), "Ap2")], RUNS[n0:])

# Mục đã học 403 đè kết quả đọc mới
C.learn_denied(url(5), "Ap5")
r = WS.check_submit("pay", [(url(5), "Ap5")])
check("AC-604", "đã học 403, đọc mới trả true: check_submit vẫn false kèm câu 403", (r.get((url(5), "Ap5")) or {}).get("submit") is False
      and r[(url(5), "Ap5")]["ly_do"] == C.DENIED, repr(r))

# 11. Con quá giờ, lỗi, ném: null, không ném; đệm cũ không bị ghi
_real = runner.run
LIMITS = []


def run_timeout(*params, limit=300, project="", env=None):
    LIMITS.append(limit)
    return 124, f"Not finished after {limit} s: {' '.join(params[:3])}\n"


def run_raise(*params, limit=300, project="", env=None):
    raise OSError("boom")


def run_notready(*params, limit=300, project="", env=None):
    return 0, json.dumps({"toi": "", "san_sang": {"trang_thai": "het_han", "ly_do": "Jenkins PROD token expired. Open Setup."}, "duyet": {}})


for name, fake in (("quá giờ (124)", run_timeout), ("tiến trình con ném lỗi", run_raise), ("chưa san_sang", run_notready)):
    runner.run = fake
    try:
        r, err = WS.check_submit("pay", [(url(2), "Ap2"), (url(3), "Ap3")]), None
    except Exception as e:  # noqa: BLE001
        r, err = {}, e
    check("AC-604", f"{name}: không ném, mọi cặp submit null kèm lý do, luc 0",
          err is None and set(r) == {(url(2), "Ap2"), (url(3), "Ap3")} and all(v["submit"] is None and v["ly_do"] and v["luc"] == 0 for v in r.values()), [repr(err), repr(r)])
runner.run = _real
check("AC-604", "quá giờ: lệnh đồng bộ chạy với limit 20 s", LIMITS == [WS.CHECK_LIMIT] and WS.CHECK_LIMIT == 20, LIMITS)
d = read()
check("AC-604", "lỗi lúc POST không xoá đệm cũ: build 2 vẫn true ở lượt poll", q(d, 2)[0] is True, q(d, 2))

M.ket()

#!/usr/bin/env python3
"""jenkins_ghi_prod.py — AC-375 (FR-235, D-77) và phần Jenkins của AC-389: màn Jenkins không còn chốt phiên PROD.
Không có phiên PROD (cau/prod_session chưa đăng nhập), Jenkins PROD đã đặt địa chỉ và token: /ke-hoach, /chay, /jenkins/replay và /jenkins/rebuild
ở PROD chỉ còn đòi gõ đúng tên env và mã (qua cau/server.Handler._post thật, hàm của màn thật). Activity: việc ghi ở cụm prod mang nguon=jenkins,
Jenkins từ chối Replay (401, 403) là tu_choi; env thấp không mang nguon.
Cầu thật, skill jenkins THẬT; hai Jenkins giả trên loopback (gia_jenkins.py); lệnh ghi (gate, trigger, replay) thay bằng giả ghi lại. Không mạng ngoài 127.0.0.1.

    python3 man/jenkins/tests/jenkins_ghi_prod.py
"""
import atexit
import io
import json
import os
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gia_jenkins as GJ  # noqa: E402
import moi_truong as M  # noqa: E402

T, srv = M.dung(prefix="jig-jk-ghi-prod-")
check = M.check
prod = GJ.Gia({"PROD": {"pay": [GJ.B(3, "FAILURE", GJ.NODE_STAGES, "Unit Test", "FAILED", ["boom"], params=[("IMAGE_TAG", "abcdef01"), ("RC_TAG", "v1.0.0-rc1")])]}})
PROD = prod.start().rstrip("/") + "/"
atexit.register(prod.stop)
(T / "goc/devops.env").write_text("", encoding="utf-8")  # skill không chép mẫu devops.env (có địa chỉ PROD thật)
os.environ.update(JENKINS_PROD_URL=PROD, JENKINS_PROD_TOKEN="tester:tok-123")

import du_an  # noqa: E402
from cau import codes, routes, server  # noqa: E402
from man.jenkins.cau import jenkins as JK  # noqa: E402
from nguon.jenkins import replay as R  # noqa: E402
from nguon.jenkins import wf  # noqa: E402

G = M.G
MA = "ma-thu-ac375"
codes.save_code(MA)
codes.forget_code("test")
TT = T / "tt.jsonl"


def activity_lines() -> list[dict]:
    try:
        return [json.loads(x) for x in TT.read_text(encoding="utf-8").splitlines() if x.strip()]
    except OSError:
        return []


class H(server.Handler):
    def __init__(self, path):
        self.path = self.route = path
        self.command = "POST"
        self.wfile, self.code = io.BytesIO(), 0

    def send_response(self, code, message=None):
        self.code = code

    def send_header(self, k, v):
        pass

    def end_headers(self):
        pass


def post(path: str, d: dict) -> dict:
    h = H(routes.canonical(path))
    h._post(json.dumps(d).encode())
    return json.loads(h.wfile.getvalue() or b"{}")


# ── 0. Tiền đề: không có phiên PROD (nếu module phiên cũ còn thì nó đang từ chối PROD) ──
try:
    from cau import prod_session  # noqa: E402
    old = prod_session.gate("PROD")
    check("AC-375", "tiền đề: phiên PROD cũ đang không mở (gate cũ sẽ từ chối PROD)", bool(old and old.get("can_phien_prod")), old)
except ImportError:
    check("AC-375", "tiền đề: cau/prod_session đã gỡ (AC-367)", True)

# ── 1. Không đường nào của màn Jenkins còn nhắc phiên PROD ──
hits = []
for f in [*(G / "man/jenkins").rglob("*"), *(G / "nguon/jenkins").rglob("*"), G / "jenkins_cfm.py"]:
    if f.is_file() and f.suffix in (".py", ".js", ".css", ".html") and f.name != Path(__file__).name:
        hits += [f"{f.relative_to(G)}:{i}" for i, s in enumerate(f.read_text(encoding="utf-8", errors="replace").splitlines(), 1) if re.search(r"prod_session|Sign in to PROD", s)]
check("AC-375", "rg 'prod_session|Sign in to PROD' man/jenkins nguon/jenkins jenkins_cfm.py: không còn", not hits, hits)

RUN0, SPAWN0 = JK.runner.run, JK.owner.spawn
ran, spawned = [], []
GATE = "✅ pay  ref=v1.0.0-rc1  sha=abcdef01  →  IMAGE_TAG=abcdef01 RC_TAG=v1.0.0-rc1  |  PREPROD: SUCCESS #5\n"


def fake_run(*a, **k):
    ran.append(a)
    if a[0] == "gate":
        return 0, GATE
    if a[0] == "trigger" and "--yes" in a:
        return 0, f"build: {PROD}job/AEH/job/pay/job/{a[1]}/job/{a[2]}/4/\n"
    if a[0] == "state":
        return 0, "NONE x"
    if a[0] in ("watch", "autoapprove"):
        return 0, "done"
    if a[0] == "ket-qua":
        return 0, "SUCCESS"
    return (0, "plan") if a[0] == "trigger" else RUN0(*a, **k)


JK.runner.run = fake_run
TICK0, JK.TICK = JK.TICK, 0
JK.owner.spawn = lambda fn, *a: spawned.append((fn, a))

with du_an.scope("pay"):
    # ── 2. /ke-hoach rồi /chay ở PROD: chỉ gõ PROD và mã ──
    k = post("/ke-hoach", {"env": "PROD", "repo": ["pay:v1.0.0-rc1"]})
    check("AC-375", "/ke-hoach PROD: lập kế hoạch (không can_phien_prod)", bool(k.get("ma")) and k.get("env") == "PROD" and "can_phien_prod" not in k, k)
    code = k.get("ma") or ""
    k = post("/chay", {"ma": code, "xac_nhan": "PREPROD", "ma_xn": MA})
    check("AC-375", "/chay PROD gõ sai env: can_go_env PROD, không chạy", k.get("can_go_env") == "PROD" and not spawned, k)
    k = post("/chay", {"ma": code, "xac_nhan": "PROD", "ma_xn": "sai"})
    check("AC-375", "/chay PROD mã sai: can_ma, không chạy", k.get("can_ma") is True and not spawned, k)
    k = post("/chay", {"ma": code, "xac_nhan": "PROD", "ma_xn": MA})
    check("AC-375", "/chay PROD gõ PROD và mã đúng: bắt đầu lô, không lý do nào khác", bool(k.get("viec")) and len(spawned) == 1 and "loi" not in k, k)

    # ── 3. Lô chạy (run_batch thật, lệnh giả): Activity PROD mang nguon=jenkins; SIT không ──
    if spawned:
        fn, a = spawned.pop()
        fn(*a)
        v = JK.jobs[a[0]]
        rows = [x for x in activity_lines() if x.get("thao_tac") == "trigger" and x.get("env") == "PROD"]
        check("AC-375", "lô PROD: trigger xong, chờ duyệt (không tự approve)", v["trang_thai"] == "cho_duyet" and v["build"], v)
        check("AC-389", "Activity trigger PROD: ok, nguon=jenkins", rows[-1:] and rows[-1].get("ket_qua") == "ok" and rows[-1].get("nguon") == "jenkins", rows)
    k = post("/ke-hoach", {"env": "SIT", "repo": ["pay"]})
    k = post("/chay", {"ma": k.get("ma") or "", "xac_nhan": "SIT", "ma_xn": MA})
    if spawned:
        fn, a = spawned.pop()
        fn(*a)
    rows = [x for x in activity_lines() if x.get("thao_tac") == "trigger" and x.get("env") == "SIT"]
    check("AC-389", "Activity trigger SIT: không mang nguon", rows[-1:] and "nguon" not in rows[-1], rows)
    check("AC-389", "prod_source: PROD là jenkins, SIT/UAT không, PREPROD theo PREPROD uses (mặc định nonprod)",
          JK.prod_source("PROD") == "jenkins" and JK.prod_source("prod") == "jenkins" and JK.prod_source("SIT") is None and JK.prod_source("UAT") is None
          and JK.prod_source("PREPROD") is None)

    # ── 4. /jenkins/replay ở PROD: gõ PROD và mã; Jenkins 403 → Activity tu_choi ──
    U = PROD + "job/AEH/job/pay/job/PROD/job/pay/3/"
    RR0, FR0 = wf.replay_run, wf.find_replay
    sent = []
    answer = {"http": 200, "truoc": 4}
    wf.replay_run = lambda url, script: (sent.append(url), dict(answer))[1]
    wf.find_replay = lambda url, start: {"build": PROD + "job/AEH/job/pay/job/PROD/job/pay/5/", "so": 5}

    def plan_replay() -> str:
        c = "R" + str(len(JK.replay_plans)) + str(time.time())
        JK.replay_plans[c] = {"env": "PROD", "kieu": "replay", "het": time.time() + 600,
                              "muc": [{"url": U, "repo": "pay", "so": 3, "bo": ["SonarQube"], "script": "x", "bam": R.digest("x")}]}
        return c

    c = plan_replay()
    k = post("/jenkins/replay", {"ma": c})
    check("AC-375", "/jenkins/replay PROD không gõ env: can_go_env, không gửi", k.get("can_go_env") == "PROD" and not sent, k)
    codes.forget_code("test")  # /chay mã đúng làm cầu nhớ mã (D-15)
    k = post("/jenkins/replay", {"ma": c, "xac_nhan": "PROD"})
    check("AC-375", "/jenkins/replay PROD không mã: can_ma, không gửi", k.get("can_ma") is True and not sent, k)
    k = post("/jenkins/replay", {"ma": c, "xac_nhan": "PROD", "ma_xn": MA})
    check("AC-375", "/jenkins/replay PROD gõ PROD và mã: gửi, có build mới", sent == [U] and (k.get("ket_qua") or [{}])[0].get("moi") == 5 and "can_phien_prod" not in k, k)
    rows = [x for x in activity_lines() if x.get("thao_tac") == "trigger" and x.get("doi_tuong", "").endswith("/pay/5/")]
    check("AC-389", "Activity Replay PROD: ok, nguon=jenkins", rows[-1:] and rows[-1].get("ket_qua") == "ok" and rows[-1].get("nguon") == "jenkins", rows)
    for kieu, ma in (("quyen", "403"), ("het_han", "401")):
        answer.clear()
        answer.update(loi=f"Jenkins refused ({ma}).", kieu=kieu)
        k = post("/jenkins/replay", {"ma": plan_replay(), "xac_nhan": "PROD", "ma_xn": MA})
        last = activity_lines()[-1]
        check("AC-389", f"Replay PROD bị Jenkins từ chối {ma}: Activity tu_choi, nguon=jenkins", last.get("ket_qua") == "tu_choi" and last.get("nguon") == "jenkins"
              and (k.get("ket_qua") or [{}])[0].get("loi"), [k, last])
    answer.clear()
    answer.update(loi="Jenkins answered 500.", kieu="loi")
    post("/jenkins/replay", {"ma": plan_replay(), "xac_nhan": "PROD", "ma_xn": MA})
    check("AC-389", "Replay lỗi khác: Activity loi (không tu_choi)", activity_lines()[-1].get("ket_qua") == "loi", activity_lines()[-1])
    wf.replay_run, wf.find_replay = RR0, FR0

    # ── 5. /jenkins/rebuild ở PROD (hàm thật tới build_plan): gõ PROD và mã ──
    seen = []
    BP0, BG0 = JK.build_plan, JK.begin
    JK.build_plan = lambda env, specs, params, gated=None: (seen.append((env, specs)), {"ma": "M1", "muc": [{"ten": "pay"}]})[1]
    JK.begin = lambda c, e, x: (seen.append(("begin", e)), {"viec": "V1"})[1]
    k = post("/jenkins/rebuild", {"url": U, "ma_xn": MA})
    check("AC-375", "/jenkins/rebuild PROD không gõ env: can_go_env, không lập kế hoạch", k.get("can_go_env") == "PROD" and not seen, k)
    codes.forget_code("test")
    k = post("/jenkins/rebuild", {"url": U, "xac_nhan": "PROD"})
    check("AC-375", "/jenkins/rebuild PROD không mã: can_ma", k.get("can_ma") is True and not seen, k)
    k = post("/jenkins/rebuild", {"url": U, "xac_nhan": "PROD", "ma_xn": MA})
    check("AC-375", "/jenkins/rebuild PROD gõ PROD và mã: lập kế hoạch và bắt đầu, không can_phien_prod",
          k.get("viec") == "V1" and seen[:1] == [("PROD", ["pay:abcdef01"])] and ("begin", "PROD") in seen and "can_phien_prod" not in k, [k, seen])
    JK.build_plan, JK.begin = BP0, BG0

JK.runner.run, JK.owner.spawn, JK.TICK = RUN0, SPAWN0, TICK0
M.ket()

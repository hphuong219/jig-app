#!/usr/bin/env python3
"""jenkins_quyen.py — AC-602 (FR-235, C-PROD-2): lệnh con `quyen <env>` (Build, Replay theo job) và `quyen-duyet <url>#<id input>…` (submit theo
build) của jenkins_cfm.py, đọc bằng nguon/jenkins/quyen_doc.py. Chỉ GET, ngoài PAUSE 15 phút, chạy ready() trước; ready() có thêm id.
Skill jenkins THẬT của repo, tiến trình con thật (runner.run); Jenkins PROD giả trên loopback (gia_jenkins.py: blue, perm, an, sidebar, whoami,
admin, steps). Không mạng ngoài 127.0.0.1.

    python3 man/jenkins/tests/jenkins_quyen.py
"""
import json
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gia_jenkins as GJ  # noqa: E402
import moi_truong as M  # noqa: E402

T, srv = M.dung(prefix="jig-jk-quyen-")
check = M.check
REPOS = ("order-svc", "web", "ledger", "pay")
prod = GJ.Gia({"PROD": {r: [GJ.B(n, None, GJ.NODE_STAGES, "Approval", "PAUSED_PENDING_INPUT", ["waiting"], building=True),
                            GJ.B(n - 1, "SUCCESS", GJ.NODE_STAGES, None, None, ["ok"])][::-1] for r, n in zip(REPOS, (5, 6, 7, 8))}})
PROD = prod.start()
import atexit  # noqa: E402
atexit.register(prod.stop)
goc = T / "goc"
(goc / "devops.env").write_text("", encoding="utf-8")
os.environ.update(JENKINS_PROD_URL=PROD, JENKINS_PROD_TOKEN="tester:tok-123")

from cau import prod_access, runner  # noqa: E402


def chay(*a) -> tuple[dict, str]:
    rc, out = runner.run(*a, limit=45, project="pay")
    try:
        return json.loads(out.strip().splitlines()[-1]), out
    except (IndexError, ValueError):
        return {"rc": rc}, out


def build(repo: str, n: int) -> str:
    return f"{PROD}/job/AEH/job/pay/job/PROD/job/{repo}/{n}/"


def q(r: dict, repo: str) -> dict:
    return ((r.get("job") or {}).get(repo) or {}).get("quyen") or {}


def why(r: dict, repo: str, k: str) -> str:
    return (((r.get("job") or {}).get(repo) or {}).get("ly_do") or {}).get(k) or ""


def reset() -> None:
    prod.calls.clear()
    prod.blue, prod.perm, prod.an, prod.cat_tree, prod.sidebar, prod.admin, prod.steps = True, {}, set(), False, "cu", False, {}
    prod.whoami = {"name": "tester", "authorities": ["authenticated"]}
    prod.me, prod.cam = 200, set()


def side_effect_free(ten: str) -> None:
    """Ca 11: không POST, không GET …/build hay …/buildWithParameters (Jenkins cũ chạy build bằng GET)."""
    bad = [c for c in prod.calls if c[0] != "GET" or c[1].rstrip("/").endswith(("/build", "/buildWithParameters"))]
    check("AC-602", f"{ten}: chỉ GET, không GET …/build, …/buildWithParameters", not bad and prod.calls, bad or prod.calls)


# Ca 1: đường A, A có Build không Configure, B không Build
reset()
prod.perm = {"order-svc": {"start": True, "configure": False}, "web": {"start": False, "configure": False}}
r, out = chay("quyen", "PROD")
check("AC-602", "ca 1 đường A: duong A, toi = id của /me", r.get("duong") == "A" and r.get("toi") == "tester", (r, out[-400:]))
check("AC-602", "ca 1: order-svc build true, replay false; web build false", q(r, "order-svc") == {"build": True, "replay": False} and q(r, "web").get("build") is False, r.get("job"))
check("AC-602", "ca 1: lý do cạnh quyền false (cannot build / cannot replay), true thì rỗng", "cannot build" in why(r, "web", "build") and "replay" in why(r, "order-svc", "replay")
      and why(r, "order-svc", "build") == "", r.get("job"))
check("AC-602", "ca 1: pay mặc định có cả hai", q(r, "pay") == {"build": True, "replay": True}, r.get("job"))
check("AC-602", "ca 1: luc, luc_ms, x_jenkins", isinstance(r.get("luc"), int) and isinstance(r.get("luc_ms"), int) and r.get("x_jenkins") == prod.x_jenkins, r)
side_effect_free("ca 1")
folder = [c for c in prod.calls if c[1].endswith("/pipelines/PROD/pipelines/")]
check("AC-602", "ca 1: một lượt GET thư mục cha cho cả bốn job", len(folder) == 1, prod.calls)

# Ca 2: job ẩn (thiếu Job/Read); tree cắt permissions thì gọi lại một lần không tree
reset()
prod.an, prod.cat_tree = {"ledger"}, True
r, out = chay("quyen", "PROD")
check("AC-602", "ca 2: ledger ẩn → build false, replay false, «cannot see»", q(r, "ledger") == {"build": False, "replay": False} and "cannot see" in why(r, "ledger", "build"), (r, out[-300:]))
folder = [c for c in prod.calls if c[1].endswith("/pipelines/PROD/pipelines/")]
check("AC-602", "ca 2: tree cắt permissions → gọi lại đúng một lần, quyền vẫn đọc được", len(folder) == 2 and q(r, "web") == {"build": True, "replay": True}, (prod.calls, r.get("job")))
side_effect_free("ca 2")

# Ca 3: đường B (không Blue Ocean), thanh bên bản cũ và bản mới
for kind in ("cu", "moi"):
    reset()
    prod.blue, prod.sidebar = False, kind
    prod.perm = {"order-svc": {"start": True, "configure": True}, "web": {"start": False, "configure": False}}
    r, out = chay("quyen", "PROD")
    check("AC-602", f"ca 3 đường B ({kind}): duong B; order-svc build true, replay true", r.get("duong") == "B" and q(r, "order-svc") == {"build": True, "replay": True}, (r, out[-300:]))
    check("AC-602", f"ca 3 ({kind}): web có thanh bên mà không có liên kết → false cả hai", q(r, "web") == {"build": False, "replay": False}, r.get("job"))
    side_effect_free(f"ca 3 ({kind})")

# Ca 4: không lộ — HTML không nhận ra thanh bên → mọi quyền null kèm «Permission not checked»
reset()
prod.blue, prod.sidebar = False, "la"
r, out = chay("quyen", "PROD")
check("AC-602", "ca 4: mọi job null", all(q(r, x) == {"build": None, "replay": None} for x in REPOS), (r, out[-300:]))
check("AC-602", "ca 4: câu «Permission not checked»", all(why(r, x, "build").startswith("Permission not checked") for x in REPOS), r.get("job"))
side_effect_free("ca 4")

# Ca 5–8, 15: quyen-duyet đường A
reset()
prod.steps = {"PROD/order-svc#5": {"id": "Deploy-prod", "submitter": "release-leads"}, "PROD/web#6": {"id": "Approve", "submitter": "ops-admins, someone"},
              "PROD/pay#8": {"id": "Go", "submitter": None}}
k5, k6, k8 = build("order-svc", 5) + "#Deploy-prod", build("web", 6) + "#Approve", build("pay", 8) + "#Go"


def duyet(*keys) -> dict:
    r, out = chay("quyen-duyet", *keys)
    return r if "duyet" in r else {"duyet": {}, "out": out[-400:]}


d = duyet(k5)
check("AC-602", "ca 5: submitter nhóm G, user ngoài G, không admin → submit false", (d["duyet"].get(k5) or {}).get("submit") is False, d)
check("AC-602", "ca 5: lý do nêu submitter", "release-leads" in ((d["duyet"].get(k5) or {}).get("ly_do") or ""), d)
side_effect_free("ca 5")
prod.whoami = {"name": "tester", "authorities": ["authenticated", "Release-Leads"]}
d = duyet(k5)
check("AC-602", "ca 6: user thuộc nhóm (không phân biệt hoa thường) → true", (d["duyet"].get(k5) or {}).get("submit") is True, d)
prod.whoami = {"name": "tester", "authorities": ["authenticated"]}
prod.admin = True
d = duyet(k5)
check("AC-602", "ca 7: admin → true", (d["duyet"].get(k5) or {}).get("submit") is True, d)
prod.admin = False
prod.perm = {"pay": {"start": False, "configure": True}}
d = duyet(k8)
check("AC-602", "ca 8: không submitter, job không Build → false «cannot build»", (d["duyet"].get(k8) or {}).get("submit") is False and "cannot build" in d["duyet"][k8].get("ly_do", ""), d)
prod.perm = {}
d = duyet(k8)
check("AC-602", "ca 8: không submitter, job có Build → true", (d["duyet"].get(k8) or {}).get("submit") is True, d)
prod.whoami = {"name": "tester", "authorities": ["authenticated", "ops-admins"]}
prod.calls.clear()
d = duyet(k5, k6)
check("AC-602", "ca 15: hai build, một submitter chứa nhóm của user → true, một không → false; khoá đúng url#id",
      set(d["duyet"]) == {k5, k6} and d["duyet"][k6].get("submit") is True and d["duyet"][k5].get("submit") is False, d)
side_effect_free("ca 15")
d = duyet(build("order-svc", 5) + "#Other")
check("AC-602", "id input không khớp bước đang chờ → null", (d["duyet"].get(build("order-svc", 5) + "#Other") or {}).get("submit") is None, d)

# Ca 9: đường B không đọc được submitter → null
reset()
prod.blue = False
prod.steps = {"PROD/order-svc#5": {"id": "Deploy-prod", "submitter": "release-leads"}}
d = duyet(k5)
check("AC-602", "ca 9: đường B → submit null, «Permission not checked»", (d["duyet"].get(k5) or {}).get("submit") is None
      and d["duyet"][k5].get("ly_do", "").startswith("Permission not checked"), d)

# Ca 12: chưa sẵn sàng (/me 401) → chỉ /me, job rỗng
reset()
prod.me = 401
r, out = chay("quyen", "PROD")
check("AC-602", "ca 12: /me 401 → toi rỗng, job {}, san_sang het_phien", r.get("job") == {} and r.get("toi") == "" and (r.get("san_sang") or {}).get("trang_thai") == "het_phien", (r, out[-300:]))
check("AC-602", "ca 12: không gọi gì ngoài /me", [c[1] for c in prod.calls] == ["/me/api/json"], prod.calls)
prod.calls.clear()
d, out = chay("quyen-duyet", k5)
check("AC-602", "ca 12: quyen-duyet /me 401 → duyet {}, chỉ /me", d.get("duyet") == {} and [c[1] for c in prod.calls] == ["/me/api/json"], (d, prod.calls))

# Env nonprod: không áp dụng, không gọi Jenkins PROD
reset()
r, out = chay("quyen", "SIT")
check("AC-602", "quyen SIT: ap_dung false, job {}, 0 lời gọi PROD", r.get("ap_dung") is False and r.get("job") == {} and not prod.calls, (r, out[-300:]))

# Ca 13: PAUSE 15 phút đang ghi 403 cho cụm PROD: quyen vẫn gọi Jenkins, không trả «paused»
import jig_cfg  # noqa: E402
reset()
pause = jig_cfg.ROOT / "jenkins-tam-ngung.json"
pause.write_text(json.dumps({PROD: {"den": time.time() + 900, "ma": 403}}), encoding="utf-8")
r, out = chay("quyen", "PROD")
check("AC-602", "ca 13: tạm ngừng 403 đang ghi → quyen vẫn đọc (duong A, job đủ bốn), không JIG_LOI, không «paused»",
      r.get("duong") == "A" and set(r.get("job") or {}) == set(REPOS) and "JIG_LOI" not in out and "paused" not in out, (r, out[-300:]))
check("AC-602", "ca 13: có gọi thư mục PROD (không bị giữ)", any(c[1].endswith("/pipelines/PROD/pipelines/") for c in prod.calls), prod.calls)
pause.write_text(json.dumps({PROD: {"den": time.time() + 900, "ma": 403}}), encoding="utf-8")
prod.blue = False
d = duyet(k5)
check("AC-602", "ca 13: quyen-duyet cũng chạy khi tạm ngừng", k5 in d["duyet"] and "paused" not in json.dumps(d), d)

# Ca 13b: quyen ngoài PAUSE cả chiều ghi — thư mục PROD 403 không ghi tạm ngừng (lệnh bang sau đó vẫn đọc PROD)
reset()
pause.write_text("{}", encoding="utf-8")
prod.cam = {"PROD"}
r, out = chay("quyen", "PROD")
check("AC-602", "ca 13b: thư mục 403 → mọi job false «cannot see»", all(q(r, x) == {"build": False, "replay": False} for x in REPOS), (r, out[-300:]))
check("AC-602", "ca 13b: 403 của quyen không ghi tạm ngừng cụm PROD", PROD not in json.loads(pause.read_text(encoding="utf-8") or "{}"), pause.read_text(encoding="utf-8"))

# Ca 16: ready() in id; prod_access chuẩn hoá bỏ id
reset()
r, out = chay("kiem", "san_sang")
check("AC-602", "ca 16: kiem san_sang có id = id của /me", r.get("trang_thai") == "san_sang" and r.get("id") == "tester", (r, out[-300:]))
kept = prod_access.put("", "jenkins", r)
check("AC-602", "ca 16: prod_access.put không giữ id (đúng tập KHOA)", "id" not in kept and set(kept) == set(prod_access.KHOA), kept)
prod_access.forget("jenkins")
check("AC-602", "không lộ token ở đầu ra", "tok-123" not in out, out[-200:])

# ── AC-605 (374d, D-112, Q-374-3, Q-374-5): quyền theo job đệm ở cầu (client.job_rights), kiểm nền `quyen <env>` (tiến trình con thật),
# học 403 ở run_batch và replay_begin; Refresh (forget_prod, fresh) không xoá mục đã học ──
import du_an  # noqa: E402
from man.jenkins import cau as MC  # noqa: E402
from man.jenkins.cau import jenkins as JK  # noqa: E402
from nguon.jenkins import client as C  # noqa: E402
from nguon.jenkins import replay as RP  # noqa: E402
from nguon.jenkins import wf  # noqa: E402


def bg_done(timeout: float = 30) -> bool:
    end = time.time() + timeout
    while time.time() < end:
        with C._rights_lock:
            if not any(len(k) == 5 and k[2] == "job" for k in C._bay):
                return True
        time.sleep(0.05)
    return False


def jq(r: dict, repo: str) -> dict:
    return ((r.get("job") or {}).get(repo) or {}).get("quyen") or {}


def jwhy(r: dict, repo: str, k: str) -> str:
    return (((r.get("job") or {}).get(repo) or {}).get("ly_do") or {}).get(k) or ""


reset()
pause.write_text("{}", encoding="utf-8")
prod.perm = {"order-svc": {"start": True, "configure": False}, "web": {"start": False, "configure": False}}
C.forget_prod()
C.prod_ready("", fresh=True)
check("AC-605", "tiền đề: C-PROD-1 san_sang, prod_user = id của /me", C.prod_user() == "tester", C._prod)
with du_an.scope("pay"):
    prod.calls.clear()
    t0 = time.time()
    r = C.job_rights("", "PROD")
    check("AC-605", "đệm trống: trả ngay (không chờ Jenkins), job {} (trang coi là null), kiem_quyen true", r.get("job") == {} and r.get("kiem_quyen") is True
          and time.time() - t0 < 1, (r, time.time() - t0))
    r2 = C.job_rights("", "PROD")
    check("AC-605", "gọi lại trong lúc nền chạy: không xếp lượt thứ hai (single-flight)", bg_done() and len([c for c in prod.calls if c[1].endswith("/pipelines/PROD/pipelines/")]) == 1, prod.calls)
    r = C.job_rights("", "PROD")
    check("AC-605", "sau nền: order-svc build true replay false; web build false kèm lý do; duong A; quyen_luc > 0; kiem_quyen false",
          jq(r, "order-svc") == {"build": True, "replay": False} and jq(r, "web").get("build") is False and "cannot build" in jwhy(r, "web", "build")
          and r.get("duong") == "A" and r.get("quyen_luc", 0) > 0 and r.get("kiem_quyen") is False, r)
    n = len(prod.calls)
    C.job_rights("", "PROD")
    time.sleep(0.3)
    check("AC-605", "đệm còn mới (< 60 s): không gọi Jenkins", len(prod.calls) == n and bg_done(), prod.calls[n:])
    check("AC-605", "khoá đệm không chứa token (D-111)", not any("tok-123" in json.dumps(k, default=str) for k in list(C._rights) + list(C._hoc)), list(C._rights))

    # Ca 10: run_batch PROD, Jenkins PROD trả 403 lúc trigger order-svc → lần job_rights sau order-svc build false kèm câu 403; Activity tu_choi
    RUN0 = JK.runner.run
    GLINE = "✅ order-svc  ref=v1  sha=abc  →  IMAGE_TAG=abc RC_TAG=v1  |  PREPROD: SUCCESS #5\n"
    trig = []

    def fake_run(*a, **k):
        if a and a[0] == "gate":
            return 0, GLINE
        if a and a[0] == "trigger":
            trig.append(a)
            return 1, f"ERROR: HTTP 403 Forbidden on POST {PROD.rstrip('/')}/job/AEH/job/pay/job/{a[1]}/job/{a[2]}/buildWithParameters\n"
        return RUN0(*a, **k)

    def batch(env: str, repo: str) -> dict:
        code = "AC605-" + env + repo
        JK.jobs[code] = {"du_an": "pay", "trang_thai": "dang_chay", "log": "", "build": [], "env": env, "repo": [repo], "luc": "x"}
        JK.job_lock.acquire(blocking=False)
        JK.runner.run = fake_run
        try:
            JK.run_batch(code, {"env": env, "specs": [f"{repo}:v1"], "muc": [{"ten": repo, "params": ["IMAGE_TAG=abc"], "gate": ["IMAGE_TAG=abc", "RC_TAG=v1"], "dich": ""}]})
        finally:
            JK.runner.run = RUN0
        return JK.jobs[code]

    v = batch("PROD", "order-svc")
    r = C.job_rights("", "PROD")
    check("AC-605", "ca 10: trigger PROD 403 → lô dừng, lần job_rights sau order-svc build false, lý do 403",
          v["trang_thai"] == "loi" and trig and jq(r, "order-svc").get("build") is False and "403" in jwhy(r, "order-svc", "build"), (v, r.get("job")))
    rows = [json.loads(x) for x in (T / "tt.jsonl").read_text(encoding="utf-8").splitlines() if x.strip()]
    check("AC-605", "ca 10: Activity trigger PROD tu_choi, nguon=jenkins", rows and rows[-1].get("ket_qua") == "tu_choi" and rows[-1].get("nguon") == "jenkins", rows[-1:])
    check("AC-605", "ca 10: job khác (pay) không bị đè", jq(r, "pay") == {"build": True, "replay": True}, r.get("job"))
    C.forget_prod()
    C.prod_ready("", fresh=True)
    r = C.job_rights("", "PROD", fresh=True)
    bg_done()
    r = C.job_rights("", "PROD")
    check("AC-605", "Refresh (forget_prod + fresh) rồi đọc lại Jenkins (build true): mục học 403 vẫn đè → order-svc build false",
          jq(r, "order-svc").get("build") is False and "403" in jwhy(r, "order-svc", "build") and r.get("quyen_luc", 0) > 0, r.get("job"))
    hoc0 = dict(C._hoc)
    v = batch("UAT", "web")
    check("AC-605", "403 ở env nonprod: không học (không đụng quyền Jenkins PROD)", v["trang_thai"] == "loi" and C._hoc == hoc0, [k for k in C._hoc if k not in hoc0])

    # replay_begin: Replay bị 403 → replay của job false; Retrigger Helm bị 403 → build false
    U = PROD.rstrip("/") + "/job/AEH/job/pay/job/PROD/job/pay/3/"
    RR0, RS0 = wf.replay_run, wf.restart_run
    wf.replay_run = lambda url, script: {"loi": "Jenkins refused (403).", "kieu": "quyen"}
    wf.restart_run = lambda url, stage: {"loi": "Jenkins refused (403).", "kieu": "quyen"}
    try:
        JK.replay_plans["R605"] = {"env": "PROD", "kieu": "replay", "het": time.time() + 600, "muc": [{"url": U, "repo": "pay", "so": 3, "bo": ["SonarQube"], "script": "x", "bam": RP.digest("x")}]}
        k = JK.replay_begin("R605", "replay")
        r = C.job_rights("", "PROD")
        check("AC-605", "replay_begin 403 (Replay): pay replay false kèm câu 403, build giữ true", (k.get("ket_qua") or [{}])[0].get("loi") and jq(r, "pay") == {"build": True, "replay": False}
              and "refused to replay" in jwhy(r, "pay", "replay"), [k, r.get("job")])
        JK.replay_plans["H605"] = {"env": "PROD", "kieu": "helm", "het": time.time() + 600, "muc": [{"url": U, "repo": "ledger", "so": 3, "bo": ["Checkout"], "stage": "Helm Deploy"}]}
        JK.replay_begin("H605", "helm")
        r = C.job_rights("", "PROD")
        check("AC-605", "replay_begin 403 (Retrigger Helm): ledger build false", jq(r, "ledger").get("build") is False, r.get("job"))
    finally:
        wf.replay_run, wf.restart_run = RR0, RS0

    # Q-374-5: quá 10 phút chưa kiểm lại được → null (mục đọc và mục học đều hết hạn), xếp kiểm nền
    real = C._now
    C._now = lambda: time.time() + 601
    try:
        with C._rights_lock:
            C._hoi.clear()
        prod.me = 500  # kiểm nền hỏng: không ghi gì
        r = C.job_rights("", "PROD")
        check("AC-605", "Q-374-5: quá 600 s → job {} (null), quyen_luc 0, có kiểm nền", r.get("job") == {} and r.get("quyen_luc") == 0 and r.get("kiem_quyen") is True, r)
        bg_done()
    finally:
        C._now = real
        prod.me = 200

    # Đường /jenkins/quyen?env=PROD: san_sang thì có job, duong, kiem_quyen; nonprod không có job
    C.forget_prod()
    prod_access.forget("jenkins")
    end, r = time.time() + 20, {}
    while time.time() < end:
        r = MC.ready({"env": ["PROD"]})
        if (r.get("san_sang") or {}).get("trang_thai") == "san_sang" and "job" in r and not r.get("kiem_quyen"):
            break
        time.sleep(0.2)
    check("AC-605", "/jenkins/quyen?env=PROD san_sang: có job (order-svc build false đã học), duong, kiem_quyen",
          jq(r, "order-svc").get("build") is False and r.get("duong") == "A" and "kiem_quyen" in r, r)
    r = MC.ready({"env": ["UAT"]})
    check("AC-605", "/jenkins/quyen?env=UAT: ap_dung false, không job", r.get("ap_dung") is False and "job" not in r, r)
bg_done()

M.ket()

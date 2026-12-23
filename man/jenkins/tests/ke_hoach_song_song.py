#!/usr/bin/env python3
"""ke_hoach_song_song.py — AC-690 (FR-313): Check gate and build plan gom và song song.
Gate một tiến trình con (spec song song), kế hoạch một tiến trình con `ke-hoach-doc` (repo song song, mỗi repo tham-so → trigger chạy thử → state);
log, chan, ly_do, muc y từng byte bản tuần tự (bản cũ chép ở cu_build_plan, gate cũ chạy jenkins_cfm với gate_par tắt).
Cầu thật (man/jenkins/cau), jenkins_cfm.py thật, skill jenkins THẬT của repo; Jenkins và GitLab giả trên loopback, trễ mỗi lời gọi, ghi mốc giờ.
«Vòng» = cụm mốc bắt đầu phía dịch vụ giả (mốc cách đầu cụm > nửa trễ là cụm mới), không đo thời gian tổng (D-124). Không mạng ngoài 127.0.0.1.

    python3 man/jenkins/tests/ke_hoach_song_song.py         # test
    python3 man/jenkins/tests/ke_hoach_song_song.py --do    # in thêm giây trước/sau (10 repo, trễ 0,15 s) để ghi do.md
"""
from __future__ import annotations

import atexit
import base64
import json
import math
import os
import shutil
import sys
import tempfile
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
DO = "--do" in sys.argv
T = Path(tempfile.mkdtemp(prefix="jig-kh-"))
atexit.register(shutil.rmtree, T, ignore_errors=True)

REPOS = [f"r{i:02d}" for i in range(1, 11)]
SHA = {r: f"abcd{i:04x}" for i, r in enumerate(REPOS, 1)}
AUTH_JK = "Basic " + base64.b64encode(b"tester:tok-123").decode()
PAT = "glpat-test-1234"
REF = "v1.0.0-rc1"
LOG: list = []  # [bắt đầu, xong, máy, phương thức, đường kèm query, mã]
LOG_K = threading.Lock()


def build(so: int, kq: str, repo: str, env: str, rc: str = REF) -> dict:
    return {"number": so, "url": f"{JK_URL}/job/AEH/job/pay/job/{env}/job/{repo}/{so}/", "result": kq, "building": False, "displayName": f"#{so}", "timestamp": 1,
            "actions": [{"parameters": [{"name": "IMAGE_TAG", "value": SHA[repo]}, {"name": "RC_TAG", "value": rc}]}, {"causes": [{"userId": "lan", "userName": "Lan"}]}]}


class May:
    """Một máy giả (Jenkins hay GitLab). ma: {chuỗi con của đường: mã} luôn trả mã đó; mot_lan: như ma nhưng chỉ lần đầu."""

    def __init__(self, kind: str):
        self.kind, self.cham, self.ma, self.mot_lan, self.defs, self.builds = kind, 0.0, {}, {}, {}, {}
        may = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def send(self, code: int, body) -> int:
                b = json.dumps(body).encode()
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)
                return code

            def do_GET(self):
                c = [time.monotonic(), None, may.kind, "GET", self.path, None]  # ghi trước khi trả lời: bên gọi nhận xong là đã có dòng
                with LOG_K:
                    LOG.append(c)
                if may.cham:
                    time.sleep(may.cham)
                c[1], c[5] = time.monotonic(), may.answer(self, c)

            def do_POST(self):
                c = [time.monotonic(), None, may.kind, "POST", self.path, 500]
                with LOG_K:
                    LOG.append(c)
                c[1] = time.monotonic()
                self.send(500, {"message": "no POST in a plan"})

        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), H)
        self.httpd.daemon_threads = True
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.httpd.server_address[1]}"
        atexit.register(self.httpd.shutdown)

    def answer(self, h, c: list) -> int:
        """Mã HTTP ghi vào dòng nhật ký c trước khi gửi thân."""
        goc = h.send

        def send(code: int, body) -> int:
            c[5] = code
            return goc(code, body)
        h.send = send
        path = h.path.split("?")[0]
        for k, v in list(self.mot_lan.items()):
            if k in path:
                del self.mot_lan[k]
                return h.send(v, {"message": "once"})
        for k, v in self.ma.items():
            if k in path:
                return h.send(v, {"message": "rule"})
        if self.kind == "jk":
            if h.headers.get("Authorization") != AUTH_JK:
                return h.send(401, {"message": "no auth"})
            p = path.split("/")  # /job/AEH/job/pay/job/<env>/job/<repo>/api/json
            if len(p) == 11 and p[1:6:2] == ["job"] * 3 and p[9:] == ["api", "json"]:
                env, repo = p[6], p[8]
                tree = urllib.parse.parse_qs(urllib.parse.urlparse(h.path).query).get("tree", [""])[0]
                if "parameterDefinitions" in tree:
                    return h.send(200, {"property": [{"_class": "x"}, {"parameterDefinitions": [{"name": n} for n in self.defs.get((env, repo), ["IMAGE_TAG", "RC_TAG"])]}]})
                return h.send(200, {"builds": self.builds.get((env, repo), [])})
            return h.send(404, {"message": "not found"})
        if h.headers.get("PRIVATE-TOKEN") != PAT:
            return h.send(401, {"message": "401 Unauthorized"})
        p = path.split("/")  # /api/v4/projects/aeh%2Fpay%2Fr01/repository/(tags|commits)/<ref>
        if len(p) == 8 and p[1:4] == ["api", "v4", "projects"] and p[5] == "repository":
            repo = urllib.parse.unquote(p[4]).rsplit("/", 1)[-1]
            if repo in SHA:
                return h.send(200, {"commit": {"short_id": SHA[repo]}} if p[6] == "tags" else {"short_id": SHA[repo]})
        return h.send(404, {"message": "404 Not Found"})


JKM, GLM = May("jk"), May("gl")
JK_URL = JKM.url
for r in REPOS:
    JKM.builds[("SIT", r)] = [build(5, "SUCCESS", r, "SIT")]
JKM.builds[("UAT", "r01")] = [build(3, "SUCCESS", "r01", "UAT")]  # đã có build SUCCESS với tag này: trung
JKM.builds[("UAT", "r05")] = [build(4, "FAILURE", "r05", "UAT")]
JKM.defs[("UAT", "r02")] = ["RC_TAG"]  # job web chỉ khai RC_TAG: kế hoạch bỏ IMAGE_TAG

goc = T / "goc"
(goc / ".skills").mkdir(parents=True)
shutil.copytree(G / "bo-skill/jenkins", goc / ".skills/jenkins")
(goc / "du-an.json").write_text(json.dumps({"dang": "pay", "ds": [{"ma": "pay", "ten": "Pay", "sm_tag": "pay", "doi_chieu": False, "gitlab_nhom": "aeh/pay", "envs": ["SIT", "UAT"],
                                                                 "repos": {r: {"nhom": "svc", "jenkins": "AEH/pay/{env}/" + r, "gitlab": "aeh/pay/" + r} for r in REPOS}}]}), encoding="utf-8")
for k in ("JENKINS_PROD_URL", "ARGO_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "JENKINS_PROD_TOKEN", "JIG_DU_AN", "CAU_JENKINS_PY"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(goc), JENKINS_NONPROD_URL=JKM.url, JENKINS_NONPROD_TOKEN="tester:tok-123", GITLAB_URL=GLM.url, GITLAB_PAT=PAT,
                  JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), NO_PROXY="127.0.0.1")

import cai_dat  # noqa: E402
import du_an  # noqa: E402

from cau import config, owner, runner  # noqa: E402
from man.jenkins.cau import jenkins as JK  # noqa: E402
from nguon.jenkins import client as CJ  # noqa: E402

sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:1500]))
    sai += not ok


# Gate cũ (tuần tự): jenkins_cfm thật với gate_par tắt. Đếm need() theo khoá ở tệp NEED_LOG (gate: khi thoát; ke-hoach-doc: sau plan_read).
BOC = T / "jk_boc.py"
BOC.write_text(f"""import atexit, json, os, sys
sys.path.insert(0, {str(G)!r})
sys.argv[0] = {str(G / "jenkins_cfm.py")!r}
import jenkins_cfm as K
dem = {{}}
_need = K.J.need
def need(key, *a, **k):
    dem[key] = dem.get(key, 0) + 1
    return _need(key, *a, **k)
K.J.need = need
def ghi():
    if os.environ.get("NEED_LOG"):
        open(os.environ["NEED_LOG"], "w").write(json.dumps(dem))
atexit.register(ghi)
_pr = K.plan_read
def plan_read(*a):
    try:
        _pr(*a)
    finally:
        ghi()
K.plan_read = plan_read
if os.environ.get("GATE_CU"):
    K._GATE = None
try:
    K.main_entry()
except K.WrongCluster as e:
    print(K.error_kind(e), file=sys.stderr)
    sys.exit(1)
""", encoding="utf-8")
JK_THAT = runner.JK


def cu_run(*a, limit: int = 300):
    """runner.run của bản cũ: gate chạy tuần tự (gate_par tắt), lệnh khác như cũ."""
    if a[0] != "gate":
        return runner.run(*a, limit=limit)
    runner.JK = str(BOC)
    os.environ["GATE_CU"] = "1"
    try:
        return runner.run(*a, limit=limit)
    finally:
        runner.JK = JK_THAT
        os.environ.pop("GATE_CU", None)


def cu_job_takes(env, repo, params):
    rc, out = cu_run("tham-so", env, repo, limit=30)
    try:
        names = set(json.loads(out.strip().splitlines()[-1])) if rc == 0 else None
    except (IndexError, ValueError, TypeError):
        names = None
    kept = [p for p in params if p.split("=", 1)[0] in names] if names else params
    return kept or params


def cu_build_plan(env, line, param_swap, gated=None):
    """build_plan của release/2.4.4 trước AC-690 (053f9f1), sau các bước kiểm đầu vào (không đổi): 1 + 3n tiến trình con nối tiếp."""
    specs = [s.strip() for s in line if s.strip()]
    if env in du_an.NOT_APPROVABLE:
        log, item = "SIT has no gate: building HEAD main.\n", [(s, []) for s in specs]
    else:
        rc, log = cu_run("gate", env, *specs)
        item = [(name, p.split()) for name, p in JK.GATE_LINE.findall(log)]
        if rc != 0 or len(item) != len(specs):
            return {"chan": True, "log": log, "ly_do": "Gate not passed. Nothing is triggered until every repo passes the gate."}
    items = []
    for name, root in item:
        params = param_swap or cu_job_takes(env, name, root)
        checked = {p.split("=", 1)[1] for p in root}
        is_value = [p for p in param_swap if env not in du_an.NOT_APPROVABLE and p.split("=", 1)[1] not in checked
                    and (gated is None or (p.split("=", 1)[0] in gated and p.split("=", 1)[1]))]
        if is_value:
            return {"chan": True, "log": log, "ly_do": f"{name}: {', '.join(is_value)} is not a value the gate checked. Params can change the name, not the tag."}
        rc, out = cu_run("trigger", env, name, *params)
        log += "\n" + out
        if rc != 0:
            return {"chan": True, "log": log, "ly_do": f"{name}: the job rejected these params. See the actual param list above."}
        target = next((p.split("=", 1)[1] for k in ("RC_TAG", "IMAGE_TAG") for p in params if p.startswith(k + "=") and p.split("=", 1)[1]), "")
        _, status = cu_run("state", env, name, *([target] if target else []))
        log += status
        duplicate = bool(target) and status.split(" ", 1)[0] == "SUCCESS"
        items.append({"ten": name, "params": params, "dich": target, "gate": root, "trung": duplicate})
    return {"ma": "x", "env": env, "muc": items, "log": log, "duyet_tu_dong": env in JK.AUTO_APPROVE and env not in du_an.MANUAL_APPROVE, "co_ma": config.CODE_FILE.is_file()}


CON: list = []
_child = runner.child_run


def dem_con(cmd, *a, **k):
    CON.append([str(x) for x in cmd[2:4]])
    return _child(cmd, *a, **k)


runner.child_run = dem_con


def moi(env, line, swap=(), gated=None) -> tuple[dict, list, list]:
    """build_plan mới: (kết quả, lời gọi tới dịch vụ giả, tiến trình con)."""
    CON.clear()
    n = len(LOG)
    with du_an.scope("pay"):
        k = JK.build_plan(env, list(line), list(swap), gated)
    time.sleep(0.02)  # mốc xong của lời gọi cuối
    return k, LOG[n:], list(CON)


def cu(env, line, swap=(), gated=None) -> tuple[dict, list]:
    n = len(LOG)
    with du_an.scope("pay"):
        k = cu_build_plan(env, list(line), list(swap), gated)
    time.sleep(0.02)
    return k, LOG[n:]


def bo_ma(k: dict) -> dict:
    return {x: v for x, v in k.items() if x != "ma"}


def golden(ma: str, ten: str, env, line, swap=(), gated=None, pre=None):
    """pre: dựng lại điều kiện của dịch vụ giả trước mỗi bản (luật một lần)."""
    (pre or (lambda: None))()
    a, ga, con = moi(env, line, swap, gated)
    (pre or (lambda: None))()
    b, gb = cu(env, line, swap, gated)
    check(ma, ten + ": muc, log, chan, ly_do y từng byte bản tuần tự", bo_ma(a) == bo_ma(b), {"moi": bo_ma(a), "cu": bo_ma(b)})
    return a, ga, con, b, gb


def vong(calls: list) -> int:
    """Số vòng = chuỗi dài nhất các lời gọi nối nhau (lời gọi sau bắt đầu khi lời gọi trước đã xong), theo mốc phía dịch vụ giả.
    Không tính thời gian máy khách giữa hai lời gọi (dựng parser, GIL), nên không phụ thuộc máy chậm hay nhanh; tuần tự n lời gọi là n vòng."""
    xs = sorted((c[0], c[1]) for c in calls)
    dai: list = []
    for i, (s, _) in enumerate(xs):
        dai.append(1 + max((dai[j] for j in range(i) if xs[j][1] <= s), default=0))
    return max(dai, default=0)


def cmd_con(*a, env: dict | None = None) -> tuple:
    """Chạy thẳng jenkins_cfm (bọc đếm need) ngoài cầu: xem stdout thô, stderr, số lần need()."""
    import subprocess
    nl = T / "need.json"
    nl.unlink(missing_ok=True)
    p = subprocess.run([sys.executable, str(BOC), *a], cwd=str(G), capture_output=True, text=True, timeout=120,
                       env={**os.environ, "JIG_DU_AN": "pay", "NEED_LOG": str(nl), **(env or {})})
    return p.returncode, p.stdout, p.stderr, (json.loads(nl.read_text()) if nl.is_file() else None)


UAT = [f"{r}:{REF}" for r in REPOS]
plan_path = lambda c: "/job/UAT/" in c[4]  # noqa: E731  lời gọi của kế hoạch UAT (gate đọc SIT và GitLab)
gate_path = lambda c: c[2] == "gl" or "/job/SIT/" in c[4]  # noqa: E731
tu_choi = lambda calls: [c for c in calls if c[5] in (401, 403)]  # noqa: E731

# ── 1. Số tiến trình con, số GET mỗi repo, số vòng (10 repo UAT), không POST. Trễ 0,3 s: lệch giữa các luồng cùng vòng (dựng parser
# của skill theo GIL) phải lớn hơn trễ mới làm chuỗi dài thêm. --do đo giây ở trễ 0,15 s như PRD.
T0 = 0.3
JKM.cham = GLM.cham = T0
k, calls, con = moi("UAT", UAT)
check("AC-690", "10 repo UAT: kế hoạch lập được, đủ 10 mục đúng thứ tự", bool(k.get("ma")) and [m["ten"] for m in k.get("muc") or []] == REPOS, k)
check("AC-690", "≤ 2 tiến trình con (gate, ke-hoach-doc)", con == [["gate", "UAT"], ["ke-hoach-doc", "UAT"]], con)
per = {r: len([c for c in calls if plan_path(c) and f"/job/{r}/" in c[4]]) for r in REPOS}
check("AC-690", "≤ 3 GET mỗi repo trong kế hoạch (tham-so, trigger chạy thử, state)", all(v <= 3 for v in per.values()) and sum(per.values()) == 30, per)
vg, vk, tran = vong([c for c in calls if gate_path(c)]), vong([c for c in calls if plan_path(c)]), math.ceil(len(REPOS) / 6)
check("AC-690", f"gate ≤ 2·⌈n/6⌉ = {2 * tran} vòng (mốc phía dịch vụ giả)", vg <= 2 * tran, [vg, sorted(round(c[0] - calls[0][0], 3) for c in calls if gate_path(c))])
check("AC-690", f"kế hoạch ≤ 3·⌈n/6⌉ = {3 * tran} vòng", vk <= 3 * tran, [vk, sorted(round(c[0] - calls[0][0], 3) for c in calls if plan_path(c))])
check("AC-690", "không POST, không GET /build hay buildWithParameters trong /ke-hoach", not [c for c in calls if c[3] != "GET" or "/build" in c[4] or "buildWithParameters" in c[4]], calls)
check("AC-690", "đích, trùng, param lọc theo job: r01 trùng (SUCCESS cùng tag), r02 chỉ RC_TAG",
      k["muc"][0]["trung"] is True and k["muc"][1]["params"] == [f"RC_TAG={REF}"] and k["muc"][2]["params"] == [f"IMAGE_TAG={SHA['r03']}", f"RC_TAG={REF}"]
      and all(m["dich"] == REF for m in k["muc"]) and not any(m["trung"] for m in k["muc"][1:]), k.get("muc"))
if DO:
    JKM.cham = GLM.cham = 0.15
    t = time.monotonic()
    moi("UAT", UAT)
    giay_moi, t = time.monotonic() - t, time.monotonic()
    cu("UAT", UAT)
    print(f"do   AC-690 10 repo UAT, trễ 0.15 s: trước {time.monotonic() - t:.2f} s, sau {giay_moi:.2f} s")
JKM.cham = GLM.cham = 0.0

# ── 2. Golden: muc, log, chan, ly_do y bản tuần tự ──
golden("AC-690", "UAT 5 repo (trùng, lọc param, state FAILURE, QUEUED?)", "UAT", UAT[:5])
golden("E-J10", "hai spec cùng repo: hai dòng, hai mục, đúng thứ tự", "UAT", [UAT[0], UAT[0], UAT[1]])
JKM.defs[("UAT", "r04")] = ["GIT_TAG"]
a, ga, con, b, gb = golden("E-J7", "trigger repo 4 hỏng (job không có param): log repo 1..3 đủ, cắt ở repo 4", "UAT", UAT[:7])
check("E-J7", "chặn ở r04 với câu cũ, log có dòng ❌ của skill", a.get("chan") and a.get("ly_do", "").startswith("r04: the job rejected") and "❌ r04: job KHÔNG có param" in a.get("log", ""), a)
del JKM.defs[("UAT", "r04")]
JKM.ma["/job/UAT/job/r03/"] = 404
a, *_ = golden("E-J3", "job r03 404: câu «[LỖI] HTTP 404 …» của skill trong log, chặn ở r03", "UAT", UAT[:5])
check("E-J5", "log có «[LỖI] HTTP 404» của khối except trong J.main", "[LỖI] HTTP 404 " in a.get("log", "") and a.get("ly_do", "").startswith("r03:"), a)
rc, out, err, _ = cmd_con("ke-hoach-doc", "UAT", json.dumps({"muc": [{"ten": "r03", "params": [f"RC_TAG={REF}"], "swap": True}]}))
r3 = (json.loads(out.strip().splitlines()[-1])["muc"] or [None])[0] if rc == 0 and out.strip() else None
check("E-J3", "trigger của job 404 thoát 1 như tiến trình con cũ (skill die mặc định 1)", isinstance(r3, dict) and r3["trigger"]["rc"] == 1 and r3["state"] is None, [rc, out, err])
del JKM.ma["/job/UAT/job/r03/"]
a, ga, *_ = golden("AC-690", "tham-so r03 trả 401: kế hoạch không dừng", "UAT", UAT[:4], pre=lambda: JKM.mot_lan.update({"/job/UAT/job/r03/api/json": 401}))
check("AC-690", "401 ở tham-so không cắt: đủ 4 mục", len(a.get("muc") or []) == 4 and len(tu_choi(ga)) == 1, [a, tu_choi(ga)])
JKM.mot_lan.clear()
JKM.defs[("UAT", "r01")] = ["IMAGE_TAG", "RC_TAG", "GIT_TAG"]
a, ga, *_ = golden("E-J20", "Rebuild 1 repo có param_swap (gated = GATE_KEYS)", "UAT", [UAT[0]], [f"IMAGE_TAG={SHA['r01']}", f"RC_TAG={REF}", "GIT_TAG=v1.0.0"], JK.GATE_KEYS)
check("E-J20", "param_swap: lập được, 2 GET (trigger, state), không tham-so", bool(a.get("ma")) and len([c for c in ga if plan_path(c)]) == 2, [a, [c for c in ga if plan_path(c)]])
del JKM.defs[("UAT", "r01")]
golden("E-J4", "param thừa (job không khai GIT_TAG): dòng ❌ của skill, chặn", "UAT", [UAT[1]], [f"RC_TAG={REF}", "GIT_TAG=v1.0.0"], JK.GATE_KEYS)
golden("E-J4", "param thiếu (job khai, kế hoạch không gửi): skill nhận, kế hoạch lập được", "UAT", [UAT[2]], [f"RC_TAG={REF}"], JK.GATE_KEYS)
a, ga, con, *_ = golden("AC-690", "is_value hỏng ở repo 2: repo 1 đủ log, không đọc repo 2", "UAT", [UAT[0], "r02:v2.0.0-rc1", UAT[2]], [f"RC_TAG={REF}"])
check("AC-690", "is_value không I/O: ke-hoach-doc chỉ đọc repo 1", a.get("chan") and "r02: RC_TAG" in a.get("ly_do", "") and {c[4].split("/job/")[4].split("/")[0] for c in ga if plan_path(c)} == {"r01"}, [a, ga])

# ── 3. SIT, token, cụm ──
os.environ["GITLAB_PAT"] = ""
a, ga, con, *_ = golden("AC-690", "SIT, GITLAB_PAT rỗng: kế hoạch như cũ (ke-hoach-doc không dựng GitLab)", "SIT", REPOS[:3])
check("AC-690", "SIT: lập được, không lời gọi GitLab", bool(a.get("ma")) and not [c for c in ga if c[2] == "gl"], [a, ga])
rc, out, err, need = cmd_con("gate", "UAT", *UAT[:3])
check("E-J9", "gate thiếu GITLAB_PAT: hướng dẫn đúng 1 lần, exit 2, không dòng ✅/❌",
      rc == 2 and err.count(cai_dat.GUIDE_MARK) == 1 and "✅" not in out + err and "❌" not in out + err and (need or {}).get("GITLAB_PAT") == 1, [rc, out, err, need])
os.environ["GITLAB_PAT"] = PAT
os.environ["JENKINS_NONPROD_TOKEN"] = ""
golden("E-J8", "SIT, thiếu token Jenkins: chan, ly_do, log như cũ (câu Open Setup)", "SIT", REPOS[:3])
rc, out, err, need = cmd_con("ke-hoach-doc", "SIT", json.dumps({"muc": [{"ten": r, "params": [], "swap": False} for r in REPOS[:3]]}))
d = json.loads(out.strip().splitlines()[-1]) if rc == 0 and out.strip() else {}
check("E-J8", "ke-hoach-doc thiếu token: JSON đúng, hướng dẫn 1 lần trong trigger repo 1, không GUIDE_MARK thô ở stdout, repo khác null",
      cai_dat.GUIDE_MARK not in out and len(d.get("muc") or []) == 3 and d["muc"][0]["trigger"]["rc"] == 2 and d["muc"][0]["trigger"]["err"].count(cai_dat.GUIDE_MARK) == 1
      and d["muc"][1:] == [None, None] and (need or {}).get("JENKINS_NONPROD_TOKEN") == 1, [rc, out[-800:], err[-400:], need])
os.environ["JENKINS_NONPROD_TOKEN"] = "tester-khong-co-hai-cham"
rc, out, err, need = cmd_con("gate", "UAT", *UAT[:3])
check("E-J9", "gate token Jenkins sai dạng: hướng dẫn 1 lần, exit 2, không dòng ✅/❌", rc == 2 and err.count(cai_dat.GUIDE_MARK) == 1 and "✅" not in out and "❌" not in out, [rc, out, err])
os.environ["JENKINS_NONPROD_TOKEN"] = "tester:tok-123"
rc, out, err, need = cmd_con("gate", "UAT", *UAT)
check("AC-690", "need() ≤ 1 lần mỗi cụm ở gate (Jenkins 1, GitLab 1)", rc == 0 and need == {"JENKINS_NONPROD_TOKEN": 1, "GITLAB_PAT": 1}, [rc, err[-300:], need])
rc, out, err, need = cmd_con("ke-hoach-doc", "UAT", json.dumps({"muc": [{"ten": r, "params": [f"RC_TAG={REF}"], "swap": False} for r in REPOS]}))
check("AC-690", "need() ≤ 1 lần ở ke-hoach-doc (Jenkins 1, không GitLab)", rc == 0 and need == {"JENKINS_NONPROD_TOKEN": 1}, [rc, err[-300:], need])
SRC = (G / "jenkins_cfm.py").read_text(encoding="utf-8")
dong = lambda dau: next((x for x in SRC.splitlines() if x.lstrip().startswith(dau)), "")  # noqa: E731
check("E-J10", "ke-hoach-doc: PAUSE tắt, không thuộc READS (lỗi ra log theo repo)", "ke-hoach-doc" not in dong("PAUSE = sys.argv") and "ke-hoach-doc" not in dong("READS = ") and dong("READS = "), [dong("PAUSE = sys.argv"), dong("READS = ")])

# ── 4. 401 giữa chừng: số lời gọi bị từ chối ──
JKM.ma["/job/UAT/"] = 401
a, ga, *_ = golden("E-J9", "Jenkins từ chối mọi job UAT: chặn ở repo đầu như cũ", "UAT", UAT)
check("AC-690", "kế hoạch 401: lời gọi bị từ chối ≤ 12", len(tu_choi(ga)) <= 12 and "[LỖI] HTTP 401" in a.get("log", "") and a.get("ly_do", "").startswith("r01:"), [len(tu_choi(ga)), a])
del JKM.ma["/job/UAT/"]
GLM.ma["/api/v4/projects/"] = 401
a, ga, *_ = golden("E-J9", "GitLab 401 ở spec đầu gate: chặn ở gate như cũ (exit 4, câu [LỖI] HTTP 401)", "UAT", UAT)
check("AC-690", "gate 401: lời gọi bị từ chối ≤ 6, không dòng ✅/❌", len(tu_choi(ga)) <= 6 and "[LỖI] HTTP 401" in a.get("log", "") and "✅" not in a.get("log", ""), [len(tu_choi(ga)), a])
del GLM.ma["/api/v4/projects/"]
GLM.ma["aeh%2Fpay%2Fr04"] = 401
a, ga, *_ = golden("E-J9", "401 ở spec 4 của gate: dòng ✅ của spec 1..3 theo thứ tự, rồi lỗi; spec sau không in", "UAT", UAT)
check("E-J9", "gate cắt ở spec 4: 3 dòng ✅ rồi [LỖI] HTTP 401", a.get("log", "").count("✅") == 3 and "[LỖI] HTTP 401" in a.get("log", ""), a)
del GLM.ma["aeh%2Fpay%2Fr04"]
JKM.ma["/job/SIT/job/r02/"] = 500
golden("E-J9", "Jenkins 500 ở spec 2 của gate (lỗi ném ra, không phải 401): như cũ", "UAT", UAT[:4])
del JKM.ma["/job/SIT/job/r02/"]

# ── 5. Phạm vi Project, gate của Waiting ──
REQ0 = config.REQUIRE_PROJECT_HEADER
config.REQUIRE_PROJECT_HEADER = True
CON.clear()
try:
    JK.build_plan("UAT", UAT[:2], [])
    loi = ""
except du_an.ProjectError as e:
    loi = str(e)
config.REQUIRE_PROJECT_HEADER = REQ0
check("E-J1", "/ke-hoach ngoài phạm vi Project (đã bắt buộc header): dừng trước ke-hoach-doc", bool(loi) and ["ke-hoach-doc", "UAT"] not in CON, [loi, CON])
spec = f"aeh/pay/r01:{REF}"
with du_an.scope("pay"):
    rm, lm = runner.run("gate", "UAT", spec, limit=90)
    rc_, lc = cu_run("gate", "UAT", spec, limit=90)
    g = CJ.check_gate({"url": JK_URL + "/job/AEH/job/pay/job/UAT/job/r01/9/", "env": "UAT", "repo": "r01", "rc_tag": REF, "image_tag": ""}, True)
check("E-J9", "client.check_gate (Waiting, 1 spec nhóm/đường:ref): gate ra y cũ, ok", (rm, lm) == (rc_, lc) and g == {"ok": True, "ly_do": ""}, [rm, lm, rc_, lc, g])

print("\n" + ("XANH" if not sai else f"ĐỎ: {sai} mục hỏng"))
sys.exit(1 if sai else 0)

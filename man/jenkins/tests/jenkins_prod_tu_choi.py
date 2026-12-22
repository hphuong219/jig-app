#!/usr/bin/env python3
"""jenkins_prod_tu_choi.py — Jenkins PROD từ chối token (ngoài đợt golive) không làm hỏng env khác, và không bị gọi lại liên tục.

AC1: tab Status chỉ đọc env đang xem; đứng ở SIT thì không gọi Jenkins PROD, PROD 403 chỉ báo ở tab PROD.
AC2: lệnh đọc nền bị từ chối (401, 403) thì tạm ngừng cụm đó 15 phút, cùng câu lỗi; Refresh (JIG_KIEM_LAI) gọi lại ngay;
     gọi được thì bỏ tạm ngừng; lệnh ghi không bị tạm ngừng chặn.
AC-373: `kiem san_sang` (C-PROD-1 của Jenkins PROD) nằm ngoài tạm ngừng: cụm PROD đang tạm ngừng vẫn gọi /me, ra đúng trạng thái.
AC-742 (phương án B): 401 tạm ngừng cụm ngay, không hỏi /me; 403 thì hỏi GET {cụm}/me/api/json một lần mỗi tiến trình mỗi cụm: /me 200 → không
     tạm ngừng (lời gọi vẫn báo quyen 403, env khác của cụm vẫn đọc), /me hỏng (403, 5xx) → tạm ngừng như cũ; lệnh ghi không hỏi /me;
     hai luồng cùng 403 (bảng song song) chỉ một /me. Falsifier: đỏ trên jenkins_cfm.py ở 991727b (403 luôn tạm ngừng, không hỏi /me);
     ca «một /me» đỏ khi bỏ khoá (_ME_LOCK thành nullcontext): /me giả chờ người thứ hai tới 0,5 s (điểm hẹn, không trễ thật).

    python3 man/jenkins/tests/jenkins_prod_tu_choi.py

Không gọi mạng: client Jenkins giả của hai cụm, ghi lại từng lời gọi; HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm.
"""
import atexit
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-prod-tu-choi-"))
atexit.register(shutil.rmtree, T, ignore_errors=True)
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
shutil.copy(G / "bo-skill/jenkins/scripts/jenkins.py", T / "goc/.skills/jenkins/scripts/jenkins.py")
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "JIG_KIEM_LAI", "JIG_DU_AN"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), JIG_SECURITY_BIN=str(G / "tests/fake_security.py"),
                  JIG_KEYCHAIN=str(T / "jig.keychain"), JENKINS_NONPROD_URL="https://jk.example", JENKINS_PROD_URL="https://jk-prod.example")
sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:900]))
    sai += not ok


# Mỗi bước chạy jenkins_cfm trong một tiến trình con mới, như cầu: trạng thái tạm ngừng chỉ đi qua tệp.
SETUP = """import json, os, sys, threading, jenkins_cfm as K
K.ENV_ORDER = ['SIT', 'PT', 'PROD']
K.SERVICES = {'api': 1}
K.P.parent_url = lambda url, f: {url.rstrip('/') + '/job/' + f + '/'}
K.to_chuc.cluster = lambda f: 'prod' if f == 'PROD' else 'nonprod'
calls = []
LOI, ME = json.loads(os.environ.get('LOI', '{}')), json.loads(os.environ.get('ME', '{}'))  # AC-742: thư mục env -> mã; cụm -> mã của /me
hen, den = threading.Condition(), [0]
class Fake:
    def __init__(self, which):
        self.which, self.url = which, 'https://jk-prod.example' if which == 'prod' else 'https://jk.example'
    def get(self, u, tree=None):
        calls.append(u)
        if self.which == 'prod' and os.environ.get('PROD_DONG'):
            raise K.J.HttpError(403, u)
        if u.endswith('/me/api/json'):
            with hen:  # AC-742 HEN=1: /me chờ /me thứ hai tới 0,5 s; có khoá thì không ai tới, mất 0,5 s; không khoá thì hai /me gặp nhau
                den[0] += 1
                hen.notify_all()
                if os.environ.get('HEN'):
                    hen.wait_for(lambda: den[0] >= 2, 0.5)
            if ME.get(self.which, 200) != 200:
                raise K.J.HttpError(ME[self.which], u)
            return {'id': 'ops', 'fullName': 'Ops'}
        f = u.split('/job/')[1].split('/')[0] if '/job/' in u else ''
        if f in LOI:
            raise K.J.HttpError(LOI[f], u)
        return {'jobs': [{'name': 'api', 'lastBuild': {'number': 7, 'result': 'SUCCESS', 'url': u + 'job/api/7/', 'actions': []}}]}
    def post(self, u, form=None):
        calls.append('POST ' + u)
        return 201, ''
K.jenkins_of = lambda which: K.Guarded(Fake(which), which, Fake(which).url)
K.PAUSE = bool(os.environ.get('LENH_DOC'))
loi = ''
try:
    exec(os.environ['BUOC'])
except K.J.HttpError as e:
    loi = K.error_kind(e)
print(json.dumps({'calls': calls, 'loi': loi}))
"""


def step(code: str, prod_closed: bool, read_cmd: bool = True, recheck: bool = False, **them) -> dict:
    env = {**os.environ, **{k: v if isinstance(v, str) else json.dumps(v) for k, v in them.items()}, "BUOC": code, **({"PROD_DONG": "1"} if prod_closed else {}), **({"LENH_DOC": "1"} if read_cmd else {}),
           **({"JIG_KIEM_LAI": "1"} if recheck else {})}
    p = subprocess.run([sys.executable, "-c", SETUP], cwd=G, capture_output=True, text=True, timeout=60, env=env)
    try:
        return json.loads(p.stdout.strip().splitlines()[-1])
    except (IndexError, ValueError):
        return {"calls": [], "loi": "", "stdout": p.stdout[-600:], "stderr": p.stderr[-600:]}


PROD = "https://jk-prod.example"
on_prod = lambda k: [u for u in k["calls"] if PROD in u]  # noqa: E731
la_me = lambda u: isinstance(u, str) and u.endswith("/me/api/json")  # noqa: E731
bang_prod = lambda k: [u for u in on_prod(k) if not la_me(u)]  # noqa: E731  lời gọi PROD trừ /me xác nhận 403 (AC-742)
pause_file = T / "goc/jenkins-tam-ngung.json"

# AC1: đứng ở SIT khi PROD từ chối token
k = step("K.table('SIT')", prod_closed=True)
check("AC1", "bảng SIT đọc được và không gọi Jenkins PROD", not k["loi"] and not on_prod(k) and k["calls"] == ["https://jk.example/job/SIT/api/json"], k)
k = step("K.table('PROD')", prod_closed=True)
check("AC1", "tab PROD: câu «không có quyền» như cũ (JIG_LOI quyen 403)", k["loi"] == "JIG_LOI quyen 403" and len(bang_prod(k)) == 1 and len(on_prod(k)) <= 2, k)
k = step("K.table('')", prod_closed=False, read_cmd=False)
check("AC1", "bảng mọi env (Compare, Secrets, Git) vẫn đọc mọi env (AC-453: song song, thứ tự gọi không cố định)", sorted(k["calls"]) == sorted(["https://jk.example/job/SIT/api/json", "https://jk.example/job/PT/api/json", PROD + "/job/PROD/api/json"]), k)

# AC2: tạm ngừng sau khi bị từ chối
pause_file.unlink(missing_ok=True)
k = step("K.table('PROD')", prod_closed=True)
saved = json.loads(pause_file.read_text(encoding="utf-8")) if pause_file.exists() else {}
check("AC2", "lệnh đọc nền bị từ chối 403: ghi tạm ngừng 15 phút cho cụm PROD",
      (saved.get(PROD) or {}).get("ma") == 403 and abs(saved[PROD]["den"] - time.time() - 900) < 60, saved)
k = step("K.table('PROD')", prod_closed=True)
check("AC2", "trong lúc tạm ngừng: cùng câu lỗi, không gửi lời gọi nào tới PROD", k["loi"] == "JIG_LOI quyen 403" and not on_prod(k), k)
k = step("K.table('SIT')", prod_closed=True)
check("AC2", "PROD tạm ngừng không chặn nonprod", not k["loi"] and k["calls"] == ["https://jk.example/job/SIT/api/json"], k)
k = step("K.jenkins_of('prod').post('https://jk-prod.example/job/PROD/job/api/7/input/x/proceedEmpty')", prod_closed=True, read_cmd=False)
check("AC2", "lệnh ghi (Approve) vẫn gửi dù PROD đang tạm ngừng", k["calls"] == ["POST https://jk-prod.example/job/PROD/job/api/7/input/x/proceedEmpty"] and not k["loi"], k)
k = step("K.table('PROD')", prod_closed=True, recheck=True)
check("AC2", "Refresh (JIG_KIEM_LAI): gọi lại PROD ngay dù đang tạm ngừng", len(bang_prod(k)) == 1 and len(on_prod(k)) <= 2 and k["loi"] == "JIG_LOI quyen 403", k)
k = step("K.table('PROD')", prod_closed=False, recheck=True)
gone = PROD not in (json.loads(pause_file.read_text(encoding="utf-8")) if pause_file.exists() else {})
check("AC2", "PROD mở lại: Refresh đọc được, bỏ tạm ngừng", not k["loi"] and len(on_prod(k)) == 1 and gone, k)
k = step("K.table('PROD')", prod_closed=False)
check("AC2", "sau khi bỏ tạm ngừng: lượt đọc thường gọi PROD như cũ", not k["loi"] and len(on_prod(k)) == 1, k)
pause_file.write_text(json.dumps({PROD: {"den": 0, "ma": 403}}), encoding="utf-8")
k = step("K.table('PROD')", prod_closed=True)
check("AC2", "hết 15 phút: lượt đọc kế tiếp gọi lại PROD đúng một lần (thêm tối đa một /me xác nhận, AC-742)", len(bang_prod(k)) == 1 and len(on_prod(k)) <= 2, k)

# AC-373: kiem san_sang qua main_entry (PAUSE do lệnh quyết, không theo LENH_DOC): cụm PROD đang tạm ngừng vẫn gọi /me
READY = '''import io, contextlib
buf = io.StringIO()
K.sys.argv = ['jenkins_cfm.py', 'kiem', 'san_sang']
try:
    with contextlib.redirect_stdout(buf):
        K.main_entry()
except SystemExit:
    pass
calls.append(json.loads(buf.getvalue().strip().splitlines()[-1]))
'''
os.environ["JENKINS_PROD_TOKEN"] = "ops:tok"
pause_file.write_text(json.dumps({PROD: {"den": time.time() + 900, "ma": 403}}), encoding="utf-8")
k = step(READY, prod_closed=True)
row = next((x for x in k["calls"] if isinstance(x, dict)), {})
check("AC-373", "PROD đang tạm ngừng 403, Jenkins vẫn từ chối: kiem san_sang gọi /me (không «paused» im lặng), ra tu_choi/403",
      [u for u in k["calls"] if isinstance(u, str)] == [PROD + "/me/api/json"] and row.get("trang_thai") == "tu_choi" and row.get("ma") == "403", k)
k = step(READY, prod_closed=False)
row = next((x for x in k["calls"] if isinstance(x, dict)), {})
gone = PROD not in json.loads(pause_file.read_text(encoding="utf-8"))
check("AC-373", "PROD mở lại khi còn tạm ngừng: kiem san_sang ra san_sang «ops (Ops)» và bỏ tạm ngừng", row.get("trang_thai") == "san_sang" and row.get("danh_tinh") == "ops (Ops)" and gone, (k, gone))
os.environ.pop("JENKINS_PROD_TOKEN", None)

# AC-742: 403 ở một thư mục env mà /me của cụm đọc được thì không tạm ngừng cụm. Cụm nonprod (SIT, PT); mỗi bước một tiến trình con.
NP = "https://jk.example"
me_np = lambda k: [u for u in k["calls"] if u == NP + "/me/api/json"]  # noqa: E731
tam = lambda: json.loads(pause_file.read_text(encoding="utf-8")) if pause_file.exists() else {}  # noqa: E731
pause_file.unlink(missing_ok=True)
k = step("K.table('PT')", prod_closed=False, LOI={"PT": 403})
check("AC-742", "ca 1: PT 403, /me 200 → bảng PT báo quyen 403, hỏi /me đúng một lần, không tạm ngừng cụm nonprod",
      k["loi"] == "JIG_LOI quyen 403" and len(me_np(k)) == 1 and NP not in tam(), (k, tam()))
k = step("K.table('SIT')", prod_closed=False, LOI={"PT": 403})
check("AC-742", "ca 1: ngay sau đó bảng SIT (cùng cụm) gửi lời gọi và đọc được, không /me", not k["loi"] and k["calls"] == [NP + "/job/SIT/api/json"], (k, tam()))
for ma in (403, 500):
    pause_file.unlink(missing_ok=True)
    k = step("K.table('PT')", prod_closed=False, LOI={"PT": 403}, ME={"nonprod": ma})
    check("AC-742", f"ca 2: PT 403, /me {ma} → báo quyen 403, tạm ngừng cụm nonprod mã 403 (như cũ)",
          k["loi"] == "JIG_LOI quyen 403" and len(me_np(k)) == 1 and (tam().get(NP) or {}).get("ma") == 403, (k, tam()))
k = step("K.table('SIT')", prod_closed=False, LOI={"PT": 403}, ME={"nonprod": 403})
check("AC-742", "ca 2: sau đó bảng SIT: cùng câu quyen 403, không gửi lời gọi nào", k["loi"] == "JIG_LOI quyen 403" and not k["calls"], (k, tam()))
pause_file.unlink(missing_ok=True)
k = step("K.table('PT')", prod_closed=False, LOI={"PT": 401})
check("AC-742", "ca 4: PT 401 → het_han 401, tạm ngừng ngay mã 401, không hỏi /me",
      k["loi"] == "JIG_LOI het_han 401" and not me_np(k) and (tam().get(NP) or {}).get("ma") == 401, (k, tam()))
pause_file.unlink(missing_ok=True)
k = step("K.table('PT')", prod_closed=False, read_cmd=False, LOI={"PT": 403}, ME={"nonprod": 403})
check("AC-742", "ca 5: lệnh ghi (PAUSE tắt) gặp 403 → báo 403, không hỏi /me, không tạm ngừng",
      k["loi"] == "JIG_LOI quyen 403" and not me_np(k) and NP not in tam(), (k, tam()))
k = step("K.table('')", prod_closed=False, LOI={"SIT": 403, "PT": 403}, HEN="1")
check("AC-742", "ca 6: SIT và PT cùng 403 trên hai luồng của bảng, /me 200 → đúng một /me, không tạm ngừng",
      k["loi"] == "JIG_LOI quyen 403" and len(me_np(k)) == 1 and NP not in tam(), (k, tam()))
pause_file.unlink(missing_ok=True)
k = step("K.jenkins_of('nonprod').get('https://jk.example/me/api/json', 'id')", prod_closed=False, ME={"nonprod": 403})
check("AC-742", "ca biên: chính /me bị 403 ở lệnh đọc nền → tạm ngừng, không hỏi /me lần hai", k["loi"] == "JIG_LOI quyen 403" and len(me_np(k)) == 1 and (tam().get(NP) or {}).get("ma") == 403, (k, tam()))
pause_file.unlink(missing_ok=True)

# Cầu: tab Status đệm riêng mỗi env, Refresh bỏ đệm của đúng env đó và báo tiến trình con gọi lại
from cau import runner  # noqa: E402
from nguon.jenkins import client as CJ  # noqa: E402
goi = []
runner.run = lambda *a, limit=0, project="", env=None: (goi.append((a, env)), (0, json.dumps({"api": {}})))[1]
CJ.clusters = lambda: []
CJ.status_table(False, "SIT"); CJ.status_table(False, "SIT"); CJ.status_table(False, "PT")
check("AC1", "cầu: `bang SIT` chạy một lần rồi dùng đệm; PT đọc riêng", [a for a, _ in goi] == [("bang", "SIT"), ("bang", "PT")], goi)
goi.clear()
CJ.status_table(True, "SIT")
check("AC2", "cầu: Refresh ở SIT chỉ đọc lại SIT và báo tiến trình con gọi lại (JIG_KIEM_LAI)", goi == [(("bang", "SIT"), {"JIG_KIEM_LAI": "1"})], goi)

print("\n" + ("XANH" if not sai else f"ĐỎ: {sai} mục hỏng"))
sys.exit(1 if sai else 0)

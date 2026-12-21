#!/usr/bin/env python3
"""jenkins_bang.py — FR-160, FR-161 (AC-245, AC-246) phần cầu: `jenkins_cfm.py bang` đọc thêm thời gian chạy, thời gian ước, người trigger
trong cùng lời gọi mỗi thư mục env; `jenkins_cfm.py toi` đọc người dùng của token mỗi cụm; cầu đệm `/toi`.

    python3 tests/jenkins_bang.py

Không gọi mạng: HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm; skill Jenkins là tệp giả ghi lại từng lời gọi (địa chỉ, tree).
"""
import atexit
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-bang-"))
atexit.register(shutil.rmtree, T, ignore_errors=True)  # trước đây mỗi lần chạy để lại một /tmp/jig-bang-*
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
for k in ("JENKINS_PROD_URL", "ARGO_PROD_URL", "JENKINS_NONPROD_URL", "ARGO_URL", "ARGO_NONPROD_URL"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:700] if not ok else ""))
    sai += not ok


# Skill giả: mỗi thư mục env trả một danh sách job; ghi lại mọi lời gọi.
(T / "goc/.skills/jenkins/scripts/jenkins.py").write_text('''
import json, os
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def findjobs(*a): return []
goi = []
def B(so, **k):
    d = {"number": so, "result": "SUCCESS", "building": False, "timestamp": 1764400000000, "duration": 312000, "estimatedDuration": 300000,
         "displayName": "#%d abcd1234" % so, "url": "https://jk.example/job/%d/" % so, "actions": [{"parameters": [{"name": "IMAGE_TAG", "value": "abcd1234"}]}]}
    d.update(k)
    return d
CAUSE = lambda *c: [{"_class": "hudson.model.CauseAction", "causes": list(c)}]
DU_LIEU = json.loads(os.environ.get("BANG_GIA", "{}"))
class Jenkins:
    def __init__(self, which):
        self.which, self.url = which, os.environ.get("JENKINS_NONPROD_URL", "https://jk.example")
    def get(self, u, tree=None):
        goi.append([u, tree])
        if u.endswith("/me/api/json"):
            return {"id": "phuong", "fullName": "Phuong L"}
        env = u.rstrip("/").split("/")[-3]
        jobs = []
        for name, b in (DU_LIEU.get(env) or {}).items():
            acts = b.pop("_causes", None)
            x = B(**b)
            if acts is not None:
                x["actions"] = x["actions"] + CAUSE(*acts)
            jobs.append({"name": name, "lastBuild": x})
        return {"jobs": jobs}
''')

DU_LIEU = {
    "SIT": {
        "api": {"so": 11, "_causes": [{"_class": "hudson.model.Cause$UserIdCause", "userId": "phuong", "userName": "Phuong L"}]},
        "web": {"so": 12, "building": True, "result": None, "duration": 0, "estimatedDuration": -1, "_causes": [{"_class": "hudson.triggers.SCMTrigger$SCMTriggerCause"}]},
        "pay": {"so": 13, "result": "FAILURE", "_causes": [{"_class": "hudson.triggers.TimerTrigger$TimerTriggerCause"}]},
    },
    "PT": {
        "api": {"so": 21, "_causes": [{"_class": "hudson.model.Cause$UpstreamCause", "upstreamProject": "x"}]},
        "web": {"so": 22, "timestamp": None, "duration": None},
    },
}
code = """import json, jenkins_cfm as K
K.ENV_ORDER = ['SIT', 'PT']
K.SERVICES = {'api': 1, 'web': 1, 'pay': 1}
K.P.parent_url = lambda url, f: {url.rstrip('/') + '/job/' + f + '/'}
K.to_chuc.cluster = lambda f: 'nonprod'
K.table(); print(json.dumps(K.J.goi)); K.J.goi.clear()
K.me(); print(json.dumps(K.J.goi))
"""
env = {**os.environ, "BANG_GIA": json.dumps(DU_LIEU), "JENKINS_NONPROD_URL": "https://jk.example"}
p = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=60, env=env)
L = p.stdout.strip().splitlines()
try:
    bang, goi_bang, toi, goi_toi = [json.loads(x) for x in L[-4:]]
except ValueError:
    bang, goi_bang, toi, goi_toi = {}, [], {}, []
    print(p.stdout[-800:], p.stderr[-800:])

check("AC-246", "một lời gọi mỗi thư mục env, không thêm lời gọi Jenkins", sorted(u for u, _ in goi_bang) == ["https://jk.example/job/PT/api/json", "https://jk.example/job/SIT/api/json"], goi_bang)  # AC-453: đọc song song, thứ tự gọi không cố định
check("SM-JA3", "số lời gọi Jenkins mỗi lượt đọc Status không tăng: đúng một mỗi thư mục env (như trước FR-160)", len(goi_bang) == 2, goi_bang)
tree = (goi_bang[0][1] if goi_bang else "") or ""
check("AC-246", "tree có duration, estimatedDuration, causes[userId,userName] trong cùng lời gọi",
      all(x in tree for x in ("duration", "estimatedDuration", "causes[_class,shortDescription,userId,userName]", "parameters[name,value]")), tree)  # AC-691: thêm shortDescription
a = (bang.get("api") or {}).get("SIT") or {}
check("AC-245", "build xong: ms là duration, uoc là estimatedDuration, By là userName kèm userId",
      a.get("ms") == 312000 and a.get("uoc") == 300000 and a.get("ai") == "Phuong L" and a.get("ai_id") == "phuong" and a.get("luc") == 1764400000000, a)
w = (bang.get("web") or {}).get("SIT") or {}
check("AC-245", "build đang chạy: kq BUILDING, ms rỗng, estimatedDuration -1 thành rỗng; SCM là Git push",
      w.get("kq") == "BUILDING" and w.get("ms") is None and w.get("uoc") is None and w.get("ai") == "Git push" and w.get("ai_id") == "", w)
check("AC-245", "timer và upstream", ((bang.get("pay") or {}).get("SIT") or {}).get("ai") == "timer" and ((bang.get("api") or {}).get("PT") or {}).get("ai") == "upstream", bang)
x = (bang.get("web") or {}).get("PT") or {}
check("AC-245", "build không có timestamp, duration, causes: để trống, không lỗi", x.get("luc") is None and x.get("ms") is None and x.get("ai") == "", x)
check("FR-161", "toi: id và tên người dùng của token mỗi cụm, gọi /me/api/json đúng một lần, không in token",
      toi == {"nonprod": {"id": "phuong", "ten": "Phuong L"}} and goi_toi == [["https://jk.example/me/api/json", "id,fullName"]] and "TOKEN" not in p.stdout, [toi, goi_toi])

# Cầu: /toi đệm một giờ, lỗi không đệm
from cau import runner  # noqa: E402
from nguon.jenkins import client as CJ  # noqa: E402  FR-215: /toi đọc ở nguon/jenkins
goi = []
runner.run = lambda *a, limit=0, project="": (goi.append(a), (0, json.dumps({"nonprod": {"id": "phuong", "ten": "P"}})))[1]
k1, k2 = CJ.me(), CJ.me()
check("FR-161", "cầu /toi: đọc một lần rồi dùng đệm", k1 == k2 == {"toi": {"nonprod": {"id": "phuong", "ten": "P"}}} and goi == [("toi",)], [k1, goi])
runner.memory.clear()
runner.run = lambda *a, limit=0, project="": (1, "JIG_LOI auth 401")
k = CJ.me()
check("FR-161", "cầu /toi: token hỏng thì trả lỗi, trang khoá Triggered by me", bool(k.get("loi")) and "toi" not in k, k)
check("FR-161", "đường /toi là đường đọc của một Project", "/toi" in __import__("cau.routes", fromlist=["PROJECT_GET"]).PROJECT_GET)

print("\n" + ("XANH" if not sai else f"ĐỎ: {sai} mục hỏng"))
sys.exit(1 if sai else 0)

#!/usr/bin/env python3
"""cum_prod.py — FR-122 Jenkins và Argo của PROD ở địa chỉ riêng: to_chuc.py (ô PROD, cụm theo env), jenkins_cfm.py (chốt chặn cụm, skill giả),
cai_dat.py và man/setup/cau/setup.py (token Jenkins PROD), cau/connections.py (dòng Jenkins PROD).

    python3 tests/cum_prod.py

Không gọi mạng: HOME, DEVOPS_TOOL_HOME, CAU_TO_CHUC_TEP trỏ vào thư mục tạm; skill Jenkins là tệp giả ghi lại địa chỉ và token của từng lời gọi.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-cum-"))
__import__("atexit").register(__import__("shutil").rmtree, T, True)  # tự dọn thư mục tạm (trước đây để lại /tmp/jig-cum-* mỗi lần chạy)
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))  # FR-100: security giả, không chạm Keychain thật
for k in ("JENKINS_PROD_URL", "ARGO_PROD_URL", "JENKINS_NONPROD_URL", "ARGO_URL", "ARGO_NONPROD_URL"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
(T / "goc").mkdir()
import to_chuc as O  # noqa: E402

sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:500] if not ok else ""))
    sai += not ok


NP = O.url("jenkins")
r = {x["ten"]: x for x in O.rows()}
check("FR-122", "Hồ sơ tổ chức có hai ô PROD (Jenkins, Argo), trống sẵn, ghi địa chỉ nonprod sẽ dùng chung; GitLab, AWS vẫn một ô",
      r["jenkins_prod"]["url"] == "" and r["jenkins_prod"]["chung"] == NP and r["argo_prod"]["chung"] == O.url("argo") and r["jenkins_prod"]["bien"] == "JENKINS_PROD_URL"
      and r["argo_prod"]["bien"] == "ARGO_PROD_URL" and "gitlab_prod" not in r and "aws_prod" not in r, r)
check("FR-122", "cụm theo env: PROD là prod, env khác là nonprod; PREPROD mặc định NON-PROD (FR-172)", (O.cluster("PROD"), O.cluster("prod"), O.cluster("UAT"), O.cluster("PREPROD")) == ("prod", "prod", "nonprod", "nonprod"))
# FR-172, AC-265: ô PROD trống là Not set, không dùng chung địa chỉ nonprod như 1.22
check("AC-265", "ô PROD trống: cụm prod Not set (rỗng), không về địa chỉ nonprod", O.cluster_url("jenkins", "prod") == "" and O.cluster_url("argo", "prod") == "" and O.cluster_url("jenkins", "nonprod") == NP)
st = O.cluster_state("jenkins", "PROD")
check("AC-265", "env PROD báo Not set kèm đường về Setup › General, nonprod thì không", st["not_set"] and st["cum"] == "prod" and "Not set" in st["chu"] and "Setup › General" in st["chu"] and not O.cluster_state("jenkins", "UAT")["not_set"], st)
import du_an  # noqa: E402
# D-17: Project có env PROD (như thanh env của prototype), PROD cao nhất; cụm PROD chưa đặt thì Not set ở cả Jenkins và Argo
pp = {"ma": "pp", "ten": "PP", "sm_tag": "pp", "envs": ["SIT", "PROD"], "repos": {"svc": {"nhom": "n", "jenkins": "A/{env}/svc", "gitlab": "g/svc"}}}
check("D-17", "KNOWN_ENVS có PROD ở cuối (cao nhất); Project khai env PROD hợp lệ, env lạ vẫn bị từ chối",
      du_an.KNOWN_ENVS[-1] == "PROD" and du_an.valid(pp) and not du_an.valid({**pp, "envs": ["SIT", "LIVE"]}), du_an.KNOWN_ENVS)
check("D-17", "env PROD của Project: cụm prod, Not set khi ô PROD trống (Jenkins, Argo)",
      all(O.cluster_state(s_, "PROD")["not_set"] and O.cluster_state(s_, "PROD")["cum"] == "prod" for s_ in ("jenkins", "argo")))
k = O.check("jenkins_prod")
check("AC-265", "Check ô PROD trống: không gọi mạng, nói Not set", k.get("ok") and k.get("not_set") and k["ket_qua"].startswith("Not set."), k)
check("AC-265", "Setup: hàng ô PROD có not_set", {x["ten"]: x for x in O.rows()}["jenkins_prod"].get("not_set") is True)
k = O.set_preprod_uses("prod")
check("AC-265", "PREPROD uses PROD: PREPROD đi cụm prod; env khác không đổi", k.get("ok") and O.cluster("PREPROD") == "prod" and O.cluster("UAT") == "nonprod" and O.preprod_uses() == "prod", k)
os.environ["JIG_PREPROD_USES"] = "nonprod"
check("AC-265", "biến môi trường thắng tệp (PREPROD uses)", O.cluster("PREPROD") == "nonprod")
os.environ.pop("JIG_PREPROD_USES")
check("AC-265", "giá trị lạ bị từ chối, giữ lựa chọn cũ", "loi" in O.set_preprod_uses("both") and O.preprod_uses() == "prod")
O.set_preprod_uses("nonprod")
k = O.save({"jenkins_prod": "https://jenkins.prod.acme.example/", "argo_prod": "http://argo.prod.acme.example"})
check("FR-122", "ô PROD đi qua cùng luật địa chỉ (chỉ https), sai thì không lưu ô nào", "loi" in k and set(k["hang"]) == {"argo_prod"} and O.url("jenkins_prod") == "", k)
k = O.save({"jenkins_prod": "https://jenkins.prod.acme.example/", "argo_prod": "https://argo.prod.acme.example"})
check("FR-122", "lưu ô PROD: cụm prod dùng địa chỉ riêng, cụm nonprod không đổi",
      k.get("ok") and O.cluster_url("jenkins", "prod") == "https://jenkins.prod.acme.example" and O.cluster_url("jenkins", "nonprod") == NP and O.cluster_url("argo", "prod") == "https://argo.prod.acme.example", k)
os.environ["JENKINS_PROD_URL"] = "https://jk.env.example"
check("FR-122", "biến JENKINS_PROD_URL thắng giá trị ở Setup", O.cluster_url("jenkins", "prod") == "https://jk.env.example" and {x["ten"]: x for x in O.rows()}["jenkins_prod"]["nguon"] == "env")
os.environ.pop("JENKINS_PROD_URL")
txt = O.file().read_text()
check("FR-122", "tệp Hồ sơ tổ chức chỉ có địa chỉ, không token", "token" not in txt.lower() and "jenkins_prod" in txt, txt)

# chốt chặn cụm trong jenkins_cfm với skill giả: client trỏ địa chỉ nào thì ghi lại cùng token đã dùng
(T / "sk/jenkins/scripts").mkdir(parents=True)
(T / "sk/jenkins/scripts/jenkins.py").write_text("""
import os
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def findjobs(*a): return []
goi = []
sai_cum = [False]
class Jenkins:
    def __init__(self, which):
        self.which = which
        self.url = os.environ["JENKINS_NONPROD_URL"] if which == "nonprod" or sai_cum[0] else os.environ.get("JENKINS_PROD_URL", "")
        self.tok = os.environ.get("TOK_" + which, "")
    def get(self, u, tree=""):
        goi.append([u, self.tok])
        return {"id": "phuong-" + self.which}
""")
(T / "goc2").mkdir()
(T / "goc2/.skills").symlink_to(T / "sk")
code = """import json, jenkins_cfm as K
K.check('jenkins_prod'); print(json.dumps(K.J.goi)); K.J.goi.clear()
K.check('jenkins'); print(json.dumps(K.J.goi)); K.J.goi.clear()
K.J.sai_cum[0] = True
K.check('jenkins_prod'); print(json.dumps(K.J.goi))
"""
env = {**os.environ, "DEVOPS_TOOL_HOME": str(T / "goc2"), "TOK_prod": "PROD-TOKEN", "TOK_nonprod": "NONPROD-TOKEN"}
p = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=60, env=env)
L = p.stdout.strip().splitlines()
try:
    a, ga, b, gb, c, gc = [json.loads(x) for x in L[-6:]]
except ValueError:
    a = b = c = {}
    ga = gb = gc = [["?", "?"]]
    print(p.stdout[-600:], p.stderr[-600:])
check("FR-122", "Check Jenkins PROD: chỉ gọi địa chỉ PROD, chỉ với token PROD",
      a.get("ok") and a.get("cum") == "prod" and ga == [["https://jenkins.prod.acme.example/me/api/json", "PROD-TOKEN"]], [a, ga])
check("FR-122", "Check Jenkins nonprod: chỉ địa chỉ nonprod, chỉ token nonprod", b.get("ok") and all(u.startswith(NP) and t == "NONPROD-TOKEN" for u, t in gb) and gb, [b, gb])
check("FR-122", "client PROD trỏ nhầm địa chỉ nonprod: dừng trước mọi lời gọi, 0 lần gửi token PROD", c == {"ok": False, "sai_cum": True, "url": NP} and gc == [], [c, gc])

# token PROD ở Setup, dòng Connections
import cai_dat  # noqa: E402
from cau import runner  # noqa: E402
from cau import connections  # noqa: E402  FR-215: kiểm dịch vụ (setup_check) ở lõi
from man.setup.cau import setup  # noqa: E402

check("FR-122", "token Jenkins PROD cùng khuôn với token nonprod", cai_dat.TOKEN_PATTERN["JENKINS_PROD_TOKEN"].pattern == cai_dat.TOKEN_PATTERN["JENKINS_NONPROD_TOKEN"].pattern)
goi = []
runner.run = lambda *a, limit=0, project="", env=None: (goi.append(a), (0, json.dumps({"ok": True, "ten": "phuong", "cum": "prod"})))[1]
k = setup.setup_token("JENKINS_PROD_TOKEN", "phuong:" + "a" * 32)
kc = json.loads((T / "jig.keychain").read_text())  # FR-100: token vào Keychain (security giả), không vào devops.env
check("FR-122", "lưu token PROD vào mục riêng JENKINS_PROD_TOKEN rồi kiểm đúng Jenkins PROD", k.get("ok") and goi == [("kiem", "jenkins_prod")] and kc.get("vn.classforme.jig/JENKINS_PROD_TOKEN") == "phuong:" + "a" * 32 and "vn.classforme.jig/JENKINS_NONPROD_TOKEN" not in kc, [k, goi])
goi.clear()
from cau import prod_access  # noqa: E402
xem = []
_view, _peek = prod_access.view, prod_access.peek
prod_access.view = lambda ws, fresh=False: (xem.append(("view", fresh)), _view(ws, fresh))[1]
prod_access.peek = lambda nguon=None, ws=None: (xem.append(("peek", nguon)), _peek(nguon, ws))[1]
v = connections.view(True)
prod_access.view, prod_access.peek = _view, _peek
check("AC-370", "Connections không còn dòng Jenkins PROD riêng, không tự kiểm jenkins_prod; dòng PROD đọc prod_access, không tính vào dòng chính",
      not any(x["ma"] in ("jenkins_prod", "phien_prod", "argo_prod") for x in v["ds"]) and ("kiem", "jenkins_prod") not in goi and ("view", False) in xem
      and all(x["chu"].startswith("PROD ") for x in v["ds"] if x["ma"] == "prod") and "PROD" not in v["tieu_de"]["chu"], [v, goi, xem])
runner.run = lambda *a, limit=0, project="", env=None: (0, json.dumps({"ok": False, "sai_cum": True, "url": NP}))
k = connections.setup_check("jenkins_prod")
check("FR-122", "chốt chặn cụm thành câu nói rõ chưa gửi token", k.get("loi", "").startswith("Jig stopped before sending the PROD token") and NP in k["loi"], k)
cai_dat.env_file().write_text("")
import keychain  # noqa: E402
keychain.delete("JENKINS_PROD_TOKEN")
check("FR-122", "chưa có token PROD thì Connections không có dòng PROD", not any(x["ma"] == "jenkins_prod" for x in connections.view(False)["ds"]))
html = (G / "man/setup/trang/setup.js").read_text(encoding="utf-8")  # Jig Midnight: trang Setup dựng lại (FR-210, FR-211)
check("FR-122", "Setup (FR-172 thay «Same as nonprod»): ô PROD trống là Not set kèm Set in General, PREPROD uses chọn cụm, token Jenkins PROD tách riêng",
      "!url ? ['', 'Not set']" in html and "address for ${c.name} yet." in html and "Set in General" in html and "general.ep.preprod" in html and "(PROD, kept apart)" in html and "Same as nonprod" not in html)

# FR-122: hai Jenkins giả trên hai cổng loopback, skill giả gửi Authorization thật như skill thật; đếm header theo cổng.
import base64  # noqa: E402
import threading  # noqa: E402
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer  # noqa: E402

nghe: list = []


class JK(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        nghe.append((self.server.server_address[1], self.headers.get("Authorization", "")))
        body = b'{"id": "phuong", "number": 3, "building": false, "result": "SUCCESS", "jobs": []}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    do_POST = do_GET


may = [ThreadingHTTPServer(("127.0.0.1", 0), JK) for _ in range(2)]
for m in may:
    threading.Thread(target=m.serve_forever, daemon=True).start()
CA, CB = (m.server_address[1] for m in may)
A, B = f"http://127.0.0.1:{CA}", f"http://127.0.0.1:{CB}"
(T / "sk3/jenkins/scripts").mkdir(parents=True)
(T / "sk3/jenkins/scripts/jenkins.py").write_text("""
import base64, json, os, sys, urllib.request
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def findjobs(*a): return []
def glproj(*a): return []
def running(jk): return []
GATE_SRC = {"SIT": "DEV", "PT": "SIT", "UAT": "SIT", "PREPROD": "UAT", "PROD": "PREPROD"}  # như skill thật: gate đọc build của env nguồn
def inputs(jk, b): return []
def param(d, k): return ""
def who(d): return ""
def enc(x): return x
def cfg_url(k): return os.environ.get(k, "")
class Jenkins:
    def __init__(self, which):
        self.url = os.environ["JENKINS_%s_URL" % which.upper()].rstrip("/")
        self._auth = "Basic " + base64.b64encode(os.environ["JENKINS_%s_TOKEN" % which.upper()].encode()).decode()
    def get(self, u, tree=""):
        with urllib.request.urlopen(urllib.request.Request(u, headers={"Authorization": self._auth}), timeout=5) as r:
            return json.loads(r.read())
    def post(self, u, data=b""):
        with urllib.request.urlopen(urllib.request.Request(u, data=data or b"{}", headers={"Authorization": self._auth}), timeout=5) as r:
            return r.status
def main():
    jk = Jenkins("nonprod")  # như skill viết cứng một cụm: jenkins_cfm phải chốt cụm theo env hay URL build
    cmd, arg = sys.argv[1], sys.argv[2]
    if cmd in ("gate", "trigger", "state"):
        jk.get(jk.url + "/job/" + arg + "/api/json")
    elif cmd == "answer":
        jk.post(arg.rstrip("/") + "/input/x/proceed")
    else:
        jk.get(arg.rstrip("/") + "/consoleText")
    print("OK")
""")
(T / "goc3").mkdir()
(T / "goc3/.skills").symlink_to(T / "sk3")
TK = {"np": "phuong:" + "n" * 32, "pd": "phuong:" + "p" * 32}
env3 = {**os.environ, "DEVOPS_TOOL_HOME": str(T / "goc3"), "JENKINS_NONPROD_URL": A, "JENKINS_PROD_URL": B, "JENKINS_NONPROD_TOKEN": TK["np"], "JENKINS_PROD_TOKEN": TK["pd"]}
env3.pop("CAU_TO_CHUC_TEP", None)
AUTH = {"Basic " + base64.b64encode(v.encode()).decode(): k for k, v in TK.items()}


def chay(*a) -> tuple:
    nghe.clear()
    p = subprocess.run([sys.executable, str(G / "jenkins_cfm.py"), *a], cwd=G, capture_output=True, text=True, timeout=60, env={**env3, "CAU_TO_CHUC_TEP": str(T / "khong.json")})
    return p.returncode, p.stdout + p.stderr, sorted({(c, AUTH.get(h, h)) for c, h in nghe})


lan = {"gate PROD": chay("gate", "PROD", "order-svc:v1"), "trigger PROD": chay("trigger", "PROD", "order-svc"), "trigger UAT": chay("trigger", "UAT", "order-svc"),
       "answer B": chay("answer", B + "/job/x/job/PROD/job/order-svc/7/", "proceed"), "log A": chay("log", A + "/job/x/job/UAT/job/order-svc/7/"),
       "build-xem B": chay("build-xem", B + "/job/x/7/"), "ket-qua A": chay("ket-qua", A + "/job/x/7/"), "kiem prod": chay("kiem", "jenkins_prod"), "kiem nonprod": chay("kiem", "jenkins"),
       "ke-hoach-doc PROD": chay("ke-hoach-doc", "PROD", json.dumps({"muc": [{"ten": "order-svc", "params": ["RC_TAG=v1"], "swap": False}]}))}
check("FR-122", "trigger PROD chỉ gọi Jenkins PROD, chỉ với token PROD", lan["trigger PROD"][2] == [(CB, "pd")], lan)
kh = lan["ke-hoach-doc PROD"]
check("AC-690", "ke-hoach-doc PROD (một tiến trình, client dựng trước pool): chỉ Jenkins PROD, chỉ token PROD; trigger chạy thử và state của repo đều chạy",
      kh[0] == 0 and kh[2] == [(CB, "pd")] and [(m or {}).get("trigger", {}).get("rc") for m in json.loads(kh[1].strip().splitlines()[-1])["muc"]] == [0]
      and json.loads(kh[1].strip().splitlines()[-1])["muc"][0]["state"]["out"] == "OK\n", kh)
check("FR-122", "gate PROD đọc env nguồn PREPROD ở cụm PREPROD dùng (mặc định NON-PROD): chỉ Jenkins nonprod, token nonprod", lan["gate PROD"][2] == [(CA, "np")], lan)
nghe.clear()
p = subprocess.run([sys.executable, str(G / "jenkins_cfm.py"), "gate", "PROD", "order-svc:v1"], cwd=G, capture_output=True, text=True, timeout=60,
                   env={**env3, "CAU_TO_CHUC_TEP": str(T / "khong.json"), "JIG_PREPROD_USES": "prod"})
check("FR-122", "PREPROD uses PROD: gate PROD đọc PREPROD ở Jenkins PROD, token PROD", sorted({(c, AUTH.get(h, h)) for c, h in nghe}) == [(CB, "pd")], [p.stdout[-200:], p.stderr[-200:], nghe])
check("FR-122", "env nonprod chỉ gọi Jenkins nonprod, chỉ với token nonprod", lan["trigger UAT"][2] == [(CA, "np")] and lan["kiem nonprod"][2] and all(x == (CA, "np") for x in lan["kiem nonprod"][2]), lan)
check("FR-122", "URL build ở Jenkins PROD (answer, build-xem): token PROD tới cổng PROD; URL nonprod (log, ket-qua): token nonprod tới cổng nonprod",
      lan["answer B"][2] == [(CB, "pd")] and lan["build-xem B"][2] and set(lan["build-xem B"][2]) == {(CB, "pd")} and lan["log A"][2] == [(CA, "np")] and lan["ket-qua A"][2] == [(CA, "np")], lan)
check("FR-122", "Check Jenkins PROD: một lời gọi đọc nhẹ tới cổng PROD, không token nonprod", lan["kiem prod"][2] == [(CB, "pd")] and '"cum": "prod"' in lan["kiem prod"][1], lan["kiem prod"])
moi = [x for k, v in lan.items() for x in v[2]]
check("FR-122", "đếm header Authorization theo cổng: cổng nonprod không bao giờ thấy token PROD, cổng PROD không bao giờ thấy token nonprod",
      moi and not [x for x in moi if x in ((CA, "pd"), (CB, "np"))] and all(h in ("np", "pd") for _, h in moi), moi)
rc, out, g = chay("answer", A + "/job/x/7/", "proceed", "--then", B + "/job/y/1/")
check("FR-122", "một lệnh mang URL của hai cụm: dừng trước mọi lời gọi, nói rõ", rc == 1 and g == [] and "JIG_LOI sai_cum" in out, [rc, out[-300:], g])
code = """import json, jenkins_cfm as K
jk = K.jenkins_of('nonprod')
try:
    jk.get(%r)
    print('gui')
except K.WrongCluster:
    print('chan')
""" % (B + "/me/api/json")
nghe.clear()
p = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=60, env=env3)
check("FR-122", "client nonprod gọi tới địa chỉ PROD riêng: chặn trước khi gửi, 0 lời gọi", p.stdout.strip() == "chan" and nghe == [], [p.stdout, p.stderr[-300:], nghe])
for m in may:
    m.shutdown()
r = runner.classify(1, "JIG_LOI sai_cum 0")
check("FR-122", "cầu đổi dòng sai_cum thành câu nói rõ chưa gửi gì", r["kieu"] == "sai_cum" and "Nothing was sent" in r["loi"], r)
from nguon.jenkins import client as CJ  # noqa: E402  FR-215: cụm của bảng Jenkins ở nguon/jenkins
r = runner.classify(1, "JIG_LOI chua_dat 0")
check("AC-265", "cầu đổi dòng chua_dat thành câu Not set, dẫn về Setup › General", r["kieu"] == "chua_dat" and "Not set" in r["loi"] and "Setup › General" in r["loi"], r)
check("FR-122", "màn Builds biết đang đọc từ cụm nào (địa chỉ, env, Not set), không token", all(set(c) - {"chu"} == {"cum", "url", "env", "not_set"} for c in CJ.clusters()) and CJ.clusters()[0]["cum"] == "nonprod"
      and "data-tip=\"Reading from Jenkins ${c.cum === 'prod' ? 'PROD' : 'NON-PROD'} · ${esc(c.url)}\"" in (G / "man/jenkins/trang/jenkins.js").read_text() and "c.not_set" in (G / "man/jenkins/trang/jenkins.js").read_text(), CJ.clusters())  # Midnight: data-tip của badge env
code = """import jenkins_cfm as K
K.SERVICES = {'svc': 1}
K.P.url_job = lambda base, env, repo: base + '/' + env + '/' + repo
class JK: url = 'https://jk'
print(K.findjobs(JK(), 'PRODUCTION', ['svc']), K.findjobs(JK(), 'PROD', ['svc']), K.findjobs(JK(), 'UAT', ['svc', 'khac']))
"""
p = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=60, env=env3)
check("FR-122", "trigger PROD: thư mục PRODUCTION của skill là env PROD trong mẫu URL của Project (Jenkins PROD dùng thư mục PROD)",
      p.stdout.strip() == "[('svc', 'https://jk/PROD/svc')] [('svc', 'https://jk/PROD/svc')] [('svc', 'https://jk/UAT/svc')]", [p.stdout, p.stderr[-300:]])
p = subprocess.run([sys.executable, "-c", "import jenkins_cfm as K; print(K.J.GATE_QUA_PROD == K.J.GATE_QUA == ('SUCCESS', 'UNSTABLE'))"], cwd=G, capture_output=True,
                   text=True, timeout=60, env={**env3, "JIG_SKILLS": str(G / "bo-skill")})
check("FR-122", "gate PROD với skill thật: build UNSTABLE trên PREPROD tính là qua như các env khác", p.stdout.strip() == "True", [p.stdout, p.stderr[-300:]])

print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)

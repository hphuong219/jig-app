#!/usr/bin/env python3
"""thay_doi.py — FR-53 Thấy thay đổi trước khi duyệt: jenkins_cfm.py thay-doi (skill giả), cau/jenkins.changes (runner giả).

    python3 tests/thay_doi.py

Không gọi mạng: DEVOPS_TOOL_HOME, HOME trỏ vào thư mục tạm; skill Jenkins là tệp giả.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-thaydoi-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))  # FR-100: security giả, không chạm Keychain thật
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
(T / "goc").mkdir()
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:500] if not ok else ""))
    sai += not ok


(T / "sk/jenkins/scripts").mkdir(parents=True)
(T / "sk/jenkins/scripts/jenkins.py").write_text("""
import urllib.parse
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def findjobs(*a): return []
def enc(s): return urllib.parse.quote(s, safe="")
def cfg_url(k): return "https://gl.x/"
st = {"jk": None, "gl": None, "tu": "v1.2.0", "n": 4, "lui": 0}
goi = []
class Jenkins:
    url = "https://jk/"
    def __init__(self, k): pass
    def get(self, u, tree=""):
        goi.append(u)
        if st["jk"]: raise HttpError(st["jk"], u)
        return {"number": 805, "timestamp": 5, "actions": []}
def param(info, k): return st["tu"] if k == "RC_TAG" else ""
class GitLab:
    def get(self, p):
        goi.append(p)
        if st["gl"]: raise HttpError(st["gl"], p)
        if "from=v1.3.0" in p: return {"commits": [{"short_id": "x"}] * st["lui"]}
        return {"commits": [{"short_id": "c%02d" % i, "title": "t%d" % i, "author_name": "a%d" % i} for i in range(st["n"])]}
""")
(T / "goc2").mkdir()
(T / "goc2/.skills").symlink_to(T / "sk")
code = """import json, jenkins_cfm as K
K.P.of_build = lambda u: ('UAT', 'svc') if u.startswith('https://jk/ok/') else None
K.P.url_job = lambda base, e, r: base + 'job/' + e + '/' + r + '/'
K.P.gitlab = lambda r: 'g/svc'
def lan(**st):
    K.J.st.update(st); K.J.goi.clear(); K.changes('https://jk/ok/9/', 'v1.3.0'); print(json.dumps(K.J.goi))
lan()
lan(n=14)
lan(n=0, tu='v1.4.0', lui=2)
lan(n=0, tu='v1.3.0', lui=0)
lan(n=3, tu='v1.2.0', gl=500)
lan(gl=None, jk=401)
lan(jk=404)
K.changes('https://evil/9/', 'v1')
"""
r = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=60, env={**os.environ, "DEVOPS_TOOL_HOME": str(T / "goc2")})
L = r.stdout.strip().splitlines()
try:
    o = [json.loads(x) for x in L]
    a, ga, b, _, c, _, d, _, e, _, f, gf, h, _, z = o
except ValueError:
    a = b = c = d = e = f = h = z = {}
    ga = gf = []
    print(r.stdout[-800:], r.stderr[-800:])
check("FR-53", "tag đang chạy là tag build thành công gần nhất của đúng job env; 4 commit, mới nhất trước, tác giả, link so sánh trên GitLab (tiêu chí 1)",
      a.get("tu") == "v1.2.0" and a.get("tu_so") == 805 and a.get("den") == "v1.3.0" and a.get("so_commit") == 4 and [x["sha"] for x in a["commit"]] == ["c03", "c02", "c01", "c00"]
      and a["commit"][0] == {"sha": "c03", "tieu_de": "t3", "tac_gia": "a3"} and a.get("link") == "https://gl.x/g/svc/-/compare/v1.2.0...v1.3.0"
      and "https://jk/job/UAT/svc/lastSuccessfulBuild/api/json" in ga and any("compare?from=v1.2.0&to=v1.3.0" in x for x in ga), [a, ga])
check("FR-53", "nhiều commit: đếm đủ, chỉ gửi 10 commit mới nhất", b.get("so_commit") == 14 and len(b["commit"]) == 10 and b["commit"][0]["sha"] == "c13", b)
check("FR-53", "tag sắp lên cũ hơn tag đang chạy: cu_hon (tiêu chí 4)", c.get("cu_hon") is True and c.get("so_commit") == 0, c)
check("FR-53", "hai tag bằng nhau: 0 commit, không cu_hon (trang tự cảnh báo khi tu == den)", d.get("so_commit") == 0 and not d.get("cu_hon") and d.get("tu") == d.get("den"), d)
check("FR-53", "GitLab lỗi: có tag đang chạy, không có so_commit (không bao giờ 0 commit) (tiêu chí 3)", e.get("tu") == "v1.2.0" and "so_commit" not in e and e.get("loi_gitlab") == "JIG_LOI tu_choi 500", e)
check("FR-53", "Jenkins lỗi: không đọc GitLab, báo lỗi Jenkins", f.get("loi_jenkins") == "JIG_LOI het_han 401" and "so_commit" not in f and not any("compare" in x for x in gf), [f, gf])
check("FR-53", "env chưa có build thành công (404): tu rỗng, không phải lỗi", h.get("tu") == "" and "loi_jenkins" not in h, h)
check("FR-53", "build không thuộc Project: từ chối, không gọi gì", z.get("loi_jenkins") == "JIG_LOI tu_choi 400", z)

from cau import runner  # noqa: E402
from man.cho.cau import approve as jenkins  # noqa: E402  FR-215: thay đổi sắp duyệt ở màn Waiting
from nguon.jenkins import client as jk_src  # noqa: E402

goi = []
jk_src.pending = lambda new=False: {"build": [{"url": "https://jk/ok/9/", "env": "UAT", "rc_tag": "v1.3.0", "image_tag": "img"}, {"url": "https://jk/pt/1/", "env": "PT", "rc_tag": "", "image_tag": "img7"}]}
dap = {}
runner.run = lambda *a, limit=0, project="": (goi.append(a), dap.get(a[1], (0, "{}")))[1]
dap["https://jk/ok/9/"] = (0, "rác\n" + json.dumps({"tu": "v1.2.0", "den": "v1.3.0", "so_commit": 2, "commit": [], "loi_gitlab": "JIG_LOI khong_toi 0"}))
k = jenkins.changes("https://jk/ok/9/")
check("FR-53", "cầu lấy tag sắp lên từ danh sách chờ duyệt của chính nó, không nhận từ trang; lỗi GitLab thành câu", goi == [("thay-doi", "https://jk/ok/9/", "v1.3.0")] and k["loi_gitlab"].startswith("Cannot reach GitLab"), [goi, k])
jenkins.changes("https://jk/ok/9/")
check("FR-53", "đệm theo build và tag: mở lại hộp không gọi lại", len(goi) == 1, goi)
jenkins.changes("https://jk/pt/1/")
check("FR-53", "env PT so theo IMAGE_TAG như gate", goi[-1] == ("thay-doi", "https://jk/pt/1/", "img7"), goi)
check("FR-53", "build không còn chờ duyệt thì nói rõ, không gọi skill", jenkins.changes("https://jk/khac/1/") == {"loi": "This build is no longer waiting for approval."} and len(goi) == 2, goi)
dap["https://jk/ok/8/"] = (1, "JIG_LOI khong_toi 0")
jk_src.pending = lambda new=False: {"build": [{"url": "https://jk/ok/8/", "env": "UAT", "rc_tag": "v2", "image_tag": ""}]}
k = jenkins.changes("https://jk/ok/8/")
check("FR-53", "lệnh hỏng hẳn: changes unknown kèm câu lỗi, có tag sắp lên", k.get("loi", "").startswith("Cannot reach Jenkins") and k.get("den") == "v2", k)
src = (G / "man/cho/cau/__init__.py").read_text(encoding="utf-8")  # FR-215: đường của màn Waiting
check("FR-53", "cầu có GET /thay-doi", '"/thay-doi"' in src and "approve.changes(" in src)
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)

#!/usr/bin/env python3
"""argo_commit.py — FR-164 (AC-250) phần cầu: commit của service suy từ image tag (`jenkins_cfm.py tag-commit`, GitLab giả), đệm theo (Project, repo, tag) ở cầu,
lỗi của một tag đệm 5 phút; `/argo/ban` đệm theo (app, revision).

    python3 tests/argo_commit.py

Không gọi mạng: HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm; skill Jenkins là tệp giả có GitLab giả ghi lại từng đường đã hỏi.
Phần cầu thay runner.run và argo.child bằng hàm giả đếm lời gọi, nên không có tiến trình con nào chạm GitLab hay Argo.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-commit-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
for k in ("JENKINS_PROD_URL", "ARGO_PROD_URL", "JENKINS_NONPROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "GITLAB_URL"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:700] if not ok else ""))
    sai += not ok


# Skill giả: GitLab trả theo bảng đường -> (mã, thân); ghi lại mọi đường đã hỏi.
(T / "goc/.skills/jenkins/scripts/jenkins.py").write_text('''
import json, os, urllib.parse
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def findjobs(*a): return []
def enc(s): return urllib.parse.quote(s, safe="")
def cfg_url(key): return "https://gitlab.example/"
goi = []
GL = json.loads(os.environ.get("GL_GIA", "{}"))
class GitLab:
    def __init__(self): self._tok = "khong-that"
    def get(self, path):
        goi.append(path)
        code, body = GL.get(path, [404, None])
        if code != 200: raise HttpError(code, path, "")
        return body
''')

ID_HEX = "abcdef0123456789abcdef0123456789abcdef01"
ID_RC = "1234567890abcdef1234567890abcdef12345678"
P_ORDER = "projects/aeh%2Fboundaries%2Forder-svc/repository"
GL = {
    f"{P_ORDER}/commits/abcdef01": [200, {"id": ID_HEX, "short_id": "abcdef01", "title": "Fix order total " + "t" * 200, "author_name": "Lan Nguyen"}],
    f"{P_ORDER}/tags/rc-1.2.0": [200, {"name": "rc-1.2.0", "commit": {"id": ID_RC, "short_id": "12345678", "title": "Release 1.2.0", "author_name": "Minh"}}],
    f"{P_ORDER}/tags/rc-9.9.9": [404, None],
    f"{P_ORDER}/tags/v-cam": [403, None],
}
code = """import json, sys, jenkins_cfm as K
K.SERVICES = {'order-svc': 1, 'pay-svc': 1}
K.P.gitlab = lambda r: {'order-svc': 'aeh/boundaries/order-svc'}.get(r, '')
print(json.dumps('tag-commit' in K.READS))
K.tag_commit(sys.argv[1:]); print(json.dumps(K.J.goi))
"""
cap = ["order-svc=abcdef01", "order-svc=rc-1.2.0", "order-svc=rc-9.9.9", "pay-svc=rc-1.2.0", "order-svc=v-cam", "ngoai=rc-1", "order-svc=rc-1.2.0"]
p = subprocess.run([sys.executable, "-c", code, *cap], cwd=G, capture_output=True, text=True, timeout=60, env={**os.environ, "GL_GIA": json.dumps(GL)})
L = p.stdout.strip().splitlines()
try:
    doc, ra, goi = [json.loads(x) for x in L[-3:]]
except ValueError:
    doc, ra, goi = False, {}, []
    print(p.stdout[-800:], p.stderr[-800:])
c = ra.get("commit") or {}
check("AC-250", "tag-commit là lệnh đọc (lỗi in JIG_LOI)", doc is True)
h = c.get("order-svc|abcdef01") or {}
check("AC-250", "tag hex: chính là commit, sha 8 ký tự, id đủ, tiêu đề ≤160, tác giả, link GitLab", h == {"sha": "abcdef01", "id": ID_HEX, "tieu_de": ("Fix order total " + "t" * 200)[:160], "tac_gia": "Lan Nguyen",
      "link": "https://gitlab.example/aeh/boundaries/order-svc/-/commit/" + ID_HEX}, h)
r = c.get("order-svc|rc-1.2.0") or {}
check("AC-250", "tag rc-…: tra tag trên GitLab lấy commit", r.get("id") == ID_RC and r.get("sha") == "12345678" and r.get("tieu_de") == "Release 1.2.0" and r.get("link", "").endswith("/-/commit/" + ID_RC), r)
check("AC-250", "tag không có trên GitLab: câu nói rõ", c.get("order-svc|rc-9.9.9") == {"loi": "Tag rc-9.9.9 is not on GitLab."}, c.get("order-svc|rc-9.9.9"))
check("AC-250", "repo không có link GitLab (của Project hay ngoài Project): không hỏi GitLab", c.get("pay-svc|rc-1.2.0") == {"loi": "This repo has no GitLab link."} == c.get("ngoai|rc-1")
      and not [g for g in goi if "pay-svc" in g or "ngoai" in g], [c.get("pay-svc|rc-1.2.0"), goi])
check("AC-250", "GitLab từ chối mã khác: nêu mã HTTP", c.get("order-svc|v-cam") == {"loi": "GitLab refused (HTTP 403)."}, c.get("order-svc|v-cam"))
check("AC-250", "cặp trùng chỉ hỏi một lần; tag hex đi commits/, tag khác đi tags/", sorted(goi) == sorted([f"{P_ORDER}/commits/abcdef01", f"{P_ORDER}/tags/rc-1.2.0", f"{P_ORDER}/tags/rc-9.9.9", f"{P_ORDER}/tags/v-cam"]), goi)
check("AC-250", "không in token GitLab", "khong-that" not in p.stdout + p.stderr)

GL401 = {f"{P_ORDER}/commits/abcdef01": [401, None]}
code401 = """import sys, jenkins_cfm as K
K.SERVICES = {'order-svc': 1}
K.P.gitlab = lambda r: 'aeh/boundaries/order-svc'
sys.argv = ['jenkins_cfm.py', 'tag-commit', 'order-svc=abcdef01']
try:
    K.main_entry()
except (K.J.HttpError, OSError) as e:
    print(K.error_kind(e), file=sys.stderr); sys.exit(1)
"""
p = subprocess.run([sys.executable, "-c", code401], cwd=G, capture_output=True, text=True, timeout=60, env={**os.environ, "GL_GIA": json.dumps(GL401)})
check("AC-250", "token GitLab hỏng (401): lỗi chung của cả lệnh, không phải lỗi của tag", p.returncode == 1 and "JIG_LOI het_han 401" in p.stderr, [p.returncode, p.stderr[-300:]])

# Cầu: đệm theo (Project, repo, tag)
import du_an  # noqa: E402
from cau import runner  # noqa: E402
from man.argo.cau import argo

GOI: list = []
TRA = {"order-svc=abcdef01": {"sha": "abcdef01", "id": ID_HEX, "tieu_de": "Fix token=abc123", "tac_gia": "Lan", "link": "https://gitlab.example/x/-/commit/" + ID_HEX},
       "order-svc=rc-9.9.9": {"loi": "Tag rc-9.9.9 is not on GitLab."}}
LOI_CHUNG = []


def run_gia(*a, limit=0, project=""):
    GOI.append(a)
    if LOI_CHUNG:
        return 1, "JIG_LOI khong_toi 0\n"
    return 0, json.dumps({"commit": {x.replace("=", "|", 1): TRA.get(x, {"loi": "This repo has no GitLab link."}) for x in a[1:]}}) + "\n"


runner.run = run_gia
k = argo.commits(["order-svc=abcdef01", "order-svc=rc-9.9.9"])
check("AC-250", "cầu: một tiến trình con cho mọi cặp chưa có; câu đã che", GOI == [("tag-commit", "order-svc=abcdef01", "order-svc=rc-9.9.9")]
      and k["commit"]["order-svc|abcdef01"]["tieu_de"] == "Fix token=[hidden by Jig]" and k["commit"]["order-svc|rc-9.9.9"] == {"loi": "Tag rc-9.9.9 is not on GitLab."}, [GOI, k])
GOI.clear()
k2 = argo.commits(["order-svc=abcdef01", "order-svc=rc-9.9.9"])
check("AC-250", "cầu: lần hai cùng tag không gọi tiến trình con (thành công và lỗi đều còn trong đệm)", not GOI and k2 == k, [GOI, k2])
GOI.clear()
argo.commits(["order-svc=abcdef01", "order-svc=rc-2.0.0"])
check("AC-250", "cầu: chỉ hỏi cặp chưa có trong đệm", GOI == [("tag-commit", "order-svc=rc-2.0.0")], GOI)
goc_time = time.time
try:
    time.time = lambda: goc_time() + argo.COMMIT_ERROR_TTL - 5
    GOI.clear()
    argo.commits(["order-svc=rc-9.9.9"])
    truoc = list(GOI)
    time.time = lambda: goc_time() + argo.COMMIT_ERROR_TTL + 5
    GOI.clear()
    argo.commits(["order-svc=rc-9.9.9", "order-svc=abcdef01"])
    sau = list(GOI)
finally:
    time.time = goc_time
check("AC-250", "cầu: lỗi của tag giữ 5 phút rồi hỏi lại; commit đã đọc được giữ mãi", truoc == [] and sau == [("tag-commit", "order-svc=rc-9.9.9")], [truoc, sau])
GOI.clear()
LOI_CHUNG.append(1)
k = argo.commits(["order-svc=v9"])
LOI_CHUNG.clear()
k2 = argo.commits(["order-svc=v9"])
check("AC-250", "cầu: lỗi chung (mạng, token) trả câu, không đệm", "Cannot reach GitLab" in k.get("loi", "") and "commit" not in k and len(GOI) == 2 and "order-svc|v9" in k2.get("commit", {}), [k, GOI])
GOI.clear()
k = argo.commits([f"order-svc=v{i}" for i in range(41)])
check("AC-250", "cầu: quá 40 cặp một lần thì từ chối, không gọi tiến trình con", "at most 40" in k.get("loi", "") and not GOI, k)
k = argo.commits(["order-svc=../../x", "khong-co-dau-bang"])
check("AC-250", "cầu: cặp sai khuôn không tới tiến trình con", not GOI and all(v.get("loi") for v in k["commit"].values()), k)
GOI.clear()
argo.commit_memo[("du-an-khac", "order-svc", "rc-7.0.0")] = (None, {"sha": "deadbeef", "id": "deadbeef" * 5, "tieu_de": "của Project khác", "tac_gia": "", "link": ""})
k = argo.commits(["order-svc=rc-7.0.0"])
check("AC-250", "cầu: đệm theo Project, commit đã tra ở Project khác không trả cho Project này", GOI == [("tag-commit", "order-svc=rc-7.0.0")] and k["commit"]["order-svc|rc-7.0.0"].get("sha") != "deadbeef", [GOI, k])
truoc = len(argo.commit_memo)
__import__("cau.owner", fromlist=["forget"]).forget(du_an.code())  # đường after_project_switch gọi
check("AC-250", "cầu: Project đổi repo thì bỏ commit đã tra của Project đó", truoc > 0 and not [x for x in argo.commit_memo if x[0] == du_an.code()], truoc)

# Cầu: /argo/ban đệm theo (app, revision)
REV = "e" * 40
CON: list = []
argo.find_app = lambda a: {"sit-cfm-order-svc": ("order-svc", "SIT")}.get(a)


def child_gia(*a, limit=60):
    CON.append(a)
    if a[3] == "f" * 40:
        return {"loi": "argo"}
    return {"chu": "Bump image glpat-ABCDEFGHIJKLMNOP", "ai": "Lan", "luc": "2026-11-30T08:00:00Z"}


argo.child = child_gia
b1, b2 = argo.revision("sit-cfm-order-svc", REV), argo.revision("sit-cfm-order-svc", REV)
check("AC-250", "/argo/ban: đọc một lần cho mỗi (app, revision), env lấy từ bảng của cầu, câu đã che", b1 == b2 == {"chu": "Bump image [hidden by Jig]", "ai": "Lan", "luc": "2026-11-30T08:00:00Z"}
      and CON == [("ban-xem", "sit", "sit-cfm-order-svc", REV)], [b1, CON])
argo.revision("sit-cfm-order-svc", "d" * 40)
check("AC-250", "/argo/ban: revision khác thì đọc riêng", len(CON) == 2 and CON[-1][3] == "d" * 40, CON)
x1, x2 = argo.revision("sit-cfm-order-svc", "f" * 40), argo.revision("sit-cfm-order-svc", "f" * 40)
check("AC-250", "/argo/ban: lỗi không đệm, trả kiểu và câu", x1.get("loi") == "argo" and x1.get("cau") and len(CON) == 4, [x1, CON])
check("AC-250", "/argo/ban: app không thuộc bảng của Project thì từ chối, không gọi tiến trình con", argo.revision("sit-cfm-khac", REV).get("loi") == "khong-app" and len(CON) == 4)

shutil.rmtree(T, ignore_errors=True)
print("\n" + ("XANH" if not sai else f"ĐỎ: {sai} mục hỏng"))
sys.exit(1 if sai else 0)

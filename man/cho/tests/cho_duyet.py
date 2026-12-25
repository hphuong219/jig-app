#!/usr/bin/env python3
"""cho_duyet.py — cầu của màn Waiting Midnight (PRD Jig Midnight FR-175 đến FR-178; AC-268, AC-269, AC-270, AC-271):
- nguon/jenkins/waiting_read.py với skill Jenkins giả hai cụm: env có Approval (PT, UAT, PREPROD; không SIT), PREPROD theo PREPROD uses đọc cụm PROD bằng
  client PROD, Not set khi chưa có địa chỉ PROD, stage và lúc dừng ở Approval (wfapi), ai đã duyệt hay từ chối (xu-ly);
- man/cho/cau/board.py: gom Project, đệm theo nguồn (Jenkins 25 giây, GitLab theo chu kỳ, Refresh đọc lại), lỗi thành «?» kèm lần đọc được;
- man/cho/cau/approve.answer_waiting: Approve, Reject theo lô qua /duyet/nhieu (server kiểm mã), lý do ≥ 3 ký tự, gõ env ở PREPROD/PROD, 1 đến 20 mục,
  mục cùng env, build rời hàng chờ giữa lúc mở hộp, build có tham số, PROD không còn phiên (AC-378), không chặn theo gate;
- man/cho/cau/mr.py: Approve MR không hỏi mã, đúng sha; Merge không gõ nhánh (D-16), nhánh đích đổi thì không gửi (D-32), lý do khoá.

    python3 man/cho/tests/cho_duyet.py

Không mạng: HOME, DEVOPS_TOOL_HOME ở thư mục tạm; skill Jenkins là tệp giả; cầu gọi runner.run và waiting_src.read giả.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import types
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-choduyet-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
os.environ.pop("JIG_DU_AN", None)
(T / "goc").mkdir()
KHAC = {"ma": "khac", "ten": "Other", "sm_tag": "khac", "envs": ["SIT", "PT", "UAT", "PREPROD"], "gitlab_nhom": "g/khac", "repos": {"svc": {"nhom": "n", "jenkins": "O/{env}/svc", "gitlab": "g/khac/svc"}}}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "khac", "ds": [KHAC], "ghi_de": {}}), encoding="utf-8")
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:700] if not ok else ""))
    sai += not ok


# ── 1. waiting_read.py với skill giả hai cụm (AC-268, FR-176 thời gian chờ, FR-177 xu-ly) ──
SK = T / "goc/.skills/jenkins/scripts"
SK.mkdir(parents=True)
(SK / "jenkins.py").write_text('''
import os
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def findjobs(*a): return []
def glproj(gl, repo): return [repo]
def cfg_url(k): return os.environ.get(k, "")
def enc(s): return s
NP, PR = "https://jk", "https://jkp"
J = lambda base, e, so: f"{base}/job/O/job/{e}/job/svc/{so}/"
RUN = {NP: [J(NP, "SIT", 1), J(NP, "PT", 2), J(NP, "UAT", 3), J(NP, "UAT", 4), J(NP, "UAT", 5), "https://jk/job/X/job/UAT/job/la/9/"], PR: [J(PR, "PREPROD", 7)]}
DONE = {J(NP, "UAT", 30): [{"_class": "org.jenkinsci.plugins.workflow.support.steps.input.ApproverAction", "userId": "huypq", "userName": "Huy Pham"}],
        J(NP, "UAT", 31): [{"_class": "jenkins.model.InterruptedBuildAction", "causes": [{"_class": "org.jenkinsci.plugins.workflow.support.steps.input.Rejection", "userId": "thutt", "userName": "Thu Tran"}]}],
        J(NP, "UAT", 32): []}
class Jenkins:
    def __init__(self, kind="nonprod"):
        self.kind = kind
        self.url = PR if kind == "prod" else NP
    def get(self, u, tree=None):
        if u.endswith("/me/api/json"): return {"id": "phuong", "fullName": "Phuong L"}
        if u.endswith("/wfapi/describe"):
            return {"stages": [{"name": "Checkout", "status": "SUCCESS"}, {"name": "Build", "status": "SUCCESS"}, {"name": "Approval", "status": "PAUSED_PENDING_INPUT",
                                "startTimeMillis": 1000000, "durationMillis": 600000, "pauseDurationMillis": 540000}]}
        so = int(u.rstrip("/").split("/")[-3]) if u.endswith("api/json") else 0
        b = u[: -len("api/json")]
        if b in DONE: return {"building": b.endswith("/30/"), "result": None if b.endswith("/30/") else "ABORTED", "actions": DONE[b]}
        return {"number": so, "timestamp": 900000, "actions": [{"parameters": [{"name": "RC_TAG", "value": "v1.0.%d" % so}]}, {"causes": [{"userId": "lan", "userName": "Lan Nguyen"}]}]}
def running(jk): return RUN[jk.url]
def inputs(jk, b):
    if b in DONE: return []
    if b.endswith("/4/"): return [{"id": "Ap4", "message": "Deploy?", "inputs": [{"name": "X"}]}]
    return [{"id": "Ap" + b.rstrip("/").split("/")[-1], "message": "Deploy?"}]
def who(info): return "x"
def param(info, k):
    for a in info.get("actions") or []:
        for p in a.get("parameters") or []:
            if p.get("name") == k: return p.get("value")
    return None
def main(): print("OK")
''', encoding="utf-8")
ENV2 = {**os.environ, "JIG_DU_AN": "khac", "JIG_SKILLS": str(T / "goc/.skills"), "JENKINS_NONPROD_URL": "https://jk", "JENKINS_URL": "https://jk", "JENKINS_PROD_URL": "https://jkp",
        "JIG_PREPROD_USES": "prod", "PYTHONDONTWRITEBYTECODE": "1"}


def wr(*a, **env):
    r = subprocess.run([sys.executable, str(G / "nguon/jenkins/waiting_read.py"), *a], cwd=G, capture_output=True, text=True, timeout=60, env={**ENV2, **env})
    try:
        return json.loads(r.stdout.strip().splitlines()[-1])
    except (IndexError, ValueError):
        return {"_out": r.stdout[-800:], "_err": r.stderr[-800:]}


k = wr("doc", "jenkins")
envs = [(b["env"], b["so"], b["cum"]) for b in k.get("build", [])]
check("AC-425", "D-80: nguồn có URL Jenkins PROD thì danh sách env có PROD (sau PREPROD), theo nguồn không theo Project.envs; SIT không có",
      k.get("envs") == ["PT", "UAT", "PREPROD", "PROD"], k.get("envs"))
check("AC-268", "env có Approval của Project: PT, UAT, PREPROD (không SIT, M-W7: PT có); build SIT và build ngoài Project không vào",
      k.get("envs", [])[:3] == ["PT", "UAT", "PREPROD"] and sorted(e for e, _, _ in envs) == ["PREPROD", "PT", "UAT", "UAT", "UAT"] and all(s != 1 for _, s, _ in envs), k)
check("AC-268", "PREPROD theo PREPROD uses = prod: đọc ở cụm PROD (địa chỉ PROD), env khác ở NON-PROD", ("PREPROD", 7, "prod") in envs and ("UAT", 3, "nonprod") in envs, envs)
b3 = next((b for b in k.get("build", []) if b["so"] == 3), {})
check("AC-269", "thời gian chờ tính từ lúc dừng ở Approval (wfapi: đầu stage + phần chạy trước khi dừng), không từ lúc build bắt đầu",
      b3.get("cho_tu") == 1000000 + 60000 and b3.get("luc") == 900000, b3)
check("AC-269", "stage thật của wfapi thành bước stepper (M-J1); tag, người chạy, id input", [s["tt"] for s in b3.get("stage", [])] == ["done", "done", "wait"]
      and b3.get("tag") == "v1.0.3" and b3.get("ai") == "Lan Nguyen" and b3.get("id") == "Ap3" and b3.get("duoc") is True, b3)
b4 = next((b for b in k.get("build", []) if b["so"] == 4), {})
check("AC-269", "build có ô tham số: duoc false (trang ghi Answer in Jenkins)", b4.get("duoc") is False and b4.get("co_tham_so") is True, b4)
k2 = wr("doc", "jenkins", JENKINS_PROD_URL="")
check("AC-268", "Jenkins PROD chưa đặt địa chỉ: PREPROD vào chua_dat (Not set), không đọc PREPROD bằng địa chỉ nonprod; NON-PROD vẫn đọc",
      k2.get("chua_dat") == ["PREPROD"] and all(b["env"] != "PREPROD" for b in k2.get("build", [])) and len(k2.get("build", [])) == 4 and not k2.get("loi"), k2)
check("AC-425", "D-80: không URL Jenkins PROD thì danh sách env không có PROD", "PROD" not in k2.get("envs", ["PROD"]), k2.get("envs"))
k3 = wr("doc", "jenkins", JIG_PREPROD_USES="nonprod")
check("AC-268", "PREPROD uses = nonprod: không đọc cụm PROD", all(b["cum"] == "nonprod" for b in k3.get("build", [])) and not k3.get("chua_dat"), k3)
x = wr("xu-ly", "https://jk/job/O/job/UAT/job/svc/30/", "https://jk/job/O/job/UAT/job/svc/31/", "https://jk/job/O/job/UAT/job/svc/32/", "https://jk/job/O/job/UAT/job/svc/3/", "https://khac/1/").get("xu_ly", {})
check("AC-270", "xu-ly: ApproverAction là approved kèm tên; Rejection là rejected kèm tên; không ghi tên thì ai rỗng; còn chờ hay ngoài Project thì kq rỗng",
      x.get("https://jk/job/O/job/UAT/job/svc/30/") == {"kq": "approved", "ai": "Huy Pham"} and x.get("https://jk/job/O/job/UAT/job/svc/31/") == {"kq": "rejected", "ai": "Thu Tran"}
      and x.get("https://jk/job/O/job/UAT/job/svc/32/") == {"kq": "rejected", "ai": ""} and x.get("https://jk/job/O/job/UAT/job/svc/3/") == {"kq": "", "ai": ""}
      and x.get("https://khac/1/") == {"kq": "", "ai": ""}, x)
g = subprocess.run([sys.executable, "-c", """
import json, sys
sys.argv = ['x']
sys.path.insert(0, 'nguon/jenkins')
import waiting_read as R
class GL:
    def get(self, path):
        assert path == 'projects/1/merge_requests/7/discussions?per_page=100', path
        return [{'notes': [{'resolvable': True, 'resolved': False}]}, {'notes': [{'resolvable': True, 'resolved': True}]}, {'notes': [{'resolvable': False}]}, {'notes': [{'resolvable': True, 'resolved': False}]}]
R.J.GitLab = GL
R.K.mr_read = lambda: {'mr': [dict(pid=1, iid=1, repo='svc', sha='a', duoc=True), dict(pid=1, iid=7, sha='b', duoc=True, gop='discussions_not_resolved'), dict(pid=1, iid=2, nhap=True, duoc=True), dict(pid=1, iid=3, da_duyet=True, duoc=True),
    dict(pid=1, iid=4, duoc=False), dict(pid=1, iid=5, duoc=None), dict(pid=1, iid=6, duoc=True, loi=403)], 'nhom': 'g/khac', 'loi_repo': {'web': 403}}
print(json.dumps(R.read('gitlab')))
"""], cwd=G, capture_output=True, text=True, timeout=60, env=ENV2)
try:
    gk = json.loads(g.stdout.strip().splitlines()[-1])
except (IndexError, ValueError):
    gk = {"_err": g.stderr[-600:]}
check("AC-271", "MR cần tôi: không nháp, tôi chưa duyệt, GitLab cho duyệt (user_can_approve); MR tôi đã duyệt riêng ở mr_da; nhóm GitLab; repo đọc lỗi vào mot_phan; số thread chưa giải quyết khi GitLab báo discussions_not_resolved",
      [m["iid"] for m in gk.get("mr", [])] == [1, 7] and [m.get("threads") for m in gk.get("mr", [])] == [None, 2] and [m["iid"] for m in gk.get("mr_da", [])] == [3] and gk.get("nhom") == "g/khac" and gk.get("mot_phan") == {"gitlab": ["web"]}, gk)

# ── 2. cầu: board, approve, mr với runner, waiting_src giả ──
os.environ["JIG_SKILLS"] = str(T / "goc/.skills")
import du_an  # noqa: E402

from cau import confirm, routes, runner  # noqa: E402
from man.cho import cau as M  # noqa: E402
from man.cho.cau import approve, board, mr, waiting  # noqa: E402
from nguon.jenkins import waiting_src  # noqa: E402

goi, doc_goi = [], []
B = lambda so, env="UAT", **o: {"url": f"https://jk/job/O/job/{env}/job/svc/{so}/", "id": f"Ap{so}", "env": env, "repo": "svc", "so": so, "rc_tag": "v1", "image_tag": "", "duoc": True, **o}
NOW = [1_000_000.0]
board.time = types.SimpleNamespace(time=lambda: NOW[0], strftime=time.strftime, localtime=time.localtime)
ngoai_start = []
peek_real = waiting.outside_peek
waiting.outside_peek = lambda rest, start=True: ngoai_start.append(start) or {"ds": [], "dem": 0, "loi": [], "dang_doc": []}
DAP = {}


def fake_read(project, which="all", new=False):
    doc_goi.append((project, which))
    k = DAP.get(project) or {"du_an": project, "envs": [], "build": [], "mr": [], "mr_da": [], "nhom": "", "loi": {}, "mot_phan": {}, "chua_dat": []}
    return {**k, "rc": 0}


read_real = waiting_src.read  # AC-606: ca 403 dùng read thật (gắn quyền từ đệm của client) với waiting_src.run giả
waiting_src.read = fake_read


def fake_run(*a, limit=0, project=""):
    goi.append(a)
    return 0, "OK"


runner.run = fake_run
DAP["khac"] = {"du_an": "khac", "envs": ["PT", "UAT", "PREPROD"], "build": [B(3), B(4, duoc=False), B(7, "PREPROD")], "mr": [{"pid": 1, "iid": 1, "repo": "svc", "luc": "2026-11-30T01:00:00Z"}],
               "mr_da": [], "nhom": "g/khac", "loi": {}, "mot_phan": {}, "chua_dat": []}
with du_an.scope("khac"):
    v = board.view()
check("AC-267", "board: build, MR, env có Approval, nhóm GitLab của workspace; số = build chờ + MR cần tôi",
      [b["so"] for b in v["build"]] == [3, 4, 7] and v["envs"] == ["PT", "UAT", "PREPROD"] and v["nhom"] == ["g/khac"] and v["dem"] == 4 and all(b["du_an"] == "khac" for b in v["build"]), v)
n0 = len(doc_goi)
with du_an.scope("khac"):
    board.view()
check("AC-270", "trong 25 giây không đọc lại", len(doc_goi) == n0, doc_goi)
NOW[0] += 26
with du_an.scope("khac"):
    board.view()
check("AC-270", "sau 25 giây (trang đọc mỗi 45 giây, AC-685): chỉ đọc lại Jenkins, GitLab theo chu kỳ", [w for p, w in doc_goi[n0:] if p == "khac"] == ["jenkins"], doc_goi[n0:])
NOW[0] += 6
n1 = len(doc_goi)
with du_an.scope("khac"):
    board.view(True)
check("AC-270", "Refresh: đọc lại cả Jenkins và GitLab", [w for p, w in doc_goi[n1:] if p == "khac"] == ["all"], doc_goi[n1:])
with du_an.scope("khac"):
    board.view(quiet=True)
check("AC-459", "phần ngoài workspace: đọc thường và Refresh chỉ đọc theo đệm (không có cờ Refresh); đọc nền khi màn ẩn (?nen=1) không kéo nó",
      ngoai_start[:-1] and all(x is True for x in ngoai_start[:-1]) and ngoai_start[-1] is False and "nen" in (G / "man/cho/cau/__init__.py").read_text()
      and "/cho/doc?nen=1" in (G / "man/cho/trang/cho.js").read_text(), ngoai_start)
board.cache.clear()


# AC-786: GitLab còn đang tính trạng thái merge của một MR thì cầu không giữ câu trả lời đó cả chu kỳ, và không đọc lại mãi
def doc_gitlab(giay: int, buoc: int = 8) -> int:
    """Trang gọi /cho/doc mỗi `buoc` giây trong `giay` giây. → số lượt cầu đọc GitLab. vd MR đã mergeable: doc_gitlab(80) → 0 khi đệm còn hạn"""
    n = len(doc_goi)
    for _ in range(giay // buoc):
        NOW[0] += buoc
        with du_an.scope("khac"):
            board.view()
    return sum(p == "khac" and w in ("gitlab", "all") for p, w in doc_goi[n:])


mr_khac = DAP["khac"]["mr"]
r786 = {}
for tt in ("checking", "unchecked", "preparing", "approvals_syncing"):
    DAP["khac"] = {**DAP["khac"], "mr": [{**mr_khac[0], "gop": tt}]}
    board.cache.clear()
    with du_an.scope("khac"):
        board.view()
    som = doc_gitlab(8)
    DAP["khac"] = {**DAP["khac"], "mr": [{**mr_khac[0], "gop": "mergeable"}]}
    r786[tt] = [som, doc_gitlab(8), doc_gitlab(240)]
check("AC-786", "MR GitLab đang tính lại: lượt gọi sau 8 giây đọc lại GitLab; tính xong thì về chu kỳ thường", all(v == [1, 1, 0] for v in r786.values()), r786)
DAP["khac"] = {**DAP["khac"], "mr": [{**mr_khac[0], "gop": "unchecked"}]}
board.cache.clear()
r786 = [doc_gitlab(600), doc_gitlab(1200)]
check("AC-786", "GitLab đang tính mãi: 10 phút đầu đọc lại có hạn, sau đó về chu kỳ thường", 3 <= r786[0] <= 12 and r786[1] <= 5, r786)


def gitlab_tra(*ds, loi: bool = False) -> None:
    """GitLab trả các MR (iid, gop) cho Project khac. vd gitlab_tra((1, "unchecked"), (2, "mergeable")); loi: lượt đọc GitLab hỏng"""
    DAP["khac"] = {**DAP["khac"], "mr": [{**mr_khac[0], "iid": i, "sha": f"s{i}", "gop": g} for i, g in ds], "loi": {"gitlab": "JIG_LOI mang 0"} if loi else {}}


KET, XONG = (1, "unchecked"), (2, "mergeable")
gitlab_tra(KET, XONG)
board.cache.clear()
doc_gitlab(900)  # MR 1 tính mãi, đã hết lượt đọc sớm
yen = doc_gitlab(280)
with du_an.scope("khac"):
    board.forget("khac", "gitlab")  # như sau một lệnh Merge, Close
sau_ghi = doc_gitlab(280)
gitlab_tra(KET, (2, "checking"))
with du_an.scope("khac"):
    board.forget("khac", "gitlab")
    board.view()
khac_dang = doc_gitlab(16)
gitlab_tra(KET, XONG)
khac_xong = [doc_gitlab(8), doc_gitlab(240)]
check("AC-786", "một MR GitLab tính mãi không xong: MR khác vừa vào trạng thái đang tính vẫn được đọc lại sớm, tính xong là thấy ngay; lệnh ghi không cho MR tính mãi thêm loạt đọc sớm nào",
      yen <= 1 and sau_ghi <= 2 and khac_dang == 2 and khac_xong[0] == 1 and khac_xong[1] <= 1, [yen, sau_ghi, khac_dang, khac_xong])
r786 = []
for _ in range(6):  # GitLab lỗi xen kẽ
    gitlab_tra(KET, XONG, loi=True)
    with du_an.scope("khac"):
        board.forget("khac", "gitlab")
    doc_gitlab(24)
    gitlab_tra(KET, XONG)
    doc_gitlab(24)
    r786.append(doc_gitlab(120))
check("AC-786", "GitLab lỗi xen kẽ: MR tính mãi không được đếm lại từ đầu sau mỗi lần lỗi", all(n <= 1 for n in r786), r786)
gitlab_tra(XONG)
with du_an.scope("khac"):
    board.forget("khac", "gitlab")
doc_gitlab(16)
gitlab_tra(KET, XONG)
with du_an.scope("khac"):
    board.forget("khac", "gitlab")
    board.view()
tro_lai = doc_gitlab(16)
check("AC-786", "MR rời danh sách thì bỏ khỏi bộ đếm: quay lại mà GitLab đang tính thì được đọc lại sớm như MR mới", tro_lai == 2, tro_lai)
gitlab_tra(KET, XONG)
doc_gitlab(900)  # MR 1 lại hết lượt đọc sớm


def doc_lai(mot_phan: dict, *ds, **mr1) -> int:
    """Bỏ đệm rồi đọc với danh sách ds; mr1 ghi đè hàng đầu, mot_phan: repo đọc lỗi. → số lượt đọc GitLab trong 16 giây sau đó"""
    gitlab_tra(*ds)
    DAP["khac"]["mr"][0].update(mr1)
    DAP["khac"]["mot_phan"] = mot_phan
    with du_an.scope("khac"):
        board.forget("khac", "gitlab")
        board.view()
    return doc_gitlab(16)


vang = doc_lai({"gitlab": ["svc"]}, XONG)  # repo của MR 1 đọc lỗi nên MR 1 vắng mặt
r786 = [vang, doc_lai({}, KET, XONG), doc_lai({}, KET, XONG, sha="moi")]
check("AC-786", "MR tính mãi vắng mặt chỉ vì repo của nó đọc lỗi thì không được đếm lại; có commit mới thì được đọc lại sớm từ đầu", r786 == [0, 0, 2], r786)
DAP["khac"] = {**DAP["khac"], "loi": {}}
DAP["khac"] = {**DAP["khac"], "mr": mr_khac}
board.cache.clear()

# AC-459 (e) single-flight: hai lượt view() cùng lúc khi đệm hết hạn chỉ gọi waiting_src.read một lần
import threading  # noqa: E402
cham = threading.Event()
read_fast = waiting_src.read
waiting_src.read = lambda *a, **k: (cham.wait(2), read_fast(*a, **k))[1]
n2 = len(doc_goi)


def one_view():
    with du_an.scope("khac"):
        board.view()


th = [threading.Thread(target=one_view) for _ in range(2)]
[x.start() for x in th]
time.sleep(0.2)
cham.set()
[x.join(5) for x in th]
waiting_src.read = read_fast
check("AC-459", "single-flight: 2 luồng view() cùng lúc khi đệm trống, waiting_src.read chỉ một lần", [p for p, w in doc_goi[n2:] if p == "khac"] == ["khac"], doc_goi[n2:])

# AC-459 (d), (f): Project ngoài workspace giả lập treo 10 giây (runner.run «cho-toi» thật qua waiting.read_project)
waiting.outside_peek = peek_real
ws_real = board.workspaces
board.workspaces = types.SimpleNamespace(active=lambda: {"ma": "w", "ten": "W", "du_an": ["khac"]})  # classforme (có sẵn) nằm ngoài workspace
treo, cho_toi = [10.0], []


def run_ngoai(*a, limit=0, project=""):
    cho_toi.append(project)
    time.sleep(treo[0])
    return 0, json.dumps({"du_an": project, "build": [B(55)], "mr": [], "loi": {}, "mot_phan": {}})


runner.run = run_ngoai
waiting.cache.clear()
waiting.outside_running.clear()
board.cache.clear()
t0 = time.time()
with du_an.scope("khac"):
    v1 = board.view()
d1 = time.time() - t0
t0 = time.time()
with du_an.scope("khac"):
    v2 = board.view(True)
d2 = time.time() - t0
check("AC-459", "/cho/doc không chờ Project ngoài treo 10 giây: chưa có đệm thì «reading…»; Refresh không đọc lại Project ngoài",
      d1 <= 0.1 and d2 <= 0.1 and v1["ngoai"]["ma_doc"] == ["classforme"] and v2["ngoai"]["ma_doc"] == ["classforme"] and cho_toi == ["classforme"], [d1, d2, v1["ngoai"], cho_toi])
treo[0] = 0
for _ in range(100):  # đợi lượt đọc treo của nhóm luồng ngoài xong (sleep 10 giây đã đặt trước)
    if "classforme" in waiting.cache:
        break
    time.sleep(0.2)
WNOW = [time.time()]
wtime_real = waiting.time
waiting.time = types.SimpleNamespace(time=lambda: WNOW[0], strftime=time.strftime, localtime=time.localtime)
cho_toi.clear()
for _ in range(14):  # màn ẩn ~10 phút (13 × 45 s): trang đọc nền mỗi 45 giây (AC-685)
    with du_an.scope("khac"):
        vq = board.view(quiet=True)
    time.sleep(0.05)
    WNOW[0] += 45
    NOW[0] += 45
check("AC-459", "màn ẩn 10 phút (đọc nền ?nen=1 mỗi 45 giây): mỗi Project ngoài ≤ 2 lần cho-toi; phần ngoài vẫn có theo đệm",
      len(cho_toi) <= 2 and [b["so"] for b in vq["ngoai"]["ds"]] == [55], [cho_toi, vq["ngoai"]])
with du_an.scope("khac"):
    vs = board.view()
check("AC-459", "đệm ngoài hết hạn: trả ngay đệm cũ (không «reading…»), đọc lại ở nền", vs["ngoai"]["ds"] and not vs["ngoai"]["dang_doc"], vs["ngoai"])
waiting.time = wtime_real
board.workspaces = ws_real
runner.run = fake_run
board.cache.clear()
DAP["khac"] = {**DAP["khac"], "loi": {"gitlab": "JIG_LOI het_han 401"}}
with du_an.scope("khac"):
    v = board.view()
check("AC-267", "nguồn lỗi: số là «?», dòng lỗi nêu nguồn và Project; nguồn kia vẫn có mục", v["dem"] == "?" and v["loi"][0]["nguon"] == "GitLab" and v["loi"][0]["kieu"] == "het_han"
      and len(v["build"]) == 3, v["loi"])
DAP["khac"] = {**DAP["khac"], "loi": {}}
board.cache.clear()

# AC-376 (FR-236, gộp AC-361): Jenkins PROD chưa sẵn sàng theo C-PROD-1 (prod_access.one, nguồn jenkins): một dòng mỗi Project, không «?», không vào loi
pa_goi, PA = [], [{"nguon": "jenkins", "trang_thai": "thieu", "ma": "thieu_token", "ly_do": "Add the Jenkins PROD token in Setup.", "sua": "setup:prod:jenkins"}]
pa_real, ws_real = board.prod_access, board.workspaces
board.prod_access = types.SimpleNamespace(one=lambda ws, nguon: pa_goi.append((ws, nguon)) or dict(PA[0]), cau_hinh=lambda ws, nguon: nguon == "jenkins")
CUM = {"prod": {"nguon": "jenkins", "trang_thai": "thieu", "ma": "thieu_token", "ly_do": "No Jenkins PROD token."}}
DAP["khac"] = {**DAP["khac"], "envs": ["PT", "UAT", "PREPROD", "PROD"], "build": [B(3), B(7, "PREPROD")], "cum_loi": CUM}
with du_an.scope("khac"):
    v = board.view()
check("AC-376", "thiếu token PROD: số là số (không «?»), loi rỗng (không dòng GitLab), đúng một prod_loi cho Project với câu của C-PROD-1, env PROD, Open Setup tới setup:prod:jenkins",
      v["dem"] == 3 and v["loi"] == [] and [(x["du_an"], x["ly_do"], x["envs"], x["sua"]) for x in v["prod_loi"]] == [("khac", "Add the Jenkins PROD token in Setup.", ["PROD"], "setup:prod:jenkins")]
      and v["prod"]["trang_thai"] == "thieu" and v["prod_envs"] == ["PROD"] and pa_goi == [(board.workspaces.active()["ma"], "jenkins")], v)
board.workspaces = types.SimpleNamespace(active=lambda: {"ma": "w2", "ten": "W2", "du_an": ["khac", "classforme"]})
DAP["classforme"] = {"du_an": "classforme", "envs": ["UAT", "PROD"], "build": [], "mr": [], "mr_da": [], "nhom": "", "loi": {}, "mot_phan": {}, "chua_dat": [], "cum_loi": CUM}
board.cache.clear()
pa_goi.clear()
with du_an.scope("khac"):
    v = board.view()
check("AC-376", "workspace hai Project dùng cụm PROD: hai dòng, mỗi Project một (không trùng); prod_access.one gọi một lần mỗi view()",
      sorted(x["du_an"] for x in v["prod_loi"]) == ["classforme", "khac"] and pa_goi == [("w2", "jenkins")] and v["dem"] != "?", [v["prod_loi"], pa_goi])
PA[0] = {"nguon": "jenkins", "trang_thai": "thieu", "ma": "chua_dat", "ly_do": "Not set.", "sua": "setup:prod:jenkins"}
with du_an.scope("khac"):
    v = board.view()
check("AC-376", "C-PROD-1 chua_dat: không thêm dòng PROD (chỉ dòng Not set của chua_dat)", v["prod_loi"] == [], v["prod_loi"])
PA[0] = {"nguon": "jenkins", "trang_thai": "dang_kiem", "ly_do": "Checking access…", "sua": "setup:prod:jenkins"}
DAP["classforme"] = {**DAP["classforme"], "cum_loi": {}}
board.cache.clear()
with du_an.scope("khac"):
    v = board.view()
check("AC-376", "C-PROD-1 đang kiểm: không dòng lỗi từ C-PROD-1; lỗi cụm PROD của lần đọc vẫn thành dòng của đúng Project đó",
      [(x["du_an"], x["ly_do"]) for x in v["prod_loi"]] == [("khac", "No Jenkins PROD token.")] and v["prod"]["trang_thai"] == "dang_kiem", v["prod_loi"])
PA[0] = {"nguon": "jenkins", "trang_thai": "san_sang", "ly_do": "", "sua": "setup:prod:jenkins"}
DAP["khac"] = {**DAP["khac"], "cum_loi": {}}
board.cache.clear()
with du_an.scope("khac"):
    v = board.view()
check("AC-376", "C-PROD-1 san_sang, cụm PROD đọc được: không dòng PROD", v["prod_loi"] == [] and v["prod"]["trang_thai"] == "san_sang", v["prod_loi"])

# AC-414 (FR-243, D-80): tab PROD theo nguồn (prod_access.cau_hinh jenkins/argo của workspace đang dùng), không theo Project.envs
CH, ch_goi = [{"jenkins": False, "argo": True}], []
board.prod_access = types.SimpleNamespace(one=lambda ws, nguon: pa_goi.append((ws, nguon)) or {"nguon": nguon, "trang_thai": "khong_dung", "ly_do": "", "co": False},
                                          cau_hinh=lambda ws, nguon: ch_goi.append((ws, nguon)) or CH[0][nguon])
board.workspaces = types.SimpleNamespace(active=lambda: {"ma": "w3", "ten": "W3", "du_an": ["khac"]})
DAP.pop("classforme")
DAP["khac"] = {**DAP["khac"], "envs": ["UAT", "PREPROD"], "build": [B(3)], "chua_dat": [], "cum_loi": {}}
board.cache.clear()
ch_goi.clear()
with du_an.scope("khac"):
    v = board.view()
check("AC-414", "chỉ Argo PROD: tab PROD (cuối), PROD vào chua_dat (Jenkins PROD: Not set), prod_co nói lý do, không dòng prod_loi",
      v["envs"] == ["UAT", "PREPROD", "PROD"] and v["chua_dat"] == ["PROD"] and v["prod_co"] == {"co": True, "jenkins": False, "argo": True} and v["prod_loi"] == [], v)
check("AC-414", "cau_hinh gọi đúng mã workspace đang dùng, một lần mỗi nguồn trong một view()", sorted(ch_goi) == [("w3", "argo"), ("w3", "jenkins")], ch_goi)
CH[0] = {"jenkins": False, "argo": False}
DAP["khac"] = {**DAP["khac"], "envs": ["UAT", "PREPROD", "PROD"], "chua_dat": ["PROD"]}  # waiting_read cũ còn theo du-an.json "prod": true
board.cache.clear()
with du_an.scope("khac"):
    v = board.view()
check("AC-414", "không nguồn nào: không tab PROD, không Not set PROD dù waiting_read còn trả PROD", "PROD" not in v["envs"] and "PROD" not in v["chua_dat"]
      and v["prod_co"]["co"] is False and v["envs"] == ["UAT", "PREPROD"], v)
CH[0] = {"jenkins": True, "argo": False}
board.prod_access.one = lambda ws, nguon: {"nguon": nguon, "trang_thai": "loi", "ma": "het_han", "ly_do": "The Jenkins PROD token was rejected.", "co": True, "sua": "setup:prod:jenkins"}
DAP["khac"] = {**DAP["khac"], "envs": ["UAT", "PREPROD", "PROD"], "chua_dat": []}
board.cache.clear()
with du_an.scope("khac"):
    v = board.view()
check("AC-414", "URL Jenkins PROD, token hỏng: tab PROD vẫn có, không Not set; dòng PROD khoá theo C-PROD-1 (AC-376)",
      "PROD" in v["envs"] and "PROD" not in v["chua_dat"] and [x["ly_do"] for x in v["prod_loi"]] == ["The Jenkins PROD token was rejected."], v)
DAP["khac"] = {**DAP["khac"], "envs": ["UAT", "PREPROD"], "chua_dat": []}
board.cache.clear()
with du_an.scope("khac"):
    v = board.view()
check("AC-414", "URL Jenkins PROD, Project không có env PROD (Q-414-3): tab PROD vẫn có (rỗng), không Not set", v["envs"] == ["UAT", "PREPROD", "PROD"] and v["chua_dat"] == [], v)

DAP["khac"] = {**DAP["khac"], "envs": ["PT", "UAT", "PREPROD"], "build": [B(3), B(4, duoc=False), B(7, "PREPROD")], "chua_dat": []}
board.prod_access, board.workspaces = pa_real, ws_real
board.cache.clear()

# answer_waiting (AC-269): đi qua /duyet/nhieu (server kiểm mã), tham số theo hanh_dong
check("AC-269", "POST /duyet/nhieu và bí danh /cho/duyet/nhieu: server kiểm mã (confirm.CODE); thân có hanh_dong thì vào answer_waiting, không thì approved_many 1.22",
      confirm.CODE.get("/duyet/nhieu") == "always" and routes.canonical("/cho/duyet/nhieu") == "/duyet/nhieu" and "approve.answer_waiting(" in (G / "man/cho/cau/__init__.py").read_text()
      and M.SCOPE[("POST", "/duyet/nhieu")] == "project_post" and M.SCOPE[("GET", "/cho/doc")] == "project_get", M.SCOPE)
lam = []
send_real = approve.send_answer
approve.send_answer = lambda b, action, reason: lam.append((b["so"], action, reason)) or {"ok": True}
u = lambda *ns, env="UAT": [{"url": f"https://jk/job/O/job/{env}/job/svc/{n}/", "id": f"Ap{n}"} for n in ns]
with du_an.scope("khac"):
    r_ok = approve.answer_waiting(u(3, 3), "proceed", "UAT", "", {})
    r_rej_short = approve.answer_waiting(u(3), "abort", "UAT", " ab ", {})
    r_rej = approve.answer_waiting(u(3), "abort", "uat", "wrong tag", {})
    r_many = approve.answer_waiting(u(*range(10, 31)), "proceed", "UAT", "", {})
    r_none = approve.answer_waiting([], "proceed", "UAT", "", {})
    r_type = approve.answer_waiting(u(7, env="PREPROD"), "proceed", "PREPROD", "", {"xac_nhan": "UAT"})
    r_typed = approve.answer_waiting(u(7, env="PREPROD"), "proceed", "PREPROD", "", {"xac_nhan": "preprod"})
    r_env = approve.answer_waiting(u(7, env="PREPROD"), "proceed", "UAT", "", {})
    r_gone = approve.answer_waiting(u(3, 99), "proceed", "UAT", "", {})
    r_param = approve.answer_waiting(u(4), "proceed", "UAT", "", {})
check("AC-269", "Approve lô: trùng chỉ gửi một, mỗi mục một kết quả; không chặn theo gate (Q-M3)", r_ok.get("kq") and len(r_ok["kq"]) == 1 and r_ok["kq"][0]["ok"] and (3, "proceed", "") in lam, [r_ok, lam])
check("AC-269", "Reject: lý do bắt buộc ≥ 3 ký tự (M-W2), không gửi gì khi thiếu; có lý do thì gửi abort kèm lý do", r_rej_short.get("giu") and "reason" in r_rej_short["loi"]
      and r_rej.get("kq", [{}])[0].get("ok") and (3, "abort", "wrong tag") in lam and not any(x[2] == "ab" for x in lam), [r_rej_short, r_rej])
check("AC-269", "1 đến 20 mục (M-W4)", "between 1 and 20" in r_many.get("loi", "") and "between 1 and 20" in r_none.get("loi", ""), [r_many, r_none])
check("AC-269", "PREPROD: phải gõ đúng tên env (so chữ hoa, cầu kiểm dù trang gửi thẳng); gõ đúng thì gửi", r_type.get("can_go_env") == "PREPROD" and r_typed.get("kq", [{}])[0].get("ok"), [r_type, r_typed])
check("AC-269", "mục khác env đang chọn: không gửi; build rời hàng chờ giữa lúc mở hộp: báo riêng, mục khác vẫn đi; build có tham số: Open it in Jenkins",
      "not UAT" in r_env["kq"][0]["loi"] and [x.get("ok") for x in r_gone["kq"]] == [True, None] and "no longer waiting" in r_gone["kq"][1]["loi"] and "Open it in Jenkins" in r_param["kq"][0]["loi"],
      [r_env, r_gone, r_param])
# AC-378 (D-77): không còn phiên PROD. Lô PROD gõ «PROD» đi qua; mục UAT lẫn trong lô PROD không gửi; gõ sai thì không gửi gì
DAP["khac"] = {**DAP["khac"], "build": DAP["khac"]["build"] + [B(8, "PROD", cum="prod")]}
lam.clear()
with du_an.scope("khac"):
    r_prod = approve.answer_waiting(u(8, env="PROD") + u(3), "proceed", "PROD", "", {"xac_nhan": "PROD"})
    lam_prod = list(lam)
    r_prod_sai = approve.answer_waiting(u(8, env="PROD"), "proceed", "PROD", "", {"xac_nhan": "PRD"})
check("AC-378", "PROD gõ đúng, không phiên nào: mục PROD được gửi, không có can_phien_prod", lam_prod[:1] == [(8, "proceed", "")] and r_prod["kq"][0].get("ok")
      and "can_phien_prod" not in r_prod, [r_prod, lam_prod])
check("AC-378", "lô PROD lẫn một mục UAT: mục UAT không gửi, báo «on UAT, not PROD»", "This build is on UAT, not PROD. Nothing was sent." == r_prod["kq"][1].get("loi")
      and all(x[0] != 3 for x in lam_prod), [r_prod, lam_prod])
check("AC-378", "PROD gõ sai env: can_go_env PROD, không gửi", r_prod_sai.get("can_go_env") == "PROD" and len(lam) == len(lam_prod), [r_prod_sai, lam])
approve.send_answer = send_real
goi.clear()
r_cu_prod = approve.answer_build([B(8, "PROD", cum="prod", gate={"ok": True})], B(8, "PROD")["url"], "Ap8", "proceed")
goi_cu_prod = list(goi)
r_cu_uat = approve.answer_build([B(3, gate={"ok": True})], B(3)["url"], "Ap3", "proceed")
check("AC-378", "route cũ /duyet* (answer_build): build PROD bị từ chối, dẫn sang Waiting, không gọi Jenkins; build UAT vẫn gửi answer",
      "Approve PROD builds on Waiting on me" in r_cu_prod.get("loi", "") and not goi_cu_prod and r_cu_uat == {"ok": True} and [x[0] for x in goi] == ["answer"], [r_cu_prod, r_cu_uat, goi])
check("AC-609", "approve.py không còn phiên PROD", ("prod_" + "session") not in (G / "man/cho/cau/approve.py").read_text(encoding="utf-8"))
# AC-389: build cụm PROD ghi Activity kèm nguồn jenkins (activity điền danh tính C-PROD-1); 403 ra tu_choi; build UAT không có nguồn
from cau import activity as _act  # noqa: E402
_id_real = _act.identity
_act.identity = lambda src: "ops-bot (jenkins-prod)" if src == "jenkins" else ""
runner.run = lambda *a, limit=0, project="": (1, "JIG_LOI quyen 403")
s403 = approve.send_answer(B(8, "PROD", cum="prod"), "proceed", "")
dong_prod = json.loads((T / "tt.jsonl").read_text(encoding="utf-8").splitlines()[-1])
s403_pp = approve.send_answer(B(9, "PREPROD", cum="prod"), "proceed", "")
dong_pp = json.loads((T / "tt.jsonl").read_text(encoding="utf-8").splitlines()[-1])
runner.run = fake_run
approve.send_answer(B(3), "proceed", "")
dong_uat = json.loads((T / "tt.jsonl").read_text(encoding="utf-8").splitlines()[-1])
_act.identity = _id_real
check("AC-389", "Approve PROD bị 403: Activity có danh tính, nguồn jenkins, kết quả tu_choi; PREPROD trên cụm PROD cũng kèm danh tính; build UAT không có nguồn",
      s403.get("loi") and dong_prod.get("danh_tinh") == "ops-bot (jenkins-prod)" and dong_prod.get("nguon") == "jenkins" and dong_prod.get("ket_qua") == "tu_choi"
      and dong_pp.get("danh_tinh") == "ops-bot (jenkins-prod)" and "nguon" not in dong_uat and "danh_tinh" not in dong_uat, [s403, dong_prod, s403_pp, dong_pp, dong_uat])
# AC-377, AC-606 (FR-236, D-112): lúc POST, build cụm PROD đã tick đọc MỚI quyền submit (waiting_src.check_submit), không tin quyền của lần đọc trang.
# X true, Y false (không gửi, cả abort), Z null (gửi, Q-A). 403 lúc gửi: client.learn_denied, lượt đọc sau Z false, POST lần hai không gửi
from nguon.jenkins import client as _jk  # noqa: E402
YW = "Only release-approvers can approve this step."
NR = "Permission not checked: Jenkins PROD did not report who can approve."
P3 = [B(81, "PROD", cum="prod", quyen={"submit": True}, ly_do={"submit": ""}), B(82, "PROD", cum="prod", quyen={"submit": False}, ly_do={"submit": YW}),
      B(83, "PROD", cum="prod", quyen={"submit": None}, ly_do={"submit": "Permission not checked."})]
pr = lambda n: (f"https://jk/job/O/job/PROD/job/svc/{n}/", f"Ap{n}")
DAP["khac"] = {**DAP["khac"], "build": DAP["khac"]["build"] + P3}
CHK, chk_goi = {}, []
chk_real = waiting_src.check_submit


def fake_check(project, pairs, limit=20):
    chk_goi.append((project, list(pairs)))
    return {p: CHK.get(p, {"submit": None, "ly_do": NR, "luc": 0}) for p in pairs}


waiting_src.check_submit = fake_check
CHK.update({pr(81): {"submit": True, "ly_do": "", "luc": 5}, pr(82): {"submit": False, "ly_do": YW, "luc": 5}, pr(83): {"submit": None, "ly_do": NR, "luc": 0}})
lam.clear()
approve.send_answer = lambda b, action, reason: lam.append((b["so"], action, reason)) or {"ok": True}
with du_an.scope("khac"):
    q_ok = approve.answer_waiting(u(81, 82, 83, env="PROD"), "proceed", "PROD", "", {"xac_nhan": "PROD"})
    q_rej = approve.answer_waiting(u(82, 83, env="PROD"), "abort", "PROD", "wrong tag", {"xac_nhan": "PROD"})
check("AC-606", "POST X, Y, Z: check_submit đọc mới đúng các cặp PROD đã tick; X và Z (null) gửi, Y (false) không gửi, lỗi nêu lý do + «Nothing was sent.», kieu quyen; abort cũng vậy",
      sorted(x[0] for x in lam if x[1] == "proceed") == [81, 83] and [x[0] for x in lam if x[1] == "abort"] == [83]
      and chk_goi == [("khac", [pr(81), pr(82), pr(83)]), ("khac", [pr(82), pr(83)])]
      and q_ok["kq"][1] == {"url": P3[1]["url"], "id": "Ap82", "ten": "svc #82", "loi": f"{YW} Nothing was sent.", "kieu": "quyen"}
      and q_rej["kq"][0].get("kieu") == "quyen" and q_rej["kq"][1].get("ok"), [q_ok, q_rej, lam, chk_goi])
# Lần đọc trang nói X true, Y false (đệm cũ); đọc mới lúc POST nói X false, Y null: X không gửi (câu của lần đọc mới), Y gửi
NA = "You are not an approver of this step (submitter: release)."
CHK.update({pr(81): {"submit": False, "ly_do": NA, "luc": 9}, pr(82): {"submit": None, "ly_do": NR, "luc": 0}})
lam.clear()
chk_goi.clear()
with du_an.scope("khac"):
    q_moi = approve.answer_waiting(u(81, 82, env="PROD") + u(3), "proceed", "PROD", "", {"xac_nhan": "PROD"})
    q_uat = approve.answer_waiting(u(3), "proceed", "UAT", "", {})
check("AC-606", "đọc mới lúc POST thắng lần đọc trang: X (trang true, mới false) không gửi «<ly_do> Nothing was sent.»; Y (trang false, mới null) vẫn gửi; mục UAT không vào check_submit",
      [x[0] for x in lam] == [82, 3] and q_moi["kq"][0] == {"url": P3[0]["url"], "id": "Ap81", "ten": "svc #81", "loi": f"{NA} Nothing was sent.", "kieu": "quyen"}
      and q_moi["kq"][1].get("ok") and "not PROD" in q_moi["kq"][2]["loi"] and q_uat["kq"][0].get("ok")
      and chk_goi == [("khac", [pr(81), pr(82)]), ("khac", [])], [q_moi, q_uat, lam, chk_goi])
approve.send_answer = send_real
waiting_src.check_submit = chk_real
# 403 lúc gửi: đệm của client học (client.learn_denied), board bỏ đệm Jenkins; read thật (client.submit_overlays) cho Z false; POST lại với check_submit thật: không gửi
read_fake, run_wsrc = waiting_src.read, waiting_src.run
waiting_src.read = read_real
waiting_src.run = lambda *a, limit=0, project="", new=False: (0, json.dumps(DAP.get(project) or {}))
board.cache.clear()
with du_an.scope("khac"):
    board.view()
runner.run = lambda *a, limit=0, project="": (1, "JIG_LOI quyen 403")
with du_an.scope("khac"):
    z403 = approve.send_answer(P3[2], "proceed", "")
    bo_dem = "jenkins" not in (board.cache.get("khac") or {})
    v = board.view()
runner.run = fake_run
zv = next(b for b in v["build"] if b["so"] == 83)
xv = next(b for b in v["build"] if b["so"] == 81)
check("AC-606", "Z bị 403: client.learn_denied, board bỏ đệm Jenkins; lượt view() sau Z quyen.submit false kèm câu 403 của client; X không bị đè false",
      z403.get("kieu") == "quyen" and bo_dem and zv["quyen"]["submit"] is False and zv["ly_do"]["submit"] == _jk.DENIED and xv["quyen"]["submit"] is not False
      and P3[2]["quyen"]["submit"] is None, [z403, bo_dem, zv, xv])
lam.clear()
approve.send_answer = lambda b, action, reason: lam.append((b["so"], action, reason)) or {"ok": True}
with du_an.scope("khac"):
    q2 = approve.answer_waiting(u(83, env="PROD"), "proceed", "PROD", "", {"xac_nhan": "PROD"})
approve.send_answer = send_real
check("AC-606", "POST Z lần hai sau 403 (check_submit thật, đọc mới không ra): mục đã học đè false, không gửi, «… (403). Nothing was sent.»",
      lam == [] and q2["kq"][0].get("kieu") == "quyen" and q2["kq"][0]["loi"] == f"{_jk.DENIED} Nothing was sent.", [q2, lam])
now_real = _jk._now
_jk._now = lambda: now_real() + _jk.LEARN_TTL + 1
het = _jk.submit_overlays("khac", [P3[2]])[0]
_jk._now = now_real
check("AC-606", "phần học quá 10 phút thì thôi đè (đệm của client)", het["quyen"]["submit"] is None, het)
check("AC-606", "Waiting không còn đệm 403 riêng: board không có learned, learn_denied, overlay; approve gọi check_submit và client.learn_denied",
      not any(hasattr(board, n) for n in ("learned", "learn_denied", "overlay", "LEARN_TTL"))
      and not any(w in (G / f).read_text(encoding="utf-8") for f in ("man/cho/cau/board.py", "man/cho/cau/approve.py") for w in ("board.learned", "board.overlay", "board.learn_denied"))
      and "waiting_src.check_submit(" in (G / "man/cho/cau/approve.py").read_text(encoding="utf-8") and "jk.learn_denied(" in (G / "man/cho/cau/approve.py").read_text(encoding="utf-8"))
waiting_src.read, waiting_src.run = read_fake, run_wsrc
hoc0 = dict(_jk._hoc)
quen = []
pa_real = approve.prod_access
approve.prod_access = types.SimpleNamespace(forget=lambda nguon=None, ws=None: quen.append(nguon))
runner.run = lambda *a, limit=0, project="": (1, "JIG_LOI het_han 401")
with du_an.scope("khac"):
    approve.send_answer(P3[0], "proceed", "")
    approve.send_answer(B(3), "proceed", "")
runner.run = fake_run
approve.prod_access = pa_real
check("AC-377", "401 ở build cụm PROD: prod_access.forget(jenkins) để C-PROD-1 kiểm lại; build UAT không; 401 không học như 403", quen == ["jenkins"] and _jk._hoc == hoc0, quen)
DAP["khac"] = {**DAP["khac"], "build": [x for x in DAP["khac"]["build"] if x not in P3]}
board.cache.clear()
goi.clear()
with du_an.scope("khac"):
    s = approve.send_answer(B(3), "abort", "wrong tag")
check("AC-269", "gửi Jenkins: answer <url> abort --input-id <id> --yes; Activity ghi lý do", s == {"ok": True} and goi == [("answer", B(3)["url"], "abort", "--input-id", "Ap3", "--yes")]
      and "wrong tag" in (T / "tt.jsonl").read_text(encoding="utf-8"), [s, goi])

# MR (AC-271)
MRS = lambda **o: {"mr": [{"pid": 7, "iid": 3, "repo": "api", "sha": "abc", "nhap": False, "da_duyet": False, "duoc": True, "xung_dot": False, "quyen_gop": True, "gop": "mergeable", "pipeline": "success", "pipeline_id": 9,
                           "nguon": "f", "dich": "main", "url": "", "can": 2, "nguoi_duyet": ["Ha"], **o}]}
check("CR-bo-approve", "Waiting không còn approve MR: không có đường /cho/mr/duyet, không hàm mr.approve; Merge, Close không hỏi mã (Q-M2)",
      ("POST", "/cho/mr/duyet") not in M.ROUTES and not hasattr(mr, "approve") and "/cho/mr/gop" not in confirm.CODE and "/cho/mr/dong" not in confirm.CODE)
goi_rows = []
mr.gl.mr_rows = lambda pairs, check=True: (goi_rows.append((list(pairs), check)), MRS(gop="discussions_not_resolved"))[1]
goi.clear()
with du_an.scope("khac"):
    m1 = mr.merge(7, 3, "abc", "dev")
    m2 = mr.merge(7, 3, "abc", "main")
mr.gl.mr_rows = lambda pairs, check=True: (goi_rows.append((list(pairs), check)), MRS())[1]
with du_an.scope("khac"):
    m3 = mr.merge(7, 3, "abc", "main")
check("AC-271", "Merge (D-16, không gõ nhánh): nhánh đích đổi so với hộp đã hiện thì không gửi; GitLab chưa cho merge thì nêu lý do, không gửi; đủ điều kiện thì gửi mr-gop đúng sha",
      "target branch is now main" in m1.get("loi", "") and not m1.get("giu") and "unresolved threads" in m2.get("loi", "") and m3.get("ok") and goi == [("mr-gop", "7", "3", "abc")], [m1, m2, m3, goi])

# ── AC-786: cầu xét pipeline của MR vừa đọc lại; GitLab báo mergeable ở mọi dòng. Bảng dùng chung với cho_midnight.test.cjs: nút và cầu nói cùng một câu ──
ra786 = []
for x in json.loads((G / "man/cho/tests/bang_pipeline.json").read_text(encoding="utf-8")):
    mr.gl.mr_rows = lambda pairs, check=True, _s=x["trang_thai"]: MRS(pipeline=_s, pipeline_id=9 if _s else None)
    goi.clear()
    with du_an.scope("khac"):
        kq = mr.merge(7, 3, "abc", "main")
    if (kq.get("loi") or "") != x["cau"] or goi != ([] if x["cau"] else [("mr-gop", "7", "3", "abc")]):
        ra786.append([x, kq, list(goi)])
check("AC-786", "Merge theo bảng trạng thái pipeline: dòng khoá thì không gửi và trả đúng câu của nút; success, skipped, không có pipeline thì gửi", not ra786, ra786)
mr.gl.mr_rows = lambda pairs, check=True: MRS(pipeline="", pipeline_id=9)
goi.clear()
with du_an.scope("khac"):
    kq = mr.merge(7, 3, "abc", "main")
check("AC-786", "có pipeline mà thiếu trạng thái: không gửi", kq.get("loi") and not goi, [kq, goi])
# AC-786: GitLab còn đang tính trạng thái merge thì cầu đọc lại có hạn; mỗi lượt kiểm lại từ đầu, chỉ gửi đúng điều người dùng đã xem. Đồng hồ giả, không chờ thật
def gop_theo_luot(*luot, sha="abc", dich="main", cham=0):
    """Merge khi GitLab trả lần lượt các hàng `luot`, hàng cuối lặp lại mãi; mỗi lượt đọc tốn `cham` giây.
    vd gop_theo_luot({"gop": "checking"}, {}) → ({"ok": True, …}, [("mr-gop", …)], 1.0 giây đã chờ, 2 lượt đọc)"""
    gio, so, that = [0.0], [0], (time.sleep, time.monotonic, time.time)

    def rows(pairs, check=True):
        gio[0] += cham
        so[0] += 1
        o = luot[min(so[0], len(luot)) - 1]
        return o if "kieu" in o else MRS(**o)
    mr.gl.mr_rows = rows
    goi.clear()
    time.sleep, time.monotonic, time.time = (lambda n: gio.__setitem__(0, gio[0] + n)), (lambda: gio[0]), (lambda: that[2]() + gio[0])
    try:
        with du_an.scope("khac"):
            kq = mr.merge(7, 3, sha, dich)
    finally:
        time.sleep, time.monotonic, time.time = that
    return kq, list(goi), gio[0], so[0]


GUI = [("mr-gop", "7", "3", "abc")]
TAM = {"gop": "checking"}
r786 = {x: gop_theo_luot({"gop": x}, {}) for x in ("checking", "unchecked", "preparing", "approvals_syncing")}
check("AC-786", "GitLab đang tính lại một lượt rồi cho merge: đọc lại rồi gửi đúng một lần, đúng commit", all(v[0].get("ok") and v[1] == GUI for v in r786.values()), r786)
r786 = [gop_theo_luot(TAM), gop_theo_luot(TAM, cham=4)]
check("AC-786", "GitLab đang tính mãi: đọc lại vài lượt, dừng quanh 10 giây kể cả khi mỗi lượt đọc chậm, không gửi, nói đang chờ GitLab",
      all(not g and "still checking" in k.get("loi", "") and 2 <= n <= 8 and s <= 15 for k, g, s, n in r786), r786)
DOI = {"commit": ({"sha": "moi"}, "New commits"), "nhánh đích": ({"dich": "dev"}, "target branch is now dev"), "pipeline": ({"pipeline": "failed"}, "Pipeline failed"), "pipeline không đọc được": ({"pipeline": None}, "cannot read this pipeline"),
       "quyền": ({"quyen_gop": False}, "your account"), "nháp": ({"nhap": True}, "draft"), "xung đột": ({"xung_dot": True}, "conflicts"), "cần duyệt": ({"gop": "not_approved"}, "approval"), "thiếu commit": ({"sha": ""}, "could not read"),
       "thiếu nhánh đích": ({"dich": ""}, "could not read"), "đọc lỗi": ({"loi": 500}, "could not read"), "mất mạng": ({"loi": "Cannot reach GitLab.", "kieu": "mang"}, "Nothing was merged")}
r786 = {f"{ten} ({len(truoc)} lượt chờ)": v for ten, (o, cau) in DOI.items() for truoc in ([TAM], [TAM] * 3) for v in [gop_theo_luot(*truoc, o)] if v[1] or cau not in v[0].get("loi", "") or v[3] != len(truoc) + 1}
check("AC-786", "trong lúc chờ mà commit, nhánh đích, pipeline, quyền hay điều khác đổi, hoặc đọc không được: không gửi, nói đúng lý do, không chờ thêm", not r786, r786)
r786 = [gop_theo_luot({"sha": ""}, sha=""), gop_theo_luot({"dich": ""}, dich=""), gop_theo_luot({"sha": "", "dich": ""}, sha="", dich=" ")]
check("AC-786", "không biết commit hay nhánh đích của MR: không gửi, dù trang cũng không có", all(not g and k.get("loi") for k, g, _, _ in r786), r786)
r786 = gop_theo_luot({"gop": "not_approved"})
check("AC-786", "GitLab trả lý do dứt khoát: từ chối ngay, một lượt đọc", not r786[1] and r786[2:] == (0.0, 1), r786)
mr.gl.mr_rows = lambda pairs, check=True: (goi_rows.append((list(pairs), check)), MRS())[1]

# ── AC-697 (FR-315): Merge từ Waiting đọc đúng MR đó, bỏ đệm Git sau mọi lần gửi, đệm Waiting có thế hệ, Activity giữ tên service cho repo ngoài nhóm ──
drop_pages_real = mr.gl.drop_pages  # bản thật (ca Close bên dưới thay bằng hàm rỗng)
mr_list_real = mr.gl.mr_list


goi_list = []


def _no_list(*a, **k):  # Merge của Waiting không được đọc cả danh sách MR
    goi_list.append(a)
    return MRS()


mr.gl.mr_list = _no_list
goi_rows.clear()
goi.clear()
with du_an.scope("khac"):
    f1 = mr.merge(7, 3, "abc", "main")
check("AC-697", "F1: Merge đọc lại đúng MR đó bằng một mr_rows([(7, 3)], check=True); không mr_list, không mr-ds; rồi gửi mr-gop",
      f1.get("ok") and goi_rows == [([(7, 3)], True)] and not goi_list and goi == [("mr-gop", "7", "3", "abc")], [f1, goi_rows, goi_list, goi])

GIT_KHOA = ("mr-opened", "mr-merged", "mr", "mr-xem-7-3", "mr-xem-9-1")


def _nap_git(ma):
    with du_an.scope(ma):
        for x in GIT_KHOA:
            runner.memory[runner.counter_lock(x)] = (NOW[0] + 999, {"mr": []})


def _con_git(ma):
    with du_an.scope(ma):
        return [x for x in GIT_KHOA if runner.counter_lock(x) in runner.memory]


du_an.add({**KHAC, "ma": "bee", "ten": "Bee", "sm_tag": "bee"}, False)
f2 = {}
for rc_out in ((0, "OK"), (1, "GitLab 500: boom"), (124, "timed out"), (1, "GitLab 403: forbidden")):
    _nap_git("khac")
    _nap_git("bee")
    with board.board_lock:
        board.cache["bee"] = {"gitlab": (NOW[0] + 999, NOW[0], {"mr": []})}
    runner.run = lambda *a, limit=0, project="", _r=rc_out: (goi.append(a), _r)[1]
    with du_an.scope("khac"):
        kq = mr.merge(7, 3, "abc", "main")
    f2[f"{rc_out[0]} {rc_out[1][:10]}"] = (kq.get("ok") or kq.get("kieu") or kq.get("loi", "")[:30], _con_git("khac"), _con_git("bee"), "gitlab" in board.cache.get("bee", {}))
runner.run = fake_run
check("AC-697", "F2/E-W2: sau Merge rc 0, 1, 124 (khong_ro), 403: mr-opened, mr-merged, mr, mr-xem-* của Project của yêu cầu đều bị bỏ",
      all(v[1] == [] for v in f2.values()) and f2["124 timed out"][0] == "khong_ro", f2)
check("AC-697", "F3/E-W3: Merge ở Project khac không đụng đệm Git và đệm Waiting của Project bee",
      all(v[2] == list(GIT_KHOA) and v[3] for v in f2.values()), f2)

# F2b/E-W4: lượt đọc của board bắt đầu trước forget không ghi lại GitLab cũ; Jenkins cùng lượt vẫn ghi
board.cache.clear()
DAP["khac"] = {**DAP["khac"], "mr": [{"pid": 7, "iid": 3, "repo": "svc", "luc": "2026-12-17T01:00:00Z"}]}
cham2 = threading.Event()


def read_stale(*a, **k):
    r = fake_read(*a, **k)  # kết quả chụp lúc bắt đầu (MR 7 !3 còn mở)
    cham2.wait(2)
    return r


waiting_src.read = read_stale
th = threading.Thread(target=one_view)
th.start()
time.sleep(0.2)
with du_an.scope("khac"):
    board.forget(du_an.code(), "gitlab")  # như sau khi gửi Merge
DAP["khac"] = {**DAP["khac"], "mr": []}
cham2.set()
th.join(5)
waiting_src.read = fake_read
sau_luot = dict(board.cache.get("khac") or {})
n3 = len(doc_goi)
with du_an.scope("khac"):
    v3 = board.view()
check("AC-697", "F2b/E-W4: forget giữa lượt đọc: lượt cũ không ghi lại GitLab, vẫn ghi Jenkins; view() kế tiếp đọc lại GitLab và không còn MR 7 !3",
      "gitlab" not in sau_luot and "jenkins" in sau_luot and [w for pp, w in doc_goi[n3:] if pp == "khac"] == ["gitlab"]
      and not any(m.get("pid") == 7 and m.get("iid") == 3 for m in v3["mr"]), [sorted(sau_luot), doc_goi[n3:], v3["mr"]])
g_truoc = board.gen.get(("khac", "gitlab"), 0)
next(d for d in board.owner._drops if d.__module__ == board.__name__)("khac")  # board.drop (owner.on_change trả None)
board.forget("chua-co", "gitlab")
check("AC-697", "E-W4: thế hệ ở dict riêng, drop() (đổi chủ) không xoá; forget tăng cả khi Project chưa có đệm",
      g_truoc >= 1 and board.gen.get(("khac", "gitlab")) == g_truoc and board.gen.get(("chua-co", "gitlab")) == 1, [g_truoc, board.gen])

# F4/E-W1: MR không còn mở (404, merged, closed) / đọc chi tiết lỗi / lỗi đọc (401)
f4 = []
for k4 in ({"mr": [], "loi_repo": {}}, {"mr": [{"pid": 7, "iid": 3, "repo": "", "loi": 500}], "loi_repo": {}}, {"loi": "Your GitLab token expired. Open Setup.", "kieu": "het_han"}):
    mr.gl.mr_rows = lambda pairs, check=True, _k=k4: _k
    goi.clear()
    with du_an.scope("khac"):
        f4.append((mr.merge(7, 3, "abc", "main"), list(goi)))
check("AC-697", "F4/E-W1: không hàng → «no longer open»; hàng lỗi → câu cũ; lỗi đọc (401) → câu kèm «Nothing was merged.»; cả ba không gửi mr-gop",
      f4[0][0] == {"loi": "This merge request is no longer open."} and f4[1][0] == {"loi": "Jig could not read this merge request from GitLab, so nothing was merged."}
      and f4[2][0] == {"loi": "Your GitLab token expired. Open Setup. Nothing was merged.", "kieu": "het_han"} and all(not g for _, g in f4), f4)

# F5/F5b: tên ghi Activity
with du_an.scope("khac"):
    du_an.set_repos({**KHAC["repos"], "svc-a": {"nhom": "n", "jenkins": "O/{env}/svc-a", "gitlab": "x/ngoai/alpha"},
                     "svc-a2": {"nhom": "n", "jenkins": "O/{env}/svc-a2", "gitlab": "x/ngoai/alpha"},
                     "svc-b": {"nhom": "n", "jenkins": "O/{env}/svc-b", "gitlab": "g/khac/beta"}})
f5 = []
for url, repo in (("https://gl/x/ngoai/alpha/-/merge_requests/3", "alpha"), ("https://gl/X/Ngoai/Alpha/-/merge_requests/3", "alpha"),
                  ("https://gl/g/khac/svc/-/merge_requests/3", "svc"), ("https://gl/g/khac/beta/-/merge_requests/3", "beta"),
                  ("", "alpha"), ("https://gl/zx/ngoai/alpha/-/merge_requests/3", "alpha")):
    mr.gl.mr_rows = lambda pairs, check=True, _u=url, _r=repo: MRS(url=_u, repo=_r)
    with du_an.scope("khac"):
        kq = mr.merge(7, 3, "abc", "main")
    tt = json.loads((T / "tt.jsonl").read_text(encoding="utf-8").strip().splitlines()[-1])
    nk = (T / "nk.log").read_text(encoding="utf-8").strip().splitlines()[-1]
    f5.append((kq.get("ten"), tt.get("thao_tac"), tt.get("repo"), nk.split()[3] if "GOP-MR" in nk else nk))
check("AC-697", "F5: repo link ngoài nhóm → tên service đầu theo SERVICES (svc-a), cả Activity lẫn nhật ký, không phân biệt hoa thường",
      f5[0] == ("svc-a !3", "merge-mr", "svc-a", "svc-a") and f5[1][2] == "svc-a", f5)
check("AC-697", "F5b: repo trong nhóm giữ tên cuối đường (svc, beta, không svc-b); url rỗng → repo; đuôi giả …/zx/ngoai/alpha không khớp (ranh giới «/»)",
      [x[2] for x in f5[2:]] == ["svc", "beta", "alpha", "alpha"] and [x[3] for x in f5[2:]] == ["svc", "beta", "alpha", "alpha"], f5)
with du_an.scope("khac"):
    du_an.set_repos(KHAC["repos"])
du_an.delete("bee")
mr.gl.mr_list, mr.gl.drop_pages = mr_list_real, drop_pages_real
# Close MR từ Waiting: đọc lại MR ngay trước khi gửi; MR không còn mở thì không gửi; GitLab từ chối thì câu «Nothing was closed.»
# Giả ở ranh tiến trình con gl_cmd.py (gl.run): ghi lệnh gửi, trả hàng MR như gl_cmd; đọc lỗi thì rc 1. Không vá hàm đọc theo tên (AC-739).
dong, mo, gl_lenh = [], {"st": "opened", "rc": 0, "doc": 0}, []
gl_run_real = mr.gl.run


def gl_run_gia(*params, limit=90, project=""):
    gl_lenh.append(params)
    if params[0] == "mr-mot":
        if mo["doc"]:
            return mo["doc"], "JIG_LOI het_han 401"
        pid, iid = int(params[-2]), int(params[-1])
        return 0, json.dumps({"mr": {"pid": pid, "iid": iid, "repo": "svc", "sha": "abcdef0123456789", "url": f"https://gl/g/khac/svc/-/merge_requests/{iid}",
                                     "nguon": "f/x", "trang_thai": mo["st"]}})
    if params[0] == "mr-dong":
        dong.append((int(params[1]), int(params[2])))
        return mo["rc"], "OK" if not mo["rc"] else "GitLab 403: forbidden"
    return 1, "lệnh lạ"


mr.gl.run = gl_run_gia
mr.gl.drop_pages = drop_pages_real
with du_an.scope("khac"):
    c1 = mr.close(7, 3)
    mo["st"] = "merged"
    c2 = mr.close(7, 4)
    mo.update(st="opened", rc=1)
    c3 = mr.close(7, 5)
check("CR-Waiting-Close", "Close MR: MR mở thì gửi mr-dong và ok; MR không còn mở thì không gửi; GitLab từ chối thì nêu lỗi kèm «Nothing was closed.»; không hỏi mã",
      c1 == {"ok": True} and "no longer open" in c2.get("loi", "") and c3.get("loi", "").endswith("Nothing was closed.") and dong == [(7, 3), (7, 5)]
      and ("POST", "/cho/mr/dong") in M.ROUTES and M.SCOPE.get(("POST", "/cho/mr/dong")) == "project_post" and "/cho/mr/dong" not in confirm.CODE, [c1, c2, c3, dong])

# ── AC-739 (1): Close đọc lại MR bằng một GET chi tiết (gl_cmd `mr-mot --dong`, AC-694: không approvals, không discussions; gl_lenh.py kiểm số GET) ──
gl_lenh.clear()
dong.clear()
mo.update(st="opened", rc=0)
with du_an.scope("khac"):
    d1 = mr.close(7, 3)
tt_close = json.loads((T / "tt.jsonl").read_text(encoding="utf-8").strip().splitlines()[-1])
check("AC-739", "Close: đúng hai lệnh gl_cmd theo thứ tự: đọc `mr-mot --dong 7 3` (một GET chi tiết), rồi `mr-dong 7 3`; không đọc mr-mot đầy đủ, không mr-ds",
      d1 == {"ok": True} and gl_lenh == [("mr-mot", "--dong", "7", "3"), ("mr-dong", "7", "3")], [d1, gl_lenh])
check("AC-739", "Close: Activity close-mr vẫn đủ repo, url, ref = sha[:8], ghi_chu = nhánh nguồn (lấy từ hàng đọc lại)",
      tt_close.get("thao_tac") == "close-mr" and tt_close.get("repo") == "svc" and tt_close.get("doi_tuong") == "https://gl/g/khac/svc/-/merge_requests/3"
      and tt_close.get("ref") == "abcdef01" and tt_close.get("ghi_chu") == "f/x", tt_close)
d2 = []
for st, doc in (("merged", 0), ("closed", 0), ("opened", 1)):
    gl_lenh.clear()
    mo.update(st=st, doc=doc, rc=0)
    with du_an.scope("khac"):
        d2.append((mr.close(7, 3), [x[0] for x in gl_lenh]))
mo.update(st="opened", doc=0)
check("AC-739", "Close giữ kiểm: MR merged, closed → «no longer open», đọc lỗi (401) → câu kèm «Nothing was closed.» (kieu het_han); cả ba không gửi mr-dong",
      d2[0][0] == d2[1][0] == {"loi": "This merge request is no longer open."} and d2[2][0].get("loi", "").endswith("Nothing was closed.")
      and d2[2][0].get("kieu") == "het_han" and all(g == ["mr-mot"] for _, g in d2), d2)
du_an.add({**KHAC, "ma": "bee", "ten": "Bee", "sm_tag": "bee"}, False)
d3 = {}
for rc in (0, 1):
    _nap_git("khac")
    _nap_git("bee")
    with board.board_lock:
        board.cache["khac"] = {"gitlab": (NOW[0] + 999, NOW[0], {"mr": []})}
        board.cache["bee"] = {"gitlab": (NOW[0] + 999, NOW[0], {"mr": []})}
    mo["rc"] = rc
    with du_an.scope("khac"):
        kq = mr.close(7, 3)
    d3[rc] = (kq.get("ok") or kq.get("loi", "")[:30], _con_git("khac"), _con_git("bee"), "gitlab" in board.cache.get("khac", {}), "gitlab" in board.cache.get("bee", {}))
mo["rc"] = 0
check("AC-739", "Close rc 0 và rc 1: đệm mr, mr-opened, mr-merged, mr-xem-* và GitLab của board ở Project khac đều bỏ; Project bee giữ nguyên",
      all(v[1] == [] and not v[3] and v[2] == list(GIT_KHOA) and v[4] for v in d3.values()) and d3[0][0] is True, d3)
mr.gl.run = gl_run_real

# ── AC-739 (3), Jenkins P5: answer OK bỏ đệm bảng Status (`bang`, `bang:<env>`) và tăng thế hệ: Refresh sau POST không gộp vào lượt bắt đầu trước POST ──
from nguon.jenkins import client as _jkc  # noqa: E402

P5 = {"n": 0, "treo": False, "rc": 0}
p5_vao, p5_giu = threading.Event(), threading.Event()


def run_p5(*a, limit=0, project="", env=None):
    if a[0] == "bang":
        P5["n"] += 1
        lan = P5["n"]
        if P5["treo"] and lan == P5["treo"]:
            p5_vao.set()
            p5_giu.wait(5)
        return 0, json.dumps({"lan": lan})
    if a[0] == "answer":
        return (0, "OK") if P5["rc"] == 0 else (1, "JIG_LOI quyen 403")
    return 0, "OK"


def bang_lan(k):
    return (k or {}).get("bang", {}).get("lan")


def p5_tra_loi(duong):
    with du_an.scope("khac"):
        if duong == "send_answer":
            return approve.send_answer(B(3), "proceed", "")
        return approve.answer_build([B(3, gate={"ok": True})], B(3)["url"], "Ap3", "proceed")


runner.run = run_p5
p5 = {}
for env, duong in (("", "send_answer"), ("UAT", "answer_build")):
    p5_vao.clear()
    p5_giu.clear()
    P5.update(treo=P5["n"] + 1, rc=0)
    kq_a, kq_b = {}, {}

    def doc_a():
        with du_an.scope("khac"):
            kq_a["v"] = _jkc.status_table(False, env)

    def doc_b():
        with du_an.scope("khac"):
            kq_b["v"] = _jkc.status_table(True, env)

    ta = threading.Thread(target=doc_a)
    ta.start()
    vao = p5_vao.wait(3)  # lượt A (trước POST) đang chạy `bang`
    n0 = P5["n"]
    tl = p5_tra_loi(duong)
    tb = threading.Thread(target=doc_b)
    tb.start()
    tb.join(3)  # mã đúng: B mở lượt mới, xong ngay; mã cũ: B gộp vào A đang treo
    b_treo = tb.is_alive()
    p5_giu.set()
    ta.join(5)
    tb.join(5)
    P5["treo"] = False
    with du_an.scope("khac"):
        c = _jkc.status_table(False, env)  # lượt A xong sau B không được ghi đè đệm bằng bản trước POST
    p5[env or "-"] = dict(vao=vao, tl=tl, b_treo=b_treo, a=bang_lan(kq_a.get("v")), b=bang_lan(kq_b.get("v")), c=bang_lan(c), lan_b=n0 + 1, n=P5["n"])
check("AC-739", "P5 lượt treo: `bang` và `bang:UAT` đang đọc từ trước POST; answer OK (send_answer, answer_build) rồi Refresh → lượt `bang` mới, không chờ lượt cũ, ra bản sau POST; lượt cũ xong muộn không ghi đè đệm",
      all(v["vao"] and v["tl"] == {"ok": True} and not v["b_treo"] and v["b"] == v["lan_b"] and v["a"] == v["lan_b"] - 1 and v["c"] == v["lan_b"] and v["n"] == v["lan_b"]
          for v in p5.values()), p5)

# Đệm đã có (không lượt treo): answer OK → lần mở sau (không Refresh) đọc mới; answer lỗi (403) → đệm giữ nguyên, không đọc lại; Project khác giữ đệm
p6 = {}
with du_an.scope("bee"):
    runner.memory[runner.counter_lock("bang:UAT")] = (time.time() + 999, {"bang": {"lan": "bee"}})
for rc in (1, 0):
    with du_an.scope("khac"):
        dau = bang_lan(_jkc.status_table(True, "UAT"))
    P5["rc"] = rc
    tl = p5_tra_loi("send_answer")
    with du_an.scope("khac"):
        sau = bang_lan(_jkc.status_table(False, "UAT"))
    p6[rc] = dict(tl=tl.get("ok") or tl.get("loi", "")[:30], dau=dau, sau=sau)
with du_an.scope("bee"):
    bee_con = runner.memory.get(runner.counter_lock("bang:UAT"))
P5["rc"] = 0
runner.run = fake_run
du_an.delete("bee")
check("AC-739", "P5 đệm có sẵn: answer 403 → bảng Status vẫn bản đệm (không lượt `bang` mới); answer OK → lần mở sau đọc lượt mới; đệm `bang:UAT` của Project bee còn",
      p6[1]["tl"] is not True and p6[1]["sau"] == p6[1]["dau"] and p6[0]["tl"] is True and p6[0]["sau"] == p6[0]["dau"] + 1
      and bee_con is not None and bee_con[1] == {"bang": {"lan": "bee"}}, [p6, bee_con])
shutil.rmtree(T, ignore_errors=True)
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)

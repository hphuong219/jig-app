#!/usr/bin/env python3
"""cho_toi.py — FR-50 Waiting on me ở cầu: du_an.py (JIG_DU_AN), jenkins_cfm.py cho-toi (skill giả), man/cho/cau/waiting.py (runner giả).

    python3 tests/cho_toi.py

Không gọi mạng: DEVOPS_TOOL_HOME, HOME trỏ vào thư mục tạm; skill Jenkins là tệp giả; cầu gọi runner.run giả.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-chotoi-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))  # FR-100: security giả, không chạm Keychain thật
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
(T / "goc").mkdir()
KHAC = {"ma": "khac", "ten": "Other", "sm_tag": "khac", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/khac", "repos": {"svc": {"nhom": "n", "jenkins": "O/{env}/svc", "gitlab": "g/khac/svc"}}}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "classforme", "ds": [KHAC], "ghi_de": {}}), encoding="utf-8")
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:500] if not ok else ""))
    sai += not ok


def py(code: str, **env) -> str:
    r = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=60, env={**os.environ, **env})
    return r.stdout.strip() + ("\n" + r.stderr.strip() if r.returncode else "")


# 1. du_an đọc JIG_DU_AN mà không ghi du-an.json
r = py("import du_an;print(du_an.code(), du_an.ENV_ORDER)", JIG_DU_AN="khac")
r2 = py("import du_an;print(du_an.code())")
r3 = py("import du_an;print(du_an.code())", JIG_DU_AN="khong-co").strip()
check("FR-50", "JIG_DU_AN chọn Project cho tiến trình con, không đổi Project đang dùng; mã lạ thì thoát, không lấy Project khác thay vào (AC-201)",
      r == "khac ['SIT', 'UAT']" and r2 == "classforme" and r3 == "JIG_LOI khong_du_an 0" and json.loads((T / "goc/du-an.json").read_text())["dang"] == "classforme", [r, r2, r3])

# 2. jenkins_cfm cho-toi với skill giả
(T / "sk/jenkins/scripts").mkdir(parents=True)
(T / "sk/jenkins/scripts/jenkins.py").write_text("""
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def findjobs(*a): return []
hong = {"jk": False}
B = "https://jk/job/O/job/UAT/job/svc/"
class Jenkins:
    url = "https://jk/"
    def __init__(self, k): pass
    def get(self, u, tree=""):
        if hong["jk"]: raise HttpError(401, u)
        if u.endswith("/me/api/json"): return {"id": "phuong", "fullName": "Phuong"}
        n = int(u.rstrip("/").split("/")[-3]) if u.endswith("api/json") else 0
        return {"number": n, "timestamp": 1000 * n, "actions": []}
def running(jk): return [B + "5/", B + "6/", B + "7/", "https://jk/job/X/job/UAT/job/la/1/", "https://jk/job/O/job/SIT/job/svc/2/"]
def inputs(jk, b):
    if b.endswith("/6/"): return [{"id": "a"}, {"id": "b"}]
    if b.endswith("/7/"): return [{"id": "p", "inputs": [{"name": "X"}]}]
    return [{"id": "ok", "message": "Deploy?"}]
def who(info): return "Phuong" if info.get("number") == 5 else "Lan"
def param(info, k): return "v1.2" if k == "RC_TAG" else ""
""")
(T / "goc2").mkdir()
(T / "goc2/.skills").symlink_to(T / "sk")
(T / "goc2/du-an.json").write_text((T / "goc/du-an.json").read_text())
code = """import json, jenkins_cfm as K
K.P.of_build = lambda u: ('UAT', 'svc') if '/O/job/UAT/' in u else ('SIT', 'svc') if '/O/job/SIT/' in u else None
K.mr_read = lambda: {'mr': [dict(pid=1, iid=1, repo='svc', tieu_de='a', sha='s', luc='2026-11-23T01:00:00Z', quyen_gop=True, gop='mergeable'), dict(pid=1, iid=2, repo='svc', nhap=True, quyen_gop=True),
    dict(pid=1, iid=3, repo='svc', da_duyet=True, quyen_gop=True), dict(pid=1, iid=4, repo='svc', quyen_gop=False, duoc=True), dict(pid=1, iid=5, repo='svc', duoc=True)], 'loi_repo': {'web': 403}}
K.waiting_on_me()
K.J.hong['jk'] = True
def hong(): raise K.J.HttpError(503, 'x')
K.mr_read = hong
K.waiting_on_me()
"""
out = py(code, DEVOPS_TOOL_HOME=str(T / "goc2"), JIG_DU_AN="khac").splitlines()
try:
    a, b = json.loads(out[-2]), json.loads(out[-1])
except (IndexError, ValueError):
    a = b = {}
check("FR-50", "cho-toi: chỉ build duyệt được ngay (một input, không tham số, env có bước duyệt, đúng Project); có env, repo, người chạy, giờ bắt đầu",
      a.get("du_an") == "khac" and [(x["so"], x["env"], x["repo"], x["ai"], x["luc"], x["rc_tag"], x["id"]) for x in a.get("build", [])] == [(5, "UAT", "svc", "Phuong", 5000, "v1.2", "ok")], out[-3:])
check("FR-50", "build do chính người dùng chạy vẫn hiện, có dấu cua_toi (tiêu chí 6)", [x["cua_toi"] for x in a.get("build", [])] == [True], a)
check("FR-50", "MR: chỉ MR không nháp mà GitLab cho merge (đã duyệt hay chưa đều hiện), kèm trạng thái merge; repo đọc lỗi ghi vào mot_phan (tiêu chí 2)",
      [m["iid"] for m in a.get("mr", [])] == [1, 3] and a["mr"][0].get("gop") == "mergeable" and a["mr"][0].get("quyen_gop") is True
      and a.get("mot_phan") == {"gitlab": ["web"]} and a.get("loi") == {}, a)
check("FR-50", "mỗi nguồn lỗi riêng một dòng JIG_LOI, không làm hỏng lệnh", b.get("loi") == {"jenkins": "JIG_LOI het_han 401", "gitlab": "JIG_LOI tu_choi 503"} and b.get("build") == [] and b.get("mr") == [], b)

# 3. cầu gom mọi Project
from cau import runner  # noqa: E402
from man.cho.cau import waiting

goi = []
dap = {}


def gia(*a, limit=0, project=""):
    goi.append((a, project))
    return dap[project]


runner.run = gia
ok = lambda ma, ten, build, mr, loi=None, mp=None: (0, "dòng rác\n" + json.dumps({"du_an": ma, "ten": ten, "build": build, "mr": mr, "loi": loi or {}, "mot_phan": mp or {}}))
dap["classforme"] = ok("classforme", "ClassForMe", [{"url": "u1", "id": "i", "env": "UAT", "repo": "a", "so": 1, "ai": "Lan", "cua_toi": False, "luc": 2000}], [])
dap["khac"] = ok("khac", "Other", [{"url": "u2", "id": "i", "env": "UAT", "repo": "svc", "so": 9, "ai": "Phuong", "cua_toi": True, "luc": 1000}], [{"pid": 1, "iid": 1, "repo": "svc", "luc": "2026-11-23T01:00:00Z"}])
v = waiting.view()
check("FR-50", "hai Project: đúng 3 mục, mỗi mục có Project; build chờ lâu nhất lên trước; đếm 3 (tiêu chí 1)",
      v["dem"] == 3 and [(x["du_an"], x["so"]) for x in v["build"]] == [("khac", 9), ("classforme", 1)] and [x["ten"] for x in v["mr"]] == ["Other"] and v["so_du_an"] == 2 and v["dang"] == "classforme", v)
check("FR-50", "PRD 3b: mốc giờ đọc theo từng nguồn, tên Project đang dùng", [(x["nguon"], x["loi"], len(x["luc"])) for x in v["nguon"]] == [("Jenkins", False, 5), ("GitLab", False, 5)] and v["ten_dang"] == "ClassForMe", v["nguon"])
check("FR-50", "mỗi Project một tiến trình con với JIG_DU_AN, lệnh cho-toi", sorted(goi) == [(("cho-toi",), "classforme"), (("cho-toi",), "khac")], goi)
goi.clear()
waiting.view()
check("FR-50", "trong chu kỳ không gọi lại Jenkins, GitLab (tiêu chí 5)", goi == [], goi)
waiting.view(new=True)
check("FR-50", "Refresh bấm liền tay trong 20 giây không gọi lại", goi == [], goi)
for c in waiting.cache:
    e, _, r_ = waiting.cache[c]
    waiting.cache[c] = (e, 0, r_)
waiting.view(new=True)
check("FR-50", "Refresh sau 20 giây thì đọc lại", len(goi) == 2, goi)

waiting.cache.clear()
dap["khac"] = ok("khac", "Other", [{"url": "u2", "id": "i", "env": "UAT", "repo": "svc", "so": 9, "ai": "x", "cua_toi": False, "luc": 1}], [], loi={"gitlab": "JIG_LOI khong_toi 0"})
v = waiting.view()
l = v["loi"]
check("FR-50", "GitLab lỗi, Jenkins đọc được: nêu GitLab của Project nào không đọc được kèm lần đọc được gần nhất; đếm «?» (tiêu chí 4)",
      v["dem"] == "?" and len(l) == 1 and l[0]["nguon"] == "GitLab" and l[0]["ten"] == "Other" and "Cannot reach GitLab" in l[0]["loi"] and l[0]["doc_luc"] and len(v["build"]) == 2, v)
check("FR-50", "PRD 3b: nguồn lỗi ghi lỗi kèm lần đọc được của Project lỗi, nguồn kia vẫn có giờ đọc", [(x["nguon"], x["loi"], x["luc"]) for x in v["nguon"]] == [("Jenkins", False, v["nguon"][0]["luc"]), ("GitLab", True, l[0]["doc_luc"])] and v["nguon"][0]["luc"], v["nguon"])
check("FR-50", "lỗi giữ 60 giây, đọc tốt giữ cả chu kỳ", waiting.cache["khac"][0] - waiting.cache["classforme"][0] < -200, {k: x[0] for k, x in waiting.cache.items()})
waiting.cache.clear()
dap["khac"] = (127, "Jig cannot find the Jenkins skill.")
v = waiting.view()
check("FR-50", "lệnh hỏng hẳn (thiếu skill): cả Jenkins và GitLab của Project đó báo lỗi, không coi là 0 mục",
      v["dem"] == "?" and sorted(x["nguon"] for x in v["loi"] if x["du_an"] == "khac") == ["GitLab", "Jenkins"], v)
waiting.cache.clear()
dap["khac"] = ok("classforme", "ClassForMe", [], [])
v = waiting.view()
check("FR-50", "tiến trình con trả nhầm Project thì không nhận kết quả", v["dem"] == "?" and any(x["du_an"] == "khac" for x in v["loi"]), v)
src = (G / "man/cho/cau/__init__.py").read_text(encoding="utf-8")  # FR-215: đường của màn Waiting
check("FR-50", "cầu có GET /cho-toi gọi waiting.view", '"/cho-toi"' in src and "waiting.view(" in src)
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)

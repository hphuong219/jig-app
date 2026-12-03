"""Find của form workspace (M-ST15): dò theo quy ước, env PROD, tiến độ, Cancel giết hết tiến trình con, quét mã chạy nền; trigger UAT, PREPROD, PROD không tự approve.
Skill jenkins và bộ quét mã giả; mọi tệp trong thư mục tạm.    python3 man/setup/tests/tim_du_an.py"""
import json
import os
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-tim-"))
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
CALLS = T / "calls"
(T / "goc/.skills/jenkins/scripts/jenkins.py").write_text(f'''
import os, time, urllib.parse
JK_ROOT = "/job/AEH"
NP, PR = "https://jk.np.x", "https://jk.prod.x"
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.body = code, body
def enc(s): return urllib.parse.quote(s, safe="")
def cfg_url(k): return "https://gl.x"
def findjobs(*a): return []
class GitLab:
    def get(self, p):
        if p == "groups/org%2Fline%2Fpay": return {{}}
        if p.startswith("groups/org%2Fline%2Fpay/projects"):
            return [{{"path": n, "path_with_namespace": "org/line/pay/" + g + n}} for g, n in (("svc/", "api"), ("svc/", "web"), ("", "odd"), ("", "lib"))]
        raise HttpError(404)
def job(u, n, link=""): return {{"name": n, "url": u + "/job/" + n + "/", "property": [{{"parameterDefinitions": [{{"defaultParameterValue": {{"value": link}}}}]}}]}}
class Jenkins:
    def __init__(self, k):
        if k == "prod" and os.environ.get("GIA_PROD") == "thieu": raise SystemExit(2)
        self.kind, self.url = k, PR if k == "prod" else NP
    def product_lines(self): return [NP + "/job/AEH/job/line/"]
    def get(self, u, t=None):
        open({str(CALLS)!r}, "a").write(u + chr(10))
        if os.environ.get("GIA_CHAM"): time.sleep(30)
        if self.kind == "prod" and os.environ.get("GIA_PROD") == "hong": raise HttpError(0)
        if self.kind == "prod" and os.environ.get("GIA_PROD") == "cam": raise HttpError(403)
        for base, envs in ((NP, ("SIT", "UAT")), (PR, ("PROD",))):
            for e in envs:
                d = base + "/job/AEH/job/line/job/" + e + "/job/pay/job/svc"
                if u == d + "/api/json": return {{"jobs": [job(d, "api", "https://gl.x/org/line/pay/svc/api.git")] + ([job(d, "web")] if e != "UAT" else [])}}
        if u == NP + "/job/AEH/job/line/api/json": return {{"jobs": [{{"name": "SIT", "url": NP + "/job/AEH/job/line/job/SIT/"}}]}}
        if u == NP + "/job/AEH/job/line/job/SIT/api/json": return {{"jobs": [{{"name": "khac", "url": "x", "jobs": [{{"name": "odd", "url": NP + "/job/AEH/job/line/job/SIT/job/khac/job/odd/"}}]}}]}}
        if u.endswith("/job/khac/job/odd/api/json"): return {{}}
        raise HttpError(404)
''')
quet = T / "quet.py"
quet.write_text('''import json, os, sys, time
d = json.load(sys.stdin)["repos"]; out = {}
for r in d:
    time.sleep(float(os.environ.get("GIA_QUET", "0")))
    out[r] = {"muc": "co_the", "khuon": "node", "ngon_ngu": "node", "khung": [], "ly_do": "", "bang_chung": [], "so_khai": 0, "trong": False}
    print("JIG_TIEN " + json.dumps({"repo": r, "kq": out[r]}), flush=True)
print(json.dumps({"repos": out, "tong": {"dem": {"co_the": len(out)}, "doi_chieu_goi_y": True, "khuon_goi_y": ["node"]}}))
''')
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_PORT="8399", CAU_MA_TEP=str(T / "c/ma.json"), CAU_TO_CHUC_TEP=str(T / "c/tc.json"), CAU_NHAT_KY=str(T / "n.log"),
                  CAU_AWS_ENV_TEP=str(T / "c/aws.json"), CAU_QUET_PY=str(quet), JENKINS_NONPROD_URL="https://jk.np.x", JENKINS_PROD_URL="https://jk.prod.x", JENKINS_NONPROD_TOKEN="a:b", JENKINS_PROD_TOKEN="a:b")
sys.path.insert(0, str(G))
import du_an  # noqa: E402
from cau import project, workspaces  # noqa: E402
from nguon.aws import env_profile  # noqa: E402

bad = []


def check(name, ok, got=None):
    print(("ok   " if ok else "HONG ") + "AC-212 " + name + ("" if ok else f"  {got!r}"))
    if not ok:
        bad.append(name)


def alive():
    return [p for f in project.finds.values() for p in f.procs if p.poll() is None]


def until(f, s=10):
    end = time.time() + s
    while time.time() < end and not f():
        time.sleep(0.05)
    return bool(f())


with du_an.scope("classforme"):
    du_an.pin()
    LINK = "https://gl.x/org/line/pay"
    k = project.searched(LINK)
    h = {x["repo"]: x for x in k.get("hang", [])}
    check("đúng quy ước: env NON-PROD và PROD của từng repo; tham số trỏ đúng repo là link, chỉ khớp đường là duong",
          h["api"]["envs"] == ["SIT", "UAT", "PROD"] and h["api"]["bang_chung"] == "link" and h["web"]["envs"] == ["SIT", "PROD"] and h["web"]["bang_chung"] == "duong"
          and h["api"]["jenkins"] == "AEH/line/{env}/pay/svc/api", k)
    check("repo ngoài quy ước vẫn tìm được bằng quét rộng; repo không có job nói không", h["odd"]["jenkins"] == "AEH/line/{env}/khac/odd" and h["odd"]["envs"] == ["SIT"] and h["lib"]["bang_chung"] == "khong" and not h["lib"]["jenkins"], h)
    check("không còn dò Argo", "argo" not in k and "argo" not in h["api"])
    for prod, why in (("thieu", "token"), ("hong", "mang"), ("cam", "token")):
        os.environ["GIA_PROD"] = prod
        ma = "luotprod" + prod
        k2 = project.searched(LINK, ma)
        check(f"cụm PROD {prod}: NON-PROD vẫn ra, tiến độ nói lý do", {x["repo"]: x["envs"] for x in k2["hang"]}["api"] == ["SIT", "UAT"] and project.find_view(ma)["env"]["PROD"]["loi"] == why, project.find_view(ma))
    del os.environ["GIA_PROD"]

    # Quét mã chậm: bảng về trước, lưu Project ngay, khuôn tự ghi khi quét xong
    os.environ["GIA_QUET"] = "0.4"
    k = project.searched(LINK, "luotnen01")
    v = project.find_view("luotnen01")
    check("Jenkins xong là có bảng, quét mã còn chạy; đếm theo env", k["dang_quet"] and v["env"]["SIT"]["thay"] == 3 and v["env"]["SIT"]["thieu"] == ["lib"] and v["env"]["UAT"]["thay"] == 1 and v["ma"]["tong"] == 4, v)
    r = project.added("Pay", "pay", "pay", ["api", "web"], select=False)
    check("lưu được trước khi quét xong, PROD chưa tự bật", r.get("ok") and du_an.find("pay")["envs"] == ["SIT", "UAT"], r)
    check("đã lưu thì Cancel không giết quét mã", project.find_stop("luotnen01").get("chay_not") and until(lambda: (du_an.find("pay").get("khuon") or {}).get("repos")), du_an.find("pay"))
    check("khuôn chỉ của repo đã chọn, Compare bật", until(lambda: du_an.find("pay").get("doi_chieu")) and set(du_an.find("pay")["khuon"]["repos"]) == {"api", "web"}, du_an.find("pay"))

    # Cancel giữa chừng: cả jenkins_cfm lẫn quét mã
    os.environ.update(GIA_CHAM="1", GIA_QUET="30")
    out = {}
    import contextvars
    t = threading.Thread(target=contextvars.copy_context().run, args=(lambda: out.update(project.searched(LINK, "luothuy001")),))
    t.start()
    check("hai tiến trình chạy song song", until(lambda: len(alive()) == 2), alive())
    before = dict(project.last_scan)
    t0 = time.time()
    project.find_stop("luothuy001")
    t.join(5)
    check("Cancel: mọi tiến trình con chết, lượt trả Cancelled ngay, bảng cũ không đổi", not t.is_alive() and time.time() - t0 < 3 and out.get("huy") and until(lambda: not alive(), 3) and dict(project.last_scan) == before, [out, alive()])
    check("Cancel tới trước cả lượt Find: lượt không chạy", project.find_stop("luotsom001") == {"ok": True} and project.searched(LINK, "luotsom001").get("huy"))
    del os.environ["GIA_CHAM"], os.environ["GIA_QUET"]
    check("mã lượt lạ bị từ chối", project.searched(LINK, "../x").get("loi") and project.find_stop("A").get("loi"))

# Setup sửa workspace khác workspace đang dùng: quét ở phạm vi classforme, ghi vào pay
with du_an.scope("classforme"):
    du_an.pin()
    k = project.searched(LINK, "", "pay")
    check("bảng quét đánh dấu repo của Project đích, không phải Project đang dùng", {x["repo"] for x in k["hang"] if x["trong"]} == {"api", "web"}, k)
    cfm = list(du_an.find("classforme")["repos"])
    r = project.updated(["api", "odd"], "pay")
    check("cập nhật đúng Project đích, Project đang dùng không đổi", r.get("ok") and set(du_an.find("pay")["repos"]) == {"api", "odd"} and list(du_an.find("classforme")["repos"]) == cfm, [r, du_an.find("pay")])
    check("khuôn theo repo mới của Project đích", set(du_an.find("pay")["khuon"]["repos"]) == {"api", "odd"}, du_an.find("pay"))
    check("Project đích lạ thì từ chối", project.updated(["api"], "khong-co").get("loi") and project.rescan_of("khong-co").get("loi"))

# PROD theo Project
check("bật PROD cho Project thêm và ClassForMe", project.prod_set(["pay", "classforme"], True).get("ok") and du_an.find("pay")["envs"][-1] == "PROD" and du_an.find("classforme")["envs"] == ["SIT", "PT", "UAT", "PREPROD", "PROD"])
with du_an.scope("pay"):
    check("sm_env không lặp prod", list(du_an.SM_ENV) == ["sit", "uat", "prod"], list(du_an.SM_ENV))
    up = du_an.url_job("https://jk.prod.x", "PROD", "api") + "7/"
    check("build PROD nhận ra ở địa chỉ PROD, không nhận ở địa chỉ NON-PROD", du_an.of_build(up) == ("PROD", "api") and du_an.of_build(up.replace("jk.prod", "jk.np")) is None)
    check("UAT, PREPROD, PROD duyệt được ở Waiting nhưng không tự approve", {"UAT", "PROD"} <= set(du_an.AUTO_APPROVE) and du_an.MANUAL_APPROVE == {"UAT", "PREPROD", "PROD"})
check("tắt PROD trả về như cũ", project.prod_set(["pay", "classforme"], False).get("ok") and du_an.find("pay")["envs"] == ["SIT", "UAT"] and "PROD" not in du_an.find("classforme")["envs"])
ws = workspaces.store({"ten": "W", "mau": 1, "du_an": ["pay"], "cong_cu": ["git"]})["ma"]
env_profile.write(ws, {"SIT": "p"})
workspaces.delete(ws)
check("xoá workspace thì bỏ profile AWS của nó", ws not in env_profile.read())
sys.exit(1 if bad else 0)

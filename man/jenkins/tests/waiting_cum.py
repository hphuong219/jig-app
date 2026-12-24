#!/usr/bin/env python3
"""waiting_cum.py — AC-359 (FR-231): thiếu hay sai dạng token Jenkins PROD thì build nonprod và MR GitLab vẫn đọc và hiện;
lỗi của cụm PROD đi khoá riêng `cum_loi.prod` theo khuôn C-PROD-1, không vào `loi.jenkins`, không có `loi.gitlab`.
AC-412 (D-80): env phía Jenkins theo URL Jenkins PROD (approval_envs, handled_one), không theo Project; không URL thì không PROD, không gọi PROD.
AC-360 (FR-231): một nguồn chết (SystemExit hay ngoại lệ lạ) không kéo nguồn kia, cả hai chiều Jenkins ↔ GitLab; xu-ly không thoát.

    python3 man/jenkins/tests/waiting_cum.py

Không gọi mạng. Phần 1 chạy nguon/jenkins/waiting_read.py trong tiến trình với skill Jenkins thật (chép vào thư mục tạm),
thay K.jenkins_of, K.mr_read, J.running, J.inputs bằng hàm giả. Phần 2 chạy waiting_read.py bằng tiến trình con thật, HOME tạm,
không có token PROD; nonprod trỏ vào 127.0.0.1:9 (đóng) để không có lời gọi nào ra ngoài máy.
"""
import atexit
import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-waiting-cum-"))
atexit.register(shutil.rmtree, T, ignore_errors=True)
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
shutil.copy(G / "bo-skill/jenkins/scripts/jenkins.py", T / "goc/.skills/jenkins/scripts/jenkins.py")
DA = {"ma": "cum", "ten": "Cum", "sm_tag": "cum", "envs": ["SIT", "UAT", "PROD"], "gitlab_nhom": "g/cum",
      "repos": {"svc": {"nhom": "n", "jenkins": "O/{env}/svc", "gitlab": "g/cum/svc"}}}
(T / "goc/devops.env").write_text("# rỗng: skill không chép mẫu có địa chỉ thật (mẫu đặt JENKINS_PROD_URL, làm ca Not set sai)\n", encoding="utf-8")
(T / "goc/du-an.json").write_text(json.dumps({"dang": "cum", "ds": [DA], "ghi_de": {}}), encoding="utf-8")
for k in ("JIG_KIEM_LAI", "JENKINS_PROD_TOKEN", "JENKINS_NONPROD_TOKEN", "GITLAB_PAT", "JENKINS_URL", "ARGO_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), JIG_SKILLS=str(T / "goc/.skills"), JIG_DU_AN="cum",
                  CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"),
                  CAU_THAO_TAC=str(T / "tt.jsonl"), JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"),
                  JENKINS_NONPROD_URL="https://jk.example", JENKINS_PROD_URL="https://jk-prod.example", JIG_PREPROD_USES="nonprod",
                  PYTHONDONTWRITEBYTECODE="1")
sys.path.insert(0, str(G / "nguon/jenkins"))
sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:900]))
    sai += not ok


import waiting_read as W  # noqa: E402

K, J, P = W.K, W.J, W.P
calls = []
PROD_LOI = {"e": None}  # ngoại lệ Jenkins PROD ném ở lời gọi đầu


class Fake:
    def __init__(self, which):
        self.which = which
        self.url = "https://jk-prod.example" if which == "prod" else "https://jk.example"

    def get(self, u, tree=None, raw=False):
        calls.append((self.which, u))
        if self.which == "prod" and PROD_LOI["e"] is not None:
            raise PROD_LOI["e"]
        if u.endswith("/me/api/json"):
            return {"id": "phuong", "fullName": "Phuong L"}
        if u.endswith("/wfapi/describe"):
            return {}
        return {"number": 5, "timestamp": 900000, "actions": [{"parameters": [{"name": "RC_TAG", "value": "v1.0.5"}]}, {"causes": [{"userId": "lan"}]}]}


def fake_running(jk):
    env = "PROD" if jk.which == "prod" else "UAT"
    return [P.url_job(jk.url, env, "svc") + "5/"]


GOC = {"jenkins_of": K.jenkins_of, "inputs": J.inputs}  # hàm thật, ca xu-ly AC-360 dùng lại
K.jenkins_of = lambda which: Fake(which)
J.running = fake_running
J.inputs = lambda jk, b: [{"id": "Ap5", "message": "Deploy?"}]
MR = {"pid": 1, "iid": 2, "repo": "svc", "tieu_de": "feat", "url": "https://gl/mr/2", "sha": "abc", "duoc": True}
K.mr_read = lambda: {"mr": [dict(MR)], "nhom": "g/cum"}


def run(prod_token, err=None) -> tuple:
    if prod_token is None:
        os.environ.pop("JENKINS_PROD_TOKEN", None)
    else:
        os.environ["JENKINS_PROD_TOKEN"] = prod_token
    os.environ["JENKINS_NONPROD_TOKEN"] = "u:t"
    PROD_LOI["e"] = err
    calls.clear()
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        try:
            out = W.read("all")
        except SystemExit as e:  # need() của skill thoát: chính là lỗi AC-359
            out = {"_exit": e.code}
    return out, buf.getvalue(), [w for w, _ in calls]


def nonprod_ok(d: dict) -> bool:
    return [(b["env"], b["cum"]) for b in d.get("build", [])] == [("UAT", "nonprod")] and len(d.get("mr") or []) == 1 \
        and "jenkins" not in (d.get("loi") or {}) and "gitlab" not in (d.get("loi") or {})


C1_KEYS = {"nguon", "trang_thai", "ma", "ly_do", "danh_tinh", "sua", "luc"}

# Mốc: token PROD tốt thì đọc cả hai cụm, không có cum_loi.
d, so, w = run("u:t")
check("AC-359", "mốc: token PROD tốt thì build UAT và PROD đều vào, cum_loi rỗng",
      sorted((b["env"], b["cum"]) for b in d.get("build", [])) == [("PROD", "prod"), ("UAT", "nonprod")] and d.get("cum_loi") == {} and not d.get("loi"), d)
pc = [u for x, u in calls if x == "prod"]
check("AC-603", "doc không đọc quyền (D-112, gắn ở cầu): build PROD không có quyen/ly_do/quyen_luc; Jenkins PROD chỉ 3 lời gọi /me, api/json, wfapi",
      all(not {"quyen", "ly_do", "quyen_luc"} & set(b) for b in d.get("build", [])) and len(pc) == 3
      and all(u.endswith(("/api/json", "/wfapi/describe")) and "/blue/" not in u and "/input/" not in u and "whoAmI" not in u for u in pc), {"calls": pc, "d": d})

# 1. Không có JENKINS_PROD_TOKEN.
d, so, w = run(None)
c = (d.get("cum_loi") or {}).get("prod") or {}
check("AC-359", "thiếu token PROD: build nonprod và MR vẫn có, không có loi.jenkins hay loi.gitlab", nonprod_ok(d), d)
check("AC-359", "thiếu token PROD: cum_loi.prod theo C-PROD-1, trang_thai thieu, ma thieu_token, câu nhắc Jenkins PROD và Setup",
      set(c) == C1_KEYS and c.get("nguon") == "jenkins" and c.get("trang_thai") == "thieu" and c.get("ma") == "thieu_token"
      and c.get("ly_do", "").startswith("Jenkins PROD: no token") and c.get("sua") == "setup:prod:jenkins" and c.get("danh_tinh") is None
      and isinstance(c.get("luc"), int), c)
check("AC-359", "thiếu token PROD: không gọi Jenkins PROD, không in hướng dẫn của skill", "prod" not in w and "STATUS=" not in so and "HƯỚNG DẪN" not in so, {"w": w, "so": so[-300:]})

# 2. Token PROD sai dạng (không có «:»).
d, so, w = run("chi-mot-token")
c = (d.get("cum_loi") or {}).get("prod") or {}
check("AC-359", "token PROD sai dạng: ma sai_dang, câu nêu userId:apiToken; nonprod và MR vẫn có",
      c.get("trang_thai") == "thieu" and c.get("ma") == "sai_dang" and "userId:apiToken" in c.get("ly_do", "") and nonprod_ok(d), d)
check("AC-359", "token PROD sai dạng: không có dòng STATUS= nào lọt ra stdout, không gọi Jenkins PROD", "STATUS=" not in so and "prod" not in w, {"w": w, "so": so[-300:]})

# 3. PROD trả 401, 403, mạng hỏng: lỗi vào cum_loi.prod, nonprod vẫn đọc.
for err, tt, ma in ((J.HttpError(401, "https://jk-prod.example/me/api/json"), "het_phien", "401"),
                    (J.HttpError(403, "https://jk-prod.example/me/api/json"), "tu_choi", "403"),
                    (OSError("connection refused"), "loi", "khong_toi"),
                    (J.HttpError(502, "https://jk-prod.example/me/api/json"), "loi", "502")):
    d, so, w = run("u:t", err)
    c = (d.get("cum_loi") or {}).get("prod") or {}
    check("AC-359", f"Jenkins PROD {ma}: cum_loi.prod {tt}/{ma}, nonprod và MR vẫn có, loi.jenkins không nhận lỗi PROD",
          c.get("trang_thai") == tt and c.get("ma") == ma and c.get("ly_do") and nonprod_ok(d), d)

# AC-412 (D-80, FR-243): env của Waiting phía Jenkins theo URL Jenkins PROD, không theo Project (Project.envs không còn PROD sau AC-411).
EO, PEO = K.ENV_ORDER, P.ENV_ORDER
K.ENV_ORDER = P.ENV_ORDER = ["SIT", "UAT"]  # Project không khai PROD (jenkins_cfm.envs đọc ENV_ORDER của module; du_an.ENV_ORDER cho đường cũ)
check("AC-412", "có URL Jenkins PROD: approval_envs có PROD cuối, không dựa AUTO_APPROVE", W.approval_envs() == ["UAT", "PROD"], W.approval_envs())
d, so, w = run("u:t")
check("AC-412", "có URL, Project không khai PROD: waiting_read đọc cụm PROD (build PROD vào hàng chờ)",
      "prod" in w and ("PROD", "prod") in [(b["env"], b["cum"]) for b in d.get("build", [])] and d.get("envs") == ["UAT", "PROD"], {"w": w, "d": d})
ip = J.inputs
J.inputs = lambda jk, b: []  # build đã rời hàng chờ
u7 = P.url_job("https://jk-prod.example", "PROD", "svc") + "7/"
calls.clear()
h = W.handled_one(u7)
check("AC-412", "có URL: handled_one nhận URL build PROD của Project không khai PROD (đọc kết quả ở cụm prod)",
      h.get("kq") == "approved" and [x for x in calls if x[0] == "prod" and x[1].startswith(u7)], {"h": h, "calls": calls})

# Không URL Jenkins PROD (biến, to-chuc.json, devops.env đều trống): không PROD, không Not set PROD, không gọi Jenkins PROD.
os.environ["JENKINS_PROD_URL"] = ""
calls.clear()
h = W.handled_one(u7)
check("AC-412", "không URL: handled_one không nhận build PROD, không gọi gì", h == {"kq": "", "ai": ""} and not calls, {"h": h, "calls": calls})
J.inputs = ip
check("AC-412", "không URL: approval_envs không có PROD", W.approval_envs() == ["UAT"], W.approval_envs())
d, so, w = run("u:t")
check("AC-412", "không URL: chua_dat không có PROD, không cum_loi, không lời gọi Jenkins PROD, nonprod và MR vẫn có",
      d.get("chua_dat") == [] and d.get("cum_loi") == {} and "prod" not in w and d.get("envs") == ["UAT"] and nonprod_ok(d), {"w": w, "d": d})
os.environ["JIG_PREPROD_USES"] = "prod"
DA2 = {**DA, "envs": ["SIT", "UAT", "PREPROD"]}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "cum", "ds": [DA2], "ghi_de": {}}), encoding="utf-8")
env2 = {**os.environ, "JENKINS_NONPROD_URL": "http://127.0.0.1:9", "JENKINS_NONPROD_TOKEN": "u:t"}
p = subprocess.run([sys.executable, str(G / "nguon/jenkins/waiting_read.py"), "doc", "jenkins"], cwd=G, capture_output=True, text=True, timeout=60, env=env2)
try:
    d = json.loads(p.stdout.strip().splitlines()[-1])
except (IndexError, ValueError):
    d = {"_rc": p.returncode, "_out": p.stdout[-600:], "_err": p.stderr[-600:]}
check("AC-412", "không URL, PREPROD dùng cụm PROD (tiến trình con thật): PREPROD giữ Not set (chua_dat), không có PROD",
      d.get("chua_dat") == ["PREPROD"] and d.get("envs") == ["UAT", "PREPROD"], d)
(T / "goc/du-an.json").write_text(json.dumps({"dang": "cum", "ds": [DA], "ghi_de": {}}), encoding="utf-8")
os.environ["JIG_PREPROD_USES"] = "nonprod"
K.ENV_ORDER, P.ENV_ORDER = EO, PEO
os.environ["JENKINS_PROD_URL"] = "https://jk-prod.example"

# 4. Tiến trình con thật: skill thật, không token PROD. Nonprod trỏ vào cổng đóng ở máy này (lỗi nonprod là việc khác).
env = {**os.environ, "JENKINS_NONPROD_URL": "http://127.0.0.1:9", "JENKINS_NONPROD_TOKEN": "u:t"}
env.pop("JENKINS_PROD_TOKEN", None)
p = subprocess.run([sys.executable, str(G / "nguon/jenkins/waiting_read.py"), "doc", "jenkins"], cwd=G, capture_output=True, text=True, timeout=60, env=env)
try:
    d = json.loads(p.stdout.strip().splitlines()[-1])
except (IndexError, ValueError):
    d = {"_rc": p.returncode, "_out": p.stdout[-600:], "_err": p.stderr[-600:]}
c = (d.get("cum_loi") or {}).get("prod") or {}
check("AC-359", "tiến trình con thật không có token PROD: thoát 0, dòng JSON cuối có cum_loi.prod thieu_token, không có STATUS=",
      p.returncode == 0 and c.get("ma") == "thieu_token" and "STATUS=" not in p.stdout, d)

# ---- AC-360 (FR-231): một nguồn chết (SystemExit hay ngoại lệ lạ) không kéo nguồn kia, cả hai chiều Jenkins ↔ GitLab.
MR_THAT = K.mr_read
JK_THAT = K.jenkins_of
RJ_THAT = W.read_jenkins


def thoat():
    raise SystemExit(2)


# 1. GitLab thoát (J.GitLab() gọi need("GITLAB_PAT")), Jenkins tốt.
K.mr_read = thoat
d, so, w = run("u:t")
check("AC-360", "GitLab thoát vì thiếu PAT: build Jenkins (UAT, PROD) vẫn có, loi.gitlab kiểu het_han, không có loi.jenkins",
      "_exit" not in d and sorted(b["env"] for b in d.get("build", [])) == ["PROD", "UAT"] and (d.get("loi") or {}).get("gitlab") == "JIG_LOI het_han 401"
      and "jenkins" not in (d.get("loi") or {}), d)
K.mr_read = MR_THAT


# 2. Jenkins nonprod thoát, GitLab tốt; cụm PROD vẫn đọc.
def jk_nonprod_thoat(which):
    if which == "nonprod":
        raise SystemExit(2)
    return Fake(which)


K.jenkins_of = jk_nonprod_thoat
d, so, w = run("u:t")
check("AC-360", "Jenkins nonprod thoát: MR vẫn có, build PROD vẫn có, loi.jenkins het_han, không có loi.gitlab",
      "_exit" not in d and len(d.get("mr") or []) == 1 and [b["env"] for b in d.get("build", [])] == ["PROD"]
      and (d.get("loi") or {}).get("jenkins") == "JIG_LOI het_han 401" and "gitlab" not in (d.get("loi") or {}), d)
K.jenkins_of = JK_THAT


# 3. read_jenkins ném lỗi lạ: JSON vẫn in, loi.jenkins = JIG_LOI loi 0, MR vẫn có.
def rj_hong(out):
    out["build"].append({"cho_tu": 2})
    out["build"].append({"cho_tu": 1})
    raise KeyError("lạ")


W.read_jenkins = rj_hong
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    try:
        W.sys.argv = ["waiting_read.py", "doc", "all"]
        W.main()
        d = json.loads(buf.getvalue().strip().splitlines()[-1])
    except (SystemExit, Exception) as e:  # noqa: BLE001
        d = {"_loi": repr(e)}
check("AC-360", "read_jenkins ném KeyError: vẫn in JSON, loi.jenkins JIG_LOI loi 0, MR vẫn có, build đã đọc vẫn sắp theo cho_tu",
      (d.get("loi") or {}).get("jenkins") == "JIG_LOI loi 0" and len(d.get("mr") or []) == 1 and [b["cho_tu"] for b in d.get("build", [])] == [1, 2], d)
W.read_jenkins = RJ_THAT

# 4. handled() với URL build PROD khi thiếu token PROD (skill thật: need() thoát): trả rỗng, không thoát.
K.jenkins_of, J.inputs = GOC["jenkins_of"], GOC["inputs"]
os.environ.pop("JENKINS_PROD_TOKEN", None)
u = P.url_job("https://jk-prod.example", "PROD", "svc") + "7/"
buf = io.StringIO()
with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
    try:
        h = W.handled([u])
    except SystemExit as e:
        h = {"_exit": e.code}
check("AC-360", "xu-ly với build PROD khi thiếu token PROD: trả {kq:'', ai:''}, không thoát", h == {u: {"kq": "", "ai": ""}}, h)

# 5. Tiến trình con thật: doc all, không có GITLAB_PAT (need() của skill thoát), Jenkins nonprod cổng đóng: vẫn thoát 0 với dòng JSON cuối.
env = {**os.environ, "JENKINS_NONPROD_URL": "http://127.0.0.1:9", "JENKINS_NONPROD_TOKEN": "u:t", "GITLAB_URL": "http://127.0.0.1:9"}
env.pop("JENKINS_PROD_TOKEN", None)
env.pop("GITLAB_PAT", None)
p = subprocess.run([sys.executable, str(G / "nguon/jenkins/waiting_read.py"), "doc", "all"], cwd=G, capture_output=True, text=True, timeout=60, env=env)
try:
    d = json.loads(p.stdout.strip().splitlines()[-1])
except (IndexError, ValueError):
    d = {"_rc": p.returncode, "_out": p.stdout[-600:], "_err": p.stderr[-600:]}
check("AC-360", "tiến trình con thật doc all không có GITLAB_PAT: thoát 0, loi.gitlab het_han, cum_loi.prod thieu_token, nguồn Jenkins vẫn chạy",
      p.returncode == 0 and (d.get("loi") or {}).get("gitlab") == "JIG_LOI het_han 401" and ((d.get("cum_loi") or {}).get("prod") or {}).get("ma") == "thieu_token"
      and d.get("nguon") == ["jenkins", "gitlab"], d)

# 6. AC-787: pipeline của hàng MR lấy từ chi tiết MR. Thiếu trường head_pipeline (tài khoản không được xem) → None; trường rỗng (không có pipeline) → "".
class GlChiTiet:
    def __init__(self, ct):
        self.ct = ct

    def get(self, path):
        return {"user_can_approve": True} if path.endswith("/approvals") else self.ct


hang_mr = {"project_id": 5, "iid": 1, "references": {"full": "g/cum/svc!1"}}
pl = [K.mr_one(GlChiTiet(ct), "https://gl.example", hang_mr, "")["pipeline"] for ct in ({"state": "opened"}, {"head_pipeline": None}, {"head_pipeline": {"id": 9, "status": "manual"}})]
check("AC-787", "mr_one: thiếu trường head_pipeline → None, trường rỗng → chuỗi rỗng, có trạng thái → giữ nguyên; Waiting gửi trường pipeline sang trang",
      pl == [None, "", "manual"] and "pipeline" in W.MR_KEEP, [pl, W.MR_KEEP])
pl = [K.mr_one(GlChiTiet({"head_pipeline": hp}), "https://gl.example", hang_mr, "")["pipeline"] for hp in ({"id": 9}, {"id": 9, "status": None}, {"id": 9, "status": ""})]
check("AC-787", "mr_one: có pipeline mà GitLab không cho trạng thái → None như khi không đọc được, không phải chuỗi rỗng của MR không có pipeline", pl == [None, None, None], pl)

print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)

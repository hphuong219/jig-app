#!/usr/bin/env python3
"""AC-371 (FR-240): Nhật ký thao tác ghi danh tính nguồn PROD và kết quả tu_choi cho 401/403; lọc chuỗi dạng token hex.
HOME tạm, nhật ký tạm; bộ đệm C-PROD-1 giả (prod_access.peek thay bằng hàm trả dòng giả): không gọi mạng."""
import json
import os
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-nkp-"))
(T / "goc").mkdir()
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [{"ma": "pay", "ten": "Pay", "sm_tag": "pay", "doi_chieu": False, "gitlab_nhom": "aeh/pay", "envs": ["SIT", "UAT"],
                                             "repos": {"pay": {"nhom": "svc", "jenkins": "AEH/pay/{env}/pay", "gitlab": "aeh/pay/pay"}}}]}), encoding="utf-8")  # AC-389: Project cho hàm ghi của màn
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), AWS_CONFIG_FILE=str(T / "aws/config"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "thao-tac.jsonl"))
from cau import activity as A, prod_access  # noqa: E402

hong = 0


def check(ac, ten, dung, chi=""):
    global hong
    print(("ok   " if dung else "HONG ") + ac + " " + ten + ("" if dung else f"  {chi}"))
    hong += 0 if dung else 1


def rows():
    return [json.loads(s) for s in A.ACTIONS_FILE.read_text(encoding="utf-8").splitlines() if s.strip()]


def raw():
    return A.ACTIONS_FILE.read_text(encoding="utf-8")


hoi = []
prod_access.peek = lambda nguon=None, ws=None: (hoi.append((nguon, ws)), {"nguon": nguon, "trang_thai": "san_sang", "danh_tinh": "ops@jenkins"})[1]

# 1. nguon=jenkins tự điền danh_tinh từ bộ đệm C-PROD-1
A.log_action("trigger", "ok", env="PROD", nguon="jenkins", repo="cfm-api")
d = rows()[-1]
check("AC-371", "ca 1: nguon=jenkins mà không truyền danh_tinh: dòng có danh_tinh từ peek", d.get("danh_tinh") == "ops@jenkins" and d.get("nguon") == "jenkins", d)
check("AC-371", "ca 1: hỏi peek đúng nguồn jenkins", hoi and hoi[-1][0] == "jenkins", hoi)
n = len(hoi)
A.log_action("trigger", "ok", env="PROD", nguon="jenkins", danh_tinh="me@jk")
check("AC-371", "ca 1: danh_tinh truyền tay thắng, không hỏi bộ đệm", rows()[-1].get("danh_tinh") == "me@jk" and len(hoi) == n, rows()[-1])
A.log_action("fetch", "ok", env="uat")
check("AC-371", "ca 1: không có nguon thì không có danh_tinh, không hỏi bộ đệm", "danh_tinh" not in rows()[-1] and "nguon" not in rows()[-1] and len(hoi) == n, rows()[-1])
A.log_action("save", "ok", env="uat", nguon="gitlab")
check("AC-371", "ca 1: nguon lạ bị bỏ", "nguon" not in rows()[-1] and "danh_tinh" not in rows()[-1], rows()[-1])
prod_access.peek = lambda nguon=None, ws=None: None
A.log_action("trigger", "ok", env="PROD", nguon="jenkins")
check("AC-371", "ca 1: bộ đệm trống: vẫn ghi dòng, không có danh_tinh", rows()[-1].get("thao_tac") == "trigger" and "danh_tinh" not in rows()[-1], rows()[-1])


def no(*a, **k):
    raise RuntimeError("boom")


prod_access.peek = no
A.log_action("trigger", "ok", env="PROD", nguon="jenkins")
check("AC-371", "ca 1: peek ném lỗi: vẫn ghi dòng", rows()[-1].get("thao_tac") == "trigger" and "boom" not in raw(), rows()[-1])

# 2. token hex 34 ký tự (và dạng user:<hex>) không lọt vào tệp
tok = "11" + "a" * 32
tok2 = "1f" * 17
A.log_action("trigger", "loi", env="PROD", ghi_chu=f"curl -u {tok} failed", doi_tuong=f"https://jk.vd/job/x/ phuong:{tok2}", gate=tok.upper())
check("AC-371", "ca 2: token 34 hex ở ghi_chu, doi_tuong (user:<hex>), gate không lọt vào tệp", tok not in raw() and tok2 not in raw() and tok.upper() not in raw() and "phuong:" not in raw(), rows()[-1])
check("AC-371", "ca 2: chữ quanh token vẫn giữ", rows()[-1]["ghi_chu"] == "curl -u [removed] failed", rows()[-1])
check("AC-371", "ca 2: log_text cũng lọc hex", A.log_text(f"x {tok} y") == "x [removed] y", A.log_text(f"x {tok} y"))

# 3. sha 40 hex ở ref giữ nguyên; sha ngắn cũng giữ
sha = "0123456789abcdef0123456789abcdef01234567"
A.log_action("tag", "ok", repo="cfm-api", ref=f"v1.0.0 {sha}", ghi_chu="at 0123abcd")
check("AC-371", "ca 3: sha 40 hex ở ref giữ nguyên, sha ngắn giữ", rows()[-1]["ref"] == f"v1.0.0 {sha}" and rows()[-1]["ghi_chu"] == "at 0123abcd", rows()[-1])

# 4. write_res
r = {k: A.write_res(*v) for k, v in {"403": (1, "HTTP 403"), "401": (1, "HTTP 401"), "124": (124, ""), "0": (0, ""), "500": (1, "HTTP 500")}.items()}
check("AC-371", "ca 4: 403 → tu_choi, 401 → tu_choi, rc 124 → khong_ro, rc 0 → ok", r["403"] == "tu_choi" and r["401"] == "tu_choi" and r["124"] == "khong_ro" and r["0"] == "ok", r)
check("AC-371", "ca 4: lỗi khác (500) vẫn là loi", r["500"] in ("loi",) or r["500"] not in ("ok", "tu_choi", "khong_ro"), r)
check("AC-371", "ca 4: GitLab 403 → tu_choi", A.write_res(1, "HTTP 403", "GitLab") == "tu_choi")

# 5. dòng prod-sign-in cũ vẫn đọc được; danh_tinh, nguon có trong read_actions
with A.ACTIONS_FILE.open("a", encoding="utf-8") as f:
    f.write(json.dumps({"luc": "2026-12-01 09:00:00", "du_an": "", "thao_tac": "prod-sign-in", "ket_qua": "ok", "env": "PROD"}) + "\n")
    f.write(json.dumps({"luc": "2026-12-01 09:30:00", "du_an": "", "thao_tac": "prod-sign-out", "ket_qua": "ok", "env": "PROD"}) + "\n")
ds = A.read_actions({})
check("AC-371", "ca 5: dòng prod-sign-in, prod-sign-out cũ vẫn có trong read_actions", {"prod-sign-in", "prod-sign-out"} <= {x["thao_tac"] for x in ds}, [x["thao_tac"] for x in ds])
co = [x for x in ds if x.get("danh_tinh") == "ops@jenkins"]
check("AC-371", "ca 5: read_actions trả danh_tinh và nguon", co and co[0].get("nguon") == "jenkins", co)
check("AC-371", "ca 5: read_actions trả tu_choi (không bị lọc)", (A.log_action("approve", "tu_choi", env="PROD", nguon="jenkins", danh_tinh="x@y") or True)
      and A.read_actions({})[0]["ket_qua"] == "tu_choi", A.read_actions({})[0])

# 6. log_csv có cột Identity
csv = A.log_csv({}).decode("utf-8").splitlines()
check("AC-371", "ca 6: log_csv có cột Identity", "Identity" in csv[0].split(","), csv[0])
check("AC-371", "ca 6: ô Identity mang danh tính", any(s.endswith(",ops@jenkins") for s in csv[1:]), csv[:3])

# 7. danh_tinh truyền tay mang JWT hay hex: bị lọc; cắt 120 ký tự
jwt = "eyJhbGciOiJ.eyJzdWIiOiIxMjM0NTY3.SflKxwRJSMeKKF2QT4"
A.log_action("argo-sync", "ok", env="PROD", nguon="argo", danh_tinh=f"admin {jwt}")
check("AC-371", "ca 7: JWT trong danh_tinh bị lọc", jwt not in raw() and rows()[-1]["danh_tinh"] == "admin [removed]", rows()[-1])
A.log_action("argo-sync", "ok", env="PROD", nguon="argo", danh_tinh=f"svc:{tok}")
check("AC-371", "ca 7: hex trong danh_tinh bị lọc", tok not in raw(), rows()[-1])
A.log_action("argo-sync", "ok", env="PROD", nguon="argo", danh_tinh="a" * 300)
check("AC-371", "ca 7: danh_tinh cắt 120 ký tự", len(rows()[-1]["danh_tinh"]) == 120, len(rows()[-1]["danh_tinh"]))


# ── AC-389 (FR-240): mỗi màn ghi ở PROD (và PREPROD trên cụm PROD) bị nguồn từ chối (401/403, AWS AccessDenied) vẫn ghi một dòng
# Activity: ket_qua tu_choi, nguon đúng của màn, danh_tinh (C-PROD-1 qua log_action(nguon=), API: Keycloak của lần gửi); token trong câu trả lời không lọt.
# Gọi hàm ghi THẬT của từng màn; chỉ thay chỗ nói với nguồn (runner.run, child, run_sm, get_values, goi_api.send) bằng giả trả 403 hay AccessDenied.
import to_chuc  # noqa: E402
import du_an  # noqa: E402
from cau import codes  # noqa: E402

MA = "ma-thu-ac389"
codes.save_code(MA)
SCOPE = du_an.scope("pay")
SCOPE.__enter__()

TOK = "c0ffee" + "1d" * 14  # 34 hex: dạng token API Jenkins trong câu trả lời của nguồn
hoi.clear()
prod_access.peek = lambda nguon=None, ws=None: (hoi.append((nguon, ws)), {"nguon": nguon, "trang_thai": "san_sang", "danh_tinh": f"ops@{nguon}"})[1]


def moi(fn):
    """Các dòng Activity mà fn() ghi thêm; lỗi của fn không làm mất phép đo."""
    n = len(rows())
    try:
        k = fn()
    except Exception as e:  # noqa: BLE001
        k = {"ngoai_le": repr(e)[:300]}
    return rows()[n:], k


def tu_choi(man, ten, ds, thao_tac, nguon, ai, k=None):
    d = [x for x in ds if x.get("thao_tac") == thao_tac]
    log = A.LOG_FILE.read_text(encoding="utf-8") if A.LOG_FILE.is_file() else ""
    check("AC-389", f"{man}: {ten}: một dòng {thao_tac} ket_qua tu_choi, nguon={nguon}, danh_tinh={ai}",
          len(d) == 1 and d[0].get("ket_qua") == "tu_choi" and d[0].get("nguon") == nguon and d[0].get("danh_tinh") == ai, [ds, k])
    check("AC-389", f"{man}: {ten}: token trong câu trả lời của nguồn không vào Activity hay nhật ký cầu", TOK not in raw() and TOK not in log, [ds, k])


RUN0, PRE0 = A.runner.run, to_chuc.preprod_uses
FORBID = f"HTTP 403 Forbidden: user ci:{TOK} is missing the Job/Build permission"

# Jenkins (AC-375): lô Trigger, POST trigger bị Jenkins 403; PROD và PREPROD trên cụm PROD
from man.jenkins.cau import jenkins as JK  # noqa: E402
GATE = "✅ pay  ref=v1.0.0-rc1  sha=abcdef01  →  IMAGE_TAG=abcdef01 RC_TAG=v1.0.0-rc1  |  PREPROD: SUCCESS #5\n"
GT = {t: p.split() for t, p in JK.GATE_LINE.findall(GATE)}.get("pay") or []
A.runner.run = lambda *a, **k: (0, GATE) if a[0] == "gate" else (1, FORBID)
to_chuc.preprod_uses = lambda: "prod"
try:
    for env in ("PROD", "PREPROD"):
        def lo(env=env):
            JK.job_lock.acquire()
            JK.jobs["nkp" + env] = {"log": "", "trang_thai": "dang", "build": []}
            JK.run_batch("nkp" + env, {"env": env, "specs": ["pay:v1.0.0-rc1"], "muc": [{"ten": "pay", "params": ["IMAGE_TAG=abcdef01"], "gate": GT, "dich": ""}]})
            return JK.jobs["nkp" + env]
        ds, k = moi(lo)
        tu_choi("Jenkins", f"Trigger {env} bị 403", ds, "trigger", "jenkins", "ops@jenkins", k)
finally:
    A.runner.run, to_chuc.preprod_uses = RUN0, PRE0

# Waiting on me (AC-378): Approve build PROD, Jenkins trả 403 lúc gửi
from man.cho.cau import approve as AP  # noqa: E402
A.runner.run = lambda *a, **k: (1, FORBID)
try:
    b = {"url": "https://jk.vd/job/AEH/job/pay/job/PROD/job/pay/7/", "id": "Approve", "env": "PROD", "cum": "prod", "repo": "pay", "so": 7, "rc_tag": "v1.0.0-rc1"}
    ds, k = moi(lambda: AP.send_answer(b, "proceed", ""))
    tu_choi("Waiting on me", "Approve PROD bị 403", ds, "approve", "jenkins", "ops@jenkins", k)
finally:
    A.runner.run = RUN0

# Argo (AC-381): Sync app cụm PROD, Argo trả 403 (child: loi quyen); PROD và PREPROD trên cụm PROD
from man.argo.cau import argo as AR  # noqa: E402
CHILD0 = AR.child
AR.child = lambda *a, **k: {"loi": "quyen", "cau": f"permission denied {TOK}"}
to_chuc.preprod_uses = lambda: "prod"
try:
    for env in ("PROD", "PREPROD"):
        def sync(env=env):
            AR.sync_plans["nkp" + env] = {"luc": __import__("time").time(), "env": env, "app": f"{env.lower()}-cfm-api", "repo": "cfm-api", "ban": "abc123", "go": "PROD"}
            return AR.sync_run("nkp" + env, "PROD", "")
        ds, k = moi(sync)
        tu_choi("Argo", f"Sync {env} (cụm PROD) bị 403", ds, "argo-sync", "argo", "ops@argo", k)
finally:
    AR.child, to_chuc.preprod_uses = CHILD0, PRE0

# Secrets (AC-386, AC-383): Fetch PROD bị AWS từ chối (get_values rc 5) và Push PROD bị AccessDenied
from man.secret.cau import midnight as MN, sm as SM  # noqa: E402
DENY = f"User: arn:aws:sts::1:assumed-role/ProdRole/u@x is not authorized to perform: secretsmanager:PutSecretValue ({TOK})"
goc = MN.secrets, MN._profile, MN.sm_ds.get_values, SM.aws.run_sm
MN.secrets = lambda pid, new=False: {"own": [{"name": "aeh-prod-api", "env": "PROD"}]}
MN._profile = lambda pid: {"id": pid, "region": "ap-southeast-1", "status": "ok", "envs": ["PROD"]}
MN.sm_ds.get_values = lambda pid, region, names, out: (5, f"AccessDeniedException {TOK}", list(names))
SM.aws.run_sm = lambda *a, **k: (1, "  [LỖI] aeh-prod-api: " + DENY)
try:
    ds, k = moi(lambda: MN.fetch({"profile": "p-prod", "env": "PROD", "ten": ["aeh-prod-api"], "xac_nhan": "PROD"}))
    tu_choi("Secrets", "Fetch PROD bị AccessDenied", ds, "fetch", "aws", "ops@aws", k)

    def day():
        (SM.config.ROOT / "plans").mkdir(parents=True, exist_ok=True)  # skill thật tạo thư mục kế hoạch lúc lập; ở đây không lập
        SM.push_plans["nkp"] = {"env": "prod", "profile": "p-prod", "account": "111122223333", "khoa": {"aeh-prod-api"}, "het": __import__("time").time() + 600,
                                "chu": json.dumps({"items": [{"status": "UPDATE", "secret_key": "aeh-prod-api"}]})}
        return SM.sm_push("nkp", "PROD", MA, ["aeh-prod-api"])
    ds, k = moi(day)
    tu_choi("Secrets", "Push PROD bị AccessDenied", ds, "push", "aws", "ops@aws", k)
finally:
    MN.secrets, MN._profile, MN.sm_ds.get_values, SM.aws.run_sm = goc

# API (AC-388): request ghi dùng Keycloak ở PROD, endpoint trả 403; Keycloak từ chối đăng nhập cho request ghi
from man.api.cau import api as AI  # noqa: E402
SEND0 = AI.goi_api.send
try:
    AI.goi_api.send = lambda *a, **k: {"ok": True, "ghi": True, "ma_http": 403, "mau": "POST /orders", "kc_dung": True, "danh_tinh": "alice"}
    ds, k = moi(lambda: AI.api_send("PROD", {"xac_thuc": "kc"}, "PROD", ""))
    tu_choi("API", "request ghi PROD, endpoint 403", ds, "api-call", "keycloak", "alice", k)
    check("AC-389", "API: danh tính Keycloak không ra trang", "danh_tinh" not in (k or {}), k)
    AI.goi_api.send = lambda *a, **k: {"ok": False, "ghi": True, "kc_dung": True, "kc_tu_choi": True, "mau": "POST /orders", "loi": "Keycloak refused"}
    ds, k = moi(lambda: AI.api_send("PROD", {"xac_thuc": "kc"}, "PROD", ""))
    tu_choi("API", "Keycloak từ chối đăng nhập cho request ghi PROD", ds, "api-call", "keycloak", "ops@keycloak", k)
finally:
    AI.goi_api.send = SEND0

check("AC-389", "mọi dòng PROD của năm màn hỏi bộ đệm C-PROD-1 đúng nguồn (không hỏi nguồn ngoài jenkins, argo, aws, keycloak)",
      {n for n, _ in hoi} <= set(A.SOURCES) and {"jenkins", "argo", "aws"} <= {n for n, _ in hoi}, hoi)

print("Hỏng:", hong)
sys.exit(1 if hong else 0)

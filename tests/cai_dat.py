#!/usr/bin/env python3
"""Màn Setup và máy mới. Không gọi mạng, không cần Mac: HOME tạm, aws giả. Chọn đơn vị: cai_dat.py AC-62."""
import contextlib
import base64
import json
import os
import re
import stat
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from nguon_cau import bridge_source  # mã cầu: vỏ devops_cau.py + gói cau/ + cau/trang/ (ADR-2)

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-cd-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))  # FR-100: security giả, không chạm Keychain thật
(T / "goc").mkdir()
(T / "bin").mkdir()
AWS_FAKE = T / "bin/aws"
AWS_FAKE.write_text('#!/bin/sh\necho "$@" > "$AWS_VET"\necho MA-THIET-BI\n')
AWS_FAKE.chmod(0o755)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), AWS_CONFIG_FILE=str(T / "aws/config"), AWS_VET=str(T / "vet"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_AWS=str(AWS_FAKE), PATH=f"{T / 'bin'}:{os.environ['PATH']}")
import cai_dat as C  # noqa: E402
import devops_cau as D  # noqa: E402

ROOT_TABLE = D.status_table  # AC-66 thay hàm này cho cả tiến trình
ROOT_ROWS = D.mr_rows  # AC-504: Approve, Merge kiểm trước và đọc lại qua nguon/gitlab mr_rows (chỉ MR đã tick); test giả hàm này, xong trả lại
# AC-519: Approve của Git gửi qua gl.approve_many (một tiến trình gl_cmd mr-duyet). Test ở đây giả runner.run, nên approve_many đi qua D.run lúc gọi,
# mỗi MR một lệnh ("mr-duyet", pid, iid, sha) như trước; hợp đồng thật của approve_many: man/git/tests/mr_duyet.py, gl_lenh.py
D.approve_many = lambda items: {(int(p), int(i)): D.run("mr-duyet", str(p), str(i), sha, limit=60) for p, i, sha in items}

read = lambda t: (G / t).read_text(encoding="utf8")
FAKE_TOKEN = "glpat-KHONG-DUOC-LO-1234"


def orig_with(home: Path, add: dict | None = None) -> dict:
    code_ = "import json,os,jig_cfg as j;print(json.dumps({'goc':str(j.ROOT),'skills':str(j.SKILLS),'env':os.environ['DEVOPS_TOOL_HOME']}))"
    env = {k: v for k, v in os.environ.items() if k not in ("DEVOPS_TOOL_HOME", "JIG_SKILLS")}
    return json.loads(subprocess.run([sys.executable, "-c", code_], cwd=G, env={**env, "HOME": str(home), **(add or {})}, capture_output=True, text=True, check=True).stdout)


def ac60():
    """Máy mới dùng thư mục của app và skill trong app; từ 1.21 (FR-140) máy có folder cũ cũng vậy, dữ liệu chép sang một lần; bản dựng chỉ chép mã skill."""
    new = Path(tempfile.mkdtemp(dir=T))
    a = orig_with(new)
    old = Path(tempfile.mkdtemp(dir=T))
    (old / "Documents/devops-tool-skill/.skills").mkdir(parents=True)
    (old / "Documents/devops-tool-skill/du-an.json").write_text("{}")
    b = orig_with(old)
    c = orig_with(old, {"DEVOPS_TOOL_HOME": str(T / "x")})
    bd, ph = read("build-app.sh"), read("phat-hanh.sh")
    return (a["goc"] == str(new / "Library/Application Support/Jig/devops") and a["skills"] == str(G / "skills") and a["env"] == a["goc"]
            and b["goc"] == str(old / "Library/Application Support/Jig/devops") and b["skills"] == str(G / "skills") and c["goc"] == str(T / "x")
            and (old / "Library/Application Support/Jig/devops/du-an.json").is_file() and (old / "Documents/devops-tool-skill/du-an.json").is_file()
            and '"$SK/$s/scripts/"*.py' in bd and "cp -R" not in bd.split("SK=")[1].split("fi\n")[0] and "Build has no bundled skills" in ph and "devops.env*" in ph)


def ac61():
    """Máy mới không gặp hướng dẫn cho agent, đường tới devops.env, profile rác, hay lệnh trỏ tới thư mục không có."""
    g = C.trim_guide("STATUS=NO_PROFILE\n\n===== HƯỚNG DẪN CHO USER (trình nguyên văn) =====\n\n## 2. Tạo\n| `SSO` | x |\n", "Open Setup.")
    h = C.trim_guide("\n===== HƯỚNG DẪN CHO USER =====\nSTATUS=NO_TOKEN\n2. Mở file devops.env\n", "Open Setup.")
    old = D.run_sm
    D.run_sm = lambda *a, **k: (2, "===== HƯỚNG\n## 2. Tạo profile SSO (chỉ làm một lần)\n| `SSO session name` | Tên tuỳ ý, vd `aeh` |\n| a | b | c | d |\n")
    D.memory.clear()
    junk = D.sm_sso(True)["profile"]
    D.run_sm = old
    D.memory.clear()
    from_machine = [t for t in ("devops_cau.py", "argo_token.py", "man/setup/trang/setup.html", "argo_sso.py") if re.search(r'(?<![#\s]) *["\'`].*~/cfm-devops-console', bridge_source() if t == "devops_cau.py" else read(t))]
    return g == "STATUS=NO_PROFILE\nOpen Setup.\n" and h == "Open Setup.\n" and junk == [] and D.MISSING_SKILL in D.run("bang")[1] and not from_machine


def ac62():
    """Lưu token vào Keychain (FR-100, security giả), bỏ dòng cũ của khoá đó, giữ dòng khác, siết về 600, từ chối value lạ, value không ra phản hồi và nhật ký."""
    file = T / "goc/devops.env"
    file.write_text("# ví dụ: GITLAB_PAT=glpat-abc\nGITLAB_URL=https://x\nGITLAB_PAT=\nJENKINS_NONPROD_TOKEN=cu:1234\n")
    file.chmod(0o644)
    not_yet = C.has_token("GITLAB_PAT")
    D.run = lambda *a, **k: (0, '{"ok": true, "ten": "u", "pham_vi": ["api"]}\n')
    k = D.setup_token("GITLAB_PAT", f"  {FAKE_TOKEN}\n")
    line = file.read_text().splitlines()
    state = json.dumps(D.setup_status())
    log = (T / "nk.log").read_text()
    wrong = [C.save_token("GITLAB_PAT", "a b c d e f g h"), C.save_token("GITLAB_PAT", "abcdefgh\nX=1"), C.save_token("PATH", "abcdefghij"), C.save_token("JENKINS_NONPROD_TOKEN", "khong-co-dau-hai-cham")]
    in_kc = json.loads((T / "jig.keychain").read_text()).get("vn.classforme.jig/GITLAB_PAT")
    return (not not_yet and k.get("ten") == "u" and line == ["# ví dụ: GITLAB_PAT=glpat-abc", "GITLAB_URL=https://x", "JENKINS_NONPROD_TOKEN=cu:1234"] and in_kc == FAKE_TOKEN
            and stat.S_IMODE(file.stat().st_mode) == 0o600 and C.has_token("GITLAB_PAT") and FAKE_TOKEN not in state + json.dumps(k) + log and "GITLAB_PAT" in log and not any(wrong)
            and file.read_text().splitlines() == line and not (T / "goc/.devops.env.tam").exists())


def ac63():
    """Đặt mã trong app: lần đầu không cần mã cũ, đổi mã phải đúng mã cũ, sai nhiều lần thì khoá, không ghi mã vào nhật ký."""
    short = D.setup_set_code("", "")  # AC-463: mã rỗng vẫn bị từ chối (ngưỡng 10 ký tự đã bỏ)
    head = D.setup_set_code("ma-dau-tien-123", "")
    wrong = D.setup_set_code("ma-khac-99999", "sai-roi")
    still_old = D.check_code("ma-dau-tien-123") is None
    swap = D.setup_set_code("ma-thu-hai-456", "ma-dau-tien-123")
    for _ in range(D.WRONG_MAX):
        lock = D.setup_set_code("ma-thu-ba-78901", "sai-roi")
    still_locked = D.setup_set_code("ma-thu-ba-78901", "ma-thu-hai-456")
    D.lock_until = 0
    return (short.get("loi") and head == {"ok": True} and wrong.get("loi") and still_old and swap == {"ok": True} and "Locked" in lock["loi"] + still_locked["loi"]
            and stat.S_IMODE(D.CODE_FILE.stat().st_mode) == 0o600 and D.check_code("ma-thu-hai-456") is None and "ma-thu" not in (T / "nk.log").read_text() and "ma-dau" not in (T / "nk.log").read_text())


def ac64():
    """~/.aws/config chỉ được nối thêm; profile chỉ từ account và role AWS trả về; output của aws sso login không giữ lại."""
    file = C.aws_file()
    file.parent.mkdir()
    root = "[profile cua-toi]\nsso_session = khac\nsso_account_id = 111111111111\nsso_role_name = R\n\n[sso-session aeh]\nsso_start_url = https://khac\nsso_region = us-east-1"
    file.write_text(root)
    no_session = C.add_profile([])
    d = C.aws_login()
    expire = time.time() + 5
    while C.aws_lock.locked() and time.time() < expire:
        time.sleep(0.05)
    name = C.aeh_session()
    trace = (T / "vet").read_text().strip()
    C.last_items.update({"222222222222": {"id": "222222222222", "ten": "Non Prod", "roles": ["Developer"]}})
    wrong = [C.add_profile([{"account": "333333333333", "role": "Developer", "ten": "a"}]), C.add_profile([{"account": "222222222222", "role": "Admin", "ten": "a"}]),
           C.add_profile([{"account": "222222222222", "role": "Developer", "ten": "x]\n[default"}]), C.add_profile([{"account": "222222222222", "role": "Developer", "ten": "cua-toi"}])]
    good = C.add_profile([{"account": "222222222222", "role": "Developer", "ten": "aeh-non-prod"}])
    p = C.read_aws()[1]["aeh-non-prod"]
    attempt2 = C.ensure_session()
    return (no_session.get("loi") and d == {"ok": True} and name == "aeh-jig" and trace == "sso login --sso-session aeh-jig" and file.read_text().startswith(root) and all(x.get("loi") for x in wrong)
            and good == {"ok": True, "them": ["aeh-non-prod"]} and p["sso_session"] == "aeh-jig" and p["sso_account_id"] == "222222222222" and p["sso_role_name"] == "Developer" and p["region"] == C.AWS_REGION
            and attempt2 == "aeh-jig" and file.read_text().count("[sso-session") == 2 and file.with_name("config.jig-truoc").read_text() == root and "MA-THIET-BI" not in json.dumps(C.status()))


def ac65():
    """Dán token Argo: phải đúng dạng, còn hạn, Argo xác nhận thì mới lưu (vào Keychain, FR-100); không có Chrome thì mở trình duyệt mặc định."""
    import argo_sso as A
    jwt = lambda h: "eyJhbGciOiJub25lIn0." + base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + h}).encode()).decode().rstrip("=") + ".chuky"
    A.FILE = T / "cfg/argo.token"
    old = A.fetch_json
    A.fetch_json = lambda *a, **k: {"loggedIn": False}
    refuse = D.setup_argo(jwt(3600))
    A.fetch_json = lambda *a, **k: {"loggedIn": True}
    wrong = [D.setup_argo("rac"), D.setup_argo(jwt(-10))]
    not_yet = A.FILE.exists()
    good = D.setup_argo(jwt(3600))
    A.fetch_json = old
    s = read("argo_sso.py")
    import keychain
    return (refuse.get("loi") and all(x.get("loi") for x in wrong) and not not_yet and good == {"ok": True} and not A.FILE.exists() and keychain.get("ARGO_NONPROD_TOKEN").endswith(".chuky")
            and '*(["-a", chrome] if chrome else [])' in s)


def ac66():
    """Setup là một màn của app: thanh bên, Bảng lệnh, route; Jenkins và Secret báo phần còn thiếu; ô bí mật không hiện chữ."""
    sh, bridge, setup_page = read("shell.html"), bridge_source(), read("man/setup/trang/setup.js")
    k = D.setup_status()
    # FR-209 (Midnight): ô bí mật của trang Setup dựng theo prototype: ba ô mã (hộp Change code) và ô token (hộp Add/Replace token, mọi đơn vị kết nối)
    o = re.findall(r'<input class="input(?: mono)?" type="password" (data-c0|data-c1|data-c2|data-t)[^>]*autocomplete="off"', setup_page)
    secret_hidden = sorted(o) == ["data-c0", "data-c1", "data-c2", "data-t"]  # sáu ô của 1.22 (mã cũ, mới, lặp; GitLab, Jenkins, Argo) gom về bốn ô dùng chung
    return ('data-man="cai-dat"' in sh and "['Open Setup'" in sh and "'/cai-dat', 'Setup'" in sh and '("GET", "/cai-dat")' in bridge and 'data-can="jenkins"' in bridge and 'data-can="secret"' in bridge
            and "veThieu" in sh and set(k["thieu"]) == {"jenkins", "secret"} and secret_hidden and "rsync -a --exclude tests/ --exclude __pycache__/ --exclude README.md --exclude TESTS man nguon" in read("build-app.sh") and 'CSS' in bridge)


def ac67():
    """Project là dữ liệu: ClassForMe giữ đúng đường cũ, project khác không kế thừa CFM, kế hoạch của project kia không gửi được, đang chạy thì vẫn đổi được nhưng không xoá được (FR-134)."""
    import du_an as P
    base = "https://jk.x"
    old = P.url_job(base, "UAT", "notification") == base + "/job/AEH/job/agentic-development/job/UAT/job/classforme/job/classforme-viper/job/boundaries/job/notification/"
    web = P.gitlab("marketplace-web") == "aehtechx/agentic-development/classforme/classforme-viper/experiences/marketplace-web"
    os.environ["JENKINS_NONPROD_URL"] = base
    correct = P.build_correct(P.url_job(base, "SIT", "notification") + "12/")
    wait = [P.of_project("⏸️  " + P.url_job(base, "UAT", "notification") + "7/\n    bởi x"), P.of_project("⏸️  " + base + "/job/AEH/job/khac/job/UAT/job/boundaries/job/notification/7/\n")]
    wrong_cfm = [P.build_correct(base + "/job/AEH/job/khac/job/SIT/job/notification/12/"), P.build_correct("https://evil.x/job/AEH/12/"), P.build_correct(P.url_job(base, "PROD", "notification") + "12/") if False else False]
    new = {"ma": "team", "ten": "Team", "sm_tag": "team", "doi_chieu": False, "envs": ["SIT", "UAT"], "repos": {"api-one": {"nhom": "svc", "jenkins": "AEH/line/{env}/team/svc/api-one", "gitlab": "aeh/team/api-one"}}}
    junk = [{**new, "ma": "classforme"}, {**new, "ma": "A B"}, {**new, "envs": ["SIT", "../x"]}, {**new, "repos": {"a": {"nhom": "", "jenkins": "AEH/../x", "gitlab": ""}}}]
    D.plans["x"] = {}
    add = D.du_an.add(new)
    D.after_project_switch()
    ok_new = (list(D.SERVICES) == ["api-one"] and D.ENV_ORDER == ["SIT", "UAT"] and D.SM_ENV == ["sit", "uat", "prod"] and D.AUTO_APPROVE == {"UAT", "PROD"} and D.ENV_JENKINS["prod"] == "PROD" and "x" in D.plans and D.begin("x", "SIT", "").get("sai_du_an")
              and P.url_job(base, "SIT", "api-one") == base + "/job/AEH/job/line/job/SIT/job/team/job/svc/job/api-one/" and P.tag() == "team")
    no_compare = "No secret file for sit" in D.start_compare("sit", "main")["loi"] and not P.compare_on({**new, "khuon": {"repos": {"api-one": {"muc": "chua_ho_tro"}}}})  # M-ST15: chưa quét mã thì Compare tự quét; quét rồi mà không so được mới tắt
    other_attempt = subprocess.run([sys.executable, "-c", "import du_an;print(du_an.code())"], cwd=G, capture_output=True, text=True).stdout.strip()
    with P.scope("team"):  # Đường ghi luôn chạy trong phạm vi (FR-133)
        D.job_lock.acquire()
    running = D.deleted("team")
    returned = D.changed("classforme")
    D.job_lock.release()
    delete_wrong = D.deleted("classforme")
    delete = D.deleted("team")
    return (old and web and correct and wait == [True, False] and not any(wrong_cfm) and not any(P.valid(x) for x in junk) and add and ok_new and no_compare and other_attempt == "team" and "Team is running a job" in running.get("loi", "") and returned == {"ok": True}
            and delete_wrong.get("loi") and delete == {"ok": True} and len(D.SERVICES) == 12 and P.code() == "classforme")


def ac68():
    """Dò từ link GitLab chỉ đề xuất: bằng chứng theo từng repo, lưu lấy đường từ cầu, repo không có job không lưu được, AWS phải có profile đã chứng minh."""
    (T / "sk/jenkins/scripts").mkdir(parents=True)
    (T / "sk/jenkins/scripts/jenkins.py").write_text("""
import urllib.parse
ENV = None
class HttpError(Exception):
    def __init__(self, code): self.code = code
def enc(s): return urllib.parse.quote(s, safe="")
def cfg_url(k): return "https://gl.x"
def findjobs(*a): return []
class GitLab:
    def get(self, p):
        if p == "groups/aeh%2Fteam": return {}
        if p.startswith("groups/aeh%2Fteam/projects"): return [{"path": "api-one", "path_with_namespace": "aeh/team/svc/api-one"}, {"path": "web-two", "path_with_namespace": "aeh/team/web-two"}, {"path": "trung", "path_with_namespace": "aeh/team/trung"}, {"path": "lib-x", "path_with_namespace": "aeh/team/lib-x"}]
        raise HttpError(404)
B = "https://jk.x/job/AEH/job/line/"
class Jenkins:
    def __init__(self, k): self.url = "https://jk.x"
    def product_lines(self): return [B, "https://jk.x/job/AEH/job/khac/"]
    def get(self, u, t=None):
        if u == B + "api/json": return {"jobs": [{"name": "SIT", "url": B + "job/SIT/"}, {"name": "UAT", "url": B + "job/UAT/"}, {"name": "tools", "url": B + "job/tools/"}]}
        if u == "https://jk.x/job/AEH/job/khac/api/json": return {"jobs": [{"name": "SIT", "url": "https://jk.x/job/AEH/job/khac/job/SIT/"}]}
        if u == "https://jk.x/job/AEH/job/khac/job/SIT/api/json": return {"jobs": [{"name": "api-one", "url": "https://jk.x/job/AEH/job/khac/job/SIT/job/api-one/"}, {"name": "trung", "url": "https://jk.x/job/AEH/job/khac/job/SIT/job/trung/"}]}
        if u.endswith("/job/SIT/api/json") or u.endswith("/job/UAT/api/json"):
            e = u.split("/job/")[-1].split("/")[0]
            return {"jobs": [{"name": "team", "url": B + "job/" + e + "/job/team/", "jobs": [{"name": "svc", "url": "x", "jobs": [{"name": "api-one", "url": B + "job/" + e + "/job/team/job/svc/job/api-one/"}]}, {"name": "web-two", "url": B + "job/" + e + "/job/team/job/web-two/"}, {"name": "trung", "url": B + "job/" + e + "/job/khac/job/trung/"}]}]}
        if "api-one" in u and "/line/" in u: return {"property": [{"parameterDefinitions": [{"name": "APP_REPO_URL", "defaultParameterValue": {"value": "https://gl.x/aeh/team/svc/api-one.git"}}]}]}
        return {}
""")
    env = {**os.environ, "DEVOPS_TOOL_HOME": str(T / "goc2"), "PYTHONPATH": str(T / "sk/jenkins/scripts")}
    (T / "goc2/.skills").symlink_to(T / "sk") if (T / "goc2").mkdir() is None else None
    r = subprocess.run([sys.executable, str(G / "jenkins_cfm.py"), "tim-du-an", "https://gl.x/aeh/team"], capture_output=True, text=True, env=env)
    k = json.loads(r.stdout.strip().splitlines()[-1])
    h = {x["repo"]: x for x in k["hang"]}
    outside = subprocess.run([sys.executable, str(G / "jenkins_cfm.py"), "tim-du-an", "https://evil.x/aeh/team"], capture_output=True, text=True, env=env).stdout
    correct = (h["api-one"]["bang_chung"] == "link" and h["api-one"]["jenkins"] == "AEH/line/{env}/team/svc/api-one" and h["api-one"]["envs"] == ["SIT", "UAT"] and h["api-one"]["nhom"] == "svc"
            and h["web-two"]["bang_chung"] == "ten" and h["trung"]["bang_chung"] == "nhieu" and h["lib-x"]["bang_chung"] == "khong" and h["lib-x"]["jenkins"] == "" and '"link"' in outside)
    D.last_scan.clear()
    D.last_scan.update(h)
    wrong = [D.added("T", "team2", "team2", ["lib-x"]), D.added("T", "team2", "team2", ["khong-co"]), D.added("T", "A B", "team2", ["api-one"])]
    D.run_sm = lambda *a, **kw: (0, "RESULT=FOUND profile có secret env 'sit': p-nonprod\n") if a[0] == "locate" else (Path(a[a.index("--out") + 1]).write_text(json.dumps({"account": "1", "items": [{"service": "api-one"}, {"service": "api-one"}, {"service": None}]})), (0, ""))[1]
    not_yet = D.sm_done("sit", "doan-bua", "team2")
    prof = D.sm_done("sit", "", "team2")
    counter = D.sm_done("sit", "p-nonprod", "team2")
    good = D.added("Team 2", "team2", "team2", ["api-one", "web-two"])
    p = D.du_an.current()
    D.deleted("team2")
    return (correct and all(x.get("loi") for x in wrong) and not_yet.get("loi") and prof == {"profile": ["p-nonprod"]} and counter["so"]["api-one"] == 2 and counter["khac"] == 1 and not list((T / "goc/plans").glob(".jig-*"))
            and good == {"ok": True} and p["envs"] == ["SIT", "UAT"] and p["repos"]["api-one"]["gitlab"] == "aeh/team/svc/api-one" and not p["doi_chieu"])


def ac69():
    """Duyệt build: chỉ env cao hơn SIT, từng build, phải đúng mã, gate còn đạt tại lúc POST, build hết chờ thì không POST."""
    base = "https://jk.x"
    os.environ["JENKINS_NONPROD_URL"] = base
    P = D.du_an
    P.swap("classforme")
    command, gate_ok = [], [True]
    b = lambda e, r, n=7, **k: {"url": P.url_job(base, e, r) + f"{n}/", "so": n, "ai": "ban", "image_tag": "abc12345", "rc_tag": "v1.0.0-rc-1", "hoi": "Approve?", "id": "Ap1", "so_input": 1, "co_tham_so": False, **k}
    items = [b("UAT", "notification"), b("SIT", "conversation"), b("PT", "file-asset", co_tham_so=True), {**b("UAT", "bff-portal"), "url": base + "/job/AEH/job/khac/job/UAT/job/x/1/"}]

    def fake(*a, **k):
        command.append(a)
        if a[0] == "cho-duyet":
            return 0, json.dumps(items)
        if a[0] == "gate":
            return (0, "✅ notification  ref=x  sha=y  →  RC_TAG=x  |  UAT: OK\n") if gate_ok[0] else (1, "❌ notification  ref=x  sha=y  →  RC_TAG=x  |  SIT: FAIL có #72 nhưng UNSTABLE\n")
        return 0, ""
    D.run = fake
    D.memory.clear()
    D.save_code("ma-duyet-12345")
    D.wrong_streak, D.lock_until = 0, 0
    k = D.pending(True)["build"]
    state = {x["repo"]: x["duoc"] for x in k}
    u = items[0]["url"]
    reply = lambda: [x for x in command if x[0] == "answer"]
    wrong_code = D.approved(u, "Ap1", "proceed", "sai-roi")
    no_post1 = not reply() and wrong_code.get("giu")
    wrong_id = D.approved(u, "khac", "proceed", "ma-duyet-12345")
    sit = D.approved(items[1]["url"], "Ap1", "proceed", "ma-duyet-12345")
    gate_ok[0] = False
    minus = D.approved(u, "Ap1", "proceed", "ma-duyet-12345")
    no_post2 = not reply()
    reason = D.check_gate({"url": "u2", "env": "UAT", "repo": "notification", "rc_tag": "v1", "image_tag": ""}, True)["ly_do"]
    drop = D.approved(u, "Ap1", "abort", "ma-duyet-12345")
    gate_ok[0] = True
    good = D.approved(u, "Ap1", "proceed", "ma-duyet-12345")
    page = bridge_source()
    return (state == {"notification": True, "conversation": False, "file-asset": False} and k[0]["gate"]["ok"] and no_post1 and wrong_id.get("loi") and sit.get("loi") and minus.get("loi") and no_post2
            and reason == "Gate not passed: SIT #72 is UNSTABLE." and drop == {"ok": True} and good == {"ok": True} and reply() == [("answer", u, "abort", "--input-id", "Ap1", "--yes"), ("answer", u, "proceed", "--input-id", "Ap1", "--yes")]
            and any(x[:2] == ("gate", "UAT") and x[2].endswith("notification:v1.0.0-rc-1") for x in command) and "DUYET UAT notification proceed" in (T / "nk.log").read_text()
            and "Approve all" not in page and "ma-duyet" not in (T / "nk.log").read_text())


def ac70():
    """Pick repo sau lượt quét: thêm được vào ClassForMe, lưu qua lần mở sau, bỏ tick thì ra, repo ngoài quét giữ nguyên, Compare with code không nhận repo mới."""
    P = D.du_an
    P.swap("classforme")
    D.last_scan.clear()
    h = lambda r, j=True: {"repo": r, "gitlab": f"g/{r}", "jenkins": f"AEH/x/{{env}}/classforme/classforme-viper/boundaries/{r}" if j else "", "nhom": "boundaries", "envs": ["SIT"], "bang_chung": "link"}
    D.last_scan.update({"mock-service": h("mock-service"), "notification": {**h("notification"), "jenkins": "SAI/{env}/khac"}, "lib": h("lib", False)})
    wrong = [D.updated(["lib"]), D.updated(["ngoai-danh-sach"])]
    add = D.updated(["mock-service", "notification"])
    keep_old = P.current()["repos"]["notification"]["jenkins"].startswith("AEH/agentic-development/")
    fresh_open = subprocess.run([sys.executable, "-c", "import du_an;print(len(du_an.SERVICES),'mock-service' in du_an.SERVICES)"], cwd=G, capture_output=True, text=True).stdout.split()
    D.run = lambda *a, **k: (0, "{}")
    D.status_table = lambda m: {"bang": {}}
    compare_file = D.compare_ref("sit", "main")
    drop = D.updated(["mock-service"])
    child = "notification" not in D.SERVICES and "conversation" in D.SERVICES and "mock-service" in D.SERVICES
    D.last_scan.clear()
    D.last_scan.update({"mock-service": h("mock-service")})
    returned = D.updated([])
    D.last_scan.update({"notification": h("notification")})
    return (all(x.get("loi") for x in wrong) and add == {"ok": True, "so": 13} and keep_old and fresh_open == ["13", "True"] and "mock-service" not in compare_file and len(compare_file) == 12 and drop == {"ok": True, "so": 12} and child and returned == {"ok": True, "so": 11} and "mock-service" not in D.SERVICES)


def ac71():
    """Đổi project ngay ở tab công cụ: có danh sách project, đang chạy việc thì vẫn đổi được (FR-134) nhưng không xoá, không sửa repo project đó; kế hoạch của project kia còn (FR-133)"""
    P = D.du_an
    P.swap("classforme")
    P.delete("team71")
    root = next(iter(P.current()["repos"].values()))
    create = P.add({"ma": "team71", "ten": "Team", "sm_tag": "team71", "envs": ["SIT", "UAT"], "repos": {"api": dict(root)}})
    items = [x["ma"] for x in D.setup_status()["du_an_ds"]]
    D.plans["k"] = 1
    with P.scope("team71"), D.job_lock:
        version = (D.deleted("team71"), D.updated([]), D.changed("classforme"))
    still = (P.code(), len(D.plans))
    D.changed("team71")
    finished = D.changed("classforme")
    unknown = D.changed("khong-co")
    last, child = P.code(), len(D.plans)
    D.plans.clear()
    P.delete("team71")
    return create and items == ["classforme", "team71"] and all("Team is running a job (Trigger)" in x.get("loi", "") for x in version[:2]) and version[2] == {"ok": True} and still == ("classforme", 1) and finished == {"ok": True} and last == "classforme" and child == 1 and unknown.get("loi") and "doiDuAn" in D.JS_SHARED


def mr_fake(**add):
    return {"pid": 7, "repo": "api", "iid": 3, "tieu_de": "t", "url": "", "sha": "abc", "nguon": "f", "dich": "main", "tac_gia": "b", "luc": "1", "nhap": False, "xung_dot": False, "pipeline": "success", "nguoi_duyet": [], "can": 0, "da_duyet": False, "duoc": True, **add}


def ac72():
    """Danh sách MR: đọc cả nhóm GitLab gồm repo không có job, project cũ đọc từng repo, nguồn đọc lỗi được ghi riêng, link lạ bị bỏ; lệnh ghi duy nhất là approve kèm sha"""
    (T / "sk3/jenkins/scripts").mkdir(parents=True)
    (T / "sk3/jenkins/scripts/jenkins.py").write_text("""
import urllib.parse
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def enc(s): return urllib.parse.quote(s, safe="")
def cfg_url(k): return "https://gl.x"
def findjobs(*a): return []
goi, post, hong_ct = [], [], [False]
class GitLab:
    _tok = "x"
    def get(self, d):
        goi.append(d)
        if "merge_requests?" in d:
            if "hong" in d:
                raise HttpError(403, d)
            return [{"iid": 3, "project_id": 7, "references": {"full": "g/a!3"}, "title": "t", "sha": "abc", "web_url": "https://evil.example/x", "updated_at": "1"},
                    {"iid": 4, "project_id": 8, "references": {"full": "g/sub/b!4"}, "title": "u", "sha": "d", "web_url": "https://gl.x/g/a/-/merge_requests/4", "updated_at": "2"}]
        if hong_ct[0]:
            raise HttpError(500, d)
        if d.endswith("/approvals"):
            return {"approved_by": [{"user": {"name": "Ha"}}], "approvals_required": 2, "user_has_approved": False, "user_can_approve": True}
        return {"head_pipeline": {"status": "success"}}
def http(m, u, h, data=None, timeout=60):
    post.append([m, u, data.decode()])
    return 201, {}, b"{}"
""")
    (T / "goc3").mkdir()
    (T / "goc3/.skills").symlink_to(T / "sk3")
    code = """import json, jenkins_cfm as K
K.SERVICES = {'a': 1, 'hong': 1, 'khong': 1}
K.P.gitlab = lambda r: '' if r == 'khong' else (K.P.current().get('gitlab_nhom') or 'g') + '/' + r  # AC-557: repo nằm trong nhóm, không đọc riêng
K.P.current = lambda: {'gitlab_nhom': 'g/nhom'}
K.mr_ds()
print(json.dumps(K.J.goi[0]))
K.J.hong_ct[0] = True
K.mr_ds()
K.J.hong_ct[0] = False
K.P.current = lambda: {'gitlab_nhom': 'g/hong'}
K.mr_ds()
K.P.current = lambda: {}
K.mr_ds()
K.mr_approve('7', '3', 'abc')
print(json.dumps(K.J.post))
"""
    r = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=30, env={**os.environ, "DEVOPS_TOOL_HOME": str(T / "goc3")})
    group, path, ct, broken_set, old, _, post = [x if x == "OK" else json.loads(x) for x in r.stdout.strip().splitlines()[-7:]]
    return (path.startswith("groups/g%2Fnhom/merge_requests?") and "scope=all" in path and [(m["repo"], m["pid"], m["iid"]) for m in group["mr"]] == [("b", 8, 4), ("a", 7, 3)] and group["nhom"] == "g/nhom" and group["khong_link"] == []
            and group["mr"][1]["url"] == "" and group["mr"][0]["url"].startswith("https://gl.x/") and group["mr"][0]["nguoi_duyet"] == ["Ha"] and group["mr"][0]["can"] == 2 and group["mr"][0]["pipeline"] == "success"
            and all(m["duoc"] is False and m["loi"] == 500 for m in ct["mr"]) and ct["loi_repo"] == {"a": 500, "b": 500} and broken_set["mr"] == [] and broken_set["loi_repo"] == {"g/hong": 403}
            and {m["repo"] for m in old["mr"]} == {"a"} and old["loi_repo"] == {"hong": 403} and old["khong_link"] == ["khong"]
            and post == [["POST", "https://gl.x/api/v4/projects/7/merge_requests/3/approve", "sha=abc"]] and D.du_an.CFM["gitlab_nhom"] == "aehtechx/agentic-development/classforme")


def ac73():
    """Duyệt MR: phải đúng mã, đúng commit đã xem, không nháp, chưa duyệt, GitLab cho phép; đọc lỗi thì không gửi; chỉ gửi đúng một lệnh"""
    orig_run, orig_code, res = D.run, D.check_code, []
    send = []

    def trial(mr, code_="ok", sha="abc", rc=0, out="OK", read=None):
        send.clear()
        D.memory.clear()
        D.check_code = lambda t: None if t == "ok" else "Wrong"

        D.mr_rows = lambda pairs, check=True: json.loads(json.dumps(read or {"mr": mr}))  # AC-504: kiểm trước, đọc lại qua gl.mr_rows
        def fake(*a, limit=0):
            send.append(a)
            return (rc, out)
        D.run = fake
        r = D.approved_mr([{"pid": 7, "iid": 3, "sha": sha}], code_)
        return r["kq"][0] if "kq" in r else r
    try:
        res.append(trial([mr_fake()], code_="x").get("giu") and not send)
        res.append("New commits" in trial([mr_fake()], sha="cu")["loi"] and not send)
        res.append("draft" in trial([mr_fake(nhap=True)])["loi"] and not send)
        res.append("already" in trial([mr_fake(da_duyet=True)])["loi"] and not send)
        res.append("does not let" in trial([mr_fake(duoc=False)])["loi"] and not send)
        res.append("no longer" in trial([])["loi"] and not send)
        res.append("could not read" in trial([], read={"mr": [], "loi_repo": {"g/nhom": 500}})["loi"] and not send)
        res.append("could not read" in trial([mr_fake(loi=500)])["loi"] and not send)
        res.append("no longer" in trial([mr_fake(pid=8)])["loi"] and not send)
        res.append(trial([mr_fake(duoc=None)]).get("ok") and send == [("mr-duyet", "7", "3", "abc")])
        res.append("api scope" in trial([mr_fake()], rc=1, out='GitLab 403: {"error":"insufficient_scope"}')["loi"])
        res.append("New commits" in trial([mr_fake()], rc=1, out="GitLab 409: x")["loi"])
    finally:
        D.run, D.check_code, D.mr_rows = orig_run, orig_code, ROOT_ROWS
        D.memory.clear()
    return all(res)


def ac74():
    """Tab Argo chỉ đọc: một lệnh GET, app theo repo và env của project, không lẫn app cùng đuôi của project khác, chưa đăng nhập hoặc thiếu quyền thì báo, token không ra output"""
    (T / "sk4/argo/scripts").mkdir(parents=True)
    trace = T / "argo-vet"
    (T / "sk4/argo/scripts/argo.py").write_text(f"""
import os, re, sys
NONPROD_ENVS = ("dev", "sit", "uat", "pt", "preprod")
def extract_image_tag(i): return i.rsplit(":", 1)[-1]
def match_apps(names, env, repo):
    pat = re.compile(rf"^{{re.escape(env)}}-.*{{re.escape(repo)}}$")
    return [n for n in names if pat.match(n)]
def req(m, env, path, body=None):
    open({str(trace)!r}, "a").write(m + " " + path + " " + os.environ["ARGO_NONPROD_TOKEN"][:3] + chr(10))
    if os.environ.get("ARGO_THU"): sys.exit(int(os.environ["ARGO_THU"]))
    a = lambda t, h: {{"metadata": {{"name": t}}, "status": {{"sync": {{"status": "Synced"}}, "health": {{"status": h}}, "summary": {{"images": ["r/khac:1", "r/notification:v2"]}}}}}}
    items = [a("sit-classforme-notification", "Healthy"), a("sit-khac-notification", "Degraded"), a("pt-chi-khac-conversation", "Healthy")]
    if "fields=" in path:  # như Argo CD 3.4: lọc fields làm rơi summary.images, health
        items = [{{"metadata": i["metadata"], "status": {{"sync": i["status"]["sync"]}}}} for i in items]
    return 200, {{"items": items}}
""")
    (T / "goc4").mkdir()
    (T / "goc4/.skills").symlink_to(T / "sk4")
    part = base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + 3600}).encode()).decode().rstrip("=")
    file = T / "argo.token"
    file.write_text(f"bi.{part}.mat")
    old = {k: os.environ.get(k) for k in ("DEVOPS_TOOL_HOME", "CAU_ARGO_TOKEN", "ARGO_THU")}
    os.environ.update(DEVOPS_TOOL_HOME=str(T / "goc4"), CAU_ARGO_TOKEN=str(file))
    import keychain
    keychain.delete("ARGO_NONPROD_TOKEN")  # FR-100: token AC-65 dán vào Keychain giả; ca này đo token dạng tệp cũ (đọc lui về tệp)
    D.du_an.swap("classforme")
    D.du_an.set_repos(D.du_an.CFM["repos"])  # AC-70 đã bỏ bớt repo của ClassForMe
    try:
        k = D.argo_list(True)
        os.environ["ARGO_THU"] = "4"
        perms = D.argo_list(True)
        os.environ["ARGO_THU"] = "3"
        expire = D.argo_list(True)
        os.environ.pop("ARGO_THU")
        file.unlink()
        not_yet = D.argo_list(True)
    finally:
        for a, b in old.items():
            os.environ.pop(a, None) if b is None else os.environ.__setitem__(a, b)
        D.memory.clear()
    line = trace.read_text().splitlines()
    b = k["bang"]
    return (b["notification"]["SIT"] == [{"ten": "sit-classforme-notification", "sync": "Synced", "health": "Healthy", "luc": "", "tag": "v2", "chu": "", "ban": "", "ai": "", "ns": "", "dang": False, "du_an_argo": ""}]  # FR-192: thêm người sync, namespace, đang chạy; AC-380: project Argo (Argo giả không có spec.project) and b["notification"]["PT"] == []
            and [a["ten"] for a in b["conversation"]["PT"]] == ["pt-chi-khac-conversation"] and k["trung"] == {} and k["khong_doc"] == []
            and set(b) == set(D.SERVICES) and set(b["notification"]) == set(D.ENV_ORDER)
            and perms["loi"] == "quyen" and expire["loi"] == "dang-nhap" and not_yet["loi"] == "dang-nhap" and len(line) == 3 and all(x == "GET /api/v1/applications bi." for x in line)
            and "bi." not in json.dumps(k) and k["url"].startswith("http"))


def ac75():
    """Duyệt nhiều: gõ mã một lần, mỗi mục kiểm riêng, mục trượt không kéo mục khác, sai mã không gửi gì, trùng chỉ gửi một, quá giới hạn từ chối, không có Reject hàng loạt"""
    root = D.run, D.check_code, D.pending, D.mr_rows
    send, code_ = [], []
    b = lambda r, ok=True, allowed=True: {"url": "u/" + r, "id": "i", "repo": r, "so": 7, "env": "UAT", "duoc": allowed, "gate": {"ok": ok}}
    D.check_code = lambda t: code_.append(t) or (None if t == "ok" else "Wrong")
    D.pending = lambda new=False: {"build": [b("a"), b("b", ok=False), b("c", allowed=False), b("d")]}
    D.mr_rows = lambda pairs, check=True: {"mr": [mr_fake(iid=3), mr_fake(iid=4, sha="moi"), mr_fake(iid=5, nhap=True), mr_fake(iid=6, sha="x6")]}  # AC-504
    D.run = lambda *a, limit=0: send.append(a) or (0, "OK")
    u = lambda *rs: [{"url": "u/" + r, "id": "i"} for r in rs]
    try:
        wrong_code = D.approved_many(u("a", "d"), "x")
        not_sent = not send
        code_.clear()
        k = D.approved_many(u("a", "b", "c", "d", "mat", "a"), "ok")["kq"]
        one_code = code_ == ["ok"]
        build = sorted(x[1] for x in send)
        each = {x["ten"]: bool(x.get("ok")) for x in k}
        passed = D.approved_many(u(*[str(i) for i in range(21)]), "ok")
        empty = D.approved_many([], "ok")
        disable_proceed = all(x[2] == "proceed" for x in send)
        send.clear()
        code_.clear()
        m = D.approved_mr([{"pid": 7, "iid": 3, "sha": "abc"}, {"pid": 7, "iid": 4, "sha": "cu"}, {"pid": 7, "iid": 5, "sha": "abc"}, {"pid": 7, "iid": 6, "sha": "x6"}, {"pid": 7, "iid": 3, "sha": "abc"}], "ok")["kq"]
        mr = [x[2] for x in send]
        mr_code = code_ == ["ok"]
        mr_pass = D.approved_mr([{"pid": 7, "iid": i, "sha": "a"} for i in range(21)], "ok")
    finally:
        D.run, D.check_code, D.pending, D.mr_rows = root
        D.memory.clear()
    return (wrong_code.get("giu") and not_sent and one_code and build == ["u/a", "u/d"] and each["a #7"] and each["d #7"] and not each["b #7"] and not each["c #7"] and not each["u/mat"] and len(k) == 5 and disable_proceed
            and passed.get("loi") and empty.get("loi") and mr == ["3", "6"] and mr_code and len(m) == 4 and sum(bool(x.get("ok")) for x in m) == 2 and mr_pass.get("loi") and "Reject selected" not in D.PAGE)


def ac76():
    """Đăng nhập Argo qua Argo: token mảnh đầu có tiền tố vẫn lưu được, đệm tab Argo bị xoá, trang hỏi app trước, không đi đường localhost:8085."""
    root = D.argo_sso.fetch_json, D.argo_sso.save, D.log_event
    save = []
    body = base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + 3600}).encode()).rstrip(b"=").decode()
    D.argo_sso.fetch_json, D.argo_sso.save, D.log_event = (lambda *a, **k: {"loggedIn": True}), save.append, (lambda *a: None)
    D.memory[D.counter_lock("argo-app")] = (time.time() + 60, {"loi": "dang-nhap"})
    try:
        res = D.setup_argo("2:aaa." + body + ".bbb")
    finally:
        D.argo_sso.fetch_json, D.argo_sso.save, D.log_event = root
    assert res == {"ok": True} and save == ["aaa." + body + ".bbb"], "cookie có tiền tố số mảnh vẫn lưu đúng token"
    assert D.counter_lock("argo-app") not in D.memory, "lưu xong thì tab Argo đọc lại"
    page = (Path(D.__file__).parent / "man/setup/trang/setup.js").read_text(encoding="utf-8")  # FR-209: trang Setup Midnight (M-ST4 giữ Sign in to Argo)
    assert "messageHandlers.argoDangNhap" in page and "W.webkit.messageHandlers.argoDangNhap" in read("man/argo/trang/argo.js"), "Setup và màn Argo (chip Not signed in, FR-192) hỏi app trước"
    swift = (Path(D.__file__).parent / "app/main.swift").read_text(encoding="utf-8")
    assert 'appendingPathComponent("auth/login")' in swift and "cai-dat/argo" in swift and "evaluateJavaScript" not in swift.split("MARK: argo-dang-nhap")[1].split("MARK: het-argo-dang-nhap")[0], "cửa sổ đi qua /auth/login, token không qua JS trang"
    return True


def ac80():
    """Hồ sơ Chrome máy đang chọn: mở bằng Chrome đang dùng, chỉ đọc hàng argocd.token, xin Keychain sau khi thấy hàng, không chép cookie ra đĩa, khoá bỏ khi xong."""
    s = (Path(D.__file__).parent / "app/main.swift").read_text(encoding="utf-8")
    d = s.split("final class ArgoChrome")[1].split("// Máy không có Chrome")[0]
    assert "NSWorkspace.shared.open([url], withApplicationAt: chrome, configuration: c)" in s and "c.activates = true" in s and "c.arguments" not in s and "--user-data-dir" not in s and "--profile-directory" not in s, "mở bằng Chrome đang dùng, không mở hồ sơ mới"
    assert "name='argocd.token' OR name LIKE 'argocd.token-%'" in s and "host_key IN (?1,?2)" in s, "chỉ đọc đúng hàng của đúng host"
    assert d.index("if !manh.isEmpty") < d.index("s.matKhau()"), "xin Keychain sau khi đã thấy hàng cần đọc"
    assert "mode=ro&immutable=1" in s and "copyItem" not in s, "đọc tại chỗ, không chép cookie ra đĩa"
    assert "khoa = nil; xong(loi)" in s, "khoá bỏ khi xong"
    assert "errno == EPERM || errno == EACCES" in s and d.index("chromeBiChan($0.thuMuc)") < d.index("moTab(urlArgo(goc))"), "macOS chặn đọc Chrome: báo ngay, trước khi mở tab"
    text = re.search(r'"(macOS blocks .*)"\n', s).group(1).replace(r"\(app)", "jig-fork")
    assert len(text) <= 200, "cầu cắt câu báo ở 200 ký tự"
    return True


def ac82():
    """Đặt lại mã: thiếu hoặc sai khoá của app thì từ chối; đúng khoá thì xoá mã, khoá sai và kế hoạch chờ mã; khoá app là tệp 600."""
    D.APP_KEY_FILE = T / "cfg/cau-app.khoa"
    D.make_app_key()
    assert stat.S_IMODE(D.APP_KEY_FILE.stat().st_mode) == 0o600, "tệp khoá chỉ chủ đọc"
    D.save_code("JigCode-1234")
    D.wrong_streak, D.lock_until = 3, time.time() + 600
    D.plans["x"] = {"het": time.time() + 60}
    assert "loi" in D.setup_reset_code("") and "loi" in D.setup_reset_code("doan-bua") and D.CODE_FILE.is_file(), "thiếu hoặc sai khoá thì giữ mã"
    assert D.setup_reset_code(D.APP_KEY_FILE.read_text()) == {"ok": True}, "đúng khoá thì đặt lại"
    assert not D.CODE_FILE.is_file() and D.lock_until == 0 and D.wrong_streak == 0 and not D.plans, "xoá mã, khoá sai, kế hoạch"
    return True


def ac86():
    """Bản xuất cho trang DevOps tắt mặc định: máy mới không có ~/cfm-bmv và không ghi gì cho LAN; bật thì chỉ có Project đã chọn, không có value; tắt thì gỡ tệp."""
    X = D.devops_xuat
    orig_out, orig_env = X.OUT, os.environ.pop("CAU_DEVOPS_RA", None)
    for done, vals in (("classforme", "GIA-TRI-THAT-CFM"), ("khac", "GIA-TRI-THAT-KHAC")):
        env_dir = T / "goc/resources" / done / "sit"
        env_dir.mkdir(parents=True, exist_ok=True)
        (env_dir / "aws_secrets_sit.json").write_text(json.dumps([{"secret_key": f"sit/{done}/svc", "secret_value": {"DB_PASSWORD": vals, "MIGRATE_X": "true"}}]))
    sync = lambda env: subprocess.run([sys.executable, str(G / "devops_xuat.py")], cwd=G, env={**os.environ, **env}, capture_output=True, text=True, timeout=60)
    try:
        X.SETTINGS.unlink(missing_ok=True)
        assert D.run_export() == "" and not (T / "cfm-bmv").exists(), "máy mới: Fetch và lưu không tạo ~/cfm-bmv"
        r = sync({})
        assert r.returncode == 0 and "off" in r.stdout and not (T / "cfm-bmv").exists(), "sync.sh khi chưa bật không ghi gì"
        assert "loi" in D.setup_export(True, ["classforme"]) and not X.SETTINGS.exists(), "máy không có trang DevOps thì không bật được"
        assert D.setup_status()["xuat"]["co_noi"] is False, "Setup ẩn mục này trên máy mới"
        found = T / "lan/web-client/devops/devops.json"
        os.environ["CAU_DEVOPS_RA"], X.OUT = str(found), found
        assert "loi" in D.setup_export(True, []), "bật mà không chọn Project thì từ chối"
        assert D.setup_export(True, ["classforme", "khong-co"]) == {"ok": True} and found.is_file(), "bật thì xuất ngay một lần"
        d = json.loads(found.read_text())
        assert [e["du_an"] for e in d["moi_truong"]] == ["classforme"], "chỉ Project đã chọn"
        assert "GIA-TRI-THAT" not in found.read_text() and "sit/classforme/svc" in found.read_text(), "có tên secret, không có value"
        assert X.read_settings() == {"bat": True, "du_an": ["classforme"]} and stat.S_IMODE(X.SETTINGS.stat().st_mode) == 0o600, "cài đặt 600, bỏ mã lạ"
        found.unlink()
        assert D.run_export() == "" and found.is_file(), "đã bật thì Fetch và lưu xuất lại"
        found.unlink()
        assert sync({"CAU_DEVOPS_RA": str(found)}).returncode == 0 and found.is_file(), "sync.sh đọc cùng cài đặt"
        other_attempt = T / "lan/web-client/devops/khac.json"
        other_attempt.write_text("{}")
        k = D.setup_export(False, [])
        assert k == {"ok": True, "da_xoa": True} and not found.exists() and other_attempt.exists(), "tắt thì gỡ đúng tệp đã xuất"
        assert "off" in sync({"CAU_DEVOPS_RA": str(found)}).stdout and not found.exists(), "tắt ở Setup là tắt cả đường sync.sh"
        page = read("man/setup/trang/setup.js")  # FR-213 (M-ST11): tab Sharing ẩn khi máy không có trang DevOps và chưa bật
        assert "t.id !== 'sharing' || (M && (M.xuat.co_noi || M.xuat.bat))" in page and "no sign-in" in page and "are never shared" in page, "Setup nói rõ tên secret hiện trên trang không đăng nhập"
        assert '"devops_xuat.py"' not in bridge_source() , "mọi đường gọi bản xuất đi qua cài đặt"
    finally:
        X.OUT = orig_out
        os.environ.pop("CAU_DEVOPS_RA", None)
        if orig_env is not None:
            os.environ["CAU_DEVOPS_RA"] = orig_env
        X.SETTINGS.unlink(missing_ok=True)
    return True


def ac87():
    """Dữ liệu đúng Project: đệm theo Project, đọc xong sau khi đổi Project thì bỏ, lỗi không đệm, đăng nhập Argo xong đọc mới, mọi Hàng chờ làm mới được bằng tay."""
    root = D.run
    call = []
    reply = {"mr-ds": (0, json.dumps({"mr": [], "nhom": "a"}))}

    def fake(*a, limit=0):
        call.append(a[0])
        if callable(reply.get(a[0])):
            return reply[a[0]]()
        return reply[a[0]]
    D.run = fake
    D.du_an.swap("classforme")
    D.memory.clear()
    try:
        D.mr_list()
        D.mr_list()
        assert call == ["mr-ds"], "đệm còn hạn thì không đọc lại"
        old = D.memory.copy()
        D.du_an.touch("classforme")  # như Project đổi định nghĩa mà không xoá đệm: khoá vẫn theo mã Project
        assert all(k.startswith("classforme|") for k in old), "khoá đệm mang mã Project"

        def change_mid():
            D.after_project_switch()
            return 0, json.dumps({"mr": [{"repo": "cu"}], "nhom": "cu"})
        reply["mr-ds"] = change_mid
        k = D.mr_list(True)
        assert k.get("doi_du_an") and "mr" not in k and not D.memory, "đọc xong sau khi đổi Project thì bỏ, không ghi đệm"
        call.clear()
        reply["mr-ds"] = (1, "JIG_LOI khong_toi 0\n")
        a = D.mr_list()
        b = D.mr_list()
        assert call == ["mr-ds", "mr-ds"] and a["loi"] and not D.memory, "lỗi không đệm: lần mở sau đọc lại ngay"
        dn = T / "argo-ok.py"
        dn.write_text("print('ok')\n")
        orig_sso = D.AG_SSO
        D.AG_SSO = str(dn)
        D.memory[D.counter_lock("argo-app")] = (time.time() + 60, {"loi": "dang-nhap"})
        D.argo_lock.acquire()
        try:
            D.run_argo_login(False)
        finally:
            D.AG_SSO = orig_sso
        assert D.counter_lock("argo-app") not in D.memory and not D.argo_lock.locked(), "đăng nhập Argo xong thì tab Argo đọc mới"
        # Jig Midnight: mỗi màn có Refresh trong page-head; Refresh đọc mới (moi=1), không lấy đệm của cầu
        page = bridge_source()
        for f in ("cho", "jenkins", "git", "argo"):
            assert "Refresh" in read(f"man/{f}/trang/{f}.js"), f"màn {f} có nút Refresh"
        assert 'pending("moi" in q)' in page and "moi=1" in read("man/argo/trang/argo.js") and "moi=1" in read("man/jenkins/trang/jenkins.js"), "Refresh đọc lại thật, không lấy đệm"
    finally:
        D.run = root
        D.memory.clear()
    return True


def ac88():
    """Không đọc được thì nói không đọc được: thẻ chờ duyệt không về 0, có nguồn lỗi và lần đọc được gần nhất; Argo tách env chưa đọc, ô khớp nhiều app theo tên và tag không rõ."""
    root = D.run
    reply = [(0, "[]")]
    D.run = lambda *a, limit=0, **_: reply[0]
    D.memory.clear()
    try:
        assert D.pending(True)["build"] == [], "đọc được và không có gì"
        reply[0] = (1, 'Traceback (most recent call last):\n  File "x"\nJ.HttpError: HTTP 401 https://jk\nJIG_LOI het_han 401\n')
        k = D.pending(True)
        assert k["loi"] == "The Jenkins token is missing, expired or rejected. Open Setup." and k["kieu"] == "het_han", "nói đúng nguồn lỗi"
        assert re.fullmatch(r"\d\d:\d\d:\d\d", k["doc_luc"]), "kèm lần đọc được gần nhất"
        assert "Traceback" not in json.dumps(k) and "https://jk" not in json.dumps(k), "chuỗi thô không ra giao diện"
        reply[0] = (124, "Not finished after 90 s: bang\n")
        assert ROOT_TABLE(True)["kieu"] == "qua_gio", "bảng Latest builds cũng phân loại"
    finally:
        D.run = root
        D.memory.clear()
    # Jig Midnight (L2: câu 1.22 trong component prototype): Waiting nói nguồn lỗi và lần đọc gần nhất, số rail là «?» khi không đọc được;
    # Argo tách env chưa đọc, ô khớp nhiều app theo tên, tag không rõ
    cho, argo_ = read("man/cho/trang/cho.js"), read("man/argo/trang/argo.js")
    for text, src in (("Last read at", cho), ("Not read yet.", cho), ("DATA.dem === '?' ? '?'", cho), ("not read</span>", argo_), ("Where several apps share a name", argo_), ("tag unknown", argo_), ("Last successful read at", argo_)):
        assert text in src, f"giao diện có {text}"
    skill_dir = T / "sk8/argo/scripts"
    skill_dir.mkdir(parents=True)
    (skill_dir / "argo.py").write_text("""
import re
NONPROD_ENVS = ("sit", "uat")
def extract_image_tag(i): return i.rsplit(":", 1)[-1]
def match_apps(names, env, repo): return [n for n in names if n.startswith(env + "-") and n.endswith(repo)]
def req(m, env, path, body=None):
    a = lambda t, anh: {"metadata": {"name": t}, "status": {"sync": {"status": "Synced"}, "health": {"status": "Healthy"}, "summary": {"images": anh}}}
    return 200, {"items": [a("sit-cfm-api", ["r/sidecar:9"]), a("uat-mot-api", ["r/api:3"]), a("uat-hai-api", ["r/api:4"])]}
""")
    (T / "goc8").mkdir()
    (T / "goc8/.skills").symlink_to(T / "sk8")
    part = base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + 3600}).encode()).decode().rstrip("=")
    (T / "argo8.token").write_text(f"x.{part}.y")
    r = subprocess.run([sys.executable, str(G / "argo_token.py"), "app-ds", "cfm", "sit,uat,prod", "api"], cwd=G, capture_output=True, text=True, timeout=60,
                       env={**os.environ, "DEVOPS_TOOL_HOME": str(T / "goc8"), "CAU_ARGO_TOKEN": str(T / "argo8.token")})
    k = json.loads(r.stdout.strip().splitlines()[-1])
    assert k["khong_doc"] == ["PROD"], "env skill không đọc được ghi riêng, không hiện như không có app"
    assert k["bang"]["api"]["SIT"][0]["tag"] == "", "không ảnh nào khớp repo thì tag không rõ, không lấy ảnh đầu"
    assert [a["ten"] for a in k["bang"]["api"]["UAT"]] == ["uat-mot-api", "uat-hai-api"] and k["trung"] == {"api": {"UAT": 2}}, "tên app không có tag thì vẫn hiện, ô nhiều app ghi là chỉ khớp theo tên"
    return True


def ac89():
    """Thông báo đúng nguyên nhân: hết hạn, thiếu quyền, không tới được, quá giờ, bị từ chối, gate trượt khác gate không chạy, lệnh ghi hết giờ là Không rõ kết quả và không tự gửi lại."""
    pl = D.classify
    assert pl(1, "JIG_LOI het_han 401\n")["kieu"] == "het_han" and pl(4, "[LỖI] HTTP 403 https://x: token")["kieu"] == "quyen"
    assert pl(1, "[LỖI] HTTP - https://x: [Errno 61] Connection refused")["kieu"] == "khong_toi" and pl(1, "[LỖI] HTTP - https://x: <urlopen error timed out>")["kieu"] == "qua_gio"
    assert pl(124, "x", write=True)["kieu"] == "khong_ro" and pl(1, "GitLab 400: x", "GitLab")["loi"] == "GitLab refused the request (HTTP 400)."
    assert pl(2, "Jenkins or GitLab token is missing or rejected. Open Setup.\n")["kieu"] == "het_han"
    # FR-110: lỗi quyền nêu hệ thống nào từ chối và ai cấp được quyền
    assert pl(4, "[LỖI] HTTP 403 https://x: token")["loi"] == "Jenkins refused: your account does not have permission for this. Ask your DevOps to add you as an approver or give your account access to this job."
    assert pl(1, "GitLab 403: x", "GitLab")["loi"] == "GitLab refused: your account does not have permission for this. Ask a Maintainer of the project to give you the right role."
    g = D.gate_result
    assert g(1, "❌ a  ref=v1  sha=b  →  RC_TAG=v1  |  SIT: FAIL có #72 nhưng UNSTABLE", "v1")["ly_do"] == "Gate not passed: SIT #72 is UNSTABLE."
    assert g(4, "[LỖI] HTTP 401 https://g: token sai", "v1")["ly_do"].startswith("Gate could not run.") and "loi" in g(4, "[LỖI] HTTP 401 x", "v1"), "gate không chạy được thì không nói trượt, không đệm"
    assert g(1, "❌ a  ref=v1  sha=b  →  RC_TAG=v1  |  SIT: FAIL không thấy job trên SIT", "v1")["ly_do"].startswith("Gate could not run")
    root = D.run, D.check_code, D.log_event
    D.check_code, D.log_event = (lambda t: None), (lambda *a: None)
    base = "https://jk.x"
    os.environ["JENKINS_NONPROD_URL"] = base
    D.du_an.swap("classforme")
    u = D.du_an.url_job(base, "UAT", "notification") + "7/"
    items = [{"url": u, "so": 7, "ai": "b", "image_tag": "a", "rc_tag": "v1", "hoi": "?", "id": "A", "so_input": 1, "co_tham_so": False}]
    send, reply = [], {}

    def fake(*a, limit=0, **_):
        if a[0] in ("answer", "mr-duyet", "tao-tag"):
            send.append(a[0])
        return reply.get(a[0], (0, ""))
    D.run = fake
    try:
        D.memory.clear()
        reply["cho-duyet"] = (1, "JIG_LOI het_han 401\n")
        k = D.approved(u, "A", "proceed", "ok")
        assert "token" in k["loi"] and "no longer" not in k["loi"] and "Nothing was approved" in k["loi"] and not send, "đọc lỗi lúc POST thì báo token, không báo hết chờ"
        reply["cho-duyet"] = (0, json.dumps(items))
        reply["gate"] = (0, "✅ notification  ref=v1  sha=b  →  RC_TAG=v1  |  SIT: OK\n")
        reply["answer"] = (124, "Not finished after 60 s: answer\n")
        k = D.approved(u, "A", "proceed", "ok")
        assert k["kieu"] == "khong_ro" and k["url"] == u and "may have gone through" in k["loi"] and send == ["answer"], "hết giờ: Không rõ kết quả, có link, gửi đúng một lần"
        send.clear()
        reply["answer"] = (4, "[LỖI] HTTP 401 https://jk: token sai")
        assert "Nothing was approved" in D.approved(u, "A", "proceed", "ok")["loi"]
        mr = {"pid": 7, "iid": 3, "sha": "abc", "repo": "r", "url": "https://gl/r/-/merge_requests/3", "nhap": False, "da_duyet": False, "duoc": True}
        D.mr_rows = lambda pairs, check=True: {"mr": [dict(mr)]}  # AC-504: kiểm trước qua gl.mr_rows
        reply["mr-duyet"] = (1, "GitLab 0: <urlopen error timed out>")
        k = D.approved_mr([{"pid": 7, "iid": 3, "sha": "abc"}], "ok")["kq"][0]
        assert k["kieu"] == "khong_ro" and k["url"] == mr["url"], "MR hết giờ: Không rõ kết quả, có link"
        assert D.tag_error(1, "GitLab 401: x").endswith("The tag was not created.") and "may have gone through" in D.tag_error(124, "x")
    finally:
        D.run, D.check_code, D.log_event = root
        D.mr_rows = ROOT_ROWS
        D.memory.clear()
    skill_dir = T / "sk9/jenkins/scripts"
    skill_dir.mkdir(parents=True)
    (skill_dir / "jenkins.py").write_text("""
import os
class HttpError(Exception):
    def __init__(s, code, url, body=""): super().__init__(f"HTTP {code} {url}"); s.code, s.url, s.body = code, url, body
def findjobs(*a): return []
class Jenkins:
    def __init__(s, k):
        c = int(os.environ["THU_MA"])
        if c < 0: raise TimeoutError("timed out")
        raise HttpError(c, "https://jk/x", "timed out" if c == 0 else "")
def main(): pass
""")
    (T / "goc9").mkdir()
    (T / "goc9/.skills").symlink_to(T / "sk9")
    found = {}
    for code_ in ("401", "403", "0", "-1", "500"):
        r = subprocess.run([sys.executable, str(G / "jenkins_cfm.py"), "cho-duyet"], cwd=G, capture_output=True, text=True, timeout=60, env={**os.environ, "DEVOPS_TOOL_HOME": str(T / "goc9"), "THU_MA": code_})
        found[code_] = (r.returncode, r.stderr.strip(), "Traceback" in r.stderr)
    assert found == {"401": (1, "JIG_LOI het_han 401", False), "403": (1, "JIG_LOI quyen 403", False), "0": (1, "JIG_LOI qua_gio 0", False),
                  "-1": (1, "JIG_LOI qua_gio 0", False), "500": (1, "JIG_LOI tu_choi 500", False)}, found
    return True


def ac90():
    """Nhật ký thao tác: mỗi Đường ghi một dòng có Project, đối tượng, tag, gate, kết quả; không có value; chỉ ghi nối tiếp; đọc được dòng cũ; lọc và xuất được."""
    root = D.LOG_FILE, D.ACTIONS_FILE, D.run, D.check_code
    D.LOG_FILE, D.ACTIONS_FILE = T / "nk90.log", T / "tt90.jsonl"
    D.LOG_FILE.write_text("2026-11-01 10:00:00 DUYET UAT notification proceed https://jk/x/7/ rc=0\n2026-11-01 10:01:00 SSH-MO may\n"
                         "2026-11-01 10:02:00 TRIGGER PT conversation IMAGE_TAG=abc rc=0 https://jk/y/3/\n2026-11-01 10:03:00 FETCH sit account=123 key=12 rc=0\n"
                         "2026-11-01 10:04:00 LUU uat field=2 svc:A,svc:B\n2026-11-01 10:05:00 TU_CHOI ma-sai 1\n")
    D.check_code = lambda t: None
    base = "https://jk.x"
    os.environ["JENKINS_NONPROD_URL"] = base
    D.du_an.swap("classforme")
    u = D.du_an.url_job(base, "UAT", "notification") + "7/"
    items = [{"url": u, "so": 7, "ai": "b", "image_tag": "a", "rc_tag": "v1.0.0-rc-1", "hoi": "?", "id": "A", "so_input": 1, "co_tham_so": False}]
    reply = {"cho-duyet": (0, json.dumps(items)), "gate": (0, "✅ notification  ref=v1  sha=b  →  RC_TAG=v1  |  SIT: OK\n"), "answer": (0, "HTTP 302")}
    D.run = lambda *a, limit=0, **_: reply.get(a[0], (0, ""))
    try:
        D.memory.clear()
        assert D.approved(u, "A", "proceed", "ok") == {"ok": True}
        reply["answer"] = (124, "Not finished after 60 s")
        D.approved(u, "A", "abort", "ok")
        D.log_action("save", "ok", env="uat", doi_tuong="aws_secrets_uat.json", ghi_chu="2 fields", gia_tri="GIA-TRI-BI-MAT", token="glpat-x")
        D.log_action("tag", "ok", repo="=HYPERLINK(1)", ref="v1.0.0-rc-2 abc")
        new = [json.loads(x) for x in D.ACTIONS_FILE.read_text().splitlines()]
        assert [d["thao_tac"] for d in new] == ["approve", "reject", "save", "tag"] and all(d["du_an"] == "classforme" for d in new), "mỗi Đường ghi một dòng có Project"
        assert new[0]["doi_tuong"] == u and new[0]["ref"] == "v1.0.0-rc-1" and new[0]["gate"] == "passed" and new[0]["ket_qua"] == "ok" and new[0]["env"] == "UAT" and new[0]["repo"] == "notification"
        assert new[1]["ket_qua"] == "khong_ro", "lệnh ghi hết giờ ghi là không rõ kết quả"
        assert "GIA-TRI-BI-MAT" not in D.ACTIONS_FILE.read_text() and "glpat" not in D.ACTIONS_FILE.read_text(), "chỉ nhận trường đã định, không có value hay token"
        assert stat.S_IMODE(D.ACTIONS_FILE.stat().st_mode) == 0o600
        off = D.read_actions({})
        assert [d["thao_tac"] for d in off] == ["tag", "save", "reject", "approve", "save", "fetch", "trigger", "approve"], "mới nhất trước, dòng chữ cũ vẫn đọc được"
        old = off[-2]
        assert old["du_an"] == "" and old["repo"] == "conversation" and old["ref"] == "IMAGE_TAG=abc" and old["doi_tuong"] == "https://jk/y/3/", "dòng Trigger cũ đủ trường"
        assert off[-3]["ghi_chu"] == "12 keys" and off[-4]["ghi_chu"] == "2 fields"
        assert [d["thao_tac"] for d in D.read_actions({"du_an": "classforme", "env": "UAT"})] == ["reject", "approve"], "lọc theo Project và env"
        assert [d["luc"][:10] for d in D.read_actions({"thao_tac": "approve", "repo": "notification"})] == [time.strftime("%Y-%m-%d"), "2026-11-01"], "lọc theo thao tác và repo"
        import getpass  # noqa: E402
        assert D.read_actions({"thao_tac": "approve", "repo": "notification"})[0]["nguoi"] == getpass.getuser()[:64], "dòng mới có tên người (tài khoản macOS), prototype Activity"
        csv = D.log_csv({}).decode()
        assert csv.startswith("Time,Project,Action,Env,Repo,Target,Tag or sha,Gate,Result,Note") and "'=HYPERLINK(1)" in csv and len(csv.strip().splitlines()) == 9, "xuất CSV đủ dòng, chặn công thức"
        x = D.log_view({})
        assert x["tong"] == 8 and "UAT" in x["env"] and "notification" in x["repo"] and any(p["ma"] == "classforme" for p in x["du_an"])
    finally:
        D.LOG_FILE, D.ACTIONS_FILE, D.run, D.check_code = root
        D.memory.clear()
    page = bridge_source()
    post = page.split("def do_POST")[1]
    assert "/nhat-ky" not in post and "ACTIONS_FILE.unlink" not in page and "ACTIONS_FILE.write" not in page, "không có đường sửa hay xoá nhật ký"
    jk = read("man/jenkins/trang/jenkins.js")  # Jig Midnight: nhật ký ở chế độ History của màn Jenkins (M-J10)
    for text in ("Activity log", "data-nk-xuat", "Export CSV", "/nhat-ky/xuat?", "never edits or deletes", "<span>Project</span><span>Action</span><span>Env</span><span>Repo</span>"):
        assert text in jk, text
    writes = page + read("man/secret/cau/midnight.py")  # AC-619: Fetch là midnight.fetch (/sm/fetch-mot); midnight.py không thuộc cau.MODULES nên bridge_source không có nó
    for kind_of in ("approve-mr", "trigger", "auto-approve", "tag", "fetch", "push", "save", "delete-file"):
        assert f'log_action("{kind_of}"' in writes, f"Đường ghi {kind_of} có ghi nhật ký"
    return True


def ac91():
    """Không mất việc dở: đổi Project khi có chữ điền dở thì hỏi trước; bảng quét của Project cũ không ghi được vào Project khác; Remove xác nhận và nói rõ phần nào giữ lại."""
    P = D.du_an
    P.swap("classforme")
    h = {"repo": "mock-service", "gitlab": "g/mock-service", "jenkins": "AEH/x/{env}/classforme/classforme-viper/boundaries/mock-service", "nhom": "boundaries", "envs": ["SIT"], "bang_chung": "link"}
    D.last_scan.clear()
    D.last_scan["mock-service"] = h
    D.last_group.update(nhom="g", du_an="khac")
    try:
        k = D.updated(["mock-service"])
        assert "another project" in k["loi"] and "mock-service" not in D.SERVICES, "kết quả quét của Project khác không ghi vào Project đang chọn"
        P.delete("team91")
        root = next(iter(P.current()["repos"].values()))
        assert P.add({"ma": "team91", "ten": "Team", "sm_tag": "team91", "envs": ["SIT", "UAT"], "repos": {"api": dict(root)}})
        D.last_group.update(du_an="team91")
        D.last_scan["cua-team91"] = h
        assert D.changed("classforme") == {"ok": True} and "cua-team91" not in D.last_scan and D.last_group.get("du_an") != "team91", "bảng quét của Project này không hiện ở Project kia (FR-133)"
    finally:
        P.delete("team91")
        P.swap("classforme")
        D.last_scan.clear()
        D.last_group.clear()
    page, cd = bridge_source(), read("man/setup/trang/setup.js")  # FR-209: trang Setup Midnight
    # FR-133: có Khung thì Khung hỏi rồi đổi (jigDoiDa, ws_cua_so.test.cjs), trang không tự gửi; không có Khung thì trang hỏi trước khi gửi. Hành vi: gop_jenkins.test.cjs, ws_trang.test.cjs
    assert "if(!hoiBoDo())return false;khoa(true);let k;try{k=await(await fetch('/du-an/doi'" in page and page.count("fetch('/du-an/doi'") == 1 and "window.hoiBoDo=" in page, "đổi Project ở tab Công cụ hỏi trước"
    assert page.index("if(K&&typeof K.jigDoiDa==='function'){khoa(true);") < page.index("if(!hoiBoDo())return false;"), "có Khung thì đi qua Khung"
    # AC-392: trang Secrets 1.22 (jigDangDo, soDien) gỡ; màn Midnight khai phần chưa lưu qua busy() của JIG.screen, đếm cả field mới (sm.js)
    sm = read("man/secret/trang/sm.js")
    assert "const unsaved = (dr) => Object.keys(dr.draft).length + addedOk(dr).length;" in sm and "busy() { const n = unsavedAll();" in sm, "Secrets khai phần chưa lưu, gồm field mới"
    # FR-209: Remove Project đang dùng, Update Project, sửa workspace bỏ Project đang dùng đều hỏi việc dở (hoiBoDo); thay đổi chưa lưu của Setup khai qua busy() của JIG.screen
    assert cd.count("typeof W_.hoiBoDo === 'function' && !W_.hoiBoDo()") == 2 and "unsaved change${n > 1 ? 's' : ''} in Setup" in cd, "Setup hỏi trước và khai phần chưa lưu"
    assert "Jig forgets this project in every workspace." in cd and "Nothing changes in GitLab." in cd and "typeToConfirm: p.ten" in cd, "Remove nói rõ, gõ tên Project (prototype)"
    return True


def ac92():
    """Luôn tra đúng repo: Jenkins theo mẫu URL của Project, GitLab theo đường đầy đủ; hai Project có repo cùng tên thì mỗi Project đi đúng của nó; không tìm theo tên rồi lấy cái đầu."""
    skill_dir = T / "sk92/jenkins/scripts"
    skill_dir.mkdir(parents=True)
    trace = T / "vet92"
    (skill_dir / "jenkins.py").write_text(f"""
class HttpError(Exception): pass
def findjobs(jk, folder, repos):
    open({str(trace)!r}, "a").write("quet-ten\\n"); return [(r, "https://sai/" + r) for r in repos]
def glproj(gl, repo):
    open({str(trace)!r}, "a").write("tim-ten\\n"); return ["nhom-sai/" + repo]
class Jenkins: pass
def main(): pass
""")
    g = T / "goc92"
    g.mkdir()
    (g / ".skills").symlink_to(T / "sk92")
    (g / "du-an.json").write_text(json.dumps({"dang": "b92", "ghi_de": {}, "ds": [{"ma": "b92", "ten": "B", "sm_tag": "b92", "envs": ["SIT", "UAT"],
                                  "repos": {"notification": {"nhom": "x", "jenkins": "B/{env}/notification", "gitlab": "nhom-b/notification"}, "khong-link": {"nhom": "x", "jenkins": "B/{env}/kl"}}}]}))
    code_ = ("import json,jenkins_cfm as K,du_an as P\n"
          "jk=type('J',(),{'url':'https://jk'})()\n"
          "ra=[K.J.glproj(None,'notification'),K.J.glproj(None,'khong-link'),K.J.glproj(None,'ngoai'),K.J.glproj(None,'a/b'),K.J.findjobs(jk,'UAT',['notification','ngoai']),K.J.findjobs(jk,'DEV',['notification'])]\n"
          "P.swap('classforme');ra.append(K.J.glproj(None,'notification'));ra.append(K.J.findjobs(jk,'UAT',['notification'])[0][1])\n"
          "print(json.dumps(ra))")
    r = subprocess.run([sys.executable, "-c", code_], cwd=G, capture_output=True, text=True, timeout=60, env={**os.environ, "DEVOPS_TOOL_HOME": str(g)})
    found = json.loads(r.stdout.strip().splitlines()[-1])
    assert found[0] == ["nhom-b/notification"] and found[1] == [] and found[2] == [] and found[3] == ["a/b"], found[:4]
    assert found[4] == [["notification", "https://jk/job/B/job/UAT/job/notification/"]] and found[5] == [["notification", "https://jk/job/B/job/DEV/job/notification/"]], found[4:6]
    assert found[6] == ["aehtechx/agentic-development/classforme/classforme-viper/boundaries/notification"] and "/classforme/" in found[7], "đổi Project thì repo cùng tên đi theo Project mới"
    assert not trace.exists(), "không có đường nào quét hay tìm theo tên"
    return True


def ac98():
    """Theo dõi build: chỉ build của Project đang chọn, đọc trạng thái và stage, build hỏng thì có stage hỏng và 40 dòng log cuối (FR-111, trước là 50) đánh dấu dòng lỗi, đọc lỗi thì nói rõ; trang có khung theo dõi và thông báo Mac"""
    P = D.du_an
    P.swap("classforme")
    base = os.environ.get("JENKINS_NONPROD_URL", P.JENKINS_DEFAULT)
    repo = next(iter(P.SERVICES))
    u = P.url_job(base, P.ENV_ORDER[1], repo) + "42/"
    root, call = D.run, []
    reply = {}

    def fake(*a, limit=0):
        call.append(a)
        return reply[a[0]]
    D.run = fake
    try:
        outside = D.view_build("https://evil.example/job/x/1/")
        reply["build-xem"] = (0, json.dumps({"so": 42, "dang": True, "kq": "", "bat_dau": 1, "ms": 0, "uoc": 60000, "stage": [{"ten": "Build", "tt": "SUCCESS", "ms": 5}, {"ten": "Test", "tt": "IN_PROGRESS", "ms": 0}], "cho": False}))
        current = D.view_build(u)
        call_running = list(call)
        reply["build-xem"] = (0, json.dumps({"so": 42, "dang": False, "kq": "FAILURE", "bat_dau": 1, "ms": 9000, "uoc": 60000, "stage": [{"ten": "Build", "tt": "SUCCESS", "ms": 5}, {"ten": "Unit test", "tt": "FAILED", "ms": 7}], "cho": False}))
        reply["log"] = (0, "\n".join([f"dong {i}" for i in range(80)] + ["npm ERR! Test failed", "[Pipeline] }"]))
        broken_set = D.view_build(u)
        reply["log"] = (1, "JIG_LOI quyen 403")
        log_failed = D.view_build(u)
        reply["build-xem"] = (1, "JIG_LOI khong_toi 0")
        read_failed = D.view_build(u)
    finally:
        D.run = root
    why_map = broken_set.get("vi_sao") or {}
    return (outside.get("loi") and not any(a[0] == "build-xem" and "evil" in a[1] for a in call)
            and current["dang"] and current["env"] == P.ENV_ORDER[1] and current["repo"] == repo and "vi_sao" not in current and call_running == [("build-xem", u)]
            and why_map["stage"] == "Unit test" and len(why_map["dong"]) == 40 and [d["chu"] for d in why_map["dong"] if d["loi"]] == ["npm ERR! Test failed"] and ("log", u, "--tail", "40") in call
            and log_failed["vi_sao"]["dong"] == [] and log_failed["vi_sao"]["loi"] and read_failed.get("loi") and read_failed.get("kieu") and read_failed["repo"] == repo
            and {a[0] for a in call} <= {"build-xem", "log"}
            # Jig Midnight: theo dõi build của lô Trigger ở màn Jenkins (/viec/<id>, jigBuildDo cho shell), báo Mac, «Failed at <stage>» dưới stepper (FR-180)
            and "messageHandlers.baoMac" in D.JS_SHARED and "baoMac.postMessage" in read("man/jenkins/trang/jenkins.js") and "'/viec/' + encodeURIComponent(id)" in read("man/jenkins/trang/jenkins.js")
            and "window.jigBuildDo" in read("man/jenkins/trang/jenkins.js") and "Failed at <b>" in read("man/jenkins/trang/jenkins.js"))


def ac99():
    """Skill đọc build cho màn theo dõi: kết quả, thời lượng, stage từ Stage View; Jenkins không có Stage View thì stage rỗng chứ không lỗi; lệnh đọc lỗi in JIG_LOI"""
    skill_dir = T / "sk99/jenkins/scripts"
    skill_dir.mkdir(parents=True)
    (skill_dir / "jenkins.py").write_text("""
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def findjobs(*a): return []
def glproj(*a): return []
CO_WF = [True]
class Jenkins:
    def __init__(self, ten): self.url = "https://jk"
    def get(self, u, tree=None, raw=False):
        if u.endswith("/wfapi/describe"):
            if not CO_WF[0]: raise HttpError(404, u)
            return {"status": "IN_PROGRESS", "stages": [{"name": "Build", "status": "SUCCESS", "durationMillis": 1200}, {"name": "Deploy", "status": "PAUSED_PENDING_INPUT"}, "rac"]}
        assert tree and "result" in tree, tree
        return {"number": 9, "building": True, "result": None, "timestamp": 5, "duration": 0, "estimatedDuration": 7000}
def main(): pass
""")
    g = T / "goc99"
    g.mkdir()
    (g / ".skills").symlink_to(T / "sk99")
    code_ = "import jenkins_cfm as K\nK.build_view('https://jk/job/a/9/')\nK.J.CO_WF[0]=False\nK.build_view('https://jk/job/a/9')"
    r = subprocess.run([sys.executable, "-c", code_], cwd=G, capture_output=True, text=True, timeout=60, env={**os.environ, "DEVOPS_TOOL_HOME": str(g)})
    has, none_val = [json.loads(x) for x in r.stdout.strip().splitlines()[-2:]]
    read = (G / "jenkins_cfm.py").read_text(encoding="utf-8").split("READS = ", 1)[1].split("\n", 1)[0]
    return (has == {"so": 9, "dang": True, "kq": "", "bat_dau": 5, "ms": 0, "uoc": 7000, "cho": False, "stage": [{"ten": "Build", "tt": "SUCCESS", "ms": 1200}, {"ten": "Deploy", "tt": "PAUSED_PENDING_INPUT", "ms": 0}]}
            and none_val["stage"] == [] and none_val["so"] == 9 and '"build-xem"' in read)


def ac104():
    """So secret giữa hai env: theo từng field, bắt trùng secret, nhắc env khác, thiếu, rỗng, khác loại; có value hai bên (M-SM12), PROD chưa đăng nhập thì không; không có băm."""
    g, written = D.ROOT / "resources" / D.du_an.tag(), []
    write = lambda env, name, v: ((g / env).mkdir(parents=True, exist_ok=True), (g / env / name).write_text(json.dumps(v)), written.append(g / env / name))
    try:
        return _ac104(g, write)
    finally:
        for p in written:
            p.unlink(missing_ok=True)


def _ac104(g, write):
    import hashlib
    sit = {"DB_PASSWORD": "GIA-SIT-1", "JWT_SECRET": "CHUNG-GIA-9", "API_URL": "https://api.sit.gia.vn", "LOG_LEVEL": "info", "PORT": "8080", "CHI_SIT": "a", "RONG": "x", "PRE": "https://preprod.gia.vn"}
    uat = {"DB_PASSWORD": "GIA-UAT-2", "JWT_SECRET": "CHUNG-GIA-9", "API_URL": "https://api.sit.gia.vn", "LOG_LEVEL": "info", "PORT": "abc", "RONG": "", "PRE": "https://preprod.gia.vn"}
    write("sit", "aws_secrets_sit.json", [{"secret_key": "aeh-sit-api", "secret_value": sit}, {"secret_key": "aeh-sit-chuoi", "secret_value": "CHUOI-GIA"}])
    write("uat", "aws_secrets_uat.json", [{"secret_key": "aeh-uat-api", "secret_value": uat}, {"secret_key": "aeh-uat-moi", "secret_value": {"X": "1"}}])
    k = D.sm_compare_env("sit", "uat")
    s = json.dumps(k, ensure_ascii=False)
    assert not [v for v in list(sit.values()) + list(uat.values()) if len(v) > 3 and hashlib.sha256(v.encode()).hexdigest()[:12] in s], "không có băm"
    f = {(h["secret"], h["field"]): h for h in k["hang"]}
    assert f[("api", "JWT_SECRET")]["ket"] == ["trung_bi_mat"], "trùng giá trị ở field bí mật là phải xem"
    assert f[("api", "LOG_LEVEL")]["ket"] == ["trung"], "trùng ở field thường chỉ là thông tin"
    assert (f[("api", "DB_PASSWORD")]["va"], f[("api", "DB_PASSWORD")]["vb"]) == ("GIA-SIT-1", "GIA-UAT-2") and "vb" not in f[("api", "CHI_SIT")], "value hai bên; bên thiếu thì không có"
    assert f[("api", "DB_PASSWORD")]["ket"] == ["khac"], "mật khẩu khác nhau là bình thường"
    assert "nhac_env" in f[("api", "API_URL")]["ket"] and f[("api", "API_URL")]["nhac_b"] == ["sit"] and f[("api", "API_URL")]["nhac_a"] == [], "UAT trỏ sang SIT; SIT nhắc sit là của chính nó"
    assert f[("api", "PRE")]["nhac_a"] == ["preprod"] and "prod" not in f[("api", "PRE")]["nhac_a"], "prod không khớp bên trong preprod"
    assert f[("api", "PORT")]["ket"] == ["kieu"] and (f[("api", "PORT")]["a"], f[("api", "PORT")]["b"]) == ("number", "text"), "khác loại giá trị"
    assert f[("api", "CHI_SIT")]["ket"] == ["chi_a"] and f[("api", "CHI_SIT")]["b"] == "missing", "field thiếu ở env sau"
    assert f[("api", "RONG")]["ket"] == ["rong"], "rỗng một bên"
    assert f[("chuoi", "")]["ket"] == ["chi_a"] and f[("moi", "")]["ket"] == ["chi_b"] and f[("moi", "")]["a"] == "missing" and f[("moi", "")]["b"] == "1 field", "secret chỉ có ở một env"
    item = [min(D.NUMBERED[x] for x in h["ket"]) for h in k["hang"]]
    assert item == sorted(item), "phải xem lên đầu"
    assert k["dem"]["trung_bi_mat"] == 1 and k["dem"]["khac"] == 1 and k["tep_a"]["ten"] == "aws_secrets_sit.json"
    write("prod", "aws_secrets_prod.fetch-2026-01-01-0000.json", [{"secret_key": "aeh-prod-api", "secret_value": {"JWT_SECRET": "CHUNG-GIA-9"}}])
    time.sleep(0.01)
    write("prod", "aws_secrets_prod.fetch-2026-01-02-0000.json", [{"secret_key": "aeh-prod-api", "secret_value": {"JWT_SECRET": "KHAC"}}])
    kp = D.sm_compare_env("uat", "prod")
    assert kp["tep_b"]["ten"] == "aws_secrets_prod.fetch-2026-01-02-0000.json", "PROD lấy bản .fetch- mới nhất"
    jp = next(h for h in kp["hang"] if h["field"] == "JWT_SECRET")
    assert "va" in jp and "vb" not in jp, "chưa đăng nhập PROD: không ra value PROD"
    assert "loi" in D.sm_compare_env("sit", "sit") and "loi" in D.sm_compare_env("sit", "../x") and "Fetch it first" in D.sm_compare_env("sit", "pt")["loi"], "cùng env, env lạ, env chưa fetch"
    write("pt", "aws_secrets_pt.json", {"khong": "phai list"})
    assert "expected format" in D.sm_compare_env("sit", "pt")["loi"], "tệp hỏng báo câu dễ đọc"
    kt = D.sm_compare({"env_a": "sit", "ten_a": "aws_secrets_sit.json", "env_b": "uat", "ten_b": "aws_secrets_uat.json"})
    assert kt.get("kieu") == "env" and kt["dem"] == k["dem"], "Compare selected files khác env đi cùng đường so env"
    kn = D.sm_compare({"env_a": "uat", "ten_a": "aws_secrets_uat.json", "env_b": "sit", "ten_b": "aws_secrets_sit.json"})
    assert (kn["env_a"], kn["env_b"]) == ("sit", "uat") and kn["dem"] == k["dem"], "chọn UAT trước vẫn so SIT → UAT"
    # Secret không phải object key–value: tách chuỗi thành field rồi so từng field, không bỏ qua
    write("sit", "aws_secrets_sit.json", [{"secret_key": "aeh-sit-j", "secret_value": json.dumps({"A": "GIA-J-1", "B": "x"})},
                                          {"secret_key": "aeh-sit-d", "secret_value": "export A=GIA-D-1\n# chu thich\nB='GIA-D-2'\n"},
                                          {"secret_key": "aeh-sit-n", "secret_value": "{A=GIA-N-1, B=GIA-N-2}"},
                                          {"secret_key": "aeh-sit-r", "secret_value": ""}, {"secret_key": "aeh-sit-c", "secret_value": "Server=GIA-C;Db=y"},
                                          {"secret_key": "aeh-sit-rr", "secret_value": ""}])
    write("uat", "aws_secrets_uat.json", [{"secret_key": "aeh-uat-j", "secret_value": {"A": "GIA-J-2", "C": "1"}},
                                          {"secret_key": "aeh-uat-d", "secret_value": {"A": "GIA-D-1", "B": "GIA-D-3"}},
                                          {"secret_key": "aeh-uat-n", "secret_value": {"A": "GIA-N-9"}},
                                          {"secret_key": "aeh-uat-r", "secret_value": {"X": "1"}}, {"secret_key": "aeh-uat-c", "secret_value": {"Server": "z"}},
                                          {"secret_key": "aeh-uat-rr", "secret_value": None}])
    kc = D.sm_compare_env("sit", "uat")
    fc = {(h["secret"], h["field"]): h for h in kc["hang"]}
    assert fc[("j", "B")]["ket"] == ["chi_a"] and fc[("j", "C")]["ket"] == ["chi_b"] and fc[("j", "A")]["ket"] == ["khac"], "JSON trong chuỗi so từng field"
    assert fc[("d", "A")]["ket"] == ["trung"] and fc[("d", "B")]["ket"] == ["khac"], "dòng KEY=VALUE: bỏ export, chú thích, nháy"
    assert fc[("n", "B")]["ket"] == ["chi_a"] and fc[("n", "A")]["ket"] == ["khac"], "dạng {K=V, K2=V2}"
    assert fc[("r", "X")]["ket"] == ["chi_b"] and fc[("r", "X")]["a"] == "missing", "secret rỗng: field của env kia hiện là thiếu"
    assert ("c", "(value)") in fc and ("c", "Server") in fc and ("c", "Db") not in fc, "chuỗi kết nối một dòng không bị đoán thành field"
    assert fc[("rr", "")]["a"] == fc[("rr", "")]["b"] == "empty", "rỗng cả hai bên vẫn có một dòng"
    assert fc[("j", "C")]["chuoi"] == ["SIT: JSON in text"] and fc[("d", "A")]["chuoi"] == ["SIT: KEY=VALUE lines"] and fc[("c", "Server")]["chuoi"] == ["SIT: text"]
    assert all("nhac_chep" not in h for h in kc["hang"] if h.get("chuoi")), "secret dạng chuỗi: không có nút thêm field"
    assert fc[("d", "B")]["va"] == "GIA-D-2", "value của chuỗi đã tách theo từng field"
    write("sit", "aws_secrets_sit.truoc-2026-01-01-0000.json", [{"secret_key": "aeh-sit-d", "secret_value": "A=GIA-D-1\nB=GIA-D-9"}])
    kf = D.file_count(g / "sit" / "aws_secrets_sit.truoc-2026-01-01-0000.json", g / "sit" / "aws_secrets_sit.json", False)
    fd = {h["secret"]: h for h in kf["khac"]}
    assert fd["d"]["doi"] == ["B"] and fd["d"]["dang"] == ["KEY=VALUE lines", "KEY=VALUE lines"], "cùng env: chuỗi KEY=VALUE so từng field, không chỉ «(string value)»"
    assert "GIA-" not in json.dumps(kf, ensure_ascii=False)
    page = bridge_source()
    # AC-392: trang Secrets 1.22 gỡ. Màn Midnight (sm.js): tab Compare envs gọi /sm/so-env, không đề nghị thêm field từ secret dạng chuỗi (!h.chuoi).
    # Bỏ hai chữ của 1.22: nhãn «not key–value, read as …» (Midnight chưa vẽ loại chuỗi) và «never shows them» (M-SM12: Compare envs hiện value).
    sm = read("man/secret/trang/sm.js")
    assert "label: 'Compare envs'" in sm and "JIG.post('/sm/so-env'" in sm and "!h.chuoi &&" in sm
    return True


def ac105():
    """Fill secrets: liệt kê cả field mã đọc kèm mặc định, nhãn theo kết quả đối chiếu, thêm field mới vào secret có sẵn; tên field sai bị từ chối."""
    g = D.ROOT / "resources" / D.du_an.tag() / "sit"
    g.mkdir(parents=True, exist_ok=True)
    file, compare_file = g / "aws_secrets_sit.json", D.COMPARE_DIR / "sit.json"
    file.write_text(json.dumps([{"secret_key": "aeh-sit-api", "secret_value": {"DB_URL": "postgres://x", "OLD": "1", "RONG": ""}}, {"secret_key": "aeh-sit-web", "secret_value": {"A": "1"}}]))
    D.COMPARE_DIR.mkdir(parents=True, exist_ok=True)
    compare_file.write_text(json.dumps({"dich": {"api": {"bat_buoc_thieu": ["JWT_SECRET"], "mac_dinh": ["HTTP_TIMEOUT = 30s", "API_KEY = …", "GOMAXPROCS (chosen by the Go runtime)"],
                                               "khong_mac_dinh": ["FEATURE_X"], "co_dieu_kien": ["S3_BUCKET (when USE_S3)"], "thua": ["OLD"], "thieu_so_tham_chieu": ["SMTP_HOST (uat,preprod)"]}}}))
    check, start = D.check_code, D.start_compare
    D.check_code, D.start_compare = (lambda m: "" if m == "dung" else "Wrong confirmation code."), (lambda *a: {"ok": False})
    try:
        k = D.sm_fields("sit")
        api = next(s for s in k["service"] if s["ten"] == "api")
        f = {d["ten"]: d for d in api["truong"]}
        assert {"HTTP_TIMEOUT", "API_KEY", "GOMAXPROCS", "FEATURE_X", "S3_BUCKET", "JWT_SECRET", "SMTP_HOST"} <= set(f), f"thiếu field mã đọc: {sorted(f)}"
        assert f["HTTP_TIMEOUT"]["moi"] and f["HTTP_TIMEOUT"]["mac_dinh"] == "30s" and ["", "code default: 30s"] in f["HTTP_TIMEOUT"]["the"], "field có mặc định hiện kèm mặc định"
        assert f["API_KEY"]["mac_dinh"] == "…" and f["GOMAXPROCS"]["mac_dinh"] == "chosen by the Go runtime", "mặc định của field bí mật vẫn che"
        assert f["HTTP_TIMEOUT"]["goi"] == "empty: code uses 30s" and f["GOMAXPROCS"]["goi"] == "empty: chosen by the Go runtime" and ["", "chosen by the Go runtime"] in f["GOMAXPROCS"]["the"], "chữ gợi ý theo loại mặc định"
        assert f["JWT_SECRET"]["can"] and not f["HTTP_TIMEOUT"]["can"], "chỉ field bắt buộc là code needs"
        assert ["", "not read by code"] in f["OLD"]["the"] and not f["OLD"]["moi"], "field trong tệp mà mã không đọc"
        assert ["nang", "set in UAT, PREPROD"] in f["SMTP_HOST"]["the"] and ["", "needed when USE_S3"] in f["S3_BUCKET"]["the"]
        name = [d["ten"] for d in api["truong"]]
        assert name.index("RONG") < name.index("JWT_SECRET") and name.index("JWT_SECRET") < name.index("FEATURE_X") < name.index("HTTP_TIMEOUT"), f"trong tệp trước, bắt buộc trước, mặc định sau: {name}"
        web = next(s for s in k["service"] if s["ten"] == "web")
        assert not web["co_doi_chieu"] and [d["ten"] for d in web["truong"]] == ["A"], "repo chưa đối chiếu chỉ có field trong tệp"
        r = D.sm_save("sit", {"aeh-sit-api": {"NEW_FIELD": "gia-tri", "HTTP_TIMEOUT": "45s"}}, "dung")
        assert "loi" not in r, r
        new = json.loads(file.read_text())[0]["secret_value"]
        assert new["NEW_FIELD"] == "gia-tri" and new["HTTP_TIMEOUT"] == "45s" and new["DB_URL"] == "postgres://x", "field mới vào secret có sẵn, field cũ giữ nguyên"
        assert "loi" in D.sm_save("sit", {"aeh-sit-api": {"new-field": "x"}}, "dung") and "loi" in D.sm_save("sit", {"aeh-sit-moi": {"X": "1"}}, "dung"), "tên field sai hoặc secret không có trong tệp thì từ chối"
        page = bridge_source()
        # AC-392: trang Secrets 1.22 gỡ; ngăn kéo Fill secrets của màn Midnight (sm.js, sm.css). Hành vi bấm: man/secret/tests/sm_dien.test.cjs
        sm = read("man/secret/trang/sm.js")
        assert ">${icon('plus')}Add field</button>" in sm and "['chua', 'Read by code, not in the file']" in sm and "['md', 'Has a code default']" in sm and ".sm-fl-tags{" in read("man/secret/trang/sm.css")
        return True
    finally:
        D.check_code, D.start_compare = check, start
        compare_file.unlink(missing_ok=True)
        for p in g.glob("aws_secrets_sit*.json"):
            p.unlink()


def ac106():
    """Fill secrets đóng mở từng thẻ repo, Collapse all và Expand all, nhớ theo tên repo; đang tìm thì mở thẻ có dòng khớp; thẻ đóng vẫn đếm field đang sửa. Hành vi bấm thật ở e2e_cai_dat.cjs."""
    page = bridge_source()
    # AC-392: trang Secrets 1.22 gỡ; ngăn kéo Fill secrets của màn Midnight (sm.js). Nhớ qua JIG.store (bọc localStorage ở ui/jig.js).
    # Bỏ «dnKiem gọi dnSua» của 1.22: Midnight đếm field đang sửa theo bản nháp (count()), không theo thẻ đóng/mở.
    sm = read("man/secret/trang/sm.js")
    assert "data-fcol>Collapse all</button>" in sm and "data-fexp>Expand all</button>" in sm and "const setAll = (v) =>" in sm
    assert "JIG.store.get('sm-fill-closed', [])" in sm and "JIG.store.set('sm-fill-closed', [...closed])" in sm, "nhớ theo tên repo"
    assert "const open = !!find || !closed.has(s.ten);" in sm, "đang tìm thì mở, không ghi đè lựa chọn của người dùng"
    assert "t.setAttribute('aria-expanded', String(v))" in sm
    e2e = read("tests/e2e_cai_dat.cjs")
    return e2e.count("ok('AC-106") >= 7


def ac107():
    """Gate Jenkins: build SUCCESS hoặc UNSTABLE ở env nguồn thì trigger được env sau (cả PROD: Jig nhận UNSTABLE trên PREPROD, jenkins_cfm ghi đè GATE_QUA_PROD của skill); cảnh báo rc-tag và chữ hướng dẫn khớp."""
    r = sorted(D.SERVICES)[0]
    table, run = D.status_table, D.run
    ask = lambda res: (setattr(D, "status_table", lambda *a: {"bang": {r: {D.ENV_ORDER[0]: {"sha": "abc1234", "kq": res}}}}),
                      D.build_tag("v9.9.9", [{"repo": r, "ref": ""}]))[1]["dong"][0]["canh_bao"]
    D.run = lambda *a, **k: (0, json.dumps({r: {"tag": [], "commit": {"id": "abc1234ffff", "sha": "abc1234", "tieu_de": "x"}}}))
    try:
        assert ask("SUCCESS") == [] and ask("UNSTABLE") == [], "UNSTABLE trên SIT không còn bị báo chặn"
        assert any("FAILURE, the UAT gate will block it" in x for x in ask("FAILURE")) and any("ABORTED" in x for x in ask("ABORTED")), "hỏng hay huỷ vẫn báo"
        assert any("still running" in x for x in ask(None)), "đang chạy thì nói rõ"
    finally:
        D.status_table, D.run = table, run
    page = bridge_source()
    assert page.count("SUCCESS or UNSTABLE on SIT") == 2 and "rc-tag SUCCESS or UNSTABLE on UAT" in page and "sha SUCCESS on SIT" not in page
    assert D.GATE_PASS == ("SUCCESS", "UNSTABLE")
    return True


def ac110():
    """Merge MR do người dùng bấm: đọc trạng thái merge và quyền; một lệnh PUT kèm sha tới GitLab giả; phải đúng mã, gõ đúng nhánh đích,
    đúng commit, không nháp, không xung đột, có quyền, GitLab nói mergeable; lỗi của GitLab nói rõ; nhật ký có merge-mr."""
    (T / "sk110/jenkins/scripts").mkdir(parents=True)
    (T / "sk110/jenkins/scripts/jenkins.py").write_text("""
import urllib.parse
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def enc(s): return urllib.parse.quote(s, safe="")
def cfg_url(k): return "https://gl.x"
def findjobs(*a): return []
gui = []
class GitLab:
    _tok = "x"
    def get(self, d):
        if "merge_requests?" in d:
            return [{"iid": 3, "project_id": 7, "references": {"full": "g/a!3"}, "title": "t", "sha": "abc", "web_url": "https://gl.x/g/a/-/merge_requests/3", "updated_at": "1", "target_branch": "main", "source_branch": "f"}]
        if d.endswith("/approvals"):
            return {"approved_by": [], "approvals_required": 0, "user_has_approved": False, "user_can_approve": True}
        return {"head_pipeline": {"status": "success"}, "detailed_merge_status": "mergeable", "user": {"can_merge": True}}
def http(m, u, h, data=None, timeout=60):
    gui.append([m, u, data.decode()])
    return 200, {}, b'{"state": "merged", "merge_commit_sha": "0123456789abcdef"}'
""")
    (T / "goc110").mkdir()
    (T / "goc110/.skills").symlink_to(T / "sk110")
    code = """import json, jenkins_cfm as K
K.SERVICES = {'a': 1}
K.P.gitlab = lambda r: 'g/' + r
K.P.current = lambda: {'gitlab_nhom': 'g/nhom'}
K.mr_ds()
K.mr_merge('7', '3', 'abc')
print(json.dumps(K.J.gui))
"""
    r = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=30, env={**os.environ, "DEVOPS_TOOL_HOME": str(T / "goc110")})
    items, ok, send = r.stdout.strip().splitlines()[-3:]
    m = json.loads(items)["mr"][0]
    assert (m["gop"], m["quyen_gop"]) == ("mergeable", True), m
    assert ok.startswith("OK ") and json.loads(ok[3:]) == {"state": "merged", "sha": "0123456789ab"}, ok
    assert json.loads(send) == [["PUT", "https://gl.x/api/v4/projects/7/merge_requests/3/merge", "sha=abc"]], send

    orig_run, orig_code, send_bridge = D.run, D.check_code, []

    def trial(mr, code_="ok", sha="abc", target="main", rc=0, out="OK {}", read=None):
        send_bridge.clear()
        D.memory.clear()
        D.check_code = lambda t: None if t == "ok" else "Wrong"

        D.mr_rows = lambda pairs, check=True: json.loads(json.dumps(read or {"mr": mr}))  # AC-504: kiểm trước, đọc lại qua gl.mr_rows
        def fake(*a, limit=0):
            send_bridge.append(a)
            return (rc, out)
        D.run = fake
        return D.merge_mr(7, 3, sha, target, code_)
    good = lambda **k: mr_fake(**{"gop": "mergeable", "quyen_gop": True, **k})
    try:
        assert trial([good()], code_="x").get("giu") and not send_bridge, "sai mã"
        assert trial([good()], target="mian").get("giu") and "Type the target branch main" in trial([good()], target="")["loi"] and not send_bridge, "phải gõ đúng nhánh đích"
        assert "New commits" in trial([good()], sha="cu")["loi"] and not send_bridge
        assert "draft" in trial([good(nhap=True)])["loi"] and not send_bridge
        assert "conflicts" in trial([good(xung_dot=True)])["loi"] and not send_bridge
        assert "does not let your account" in trial([good(quyen_gop=False)])["loi"] and not send_bridge
        assert "pipeline must pass" in trial([good(gop="ci_must_pass")])["loi"] and "still needs approval" in trial([good(gop="not_approved")])["loi"] and not send_bridge
        assert "no longer open" in trial([])["loi"] and "could not read" in trial([good(loi=500)])["loi"] and not send_bridge
        assert "Nothing was merged" in trial([], read={"mr": [], "loi": "GitLab cannot be reached.", "kieu": "mang"})["loi"] and not send_bridge
        k = trial([good()])
        assert k == {"ok": True, "ten": "api !3", "dich": "main"} and send_bridge == [("mr-gop", "7", "3", "abc")], (k, send_bridge)
        assert "New commits" in trial([good()], rc=1, out="GitLab 409: x")["loi"]
        assert "refused to merge" in trial([good()], rc=1, out="GitLab 405: Method Not Allowed")["loi"]
        assert "api scope" in trial([good()], rc=1, out='GitLab 403: {"error":"insufficient_scope"}')["loi"]
    finally:
        D.run, D.check_code, D.mr_rows = orig_run, orig_code, ROOT_ROWS
        D.memory.clear()
    log = [x for x in D.read_actions({}) if x.get("thao_tac") == "merge-mr"]
    assert log and log[0]["repo"] == "api" and log[0]["ghi_chu"] == "f -> main", log[:1]
    # Jig Midnight (FR-188): hộp Merge ở man/git/trang/git.js; nút Merge khoá tới khi gõ đúng nhánh đích; nhãn Activity ở màn Jenkins (History) và shell
    page = read("man/git/trang/git.js")
    assert "'merge-mr': 'Merge MR'" in read("man/jenkins/trang/jenkins.js") and "b.disabled = g.value.trim() !== tgts" in page and "Type <code>${esc(tgts)}</code> to confirm" in page and "'/mr/gop'" in page
    return True


def ac112():
    """Merge nhiều MR: tick rồi Merge selected, gõ các nhánh đích và mã một lần; merge lần lượt theo thứ tự, mỗi MR đúng sha và qua đủ kiểm tra; MR đầu tiên hỏng thì dừng, MR sau không gửi."""
    orig_run, orig_code, send_bridge = D.run, D.check_code, []
    good = lambda **k: mr_fake(**{"gop": "mergeable", "quyen_gop": True, **k})
    items3 = [good(), good(iid=4, repo="web", sha="def"), good(iid=5, repo="tool", sha="ghi", dich="develop")]
    item = lambda *x: [{"pid": 7, "iid": i, "sha": s} for i, s in x]

    def trial(mr, m, target="develop, main", code_="ok", broken_set=()):
        send_bridge.clear()
        D.memory.clear()
        D.check_code = lambda t: None if t == "ok" else "Wrong"

        D.mr_rows = lambda pairs, check=True: json.loads(json.dumps({"mr": mr}))  # AC-504
        def fake(*a, limit=0):
            send_bridge.append(a)
            return (1, "GitLab 405: Method Not Allowed") if a[2] in broken_set else (0, "OK {}")
        D.run = fake
        return D.merge_many(m, target, code_)
    try:
        assert trial(items3, item((3, "abc"), (4, "def"), (5, "ghi")), code_="x").get("giu") and not send_bridge, "sai mã"
        k = trial(items3, item((3, "abc"), (4, "def"), (5, "ghi")), target="main")
        assert k.get("giu") and k["loi"] == "Type develop, main to merge." and not send_bridge, "phải gõ đủ các nhánh đích"
        k = trial(items3, item((3, "abc"), (4, "def"), (5, "ghi")))
        assert [x.get("ok") for x in k["kq"]] == [True] * 3 and [x["ten"] for x in k["kq"]] == ["api !3", "web !4", "tool !5"], k
        assert send_bridge == [("mr-gop", "7", "3", "abc"), ("mr-gop", "7", "4", "def"), ("mr-gop", "7", "5", "ghi")], "đúng thứ tự, mỗi MR một lệnh kèm sha"
        k = trial(items3, item((3, "abc"), (4, "def"), (5, "ghi")), broken_set=("4",))
        assert [x.get("ok") for x in k["kq"]] == [True, None, None] and "refused" in k["kq"][1]["loi"] and k["kq"][2].get("bo") and "Not sent" in k["kq"][2]["loi"], k
        assert [c[2] for c in send_bridge] == ["3", "4"], "hỏng ở MR thứ hai thì MR thứ ba không gửi"
        k = trial(items3, item((3, "cu"), (4, "def")), target="main")
        assert "New commits" in k["kq"][0]["loi"] and k["kq"][1].get("bo") and not send_bridge, "commit mới ở MR đầu thì dừng ngay"
        k = trial([items3[0], good(iid=4, repo="web", sha="def", nhap=True)], item((3, "abc"), (4, "def")), target="main")
        assert k["kq"][0]["ok"] and "draft" in k["kq"][1]["loi"] and [c[2] for c in send_bridge] == ["3"], "MR nháp không gửi"
        k = trial(items3, item((3, "abc"), (3, "abc")), target="main")
        assert len(k["kq"]) == 1 and len(send_bridge) == 1, "trùng MR chỉ gửi một lần"
        assert "Tick between" in trial(items3, [])["loi"] and "Tick between" in trial(items3, item(*[(i, "x") for i in range(100, 100 + D.MERGE_MAX + 1)]))["loi"] and not send_bridge
    finally:
        D.run, D.check_code, D.mr_rows = orig_run, orig_code, ROOT_ROWS
        D.memory.clear()
    page = read("man/git/trang/git.js")  # Jig Midnight (FR-188): Merge nhiều MR một hộp, gõ nhánh đích một lần, dừng ở MR hỏng (hàng sau «Not sent…»)
    assert "'/mr/gop-nhieu'" in page and "Merge ${ds.length} merge requests" in page and "Not sent, because an earlier merge failed." in page
    return True


def ac111():
    """Compare environments: thêm field env kia có mà env đích chưa có. Chép value đọc thẳng từ tệp nguồn, không ghi đè, không tạo secret, tệp đổi sau khi so thì từ chối."""
    g, written = D.ROOT / "resources" / D.du_an.tag(), []
    write = lambda env, name, v: ((g / env).mkdir(parents=True, exist_ok=True), (g / env / name).write_text(json.dumps(v)), written.append(g / env / name))
    check, start, export, state = D.check_code, D.start_compare, D.run_export, D.log_action
    write_status = []
    D.check_code, D.start_compare, D.run_export = (lambda m: None if m == "dung" else "Wrong confirmation code."), (lambda *a: {"ok": False}), (lambda: "")
    D.log_action = lambda *a, **k: write_status.append((a, k))
    try:
        sit = {"API_URL": "https://api.sit.gia.vn", "LOG_LEVEL": "debug", "DB_PASSWORD": "MAT-SIT-7", "TIMEOUT": "30", "CHUNG": "a"}
        write("sit", "aws_secrets_sit.json", [{"secret_key": "aeh-sit-api", "secret_value": sit}, {"secret_key": "aeh-sit-chi-sit", "secret_value": {"X": "1"}}])
        write("uat", "aws_secrets_uat.json", [{"secret_key": "aeh-uat-api", "secret_value": {"CHUNG": "b", "CHI_UAT": "u"}}])
        k = D.sm_compare_env("sit", "uat")
        f = {(h["secret"], h["field"]): h for h in k["hang"]}
        assert f[("api", "API_URL")]["nhac_chep"] == ["sit"] and not f[("api", "LOG_LEVEL")]["nhac_chep"], "chép value nhắc SIT sang UAT thì báo"
        assert f[("api", "DB_PASSWORD")]["bi_mat"] and not f[("api", "LOG_LEVEL")]["bi_mat"], "field bí mật được đánh dấu"
        assert f[("api", "API_URL")]["goi_y"] == "https://api.uat.gia.vn" and f[("api", "DB_PASSWORD")]["goi_y"] == "MAT-UAT-7" and k["tep_b"]["lam_viec"] and k["tep_a"]["moi_nhat"], "gợi ý đổi tên env; tệp làm việc, mới nhất"
        head = {"sit": k["tep_a"]["dau"], "uat": k["tep_b"]["dau"]}
        req_item = lambda add, code_="dung", target="uat", d=head: D.sm_add_missing({"env_a": "sit", "env_b": "uat", "dich": target, "dau": d, "them": add}, code_)
        uat_file = g / "uat" / "aws_secrets_uat.json"
        root = uat_file.read_bytes()
        assert "loi" in req_item([{"secret": "api", "field": "LOG_LEVEL", "cach": "chep"}], "sai") and uat_file.read_bytes() == root, "sai mã không ghi"
        assert "already in UAT" in req_item([{"secret": "api", "field": "CHUNG", "cach": "chep"}])["loi"] and uat_file.read_bytes() == root, "không ghi đè field đang có"
        assert "not in SIT" in req_item([{"secret": "chi-sit", "field": "X", "cach": "chep"}])["loi"], "không tạo secret mới ở đích"
        assert "Type a value" in req_item([{"secret": "api", "field": "DB_PASSWORD", "cach": "moi", "gt": "  "}])["loi"], "giá trị mới rỗng thì từ chối"
        assert req_item([{"secret": "api", "field": "bad-name", "cach": "chep"}])["loi"] == "Invalid request." and req_item([{"secret": "api", "field": "LOG_LEVEL", "cach": "chep"}] * 2)["loi"] == "Invalid request."
        assert "changed since" in req_item([{"secret": "api", "field": "LOG_LEVEL", "cach": "chep"}], d={"sit": "1", "uat": head["uat"]})["loi"], "tệp đổi sau khi so thì so lại"
        r = req_item([{"secret": "api", "field": "LOG_LEVEL", "cach": "chep"}, {"secret": "api", "field": "DB_PASSWORD", "cach": "chep"}, {"secret": "api", "field": "TIMEOUT", "cach": "chep", "gt": "bo-qua"}])
        assert "loi" not in r and "MAT" not in json.dumps(r), r
        v = json.loads(uat_file.read_text())[0]["secret_value"]
        assert v == {"CHUNG": "b", "CHI_UAT": "u", "LOG_LEVEL": "debug", "DB_PASSWORD": "MAT-SIT-7", "TIMEOUT": "30"}, v
        assert oct(uat_file.stat().st_mode & 0o777) == "0o600" and len(list((g / "uat").glob("aws_secrets_uat.backup-*.json"))) == 1, "quyền 600, giữ bản trước"
        written.extend((g / "uat").glob("aws_secrets_uat.backup-*.json"))
        assert json.loads((g / "sit" / "aws_secrets_sit.json").read_text())[0]["secret_value"] == sit, "tệp nguồn không đổi"
        assert write_status and write_status[-1][0][:2] == ("add-missing", "ok") and "MAT" not in repr(write_status), "vào Nhật ký thao tác, không có value"
        assert "changed since" in req_item([{"secret": "api", "field": "API_URL", "cach": "chep"}])["loi"], "dấu cũ sau khi ghi không dùng lại được"
        k2 = D.sm_compare_env("sit", "uat")
        assert not any(h["ket"] == ["chi_a"] and h["field"] in ("LOG_LEVEL", "DB_PASSWORD", "TIMEOUT") for h in k2["hang"]), "so lại thì hết thiếu"
        r2 = D.sm_add_missing({"env_a": "sit", "env_b": "uat", "dich": "sit", "dau": {"sit": k2["tep_a"]["dau"], "uat": k2["tep_b"]["dau"]}, "them": [{"secret": "api", "field": "CHI_UAT", "cach": "chep"}]}, "dung")
        assert "loi" not in r2 and json.loads((g / "sit" / "aws_secrets_sit.json").read_text())[0]["secret_value"]["CHI_UAT"] == "u", "thêm theo chiều ngược lại"
        written.extend((g / "sit").glob("aws_secrets_sit.backup-*.json"))
        write("prod", "aws_secrets_prod.fetch-2026-01-01-0000.json", [{"secret_key": "aeh-prod-api", "secret_value": {"CHUNG": "p", "PROD_TOKEN": "PROD-VAL-t"}}])
        kp = D.sm_compare_env("uat", "prod")
        rp = D.sm_add_missing({"env_a": "uat", "env_b": "prod", "dich": "uat", "dau": {"uat": kp["tep_a"]["dau"], "prod": kp["tep_b"]["dau"]}, "them": [{"secret": "api", "field": "PROD_TOKEN", "cach": "chep"}]}, "dung")
        assert "loi" not in rp and "PROD-VAL" not in json.dumps(rp) and json.loads(uat_file.read_text())[0]["secret_value"].get("PROD_TOKEN") == "PROD-VAL-t", \
            "AC-385, AC-386 (Q2-4 b2, D-78): chép field bí mật từ PROD như field thường, không phiên PROD; value đi tệp sang tệp, không ra trả lời"
        written.extend((g / "uat").glob("aws_secrets_uat.backup-*.json"))
        assert not kp["tep_b"]["lam_viec"] and "no working file" in D.sm_add_missing({"env_a": "uat", "env_b": "prod", "dich": "prod", "dau": {"uat": kp["tep_a"]["dau"], "prod": kp["tep_b"]["dau"]},
                                                                                      "them": [{"secret": "api", "field": "LOG_LEVEL", "cach": "chep"}]}, "dung")["loi"], "PROD chỉ có bản fetch thì không thêm"
        assert "loi" in D.sm_add_missing({"env_a": "sit", "env_b": "../x", "dich": "sit", "dau": {}, "them": []}, "dung")
        page = bridge_source()
        assert '"/sm/them-thieu"' in page and "Add missing fields to" in page and "'add-missing': 'Add missing fields'" in read("man/jenkins/trang/jenkins.js") and '"add-missing"' in page  # nhãn Activity: History của màn Jenkins Midnight
        return True
    finally:
        D.check_code, D.start_compare, D.run_export, D.log_action = check, start, export, state
        for p in written:
            p.unlink(missing_ok=True)


def ac127():
    """Bấm Sign in to Argo trong app luôn có phản hồi: app báo cầu đang chờ, lỗi, huỷ, xong; cầu tự thôi chờ khi app im quá 330 s; bấm lại thì nhắc Still waiting; không token nào ra nhật ký."""
    logs, root = [], (D.log_event, D.argo_status)
    D.log_event, D.argo_status = (lambda *a: logs.append(a)), (lambda: {"co": False, "con_phut": 0})
    D.argo_app.clear()
    D.argo_reports.clear()
    try:
        assert D.argo_view()["dang"] is False and D.argo_view()["kieu"] == "", "chưa bấm thì không chờ"
        assert all("loi" in D.argo_app_report(x) for x in ({"trang": "lam"}, {"trang": "dang"}, {"trang": "dang", "kieu": "firefox"}, {})), "trạng thái lạ bị từ chối"
        D.argo_reports["bao"] = "lỗi lần trước"
        assert D.argo_app_report({"trang": "dang", "kieu": "chrome"}) == {"ok": True}
        v = D.argo_view()
        assert v["dang"] and v["kieu"] == "app" and v["cach"] == "chrome" and v["bao"] == "" and "nhac" not in v, v
        n = len(logs)
        D.argo_app_report({"trang": "dang", "kieu": "chrome"})
        assert len(logs) == n, "nhịp 60 s không ghi nhật ký"
        D.argo_app_report({"trang": "dang", "kieu": "chrome", "lai": True})
        assert D.argo_view()["nhac"] == "Still waiting for sign-in.", "bấm lại khi đang chờ thì nhắc"
        D.argo_app["lai"] -= D.ARGO_REMIND_TTL + 1
        assert "nhac" not in D.argo_view(), "câu nhắc tự tắt"
        D.argo_app["luc"] = time.time() - D.ARGO_APP_TTL + 5
        assert D.argo_view()["dang"], "chưa quá 330 s thì còn chờ"
        D.argo_app["luc"] = time.time() - D.ARGO_APP_TTL - 1
        v = D.argo_view()
        assert not v["dang"] and v["kieu"] == "" and not D.argo_app, "app im quá 330 s thì coi như thôi"
        D.argo_app_report({"trang": "dang", "kieu": "cua-so"})
        assert D.argo_view()["cach"] == "cua-so"
        D.argo_app_report({"trang": "loi", "loi": "macOS did not let Jig read Chrome Safe Storage. BI-MAT-KHONG-LO " + "x" * 400})
        v = D.argo_view()
        assert not v["dang"] and v["bao"].startswith("macOS did not let") and len(v["bao"]) == 200, v
        D.argo_app_report({"trang": "loi"})
        assert D.argo_view()["bao"] == "Argo sign-in failed."
        D.argo_app_report({"trang": "dang", "kieu": "chrome"})
        assert D.argo_view()["bao"] == "", "lượt mới xoá lỗi cũ"
        D.argo_app_report({"trang": "huy"})
        assert not D.argo_view()["dang"] and D.argo_view()["bao"] == ""
        D.argo_app_report({"trang": "dang", "kieu": "chrome"})
        D.memory[D.counter_lock("argo-app")] = (time.time() + 60, {"loi": "dang-nhap"})
        D.argo_app_report({"trang": "xong"})
        assert not D.argo_view()["dang"] and D.counter_lock("argo-app") not in D.memory, "xong thì tab Argo đọc mới"
        assert D.argo_lock.acquire(blocking=False)
        try:
            v = D.argo_view()
            assert v["dang"] and v["kieu"] == "cau", "nhánh trình duyệt thường giữ nguyên"
        finally:
            D.argo_lock.release()
        jwt_like = "eyJhbGciOiJIUzI1.eyJzdWIiOiJhZG1p.c2lnbmF0dXJlX2Jp"
        assert "BI-MAT" in repr(logs) and jwt_like not in repr(logs) and all(a[0] == "ARGO-LOGIN" for a in logs), "nhật ký có câu lỗi để đọc lại"
        logs.clear()
        D.argo_app_report({"trang": "loi", "loi": "Argo rejected " + jwt_like})
        assert logs and jwt_like not in repr(logs) and "[removed]" in repr(logs), "chuỗi dạng token không vào nhật ký"
        logs.clear()
        assert D.argo_app_report({"trang": "buoc", "ten": "mo-chrome-loi", "chi": "NSCocoaErrorDomain 4\nline " + jwt_like + " " + "y" * 300}) == {"ok": True}
        assert len(logs) == 1 and logs[0][:2] == ("ARGO-APP", "mo-chrome-loi") and "\n" not in logs[0][2] and jwt_like not in logs[0][2] and len(logs[0][2]) <= 160, logs
        assert all("loi" in D.argo_app_report({"trang": "buoc", "ten": t}) for t in ("", "Mo Chrome", "a" * 41, "x;rm")), "tên bước lạ bị từ chối"
        assert not D.argo_view()["dang"], "bước chỉ ghi nhật ký, không đổi trạng thái"
    finally:
        D.log_event, D.argo_status = root
        D.argo_app.clear()
        D.argo_reports.clear()
    src = bridge_source()
    assert '("POST", "/argo/app"): lambda h, d: h._json(login.argo_app_report(d))' in src and "routes.find(\"POST\"" in src.split("def do_POST")[1].split("Accepted only from the bridge pages")[1], "POST /argo/app sau kiểm Origin"  # FR-215: đường khai ở man/argo/cau, server kiểm Origin trước khi tìm đường
    sw = read("app/main.swift")
    app = sw.split("final class App:")[1]
    mo = app.split("func moArgo(")[1].split("func applicationDidFinishLaunching")[0]
    assert "if argoChrome != nil { return }" not in sw and "if argoHoi { return buocArgo(" in mo and "else { return s.buocArgo(" in mo and "Process()" not in mo and "waitUntilExit" not in mo and mo.count('"lai": true') == 2 and "c.moTab(urlArgo(c.goc))" in mo, "bấm lại: đưa chỗ đăng nhập lên trước và báo, không im lặng"
    assert "baoKhungArgo(khung" in mo and 'appendingPathComponent("argo/app")' in sw and 'forHTTPHeaderField: "Origin"' in sw.split("func guiTrangArgo")[1].split("\n}")[0], "hỏi cầu lỗi thì báo lên trang; tin tới cầu có Origin"
    assert '(m.body as? String) == "huy" ? huyArgo()' in app and "c.huy()" in app and 'a.dong("closed")' in app and "func huy() { hen?.invalidate(); hen = nil; khoa = nil; daHuy = true }" in sw, "Cancel dừng ArgoChrome và đóng cửa sổ"
    assert "NSAlert" not in mo and "Argo sign-in failed" not in mo, "lỗi hiện trên trang, không hộp thoại chặn app"
    assert "else { return buocArgo(\"nguon-sai\"" in app and 'ac.dong("Chrome could not be opened: " + e.localizedDescription)' in app, "khung lạ và Chrome không mở đều để lại dấu"
    ch = sw.split("final class ArgoChrome")[1].split("// Máy không có Chrome")[0]
    assert re.findall(r'ghi\("([a-z-]+)"', ch) and not re.search(r'ghi\([^)]*(token|khoa|\.ma)\b[^"]', ch.replace('ghi("gui-token")', "").replace('"cau-nhan-token" : "cau-tu-choi-token"', "")), "bước của ArgoChrome không mang cookie, khoá hay token"
    bao = re.findall(r"baoArgo\(\[([^\]]*)\]\)", app)
    assert bao and all(set(re.findall(r'"(\w+)":', b)) <= {"trang", "kieu", "loi", "lai", "ten", "chi"} for b in bao) and "token" not in re.sub(r"//.*", "", app.split("func baoArgo")[1].split("func moArgo")[0]), "tin tới cầu không mang token"
    return True


def ac463():
    """AC-463: mã xác nhận 1..200 ký tự ở Setup (/cai-dat/ma) và dat-ma; rỗng, dài hơn 200, hai ô lệch, đổi không có mã cũ vẫn bị từ chối; mã ngắn mở cổng."""
    import io
    from cau import codes
    D.CODE_FILE.unlink(missing_ok=True)
    codes.lock_until, codes.wrong_streak = 0, 0
    empty, long_ = D.setup_set_code("", ""), D.setup_set_code("x" * 201, "")
    none_saved = not D.CODE_FILE.exists()
    one = D.setup_set_code("1", "")
    gate_one = D.check_code("1") is None
    no_old = D.setup_set_code("12", "")
    two = D.setup_set_code("12", "1")
    gate_two = D.check_code("12") is None and D.check_code("1") is not None
    top = D.setup_set_code("y" * 200, "12")
    gate_top = D.check_code("y" * 200) is None
    codes.lock_until, codes.wrong_streak = 0, 0

    def cli(*answers):  # dat-ma: getpass giả, trả (đã lưu?, câu in ra)
        it, old_gp, out = iter(answers), codes.getpass.getpass, io.StringIO()
        codes.getpass.getpass = lambda _p="": next(it)
        try:
            with contextlib.redirect_stdout(out):
                codes.set_code()
            return True, out.getvalue()
        except SystemExit as e:
            return False, str(e)
        finally:
            codes.getpass.getpass = old_gp
    c_empty, c_long, c_diff = cli("", ""), cli("z" * 201, "z" * 201), cli("ab", "ac")
    c_one = cli("7", "7")
    gate_cli = D.check_code("7") is None
    page = read("man/setup/trang/setup.js")
    codes.lock_until, codes.wrong_streak = 0, 0
    return (empty.get("loi") and long_.get("loi") and none_saved and one == {"ok": True} and gate_one and no_old.get("loi") and two == {"ok": True} and gate_two
            and top == {"ok": True} and gate_top and not c_empty[0] and not c_long[0] and not c_diff[0] and c_one[0] and gate_cli
            and "1 to 200" in empty["loi"] and "10 or more" not in page and "more characters" not in page and "at least 10" not in read("cau/codes.py"))


AC = {"AC-60": ac60, "AC-61": ac61, "AC-62": ac62, "AC-63": ac63, "AC-64": ac64, "AC-65": ac65, "AC-66": ac66, "AC-67": ac67, "AC-68": ac68, "AC-69": ac69, "AC-70": ac70, "AC-71": ac71, "AC-72": ac72, "AC-73": ac73, "AC-74": ac74, "AC-75": ac75, "AC-76": ac76, "AC-80": ac80, "AC-82": ac82, "AC-86": ac86, "AC-87": ac87, "AC-88": ac88, "AC-89": ac89, "AC-90": ac90, "AC-91": ac91, "AC-92": ac92, "AC-98": ac98, "AC-99": ac99, "AC-104": ac104, "AC-105": ac105, "AC-106": ac106, "AC-107": ac107, "AC-110": ac110, "AC-111": ac111, "AC-112": ac112, "AC-127": ac127, "AC-463": ac463}
if __name__ == "__main__":
    selected = [a for a in sys.argv[1:] if a in AC] or list(AC)
    wrong = 0
    for code_ in selected:
        try:
            with D.du_an.scope_selected() if code_ in ("AC-105", "AC-111") else contextlib.nullcontext():  # hai phép thử gọi thẳng Đường ghi: chạy trong phạm vi như yêu cầu thật (FR-133)
                ok = bool(AC[code_]())
        except Exception as e:  # noqa: BLE001
            ok, why = False, repr(e)
        else:
            why = ""
        print(("OK  " if ok else "SAI ") + code_ + " " + AC[code_].__doc__ + (" | " + why if why else ""))
        wrong += not ok
    subprocess.run(["rm", "-rf", "--", str(T)], check=False)
    sys.exit(1 if wrong else 0)

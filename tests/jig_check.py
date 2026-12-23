#!/usr/bin/env python3
"""jig_check.py — FR-97 `jig check` chạy ngoài app (mã, mức, tệp:dòng, thoát 0/1/2, --json không value, cùng kết quả với Compare with code)
và FR-99 `--gitlab-mr` (đúng một bình luận, sửa chứ không thêm), trên repo mẫu dựng trong thư mục tạm.

    python3 tests/jig_check.py

Không gọi GitLab, Jenkins, AWS thật: Compare with code chạy doi_chieu_env.py thật với skill jenkins giả (archive dựng từ repo mẫu),
GitLab của FR-99 là http.server trên 127.0.0.1 đếm từng POST/PUT. Value trong tệp secret là giả và được dò xem có lọt ra không.
"""
import ast
import http.server
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import threading
from pathlib import Path
from types import SimpleNamespace

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-check-"))
for k in list(os.environ):
    if k.startswith(("CI_", "gitlab", "JIG_")) or k in ("GITLAB_URL", "GITLAB_TOKEN", "GITLAB_API_TOKEN"):
        os.environ.pop(k)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_NGUON=str(T / "nguon"))
(T / "goc").mkdir()
import jig_check as C  # noqa: E402

SECRET = "S3cr3t-VALUE-zq81"  # value giả: không được hiện ở đâu
BAD_BOOL = "maybe-zq82"
TOKEN = "glpat-FAKE-zq83"
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""))
    sai += not ok


MAIN_GO = """package main

import (
	"classforme.vn/bff-portal/shared"
	_ "classforme.vn/bff-portal/shared/db"
)

func main() {
	secret := shared.MustEnv("BFF_SESSION_SECRET")
	upstream := shared.Getenv("BFF_UPSTREAM_URL", "http://localhost:8080")
	debug := shared.EnvBool("BFF_DEBUG", false)
	region := shared.Getenv("BFF_REGION", "")
	_, _, _, _ = secret, upstream, debug, region
}
"""
SHARED_GO = """package shared

import "os"

func Getenv(k, d string) string { if v := os.Getenv(k); v != "" { return v }; return d }
func MustEnv(k string) string { return os.Getenv(k) }
func EnvBool(k string, d bool) bool { return d }
"""
DB_GO = """package db

const envName = "DB_NAME"
"""
WEB_TS = "export const api = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';\nexport const flag = process.env.NEXT_PUBLIC_FLAG;\n"


def write(root: Path, files: dict) -> Path:
    for rel, text in files.items():
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_text(text, encoding="utf-8")
    return root


BFF = write(T / "repos/bff-portal", {"cmd/main.go": MAIN_GO, "shared/env.go": SHARED_GO, "shared/db/db.go": DB_GO, "README.md": "x"})
WEB = write(T / "repos/marketplace-web", {"src/config.ts": WEB_TS, "node_modules/x/index.js": "process.env.NOT_OURS"})
MONO = T / "mono"  # gốc classforme-viper dựng từ hai repo tách theo đúng khuôn của Compare with code
for repo, src in (("bff-portal", BFF), ("marketplace-web", WEB)):
    for f in src.rglob("*"):
        if f.is_file() and f.suffix in C.CODE_EXTS and "node_modules" not in f.parts:
            dest = MONO / C.layout_path(repo, f.relative_to(src).parts)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(f, dest)


def secrets(env: str, bff: dict, web: dict) -> Path:
    p = T / "goc/resources/classforme" / env / f"aws_secrets_{env}.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps([{"secret_key": f"aeh-{env}-bff-portal", "secret_value": json.dumps(bff)},
                             {"secret_key": f"aeh-{env}-marketplace-web", "secret_value": json.dumps(web)}]), encoding="utf-8")
    return p


UAT = secrets("uat", {"BFF_DEBUG": BAD_BOOL, "DB_NAME": "cfm", "DB_USERNAME": "u", "DB_PASSWORD": SECRET, "OLD_VAR": "x", "BFF_REGION": ""}, {"NEXT_PUBLIC_FLAG": "on"})
SIT = secrets("sit", {"BFF_SESSION_SECRET": SECRET + "-sit", "BFF_REGION": "ap-1", "DB_NAME": "cfm"}, {"NEXT_PUBLIC_FLAG": "on"})


def jig(*args, env=None, cwd=None) -> subprocess.CompletedProcess:
    return subprocess.run([str(G / "bin/jig"), *args], capture_output=True, text=True, timeout=120, cwd=cwd or str(T), env={**os.environ, **(env or {})})


def library(repo: Path, env="uat", **kw):
    a = SimpleNamespace(repo=str(repo), env=env, secrets=None, ref=[], service=None, ignore=None, **kw)
    k, found, src, _ = C.run(a)
    src.close()
    k.pop("_merge")
    return k, found


# ---- FR-97 ----
r = jig("check", "--env", "uat", str(BFF))
out = r.stdout + r.stderr
line_must = MAIN_GO.splitlines().index(next(x for x in MAIN_GO.splitlines() if "BFF_SESSION_SECRET" in x)) + 1
check("FR-97", "repo tách thiếu biến bắt buộc: thoát 1, log có mã, tên biến và tệp:dòng trong repo",
      r.returncode == 1 and re.search(rf"BLOCK ENV-THIEU-BAT-BUOC  bff-portal BFF_SESSION_SECRET .*cmd/main\.go:{line_must}\b", r.stdout), out)
check("FR-97", "giá trị sai kiểu và mặc định chỉ đúng ở local cũng chặn", "BLOCK ENV-GIA-TRI-SAI  bff-portal BFF_DEBUG" in r.stdout
      and "BLOCK ENV-MAC-DINH-LOCAL  bff-portal BFF_UPSTREAM_URL" in r.stdout, out)
check("FR-97", "env tham chiếu tự tìm như app (sit cạnh uat): biến sit có mà uat rỗng là canh_bao", "WARN  ENV-THIEU-SO-THAM-CHIEU  bff-portal BFF_REGION" in r.stdout
      and "reference: sit" in r.stdout, out)
check("FR-97", "không in value nào của tệp secret", SECRET not in out and BAD_BOOL not in out, out)
check("FR-97", "repo tách chỉ kiểm đúng service đó (không báo marketplace-web thiếu key)", "marketplace-web" not in r.stdout, out)

rj = jig("check", "--env", "uat", "--json", str(MONO))
try:
    j = json.loads(rj.stdout)
except ValueError:
    j = {}
codes = {(f["ma"], f["muc"]) for f in j.get("phat_hien", [])}
check("FR-97", "--json: thoát 1, mỗi phát hiện có mã ổn định, mức chan/canh_bao/thong_tin, service, biến, vi_tri",
      rj.returncode == 1 and j.get("thoat") == 1 and {("ENV-THIEU-BAT-BUOC", "chan"), ("ENV-GIA-TRI-SAI", "chan"), ("ENV-MAC-DINH-LOCAL", "chan"),
                                                      ("ENV-THUA", "thong_tin"), ("ENV-NGUON-NGOAI", "thong_tin")} <= codes
      and all({"ma", "muc", "service", "bien", "nhom", "chu", "vi_tri"} <= set(f) and f["muc"] in C.LEVELS for f in j["phat_hien"]), rj.stdout[-600:] + rj.stderr)
check("FR-97", "--json không có value secret", SECRET not in rj.stdout and BAD_BOOL not in rj.stdout)
web = [f for f in j.get("phat_hien", []) if f["service"] == "marketplace-web" and f["bien"] == "NEXT_PUBLIC_API_URL"]
check("FR-97", "gốc srcroot/: quét cả web, tệp:dòng là đường trong gốc", web and web[0]["ma"] == "ENV-MAC-DINH-LOCAL"
      and web[0]["vi_tri"] == ["srcroot/web-experiences/marketplace-web/src/config.ts:1"], web)

# Cùng kết quả với Compare with code: doi_chieu_env.py thật, skill jenkins giả trả archive của repo mẫu.
SK = T / "goc/.skills/jenkins/scripts"
SK.mkdir(parents=True)
archives = {}
for repo, src in (("bff-portal", BFF), ("marketplace-web", WEB)):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tf:
        for f in sorted(src.rglob("*")):
            if f.is_file():
                tf.add(f, arcname=f"{repo}-abc1234/{f.relative_to(src)}")
    archives[repo] = buf.getvalue()
(T / "archives.json").write_text(json.dumps({k: v.hex() for k, v in archives.items()}))
(SK / "jenkins.py").write_text(  # chỉ những gì doi_chieu_env.py gọi; không có mạng
    "import json,os,urllib.parse\n"
    "A={k:bytes.fromhex(v) for k,v in json.load(open(os.path.join(os.environ['HOME'],'archives.json'))).items()}\n"
    "class HttpError(Exception):\n    def __init__(s,code): s.code=code\n"
    "def enc(x): return urllib.parse.quote(x,safe='')\n"
    "def cfg_url(k): return 'https://gitlab.invalid'\n"
    "class GitLab:\n    _tok='t'\n    def get(s,p): return {'short_id':'abc1234','id':'abc1234','committed_date':'2026-11-20T00:00:00Z'}\n"
    "def http(m,url,h,timeout=0):\n    r=urllib.parse.unquote(url.split('/projects/')[1].split('/repository')[0]).split('/')[-1]\n    return 200,{},A[r]\n", encoding="utf-8")
(T / "dc.json").unlink(missing_ok=True)
stdin = {"env": "uat", "tep": str(UAT), "ra": str(T / "dc.json"), "che_do": "main", "tham_chieu": {"sit": str(SIT)},
         "ref": {"bff-portal": ["main"], "marketplace-web": ["main"]}}
p = subprocess.run([sys.executable, str(G / "doi_chieu_env.py")], input=json.dumps(stdin), capture_output=True, text=True, timeout=120, cwd=str(G))
try:
    dc = json.loads((T / "dc.json").read_text())
except (OSError, ValueError):
    dc = {}
k, found = library(MONO)
check("FR-97", "cùng kết quả với Compare with code (doi_chieu_env.py thật) trên repo mẫu: dich, vang_key, kiem_cheo bằng nhau (AC-704: pool 8 giữ nguyên kết quả)",
      p.returncode == 0 and dc.get("dich") and dc["dich"] == k["dich"] and dc["vang_key"] == k["vang_key"] and dc["kiem_cheo"] == k["kiem_cheo"],
      {"rc": p.returncode, "err": p.stderr[-400:], "dc": dc.get("dich"), "jig": k["dich"]})
check("FR-97", "số chặn = số «Must fix» của Compare with code", sum(f["muc"] == "chan" and f["nhom"] != "vang_key" for f in found)
      == sum(len(x.get(g) or []) for x in dc.get("dich", {}).values() for g in ("bat_buoc_thieu", "gia_tri_sai", "mac_dinh_local")))
k_split, _ = library(BFF)
check("FR-97", "repo tách cho cùng kết quả của service đó như Compare with code", k_split["dich"] == {"bff-portal": dc.get("dich", {}).get("bff-portal")})

# FR-98 trong jig check: đã bỏ qua thì không chặn, hiện ENV-DA-BO-QUA kèm lý do; luật env khác không áp.
rules = T / "ignore.json"
rows = [{"bien": b, "service": "bff-portal", "env": "uat", "ly_do": "set by the chart", "nguoi": "t", "ngay": "2026-11-23"} for b in ("BFF_SESSION_SECRET", "BFF_DEBUG")]
rules.write_text(json.dumps({"bo_qua": rows + [{"bien": "BFF_UPSTREAM_URL", "service": "bff-portal", "env": "sit", "ly_do": "other env"}]}))
r = jig("check", "--env", "uat", "--ignore", str(rules), "--json", str(BFF))
j = json.loads(r.stdout or "{}")
check("FR-97", "bỏ qua có lý do (FR-98): rời mức chặn, còn ENV-DA-BO-QUA; luật của sit không áp cho uat",
      r.returncode == 1 and {f["bien"] for f in j["phat_hien"] if f["muc"] == "chan"} == {"BFF_UPSTREAM_URL"}
      and {f["bien"] for f in j["phat_hien"] if f["ma"] == "ENV-DA-BO-QUA"} == {"BFF_SESSION_SECRET", "BFF_DEBUG"}, j)
rules.write_text(json.dumps({"bo_qua": rows + [{"bien": "BFF_UPSTREAM_URL", "service": "bff-portal", "env": "uat", "ly_do": "set by the chart"}]}))
r = jig("check", "--env", "uat", "--ignore", str(rules), str(BFF))
check("FR-97", "bỏ qua hết phát hiện chặn: thoát 0, PASS", r.returncode == 0 and "PASS (exit 0)" in r.stdout, r.stdout + r.stderr)
k_ign = C.apply_rules({"dich": json.loads(json.dumps(dc.get("dich", {})))}, "uat", rows, tuple(g[0] for g in C.GROUPS if g[2] != "thong_tin"))
from man.secret.cau import matrix  # noqa: E402

matrix.ignore_rules = lambda: rows
check("FR-97", "Compare with code trong app dùng đúng hàm bỏ qua này (matrix.apply_ignore = jig_check.apply_rules)",
      matrix.apply_ignore({"dich": json.loads(json.dumps(dc.get("dich", {})))}, "uat") == k_ign and k_ign["dich"]["bff-portal"].get("bo_qua"))

# thoát 2: không đo được
r1 = jig("check", "--env", "pt", str(BFF))
r2 = jig("check", "--env", "uat", str(T / "khong-co"))
odd = write(T / "repos/la-lam", {"main.go": MAIN_GO})
r3 = jig("check", "--env", "uat", str(odd))
r4 = jig("check", "--env", "uat", "--secrets", str(T / "archives.json"), str(BFF))
check("FR-97", "không đo được thì thoát 2 và nói vì sao: thiếu tệp secret, thiếu repo, không nhận ra service, tệp secret hỏng",
      (r1.returncode, r2.returncode, r3.returncode, r4.returncode) == (2, 2, 2, 2) and "No secret file for pt" in r1.stderr
      and "No such directory" in r2.stderr and "--service" in r3.stderr and "Could not read" in r4.stderr, [r1.stderr, r2.stderr, r3.stderr, r4.stderr])
r5 = jig("check", "--env", "uat", "--service", "bff-portal", str(odd))
check("FR-97", "--service nhận ra repo tách đặt tên lạ", r5.returncode == 1 and "BFF_SESSION_SECRET" in r5.stdout, r5.stderr)
r6 = jig("bogus")
check("FR-97", "bin/jig: lệnh lạ thì in cách dùng, thoát 2", r6.returncode == 2 and "usage: jig check" in r6.stderr)
link = T / "path/jig"
link.parent.mkdir()
link.symlink_to(G / "bin/jig")
r7 = subprocess.run([str(link), "check", "--env", "uat", str(BFF)], capture_output=True, text=True, timeout=120)
check("FR-97", "bin/jig symlink vào PATH vẫn tìm được jig_check.py", r7.returncode == 1, r7.stderr)

# bảng mã: docstring và PRD liệt kê đủ, không trùng
all_codes = [g[1] for g in C.GROUPS] + [x[0] for x in C.EXTRA_CODES.values()]
prd = (G / "docs/prds/prd-jig-de-xuat-2026-11-20/prd.md").read_text(encoding="utf-8")
check("FR-97", "mã lỗi không trùng, có trong docstring của jig_check.py và trong PRD", len(set(all_codes)) == len(all_codes)
      and all(c in C.__doc__ for c in all_codes) and all(c in prd for c in all_codes), [c for c in all_codes if c not in prd])
import du_an  # noqa: E402

check("FR-97", "danh sách repo của jig check khớp du_an.CFM_GROUP", sorted(C.REPOS) == sorted(du_an.CFM_GROUP))
groovy = (G / "docs/jenkins/jig-check.groovy").read_text(encoding="utf-8")
check("FR-97", "stage Jenkins mẫu: gọi bin/jig check với --secrets, rc 1 và 2 làm stage đỏ, không nội suy secret",
      '"$JIG_HOME/bin/jig" check --env "$JIG_ENV" --secrets "$JIG_SECRETS"' in groovy and "rc == 1" in groovy and "error(" in groovy and "sh(returnStatus: true, script: '''" in groovy)
WHY = re.compile(r"[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]", re.I)
viet = []
for name in ("jig_check.py", "jig_mr.py"):
    src_text = (G / name).read_text(encoding="utf-8")
    tree = ast.parse(src_text)
    docs = {id(n.body[0].value) for n in ast.walk(tree) if isinstance(n, (ast.Module, ast.ClassDef, ast.FunctionDef)) and n.body and isinstance(n.body[0], ast.Expr)}
    viet += [f"{name}:{n.lineno}" for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in docs and WHY.search(n.value)]
    viet += [f"{name}:{n.lineno} {n.id}" for n in ast.walk(tree) if isinstance(n, ast.Name) and WHY.search(n.id)]
    check("FR-97", f"{name} ≤ 800 dòng", len(src_text.splitlines()) <= 800)
check("FR-97", "chữ người dùng thấy và định danh của jig_check.py, jig_mr.py là tiếng Anh", not viet, viet[:5])


# ---- FR-99: GitLab giả trên 127.0.0.1 ----
class Fake(http.server.BaseHTTPRequestHandler):
    notes = [{"id": 1, "body": "Looks good to me (a person)"}]
    calls = []

    def log_message(self, *a):
        pass

    def reply(self, code, body):
        b = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def handle_one(self, method):
        n = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(n) or b"null") if n else None
        Fake.calls.append((method, self.path, self.headers.get("PRIVATE-TOKEN")))
        if self.headers.get("PRIVATE-TOKEN") != TOKEN or not self.path.startswith("/api/v4/projects/42/merge_requests/7/notes"):
            return self.reply(404, {"message": "404"})
        if method == "GET":
            return self.reply(200, Fake.notes)
        if method == "POST":
            Fake.notes.append({"id": 100 + len(Fake.notes), "body": body["body"]})
            return self.reply(201, Fake.notes[-1])
        nid = int(self.path.rsplit("/", 1)[1])
        for x in Fake.notes:
            if x["id"] == nid:
                x["body"] = body["body"]
                return self.reply(200, x)
        return self.reply(404, {})

    def do_GET(self):
        self.handle_one("GET")

    def do_POST(self):
        self.handle_one("POST")

    def do_PUT(self):
        self.handle_one("PUT")


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Fake)
threading.Thread(target=srv.serve_forever, daemon=True).start()
MR_ENV = {"JIG_GITLAB_URL": f"http://127.0.0.1:{srv.server_address[1]}", "gitlabMergeRequestTargetProjectId": "42", "gitlabMergeRequestIid": "7",
          "JIG_GITLAB_TOKEN": TOKEN, "gitlabTargetBranch": "main"}
GITREPO = T / "git/bff-portal"
shutil.copytree(BFF, GITREPO)


def git(*a):
    return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", "-c", "init.defaultBranch=main", "-C", str(GITREPO), *a],
                          capture_output=True, text=True, timeout=30, check=True)


git("init", "-q")
git("add", "-A")
git("commit", "-qm", "base")
git("checkout", "-qb", "feature")
(GITREPO / "cmd/new.go").write_text('package main\n\nimport "classforme.vn/bff-portal/shared"\n\nvar key = shared.MustEnv("BFF_NEW_KEY")\n'
                                    'var flag = shared.Getenv("BFF_NEW_FLAG", "off")\n', encoding="utf-8")
git("add", "-A")
git("commit", "-qm", "new env")


def count(m):
    return sum(1 for c in Fake.calls if c[0] == m)


r = jig("check", "--env", "uat", "--gitlab-mr", str(GITREPO), env=MR_ENV)
mine = [x for x in Fake.notes if "jig-check:new-env-variables" in x["body"]]
body = mine[0]["body"] if mine else ""
check("FR-99", "MR thêm biến mới: đúng một POST, bình luận có dấu ẩn, biến mới và env chưa có (UAT, SIT)",
      r.returncode == 1 and count("POST") == 1 and count("PUT") == 0 and len(mine) == 1 and "`BFF_NEW_KEY` | SIT, UAT | no" in body
      and "`BFF_NEW_FLAG` | SIT, UAT | yes" in body, {"out": r.stdout[-300:], "err": r.stderr, "body": body})
check("FR-99", "chỉ biến mới (biến đã có ở nhánh đích không vào bình luận), không value, không token", "BFF_SESSION_SECRET" not in body
      and SECRET not in body and BAD_BOOL not in body and TOKEN not in r.stdout + r.stderr + body, body)
check("FR-99", "mọi lời gọi tới 127.0.0.1 mang PRIVATE-TOKEN, không gọi máy khác", all(c[2] == TOKEN for c in Fake.calls))
r = jig("check", "--env", "uat", "--gitlab-mr", str(GITREPO), env=MR_ENV)
check("FR-99", "chạy lại không đổi gì: không POST, không PUT", count("POST") == 1 and count("PUT") == 0, Fake.calls)
(GITREPO / "cmd/more.go").write_text('package main\n\nimport "classforme.vn/bff-portal/shared"\n\nvar more = shared.Getenv("BFF_MORE", "")\n', encoding="utf-8")
git("add", "-A")
git("commit", "-qm", "more")
r = jig("check", "--env", "uat", "--gitlab-mr", "--json", str(GITREPO), env=MR_ENV)
mine = [x for x in Fake.notes if "jig-check:new-env-variables" in x["body"]]
check("FR-99", "MR thêm biến nữa: sửa bình luận cũ (một PUT), không thêm; bình luận của người không bị đụng",
      count("POST") == 1 and count("PUT") == 1 and len(mine) == 1 and "BFF_MORE" in mine[0]["body"] and Fake.notes[0]["body"] == "Looks good to me (a person)"
      and json.loads(r.stdout).get("mr", {}).get("ket_qua") == "comment updated", Fake.calls)
uat = json.loads(UAT.read_text())
uat[0]["secret_value"] = json.dumps({**json.loads(uat[0]["secret_value"]), "BFF_NEW_KEY": SECRET, "BFF_NEW_FLAG": "on", "BFF_MORE": "1"})
UAT.write_text(json.dumps(uat))
sit = json.loads(SIT.read_text())
sit[0]["secret_value"] = json.dumps({**json.loads(sit[0]["secret_value"]), "BFF_NEW_KEY": SECRET, "BFF_NEW_FLAG": "on", "BFF_MORE": "1"})
SIT.write_text(json.dumps(sit))
r = jig("check", "--env", "uat", "--gitlab-mr", str(GITREPO), env=MR_ENV)
mine = [x for x in Fake.notes if "jig-check:new-env-variables" in x["body"]]
check("FR-99", "env đã có đủ: bình luận cũ được sửa thành «không còn biến mới thiếu», vẫn một bình luận",
      count("POST") == 1 and count("PUT") == 2 and len(mine) == 1 and "No new env variables are missing" in mine[0]["body"], mine)
r = jig("check", "--env", "uat", "--gitlab-mr", str(GITREPO), env={**MR_ENV, "JIG_GITLAB_TOKEN": ""})
check("FR-99", "thiếu token: không gọi GitLab, nói thiếu gì; vẫn thoát theo kết quả kiểm (1 vì còn lỗi chặn)",
      r.returncode == 1 and "missing GitLab token" in r.stderr and count("POST") == 1 and count("PUT") == 2, r.stderr)
r = jig("check", "--env", "uat", "--gitlab-mr", "--service", "bff-portal", str(GITREPO), env={**MR_ENV, "JIG_GITLAB_URL": "http://gitlab.example.com"})
check("FR-99", "địa chỉ GitLab không https (trừ loopback) bị từ chối", r.returncode == 1 and "must be https" in r.stderr, r.stderr)
srv.shutdown()

if os.environ.get("GIU_TAM"):  # gỡ lỗi: giữ thư mục tạm
    print("giữ", T)
else:
    shutil.rmtree(T, ignore_errors=True)
print("ok — tất cả" if not sai else f"HONG — {sai} kiểm hỏng")
sys.exit(1 if sai else 0)

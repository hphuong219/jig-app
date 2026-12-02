#!/usr/bin/env python3
"""jenkins — CLI cho skill `jenkins` (devops-tool): trigger / duyệt / kiểm tra build Jenkins AEH,
tra commit / tag GitLab (chỉ đọc). Chỉ dùng Python stdlib (3.8+), chạy được trên macOS / Linux / Windows.

URL + token (của từng người): đọc từ <devops-tool>/devops.env — user tự điền token, URL có sẵn; script tạo file
  mẫu nếu chưa có. JENKINS_{NONPROD,PROD}_URL / JENKINS_{NONPROD,PROD}_TOKEN=<userId>:<apiToken>, GITLAB_URL / GITLAB_PAT
  Biến môi trường cùng tên được ưu tiên hơn file. Kiểm tra: check-auth [--prod | --gitlab]

Đọc:  findjobs · state · overview · pending · inputs · log · watch · gate · glproj · commits · tags · sha · compare · gl
GHI:  trigger · answer · autoapprove · replay   -> không có --yes thì CHỈ in kế hoạch, không POST (replay: --plan luôn chỉ in kế hoạch)

Exit code: 0 OK · 1 lỗi / gate fail / có repo FAIL · 2 chưa có token · 3 còn đang chạy (watch/autoapprove --once)
           · 4 token sai hoặc thiếu quyền (401/403)
"""
import argparse
import base64
import html
import http.cookiejar
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

JK_ROOT = os.environ.get("JK_ROOT", "/job/AEH")                       # folder chứa các product line
PROD_FOLDER = os.environ.get("JENKINS_PROD_FOLDER", "PRODUCTION")     # folder env trên Jenkins prod (cần xác nhận)
GATE_QUA = ("SUCCESS", "UNSTABLE")  # build ở env nguồn tính là qua gate: chạy xong và không hỏng
GATE_QUA_PROD = ("SUCCESS",)  # lên PROD vẫn chỉ nhận SUCCESS trên PREPROD
GATE_SRC = {"SIT": "DEV", "PT": "SIT", "UAT": "SIT", "PREPROD": "UAT", "PROD": "PREPROD"}
HEX = re.compile(r"^[0-9a-f]{7,40}$")
BUILD_TREE = ("builds[number,url,result,building,displayName,timestamp,"
              "actions[parameters[name,value],causes[userId,userName]]]{0,100}")
LB_TREE = "lastBuild[number,result,building,actions[parameters[name,value],causes[userId,userName]]]"
ERR_RE = re.compile(r"ERROR|FAILED|Caused by|Exception|exit code [1-9]")


def die(msg, code=1):
    print(f"[LỖI] {msg}", file=sys.stderr)
    sys.exit(code)


def out(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------- HTTP

class HttpError(Exception):
    def __init__(self, code, url, body=""):
        super().__init__(f"HTTP {code} {url}")
        self.code, self.url, self.body = code, url, body


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):  # giữ nguyên 302 của proceed/abort để báo đúng HTTP code
        return None


_OPENER = urllib.request.build_opener(_NoRedirect, urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def http(method, url, headers, data=None, timeout=60):
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with _OPENER.open(req, timeout=timeout) as r:
            return r.status, r.headers, r.read()
    except urllib.error.HTTPError as e:
        if e.code in (301, 302, 303):
            return e.code, e.headers, b""
        raise HttpError(e.code, url, e.read().decode("utf-8", "replace")[:500])
    except urllib.error.URLError as e:
        raise HttpError(0, url, str(e.reason))


def with_tree(url, tree):
    return url + ("&" if "?" in url else "?") + urllib.parse.urlencode({"tree": tree}) if tree else url


def enc(s):
    return urllib.parse.quote(s, safe="")


# ---------------------------------------------------------------- devops.env

def _tool_root():
    """Gốc devops-tool: DEVOPS_TOOL_HOME, hoặc thư mục chứa '.skills/' (theo đường dẫn thật, nên symlink/junction
    trong ~/.claude/skills vẫn trỏ đúng). Không thấy '.skills/' -> dùng chính thư mục skill."""
    env = os.environ.get("DEVOPS_TOOL_HOME")
    if env:
        return os.path.abspath(os.path.expanduser(env))
    skill_dir = os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
    parent = os.path.dirname(skill_dir)
    return os.path.dirname(parent) if os.path.basename(parent) == ".skills" else skill_dir


ENV_FILE = os.path.join(_tool_root(), "devops.env")
# Giữ giống hệt bản trong jenkins.py / argo.py: skill nào chạy trước thì tạo file mẫu này.
TOKEN_TEMPLATE = """\
# =====================================================================
#  devops-tool — cấu hình cá nhân cho skill jenkins và argo
# =====================================================================
#
#  Cách điền:
#    - Dán token ngay sau dấu "=", ví dụ:   GITLAB_PAT=glpat-abc123...
#    - Không thêm dấu nháy, dấu cách hay ghi chú trên cùng dòng.
#    - URL đã có sẵn, không cần sửa.
#    - Chỉ cần điền token của môi trường bạn sẽ dùng.
#
#  Bảo mật: file này chứa token của riêng bạn.
#           Không commit, không gửi cho ai, không dán vào chat.
#
#  (Skill aws-sm đăng nhập bằng AWS SSO nên không cần gì trong file này.)


# ---------------------------------------------------------------------
#  GITLAB  —  dùng chung cho mọi môi trường
# ---------------------------------------------------------------------

GITLAB_URL=https://gitlab.devops.systematicfunctions.com

# Personal Access Token, chỉ cần quyền "read_api".
#   Tạo tại: https://gitlab.devops.systematicfunctions.com/-/user_settings/personal_access_tokens
#   Bấm "Add new token", tick "read_api", đặt ngày hết hạn, bấm "Create", rồi copy token.
GITLAB_PAT=


# ---------------------------------------------------------------------
#  NONPROD  —  dev, sit, pt, uat, preprod
# ---------------------------------------------------------------------

# URL
JENKINS_NONPROD_URL=https://jenkins.nonprod.tooling.systematicfunctions.com
ARGO_NONPROD_URL=https://argocd.int.nonprod.tooling.authenticeducationhub.com

# Token Jenkins — ghi theo dạng   <userId>:<apiToken>
#   1. Lấy apiToken: mở https://jenkins.nonprod.tooling.systematicfunctions.com/me/configure
#      > mục "API Token" > "Add new Token" > "Generate", rồi copy (token chỉ hiện 1 lần).
#   2. Lấy userId:   mở https://jenkins.nonprod.tooling.systematicfunctions.com/me/api/json
#      và xem giá trị của trường "id".
#   Ví dụ: JENKINS_NONPROD_TOKEN=nguyenvana:11ab22cd33ef44...
JENKINS_NONPROD_TOKEN=

# Token Argo CD — hết hạn sau khoảng 1 giờ, hết hạn thì lấy lại theo cách dưới.
#   1. Mở https://argocd.int.nonprod.tooling.authenticeducationhub.com và đăng nhập SSO.
#   2. Nhấn F12 > tab "Application" (Firefox/Safari: tab "Storage") > "Cookies"
#      > copy giá trị của cookie "argocd.token".
ARGO_NONPROD_TOKEN=


# ---------------------------------------------------------------------
#  PROD  —  production (chỉ điền khi cần thao tác production)
# ---------------------------------------------------------------------

# URL
JENKINS_PROD_URL=https://jenkins.devops.systematicfunctions.com
ARGO_PROD_URL=https://argocd.int.tooling.authenticeducationhub.com

# Token — cách lấy giống phần NONPROD, nhưng mở trên URL prod ở trên.
JENKINS_PROD_TOKEN=
ARGO_PROD_TOKEN=
"""
# URL mặc định khi devops.env không có key tương ứng (giống phần đã điền sẵn trong mẫu trên)
DEFAULT_URLS = {
    "GITLAB_URL": "https://gitlab.devops.systematicfunctions.com",
    "JENKINS_NONPROD_URL": "https://jenkins.nonprod.tooling.systematicfunctions.com",
    "JENKINS_PROD_URL": "https://jenkins.devops.systematicfunctions.com",
    "ARGO_NONPROD_URL": "https://argocd.int.nonprod.tooling.authenticeducationhub.com",
    "ARGO_PROD_URL": "https://argocd.int.tooling.authenticeducationhub.com",
}

_TOKENS = None


def tokens():
    """KEY=VALUE trong devops.env; chưa có file thì tạo file mẫu (key để trống)."""
    global _TOKENS
    if _TOKENS is None:
        if not os.path.exists(ENV_FILE):
            with open(ENV_FILE, "w", encoding="utf-8") as f:
                f.write(TOKEN_TEMPLATE)
            try:
                os.chmod(ENV_FILE, 0o600)
            except OSError:
                pass
        _TOKENS = {}
        with open(ENV_FILE, encoding="utf-8-sig") as f:   # -sig: file lưu bằng Notepad có BOM
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, _, v = line.partition("=")
                k, v = k.strip(), v.strip()
                if k.startswith("export "):
                    k = k[7:].strip()
                if len(v) >= 2 and v[0] == v[-1] and v[0] in "'\"":
                    v = v[1:-1]
                _TOKENS[k] = v
    return _TOKENS


def token(key):
    """Biến môi trường cùng tên (nếu có) > devops.env."""
    return (os.environ.get(key) or tokens().get(key) or "").strip()


def cfg_url(key):
    return (token(key) or DEFAULT_URLS[key]).rstrip("/")


def guide_fill(key, reason, how, fmt):
    """Hướng dẫn chuẩn để agent trình NGUYÊN VĂN cho user."""
    print("\n".join(["", "===== HƯỚNG DẪN CHO USER =====", reason, ""] + how + [
        "2. Mở file devops.env bằng editor (VS Code, Notepad, TextEdit, ...):",
        f"   {ENV_FILE}",
        f"   điền dòng   {key}={fmt}",
        "   (ngay sau dấu '=', không dấu nháy, không dấu cách) rồi lưu file.",
        "   File này chỉ nằm trên máy bạn và đã được .gitignore: không commit, không gửi cho ai.",
        "",
        "Xong thì báo lại để agent kiểm tra và làm tiếp.",
        "===== HẾT HƯỚNG DẪN =====",
    ]), file=sys.stderr)


def guide(key, reason):
    if key == "GITLAB_PAT":
        how = [f"1. Mở {cfg_url('GITLAB_URL')}/-/user_settings/personal_access_tokens -> Add new token,",
               "   chọn scope **read_api** (chỉ đọc), đặt hạn dùng, bấm Create rồi copy token (glpat-...)."]
        fmt = "glpat-..."
    else:
        url = cfg_url(key.replace("_TOKEN", "_URL"))
        how = [f"1. Mở {url}/me/configure (đăng nhập như bình thường) -> mục **API Token** -> Add new Token",
               "   -> Generate, rồi copy token (chỉ hiện 1 lần).",
               f"   User ID của bạn: mở {url}/me/api/json, xem trường \"id\"."]
        fmt = "<userId>:<apiToken>"
    guide_fill(key, reason, how, fmt)


def need(key, reason=None):
    v = token(key)
    if not v:
        guide(key, reason or f"STATUS=NO_TOKEN — chưa điền {key} trong devops.env.")
        sys.exit(2)
    return v


def jenkins_creds(kind):
    url, key = cfg_url(f"JENKINS_{kind.upper()}_URL"), f"JENKINS_{kind.upper()}_TOKEN"
    cred = re.sub(r"\s", "", need(key))
    if ":" not in cred:
        guide(key, f"STATUS=BAD_TOKEN — {key} phải có dạng <userId>:<apiToken>.")
        sys.exit(2)
    return url, cred


# ---------------------------------------------------------------- clients

class Jenkins:
    def __init__(self, kind):
        self.kind = kind
        self.url, cred = jenkins_creds(kind)
        self._auth = "Basic " + base64.b64encode(cred.encode()).decode()
        self._pl = None

    def get(self, url, tree=None, raw=False):
        _, _, body = http("GET", with_tree(url, tree), {"Authorization": self._auth})
        return body.decode("utf-8", "replace") if raw else json.loads(body or b"null")

    def post(self, url, form=None):
        """POST (GHI). Trả về (http_code, Location). Tự lấy CSRF crumb nếu Jenkins đòi."""
        data = urllib.parse.urlencode(form or {}).encode()
        headers = {"Authorization": self._auth, "Content-Type": "application/x-www-form-urlencoded"}
        try:
            status, h, _ = http("POST", url, headers, data)
        except HttpError as e:
            if e.code != 403 or "crumb" not in e.body.lower():
                raise
            c = self.get(self.url + "/crumbIssuer/api/json")
            headers[c["crumbRequestField"]] = c["crumb"]
            status, h, _ = http("POST", url, headers, data)
        return status, h.get("Location")

    def product_lines(self):
        if self._pl is None:
            self._pl = [j["url"] for j in self.get(self.url + JK_ROOT + "/api/json", "jobs[url]").get("jobs") or []]
        return self._pl


class GitLab:
    def __init__(self):
        self._tok = need("GITLAB_PAT")

    def get(self, path):
        _, _, body = http("GET", f"{cfg_url('GITLAB_URL')}/api/v4/{path}", {"PRIVATE-TOKEN": self._tok}, timeout=30)
        return json.loads(body or b"null")


# ---------------------------------------------------------------- build helpers

def param(b, name):
    for a in b.get("actions") or []:
        for p in (a or {}).get("parameters") or []:
            if p.get("name") == name:
                return p.get("value")
    return None


def is_hex(s):
    return isinstance(s, str) and bool(HEX.match(s))


def matches(b, t):
    """Build khớp target: RC_TAG == t, IMAGE_TAG == t (sha khớp prefix), displayName == t / '-t' / chứa sha."""
    if not t:
        return False
    if param(b, "RC_TAG") == t:
        return True
    i = param(b, "IMAGE_TAG")
    if i == t or (is_hex(i) and is_hex(t) and (i.startswith(t) or t.startswith(i))):
        return True
    d = b.get("displayName") or ""
    return d == t or d.endswith("-" + t) or (is_hex(t) and t in d)


def st(b):
    return "BUILDING" if b.get("building") else (b.get("result") or "?")


def who(b):
    for a in b.get("actions") or []:
        for c in (a or {}).get("causes") or []:
            if c.get("userName") or c.get("userId"):
                return c.get("userName") or c.get("userId")
    return "-"


def tags(b):
    return " ".join(f"{n}={param(b, n)}" for n in ("IMAGE_TAG", "RC_TAG") if param(b, n) is not None)


def _flat(jobs):
    for j in jobs or []:
        yield j
        for c in j.get("jobs") or []:
            yield c
            for g in c.get("jobs") or []:
                yield g


def folder_name(env):
    e = env.upper()
    return PROD_FOLDER if e in ("PROD", "PRODUCTION") else e


def findjobs(jk, folder, repos):
    """[(repo, job_url)] — quét mọi product line, job lồng tối đa 3 cấp."""
    want, found = set(repos), {}
    for pl in jk.product_lines():
        try:
            data = jk.get(f"{pl}job/{folder}/api/json", "jobs[name,url,jobs[name,url,jobs[name,url]]]")
        except HttpError:
            continue
        for j in _flat((data or {}).get("jobs")):
            if j.get("name") in want and j["name"] not in found:
                found[j["name"]] = j["url"]
    return [(r, found[r]) for r in repos if r in found]


def findjob(jk, folder, repo):
    hit = findjobs(jk, folder, [repo])
    return hit[0][1] if hit else None


def builds(jk, job):
    return (jk.get(job.rstrip("/") + "/api/json", BUILD_TREE) or {}).get("builds") or []


def check(jk, job, t, qua=GATE_QUA):
    """Qua khi có build khớp target với kết quả trong `qua`. ABORTED, NOT_BUILT, FAILURE và build đang chạy thì chặn."""
    bs = [b for b in builds(jk, job) if matches(b, t)]
    ok = next((b for b in bs if b.get("result") in qua), None)
    if ok:
        return True, f"PASS #{ok['number']} {ok['result']}"
    if bs:
        return False, f"FAIL có #{bs[0]['number']} nhưng {st(bs[0])}"
    return False, f"FAIL chưa có build cho {t}"


def state_text(jk, job, t=None):
    bs = builds(jk, job)
    b = bs[0] if not t and bs else next((x for x in bs if matches(x, t)), None) if t else None
    if b is None:
        return f"QUEUED? chưa có build khớp {t or '(chưa có build nào)'} (còn trong queue, hoặc SAI LOẠI TAG)"
    return f"{st(b)} #{b['number']} · {who(b)} · {tags(b)} · {b['url']}"


def inputs(jk, build_url):
    try:
        return jk.get(build_url.rstrip("/") + "/wfapi/pendingInputActions") or []
    except HttpError:
        return []


def running(jk):
    data = jk.get(jk.url + "/computer/api/json",
                  "computer[executors[currentExecutable[url]],oneOffExecutors[currentExecutable[url]]]")
    urls = set()
    for c in (data or {}).get("computer") or []:
        for ex in (c.get("executors") or []) + (c.get("oneOffExecutors") or []):
            u = ((ex or {}).get("currentExecutable") or {}).get("url")
            m = re.match(r"^(.*/job/[^/]+/[0-9]+/)", u or "")
            if m:
                urls.add(m.group(1))
    return sorted(urls)


def waitq(jk, queue_url):
    for _ in range(30):
        q = jk.get(queue_url.rstrip("/") + "/api/json", "executable[url],cancelled") or {}
        if (q.get("executable") or {}).get("url"):
            return q["executable"]["url"]
        if q.get("cancelled"):
            return "CANCELLED"
        time.sleep(2)
    return f"chưa có build number (còn trong queue: {queue_url})"


def split_spec(spec):
    r, _, ref = spec.partition(":")
    return r, ref


# ---------------------------------------------------------------- commands: auth

def cmd_check_auth(a):
    if a.gitlab:
        u = GitLab().get("user") or {}
        out(f"STATUS=OK gitlab={cfg_url('GITLAB_URL')} user={u.get('username')}")
        return
    jk = Jenkins("prod" if a.prod else "nonprod")
    me = jk.get(jk.url + "/me/api/json", "id,fullName") or {}
    out(f"STATUS=OK jenkins={jk.url} user={me.get('id')} ({me.get('fullName')})")


# ---------------------------------------------------------------- commands: đọc

def jk_for(a, folder=None):
    return Jenkins("prod" if a.prod or folder == PROD_FOLDER else "nonprod")


def cmd_findjobs(a):
    f = folder_name(a.env)
    jk = jk_for(a, f)
    hits = dict(findjobs(jk, f, a.repos))
    for r in a.repos:
        out(f"{r}\t{hits.get(r, '(không thấy job trong ' + f + ')')}")
    return 0 if len(hits) == len(a.repos) else 1


def cmd_state(a):
    f = folder_name(a.env)
    jk = jk_for(a, f)
    job = findjob(jk, f, a.repo)
    if not job:
        die(f"{a.repo}: không thấy job trong {f}")
    out(state_text(jk, job, a.target))


def cmd_overview(a):
    f = folder_name(a.env)
    jk = jk_for(a, f)
    for pl in jk.product_lines():
        try:
            data = jk.get(f"{pl}job/{f}/api/json", f"jobs[name,{LB_TREE},jobs[name,{LB_TREE},jobs[name,{LB_TREE}]]]")
        except HttpError:
            continue
        for j in _flat((data or {}).get("jobs")):
            if "lastBuild" not in j:
                continue  # folder
            lb = j["lastBuild"]
            if lb is None:
                out(f"-\t{j['name']} chưa build")
            else:
                out(f"{st(lb)}\t{j['name']} #{lb['number']} · {who(lb)} · {tags(lb)}")


def cmd_pending(a):
    jk = jk_for(a)
    pat = re.compile(f"/job/{re.escape(folder_name(a.env)) if a.env else '[^/]+'}/")
    n = 0
    for b in running(jk):
        if not pat.search(b):
            continue
        i = inputs(jk, b)
        if not i:
            continue
        info = jk.get(b + "api/json", "number,actions[parameters[name,value],causes[userId,userName]]") or {}
        out(f"⏸️  {b}\n    bởi {who(info)} · {tags(info)} · input: \"{i[0].get('message')}\" (id={i[0].get('id')})")
        n += 1
    if not n:
        out("(không có build nào đang chờ approve)")


def cmd_inputs(a):
    out(json.dumps(inputs(jk_for(a), a.build_url), indent=2, ensure_ascii=False))


def cmd_log(a):
    text = jk_for(a).get(a.build_url.rstrip("/") + "/consoleText", raw=True)
    lines = text.splitlines()
    if a.errors:
        lines = [f"{n}:{ln}" for n, ln in enumerate(lines, 1) if ERR_RE.search(ln)]
    for ln in lines[-a.tail:]:
        out(ln)


def cmd_watch(a):
    """Theo dõi tới khi mọi repo xong (không còn BUILDING / QUEUED). --once: in 1 lần rồi thoát (exit 3 = còn chạy)."""
    f = folder_name(a.env)
    jk = jk_for(a, f)
    specs = [split_spec(s) for s in a.specs]
    jobs = dict(findjobs(jk, f, [r for r, _ in specs]))
    while True:
        out(time.strftime("%H:%M:%S"))
        busy, failed = False, False
        for r, t in specs:
            s = state_text(jk, jobs[r], t or None) if r in jobs else f"(không thấy job trong {f})"
            out(f"  {r}  {s}")
            busy |= s.startswith(("BUILDING", "QUEUED"))
            failed |= not s.startswith(("SUCCESS", "BUILDING", "QUEUED"))
        if not busy:
            out("STATE=DONE" + (" (có repo không SUCCESS)" if failed else ""))
            return 1 if failed else 0
        if a.once:
            out("STATE=RUNNING — gọi lại lệnh này sau (exit 3)")
            return 3
        time.sleep(a.interval)


def cmd_gate(a):
    env = a.env.upper().replace("PRODUCTION", "PROD")
    if env not in GATE_SRC:
        die("ENV phải là SIT|PT|UAT|PREPROD|PROD")
    src = GATE_SRC[env]
    jk, gl = Jenkins("nonprod"), GitLab()   # mọi env nguồn đều nằm trên Jenkins nonprod
    fail = False
    for spec in a.specs:
        r, ref = split_spec(spec)
        projs = glproj(gl, r)
        if len(projs) != 1:
            out(f"❌ {r}: project GitLab không thấy / trùng tên: {' '.join(projs)}")
            fail = True
            continue
        p = enc(projs[0])
        try:
            if env in ("SIT", "PT"):
                sha = (gl.get(f"projects/{p}/repository/commits/{enc(ref or 'main')}") or {}).get("short_id")
                params, tgt = f"IMAGE_TAG={sha}", sha
            else:
                if not ref:
                    out(f"❌ {r}: thiếu rc-tag (repo:<rc_tag>)")
                    fail = True
                    continue
                sha = ((gl.get(f"projects/{p}/repository/tags/{enc(ref)}") or {}).get("commit") or {}).get("short_id")
                params, tgt = (f"IMAGE_TAG={sha} RC_TAG={ref}", sha) if env == "UAT" else (f"RC_TAG={ref}", ref)
        except HttpError as e:
            if e.code in (401, 403):
                raise
            sha = None
        name = r.rsplit("/", 1)[-1]
        if not sha:
            out(f"❌ {name}: '{ref or 'main'}' KHÔNG tồn tại trên GitLab")
            fail = True
            continue
        job = findjob(jk, src, name)
        ok, res = check(jk, job, tgt, GATE_QUA_PROD if env == "PROD" else GATE_QUA) if job else (False, f"FAIL không thấy job trên {src}")
        fail |= not ok
        out(f"{'✅' if ok else '❌'} {name}  ref={ref or 'HEAD main'}  sha={sha}  →  {params}  |  {src}: {res}")
    return 1 if fail else 0


# ---------------------------------------------------------------- commands: GHI

def cmd_trigger(a):
    f = folder_name(a.env)
    jk = jk_for(a, f)
    job = findjob(jk, f, a.repo)
    if not job:
        die(f"❌ {a.repo}: không thấy job trong {f}")
    defs = [d.get("name") for p in (jk.get(job + "api/json", "property[parameterDefinitions[name]]") or {})
            .get("property") or [] for d in (p or {}).get("parameterDefinitions") or []]
    form, bad = {}, False
    for kv in a.params:
        k, sep, v = kv.partition("=")
        if not sep or k not in defs:
            out(f"❌ {a.repo}: job KHÔNG có param {k} (có: {' '.join(defs) or 'không có'})")
            bad = True
        form[k] = v
    if bad:
        return 1
    out(f"🚀 {a.repo} @ {f}  {' '.join(a.params) or '(không param)'}  →  {job}")
    if not a.yes:
        out("   (kế hoạch — CHƯA POST)")
        return 0
    status, loc = jk.post(job + ("buildWithParameters" if defs else "build"), form)
    out(f"   HTTP {status}")
    if loc:
        out(f"   Location: {loc}")
        out(f"   build: {waitq(jk, loc)}")
    return 0 if status in (200, 201, 302) else 1


def cmd_answer(a):
    jk = jk_for(a)
    b = a.build_url.rstrip("/") + "/"
    pend = inputs(jk, b)
    if not pend:
        die(f"❌ {b}: không có input đang chờ (đã xử lý, hoặc chưa tới stage Approval)")
    if a.input_id:
        pend = [i for i in pend if i.get("id") == a.input_id]
        if not pend:
            die(f"❌ {b}: không có input id={a.input_id}")
    if len(pend) > 1:
        die(f"❌ {b}: có {len(pend)} input — chỉ định --input-id:\n"
            + "\n".join(f"    {i.get('id')}  {i.get('message')}" for i in pend))
    i = pend[0]
    fields = [x.get("name") for x in i.get("inputs") or []]
    given = dict(kv.partition("=")[::2] for kv in a.param)
    if a.action == "proceed" and fields and set(given) != set(fields):
        die(f"❌ {b}: input có tham số {fields} — truyền đủ bằng --param NAME=VALUE")
    label = "⛔ REJECT" if a.action == "abort" else "✅ APPROVE"
    out(f"{label} {b} — \"{i.get('message')}\"" + (f"  {given}" if given else ""))
    if not a.yes:
        out("   (kế hoạch — CHƯA POST)")
        return 0
    iid = i.get("id")
    if a.action == "abort":
        status, _ = jk.post(f"{b}input/{iid}/abort")
    elif fields:
        status, _ = jk.post(f"{b}input/{iid}/submit", {
            "json": json.dumps({"parameter": [{"name": k, "value": v} for k, v in given.items()]}),
            "proceed": i.get("proceedText") or "Proceed"})
    else:
        status, _ = jk.post(f"{b}input/{iid}/proceedEmpty")
    out(f"   HTTP {status}")
    return 0 if status in (200, 302) else 1


def cmd_autoapprove(a):
    """Chờ build pause ở Approval rồi approve — CHỈ cho build mình vừa trigger (đã được user duyệt).
    --once: kiểm tra 1 lượt rồi thoát (exit 3 = còn build chưa tới Approval, gọi lại sau)."""
    jk = jk_for(a)
    left = [u.rstrip("/") + "/" for u in a.build_urls]
    for _ in range(1 if a.once else 180):
        nxt = []
        for b in left:
            if inputs(jk, b):
                cmd_answer(argparse.Namespace(prod=a.prod, build_url=b, action="proceed", yes=True,
                                              input_id=None, param=[]))
            elif (jk.get(b + "api/json", "building") or {}).get("building") is False:
                out(f"⛔ {b} đã kết thúc trước Approval — không approve")
            else:
                nxt.append(b)
        left = nxt
        if not left:
            return 0
        if a.once:
            out(f"⏳ chưa tới Approval: {' '.join(left)} — gọi lại lệnh này với các URL còn lại (exit 3)")
            return 3
        time.sleep(20)
    out(f"⏱️ hết 1h vẫn chưa pause: {' '.join(left)}")
    return 1


# ---------------------------------------------------------------- commands: GitLab (chỉ GET)

def glproj(gl, repo):
    """repo -> [path_with_namespace]. >1 = trùng tên (hỏi user full path), [] = không thấy."""
    if "/" in repo:
        return [repo]
    res = gl.get(f"projects?search={enc(repo)}&simple=true&per_page=100") or []
    return [p["path_with_namespace"] for p in res if p.get("path") == repo]


def one_proj(gl, repo):
    projs = glproj(gl, repo)
    if len(projs) != 1:
        die(f"{repo}: " + (f"trùng tên, chọn full path: {' '.join(projs)}" if projs else "không thấy project GitLab"))
    return enc(projs[0])


def cmd_glproj(a):
    for p in glproj(GitLab(), a.repo):
        out(p)


def cmd_commits(a):
    gl = GitLab()
    for c in gl.get(f"projects/{one_proj(gl, a.repo)}/repository/commits?ref_name={enc(a.ref)}&per_page={a.n}") or []:
        out(f"{c['short_id']}  {c['committed_date'][:16]}  {c['author_name']}  {c['title']}")


def cmd_tags(a):
    gl = GitLab()
    q = f"order_by=updated&sort=desc&per_page={a.n}" + (f"&search={enc(a.search)}" if a.search else "")
    for t in gl.get(f"projects/{one_proj(gl, a.repo)}/repository/tags?{q}") or []:
        out(f"{t['name']}  {t['commit']['short_id']}  {t['commit']['title']}")


def cmd_sha(a):
    gl = GitLab()
    p = one_proj(gl, a.repo)
    out((gl.get(f"projects/{p}/repository/commits/{enc(a.ref)}") or {}).get("short_id"))
    if a.tags:
        for r in gl.get(f"projects/{p}/repository/commits/{enc(a.ref)}/refs?type=tag") or []:
            out(f"  tag: {r['name']}")


def cmd_compare(a):
    gl = GitLab()
    d = gl.get(f"projects/{one_proj(gl, a.repo)}/repository/compare?from={enc(a.frm)}&to={enc(a.to)}") or {}
    for c in d.get("commits") or []:
        out(f"{c['short_id']}  {c['author_name']}  {c['title']}")


def cmd_gl(a):
    out(json.dumps(GitLab().get(a.path.lstrip("/")), indent=2, ensure_ascii=False))


# ---------------------------------------------------------------- replay (Q-G3, FR-182, FR-183; Jig D-24)
# Replay một build đã xong với mainScript đã sửa: stage trong --skip được gắn `when { expression { false } }` (Declarative bỏ qua stage),
# cùng tham số cũ, build mới có cause «Replayed #n». Cùng thuật toán với nguon/jenkins/replay.py của Jig (tests/skill_replay.py so hai bản).

RP_WHEN_OFF = "when { expression { false } }"
RP_TEXTAREA = re.compile(r"<textarea[^>]*name=\"_\.mainScript\"[^>]*>(.*?)</textarea>", re.S)


class RpScriptError(ValueError):
    pass


class RpStageMissing(RpScriptError):
    def __init__(self, name):
        super().__init__(name)
        self.name = name


def _rp_skip(s, i):
    """Từ vị trí i (đầu một chuỗi hay chú thích Groovy) tới ngay sau nó; không phải chuỗi hay chú thích thì trả i."""
    for q in ('"""', "'''"):
        if s.startswith(q, i):
            j = s.find(q, i + 3)
            if j < 0:
                raise RpScriptError("unclosed string")
            return j + 3
    c = s[i]
    if c in "'\"":
        j = i + 1
        while j < len(s) and s[j] != c:
            if s[j] == "\\":
                j += 1
            elif s[j] == "\n":
                break
            j += 1
        return j + 1
    if s.startswith("//", i):
        j = s.find("\n", i)
        return len(s) if j < 0 else j
    if s.startswith("/*", i):
        j = s.find("*/", i + 2)
        if j < 0:
            raise RpScriptError("unclosed comment")
        return j + 2
    return i


def _rp_close(s, open_at):
    """Vị trí `}` đóng khối mở ở open_at (s[open_at] == '{'), bỏ qua chuỗi và chú thích."""
    depth, i = 0, open_at
    while i < len(s):
        j = _rp_skip(s, i)
        if j != i:
            i = j
            continue
        if s[i] == "{":
            depth += 1
        elif s[i] == "}":
            depth -= 1
            if depth == 0:
                return i
        i += 1
    raise RpScriptError("unclosed block")


def _rp_code_positions(s):
    """Các vị trí không nằm trong chuỗi hay chú thích (để tìm `stage(...)` thật, không tìm trong chuỗi echo)."""
    i = 0
    while i < len(s):
        j = _rp_skip(s, i)
        if j != i:
            i = j
            continue
        yield i
        i += 1


def rp_find_stage(script, name):
    """(đầu dòng của stage, vị trí `{` mở khối, vị trí `}` đóng khối) của stage tên `name`. Không có thì StageMissing."""
    pat = re.compile(r"stage\s*\(\s*(['\"])" + re.escape(name) + r"\1\s*\)\s*\{")
    code = set(_rp_code_positions(script))
    for m in pat.finditer(script):
        if m.start() in code:
            open_at = m.end() - 1
            return script.rfind("\n", 0, m.start()) + 1, open_at, _rp_close(script, open_at)
    raise RpStageMissing(name)


def _rp_indent_of(line):
    return line[: len(line) - len(line.lstrip())]


def _rp_first_token(script, start, end):
    """Vị trí ký tự mã đầu tiên trong [start, end), bỏ khoảng trắng và chú thích."""
    i = start
    while i < end:
        if script[i].isspace():
            i += 1
            continue
        j = _rp_skip(script, i)
        if j != i and script[i] == "/":
            i = j
            continue
        return i
    return end


def _rp_has_input(script, open_at, close_at):
    """Stage có chỉ thị `input { … }` ở ngay cấp của nó (không tính bước input() trong steps)."""
    depth, i = 0, open_at
    while i < close_at:
        j = _rp_skip(script, i)
        if j != i:
            i = j
            continue
        c = script[i]
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
        elif depth == 1 and re.match(r"input\s*\{", script[i:i + 40]) and (i == 0 or not (script[i - 1].isalnum() or script[i - 1] == "_")):
            return True
        i += 1
    return False


def _rp_disable_one(script, name):
    line_at, open_at, close_at = rp_find_stage(script, name)
    end_head = script.find("\n", line_at)
    head = script[line_at:end_head if end_head >= 0 else len(script)]
    before_input = _rp_has_input(script, open_at, close_at)
    tok = _rp_first_token(script, open_at + 1, close_at)
    m = re.match(r"when\s*\{", script[tok:close_at])
    if m:  # stage đã có when: thêm điều kiện false (và beforeInput) thành dòng riêng ở đầu khối when
        at = tok + m.end()
        inner = _rp_indent_of(script[script.rfind("\n", 0, tok) + 1:tok]) + "    "
        lines = (["beforeInput true"] if before_input else []) + ["expression { false }"]
    else:
        at = open_at + 1
        tok_line = script.rfind("\n", 0, tok) + 1
        lead = script[tok_line:tok]
        inner = lead if tok < close_at and tok_line > open_at and not lead.strip() else _rp_indent_of(head) + "    "
        lines = ["when { beforeInput true; expression { false } }" if before_input else RP_WHEN_OFF]
    eol = script.find("\n", at)
    same_line = script[at:eol if eol >= 0 else len(script)].strip() != ""
    add = "".join("\n" + inner + x for x in lines) + ("\n" + inner if same_line else "")
    new = script[:at] + add + script[at:].lstrip(" \t") if same_line else script[:at] + add + script[at:]
    # diff ngắn cho người duyệt: dòng stage, các dòng thêm (dấu +), hai dòng sau. Chỉ dòng của mainScript mới.
    nl = new[line_at:].split("\n")
    plus = {i for i, x in enumerate(nl[:12]) if x.strip() in lines and x.startswith(inner)}
    last = max(plus) if plus else 0
    diff = [("+" if i in plus else " ", x.rstrip()) for i, x in enumerate(nl[:last + 3]) if x.strip()]
    return new, diff


def rp_disable(script, names):
    """mainScript với mọi stage trong names bị tắt, kèm diff [(dấu, dòng)] theo thứ tự names. Một stage thiếu thì StageMissing (không sửa nửa chừng)."""
    if not names:
        raise RpScriptError("no stage to disable")
    out, diff = script, []
    for n in names:
        out, d = _rp_disable_one(out, n)
        diff += d
    return out, diff


def cmd_replay(a):
    jk = jk_for(a)
    b = a.build.rstrip("/") + "/"
    info = jk.get(b + "api/json", "number,building,result") or {}
    if info.get("building"):
        die(f"❌ {b}: build đang chạy — chỉ replay build đã xong")
    page = jk.get(b + "replay/", raw=True) or ""
    m = RP_TEXTAREA.search(page)
    if not m:
        die(f"❌ {b}: không đọc được mainScript ở {b}replay/ (job không có Replay, hay token thiếu quyền Run/Replay)")
    script = html.unescape(m.group(1))
    if script.startswith("\n"):  # Jenkins in thêm một dòng trống đầu textarea
        script = script[1:]
    try:
        new, diff = rp_disable(script, a.skip)
    except RpStageMissing as e:
        die(f"❌ {b}: mainScript không có stage '{e.name}' (pipeline nằm trong shared library?) — không replay")
    except RpScriptError as e:
        die(f"❌ {b}: không sửa được mainScript ({e}) — không replay")
    job = jk.get(re.sub(r"\d+/?$", "", b) + "api/json", "nextBuildNumber") or {}
    loaded = len(re.findall(r"name=\"_\.(?!mainScript)[^\"]+\"", page))
    out(f"🔁 REPLAY {b} (#{info.get('number')} {info.get('result') or '?'}) — tắt: {', '.join(a.skip)} · build mới dự kiến #{job.get('nextBuildNumber')}")
    for sign, line in diff:
        out(f"   {sign} {line}")
    if loaded:
        out(f"   ⚠️ build có {loaded} script nạp thêm (load/library): replay giữ nguyên chúng")
    if a.plan or not a.yes:
        out("   (kế hoạch — CHƯA POST)")
        return 0
    status, _ = jk.post(b + "replay/run", {"mainScript": new, "json": json.dumps({"mainScript": new})})
    out(f"   HTTP {status}")
    return 0 if status in (200, 201, 302, 303) else 1


# ---------------------------------------------------------------- CLI

def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    def add(name, fn, help_, prod=True):
        sp = sub.add_parser(name, help=help_)
        if prod:
            sp.add_argument("--prod", action="store_true", help="dùng token Jenkins prod")
        sp.set_defaults(fn=fn)
        return sp

    sp = add("check-auth", cmd_check_auth, "kiểm tra token trong devops.env")
    sp.add_argument("--gitlab", action="store_true", help="GITLAB_PAT thay vì Jenkins")

    sp = add("findjobs", cmd_findjobs, "repo -> job URL trong folder env")
    sp.add_argument("env"), sp.add_argument("repos", nargs="+")
    sp = add("state", cmd_state, "trạng thái build khớp target (bỏ target = build mới nhất)")
    sp.add_argument("env"), sp.add_argument("repo"), sp.add_argument("target", nargs="?")
    sp = add("overview", cmd_overview, "lastBuild của mọi job trong folder env")
    sp.add_argument("env")
    sp = add("pending", cmd_pending, "build đang pause chờ approve")
    sp.add_argument("env", nargs="?")
    sp = add("inputs", cmd_inputs, "input đang chờ của 1 build ([] = không chờ)")
    sp.add_argument("build_url")
    sp = add("log", cmd_log, "consoleText của build")
    sp.add_argument("build_url"), sp.add_argument("--tail", type=int, default=80)
    sp.add_argument("--errors", action="store_true", help="chỉ dòng ERROR/FAILED/Exception/...")
    sp = add("watch", cmd_watch, "theo dõi repo:target tới khi xong")
    sp.add_argument("env"), sp.add_argument("specs", nargs="+", metavar="repo:target")
    sp.add_argument("--interval", type=int, default=180)
    sp.add_argument("--once", action="store_true", help="in trạng thái 1 lần rồi thoát (exit 3 = còn chạy)")
    sp = add("gate", cmd_gate, "kiểm tra env nguồn trước khi trigger (exit 1 nếu có repo chưa đạt)", prod=False)
    sp.add_argument("env", help="env ĐÍCH: SIT|PT|UAT|PREPROD|PROD")
    sp.add_argument("specs", nargs="+", metavar="repo[:ref]")

    sp = add("trigger", cmd_trigger, "GHI: buildWithParameters (không --yes = chỉ in kế hoạch)")
    sp.add_argument("env"), sp.add_argument("repo"), sp.add_argument("params", nargs="*", metavar="KEY=value")
    sp.add_argument("--yes", action="store_true", help="POST thật — chỉ sau khi user duyệt")
    sp = add("answer", cmd_answer, "GHI: approve (proceed) / reject (abort) input đang chờ")
    sp.add_argument("build_url"), sp.add_argument("action", choices=["proceed", "abort"])
    sp.add_argument("--input-id"), sp.add_argument("--param", action="append", default=[], metavar="NAME=VALUE")
    sp.add_argument("--yes", action="store_true", help="POST thật — chỉ sau khi user duyệt")
    sp = add("replay", cmd_replay, "GHI: Replay build đã xong, tắt stage --skip (không --yes, hay có --plan = chỉ in kế hoạch)")
    sp.add_argument("--build", required=True, metavar="BUILD_URL"), sp.add_argument("--skip", nargs="+", required=True, metavar="STAGE")
    sp.add_argument("--plan", action="store_true", help="chỉ in kế hoạch (diff mainScript, số build dự kiến), không POST")
    sp.add_argument("--yes", action="store_true", help="POST thật — chỉ sau khi user duyệt kế hoạch")
    sp = add("autoapprove", cmd_autoapprove, "GHI: chờ build mình vừa trigger pause rồi approve")
    sp.add_argument("build_urls", nargs="+")
    sp.add_argument("--once", action="store_true", help="kiểm tra 1 lượt rồi thoát (exit 3 = còn build chưa pause)")

    sp = add("glproj", cmd_glproj, "repo -> path_with_namespace", prod=False)
    sp.add_argument("repo")
    sp = add("commits", cmd_commits, "commit mới nhất của 1 ref", prod=False)
    sp.add_argument("repo"), sp.add_argument("--ref", default="main"), sp.add_argument("-n", type=int, default=10)
    sp = add("tags", cmd_tags, "tag mới nhất", prod=False)
    sp.add_argument("repo"), sp.add_argument("--search", help="vd ^v1.4"), sp.add_argument("-n", type=int, default=20)
    sp = add("sha", cmd_sha, "ref (branch/tag/sha) -> short sha", prod=False)
    sp.add_argument("repo"), sp.add_argument("ref"), sp.add_argument("--tags", action="store_true",
                                                                     help="kèm các tag trỏ vào commit")
    sp = add("compare", cmd_compare, "commit giữa 2 ref", prod=False)
    sp.add_argument("repo"), sp.add_argument("frm", metavar="from"), sp.add_argument("to")
    sp = add("gl", cmd_gl, "GitLab GET thô: api/v4/<path>", prod=False)
    sp.add_argument("path")

    a = p.parse_args()
    try:
        sys.exit(a.fn(a) or 0)
    except HttpError as e:
        if e.code == 401:
            key = "GITLAB_PAT" if e.url.startswith(cfg_url("GITLAB_URL")) else "JENKINS_NONPROD_TOKEN / JENKINS_PROD_TOKEN"
            die(f"HTTP 401 {e.url}: token sai hoặc hết hạn — tạo token mới, sửa {key} trong {ENV_FILE}.", 4)
        if e.code == 403:
            die(f"HTTP 403 {e.url}: token không có quyền với tài nguyên này — DỪNG, báo user.", 4)
        die(f"HTTP {e.code or '-'} {e.url}: {e.body}")
    except KeyboardInterrupt:
        sys.exit(130)
    except BrokenPipeError:  # output bị cắt (vd `| head`)
        sys.stderr.close()
        os._exit(0)


if __name__ == "__main__":
    main()

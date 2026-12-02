#!/usr/bin/env python3
"""argo — CLI cho skill `argo` (devops-tool): thao tác Argo CD cho danh sách repo theo env qua REST API.
Chỉ dùng Python stdlib (3.8+), chạy được trên macOS / Linux / Windows.

Env -> instance: dev/sit/uat/pt/preprod -> nonprod · prod -> prod

URL + token (cookie SSO argocd.token của chính user, sống ~1 giờ): đọc từ <devops-tool>/devops.env — user tự điền
  token, URL có sẵn; script tạo file mẫu nếu chưa có. ARGO_{NONPROD,PROD}_URL · ARGO_{NONPROD,PROD}_TOKEN.
  Biến môi trường cùng tên được ưu tiên hơn file. Kiểm tra: check-auth <env> (kèm thời gian còn lại)

Đọc:  check-auth · resolve · list · get · health-check · routes · check-urls
GHI:  sync · delete   -> không có --yes thì CHỈ in kế hoạch; --yes bắt buộc kèm --names (đúng danh sách đã duyệt)

Exit code: 0 OK · 1 lỗi / health-check FAIL · 2 chưa có token · 3 token hết hạn (401) · 4 thiếu quyền RBAC (403)
· 5 danh sách resource đã thay đổi so với lúc duyệt
"""
import argparse
import base64
import json
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

NONPROD_ENVS = ("dev", "sit", "uat", "pt", "preprod")
# Pod và Secret sinh lúc chạy (Secret do ExternalSecret operator tạo) -> không có trong managed-resources
TREE_KINDS = ("Pod", "Secret")

_CTX = ssl.create_default_context()
if os.environ.get("ARGOCD_INSECURE") == "1":   # chỉ khi instance dùng cert self-signed (tương đương curl -k)
    _CTX.check_hostname = False
    _CTX.verify_mode = ssl.CERT_NONE


def die(msg, code=1):
    print(f"[LỖI] {msg}", file=sys.stderr)
    sys.exit(code)


def out(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------- env / token

def instance_for_env(env):
    e = env.lower()
    if e == "prod":
        return "prod"
    if e in NONPROD_ENVS:
        return "nonprod"
    die(f"env không hợp lệ: {env} (dev|sit|uat|pt|preprod|prod)")


def base_url(env):
    return cfg_url(f"ARGO_{instance_for_env(env).upper()}_URL")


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


def token_key(inst):
    return f"ARGO_{inst.upper()}_TOKEN"


def guide(env, reason):
    inst = instance_for_env(env)
    guide_fill(token_key(inst), reason, [
        f"Token Argo CD {inst} là token SSO, hết hạn sau khoảng 1 giờ — hết hạn thì lấy lại theo các bước này.",
        f"1. Mở {base_url(env)} trên trình duyệt, đăng nhập SSO (Microsoft) như bình thường.",
        "   Mở DevTools (F12) -> tab Application (Safari/Firefox: Storage) -> Cookies -> chọn domain argocd",
        "   -> copy Value của cookie `argocd.token`. Nếu bị chia thành argocd.token, argocd.token-1, ...",
        "   thì nối các value theo thứ tự thành 1 chuỗi.",
    ], "<value cookie argocd.token>")


def jwt_exp(token):
    """exp (epoch) trong payload JWT — chỉ để báo thời gian còn lại, không verify."""
    try:
        part = token.split(".")[1]
        return int(json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))).get("exp"))
    except Exception:
        return None


def get_token(env):
    key = token_key(instance_for_env(env))
    tok = token(key)
    if not tok:
        guide(env, f"STATUS=NO_TOKEN — chưa điền {key} trong devops.env.")
        sys.exit(2)
    return tok


# ---------------------------------------------------------------- HTTP

def req(method, env, path, body=None):
    url = base_url(env) + path
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, method=method, headers={
        "Authorization": f"Bearer {get_token(env)}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, context=_CTX, timeout=60) as resp:
            raw = resp.read()
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        if e.code == 401:
            guide(env, f"STATUS=TOKEN_EXPIRED — HTTP 401: token Argo CD {instance_for_env(env)} sai hoặc đã hết hạn.")
            sys.exit(3)
        if e.code == 403:
            die(f"HTTP 403: thiếu quyền RBAC trên {urllib.parse.urlparse(url).netloc} ({method} {path.split('?')[0]})"
                " — không phải do hết hạn, DỪNG và báo user.", 4)
        die(f"HTTP {e.code} {method} {url}: {e.read().decode('utf-8', 'replace')[:500]}")
    except urllib.error.URLError as e:
        hint = " (cert self-signed? đặt ARGOCD_INSECURE=1)" if "CERTIFICATE" in str(e.reason).upper() else ""
        die(f"Không kết nối được {url}: {e.reason}{hint}")


_APPS = {}


def app_names(env):
    inst = instance_for_env(env)
    if inst not in _APPS:
        _, data = req("GET", env, "/api/v1/applications?fields=items.metadata.name")
        _APPS[inst] = [i["metadata"]["name"] for i in (data or {}).get("items") or []]
    return _APPS[inst]


def match_apps(names, env, repo):
    pat = re.compile(rf"^{re.escape(env.lower())}-.*{re.escape(repo)}$")
    return [n for n in names if pat.match(n)]


def resolve_app(env, repo):
    m = match_apps(app_names(env), env, repo)
    if not m:
        die(f"Không tìm thấy app cho repo '{repo}' env '{env}' (regex ^{env.lower()}-.*{repo}$).")
    if len(m) > 1:
        die(f"Repo '{repo}' khớp nhiều app — chọn thủ công (truyền đúng tên app làm repo):\n  " + "\n  ".join(m))
    return m[0]


def resources_of_kind(nodes, kind):
    return [n for n in nodes if n.get("kind") == kind]


def enumerate_kind(env, app, kind):
    a = urllib.parse.quote(app, safe="")
    if kind in TREE_KINDS:
        _, data = req("GET", env, f"/api/v1/applications/{a}/resource-tree")
        return resources_of_kind((data or {}).get("nodes") or [], kind)
    _, data = req("GET", env, f"/api/v1/applications/{a}/managed-resources")
    return resources_of_kind((data or {}).get("items") or [], kind)


def resource_query(app, r, kind, **extra):
    return urllib.parse.urlencode(dict({
        "name": app, "namespace": r.get("namespace", ""), "resourceName": r["name"],
        "version": r.get("version") or "v1", "kind": kind, "group": r.get("group", "")}, **extra))


def sync_payload(resources):
    return {"resources": [{"group": r.get("group", ""), "kind": r["kind"], "name": r["name"],
                           "namespace": r.get("namespace", "")} for r in resources]}


def extract_image_tag(image):
    name = image.rsplit("/", 1)[-1]
    return name.rsplit(":", 1)[-1] if ":" in name else None


def pod_passes(pod, tag):
    return ((pod.get("health") or {}).get("status") == "Healthy"
            and any(extract_image_tag(i) == tag for i in pod.get("images") or []))


def print_rows(headers, rows):
    w = [max([len(h)] + [len(str(r[i])) for r in rows]) for i, h in enumerate(headers)]
    out("  ".join(h.ljust(w[i]) for i, h in enumerate(headers)))
    for r in rows:
        out("  ".join(str(c).ljust(w[i]) for i, c in enumerate(r)))
    if not rows:
        out("(không có resource nào)")


# ---------------------------------------------------------------- commands

def cmd_check_auth(a):
    _, info = req("GET", a.env, "/api/v1/session/userinfo")
    if not (info or {}).get("loggedIn"):
        guide(a.env, f"STATUS=TOKEN_EXPIRED — Argo CD {instance_for_env(a.env)} báo chưa đăng nhập.")
        sys.exit(3)
    exp = jwt_exp(get_token(a.env))
    left = f" token còn ~{max(0, (exp - int(time.time())) // 60)} phút" if exp else ""
    out(f"STATUS=OK argocd={base_url(a.env)} user={info.get('username')}{left}")


def cmd_resolve(a):
    for repo in a.repos:
        out(f"{repo}\t{resolve_app(a.env, repo)}")


def cmd_list(a):
    rows = []
    for repo in a.repos:
        app = resolve_app(a.env, repo)
        rows += [(app, r.get("namespace", ""), r.get("kind"), r.get("name"),
                  (r.get("health") or {}).get("status", "")) for r in enumerate_kind(a.env, app, a.kind)]
    print_rows(["APP", "NAMESPACE", "KIND", "NAME", "HEALTH"], rows)


def cmd_get(a):
    for repo in a.repos:
        app = resolve_app(a.env, repo)
        for r in enumerate_kind(a.env, app, a.kind):
            _, manifest = req("GET", a.env, f"/api/v1/applications/{urllib.parse.quote(app, safe='')}/resource?"
                              + resource_query(app, r, a.kind, appNamespace=""))
            out(f"### {app} / {a.kind} / {r['name']}")
            out(json.dumps(manifest, indent=2, ensure_ascii=False))


def _write_targets(a, verb):
    """In kế hoạch [SYNC]/[DELETE]. Với --yes: chỉ giữ resource có tên trong --names, báo lệch so với lúc duyệt."""
    if a.yes and not a.names:
        die("--yes phải kèm --names <đúng danh sách tên resource user đã duyệt>.")
    targets, names_now = [], []
    for repo in a.repos:
        app = resolve_app(a.env, repo)
        res = enumerate_kind(a.env, app, a.kind)
        targets.append((app, res))
        names_now += [r["name"] for r in res]
    if a.yes:
        approved = [n.strip() for n in a.names.split(",") if n.strip()]
        missing = [n for n in approved if n not in names_now]
        extra = [n for n in names_now if n not in approved]
        if missing:
            die(f"Resource đã duyệt không còn tồn tại: {', '.join(missing)} — chạy lại không --yes và trình user"
                " danh sách mới.", 5)
        if extra:
            out(f"(bỏ qua {len(extra)} resource không nằm trong danh sách đã duyệt: {', '.join(extra)})")
        targets = [(app, [r for r in res if r["name"] in approved]) for app, res in targets]
    for app, res in targets:
        for r in res:
            out(f"[{verb}] {app}  {r.get('namespace', '')}  {a.kind}  {r['name']}")
    if not any(res for _, res in targets):
        out("(không có resource nào)")
    if not a.yes:
        joined = ",".join(n for _, res in targets for n in (r["name"] for r in res))
        out(f"\n(kế hoạch — CHƯA {verb}). Sau khi user duyệt, chạy lại đúng lệnh này kèm: --yes --names {joined}")
        return None
    return targets


def cmd_sync(a):
    targets = _write_targets(a, "SYNC")
    for app, res in targets or []:
        if res:
            status, _ = req("POST", a.env, f"/api/v1/applications/{urllib.parse.quote(app, safe='')}/sync",
                            sync_payload(res))
            out(f"{app}: sync HTTP {status}")


def cmd_delete(a):
    targets = _write_targets(a, "DELETE")
    for app, res in targets or []:
        for r in res:
            status, _ = req("DELETE", a.env, f"/api/v1/applications/{urllib.parse.quote(app, safe='')}/resource?"
                            + resource_query(app, r, a.kind, force="false", orphan="false"))
            out(f"{app}/{r['name']}: delete HTTP {status}")


def cmd_health_check(a):
    rows, failed = [], False
    for pair in a.pairs:
        repo, _, tag = pair.rpartition(":")
        if not repo or not tag:
            die(f"Sai định dạng, cần repo:imageTag — nhận '{pair}'")
        app = resolve_app(a.env, repo)
        pods = enumerate_kind(a.env, app, "Pod")
        ok = [p for p in pods if pod_passes(p, tag)]
        failed |= not ok
        seen = sorted({extract_image_tag(i) or "?" for p in pods for i in p.get("images") or []})
        rows.append((repo, ok[0]["name"] if ok else "-", tag, "PASS" if ok else "FAIL",
                     f"{len(ok)}/{len(pods)} pod Healthy đúng tag" + ("" if ok else f"; tag đang chạy: {','.join(seen) or '-'}")))
    print_rows(["REPO", "POD", "IMAGE_TAG", "RESULT", "DETAIL"], rows)
    return 1 if failed else 0


# ---------------------------------------------------------------- network: svc nội bộ / httproute
# Quy ước gọi giữa service:
#   cùng namespace  -> svc nội bộ  http://<svc>.<namespace>.svc.cluster.local:<port>/<context_path>
#   khác namespace  -> httproute   http://<httproute.spec.hostnames>/<context_path>
# context_path = PathPrefix trong HTTPRoute trỏ về Service đó.

SVC_HOST = re.compile(r"^([a-z0-9](?:[-a-z0-9]*[a-z0-9])?)\.([a-z0-9](?:[-a-z0-9]*[a-z0-9])?)\.svc(?:\.cluster\.local)?$")
URL_RE = re.compile(r"https?://[^\s,;\"'<>()\[\]{}]+")


def _live(item):
    try:
        return json.loads(item.get("liveState") or "null") or {}
    except ValueError:
        return {}


def path_match(path, prefix):
    """PathPrefix theo chuẩn Gateway API: khớp theo từng segment."""
    path, prefix = path or "/", (prefix or "/").rstrip("/")
    return not prefix or path == prefix or path.startswith(prefix + "/")


def safe_url(u):
    """Chỉ giữ scheme://host[:port]/path — bỏ user:pass@, query, fragment (có thể chứa secret)."""
    p = urllib.parse.urlsplit(u)
    try:
        port = f":{p.port}" if p.port else ""
    except ValueError:
        port = ""
    return f"{p.scheme}://{p.hostname or ''}{port}{p.path}"


def route_problems(obj):
    """Lỗi trạng thái HTTPRoute — chỉ xét parentRef đang khai báo trong spec (bỏ qua status của parent cũ)."""
    ns = (obj.get("metadata") or {}).get("namespace")
    want = {((r.get("namespace") or ns), r.get("name"), r.get("sectionName"))
            for r in (obj.get("spec") or {}).get("parentRefs") or []}
    seen, probs = set(), []
    for ps in (obj.get("status") or {}).get("parents") or []:
        r = ps.get("parentRef") or {}
        key = ((r.get("namespace") or ns), r.get("name"), r.get("sectionName"))
        if key not in want:
            continue
        seen.add(key)
        for c in ps.get("conditions") or []:
            if c.get("type") in ("Accepted", "ResolvedRefs") and c.get("status") != "True":
                probs.append(f"{c.get('type')}={c.get('status')} ({c.get('reason')}) tại gateway {key[1]}/{key[2]}")
    probs += [f"gateway {k[1]}/{k[2]} chưa nhận route (không có status)" for k in sorted(want - seen, key=str)]
    return probs


class Net:
    """Chỉ mục Service + HTTPRoute của các app trong env, đọc từ managed-resources (liveState)."""

    def __init__(self, env, apps=None):
        from concurrent.futures import ThreadPoolExecutor
        self.env = env
        self.svcs = {}       # (ns, name) -> {"app", "ports"}
        self.routes = []     # {"app", "ns", "name", "hosts", "rules": [(prefix, svc_ns, svc_name, port)], "probs"}
        self.app_ns = {}     # app -> namespace của Service/Deployment
        self._pods = {}
        apps = apps or [n for n in app_names(env) if n.startswith(env.lower() + "-")]

        def load(app):
            _, d = req("GET", env, f"/api/v1/applications/{urllib.parse.quote(app, safe='')}/managed-resources")
            return app, (d or {}).get("items") or []

        with ThreadPoolExecutor(8) as ex:
            loaded = list(ex.map(load, apps))
        for app, items in loaded:
            for it in items:
                kind, ns, obj = it.get("kind"), it.get("namespace"), _live(it)
                if kind in ("Service", "Deployment") and ns:
                    self.app_ns.setdefault(app, ns)
                if kind == "Service":
                    ports = [p.get("port") for p in (obj.get("spec") or {}).get("ports") or []]
                    self.svcs[(ns, it.get("name"))] = {"app": app, "ports": ports}
                elif kind == "HTTPRoute":
                    spec = obj.get("spec") or {}
                    rules = []
                    for r in spec.get("rules") or []:
                        backs = [(b.get("namespace") or ns, b.get("name"), b.get("port"))
                                 for b in r.get("backendRefs") or [] if (b.get("kind") or "Service") == "Service"]
                        for m in r.get("matches") or [{"path": {"value": "/"}}]:
                            pref = ((m.get("path") or {}).get("value")) or "/"
                            rules += [(pref,) + b for b in backs]
                    self.routes.append({"app": app, "ns": ns, "name": it.get("name"),
                                        "hosts": spec.get("hostnames") or [], "rules": rules,
                                        "probs": route_problems(obj)})

    def prefixes_of(self, ns, svc):
        return sorted({r[0] for rt in self.routes for r in rt["rules"] if (r[1], r[2]) == (ns, svc)})

    def routes_of(self, ns, svc):
        """[(url, route, prefix)] của các HTTPRoute trỏ về Service."""
        res = []
        for rt in self.routes:
            for pref, sns, sname, _ in rt["rules"]:
                if (sns, sname) == (ns, svc):
                    res += [(f"http://{h}{pref.rstrip('/')}", rt, pref) for h in rt["hosts"]]
        return res

    def pods(self, app):
        if app not in self._pods:
            ps = enumerate_kind(self.env, app, "Pod")
            self._pods[app] = (sum((p.get("health") or {}).get("status") == "Healthy" for p in ps), len(ps))
        return self._pods[app]

    def svc_url(self, ns, svc, port, prefix=""):
        return f"http://{svc}.{ns}.svc.cluster.local:{port}{(prefix or '').rstrip('/')}"

    def check(self, url, caller_ns=None):
        """-> (RESULT, target, detail). RESULT: OK | WARN | FAIL | SKIP (không phải svc/httproute trên Argo)."""
        p = urllib.parse.urlsplit(url)
        host, path = (p.hostname or "").lower(), p.path or ""
        try:
            port = p.port or (443 if p.scheme == "https" else 80)
        except ValueError:
            return "FAIL", "-", "port không hợp lệ"
        warns = []
        if host in ("localhost", "127.0.0.1", "0.0.0.0", "::1") or host.endswith(".localhost"):
            return "WARN", host, ("trỏ về localhost: service gọi URL này sẽ gọi vào chính pod của nó; nếu là URL redirect"
                                  " cho trình duyệt (return/callback) thì người dùng bị đưa về máy của họ")
        m = SVC_HOST.match(host)
        if m:
            name, ns = m.group(1), m.group(2)
            svc = self.svcs.get((ns, name))
            if not svc:
                other = [k[0] for k in self.svcs if k[1] == name]
                return "FAIL", f"svc {name}", f"không có Service {name} trong namespace {ns}" + (
                    f" (có ở namespace: {', '.join(other)})" if other else "")
            if port not in svc["ports"]:
                return "FAIL", f"svc {name}", f"port {port} không khớp Service (port: {svc['ports']})"
            prefs = [x for x in self.prefixes_of(ns, name) if x != "/"]
            if prefs and not any(path_match(path, x) for x in prefs):
                return "FAIL", f"svc {name}", (f"context path '{path or '/'}' không khớp PathPrefix của service "
                                                f"({', '.join(prefs)}) — đúng: {self.svc_url(ns, name, port, prefs[0])}")
            if not prefs:
                warns.append("không có HTTPRoute để đối chiếu context path")
            if caller_ns and caller_ns != ns:
                alt = [u for u, _, _ in self.routes_of(ns, name)]
                warns.append(f"khác namespace (caller ở {caller_ns}) — quy ước dùng httproute"
                             + (f": {alt[0]}" if alt else " (service chưa có HTTPRoute)"))
            ok, total = self.pods(svc["app"])
            if not ok:
                return "FAIL", f"svc {name}", f"không có pod Healthy ({ok}/{total})"
            return ("WARN" if warns else "OK"), f"svc {name}", "; ".join(warns + [f"pod Healthy {ok}/{total}"])
        cands = [rt for rt in self.routes if host in [h.lower() for h in rt["hosts"]]]
        if not cands:
            return "SKIP", host, "không phải svc nội bộ / httproute trên Argo"
        best = None
        for rt in cands:
            for rule in rt["rules"]:
                if path_match(path, rule[0]) and (best is None or len(rule[0]) > len(best[1][0])):
                    best = (rt, rule)
        if not best:
            prefs = sorted({r[0] for rt in cands for r in rt["rules"]})
            return "FAIL", host, f"hostname có HTTPRoute nhưng không PathPrefix nào khớp '{path or '/'}' ({len(prefs)} prefix trên host)"
        rt, (pref, sns, sname, sport) = best
        target = f"route {rt['name']} -> svc {sname}"
        if pref in ("", "/"):
            warns.append("chỉ khớp PathPrefix '/' (catch-all) — kiểm tra lại context path")
        if rt["probs"]:
            return "FAIL", target, "; ".join(rt["probs"])
        svc = self.svcs.get((sns, sname))
        if not svc:
            return "FAIL", target, f"backend Service {sns}/{sname} không tồn tại"
        if sport and sport not in svc["ports"]:
            return "FAIL", target, f"backendRef port {sport} không khớp Service (port: {svc['ports']})"
        if caller_ns and caller_ns == sns:
            warns.append(f"cùng namespace {sns} — quy ước dùng svc nội bộ: {self.svc_url(sns, sname, sport or svc['ports'][0], pref)}")
        ok, total = self.pods(svc["app"])
        if not ok:
            return "FAIL", target, f"không có pod Healthy ({ok}/{total})"
        return ("WARN" if warns else "OK"), target, "; ".join(warns + [f"pod Healthy {ok}/{total}"])


def probe(url, timeout=8):
    """Gọi thử URL httproute từ máy này (GET, theo redirect http->https). -> (ok|None, mô tả)."""
    r = urllib.request.Request(url, method="GET", headers={"User-Agent": "devops-tool-argo-probe"})
    try:
        with urllib.request.urlopen(r, context=_CTX, timeout=timeout) as resp:
            return True, f"HTTP {resp.status}"
    except urllib.error.HTTPError as e:
        body = e.read(512).decode("utf-8", "replace")
        if e.code == 404 and not e.headers.get("Content-Type") and not body.strip():
            return False, "HTTP 404 từ gateway (không có route cho path)"
        if e.code == 503 and "no healthy upstream" in body:
            return False, "HTTP 503 no healthy upstream (backend không có pod sẵn sàng)"
        return True, f"HTTP {e.code} từ backend"
    except Exception as e:  # DNS / timeout / TLS: máy này không vào được mạng nội bộ
        return None, f"không gọi được từ máy này ({getattr(e, 'reason', e)})"


def iter_strings(v, path=""):
    if isinstance(v, dict):
        for k, x in v.items():
            yield from iter_strings(x, f"{path}.{k}" if path else str(k))
    elif isinstance(v, list):
        for i, x in enumerate(v):
            yield from iter_strings(x, f"{path}[{i}]")
    elif isinstance(v, str):
        yield path, v


def leaf_service(secret_key, env):
    k = secret_key.strip("/")
    return k.rsplit("/", 1)[-1] if "/" in k else k[len(env) + 1:] if k.startswith(env + "-") else k


def caller_app(names, secret_key, env):
    """secret_key -> app Argo của service. Khớp nhiều app (vd conversation / eaw-conversation) -> ưu tiên
    <env>-<segment trong key>-<service> (vd sit/mp/agentic-development/x -> sit-agentic-development-x)."""
    svc = leaf_service(secret_key, env)
    cands = [n for n in match_apps(names, env, svc) if n == f"{env}-{svc}" or n.endswith("-" + svc)]
    if len(cands) <= 1:
        return cands[0] if cands else None
    for seg in secret_key.strip("/").split("/")[1:-1]:
        if f"{env}-{seg}-{svc}" in cands:
            return f"{env}-{seg}-{svc}"
    return None


def cmd_routes(a):
    apps = [resolve_app(a.env, r) for r in a.repos]
    net = Net(a.env, apps)
    for app in apps:
        svcs = [(ns, n) for (ns, n), s in net.svcs.items() if s["app"] == app]
        ok, total = net.pods(app)
        out(f"== {app}  (namespace {net.app_ns.get(app, '?')}, pod Healthy {ok}/{total})")
        if not svcs:
            out("   (app không có Service)")
        for ns, n in svcs:
            prefs = [x for x in net.prefixes_of(ns, n) if x != "/"] or [""]
            for port in net.svcs[(ns, n)]["ports"]:
                for pref in prefs:
                    out(f"   svc    {net.svc_url(ns, n, port, pref)}    # gọi từ cùng namespace {ns}")
            for url, rt, _ in net.routes_of(ns, n):
                out(f"   route  {url}    # gọi từ namespace khác"
                    + (f"  ⚠️ {'; '.join(rt['probs'])}" if rt["probs"] else "  [Accepted]"))
        if svcs and not any(net.routes_of(ns, n) for ns, n in svcs):
            out("   (không có HTTPRoute — service ở namespace khác chưa gọi được qua gateway)")


def cmd_check_urls(a):
    try:
        with open(a.file, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError) as e:
        die(f"Không đọc được {a.file}: {e}")
    if isinstance(data, dict):
        data = [{"secret_key": k, "secret_value": v} for k, v in data.items()]
    only = {k.strip() for k in (a.keys or "").split(",") if k.strip()}
    items = [d for d in data if not only or d.get("secret_key") in only]
    out(f"Đọc Service/HTTPRoute của mọi app {a.env} trên Argo...")
    net = Net(a.env)
    names = list(net.app_ns)
    count = {"OK": 0, "WARN": 0, "FAIL": 0, "SKIP": 0}
    for d in items:
        key = d.get("secret_key", "?")
        caller = caller_app(names, key, a.env.lower())
        cns = net.app_ns.get(caller) if caller else None
        rows = []
        for field, s in iter_strings(d.get("secret_value")):
            for u in URL_RE.findall(s):
                u = u.rstrip(".")
                res, target, detail = net.check(u, cns)
                if a.probe and target.startswith("route "):     # chỉ URL httproute gọi được từ ngoài cluster
                    okp, msg = probe(u)
                    detail += f"; probe: {msg}"
                    if okp is False:
                        res = "FAIL"
                count[res] += 1
                if res == "SKIP":
                    rows.append((res, field, urllib.parse.urlsplit(u).hostname or "?", detail))
                else:
                    rows.append((res, field, f"{safe_url(u)}  ->  {target}", detail))
        if not any(r[0] != "SKIP" or a.show_skip for r in rows):
            continue
        out(f"\n== {key}  (caller: {caller or 'không thấy app trên Argo'}{', namespace ' + cns if cns else ''})")
        order = {"FAIL": 0, "WARN": 1, "OK": 2, "SKIP": 3}
        for res, field, what, detail in sorted(rows, key=lambda r: (order[r[0]], r[1])):
            if res == "SKIP" and not a.show_skip:
                continue
            out(f"  {res:<4}  {field}  {what}\n        {detail}")
    out(f"\nTổng: OK={count['OK']} WARN={count['WARN']} FAIL={count['FAIL']} "
        f"SKIP={count['SKIP']} (URL ngoài Argo{'' if a.show_skip else ', xem bằng --show-skip'})")
    return 1 if count["FAIL"] else 0


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    def add(name, fn, help_):
        sp = sub.add_parser(name, help=help_)
        sp.add_argument("env", help="dev|sit|uat|pt|preprod|prod")
        sp.set_defaults(fn=fn)
        return sp

    add("check-auth", cmd_check_auth, "kiểm tra token trong devops.env")
    add("resolve", cmd_resolve, "repo -> tên app").add_argument("repos", nargs="+")
    for name, fn, h in (("list", cmd_list, "liệt kê resource theo kind"),
                        ("get", cmd_get, "manifest resource theo kind"),
                        ("sync", cmd_sync, "GHI: sync resource-scoped (không --yes = kế hoạch)"),
                        ("delete", cmd_delete, "GHI: xoá resource (không --yes = kế hoạch)")):
        sp = add(name, fn, h)
        sp.add_argument("--kind", required=True, help="vd Service, HTTPRoute, Deployment, ExternalSecret, Pod, Secret")
        sp.add_argument("repos", nargs="+")
        if name in ("sync", "delete"):
            sp.add_argument("--yes", action="store_true", help="thực thi — chỉ sau khi user duyệt")
            sp.add_argument("--names", help="tên resource đã được duyệt, phân cách bằng dấu phẩy (bắt buộc với --yes)")
    add("health-check", cmd_health_check, "có pod Healthy chạy đúng image tag?").add_argument(
        "pairs", nargs="+", metavar="repo:imageTag")
    add("routes", cmd_routes, "URL svc nội bộ + URL httproute đúng của service").add_argument("repos", nargs="+")
    sp = add("check-urls", cmd_check_urls, "đối chiếu URL trong file config/secret với Service/HTTPRoute trên Argo")
    sp.add_argument("--file", required=True, help="JSON output của aws-sm fetch ([{secret_key, secret_value}])")
    sp.add_argument("--keys", help="chỉ kiểm tra các secret_key này (phân cách bằng dấu phẩy)")
    sp.add_argument("--probe", action="store_true", help="gọi thử URL httproute qua gateway từ máy này")
    sp.add_argument("--show-skip", action="store_true", help="in cả URL không thuộc Argo (chỉ in hostname)")

    a = p.parse_args()
    try:
        sys.exit(a.fn(a) or 0)
    except KeyboardInterrupt:
        sys.exit(130)
    except BrokenPipeError:  # output bị cắt (vd `| head`)
        sys.stderr.close()
        os._exit(0)


if __name__ == "__main__":
    main()

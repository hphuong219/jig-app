#!/usr/bin/env python3
"""to_chuc.py — địa chỉ của tổ chức: Jenkins, GitLab, Argo CD, trang đăng nhập AWS (FR-84, AC-171). Chỉ thư viện chuẩn: cầu, skill con,
argo_sso, cai_dat đều nhập được. export_env() còn đặt token từ Keychain cho tiến trình con (FR-100).

Thứ tự lấy một địa chỉ, đọc lại mỗi lần gọi để Save ở Setup có hiệu lực ngay, không phải mở lại app:
  1. biến môi trường của ô (test và người dùng đặt bằng biến vẫn thắng, không kiểm dạng để test trỏ được http://127.0.0.1)
  2. giá trị đặt ở Setup, lưu ở CAU_TO_CHUC_TEP (mặc định ~/.config/fa-cau/to-chuc.json); dòng sai dạng trong tệp bị bỏ
  3. dòng URL trong devops.env của skill (GITLAB_URL, JENKINS_NONPROD_URL, ARGO_NONPROD_URL…), chỉ khi đúng dạng
  4. mặc định của AEH
Skill đọc GITLAB_URL, JENKINS_NONPROD_URL, ARGO_NONPROD_URL từ biến trước devops.env: tiến trình con gọi export_env() lúc khởi động,
nên skill dùng đúng địa chỉ Setup đang hiện. Check chỉ GET không token, không cookie, không theo chuyển hướng, hạn 5 s.
"""
from __future__ import annotations

import http.client
import json
import os
import re
import socket
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import keychain  # chỉ thư viện chuẩn, như tệp này

# ten: nhãn, biến môi trường (biến đầu là tên ghi ở Setup khi đặt cả hai), mặc định, có được có đường sau tên máy không, đường đọc nhẹ của Check
FIELDS = {
    "jenkins": {"nhan": "Jenkins URL", "env": ("JENKINS_NONPROD_URL",), "mac_dinh": "https://jenkins.nonprod.tooling.systematicfunctions.com", "duong": False,
                "kiem": "/api/json", "ten": "Jenkins"},
    "gitlab": {"nhan": "GitLab URL", "env": ("GITLAB_URL",), "mac_dinh": "https://gitlab.devops.systematicfunctions.com", "duong": False,
               "kiem": "/api/v4/version", "ten": "GitLab"},
    "argo": {"nhan": "Argo URL", "env": ("ARGO_URL", "ARGO_NONPROD_URL"), "mac_dinh": "https://argocd.int.nonprod.tooling.authenticeducationhub.com", "duong": False,
             "kiem": "/api/v1/settings", "ten": "Argo CD"},
    # FR-122, FR-172: Jenkins, Argo của PROD ở địa chỉ riêng. Mặc định rỗng là Not set: env PROD không dùng địa chỉ nonprod (góp ý §0.3).
    "jenkins_prod": {"nhan": "Jenkins PROD URL", "env": ("JENKINS_PROD_URL",), "mac_dinh": "", "duong": False, "kiem": "/api/json", "ten": "Jenkins", "chung": "jenkins"},
    "argo_prod": {"nhan": "Argo PROD URL", "env": ("ARGO_PROD_URL",), "mac_dinh": "", "duong": False, "kiem": "/api/v1/settings", "ten": "Argo CD", "chung": "argo"},
    "aws": {"nhan": "AWS access portal URL", "env": ("AWS_SSO_START_URL",), "mac_dinh": "https://identitycenter.amazonaws.com/ssoins-722335c2fecafee3", "duong": True,
            "kiem": "", "ten": "AWS access portal"},
}
# biến skill đọc cho từng ô: tiến trình con đặt các biến này trước khi nhập skill
SKILL_ENV = {"jenkins": ("JENKINS_NONPROD_URL",), "gitlab": ("GITLAB_URL",), "argo": ("ARGO_URL", "ARGO_NONPROD_URL"), "aws": ("AWS_SSO_START_URL",),
             "jenkins_prod": ("JENKINS_PROD_URL",), "argo_prod": ("ARGO_PROD_URL",)}
CHECK_TIMEOUT = 4.0  # cả lần Check, gồm phân giải tên: Setup phải có câu trả lời trong 5 s
MAX_LEN = 300
HOST_RE = re.compile(r"^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$")
SEGMENT_RE = re.compile(r"^[A-Za-z0-9._~-]+$")
_lock = threading.Lock()


def file() -> Path:
    return Path(os.environ.get("CAU_TO_CHUC_TEP", "~/.config/fa-cau/to-chuc.json")).expanduser()


def normalize(name: str, text: str) -> tuple[str, str]:
    """(địa chỉ chuẩn, câu lỗi). Chỉ nhận https:// có tên máy; Jenkins, GitLab, Argo không có đường sau tên máy; không ?, không khoảng trắng.
    Khoảng trắng hai đầu (dán thừa) được bỏ, khoảng trắng ở giữa là sai."""
    f = FIELDS[name]
    t = str(text or "").strip()
    if not t:
        return "", ""
    if len(t) > MAX_LEN:
        return "", "This address is too long."
    if re.search(r"[\s\x00-\x1f\x7f]", t):
        return "", "Remove the spaces from the address."
    try:
        u = urllib.parse.urlsplit(t)
        port = u.port
    except ValueError:
        return "", "This is not a valid address."
    if u.scheme.lower() != "https":
        return "", "Use an address that starts with https://."
    if "@" in u.netloc:
        return "", "Leave the user name and password out of the address."
    host = (u.hostname or "").lower()
    if not HOST_RE.match(host):
        return "", "Enter a host name after https://, for example https://jenkins.example.com."
    base = "https://" + host + (f":{port}" if port else "")
    if u.query or (u.fragment and u.fragment.strip("/")) or t.endswith("?"):
        return "", f"Leave out the part after ? or #: {base}{u.path.rstrip('/')}"
    path = u.path.rstrip("/")
    if path and not f["duong"]:
        return "", f"Leave out the path after the host name: {base}"
    if path and not all(SEGMENT_RE.match(s) for s in path.split("/")[1:]):
        return "", "The path of this address has characters Jig does not accept."
    return base + path, ""


def read() -> dict:
    """Giá trị đặt ở Setup. Dòng sai dạng (sửa tay tệp) bị bỏ, không bao giờ tới chỗ dùng."""
    try:
        d = json.loads(file().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    if not isinstance(d, dict):
        return {}
    out = {}
    for k, v in d.items():
        if k in FIELDS and isinstance(v, dict) and isinstance(v.get("url"), str):
            u, err = normalize(k, v["url"])
            if u and not err:
                out[k] = u
    return out


def _write(d: dict) -> None:
    f = file()
    f.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = f.with_name(f"{f.name}.{os.getpid()}.{threading.get_ident()}.tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as w:
        json.dump(d, w, ensure_ascii=False, indent=1, sort_keys=True)
    tmp.replace(f)


def env_var(name: str) -> tuple[str, str]:
    """(biến, giá trị) của biến môi trường đang đặt cho ô, hay ('', '')."""
    for k in FIELDS[name]["env"]:
        v = (os.environ.get(k) or "").strip()
        if v:
            return k, v.rstrip("/")
    return "", ""


# dòng của devops.env (cấu hình skill) cho từng ô, theo thứ tự ưu tiên; chỉ đọc đúng các khoá này, không đọc token
DEVOPS_ENV_KEYS = {"jenkins": ("JENKINS_NONPROD_URL",), "gitlab": ("GITLAB_URL",), "argo": ("ARGO_NONPROD_URL", "ARGO_URL"), "aws": ("AWS_SSO_START_URL",),
                   "jenkins_prod": ("JENKINS_PROD_URL",), "argo_prod": ("ARGO_PROD_URL",)}


def devops_env_file() -> Path:
    """Cùng chỗ skill đọc: DEVOPS_TOOL_HOME do jig_cfg đặt cho cầu và mọi tiến trình con."""
    home = os.environ.get("DEVOPS_TOOL_HOME")
    if not home:
        import jig_cfg  # noqa: F401  # đặt DEVOPS_TOOL_HOME theo máy (bản cũ ở Documents, bản mới trong Application Support)
        home = os.environ.get("DEVOPS_TOOL_HOME", "")
    return Path(home).expanduser() / "devops.env"


def devops_env() -> dict:
    """{ô: địa chỉ} từ devops.env, đọc theo luật của skill (bỏ #, export, dấu nháy). Chỉ giữ khoá URL ở trên; dòng sai dạng bị bỏ.
    Không trả, không ghi, không in giá trị nào khác của tệp này."""
    want = {k: n for n, keys in DEVOPS_ENV_KEYS.items() for k in keys}
    got: dict = {}
    try:
        lines = devops_env_file().read_text(encoding="utf-8-sig").splitlines()
    except (OSError, ValueError):
        return {}
    for line in lines:
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, _, v = line.partition("=")
        k = k.strip()
        if k.startswith("export "):
            k = k[7:].strip()
        if k not in want:
            continue
        v = v.strip()
        if len(v) >= 2 and v[0] == v[-1] and v[0] in "'\"":
            v = v[1:-1]
        got[k] = v
    out = {}
    for n, keys in DEVOPS_ENV_KEYS.items():
        for k in keys:
            u, err = normalize(n, got.get(k, ""))
            if u and not err:
                out[n] = (u, k)
                break
    return out


def fallback(name: str, dev: dict | None = None) -> tuple[str, str, str]:
    """Địa chỉ khi Setup không đặt: dòng devops.env, rồi mặc định."""
    d = (devops_env() if dev is None else dev).get(name)
    return (d[0], "devops-env", d[1]) if d else (FIELDS[name]["mac_dinh"], "mac-dinh", "")


def locate(name: str, dev: dict | None = None) -> tuple[str, str, str]:
    """(địa chỉ, nguồn, biến). Nguồn: env (biến của tiến trình), nguoi-dung (đặt ở Setup), devops-env (dòng trong devops.env), mac-dinh."""
    k, v = env_var(name)
    if k:
        return v, "env", k
    saved = read().get(name)
    if saved:
        return saved, "nguoi-dung", ""
    return fallback(name, dev)


def url(name: str) -> str:
    return locate(name)[0]


PREPROD_KEY = "preprod_uses"  # FR-172: Setup › General › PREPROD uses: cụm của PREPROD (mặc định NON-PROD)
CLUSTERS = ("nonprod", "prod")
NOT_SET = "Not set"


def preprod_uses() -> str:
    """Cụm PREPROD dùng: 'prod' hay 'nonprod' (mặc định). Biến JIG_PREPROD_USES thắng tệp, như địa chỉ."""
    v = (os.environ.get("JIG_PREPROD_USES") or "").strip().lower()
    if v in CLUSTERS:
        return v
    try:
        d = json.loads(file().read_text(encoding="utf-8"))
        v = (d.get(PREPROD_KEY) or {}).get("cum") if isinstance(d, dict) and isinstance(d.get(PREPROD_KEY), dict) else ""
    except (OSError, ValueError):
        v = ""
    return v if v in CLUSTERS else "nonprod"


def set_preprod_uses(which: str) -> dict:
    """Lưu lựa chọn PREPROD uses của Setup › General (FR-210). Chỉ 'prod' hay 'nonprod'."""
    if which not in CLUSTERS:
        return {"loi": "PREPROD uses NON-PROD or PROD."}
    with _lock:
        try:
            d = json.loads(file().read_text(encoding="utf-8"))
            d = d if isinstance(d, dict) else {}
        except (OSError, ValueError):
            d = {}
        d[PREPROD_KEY] = {"cum": which, "luc": int(time.time())}
        try:
            _write(d)
        except OSError:
            return {"loi": "Jig could not write its settings file."}
    return {"ok": True, PREPROD_KEY: which}


def cluster(env: str) -> str:
    """FR-122, FR-172: cụm của một env. PROD là prod; PREPROD theo PREPROD uses (mặc định nonprod); SIT, PT, UAT và env khác là nonprod."""
    e = str(env or "").strip().upper()
    if e == "PROD":
        return "prod"
    return preprod_uses() if e == "PREPROD" else "nonprod"


def cluster_url(service: str, which: str) -> str:
    """Địa chỉ Jenkins hay Argo của một cụm. FR-172: cụm prod chưa đặt địa chỉ riêng thì RỖNG (Not set), không dùng địa chỉ nonprod như 1.22."""
    return url(service + "_prod") if which == "prod" else url(service)


def cluster_state(service: str, env: str) -> dict:
    """Cụm, địa chỉ của env cho trang (không token): {cum, url, not_set, chu}. Env của cụm prod chưa có địa chỉ: not_set và câu dẫn về Setup › General."""
    which = cluster(env)
    u = cluster_url(service, which)
    return {"cum": which, "url": u, "not_set": not u,
            "chu": "" if u else f"{FIELDS[service + '_prod']['nhan']}: {NOT_SET}. Add it in Setup › General. {str(env).upper()} uses the PROD cluster, so nothing was sent."}


def rows() -> list[dict]:
    saved, dev = read(), devops_env()
    out = []
    for n, f in FIELDS.items():
        u, src, var = locate(n, dev)
        # mac_dinh: chỗ ô trống sẽ về (dòng devops.env hay mặc định), để trang ghi đúng placeholder
        fb = fallback(n, dev)
        out.append({"ten": n, "nhan": f["nhan"], "url": u, "nguon": src, "bien": var or f["env"][0], "mac_dinh": fb[0], "ve_nguon": fb[1], "luu": saved.get(n, ""),
                    **({"chung": locate(f["chung"], dev)[0], "not_set": not u} if f.get("chung") else {})})  # FR-172: ô PROD trống là Not set (chung chỉ để so, không dùng)
    return out


def save(values: dict) -> dict:
    """Lưu các ô gửi lên. Ô trống về dòng devops.env, không có thì mặc định. Một ô sai thì báo đúng ô đó và không lưu ô nào. Ô đang đặt bằng biến môi trường thì bỏ qua."""
    if not isinstance(values, dict):
        return {"loi": "Nothing to save."}
    wrong, new = {}, {}
    for n, v in values.items():
        if n not in FIELDS or env_var(n)[0]:
            continue
        u, err = normalize(n, v if isinstance(v, str) else "")
        if err:
            wrong[n] = err
        else:
            new[n] = u
    if wrong:
        return {"loi": "Fix the marked address" + ("es" if len(wrong) > 1 else "") + ". Nothing was saved.", "hang": wrong}
    with _lock:
        d = {k: {"url": v, "luc": int(time.time())} for k, v in read().items()}
        for n, u in new.items():
            if u and u != fallback(n)[0]:
                d[n] = {"url": u, "luc": int(time.time())}
            else:
                d.pop(n, None)  # trống hay bằng chỗ sẽ về: về dòng devops.env hay mặc định, chỗ đó đổi sau này vẫn theo
        try:
            _write(d)
        except OSError:
            return {"loi": "Jig could not write its settings file."}
    return {"ok": True, "ds": rows(), "doi": sorted(new)}


def export_env() -> None:
    """Tiến trình con (jenkins_cfm, argo_token, doi_chieu_env) gọi lúc khởi động: skill đọc biến trước devops.env, nên dùng đúng địa chỉ Setup đang hiện.
    Cầu không gọi hàm này: đổi os.environ của cầu thì Setup sẽ tưởng là biến của người dùng."""
    for n, keys in SKILL_ENV.items():
        u = cluster_url(FIELDS[n]["chung"], "prod") if FIELDS[n].get("chung") else url(n)  # PROD chưa có địa chỉ riêng: skill gọi chung địa chỉ nonprod
        for k in keys:
            os.environ[k] = u
    keychain.export_env()  # FR-100: token từ Keychain vào biến của tiến trình con, skill đọc biến trước devops.env như trước


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None  # 3xx thành HTTPError: Check không đi tới máy khác địa chỉ đã nhập


def _opener() -> urllib.request.OpenerDirector:
    # không HTTPCookieProcessor, không header xác thực; proxy theo biến của hệ thống như mọi lời gọi khác của Jig
    return urllib.request.build_opener(_NoRedirect(), urllib.request.HTTPSHandler(context=ssl.create_default_context()))


def _get(u: str) -> tuple[int, dict, bytes]:
    req = urllib.request.Request(u, headers={"User-Agent": "Jig", "Accept": "application/json"}, method="GET")
    try:
        with _opener().open(req, timeout=CHECK_TIMEOUT) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read(65536)
    except urllib.error.HTTPError as e:
        try:
            body = e.read(65536)
        except OSError:
            body = b""
        return e.code, {k.lower(): v for k, v in (e.headers or {}).items()}, body


def _json(body: bytes):
    try:
        return json.loads(body.decode("utf-8", "replace"))
    except ValueError:
        return None


def _explain(e: BaseException, host: str) -> str:
    r = getattr(e, "reason", e)
    if isinstance(r, ssl.SSLCertVerificationError) or isinstance(e, ssl.SSLCertVerificationError):
        return f"The certificate of {host} is not trusted by this Mac."
    if isinstance(r, ssl.SSLError):
        return f"{host} did not complete a secure connection."
    if isinstance(r, socket.gaierror):
        return f"Cannot find {host}. Check the address, or your VPN."
    if isinstance(r, (TimeoutError, socket.timeout)):
        return f"{host} did not answer within 5 s."
    if isinstance(r, ConnectionRefusedError):
        return f"{host} refused the connection. Check the address and port."
    return f"Cannot reach {host}. Check the address, or your VPN."


def _probe(name: str, base: str) -> dict:
    f = FIELDS[name]
    name = f.get("chung") or name  # ô PROD nhận ra theo đúng dịch vụ của nó
    code, head, body = _get(base + f["kiem"])
    if name == "jenkins":
        known = "x-jenkins" in head
        what = f"Jenkins {head.get('x-jenkins', '')}".strip()
    elif name == "gitlab":
        d = _json(body)
        known = code in (200, 401, 403) and isinstance(d, dict) and ("version" in d or "message" in d)
        what = "GitLab" + (f" {d['version']}" if known and isinstance(d.get("version"), str) else "")
    elif name == "argo":
        d = _json(body)
        known = code == 200 and isinstance(d, dict) and bool({"url", "oidcConfig", "dexConfig", "appLabelKey", "resourceOverrides"} & set(d))
        what = "Argo CD"
    else:
        known = code < 500
        what = "The AWS access portal"
    if known:
        return {"ok": True, "nhan_ra": True, "ket_qua": f"{what} answered (HTTP {code})."}
    if code >= 500:
        return {"loi": f"{urllib.parse.urlsplit(base).hostname} answered with a server error (HTTP {code})."}
    return {"ok": True, "nhan_ra": False, "ket_qua": f"This server answered (HTTP {code}), but it does not look like {f['ten']}. Check the address."}


def check(name: str, text: str = "") -> dict:
    """Thử địa chỉ đang gõ (trống thì địa chỉ đang dùng): một GET đọc nhẹ, không token, không cookie, không lưu gì. Có câu trả lời trong ≤ 5 s."""
    if name not in FIELDS:
        return {"loi": "Unknown address."}
    if str(text or "").strip():
        base, err = normalize(name, text)
        if err:
            return {"loi": err}
    else:
        base = url(name)  # có thể là biến môi trường http:// của test: không kiểm dạng, vì biến thắng
        if not base and FIELDS[name].get("chung"):
            return {"ok": True, "nhan_ra": False, "not_set": True, "ket_qua": f"{NOT_SET}. PROD has its own address: add it to read and write PROD.", "url": ""}  # FR-172
    host = urllib.parse.urlsplit(base).hostname or base
    out: dict = {}

    def go():
        try:
            out.update(_probe(name, base))
        except (OSError, ValueError, http.client.HTTPException) as e:
            out.update(loi=_explain(e, host))

    t = threading.Thread(target=go, daemon=True)
    t.start()
    t.join(CHECK_TIMEOUT + 0.3)
    if t.is_alive() or not out:
        return {"loi": f"{host} did not answer within 5 s.", "url": base}
    return {**out, "url": base}


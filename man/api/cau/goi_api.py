"""API: gọi thử endpoint của Project theo env, request lưu sẵn, collection nhập từ Postman và chạy theo luồng.

Biến {{TEN}} lấy theo thứ tự: biến của lượt chạy (request trước lưu lại), biến của env, biến của collection.
{{dich-vu.TRUONG}} lấy từ tệp secret đã Fetch trên Mac. {{$guid}}, {{$timestamp}}… sinh mới mỗi lần thay.
Giá trị đã thay không bao giờ quay về trang: trang chỉ thấy mẫu và tên biến. URL luôn là địa chỉ gốc của env cộng
đường dẫn, nên request không thể đi sang env khác hay host lạ. Request ghi (không phải GET, HEAD, hay query GraphQL
gửi bằng POST) theo FR-171 (Q-M2, chốt 30/11 theo prototype): ở PREPROD gõ tên env; ở PROD gõ tên env kèm mã (AC-388); ở env khác cần mã xác nhận (cầu kiểm ở
server.py qua cau/confirm.py trước khi gọi; ở đây correct_code() là chốt thứ hai). Đường chỉ đọc (read_only) từ chối request ghi. Luồng thiếu biến mà một request
cùng collection lưu được (token đăng nhập, id) thì request đó được chạy trước. Biến có tên chứa pass, secret hay token
không quay về trang sau khi lưu. Script của Postman không được chạy: chỉ các mẫu đặt biến và kiểm
quen thuộc được chuyển thành quy tắc khai báo, phần còn lại giữ nguyên văn để người dùng đọc.
"""
import base64
import hashlib
import json
import os
import random
import re
import secrets
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

FILE = Path(os.environ.get("CAU_API_TEP", "~/.config/fa-cau/api.json")).expanduser()
TIMEOUT = 30
KC_TIMEOUT = 8  # AC-387 (FR-239): mọi lần gọi grant Keycloak; endpoint của Project giữ TIMEOUT
KC_TTL_OK = 600  # AC-387: kết quả kiểm Keycloak PROD san_sang giữ 10 phút
KC_TTL_LOI = 60  # loi, thieu (404): 60 s; tu_choi giữ tới khi lưu Settings, Check again, hay thông tin đăng nhập đổi
READ_MAX = 2 * 1024 * 1024
REQUEST_MAX = 500
BODY_MAX = 256 * 1024
FLOW_MAX = 100
FLOW_SECONDS = 600
STEP_BODY = 4000
METHODS = ("GET", "POST", "PUT", "PATCH", "DELETE", "HEAD")
READS = ("GET", "HEAD")
VAR_NAME = re.compile(r"[A-Za-z_][A-Za-z0-9_]{0,63}")
VARS = re.compile(r"\{\{\s*(\$?[A-Za-z0-9_.-]{1,130})\s*\}\}")
BASE_URL = re.compile(r"https?://[A-Za-z0-9.-]+(:\d{1,5})?(/[^\s?#]*)?", re.I)
HEAD_NAME = re.compile(r"[A-Za-z0-9!#$%&'*+.^_`|~-]{1,100}")
JSON_PATH = re.compile(r"[A-Za-z0-9_$\-]+(\[\d+\])*(\.[A-Za-z0-9_$\-]+(\[\d+\])*)*|\[\d+\](\[\d+\])*(\.[A-Za-z0-9_$\-]+(\[\d+\])*)*")
FORBIDDEN_SIGNS = {"host", "content-length", "transfer-encoding", "connection"}
PROD = re.compile(r"^prod(uction)?$", re.I)
HIGH = ("PREPROD", "PROD")  # FR-171: env gõ tên thay mã (cau/confirm.HIGH)
CODE_TOO = ("PROD",)  # AC-388 (FR-239, AC-366 low+prod): PROD gõ tên env KÈM mã (mã nhớ hay Touch ID thay việc gõ mã); PREPROD chỉ gõ tên env
TAKE_FROM = ("json", "header", "status")
TYPE_CHECK = ("status", "json", "header", "than")
CHECK_COMPARE = ("bang", "khac", "co", "chua", "vang")
HIDDEN = "(hidden)"  # giá trị biến bí mật gửi về trang; lưu lại nguyên chữ này nghĩa là giữ giá trị cũ
HIDDEN_VARS = re.compile(r"pass|secret|token", re.I)
SAMPLE_DIR = Path(os.environ.get("CAU_BO_MAU", str(Path(__file__).resolve().parents[3] / "bo-mau")))  # bo-mau/ ở gốc (FR-215: tệp này ở man/api/cau/)

KC_WHO = re.compile(r"[\w.@-]{1,64}")
KC_SALT = secrets.token_bytes(16)  # dấu vân tay thông tin đăng nhập chỉ sống trong bộ nhớ, không so được giữa hai lần chạy

lock = threading.Lock()
kc_card: dict[tuple, tuple] = {}  # (project, env) -> (token, hết hạn, danh tính, dấu vân tay)
kc_state: dict[tuple, tuple] = {}  # AC-387: (project, env PROD) -> (C-PROD-1, hết hạn, dấu vân tay): chốt chống khoá tài khoản
run_vars: dict[tuple, dict] = {}  # (project, env) -> {tên: (giá trị, request đặt)}


def read_file() -> dict:
    try:
        d = json.loads(FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return d if isinstance(d, dict) else {}


def write_file(d: dict) -> None:
    FILE.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = FILE.with_suffix(".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    tmp.replace(FILE)


def default() -> dict:
    return {"goc": {}, "bien": {}, "kc": {"server": "", "realm": {}, "client": "", "client_secret": "", "user": "", "pass": ""}, "req": [], "bo": {}}


def config(code: str) -> dict:
    d = read_file().get(code)
    found = default()
    if isinstance(d, dict):
        found.update({k: d[k] for k in found if isinstance(d.get(k), type(found[k]))})
        found["kc"] = {**default()["kc"], **{k: str(v) for k, v in (d.get("kc") or {}).items() if k != "realm" and isinstance(v, str)},
                    "realm": {e: str(v) for e, v in ((d.get("kc") or {}).get("realm") or {}).items()}}
    return found


def clean_fetch(items) -> list[dict]:
    found = []
    for x in items if isinstance(items, list) else []:
        if not isinstance(x, dict):
            continue
        b, words, path_ = str(x.get("bien") or "").strip(), str(x.get("tu") or "json"), str(x.get("duong") or "").strip()
        if not VAR_NAME.fullmatch(b) or words not in TAKE_FROM or (words != "status" and not path_) or len(path_) > 200:
            continue
        if words == "json" and not JSON_PATH.fullmatch(path_):
            continue
        found.append({"bien": b, "tu": words, "duong": "" if words == "status" else path_})
    return found[:20]


def clean_check(items) -> list[dict]:
    found = []
    for x in items if isinstance(items, list) else []:
        if not isinstance(x, dict):
            continue
        kind_of, compare_mode, path_, vals = str(x.get("loai") or "status"), str(x.get("ss") or "bang"), str(x.get("duong") or "").strip(), str(x.get("gt") if x.get("gt") is not None else "")
        if kind_of not in TYPE_CHECK or compare_mode not in CHECK_COMPARE or len(path_) > 200 or len(vals) > 500:
            continue
        if kind_of == "json" and not JSON_PATH.fullmatch(path_):
            continue
        if kind_of == "header" and not HEAD_NAME.fullmatch(path_):
            continue
        found.append({"loai": kind_of, "duong": "" if kind_of in ("status", "than") else path_, "ss": compare_mode, "gt": vals})
    return found[:20]


def clean_request(x: dict) -> tuple[dict | None, str]:
    if not isinstance(x, dict):
        return None, "Invalid request."
    name = str(x.get("ten") or "").strip()[:120]
    method = str(x.get("pp") or "GET").upper()
    path_ = str(x.get("duong") or "").strip()
    if not name:
        return None, "Give the request a name."
    if method not in METHODS:
        return None, "Unknown method."
    if not path_.startswith("/") or len(path_) > 2000 or any(c in path_ for c in "\r\n\t "):
        return None, "The path must start with / and have no spaces. The environment's base URL is added in front."
    head = []
    for d in x.get("dau") or []:
        if not (isinstance(d, (list, tuple)) and len(d) == 2):
            continue
        k, v = str(d[0]).strip(), str(d[1])
        if not k:
            continue
        if not HEAD_NAME.fullmatch(k) or k.lower() in FORBIDDEN_SIGNS or "\n" in v or "\r" in v or len(v) > 4000:
            return None, f"Header {k[:40]!r} is not allowed."
        head.append([k, v])
    body = str(x.get("than") or "")
    if len(body) > BODY_MAX:
        return None, "The body is too large."
    auth_kind = str(x.get("xac_thuc") or "khong")
    if auth_kind not in ("khong", "kc"):
        auth_kind = "khong"
    return {"id": str(x.get("id") or secrets.token_hex(4))[:16], "ten": name, "pp": method, "duong": path_, "dau": head[:30], "than": body, "xac_thuc": auth_kind,
            "bo": str(x.get("bo") or "").strip()[:120], "thu_muc": str(x.get("thu_muc") or "").strip().strip("/")[:200],
            "lay": clean_fetch(x.get("lay")), "kiem": clean_check(x.get("kiem")), "ghi_chu": str(x.get("ghi_chu") or "")[:20000]}, ""


def save_settings(code: str, settings: dict, envs: list[str]) -> dict:
    """Địa chỉ gốc, biến theo env và cấu hình Keycloak. Giá trị trong biến là chữ thường: secret thì dùng {{dich-vu.TRUONG}}."""
    if not isinstance(settings, dict):
        return {"loi": "Invalid settings."}
    root, var, hidden_old = {}, {}, {}
    for e, u in (settings.get("goc") or {}).items():
        u = str(u or "").strip().rstrip("/")
        if not u:
            continue
        if e not in envs:
            return {"loi": f"{e} is not an environment of this project."}
        if not BASE_URL.fullmatch(u):
            return {"loi": f"Base URL for {e} must be http(s)://host[:port][/path] with no query."}
        root[e] = u
    for e, items in (settings.get("bien") or {}).items():
        if e not in envs or not isinstance(items, dict):
            continue
        clean = {}
        for k, v in items.items():
            if not VAR_NAME.fullmatch(str(k)) or len(str(v)) > 4000:
                return {"loi": f"Variable {str(k)[:40]!r} on {e}: names are letters, digits and underscore."}
            clean[str(k)] = str(v)
        hidden_old[e] = clean
        if clean:
            var[e] = clean
    k = settings.get("kc") or {}
    kc = {"server": str(k.get("server") or "").strip().rstrip("/"), "client": str(k.get("client") or "").strip()[:200],
          "client_secret": str(k.get("client_secret") or "")[:400], "user": str(k.get("user") or "")[:400], "pass": str(k.get("pass") or "")[:400],
          "realm": {e: str(v).strip()[:120] for e, v in (k.get("realm") or {}).items() if e in envs and str(v).strip()}}
    if kc["server"] and not BASE_URL.fullmatch(kc["server"]):
        return {"loi": "Keycloak server must be an http(s) URL."}
    with lock:
        d = read_file()
        old = config(code)
        for t in ("pass", "client_secret"):  # trang không có giá trị cũ: không gửi trường này nghĩa là giữ nguyên
            if k.get(t) is None:
                kc[t] = old["kc"][t]
        for e, items in var.items():  # biến bí mật trang chỉ thấy (hidden): giữ giá trị đã lưu
            for t, v in list(items.items()):
                if v == HIDDEN and HIDDEN_VARS.search(t):
                    if (old["bien"].get(e) or {}).get(t):
                        items[t] = old["bien"][e][t]
                    else:
                        items.pop(t)
        d[code] = {**old, "goc": root, "bien": var, "kc": kc}
        write_file(d)
        for job_plan in [job_plan for job_plan in kc_card if job_plan[0] == code]:
            kc_card.pop(job_plan)
        for k in [k for k in kc_state if k[0] == code]:  # AC-387: lưu Settings là «lưu lại»: lần kiểm kế tiếp được gọi Keycloak
            kc_state.pop(k)
    return {"ok": True, **page(code)}


def save_request(code: str, x: dict) -> dict:
    r, error = clean_request(x)
    if error:
        return {"loi": error}
    with lock:
        d = read_file()
        old = config(code)
        items = [q for q in old["req"] if q.get("id") != r["id"]]
        if len(items) >= REQUEST_MAX:
            return {"loi": f"Up to {REQUEST_MAX} saved requests per project."}
        position = next((i for i, q in enumerate(old["req"]) if q.get("id") == r["id"]), len(items))
        items.insert(position, r)
        d[code] = {**old, "req": items}
        write_file(d)
    return {"ok": True, **page(code), "vua_luu": r}


def delete_request(code: str, request_code: str) -> dict:
    with lock:
        d = read_file()
        old = config(code)
        d[code] = {**old, "req": [q for q in old["req"] if q.get("id") != request_code]}
        write_file(d)
    return {"ok": True, **page(code)}


def delete_set(code: str, drop: str) -> dict:
    with lock:
        d = read_file()
        old = config(code)
        old["bo"].pop(drop, None)
        d[code] = {**old, "req": [q for q in old["req"] if q.get("bo") != drop]}
        write_file(d)
    return {"ok": True, **page(code)}


def page(code: str) -> dict:
    """Cấu hình cho trang. Mật khẩu và client secret của Keycloak, và biến có tên chứa pass, secret, token, không quay về: trang chỉ biết đã điền hay chưa."""
    c = config(code)
    kc = {k: v for k, v in c["kc"].items() if k not in ("pass", "client_secret")}
    kc.update(co_pass=bool(c["kc"]["pass"]), co_secret=bool(c["kc"]["client_secret"]))
    var = {e: {k: (HIDDEN if v and HIDDEN_VARS.search(k) else v) for k, v in items.items()} for e, items in c["bien"].items()}
    return {"goc": c["goc"], "bien": var, "kc": kc, "req": c["req"], "bo": {t: {"bien": sorted((b.get("bien") or {}).keys()), "bien_goc": b.get("bien_goc", "")} for t, b in c["bo"].items()}}


def run_name(code: str, env: str) -> list[dict]:
    with lock:
        return [{"ten": k, "tu": v[1]} for k, v in sorted((run_vars.get((code, env)) or {}).items())]


def delete_running(code: str, env: str) -> dict:
    with lock:
        run_vars.pop((code, env), None)
    return {"ok": True}


def line(name: str) -> str | None:
    """Biến sinh mới mỗi lần, như của Postman."""
    if name in ("$guid", "$randomUUID"):
        return str(uuid.uuid4())
    if name == "$timestamp":
        return str(int(time.time()))
    if name == "$isoTimestamp":
        return time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime())
    if name == "$randomInt":
        return str(random.randint(0, 1000))
    return None


def replace(text: str, var: dict, secret_env, missing: set, after: int = 0) -> str:
    """Thay {{TEN}} bằng biến, {{dich-vu.TRUONG}} bằng giá trị trong tệp secret, {{$guid}}… bằng giá trị mới. Thiếu thì ghi lại, không gửi.
    Biến trỏ sang biến khác ({{id}} = {{itemId}}) được thay tiếp, tối đa ba tầng; giá trị lấy từ tệp secret thì không thay tiếp."""
    def one(m):
        k = m.group(1)
        if k.startswith("$"):
            v = line(k)
        elif "." in k:
            svc, _, field = k.rpartition(".")
            v = (secret_env() or {}).get(svc, {}).get(field)
        else:
            v = var.get(k)
        if v is None or v == "":
            missing.add(k)
            return ""
        v = str(v)
        if "{{" in v and after < 3 and not k.startswith("$") and "." not in k:
            v = replace(v, var, secret_env, missing, after + 1)
        return v
    return VARS.sub(one, text)


def is_prod(env: object) -> bool:
    return bool(PROD.match(str(env or "").strip()))


def kc_row(trang_thai: str, ly_do: str = "", ma: str | None = None, danh_tinh: str | None = None) -> dict:
    """C-PROD-1 của Keycloak (cau/prod_access KHOA). Không token, không giá trị đã thay, không thông điệp thô của Keycloak."""
    return {"nguon": "keycloak", "trang_thai": trang_thai, "ma": ma, "ly_do": "" if trang_thai == "san_sang" else ly_do, "danh_tinh": danh_tinh,
            "sua": "setup:prod:keycloak", "luc": int(time.time())}


def kc_forget(code: str | None = None, env: str | None = None) -> None:
    """Check again: xoá kết quả kiểm Keycloak và token đang giữ, để lần kiểm sau hỏi Keycloak thật (mật khẩu có thể đã đổi phía Keycloak)."""
    hit = lambda k: (code is None or k[0] == code) and (env is None or k[1] == env)  # noqa: E731
    with lock:
        for d in (kc_state, kc_card):
            for k in [k for k in d if hit(k)]:
                d.pop(k)


def kc_who(tok: str) -> str | None:
    """preferred_username trong phần payload của JWT (base64url), lọc [\\w.@-]{1,64}. Không lấy chuỗi user đã thay."""
    try:
        part = tok.split(".")[1]
        d = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))
        who = d.get("preferred_username") if isinstance(d, dict) else None
    except (IndexError, ValueError, TypeError):
        return None
    return who if isinstance(who, str) and KC_WHO.fullmatch(who) else None


def kc_form(c: dict, env: str, var: dict, secret_env) -> tuple[str, dict, dict | None]:
    """(url, form, lỗi C-PROD-1). Thiếu cấu hình: thieu/chua_dat; thiếu giá trị {{…}}: thieu/thieu_token, chỉ nêu tên. Không gọi mạng."""
    kc, realm = c["kc"], c["kc"]["realm"].get(env)
    if not kc["server"] or not realm or not kc["client"]:
        return "", {}, kc_row("thieu", f"Set the Keycloak server, client and the realm for {env} in API settings.", "chua_dat")
    missing: set = set()
    if not kc["user"] or not kc["pass"]:
        return "", {}, kc_row("thieu", "Set the Keycloak user and password in API settings.", "thieu_token")
    form = {"grant_type": "password", "client_id": kc["client"], "username": replace(kc["user"], var, secret_env, missing), "password": replace(kc["pass"], var, secret_env, missing)}
    if kc["client_secret"]:
        form["client_secret"] = replace(kc["client_secret"], var, secret_env, missing)
    if missing:
        names = sorted(missing)
        why = "Missing values for the Keycloak sign-in: " + ", ".join("{{" + t + "}}" for t in names) + "."
        if any("." in t for t in names):
            why += f" Fetch the {env} secret file in Secrets."
        if any("." not in t for t in names):
            why += " Add the other names in API settings."
        return "", {}, kc_row("thieu", why, "thieu_token")
    return f"{kc['server']}/realms/{urllib.parse.quote(realm, safe='')}/protocol/openid-connect/token", form, None


def kc_fp(url: str, form: dict) -> str:
    """Dấu vân tay của server, realm, client, user, mật khẩu, client secret ĐÃ THAY (đổi tệp secret đã Fetch cũng đổi dấu vân tay)."""
    raw = "\x00".join([url, form.get("client_id", ""), form.get("username", ""), form.get("password", ""), form.get("client_secret", "")])
    return hashlib.sha256(KC_SALT + raw.encode("utf-8")).hexdigest()


def kc_grant(url: str, form: dict, env: str) -> tuple[str, dict, int]:
    """Một lần password grant (KC_TIMEOUT). Trả (token, C-PROD-1, giây còn hạn của token). Lỗi: tu_choi (sai user, mật khẩu, client), thieu (404 realm), loi (5xx, mạng, TLS,
    thân lạ). error_description của Keycloak không ra trang."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=urllib.parse.urlencode(form).encode(), headers={"Content-Type": "application/x-www-form-urlencoded"}),
                                    timeout=KC_TIMEOUT, context=ssl.create_default_context()) as r:
            d = json.loads(r.read(READ_MAX))
    except urllib.error.HTTPError as e:
        try:
            err = str((json.loads(e.read(64 * 1024)) or {}).get("error") or "")
        except (ValueError, AttributeError, OSError):
            err = ""
        if e.code == 404:
            return "", kc_row("thieu", f"Keycloak has no such realm for {env}. Check the realm for {env} in API settings.", "404"), 0
        if err == "invalid_grant":
            return "", kc_row("tu_choi", f"Keycloak {env} rejected the user or password. Check the user and password in API settings.", str(e.code)), 0
        if err in ("invalid_client", "unauthorized_client"):
            return "", kc_row("tu_choi", f"Keycloak {env} rejected the client. Check the client and client secret in API settings.", str(e.code)), 0
        if 400 <= e.code < 500:  # lỗi 4xx khác: coi như từ chối, không tự thử lại (tránh khoá tài khoản)
            return "", kc_row("tu_choi", f"Keycloak {env} refused the sign-in (HTTP {e.code}). Check the realm, client and user in API settings.", str(e.code)), 0
        return "", kc_row("loi", f"Keycloak {env} answered HTTP {e.code}. Try again later.", str(e.code)), 0
    except urllib.error.URLError as e:
        if isinstance(e.reason, ssl.SSLError):
            return "", kc_row("loi", f"TLS certificate problem with Keycloak {env}.", "khong_toi"), 0
        if isinstance(e.reason, TimeoutError):
            return "", kc_row("loi", f"Keycloak {env} did not answer in {KC_TIMEOUT} seconds.", "qua_gio"), 0
        return "", kc_row("loi", f"Could not reach Keycloak {env}.", "khong_toi"), 0
    except TimeoutError:
        return "", kc_row("loi", f"Keycloak {env} did not answer in {KC_TIMEOUT} seconds.", "qua_gio"), 0
    except (OSError, ValueError):
        return "", kc_row("loi", f"Could not reach Keycloak {env}.", "khong_toi"), 0
    tok = str(d.get("access_token") or "") if isinstance(d, dict) else ""
    if not tok:
        return "", kc_row("loi", f"Keycloak {env} returned no token."), 0
    try:
        ttl = int(d.get("expires_in") or 60)
    except (TypeError, ValueError):
        ttl = 60
    return tok, kc_row("san_sang", danh_tinh=kc_who(tok)), ttl


def kc_login(code: str, env: str, c: dict, var: dict, secret_env, mode: str = "token") -> tuple[str, dict]:
    """AC-387 (FR-239): (token, C-PROD-1). mode: "token" (gửi request: cần token), "check" (phép kiểm: gọi Keycloak chỉ khi chưa có kết quả),
    "peek" (không gọi mạng: chưa có kết quả thì chua_kiem). Ở PROD có chốt chống khoá tài khoản: kết quả tu_choi của cùng dấu vân tay giữ tới khi
    lưu Settings hay Check again (không gọi lại Keycloak), loi giữ 60 s, san_sang 10 phút."""
    url, form, bad = kc_form(c, env, var, secret_env)
    if bad:
        return "", bad
    fp, k, now = kc_fp(url, form), (code, env), time.time()
    with lock:
        t = kc_card.get(k)
        st = kc_state.get(k) if is_prod(env) else None
    if t and t[3] == fp and t[1] > now + 30:
        return t[0], kc_row("san_sang", danh_tinh=t[2])
    if st and st[2] == fp and st[1] > now and (mode != "token" or st[0]["trang_thai"] != "san_sang"):
        return "", dict(st[0])
    if mode == "peek":
        return "", kc_row("chua_kiem", f"Keycloak {env} has not been checked yet.")
    tok, row, ttl = kc_grant(url, form, env)
    with lock:
        if tok:
            kc_card[k] = (tok, now + ttl, row["danh_tinh"], fp)
        if is_prod(env):
            ttl = KC_TTL_OK if row["trang_thai"] == "san_sang" else float("inf") if row["trang_thai"] == "tu_choi" else KC_TTL_LOI
            kc_state[k] = (dict(row), now + ttl, fp)
    return tok, row


def get_kc_card(code: str, env: str, c: dict, var: dict, secret_env) -> tuple[str, str]:
    """Token Keycloak bằng password grant, giữ tới gần hết hạn. Trả (token, lỗi)."""
    tok, row = kc_login(code, env, c, var, secret_env, "token")
    return (tok, "") if tok else ("", row["ly_do"] or "Keycloak sign-in failed.")


def kc_uses(c: dict, ids: list | None = None, env: str = "PROD") -> bool:
    """AC-387: có request nào dùng Keycloak (xac_thuc kc). ids: chỉ các request của luồng, kể cả bước extra() tự thêm trước luồng."""
    if ids is None:
        return any(q.get("xac_thuc") == "kc" for q in c["req"])
    by_id = {q["id"]: q for q in c["req"]}
    items = [by_id[i] for i in ids if isinstance(i, str) and i in by_id][:FLOW_MAX]
    if not items:
        return False
    items, _ = extra(c, items, env)
    return any(q.get("xac_thuc") == "kc" for q in items[:FLOW_MAX])


def go_through(d, path_: str):
    """Giá trị theo đường kiểu data.items[0].id. Không có thì (False, None)."""
    for name, number in re.findall(r"([^.\[\]]+)|\[(\d+)\]", path_):
        if name:
            if not isinstance(d, dict) or name not in d:
                return False, None
            d = d[name]
        else:
            i = int(number)
            if not isinstance(d, list) or i >= len(d):
                return False, None
            d = d[i]
    return True, d


def value_text(v) -> str:
    return v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)


def judge(r: dict, http_code: int, output: list, text: str, code: str, env: str) -> tuple[list[dict], list[dict]]:
    """Chạy kiểm và lưu biến của request. Giá trị lưu không quay về trang, chỉ tên và có lấy được hay không."""
    try:
        js = json.loads(text) if text else None
        has_js = True
    except ValueError:
        js, has_js = None, False
    case_map = {k.lower(): v for k, v in output}
    res = []
    for k in r.get("kiem") or []:
        if k["loai"] == "status":
            has, v = True, str(http_code)
        elif k["loai"] == "header":
            has, v = k["duong"].lower() in case_map, case_map.get(k["duong"].lower(), "")
        elif k["loai"] == "than":
            has, v = True, text
        else:
            has, x = go_through(js, k["duong"]) if has_js else (False, None)
            v = value_text(x) if has else ""
        set_value = {"bang": has and v == k["gt"], "khac": not has or v != k["gt"], "co": has, "chua": has and k["gt"] in v, "vang": not has}[k["ss"]]
        description = {"status": "Status", "header": "Header " + k["duong"], "than": "Body", "json": k["duong"]}[k["loai"]]
        description += {"bang": " = " + k["gt"], "khac": " ≠ " + k["gt"], "co": " exists", "chua": " contains " + k["gt"], "vang": " is missing"}[k["ss"]]
        res.append({"mo_ta": description, "dat": set_value, "thuc": "" if k["loai"] == "than" else ("(missing)" if not has else v[:300])})
    fetched = []
    for l in r.get("lay") or []:
        if l["tu"] == "status":
            has, v = True, str(http_code)
        elif l["tu"] == "header":
            has, v = l["duong"].lower() in case_map, case_map.get(l["duong"].lower())
        else:
            has, x = go_through(js, l["duong"]) if has_js else (False, None)
            v = value_text(x) if has and x is not None else None
            has = has and x is not None
        if has:
            with lock:
                run_vars.setdefault((code, env), {})[l["bien"]] = (str(v), r["ten"])
        fetched.append({"bien": l["bien"], "co": has})
    return res, fetched


def send(code: str, env: str, x: dict, envs: list[str], secret_env, confirm: str = "", correct_code=None, confirmed: bool = False, read_only: bool = False) -> dict:
    """GHI nếu phương thức không phải GET hay HEAD. secret_env(env): {dịch vụ: {trường: giá trị}}, chỉ đọc khi request có dùng.
    ma_dung(): None nếu mã xác nhận đúng. da_xn: luồng đã hỏi xác nhận một lần cho mọi bước.
    Trả kết quả, kết quả kiểm, tên biến đã lưu và mẫu request để ghi nhật ký; không có giá trị đã thay."""
    r, error = clean_request(x)
    if error:
        return {"loi": error}
    if env not in envs:
        return {"loi": "Choose an environment of this project."}
    c = config(code)
    root = c["goc"].get(env)
    if not root:
        return {"loi": f"Set the base URL for {env} in API settings."}
    read = is_read(r)
    if not read and read_only:  # FR-214: đường đọc không bao giờ gửi request ghi; trang hỏi xác nhận rồi gửi qua đường ghi
        return {"loi": f"{r['ten']} writes data on {env}. Confirm to send it.", "can_xn": True, "ghi": True}
    if not read and not confirmed:
        refuse = need_confirm(env, confirm, correct_code, r["pp"])
        if refuse:
            return refuse
    with lock:
        run = {k: v[0] for k, v in (run_vars.get((code, env)) or {}).items()}
    var, missing = {**((c["bo"].get(r["bo"]) or {}).get("bien") or {}), **(c["bien"].get(env) or {}), **run}, set()
    memo: dict = {}

    def sec():
        if "v" not in memo:
            memo["v"] = secret_env(env) or {}
        return memo["v"]
    path_ = replace(r["duong"], var, sec, missing)
    head = [[k, replace(v, var, sec, missing)] for k, v in r["dau"]]
    body = replace(r["than"], var, sec, missing) if r["than"] and r["pp"] not in READS else ""
    if missing:
        return {"loi": "No value for " + ", ".join("{{" + t + "}}" for t in sorted(missing)) + f" on {env}. Add it in API settings, run the request that saves it, or fetch the secret file for {env}.",
                "thieu": sorted(missing)}
    url = root + path_
    if urllib.parse.urlsplit(url).netloc != urllib.parse.urlsplit(root).netloc or "\n" in url or "\r" in url or " " in url:
        return {"loi": "The path changed the host or has spaces. Use a path that starts with /."}
    who = None
    if r["xac_thuc"] == "kc":
        tok, row = kc_login(code, env, c, var, sec, "token")
        if not tok:  # AC-388: kc_tu_choi để cầu ghi Activity khi Keycloak từ chối đăng nhập cho request ghi ở PROD
            return {"loi": row["ly_do"] or "Keycloak sign-in failed.", "mau": f"{r['pp']} {r['duong']}", "ghi": not read, "kc_dung": True, "kc_tu_choi": row["trang_thai"] == "tu_choi"}
        who = row.get("danh_tinh")
        head = [d for d in head if d[0].lower() != "authorization"] + [["Authorization", "Bearer " + tok]]
    if body and not any(k.lower() == "content-type" for k, _ in head):
        head.append(["Content-Type", "application/json" if body.lstrip()[:1] in "{[" else "text/plain; charset=utf-8"])
    req = urllib.request.Request(url, data=body.encode("utf-8") if body else (b"" if r["pp"] in ("POST", "PUT", "PATCH") else None), method=r["pp"],
                                 headers={"User-Agent": "Jig-api", **{k: v for k, v in head}})
    begin = time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT, context=ssl.create_default_context()) as res:
            http_code, output, connect = res.status, list(res.headers.items()), res.read(READ_MAX + 1)
    except urllib.error.HTTPError as e:
        http_code, output, connect = e.code, list(e.headers.items()), e.read(READ_MAX + 1)
    except urllib.error.URLError as e:
        return {"loi": "TLS certificate problem." if isinstance(e.reason, ssl.SSLError) else "Could not connect: " + str(e.reason)[:120], "mau": f"{r['pp']} {r['duong']}", "da_gui": not read,
                "kc_dung": r["xac_thuc"] == "kc", "danh_tinh": who}
    except (TimeoutError, OSError) as e:
        return {"loi": "Timed out after 30 seconds." if isinstance(e, TimeoutError) else "Could not connect.", "mau": f"{r['pp']} {r['duong']}", "da_gui": not read,
                "kc_dung": r["xac_thuc"] == "kc", "danh_tinh": who}
    ms = int((time.monotonic() - begin) * 1000)
    cut = len(connect) > READ_MAX
    connect = connect[:READ_MAX]
    kind_of = next((v for k, v in output if k.lower() == "content-type"), "")
    try:
        text, binary = connect.decode("utf-8"), False
    except UnicodeDecodeError:
        text, binary = "", True
    if r["xac_thuc"] == "kc" and http_code == 401:
        with lock:
            kc_card.pop((code, env), None)
    check_result, fetched = judge(r, http_code, output, text, code, env)
    return {"ok": True, "ma_http": http_code, "ms": ms, "dau": output[:100], "than": text, "nhi_phan": binary, "co": len(connect), "cat": cut, "loai": kind_of,
            "mau": f"{r['pp']} {r['duong']}", "ghi": not read, "kiem_kq": check_result, "da_lay": fetched, "kc_dung": r["xac_thuc"] == "kc", "danh_tinh": who}


def is_read(r: dict) -> bool:
    """GET, HEAD, hay POST mang MỘT tài liệu GraphQL chỉ có query (không mutation, không subscription) là đọc.
    Query có {{biến}} trong chữ GraphQL thì không xét được trước khi thay, nên tính là ghi."""
    if r.get("pp") in READS:
        return True
    if r.get("pp") != "POST":
        return False
    try:
        d = json.loads(r.get("than") or "")
    except ValueError:
        return False
    q = d.get("query") if isinstance(d, dict) else None
    if not isinstance(q, str) or not q.strip() or "{{" in q:
        return False
    q = re.sub(r'"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"', '""', q)
    q = re.sub(r"#[^\n]*", "", q)
    after, words = 0, []
    for m in re.finditer(r"[{}()]|[_A-Za-z][_0-9A-Za-z]*", q):
        t = m.group(0)
        if t in "{(":
            after += 1
        elif t in "})":
            after -= 1
        elif after == 0:
            words.append(t)
    if after != 0 or not re.match(r"\s*(\{|query\b|fragment\b)", q):
        return False
    return not any(t in ("mutation", "subscription") for t in words)


def need_confirm(env: str, confirm: str, correct_code, method: str = "") -> dict | None:
    """FR-171 (Q-M2): PREPROD gõ đúng tên env (so chữ hoa, không hỏi mã); AC-388 (FR-239): PROD gõ đúng tên env VÀ có mã; env khác cần mã.
    correct_code() trả None khi đúng (ở cầu: codes.check_code; server.py đã kiểm mã trước, mã cầu đang nhớ hay Touch ID vừa qua cũng là None).
    Không có correct_code thì từ chối (đóng khi thiếu chốt): bước của luồng đã hỏi đi qua confirmed=True."""
    e = str(env).strip().upper()
    if e in HIGH:
        if str(confirm or "").strip().upper() != e:
            return {"loi": f"Type {e} to send {method + ' requests' if method else 'write requests'} to {e}.", "can_xn": True, "can_go_env": e}
        if e not in CODE_TOO:
            return None
    refuse = correct_code() if correct_code else "Type the confirmation code."
    if refuse:
        return {"loi": refuse, "can_xn": True, "can_ma": True}
    return None


def buoc_ke(items: list[dict], add: dict) -> list[dict]:
    """AC-388: danh sách bước cho hộp xác nhận của luồng: chỉ mẫu (phương thức, đường chưa thay), không có giá trị đã thay."""
    return [{"id": q["id"], "ten": q["ten"], "pp": q["pp"], "mau": q["duong"], "kc": q.get("xac_thuc") == "kc", "ghi": not is_read(q), "them": q["id"] in add} for q in items]


def ke_ma(items: list[dict]) -> str:
    """AC-388: dấu của danh sách bước (id, phương thức, đường, đăng nhập) mà người dùng đã xem trong hộp; khác lúc chạy thì không chạy."""
    raw = json.dumps([[q["id"], q["pp"], q["duong"], q.get("xac_thuc") or ""] for q in items], ensure_ascii=False)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def run_flow(code: str, env: str, ids: list, envs: list[str], secret_env, confirm: str = "", correct_code=None, after_each=None, stop_on_error: bool = True,
             read_only: bool = False, seen: str = "") -> dict:
    """Chạy các request theo đúng thứ tự, request sau dùng biến request trước lưu lại. Hỏi xác nhận một lần nếu luồng có request ghi.
    AC-388 (FR-239): ở PROD mọi luồng (kể cả toàn GET) hỏi một lần: đường đọc trả buoc_ke, ke_ma và không gửi gì; đường ghi đòi gõ PROD kèm mã
    và seen (ke_ma trang đã xem) khớp danh sách bước tính lại, khác thì không gửi gì. Env khác chỉ hỏi khi có request ghi.
    Dừng ở bước không gửi được, và ở bước kiểm không đạt nếu dung_khi_sai. sau_moi(bước): để cầu ghi nhật ký request ghi."""
    c = config(code)
    by_id = {q["id"]: q for q in c["req"]}
    items = [by_id[i] for i in ids if isinstance(i, str) and i in by_id][:FLOW_MAX]
    if not items:
        return {"loi": "Nothing to run."}
    if env not in envs:
        return {"loi": "Choose an environment of this project."}
    items, add = extra(c, items, env)
    items = items[:FLOW_MAX]
    write = [q["pp"] for q in items if not is_read(q)]
    prod = str(env).strip().upper() in CODE_TOO
    many = f"{len(write)} write request{'s' if len(write) > 1 else ''}" if write else f"{len(items)} request{'s' if len(items) > 1 else ''}"
    listed, mark = buoc_ke(items, add), ke_ma(items)
    if (write or prod) and read_only:  # FR-214 (M-P4): luồng có request ghi (kể cả bước Jig tự thêm) chạy qua đường ghi, một lần xác nhận; AC-388: PROD luôn hỏi
        return {"loi": f"This flow has {many}. Confirm once to run it on {env}.", "can_xn": True, "ghi": len(write), "ids": [q["id"] for q in items], "them": add,
                "buoc_ke": listed, "ke_ma": mark}
    if prod and seen != mark:  # AC-388: danh sách bước đổi giữa lúc xem và lúc chạy (hay trang không gửi dấu): không gửi gì
        return {"loi": "The flow changed. Confirm again.", "can_xn": True, "ghi": len(write), "ids": [q["id"] for q in items], "them": add, "buoc_ke": listed, "ke_ma": mark}
    if write or prod:
        refuse = need_confirm(env, confirm, correct_code)
        if refuse:
            refuse["loi"] = (f"This flow has {many}. Type {str(env).upper()} to run it on {str(env).upper()}." if refuse.get("can_go_env")
                             else f"This flow has {many}. {refuse['loi']}")
            return refuse
    step, expire = [], time.monotonic() + FLOW_SECONDS
    for q in items:
        if time.monotonic() > expire:
            step.append({"id": q["id"], "ten": q["ten"], "pp": q["pp"], "bo_qua": True, "loi": "Stopped: the flow ran longer than 10 minutes."})
            break
        k = send(code, env, q, envs, secret_env, confirmed=True)
        b = {"id": q["id"], "ten": q["ten"], "pp": q["pp"], "mau": f"{q['pp']} {q['duong']}", "loi": k.get("loi", ""), "ma_http": k.get("ma_http"), "ms": k.get("ms"), "them": add.get(q["id"], []),
             "kiem_kq": k.get("kiem_kq") or [], "da_lay": k.get("da_lay") or [], "than": (k.get("than") or "")[:STEP_BODY], "cat": len(k.get("than") or "") > STEP_BODY}
        step.append(b)
        if after_each:
            after_each(k, env)
        wrong = bool(b["loi"]) or any(not x["dat"] for x in b["kiem_kq"])
        if b["loi"] or (wrong and stop_on_error):
            break
    set_value = len(step) == len(items) and all(not b["loi"] and all(x["dat"] for x in b["kiem_kq"]) for b in step)
    return {"ok": True, "dat": set_value, "buoc": step, "tong": len(items), "ids": [q["id"] for q in items], "them": add, "bien_chay": run_name(code, env)}


def used_vars(q: dict) -> set:
    """Tên biến thường request dùng: không tính {{$guid}}… và {{dich-vu.TRUONG}} của tệp secret."""
    text = " ".join([q["duong"], q["than"], *(v for _, v in q["dau"])])
    return {k for k in (m.group(1) for m in VARS.finditer(text)) if not k.startswith("$") and "." not in k}


def extra(c: dict, items: list[dict], env: str) -> tuple[list[dict], dict]:
    """Thêm vào trước luồng các request cùng collection lưu được biến mà luồng cần, khi chưa bước nào phía trước lưu nó
    và Settings hay collection không có sẵn. Luôn chạy lại, kể cả khi lượt trước đã lưu: token cũ có thể hết hạn.
    Trả (luồng mới, {id thêm vào: [biến nó lưu cho luồng]})."""
    found, done, add = [], set(), {}
    has_id = set()

    def source(name, drop, skip):
        return next((x for x in c["req"] if x.get("bo") == drop and x["id"] not in skip and any(l["bien"] == name for l in x.get("lay") or [])), None)

    def set_value(q, current):
        available = set((c["bien"].get(env) or {}).keys()) | set(((c["bo"].get(q.get("bo")) or {}).get("bien") or {}).keys())
        for name in sorted(used_vars(q) - available - done):
            n = source(name, q.get("bo"), current | {q["id"]})
            if n and n["id"] not in has_id:
                add.setdefault(n["id"], []).append(name)
                set_value(n, current | {q["id"]})
        if q["id"] not in has_id:
            has_id.add(q["id"])
            found.append(q)
            done.update(l["bien"] for l in q.get("lay") or [])
    for q in items:
        set_value(q, set())
    orig_ids = {q["id"] for q in items}
    need = set().union(*(used_vars(q) for q in found))  # nhãn: mọi biến bước thêm vào lưu mà luồng có dùng, không chỉ biến kéo nó vào
    return found, {q["id"]: [l["bien"] for l in q.get("lay") or [] if l["bien"] in need] for q in found if q["id"] in add and q["id"] not in orig_ids}


# ---------------------------------------------------------------- nhập từ Postman

def rename(k: str) -> str:
    """Tên biến Postman có dấu chấm hay gạch ngang thì đổi sang gạch dưới: dấu chấm ở Jig nghĩa là biến secret."""
    if k.startswith("$"):
        return k
    t = re.sub(r"[^A-Za-z0-9_]", "_", k)[:64]
    return "_" + t[:63] if not t or t[0].isdigit() else t


def swap_vars(text: str, swap: dict) -> str:
    def one(m):
        k = m.group(1).strip()
        new = rename(k)
        if new != k:
            swap[k] = new
        return "{{" + new + "}}"
    return re.sub(r"\{\{\s*([^{}\s][^{}]{0,128}?)\s*\}\}", one, text)


def parse_url(u) -> tuple[str, str, str, dict]:
    """(đường, biến gốc, host, biến đường). {{baseUrl}}/a hay https://host/a đều thành /a; :id thành {{id}}."""
    path_vars = {}
    if isinstance(u, dict):
        for v in u.get("variable") or []:
            if isinstance(v, dict) and v.get("key"):
                path_vars[str(v["key"])] = str(v.get("value") or "")
        raw = str(u.get("raw") or "")
        if not raw:
            host = ".".join(u["host"]) if isinstance(u.get("host"), list) else str(u.get("host") or "")
            path = "/".join(str(p) for p in u.get("path") or []) if isinstance(u.get("path"), list) else str(u.get("path") or "")
            q = "&".join(f"{x.get('key')}={x.get('value') or ''}" for x in u.get("query") or [] if isinstance(x, dict) and not x.get("disabled"))
            raw = (host + "/" + path).rstrip("/") + ("?" + q if q else "")
    else:
        raw = str(u or "")
    raw = raw.strip().split("#", 1)[0]
    orig_vars, host = "", ""
    m = re.match(r"^\{\{\s*([^{}]+?)\s*\}\}(.*)$", raw)
    if m:
        orig_vars, raw = m.group(1), m.group(2)
    else:
        m = re.match(r"^(https?://[^/?]+)(.*)$", raw, re.I)
        if m:
            host, raw = m.group(1), m.group(2)
        else:
            m = re.match(r"^([A-Za-z0-9.-]+(?::\d+)?)(/.*|\?.*|)$", raw)
            if m and ("." in m.group(1) or ":" in m.group(1) or m.group(1) == "localhost"):
                host, raw = m.group(1), m.group(2)
    if raw.startswith("?") or not raw.startswith("/"):
        raw = "/" + raw.lstrip("/")
    def var_path(x):
        vals = path_vars.get(x.group(1), "")
        m2 = re.fullmatch(r"\{\{\s*([^{}]+?)\s*\}\}", vals)
        if m2:  # :id có giá trị {{itemId}}: trỏ thẳng sang biến đó
            path_vars.pop(x.group(1), None)
            return "/{{" + m2.group(1) + "}}"
        return "/{{" + x.group(1) + "}}"
    raw = re.sub(r"/:([A-Za-z_][A-Za-z0-9_]*)", var_path, raw)
    return raw.replace(" ", "%20"), orig_vars, host, path_vars


PATH_IN_JS = r"((?:\.[A-Za-z_$][\w$]*|\[\d+\]|\[[\"'][^\"']+[\"']\])*)"
LIT = r"(\"[^\"]*\"|'[^']*'|-?\d+(?:\.\d+)?|true|false|null)"


def js_path_expr(s: str) -> str:
    s = re.sub(r"\[[\"']([^\"']+)[\"']\]", r".\1", s)
    return s.lstrip(".")


def lit(s: str) -> str:
    return s[1:-1] if s[:1] in "\"'" else s


def convert_script(line_list: list[str]) -> tuple[list[dict], list[dict], list[str]]:
    """Script test của Postman thành (lưu biến, kiểm, dòng không chuyển được). Không chạy JS: chỉ khớp mẫu quen thuộc."""
    fetch, check, missed = [], [], []
    alias = {"jsonData"}
    for d in line_list:
        s = d.strip()
        if not s or s.startswith("//") or re.fullmatch(r"[})\];,\s]*", s) or re.match(r"pm\.test\(.*function\s*\(\s*\)\s*\{$|pm\.test\(.*=>\s*\{$", s):
            continue
        m = re.match(r"(?:var|let|const)\s+(\w+)\s*=\s*(?:pm\.response\.json\(\)|JSON\.parse\(responseBody\))\s*;?$", s)
        if m:
            alias.add(m.group(1))
            continue
        js_source = r"(?:pm\.response\.json\(\)|JSON\.parse\(responseBody\)|" + "|".join(re.escape(a) for a in alias) + ")"
        m = re.match(r"(?:pm\.(?:environment|collectionVariables|globals|variables)\.set|postman\.set(?:Environment|Global)Variable)\(\s*[\"']([^\"']+)[\"']\s*,\s*(.+?)\s*\)\s*;?$", s)
        if m:
            name, vals = rename(m.group(1)), m.group(2)
            m_body = re.fullmatch(js_source + PATH_IN_JS, vals)
            m_header = re.fullmatch(r"(?:pm\.response\.headers\.get|postman\.getResponseHeader)\(\s*[\"']([^\"']+)[\"']\s*\)", vals)
            if m_body and m_body.group(1):
                fetch.append({"bien": name, "tu": "json", "duong": js_path_expr(m_body.group(1))})
                continue
            if m_header:
                fetch.append({"bien": name, "tu": "header", "duong": m_header.group(1)})
                continue
            if re.fullmatch(r"pm\.response\.code|responseCode\.code", vals):
                fetch.append({"bien": name, "tu": "status", "duong": ""})
                continue
            missed.append(d)
            continue
        m = re.search(r"pm\.response\.to\.have\.status\(\s*(\d{3})\s*\)", s) or re.search(r"pm\.expect\(\s*pm\.response\.code\s*\)\.to\.(?:eql|equal|eq|be\.equal)\(\s*(\d{3})\s*\)", s) \
            or re.search(r"responseCode\.code\s*===?\s*(\d{3})", s)
        if m:
            check.append({"loai": "status", "duong": "", "ss": "bang", "gt": m.group(1)})
            continue
        m = re.search(r"pm\.response\.to\.have\.header\(\s*[\"']([^\"']+)[\"']\s*\)", s)
        if m:
            check.append({"loai": "header", "duong": m.group(1), "ss": "co", "gt": ""})
            continue
        m = re.search(r"pm\.expect\(\s*pm\.response\.text\(\)\s*\)\.to\.include\(\s*" + LIT + r"\s*\)", s)
        if m:
            check.append({"loai": "than", "duong": "", "ss": "chua", "gt": lit(m.group(1))})
            continue
        m = re.search(r"pm\.expect\(\s*" + js_source + PATH_IN_JS + r"\s*\)\.to\.(?:eql|equal|eq|be\.equal)\(\s*" + LIT + r"\s*\)", s)
        if m and m.group(1):
            check.append({"loai": "json", "duong": js_path_expr(m.group(1)), "ss": "bang", "gt": lit(m.group(2))})
            continue
        m = re.search(r"pm\.expect\(\s*" + js_source + PATH_IN_JS + r"\s*\)\.to\.(?:not\.exist|be\.undefined)", s)
        if m and m.group(1):
            check.append({"loai": "json", "duong": js_path_expr(m.group(1)), "ss": "vang", "gt": ""})
            continue
        m = re.search(r"pm\.expect\(\s*" + js_source + PATH_IN_JS + r"\s*\)\.to\.(?:exist|be\.ok|not\.be\.undefined|not\.be\.null)", s) \
            or re.search(r"pm\.expect\(\s*" + js_source + r"\s*\)\.to\.have\.property\(\s*[\"']([^\"']+)[\"']\s*\)", s)
        if m and m.group(1):
            check.append({"loai": "json", "duong": js_path_expr(m.group(1)) if m.group(1).startswith((".", "[")) else m.group(1), "ss": "co", "gt": ""})
            continue
        missed.append(d)
    return fetch, check, missed


def convert_body(b, head: list) -> tuple[str, str]:
    """(thân, ghi chú). raw giữ nguyên, urlencoded thành chuỗi form, graphql thành JSON, formdata chỉ lấy trường chữ."""
    if not isinstance(b, dict):
        return "", ""
    mode = b.get("mode")
    if mode == "raw":
        return str(b.get("raw") or ""), ""
    if mode == "urlencoded":
        if not any(k.lower() == "content-type" for k, _ in head):
            head.append(["Content-Type", "application/x-www-form-urlencoded"])
        return "&".join(f"{x.get('key')}={x.get('value') or ''}" for x in b.get("urlencoded") or [] if isinstance(x, dict) and not x.get("disabled")), ""
    if mode == "graphql":
        g = b.get("graphql") or {}
        try:
            var = json.loads(g.get("variables") or "{}")
        except ValueError:
            var = {}
        return json.dumps({"query": g.get("query") or "", "variables": var}, ensure_ascii=False), ""
    if mode == "formdata":
        text = [x for x in b.get("formdata") or [] if isinstance(x, dict) and x.get("type") != "file" and not x.get("disabled")]
        file = [x for x in b.get("formdata") or [] if isinstance(x, dict) and x.get("type") == "file"]
        if not any(k.lower() == "content-type" for k, _ in head):
            head.append(["Content-Type", "application/x-www-form-urlencoded"])
        return "&".join(f"{x.get('key')}={x.get('value') or ''}" for x in text), (f"{len(file)} file field(s) not imported. " if file else "") + "Form data is sent as a URL-encoded form."
    if mode == "file":
        return "", "File body not imported."
    return "", ""


def convert_auth(a, head: list) -> str:
    if not isinstance(a, dict) or a.get("type") in (None, "noauth", "inherit"):
        return ""
    t = a.get("type")
    vals = {x.get("key"): x.get("value") for x in a.get(t) or [] if isinstance(x, dict)} if isinstance(a.get(t), list) else (a.get(t) or {})
    if t == "bearer" and vals.get("token"):
        head.append(["Authorization", "Bearer " + str(vals["token"])])
        return ""
    if t == "apikey" and vals.get("key") and (vals.get("in") or "header") == "header":
        head.append([str(vals["key"]), str(vals.get("value") or "")])
        return ""
    return f"Sign-in type {t} not imported: add the header yourself or use Keycloak."


def import_postman(code: str, data, envs: list[str], target_env: str = "") -> dict:
    """Nhập collection hay environment của Postman. Collection cùng tên được thay hẳn, không trộn với bản cũ."""
    if isinstance(data, str):
        try:
            data = json.loads(data)
        except ValueError:
            return {"loi": "This is not JSON. Export the collection from Postman as Collection v2.1 and paste or choose the file."}
    if not isinstance(data, dict):
        return {"loi": "Unknown file."}
    if "item" in data and isinstance(data.get("info"), dict):
        return import_set(code, data)
    if isinstance(data.get("values"), list) and "item" not in data:
        return import_env(code, data, envs, target_env)
    if data.get("_type") == "export" or "resources" in data:
        return {"loi": "This looks like an Insomnia export. Export it as Postman v2.1 from Insomnia, or from Postman, and import again."}
    return {"loi": "Not a Postman collection or environment."}


def import_set(code: str, d: dict) -> dict:
    dropped_name = str((d.get("info") or {}).get("name") or "Collection").strip()[:120] or "Collection"
    swap, base_vars, host, items, report = {}, {}, set(), [], []
    auth_drop = d.get("auth")
    script_count, fetch_transfer_count, check_transfer_count, missing_count = 0, 0, 0, 0

    def walk_items(item, directory, auth_parent):
        nonlocal script_count, fetch_transfer_count, check_transfer_count, missing_count
        for it in item or []:
            if not isinstance(it, dict):
                continue
            if isinstance(it.get("item"), list):
                walk_items(it["item"], (directory + "/" if directory else "") + str(it.get("name") or "Folder").replace("/", "-")[:60], it.get("auth") or auth_parent)
                continue
            req_item = it.get("request")
            if isinstance(req_item, str):
                req_item = {"method": "GET", "url": req_item}
            if not isinstance(req_item, dict):
                continue
            path_, gb, h, path_vars = parse_url(req_item.get("url"))
            if gb:
                base_vars[gb] = base_vars.get(gb, 0) + 1
            if h:
                host.add(h)
            head = [[str(x.get("key")), str(x.get("value") or "")] for x in req_item.get("header") or [] if isinstance(x, dict) and x.get("key") and not x.get("disabled")]
            head = [x for x in head if HEAD_NAME.fullmatch(x[0]) and x[0].lower() not in FORBIDDEN_SIGNS]
            write = []
            auth_error = convert_auth(req_item.get("auth") if req_item.get("auth") else auth_parent, head)
            if auth_error:
                write.append(auth_error)
            body, gc = convert_body(req_item.get("body"), head)
            if gc:
                write.append(gc)
            script = []
            before = []
            for e in it.get("event") or []:
                if not isinstance(e, dict):
                    continue
                line_list = (e.get("script") or {}).get("exec") or []
                line_list = line_list.split("\n") if isinstance(line_list, str) else [str(x) for x in line_list]
                if e.get("listen") == "test":
                    script += line_list
                elif e.get("listen") == "prerequest" and any(x.strip() for x in line_list):
                    before += line_list
            fetch, check, missed = convert_script(script)
            if any(x.strip() for x in script):
                script_count += 1
            fetch_transfer_count += len(fetch)
            check_transfer_count += len(check)
            missing_count += len(missed) + len([x for x in before if x.strip() and not x.strip().startswith("//")])
            if missed:
                write.append("Test script lines Jig did not convert:\n" + "\n".join(missed))
            if before:
                write.append("Pre-request script (Jig does not run scripts):\n" + "\n".join(before))
            x = {"ten": str(it.get("name") or path_)[:120], "pp": str(req_item.get("method") or "GET").upper(), "duong": swap_vars(path_, swap),
                 "dau": [[k, swap_vars(v, swap)] for k, v in head], "than": swap_vars(body, swap), "bo": dropped_name, "thu_muc": directory,
                 "lay": fetch, "kiem": check, "ghi_chu": "\n\n".join(write)}
            for k, v in path_vars.items():
                x.setdefault("_bien_duong", {})[rename(k)] = v
            items.append(x)
    walk_items(d.get("item"), "", auth_drop)
    clean, skip = [], []
    dropped_vars = {}
    for x in items:
        for k, v in x.pop("_bien_duong", {}).items():
            if v and VAR_NAME.fullmatch(k):
                dropped_vars.setdefault(k, v)
        r, error = clean_request(x)
        if error:
            skip.append(f"{x['ten']}: {error}")
        else:
            clean.append(r)
    for v in d.get("variable") or []:
        if isinstance(v, dict) and v.get("key") and not v.get("disabled"):
            k = rename(str(v["key"]))
            if VAR_NAME.fullmatch(k):
                dropped_vars[k] = str(v.get("value") if v.get("value") is not None else "")[:4000]
    orig_main = max(base_vars, key=base_vars.get) if base_vars else ""
    orig_name = rename(orig_main) if orig_main else ""
    with lock:
        file = read_file()
        old = config(code)
        child = [q for q in old["req"] if q.get("bo") != dropped_name]
        if len(child) + len(clean) > REQUEST_MAX:
            return {"loi": f"Up to {REQUEST_MAX} saved requests per project. This collection has {len(clean)}."}
        old["bo"][dropped_name] = {"bien": {k: v for k, v in dropped_vars.items() if k != orig_name}, "bien_goc": orig_name, "host": sorted(host)[:10]}
        file[code] = {**old, "req": child + clean}
        write_file(file)
    if orig_main:
        report.append(f"Requests used {{{{{orig_main}}}}} as the base URL. Set the base URL of each environment in Settings, or import a Postman environment that has {orig_main}.")
    if host:
        report.append("Requests with a full address (" + ", ".join(sorted(host)[:3]) + ") now use the base URL of the environment instead.")
    if swap:
        report.append("Renamed variables: " + ", ".join(f"{a} → {b}" for a, b in sorted(swap.items())[:10]) + ". In Jig a dot means a secret field.")
    if missing_count:
        report.append(f"{missing_count} script line(s) were not converted. They are kept in each request's notes.")
    return {"ok": True, "ten_bo": dropped_name, "so": len(clean), "thu_muc": len({x["thu_muc"] for x in clean if x["thu_muc"]}), "lay": fetch_transfer_count, "kiem": check_transfer_count,
            "bo_qua": skip[:20], "bao": report, **page(code)}


def import_env(code: str, d: dict, envs: list[str], target_env: str) -> dict:
    """Environment của Postman vào biến của một env. Biến trùng tên biến gốc của collection thành địa chỉ gốc của env."""
    if target_env not in envs:
        return {"loi": "Choose which environment this Postman environment is for.", "can_env": True, "ten_env": str(d.get("name") or "")[:80]}
    c = config(code)
    orig_name = {b.get("bien_goc") for b in c["bo"].values() if b.get("bien_goc")}
    var, root, skip = dict(c["bien"].get(target_env) or {}), c["goc"].get(target_env, ""), []
    number = 0
    for v in d.get("values") or []:
        if not isinstance(v, dict) or not v.get("key") or v.get("enabled") is False:
            continue
        k, vals = rename(str(v["key"])), str(v.get("value") if v.get("value") is not None else "")
        if k in orig_name and BASE_URL.fullmatch(vals.rstrip("/")):
            root = vals.rstrip("/")
            continue
        if not VAR_NAME.fullmatch(k) or len(vals) > 4000:
            skip.append(str(v["key"])[:40])
            continue
        var[k] = vals
        number += 1
    with lock:
        file = read_file()
        old = config(code)
        old["bien"][target_env] = var
        if root:
            old["goc"][target_env] = root
        file[code] = old
        write_file(file)
    report = [f"{number} variable(s) saved for {target_env}. They are kept on this Mac as plain text: move passwords and tokens to the secret file and use {{{{service.FIELD}}}}."]
    if root:
        report.append(f"Base URL of {target_env}: {root}.")
    if skip:
        report.append("Skipped: " + ", ".join(skip[:10]) + ".")
    return {"ok": True, "env": target_env, "so": number, "bao": report, **page(code)}


# ---------------------------------------------------------------- bộ có sẵn trong app

def sample_list() -> list[dict]:
    """Collection đóng gói cùng Jig (bo-mau/*.postman_collection.json): mã, tên, số request."""
    found = []
    for f in sorted(SAMPLE_DIR.glob("*.postman_collection.json")):
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue

        def counter(item):
            return sum(counter(x["item"]) if isinstance(x.get("item"), list) else 1 for x in item or [] if isinstance(x, dict))
        found.append({"ma": f.name.split(".")[0], "ten": str((d.get("info") or {}).get("name") or f.name)[:80],
                   "mo_ta": str((d.get("info") or {}).get("description") or "")[:400], "so": counter(d.get("item"))})
    return found


def import_sample(code: str, sample_code: str, envs: list[str]) -> dict:
    """Nhập một collection có sẵn. Tệp <mã>.env.json kèm theo điền địa chỉ gốc và biến cho env CÒN TRỐNG, không đè thứ đã có."""
    if not re.fullmatch(r"[a-z0-9-]{1,40}", sample_code or ""):
        return {"loi": "Unknown built-in collection."}
    try:
        d = json.loads((SAMPLE_DIR / f"{sample_code}.postman_collection.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"loi": "Unknown built-in collection."}
    k = import_set(code, d)
    if k.get("loi"):
        return k
    try:
        env_sample = json.loads((SAMPLE_DIR / f"{sample_code}.env.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        env_sample = {}
    report, need = [], [str(x) for x in env_sample.get("_can_dien") or [] if VAR_NAME.fullmatch(str(x))]
    with lock:
        file = read_file()
        old = config(code)
        for env, vals in env_sample.items():
            if env not in envs or not isinstance(vals, dict):
                continue
            g = str(vals.get("baseUrl") or "").rstrip("/")
            if g and not old["goc"].get(env) and BASE_URL.fullmatch(g):
                old["goc"][env] = g
                report.append(f"Base URL of {env}: {g}.")
            b = old["bien"].setdefault(env, {})
            new = [t for t, v in vals.items() if t != "baseUrl" and VAR_NAME.fullmatch(t) and isinstance(v, str) and t not in b]
            for t in new:
                b[t] = vals[t]
            if new:
                report.append(f"Variables of {env}: " + ", ".join(new) + ".")
        old["bien"] = {e: v for e, v in old["bien"].items() if v}
        file[code] = old
        write_file(file)
    missing = [e for e in envs if not old["goc"].get(e)]
    if missing:
        report.append("No base URL yet for " + ", ".join(missing) + ". Set it in Settings before running there.")
    if need:
        report.append("Add " + ", ".join(need) + " in Settings for each environment you run on. Values of names with pass or token are hidden after you save.")
    return {**k, "bao": report + [x for x in k.get("bao") or [] if not x.startswith("Requests used")], **page(code)}

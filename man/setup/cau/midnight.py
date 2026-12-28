"""Màn Setup Midnight (FR-209 đến FR-213): cầu của trang dựng theo prototype/screens/setup.js. Một ảnh (GET /setup/m) cho bảy tab, Save theo tab
(POST /setup/luu), Test từng ô địa chỉ (/setup/ep/thu), Test, thay, quên token theo đơn vị kết nối (NON-PROD và PROD tách riêng, FR-211),
Check everything (/setup/kiem-het), công cụ trên máy (10 công cụ, FR-213), chia sẻ.

Chỉ có cờ, tên, giờ: không bao giờ trả value token. Cài đặt riêng của Setup (tên hiển thị, tên tổ chức, nhớ mã, thời gian nghỉ PROD, công cụ trên rail,
đường công cụ thêm) ở CAU_SETUP_TEP (mặc định cạnh tệp mã xác nhận). Nhớ mã (codes.REMEMBER_SECONDS) được đặt theo tệp này
lúc cầu mở và khi Save. Nhớ mã theo tập của prototype (FR-212: Ask every time, 5, 15 min, 1 hour); chưa chọn là 15 phút như prototype (SAVED_DEF
security.remember), không còn 4 giờ cố định của 1.22. Về env thấp khi rảnh (AC-393, FR-233): cờ ve_thap và Idle time ở tệp này, chưa chọn thì bật,
15 phút (Q-G); trang đọc GET /setup/nghi."""

from __future__ import annotations

import concurrent.futures
import contextvars
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

import argo_sso
import argo_token
import cai_dat
import devops_xuat
import do_may
import du_an
import jig_cfg
import keychain
import to_chuc

from cau import activity, codes, config, confirm, connections, export, owner, prod_access, runner, tools, workspaces
from man.setup.cau import setup
from nguon.argo import login
from nguon.aws import sso  # AC-396: session_ok (đọc cache) cho giờ hết phiên AWS
from nguon.aws import env_profile  # profile theo env của workspace: Setup ghi, Secrets đọc (M-SM5)

SETTINGS = Path(os.environ.get("CAU_SETUP_TEP") or config.CODE_FILE.parent / "setup.json").expanduser()
REMEMBER = ("0", "5", "15", "60")  # phút, đúng tập của prototype (setup.js:235, FR-212)
REMEMBER_DEFAULT = "15"  # prototype SAVED_DEF security.remember
IDLE = ("5", "15", "30")
IDLE_DEFAULT = "15"
LEGACY_IDLE = "phien-prod.json"  # AC-393 (Q-S1 a): tệp cũ giữ cờ ve_thap; chỉ đọc để chuyển một lần (ai đã tắt thì giữ tắt). Giữ sau AC-367: máy cũ chưa mở cầu từ AC-393 vẫn chuyển được
RAIL = ("cho", "jenkins", "git", "argo", "secret", "ssh", "api")
UNITS = ("gitlab", "jenkins:np", "jenkins:prod", "argo:np", "argo:prod", "aws")
CHECK_EVERY = connections.CHECK_EVERY
_lock = threading.Lock()
_memo: dict[str, dict] = {}  # kết quả kiểm gần nhất theo đơn vị: tên người, phạm vi (không token)

# Kiểm dạng ô endpoint như prototype (setup.js:167, M-ST2): tên máy phải có dấu chấm; luật 1.22 (to_chuc.normalize) vẫn chạy khi Save
HOST_DOT = re.compile(r"^https://[^/\s]+\.[^/\s]+")
EP = {"general.ep.jenkins.np": "jenkins", "general.ep.jenkins.prod": "jenkins_prod", "general.ep.argo.np": "argo", "general.ep.argo.prod": "argo_prod",
      "general.gitlab": "gitlab", "general.sso": "aws"}

# Công cụ của tab Tools theo thứ tự prototype (setup.js:23-34). do_may.TOOLS có 7; git, kubectl, claude dò ở đây (PATH, thư mục quen, đường đặt ở Setup).
TOOLS = (
    ("python3", "Starting Jig", "brew install python"),
    ("git", "Tags, push, merge requests", "xcode-select --install"),
    ("ssh", "SSH", "Comes with macOS."),
    ("tmux", "SSH terminals that survive restarts", "brew install tmux"),
    ("aws", "Fetch Secrets, AWS SSO", "brew install awscli"),
    ("kubectl", "Pod logs from Argo CD", "brew install kubectl"),
    ("node", "Argo sign-in window", "brew install node"),
    ("brew", "Installing the tools above", "Get it from brew.sh"),
    ("claude", "Ask Claude on a host (SSH)", "npm install -g @anthropic-ai/claude-code"),
    ("ttyd", "Only with CAU_TERM=ttyd", "brew install ttyd"),
)
EXTRA = {"git": (["--version"], r"^git version "), "kubectl": (["version", "--client"], r"Client Version|^Client"), "claude": (["--version"], r"Claude Code|^\d+\.\d+")}
_versions: dict[str, str] = {}
_ver_busy = threading.Lock()


# ---------------------------------------------------------------- cài đặt riêng của Setup

def read() -> dict:
    try:
        d = json.loads(SETTINGS.read_text(encoding="utf-8"))
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def _write(d: dict) -> None:
    SETTINGS.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = SETTINGS.with_name(f"{SETTINGS.name}.{os.getpid()}.{threading.get_ident()}.tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as w:
        json.dump(d, w, ensure_ascii=False, indent=1, sort_keys=True)
    tmp.replace(SETTINGS)


def remember() -> str:
    v = str(read().get("remember", ""))
    return v if v in REMEMBER else REMEMBER_DEFAULT


def idle_min() -> str:
    v = str(read().get("idle_min") or "")
    return v if v in IDLE else IDLE_DEFAULT


def _legacy_idle() -> bool | None:
    """Cờ ve_thap của tệp cũ (chỉ có khi người dùng đã bấm công tắc), None khi không có hay hỏng."""
    try:
        k = json.loads((config.CODE_FILE.parent / LEGACY_IDLE).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    v = k.get("ve_thap") if isinstance(k, dict) else None
    return v if isinstance(v, bool) else None


def idle_on() -> bool:
    """AC-393: về env thấp khi rảnh. setup.json thắng; chưa có thì cờ của tệp cũ; chưa chọn bao giờ thì bật (Q-G)."""
    v = read().get("ve_thap")
    if isinstance(v, bool):
        return v
    old = _legacy_idle()
    return True if old is None else old


def nghi() -> dict:
    """GET /setup/nghi (AC-393, hợp đồng với vo AC-372): cả Mac, không theo workspace."""
    return {"ve_thap": idle_on(), "nghi_phut": int(idle_min()), "da_luu": isinstance(read().get("ve_thap"), bool)}


def apply() -> None:
    """Lúc cầu mở và sau Save: nhớ mã theo Setup (chưa chọn: 15 phút); chuyển cờ ve_thap của tệp cũ vào setup.json một lần (Q-S1 a).
    AC-367: không còn ghi kép sang phiên PROD cũ; setup.json là nguồn duy nhất (GET /setup/nghi)."""
    codes.REMEMBER_SECONDS = int(remember()) * 60
    with _lock:
        d = read()
        if not isinstance(d.get("ve_thap"), bool) and (old := _legacy_idle()) is not None:
            d["ve_thap"] = old
            _write(d)


def rail_hidden() -> list[str]:
    an = read().get("rail_an")
    return [t for t in RAIL if isinstance(an, list) and t in an]


# ---------------------------------------------------------------- đơn vị kết nối (FR-211)

def _ago(at: float | None) -> int | None:
    return None if not at else max(0, int((time.time() - at) // 60))


def _state(svc: str) -> tuple[bool | None, str]:
    st = connections.state.get(svc) or {}
    return (True, "") if st.get("tt") == "ok" else (False, st.get("chu", "")) if st.get("tt") == "loi" else (None, "")


def _ws() -> str:
    return str(workspaces.active().get("ma") or "")


def _pa_row(nguon: str, since: float | None) -> dict | None:
    """AC-365 (FR-233): dòng C-PROD-1 của nguồn đã đăng ký trong bộ đệm prod_access (chỉ đọc, không kiểm) cho thẻ PROD, khi nó mới hơn lần thẻ tự kiểm
    (since); chưa có kết quả thật, hay thẻ vừa kiểm sau đó, thì None (thẻ giữ kết quả của mình)."""
    r = prod_access.peek(nguon, _ws())
    ok = r and r["trang_thai"] in ("san_sang", "thieu", "tu_choi", "het_phien", "loi") and (since is None or r["luc"] > since)
    return r if ok else None


def _pa_check(nguon: str) -> dict | None:
    """AC-365: Test connection của thẻ PROD đi qua phép kiểm chủ nguồn đã đăng ký (prod_access.one fresh, chờ), một đường với hộp PROD access.
    Nguồn chưa đăng ký (one trả chua_kiem: AC-373, AC-379 chưa vào) hay workspace không dùng PROD (khong_dung) thì None: Setup kiểm như cũ."""
    r = prod_access.one(_ws(), nguon, fresh=True, wait=True)
    if r["trang_thai"] == "san_sang":
        return {"ok": True, "ten": r.get("danh_tinh") or ""}
    return None if r["trang_thai"] in ("khong_dung", "chua_kiem", "dang_kiem") else {"loi": r.get("ly_do") or "Not connected."}


def _left_exp(exp: float | None) -> int:
    """Số phút còn lại tới exp (giây epoch); không có exp thì 0. AC-502: thẻ Argo tính từ exp của keychain.info, không đọc value."""
    return max(0, int((exp - time.time()) // 60)) if isinstance(exp, (int, float)) else 0


def _argo_left(t: str) -> int:
    return _left_exp(keychain._exp(t))


def _left(m: int) -> str:
    return connections.left_text(m * 60)


def _expired(t: str) -> str:
    """Token Argo đã hết hạn: hết từ bao giờ theo khuôn ago của JIG.ago («2 h ago»), cho «Expires 2 h ago» và «Token expired 2 h ago. Sign in again.»
    của prototype (screens/setup.js conns: argo np exp, err). Không đọc được exp thì rỗng."""
    return _ago_exp(keychain._exp(t))


def _ago_exp(exp: float | None) -> str:
    """Lõi của _expired theo exp (giây epoch). Không có exp thì rỗng."""
    if not isinstance(exp, (int, float)):
        return ""
    m = max(0, (time.time() - exp) / 60)
    return "just now" if m < 1 else f"{round(m)} min ago" if m < 60 else f"{round(m / 60)} h ago" if m < 1440 else f"{round(m / 1440)} d ago"


def _expired_err(ago: str) -> str:
    return f"Token expired {ago}. Sign in again." if ago else "Token expired. Sign in again."


def units() -> dict:
    """Thẻ GitLab, Jenkins (np, prod), Argo CD (np, prod), AWS. ok: True Connected, False Needs attention, None Not set up (như stOf của prototype)."""
    s = cai_dat.status()
    out: dict = {}
    ok, err = _state("gitlab")
    m = _memo.get("gitlab", {})
    out["gitlab"] = {"url": to_chuc.url("gitlab"), "token": s["gitlab"], "ok": ok if s["gitlab"] else None, "err": err, "who": ("@" + m["ten"]) if m.get("ten") else "",
                     "scope": ", ".join(m.get("pham_vi") or []), "last": _ago(connections.checked_at.get("gitlab")), "label": "Personal access token"}
    jk = {}
    for k, svc, has in (("np", "jenkins", s["jenkins"]), ("prod", "jenkins_prod", s["jenkins_prod"])):
        ok, err = _state(svc)
        m = _memo.get(svc, {})
        jk[k] = {"url": to_chuc.cluster_url("jenkins", "nonprod" if k == "np" else "prod"), "token": has, "ok": ok if has else None, "err": err,
                 "who": m.get("ten") or "", "last": _ago(connections.checked_at.get(svc)), **({"vao": m["vao"]} if "vao" in m else {})}
    if has and (r := _pa_row("jenkins", connections.checked_at.get("jenkins_prod"))):  # AC-365: thẻ Jenkins PROD theo kết quả mới nhất của phép kiểm chung (prod_access)
        jk["prod"].update(ok=r["trang_thai"] == "san_sang", err="" if r["trang_thai"] == "san_sang" else r["ly_do"], who=r.get("danh_tinh") or jk["prod"]["who"])
    out["jenkins"] = jk
    i = keychain.info("ARGO_NONPROD_TOKEN")  # AC-502: cờ và exp qua đệm của cầu, không value
    if not i["co"] and argo_token.FILE.is_file():  # tệp token của bản trước FR-100 (Keychain từ chối lúc chuyển): đường cũ, hiếm
        st = argo_token.status("nonprod")
        gone = _expired(argo_token.read_token("nonprod")) if st["co"] and st["con_phut"] <= 0 else ""
    else:
        st = {"co": i["co"] and i["exp"] is not None, "con_phut": _left_exp(i["exp"])}  # E-K7: value không phải JWT thì token False như argo_token.status
        gone = _ago_exp(i["exp"]) if st["co"] and st["con_phut"] <= 0 else ""  # prototype: Expires 2 h ago
    av = _argo_np_wait()
    m = _memo.get("argo:np", {})
    np = {"url": to_chuc.cluster_url("argo", "nonprod"), "token": st["co"], "ok": (st["con_phut"] > 0) if st["co"] else None,
          "err": "" if not st["co"] or st["con_phut"] > 0 else _expired_err(gone), "who": m.get("ten") or "",
          "exp": ("in " + _left(st["con_phut"])) if st["co"] and st["con_phut"] > 0 else gone, "last": _ago(m.get("luc")),
          "dang": bool(av.get("dang")), "bao": av.get("bao", ""), "nhac": av.get("nhac", ""), "kieu": av.get("kieu", ""), "cach": av.get("cach", "")}
    if m.get("loi") and np["ok"]:
        np.update(ok=False, err=m["loi"])
    prod: dict = {"url": to_chuc.cluster_url("argo", "prod"), "last": _ago(_memo.get("argo:prod", {}).get("luc")), "dang": bool(_argo_prod["dang"]), "bao": _argo_prod["bao"]}
    i = keychain.info("ARGO_PROD_TOKEN")  # AC-502: cờ và exp, không value
    if i["co"]:
        left = _left_exp(i["exp"])
        gone = "" if left else _ago_exp(i["exp"])
        prod.update(token=True, ok=left > 0 and not _memo.get("argo:prod", {}).get("loi"), err=_memo.get("argo:prod", {}).get("loi") or ("" if left else _expired_err(gone)),
                    exp=("in " + _left(left)) if left else gone, who=_memo.get("argo:prod", {}).get("ten", ""))
        if r := _pa_row("argo", _memo.get("argo:prod", {}).get("luc")):  # AC-365: như Jenkins PROD
            prod.update(ok=r["trang_thai"] == "san_sang" and left > 0, err="" if r["trang_thai"] == "san_sang" and left > 0 else (r["ly_do"] if r["trang_thai"] != "san_sang" else prod["err"]),
                        who=r.get("danh_tinh") or prod["who"])
    else:
        prod.update(token=False, ok=None, err="", who="", exp="")
    out["argo"] = {"np": np, "prod": prod}
    row = connections.aws_row(s)
    tools_ok = bool(s["aws_cli"] and s["boto3"])
    end = connections.sso_expiry(s["aws_phien"]) if s["aws_phien"] else None
    aws_ok = True if row["tt"] in ("ok", "vua") else (False if row["chu"] == "SSO sign-in expired" else None)
    if aws_ok and end and (end <= time.time() or sso.session_ok(s["aws_phien"])[1] is None):
        end = None  # AC-396 (FR-228): expiresAt là hạn access token (~1 giờ); có refreshToken hay đã quá mốc mà sts còn nhận thì không biết hạn phiên → không hiện giờ
    out["aws"] = {"url": to_chuc.url("aws"), "ok": aws_ok, "err": row["chu"] if aws_ok is False else "", "tools": tools_ok, "brew": s["brew"],
                  "who": ("SSO · " + s["aws_phien"]) if aws_ok else "", "exp": ("Session ends " + time.strftime("%H:%M", time.localtime(end))) if aws_ok and end else "",
                  "profiles": len(s["aws_profile"]), "dang": s["aws"]["dang"] or s["cai"]["dang"], "cai_dang": s["cai"]["dang"], "loi": s["aws"]["loi"] or s["cai"]["loi"],
                  "chu": row["chu"]}
    return out


def _argo_np_wait() -> dict:
    """Năm khoá chờ của đăng nhập Argo nonprod (dang, bao, kieu, cach, nhac), chỉ đọc khoá và báo cáo trong bộ nhớ. units() và waiting() dùng chung (AC-502)."""
    app, cau = login.argo_app_state(), login.argo_lock.locked()
    return {"dang": cau or bool(app), "bao": login.argo_reports.get("bao", ""), "kieu": "app" if app else "cau" if cau else "", "cach": app.get("kieu", ""),
            "nhac": "Still waiting for sign-in." if app.get("lai") and time.time() - app["lai"] < login.ARGO_REMIND_TTL else ""}


def waiting() -> dict:
    """AC-456: trạng thái chờ cho vòng poll của trang (đăng nhập AWS, cài AWS tools, Argo, Argo PROD, phiên bản công cụ). Cùng khoá và cùng nghĩa với
    conn.aws, conn.argo.np, conn.argo.prod, tools.v_cho của view(), nhưng chỉ đọc khoá và báo cáo trong bộ nhớ: không đọc Keychain, không chạy lệnh.
    Trang gọi view() (GET /setup/m) đúng một lần khi hết chờ."""
    np = _argo_np_wait()
    cai, aws = cai_dat.settings_lock.locked(), cai_dat.aws_lock.locked()
    return {"aws": {"dang": aws or cai, "cai_dang": cai, "loi": cai_dat.aws_report.get("loi", "") or cai_dat.install_report.get("loi", "")},
            "argo": {"np": np, "prod": {"dang": bool(_argo_prod["dang"]), "bao": _argo_prod["bao"]}}, "v_cho": _ver_busy.locked()}


def _check_argo(which: str) -> dict:
    """Gọi userinfo của Argo cụm này bằng token đang giữ (không gửi token cụm kia). Kết quả vào _memo."""
    url = to_chuc.cluster_url("argo", "nonprod" if which == "np" else "prod")
    if which == "np":
        t = argo_token.read_token("nonprod")
    else:
        try:
            t = keychain.get("ARGO_PROD_TOKEN")
        except keychain.KeychainError:
            t = ""
    key = "argo:" + which
    if not url:
        return {"loi": "No address yet. Set it in General."}
    if not t:
        return {"loi": "No token yet."}
    try:
        d = argo_sso.fetch_json(url.rstrip("/") + "/api/v1/session/userinfo", token=t)
        res = {"ok": True, "ten": d.get("username") or ""} if d.get("loggedIn") else {"loi": "Argo did not accept this token. Sign in again."}
    except (OSError, ValueError):
        res = {"loi": "Cannot reach Argo. Check your VPN or network."}
    _memo[key] = {**({"ten": res["ten"]} if res.get("ok") else {"loi": res["loi"]}), "luc": time.time()}
    return res


def check(u: str) -> dict:
    """Test connection của một đơn vị."""
    if u not in UNITS:
        return {"loi": "Unknown connection."}
    if u in ("jenkins:prod", "argo:prod") and (k := _pa_check(u.split(":")[0])) is not None:
        if u == "argo:prod":
            _memo["argo:prod"] = {**({"ten": k["ten"]} if k.get("ok") else {"loi": k["loi"]}), "luc": time.time()}
        return k
    if u in ("gitlab", "jenkins:np", "jenkins:prod"):
        svc = {"gitlab": "gitlab", "jenkins:np": "jenkins", "jenkins:prod": "jenkins_prod"}[u]
        k = connections.setup_check(svc)
        if not k.get("loi"):
            _memo[svc] = {x: k[x] for x in ("ten", "pham_vi", "vao") if x in k}
        return k
    if u == "argo:np":
        return _check_argo("np")
    if u == "argo:prod":
        return _check_argo("prod")
    row = connections.aws_row(cai_dat.status())
    return {"ok": True} if row["tt"] in ("ok", "vua") else {"loi": row["chu"]}


def check_all(stale_only: bool = False) -> dict:
    """Check everything (FR-209: kiểm lại thật). stale_only: lúc mở Setup chỉ kiểm đơn vị đã quá 5 phút (như chỉ báo Connections)."""
    if not stale_only:
        keychain.forget()  # AC-502 (B-9): Check everything đọc Keychain thật
    s = cai_dat.status()
    todo = []
    for u, has, svc in (("gitlab", s["gitlab"], "gitlab"), ("jenkins:np", s["jenkins"], "jenkins"), ("jenkins:prod", s["jenkins_prod"], "jenkins_prod")):
        if has and (not stale_only or time.time() - connections.checked_at.get(svc, 0) >= CHECK_EVERY):
            todo.append(u)
    if argo_token.status("nonprod")["co"] and (not stale_only or time.time() - (_memo.get("argo:np") or {}).get("luc", 0) >= CHECK_EVERY):
        todo.append("argo:np")
    if not stale_only:
        todo.append("argo:prod")
    if not stale_only:
        prod_access.forget()  # AC-364: Check everything kiểm lại cả hộp PROD access
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        list(ex.map(lambda c, u: c.run(check, u), [contextvars.copy_context() for _ in todo], todo))  # AC-365: luồng của pool không mang workspace của yêu cầu (ContextVar); thẻ PROD kiểm qua prod_access theo workspace
    if not stale_only:
        tools.scan_tools(True)
        _versions.clear()
    return view()


def save_token(u: str, value: str, user: str = "") -> dict:
    """Test and save (FR-211, M-ST16): thử trước, dịch vụ nhận thì mới vào Keychain. Jenkins ghép User ID:token như 1.22."""
    value = str(value or "").strip()
    if u == "gitlab":
        k = setup.setup_token("GITLAB_PAT", value)
        if not k.get("loi"):
            _memo["gitlab"] = {x: k[x] for x in ("ten", "pham_vi") if x in k}
        return k
    if u in ("jenkins:np", "jenkins:prod"):
        user = str(user or "").strip()
        if not user:
            return {"loi": "Enter your Jenkins user ID."}
        k = setup.setup_token("JENKINS_NONPROD_TOKEN" if u == "jenkins:np" else "JENKINS_PROD_TOKEN", user + ":" + value)
        if not k.get("loi"):
            _memo["jenkins" if u == "jenkins:np" else "jenkins_prod"] = {x: k[x] for x in ("ten", "vao") if x in k}
            if u == "jenkins:prod":
                prod_access.forget("jenkins")  # AC-364: token PROD mới, hộp PROD access kiểm lại
        return k
    if u == "argo:np":
        k = setup.setup_argo(value)
        return k if k.get("loi") else _check_argo("np")
    if u == "argo:prod":
        k = _keep_argo_prod(re.sub(r"^\d+:", "", value))
        if k.get("loi"):
            return k
        prod_access.forget("argo")  # AC-364
        return check("argo:prod")
    return {"loi": "Unknown connection."}


def _keep_argo_prod(t: str) -> dict:
    """D-18 (Q-M10): token Argo PROD (dán ở hộp token hay lấy từ Sign in to Argo của phần PROD) vào Keychain ARGO_PROD_TOKEN sau khi chính Argo PROD nhận nó.
    Không bao giờ ghi ra đĩa thường, nhật ký chỉ ghi tên khoá."""
    if not re.fullmatch(r"[\w-]+\.[\w-]+\.[\w-]+", t) or not argo_sso.still_valid(t):
        return {"loi": "This is not an Argo token, or it has expired."}
    url = to_chuc.cluster_url("argo", "prod")
    if not url:
        return {"loi": "No Argo PROD address yet. Set it in General."}
    try:
        if not argo_sso.fetch_json(url.rstrip("/") + "/api/v1/session/userinfo", token=t).get("loggedIn"):
            return {"loi": "Argo PROD did not accept this token."}
        keychain.put("ARGO_PROD_TOKEN", t)
    except keychain.KeychainError as e:
        return {"loi": str(e) + " Nothing was written to disk."}
    except (OSError, ValueError):
        return {"loi": "Argo PROD did not accept this token, or cannot be reached."}
    activity.log_event("CAI-DAT", "token", "ARGO_PROD_TOKEN")
    runner.memory.clear()
    return {"ok": True}


# FR-211 (M-ST4), FR-199, D-43: Sign in to Argo bằng trình duyệt cho cả cụm PROD, như NON-PROD. argo_sso.py ở chế độ prod (JIG_ARGO_CUM=prod) in token ra ống,
# không ghi tệp; cầu của Setup đưa token đó vào Keychain ARGO_PROD_TOKEN qua cùng chốt với ô dán token (D-18). Ghi Argo PROD vẫn cần phiên PROD (FR-173).
ARGO_LINE = re.compile(r"^JIG_ARGO_PROD_TOKEN (\S+)$", re.M)
_argo_prod: dict = {"dang": False, "bao": "", "huy": False}
_argo_prod_child: dict = {}
_argo_prod_lock = threading.Lock()


def _argo_sso_py() -> str:
    return os.environ.get("CAU_ARGO_SSO_PY") or str(Path(config.BRIDGE_FILE).resolve().parent / "argo_sso.py")


def _run_argo_prod() -> None:
    rc, said = 1, ""
    try:
        p = _argo_prod_child["p"] = subprocess.Popen([sys.executable, _argo_sso_py()], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
                                                     env=owner.child_env(JIG_ARGO_CUM="prod"))
        try:
            out = p.communicate(timeout=330)[0] or ""
        except subprocess.TimeoutExpired:
            p.kill()
            out = p.communicate()[0] or ""
        rc = p.returncode
        m = ARGO_LINE.search(out)
        if rc == 0 and m:
            said = _keep_argo_prod(m.group(1)).get("loi", "")
            if not said:
                prod_access.forget("argo")  # AC-364: Sign in Argo PROD xong
                check("argo:prod")
        elif not _argo_prod["huy"]:
            rest = ARGO_LINE.sub("", out).strip().splitlines()
            said = rest[-1] if rest else "Argo PROD sign-in did not finish."
    except OSError as e:
        said = "Could not open sign-in: " + type(e).__name__
    finally:
        _argo_prod_child.pop("p", None)
        _argo_prod.update(dang=False, bao=activity.log_text(said, 200))
        activity.log_event("ARGO-LOGIN", "cum=prod rc=%s" % rc)
        _argo_prod_lock.release()


def argo_prod_login() -> dict:
    """Sign in to Argo của phần PROD (Setup › Connections): mở trang đăng nhập SSO của Argo PROD trong trình duyệt, chờ nền, token vào Keychain."""
    if not to_chuc.cluster_url("argo", "prod"):
        return {"loi": "No Argo PROD address yet. Set it in General."}
    if not _argo_prod_lock.acquire(blocking=False):
        return {"loi": "Already waiting for Argo PROD sign-in."}
    _argo_prod.update(dang=True, bao="", huy=False)
    owner.spawn(_run_argo_prod)  # AC-201: luồng nền chỉ qua owner.spawn
    return {"ok": True}


def argo_prod_cancel() -> dict:
    p = _argo_prod_child.get("p")
    if p:
        _argo_prod["huy"] = True
        p.terminate()
    return {"ok": True}


FORGET = {"gitlab": ("GITLAB_PAT", "gitlab"), "jenkins:np": ("JENKINS_NONPROD_TOKEN", "jenkins"), "jenkins:prod": ("JENKINS_PROD_TOKEN", "jenkins_prod"),
          "argo:np": ("ARGO_NONPROD_TOKEN", "argo:np"), "argo:prod": ("ARGO_PROD_TOKEN", "argo:prod")}


def forget(u: str) -> dict:
    """Forget (FR-211): xoá token khỏi Keychain (và tệp token Argo cũ nếu còn), trạng thái về Not set up."""
    if u not in FORGET:
        return {"loi": "Unknown connection."}
    name, svc = FORGET[u]
    try:
        keychain.delete(name)
    except keychain.KeychainError as e:
        return {"loi": "Token not removed: " + str(e)}
    if u == "argo:np":
        try:
            cai_dat.argo_file().unlink(missing_ok=True)
        except OSError:
            pass
        runner.delete_buffer("argo-app", every=True)
    with connections.lock:
        connections.state.pop(svc, None)
        connections.checked_at.pop(svc, None)
    _memo.pop(svc, None)
    if u in ("jenkins:prod", "argo:prod"):
        prod_access.forget(u.split(":")[0])  # AC-364
    runner.memory.clear()
    activity.log_event("CAI-DAT", "quen-token", name)
    return {"ok": True, **view()}


# ---------------------------------------------------------------- ô endpoint (FR-210)

def ep_error(v: str) -> str:
    """Câu lỗi của prototype (setup.js:167), rỗng là hợp lệ. Chạy cả ở trang khi gõ."""
    if not v:
        return ""
    if re.search(r"\s", v):
        return "No spaces in an address."
    if not v.startswith("https://"):
        return "Use https:// at the start."
    if not HOST_DOT.match(v):
        return "Add a host name, like https://jenkins.example.com"
    return ""


def ep_test(key: str, url: str) -> dict:
    """Test của một ô: một GET không token (to_chuc.check), kèm thời gian trả lời cho «✓ Reachable · N ms»."""
    name = EP.get(key)
    if not name:
        return {"loi": "Unknown address."}
    url = str(url or "").strip()
    e = ep_error(url) if url and key.startswith("general.ep.") else ""
    if e:
        return {"ok": False, "msg": e}
    t0 = time.monotonic()
    r = to_chuc.check(name, url)
    ms = int((time.monotonic() - t0) * 1000)
    if r.get("not_set"):
        return {"ok": False, "msg": "Not set", "not_set": True}
    if r.get("loi"):
        return {"ok": False, "msg": r["loi"], "ms": ms}
    if not r.get("nhan_ra"):
        return {"ok": False, "msg": r.get("ket_qua", ""), "ms": ms}
    return {"ok": True, "ms": ms, "msg": r.get("ket_qua", "")}


# ---------------------------------------------------------------- công cụ (FR-213)

def _extra_path(name: str) -> tuple[str, str]:
    own = (read().get("cong_cu") or {}).get(name) if isinstance(read().get("cong_cu"), dict) else None
    if own and do_may.runs(own):
        return own, "nguoi-dung"
    p = shutil.which(name, path=os.environ.get("PATH", ""))
    if p and do_may.runs(p):
        return p, "path"
    for d in do_may.usual_dirs():
        q = os.path.join(d, name)
        if do_may.runs(q):
            return q, "thu-muc"
    return "", ""


def _ask_version(name: str, path: str) -> str:
    ask = EXTRA[name][0] if name in EXTRA else do_may.TOOLS[name]["ask"]
    try:
        r = subprocess.run([path, *ask], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=do_may.ASK_TIMEOUT,
                           env={"PATH": "/usr/bin:/bin:/usr/sbin:/sbin", "HOME": str(Path.home()), "LANG": "C"})
        said = (r.stdout + "\n" + r.stderr).strip().splitlines()
    except (OSError, subprocess.SubprocessError):
        return ""
    return (said[0] if said else "")[:60]


def _versions_bg(rows: list[dict]) -> None:
    def go():
        try:
            with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
                for path, v in zip([r["path"] for r in rows], ex.map(lambda r: _ask_version(r["n"], r["path"]), rows)):
                    _versions[path] = v
        finally:
            _ver_busy.release()
    if rows and _ver_busy.acquire(blocking=False):
        owner.spawn(go)  # AC-201: luồng nền chỉ qua owner.spawn (bản sao ngữ cảnh); việc này của cả Mac, không đọc Project


def tool_rows() -> dict:
    """10 hàng theo prototype: đường, phiên bản (hỏi một lần mỗi đường, chạy nền), Used for, cách cài. ttyd không cần ở đường pty (FR-89)."""
    known = {r["ten"]: r for r in setup.tool_rows()}
    rows = []
    for n, use, inst in TOOLS:
        if n in known:
            r = known[n]
            path, src, env = (r["duong"] if r["co"] else ""), r["nguon"], r.get("bien", "")
            optional = bool(r.get("khong_can"))
        else:
            path, src = _extra_path(n)
            env, optional = "", False
        rows.append({"n": n, "path": path, "src": src, "env": env if src == "env" else "", "for": use, "inst": inst, "optional": optional, "v": _versions.get(path, "") if path else "",
                     "own": n in EXTRA})
    missing = [r for r in rows if r["path"] and r["path"] not in _versions]
    _versions_bg(missing)
    return {"ds": rows, "v_cho": bool(missing)}


def tool_path(name: str, path: str) -> dict:
    """Set path… (Check and use): công cụ của do_may đi qua do_may.check (1.22); git, kubectl, claude kiểm ở đây và lưu ở tệp Setup."""
    if name in do_may.TOOLS:
        k = setup.setup_tool_check(name, path)
        _versions.clear()
        return k
    if name not in EXTRA:
        return {"loi": "Unknown tool."}
    path = os.path.expanduser(str(path or "").strip())
    if not path:
        with _lock:
            d = read()
            (d.get("cong_cu") or {}).pop(name, None)
            _write(d)
        return {"ok": True}
    if not os.path.isabs(path) or len(path) > 1024 or "\n" in path:
        return {"loi": "Enter the full path, starting with /."}
    if not os.path.exists(path):
        return {"loi": f"There is no file at {path}."}
    if not do_may.runs(path):
        return {"loi": f"{path} is not a program Jig can run."}
    said = _ask_version(name, path)
    if not re.search(EXTRA[name][1], said):
        return {"loi": f"{path} does not look like {name}."}
    with _lock:
        d = read()
        d["cong_cu"] = {**(d.get("cong_cu") if isinstance(d.get("cong_cu"), dict) else {}), name: path}
        _write(d)
    _versions[path] = said
    activity.log_event("CAI-DAT", "cong-cu", name)
    return {"ok": True, "phien_ban": said}


def tool_scan() -> dict:
    tools.scan_tools(True)
    _versions.clear()
    return tool_rows()


# ---------------------------------------------------------------- Save theo tab (FR-209)

def _aws_map() -> dict:
    """{mã workspace của trang ('all' = All projects): {ENV: profile}} từ nguon/aws/env_profile (Secrets đọc cùng tệp)."""
    return {(w or "all"): m for w, m in env_profile.read().items()}


def save(tab: str, values: dict) -> dict:
    """Save changes: chỉ khoá của tab đang mở. Sai thì báo theo khoá (hang) và không lưu gì của tab đó."""
    if not isinstance(values, dict) or tab not in ("general", "workspaces", "security", "tools", "sharing"):
        return {"loi": "Nothing to save."}
    vals = {str(k): v for k, v in values.items() if str(k).startswith(tab + ".")}
    if not vals:
        return {"loi": "Nothing to save."}
    wrong: dict = {}
    if tab == "general":
        addr = {}
        for k, v in vals.items():
            if k in EP:
                v = str(v or "").strip()
                e = ep_error(v) if k.startswith("general.ep.") else ""
                if e:
                    wrong[k] = e
                else:
                    addr[EP[k]] = v
            elif k == "general.ep.preprod" and str(v) not in ("np", "prod"):
                wrong[k] = "PREPROD uses NON-PROD or PROD."
            elif k in ("general.name", "general.org") and len(str(v or "")) > 120:
                wrong[k] = "Use up to 120 characters."
        if not wrong and addr:
            k2 = to_chuc.save(addr)
            if k2.get("loi"):
                back = {v: k for k, v in EP.items()}
                return {"loi": k2["loi"], "hang": {back[n]: m for n, m in (k2.get("hang") or {}).items() if n in back}}
            runner.memory.clear()
            activity.log_event("CAI-DAT", "to-chuc", *k2.get("doi", []))
        if wrong:
            return {"loi": "Fix the address marked in red first.", "hang": wrong}
        if "general.ep.preprod" in vals:
            r = to_chuc.set_preprod_uses("prod" if vals["general.ep.preprod"] == "prod" else "nonprod")
            if r.get("loi"):
                return {"loi": r["loi"]}
            runner.memory.clear()
        with _lock:
            d = read()
            for k, f in (("general.name", "ten"), ("general.org", "to_chuc")):
                if k in vals:
                    d[f] = " ".join(str(vals[k] or "").split())
            _write(d)
    elif tab == "workspaces":
        profiles, by_ws = set(cai_dat.read_aws()[1]), {}
        for k, v in vals.items():
            parts = k.split(".")
            if len(parts) != 3 or (v and str(v) not in profiles):
                wrong[k] = "Pick a profile on this Mac."
                continue
            by_ws.setdefault("" if parts[1] == "all" else parts[1], {})[parts[2].upper()] = str(v or "")
        if wrong:
            return {"loi": "Pick a profile on this Mac.", "hang": wrong}
        for w, m in by_ws.items():
            env_profile.write(w, m)
    elif tab == "security":
        if "security.remember" in vals and str(vals["security.remember"]) not in REMEMBER:
            wrong["security.remember"] = "Pick one of the times."
        if "security.idleMin" in vals and str(vals["security.idleMin"]) not in IDLE:
            wrong["security.idleMin"] = "Pick one of the times."
        if wrong:
            return {"loi": "Pick one of the times.", "hang": wrong}
        with _lock:
            d = read()
            if "security.remember" in vals:
                d["remember"] = str(vals["security.remember"])
            if "security.idleMin" in vals:
                d["idle_min"] = str(vals["security.idleMin"])
            if "security.idle" in vals:
                d["ve_thap"] = vals["security.idle"] is True
            _write(d)
        apply()
        if "security.remember" in vals:
            codes.forget_code("doi-thoi-gian")
    elif tab == "tools":
        with _lock:
            d = read()
            an = set(rail_hidden())
            for k, v in vals.items():
                t = k.removeprefix("tools.rail.")
                if t in RAIL:
                    (an.discard if v is not False else an.add)(t)
            d["rail_an"] = [t for t in RAIL if t in an]
            _write(d)
    elif tab == "sharing":
        x = export.export_view()
        on = vals.get("sharing.on", x["bat"]) is True
        items = set(x["du_an"])
        for k, v in vals.items():
            if k.startswith("sharing.p."):
                (items.add if v is True else items.discard)(k.removeprefix("sharing.p."))
        r = export.setup_export(on, sorted(items))
        if r.get("loi"):
            return {"loi": r["loi"]}
    activity.log_event("CAI-DAT", "luu", tab, str(len(vals)))
    return {"ok": True, "so": len(vals), **view()}


def sharing_off() -> dict:
    """Turn off and remove the file (1.22, giữ theo L2)."""
    r = export.setup_export(False, export.export_view()["du_an"])
    return r if r.get("loi") else {**r, **view()}


# ---------------------------------------------------------------- ảnh của trang

# D-F6 (PRD theme Frost 2026-12-14, M-ST19), D-S2 (PRD theme Storm 2026-12-15, AC-655, M-ST20): tên và câu của theme trong ô chọn ở Setup › Appearance; Lunar: PRD theme Lunar 2026-12-23, D-L7.
# Theme khác có tệp ui/theme/<id>.css: tên tệp, câu là đường tệp.
THEME_TEN = {"midnight": ("Midnight", "Pure black, indigo glow"), "frost": ("Frost", "Obsidian winter, snowfall"),
             "storm": ("Storm", "Obsidian rain, distant lightning"), "lunar": ("Lunar New Year", "Obsidian Tết, peach blossom and fireworks")}
THEME_TT = tuple(THEME_TEN)  # thứ tự trong ô chọn (D-L7); theme lạ xếp sau, theo tên


def _themes() -> list[dict]:
    d = config.UI_DEV / "theme"
    out = []
    for p in sorted(d.glob("*.css"), key=lambda p: (THEME_TT.index(p.stem) if p.stem in THEME_TT else len(THEME_TT), p.stem)):
        ten, cau = THEME_TEN.get(p.stem, (p.stem.capitalize(), f"ui/theme/{p.name}"))
        out.append({"id": p.stem, "name": ten, "sub": cau})
    return out


def _code() -> dict:
    f = config.CODE_FILE
    try:
        at = f.stat().st_mtime if f.is_file() else 0
    except OSError:
        at = 0
    return {"set": bool(at), "changed": _ago(at) if at else None, "remember": remember(), "places": confirm.CODE_PLACES}


def _shared_at() -> int | None:
    try:
        return _ago(devops_xuat.OUT.stat().st_mtime) if devops_xuat.OUT.is_file() else None
    except OSError:
        return None


def view() -> dict:
    """Ảnh cho trang Setup Midnight. Không token, không value."""
    d = read()
    rows = {r["ten"]: r for r in to_chuc.rows()}
    addr = {k: {"url": rows[n]["url"], "src": rows[n]["nguon"], "var": rows[n]["bien"] if rows[n]["nguon"] == "env" else "", "fallback": rows[n]["mac_dinh"]}
            for k, n in EP.items()}
    ws = workspaces.view()
    items = du_an.all_items()
    p = du_an.current()
    profiles = sorted(cai_dat.read_aws()[1])
    x = export.export_view()
    return {
        "ten": d.get("ten") or "", "to_chuc": d.get("to_chuc") or "", "addr": addr, "preprod": "prod" if to_chuc.preprod_uses() == "prod" else "np",
        "preprod_env": bool(os.environ.get("JIG_PREPROD_USES")),
        "conn": units(), "code": _code(), "idle": {"on": idle_on(), "min": idle_min()},
        "prod_access": prod_access.view(_ws()),  # AC-364, AC-365 (FR-233): hộp PROD access đầu tab Connections; không còn ảnh phiên PROD
        "tools": tool_rows(), "term_ttyd": config.TERM_MODE == "ttyd", "rail_an": rail_hidden(),
        "ws": ws, "du_an": {"ma": p["ma"], "ten": p["ten"]},
        "du_an_ds": [{"ma": i["ma"], "ten": i["ten"], "mau": i.get("mau", 0), "so_repo": len(i["repos"]), "envs": i.get("envs", []), "co_san": bool(i.get("co_san")),
                      "nhom": i.get("gitlab_nhom", ""), "tag": i.get("sm_tag", ""), "doi_chieu": bool(i.get("doi_chieu")),
                      "repos": [{"ten": r, "dung": not m.get("tat")} for r, m in sorted(i["repos"].items())]} for i in items],
        "aws_profiles": profiles, "aws_env": _aws_map(),
        "xuat": {**x, "luc": _shared_at()}, "themes": _themes(), "lien_ket": cai_dat.links(),
        # L2 (1.22): bản dựng thiếu skill; lần chuyển token vào Keychain hỏng (FR-100); dòng đã chuyển thư mục dữ liệu (FR-140, chỉ máy từng có thư mục cũ)
        "skill": (config.SKILLS / "jenkins/scripts/jenkins.py").is_file(), "keychain": cai_dat.migration_report.get("loi", ""), **({"chuyen": c} if (c := jig_cfg.move_line()) else {}),
    }

"""FR-101 (quyết định 23/11), FR-122: phiên đăng nhập PROD riêng của vai DevOps.

Một bước «Sign in to PROD…»: AWS SSO role của prod (profile prod trong ~/.aws/config), cộng Jenkins PROD (token Keychain, kiểm nhẹ
`kiem jenkins_prod`) và Argo PROD khi Setup có địa chỉ Argo PROD riêng. Phiên chỉ nằm trong bộ nhớ tiến trình cầu: thoát app là mất,
không tệp nào giữ phiên hay token. Token Argo PROD cũng chỉ ở bộ nhớ, đưa cho tiến trình con qua biến khi gọi Argo của cụm prod.
Hạn: theo hạn role credentials AWS đọc được (`aws configure export-credentials`, tức hạn của permission set, 1–12 giờ), không đọc được
thì 1 giờ. Tệp cạnh tệp vai chỉ giữ ô «Return to the lowest env after 15 min idle on PROD».
"""

from __future__ import annotations

import datetime
import getpass
import json
import os
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

import cai_dat
import to_chuc

from cau import activity, config, owner

DEFAULT_TTL = 3600  # permission set mặc định của IAM Identity Center
MAX_TTL = 12 * 3600
RENEW_WARN_MIN = 10  # chip vàng kèm renew
IDLE_MIN = 15
STEP_TIMEOUT = 300
ENDED = "PROD session ended. Sign in again to continue."
NEEDED = "Production needs its own sign-in. Use Sign in to PROD…"
NO_PROFILE = "No AWS profile for PROD yet. Add one in Setup › AWS: List accounts, tick the prod account and its role, then Add profiles."
SETTINGS_FILE = Path(os.environ.get("CAU_PHIEN_PROD_TEP") or config.CODE_FILE.parent / "phien-prod.json").expanduser()  # cạnh tệp mã xác nhận (FR-173: không còn vai.json)
ARGO_SSO = os.environ.get("CAU_ARGO_SSO_PY") or str(Path(config.BRIDGE_FILE).resolve().parent / "argo_sso.py")
PROD_NAME = re.compile(r"(^|[^a-z])prod($|[^a-z])", re.I)  # prod, aeh-prod, prod-admin; không nhận nonprod, preprod
ARGO_LINE = re.compile(r"^JIG_ARGO_PROD_TOKEN (\S+)$", re.M)

_lock = threading.Lock()
_session: dict = {}  # bat_dau, het, ai, profile, jenkins, argo (chỉ trạng thái, không token)
_secret: dict = {}  # argo: token Argo PROD, chỉ bộ nhớ
_flags = {"da": False, "bao_het": False}
_job = {"dang": False, "buoc": "", "loi": "", "huy": False}
_child: dict = {}


def _aws() -> str | None:
    return cai_dat.aws_cli()


def profiles() -> list[str]:
    """Profile của prod trong ~/.aws/config: tên hay role có chữ prod đứng riêng (không nonprod, preprod)."""
    return sorted(n for n in cai_dat.read_aws()[1] if PROD_NAME.search(n) and not re.search(r"(non|pre)[-_]?prod", n, re.I))


def active() -> bool:
    with _lock:
        return bool(_session) and _session["het"] > time.time()


def _mark_ended() -> None:
    """Hết hạn được ghi vào nhật ký một lần, lúc cầu thấy đầu tiên (không có đồng hồ chạy nền)."""
    with _lock:
        due = bool(_session) and _session["het"] <= time.time() and not _flags["bao_het"]
        if due:
            _flags["bao_het"] = True
            _secret.clear()
    if due:
        activity.log_event("PROD-PHIEN", "het-han")
        activity.log_action("prod-sign-out", "ok", env="PROD", ghi_chu="session ended")


def refusal() -> dict | None:
    """Chốt của Đường ghi PROD cho vai DevOps: không có phiên còn hạn thì từ chối, trang hiện nút Sign in to PROD…"""
    if active():
        return None
    _mark_ended()
    return {"loi": ENDED if _flags["da"] else NEEDED, "can_phien_prod": True}


def _settings() -> dict:
    try:
        k = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
        return k if isinstance(k, dict) else {}
    except (OSError, ValueError):
        return {}


def idle_return() -> bool:
    """Ô Return to the lowest env after 15 min idle on PROD. Tắt sẵn (FR-173: mọi người ghi được PROD trong phiên PROD, như DevOps của 1.22)."""
    k = _settings()
    return bool(k["ve_thap"]) if isinstance(k.get("ve_thap"), bool) else False


def set_idle_return(on: bool) -> dict:
    SETTINGS_FILE.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = SETTINGS_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps({"ve_thap": bool(on)}), encoding="utf-8")
    tmp.replace(SETTINGS_FILE)
    activity.log_event("PROD-PHIEN", "ve-thap", "bat" if on else "tat")
    return view()


def view() -> dict:
    _mark_ended()
    with _lock:
        s, job = dict(_session), dict(_job)
    on = bool(s) and s["het"] > time.time()
    left = max(0, int((s.get("het", 0) - time.time() + 59) // 60)) if on else 0
    # vai_ops: khoá của trang 1.22 (ui/chung.js) áp cho người ghi PROD bằng phiên PROD; FR-173 bỏ vai nên luôn đúng với mọi người
    return {"vai_ops": True, "co": on, "da": _flags["da"], "den": int(s["het"]) if on else 0, "con_phut": left,
            "luc": time.strftime("%H:%M", time.localtime(s["het"])) if on else "", "bat_dau": time.strftime("%H:%M", time.localtime(s["bat_dau"])) if on else "",
            "ai": s.get("ai", "") if on else "", "profile": s.get("profile", "") if on else "", "jenkins": s.get("jenkins") if on else None, "argo": s.get("argo") if on else None,
            "sap_het": on and left <= RENEW_WARN_MIN, "dang": job["dang"], "buoc": job["buoc"], "loi": job["loi"], "profiles": profiles(),
            "ve_thap": idle_return(), "nghi_phut": IDLE_MIN,
            "jenkins_url": to_chuc.cluster_url("jenkins", "prod"), "argo_url": to_chuc.url("argo_prod")}


def argo_env() -> dict:
    """Biến cho tiến trình con gọi Argo của cụm prod: chỉ khi phiên còn hạn và đã đăng nhập Argo PROD."""
    with _lock:
        on = bool(_session) and _session["het"] > time.time()
        return {"ARGO_PROD_TOKEN": _secret["argo"]} if on and _secret.get("argo") else {}


def _run(args: list[str], timeout: int = 60) -> tuple[int, str]:
    try:
        p = _child["p"] = subprocess.Popen(args, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, env=cai_dat.run_env())
        try:
            out = p.communicate(timeout=timeout)[0]
        except subprocess.TimeoutExpired:
            p.kill()
            out = p.communicate()[0]
            return 124, ""
        return p.returncode, out or ""
    except OSError:
        return 127, ""
    finally:
        _child.pop("p", None)


def _expiry(text: str) -> float:
    """Hạn role credentials từ `aws configure export-credentials` (chỉ đọc trường Expiration, phần còn lại bỏ ngay). Không đọc được thì 1 giờ."""
    now = time.time()
    try:
        at = datetime.datetime.fromisoformat(str(json.loads(text)["Expiration"]).replace("Z", "+00:00")).timestamp()
    except (KeyError, TypeError, ValueError, AttributeError):
        return now + DEFAULT_TTL
    return now + DEFAULT_TTL if at <= now + 60 else min(at, now + MAX_TTL)


def _who(text: str) -> str:
    try:
        arn = str(json.loads(text).get("Arn") or "")
    except (ValueError, AttributeError):
        arn = ""
    m = re.search(r":assumed-role/([^/]+)/(.+)$", arn)
    if m:
        return f"{m.group(2)[:80]} ({re.sub(r'^AWSReservedSSO_|_[0-9a-f]{8,}$', '', m.group(1))[:60]})"
    try:
        return getpass.getuser()[:64]
    except (KeyError, OSError):
        return ""


def _step(name: str) -> None:
    with _lock:
        _job["buoc"] = name


def _jenkins_part() -> dict:
    if not cai_dat.has_token("JENKINS_PROD_TOKEN"):
        return {"tt": "chua", "chu": "No Jenkins PROD token. Add it in Setup › Jenkins."}
    from cau import connections  # connections nhập prod_session, role: nạp muộn
    k = connections.setup_check("jenkins_prod")
    return {"tt": "loi", "chu": k["loi"]} if k.get("loi") else {"tt": "ok", "chu": to_chuc.cluster_url("jenkins", "prod")}


def _argo_part() -> tuple[dict, str]:
    """Argo PROD chỉ khi Setup có địa chỉ riêng. argo_sso.py ở chế độ prod in token ra ống (không Keychain, không tệp); cầu giữ trong bộ nhớ."""
    url = to_chuc.url("argo_prod")
    if not url:
        return {"tt": "chua", "chu": "No separate Argo PROD address in Setup."}, ""
    try:
        p = _child["p"] = subprocess.Popen([sys.executable, ARGO_SSO], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
                                           env=owner.child_env(JIG_ARGO_CUM="prod"))
        try:
            out = p.communicate(timeout=STEP_TIMEOUT + 30)[0] or ""
        except subprocess.TimeoutExpired:
            p.kill()
            out = p.communicate()[0] or ""
        rc = p.returncode
    except OSError as e:
        return {"tt": "loi", "chu": "Could not open Argo PROD sign-in: " + type(e).__name__}, ""
    finally:
        _child.pop("p", None)
    m = ARGO_LINE.search(out)
    if rc == 0 and m:
        return {"tt": "ok", "chu": url}, m.group(1)
    said = ARGO_LINE.sub("", out).strip().splitlines()
    return {"tt": "loi", "chu": activity.log_text(said[-1] if said else "Argo PROD sign-in did not finish.", 200)}, ""


def _sign_in(aws: str, profile: str) -> None:
    try:
        _step("aws")
        rc, _ = _run([aws, "sso", "login", "--profile", profile], STEP_TIMEOUT)  # mở trình duyệt; người dùng tự đăng nhập, bấm Allow
        if rc:
            raise RuntimeError("AWS sign-in for PROD did not finish. Try again.")
        rc, ident = _run([aws, "sts", "get-caller-identity", "--profile", profile, "--output", "json"])
        if rc:
            raise RuntimeError(f"AWS did not accept the PROD role of profile {profile}. Check the profile in Setup › AWS.")
        rc, cred = _run([aws, "configure", "export-credentials", "--profile", profile, "--format", "process"])
        end = _expiry(cred if rc == 0 else "")
        cred = ""  # khoá tạm của role không giữ lại, chỉ cần hạn
        _step("jenkins")
        jk = _jenkins_part()
        with _lock:  # phiên mở ngay khi AWS và Jenkins PROD xong: Argo PROD có thể chờ trình duyệt tới STEP_TIMEOUT, không giữ trigger PROD lại
            if _job.get("huy"):
                raise RuntimeError("PROD sign-in was cancelled.")
            _session.clear()
            _session.update(bat_dau=time.time(), het=end, ai=_who(ident), profile=profile, jenkins=jk, argo={"tt": "dang", "chu": "Signing in to Argo PROD…"})
            _secret.clear()
            _flags.update(da=True, bao_het=False)
            _job["loi"] = ""
        _step("argo")
        ag, token = _argo_part()
        with _lock:
            if _session.get("bat_dau") and _session.get("profile") == profile:  # phiên chưa bị đăng xuất hay thay trong lúc chờ Argo
                _session["argo"] = ag
                if token:
                    _secret["argo"] = token
        until = time.strftime("%H:%M", time.localtime(end))
        activity.log_event("PROD-PHIEN", "dang-nhap", profile, "den=" + until, "jenkins=" + jk["tt"], "argo=" + ag["tt"])
        activity.log_action("prod-sign-in", "ok", env="PROD", doi_tuong=profile, ghi_chu=f"until {until}; Jenkins PROD {jk['tt']}; Argo PROD {ag['tt']}")
    except RuntimeError as e:
        with _lock:
            _job["loi"] = str(e)
        activity.log_event("PROD-PHIEN", "dang-nhap-loi", profile)
        activity.log_action("prod-sign-in", "loi", env="PROD", doi_tuong=profile, ghi_chu=str(e))
    finally:
        with _lock:
            _job.update(dang=False, buoc="")


def sign_in(profile: str = "") -> dict:
    """Bắt đầu đăng nhập PROD (chạy nền: AWS mở trình duyệt). Trang đọc GET /phien-prod tới khi `dang` tắt. Đăng nhập lại là gia hạn.
    FR-173: mọi người đăng nhập được (không còn vai); an toàn là phiên PROD riêng và luật xác nhận FR-171."""
    have = profiles()
    if not have:
        return {"loi": NO_PROFILE, "can_profile": True}
    if not profile:  # nút Sign in to PROD không nêu profile: profile PROD gán cho workspace đang dùng, chưa gán thì profile đầu
        from cau import workspaces
        from nguon.aws import env_profile
        mine = env_profile.profile_for(workspaces.active().get("ma", ""), "PROD")
        profile = mine if mine in have else have[0]
    if profile not in have:
        return {"loi": f"Profile {profile[:64]} is not a PROD profile in Setup › AWS."}
    aws = _aws()
    if not aws:
        return {"loi": "AWS CLI is not installed. Install AWS tools in Setup › AWS."}
    with _lock:
        if _job["dang"]:
            return {"loi": "Already signing in to PROD. Finish it in your browser."}
        _job.update(dang=True, buoc="aws", loi="", huy=False)
    owner.spawn(_sign_in, aws, profile)
    return {"ok": True, "dang": True}


def sign_out() -> dict:
    with _lock:
        had = bool(_session) and _session["het"] > time.time()
        _session.clear()
        _secret.clear()
        _flags["bao_het"] = True
        _job["huy"] = _job["dang"]
    p = _child.get("p")
    if p:
        p.terminate()
    if had:
        activity.log_event("PROD-PHIEN", "dang-xuat")
        activity.log_action("prod-sign-out", "ok", env="PROD")
    return view()


# FR-173 (chuyển từ cau/role.py trước khi xoá tệp đó): chốt mọi Đường ghi PROD. Không còn vai khoá PROD hay Secrets chỉ đọc:
# mọi người ghi được ở mọi env, kể cả PROD; ghi PROD cần phiên PROD còn hạn. server.py gọi refuse_write (kể cả /chay, /sm/day theo env của kế hoạch);
# màn gọi gate(env) cho đường mà env nằm ở dữ liệu cầu tra (duyệt build, Argo sync, xoá).
PROD_WRITE = {"/sm/lap": "env", "/sm/day-lap": "env", "/sm/luu": "env", "/sm/them-thieu": "dich", "/ke-hoach": "env", "/api/gui": "env", "/api/luong": "env",
              "/sm/bo-qua": "env", "/sm/fetch-mot": "env", "/sm/day-thu": "env"}  # bỏ qua phát hiện ở PROD cũng là ghi; Fetch, kế hoạch Push của Secrets Midnight (FR-204)


def is_prod(env: object) -> bool:
    return str(env or "").strip().lower().startswith("prod")


def gate(env: object) -> dict | None:
    """Đường ghi nhắm env này có được không: env PROD cần phiên PROD còn hạn; env khác luôn được."""
    return refusal() if is_prod(env) else None


def gate_cluster(env: object) -> dict | None:
    """D-18: ghi vào cụm PROD cần phiên PROD dù env không phải PROD (PREPROD khi Setup › General chọn PREPROD uses PROD). Argo dùng chốt này:
    token Argo PROD nằm bền trong Keychain (đọc được ngoài phiên), nhưng mọi lệnh ghi lên cụm PROD đi qua cùng một chốt với env PROD."""
    import to_chuc  # noqa: PLC0415  # nạp muộn: to_chuc không phụ thuộc cầu

    return refusal() if is_prod(env) or to_chuc.cluster(str(env or "")) == "prod" else None


def refuse_write(path: str, d: dict, env: object = None) -> dict | None:
    """env: env của kế hoạch đã lập (/chay, /sm/day), server tra trước khi gọi; không có thì đọc từ thân yêu cầu theo PROD_WRITE."""
    key = PROD_WRITE.get(path)
    if env is None:
        if not key:
            return None
        env = d.get(key) or d.get("env") or d.get("dich") or ""
    return gate(env)

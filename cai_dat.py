#!/usr/bin/env python3
"""cai_dat.py — logic của màn Setup: token, công cụ AWS, profile SSO. Không in value token, không ghi value vào nhật ký.

Trang và route nằm ở devops_cau.py. Tệp này chỉ dùng thư viện chuẩn để chạy được bằng python của venv: `aws-ds` ở cuối tệp
chạy trong venv có boto3, đọc token SSO trong cache của AWS CLI và chỉ in tên account, tên role.
"""
from __future__ import annotations

import configparser
import glob
import hashlib
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

import do_may
import jig_cfg
import jig_move
import keychain
import to_chuc
from jig_cfg import OLD_ROOT, PATH_ENV, ROOT, SKILLS

AWS_SSO_REGION = "us-east-1"  # vùng của Identity Center, khác vùng chứa secret
AWS_REGION = "ap-southeast-1"
NEW_SESSION = "aeh"
TOKEN_PATTERN = {"GITLAB_PAT": re.compile(r"^[\x21-\x7e]{8,256}$"),
             "JENKINS_NONPROD_TOKEN": re.compile(r"^[^\s:=]{1,128}:[0-9A-Za-z]{16,128}$"),
             "JENKINS_PROD_TOKEN": re.compile(r"^[^\s:=]{1,128}:[0-9A-Za-z]{16,128}$")}  # FR-122: token riêng của Jenkins PROD
PROFILE_NAME = re.compile(r"^[A-Za-z0-9][\w.-]{0,63}$")
ACCOUNT = re.compile(r"^\d{12}$")
GUIDE_MARK = "===== HƯỚNG DẪN CHO USER"


def aws_url() -> str:
    """Trang đăng nhập AWS (sso_start_url) theo Setup (FR-84): đọc mỗi lần gọi, Save có hiệu lực ngay."""
    return to_chuc.url("aws")


def links() -> dict:
    """Link tạo token ở Setup theo địa chỉ đang dùng của GitLab, Jenkins, Argo."""
    gl, jk = to_chuc.url("gitlab"), to_chuc.url("jenkins")
    return {"gitlab": gl + "/-/user_settings/personal_access_tokens?name=Jig&scopes=api", "jenkins": jk + "/me/configure",
            "jenkins_id": jk + "/me/api/json?pretty=true", "argo": to_chuc.url("argo")}

env_lock = threading.Lock()
settings_lock = threading.Lock()
aws_lock = threading.Lock()
install_report: dict = {}
aws_report: dict = {}
aws_children: dict = {}
migration_report: dict = {}  # FR-100: lần chuyển token gần nhất: tên đã chuyển, câu lỗi (không value)
last_items: dict = {}  # account mà lần liệt kê gần nhất trả về: chỉ thêm được profile trong danh sách này


def env_file() -> Path:
    return ROOT / "devops.env"


def run_env() -> dict:
    return {**os.environ, "PATH": PATH_ENV}


def has_token(lock: str) -> bool:
    """Chỉ trả có hay không. Value không rời khỏi hàm này. Keychain trước (FR-100); dòng devops.env còn lại khi chưa chuyển được cũng tính."""
    return keychain.has(lock) or bool(_env_tokens().get(lock))


def _env_tokens() -> dict:
    """{khoá: value} của các dòng token trong devops.env, đọc như skill (export, dấu nháy). Chỉ dùng để chuyển sang Keychain."""
    try:
        lines = env_file().read_text(encoding="utf-8-sig").splitlines()
    except OSError:
        return {}
    found = {}
    for d in lines:
        m = re.fullmatch(r"\s*(?:export\s+)?([A-Z_]+)\s*=\s*(.*?)\s*", d)
        if m and m.group(1) in keychain.NAMES:
            v = m.group(2)
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            if v:
                found[m.group(1)] = v
    return found


def shared_env(file: Path) -> bool:
    """devops.env ở thư mục skill dùng chung (~/Documents/devops-tool-skill, bản cài cũ) còn được skill chạy ngoài Jig đọc:
    FR-100 chỉ dọn ~/.config/fa-cau và ~/Library/Application Support/Jig, nên Jig chép token vào Keychain mà không gỡ dòng ở đây."""
    try:
        return file.resolve().is_relative_to(OLD_ROOT.resolve())
    except OSError:
        return False


def _drop_env_lines(locks: set) -> None:
    """Bỏ dòng của các khoá này, giữ mọi dòng khác. Ghi qua tệp tạm 600 nên tệp 644 cũ cũng được siết lại."""
    file = env_file()
    if shared_env(file):
        return
    with env_lock:
        if not file.is_file():
            return
        line = file.read_text(encoding="utf-8").splitlines()
        keep = [d for d in line if not any(re.match(rf"\s*(export\s+)?{k}\s*=", d) for k in locks)]
        if keep == line:
            return
        tmp = file.with_name(".devops.env.tam")
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write("\n".join(keep) + ("\n" if keep else ""))
        os.replace(tmp, file)


def save_token(lock: str, value: str) -> bool:
    """FR-100: token vào Keychain, không vào tệp. Value lạ thì False. Keychain từ chối thì KeychainError, không ghi gì ra đĩa.
    Lưu được thì bỏ dòng cũ của khoá này trong devops.env."""
    value = value.strip()
    if lock not in TOKEN_PATTERN or not TOKEN_PATTERN[lock].match(value):
        return False
    keychain.put(lock, value)
    _drop_env_lines({lock})
    return True


def argo_file() -> Path:
    """Tệp token Argo của bản trước FR-100 (argo_sso.py, argo_login.cjs). argo_login.cjs vẫn ghi tệp này, cầu chuyển ngay sau đó."""
    return Path(os.environ.get("CAU_ARGO_TOKEN", "~/.config/fa-cau/argo-nonprod.token")).expanduser()


def migrate_tokens() -> dict:
    """FR-100: chép token từ tệp (dòng devops.env, tệp argo-nonprod.token) vào Keychain rồi xoá khỏi tệp.
    Chép không được thì giữ nguyên tệp (không mất token) và ghi câu lỗi cho Setup; không bao giờ ghi tệp mới."""
    moved, error = [], ""
    for lock, value in _env_tokens().items():
        if keychain.has(lock, fresh=True):  # AC-502 (E-K4): đọc thật, không qua đệm. Keychain thắng: devops.env dùng chung giữ dòng cũ, chép lại mỗi lần mở app sẽ đè token vừa lưu ở Setup (401)
            _drop_env_lines({lock})
            continue
        try:
            keychain.put(lock, value)
        except keychain.KeychainError as e:
            error = error or str(e)
            continue
        _drop_env_lines({lock})
        moved.append(lock)
    argo_moved, argo_error = _move_argo_file()
    error = error or argo_error
    migration_report.update(chuyen=moved + argo_moved, loi=("Token not moved to Keychain: " + error + " The old token file is kept.") if error else "")
    return dict(migration_report)


def migrate_argo_file() -> str:
    """Sau đăng nhập bằng argo_login.cjs (ghi tệp 600): chỉ chuyển tệp token Argo. Trả câu lỗi, rỗng khi xong.
    Keychain từ chối thì xoá tệp vừa ghi: token mới không được nằm lại trong tệp (đăng nhập lại là có token mới).
    AC-502 (E-K1): tiến trình con argo_sso.py có thể đã ghi thẳng Keychain rồi thoát: bỏ đệm cờ/exp của cầu vô điều kiện."""
    keychain.forget("ARGO_NONPROD_TOKEN")
    error = _move_argo_file()[1]
    if not error:
        return ""
    for f in (argo_file(), argo_file().with_name(argo_file().name + ".tmp")):
        f.unlink(missing_ok=True)
    return "Argo token not saved: " + error + " Sign in again after allowing Jig in Keychain."


def _move_argo_file() -> tuple[list, str]:
    file = argo_file()
    moved, error = [], ""
    try:
        t = file.read_text(encoding="utf-8").strip() if file.is_file() else ""
    except OSError:
        t = ""
    if t:
        try:
            keychain.put("ARGO_NONPROD_TOKEN", t)
            file.unlink(missing_ok=True)
            moved.append("ARGO_NONPROD_TOKEN")
        except keychain.KeychainError as e:
            error = error or str(e)
        except OSError:
            error = error or "Jig could not remove the old Argo token file."
    if not error:  # tệp tạm của lần ghi dở (argo_sso: .tmp, argo_login.cjs: .token.tmp) cũng có thể chứa token
        for tmp in (file.with_suffix(".tmp"), file.with_name(file.name + ".tmp")):
            tmp.unlink(missing_ok=True)
    return moved, error


def trim_guide(out: str, new_error: str) -> str:
    """Skill in hướng dẫn tiếng Việt cho AI agent, có đường tới devops.env. Trên giao diện thay bằng một câu chỉ tới Setup."""
    if GUIDE_MARK not in out:
        return out
    head = out.split(GUIDE_MARK)[0].strip()
    return (head + "\n" if head else "") + new_error + "\n"


# ---------------------------------------------------------------- công cụ AWS

def aws_cli() -> str | None:
    """CAU_AWS thắng (test trỏ vào aws giả: aws thật sẽ mở đăng nhập SSO thật), rồi Setup, cache, PATH, thư mục quen (FR-83)."""
    return do_may.find("aws")


def brew() -> str | None:
    return do_may.find("brew")


def has_boto3() -> bool:
    return bool(glob.glob(str(ROOT / ".venv/lib/python*/site-packages/boto3"))) or importlib.util.find_spec("boto3") is not None


def install_aws() -> dict:
    """Cài phần còn thiếu của AWS. Lệnh cố định, người dùng bấm nút mới chạy."""
    command = []
    if not aws_cli():
        b = brew()
        if not b:
            return {"loi": "Homebrew not found. Install it from brew.sh, or set its path under Tools on this Mac, then try again."}
        command.append([b, "install", "awscli"])
    if not has_boto3():
        command += venv_commands()
    if not command:
        return {"ok": True}
    return {"ok": True} if _start_install(command) else {"loi": "An install is already running."}


def venv_commands() -> list:
    """Venv có boto3 ở ROOT/.venv, như máy mới bấm Install AWS tools. CAU_PIP_NGUON (chỉ test): thư mục wheel, pip không gọi PyPI."""
    pip = [str(ROOT / ".venv/bin/python"), "-m", "pip", "install", "--quiet", "--disable-pip-version-check"]
    if os.environ.get("CAU_PIP_NGUON"):
        pip += ["--no-index", "--find-links", os.environ["CAU_PIP_NGUON"]]
    return [[sys.executable, "-m", "venv", str(ROOT / ".venv")], pip + ["boto3"]]


def _start_install(command: list) -> bool:
    if not settings_lock.acquire(blocking=False):
        return False
    install_report.clear()
    threading.Thread(target=_run_install, args=(command,), daemon=True).start()
    return True


def restore_venv() -> bool:
    """FR-140: .venv không được chép từ Documents (venv gắn với đường và python cũ). Máy vừa chuyển mà venv cũ có boto3 thì dựng
    lại venv ở thư mục mới ngay lúc cầu khởi động, chạy nền; Fetch, Push, liệt kê account chờ việc này xong (wait_install)."""
    mark = jig_move.read_json(ROOT / jig_move.MARK)
    if ROOT != jig_cfg.NEW_ROOT or not mark or not mark.get("boto3_cu") or has_boto3():
        return False
    return _start_install(venv_commands())


def wait_install(limit: float) -> None:
    """Đang cài công cụ AWS (bấm ở Setup, hay restore_venv lúc khởi động) thì chờ xong, tối đa limit giây, rồi mới chạy skill."""
    if settings_lock.acquire(timeout=max(1.0, limit)):
        settings_lock.release()


def _run_install(command: list) -> None:
    try:
        for l in command:
            r = subprocess.run(l, capture_output=True, text=True, timeout=900, env=run_env())
            if r.returncode:
                install_report["loi"] = "Install failed: " + ((r.stderr or r.stdout).strip()[-240:] or Path(l[0]).name)
                return
    except (OSError, subprocess.SubprocessError) as e:
        install_report["loi"] = "Install failed: " + type(e).__name__
    finally:
        settings_lock.release()


# ---------------------------------------------------------------- ~/.aws/config

def aws_file() -> Path:
    return Path(os.environ.get("AWS_CONFIG_FILE", "~/.aws/config")).expanduser()


def read_aws() -> tuple[dict, dict]:
    c = configparser.RawConfigParser(strict=False, allow_no_value=True)
    try:
        c.read(aws_file(), encoding="utf-8")
    except (configparser.Error, OSError, UnicodeDecodeError):
        return {}, {}
    session, profile = {}, {}
    for s in c.sections():
        if s.startswith("sso-session "):
            session[s[12:].strip()] = dict(c[s])
        elif s.startswith("profile ") or s == "default":
            d = dict(c[s])
            if d.get("sso_account_id"):
                profile[s[8:].strip() if s != "default" else s] = d
    return session, profile


def aeh_session() -> str | None:
    return next((t for t, d in read_aws()[0].items() if (d.get("sso_start_url") or "").rstrip("/#") == aws_url()), None)


def append_last(text: str) -> None:
    """Chỉ nối thêm, không viết lại tệp của người dùng. Lần đầu giữ một bản sao."""
    file = aws_file()
    file.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    old = file.read_bytes() if file.is_file() else b""
    copy_of = file.with_name(file.name + ".jig-truoc")
    if old and not copy_of.exists():
        shutil.copy2(file, copy_of)
    fd = os.open(file, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        f.write(("\n" if old and not old.endswith(b"\n") else "") + ("\n" if old else "") + text)


def ensure_session() -> str:
    name = aeh_session()
    if name:
        return name
    have = read_aws()[0]  # đổi trang đăng nhập AWS ở Setup (FR-84) có thể để lại cả aeh lẫn aeh-jig của địa chỉ cũ
    name = next(n for n in [NEW_SESSION, NEW_SESSION + "-jig", *(f"{NEW_SESSION}-jig-{i}" for i in range(2, 100))] if n not in have)
    append_last(f"[sso-session {name}]\nsso_start_url = {aws_url()}\nsso_region = {AWS_SSO_REGION}\nsso_registration_scopes = sso:account:access\n")
    return name


def aws_login() -> dict:
    """`aws sso login` mở trình duyệt, người dùng tự đăng nhập và bấm Allow. Output có thể chứa mã thiết bị nên không lưu."""
    aws = aws_cli()
    if not aws:
        return {"loi": "AWS CLI is not installed."}
    if not aws_lock.acquire(blocking=False):
        return {"loi": "Already waiting for AWS sign-in."}
    aws_report.clear()
    threading.Thread(target=_run_login, args=(aws, ensure_session()), daemon=True).start()
    return {"ok": True}


def _run_login(aws: str, name: str) -> None:
    try:
        p = aws_children["p"] = subprocess.Popen([aws, "sso", "login", "--sso-session", name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=run_env())
        try:
            rc = p.wait(timeout=300)
        except subprocess.TimeoutExpired:
            p.kill()
            p.wait()
            rc = -1
        if not aws_children.pop("huy", False) and rc:
            aws_report["loi"] = "AWS sign-in did not finish. Try again."
    except OSError as e:
        aws_report["loi"] = "Could not start AWS sign-in: " + type(e).__name__
    finally:
        aws_children.pop("p", None)
        aws_lock.release()


def aws_cancel() -> dict:
    p = aws_children.get("p")
    if p:
        aws_children["huy"] = True
        p.terminate()
    return {"ok": True}


def aws_list() -> dict:
    """Account và role mà SSO cho người này dùng. Không chọn hộ: người dùng tự tick account và role."""
    name = aeh_session()
    if not name:
        return {"loi": "Sign in to AWS first."}
    wait_install(60)
    py = ROOT / ".venv/bin/python"
    try:
        r = subprocess.run([str(py) if py.exists() else sys.executable, __file__, "aws-ds", name, read_aws()[0][name].get("sso_region") or AWS_SSO_REGION],
                           capture_output=True, text=True, timeout=60, env=run_env())
        d = json.loads(r.stdout)
    except (OSError, subprocess.SubprocessError, ValueError):
        return {"loi": "Could not list AWS accounts."}
    if d.get("loi"):
        return {"loi": "AWS sign-in has expired. Sign in again." if d["loi"] == "dang-nhap" else "Could not list AWS accounts."}
    last_items.clear()
    last_items.update({a["id"]: a for a in d["ds"]})
    done = read_aws()[1]
    for a in d["ds"]:
        a["da_co"] = sorted(t for t, p in done.items() if p.get("sso_account_id") == a["id"])
        a["goi_y"] = "aeh-" + (re.sub(r"^aeh-", "", re.sub(r"[^a-z0-9]+", "-", a["ten"].lower()).strip("-")) or a["id"])
    return {"ds": d["ds"]}


def add_profile(items: list) -> dict:
    session_name = aeh_session()
    if not session_name:
        return {"loi": "Sign in to AWS first."}
    done, text, new_name = read_aws()[1], [], []
    for m in items:
        a, name, role = last_items.get(str(m.get("account"))), str(m.get("ten", "")), str(m.get("role", ""))
        if not a or not ACCOUNT.match(a["id"]) or role not in a["roles"]:
            return {"loi": "Account or role is not in the list from AWS. List accounts again."}
        if not PROFILE_NAME.match(name):
            return {"loi": f"Profile name not allowed: {name[:40]}"}
        if name in done or name in new_name:
            return {"loi": f"Profile {name} already exists. Choose another name."}
        new_name.append(name)
        text.append(f"[profile {name}]\nsso_session = {session_name}\nsso_account_id = {a['id']}\nsso_role_name = {role}\nregion = {AWS_REGION}\noutput = json\n")
    if text:
        append_last("\n".join(text))
    return {"ok": True, "them": new_name}


def status() -> dict:
    """Chỉ đọc trên máy, không gọi mạng. Không chứa value."""
    profile = read_aws()[1]
    return {"goc": str(ROOT), "skill": (SKILLS / "jenkins/scripts/jenkins.py").is_file(), "gitlab": has_token("GITLAB_PAT"), "jenkins": has_token("JENKINS_NONPROD_TOKEN"), "jenkins_prod": has_token("JENKINS_PROD_TOKEN"), "keychain": migration_report.get("loi", ""),
            "aws_cli": bool(aws_cli()), "boto3": has_boto3(), "aws_phien": aeh_session(), "aws_profile": sorted(profile), "brew": bool(brew()),
            "cai": {"dang": settings_lock.locked(), "loi": install_report.get("loi", "")}, "aws": {"dang": aws_lock.locked(), "loi": aws_report.get("loi", "")},
            **({"chuyen": line} if (line := jig_cfg.move_line()) else {})}  # FR-140: chỉ có khi máy từng có ~/Documents/devops-tool-skill


def _list_accounts(name: str, region: str) -> None:
    """Chạy trong venv. Đọc token SSO từ cache rồi in tên account, tên role. Token không ra khỏi tiến trình này."""
    file = Path("~/.aws/sso/cache").expanduser() / (hashlib.sha1(name.encode("utf-8")).hexdigest() + ".json")
    try:
        d = json.loads(file.read_text(encoding="utf-8"))
        if d["expiresAt"].replace("UTC", "Z") <= time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()):
            raise KeyError("expiresAt")
        token = d["accessToken"]
    except (OSError, KeyError, ValueError):
        print(json.dumps({"loi": "dang-nhap"}))
        return
    import boto3
    from botocore import UNSIGNED
    from botocore.config import Config
    from botocore.exceptions import BotoCoreError, ClientError
    try:
        sso = boto3.session.Session().client("sso", region_name=region, config=Config(signature_version=UNSIGNED))
        found = []
        for page in sso.get_paginator("list_accounts").paginate(accessToken=token):
            for a in page["accountList"]:
                roles = [r["roleName"] for t in sso.get_paginator("list_account_roles").paginate(accessToken=token, accountId=a["accountId"]) for r in t["roleList"]]
                found.append({"id": a["accountId"], "ten": a.get("accountName") or a["accountId"], "roles": sorted(roles)})
    except ClientError as e:
        print(json.dumps({"loi": "dang-nhap" if e.response["Error"]["Code"] == "UnauthorizedException" else "aws"}))
        return
    except BotoCoreError:
        print(json.dumps({"loi": "aws"}))
        return
    print(json.dumps({"ds": sorted(found, key=lambda x: x["ten"])}))


if __name__ == "__main__" and sys.argv[1:2] == ["aws-ds"]:
    _list_accounts(sys.argv[2], sys.argv[3])

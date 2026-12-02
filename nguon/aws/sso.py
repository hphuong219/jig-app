"""Phiên AWS SSO của từng profile và đăng nhập bằng mã thiết bị (PRD Jig Midnight FR-200, FR-201; nguon/aws).

- profiles(): profile trong ~/.aws/config (AWS_CONFIG_FILE) kèm account, role, region, sso-session và trạng thái phiên đọc ở máy, không gọi mạng:
  hạn `expiresAt` của ~/.aws/sso/cache/<sha1(sso-session hay sso_start_url)>.json. ok (còn N phút) · expired (tệp có, đã quá hạn) · none (chưa có tệp).
- Login: `aws sso login --sso-session <tên> --use-device-code`. Mã thiết bị đọc từ stdout bằng regex, giữ trong bộ nhớ; phần còn lại của output bỏ,
  không ghi ra đĩa hay nhật ký. Trần 300 giây; cancel() giết tiến trình. Đăng nhập một sso-session là mọi profile cùng session đều ok.
Không có câu chữ giao diện của màn nào ngoài câu lỗi tiếng Anh trả cho trang.
"""

from __future__ import annotations

import datetime
import hashlib
import json
import os
import re
import subprocess
import threading
import time
from pathlib import Path

import cai_dat

LOGIN_LIMIT = 300  # giây, như cai_dat.aws_login của 1.22
DEVICE_CODE = re.compile(r"(?<![A-Z0-9])([A-Z0-9]{4}-[A-Z0-9]{4})(?![A-Z0-9])")


def cache_dir() -> Path:
    return Path(os.environ.get("CAU_AWS_SSO_CACHE") or "~/.aws/sso/cache").expanduser()


def _expiry(key: str) -> float | None:
    """Hạn (epoch) của token SSO trong cache cho session hay start URL; None khi chưa có tệp hay tệp không đọc được."""
    if not key:
        return None
    f = cache_dir() / (hashlib.sha1(key.encode("utf-8")).hexdigest() + ".json")
    try:
        raw = str(json.loads(f.read_text(encoding="utf-8"))["expiresAt"]).strip().replace("UTC", "Z")
    except (OSError, ValueError, KeyError, TypeError):
        return None
    try:
        return datetime.datetime.fromisoformat(raw.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def state(cfg: dict, now: float | None = None) -> tuple[str, int]:
    """(status, phút còn lại) của một profile: ok | expired | none. Đọc cache, không gọi mạng."""
    now = time.time() if now is None else now
    key = cfg.get("sso_session") or cfg.get("sso_start_url") or ""
    exp = _expiry(key)
    if exp is None:
        return "none", 0
    left = int((exp - now) // 60)
    return ("ok", left) if left > 0 else ("expired", 0)


def profiles(now: float | None = None) -> list[dict]:
    """Mọi profile SSO của ~/.aws/config: id, acct, role, region, session, status, left (phút), expires (epoch hay 0)."""
    sessions, items = cai_dat.read_aws()
    out = []
    for name, cfg in sorted(items.items()):
        sess = cfg.get("sso_session") or ""
        merged = {**(sessions.get(sess) or {}), **cfg} if sess else cfg
        if not (sess or cfg.get("sso_start_url") or cfg.get("sso_account_id")):
            continue
        st, left = state(merged, now)
        exp = _expiry(merged.get("sso_session") or merged.get("sso_start_url") or "")
        out.append({"id": name, "acct": cfg.get("sso_account_id") or "", "role": cfg.get("sso_role_name") or "", "region": cfg.get("region") or "",
                    "session": sess, "status": st, "left": left, "expires": int(exp or 0)})
    return out


# ── Đăng nhập bằng mã thiết bị ──
_lock = threading.Lock()
login: dict = {}  # profile, session, pha (open|wait|xong|loi|huy), ma, loi, bat_dau, lenh
_child: dict = {}


def start(profile: str) -> dict:
    """Bắt đầu `aws sso login --sso-session <session của profile> --use-device-code` ở luồng nền. Một lượt mỗi lúc."""
    p = next((x for x in profiles() if x["id"] == profile), None)
    if not p:
        return {"loi": f"Profile {profile} is not in ~/.aws/config."}
    aws = cai_dat.aws_cli()
    if not aws:
        return {"loi": "AWS CLI is not installed. Install the AWS tools in Setup."}
    if not _lock.acquire(blocking=False):
        return {"loi": "Already waiting for AWS sign-in."}
    args = ["sso", "login", "--sso-session", p["session"]] if p["session"] else ["sso", "login", "--profile", profile]
    login.clear()
    login.update(profile=profile, session=p["session"], pha="open", ma="", loi="", bat_dau=time.time(), lenh="aws " + " ".join(args + ["--use-device-code"]))
    threading.Thread(target=_run, args=(aws, args), daemon=True).start()
    return {"ok": True, **view()}


def _run(aws: str, args: list[str]) -> None:
    try:
        # stderr gộp vào stdout: bản AWS CLI nào in mã ra stderr cũng đọc được; mọi dòng vẫn bỏ ngay sau khi tìm mã, không lưu
        p = _child["p"] = subprocess.Popen([aws, *args, "--use-device-code"], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                           text=True, env=cai_dat.run_env())
        if login.get("pha") == "huy":  # Cancel tới trước khi tiến trình kịp mở: giết ngay, không để nó giữ khoá và mở trình duyệt
            p.kill()
        killer = threading.Timer(LOGIN_LIMIT, lambda: (login.update(het=True), p.kill()))
        killer.start()
        try:
            for line in p.stdout:  # chỉ giữ mã thiết bị; dòng khác bỏ ngay, không lưu
                if not login.get("ma") and login.get("pha") == "open":  # đã Cancel (huy) thì không đưa về wait
                    m = DEVICE_CODE.search(line)
                    if m:
                        login.update(ma=m.group(1), pha="wait")
            try:
                rc = p.wait(timeout=30)  # stdout đã đóng: aws sắp thoát; quá 30 giây thì giết, coi như hỏng
            except subprocess.TimeoutExpired:
                p.kill()
                rc = 1
        finally:
            killer.cancel()
        if login.get("pha") == "huy":
            return
        if login.get("het"):
            login.update(pha="loi", loi=f"AWS sign-in did not finish in {LOGIN_LIMIT // 60} minutes. Try again.")
        elif rc:
            login.update(pha="loi", loi="AWS sign-in did not finish. Try again.")
        else:
            login.update(pha="xong")
    except OSError as e:
        login.update(pha="loi", loi="Could not start AWS sign-in: " + type(e).__name__)
    finally:
        _child.pop("p", None)
        _lock.release()


def cancel() -> dict:
    if login.get("pha") in ("open", "wait"):
        login.update(pha="huy", ma="")
    p = _child.get("p")  # đọc sau khi đặt pha: _run thấy «huy» ngay sau Popen, hay ở đây thấy tiến trình; không lọt ca nào
    if p:
        p.terminate()
    return {"ok": True}


def view() -> dict:
    """Trạng thái lượt đăng nhập cho trang: pha, mã (chỉ khi đang chờ), lệnh, câu lỗi, phút còn lại của phiên khi xong."""
    if not login:
        return {"pha": ""}
    out = {k: login.get(k, "") for k in ("profile", "pha", "loi", "lenh")}
    if login.get("pha") == "wait":
        out["ma"] = login.get("ma", "")
    if login.get("pha") == "xong":
        p = next((x for x in profiles() if x["id"] == login.get("profile")), None)
        out["left"] = p["left"] if p else 0
    return out

"""Phiên AWS SSO của từng profile và đăng nhập SSO (PRD Jig Midnight FR-200, FR-201; PRD AWS SSO PKCE FR-229; nguon/aws).

- profiles(): profile trong ~/.aws/config (AWS_CONFIG_FILE) kèm account, role, region, sso-session và trạng thái phiên đọc ở máy, không gọi mạng:
  hạn `expiresAt` của ~/.aws/sso/cache/<sha1(sso-session hay sso_start_url)>.json. ok (còn N phút) · expired (tệp có, đã quá hạn) · none (chưa có tệp).
  FR-228: `expiresAt` là hạn access token (~1 giờ), không phải hạn phiên SSO; CLI tự làm mới bằng refreshToken. Profile trong `check` mà cache quá hạn
  thì hỏi sts get_caller_identity bằng boto3 (sts(), nhớ 60 giây): rc=0 là ok, left=None (không biết hạn phiên). Cache có refreshToken thì left=None luôn.
  Kiểm bằng boto3, đúng công cụ Secrets dùng: AWS CLI v2 còn trả rc=0 nhờ role credentials trong cache riêng dù refresh token SSO đã bị từ chối.
  Sign in (AC-665) chỉ bỏ qua `aws sso login` khi sts rc=0 VÀ cache SSO còn hạn sau sts.
  AC-516: remember() ghi vào bản nhớ sts kết quả mà `sm_boto probe` (dò env của Secrets) đã có, chỉ khi rc=0 và không đè lượt mới hơn (E-S20).
- Login (FR-229): AWS CLI ≥ 2.22 (`aws --version`) chạy `aws sso login --sso-session <tên>` (PKCE: CLI mở trình duyệt, không có mã để hiện).
  AC-705: phiên bản nhớ theo (đích thật của tệp aws, mtime, cỡ); không đọc được thì không nhớ.
  CLI cũ hơn, hay không đọc được phiên bản: thêm `--use-device-code`, mã thiết bị đọc từ stdout bằng regex, giữ trong bộ nhớ. Mọi output khác bỏ,
  không ghi ra đĩa hay nhật ký. Trần 300 giây; cancel() giết tiến trình. Đăng nhập một sso-session là mọi profile cùng session đều ok.
Không có câu chữ giao diện của màn nào ngoài câu lỗi tiếng Anh trả cho trang.
"""

from __future__ import annotations

import contextvars
import datetime
import hashlib
import json
import os
import re
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cai_dat
from cau import owner

LOGIN_LIMIT = 300  # giây, như cai_dat.aws_login của 1.22
DEVICE_CODE = re.compile(r"(?<![A-Z0-9])([A-Z0-9]{4}-[A-Z0-9]{4})(?![A-Z0-9])")
BOTO_PY = os.environ.get("CAU_AWS_BOTO_PY") or str(Path(__file__).resolve().parent / "sm_boto.py")
PKCE_FROM = (2, 22)  # FR-229: AWS CLI từ 2.22 đăng nhập SSO bằng PKCE mặc định
VERSION_LIMIT = 5  # giây cho `aws --version`


def cache_dir() -> Path:
    return Path(os.environ.get("CAU_AWS_SSO_CACHE") or "~/.aws/sso/cache").expanduser()


def _cache_file(key: str) -> Path:
    return cache_dir() / (hashlib.sha1(key.encode("utf-8")).hexdigest() + ".json")


def _refreshable(key: str) -> bool:
    """Cache SSO của session có khoá refreshToken (CLI tự làm mới access token). Chỉ xét khoá có mặt; value không giữ, không trả."""
    if not key:
        return False
    try:
        d = json.loads(_cache_file(key).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return False
    return isinstance(d, dict) and bool(d.get("refreshToken"))


def _expiry(key: str) -> float | None:
    """Hạn (epoch) của token SSO trong cache cho session hay start URL; None khi chưa có tệp hay tệp không đọc được."""
    if not key:
        return None
    f = _cache_file(key)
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


def profiles(now: float | None = None, check=()) -> list[dict]:
    """Mọi profile SSO của ~/.aws/config: id, acct, role, region, session, status, left (phút hay None), expires (epoch hay 0).
    FR-228: profile trong `check` có cache quá hạn (hay tệp cache không đọc ra hạn) thì hỏi sts(); rc=0 → ok, left=None, expires=0.
    Profile ngoài `check` không gọi sts (Secrets chỉ kiểm profile của workspace).
    AC-701 (FR-316, E-S12): nhiều profile cần sts thì hỏi song song (pool ≤ 8, mỗi việc trong copy_context); mỗi sts có trần STS_LIMIT giây,
    một profile treo không chặn profile khác. Kết quả theo thứ tự cũ. Luôn đọc ~/.aws/config và cache (không nhớ giữa các lần gọi)."""
    sessions, items = cai_dat.read_aws()
    check = set(check or ())
    rows = []
    for name, cfg in sorted(items.items()):
        sess = cfg.get("sso_session") or ""
        merged = {**(sessions.get(sess) or {}), **cfg} if sess else cfg
        if not (sess or cfg.get("sso_start_url") or cfg.get("sso_account_id")):
            continue
        key = merged.get("sso_session") or merged.get("sso_start_url") or ""
        st, left = state(merged, now)
        ask = st != "ok" and name in check and (st == "expired" or (st == "none" and bool(key) and _cache_file(key).is_file()))
        rows.append((name, cfg, sess, key, st, left, ask))
    asks = [r[0] for r in rows if r[6]]
    ok: dict[str, bool] = {}
    if len(asks) == 1:
        ok[asks[0]] = sts(asks[0])["rc"] == 0
    elif asks:
        with ThreadPoolExecutor(min(8, len(asks))) as ex:  # AC-701: song song, mỗi việc mang bản sao ngữ cảnh của nơi gọi (D-129)
            futs = {n: ex.submit(contextvars.copy_context().run, sts, n) for n in asks}
        ok = {n: f.result()["rc"] == 0 for n, f in futs.items()}
    out = []
    for name, cfg, sess, key, st, left, ask in rows:
        exp = _expiry(key)
        left_out: int | None = left
        if st == "ok" and _refreshable(key):
            left_out = None  # mốc expiresAt là của access token (~1 giờ), CLI tự làm mới: không phải hạn phiên
        elif ask and ok.get(name):
            st, left_out, exp = "ok", None, 0
        out.append({"id": name, "acct": cfg.get("sso_account_id") or "", "role": cfg.get("sso_role_name") or "", "region": cfg.get("region") or "",
                    "session": sess, "status": st, "left": left_out, "expires": int(exp or 0)})
    return out


# ── sts get_caller_identity (boto3): phiên SSO còn dùng được dù access token trong cache đã quá hạn (FR-228) ──
STS_LIMIT = 8  # giây
STS_TTL = 60  # giây, nhớ theo profile
_sts_lock = threading.Lock()
_sts_memo: dict[str, dict] = {}
# AC-701 (E-S10): lượt sts đang chạy theo profile: (Event, holder {"r": kết quả}). Người không fresh đến sau chờ lượt đó; fresh luôn mở lượt mới
# (thay chỗ lượt cũ). forget() gỡ lượt khỏi đây: lượt đang chạy không ghi _sts_memo, request đến sau không gộp vào nó.
_sts_bay: dict[str, tuple[threading.Event, dict]] = {}
_sts_the_he: dict[str | None, int] = {}  # AC-516 (E-S20): thế hệ theo profile (khoá None: forget() mọi profile); chỉ tăng ở forget()


def sts(profile: str, fresh: bool = False) -> dict:
    """`sm_boto.py who --profile P` (boto3, venv của bộ tool): {"rc", "arn", "account", "luc"}. Chỉ đọc Arn, Account ở stdout; stderr bỏ,
    không ghi nhật ký. Nhớ STS_TTL giây theo profile (fresh bỏ qua). Hết STS_LIMIT giây → rc=124; không chạy được → rc=127. rc≠0: arn rỗng.
    AC-701: một lượt mỗi profile (single-flight); chỉ lượt còn đăng ký ở _sts_bay khi xong mới ghi bản nhớ."""
    with _sts_lock:
        b = None
        if not fresh:
            m = _sts_memo.get(profile)
            if m and time.time() - m["luc"] < STS_TTL:
                return dict(m)
            b = _sts_bay.get(profile)
        mine = b is None
        if b is None:
            b = _sts_bay[profile] = (threading.Event(), {})
    if not mine:
        if b[0].wait(STS_LIMIT + 2) and "r" in b[1]:
            return dict(b[1]["r"])
        return _sts_run(profile)  # lượt kia không trả kết quả (ngoại lệ, quá trần): tự hỏi, không ghi bản nhớ
    try:
        r = _sts_run(profile)
        with _sts_lock:
            if _sts_bay.get(profile) is b:  # forget() hay lượt fresh mới hơn đã thay chỗ: không ghi đè
                _sts_memo[profile] = r
                del _sts_bay[profile]
        b[1]["r"] = r
        return dict(r)
    finally:
        with _sts_lock:  # AC-740 (S-2): lượt chủ ném thì không để bản ghi treo ở _sts_bay (mất bản nhớ và single-flight của profile)
            if _sts_bay.get(profile) is b:  # lượt đã bị forget() hay fresh thay chỗ: không gỡ bản ghi của lượt mới
                del _sts_bay[profile]
        b[0].set()


def _sts_run(profile: str) -> dict:
    """Một lần `sm_boto.py who` (AC-701: tách khỏi sts để single-flight); không đụng bản nhớ."""
    rc, arn, acct = 127, "", ""
    py = cai_dat.ROOT / ".venv/bin/python"
    try:
        p = subprocess.run([str(py) if py.exists() else sys.executable, BOTO_PY, "who", "--profile", profile], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                           stderr=subprocess.DEVNULL, text=True, timeout=STS_LIMIT, env=owner.child_env(PATH=cai_dat.PATH_ENV))
        rc = p.returncode
        if rc == 0:
            try:
                d = json.loads(p.stdout or "")
                arn, acct = str(d.get("Arn") or ""), str(d.get("Account") or "")
            except (ValueError, AttributeError):
                rc = 1
            if not arn:
                rc = rc or 1
    except subprocess.TimeoutExpired:
        rc = 124
    except OSError:
        rc = 127
    return {"rc": rc, "arn": arn if rc == 0 else "", "account": acct if rc == 0 else "", "luc": time.time()}


def sts_gen(profile: str) -> tuple[int, int]:
    """AC-516: thế hệ bản nhớ sts của profile; chụp TRƯỚC lượt dò rồi đưa cho remember()."""
    with _sts_lock:
        return _sts_the_he.get(None, 0), _sts_the_he.get(profile, 0)


def remember(profile: str, arn: str, account: str, luc0: float, g0: tuple[int, int]) -> bool:
    """AC-516 (E-S20): ghi kết quả sts mà lượt dò (bắt đầu lúc luc0, thế hệ g0) đã có, để sts() trong STS_TTL giây không chạy lại.
    Chỉ ghi khi arn khác rỗng (rc=0), chưa forget() từ lúc dò bắt đầu, và bản nhớ hiện có (nếu có) cũ hơn luc0 (không đè lượt sts mới hơn, kể cả fresh).
    Mốc `luc` là luc0: sts của lượt dò chạy ngay đầu việc của profile. Trả True khi đã ghi."""
    if not profile or not arn:
        return False
    with _sts_lock:
        if (_sts_the_he.get(None, 0), _sts_the_he.get(profile, 0)) != tuple(g0):
            return False
        m = _sts_memo.get(profile)
        if m and m["luc"] >= luc0:
            return False
        _sts_memo[profile] = {"rc": 0, "arn": arn, "account": account or "", "luc": luc0}
        return True


def sts_peek(profile: str) -> dict | None:
    """AC-382: kết quả sts() đã nhớ còn trong STS_TTL giây, hay None. Chỉ đọc bộ nhớ, không chạy lệnh (phép kiểm AWS PROD ở nền)."""
    with _sts_lock:
        m = _sts_memo.get(profile)
        return dict(m) if m and time.time() - m["luc"] < STS_TTL else None


def refreshable(session: str) -> bool:
    """AC-382: cache SSO của sso-session có refreshToken (CLI tự làm mới access token). Chỉ xét khoá có mặt, không trả value."""
    return _refreshable(session)


def forget(profile: str | None = None) -> None:
    """Xoá nhớ sts của một profile (None: mọi profile): sau Sign in, Refresh, hay khi lệnh AWS báo hết phiên."""
    with _sts_lock:
        _sts_the_he[profile] = _sts_the_he.get(profile, 0) + 1  # AC-516: lượt dò đang chạy không remember() lại
        if profile is None:
            _sts_memo.clear()
            _sts_bay.clear()  # AC-701: lượt đang chạy không ghi lại, request sau không gộp vào nó
        else:
            _sts_memo.pop(profile, None)
            _sts_bay.pop(profile, None)


def session_ok(session: str) -> tuple[bool, int | None]:
    """Connections (AC-356): sso-session còn dùng được không, kèm phút còn lại (None khi không biết). Xét profile đầu của session trong ~/.aws/config:
    cache còn hạn là ok; quá hạn thì hỏi sts() (nhớ 60 giây). Không có profile nào của session → (False, None)."""
    first = next((x for x in profiles() if x["session"] == session), None) if session else None
    if not first:
        return False, None
    if first["status"] == "ok":
        return True, first["left"]
    p = next((x for x in profiles(check={first["id"]}) if x["id"] == first["id"]), None)
    return (True, None) if p and p["status"] == "ok" else (False, None)


# ── Đăng nhập: PKCE (CLI ≥ 2.22) hay mã thiết bị (CLI cũ) ──
def _cli_version(said: str) -> tuple[int, int]:
    """(major, minor) từ dòng `aws-cli/X.Y.Z …` của `aws --version`; không đọc được → (0, 0), tức coi là CLI cũ (device code)."""
    m = re.search(r"aws-cli/(\d+)\.(\d+)", said or "")
    return (int(m.group(1)), int(m.group(2))) if m else (0, 0)


# AC-705 (FR-316): nhớ phiên bản theo (đích thật của `aws`, mtime_ns, cỡ tệp); `brew upgrade` đổi đích symlink hay tệp là chạy lại `aws --version`.
_ver_nho: dict[tuple, tuple[int, int]] = {}  # một mục (ghi đè); (0, 0) không nhớ
_ver_lock = threading.Lock()


def _version(aws: str) -> tuple[int, int]:
    """(major, minor) của AWS CLI; chỉ đọc dòng phiên bản, hỏng hay quá hạn thì (0, 0) = CLI cũ (device code chạy được ở mọi bản).
    AC-705: nhớ theo khoá (realpath, mtime_ns, size); stat hỏng thì chạy như cũ, không nhớ; (0, 0) không nhớ."""
    try:
        st = os.stat(aws)
        key: tuple | None = (os.path.realpath(aws), st.st_mtime_ns, st.st_size)
    except OSError:
        key = None
    if key is not None:
        with _ver_lock:
            got = _ver_nho.get(key)
        if got:
            return got
    try:
        said = subprocess.run([aws, "--version"], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=VERSION_LIMIT, env=cai_dat.run_env())
        ver = _cli_version(said.stdout + "\n" + said.stderr)
    except (OSError, subprocess.SubprocessError):
        ver = (0, 0)
    if key is not None and ver != (0, 0):
        with _ver_lock:
            _ver_nho.clear()
            _ver_nho[key] = ver
    return ver


def forget_version() -> None:
    """AC-705: bỏ nhớ phiên bản (cho test đổi AWS_VER trên cùng tệp). Không gọi trong forget(): _run gọi forget() sau mỗi lần đăng nhập."""
    with _ver_lock:
        _ver_nho.clear()


_lock = threading.Lock()
login: dict = {}  # profile, session, pha (open|wait|xong|loi|huy), ma, loi, bat_dau, lenh, pkce
_child: dict = {}


def start(profile: str) -> dict:
    """Bắt đầu `aws sso login --sso-session <session của profile>` ở luồng nền, kèm `--use-device-code` khi CLI < 2.22 (FR-229). Một lượt mỗi lúc."""
    p = next((x for x in profiles() if x["id"] == profile), None)
    if not p:
        return {"loi": f"Profile {profile} is not in ~/.aws/config."}
    aws = cai_dat.aws_cli()
    if not aws:
        return {"loi": "AWS CLI is not installed. Install the AWS tools in Setup."}
    if not _lock.acquire(blocking=False):
        return {"loi": "Already waiting for AWS sign-in."}
    pkce = _version(aws) >= PKCE_FROM
    args = ["sso", "login", "--sso-session", p["session"]] if p["session"] else ["sso", "login", "--profile", profile]
    if not pkce:
        args.append("--use-device-code")
    login.clear()
    login.update(profile=profile, session=p["session"], pha="open", ma="", loi="", bat_dau=time.time(), lenh="aws " + " ".join(args), pkce=pkce)
    threading.Thread(target=_run, args=(aws, args, profile), daemon=True).start()
    return {"ok": True, **view()}


def _token_fresh(profile: str) -> bool:
    """AC-665: token SSO trong cache của session (hay start URL) của profile có expiresAt ở tương lai. Chỉ đọc cache, không gọi mạng."""
    p = next((x for x in profiles() if x["id"] == profile), None)
    return bool(p) and p["status"] == "ok"


def _run(aws: str, args: list[str], profile: str = "") -> None:
    try:
        # FR-228: phiên SSO có thể vẫn dùng được (CLI làm mới access token): hỏi sts trước, rc=0 thì xong, không mở trình duyệt.
        # AC-665: rc=0 chưa đủ — CLI còn giữ credential của role ở ~/.aws/cli/cache tới hết hạn role, nên sts vẫn rc=0 khi token SSO đã hết
        # và refresh hỏng (boto3 của Secrets thì không dùng cache đó). Chỉ coi là xong khi cache SSO của session còn hạn sau sts
        # (CLI làm mới token thì ghi lại expiresAt); còn lại chạy sso login như Setup.
        if profile and sts(profile, fresh=True)["rc"] == 0 and _token_fresh(profile):
            if login.get("pha") != "huy":
                login.update(pha="xong")
            return
        if login.get("pha") == "huy":
            return
        # stderr gộp vào stdout: bản AWS CLI nào in mã ra stderr cũng đọc được; mọi dòng vẫn bỏ ngay sau khi tìm mã, không lưu
        p = _child["p"] = subprocess.Popen([aws, *args], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                           text=True, env=cai_dat.run_env())
        if login.get("pha") == "huy":  # Cancel tới trước khi tiến trình kịp mở: giết ngay, không để nó giữ khoá và mở trình duyệt
            p.kill()
        killer = threading.Timer(LOGIN_LIMIT, lambda: (login.update(het=True), p.kill()))
        killer.start()
        try:
            for line in p.stdout:  # chỉ giữ mã thiết bị; dòng khác bỏ ngay, không lưu
                if login.get("pha") != "open":  # đã wait, hay đã Cancel (huy): không đưa về wait
                    continue
                if login.get("pkce"):  # PKCE: không có mã; CLI đã in dòng đầu tức là đã mở trình duyệt
                    login.update(pha="wait")
                    continue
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
            forget()  # đăng nhập một sso-session là mọi profile cùng session đổi trạng thái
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
    """Trạng thái lượt đăng nhập cho trang: pha, pkce (FR-229: không có mã để hiện), mã (chỉ khi đang chờ, device code), lệnh, câu lỗi,
    phút còn lại của phiên khi xong."""
    if not login:
        return {"pha": ""}
    out = {k: login.get(k, "") for k in ("profile", "pha", "loi", "lenh")}
    out["pkce"] = bool(login.get("pkce"))
    if login.get("pha") == "wait" and not out["pkce"]:
        out["ma"] = login.get("ma", "")
    if login.get("pha") == "xong":  # left None: phiên dùng được mà không biết hạn (sts rc=0, hay cache có refreshToken)
        p = next((x for x in profiles() if x["id"] == login.get("profile")), None)
        out["left"] = p["left"] if p and p["status"] == "ok" else None
    return out

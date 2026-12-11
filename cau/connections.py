"""FR-104: một trạng thái kết nối dùng chung cho chỉ báo Connections, Setup và màn lỗi.
Setup kiểm GitLab, Jenkins thì ghi kết quả vào đây (note); chỉ báo đọc lại, chỉ tự kiểm khi kết quả cũ hơn 5 phút và trang đang hiện.
Chỉ có cờ, câu và giờ: không token, không value. Hạn SSO của AWS đọc trường expiresAt trong cache SSO, token không ra khỏi hàm.
AC-356 (FR-228): expiresAt quá hạn thì hỏi cùng phép kiểm sts của Secrets (nguon.aws.sso.session_ok, nhớ 60 giây); không tự chạy aws.
AC-395 (FR-228): cache đọc ở sso.cache_dir() như AWS CLI (không cạnh AWS_CONFIG_FILE); còn hạn mà có refreshToken thì xanh, không số phút."""

from __future__ import annotations

import datetime
import hashlib
import json
import threading
import time

import argo_token
import cai_dat

from cau import owner, runner
from nguon.aws import sso

CHECK_EVERY = 300  # FR-104: mỗi dịch vụ tối đa một lần mỗi 5 phút
WARN_SSO = 24 * 3600  # token hay phiên SSO còn ≤ 24 giờ thì vàng
WARN_ARGO = 30  # phút: phiên Argo chỉ dài 24 giờ nên lấy ngưỡng 24 giờ thì luôn vàng; [ASSUMPTION] vàng khi còn ≤ 30 phút
state: dict[str, dict] = {}
checked_at: dict[str, float] = {}
lock = threading.Lock()
busy: dict[str, dict] = {}  # AC-460: lượt kiểm đang chạy theo dịch vụ
busy_lock = threading.Lock()


def note(svc: str, ok: bool, reason: str = "") -> None:
    """Ghi kết quả một lần gọi thật. Lỗi giữ mốc bắt đầu (tu) khi vẫn là cùng lỗi đó."""
    now = time.strftime("%H:%M")
    with lock:
        old = state.get(svc) or {}
        if ok:
            state[svc] = {"tt": "ok", "chu": "Working", "luc": now}
        else:
            since = old.get("tu") if old.get("tt") == "loi" and old.get("chu") == reason else now
            state[svc] = {"tt": "loi", "chu": reason, "luc": now, "tu": since}
        checked_at[svc] = time.time()


def sso_expiry(session: str) -> float | None:
    """Mốc hết hạn (epoch) của phiên SSO trong cache của AWS CLI, hay None khi chưa đăng nhập."""
    file = sso.cache_dir() / (hashlib.sha1(session.encode("utf-8")).hexdigest() + ".json")
    try:
        at = json.loads(file.read_text(encoding="utf-8"))["expiresAt"].replace("UTC", "Z").replace("Z", "+00:00")
        return datetime.datetime.fromisoformat(at).timestamp()
    except (OSError, KeyError, ValueError, TypeError, AttributeError):
        return None


def left_text(seconds: float) -> str:
    h = int(seconds // 3600)
    return f"{h} h" if h else f"{max(1, int(seconds // 60))} min"


def aws_row(s: dict) -> dict:
    """Dòng AWS của Connections; Setup (midnight.py) và AC-370 gọi lại. s: cai_dat.status() (aws_cli, boto3, aws_phien)."""
    if not (s["aws_cli"] and s["boto3"]):
        return {"tt": "loi", "chu": "AWS tools are not installed"}
    if not s["aws_phien"]:
        return {"tt": "loi", "chu": "Not signed in"}
    end = sso_expiry(s["aws_phien"])
    if end is None:
        return {"tt": "loi", "chu": "Not signed in"}
    left = end - time.time()
    if left > 0:
        # AC-395: expiresAt là hạn access token (~1 giờ); cache có refreshToken thì CLI tự làm mới. Cache còn hạn: session_ok chỉ đọc cache, không chạy sts
        ok, mins = sso.session_ok(s["aws_phien"])
        if ok and mins is None:
            return {"tt": "ok", "chu": "Working · SSO signed in"}
    else:
        # AC-356: access token (~1 giờ) quá hạn chưa phải hết phiên SSO; sts rc=0 (botocore đã làm mới) là còn đăng nhập
        ok, mins = sso.session_ok(s["aws_phien"])
        if not ok:
            return {"tt": "loi", "chu": "SSO sign-in expired"}
        if mins is None:  # không biết hạn phiên SSO: không hiện số (như Secrets, AC-355)
            return {"tt": "ok", "chu": "Working · SSO signed in"}
        left, end = mins * 60, time.time() + mins * 60
    if left <= WARN_SSO:
        return {"tt": "vua", "chu": "SSO expires in " + left_text(left)}
    return {"tt": "ok", "chu": "Working · SSO until " + time.strftime("%a %H:%M", time.localtime(end))}


def argo_row() -> dict:
    m = argo_token.status()["con_phut"]
    if not m:
        return {"tt": "chua", "chu": "Not signed in"}  # Argo là tuỳ chọn: không tính vào dòng chính
    return {"tt": "vua" if m <= WARN_ARGO else "ok", "chu": f"Signed in · {left_text(m * 60)} left"}


def prod_rows(s: dict) -> list[dict]:
    """FR-101, FR-122: dòng PROD session của DevOps, Jenkins PROD và Argo PROD gắn với phiên đó. Không tính vào dòng chính (prototype P:417)."""
    from cau import prod_session  # nạp muộn như setup

    p = prod_session.view()
    rows = [{"ma": "phien_prod", "ten": "PROD session", "sua": "c-prod", "rieng": True,
             **({"tt": "vua" if p["sap_het"] else "ok", "chu": f"Signed in to PROD until {p['luc']} · {p['con_phut']} min left"} if p["co"]
                else {"tt": "chua", "chu": "PROD session ended. Sign in again to continue." if p["da"] else "Not signed in (separate sign-in, 1 h)"})}]
    for ma, name, part, url in (("jenkins_prod", "Jenkins PROD", p["jenkins"], p["jenkins_url"]), ("argo_prod", "Argo PROD", p["argo"], p["argo_url"])):
        if ma == "jenkins_prod" and not s.get("jenkins_prod") or ma == "argo_prod" and not url:
            continue
        if p["co"] and part and part.get("tt") == "ok":
            rows.append({"ma": ma, "ten": name, "sua": "c-prod", "rieng": True, "tt": "ok", "chu": url.replace("https://", "") + " · in PROD session"})
        elif p["co"] and part and part.get("tt") == "loi":
            rows.append({"ma": ma, "ten": name, "sua": "c-prod", "rieng": True, "tt": "loi", "chu": part["chu"]})
        else:
            rows.append({"ma": ma, "ten": name, "sua": "c-prod", "rieng": True, "tt": "chua", "chu": "Signs in with the PROD session"})
    return rows


def headline(rows: list[dict]) -> dict:
    rows = [r for r in rows if not r.get("rieng")]  # dòng PROD không làm đỏ hay vàng chỉ báo chung
    bad = [r["ten"] for r in rows if r["tt"] == "loi"]
    if bad:
        return {"tt": "loi", "chu": ", ".join(bad) + " not working"}
    warn = next((r for r in rows if r["tt"] == "vua"), None)
    if warn:
        return {"tt": "vua", "chu": f"{warn['ten']}: {warn['chu']}"}
    if any(r["tt"] == "cho" for r in rows):
        return {"tt": "cho", "chu": "Checking connections…"}
    return {"tt": "ok", "chu": "All connected"}


def view(check: bool, now: bool = False) -> dict:
    """check: trang đang hiện nên được gọi kiểm dịch vụ đã quá 5 phút (không gọi khi app ẩn). now: người dùng bấm Check now."""
    s = cai_dat.status()
    prod = prod_rows(s)
    lone_prod = bool(s.get("jenkins_prod") and not prod)  # FR-122: vai không có phiên PROD (đọc PROD) vẫn thấy dòng Jenkins PROD khi máy có token PROD
    if check:
        check_due([svc for svc, has in (("jenkins", s["jenkins"]), ("gitlab", s["gitlab"]), ("jenkins_prod", lone_prod))
                   if has and (now or time.time() - checked_at.get(svc, 0) >= CHECK_EVERY)])
    rows = []
    for svc, name, has in (("jenkins", "Jenkins", s["jenkins"]), ("gitlab", "GitLab", s["gitlab"])):
        if not has:
            rows.append({"ma": svc, "ten": name, "tt": "loi", "chu": "Not set up", "sua": "c-" + svc})
            continue
        st = state.get(svc)
        rows.append({"ma": svc, "ten": name, "sua": "c-" + svc, **(st if st else {"tt": "cho", "chu": "Not checked yet"})})
    if lone_prod:
        st = state.get("jenkins_prod")
        rows.append({"ma": "jenkins_prod", "ten": "Jenkins PROD", "sua": "c-jenkins", **(st if st else {"tt": "cho", "chu": "Not checked yet"})})
    rows.append({"ma": "aws", "ten": "AWS", "sua": "c-aws", **aws_row(s)})
    rows.append({"ma": "argo", "ten": "Argo", "sua": "c-argo", **argo_row()})
    rows += prod
    return {"tieu_de": headline(rows), "ds": rows}


def check_due(items: list[str]) -> None:
    """AC-460: kiểm các dịch vụ quá hạn SONG SONG (mỗi cái tới 30 s; tuần tự thì mất VPN kéo «Checking…» thành 60-90 s)."""
    if len(items) <= 1:
        for svc in items:
            setup_check(svc)
        return
    runs = [owner.spawn(setup_check, svc) for svc in items]  # AC-201: luồng chỉ qua owner.spawn; token kiểm là của cả Mac, không đọc Project
    for t in runs:
        t.join()


# FR-104: kiểm dịch vụ của Setup và phiên PROD; kết quả ghi vào trạng thái chung (note). Ở lõi vì Setup, Connections, phiên PROD cùng gọi (FR-215).

def setup_check(item: str) -> dict:
    """Gọi thử đúng dịch vụ. Lỗi được đổi thành một câu, không trả nguyên output của skill.
    FR-104: kết quả ghi vào trạng thái chung, để chỉ báo Connections và Setup nói cùng một điều."""
    if item not in ("gitlab", "jenkins", "jenkins_prod"):
        return {"loi": "Unknown check."}
    with busy_lock:  # AC-460: đang có lượt kiểm dịch vụ này thì chờ và dùng chung kết quả, không spawn lượt thứ hai
        job = busy.get(item)
        mine = job is None
        if mine:
            job = busy[item] = {"xong": threading.Event(), "kq": {"loi": "Check did not finish."}}
    if not mine:
        job["xong"].wait()
        return dict(job["kq"])
    try:
        k = _check(item)
        note(item, not k.get("loi"), k.get("loi", ""))
        job["kq"] = k
    finally:
        with busy_lock:
            busy.pop(item, None)
        job["xong"].set()
    return dict(k)


def try_token(item: str, name: str, value: str) -> dict:
    """M-ST16: thử token CHƯA lưu. Token chỉ vào biến môi trường của tiến trình con này (biến thắng Keychain, keychain.export_env), không qua argv, không ghi đâu.
    Không ghi trạng thái chung: token hỏng ở đây không nói gì về token đang lưu."""
    return _check(item, {name: value})


def _check(item: str, env: dict | None = None) -> dict:
    rc, out = runner.run("kiem", item, limit=30, env=env) if env else runner.run("kiem", item, limit=30)
    if rc == 127:
        return {"loi": out.strip()}
    try:
        d = json.loads(out.strip().splitlines()[-1])
    except (IndexError, ValueError):
        return {"loi": "Token is missing or was rejected."}
    if d.get("ok"):
        return d
    if d.get("sai_cum"):  # FR-122: client PROD trỏ sai địa chỉ, chưa gửi gì
        return {"loi": "Jig stopped before sending the PROD token: the Jenkins tool pointed at " + str(d.get("url") or "another address") + ", not the Jenkins PROD address in Setup."}
    if d.get("mang"):
        return {"loi": "Cannot reach the server. Check your VPN or network."}
    return {"loi": f"Token was rejected (HTTP {d.get('ma')}). Create a new one."}

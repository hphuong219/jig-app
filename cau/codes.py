"""Mã xác nhận: băm scrypt, kiểm, khoá sau nhiều lần sai, đặt lại từ Setup (AC-63, AC-82), nhớ trong phiên (FR-88, AC-184)."""

from __future__ import annotations

import getpass
import hashlib
import hmac
import json
import os
import re
import secrets
import sys
import threading
import time
from pathlib import Path

from cau import activity, config, owner


# Khoá chỉ app đọc: đặt lại mã cần nó, nên JS trong trang của cầu không tự đặt lại được. Cầu tạo mới mỗi lần khởi động.
APP_KEY_FILE = Path(os.environ.get("CAU_KHOA_APP_TEP", "~/.config/fa-cau/cau-app.khoa")).expanduser()
APP_KEY = ""


def make_app_key() -> None:
    global APP_KEY
    APP_KEY = secrets.token_urlsafe(32)
    APP_KEY_FILE.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = APP_KEY_FILE.with_suffix(".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(APP_KEY)
    tmp.replace(APP_KEY_FILE)


WRONG_MAX, LOCK_SECONDS = 5, 900
code_lock = threading.Lock()
wrong_streak, lock_until = 0, 0.0
# FR-88: gõ đúng mã một lần thì cầu nhớ "đã xác nhận" trong bộ nhớ tiến trình, cố định tính từ lúc gõ đúng, không gia hạn.
# D-15 (prototype SAVED_DEF security.remember): mặc định 15 phút, không còn 4 giờ của 1.22; Setup › Security đổi được (0, 5, 15, 60 phút; man/setup/cau/midnight.apply).
# Không ghi xuống đĩa, không giữ mã: chỉ một mốc giờ. Chỉ quên khi hết hạn, thoát app, đổi mã (cả đặt lại mã) hay bấm Forget code. Cầu chết theo app là quên; app còn báo quên khi mở lại vào cầu cũ và khi thoát mà cầu không phải con của nó.
REMEMBER_SECONDS = 15 * 60
remembered_until = 0.0
code_clock = time.time  # test thay bằng đồng hồ giả để thử mốc hết hạn
# FR-171 (Q-M2): server.py đặt ngữ cảnh của yêu cầu ghi đang chạy (cau/confirm.py): đường không hỏi mã thì check_code trả None; đường cần mã đã được
# server kiểm trước khi gọi hàm của màn thì check_code của màn cũng trả None (không đếm sai hai lần, không giữ mã).
request = threading.local()


CODE_MAX = 200  # check_typed cắt mã gõ ở 200 ký tự; mã dài hơn không bao giờ khớp


def route_begin(needed: bool, verified: bool) -> None:
    request.needed, request.verified = needed, verified


def route_end() -> None:
    request.__dict__.clear()


def hash_code(code: str, salt: bytes) -> bytes:
    return hashlib.scrypt(code.encode("utf-8"), salt=salt, n=2**14, r=8, p=1)


def set_code() -> None:
    code = getpass.getpass("New confirmation code (1 to 200 characters): ")
    if not 1 <= len(code) <= CODE_MAX or code != getpass.getpass("Repeat the code: "):  # AC-463: bỏ ngưỡng 10 (Authority 11/12)
        sys.exit("Code empty or longer than 200 characters, or the two entries do not match. Nothing changed.")
    save_code(code)
    print(f"Saved the code hash to {config.CODE_FILE}. No restart needed.")


def save_code(code: str) -> None:
    config.CODE_FILE.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    salt = secrets.token_bytes(16)
    fd = os.open(config.CODE_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump({"muoi": salt.hex(), "bam": hash_code(code, salt).hex()}, f)


def code_gate(now: float) -> str | None:
    """Khoá sai và tệp mã, gọi khi đang giữ code_lock. Đang khoá thì mã nhớ cũng không qua."""
    if now < lock_until:
        return f"Locked after too many wrong codes. Try again in {int(lock_until - now) // 60 + 1} min."
    if not config.CODE_FILE.is_file():
        return "No confirmation code set. Open Setup to set one."
    return None


def check_typed(trial: str, now: float) -> str | None:
    """So mã đã gõ với băm, đếm lần sai, khoá. Gọi khi đang giữ code_lock. Khoá không xoá mã nhớ: code_gate chặn nó tới khi hết khoá."""
    global wrong_streak, lock_until
    d = json.loads(config.CODE_FILE.read_text(encoding="utf-8"))
    if hmac.compare_digest(hash_code(trial[:200], bytes.fromhex(d["muoi"])), bytes.fromhex(d["bam"])):
        wrong_streak = 0
        return None
    wrong_streak += 1
    activity.log_event("TU_CHOI", "ma-sai", wrong_streak)
    if wrong_streak >= WRONG_MAX:
        wrong_streak, lock_until = 0, now + LOCK_SECONDS
        activity.log_event("TU_CHOI", "khoa", LOCK_SECONDS)
        return f"Wrong code {WRONG_MAX} times. Locked for {LOCK_SECONDS // 60} min."
    return f"Wrong confirmation code. Attempts left: {WRONG_MAX - wrong_streak}."


def check_code(trial: str) -> str | None:
    """None = đúng, còn lại là lý do từ chối. Mã rỗng chỉ qua khi cầu đang nhớ (FR-88); trang không quyết được chuyện này.
    Đánh dấu luồng hiện tại đã qua bằng mã nhớ hay không, để Nhật ký thao tác ghi cờ ma_nho."""
    global remembered_until
    if getattr(request, "needed", None) is False:  # FR-171: đường này không hỏi mã (GitLab, Argo, Secrets, SSH…)
        return None
    if getattr(request, "verified", False):  # server đã kiểm mã của chính yêu cầu này
        return None
    with code_lock:
        now = code_clock()
        activity.memory_mark.on = False
        refuse = code_gate(now)
        if refuse:
            return refuse
        if not trial:
            if now < remembered_until:
                activity.memory_mark.on = True
                return None
            remembered_until = 0.0
            return "Type the confirmation code."  # rỗng không đoán được gì nên không đếm là sai
        refuse = check_typed(trial, now)
        if refuse is None and now >= remembered_until:  # gõ lại khi đang nhớ không gia hạn
            remembered_until = now + REMEMBER_SECONDS
            activity.log_event("MA-NHO", "nho", REMEMBER_SECONDS)
        return refuse


def forget_code(reason: str = "nut") -> dict:
    """GHI trạng thái nhớ: quên ngay. Nút Forget code, app (mở lại vào cầu cũ, thoát), đổi mã, đặt lại mã."""
    global remembered_until
    with code_lock:
        was = remembered_until > code_clock()
        remembered_until = 0.0
    if was:
        activity.log_event("MA-NHO", "quen", re.sub(r"[^a-z-]", "", str(reason))[:20] or "nut")
    return {"ok": True}


def touch_id(lock: str) -> dict:
    """FR-102: app đã hỏi Touch ID và người dùng xác nhận. Chỉ app gọi được (khoá trong tệp mà trang không đọc). Qua thì nhớ mã như một lần
    gõ đúng (FR-88): cùng thời hạn nhớ (D-15), cùng khoá sai, chưa đặt mã thì vẫn từ chối. Đang nhớ thì không gia hạn, như gõ lại khi đang nhớ."""
    global remembered_until
    if not APP_KEY or not hmac.compare_digest(str(lock).encode(), APP_KEY.encode()):
        activity.log_event("TU_CHOI", "touch-id")
        return {"loi": "Use Touch ID from the Jig app."}
    with code_lock:
        now = code_clock()
        refuse = code_gate(now)
        if refuse:
            return {"loi": refuse}
        if now >= remembered_until:
            remembered_until = now + REMEMBER_SECONDS
            activity.log_event("MA-NHO", "touch-id", REMEMBER_SECONDS)
    return {"ok": True, **code_memory_view()}


def code_memory_view() -> dict:
    """Trang chỉ hiển thị: có đang nhớ không, tới mấy giờ. Không có mã, không có băm."""
    with code_lock:
        now = code_clock()
        on = now < remembered_until and code_gate(now) is None
        until = remembered_until if on else 0.0
    return {"nho": on, "den": int(until), "luc": time.strftime("%H:%M", time.localtime(until)) if on else "", "gio": REMEMBER_SECONDS // 3600, "phut": REMEMBER_SECONDS // 60}  # phut: thời hạn nhớ (D-15); gio giữ cho trang 1.22


def setup_set_code(new: str, old: str) -> dict:
    """Đổi mã phải qua mã cũ, cùng khoá sai 5 lần như lúc trigger. Mã không vào nhật ký."""
    if not 1 <= len(new) <= CODE_MAX:  # AC-463: tối thiểu 1 ký tự (Authority 11/12)
        return {"loi": "Use 1 to 200 characters."}
    if config.CODE_FILE.is_file():
        with code_lock:  # FR-88: đổi mã luôn phải gõ mã cũ, không dùng mã nhớ, và gõ đúng ở đây không bắt đầu nhớ
            now = code_clock()
            reason = code_gate(now) or check_typed(old, now)
        if reason:
            return {"loi": reason}
    save_code(new)
    forget_code("doi-ma")
    activity.log_event("CAI-DAT", "ma")
    return {"ok": True}


def setup_reset_code(lock: str) -> dict:
    """GHI: quên mã. App hỏi Touch ID hoặc mật khẩu máy trước, rồi gửi kèm khoá chỉ app đọc. Xoá mã và khoá sai, bỏ mọi kế hoạch đang chờ mã."""
    global wrong_streak, lock_until
    if not APP_KEY or not hmac.compare_digest(lock.encode(), APP_KEY.encode()):
        activity.log_event("TU_CHOI", "dat-lai-ma")
        return {"loi": "Reset the code from the Jig app."}
    forget_code("dat-lai")
    with code_lock:
        config.CODE_FILE.unlink(missing_ok=True)
        wrong_streak, lock_until = 0, 0
    for d in owner.plan_stores:
        d.clear()
    activity.log_event("CAI-DAT", "ma", "dat-lai")
    return {"ok": True}

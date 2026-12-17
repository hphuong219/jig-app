#!/usr/bin/env python3
"""keychain.py — FR-100: token của Jig nằm trong Keychain của macOS (dịch vụ `vn.classforme.jig`), không nằm trong tệp.

Bọc lệnh `security`. Token không bao giờ đi qua argv (ps của mọi người dùng trên máy đọc được argv): lệnh ghi chạy
`security -i` và nhận dòng lệnh qua stdin, value ở dạng hex (`-X`), nên không cần đặt dấu nháy. `security -i` không chắc
trả mã lỗi khi một lệnh bên trong hỏng (người dùng bấm Deny), nên ghi xong luôn đọc lại: đọc lại không khớp là chưa lưu.
Đọc dùng `find-generic-password -w`: value ra stdout của tiến trình con, không qua argv.

Biến cho test và e2e (không bao giờ chạm Keychain thật):
  JIG_SECURITY_BIN  đường tới binary `security` (test: tests/fake_security.py). Không đặt: /usr/bin/security, chỉ trên macOS.
  JIG_KEYCHAIN      đường keychain riêng (e2e: keychain tạo bằng `security create-keychain`). Không đặt: keychain mặc định.
  JIG_KEYCHAIN_SERVICE  tên dịch vụ riêng của jig-fork: token vào Keychain thật dưới tên đó.
Không in, không ghi nhật ký value nào. Câu lỗi chỉ có lý do, không có stderr thô của `security`.

AC-502 (D-111): cầu đệm theo tên token chỉ cờ có/không và exp (giây epoch của JWT), không bao giờ đệm value. info() trả mục đệm khi còn trong
TTL (đồng hồ tường, chặn lùi: đồng hồ lùi hay máy ngủ là trượt); has() dùng info(). get() luôn đọc `security` rồi cập nhật đệm. Thế hệ theo tên:
lượt đọc chụp thế hệ trước `security`, chỉ ghi khi còn khớp, nên put/delete/forget chen giữa không bị bản cũ đè lại (E-K5). Lỗi Keychain không vào
đệm (E-K3). Kho thử (test_store) không đệm (E-K8).

AC-503 bước 1: tiến trình con (sau export_env) nhớ value đã đọc trong _con, nên mỗi tên chỉ gọi `security` một lần cho cả tiến trình; khoá theo tên để
nhiều luồng cùng đọc một tên chỉ một lần (E-K6). Tên có biến đặt sẵn lúc export_env (_con_bo, M-ST16) thì get vẫn đọc Keychain; ARGO_PROD_TOKEN
(NO_EXPORT) không vào _con từ export_env, chỉ vào khi con tự get (E-K9). Cầu không gọi export_env nên _con luôn tắt và rỗng (E-K10, FR-100).
"""
from __future__ import annotations

import base64
import json
import os
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

OWN_SERVICE = os.environ.get("JIG_KEYCHAIN_SERVICE", "")  # jig-fork (build-app.sh --fork): Keychain thật, mục riêng, không chạm token của Jig
SERVICE = OWN_SERVICE if re.fullmatch(r"[a-z][a-z.]{2,60}", OWN_SERVICE) else "vn.classforme.jig"
# Mọi token Jig giữ: tên tài khoản trong Keychain trùng tên biến môi trường mà skill đọc.
NAMES = ("GITLAB_PAT", "JENKINS_NONPROD_TOKEN", "JENKINS_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "ARGO_PROD_TOKEN")  # D-18 (Q-M10): Argo PROD bền trong Keychain
# D-18: token Argo PROD không vào biến của mọi tiến trình con (export_env); argo_token.read_token("prod") đọc thẳng Keychain khi cần cụm prod.
NO_EXPORT = frozenset({"ARGO_PROD_TOKEN"})
NOT_FOUND = 44  # errSecItemNotFound: `security` thoát mã 44
READ_TIMEOUT = 20
WRITE_TIMEOUT = 120  # macOS có thể hỏi người dùng Allow/Deny: chờ người bấm
TTL = 20  # AC-502: giây giữ cờ có/không và exp trong cầu (test gán lại được)
_now = time.time  # đồng hồ tường, chốt lúc nạp; test gán lại
_nho: dict = {}  # tên → (co: bool, exp: float | None, luc: float). Không value (D-111)
_gen: dict = {}  # tên → thế hệ; forget tăng, lượt đọc chỉ ghi khi thế hệ còn khớp (E-K5)
_khoa = threading.Lock()
_con: dict = {}  # AC-503: tên → value, CHỈ trong tiến trình con sau export_env (cầu không bao giờ bật)
_con_bat = False  # export_env bật; sửa qua global
_con_bo: set = set()  # tên có biến đặt sẵn lúc export_env: get vẫn đọc Keychain (M-ST16)
_con_khoa = {n: threading.Lock() for n in NAMES}  # E-K6: nhiều luồng cùng tên chỉ một lần security


class KeychainError(RuntimeError):
    """Câu cho người dùng, không chứa value."""


def test_store() -> Path | None:
    """Cầu thử (CAU_PORT khác 8301: e2e, app thử) mà không đặt JIG_SECURITY_BIN hay JIG_KEYCHAIN: token giả nằm trong tệp
    ở thư mục thử (cạnh CAU_MA_TEP), không bao giờ ghi vào Keychain thật của người chạy test. App thật chạy cổng 8301."""
    if SERVICE != "vn.classforme.jig" or os.environ.get("JIG_SECURITY_BIN") or os.environ.get("JIG_KEYCHAIN") or os.environ.get("CAU_PORT", "8301") == "8301":
        return None
    return Path(os.environ.get("CAU_MA_TEP") or "/tmp/jig-thu/ma.json").expanduser().parent / "keychain-thu.json"


def _store_read(f: Path) -> dict:
    try:
        k = json.loads(f.read_text(encoding="utf-8"))
        return k if isinstance(k, dict) else {}
    except (OSError, ValueError):
        return {}


def _store_write(f: Path, k: dict) -> None:
    f.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    t = f.with_suffix(".tmp")
    t.write_text(json.dumps(k), encoding="utf-8")
    os.chmod(t, 0o600)
    t.replace(f)


def binary() -> str:
    own = os.environ.get("JIG_SECURITY_BIN", "")
    if own:
        return own
    return "/usr/bin/security" if sys.platform == "darwin" else ""


def available() -> bool:
    if test_store():
        return True
    b = binary()
    return bool(b) and os.path.isfile(b) and os.access(b, os.X_OK)


def _keychain() -> list[str]:
    k = os.environ.get("JIG_KEYCHAIN", "")
    return [k] if k else []


def _reason(rc: int, err: str) -> str:
    e = err.lower()
    if rc == 128 or "canceled" in e or "cancelled" in e or "denied" in e:
        return "macOS Keychain refused it (Deny)."
    if rc == 36 or "interaction is not allowed" in e or "locked" in e:
        return "macOS Keychain is locked. Unlock it and try again."
    return f"macOS Keychain returned an error (code {rc})."


def _run(args: list[str], stdin: str | None = None, timeout: int = READ_TIMEOUT) -> subprocess.CompletedProcess:
    if not available():
        raise KeychainError("macOS Keychain is not available on this machine.")
    try:
        return subprocess.run([binary(), *args], input=stdin, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        raise KeychainError("macOS Keychain did not answer in time.") from None
    except OSError:
        raise KeychainError("macOS Keychain could not be opened.") from None


def _check_name(name: str) -> None:
    if name not in NAMES:
        raise KeychainError("Unknown token name.")


def _exp(v: str) -> float | None:
    """Trường exp của JWT (giây epoch). Không phải JWT (PAT GitLab, user:token Jenkins) hay giải hỏng thì None (E-K7). Không giữ value."""
    try:
        part = v.split(".")[1]
        e = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))["exp"]
        return float(e) if isinstance(e, (int, float)) and not isinstance(e, bool) else None
    except (IndexError, KeyError, ValueError, TypeError, AttributeError):
        return None


def _ghi(name: str, v: str, g0: int) -> None:
    """Ghi cờ và exp của lượt đọc vừa xong, chỉ khi không có put/delete/forget nào chen vào từ lúc chụp g0 (E-K5)."""
    with _khoa:
        if _gen.get(name, 0) == g0:
            _nho[name] = (bool(v), _exp(v) if v else None, _now())


def _info_of(name: str, v: str) -> dict:
    return {"co": bool(v), "exp": _exp(v) if v else None}


def get(name: str) -> str:
    """Value, hoặc "" khi Keychain không có mục này. Lỗi khác (Deny, khoá) thì KeychainError. Đọc `security` rồi cập nhật đệm cờ/exp; tiến trình con
    sau export_env (AC-503) đọc mỗi tên một lần rồi giữ value trong _con, trừ tên có biến đặt sẵn."""
    _check_name(name)
    f = test_store()
    if f:
        return str(_store_read(f).get(name, ""))
    if not _con_bat or name in _con_bo:
        return _doc(name)
    with _con_khoa[name]:
        if name not in _con:
            _con[name] = _doc(name)  # KeychainError thì không ghi
        return _con[name]


def _doc(name: str) -> str:
    """Một lần `security` (ngoài kho thử), cập nhật đệm cờ/exp theo thế hệ."""
    with _khoa:
        g0 = _gen.get(name, 0)
    r = _run(["find-generic-password", "-s", SERVICE, "-a", name, "-w", *_keychain()])
    if r.returncode == NOT_FOUND:
        _ghi(name, "", g0)
        return ""
    if r.returncode:
        raise KeychainError(_reason(r.returncode, r.stderr))
    v = r.stdout.rstrip("\n")
    _ghi(name, v, g0)
    return v


def info(name: str, fresh: bool = False) -> dict:
    """{"co": bool, "exp": float | None}. Không trả value, không ném KeychainError (lỗi thì «không có» và bỏ mục đệm). fresh: bỏ qua đệm.
    Tên lạ thì KeychainError như get."""
    _check_name(name)
    f = test_store()
    if f:
        return _info_of(name, str(_store_read(f).get(name, "")))
    if not fresh:
        with _khoa:
            m = _nho.get(name)
            if m and 0 <= _now() - m[2] < TTL:
                return {"co": m[0], "exp": m[1]}
    try:
        return _info_of(name, get(name))
    except KeychainError:
        with _khoa:
            _nho.pop(name, None)
        return {"co": False, "exp": None}


def forget(name: str | None = None) -> None:
    """Bỏ đệm của một tên (None: mọi tên) và tăng thế hệ, để lượt đọc đang chạy không ghi lại bản cũ."""
    if name is not None:
        _check_name(name)
    with _khoa:
        for n in (NAMES if name is None else (name,)):
            _gen[n] = _gen.get(n, 0) + 1
            _nho.pop(n, None)


def has(name: str, fresh: bool = False) -> bool:
    """Chỉ có hay không. Value không rời khỏi hàm này. Keychain lỗi thì coi như không có. Qua đệm của info (AC-502), fresh thì đọc thật."""
    return info(name, fresh)["co"]


def put(name: str, value: str) -> None:
    """Ghi hoặc thay (-U). Value đi qua stdin dạng hex, không qua argv. Đọc lại không khớp thì KeychainError."""
    _check_name(name)
    if not value or "\n" in value:
        raise KeychainError("Empty or multi-line token.")
    f = test_store()
    if f:
        _store_write(f, {**_store_read(f), name: value})
        return
    target = _keychain()
    if target and any(c in target[0] for c in '"\\\n'):
        raise KeychainError("The keychain path has characters Jig cannot pass to macOS.")
    line = f"add-generic-password -U -s {SERVICE} -a {name} -X {value.encode('utf-8').hex()}"
    if target:
        line += f' "{target[0]}"'
    try:
        r = _run(["-i"], stdin=line + "\n", timeout=WRITE_TIMEOUT)
        if _doc(name) != value:  # đọc thật, không qua _con
            raise KeychainError(_reason(r.returncode or 1, r.stderr))
    finally:
        forget(name)  # AC-502: sau lệnh security, kể cả khi đọc lại ném
        _con_drop(name)


def delete(name: str) -> None:
    """Xoá mục. Không có sẵn thì coi như đã xoá."""
    _check_name(name)
    f = test_store()
    if f:
        k = _store_read(f)
        k.pop(name, None)
        _store_write(f, k)
        return
    try:
        r = _run(["delete-generic-password", "-s", SERVICE, "-a", name, *_keychain()])
        if r.returncode not in (0, NOT_FOUND):
            raise KeychainError(_reason(r.returncode, r.stderr))
    finally:
        forget(name)  # AC-502: sau lệnh security
        _con_drop(name)


def _con_drop(name: str) -> None:
    """AC-503: bỏ value con đã nhớ, dưới khoá của tên để lượt đọc đang chạy (bản cũ) không ghi đè sau khi bỏ."""
    with _con_khoa[name]:
        _con.pop(name, None)


def export_env() -> None:
    """Tiến trình con (jenkins_cfm, argo_token, doi_chieu_env) gọi lúc khởi động qua to_chuc.export_env: skill đọc token từ biến
    trước devops.env như trước FR-100. Biến đã đặt sẵn thì thắng. Cầu không gọi hàm này: token không nằm trong biến của cầu,
    nên terminal SSH và tiến trình khác của cầu không nhận token."""
    global _con_bat
    if not available():
        return
    _con_bat = True  # AC-503: từ đây get nhớ value trong tiến trình con này
    for name in NAMES:
        if os.environ.get(name):
            if name not in _con:  # gọi export_env lần hai: biến do chính lần trước đặt không tính là đặt sẵn
                _con_bo.add(name)  # M-ST16: biến đặt sẵn thắng; get tên này vẫn đọc Keychain
            continue
        if name in NO_EXPORT:  # D-18: không vào biến, không vào _con từ đây
            continue
        try:
            v = get(name)
        except KeychainError:
            continue
        if v:
            os.environ[name] = v

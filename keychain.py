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
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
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


def get(name: str) -> str:
    """Value, hoặc "" khi Keychain không có mục này. Lỗi khác (Deny, khoá) thì KeychainError."""
    _check_name(name)
    f = test_store()
    if f:
        return str(_store_read(f).get(name, ""))
    r = _run(["find-generic-password", "-s", SERVICE, "-a", name, "-w", *_keychain()])
    if r.returncode == NOT_FOUND:
        return ""
    if r.returncode:
        raise KeychainError(_reason(r.returncode, r.stderr))
    return r.stdout.rstrip("\n")


def has(name: str) -> bool:
    """Chỉ có hay không. Value không rời khỏi hàm này. Keychain lỗi thì coi như không có."""
    try:
        return bool(get(name))
    except KeychainError:
        return False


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
    r = _run(["-i"], stdin=line + "\n", timeout=WRITE_TIMEOUT)
    if get(name) != value:
        raise KeychainError(_reason(r.returncode or 1, r.stderr))


def delete(name: str) -> None:
    """Xoá mục. Không có sẵn thì coi như đã xoá."""
    _check_name(name)
    f = test_store()
    if f:
        k = _store_read(f)
        k.pop(name, None)
        _store_write(f, k)
        return
    r = _run(["delete-generic-password", "-s", SERVICE, "-a", name, *_keychain()])
    if r.returncode not in (0, NOT_FOUND):
        raise KeychainError(_reason(r.returncode, r.stderr))


def export_env() -> None:
    """Tiến trình con (jenkins_cfm, argo_token, doi_chieu_env) gọi lúc khởi động qua to_chuc.export_env: skill đọc token từ biến
    trước devops.env như trước FR-100. Biến đã đặt sẵn thì thắng. Cầu không gọi hàm này: token không nằm trong biến của cầu,
    nên terminal SSH và tiến trình khác của cầu không nhận token."""
    if not available():
        return
    for name in NAMES:
        if os.environ.get(name) or name in NO_EXPORT:
            continue
        try:
            v = get(name)
        except KeychainError:
            continue
        if v:
            os.environ[name] = v

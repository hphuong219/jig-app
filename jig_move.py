#!/usr/bin/env python3
"""jig_move.py — FR-140: chuyển dữ liệu của Jig MỘT LẦN từ ~/Documents/devops-tool-skill (OLD) sang
~/Library/Application Support/Jig/devops (NEW). jig_cfg gọi run() lúc import, nên việc chuyển xong trước mọi chỗ đọc ROOT.

Luật (AC-211), theo thứ tự:
- NEW có dấu .da-chuyen.json: đã chuyển, dùng NEW, không chạm Documents.
- NEW có tệp mà không có dấu, không có tệp lỗi: máy này đang dùng NEW từ trước (bản cũ chọn NEW khi thư mục đó đã có).
  Giữ nguyên, không trộn, không chạm Documents: hành vi y như trước 1.21.
- NEW chưa có, hay rỗng (chỉ .DS_Store), hay lần trước hỏng: xem OLD. OLD không có gì ngoài .skills, .venv thì dùng NEW như máy mới.
- OLD có dữ liệu: chép vào thư mục tạm cạnh NEW (thư mục 700, tệp 600, giữ giờ sửa), kiểm sha256 từng tệp, ghi dấu vào thư mục tạm,
  rồi rename thư mục tạm thành NEW. Dấu có mặt cùng lúc với NEW nên không bao giờ có NEW dở dang. Không chép .skills, .venv.
  OLD không bị sửa, không bị xoá: chỉ đọc.
- Hỏng (hết chỗ, tệp không đọc được, sha lệch): xoá thư mục tạm, ghi tệp lỗi cạnh NEW (lý do, không value). Phiên này dùng OLD
  như trước để không mất dữ liệu; lần mở sau làm lại. macOS chặn Documents thì không đọc được OLD: dùng NEW, ghi tệp lỗi để lần sau thử lại.
- Khoá flock cạnh NEW: nhiều cửa sổ, cầu thử, CLI cùng mở thì một tiến trình chép, tiến trình khác chờ rồi đọc dấu.
- Thư mục tạm còn sót (tiến trình bị giết giữa chừng) bị xoá ở lần sau, trong khoá.
Symlink: theo link tới tệp và tới thư mục, vì Jig trước đây đọc xuyên qua link; link gãy, link vòng, tệp đặc biệt thì bỏ qua và đếm.
Dấu chỉ có nguồn, thời điểm, số tệp, số byte, số mục bỏ qua và cờ venv cũ có boto3; không có tên khoá, không có value.
"""
from __future__ import annotations

import contextlib
import errno
import fcntl
import glob
import hashlib
import json
import os
import secrets
import shutil
import stat
import time
from pathlib import Path

MARK = ".da-chuyen.json"
SKIP = (".skills", ".venv")  # chỉ ở mức trên cùng của OLD
NOT_DATA = SKIP + (".DS_Store",)
CHUNK = 1 << 20
SPARE = 8 << 20  # chừa lại trên đĩa khi so chỗ trống
LOCK_WAIT = 300.0
SHOWN = "~/Documents/devops-tool-skill"  # chữ trên Setup: luôn đường của người dùng, không lộ HOME
last: dict = {}  # kết quả của lần run() trong tiến trình này: root, kind (mark/used/new/moved/failed/denied/busy), error


class MoveError(Exception):
    """Lý do bằng tiếng Anh cho Setup. denied: macOS không cho đọc OLD."""

    def __init__(self, reason: str, denied: bool = False):
        super().__init__(reason)
        self.reason, self.denied = reason, denied


def side(new: Path, name: str) -> Path:
    """Tệp phụ nằm cạnh NEW (cùng ổ, nên rename là nguyên tử): khoá, tệp lỗi, thư mục tạm."""
    return new.parent / f".{new.name}-chuyen-{name}"


def read_json(p: Path) -> dict | None:
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return d if isinstance(d, dict) else None


def free_space(p: Path) -> int:
    return shutil.disk_usage(p).free


def _now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%S%z")


def _new_state(new: Path) -> str:
    """mark: đã chuyển; used: NEW đang dùng từ trước; open: chưa có, rỗng, hay lần trước hỏng."""
    if read_json(new / MARK) is not None:
        return "mark"
    try:
        names = os.listdir(new)
    except OSError:
        return "open"
    if [n for n in names if n != ".DS_Store"] and not side(new, "loi.json").exists():
        return "used"
    return "open"


def _old_has_data(old: Path) -> bool:
    try:
        names = os.listdir(old)
    except (FileNotFoundError, NotADirectoryError):
        return False
    except PermissionError:
        raise MoveError("macOS did not let Jig read that folder", denied=True) from None
    return any(n not in NOT_DATA for n in names)


def _plan(old: Path) -> tuple[list, int]:
    """[(đường tương đối, nguồn, 'd'|'f', cỡ, stat)] theo thứ tự cha trước con, và số mục bỏ qua."""
    out, skipped, seen = [], 0, set()
    top = os.stat(old)
    seen.add((top.st_dev, top.st_ino))

    def walk(src: str, rel: str, first: bool) -> None:
        nonlocal skipped
        try:
            names = sorted(os.listdir(src))
        except PermissionError:
            raise MoveError(f"Jig could not read {rel or 'the folder'}") from None
        for name in names:
            if first and name in SKIP:
                continue
            s, r = os.path.join(src, name), os.path.join(rel, name) if rel else name
            try:
                st = os.stat(s)  # theo link
            except PermissionError:
                raise MoveError(f"Jig could not read {r}") from None
            except OSError:  # link gãy, link vòng (ELOOP)
                skipped += 1
                continue
            if stat.S_ISDIR(st.st_mode):
                k = (st.st_dev, st.st_ino)
                if k in seen:  # link trỏ về thư mục đã đi qua: vòng
                    skipped += 1
                    continue
                seen.add(k)
                out.append((r, s, "d", 0, st))
                walk(s, r, False)
            elif stat.S_ISREG(st.st_mode):
                out.append((r, s, "f", st.st_size, st))
            else:
                skipped += 1

    walk(str(old), "", True)
    return out, skipped


def copy_file(src: str, dst: str) -> str:
    """Chép theo khúc (tệp lớn không nằm hết trong bộ nhớ), tệp đích 600, fsync. Trả sha256 của đúng các byte đã đọc từ nguồn."""
    h = hashlib.sha256()
    fd = os.open(dst, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        os.fchmod(fd, 0o600)
        with open(src, "rb") as f:
            while True:
                b = f.read(CHUNK)
                if not b:
                    break
                h.update(b)
                view = memoryview(b)
                while view:
                    view = view[os.write(fd, view):]
        os.fsync(fd)
    finally:
        os.close(fd)
    return h.hexdigest()


def sha_of(p: str) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(CHUNK), b""):
            h.update(b)
    return h.hexdigest()


def _fsync_dir(p: Path) -> None:
    try:
        fd = os.open(p, os.O_RDONLY)
    except OSError:
        return
    try:
        os.fsync(fd)
    except OSError:
        pass
    finally:
        os.close(fd)


def _mb(n: int) -> str:
    return f"{max(1, round(n / (1 << 20)))} MB"


def _copy(old: Path, tmp: Path, new: Path) -> dict:
    plan, skipped = _plan(old)
    need = sum(x[3] for x in plan)
    free = free_space(new.parent)
    if need + SPARE > free:
        raise MoveError(f"not enough free disk space ({_mb(need)} needed, {_mb(free)} free)")
    os.mkdir(tmp, 0o700)
    os.chmod(tmp, 0o700)
    sums = []
    for rel, src, kind, _, st in plan:
        dst = os.path.join(tmp, rel)
        if kind == "d":
            os.mkdir(dst, 0o700)
            os.chmod(dst, 0o700)
            continue
        try:
            sums.append((rel, dst, copy_file(src, dst), st))
        except PermissionError:
            raise MoveError(f"Jig could not read {rel}") from None
    for rel, dst, digest, st in sums:
        if sha_of(dst) != digest:
            raise MoveError(f"the copy of {rel} did not match the original")
        os.utime(dst, ns=(st.st_atime_ns, st.st_mtime_ns))  # Fetched lúc nào trên màn Secrets đọc giờ sửa của tệp
    boto3 = bool(glob.glob(glob.escape(str(old / ".venv")) + "/lib/python*/site-packages/boto3"))
    mark = {"nguon": SHOWN, "luc": _now(), "so_tep": len(sums), "so_byte": need, "bo_qua": skipped, "boto3_cu": boto3}
    fd = os.open(tmp / MARK, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(json.dumps(mark, ensure_ascii=False) + "\n")
        f.flush()
        os.fsync(f.fileno())
    _fsync_dir(tmp)
    return mark


def _make_room(new: Path) -> None:
    """NEW rỗng (chỉ .DS_Store) thì bỏ đi. NEW có tệp (phiên bị chặn Documents đã ghi vào) thì dời sang bên, không xoá gì."""
    try:
        names = os.listdir(new)
    except FileNotFoundError:
        return
    except NotADirectoryError:
        names = None
    if names is not None and all(n == ".DS_Store" for n in names):
        for n in names:
            os.unlink(new / n)
        os.rmdir(new)
        return
    os.rename(new, new.parent / f"{new.name}-truoc-chuyen-{time.strftime('%Y%m%d-%H%M%S')}")


def _clean_tmp(new: Path) -> None:
    for p in glob.glob(glob.escape(str(side(new, "tam-"))) + "*"):
        shutil.rmtree(p, ignore_errors=True)


@contextlib.contextmanager
def _lock(new: Path):
    fd = os.open(side(new, "khoa"), os.O_RDWR | os.O_CREAT, 0o600)
    try:
        end, got = time.monotonic() + LOCK_WAIT, False
        while True:
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                got = True
                break
            except BlockingIOError:
                if time.monotonic() > end:
                    break
                time.sleep(0.1)
        yield got
    finally:
        os.close(fd)


def _fail_text(reason: str, denied: bool) -> str:
    if denied:
        return (f"Jig could not move its data from {SHOWN}: {reason}. If you used that folder before, allow Jig under System Settings, "
                "Privacy & Security, Files and Folders, then quit and reopen Jig.")
    return f"Jig could not move its data from {SHOWN}: {reason}. Jig still uses that folder and tries again the next time it opens."


def _write_fail(new: Path, reason: str, denied: bool) -> None:
    try:
        new.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        p, tmp = side(new, "loi.json"), side(new, "loi.json.tam")
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(json.dumps({"luc": _now(), "ly_do": reason, "bi_chan": denied, "cau": _fail_text(reason, denied)}) + "\n")
        os.replace(tmp, p)
    except OSError:
        pass  # không ghi được tệp lỗi thì vẫn mở được app; lần sau thử lại


def _reason(e: OSError) -> str:
    if e.errno in (errno.ENOSPC, errno.EDQUOT):
        return "the disk is full"
    return (e.strerror or type(e).__name__).rstrip(".").lower()


def _done(root: Path, kind: str, error: str = "") -> Path:
    last.clear()
    last.update(root=root, kind=kind, error=error)
    return root


def run(old: Path, new: Path) -> Path:
    """Thư mục dữ liệu cho phiên này. Chuyển OLD sang NEW nếu cần (một lần, có khoá). Không bao giờ ghi vào OLD."""
    state = _new_state(new)
    if state != "open":
        return _done(new, state)
    try:
        has = _old_has_data(old)
    except MoveError as e:
        _write_fail(new, e.reason, True)
        return _done(new, "denied", e.reason)
    if not has:
        side(new, "loi.json").unlink(missing_ok=True)  # lần trước bị chặn, nay thấy OLD không có gì: hết lỗi
        return _done(new, "new")
    try:
        new.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    except OSError as e:
        return _done(old, "failed", _reason(e))
    with _lock(new) as got:
        if not got:
            return _done(old, "busy", "another Jig window is still moving the data")
        state = _new_state(new)
        if state != "open":  # tiến trình khác vừa chuyển xong trong lúc chờ khoá
            return _done(new, state)
        _clean_tmp(new)
        tmp = side(new, f"tam-{os.getpid()}-{secrets.token_hex(4)}")
        try:
            _copy(old, tmp, new)
            _make_room(new)
            os.rename(tmp, new)
            _fsync_dir(new.parent)
        except MoveError as e:
            shutil.rmtree(tmp, ignore_errors=True)
            _write_fail(new, e.reason, e.denied)
            return _done(new if e.denied else old, "denied" if e.denied else "failed", e.reason)
        except OSError as e:
            shutil.rmtree(tmp, ignore_errors=True)
            _write_fail(new, _reason(e), False)
            return _done(old, "failed", _reason(e))
        side(new, "loi.json").unlink(missing_ok=True)
        return _done(new, "moved")


def setup_line(new: Path) -> dict | None:
    """Dòng của Setup: đã chuyển (ngày), hay câu lỗi của lần chuyển gần nhất. Máy chưa từng có OLD: None, Setup không đổi."""
    m = read_json(new / MARK)
    if m:
        return {"ok": True, "cau": f"Data moved from {SHOWN} on {str(m.get('luc', ''))[:10]}. Jig no longer reads that folder."}
    f = read_json(side(new, "loi.json"))
    if f and isinstance(f.get("cau"), str):
        return {"ok": False, "cau": f["cau"]}
    return None

"""Bản xuất cấu hình (devops_xuat.py) gọi từ Setup.

AC-715: một khoá cho mọi đường xuất. Lượt nền (Secrets gọi run_export) gặp lượt đang chạy thì chỉ đặt «chạy thêm» rồi trả;
setup_export chờ đúng lượt chạy thêm xong và trả kết quả của lượt đó; tắt chia sẻ chờ lượt đang chạy rồi mới gỡ tệp.
Không có luồng mới: lượt chạy trong luồng của người gọi."""

from __future__ import annotations

import subprocess
import sys
import threading
from pathlib import Path

import du_an
import devops_xuat

from cau import activity, config, owner

CHO = 130  # giây Setup chờ: 2 lượt × 60 s của subprocess, cộng 10 s; test gán lại được
_dk = threading.Condition()
_dang = False  # một vòng xuất đang chạy
_them = False  # có người gọi trong lúc chạy: chạy thêm đúng một lượt (gộp)
_luot = 0  # số lượt đã xong
_kq: dict = {}  # lượt → "" hay "loi", chỉ giữ 4 lượt cuối


def export_view() -> dict:
    """Bản xuất cho màn DevOps của factory-agent (FR-46). Máy không có màn đó thì Setup không hiện mục này."""
    settings = devops_xuat.read_settings()
    return {"co_noi": devops_xuat.has_receiver(), "bat": settings["bat"], "du_an": settings["du_an"], "tep": str(devops_xuat.OUT)}


def _mot_luot() -> str:
    """Chỉ chạy khi người dùng đã bật. Không bật thì không tạo thư mục, không ghi tệp nào cho trang LAN."""
    if not (devops_xuat.read_settings()["bat"] and devops_xuat.has_receiver()):
        return ""
    try:
        r = subprocess.run([sys.executable, str(Path(devops_xuat.__file__).resolve())], capture_output=True, text=True, timeout=60, env=owner.child_env(PATH=config.PATH_ENV))
    except (OSError, subprocess.SubprocessError):
        return "loi"
    return "" if r.returncode == 0 else "loi"


def _vong() -> str:
    """Người gọi đã đặt _dang dưới _dk. Chạy lượt của mình, rồi chạy thêm khi có _them; trả kết quả lượt đầu (của người gọi).
    Lỗi một lượt không làm kẹt cờ: lượt sau vẫn chạy. Ra ngang (BaseException) thì finally trả cờ và đánh thức người chờ."""
    global _dang, _them, _luot
    dau, xong = None, False
    try:
        while True:
            try:
                r = _mot_luot()
            except Exception as e:  # noqa: BLE001 — mọi lỗi của một lượt thành "loi", vòng đi tiếp
                r = "loi"
                try:
                    activity.log_event("XUAT", "loi", type(e).__name__)
                except OSError:
                    pass
            dau = r if dau is None else dau
            with _dk:
                _luot += 1
                _kq[_luot] = r
                for k in [k for k in _kq if k <= _luot - 4]:
                    del _kq[k]
                _dk.notify_all()
                if not _them:
                    _dang, xong = False, True
                    return dau
                _them = False
    finally:
        if not xong:
            with _dk:
                _dang = _them = False
                _dk.notify_all()


def run_export() -> str:
    """Đường nền (Secrets sau Fetch, Add missing, Save): đang có lượt thì đặt «chạy thêm» và trả "" ngay; rảnh thì chạy và trả kết quả."""
    global _dang, _them
    with _dk:
        if _dang:
            _them = True
            return ""
        _dang = True
    return _vong()


def _xuat_cho() -> str:
    """Đường của Setup: cần kết quả thật. Bận thì xin chạy thêm và chờ đúng lượt đó (tối đa CHO giây); hết giờ hay vòng gãy là "loi"."""
    global _dang, _them
    with _dk:
        if _dang:
            _them = True
            muc = _luot + 2  # lượt đang chạy là _luot + 1, lượt chạy thêm (đọc cài đặt mới) là _luot + 2
            _dk.wait_for(lambda: _luot >= muc or not (_dang or _them), timeout=CHO)
            return _kq.get(muc, "loi")
        _dang = True
    return _vong()


def setup_export(start: bool, items: list) -> dict:
    """GHI cài đặt: bật thì xuất ngay một lần, tắt thì gỡ tệp đã xuất."""
    known = {p["ma"] for p in du_an.all_items()}
    items = [str(x) for x in items if str(x) in known]
    if start and not devops_xuat.has_receiver():
        return {"loi": "This Mac has no factory-agent DevOps page to share with."}
    if start and not items:
        return {"loi": "Tick at least one project to share."}
    devops_xuat.write_settings(start, items)
    activity.log_event("CAI-DAT", "xuat", "bat" if start else "tat", ",".join(items))
    if not start:
        with _dk:
            _dk.wait_for(lambda: not _dang, timeout=CHO)  # lượt đang chạy xong rồi mới gỡ, kẻo tệp hiện lại
        return {"ok": True, "da_xoa": devops_xuat.delete_out()}
    if _xuat_cho():
        return {"loi": "Saved, but writing the shared file failed. It will be written again after the next Fetch or Save."}
    return {"ok": True}

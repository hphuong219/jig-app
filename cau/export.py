"""Bản xuất cấu hình (devops_xuat.py) gọi từ Setup.

AC-715: một khoá cho mọi đường xuất. Lượt nền (Secrets gọi run_export) gặp lượt đang chạy thì chỉ đặt «chạy thêm» rồi trả;
setup_export chờ đúng lượt chạy thêm xong và trả kết quả của lượt đó; tắt chia sẻ chờ lượt đang chạy rồi mới gỡ tệp.
Không có luồng mới: lượt chạy trong luồng của người gọi.
AC-777: bỏ tick hay tắt thì nơi chia sẻ được đưa về đúng lựa chọn mới dù lượt xuất hỏng; không làm được thì nói tệp nào còn đó."""

from __future__ import annotations

import json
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
_kq: dict = {}  # lượt → "", "loi" hay "loi: <Project hỏng>", chỉ giữ 4 lượt cuối
HONG = "loi: "  # lượt vẫn ghi được, trừ các Project nêu sau dấu này


def export_view() -> dict:
    """Bản xuất cho màn DevOps của factory-agent (FR-46). Máy không có màn đó thì Setup không hiện mục này."""
    settings = devops_xuat.read_settings()
    return {"co_noi": devops_xuat.has_receiver(), "bat": settings["bat"], "du_an": settings["du_an"], "tep": str(devops_xuat.OUT), "sot": _sot()}


def _sot(don: bool = False) -> list[str]:
    """Tệp ở nơi chia sẻ còn giữ phần không được chia sẻ; don=True thì đưa về đúng lựa chọn hiện tại trước khi soát.
    vd: đang tắt, tệp ra còn đó → [".../devops.json"]; mọi thứ khớp lựa chọn → []"""
    try:
        return [str(f) for f in (devops_xuat.retract() if don else devops_xuat.leftovers(devops_xuat.allowed_now()))]
    except (OSError, ValueError):  # danh sách Project không đọc được: chưa soát được thì coi là còn
        return [str(devops_xuat.OUT)] if devops_xuat.OUT.is_file() else []


def _mot_luot() -> str:
    """Chỉ chạy khi người dùng đã bật. Không bật thì không tạo thư mục, không ghi tệp nào cho trang LAN.
    vd: xuất tốt → ""; tệp secret của Pay hỏng → "loi: Pay (SIT)"; hỏng cả lượt → "loi" """
    if not (devops_xuat.read_settings()["bat"] and devops_xuat.has_receiver()):
        return ""
    try:
        r = subprocess.run([sys.executable, str(Path(devops_xuat.__file__).resolve())], capture_output=True, text=True, timeout=60, env=owner.child_env(PATH=config.PATH_ENV))
    except (OSError, subprocess.SubprocessError):
        return "loi"
    if r.returncode == 0:
        return ""
    hong = next((x.removeprefix(devops_xuat.BROKEN) for x in (r.stdout or "").splitlines() if x.startswith(devops_xuat.BROKEN)), "")
    return HONG + ", ".join(json.loads(hong)) if hong else "loi"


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


def _con_do(dau: str, sot: list[str]) -> dict:
    """Câu lỗi khi còn tệp chưa đưa về được: nêu đường dẫn để người dùng tự xoá.
    vd: ("Sharing is off", ["/x/devops.json"]) → {"loi": "Sharing is off, but … still in /x/devops.json. …"}"""
    return {"loi": f"{dau}, but Jig could not clean up the shared folder. Secret names you stopped sharing may still be in {', '.join(sot)}. Try again, or delete it yourself."}


def setup_export(start: bool, items: list) -> dict:
    """GHI cài đặt: bật thì xuất ngay một lần, tắt thì gỡ tệp đã xuất. Báo theo thứ còn lại trên đĩa, không theo việc đã thử làm.
    vd: (True, ["pay"]) → {"ok": True}; (False, []) → {"ok": True, "da_xoa": True}; không gỡ được → {"loi": "Sharing is off, but …"}"""
    ds = {p["ma"]: p for p in du_an.all_items()}
    items = [str(x) for x in items if str(x) in ds]
    if start and not devops_xuat.has_receiver():
        return {"loi": "This Mac has no factory-agent DevOps page to share with."}
    if start and not items:
        return {"loi": "Tick at least one project to share."}
    cu = devops_xuat.read_settings()
    try:
        devops_xuat.write_settings(start, items)
    except OSError:
        return {"loi": "Could not save this setting, so nothing changed. Projects shared before are still shared."}
    sot = _sot(don=True)  # rút phần đã bỏ ngay, trước khi chờ lượt xuất
    try:
        activity.log_event("CAI-DAT", "xuat", "bat" if start else "tat", ",".join(items))
    except OSError:
        pass
    if not start:
        with _dk:
            _dk.wait_for(lambda: not _dang, timeout=CHO)  # lượt đang chạy xong rồi mới gỡ, kẻo tệp hiện lại
        da_xoa = devops_xuat.delete_out()
        sot = _sot()
        return _con_do("Sharing is off", sot) if sot else {"ok": True, "da_xoa": da_xoa}
    r = _xuat_cho()
    if r or sot:
        sot = _sot(don=True)
    if sot:
        return _con_do("Saved", sot)
    if not r:
        return {"ok": True}
    con = {ds[m]["sm_tag"] for m in items}  # tệp ra xếp theo tag: Project vừa bỏ mà chung tag với Project còn tick thì tên vẫn ở đó
    bo = ", ".join(ds[m]["ten"] for m in cu["du_an"] if m in ds and ds[m]["sm_tag"] not in con) if cu["bat"] else ""
    duoi = f" No longer in the shared file: {bo}." if bo else ""
    if r.startswith(HONG):
        return {"loi": f"Saved, but Jig could not read the secrets of {r.removeprefix(HONG)}, so its shared names were not updated. The rest was written.{duoi}"}
    return {"loi": f"Saved, but writing the shared file failed. It will be written again after the next Fetch or Save.{duoi}"}

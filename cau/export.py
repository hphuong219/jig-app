"""Bản xuất cấu hình (devops_xuat.py) gọi từ Setup."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import du_an
import devops_xuat

from cau import activity, config, owner


def export_view() -> dict:
    """Bản xuất cho màn DevOps của factory-agent (FR-46). Máy không có màn đó thì Setup không hiện mục này."""
    settings = devops_xuat.read_settings()
    return {"co_noi": devops_xuat.has_receiver(), "bat": settings["bat"], "du_an": settings["du_an"], "tep": str(devops_xuat.OUT)}


def run_export() -> str:
    """Chỉ chạy khi người dùng đã bật. Không bật thì không tạo thư mục, không ghi tệp nào cho trang LAN."""
    if not (devops_xuat.read_settings()["bat"] and devops_xuat.has_receiver()):
        return ""
    try:
        r = subprocess.run([sys.executable, str(Path(devops_xuat.__file__).resolve())], capture_output=True, text=True, timeout=60, env=owner.child_env(PATH=config.PATH_ENV))
    except (OSError, subprocess.SubprocessError):
        return "loi"
    return "" if r.returncode == 0 else "loi"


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
        return {"ok": True, "da_xoa": devops_xuat.delete_out()}
    if run_export():
        return {"loi": "Saved, but writing the shared file failed. It will be written again after the next Fetch or Save."}
    return {"ok": True}

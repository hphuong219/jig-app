"""Xuất DevOps ở nền sau Fetch, Save, Add missing (AC-703, FR-316). Tách khỏi sm.py để sm.py giữ ≤ 800 dòng (AC-128); sm nạp lại tên nên `sm.export_later` không đổi."""

from __future__ import annotations

from cau import activity, export, owner, runner


def _export_bg() -> None:
    """AC-703: một lượt xuất DevOps ở nền. task("") nên Cancel của yêu cầu không giết; gọi export.run_export theo tên lúc chạy (E-S18).
    Chống chạy chồng là việc của cau/export (AC-715). Lỗi chỉ ghi nhật ký cầu (Q1-2 = c), không value."""
    with runner.task(""):
        try:
            r = export.run_export()
        except Exception as e:  # noqa: BLE001 — luồng nền: mọi lỗi thành một dòng nhật ký
            r = type(e).__name__
        if r:
            try:
                activity.log_event("XUAT", "loi", "secrets", str(r)[:80])
            except OSError:
                pass


def export_later():
    """AC-703 (FR-316): Fetch, Add missing, Save trả ngay; xuất chạy nền, mang Project của lượt gọi (owner.spawn). Gọi sau khi nhả sm_lock."""
    return owner.spawn(_export_bg)

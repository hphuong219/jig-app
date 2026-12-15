"""Màn Waiting (FR-215; Midnight FR-174 đến FR-178): hai tab GitLab, Jenkins; duyệt build và MR ngay trên Waiting.
Đường 1.22 (/cho-toi, /duyet…) là khoá; tên mới có tiền tố /cho/ ở NEW. Đường mới của Midnight mang tiền tố /cho/ ngay trong ROUTES.
Trang đọc GET /cho/doc (board.py); duyệt, từ chối build qua POST /duyet/nhieu kèm hanh_dong (server kiểm mã, cau/confirm.CODE);
MR qua POST /cho/mr/duyet, /cho/mr/gop (không mã, FR-171). /cho-toi (waiting.py) giữ cho shell và bản 1.22."""

from __future__ import annotations

from pathlib import Path

from cau import pages
from man.cho.cau import approve, board, mr, waiting
from nguon.jenkins import client as jk

PAGE_DIR = Path(__file__).resolve().parent.parent / "trang"
PAGE = pages.page_file(PAGE_DIR, "cho", PAGE_DIR / "cho.css")
PREFIX = ("/cho",)


def answer_many(d: dict) -> dict:
    """Waiting Midnight gửi hanh_dong (proceed, abort), env, ly_do, xac_nhan; trang 1.22 (Jenkins) gửi muc, ma_xn như cũ."""
    if "hanh_dong" in d:
        return approve.answer_waiting(list(d["muc"]), str(d["hanh_dong"]), str(d.get("env", "")), str(d.get("ly_do", "")), d)
    return approve.approved_many(list(d["muc"]), str(d.get("ma_xn", "")))


ROUTES = {
    ("GET", "/cho"): lambda h, q: h._send(pages.tool_page(PAGE, h.shared_js()), "text/html; charset=utf-8"),
    ("GET", "/cho/doc"): lambda h, q: h._json(board.view("moi" in q, "nen" in q)),  # FR-174 đến FR-178; nen: đọc nền khi màn ẩn (AC-459)
    ("GET", "/cho/xu-ly"): lambda h, q: h._json(approve.handled(q.get("url", []))),  # FR-177: ai đã duyệt, từ chối
    ("GET", "/cho/log"): lambda h, q: h._json(approve.view_log(q.get("url", [""])[0])),  # FR-176: ngăn kéo Log
    ("POST", "/cho/mr/duyet"): lambda h, d: h._json(mr.approve(list(d["muc"]))),  # FR-178
    ("POST", "/cho/mr/gop"): lambda h, d: h._json(mr.merge(int(d["pid"]), int(d["iid"]), str(d["sha"]), str(d.get("nhanh", "")))),  # FR-178, FR-188
    ("GET", "/cho-toi"): lambda h, q: h._json(waiting.view("moi" in q)),  # FR-50
    ("GET", "/cho-duyet"): lambda h, q: h._json(jk.pending("moi" in q)),
    ("GET", "/thay-doi"): lambda h, q: h._json(approve.changes(q.get("url", [""])[0], "moi" in q)),  # FR-53
    ("POST", "/duyet/nhieu"): lambda h, d: h._json(answer_many(d)),
    ("POST", "/duyet/tu-choi"): lambda h, d: h._json(approve.rejected(str(d["url"]), str(d["id"]), str(d.get("ly_do", "")), str(d.get("ma_xn", "")))),  # Reject kèm lý do (prototype P:798)
    ("POST", "/duyet"): lambda h, d: h._json(approve.approved(str(d["url"]), str(d["id"]), str(d["hanh_dong"]), str(d.get("ma_xn", "")))),
}
SCOPE = {
    ("GET", "/cho"): "page", ("GET", "/cho/doc"): "project_get", ("GET", "/cho-toi"): "mac_get", ("GET", "/cho-duyet"): "project_get", ("GET", "/thay-doi"): "project_get",
    ("GET", "/cho/xu-ly"): "project_get", ("GET", "/cho/log"): "project_get",
    **{("POST", p): "project_post" for p in ("/duyet/nhieu", "/duyet/tu-choi", "/duyet", "/cho/mr/duyet", "/cho/mr/gop")},
}
NEW = {"/cho/" + p.lstrip("/"): p for p in ("/cho-toi", "/cho-duyet", "/thay-doi", "/duyet/nhieu", "/duyet/tu-choi", "/duyet")}

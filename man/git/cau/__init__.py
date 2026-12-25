"""Màn GitLab (FR-215; Midnight FR-186 đến FR-191): MR (lọc Open, Mine, Merged, Closed; merge có squash và xoá nhánh nguồn,
close; ngăn kéo chi tiết; duyệt MR làm trên GitLab), rc-tag. MR đọc qua nguon/gitlab. Đường 1.22 (/mr, /tags, /tag/…) là khoá, tên mới có tiền tố /git/ ở NEW;
đường chỉ có từ Midnight khai thẳng dưới /git/."""

from __future__ import annotations

import socket
from pathlib import Path

from cau import pages
from man.git.cau import mr
from nguon.gitlab import client as gl

PAGE_DIR = Path(__file__).resolve().parent.parent / "trang"
PAGE = pages.page_file(PAGE_DIR, "git", PAGE_DIR / "git.css")  # FR-169: trang Midnight (ui/ui.css, @layer man), không còn cong-cu.css của 1.22
PREFIX = ("/git",)


def _num(q: dict, k: str) -> int:
    try:
        return int((q.get(k) or ["0"])[0])
    except ValueError:
        return 0


def _sw(d: dict, k: str):
    """Công tắc của hộp Merge: true, false; thiếu là None (giữ cài đặt của MR, lời gọi 1.22); trang Midnight luôn gửi (D-04)."""
    v = d.get(k)
    return v if isinstance(v, bool) else None


def _gone(h) -> bool:
    """AC-787: trang đã đóng kết nối (rời màn, tắt cửa sổ, mất lời gọi). Nhìn thử một byte, không chờ, không lấy byte ra. vd trang còn chờ câu trả lời → False"""
    try:
        return h.connection.recv(1, socket.MSG_PEEK | socket.MSG_DONTWAIT) == b""
    except BlockingIOError:
        return False
    except OSError:
        return True


ROUTES = {
    ("GET", "/git"): lambda h, q: h._send(pages.tool_page(PAGE, h.shared_js()), "text/html; charset=utf-8"),
    ("GET", "/mr"): lambda h, q: h._json(gl.mr_list("moi" in q)),
    ("GET", "/tags"): lambda h, q: h._json(mr.suggest_tag(q.get("repo", [""])[0])),
    ("POST", "/tag/ke-hoach"): lambda h, d: h._json(mr.build_tag(str(d.get("phien_ban") or "").strip(), list(d["dong"]))),
    ("POST", "/tag/chay"): lambda h, d: h._json(mr.run_tag(str(d["ma"]), str(d["xac_nhan"]), str(d.get("ma_xn") or ""))),
    ("POST", "/mr/gop-nhieu"): lambda h, d: h._json(mr.merge_many(list(d["muc"]), str(d.get("dich", "")), str(d.get("ma_xn", "")), lambda: _gone(h))),
    ("POST", "/mr/gop"): lambda h, d: h._json(mr.merge_mr(int(d["pid"]), int(d["iid"]), str(d["sha"]), str(d.get("dich", "")), str(d.get("ma_xn", "")),
                                                          _sw(d, "squash"), _sw(d, "xoa_nhanh"), d.get("pipeline"))),
    # Midnight (FR-186 đến FR-191)
    ("GET", "/git/mr/ds"): lambda h, q: h._json(mr.mr_page((q.get("state") or ["opened"])[0], "moi" in q)),
    ("GET", "/git/mr/xem"): lambda h, q: h._json(mr.mr_detail(_num(q, "pid"), _num(q, "iid"), _num(q, "pl"))),
    ("GET", "/git/mr/pipeline"): lambda h, q: h._json(mr.pipelines((q.get("mr") or [""])[0])),
    ("GET", "/git/repos"): lambda h, q: h._json(mr.repos()),
    ("POST", "/git/mr/dong"): lambda h, d: h._json(mr.close_mr(int(d["pid"]), int(d["iid"]))),
}
SCOPE = {
    ("GET", "/git"): "page", ("GET", "/mr"): "project_get", ("GET", "/tags"): "project_get",
    **{("POST", p): "project_post" for p in ("/tag/ke-hoach", "/tag/chay", "/mr/gop-nhieu", "/mr/gop", "/git/mr/dong")},
    **{("GET", p): "project_get" for p in ("/git/mr/ds", "/git/mr/xem", "/git/mr/pipeline", "/git/repos")},
}
NEW = {"/git/" + p.lstrip("/"): p for p in ("/mr", "/tags", "/tag/ke-hoach", "/tag/chay", "/mr/gop-nhieu", "/mr/gop")}
PLANS = {"/tag/chay": lambda: mr.tag_plans}

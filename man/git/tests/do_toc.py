#!/usr/bin/env python3
"""do_toc.py — đo tốc độ màn Git (PRD tăng tốc 2026-12-10, D-110): cầu thật, gl_cmd.py và jenkins_cfm.py thật, GitLab giả (gia_gitlab.py)
chậm GL_TRE giây mỗi lời gọi (mặc định 0,15, như mạng tới GitLab thật), 30 MR mở trong nhóm.

    python3 man/git/tests/do_toc.py [merge|open|open-bo|close]      (không tham số: chạy mọi ca)

Mỗi dòng: ca, số lời gọi GitLab, giây, ngưỡng, ok/HONG. Ra mã 1 nếu một ca vượt ngưỡng hay kết quả sai.
Ngưỡng giây chỉ kiểm ở đây (.203 dùng chung, thời gian chập chờn); ngưỡng số lời gọi kiểm cả trong test receipt (mr_gop.py).
Các AC sau thêm ca (open, tags) vào CA.
"""
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gia_gitlab import SHA, bang_gl, dat_gitlab, loi_goi, mo_cau, moi_truong, mr  # noqa: E402

N_MO = 30
_hong = [0]


def dong(ca: str, goi: int, giay: float, max_goi: int, max_giay: float, dung: bool) -> None:
    ok = dung and goi <= max_goi and giay <= max_giay
    print(f"{'ok  ' if ok else 'HONG'} {ca:<12} {goi:>4} lời gọi (≤ {max_goi})  {giay:6.2f} s (≤ {max_giay})" + ("" if dung else "  kết quả sai"))
    _hong[0] += not ok


def merge(http, T, gl) -> None:
    """AC-504: merge 1 ≤ 4 lời gọi, ≤ 0,8 s."""
    dat_gitlab(T, gl)
    t = time.monotonic()
    _, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False})
    dong("merge 1", len(loi_goi(T)), time.monotonic() - t, 4, 0.8, d.get("ok") is True)


def open_(http, T, gl) -> None:
    """AC-505: bảng Open 60 MR (Refresh, moi=1) ≤ 65 lời gọi, ≤ 1,8 s (danh sách ∥ /user, rồi GraphQL ∥ discussions từng MR)."""
    dat_gitlab(T, bang_gl([mr(i) for i in range(1, 61)]))
    t = time.monotonic()
    _, d = http("/git/mr/ds?state=opened&moi=1")
    dong("open 60", len(loi_goi(T)), time.monotonic() - t, 65, 1.8, len(d.get("mr") or []) == 60 and not d.get("loi"))


def open_bo(http, T, gl) -> None:
    """AC-693: bảng Open 60 MR, 50 MR có user_notes_count 0 (không đọc discussions): ≤ 13 lời gọi (trước: 63 lời gọi, 1,50 s ở 0,15 s)."""
    dat_gitlab(T, bang_gl([mr(i, user_notes_count=2 if i % 6 == 1 else 0) for i in range(1, 61)]))
    t = time.monotonic()
    _, d = http("/git/mr/ds?state=opened&moi=1")
    dong("open-bo 60", len(loi_goi(T)), time.monotonic() - t, 13, 1.0, len(d.get("mr") or []) == 60 and not d.get("loi") and (d.get("doc_gop") or {}).get("bo_ds") == 50)


def close(http, T, gl) -> None:
    """AC-694: Close 1 MR = 1 GET chi tiết + 1 PUT (trước: 4 lời gọi nối tiếp, 0,86 s), ≤ 0,7 s."""
    dat_gitlab(T, gl)
    t = time.monotonic()
    _, d = http("/git/mr/dong", {"pid": 5, "iid": 1})
    dong("close 1", len(loi_goi(T)), time.monotonic() - t, 2, 0.7, d.get("ok") is True)


CA = {"merge": merge, "open": open_, "open-bo": open_bo, "close": close}

if __name__ == "__main__":
    chon = sys.argv[1:] or list(CA)
    if any(c not in CA for c in chon):
        sys.exit(f"ca: {', '.join(CA)}")
    T = moi_truong("do-toc")
    os.environ.setdefault("GL_TRE", "0.15")
    http, srv = mo_cau(T)
    gl = bang_gl([mr(i) for i in range(1, N_MO + 1)])
    print(f"GL_TRE={os.environ['GL_TRE']} s, {N_MO} MR mở")
    for c in chon:
        CA[c](http, T, gl)
    srv.shutdown()
    sys.exit(1 if _hong[0] else 0)

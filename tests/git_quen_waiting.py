#!/usr/bin/env python3
"""git_quen_waiting.py — AC-748 (P4): ghi MR ở màn Git (Merge một, Merge nhiều, Close; mọi kết quả GitLab) thì lần /cho/doc kế của Waiting đọc lại
nguồn GitLab của đúng Project đó, không giữ MR cũ tới hết chu kỳ GitLab (300 s). Từ chối trước khi gửi thì không đọc lại.
AC-750: Waiting chụp gl.drop_gen trước lượt đọc; Close chen giữa lượt đọc vẫn làm lượt kế đọc lại.

Hợp đồng giữa hai màn nên test đặt ở tests/ (luật FR-215: test của man/git không nạp man.cho). Cầu thật trong tiến trình (gia_gitlab.mo_cau),
gl_cmd.py thật với GitLab giả; Waiting đọc qua waiting_src.read giả (đếm lượt đọc gitlab theo Project); đồng hồ của board đứng yên
nên đệm GitLab không bao giờ tự hết hạn trong test: mọi lượt đọc lại là do lệnh ghi bỏ đệm.

    python3 tests/git_quen_waiting.py
"""
import sys
import types
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G / "man/git/tests"))
from gia_gitlab import SHA, bang_gl, dat_gitlab, kiem, mo_cau, moi_truong, mr, sai  # noqa: E402

T = moi_truong("git-quen-waiting")
http, srv = mo_cau(T)

from man.cho.cau import board, waiting  # noqa: E402
from nguon.jenkins import waiting_src  # noqa: E402

AC = "AC-748"
board.time = types.SimpleNamespace(time=lambda: 2_000_000.0, strftime=board.time.strftime, localtime=board.time.localtime)
waiting.outside_peek = lambda rest, start=True: {"ds": [], "dem": 0, "loi": [], "dang_doc": []}
MO = {"pay": [1, 2, 3, 4, 5, 6, 7], "old": [9]}  # MR đang mở mà GitLab (giả) trả cho Waiting lúc đọc
doc: list = []


def fake_read(project, which="all", new=False):
    doc.append((project, which))
    return {"du_an": project, "envs": [], "build": [], "mr": [{"pid": 5, "iid": i, "repo": "svc", "luc": "2026-11-30T01:00:00Z"} for i in MO.get(project, [])],
            "mr_da": [], "nhom": "", "loi": {}, "mot_phan": {}, "chua_dat": [], "rc": 0}


waiting_src.read = fake_read


def cho_doc():
    """(MR Waiting hiện theo (Project, iid), các lượt đọc gitlab theo Project của lần /cho/doc này)."""
    n = len(doc)
    c, v = http("/cho/doc")
    gl = sorted(p for p, w in doc[n:] if w in ("gitlab", "all"))
    return c, sorted((m.get("du_an"), m.get("iid")) for m in v.get("mr", [])), gl


def thay(iids):
    return [("old", 9)] + [("pay", i) for i in iids]


# Nền: đọc lần đầu, rồi lần hai trong chu kỳ không đọc GitLab (không có thì mọi ca sau xanh vô nghĩa)
c, ds, gl = cho_doc()
kiem(AC, "nền: /cho/doc đọc GitLab cả hai Project, thấy MR mở", c == 200 and {"old", "pay"} <= set(gl) and ds == thay(MO["pay"]), [c, ds, gl])
c, ds, gl = cho_doc()
kiem(AC, "nền: lần hai trong chu kỳ GitLab không đọc lại (đệm 300 s còn hạn)", gl == [] and ds == thay(MO["pay"]), [ds, gl])

BANG = bang_gl([mr(i) for i in range(1, 8)])


def sau_ghi(ten, path, body, xong, doc_lai=True, mat=None):
    """Gửi một lệnh ghi qua cầu Git rồi /cho/doc; doc_lai: Waiting phải đọc lại GitLab của pay (và chỉ pay)."""
    if mat is not None:
        MO["pay"] = [i for i in MO["pay"] if i != mat]
    c, d = http(path, body)
    c2, ds, gl = cho_doc()
    ok_ghi = xong(d)
    if doc_lai:
        kiem(AC, f"{ten}: /cho/doc kế đọc lại GitLab của pay, không đọc lại Project khác" + (f"; !{mat} rời Waiting" if mat else ""),
             ok_ghi and gl == ["pay"] and (mat is None or ("pay", mat) not in ds), [d, ds, gl])
    else:
        kiem(AC, f"{ten}: không gửi GitLab nên Waiting giữ đệm (không đọc lại)", ok_ghi and gl == [], [d, ds, gl])


ok = lambda d: d.get("ok") is True
dat_gitlab(T, BANG)
sau_ghi("Merge một (/git/mr/gop) thành công", "/git/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False}, ok, mat=1)
dat_gitlab(T, BANG)
sau_ghi("Merge một (/mr/gop, trang 1.22) thành công", "/mr/gop", {"pid": 5, "iid": 2, "sha": SHA, "dich": "develop"}, ok, mat=2)
dat_gitlab(T, BANG)
sau_ghi("Merge nhiều (/mr/gop-nhieu) thành công", "/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": 3, "sha": SHA, "squash": False, "xoa_nhanh": False}], "dich": "develop"},
        lambda d: [x.get("ok") for x in d.get("kq", [])] == [True], mat=3)
dat_gitlab(T, BANG)
sau_ghi("Close (/git/mr/dong) thành công", "/git/mr/dong", {"pid": 5, "iid": 4}, ok, mat=4)
dat_gitlab(T, BANG, http={"PUT projects/5/merge_requests/5/merge": [409, {"message": "SHA does not match HEAD"}]})
sau_ghi("Merge bị GitLab từ chối lúc gửi (409, rc ≠ 0)", "/git/mr/gop", {"pid": 5, "iid": 5, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False},
        lambda d: bool(d.get("loi")))
dat_gitlab(T, BANG, http={"PUT projects/5/merge_requests/6": [403, {"message": "403 Forbidden"}]})
sau_ghi("Close bị GitLab từ chối (403, rc ≠ 0)", "/git/mr/dong", {"pid": 5, "iid": 6}, lambda d: d.get("kieu") == "quyen")

# Từ chối trước khi gửi: không có ghi nào tới GitLab, đệm Waiting còn đúng
dat_gitlab(T, BANG)
sau_ghi("Merge gõ sai nhánh đích (giữ hộp)", "/git/mr/gop", {"pid": 5, "iid": 7, "sha": SHA, "dich": "main", "squash": False, "xoa_nhanh": False},
        lambda d: d.get("giu") is True, doc_lai=False)
dat_gitlab(T, bang_gl([], closed=[mr(7, state="closed")]))
sau_ghi("Close MR không còn mở", "/git/mr/dong", {"pid": 5, "iid": 7}, lambda d: d.get("loi") == "This merge request is no longer open.", doc_lai=False)

# AC-750: Close ở Git rơi vào giữa lượt đọc GitLab của Waiting (lượt đã đọc xong bản cũ, chưa ghi đệm). Thế hệ phải chụp TRƯỚC lúc đọc:
# chụp sau thì đệm mang thế hệ mới cùng bản cũ, MR đã đóng ở lại Waiting tới hết 300 s. Đồng bộ bằng chính lời gọi, không trễ thật.
AC = "AC-750"
giua: list = []  # lệnh ghi chờ chen vào lượt đọc kế của pay
chen: list = []  # kết quả lệnh ghi đã chen
doc_that = waiting_src.read


def doc_roi_dong(project, which="all", new=False):
    k = doc_that(project, which, new)  # bản đọc còn !7
    if project == "pay" and giua and which in ("gitlab", "all"):
        chen.append(http(*giua.pop()))  # Git ghi xong (drop_pages) trước khi Waiting ghi đệm
        MO["pay"] = [i for i in MO["pay"] if i != 7]
    return k


waiting_src.read = doc_roi_dong
MO["pay"] = [7, 8]
board.cache.clear()  # đệm sạch: lượt sau đọc cả hai Project
c, ds, gl = cho_doc()
kiem(AC, "nền giữa lượt: đọc lại cả hai Project, thấy !7", ("pay", 7) in ds and {"old", "pay"} <= set(gl), [ds, gl])
dat_gitlab(T, BANG)
giua.append(("/git/mr/dong", {"pid": 5, "iid": 7}))
board.cache.pop("pay", None)  # chỉ pay đọc lại ở lượt này
c, ds, gl = cho_doc()
kiem(AC, "Close ở Git chen giữa lượt đọc: lượt đó còn !7 (đọc trước khi đóng), Close trả ok", chen == [(200, {"ok": True})] and ("pay", 7) in ds, [chen, ds, gl])
c, ds, gl = cho_doc()
kiem(AC, "Close chen giữa lượt đọc: /cho/doc kế đọc lại GitLab của pay, !7 rời Waiting (không giữ tới 300 s)", gl == ["pay"] and ("pay", 7) not in ds, [ds, gl])
c, ds, gl = cho_doc()
kiem(AC, "sau lượt đọc lại: thế hệ đã khớp, không đọc lại vô hạn", gl == [], [ds, gl])
waiting_src.read = fake_read

srv.shutdown()
sys.exit(1 if sai() else 0)

#!/usr/bin/env python3
"""mr_gop.py — AC-281 (FR-188) phần cầu: Merge một và nhiều MR qua cầu thật, jenkins_cfm.py và gl_cmd.py thật, GitLab giả.
Squash và xoá nhánh nguồn được gửi (trang Midnight gửi một bộ cho cả lô, D-04; cầu vẫn nhận giá trị riêng từng mục); gõ nhánh đích; nhiều MR khác nhánh đích; không hỏi mã (Q-M2);
MR chưa merge được thì không gửi. Năm lý do khoá trên nút là luật của trang: man/git/tests/git_midnight.test.cjs.

    python3 man/git/tests/mr_gop.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import os  # noqa: E402

from gia_gitlab import SHA, bang_gl, chong_nhau, dat_gitlab, ghi, ghi_luc, kiem, loi_goi, mo_cau, moi_truong, mr, sai  # noqa: E402

T = moi_truong("mr-gop")
http, srv = mo_cau(T)
MERGE = lambda iid, **d: {"m": "PUT", "path": f"projects/5/merge_requests/{iid}/merge", "data": {"sha": [SHA], **{k: [v] for k, v in d.items()}}}

dat_gitlab(T, bang_gl([mr(1), mr(2, target_branch="main", squash=True), mr(3, draft=True, detailed_merge_status="draft_status")]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "main", "squash": True, "xoa_nhanh": False})
kiem("AC-281", "gõ sai nhánh đích: giữ hộp (giu), không gọi GitLab", d.get("giu") is True and "Type the target branch develop" in d.get("loi", "") and not ghi(T), [d, ghi(T)])
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": True, "xoa_nhanh": False})
kiem("AC-281", "Merge một MR không hỏi mã: PUT …/merge kèm sha, squash=true, should_remove_source_branch=false", d.get("ok") is True and ghi(T) == [MERGE(1, squash="true", should_remove_source_branch="false")], [d, ghi(T)])
tt = [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines()]
kiem("AC-281", "Activity: merge-mr ghi nhánh và squash, delete-branch đã chọn", tt[-1]["thao_tac"] == "merge-mr" and tt[-1]["ghi_chu"] == "f/1 -> develop squash", tt[-1])
dat_gitlab(T, bang_gl([mr(1), mr(2, target_branch="main", squash=True), mr(3, draft=True, detailed_merge_status="draft_status")]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop"})
kiem("AC-281", "không gửi công tắc (trang 1.22): đường cũ, chỉ sha, giữ cài đặt của MR", d.get("ok") is True and ghi(T) == [{"m": "PUT", "path": "projects/5/merge_requests/1/merge", "data": {"sha": [SHA]}}], [d, ghi(T)])
dat_gitlab(T, bang_gl([mr(1), mr(2, target_branch="main", squash=True), mr(3, draft=True, detailed_merge_status="draft_status")]))
c, d = http("/mr/gop", {"pid": 5, "iid": 3, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": True})
kiem("AC-281", "MR nháp: không gửi, câu nháp", "draft" in d.get("loi", "") and not ghi(T), [d, ghi(T)])

# Nhiều MR khác nhánh đích (ca biên): gõ «develop, main»; cầu gửi đúng giá trị của từng mục (hợp đồng /mr/gop-nhieu)
c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": 1, "sha": SHA}, {"pid": 5, "iid": 2, "sha": SHA}], "dich": "develop"})
kiem("AC-281", "ca biên: nhiều MR khác nhánh đích, gõ một nhánh: giữ hộp, đòi «develop, main»", d.get("giu") is True and d.get("loi") == "Type develop, main to merge." and not ghi(T), [d, ghi(T)])
c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": 1, "sha": SHA, "squash": False, "xoa_nhanh": True}, {"pid": 5, "iid": 2, "sha": SHA, "squash": True, "xoa_nhanh": True}], "dich": "develop, main"})
kiem("AC-281", "mỗi mục gửi đúng squash, xoá nhánh của mục đó", [x.get("ok") for x in d.get("kq", [])] == [True, True]
     and ghi(T) == [MERGE(1, squash="false", should_remove_source_branch="true"), MERGE(2, squash="true", should_remove_source_branch="true")], [d, ghi(T)])
dat_gitlab(T, bang_gl([mr(1), mr(3, draft=True, detailed_merge_status="draft_status"), mr(4)]))
c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": i, "sha": SHA, "squash": True, "xoa_nhanh": False} for i in (1, 3, 4)], "dich": "develop"})
kq = d.get("kq", [])
kiem("AC-281", "lần lượt theo thứ tự; dừng ở MR đầu tiên hỏng, MR sau không gửi", [bool(x.get("ok")) for x in kq] == [True, False, False] and kq[2].get("bo") is True
     and ghi(T) == [MERGE(1, squash="true", should_remove_source_branch="false")], [d, ghi(T)])
dat_gitlab(T, bang_gl([mr(1)]), http={"PUT projects/5/merge_requests/1/merge": [409, {"message": "SHA does not match HEAD"}]})
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": True})
kiem("AC-281", "GitLab 409 lúc gửi: «New commits arrived, so nothing was merged.»", d.get("loi") == "New commits arrived, so nothing was merged. Review it again.", d)
dat_gitlab(T, bang_gl([mr(1, detailed_merge_status="mergeable", user={"can_merge": False})]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": True})
kiem("AC-281", "tài khoản không có quyền merge: câu 1.22, không gửi", d.get("loi") == "GitLab does not let your account merge this merge request." and not ghi(T), [d, ghi(T)])
dat_gitlab(T, bang_gl([mr(1, detailed_merge_status="ci_still_running", head_pipeline={"status": "running"})]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": True})
kiem("AC-281", "pipeline đang chạy: GitLab chưa cho merge, câu theo detailed_merge_status, không gửi", "pipeline is still running" in d.get("loi", "") and not ghi(T), [d, ghi(T)])
# AC-504 (FR-272): Merge, Merge nhiều kiểm trước chỉ các MR đã tick (gl_cmd.py mr-mot --kiem), không đọc danh sách nhóm, không đọc lại sau merge
NHOM = "groups/g%2Fpay/merge_requests"
dat_gitlab(T, bang_gl([mr(i) for i in range(1, 31)]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False})
g = loi_goi(T)
kiem("AC-504", f"merge 1 (30 MR mở): {len(g)} lời gọi ≤ 4 (chi tiết, approvals, PUT merge); không danh sách nhóm, không discussions",
     d.get("ok") is True and len(g) <= 4 and not [x for x in g if x.get("get", "").startswith(NHOM) or "discussions" in x.get("get", "")], [d, g])
dat_gitlab(T, bang_gl([mr(i) for i in range(1, 31)]))
c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": i, "sha": SHA, "squash": False, "xoa_nhanh": False} for i in (1, 2, 3)], "dich": "develop"})
g = loi_goi(T)
kiem("AC-504", "merge nhiều 3 MR: một lượt kiểm trước (2 lời gọi mỗi MR) rồi 3 PUT, không danh sách nhóm",
     [x.get("ok") for x in d.get("kq", [])] == [True, True, True] and len(g) == 9 and not [x for x in g if x.get("get", "").startswith(NHOM)], [d, g])
dat_gitlab(T, bang_gl([mr(1), mr(2, draft=True, detailed_merge_status="draft_status"), mr(3)]))
c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": i, "sha": SHA, "squash": False, "xoa_nhanh": False} for i in (1, 2, 3)], "dich": "develop"})
kq = d.get("kq", [])
kiem("AC-504", "merge nhiều, MR thứ 2 nháp: dừng ở MR 2, MR 3 không gửi «Not sent, because an earlier merge failed.»",
     [bool(x.get("ok")) for x in kq] == [True, False, False] and "draft" in kq[1].get("loi", "") and kq[2].get("loi") == "Not sent, because an earlier merge failed."
     and ghi(T) == [MERGE(1, squash="false", should_remove_source_branch="false")], [d, ghi(T)])
dat_gitlab(T, bang_gl([], merged=[mr(1, state="merged")]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False})
kiem("AC-504", "MR đã merge giữa lúc xem và lúc bấm: «This merge request is no longer open.», không gửi", d.get("loi") == "This merge request is no longer open." and not ghi(T), [d, ghi(T)])
b500 = bang_gl([mr(1)])
b500["projects/5/merge_requests/1"] = [500, None]
dat_gitlab(T, b500)
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False})
kiem("AC-504", "đọc chi tiết 500: «Jig could not read … nothing was merged.», không gửi",
     d.get("loi") == "Jig could not read this merge request from GitLab, so nothing was merged." and not ghi(T), [d, ghi(T)])
# AC-519: Approve gửi song song, Merge nhiều vẫn lần lượt (Q1-4b): PUT …/merge sau bắt đầu khi PUT trước đã trả
for cong_tac in ({"squash": False, "xoa_nhanh": False}, {}):
    dat_gitlab(T, bang_gl([mr(i) for i in range(1, 4)]))
    os.environ["GL_TRE"] = "0.2"
    c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": i, "sha": SHA, **cong_tac} for i in (1, 2, 3)], "dich": "develop"})
    os.environ.pop("GL_TRE")
    w = ghi_luc(T)
    kiem("AC-519", f"merge nhiều 3 MR ({'gl_cmd mr-gop' if cong_tac else 'jenkins_cfm mr-gop'}): 3 PUT …/merge nối tiếp, không hai PUT chồng nhau, đúng thứ tự trang",
         [x.get("ok") for x in d.get("kq", [])] == [True, True, True] and len(w) == 3 and chong_nhau(w) == 1 and all(w[n + 1]["t0"] >= w[n]["t1"] for n in range(2))
         and [x["path"].split("/")[-2] for x in w] == ["1", "2", "3"], [d, w])
srv.shutdown()
sys.exit
(1 if sai() else 0)

#!/usr/bin/env python3
"""mr_duyet.py — AC-280 (FR-187) phần cầu: Approve và bỏ approve MR qua cầu thật (server.Handler trên loopback), jenkins_cfm.py và nguon/gitlab/gl_cmd.py
THẬT trong tiến trình con, GitLab giả trong skill jenkins giả. Không hỏi mã (Q-M2, FR-171); kiểm lại trước khi ghi; MR đổi sha giữa lúc xem và lúc gửi.

    python3 man/git/tests/mr_duyet.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gia_gitlab import SHA, bang_gl, dat_gitlab, ghi, kiem, loi_goi, mo_cau, moi_truong, mr, sai  # noqa: E402

T = moi_truong("mr-duyet")
http, srv = mo_cau(T)
DUYET = {"approved_by": [{"user": {"name": "Khoa Le Van", "username": "khoalv"}}], "approvals_required": 1, "user_has_approved": True, "user_can_approve": False}
CHUA = {"approved_by": [], "approvals_required": 1, "user_has_approved": False, "user_can_approve": True}

# Approve: không mã, đúng sha đã xem, trả hàng đọc lại (người duyệt mới)
gl = bang_gl([mr(1), mr(2)])
dat_gitlab(T, gl)
gl_sau = {**gl, "projects/5/merge_requests/1/approvals": [200, DUYET]}
c, d = http("/mr/duyet", {"muc": [{"pid": 5, "iid": 1, "sha": SHA}]})
w = ghi(T)
x = (d.get("kq") or [{}])[0]
kiem("AC-280", "Approve không hỏi mã (Q-M2): cầu nhận, POST …/approve kèm sha đã xem", c == 200 and x.get("ok") is True and w == [{"m": "POST", "path": "projects/5/merge_requests/1/approve", "data": {"sha": [SHA]}}], [c, d, w])
kiem("AC-280", "kết quả mang hàng MR đọc lại (mr-mot) để trang thay hàng tại chỗ", isinstance(x.get("mr"), dict) and x["mr"]["iid"] == 1 and x.get("pid") == 5, x)
dat_gitlab(T, gl_sau)
c, d = http("/mr/duyet", {"muc": [{"pid": 5, "iid": 1, "sha": SHA}]})
x = (d.get("kq") or [{}])[0]
kiem("AC-280", "đọc lại sau khi duyệt: tôi đã duyệt thì GitLab không gửi lần hai, câu 1.22", "already approved" in str(x.get("loi")) and not ghi(T), [d, ghi(T)])

# Ca biên: MR có commit mới giữa lúc xem và lúc gửi
dat_gitlab(T, bang_gl([mr(1, sha="b" * 40)]))
c, d = http("/mr/duyet", {"muc": [{"pid": 5, "iid": 1, "sha": SHA}]})
x = (d.get("kq") or [{}])[0]
kiem("AC-280", "ca biên: MR đổi sha giữa lúc xem và lúc gửi: không approve, câu «New commits arrived»", "New commits arrived" in str(x.get("loi")) and not ghi(T), [d, ghi(T)])

# M-G2: không duyệt được theo user_can_approve (dù là tác giả hay không)
dat_gitlab(T, bang_gl([mr(1)], approvals={1: {**CHUA, "user_can_approve": False}}))
c, d = http("/mr/duyet", {"muc": [{"pid": 5, "iid": 1, "sha": SHA}]})
x = (d.get("kq") or [{}])[0]
kiem("AC-280", "user_can_approve false: cầu từ chối, không gọi GitLab", "does not let you approve" in str(x.get("loi")) and not ghi(T), [d, ghi(T)])

# Lô: tối đa 20
c, d = http("/mr/duyet", {"muc": [{"pid": 5, "iid": i, "sha": SHA} for i in range(1, 22)]})
kiem("AC-280", "lô quá 20 MR: từ chối (L2, APPROVE_MAX)", d.get("loi") == "Tick between 1 and 20 merge requests.", d)

# Bỏ approve
dat_gitlab(T, bang_gl([mr(1)], approvals={1: DUYET}))
c, d = http("/git/mr/bo-duyet", {"pid": 5, "iid": 1})
w = ghi(T)
kiem("AC-280", "bỏ approve: đọc lại MR rồi POST …/unapprove; không hỏi mã", c == 200 and d.get("ok") is True and w == [{"m": "POST", "path": "projects/5/merge_requests/1/unapprove", "data": {}}], [c, d, w])
kiem("AC-280", "bỏ approve trả hàng đọc lại", (d.get("mr") or {}).get("iid") == 1, d)
tt = [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines()] if (T / "tt.jsonl").exists() else []
kiem("AC-280", "Activity ghi một dòng unapprove-mr (repo, MR, sha; không token)", [x["thao_tac"] for x in tt if x["thao_tac"] == "unapprove-mr"] == ["unapprove-mr"] and "khong-that" not in json.dumps(tt), tt[-2:])
dat_gitlab(T, bang_gl([mr(1)], approvals={1: CHUA}))
c, d = http("/git/mr/bo-duyet", {"pid": 5, "iid": 1})
kiem("AC-280", "bỏ approve MR tôi chưa duyệt: câu rõ, không gọi GitLab", d.get("loi") == "You have not approved this merge request." and not ghi(T), [d, ghi(T)])
dat_gitlab(T, bang_gl([], merged=[mr(1, state="merged")]))
c, d = http("/git/mr/bo-duyet", {"pid": 5, "iid": 1})
kiem("AC-280", "MR không còn mở: «This merge request is no longer open.»", d.get("loi") == "This merge request is no longer open." and not ghi(T), [d, ghi(T)])
g = bang_gl([mr(1)], approvals={1: DUYET})
g["projects/5/merge_requests/1"][1] = {**g["projects/5/merge_requests/1"][1], "references": {"full": "g/khac/svc!1"}}
dat_gitlab(T, g)
c, d = http("/git/mr/bo-duyet", {"pid": 5, "iid": 1})
kiem("AC-280", "MR ngoài nhóm GitLab của Project: «not in this project», không gọi GitLab", d.get("loi") == "This merge request is not in this project." and not ghi(T), [d, ghi(T)])
dat_gitlab(T, bang_gl([mr(1)], approvals={1: DUYET}), http={"POST projects/5/merge_requests/1/unapprove": [403, {"message": "403 Forbidden"}]})
c, d = http("/git/mr/bo-duyet", {"pid": 5, "iid": 1})
kiem("AC-280", "GitLab từ chối bỏ approve (403): câu quyền của 1.22 kèm «Nothing was changed.»", "GitLab refused: your account does not have permission" in str(d.get("loi")) and str(d.get("loi")).endswith("Nothing was changed."), d)
c, d = http("/git/mr/bo-duyet", {"pid": 5, "iid": 1}, du_an=None)
kiem("AC-280", "đường ghi không header Project: cầu từ chối (FR-133)", c >= 400 or d.get("loi"), [c, d])
# AC-504 (FR-272): kiểm trước và đọc lại chỉ các MR đã tick (gl_cmd.py mr-mot nhiều cặp), không đọc cả nhóm; câu lỗi như cũ
B30 = bang_gl([mr(i) for i in range(1, 31)])
NHOM = "groups/g%2Fpay/merge_requests"
for n, tran in ((1, 7), (20, 125)):
    dat_gitlab(T, B30)
    c, d = http("/mr/duyet", {"muc": [{"pid": 5, "iid": i, "sha": SHA} for i in range(1, n + 1)]})
    g = [x.get("get", "") for x in loi_goi(T)]
    kq = d.get("kq") or []
    kiem("AC-504", f"approve {n} (30 MR mở): {len(g)} lời gọi ≤ {tran}; không đọc danh sách nhóm; discussions chỉ ở lượt đọc lại (mỗi MR một)",
         len(kq) == n and all(x.get("ok") and isinstance(x.get("mr"), dict) for x in kq) and len(loi_goi(T)) <= tran and not [x for x in g if x.startswith(NHOM)]
         and len([x for x in g if "discussions" in x]) == n and len(ghi(T)) == n, [d, g[:8]])
kiem("AC-504", "tên mỗi mục và hàng đọc lại như cũ (repo !iid, pipeline theo D-06, hàng đúng MR)", kq[0].get("ten") == "svc !1" and kq[0]["mr"].get("pipeline") == "success" and kq[19]["mr"].get("iid") == 20, kq[:1])
dat_gitlab(T, {**bang_gl([mr(1)], approvals={1: {**CHUA, "user_has_approved": True}})})
c, d = http("/mr/duyet", {"muc": [{"pid": 5, "iid": 1, "sha": SHA}]})
kiem("AC-504", "kiểm trước không đọc discussions (MR đã duyệt: không ghi, không đọc lại)",
     "already approved" in str((d.get("kq") or [{}])[0].get("loi")) and not [x for x in loi_goi(T) if "discussions" in x.get("get", "")] and not ghi(T), [d, loi_goi(T)])
HET = "This merge request is no longer open."
DOC = "Jig could not read this merge request from GitLab, so nothing was approved."
b404 = bang_gl([mr(1)])
b404.pop("projects/5/merge_requests/1")
b500 = bang_gl([mr(1)])
b500["projects/5/merge_requests/1"] = [500, None]
bap = bang_gl([mr(1)])
bap["projects/5/merge_requests/1/approvals"] = [500, None]
for ten, bang, cau in (("MR đã merge giữa lúc xem và lúc bấm (state=merged)", bang_gl([mr(1, state="merged")]), HET),
                       ("MR 404", b404, HET), ("MR ngoài nhóm của Project (references.full)", bang_gl([mr(1, references={"full": "g/khac/svc!1"})]), HET),
                       ("đọc chi tiết 500", b500, DOC), ("đọc approvals 500", bap, DOC)):
    dat_gitlab(T, bang)
    c, d = http("/mr/duyet", {"muc": [{"pid": 5, "iid": 1, "sha": SHA}]})
    x = (d.get("kq") or [{}])[0]
    kiem("AC-504", f"{ten}: «{cau}», 0 lời gọi ghi", x.get("loi") == cau and not ghi(T), [d, ghi(T)])
dat_gitlab(T, {k: [401, None] for k in bang_gl([mr(1)])})
c, d = http("/mr/duyet", {"muc": [{"pid": 5, "iid": 1, "sha": SHA}]})
kiem("AC-504", "token hỏng (GitLab trả 401 mọi đường): cả lượt đọc lỗi, câu có «Nothing was approved.», 0 lời gọi ghi",
     str(d.get("loi")).endswith("Nothing was approved.") and "kq" not in d and not ghi(T), [d, ghi(T)])
lo = bang_gl([mr(1), mr(2), mr(3)])
lo["projects/5/merge_requests/2"] = [500, None]
dat_gitlab(T, lo)
c, d = http("/mr/duyet", {"muc": [{"pid": 5, "iid": i, "sha": SHA} for i in (3, 2, 1)]})
kq = d.get("kq") or []
kiem("AC-504", "lô 3 MR, MR 2 đọc lỗi: MR 3 và MR 1 vẫn approve, kết quả theo thứ tự tick, MR lỗi tên «!2»",
     [(x.get("iid"), bool(x.get("ok"))) for x in kq] == [(3, True), (2, False), (1, True)] and kq[1].get("loi") == DOC and kq[1].get("ten") == "!2"
     and [w["path"] for w in ghi(T)] == ["projects/5/merge_requests/3/approve", "projects/5/merge_requests/1/approve"], [d, ghi(T)])
srv.shutdown()
print("gọi GitLab giả:", len(loi_goi(T)))
sys.exit(1 if sai() else 0)

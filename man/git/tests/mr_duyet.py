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
srv.shutdown()
print("gọi GitLab giả:", len(loi_goi(T)))
sys.exit(1 if sai() else 0)

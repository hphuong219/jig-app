#!/usr/bin/env python3
"""mr_dong.py — AC-282 (FR-189) phần cầu: Close MR qua cầu thật, gl_cmd.py thật, GitLab giả. state_event=close; Activity một dòng;
GitLab trả 403 thì câu quyền của 1.22; MR không còn mở hay ngoài Project thì không gửi; không hỏi mã (Q-M2). Hộp danger là của trang (git_midnight.test.cjs).

    python3 man/git/tests/mr_dong.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gia_gitlab import bang_gl, dat_gitlab, ghi, kiem, loi_goi, mo_cau, moi_truong, mr, sai  # noqa: E402

T = moi_truong("mr-dong")
http, srv = mo_cau(T)

dat_gitlab(T, bang_gl([mr(1)]))
c, d = http("/git/mr/dong", {"pid": 5, "iid": 1})
kiem("AC-282", "Close: đọc lại MR rồi PUT …/merge_requests/1 state_event=close; không hỏi mã", c == 200 and d == {"ok": True}
     and ghi(T) == [{"m": "PUT", "path": "projects/5/merge_requests/1", "data": {"state_event": ["close"]}}], [c, d, ghi(T)])
goi = [c.get("get") or (c["m"] + " " + c["path"]) for c in loi_goi(T)]
kiem("AC-694", "Close chỉ đọc chi tiết MR: đúng 1 GET (…/merge_requests/1) rồi 1 PUT; không /approvals, không /discussions",
     goi == ["projects/5/merge_requests/1", "PUT projects/5/merge_requests/1"], goi)
tt = [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines()]
kiem("AC-282", "Activity ghi một dòng close-mr: repo, MR, sha, nhánh nguồn; không token", [x["thao_tac"] for x in tt] == ["close-mr"] and tt[0]["ket_qua"] == "ok" and tt[0]["repo"] == "svc"
     and tt[0]["ghi_chu"] == "f/1" and "khong-that" not in json.dumps(tt), tt)
nk = (T / "nk.log").read_text()
kiem("AC-282", "nhật ký sự kiện có DONG-MR", "DONG-MR svc !1" in nk, nk[-300:])
dat_gitlab(T, bang_gl([mr(1)]), http={"PUT projects/5/merge_requests/1": [403, {"message": "403 Forbidden"}]})
c, d = http("/git/mr/dong", {"pid": 5, "iid": 1})
kiem("AC-282", "ca biên: GitLab trả 403: câu quyền 1.22 (ai cấp quyền) và «Nothing was closed.»",
     d.get("loi") == "GitLab refused: your account does not have permission for this. Ask a Maintainer of the project to give you the right role. Nothing was closed." and d.get("kieu") == "quyen", d)
tt = [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines()]
kiem("AC-282", "Activity ghi cả lần bị từ chối (ket_qua tu_choi, AC-371)", tt[-1]["thao_tac"] == "close-mr" and tt[-1]["ket_qua"] == "tu_choi", tt[-1])
kiem("AC-397", "close-mr bị 403: Activity ghi ket_qua tu_choi, không phải loi (AC-371)", tt[-1]["ket_qua"] == "tu_choi" and tt[-1]["ket_qua"] != "loi", tt[-1])
dat_gitlab(T, bang_gl([], closed=[mr(1, state="closed")]))
c, d = http("/git/mr/dong", {"pid": 5, "iid": 1})
kiem("AC-282", "MR đã đóng: «no longer open», không gọi GitLab ghi", d.get("loi") == "This merge request is no longer open." and not ghi(T), [d, ghi(T)])
dat_gitlab(T, {**bang_gl([mr(1)]), "projects/5/merge_requests/1": [500, None]})
c, d = http("/git/mr/dong", {"pid": 5, "iid": 1})
kiem("AC-694", "đọc chi tiết trả 500: câu kết thúc bằng «Nothing was closed.», không PUT", str(d.get("loi", "")).endswith("Nothing was closed.") and ghi(T) == [], [d, ghi(T)])
dat_gitlab(T, {})
c, d = http("/git/mr/dong", {"pid": 5, "iid": 1})
kiem("AC-282", "đọc lại lỗi (404): ngoài Project hay không còn, không gửi", d.get("loi") == "This merge request is not in this project." and not ghi(T), [d, ghi(T)])
srv.shutdown()
sys.exit(1 if sai() else 0)

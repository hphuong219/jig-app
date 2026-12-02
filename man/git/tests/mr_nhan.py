#!/usr/bin/env python3
"""mr_nhan.py — D-06 (FR-186, AC-279) và D-19 (FR-191, AC-284) phần cầu, qua cầu thật, gl_cmd.py thật, GitLab giả:
- nhãn pipeline: /git/mr/ds, /git/mr/xem, hàng đọc lại sau bỏ approve chỉ trả tập của prototype (success, failed, running, pending, rỗng = none);
  trạng thái GitLab ngoài tập ánh xạ về nhãn gần nhất (bảng man/git/cau/mr.py PIPE_LABEL), cả khi đọc từ đệm;
  /mr của 1.22 (Waiting) giữ nguyên chuỗi của GitLab.
- /git/repos trả nhóm repo của Project (repo → nhóm) cho nút chọn theo nhóm của Tags.

    python3 man/git/tests/mr_nhan.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gia_gitlab import bang_gl, dat_gitlab, kiem, mo_cau, moi_truong, mr, sai  # noqa: E402

T = moi_truong("mr-nhan")
http, srv = mo_cau(T)
from man.git.cau import mr as M  # noqa: E402  (sau mo_cau: G đã ở sys.path)

GITLAB = ["success", "failed", "running", "pending", "created", "waiting_for_resource", "preparing", "scheduled", "manual", "canceled", "skipped", "la_lam"]
MONG = ["success", "failed", "running", "pending", "pending", "pending", "pending", "pending", "pending", "failed", "", ""]
kiem("D-06", "bảng ánh xạ: mọi trạng thái pipeline của GitLab về tập của prototype", [M.pipe_label(x) for x in GITLAB] == MONG, [M.pipe_label(x) for x in GITLAB])
kiem("D-06", "không có pipeline (None, rỗng): none", M.pipe_label(None) == "" and M.pipe_label("") == "")

ds = [mr(i + 1, head_pipeline={"status": s}, updated_at=f"2026-11-30T10:{59 - i:02d}:00Z") for i, s in enumerate(GITLAB)]
dat_gitlab(T, bang_gl(ds))
c, d = http("/git/mr/ds?state=opened&moi=1")
got = [m.get("pipeline") for m in sorted(d.get("mr", []), key=lambda m: m["iid"])]
kiem("D-06", "/git/mr/ds: pipeline của từng MR theo tập của prototype", c == 200 and got == MONG, [c, got, d.get("loi")])
c, d = http("/git/mr/ds?state=opened")
got = [m.get("pipeline") for m in sorted(d.get("mr", []), key=lambda m: m["iid"])]
kiem("D-06", "đọc lại từ đệm (không moi): vẫn đúng tập", got == MONG, got)
c, d = http("/mr?moi=1")
kiem("D-06", "/mr của 1.22 (Waiting) giữ nguyên chuỗi của GitLab", sorted(m.get("pipeline") for m in d.get("mr", [])) == sorted(GITLAB), [m.get("pipeline") for m in d.get("mr", [])])

dat_gitlab(T, bang_gl([mr(10, head_pipeline={"status": "canceled", "id": 0})]))
c, d = http("/git/mr/xem?pid=5&iid=10")
kiem("D-06", "/git/mr/xem: hàng của ngăn kéo có pipeline theo tập (canceled → failed)", (d.get("mr") or {}).get("pipeline") == "failed", d)

ap = {11: {"approved_by": [{"user": {"username": "khoalv", "name": "Khoa Le Van"}}], "approvals_required": 1, "user_has_approved": True, "user_can_approve": False}}
dat_gitlab(T, bang_gl([mr(11, head_pipeline={"status": "manual"})], approvals=ap))
c, d = http("/git/mr/bo-duyet", {"pid": 5, "iid": 11})
kiem("D-06", "bỏ approve: hàng đọc lại trả trang có pipeline theo tập (manual → pending)", d.get("ok") is True and (d.get("mr") or {}).get("pipeline") == "pending", d)

c, d = http("/git/repos")
kiem("D-19", "/git/repos: repo theo thứ tự chữ kèm nhóm repo của Project", c == 200 and d == {"repo": ["svc", "web"], "nhom": {"svc": "svc", "web": "web"}}, [c, d])
srv.shutdown()
sys.exit(1 if sai() else 0)

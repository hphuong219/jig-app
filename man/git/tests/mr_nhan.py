#!/usr/bin/env python3
"""mr_nhan.py — D-06 (FR-186, AC-279) và D-19 (FR-191, AC-284) phần cầu, qua cầu thật, gl_cmd.py thật, GitLab giả:
- nhãn pipeline: /git/mr/ds, /git/mr/xem chỉ trả tập của prototype (success, failed, running, pending, rỗng = none);
  trạng thái GitLab ngoài tập ánh xạ về nhãn gần nhất (bảng man/git/cau/mr.py PIPE_LABEL), cả khi đọc từ đệm;
  /mr của 1.22 (Waiting) giữ nguyên chuỗi của GitLab.
- /git/repos trả nhóm repo của Project (repo → nhóm) cho nút chọn theo nhóm của Tags.
- AC-347 (FR-225): ngăn kéo đọc song song (gl_cmd mr-xem, GitLab giả chậm GL_TRE), approvals một lần; /git/mr/xem đệm 60 giây (mở lại không gọi GitLab, ≤ 0,3 s);
  đóng, Refresh của bảng xoá đệm ngăn kéo; lỗi không đệm; MR ngoài Project vẫn bị từ chối.
- AC-695 (FR-314): /git/mr/xem có pl= đúng head pipeline thì một vòng (< 2 × GL_TRE).
- AC-716 (FR-318): drop_pages() lúc lượt /git/mr/xem đang chạy (khoá lạnh) thì lượt đó không ghi lại bản cũ vào đệm.

    python3 man/git/tests/mr_nhan.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import os  # noqa: E402
import time  # noqa: E402

from gia_gitlab import G, bang_gl, chay_gl, dat_gitlab, kiem, loi_goi, mo_cau, moi_truong, mr, sai  # noqa: E402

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

dat_gitlab(T, bang_gl([mr(11, head_pipeline={"status": "manual"})]))
c, d = http("/git/mr/xem?pid=5&iid=11")
kiem("D-06", "/git/mr/xem: pipeline manual → pending", (d.get("mr") or {}).get("pipeline") == "pending", d)

c, d = http("/git/repos")
kiem("D-19", "/git/repos: repo theo thứ tự chữ kèm nhóm repo của Project", c == 200 and d == {"repo": ["svc", "web"], "nhom": {"svc": "svc", "web": "web"}}, [c, d])

# AC-347 (FR-225): ngăn kéo MR
P = "projects/5/merge_requests/20"
ap20 = {20: {"approved_by": [{"user": {"username": "khoalv", "name": "Khoa Le Van"}}], "approvals_required": 1, "user_has_approved": True, "user_can_approve": False}}
G20 = bang_gl([mr(20, head_pipeline={"status": "running", "id": 77, "web_url": "https://gitlab.gia.invalid/g/pay/svc/-/pipelines/77"}, description="mô tả")], approvals=ap20)
G20[P + "/diffs?per_page=100"] = [200, [{"new_path": "a.py", "diff": "+x\n+y\n-z\n"}]]
G20["projects/5/pipelines/77/jobs?per_page=100"] = [200, [{"id": 1, "stage": "build", "status": "success"}, {"id": 2, "stage": "test", "status": "running"}]]
TRE = 0.4
os.environ["GL_TRE"] = str(TRE)
t0 = time.time()
rc, out, err, calls = chay_gl(T, "mr-xem", "5", "20", gl=G20)
dt = time.time() - t0
os.environ.pop("GL_TRE")
try:
    v = json.loads(out)
except ValueError:
    v = {}
gets = [c["get"] for c in calls if "get" in c]
kiem("AC-347", "gl_cmd mr-xem: approvals đọc đúng một lần (trước là hai: hàng và người duyệt)", gets.count(P + "/approvals") == 1, gets)
kiem("AC-347", "gl_cmd mr-xem: 5 lời gọi chậm 0,4 s chạy song song thành 2 lượt (< 1,6 s; lần lượt ≥ 2 s)", rc == 0 and len(gets) == 5 and dt < 4 * TRE, [rc, round(dt, 2), gets, err[-300:]])
kiem("AC-347", "gl_cmd mr-xem: đủ phần (người duyệt, tệp +2/−1, chặng thật, hàng có thread)", v.get("nguoi_duyet") == [{"ten": "Khoa Le Van", "user": "khoalv"}]
     and v.get("tep") == [{"duong": "a.py", "them": 2, "bot": 1}] and [c["ten"] for c in v.get("chang", [])] == ["build", "test"] and v.get("mo_ta") == "mô tả"
     and (v.get("mr") or {}).get("da_duyet") is True and (v.get("mr") or {}).get("thread") == 0 and v.get("loi_phan") == {}, v)
bad = {**G20, P + "/approvals": [500, None]}
rc, out, err, calls = chay_gl(T, "mr-xem", "5", "20", gl=bad)
v = json.loads(out or "{}")
kiem("AC-347", "approvals lỗi: người duyệt báo lỗi riêng, hàng không cho duyệt, phần khác vẫn có", rc == 0 and "nguoi_duyet" in v.get("loi_phan", {})
     and (v.get("mr") or {}).get("loi") == 500 and v.get("tep") and v.get("chang"), v)
other = {**G20, P: [200, mr(20, references={"full": "g/khac/svc!20"})]}
rc, out, err, calls = chay_gl(T, "mr-xem", "5", "20", gl=other)
kiem("AC-347", "MR ngoài Project: vẫn bị từ chối, không in phần đã đọc song song", rc != 0 and "mô tả" not in out and "a.py" not in out, [rc, out[:200], err[-200:]])

dat_gitlab(T, G20)
c, d1 = http("/git/mr/xem?pid=5&iid=20")
n1 = len(loi_goi(T))
t0 = time.time()
c, d2 = http("/git/mr/xem?pid=5&iid=20")
dt = time.time() - t0
kiem("AC-347", "mở lại cùng MR trong 60 s: từ đệm, không gọi GitLab, ≤ 0,3 s", n1 == 5 and len(loi_goi(T)) == n1 and dt <= 0.3 and d2 == d1, [n1, len(loi_goi(T)), round(dt, 3)])
kiem("AC-347", "đọc từ đệm hai lần vẫn đúng (câu lỗi phần, nhãn pipeline không bị đổi chồng)", (d2.get("mr") or {}).get("pipeline") == "running" and d2.get("loi_phan") == {}, d2)
c, d = http("/git/mr/dong", {"pid": 5, "iid": 20})
c, d4 = http("/git/mr/xem?pid=5&iid=20")
kiem("AC-347", "đóng MR xong mở lại: đọc lại GitLab", d.get("ok") is True and len([x for x in loi_goi(T) if x.get("get", "").endswith("/approvals")]) >= 2 and d4.get("nguoi_duyet"), [d, d4])
n = len(loi_goi(T))
http("/git/mr/ds?state=opened&moi=1")
c, d5 = http("/git/mr/xem?pid=5&iid=20")
kiem("AC-347", "Refresh của bảng (moi=1) xoá đệm ngăn kéo", any(x.get("get") == P + "/diffs?per_page=100" for x in loi_goi(T)[n:]), loi_goi(T)[n:])
dat_gitlab(T, {**G20, P: [500, None]})
http("/git/mr/ds?state=opened&moi=1")
c, e1 = http("/git/mr/xem?pid=5&iid=20")
dat_gitlab(T, G20)
c, e2 = http("/git/mr/xem?pid=5&iid=20")
kiem("AC-347", "lỗi không đệm: lần mở sau đọc lại và hết lỗi", e1.get("loi") and not e2.get("loi") and e2.get("tep"), [e1, e2])

# AC-695 (FR-314): hàng có pipeline_id thì /git/mr/xem mang pl= và ngăn kéo đọc một vòng qua cầu
P21 = "projects/5/merge_requests/21"
G21 = bang_gl([mr(21, head_pipeline={"status": "success", "id": 88, "web_url": "https://gitlab.gia.invalid/g/pay/svc/-/pipelines/88"})])
G21[P21 + "/diffs?per_page=100"] = [200, []]
G21["projects/5/pipelines/88/jobs?per_page=100"] = [200, [{"id": 1, "stage": "build", "status": "success"}]]
TRE2 = 0.6
dat_gitlab(T, G21)
os.environ["GL_TRE"] = str(TRE2)
t0 = time.time()
c, d = http("/git/mr/xem?pid=5&iid=21&pl=88")
dt = time.time() - t0
os.environ.pop("GL_TRE")
kiem("AC-695", f"cầu /git/mr/xem có pl đúng: một vòng {dt:.2f} s < 2 × {TRE2} s, 5 lời gọi, có chặng",
     c == 200 and dt < 2 * TRE2 and len(loi_goi(T)) == 5 and [x["ten"] for x in d.get("chang", [])] == ["build"] and d.get("loi_phan") == {}, [c, round(dt, 2), loi_goi(T), d])

# AC-716 (FR-318): lượt mr-xem đang chạy (khoá lạnh, chưa có mục đệm) bắt đầu trước drop_pages() thì về sau không ghi lại bản cũ
import threading  # noqa: E402

from nguon.gitlab import client as gl  # noqa: E402

P22 = "projects/5/merge_requests/22"
G22 = bang_gl([mr(22, title="tiêu đề cũ")])
G22[P22 + "/diffs?per_page=100"] = [200, []]
dat_gitlab(T, G22)
os.environ["GL_TRE"] = "0.3"
cu = {}
a = threading.Thread(target=lambda: cu.update(zip(("c", "d"), http("/git/mr/xem?pid=5&iid=22"))))
a.start()
time.sleep(0.1)
gl.drop_pages()  # luồng test không nêu Project: Project đang dùng (pay), cùng tiền tố khoá với request mang X-Jig-Project: pay
dat_gitlab(T, bang_gl([mr(22, title="tiêu đề mới")]) | {P22 + "/diffs?per_page=100": [200, []]})
a.join(30)
os.environ.pop("GL_TRE")
n = len(loi_goi(T))
c, d = http("/git/mr/xem?pid=5&iid=22")
kiem("AC-716", "lượt đang chạy lúc drop_pages vẫn trả bản cũ cho người chờ nó", (cu.get("d", {}).get("mr") or {}).get("tieu_de") == "tiêu đề cũ", cu)
kiem("AC-716", "mở ngăn kéo sau lượt đó: gọi GitLab lại và có tiêu đề mới (lượt cũ không ghi đệm)", len(loi_goi(T)) > n and (d.get("mr") or {}).get("tieu_de") == "tiêu đề mới",
     [n, len(loi_goi(T)), (d.get("mr") or {}).get("tieu_de"), d.get("loi")])
kiem("AC-716", "client.py không còn tự đụng runner.memory (đi qua runner.delete_buffer)", "runner.memory" not in (G / "nguon/gitlab/client.py").read_text(encoding="utf-8"))
srv.shutdown()
sys.exit(1 if sai() else 0)

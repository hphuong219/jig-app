#!/usr/bin/env python3
"""gl_lenh.py — test hợp đồng của nguon/gitlab/gl_cmd.py (FR-186 đến FR-190): gl_cmd.py THẬT chạy trong tiến trình con với skill jenkins giả
(GitLab giả trong tiến trình, ghi lại mọi đường đã hỏi và mọi lời gọi ghi). Không mạng, không token thật.

    python3 man/git/tests/gl_lenh.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gia_gitlab import G, chay_gl, kiem, moi_truong, sai  # noqa: E402

T = moi_truong("gl-lenh")
LIST = "groups/g%2Fpay/merge_requests?state={s}&scope=all&order_by=updated_at&sort=desc&per_page={n}"
MR = lambda iid, **k: {"project_id": 5, "iid": iid, "title": f"MR {iid}", "web_url": f"https://gitlab.gia.invalid/g/pay/svc/-/merge_requests/{iid}", "sha": "a" * 40,
                       "source_branch": f"f/{iid}", "target_branch": "develop", "author": {"name": "Cong Nguyen", "username": "congnt"}, "updated_at": f"2026-11-30T10:{iid:02d}:00Z",
                       "draft": False, "has_conflicts": False, "state": "opened", "references": {"full": f"g/pay/svc!{iid}"}, "squash": iid % 2 == 0, "force_remove_source_branch": True, **k}
P = "projects/5/merge_requests/"
NOTE = ("<!-- jig-check:new-env-variables -->\n**jig check** · env variables …\n(checked: SIT, UAT, PREPROD; commit abc)\n\n| Service | Variable | Missing in | Default in code |\n|---|---|---|---|\n"
        "| svc | `PAY_SECRET` | UAT, PREPROD | no |\n| svc | `PAY_URL` | UAT | yes |\n\nAdd the variable …")
GL = {
    LIST.format(s="opened", n=100): [200, [MR(1), MR(2, draft=True), MR(3, has_conflicts=True)]],
    LIST.format(s="merged", n=20): [200, [MR(9, state="merged")]],
    LIST.format(s="closed", n=20): [200, []],
    "user": [200, {"username": "khoalv", "name": "Khoa Le Van"}],
    P + "1": [200, {**MR(1), "head_pipeline": {"id": 77, "status": "success", "web_url": "https://gitlab.gia.invalid/g/pay/svc/-/pipelines/77"}, "detailed_merge_status": "mergeable", "user": {"can_merge": True},
                    "description": "Adds it."}],
    P + "1/approvals": [200, {"approved_by": [{"user": {"name": "Thu Tran", "username": "thutt"}}], "approvals_required": 2, "user_has_approved": False, "user_can_approve": True}],
    P + "1/discussions?per_page=100": [200, [{"notes": [{"body": NOTE, "resolvable": False}]}, {"notes": [{"body": "fix", "resolvable": True, "resolved": False}, {"body": "ok", "resolvable": True, "resolved": True}]},
                                              {"notes": [{"body": "done", "resolvable": True, "resolved": True}]}]],
    P + "2": [200, {**MR(2, draft=True), "head_pipeline": {"status": "running"}, "detailed_merge_status": "draft_status", "user": {"can_merge": True}}],
    P + "2/approvals": [200, {"approved_by": [], "approvals_required": 1, "user_has_approved": False, "user_can_approve": True}],
    P + "2/discussions?per_page=100": [200, []],
    P + "3": [403, None],
    P + "9": [200, {**MR(9, state="merged"), "head_pipeline": {"status": "success"}, "detailed_merge_status": "not_open"}],
    P + "9/approvals": [200, {"approved_by": [{"user": {"name": "Thu Tran", "username": "thutt"}}], "approvals_required": 1}],
}

# ── mr-ds ──
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=GL)
k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
rows = {m["iid"]: m for m in k.get("mr", [])}
r1 = rows.get(1, {})
kiem("AC-279", "mr-ds opened: đọc nhóm GitLab của Project, MR mới cập nhật trước, người dùng (Mine) từ /user", rc == 0 and [m["iid"] for m in k["mr"]] == [3, 2, 1]
     and k.get("toi") == {"user": "khoalv", "ten": "Khoa Le Van"} and k.get("nhom") == "g/pay" and k.get("nhom_url") == "https://gitlab.gia.invalid/groups/g/pay/-/merge_requests", [rc, err, k])
kiem("AC-279", "hàng: tác giả có username, người duyệt tên và username, cần, trạng thái merge, quyền, squash và xoá nhánh của MR",
     r1.get("tac_gia_user") == "congnt" and r1.get("nguoi_duyet") == ["Thu Tran"] and r1.get("nguoi_duyet_user") == ["thutt"] and r1.get("can") == 2 and r1.get("gop") == "mergeable"
     and r1.get("quyen_gop") is True and r1.get("squash") is False and r1.get("xoa_nhanh") is True and r1.get("trang_thai") == "opened" and r1.get("duoc") is True, r1)
kiem("AC-279", "thread chưa xong đếm theo discussion (1), note jig check (MARK) tách biến và env thiếu", r1.get("thread") == 1 and r1.get("env") == {"bien": ["PAY_SECRET", "PAY_URL"], "thieu": ["PREPROD", "UAT"], "xong": False}, r1)
kiem("AC-279", "đọc chi tiết hỏng (403): hàng vẫn có, không duyệt, không merge; lỗi theo repo", rows.get(3, {}).get("duoc") is False and rows.get(3, {}).get("quyen_gop") is False and k["loi_repo"] == {"svc": 403}, k.get("loi_repo"))
kiem("AC-279", "chỉ đọc: không có lời gọi ghi nào", not [c for c in calls if "m" in c], calls)
rc, out, err, calls = chay_gl(T, "mr-ds", "merged", gl=GL)
k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-279", "Merged đọc được: state=merged, 20 MR mới nhất trong 30 ngày (updated_after), không đọc discussions", rc == 0 and [m["iid"] for m in k["mr"]] == [9] and k["mr"][0]["trang_thai"] == "merged"
     and not [c for c in calls if "discussions" in c.get("get", "")], [rc, err, calls])
big = {**GL, LIST.format(s="opened", n=100): [200, [MR(1)] * 100]}
rc, out, err, _ = chay_gl(T, "mr-ds", "opened", gl=big)
k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-279", "ca biên: nhóm nhiều hơn 100 MR, nguồn bị cắt ghi ở day (trang ghi «Showing only the latest 100»)", k.get("day") == ["g/pay"], [rc, err, k.get("day")])
rc, out, err, _ = chay_gl(T, "mr-ds", "opened", gl={})
kiem("AC-279", "nhóm đọc lỗi (404): loi_repo theo nhóm, danh sách rỗng, không bịa", rc == 0 and json.loads(out.strip().splitlines()[-1])["loi_repo"] == {"g/pay": 404}, [rc, out[-300:], err[-300:]])
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl={"projects/g%2Fold%2Fapi/merge_requests?state=opened&scope=all&order_by=updated_at&sort=desc&per_page=100": [200, []]}, du_an="old")
k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-279", "Project cũ chưa có nhóm: đọc từng repo có link, repo không link ghi khong_link", k.get("khong_link") == ["ui"] and k.get("nhom") == "" and k.get("nhom_url") == "", [rc, err, k])

# ── mr-mot, mr-xem ──
rc, out, err, _ = chay_gl(T, "mr-mot", "5", "1", gl=GL)
kiem("AC-280", "mr-mot: đọc lại một MR theo cùng khuôn hàng", rc == 0 and json.loads(out.strip().splitlines()[-1])["mr"]["iid"] == 1, [rc, err])
other = {**GL, P + "1": [200, {**GL[P + "1"][1], "references": {"full": "g/khac/svc!1"}}]}
rc, out, err, _ = chay_gl(T, "mr-mot", "5", "1", gl=other)
kiem("AC-280", "MR ngoài nhóm của Project: từ chối (JIG_LOI tu_choi 404), không trả dữ liệu", rc == 1 and "JIG_LOI tu_choi 404" in err, [rc, out, err])
DIFF = "@@ -1 +1,2 @@\n-a\n+b\n+c\n"
XEM = {**GL, P + "1/diffs?per_page=100": [200, [{"new_path": "src/a.ts", "diff": DIFF}, {"new_path": "b.md", "diff": "+x\n"}]],
       "projects/5/pipelines/77/jobs?per_page=100": [200, [{"id": 3, "stage": "test", "status": "failed"}, {"id": 1, "stage": "build", "status": "success"}, {"id": 4, "stage": "test", "status": "success"},
                                                           {"id": 5, "stage": "sonar", "status": "failed", "allow_failure": True}, {"id": 6, "stage": "image", "status": "running"}]]}
rc, out, err, _ = chay_gl(T, "mr-xem", "5", "1", gl=XEM)
x = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-283", "mr-xem: mô tả, người duyệt, tệp đổi +/−, link pipeline", x.get("mo_ta") == "Adds it." and x.get("nguoi_duyet") == [{"ten": "Thu Tran", "user": "thutt"}]
     and x.get("tep") == [{"duong": "src/a.ts", "them": 2, "bot": 1}, {"duong": "b.md", "them": 1, "bot": 0}] and x.get("pipeline_url", "").endswith("/pipelines/77"), [rc, err, x])
kiem("AC-283", "M-G5: chặng thật theo stage của job, thứ tự job đầu tiên; hỏng có allow_failure không tính là hỏng",
     [(s["ten"], s["tt"]) for s in x.get("chang", [])] == [("build", "ok"), ("test", "err"), ("sonar", "ok"), ("image", "run")], x.get("chang"))
kiem("AC-283", "note MARK có trong ngăn kéo (qua hàng mr)", (x.get("mr") or {}).get("env", {}).get("bien") == ["PAY_SECRET", "PAY_URL"], x.get("mr"))
NOPIPE = {**XEM, P + "1": [200, {**GL[P + "1"][1], "head_pipeline": None}], P + "1/discussions?per_page=100": [200, []]}
rc, out, err, calls = chay_gl(T, "mr-xem", "5", "1", gl=NOPIPE)
x = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-283", "ca biên: MR không có pipeline thì không chặng, không đọc jobs; không có note thì env None", rc == 0 and x["chang"] == [] and not [c for c in calls if "jobs" in c.get("get", "")]
     and x["mr"]["env"] is None, [rc, err, x.get("chang")])
OLDGL = {**XEM, P + "1/changes": [200, {"changes": [{"new_path": "c.py", "diff": "+1\n-2\n"}]}]}
OLDGL.pop(P + "1/diffs?per_page=100")
rc, out, err, _ = chay_gl(T, "mr-xem", "5", "1", gl=OLDGL)
x = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-283", "GitLab cũ chưa có /diffs: đọc /changes", x.get("tep") == [{"duong": "c.py", "them": 1, "bot": 1}], [rc, err, x.get("tep"), x.get("loi_phan")])
BADJOB = {**XEM, "projects/5/pipelines/77/jobs?per_page=100": [403, None]}
rc, out, err, _ = chay_gl(T, "mr-xem", "5", "1", gl=BADJOB)
x = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-283", "phần đọc lỗi ghi riêng ở loi_phan (job 403), phần khác vẫn có", x.get("loi_phan") == {"chang": "JIG_LOI quyen 403"} and x.get("tep"), [rc, err, x.get("loi_phan")])

# ── Ghi ──
rc, out, err, calls = chay_gl(T, "mr-bo-duyet", "5", "1", gl=GL)
kiem("AC-280", "mr-bo-duyet: POST …/unapprove, in OK", rc == 0 and out.startswith("OK") and [c for c in calls if "m" in c] == [{"m": "POST", "path": "projects/5/merge_requests/1/unapprove", "data": {}}], [rc, out, calls])
rc, out, err, calls = chay_gl(T, "mr-dong", "5", "1", gl=GL)
kiem("AC-282", "mr-dong: PUT …/merge_requests/1 với state_event=close", rc == 0 and [c for c in calls if "m" in c] == [{"m": "PUT", "path": "projects/5/merge_requests/1", "data": {"state_event": ["close"]}}], [rc, out, calls])
rc, out, err, calls = chay_gl(T, "mr-dong", "5", "1", gl=GL, http={"PUT projects/5/merge_requests/1": [403, {"message": "403 Forbidden"}]})
kiem("AC-282", "ca biên: GitLab trả 403 khi đóng: thoát 1, in «GitLab 403» cho cầu phân loại", rc == 1 and out.startswith("GitLab 403"), [rc, out, err])
rc, out, err, calls = chay_gl(T, "mr-gop", "5", "1", "a" * 40, "1", "0", gl=GL)
kiem("AC-281", "mr-gop: PUT …/merge kèm sha, squash=true, should_remove_source_branch=false", rc == 0 and [c for c in calls if "m" in c] == [{"m": "PUT", "path": "projects/5/merge_requests/1/merge",
     "data": {"sha": ["a" * 40], "squash": ["true"], "should_remove_source_branch": ["false"]}}], [rc, out, calls])
rc, out, err, calls = chay_gl(T, "mr-gop", "5", "1", "a" * 40, "-", "-", gl=GL)
kiem("AC-281", "mr-gop với «-»: chỉ gửi sha, giữ cài đặt của MR", [c for c in calls if "m" in c][0]["data"] == {"sha": ["a" * 40]}, calls)
rc, out, err, calls = chay_gl(T, "mr-gop", "5", "1", "a" * 40, "1", "1", gl=GL, http={"PUT projects/5/merge_requests/1/merge": [409, {"message": "SHA does not match"}]})
kiem("AC-281", "ca biên: MR có commit mới (409): thoát 1, «GitLab 409»", rc == 1 and out.startswith("GitLab 409"), [rc, out])
src = (G / "jig_mr.py").read_text(encoding="utf-8")
kiem("AC-283", "MARK của gl_cmd.py bằng MARK của jig_mr.py", 'MARK = "<!-- jig-check:new-env-variables -->"' in src)
sys.exit(1 if sai() else 0)

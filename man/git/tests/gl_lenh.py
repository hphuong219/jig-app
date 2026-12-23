#!/usr/bin/env python3
"""gl_lenh.py — test hợp đồng của nguon/gitlab/gl_cmd.py (FR-186 đến FR-190): gl_cmd.py THẬT chạy trong tiến trình con với skill jenkins giả
(GitLab giả trong tiến trình, ghi lại mọi đường đã hỏi và mọi lời gọi ghi). Không mạng, không token thật.

    python3 man/git/tests/gl_lenh.py

AC-346: Merged/Closed một lời gọi GraphQL (GraphQL giả lấy từ chính bảng GL, GL_GQL=0 là lỗi), hàng bằng đường REST; phiên giữ kết nối so với J.http thật.
AC-505: Open cũng qua lô GraphQL (trừ MR danh sách báo trạng thái merge đang tính), discussions song song với GraphQL; bảng bằng bản GL_GQL=0 (REST).
"""
import json
import subprocess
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

# ── AC-346 (FR-225): bớt N+1 cho Merged/Closed (một lời gọi GraphQL), /user song song, giữ kết nối trong một lượt ──
import os  # noqa: E402
import time  # noqa: E402
from gia_gitlab import bang_gl, mr as mr_gia  # noqa: E402


def ds_of(out: str) -> dict:
    return json.loads(out.strip().splitlines()[-1])


AP = lambda n: {"approved_by": [{"user": {"name": "Thu Tran", "username": "thutt"}}] * (n % 2) + [{"user": {"name": "Khoa Le Van", "username": "khoalv"}}] * (n % 3 == 0),
                "approvals_required": n % 3, "user_has_approved": n % 3 == 0, "user_can_approve": n % 4 != 0}
M20 = [mr_gia(i, state="merged", detailed_merge_status="not_open", head_pipeline={"status": ["success", "failed", "canceled"][i % 3]} if i % 5 else None,
              user={"can_merge": i % 2 == 0}) for i in range(1, 21)]
B20 = bang_gl([], approvals={i: AP(i) for i in range(1, 21)}, merged=M20)
rc, out, err, calls = chay_gl(T, "mr-ds", "merged", gl=B20)
k = ds_of(out) if rc == 0 else {}
per_mr = [c["get"] for c in calls if c.get("get", "").startswith("projects/")]
kiem("AC-346", "Merged 20 MR: không đọc từng MR (chi tiết, approvals), một lời gọi GraphQL (một project), /user một lần",
     rc == 0 and len(k["mr"]) == 20 and not per_mr and len([c for c in calls if "gql" in c]) == 1 and [c["get"] for c in calls if "get" in c].count("user") == 1, [rc, err[-300:], per_mr, calls[:4]])
os.environ["GL_GQL"] = "0"
rc2, out2, err2, calls2 = chay_gl(T, "mr-ds", "merged", gl=B20)
os.environ.pop("GL_GQL")
k2 = ds_of(out2) if rc2 == 0 else {}
kiem("AC-346", "GraphQL lỗi: đọc REST từng MR như cũ (chi tiết + approvals), không có lỗi trên trang",
     rc2 == 0 and len([c for c in calls2 if c.get("get", "").startswith("projects/")]) == 40 and not k2.get("loi_repo") and k2.get("doc_gop", {}).get("loi", "").startswith("404")
     and k.get("doc_gop", {}).get("mr") == 20 and set(k["doc_gop"]["ms"]) == {"nap", "ds", "gql", "hang"}, [rc2, err2[-300:], k2.get("loi_repo"), k2.get("doc_gop")])
kiem("AC-346", "falsifier dữ liệu: hàng qua GraphQL bằng đúng hàng qua REST (pipeline, người duyệt, cần, đã duyệt, được duyệt, quyền merge, squash, trạng thái merge)",
     k.get("mr") == k2.get("mr") and k.get("toi") == k2.get("toi") and any(m["pipeline"] == "failed" for m in k["mr"]) and any(m["nguoi_duyet"] for m in k["mr"]), [k.get("mr", [])[:2], k2.get("mr", [])[:2]])
C2 = [mr_gia(31, state="closed"), mr_gia(32, state="closed")]
BC = {**bang_gl([], closed=C2), "projects/5/merge_requests/32": [403, None]}  # GraphQL giả không trả MR 32 (như project không đọc được)
rc, out, err, calls = chay_gl(T, "mr-ds", "closed", gl=BC)
k = ds_of(out) if rc == 0 else {}
r_ = {m["iid"]: m for m in k.get("mr", [])}
kiem("AC-346", "ca biên: MR GraphQL không trả thì đọc REST riêng MR đó (lỗi ghi như cũ); MR có trong GraphQL không đọc lại",
     rc == 0 and [c["get"] for c in calls if c.get("get", "").startswith("projects/")] == ["projects/5/merge_requests/32"] and r_.get(32, {}).get("loi") == 403
     and r_.get(31, {}).get("pipeline") == "success" and k.get("loi_repo") == {"svc": 403}, [rc, err[-300:], calls, k.get("loi_repo")])
M7 = [mr_gia(40 + i, pid=60 + i, state="merged", references={"full": f"g/pay/r{i}!{40 + i}"}) for i in range(7)]
os.environ["GL_GQL_MAX"] = "2"
rc, out, err, calls = chay_gl(T, "mr-ds", "merged", gl=bang_gl([], merged=M7))
os.environ.pop("GL_GQL_MAX")
k = ds_of(out) if rc == 0 else {}
kiem("AC-346", "7 project, GitLab chặn quá 2 project một truy vấn (max complexity): chia nhỏ hỏi lại, đủ 7 MR qua GraphQL, không đọc REST từng MR, doc_gop không lỗi",
     rc == 0 and k.get("doc_gop", {}).get("mr") == 7 and "loi" not in k["doc_gop"] and not [c for c in calls if c.get("get", "").startswith("projects/")] and all(m["pipeline"] == "success" for m in k["mr"]), [rc, err[-300:], k.get("doc_gop"), calls])
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=GL)
kiem("AC-505", "Open, danh sách không có detailed_merge_status (GitLab cũ): đọc từng MR (chi tiết, approvals, discussions), không GraphQL", rc == 0 and not [c for c in calls if "gql" in c]
     and {P + "1", P + "1/approvals", P + "1/discussions?per_page=100"} <= {c.get("get") for c in calls}, calls)
os.environ["GL_TRE"] = "0.5"
t0 = time.monotonic(); rc, out, err, _ = chay_gl(T, "mr-ds", "merged", gl=B20); t1 = time.monotonic() - t0
os.environ["GL_GQL"] = "0"
t0 = time.monotonic(); chay_gl(T, "mr-ds", "merged", gl=B20); t2 = time.monotonic() - t0
os.environ.pop("GL_GQL"); os.environ.pop("GL_TRE")
kiem("AC-346", f"GitLab chậm 0,5 s/lời gọi: Merged 20 MR {t1:.2f} s ≤ 2 s (danh sách ∥ /user, rồi GraphQL); đường REST cũ {t2:.2f} s", rc == 0 and t1 <= 2.0 < t2, [t1, t2, err[-200:]])

# ── AC-505 (FR-272): Open qua lô GraphQL, discussions từng MR mở song song với GraphQL ──
from gia_gitlab import loi_goi  # noqa: E402

NOTE_DS = [{"notes": [{"body": NOTE, "resolvable": False}]}, {"notes": [{"body": "fix", "resolvable": True, "resolved": False}]}]


def co_note(i: int) -> bool:
    """MR có bình luận (note MARK + một thread chưa xong): 10 trên 60 MR."""
    return i % 6 == 1


def bang_mo(n: int, dem: bool = False) -> dict:
    """n MR mở: danh sách như REST thật (không head_pipeline, không user), chi tiết đủ; pipeline, quyền merge, người duyệt, nháp, xung đột, thread khác nhau.
    dem (AC-693): danh sách và chi tiết có user_notes_count (2 cho MR có NOTE_DS, 0 cho MR khác); không dem thì thiếu trường như GitLab cũ."""
    ds = [mr_gia(i, draft=i % 7 == 0, has_conflicts=i % 11 == 0, squash=i % 2 == 0, detailed_merge_status=["mergeable", "not_approved", "ci_still_running", "draft_status"][i % 4],
                 head_pipeline={"status": ["success", "failed", "running"][i % 3]} if i % 5 else None, user={"can_merge": i % 3 != 0},
                 **({"user_notes_count": 2 if co_note(i) else 0} if dem else {})) for i in range(1, n + 1)]
    b = bang_gl(ds, approvals={i: AP(i) for i in range(1, n + 1)})
    b[LIST.format(s="opened", n=100)] = [200, [{k_: v for k_, v in m.items() if k_ not in ("head_pipeline", "user")} for m in ds]]
    for i in range(1, n + 1):
        if co_note(i):
            b[f"{P}{i}/discussions?per_page=100"] = [200, NOTE_DS]
    return b


def bo_doc(k_: dict) -> list:
    return k_.get("mr", [])


B60 = bang_mo(60)
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=B60)
k = ds_of(out) if rc == 0 else {}
gets = [c.get("get", "") for c in calls]
per_mr = [g for g in gets if g.startswith(P) and "discussions" not in g]
kiem("AC-505", f"mr-ds opened 60 MR: {len(calls)} lời gọi ≤ 65, đúng 1 GraphQL, không GET chi tiết hay /approvals từng MR, discussions 60, doc_gop.mr 60",
     rc == 0 and len(k["mr"]) == 60 and len(calls) <= 65 and len([c for c in calls if "gql" in c]) == 1 and not per_mr and len([g for g in gets if "discussions" in g]) == 60
     and k["doc_gop"]["mr"] == 60, [rc, err[-300:], len(calls), per_mr[:3], k.get("doc_gop")])
os.environ["GL_GQL"] = "0"
rc2, out2, err2, calls2 = chay_gl(T, "mr-ds", "opened", gl=B60)
os.environ.pop("GL_GQL")
k2 = ds_of(out2) if rc2 == 0 else {}
diff = [(a["iid"], {f: (a[f], b[f]) for f in a if a[f] != b.get(f)}) for a, b in zip(bo_doc(k), bo_doc(k2)) if a != b]
kiem("AC-505", "so bảng: cùng dữ liệu giả, hàng qua GraphQL bằng hàng qua REST (GL_GQL=0) từng trường; dữ liệu có đủ pipeline, người duyệt, quyền, thread, note MARK khác nhau",
     rc2 == 0 and len(bo_doc(k2)) == 60 and bo_doc(k) == bo_doc(k2) and k.get("toi") == k2.get("toi") and k2["doc_gop"]["mr"] == 0
     and len({m["pipeline"] for m in k["mr"]}) == 4 and {m["quyen_gop"] for m in k["mr"]} == {True, False} and {m["duoc"] for m in k["mr"]} == {True, False}
     and any(m["nguoi_duyet"] for m in k["mr"]) and any(m["da_duyet"] for m in k["mr"]) and any(m["thread"] == 1 and m["env"] for m in k["mr"]) and any(m["nhap"] for m in k["mr"]),
     [rc2, err2[-300:], diff[:3]])
BCK = bang_mo(4)
next(m for m in BCK[LIST.format(s="opened", n=100)][1] if m["iid"] == 3)["detailed_merge_status"] = "checking"  # MR 3: danh sách cũ, chi tiết đã tính xong
BCK[P + "3"][1]["detailed_merge_status"] = "mergeable"
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=BCK)
k = ds_of(out) if rc == 0 else {}
r_ = {m["iid"]: m for m in k.get("mr", [])}
per_mr = sorted(c["get"] for c in calls if c.get("get", "").startswith(P) and "discussions" not in c["get"])
kiem("AC-505", "danh sách báo checking: gop lấy từ chi tiết REST (mergeable) của đúng MR đó (chi tiết + approvals), MR khác qua GraphQL",
     rc == 0 and r_.get(3, {}).get("gop") == "mergeable" and per_mr == [P + "3", P + "3/approvals"] and k["doc_gop"]["mr"] == 3 and r_.get(3, {}).get("nguoi_duyet") == ["Thu Tran", "Khoa Le Van"],
     [rc, err[-300:], per_mr, r_.get(3)])
os.environ["GL_GQL_BO"] = "2"
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=BCK)
os.environ.pop("GL_GQL_BO")
k = ds_of(out) if rc == 0 else {}
r_ = {m["iid"]: m for m in k.get("mr", [])}
per_mr = sorted(c["get"] for c in calls if c.get("get", "").startswith(P) and "discussions" not in c["get"])
kiem("AC-505", "GraphQL không trả MR 2 (thiếu trong nodes): MR 2 đọc REST, hàng đúng (pipeline, cần, quyền như chi tiết)",
     rc == 0 and P + "2" in per_mr and P + "2/approvals" in per_mr and r_.get(2, {}).get("pipeline") == "running" and r_.get(2, {}).get("can") == AP(2)["approvals_required"]
     and r_.get(2, {}).get("quyen_gop") is True and k["doc_gop"]["mr"] == 2, [rc, err[-300:], per_mr, r_.get(2)])
B500 = {**bang_mo(3), P + "2/discussions?per_page=100": [500, None]}
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=B500)
k = ds_of(out) if rc == 0 else {}
r_ = {m["iid"]: m for m in k.get("mr", [])}
kiem("AC-505", "discussions MR 2 lỗi 500: hàng có loi_thread, không bịa «không có thread»; MR khác đủ thread, hàng vẫn từ GraphQL",
     rc == 0 and r_.get(2, {}).get("loi_thread") is True and "loi_thread" not in r_.get(1, {}) and r_.get(1, {}).get("thread") == 1 and k["doc_gop"]["mr"] == 3 and not k["loi_repo"],
     [rc, err[-300:], r_.get(2), k.get("loi_repo")])
os.environ["GL_TRE"] = "0.4"
rc, out, err, _ = chay_gl(T, "mr-ds", "opened", gl=bang_mo(8))
os.environ.pop("GL_TRE")
lg = loi_goi(T)
q_ = [c for c in lg if "gql" in c]
d_ = sorted(c["t0"] for c in lg if "discussions" in c.get("get", ""))
kiem("AC-505", f"song song (GL_TRE 0,4, 8 MR): GET discussions đầu tiên bắt đầu trước khi GraphQL xong ({round(d_[0] - q_[0]['t0'], 3) if d_ and q_ else '?'} s sau lúc gửi GraphQL < 0,4)",
     rc == 0 and len(q_) == 1 and len(d_) == 8 and d_[0] < q_[0]["t0"] + 0.4, [rc, err[-300:], q_[:1], d_[:2]])

# ── AC-693 (FR-314): MR có user_notes_count == 0 không đọc discussions ──
kiem("AC-693", "ca thiếu trường (B60, GitLab không báo user_notes_count): vẫn đọc đủ 60 discussions, doc_gop.bo_ds 0",
     len([g for g in gets if "discussions" in g]) == 60 and k2["doc_gop"].get("bo_ds") == 0, [len(gets), k2.get("doc_gop")])
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=bang_mo(60, dem=True))
k3 = ds_of(out) if rc == 0 else {}
dg = sorted(int(c["get"].split("/")[3]) for c in calls if "discussions" in c.get("get", ""))
kiem("AC-693", f"mr-ds opened 60 MR, 50 có user_notes_count 0: {len(calls)} lời gọi ≤ 13, đúng 10 GET discussions (MR có bình luận), doc_gop.bo_ds 50",
     rc == 0 and len(k3.get("mr", [])) == 60 and len(calls) <= 13 and dg == [i for i in range(1, 61) if co_note(i)] and k3["doc_gop"].get("bo_ds") == 50,
     [rc, err[-300:], len(calls), dg, k3.get("doc_gop")])
diff = [(a["iid"], {f: (a[f], b.get(f)) for f in a if a[f] != b.get(f)}) for a, b in zip(bo_doc(k3), bo_doc(k2)) if a != b]  # k2: B60 (thiếu trường)
kiem("AC-693", "golden: hàng (thread, env, mọi trường) bằng hàng của cùng bảng khi thiếu user_notes_count",
     bool(bo_doc(k3)) and bo_doc(k3) == bo_doc(k2) and k3.get("toi") == k2.get("toi"), diff[:3])
r3 = {m["iid"]: m for m in bo_doc(k3)}
kiem("AC-693", "MR có note MARK vẫn có env; MR có thread chưa xong vẫn có thread > 0; MR count 0 có thread 0, env None, không loi_thread",
     all(r3[i]["env"] and r3[i]["thread"] > 0 for i in r3 if co_note(i)) and all(r3[i]["thread"] == 0 and r3[i]["env"] is None and "loi_thread" not in r3[i] for i in r3 if not co_note(i)),
     [r3.get(1), r3.get(2)])
BK = bang_mo(5)
for m in BK[LIST.format(s="opened", n=100)][1]:
    m["user_notes_count"] = {1: "0", 2: False, 3: None, 4: 0, 5: 0.0}[m["iid"]]
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=BK)
k4 = ds_of(out) if rc == 0 else {}
dg = sorted(int(c["get"].split("/")[3]) for c in calls if "discussions" in c.get("get", ""))
kiem("AC-693", "user_notes_count là \"0\", False, None, 0.0: vẫn đọc discussions; chỉ số nguyên 0 (MR 4) bỏ đọc, bo_ds 1",
     rc == 0 and dg == [1, 2, 3, 5] and k4["doc_gop"].get("bo_ds") == 1 and len(k4["mr"]) == 5, [rc, err[-300:], dg, k4.get("doc_gop")])
os.environ["GL_GQL"] = "0"
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=bang_mo(6, dem=True))
os.environ.pop("GL_GQL")
k5 = ds_of(out) if rc == 0 else {}
dg = sorted(int(c["get"].split("/")[3]) for c in calls if "discussions" in c.get("get", ""))
kiem("AC-693", "GraphQL lỗi (đọc REST từng MR): MR count 0 vẫn không đọc discussions (row() không tự gọi), MR có bình luận đọc",
     rc == 0 and dg == [1] and k5["doc_gop"].get("bo_ds") == 5 and len(k5["mr"]) == 6 and {m["iid"]: m for m in k5["mr"]}[1]["env"], [rc, err[-300:], dg, k5.get("doc_gop")])

# Giữ kết nối (nguon/gitlab/phien.py): so với J.http THẬT của skill trên máy chủ HTTP/1.1 cục bộ; đếm kết nối máy chủ nhận
import importlib.util  # noqa: E402
import socket  # noqa: E402
import threading  # noqa: E402
from concurrent.futures import ThreadPoolExecutor  # noqa: E402
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer  # noqa: E402

sys.path.insert(0, str(G))
from nguon.gitlab import phien  # noqa: E402

spec = importlib.util.spec_from_file_location("jk_that", G / "bo-skill/jenkins/scripts/jenkins.py")
JT = importlib.util.module_from_spec(spec)
spec.loader.exec_module(JT)
NOI = [0]


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def setup(self):
        NOI[0] += 1
        super().setup()

    def log_message(self, *a):
        pass

    def _send(self, code, body=b"", **h):
        self.send_response(code)
        for a, b in h.items():
            self.send_header(a.replace("_", "-"), b)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        p = self.path
        if p.startswith("/ok"):
            self._send(200, json.dumps({"p": p, "tok": self.headers.get("PRIVATE-TOKEN")}).encode(), Set_Cookie="s=1; Path=/")
        elif p == "/coki":
            self._send(200, (self.headers.get("Cookie") or "").encode())
        elif p == "/r302":
            self._send(302, b"moved", Location="/ok")
        elif p == "/r307":
            self._send(307, b"moved", Location="/ok")
        elif p == "/e404":
            self._send(404, b'{"message":"404 Not found"}')
        elif p == "/cham":
            time.sleep(1.5)
            self._send(200, b"late")
        elif p == "/ngat":  # trả lời như giữ kết nối rồi đóng (máy chủ hết keep-alive): lần sau trên kết nối này phải mở lại
            self._send(200, b"x")
            self.close_connection = True

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        self._send(200, self.rfile.read(n) + b"|" + (self.headers.get("Content-Type") or "").encode())


class S(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, *a):  # khách đã bỏ đi (ca quá giờ): không in traceback
        pass


srv = S(("127.0.0.1", 0), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f"http://127.0.0.1:{srv.server_address[1]}"
with socket.socket() as s_:
    s_.bind(("127.0.0.1", 0))
    DEAD = f"http://127.0.0.1:{s_.getsockname()[1]}"
PH = phien.Phien(JT.HttpError, JT.http)


def kq(f, *a, **kw):
    try:
        c, h, b = f(*a, **kw)
        return ["ok", c, b]
    except JT.HttpError as e:
        return ["loi", e.code, e.url, str(e.body)[:80]]
    except OSError as e:  # urllib để nguyên lỗi lúc chờ trả lời (quá giờ): phiên cũng vậy
        return ["tho", type(e).__name__, str(e)]


H_ = {"PRIVATE-TOKEN": "t"}
ca = [("GET", U + "/ok?a=1", H_), ("GET", U + "/coki", H_), ("GET", U + "/r302", H_), ("GET", U + "/r307", H_), ("GET", U + "/e404", H_), ("GET", DEAD + "/ok", H_)]
cu = [kq(JT.http, m, u, h, timeout=5) for m, u, h in ca] + [kq(JT.http, "POST", U + "/p", H_, b"a=1"), kq(JT.http, "GET", U + "/cham", H_, timeout=0.5)]
moi = [kq(PH.http, m, u, h, timeout=5) for m, u, h in ca] + [kq(PH.http, "POST", U + "/p", H_, b"a=1"), kq(PH.http, "GET", U + "/cham", H_, timeout=0.5)]
kiem("AC-346", "phiên giữ kết nối trả đúng như J.http của skill: 200, cookie gửi lại, 302 không theo (thân rỗng), 307 và 404 là lỗi kèm thân, không tới được là mã 0, POST form, quá giờ",
     cu == moi and cu[1][2] == b"s=1" and cu[2] == ["ok", 302, b""] and cu[5][:2] == ["loi", 0] and "timed out" in str(cu[7]), [cu, moi])
NOI[0] = 0
PH2 = phien.Phien(JT.HttpError, JT.http)
with ThreadPoolExecutor(4) as tp:
    got = list(tp.map(lambda i: kq(PH2.http, "GET", f"{U}/ok?i={i}", H_, timeout=5), range(40)))
kiem("AC-346", f"40 lời gọi trên 4 luồng: {NOI[0]} kết nối (≤ 4, mỗi luồng một), mọi lời gọi 200", NOI[0] <= 4 and PH2.mo == NOI[0] and all(g[1] == 200 for g in got), [NOI[0], PH2.mo, got[:2]])
NOI[0] = 0
PH3 = phien.Phien(JT.HttpError, JT.http)
r = [kq(PH3.http, "GET", U + "/ngat", H_), kq(PH3.http, "GET", U + "/ok", H_), kq(PH3.http, "GET", U + "/ok", H_)]
kiem("AC-346", "máy chủ đóng kết nối nghỉ: lời gọi sau mở lại và vẫn 200 (không báo lỗi)", [x[1] for x in r] == [200, 200, 200] and NOI[0] == 2, [r, NOI[0]])


class JGia:
    HttpError = JT.HttpError
    http = staticmethod(JT.http)
    _OPENER = JT._OPENER


kiem("AC-346", "giu(): thay J.http khi skill dùng _OPENER (chung CookieJar), không thay hai lần; skill không có _OPENER (giả) thì giữ nguyên",
     phien.giu(JGia) is not None and phien.giu(JGia) is None and getattr(JGia.http, "_phien").jar is next(h.cookiejar for h in JT._OPENER.handlers if hasattr(h, "cookiejar"))
     and phien.giu(type("K", (), {"http": staticmethod(JT.http), "HttpError": JT.HttpError})) is None)
srv.shutdown()

# ── mr-mot, mr-xem ──
rc, out, err, _ = chay_gl(T, "mr-mot", "5", "1", gl=GL)
kiem("AC-280", "mr-mot: đọc lại một MR theo cùng khuôn hàng", rc == 0 and json.loads(out.strip().splitlines()[-1])["mr"]["iid"] == 1, [rc, err])
other = {**GL, P + "1": [200, {**GL[P + "1"][1], "references": {"full": "g/khac/svc!1"}}]}
rc, out, err, _ = chay_gl(T, "mr-mot", "5", "1", gl=other)
kiem("AC-280", "MR ngoài nhóm của Project: từ chối (JIG_LOI tu_choi 404), không trả dữ liệu", rc == 1 and "JIG_LOI tu_choi 404" in err, [rc, out, err])
rc, out, err, calls = chay_gl(T, "mr-mot", "--dong", "5", "1", gl=GL)
k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-694", "mr-mot --dong 5 1: khuôn {mr: hàng} (trạng thái, sha, nhánh nguồn) với đúng 1 GET chi tiết, không approvals, không discussions",
     rc == 0 and set(k) == {"mr"} and k["mr"].get("iid") == 1 and k["mr"].get("trang_thai") == "opened" and k["mr"].get("sha") == "a" * 40
     and [c.get("get") for c in calls] == [P + "1"], [rc, err[-300:], k, calls])
for bad in (["--dong"], ["--dong", "5"], ["--dong", "5", "x"], ["--dong", "5", "1", "2"]):
    rc, out, err, calls = chay_gl(T, "mr-mot", *bad, gl=GL)
    kiem("AC-694", f"mr-mot {' '.join(bad)}: thiếu hay sai tham số là JIG_LOI tu_choi 400, thoát 2, không traceback, không gọi GitLab",
         rc == 2 and "JIG_LOI tu_choi 400" in err and "Traceback" not in err and not calls, [rc, err[-300:], calls])
kiem("AC-504", "dạng cũ mr-mot <pid> <iid> giữ khuôn cũ {mr: hàng} (current_mr của Waiting, mr_row)",
     isinstance(json.loads(chay_gl(T, "mr-mot", "5", "1", gl=GL)[1].strip().splitlines()[-1]).get("mr"), dict))

# ── AC-504 (FR-272): mr-mot nhiều cặp pid:iid, chỉ các MR đã tick ──
rc, out, err, calls = chay_gl(T, "mr-mot", "--kiem", "5:1", "5:2", "5:3", "5:99", gl=GL)
k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
rows = {m["iid"]: m for m in k.get("mr", [])}
gets = [c.get("get", "") for c in calls]
kiem("AC-504", "mr-mot --kiem 5:1 5:2 5:3 5:99: khuôn {mr, loi_repo} như mr-ds, theo thứ tự đã tick; 404 (5:99) không có hàng",
     rc == 0 and set(k) == {"mr", "loi_repo"} and [m["iid"] for m in k["mr"]] == [1, 2, 3] and 99 not in rows, [rc, err, k])
kiem("AC-504", "hàng đủ trường để kiểm trước khi ghi (sha, nháp, đã duyệt, được duyệt, quyền merge, trạng thái merge, nhánh đích)",
     rows.get(1, {}).get("duoc") is True and rows.get(1, {}).get("gop") == "mergeable" and rows.get(2, {}).get("nhap") is True and rows.get(1, {}).get("dich") == "develop"
     and rows.get(1, {}).get("sha") == "a" * 40 and rows.get(1, {}).get("nguoi_duyet_user") == ["thutt"], rows)
kiem("AC-504", "đọc chi tiết lỗi khác 404 (403): hàng rút gọn {pid, iid, repo: \"\", loi}", rows.get(3) == {"pid": 5, "iid": 3, "repo": "", "loi": 403}, rows.get(3))
kiem("AC-504", "--kiem: không đọc discussions, không đọc danh sách nhóm, không /user, không ghi; 2 lời gọi mỗi MR",
     not [g for g in gets if "discussions" in g or "groups/" in g or g == "user"] and not [c for c in calls if "m" in c] and len(gets) == 8, gets)
rc, out, err, calls = chay_gl(T, "mr-mot", "5:1", gl=GL)
k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-504", "đọc lại (không --kiem): có thread, note MARK như hàng của mr-ds; 3 lời gọi",
     rc == 0 and k["mr"][0].get("thread") == 1 and (k["mr"][0].get("env") or {}).get("bien") == ["PAY_SECRET", "PAY_URL"] and len(calls) == 3, [rc, err, k, calls])
gone = {**GL, P + "1": [200, {**GL[P + "1"][1], "state": "merged"}], P + "2": [200, {**GL[P + "2"][1], "references": {"full": "g/khac/svc!2"}}]}
rc, out, err, _ = chay_gl(T, "mr-mot", "--kiem", "5:1", "5:2", gl=gone)
kiem("AC-504", "MR đã merge, MR ngoài nhóm của Project: không có hàng (cầu nói «no longer open»)", rc == 0 and json.loads(out.strip().splitlines()[-1]) == {"mr": [], "loi_repo": {}}, [rc, out, err])
rc, out, err, _ = chay_gl(T, "mr-mot", "--kiem", "5:1", gl={k_: [401, None] for k_ in GL})
kiem("AC-504", "token bị từ chối (401): cả lệnh lỗi (JIG_LOI, thoát 1), không có hàng", rc == 1 and "JIG_LOI" in err and not out.strip(), [rc, out, err])
os.environ["GL_TRE"] = "0.4"
t0 = time.monotonic()
rc, out, err, calls = chay_gl(T, "mr-mot", "5:1", "5:2", "5:9", gl={**GL, P + "9": [200, {**GL[P + "9"][1], "state": "opened"}], P + "9/discussions?per_page=100": [200, []]})
dt = time.monotonic() - t0
os.environ.pop("GL_TRE")
kiem("AC-504", f"song song: 3 MR × 3 lời gọi ở GL_TRE 0,4 s mất {dt:.2f} s < 4 × 0,4 s (nối tiếp là 3,6 s)",
     rc == 0 and len(json.loads(out.strip().splitlines()[-1])["mr"]) == 3 and len(calls) == 9 and dt < 1.6, [rc, err, dt])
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

# ── AC-695 (FR-314): ngăn kéo đọc một vòng khi hàng có pipeline_id (pl) ──
J77 = "projects/5/pipelines/77/jobs?per_page=100"
J55 = "projects/5/pipelines/55/jobs?per_page=100"
CH77 = [("build", "ok"), ("test", "err"), ("sonar", "ok"), ("image", "run")]
os.environ["GL_TRE"] = "0.4"
rc, out, err, calls = chay_gl(T, "mr-xem", "5", "1", "77", gl=XEM)
os.environ.pop("GL_TRE")
x = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
lg = loi_goi(T)
t_ct = next((c["t0"] for c in lg if c.get("get") == P + "1"), None)
t_job = next((c["t0"] for c in lg if c.get("get") == J77), None)
kiem("AC-695", f"pl đúng head pipeline: đúng 5 lời gọi, job đọc cùng vòng với chi tiết (|Δt0| < 0,2 s ở GL_TRE 0,4)",
     rc == 0 and len(lg) == 5 and t_ct is not None and t_job is not None and abs(t_job - t_ct) < 0.2 and [(s["ten"], s["tt"]) for s in x.get("chang", [])] == CH77
     and x.get("pipeline_url", "").endswith("/pipelines/77") and x.get("loi_phan") == {}, [rc, err[-300:], [(c.get("get"), round(c["t0"] - (t_ct or 0), 3)) for c in lg]])
STALE = {**XEM, J55: [200, [{"id": 9, "stage": "cu", "status": "failed"}]]}
rc, out, err, calls = chay_gl(T, "mr-xem", "5", "1", "55", gl=STALE)
x = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
gets = [c.get("get") for c in calls]
kiem("AC-695", "pl cũ (55, head pipeline là 77): job theo id của chi tiết ở vòng 2, không hiện job của pl",
     rc == 0 and J77 in gets and [(s["ten"], s["tt"]) for s in x.get("chang", [])] == CH77 and x.get("pipeline_url", "").endswith("/pipelines/77") and x.get("loi_phan") == {}, [rc, err[-300:], x.get("chang"), gets])
rc, out, err, calls = chay_gl(T, "mr-xem", "5", "1", "55", gl=XEM)
x = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-695", "pl của project khác (jobs 404): lỗi của pl bị bỏ, không có loi_phan.chang, chặng theo head pipeline",
     rc == 0 and "chang" not in x.get("loi_phan", {}) and [(s["ten"], s["tt"]) for s in x.get("chang", [])] == CH77, [rc, err[-300:], x.get("loi_phan"), x.get("chang")])
for pl in ("0", "-3", "abc", None):
    rc, out, err, calls = chay_gl(T, "mr-xem", "5", "1", *([pl] if pl is not None else []), gl=XEM)
    x = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
    gets = [c.get("get") for c in calls]
    kiem("AC-695", f"pl {pl!r}: như thiếu pl, không lỗi; 5 lời gọi, job theo head pipeline",
         rc == 0 and len(gets) == 5 and [g for g in gets if "/jobs" in g] == [J77] and [(s["ten"], s["tt"]) for s in x.get("chang", [])] == CH77, [rc, err[-300:], gets])
rc, out, err, calls = chay_gl(T, "mr-xem", "5", "1", "77", gl=NOPIPE)
x = json.loads(out.strip().splitlines()[-1]) if rc == 0 else {}
kiem("AC-695", "E-G6: chi tiết không có head pipeline mà có pl: không chặng, pipeline_url rỗng, không loi_phan.chang",
     rc == 0 and x.get("chang") == [] and x.get("pipeline_url") == "" and "chang" not in x.get("loi_phan", {}), [rc, err[-300:], x.get("chang"), x.get("pipeline_url"), x.get("loi_phan")])
PL_ID = ("import importlib.util, json, sys\n"
         f"s = importlib.util.spec_from_file_location('gl_t', {str(G / 'nguon/gitlab/gl_cmd.py')!r}); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)\n"
         "print(json.dumps([m.pl_id(v) for v in (77, '77', 'gid://gitlab/Ci::Pipeline/123', 'gid://gitlab/Ci::Pipeline/', 'gid://gitlab/Ci::Pipeline/x1', '', None, 0, -4, '-4', True, 1.5, {})]))")
p_ = subprocess.run([sys.executable, "-c", PL_ID], capture_output=True, text=True, timeout=60, cwd=str(G), env={**os.environ, "JIG_DU_AN": "pay"})
got = json.loads(p_.stdout.strip().splitlines()[-1]) if p_.returncode == 0 and p_.stdout.strip() else None
kiem("AC-695", "E-G8 pl_id: số, chuỗi số, gid:// tách được; gid hỏng, rỗng, None, ≤ 0, bool, số lẻ, dict là None",
     got == [77, 77, 123, None, None, None, None, None, None, None, None, None, None], [got, p_.stderr[-300:]])
B6 = bang_mo(6)
for i in range(1, 7):
    if B6[f"{P}{i}"][1].get("head_pipeline"):
        B6[f"{P}{i}"][1]["head_pipeline"]["id"] = 1000 + i
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=B6)
os.environ["GL_GQL"] = "0"
rc2, out2, err2, calls2 = chay_gl(T, "mr-ds", "opened", gl=B6)
os.environ.pop("GL_GQL")
pa = {m["iid"]: m.get("pipeline_id", "thiếu") for m in (ds_of(out) if rc == 0 else {}).get("mr", [])}
pb = {m["iid"]: m.get("pipeline_id", "thiếu") for m in (ds_of(out2) if rc2 == 0 else {}).get("mr", [])}
kiem("AC-695", "hàng mr-ds có pipeline_id: GraphQL (gid://) bằng REST (số); MR không pipeline là None",
     len(pa) == 6 and pa == pb and pa[1] == 1001 and pa[5] is None and [c for c in calls if "gql" in c], [pa, pb, err[-200:], err2[-200:]])

# ── Ghi ──
for lenh in (("mr-bo-duyet", "5", "1"), ("mr-duyet", "5:1:" + "a" * 40)):
    rc, out, err, calls = chay_gl(T, *lenh, gl=GL)
    kiem("AC-686", f"{lenh[0]}: lệnh approve đã gỡ (duyệt MR làm trên GitLab): từ chối, không gửi gì", rc != 0 and not [c for c in calls if "m" in c], [rc, out, err, calls])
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

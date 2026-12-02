"""Màn Waiting Midnight, tab GitLab (FR-178): Approve MR (một hay lô, có hộp xác nhận, M-W1) và Merge một MR ngay trên Waiting.
Không hỏi mã (FR-171, Q-M2: GitLab không hỏi mã; đường /cho/mr/* không nằm trong cau/confirm.CODE). Hộp Merge theo prototype (D-16): không gõ nhánh;
trang gửi nhánh đích nó đã hiện, cầu so với nhánh đích lúc gửi. Mỗi lần ghi đọc lại danh sách MR ngay trước khi gửi: đúng commit, đúng nhánh đích đã xem, còn mở, GitLab cho phép.
MR đọc qua nguon/gitlab; lệnh ghi qua cau/runner (mr-duyet, mr-gop của jenkins_cfm.py). Không gọi mã của màn GitLab."""

from __future__ import annotations

import du_an

from cau import activity, runner
from man.cho.cau import board
from nguon.gitlab import client as gl

APPROVE_MAX = 20
MERGE_REASON = {  # detailed_merge_status → câu (giữ câu 1.22, L2)
    "not_approved": "It still needs approval.", "ci_must_pass": "The pipeline must pass first.", "ci_still_running": "The pipeline is still running.",
    "conflict": "It has conflicts.", "draft_status": "It is a draft.", "discussions_not_resolved": "It has unresolved threads.", "need_rebase": "It needs a rebase.",
    "blocked_status": "Another merge request blocks it.", "requested_changes": "A reviewer requested changes.", "not_open": "It is no longer open.",
    "checking": "GitLab is still checking it. Refresh in a moment.", "unchecked": "GitLab is still checking it. Refresh in a moment.",
    "preparing": "GitLab is still checking it. Refresh in a moment.", "approvals_syncing": "GitLab is still checking it. Refresh in a moment.",
}


def read_error(k: dict, done: str) -> dict | None:
    return {"loi": f"{k['loi']} Nothing was {done}.", "kieu": k.get("kieu", "loi")} if k.get("loi") else None


def approve_one(k: dict, pid: int, iid: int, sha: str) -> dict:
    m = next((x for x in k.get("mr", []) if x["pid"] == pid and x["iid"] == iid), None)
    if not m:
        return {"loi": "This merge request is no longer open."}
    if m.get("loi"):
        return {"loi": "Jig could not read this merge request from GitLab, so nothing was approved."}
    if m["sha"] != sha:
        return {"loi": "New commits arrived, so nothing was approved. Review it again."}
    if m["nhap"]:
        return {"loi": "This merge request is a draft."}
    if m["da_duyet"]:
        return {"loi": "You already approved this merge request."}
    if m["duoc"] is not True:
        return {"loi": "GitLab does not let you approve this merge request."}
    rc, out = runner.run("mr-duyet", str(pid), str(iid), sha, limit=60)
    activity.log_event("DUYET-MR", m["repo"], "!%s" % iid, sha[:8], "rc=%s" % rc)
    activity.log_action("approve-mr", activity.write_res(rc, out, "GitLab"), repo=m["repo"], doi_tuong=m.get("url") or "!%s" % iid, ref=sha[:8])
    if rc == 0:
        return {"ok": True, "can": m.get("can") or 0, "da": len(m.get("nguoi_duyet") or []) + 1}
    if "insufficient_scope" in out:
        return {"loi": "This GitLab token cannot approve. Use a token with the api scope in Setup."}
    if "GitLab 409" in out:
        return {"loi": "New commits arrived, so nothing was approved. Review it again."}
    e = runner.classify(rc, out, "GitLab", write=True)
    return {"loi": e["loi"] if e["kieu"] == "khong_ro" else e["loi"] + " Nothing was approved.", "kieu": e["kieu"]}


def approve(item: list) -> dict:
    """GHI: Approve các MR người dùng đã tick (sau hộp xác nhận). Tối đa 20, chỉ MR của Project của header (M-W4). {kq: [{pid, iid, ten, ok|loi}]}"""
    pairs = {(int(x["pid"]), int(x["iid"])): str(x["sha"]) for x in item}
    if not 1 <= len(pairs) <= APPROVE_MAX:
        return {"loi": f"Tick between 1 and {APPROVE_MAX} merge requests."}
    k = gl.mr_list(True)
    if read_error(k, "approved"):
        return read_error(k, "approved")
    name = {(x["pid"], x["iid"]): f"{x['repo']} !{x['iid']}" for x in k.get("mr", [])}
    res = [{"pid": c[0], "iid": c[1], "ten": name.get(c, "!%s" % c[1]), **approve_one(k, c[0], c[1], sha)} for c, sha in pairs.items()]
    runner.delete_buffer("mr")
    board.forget(du_an.code(), "gitlab")
    return {"kq": res}


def merge(pid: int, iid: int, sha: str, target: str) -> dict:
    """GHI: Merge đúng một MR sau hộp xác nhận (D-16). target là nhánh đích trang đã hiện trong hộp; đọc lại MR ngay trước khi gửi."""
    k = gl.mr_list(True)
    if read_error(k, "merged"):
        return read_error(k, "merged")
    m = next((x for x in k.get("mr", []) if x["pid"] == pid and x["iid"] == iid), None)
    if not m:
        return {"loi": "This merge request is no longer open."}
    if m.get("loi"):
        return {"loi": "Jig could not read this merge request from GitLab, so nothing was merged."}
    if str(target).strip() != m["dich"]:
        return {"loi": f"The target branch is now {m['dich']}, so nothing was merged. Review it again."}
    if m["sha"] != sha:
        return {"loi": "New commits arrived, so nothing was merged. Review it again."}
    if m["nhap"]:
        return {"loi": "This merge request is a draft, so nothing was merged."}
    if m["xung_dot"]:
        return {"loi": "This merge request has conflicts, so nothing was merged."}
    if not m.get("quyen_gop"):
        return {"loi": "GitLab does not let your account merge this merge request."}
    if m.get("gop") != "mergeable":
        return {"loi": "GitLab cannot merge it yet. " + MERGE_REASON.get(m.get("gop") or "", f"Status: {m.get('gop') or 'unknown'}.")}
    rc, out = runner.run("mr-gop", str(pid), str(iid), sha, limit=90)
    activity.log_event("GOP-MR", m["repo"], "!%s" % iid, f"{m['nguon']}->{m['dich']}", sha[:8], "rc=%s" % rc)
    activity.log_action("merge-mr", activity.write_res(rc, out, "GitLab"), repo=m["repo"], doi_tuong=m.get("url") or "!%s" % iid, ref=sha[:8], ghi_chu=f"{m['nguon']} -> {m['dich']}")
    runner.delete_buffer("mr")
    board.forget(du_an.code(), "gitlab")
    if rc == 0:
        return {"ok": True, "ten": f"{m['repo']} !{iid}", "dich": m["dich"]}
    if "insufficient_scope" in out:
        return {"loi": "This GitLab token cannot merge. Use a token with the api scope in Setup."}
    if "GitLab 409" in out:
        return {"loi": "New commits arrived, so nothing was merged. Review it again."}
    if "GitLab 405" in out or "GitLab 406" in out or "GitLab 422" in out:
        return {"loi": "GitLab refused to merge it: it is not mergeable right now (approvals, pipeline, conflicts or branch rules). Nothing was merged."}
    if "GitLab 401" in out or "GitLab 403" in out:
        return {"loi": "GitLab does not let your account merge this merge request."}
    e = runner.classify(rc, out, "GitLab", write=True)
    return {"loi": e["loi"] if e["kieu"] == "khong_ro" else e["loi"] + " Nothing was merged.", "kieu": e["kieu"]}

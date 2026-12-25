"""Màn Waiting Midnight, tab GitLab (FR-178): Merge và Close một MR ngay trên Waiting (trang gửi lô từng MR một).
Không hỏi mã (FR-171, Q-M2: GitLab không hỏi mã; đường /cho/mr/* không nằm trong cau/confirm.CODE). Hộp Merge theo prototype (D-16): không gõ nhánh;
trang gửi nhánh đích nó đã hiện, cầu so với nhánh đích lúc gửi. Mỗi lần ghi đọc lại đúng MR đó ngay trước khi gửi (Merge: `mr_rows --kiem`, 2 GET song song, AC-697): đúng commit, đúng nhánh đích đã xem, còn mở, GitLab cho phép,
pipeline không hỏng và đã xong (AC-786).
MR đọc qua nguon/gitlab; merge qua cau/runner (mr-gop của jenkins_cfm.py), close qua nguon/gitlab (mr-dong của gl_cmd.py). Không gọi mã của màn GitLab."""

from __future__ import annotations

import time

import du_an

from cau import activity, runner
from man.cho.cau import board
from nguon.gitlab import client as gl

MERGE_REASON = {  # detailed_merge_status → câu (giữ câu 1.22, L2)
    "not_approved": "It still needs approval.", "ci_must_pass": "The pipeline must pass first.", "ci_still_running": "The pipeline is still running.",
    "conflict": "It has conflicts.", "draft_status": "It is a draft.", "discussions_not_resolved": "It has unresolved threads.", "need_rebase": "It needs a rebase.",
    "blocked_status": "Another merge request blocks it.", "requested_changes": "A reviewer requested changes.", "not_open": "It is no longer open.",
    "checking": "GitLab is still checking it. Refresh in a moment.", "unchecked": "GitLab is still checking it. Refresh in a moment.",
    "preparing": "GitLab is still checking it. Refresh in a moment.", "approvals_syncing": "GitLab is still checking it. Refresh in a moment.",
}

RECHECK_S = (1, 2, 3, 3)  # AC-786: gặp board.CHECKING thì chờ rồi đọc lại
RECHECK_MAX_S = 10  # và không chờ thêm khi MR này đã mất chừng đó giây

# AC-786: xếp trạng thái head_pipeline như màn Git (D-36). Bảng này và PIPE_AS của trang/cho.js đổi cùng lúc: nút và cầu nói cùng một câu.
PIPE_AS = {"": "", "success": "", "skipped": "", "failed": "failed", "canceled": "failed", "running": "running", "pending": "pending", "created": "pending",
           "preparing": "pending", "scheduled": "pending", "waiting_for_resource": "pending", "waiting_for_callback": "pending", "manual": "pending", "canceling": "pending"}


def pipeline_block(m: dict) -> str:
    """AC-786: lý do không gửi Merge theo pipeline của hàng vừa đọc lại; rỗng là gửi được. None: tài khoản không đọc được pipeline.
    vd {"pipeline": "canceled"} → "Pipeline failed"; {"pipeline": "", "pipeline_id": None} (không có pipeline) → "" """
    st = m.get("pipeline")
    if st is None:
        return "Jig cannot read this pipeline. Merge on GitLab."
    p = PIPE_AS.get(st)
    if p is None or st == "" and m.get("pipeline_id"):
        return "Pipeline status not recognized. Check it on GitLab."
    if p == "failed":
        return "Pipeline failed"
    return f"Pipeline must pass ({p})" if p else ""


def read_error(k: dict, done: str) -> dict | None:
    return {"loi": f"{k['loi']} Nothing was {done}.", "kieu": k.get("kieu", "loi")} if k.get("loi") else None


def close(pid: int, iid: int) -> dict:
    """GHI: đóng đúng một MR (state_event=close, không merge, nhánh nguồn giữ nguyên) sau hộp danger. Đọc lại MR ngay trước khi gửi:
    AC-739 (P5): `mr_close_row`, một GET chi tiết (không approvals, không discussions); đủ trang_thai, repo, sha, url, nguon cho kiểm và Activity."""
    k = gl.mr_close_row(pid, iid)
    if k.get("loi"):
        return {"loi": f"{k['loi']} Nothing was closed.", "kieu": k.get("kieu", "loi")}
    m = k.get("mr") or {}
    if m.get("trang_thai") != "opened":
        return {"loi": "This merge request is no longer open."}
    rc, out = gl.close(pid, iid)
    activity.log_event("DONG-MR", m.get("repo", ""), "!%s" % iid, str(m.get("sha", ""))[:8], "rc=%s" % rc)
    activity.log_action("close-mr", activity.write_res(rc, out, "GitLab"), repo=m.get("repo", ""), doi_tuong=m.get("url") or "!%s" % iid, ref=str(m.get("sha", ""))[:8], ghi_chu=m.get("nguon", ""))
    gl.drop_pages()  # gồm delete_buffer("mr") (AC-739: bỏ dòng gọi lặp)
    board.forget(du_an.code(), "gitlab")
    if rc == 0:
        return {"ok": True}
    if "insufficient_scope" in out:
        return {"loi": "This GitLab token cannot close merge requests. Use a token with the api scope in Setup. Nothing was closed."}
    e = runner.classify(rc, out, "GitLab", write=True)
    return {"loi": e["loi"] if e["kieu"] == "khong_ro" else e["loi"] + " Nothing was closed.", "kieu": e["kieu"]}


def _service(m: dict) -> str:
    """AC-697 (F5, F5b): tên ghi Activity. Repo link ngoài nhóm GitLab của Project: tên service (service đầu theo thứ tự SERVICES, như
    jenkins_cfm.mr_sources); repo trong nhóm hay không khớp: tên cuối đường (m["repo"]). So đuôi đường có ranh giới «/», không phân biệt hoa thường."""
    path = (m.get("url") or "").split("/-/merge_requests/")[0].lower()
    nhom = (du_an.current().get("gitlab_nhom") or "").strip("/").lower()
    for r in du_an.SERVICES:
        g = du_an.gitlab(r).strip("/").lower()
        if path and g and not (nhom and g.startswith(nhom + "/")) and path.endswith("/" + g):
            return r
    return m.get("repo", "")


def _ready(pid: int, iid: int, sha: str, target: str) -> tuple[dict | None, dict | None]:
    """Đọc lại đúng MR đó và so với điều người dùng đã xem → (hàng, lý do không gửi). Lý do None là gửi được; có cả hai là GitLab còn đang tính, đọc lại được.
    vd MR sạch → (hàng, None); commit đổi → (None, {"loi": "New commits arrived, …"}); checking → (hàng, {"loi": "GitLab cannot merge it yet. …"})"""
    k = gl.mr_rows([(pid, iid)], check=True)  # AC-697 (F1): chỉ đúng MR đó, không đọc cả danh sách
    if read_error(k, "merged"):
        return None, read_error(k, "merged")
    m = next((x for x in k.get("mr", []) if x["pid"] == pid and x["iid"] == iid), None)
    if not m:
        return None, {"loi": "This merge request is no longer open."}
    if m.get("loi"):
        return None, {"loi": "Jig could not read this merge request from GitLab, so nothing was merged."}
    if not m["sha"] or not m["dich"]:  # thiếu một trong hai thì không có gì để so với điều người dùng đã xem
        return None, {"loi": "Jig could not read the commit or target branch of this merge request, so nothing was merged."}
    if str(target).strip() != m["dich"]:
        return None, {"loi": f"The target branch is now {m['dich']}, so nothing was merged. Review it again."}
    if m["sha"] != sha:
        return None, {"loi": "New commits arrived, so nothing was merged. Review it again."}
    if m["nhap"]:
        return None, {"loi": "This merge request is a draft, so nothing was merged."}
    if m["xung_dot"]:
        return None, {"loi": "This merge request has conflicts, so nothing was merged."}
    if pipeline_block(m):
        return None, {"loi": pipeline_block(m)}
    if not m.get("quyen_gop"):
        return None, {"loi": "GitLab does not let your account merge this merge request."}
    if m.get("gop") != "mergeable":
        return m if m.get("gop") in board.CHECKING else None, {"loi": "GitLab cannot merge it yet. " + MERGE_REASON.get(m.get("gop") or "", f"Status: {m.get('gop') or 'unknown'}.")}
    return m, None


def merge(pid: int, iid: int, sha: str, target: str) -> dict:
    """GHI: Merge đúng một MR sau hộp xác nhận (D-16). target là nhánh đích trang đã hiện trong hộp; đọc lại MR ngay trước khi gửi.
    AC-786: GitLab còn đang tính trạng thái merge thì đọc lại tới khoảng 10 giây, mỗi lượt kiểm lại từ đầu; hết hạn thì không gửi."""
    t0 = time.monotonic()
    for wait in (*RECHECK_S, None):
        m, refuse = _ready(pid, iid, sha, target)
        if not refuse:
            break
        if not m or wait is None or time.monotonic() - t0 + wait > RECHECK_MAX_S:
            return refuse
        time.sleep(wait)
    rc, out = runner.run("mr-gop", str(pid), str(iid), sha, limit=90)
    ten = _service(m)
    activity.log_event("GOP-MR", ten, "!%s" % iid, f"{m['nguon']}->{m['dich']}", sha[:8], "rc=%s" % rc)
    activity.log_action("merge-mr", activity.write_res(rc, out, "GitLab"), repo=ten, doi_tuong=m.get("url") or "!%s" % iid, ref=sha[:8], ghi_chu=f"{m['nguon']} -> {m['dich']}")
    gl.drop_pages()  # AC-697 (F2, E-W2): mọi rc; mr-opened/merged/closed, mr, mr-xem-* của Project của yêu cầu
    board.forget(du_an.code(), "gitlab")
    if rc == 0:
        return {"ok": True, "ten": f"{ten} !{iid}", "dich": m["dich"]}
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

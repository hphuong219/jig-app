"""Màn GitLab (FR-215, man/git): merge và close MR, đánh rc-tag. MR đọc qua nguon/gitlab, bảng build SIT qua nguon/jenkins; không gọi mã của màn khác.
AC-748: sau mọi ghi MR, gl.drop_pages() bỏ đệm và tăng gl.drop_gen(mã Project); Waiting tự so thế hệ đó để đọc lại GitLab."""

from __future__ import annotations

import json
import re
import secrets
import time

import du_an
from cau import activity, codes, config, owner, runner
from nguon.gitlab import client as gl
from nguon.jenkins import client as jk

REPO_MAX = 20
RC_TAG = re.compile(r"^(v(\d+\.\d+\.\d+))-rc-(\d+)$")


VERSION = re.compile(r"^v\d+\.\d+\.\d+$")


REF_TAG = re.compile(r"^[A-Za-z0-9][\w./-]{0,100}$")
tag_plans = owner.Plans()


tag_lock = owner.JobLock("Tags")


def read_error(k: dict, write_jobs: str) -> dict | None:
    """Đọc lại lúc POST mà lỗi thì nói lỗi đọc, không nói mục đã hết chờ (FR-36)."""
    return {"loi": f"{k['loi']} Nothing was {write_jobs}.", "kieu": k.get("kieu", "loi")} if k.get("loi") else None


MERGE_REASON = {  # detailed_merge_status của GitLab → câu cho người đọc
    "not_approved": "It still needs approval.", "ci_must_pass": "The pipeline must pass first.", "ci_still_running": "The pipeline is still running.",
    "conflict": "It has conflicts.", "draft_status": "It is a draft.", "discussions_not_resolved": "It has unresolved threads.", "need_rebase": "It needs a rebase.",
    "blocked_status": "Another merge request blocks it.", "requested_changes": "A reviewer requested changes.", "not_open": "It is no longer open.",
    "checking": "GitLab is still checking it. Refresh in a moment.", "unchecked": "GitLab is still checking it. Refresh in a moment.",
    "preparing": "GitLab is still checking it. Refresh in a moment.", "approvals_syncing": "GitLab is still checking it. Refresh in a moment.",
}


def opt(v) -> bool | None:
    """Công tắc của hộp Merge: True, False; None (thiếu: lời gọi của trang 1.22) là giữ cài đặt của MR. Trang Midnight luôn gửi giá trị (D-04)."""
    return v if isinstance(v, bool) else None


def merge_mr(pid: int, iid: int, sha: str, type_target: str, confirm_code: str, squash: bool | None = None, delete: bool | None = None, seen=None) -> dict:
    """GHI: người dùng bấm Merge cho đúng một MR, gõ tên nhánh đích và mã xác nhận. Jig không tự merge.
    Đọc lại MR ngay trước khi gửi: đúng commit đã xem, không nháp, không xung đột, GitLab nói merge được và người dùng có quyền.
    seen (AC-787): nhãn pipeline trang đang hiện; pipeline xấu đi so với nó thì không gửi. None (trang 1.22) thì không so."""
    refuse = codes.check_code(confirm_code)
    if refuse:
        return {"loi": refuse, "giu": True}
    k = gl.mr_rows([(pid, iid)])  # AC-504
    if read_error(k, "merged"):
        return read_error(k, "merged")
    m = next((x for x in k.get("mr", []) if x["pid"] == pid and x["iid"] == iid), None)
    if m and not m.get("loi") and type_target.strip() != m["dich"]:
        return {"loi": f"Type the target branch {m['dich']} to merge.", "giu": True}
    r = merge_one(k, pid, iid, sha, squash, delete, seen, type_target.strip())
    r.pop("tam", None)
    return r


MERGE_MAX = 20
MERGE_WAIT_S = 10  # AC-787: mỗi MR trong lô chờ GitLab tính xong trạng thái merge tối đa chừng này giây (đọc lại sau 0,5, 1, rồi mỗi 2 giây)
MERGE_LOT_S = 40  # AC-787: quá chừng này giây kể từ lúc nhận lô thì không bắt đầu MR mới; MR đang dở làm nốt, nên lời gọi xong trong khoảng một phút
MERGE_TEMP = {"checking", "unchecked", "preparing", "approvals_syncing"}  # detailed_merge_status còn đang tính; như gl_cmd.py MERGE_CHUA_XONG


def merge_many(item: list, type_target: str, confirm_code: str, gone=lambda: False) -> dict:
    """GHI: người dùng tick nhiều MR rồi bấm Merge selected, gõ các nhánh đích và mã xác nhận một lần.
    Merge lần lượt theo thứ tự trên trang, mỗi MR đúng commit đã xem và qua đủ kiểm tra của gop_mot; MR đầu tiên hỏng thì dừng, các MR sau không gửi.
    AC-787: lượt đọc đầu để kiểm nhánh đích và dùng cho MR thứ nhất; từ MR thứ hai, đọc lại đúng MR đó ngay trước khi gửi.
    dich của từng mục là nhánh đích hộp đã hiện cho MR đó; thiếu (lời gọi 1.22) thì lấy của lượt đọc đầu, lúc kiểm chuỗi người dùng gõ; cả hai đều không có thì không gửi.
    GitLab còn đang tính trạng thái merge (MERGE_TEMP) thì chờ và đọc lại, mỗi lượt so lại từ đầu; quá MERGE_WAIT_S thì dừng lô, giữ đúng thứ tự.
    Hết MERGE_LOT_S (trả het_gio, không phải lỗi) hay gone() báo trang đã đi thì không bắt đầu MR mới. vd 20 MR, hết giờ sau 12 → 12 ok, 8 bo, het_gio True"""
    begin = time.monotonic()
    items, done, opts, shown = [], set(), {}, {}
    for x in item:
        c = (int(x["pid"]), int(x["iid"]))
        if c not in done:
            done.add(c)
            items.append((*c, str(x["sha"])))
            opts[c] = (opt(x.get("squash")), opt(x.get("xoa_nhanh")), x.get("pipeline"))  # giá trị gửi theo từng mục; trang Midnight gửi một bộ cho cả lô (D-04), thiếu thì giữ cài đặt của MR
            shown[c] = x.get("dich") if isinstance(x.get("dich"), str) else ""
    if not 1 <= len(items) <= MERGE_MAX:
        return {"loi": f"Tick between 1 and {MERGE_MAX} merge requests."}
    refuse = codes.check_code(confirm_code)
    if refuse:
        return {"loi": refuse, "giu": True}
    k = gl.mr_rows([(p, i) for p, i, _ in items])  # AC-504
    if read_error(k, "merged"):
        return read_error(k, "merged")
    by_key = {(x["pid"], x["iid"]): x for x in k.get("mr", []) if not x.get("loi")}
    need = ", ".join(sorted({by_key[(p, i)]["dich"] for p, i, _ in items if (p, i) in by_key}))
    if need and type_target.strip() != need:
        return {"loi": f"Type {need} to merge.", "giu": True}
    res, correct, late = [], False, False
    for p, i, sha in items:
        name = f"{by_key[(p, i)]['repo']} !{i}" if (p, i) in by_key else f"!{i}"
        late = late or not correct and (time.monotonic() - begin >= MERGE_LOT_S or gone())
        if correct or late:
            res.append({"ten": name, "pid": p, "iid": i, "bo": True, "loi": "Not sent yet." if late else "Not sent, because an earlier merge failed."})
            continue
        target = shown[(p, i)] or by_key.get((p, i), {}).get("dich") or ""  # rỗng: không biết nhánh đã xác nhận, merge_one từ chối
        if res:
            k = gl.mr_rows([(p, i)])
        start, pause = time.monotonic(), 0.5
        while True:
            r = read_error(k, "merged") or merge_one(k, p, i, sha, *opts[(p, i)], target=target)
            if not r.pop("tam", False) or gone():
                break
            left = MERGE_WAIT_S - (time.monotonic() - start)
            if left <= 0:
                r["loi"] = f"GitLab is still checking this merge request after {MERGE_WAIT_S} seconds, so it was not merged. Refresh in a moment."
                break
            time.sleep(min(pause, left))
            pause = min(pause * 2, 2)
            k = gl.mr_rows([(p, i)])
        res.append({**r, "ten": name, "pid": p, "iid": i})
        correct = not r.get("ok")
    return {"kq": res, **({"het_gio": True} if late else {})}


PIPE_RANK = {"running": 1, "pending": 1, "failed": 2}  # AC-787: nhãn (pipe_label) nào xấu hơn; passed, none là 0


def pipe_worse(seen, m: dict) -> str:
    """AC-787: câu báo khi pipeline của hàng vừa đọc (label_row) xấu đi so với nhãn trang đang hiện; rỗng là không xấu đi. Không phải luật khoá: MR hiện failed từ đầu vẫn gửi.
    vd ("success", {"pipeline": "failed"}) → "Pipeline is now failed (was passed), so nothing was merged. Review it again."; ("failed", {"pipeline": "failed"}) → "".
    Không biết trang đã hiện gì (seen không phải chuỗi) thì chỉ cho qua khi pipeline không có gì phải nói."""
    now, why = m.get("pipeline") or "", m.get("pipeline_vi")
    lost = {"unread": "Jig cannot read this pipeline now", "unknown": "Pipeline status is not recognized now"}.get(why, "")
    known = isinstance(seen, str)
    if known and (PIPE_RANK.get(now, 0) > PIPE_RANK.get(seen, 0) or lost and seen == "success"):
        was = f"was {seen if seen in PIPE_RANK else 'passed' if seen == 'success' else 'none'}"
    elif not known and (lost or now in PIPE_RANK):
        was = "Jig does not know which status you saw"
    else:
        return ""
    return f"{lost or f'Pipeline is now {now}'} ({was}), so nothing was merged. Review it again."


def merge_one(k: dict, pid: int, iid: int, sha: str, squash: bool | None = None, delete: bool | None = None, seen=None, target: str = "") -> dict:
    """Merge một MR đã đọc trong danh sách k. Mã xác nhận và nhánh đích đã kiểm ở hàm gọi.
    squash, delete (FR-188): None cả hai là lời gọi 1.22 (giữ cài đặt của MR); có giá trị thì gửi squash, should_remove_source_branch qua gl_cmd.py.
    AC-787: seen là nhãn pipeline trang đang hiện, target là nhánh đích đã xác nhận: thiếu thì không gửi, như khi thiếu sha.
    Từ chối sau khi đọc được MR thì kèm "mr", hàng vừa đọc, để trang cập nhật; "tam" là GitLab còn đang tính, hàm gọi quyết định chờ hay thôi (rồi bỏ khoá này)."""
    m = next((x for x in k.get("mr", []) if x["pid"] == pid and x["iid"] == iid), None)
    if not m:
        return {"loi": "This merge request is no longer open."}
    if m.get("loi"):
        return {"loi": "Jig could not read this merge request from GitLab, so nothing was merged."}
    fresh = label_row(dict(m))
    worse = pipe_worse(seen, fresh)
    if not sha:
        return {"loi": "Jig does not know which commit you reviewed, so nothing was merged. Refresh and review it again.", "mr": fresh}
    if m["sha"] != sha or worse and isinstance(seen, str):
        gl.drop_pages()  # bảng, ngăn kéo đọc lại không được mang bản cũ về
        return {"loi": worse if m["sha"] == sha else "New commits arrived, so nothing was merged. Review it again.", "mr": fresh}
    if not target:
        return {"loi": "Jig does not know which target branch you confirmed, so nothing was merged. Review it again.", "mr": fresh}
    if m["dich"] != target:
        return {"loi": f"The target branch is now {m['dich']}, so nothing was merged. Review it again.", "mr": fresh}
    if m["nhap"]:
        return {"loi": "This merge request is a draft, so nothing was merged.", "mr": fresh}
    if m["xung_dot"]:
        return {"loi": "This merge request has conflicts, so nothing was merged.", "mr": fresh}
    if not m.get("quyen_gop"):
        return {"loi": "GitLab does not let your account merge this merge request.", "mr": fresh}
    if m.get("gop") != "mergeable":
        return {"loi": "GitLab cannot merge it yet. " + MERGE_REASON.get(m.get("gop") or "", f"Status: {m.get('gop') or 'unknown'}."), "mr": fresh, "tam": m.get("gop") in MERGE_TEMP}
    if worse:  # không biết trang đã hiện chữ nào: chỉ hỏi tới khi GitLab cho merge, trước đó lý do của GitLab rõ hơn
        return {"loi": worse, "mr": fresh}
    if squash is None and delete is None:
        rc, out = runner.run("mr-gop", str(pid), str(iid), sha, limit=90)
    else:
        rc, out = gl.accept_mr(pid, iid, sha, squash, delete)
    how = "".join(x for x, v in ((" squash", squash), (" delete-branch", delete)) if v)
    activity.log_event("GOP-MR", m["repo"], "!%s" % iid, f"{m['nguon']}->{m['dich']}", sha[:8], "rc=%s" % rc)
    activity.log_action("merge-mr", activity.write_res(rc, out, "GitLab"), repo=m["repo"], doi_tuong=m.get("url") or "!%s" % iid, ref=sha[:8], ghi_chu=f"{m['nguon']} -> {m['dich']}{how}")
    gl.drop_pages()  # AC-748: mọi rc; tăng gl.drop_gen của Project, Waiting đọc lại GitLab
    if rc == 0:
        return {"ok": True, "ten": f"{m['repo']} !{iid}", "dich": m["dich"]}
    if "insufficient_scope" in out:
        return {"loi": "This GitLab token cannot merge. Use a token with the api scope in Setup."}
    if "GitLab 409" in out:
        return {"loi": "New commits arrived, so nothing was merged. Review it again."}
    if "GitLab 405" in out or "GitLab 406" in out or "GitLab 422" in out:
        return {"loi": "GitLab refused to merge it: it is not mergeable right now (approvals, pipeline, conflicts or branch rules). This request did not merge it. Refresh to see its state on GitLab.", "url": m["url"]}
    if "GitLab 401" in out or "GitLab 403" in out:
        return {"loi": "GitLab does not let your account merge this merge request."}
    k = runner.classify(rc, out, "GitLab", write=True)
    return {"loi": k["loi"] if k["kieu"] == "khong_ro" else k["loi"] + " Nothing was merged.", "kieu": k["kieu"], "url": m["url"]}


def suggest_tag(repo: str) -> dict:
    if repo not in config.SERVICES:
        return {"loi": "This repo is not in the current project."}
    def fetch():
        rc, out = runner.run("tags", repo, "-n", "15", limit=60)
        if rc != 0:
            return {"tag": [], **runner.classify(rc, out, "GitLab")}  # có loi: runner.memo không đệm (AC-508)
        return {"tag": [{"ten": d.split()[0], "sha": d.split()[1]} for d in out.splitlines() if len(d.split()) >= 2 and not d.startswith(("❌", "["))]}
    return runner.memo(f"tags-{repo}", 60, fetch)  # AC-508 (FR-272): đệm 60 s theo (Project, repo); khoá có mã Project qua counter_lock


def tag_error(rc: int, out: str) -> str:
    k = runner.classify(rc, out, "GitLab", write=True)
    if k["kieu"] == "tu_choi" and k["loi"].endswith("(HTTP 400)."):
        return "GitLab refused this tag (HTTP 400). It may already exist."
    return k["loi"] if k["kieu"] == "khong_ro" else k["loi"] + " The tag was not created."


def next_tag(tag: list[dict], version_str: str) -> tuple[str, str] | None:
    """(phiên bản, tag rc kế tiếp). Bỏ trống phiên bản thì nối chuỗi rc mới nhất; chuỗi đó đã có tag chính thức thì nâng patch."""
    version_count = lambda v: tuple(int(x) for x in v[1:].split("."))
    rc = [(version_count(m.group(1)), int(m.group(3)), m.group(1)) for t in tag if (m := RC_TAG.match(t["ten"]))]
    official = [version_count(t["ten"]) for t in tag if VERSION.match(t["ten"])]
    if not version_str:
        high = max([r[0] for r in rc] + official, default=None)
        if high is None:
            return None
        version_str = "v%d.%d.%d" % (high[0], high[1], high[2] + 1) if high in official else "v%d.%d.%d" % high
    number = [n for _, n, v in rc if v == version_str]
    return version_str, f"{version_str}-rc-{max(number, default=0) + 1}"


def build_tag(version_str: str, line: list[dict]) -> dict:
    """Kế hoạch đánh rc-tag. Bỏ trống ref thì lấy commit của build SIT mới nhất, vì gate UAT đòi sha đó SUCCESS hoặc UNSTABLE trên SIT."""
    if version_str and not VERSION.match(version_str):
        return {"loi": "Version must look like v1.2.3."}
    items = [{"repo": str(d.get("repo")), "ref": str(d.get("ref") or "").strip()} for d in line]
    if not items or len(items) > REPO_MAX or any(d["repo"] not in config.SERVICES for d in items):
        return {"loi": "Select repos of the current project."}
    if any(d["ref"] and not REF_TAG.match(d["ref"]) for d in items):
        return {"loi": "Invalid ref."}
    low = du_an.envs_low()  # AC-424 (D-80): env thấp đầu, không bao giờ PROD; Project chỉ có PROD → không có build thấp, ref rơi về "main"
    k = jk.status_table(True, low[0]) if low else {"bang": {}}  # chỉ đọc env thấp đầu: Jenkins PROD từ chối không làm hỏng Build tag list
    if "bang" not in k:
        return {"loi": "Could not read builds from Jenkins: " + str(k.get("loi"))[:200]}
    sit = {d["repo"]: (k["bang"].get(d["repo"], {}).get(low[0]) if low else None) or {} for d in items}
    ask = [{"repo": d["repo"], "ref": d["ref"] or sit[d["repo"]].get("sha") or "main"} for d in items]
    rc, out = runner.run("tag-xem", json.dumps(ask), limit=120)
    if rc != 0:
        return {"loi": "Could not read GitLab: " + out[-200:]}
    gl, found = json.loads(out), []
    for d, h in zip(items, ask):
        r, b = d["repo"], sit[d["repo"]]
        g, c = gl[r], gl[r]["commit"]
        out_line = {"repo": r, "ref": h["ref"], "canh_bao": []}
        found.append(out_line)
        next_one = next_tag(g["tag"], version_str)
        if not c or not next_one:
            out_line["loi"] = "Commit not found." if not c else "Repo has no rc-tag yet. Enter a version."
            continue
        ver, name = next_one
        if ver in {t["ten"] for t in g["tag"]}:
            out_line["loi"] = f"{ver} already has a release tag. Enter a higher version."
            continue
        on_commit = [t["ten"] for t in g["tag"] if t["id"] == c["id"]]
        out_line.update(ten=name, id=c["id"], sha=c["sha"], tieu_de=c["tieu_de"][:80])
        if on_commit:
            out_line["canh_bao"].append("Commit already tagged " + ", ".join(on_commit[:3]))
        if not b.get("sha") or not c["id"].startswith(b["sha"]):
            out_line["canh_bao"].append("Not the latest SIT build, the UAT gate may block it")
        elif b.get("kq") not in jk.GATE_PASS:
            out_line["canh_bao"].append(f"SIT build {b.get('kq') or 'still running'}, the UAT gate will block it")
    valid = [d for d in found if "ten" in d]
    if not valid:
        return {"dong": found}
    code = secrets.token_urlsafe(16)
    tag_plans[code] = {"dong": valid, "het": time.time() + config.PLAN_TTL}
    return {"ma": code, "dong": found}


def run_tag(code: str, confirm: str, confirm_code: str) -> dict:
    foreign = tag_plans.refusal(code)
    if foreign:
        return foreign
    job_plan = tag_plans.get(code)
    if not job_plan or job_plan["het"] < time.time():
        tag_plans.pop(code, None)
        return {"loi": "List expired or already used. Build it again."}
    if confirm != "TAG":
        return {"loi": "Type TAG to confirm.", "giu": True}
    refuse = codes.check_code(confirm_code)
    if refuse:
        return {"loi": refuse, "giu": True}
    if not tag_plans.pop(code, None):  # dùng một lần
        return {"loi": "List already used. Build it again."}
    if not tag_lock.acquire(blocking=False):
        return {"loi": tag_lock.busy("Tagging is already running")}
    try:
        found = []
        for d in job_plan["dong"]:
            rc, out = runner.run("tao-tag", d["repo"], d["ten"], d["id"], f"Release: {d['repo']} {d['ten']}", limit=60)
            activity.log_event("TAG", d["repo"], d["ten"], d["sha"], "rc=%s" % rc)
            activity.log_action("tag", activity.write_res(rc, out, "GitLab"), repo=d["repo"], ref=f"{d['ten']} {d['sha']}")
            found.append({"repo": d["repo"], "ten": d["ten"], "sha": d["sha"], "ok": rc == 0, "loi": "" if rc == 0 else tag_error(rc, out)})
            runner.delete_buffer(f"tags-{d['repo']}")  # AC-508: tag vừa đổi (hay «already exists» = đệm đã cũ) thì lần đọc sau đọc lạnh
        return {"dong": found}
    finally:
        tag_lock.release()


# ── Màn GitLab Midnight (FR-186 đến FR-190) ──
STATES = gl.STATES

# D-06, D-36: badge pipeline dùng đúng tập nhãn của prototype (screens/git.js PIPE: success «passed», failed, running, pending; còn lại «none»).
# Trạng thái head_pipeline của GitLab ngoài tập ánh xạ về nhãn gần nhất: chưa chạy xong mà còn chờ (created, waiting_for_resource, preparing,
# scheduled, manual, waiting_for_callback, canceling) là pending; dừng mà không qua (canceled) là failed; skipped không chạy job nào là none. Trạng thái lạ: none.
PIPE_LABEL = {"success": "success", "failed": "failed", "running": "running", "pending": "pending",
              "created": "pending", "waiting_for_resource": "pending", "preparing": "pending", "scheduled": "pending", "manual": "pending",
              "waiting_for_callback": "pending", "canceling": "pending",
              "canceled": "failed", "skipped": ""}


def pipe_label(status) -> str:
    return PIPE_LABEL.get(str(status or ""), "")


def pipe_why(status) -> str:
    """AC-790: vì sao nhãn là none, cho hộp Merge ghi rõ; rỗng là không có pipeline (hay nhãn khác none).
    vd None → "unread" (không đọc được); "skipped" → "skipped"; "xyz" → "unknown"; "" → ""; "failed" → "" """
    if status is None:
        return "unread"
    return "skipped" if status == "skipped" else "unknown" if status and status not in PIPE_LABEL else ""


def label_row(m):
    """Một hàng MR của gl_cmd.py (hay None): pipeline theo tập của prototype (D-06); pipeline_vi (AC-790) chỉ có khi pipe_why có chữ."""
    if isinstance(m, dict) and "pipeline" in m:
        why = pipe_why(m["pipeline"])
        m["pipeline"] = pipe_label(m["pipeline"])
        if why:
            m["pipeline_vi"] = why
    return m


def pipelines(asked: str) -> dict:
    """AC-790: đọc lại chi tiết các MR mà bảng hiện none, cho hộp Merge: bảng đọc gộp không phân biệt được «không có pipeline» với «không đọc được».
    vd "5:1,5:2" → {"mr": [{"pid": 5, "iid": 1, "sha": "…", "pipeline": "", "pipeline_vi": "unread"}, …]}; MR không còn mở hay ngoài Project thì không có hàng"""
    pairs = asked.split(",")
    if len(pairs) > MERGE_MAX or not all(re.fullmatch(r"[0-9]{1,12}:[0-9]{1,12}", x) for x in pairs):
        return {"mr": [], "loi": "Invalid merge request.", "kieu": "tu_choi"}
    k = gl.mr_rows([tuple(int(n) for n in x.split(":")) for x in pairs])
    if k.get("loi"):
        return {"mr": [], "loi": k["loi"], "kieu": k.get("kieu", "loi")}
    keep = ("pid", "iid", "sha", "pipeline", "pipeline_vi", "loi")
    return {"mr": [{x: m[x] for x in keep if x in m} for m in (label_row(dict(m)) for m in k.get("mr", []))]}


def mr_page(state: str, new: bool) -> dict:
    """FR-186: Open, Merged, Closed của nhóm GitLab của Project (Needs my approval, Mine là lọc của Open ở trang). Pipeline theo D-06."""
    if new:
        gl.drop_details()  # AC-347: Refresh của bảng cũng làm ngăn kéo đọc lại
    k = dict(gl.mr_page(state if state in STATES else "opened", new))
    k["mr"] = [label_row(dict(m)) for m in k.get("mr") or []]  # bản chép: không sửa bản đệm của nguon/gitlab
    return k


def not_in_project(k: dict) -> bool:
    return k.get("kieu") == "tu_choi" and "404" in str(k.get("loi"))


def mr_detail(pid: int, iid: int, pl: int = 0) -> dict:
    """FR-190: ngăn kéo. Phần đọc lỗi (người duyệt, tệp, chặng pipeline) thành câu riêng ở loi_phan; MR ngoài Project thì nói vậy.
    AC-695: pl là id pipeline của hàng (0 là không có), để job đọc cùng vòng với chi tiết."""
    k = dict(gl.mr_detail(pid, iid, pl=pl))  # bản chép: không sửa bản đệm 60 giây (AC-347)
    if k.get("loi"):
        return {"loi": "This merge request is not in this project." if not_in_project(k) else k["loi"], "kieu": k.get("kieu", "loi")}
    k["loi_phan"] = {p: runner.classify(1, v, "GitLab")["loi"] for p, v in (k.get("loi_phan") or {}).items()}
    k["mr"] = label_row(dict(k["mr"])) if isinstance(k.get("mr"), dict) else k.get("mr")
    return k


def current_mr(pid: int, iid: int, what: str, read=None) -> tuple[dict | None, dict | None]:
    """Đọc lại một MR ngay trước khi ghi (FR-36): (hàng, None) hay (None, lỗi). read: hàm đọc (mặc định gl.mr_row; Close dùng gl.mr_close_row, AC-694)."""
    k = (read or gl.mr_row)(pid, iid)
    if k.get("loi"):
        if not_in_project(k):
            return None, {"loi": "This merge request is not in this project."}
        return None, {"loi": f"{k['loi']} Nothing was {what}.", "kieu": k.get("kieu", "loi")}
    m = label_row(k.get("mr") or {})
    if m.get("trang_thai") != "opened":
        return None, {"loi": "This merge request is no longer open.", "mr": m}
    return m, None


def write_error(rc: int, out: str, m: dict, what: str) -> dict:
    if "insufficient_scope" in out:
        return {"loi": f"This GitLab token cannot change merge requests. Use a token with the api scope in Setup. Nothing was {what}."}
    k = runner.classify(rc, out, "GitLab", write=True)
    return {"loi": k["loi"] if k["kieu"] == "khong_ro" else f"{k['loi']} Nothing was {what}.", "kieu": k["kieu"], "url": m.get("url") or ""}


def close_mr(pid: int, iid: int) -> dict:
    """GHI (FR-189): đóng MR trên GitLab (state_event=close), không merge, nhánh nguồn giữ nguyên. Sau hộp danger trên trang; Activity ghi một dòng.
    GitLab từ chối vì quyền thì câu 1.22 cho GitLab 403 (L2)."""
    m, err = current_mr(pid, iid, "closed", gl.mr_close_row)  # AC-694: chỉ đọc chi tiết, không approvals
    if err:
        return err
    rc, out = gl.close(pid, iid)
    activity.log_event("DONG-MR", m["repo"], "!%s" % iid, m["sha"][:8], "rc=%s" % rc)
    activity.log_action("close-mr", activity.write_res(rc, out, "GitLab"), repo=m["repo"], doi_tuong=m.get("url") or "!%s" % iid, ref=m["sha"][:8], ghi_chu=m["nguon"])
    gl.drop_pages()  # AC-748: mọi rc; tăng gl.drop_gen của Project, Waiting đọc lại GitLab
    if rc != 0:
        return write_error(rc, out, m, "closed")
    return {"ok": True}


def repos() -> dict:
    """Repo của Project cho tab Tags (FR-191), theo thứ tự chữ; nhom: nhóm repo của Project (repo → nhóm) cho nút chọn theo nhóm (D-19, Q-M4)."""
    return {"repo": sorted(config.SERVICES), "nhom": {r: str(config.SERVICES[r] or "") for r in sorted(config.SERVICES)}}

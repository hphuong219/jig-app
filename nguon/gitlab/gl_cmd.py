#!/usr/bin/env python3
"""nguon/gitlab/gl_cmd.py — lệnh GitLab của màn GitLab Midnight (FR-186 đến FR-190). Chạy TRONG TIẾN TRÌNH CON (cầu gọi qua nguon.gitlab.client.run),
token chỉ ở đây như jenkins_cfm.py. Dùng skill jenkins (J.GitLab, J.http) và du_an qua jenkins_cfm: đường đầy đủ của repo, nhóm GitLab của Project.
Không câu chữ giao diện: lỗi in một dòng `JIG_LOI <kiểu> <mã>` (đọc) hay `GitLab <mã>: …` (ghi), cầu đổi thành câu.

Đọc:  mr-ds <opened|merged|closed>   danh sách MR của nhóm (hay từng repo) kèm pipeline, người duyệt, thread chưa xong, note jig check (MARK)
      mr-mot <pid> <iid>             một MR (cùng khuôn hàng), chỉ khi MR thuộc Project
      mr-xem <pid> <iid>             chi tiết cho ngăn kéo: mô tả, người duyệt, tệp đổi (+/−), chặng pipeline thật (job), note MARK
Ghi:  mr-bo-duyet <pid> <iid>        POST …/unapprove (FR-187)
      mr-dong <pid> <iid>            PUT …/merge_requests/:iid state_event=close (FR-189)
      mr-gop <pid> <iid> <sha> <squash 1|0|-> <xoá nhánh 1|0|->   PUT …/merge kèm sha, squash, should_remove_source_branch (FR-188; - là giữ cài đặt của MR)
"""
import json
import re
import sys
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[0] = str(ROOT)  # không để thư mục nguon/gitlab che module gốc
import jenkins_cfm as JC  # noqa: E402  (đặt GITLAB_URL theo Setup, nạp skill, du_an theo JIG_DU_AN)

J, P = JC.J, JC.P
MARK = "<!-- jig-check:new-env-variables -->"  # jig_mr.py MARK (tests kiểm hai chuỗi bằng nhau)
MARK_ROW = re.compile(r"^\|\s*([^|`]+?)\s*\|\s*`([^`]+)`\s*\|\s*([^|]*?)\s*\|\s*(?:yes|no)\s*\|\s*$", re.M)
LIST_MAX = {"opened": 100, "merged": 20, "closed": 20}  # Merged, Closed: 20 MR mới nhất trong DAYS ngày (FR-186, §7)
DAYS = 30
JOBS_MAX = 100
FILES_MAX = 100


def base() -> str:
    return J.cfg_url("GITLAB_URL").rstrip("/")


def under(url: str) -> str:
    """Chỉ đưa link nằm dưới GITLAB_URL của Setup lên trang."""
    return url if url and url.startswith(base() + "/") else ""


def allowed_paths() -> tuple[str, set]:
    group = (P.current().get("gitlab_nhom") or "").strip("/")
    return group, {P.gitlab(r) for r in JC.SERVICES if P.gitlab(r)}


def in_project(full_ref: str) -> bool:
    """MR thuộc Project: đường project nằm trong nhóm GitLab của Project, hay là repo có link của Project."""
    path = full_ref.split("!")[0]
    group, repos = allowed_paths()
    return bool(path) and (path in repos or bool(group) and path.startswith(group + "/"))


def mark(discussions) -> dict | None:
    """Note của jig_mr.py (MARK): biến env mới và env còn thiếu. None khi không có note. xong: note nói không còn thiếu (bảng đã gỡ)."""
    for d in discussions or []:
        for n in d.get("notes") or []:
            body = str(n.get("body") or "")
            if MARK in body:
                rows = MARK_ROW.findall(body)
                return {"bien": sorted({r[1] for r in rows}), "thieu": sorted({e.strip().upper() for r in rows for e in r[2].split(",") if e.strip()}), "xong": not rows}
    return None


def open_threads(discussions) -> int:
    return sum(1 for d in discussions or [] if any(n.get("resolvable") and not n.get("resolved") for n in d.get("notes") or []))


def repo_of(m: dict, r: str) -> str:
    return r or ((m.get("references") or {}).get("full") or "").split("!")[0].rsplit("/", 1)[-1] or str(m.get("project_id"))


def row(gl, m: dict, r: str = "", detail: dict | None = None) -> dict:
    """Một hàng của bảng MR. Chi tiết (pipeline, trạng thái merge, quyền) và /approvals đọc riêng; MR đang mở đọc thêm discussions (thread, note MARK).
    Đọc chi tiết lỗi thì vẫn có hàng nhưng không cho duyệt, không cho merge (như jenkins_cfm.mr_one)."""
    a = m.get("author") or {}
    found = {"pid": m["project_id"], "repo": repo_of(m, r), "iid": m["iid"], "tieu_de": m.get("title") or "", "url": under(m.get("web_url") or ""), "sha": m.get("sha") or "",
             "nguon": m.get("source_branch") or "", "dich": m.get("target_branch") or "", "tac_gia": a.get("name") or "", "tac_gia_user": a.get("username") or "",
             "luc": m.get("updated_at") or "", "nhap": bool(m.get("draft") or m.get("work_in_progress")), "xung_dot": bool(m.get("has_conflicts")),
             "trang_thai": m.get("state") or "", "squash": bool(m.get("squash")), "xoa_nhanh": bool(m.get("force_remove_source_branch")), "thread": 0, "env": None}
    path = f"projects/{int(m['project_id'])}/merge_requests/{int(m['iid'])}"
    try:
        ct = detail if detail is not None else (gl.get(path) or {})
        ap = gl.get(path + "/approvals") or {}
    except J.HttpError as e:
        return {**found, "pipeline": "", "nguoi_duyet": [], "nguoi_duyet_user": [], "can": 0, "da_duyet": False, "duoc": False, "gop": "", "quyen_gop": False, "loi": e.code}
    by = [x.get("user") or {} for x in ap.get("approved_by") or []]
    found.update(pipeline=(ct.get("head_pipeline") or {}).get("status") or "", nguoi_duyet=[u.get("name") or u.get("username") or "" for u in by],
                 nguoi_duyet_user=[u.get("username") or "" for u in by], can=ap.get("approvals_required") or 0, da_duyet=bool(ap.get("user_has_approved")),
                 duoc=ap.get("user_can_approve"), gop=ct.get("detailed_merge_status") or ct.get("merge_status") or "", quyen_gop=bool((ct.get("user") or {}).get("can_merge")),
                 squash=bool(ct.get("squash", m.get("squash"))), xoa_nhanh=bool(ct.get("force_remove_source_branch", m.get("force_remove_source_branch"))))
    if found["trang_thai"] == "opened":
        try:
            ds = gl.get(path + "/discussions?per_page=100") or []
            found.update(thread=open_threads(ds), env=mark(ds))
        except J.HttpError:
            found["loi_thread"] = True  # không đọc được thread: hàng vẫn có, không bịa số 0 cho lý do khoá
    return found


def since(days: int) -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - days * 86400))


def mr_list(state: str) -> dict:
    """MR theo trạng thái của cả nhóm GitLab của Project (Project cũ chưa có nhóm: từng repo có link). Mỗi nguồn lỗi ghi riêng."""
    if state not in LIST_MAX:
        raise SystemExit("JIG_LOI tu_choi 400")
    gl = J.GitLab()
    group, repos = allowed_paths()
    flt = f"state={state}&scope=all&order_by=updated_at&sort=desc&per_page={LIST_MAX[state]}" + ("" if state == "opened" else f"&updated_after={since(DAYS)}")
    with_link = [r for r in JC.SERVICES if P.gitlab(r)]
    source = [(group, "", f"groups/{J.enc(group)}/merge_requests?{flt}")] if group else [(r, r, f"projects/{JC.du_an(r)}/merge_requests?{flt}") for r in with_link]

    def read(item):
        name, r, path = item
        try:
            return name, r, gl.get(path) or [], None
        except J.HttpError as e:
            return name, r, [], e.code

    with ThreadPoolExecutor(6) as tp:
        res = list(tp.map(read, source))
        rows = list(tp.map(lambda x: row(gl, *x), [(m, r) for _, r, items, _ in res for m in items]))
    try:
        u = gl.get("user") or {}
        me = {"user": u.get("username") or "", "ten": u.get("name") or ""}
    except J.HttpError:
        me = None
    return {"mr": sorted(rows, key=lambda m: m["luc"], reverse=True), "nhom": group, "trang_thai": state, "toi": me,
            "nhom_url": f"{base()}/groups/{group}/-/merge_requests" if group else "",
            "loi_repo": {**{t: c for t, _, _, c in res if c is not None}, **{m["repo"]: m["loi"] for m in rows if "loi" in m}},
            "khong_link": [] if group else [r for r in JC.SERVICES if r not in with_link], "day": [t for t, _, items, _ in res if len(items) >= LIST_MAX[state]]}


def one(gl, pid: int, iid: int) -> dict:
    ct = gl.get(f"projects/{int(pid)}/merge_requests/{int(iid)}") or {}
    if not in_project((ct.get("references") or {}).get("full") or ""):
        raise J.HttpError(404, "not in project")
    return ct


def mr_one(pid: int, iid: int) -> dict:
    gl = J.GitLab()
    ct = one(gl, pid, iid)
    return {"mr": row(gl, ct, "", ct)}


def diff_count(diff: str) -> tuple[int, int]:
    add = sum(1 for x in diff.splitlines() if x.startswith("+") and not x.startswith("+++"))
    rem = sum(1 for x in diff.splitlines() if x.startswith("-") and not x.startswith("---"))
    return add, rem


STAGE_STATE = {"success": "ok", "failed": "err", "running": "run"}


def stages(jobs: list) -> list:
    """Chặng thật của pipeline (M-G5): stage theo thứ tự job đầu tiên của nó; failed nếu có job hỏng (không tính allow_failure), running nếu có job chạy, ok khi mọi job xong."""
    order, by = [], {}
    for j in sorted(jobs, key=lambda x: x.get("id") or 0):
        s = j.get("stage") or "?"
        if s not in by:
            order.append(s)
            by[s] = []
        by[s].append(j)
    out = []
    for s in order:
        st = [j.get("status") for j in by[s]]
        if any(x == "failed" for j, x in zip(by[s], st) if not j.get("allow_failure")):
            v = "failed"
        elif any(x == "running" for x in st):
            v = "running"
        elif all(x in ("success", "skipped", "manual") or (x == "failed") for x in st):
            v = "success"
        else:
            v = st[0] or ""
        out.append({"ten": s, "tt": STAGE_STATE.get(v, ""), "trang_thai": v, "job": len(by[s])})
    return out


def mr_view(pid: int, iid: int) -> dict:
    """Ngăn kéo (FR-190). Mỗi phần đọc lỗi ghi riêng ở loi_phan, phần khác vẫn hiện."""
    gl = J.GitLab()
    ct = one(gl, pid, iid)
    path = f"projects/{int(pid)}/merge_requests/{int(iid)}"
    out = {"mr": row(gl, ct, "", ct), "mo_ta": (ct.get("description") or "")[:4000], "nguoi_duyet": [], "tep": [], "tep_cat": False, "chang": [], "pipeline_url": "", "loi_phan": {}}
    try:
        ap = gl.get(path + "/approvals") or {}
        out["nguoi_duyet"] = [{"ten": (x.get("user") or {}).get("name") or "", "user": (x.get("user") or {}).get("username") or ""} for x in ap.get("approved_by") or []]
    except J.HttpError as e:
        out["loi_phan"]["nguoi_duyet"] = JC.error_kind(e)
    try:
        try:
            files = gl.get(path + f"/diffs?per_page={FILES_MAX}") or []
        except J.HttpError as e:
            if e.code != 404:
                raise
            files = (gl.get(path + "/changes") or {}).get("changes") or []  # GitLab cũ hơn 15.7 chưa có /diffs
        for f in files[:FILES_MAX]:
            a, d = diff_count(f.get("diff") or "")
            out["tep"].append({"duong": f.get("new_path") or f.get("old_path") or "", "them": a, "bot": d})
        out["tep_cat"] = len(files) >= FILES_MAX
    except J.HttpError as e:
        out["loi_phan"]["tep"] = JC.error_kind(e)
    hp = ct.get("head_pipeline") or {}
    if hp.get("id"):
        out["pipeline_url"] = under(hp.get("web_url") or "")
        try:
            out["chang"] = stages(gl.get(f"projects/{int(pid)}/pipelines/{int(hp['id'])}/jobs?per_page={JOBS_MAX}") or [])
        except J.HttpError as e:
            out["loi_phan"]["chang"] = JC.error_kind(e)
    return out


def write(method: str, path: str, form: dict, timeout: int = 60) -> None:
    """GHI: chỉ chạy sau khi người dùng xác nhận trên trang. Lỗi in `GitLab <mã>: …` rồi thoát 1 (cầu phân loại)."""
    gl = J.GitLab()
    try:
        code, _, body = J.http(method, f"{base()}/api/v4/{path}", {"PRIVATE-TOKEN": gl._tok, "Content-Type": "application/x-www-form-urlencoded"},
                               urllib.parse.urlencode(form).encode(), timeout=timeout)
    except J.HttpError as e:
        print(f"GitLab {e.code}: {str(e.body)[:200]}")
        sys.exit(1)
    if not 200 <= code < 300:
        print(f"GitLab {code}")
        sys.exit(1)
    try:
        d = json.loads(body or b"{}")
    except ValueError:
        d = {}
    print("OK " + json.dumps({"state": (d.get("state") or "") if isinstance(d, dict) else ""}))


def flag(v: str) -> str | None:
    return {"1": "true", "0": "false"}.get(v)


def main() -> None:
    a = sys.argv[1:]
    cmd = a[0] if a else ""
    if cmd == "mr-ds":
        print(json.dumps(mr_list(a[1] if len(a) > 1 else "opened")))
    elif cmd == "mr-mot":
        print(json.dumps(mr_one(int(a[1]), int(a[2]))))
    elif cmd == "mr-xem":
        print(json.dumps(mr_view(int(a[1]), int(a[2]))))
    elif cmd == "mr-bo-duyet":
        write("POST", f"projects/{int(a[1])}/merge_requests/{int(a[2])}/unapprove", {}, 30)
    elif cmd == "mr-dong":
        write("PUT", f"projects/{int(a[1])}/merge_requests/{int(a[2])}", {"state_event": "close"}, 30)
    elif cmd == "mr-gop":
        form = {"sha": a[3]}
        for k, v in (("squash", a[4] if len(a) > 4 else "-"), ("should_remove_source_branch", a[5] if len(a) > 5 else "-")):
            if flag(v):
                form[k] = flag(v)
        write("PUT", f"projects/{int(a[1])}/merge_requests/{int(a[2])}/merge", form, 60)
    else:
        print("JIG_LOI tu_choi 400", file=sys.stderr)
        sys.exit(2)


READS = {"mr-ds", "mr-mot", "mr-xem"}

if __name__ == "__main__":
    try:
        main()
    except (J.HttpError, OSError, JC.WrongCluster) as e:
        if sys.argv[1:2] and sys.argv[1] in READS:
            print(JC.error_kind(e), file=sys.stderr)
            sys.exit(1)
        print(f"GitLab {getattr(e, 'code', 0)}: {str(getattr(e, 'body', e))[:200]}")
        sys.exit(1)

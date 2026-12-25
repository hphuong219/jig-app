#!/usr/bin/env python3
"""nguon/gitlab/gl_cmd.py — lệnh GitLab của màn GitLab Midnight (FR-186 đến FR-190). Chạy TRONG TIẾN TRÌNH CON (cầu gọi qua nguon.gitlab.client.run),
token chỉ ở đây như jenkins_cfm.py. Dùng skill jenkins (J.GitLab, J.http) và du_an qua jenkins_cfm: đường đầy đủ của repo, nhóm GitLab của Project.
Không câu chữ giao diện: lỗi in một dòng `JIG_LOI <kiểu> <mã>` (đọc) hay `GitLab <mã>: …` (ghi), cầu đổi thành câu.

Đọc:  mr-ds <opened|merged|closed>   danh sách MR của nhóm (hay từng repo) kèm pipeline, người duyệt, thread chưa xong, note jig check (MARK)
      mr-mot <pid> <iid>             một MR (cùng khuôn hàng), chỉ khi MR thuộc Project
      mr-mot --dong <pid> <iid>      AC-694: một MR cho Close, chỉ đọc chi tiết (không approvals, không discussions); khuôn {mr: hàng}
      mr-mot [--kiem] <pid:iid> …    AC-504: đúng các MR đã tick, đọc song song; {"mr": [hàng], "loi_repo": {}} như mr-ds. MR 404, ngoài Project hay không còn mở
                                     thì không có hàng; đọc chi tiết lỗi khác thì hàng rút gọn {pid, iid, repo: "", loi}. --kiem: kiểm trước khi ghi, không đọc discussions
      mr-xem <pid> <iid> [pl]        chi tiết cho ngăn kéo: mô tả, người duyệt, tệp đổi (+/−), chặng pipeline thật (job), note MARK
Ghi:  mr-dong <pid> <iid>            PUT …/merge_requests/:iid state_event=close (FR-189)
      mr-gop <pid> <iid> <sha> <squash 1|0|-> <xoá nhánh 1|0|->   PUT …/merge kèm sha, squash, should_remove_source_branch (FR-188; - là giữ cài đặt của MR)
"""
import json
import re
import sys
import time

T0 = time.monotonic()  # AC-346: doc_gop.ms đo từ lúc nạp tệp (sau khi Python khởi động)
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[0] = str(ROOT)  # không để thư mục nguon/gitlab che module gốc
import jenkins_cfm as JC  # noqa: E402  (đặt GITLAB_URL theo Setup, nạp skill, du_an theo JIG_DU_AN)
from nguon.gitlab import phien  # noqa: E402  (AC-346: giữ kết nối trong một lượt đọc)

J, P = JC.J, JC.P
MARK = "<!-- jig-check:new-env-variables -->"  # jig_mr.py MARK (tests kiểm hai chuỗi bằng nhau)
MARK_ROW = re.compile(r"^\|\s*([^|`]+?)\s*\|\s*`([^`]+)`\s*\|\s*([^|]*?)\s*\|\s*(?:yes|no)\s*\|\s*$", re.M)
LIST_MAX = {"opened": 100, "merged": 20, "closed": 20}  # Merged, Closed: 20 MR mới nhất trong DAYS ngày (FR-186, §7)
DAYS = 30
JOBS_MAX = 100
FILES_MAX = 100
POOL = 8  # luồng đọc song song; mỗi luồng giữ một kết nối (phien.py)


def base() -> str:
    return J.cfg_url("GITLAB_URL").rstrip("/")


def under(url: str) -> str:
    """Chỉ đưa link nằm dưới GITLAB_URL của Setup lên trang."""
    return url if url and url.startswith(base() + "/") else ""


def allowed_paths() -> tuple[str, set]:
    group = (P.current().get("gitlab_nhom") or "").strip("/")
    return group, {P.gitlab(r) for r in JC.SERVICES if P.gitlab(r)}


def in_project(full_ref: str) -> bool:
    """MR thuộc Project: đường project nằm trong nhóm GitLab của Project, hay là repo có link của Project (kể cả repo nằm ngoài nhóm).
    AC-558 (FR-291): so không phân biệt hoa thường, cùng luật «trong nhóm» với JC.mr_sources."""
    path = full_ref.split("!")[0].strip("/").lower()
    group, repos = allowed_paths()
    group = group.lower()
    return bool(path) and (path in {x.strip("/").lower() for x in repos} or bool(group) and path.startswith(group + "/"))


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


def pipe_status(ct: dict) -> str | None:
    """AC-787: trạng thái head pipeline từ CHI TIẾT của một MR; None là không đọc được. GitLab không trả trường head_pipeline khi tài khoản không được xem pipeline
    (docs.gitlab.com/api/merge_requests: «Exposed only if the current user can view pipelines»). Danh sách MR không bao giờ có trường này: đừng gọi với hàng của danh sách.
    vd {"head_pipeline": {"status": "failed"}} → "failed"; {"head_pipeline": None} → "" (MR không có pipeline); {} hay {"head_pipeline": {"id": 9}} → None"""
    if "head_pipeline" not in ct:
        return None
    hp = ct["head_pipeline"]
    return hp.get("status") or None if hp else ""


def row(gl, m: dict, r: str = "", detail: dict | None = None, pre: dict | None = None, threads: bool = True) -> dict:
    """Một hàng của bảng MR. Chi tiết (pipeline, trạng thái merge, quyền) và /approvals đọc riêng; MR đang mở đọc thêm discussions (thread, note MARK).
    Đọc chi tiết lỗi thì vẫn có hàng nhưng không cho duyệt, không cho merge (như jenkins_cfm.mr_one).
    pre (AC-347): kết quả đã đọc song song ở ngăn kéo, khoá "approvals", "discussions" → giá trị hay J.HttpError; có thì không đọc lại.
    threads False (AC-504, kiểm trước khi ghi): không đọc discussions; thread 0, env None không dùng để kiểm."""
    pre = pre or {}

    def got(k: str, path: str):
        if k not in pre:
            return gl.get(path)
        if isinstance(pre[k], J.HttpError):
            raise pre[k]
        return pre[k]
    a = m.get("author") or {}
    found = {"pid": m["project_id"], "repo": repo_of(m, r), "iid": m["iid"], "tieu_de": m.get("title") or "", "url": under(m.get("web_url") or ""), "sha": m.get("sha") or "",
             "nguon": m.get("source_branch") or "", "dich": m.get("target_branch") or "", "tac_gia": a.get("name") or "", "tac_gia_user": a.get("username") or "",
             "luc": m.get("updated_at") or "", "nhap": bool(m.get("draft") or m.get("work_in_progress")), "xung_dot": bool(m.get("has_conflicts")),
             "trang_thai": m.get("state") or "", "squash": bool(m.get("squash")), "xoa_nhanh": bool(m.get("force_remove_source_branch")), "thread": 0, "env": None}
    path = f"projects/{int(m['project_id'])}/merge_requests/{int(m['iid'])}"
    try:
        ct = detail if detail is not None else (gl.get(path) or {})
        ap = got("approvals", path + "/approvals") or {}
    except J.HttpError as e:
        return {**found, "pipeline": "", "pipeline_id": None, "nguoi_duyet": [], "nguoi_duyet_user": [], "can": 0, "da_duyet": False, "duoc": False, "gop": "", "quyen_gop": False, "loi": e.code}
    by = [x.get("user") or {} for x in ap.get("approved_by") or []]
    hp = ct.get("head_pipeline") or {}
    found.update(pipeline=pipe_status(ct), pipeline_id=pl_id(hp.get("id")), nguoi_duyet=[u.get("name") or u.get("username") or "" for u in by],
                 nguoi_duyet_user=[u.get("username") or "" for u in by], can=ap.get("approvals_required") or 0, da_duyet=bool(ap.get("user_has_approved")),
                 duoc=ap.get("user_can_approve"), gop=ct.get("detailed_merge_status") or ct.get("merge_status") or "", quyen_gop=bool((ct.get("user") or {}).get("can_merge")),
                 squash=bool(ct.get("squash", m.get("squash"))), xoa_nhanh=bool(ct.get("force_remove_source_branch", m.get("force_remove_source_branch"))))
    if threads and found["trang_thai"] == "opened":
        try:
            ds = got("discussions", path + "/discussions?per_page=100") or []
            found.update(thread=open_threads(ds), env=mark(ds))
        except J.HttpError:
            found["loi_thread"] = True  # không đọc được thread: hàng vẫn có, không bịa số 0 cho lý do khoá
    return found


def pl_id(v) -> int | None:
    """AC-695 (FR-314, E-G8): id pipeline từ REST (số) hay GraphQL (`gid://gitlab/Ci::Pipeline/123`); chuỗi số cũng nhận. Không phải số dương thì None."""
    if isinstance(v, bool):
        return None
    if isinstance(v, str):
        v = v.rsplit("/", 1)[-1].strip()
        if not v.isdigit():
            return None
    if not isinstance(v, (int, str)):
        return None
    n = int(v)
    return n if n > 0 else None


def since(days: int) -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - days * 86400))


GQL = ("{p}: project(fullPath: ${p}) {{ mergeRequests(iids: ${i}) {{ nodes {{ iid headPipeline {{ id status }} approvedBy {{ nodes {{ username name }} }} approvalsRequired "
       "userPermissions {{ canApprove canMerge }} }} }} }}")


def gql(gl, query: str, var: dict) -> dict:
    """Một lời gọi GraphQL của GitLab (chỉ đọc, cùng token). Trả data; lỗi HTTP hay có errors thì J.HttpError (người gọi đọc lại bằng REST)."""
    code, _, body = J.http("POST", f"{base()}/api/graphql", {"PRIVATE-TOKEN": gl._tok, "Content-Type": "application/json"},
                           json.dumps({"query": query, "variables": var}).encode(), timeout=30)
    try:
        d = json.loads(body or b"null") if 200 <= code < 300 else None
    except ValueError:
        d = None
    if not isinstance(d, dict) or d.get("errors") or not isinstance(d.get("data"), dict):
        raise J.HttpError(code if code >= 300 else 0, "graphql", str((d or {}).get("errors") if isinstance(d, dict) else body)[:300])
    return d["data"]


GQL_PROJ = 6  # project mỗi lời gọi GraphQL: GitLab chặn truy vấn quá max complexity 250 (~35 mỗi project); quá thì chia đôi và hỏi lại


def _gql_part(gl, pairs: list) -> tuple[dict, str]:
    """Một lời gọi GraphQL cho các (đường project, [MR]). Trả ({(pid, iid): (chi tiết, approvals)}, lỗi một dòng hay "")."""
    var, parts = {}, []
    for n, (path, ms) in enumerate(pairs):
        var[f"p{n}"], var[f"i{n}"] = path, [str(int(m["iid"])) for m in ms]
        parts.append(GQL.format(p=f"p{n}", i=f"i{n}"))
    head = ", ".join(f"$p{n}: ID!, $i{n}: [String!]" for n in range(len(pairs)))
    try:
        d = gql(gl, f"query({head}) {{ me: currentUser {{ username }} {' '.join(parts)} }}", var)
    except J.HttpError as e:
        if len(pairs) > 1 and "complexity" in str(e.body):
            h = len(pairs) // 2
            (o1, l1), (o2, l2) = _gql_part(gl, pairs[:h]), _gql_part(gl, pairs[h:])
            return {**o1, **o2}, l1 or l2
        return {}, f"{e.code} {str(e.body)[:200]}"
    me = (d.get("me") or {}).get("username")
    if not me:
        return {}, "no user"  # không xác thực được: GraphQL chỉ trả dữ liệu công khai, không tin
    out = {}
    for n, (path, ms) in enumerate(pairs):
        nodes = {str(x.get("iid")): x for x in (((d.get(f"p{n}") or {}).get("mergeRequests") or {}).get("nodes") or []) if isinstance(x, dict)}
        for m in ms:
            x = nodes.get(str(m["iid"]))
            if x is None:
                continue
            by = [{"user": {"username": u.get("username") or "", "name": u.get("name") or ""}} for u in ((x.get("approvedBy") or {}).get("nodes") or [])]
            perm = x.get("userPermissions") or {}
            hp = x.get("headPipeline") or {}
            st, hid = (hp.get("status") or "").lower(), pl_id(hp.get("id"))
            ct = {**m, "head_pipeline": {"status": st, "id": hid} if st or hid else None, "user": {"can_merge": bool(perm.get("canMerge"))}}
            ap = {"approved_by": by, "approvals_required": x.get("approvalsRequired") or 0, "user_has_approved": any(b["user"]["username"] == me for b in by),
                  "user_can_approve": bool(perm.get("canApprove"))}
            out[(m["project_id"], m["iid"])] = (ct, ap)
    return out, ""


def batch_go(gl, items: list, tp):
    """AC-346 (FR-225), AC-505 (FR-272): danh sách REST có sẵn mọi trường của hàng trừ pipeline, người duyệt, quyền: ba thứ này đọc qua GraphQL,
    GQL_PROJ project mỗi lời gọi. Gửi mọi lời gọi lên tp NGAY (không chờ) và trả hàm lấy kết quả: ({(pid, iid): (chi tiết, approvals)} theo khuôn REST
    cho row(), lỗi GraphQL đầu tiên một dòng hay ""). MR không có trong kết quả (GraphQL lỗi, project không đọc được, GitLab không có trường)
    thì không có khoá: row() đọc REST như cũ."""
    by_path: dict = {}
    for m in items:
        path = ((m.get("references") or {}).get("full") or "").split("!")[0]
        if path:
            by_path.setdefault(path, []).append(m)
    pairs = list(by_path.items())
    fs = [tp.submit(_gql_part, gl, pairs[i:i + GQL_PROJ]) for i in range(0, len(pairs), GQL_PROJ)]

    def take() -> tuple[dict, str]:
        out, loi = {}, ""
        for f in fs:
            o, l = f.result()
            out.update(o)
            loi = loi or l
        return out, loi
    return take


def batch(gl, items: list, tp) -> tuple[dict, str]:
    return batch_go(gl, items, tp)()


# AC-505: GitLab còn đang tính trạng thái merge của MR mở (danh sách có thể cũ hơn chi tiết): MR này đọc chi tiết, approvals REST như trước AC-505
MERGE_CHUA_XONG = {"checking", "unchecked", "preparing", "approvals_syncing"}
GQL_POOL = 2  # AC-505: pool riêng cho GraphQL, không xếp hàng sau discussions trên pool POOL


def gql_ok(m: dict) -> bool:
    """AC-505: MR mở lấy trạng thái merge từ danh sách được (đọc pipeline, người duyệt, quyền qua GraphQL) khi danh sách có detailed_merge_status
    đã tính xong. Thiếu trường (GitLab cũ) hay đang tính: đọc chi tiết REST."""
    st = m.get("detailed_merge_status")
    return m.get("state") != "opened" or bool(st) and st not in MERGE_CHUA_XONG


def mr_list(state: str) -> dict:
    """MR theo trạng thái của cả nhóm GitLab của Project, cộng mỗi repo có link nằm ngoài nhóm một nguồn (FR-291, AC-558: nguồn từ JC.mr_sources);
    Project cũ chưa có nhóm: từng repo có link. Mỗi nguồn lỗi ghi riêng. MR trùng (project_id, iid) giữa các nguồn chỉ giữ một.
    AC-346: /user đọc song song với danh sách; đã merge, đã đóng đọc qua GraphQL vài lời gọi song song (batch).
    AC-505: Open cũng qua GraphQL (trừ MR danh sách báo trạng thái merge chưa tính xong: chi tiết, approvals REST); GraphQL trên pool GQL_POOL riêng,
    gửi ngay khi danh sách về, cùng lúc discussions từng MR mở trên pool POOL."""
    if state not in LIST_MAX:
        raise SystemExit("JIG_LOI tu_choi 400")
    gl = J.GitLab()
    group, repos = allowed_paths()
    flt = f"state={state}&scope=all&order_by=updated_at&sort=desc&per_page={LIST_MAX[state]}" + ("" if state == "opened" else f"&updated_after={since(DAYS)}")
    with_link = [r for r in JC.SERVICES if P.gitlab(r)]
    source = JC.mr_sources(flt)

    def read(item):
        name, r, path = item
        try:
            return name, r, gl.get(path) or [], None
        except J.HttpError as e:
            return name, r, [], e.code

    def who():
        try:
            u = gl.get("user") or {}
            return {"user": u.get("username") or "", "ten": u.get("name") or ""}
        except J.HttpError:
            return None

    def take(path: str, empty):
        try:
            return gl.get(path) or empty
        except J.HttpError as e:
            return e  # row() ném lại (loi_thread), như mr_view
    with ThreadPoolExecutor(POOL) as tp, ThreadPoolExecutor(GQL_POOL) as gq:
        f_me = tp.submit(who)
        t1 = time.monotonic()
        res = list(tp.map(read, source))
        seen, items = set(), []
        for _, r, its, _ in res:
            for m in its:
                if (m.get("project_id"), m.get("iid")) not in seen:  # AC-558: mr_sources không khử trùng (hai repo cùng link một project ngoài nhóm)
                    seen.add((m.get("project_id"), m.get("iid")))
                    items.append((m, r))
        t2 = time.monotonic()
        got_gql = batch_go(gl, [m for m, _ in items if gql_ok(m)], gq)
        mo = [m for m, _ in items if m.get("state") == "opened"]
        bo = {(m["project_id"], m["iid"]) for m in mo if no_notes(m)}  # AC-693: MR không có bình luận thì không đọc discussions
        ds = {(m["project_id"], m["iid"]): tp.submit(take, f"projects/{int(m['project_id'])}/merge_requests/{int(m['iid'])}/discussions?per_page=100", [])
              for m in mo if (m["project_id"], m["iid"]) not in bo}
        ready, gql_loi = got_gql()
        t3 = time.monotonic()

        def one_row(x):
            key = (x[0]["project_id"], x[0]["iid"])
            ct, pre = _pre(ready.get(key))
            if key in ds:
                pre = {**(pre or {}), "discussions": ds[key].result()}
            elif key in bo:
                pre = {**(pre or {}), "discussions": []}  # thiếu khoá thì row() tự gọi discussions
            return row(gl, x[0], x[1], ct, pre)
        rows = list(tp.map(one_row, items))
        me = f_me.result()
    ms = {k: round(v * 1000) for k, v in (("nap", t1 - T0), ("ds", t2 - t1), ("gql", t3 - t2), ("hang", time.monotonic() - t3))}
    return {"mr": sorted(rows, key=lambda m: m["luc"], reverse=True), "nhom": group, "trang_thai": state, "toi": me,
            "nhom_url": f"{base()}/groups/{group}/-/merge_requests" if group else "",
            "loi_repo": {**{t: c for t, _, _, c in res if c is not None}, **{m["repo"]: m["loi"] for m in rows if "loi" in m}},
            "khong_link": [] if group else [r for r in JC.SERVICES if r not in with_link], "day": [t for t, _, items, _ in res if len(items) >= LIST_MAX[state]],
            "doc_gop": {"mr": len(ready), "bo_ds": len(bo), "ms": ms, **({"loi": gql_loi} if gql_loi else {})}}  # AC-346: số MR đọc qua GraphQL (trang không dùng; để đo, chẩn đoán)


def no_notes(m: dict) -> bool:
    """AC-693: danh sách báo user_notes_count đúng số nguyên 0 (GitLab đếm mọi note không phải system, gồm note MARK và thread).
    Thiếu trường, None, False, "0" thì coi như có thể có bình luận: vẫn đọc discussions."""
    c = m.get("user_notes_count")
    return type(c) is int and c == 0


def _pre(got: tuple | None) -> tuple:
    """(chi tiết, pre) cho row(): có kết quả batch thì không đọc lại chi tiết, approvals."""
    return (None, None) if got is None else (got[0], {"approvals": got[1]})


def one(gl, pid: int, iid: int) -> dict:
    ct = gl.get(f"projects/{int(pid)}/merge_requests/{int(iid)}") or {}
    if not in_project((ct.get("references") or {}).get("full") or ""):
        raise J.HttpError(404, "not in project")
    return ct


def mr_one(pid: int, iid: int) -> dict:
    gl = J.GitLab()
    ct = one(gl, pid, iid)
    return {"mr": row(gl, ct, "", ct)}


def mr_close_row(pid: int, iid: int) -> dict:
    """AC-694 (FR-314): Close chỉ cần trạng thái, repo, sha, nhánh nguồn, url: một GET chi tiết. nguoi_duyet, can, duoc rỗng (trang không đọc, E-G4)."""
    gl = J.GitLab()
    ct = one(gl, pid, iid)
    return {"mr": row(gl, ct, "", ct, {"approvals": {}}, threads=False)}


def mr_rows(pairs: list, check: bool) -> dict:
    """AC-504 (FR-272): Approve, Merge, Merge nhiều kiểm trước và đọc lại đúng các MR đã tick, không đọc cả nhóm.
    Mọi MR và mọi phần của một MR (chi tiết, approvals, discussions khi không check) đọc song song trên một pool. in_project kiểm sau khi có chi tiết;
    approvals, discussions đã đọc của MR ngoài Project bị bỏ (như mr_view). 401 (token bị từ chối) làm cả lệnh lỗi: cầu nói lỗi đọc, không ghi gì."""
    gl = J.GitLab()

    def take(path: str, empty):
        try:
            return gl.get(path) or empty
        except J.HttpError as e:
            return e
    with ThreadPoolExecutor(POOL) as tp:
        jobs = []
        for pid, iid in pairs:
            path = f"projects/{int(pid)}/merge_requests/{int(iid)}"
            jobs.append((int(pid), int(iid), tp.submit(take, path, {}), tp.submit(take, path + "/approvals", {}),
                         None if check else tp.submit(take, path + "/discussions?per_page=100", [])))
        out = []
        for pid, iid, f_ct, f_ap, f_ds in jobs:
            ct = f_ct.result()
            if isinstance(ct, J.HttpError):
                if ct.code == 401:
                    raise ct
                if ct.code != 404:
                    out.append({"pid": pid, "iid": iid, "repo": "", "loi": ct.code})
                continue
            if not in_project((ct.get("references") or {}).get("full") or "") or ct.get("state") != "opened":
                continue
            pre = {"approvals": f_ap.result(), **({} if f_ds is None else {"discussions": f_ds.result()})}
            out.append(row(gl, ct, "", ct, pre, threads=not check))
    return {"mr": out, "loi_repo": {}}  # lỗi theo từng MR nằm ở hàng (loi); loi_repo giữ khuôn mr-ds cho man/git/cau/mr.py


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


def _files(gl, path: str) -> list:
    try:
        return gl.get(path + f"/diffs?per_page={FILES_MAX}") or []
    except J.HttpError as e:
        if e.code != 404:
            raise
        return (gl.get(path + "/changes") or {}).get("changes") or []  # GitLab cũ hơn 15.7 chưa có /diffs


def mr_view(pid: int, iid: int, pl=0) -> dict:
    """Ngăn kéo (FR-190). Mỗi phần đọc lỗi ghi riêng ở loi_phan, phần khác vẫn hiện.
    AC-347 (FR-225): chi tiết, approvals (một lần, dùng cho cả hàng và người duyệt), tệp đổi, discussions đọc song song.
    AC-695 (FR-314): pl là id pipeline của hàng trên bảng; có thì job của pl đọc cùng vòng (5 luồng). Chi tiết về: head pipeline là pl thì dùng kết quả đó;
    khác thì bỏ kết quả pl (kể cả lỗi) và đọc job đúng id ở vòng 2; không có head pipeline thì không job (E-G6). Thiếu pl hay pl ≤ 0: job ở vòng 2 như cũ.
    MR ngoài Project: chi tiết báo 404 như cũ, phần đọc song song bị bỏ, không ra khỏi tiến trình."""
    gl = J.GitLab()
    path = f"projects/{int(pid)}/merge_requests/{int(iid)}"

    def take(f):
        try:
            return f()
        except J.HttpError as e:
            return e

    pl = pl_id(pl) or 0

    def jobs(n: int):
        return take(lambda: gl.get(f"projects/{int(pid)}/pipelines/{int(n)}/jobs?per_page={JOBS_MAX}") or [])

    with ThreadPoolExecutor(5) as tp:
        f_ct = tp.submit(one, gl, pid, iid)
        f_ap = tp.submit(take, lambda: gl.get(path + "/approvals") or {})
        f_tep = tp.submit(take, lambda: _files(gl, path))
        f_ds = tp.submit(take, lambda: gl.get(path + "/discussions?per_page=100") or [])
        f_pl = tp.submit(jobs, pl) if pl else None
        ct = f_ct.result()
        hp = ct.get("head_pipeline") or {}
        hid = pl_id(hp.get("id"))
        f_job = (f_pl if hid == pl else tp.submit(jobs, hid)) if hid else None  # pl lệch head pipeline: kết quả pl bỏ, lỗi của nó không thành loi_phan
        ap, files, ds = f_ap.result(), f_tep.result(), f_ds.result()
        out = {"mr": row(gl, ct, "", ct, {"approvals": ap, "discussions": ds}), "mo_ta": (ct.get("description") or "")[:4000], "nguoi_duyet": [], "tep": [], "tep_cat": False,
               "chang": [], "pipeline_url": "", "loi_phan": {}}
        if isinstance(ap, J.HttpError):
            out["loi_phan"]["nguoi_duyet"] = JC.error_kind(ap)
        else:
            out["nguoi_duyet"] = [{"ten": (x.get("user") or {}).get("name") or "", "user": (x.get("user") or {}).get("username") or ""} for x in ap.get("approved_by") or []]
        if isinstance(files, J.HttpError):
            out["loi_phan"]["tep"] = JC.error_kind(files)
        else:
            for f in files[:FILES_MAX]:
                a, d = diff_count(f.get("diff") or "")
                out["tep"].append({"duong": f.get("new_path") or f.get("old_path") or "", "them": a, "bot": d})
            out["tep_cat"] = len(files) >= FILES_MAX
        if f_job:
            out["pipeline_url"] = under(hp.get("web_url") or "")
            jobs = f_job.result()
            if isinstance(jobs, J.HttpError):
                out["loi_phan"]["chang"] = JC.error_kind(jobs)
            else:
                out["chang"] = stages(jobs)
    return out


def _send(gl, method: str, path: str, form: dict, timeout: int = 60) -> tuple[int, str]:
    """Một lời gọi ghi → (rc, out) như lệnh ghi in ra: (0, `OK {"state": …}`) hay (1, `GitLab <mã>: …`). 3xx không phải là thành công."""
    try:
        code, _, body = J.http(method, f"{base()}/api/v4/{path}", {"PRIVATE-TOKEN": gl._tok, "Content-Type": "application/x-www-form-urlencoded"},
                               urllib.parse.urlencode(form).encode(), timeout=timeout)
    except J.HttpError as e:
        return 1, f"GitLab {e.code}: {str(e.body)[:200]}"
    if not 200 <= code < 300:
        return 1, f"GitLab {code}"
    try:
        d = json.loads(body or b"{}")
    except ValueError:
        d = {}
    return 0, "OK " + json.dumps({"state": (d.get("state") or "") if isinstance(d, dict) else ""})


def write(method: str, path: str, form: dict, timeout: int = 60) -> None:
    """GHI: chỉ chạy sau khi người dùng xác nhận trên trang. Lỗi in `GitLab <mã>: …` rồi thoát 1 (cầu phân loại)."""
    rc, out = _send(J.GitLab(), method, path, form, timeout)
    print(out)
    if rc:
        sys.exit(1)


def flag(v: str) -> str | None:
    return {"1": "true", "0": "false"}.get(v)


def main() -> None:
    a = sys.argv[1:]
    cmd = a[0] if a else ""
    if cmd in READS:
        phien.giu(J)  # AC-346: đọc dùng lại kết nối; lệnh ghi đi J.http của skill như cũ
    if cmd == "mr-ds":
        print(json.dumps(mr_list(a[1] if len(a) > 1 else "opened")))
    elif cmd == "mr-mot" and len(a) > 1 and (a[1] == "--kiem" or ":" in a[1]):
        pairs = [tuple(int(x) for x in v.split(":", 1)) for v in a[1:] if v != "--kiem"]
        print(json.dumps(mr_rows(pairs, "--kiem" in a[1:2])))
    elif cmd == "mr-mot" and a[1:2] == ["--dong"]:
        if len(a) != 4 or not all(x.isdigit() for x in a[2:4]):
            print("JIG_LOI tu_choi 400", file=sys.stderr)
            sys.exit(2)
        print(json.dumps(mr_close_row(int(a[2]), int(a[3]))))
    elif cmd == "mr-mot":
        print(json.dumps(mr_one(int(a[1]), int(a[2]))))
    elif cmd == "mr-xem":
        print(json.dumps(mr_view(int(a[1]), int(a[2]), int(a[3]) if len(a) > 3 and a[3].isdigit() else 0)))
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

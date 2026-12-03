"""Skill jenkins GIẢ có trạng thái cho tests/e2e_git_midnight_wk.sh (màn GitLab Midnight, FR-186 đến FR-191). Tệp này được chép thành
<DEVOPS_TOOL_HOME>/.skills/jenkins/scripts/jenkins.py của cầu thử; jenkins_cfm.py và nguon/gitlab/gl_cmd.py thật nạp nó như skill thật.

- GitLab giả: trạng thái ở tệp JSON (E2E_GL): MR (mở, đã merge, đã đóng), người duyệt, tệp đổi, job pipeline, commit và tag của repo.
  GET trả theo đường của API v4; ghi (approve, unapprove, merge, close, tạo tag) đổi trạng thái thật trong tệp, nên đọc lại thấy kết quả,
  và ghi một dòng vào E2E_GL_GHI (phương thức, đường, form; không token).
- detailed_merge_status tính lại sau mỗi lần ghi: draft, conflict, pipeline chưa qua, thiếu approval; còn lại mergeable.
- Không mạng, không Keychain, không Jenkins: findjobs rỗng; bảng build SIT do vỏ jk.py của kịch bản trả.
Không có value, token thật hay mã xác nhận ở đây.
"""
import fcntl
import json
import os
import urllib.parse

ME = {"username": "khoalv", "name": "Khoa Le Van"}


class HttpError(Exception):
    def __init__(self, code, url="", body=""):
        super().__init__(f"HTTP {code} {url}")
        self.code, self.url, self.body = code, url, body


def findjobs(*a):
    return []


def glproj(gl, repo):
    return [repo]


def enc(s):
    return urllib.parse.quote(s, safe="")


def cfg_url(key):
    return (os.environ.get(key) or "https://gitlab.gia.invalid").rstrip("/")


def need(k):
    return "khong-that"


def main():
    print("OK")


def _path():
    return os.environ["E2E_GL"]


class _Kho:
    """Khoá tệp trạng thái trong lúc đọc-sửa-ghi (cầu chạy nhiều tiến trình con song song)."""

    def __init__(self, ghi=False):
        self.ghi = ghi

    def __enter__(self):
        self.f = open(_path() + ".lock", "a+")
        fcntl.flock(self.f, fcntl.LOCK_EX if self.ghi else fcntl.LOCK_SH)
        with open(_path()) as g:
            self.d = json.load(g)
        return self.d

    def __exit__(self, *e):
        if self.ghi and not e[0]:
            tmp = _path() + ".tmp"
            with open(tmp, "w") as g:
                json.dump(self.d, g)
            os.replace(tmp, _path())
        fcntl.flock(self.f, fcntl.LOCK_UN)
        self.f.close()


def _status(m, d):
    if m["draft"]:
        return "draft_status"
    if m["has_conflicts"]:
        return "conflict"
    if m["pipe"] != "success":
        return "ci_must_pass"
    if len(d["duyet"].get(str(m["iid"]), [])) < m["need"]:
        return "not_approved"
    return "mergeable"


def _mr(m, d):
    base, path = cfg_url("GITLAB_URL"), d["nhom"] + "/" + m["repo"]
    return {"project_id": m["pid"], "iid": m["iid"], "title": m["title"], "description": m.get("desc", ""), "web_url": f"{base}/{path}/-/merge_requests/{m['iid']}",
            "sha": m["sha"], "source_branch": m["src"], "target_branch": m["tgt"], "author": {"name": d["nguoi"][m["author"]], "username": m["author"]},
            "updated_at": m["upd"], "draft": m["draft"], "has_conflicts": m["has_conflicts"], "state": m["state"], "references": {"full": f"{path}!{m['iid']}"},
            "squash": m["squash"], "force_remove_source_branch": m["del"], "head_pipeline": {"status": m["pipe"], "id": m["iid"] * 10, "web_url": f"{base}/{path}/-/pipelines/{m['iid'] * 10}"},
            "detailed_merge_status": _status(m, d) if m["state"] == "opened" else "not_open", "user": {"can_merge": True}}


def _find(d, pid, iid):
    m = next((x for x in d["mr"] if x["pid"] == int(pid) and x["iid"] == int(iid)), None)
    if not m:
        raise HttpError(404, f"projects/{pid}/merge_requests/{iid}")
    return m


def _approvals(m, d):
    by = d["duyet"].get(str(m["iid"]), [])
    mine = ME["username"] in by
    can = m["can_approve"] and not mine
    return {"approved_by": [{"user": {"username": u, "name": d["nguoi"][u]}} for u in by], "approvals_required": m["need"], "user_has_approved": mine, "user_can_approve": can}


def _repo(d, encoded):
    path = urllib.parse.unquote(encoded)
    r = path.rsplit("/", 1)[-1]
    if path != d["nhom"] + "/" + r or r not in d["repo"]:
        raise HttpError(404, path)
    return r


def _get(path):
    p, _, q = path.partition("?")
    qs = urllib.parse.parse_qs(q)
    with _Kho() as d:
        if p == "user":
            return ME
        if p == f"groups/{enc(d['nhom'])}/merge_requests":
            st = qs.get("state", ["opened"])[0]
            ds = sorted([x for x in d["mr"] if x["state"] == st], key=lambda x: x["upd"], reverse=True)
            return [_mr(x, d) for x in ds][: int(qs.get("per_page", ["100"])[0])]
        parts = p.split("/")
        if parts[0] == "projects" and len(parts) >= 4 and parts[2] == "merge_requests":
            m = _find(d, parts[1], parts[3])
            rest = parts[4:]
            if not rest:
                return _mr(m, d)
            if rest == ["approvals"]:
                return _approvals(m, d)
            if rest == ["discussions"]:
                return d.get("note", {}).get(str(m["iid"]), [])  # note MARK của jig_mr.py (FR-190)
            if rest == ["diffs"]:
                return [{"new_path": f, "old_path": f, "diff": "\n".join(["@@ -1 +1 @@", *["+x"] * a, *["-y"] * b])} for f, a, b in m.get("files", [])]
        if parts[0] == "projects" and len(parts) == 5 and parts[2] == "pipelines" and parts[4] == "jobs":
            m = next((x for x in d["mr"] if x["iid"] * 10 == int(parts[3])), None)
            if not m:
                raise HttpError(404, p)
            return [{"id": i + 1, "stage": s, "status": st, "allow_failure": False} for i, (s, st) in enumerate(m.get("jobs", []))]
        if parts[0] == "projects" and len(parts) >= 4 and parts[2] == "repository":
            r = _repo(d, parts[1])
            if parts[3] == "commits" and len(parts) == 5:
                c = d["commit"].get(r)
                if not c:
                    raise HttpError(404, p)
                return {"id": c, "short_id": c[:8], "title": f"Release candidate of {r}"}
            if parts[3] == "tags" and len(parts) == 4:
                return [{"name": t, "commit": {"id": cid}} for t, cid in d["tag"].get(r, [])]
    raise HttpError(404, path)


def _log(x):
    p = os.environ.get("E2E_GL_GHI")
    if p:
        with open(p, "a") as f:
            f.write(json.dumps(x) + "\n")


class GitLab:
    def __init__(self):
        self._tok = "khong-that"

    def get(self, path):
        return _get(path)


def _gql(data):
    """GraphQL (AC-346): gl_cmd.py đọc pipeline, người duyệt, quyền của MR đã merge, đã đóng một lần cho cả danh sách. Chỉ đọc, không ghi E2E_GL_GHI."""
    v = json.loads(data)["variables"]
    out = {"me": {"username": ME["username"]}}
    with _Kho() as d:
        for k in [k for k in v if k.startswith("p")]:
            nodes = []
            for iid in v["i" + k[1:]]:
                m = next((x for x in d["mr"] if d["nhom"] + "/" + x["repo"] == v[k] and str(x["iid"]) == iid), None)
                if m:
                    ap = _approvals(m, d)
                    nodes.append({"iid": iid, "headPipeline": {"status": m["pipe"].upper()}, "approvalsRequired": ap["approvals_required"],
                                  "approvedBy": {"nodes": [x["user"] for x in ap["approved_by"]]}, "userPermissions": {"canApprove": ap["user_can_approve"], "canMerge": True}})
            out[k] = {"mergeRequests": {"nodes": nodes}}
    return 200, {}, json.dumps({"data": out}).encode()


def http(method, url, headers, data=None, timeout=60):
    if url.endswith("/api/graphql"):
        return _gql(data)
    path = url.split("/api/v4/", 1)[-1]
    form = {k: v[0] for k, v in urllib.parse.parse_qs((data or b"").decode()).items()}
    _log({"m": method, "path": path, "form": form})
    parts = path.split("/")
    with _Kho(ghi=True) as d:
        if parts[0] == "projects" and len(parts) >= 4 and parts[2] == "merge_requests":
            m = _find(d, parts[1], parts[3])
            act = parts[4] if len(parts) > 4 else ""
            by = d["duyet"].setdefault(str(m["iid"]), [])
            if method == "POST" and act == "approve":
                if not m["can_approve"] or ME["username"] in by:
                    raise HttpError(401, url, '{"message":"401 Unauthorized"}')
                if form.get("sha") and form["sha"] != m["sha"]:
                    raise HttpError(409, url, '{"message":"SHA does not match HEAD of source branch"}')
                by.append(ME["username"])
            elif method == "POST" and act == "unapprove":
                if ME["username"] not in by:
                    raise HttpError(404, url, "{}")
                by.remove(ME["username"])
            elif method == "PUT" and act == "merge":
                if m["state"] != "opened" or _status(m, d) != "mergeable":
                    raise HttpError(405, url, '{"message":"405 Method Not Allowed"}')
                if form.get("sha") != m["sha"]:
                    raise HttpError(409, url, '{"message":"SHA does not match HEAD of source branch"}')
                m.update(state="merged", upd="2026-12-01T09:59:00Z", merged_squash=form.get("squash"), merged_del=form.get("should_remove_source_branch"))
            elif method == "PUT" and not act and form.get("state_event") == "close":
                m.update(state="closed", upd="2026-12-01T09:59:30Z")
            else:
                raise HttpError(400, url, "{}")
            return 200, {}, json.dumps({"state": m["state"]}).encode()
        if parts[0] == "projects" and parts[2:4] == ["repository", "tags"] and method == "POST":
            r = _repo(d, parts[1])
            if any(t == form.get("tag_name") for t, _ in d["tag"].get(r, [])):
                raise HttpError(400, url, '{"message":"Tag already exists"}')
            d["tag"].setdefault(r, []).insert(0, [form.get("tag_name"), form.get("ref")])
            return 201, {}, b'{"name": "ok"}'
    raise HttpError(400, url, "{}")

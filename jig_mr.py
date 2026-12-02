#!/usr/bin/env python3
"""jig_mr.py — FR-99: `jig check --gitlab-mr` viết ĐÚNG MỘT bình luận trên MR, liệt kê biến env mã mới đọc mà env nào đó chưa có.

Biến mới = biến mã ở HEAD đọc mà mã ở nhánh đích không đọc (quét cả hai bằng cùng lõi kiem_env; nhánh đích lấy bằng `git archive`).
Env chưa có = env đang kiểm và các env tham chiếu mà tệp secret không đặt biến đó (thiếu key hoặc rỗng). Chỉ tên biến, không value.

Bình luận mang dấu ẩn MARK. Lần sau tìm thấy dấu đó thì sửa (PUT) bình luận cũ, không thêm; nội dung không đổi thì không gọi.
Không có biến mới thiếu và chưa có bình luận thì không viết gì.

Biến môi trường (Jenkins GitLab plugin · GitLab CI · đặt tay):
  MR:       gitlabMergeRequestIid · CI_MERGE_REQUEST_IID · JIG_MR_IID
  project:  gitlabMergeRequestTargetProjectId · CI_MERGE_REQUEST_PROJECT_ID · CI_PROJECT_ID · JIG_GITLAB_PROJECT (số hoặc nhom/repo)
  API:      JIG_GITLAB_URL · CI_API_V4_URL · GITLAB_URL (thêm /api/v4 nếu thiếu)
  token:    JIG_GITLAB_TOKEN · GITLAB_TOKEN · GITLAB_API_TOKEN (gửi trong PRIVATE-TOKEN, không bao giờ in)
  đích:     --base · CI_MERGE_REQUEST_DIFF_BASE_SHA · gitlabTargetBranch · CI_MERGE_REQUEST_TARGET_BRANCH_NAME
"""
from __future__ import annotations

import io
import json
import os
import shutil
import subprocess
import tarfile
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import jig_check as C

MARK = "<!-- jig-check:new-env-variables -->"
TIMEOUT = 20


class MrError(Exception):
    pass


def first(*names: str) -> str:
    return next((os.environ[n].strip() for n in names if os.environ.get(n, "").strip()), "")


def context() -> dict:
    iid = first("JIG_MR_IID", "gitlabMergeRequestIid", "CI_MERGE_REQUEST_IID")
    project = first("JIG_GITLAB_PROJECT", "gitlabMergeRequestTargetProjectId", "CI_MERGE_REQUEST_PROJECT_ID", "CI_PROJECT_ID")
    api = first("JIG_GITLAB_URL", "CI_API_V4_URL", "GITLAB_URL").rstrip("/")
    token = first("JIG_GITLAB_TOKEN", "GITLAB_TOKEN", "GITLAB_API_TOKEN")
    missing = [n for n, v in (("merge request IID", iid), ("project", project), ("GitLab URL", api), ("GitLab token", token)) if not v]
    if missing:
        raise MrError("missing " + ", ".join(missing) + " (see jig_mr.py for the variable names)")
    if not iid.isdigit():
        raise MrError("merge request IID is not a number")
    if not api.startswith(("https://", "http://127.0.0.1", "http://localhost")):
        raise MrError("GitLab URL must be https")
    if not api.endswith("/api/v4"):
        api += "/api/v4"
    return {"api": api, "project": urllib.parse.quote(project, safe=""), "iid": iid, "token": token}


def call(ctx: dict, method: str, path: str, body: dict | None = None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{ctx['api']}/projects/{ctx['project']}/merge_requests/{ctx['iid']}/{path}", data=data, method=method,
                                 headers={"PRIVATE-TOKEN": ctx["token"], "Content-Type": "application/json", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        raise MrError(f"GitLab answered {e.code} to {method} {path.split('?')[0]}") from None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as e:
        raise MrError(f"GitLab not reachable: {type(e).__name__}") from None


def find_note(ctx: dict) -> dict | None:
    page = 1
    while page <= 50:
        notes = call(ctx, "GET", f"notes?per_page=100&page={page}&sort=asc")
        if not isinstance(notes, list):
            raise MrError("GitLab notes answer is not a list")
        hit = next((n for n in notes if MARK in str(n.get("body", ""))), None)
        if hit or len(notes) < 100:
            return hit
        page += 1
    return None


def upsert(ctx: dict, body: str | None) -> str:
    """body None = không còn gì để báo: chỉ sửa bình luận cũ nếu có."""
    note = find_note(ctx)
    if note is None:
        if body is None:
            return "nothing to report, no comment"
        call(ctx, "POST", "notes", {"body": body})
        return "comment added"
    body = body or f"{MARK}\n**jig check** · No new env variables are missing in any checked environment."
    if note.get("body") == body:
        return "comment unchanged"
    call(ctx, "PUT", f"notes/{int(note['id'])}", {"body": body})
    return "comment updated"


def base_ref(a) -> str:
    ref = a.base or first("CI_MERGE_REQUEST_DIFF_BASE_SHA", "gitlabTargetBranch", "CI_MERGE_REQUEST_TARGET_BRANCH_NAME")
    if not ref:
        raise MrError("no target branch: pass --base or set gitlabTargetBranch")
    return ref


def git_base_tree(repo: Path, ref: str, dest: Path) -> None:
    """Mã ở nhánh đích vào dest (git archive, không đổi nhánh làm việc). Thử origin/<ref> trước, rồi <ref>; có merge-base thì lấy merge-base."""
    def git(*args, **kw):
        return subprocess.run(["git", "-C", str(repo), *args], capture_output=True, timeout=120, **kw)
    try:
        sha = ""
        for r in (f"origin/{ref}", ref):
            p = git("merge-base", "HEAD", r)
            if p.returncode == 0:
                sha = p.stdout.decode().strip()
                break
        if not sha:
            raise MrError(f"target '{ref}' not found in the git history (fetch it first)")
        p = git("archive", "--format=tar", sha)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise MrError(f"git failed: {type(e).__name__}") from None
    if p.returncode != 0:
        raise MrError("git archive failed")
    with tarfile.open(fileobj=io.BytesIO(p.stdout)) as tf:
        for m in tf:
            parts = Path(m.name).parts
            if m.isfile() and ".." not in parts and not Path(m.name).is_absolute():
                out = dest / m.name
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(tf.extractfile(m).read())


def new_variables(a, src, head_code: dict) -> dict:
    """{target: [biến mới]} so với nhánh đích."""
    tmp = Path(tempfile.mkdtemp(prefix="jig-mr-base-"))
    try:
        git_base_tree(src.repo, base_ref(a), tmp / "repo")
        base = C.Source(tmp / "repo", a.service or (None if src.full or (src.repo / "srcroot").is_dir() else src.targets[0]))
        try:
            base_code, _ = C.scan_sources([(t, d) for t, d in base.dirs() if t in head_code])
        finally:
            base.close()
    except C.Unmeasurable:
        base_code = {}  # nhánh đích chưa có service này: mọi biến đều mới
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return {t: sorted(head_code[t][0] - (base_code.get(t) or (set(), set()))[0]) for t in head_code}


def rows(new: dict, envs: dict, env_name: str, merge) -> list:
    every = {env_name: envs["env"], **envs["reference"]}
    out = []
    for t, names in sorted(new.items()):
        for n in names:
            absent = [e for e, m in every.items() if not str(((m.get(t) or {}).get(n)) or "").strip()]
            if absent:
                out.append({"service": C.repo_of(t), "bien": n, "thieu_o": sorted(absent), "mac_dinh_trong_ma": n in (merge.default.get(t) or {})})
    return out


def render(found: list, k: dict) -> str | None:
    if not found:
        return None
    lines = [MARK, f"**jig check** · env variables this merge request starts reading that some environment does not have yet",
             f"(checked: {', '.join(e.upper() for e in [k['env']] + k['tham_chieu'])}; commit {k['sha'] or '?'})", "",
             "| Service | Variable | Missing in | Default in code |", "|---|---|---|---|"]
    lines += [f"| {r['service']} | `{r['bien']}` | {', '.join(e.upper() for e in r['thieu_o'])} | {'yes' if r['mac_dinh_trong_ma'] else 'no'} |" for r in found]
    lines += ["", "Add the variable to each listed environment (Jig → Fill secrets) before this reaches it. Values are never shown here."]
    return "\n".join(lines)


def run(a, k: dict, src, merge, envs: dict) -> dict:
    ctx = context()
    code, _ = C.scan_sources(src.dirs())
    found = rows(new_variables(a, src, code), envs, k["env"], merge)
    return {"ket_qua": upsert(ctx, render(found, k)), "bien_moi": found}

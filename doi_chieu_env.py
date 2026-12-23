#!/usr/bin/env python3
"""doi_chieu_env.py — kéo mã 12 service từ GitLab, tìm mọi biến env mã đọc, so với tệp secret. Chạy TRÊN MAC, cầu nối gọi.

Vào (stdin JSON): {"env", "tep", "ra", "tham_chieu": {env: tệp}, "ref": {repo: [ref thử lần lượt]}}.
Ra: tệp `ra`, chỉ có tên biến và số đếm, không có value. stderr: từng bước để trang hiện tiến độ.

Mỗi repo boundary tự mang `shared/`, nên mã được đặt lại theo khuôn srcroot/ rồi quét từng repo riêng bằng kiem_env.py:
`shared/` của repo nào chỉ tính cho repo đó. Kéo bằng GitLab archive qua GitLab của skill jenkins (token nằm trong tiến trình),
theo đúng commit, chỉ giữ tệp mã. Mã đã kéo nằm ở ~/.cache/fa-cau/nguon/<repo>@<sha>, 14 ngày không dùng thì xoá.
"""
from __future__ import annotations

import io
import json
import os
import re
import shutil
import sys
import tarfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import to_chuc  # noqa: E402
from jig_cfg import ROOT, SKILLS  # noqa: E402

to_chuc.export_env()  # GitLab của Setup (FR-84), skill đọc biến trước devops.env

sys.path.insert(0, str(SKILLS / "jenkins/scripts"))
import jenkins as J  # noqa: E402
import kiem_env as K  # noqa: E402
import jig_check as C  # noqa: E402  lõi quét và so dùng chung với `jig check` (FR-97)
from devops_cau import SERVICES  # noqa: E402

SOURCE = Path(os.environ.get("CAU_NGUON", "~/.cache/fa-cau/nguon")).expanduser()
GITLAB_GROUP = "aehtechx/agentic-development/classforme/classforme-viper"
CODE_EXTS = {".go", ".ts", ".tsx", ".js", ".mjs", ".cjs"}
KEEP_DAYS = 14
POOL = 8  # D-126: GitLab ≤ 8 lời gọi đồng thời (AC-704)


def step(s: str) -> None:
    print(s, file=sys.stderr, flush=True)


target_of = C.target_of


def extract(body: bytes, repo: str, target: Path) -> None:
    t = target_of(repo)
    _ = K.GO.get(t) or K.WEB[t]  # repo lạ thì KeyError trước khi ghi gì, như trước
    tmp = target.with_name(target.name + ".tam")
    shutil.rmtree(tmp, ignore_errors=True)
    with tarfile.open(fileobj=io.BytesIO(body), mode="r:gz") as tf:
        for m in tf:
            part = m.name.split("/")[1:]  # bỏ thư mục <repo>-<sha>/ của archive
            if not m.isfile() or not part or ".." in part or "node_modules" in part or Path(m.name).suffix not in CODE_EXTS:
                continue
            found = tmp / C.layout_path(t, tuple(part))
            found.parent.mkdir(parents=True, exist_ok=True)
            found.write_bytes(tf.extractfile(m).read())
    (tmp / "srcroot").mkdir(parents=True, exist_ok=True)
    tmp.rename(target)


def pull(gl, repo: str, trial: list[str]) -> dict:
    du_an = J.enc(f"{GITLAB_GROUP}/{SERVICES[repo]}/{repo}")
    for ref in trial:
        try:
            c = gl.get(f"projects/{du_an}/repository/commits/{J.enc(ref)}")
        except J.HttpError as e:
            if e.code == 404:
                continue
            raise
        target = SOURCE / f"{repo}@{c['short_id']}"
        if not target.is_dir():
            _, _, body = J.http("GET", f"{J.cfg_url('GITLAB_URL')}/api/v4/projects/{du_an}/repository/archive.tar.gz?sha={c['id']}",
                                {"PRIVATE-TOKEN": gl._tok}, timeout=120)
            extract(body, repo, target)
        os.utime(target)
        step(f"Code ready: {repo} @ {ref}")
        return {"repo": repo, "ref": ref, "sha": c["short_id"], "luc": c.get("committed_date", "")[:10], "doi_ref": ref != trial[0], "dir": target}
    return {"repo": repo, "loi": "No ref found: " + ", ".join(trial)}


# ---- FR-142: Project khác ClassForMe (khuôn node, web). Mã kéo theo repos[r].gitlab của Project, đọc bằng doc_env_node.py, so bằng cùng kiem_env.check ----
KEEP_NODE = re.compile(r"(^|/)(package\.json|\.env(\.[\w-]+)*\.(example|sample|template|dist))$")


def extract_node(body: bytes, target: Path) -> None:
    """Giữ tệp mã JS/TS, package.json và tệp mẫu env (chỉ để đọc tên); bỏ node_modules, .env thật. Không đặt theo khuôn srcroot/."""
    tmp = target.with_name(target.name + ".tam")
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir(parents=True)
    with tarfile.open(fileobj=io.BytesIO(body), mode="r:gz") as tf:
        for m in tf:
            part = m.name.split("/")[1:]
            rel = "/".join(part)
            if not m.isfile() or not part or ".." in part or "node_modules" in part or not (Path(m.name).suffix in CODE_EXTS | {".jsx", ".mts", ".cts"} or KEEP_NODE.search(rel)):
                continue
            found = tmp.joinpath(*part)
            found.parent.mkdir(parents=True, exist_ok=True)
            found.write_bytes(tf.extractfile(m).read())
    tmp.rename(target)


def pull_node(gl, repo: str, path: str, trial: list[str], project: str) -> dict:
    pid = J.enc(path)
    for ref in trial:
        try:
            c = gl.get(f"projects/{pid}/repository/commits/{J.enc(ref)}")
        except J.HttpError as e:
            if e.code == 404:
                continue
            raise
        target = SOURCE / project / f"{repo}@{c['short_id']}"
        if not target.is_dir():
            target.parent.mkdir(parents=True, exist_ok=True)
            _, _, body = J.http("GET", f"{J.cfg_url('GITLAB_URL')}/api/v4/projects/{pid}/repository/archive.tar.gz?sha={c['id']}",
                                {"PRIVATE-TOKEN": gl._tok}, timeout=120)
            extract_node(body, target)
        os.utime(target)
        step(f"Code ready: {repo} @ {ref}")
        return {"repo": repo, "ref": ref, "sha": c["short_id"], "luc": c.get("committed_date", "")[:10], "doi_ref": ref != trial[0], "dir": target}
    return {"repo": repo, "loi": "No ref found: " + ", ".join(trial)}


def skill_dung(repo: str) -> str:
    """AC-740 (S-7): loi của repo khi skill Jenkins dừng (die → SystemExit); câu thật của die() đã ra stderr của tiến trình."""
    return f"The Jenkins skill stopped while reading {repo}."


def main_node(v: dict, gl) -> dict:
    import doc_env_node as N
    import khuon_env as KE

    khuon, project = v["khuon"], v.get("du_an") or "khac"
    repos = khuon.get("repos") or {}

    def one(item):
        repo, trial = item
        try:
            return pull_node(gl, repo, (v.get("gitlab") or {}).get(repo) or "", trial, project)
        except SystemExit:  # AC-740 (S-7): die() của skill chỉ hỏng repo đó; str(SystemExit(1)) là "1" → câu đọc được
            return {"repo": repo, "loi": skill_dung(repo)}
        except (J.HttpError, OSError, tarfile.TarError, KeyError) as e:  # D-130
            return {"repo": repo, "loi": str(e)[:200]}

    step("Pulling code from GitLab")
    with ThreadPoolExecutor(POOL) as ex:
        source = list(ex.map(one, v["ref"].items()))
    step("Reading env variables in Node code")
    ban = {n["repo"]: KE.tu_node(N.doc(n["dir"]), n["repo"], (repos.get(n["repo"]) or {}).get("khuon") or "node") for n in source if "loi" not in n}
    code, merge, outside = KE.vao_kiem(ban, khuon.get("nguon_ngoai") or ())
    step("Comparing with the secret file")
    K.HIDDEN_VALUE = True
    e = K.read_env(v["tep"])
    reference = {k: K.read_env(p) for k, p in v["tham_chieu"].items()}
    import contextlib
    with contextlib.redirect_stdout(io.StringIO()):
        res, _ = K.check(v["env"], e, reference, code, set(), outside, merge)
    cross, absent = res.pop("_kiem_cheo"), res.pop("_vang_key")
    res = {t: KE.hau_kiem(x, ban[t]) for t, x in res.items()}
    for n in source:
        n.pop("dir", None)
        n["nhan"] = KE.NHAN_REPO.get((repos.get(n["repo"]) or {}).get("muc"), "")
    nguon = {n["repo"]: {k: x for k, x in n.items() if k != "repo"} for n in source}
    for r, x in repos.items():  # repo không so (trống, chưa hỗ trợ): ghi nhãn, không tính lỗi (Phương 26/11 câu 7)
        if r not in nguon:
            nguon[r] = {"nhan": "repo_trong" if x.get("trong") else "khong_so", "ly_do": x.get("ly_do", "")}
    ghi_chu = []
    if v["env"] in ("preprod", "prod"):  # Phương 26/11 câu 4
        ghi_chu.append(f"{v['env'].upper()} has no manifest layer for this project: Jig compares with the code and .env.example only.")
    if outside:
        ghi_chu.append("Supplied outside the secret file (prefixes in du-an.json): " + ", ".join(khuon.get("nguon_ngoai") or []) + ".")
    return {"env": v["env"], "tep": Path(v["tep"]).name, "luc": time.strftime("%Y-%m-%d %H:%M"), "che_do": v.get("che_do"), "khuon": "node",
            "nguon": nguon, "dich": res, "vang_key": absent, "kiem_cheo": cross, "khong_co_ma": sorted(set(e) - set(code) - set(repos)), "ghi_chu": ghi_chu,
            "dong": {r: b["dong"][:20] for r, b in ban.items() if b["dong"]}}


def clean_old() -> None:
    limit = time.time() - KEEP_DAYS * 86400
    for p in [*SOURCE.glob("*@*"), *SOURCE.glob("*/*@*")]:
        if p.is_dir() and p.stat().st_mtime < limit:
            shutil.rmtree(p, ignore_errors=True)


def main() -> None:
    v = json.load(sys.stdin)
    SOURCE.mkdir(parents=True, exist_ok=True)
    gl = J.GitLab()
    if (v.get("khuon") or {}).get("kieu", "cfm") != "cfm":  # FR-142: Project khác ClassForMe
        Path(v["ra"]).write_text(json.dumps(main_node(v, gl), ensure_ascii=False), encoding="utf-8")
        clean_old()
        return

    def one(item):
        try:
            return pull(gl, *item)
        except SystemExit:  # AC-740 (S-7): die() của skill chỉ hỏng repo đó; str(SystemExit(1)) là "1" → câu đọc được
            return {"repo": item[0], "loi": skill_dung(item[0])}
        except (J.HttpError, OSError, tarfile.TarError, KeyError) as e:  # D-130
            return {"repo": item[0], "loi": str(e)[:200]}

    step("Pulling code from GitLab")
    with ThreadPoolExecutor(POOL) as ex:
        source = list(ex.map(one, v["ref"].items()))

    step("Scanning env variables in code")
    code, merge = C.scan_sources([(target_of(n["repo"]), n["dir"]) for n in source if "loi" not in n])

    step("Comparing with the secret file")
    e = K.read_env(v["tep"])
    reference = {k: K.read_env(p) for k, p in v["tham_chieu"].items()}
    res, cross, absent = C.compare(v["env"], e, reference, code, merge)
    for n in source:
        n.pop("dir", None)
    found = {"env": v["env"], "tep": Path(v["tep"]).name, "luc": time.strftime("%Y-%m-%d %H:%M"), "che_do": v.get("che_do"),
          "nguon": {n["repo"]: {k: x for k, x in n.items() if k != "repo"} for n in source},
          "dich": {next(r for r in SERVICES if target_of(r) == t): x for t, x in res.items()},
          "vang_key": [next(r for r in SERVICES if target_of(r) == t) for t in absent], "kiem_cheo": cross,
          "khong_co_ma": sorted(set(e) - set(code))}
    Path(v["ra"]).write_text(json.dumps(found, ensure_ascii=False), encoding="utf-8")
    clean_old()


if __name__ == "__main__":
    main()

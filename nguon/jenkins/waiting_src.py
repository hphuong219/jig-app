"""Đọc cho màn Waiting ở nguồn Jenkins, GitLab (FR-174 đến FR-178): chạy nguon/jenkins/waiting_read.py trong tiến trình con như cau.runner.run
chạy jenkins_cfm.py, Project nêu đích danh qua JIG_DU_AN (owner.child_env). Token chỉ ở tiến trình con. Câu lỗi do cầu phân loại (runner.classify).

Hàm công khai: read(project, which) → dict, handled(project, urls) → dict, run(*params, limit, project) → (rc, out) (test thay được).
Tệp mới của màn Waiting (luật chia mã: màn không làm chủ nguồn thì chỉ tạo tệp mới trong nguồn)."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import cai_dat

from cau import config, owner, runner
from nguon.jenkins import client

SCRIPT = Path(__file__).resolve().with_name("waiting_read.py")


def run(*params: str, limit: int = 120, project: str = "", new: bool = False) -> tuple[int, str]:
    if not (config.SKILLS / "jenkins/scripts/jenkins.py").is_file():
        return 127, config.MISSING_SKILL
    try:
        r = subprocess.run([sys.executable, str(SCRIPT), *params], capture_output=True, text=True, timeout=limit, cwd=str(config.ROOT),
                           env=owner.child_env(project, **({"JIG_KIEM_LAI": "1"} if new else {})))
    except subprocess.TimeoutExpired:
        return 124, f"Not finished after {limit} s: {' '.join(params[:2])}\n"
    return r.returncode, cai_dat.trim_guide(r.stdout + r.stderr, "Jenkins or GitLab token is missing or rejected. Open Setup.")


def last_json(out: str) -> dict | None:
    try:
        k = json.loads(out.strip().splitlines()[-1])
    except (IndexError, ValueError):
        return None
    return k if isinstance(k, dict) else None


def read(project: str, which: str = "all", new: bool = False) -> dict:
    """Một Project: build chờ duyệt (mọi env có Approval, cả cụm PROD), MR cần tôi và MR tôi đã duyệt. Lệnh hỏng thì mọi nguồn xin đọc đều lỗi.
    AC-603: build cụm prod có quyen.submit, ly_do.submit, quyen_luc từ đệm (client.submit_overlays): một tiến trình con (doc), không chờ kiểm nền."""
    rc, out = run("doc", which, project=project, new=new)
    k = last_json(out)
    if k is None or k.get("du_an") != project:
        err = runner.classify(rc or 1, out)
        return {"du_an": project, "build": [], "mr": [], "mr_da": [], "envs": [], "nhom": "", "chua_dat": [], "mot_phan": {},
                "nguon": ["jenkins", "gitlab"] if which == "all" else [which], "loi_lenh": err,
                "loi": {s: out for s in (["jenkins", "gitlab"] if which == "all" else [which])}, "rc": rc}
    if any(isinstance(b, dict) and b.get("cum") == "prod" for b in k.get("build") or []):
        k["build"] = client.submit_overlays(project, k["build"])  # AC-603 (D-112): quyền submit từ đệm của cầu, không gọi Jenkins trong lượt này
    return {**k, "rc": rc}


def handled(project: str, urls: list) -> dict:
    """Build đã rời hàng chờ: {url: {kq: approved|rejected|'', ai}}. Đọc lỗi thì kq rỗng (trang ghi «elsewhere»)."""
    _, out = run("xu-ly", *urls, limit=60, project=project)
    k = last_json(out)
    return (k or {}).get("xu_ly") or {u: {"kq": "", "ai": ""} for u in urls}

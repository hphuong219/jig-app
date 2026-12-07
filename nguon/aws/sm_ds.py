"""Phía cầu của nguon/aws/sm_boto.py (PRD Jig Midnight FR-202, FR-204): chạy lệnh boto3 trong venv của bộ tool, đọc JSON chỉ có tên.

Hàm công khai: list_secrets(profile, region, project, envs, services) → {"own": [...], "hidden": n} hay {"loi", "dang_nhap"?};
get_values(profile, region, names, out) → (rc, câu lỗi). Value chỉ đi từ AWS vào tệp `out`, không qua cầu hay trang."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import cai_dat

from cau import config, owner

BOTO_PY = os.environ.get("CAU_AWS_BOTO_PY") or str(Path(__file__).resolve().parent / "sm_boto.py")
SIGNED_OUT = "AWS sign-in has expired for this profile. Sign in again."


def _run(*args: str, limit: int = 120) -> tuple[int, str, str]:
    cai_dat.wait_install(limit)
    py = config.ROOT / ".venv/bin/python"
    try:
        r = subprocess.run([str(py) if py.exists() else sys.executable, BOTO_PY, *args], capture_output=True, text=True, timeout=limit,
                           cwd=str(config.ROOT), env=owner.child_env(PATH=config.PATH_ENV))
    except subprocess.TimeoutExpired:
        return 124, "", f"Not finished after {limit} s."
    return r.returncode, r.stdout, r.stderr


def _fail(rc: int, err: str) -> dict:
    if rc == 3:
        return {"loi": SIGNED_OUT, "dang_nhap": True}
    if "install boto3" in err:
        return {"loi": "AWS tools are not installed. Open Setup."}
    if rc == 124:
        return {"loi": "AWS did not answer in time. Try again."}
    return {"loi": "Could not read secrets from AWS. Check the profile and try again."}


def list_secrets(profile: str, region: str, project: str, envs: list[str], services: list[str], by_repo: bool = False) -> dict:
    rc, out, err = _run("list", "--profile", profile, "--region", region or "ap-southeast-1", "--project", project, "--envs", ",".join(envs), "--services", ",".join(services),
                        *(["--theo-repo"] if by_repo else []))
    if rc:
        return _fail(rc, err)
    try:
        d = json.loads(out)
    except ValueError:
        return {"loi": "Could not read secrets from AWS. Check the profile and try again."}
    own = [x for x in d.get("own") or [] if isinstance(x, dict) and isinstance(x.get("name"), str)]
    for x in own:  # chỉ giữ trường đã biết: tên, không value
        for k in list(x):
            if k not in ("name", "env", "svc", "arn", "changed", "keys"):
                del x[k]
        x["keys"] = [str(k) for k in x["keys"]] if isinstance(x.get("keys"), list) else None
    return {"own": own, "hidden": int(d.get("hidden") or 0)}


def get_values(profile: str, region: str, names: list[str], out: Path) -> tuple[int, str]:
    args = ["get", "--profile", profile, "--region", region or "ap-southeast-1", "--out", str(out)]
    for n in names:
        args += ["--name", n]
    rc, _, err = _run(*args)
    return rc, ("" if rc == 0 else _fail(rc, err)["loi"])

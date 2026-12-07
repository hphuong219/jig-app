"""AWS Secrets Manager từ cầu (FR-215, nguon/aws): chạy skill aws-sm (bo-skill/aws-sm/scripts/aws_sm.py) trong venv boto3 của bộ tool.
Value không đi qua cầu: skill ghi tệp, cầu chỉ đọc kết quả của lệnh. Không có luật giao diện của màn nào.

Hàm công khai: run_sm(*params, limit), key_of(key). Trạng thái: measured (env → profile mà `locate` chứng minh có secret), SM_PY."""

from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

import cai_dat

from cau import config, owner


SM_PY = os.environ.get("CAU_AWS_PY", str(config.SKILLS / "aws-sm/scripts/aws_sm.py"))
measured = owner.PerProject()  # env -> profile mà `locate` chứng minh có secret của env


def run_sm(*params_of: str, limit: int = 240) -> tuple[int, str]:
    if not Path(SM_PY).is_file():
        return 127, config.MISSING_SKILL
    cai_dat.wait_install(limit)  # FR-140: venv đang dựng lại sau khi chuyển thư mục, hay đang cài từ Setup
    py = config.ROOT / ".venv/bin/python"  # boto3 nằm trong venv của bộ tool
    try:
        r = subprocess.run([str(py) if py.exists() else sys.executable, SM_PY, *params_of], capture_output=True, text=True,
                           timeout=limit, cwd=str(config.ROOT), env=owner.child_env(PATH=config.PATH_ENV))
    except subprocess.TimeoutExpired:
        return 124, f"Not finished after {limit} s: {params_of[0]}\n"
    out = r.stdout + r.stderr
    if "install boto3" in out:
        return r.returncode, "AWS tools are not installed. Open Setup.\n"
    return r.returncode, cai_dat.trim_guide(out, "Not signed in to AWS for this. Open Setup.")


def key_of(key: str) -> str:
    return re.sub(r"^aeh-[a-z]+-", "", key.rstrip("/").split("/")[-1])


def own(key: str, services) -> bool:
    """Secret thuộc một repo đang dùng của Project: tên secret (bỏ env, aeh-<env>-) là repo, hay khớp lỏng như sm_boto.name_hit.
    services None (du_an.secret_repos của ClassForMe): không lọc."""
    if services is None:
        return True
    leaf, names = key_of(key).lower(), {str(s).lower() for s in services}
    return leaf in names or any(leaf.endswith("-" + c) or ("-" in leaf and c.endswith("-" + leaf)) for c in names)

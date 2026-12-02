"""Profile AWS theo env của từng workspace (PRD Jig Midnight FR-210 Workspaces › AWS environment per env, M-SM5, M-ST10).
Setup ghi, Secrets đọc: profile_for(workspace, env). Workspace là mã của cau/workspaces ('' = All projects). Chỉ tên profile, không token, không value.
Tệp: CAU_AWS_ENV_TEP (mặc định ~/.config/fa-cau/aws-env.json), dạng {"<workspace>": {"<ENV>": "<profile>"}}. Chưa chọn thì không có khoá: nơi đọc tự dò như 1.22."""

from __future__ import annotations

import json
import os
import threading
from pathlib import Path

_lock = threading.Lock()


def file() -> Path:
    return Path(os.environ.get("CAU_AWS_ENV_TEP", "~/.config/fa-cau/aws-env.json")).expanduser()


def read() -> dict[str, dict[str, str]]:
    try:
        d = json.loads(file().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    if not isinstance(d, dict):
        return {}
    return {str(w): {str(e).upper(): str(p) for e, p in m.items() if isinstance(p, str)} for w, m in d.items() if isinstance(m, dict)}


def profile_for(workspace: str, env: str) -> str:
    """Profile đã chọn ở Setup cho env của workspace; '' khi chưa chọn (nơi gọi dò như cũ)."""
    return read().get(str(workspace or ""), {}).get(str(env or "").upper(), "")


def write(workspace: str, values: dict[str, str]) -> None:
    """Ghi các env của một workspace (gộp với env đã có; giá trị rỗng là bỏ chọn)."""
    with _lock:
        d = read()
        m = d.setdefault(str(workspace or ""), {})
        for e, p in values.items():
            if p:
                m[str(e).upper()] = str(p)
            else:
                m.pop(str(e).upper(), None)
        _save(d)


def drop(workspace: str) -> None:
    """Workspace bị xoá: bỏ profile đã chọn của nó."""
    with _lock:
        d = read()
        if d.pop(workspace, None) is not None:
            _save(d)


def _save(d: dict) -> None:
    f = file()
    f.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = f.with_name(f"{f.name}.{os.getpid()}.{threading.get_ident()}.tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as w:
        json.dump(d, w, ensure_ascii=False, indent=1, sort_keys=True)
    tmp.replace(f)

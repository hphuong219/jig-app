"""Quyết định 26/11 (Phương): «làm cho PROD cũng dùng được». Fetch PROD ghi tệp làm việc aws_secrets_prod.json như env khác, nên Fill, Push,
Add missing, Compare chạy được ở PROD. Lý do cũ (bản đầu, devops_cau.py 2400f0d): «prod ra tệp .fetch-<lúc> riêng vì aws_secrets_prod.json là
bản dựng tay cho golive». Giữ lý do đó bằng cách khác: tệp làm việc PROD mà Jig không ghi (dựng tay, chép vào) thì trước khi bị thay được đổi
tên thành aws_secrets_prod.tay-<giờ>.json, ngoài luật dọn tự động, không bao giờ tự xoá. Jig nhận ra tệp của mình qua dấu sha256 cạnh tệp."""

from __future__ import annotations

import hashlib
import os
from pathlib import Path

ENVS = ("prod",)  # env có thể có bản dựng tay cần giữ


def mark(directory: Path, env: str) -> Path:
    return directory / f".aws_secrets_{env}.jig"


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def mine(directory: Path, env: str) -> None:
    """Gọi ngay sau khi Jig ghi tệp làm việc: ghi dấu của đúng nội dung đó."""
    if env not in ENVS:
        return
    m, root = mark(directory, env), directory / f"aws_secrets_{env}.json"
    fd = os.open(m, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(sha(root))


def hand_made(directory: Path, env: str) -> bool:
    """Tệp làm việc có mà không phải bản Jig ghi lần cuối."""
    root, m = directory / f"aws_secrets_{env}.json", mark(directory, env)
    if env not in ENVS or not root.is_file():
        return False
    try:
        return m.read_text(encoding="utf-8").strip() != sha(root)
    except OSError:
        return True


def keep(directory: Path, env: str, at: str) -> Path | None:
    """Tệp làm việc là bản dựng tay thì đổi tên để giữ, trả tên mới; không thì None (xoay .backup- như env khác)."""
    if not hand_made(directory, env):
        return None
    p = directory / f"aws_secrets_{env}.tay-{at}.json"
    n = 1
    while p.exists():
        n += 1
        p = directory / f"aws_secrets_{env}.tay-{at}-{n}.json"
    (directory / f"aws_secrets_{env}.json").rename(p)
    p.chmod(0o600)
    return p

"""Đọc tài nguyên cho bản xem trước HTML (AC-34 đến AC-36, AC-54)."""

from __future__ import annotations

import base64
import posixpath
import shlex
from concurrent.futures import ThreadPoolExecutor

from cau import config
from man.ssh.cau import files, remote_run


SSH_PREVIEW_TEXT, SSH_PREVIEW_COUNT, SSH_PREVIEW_FILE, SSH_PREVIEW_TOTAL = {"js", "mjs", "css"}, 200, 8 * 1024 * 1024, 24 * 1024 * 1024  # tệp đi kèm khi xem trước HTML
SSH_PREVIEW_STREAM = 4  # đọc song song, chừa chỗ cho terminal: sshd mặc định chỉ cho 10 phiên trên một kết nối
# Đường thật của một tệp trên Host. Tự đi từng symlink vì `readlink -f` và `realpath` không có trên mọi Host; đường vào luôn tuyệt đối nên không cần `--`.
SSH_REAL = ("that(){ r=$1; n=0; while :; do d=$(cd -P \"$(dirname \"$r\")\" 2>/dev/null && pwd -P) || return 1; r=${d%/}/$(basename \"$r\"); [ -L \"$r\" ] || break; "
            "n=$((n+1)); [ \"$n\" -le 32 ] || return 1; t=$(readlink \"$r\") || return 1; case $t in /*) r=$t;; *) r=$d/$t;; esac; done; printf %s \"$r\"; }; ")
SSH_PREVIEW_MIME = {**config.SSH_IMAGE, **config.SSH_PREVIEW_FONT, "svg": "image/svg+xml"}  # svg được nhúng vì chỉ nằm trong bản xem trước đã sandbox, không có mạng


def ssh_view_preview(host: str, root: str, items, whole: bool = False) -> dict:
    """Đọc JS, CSS, ảnh, font mà tệp HTML trỏ tới để nhúng vào bản xem trước. Chỉ các đuôi này, nên tệp HTML độc không lấy được khoá hay tệp cấu hình.
    `toan`: đọc cả chính tệp HTML, vì trình soạn chỉ giữ 1 MB đầu, mà script bị cắt giữa chừng thì không chạy."""
    if not root.startswith("/") or not files.valid_path(root) or not isinstance(items, list):
        return {"loi": "Invalid path."}
    trial, found, total = posixpath.dirname(root), {}, 0
    q, read_f = shlex.quote, f"[ -f \"$f\" ] && [ \"$(wc -c < \"$f\")\" -le {SSH_PREVIEW_FILE} ] && cat -- \"$f\""
    read = lambda d: remote_run.ssh_remote(host, f"f={q(d)}; {read_f}")

    def read_preview(d: str, rel: str) -> tuple:
        """Đuôi chỉ nói về tên, nên phải xét tệp thật: khoa.css có thể là symlink tới khoá. Theo symlink thì phải ở lại trong thư mục của trang và giữ đuôi;
        lên thư mục cha bằng `..` thì được, vì đó là đường trang tự ghi, nhưng phần đi xuống không được có symlink. Không thì `../../../x.css` đưa gốc lên tận `/`."""
        shared = posixpath.commonpath([trial, d])
        return remote_run.ssh_remote(host, f"{SSH_REAL}f=$(that {q(d)}) && c=$(cd -P {q(trial)} && pwd -P) && b=$(cd -P {q(shared)} && pwd -P) || exit 1; "
                            f"case $f in *.{q(rel.rsplit('.', 1)[-1])}) ;; *) exit 1;; esac; "
                            f"case $f in \"${{c%/}}\"/*|\"${{b%/}}\"/{q(posixpath.relpath(d, shared))}) ;; *) exit 1;; esac; {read_f}")
    text = None
    if whole:
        body, error = read(root)
        text = None if error or body is None else body.decode("utf-8", "replace")
    need = []
    for rel in items[:SSH_PREVIEW_COUNT]:
        if not isinstance(rel, str) or not rel or not files.valid_path(rel):
            continue
        suffix = rel.rsplit(".", 1)[-1].lower()
        mime = SSH_PREVIEW_MIME.get(suffix)
        if suffix not in SSH_PREVIEW_TEXT and not mime:
            continue
        need.append((rel, mime, posixpath.normpath(posixpath.join(trial, rel.lstrip("/")))))
    with ThreadPoolExecutor(SSH_PREVIEW_STREAM) as version:
        for (rel, mime, _), (body, error) in zip(need, version.map(lambda c: read_preview(c[2], c[0]), need)):
            if error or body is None or total + len(body) > SSH_PREVIEW_TOTAL:
                continue
            total += len(body)
            found[rel] = f"data:{mime};base64," + base64.b64encode(body).decode() if mime else body.decode("utf-8", "replace")
    return {"tep": found, "chu": text, "bo": max(0, len(items) - SSH_PREVIEW_COUNT)}

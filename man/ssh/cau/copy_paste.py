"""Chép từ tmux, gõ vào terminal, dán ảnh (AC-85, AC-108)."""

from __future__ import annotations

import os
import re
import secrets
import subprocess
import time

from cau import activity, config
from man.ssh.cau import host_tmux, mac_tmux, machines, remote_run, sessions


SSH_TYPE_LIMIT = 4096
ssh_just_sent: dict = {}

SSH_COPY_SECONDS = 120
PBCOPY = os.environ.get("CAU_PBCOPY", "/usr/bin/pbcopy")


SELECT_FIRST = "Select text in the terminal first, then press Cmd+C."
MOUSE_TAKEN = "This program handles the mouse itself. Copy inside it, or hold Option while you drag, then press Cmd+C."


def host_tmux_copy(host: str, pane: str) -> bytes | None:
    """Chữ vừa chọn (hay chương trình vừa tự chép) trong tab có pane này, lấy từ tmux trên Host. None là chưa chọn gì, chọn từ lâu, hay tab không có phiên trên Host."""
    body, error = remote_run.ssh_remote(host, host_tmux.script_host_tmux_copy(host_tmux.host_tmux_name(host, pane)), limit=10)
    return None if error or not body else body


def mac_tmux_copy(host: str, tab: dict) -> bytes | None:
    """Chữ vừa chọn ở tmux trên Mac, trong đúng tab đó của đúng Host đó (tên bộ đệm theo SSH_COPY_PREFIX)."""
    r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "list-buffers", "-F", "#{buffer_created} #{buffer_name}"], capture_output=True, text=True, timeout=5)
    prefix = config.SSH_COPY_PREFIX.replace("#{session_name}", machines.session_name(host)).replace("#{window_id}", tab["id"])
    new = max((x for x in (d.split(" ", 1) for d in r.stdout.splitlines() if " " in d) if x[1].startswith(prefix)),
              key=lambda x: int(x[0]), default=None) if r.returncode == 0 else None
    if subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "display-message", "-p", "-t", tab["pane"], "#{mouse_any_flag}"], capture_output=True, text=True, timeout=5).stdout.strip() == "1":
        return host_tmux.COPY_MOUSE  # chương trình giữ chuột: chữ chọn từ trước khi nó chạy không phải thứ người dùng vừa kéo
    if not new or time.time() - int(new[0]) > SSH_COPY_SECONDS:
        return None
    return subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "show-buffer", "-b", new[1]], capture_output=True, timeout=5).stdout


def ssh_copy_terminal(host: str, tab: str = "") -> dict:
    """Cmd+C trong terminal: kéo chuột là tmux chọn chữ (mouse on để cuộn), nhả chuột thì tmux cất vào bộ đệm của nó và bỏ tô.
    Chép bộ đệm mới nhất của đúng tab này ra clipboard của Mac, chỉ khi vừa chọn: chữ chọn từ lâu không được lặng lẽ thành thứ được dán.
    tab: @id tmux (cửa sổ phụ, FR-90); rỗng là tab đang chọn. Tab chạy tmux trên Host thì chuột đi vào tmux đó, chữ nằm ở bộ đệm trên Host.
    Không ghi chữ ra đâu. pbcopy đọc byte theo locale, mà cầu chạy không có LANG: thiếu LC_CTYPE=UTF-8 thì chữ có dấu thành MacRoman («Tiếng» ra «Ti·∫øng»)."""
    with sessions.ssh_lock:
        k = sessions.ssh_sessions.get(host)
    if not k:
        return {"loi": "The Session has closed."}
    try:
        items = (mac_tmux.ssh_tmux() or {}).get(k["phien"], [])
        current = next((t for t in items if (t["id"] == tab if tab else t["dang"])), None)
        if not current:
            return {"loi": "This terminal no longer exists." if tab else SELECT_FIRST}
        on_host = host_tmux.HOST_KEEP and current.get("host") != "shell" and not mac_tmux.broken_mark(host, current["pane"]).exists()
        text = None if on_host and current.get("host") == "tmux" else mac_tmux_copy(host, current)
        if on_host and text in (None, host_tmux.COPY_MOUSE):
            text = host_tmux_copy(host, current["pane"]) or text
        if text == host_tmux.COPY_MOUSE:
            return {"loi": MOUSE_TAKEN}
        if text is None:
            return {"loi": SELECT_FIRST}
        if subprocess.run([PBCOPY], input=text, capture_output=True, timeout=5, env={**os.environ, "LC_CTYPE": "UTF-8"}).returncode:
            return {"loi": "Could not copy to the clipboard."}
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return {"loi": "Could not copy to the clipboard."}
    return {"ok": True, "so": len(text.decode("utf-8", "replace"))}


def ssh_type(host: str, text: str) -> dict:
    """Chữ gõ lúc terminal chưa nhận được. Theo byte vì tên phím của tmux có thể trùng chữ người dùng gõ."""
    with sessions.ssh_lock:
        k = sessions.ssh_sessions.get(host)
    if not k:
        return {"loi": "The Session has closed."}
    if not text or len(text) > SSH_TYPE_LIMIT:
        return {"loi": "Too much text to send to the terminal."}
    try:
        r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "send-keys", "-t", f"={k['phien']}:", "-H", *[f"{b:02x}" for b in text.encode()]], capture_output=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return {"loi": "tmux did not respond."}
    return {"loi": "Could not send what you typed to the terminal."} if r.returncode else {"ok": True}


SSH_IMAGE_MAX = 20 * 1024 * 1024
IMAGE_EXTS = {"image/png": ("png", (b"\x89PNG\r\n\x1a\n",)), "image/jpeg": ("jpg", (b"\xff\xd8\xff",)), "image/gif": ("gif", (b"GIF87a", b"GIF89a")), "image/webp": ("webp", (b"RIFF",))}
IMAGE_PATH = re.compile(r"/[\w./-]+/jig-anh-\d+/jig-[\w.-]+")


def ssh_paste_image(x) -> dict:
    """Ảnh dán vào terminal: ghi lên Host trong thư mục tạm riêng của user (700, tệp 600, tệp quá một ngày tự xoá ở lần dán sau),
    rồi dán đường dẫn vào terminal như một lần paste để chương trình đang chạy (vd Claude Code) đọc được ảnh. Luôn đọc hết thân yêu cầu."""
    n = int(x.headers.get("Content-Length") or 0)
    host, kind_of = x.headers.get("X-Fa-Host", ""), IMAGE_EXTS.get(x.headers.get("X-Fa-Loai", ""))
    block_item, child = [], n
    while child:
        k = x.rfile.read(min(65536, child))
        if not k:
            break
        child -= len(k)
        if n <= SSH_IMAGE_MAX:
            block_item.append(k)
    body = b"".join(block_item)
    with sessions.ssh_lock:
        k = sessions.ssh_sessions.get(host)
    if not k:
        return {"loi": "The Session has closed."}
    if not kind_of:
        return {"loi": "Only PNG, JPEG, GIF and WebP images can be pasted."}
    if n > SSH_IMAGE_MAX:
        return {"loi": "The image is larger than 20 MB."}
    if not body or child or len(body) != n or not body.startswith(kind_of[1]) or (kind_of[0] == "webp" and body[8:12] != b"WEBP"):
        return {"loi": "The clipboard image could not be read."}
    name = f"jig-{time.strftime('%Y%m%d-%H%M%S')}-{secrets.token_hex(3)}.{kind_of[0]}"
    out, error = remote_run.ssh_remote(host, f"d=\"${{TMPDIR:-/tmp}}\"; d=\"${{d%/}}/jig-anh-$(id -u)\"; mkdir -p -m 700 \"$d\" 2>/dev/null; "
                            f"[ ! -L \"$d\" ] && [ -d \"$d\" ] && [ -O \"$d\" ] && chmod 700 \"$d\" || {{ echo '{config.SSH_BRIDGE}Could not make a private folder for pasted images on the Host.' >&2; exit 3; }}; "
                            f"find \"$d\" -type f -name 'jig-*' -mmin +1440 -exec rm -f {{}} + 2>/dev/null; f=\"$d/{name}\"; "
                            f"(umask 077; set -C; cat > \"$f\") || {{ echo '{config.SSH_BRIDGE}Could not write the image on the Host.' >&2; exit 3; }}; "
                            f"[ \"$(wc -c < \"$f\" | tr -d ' ')\" = {n} ] || {{ rm -f \"$f\"; echo '{config.SSH_BRIDGE}Transfer was incomplete.' >&2; exit 3; }}; printf '%s\\n' \"$f\"",
                      stdin_data=body, limit=60)
    if error:
        return {"loi": error}
    path = (out or b"").decode("utf-8", "replace").strip().splitlines()[-1:] or [""]
    path = path[0]
    if not IMAGE_PATH.fullmatch(path):
        return {"loi": "The Host returned an unexpected path."}
    activity.log_event("SSH-ANH", f"{host} {path} {n}B")  # chỉ đường dẫn và cỡ
    try:  # paste-buffer -p: chương trình bật bracketed paste thấy đây là một lần dán, không phải chữ gõ
        a = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "load-buffer", "-b", "jig-anh", "-"], input=(path + " ").encode(), capture_output=True, timeout=5)
        b = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "paste-buffer", "-p", "-d", "-b", "jig-anh", "-t", f"={k['phien']}:"], capture_output=True, timeout=5) if not a.returncode else a
    except (OSError, subprocess.TimeoutExpired):
        return {"loi": "tmux did not respond. The image is on the Host at " + path, "duong": path}
    if b.returncode:
        return {"loi": "Could not paste into the terminal. The image is on the Host at " + path, "duong": path}
    return {"ok": True, "duong": path, "co": n}

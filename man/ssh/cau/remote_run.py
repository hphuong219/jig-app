"""Chạy lệnh trên Host qua ControlMaster, lỗi dễ đọc (AC-17, AC-18)."""

from __future__ import annotations

import re
import subprocess

from cau import config
from man.ssh.cau import sessions


def ssh_commands(host: str, command: str) -> list[str]:
    return [config.SSH_BIN, "-o", "ControlMaster=no", "-o", config.SSH_CTL, "-o", "BatchMode=yes", "-o", "ConnectTimeout=8", host, f"printf '\\n{config.SSH_HOOK}\\n'; {command}"]


RAW_ERROR = (
    (r"client_loop|Broken pipe|closed by remote|Connection reset|Connection closed", "Lost connection to the Host. Check the network and try again."),
    (r"Connection refused|timed out|Could not resolve|No route to host|Network is unreachable", "Could not connect to the Host."),
    (r"Permission denied", "You do not have permission to do this on the Host."),
    (r"No such file|Not a directory|can't cd|\bcd:", "This path does not exist on the Host."),
)


def readable_error(line: str) -> str:
    """Người dùng không đọc chuỗi của ssh hay sh. Câu do chính lệnh của cầu in ra thì giữ."""
    if line.startswith("__FA_"):  # mốc nội bộ cho ssh_luu, không phải câu cho người đọc
        return line
    if line.startswith(config.SSH_BRIDGE):
        return line[len(config.SSH_BRIDGE):]
    for sample, bridge in RAW_ERROR:
        if re.search(sample, line):
            return bridge
    return "The Host reported an error. The action did not finish."


def ssh_read(rc: int, out: bytes, err: bytes) -> tuple:
    _, hook, body = out.partition(f"\n{config.SSH_HOOK}\n".encode())  # phần trước mốc là chữ do tệp rc của host in ra
    if not hook:
        return None, "Finish logging in at the terminal first, or the connection was lost."
    if rc:
        line = err.decode("utf-8", "replace").strip().splitlines()
        return None, readable_error(line[-1] if line else "")[:200]
    return body, ""


def ssh_remote(host: str, command: str, stdin_data: bytes = b"", limit: int = 25) -> tuple:
    """Chạy lệnh trên host, đi nhờ kết nối đã đăng nhập của terminal. Trả (bytes, lỗi); không ghi nội dung ra đâu."""
    if host not in sessions.ssh_sessions:
        return None, "The Session has closed."
    try:
        r = subprocess.run(ssh_commands(host, command), input=stdin_data, capture_output=True, timeout=limit)
    except subprocess.TimeoutExpired:
        return None, "The Host did not respond. If you were saving, check the file before saving again."
    except OSError as e:
        return None, "Could not run ssh: " + type(e).__name__
    return ssh_read(r.returncode, r.stdout, r.stderr)


def connect_remote(parent: str, name: str) -> str:
    return parent.rstrip("/") + "/" + name


def bridge_error(bridge: str) -> str:
    return f"{{ echo '{config.SSH_BRIDGE}{bridge}' >&2; exit 3; }}"

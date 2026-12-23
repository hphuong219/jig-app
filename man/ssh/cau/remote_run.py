"""Chạy lệnh trên Host qua ControlMaster, lỗi dễ đọc (AC-17, AC-18)."""

from __future__ import annotations

import os
import re
import subprocess

import jig_cfg

from cau import config
from man.ssh.cau import sessions

# R-6 (AC-747): biến app đặt cho cầu, không thuộc tiến trình ssh/tmux phía Mac. main.swift đặt PYTHONPYCACHEPREFIX, JIG_SO;
# jig_cfg đặt DEVOPS_TOOL_HOME, JIG_SKILLS khi người dùng không tự đặt DEVOPS_TOOL_HOME (tự đặt thì là biến của người dùng, giữ).
APP_ENV = ("PYTHONPYCACHEPREFIX", "JIG_SO")
CFG_ENV = ("DEVOPS_TOOL_HOME", "JIG_SKILLS")


def app_env_names() -> tuple:
    return APP_ENV + (() if jig_cfg.SELF_SET else CFG_ENV)


def clean_env(**extra: str) -> dict:
    """env của cầu bỏ biến của app (AC-747): server tmux, PTY, ttyd, ssh chạy ngầm. Còn lại giữ nguyên (PATH, LANG, SSH_AUTH_SOCK, CAU_*…)."""
    drop = app_env_names()
    return {**{k: v for k, v in os.environ.items() if k not in drop}, **extra}


def app_value(name: str, value: str) -> bool:
    """Giá trị trong env toàn cục của server tmux có phải của Jig không (server dựng từ bản cũ). Không chắc thì giữ, để không xoá biến người dùng."""
    cur = os.environ.get(name, "")
    if not cur or not value:
        return False
    if value == cur or name == "JIG_SO":  # JIG_SO chỉ app đặt; bản cũ có số khác
        return True
    # cache pyc theo số bản: ~/Library/Caches/Jig/pyc/<số bản>, bản cũ khác thư mục con
    return name == "PYTHONPYCACHEPREFIX" and os.path.dirname(value.rstrip("/")) == os.path.dirname(cur.rstrip("/"))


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
        r = subprocess.run(ssh_commands(host, command), input=stdin_data, capture_output=True, timeout=limit, env=clean_env())
    except subprocess.TimeoutExpired:
        return None, "The Host did not respond. If you were saving, check the file before saving again."
    except OSError as e:
        return None, "Could not run ssh: " + type(e).__name__
    return ssh_read(r.returncode, r.stdout, r.stderr)


def connect_remote(parent: str, name: str) -> str:
    return parent.rstrip("/") + "/" + name


def bridge_error(bridge: str) -> str:
    return f"{{ echo '{config.SSH_BRIDGE}{bridge}' >&2; exit 3; }}"

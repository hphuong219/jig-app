"""Host từ ~/.ssh/config, tên phiên tmux, đổi tên phiên cũ (AC-19, AC-52)."""

from __future__ import annotations

import glob
import os
import re
import shlex
import subprocess
from pathlib import Path

from cau import config


def ssh_machine() -> list[dict]:
    """Host trong ~/.ssh/config và các tệp Include; bỏ mẫu có dấu sao. `dia_chi` chỉ để người dùng nhận ra host."""
    machine: dict[str, dict] = {}
    wait, done = [Path(os.environ.get("CAU_SSH_CONFIG", "~/.ssh/config")).expanduser()], set()
    while wait:
        file = wait.pop()
        if file in done or not file.is_file():
            continue
        done.add(file)
        block_item: list[str] = []
        for line in file.read_text(encoding="utf-8", errors="replace").splitlines():
            m = re.match(r"\s*(\w+)[\s=]+(.+?)\s*$", line)
            if not m:
                continue
            lock, vals = m[1].lower(), m[2]
            if lock == "host":
                block_item = [t for t in vals.split() if config.HOST_NAME.fullmatch(t)]
                for t in block_item:
                    machine.setdefault(t, {})
            elif lock == "match":
                block_item = []
            elif lock == "include":
                for sample in vals.split():  # đường tương đối tính từ ~/.ssh
                    wait.extend(Path(x) for x in glob.glob(str(Path.home() / ".ssh" / Path(sample).expanduser())))
            elif lock in ("hostname", "user", "port"):
                for t in block_item:
                    machine[t].setdefault(lock, vals)
    found = []
    for t in sorted(machine):
        k = machine[t]
        addr = (k["user"] + "@" if "user" in k else "") + k.get("hostname", "")
        found.append({"ten": t, "dia_chi": addr + (":" + k["port"] if k.get("port", "22") != "22" and addr else "")})
    return found


def ssh_open_config(opener: str = "/usr/bin/open") -> dict:
    """Nút Open ~/.ssh/config ở màn Open a Host (P:657): mở bằng trình soạn chữ mặc định của Mac (open -t), như argo_sso mở trình duyệt.
    Chưa có tệp thì tạo tệp rỗng quyền 600 (thư mục 700) để thêm Host đầu tiên. Không mở được (không có open) thì trả đường dẫn cho trang chép."""
    p = Path(os.environ.get("CAU_SSH_CONFIG", "~/.ssh/config")).expanduser()
    try:
        shown = "~/" + str(p.relative_to(Path.home()))
    except ValueError:
        shown = str(p)
    if not Path(opener).is_file():
        return {"loi": f"Jig cannot open files on this computer. Open {shown} in your editor.", "duong": shown}
    try:
        if not p.exists():
            p.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            p.touch(mode=0o600)
        subprocess.run([opener, "-t", str(p)], check=True, capture_output=True, timeout=10)
    except (OSError, subprocess.SubprocessError):
        return {"loi": f"Could not open {shown}. Open it in your editor.", "duong": shown}
    return {"ok": True, "duong": shown}


def old_name(host: str) -> str:
    return "web-" + re.sub(r"\W", "-", host)


def session_name(host: str) -> str:
    """Hai Host không bao giờ chung tên: a.b và a-b từng trùng nên Host sau rơi vào terminal của Host đầu. tmux cấm dấu chấm trong tên phiên. Tên không có chấm giữ khuôn cũ."""
    return "webx-" + host.encode().hex() if "." in host else old_name(host)


def old_session_text(name: str, app_of: list) -> str:
    """Host thật của một phiên tên cũ, đọc từ lệnh đã mở phiên đó, vì tên cũ không phân biệt được a.b với a-b."""
    try:
        r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "list-panes", "-s", "-t", "=" + name, "-F", "#{pane_start_command}"], capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return ""
    for line in r.stdout.splitlines():
        words = re.split(r"[\s;]+", line)
        for h in app_of:
            if shlex.quote(h) in words:
                return h
    return app_of[0] if len(app_of) == 1 and not r.returncode else ""


def change_old_session(machine: list, current: dict) -> None:
    """Phiên mở từ bản cũ có thể đang chạy. Đổi tên về đúng Host của nó để nối lại được: tmux giữ nguyên cửa sổ và shell."""
    for name in [t for t in current if t.startswith("web-")]:
        app_of = [m["ten"] for m in machine if old_name(m["ten"]) == name]
        if all(session_name(h) == name for h in app_of):
            continue
        text = old_session_text(name, app_of)
        if not text or session_name(text) == name:
            continue
        try:
            if subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "rename-session", "-t", "=" + name, session_name(text)], capture_output=True, timeout=5).returncode == 0:
                current[session_name(text)] = current.pop(name)
        except (OSError, subprocess.TimeoutExpired):
            pass

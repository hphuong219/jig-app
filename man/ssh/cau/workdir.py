"""Thư mục hiện hành của từng tab, nhớ qua lần mở app (AC-48, AC-83)."""

from __future__ import annotations

import json
import os
import time

from cau import config
from man.ssh.cau import files, host_tmux, mac_tmux, ports, remote_run, sessions, workspace


def script_cwd(n: int, number: int) -> str:
    """Thư mục của shell thứ n trong các shell của kết nối này, không gõ gì vào terminal. Tab không có tiến trình riêng ở Mac để hỏi,
    nhưng mọi tab đi chung một sshd và shell sắp theo lúc mở. Lệch số lượng thì không đoán."""
    return ("[ -e /proc/self/cwd ] || { echo '" + config.SSH_BRIDGE + "This Host is not Linux, so Jig cannot read the terminal folder.' >&2; exit 3; }; "
            "s=$(ps -o pid=,tty= --ppid $PPID --sort=start_time 2>/dev/null | awk '$2 != \"?\" {print $1}'); "
            f"[ \"$(echo \"$s\" | grep -c .)\" = {number} ] || {{ echo '{config.SSH_BRIDGE}Could not tell which shell belongs to this terminal.' >&2; exit 3; }}; "
            f"p=$(echo \"$s\" | sed -n {n}p); f=$(ps -o tpgid= -p \"$p\" | tr -d ' '); [ \"${{f:-0}}\" -gt 0 ] || f=$p; "
            f"d=$(readlink /proc/$f/cwd 2>/dev/null) || {{ echo '{config.SSH_BRIDGE}This terminal is running as another user, so Jig cannot read its folder.' >&2; exit 3; }}; "
            f"[ -d \"$d\" ] || {{ echo '{config.SSH_BRIDGE}The terminal folder no longer exists.' >&2; exit 3; }}; echo \"$d\"")


# Thư mục của từng tab, ghi trong lúc kết nối còn sống để Reconnect mở lại đúng chỗ. Shell trên Host chết theo kết nối, nên lúc đứt không còn gì để hỏi.
SSH_MEMORY_SECONDS = 60
CWD_MEMORY_FILE = config.SSH_CONTROL_DIR / "cwd.json"
ssh_cwd_memory: dict[str, dict[str, str]] = {}


def host_tmux_cwd(host: str, tabs: list) -> list | None:
    """Thư mục theo tmux trên Host, mỗi tab một dòng như script_cwd_off. None là không tab nào có phiên trên Host (Host không có tmux hay HOST_KEEP tắt):
    khi đó shell là con của sshd, cách đọc cũ mới đúng. Có phiên trên Host thì cách cũ đọc ra thư mục của tmux client, không phải của shell."""
    if not host_tmux.HOST_KEEP:
        return None
    body, error = remote_run.ssh_remote(host, host_tmux.script_host_tmux_cwd([host_tmux.host_tmux_name(host, t["pane"]) for t in tabs]), limit=10)
    line = body.decode("utf-8", "replace").splitlines() if not error else []
    return line if len(line) == len(tabs) and any(x != "-" for x in line) else None


def script_cwd_off(number: int) -> str:
    """Thư mục của mọi shell của kết nối này, mỗi dòng một shell theo lúc mở: `D<đường>` hoặc `-`. Lệch số lượng thì không in gì."""
    return ("[ -e /proc/self/cwd ] || exit 3; "
            "s=$(ps -o pid=,tty= --ppid $PPID --sort=start_time 2>/dev/null | awk '$2 != \"?\" {print $1}'); "
            f"[ \"$(echo \"$s\" | grep -c .)\" = {number} ] || exit 3; "
            "for p in $s; do f=$(ps -o tpgid= -p \"$p\" | tr -d ' '); [ \"${f:-0}\" -gt 0 ] || f=$p; "
            "d=$(readlink /proc/$f/cwd 2>/dev/null); if [ -n \"$d\" ] && [ -d \"$d\" ]; then echo \"D$d\"; else echo -; fi; done")


def save_cwd_memory() -> None:
    try:
        config.SSH_CONTROL_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
        tmp = CWD_MEMORY_FILE.with_suffix(".tmp")
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(ssh_cwd_memory, f)
        tmp.replace(CWD_MEMORY_FILE)
    except OSError:
        pass  # chỉ là tiện ích: không ghi được thì Reconnect mở ở thư mục của cây


def load_cwd_memory() -> None:
    """App mở lại mà tmux còn: tab vẫn nhớ thư mục từ trước."""
    try:
        d = json.loads(CWD_MEMORY_FILE.read_text(encoding="utf-8"))
        ssh_cwd_memory.update({h: {p: v for p, v in m.items() if isinstance(v, str) and v.startswith("/") and files.valid_path(v)} for h, m in d.items() if isinstance(m, dict)})
    except (OSError, ValueError, AttributeError):
        pass


def write_cwd(host: str) -> bool:
    """Một lệnh cho mọi tab còn sống. Không có master thì thôi: ssh_lenh sẽ mở kết nối mới, không được làm thế mỗi phút."""
    with sessions.ssh_lock:
        k = sessions.ssh_sessions.get(host)
    if not k:
        return False
    alive = sorted((t for t in (mac_tmux.ssh_tmux() or {}).get(k["phien"], []) if not mac_tmux.broken_mark(host, t["pane"]).exists()), key=lambda t: mac_tmux.opened_at(host, t["pane"]))
    if not alive or not ports.pid_master(host):
        return False
    line = host_tmux_cwd(host, alive)
    if line is None:
        body, error = remote_run.ssh_remote(host, script_cwd_off(len(alive)), limit=10)
        if error:
            return False
        line = body.decode("utf-8", "replace").splitlines()
    if len(line) != len(alive):
        return False
    memo = ssh_cwd_memory.setdefault(host, {})
    old = dict(memo)
    for t, d in zip(alive, line):
        if d.startswith("D/") and files.valid_path(d[1:]):
            memo[t["pane"]] = d[1:]
    if memo != old:
        save_cwd_memory()
    return True


def cwd_tick() -> None:
    while True:
        time.sleep(SSH_MEMORY_SECONDS)
        for h in list(sessions.ssh_sessions):
            try:
                write_cwd(h)
                workspace.ws_write_host(h)
            except Exception:  # noqa: BLE001  nhịp nền không được làm chết cầu
                pass


def ssh_cwd(host: str) -> dict:
    with sessions.ssh_lock:
        k = sessions.ssh_sessions.get(host)
    if not k:
        return {"loi": "The Session has closed."}
    items = (mac_tmux.ssh_tmux() or {}).get(k["phien"], [])
    alive = sorted((t for t in items if not mac_tmux.broken_mark(host, t["pane"]).exists()), key=lambda t: mac_tmux.opened_at(host, t["pane"]))
    current = next((t for t in alive if t["dang"]), None)
    if not current:
        return {"loi": "This terminal is disconnected."}
    line = host_tmux_cwd(host, [current])
    if line and line[0].startswith("D/"):
        d = line[0][1:]
    else:
        body, error = remote_run.ssh_remote(host, script_cwd(alive.index(current) + 1, len(alive)))
        if error:
            return {"loi": error}
        d = body.decode("utf-8", "replace").strip()
    if d.startswith("/") and files.valid_path(d):
        ssh_cwd_memory.setdefault(host, {})[current["pane"]] = d
        save_cwd_memory()
    return {"duong": d}

"""Ports: mở, đóng, mở lại tunnel, cổng đang nghe trên Host (AC-81, AC-94, AC-96)."""

from __future__ import annotations

import re
import secrets
import socket
import subprocess

from cau import activity, config
from man.ssh.cau import remote_run, sessions, workspace


SSH_PORT_MAX = 10
ssh_ports: dict[str, list[dict]] = {}
TARGET_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9.-]{0,252}")
PORT_ERROR = (
    (r"Control socket connect|No such file|master not running|Connection refused", "The connection to the Host is not open yet. Wait for the terminal to connect, then try again."),
    (r"forwarding failed|cannot listen|Address already in use|bind", "That port is already in use."),
)


def port_spec(t: dict) -> str:
    """Chỉ nghe ở loopback: -L trên Mac, -R trên Host. Máy khác trong mạng không dùng được tunnel."""
    return f"127.0.0.1:{t['mac']}:{t['dich']}:{t['xa']}" if t["kieu"] == "L" else f"127.0.0.1:{t['xa']}:{t['dich']}:{t['mac']}"


def pid_master(host: str) -> int:
    try:
        r = subprocess.run([config.SSH_BIN, "-o", config.SSH_CTL, "-O", "check", host], capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return 0
    m = re.search(r"pid=(\d+)", r.stderr + r.stdout)
    return int(m[1]) if r.returncode == 0 and m else 0


def run_port(host: str, op: str, t: dict) -> str:
    """Tunnel đi nhờ master của Phiên (ssh -O): không thêm kết nối, không thêm tiến trình. Trả về câu lỗi, rỗng là được."""
    try:
        r = subprocess.run([config.SSH_BIN, "-o", config.SSH_CTL, "-O", op, "-" + t["kieu"], port_spec(t), host], capture_output=True, text=True, timeout=10)
    except (OSError, subprocess.TimeoutExpired):
        return "ssh did not respond."
    if r.returncode == 0:
        return ""
    return next((bridge for sample, bridge in PORT_ERROR if re.search(sample, r.stderr, re.I)), "The Host did not accept this forward.")


def port_list(host: str) -> list[dict]:
    return [{k: t[k] for k in ("id", "kieu", "mac", "xa", "dich", "dut")} for t in ssh_ports.get(host, [])]


def ssh_port_open(host: str, kind: str, mac, remote, target: str = "") -> dict:
    with sessions.ssh_lock:
        has = host in sessions.ssh_sessions
    if not has:
        return {"loi": "Open a Session on this Host first."}
    if kind not in ("L", "R"):
        return {"loi": "Choose local or remote forward."}
    try:
        mac, remote = int(mac), int(remote)
    except (TypeError, ValueError):
        return {"loi": "Ports are numbers from 1024 to 65535."}
    target = (target or "localhost").strip()
    if not TARGET_NAME.fullmatch(target):
        return {"loi": "Target must be a host name or an IPv4 address."}
    if not (0 < mac < 65536 and 0 < remote < 65536):
        return {"loi": "Ports are numbers from 1024 to 65535."}
    listen = mac if kind == "L" else remote
    if listen < 1024:
        return {"loi": f"Ports below 1024 need admin rights on {'this Mac' if kind == 'L' else 'the Host'}. Use 1024 or higher."}
    if kind == "L" and (mac == config.PORT or mac in config.SSH_PORTS):
        return {"loi": f"Jig uses port {mac}. Pick another port on this Mac."}
    with sessions.ssh_lock:
        items = ssh_ports.setdefault(host, [])
        if len(items) >= SSH_PORT_MAX:
            return {"loi": f"This Host already has {SSH_PORT_MAX} forwarded ports. Close one first."}
        if any(t["kieu"] == "L" and t["mac"] == mac for l in ssh_ports.values() for t in l) if kind == "L" else any(t["kieu"] == "R" and t["xa"] == remote for t in items):
            return {"loi": "This port is already forwarded."}
    if kind == "L":
        with socket.socket() as s:
            try:
                s.bind(("127.0.0.1", mac))
            except OSError:
                hint = free_mac_port(mac + 1)
                return {"loi": f"Port {mac} on this Mac is in use." + (f" {hint} is free, it is filled in." if hint else ""), "goi_y": hint}
    pid = pid_master(host)
    if not pid:
        return {"loi": PORT_ERROR[0][1]}
    t = {"id": secrets.token_hex(4), "kieu": kind, "mac": mac, "xa": remote, "dich": target, "dut": False, "pid": pid}
    error = run_port(host, "forward", t)
    if error:
        return {"loi": error}
    with sessions.ssh_lock:
        ssh_ports.setdefault(host, []).append(t)
    activity.log_event("SSH-CONG", host, "mo", kind, port_spec(t))
    return {"ok": True, **workspace.port_reply(host)}


def ssh_port_view(host: str, check: bool = False) -> dict:
    """kiem: hỏi master. Mất mạng rồi nối lại là master mới, không còn tunnel cũ, nên so cả pid."""
    if check and ssh_ports.get(host):
        pid = pid_master(host)
        with sessions.ssh_lock:
            for t in ssh_ports.get(host, []):
                t["dut"] = not pid or t["pid"] != pid
    return workspace.port_reply(host)


def ssh_port_close(host: str, code: str) -> dict:
    with sessions.ssh_lock:
        items = ssh_ports.get(host, [])
        t = next((x for x in items if x["id"] == code), None)
        if t:
            items.remove(t)
    if not t:
        return {"loi": "This forward no longer exists.", **workspace.port_reply(host)}
    if not t["dut"]:
        run_port(host, "cancel", t)  # master đã mất thì tunnel cũng đã mất
    activity.log_event("SSH-CONG", host, "dong", t["kieu"], port_spec(t))
    return {"ok": True, **workspace.port_reply(host)}


def ssh_port_again(host: str, code: str) -> dict:
    t = next((x for x in ssh_ports.get(host, []) if x["id"] == code), None)
    if not t:
        return {"loi": "This forward no longer exists.", **workspace.port_reply(host)}
    pid = pid_master(host)
    if not pid:
        return {"loi": PORT_ERROR[0][1], **workspace.port_reply(host)}
    error = run_port(host, "forward", t)
    if error:
        return {"loi": error, **workspace.port_reply(host)}
    t.update(pid=pid, dut=False)
    activity.log_event("SSH-CONG", host, "mo-lai", t["kieu"], port_spec(t))
    return {"ok": True, **workspace.port_reply(host)}


def close_all_ports(host: str) -> None:
    """Phiên tắt hay app thoát: tunnel không được sống tiếp nhờ master còn giữ trong ControlPersist hay nhờ tmux."""
    with sessions.ssh_lock:
        items = ssh_ports.pop(host, [])
    for t in items:
        run_port(host, "cancel", t)


# netstat -ltn của macOS chạy được mà không liệt kê cổng nghe, nên chọn theo hệ điều hành chứ không theo mã thoát
LISTEN_CMD = 'if command -v ss; then ss -ltnp; elif [ "$(uname)" = Linux ]; then netstat -ltnp; else netstat -an -p tcp; fi 2>/dev/null | grep LISTEN | head -400'
LISTEN_MAX = 30
PORT_ADDR = re.compile(r"^\[?(.*?)(?:%[\w.-]+)?\]?[:.](\d{1,5})$")
PROCESS_NAME = re.compile(r'users:\(\("([^"]{1,40})"')


def parse_listen(text: str) -> list[dict]:
    """Dòng `ss -ltnp`, `netstat -ltn` của Linux hay `netstat -an` của BSD: cột thứ tư là địa chỉ nghe.
    Nghe ở loopback hay mọi địa chỉ thì đích là localhost; nghe ở một IPv4 riêng thì đích là IP đó; IPv6 riêng thì bỏ."""
    found: dict[int, dict] = {}
    for d in text.splitlines():
        p = d.split()
        if "LISTEN" not in p or len(p) < 4:
            continue
        m = PORT_ADDR.match(p[3])
        if not m:
            continue
        compare_file, port = m[1], int(m[2])
        if set(compare_file) <= set("0.:*") or compare_file in ("::1", "localhost") or compare_file.startswith("127."):  # mọi địa chỉ hay loopback
            target = "localhost"
        elif re.fullmatch(r"\d{1,3}(?:\.\d{1,3}){3}", compare_file):
            target = compare_file
        else:
            continue
        if not 0 < port < 65536 or port == 22:
            continue
        name = PROCESS_NAME.search(d)
        old = found.get(port)
        if not old or (name and not old["ten"]) or (old["dich"] != "localhost" and target == "localhost"):
            found[port] = {"xa": port, "dich": target, "ten": name[1] if name else (old or {}).get("ten", "")}
    return [found[k] for k in sorted(found)][:LISTEN_MAX]


def free_mac_port(want: int, drop: set | None = None) -> int:
    """Cổng trên Mac gần cổng muốn nhất mà còn trống. Dưới 1024 cần quyền admin nên dời lên 8000 (80 thành 8080)."""
    begin = want if want >= 1024 else want + 8000
    with sessions.ssh_lock:
        correct = {t["mac"] for l in ssh_ports.values() for t in l if t["kieu"] == "L"}
    correct |= {config.PORT, *config.SSH_PORTS, *(drop or set())}
    for c in range(begin, min(begin + 50, 65536)):
        if c in correct:
            continue
        with socket.socket() as s:
            try:
                s.bind(("127.0.0.1", c))
            except OSError:
                continue
        return c
    return 0


def ssh_port_listening(host: str) -> dict:
    """Cổng đang nghe trên Host, để forward bằng một lần bấm. Chỉ đọc, đi nhờ kết nối chính của Phiên."""
    with sessions.ssh_lock:
        has = host in sessions.ssh_sessions
        owned = [dict(t) for t in ssh_ports.get(host, [])]
    if not has:
        return {"loi": "Open a Session on this Host first.", "nghe": []}
    body, error = remote_run.ssh_remote(host, LISTEN_CMD, limit=10)
    if error:
        return {"loi": error, "nghe": []}
    items = [x for x in parse_listen(body.decode("utf-8", "replace")) if not any(t["kieu"] == "R" and t["xa"] == x["xa"] for t in owned)]
    chosen: set[int] = set()
    for x in items:
        t = next((t for t in owned if t["kieu"] == "L" and t["xa"] == x["xa"] and t["dich"] in (x["dich"], "localhost", "127.0.0.1")), None)
        if t:
            x["da"], x["mac"] = True, t["mac"]
        else:
            x["da"], x["mac"] = False, free_mac_port(x["xa"], chosen)
            chosen.add(x["mac"])
    return {"nghe": items}

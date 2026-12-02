"""Theo dõi mạng, địa chỉ Mac, tự nối lại (AC-113)."""

from __future__ import annotations

import os
import re
import signal
import socket
import subprocess
import threading
import time

from cau import activity, config
from man.ssh.cau import mac_tmux, ports, sessions, workspace


SSH_NETWORK_TICK = 3  # giây giữa hai lần xem địa chỉ của Mac và dấu đứt của các tab
SSH_AUTO_RECONNECT_STABLE = 60  # nối lại xong mà giữ được ngần này giây thì đếm lại từ đầu

# Tự nối lại. Wi-Fi chuyển AP sang mạng con khác thì IP của Mac đổi: kết nối TCP cũ không sống lại được, ServerAlive dài bao nhiêu cũng vậy.
# Trước đây phải chờ kernel bỏ cuộc (20 đến 40 giây) rồi người dùng bấm Reconnect. Nay nhịp nền thấy địa chỉ nguồn của master đã mất thì tắt master,
# các tab thoát mã 255 và có dấu đứt như mọi lần đứt khác, rồi cùng nhịp đó chạy lại các tab đứt khi mạng đã có đường tới Host.
IFCONFIG = os.environ.get("CAU_IFCONFIG", "/sbin/ifconfig")
LSOF = os.environ.get("CAU_LSOF", "/usr/sbin/lsof")
reconnect_lock = threading.Lock()
ssh_auto_reconnect: dict[str, dict] = {}  # host -> lan (số lần đã thử), sau (chưa được thử trước lúc này), luc (lần thử gần nhất), dung (đã thôi)
ssh_master_addr: dict[int, frozenset] = {}  # pid master -> {(giao diện, địa chỉ nguồn)}, hỏi lsof một lần cho mỗi master
ssh_addr_suspect: dict[str, int] = {}  # host -> pid master đã thấy mất địa chỉ ở nhịp trước
ssh_dest: dict[str, tuple] = {}  # host -> (lúc hỏi, (tên máy, cổng) hoặc None khi đi qua proxy)


def machine_addrs() -> dict | None:
    """Địa chỉ đang có trên từng giao diện của Mac. None là không hỏi được: không được coi là mọi địa chỉ đã mất."""
    try:
        r = subprocess.run([IFCONFIG], capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return None
    if r.returncode:
        return None
    found, gd = {}, None
    for line in r.stdout.splitlines():
        m = re.match(r"([A-Za-z0-9]+): flags=", line)
        if m:
            gd = found.setdefault(m[1], set())
            continue
        m = re.match(r"\s+inet6? ([0-9A-Fa-f.:]+)", line)
        if m and gd is not None:
            gd.add(m[1])
    return {k: frozenset(v) for k, v in found.items()}


def real_addr(addr: str) -> bool:
    """Địa chỉ tự gán khi chưa có mạng (169.254, fe80) không phải là đã sang mạng mới."""
    return not (addr.startswith("169.254.") or addr.lower().startswith("fe80:"))


def master_addr(pid: int, machine: dict) -> frozenset:
    """Giao diện và địa chỉ nguồn của các kết nối TCP master đang giữ. Rỗng là không biết, ví dụ Host đi qua ProxyCommand: không bao giờ tắt."""
    if pid in ssh_master_addr:
        return ssh_master_addr[pid]
    try:
        r = subprocess.run([LSOF, "-nP", "-a", "-p", str(pid), "-iTCP", "-sTCP:ESTABLISHED", "-Fn"], capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return frozenset()
    found = set()
    for line in r.stdout.splitlines():
        if not line.startswith("n") or "->" not in line:
            continue
        source = line[1:].split("->", 1)[0]
        addr = source[1:].split("]", 1)[0] if source.startswith("[") else source.rsplit(":", 1)[0]
        gd = next((g for g, items in machine.items() if addr in items), None)
        if gd:
            found.add((gd, addr))
    if found:
        if len(ssh_master_addr) > 64:
            ssh_master_addr.clear()
        ssh_master_addr[pid] = frozenset(found)
    return frozenset(found)


def lost_addr(source: frozenset, machine: dict) -> bool:
    """Địa chỉ của master không còn trên giao diện của nó, và giao diện đó đã có địa chỉ khác cùng họ.
    Giao diện chưa có địa chỉ nào là mạng đang rớt: IP cũ có thể quay lại, kết nối vẫn sống được, nên chờ ServerAlive như trước."""
    for gd, addr in source:
        items = machine.get(gd, frozenset())
        if addr not in items and any(real_addr(x) and (":" in x) == (":" in addr) for x in items):
            return True
    return False


def kill_master_lost_addr(machine: dict) -> None:
    """Phải thấy mất ở hai nhịp liền nhau: lúc chuyển AP, địa chỉ có thể vắng một thoáng rồi quay lại."""
    for h in list(sessions.ssh_sessions):
        pid = ports.pid_master(h)
        if not pid or not lost_addr(master_addr(pid, machine), machine):
            ssh_addr_suspect.pop(h, None)
            continue
        if ssh_addr_suspect.get(h) != pid:
            ssh_addr_suspect[h] = pid
            continue
        ssh_addr_suspect.pop(h, None)
        try:
            os.kill(pid, signal.SIGTERM)  # mux client của mọi tab thoát mã 255, như khi kết nối tự đứt
        except OSError:
            continue
        activity.log_event("SSH-DOI-MANG", h, ",".join(sorted(d for _, d in ssh_master_addr.get(pid, ()))))


def ssh_target(host: str):
    at, d = ssh_dest.get(host, (0.0, None))
    if time.time() - at < 60:
        return d
    try:
        r = subprocess.run([config.SSH_BIN, "-G", host], capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return None
    cfg = {}
    for line in r.stdout.splitlines():
        k, _, v = line.partition(" ")
        cfg.setdefault(k.lower(), v.strip())
    d = None
    if not r.returncode and cfg.get("proxyjump", "none") == "none" and cfg.get("proxycommand", "none") == "none" and cfg.get("port", "22").isdigit():
        d = (cfg.get("hostname") or host, int(cfg.get("port", "22")))
    ssh_dest[host] = (time.time(), d)
    return d


def has_route(host: str) -> bool:
    """Mạng đã có đường tới Host chưa, không gửi gói nào tới Host: dò sshd liên tục có thể làm Host chặn cả văn phòng chung IP.
    UDP connect chỉ hỏi bảng định tuyến. Host đi qua ProxyJump hay ProxyCommand thì không biết đích, cứ thử."""
    d = ssh_target(host)
    if not d:
        return True
    try:
        items = socket.getaddrinfo(d[0], d[1], type=socket.SOCK_DGRAM)
    except OSError:
        return False
    for family, kind, _, _, compare_file in items:
        try:
            with socket.socket(family, kind) as s:
                s.connect(compare_file)
                return True
        except OSError:
            continue
    return False


def auto_reconnect(host: str, at: float, current: dict) -> None:
    with sessions.ssh_lock:
        k = sessions.ssh_sessions.get(host)
    if not k:
        ssh_auto_reconnect.pop(host, None)
        return
    tabs = current.get(k["phien"])
    if not tabs:
        return
    state = ssh_auto_reconnect.setdefault(host, {"lan": 0, "sau": 0.0, "luc": 0.0, "dung": False})
    if not any(mac_tmux.broken_mark(host, t["pane"]).exists() for t in tabs):
        if state["lan"] and at - state["luc"] >= SSH_AUTO_RECONNECT_STABLE:
            ssh_auto_reconnect.pop(host, None)
        return
    if state["dung"] or at < state["sau"] or not has_route(host):  # chưa có mạng thì chờ, không tính là một lần thử
        return
    if state["lan"] >= len(config.SSH_AUTO_RECONNECT_WAITS):
        state["dung"] = True
        activity.log_event("SSH-TU-NOI-THOI", host, str(state["lan"]))
        return
    state["lan"] += 1
    state["luc"], state["sau"] = at, at + config.SSH_AUTO_RECONNECT_WAITS[state["lan"] - 1]
    sessions.ssh_reconnect(host, (workspace.ssh_ws.get(host) or {}).get("cay", ""), auto=True)


def network_tick() -> None:
    """Mỗi nhịp hỏi master của mọi Host, kể cả khi mạng chưa đổi: master mới phải được ghi địa chỉ trước lúc IP đổi, sau đó thì địa chỉ cũ không còn để đối chiếu."""
    while True:
        time.sleep(SSH_NETWORK_TICK)
        if not sessions.ssh_sessions:
            continue
        try:
            machine = machine_addrs()
            if machine is not None:
                kill_master_lost_addr(machine)
            current = mac_tmux.ssh_tmux()
            if current is not None:
                at = time.time()
                for h in list(sessions.ssh_sessions):
                    auto_reconnect(h, at, current)
        except Exception:  # noqa: BLE001  nhịp nền không được làm chết cầu
            pass

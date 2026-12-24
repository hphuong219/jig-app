#!/bin/bash
# AC-113 chạy thật: terminal của Jig (tmux + ssh qua master) tự nối lại khi kết nối đứt và khi IP của Mac đổi.
# sshd thử chỉ nghe loopback, khoá tạo riêng, tmux socket riêng trong thư mục thử. Không chạm Host thật, ~/.ssh hay tmux của người dùng.
# IP đổi được giả bằng ifconfig giả (CAU_IFCONFIG): 127.0.0.1 biến khỏi lo0 trong khi lo0 có địa chỉ khác, master thật vẫn giữ 127.0.0.1.
# Chạy TRÊN MAC: /bin/bash tests/e2e_tu_noi.sh
set -u
D="$(cd "$(dirname "$0")/.." && pwd)"
T=$(mktemp -d /tmp/jig-tn.XXXXXX); case "$T" in /tmp/jig-tn.*) ;; *) exit 3;; esac
TM=/opt/homebrew/bin/tmux
mkdir -m 700 "$T/tm" || exit 3  # trước trap và trước khi mở cầu: TMUX_TMPDIR trỏ chỗ không có thì tmux dùng socket fa-cau thật
PS=()
# Tắt tmux thử theo đường socket (-S): không có socket thử thì không gọi tmux. Không dùng -L ở đây: nó rơi về server thật của người dùng.
tat_tmux() { local s; for s in "$T"/tm/tmux-*/fa-cau; do [ -S "$s" ] && "$TM" -S "$s" kill-server >/dev/null 2>&1; done; true; }
don() { tat_tmux; /usr/bin/ssh -F "$T/cfg" -o ControlPath="$T/dk/%n" -O exit thu >/dev/null 2>&1; for p in "${PS[@]}"; do kill "$p" 2>/dev/null; done; sleep 0.3; rm -rf "$T"; }
trap don EXIT
ssh-keygen -q -t ed25519 -N '' -f "$T/khoa"; ssh-keygen -q -t ed25519 -N '' -f "$T/host"
cp "$T/khoa.pub" "$T/auth"; chmod 600 "$T/auth"; mkdir -m 700 "$T/dk" "$T/h"
SP=$((30000 + RANDOM % 20000))
printf 'Port %s\nListenAddress 127.0.0.1\nHostKey %s/host\nAuthorizedKeysFile %s/auth\nPidFile %s/sshd.pid\nUsePAM no\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nSetEnv HOME=%s/h\n' "$SP" "$T" "$T" "$T" "$T" > "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e 2> "$T/sshd.log" & PS+=($!)
printf 'Host thu\n  HostName 127.0.0.1\n  Port %s\n  User %s\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  BatchMode yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n' "$SP" "$(id -un)" "$T" "$T" > "$T/cfg"
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$T/cfg" > "$T/ssh"; chmod +x "$T/ssh"
printf '#!/bin/sh\ncat %s/ifc.ra\n' "$T" > "$T/ifc"; chmod +x "$T/ifc"; /sbin/ifconfig > "$T/ifc.ra"
for i in $(seq 1 50); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
HOME="$T/h" TMUX_TMPDIR="$T/tm" CAU_TMUX="$TM" CAU_SSH_BIN="$T/ssh" CAU_SSH_DK="$T/dk" CAU_IFCONFIG="$T/ifc" CAU_MA_TEP="$T/h/ma.json" CAU_NHAT_KY="$T/h/nk.log" JIG_THU="$T" SP="$SP" \
  /opt/homebrew/bin/python3 - "$D" <<'PY'
import os, re, subprocess, sys, threading, time
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import devops_cau as C
T, SP = os.environ["JIG_THU"], os.environ["SP"]
hong = 0
def kiem(ten, dung, them=""):
    global hong
    print(("ok   " if dung else "HONG ") + "AC-113 " + ten + (f"  ({them})" if them else "")); hong += not dung
def tm(*a):
    return subprocess.run([C.TMUX, "-L", C.SSH_SOCK, *a], capture_output=True, text=True, timeout=5)
def cho(dk, giay):
    het = time.time() + giay
    while time.time() < het:
        if dk():
            return True
        time.sleep(0.2)
    return False
def tabs():
    return (C.ssh_tmux() or {}).get("web-thu", [])
def dut():
    return [t["pane"] for t in tabs() if C.broken_mark("thu", t["pane"]).exists()]
def song(chu):
    """Gõ vào từng tab rồi đọc lại: shell trên Host phải trả lời được."""
    for t in tabs():
        tm("send-keys", "-t", t["pane"], f"echo {chu}-$((6*7))", "Enter")
    return cho(lambda: all(f"{chu}-42" in tm("capture-pane", "-p", "-t", t["pane"]).stdout for t in tabs()), 8)
def cat_ket_noi():
    """Giết tiến trình sshd của từng kết nối, chừa tiến trình nghe: như router mất bảng NAT."""
    ids = subprocess.run(["lsof", "-nP", "-a", "-c", "sshd", f"-iTCP:{SP}", "-sTCP:ESTABLISHED", "-t"], capture_output=True, text=True).stdout.split()
    for i in ids:
        try:
            os.kill(int(i), 9)
        except OSError:
            pass
    return ids
def nk():
    try:
        return Path(os.environ["CAU_NHAT_KY"]).read_text(encoding="utf-8")
    except OSError:
        return ""

C.SSH_NETWORK_TICK, C.SSH_OPEN_GAP = 1, 0.1
C.SSH_CONTROL_DIR.mkdir(parents=True, exist_ok=True)
tm("new-session", "-d", "-s", "web-thu", "-n", "t", "-x", "120", "-y", "30", C.terminal_command("thu"))
cho(lambda: C.pid_master("thu"), 15)
tm("new-window", "-t", "=web-thu:", "-n", "t", C.terminal_command("thu"))
C.ssh_sessions["thu"] = {"phien": "web-thu"}
kiem("hai tab mở qua một master", cho(lambda: len(tabs()) == 2, 5) and song("DAU"), str(len(tabs())))
threading.Thread(target=C.network_tick, daemon=True).start()
time.sleep(2.5)  # nhịp mạng ghi địa chỉ của master trước khi có gì đổi

# 1. Đứt rõ ràng
pid1 = C.pid_master("thu"); luc = time.time()
kiem("cắt kết nối phía Host", bool(cat_ket_noi()))
kiem("các tab có dấu đứt", cho(lambda: len(dut()) == 2, 10), str(dut()))
ok = cho(lambda: not dut() and C.pid_master("thu") not in (0, pid1), 20)
kiem("tự nối lại, không ai bấm Reconnect", ok and "SSH-NOI-LAI thu tu-dong 1" in nk(), f"{time.time() - luc:.1f}s")
kiem("shell dùng được sau khi tự nối lại", song("SAU-DUT"))

# 2. IP của Mac đổi: 127.0.0.1 rời lo0, lo0 có địa chỉ khác. Master thật vẫn cầm 127.0.0.1 nên phải bị tắt.
time.sleep(2.5)
pid2 = C.pid_master("thu"); goc = Path(T, "ifc.ra").read_text()
Path(T, "ifc.ra").write_text(re.sub(r"inet 127\.0\.0\.1 ", "inet 127.0.0.2 ", goc)); luc = time.time()
kiem("IP đổi: master cũ bị tắt trong vài giây", cho(lambda: "SSH-DOI-MANG thu 127.0.0.1" in nk(), 8), f"{time.time() - luc:.1f}s")
Path(T, "ifc.ra").write_text(goc)
ok = cho(lambda: not dut() and C.pid_master("thu") not in (0, pid2) and "SSH-NOI-LAI thu tu-dong" in nk().split("SSH-DOI-MANG", 1)[-1], 20)
kiem("IP đổi: tự nối lại", ok, f"{time.time() - luc:.1f}s")
kiem("shell dùng được sau khi đổi IP", song("SAU-IP"))

# 3. Mạng rớt mà IP chưa đổi (lo0 không còn IPv4 nào, chưa có IP mới): không được tắt master, ServerAlive vẫn giữ như trước
time.sleep(2.5)
pid3 = C.pid_master("thu"); dem = nk().count("SSH-DOI-MANG")
Path(T, "ifc.ra").write_text(re.sub(r"\n\s+inet 127\.[^\n]*", "", goc)); time.sleep(4)  # mọi IPv4 của lo0, kể cả bí danh WARP thêm vào
Path(T, "ifc.ra").write_text(goc)
kiem("mạng rớt, IP chưa đổi: master giữ nguyên", C.pid_master("thu") == pid3 and nk().count("SSH-DOI-MANG") == dem and not dut(), f"pid {pid3}->{C.pid_master('thu')} doi {dem}->{nk().count('SSH-DOI-MANG')} dut {dut()} | " + " / ".join(nk().strip().splitlines()[-4:]))
kiem("chỉ một master cho mọi tab", sum(1 for d in subprocess.run(["ps", "-axo", "command"], capture_output=True, text=True).stdout.splitlines() if re.search(r"ssh: .*/dk/thu \[mux\]", d)) == 1)
sys.exit(1 if hong else 0)
PY
rc=$?
grep -iE "error|fatal" "$T/sshd.log" | grep -v "Connection closed\|Received disconnect\|disconnected\|Read error\|Connection reset" | head -3
exit $rc

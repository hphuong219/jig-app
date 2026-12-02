#!/bin/bash
# Kịch bản đọc thư mục của Reconnect trên Linux thật: sshd thử chỉ nghe loopback, khoá tạo riêng, hai phiên có tty đi chung một master như các tab của Jig.
# Không chạm Host thật, không dùng khoá hay ~/.ssh của người dùng. Chạy trên máy Linux: /bin/bash tests/e2e_cwd_linux.sh
set -u
D="$(cd "$(dirname "$0")/.." && pwd)"
T=$(mktemp -d /tmp/jig-cwd.XXXXXX); case "$T" in /tmp/jig-cwd.*) ;; *) exit 3;; esac
PS=()
don() { /usr/bin/ssh -F "$T/cfg" -o ControlPath="$T/dk/%n" -O exit thu >/dev/null 2>&1; for p in "${PS[@]}"; do kill "$p" 2>/dev/null; done; sleep 0.3; rm -rf "$T"; }
trap don EXIT
ssh-keygen -q -t ed25519 -N '' -f "$T/khoa"; ssh-keygen -q -t ed25519 -N '' -f "$T/host"
cp "$T/khoa.pub" "$T/auth"; chmod 600 "$T/auth"; mkdir -m 700 "$T/dk" "$T/h"; mkdir -p "$T/a b" "$T/thu-muc-2" "$T/mat"
SP=$((30000 + RANDOM % 20000))
printf 'Port %s\nListenAddress 127.0.0.1\nHostKey %s/host\nAuthorizedKeysFile %s/auth\nPidFile %s/sshd.pid\nUsePAM no\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\n' "$SP" "$T" "$T" "$T" > "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e 2> "$T/sshd.log" & PS+=($!)
printf 'Host thu\n  HostName 127.0.0.1\n  Port %s\n  User %s\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n  ControlPath %s/dk/%%n\n' "$SP" "$(id -un)" "$T" "$T" "$T" > "$T/cfg"
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$T/cfg" > "$T/ssh"; chmod +x "$T/ssh"
for i in $(seq 1 50); do (exec 3<>/dev/tcp/127.0.0.1/$SP) 2>/dev/null && break; sleep 0.1; done
"$T/ssh" -o ControlMaster=yes -o ControlPersist=60 -o BatchMode=yes -N -f thu || { echo "HONG không mở được master"; tail -5 "$T/sshd.log"; exit 1; }
# Hai tab: shell tương tác có tty, mở theo thứ tự, mỗi tab cd vào một thư mục. Tab thứ ba cd vào thư mục rồi thư mục bị xoá.
tab() { (sleep 25) | "$T/ssh" -tt -o ControlMaster=no thu "cd '$1' && exec bash --norc --noprofile -i" > /dev/null 2>&1 & PS+=($!); sleep 1.2; }
tab "$T/a b"; tab "$T/thu-muc-2"; tab "$T/mat"; rmdir "$T/mat"
HOME="$T/h" CAU_SSH_BIN="$T/ssh" CAU_SSH_DK="$T/dk" JIG_THU="$T" python3 - "$D" <<'PY'
import os, sys
sys.path.insert(0, sys.argv[1])
import devops_cau as C
T = os.environ["JIG_THU"]
hong = 0
def kiem(ten, dung, them=""):
    global hong
    print(("ok   " if dung else "HONG ") + "AC-83 " + ten + (" | " + them if not dung else "")); hong += not dung
C.ssh_sessions["thu"] = {"phien": "web-thu"}
than, loi = C.ssh_remote("thu", C.script_cwd_off(3), limit=10)
dong = (than or b"").decode().splitlines()
kiem("ba tab trên Linux thật, đúng thứ tự mở, tên có dấu cách", dong == ["D" + T + "/a b", "D" + T + "/thu-muc-2", "-"], repr(loi or dong))
than, loi = C.ssh_remote("thu", C.script_cwd_off(2), limit=10)
kiem("đếm lệch số tab thì không đoán", bool(loi) and not than, repr(than))
C.ssh_tmux = lambda: {"web-thu": [{"id": f"@{i}", "dang": i == 0, "pane": f"%{i}"} for i in range(3)]}
for i in range(3):
    C.open_hook("thu", f"%{i}").touch(); os.utime(C.open_hook("thu", f"%{i}"), ns=(i * 10**9, i * 10**9))
C.save_cwd_memory = lambda: None
kiem("ghi_cwd qua master thật, mỗi pane một thư mục", C.write_cwd("thu") and C.ssh_cwd_memory["thu"] == {"%0": T + "/a b", "%1": T + "/thu-muc-2"}, repr(C.ssh_cwd_memory))
sys.exit(1 if hong else 0)
PY
rc=$?
grep -iE "fatal|error" "$T/sshd.log" | grep -v "Connection closed\|Received disconnect\|disconnected" | head -3
exit $rc

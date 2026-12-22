#!/bin/bash
# Tunnel thật qua master ssh như terminal của Jig tạo. sshd thử chỉ nghe loopback, khoá tạo riêng cho lần chạy này.
# Không chạm Host thật, không dùng khoá hay ~/.ssh của người dùng. Chạy TRÊN MAC: /bin/bash tests/e2e_cong.sh
set -u
D="$(cd "$(dirname "$0")/.." && pwd)"
T=$(mktemp -d /tmp/jig-cong.XXXXXX); case "$T" in /tmp/jig-cong.*) ;; *) exit 3;; esac
PS=()
don() { /usr/bin/ssh -F "$T/cfg" -o ControlPath="$T/dk/%n" -O exit thu >/dev/null 2>&1; for p in "${PS[@]}"; do kill "$p" 2>/dev/null; done; sleep 0.3; rm -rf "$T"; }
trap don EXIT
ssh-keygen -q -t ed25519 -N '' -f "$T/khoa"; ssh-keygen -q -t ed25519 -N '' -f "$T/host"
cp "$T/khoa.pub" "$T/auth"; chmod 600 "$T/auth"; mkdir -m 700 "$T/dk" "$T/h"
SP=$((30000 + RANDOM % 20000))
printf 'Port %s\nListenAddress 127.0.0.1\nHostKey %s/host\nAuthorizedKeysFile %s/auth\nPidFile %s/sshd.pid\nUsePAM no\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nAllowTcpForwarding yes\nSetEnv HOME=%s/h\n' "$SP" "$T" "$T" "$T" "$T" > "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e 2> "$T/sshd.log" & PS+=($!)
printf 'Host thu\n  HostName 127.0.0.1\n  Port %s\n  User %s\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n' "$SP" "$(id -un)" "$T" "$T" > "$T/cfg"
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$T/cfg" > "$T/ssh"; chmod +x "$T/ssh"
for i in $(seq 1 50); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
master() { "$T/ssh" -o ControlMaster=yes -o ControlPath="$T/dk/%n" -o ControlPersist=60 -o BatchMode=yes -N -f thu; }
master || { echo "HONG không mở được master"; tail -5 "$T/sshd.log"; exit 1; }
HOME="$T/h" CAU_SSH_BIN="$T/ssh" CAU_SSH_DK="$T/dk" CAU_MA_TEP="$T/h/ma.json" CAU_NHAT_KY="$T/h/nk.log" JIG_THU="$T" /opt/homebrew/bin/python3 - "$D" <<'PY'
import os, socket, subprocess, sys, threading, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
sys.path.insert(0, sys.argv[1])
import devops_cau as C
T = os.environ["JIG_THU"]
hong = 0
def kiem(ten, dung):
    global hong
    print(("ok   " if dung else "HONG ") + "AC-81 " + ten); hong += not dung
class X(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200); self.send_header("Content-Length", "8"); self.end_headers(); self.wfile.write(b"jig-cong")
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(("127.0.0.1", 0), X); B = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
def trong():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0)); return s.getsockname()[1]
def toi(p):
    try:
        return urllib.request.urlopen(f"http://127.0.0.1:{p}/", timeout=3).read() == b"jig-cong"
    except OSError:
        return False
C.ssh_sessions["thu"] = {"phien": "web-thu"}
A, R = trong(), trong()
k = C.ssh_port_open("thu", "L", A, B, "")
kiem("local forward thật: cổng trên Mac tới dịch vụ phía Host", k.get("ok") and toi(A))
n = {x["xa"]: x for x in C.ssh_port_listening("thu").get("nghe", [])}
kiem("(AC-96) dò cổng nghe thật trên Host: thấy dịch vụ, biết đã forward tới cổng Mac nào", B in n and n[B]["da"] and n[B]["mac"] == A)
k = C.ssh_port_open("thu", "R", B, R, "")
kiem("remote forward thật: cổng trên Host tới dịch vụ phía Mac", k.get("ok") and toi(R))
ps = subprocess.run(["ps", "-axo", "command"], capture_output=True, text=True).stdout
kiem("không thêm kết nối ssh nào ngoài master", sum(1 for d in ps.splitlines() if "/usr/bin/ssh -F" in d and " thu" in d and "-O" not in d) == 1)
nghe = subprocess.run(["lsof", "-nP", f"-iTCP:{A}", "-sTCP:LISTEN"], capture_output=True, text=True).stdout
kiem("tunnel chỉ nghe 127.0.0.1", "127.0.0.1:" + str(A) in nghe and "*:" + str(A) not in nghe)
kiem("trùng cổng bị chặn", "loi" in C.ssh_port_open("thu", "L", A, B))
kiem("cổng Host đang bận thì báo rõ", "in use" in C.ssh_port_open("thu", "R", B, A).get("loi", ""))
ma = next(t["id"] for t in C.ssh_ports["thu"] if t["kieu"] == "L")
kiem("đóng tunnel thì cổng thôi nhận", C.ssh_port_close("thu", ma).get("ok") and not toi(A))
subprocess.run([C.SSH_BIN, "-o", C.SSH_CTL, "-O", "exit", "thu"], capture_output=True)
kiem("mất master thì tunnel báo đã đóng", [t["dut"] for t in C.ssh_port_view("thu", True)["cong"]] == [True])
ma = C.ssh_ports["thu"][0]["id"]
kiem("chưa có master thì mở lại báo rõ", "not open" in C.ssh_port_again("thu", ma).get("loi", ""))
subprocess.run([C.SSH_BIN, "-o", "ControlMaster=yes", "-o", C.SSH_CTL, "-o", "ControlPersist=60", "-o", "BatchMode=yes", "-N", "-f", "thu"], check=True)
kiem("có master mới thì mở lại được", C.ssh_port_again("thu", ma).get("ok") and toi(R))
C.close_all_ports("thu")
kiem("Phiên tắt thì mọi tunnel tắt", not toi(R) and "thu" not in C.ssh_ports)
srv.shutdown()
sys.exit(1 if hong else 0)
PY
rc=$?
grep -iE "error|fatal" "$T/sshd.log" | grep -v "Connection closed\|Received disconnect" | head -3
exit $rc

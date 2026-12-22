#!/bin/bash
# Mở lại không gian và tunnel lưu sẵn, chạy thật: sshd thử chỉ nghe loopback, tmux thật với socket riêng, khoá tạo cho lần chạy này.
# Không chạm Host thật, không dùng khoá hay ~/.ssh của người dùng. Chạy TRÊN MAC: /bin/bash tests/e2e_khong_gian.sh
# AC-93, AC-94, AC-95, AC-109 theo API hiện tại (gói cau/, tên tiếng Anh). Hai cờ terminal: pty (mặc định, FR-89: cầu tự dựng phiên tmux
# gốc) và ttyd (giả ttyd: tmux tự tạo Phiên như lúc trang nối vào). Tmux trên Host tắt (CAU_SSH_GIU=0): không đụng socket -L jig thật.
set -u
if [ -z "${E2E_KG_CO:-}" ]; then
  MA=0; for co in pty ttyd; do echo "== cờ $co"; E2E_KG_CO=$co /bin/bash "$0" || MA=1; done; exit $MA
fi
D="$(cd "$(dirname "$0")/.." && pwd)"
T=$(mktemp -d /tmp/jig-kg.XXXXXX); case "$T" in /tmp/jig-kg.*) ;; *) exit 3;; esac
TM=/opt/homebrew/bin/tmux; SOCK="jig-thu-kg-$$"
PS=()
don() { TMUX_TMPDIR="$T/tm" "$TM" -L "$SOCK" kill-server >/dev/null 2>&1; /usr/bin/ssh -F "$T/cfg" -o ControlPath="$T/dk/%n" -O exit thu >/dev/null 2>&1; for p in "${PS[@]}"; do kill "$p" 2>/dev/null; done; sleep 0.3; rm -rf "$T"; }
trap don EXIT
ssh-keygen -q -t ed25519 -N '' -f "$T/khoa"; ssh-keygen -q -t ed25519 -N '' -f "$T/host"
cp "$T/khoa.pub" "$T/auth"; chmod 600 "$T/auth"; mkdir -m 700 "$T/dk" "$T/h" "$T/tm"; mkdir -p "$T/xa/a" "$T/xa/b"
SP=$((30000 + RANDOM % 20000))
printf 'Port %s\nListenAddress 127.0.0.1\nHostKey %s/host\nAuthorizedKeysFile %s/auth\nPidFile %s/sshd.pid\nUsePAM no\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nAllowTcpForwarding yes\nSetEnv HOME=%s/h\n' "$SP" "$T" "$T" "$T" "$T" > "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e 2> "$T/sshd.log" & PS+=($!)
printf 'Host thu\n  HostName 127.0.0.1\n  Port %s\n  User %s\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n' "$SP" "$(id -un)" "$T" "$T" > "$T/cfg"
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$T/cfg" > "$T/ssh"; chmod +x "$T/ssh"
for i in $(seq 1 50); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
HOME="$T/h" TMUX_TMPDIR="$T/tm" CAU_TERM="$E2E_KG_CO" CAU_SSH_GIU=0 CAU_TMUX="$TM" CAU_SSH_BIN="$T/ssh" CAU_SSH_DK="$T/dk" CAU_MA_TEP="$T/h/ma.json" CAU_NHAT_KY="$T/h/nk.log" CAU_KHOA_APP_TEP="$T/h/khoa-app" CAU_THAO_TAC="$T/h/tt.jsonl" CAU_CONG_CU_TEP="$T/h/cong-cu.json" CAU_TO_CHUC_TEP="$T/h/to-chuc.json" CAU_SSH_CONFIG="$T/cfg" JIG_THU="$T" JIG_SOCK="$SOCK" /opt/homebrew/bin/python3 - "$D" <<'PY'
import json, os, socket, subprocess, sys, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import devops_cau as C
T = Path(os.environ["JIG_THU"]).resolve()
C.SSH_SOCK = os.environ["JIG_SOCK"]
C.ssh_machine = lambda: [{"ten": "thu"}]
hong = 0
def kiem(ma, ten, dung):
    global hong
    print(("ok   " if dung else "HONG ") + ma + " " + ten); hong += not dung
class X(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200); self.send_header("Content-Length", "6"); self.end_headers(); self.wfile.write(b"jig-kg")
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(("127.0.0.1", 0), X); B = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
def trong():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0)); return s.getsockname()[1]
def toi(p):
    try:
        return urllib.request.urlopen(f"http://127.0.0.1:{p}/", timeout=3).read() == b"jig-kg"
    except OSError:
        return False
def tm(*a):
    return subprocess.run([C.TMUX, "-L", C.SSH_SOCK, *a], capture_output=True, text=True, timeout=10)
A = trong()
# Lần làm việc trước: hai tab ở hai thư mục, một tunnel đã lưu. Tệp không gian như app vừa thoát.
C.write_json_locked(C.PORTS_FILE, {"thu": [{"kieu": "L", "mac": A, "xa": B, "dich": "localhost"}]})
C.write_json_locked(C.WORKSPACE_FILE, {"host": {"thu": {"tabs": [str(T / "xa/a"), str(T / "xa/b")], "tep": [str(T / "xa/a/ghi.txt")], "cay": str(T / "xa/a"), "cong": [], "ten": ["", "build log"], "luc": time.time()}}})
x = C.ws_view()["host"]
kiem("AC-93", "app mở lại: hỏi mở lại Host của lần trước, đếm đúng", len(x) == 1 and (x[0]["so_tab"], x[0]["so_tep"], x[0]["so_cong"], x[0]["con"]) == (2, 1, 1, False))
# Thay ttyd bằng tmux tự tạo Phiên như lúc trang nối vào, với đúng lệnh terminal của tab đầu.
mo = []
def mo_gia(h, d=""):
    mo.append(d)
    C.ssh_sessions[h] = {"phien": C.session_name(h), "ma": "m", "p": subprocess.Popen(["sleep", "300"]), "cong": 0, "het": time.time() + 600, "han": 600, "thay": True, "luc": time.time()}
    threading.Timer(1.0, lambda: tm("new-session", "-d", "-s", C.session_name(h), "-n", "t", C.terminal_command(h, d))).start()
    if C.saved_ports(h):
        threading.Thread(target=C.open_port_for, args=(h, []), daemon=True).start()
    return {"ok": True}
CO = os.environ.get("CAU_TERM", "")
goc_mo = C.ssh_open
def mo_pty(h, d=""):
    """Đường pty (mặc định): cầu tự dựng phiên tmux gốc. Sau đó có một phiên xem (nhóm) mới hơn phiên gốc, như khi trang nối /ssh/pty:
    chọn tab đầu bằng `select-window -t @id` trần thì tmux chọn nhầm phiên xem này (lỗi 1.14.0), phiên gốc không đổi."""
    mo.append(d)
    k = goc_mo(h, d)
    tm("new-session", "-d", "-t", "=" + C.session_name(h), "-s", C.session_name(h) + "~v99")
    return k
C.ssh_open = mo_pty if CO != "ttyd" else mo_gia
kiem("AC-93", f"cờ terminal của cầu: {CO or 'pty (mặc định)'}", __import__("cau.config", fromlist=["x"]).TERM_MODE == ("ttyd" if CO == "ttyd" else "pty"))
k = C.ssh_restore(["thu"])
kiem("AC-93", "mở lại trả tệp và thư mục cây cho trang", k["ok"] and k["mo"]["thu"] == {"tep": [str(T / "xa/a/ghi.txt")], "cay": str(T / "xa/a")} and mo == [str(T / "xa/a")])
for _ in range(60):
    w = tm("list-windows", "-t", "=" + C.session_name("thu"), "-F", "#{window_id}").stdout.split()
    if len(w) == 2 and toi(A):
        break
    time.sleep(0.5)
kiem("AC-93", "dựng lại đủ hai tab", len(w) == 2)
time.sleep(2)
for i, wid in enumerate(w):
    tm("send-keys", "-t", wid, f"pwd > {T}/pwd{i}", "Enter")
time.sleep(2)
pwd = [(T / f"pwd{i}").read_text().strip() if (T / f"pwd{i}").exists() else "" for i in range(2)]
kiem("AC-93", "mỗi tab mở trên Host ở đúng thư mục của lần trước", [Path(p).resolve() for p in pwd if p] == [T / "xa/a", T / "xa/b"])
kiem("AC-93", "tab đang chọn là tab đầu, ở đúng phiên gốc (đích =phiên:@id, không để tmux chọn phiên xem)", tm("display-message", "-p", "-t", "=" + C.session_name("thu") + ":", "#{window_id}").stdout.strip() == w[0])
if CO != "ttyd":
    kiem("AC-93", "đường pty: có phiên xem nhóm cùng lúc (ca của lỗi 1.14.0 có thật trong lượt này)", tm("has-session", "-t", "=" + C.session_name("thu") + "~v99").returncode == 0)
kiem("AC-94", "tunnel đã lưu tự mở khi kết nối chính sẵn sàng", toi(A) and C.port_reply("thu")["cong"][0]["luu"] is True)
nghe = subprocess.run(["lsof", "-nP", f"-iTCP:{A}", "-sTCP:LISTEN"], capture_output=True, text=True).stdout
kiem("AC-94", "tunnel tự mở cũng chỉ nghe 127.0.0.1", "127.0.0.1:" + str(A) in nghe and "*:" + str(A) not in nghe)
C.ssh_ws_page("thu", [str(T / "xa/b/khac.md")], str(T / "xa/b"))
kg = C.ws_read()["thu"]
kiem("AC-93", "ảnh mới chụp đủ tab, tệp, cây và tunnel đang mở", len(kg["tabs"]) == 2 and kg["tep"] == [str(T / "xa/b/khac.md")] and kg["cay"] == str(T / "xa/b") and kg["cong"][0]["mac"] == A)
C.ssh_command_add("thu", "Ghi", f"echo jig-lenh > {T}/lenh")
r = C.ssh_command_type("thu", C.saved_commands("thu")[0]["id"])
time.sleep(1.5)
kiem("AC-95", "Insert gõ lệnh vào terminal nhưng không chạy", r.get("ok") and not (T / "lenh").exists() and "jig-lenh" in tm("capture-pane", "-p", "-t", w[0]).stdout)
tm("send-keys", "-t", w[0], "Enter"); time.sleep(1.5)
kiem("AC-95", "người dùng bấm Enter thì lệnh mới chạy", (T / "lenh").exists())
# AC-109: tên tab terminal
ten = lambda: [x["ten"] for x in (C.ssh_tmux() or {}).get(C.session_name("thu"), [])]
kiem("AC-109", "mở lại không gian: tab thứ hai mang lại tên cũ, tab đầu giữ tên mặc định", ten() == ["", "build log"])
r = C.ssh_tabs("thu", "doi-ten", w[0], name="api #1 logs")
kiem("AC-109", "đổi tên tab trên tmux thật, tên có dấu cách và dấu #", r == {"ok": True, "ten": "api #1 logs"} and ten() == ["api #1 logs", "build log"])
kiem("AC-109", "trang nhận tên trong danh sách tab", [x["ten"] for x in C.ssh_view()["phien"]["thu"]["tabs"]] == ["api #1 logs", "build log"])
tm("respawn-pane", "-k", "-t", w[0], C.terminal_command("thu", str(T / "xa/a"))); time.sleep(1)
kiem("AC-109", "Reconnect chạy lại pane mà vẫn giữ tên", ten()[0] == "api #1 logs")
C.ssh_tabs("thu", "doi-ten", w[1], name="a\x1b[31mb\nc" + "x" * 80)
kiem("AC-109", "bỏ ký tự điều khiển, cắt còn 40 ký tự", ten()[1] == ("a[31mbc" + "x" * 80)[:40])
C.ssh_tabs("thu", "doi-ten", w[1], name="  ")
kiem("AC-109", "để trống thì về tên mặc định", ten()[1] == "")
kiem("AC-109", "tab không còn thì báo", "loi" in C.ssh_tabs("thu", "doi-ten", "@9999", name="x"))
C.ssh_ws_page("thu", [], str(T / "xa/a"))
kiem("AC-109", "ảnh không gian chụp tên mới", C.ws_read()["thu"]["ten"] == ["api #1 logs", ""])
C.ssh_sessions["thu"]["p"].kill() if hasattr(C.ssh_sessions["thu"]["p"], "kill") else None
C.close_all_ports("thu")
srv.shutdown()
sys.exit(1 if hong else 0)
PY
rc=$?
grep -iE "error|fatal" "$T/sshd.log" | grep -v "Connection closed\|Received disconnect" | head -3
exit $rc

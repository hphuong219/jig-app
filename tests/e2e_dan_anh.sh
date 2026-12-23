#!/bin/bash
# Dán ảnh vào terminal (AC-108) qua master ssh thật tới sshd thử chỉ nghe loopback, tmux thật trên socket riêng của lần chạy.
# Không chạm Host thật, không dùng khoá hay ~/.ssh của người dùng, không dùng socket tmux fa-cau. Chạy TRÊN MAC: /bin/bash tests/e2e_dan_anh.sh
set -u
D="$(cd "$(dirname "$0")/.." && pwd)"
T=$(mktemp -d /tmp/jig-anh.XXXXXX); case "$T" in /tmp/jig-anh.*) ;; *) exit 3;; esac
SOCK="jig-thu-anh-$$"; TM=/opt/homebrew/bin/tmux
PS=()
don() { "$TM" -L "$SOCK" kill-server >/dev/null 2>&1; /usr/bin/ssh -F "$T/cfg" -o ControlPath="$T/dk/%n" -O exit thu >/dev/null 2>&1; for p in "${PS[@]}"; do kill "$p" 2>/dev/null; done; sleep 0.3; rm -rf "$T"; }
trap don EXIT
ssh-keygen -q -t ed25519 -N '' -f "$T/khoa"; ssh-keygen -q -t ed25519 -N '' -f "$T/host"
cp "$T/khoa.pub" "$T/auth"; chmod 600 "$T/auth"; mkdir -m 700 "$T/dk" "$T/h" "$T/rtmp"
SP=$((30000 + RANDOM % 20000))
printf 'Port %s\nListenAddress 127.0.0.1\nHostKey %s/host\nAuthorizedKeysFile %s/auth\nPidFile %s/sshd.pid\nUsePAM no\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nSetEnv HOME=%s/h\n' "$SP" "$T" "$T" "$T" "$T" > "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e 2> "$T/sshd.log" & PS+=($!)
printf 'Host thu\n  HostName 127.0.0.1\n  Port %s\n  User %s\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n' "$SP" "$(id -un)" "$T" "$T" > "$T/cfg"
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$T/cfg" > "$T/ssh"; chmod +x "$T/ssh"
for i in $(seq 1 50); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
"$T/ssh" -o ControlMaster=yes -o ControlPath="$T/dk/%n" -o ControlPersist=60 -o BatchMode=yes -N -f thu || { echo "HONG không mở được master"; tail -5 "$T/sshd.log"; exit 1; }
HOME="$T/h" CAU_SSH_BIN="$T/ssh" CAU_SSH_DK="$T/dk" CAU_TMUX="$TM" CAU_MA_TEP="$T/h/ma.json" CAU_NHAT_KY="$T/h/nk.log" JIG_THU="$T" JIG_SOCK="$SOCK" /opt/homebrew/bin/python3 - "$D" <<'PY'
import base64, io, os, stat, subprocess, sys, time
sys.path.insert(0, sys.argv[1])
import devops_cau as C
T, SOCK = os.environ["JIG_THU"], os.environ["JIG_SOCK"]
C.SSH_SOCK = SOCK  # không đụng socket fa-cau của Jig thật
# sshd của macOS tự đặt TMPDIR theo thư mục tạm của user và bỏ qua SetEnv: ép TMPDIR trong chính lệnh gửi lên Host thử,
# để không bao giờ ghi hay đổi tên gì trong thư mục tạm thật của người dùng.
_lenh = C.ssh_commands
C.ssh_commands = lambda h, l: _lenh(h, f"TMPDIR={T}/rtmp; export TMPDIR; " + l)
hong = 0
def kiem(ten, dung, them=""):
    global hong
    print(("ok   " if dung else "HONG ") + "AC-108 " + ten + ("" if dung else " | " + str(them)[:200])); hong += not dung
class Yeu:
    def __init__(s, than, loai="image/png", host="thu", n=None):
        s.headers = {"Content-Length": str(len(than) if n is None else n), "X-Fa-Host": host, "X-Fa-Loai": loai}; s.rfile = io.BytesIO(than)
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")
phien = C.session_name("thu")
subprocess.run([C.TMUX, "-L", SOCK, "new-session", "-d", "-s", phien, "-x", "220", "-y", "20", "sh -c \"printf '\\033[?2004h'; exec cat -v\""], check=True)
C.ssh_sessions["thu"] = {"phien": phien}
man = lambda: subprocess.run([C.TMUX, "-L", SOCK, "capture-pane", "-p", "-t", f"={phien}:"], capture_output=True, text=True).stdout
k = C.ssh_paste_image(Yeu(PNG))
duong = k.get("duong", "")
kiem("ảnh PNG ghi lên Host trong thư mục tạm riêng của user", k.get("ok") and duong.startswith(f"{T}/rtmp/jig-anh-{os.getuid()}/jig-") and duong.endswith(".png"), k)
kiem("đúng từng byte", os.path.isfile(duong) and open(duong, "rb").read() == PNG)
kiem("tệp 600, thư mục 700", os.path.isfile(duong) and stat.S_IMODE(os.stat(duong).st_mode) == 0o600 and stat.S_IMODE(os.stat(os.path.dirname(duong)).st_mode) == 0o700)
time.sleep(0.4)
m = man()
kiem("đường dẫn dán vào terminal như một lần paste (bracketed)", duong in m and "^[[200~" in m and "^[[201~" in m, m.strip()[-300:])
cu = os.path.join(os.path.dirname(duong), "jig-cu.png")
open(cu, "wb").write(PNG); t0 = time.time() - 2 * 86400; os.utime(cu, (t0, t0))
k2 = C.ssh_paste_image(Yeu(PNG))
kiem("ảnh quá một ngày tự xoá ở lần dán sau, ảnh mới còn", k2.get("ok") and not os.path.exists(cu) and os.path.exists(duong), k2)
so = len(os.listdir(os.path.dirname(duong)))
kiem("không phải ảnh thì từ chối, không ghi gì", "loi" in C.ssh_paste_image(Yeu(b"#!/bin/sh\nrm -rf ~\n")) and len(os.listdir(os.path.dirname(duong))) == so)
kiem("loại khác ảnh thì từ chối", "loi" in C.ssh_paste_image(Yeu(PNG, loai="text/html")))
y = Yeu(b"x" * 64, n=21 * 1024 * 1024)
kiem("quá 20 MB thì từ chối", "20 MB" in C.ssh_paste_image(y).get("loi", ""))
kiem("Host chưa mở thì từ chối", "closed" in C.ssh_paste_image(Yeu(PNG, host="khac")).get("loi", ""))
d = os.path.dirname(duong)
if not d.startswith(T + "/"):
    print("HONG thư mục ảnh không nằm trong thư mục của lần chạy, dừng trước bước symlink:", d); sys.exit(1)
os.rename(d, d + ".that"); os.mkdir(f"{T}/rtmp/khac", 0o700); os.symlink(f"{T}/rtmp/khac", d)
k3 = C.ssh_paste_image(Yeu(PNG))
kiem("thư mục ảnh là symlink thì từ chối, không ghi theo symlink", "private folder" in k3.get("loi", "") and os.listdir(f"{T}/rtmp/khac") == [], k3)
nk = open(f"{T}/h/nk.log", encoding="utf-8").read() if os.path.exists(f"{T}/h/nk.log") else ""
kiem("nhật ký chỉ có đường dẫn và cỡ", "SSH-ANH" in nk and "iVBOR" not in nk and "PNG" not in nk.replace(".png", ""))
ps = subprocess.run(["ps", "-axo", "command"], capture_output=True, text=True).stdout
kiem("không thêm kết nối ssh nào ngoài master", sum(1 for x in ps.splitlines() if "/usr/bin/ssh -F" in x and " thu" in x and "-O" not in x) == 1)
print(f"{'HONG' if hong else 'XONG'}: {hong} hỏng")
sys.exit(1 if hong else 0)
PY

#!/bin/bash
# e2e_cong_cu.sh — AC-170 (FR-83), chạy TRÊN MAC: cầu thử mở như app mở từ Finder (PATH hệ thống, không /opt/homebrew, không login shell)
# → Setup báo tmux, ttyd Not found, màn SSH báo thiếu kèm Open Setup; nhập đường ở Setup → mở terminal thật tới sshd thử
# (ttyd → tmux → ssh → shell); mở lại cầu vẫn nhớ đường. Lượt hai: login shell thật (zsh -ilc với .zprofile thêm /opt/homebrew) tự dò ra.
# Cuối: swiftc -typecheck app/main.swift (hàm tìm python3). ANH=<thư mục> thì chụp mục Tools on this Mac và màn SSH ở 1280, 1024.
# Cổng 8491 (cầu), 8492 (sshd), 8493–8498 (ttyd), 8499 (Chrome). Mọi tệp ở /tmp/jigC/e2e.*: HOME, cache cong-cu.json, mã, khoá app, socket tmux.
# Không chạm cầu thật 8301, ~/.config/fa-cau, phiên tmux của người dùng, /Applications/Jig.app.
set -u
D="$(cd "$(dirname "$0")/.." && pwd)"
PY=/opt/homebrew/bin/python3; NODE=/opt/homebrew/bin/node; TM=/opt/homebrew/bin/tmux; TTYD=/opt/homebrew/bin/ttyd
mkdir -p /tmp/jigC
T=$(mktemp -d /tmp/jigC/e2e.XXXXXX); case "$T" in /tmp/jigC/e2e.*) ;; *) exit 3;; esac
mkdir -m 700 "$T/tm" || exit 3  # trước trap và trước khi mở cầu: TMUX_TMPDIR trỏ chỗ không có thì tmux dùng socket fa-cau thật
THAT=~/.config/fa-cau/cong-cu.json; TRUOC=$(stat -f %m "$THAT" 2>/dev/null || echo khong)
PC=""; PS=""; PG=""
dung_cau() { [ -n "$PC" ] && { kill "$PC" 2>/dev/null; for i in $(seq 1 30); do kill -0 "$PC" 2>/dev/null || break; sleep 0.1; done; kill -9 "$PC" 2>/dev/null; }; PC=""; }
# Tắt tmux thử theo đường socket (-S): không có socket thử thì không gọi tmux. Không dùng -L ở đây: nó rơi về server thật của người dùng.
tat_tmux() { local s; for s in "$T"/tm/tmux-*/fa-cau; do [ -S "$s" ] && "$TM" -S "$s" kill-server 2>/dev/null; done; true; }
don() {
  dung_cau
  for p in $PG $PS; do kill "$p" 2>/dev/null; done
  tat_tmux
  /usr/bin/ssh -F "$T/cfg" -o ControlPath="$T/dk/%n" -O exit thu >/dev/null 2>&1
  sleep 0.3; rm -rf "$T"
}
trap don EXIT
hong=0
kiem() { if [ "$2" = 0 ]; then echo "ok   AC-170 $1"; else echo "HONG AC-170 $1${3:+  ($3)}"; hong=$((hong + 1)); fi; }

# sshd thử chỉ nghe loopback, khoá tạo riêng cho lần chạy này
mkdir -m 700 "$T/h" "$T/dk" "$T/h2"
ssh-keygen -q -t ed25519 -N '' -f "$T/khoa"; ssh-keygen -q -t ed25519 -N '' -f "$T/host"; cp "$T/khoa.pub" "$T/auth"; chmod 600 "$T/auth"
printf 'Port 8492\nListenAddress 127.0.0.1\nHostKey %s/host\nAuthorizedKeysFile %s/auth\nPidFile %s/sshd.pid\nUsePAM no\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\n' "$T" "$T" "$T" > "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e 2> "$T/sshd.log" & PS=$!
printf 'Host thu\n  HostName 127.0.0.1\n  Port 8492\n  User %s\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n' "$(id -un)" "$T" "$T" > "$T/cfg"
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$T/cfg" > "$T/ssh"; chmod +x "$T/ssh"
for i in $(seq 1 50); do nc -z 127.0.0.1 8492 2>/dev/null && break; sleep 0.1; done

# Cầu như mở từ Finder: env sạch, PATH hệ thống. Thư mục quen chỉ còn /usr/bin:/bin, không login shell: máy không có Homebrew.
chay_cau() {  # $1: HOME, các tham số sau: biến thêm
  local nha=$1; shift
  (cd "$D" && exec env -i HOME="$nha" USER="$(id -un)" PATH=/usr/bin:/bin:/usr/sbin:/sbin LANG=en_US.UTF-8 TMUX_TMPDIR="$T/tm" CAU_TERM=ttyd \
    CAU_PORT=8491 CAU_SSH_CONG=8493 CAU_SSH_GIU=0 CAU_SSH_BIN="$T/ssh" CAU_SSH_CONFIG="$T/cfg" CAU_SSH_DK="$T/dk" \
    CAU_CONG_CU_TEP="$nha/cong-cu.json" CAU_VAI_MAC_DINH=ops CAU_MA_TEP="$nha/ma.json" CAU_KHOA_APP_TEP="$nha/khoa" CAU_NHAT_KY="$nha/nk.log" CAU_ARGO_TOKEN="$nha/argo.token" \
    DEVOPS_TOOL_HOME="$nha/goc" "$@" "$PY" devops_cau.py) >> "$T/cau.log" 2>&1 &
  PC=$!
  for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 http://127.0.0.1:8491/phien-ban && return 0; sleep 0.25; done
  return 1
}
chay_cau "$T/h" CAU_CONG_CU_THU_MUC=/usr/bin:/bin CAU_CONG_CU_SHELL= || { echo "HONG cầu không lên"; tail -20 "$T/cau.log"; exit 1; }
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --use-mock-keychain --remote-debugging-port=8499 --user-data-dir="$T/chrome" --no-first-run --disable-gpu about:blank > /dev/null 2>&1 & PG=$!
for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 http://127.0.0.1:8499/json/version && break; sleep 0.25; done

# Lượt một: bấm thật trên Setup và SSH
T="$T" TM="$TM" TTYD="$TTYD" "$NODE" "$D/tests/e2e_cong_cu.cjs" pha1; kiem "lượt bấm Setup và SSH (e2e_cong_cu.cjs pha1)" $?
CACHE=$(cat "$T/h/cong-cu.json" 2>/dev/null)
echo "$CACHE" | "$PY" -c 'import json,sys;d=json.load(sys.stdin);sys.exit(0 if d["tmux"]["duong"]=="/opt/homebrew/bin/tmux" and d["tmux"]["nguon"]=="nguoi-dung" and d["ttyd"]["nguon"]=="nguoi-dung" and d["tmux"]["luc"]>0 else 1)'
kiem "cache trong HOME thử có tmux, ttyd do người dùng đặt kèm lúc đặt" $? "$CACHE"

# Mở lại cầu: không nhập lại
dung_cau
tat_tmux
chay_cau "$T/h" CAU_CONG_CU_THU_MUC=/usr/bin:/bin CAU_CONG_CU_SHELL= || { echo "HONG cầu không lên lần hai"; exit 1; }
T="$T" TM="$TM" TTYD="$TTYD" "$NODE" "$D/tests/e2e_cong_cu.cjs" pha2; kiem "mở lại cầu: Setup vẫn có đường đã đặt, SSH mở được" $?

# Lượt hai: login shell thật của macOS, không biến, không nhập. .zprofile thêm /opt/homebrew/bin như brew shellenv.
dung_cau
tat_tmux
printf 'export PATH=/opt/homebrew/bin:$PATH\n' > "$T/h2/.zprofile"
chay_cau "$T/h2" CAU_CONG_CU_THU_MUC=/usr/bin:/bin SHELL=/bin/zsh || { echo "HONG cầu không lên lượt hai"; exit 1; }
for i in $(seq 1 40); do [ -f "$T/h2/cong-cu.json" ] && break; sleep 0.25; done
"$PY" - "$T/h2/cong-cu.json" <<'PY'
import json, sys
d = json.load(open(sys.argv[1]))
ok = all(d.get(t, {}).get("duong") == f"/opt/homebrew/bin/{t}" and d[t]["nguon"] == "tu-dong" for t in ("tmux", "ttyd", "node"))
print(("ok   " if ok else "HONG ") + "AC-170 login shell thật (zsh -ilc, .zprofile) cho cầu tìm tmux, ttyd, node ở /opt/homebrew; cache nguồn tu-dong")
sys.exit(0 if ok else 1)
PY
[ $? = 0 ] || hong=$((hong + 1))
S=$(curl -s http://127.0.0.1:8491/cai-dat/trang-thai)
echo "$S" | "$PY" -c 'import json,sys;d={c["ten"]:c for c in json.load(sys.stdin)["cong_cu"]};sys.exit(0 if d["tmux"]["co"] and d["ttyd"]["co"] and d["tmux"]["nguon"]=="cache" else 1)'
kiem "Setup lượt hai: tmux, ttyd found, không cần nhập" $?
T="$T" TM="$TM" TTYD="$TTYD" "$NODE" "$D/tests/e2e_cong_cu.cjs" pha3; kiem "lượt hai trên Setup: mọi công cụ found (e2e_cong_cu.cjs pha3)" $?
dung_cau

# Không ghi vào ~/.config/fa-cau thật
SAU=$(stat -f %m "$THAT" 2>/dev/null || echo khong); [ "$TRUOC" = "$SAU" ]; kiem "~/.config/fa-cau/cong-cu.json thật không đổi" $? "$TRUOC → $SAU"

# Hàm tìm python3 của app biên dịch được
SP=$HOME/.cache/jig/sparkle-2.10.1
if [ -d "$SP/Sparkle.framework" ]; then
  swiftc -typecheck -swift-version 5 -target arm64-apple-macos13.0 -F "$SP" "$D/app/main.swift" 2> "$T/swift.log"; kiem "swiftc -typecheck app/main.swift" $? "$(head -c 400 "$T/swift.log")"
else
  echo "bỏ qua swiftc: chưa có $SP"
fi
grep -v '^$' "$T/cau.log" | grep -iv "Jenkins bridge" | head -5 | sed "s#$T#~#g"
echo "e2e_cong_cu: $hong HONG"
exit $((hong > 0))

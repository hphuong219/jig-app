#!/bin/bash
# Chạy toàn bộ phép đo của spike trên Mac rồi dọn tiến trình. Kết quả ở /tmp/jigS/kq-wk.json, kq-chrome.json, rss.txt.
# Dùng: bash chay.sh [wk] [chrome]   (mặc định cả hai). Không đụng cầu thật 8301, ~/cfm-devops-console hay /Applications/Jig.app.
set -eu
H=$(cd "$(dirname "$0")" && pwd)
D=${SPIKE_DIR:-/tmp/jigS}
export SPIKE_DIR=$D TMUX_TMPDIR=$D
unset TMUX
PY=/opt/homebrew/bin/python3
NODE=/opt/homebrew/bin/node
TTYD=/opt/homebrew/bin/ttyd
T=(/opt/homebrew/bin/tmux -u -L spike -f /dev/null)
mkdir -p -m 700 "$D"
PIDS=()
don() {
  for p in "${PIDS[@]}"; do kill "$p" 2>/dev/null || true; done
  "${T[@]}" kill-server 2>/dev/null || true
}
trap don EXIT

"${T[@]}" new-session -d -s spike -x 120 -y 40 /bin/zsh -f \; set -g status off \; new-window -d /bin/zsh -f
sleep 0.5
"${T[@]}" send-keys -t spike:0 'clear; echo WIN-A' Enter
"${T[@]}" send-keys -t spike:1 'clear; echo WIN-B' Enter
"$PY" - "$D/5mb.txt" <<'EOF'
import sys
line = "0123456789 abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ tiếng Việt\n".encode()
with open(sys.argv[1], "wb") as f:
    n = 5 * 1024 * 1024
    f.write((line * (n // len(line) + 1))[:n])
EOF

"$PY" "$H/server.py" 8341 > "$D/server.log" 2>&1 & PIDS+=($!)
"$TTYD" -i 127.0.0.1 -p 8342 -W -t scrollback=0 "${T[@]}" new-session -A -s ttydv /bin/zsh -f > "$D/ttyd.log" 2>&1 & PIDS+=($!)
LONG=$(cd "$H" && "$PY" -c 'import server; print(server.long_command(10000))')
"$TTYD" -i 127.0.0.1 -p 8343 -W "${T[@]}" new-session -A -s ttydlong "$LONG" > "$D/ttyd-long.log" 2>&1 & PIDS+=($!)
[ -x "$D/wk" ] || swiftc -parse-as-library -swift-version 5 -framework Cocoa -framework WebKit "$H/wk.swift" -o "$D/wk" 2> "$D/swiftc.log"
sleep 1

for b in "${@:-wk chrome}"; do
  for x in $b; do SPIKE_DIR=$D "$NODE" "$H/run.cjs" "$x" > "$D/run-$x.log" 2>&1 || echo "run $x thoát $?"; done
done
ps -o pid,rss,command -p "$(IFS=,; echo "${PIDS[*]}")" > "$D/rss.txt" 2>&1 || true
"${T[@]}" list-sessions >> "$D/rss.txt" 2>&1 || true
echo xong

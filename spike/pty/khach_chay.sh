#!/bin/bash
# Đo phần không cần trình duyệt (khach.py) ở máy bất kỳ có tmux, rồi dọn hết. Không bật trình duyệt.
# Dùng: SPIKE_DIR=/tmp/jigS SPIKE_TMUX=$(command -v tmux) SPIKE_SHELL="/bin/zsh -f" bash khach_chay.sh [cổng]
set -eu
H=$(cd "$(dirname "$0")" && pwd)
PORT=${1:-8341}
export SPIKE_DIR=${SPIKE_DIR:-/tmp/jigS} TMUX_TMPDIR=${SPIKE_DIR:-/tmp/jigS}
export SPIKE_TMUX=${SPIKE_TMUX:-$(command -v tmux)} SPIKE_SHELL=${SPIKE_SHELL:-/bin/zsh -f}
unset TMUX
PY=${PY:-python3}
T=("$SPIKE_TMUX" -u -L spike -f /dev/null)
mkdir -p -m 700 "$SPIKE_DIR"
SRV=
don() { [ -n "$SRV" ] && kill "$SRV" 2>/dev/null; "${T[@]}" kill-server 2>/dev/null || true; }
trap don EXIT
# shellcheck disable=SC2086
"${T[@]}" new-session -d -s spike -x 120 -y 40 $SPIKE_SHELL \; set -g status off \; new-window -d $SPIKE_SHELL
sleep 0.5
"${T[@]}" send-keys -t spike:0 'clear; echo WIN-A' Enter
"${T[@]}" send-keys -t spike:1 'clear; echo WIN-B' Enter
"$PY" - "$SPIKE_DIR/5mb.txt" <<'EOF'
import sys
line = "0123456789 abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ tiếng Việt\n".encode()
n = 5 * 1024 * 1024
open(sys.argv[1], "wb").write((line * (n // len(line) + 1))[:n])
EOF
"$PY" "$H/server.py" "$PORT" > "$SPIKE_DIR/server.log" 2>&1 & SRV=$!
sleep 0.8
"$PY" "$H/khach.py" "$PORT" "$SPIKE_TMUX" | tee "$SPIKE_DIR/kq-khach.json"
ps -o pid,rss,args -p "$SRV" | tail -1 | sed 's/^/server: /'

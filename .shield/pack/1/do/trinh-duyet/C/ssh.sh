#!/bin/bash
# Kịch bản chạy bên trong tests/C_thu.sh (bản sao e2e_thu.sh của lát C): T, E2E_URL, SOCK, TMUX_TMPDIR, SSH_THU, KHOI đã có.
# Mở Chrome headless riêng của lát C ở cổng CDP (CONG+11), chạy C/ssh.cjs cho UNIT, tắt Chrome.
set -u
D=$(cd "$(dirname "$0")" && pwd)
case "$E2E_URL" in *:8301*) echo "KHONG-DO trỏ cầu thật"; exit 3;; esac
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port="$CDP" --user-data-dir="$T/chrome-C" --no-first-run --no-default-browser-check --disable-gpu about:blank > /dev/null 2>&1 &
PG=$!; trap 'kill $PG 2>/dev/null; sleep 0.5; kill -9 $PG 2>/dev/null' EXIT
for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CDP/json/version" && break; sleep 0.25; done
curl -s -o /dev/null --max-time 2 "http://127.0.0.1:$CDP/json/version" || { echo "KHONG-DO Chrome của lát C không mở CDP $CDP"; exit 3; }
/opt/homebrew/bin/node "$D/ssh.cjs"

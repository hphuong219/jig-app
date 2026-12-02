#!/bin/bash
# Chạy một phép đo của lăng kính trinh-duyet: đẩy lib và kịch bản sang Mac, chạy ở đó, trả 0 giữ, 1 phá, 3 không đo được.
ID=$1; HAN=${2:-420}
D=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
CF="$HOME/projects/phuonglh/.tailscale/ssh_config"
[ -f "$CF" ] || { echo "thiếu ssh_config tailscale"; exit 3; }
S=(ssh -F "$CF" -o BatchMode=yes -o ConnectTimeout=15 mac)
W=.cache/pt-promote/lk/trinh-duyet-hunter
"${S[@]}" "mkdir -p ~/$W" </dev/null || { echo "không nối được Mac"; exit 3; }
for f in _lib.cjs "$ID.cjs"; do
  "${S[@]}" "cat > ~/$W/$f" < "$D/$f" || { echo "không đẩy được $f"; exit 3; }
done
timeout "$HAN" "${S[@]}" "cd ~/$W && T=\$HOME/.cache/pt-promote/ssh-thu /opt/homebrew/bin/node $ID.cjs" </dev/null
rc=$?
case $rc in 0|1) exit $rc;; *) echo "không đo được, mã $rc"; exit 3;; esac

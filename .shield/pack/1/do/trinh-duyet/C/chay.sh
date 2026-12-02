#!/bin/bash
# Lát C của lăng kính trinh-duyet: đẩy mã sang Mac (/tmp/jigC-src), chạy một phép đo ở đó, kéo log về log/C/<ID>.log.
#   bash C/chay.sh <loai: ssh|cd|tinh> <ID> [biến=giá trị ...]   → 0 bất biến giữ · 1 bị phá · 3 không đo được
# Chỉ dùng cổng 8751–8799, thư mục /tmp/jigC-src và ~/jig-lk/C trên Mac; không chạm cầu thật 8301, tmux -L jig thật, /Applications/Jig.app.
set -u
LOAI=${1:?loai}; ID=${2:?ID}; shift 2
D=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd); GOC=$(cd "$D/../../../../../.." && pwd)
[ -f "$GOC/build-app.sh" ] || { echo "không thấy gốc Jig từ $D"; exit 3; }
CF="$HOME/projects/phuonglh/.tailscale/ssh_config"; [ -f "$CF" ] || { echo "thiếu ssh_config tailscale"; exit 3; }
S=(ssh -F "$CF" -o BatchMode=yes -o ConnectTimeout=15 mac)
"${S[@]}" "mkdir -p ~/jig-lk/C/log" </dev/null || { echo "không nối được Mac"; exit 3; }
rsync -az --exclude .git --exclude node_modules --exclude __pycache__ --exclude build --exclude .shield/claims --exclude .shield/receipts --exclude .shield/pack/1/do/trinh-duyet/log \
  -e "ssh -F $CF -o BatchMode=yes" "$GOC/" mac:/tmp/jigC-src/ || { echo "rsync hỏng"; exit 3; }
ENVS=""; for a in "$@"; do ENVS+=" $(printf %q "$a")"; done
timeout 1500 "${S[@]}" "env$ENVS /bin/bash /tmp/jigC-src/.shield/pack/1/do/trinh-duyet/C/mac.sh $LOAI $ID" </dev/null
rc=$?
"${S[@]}" "cat ~/jig-lk/C/log/$ID.log" </dev/null > "$D/../log/C/$ID.log" 2>/dev/null
tail -40 "$D/../log/C/$ID.log"
case $rc in 0|1) exit $rc;; *) echo "không đo được, mã $rc"; exit 3;; esac

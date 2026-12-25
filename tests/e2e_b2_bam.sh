#!/bin/bash
# e2e màn SSH bấm thật (AC-122, AC-123, AC-150) trên Mac: tự dựng cầu thử rồi chạy tests/e2e_b2_bam.cjs qua Chrome CDP 9222 (không launch).
# Cầu thử: sshd loopback, Host "srv", socket tmux riêng, bản sao mã ở $T/src (không sửa thư mục đang chạy). Không đụng cầu thật 8301.
# Gọi: python3 .sas-jig/shield/mac.py e2e tests/e2e_b2_bam.sh   (hay chạy thẳng trên Mac). Đổi CONG (cầu, 7 cổng liền nhau từ đó) và T (dưới /tmp/jig-b2…) nếu trùng.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:-8431}; T=${T:-/tmp/jig-b2-$CONG}; SOCK=jig-thu-b2
# T bị rm -rf và pkill bên dưới: chỉ nhận thư mục riêng của bài này dưới /tmp, không nhận T của kịch bản khác, HOME hay đường có ..
case "$T" in *..*) echo "VO T không được có ..: $T"; exit 2 ;; /tmp/jig-b2*) ;; *) echo "VO T phải nằm dưới /tmp/jig-b2…: $T"; exit 2 ;; esac
[ "$CONG" = 8301 ] && { echo "VO đang trỏ cổng cầu thật 8301"; exit 2; }
curl -s -m 3 -o /dev/null http://127.0.0.1:9222/json/version || { echo "VO chưa có Chrome CDP 127.0.0.1:9222 trên Mac"; exit 3; }
rm -rf "$T"; mkdir -p "$T/dk" "$T/tm" "$T/src"; chmod 700 "$T/dk"
PS=()
don() { TMUX_TMPDIR="$T/tm" /opt/homebrew/bin/tmux -L "$SOCK" kill-server >/dev/null 2>&1; for p in "${PS[@]}"; do kill "$p" 2>/dev/null; done; pkill -f "$T/" 2>/dev/null; rm -rf "$T"; }
trap don EXIT
rsync -a --exclude .git --exclude node_modules --exclude __pycache__ "$D/" "$T/src/"
sed -i '' "s/^SSH_SOCK = \"fa-cau\"/SSH_SOCK = \"$SOCK\"/" "$T/src/cau/config.py"; grep -q "^SSH_SOCK = \"$SOCK\"" "$T/src/cau/config.py" || { echo "VO không đổi được SSH_SOCK"; exit 4; }
ssh-keygen -q -t ed25519 -N '' -f "$T/khoa"; ssh-keygen -q -t ed25519 -N '' -f "$T/host"; cp "$T/khoa.pub" "$T/auth"; chmod 600 "$T/auth"
SP=$((30000 + RANDOM % 20000))
printf 'Port %s\nListenAddress 127.0.0.1\nHostKey %s/host\nAuthorizedKeysFile %s/auth\nPidFile %s/sshd.pid\nUsePAM no\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nAllowTcpForwarding yes\nSetEnv LANG=en_US.UTF-8 TMUX_TMPDIR=%s/tm\n' "$SP" "$T" "$T" "$T" "$T" > "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e 2> "$T/sshd.log" & PS+=($!)
printf 'Host srv\n  HostName 127.0.0.1\n  Port %s\n  User %s\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n' "$SP" "$(id -un)" "$T" "$T" > "$T/cfg"
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$T/cfg" > "$T/ssh"; chmod +x "$T/ssh"
for i in $(seq 1 50); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
(cd "$T/src" && exec env CAU_TERM=ttyd CAU_PORT="$CONG" CAU_SSH_CONG=$((CONG + 1)) CAU_SSH_GIU=0 TMUX_TMPDIR="$T/tm" CAU_SSH_BIN="$T/ssh" CAU_SSH_CONFIG="$T/cfg" CAU_SSH_DK="$T/dk" CAU_VAI_MAC_DINH=ops CAU_MA_TEP="$T/ma.json" CAU_KHOA_APP_TEP="$T/khoa-app" CAU_NHAT_KY="$T/nk.log" CAU_THAO_TAC="$T/tt.jsonl" /opt/homebrew/bin/python3 devops_cau.py > "$T/cau.out" 2>&1) & PS+=($!)
for i in $(seq 1 50); do curl -s -o /dev/null "http://127.0.0.1:$CONG/" && break; sleep 0.2; done
E2E_URL="http://127.0.0.1:$CONG/" E2E_HOST=srv E2E_GOC="$T/src/" /opt/homebrew/bin/node "$T/src/tests/e2e_b2_bam.cjs"

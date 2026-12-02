#!/bin/bash
# AC-140 e2e trên Mac: cầu thử + sshd thử loopback (Host "srv"), đo cắt master → trang thấy đứt (tests/e2e_su_kien.cjs).
# Chạy trên BẢN SAO của cfm-devops-console nằm dưới /tmp (tệp cau/config.py bị sed SSH_SOCK), Chrome của Mac mở CDP 9222.
#   CONG=<cổng cầu thử, không phải 8301> T=<thư mục thử, dưới /tmp> /bin/bash tests/e2e_su_kien.sh
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:?}; T=${T:?}; SOCK=${SOCK:-jig-thu-sk}
case "$D" in /tmp/*) ;; *) echo "Chỉ chạy trên bản sao dưới /tmp: tệp cau/config.py sẽ bị sửa"; exit 3;; esac
case "$T" in /tmp/*) ;; *) echo "T phải nằm dưới /tmp"; exit 3;; esac
[ "$CONG" = 8301 ] && { echo "Không trỏ cầu thật 8301"; exit 3; }
TM=/opt/homebrew/bin/tmux; rm -rf "$T"; mkdir -p "$T/dk" "$T/tm" "$T/nha"; chmod 700 "$T/dk"
PS=()
don() { TMUX_TMPDIR="$T/tm" "$TM" -L "$SOCK" kill-server >/dev/null 2>&1; "$T/ssh" -o ControlPath="$T/dk/%n" -O exit srv >/dev/null 2>&1; for p in "${PS[@]}"; do kill "$p" 2>/dev/null; done; pkill -f "$T/" 2>/dev/null; }
trap don EXIT
ssh-keygen -q -t ed25519 -N '' -f "$T/khoa"; ssh-keygen -q -t ed25519 -N '' -f "$T/host"; cp "$T/khoa.pub" "$T/auth"; chmod 600 "$T/auth"
SP=$((30000 + RANDOM % 20000))
printf 'Port %s\nListenAddress 127.0.0.1\nHostKey %s/host\nAuthorizedKeysFile %s/auth\nPidFile %s/sshd.pid\nUsePAM no\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nSetEnv LANG=en_US.UTF-8\n' "$SP" "$T" "$T" "$T" > "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e 2> "$T/sshd.log" & PS+=($!)
printf 'Host srv\n  HostName 127.0.0.1\n  Port %s\n  User %s\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n' "$SP" "$(id -un)" "$T" "$T" > "$T/cfg"
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$T/cfg" > "$T/ssh"; chmod +x "$T/ssh"
for i in $(seq 1 50); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
sed -i '' "s/^SSH_SOCK = \"fa-cau\"/SSH_SOCK = \"$SOCK\"/" "$D/cau/config.py"; grep -q "^SSH_SOCK = \"$SOCK\"" "$D/cau/config.py" || exit 4
(cd "$D" && exec env CAU_TERM=ttyd CAU_PORT="$CONG" CAU_SSH_CONG=$((CONG + 2)) CAU_SSH_GIU=0 HOME="$T/nha" TMUX_TMPDIR="$T/tm" CAU_SSH_BIN="$T/ssh" CAU_SSH_CONFIG="$T/cfg" CAU_SSH_DK="$T/dk" \
  CAU_VAI_MAC_DINH=ops CAU_MA_TEP="$T/ma.json" CAU_KHOA_APP_TEP="$T/khoa-app" CAU_NHAT_KY="$T/nk.log" CAU_THAO_TAC="$T/tt.jsonl" /opt/homebrew/bin/python3 devops_cau.py > "$T/cau.out" 2>&1) & PS+=($!)
for i in $(seq 1 50); do curl -s -o /dev/null "http://127.0.0.1:$CONG/" && break; sleep 0.2; done
T="$T" E2E_URL="http://127.0.0.1:$CONG/" SSH_THU="$T/ssh" /opt/homebrew/bin/node "$D/tests/e2e_su_kien.cjs"
echo "thoat=$?"

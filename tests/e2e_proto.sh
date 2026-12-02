#!/bin/bash
# AC-160: màn SSH khớp prototype, đo trên trang đã render. Chạy trên Mac (python3 .sas-jig/shield/mac.py e2e tests/e2e_proto.sh), Chrome mở CDP 9222.
# Tự dựng mọi thứ trong T (mặc định /tmp/jigQ/e2e) rồi dọn: sshd thử loopback, Host "srv", cây thư mục mẫu, cầu thử cổng CONG (mặc định 8441,
# ttyd từ CONG+2), socket tmux riêng, CAU_MA_TEP và CAU_KHOA_APP_TEP trong T. Không đụng cầu thật 8301, ~/.ssh hay /Applications/Jig.app.
set -u
# Hai cờ terminal (AC-185): pty mặc định và đường lui ttyd, mỗi cờ một lượt với cầu và thư mục riêng; kiểm lề terminal đo khung đang hiện.
if [ -z "${E2E_PROTO_CO:-}" ]; then
  MA=0; for co in ttyd pty; do echo "== cờ $co"; E2E_PROTO_CO=$co T="${T:-/tmp/jigQ/e2e}-$co" /bin/bash "$0" || MA=1; done; exit $MA
fi
G=$(cd "$(dirname "$0")/.." && pwd); T=${T:-/tmp/jigQ/e2e}; CONG=${CONG:-8441}; SOCK=jig-thu-proto
case "$T" in /tmp/jig*) ;; *) echo "VO T phải nằm dưới /tmp/jig…: $T"; exit 2 ;; esac
[ "$CONG" = 8301 ] && { echo "VO đang trỏ cầu thật 8301"; exit 2; }
rm -rf "$T"; mkdir -p "$T/dk" "$T/tm" "$T/nha/du-an"; chmod 700 "$T/dk"
PS=()
don() { TMUX_TMPDIR="$T/tm" /opt/homebrew/bin/tmux -L "$SOCK" kill-server >/dev/null 2>&1; for p in "${PS[@]}"; do kill "$p" 2>/dev/null; done; pkill -f "$T/" 2>/dev/null; rm -rf "$T"; }
trap don EXIT
# Mã chạy là bản sao: sửa socket tmux ở bản sao, không đụng thư mục mã
rsync -a --exclude .git --exclude node_modules --exclude docs "$G/" "$T/src/"
sed -i '' "s/^SSH_SOCK = \"fa-cau\"/SSH_SOCK = \"$SOCK\"/" "$T/src/cau/config.py"; grep -q "^SSH_SOCK = \"$SOCK\"" "$T/src/cau/config.py" || { echo "VO không đổi được SSH_SOCK"; exit 4; }
# Cây mẫu giống ảnh của prototype
D="$T/nha/du-an"; mkdir -p "$D/app" "$D/docs" "$D/tests" "$D/ui"
printf '# Jig\n\nApp Mac.\n' > "$D/README.md"; printf 'check:\n\ttrue\n' > "$D/Makefile"; printf '1.11.2\n' > "$D/VERSION"; printf ':root{}\n' > "$D/ui/token.css"; printf '#!/bin/sh\n' > "$D/build-app.sh"
ssh-keygen -q -t ed25519 -N '' -f "$T/khoa"; ssh-keygen -q -t ed25519 -N '' -f "$T/host"; cp "$T/khoa.pub" "$T/auth"; chmod 600 "$T/auth"
SP=$((30000 + RANDOM % 20000))
printf 'Port %s\nListenAddress 127.0.0.1\nHostKey %s/host\nAuthorizedKeysFile %s/auth\nPidFile %s/sshd.pid\nUsePAM no\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nAllowTcpForwarding yes\nSetEnv LANG=en_US.UTF-8\n' "$SP" "$T" "$T" "$T" > "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e 2> "$T/sshd.log" & PS+=($!)
printf 'Host srv\n  HostName 127.0.0.1\n  Port %s\n  User %s\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n' "$SP" "$(id -un)" "$T" "$T" > "$T/cfg"
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$T/cfg" > "$T/ssh"; chmod +x "$T/ssh"
for i in $(seq 1 50); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
(cd "$T/src" && exec env CAU_TERM="$E2E_PROTO_CO" CAU_PORT="$CONG" CAU_SSH_CONG=$((CONG + 2)) CAU_SSH_GIU=0 TMUX_TMPDIR="$T/tm" CAU_SSH_BIN="$T/ssh" CAU_SSH_CONFIG="$T/cfg" CAU_SSH_DK="$T/dk" CAU_VAI_MAC_DINH=ops CAU_MA_TEP="$T/ma.json" CAU_KHOA_APP_TEP="$T/khoa-app" CAU_NHAT_KY="$T/nk.log" CAU_THAO_TAC="$T/tt.jsonl" /opt/homebrew/bin/python3 devops_cau.py > "$T/cau.out" 2>&1) & PS+=($!)
for i in $(seq 1 50); do curl -s -o /dev/null "http://127.0.0.1:$CONG/" && break; sleep 0.2; done
MA=AC-160 E2E_URL="http://127.0.0.1:$CONG/" GOC="$D" /opt/homebrew/bin/node "$G/tests/e2e_proto.cjs"; ma=$?
exit $ma

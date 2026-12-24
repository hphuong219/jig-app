#!/bin/bash
# e2e_thu.sh: dựng môi trường thử trên Mac rồi chạy một kịch bản e2e cần cầu thử, để `mac.py e2e` ghi được biên bản.
#   /bin/bash tests/e2e_thu.sh tests/e2e_xem_wk.sh        (mac.py gọi qua các vỏ tests/e2e_*_mac.sh)
# Làm: chép mã sang /tmp/jig-e2e/src (cau/config.py bị sed SSH_SOCK nên không chạy trên mã gốc), dựng sshd thử loopback
# với Host "srv", mở cầu thử cổng CONG (mặc định 8461) với mọi tệp trạng thái trong thư mục thử, chạy kịch bản với
# T, E2E_URL, SOCK, TMUX_TMPDIR, BAY, GIAI, SSH_THU, KHOI. CAU_TERM không đặt (hay rỗng) thì cầu theo mặc định của nó: đường PTY (FR-89); CAU_TERM=ttyd chạy đường lui ttyd. Không đụng cầu thật 8301, ~/.config/fa-cau (cong-cu.json, to-chuc.json đều trong thư mục thử), tmux của người dùng.
# Thoát bằng mã của kịch bản, hoặc 1 khi có dòng HONG dù kịch bản thoát 0; luôn dọn sshd, cầu, tmux thử và thư mục thử.
set -u
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy trên Mac"; exit 3; }
KB=${1:?kịch bản e2e}; NGUON=$(cd "$(dirname "$0")/.." && pwd)
CONG=${CONG:-8461}; [ "$CONG" = 8301 ] && { echo "Không trỏ cầu thật 8301"; exit 3; }
G=/tmp/jig-e2e-$CONG; D=$G/src; T=$G/t; SOCK=jig-thu-e2e-$CONG; TM=/opt/homebrew/bin/tmux
rm -rf "$G"; mkdir -p "$D" "$T/dk" "$T/tm" "$T/nha" "$T/tool"; chmod 700 "$T/dk"
rsync -a --exclude .git --exclude node_modules --exclude __pycache__ --exclude build "$NGUON/" "$D/"
PS=()
# Thư mục htm chỉ có khi GIU=1. Thiếu nó thì tmux rơi về socket thật (-L jig) của người dùng, nên phải kiểm có thư mục rồi mới tắt.
don() { TMUX_TMPDIR="$T/tm" "$TM" -L "$SOCK" kill-server >/dev/null 2>&1; [ -d "$T/htm" ] && TMUX_TMPDIR="$T/htm" "$TM" -L jig kill-server >/dev/null 2>&1; for p in "${PS[@]}"; do kill "$p" 2>/dev/null; done; pkill -f "$G/" 2>/dev/null; sleep 0.3; rm -rf "$G"; }
trap don EXIT
ssh-keygen -q -t ed25519 -N '' -f "$T/khoa"; ssh-keygen -q -t ed25519 -N '' -f "$T/host"; cp "$T/khoa.pub" "$T/auth"; chmod 600 "$T/auth"
SP=$((30000 + RANDOM % 20000))
# CAU_SSH_GIU=1 (mặc định của app, tmux trên Host): Host thử là chính Mac này qua sshd thử, nên tmux trên Host phải có socket riêng trong thư mục
# thử (TMUX_TMPDIR) và thấy được tmux của Homebrew; không thì đụng `-L jig` thật của người dùng. Mặc định của vỏ vẫn là 0 như trước.
GIU=${CAU_SSH_GIU:-0}; HTM_ENV=""; [ "$GIU" = 1 ] && { mkdir -p "$T/htm"; HTM_ENV=" TMUX_TMPDIR=$T/htm PATH=/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"; }
# THU_NHA=1 (tests/thu_tay.sh): Host thử có nhà riêng trong thư mục thử, để người thử bấm Explorer, xoá, sửa mà không chạm nhà thật trên Mac.
[ "${THU_NHA:-0}" = 1 ] && HTM_ENV="$HTM_ENV HOME=$T/nha"
printf 'Port %s\nListenAddress 127.0.0.1\nHostKey %s/host\nAuthorizedKeysFile %s/auth\nPidFile %s/sshd.pid\nUsePAM no\nStrictModes no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nAllowTcpForwarding yes\nSetEnv LANG=en_US.UTF-8%s\n' "$SP" "$T" "$T" "$T" "$HTM_ENV" > "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e 2> "$T/sshd.log" & PS+=($!)
printf 'Host srv\n  HostName 127.0.0.1\n  Port %s\n  User %s\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n' "$SP" "$(id -un)" "$T" "$T" > "$T/cfg"
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$T/cfg" > "$T/ssh"; chmod +x "$T/ssh"
for i in $(seq 1 50); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
sed -i '' "s/^SSH_SOCK = \"fa-cau\"/SSH_SOCK = \"$SOCK\"/" "$D/cau/config.py"; grep -q "^SSH_SOCK = \"$SOCK\"" "$D/cau/config.py" || { echo "HONG không đổi được SSH_SOCK"; exit 4; }
# claude giả (AC-182): cầu thử gõ lệnh này thay claude (CAU_CLAUDE_LENH), nên e2e không bao giờ chạy Claude Code thật. In dấu và thư mục làm việc, dòng riêng số và chữ các đối số (AC-639: Skip Permissions là `1:--dangerously-skip-permissions`; dòng cwd giữ nguyên vì e2e_gon2.cjs khớp cả dòng) rồi chờ một dòng như claude chờ người gõ; tty đóng thì thoát.
mkdir -p "$T/gia"; printf '#!/bin/sh\necho "JIG-CLAUDE-GIA cwd=$(pwd)"\necho "JIG-CLAUDE-ARGV $#:$*"\nread -r x\n' > "$T/gia/claude"; chmod +x "$T/gia/claude"
# pbcopy giả: cầu thử không bao giờ ghi vào clipboard thật của người đang dùng Mac. Chữ chép nằm ở $T/pb.txt, mỗi lần chép một dòng ở $T/pb.so.
printf '#!/bin/sh\ncat > "%s/pb.tam" && mv "%s/pb.tam" "%s/pb.txt" && echo "$LC_CTYPE" >> "%s/pb.so"\n' "$T" "$T" "$T" "$T" > "$T/gia/pbcopy"; chmod +x "$T/gia/pbcopy"
# DEVOPS_TOOL_HOME là thư mục rỗng: cầu thử không có skill Jenkins, Argo, AWS, nên trang nào gọi tới cũng không chạm hệ thống thật. Kịch bản cần dữ liệu giả (AC-190, AC-184) truyền E2E_TOOL_HOME khi gọi lại KHOI; không đọc DEVOPS_TOOL_HOME của shell ngoài, kẻo trỏ bộ công cụ thật.
# khoi.sh: dựng cầu thử; kịch bản cần khởi động lại cầu (AC-132) gọi lại tệp này qua KHOI. Đường đầy đủ tới devops_cau.py để pkill "$G/" bắt được cả cầu dựng lại.
cat > "$T/khoi.sh" <<K
cd "$D" && exec env DEVOPS_TOOL_HOME="\${E2E_TOOL_HOME:-$T/tool}" CAU_PORT="$CONG" CAU_SSH_CONG=$((CONG + 2)) CAU_SSH_GIU="$GIU" CAU_TERM="${CAU_TERM:-}" TMUX_TMPDIR="$T/tm" CAU_SSH_BIN="$T/ssh" CAU_SSH_CONFIG="$T/cfg" CAU_SSH_DK="$T/dk" \\
  CAU_VAI_MAC_DINH="\${CAU_VAI_MAC_DINH-ops}" CAU_MA_TEP="$T/ma.json" CAU_KHOA_APP_TEP="$T/khoa-app" CAU_NHAT_KY="$T/nk.log" CAU_THAO_TAC="$T/tt.jsonl" CAU_CONG_CU_TEP="$T/cong-cu.json" CAU_TO_CHUC_TEP="$T/to-chuc.json" CAU_PBCOPY="$T/gia/pbcopy" CAU_CLAUDE_LENH="$T/gia/claude" /opt/homebrew/bin/python3 "$D/devops_cau.py" >> "$T/cau.out" 2>&1
K
/bin/bash "$T/khoi.sh" & PS+=($!)
for i in $(seq 1 50); do curl -s -o /dev/null "http://127.0.0.1:$CONG/" && break; sleep 0.2; done
curl -s -o /dev/null "http://127.0.0.1:$CONG/" || { echo "HONG cầu thử không mở cổng $CONG"; tail -20 "$T/cau.out"; exit 5; }
T="$T" E2E_URL="http://127.0.0.1:$CONG/" SOCK="$SOCK" TMUX_TMPDIR="$T/tm" BAY=$((CONG + 10)) GIAI=$((CONG + 7)) SSH_THU="$T/ssh" KHOI="$T/khoi.sh" CAU_TERM="${CAU_TERM:-}" /bin/bash "$D/$KB" 2>&1 | tee "$G/log"
MA=${PIPESTATUS[0]}; grep -q "^HONG" "$G/log" && [ "$MA" = 0 ] && MA=1
echo "thoat=$MA"; exit $MA

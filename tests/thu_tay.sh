#!/usr/bin/env bash
# thu_tay.sh — chạy trên .203: mở một Jig thử trên Mac từ mã của nhánh đang đứng, để kiểm bằng tay mà không phát hành.
#   tests/thu_tay.sh        mở (chạy nền trên Mac; thoát app bằng ⌘Q là tự dọn)
#   tests/thu_tay.sh dung   tắt và dọn ngay
#   tests/thu_tay.sh log    xem nhật ký của lượt đang chạy
# Máy thử là máy mới: không đặt vai sẵn (CAU_VAI_MAC_DINH rỗng), nên Setup hiện các bước của FR-96, FR-109.
# Môi trường: mã chép sang /tmp/jigS-thu/src trên Mac; e2e_thu.sh dựng sshd thử với Host "srv" (tmux trên Host, nhà giả), cầu thử cổng 8471,
# tmux, nhật ký, mã xác nhận đều trong thư mục thử; app thử bundle id vn.classforme.jig.thu-tay. Không chạm Jig thật, cầu 8301, ~/.config/fa-cau.
set -euo pipefail
D="$(cd "$(dirname "$0")/.." && pwd)"; TS=/home/lab-cfm/projects/phuonglh/.tailscale; E="ssh -F $TS/ssh_config -o BatchMode=yes"; S=/tmp/jigS-thu
case "${1:-mo}" in
  # tmux thử chỉ tắt qua TMUX_TMPDIR của thư mục thử: thiếu biến này thì kill-server rơi vào tmux thật (-L jig) của người dùng.
  dung) $E mac "G=/tmp/jig-e2e-8471; [ -d \$G/t/tm ] && TMUX_TMPDIR=\$G/t/tm /opt/homebrew/bin/tmux -L jig-thu-e2e-8471 kill-server 2>/dev/null; [ -d \$G/t/htm ] && TMUX_TMPDIR=\$G/t/htm /opt/homebrew/bin/tmux -L jig kill-server 2>/dev/null; pkill -f '$S/src/tests/' ; pkill -f \$G/ ; sleep 1; rm -rf \$G $S; echo đã dọn" || true; exit 0 ;;
  log) $E mac "tail -40 $S/chay.log"; exit 0 ;;
esac
$E mac "pgrep -f '$S/src/tests/e2e_thu.sh' >/dev/null" && { echo "Đang có một lượt thử chạy. Dùng: tests/thu_tay.sh dung"; exit 1; }
$E mac "rm -rf $S && mkdir -p $S/src"
rsync -az --force --exclude .git --exclude node_modules --exclude __pycache__ --exclude build -e "$E" "$D/" mac:$S/src/
$E mac "cd $S/src && nohup env CONG=8471 CAU_SSH_GIU=1 THU_NHA=1 CAU_VAI_MAC_DINH= /bin/bash tests/e2e_thu.sh tests/thu_tay_mo.sh > $S/chay.log 2>&1 < /dev/null & echo đang dựng…"
for i in $(seq 1 90); do sleep 2; $E mac "grep -q '^MO app\|^HONG' $S/chay.log" && break; done
$E mac "grep '^MO app\|^HONG' $S/chay.log" || { echo "Chưa thấy app mở sau 3 phút, xem: tests/thu_tay.sh log"; exit 1; }

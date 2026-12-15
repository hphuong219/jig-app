#!/bin/bash
# AC-639 (FR-300, D-122) đầu-cuối phần cầu: POST /ssh/tab lam:'claude-nguy' trên cầu thử, Host "srv" là sshd thử có tmux (CAU_SSH_GIU=1).
# claude giả của e2e_thu.sh in `JIG-CLAUDE-ARGV <số đối số>:<các đối số>`: tab nguy phải ra đúng `1:--dangerously-skip-permissions`
# (cờ tách hai đối số send-keys -l thì Host gõ claude--dangerously-skip-permissions, dòng ARGV không bao giờ hiện), tab claude thường ra `0:`.
# Nhật ký cầu thử $T/nk.log có SSH-CLAUDE-NGUY. Không trình duyệt, không Claude Code thật. Chạy trên Mac:
#   CAU_SSH_GIU=1 THU_NHA=1 CONG=8475 /bin/bash tests/e2e_thu.sh man/ssh/tests/e2e_claude_nguy.sh
# (tự gọi e2e_thu.sh khi T chưa đặt, nên `python3 .sas-jig/shield/mac.py e2e man/ssh/tests/e2e_claude_nguy.sh` cũng được)
set -u
if [ -z "${T:-}" ]; then
  D0=$(cd "$(dirname "$0")/../../.." && pwd)
  CAU_SSH_GIU=1 THU_NHA=1 CONG=${CONG:-8475} exec /bin/bash "$D0/tests/e2e_thu.sh" man/ssh/tests/e2e_claude_nguy.sh
fi
TM=/opt/homebrew/bin/tmux
O=${E2E_URL%/}
post() { curl -s -H "Origin: $O" -H 'Content-Type: application/json' -d "$2" "$O$1"; }
kiem() { if [ "$2" = 1 ]; then echo "ok   AC-639 $1"; else echo "HONG AC-639 $1 ${3:-}"; fi; }
pane_txt() { TMUX_TMPDIR="$T/tm" "$TM" -L "$SOCK" capture-pane -p -J -S -200 -t "$1" 2>/dev/null; }
D="$T/nha/du an"; mkdir -p "$D"

post /ssh/mo '{"host":"srv"}' > "$T/mo.json"
for i in $(seq 1 60); do
  r=$(post /ssh/tab '{"host":"srv","lam":"claude-nguy","thu_muc":"'"$D"'"}')
  case "$r" in *still\ opening*) sleep 0.5;; *) break;; esac
done
P=$(printf %s "$r" | /opt/homebrew/bin/python3 -c 'import json,sys; print(json.load(sys.stdin).get("pane",""))' 2>/dev/null)
kiem "POST /ssh/tab lam:claude-nguy mở tab, trả pane" "$([ -n "$P" ] && echo 1)" "$r $(cat "$T/mo.json")"
t=""; for i in $(seq 1 60); do t=$(pane_txt "$P"); printf %s "$t" | grep -q 'JIG-CLAUDE-ARGV' && break; sleep 0.5; done
kiem "tab nguy: claude giả nhận MỘT đối số --dangerously-skip-permissions" "$(printf %s "$t" | grep -qx 'JIG-CLAUDE-ARGV 1:--dangerously-skip-permissions *' && echo 1)" "$(printf %s "$t" | tail -8)"
kiem "tab nguy chạy ở đúng thư mục" "$(printf %s "$t" | grep -q "JIG-CLAUDE-GIA cwd=$D" && echo 1)"
ten=$(TMUX_TMPDIR="$T/tm" "$TM" -L "$SOCK" display-message -p -t "$P" '#{@jig_ten}' 2>/dev/null)
kiem "tên tab «claude ⚠ · du an»" "$([ "$ten" = 'claude ⚠ · du an' ] && echo 1)" "$ten"
kiem "nhật ký cầu có SSH-CLAUDE-NGUY srv <thư mục>" "$(grep -q "SSH-CLAUDE-NGUY srv $D\$" "$T/nk.log" && echo 1)" "$(tail -3 "$T/nk.log")"

r=$(post /ssh/tab '{"host":"srv","lam":"claude","thu_muc":"'"$D"'"}')
P2=$(printf %s "$r" | /opt/homebrew/bin/python3 -c 'import json,sys; print(json.load(sys.stdin).get("pane",""))' 2>/dev/null)
t=""; for i in $(seq 1 60); do t=$(pane_txt "$P2"); printf %s "$t" | grep -q 'JIG-CLAUDE-ARGV' && break; sleep 0.5; done
kiem "lam:claude giữ claude: claude giả nhận 0 đối số" "$([ -n "$P2" ] && printf %s "$t" | grep -qx 'JIG-CLAUDE-ARGV 0: *' && echo 1)" "$r $(printf %s "$t" | tail -5)"
kiem "lam:claude không ghi SSH-CLAUDE-NGUY" "$([ "$(grep -c SSH-CLAUDE-NGUY "$T/nk.log")" = 1 ] && echo 1)"
r=$(post /ssh/tab '{"host":"srv","lam":"claude-nguy","thu_muc":"../x"}')
kiem "đường sai thì loi, không mở tab" "$(printf %s "$r" | grep -q '"loi"' && echo 1)" "$r"
post /ssh/tat '{"host":"srv"}' > /dev/null

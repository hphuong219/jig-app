#!/bin/bash
# AC-675 (FR-301 vòng 2, thay AC-649): đầu-cuối đăng nhập GitLab bằng nút ở tab SSH trên cầu thử (e2e_thu.sh, CAU_SSH_GIU=1, Host "srv" là sshd thử có tmux),
# với gitlab-login GIẢ. Không trình duyệt, không Claude Code thật, không bao giờ gọi gitlab-login thật:
#   - CAU_GITLAB_LOGIN_LENH (C-G1) export TRƯỚC e2e_thu.sh, trỏ $T/glbin/gitlab-login (T của e2e_thu.sh là /tmp/jig-e2e-$CONG/t); kịch bản ghi giả vào đó
#     trước khi mở Phiên. Lệnh Host, nút và End on Host đều gọi đường tuyệt đối này, không gọi `gitlab-login` trần theo PATH (AC-673 bỏ đường gõ lệnh vào shell).
#   - Bỏ CLAUDECODE khỏi env của cầu thử (và mọi tmux nó dựng): có biến đó thì lệnh Host bỏ qua đăng nhập, e2e xanh mà không đo gì.
# Kịch bản (PRD §6, D-G13..G17):
#   1. mở Phiên (tab 1) và tab Claude A: không gọi gitlab-login (D-G13), tab mang mốc hạn 0 (trang hiện «Sign in to GitLab», D-G14), claude gõ ngay không token (D-G17);
#   2. bấm nút ở tab 1 (POST /ssh/tab lam:gitlab-lai): cầu chạy lại lệnh tab có pha đăng nhập, login chậm 4 giây; trong lúc chờ tab có gl-ma mang link CÓ mã
#      (nút «Open GitLab sign-in», AC-674, D-G18); xong thì token vào env PHIÊN trên Host, shell phiên khởi động lại (pane_pid đổi) và có token;
#   3. tab 2 mượn im lặng token của tab 1 (D-G15): giả không bị gọi login thêm;
#   4. tab Claude B gõ claude ngay, mang token mượn;
#   5. End on Host: giả nhận logout token đó đúng một lần (mượn chung một token), không còn phiên Jig trên Host;
#   6. argv sạch: token giả không có trên argv tiến trình nào, tệp nào của thư mục thử, ảnh /ssh/trang-thai nào.
# Chạy trên Mac (e2e_thu.sh chỉ chạy trên Darwin), trong hay ngoài phiên Claude đều được (~1 phút):
#   bash man/ssh/tests/e2e_gitlab_login.sh          (CONG mặc định 8477; dùng CONG, CONG+2, CONG+7, CONG+10)
# Đột biến (sửa ở cây mã rồi chạy lại; e2e_thu.sh chép cây sang /tmp/jig-e2e-$CONG/src) trong man/ssh/cau/host_tmux.py, dòng `+ '; else b' + (' || k' if login else '')`:
#   - tự login khi mở tab: thành `+ '; else b || k'`  → mục 1 HONG (giả bị gọi login khi chưa bấm, tab có token trước nút);
#   - bỏ bước mượn:        thành `+ '; else :' + (' || k' if login else '')` → mục 3, 4 HONG (tab 2 và tab Claude B không token, mốc hạn 0).
set -u
if [ -z "${T:-}" ]; then
  D0=$(cd "$(dirname "$0")/../../.." && pwd); C0=${CONG:-8477}
  exec env -u CLAUDECODE CAU_SSH_GIU=1 THU_NHA=1 CONG="$C0" CAU_GITLAB_LOGIN_LENH="/tmp/jig-e2e-$C0/t/glbin/gitlab-login" \
    /bin/bash "$D0/tests/e2e_thu.sh" man/ssh/tests/e2e_gitlab_login.sh
fi
unset CLAUDECODE
TM=${E2E_TMUX:-/opt/homebrew/bin/tmux}; PY=${E2E_PY:-/opt/homebrew/bin/python3}
O=${E2E_URL%/}
GLB="$T/glbin"; GLF="$GLB/gitlab-login"; GD="$T/gl"
mkdir -p "$GLB" "$GD"
post() { curl -s -H "Origin: $O" -H 'Content-Type: application/json' -d "$2" "$O$1"; }
tt() { curl -s -H "Origin: $O" "$O/ssh/trang-thai"; }
kiem() { if [ "$2" = 1 ]; then echo "ok   AC-675 $1"; else echo "HONG AC-675 $1 ${3:-}"; fi; }
mt() { TMUX_TMPDIR="$T/tm" "$TM" -L "$SOCK" "$@"; }
ht() { TMUX_TMPDIR="$T/htm" "$TM" -L jig "$@"; }
pane_txt() { mt capture-pane -p -J -S -300 -t "$1" 2>/dev/null; }
gl_n() { cat "$GD/gl-n" 2>/dev/null || echo 0; }
gl_login_n() { local n; n=$(grep -cx login "$GD/gl-argv" 2>/dev/null); echo "${n:-0}"; }
gh_of() { mt show-options -pqv -t "$1" @jig_gh 2>/dev/null; }
win_of() { mt display-message -p -t "$1" '#{window_id}' 2>/dev/null; }
panes() { mt list-panes -a -F '#{pane_id}' 2>/dev/null; }
host_sessions() { ht list-sessions -F '#{session_attached} #{session_name}' 2>/dev/null | awk '$2 ~ /^jig-/'; }
# Phiên trên Host của một pane ở Mac: tên là <prefix><số pane> (host_tmux.host_tmux_name).
hs_of() { ht list-sessions -F '#{session_name}' 2>/dev/null | awk -v n="-${1#%}" '$0 ~ /^jig-/ && length($0) > length(n) && substr($0, length($0) - length(n) + 1) == n' | head -n 1; }
h_exp() { ht show-environment -t "=$1" GITLAB_LOGIN_EXPIRES 2>/dev/null | sed -n 's/^GITLAB_LOGIN_EXPIRES=//p'; }
h_pid() { ht display-message -p -t "=$1:" '#{pane_pid}' 2>/dev/null; }
cho() { local i; for i in $(seq 1 "$1"); do eval "$2" && return 0; sleep 0.5; done; return 1; }
# Tab trên Mac -> trang (/ssh/trang-thai, theo window id): trường gh ("x" là không có tab, rỗng là không có trường gh) và gl (pha|uri|ma, rỗng là không có).
gh_tt() { tt | "$PY" -c 'import json,sys
d=json.load(sys.stdin); w=sys.argv[1]
print(next((str(t.get("gh","")) for t in d.get("phien",{}).get("srv",{}).get("tabs",[]) if t.get("id")==w),"x"))' "$1" 2>/dev/null; }
gl_tt() { tt | "$PY" -c 'import json,sys
d=json.load(sys.stdin); w=sys.argv[1]; g=next((t.get("gl") or {} for t in d.get("phien",{}).get("srv",{}).get("tabs",[]) if t.get("id")==w),{})
print("|".join(str(g.get(k,"")) for k in ("pha","uri","ma")) if g else "")' "$1" 2>/dev/null; }
# Gõ lệnh status của giả vào tab, chờ dòng GL-STATUS mới (đếm số dòng trước khi gõ): in dòng cuối.
status_of() {
  local P=$1 c0 t i
  c0=$(pane_txt "$P" | grep -c '^GL-STATUS ')
  mt send-keys -t "$P" -l "$GLF status"; mt send-keys -t "$P" Enter
  for i in $(seq 1 30); do t=$(pane_txt "$P" | grep '^GL-STATUS '); [ "$(printf '%s\n' "$t" | grep -c '^GL-STATUS ')" -gt "$c0" ] && break; sleep 0.5; done
  printf '%s\n' "$t" | tail -1
}
# Đợi dòng claude giả (JIG-CLAUDE-GL) ở pane, ghi số giây từ lúc gọi vào biến DT, màn vào biến TX.
DT=; TX=
claude_cho() { local t0 i; t0=$(date +%s); TX=; for i in $(seq 1 60); do TX=$(pane_txt "$1"); printf %s "$TX" | grep -q '^JIG-CLAUDE-GL ' && break; sleep 0.5; done; DT=$(( $(date +%s) - t0 )); }

# gitlab-login giả, khuôn của nguon/gitlab-login-mo-ta.md (login in export ra stdout; link có mã, link trần và mã ra stderr; stdout là tty thì từ chối).
# Token có dạng glt-FAKE-<lần login>-zz; giả không bao giờ in token ra màn hay tệp: status chỉ in số lần login, logout chỉ ghi số đó.
# gl-cho: login chờ chừng ấy giây sau khi in link (để đo nút Open trong lúc chờ). Đếm lần login có khoá.
cat > "$GLF" <<GIA
#!/bin/sh
PATH=/usr/bin:/bin
D='$GD'
printf '%s\n' "\$*" >> "\$D/gl-argv"
case "\$1" in
login)
  [ -t 1 ] && { echo "chạy trong eval để biến vào terminal này" >&2; exit 2; }
  [ -n "\$CLAUDECODE" ] && { echo "Claude không tự đăng nhập GitLab được" >&2; exit 2; }
  while ! mkdir "\$D/khoa" 2>/dev/null; do sleep 0.1; done
  n=\$(( \$(cat "\$D/gl-n" 2>/dev/null || echo 0) + 1 )); echo "\$n" > "\$D/gl-n"; rmdir "\$D/khoa"
  u=https://gitlab.devops.systematicfunctions.com/oauth/device; c=WXYZ-123\$n
  echo "→ Đăng nhập GitLab: mở link dưới đây trên máy của BẠN, kiểm mã khớp rồi bấm Authorize:" >&2
  echo "    \$u?user_code=\$c" >&2
  echo "  hoặc mở \$u và nhập mã:  \$c" >&2
  echo "  (chờ tối đa 15 phút; Ctrl-C để huỷ)" >&2
  sleep "\$(cat "\$D/gl-cho" 2>/dev/null || echo 0)"
  ex=\$(( \$(date +%s) + 7200 ))
  printf 'export GITLAB_LOGIN_TOKEN=glt-FAKE-%s-zz GITLAB_LOGIN_EXPIRES=%s GITLAB_LOGIN_SLOT=0\n' "\$n" "\$ex"
  printf "export GIT_CONFIG_KEY_0=credential.https://gitlab.devops.systematicfunctions.com.helper GIT_CONFIG_VALUE_0=''\n"
  printf "export GIT_CONFIG_KEY_1=credential.https://gitlab.devops.systematicfunctions.com.helper GIT_CONFIG_VALUE_1='!f(){ test \"\\\$1\" = get || exit 0; echo username=oauth2; echo \"password=\\\$GITLAB_LOGIN_TOKEN\"; }; f'\n"
  echo "export GIT_CONFIG_COUNT=2"
  echo "✓ đã đăng nhập" >&2;;
status)
  [ -n "\$GITLAB_LOGIN_TOKEN" ] || { echo "GL-STATUS none"; exit 1; }
  t=\${GITLAB_LOGIN_TOKEN#glt-FAKE-}; t=\${t%-zz}
  [ "\$GITLAB_LOGIN_EXPIRES" -gt "\$(date +%s)" ] 2>/dev/null || { echo "GL-STATUS expired so=\$t"; exit 1; }
  echo "GL-STATUS ok so=\$t git=\${GIT_CONFIG_COUNT:-0}";;
logout)
  [ -t 1 ] && { echo "chạy trong eval" >&2; exit 2; }
  t=\${GITLAB_LOGIN_TOKEN#glt-FAKE-}; echo "\${t%-zz}" >> "\$D/gl-thoat"
  echo "unset GITLAB_LOGIN_TOKEN GITLAB_LOGIN_EXPIRES GITLAB_LOGIN_SLOT";;
esac
GIA
chmod +x "$GLF"
kiem "cầu thử dùng gitlab-login giả (CAU_GITLAB_LOGIN_LENH), không phải lệnh thật" "$([ "${CAU_GITLAB_LOGIN_LENH:-}" = "$GLF" ] && [ -x "$GLF" ] && echo 1)" "CAU_GITLAB_LOGIN_LENH=${CAU_GITLAB_LOGIN_LENH:-} (cần $GLF: chạy qua tệp này, không gọi thẳng e2e_thu.sh)"
# claude giả riêng của kịch bản này (thay giả của e2e_thu.sh trong $T/gia): in shell lúc claude chạy có token không và token của lần login nào (không in token).
cat > "$T/gia/claude" <<'CL'
#!/bin/sh
echo "JIG-CLAUDE-GIA cwd=$(pwd)"
if [ -n "$GITLAB_LOGIN_TOKEN" ]; then t=${GITLAB_LOGIN_TOKEN#glt-FAKE-}; echo "JIG-CLAUDE-GL tok=co so=${t%-zz}"; else echo "JIG-CLAUDE-GL tok=khong"; fi
read -r x
CL
chmod +x "$T/gia/claude"
# argv sạch: lấy mẫu ps suốt kịch bản, chỉ giữ dòng có token giả (mẫu glt-FAKE-<số>: chính lệnh grep mang mẫu có «[» nên không tự khớp).
( while :; do ps -A -ww -o args= 2>/dev/null | grep -e 'glt-FAKE-[0-9]'; sleep 0.3; done ) > "$T/ps-token" 2>/dev/null & PSM=$!
trap 'kill $PSM 2>/dev/null' EXIT
JSONS="$T/tt-mau"; : > "$JSONS"
NOW_MIN() { echo $(( $(date +%s) + 600 )); }

# ---- 1. Mở Phiên (tab 1) và tab Claude A: không đăng nhập (D-G13), mốc hạn 0 (nút «Sign in to GitLab»), claude gõ ngay không token (D-G17)
DA="$T/nha/du an"; mkdir -p "$DA"
post /ssh/mo '{"host":"srv"}' > "$T/mo.json"
r=; for i in $(seq 1 60); do
  r=$(post /ssh/tab '{"host":"srv","lam":"claude","thu_muc":"'"$DA"'"}')
  case "$r" in *still\ opening*) sleep 0.5;; *) break;; esac
done
PA=$(printf %s "$r" | "$PY" -c 'import json,sys; print(json.load(sys.stdin).get("pane",""))' 2>/dev/null)
P1=$(panes | grep -vx "$PA" | head -1)
kiem "mở Phiên và tab Claude A" "$([ -n "$PA" ] && [ -n "$P1" ] && echo 1)" "$r $(cat "$T/mo.json")"
claude_cho "$PA"
kiem "tab Claude A: claude gõ ngay (${DT} giây), shell không token" "$(printf %s "$TX" | grep -q '^JIG-CLAUDE-GL tok=khong' && [ "$DT" -le 15 ] && echo 1)" "$(printf %s "$TX" | tail -6)"
kiem "tab Claude A chạy ở đúng thư mục" "$(printf %s "$TX" | grep -q "JIG-CLAUDE-GIA cwd=$DA" && echo 1)"
cho 40 '[ -n "$(gh_of "$P1")" ] && [ -n "$(gh_of "$PA")" ]'
W1=$(win_of "$P1"); WA=$(win_of "$PA")
kiem "tab 1 và tab Claude A mang mốc hạn 0 (/ssh/trang-thai gh 0: trang hiện «Sign in to GitLab»)" \
  "$([ "$(gh_of "$P1")" = jig:gh-0 ] && [ "$(gh_of "$PA")" = jig:gh-0 ] && [ "$(gh_tt "$W1")" = 0 ] && [ "$(gh_tt "$WA")" = 0 ] && echo 1)" \
  "gh1=$(gh_of "$P1") ghA=$(gh_of "$PA") tt1=$(gh_tt "$W1") ttA=$(gh_tt "$WA")"
sleep 1
kiem "mở tab không gọi gitlab-login (giả chưa nhận lệnh nào, 0 lần login)" "$([ "$(gl_n)" = 0 ] && [ ! -s "$GD/gl-argv" ] && echo 1)" "n=$(gl_n) argv=$(tr '\n' ' ' 2>/dev/null < "$GD/gl-argv")"
kiem "mở tab không có pha đăng nhập (không gl ở tab nào trong /ssh/trang-thai)" "$([ -z "$(gl_tt "$W1")" ] && [ -z "$(gl_tt "$WA")" ] && echo 1)" "gl1=$(gl_tt "$W1") glA=$(gl_tt "$WA")"
s=$(status_of "$P1")
kiem "tab 1: shell không có token trước khi bấm nút" "$(printf %s "$s" | grep -qx 'GL-STATUS none *' && echo 1)" "$s"
tt >> "$JSONS"

# ---- 2. Bấm nút ở tab 1: login ở sh ngoài (chậm 4 giây), nút Open mang link có mã; token vào env phiên, shell phiên khởi động lại
S1=$(hs_of "$P1"); HP0=$(h_pid "$S1")
kiem "tìm được phiên trên Host của tab 1" "$([ -n "$S1" ] && [ -n "$HP0" ] && echo 1)" "S1=$S1 pid=$HP0 $(host_sessions | tr '\n' ' ')"
echo 4 > "$GD/gl-cho"
r=$(post /ssh/tab '{"host":"srv","lam":"gitlab-lai","id":"'"$W1"'"}')
kiem "bấm nút: shell rảnh nên cầu chạy lại lệnh tab (lai)" "$(printf %s "$r" | grep -q '"lai": *true' && echo 1)" "$r"
g=; for i in $(seq 1 50); do g=$(gl_tt "$W1"); case "$g" in ma\|*) break;; esac; sleep 0.3; done
tt >> "$JSONS"
kiem "trong lúc chờ: tab có gl pha ma, link CÓ mã (nút «Open GitLab sign-in», AC-674) và mã trên nút" \
  "$([ "$g" = 'ma|https://gitlab.devops.systematicfunctions.com/oauth/device?user_code=WXYZ-1231|WXYZ-1231' ] && echo 1)" "gl=$g $(pane_txt "$P1" | tail -6)"
cho 40 '[ -n "$(h_exp "$S1")" ] && [ -n "$(h_pid "$S1")" ] && [ "$(h_pid "$S1")" != "$HP0" ]'
v=$(h_exp "$S1")
kiem "sau login: env PHIÊN trên Host có hạn token còn (trên 10 phút), shell của phiên đã khởi động lại (pane_pid đổi)" \
  "$([ "${v:-0}" -gt "$(NOW_MIN)" ] 2>/dev/null && [ "$(h_pid "$S1")" != "$HP0" ] && echo 1)" "exp=$v pid=$HP0→$(h_pid "$S1")"
kiem "đúng một lần login" "$([ "$(gl_n)" = 1 ] && [ "$(gl_login_n)" = 1 ] && echo 1)" "n=$(gl_n) argv=$(tr '\n' ' ' 2>/dev/null < "$GD/gl-argv")"
cho 30 '[ "$(gh_of "$P1")" = "jig:gh-$v" ] && [ -z "$(gl_tt "$W1")" ]'
kiem "tab 1 mang mốc hạn của token mới (nút ẩn), nút Open đã tắt (không còn gl)" "$([ "$(gh_tt "$W1")" = "$v" ] && [ -z "$(gl_tt "$W1")" ] && echo 1)" "gh=$(gh_of "$P1") tt=$(gh_tt "$W1") gl=$(gl_tt "$W1")"
s=$(status_of "$P1")
kiem "tab 1: shell có token và cấu hình git (GIT_CONFIG_*)" "$(printf %s "$s" | grep -Eq '^GL-STATUS ok so=1 git=2' && echo 1)" "$s"
kiem "nhật ký cầu: SSH-GITLAB-LAI srv ok" "$(grep -q 'SSH-GITLAB-LAI srv ok' "$T/nk.log" && echo 1)" "$(tail -3 "$T/nk.log")"
tt >> "$JSONS"

# ---- 3. Tab 2 mượn token của tab 1: giả không bị gọi login thêm
before=$(panes); post /ssh/tab '{"host":"srv","lam":"moi"}' > /dev/null
P2=; cho 20 'P2=$(panes | grep -vxF "$before" | head -1); [ -n "$P2" ]'
cho 30 '[ -n "$(gh_of "$P2")" ]'
s=$(status_of "$P2")
kiem "tab 2 mượn token: không đăng nhập lần nữa (giả vẫn 1 lần login)" "$([ "$(gl_n)" = 1 ] && [ "$(gl_login_n)" = 1 ] && echo 1)" "n=$(gl_n)"
kiem "tab 2: shell có token mượn của tab 1" "$(printf %s "$s" | grep -Eq '^GL-STATUS ok so=1 git=2' && echo 1)" "$s"
v2=$(gh_of "$P2"); v2=${v2#jig:gh-}
kiem "tab 2: mốc hạn là hạn của token mượn (còn trên 10 phút)" "$([ "${v2:-0}" = "$v" ] && [ "${v2:-0}" -gt "$(NOW_MIN)" ] 2>/dev/null && echo 1)" "gh=$v2 tab1=$v"
kiem "server tmux -L jig trên Host: môi trường chung (-g) không có biến token" "$(ht show-environment -g 2>/dev/null | grep -q '^GITLAB_LOGIN_TOKEN=' || echo 1)"
kiem "server tmux của Mac: môi trường chung không có biến token" "$(mt show-environment -g 2>/dev/null | grep -q '^GITLAB_LOGIN_TOKEN=' || echo 1)"
tt >> "$JSONS"

# ---- 4. Tab Claude B: gõ claude ngay, claude mang token mượn
r=$(post /ssh/tab '{"host":"srv","lam":"claude","thu_muc":"'"$DA"'"}')
PB=$(printf %s "$r" | "$PY" -c 'import json,sys; print(json.load(sys.stdin).get("pane",""))' 2>/dev/null)
claude_cho "$PB"
kiem "tab Claude B: claude gõ ngay (${DT} giây), shell có token mượn" "$([ -n "$PB" ] && printf %s "$TX" | grep -q '^JIG-CLAUDE-GL tok=co so=1' && [ "$DT" -le 15 ] && echo 1)" "$r $(printf %s "$TX" | tail -6)"
kiem "tab Claude B chạy ở đúng thư mục" "$(printf %s "$TX" | grep -q "JIG-CLAUDE-GIA cwd=$DA" && echo 1)"
sleep 1
kiem "tab Claude B không đăng nhập (giả vẫn 1 lần login)" "$([ "$(gl_n)" = 1 ] && [ "$(gl_login_n)" = 1 ] && echo 1)" "n=$(gl_n)"
tt >> "$JSONS"

# ---- 5. End on Host: thu hồi token (một token, ba phiên mượn chung) đúng một lần, trước khi tắt phiên
r=$(post /ssh/tat '{"host":"srv","tren_host":true}')
kiem "End on Host: phản hồi ok và gitlab ok" "$(printf %s "$r" | "$PY" -c 'import json,sys; d=json.load(sys.stdin); print(int(d.get("ok") is True and d.get("gitlab")=="ok"))' 2>/dev/null)" "$r"
kiem "End on Host: giả nhận logout cho token 1 đúng một lần" "$([ "$(tr '\n' ' ' 2>/dev/null < "$GD/gl-thoat")" = "1 " ] && echo 1)" "$(tr '\n' ' ' 2>/dev/null < "$GD/gl-thoat")"
cho 20 '[ -z "$(host_sessions)" ]'
kiem "End on Host: không còn phiên Jig trên Host" "$([ -z "$(host_sessions)" ] && echo 1)" "$(host_sessions | tr '\n' ' ')"
kiem "nhật ký cầu: SSH-GITLAB-THOAT srv ok" "$(grep -q 'SSH-GITLAB-THOAT srv ok' "$T/nk.log" && echo 1)" "$(tail -3 "$T/nk.log")"

# ---- 6. argv sạch: token giả không có trong argv của tiến trình nào, tệp nào của cầu thử, ảnh /ssh/trang-thai nào; giả chỉ nhận login/logout/status
kill $PSM 2>/dev/null; wait $PSM 2>/dev/null
kiem "argv của mọi tiến trình (mẫu ps suốt kịch bản) không có token" "$([ ! -s "$T/ps-token" ] && echo 1)" "$(head -c 300 "$T/ps-token")"
f=$(grep -rIls -D skip -e 'glt-FAKE-[0-9]' "$T" --exclude=ps-token 2>/dev/null | head -5)
kiem "không tệp nào trong thư mục thử (trạng thái cầu, nhật ký, tệp lệnh, nhà Host) có token" "$([ -z "$f" ] && echo 1)" "$f"
kiem "ảnh /ssh/trang-thai không có token" "$([ -s "$JSONS" ] && ! grep -q -e 'glt-FAKE-[0-9]' "$JSONS" && echo 1)"
kiem "giả chỉ được gọi với login, logout, status (không token nào trên argv của nó)" "$([ -z "$(grep -vxE 'login|logout|status' "$GD/gl-argv")" ] && echo 1)" "$(sort "$GD/gl-argv" | uniq -c | tr '\n' ' ')"

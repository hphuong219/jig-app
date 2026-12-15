#!/bin/bash
# AC-649 (FR-301): đầu-cuối tự đăng nhập GitLab ở tab SSH trên cầu thử (e2e_thu.sh, CAU_SSH_GIU=1, Host "srv" là sshd thử có tmux), với gitlab-login GIẢ.
# LỖI THỜI từ AC-672 (D-G13: mở tab không còn tự đăng nhập): kịch bản dưới còn chờ tab 1 tự đăng nhập nên sẽ HONG; AC-675 viết lại theo nút đăng nhập.
# Không trình duyệt, không Claude Code thật, không bao giờ gọi gitlab-login thật:
#   - CAU_GITLAB_LOGIN_LENH (C-G1) export TRƯỚC e2e_thu.sh, trỏ $T/glbin/gitlab-login (T của e2e_thu.sh là /tmp/jig-e2e-$CONG/t); kịch bản ghi giả vào đó trước khi mở Phiên.
#   - «Sign in again» (AC-643) gõ `gitlab-login` trần theo PATH của shell Host, nên rc của nhà thử ($T/nha) đặt $T/glbin đầu PATH.
#   - Bỏ CLAUDECODE khỏi env của cầu thử (và mọi tmux nó dựng): có biến đó thì lệnh Host bỏ qua đăng nhập, e2e xanh mà không đo gì.
# Kịch bản: tab 1 đăng nhập và tab Claude mở cùng lúc (đăng nhập chậm 3 giây: Claude phải tự đăng nhập, claude chỉ được gõ khi shell đã có token);
# tab 2 mượn token (giả KHÔNG bị gọi thêm); Detach rồi mở lại: nhận lại phiên, hạn còn, không đăng nhập; End on Host thu hồi mỗi token một lần;
# EXPIRES quá khứ: tab mang mốc hạn đã qua (chỉ báo), «Sign in again» gõ gitlab-login và shell có token mới; argv/tệp/JSON không có token.
# Chạy trên Mac (e2e_thu.sh chỉ chạy trên Darwin), trong hay ngoài phiên Claude đều được (~1,5 phút):
#   bash man/ssh/tests/e2e_gitlab_login.sh          (CONG mặc định 8477; dùng CONG, CONG+2, CONG+7, CONG+10)
# Đột biến bỏ bước mượn (host_tmux.py: `b || k` thành `k`) thì dòng «tab 2 mượn» HONG vì giả bị gọi login lần thứ ba.
set -u
if [ -z "${T:-}" ]; then
  D0=$(cd "$(dirname "$0")/../../.." && pwd); C0=${CONG:-8477}
  exec env -u CLAUDECODE CAU_SSH_GIU=1 THU_NHA=1 CONG="$C0" CAU_GITLAB_LOGIN_LENH="/tmp/jig-e2e-$C0/t/glbin/gitlab-login" \
    /bin/bash "$D0/tests/e2e_thu.sh" man/ssh/tests/e2e_gitlab_login.sh
fi
unset CLAUDECODE
TM=/opt/homebrew/bin/tmux; PY=/opt/homebrew/bin/python3
O=${E2E_URL%/}
GLB="$T/glbin"; GLF="$GLB/gitlab-login"; GD="$T/gl"
mkdir -p "$GLB" "$GD"
post() { curl -s -H "Origin: $O" -H 'Content-Type: application/json' -d "$2" "$O$1"; }
tt() { curl -s -H "Origin: $O" "$O/ssh/trang-thai"; }
kiem() { if [ "$2" = 1 ]; then echo "ok   AC-649 $1"; else echo "HONG AC-649 $1 ${3:-}"; fi; }
mt() { TMUX_TMPDIR="$T/tm" "$TM" -L "$SOCK" "$@"; }
ht() { TMUX_TMPDIR="$T/htm" "$TM" -L jig "$@"; }
pane_txt() { mt capture-pane -p -J -S -300 -t "$1" 2>/dev/null; }
gl_n() { cat "$GD/gl-n" 2>/dev/null || echo 0; }
gh_of() { mt show-options -pqv -t "$1" @jig_gh 2>/dev/null; }
win_of() { mt display-message -p -t "$1" '#{window_id}' 2>/dev/null; }
panes() { mt list-panes -a -F '#{pane_id}' 2>/dev/null; }
host_sessions() { ht list-sessions -F '#{session_attached} #{session_name}' 2>/dev/null | awk '$2 ~ /^jig-/'; }
cho() { local i; for i in $(seq 1 "$1"); do eval "$2" && return 0; sleep 0.5; done; return 1; }
# Tab trên Mac -> trang: gh của tab (window id) trong /ssh/trang-thai; "x" là không có tab, rỗng là không có trường gh.
gh_tt() { tt | "$PY" -c 'import json,sys
d=json.load(sys.stdin); w=sys.argv[1]
print(next((str(t.get("gh","")) for t in d.get("phien",{}).get("srv",{}).get("tabs",[]) if t.get("id")==w),"x"))' "$1" 2>/dev/null; }
# Gõ lệnh status của giả vào tab, chờ dòng GL-STATUS mới (đếm số dòng trước khi gõ): in dòng cuối.
status_of() {
  local P=$1 c0 t i
  c0=$(pane_txt "$P" | grep -c '^GL-STATUS ')
  mt send-keys -t "$P" -l "$GLF status"; mt send-keys -t "$P" Enter
  for i in $(seq 1 30); do t=$(pane_txt "$P" | grep '^GL-STATUS '); [ "$(printf '%s\n' "$t" | grep -c '^GL-STATUS ')" -gt "$c0" ] && break; sleep 0.5; done
  printf '%s\n' "$t" | tail -1
}

# gitlab-login giả, khuôn của nguon/gitlab-login-mo-ta.md (login in export ra stdout, link và mã ra stderr; stdout là tty thì từ chối).
# Token có dạng glt-FAKE-<lần login>-zz; giả không bao giờ in token ra màn hay tệp: status chỉ in số lần login, logout chỉ ghi số đó.
# gl-mode=cham: login chờ gl-cho giây. gl-het: số giây hạn tính từ bây giờ (mặc định 7200; âm là hạn đã qua). Đếm lần login có khoá (hai tab login cùng lúc).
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
  [ "\$(cat "\$D/gl-mode" 2>/dev/null)" = cham ] && sleep "\$(cat "\$D/gl-cho" 2>/dev/null || echo 2)"
  ex=\$(( \$(date +%s) + \$(cat "\$D/gl-het" 2>/dev/null || echo 7200) ))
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
# «Sign in again» gõ gitlab-login trần: shell đăng nhập của Host (zsh hay bash, nhà thử $T/nha) tìm thấy giả trước mọi thứ khác.
for f in .zshenv .zshrc .zprofile .profile .bash_profile .bashrc; do printf 'PATH="%s:$PATH"; export PATH\n' "$GLB" > "$T/nha/$f"; done
# claude giả riêng của kịch bản này (thay giả của e2e_thu.sh trong $T/gia): in shell lúc claude chạy có token không và token của lần login nào (không in token).
cat > "$T/gia/claude" <<'CL'
#!/bin/sh
echo "JIG-CLAUDE-GIA cwd=$(pwd)"
if [ -n "$GITLAB_LOGIN_TOKEN" ]; then t=${GITLAB_LOGIN_TOKEN#glt-FAKE-}; echo "JIG-CLAUDE-GL tok=co so=${t%-zz}"; else echo "JIG-CLAUDE-GL tok=khong"; fi
read -r x
CL
chmod +x "$T/gia/claude"
# argv sạch: lấy mẫu ps suốt kịch bản, chỉ giữ dòng có token giả (mẫu glt-FAKE-<số>: chính lệnh grep mang mẫu có «[» nên không tự khớp).
( while :; do ps -axww -o args= 2>/dev/null | grep -e 'glt-FAKE-[0-9]'; sleep 0.3; done ) > "$T/ps-token" 2>/dev/null & PSM=$!
trap 'kill $PSM 2>/dev/null' EXIT
JSONS="$T/tt-mau"; : > "$JSONS"

# ---- 1. Tab 1 đăng nhập; tab Claude mở cùng lúc nên không có ai để mượn: tự đăng nhập, claude chỉ chạy khi shell đã có token
echo cham > "$GD/gl-mode"; echo 3 > "$GD/gl-cho"
DA="$T/nha/du an"; mkdir -p "$DA"
post /ssh/mo '{"host":"srv"}' > "$T/mo.json"
r=; for i in $(seq 1 60); do
  r=$(post /ssh/tab '{"host":"srv","lam":"claude","thu_muc":"'"$DA"'"}')
  case "$r" in *still\ opening*) sleep 0.5;; *) break;; esac
done
PC=$(printf %s "$r" | "$PY" -c 'import json,sys; print(json.load(sys.stdin).get("pane",""))' 2>/dev/null)
P1=$(panes | grep -vx "$PC" | head -1)
kiem "mở Phiên và tab Claude" "$([ -n "$PC" ] && [ -n "$P1" ] && echo 1)" "$r $(cat "$T/mo.json")"
cho 40 '[ -n "$(gh_of "$P1")" ] && [ -n "$(gh_of "$PC")" ]'
kiem "tab 1 và tab Claude đều đăng nhập (hai lần login, mốc hạn còn)" "$([ "$(gl_n)" = 2 ] && echo 1)" "n=$(gl_n) gh1=$(gh_of "$P1") ghc=$(gh_of "$PC")"
t=; cho 40 't=$(pane_txt "$PC"); printf %s "$t" | grep -q "^JIG-CLAUDE-GL "'
kiem "tab Claude: claude chạy trong shell ĐÃ có token (gõ sau khi đăng nhập xong, không gõ vào shell trước respawn)" \
  "$(printf %s "$t" | grep -q '^JIG-CLAUDE-GL tok=co so=[12]' && echo 1)" "$(printf %s "$t" | tail -6)"
kiem "tab Claude chạy ở đúng thư mục" "$(printf %s "$t" | grep -q "JIG-CLAUDE-GIA cwd=$DA" && echo 1)"
s=$(status_of "$P1")
kiem "tab 1: shell có token và cấu hình git (GIT_CONFIG_*)" "$(printf %s "$s" | grep -Eq '^GL-STATUS ok so=[12] git=2' && echo 1)" "$s"
tt >> "$JSONS"

# ---- 2. Tab 2 mượn token của tab anh em: giả không bị gọi login thêm
echo nhanh > "$GD/gl-mode"
before=$(panes); post /ssh/tab '{"host":"srv","lam":"moi"}' > /dev/null
P2=; cho 20 'P2=$(panes | grep -vxF "$before" | head -1); [ -n "$P2" ]'
cho 30 '[ -n "$(gh_of "$P2")" ]'
s=$(status_of "$P2")
kiem "tab 2 mượn token: không đăng nhập lần nữa (giả vẫn 2 lần login)" "$([ "$(gl_n)" = 2 ] && echo 1)" "n=$(gl_n)"
kiem "tab 2: shell có token mượn, còn hạn" "$(printf %s "$s" | grep -Eq '^GL-STATUS ok so=[12] git=2' && echo 1)" "$s"
v=$(gh_of "$P2"); v=${v#jig:gh-}
kiem "tab 2: mốc hạn là hạn của token mượn (còn trên 10 phút)" "$([ "${v:-0}" -gt $(( $(date +%s) + 600 )) ] 2>/dev/null && echo 1)" "$v"
kiem "server tmux -L jig trên Host: môi trường chung (-g) không có biến token" "$(ht show-environment -g 2>/dev/null | grep -q '^GITLAB_LOGIN_TOKEN=' || echo 1)"
kiem "server tmux của Mac: môi trường chung không có biến token" "$(mt show-environment -g 2>/dev/null | grep -q '^GITLAB_LOGIN_TOKEN=' || echo 1)"
tt >> "$JSONS"

# ---- 3. Detach (Disconnect giữ phiên trên Host) rồi mở lại: nhận lại phiên, token còn hạn, không đăng nhập, không thu hồi
post /ssh/tat '{"host":"srv"}' > "$T/tach.json"
cho 30 '[ -n "$(host_sessions)" ] && ! host_sessions | grep -qv "^0 "'
kiem "Detach: ba phiên trên Host còn, không ai nối" "$([ "$(host_sessions | grep -c '^0 ')" = 3 ] && echo 1)" "$(host_sessions | tr '\n' ' ') $(cat "$T/tach.json")"
kiem "Detach không thu hồi token" "$([ ! -s "$GD/gl-thoat" ] && echo 1)" "$(cat "$GD/gl-thoat" 2>/dev/null)"
before=$(panes); post /ssh/mo '{"host":"srv"}' > "$T/mo2.json"
P3=; cho 30 'P3=$(panes | grep -vxF "$before" | head -1); [ -n "$P3" ]'
cho 40 '[ -n "$(gh_of "$P3")" ]'
v=$(gh_of "$P3"); v=${v#jig:gh-}
kiem "mở lại: tab nhận lại phiên cũ, mốc hạn còn (trên 10 phút)" "$([ "${v:-0}" -gt $(( $(date +%s) + 600 )) ] 2>/dev/null && echo 1)" "gh=$v $(cat "$T/mo2.json")"
w=$(gh_tt "$(win_of "$P3")")
kiem "/ssh/trang-thai: tab mang gh còn hạn (trang không hiện «GitLab sign-in expired»)" "$([ "$w" = "$v" ] && echo 1)" "tt=$w gh=$v"
s=$(status_of "$P3")
kiem "mở lại: shell của phiên nhận lại vẫn có token" "$(printf %s "$s" | grep -Eq '^GL-STATUS ok so=[12]' && echo 1)" "$s"
sleep 2
kiem "mở lại không đăng nhập (giả vẫn 2 lần login)" "$([ "$(gl_n)" = 2 ] && echo 1)" "n=$(gl_n)"
tt >> "$JSONS"

# ---- 4. End on Host: thu hồi mỗi token khác nhau đúng một lần (token 1 và 2), trước khi tắt phiên
r=$(post /ssh/tat '{"host":"srv","tren_host":true}')
kiem "End on Host: phản hồi ok và gitlab ok" "$(printf %s "$r" | "$PY" -c 'import json,sys; d=json.load(sys.stdin); print(int(d.get("ok") is True and d.get("gitlab")=="ok"))' 2>/dev/null)" "$r"
kiem "End on Host: giả nhận logout cho token 1 và token 2, mỗi cái một lần" "$([ "$(sort -n "$GD/gl-thoat" 2>/dev/null | tr '\n' ' ')" = "1 2 " ] && echo 1)" "$(tr '\n' ' ' < "$GD/gl-thoat" 2>/dev/null)"
kiem "End on Host: không còn phiên Jig trên Host" "$([ -z "$(host_sessions)" ] && echo 1)" "$(host_sessions | tr '\n' ' ')"
kiem "nhật ký cầu: SSH-GITLAB-THOAT srv ok" "$(grep -q 'SSH-GITLAB-THOAT srv ok' "$T/nk.log" && echo 1)" "$(tail -3 "$T/nk.log")"

# ---- 5. EXPIRES đã qua: tab mang mốc hạn quá khứ (trang hiện chỉ báo); «Sign in again» gõ gitlab-login, shell có token mới, chỉ báo tắt
echo -60 > "$GD/gl-het"
before=$(panes); post /ssh/mo '{"host":"srv"}' > "$T/mo3.json"
P4=; cho 30 'P4=$(panes | grep -vxF "$before" | head -1); [ -n "$P4" ]'
cho 40 '[ -n "$(gh_of "$P4")" ]'
v=$(gh_of "$P4"); v=${v#jig:gh-}; now=$(date +%s)
kiem "token hết hạn: đăng nhập lần 3, mốc hạn là giờ đã qua" "$([ "$(gl_n)" = 3 ] && [ "${v:-0}" -gt 0 ] 2>/dev/null && [ "$v" -lt "$now" ] && echo 1)" "n=$(gl_n) gh=$v now=$now $(cat "$T/mo3.json")"
W4=$(win_of "$P4"); w=$(gh_tt "$W4")
kiem "/ssh/trang-thai: tab mang gh quá khứ (trang so giờ, hiện «GitLab sign-in expired»)" "$([ "$w" = "$v" ] && echo 1)" "tt=$w gh=$v"
s=$(status_of "$P4")
kiem "shell của tab biết token đã hết hạn" "$(printf %s "$s" | grep -q '^GL-STATUS expired so=3' && echo 1)" "$s"
tt >> "$JSONS"
rm -f "$GD/gl-het"
r=$(post /ssh/tab '{"host":"srv","lam":"gitlab-lai","id":"'"$W4"'"}')
kiem "Sign in again: shell rảnh nên cầu gõ lệnh đăng nhập" "$(printf %s "$r" | grep -q '"go": *true' && echo 1)" "$r"
cho 30 '[ "$(gl_n)" = 4 ]'
kiem "Sign in again: gitlab-login (theo PATH của shell Host) là giả, login lần 4" "$([ "$(gl_n)" = 4 ] && echo 1)" "n=$(gl_n) $(pane_txt "$P4" | tail -5)"
sleep 1; s=$(status_of "$P4")
kiem "Sign in again: shell có token mới còn hạn" "$(printf %s "$s" | grep -Eq '^GL-STATUS ok so=4 git=2' && echo 1)" "$s"
kiem "Sign in again: chỉ báo tắt (tab không còn gh)" "$([ -z "$(gh_of "$P4")" ] && [ "$(gh_tt "$W4")" = "" ] && echo 1)" "gh=$(gh_of "$P4") tt=$(gh_tt "$W4")"
kiem "nhật ký cầu: SSH-GITLAB-LAI srv ok" "$(grep -q 'SSH-GITLAB-LAI srv ok' "$T/nk.log" && echo 1)"
tt >> "$JSONS"
post /ssh/tat '{"host":"srv","tren_host":true}' > /dev/null

# ---- 6. argv sạch: token giả không có trong argv của tiến trình nào, tệp nào của cầu thử, ảnh /ssh/trang-thai nào; giả chỉ nhận login/logout/status
kill $PSM 2>/dev/null; wait $PSM 2>/dev/null
kiem "argv của mọi tiến trình (mẫu ps suốt kịch bản) không có token" "$([ ! -s "$T/ps-token" ] && echo 1)" "$(head -c 300 "$T/ps-token")"
f=$(grep -rIls -D skip -e 'glt-FAKE-[0-9]' "$T" --exclude=ps-token 2>/dev/null | head -5)
kiem "không tệp nào trong thư mục thử (trạng thái cầu, nhật ký, tệp lệnh, nhà Host) có token" "$([ -z "$f" ] && echo 1)" "$f"
kiem "ảnh /ssh/trang-thai không có token" "$([ -s "$JSONS" ] && ! grep -q -e 'glt-FAKE-[0-9]' "$JSONS" && echo 1)"
kiem "giả chỉ được gọi với login, logout, status (không token nào trên argv của nó)" "$([ -z "$(grep -vxE 'login|logout|status' "$GD/gl-argv")" ] && echo 1)" "$(sort "$GD/gl-argv" | uniq -c | tr '\n' ' ')"

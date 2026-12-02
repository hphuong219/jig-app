#!/bin/bash
# Đóng tab terminal của màn SSH Midnight (FR-205: hộp «Close <host>?» của prototype ở mọi lần đóng; FR-80 của 1.22: hộp nói lệnh còn chạy) trên WebKit thật,
# tmux trên Host thật qua sshd thử:
#   CAU_SSH_GIU=1 CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_dong_term_wk.sh
# Viết lại từ bản 1.22 (FR-80 sửa 25/11: đóng một lần bấm khi shell rảnh). Prototype vẽ hộp xác nhận cho mọi lần đóng tab terminal (FR-205, D-01) nên ý
# «shell rảnh thì đóng không hỏi» đổi thành «một hộp, Close window đóng đúng tab»; giữ: Cancel giữ tab và trả con trỏ về terminal, hộp nêu lệnh đang chạy,
# ⌘W liền hai lần chỉ một hộp, tab khác giữ số. «Terminal cuối không có ×» đổi theo prototype: tab cuối có ×, đóng là kết thúc trên Host (FR-205).
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-dt; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-205 $1"; else echo "HONG FR-205 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-205 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
echo '' > "$W/gia.js"
F="document.querySelector('#ssh-khung iframe')"; S="$F.contentDocument"; SW="$F.contentWindow"
TAB="[...$S.querySelectorAll('.sh-tab:not(.sh-new):not(.file)')].map(t=>t.querySelector('.mono').textContent+(t.querySelector('.faint')?.textContent||'')).join()"
X="(i=>$S.querySelectorAll('.sh-tab:not(.sh-new):not(.file)')[i].querySelector('.sh-x'))"
MOI="$S.querySelector('[data-new]').click();'ok'"
HOP="(()=>{const b=[...$S.querySelectorAll('.backdrop')].filter(x=>!x.classList.contains('out'));return [b.length,b.length?b[0].querySelector('h2').textContent:'-',b.length?[...b[0].querySelector('.modal-body').children].filter(e=>!e.hidden).map(e=>e.textContent).join(' ').replace(/\\s+/g,' ').trim():'-',b.length?[...b[0].querySelectorAll('.modal-foot .btn')].map(x=>x.textContent.trim()).join():'-',$S.activeElement.textContent.trim()].join('|')})()"
NUT="(t=>{const b=[...$S.querySelectorAll('.backdrop')].filter(x=>!x.classList.contains('out')).pop();[...b.querySelectorAll('.modal-foot .btn')].find(x=>x.textContent.trim()===t).click();return 'ok'})"
{ echo "ngu 3500"; echo "theme light"; echo "js chuyen('ssh');'ok'"; echo "ngu 800"
  echo "js $SW.moHost('srv');'ok'"; echo "ngu 7000"
  echo "js $MOI"; echo "ngu 3500"; echo "js $MOI"; echo "ngu 3500"
  echo "js 'ba|'+$TAB"; echo "chup $C/ba.png"
  # × của tab 2: hộp của prototype, con trỏ ở Cancel; Cancel giữ tab, con trỏ về terminal
  echo "js $X(1).click();'ok'"; echo "ngu 900"
  echo "js 'hoi|'+$HOP"; echo "chup $C/hoi.png"; echo "theme dark"; echo "ngu 500"; echo "chup $C/hoi-toi.png"; echo "theme light"; echo "ngu 300"
  echo "js $NUT('Cancel')"; echo "ngu 600"
  echo "js 'huy|'+[$TAB,$HOP.split('|')[0],$S.activeElement.classList.contains('xterm-helper-textarea')].join('|')"
  # Close window đóng đúng tab, tab còn lại giữ số
  echo "js $X(1).click();'ok'"; echo "ngu 700"; echo "js $NUT('Close window')"; echo "ngu 4000"
  echo "js 'dong|'+$TAB"
  # tab srv:3 đang chạy sleep: hộp nêu lệnh
  echo "ngu 5000"
  echo "js $X(1).click();'ok'"; echo "ngu 3500"
  echo "js 'chay|'+$HOP"; echo "chup $C/chay.png"
  # chẩn đoán (chỉ ghi log, không khẳng định): cầu trả gì khi hỏi tab cuối có đang chạy lệnh (ranh, lenh, vi = vì sao không biết)
  echo "js $SW.JIG.get('/ssh/trang-thai').then(s=>{const t=((s.phien||{}).srv||{}).tabs||[];return $SW.JIG.post('/ssh/tab',{host:'srv',lam:'chay',id:(t[t.length-1]||{}).id})}).then(r=>{$SW.__chay=JSON.stringify(r)},e=>{$SW.__chay=String(e)});'ok'"; echo "ngu 2500"
  echo "js 'chan-doan|'+$SW.__chay"
  echo "js $NUT('Cancel')"; echo "ngu 600"
  # ⌘W liền hai lần: một hộp
  echo "js $S.querySelectorAll('.sh-tab:not(.sh-new):not(.file)')[1].click();'ok'"; echo "ngu 700"
  echo "js $SW.focus();$S.querySelector('.xterm-helper-textarea')?.focus();'ok'"; echo "cmd w 13"; echo "cmd w 13"; echo "ngu 1500"
  echo "js 'w|'+$HOP"
  echo "js $NUT('Close window')"; echo "ngu 4000"
  echo "js 'con|'+$TAB"
  # tab cuối có ×: đóng là kết thúc trên Host, màn về No terminal open
  echo "js 'cuoi|'+$S.querySelectorAll('.sh-tab:not(.sh-new):not(.file) .sh-x').length"
  echo "js $X(0).click();'ok'"; echo "ngu 900"; echo "js $NUT('Close window')"; echo "ngu 5000"
  echo "js 'het|'+[$TAB,$S.querySelector('.sh-empty b')?.textContent||'-'].join('|')"
  echo "het"; } > "$W/kb.txt"
# Gõ lệnh vào tab thứ ba qua tmux thử trên Mac khi đã thấy ba cửa sổ rồi còn hai (CSP của trang không cho eval, nên không gõ bằng JS)
TX() { /opt/homebrew/bin/tmux -L "$SOCK" "$@" 2>/dev/null; }
SO_CS() { TX list-windows -a -F '#{window_id}' | sort -u | wc -l; }  # phiên xem cùng nhóm liệt kê lại cửa sổ, nên đếm theo id
( n=0; while [ "$(SO_CS)" -lt 3 ] && [ $n -lt 300 ]; do sleep 0.2; n=$((n+1)); done
  while [ "$(SO_CS)" -gt 2 ] && [ $n -lt 600 ]; do sleep 0.2; n=$((n+1)); done; sleep 1
  TX send-keys -t "$(TX list-windows -a -F '#{window_id}' | sort -u -t@ -k2n | tail -1)" 'sleep 300' Enter ) & GO=$!
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
kill $GO 2>/dev/null; wait $GO 2>/dev/null
sed 's/^/     /' "$W/ra.txt"
K() { grep "^js = $1|" "$W/ra.txt" | tail -1 | sed "s/^js = $1|//; s/ *\$//"; }
la() { kiem "$1" "$([ "$(K "$2")" = "$3" ] && echo 1)" "$(K "$2")"; }
la 'ba terminal, số :2, :3' ba 'srv,srv:2,srv:3'
la '× mở hộp Close srv? của prototype, con trỏ ở Cancel' hoi '1|Close srv?|Closing ends the tmux window. Use Detach to keep it running.|Cancel,Close window|Cancel'
la 'Cancel giữ tab, hộp đóng, con trỏ về terminal' huy 'srv,srv:2,srv:3|0|true'
la 'Close window đóng đúng tab, tab khác giữ số' dong 'srv,srv:3'
la 'đang chạy sleep: hộp nêu lệnh' chay '1|Close srv?|Closing ends the tmux window. Use Detach to keep it running. “sleep” is still running in this terminal. Closing the terminal stops it.|Cancel,Close window|Cancel'
kiem '⌘W hai lần liền chỉ một hộp' "$(K w | grep -q '^1|Close srv?|' && echo 1)" "$(K w)"
la 'Close window từ ⌘W đóng đúng tab' con 'srv'
la 'tab cuối có × (prototype)' cuoi '1'
la 'đóng tab cuối: kết thúc trên Host, màn về No terminal open' het '|No terminal open'
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

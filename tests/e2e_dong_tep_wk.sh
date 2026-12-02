#!/bin/bash
# FR-138 (1.22, giữ theo Q-M4, D-19): đóng nhiều tab tệp (menu chuột phải của tab tệp, Shift+F10, Bảng lệnh) ở màn SSH Midnight trên WebKit thật,
# tệp thật trên Host thử qua sshd:
#   CAU_SSH_GIU=1 CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_dong_tep_wk.sh
# Tệp nằm ở $T/tep (thư mục thử). Xung đột và mất tệp là thật: khi thấy b.txt được lưu thì nền sửa d.txt và xoá e.txt trên Host.
# Viết lại từ bản 1.22 theo DOM Midnight: tab tệp nằm chung hàng với terminal (FR-205), menu tab tệp là .sh-menu (D-39) có thêm việc của 1.22 trước bốn mục đóng,
# hộp là JIG.modal, câu báo là toast của màn. Ý kiểm giữ nguyên.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-dn; C=${CHUP:-$W}; N=$T/tep; mkdir -p "$W" "$C" "$N"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-138 $1"; else echo "HONG FR-138 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-138 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
echo '' > "$W/gia.js"
for f in a b d e; do echo "goc $f" > "$N/$f.txt"; done; seq 1 500 > "$N/c.txt"
F="document.querySelector('#ssh-khung iframe')"; S="$F.contentDocument"; SW="$F.contentWindow"
TAB="[...$S.querySelectorAll('.sh-tab.file')].map(n=>n.textContent.trim()).join()"
DANG="($S.querySelector('.sh-tab.file.on')||{textContent:''}).textContent.trim()"
O="(i=>$S.querySelectorAll('.sh-tab.file')[i])"
MUC="[...$S.querySelectorAll('.sh-menu button')]"
HOP="[...$S.querySelectorAll('.backdrop')].filter(x=>!x.classList.contains('out')).pop()"
NUT="[...($HOP||{querySelectorAll:()=>[]}).querySelectorAll('.modal-foot .btn')]"
SCROLL="$S.querySelector('.sh-body .cm-scroller')"
MO() { echo "js $SW.postMessage({jig:'lenh',k:'mo-tep',v:'$N/$1.txt'},location.origin);'ok'"; echo "ngu 1800"; }
MENU() { echo "js (n=>{const r=n.getBoundingClientRect();n.dispatchEvent(new ($SW.MouseEvent)('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:r.left+12,clientY:r.top+12}))})($O($1));'ok'"; echo "ngu 400"; }
CHON() { echo "js $MUC.find(n=>n.textContent.trim()==='$1').click();'ok'"; echo "ngu 900"; }
SUA() { echo "js $O($1).click();'ok'"; echo "ngu 500"; echo "js $SW.focus();$S.querySelector('.sh-body .cm-content').focus();$S.execCommand('insertText',false,'SUA ');'ok'"; echo "ngu 500"; }
LENH() { echo "cmd p 35 shift"; echo "ngu 700"; echo "js (()=>{const o=document.querySelector('#bang-o');o.value='$1';o.dispatchEvent(new Event('input'));return 'ok'})()"; echo "ngu 300"
  echo "js document.querySelector('#bang-o').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));'ok'"; echo "ngu 1000"; }
PHIM() { echo "js $S.activeElement.dispatchEvent(new ($SW.KeyboardEvent)('keydown',{key:'$1',shiftKey:${2:-false},bubbles:true,cancelable:true}));'ok'"; echo "ngu 400"; }
{ echo "ngu 3500"; echo "theme light"; echo "js chuyen('ssh');'ok'"; echo "ngu 800"
  echo "js $SW.moHost('srv');'ok'"; echo "ngu 7000"
  for f in a b c d e; do MO $f; done
  # FR-60: phím ở cột phải của Bảng lệnh là ký hiệu, kể cả lệnh giữ con trỏ
  echo "cmd p 35 shift"; echo "ngu 700"; echo "js 'phim|'+[...document.querySelectorAll('#bang-ds .bang-dong')].filter(n=>/^((Hide|Show) Explorer|Copy from Terminal|Open Setup|Activity|Close Tab)$/.test(n.firstChild.textContent)).map(n=>n.querySelector('kbd').textContent).join()"; echo "chup $C/dong-tep-phim.png"
  echo "js document.querySelector('#bang-o').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));'ok'"; echo "ngu 400"
  echo "js 'mo|'+$TAB+'|'+$DANG"
  # chuột phải tab b: menu của tab tệp, bốn mục đóng ở cuối, con trỏ trong menu
  MENU 1; echo "js 'menu|'+$MUC.slice(-4).map(n=>n.textContent.trim()+(n.disabled?'(mờ)':'')).join()+'|'+$S.querySelector('.sh-menu').contains($S.activeElement)"; echo "chup $C/dong-tep-menu.png"
  PHIM Escape; echo "js 'esc|'+!$S.querySelector('.sh-menu')+'|'+$S.activeElement.textContent.trim()+'|'+$DANG"
  # Shift+F10 ở tab đầu: menu ngay dưới tab, Left mờ kèm lý do
  echo "js $O(0).focus();'ok'"; PHIM F10 true
  echo "js 'f10|'+$MUC.slice(-4).map(n=>n.title).join()+'|'+Math.abs($S.querySelector('.sh-menu').getBoundingClientRect().top-$O(0).getBoundingClientRect().bottom-4)"; echo "chup $C/dong-tep-mo.png"
  echo "theme dark"; echo "ngu 500"; echo "chup $C/dong-tep-mo-toi.png"; echo "theme light"; echo "ngu 400"; PHIM Escape
  # chỗ cuộn của tệp đang xem giữ nguyên khi đóng các tab bên trái của b
  echo "js $O(2).click();'ok'"; echo "ngu 600"; echo "js $SCROLL.scrollTop=2000;'ok'"; echo "ngu 400"
  echo "js 'cuon|'+Math.round($SCROLL.scrollTop)"
  MENU 1; CHON 'Close All to the Left'
  echo "js 'trai|'+$TAB+'|'+$DANG+'|'+Math.round($SCROLL.scrollTop)+'|'+!$HOP"
  # b.txt lưu bằng lệnh Save File: nền thấy thì sửa d.txt, xoá e.txt trên Host
  SUA 0; echo "js $SW.postMessage({jig:'lenh',k:'luu'},location.origin);'ok'"; echo "ngu 4000"
  SUA 1; SUA 2; SUA 3
  LENH 'close all files'
  echo "js 'hop|'+[!!$HOP,$HOP.querySelector('h2').textContent,[...$HOP.querySelectorAll('.sh-names li')].map(n=>n.textContent).join(),$NUT.map(n=>n.textContent.trim()).join(),$S.activeElement.textContent.trim(),document.activeElement===$F].join('|')"
  echo "chup $C/dong-tep-hop.png"; echo "theme dark"; echo "ngu 500"; echo "chup $C/dong-tep-hop-toi.png"; echo "theme light"; echo "ngu 400"
  PHIM Escape; echo "ngu 400"; echo "js 'thoi|'+!$HOP+'|'+$TAB"
  # phím thật (Space của bộ lái) bấm nút đang giữ con trỏ (Save All): JIG.modal dùng nút thật, không bắt keydown giả như #hop của 1.22
  # toast của JIG tắt sau 3,2 giây (TOAST_MS) mà lưu ba tệp qua Host lâu hơn thế: ghi lại mọi toast hiện ra từ lúc bấm, khẳng định câu báo có hiện
  echo "js (()=>{$SW.__toast=[];new ($SW.MutationObserver)(m=>m.forEach(r=>r.addedNodes.forEach(n=>{if(n.classList&&n.classList.contains('toast'))$SW.__toast.push(n.textContent)}))).observe($S.body,{childList:true,subtree:true});return 'ok'})()"
  LENH 'close all files'; echo "ngu 300"; echo "space"; echo "ngu 6000"
  echo "js 'luu|'+[$TAB,$DANG,$SW.__toast.some(t=>t.includes('2 files stayed open because they are not saved.')),!$HOP].join('|')"; echo "chup $C/dong-tep-con.png"
  LENH 'close files to the left'; echo "js 'khong|'+$TAB+'|'+$S.querySelector('.toasts').textContent.includes('No files to the left.')"
  LENH 'close all files'; echo "js $NUT.find(n=>n.textContent.trim()==='Discard All').click();'ok'"; echo "ngu 1500"
  echo "js 'bo|'+[$TAB,!$S.querySelector('.sh-body.sh-file'),$S.querySelectorAll('.sh-tab:not(.sh-new):not(.file)').length,$S.activeElement.classList.contains('xterm-helper-textarea')].join('|')"
  echo "chup $C/dong-tep-het.png"; echo "het"; } > "$W/kb.txt"
( n=0; until grep -q SUA "$N/b.txt" || [ $n -gt 500 ]; do sleep 0.2; n=$((n+1)); done; echo 'HOST' >> "$N/d.txt"; rm -f "$N/e.txt" ) & NEN=$!
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
kill $NEN 2>/dev/null; wait $NEN 2>/dev/null
sed 's/^/     /' "$W/ra.txt"
K() { grep "^js = $1|" "$W/ra.txt" | tail -1 | sed "s/^js = $1|//; s/ *\$//"; }
la() { kiem "$1" "$([ "$(K "$2")" = "$3" ] && echo 1)" "$(K "$2")"; }
la 'FR-60 Bảng lệnh ghi ký hiệu phím, không ghi cmd+…' phim '⌘B,⌘C,⌘W,⌘,,⌘⇧A'
la 'năm tệp mở' mo 'a.txt,b.txt,c.txt,d.txt,e.txt|e.txt'
la 'chuột phải: bốn mục đóng ở cuối, con trỏ trong menu' menu 'Close⌘W,Close All to the Left,Close All to the Right,Close All Files|true'
la 'Esc: menu đóng, con trỏ về tab, tệp đang xem không đổi' esc 'true|b.txt|e.txt'
kiem 'Shift+F10 ở tab đầu: menu ngay dưới tab, Left mờ kèm lý do' "$(K f10 | grep -Eq '^,No files to the left\.,,\|[01](\.[0-9]+)?$' && echo 1)" "$(K f10)"
la 'Close All to the Left: đóng a, tệp đang xem và chỗ cuộn giữ nguyên, không hỏi' trai "b.txt,c.txt,d.txt,e.txt|c.txt|$(K cuon)|true"
kiem 'chỗ cuộn trước khi đóng khác 0 (phép đo có nghĩa)' "$([ "$(K cuon)" -gt 500 ] 2>/dev/null && echo 1)" "$(K cuon)"
la 'Bảng lệnh Close All Files: hỏi một lần, kể tên, con trỏ ở Save All trong khung SSH' hop 'true|Save changes to 3 files?|c.txt,d.txt,e.txt|Discard All,Cancel,Save All|Save All|true'
la 'Esc: không đóng tab nào, kể cả b đã lưu' thoi 'true|b.txt,c.txt,d.txt,e.txt'
la 'Save All: d xung đột và e mất ở lại, d ra trước, có câu báo' luu 'd.txt,e.txt|d.txt|true|true'
kiem 'c.txt đã lưu lên Host' "$(grep -q SUA "$N/c.txt" && echo 1)" "$(head -1 "$N/c.txt")"
kiem 'd.txt trên Host không bị ghi đè' "$([ "$(cat "$N/d.txt")" = "$(printf 'goc d\nHOST')" ] && echo 1)" "$(cat "$N/d.txt")"
kiem 'e.txt không bị tạo lại' "$([ ! -e "$N/e.txt" ] && echo 1)"
la 'Close Files to the Left khi không có tab bên trái: báo, không đóng' khong 'd.txt,e.txt|true'
la 'Discard All: hết tệp, về terminal, terminal còn nguyên, con trỏ ở terminal' bo '|true|1|true'
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

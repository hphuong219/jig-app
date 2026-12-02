#!/bin/bash
# Luồng chính của màn SSH Midnight trên WebKit thật, Host thử qua sshd, tmux trên Host thật, nhà riêng của Host trong thư mục thử:
#   CAU_SSH_GIU=1 THU_NHA=1 CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_ssh_midnight_wk.sh
# FR-207 (AC-300): Jump into folder, ↑ Up one level, ← Back. FR-208 (AC-301): Explorer tự đọc lại mỗi 10 giây, tệp mới có nhãn new, chân Updated.
# D-10 (AC-298): Detach một tab đóng tab đó, phiên tmux trên Host vẫn chạy; tab mới (+) nhận lại đúng phiên đó.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-mn; C=${CHUP:-$W}; N=$T/nha; mkdir -p "$W" "$C" "$N/proj/sub"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   SSH-M $1"; else echo "HONG SSH-M $1 ${3:-}"; hong=$((hong+1)); fi; }
[ "${CAU_SSH_GIU:-0}" = 1 ] && [ "${THU_NHA:-0}" = 1 ] || { echo "HONG SSH-M cần CAU_SSH_GIU=1 THU_NHA=1"; exit 3; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG SSH-M không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
echo '' > "$W/gia.js"
echo a > "$N/proj/a.txt"; echo b > "$N/proj/sub/b.txt"; echo n > "$N/notes.md"
F="document.querySelector('#ssh-khung iframe')"; S="$F.contentDocument"; SW="$F.contentWindow"
GOC="[...$S.querySelectorAll('.sh-crumb')].map(b=>b.textContent).join('/')+'|'+$S.querySelector('[data-back]').disabled+'|'+$S.querySelector('[data-upl]').disabled"
TAB="$S.querySelectorAll('.sh-tab:not(.sh-new):not(.file)').length"
{ echo "ngu 3500"; echo "theme light"; echo "js chuyen('ssh');'ok'"; echo "ngu 800"
  echo "js $SW.moHost('srv');'ok'"; echo "ngu 8000"
  echo "js 'dau|'+$GOC+'|'+!!$S.querySelector('.sh-row[data-p\$=\"/proj\"]')"
  # Jump into folder (nút trên hàng thư mục): thư mục thành gốc, cây trượt vào
  echo "js $S.querySelector('.sh-row[data-p\$=\"/proj\"] [data-a=jump]').click();'ok'"; echo "ngu 1500"
  echo "js 'jump|'+$GOC+'|'+$S.querySelector('.sh-tree').classList.contains('sh-rooted')+'|'+[...$S.querySelectorAll('.sh-row .sh-nm')].map(n=>n.textContent).join(',')"; echo "chup $C/mn-jump.png"
  echo "js $S.querySelector('[data-upl]').click();'ok'"; echo "ngu 1200"; echo "js 'up|'+$GOC"
  echo "js $S.querySelector('[data-back]').click();'ok'"; echo "ngu 1200"; echo "js 'back|'+$GOC"
  echo "js $S.querySelector('[data-back]').click();'ok'"; echo "ngu 1200"; echo "js 'back2|'+$GOC"
  # Explorer tự đọc lại: nền tạo tệp mới trên Host (khi thấy dấu), chờ quá 10 giây
  echo "js $S.querySelector('.sh-row[data-p\$=\"/proj\"] [data-a=jump]').click();'ok'"; echo "ngu 1200"
  # nhãn new chỉ giữ 6 giây: ghi lại lúc hàng mới có nhãn new (MutationObserver), không đọc một lần ở cuối
  echo "js (()=>{const w=$SW,d=w.document;w.__moi=false;new w.MutationObserver(()=>{if(d.querySelector('.sh-row.fresh[data-p\$=\"/proj/moi.log\"] .sh-newb'))w.__moi=true}).observe(d.querySelector('[data-ex]'),{subtree:true,childList:true,attributes:true});return 'ok'})()"
  echo "js document.title='MOI';'ok'"; echo "ngu 13500"
  echo "js 'doc|'+[$SW.__moi&&!!$S.querySelector('.sh-row[data-p\$=\"/proj/moi.log\"]'),$S.querySelector('[data-updt]').textContent,$S.querySelector('[data-upd]').title].join('|')"; echo "chup $C/mn-doc.png"
  # D-10: + mở tab thứ hai, Detach tab đó: tab đóng, tmux trên Host còn hai phiên (một không ai nối), + nhận lại phiên đó
  echo "js $S.querySelector('[data-new]').click();'ok'"; echo "ngu 6000"
  echo "js 'hai|'+$TAB"
  echo "js document.title='DEM1';'ok'"; echo "ngu 1500"
  echo "js $S.querySelector('[data-detach]').click();'ok'"; echo "ngu 3000"
  echo "js 'tach|'+[$TAB,$S.querySelector('.toasts')?.textContent.includes('Detached. tmux keeps srv running.')].join('|')"; echo "chup $C/mn-tach.png"
  echo "js document.title='DEM2';'ok'"; echo "ngu 1500"
  echo "js $S.querySelector('[data-new]').click();'ok'"; echo "ngu 7000"
  echo "js 'lai|'+$TAB"
  echo "js document.title='DEM3';'ok'"; echo "ngu 1500"
  echo "het"; } > "$W/kb.txt"
HT() { TMUX_TMPDIR="$T/htm" /opt/homebrew/bin/tmux -L jig list-sessions -F '#{session_name} #{session_attached}' 2>/dev/null | sort; }
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1 &
WK=$!
# Mốc: đọc ra.txt của bộ lái tới khi thấy dòng của bước trước mốc. Tệp mới trên Host tạo sau bước back2 (kịch bản đã vào lại proj và chờ đọc lại);
# phiên tmux trên Host đếm sau các bước hai, tach, lai
cho_dong() { local n=0; until grep -q "^js = $1|" "$W/ra.txt" 2>/dev/null || [ $n -gt 600 ]; do sleep 0.2; n=$((n+1)); done; }
( cho_dong back2; sleep 2; touch "$N/proj/moi.log" ) & NEN=$!
cho_dong hai; sleep 0.5; P1=$(HT)
cho_dong tach; sleep 0.5; P2=$(HT)
cho_dong lai; sleep 0.5; P3=$(HT)
wait $WK; kill $NEN 2>/dev/null; wait $NEN 2>/dev/null
sed 's/^/     /' "$W/ra.txt"
echo "     host tmux: [$P1] [$P2] [$P3]" | tr '\n' ';'; echo
K() { grep "^js = $1|" "$W/ra.txt" | tail -1 | sed "s/^js = $1|//; s/ *\$//"; }
la() { kiem "$1" "$([ "$(K "$2")" = "$3" ] && echo 1)" "$(K "$2")"; }
la 'FR-207: gốc là ~, Back khoá khi lịch sử rỗng, Up mở; có thư mục proj' dau '~|true|false|true'
kiem 'FR-207: Jump into folder: proj thành gốc, cây trượt vào, hàng của proj' "$(K jump | grep -q '^~/proj|false|false|true|sub,a.txt$' && echo 1)" "$(K jump)"
la 'FR-207: ↑ Up one level lên cha' up '~|false|false'
la 'FR-207: ← Back về gốc trước (proj)' back '~/proj|false|false'
la 'FR-207: Back thêm lần nữa về ~, lịch sử rỗng thì khoá' back2 '~|true|false'
kiem 'FR-208: đọc lại sau 10 giây thấy tệp mới (nhãn new), chân Updated, tooltip' "$(K doc | grep -Eq '^true\|Updated (just now|[0-9]+s ago)\|Explorer reads the open folders every 10 seconds$' && echo 1)" "$(K doc)"
la 'D-10: + mở tab thứ hai' hai '2'
la 'D-10: Detach đóng một tab, toast tmux keeps srv running' tach '1|true'
kiem 'D-10: trước Detach hai phiên tmux trên Host đều có người nối' "$([ "$(echo "$P1" | awk '$2>0' | wc -l | tr -d ' ')" = 2 ] && echo 1)" "$P1"
kiem 'D-10: sau Detach phiên trên Host vẫn còn hai, một phiên không ai nối' "$([ "$(echo "$P2" | grep -c .)" = 2 ] && [ "$(echo "$P2" | awk '$2==0' | wc -l | tr -d ' ')" = 1 ] && echo 1)" "$P2"
la 'D-10: + mở lại thành hai tab' lai '2'
kiem 'D-10: tab mới nhận lại phiên đã tách (vẫn hai phiên, đều có người nối)' "$([ "$(echo "$P3" | grep -c .)" = 2 ] && [ "$(echo "$P3" | awk '$2>0' | wc -l | tr -d ' ')" = 2 ] && echo 1)" "$P3"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

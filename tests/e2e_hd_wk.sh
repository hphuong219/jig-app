#!/bin/bash
# FR-106: bảng Activity trên WebKit thật. Chạy trong cầu thử: /bin/bash tests/e2e_thu.sh tests/e2e_hd_wk.sh
# ⌘⇧A là NSEvent thật gửi vào cửa sổ (phim.js chuyển lên shell), dữ liệu giả ở tests/wk_hd_gia.js. Chụp vào $CHUP để soát hình (D-26: app chỉ có theme tối).
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-hd; C=${CHUP:-$W}; mkdir -p "$W" "$C"  # CHUP: thư mục giữ ảnh sau khi cầu thử dọn $T
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-106 $1"; else echo "HONG FR-106 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-106 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
{ echo "ngu 2500"; echo "theme dark"; echo "js document.activeElement.blur();document.querySelector('#hd').hidden"
  echo "cmd A 0 shift"; echo "ngu 600"
  echo "js document.querySelector('#hd').hidden+'|'+(document.activeElement.id||document.activeElement.tagName)+'|'+document.querySelectorAll('#hd-ds .hd-dong').length+'|'+document.querySelector('#hd-dem').textContent"
  echo "ngu 300"; echo "chup $C/toi.png"
  echo "tab"; echo "tab"; echo "js document.querySelector('#hd-ds button.hd-dong').click();document.querySelectorAll('#hd-ds button.hd-dong').length"; echo "ngu 500"
  echo "js document.querySelector('#hd-log').textContent.includes('Finished: SUCCESS')+'|'+document.querySelector('#hd-xem-tua').textContent"
  echo "chup $C/log.png"
  echo "js document.querySelector('#hd').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));document.querySelector('#hd').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));document.querySelector('#hd').hidden"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_hd_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
cat "$W/ra.txt" | sed 's/^/     /'
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem 'lúc đầu bảng đóng' "$([ "$(J 1)" = 1 ] && echo 1)" "$(J 1)"
kiem '⌘⇧A thật mở bảng, focus ở ô lọc, chỉ 5 dòng hôm nay' "$([ "$(J 2)" = 'false|hd-o|5|5 actions' ] && echo 1)" "$(J 2)"
kiem 'hai dòng build là nút, bấm dòng đầu mở log của build đó' "$([ "$(J 3)" = 2 ] && [ "$(J 4)" = 'true|api-one #41' ] && echo 1)" "$(J 3) $(J 4)"
kiem 'Esc hai lần: lui rồi đóng' "$([ "$(J 5)" = 1 ] && echo 1)" "$(J 5)"
kiem 'Tab từ ô lọc đi tới dòng build' "$(grep '^focus = ' "$W/ra.txt" | grep -q 'button|.*api-one' && echo 1)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

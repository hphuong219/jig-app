#!/bin/bash
# FR-58: Tab tới được mọi nút trong WebKit thật, với «Keyboard navigation» của macOS ở mặc định (tắt). Chạy trong tests/e2e_thu.sh (cầu thử):
#   /bin/bash tests/e2e_thu.sh tests/e2e_tab_wk.sh
# Jig Midnight: đo trang Waiting (/cho, nơi duyệt build từ FR-185), dữ liệu giả ở tests/wk_duyet_gia.js: từ đầu trang bấm Tab liên tục, ghi thứ tự focus;
# Space trên ô tick; tương phản viền focus với nền (D-26: app chỉ có theme tối).
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-tab; mkdir -p "$W"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-58 $1"; else echo "HONG FR-58 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"  # nhiều tệp thì chỉ main.swift được có lệnh ở cấp cao nhất
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk-tab" 2> "$W/swiftc.log" || { echo "HONG FR-58 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
# Độ tương phản của viền focus với nền ngay sau phần tử, tính trong trang (WCAG: (L1+0.05)/(L2+0.05)).
TP="(()=>{const a=document.activeElement,s=getComputedStyle(a),m=c=>{const v=c.match(/[\\d.]+/g).map(Number);return v.slice(0,3).map(x=>{x/=255;return x<=0.03928?x/12.92:((x+0.055)/1.055)**2.4})},L=c=>{const[r,g,b]=m(c);return 0.2126*r+0.7152*g+0.0722*b};let p=a.parentElement,bg='rgb(255,255,255)';while(p){const c=getComputedStyle(p).backgroundColor;if(c&&!/rgba\\(0, 0, 0, 0\\)|transparent/.test(c)){bg=c;break}p=p.parentElement}const o=s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0?s.outlineColor:s.boxShadow.match(/rgba?\\([^)]*\\)/)?.[0];if(!o)return 'khong-vien';const x=[L(o),L(bg)].sort((a,b)=>b-a);return ((x[0]+0.05)/(x[1]+0.05)).toFixed(2)})()"
chay() { # $1: tên lượt; WK_FKA=app thì bộ lái chạy cách sửa của main.swift. Keyboard navigation của hệ thống để mặc định (không đặt gì).
  { echo "ngu 2500"; echo "theme dark"; echo "js document.activeElement.blur();'ok'"; echo "ngu 300"
    echo "tab 40"
    # viền focus đo ngay trên phần tử vừa tới bằng Tab thật (:focus-visible theo đúng luật của WebKit)
    echo "js document.activeElement.matches(':focus-visible')+'|'+document.activeElement.tagName"; echo "js $TP"
    echo "js (()=>{const x=document.querySelector('.ch-jrow input[type=checkbox]');x.focus();return (document.activeElement===x)+'|'+x.checked})()"; echo "space"
    echo "js document.querySelector('.ch-jrow input[type=checkbox]').checked+'|'+(document.activeElement.getAttribute('aria-label')||document.activeElement.tagName)"
    echo "het"; } > "$W/kb-$1.txt"
  env WK_FKA="$2" WK_KEY=1 "$W/wk-tab" "${E2E_URL%/}/cho" "$D" "$D/tests/wk_duyet_gia.js" < "$W/kb-$1.txt" > "$W/ra-$1.txt" 2>&1
}
# Lượt chứng: không có cách sửa thì Tab bỏ qua nút (đúng điều FR-58 lo). Lượt chấm: có cách sửa của app.
chay goc ""; chay app app
N=$(grep -c '^focus = button' "$W/ra-goc.txt")
echo "     không sửa: $N lần Tab dừng ở nút trên 40"
[ "$(defaults read -g AppleKeyboardUIMode 2>/dev/null || echo 0)" = 0 ] && kiem 'không có cách sửa thì Tab bỏ qua nút (Keyboard navigation tắt), đúng điều FR-58 lo' "$([ "$N" -lt 3 ] && echo 1)" "$N"
F=$(grep '^focus =' "$W/ra-app.txt")
echo "$F" | sed 's/^/     /' | head -45
# NSApp.isFullKeyboardAccessEnabled đọc cài đặt hệ thống nên vẫn false; WebKit đọc qua UserDefaults nên nhận cách sửa. Chấm bằng Tab thật.
kiem 'có cách sửa của app thì Tab dừng ở nút (≥ 10 trên 40 lần)' "$([ "$(echo "$F" | grep -c 'focus = button')" -ge 10 ] && echo 1)" "$(echo "$F" | grep -c 'focus = button')"
kiem 'Tab đi qua thanh env (UAT) và nút GitLab, Jenkins của Waiting' "$(echo "$F" | grep -q 'button|UAT' && echo "$F" | grep -q 'button|GitLab' && echo "$F" | grep -q 'button|Jenkins' && echo 1)"
kiem 'Tab đi qua từng ô tick của build chờ duyệt' "$(echo "$F" | grep -q 'input\[checkbox\]|Select api-one #41' && echo "$F" | grep -q 'input\[checkbox\]|Select web-two #17' && echo 1)"
kiem 'Tab đi qua nút Approve và Reject của lô' "$(echo "$F" | grep -q 'button|Approve 2 on UAT' && echo "$F" | grep -q 'button|Reject 2' && echo 1)"
kiem 'cầu thử không đọc Jenkins thật (chỉ hai build giả)' "$(! grep -q 'Jenkins did not answer\|did not succeed' "$W/ra-app.txt" && echo 1)"
J() { grep '^js = ' "$W/ra-app.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
J5=$(J 5)
kiem 'Space đổi ô tick đang có con trỏ (build mới tích sẵn → bỏ tích)' "$([ "$(J 4)" = 'true|true' ] && [ "${J5%%|*}" = false ] && echo 1)" "trước=$(J 4) sau=$J5"
kiem 'Space không làm mất con trỏ khỏi ô tick (vẽ lại danh sách giữ focus)' "$([ "${J5#*|}" = 'Select api-one #41' ] && echo 1)" "con trỏ sau Space ở: ${J5#*|}"
kiem 'viền focus tương phản ≥ 3:1 với nền (theme Midnight), đo trên phần tử tới bằng Tab' "$(echo "$(J 2)" | grep -q '^true|' && echo "$(J 3)" | awk '{exit !($1>=3)}' && echo 1)" "focus-visible=$(J 2) tỉ lệ=$(J 3)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

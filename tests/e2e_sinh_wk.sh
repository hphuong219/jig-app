#!/bin/bash
# Generate (sinh secret key khi điền, yêu cầu 23/11) trên màn Secrets Midnight, WebKit thật. Chạy trong cầu thử: CONG=<cổng> CHUP=<ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_sinh_wk.sh
# /secret (màn Midnight) làm khung chính, tests/wk_mt_gia.js giả /sm/profile, /sm/ds (không ~/.aws, không AWS), /sm/ma-tran, /sm/truong (order-svc có ORD_REGION, ORD_DB_URL).
# Viết lại theo D-23, D-46: Fill secrets là ngăn kéo Midnight mở từ Config matrix › ô lỗi › Fill in Secrets; menu Generate là JIG.popover (.ag-menu);
# câu «Generated a value … Save to file.» của 1.22 nay là toast; ô đếm «Fields to save to …» ở chân ngăn kéo. Giá trị sinh ra là ngẫu nhiên thật, chỉ ở trang thử.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-sinh; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   SINH $1"; else echo "HONG SINH $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
Q="document.querySelector.bind(document)"
O="$Q('input[aria-label=\"ORD_DB_URL in order-svc\"]')"
NUT="$Q('button[aria-label=\"Generate a value for ORD_DB_URL in order-svc\"]')"
MENU="[...document.querySelectorAll('.ag-pop .sm-gen button')]"
CHON() { echo "js (()=>{$NUT.click();$MENU[$1].click();const t=[...document.querySelectorAll('.toast')].pop();return [$O.value.length,$O.value,document.activeElement===$O,$Q('[data-fcount]').textContent,t?t.textContent:'',!!$Q('.ag-pop')].join('|')})()"; }
{ echo "ngu 3500"; echo "js $Q('.tabs [data-id=matrix]').click();'ok'"; echo "ngu 1200"
  echo "js $Q('[data-s=\"order-svc\"][data-e=\"UAT\"]').click();'ok'"; echo "ngu 700"
  echo "js $Q('[data-det] [data-fix]').click();'ok'"; echo "ngu 2500"
  echo "js $NUT.click();[$NUT.getAttribute('aria-expanded'),document.activeElement.getAttribute('role'),[...document.querySelectorAll('.ag-pop .sm-gen-t')].map(x=>x.textContent).join(',')].join('|')"
  echo "chup $C/sinh-menu.png"
  echo "js document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));'ok'"; echo "ngu 300"
  echo "js [!!$Q('.ag-pop'),document.activeElement===$NUT,$NUT.getAttribute('aria-expanded'),!!$Q('.drawer-wrap:not(.out)')].join('|')"
  CHON 0; echo "js atob($O.value).length"; echo "js (()=>{const r=$NUT.getBoundingClientRect(),h=$NUT.closest('.sm-fl-row').getBoundingClientRect();return r.right<=h.right+1&&r.left>=h.left})()"; CHON 0; CHON 1; CHON 3; CHON 4
  echo "chup $C/sinh-xong.png"
  echo "js (window.__loi||[]).join(' / ')"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "${E2E_URL%/}/secret" "$D" "$D/tests/wk_mt_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt" | sed -E 's/\|[A-Za-z0-9+\/=:._~^@?#%!-]{20,}\|/|<giá trị>|/'
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem 'Generate mở menu năm kiểu, con trỏ vào mục đầu' "$([ "$(J 4)" = 'true|menuitem|32 random bytes · base64,32 random bytes · hex,64 random bytes · base64,UUID,Password · 24 characters' ] && echo 1)" "$(J 4)"
kiem 'Esc đóng menu (không đóng ngăn kéo), con trỏ về nút Generate' "$([ "$(J 6)" = 'false|true|false|true' ] && echo 1)" "$(J 6)"
kiem '32 bytes base64: 44 ký tự, điền vào ô, con trỏ ở ô, Save đếm 1 field, toast nói chỉ lưu khi Save to file, menu đóng' "$(echo "$(J 7)" | grep -Eq '^44[|][A-Za-z0-9+/]{43}=[|]true[|]Fields to save to aws_secrets_uat\.json: 1[|]Generated a value for ORD_DB_URL in order-svc on this Mac\. It is saved only when you click Save to file\.[|]false$' && echo 1)" "$(J 7)"
kiem 'giải base64 ra đúng 32 byte' "$([ "$(J 8)" = 32 ] && echo 1)" "$(J 8)"
kiem 'nút Generate nằm trọn trong hàng, không bị cắt (WebKit trả boolean là 1)' "$([ "$(J 9)" = 1 ] && echo 1)" "$(J 9)"
kiem 'sinh lần nữa ra giá trị khác' "$([ "$(J 7 | cut -d'|' -f2)" != "$(J 10 | cut -d'|' -f2)" ] && echo 1)"
kiem 'hex: 64 ký tự 0-9a-f' "$(echo "$(J 11)" | grep -Eq '^64\|[0-9a-f]{64}\|' && echo 1)" "$(J 11)"
kiem 'UUID v4' "$(echo "$(J 12)" | grep -Eq '^36\|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\|' && echo 1)" "$(J 12)"
kiem 'mật khẩu 24 ký tự, không nháy, không cách' "$(echo "$(J 13)" | cut -d'|' -f1,2 | grep -Eq "^24\|[^ '\"]{24}$" && echo 1)" "$(J 13)"
kiem 'trang Secrets không có lỗi JS' "$([ -z "$(J 14)" ] && echo 1)" "$(J 14)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

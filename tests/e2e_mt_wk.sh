#!/bin/bash
# FR-103, FR-98 (1.22) trên màn Secrets Midnight (FR-204, D-23, D-46, D-56): tab Config matrix trên WebKit thật.
#   Chạy trong cầu thử: CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_mt_wk.sh
# Trang /secret (màn Midnight) mở làm khung chính; tests/wk_mt_gia.js giả /sm/profile, /sm/ds (không đọc ~/.aws của Mac, không gọi AWS), /sm/ma-tran,
# /sm/truong, /sm/bo-qua. Viết lại theo Midnight, giữ ý kiểm của 1.22:
#   - Overview 1.22 (tab đầu) thành tab Config matrix của prototype (tab thứ ba, D-01): ô là glyph, chữ của ô ở data-tip;
#   - «Errors only» theo prototype: chỉ giữ service có ít nhất một ô lỗi (1.22 giữ cả service chỉ có ⚠: prototype thắng, D-01);
#   - «Open in Fill secrets» thành Fill in Secrets mở ngăn kéo Fill Midnight đúng env, service, field (D-46), viền env theo ngăn kéo;
#   - «Ignore on UAT only…» thành hộp Ignore with a reason (lý do ≥ 3 ký tự); ô lỗi thành review, chi tiết vẫn mở và có phát hiện đã bỏ qua kèm lý do, người, ngày.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-mt; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-103 $1"; else echo "HONG FR-103 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-103 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
Q="document.querySelector.bind(document)"
O="[...document.querySelectorAll('[data-rows] .sm-mx-row')].map(r=>r.querySelector('.sm-mx-svc').textContent+','+[...r.querySelectorAll('.sm-mx-c')].map(c=>c.dataset.tip+'~'+c.className.replace('sm-mx-c','').replace(/\\bon\\b/,'').trim()).join(',')).join(' / ')"
DET="[...document.querySelectorAll('[data-det] .sm-det-i')].map(i=>[...i.children].map(x=>x.textContent.replace(/\\s+/g,' ').trim()).join(' ')).join(' / ')"
CELL="$Q('[data-s=\"order-svc\"][data-e=\"UAT\"]')"
{ echo "ngu 3500"; echo "js sessionStorage.clear();$Q('.tabs [data-id=matrix]').click();'ok'"; echo "ngu 1200"
  echo "js [[...document.querySelectorAll('.tabs [data-id]')].map(b=>b.textContent.trim()).join(','),$Q('.tabs [aria-selected=true]').textContent.trim(),[...document.querySelectorAll('.sm-mx-head>span')].map(s=>s.textContent.trim()).join(',')].join('|')"
  echo "js $O"
  echo "js $CELL.click();'ok'"; echo "ngu 800"
  echo "js [$Q('[data-det] .sm-det-h b').textContent,$Q('[data-det] .sm-det-h .badge').textContent.trim(),$DET,[...document.querySelectorAll('[data-det] .sm-det-act button')].map(b=>b.textContent.trim()).join(',')].join('|')"
  echo "chup $C/mt.png"
  echo "js $Q('[data-err]').click();'ok'"; echo "ngu 400"
  echo "js $O"
  echo "js $Q('[data-err]').click();'ok'"; echo "ngu 400"
  echo "js $CELL.click();'ok'"; echo "ngu 600"
  echo "js $Q('[data-det] [data-fix]').click();'ok'"; echo "ngu 2500"
  echo "js [!!$Q('.drawer .sm-fl'),$Q('.drawer-head h2').textContent,$Q('.drawer .seg [aria-selected=true]').dataset.env,document.activeElement.getAttribute('aria-label'),window.envDang&&envDang(),!!$Q('.drawer iframe'),/Confirmation code/i.test($Q('.drawer').textContent)].join('|')"
  echo "chup $C/mt-dien.png"
  echo "js $Q('.drawer [data-close]').click();'ok'"; echo "ngu 600"
  echo "js [window.envDang&&envDang(),!!$Q('.drawer-wrap:not(.out)')].join('|')"
  echo "js $CELL.click();'ok'"; echo "ngu 600"
  echo "js $Q('[data-det] [data-ign]').click();'ok'"; echo "ngu 600"
  echo "js [$Q('.modal-head h2').textContent,document.activeElement===$Q('.modal [data-r]'),[...document.querySelectorAll('.modal-foot .btn')].pop().disabled,[...document.querySelectorAll('.modal [data-b] option')].map(o=>o.textContent).join(','),/Confirmation code/i.test($Q('.modal').textContent)].join('|')"
  echo "chup $C/mt-hoi.png"
  echo "js (()=>{const r=$Q('.modal [data-r]');r.value='ab';r.oninput();const b1=[...document.querySelectorAll('.modal-foot .btn')].pop().disabled;r.value='Injected by the deploy pipeline';r.oninput();return [b1,[...document.querySelectorAll('.modal-foot .btn')].pop().disabled].join('|')})()"
  echo "js [...document.querySelectorAll('.modal-foot .btn')].pop().click();'ok'"; echo "ngu 1500"
  echo "js [$O,$Q('[data-det] .sm-det-h b')?.textContent,$DET].join('|')"
  echo "chup $C/mt-bo-qua.png"
  echo "js (window.__loi||[]).join(' / ')"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "${E2E_URL%/}/secret" "$D" "$D/tests/wk_mt_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem 'Config matrix là tab thứ ba của prototype; mở màn ở tab Secrets; cột là env' "$([ "$(J 2)" = 'Secrets,Compare envs,Config matrix,Push to AWS,Files on Mac|Config matrix|Service,SIT,UAT,PROD' ] && echo 1)" "$(J 2)"
kiem 'ô có chữ (data-tip) và mức: OK, missing, review, not compared yet' "$([ "$(J 3)" = 'identity-svc,OK~ok,OK~ok,not compared yet~ / order-svc,OK~ok,missing~err,not compared yet~ / pay-svc,review~warn,not compared yet~,not compared yet~' ] && echo 1)" "$(J 3)"
kiem 'bấm ô lỗi: panel phải hiện từng phát hiện, nút Fill in Secrets và Ignore with a reason' "$(echo "$(J 5)" | grep -q '^order-svc|missing|ORD_DB_URL read by code, not in the file / ORD_REGION not set, code has no default|Fill in Secrets,Ignore with a reason$' && echo 1)" "$(J 5)"
kiem 'Errors only (prototype): chỉ còn service có ô lỗi' "$(echo "$(J 7)" | grep -q '^order-svc,' && ! echo "$(J 7)" | grep -qE 'identity|pay-svc' && echo 1)" "$(J 7)"
kiem 'Fill in Secrets: ngăn kéo Fill Midnight (không iframe 1.22, không mã xác nhận), đúng env UAT (cả viền env), con trỏ ở ô ORD_DB_URL của order-svc' "$([ "$(J 11)" = 'true|Fill secrets|UAT|ORD_DB_URL in order-svc|UAT|false|false' ] && echo 1)" "$(J 11)"
kiem 'đóng ngăn kéo: viền env về env của tab (Config matrix không có env)' "$([ "$(J 13)" = '|false' ] && echo 1)" "$(J 13)"
kiem98() { if [ "$2" = 1 ]; then echo "ok   FR-98 $1"; else echo "HONG FR-98 $1 ${3:-}"; hong=$((hong+1)); fi; }
kiem98 'Ignore with a reason: hộp hỏi lý do, con trỏ vào ô lý do, nút khoá; chọn được biến; không mã xác nhận' "$([ "$(J 16)" = 'Ignore a finding on order-svc · UAT|true|true|ORD_DB_URL,ORD_REGION|false' ] && echo 1)" "$(J 16)"
kiem98 'lý do dưới 3 ký tự: nút vẫn khoá; đủ thì mở' "$([ "$(J 17)" = 'true|false' ] && echo 1)" "$(J 17)"
kiem98 'ghi lý do: ô lỗi thành review, chi tiết vẫn mở và có biến đã bỏ qua kèm lý do, người, ngày' "$(echo "$(J 19)" | grep -q 'order-svc,OK~ok,review~warn,not compared yet~.*|order-svc|ORD_REGION not set, code has no default / ORD_DB_URL ignored: Injected by the deploy pipeline (an, 2026-11-23)$' && echo 1)" "$(J 19)"
kiem 'trang Secrets không có lỗi JS' "$([ -z "$(J 20)" ] && echo 1)" "$(J 20)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

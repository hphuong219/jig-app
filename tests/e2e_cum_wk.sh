#!/bin/bash
# FR-122 trên Jig Midnight (FR-172, FR-210, FR-211, D-18): ô Jenkins PROD, Argo PROD ở bảng endpoint 2×2 của Setup › General và token PROD tách ở
# Setup › Connections, trên WebKit thật qua khung app. Chạy trong cầu thử: CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_cum_wk.sh
# Cầu thử ghi địa chỉ vào tệp thử (CAU_TO_CHUC_TEP), token vào Keychain thử; không gọi Jenkins, Argo thật (ô PROD trống thì không gọi mạng).
# Ý kiểm của bản 1.22 giữ nguyên, đổi theo luật Midnight: ô PROD trống là «Not set» và không dùng địa chỉ nonprod (FR-172 thay «Same as nonprod»);
# Test khi trống không gọi mạng; Save địa chỉ PROD rồi đọc lại; xoá ô PROD rồi Save thì về Not set; token Jenkins PROD che, nói rõ chỉ đi tới PROD.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-cum; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-122 $1"; else echo "HONG FR-122 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-122 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
# Hàm dò đặt một lần trên cửa sổ khung: F() tài liệu Setup, Q(s) phần tử, T(el) chữ gọn, GO(el,v) gõ như người (sự kiện input của chính khung)
HAM="window.F=()=>document.querySelector('#cd-khung iframe').contentDocument;window.Q=(s)=>F().querySelector(s);window.QA=(s)=>[...F().querySelectorAll(s)];window.T=(e)=>e?e.textContent.replace(/\\s+/g,' ').trim():'-';window.GO=(e,v)=>{e.value=v;e.dispatchEvent(new (F().defaultView.Event)('input',{bubbles:true}))};window.TOAST=()=>QA('.toast').map(T).join(' / ');'ok'"
O="(k)=>Q('[data-ep=\"general.ep.'+k+'\"]')"
{ echo "ngu 3500"; echo "theme dark"; echo "js $HAM"; echo "js chuyen('cai-dat');F().defaultView.JIG.setup.moO('general');'ok'"; echo "ngu 1500"
  # 3: thứ tự ô, header PROD, ô PROD trống: Not set, placeholder, aria-label, Test khoá kèm lý do (D-68: lý do ở span bọc nút)
  echo "js (()=>{const o=$O,c=o('jenkins.prod'),t=c.querySelector('[data-ep-test]');return [QA('[data-ep]').map(x=>x.dataset.ep.replace('general.ep.','')).join(','),T(Q('.st-ep-col.prod')).split(' ')[0],c.querySelector('input').value,T(c.querySelector('[data-ep-st]')),c.querySelector('input').placeholder,c.querySelector('input').getAttribute('aria-label'),t.disabled,t.parentNode.getAttribute('data-tip')].join('|')})()"
  # 4: cầu: Test ô PROD trống trả Not set, không gọi mạng
  echo "js window.__k=null;fetch('/setup/ep/thu',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({khoa:'general.ep.jenkins.prod',url:''})}).then(r=>r.json()).then(k=>window.__k=JSON.stringify(k));'ok'"; echo "ngu 600"
  echo "js window.__k"
  echo "js F().querySelector('.st-ep').scrollIntoView({block:'center'});'ok'"; echo "ngu 300"; echo "chup $C/cum-tc.png"
  # 7: gõ tên máy không có chấm: câu lỗi của prototype, Test khoá
  echo "js (()=>{const c=($O)('jenkins.prod'),i=c.querySelector('input');GO(i,'https://jenkins');return [T(c.querySelector('[data-ep-err]')),i.getAttribute('aria-invalid'),c.querySelector('[data-ep-test]').disabled].join('|')})()"
  # 8: điền địa chỉ PROD (Jenkins và Argo), Save
  echo "js (()=>{const o=$O;GO(o('jenkins.prod').querySelector('input'),'https://jenkins.prod.acme.example');GO(o('argo.prod').querySelector('input'),'https://argocd.prod.acme.example');const r=[o('jenkins.prod').querySelector('[data-ep-err]').hidden,o('jenkins.prod').querySelector('[data-ep-test]').disabled,T(Q('[data-dcount]'))].join('|');Q('[data-save]').click();return r})()"
  echo "ngu 1500"
  echo "js [TOAST(),Q('[data-savebar]').hidden].join('|')"
  # 10: đọc lại từ cầu (tải lại Setup): địa chỉ PROD còn
  echo "js F().defaultView.location.reload();'ok'"; echo "ngu 2500"
  echo "js F().defaultView.JIG.setup.moO('general');[($O)('jenkins.prod').querySelector('input').value,($O)('argo.prod').querySelector('input').value].join('|')"
  # 12: Connections: phần Jenkins PROD lấy địa chỉ từ General, token riêng; Argo PROD (Keychain, D-18) có Add token và Sign in to Argo
  echo "js F().defaultView.JIG.setup.moO('connections');'ok'"; echo "ngu 900"
  echo "js (()=>{const p=Q('[data-u=\"jenkins:prod\"]'),a=Q('[data-u=\"argo:prod\"]');return [T(p.querySelector('.st-part-url')),T(p.querySelector('.st-part-h .badge')),T(p.querySelector('.st-token label')),T(p.querySelector('[data-token-edit]')),p.querySelector('[data-test]').disabled,T(a.querySelector('.st-token label')),a.querySelector('[data-token-edit]').disabled,T(a.querySelector('[data-argo-sso-prod]'))].join('|')})()"
  echo "chup $C/cum-ketnoi.png"
  # 14: hộp token Jenkins PROD: tiêu đề, callout PROD, ô che, câu Keychain, nút danger khoá tới khi đủ dài
  echo "js Q('[data-u=\"jenkins:prod\"] [data-token-edit]').click();'ok'"; echo "ngu 600"
  echo "js (()=>{const m=QA('.backdrop .modal').pop(),ok=[...m.querySelectorAll('.modal-foot .btn')].pop();return [T(m.querySelector('.modal-head h2')),T(m.querySelector('.callout')),m.querySelector('[data-t]').type,T(m.querySelector('.st-reveal + small')),T(ok),ok.classList.contains('danger'),ok.disabled,[...m.querySelectorAll('.st-field > label')].map(T).join(',')].join('|')})()"
  echo "chup $C/cum-token.png"
  echo "js (()=>{const m=QA('.backdrop .modal').pop();GO(m.querySelector('[data-t]'),'short');const a=T(m.querySelector('[data-terr]'));[...m.querySelectorAll('.modal-foot .btn')][0].click();return a})()"; echo "ngu 500"
  # 17: xoá ô PROD rồi Save: Connections về Not set, Set in General đưa về đúng ô
  echo "js F().defaultView.JIG.setup.moO('general');'ok'"; echo "ngu 600"
  echo "js GO(($O)('jenkins.prod').querySelector('input'),'');Q('[data-save]').click();'ok'"; echo "ngu 1500"
  echo "js F().defaultView.JIG.setup.moO('connections');'ok'"; echo "ngu 900"
  echo "js (()=>{const p=Q('[data-u=\"jenkins:prod\"]');return [T(p.querySelector('.st-part-empty span')),T(p.querySelector('[data-goto-ep]')),T(p.querySelector('.st-part-h .badge')),!p.querySelector('.st-token')].join('|')})()"
  echo "js Q('[data-u=\"jenkins:prod\"] [data-goto-ep]').click();'ok'"; echo "ngu 900"
  echo "js [Q('.st-nav [aria-selected=true]').dataset.tab,F().activeElement&&F().activeElement.dataset.k,T(($O)('jenkins.prod').querySelector('[data-ep-st]'))].join('|')"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "${E2E_URL%/}/#setup" "$D" "$D/tests/wk_kn_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem 'bảng endpoint 2×2 (Jenkins, Argo × NON-PROD, PROD); ô PROD trống: Not set, placeholder nói PROD, aria-label, Test khoá kèm lý do' "$([ "$(J 3)" = 'jenkins.np,jenkins.prod,argo.np,argo.prod|PROD||Not set|https://jenkins.prod.example.com|Jenkins PROD address|true|Type an address first' ] && echo 1)" "$(J 3)"
kiem 'FR-172: Test khi ô PROD trống trả Not set, không dùng địa chỉ nonprod, không gọi mạng' "$(echo "$(J 5)" | grep -q '"msg":"Not set"' && echo "$(J 5)" | grep -q '"not_set":true' && echo 1)" "$(J 5)"
kiem 'tên máy không có chấm: câu lỗi của prototype (M-ST2), ô đỏ, Test khoá' "$([ "$(J 7)" = 'Add a host name, like https://jenkins.example.com|true|true' ] && echo 1)" "$(J 7)"
kiem 'địa chỉ đúng: hết lỗi, Test mở, thanh lưu đếm 2 thay đổi' "$([ "$(J 8)" = 'true|false|2 unsaved changes' ] && echo 1)" "$(J 8)"
kiem 'Save: toast Saved 2 changes, thanh lưu ẩn' "$(echo "$(J 9)" | grep -q 'Saved 2 changes.*|true$' && echo 1)" "$(J 9)"
kiem 'tải lại Setup: địa chỉ Jenkins PROD, Argo PROD đọc lại từ cầu' "$([ "$(J 11)" = 'https://jenkins.prod.acme.example|https://argocd.prod.acme.example' ] && echo 1)" "$(J 11)"
kiem 'Connections: Jenkins PROD lấy địa chỉ từ General, Not set up, token riêng (PROD, kept apart), Test khoá khi chưa có token; Argo PROD dán token được và có Sign in to Argo (D-18, D-43)' "$([ "$(J 13)" = 'jenkins.prod.acme.example|Not set up|API token (PROD, kept apart)|Add token|true|argocd.token (PROD, kept apart)|false|Sign in to Argo' ] && echo 1)" "$(J 13)"
kiem 'hộp token Jenkins PROD: callout chỉ đi tới PROD, User ID và API token, ô che, Keychain, Save and test đỏ và khoá' "$([ "$(J 15)" = 'Add Jenkins PROD token|This token is for PROD (https://jenkins.prod.acme.example). Jig keeps it apart from NON-PROD tokens.|password|Saved to the macOS Keychain. Never written to disk.|Save and test|true|true|User ID,API token' ] && echo 1)" "$(J 15)"
kiem 'token quá ngắn: câu nhắc của prototype' "$([ "$(J 16)" = 'This does not look like a token. Check for missing characters.' ] && echo 1)" "$(J 16)"
kiem 'xoá ô PROD rồi Save: Connections về Not set kèm Set in General, không còn ô token' "$([ "$(J 20)" = 'No PROD address for Jenkins yet.|Set in General|Not set|true' ] && echo 1)" "$(J 20)"
kiem 'Set in General đưa về General, con trỏ ở đúng ô Jenkins PROD, ô ghi Not set' "$([ "$(J 22)" = 'general|general.ep.jenkins.prod|Not set' ] && echo 1)" "$(J 22)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

#!/bin/bash
# AC-365 (FR-233), AC-419 (D-80) trên WebKit thật qua khung app: đích #setup/prod-<nguon> (shell jigMoSetup, hash) đưa dòng của hộp «PROD access» vào khung nhìn và focus nút sửa,
# kể cả khi đang đứng ở Setup › Connections và đã cuộn xa khỏi hộp.
# Chạy trong cầu thử (Authority, trên Mac): CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_setup_prod_wk.sh
# tests/wk_prod_gia.js giả /setup/m, /setup/prod: Jenkins het_phien, Argo san_sang, AWS thieu, Keycloak chua_kiem. Khung Setup thu thấp 560 px để có chỗ cuộn
# (bộ lái wk_tab.swift cố định cửa sổ 1280×800).
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-setup-prod; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   AC-365 $1"; else echo "HONG AC-365 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG AC-365 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
HAM="window.F=()=>document.querySelector('#cd-khung iframe').contentDocument;window.Q=(s)=>F().querySelector(s);window.T=(e)=>e?e.textContent.replace(/\\s+/g,' ').trim():'-';window.CUON=()=>{const v=Q('#view');v.scrollTop=v.scrollHeight;return Q('[data-prod-box]').getBoundingClientRect().bottom<0?1:0};window.TRONG=(s)=>{const r=Q(s).getBoundingClientRect(),h=F().defaultView.innerHeight;return r.top>=0&&r.bottom<=h?1:0};'ok'"
{ echo "ngu 3500"; echo "theme dark"; echo "js $HAM"
  echo "js chuyen('cai-dat');document.querySelector('#cd-khung iframe').style.height='560px';F().defaultView.moO('c-jenkins');'ok'"; echo "ngu 1500"
  # 1: đang ở Connections, đã cuộn xuống cuối (hộp ra ngoài khung nhìn); Open Setup tới Keycloak qua shell jigMoSetup
  echo "js [Q('.st-nav [aria-selected=true]').dataset.tab,CUON()].join('|')"
  echo "js window.jigMoSetup('setup:prod:keycloak');'ok'"; echo "ngu 1000"
  echo "js (()=>{const a=F().activeElement;return [TRONG('[data-prod-row=keycloak]'),!!(a&&a.closest('[data-prod-row=keycloak]')),a&&T(a),location.hash].join('|')})()"
  echo "chup $C/prod-keycloak.png"
  # 2: cuộn đi lần nữa, đổi hash sang #setup/prod-jenkins (người dùng dán đường, hay bảng lệnh): dòng jenkins vào khung nhìn, focus Edit token
  echo "js CUON()"; echo "js location.hash='#setup/prod-jenkins';'ok'"; echo "ngu 1000"
  echo "js (()=>{const a=F().activeElement;return [TRONG('[data-prod-row=jenkins]'),!!(a&&a.matches('[data-prod-row=jenkins] [data-prod-fix]')),a&&T(a),T(Q('[data-prod-row=jenkins] [data-pa-msg]'))].join('|')})()"
  echo "chup $C/prod-jenkins.png"
  # 3: Edit token: tới phần PROD của thẻ Jenkins, focus ô User ID hay token (cầu thử chưa có địa chỉ PROD thì nút Set in General), trong khung nhìn
  echo "js F().activeElement.click();'ok'"; echo "ngu 700"
  echo "js (()=>{const a=F().activeElement,r=a.getBoundingClientRect();return [!!a.closest('[data-u=\"jenkins:prod\"]'),a.matches('[data-uid],[data-t],[data-goto-ep]'),r.top>=0&&r.bottom<=F().defaultView.innerHeight?1:0].join('|')})()"
  echo "chup $C/prod-edit-token.png"
  # 4 (AC-419, D-80): phần PROD của thẻ Jenkins mờ (.off) đúng khi không có URL PROD, chip PROD luôn có (không theo «workspace có PROD»)
  echo "js (()=>{const u=Q('[data-u=\"jenkins:prod\"]');return [u.classList.contains('off')===!u.querySelector('.st-part-url'),/(^| )PROD( |$)/.test(T(u.querySelector('.st-part-envs'))),!/Not used in/.test(T(Q('[data-prod-box]')))].join('|')})()"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app WK_GIA_KHUNG=1 "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_prod_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem 'đang ở Connections, đã cuộn xa: hộp PROD access ra ngoài khung nhìn (điều kiện của phép thử)' "$([ "$(J 3)" = 'connections|1' ] && echo 1)" "$(J 3)"
kiem 'jigMoSetup(setup:prod:keycloak): dòng Keycloak trong khung nhìn, focus nút Check của dòng, hash #setup/prod-keycloak' "$([ "$(J 5)" = '1|true|Check|#setup/prod-keycloak' ] && echo 1)" "$(J 5)"
kiem 'cuộn đi rồi đổi hash #setup/prod-jenkins: dòng Jenkins trong khung nhìn, focus Edit token, lý do bằng chữ' "$(echo "$(J 8)" | awk -F'|' '{exit !($1=="1" && $2=="true" && $3=="Edit token" && $4 ~ /HTTP 401/)}' && echo 1)" "$(J 8)"
kiem 'Edit token: focus ô User ID hay token của phần Jenkins PROD (chưa có địa chỉ thì nút Set in General), trong khung nhìn' "$([ "$(J 10)" = 'true|true|1' ] && echo 1)" "$(J 10)"
if [ "$(J 11)" = 'true|true|true' ]; then echo "ok   AC-419 phần PROD của thẻ Jenkins theo URL, chip PROD, hộp PROD access không «Not used in»"; else echo "HONG AC-419 phần PROD theo URL $(J 11)"; hong=$((hong+1)); fi
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

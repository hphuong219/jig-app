#!/bin/bash
# FR-173, FR-212 trên Jig Midnight (thay FR-120 «Request for DevOps» đã gỡ cùng cau/request.py; D-60): ghi PROD cần phiên PROD, trên WebKit thật qua khung app.
# Chạy trong cầu thử: CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_yc_wk.sh
# tests/wk_yc_gia.js chỉ thêm env PROD vào Project của ảnh Setup (cầu thử có ClassForMe không PROD, D-29). Phiên PROD, chốt ghi của cầu, AWS là thật của cầu thử
# (không có profile PROD nên đăng nhập dừng có lý do, không mở trình duyệt).
# Ý kiểm của bản 1.22 giữ: người không được ghi PROD thấy rõ vì sao và đường đi tiếp (nay: Sign in to PROD… thay Copy request for DevOps); hộp nói việc sẽ làm,
# con trỏ ở ô cần gõ, khoá tới khi gõ đúng; Esc đóng và trả focus về nút đã mở; cầu từ chối lưu tệp PROD (và gửi request API PROD) khi chưa có phiên.
# Khẳng định đã bỏ có chủ ý (FR-173, D-60): mã REQ, khối Markdown, «I sent it», trạng thái requested REQ-n, Approve/Reject khoá theo vai ở Jenkins.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-yc; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-173 $1"; else echo "HONG FR-173 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-173 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
# Không bao giờ chạm phiên AWS thật của Mac: dựng lại cầu thử với AWS_CONFIG_FILE rỗng (không có profile PROD nào), trước khi bấm Sign in to PROD.
# Cầu cũ của e2e_thu.sh tắt theo đường devops_cau.py của bản chép; cầu mới vẫn trong thư mục thử nên e2e_thu.sh dọn như cũ.
mkdir -p "$T/aws-rong"; : > "$T/aws-rong/config"; : > "$T/aws-rong/credentials"
pkill -f "$D/devops_cau.py"; for i in $(seq 1 50); do curl -s -o /dev/null "$E2E_URL" || break; sleep 0.2; done
env AWS_CONFIG_FILE="$T/aws-rong/config" AWS_SHARED_CREDENTIALS_FILE="$T/aws-rong/credentials" /bin/bash "$KHOI" > /dev/null 2>&1 &
for i in $(seq 1 75); do curl -s -o /dev/null "$E2E_URL" && break; sleep 0.2; done
SO=$(curl -s "${E2E_URL%/}/phien-prod" | python3 -c 'import json,sys; print(len(json.load(sys.stdin).get("profiles") or []))' 2>/dev/null)
[ "$SO" = 0 ] || { echo "HONG FR-173 cầu thử còn thấy profile PROD ($SO): dừng để không mở đăng nhập AWS thật"; exit 4; }
HAM="window.F=()=>document.querySelector('#cd-khung iframe').contentDocument;window.Q=(s)=>F().querySelector(s);window.QA=(s)=>[...F().querySelectorAll(s)];window.T=(e)=>e?e.textContent.replace(/\\s+/g,' ').trim():'-';window.GO=(e,v)=>{e.value=v;e.dispatchEvent(new (F().defaultView.Event)('input',{bubbles:true}))};window.MD=()=>QA('.backdrop:not(.out) .modal').pop();window.TOAST=()=>QA('.toast').map(T).join(' / ');'ok'"
SM="document.querySelector('#sm-khung iframe').contentWindow"; AP="document.querySelector('#ap-khung iframe').contentWindow"
GUI="(w,p,b)=>w.fetch(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json()).then(k=>JSON.stringify(k))"
{ echo "ngu 3500"; echo "theme dark"; echo "js $HAM"; echo "js chuyen('cai-dat');F().defaultView.moO('c-prod');'ok'"; echo "ngu 1200"
  # 3: Security › Production: workspace có PROD, chưa có phiên: câu của prototype, nút đỏ Sign in to PROD… mở được
  echo "js (()=>{const p=Q('.st-prod'),b=Q('[data-prod]');return [Q('.st-nav [aria-selected=true]').dataset.tab,T(Q('[data-prod-state]')),T(Q('[data-prod-sub]')),T(b),b.classList.contains('danger'),b.disabled,T([...QA('.st-card-head')].find(h=>/Production/.test(T(h))).querySelector('p'))].join('|')})()"
  echo "chup $C/yc-security.png"
  # 4, 5: hộp Sign in to PROD: tiêu đề, câu (D-13), con trỏ ở ô gõ, nút khoá; gõ prod (thường) vẫn khoá, PROD thì mở
  echo "js Q('[data-prod]').focus();Q('[data-prod]').click();'ok'"; echo "ngu 700"
  echo "js (()=>{const m=MD(),ok=[...m.querySelectorAll('.modal-foot .btn')].pop();return [T(m.querySelector('.modal-head h2')),T(m.querySelector('.modal-body p')),T(m.querySelector('[data-gate]').closest('.field').querySelector('label')),F().activeElement===m.querySelector('[data-gate]'),ok.disabled,ok.classList.contains('danger')].join('|')})()"
  echo "chup $C/yc-hop.png"
  echo "js (()=>{const m=MD(),i=m.querySelector('[data-gate]'),ok=[...m.querySelectorAll('.modal-foot .btn')].pop();GO(i,'prod');const a=ok.disabled;GO(i,'PROD');return [a,ok.disabled].join('|')})()"
  # 7: Esc đóng hộp, focus về nút đã mở, không đăng nhập
  echo "js MD().dispatchEvent(new (F().defaultView.KeyboardEvent)('keydown',{key:'Escape',bubbles:true}));'ok'"; echo "ngu 600"
  echo "js [!MD(),F().activeElement===Q('[data-prod]'),T(Q('[data-prod-state]'))].join('|')"
  # 9..11: gõ PROD và xác nhận: cầu thử không có profile PROD → dừng có lý do, vẫn Not signed in, không có phiên
  echo "js Q('[data-prod]').focus();Q('[data-prod]').click();'ok'"; echo "ngu 700"
  echo "js (()=>{const m=MD();GO(m.querySelector('[data-gate]'),'PROD');[...m.querySelectorAll('.modal-foot .btn')].pop().click();return 'ok'})()"; echo "ngu 3000"
  echo "js window.__p=null;fetch('/phien-prod').then(r=>r.json()).then(k=>window.__p=!!k.co);[T(Q('[data-prod-state]')),T(Q('[data-prod-sub]')),[...document.querySelectorAll('.bao-nho')].map(b=>b.textContent).pop()||TOAST()].join('|')"
  echo "ngu 500"; echo "js String(window.__p)"  # chuỗi: bộ lái in bool trần của WebKit thành 0/1
  echo "chup $C/yc-loi.png"
  # 13..16: chốt ghi PROD của cầu (thay khoá theo vai): lưu tệp PROD ở Secrets, gửi request API PROD bị từ chối và chỉ Sign in to PROD…; env thường không bị chốt này
  echo "js window.__a=window.__b=window.__c=null;($GUI)($SM,'/sm/luu',{env:'prod',thay:{}}).then(k=>window.__a=k);($GUI)($AP,'/api/gui',{env:'prod'}).then(k=>window.__b=k);($GUI)($SM,'/sm/luu',{env:'uat',thay:{}}).then(k=>window.__c=k);'ok'"; echo "ngu 1500"
  echo "js window.__a"; echo "js window.__b"; echo "js window.__c"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app WK_GIA_KHUNG=1 "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_yc_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem 'Security › Production (workspace có PROD): Not signed in to PROD, Reads still work…, nút đỏ Sign in to PROD… mở được, câu phiên riêng của prototype' "$([ "$(J 3)" = 'security|Not signed in to PROD|Reads still work. Writes ask for a PROD sign-in.|Sign in to PROD…|true|false|Production uses a separate sign-in: the AWS SSO role for prod, Jenkins PROD and Argo PROD. Jig never reuses nonprod tokens for PROD.' ] && echo 1)" "$(J 3)"
kiem 'hộp Sign in to PROD: câu của prototype (D-13), Type PROD to confirm, con trỏ ở ô gõ, nút đỏ khoá' "$([ "$(J 5)" = 'Sign in to PROD|Opens the AWS SSO prod role, Jenkins PROD and Argo PROD sign-in. Every write still asks for your code.|Type PROD to confirm|true|true|true' ] && echo 1)" "$(J 5)"
kiem 'gõ prod (thường) vẫn khoá, PROD thì mở' "$([ "$(J 6)" = 'true|false' ] && echo 1)" "$(J 6)"
kiem 'Esc đóng hộp, focus về nút Sign in to PROD…, không đăng nhập' "$([ "$(J 8)" = 'true|true|Not signed in to PROD' ] && echo 1)" "$(J 8)"
kiem 'xác nhận khi máy chưa có profile PROD: dừng có lý do (cầu), thẻ vẫn Not signed in, không có phiên' "$(echo "$(J 11)" | grep -q '^Not signed in to PROD|No AWS profile for PROD yet\..*|No AWS profile for PROD yet\.' && [ "$(J 12)" = 'false' ] && echo 1)" "$(J 11) / $(J 12)"
kiem 'cầu từ chối lưu tệp Secrets PROD khi chưa có phiên, chỉ Sign in to PROD…' "$(echo "$(J 14)" | grep -q '"loi":"Production needs its own sign-in. Use Sign in to PROD…"' && echo "$(J 14)" | grep -q '"can_phien_prod":true' && echo 1)" "$(J 14)"
kiem 'cầu từ chối gửi request API PROD khi chưa có phiên' "$(echo "$(J 15)" | grep -q '"loi":"Production needs its own sign-in. Use Sign in to PROD…"' && echo 1)" "$(J 15)"
kiem 'env thường (UAT) không bị chốt phiên PROD' "$(echo "$(J 16)" | grep -vq 'Production needs its own sign-in' && echo 1)" "$(J 16)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

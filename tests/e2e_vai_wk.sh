#!/bin/bash
# FR-173, FR-213, FR-209 trên Jig Midnight (thay FR-109 vai, FR-96 Setup theo bước; D-59): máy mới không có vai, không có bước; rail chỉ do Setup › Tools quyết;
# người mới dựa vào «x/y ready», huy hiệu tab, Check everything, Set in General →; ghi PROD cần phiên PROD thay cho khoá theo vai. Trên WebKit thật qua khung app.
# Chạy trong cầu thử như máy mới: CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_vai_wk.sh
# Ý kiểm của bản 1.22 giữ, đổi theo PRD: (a) Công cụ đang ẩn không mở bằng phím, nói bật lại ở đâu; rail còn nhớ sau khi tải lại; Secrets ghi được khi
# chưa có phiên ở env thường, PROD thì cầu từ chối và chỉ đường (thay «Release approver chỉ đọc»). (b) bước 1..4 thay bằng chỉ báo thật của Setup.
# Khẳng định đã bỏ có chủ ý (FR-173, Q-M8, D-59): chọn vai Developer/Release approver, màn đầu theo vai, Step n of 4, Skip for now, Compare with code now.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-vai; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$3" = 1 ]; then echo "ok   $1 $2"; else echo "HONG $1 $2 ${4:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
HAM="window.F=()=>document.querySelector('#cd-khung iframe').contentDocument;window.Q=(s)=>F().querySelector(s);window.QA=(s)=>[...F().querySelectorAll(s)];window.T=(e)=>e?e.textContent.replace(/\\s+/g,' ').trim():'-';window.TOAST=()=>QA('.toast').map(T).join(' / ');window.NGHE=()=>{window.TS=[];new (F().defaultView.MutationObserver)((ms)=>ms.forEach((m)=>m.addedNodes.forEach((n)=>{if(n.classList&&n.classList.contains('toast'))TS.push(T(n))}))).observe(F().body,{childList:true,subtree:true});return 'ok'};window.SW=(id,on)=>{const i=Q('[data-k=\"tools.rail.'+id+'\"]');if(i.checked!==on)i.click();return i.checked===on};'ok'"
RAIL="[...document.querySelectorAll('aside a.muc')].filter(a=>!a.hidden).map(a=>a.dataset.man).join(',')"
SM="document.querySelector('#sm-khung iframe').contentWindow"
GHI="(env)=>$SM.fetch('/sm/luu',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({env,thay:{}})}).then(r=>r.json())"
{ echo "ngu 4000"; echo "theme dark"; echo "js $HAM"
  # 2: máy mới: không tự sang Setup theo bước; Setup không có khối vai, không có bước; x/y ready đếm thật, Connections có huy hiệu
  echo "js (()=>{const m=document.body.dataset.man;chuyen('cai-dat');const s=F().body.textContent;const h=T(Q('[data-health]')).match(/^(\\d+)\\/(\\d+) ready$/);return [m!=='cai-dat',/What do you mainly do\\?|Step \\d of 4|Your role/.test(s),!!h&&+h[1]<+h[2],+T(Q('[data-badge=connections]'))>0,QA('.st-nav [data-tab]').length].join('|')})()"
  echo "chup $C/vai-may-moi.png"
  # 3, 4: Check everything kiểm lại thật rồi đưa tới Connections, toast đếm việc cần làm
  echo "js NGHE();Q('[data-checkall]').click();T(Q('[data-checkall]'))"; echo "ngu 4000"
  echo "js [Q('.st-nav [aria-selected=true]').dataset.tab,/^\\d+ items? need attention$/.test(TS[TS.length-1]||''),T(Q('[data-checkall]'))].join('|')"
  # 5, 6: Set in General → (Jenkins PROD chưa có địa chỉ) đưa về đúng ô
  echo "js Q('[data-u=\"jenkins:prod\"] [data-goto-ep]').click();'ok'"; echo "ngu 900"
  echo "js [Q('.st-nav [aria-selected=true]').dataset.tab,F().activeElement&&F().activeElement.dataset.k].join('|')"
  # 7..9: Setup › Tools: tắt Waiting, Argo CD, API, Save: rail ẩn ngay; Setup luôn còn
  echo "js F().defaultView.JIG.setup.moO('tools');'ok'"; echo "ngu 600"
  echo "js [SW('cho',false),SW('argo',false),SW('api',false),T(Q('[data-dcount]'))].join('|')"
  echo "js Q('[data-save]').click();'ok'"; echo "ngu 1500"
  echo "js [$RAIL,TOAST().includes('Saved 3 changes')].join('|')"
  echo "chup $C/vai-rail.png"
  # 11, 12: Công cụ đang ẩn: ⌘5 (phím thật) không mở API, báo bật lại ở Setup › Tools
  echo "js chuyen('jenkins');'ok'"; echo "ngu 600"; echo "cmd 5 23"; echo "ngu 900"
  echo "js [document.body.dataset.man,[...document.querySelectorAll('.bao-nho')].map(b=>b.textContent).pop()].join('|')"
  # 13..15: tải lại cửa sổ (đang ở Jenkins): rail vẫn theo Setup › Tools
  echo "js history.replaceState(null,'','#jenkins');location.reload();'ok'"; echo "ngu 6000"; echo "js $HAM"; echo "js $RAIL"
  # 16..18: tải lại khi địa chỉ là #api (Công cụ đang ẩn, như sau khi bấm ⌘5): app vẫn mở đủ màn, về Công cụ đầu còn hiện
  echo "js history.replaceState(null,'','#api');location.reload();'ok'"; echo "ngu 6000"; echo "js $HAM"
  echo "js [document.querySelectorAll('section.man iframe').length,document.body.dataset.man||'-',$RAIL].join('|')"
  # 16..18: bật lại API: rail hiện API ngay
  echo "js chuyen('cai-dat');F().defaultView.JIG.setup.moO('tools');'ok'"; echo "ngu 900"
  echo "js SW('api',true)&&(Q('[data-save]').click(),'ok')"; echo "ngu 1500"; echo "js $RAIL"
  # 19..22: ghi không còn khoá theo vai: Secrets ở env thường không bị chốt phiên PROD; PROD thì cầu từ chối, chỉ Sign in to PROD…
  echo "js window.__a=window.__b=null;($GHI)('sit').then(k=>window.__a=JSON.stringify(k));($GHI)('prod').then(k=>window.__b=JSON.stringify(k));'ok'"; echo "ngu 1200"
  echo "js window.__a"; echo "js window.__b"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_kn_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/  a  /' "$W/ra.txt"
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem FR-209 'máy mới: Jig mở màn thường, Setup không có khối vai, không có bước; x/y ready đếm thật (chưa đủ), Connections có huy hiệu; 7 tab' "$([ "$(J 2)" = 'true|false|true|true|7' ] && echo 1)" "$(J 2)"
kiem FR-209 'Check everything: Checking… rồi về Connections, toast đếm việc cần làm' "$(echo "$(J 3)" | grep -q '^Checking' && [ "$(J 4)" = 'connections|true|Check everything' ] && echo 1)" "$(J 3) / $(J 4)"
kiem FR-209 'Set in General → đưa về General, con trỏ ở ô Jenkins PROD' "$([ "$(J 6)" = 'general|general.ep.jenkins.prod' ] && echo 1)" "$(J 6)"
kiem FR-213 'tắt Waiting, Argo CD, API ở Tools on the rail: 3 thay đổi; Save: rail còn Jenkins, GitLab, Secrets, SSH và Setup' "$([ "$(J 8)" = 'true|true|true|3 unsaved changes' ] && [ "$(J 10)" = 'jenkins,git,secret,ssh,cai-dat|true' ] && echo 1)" "$(J 8) / $(J 10)"
kiem FR-213 'Công cụ đang ẩn: ⌘5 không mở API, báo bật lại ở Setup › Tools' "$([ "$(J 12)" = 'jenkins|API is off in Setup › Tools.' ] && echo 1)" "$(J 12)"
kiem FR-213 'tải lại cửa sổ: rail vẫn ẩn ba Công cụ đã tắt' "$([ "$(J 15)" = 'jenkins,git,secret,ssh,cai-dat' ] && echo 1)" "$(J 15)"
kiem FR-213 'tải lại khi địa chỉ là Công cụ đang ẩn (#api): app vẫn dựng đủ 8 màn, về Jenkins, rail vẫn ẩn' "$([ "$(J 18)" = '8|jenkins|jenkins,git,secret,ssh,cai-dat' ] && echo 1)" "$(J 18)"
kiem FR-213 'bật lại API: rail hiện API ngay' "$([ "$(J 21)" = 'jenkins,git,secret,ssh,api,cai-dat' ] && echo 1)" "$(J 21)"
kiem FR-173 'Secrets ở env thường: không có chốt vai, không đòi phiên PROD' "$(echo "$(J 23)" | grep -vq 'Read only\|your role\|Production needs its own sign-in' && echo 1)" "$(J 23)"
kiem FR-173 'Secrets ở PROD khi chưa có phiên: cầu từ chối, chỉ Sign in to PROD…' "$(echo "$(J 24)" | grep -q '"loi":"Production needs its own sign-in. Use Sign in to PROD…"' && echo "$(J 24)" | grep -q '"can_phien_prod":true' && echo 1)" "$(J 24)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

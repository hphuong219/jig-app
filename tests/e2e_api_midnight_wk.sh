#!/bin/bash
# FR-214, AC-307 (PRD Jig Midnight §4.8): màn API Midnight trên WebKit thật, qua shell, cầu thử và một server giả đứng thay API của các env.
#   cd ~/jig-midnight-e2e/<tên>/cfm-devops-console && env CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_api_midnight_wk.sh
# Cầu thử có sẵn bộ CFM (bo-mau): kịch bản xoá nó trong thư mục thử để collection đang mở là EduAI workshop.
# Luồng gửi, ghi theo hành vi Midnight (Q-M2, FR-171, D-12, D-21):
#   nạp collection Postman (tên, method, đường của bộ EduAI workshop trong prototype) và base URL từng env qua /api/nhap, /api/cai như người dùng;
#   GET đi thẳng (Response 200 OK, JSON tô màu, Pretty · Raw · Headers, chấm trong cây); request ghi ở SIT có hộp Confirmation code (mã sai không gửi,
#   mã đúng gửi, thân đã thay {{$timestamp}}); Cancel không gửi; PREPROD gõ tên env; 401 gợi ý Run flow to here (M-P6), 3 bậc màu (M-P2);
#   đang gửi khoá đổi env (M-P7); Run folder chạy cả request ghi với một lần xác nhận, cầu đang nhớ mã (M-P4, FR-88); không lỗi JS.
# Server giả (tests/e2e_api_midnight_srv.py) nghe 127.0.0.1:<CONG+5>, ghi mọi yêu cầu nó nhận để kiểm request ghi có tới hay không.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-api; C=${CHUP:-$W}; mkdir -p "$W" "$C"
PY=/opt/homebrew/bin/python3
CONG=$(echo "$E2E_URL" | sed -E 's#.*:([0-9]+)/?$#\1#'); SP=$((CONG + 5))
hong=0; kiem() { if [ "$3" = 1 ]; then echo "ok   $1 $2"; else echo "HONG $1 $2 ${4:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-214 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
# mã xác nhận của cầu thử (CAU_MA_TEP=$T/ma.json của tests/e2e_thu.sh), băm như cau/codes.save_code; mã chỉ có trong thư mục thử
MA=ma-thu-e2e-2468
"$PY" -c "import hashlib,json,os,sys;s=os.urandom(16);json.dump({'muoi':s.hex(),'bam':hashlib.scrypt(sys.argv[1].encode(),salt=s,n=2**14,r=8,p=1).hex()},open(sys.argv[2],'w'))" "$MA" "$T/ma.json"; chmod 600 "$T/ma.json"
: > "$W/srv.log"
"$PY" "$D/tests/e2e_api_midnight_srv.py" "$SP" "$W/srv.log" & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
for i in $(seq 1 40); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
nc -z 127.0.0.1 "$SP" 2>/dev/null || { echo "HONG FR-214 server giả không mở cổng $SP"; exit 4; }
# lỗi JS của mọi khung (WK_GIA_KHUNG=1): bắt từ đầu, trước mã trang
echo "window.__loi=[];addEventListener('error',e=>__loi.push(e.message));addEventListener('unhandledrejection',e=>__loi.push(String(e.reason)));" > "$W/gia.js"
# Hàm đọc khung API (cùng origin) đặt ở khung chính một lần; mỗi dòng js trả "<nhãn>|<JSON>" để đọc theo nhãn, không theo thứ tự.
HELP="window.F=()=>document.querySelector('#ap-khung iframe').contentWindow;window.Q=s=>F().document.querySelector(s);window.QA=s=>[...F().document.querySelectorAll(s)];window.TX=n=>n?n.textContent.replace(/\\s+/g,' ').trim():'';window.MO=()=>QA('.backdrop').filter(b=>!b.classList.contains('out')).pop()||null;window.R=n=>QA('.ap-r').find(r=>TX(r.querySelector('.ap-rn'))===n);window.GO=(n)=>{R(n).click();Q('[data-send]').click();return 'ok'};window.GA=(sel,v)=>{const i=MO().querySelector(sel);i.value=v;i.dispatchEvent(new (F().Event)('input',{bubbles:true}));return 'ok'};window.TOA=()=>QA('.toast').map(TX);window.RES=()=>({badge:TX(Q('.ap-code-b')),cls:(Q('.ap-code-b')||{}).className||'',head:TX(Q('.ap-res-h')),err:TX(Q('.ap-err')),fix:TX(Q('.ap-err [data-fix]')),body:(Q('.ap-json')||{textContent:''}).textContent,keys:QA('.ap-json .j-key').length,empty:TX(Q('.ap-empty b'))});'ok'"
COLL='{"info":{"name":"EduAI workshop","schema":"https://schema.getpostman.com/json/collection/v2.1.0/collection.json"},"variable":[{"key":"baseUrl","value":"https://sit.eduai.example"}],"item":[{"name":"bff-workshop","item":[{"name":"Health","request":{"method":"GET","url":"{{baseUrl}}/bff-workshop/health"}},{"name":"Active sessions","request":{"method":"GET","url":"{{baseUrl}}/bff-workshop/v1/sessions/active?limit=2"}},{"name":"Create session","request":{"method":"POST","header":[{"key":"Content-Type","value":"application/json"}],"url":"{{baseUrl}}/bff-workshop/v1/sessions","body":{"mode":"raw","raw":"{\n  \"title\": \"Smoke test {{$timestamp}}\",\n  \"lessonId\": \"ls_204\"\n}"}}}]},{"name":"lesson-authoring","item":[{"name":"Drafts of a lesson","request":{"method":"GET","url":"{{baseUrl}}/lesson-authoring/v1/lessons/ls_204/drafts"}},{"name":"Publish lesson","request":{"method":"PUT","url":"{{baseUrl}}/lesson-authoring/v1/lessons/ls_204/publish","body":{"mode":"raw","raw":"{\n  \"rev\": 12\n}"}}}]},{"name":"identity-workspace","item":[{"name":"Me","request":{"method":"GET","url":"{{baseUrl}}/identity/v1/me"}},{"name":"Remove member","request":{"method":"DELETE","url":"{{baseUrl}}/identity/v1/workspaces/eduai/members/u_test"}}]}]}'
SEED="(()=>{const w=F(),p=(u,b)=>w.fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());window.__seed='…';p('/api/bo/xoa',{bo:'CFM'}).then(()=>p('/api/nhap',{du_lieu:JSON.stringify($COLL),env:'SIT'})).then(k=>{if(k.loi)throw new Error('nhap: '+k.loi);const es=w.JIG_ENVS||[];return p('/api/cai',{goc:Object.fromEntries(es.map(e=>[e,'http://127.0.0.1:$SP/'+String(e).toLowerCase()])),bien:{},kc:{realm:{}}})}).then(k=>{window.__seed=k.loi?'cai: '+k.loi:'ok '+k.req.length+' '+Object.keys(k.goc).join(',')}).catch(e=>{window.__seed=String(e.message||e)});return 'ok'})()"
TREE="'S1|'+JSON.stringify({seed:window.__seed,sub:TX(Q('.page-head p')),coll:TX(Q('.ap-coll-h b'))+' '+TX(Q('.ap-coll-h .faint')),f:QA('.ap-f').map(TX),r:QA('.ap-r').map(r=>[TX(r.querySelector('.ap-m')),TX(r.querySelector('.ap-rn')),!!r.querySelector('.ap-w')].join(' ')),on:TX(Q('.ap-r.on .ap-rn')),res:RES(),env:F().JIG.env})"
{ echo "ngu 3000"; echo "js $HELP"; echo "js chuyen('api');'ok'"; echo "ngu 1500"
  echo "js $SEED"; echo "ngu 2000"; echo "js F().location.reload();'ok'"; echo "ngu 3000"
  echo "js $TREE"; echo "chup $C/api-1-mo.png"
  # 1. GET ở SIT: đi thẳng, không hộp
  echo "js GO('Health')"; echo "ngu 1500"
  echo "js 'S2|'+JSON.stringify({mo:!!MO(),res:RES(),dot:(Q('.ap-r.on .ap-st .dot')||{}).className||'',seg:QA('.ap-rseg button').map(TX),ms:QA('.ap-res-h .faint').map(TX)})"; echo "chup $C/api-2-get.png"
  echo "js Q('.ap-rseg [data-v=raw]').click();'S3|'+JSON.stringify(RES())"
  echo "js Q('.ap-rseg [data-v=headers]').click();'S4|'+JSON.stringify(RES())"
  echo "js Q('.ap-rseg [data-v=pretty]').click();'ok'"
  # 2. M-P7: PT chậm 3 giây; đang gửi thì đổi env bị khoá, câu 1.22
  echo "js Q('#env-chung [data-env=PT]').click();GO('Health')"; echo "ngu 600"
  echo "js 'S5|'+JSON.stringify({send:TX(Q('[data-send]')),dis:Q('[data-send]').disabled,skel:QA('.ap-res .skel').length,prog:!!Q('.ap-res .ap-prog'),spin:!!Q('.ap-r.on .ap-st .spin')})"; echo "chup $C/api-3-dang-gui.png"
  echo "js Q('#env-chung [data-env=UAT]').click();'S6|'+JSON.stringify({env:F().JIG.env,on:TX(Q('#env-chung [aria-selected=true]')),toa:TOA()})"
  echo "ngu 3500"; echo "js 'S7|'+JSON.stringify(RES())"
  # 3. UAT 401: M-P2 màu vàng, chữ HTTP; M-P6 không «token expired», gợi ý Run flow to here
  echo "js Q('#env-chung [data-env=UAT]').click();GO('Active sessions')"; echo "ngu 1500"
  echo "js 'S8|'+JSON.stringify(RES())"; echo "chup $C/api-4-401.png"
  # 4. AC-307: ghi ở SIT có hộp Confirmation code; mã sai không gửi; mã đúng gửi
  echo "js Q('#env-chung [data-env=SIT]').click();GO('Create session')"; echo "ngu 1000"
  echo "js 'S9|'+JSON.stringify({badge:TX(Q('.ap-resolved .badge')),t:TX(MO()&&MO().querySelector('.modal-head h2')),b:TX(MO()&&MO().querySelector('.modal-body p')),ph:MO()&&MO().querySelector('[data-code]').getAttribute('placeholder'),ty:MO()&&MO().querySelector('[data-code]').type,btn:MO()&&[...MO().querySelectorAll('.modal-foot .btn')].map(TX),dis:MO()&&[...MO().querySelectorAll('.modal-foot .btn')].pop().disabled,tid:!!(MO()&&MO().querySelector('[data-tid]'))})"; echo "chup $C/api-5-hop-ma.png"
  echo "js GA('[data-code]','sai-sai-1357');[...MO().querySelectorAll('.modal-foot .btn')].pop().click();'ok'"; echo "ngu 1500"
  echo "js 'S10|'+JSON.stringify({mo:!!MO(),toa:TOA(),res:RES()})"
  echo "js Q('[data-send]').click();'ok'"; echo "ngu 1000"
  echo "js GA('[data-code]','$MA');[...MO().querySelectorAll('.modal-foot .btn')].pop().click();'ok'"; echo "ngu 1500"
  echo "js 'S11|'+JSON.stringify({mo:!!MO(),res:RES(),dot:(Q('.ap-r.on .ap-st .dot')||{}).className||''})"; echo "chup $C/api-6-ghi-201.png"
  # 5. Cancel: không gửi
  echo "js GO('Remove member')"; echo "ngu 1000"
  echo "js const m=MO();const t=TX(m&&m.querySelector('.modal-head h2'));m.querySelector('.modal-foot .btn').click();'S12|'+t"; echo "ngu 600"
  echo "js 'S13|'+JSON.stringify({mo:!!MO(),res:RES()})"
  # 6. FR-171: PREPROD gõ tên env, không hỏi mã
  echo "js Q('#env-chung [data-env=PREPROD]').click();GO('Publish lesson')"; echo "ngu 1000"
  echo "js 'S14|'+JSON.stringify({badge:TX(Q('.ap-resolved .badge')),t:TX(MO().querySelector('.modal-head h2')),b:TX(MO().querySelector('.modal-body p')),lab:TX(MO().querySelector('.field label')),code:!!MO().querySelector('[data-code]'),dis:[...MO().querySelectorAll('.modal-foot .btn')].pop().disabled,kind:[...MO().querySelectorAll('.modal-foot .btn')].pop().className})"; echo "chup $C/api-7-hop-preprod.png"
  echo "js GA('[data-gate]','PREPRO');'S15|'+[...MO().querySelectorAll('.modal-foot .btn')].pop().disabled"
  echo "js GA('[data-gate]','PREPROD');const b=[...MO().querySelectorAll('.modal-foot .btn')].pop();const d=b.disabled;b.click();'S16|'+d"; echo "ngu 1500"
  echo "js 'S17|'+JSON.stringify(RES())"
  # 7. M-P4: Run folder chạy cả request ghi, một lần xác nhận; cầu đang nhớ mã (FR-88) thì ô mã để trống
  echo "js Q('#env-chung [data-env=SIT]').click();QA('.ap-run')[0].click();'ok'"; echo "ngu 1200"
  echo "js 'S18|'+JSON.stringify({t:TX(MO()&&MO().querySelector('.modal-head h2')),b:TX(MO()&&MO().querySelector('.modal-body')),dis:MO()&&[...MO().querySelectorAll('.modal-foot .btn')].pop().disabled})"; echo "chup $C/api-8-hop-luong.png"
  echo "js [...MO().querySelectorAll('.modal-foot .btn')].pop().click();'ok'"; echo "ngu 3000"
  echo "js 'S19|'+JSON.stringify({head:TX(Q('.ap-res-h')),badge:TX(Q('.ap-code-b')),steps:QA('.ap-step summary').map(TX),toa:TOA()})"; echo "chup $C/api-9-luong.png"
  echo "js 'S20|'+JSON.stringify({loi:(F().__loi||[]),shell:(window.__loi||[])})"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app WK_GIA_KHUNG=1 "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt" | cut -c1-600
J() { grep "^js = $1|" "$W/ra.txt" | head -1 | sed "s/^js = $1|//; s/ *\$//"; }
q() { "$PY" -c "import json,sys; d=json.loads(sys.argv[1] or 'null'); print(1 if eval(sys.argv[2], {'d': d}) else 0)" "$1" "$2" 2>/dev/null || echo 0; }
L() { "$PY" -c "import json,sys; print(sum(1 for l in open(sys.argv[1]) if eval(sys.argv[2], {'x': json.loads(l)})))" "$W/srv.log" "$1"; }
S1=$(J S1); kiem FR-214 'nạp collection, base URL qua /api/nhap, /api/cai; cây theo thư mục của prototype, method, W chỉ ở request ghi (cờ của cầu)' \
  "$(q "$S1" "d['seed'].startswith('ok 7') and d['f']==['bff-workshop','lesson-authoring','identity-workspace'] and d['r']==['GET Health false','GET Active sessions false','POST Create session true','GET Drafts of a lesson false','PUT Publish lesson true','GET Me false','DELETE Remove member true'] and d['coll']=='EduAI workshop 7'")" "$S1"
kiem FR-214 'mở màn: request đầu được chọn, Response rỗng «Send the request to see the response», dòng phụ của prototype' \
  "$(q "$S1" "d['on']=='Health' and d['res']['empty']=='Send the request to see the response' and d['sub']==\"Send requests from the EduAI workshop Postman collection with the env's own variables.\"")" "$S1"
S2=$(J S2); kiem FR-214 'GET ở SIT đi thẳng (không hộp): 200 OK xanh, ms, cỡ, JSON tô màu, Pretty · Raw · Headers, chấm ok trong cây' \
  "$(q "$S2" "not d['mo'] and d['res']['badge']=='200 OK' and 'ok' in d['res']['cls'].split() and d['res']['keys']>=5 and d['seg']==['Pretty','Raw','Headers'] and 'ok' in d['dot'].split() and any(x.endswith(' ms') for x in d['ms']) and any(x.endswith(' B') for x in d['ms'])")" "$S2"
kiem FR-214 'server giả nhận GET /sit/bff-workshop/health hai lần (gửi lẻ, Run folder), User-Agent Jig-api của cầu' "$([ "$(L "x['m']=='GET' and x['env']=='sit' and x['p']=='/bff-workshop/health' and x['dau'].get('User-Agent')=='Jig-api'")" = 2 ] && echo 1)" "$(grep health "$W/srv.log" | head -2)"
S3=$(J S3); kiem FR-214 'Raw: thân gốc của server' "$(q "$S3" "d['body'].startswith('{\"status\": \"ok\"') and d['keys']==0")" "$S3"
S4=$(J S4); kiem FR-214 'Headers: header thật của response' "$(q "$S4" "'rq-e2e' in d['body'] and 'application/json' in d['body']")" "$S4"
S5=$(J S5); kiem FR-214 'đang gửi: Sending…, nút khoá, 3 skeleton, thanh tiến độ, spinner trong cây' "$(q "$S5" "d['send']=='Sending…' and d['dis'] and d['skel']==3 and d['prog'] and d['spin']")" "$S5"
S6=$(J S6); kiem M-P7 'đang gửi thì đổi env bị khoá, câu 1.22 «A request is still being sent. The environment stays PT.»' \
  "$(q "$S6" "d['env']=='PT' and d['on']=='PT' and 'A request is still being sent. The environment stays PT.' in d['toa']")" "$S6"
S7=$(J S7); kiem FR-214 'gửi chậm xong: 200 OK ở PT' "$(q "$S7" "d['badge']=='200 OK'")" "$S7"
S8=$(J S8); kiem M-P2 '401 ở UAT: «401 Unauthorized» màu vàng (3 bậc)' "$(q "$S8" "d['badge']=='401 Unauthorized' and 'warn' in d['cls'].split()")" "$S8"
kiem M-P6 '401: không có «token expired / Run Sign in», gợi ý Run flow to here' "$(q "$S8" "'expired' not in d['err'] and 'UAT answered 401' in d['err'] and d['fix']=='Run flow to here'")" "$S8"
S9=$(J S9); kiem AC-307 'request ghi ở SIT: badge «Writes data · asks for your code», hộp Confirmation code của prototype, ô password «Your code», Send khoá khi chưa gõ' \
  "$(q "$S9" "d['badge']=='Writes data · asks for your code' and d['t']=='Confirmation code' and d['b']=='Create session writes data on SIT. Type your confirmation code.' and d['ph']=='Your code' and d['ty']=='password' and d['btn']==['Cancel','Send'] and d['dis'] and not d['tid']")" "$S9"
S10=$(J S10); kiem AC-307 'mã sai: cầu từ chối «Wrong confirmation code…», không gửi' "$(q "$S10" "not d['mo'] and any('Wrong confirmation code' in t for t in d['toa']+[d['res']['err']])")" "$S10"
S11=$(J S11); kiem AC-307 'mã đúng: gửi, 201 Created, chấm ok' "$(q "$S11" "not d['mo'] and d['res']['badge']=='201 Created' and 'ok' in d['dot'].split()")" "$S11"
S12=$(J S12); S13=$(J S13); kiem AC-307 'Cancel ở hộp ghi (DELETE ở SIT): không gửi' "$([ "$S12" = 'Confirmation code' ] && [ "$(q "$S13" "not d['mo']")" = 1 ] && [ "$(L "x['m']=='DELETE'")" = 0 ] && echo 1)" "$S12 $S13"
S14=$(J S14); kiem FR-171 'PREPROD: hộp «Send a write request to PREPROD?», gõ tên env, không ô mã, nút danger khoá tới khi gõ đúng' \
  "$(q "$S14" "d['badge']=='Writes data · asks you to type PREPROD' and d['t']=='Send a write request to PREPROD?' and d['b']=='Publish lesson changes data on PREPROD. Type the env name to send.' and d['lab']=='Type PREPROD to confirm' and not d['code'] and d['dis'] and 'danger' in d['kind'].split()")" "$S14"
kiem FR-171 'gõ PREPRO: còn khoá; gõ PREPROD: mở' "$([ "$(J S15)" = true ] && [ "$(J S16)" = false ] && echo 1)" "$(J S15) $(J S16)"
S17=$(J S17); kiem FR-171 'PREPROD gửi: 200 OK, server nhận PUT /preprod/…/publish một lần' "$([ "$(q "$S17" "d['badge']=='200 OK'")" = 1 ] && [ "$(L "x['m']=='PUT' and x['env']=='preprod' and x['p'].endswith('/publish')")" = 1 ] && echo 1)" "$S17"
S18=$(J S18); kiem M-P4 'Run folder có request ghi: một hộp Confirmation code cho cả luồng; cầu đang nhớ mã thì Send mở với ô trống (FR-88)' \
  "$(q "$S18" "d['t']=='Confirmation code' and 'Flow: bff-workshop (1 write request)' in d['b'] and 'Code remembered until' in d['b'] and d['dis'] is False")" "$S18"
S19=$(J S19); kiem M-P4 'luồng chạy cả ghi: card Flow passed, 3 bước, toast «bff-workshop: all 3 passed»' \
  "$(q "$S19" "d['head'].startswith('Flow: bff-workshop on SIT') and d['badge']=='passed' and len(d['steps'])==3 and 'bff-workshop: all 3 passed' in d['toa']")" "$S19"
NP=$(L "x['m']=='POST' and x['env']=='sit' and x['p']=='/bff-workshop/v1/sessions'")
kiem AC-307 'server nhận đúng 2 POST ghi ở SIT (gửi lẻ với mã đúng, Run folder); mã sai và Cancel không tới' "$([ "$NP" = 2 ] && echo 1)" "POST=$NP"
kiem FR-214 'thân request ghi đã thay {{$timestamp}} (biến động), giữ lessonId' "$([ "$(L "x['m']=='POST' and '{{' not in x['than'] and '\"lessonId\": \"ls_204\"' in x['than'] and __import__('re').search(r'Smoke test \\d{10}', x['than']) is not None")" = 2 ] && echo 1)" "$(grep POST "$W/srv.log" | head -1 | cut -c1-300)"
S20=$(J S20); kiem FR-214 'không có lỗi JS ở trang API và shell' "$(q "$S20" "d['loi']==[] and d['shell']==[]")" "$S20"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

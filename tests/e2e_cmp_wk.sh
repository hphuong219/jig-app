#!/bin/bash
# e2e_cmp_wk.sh — FR-141 đến FR-146 (AC-212 đến AC-221): Compare with code cho Project khác ClassForMe, đầu–cuối trên WebKit thật, màn Midnight.
#   TRÊN MAC: CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_cmp_wk.sh
# Project giả kiểu edu-ai (tests/gia_cmp.py): HOME, thư mục gốc, repo, GitLab, Jenkins đều giả trong $T; Keychain giả; AWS_CONFIG_FILE, CAU_AWS_SSO_CACHE
# trỏ thư mục rỗng trong $T (không đọc ~/.aws của Mac); không gọi AWS, Argo.
# Viết lại theo Midnight, giữ ý kiểm của 1.22:
#   Lượt A (Setup Midnight › Workspaces): Project chưa quét mã → Rescan (1.22 Scan code again) → khuôn lưu, Compare bật; Find từ link GitLab → mỗi repo
#           một mức Code check. Phần Setup là màn của agent Setup: khẳng định giữ nguyên, hỏng ở đây là việc của màn đó (chỗ đặt mức Code check: D-74).
#   Lượt B (Secrets Midnight): ma trận chưa có kết quả → Fill secrets (D-56) → ngăn kéo › tab Compare with code (D-46): Compare SIT với main → nhãn partial,
#           empty repo, ⚠ bắt buộc không chặn; Compare PREPROD → ghi chú không có lớp manifest; Fill PREPROD → nhãn partial, code needs (warning), ghi chú;
#           Config matrix → repo trống không phải ô lỗi, web có partial. Ảnh cho bảng prototype ‖ app.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-cmp; C=${CHUP:-$W}; G=$T/goc-cmp; mkdir -p "$W" "$C"
PY=/opt/homebrew/bin/python3
hong=0; kiem() { if [ "$3" = 1 ]; then echo "ok   $1 $2"; else echo "HONG $1 $2 ${4:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
"$PY" "$D/tests/gia_cmp.py" "$G" > /dev/null || { echo "HONG không dựng được dữ liệu giả"; exit 3; }
mkdir -p "$W/aws/sso/cache"; : > "$W/aws/config"
CONG_=$(echo "$E2E_URL" | sed -E 's#.*:([0-9]+)/?$#\1#')
pid=$(/usr/sbin/lsof -ti "tcp:$CONG_" -sTCP:LISTEN 2>/dev/null | head -1); [ -n "$pid" ] && kill "$pid" 2>/dev/null
for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "$E2E_URL" || break; sleep 0.25; done
(env E2E_TOOL_HOME="$G" CAU_JENKINS_PY="$G/jk_gia.py" CAU_AWS_PY="$W/khong-co" CAU_AWS_BOTO_PY="$W/khong-co" AWS_CONFIG_FILE="$W/aws/config" CAU_AWS_SSO_CACHE="$W/aws/sso/cache" CAU_NGUON="$T/nguon" JIG_SECURITY_BIN="$D/tests/fake_security.py" JIG_KEYCHAIN="$T/jig.keychain" /bin/bash "$KHOI" > /dev/null 2>&1 &)
for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "$E2E_URL" && break; sleep 0.25; done
curl -s -o /dev/null --max-time 1 "$E2E_URL" || { echo "HONG cầu thử không dựng lại được"; exit 4; }
echo "window.__loi=[];addEventListener('error',e=>__loi.push(e.message));addEventListener('unhandledrejection',e=>__loi.push(String(e.reason)));window.__toast=[];new MutationObserver(r=>r.forEach(m=>m.addedNodes.forEach(n=>{if(n.classList&&n.classList.contains('toast'))setTimeout(()=>__toast.push(n.textContent),0)}))).observe(document,{childList:true,subtree:true});" > "$W/bat.js"
J() { grep '^js = ' "$W/ra-$1.txt" | sed -n "${2}p" | sed -e 's/^js = //' -e 's/ *$//'; }
# Đo kiểu dáng đã render (nền, chữ, cỡ, đệm trái, bo góc) cho bảng prototype ‖ app
DO="var m=e=>{if(!e)return'-';const s=getComputedStyle(e);return[s.backgroundColor,s.color,s.fontSize,s.fontFamily.split(',')[0],s.paddingLeft,s.borderTopLeftRadius].join(' ')};"
hai() { echo "chup $C/$1.png"; }
Q="document.querySelector.bind(document)"

# ── Lượt A: Setup Midnight › Workspaces
PR="$Q('[data-proj=\"eduai-thu\"]')"
{ echo "ngu 4000"; echo "js $Q('.st-nav [data-tab=workspaces]').click();'ok'"; echo "ngu 1200"; echo "js $Q('[data-ws-edit=\"\"]').click();'ok'"; echo "ngu 800"
  echo "js [!!$PR,($PR||{textContent:''}).textContent.replace(/\\s+/g,' ').trim()].join('|')"
  echo "js $PR.querySelector('[data-proj-rescan]').click();'ok'"; echo "ngu 7000"
  echo "js [(window.__toast||[]).join(' / '),($PR||{textContent:''}).textContent.replace(/\\s+/g,' ').trim()].join('|')"
  hai cmp-setup-quet
  echo "js [...document.querySelectorAll('.modal-foot .btn')].find(b=>b.textContent==='Cancel').click();'ok'"; echo "ngu 600"; echo "js $Q('[data-ws-add]').click();'ok'"; echo "ngu 800"
  echo "js (()=>{$Q('#st-gl').value='https://gitlab.invalid/aehtechx/edu/eduai';$Q('[data-proj-find]').click();return 'ok'})()"; echo "ngu 8000"
  echo "js [[...document.querySelectorAll('.st-found-repos .row')].map(r=>r.textContent.replace(/\\s+/g,' ').trim()).join(','),($Q('[data-proj-res]')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim().slice(0,600)].join('|')"
  hai cmp-setup-find
  echo "js (window.__loi||[]).join(' / ')"; echo "het"; } > "$W/kb-a.txt"
"$W/wk" "${E2E_URL%/}/cai-dat" "$D" "$W/bat.js" < "$W/kb-a.txt" > "$W/ra-a.txt" 2>&1
sed 's/^/  a  /' "$W/ra-a.txt" | grep -v '^  a  keyboardUI'
A1=$(J a 3); A2=$(J a 5); A3=$(J a 9); AL=$(J a 10)  # js 2, 6, 7: mở form All projects, đóng, mở form New workspace (M-ST15)
kiem AC-213 "Setup: Project chưa quét mã nói Compare with code off, có nút Rescan" "$(echo "$A1" | grep -q '^true|.*Compare with code off' && echo 1)" "$A1"
kiem AC-213 "Rescan: báo Compare with code bật, hàng Project ghi on" "$(echo "$A2" | grep -q 'EduAI thu: Compare with code is on.*|.*Compare with code on' && echo 1)" "$A2"
kiem AC-212 "Find: mỗi repo một mức Code check (can compare, partial, empty repo, not supported) — màn Setup" "$(echo "$A3" | grep -q 'ai-store.*can compare' && echo "$A3" | grep -q 'workshop-web.*partial' && echo "$A3" | grep -q 'eaw-payment.*empty repo' && echo "$A3" | grep -q 'py-svc.*not supported' && echo 1)" "$A3"
kiem AC-212 "Find: dòng tóm tắt Code check — màn Setup" "$(echo "$A3" | grep -q 'Code check: 1 can compare, 1 partial, 1 empty repo, 1 not compared' && echo 1)" "$A3"
kiem "AC-221" "Setup không có lỗi JS" "$([ -z "$AL" ] && echo 1)" "$AL"
P=$("$PY" -c "import json,sys; p=json.load(open('$G/du-an.json'))['ds'][0]; print(p['doi_chieu'], sorted((r,x['muc']) for r,x in (p.get('khuon') or {}).get('repos',{}).items()))")
kiem AC-213 "du-an.json: khuôn của Project ghi đủ 4 repo, doi_chieu True" "$(echo "$P" | grep -q "^True \[('ai-store', 'co_the'), ('eaw-payment', 'chua_danh_gia'), ('py-svc', 'chua_ho_tro'), ('workshop-web', 'mot_phan')\]" && echo 1)" "$P"

# ── Lượt B: Secrets Midnight
DC="[[...document.querySelectorAll('.drawer .sm-cc-row[data-repo]')].map(r=>r.dataset.repo+(r.querySelector('.sm-rtag')?' '+r.querySelector('.sm-rtag').textContent:'')+'='+(r.children[2]?r.children[2].textContent.trim():'')+'/'+(r.children[3]?r.children[3].textContent.trim():'')).join(','),!$Q('.drawer [data-cnote]'),($Q('.drawer [data-cnote]')||{textContent:''}).textContent,($Q('.drawer [data-cstat]')||{textContent:''}).textContent.trim()].join('|')"
ENV() { echo "js (()=>{[...document.querySelectorAll('.drawer .seg button')].find(b=>b.dataset.env==='$1').click();return 'ok'})()"; echo "ngu 1200"; }
SO() { ENV "$1"; echo "js (()=>{const r=$Q('.drawer [data-cref]');r.value='main';r.onchange({target:r});return 'ok'})()"; echo "ngu 1200"; echo "js $Q('.drawer [data-cgo]').click();'ok'"; echo "ngu 9000"; }
{ echo "ngu 4000"
  echo "js $Q('.tabs [data-id=matrix]').click();'ok'"; echo "ngu 1500"
  echo "js [($Q('.sm-mx-none')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim(),$Q('[data-run]').textContent.trim()].join('|')"
  echo "js $Q('[data-fill0]').click();'ok'"; echo "ngu 1800"
  echo "js (()=>{[...document.querySelectorAll('.drawer .tabs button')].find(b=>b.dataset.id==='code').click();return 'ok'})()"; echo "ngu 1200"
  SO SIT; echo "js $DC"
  echo "js (()=>{$Q('.drawer [data-repo=\"ai-store\"] [data-cview]').click();return 'ok'})()"; echo "ngu 500"
  echo "js [...document.querySelectorAll('.drawer [data-cdet=\"ai-store\"] .sm-cc-g h4')].map(h=>h.textContent+'~'+h.parentNode.className).join(',')"
  hai cmp-compare-sit
  SO PREPROD; echo "js $DC"; hai cmp-compare-preprod
  echo "js (()=>{[...document.querySelectorAll('.drawer .tabs button')].find(b=>b.dataset.id==='fill').click();return 'ok'})()"; echo "ngu 1500"
  echo "js (()=>{const l=$Q('.drawer [data-floc]');l.value='het';l.onchange();return 'ok'})()"; echo "ngu 600"
  echo "js [$Q('.drawer .seg [aria-selected=true]').dataset.env,[...document.querySelectorAll('.drawer [data-svc]')].map(c=>c.getAttribute('aria-label')+':'+[...c.querySelectorAll('.sm-rtag')].map(s=>s.textContent).join('+')).join(','),[...document.querySelectorAll('.drawer [data-f]')].map(r=>r.dataset.f+'='+[...r.querySelectorAll('[data-ftags] .badge')].map(s=>s.textContent+'~'+s.className).join('+')).join(','),($Q('.drawer [data-fnote]')||{textContent:''}).textContent].join('|')"
  hai cmp-fill-preprod
  echo "js $Q('.drawer [data-close]').click();$Q('.tabs [data-id=files]').click();'ok'"; echo "ngu 900"
  echo "js $Q('.tabs [data-id=matrix]').click();'ok'"; echo "ngu 2500"; hai cmp-overview
  echo "js [...document.querySelectorAll('[data-rows] .sm-mx-row')].map(r=>r.querySelector('.sm-mx-svc').textContent+'='+[...r.querySelectorAll('.sm-mx-c')].map(b=>b.dataset.e+':'+b.dataset.tip+'~'+b.className.replace('sm-mx-c','').trim()).join('/')).join(',')"
  echo "js $DO var mt=[...document.querySelectorAll('[data-rows] .sm-mx-row')],o=n=>(mt.find(r=>r.querySelector('.sm-mx-svc').textContent===n)||{querySelector:()=>null}).querySelector('.sm-mx-c');['mt_tron='+m(o('eaw-payment')),'mt_vua='+m(o('ai-store'))].join('|')"
  echo "js (window.__loi||[]).join(' / ')"; echo "het"; } > "$W/kb-b.txt"
"$W/wk" "${E2E_URL%/}/secret" "$D" "$W/bat.js" < "$W/kb-b.txt" > "$W/ra-b.txt" 2>&1
sed 's/^/  b  /' "$W/ra-b.txt" | grep -v '^  b  keyboardUI'
B0=$(J b 2); B2=$(J b 8); B3=$(J b 10); B4=$(J b 14); B5=$(J b 17); B7=$(J b 20); BM=$(J b 21); BL=$(J b 22)
kiem AC-214 "Secrets: Project đã quét mà chưa so: ma trận nói chưa có Compare with code (không nói tắt), có nút Compare with code và Fill secrets" "$(echo "$B0" | grep -q '^No Compare with code yet.*Fill secrets|Compare with code$' && echo 1)" "$B0"
kiem AC-216 "Compare SIT với main: ai-store không có Must fix (—) mà có Review; web nhãn partial; repo trống, repo Python có nhãn, không phải lỗi, xếp cuối" "$(echo "$B2" | grep -Eq '^ai-store=—/[1-9][0-9]*,workshop-web partial=.*,eaw-payment empty repo=The repo has no code yet\. Nothing to compare\./,py-svc not compared=Jig cannot read env variables in this code yet\./\|true\|\|$' && echo 1)" "$B2"
kiem AC-215 "Compare SIT: nhóm ⚠ Required by code, missing (does not block) màu vàng; không có nhóm Required but missing" "$(echo "$B3" | grep -q 'Required by code, missing (warning, does not block) · 2~sm-cc-g warn' && ! echo "$B3" | grep -q 'Required but missing' && echo 1)" "$B3"
kiem AC-217 "Compare PREPROD: ghi chú không có lớp manifest hiện trên màn" "$(echo "$B4" | grep -q '|false|PREPROD has no manifest layer for this project: Jig compares with the code and .env.example only.|$' && echo 1)" "$B4"
kiem AC-216 "Fill PREPROD: thẻ workshop-web có chip partial, ai-store không" "$(echo "$B5" | grep -q '^PREPROD|ai-store:,workshop-web:partial|' && echo 1)" "$B5"
kiem AC-215 "Fill PREPROD: AI_API_KEY, MUST_HAVE có chip vàng code needs (warning), không chip đỏ" "$(echo "$B5" | grep -q 'AI_API_KEY=[^,]*code needs (warning)~badge warn' && echo "$B5" | grep -q 'MUST_HAVE=[^,]*code needs (warning)~badge warn' && ! echo "$B5" | grep -Eq '(AI_API_KEY|MUST_HAVE)=[^,]*~badge err' && echo 1)" "$B5"
kiem AC-217 "Fill PREPROD: ghi chú không có lớp manifest" "$(echo "$B5" | grep -q 'PREPROD has no manifest layer' && echo 1)" "$B5"
kiem AC-216 "Config matrix sau Compare: repo trống là ô «empty repo» (không lỗi), service web có «partial», ai-store review không phải lỗi" "$(echo "$B7" | grep -q 'eaw-payment=SIT:empty repo~/' && echo "$B7" | grep -q 'workshop-web=SIT:[^/]* · partial~' && echo "$B7" | grep -q 'ai-store=SIT:review~warn' && ! echo "$B7" | grep -Eq 'eaw-payment=[^,]*~err' && echo 1)" "$B7"
kiem "AC-221" "trang Secrets không có lỗi JS" "$([ -z "$BL" ] && echo 1)" "$BL"
K=$("$PY" -c "
import json,glob
f=glob.glob('$T/**/doi-chieu/eduai-thu/sit.main.json',recursive=True)
k=json.load(open(f[0])) if f else {}
s=json.dumps(k); print(len(f), any(x in s for x in ('gia-khong-duoc-lo','gia-gt','https://gia.local')))" 2>&1)
kiem AC-214 "tệp kết quả Compare có trong thư mục thử, không chứa value giả nào" "$(echo "$K" | grep -q '^[1-9][0-9]* False$' && echo 1)" "$K"
echo "  do-app-b: $BM"
# ── Lượt C: prototype persona (docs/prds/prototype-persona-2026-11-20) đo cùng cách, trên chip của chính trang prototype (chỉ in số đo cho bảng so)
PC=${PCONG:-$((CONG_ + 7))}; (cd "$D/docs/prds/prototype-persona-2026-11-20" && exec "$PY" -m http.server "$PC" --bind 127.0.0.1 > /dev/null 2>&1) & HP=$!
for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$PC/index.html" && break; sleep 0.25; done
{ echo "ngu 2500"
  echo "js $DO ['chip','chip ok','chip high','chip bad'].map(c=>{const e=document.createElement('span');e.className=c;e.textContent='x';document.body.append(e);return c+'='+m(e)}).join('|')"; echo "het"; } > "$W/kb-c.txt"
"$W/wk" "http://127.0.0.1:$PC/index.html" "$D" "$W/bat.js" < "$W/kb-c.txt" > "$W/ra-c.txt" 2>&1; kill "$HP" 2>/dev/null
echo "  do-proto: $(J c 1)"
[ "$hong" = 0 ] && echo XANH || echo "HONG $hong"
exit $hong

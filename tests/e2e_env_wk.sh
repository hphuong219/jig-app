#!/bin/bash
# FR-101, FR-169 (thanh env) trên Midnight: Secrets và API trên WebKit thật, qua shell và cầu thử.
#   cd ~/jig-midnight-e2e/<tên>/cfm-devops-console && env CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_env_wk.sh
# Viết lại theo Midnight (bản 1.22 nhắm #ap-env, #sm-khung #env-chung j-env, bốn ô env của Secrets: đã thay bằng JIG.envTabs, FR-169), giữ ý kiểm:
#   một thanh env mỗi màn; env chung đi theo giữa các màn; viền đỏ cả cửa sổ ở PROD (M-K6: 3 px); viền theo env của màn đang mở (M-W5);
#   màn không có env đang chọn thì giữ env cũ, nói rõ, không đỏ; Jenkins dùng thanh env chung, không đỏ khi env của nó không phải PROD.
# Đổi so với 1.22 có nguồn quyết định:
#   - Secrets không còn thanh env chung: ngăn kéo Fill secrets có thanh env RIÊNG, không đổi env chung của app (PRD §9 M-SM9).
#     Nên «đổi env ở Secrets thì API theo» thành «đổi env ở API thì Jenkins theo; đổi env ở Fill của Secrets thì API KHÔNG theo».
#   - ClassForMe có sẵn không có PROD (D-29): lượt B dựng lại cầu thử với Project «pay» (SIT, UAT, PROD) trong thư mục thử để kiểm viền PROD.
#   - Màn không có env chung đang chọn: «No PROD here. Showing UAT.» là toast info của màn API (D-61), không còn dòng j-env-bao.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-env; C=${CHUP:-$W}; G=$T/goc-env; mkdir -p "$W" "$C" "$G"
PY=/opt/homebrew/bin/python3
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   $3 $1"; else echo "HONG $3 $1 ${4:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-101 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
echo "window.__loi=[];addEventListener('error',e=>__loi.push(e.message));addEventListener('unhandledrejection',e=>__loi.push(String(e.reason)));" > "$W/gia.js"
# Hàm đọc khung (cùng origin) đặt ở khung chính; mỗi dòng js trả "<nhãn>|<JSON>"
HELP="window.FW=m=>document.querySelector('#'+m+' iframe').contentWindow;window.FD=m=>FW(m).document;window.TX=n=>n?n.textContent.replace(/\\s+/g,' ').trim():'';window.BAR=b=>b?{n:1,cls:b.className,role:b.getAttribute('role'),aria:b.getAttribute('aria-label'),envs:[...b.querySelectorAll('button[data-env]')].map(TX).join(','),on:TX(b.querySelector('[aria-selected=true]'))}:null;window.DO=()=>document.body.classList.contains('prod');window.VIEN=()=>getComputedStyle(document.body,'::after').borderTopWidth;window.AP=()=>({bars:FD('ap-khung').querySelectorAll('#env-chung').length,bar:BAR(FD('ap-khung').querySelector('#env-chung')),env:FW('ap-khung').JIG.env,prod:DO(),chung:envNho(),toa:[...FD('ap-khung').querySelectorAll('.toast')].map(TX)});window.THANH=()=>BAR(FD('sm-khung').querySelector('.drawer .seg'));window.FILL=()=>{const d=FD('sm-khung');d.querySelector('.tabs [data-id=matrix]').click();setTimeout(()=>d.querySelector('[data-fill0]').click(),600)};'ok'"
dung_lai() {  # lượt B: cầu thử dựng lại với thư mục gốc giả $G (Project pay có PROD), như tests/e2e_eduai_wk.sh
  local pid; pid=$(/usr/sbin/lsof -ti "tcp:$CONG" -sTCP:LISTEN 2>/dev/null | head -1)
  [ -n "$pid" ] && kill "$pid" 2>/dev/null
  for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "$E2E_URL" || break; sleep 0.25; done
  (env E2E_TOOL_HOME="$G" /bin/bash "$KHOI" > /dev/null 2>&1 &)
  for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "$E2E_URL" && return 0; sleep 0.25; done
  return 1
}
CONG=$(echo "$E2E_URL" | sed -E 's#.*:([0-9]+)/?$#\1#')

# ── Lượt A: ClassForMe có sẵn (SIT, PT, UAT, PREPROD), như máy người dùng ──
{ echo "ngu 3000"; echo "js $HELP"; echo "js localStorage.removeItem('jig-env');sessionStorage.removeItem('jig-env-prod');chuyen('api');'ok'"; echo "ngu 1500"
  echo "js 'A1|'+JSON.stringify(AP())"; echo "chup $C/env-a1-api.png"
  echo "js FD('ap-khung').querySelector('#env-chung [data-env=UAT]').click();'ok'"; echo "ngu 500"; echo "js 'A2|'+JSON.stringify(AP())"
  echo "js chuyen('jenkins');'ok'"; echo "ngu 1200"; echo "js 'A3|'+JSON.stringify({bar:BAR(FD('jk-khung').querySelector('#env-chung')),prod:DO()})"
  echo "js chuyen('secret');'ok'"; echo "ngu 1500"; echo "js 'A4|'+JSON.stringify({bars:FD('sm-khung').querySelectorAll('#env-chung').length,fill:THANH(),prod:DO()})"
  echo "js FILL();'ok'"; echo "ngu 1800"
  echo "js FD('sm-khung').querySelector('.drawer .seg [data-env=PREPROD]').click();'ok'"; echo "ngu 500"
  echo "js 'A5|'+JSON.stringify({fill:THANH(),chung:envNho(),prod:DO()})"; echo "chup $C/env-a2-secret-fill.png"; echo "js FD('sm-khung').querySelector('.drawer [data-close]').click();'ok'"; echo "ngu 400"
  echo "js chuyen('api');'ok'"; echo "ngu 800"; echo "js 'A6|'+JSON.stringify(AP())"
  # env chung PROD (All projects, chưa có workspace: env chung ở localStorage jig-env, như khi chọn PROD ở Project khác) mà Project không có PROD:
  # API giữ UAT, nói rõ, không đỏ
  echo "js localStorage.setItem('jig-env','PROD');chuyen('jenkins');'ok'"; echo "ngu 600"
  echo "js chuyen('api');'ok'"; echo "ngu 500"; echo "js 'A7|'+JSON.stringify(AP())"; echo "chup $C/env-a3-api-khong-prod.png"
  echo "js chuyen('jenkins');'A8|'+DO()+'|'+!!FD('jk-khung').querySelector('#env-chung')+'|'+TX(FD('jk-khung').querySelector('#env-chung [aria-selected=true]'))"
  echo "js sessionStorage.removeItem('jig-env-prod');localStorage.removeItem('jig-env');'A9|'+JSON.stringify([...(window.__loi||[]),...(FW('ap-khung').__loi||[])])"
  echo "het"; } > "$W/kb-a.txt"
env WK_FKA=app WK_GIA_KHUNG=1 "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb-a.txt" > "$W/ra-a.txt" 2>&1
sed 's/^/  a  /' "$W/ra-a.txt" | grep -v '^  a  chup' | cut -c1-500

# ── Lượt B: Project pay (SIT, UAT, PROD) là Project đang dùng ──
cat > "$G/du-an.json" <<'J'
{"dang": "pay", "ds": [{"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT", "UAT", "PROD"], "gitlab_nhom": "g/pay", "repos": {"svc": {"nhom": "nhom-pay", "jenkins": "pay/{env}/svc", "gitlab": "g/pay/svc"}}}], "ghi_de": {}}
J
dung_lai || { echo "HONG FR-101 cầu thử không dựng lại được"; exit 4; }
{ echo "ngu 3000"; echo "js $HELP"; echo "js localStorage.removeItem('jig-env');sessionStorage.removeItem('jig-env-prod');chuyen('api');'ok'"; echo "ngu 1500"
  echo "js 'B1|'+JSON.stringify(AP())"
  echo "js FD('ap-khung').querySelector('#env-chung [data-env=PROD]').click();'ok'"; echo "ngu 500"
  echo "js 'B2|'+JSON.stringify({...AP(),vien:VIEN()})"; echo "chup $C/env-b1-api-prod.png"
  # mở lại app (cửa sổ mới: sessionStorage rỗng, localStorage còn như app thật): không tự vào PROD (M-K6); rồi chọn PROD lại cho các bước sau
  echo "js sessionStorage.clear();location.reload();'ok'"; echo "ngu 3500"; echo "js $HELP"; echo "js chuyen('api');'ok'"; echo "ngu 1500"; echo "js 'B2B|'+JSON.stringify(AP())"
  echo "js FD('ap-khung').querySelector('#env-chung [data-env=PROD]').click();'ok'"; echo "ngu 500"
  echo "js chuyen('secret');'ok'"; echo "ngu 1500"; echo "js FILL();'ok'"; echo "ngu 1800"
  echo "js FD('sm-khung').querySelector('.drawer .seg [data-env=SIT]').click();'ok'"; echo "ngu 500"; echo "js 'B3|'+JSON.stringify({fill:THANH(),prod:DO(),chung:envNho()})"
  echo "js FD('sm-khung').querySelector('.drawer .seg [data-env=PROD]').click();'ok'"; echo "ngu 500"; echo "js 'B4|'+JSON.stringify({fill:THANH(),prod:DO()})"; echo "chup $C/env-b2-secret-fill-prod.png"
  echo "js FD('sm-khung').querySelector('.drawer [data-close]').click();FD('sm-khung').querySelector('.tabs [data-id=list]').click();'ok'"; echo "ngu 600"; echo "js 'B5|'+DO()"
  echo "js chuyen('api');'ok'"; echo "ngu 600"; echo "js 'B6|'+JSON.stringify(AP())"
  echo "js FD('ap-khung').querySelector('#env-chung [data-env=SIT]').click();'ok'"; echo "ngu 500"; echo "js 'B7|'+JSON.stringify(AP())"
  echo "js sessionStorage.removeItem('jig-env-prod');localStorage.removeItem('jig-env');'B8|'+JSON.stringify([...(window.__loi||[]),...(FW('ap-khung').__loi||[]),...(FW('sm-khung').__loi||[])])"
  echo "het"; } > "$W/kb-b.txt"
env WK_FKA=app WK_GIA_KHUNG=1 "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb-b.txt" > "$W/ra-b.txt" 2>&1
sed 's/^/  b  /' "$W/ra-b.txt" | grep -v '^  b  chup' | cut -c1-500

J() { grep -h "^js = $1|" "$W/ra-a.txt" "$W/ra-b.txt" | head -1 | sed "s/^js = $1|//; s/ *\$//"; }
q() { "$PY" -c "import json,sys; d=json.loads(sys.argv[1] or 'null'); print(1 if eval(sys.argv[2], {'d': d}) else 0)" "$1" "$2" 2>/dev/null || echo 0; }
BAR_OK="d['bars']==1 and d['bar']['cls']=='seg' and d['bar']['role']=='tablist' and d['bar']['aria']=='Environment'"
A1=$(J A1); kiem 'API mở: một thanh env .seg (aria Environment) với env của Project, SIT, không đỏ' "$(q "$A1" "$BAR_OK and d['bar']['envs']=='SIT,PT,UAT,PREPROD' and d['bar']['on']=='SIT' and not d['prod']")" FR-169 "$A1"
A2=$(J A2); kiem 'đổi UAT ở thanh của API: env của màn và env chung theo, không đỏ' "$(q "$A2" "d['bar']['on']=='UAT' and d['env']=='UAT' and str(d['chung']).upper()=='UAT' and not d['prod']")" FR-101 "$A2"
A3=$(J A3); kiem 'mở Jenkins sau đó: thanh env chung theo UAT' "$(q "$A3" "d['bar']['on']=='UAT' and not d['prod']")" FR-101 "$A3"
A4=$(J A4); kiem 'Secrets không có thanh env chung (M-SM9), tab đầu không có thanh env' "$(q "$A4" "d['bars']==0 and d['fill'] is None and not d['prod']")" M-SM9 "$A4"
A5=$(J A5); kiem 'ngăn kéo Fill của Secrets: thanh env riêng (env của Project), đổi PREPROD không đổi env chung' "$(q "$A5" "d['fill']['envs']=='SIT,PT,UAT,PREPROD' and d['fill']['on']=='PREPROD' and str(d['chung']).upper()=='UAT' and not d['prod']")" M-SM9 "$A5"
A6=$(J A6); kiem 'mở lại API: vẫn UAT (Fill không đổi env chung)' "$(q "$A6" "d['bar']['on']=='UAT' and d['env']=='UAT' and not d['prod']")" FR-101 "$A6"
A7=$(J A7); kiem 'env chung PROD mà API không có PROD: giữ UAT, nói rõ «No PROD here. Showing UAT.», không viền đỏ' "$(q "$A7" "d['bar']['on']=='UAT' and d['env']=='UAT' and 'No PROD here. Showing UAT.' in d['toa'] and not d['prod']")" FR-101 "$A7"
kiem 'Jenkins dùng thanh env chung (FR-159), env chung PROD mà Project không có PROD: không viền đỏ' "$([ "$(J A8)" = 'false|true|UAT' ] && echo 1)" FR-101 "$(J A8)"
B1=$(J B1); kiem 'Project có PROD: API có tab PROD, mở lại không tự vào PROD (M-K6)' "$(q "$B1" "$BAR_OK and d['bar']['envs']=='SIT,UAT,PROD' and d['bar']['on']=='SIT' and not d['prod']")" FR-101 "$B1"
B2=$(J B2); kiem 'PROD ở API: viền đỏ cả cửa sổ 3 px (M-K6)' "$(q "$B2" "d['bar']['on']=='PROD' and d['prod'] and d['vien']=='3px'")" FR-101 "$B2"
B2B=$(J B2B); kiem 'mở lại app sau khi chọn PROD: không tự vào PROD, không viền đỏ (M-K6)' "$(q "$B2B" "d['bar']['on']!='PROD' and d['env']!='PROD' and not d['prod']")" FR-101 "$B2B"
B3=$(J B3); kiem 'Secrets › Fill ở SIT khi env chung PROD: không đỏ (viền theo env của ngăn kéo, M-SM9)' "$(q "$B3" "d['fill']['envs']=='SIT,UAT,PROD' and d['fill']['on']=='SIT' and not d['prod'] and str(d['chung']).upper()=='PROD'")" M-SM9 "$B3"
B4=$(J B4); kiem 'Secrets › Fill ở PROD: viền đỏ' "$(q "$B4" "d['fill']['on']=='PROD' and d['prod']")" M-SM9 "$B4"
kiem 'Secrets › tab không có env: không viền đỏ (M-W5: viền theo env của màn, tab đang mở)' "$([ "$(J B5)" = false ] && echo 1)" M-W5 "$(J B5)"
B6=$(J B6); kiem 'mở lại API (env PROD): viền đỏ theo màn đang mở' "$(q "$B6" "d['bar']['on']=='PROD' and d['prod']")" M-W5 "$B6"
B7=$(J B7); kiem 'API về SIT: hết viền đỏ' "$(q "$B7" "d['bar']['on']=='SIT' and not d['prod']")" FR-101 "$B7"
kiem 'không có lỗi JS ở shell, API, Secrets' "$([ "$(J A9)" = '[]' ] && [ "$(J B8)" = '[]' ] && echo 1)" FR-101 "$(J A9) $(J B8)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

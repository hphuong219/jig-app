#!/bin/bash
# e2e_secret_midnight_wk.sh — luồng chính của màn Secrets Midnight trên WebKit thật, đi qua cầu thử thật (FR-200 đến FR-204, AC-293 đến AC-297, D-23, D-46, D-48):
#   CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_secret_midnight_wk.sh
# Dữ liệu: Project edu-ai giả (tests/gia_eduai.py, tệp SIT đã fetch); AWS giả (tests/e2e_secret_midnight_gia.py): profile SSO edu-nonprod còn 5 giờ,
# boto giả có thêm một key chưa về tệp (billing-svc NEW_KEY) và một secret chưa fetch (new-svc). Cầu dựng lại với AWS_CONFIG_FILE, CAU_AWS_SSO_CACHE,
# CAU_AWS_BOTO_PY trỏ vào thư mục thử: không đọc ~/.aws của Mac, không gọi AWS. Value đều là chữ giả.
# Kiểm: thẻ profile + phiên còn hạn (đếm theo expiresAt); danh sách SM của workspace, đếm phần bị ẩn; drawer Keys ba nguồn; Hold to reveal (chuột, phím)
# đọc MỘT field từ tệp đã fetch qua cầu, thả là xoá khỏi DOM, value về sau khi đã thả thì bỏ, nhật ký có tên field mà không có value; Hold khoá kèm lý do;
# ngăn kéo Fill: sửa một field, Save to file có hộp xác nhận (SIT không gõ env, không mã xác nhận) rồi tệp trên đĩa đổi, có bản .backup-;
# Compare with code ở Project tắt Compare: câu lỗi của cầu.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-smm; C=${CHUP:-$W}; G=$T/goc-smm; mkdir -p "$W" "$C"
PY=/opt/homebrew/bin/python3
hong=0; kiem() { if [ "$3" = 1 ]; then echo "ok   $1 $2"; else echo "HONG $1 $2 ${4:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
"$PY" "$D/tests/gia_eduai.py" "$G" > /dev/null
AWS=$W/aws; "$PY" "$D/tests/e2e_secret_midnight_gia.py" "$AWS" --kho "$G/resources/eduai/sit/aws_secrets_sit.json" --env SIT --profile edu-nonprod > /dev/null
"$PY" - "$AWS/kho.json" <<'P'
import json, sys
k = json.load(open(sys.argv[1]))
k["edu/sit/billing-svc"]["value"]["NEW_KEY"] = "gia-moi-tren-aws"          # AWS có key mà tệp đã fetch chưa có
k["edu/sit/new-svc"] = {"env": "SIT", "value": {"NEW_SVC_URL": "https://new.gia.local"}}  # secret chưa fetch
json.dump(k, open(sys.argv[1], "w"))
P
CONG=$(echo "$E2E_URL" | sed -E 's#.*:([0-9]+)/?$#\1#')
pid=$(/usr/sbin/lsof -ti "tcp:$CONG" -sTCP:LISTEN 2>/dev/null | head -1); [ -n "$pid" ] && kill "$pid" 2>/dev/null
for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "$E2E_URL" || break; sleep 0.25; done
(env E2E_TOOL_HOME="$G" AWS_CONFIG_FILE="$AWS/config" CAU_AWS_SSO_CACHE="$AWS/sso/cache" CAU_AWS_BOTO_PY="$AWS/boto_gia.py" CAU_AWS_PY="$W/khong-co" CAU_JENKINS_PY="$W/khong-co" CAU_DOI_CHIEU_PY="$W/khong-co" /bin/bash "$KHOI" > /dev/null 2>&1 &)
for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "$E2E_URL" && break; sleep 0.25; done
curl -s -o /dev/null --max-time 1 "$E2E_URL" || { echo "HONG cầu thử không dựng lại được"; exit 4; }
echo "window.__loi=[];addEventListener('error',e=>__loi.push(e.message));addEventListener('unhandledrejection',e=>__loi.push(String(e.reason)));" > "$W/bat.js"
Q="document.querySelector.bind(document)"
ROW() { echo "[...document.querySelectorAll('.sm-row[data-n]')].find(r=>r.dataset.n==='$1')"; }
KEYS() { echo "js (()=>{$(ROW "$1").querySelector('.btn[data-a=keys]').click();return 'ok'})()"; echo "ngu 900"; }
KROW() { echo "$Q('.drawer [data-k=\"$1\"]')"; }
DRAW="[$Q('.drawer-head h2').textContent,$Q('.drawer-head .muted').textContent.replace(/\\s+/g,' '),($Q('.drawer .sm-sec')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim(),[...document.querySelectorAll('.drawer [data-k]')].map(r=>r.dataset.k+'='+(r.querySelector('[data-v]')?r.querySelector('[data-v]').textContent:r.querySelector('.sm-notlocal').textContent)+'~'+(r.querySelector('[data-hold]').disabled?r.querySelector('[data-hold]').parentNode.dataset.tip:'hold')).join(',')].join('|')"
PD() { echo "$(KROW "$1").querySelector('[data-hold]').dispatchEvent(new PointerEvent('$2',{bubbles:true}))"; }
{ echo "ngu 4500"
  echo "js [$Q('.sm-pick-acct').textContent,[...document.querySelectorAll('.sm-meta .sm-envchip')].map(x=>x.textContent).join(','),$Q('.sm-meta .mono').textContent,$Q('.sm-sess-txt').textContent,[...document.querySelectorAll('.sm-ghead b')].map(b=>b.textContent).join(','),document.querySelectorAll('.sm-row[data-n]').length,$Q('.sm-scope').textContent.replace(/\\s+/g,' ').trim()].join('|')"
  echo "js [$(ROW edu/sit/account-svc).querySelector('.sm-fetched').className+'~'+$(ROW edu/sit/account-svc).querySelector('.sm-fetched').dataset.tip,$(ROW edu/sit/billing-svc).querySelector('.sm-fetched').className+'~'+$(ROW edu/sit/billing-svc).querySelector('.sm-fetched').dataset.tip,!$(ROW edu/sit/new-svc).querySelector('.sm-fetched'),$(ROW edu/sit/account-svc).querySelector('.sm-keys').textContent].join('|')"
  echo "chup $C/smm-list.png"
  KEYS edu/sit/account-svc
  echo "js $DRAW"
  echo "js $(PD DB_PASSWORD pointerdown);'ok'"; echo "ngu 900"
  echo "js [$(KROW DB_PASSWORD).querySelector('[data-v]').textContent,$(KROW DB_PASSWORD).querySelector('[data-v]').title,$(KROW DB_PASSWORD).querySelector('[data-v]').classList.contains('on'),$(KROW DB_PASSWORD).querySelector('[data-hold]').classList.contains('on')].join('|')"
  echo "chup $C/smm-hold.png"
  echo "js $(PD DB_PASSWORD pointerup);[$(KROW DB_PASSWORD).querySelector('[data-v]').textContent,$(KROW DB_PASSWORD).querySelector('[data-v]').title,document.documentElement.outerHTML.includes('gia-mat-khau')].join('|')"
  echo "js (()=>{const b=$(KROW LOG_LEVEL).querySelector('[data-hold]');b.focus();b.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}));return 'ok'})()"; echo "ngu 900"
  echo "js $(KROW LOG_LEVEL).querySelector('[data-v]').textContent"
  echo "js (()=>{$(KROW LOG_LEVEL).querySelector('[data-hold]').dispatchEvent(new KeyboardEvent('keyup',{key:' ',bubbles:true}));return $(KROW LOG_LEVEL).querySelector('[data-v]').textContent})()"
  echo "js (()=>{$(PD ACCOUNT_SVC_URL pointerdown);$(PD ACCOUNT_SVC_URL pointerup);return 'ok'})()"; echo "ngu 1200"
  echo "js [$(KROW ACCOUNT_SVC_URL).querySelector('[data-v]').textContent,document.documentElement.outerHTML.includes('account-svc.gia.local')].join('|')"
  echo "js (()=>{const i=$Q('.drawer [data-kq]');i.value='log';i.oninput({target:i});return [...document.querySelectorAll('.drawer [data-k]')].filter(r=>!r.hidden).map(r=>r.dataset.k).join(',')})()"
  echo "js $Q('.drawer [data-close]').click();'ok'"; echo "ngu 500"
  KEYS edu/sit/billing-svc; echo "js $DRAW"; echo "chup $C/smm-keys-miss.png"; echo "js $Q('.drawer [data-close]').click();'ok'"; echo "ngu 500"
  KEYS edu/sit/new-svc; echo "js $DRAW"; echo "chup $C/smm-keys-none.png"; echo "js $Q('.drawer [data-close]').click();'ok'"; echo "ngu 500"
  echo "js $Q('.tabs [data-id=matrix]').click();'ok'"; echo "ngu 1200"; echo "js $Q('[data-fill0]').click();'ok'"; echo "ngu 1800"
  echo "js (()=>{const c=[...document.querySelectorAll('.drawer [data-svc]')].find(x=>x.getAttribute('aria-label')==='account-svc');const i=c.querySelector('[data-f=LOG_LEVEL] [data-fin]');i.value='DEBUG';i.oninput();return [$Q('.drawer [data-fcount]').textContent,$Q('.drawer [data-fsave]').textContent.trim(),c.querySelector('[data-fed]').textContent].join('|')})()"
  echo "js $Q('.drawer [data-fsave]').click();'ok'"; echo "ngu 700"
  echo "js [$Q('.modal-head h2').textContent,!!$Q('.modal [data-gate]'),/Confirmation code/i.test($Q('.modal').textContent)].join('|')"
  echo "chup $C/smm-fill-save.png"
  echo "js [...document.querySelectorAll('.modal-foot .btn')].pop().click();'ok'"; echo "ngu 2000"
  echo "js [($Q('.drawer [data-fmsg]')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim(),$Q('.drawer [data-fcount]').textContent].join('|')"
  echo "js (()=>{[...document.querySelectorAll('.drawer .tabs button')].find(b=>b.dataset.id==='code').click();return 'ok'})()"; echo "ngu 1200"
  echo "js [[...document.querySelectorAll('.drawer [data-cref] option')].map(o=>o.textContent).join(','),($Q('.drawer [data-cres]')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim()].join('|')"
  echo "js $Q('.drawer [data-cgo]').click();'ok'"; echo "ngu 1200"
  echo "js ($Q('.drawer [data-cstat]')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim()"
  echo "chup $C/smm-compare-code.png"
  echo "js (window.__loi||[]).join(' / ')"
  echo "het"; } > "$W/kb.txt"
"$W/wk" "${E2E_URL%/}/secret" "$D" "$W/bat.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt" | sed -E 's/gia-mat-khau|INFO|DEBUG/<giá trị giả>/g'
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed -e 's/^js = //' -e 's/ *$//'; }
kiem AC-293 "thẻ profile: tên profile, env (SIT, PT, UAT theo tên nonprod), Role · Region, phiên còn ~5 giờ theo expiresAt" "$(echo "$(J 1)" | grep -Eq '^edu-nonprod\|SIT,PT,UAT\|DevOpsEngineer · ap-southeast-1\|Signed in4h 5[0-9]m left\|' && echo 1)" "$(J 1)"
kiem AC-295 "danh sách SM của workspace (nhóm SIT, 16 secret), đếm secret của workspace khác bị ẩn" "$(echo "$(J 1)" | grep -q '|SIT|16|16 secrets of eduai · 2 of other workspaces hidden$' && echo 1)" "$(J 1)"
kiem AC-295 "badge fetched: đủ key xanh, tệp thiếu key vàng kèm số key, chưa fetch không có badge; số key là tên key trên AWS" "$([ "$(J 2)" = 'badge ok sm-fetched~Local file is up to date|badge warn sm-fetched~Local file misses 1 key(s) — fetch again|true|3' ] && echo 1)" "$(J 2)"
kiem AC-296 "drawer Keys: tên, profile, số key trên AWS, nguồn là tệp đã fetch, mọi value che, Hold bật" "$(echo "$(J 4)" | grep -q '^edu/sit/account-svc|profile edu-nonprod · 3 keys on AWS · updated [^|]*|Values from the local file · fetched .*Press and hold Hold to reveal to see one value; it hides when you let go. Jig reads the local file, not AWS.|ACCOUNT_SVC_URL=••••••••••••~hold,DB_PASSWORD=••••••••••••~hold,LOG_LEVEL=••••••••••••~hold$' && echo 1)" "$(J 4)"
kiem AC-296 "giữ Hold to reveal (chuột): cầu đọc đúng một field từ tệp đã fetch, value hiện (và title), nút sáng" "$([ "$(J 6)" = 'gia-mat-khau|gia-mat-khau|true|true' ] && echo 1)" "$(J 6 | sed 's/gia-mat-khau/<giá trị giả>/g')"
kiem AC-296 "thả chuột: mặt nạ 12 chấm, title rỗng, value không còn ở đâu trong DOM" "$([ "$(J 7)" = '••••••••••••||false' ] && echo 1)" "$(J 7)"
kiem AC-296 "giữ phím Space: hiện; nhả phím: che" "$([ "$(J 9)" = INFO ] && [ "$(J 10)" = '••••••••••••' ] && echo 1)" "$(J 9) / $(J 10)"
kiem AC-296 "ca biên: value về sau khi đã thả thì bỏ (không hiện, không vào DOM)" "$([ "$(J 12)" = '••••••••••••|false' ] && echo 1)" "$(J 12)"
kiem FR-203 "Filter keys lọc theo tên key" "$([ "$(J 13)" = LOG_LEVEL ] && echo 1)" "$(J 13)"
kiem AC-296 "ca biên key không có trong tệp: badge not in local file, Hold khoá kèm lý do; callout Fetch again nói số key thiếu" "$(echo "$(J 16)" | grep -q '1 key is on AWS but not in the local file. Fetch again to get it.Fetch again|.*NEW_KEY=not in local file~Not in local file — fetch again' && echo 1)" "$(J 16)"
kiem AC-296 "ca biên chưa fetch: Not fetched yet + nút Fetch; Hold khoá «Fetch first — values are read from the local file»" "$(echo "$(J 19)" | grep -q '|Not fetched yet \?Values are read from the local file .*aws_secrets_sit.json. Fetch first to reveal them. \?Fetch|NEW_SVC_URL=••••••••••••~Fetch first — values are read from the local file$' && echo 1)" "$(J 19)"
N=$(grep -h 'reveal' "$T/tt.jsonl" "$T/nk.log" 2>/dev/null | tr -d '\n')
kiem AC-296 "nhật ký: có tên field đã xem, không có value" "$(echo "$N" | grep -q 'DB_PASSWORD' && ! grep -qh 'gia-mat-khau' "$T/tt.jsonl" "$T/nk.log" 2>/dev/null && echo 1)" "$(echo "$N" | head -c 300)"
kiem D-23 "Fill: sửa một field thì đếm, nút Save đổi chữ, thẻ service ghi số đã sửa" "$([ "$(J 23)" = 'Fields to save to aws_secrets_sit.json: 1|Save 1 field to file|1 edited' ] && echo 1)" "$(J 23)"
kiem D-48 "Save to file: hộp xác nhận, SIT không gõ env, không mã xác nhận (Q-M2)" "$([ "$(J 25)" = 'Save 1 field to aws_secrets_sit.json|false|false' ] && echo 1)" "$(J 25)"
kiem D-23 "Save xong: câu của cầu (Not pushed to AWS), ô đếm về 0" "$(echo "$(J 27)" | grep -q '^Fields saved to aws_secrets_sit.json: 1. Previous version in aws_secrets_sit.backup-.*Not pushed to AWS.|No fields edited$' && echo 1)" "$(J 27)"
V=$("$PY" -c 'import json,sys,glob,os; d=os.path.dirname(sys.argv[1]); k={e["secret_key"]:e["secret_value"] for e in json.load(open(sys.argv[1]))}; print(k["edu/sit/account-svc"]["LOG_LEVEL"], len(glob.glob(d+"/aws_secrets_sit.backup-*.json")), oct(os.stat(sys.argv[1]).st_mode & 0o777))' "$G/resources/eduai/sit/aws_secrets_sit.json" 2>&1)
kiem D-23 "tệp trên đĩa: field đã đổi, có bản .backup-, quyền 600" "$([ "$V" = 'DEBUG 1 0o600' ] && echo 1)" "$V"
kiem D-46 "Compare with code trong ngăn kéo: hai chế độ Build running on SIT / main; chưa so thì nói rõ" "$(echo "$(J 29)" | grep -q '^Build running on SIT,main|SIT has not been compared with the build running on SIT yet' && echo 1)" "$(J 29)"
kiem D-46 "Project tắt Compare: bấm Compare ra câu lỗi của cầu, không treo" "$(echo "$(J 31)" | grep -q 'Compare with code is off for this project' && echo 1)" "$(J 31)"
kiem AC-311 "trang Secrets không có lỗi JS" "$([ -z "$(J 32)" ] && echo 1)" "$(J 32)"
kiem AC-295 "không gọi AWS thật: chỉ boto giả, không lệnh get nào (không Fetch trong lượt này)" "$(grep -q '"list"' "$AWS/boto.log" && ! grep -q '"get"' "$AWS/boto.log" && echo 1)" "$(head -3 "$AWS/boto.log" 2>/dev/null)"
[ "$hong" = 0 ] && echo XANH || echo "HONG $hong"
exit $hong

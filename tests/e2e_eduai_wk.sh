#!/bin/bash
# Fill secrets và Compare envs ở Project khác CFM (khuôn edu-ai của máy Phương, dữ liệu giả tests/gia_eduai.py) trên màn Secrets Midnight, WebKit thật.
#   CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_eduai_wk.sh
# Viết lại theo Midnight (D-23, D-46, D-56), giữ ý kiểm của 1.22 (FR-92, FR-104):
#   Lượt A: tệp SIT có sẵn; Project tắt Compare with code nên ma trận rỗng → Fill secrets (D-56) → ngăn kéo Fill thấy 14 thẻ service, ghi chú đúng lý do;
#           Compare envs SIT → PT khi chỉ SIT có tệp: nói rõ env nào có tệp.
#   Lượt B: trang mở khi SIT chưa có tệp, tệp xuất hiện (như Fetch xong ở chỗ khác), mở lại Fill thì thấy tệp.
#   Lượt C, đúng đường của Phương: trang mở khi SIT chưa có tệp, Fetch SIT to file bằng nút của tab Secrets (AWS giả tests/e2e_secret_midnight_gia.py:
#           profile SSO giả, boto giả, 15 mục), rồi mở Fill. Fetch của Midnight gõ SIT (FR-171) thay ô Environment name + Find profiles của 1.22.
# Cầu thử dựng lại với thư mục gốc giả trong $T, AWS_CONFIG_FILE, CAU_AWS_SSO_CACHE, CAU_AWS_BOTO_PY trỏ vào thư mục thử: không đọc ~/.aws của Mac,
# không gọi AWS, GitLab, Jenkins; không đọc dữ liệu thật.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-eduai; C=${CHUP:-$W}; G=$T/goc-eduai; mkdir -p "$W" "$C"
PY=/opt/homebrew/bin/python3
hong=0; kiem() { if [ "$3" = 1 ]; then echo "ok   $1 $2"; else echo "HONG $1 $2 ${4:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
"$PY" "$D/tests/gia_eduai.py" "$G" > /dev/null
CONG=$(echo "$E2E_URL" | sed -E 's#.*:([0-9]+)/?$#\1#')
# AWS: lượt A, B không có profile nào (thư mục rỗng); lượt C có AWS giả
AWS=$W/aws-rong; mkdir -p "$AWS/sso/cache"; : > "$AWS/config"
dung_lai() {
  local pid; pid=$(/usr/sbin/lsof -ti "tcp:$CONG" -sTCP:LISTEN 2>/dev/null | head -1)
  [ -n "$pid" ] && kill "$pid" 2>/dev/null
  for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "$E2E_URL" || break; sleep 0.25; done
  (env E2E_TOOL_HOME="$1" AWS_CONFIG_FILE="$AWS/config" CAU_AWS_SSO_CACHE="$AWS/sso/cache" CAU_AWS_BOTO_PY="${BOTO:-$W/khong-co}" CAU_AWS_PY="${SKILL:-$W/khong-co}" CAU_JENKINS_PY="$W/khong-co" CAU_DOI_CHIEU_PY="$W/khong-co" /bin/bash "$KHOI" > /dev/null 2>&1 &)
  for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "$E2E_URL" && return 0; sleep 0.25; done
  return 1
}
dung_lai "$G" || { echo "HONG cầu thử không dựng lại được"; exit 4; }
echo "  cầu: $(curl -s "${E2E_URL%/}/sm/truong?env=sit" | "$PY" -c 'import json,sys; k=json.load(sys.stdin); print(k.get("loi") or "%s, %d service, co_doi_chieu=%s" % (k["tep"], len(k["service"]), k["co_doi_chieu"]))')"
# lỗi JS của trang: bắt từ đầu (tệp thứ ba của bộ lái chạy trước mã trang)
echo "window.__loi=[];addEventListener('error',e=>__loi.push(e.message));addEventListener('unhandledrejection',e=>__loi.push(String(e.reason)));window.__toast=[];new MutationObserver(r=>r.forEach(m=>m.addedNodes.forEach(n=>{if(n.classList&&n.classList.contains('toast'))setTimeout(()=>__toast.push(n.textContent),0)}))).observe(document,{childList:true,subtree:true});" > "$W/bat.js"
Q="document.querySelector.bind(document)"
FILL="[$Q('.drawer .seg [aria-selected=true]')?.dataset.env,$Q('.drawer [data-floc]')?.value,document.querySelectorAll('.drawer [data-svc]').length,$Q('.drawer [data-fcount]')?.textContent,($Q('.drawer [data-flist]')?.textContent||'').replace(/\\s+/g,' ').slice(0,240),(window.__loi||[]).join(' / ')].join('|')"
MO_FILL() { echo "js $Q('.tabs [data-id=matrix]').click();'ok'"; echo "ngu 1200"; echo "js [($Q('.sm-mx-none')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim(),!!$Q('[data-fill0]')].join('|')"; echo "js $Q('[data-fill0]').click();'ok'"; echo "ngu 1800"; }
{ echo "ngu 4000"; MO_FILL
  echo "js $FILL"; echo "js ($Q('.drawer [data-fnote]')||{textContent:''}).textContent"; echo "chup $C/eduai-fill.png"
  echo "js $Q('.drawer [data-close]').click();$Q('.tabs [data-id=env]').click();'ok'"; echo "ngu 900"
  echo "js (()=>{$Q('[data-b]').value='PT';$Q('[data-go]').click();return 'ok'})()"; echo "ngu 1800"
  echo "js ($Q('[data-res] .sm-err')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim()"; echo "chup $C/eduai-so-env.png"
  echo "het"; } > "$W/kb-a.txt"
"$W/wk" "${E2E_URL%/}/secret" "$D" "$W/bat.js" < "$W/kb-a.txt" > "$W/ra-a.txt" 2>&1
sed 's/^/  a  /' "$W/ra-a.txt"
J() { grep '^js = ' "$W/ra-$1.txt" | sed -n "${2}p" | sed -e 's/^js = //' -e 's/ *$//'; }
M=$(J a 2)
kiem D-56 "edu-ai: Project tắt Compare nên ma trận rỗng nói lý do và vẫn có nút Fill secrets" "$(echo "$M" | grep -q '^Compare with code is off for this project.*|true$' && echo 1)" "$M"
A=$(J a 4); IFS='|' read -r a_env a_loc a_the a_dem a_ds a_loi <<< "$A"
kiem FR-92 "edu-ai: Fill secrets SIT có thẻ service của tệp (14 secret là tập field), không trống; Project chưa so thì lọc All fields" "$([ "${a_the:-0}" -ge 14 ] && [ "$a_env" = SIT ] && [ "$a_loc" = het ] && echo 1)" "$A"
kiem FR-92 "edu-ai: Project không so với mã thì Fill không bảo mọi field đã có giá trị" "$(echo "$a_ds" | grep -qv 'Every field the code needs has a value' && echo 1)" "$a_ds"
G1=$(J a 5)
kiem FR-92 "edu-ai: một secret là chuỗi thường thì Fill nói ra, không lặng lẽ bỏ" "$(echo "$G1" | grep -q 'holds a single value, not a set of fields' && echo 1)" "$G1"
kiem FR-92 "edu-ai: ghi chú nói Project tắt Compare with code, không nói env chưa so" "$(echo "$G1" | grep -q '^Compare with code is off for this project, so Jig does not know which fields the code needs. All fields are shown.' && echo 1)" "$G1"
kiem FR-92 "trang Secrets không có lỗi JS" "$([ -z "$a_loi" ] && echo 1)" "$a_loi"
S=$(J a 8)
kiem FR-104 "Compare envs khi chỉ SIT có tệp: nói rõ env nào có tệp" "$(echo "$S" | grep -q 'Only SIT has a secret file on this Mac' && echo 1)" "$S"
# Lượt B: trang mở khi chưa có tệp SIT, rồi tệp xuất hiện như Fetch xong (cầu không đổi)
mv "$G/resources/eduai/sit/aws_secrets_sit.json" "$W/sit.json"
{ echo "ngu 4000"; MO_FILL; echo "js $FILL"
  echo "js $Q('.drawer [data-close]').click();$Q('.tabs [data-id=files]').click();'ok'"; echo "ngu 10000"
  MO_FILL; echo "js $FILL"; echo "chup $C/eduai-fill-sau-tep.png"; echo "het"; } > "$W/kb-b.txt"
# tệp xuất hiện lúc trang đang ở tab Files on Mac (giây thứ 14: lần mở Fill đầu xong trước đó, lần sau sau đó), như một lần Fetch xong ở chỗ khác
( sleep 14; [ -f "$W/sit.json" ] && mv "$W/sit.json" "$G/resources/eduai/sit/aws_secrets_sit.json" ) &
"$W/wk" "${E2E_URL%/}/secret" "$D" "$W/bat.js" < "$W/kb-b.txt" > "$W/ra-b.txt" 2>&1
wait
sed 's/^/  b  /' "$W/ra-b.txt"
B0=$(J b 4); B=$(J b 9); IFS='|' read -r b_env b_loc b_the b_dem b_ds b_loi <<< "$B"
kiem FR-92 "edu-ai: chưa có tệp SIT thì Fill nói chưa có tệp và chỉ đường Fetch" "$(echo "$B0" | grep -q 'No secret file for sit yet.*Go to Secrets' && echo 1)" "$B0"
kiem FR-92 "edu-ai: tệp SIT xuất hiện sau khi trang mở, mở lại Fill thì thấy tệp" "$([ "${b_the:-0}" -ge 14 ] && echo 1)" "$B"
# Lượt C: Fetch thật qua trang Midnight, AWS giả; Project tắt Compare nên không có phép so nào sau Fetch
G=$T/goc-eduai-c; "$PY" "$D/tests/gia_eduai.py" "$W/khuon" > /dev/null; "$PY" "$D/tests/gia_eduai.py" "$G" --khong-tep > /dev/null
AWS=$W/aws-gia; "$PY" "$D/tests/e2e_secret_midnight_gia.py" "$AWS" --kho "$W/khuon/resources/eduai/sit/aws_secrets_sit.json" --env SIT --profile edu-nonprod > /dev/null
BOTO=$AWS/boto_gia.py dung_lai "$G" || { echo "HONG cầu thử không dựng lại được (lượt C)"; exit 4; }
{ echo "ngu 4500"; MO_FILL; echo "js $FILL"
  echo "js $Q('.drawer [data-close]').click();$Q('.tabs [data-id=list]').click();'ok'"; echo "ngu 2500"
  echo "js [$Q('.sm-pick-acct')?.textContent,[...document.querySelectorAll('.sm-ghead b')].map(b=>b.textContent).join(','),document.querySelectorAll('.sm-row[data-n]').length,$Q('.sm-scope')?.textContent.replace(/\\s+/g,' ').trim()].join('|')"
  echo "js $Q('[data-fetchall=SIT]').click();'ok'"; echo "ngu 700"
  echo "js [$Q('.modal-head h2').textContent,$Q('.modal [data-gate]')?'gate':'',[...document.querySelectorAll('.modal-foot .btn')].pop().disabled].join('|')"
  echo "js (()=>{const g=$Q('.modal [data-gate]');g.value='SIT';g.dispatchEvent(new Event('input'));[...document.querySelectorAll('.modal-foot .btn')].pop().click();return 'ok'})()"; echo "ngu 5000"
  echo "js [(window.__toast||[]).join(' / '),document.querySelectorAll('.sm-row[data-n] .sm-fetched').length].join('|')"
  MO_FILL; echo "js $FILL"; echo "js ($Q('.drawer [data-fnote]')||{textContent:''}).textContent"
  echo "chup $C/eduai-fill-sau-fetch.png"; echo "het"; } > "$W/kb-c.txt"
"$W/wk" "${E2E_URL%/}/secret" "$D" "$W/bat.js" < "$W/kb-c.txt" > "$W/ra-c.txt" 2>&1
sed 's/^/  c  /' "$W/ra-c.txt"
C1=$(J c 4); L=$(J c 6); H=$(J c 8); F3=$(J c 10); CC=$(J c 14); GC=$(J c 15); IFS='|' read -r c_env c_loc c_the c_dem c_ds c_loi <<< "$CC"
kiem FR-92 "edu-ai lượt C: trước Fetch, Fill nói chưa có tệp SIT" "$(echo "$C1" | grep -q 'No secret file for sit yet' && echo 1)" "$C1"
kiem FR-202 "edu-ai lượt C: tab Secrets liệt kê SM của profile giả theo env (SIT, 15 secret), đếm phần của workspace khác" "$(echo "$L" | grep -q '^edu-nonprod|SIT|15|15 secrets of eduai · 2 of other workspaces hidden$' && echo 1)" "$L"
kiem FR-204 "edu-ai lượt C: Fetch SIT to file hỏi gõ SIT, nút khoá tới khi gõ" "$([ "$H" = 'Fetch 15 SIT secrets to file|gate|true' ] && echo 1)" "$H"
kiem FR-92 "edu-ai lượt C: Fetch qua trang xong không lỗi, hàng có badge fetched" "$(echo "$F3" | grep -q 'Fetched 15 secrets · SIT → aws_secrets_sit.json|15$' && echo 1)" "$F3"
kiem FR-92 "edu-ai lượt C, đường của Phương: Fetch xong mở Fill thấy 14 service" "$([ "${c_the:-0}" = 14 ] && echo 1)" "$CC"
kiem FR-92 "edu-ai lượt C: ghi chú nói Project tắt Compare và tên secret không liệt kê được" "$(echo "$GC" | grep -q '^Compare with code is off for this project.*landing-web holds a single value' && echo 1)" "$GC"
kiem FR-92 "edu-ai lượt C: tệp Fetch ghi đúng ROOT/resources/eduai/sit/aws_secrets_sit.json, 15 mục" "$("$PY" -c 'import json,sys; sys.exit(0 if len(json.load(open(sys.argv[1])))==15 else 1)' "$G/resources/eduai/sit/aws_secrets_sit.json" 2>/dev/null && echo 1)" "$(ls "$G/resources/eduai/sit" 2>&1)"
kiem FR-202 "edu-ai lượt C: không gọi AWS thật, chỉ boto giả (list, get 15 tên)" "$(grep -c '"get"' "$AWS/boto.log" | grep -q '^1$' && grep -q '"list"' "$AWS/boto.log" && echo 1)" "$(cat "$AWS/boto.log" 2>/dev/null | head -3)"
echo "e2e_eduai_wk: $hong HONG"
exit $((hong > 0))

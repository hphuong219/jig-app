#!/bin/bash
# FR-121 (chọn tất cả, ⌘A) ở Waiting Midnight trên WebKit thật, qua khung app thật. Chạy trong cầu thử:
#   CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_chon_wk.sh
# Viết lại từ bản 1.22 (ô «Select all you can approve (n)» ở Jenkins › Status và Git › Merge requests): duyệt build, MR đã dời về Waiting (FR-176, FR-178),
# chọn tất cả là ô của thanh .ch-bar như prototype, ⌘A giữ theo Q-M4 (D-30). Giữ ý kiểm từng khẳng định:
#   1. Ô chọn tất cả chỉ đếm mục duyệt được (build có ô tham số không có ô tích, «Answer in Jenkins»). Khác 1.22: build mới được tích sẵn (FR-176, prototype);
#      PROD không còn bị loại (D-30: env tách ở thanh env, hộp PROD gõ PROD và mã), gate không còn chặn (Q-M3).
#   2. Bấm ô chọn tất cả: bỏ hết rồi chọn hết; số trên nút Approve theo số đã chọn.
#   3. Bỏ một mục: ô chọn tất cả thành một phần (indeterminate).
#   4. ⌘A (phím thật) trong danh sách khi đang một phần: chọn hết.
#   5. Hộp xác nhận lô liệt kê từng build (service, tag, #).
#   6. MR: ⌘A chọn mọi MR cần tôi. MR nháp không có ở Waiting vì cầu chỉ gửi MR cần tôi (FR-178, man/cho/cau/board.py), nên khẳng định «bỏ MR nháp» thành
#      «chỉ MR cần tôi được chọn» trên đúng danh sách cầu gửi.
# Dữ liệu: tests/wk_cho_midnight_gia.js (cùng tệp với tests/e2e_cho_wk.sh); workspace, Project là tệp thật của cầu thử.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-chon; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-121 $1"; else echo "HONG FR-121 $1 ${3:-}"; hong=$((hong+1)); fi; }
R='"cho","jenkins","git","argo","secret","ssh","api"'
DA() { printf '{"ma":"%s","ten":"%s","mau":%s,"sm_tag":"%s","envs":["SIT","PT","UAT","PREPROD"],"doi_chieu":false,"gitlab_nhom":"g/%s","repos":{"%s":{"nhom":"be","jenkins":"X/{env}/%s/%s","gitlab":"g/%s/%s"}}}' "$1" "$2" "$3" "$1" "$1" "$4" "$1" "$4" "$1" "$4"; }
printf '{"dang":"classforme","ds":[%s,%s],"ghi_de":{}}' "$(DA pay 'Pay Core' 2 notify-svc)" "$(DA ops 'Ops Tools' 3 ops-svc)" > "$T/tool/du-an.json"
printf '{"ds":[{"ma":"a1b2c3d4","ten":"CFM","mau":1,"du_an":["classforme","pay"],"cong_cu":[%s]},{"ma":"e5f60718","ten":"Ops","mau":2,"du_an":["ops"],"cong_cu":[%s]}],"dang":"a1b2c3d4"}' "$R" "$R" > "$T/tool/workspace.json"
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-121 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
F="document.querySelector('#ct-khung iframe')"; X="$F.contentDocument"
q() { echo "$X.querySelector('$1')"; }
qa() { echo "[...$X.querySelectorAll('$1')]"; }
TICK="$(qa '.ch-jrow [data-c]').map(i=>i.checked?1:0).join('')"
MT="$(qa 'label.ch-grow [data-c]').map(i=>i.checked?1:0).join('')"
BAR="$(q '.ch-bar>span').textContent"
APV="$(q '[data-apv]').textContent.trim()"
MRN="$(qa '.ch-bar [data-merge-sel],.ch-bar [data-close-sel]').map(b=>b.textContent.trim()).join(',')"
{ echo "ngu 3500"; echo "js document.querySelector('#rail-cho').click();'ok'"; echo "ngu 2500"
  echo "js ['K1',$BAR,$TICK,$(q '.ch-bar [data-all]').checked,$(q '.ch-bar [data-all]').indeterminate,$(q '.ch-bar [data-all]').getAttribute('aria-label'),$(qa .ch-jrow).length,$(qa '.ch-jrow .ch-pnote a').map(a=>a.textContent).join(',')].join('|')"
  echo "js $(q '.ch-bar [data-all]').click();'ok'"; echo "ngu 300"
  echo "js ['K2A',$TICK,$BAR,$(q '[data-apv]').disabled,$(q '[data-apv]').parentNode.dataset.tip].join('|')"
  echo "js $(q '.ch-bar [data-all]').click();'ok'"; echo "ngu 300"
  echo "js ['K2B',$TICK,$BAR,$APV].join('|')"
  echo "chup $C/chon-het.png"
  echo "js $(q '.ch-jrow [data-c]').click();'ok'"; echo "ngu 300"
  echo "js ['K3',$(q '.ch-bar [data-all]').indeterminate,$TICK].join('|')"
  echo "js $F.focus();$(qa '.ch-jrow [data-c]').at(-1).focus();'ok'"
  echo "cmd a 0"; echo "ngu 400"
  echo "js ['K4',$TICK,$BAR,$APV,$X.activeElement.matches('[data-c]')].join('|')"
  echo "js $(q '.ch-envseg [data-env=PREPROD]').click();'ok'"; echo "ngu 800"
  echo "js $(q '[data-apv]').click();'ok'"; echo "ngu 700"
  echo "js ['K5',$(q '.modal h2').textContent,$(qa '.modal .ch-ul li').map(l=>l.textContent).join(' / ')].join('|')"
  echo "chup $C/chon-hop.png"
  echo "js $(qa '.modal-foot .btn')[0].click();'ok'"; echo "ngu 500"
  echo "js $(q '.tabs [data-id=gitlab]').click();'ok'"; echo "ngu 900"
  echo "js ['K6A',$MT,$BAR].join('|')"
  echo "js $F.focus();$(q 'label.ch-grow [data-c]').focus();'ok'"
  echo "cmd a 0"; echo "ngu 400"
  echo "js ['K6B',$MT,$BAR,$MRN,$(qa 'label.ch-grow .ch-iid').map(r=>r.textContent).join(',')].join('|')"
  echo "chup $C/chon-mr.png"
  echo "het"; } > "$W/kb.txt"
env WK_GIA_KHUNG=1 WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_cho_midnight_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
K() { grep "^js = $1|" "$W/ra.txt" | head -1 | sed "s/^js = $1|//; s/ *\$//"; }
kiem 'ô chọn tất cả chỉ đếm 2 build duyệt được ở UAT (report-svc có tham số: không ô tích, Answer in Jenkins); build mới tích sẵn (FR-176)' "$([ "$(K K1)" = '2 of 2 selected on UAT|11|true|false|Select all builds on UAT|3|Answer in Jenkins' ] && echo 1)" "$(K K1)"
kiem 'bấm ô chọn tất cả: bỏ hết (nút khoá kèm lý do), bấm lần nữa: chọn hết, nút ghi số đã chọn' "$([ "$(K K2A)" = '00|0 of 2 selected on UAT|true|Select builds first' ] && [ "$(K K2B)" = '11|2 of 2 selected on UAT|Approve 2 on UAT' ] && echo 1)" "$(K K2A) ## $(K K2B)"
kiem 'bỏ một build: ô chọn tất cả thành một phần' "$([ "$(K K3)" = 'true|01' ] && echo 1)" "$(K K3)"
kiem '⌘A (phím thật) trong danh sách khi đang một phần: chọn hết, focus còn ở ô tích' "$([ "$(K K4)" = '11|2 of 2 selected on UAT|Approve 2 on UAT|true' ] && echo 1)" "$(K K4)"
kiem 'hộp xác nhận lô liệt kê từng build (service, tag, #)' "$([ "$(K K5)" = 'Approve 2 builds on PREPROD|identity-svc v2.0.1 #77 / cart-svc v2.0.2 #78' ] && echo 1)" "$(K K5)"
kiem 'MR: không tích sẵn; ⌘A (phím thật) chọn hai MR cần tôi, nút lô ghi Merge 1 (chỉ MR merge được), Close 2' "$([ "$(K K6A)" = '00|0 of 2 selected' ] && [ "$(K K6B)" = '11|2 of 2 selected|Merge 1,Close 2|web-svc !7,order-svc !41' ] && echo 1)" "$(K K6A) ## $(K K6B)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

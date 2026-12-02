#!/bin/bash
# FR-126 trên Jig Midnight (FR-168, FR-213, M-ST14): mỗi Công cụ là một màn riêng (Waiting, Jenkins, GitLab, Argo CD, Secrets, SSH, API) mở bằng phím ⌘,
# rail gọn trong cửa sổ, lỗi GitLab chỉ ở màn GitLab, thứ tự rail lưu từ bản cũ, Setup › Tools có đủ bảy Công cụ, Bảng lệnh có Go to …; WebKit thật qua khung app.
# Chạy trong cầu thử: CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_tb_wk.sh
# tests/wk_tb_gia.js (mọi khung) giả GitLab lỗi cho /git/mr/ds; không gọi GitLab, Argo, Jenkins thật.
# FR-127 (hộp Sync của Argo) thuộc màn Argo CD Midnight (FR-193): khẳng định hộp Sync chưa có ở đây, ghi ở báo cáo của màn Setup là việc còn lại, không coi là xanh.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-tb; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   $1"; else echo "HONG $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
KH() { echo "document.querySelector('#$1 iframe')"; }
MAN="document.body.dataset.man"
DANG="[...document.querySelectorAll('aside .rail-item.on .chu')].map(n=>n.textContent).join()"
TRANG="(f=>{try{return f.contentWindow.location.pathname}catch(e){return '-'}})"
CHU="(f=>{try{return f.contentDocument.body.textContent.replace(/\\s+/g,' ')}catch(e){return ''}})"
CD="$(KH cd-khung).contentDocument"
{ echo "ngu 3500"; echo "theme dark"; echo "js localStorage.removeItem('jig-giao-dien');gdRail();'ok'"
  # 2: ⌘4 GitLab, 3: ⌘6 Argo CD, 4: ⌘1 Jenkins (phím thật): màn riêng, ô rail sáng đúng chỗ
  echo "cmd 4 21"; echo "ngu 2500"; echo "js [$MAN,$DANG,$TRANG($(KH gt-khung))].join('|')"; echo "chup $C/git.png"
  echo "cmd 6 22"; echo "ngu 2500"; echo "js [$MAN,$DANG,$TRANG($(KH ar-khung))].join('|')"; echo "chup $C/argo.png"
  echo "cmd 1 18"; echo "ngu 1200"; echo "js [$MAN,$DANG,$TRANG($(KH jk-khung))].join('|')"; echo "chup $C/jenkins.png"
  # 5: GitLab lỗi chỉ ở màn GitLab: GitLab báo không đọc được MR; Jenkins, Argo CD, Waiting không nói gì về MR
  echo "js [/Could not read merge requests\\./.test($CHU($(KH gt-khung))),/Could not read merge requests|Cannot reach GitLab/.test($CHU($(KH jk-khung))+$CHU($(KH ar-khung))+$CHU($(KH ct-khung)))].join('|')"
  # 6: chín ô rail (bảy Công cụ, Find, Setup) nằm gọn trong cửa sổ, không chồng nhau
  echo "js (()=>{const r=[...document.querySelectorAll('aside .rail > .rail-item')].filter(n=>!n.hidden&&n.getBoundingClientRect().height>0).map(n=>n.getBoundingClientRect()).sort((a,b)=>a.top-b.top);return [r.length,r.every((x,i)=>!i||x.top>=r[i-1].bottom-0.5),r[r.length-1].bottom<=innerHeight].join('|')})()"
  # 7: mỗi Công cụ là một trang riêng của cầu
  echo "js ['cho','jenkins','git','argo','secret','ssh','api'].map(m=>{chuyen(m);return $TRANG(document.querySelector('#man-'+m+' iframe'))}).join(',')"
  # 8: thứ tự lưu từ bản năm mục: giữ nguyên, GitLab và Argo CD vào sau Jenkins
  echo "js localStorage.setItem('jig-giao-dien','{\"thu_tu\":[\"ssh\",\"secret\",\"jenkins\",\"api\",\"cho\"]}');gdRail();[...document.querySelectorAll('aside .rail > .rail-item .chu')].map(n=>n.textContent).join()"
  # 9: Setup › Tools › Tools on the rail có đủ bảy Công cụ, cùng thứ tự với rail
  echo "js chuyen('cai-dat');$(KH cd-khung).contentWindow.JIG.setup.moO('tools');'ok'"; echo "ngu 900"
  echo "js [...$CD.querySelectorAll('[data-rail]')].map(x=>x.dataset.rail).join()"
  echo "chup $C/setup-tools.png"
  echo "js localStorage.removeItem('jig-giao-dien');gdRail();chuyen('jenkins');'ok'"
  # 12: ⌘⇧P có Go to GitLab, Go to Argo CD, Go to Waiting
  echo "cmd p 35 shift"; echo "ngu 700"; echo "js (()=>{const o=document.querySelector('#bang-o');o.value='go to';o.dispatchEvent(new Event('input'));return [...document.querySelectorAll('#bang-ds .bang-dong')].map(n=>n.textContent).join(' ; ')})()"
  echo "het"; } > "$W/kb.txt"
env WK_GIA_KHUNG=1 WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_tb_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem 'FR-126 ⌘4 mở GitLab: màn riêng /git, ô rail GitLab sáng' "$([ "$(J 2)" = 'git|GitLab|/git' ] && echo 1)" "$(J 2)"
kiem 'FR-126 ⌘6 mở Argo CD: màn riêng /argo' "$([ "$(J 3)" = 'argo|Argo CD|/argo' ] && echo 1)" "$(J 3)"
kiem 'FR-126 ⌘1 Jenkins: màn riêng /jenkins' "$([ "$(J 4)" = 'jenkins|Jenkins|/jenkins' ] && echo 1)" "$(J 4)"
kiem 'FR-126 GitLab lỗi: chỉ GitLab báo không đọc được MR, Jenkins, Argo CD, Waiting không bị kéo theo' "$([ "$(J 5)" = 'true|false' ] && echo 1)" "$(J 5)"
kiem 'FR-126 rail chín ô không chồng nhau, nằm gọn trong cửa sổ' "$([ "$(J 6)" = '9|true|true' ] && echo 1)" "$(J 6)"
kiem 'FR-126 bảy Công cụ là bảy trang riêng của cầu' "$([ "$(J 7)" = '/cho,/jenkins,/git,/argo,/secret,/ssh,/api' ] && echo 1)" "$(J 7)"
kiem 'FR-126 thứ tự lưu từ bản năm mục: giữ nguyên, GitLab và Argo CD vào sau Jenkins' "$([ "$(J 8)" = 'SSH,Secrets,Jenkins,GitLab,Argo CD,API,Waiting,Find,Setup' ] && echo 1)" "$(J 8)"
kiem 'FR-213 Setup › Tools on the rail có đủ bảy Công cụ, cùng thứ tự với rail (M-ST14)' "$([ "$(J 10)" = 'ssh,secret,jenkins,git,argo,api,cho' ] && echo 1)" "$(J 10)"
kiem 'FR-126 Bảng lệnh có Go to GitLab, Go to Argo CD, Go to Waiting' "$(echo "$(J 12)" | grep -q 'Go to GitLab' && echo "$(J 12)" | grep -q 'Go to Argo CD' && echo "$(J 12)" | grep -q 'Go to Waiting' && echo 1)" "$(J 12)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

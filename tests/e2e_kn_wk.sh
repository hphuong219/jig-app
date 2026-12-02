#!/bin/bash
# FR-104 trên Jig Midnight (FR-168, M-K1): chỉ báo Connections nằm một chỗ ở topbar của khung (prototype không có nút riêng trong từng màn), trên WebKit thật.
# Chạy trong cầu thử: CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_kn_wk.sh
# /ket-noi giả ở tests/wk_kn_gia.js (khung chính: GitLab lỗi, Jenkins ok, AWS sắp hết hạn, Argo chưa đăng nhập); các màn và Setup là trang thật của cầu thử.
# Giữ đủ ý kiểm của bản 1.22: mỗi màn có topbar đều thấy đúng một nút «GitLab not working»; hộp mở ngay dưới nút, bốn dịch vụ, focus ở Check now, không tràn;
# Esc đóng và trả focus; Fix in Setup của GitLab mở Setup › Connections, focus trong thẻ GitLab.
# Đổi theo prototype (D-01): màn SSH là màn tràn (prototype screens/ssh.js:47 JIG.fullView(true), app.js:158 ẩn topbar), nên ở SSH không có topbar và
# không có nút; khẳng định «SSH có Phiên vẫn thấy nút» thay bằng: SSH có Phiên thì topbar ẩn đúng prototype, rời SSH là nút hiện lại và bấm được.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-kn; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-104 $1"; else echo "HONG FR-104 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-104 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
CD="document.querySelector('#cd-khung iframe').contentDocument"
# mọi tài liệu đang có (khung và các màn đã nạp): đếm nút chỉ báo ở đâu cũng tính
DOCS="[document,...[...document.querySelectorAll('section.man iframe')].map(f=>{try{return f.contentDocument}catch(e){return null}}).filter(Boolean)]"
NUT="document.querySelector('.topbar .j-kn')"
THAY="(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b?1:0})"
{ echo "ngu 3500"; echo "theme dark"; echo "ngu 600"
  # 1: từng màn: nút ở topbar thấy được (không bị che), chữ là tiêu đề của /ket-noi; SSH là màn tràn (không topbar); cả app chỉ có đúng một nút
  echo "js ['cho','jenkins','git','argo','secret','ssh','api','cai-dat'].map(m=>{chuyen(m);const b=$NUT;return m+':'+(b?$THAY(b):0)+':'+(b?b.textContent:'-')}).join(' ')+'|'+$DOCS.reduce((n,d)=>n+d.querySelectorAll('.j-kn').length,0)"
  echo "js chuyen('jenkins');'ok'"; echo "ngu 600"; echo "chup $C/jenkins.png"
  # 3: bấm nút: hộp mở ngay dưới nút, bốn dịch vụ, focus ở Check now, không tràn mép phải
  echo "js (()=>{const b=$NUT;b.click();const h=document.querySelector('#kn-hop'),r=h.getBoundingClientRect(),n=b.getBoundingClientRect();return [h.hidden,document.querySelectorAll('#kn-ds .kn-dong').length,document.activeElement.id,Math.round(r.top-n.bottom),r.right<=innerWidth,b.getAttribute('aria-expanded')].join('|')})()"
  echo "chup $C/hop.png"
  # 4: Esc đóng hộp, focus về nút
  echo "js document.querySelector('#kn-hop').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));[document.querySelector('#kn-hop').hidden,document.activeElement===$NUT,$NUT.getAttribute('aria-expanded')].join('|')"
  # 5, 6: SSH có Phiên: màn tràn, topbar ẩn như prototype; rời SSH thì nút hiện lại, bấm mở được hộp
  echo "js chuyen('ssh');document.querySelector('#ssh-khung iframe').contentWindow.moHost('srv');'ok'"; echo "ngu 6000"; echo "chup $C/ssh-phien.png"
  echo "js (()=>{const d=document.querySelector('#ssh-khung iframe').contentDocument;const t=document.querySelector('.topbar');const a=[!!d.querySelector('.sh-xt,.xterm'),document.body.classList.contains('full-view'),getComputedStyle(t).display];chuyen('jenkins');const b=$NUT;b.click();const h=document.querySelector('#kn-hop');const r=[...a,$THAY(b),h.hidden].join('|');document.querySelector('#kn-dong').click();return r})()"
  # 7: Fix in Setup của GitLab: mở Setup › Connections, focus trong thẻ GitLab
  echo "js $NUT.click();[...document.querySelectorAll('#kn-ds .kn-dong')][1].querySelector('button').click();'ok'"; echo "ngu 900"
  echo "js (()=>{const d=$CD,a=d.activeElement;return [document.body.dataset.man,d.querySelector('.st-nav [aria-selected=true]')&&d.querySelector('.st-nav [aria-selected=true]').dataset.tab,a&&!!a.closest('[data-conn=gitlab]'),a&&a.tagName,document.querySelector('#kn-hop').hidden].join('|')})()"
  echo "chup $C/setup.png"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_kn_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem 'mỗi màn có topbar (7 màn kể cả Setup) đều thấy nút GitLab not working, không bị che; SSH tràn màn như prototype; cả app chỉ có một nút' "$([ "$(J 1)" = 'cho:1:GitLab not working jenkins:1:GitLab not working git:1:GitLab not working argo:1:GitLab not working secret:1:GitLab not working ssh:0:GitLab not working api:1:GitLab not working cai-dat:1:GitLab not working|1' ] && echo 1)" "$(J 1)"
kiem 'bấm nút: hộp mở ngay dưới nút, bốn dịch vụ, focus vào Check now, không tràn mép phải, aria-expanded' "$(echo "$(J 3)" | awk -F'|' '{exit !($1=="false" && $2==4 && $3=="kn-moi" && $4>=0 && $4<=12 && $5=="true" && $6=="true")}' && echo 1)" "$(J 3)"
kiem 'Esc đóng hộp, focus về nút' "$([ "$(J 4)" = 'true|true|false' ] && echo 1)" "$(J 4)"
kiem 'SSH có Phiên: màn tràn, topbar ẩn như prototype; rời SSH thì nút hiện lại, bấm mở được hộp' "$([ "$(J 6)" = 'true|true|none|1|false' ] && echo 1)" "$(J 6)"
kiem 'Fix in Setup của GitLab mở Setup › Connections, focus vào nút trong thẻ GitLab, hộp đóng' "$([ "$(J 8)" = 'cai-dat|connections|true|BUTTON|true' ] && echo 1)" "$(J 8)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

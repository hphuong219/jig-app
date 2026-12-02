#!/bin/bash
# Explorer của màn SSH Midnight trên WebKit thật (FR-205, D-25: Explorer nằm trong màn, không còn cột ở shell). Viết lại từ bản 1.22 (FR-118, thanh bên ở shell),
# giữ ý kiểm: có Phiên thì Explorer hiện cạnh vùng làm việc; đầu Explorer bấm trúng (tay kéo không che); ⌘B ẩn và hiện lại, rail còn; rời SSH (không qua hash,
# qua rail) thì màn khác sát rail, không còn cột trống; về SSH thì Explorer như lúc rời.
#   CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_ben_wk.sh
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-ben; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   BEN $1"; else echo "HONG BEN $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG BEN không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
F="document.querySelector('#ssh-khung iframe')"; SW="$F.contentWindow"; S="$F.contentDocument"
# man | Explorer rộng | Explorer ẩn | trái vùng làm việc so với phải Explorer | trái khung màn so với phải rail (#rail; aside là display:contents) | cột Explorer cũ của shell
DO="(()=>{const m=document.body.dataset.man,rl=Math.round(document.querySelector('#rail').getBoundingClientRect().right),nav=document.querySelector('#ssh-nav'),nv=nav?getComputedStyle(nav).display:'none',f=document.querySelector('section.man.dang iframe');const fl=f?Math.round(f.getBoundingClientRect().left):-1;if(m!=='ssh')return [m,'-','-','-',fl-rl,nv].join('|');const d=$S,g=d.querySelector('.sh-grid'),s=d.querySelector('.sh-side').getBoundingClientRect(),x=d.querySelector('.sh-main').getBoundingClientRect();return [m,Math.round(s.width),g.classList.contains('hide'),Math.round(x.left-s.right),fl-rl,nv].join('|')})()"
# đầu Explorer và hàng host: mọi nút nằm trọn trong cột và bấm trúng chính nó (không bị tay kéo .sh-drag che); hàng host cao 36
NUT="(()=>{const d=$S,s=d.querySelector('.sh-side').getBoundingClientRect(),n=[d.querySelector('.sh-hp-btn'),...d.querySelectorAll('.sh-ex-h .btn,.sh-path .btn')].filter(b=>b&&b.getClientRects().length),sai=n.filter(b=>{const q=b.getBoundingClientRect(),e=d.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return q.right>s.right-4||q.left<s.left||!(e===b||b.contains(e))}).map(b=>b.getAttribute('aria-label')||b.textContent.trim());return [n.length,sai.join(',')||'-',Math.round(d.querySelector('.sh-hp-btn').getBoundingClientRect().height)].join('|')})()"
{ echo "ngu 3500"; echo "theme light"; echo "js location.hash='#ssh';'ok'"; echo "ngu 800"
  echo "js $SW.moHost('srv');'ok'"; echo "ngu 7000"
  echo "js 'mo|'+$DO"; echo "chup $C/ben-ssh.png"
  echo "js 'nut|'+$NUT"
  # ⌘B (phím thật, app/phim.js báo shell, shell chuyển lệnh ben-doi cho màn): Explorer co về 0, rail còn; nút đầu hàng tab đổi chữ
  echo "js $SW.focus();$S.querySelector('.sh-tab.on')?.focus();'ok'"; echo "cmd b 11"; echo "ngu 700"
  echo "js 'an|'+$DO+'|'+getComputedStyle(document.querySelector('#rail')).display+'|'+$S.querySelector('[data-side]').getAttribute('data-tip')"; echo "chup $C/ben-an.png"
  # nút Explorer ở đầu hàng tab: hiện lại
  echo "js $S.querySelector('[data-side]').click();'ok'"; echo "ngu 700"; echo "js 'hien|'+$DO+'|'+$S.querySelector('[data-side]').getAttribute('data-tip')"
  # rời SSH bằng đường không đổi hash (như Fix in Setup của Connections)
  echo "js chuyen('cai-dat');'ok'"; echo "ngu 900"
  echo "js 'setup|'+$DO"; echo "chup $C/ben-setup.png"
  # rời bằng rail (đổi hash) sang Jenkins
  echo "js location.hash='#ssh';'ok'"; echo "ngu 800"; echo "js document.querySelector('aside a.muc[data-man=jenkins]').click();'ok'"; echo "ngu 900"
  echo "js 'jk|'+$DO"
  # về SSH bằng rail: Explorer như lúc rời (hiện), Phiên còn, tab terminal còn
  echo "js document.querySelector('aside a.muc[data-man=ssh]').click();'ok'"; echo "ngu 1000"
  echo "js 've|'+$DO+'|'+$S.querySelectorAll('.sh-tab:not(.sh-new):not(.file)').length"; echo "chup $C/ben-ve.png"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_kn_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
K() { grep "^js = $1|" "$W/ra.txt" | tail -1 | sed "s/^js = $1|//; s/ *\$//"; }
chk() { kiem "$1" "$(echo "$(K "$2")" | awk -F'|' "{exit !($3)}" && echo 1)" "$(K "$2")"; }
chk 'màn SSH có Phiên: Explorer 300 px trong màn, vùng làm việc sát phải Explorer, khung màn sát rail, không còn cột Explorer ở shell' mo '$1=="ssh" && $2==300 && $3=="false" && $4>=-1 && $4<=1 && $5>=-1 && $5<=2 && $6=="none"'
chk 'hàng host và đầu Explorer: mọi nút nằm trọn trong cột và bấm trúng chính nó (tay kéo không che), hàng host cao 36' nut '$1>=7 && $2=="-" && $3==36'
chk '⌘B: Explorer co về 0, rail còn, nút đầu hàng tab ghi Show Explorer ⌘B' an '$1=="ssh" && $2<=1 && $3=="true" && $7!="none" && $8=="Show Explorer ⌘B"'
chk 'nút Explorer ở hàng tab: Explorer hiện lại 300 px' hien '$1=="ssh" && $2==300 && $3=="false" && $7=="Hide Explorer ⌘B"'
chk 'rời SSH không qua hash (Fix in Setup): màn Setup sát rail, không còn cột trống' setup '$1=="cai-dat" && $5>=-1 && $5<=2 && $6=="none"'
chk 'rời SSH bằng rail: màn Jenkins sát rail' jk '$1=="jenkins" && $5>=-1 && $5<=2 && $6=="none"'
chk 'về SSH bằng rail: Explorer hiện như lúc rời, tab terminal của Phiên còn' ve '$1=="ssh" && $2==300 && $3=="false" && $7>=1'
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

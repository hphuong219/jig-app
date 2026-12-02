#!/bin/bash
# FR-205 (Midnight, thay FR-62 của 1.22): hàng host trên Explorer, menu ▾ mọi host, Add host, việc Session ở menu chuột phải của tab terminal (M-S11), rail,
# trên WebKit thật. Chạy trong cầu thử: CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_host_wk.sh
# Rail (shell): nhãn theo prototype (FR-168), cỡ ô của prototype thay ô 48 px của 1.22. Prototype không có số Phiên trên ô SSH của rail (chỉ Waiting có số),
# nên «Phiên còn sống» đo bằng tab và badge Open của menu host thay cho #n-ssh.
# Thêm Host thứ hai "srv2" vào ~/.ssh/config thử (cùng sshd thử của "srv"), mở cả hai, rồi đo. Ý kiểm giữ từ bản 1.22: hàng host bấm trúng, đủ trạng thái,
# chọn host khác là chuyển trong một lần bấm và Phiên kia còn sống, Disconnect đúng host, ẩn Explorer, rail. Phần ⋯ Session và ✕ trong danh sách của 1.22
# dời vào menu chuột phải của tab terminal (Q-M1, FR-205, M-S11); danh sách Phiên thành danh sách mọi host có badge Open (FR-205).
# Add host (FR-205): ghi ~/.ssh/jig_hosts thử ($T/jig_hosts, cạnh ~/.ssh/config thử), hỏi bastion khi env chưa có, hỏi thêm Include một lần.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-host; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-205 $1"; else echo "HONG FR-205 $1 ${3:-}"; hong=$((hong+1)); fi; }
sed 's/^Host srv$/Host srv2/' "$T/cfg" > "$W/cfg2" && cat "$W/cfg2" >> "$T/cfg"
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-205 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
F="document.querySelector('#ssh-khung iframe')"; S="$F.contentDocument"; SW="$F.contentWindow"
HANG="$S.querySelector('[data-hpname]').textContent+' '+$S.querySelector('[data-hpn]').textContent"
BAM="(q=>{const n=$S.querySelector(q),r=n.getBoundingClientRect(),e=$S.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e===n||n.contains(e)})"
DS="[...$S.querySelectorAll('[data-hosts] [data-h]')].map(b=>b.dataset.h+':'+(b.querySelector('.badge')?b.querySelector('.badge').textContent:'-')).join(',')"
GO="(v=>{const i=$S.querySelector('[data-hq]');i.value=v;i.dispatchEvent(new ($SW.Event)('input',{bubbles:true}));return 'ok'})"
TAB="[...$S.querySelectorAll('.sh-tab:not(.sh-new):not(.file)')].map(t=>t.querySelector('.mono').textContent+(t.classList.contains('on')?'*':'')).join(',')"
PHAI="(n=>{const r=n.getBoundingClientRect();n.dispatchEvent(new ($SW.MouseEvent)('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:r.left+12,clientY:r.top+12}));return 'ok'})"
MUC="[...$S.querySelectorAll('.sh-menu button')].map(b=>b.textContent.trim()).join(',')"
HOP="(()=>{const b=[...$S.querySelectorAll('.backdrop')].filter(x=>!x.classList.contains('out')).pop();return b?b.querySelector('h2').textContent:'-'})()"
NUTHOP="(t=>{const b=[...$S.querySelectorAll('.backdrop')].filter(x=>!x.classList.contains('out')).pop();[...b.querySelectorAll('.modal-foot .btn')].find(x=>x.textContent.trim()===t).click();return 'ok'})"
O="(q,v)=>{const i=[...$S.querySelectorAll('.backdrop')].filter(x=>!x.classList.contains('out')).pop().querySelector(q);i.value=v;i.dispatchEvent(new ($SW.Event)('input',{bubbles:true}));i.dispatchEvent(new ($SW.Event)('change',{bubbles:true}))}"
{ echo "ngu 3500"; echo "theme light"; echo "js chuyen('ssh');'ok'"; echo "ngu 800"
  echo "js $SW.moHost('srv');'ok'"; echo "ngu 6000"
  echo "js $SW.moHost('srv2');'ok'"; echo "ngu 7000"
  # hàng host: cao 36, trên Explorer, bấm trúng; màn SSH không topbar, hàng tab ở đỉnh; số terminal của host đang chọn kèm title
  echo "js 'hang|'+(()=>{const n=$S.querySelector('.sh-hp-btn').getBoundingClientRect(),e=$S.querySelector('.sh-ex').getBoundingClientRect(),t=$S.querySelector('.sh-tabs').getBoundingClientRect();return [$HANG,Math.round(n.height),n.bottom<=e.top+1,$BAM('.sh-hp-btn'),t.top<=8,$S.querySelector('[data-hpn]').title,$S.body.classList.contains('full-view')].join('|')})()"
  echo "chup $C/host.png"; echo "theme dark"; echo "ngu 600"; echo "chup $C/host-toi.png"; echo "theme light"; echo "ngu 400"
  # menu ▾: mọi host, badge Open cho host có Phiên, x of y hosts, ô lọc nhận con trỏ, menu nằm gọn trong cột, Add host bấm trúng
  echo "js $S.querySelector('.sh-hp-btn').click();'ok'"; echo "ngu 500"
  echo "js 'menu|'+(()=>{const m=$S.querySelector('[data-hpmenu]').getBoundingClientRect(),a=$S.querySelector('.sh-side').getBoundingClientRect();return [$DS,$S.querySelector('[data-hcount]').textContent,$S.activeElement.getAttribute('placeholder'),m.left>=a.left-1&&m.right<=a.right+1,$BAM('[data-add-host]'),$S.querySelector('.sh-hp-btn').getAttribute('aria-expanded')].join('|')})()"
  echo "chup $C/host-ds.png"
  echo "js $GO('srv2')"; echo "ngu 300"; echo "js 'loc|'+$DS+'|'+$S.querySelector('[data-hcount]').textContent"
  echo "js $GO('khong-co')"; echo "ngu 300"; echo "js 'rong|'+$S.querySelector('[data-hosts]').textContent.trim()+'|'+$S.querySelector('[data-hcount]').textContent"
  echo "js $GO('')"; echo "ngu 300"
  # chọn srv là chuyển trong một lần bấm, Phiên srv2 vẫn sống, menu đóng
  echo "js $S.querySelector('[data-hosts] [data-h=srv]').click();'ok'"; echo "ngu 1500"
  echo "js 'chuyen|'+[$HANG,$TAB,$DS,$S.querySelector('[data-hpmenu]').hidden].join('|')"
  # việc Session của 1.22 (⋯) ở menu chuột phải của tab terminal (M-S11)
  echo "js $PHAI($S.querySelector('.sh-tab.on'))"; echo "ngu 400"; echo "js 'phien|'+$MUC"; echo "chup $C/host-lam.png"
  echo "js $SW.document.querySelector('.sh-menu')?.remove();'ok'"
  # Disconnect srv2 từ menu tab của srv2: hộp của đúng Host (Host không giữ tmux), Phiên srv còn
  echo "js [...$S.querySelectorAll('.sh-tab')].find(t=>t.querySelector('.mono')?.textContent==='srv2').click();'ok'"; echo "ngu 900"
  echo "js $PHAI($S.querySelector('.sh-tab.on'))"; echo "ngu 400"
  echo "js [...$S.querySelectorAll('.sh-menu button')].find(b=>b.textContent.trim()==='Disconnect').click();'ok'"; echo "ngu 800"
  echo "js 'ngat|'+$HOP"; echo "chup $C/host-ngat.png"
  echo "js $NUTHOP('Disconnect')"; echo "ngu 4500"
  echo "js 'con|'+[$HANG,$TAB,$DS].join('|')"
  # ẩn Explorer: nút Explorer còn ở đầu hàng tab; cụm phải của tab terminal: Ask Claude, Clear, Detach
  echo "js $S.querySelector('[data-side]').click();'ok'"; echo "ngu 700"
  echo "js 'an|'+[$S.querySelector('.sh-grid').classList.contains('hide'),$BAM('[data-side]'),[...$S.querySelectorAll('.sh-tabs>.btn:not([data-side])')].map(b=>b.textContent.trim()||b.getAttribute('aria-label')).join()].join('|')"; echo "chup $C/host-an.png"
  echo "js $S.querySelector('[data-side]').click();'ok'"; echo "ngu 600"
  # Add host: Host or IP, Environment, câu bastion; env chưa có bastion thì hỏi; ~/.ssh/config thử chưa Include thì hỏi; xong thì host có trong danh sách
  echo "js $S.querySelector('.sh-hp-btn').click();$S.querySelector('[data-add-host]').click();'ok'"; echo "ngu 600"
  echo "js 'them|'+$HOP+'|'+[...$S.querySelectorAll('.backdrop:not(.out) .field label')].map(l=>l.textContent).join(',')+'|'+/Jig connects through the bastion of the environment with your SSH key\\./.test($S.querySelector('.backdrop:not(.out)').textContent)"
  echo "chup $C/host-them.png"
  echo "js ($O)('[data-ah]','10.20.21.30');$NUTHOP('Add host')"; echo "ngu 1200"
  echo "js 'bastion|'+[...$S.querySelectorAll('.backdrop:not(.out) .field label')].map(l=>l.textContent).join(',')"
  echo "js ($O)('[data-bastion]','srv');$NUTHOP('Add host')"; echo "ngu 1200"
  echo "js 'include|'+$HOP"
  echo "js $NUTHOP('Add Include')"; echo "ngu 2000"
  echo "js 'xong|'+[$S.querySelector('.toasts')?.textContent.includes('Host added'),[...$S.querySelectorAll('[data-hosts] [data-h]')].map(b=>b.dataset.h).join(',')].join('|')"
  # rail của prototype (FR-168): thứ tự và nhãn, ô không chồng nhau, chữ vừa ô. Waiting mở màn Waiting và chỉ ô đó được tô
  echo "js 'rail|'+(()=>{const l=[...document.querySelectorAll('aside .rail .rail-item')].filter(n=>!n.hidden&&n.getClientRects().length),r=l.map(n=>n.getBoundingClientRect()),y=[...r].sort((a,b)=>a.top-b.top);return [l.map(n=>n.querySelector('.chu').textContent).join(','),r.every(x=>x.width>=40&&x.height>=40),y.every((x,i)=>!i||x.top>=y[i-1].bottom-0.5)&&y[y.length-1].bottom<=innerHeight,l.every(n=>n.querySelector('.chu').getBoundingClientRect().width<=n.getBoundingClientRect().width)].join('|')})()"
  echo "js document.querySelector('#rail-cho').click();'ok'"; echo "ngu 900"
  echo "js 'cho|'+[document.body.dataset.man,[...document.querySelectorAll('aside .muc.dang .chu')].map(n=>n.textContent).join()].join('|')"; echo "chup $C/rail.png"
  echo "js document.querySelector('aside a.muc[data-man=jenkins]').click();'ok'"; echo "ngu 700"
  echo "js 'jk|'+[document.querySelector('#man-cho').classList.contains('dang'),[...document.querySelectorAll('aside .muc.dang .chu')].map(n=>n.textContent).join()].join('|')"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_kn_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
K() { grep "^js = $1|" "$W/ra.txt" | tail -1 | sed "s/^js = $1|//; s/ *\$//"; }
la() { kiem "$1" "$([ "$(K "$2")" = "$3" ] && echo 1)" "$(K "$2")"; }
la 'hàng host trên Explorer (36 px, bấm trúng), số terminal kèm title; màn SSH tràn màn hình, hàng tab ở đỉnh' hang 'srv2 1|36|true|true|true|1 terminal on this host|true'
la 'menu ▾: mọi host kèm Open cho host có Phiên, 2 of 2 hosts, con trỏ ở Filter hosts, gọn trong cột, Add host bấm trúng' menu 'srv:Open,srv2:Open|2 of 2 hosts|Filter hosts|true|true|true'
la 'lọc theo tên' loc 'srv2:Open|1 of 2 hosts'
la 'lọc không ra: No host matches' rong 'No host matches|0 of 2 hosts'
la 'chọn srv là chuyển trong một lần bấm, Phiên srv2 vẫn sống (tab và badge Open), menu đóng' chuyen 'srv 1|srv*,srv2|srv:Open,srv2:Open|true'
kiem 'chuột phải tab terminal có việc Session của 1.22 (M-S11)' "$(K phien | grep -q '^Extend session…,Saved commands…,Ports…,Disconnect,' && echo 1)" "$(K phien)"
la 'Disconnect từ menu tab srv2 mở hộp của đúng Host' ngat 'Disconnect srv2?'
la 'Disconnect xong còn một Phiên srv (srv2 hết badge Open)' con 'srv 1|srv*|srv:Open,srv2:-'
la 'ẩn Explorer: nút Explorer còn ở đầu hàng tab, cụm phải là Ask Claude, Clear, Detach' an 'true|true|Ask Claude,Clear,Detach'
la 'Add host: Host or IP, Environment, câu bastion' them 'Add host|Host or IP,Environment|true'
kiem 'env chưa có bastion thì hỏi Bastion of <env>' "$(K bastion | grep -Eq '^Host or IP,Environment,Bastion of [A-Z]+$' && echo 1)" "$(K bastion)"
la '~/.ssh/config chưa Include thì hỏi một lần' include 'Add Include to ~/.ssh/config?'
kiem 'xong: toast Host added, host mới trong danh sách' "$(K xong | grep -q '^true|.*10\.20\.21\.30' && echo 1)" "$(K xong)"
kiem 'tệp riêng có khối Host với ProxyJump là bastion vừa gõ' "$(grep -q '^Host 10.20.21.30$' "$T/jig_hosts" 2>/dev/null && grep -q 'ProxyJump srv$' "$T/jig_hosts" && echo 1)" "$(tr '\n' ' ' < "$T/jig_hosts" 2>/dev/null)"
kiem '~/.ssh/config thử có dòng Include ở đầu, khối cũ còn nguyên' "$(head -1 "$T/cfg" | grep -q '^Include .*jig_hosts$' && grep -q '^Host srv2$' "$T/cfg" && echo 1)" "$(head -1 "$T/cfg")"
la 'rail của prototype: đủ mục có chữ, ô ≥ 40 × 40, không chồng nhau, chữ vừa ô' rail 'Waiting,Jenkins,GitLab,Argo CD,Secrets,SSH,API,Find,Setup|true|true|true'
la 'Waiting mở màn Waiting, chỉ ô Waiting được tô' cho 'cho|Waiting'
la 'Jenkins rời Waiting, chỉ ô Jenkins được tô' jk 'false|Jenkins'
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

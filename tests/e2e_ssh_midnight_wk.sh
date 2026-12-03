#!/bin/bash
# Luồng chính của màn SSH Midnight trên WebKit thật, Host thử qua sshd, tmux trên Host thật, nhà riêng của Host trong thư mục thử:
#   CAU_SSH_GIU=1 THU_NHA=1 CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_ssh_midnight_wk.sh
# FR-207 (AC-300): Jump into folder, ↑ Up one level, ← Back. FR-208 (AC-301): Explorer tự đọc lại mỗi 10 giây, tệp mới có nhãn new, chân Updated.
# D-10 (AC-298): Detach một tab đóng tab đó, phiên tmux trên Host vẫn chạy; tab mới (+) nhận lại đúng phiên đó.
# FR-221 (AC-336, AC-337): Ports: mở một tunnel Mac → Host, bảng Forwarded có Open in browser tới http://localhost:<mac>/, Every time bật Yes;
# giết master ssh (ssh -O exit) thì mở lại Ports hàng ghi closed kèm Reopen (tunnel không lưu: tunnel đã lưu được tự mở lại khi nối lại); Stop hàng đã lưu thì còn hàng saved, not open có Open và Forget.
# FR-221 (AC-338): hàng tab hiện số tunnel sống, bấm mở Ports; giết master hay Stop thì số mất.
set -u
# Gọi thẳng (mac.py e2e tests/e2e_ssh_midnight_wk.sh) thì tự đi qua e2e_thu.sh với Host có tmux, nhà riêng, cổng riêng 8455 (không đụng 8461 mặc định)
[ -z "${T:-}" ] && { export CAU_SSH_GIU=1 THU_NHA=1 CONG=${CONG:-8455}; exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_ssh_midnight_wk.sh; }
MP=$((41000 + RANDOM % 8000))
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-mn; C=${CHUP:-$W}; N=$T/nha; mkdir -p "$W" "$C" "$N/proj/sub"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   SSH-M $1"; else echo "HONG SSH-M $1 ${3:-}"; hong=$((hong+1)); fi; }
[ "${CAU_SSH_GIU:-0}" = 1 ] && [ "${THU_NHA:-0}" = 1 ] || { echo "HONG SSH-M cần CAU_SSH_GIU=1 THU_NHA=1"; exit 3; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG SSH-M không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
echo '' > "$W/gia.js"
echo a > "$N/proj/a.txt"; echo b > "$N/proj/sub/b.txt"; echo n > "$N/notes.md"
F="document.querySelector('#ssh-khung iframe')"; S="$F.contentDocument"; SW="$F.contentWindow"
GOC="[...$S.querySelectorAll('.sh-crumb')].map(b=>b.textContent).join('/')+'|'+$S.querySelector('[data-back]').disabled+'|'+$S.querySelector('[data-upl]').disabled"
TAB="$S.querySelectorAll('.sh-tab:not(.sh-new):not(.file)').length"
{ echo "ngu 3500"; echo "theme light"; echo "js chuyen('ssh');'ok'"; echo "ngu 800"
  echo "js $SW.moHost('srv');'ok'"; echo "ngu 8000"
  echo "js 'dau|'+$GOC+'|'+!!$S.querySelector('.sh-row[data-p\$=\"/proj\"]')"
  # Jump into folder (nút trên hàng thư mục): thư mục thành gốc, cây trượt vào
  echo "js $S.querySelector('.sh-row[data-p\$=\"/proj\"] [data-a=jump]').click();'ok'"; echo "ngu 1500"
  echo "js 'jump|'+$GOC+'|'+$S.querySelector('.sh-tree').classList.contains('sh-rooted')+'|'+[...$S.querySelectorAll('.sh-row .sh-nm')].map(n=>n.textContent).join(',')"; echo "chup $C/mn-jump.png"
  echo "js $S.querySelector('[data-upl]').click();'ok'"; echo "ngu 1200"; echo "js 'up|'+$GOC"
  echo "js $S.querySelector('[data-back]').click();'ok'"; echo "ngu 1200"; echo "js 'back|'+$GOC"
  echo "js $S.querySelector('[data-back]').click();'ok'"; echo "ngu 1200"; echo "js 'back2|'+$GOC"
  # Explorer tự đọc lại: nền tạo tệp mới trên Host (khi thấy dấu), chờ quá 10 giây
  echo "js $S.querySelector('.sh-row[data-p\$=\"/proj\"] [data-a=jump]').click();'ok'"; echo "ngu 1200"
  # nhãn new chỉ giữ 6 giây: ghi lại lúc hàng mới có nhãn new (MutationObserver), không đọc một lần ở cuối
  echo "js (()=>{const w=$SW,d=w.document;w.__moi=false;new w.MutationObserver(()=>{if(d.querySelector('.sh-row.fresh[data-p\$=\"/proj/moi.log\"] .sh-newb'))w.__moi=true}).observe(d.querySelector('[data-ex]'),{subtree:true,childList:true,attributes:true});return 'ok'})()"
  echo "js document.title='MOI';'ok'"; echo "ngu 13500"
  echo "js 'doc|'+[$SW.__moi&&!!$S.querySelector('.sh-row[data-p\$=\"/proj/moi.log\"]'),$S.querySelector('[data-updt]').textContent,$S.querySelector('[data-upd]').title].join('|')"; echo "chup $C/mn-doc.png"
  # D-10: + mở tab thứ hai, Detach tab đó: tab đóng, tmux trên Host còn hai phiên (một không ai nối), + nhận lại phiên đó
  echo "js $S.querySelector('[data-new]').click();'ok'"; echo "ngu 6000"
  echo "js 'hai|'+$TAB"
  echo "js document.title='DEM1';'ok'"; echo "ngu 1500"
  echo "js $S.querySelector('[data-detach]').click();'ok'"; echo "ngu 3000"
  echo "js 'tach|'+[$TAB,$S.querySelector('.toasts')?.textContent.includes('Detached. tmux keeps srv running.')].join('|')"; echo "chup $C/mn-tach.png"
  echo "js document.title='DEM2';'ok'"; echo "ngu 1500"
  echo "js $S.querySelector('[data-new]').click();'ok'"; echo "ngu 7000"
  echo "js 'lai|'+$TAB"
  echo "js document.title='DEM3';'ok'"; echo "ngu 1500"
  # AC-336: tunnel Mac MP → Host localhost:MP qua master của Phiên, mở Ports bằng chuột phải tab terminal
  PORTS="$S.querySelector('.sh-tab.on').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:40,clientY:40}));[...$S.querySelectorAll('.sh-menu button')].find(b=>b.textContent.trim().startsWith('Ports')).click();'ok'"
  DONG="[...$S.querySelectorAll('.backdrop .modal-foot .btn')].find(b=>b.textContent.trim()==='Close').click();'ok'"
  HANG="$S.querySelector('.backdrop .sh-pt [data-id]')"
  echo "js $SW.fetch('/ssh/cong',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({host:'srv',kieu:'L',mac:$MP,xa:$MP,dich:'localhost'})});'ok'"; echo "ngu 2500"
  # AC-338: số tunnel sống trên hàng tab (ảnh trạng thái đổi số → GET kiem=1), bấm số mở Ports
  PC="$S.querySelector('.sh-tabs [data-ports]')"
  echo "js 'pso|'+[$PC?.querySelector('.badge')?.textContent,$PC?.getAttribute('aria-label')].join('|')"
  echo "js $PC.click();'ok'"; echo "ngu 4000"
  echo "js 'pbam|'+[!!$S.querySelector('.backdrop .sh-pt'),/Ports on srv/.test($S.querySelector('.backdrop')?.textContent||'')].join('|')"
  echo "js $DONG"; echo "ngu 800"
  echo "js $PORTS"; echo "ngu 2500"
  echo "js 'pmo|'+[[...$S.querySelectorAll('.backdrop .sh-pt thead th')].map(t=>t.textContent).join(','),$HANG?.querySelector('a[data-open]')?.getAttribute('href'),$HANG?.getAttribute('title'),$HANG?.querySelector('[data-keep]')?.textContent].join('|')"; echo "chup $C/mn-ports.png"
  echo "js $HANG.querySelector('[data-keep]').click();'ok'"; echo "ngu 1500"
  echo "js 'pluu|'+$HANG?.querySelector('[data-keep]')?.textContent"
  # Every time về No trước khi giết master: tunnel đã lưu được cầu tự mở lại khi Phiên tự nối lại (sessions.py open_port_for), hàng sẽ hết closed
  echo "js $HANG.querySelector('[data-keep]').click();'ok'"; echo "ngu 1500"
  echo "js 'pluu0|'+$HANG?.querySelector('[data-keep]')?.textContent"
  echo "js $DONG"; echo "ngu 800"
  echo "js 'giet|ok'"; echo "ngu 3000"
  echo "js 'psodut|'+!$S.querySelector('.sh-tabs [data-ports]')"
  echo "js $PORTS"; echo "ngu 3000"
  echo "js 'pdut|'+[/closed/.test($HANG?.textContent||''),!!$HANG?.querySelector('[data-again]'),!$HANG?.querySelector('a[data-open]')].join('|')"; echo "chup $C/mn-ports-dut.png"
  # AC-338: Reopen khi master mới đã lên thì số trên hàng tab về 1
  echo "ngu 5000"; echo "js $HANG.querySelector('[data-again]').click();'ok'"; echo "ngu 2500"
  echo "js 'plai|'+[!/closed/.test($HANG?.textContent||''),$S.querySelector('.sh-tabs [data-ports] .badge')?.textContent].join('|')"
  # Every time Yes rồi Stop: còn hàng saved, not open; số trên hàng tab mất
  echo "js $HANG.querySelector('[data-keep]').click();'ok'"; echo "ngu 1500"
  echo "js $HANG.querySelector('[data-close]').click();'ok'"; echo "ngu 2000"
  echo "js 'pchua|'+[!$HANG,!!$S.querySelector('.backdrop [data-luu] [data-mo]'),!!$S.querySelector('.backdrop [data-luu] [data-quen]'),/saved, not open/.test($S.querySelector('.backdrop [data-luu]')?.textContent||'')].join('|')"
  echo "js 'pso0|'+!$S.querySelector('.sh-tabs [data-ports]')"
  echo "js $S.querySelector('.backdrop [data-luu] [data-quen]').click();'ok'"; echo "ngu 1500"
  echo "js 'pquen|'+/No forwarded ports/.test($S.querySelector('.backdrop .sh-pt tbody')?.textContent||'')"
  # AC-337: Listening là bảng Port | Program kèm Look again; ô thêm cổng có nhãn; đổi chiều sang Host → Mac thì câu giải thích đổi; ô Open every time
  FF="$S.querySelector('.backdrop [data-f]')"
  echo "js $S.querySelector('.backdrop [data-nghe-moi]').click();'ok'"; echo "ngu 2500"
  echo "js 'pnghe|'+[[...$S.querySelectorAll('.backdrop .sh-pn thead th')].map(t=>t.textContent).join(','),$S.querySelector('.backdrop [data-nghe-moi]')?.textContent,$S.querySelectorAll('.backdrop .sh-pn tbody tr td.mono').length>0].join('|')"
  echo "js (()=>{const f=$FF,i=f.querySelector('[data-m]');i.value='3000';i.dispatchEvent(new Event('input',{bubbles:true}));const x=f.querySelector('[data-x]');x.value='80';x.dispatchEvent(new Event('input',{bubbles:true}));return 'pgoiL|'+f.querySelector('[data-goi]').textContent})()"
  echo "js (()=>{const f=$FF,k=f.querySelector('[data-k]');k.value='R';k.dispatchEvent(new Event('change',{bubbles:true}));return 'pgoiR|'+[f.querySelector('[data-goi]').textContent,f.querySelector('[data-d]').closest('label').textContent.trim(),f.querySelector('[data-m]').closest('label').textContent.trim(),f.querySelector('[data-tu]').closest('label').textContent.trim()].join('|')})()"; echo "chup $C/mn-ports-them.png"
  echo "js $DONG"; echo "ngu 500"
  echo "het"; } > "$W/kb.txt"
HT() { TMUX_TMPDIR="$T/htm" /opt/homebrew/bin/tmux -L jig list-sessions -F '#{session_name} #{session_attached}' 2>/dev/null | sort; }
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1 &
WK=$!
# Mốc: đọc ra.txt của bộ lái tới khi thấy dòng của bước trước mốc. Tệp mới trên Host tạo sau bước back2 (kịch bản đã vào lại proj và chờ đọc lại);
# phiên tmux trên Host đếm sau các bước hai, tach, lai
cho_dong() { local n=0; until grep -q "^js = $1|" "$W/ra.txt" 2>/dev/null || [ $n -gt 600 ]; do sleep 0.2; n=$((n+1)); done; }
( cho_dong back2; sleep 2; touch "$N/proj/moi.log" ) & NEN=$!
cho_dong hai; sleep 0.5; P1=$(HT)
cho_dong tach; sleep 0.5; P2=$(HT)
cho_dong lai; sleep 0.5; P3=$(HT)
# AC-336: giết master ssh của Phiên srv (socket ControlMaster trong thư mục thử), tunnel đi theo
cho_dong giet; /usr/bin/ssh -F "$T/cfg" -o "ControlPath=$T/dk/%n" -O exit srv > "$W/giet.txt" 2>&1
wait $WK; kill $NEN 2>/dev/null; wait $NEN 2>/dev/null
sed 's/^/     /' "$W/ra.txt"
echo "     host tmux: [$P1] [$P2] [$P3]" | tr '\n' ';'; echo
K() { grep "^js = $1|" "$W/ra.txt" | tail -1 | sed "s/^js = $1|//; s/ *\$//"; }
la() { kiem "$1" "$([ "$(K "$2")" = "$3" ] && echo 1)" "$(K "$2")"; }
la 'FR-207: gốc là ~, Back khoá khi lịch sử rỗng, Up mở; có thư mục proj' dau '~|true|false|true'
kiem 'FR-207: Jump into folder: proj thành gốc, cây trượt vào, hàng của proj' "$(K jump | grep -q '^~/proj|false|false|true|sub,a.txt$' && echo 1)" "$(K jump)"
la 'FR-207: ↑ Up one level lên cha' up '~|false|false'
la 'FR-207: ← Back về gốc trước (proj)' back '~/proj|false|false'
la 'FR-207: Back thêm lần nữa về ~, lịch sử rỗng thì khoá' back2 '~|true|false'
kiem 'FR-208: đọc lại sau 10 giây thấy tệp mới (nhãn new), chân Updated, tooltip' "$(K doc | grep -Eq '^true\|Updated (just now|[0-9]+s ago)\|Explorer reads the open folders every 10 seconds$' && echo 1)" "$(K doc)"
la 'D-10: + mở tab thứ hai' hai '2'
la 'D-10: Detach đóng một tab, toast tmux keeps srv running' tach '1|true'
kiem 'D-10: trước Detach hai phiên tmux trên Host đều có người nối' "$([ "$(echo "$P1" | awk '$2>0' | wc -l | tr -d ' ')" = 2 ] && echo 1)" "$P1"
kiem 'D-10: sau Detach phiên trên Host vẫn còn hai, một phiên không ai nối' "$([ "$(echo "$P2" | grep -c .)" = 2 ] && [ "$(echo "$P2" | awk '$2==0' | wc -l | tr -d ' ')" = 1 ] && echo 1)" "$P2"
la 'D-10: + mở lại thành hai tab' lai '2'
kiem 'D-10: tab mới nhận lại phiên đã tách (vẫn hai phiên, đều có người nối)' "$([ "$(echo "$P3" | grep -c .)" = 2 ] && [ "$(echo "$P3" | awk '$2>0' | wc -l | tr -d ' ')" = 2 ] && echo 1)" "$P3"
la 'AC-338: mở 1 tunnel: hàng tab hiện số 1' pso '1|1 forwarded port on srv. Open Ports'
la 'AC-338: bấm số mở Ports của srv' pbam 'true|true'
la 'AC-338: giết master ssh: số trên hàng tab mất (tunnel đứt không đếm)' psodut true
la 'AC-338: Reopen tunnel đứt: hàng hết closed, số về 1' plai 'true|1'
la 'AC-338: Stop tunnel cuối: không còn số' pso0 true
la 'AC-336: Ports: cột Mac, Host, Direction, Every time; Mac → Host có Open in browser tới localhost:<mac>; rê ra câu đầy đủ; Every time No' pmo "Mac,Host,Direction,Every time,|http://localhost:$MP/|localhost:$MP on this Mac reaches localhost:$MP from the Host|No"
la 'AC-336: Every time bật thành Yes' pluu Yes
la 'AC-336: Every time tắt về No' pluu0 No
la 'AC-336: giết master ssh: hàng ghi closed, có Reopen, không còn Open in browser' pdut 'true|true|true'
la 'AC-336: Stop hàng đã lưu: còn hàng saved, not open có Open và Forget' pchua 'true|true|true|true'
la 'AC-336: Forget: không còn tunnel nào' pquen true
la 'AC-337: Listening có cột Port, Program và Look again; Look again vẽ lại các cổng đang nghe' pnghe 'Port,Program,|Look again|true'
la 'AC-337: ô thêm cổng Mac → Host: câu giải thích' pgoiL 'localhost:3000 on this Mac reaches localhost:80 from the Host. Only this Mac can use it.'
la 'AC-337: đổi sang Host → Mac: câu giải thích đổi, nhãn Target on Mac; ô có nhãn; có ô Open every time' pgoiR 'Port 80 on the Host reaches localhost:3000 from this Mac. Only the Host itself can use it.|Target on Mac|Port on this Mac|Open every time this Host connects'
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

#!/bin/bash
# FR-107, FR-111 (1.22) trong màn Jenkins Midnight (FR-181, §9 M-J9): Ask Claude about this failure trên WebKit thật.
# Chạy trong cầu thử: CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_hoi_wk.sh
# Cầu thử của e2e_thu.sh không có skill Jenkins: hàng build hỏng và Why failed? là dữ liệu giả, đặt bằng cách bọc window.fetch của iframe Jenkins
# cho đúng hai đường đọc (/jenkins/hang, /jenkins/vi-sao); mọi thứ khác (trang Jenkins, shell, trang SSH, /ssh/hoi-claude, tmux, sshd thử) là thật.
# claude giả bật bracketed paste, để tty ở raw và ghi mọi byte nhận được ra tệp: đo được chữ đến đúng là một lần dán và không có Return theo sau.
# Thay bản 1.22 (hộp build đỏ #bx, buildKhoi, .hop-pre của SSH 1.22): Midnight mở khung Why failed? ngay dưới hàng (FR-181), SSH hỏi bằng JIG.confirm.
# Ý kiểm giữ nguyên: stage lỗi, thời lượng, dòng lỗi tô, đủ nút; xem trước đã che secret; sang SSH, có tab claude, báo tự bấm Return; claude nhận đúng
# một lần dán, không Return, không secret. Cỡ nút: 1.22 đòi ≥ 28 px; Midnight là .btn.sm của prototype (--h-btn-sm 26 px, D-01), nên kiểm đúng 26 px.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-hoi; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-107 $1"; else echo "HONG FR-107 $1 ${3:-}"; hong=$((hong+1)); fi; }
printf '#!/bin/sh\necho "JIG-CLAUDE-GIA cwd=$(pwd)"\nprintf "\\033[?2004h"\nstty raw -echo\nexec cat > "%s/nhan.bin"\n' "$W" > "$T/gia/claude"; chmod +x "$T/gia/claude"
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-107 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
JW="document.querySelector('#jk-khung iframe').contentWindow"; JD="$JW.document"
S="document.querySelector('#ssh-khung iframe').contentDocument"; SW="document.querySelector('#ssh-khung iframe').contentWindow"
# Build hỏng ở Unit Test (FR-181: nút Rebuild, gợi ý «Fix the code…»), 1:35, log có một dòng mang secret để đo phần che ở SSH
ROW="{repo:'order-svc',nhom:'api',so:806,url:'https://j.example/job/AEH/job/pay/job/UAT/job/order-svc/806/',tt:'failed',kq:'FAILURE',tag:'rc-1.4.0',luc:Date.now()-600000,ms:95000,uoc:null,ai:'Phuong L',ai_id:'phuong',dau:null,bo:['Security Scans'],cur:2,cho_tu:null,tu_choi:'',hong:{n:'Unit Test',loai:'test',sua:'rebuild'},buoc:['Checkout','Build','Unit Test','SonarQube'].map((n,i)=>({n,st:i<2?'done':i===2?'fail':'todo',ms:1000}))}"
WHY="{url:'',stage:'Unit Test',loai:'test',kq:'FAILURE',nguyen_nhan:'npm ERR! Test failed',gach:['SessionController rejects expired token'],dong:[{chu:'> jest',loi:false},{chu:'npm ERR! Test failed DB_PASSWORD=hunter2',loi:true},{chu:'[Pipeline] }',loi:false}]}"
GIA="(()=>{const w=$JW,o=w.fetch.bind(w),R=(x)=>new w.Response(JSON.stringify(x),{headers:{'Content-Type':'application/json'}});w.fetch=async(u,op)=>{const p=String(u).split('?')[0];if(p==='/jenkins/hang'){const e=new URL(String(u),location.origin).searchParams.get('env');return R({hang:[$ROW],env:e,luc:'09:00:00',cum:[],thieu:[]});}if(p==='/jenkins/vi-sao')return R($WHY);return o(u,op);};w.document.querySelector('[data-refresh]').click();return 'ok'})()"
# toast của trang SSH sống 3,2 giây: ghi lại mọi toast từ lúc bấm Ask Claude
NGHE="(()=>{const d=$S;d.__toast=[];new MutationObserver(()=>d.querySelectorAll('.toasts .toast').forEach(t=>{const x=t.textContent.trim();if(!d.__toast.includes(x))d.__toast.push(x)})).observe(d.body,{childList:true,subtree:true});return 'ok'})()"
{ echo "ngu 3500"; echo "theme light"; echo "js chuyen('ssh');'ok'"; echo "ngu 800"
  echo "js $SW.moHost('srv');'ok'"; echo "ngu 7000"
  echo "js chuyen('jenkins');'ok'"; echo "ngu 1500"
  echo "js $GIA"; echo "ngu 1800"
  echo "js (()=>{const b=$JD.querySelector('.jk-row.st-failed [data-a=why]');if(!b)return 'KHONG-HANG|'+$JD.querySelector('[data-body]').textContent.slice(0,200);b.click();return 'ok'})()"; echo "ngu 1500"
  # khung Why failed?: stage lỗi, thời lượng dưới stepper, nguyên nhân, dòng lỗi tô, các nút, cỡ nút
  echo "js 'HOP|'+(()=>{const d=$JD,w=d.querySelector('.jk-why'),b=w?[...w.querySelectorAll('.btn-group .btn')]:[];return [w&&w.querySelector('.jk-why-h').textContent.trim(),(d.querySelector('.jk-row.st-failed .jk-note')||{}).textContent,w&&w.querySelector('.jk-cause').textContent,b.map(x=>x.textContent.trim()).join('+'),b.map(x=>Math.round(x.getBoundingClientRect().height)).join('+'),((w&&w.querySelector('.jk-why-log .l-err'))||{}).textContent].join('|')})()"
  echo "chup $C/hoi-why.png"; echo "theme dark"; echo "ngu 600"; echo "chup $C/hoi-why-toi.png"; echo "theme light"; echo "ngu 400"
  echo "js $NGHE"
  echo "js $JD.querySelector('.jk-why [data-a=ask]').click();'ok'"; echo "ngu 1500"
  # hộp xem trước ở SSH: câu hỏi hiện ra trước, value đã che, rồi mới Open Claude tab
  echo "js 'XEM|'+(()=>{const d=$S,m=[...d.querySelectorAll('.backdrop')].filter(b=>!b.classList.contains('out')).pop(),p=m&&m.querySelector('.sh-ask');return [document.body.dataset.man,!!p&&p.textContent.includes('hunter2'),!!p&&p.textContent.includes('DB_PASSWORD=[hidden]'),!!p&&p.textContent.includes('Why did this Jenkins build fail?'),m?[...m.querySelectorAll('.modal-foot .btn')].map(b=>b.textContent.trim()).join('+'):''].join('|')})()"
  echo "chup $C/hoi-xem.png"
  echo "js [...$S.querySelectorAll('.backdrop:not(.out) .modal-foot .btn')].find(b=>b.textContent.trim()==='Open Claude tab').click();'ok'"; echo "ngu 9000"
  # đã sang SSH, không còn hộp nào mở ở Jenkins, có tab claude mới, báo tự bấm Return
  echo "js 'SAU|'+[document.body.dataset.man,[...$JD.querySelectorAll('.backdrop')].filter(b=>!b.classList.contains('out')).length,$S.querySelectorAll('.sh-tab .sh-claude').length,($S.__toast||[]).join(' / ')].join('|')"
  echo "chup $C/hoi-ssh.png"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_kn_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
J() { grep "^js = $1|" "$W/ra.txt" | tail -1 | sed "s/^js = $1|//; s/ *$//"; }
kiem 'FR-111, FR-181 khung Why failed? dưới hàng: Failed at Unit Test, câu dưới stepper có thời lượng, nguyên nhân, dòng lỗi tô, Copy error + Full log + Ask Claude, nút .btn.sm 26 px' "$(echo "$(J HOP)" | awk -F'|' '{split($5,h,"+"); exit !($1=="Failed at Unit Test" && $2=="Failed at Unit Test · 1:35" && $3=="npm ERR! Test failed" && $4=="Copy error+Full log+Ask Claude about this failure" && h[1]==26 && h[2]==26 && h[3]==26 && $6 ~ /^npm ERR!/)}' && echo 1)" "$(J HOP)"
kiem 'hộp xem trước ở SSH: đã sang SSH, có câu hỏi, value secret đã che, Cancel và Open Claude tab' "$([ "$(J XEM)" = 'ssh|false|true|true|Cancel+Open Claude tab' ] && echo 1)" "$(J XEM)"
kiem 'bấm Open Claude tab: ở SSH, Jenkins không còn hộp mở, có tab claude, báo người dùng tự bấm Return' "$(echo "$(J SAU)" | awk -F'|' '{exit !($1=="ssh" && $2=="0" && $3>=1 && index($4, "Your question is typed into Claude on srv. Read it, then press Return to send.")>0)}' && echo 1)" "$(J SAU)"
B="$W/nhan.bin"; [ -f "$B" ] || : > "$B"
od -c "$B" | head -40 | sed 's/^/     od /'
kiem 'claude nhận đúng một lần dán (ESC[200~ … ESC[201~), có job, build, stage, dòng lỗi' "$(python3 - "$B" <<'P'
import sys; b=open(sys.argv[1],'rb').read()
ok=b.count(b'\x1b[200~')==1 and b.count(b'\x1b[201~')==1 and b.index(b'\x1b[200~')<b.index(b'\x1b[201~')
t=b.decode('utf-8','replace')
print(1 if ok and 'Why did this Jenkins build fail?' in t and 'Job: order-svc on ' in t and 'build #806' in t and 'Failed stage: Unit Test' in t and 'npm ERR! Test failed' in t else 0)
P
)"
kiem 'không có Return sau lần dán (Jig không gửi), không có value secret' "$(python3 - "$B" <<'P'
import sys; b=open(sys.argv[1],'rb').read()
e=b.rfind(b'\x1b[201~'); print(1 if e>0 and b[e+6:].strip(b' ')==b'' and b'hunter2' not in b and b'DB_PASSWORD=[hidden]' in b else 0)
P
)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

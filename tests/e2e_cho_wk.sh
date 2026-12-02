#!/bin/bash
# FR-174 đến FR-178 (Waiting Midnight) trên WebKit thật, qua khung app thật (shell.html, màn Waiting là một khung). Chạy trong cầu thử:
#   CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_cho_wk.sh
# Viết lại từ bản 1.22 (FR-50 danh sách chỉ đọc + Review… sang Jenkins, Git; FR-53 thay đổi sắp duyệt) theo hành vi Midnight, giữ ý kiểm từng khẳng định:
#   1. Waiting là màn riêng, số trên rail, đủ mục, chờ lâu nhất trước, mỗi hàng đủ service/tag/#/Project/người/thời gian chờ, cao đủ (FR-174, FR-176).
#   2. Hàng nhận focus được (ô tích của hàng).
#   3. FR-126: Git, Argo chưa mở thì khung chưa nạp (giữ nguyên).
#   4. Duyệt build: 1.22 chuyển sang hộp duyệt của Jenkins; Midnight duyệt ngay trên Waiting (FR-176): hộp đúng build, focus ở ô mã, POST đúng thân và
#      Project, hàng rời, số giảm, toast. Khẳng định FR-53 (thay đổi sắp duyệt trong hộp) bỏ có chủ ý: PRD FR-176, Q-M3 chốt 30/11 bỏ «Changes to approve».
#   5. Lô: hộp liệt kê từng build (Reject lô ở PREPROD: lý do, gõ env, mã). Dòng số commit của FR-53 bỏ theo Q-M3 như trên.
#   6. MR: 1.22 sang hộp duyệt của Git; Midnight tab GitLab (FR-178): hộp Approve, MR ở lại để Merge, hộp Merge như prototype (D-16, D-32).
#   7. Mục của Project khác: 1.22 đổi Project rồi mở hộp; Midnight gửi ngay với Project của mục (M-W4, X-Jig-Project), hai Project một lô thì khoá kèm lý do;
#      việc ở workspace khác (D-19, D-31): mở danh sách, Open in <WS> đổi workspace thật (cầu thử) rồi ở lại Waiting đúng tab, env.
# Dữ liệu: tests/wk_cho_midnight_gia.js giả /cho/*, /ma/nho, /cho-toi ở mọi khung; workspace, Project là tệp thật của cầu thử (ghi dưới đây). Không gọi Jenkins, GitLab.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-cho; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   $1"; else echo "HONG $1 ${3:-}"; hong=$((hong+1)); fi; }
# Workspace CFM (ClassForMe, Pay Core) đang dùng và Ops (Ops Tools) trong thư mục dữ liệu của cầu thử (DEVOPS_TOOL_HOME=$T/tool; cầu đọc tệp mỗi lần)
R='"cho","jenkins","git","argo","secret","ssh","api"'
DA() { printf '{"ma":"%s","ten":"%s","mau":%s,"sm_tag":"%s","envs":["SIT","PT","UAT","PREPROD"],"doi_chieu":false,"gitlab_nhom":"g/%s","repos":{"%s":{"nhom":"be","jenkins":"X/{env}/%s/%s","gitlab":"g/%s/%s"}}}' "$1" "$2" "$3" "$1" "$1" "$4" "$1" "$4" "$1" "$4"; }
printf '{"dang":"classforme","ds":[%s,%s],"ghi_de":{}}' "$(DA pay 'Pay Core' 2 notify-svc)" "$(DA ops 'Ops Tools' 3 ops-svc)" > "$T/tool/du-an.json"
printf '{"ds":[{"ma":"a1b2c3d4","ten":"CFM","mau":1,"du_an":["classforme","pay"],"cong_cu":[%s]},{"ma":"e5f60718","ten":"Ops","mau":2,"du_an":["ops"],"cong_cu":[%s]}],"dang":"a1b2c3d4"}' "$R" "$R" > "$T/tool/workspace.json"
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
F="document.querySelector('#ct-khung iframe')"; X="$F.contentDocument"; XW="$F.contentWindow"; MAN="document.body.dataset.man"
q() { echo "$X.querySelector('$1')"; }
qa() { echo "[...$X.querySelectorAll('$1')]"; }
go() { echo "(e=>{e.value='$2';e.dispatchEvent(new ($XW.Event)('input',{bubbles:true}))})($1)"; }
NCHO="document.querySelector('#n-cho').textContent"
GHI="JSON.stringify($XW.__gia.ghi.at(-1)||{})"
TOAST="($(qa .toast).at(-1)||{textContent:''}).textContent.trim()"
ROWS="$(qa .ch-jrow).map(r=>[r.querySelector('.ch-title').textContent,r.querySelector('.tag').textContent,r.querySelector('.ch-id').textContent,(r.querySelector('.ch-meta .faint')||{textContent:''}).textContent,r.querySelector('.ch-who .muted').textContent,r.querySelector('.ch-age').textContent,r.querySelector('.ch-age').classList.contains('warn')?'warn':'',r.querySelector('[data-c]')?'tick':'no-tick',r.querySelector('.ch-pnote').textContent].join(' ')).join(' / ')"
{ echo "ngu 3500"; echo "js document.querySelector('#rail-cho').click();'ok'"; echo "ngu 2500"
  # 1: màn Waiting, số rail, hai tab có số, thanh env, hàng chờ lâu nhất trên cùng, đủ trường, cao hàng
  echo "js ['K1',$MAN,$NCHO,$(q '.tabs [aria-selected=true]').dataset.id,$(qa '.tabs .ch-n').map(x=>x.textContent).join(','),$(qa '.ch-envseg button').map(b=>b.textContent).join(','),$(q '.ch-envseg [aria-selected=true]').dataset.env,$ROWS,Math.min(...$(qa .ch-jrow).map(r=>Math.round(r.getBoundingClientRect().height))),$(q '.ch-bar>span').textContent].join('|')"
  echo "chup $C/cho.png"
  # 2: ô tích của hàng nhận focus
  echo "js ['K2',(c=>{c.focus();return $X.activeElement===c})($(q '.ch-jrow [data-c]'))].join('|')"
  # 3: FR-126 Git, Argo chưa mở thì chưa nạp
  echo "js ['K3',document.querySelector('#gt-khung iframe').hasAttribute('data-src'),document.querySelector('#ar-khung iframe').hasAttribute('data-src')].join('|')"
  # 7a: hai Project trong một lô (tích sẵn notify-svc của Pay Core, order-svc của ClassForMe): Approve, Reject khoá kèm lý do (M-W4)
  echo "js ['K7A',$(q '[data-apv]').disabled,$(q '[data-apv]').parentNode.dataset.tip,$(q '[data-rej]').disabled].join('|')"
  # 4: bỏ tích notify-svc, Approve 1 trên UAT: hộp đúng build, focus ô mã; gõ mã, gửi
  echo "js $(q '.ch-jrow [data-c]').click();'ok'"; echo "ngu 300"
  echo "js $(q '[data-apv]').click();'ok'"; echo "ngu 700"
  echo "js ['K4A',$(q '.modal h2').textContent,$(qa '.modal .ch-ul li').map(l=>l.textContent).join(' / '),$(qa '.modal-foot .btn').map(b=>b.textContent.trim()).join(','),!!$X.activeElement.matches('[data-c]'),$(qa '.modal-foot .btn').at(-1).disabled].join('|')"
  echo "chup $C/cho-hop.png"
  echo "js $(go "$(q '.modal [data-c]')" 1234);$(qa '.modal-foot .btn').at(-1).click();'ok'"; echo "ngu 1500"
  echo "js ['K4B',$GHI,$NCHO,$(qa .ch-jrow).length,$TOAST].join('|')"
  # 7b: build của Project khác (Pay Core) gửi với Project của nó, không đổi Project
  echo "js $(q '.ch-jrow [data-c]').click();'ok'"; echo "ngu 300"
  echo "js $(q '[data-apv]').click();'ok'"; echo "ngu 700"
  echo "js $(go "$(q '.modal [data-c]')" 1234);$(qa '.modal-foot .btn').at(-1).click();'ok'"; echo "ngu 1500"
  echo "js ['K7B',$GHI,$(qa .ch-jrow).length,$(q '.ch-pnote a').textContent].join('|')"
  # 5: lô ở PREPROD: Reject 2, hộp liệt kê từng build, lý do, gõ env, mã
  echo "js $(q '.ch-envseg [data-env=PREPROD]').click();'ok'"; echo "ngu 800"
  echo "js $(q '[data-rej]').click();'ok'"; echo "ngu 700"
  echo "js ['K5A',$(q '.modal h2').textContent,$(qa '.modal .ch-ul li').map(l=>l.textContent).join(' / '),!!$(q '.modal [data-r]'),!!$(q '.modal [data-e]'),!!$(q '.modal [data-c]'),$(qa '.modal-foot .btn').at(-1).disabled].join('|')"
  echo "chup $C/cho-lo.png"
  echo "js $(go "$(q '.modal [data-r]')" 'wrong tag');$(go "$(q '.modal [data-e]')" PREPROD);$(go "$(q '.modal [data-c]')" 1234);$(qa '.modal-foot .btn').at(-1).click();'ok'"; echo "ngu 1500"
  echo "js ['K5B',$GHI,$TOAST,$NCHO,($(q '.ch-jempty b')||{textContent:''}).textContent].join('|')"
  # 6: tab GitLab: Approve một MR có hộp, MR ở lại để Merge; hộp Merge như prototype (không gõ nhánh, không mã)
  echo "js $(q '.tabs [data-id=gitlab]').click();'ok'"; echo "ngu 900"
  echo "js ['K6A',location.hash,$(qa 'label.ch-grow').map(r=>r.dataset.k).join(','),$(q 'label.ch-grow [data-act=merge]').disabled,$(q 'label.ch-grow [data-act=merge]').parentNode.dataset.tip,$(q '.ch-bar>span').textContent,$(q '.ch-bar .ch-hint').textContent].join('|')"
  echo "js $(q 'label.ch-grow [data-act=approve]').click();'ok'"; echo "ngu 700"
  echo "js ['K6B',$(q '.modal h2').textContent,!!$(q '.modal [data-c]')].join('|')"
  echo "js $(qa '.modal-foot .btn').at(-1).click();'ok'"; echo "ngu 1200"
  echo "js ['K6C',$GHI,$(q 'label.ch-grow .ch-act .badge.ok').textContent,$(q 'label.ch-grow [data-act=merge]').disabled,$(q 'label.ch-grow [data-act=merge]').parentNode.dataset.tip,$(q '[data-n=gitlab]').textContent,$TOAST].join('|')"
  echo "js $(q 'label.ch-grow [data-act=merge]').click();'ok'"; echo "ngu 700"
  echo "js ['K6D',$(q '.modal h2').textContent,$(q '.modal-body').textContent.replace(/\\s+/g,' ').trim(),!!$(q '.modal input'),$(qa '.modal-foot .btn').map(b=>b.textContent.trim()).join(','),$(qa '.modal-foot .btn').at(-1).disabled].join('|')"
  echo "chup $C/cho-mr.png"
  echo "js $(qa '.modal-foot .btn').at(-1).click();'ok'"; echo "ngu 1500"
  echo "js ['K6E',$GHI,$(qa 'label.ch-grow').map(r=>r.dataset.k).join(','),$TOAST].join('|')"
  # 7c: việc ở workspace khác: mở danh sách, Open in Ops đổi workspace (cầu thử), ở lại Waiting tab Jenkins env UAT
  echo "js $(q '.tabs [data-id=jenkins]').click();'ok'"; echo "ngu 900"
  echo "js ['K7C',$(q '.ch-other [data-other]').textContent.trim(),$(q '.ch-other [data-other]').getAttribute('aria-expanded')].join('|')"
  echo "js $(q '.ch-other [data-other]').click();'ok'"; echo "ngu 500"
  echo "js ['K7D',$(qa '.ch-olist .ch-orow').map(r=>[...r.children].map(c=>c.textContent.replace(/\\s+/g,' ').trim()).filter(Boolean).join(' ; ')).join(' / ')].join('|')"
  echo "chup $C/cho-khac.png"
  echo "js $(q '.ch-olist [data-wsgo]').click();'ok'"; echo "ngu 6000"
  echo "js ['K7E',$MAN,window.jigWs().ten,$(q '.tabs [aria-selected=true]').dataset.id,$(q '.ch-envseg [aria-selected=true]').dataset.env,$(qa '.ch-jrow .ch-title').map(x=>x.textContent).join(','),$NCHO].join('|')"
  echo "chup $C/cho-ops.png"
  echo "het"; } > "$W/kb.txt"
env WK_GIA_KHUNG=1 WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_cho_midnight_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
K() { grep "^js = $1|" "$W/ra.txt" | head -1 | sed "s/^js = $1|//; s/ *\$//"; }
co() { echo "$1" | grep -qF -- "$2"; }
kiem 'FR-174, FR-176 Waiting là màn riêng: số 7 trên rail (5 build + 2 MR), tab GitLab 2 · Jenkins 5, thanh env PT 0 · UAT 3 · PREPROD 2, UAT chọn sẵn; chờ lâu nhất trên cùng; mỗi hàng đủ service, tag, #, Project, người, thời gian chờ (vàng ≥ 60 phút); build có tham số: không ô tích, Answer in Jenkins; hàng cao ≥ 40 px; tích sẵn 2 of 2' \
  "$(echo "$(K K1)" | awk -F'|' '{exit !($1=="cho" && $2==7 && $3=="jenkins" && $4=="2,5" && $5=="PT0,UAT3,PREPROD2" && $6=="UAT" && $7=="notify-svc v1.3.0 #9 Pay Core An Vo 5 h ago warn tick Paused at Approval · next: Helm Deploy / order-svc v1.3.0 #806 ClassForMe An Vo 2 h ago warn tick Paused at Approval · next: Helm Deploy / report-svc v1.4.9 #12 ClassForMe An Vo 50 min ago  no-tick Paused at Approval · Answer in Jenkins" && $8>=40 && $9=="2 of 2 selected on UAT")}' && echo 1)" "$(K K1)"
kiem 'FR-176 ô tích của hàng nhận focus' "$([ "$(K K2)" = true ] && echo 1)" "$(K K2)"
kiem 'FR-126 Git, Argo chưa mở thì chưa nạp' "$([ "$(K K3)" = 'true|true' ] && echo 1)" "$(K K3)"
G4=$(K K4B)
kiem 'FR-176 Approve ngay trên Waiting: hộp «Approve 1 build on UAT» liệt kê đúng build, focus ở ô mã, nút khoá tới khi có mã; gửi /cho/duyet/nhieu proceed UAT mã 1234 với Project ClassForMe; hàng rời, rail 6, toast (FR-53 bỏ theo Q-M3)' \
  "$([ "$(K K4A)" = 'Approve 1 build on UAT|order-svc v1.3.0 #806|Cancel,Approve 1|true|true' ] && co "$G4" '"duong":"/cho/duyet/nhieu"' && co "$G4" '"hanh_dong":"proceed"' && co "$G4" '"env":"UAT"' && co "$G4" '"ma_xn":"1234"' && co "$G4" 'order-svc/806/' && co "$G4" '"du_an":"classforme"' && co "$G4" '|6|2|Approved 1 on UAT — deploying with Helm. View in Jenkins' && echo 1)" "$(K K4A) ## $G4"
G5=$(K K5B)
kiem 'FR-176 lô PREPROD: hộp «Reject 2 builds on PREPROD» liệt kê từng build, có lý do, gõ env, mã, nút khoá; gửi abort ở PREPROD kèm lý do, gõ PREPROD, mã; toast, rail 3, khuôn rỗng PREPROD' \
  "$([ "$(K K5A)" = 'Reject 2 builds on PREPROD|identity-svc v2.0.1 #77 / cart-svc v2.0.2 #78|true|true|true|true' ] && co "$G5" '"hanh_dong":"abort"' && co "$G5" '"ly_do":"wrong tag"' && co "$G5" '"xac_nhan":"PREPROD"' && co "$G5" '"ma_xn":"1234"' && co "$G5" '"env":"PREPROD"' && co "$G5" 'identity-svc/77/' && co "$G5" 'cart-svc/78/' && co "$G5" '|Rejected 2 on PREPROD|3|No builds waiting for approval on PREPROD' && echo 1)" "$(K K5A) ## $G5"
G6C=$(K K6C); G6E=$(K K6E)
kiem 'FR-178 tab GitLab: hash #cho/gitlab, MR cần tôi, Merge khoá kèm lý do, 0 of 2, gợi ý nhóm; Approve có hộp không mã (M-W1); MR ở lại với Approved, Merge mở (Ready to merge); hộp Merge như prototype (D-16): không ô gõ, không mã; gửi /cho/mr/gop đúng nhánh đích; MR rời, toast' \
  "$(echo "$(K K6A)" | awk -F'|' '{exit !($1 ~ /#cho\/gitlab$/ && $2=="web-svc !7,order-svc !41" && $3=="true" && $4=="Needs 1 more approval" && $5=="0 of 2 selected" && $6=="approving does not merge · aehtechx/cfm")}' && [ "$(K K6B)" = 'Approve 1 merge request|false' ] && co "$G6C" '"duong":"/cho/mr/duyet"' && co "$G6C" '"du_an":"classforme"' && co "$G6C" '|Approved|false|Ready to merge|1|Approved 1 merge request · 1 ready to merge' \
    && [ "$(K K6D)" = "Merge web-svc !7|Add footer linksfix/7 → main. A merge cannot be undone.|false|Cancel,Merge|false" ] && co "$G6E" '"duong":"/cho/mr/gop"' && co "$G6E" '"nhanh":"main"' && co "$G6E" '|order-svc !41|Merged web-svc !7 into main' && echo 1)" "$(K K6A) ## $(K K6B) ## $G6C ## $(K K6D) ## $G6E"
G7=$(K K7B)
kiem 'M-W4, FR-131 Project khác: lô hai Project khoá kèm «Pick items from one project»; build của Pay Core gửi với X-Jig-Project pay (không đổi Project); việc ở workspace khác: nút mở danh sách, hàng đủ trường, Open in Ops đổi workspace thật rồi ở lại Waiting tab Jenkins, env UAT của việc' \
  "$([ "$(K K7A)" = 'true|Pick items from one project|true' ] && co "$G7" 'notify-svc/9/' && co "$G7" '"du_an":"pay"' && co "$G7" '|1|Answer in Jenkins' && [ "$(K K7C)" = '1 more in other workspaces|false' ] \
    && [ "$(K K7D)" = 'Build ; ops-svc #5Ops ToolsUATv0.9.0you started this ; AVAn Vo ; 40 min ago ; Open in Ops' ] && [ "$(K K7E)" = 'cho|Ops|jenkins|UAT|ops-svc|1' ] && echo 1)" "$(K K7A) ## $G7 ## $(K K7C) ## $(K K7D) ## $(K K7E)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

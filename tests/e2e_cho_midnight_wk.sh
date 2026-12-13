#!/bin/bash
# e2e_cho_midnight_wk.sh — màn Waiting Midnight qua CẦU THẬT với Jenkins giả HAI CỤM (AC-268 cột test «e2e Waiting, Jenkins giả hai cụm»; AC-269; FR-172,
# FR-175, FR-176; AC-378 bỏ phiên PROD, D-77) trên WebKit thật, qua khung app thật. Khác tests/e2e_cho_wk.sh (giả /cho/* ở lớp fetch): ở đây trang gọi cầu thử thật,
# cầu chạy nguon/jenkins/waiting_read.py và jenkins_cfm.py thật; chỉ skill Jenkins là giả (tests/e2e_cho_midnight_gia.py chép thành skill của cầu thử).
#   TRÊN MAC: env CONG=<cổng> RA=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_cho_midnight_wk.sh
# Hai lượt, mỗi lượt cầu thử dựng lại với biến riêng (bộ lái tests/wk_tab.swift, trần 120 giây một lượt):
#   1. JENKINS_PROD_URL có, PREPROD uses = prod: thanh env PT, UAT, PREPROD, PROD (không SIT) có số; build PREPROD, PROD đọc ở cụm PROD; build có tham số
#      «Answer in Jenkins»; PROD: card .prod, viền, hộp PRODUCTION; Approve PROD (gõ PROD, mã) đi qua không cần phiên nào (AC-378),
#      gửi bằng client cụm PROD, không có Sign in to PROD; Approve PREPROD (gõ PREPROD, mã) gửi bằng client cụm PROD; Approve UAT gửi bằng client NON-PROD; số rail giảm.
#   2. JENKINS_PROD_URL và ARGO_PROD_URL trống (AC-414, D-80: không nguồn PROD nào): không có tab PROD; PREPROD báo Not set (FR-172), không lời gọi nào
#      tới cụm PROD, NON-PROD vẫn đọc.
#   2B. AC-414: chỉ ARGO_PROD_URL: tab PROD có (rỗng) kèm «Jenkins PROD: Not set», không lời gọi nào tới Jenkins PROD. Lượt 1 là ca «URL Jenkins PROD,
#      Project không cờ prod» (du-an.json không có "prod": true): build PROD hiện trên tab PROD.
#   3. AC-376 (FR-236): JENKINS_PROD_URL có, token Jenkins PROD trống (E2E_CHO_THIEU_PROD=1): PROD, PREPROD có đúng một dòng «Jenkins PROD: …» kèm Open Setup
#      (Setup › PROD access), không dòng PROD nào chọn được, số rail là số (không «?»), không câu «The GitLab token is missing…»; NON-PROD vẫn đọc.
# Không đụng cầu 8301, Keychain thật (security giả), Jenkins, GitLab thật. Mỗi ca một dòng ok/HONG; thoát 0 khi không có HONG.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-cho-cum; C=${RA:-${CHUP:-$W/anh}}; G=$W/goc; mkdir -p "$W" "$C" "$G/.skills/jenkins/scripts"
PY=/opt/homebrew/bin/python3
hong=0; kiem() { if [ "$3" = 1 ]; then echo "ok   $1 $2"; else echo "HONG $1 $2 ${4:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }

# ── Đồ giả: Project o1 (SIT, PT, UAT, PREPROD, PROD; repo svc ở O/{env}/svc), workspace Orbit có màn Waiting, skill Jenkins hai cụm, mã xác nhận 1234 ──
cp "$D/tests/e2e_cho_midnight_gia.py" "$G/.skills/jenkins/scripts/jenkins.py"
printf '{"dang":"o1","ds":[{"ma":"o1","ten":"Orbit","mau":1,"sm_tag":"o1","envs":["SIT","PT","UAT","PREPROD","PROD"],"doi_chieu":false,"gitlab_nhom":"g/o1","repos":{"svc":{"nhom":"be","jenkins":"O/{env}/svc","gitlab":"g/o1/svc"}}}],"ghi_de":{}}' > "$G/du-an.json"
printf '{"ds":[{"ma":"a1b2c3d4","ten":"Orbit","mau":1,"du_an":["o1"],"cong_cu":["cho","jenkins","git","argo","secret","ssh","api"]}],"dang":"a1b2c3d4"}' > "$G/workspace.json"
(cd "$D" && CAU_MA_TEP="$T/ma.json" DEVOPS_TOOL_HOME="$G" JIG_SECURITY_BIN="$D/tests/fake_security.py" JIG_KEYCHAIN="$W/jig.keychain" "$PY" -c 'import sys, devops_cau as C; C.save_code(sys.argv[1])' 1234) \
  || { echo "HONG không đặt được mã thử"; exit 4; }
LOG=$W/jk.jsonl; ST=$W/xong.json; : > "$LOG"; echo '[]' > "$ST"
CONG=$(echo "$E2E_URL" | sed -E 's#.*:([0-9]+)/?$#\1#')
dung_lai() {  # $1: địa chỉ Jenkins PROD (rỗng = Not set); $2: 1 = token Jenkins PROD trống (AC-376); $3: địa chỉ Argo PROD (AC-414, rỗng = không)
  local pid; pid=$(/usr/sbin/lsof -ti "tcp:$CONG" -sTCP:LISTEN 2>/dev/null | head -1)
  [ -n "$pid" ] && kill "$pid" 2>/dev/null
  for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "$E2E_URL" || break; sleep 0.25; done
  (env E2E_TOOL_HOME="$G" E2E_CHO_LOG="$LOG" E2E_CHO_ST="$ST" JENKINS_NONPROD_URL=https://jk JENKINS_URL=https://jk JENKINS_PROD_URL="$1" ARGO_PROD_URL="${3:-}" JIG_PREPROD_USES=prod GITLAB_URL=https://gl E2E_CHO_THIEU_PROD="${2:-}" \
    JIG_SECURITY_BIN="$D/tests/fake_security.py" JIG_KEYCHAIN="$W/jig.keychain" /bin/bash "$KHOI" > /dev/null 2>&1 &)
  for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "$E2E_URL" && return 0; sleep 0.25; done
  return 1
}

F="document.querySelector('#ct-khung iframe')"; X="$F.contentDocument"; XW="$F.contentWindow"
q() { echo "$X.querySelector('$1')"; }
qa() { echo "[...$X.querySelectorAll('$1')]"; }
go() { echo "(e=>{e.value='$2';e.dispatchEvent(new ($XW.Event)('input',{bubbles:true}))})($1)"; }
NCHO="document.querySelector('#n-cho').textContent"
ENVS="$(qa '.ch-envseg button').map(b=>b.dataset.env+':'+b.querySelector('.ch-n').textContent).join(',')"
ROWS="$(qa .ch-jrow).map(r=>[r.querySelector('.ch-id').textContent,r.querySelector('.tag').textContent,r.querySelector('.ch-who .muted').textContent,r.querySelector('.ch-age').classList.contains('warn')?'warn':'',r.querySelector('[data-c]')?(r.querySelector('[data-c]').checked?'tick':'untick'):'no-tick',r.querySelectorAll('.jk-step').length+'st',r.querySelector('.ch-pnote').textContent].join(' ')).join(' / ')"
# Toast tắt sau 3,2 giây: ghi lại mọi toast của khung Waiting
TGHI="(J=>{if(J.__t)return 'ok';J.__t=[];const o=J.toast;J.toast=(m,t)=>{const r=o.call(J,m,t);J.__t.push(r.textContent.replace(/\\s+/g,' ').trim());return r};return 'ok'})($XW.JIG)"
TOASTS="$XW.JIG.__t.join(' ## ')"
ENV() { echo "js $(q ".ch-envseg [data-env=$1]").click();'ok'"; echo "ngu 700"; }
DUYET() {  # $1 env cần gõ (rỗng = không gõ)
  echo "js $(q '[data-apv]').click();'ok'"; echo "ngu 700"
  [ -n "$1" ] && echo "js $(go "$(q '.modal [data-e]')" "$1");'ok'"
  echo "js $(go "$(q '.modal [data-c]')" 1234);$(qa '.modal-foot .btn').at(-1).click();'ok'"
}

# ── Lượt 1: hai cụm ──
dung_lai https://jkp || { echo "HONG cầu thử không dựng lại được"; exit 4; }
echo "  cầu: $(curl -s -H 'X-Jig-Project: o1' "${E2E_URL%/}/cho/doc?moi=1" | "$PY" -c 'import json,sys; k=json.load(sys.stdin); print(k.get("loi") or "envs %s, %d build, lỗi %s, chua_dat %s" % (k.get("envs"), len(k.get("build", [])), [x.get("loi") for x in k.get("loi", [])], k.get("chua_dat")))')"
{ echo "ngu 3500"; echo "js document.querySelector('#rail-cho').click();'ok'"; echo "ngu 4500"; echo "js $TGHI"
  echo "js ['K1',$NCHO,$(q '.tabs [aria-selected=true]').dataset.id,$ENVS,$(q '.ch-envseg [aria-selected=true]').dataset.env,$(q '.ch-jtop .ch-hint').textContent,!!$(q '.ch-loi'),$ROWS].join('|')"
  ENV UAT
  echo "js ['K2',$ROWS,$(q '.ch-bar>span').textContent].join('|')"
  echo "chup $C/cum-uat.png"
  ENV PREPROD
  echo "js ['K3',$ROWS,$(q '.ch-bar .ch-hint').textContent].join('|')"
  ENV PROD
  echo "js ['K4',$ROWS,$(q 'section.ch-env').classList.contains('prod'),document.body.classList.contains('prod'),$(q '.ch-bar .ch-hint').textContent].join('|')"
  echo "js $(q '[data-apv]').click();'ok'"; echo "ngu 700"
  echo "js ['K5A',$(q '.modal h2').textContent,($(q '.modal .jk-prod')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim(),!!$(q '.modal [data-e]'),!!$(q '.modal [data-c]')].join('|')"
  echo "chup $C/cum-prod-hop.png"
  echo "js $(go "$(q '.modal [data-e]')" PROD);$(go "$(q '.modal [data-c]')" 1234);$(qa '.modal-foot .btn').at(-1).click();'ok'"; echo "ngu 1500"
  echo "js ['K5B',$TOASTS,!!$(q '.pp-nut'),$ROWS,$NCHO].join('|')"
  echo "chup $C/cum-prod-duyet.png"
  ENV PREPROD
  DUYET PREPROD; echo "ngu 3500"
  echo "js ['K6',$TOASTS,$(qa .ch-jrow).length,($(q '.ch-jempty b')||{textContent:''}).textContent,$NCHO].join('|')"
  ENV UAT
  echo "js $(qa '.ch-jrow [data-c]').at(-1).click();'ok'"; echo "ngu 300"
  echo "js ['K7A',$(q '.ch-bar>span').textContent,$(q '[data-apv]').textContent.trim()].join('|')"
  DUYET ''; echo "ngu 3500"
  echo "js ['K7B',$TOASTS,$ROWS,$NCHO].join('|')"
  echo "het"; } > "$W/kb-1.txt"
: > "$W/gia.js"
env WK_GIA_KHUNG=1 WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb-1.txt" > "$W/ra-1.txt" 2>&1
sed 's/^/     /' "$W/ra-1.txt"
cp "$LOG" "$W/jk-1.jsonl"

# ── Lượt 2: Jenkins PROD chưa đặt địa chỉ ──
: > "$LOG"
dung_lai '' || { echo "HONG cầu thử không dựng lại được (lượt 2)"; exit 4; }
{ echo "ngu 3500"; echo "js document.querySelector('#rail-cho').click();'ok'"; echo "ngu 4500"
  echo "js ['K8',$NCHO,$ENVS,$ROWS].join('|')"
  echo "js ['K9',!!$(q '.ch-envseg [data-env=PROD]')].join('|')"
  ENV PREPROD
  echo "chup $C/cum-not-set.png"
  echo "js ['K10',($(q '.ch-loi')||{textContent:''}).textContent.replace(/\\s+/g,' ').trim(),($(q '.ch-jempty b')||{textContent:''}).textContent].join('|')"
  echo "het"; } > "$W/kb-2.txt"
env WK_GIA_KHUNG=1 WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb-2.txt" > "$W/ra-2.txt" 2>&1
sed 's/^/     /' "$W/ra-2.txt"
cp "$LOG" "$W/jk-2.jsonl"

# ── Lượt 2B (AC-414): chỉ Argo PROD có địa chỉ; Jenkins PROD trống ──
: > "$LOG"; echo '[]' > "$ST"
dung_lai '' '' https://argo-prod.e2e || { echo "HONG cầu thử không dựng lại được (lượt 2B)"; exit 4; }
{ echo "ngu 3500"; echo "js document.querySelector('#rail-cho').click();'ok'"; echo "ngu 4500"
  echo "js ['K13',$ENVS,$(q '.ch-envseg [aria-selected=true]').dataset.env].join('|')"
  ENV PROD
  echo "js ['K14',$(q '.ch-loi').textContent.replace(/\\s+/g,' ').trim(),($(q '.ch-jempty b')||{textContent:''}).textContent,!!$(q '.ch-loi [data-setup=general]'),$(qa '.ch-jrow').length].join('|')"
  echo "chup $C/cum-chi-argo.png"
  echo "het"; } > "$W/kb-2b.txt"
env WK_GIA_KHUNG=1 WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb-2b.txt" > "$W/ra-2b.txt" 2>&1
sed 's/^/     /' "$W/ra-2b.txt"
cp "$LOG" "$W/jk-2b.jsonl"

# ── Lượt 3 (AC-376): Jenkins PROD có địa chỉ, token PROD trống; hàng chờ đặt lại ──
: > "$LOG"; echo '[]' > "$ST"
dung_lai https://jkp 1 || { echo "HONG cầu thử không dựng lại được (lượt 3)"; exit 4; }
curl -s -o /dev/null -H 'X-Jig-Project: o1' "${E2E_URL%/}/cho/doc?moi=1"  # mở phép kiểm Jenkins PROD (C-PROD-1) trước khi trang đọc
PLOI="$(qa '.ch-loi .ch-ploi').map(x=>x.textContent.replace(/\\s+/g,' ').trim()).join(' / ')"
PTICK="$(qa '.ch-jrow [data-c]').filter(c=>!c.disabled).length"
{ echo "ngu 3500"; echo "js document.querySelector('#rail-cho').click();'ok'"; echo "ngu 4500"
  ENV PROD
  echo "js ['K11',$(qa '.ch-loi .ch-ploi').length,$PLOI,!!$(q '.ch-loi [data-setup=prod-jenkins]'),$PTICK,!!$(q '[data-apv]:not([disabled])'),$NCHO,/GitLab token is missing/.test($X.body.textContent)].join('|')"
  echo "chup $C/cum-prod-thieu-token.png"
  ENV PREPROD
  echo "js ['K11B',$(qa '.ch-loi .ch-ploi').length,$PTICK].join('|')"
  echo "js $(q '.ch-loi [data-setup=prod-jenkins]').click();'ok'"; echo "ngu 1500"
  echo "js ['K12',location.hash].join('|')"
  echo "het"; } > "$W/kb-3.txt"
env WK_GIA_KHUNG=1 WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb-3.txt" > "$W/ra-3.txt" 2>&1
sed 's/^/     /' "$W/ra-3.txt"
cp "$LOG" "$W/jk-3.jsonl"

K() { cat "$W/ra-1.txt" "$W/ra-2.txt" "$W/ra-2b.txt" "$W/ra-3.txt" | grep "^js = $1|" | head -1 | sed "s/^js = $1|//; s/ *\$//"; }
co() { echo "$1" | grep -qF -- "$2"; }
# Lời gọi Jenkins theo cụm: client NON-PROD chỉ gọi dưới https://jk/, client PROD chỉ dưới https://jkp/ (FR-172: token một cụm không tới cụm kia)
CUM() { "$PY" - "$1" <<'P'
import json, sys
rows = [json.loads(x) for x in open(sys.argv[1]) if x.strip()]
gets = [r for r in rows if r["k"] == "get"]
sai = [r for r in gets if not str(r["u"]).startswith(r["client"].rstrip("/") + "/")]
ans = [(r["client"], r["url"].rstrip("/").split("/")[-1], r["act"], r["id"]) for r in rows if r["k"] == "answer"]
print("get=%d prod=%d sai=%d answer=%s" % (len(gets), sum(r["client"] == "https://jkp" for r in gets), len(sai), json.dumps(ans)))
P
}
C1=$(CUM "$W/jk-1.jsonl"); C2=$(CUM "$W/jk-2.jsonl")
R1='#2 v2.2.0 Lan Nguyen  tick 5st Paused at Approval · next: Helm Deploy'
kiem AC-268 'thanh env của Project: PT 1, UAT 3, PREPROD 1, PROD 1 (không SIT); env đầu có build (PT) chọn sẵn; câu Only …; không dòng lỗi; số rail 6 (cả build cụm PROD); hàng từ cầu thật: tag, người, stage wfapi' \
  "$([ "$(K K1)" = "6|jenkins|PT:1,UAT:3,PREPROD:1,PROD:1|PT|Only PT, UAT, PREPROD, PROD have an Approval step|false|$R1" ] && echo 1)" "$(K K1)"
kiem AC-269 'UAT: chờ lâu nhất trên cùng, vàng ≥ 60 phút (thời gian từ lúc dừng ở Approval), build có tham số không ô tích «Answer in Jenkins», tích sẵn 2 of 2' \
  "$([ "$(K K2)" = '#3 v2.3.0 Lan Nguyen warn tick 5st Paused at Approval · next: Helm Deploy / #4 v2.4.0 Lan Nguyen  no-tick 5st Paused at Approval · Answer in Jenkins / #5 v2.5.0 Lan Nguyen  tick 5st Paused at Approval · next: Helm Deploy|2 of 2 selected on UAT' ] && echo 1)" "$(K K2)"
kiem AC-268 'PREPROD (PREPROD uses = prod) và PROD đọc ở cụm PROD: build #7, #8 có trên thanh; PROD: card .ch-env.prod, viền PROD cả cửa sổ; gợi ý gõ env' \
  "$([ "$(K K3)" = '#7 v2.7.0 Lan Nguyen  tick 5st Paused at Approval · next: Helm Deploy|type PREPROD and your code to approve' ] && [ "$(K K4)" = '#8 v2.8.0 Lan Nguyen  tick 5st Paused at Approval · next: Helm Deploy|true|true|type PROD and your code to approve' ] && echo 1)" "$(K K3) ## $(K K4)"
kiem 'AC-378' 'PROD không còn phiên: hộp PRODUCTION · Jenkins PROD, gõ PROD, mã 1234; đi qua, answer #8 gửi bằng client cụm PROD (https://jkp), hàng rời, số rail 6 → 5, không «Production needs its own sign-in», không nút Sign in to PROD (.pp-nut)' \
  "$([ "$(K K5A)" = 'Approve 1 build on PROD|PRODUCTION · Jenkins PROD|true|true' ] && co "$(K K5B)" 'Approved 1 on PROD' && co "$(K K5B)" '|false|' && ! co "$(K K5B)" 'Production needs its own sign-in' \
    && ! co "$(K K5B)" '#8 ' && co "$(K K5B)" '|5' && co "$C1" '["https://jkp", "8", "proceed", "Ap8"]' && echo 1)" "$(K K5A) ## $(K K5B) ## $C1"
kiem 'AC-269 FR-172' 'Approve PREPROD (gõ PREPROD, mã) gửi answer bằng client cụm PROD; Approve UAT (bỏ tích #5) gửi bằng client NON-PROD; hàng rời, khuôn rỗng PREPROD, toast, số rail 5 → 4 → 3 (sau PROD ở K5B); mọi lời gọi đúng cụm' \
  "$(co "$(K K6)" 'Approved 1 on PREPROD — deploying with Helm. View in Jenkins' && co "$(K K6)" '|0|No builds waiting for approval on PREPROD|4' && [ "$(K K7A)" = '1 of 2 selected on UAT|Approve 1 on UAT' ] \
    && co "$(K K7B)" 'Approved 1 on UAT — deploying with Helm. View in Jenkins' && co "$(K K7B)" '|#4 v2.4.0' && co "$(K K7B)" '#5 v2.5.0' && ! co "$(K K7B)" '#3 v2.3.0' && co "$(K K7B)" '|3' \
    && co "$C1" 'sai=0 answer=[["https://jkp", "8", "proceed", "Ap8"], ["https://jkp", "7", "proceed", "Ap7"], ["https://jk", "3", "proceed", "Ap3"]]' && echo 1)" "$(K K6) ## $(K K7A) ## $(K K7B) ## $C1"
kiem 'AC-268 FR-172 AC-414' 'Không URL Jenkins PROD lẫn Argo PROD: không tab PROD (D-80); PREPROD báo «Jenkins PROD: Not set», khuôn rỗng; NON-PROD vẫn đọc (PT 1, UAT 2, số rail 3); không lời gọi nào tới cụm PROD' \
  "$(echo "$(K K8)" | awk -F'|' '{exit !($1=="3" && $2=="PT:1,UAT:2,PREPROD:0")}' && [ "$(K K9)" = 'false' ] \
    && co "$(K K10)" 'Jenkins PROD: Not set.' && co "$(K K10)" '|No builds waiting for approval on PREPROD' && co "$C2" 'prod=0 sai=0 answer=[]' && ! co "$C2" 'get=0 ' && echo 1)" "$(K K8) ## $(K K9) ## $(K K10) ## $C2"
C2B=$(CUM "$W/jk-2b.jsonl")
kiem AC-414 'chỉ Argo PROD: tab PROD cuối thanh, rỗng (PROD:0), không tự chọn PROD; bấm PROD: «Jenkins PROD: Not set. Add its address in Setup › General.» kèm Open Setup, khuôn rỗng; không lời gọi nào tới Jenkins PROD' \
  "$(echo "$(K K13)" | awk -F'|' '{exit !($1 ~ /,PROD:0$/ && $2!="PROD")}' && co "$(K K14)" 'Jenkins PROD: Not set. Add its address in Setup › General.' && co "$(K K14)" '|No builds waiting for approval on PROD|true|0' \
    && co "$C2B" 'prod=0 sai=0 answer=[]' && echo 1)" "$(K K13) ## $(K K14) ## $C2B"
C3=$(CUM "$W/jk-3.jsonl")
kiem AC-376 'token Jenkins PROD trống: ở PROD đúng một dòng «Jenkins PROD: …» kèm Open Setup (prod-jenkins), không dòng PROD chọn được, Approve không bật, số rail là số (PT 1 + UAT 3 = 4, không «?»), không «The GitLab token is missing…»; không lời gọi nào tới cụm PROD' \
  "$(echo "$(K K11)" | awk -F'|' '{exit !($1=="1" && $2 ~ /^Jenkins PROD: / && $3=="true" && $4=="0" && $5=="false" && $6=="4" && $7=="false")}' && [ "$(K K11B)" = '1|0' ] && co "$C3" 'prod=0 sai=0' && echo 1)" "$(K K11) ## $(K K11B) ## $C3"
kiem AC-376 'Open Setup của dòng Jenkins PROD mở Setup › PROD access (#setup/prod-jenkins)' "$(co "$(K K12)" '#setup/prod-jenkins' && echo 1)" "$(K K12)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

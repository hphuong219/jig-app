#!/bin/bash
# e2e_sm_prod_wk.sh — AC-382 (FR-238): Fetch PROD của màn Secrets theo C-PROD-1 của AWS PROD, trên WebKit thật với cầu thử thật (khuôn e2e_sm_loc_wk.sh).
# Cầu thử chạy với boto3 giả (CAU_AWS_BOTO_PY): lệnh `who` (sts) rc 3 (hết phiên) tới khi có tệp cờ $W/co/sts-ok (bộ lái tạo bằng lệnh «co»), rồi Arn assumed-role. Setup gán PROD = aeh-prod
# cho workspace đang mở (aws-env.json ở HOME thử), profile aeh-prod trong AWS_CONFIG_FILE thử, không có cache SSO. Trang thay fetch CHỈ cho /sm/profile, /sm/ds
# (cầu thử không có AWS SM); /sm/prod, prod_access, nguon/aws/prod.py, sso.sts là mã thật.
#  het: mở màn → GET /sm/prod?moi=1; nút «Fetch all» của nhóm PROD và Fetch của hàng PROD tắt (disabled, data-pg-tat), lý do «expired for aeh-prod» là CHỮ thấy được
#       trong callout #pg-aws (không chỉ title), có nút Sign in AWS; Fetch SIT bật; bấm Fetch PROD không mở hộp xác nhận, không POST /sm/fetch-mot.
#  ok:  bộ lái tạo cờ sts-ok (cùng phiên trang), bấm Retry → nút Fetch PROD bật, callout lỗi mất, không cần mở lại màn.
# TRÊN MAC: CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash man/secret/tests/e2e_sm_prod_wk.sh · CHẠY KHÔ phần cầu (Linux được): KHO=1 /bin/bash …
# Không đụng cầu 8301, ~/.config/fa-cau, ~/.aws, Keychain. Cổng CONG (mặc định 8498).
set -u
D=$(cd "$(dirname "$0")/../../.." && pwd); CONG=${CONG:-8498}; KHO=${KHO:-}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-smprod.XXXXXX") || exit 3; case "$W" in */jig-smprod.*) ;; *) exit 3 ;; esac
WK=""
. "$D/tests/e2e_ws_cau.sh"
don() { ws_tat; [ -n "$WK" ] && kill "$WK" 2>/dev/null; rm -rf "$W"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban"; then echo "HONG cổng $CONG đang có người dùng"; exit 3; fi
URL="http://127.0.0.1:$CONG/"; RA="$W/ra.txt"; : > "$RA"
noi() { echo "$1" | tee -a "$RA"; }
ws_gia; ws_chep "$D" "$W/src" || { noi "HONG không chép được mã thử"; exit 4; }
ws_trang_thai "$W/t"
# boto3 giả: lệnh who (sts) theo cờ $W/co/sts-ok, ghi từng lời gọi để đếm; lệnh boto3 khác chạy sm_boto.py thật. aws CLI giả chỉ trả --version
mkdir -p "$W/co"; rm -f "$W/co/sts-ok"
cat > "$W/gia/boto.py" <<PYB
import os, runpy, sys
a = sys.argv[1:]
if a[:1] == ["who"]:
    open("$W/aws.log", "a").write(" ".join(a) + "\n")
    if not os.path.exists("$W/co/sts-ok"):
        sys.stderr.write("invalid_grant: Invalid refresh token provided\n"); sys.exit(3)
    print('{"Account": "622019348870", "Arn": "arn:aws:sts::622019348870:assumed-role/AWSReservedSSO_ProdSecretsRead_0123456789ab/u@x"}'); sys.exit(0)
sys.argv = ["$D/nguon/aws/sm_boto.py"] + a; runpy.run_path(sys.argv[0], run_name="__main__")
PYB
cat > "$W/gia/aws" <<PYA
#!$PY
import sys
a = sys.argv[1:]
if a == ["--version"]:
    print("aws-cli/2.22.0 Python/3.11"); sys.exit(0)
sys.exit(1)
PYA
chmod 755 "$W/gia/aws"
printf '[sso-session prod]\nsso_start_url = https://aeh.awsapps.com/start\nsso_region = ap-southeast-1\n\n[profile aeh-prod]\nsso_session = prod\nsso_account_id = 622019348870\nsso_role_name = ProdSecretsRead\nregion = ap-southeast-1\n' > "$W/t/aws-config"
# ws_mo của lõi đặt CAU_AWS=/usr/bin/false: dùng bản sao của hàm, chỉ đổi aws sang aws giả và thêm boto3 giả (không sửa tests/e2e_ws_cau.sh)
eval "$(declare -f ws_mo | sed "1s/ws_mo/ws_mo_aws/; s#CAU_AWS=/usr/bin/false#CAU_AWS=$W/gia/aws CAU_AWS_BOTO_PY=$W/gia/boto.py#")"
ws_mo_aws "$W/src" "$CONG" "$W/t" || exit 5
# Setup › Workspaces gán PROD = aeh-prod cho workspace đang mở (và bảng All projects '')
WSMA=$(curl -s --max-time 10 -H "Origin: http://127.0.0.1:$CONG" "${URL}workspace" | "$PY" -I -c 'import json,sys; print((json.load(sys.stdin).get("dang") or {}).get("ma") or "")' 2>/dev/null)
mkdir -p "$W/t/nha/.config/fa-cau"
"$PY" -I -c 'import json,sys; m={"SIT":"aeh-prod","PROD":"aeh-prod"}; json.dump({sys.argv[2]: m, "": m}, open(sys.argv[1], "w"))' "$W/t/nha/.config/fa-cau/aws-env.json" "$WSMA"
P=$(curl -s --max-time 10 -H "Origin: http://127.0.0.1:$CONG" "${URL}sm/prod?moi=1")
echo "$P" | grep -q '"nguon": *"aws"' && noi "ok   AC-382 cầu thử trả GET /sm/prod (C-PROD-1 aws) · workspace ${WSMA:-''}" || { noi "HONG AC-382 cầu thử không trả /sm/prod: $(echo "$P" | head -c 300)"; exit 4; }
for _ in $(seq 1 40); do P=$(curl -s --max-time 10 -H "Origin: http://127.0.0.1:$CONG" "${URL}sm/prod"); echo "$P" | grep -q dang_kiem || break; sleep 0.25; done
echo "$P" | grep -q '"het_phien"' && noi "ok   AC-382 aws giả sts rc≠0 → /sm/prod het_phien" || noi "HONG AC-382 sts rc≠0 mà /sm/prod không het_phien: $(echo "$P" | head -c 300)"
grep -q "who --profile aeh-prod" "$W/aws.log" 2>/dev/null && noi "ok   AC-382 cầu hỏi sts của profile PROD qua aws giả" || noi "HONG AC-382 cầu không hỏi sts aeh-prod"
grep -q "JIG.prodBtn(" "$W/src/man/secret/trang/sm.js" && noi "ok   AC-382 trang thử dùng JIG.prodBtn" || { noi "HONG AC-382 trang thử không dùng JIG.prodBtn"; exit 4; }
[ -z "$KHO" ] || { H=$(grep -c '^HONG' "$RA"); [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]; exit $?; }
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
cat > "$W/kb.js" <<'JS'
// Kịch bản phía trang của man/secret/tests/e2e_sm_prod_wk.sh (AC-382). Màn Secrets trong iframe của shell (#sm-khung iframe), cùng origin.
(() => {
  let kq = [];
  const kiem = (ac, ten, dung, them) => { kq.push((dung ? 'ok   ' : 'HONG ') + ac + ' ' + ten + (dung ? '' : '  (' + (typeof them === 'string' ? them : JSON.stringify(them) || '').replace(/\s+/g, ' ').slice(0, 500) + ')')); };
  const buoc = (ac, f) => async (...a) => { kq = []; try { await f(...a); } catch (e) { kiem(ac, 'kịch bản dừng giữa chừng', false, String((e && e.stack) || e)); } return kq; };
  const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
  const cho = async (f, giay = 10) => { for (let i = 0; i < giay * 10; i++) { try { const v = await f(); if (v) return v; } catch { /* chưa có */ } await ngu(100); } return null; };
  const F = () => document.querySelector('#sm-khung iframe'), D = () => F().contentDocument, Wn = () => F().contentWindow;
  const qa = (s) => [...D().querySelectorAll(s)];
  const q = (s) => D().querySelector(s);
  const chu = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
  const mk = (env, svc) => ({ name: env.toLowerCase() + '/classforme/' + svc, env, svc, keys: ['A'], upd: 5, arn: 'arn:thu:' + env + svc, fetched: null, path: '/thu/aws_secrets_' + env.toLowerCase() + '.json' });
  const DS = { own: [mk('SIT', 'order'), mk('PROD', 'order'), mk('PROD', 'payment')], hidden: 0, envs: ['SIT', 'PROD'] };
  const PROF = { profile: [{ id: 'aeh-prod', role: 'ProdSecretsRead', region: 'ap-southeast-1', envs: ['SIT', 'PROD'], status: 'ok', left: null, shared: false }], ws: { ten: 'ClassForMe', tag: 'classforme', du_an: 'classforme' }, envs: ['SIT', 'PROD'] };
  // Chỉ /sm/profile, /sm/ds là giả; /sm/prod và mọi đường khác tới cầu thật
  const gia = () => {
    const w = Wn(); if (w.__gia) return; w.__gia = true; w.__goi = [];
    const goc = w.fetch.bind(w);
    w.fetch = (u, o) => {
      const s = String(u), p = s.split('?')[0]; w.__goi.push(((o && o.method) || 'GET') + ' ' + s);
      const d = p === '/sm/profile' ? PROF : p === '/sm/ds' ? DS : null;
      return d ? Promise.resolve(new w.Response(JSON.stringify(d), { status: 200, headers: { 'Content-Type': 'application/json' } })) : goc(u, o);
    };
  };
  const dung = async () => { gia(); Wn().localStorage.removeItem('jig-m-sm-env-classforme'); await Wn().JIG.screens.secret.render(q('.sm')); return cho(() => qa('.sm-row[data-n]').length, 10); };
  const nhom = (env) => qa('.sm-group').find((g) => g.querySelector(`[data-fetchall="${env}"]`));
  const nut = (env) => { const g = nhom(env); return g ? [g.querySelector(`[data-fetchall="${env}"]`), ...g.querySelectorAll('[data-a="fetch"]')] : []; };
  const tat = (b) => !!b && b.disabled && b.hasAttribute('data-pg-tat');
  const thay = (n) => !!n && n.getClientRects().length > 0 && Wn().getComputedStyle(n).visibility !== 'hidden';
  const KB = (window.KB = {});
  KB.san = async () => !!F() && !!D() && D().readyState === 'complete' && !!Wn().JIG && !!Wn().JIG.screens && !!Wn().JIG.screens.secret && !!q('.sm');

  KB.het = buoc('AC-382', async () => {
    kiem('AC-382', 'tab Secrets dựng với nhóm SIT và PROD', !!(await dung()) && !!nhom('PROD') && !!nhom('SIT'), D().body.innerHTML.slice(0, 300));
    kiem('AC-382', 'mở màn có PROD → GET /sm/prod?moi=1', Wn().__goi.includes('GET /sm/prod?moi=1'), Wn().__goi);
    const note = await cho(() => { const n = q('#pg-aws'); return n && !/Checking access/.test(chu(n)) && n; }, 15);
    kiem('AC-382', 'callout #pg-aws có lý do «expired for aeh-prod» là chữ thấy được', !!note && /expired for aeh-prod/.test(chu(note)) && thay(note), note ? chu(note) : 'chưa có callout');
    kiem('AC-382', 'callout có nút Sign in AWS (Fix của nguồn)', !!note && !!note.querySelector('[data-pg-fix="setup:prod:aws"]') && /Sign in AWS/.test(chu(note)), note ? note.innerHTML.slice(0, 300) : '');
    const pr = nut('PROD');
    kiem('AC-382', 'Fetch all PROD + Fetch của 2 hàng PROD tắt (disabled, data-pg-tat)', pr.length === 3 && pr.every(tat), pr.map((b) => [b.disabled, b.hasAttribute('data-pg-tat')]));
    kiem('AC-382', 'nút tắt trỏ aria-describedby tới callout lý do', pr.every((b) => b.getAttribute('aria-describedby') === 'pg-aws'), pr.map((b) => b.getAttribute('aria-describedby')));
    kiem('AC-382', 'Fetch SIT không bị PROD chặn', nut('SIT').length === 2 && nut('SIT').every((b) => !b.disabled), nut('SIT').map((b) => b.disabled));
    kiem('AC-382', 'màn không còn chữ đăng nhập phiên PROD cũ', !chu(q('.sm')).includes('Sign in to ' + 'PROD'), '');
    pr[0].removeAttribute('disabled'); pr[0].click(); await ngu(500); // gỡ disabled bằng tay vẫn bị bộ chặn của JIG.prodBtn giữ
    kiem('AC-382', 'bấm Fetch PROD (kể cả gỡ disabled): không mở hộp xác nhận, không POST /sm/fetch-mot', !D().querySelector('.modal') && !Wn().__goi.some((x) => x.startsWith('POST /sm/fetch-mot')), Wn().__goi);
  });

  KB.ok = buoc('AC-382', async () => {
    const r = q('[data-pg-retry="aws"]');
    kiem('AC-382', 'callout có Retry', !!r, '');
    if (!r) return;
    r.click();
    const on = await cho(() => nut('PROD').length === 3 && nut('PROD').every((b) => !b.disabled) && !q('.pg-note.err'), 15);
    kiem('AC-382', 'sts rc=0 → Retry: Fetch PROD bật, hết callout lỗi, không mở lại màn', !!on, nut('PROD').map((b) => b.disabled));
    kiem('AC-382', 'Retry gọi /sm/prod?moi=1 lần nữa', Wn().__goi.filter((x) => x === 'GET /sm/prod?moi=1').length >= 2, Wn().__goi);
  });
})();
JS
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
kb "kich 1280 800"; kb "theme dark"; kb "mo ${URL}#secret"; kb "cho KB.san()"
kb "chay KB.het()"; kb "chup $C/sm-prod-het.png"; kb "co sts-ok"; kb "chay KB.ok()"; kb "chup $C/sm-prod-ok.png"; kb "het"
"$W/wk" "$URL" "$D" "$W/kb.js" "$W/co" < "$K" > "$W/chinh.log" 2>&1 & WK=$!; wait "$WK"; m=$?; WK=""
grep -E '^(ok  |HONG) ' "$W/chinh.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG bộ lái dừng giữa chừng (mã $m)"; tail -15 "$W/chinh.log"; }
[ -z "${CHUP:-}" ] || cp "$W/chinh.log" "$C/" 2>/dev/null
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" -gt 0 ] || [ "$O" -ge 16 ] || { echo "HONG thiếu phép kiểm ($O)"; H=1; }; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]

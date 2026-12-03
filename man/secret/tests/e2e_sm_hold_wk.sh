#!/bin/bash
# e2e_sm_hold_wk.sh — AC-333 (FR-219): «Hold to reveal» của màn Secrets luôn có phản hồi, trên WebKit thật với cầu thử thật (tests/e2e_ws_cau.sh: vai ops,
# KHÔNG phiên PROD, AWS là cổng đóng). Trang Secrets thật (#sm-khung iframe), ngăn kéo Keys thật (JIG.secret.keysDrawer), PointerEvent thật lên nút.
#  PROD chưa có phiên, có tệp local PROD: pointerdown rồi pointerup ngay → đúng MỘT toast lỗi có nút «Sign in to PROD…»; bấm lại khi toast còn → vẫn một;
#    bấm nút → POST /phien-prod/dang-nhap tới cầu, toast tắt; value không ra DOM.
#  SIT (không cần phiên): bấm nhanh → toast «Press and hold to reveal», value không ra DOM; giữ → .sm-val có value thật của tệp; thả → mặt nạ.
# TRÊN MAC: CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash man/secret/tests/e2e_sm_hold_wk.sh · CHẠY KHÔ phần cầu (Linux được): KHO=1 /bin/bash …
# Không đụng cầu 8301, ~/.config/fa-cau, Keychain. Cổng CONG (mặc định 8495).
set -u
D=$(cd "$(dirname "$0")/../../.." && pwd); CONG=${CONG:-8495}; KHO=${KHO:-}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-smhold.XXXXXX") || exit 3; case "$W" in */jig-smhold.*) ;; *) exit 3 ;; esac
WK=""
. "$D/tests/e2e_ws_cau.sh"
don() { ws_tat; [ -n "$WK" ] && kill "$WK" 2>/dev/null; rm -rf "$W"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban"; then echo "HONG cổng $CONG đang có người dùng"; exit 3; fi
URL="http://127.0.0.1:$CONG/"; RA="$W/ra.txt"; : > "$RA"
noi() { echo "$1" | tee -a "$RA"; }
ws_gia; ws_chep "$D" "$W/src" || { noi "HONG không chép được mã thử"; exit 4; }
ws_trang_thai "$W/t"
mkdir -p "$W/t/goc/resources/classforme/prod"
printf '[{"secret_key": "aeh-prod-notification", "secret_value": {"SMTP_HOST": "smtp.prod.gia.local"}}]\n' > "$W/t/goc/resources/classforme/prod/aws_secrets_prod.json"
ws_mo "$W/src" "$CONG" "$W/t" || exit 5
G1() { curl -s --max-time 10 -H "Origin: http://127.0.0.1:$CONG" "${URL}sm/gia-tri?env=$1&secret=$2&field=SMTP_HOST"; }
TU=$(G1 PROD aeh-prod-notification)
echo "$TU" | grep -q '"can_phien_prod": *true' && noi "ok   AC-333 cầu thử từ chối GET /sm/gia-tri env PROD bằng can_phien_prod (có tệp local PROD)" || { noi "HONG AC-333 cầu thử không từ chối kiểu can_phien_prod: $(echo "$TU" | head -c 300)"; exit 4; }
SV=$(G1 SIT aeh-sit-notification)
echo "$SV" | grep -q '"gt": *"smtp.gia.local"' && noi "ok   AC-333 cầu thử trả value SIT từ tệp đã fetch" || { noi "HONG AC-333 cầu thử không trả value SIT: $(echo "$SV" | head -c 300)"; exit 4; }
[ -z "$KHO" ] || { echo XANH; exit 0; }
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
cat > "$W/kb.js" <<'JS'
// Kịch bản phía trang của man/secret/tests/e2e_sm_hold_wk.sh (AC-333). Màn Secrets nằm trong iframe của shell (#sm-khung iframe), cùng origin.
(() => {
  let kq = [];
  const kiem = (ac, ten, dung, them) => { kq.push((dung ? 'ok   ' : 'HONG ') + ac + ' ' + ten + (dung ? '' : '  (' + (typeof them === 'string' ? them : JSON.stringify(them) || '').replace(/\s+/g, ' ').slice(0, 500) + ')')); };
  const buoc = (ac, f) => async (...a) => { kq = []; try { await f(...a); } catch (e) { kiem(ac, 'kịch bản dừng giữa chừng', false, String((e && e.stack) || e)); } return kq; };
  const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
  const cho = async (f, giay = 10) => { for (let i = 0; i < giay * 10; i++) { try { const v = await f(); if (v) return v; } catch { /* chưa có */ } await ngu(100); } return null; };
  const F = () => document.querySelector('#sm-khung iframe'), D = () => F().contentDocument, Wn = () => F().contentWindow;
  const qa = (s) => [...D().querySelectorAll(s)];
  const chu = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
  const MASK = '••••••••••••';
  const mo = (env, name) => {
    qa('.drawer [data-close]').forEach((b) => b.click());
    Wn().JIG.secret.keysDrawer({ name, env, keys: ['SMTP_HOST'], fetched: { keys: ['SMTP_HOST'], phut: 5 }, path: '/thu/aws_secrets_' + env.toLowerCase() + '.json', upd: 5, arn: 'arn:thu' }, { id: 'thu' }, () => {});
    const b = qa('.drawer [data-hold]').filter((x) => !x.disabled).pop(), v = b && b.closest('[data-k]').querySelector('[data-v]');
    return { b, v };
  };
  const pe = (b, t) => b.dispatchEvent(new (Wn().PointerEvent)(t, { bubbles: true, cancelable: true }));
  const KB = (window.KB = {});
  KB.san = async () => !!F() && !!D() && D().readyState === 'complete' && !!Wn().JIG && !!Wn().JIG.secret && !!Wn().JIG.secret.keysDrawer && !!Wn().ppDangNhap;

  KB.prod = buoc('AC-333', async () => {
    const w = Wn(); w.__goi = []; const goc = w.fetch; w.fetch = (u, o) => { w.__goi.push(((o && o.method) || 'GET') + ' ' + String(u)); return goc(u, o); };
    qa('.toast').forEach((t) => t.remove());
    const { b, v } = mo('PROD', 'aeh-prod-notification');
    kiem('AC-333', 'ngăn kéo PROD có nút Hold to reveal bấm được', !!b && !!v, '');
    pe(b, 'pointerdown'); pe(b, 'pointerup');
    await cho(() => w.__goi.some((x) => x.includes('/sm/gia-tri?env=PROD')), 3); await ngu(900);
    const ts = qa('.toast:not(.out)');
    kiem('AC-333', 'PROD chưa phiên, bấm rồi thả ngay → đúng MỘT toast', ts.length === 1, ts.map(chu));
    const t = ts[0], a = t && t.querySelector('[data-toast-act]');
    kiem('AC-333', 'toast là lỗi cần đăng nhập PROD', !!t && /Production needs its own sign-in|PROD session ended/.test(chu(t)), chu(t));
    kiem('AC-333', 'toast có nút «Sign in to PROD…»', !!a && chu(a) === 'Sign in to PROD…', a && chu(a));
    kiem('AC-333', 'value PROD không ra DOM', v.textContent === MASK && !D().body.textContent.includes('smtp.prod.gia.local'), v.textContent);
    pe(b, 'pointerdown'); await ngu(900); pe(b, 'pointerup'); await ngu(400);
    kiem('AC-333', 'giữ lại khi toast còn → vẫn một toast', qa('.toast:not(.out)').length === 1, qa('.toast').map(chu));
    a.click();
    kiem('AC-333', 'bấm nút → POST /phien-prod/dang-nhap', !!(await cho(() => w.__goi.includes('POST /phien-prod/dang-nhap'))), w.__goi);
    kiem('AC-333', 'toast tắt sau khi bấm', !!(await cho(() => qa('.toast').length === 0, 3)), qa('.toast').map(chu));
  });

  KB.sit = buoc('AC-333', async () => {
    qa('.toast').forEach((t) => t.remove());
    const { b, v } = mo('SIT', 'aeh-sit-notification');
    pe(b, 'pointerdown'); pe(b, 'pointerup'); await ngu(1200);
    const ts = qa('.toast:not(.out)');
    kiem('AC-333', 'SIT bấm nhanh → một toast «Press and hold to reveal»', ts.length === 1 && chu(ts[0]) === 'Press and hold to reveal', ts.map(chu));
    kiem('AC-333', 'SIT bấm nhanh → value không ra DOM', v.textContent === MASK, v.textContent);
    ts.forEach((t) => t.remove());
    pe(b, 'pointerdown');
    const hien = await cho(() => v.textContent === 'smtp.gia.local', 5);
    kiem('AC-333', 'SIT giữ → .sm-val hiện value của tệp', !!hien, v.textContent);
    kiem('AC-333', 'giữ đủ lâu → không toast hướng dẫn', qa('.toast:not(.out)').length === 0, qa('.toast').map(chu));
    pe(b, 'pointerup');
    kiem('AC-333', 'thả → mặt nạ', v.textContent === MASK, v.textContent);
  });
})();
JS
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
kb "kich 1280 800"; kb "theme dark"; kb "mo ${URL}#secret"; kb "cho KB.san()"
kb "chay KB.prod()"; kb "chay KB.sit()"; kb "chup $C/sm-hold.png"; kb "het"
"$W/wk" "$URL" "$D" "$W/kb.js" "$W/co" < "$K" > "$W/chinh.log" 2>&1 & WK=$!; wait "$WK"; m=$?; WK=""
grep -E '^(ok  |HONG) ' "$W/chinh.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG bộ lái dừng giữa chừng (mã $m)"; tail -15 "$W/chinh.log"; }
N=$(grep -c 'POST /phien-prod/dang-nhap' "$W/t/cau.out"); [ "$N" = 1 ] && noi "ok   AC-333 cầu nhận đúng một POST /phien-prod/dang-nhap từ nút của toast" || noi "HONG AC-333 cầu nhận $N POST /phien-prod/dang-nhap (cần 1)"
[ -z "${CHUP:-}" ] || cp "$W/chinh.log" "$C/" 2>/dev/null
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]

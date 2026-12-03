#!/bin/bash
# e2e_pp_toast_wk.sh — AC-329 (FR-218): hết phiên PROD trên trang Midnight (màn Argo) → đúng MỘT toast lỗi có nút «Sign in to PROD…», POST bị từ chối thêm
# khi toast còn không ra toast mới, không có .pp-nut; bấm nút → POST /phien-prod/dang-nhap, toast tắt. Cùng lần chạy đo computed style thật của AC-332
# (.check:disabled mờ 0.45, cursor not-allowed; .selbar nền = --glass). WebKit thật trên Mac, cầu thật dựng bằng tests/e2e_ws_cau.sh (vai ops, không phiên PROD,
# AWS, Argo, Jenkins là cổng đóng). Từ chối thật của cầu: POST /sm/fetch-mot {env:PROD} nằm trong PROD_WRITE (cau/prod_session.py) nên cầu trả can_phien_prod.
# TRÊN MAC: CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash tests/e2e_pp_toast_wk.sh · CHẠY KHÔ phần cầu (Linux được): KHO=1 /bin/bash tests/e2e_pp_toast_wk.sh
# Không đụng cầu 8301, ~/.config/fa-cau, Keychain. Cổng CONG (mặc định 8491).
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:-8491}; KHO=${KHO:-}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-pptoast.XXXXXX") || exit 3; case "$W" in */jig-pptoast.*) ;; *) exit 3 ;; esac
WK=""
. "$D/tests/e2e_ws_cau.sh"
don() { ws_tat; [ -n "$WK" ] && kill "$WK" 2>/dev/null; rm -rf "$W"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban"; then echo "HONG cổng $CONG đang có người dùng"; exit 3; fi
URL="http://127.0.0.1:$CONG/"; RA="$W/ra.txt"; : > "$RA"
noi() { echo "$1" | tee -a "$RA"; }
ws_gia; ws_chep "$D" "$W/src" || { noi "HONG không chép được mã thử"; exit 4; }
ws_trang_thai "$W/t"
ws_mo "$W/src" "$CONG" "$W/t" || exit 5
# Cầu phải từ chối đúng kiểu trước khi lái trang: không phiên PROD → {loi, can_phien_prod:true}
TU=$(curl -s --max-time 10 -X POST -H 'Content-Type: application/json' -H "Origin: http://127.0.0.1:$CONG" -H 'X-Jig-Project: pay' -d '{"env":"PROD"}' "${URL}sm/fetch-mot")
echo "$TU" | grep -q '"can_phien_prod": *true' && noi "ok   AC-329 cầu thử từ chối POST /sm/fetch-mot env PROD bằng can_phien_prod" || { noi "HONG AC-329 cầu thử không từ chối kiểu can_phien_prod: $(echo "$TU" | head -c 300)"; exit 4; }
[ -z "$KHO" ] || { echo XANH; exit 0; }
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
# Kịch bản phía trang (một tệp với vỏ để đơn vị AC-329 giữ trong scope của nó)
cat > "$W/kb.js" <<'JS'
// Kịch bản phía trang của tests/e2e_pp_toast_wk.sh (AC-329, AC-332), bộ lái tests/wk_ws.swift nạp ở atDocumentStart của khung chính.
// Màn Argo nằm trong iframe của shell (#ar-khung iframe), cùng origin. Mỗi hàm KB.* trả mảng dòng «ok   <mã> …» hay «HONG <mã> …».
(() => {
  let kq = [];
  const kiem = (ac, ten, dung, them) => { kq.push((dung ? 'ok   ' : 'HONG ') + ac + ' ' + ten + (dung ? '' : '  (' + (typeof them === 'string' ? them : JSON.stringify(them) || '').replace(/\s+/g, ' ').slice(0, 500) + ')')); };
  const buoc = (ac, f) => async (...a) => { kq = []; try { await f(...a); } catch (e) { kiem(ac, 'kịch bản dừng giữa chừng', false, String((e && e.stack) || e)); } return kq; };
  const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
  const cho = async (f, giay = 10) => { for (let i = 0; i < giay * 10; i++) { try { const v = await f(); if (v) return v; } catch { /* chưa có */ } await ngu(100); } return null; };
  const F = () => document.querySelector('#ar-khung iframe'), D = () => F().contentDocument, Wn = () => F().contentWindow;
  const qa = (s) => [...D().querySelectorAll(s)];
  const chu = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
  const tu = () => Wn().fetch('/sm/fetch-mot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ env: 'PROD' }) }).then((r) => r.json());
  const KB = (window.KB = {});
  KB.san = async () => !!F() && !!D() && D().readyState === 'complete' && !!Wn().JIG && !!Wn().ppLay && !!Wn().PP;

  KB.toast = buoc('AC-329', async () => {
    const w = Wn(); w.__goi = []; const goc = w.fetch; w.fetch = (u, o) => { w.__goi.push(String(u)); return goc(u, o); };
    const k = await Promise.all([tu(), tu(), tu()]);
    kiem('AC-329', 'cầu từ chối cả 3 POST cùng lúc bằng can_phien_prod', k.every((x) => x && x.can_phien_prod), k);
    await ngu(600);
    const ts = qa('.toast:not(.out)');
    kiem('AC-329', '3 POST bị từ chối cùng lúc → đúng MỘT toast', ts.length === 1, ts.map(chu));
    const t = ts[0];
    kiem('AC-329', 'toast lỗi nói cần đăng nhập PROD', !!t && /Production needs its own sign-in|PROD session ended/.test(chu(t)), chu(t));
    const b = t && t.querySelector('[data-toast-act]');
    kiem('AC-329', 'toast có nút «Sign in to PROD…»', !!b && chu(b) === 'Sign in to PROD…', b && chu(b));
    kiem('AC-329', 'trang Midnight không chèn .pp-nut', qa('.pp-nut').length === 0, qa('.pp-nut').length);
    await tu(); await ngu(600);
    kiem('AC-329', 'POST bị từ chối thêm khi toast còn → vẫn một toast', qa('.toast:not(.out)').length === 1, qa('.toast').map(chu));
    await ngu(3600);
    kiem('AC-329', 'toast có nút giữ quá 3,2 giây (TOAST_MS)', qa('.toast:not(.out)').length === 1, qa('.toast').length);
  });

  KB.bam = buoc('AC-329', async () => {
    const b = qa('.toast:not(.out) [data-toast-act]')[0];
    if (!b) { kiem('AC-329', 'không thấy nút Sign in to PROD… để bấm', false, ''); return; }
    b.click();
    const goi = await cho(() => Wn().__goi.includes('/phien-prod/dang-nhap'));
    kiem('AC-329', 'bấm nút → POST /phien-prod/dang-nhap', !!goi, Wn().__goi);
    const het = await cho(() => qa('.toast').length === 0, 3);
    kiem('AC-329', 'toast tắt sau khi bấm', !!het, qa('.toast').map(chu));
  });

  // AC-332: computed style thật trong trang Midnight (ui.css nhúng vào iframe)
  KB.check = buoc('AC-332', async () => {
    const d = D(), w = Wn(), the = d.createElement('div');
    the.innerHTML = '<input type="checkbox" class="check" disabled checked><input type="checkbox" class="check" checked><div class="selbar"><b>2</b> selected<span class="grow"></span></div><div class="thu-glass" style="background:var(--glass)"></div>';
    d.body.append(the);
    const [tat, bat] = the.querySelectorAll('.check'), sb = the.querySelector('.selbar'), g = the.querySelector('.thu-glass');
    const cs = (n) => w.getComputedStyle(n);
    kiem('AC-332', '.check:disabled opacity 0.45, cursor not-allowed (' + (w.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') + ')', cs(tat).opacity === '0.45' && cs(tat).cursor === 'not-allowed', [cs(tat).opacity, cs(tat).cursor]);
    kiem('AC-332', '.check bật không mờ (opacity 1)', cs(bat).opacity === '1', cs(bat).opacity);
    kiem('AC-332', '.selbar nền = --glass, flex, sticky', cs(sb).backgroundColor === cs(g).backgroundColor && cs(sb).display === 'flex' && cs(sb).position === 'sticky', [cs(sb).backgroundColor, cs(g).backgroundColor, cs(sb).display, cs(sb).position]);
    the.remove();
  });
})();
JS
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
kb "kich 1280 800"; kb "theme dark"; kb "mo ${URL}#argo"; kb "cho KB.san()"
kb "chay KB.toast()"; kb "chup $C/pp-toast-toi.png"; kb "chay KB.bam()"
kb "chay KB.check()"; kb "theme light"; kb "chay KB.check()"; kb "het"
"$W/wk" "$URL" "$D" "$W/kb.js" "$W/co" < "$K" > "$W/chinh.log" 2>&1 & WK=$!; wait "$WK"; m=$?; WK=""
grep -E '^(ok  |HONG) ' "$W/chinh.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG bộ lái dừng giữa chừng (mã $m)"; tail -15 "$W/chinh.log"; }
# Nút của toast đi tới cầu thật (nhật ký truy cập của cầu thử)
N=$(grep -c 'POST /phien-prod/dang-nhap' "$W/t/cau.out"); [ "$N" = 1 ] && noi "ok   AC-329 cầu nhận đúng một POST /phien-prod/dang-nhap từ nút của toast" || noi "HONG AC-329 cầu nhận $N POST /phien-prod/dang-nhap (cần 1)"
[ -z "${CHUP:-}" ] || cp "$W/chinh.log" "$C/" 2>/dev/null
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]

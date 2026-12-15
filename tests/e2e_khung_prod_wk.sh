#!/bin/bash
# e2e_khung_prod_wk.sh — AC-369 (FR-234): thành phần nút ghi PROD dùng chung trong WebKit thật trên Mac. Trang Midnight (màn Argo, iframe của shell) vẽ
# JIG.prodNote + JIG.prodBtn với C-PROD-1 giả (tu_choi 401) và C-PROD-2 giả (build=false, build=null): lý do là chữ THẤY ĐƯỢC (không chỉ title), nút tắt
# không tới handler kể cả khi gỡ disabled, bấm Open Setup thì shell sang Setup ở #setup/prod-jenkins; khi Setup đã nhận prod-<nguon> (AC-365) thì
# cuộn tới [data-prod-row=jenkins] và focus nằm trong dòng đó. Cùng lần chạy đo computed style của AC-332 (.check:disabled, .selbar) như e2e_pp_toast_wk.sh.
# Khi Jenkins AC-373 dùng thành phần, Authority thử thêm tay ở TEST: Jenkins PROD trả 401 → callout lý do, Trigger tắt, Open Setup như trên.
# TRÊN MAC: CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash tests/e2e_khung_prod_wk.sh · CHẠY KHÔ phần cầu (Linux được): KHO=1 /bin/bash tests/e2e_khung_prod_wk.sh
# Không đụng cầu 8301, ~/.config/fa-cau, Keychain. Cổng CONG (mặc định 8493). Không gọi Jenkins, Argo, AWS, Keycloak thật.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:-8493}; KHO=${KHO:-}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-khprod.XXXXXX") || exit 3; case "$W" in */jig-khprod.*) ;; *) exit 3 ;; esac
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
JS=$(curl -s --max-time 10 "${URL}ui/jig.js")
echo "$JS" | grep -q 'prodGate(src, quyen, act)' && echo "$JS" | grep -q 'openSetup(dich' && noi "ok   AC-369 cầu phục vụ ui/jig.js có prodGate, openSetup" || { noi "HONG AC-369 /ui/jig.js của cầu thử thiếu thành phần PROD"; exit 4; }
[ -z "$KHO" ] || { echo XANH; exit 0; }
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
# Kịch bản phía trang (một tệp với vỏ để đơn vị AC-369 giữ trong scope của nó)
cat > "$W/kb.js" <<'JS'
// Kịch bản phía trang của tests/e2e_khung_prod_wk.sh (AC-369, AC-332), bộ lái tests/wk_ws.swift nạp ở atDocumentStart của khung chính.
(() => {
  let kq = [];
  const kiem = (ac, ten, dung, them) => { kq.push((dung ? 'ok   ' : 'HONG ') + ac + ' ' + ten + (dung ? '' : '  (' + (typeof them === 'string' ? them : JSON.stringify(them) || '').replace(/\s+/g, ' ').slice(0, 500) + ')')); };
  const buoc = (ac, f) => async (...a) => { kq = []; try { await f(...a); } catch (e) { kiem(ac, 'kịch bản dừng giữa chừng', false, String((e && e.stack) || e)); } return kq; };
  const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
  const cho = async (f, giay = 10) => { for (let i = 0; i < giay * 10; i++) { try { const v = await f(); if (v) return v; } catch { /* chưa có */ } await ngu(100); } return null; };
  const F = () => document.querySelector('#ar-khung iframe'), D = () => F().contentDocument, Wn = () => F().contentWindow;
  const chu = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
  const thay = (w, n) => { if (!n) return false; const r = n.getBoundingClientRect(), s = w.getComputedStyle(n); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0; };
  const TU = { nguon: 'jenkins', trang_thai: 'tu_choi', ma: 401, ly_do: 'Jenkins PROD rejected the token (401).', danh_tinh: null, sua: 'setup:prod:jenkins', luc: 1 };
  const SS = { ...TU, trang_thai: 'san_sang', ma: null, ly_do: '' };
  const KB = (window.KB = {});
  KB.san = async () => !!F() && !!D() && D().readyState === 'complete' && !!Wn().JIG && typeof Wn().JIG.prodBtn === 'function';

  KB.nut = buoc('AC-369', async () => {
    const d = D(), w = Wn(), J = w.JIG, the = d.createElement('div'); the.id = 'thu-pg'; the.style.cssText = 'padding:16px;display:flex;flex-direction:column;gap:12px;align-items:flex-start';
    the.innerHTML = String(J.prodNote(TU, { retry: true })) + J.prodBtn({ label: 'Trigger', icon: 'play', kind: 'primary', act: 'build', src: TU, id: 'e-src', attrs: { 'data-act': 'trigger' } })
      + '<div>' + J.prodBtn({ label: 'Trigger', act: 'build', src: SS, quyen: { quyen: { build: false }, ly_do: { build: 'You cannot build this job.' } }, id: 'e-item', attrs: { 'data-act': 'trigger' } }) + '</div>'
      + '<div>' + J.prodBtn({ label: 'Trigger', act: 'build', src: SS, quyen: { quyen: { build: null } }, id: 'e-null', attrs: { 'data-act': 'trigger' } }) + '</div>';
    const view = d.querySelector('#view') || d.body; view.prepend(the);
    let chay = 0; the.addEventListener('click', (e) => { if (e.target.closest('[data-act=trigger]')) chay++; });
    const bs = the.querySelector('#e-src'), bi = the.querySelector('#e-item'), bn = the.querySelector('#e-null');
    const ds = d.getElementById(bs.getAttribute('aria-describedby')), di = d.getElementById(bi.getAttribute('aria-describedby'));
    kiem('AC-369', 'nút tắt vì nguồn: disabled, lý do 401 thấy được ở callout aria-describedby', bs.disabled && thay(w, ds) && chu(ds).includes('401'), [bs.disabled, chu(ds)]);
    kiem('AC-369', 'nút tắt vì mục: .pg-why thấy được cạnh nút', bi.disabled && thay(w, di) && chu(di) === 'You cannot build this job.', [bi.disabled, chu(di)]);
    kiem('AC-369', 'không nút nào mang lý do chỉ trong title', ![bs, bi].some((b) => (b.title || '').length), [bs.title, bi.title]);
    kiem('AC-369', 'quyen null: nút bật, «Permission not checked» thấy được', !bn.disabled && thay(w, d.getElementById('e-null-why')) && chu(d.getElementById('e-null-why')) === 'Permission not checked');
    kiem('AC-369', 'nút tắt: cursor not-allowed', w.getComputedStyle(bs).cursor === 'not-allowed', w.getComputedStyle(bs).cursor);
    bs.disabled = false; bs.removeAttribute('disabled'); bs.click(); bi.disabled = false; bi.click();
    kiem('AC-369', 'gỡ disabled bằng tay rồi bấm: handler của màn không chạy', chay === 0, chay);
    bn.click(); kiem('AC-369', 'nút bật: handler chạy', chay === 1, chay);
  });

  KB.fix = buoc('AC-369', async () => {
    const b = D().querySelector('#thu-pg [data-pg-fix]');
    kiem('AC-369', 'callout có nút Open Setup [data-pg-fix=setup:prod:jenkins]', !!b && chu(b) === 'Open Setup' && b.getAttribute('data-pg-fix') === 'setup:prod:jenkins', b && b.outerHTML);
    if (!b) return;
    b.click();
    const den = await cho(() => document.body.dataset.man === 'cai-dat' && location.hash === '#setup/prod-jenkins', 5);
    kiem('AC-369', 'bấm Open Setup → shell sang Setup, hash #setup/prod-jenkins', !!den, [document.body.dataset.man, location.hash]);
    const cd = () => document.querySelector('#cd-khung iframe').contentDocument;
    const row = await cho(() => cd().querySelector('[data-prod-row=jenkins]'), 10);
    const fo = row && await cho(() => row.contains(cd().activeElement), 3);
    kiem('AC-369', '(cần AC-365) Setup cuộn tới [data-prod-row=jenkins], focus trong dòng đó', !!fo, row ? (cd().activeElement || {}).outerHTML : 'không có [data-prod-row=jenkins]');
  });

  // AC-332: computed style thật trong trang Midnight (chép từ e2e_pp_toast_wk.sh, khi AC-368 gỡ tệp đó thì phần đo này ở lại đây)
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
kb "chay KB.nut()"; kb "chup $C/khung-prod-nut.png"; kb "chay KB.check()"
kb "chay KB.fix()"; kb "chup $C/khung-prod-setup.png"; kb "theme light"; kb "het"
"$W/wk" "$URL" "$D" "$W/kb.js" "$W/co" < "$K" > "$W/chinh.log" 2>&1 & WK=$!; wait "$WK"; m=$?; WK=""
grep -E '^(ok  |HONG) ' "$W/chinh.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG bộ lái dừng giữa chừng (mã $m)"; tail -15 "$W/chinh.log"; }
[ -z "${CHUP:-}" ] || cp "$W/chinh.log" "$C/" 2>/dev/null
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]

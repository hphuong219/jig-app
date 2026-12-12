#!/bin/bash
# e2e_khung_nap_wk.sh — AC-509 (FR-274, FR-126): mở app ở #jenkins thì chỉ Waiting, Jenkins, SSH có tài liệu (4 tài liệu cả shell);
# không request /setup/*, /api/* nào; mở API lần đầu thì đúng 1 /api/trang + 1 /api/bien; ⌘, (Bảng lệnh › Open Setup) và
# Connections › Fix in Setup lúc Setup chưa nạp vẫn tới đúng chỗ (moDau, moO gọi sau load qua window.jigSetup).
# AC-510 (FR-274, FR-133): đứng ở Secrets (đã mở Git, API, Setup), Bảng lệnh › Switch project to … hai lần: mỗi lần ≤ 3 khung nạp lại,
# Git, API, Setup ẩn không còn tài liệu, không khung nào còn tài liệu của Project cũ, SSH không nạp lại; mở API sau đó là Project mới.
# WebKit thật trên Mac, cầu thật dựng bằng tests/e2e_ws_cau.sh (vai ops, AWS, Argo, Jenkins là cổng đóng). Chạy kèm tests/e2e_ws_wk.sh (AC-205 đọc data-src).
# TRÊN MAC: CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash tests/e2e_khung_nap_wk.sh · CHẠY KHÔ phần cầu (Linux được): KHO=1 /bin/bash tests/e2e_khung_nap_wk.sh
# Không đụng cầu 8301, ~/.config/fa-cau, Keychain. Cổng CONG (mặc định 8495).
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:-8495}; KHO=${KHO:-}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-khungnap.XXXXXX") || exit 3; case "$W" in */jig-khungnap.*) ;; *) exit 3 ;; esac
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
# Cầu phục vụ shell có LUOI mới (đúng mã vừa chép)
curl -s --max-time 10 "$URL" | grep -q "const tha = (k, f)" && noi "ok   AC-510 cầu thử phục vụ shell trả khung ẩn về chưa nạp" || { noi "HONG AC-510 shell của cầu thử chưa có tha"; exit 4; }
curl -s --max-time 10 "$URL" | grep -q "const LUOI = \['/git', '/argo', '/secret', '/api', '/cai-dat'\];" && noi "ok   AC-509 cầu thử phục vụ shell nạp lười Secrets, API, Setup" || { noi "HONG AC-509 shell của cầu thử chưa có LUOI mới"; exit 4; }
[ -z "$KHO" ] || { echo XANH; exit 0; }
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
# Kịch bản phía trang (một tệp với vỏ để đơn vị AC-509, AC-510 giữ trong scope của nó)
cat > "$W/kb.js" <<'JS'
// Kịch bản phía trang của tests/e2e_khung_nap_wk.sh (AC-509), bộ lái tests/wk_ws.swift nạp ở atDocumentStart của khung chính (shell).
// Mỗi hàm KB.* trả mảng dòng «ok   AC-509 …» hay «HONG AC-509 …» (KB.doi: AC-510).
(() => {
  let kq = [], ma = 'AC-509';
  const kiem = (ten, dung, them) => { kq.push((dung ? 'ok   ' : 'HONG ') + ma + ' ' + ten + (dung ? '' : '  (' + (typeof them === 'string' ? them : JSON.stringify(them) || '').replace(/\s+/g, ' ').slice(0, 500) + ')')); };
  const buoc = (f) => async (...a) => { kq = []; try { await f(...a); } catch (e) { kiem('kịch bản dừng giữa chừng', false, String((e && e.stack) || e)); } return kq; };
  const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
  const cho = async (f, giay = 10) => { for (let i = 0; i < giay * 10; i++) { try { const v = await f(); if (v) return v; } catch { /* chưa có */ } await ngu(100); } return null; };
  const K = { ct: 'cho', jk: 'jenkins', gt: 'git', ar: 'argo', sm: 'secret', ap: 'api', cd: 'cai-dat', ssh: 'ssh' };
  const F = (k) => document.querySelector('#' + k + '-khung iframe');
  const coTaiLieu = (k) => { try { const d = F(k).contentDocument; return !!d && d.URL !== 'about:blank'; } catch { return true; } };
  const xong = (k) => { try { const d = F(k).contentDocument; return d.URL !== 'about:blank' && d.readyState === 'complete'; } catch { return false; } };
  const duong = (u) => { try { return new URL(u, location.href).pathname; } catch { return String(u); } };
  // Mọi request đã đi: của shell và của mọi khung có tài liệu (navigation + resource, gồm fetch)
  const req = () => {
    const ds = [['shell', window]].concat(Object.keys(K).filter(coTaiLieu).map((k) => [k, F(k).contentWindow]));
    return ds.flatMap(([k, w]) => ['navigation', 'resource'].flatMap((t) => w.performance.getEntriesByType(t).map((e) => [k, duong(e.name)])));
  };
  const cam = (p) => /^\/(setup|api)\//.test(p) || /^\/(secret|api|cai-dat)$/.test(p);
  const KB = (window.KB = {});
  KB.san = async () => document.readyState === 'complete' && xong('ct') && xong('jk') && !!window.jigSetup;

  KB.mo = buoc(async () => {
    await ngu(3000);  // Waiting, Jenkins đọc lần đầu xong
    const co = Object.keys(K).filter(coTaiLieu);
    kiem('mở app ở #jenkins: khung có tài liệu đúng là ct jk ssh', co.join(' ') === 'ct jk ssh', co);
    kiem('mở app: 4 tài liệu tính cả shell', co.length + 1 === 4, co.length + 1);
    const luoi = ['gt', 'ar', 'sm', 'ap', 'cd'].filter((k) => !F(k).hasAttribute('data-src'));
    kiem('gt ar sm ap cd còn data-src', !luoi.length, luoi);
    const sai = req().filter(([, p]) => cam(p));
    kiem('không request /setup/*, /api/* (trừ /cai-dat/trang-thai), không tài liệu /secret /api /cai-dat', !sai.length, sai);
  });

  KB.api = buoc(async () => {
    document.querySelector('aside a.muc[data-man=api]').click();
    const ok = await cho(() => xong('ap'), 15); kiem('bấm API thì khung API nạp', !!ok, F('ap').getAttribute('data-src'));
    await ngu(3000);
    const p = F('ap').contentWindow.performance.getEntriesByType('resource').map((e) => duong(e.name));
    const n = (x) => p.filter((y) => y === x).length;
    kiem('mở API lần đầu: đúng 1 /api/trang và 1 /api/bien', n('/api/trang') === 1 && n('/api/bien') === 1, p.filter((y) => y.startsWith('/api/')));
    const sm = Object.keys(K).filter(coTaiLieu);
    kiem('mở API chỉ nạp thêm API', sm.join(' ') === 'ct jk ap ssh', sm);
  });

  // ⌘, qua Bảng lệnh › Open Setup (cùng hàm moSetup với phím tắt)
  KB.phim = buoc(async () => {
    kiem('Setup chưa nạp trước ⌘,', !coTaiLieu('cd'), F('cd').getAttribute('data-src'));
    document.querySelector('#rail-tim').click(); await ngu(300);
    const o = document.querySelector('#bang-o'); o.value = 'Open Setup'; o.dispatchEvent(new Event('input', { bubbles: true })); if (o.oninput) o.oninput(); await ngu(200);
    const b = [...document.querySelectorAll('#bang-ds button')].find((x) => (x.querySelector('span') || x).textContent.trim() === 'Open Setup');
    if (!b) { kiem('Bảng lệnh có Open Setup', false, ''); return; } b.click();
    const ok = await cho(() => xong('cd') && F('cd').contentWindow.JIG && F('cd').contentWindow.JIG.setup && F('cd').contentWindow.JIG.setup.ready, 15);
    kiem('⌘, nạp Setup', !!ok, '');
    const a = await cho(() => { const d = F('cd').contentDocument, e = d.activeElement; return e && e !== d.body && e.closest('.st-pane, .st-nav') ? e : null; }, 5);
    kiem('⌘, lúc Setup chưa nạp vẫn vào phần tử đầu của Setup (moDau sau load)', !!a, F('cd').contentDocument.activeElement && F('cd').contentDocument.activeElement.outerHTML.slice(0, 120));
  });

  // Connections › Fix in Setup (cửa sổ mở lại nên Setup chưa nạp)
  KB.sua = buoc(async () => {
    kiem('Setup chưa nạp trước Fix in Setup', !coTaiLieu('cd'), F('cd').getAttribute('data-src'));
    const CARD = { 'c-gitlab': 'gitlab', 'c-jenkins': 'jenkins', 'c-argo': 'argo', 'c-aws': 'aws' };
    const kn = await (await fetch('/ket-noi')).json(), r = (kn.ds || []).find((x) => CARD[x.sua] && x.tt === 'loi');
    if (!r) { kiem('cầu thử có dịch vụ đỏ để Fix in Setup', false, kn.ds); return; }
    const nut = [...document.querySelectorAll('button[aria-haspopup=dialog]')].find((x) => /^Connections/.test(x.getAttribute('aria-label') || '') || x.closest('.kn, .topbar, .tb-phai'));
    if (!nut) { kiem('có nút Connections ở topbar', false, ''); return; } nut.click();
    const dong = await cho(() => [...document.querySelectorAll('#kn-ds .kn-dong')].find((x) => x.textContent.startsWith(r.ten) && x.querySelector('button')), 10);
    if (!dong) { kiem('Connections có dòng ' + r.ten + ' với Fix in Setup', false, ''); return; } dong.querySelector('button').click();
    const ok = await cho(() => xong('cd') && F('cd').contentWindow.JIG && F('cd').contentWindow.JIG.setup && F('cd').contentWindow.JIG.setup.ready, 15);
    kiem('Fix in Setup nạp Setup', !!ok, '');
    const c = await cho(() => { const d = F('cd').contentDocument, t = d.querySelector('.st-nav [aria-selected=true]'), x = d.querySelector('[data-conn="' + CARD[r.sua] + '"]'); return t && t.dataset.tab === 'connections' && x && x.classList.contains('st-pulse-ok') ? x : null; }, 5);
    kiem('Fix in Setup lúc Setup chưa nạp tới đúng mục ' + r.sua + ' (moO sau load)', !!c, '');
  });

  // AC-510: Bảng lệnh › Switch project to … hai lần khi đứng ở Secrets; đánh dấu window của từng khung để biết khung nào có tài liệu mới
  const lenh = async (t) => {
    document.querySelector('#rail-tim').click(); await ngu(300);
    const o = document.querySelector('#bang-o'); o.value = t; o.dispatchEvent(new Event('input', { bubbles: true })); if (o.oninput) o.oninput(); await ngu(200);
    const b = [...document.querySelectorAll('#bang-ds button')].find((x) => (x.querySelector('span') || x).textContent.trim() === t);
    if (b) b.click(); return !!b;
  };
  const daCua = (k) => { const w = F(k).contentWindow, q = new URLSearchParams(w.location.search).get('du_an'); return q || (typeof w.JIG_DU_AN === 'string' ? w.JIG_DU_AN : ''); };
  KB.doi = buoc(async () => {
    ma = 'AC-510';
    const tt = await (await fetch('/cai-dat/trang-thai', { cache: 'no-store' })).json(), ds = (tt.du_an_ds || []).filter((p) => p.ma !== tt.du_an.ma);
    if (ds.length < 2) { kiem('cầu thử có ít nhất 3 Project', false, tt.du_an_ds); return; }
    for (const [m, k] of [['git', 'gt'], ['api', 'ap'], ['cai-dat', 'cd'], ['secret', 'sm']]) { document.querySelector('aside a.muc[data-man=' + m + ']').click(); if (!(await cho(() => xong(k), 15))) { kiem('mở ' + m + ' trước khi đổi', false, ''); return; } }
    await ngu(2000); F('ssh').contentWindow.__jigMoc = 1; const tab = F('ssh').contentDocument.querySelectorAll('[role=tab]').length;
    for (const p of ds.slice(0, 2)) {
      Object.keys(K).filter(coTaiLieu).forEach((k) => { F(k).contentWindow.__jigMoc = 1; });
      if (!(await lenh('Switch project to ' + p.ten))) { kiem('Bảng lệnh có Switch project to ' + p.ten, false, ''); return; }
      const ok = await cho(() => xong('ct') && xong('jk') && xong('sm') && !F('jk').contentWindow.__jigMoc && daCua('jk') === p.ma, 20);
      kiem('đổi sang ' + p.ten + ': Waiting, Jenkins, Secrets nạp theo Project mới', !!ok, Object.keys(K).map((k) => k + '=' + (coTaiLieu(k) ? daCua(k) : 'blank')));
      await ngu(2000);
      const moi = Object.keys(K).filter((k) => coTaiLieu(k) && !F(k).contentWindow.__jigMoc);
      kiem('đổi sang ' + p.ten + ': ≤ 3 khung nạp lại', moi.length <= 3, moi);
      const an = ['gt', 'ap', 'cd'].filter(coTaiLieu); kiem('đổi sang ' + p.ten + ': Git, API, Setup ẩn không việc dở không còn tài liệu', !an.length, an);
      const cu = Object.keys(K).filter((k) => k !== 'ssh' && coTaiLieu(k) && daCua(k) && daCua(k) !== p.ma);
      kiem('đổi sang ' + p.ten + ': không khung nào còn tài liệu của Project cũ', !cu.length, cu.map((k) => k + '=' + daCua(k)));
    }
    kiem('SSH không nạp lại sau hai lần đổi', F('ssh').contentWindow.__jigMoc === 1, '');
    kiem('SSH không mất tab sau hai lần đổi', F('ssh').contentDocument.querySelectorAll('[role=tab]').length === tab, tab);
    document.querySelector('aside a.muc[data-man=api]').click();
    const a = await cho(() => xong('ap') && daCua('ap'), 15);
    kiem('mở API sau khi đổi: Project mới', a === ds[1].ma, a);
  });
})();
JS
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
kb "kich 1280 800"; kb "mo ${URL}#jenkins"; kb "cho KB.san()"
kb "chay KB.mo()"; kb "chup $C/khung-nap-mo.png"; kb "chay KB.api()"
kb "js history.replaceState(null, '', '#jenkins')"; kb "tai"; kb "cho KB.san()"; kb "chay KB.phim()"; kb "chup $C/khung-nap-phim.png"
kb "js history.replaceState(null, '', '#jenkins')"; kb "tai"; kb "cho KB.san()"; kb "chay KB.sua()"; kb "chup $C/khung-nap-sua.png"
kb "js history.replaceState(null, '', '#jenkins')"; kb "tai"; kb "cho KB.san()"; kb "chay KB.doi()"; kb "chup $C/khung-nap-doi.png"; kb "het"
"$W/wk" "$URL" "$D" "$W/kb.js" "$W/co" < "$K" > "$W/chinh.log" 2>&1 & WK=$!; wait "$WK"; m=$?; WK=""
grep -E '^(ok  |HONG) ' "$W/chinh.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG bộ lái dừng giữa chừng (mã $m)"; tail -15 "$W/chinh.log"; }
[ -z "${CHUP:-}" ] || cp "$W/chinh.log" "$C/" 2>/dev/null
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]

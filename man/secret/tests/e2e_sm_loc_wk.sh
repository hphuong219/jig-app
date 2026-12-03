#!/bin/bash
# e2e_sm_loc_wk.sh — AC-339, AC-340, AC-341 (FR-222), AC-351 (FR-227): bộ chọn env chung của màn Secrets, tab Secrets, Config matrix và Files, trên WebKit thật với cầu thử thật (tests/e2e_ws_cau.sh).
# Trang Secrets thật (#sm-khung iframe), dựng lại bằng JIG.screens.secret.render sau khi thay fetch của iframe bằng dữ liệu giả CHỈ cho /sm/profile và
# /sm/ds (cầu thử không có AWS; mọi đường khác vẫn tới cầu thật). Profile default gom SIT/PT/UAT (7 secret: SIT 3, PT 2, UAT 2).
#  Mặc định All: đủ 3 nhóm, data-n 7. Bấm PT: chỉ nhóm PT, chỉ hàng PT, data-n 2; bỏ «Group by env» vẫn chỉ PT; không đọc lại /sm/ds.
#  Đổi tab Files rồi quay lại: vẫn PT. Tải lại iframe (location.reload): vẫn PT (JIG.store jig-m-sm-env-classforme). All: đủ lại.
#  Env đã nhớ không còn trong Project (PROD): về All, không trống.
#  AC-340 Config matrix (/sm/ma-tran, /sm/doi-chieu cũng giả): đang PT thì chỉ cột PT; Errors only xét cột PT; Compare with code chỉ POST env pt;
#  đổi SIT ở Matrix thì tab Secrets theo, đổi UAT ở Secrets thì Matrix theo; All đủ cột.
#  AC-341 Files (/sm/tep2 cũng giả, 6 tệp SIT/PT/UAT): đang PT thì chỉ tệp PT; đổi SIT ở Files thì Secrets theo, đổi UAT ở Secrets thì Files theo; All đủ 6.
#  AC-351 Compare envs › Add missing fields (/sm/so-env, /sm/them-thieu cũng giả, không ghi tệp): bấm hàng 0, 1, bỏ tích, đổi chọn, gõ bằng chuột/bàn phím
#  thật không đóng hộp, không POST /sm/them-thieu; Add to file gửi đúng hàng còn tích; Cancel, Esc, bấm nền đóng không POST; PREPROD phải gõ PREPROD.
#  AC-350 (FR-227) với CẦU THẬT (/sm/so-env, /sm/gia-tri, /sm/them-thieu không giả; tệp SIT, PT thật trong thư mục thử): mở hộp thì ô HOST, PORT, DEBUG
#  hiện thẳng value của SIT (db.internal, 5, true), sửa HOST, Add to file → tệp PT có HOST "db.pt" (sửa), PORT 5 SỐ, DEBUG true BOOL (chép giữ kiểu); Activity 3 «reveal».
# TRÊN MAC: CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash man/secret/tests/e2e_sm_loc_wk.sh · CHẠY KHÔ phần cầu (Linux được): KHO=1 /bin/bash …
# Không đụng cầu 8301, ~/.config/fa-cau, Keychain. Cổng CONG (mặc định 8496).
set -u
D=$(cd "$(dirname "$0")/../../.." && pwd); CONG=${CONG:-8496}; KHO=${KHO:-}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-smloc.XXXXXX") || exit 3; case "$W" in */jig-smloc.*) ;; *) exit 3 ;; esac
WK=""
. "$D/tests/e2e_ws_cau.sh"
don() { ws_tat; [ -n "$WK" ] && kill "$WK" 2>/dev/null; rm -rf "$W"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban"; then echo "HONG cổng $CONG đang có người dùng"; exit 3; fi
URL="http://127.0.0.1:$CONG/"; RA="$W/ra.txt"; : > "$RA"
noi() { echo "$1" | tee -a "$RA"; }
ws_gia; ws_chep "$D" "$W/src" || { noi "HONG không chép được mã thử"; exit 4; }
ws_trang_thai "$W/t"
# AC-350: tệp SIT, PT thật cho Compare envs › Add missing fields (field số, bool phải giữ kiểu khi chép)
printf '[{"secret_key": "aeh-sit-notification", "secret_value": {"SMTP_HOST": "smtp.gia.local"}}, {"secret_key": "aeh-sit-svc-b", "secret_value": {"KEEP": "x", "HOST": "db.internal", "PORT": 5, "DEBUG": true}}]\n' > "$W/t/goc/resources/classforme/sit/aws_secrets_sit.json"
mkdir -p "$W/t/goc/resources/classforme/pt"; printf '[{"secret_key": "aeh-pt-svc-b", "secret_value": {"KEEP": "y"}}]\n' > "$W/t/goc/resources/classforme/pt/aws_secrets_pt.json"
ws_mo "$W/src" "$CONG" "$W/t" || exit 5
P=$(curl -s --max-time 10 -H "Origin: http://127.0.0.1:$CONG" "${URL}sm/profile")
echo "$P" | grep -q '"profile"' && noi "ok   AC-339 cầu thử trả GET /sm/profile (khung màn Secrets dựng được)" || { noi "HONG AC-339 cầu thử không trả /sm/profile: $(echo "$P" | head -c 300)"; exit 4; }
grep -q "const envKey = () => 'sm-env-'" "$W/src/man/secret/trang/sm.js" && noi "ok   AC-339 trang thử có bộ chọn env chung" || { noi "HONG AC-339 trang thử thiếu bộ chọn env"; exit 4; }
[ -z "$KHO" ] || { echo XANH; exit 0; }
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
cat > "$W/kb.js" <<'JS'
// Kịch bản phía trang của man/secret/tests/e2e_sm_loc_wk.sh (AC-339, AC-340, AC-341). Màn Secrets nằm trong iframe của shell (#sm-khung iframe), cùng origin.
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
  const KHOA = 'jig-m-sm-env-classforme';
  const mk = (env, svc) => ({ name: 'classforme/' + env.toLowerCase() + '/' + svc, env, svc, keys: ['A', 'B'], upd: 5, arn: 'arn:thu:' + env + svc, fetched: null, path: '/thu/aws_secrets_' + env.toLowerCase() + '.json' });
  const DS = { own: ['SIT', 'PT', 'UAT'].flatMap((e) => ['notification', 'payment'].map((v) => mk(e, v))).concat([mk('SIT', 'identity')]), hidden: 0, envs: ['SIT', 'PT', 'UAT'] };
  const PROF = { profile: [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PT', 'UAT'], status: 'ok', left: 300, shared: false }], ws: { ten: 'ClassForMe', tag: 'classforme', du_an: 'classforme' }, envs: ['SIT', 'PT', 'UAT'] };
  const MX = { hang: [
    { service: 'payment', o: { sit: { tt: 'loi', ds: [{ bien: 'A', nhom: 'bat_buoc_thieu' }] }, pt: { tt: 'ok', ds: [] }, uat: { tt: 'ok', ds: [] } } },
    { service: 'notification', o: { sit: { tt: 'ok', ds: [] }, pt: { tt: 'loi', ds: [{ bien: 'B', nhom: 'bat_buoc_thieu' }] }, uat: { tt: 'ok', ds: [] } } },
  ] };
  const mkT = (e, kind) => ({ env: e, ten: 'aws_secrets_' + e + (kind === 'backup' ? '.backup-2026-12-01-0930' : '') + '.json', kind, phut: 30, so_key: 5, xoa_duoc: kind === 'backup' });
  const TEP = { tep: ['sit', 'pt', 'uat'].flatMap((e) => [mkT(e, 'current'), mkT(e, 'backup')]) };
  const mkH = (field, bi_mat) => ({ secret: 'svc-a', field, a: 'string', b: 'missing', ket: ['chi_a'], bi_mat: !!bi_mat });
  const SO = (b) => ({ env_a: 'sit', env_b: b, tep_a: { dau: 'da' }, tep_b: { dau: 'db' }, hang: [mkH('HOST'), mkH('PORT'), mkH('TOKEN', true)] });
  // Chỉ /sm/profile, /sm/ds, /sm/ma-tran, /sm/doi-chieu, /sm/tep2, /sm/so-env, /sm/them-thieu, /sm/gia-tri (trừ bước AC-350: __that) là giả (cầu thử không có AWS, không có mã service); còn lại tới cầu thật
  const gia = () => {
    const w = Wn(); if (w.__gia) return; w.__gia = true; w.__goi = [];
    const goc = w.fetch.bind(w);
    w.fetch = (u, o) => {
      const s = String(u), p = s.split('?')[0]; w.__goi.push(((o && o.method) || 'GET') + ' ' + s);
      const m = (o && o.method) || 'GET';
      if (p === '/sm/them-thieu') w.__than = o && o.body;
      if (w.__that && (p === '/sm/so-env' || p === '/sm/them-thieu')) return goc(u, o); // AC-350: cầu thật
      if (p === '/sm/gia-tri' && !w.__that) return Promise.resolve(new w.Response(JSON.stringify({ gt: 'v-' + new URLSearchParams(s.split('?')[1]).get('field') }), { status: 200, headers: { 'Content-Type': 'application/json' } })); // AC-350: bước AC-351 (svc-a giả) đọc value giả
      const d = p === '/sm/so-env' ? SO(w.__soB || 'pt') : p === '/sm/them-thieu' ? { ket_qua: 'Added (thử)' } : p === '/sm/profile' ? PROF : p === '/sm/ds' ? DS : p === '/sm/ma-tran' ? MX : p === '/sm/doi-chieu' ? (m === 'POST' ? { ok: true } : { dang: false }) : p === '/sm/tep2' ? TEP : null;
      return d ? Promise.resolve(new w.Response(JSON.stringify(d), { status: 200, headers: { 'Content-Type': 'application/json' } })) : goc(u, o);
    };
  };
  const dung = async () => { gia(); await Wn().JIG.screens.secret.render(q('.sm')); return cho(() => q('[data-envf]') && qa('.sm-row[data-n]').length, 10); };
  const hang = () => [...new Set(qa('.sm-row[data-n]').map((r) => r.dataset.n.split('/')[1]))];
  const nhom = () => qa('.sm-ghead b').map(chu);
  const so = () => chu(q('b[data-n]'));
  const chon = () => chu(q('[data-envf] [aria-selected=true]'));
  const KB = (window.KB = {});
  KB.san = async () => !!F() && !!D() && D().readyState === 'complete' && !!Wn().JIG && !!Wn().JIG.screens && !!Wn().JIG.screens.secret && !!q('.sm');

  KB.loc = buoc('AC-339', async () => {
    Wn().localStorage.removeItem(KHOA);
    kiem('AC-339', 'tab Secrets dựng với danh sách và bộ chọn env', !!(await dung()), D().body.innerHTML.slice(0, 300));
    const f = q('[data-envf]'), sw = q('.sm-sw');
    kiem('AC-339', 'bộ chọn ngay sau «Group by env» trên thanh công cụ', !!f && !!sw && sw.nextElementSibling === f && !!f.closest('.toolbar'), f && f.parentNode && f.parentNode.className);
    kiem('AC-339', 'nút: All + env của Project', JSON.stringify(qa('[data-envf] button').map(chu)) === '["All","SIT","PT","UAT"]', qa('[data-envf] button').map(chu));
    kiem('AC-339', 'mặc định All: đủ 3 nhóm, data-n 7', chon() === 'All' && JSON.stringify(nhom()) === '["SIT","PT","UAT"]' && so() === '7', [chon(), nhom(), so()]);
    const n0 = Wn().__goi.filter((x) => x.includes('/sm/ds')).length;
    q('[data-envf] [data-fenv="PT"]').click(); await ngu(400);
    kiem('AC-339', 'chọn PT → chỉ nhóm PT', JSON.stringify(nhom()) === '["PT"]', nhom());
    kiem('AC-339', 'chọn PT → chỉ hàng PT', JSON.stringify(hang()) === '["pt"]', hang());
    kiem('AC-339', 'chọn PT → data-n 2 (không tính SIT, UAT)', so() === '2', so());
    kiem('AC-339', 'chọn env không đọc lại /sm/ds', Wn().__goi.filter((x) => x.includes('/sm/ds')).length === n0, Wn().__goi);
    kiem('AC-339', 'nhớ theo Project trong JIG.store', Wn().localStorage.getItem(KHOA) === '"PT"', Wn().localStorage.getItem(KHOA));
    q('[data-group]').click(); await ngu(300);
    kiem('AC-339', 'bỏ «Group by env» → vẫn chỉ hàng PT', JSON.stringify(hang()) === '["pt"]' && nhom().length === 0 && so() === '2', [hang(), so()]);
    q('[data-group]').click(); await ngu(300);
    q('.tabs [data-id=files]').click(); await ngu(800); q('.tabs [data-id=list]').click();
    await cho(() => q('[data-envf]') && qa('.sm-row[data-n]').length, 10);
    kiem('AC-339', 'đổi tab Files rồi quay lại → vẫn PT', chon() === 'PT' && JSON.stringify(nhom()) === '["PT"]' && so() === '2', [chon(), nhom(), so()]);
  });

  KB.tai = buoc('AC-339', async () => {
    Wn().__cu = 1; Wn().location.reload(); // contentWindow là cùng WindowProxy sau tải lại: nhận ra trang mới bằng dấu __cu đã mất
    await cho(() => !Wn().__cu && Wn().JIG && Wn().JIG.screens && Wn().JIG.screens.secret && D().readyState === 'complete' && q('.sm') && q('.page-head'), 20);
    kiem('AC-339', 'iframe tải lại xong (trang mới, không còn dấu của trang cũ)', !Wn().__cu && !Wn().__gia, '');
    kiem('AC-339', 'sau tải lại dựng được danh sách', !!(await dung()), D().body.innerHTML.slice(0, 300));
    kiem('AC-339', 'tải lại → vẫn PT', chon() === 'PT' && JSON.stringify(nhom()) === '["PT"]' && so() === '2', [chon(), nhom(), so()]);
    q('[data-envf] [data-fenv=""]').click(); await ngu(400);
    kiem('AC-339', 'All → đủ lại 3 nhóm, data-n 7', chon() === 'All' && JSON.stringify(nhom()) === '["SIT","PT","UAT"]' && so() === '7', [chon(), nhom(), so()]);
    Wn().localStorage.setItem(KHOA, '"PROD"');
    await dung();
    kiem('AC-339', 'env đã nhớ không còn trong Project → All, không trống', chon() === 'All' && so() === '7' && qa('.sm-row[data-n]').length === 7, [chon(), so()]);
    q('[data-envf] [data-fenv="PT"]').click(); await ngu(400);
  });

  const cot = () => qa('.sm-mx-head > span').slice(1).map(chu);
  const o = () => [...new Set(qa('.sm-mx-c').map((c) => c.dataset.e))];
  const svc = () => qa('.sm-mx-svc').map(chu);
  const tab = async (id) => { q('.tabs [data-id=' + id + ']').click(); return cho(() => q('[data-envf]') && (id === 'matrix' ? qa('.sm-mx-svc').length : id === 'files' ? qa('.sm-frow[data-i]').length : qa('.sm-row[data-n]').length), 10); };
  KB.mx = buoc('AC-340', async () => {
    kiem('AC-340', 'tab Secrets dựng lại, đang PT', !!(await dung()) && chon() === 'PT', chon());
    kiem('AC-340', 'mở Config matrix có bộ chọn env trên thanh công cụ', !!(await tab('matrix')) && !!q('.toolbar [data-envf]'), D().body.innerHTML.slice(0, 300));
    kiem('AC-340', 'Matrix theo lựa chọn của Secrets: PT', chon() === 'PT', chon());
    kiem('AC-340', 'chỉ còn cột PT (không cột SIT)', JSON.stringify(cot()) === '["PT"]' && JSON.stringify(o()) === '["PT"]', [cot(), o()]);
    q('[data-err]').click(); await ngu(300);
    kiem('AC-340', 'Errors only xét cột PT: chỉ notification', JSON.stringify(svc()) === '["notification"]', svc());
    q('[data-err]').click(); await ngu(300);
    Wn().__goi.length = 0; q('[data-run]').click(); await ngu(300);
    await cho(() => !q('[data-run]').disabled, 30);
    const post = Wn().__goi.filter((x) => x.startsWith('POST /sm/doi-chieu'));
    kiem('AC-340', 'Compare with code chỉ POST /sm/doi-chieu một lần', post.length === 1, Wn().__goi);
    kiem('AC-340', 'không gọi doi-chieu env sit, uat', !Wn().__goi.some((x) => /doi-chieu\?env=(sit|uat)/.test(x)) && Wn().__goi.some((x) => x.includes('/sm/doi-chieu?env=pt')), Wn().__goi);
    q('[data-envf] [data-fenv="SIT"]').click(); await ngu(400);
    kiem('AC-340', 'chọn SIT ở Matrix → chỉ cột SIT', JSON.stringify(cot()) === '["SIT"]', cot());
    await tab('list');
    kiem('AC-340', 'tab Secrets theo Matrix: SIT', chon() === 'SIT' && JSON.stringify(nhom()) === '["SIT"]', [chon(), nhom()]);
    q('[data-envf] [data-fenv="UAT"]').click(); await ngu(400);
    await tab('matrix');
    kiem('AC-340', 'Matrix theo tab Secrets: UAT', chon() === 'UAT' && JSON.stringify(cot()) === '["UAT"]', [chon(), cot()]);
    q('[data-envf] [data-fenv=""]').click(); await ngu(400);
    kiem('AC-340', 'All → đủ cột SIT, PT, UAT', JSON.stringify(cot()) === '["SIT","PT","UAT"]', cot());
    q('[data-envf] [data-fenv="PT"]').click(); await ngu(400);
  });

  const tep = () => qa('.sm-frow[data-i] .sm-envchip').map(chu);
  KB.tep = buoc('AC-341', async () => {
    kiem('AC-341', 'về tab Secrets (KB.mx để Matrix), đang PT', !!(await tab('list')) && chon() === 'PT', chon());
    kiem('AC-341', 'mở Files có bộ chọn env trên thanh công cụ', !!(await tab('files')) && !!q('.toolbar [data-envf]'), D().body.innerHTML.slice(0, 300));
    kiem('AC-341', 'Files theo lựa chọn của Secrets: PT', chon() === 'PT', chon());
    kiem('AC-341', 'chỉ còn tệp PT (không tệp SIT, UAT)', JSON.stringify(tep()) === '["PT","PT"]', tep());
    const n0 = Wn().__goi.filter((x) => x.startsWith('GET /sm/tep2')).length;
    q('[data-envf] [data-fenv="SIT"]').click(); await ngu(400);
    kiem('AC-341', 'chọn SIT ở Files → chỉ tệp SIT, không đọc lại /sm/tep2', JSON.stringify(tep()) === '["SIT","SIT"]' && Wn().__goi.filter((x) => x.startsWith('GET /sm/tep2')).length === n0, [tep(), n0]);
    await tab('list');
    kiem('AC-341', 'tab Secrets theo Files: SIT', chon() === 'SIT' && JSON.stringify(nhom()) === '["SIT"]', [chon(), nhom()]);
    q('[data-envf] [data-fenv="UAT"]').click(); await ngu(400);
    await tab('files');
    kiem('AC-341', 'Files theo tab Secrets: UAT', chon() === 'UAT' && JSON.stringify(tep()) === '["UAT","UAT"]', [chon(), tep()]);
    q('[data-envf] [data-fenv=""]').click(); await ngu(400);
    kiem('AC-341', 'All → đủ 6 tệp SIT, PT, UAT', JSON.stringify(tep()) === '["SIT","SIT","PT","PT","UAT","UAT"]', tep());
  });

  // AC-351: hộp Add missing fields — sự kiện thật của WebKit (click, change, input, keydown), JIG.modal thật
  const hop = () => q('.backdrop:not(.out) .modal');
  const them = () => Wn().__goi.filter((x) => x.startsWith('POST /sm/them-thieu')).length;
  const go = (el, t) => el.dispatchEvent(new (Wn().Event)(t, { bubbles: true }));
  const moHop = async (b) => {
    Wn().__soB = b;
    if (!q('[data-go]')) { q('.tabs [data-id=env]').click(); await cho(() => q('[data-go]'), 10); }
    q('[data-go]').click();
    const a = await cho(() => q('[data-add]'), 10); if (!a) return null;
    a.click(); return cho(() => hop() && qa('.sm-arow').length === 3 && hop(), 5);
  };
  KB.them = buoc('AC-351', async () => {
    gia(); Wn().__goi.length = 0;
    let m = await moHop('pt');
    kiem('AC-351', 'Compare envs SIT→PT mở hộp «Add missing fields to PT» 3 hàng', !!m && /to PT/.test(chu(m.querySelector('h2'))), m ? chu(m) : D().body.innerHTML.slice(0, 300));
    if (!m) return;
    const r = qa('.sm-arow');
    kiem('AC-351', 'hàng không mang data-i', r.every((x) => !x.hasAttribute('data-i') && x.hasAttribute('data-r')), r.map((x) => x.outerHTML.slice(0, 60)));
    for (const i of [0, 1]) { r[i].click(); await ngu(150); r[i].querySelector('code').click(); await ngu(150); }
    kiem('AC-351', 'bấm hàng 0, 1 (nền hàng, tên field) → hộp còn mở, 0 POST', !!hop() && them() === 0, [!!hop(), them()]);
    r[1].querySelector('.check').click(); await ngu(250);
    kiem('AC-351', 'bỏ tích hàng 1 (PORT) → hộp còn mở, 0 POST', !!hop() && them() === 0 && !r[1].querySelector('.check').checked, [!!hop(), them()]);
    r[0].querySelector('.check').click(); await ngu(150); r[0].querySelector('.check').click(); await ngu(150);
    const s0 = r[0].querySelector('[data-m]'); s0.focus(); s0.value = 'moi'; go(s0, 'change'); await ngu(150);
    const v0 = r[0].querySelector('[data-v]'); v0.click(); v0.focus(); v0.value = 'db.pt'; go(v0, 'input'); await ngu(150);
    const v2 = r[2].querySelector('[data-v]'); v2.click(); v2.focus(); v2.value = 's3cret'; go(v2, 'input'); await ngu(150);
    kiem('AC-351', 'bỏ/đánh lại tích hàng 0, đổi chọn New value, gõ value → hộp còn mở, 0 POST', !!hop() && them() === 0 && !v0.hidden, [!!hop(), them(), v0.hidden]);
    const ok = [...m.querySelectorAll('.modal-foot .btn')].pop();
    kiem('AC-351', 'Add to file bật', !ok.disabled, ok.disabled);
    ok.click(); await cho(() => !hop() && them() === 1, 5);
    const g = (() => { try { return JSON.parse(Wn().__than).them; } catch { return null; } })();
    kiem('AC-351', 'Add to file đóng hộp, đúng 1 POST /sm/them-thieu', !hop() && them() === 1, [!!hop(), them()]);
    kiem('AC-351', 'chỉ gửi hàng còn tích (HOST mới, TOKEN mới; không PORT)', JSON.stringify(g) === JSON.stringify([{ secret: 'svc-a', field: 'HOST', cach: 'moi', gt: 'db.pt' }, { secret: 'svc-a', field: 'TOKEN', cach: 'moi', gt: 's3cret' }]), g);
    await ngu(400); Wn().__goi.length = 0;
    m = await moHop('pt'); m && m.querySelector('.modal-foot .btn').click(); await ngu(300);
    kiem('AC-351', 'Cancel đóng hộp, 0 POST', !!m && !hop() && them() === 0, [!!m, !!hop(), them()]);
    m = await moHop('pt'); Wn().dispatchEvent(new (Wn().KeyboardEvent)('keydown', { key: 'Escape' })); await ngu(300);
    kiem('AC-351', 'Esc đóng hộp, 0 POST', !!m && !hop() && them() === 0, [!!m, !!hop(), them()]);
    m = await moHop('pt'); m && m.parentNode.click(); await ngu(300);
    kiem('AC-351', 'bấm nền đóng hộp, 0 POST', !!m && !hop() && them() === 0, [!!m, !!hop(), them()]);
    m = await moHop('preprod');
    const gate = m && m.querySelector('[data-gate]'), ok2 = m && [...m.querySelectorAll('.modal-foot .btn')].pop();
    if (m) { const r2 = qa('.sm-arow'); r2[2].querySelector('.check').click(); await ngu(100); r2[0].click(); r2[1].click(); await ngu(150); ok2.click(); await ngu(200); }
    kiem('AC-351', 'PREPROD: có ô gõ, nút tắt, bấm hàng hay nút tắt không đóng, 0 POST', !!gate && ok2.disabled && !!hop() && them() === 0, [!!gate, ok2 && ok2.disabled, !!hop(), them()]);
    if (gate) { gate.focus(); gate.value = 'PREPROD'; go(gate, 'input'); await ngu(150); }
    kiem('AC-351', 'gõ PREPROD → Add to file bật', !!ok2 && !ok2.disabled, ok2 && ok2.disabled);
    ok2 && ok2.click(); await cho(() => !hop() && them() === 1, 5);
    kiem('AC-351', 'Add to file PREPROD: 1 POST, xac_nhan PREPROD', them() === 1 && /"xac_nhan":"PREPROD"/.test(Wn().__than || ''), [them(), Wn().__than]);
  });

  // AC-350: Copy from SIT hiện thẳng value (đọc /sm/gia-tri của cầu thật khi mở hộp); không sửa → chep giữ kiểu, sửa → moi. Kiểm tệp PT ở phía shell.
  KB.chep = buoc('AC-350', async () => {
    gia(); const w = Wn(); w.__that = true; w.__goi.length = 0;
    if (!q('[data-go]')) { q('.tabs [data-id=env]').click(); await cho(() => q('[data-go]'), 10); }
    q('[data-a]').value = 'SIT'; q('[data-b]').value = 'PT'; q('[data-go]').click();
    const a = await cho(() => qa('[data-add]').find((x) => /to PT/.test(chu(x))), 10);
    kiem('AC-350', 'Compare envs SIT→PT (cầu thật) có nút Add 3 missing fields to PT', !!a && /Add 3 missing/.test(chu(a)), a ? chu(a) : D().body.innerHTML.slice(0, 300));
    if (!a) return;
    a.click();
    const m = await cho(() => hop() && qa('.sm-arow').length === 3 && qa('.sm-arow [data-v]').every((v) => v.value) && hop(), 10);
    const val = () => Object.fromEntries(qa('.sm-arow').map((r) => [chu(r.querySelectorAll('code')[1]), r.querySelector('[data-v]')]));
    const V = m ? val() : {};
    kiem('AC-350', 'mở hộp: ô HOST, PORT, DEBUG mang value của SIT (db.internal, 5, true)', !!m && V.HOST && V.HOST.value === 'db.internal' && V.PORT.value === '5' && V.DEBUG.value === 'true', m ? Object.entries(V).map(([k, v]) => k + '=' + v.value) : 'hộp chưa điền');
    if (!m) return;
    const hien = Object.values(V).every((v) => !v.hidden && !v.readOnly && v.getClientRects().length > 0 && w.getComputedStyle(v).visibility !== 'hidden' && (v.getAttribute('type') || 'text') === 'text');
    kiem('AC-350', 'ô value hiện thẳng, sửa được (không ẩn, không che)', hien, Object.values(V).map((v) => [v.hidden, v.readOnly, v.getClientRects().length]));
    kiem('AC-350', 'đọc 3 lượt GET /sm/gia-tri env=sit khi mở hộp', w.__goi.filter((x) => x.startsWith('GET /sm/gia-tri?env=sit')).length === 3, w.__goi);
    kiem('AC-350', 'hộp không còn câu «never shows it»', !/never shows it/.test(chu(m)), chu(m).slice(0, 300));
    V.HOST.focus(); V.HOST.value = 'db.pt'; go(V.HOST, 'input'); await ngu(150);
    const ok = [...m.querySelectorAll('.modal-foot .btn')].pop();
    kiem('AC-350', 'Add to file bật', !ok.disabled, ok.disabled);
    ok.click(); await cho(() => !hop() && w.__goi.some((x) => x.startsWith('POST /sm/them-thieu')), 5); await ngu(500);
    const g = (() => { try { return JSON.parse(w.__than).them; } catch { return []; } })();
    const by = Object.fromEntries(g.map((x) => [x.field, x.cach + ':' + x.gt]));
    kiem('AC-350', 'gửi HOST moi db.pt; PORT, DEBUG chep (không chuỗi)', by.HOST === 'moi:db.pt' && by.PORT === 'chep:' && by.DEBUG === 'chep:', g);
    w.__that = false;
  });
})();
JS
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
kb "kich 1280 800"; kb "theme dark"; kb "mo ${URL}#secret"; kb "cho KB.san()"
kb "chay KB.loc()"; kb "chay KB.tai()"; kb "chup $C/sm-loc.png"; kb "chay KB.mx()"; kb "chup $C/sm-loc-mx.png"; kb "chay KB.tep()"; kb "chup $C/sm-loc-tep.png"; kb "chay KB.them()"; kb "chup $C/sm-them.png"; kb "chay KB.chep()"; kb "chup $C/sm-chep.png"; kb "het"
"$W/wk" "$URL" "$D" "$W/kb.js" "$W/co" < "$K" > "$W/chinh.log" 2>&1 & WK=$!; wait "$WK"; m=$?; WK=""
grep -E '^(ok  |HONG) ' "$W/chinh.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG bộ lái dừng giữa chừng (mã $m)"; tail -15 "$W/chinh.log"; }
# AC-350: tệp PT thật sau Add to file — sửa thì chuỗi đã gõ, không sửa thì chép giữ kiểu (số 5, bool true); Activity có 3 «reveal» env sit
"$PY" -I - "$W/t/goc/resources/classforme/pt/aws_secrets_pt.json" "$W/t/tt.jsonl" <<'P' | while IFS= read -r l; do noi "$l"; done
import json, sys
try:
    v = next(e["secret_value"] for e in json.load(open(sys.argv[1])) if e["secret_key"] == "aeh-pt-svc-b")
except Exception as e:
    v = {"loi": repr(e)}
k = lambda c, t, x: print(("ok   " if c else "HONG ") + "AC-350 " + t + ("" if c else "  (" + repr(x)[:300] + ")"))
k(v.get("HOST") == "db.pt", "tệp PT: HOST = chuỗi đã sửa db.pt", v)
k(type(v.get("PORT")) is int and v.get("PORT") == 5, "tệp PT: PORT = số 5 (chép giữ kiểu, không thành \"5\")", v)
k(v.get("DEBUG") is True and v.get("KEEP") == "y", "tệp PT: DEBUG = true bool, KEEP giữ nguyên", v)
try:
    n = sum(1 for l in open(sys.argv[2]) if '"reveal"' in l and "sit" in l)
except OSError as e:
    n = repr(e)
k(n == 3, "Activity ghi 3 «reveal» env sit", n)
P
[ -z "${CHUP:-}" ] || cp "$W/chinh.log" "$C/" 2>/dev/null
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" -gt 0 ] || [ "$O" -ge 62 ] || { echo "HONG thiếu phép kiểm ($O)"; H=1; }; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]

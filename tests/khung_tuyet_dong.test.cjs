// AC-670 (PRD tuyết đọng Frost 2026-12-15, FR-309, C-T1..C-T3): khoá jig-giao-dien.snow_dong (bool, mặc định false) ở phần chung —
// gdSua (ui/chung.js) chỉ nhận đúng true, gdLuu đổi khoá khác giữ nó; ui/theme-dau.js đặt html.jig-tuyet-dong, đưa khoá vào chuỗi moi (đổi thì phát jig-theme),
// detail mười khoá có snow_dong ngay sau snow; nhánh dự phòng của JIG.setTheme (ui/jig.js) cùng khoá. Mã thật trên vm và DOM giả, không trình duyệt, không cầu.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom } = require('./dom_gia.cjs');

const G = path.join(__dirname, '..');
const doc_ = (f) => fs.readFileSync(path.join(G, f), 'utf8');
const thuong = (x) => JSON.parse(JSON.stringify(x));
const THEMES = ['midnight', 'frost', 'storm'];
const KHOA = ['theme', 'goc', 'snow', 'snow_dong', 'rain', 'lightning', 'set_min', 'set_max', 'motion', 'doi'];

// Khối GD của chung.js (cùng mốc với tests/giao_dien.test.cjs, tests/khung_storm.test.cjs)
function nenGd(kho = {}) {
  const C = doc_('ui/chung.js'), a = C.indexOf('const GD_KHOA='), b = C.indexOf('// FR-55, PRD §6', a);
  assert.ok(a >= 0 && b > a, 'mốc khối GD trong ui/chung.js');
  const nghe = [], ctx = { JSON, Object, Array, Number, Math, Event: class { constructor(t) { this.type = t; } }, JIG_THEME: { ds: THEMES },
    localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = v; } }, addEventListener: (t, f) => nghe.push([t, f]), dispatchEvent: (e) => nghe.filter(([t]) => t === e.type).forEach(([, f]) => f(e)) };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(C.slice(a, b), ctx);
  return { kho, x: (s) => thuong(vm.runInContext(s, ctx)) };
}

// ui/theme-dau.js trên html giả (khuôn chayDau của tests/khung_storm.test.cjs)
function chayDau(g) {
  const src = doc_('ui/theme-dau.js').replaceAll('__THEMES__', JSON.stringify(THEMES));
  const k = { 'jig-giao-dien': JSON.stringify(g) }, ev = {}, phat = [], hen = [], lop = new Set(), attr = { 'data-theme': 'midnight' };
  const html = { getAttribute: (a) => attr[a] ?? null, setAttribute: (a, v) => { attr[a] = String(v); }, removeAttribute: (a) => { delete attr[a]; },
    classList: { add: (c) => lop.add(c), remove: (c) => lop.delete(c), toggle: (c, b) => (b ? lop.add(c) : lop.delete(c)), contains: (c) => lop.has(c) } };
  const W = { localStorage: { getItem: (x) => k[x] ?? null }, matchMedia: () => ({ matches: false }), addEventListener: (t, f) => { (ev[t] ||= []).push(f); },
    dispatchEvent: (e) => { phat.push(e.detail); }, setTimeout: (f, ms) => { hen.push([f, ms]); return hen.length; }, clearTimeout: () => {} };
  vm.runInNewContext(src, { window: W, document: { documentElement: html, hidden: false, head: { appendChild() {} }, createElement: () => ({}) },
    setTimeout: W.setTimeout, clearTimeout: W.clearTimeout, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o.detail; } }, JSON, Array });
  const doi = (moi) => { k['jig-giao-dien'] = JSON.stringify(moi); ev.storage.forEach((f) => f({ key: 'jig-giao-dien' })); };
  return { attr, lop, phat, doi, W };
}

test('AC-670 gdSua: snow_dong chỉ đúng true mới bật, mặc định false; gdLuu đổi khoá khác giữ snow_dong:true', () => {
  const s = nenGd();
  assert.strictEqual(s.x('gdSua({}).snow_dong'), false, 'falsifier: gdSua({}) khác false (Q-T4 mặc định TẮT)');
  assert.strictEqual(s.x('gdSua(null).snow_dong'), false, 'khoá hỏng: false');
  for (const v of ["'true'", '1', "'1'", '{}', '[]', 'null']) assert.strictEqual(s.x(`gdSua({snow_dong:${v}}).snow_dong`), false, `falsifier: gdSua({snow_dong:${v}}) khác false`);
  assert.strictEqual(s.x('gdSua({snow_dong:true}).snow_dong'), true, 'true: bật');
  assert.strictEqual(s.x('gdSua({snow_dong:false}).snow_dong'), false);
  const k = s.x('gdSua({})'); assert.ok(Object.keys(k).indexOf('snow_dong') === Object.keys(k).indexOf('snow') + 1, 'snow_dong ngay sau snow');
  s.kho['jig-giao-dien'] = JSON.stringify({ ten_theme: 'frost', snow_dong: true });
  s.x('gdLuu({co:110})');
  const l = JSON.parse(s.kho['jig-giao-dien']);
  assert.deepStrictEqual([l.ten_theme, l.snow_dong, l.co], ['frost', true, 110], 'falsifier: gdLuu({co:110}) làm mất snow_dong:true');
  assert.strictEqual(s.x('gdDoc().snow_dong'), true, 'gdDoc đọc lại');
  s.x('gdLuu({snow_dong:false})'); assert.strictEqual(JSON.parse(s.kho['jig-giao-dien']).snow_dong, false, 'tắt lại');
});

test('AC-670 theme-dau: html.jig-tuyet-dong khớp khoá (lúc nạp và lúc đổi); đổi riêng snow_dong phát jig-theme, không đổi gì không phát lại; detail mười khoá', () => {
  let x = chayDau({ ten_theme: 'frost' });
  assert.ok(!x.lop.has('jig-tuyet-dong'), 'falsifier: mặc định có html.jig-tuyet-dong');
  x = chayDau({ ten_theme: 'frost', snow_dong: 'true' }); assert.ok(!x.lop.has('jig-tuyet-dong'), "falsifier: snow_dong 'true' bật lớp");
  x = chayDau({ ten_theme: 'frost', snow_dong: 1 }); assert.ok(!x.lop.has('jig-tuyet-dong'), 'falsifier: snow_dong 1 bật lớp');
  x = chayDau({ ten_theme: 'frost', snow_dong: true });
  assert.ok(x.lop.has('jig-tuyet-dong'), 'falsifier: snow_dong true lúc nạp không có lớp'); assert.deepStrictEqual(x.phat, [], 'lúc nạp không phát');
  x.doi({ ten_theme: 'frost', snow_dong: false });
  assert.ok(!x.lop.has('jig-tuyet-dong'), 'falsifier: tắt khoá còn lớp'); assert.equal(x.phat.length, 1, 'falsifier: đổi riêng snow_dong không phát jig-theme');
  assert.strictEqual(x.phat.at(-1).snow_dong, false);
  x.doi({ ten_theme: 'frost', snow_dong: false }); assert.equal(x.phat.length, 1, 'falsifier: không đổi gì mà phát lại');
  x.doi({ ten_theme: 'frost', snow_dong: true });
  assert.ok(x.lop.has('jig-tuyet-dong'), 'falsifier: bật khoá không có lớp'); assert.equal(x.phat.length, 2, 'bật: phát'); assert.strictEqual(x.phat.at(-1).snow_dong, true);
  x.doi({ ten_theme: 'frost', snow_dong: true }); assert.equal(x.phat.length, 2, 'không đổi gì: không phát lại');
  const d = x.phat.at(-1);
  assert.deepStrictEqual(Object.keys(d), KHOA, 'falsifier: Object.keys(detail) thiếu snow_dong hoặc sai chỗ');
  assert.deepStrictEqual(thuong(d), { theme: 'frost', goc: 'frost', snow: true, snow_dong: true, rain: true, lightning: false, set_min: 25, set_max: 60, motion: 'full', doi: false },
    'falsifier: JSON detail thiếu snow_dong');
  // Lớp độc lập với snow: tắt tuyết vẫn giữ lớp đọng theo khoá (shell quyết vẽ, AC-668)
  x.doi({ ten_theme: 'frost', snow: false, snow_dong: true });
  assert.ok(x.lop.has('jig-tuyet-tat') && x.lop.has('jig-tuyet-dong'), 'lớp theo đúng khoá của nó');
  x.doi({ ten_theme: 'midnight', snow_dong: true }); assert.ok(x.lop.has('jig-tuyet-dong'), 'Midnight: lớp vẫn theo khoá');
});

test('AC-670 setTheme nhánh dự phòng (khung không có JIG_THEME.ap): detail có snow_dong ngay sau snow, theo khoá đã lưu', async () => {
  const nghe = {}, doc = taoDom({ tuTao: false }), kho = {};
  doc.readyState = 'complete'; doc.hidden = false;
  globalThis.window = { document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener() {},
    dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1180, innerHeight: 760, location: { hash: '#jenkins', reload() {} },
    history: { replaceState() {} }, navigator: {}, console: { error() {} } };
  window.top = window;
  const M = await import(path.join(G, 'ui/jig.js'));
  const ds = [];
  (nghe['jig-theme'] ||= []).push((e) => ds.push(e.detail));
  window.JIG_THEME = { ds: THEMES };  // không có ap: nhánh dự phòng
  kho['jig-giao-dien'] = JSON.stringify({ co: 110, snow_dong: true });
  assert.equal(M.JIG.setTheme('frost'), true);
  assert.strictEqual(JSON.parse(kho['jig-giao-dien']).snow_dong, true, 'setTheme giữ khoá');
  let d = ds.at(-1);
  assert.deepStrictEqual(Object.keys(d), KHOA, 'falsifier: nhánh dự phòng jig.js thiếu snow_dong');
  assert.deepStrictEqual(thuong(d), { theme: 'frost', goc: 'frost', snow: true, snow_dong: true, rain: true, lightning: false, set_min: 25, set_max: 60, motion: 'full', doi: true });
  kho['jig-giao-dien'] = JSON.stringify({ snow_dong: 'true' });
  assert.equal(M.JIG.setTheme('midnight'), true);
  d = ds.at(-1); assert.strictEqual(d.snow_dong, false, "falsifier: nhánh dự phòng nhận 'true'");
});

// ── AC-668 (FR-307, D-T1…D-T6, D-T10): tuyết đọng div.fr-dong ở đáy #view. Khối veTuyet thật của shell.html trên DOM giả; CSS đọc từ khối <style> của shell.
// Đo hình thật (cao 24 ±1 px sau 15 phút, finished, elementFromPoint) ở QA Chromium: docs/prds/prd-jig-frost-tuyet-dong-2026-12-15/qa/.
function khoiTuyet() {
  const sh = doc_('shell.html'), a = sh.indexOf('// D-F2, D-F3 (theme Frost)'), b = sh.indexOf('// AC-656 (theme Storm', a);
  assert.ok(a >= 0 && b > a, 'mốc khối tuyết trong shell.html');
  return sh.slice(a, b);
}
function chayTuyet({ theme = 'frost', troi = null, lop = ['jig-tuyet-dong'], giam = false, man = 'jenkins', coNut = false } = {}) {
  const doc = taoDom({ tuTao: false }), h = doc.documentElement, view = doc.createElement('div'), nghe = {}, mm = [], quan = [];
  view.id = 'view'; doc.body.append(view); doc.body.dataset.man = man;
  // AC-669: nút #rail-tuyet trong rail (như markup shell: ẩn sẵn) và MutationObserver giả trên body[data-man]
  let nut = null;
  if (coNut) { const rail = doc.createElement('nav'); rail.id = 'rail'; nut = doc.createElement('button'); nut.id = 'rail-tuyet'; nut.hidden = true; rail.append(nut); doc.body.append(rail); }
  const dat = (o) => {
    h.dataset.theme = o.theme; if (o.troi) h.dataset.troi = o.troi; else delete h.dataset.troi;
    for (const c of ['jig-calm', 'jig-tuyet-tat', 'jig-tuyet-dong']) h.classList.toggle(c, o.lop.includes(c));
  };
  const tt = { giam };
  dat({ theme, troi, lop });
  const ctx = { document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); },
    matchMedia: () => ({ get matches() { return tt.giam; }, addEventListener: (t, f) => { if (t === 'change') mm.push(f); } }),
    MutationObserver: class { constructor(f) { this.f = f; } observe(n, o) { quan.push([n, o, this.f]); } } };
  vm.runInNewContext(khoiTuyet(), ctx);
  const ds = (c) => doc.querySelectorAll(c), dong = () => ds('.fr-dong')[0] || null, tuyet = () => ds('.fr-tuyet')[0] || null;
  const doi = (o) => { dat({ theme: 'frost', troi: null, lop: ['jig-tuyet-dong'], ...o }); (nghe['jig-theme'] || []).forEach((f) => f({ detail: {} })); };
  const giamDoi = (b) => { tt.giam = b; mm.forEach((f) => f({ matches: b })); };
  const doiMan = (m) => { doc.body.dataset.man = m; quan.filter(([n, o]) => n === doc.body && (o.attributeFilter || []).includes('data-man')).forEach(([, , f]) => f([])); };
  return { doc, view, ds, dong, tuyet, doi, giamDoi, nut, doiMan };
}
// Khối <style> thứ hai của shell (CSS khung, không layer), bỏ chú thích
const cssShell = () => { const sh = doc_('shell.html'), a = sh.indexOf('<style>\n'), b = sh.indexOf('</style>', a); return sh.slice(a, b).replace(/\/\*[\s\S]*?\*\//g, ''); };
const luat = (css, re) => [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].filter((m) => re.test(m[1])).map((m) => [m[1].trim(), m[2]]);

test('AC-668 veTuyet: đúng một .fr-dong (aria-hidden) ngay sau .fr-tuyet trong #view khi Frost + Snowfall + jig-tuyet-dong; không có ở Midnight/Storm/Calm/Snowfall tắt/snow_dong tắt/reduced-motion', () => {
  const x = chayTuyet();
  assert.equal(x.ds('.fr-dong').length, 1, 'Frost + Snowfall + Settled snow: có lớp đọng');
  const d = x.dong(), t = x.tuyet();
  assert.equal(d.parentNode, x.view, 'nằm trong #view'); assert.equal(d.getAttribute('aria-hidden'), 'true');
  assert.equal(x.view.children.indexOf(d), x.view.children.indexOf(t) + 1, 'ngay sau .fr-tuyet');
  assert.equal(d.children.length, 0, 'không con (hình bằng ::before/::after)');
  // Lúc nạp
  const cases = [['Midnight', { theme: 'midnight' }], ['Storm', { troi: 'storm' }], ['Calm', { lop: ['jig-tuyet-dong', 'jig-calm'] }], ['Snowfall tắt', { lop: ['jig-tuyet-dong', 'jig-tuyet-tat'] }],
    ['snow_dong tắt', { lop: [] }], ['reduced-motion', { giam: true }]];
  for (const [ten, o] of cases) assert.equal(chayTuyet(o).ds('.fr-dong').length, 0, `falsifier: nạp ở ${ten} có .fr-dong`);
  // Lúc chạy
  for (const [ten, o] of cases.filter(([, o]) => !('giam' in o))) {
    x.doi(o); assert.equal(x.ds('.fr-dong').length, 0, `falsifier: đổi sang ${ten} còn .fr-dong`);
    x.doi({}); assert.equal(x.ds('.fr-dong').length, 1, `${ten} → đủ điều kiện: có lại`);
  }
  x.giamDoi(true); assert.equal(x.ds('.fr-dong').length, 0, 'falsifier: hệ thống bật reduced-motion còn .fr-dong');
  x.giamDoi(false); assert.equal(x.ds('.fr-dong').length, 1);
  for (let i = 0; i < 10; i++) { x.doi({}); x.doi({ lop: i % 2 ? [] : ['jig-tuyet-dong', 'jig-calm'] }); x.doi({}); x.doi({}); }
  assert.equal(x.ds('.fr-dong').length, 1, 'falsifier: bật/tắt nhiều lần có hơn một .fr-dong');
  assert.equal(x.ds('.fr-tuyet').length, 1);
});

test('AC-668 veTuyet: đổi snow_dong không tạo lại .fr-tuyet; tắt rồi bật thì .fr-dong mới (độ dày về 0); đổi màn (vào SSH rồi ra) giữ nguyên phần tử; không lưu storage', () => {
  const x = chayTuyet({ lop: [] }), t = x.tuyet();
  assert.ok(t && !x.dong(), 'snow_dong tắt: chỉ có .fr-tuyet');
  x.doi({}); assert.equal(x.tuyet(), t, 'falsifier: bật snow_dong làm tạo lại .fr-tuyet');
  const d1 = x.dong(); assert.ok(d1);
  x.doi({ lop: [] }); assert.equal(x.tuyet(), t, 'falsifier: tắt snow_dong làm tạo lại .fr-tuyet'); assert.equal(x.dong(), null);
  x.doi({}); const d2 = x.dong();
  assert.ok(d2 && d2 !== d1, 'falsifier: tắt-bật snow_dong mà dùng lại phần tử cũ (độ dày không về 0)'); assert.equal(x.tuyet(), t);
  x.doi({ lop: ['jig-tuyet-dong', 'jig-tuyet-tat'] }); x.doi({}); const d3 = x.dong();
  assert.ok(d3 && d3 !== d2, 'tắt-bật Snowfall: lớp đọng mới');
  x.doi({ theme: 'midnight' }); x.doi({}); assert.ok(x.dong() !== d3, 'đổi theme: lớp đọng mới');
  const d4 = x.dong();
  for (const man of ['ssh', 'git', 'ssh', 'jenkins']) { x.doc.body.dataset.man = man; x.doi({}); assert.equal(x.dong(), d4, `falsifier: sang ${man} gỡ/tạo lại .fr-dong (độ dày về 0)`); }
  const k = khoiTuyet();
  assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(k), 'falsifier: khối tuyết ghi/đọc storage (D-T6)');
  assert.ok(k.includes("h.dataset.theme === 'frost' && !h.dataset.troi &&"), 'giữ chuỗi điều kiện bat (khung_storm.test.cjs AC-653)');
  assert.match(k, /const dong = bat && h\.classList\.contains\('jig-tuyet-dong'\);/, 'biến riêng dong đọc lớp jig-tuyet-dong');
});

test('AC-668 CSS shell: .fr-dong z 0, pointer-events none, đáy, 24 px; scaleY .04→1 trong 15 phút forwards (không lặp); SSH visibility hidden (không gỡ); phòng thủ; mặt nạ hạt ≥ 94%; không svg', () => {
  const css = cssShell(), sh = doc_('shell.html');
  const goc = luat(css, /^\s*html\[data-theme="frost"\] \.fr-dong\s*$/);
  assert.equal(goc.length, 1, 'luật gốc .fr-dong'); const g = goc[0][1];
  for (const k of ['position:absolute', 'left:0', 'right:0', 'bottom:0', 'z-index:0', 'height:24px', 'max-height:24px', 'pointer-events:none', 'transform-origin:50% 100%', 'transform:scaleY(.04)', 'animation:frDong 900s linear forwards'])
    assert.ok(g.includes(k), 'falsifier: luật gốc thiếu ' + k);
  // Mọi luật chạm .fr-dong: không nâng z, không bắt chuột, không lặp vô hạn
  const moi = luat(css, /\.fr-dong/);
  assert.ok(moi.length >= 5);
  for (const [bc, kb] of moi) {
    assert.ok(!/z-index:\s*(?!0[;}\s]|0$)[^;]+/.test(kb), `falsifier: z ≥ 1 ở ${bc}`);
    assert.ok(!/pointer-events:\s*(auto|all|visible)/.test(kb), `falsifier: bắt chuột ở ${bc}`);
    assert.ok(!/infinite/.test(kb), `falsifier: animation lặp ở ${bc}`);
    if (/animation:/.test(kb)) assert.match(kb, /animation:frDong(Go)? 900s [\w-]+ forwards/, `15 phút (900s; CSS không có đơn vị min) forwards: ${bc}`);
  }
  const kf = (ten) => (new RegExp(`@keyframes ${ten}\\{from\\{([^}]*)\\}to\\{([^}]*)\\}\\}`).exec(css) || []).slice(1);
  assert.deepStrictEqual(kf('frDong'), ['transform:scaleY(.04)', 'transform:scaleY(1)'], 'falsifier: đầy ngay lúc tạo (frDong phải từ .04 tới 1)');
  const [tu, toi] = kf('frDongGo'); assert.equal(toi, 'transform:scaleY(1)', 'gò về 1'); assert.ok(parseFloat(tu.match(/scaleY\(([\d.]+)\)/)[1]) * 0.04 * 24 <= 2, 'lúc tạo ≤ 2 px');
  // Hai gò lệch nhịp
  const be = luat(css, /^[^,]*\.fr-dong::before\s*$/)[0][1], af = luat(css, /^[^,]*\.fr-dong::after\s*$/)[0][1];
  assert.ok(be.includes('opacity:.5') && af.includes('opacity:.82'), 'gò sau .5, gò trước .82');
  assert.notEqual(be.match(/animation:[^;]*/)[0], af.match(/animation:[^;]*/)[0], 'hai gò lệch nhịp');
  assert.ok(/radial-gradient/.test(be) && /radial-gradient/.test(af), 'hình bằng radial-gradient');
  // SSH: visibility hidden, không display none
  assert.ok(css.includes('html[data-theme="frost"] body[data-man=ssh] .fr-dong{visibility:hidden}'), 'falsifier: thấy ở SSH');
  assert.ok(!luat(css, /data-man=ssh\][^{]*\.fr-dong/).some(([, kb]) => /display:\s*none/.test(kb)), 'falsifier: SSH gỡ hiển thị (display:none làm mất hình hộp; dùng visibility)');
  // Phòng thủ (D-T10) và Calm/Snowfall tắt/reduced-motion
  const an = luat(css, /\.fr-dong/).filter(([, kb]) => kb.trim() === 'display:none').map(([bc]) => bc).join(',');
  for (const k of ['html[data-troi] .fr-dong', 'html:not([data-theme="frost"]) .fr-dong', 'html:not(.jig-tuyet-dong) .fr-dong', 'html.jig-calm .fr-dong', 'html.jig-tuyet-tat .fr-dong'])
    assert.ok(an.includes(k), 'phòng thủ: ' + k);
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce){.fr-dong{display:none}}'), 'reduced-motion: ẩn');
  // Mặt nạ hạt nới: phần đục kéo tới ≥ 94% (chỉ khi bật tuyết đọng, ngoài SSH)
  const mk = luat(css, /\.fr-tuyet\s*$/).find(([, kb]) => kb.includes('--fr-snow-mask'));
  assert.ok(mk && mk[0].includes('html.jig-tuyet-dong') && mk[0].includes('body:not([data-man=ssh])'), 'ghi đè mặt nạ chỉ khi bật tuyết đọng');
  const dung = [...mk[1].matchAll(/var\(--fr-snow\) (\d+)%/g)].map((m) => +m[1]);
  assert.ok(Math.max(...dung) >= 94, 'falsifier: hạt tan trước 94% chiều cao: ' + dung);
  // Không svg trong shell (kiem_icon.py), frost.css không đổi so mốc 09a9a18
  assert.ok(!sh.includes('data:image/svg') && !sh.includes('<svg'), 'falsifier: shell.html có data:image/svg hoặc <svg');
});

test('AC-668 ui/theme/frost.css không đổi so với mốc 09a9a18 (D-T4, D-T11)', (t) => {
  const { execFileSync } = require('node:child_process');
  const git = (...a) => execFileSync('git', ['-C', G, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  try { git('rev-parse', '--verify', '-q', '09a9a18'); } catch { t.skip('không có mốc 09a9a18 trong repo'); return; }
  assert.equal(git('diff', '09a9a18', '--', 'ui/theme/frost.css'), '', 'falsifier: git diff 09a9a18 -- ui/theme/frost.css khác rỗng');
});

// ── AC-669 (FR-308, D-T7…D-T9): nút xoá tuyết đọng #rail-tuyet ngay trên Find, lệnh «Clear settled snow» trong bảng lệnh. Khối tuyết thật của shell trên DOM giả.
// Đo hình thật (lớp mới ≤ 2 px rồi tích lại, focus, Tab) ở QA Chromium: docs/prds/prd-jig-frost-tuyet-dong-2026-12-15/qa/ac-669.md.
test('AC-669 markup: button#rail-tuyet ngay trước #rail-tim, sau .rail-sep; lớp riêng (không .rail-item), icon sparkle có sẵn, nhãn «Clear settled snow», ẩn sẵn; CSS 32×32 token', () => {
  const sh = doc_('shell.html'), rail = sh.slice(sh.indexOf('<nav class="rail"'), sh.indexOf('</nav>', sh.indexOf('<nav class="rail"')));
  const m = /<div class="rail-sep"><\/div>\s*(<button[^>]*id="rail-tuyet"[^>]*>(.*?)<\/button>)\s*<a class="rail-item" id="rail-tim"/.exec(rail);
  assert.ok(m, 'falsifier: #rail-tuyet không nằm giữa .rail-sep và #rail-tim');
  const the = m[1].slice(0, m[1].indexOf('>') + 1);
  assert.match(the, /type="button"/); assert.match(the, /class="rail-nut[^"]*"/); assert.ok(!/rail-item/.test(the), 'falsifier: dùng .rail-item (đổi đếm rail giao_dien:127, khung_midnight:205)');
  assert.match(the, /aria-label="Clear settled snow"/); assert.match(the, / hidden[ >]/, 'ẩn sẵn tới khi có lớp đọng');
  assert.equal(m[2], '', 'markup rỗng: data-ico của rail chỉ theo NAV prototype (chon_host.test.cjs FR-104)');
  assert.ok(sh.includes("{ const q = document.getElementById('rail-tuyet'); if (q) q.innerHTML = String(icon('sparkle')); }"), 'icon sparkle có sẵn gắn bằng icon() của ui/jig.js (không icon mới, LINE 54)');
  assert.equal((rail.match(/id="rail-tuyet"/g) || []).length, 1);
  const css = cssShell(), g = luat(css, /^\s*\.rail-nut\s*$/)[0];
  assert.ok(g && ['width:32px', 'height:32px'].every((k) => g[1].includes(k)), 'nút 32×32');
  assert.ok(luat(css, /\.rail-nut\[hidden\]/).some(([, kb]) => kb.includes('display:none')), 'falsifier: display:grid đè hidden');
  for (const [bc, kb] of luat(css, /\.rail-nut/)) assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(/i.test(kb), 'màu thô ở ' + bc);
});

test('AC-669 nút hiện ⇔ có .fr-dong ∧ màn ≠ SSH (ngay lúc tạo); ẩn ở Midnight/Storm/Calm/Snowfall tắt/snow_dong tắt/reduced-motion/SSH, cả lúc nạp và lúc đổi', () => {
  const x = chayTuyet({ coNut: true });
  assert.ok(x.dong() && x.nut.hidden === false, 'falsifier: có lớp đọng (vừa tạo) mà nút ẩn');
  const cases = [['Midnight', { theme: 'midnight' }], ['Storm', { troi: 'storm' }], ['Calm', { lop: ['jig-tuyet-dong', 'jig-calm'] }], ['Snowfall tắt', { lop: ['jig-tuyet-dong', 'jig-tuyet-tat'] }],
    ['snow_dong tắt', { lop: [] }], ['reduced-motion', { giam: true }], ['SSH', { man: 'ssh' }]];
  for (const [ten, o] of cases) { const y = chayTuyet({ coNut: true, ...o }); assert.equal(y.nut.hidden, true, `falsifier: nạp ở ${ten} mà nút hiện`); }
  for (const [ten, o] of cases.filter(([, o]) => !('giam' in o) && !('man' in o))) {
    x.doi(o); assert.equal(x.nut.hidden, true, `falsifier: đổi sang ${ten} mà nút còn hiện`);
    x.doi({}); assert.equal(x.nut.hidden, false, `${ten} → đủ điều kiện: nút hiện lại`);
  }
  x.giamDoi(true); assert.equal(x.nut.hidden, true, 'falsifier: reduced-motion mà nút hiện'); x.giamDoi(false); assert.equal(x.nut.hidden, false);
  const d = x.dong();
  x.doiMan('ssh'); assert.equal(x.nut.hidden, true, 'falsifier: vào SSH mà nút hiện'); assert.equal(x.dong(), d, 'SSH giữ lớp đọng');
  x.doiMan('git'); assert.equal(x.nut.hidden, false, 'ra SSH: nút hiện lại'); assert.equal(x.dong(), d);
  x.doiMan('ssh'); x.doi({}); assert.equal(x.nut.hidden, true, 'falsifier: jig-theme lúc ở SSH làm nút hiện');
  // Sang SSH khi không có lớp đọng rồi ra: vẫn ẩn
  x.doiMan('jenkins'); x.doi({ lop: [] }); x.doiMan('ssh'); x.doiMan('api'); assert.equal(x.nut.hidden, true, 'falsifier: không có .fr-dong mà nút hiện');
  // Không có nút (khối chạy ở chỗ không có rail): không lỗi
  assert.doesNotThrow(() => chayTuyet());
});

test('AC-669 bấm: .fr-dong mới (độ dày về ≤ 2 px rồi tích lại), .fr-tuyet giữ, focus ở lại nút, không chuyển màn, không chạm storage', () => {
  const x = chayTuyet({ coNut: true }), t = x.tuyet(), d1 = x.dong();
  x.nut.focus(); x.nut.click();
  const d2 = x.dong();
  assert.ok(d2 && d2 !== d1, 'falsifier: bấm mà .fr-dong không là phần tử mới (độ dày không về 0)');
  assert.equal(d1.parentNode, null, 'lớp cũ đã gỡ'); assert.equal(x.ds('.fr-dong').length, 1, 'đúng một lớp đọng');
  assert.equal(x.view.children.indexOf(d2), x.view.children.indexOf(t) + 1, 'lớp mới ngay sau .fr-tuyet');
  assert.equal(x.tuyet(), t, 'falsifier: bấm tạo lại .fr-tuyet'); assert.equal(x.ds('.fr-tuyet').length, 1);
  assert.equal(d2.getAttribute('style'), null, 'không đặt style tay (animation CSS chạy lại từ đầu)');
  assert.equal(x.doc.activeElement, x.nut, 'falsifier: focus rời nút'); assert.equal(x.nut.hidden, false, 'nút vẫn hiện');
  assert.equal(x.doc.body.dataset.man, 'jenkins', 'falsifier: bấm chuyển màn');
  x.nut.click(); assert.ok(x.dong() !== d2, 'bấm lần nữa: lại mới');
  // Lớp mới bắt đầu ≤ 2 px rồi tích lại: frDong từ scaleY(.04) (×24 px ≈ 1 px) tới 1 trong 900s forwards — cùng luật với lớp đầu (không có luật riêng cho lớp sau bấm)
  const css = cssShell(), kf = /@keyframes frDong\{from\{transform:scaleY\(([\d.]+)\)\}to\{transform:scaleY\(1\)\}\}/.exec(css);
  assert.ok(kf && parseFloat(kf[1]) * 24 <= 2, 'falsifier: lớp mới không về ≤ 2 px');
  assert.ok(/html\[data-theme="frost"\] \.fr-dong\{[^}]*animation:frDong 900s linear forwards/.test(css), 'tích lại 15 phút');
  // Không có lớp đọng (bấm lúc nút lẽ ra ẩn): không tạo gì
  const y = chayTuyet({ coNut: true, lop: [] }); y.nut.click(); assert.equal(y.dong(), null, 'falsifier: bấm khi không bật Settled snow tạo .fr-dong');
  const k = khoiTuyet();
  assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(k), 'falsifier: khối tuyết (cả nút) ghi/đọc storage');
  assert.ok(!/location\.hash|chuyen\(|denCongCu|history\./.test(k), 'falsifier: nút chuyển màn');
});

// lenhThem thật của shell trên DOM giả: các nguồn khác (project, workspace, env) để trống
function lenhThemThat(doc) {
  const sh = doc_('shell.html'), a = sh.indexOf('  const lenhThem = () => {'), b = sh.indexOf('    return ra;\n  };', a);
  assert.ok(a >= 0 && b > a, 'mốc lenhThem trong shell.html');
  const W = { jigWs: () => ({ ma: '', du_an: [] }) };
  return new Function('document', 'window', 'DA', 'daCua', 'cuaSoWs', sh.slice(a, b) + '    return ra;\n  };\n  return lenhThem;')(doc, W, null, null, () => false);
}
test('AC-669 bảng lệnh: «Clear settled snow» có ⇔ nút hiện; chọn lệnh = bấm nút; không thêm lệnh bật/tắt Settled snow', () => {
  const x = chayTuyet({ coNut: true }), lt = lenhThemThat(x.doc), ten = () => lt().map((l) => l[0]);
  assert.ok(ten().includes('Clear settled snow'), 'falsifier: nút hiện mà bảng lệnh không có lệnh');
  const d1 = x.dong(); lt().find((l) => l[0] === 'Clear settled snow')[2]();
  assert.ok(x.dong() && x.dong() !== d1, 'falsifier: lệnh không tạo lại lớp đọng như nút');
  for (const [ten_, f] of [['SSH', () => x.doiMan('ssh')], ['Midnight', () => { x.doiMan('git'); x.doi({ theme: 'midnight' }); }], ['snow_dong tắt', () => x.doi({ lop: [] })], ['Calm', () => x.doi({ lop: ['jig-tuyet-dong', 'jig-calm'] })]]) {
    x.doiMan('git'); x.doi({}); assert.ok(ten().includes('Clear settled snow'));
    f(); assert.equal(x.nut.hidden, true); assert.ok(!ten().includes('Clear settled snow'), `falsifier: ${ten_}: lệnh hiện khi nút ẩn`);
  }
  assert.ok(!lenhThemThat(taoDom({ tuTao: false }))().length, 'không có nút: không có lệnh');
  const sh = doc_('shell.html');
  assert.ok(!/['"](Turn (on|off)|Toggle|Enable|Disable) settled snow/i.test(sh), 'falsifier: thêm lệnh bật/tắt Settled snow (Q-T6)');
});

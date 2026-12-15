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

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

// ── AC-668 (FR-307, D-T1…D-T6, D-T10), AC-676 (FR-310, D-T13): tuyết đọng canvas.fr-dong ở đáy #view. Khối veTuyet thật của shell.html trên DOM giả; CSS đọc từ khối <style> của shell.
// Đo hình thật (jigDongThu(1800), ảnh bật/5 phút/đầy, thẻ đục) ở QA Chromium: docs/prds/prd-jig-frost-tuyet-dong-2026-12-15/qa/ac-676.md.
function khoiTuyet() {
  const sh = doc_('shell.html'), a = sh.indexOf('// D-F2, D-F3 (theme Frost)'), b = sh.indexOf('// AC-656 (theme Storm', a);
  assert.ok(a >= 0 && b > a, 'mốc khối tuyết trong shell.html');
  return sh.slice(a, b);
}
// AC-676: canvas giả (getContext ghi lại lệnh của lần vẽ gần nhất, dem.ve đếm số lần vẽ), ResizeObserver giả, getComputedStyle trả token Frost, Math.random có hạt giống; dongHo: setTimeout/clearTimeout đi qua
// t.mock.timers (đọc lúc gọi) và ghi hẹn đang chờ. Không dongHo: khối không có setTimeout (typeof) nên không hẹn gì (ca AC-668/669 cũ).
const DUONG = new Set(['moveTo', 'lineTo', 'quadraticCurveTo']);
const TOKEN = { '--fr-snow': 'TOKEN_SNOW', '--accent-2': 'TOKEN_ACCENT2', '--info-ink': 'TOKEN_INFO', '--info': 'TOKEN_INFO_NEN', '--warn': 'TOKEN_WARN', '--warn-ink': 'TOKEN_WARN_INK', '--ink': 'TOKEN_INK' };
// AC-679: đoạn quét (chỗ duy nhất được dùng rAF) và phần còn lại của khối tuyết
const MOC_QUET = ['// ── AC-679 quét: bắt đầu', '// ── AC-679 quét: hết'];
function doanQuet() { const k = khoiTuyet(), a = k.indexOf(MOC_QUET[0]), b = k.indexOf(MOC_QUET[1], a); assert.ok(a >= 0 && b > a, 'mốc đoạn quét'); return k.slice(a, b); }
function ngoaiQuet() { const k = khoiTuyet(), q = doanQuet(); return k.replace(q, ''); }
const lcg = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
function chayTuyet({ theme = 'frost', troi = null, lop = ['jig-tuyet-dong'], giam = false, man = 'jenkins', coNut = false, dongHo = false, w = 1200, dpr = 1, hat = 7, bong = null, cao = 740, H = 800, pha = null, raf = false, datCot = false } = {}) {
  const doc = taoDom({ tuTao: false }), h = doc.documentElement, view = doc.createElement('div'), nghe = {}, mm = [], quan = [], ro = [], ve = [], cho = new Set(), nhip = [], dem = { ve: 0, kieu: 0, cao: 0, anim: 0 };
  view.id = 'view'; view.clientWidth = w;
  // AC-678: chiều cao #view đếm số lần đọc (layout); không bong thì 0 như cũ (khối lùi về bồi ngẫu nhiên)
  let caoV = bong ? cao : 0; Object.defineProperty(view, 'clientHeight', { get: () => { dem.cao++; return caoV; }, set: (v) => { caoV = v; } }); doc.body.append(view); doc.body.dataset.man = man; doc.hidden = false;
  const tao = doc.createElement;
  doc.createElement = (t) => {
    const n = tao(t);
    if (t === 'canvas') n.getContext = (k) => {
      assert.equal(k, '2d');
      // Đối tượng thường (Proxy quá chậm cho hàng nghìn lần vẽ): lệnh đường (moveTo/lineTo/quadraticCurveTo) chỉ đếm, lệnh khác ghi đủ đối số; thuộc tính ghi qua setter
      const c = { dem: {} }, goi = (ten) => (...a) => { if (ten === 'setTransform') { ve.length = 0; dem.ve++; } if (DUONG.has(ten)) { c.dem[ten] = (c.dem[ten] || 0) + 1; if (!ve.at(-1) || ve.at(-1)[0] !== ten) ve.push([ten]); } else ve.push([ten, ...a]); return ten === 'createLinearGradient' ? { addColorStop: (o, m) => ve.push(['stop', o, m]) } : undefined; };
      for (const ten of ['setTransform', 'clearRect', 'beginPath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'closePath', 'createLinearGradient', 'fill', 'stroke', 'fillRect', 'arc']) c[ten] = goi(ten);
      for (const k_ of ['globalAlpha', 'fillStyle', 'strokeStyle', 'shadowColor', 'shadowBlur', 'lineWidth', 'lineCap']) { let v; Object.defineProperty(c, k_, { get: () => v, set: (x_) => { v = x_; ve.push(['=' + k_, x_]); } }); }
      return c;
    };
    return n;
  };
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
    MutationObserver: class { constructor(f) { this.f = f; } observe(n, o) { quan.push([n, o, this.f]); } },
    ResizeObserver: class { constructor(f) { this.f = f; this.n = []; ro.push(this); } observe(n) { this.n.push(n); } disconnect() { this.n = []; } },
    getComputedStyle: (n) => {
      if (n !== h && bong && n.tagName === 'I') return kieuBong(n);
      assert.equal(n, h, 'token đọc ở <html>'); return { getPropertyValue: (k) => TOKEN[k] ?? '' };
    }, devicePixelRatio: dpr, innerHeight: H, innerWidth: w + 80 };
  // AC-678: bông .gan/.giua giả: boxShadow dạng Chromium (màu rgba trước, px), cỡ, --fr-troi; getAnimations gắn lúc đọc kiểu, pha lấy từ tt.pha (ms, đổi được)
  tt.pha = { gan: 0, giua: 0, ...(pha || {}) };
  const kieuBong = (n) => {
    dem.kieu++;
    const k = ['gan', 'giua', 'xa'].find((c) => n.classList.contains(c)), b = bong[k] || { shadow: 'none', T: 11000, tre: 0, troi: 0, sz: 2 };
    n.getAnimations = () => { dem.anim++; return b.khongAnim ? [] : [{ get currentTime() { return tt.pha[k]; }, effect: { getComputedTiming: () => ({ duration: b.T, delay: b.tre }) } }]; };
    return { boxShadow: b.shadow, width: b.sz + 'px', getPropertyValue: (x) => (x === '--fr-troi' ? b.troi + 'px' : '') };
  };
  if (dongHo) {
    ctx.setTimeout = (f, ms) => { nhip.push(ms); const id = setTimeout(() => { cho.delete(id); f(); }, ms); cho.add(id); return id; };
    ctx.clearTimeout = (id) => { cho.delete(id); clearTimeout(id); };
  }
  // AC-679: rAF giả (raf: true): hàng khung chờ, khung(ts) chạy các khung đang chờ với mốc giờ ts; đếm gọi/huỷ
  const kh = { cho: new Map(), id: 0, goi: 0, huy: 0 };
  if (raf) {
    ctx.requestAnimationFrame = (f) => { kh.goi++; kh.cho.set(++kh.id, f); return kh.id; };
    ctx.cancelAnimationFrame = (id) => { kh.huy++; kh.cho.delete(id); };
  }
  const khung = (ts) => { const ds_ = [...kh.cho.values()]; kh.cho.clear(); ds_.forEach((f) => f(ts)); };
  vm.createContext(ctx);
  vm.runInContext(`Math.random = (${lcg})(${hat});`, ctx);
  // AC-680: datCot chèn hook chỉ-test đặt độ cao từng cột (f(i, n) → px) để dựng đống lệch trái/phải, rỗng, đầy chính xác
  const VAO = "  addEventListener('jig-theme', veTuyet);\n", khoi = khoiTuyet();
  if (datCot) assert.equal(khoi.split(VAO).length, 2, 'mốc chèn hook datCot');
  vm.runInContext(datCot ? khoi.replace(VAO, '  globalThis.__datCot = (f) => { for (let i = 0; i < cot.length; i++) cot[i] = f(i, cot.length); veDong(); };\n' + VAO) : khoi, ctx);
  const ds = (c) => doc.querySelectorAll(c), dong = () => ds('.fr-dong')[0] || null, tuyet = () => ds('.fr-tuyet')[0] || null;
  const doi = (o) => { dat({ theme: 'frost', troi: null, lop: ['jig-tuyet-dong'], ...o }); (nghe['jig-theme'] || []).forEach((f) => f({ detail: {} })); };
  const giamDoi = (b) => { tt.giam = b; mm.forEach((f) => f({ matches: b })); };
  const doiMan = (m) => { doc.body.dataset.man = m; quan.filter(([n, o]) => n === doc.body && (o.attributeFilter || []).includes('data-man')).forEach(([, , f]) => f([])); };
  // AC-677: veNen (AC-666) đặt/gỡ body.co-nen; MutationObserver giả chỉ báo cho observer có 'class' trong attributeFilter
  const nen = (b) => { doc.body.classList.toggle('co-nen', b); quan.filter(([n, o]) => n === doc.body && (o.attributeFilter || []).includes('class')).forEach(([, , f]) => f([])); };
  const an = (b) => { doc.hidden = b; (doc.nghe.visibilitychange || []).forEach((f) => f({ type: 'visibilitychange' })); };
  const resize = (rong) => { view.clientWidth = rong; ro.filter((o) => o.n.includes(view)).forEach((o) => o.f([])); };
  const thu = (n = 0) => ctx.jigDongThu(n);
  const quet = (ms) => ctx.jigQuetThu(ms);
  return { doc, view, ds, dong, tuyet, doi, giamDoi, nut, doiMan, an, nen, resize, thu, quet, ve, dem, cho, nhip, ctx, ro, tt, kh, khung };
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
  assert.equal(d.children.length, 0, 'không con'); assert.equal(d.tagName, 'CANVAS', 'AC-676: canvas');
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

test('AC-676 CSS shell (thay AC-668 scaleY): canvas .fr-dong z 2, pointer-events none, đáy, 24 px; không scaleY/keyframes/radial-gradient/::before/::after; SSH visibility hidden (không gỡ); phòng thủ; mặt nạ hạt ≥ 94%; không svg', () => {
  const css = cssShell(), sh = doc_('shell.html');
  const goc = luat(css, /^\s*html\[data-theme="frost"\] \.fr-dong\s*$/);
  assert.equal(goc.length, 1, 'luật gốc .fr-dong'); const g = goc[0][1];
  for (const k of ['position:absolute', 'left:0', 'bottom:0', 'width:100%', 'height:24px', 'z-index:2', 'pointer-events:none'])
    assert.ok(g.includes(k), 'falsifier: luật gốc thiếu ' + k);
  // Mọi luật chạm .fr-dong: không bắt chuột, không animation CSS (độ cao do heightmap JS), không z khác 2
  const moi = luat(css, /\.fr-dong/);
  assert.ok(moi.length >= 4);
  for (const [bc, kb] of moi) {
    assert.ok(!/pointer-events:\s*(auto|all|visible)/.test(kb), `falsifier: bắt chuột ở ${bc}`);
    assert.ok(!/animation|transform|radial-gradient|will-change/.test(kb), `falsifier: còn hình CSS một khối (scaleY/gò) ở ${bc}`);
    assert.ok(!/z-index:\s*(?!2[;}\s]|2$)[^;]+/.test(kb), `falsifier: z khác 2 ở ${bc}`);
    assert.ok(!/::?(before|after)/.test(bc), `falsifier: còn giả phần tử ${bc}`);
  }
  assert.ok(!/@keyframes frDong/.test(css), 'falsifier: còn @keyframes frDong/frDongGo');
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

test('AC-669 bấm: .fr-dong mới (mọi cột 0 rồi tích lại, AC-676), .fr-tuyet giữ, focus ở lại nút, không chuyển màn, không chạm storage', () => {
  const x = chayTuyet({ coNut: true }), t = x.tuyet(), d1 = x.dong();
  x.nut.focus(); x.nut.click();
  const d2 = x.dong();
  assert.ok(d2 && d2 !== d1, 'falsifier: bấm mà .fr-dong không là phần tử mới (độ dày không về 0)');
  assert.equal(d1.parentNode, null, 'lớp cũ đã gỡ'); assert.equal(x.ds('.fr-dong').length, 1, 'đúng một lớp đọng');
  assert.equal(x.view.children.indexOf(d2), x.view.children.indexOf(t) + 1, 'lớp mới ngay sau .fr-tuyet');
  assert.equal(x.tuyet(), t, 'falsifier: bấm tạo lại .fr-tuyet'); assert.equal(x.ds('.fr-tuyet').length, 1);
  assert.equal(d2.getAttribute('style'), null, 'không đặt style tay (cỡ hiển thị do CSS)');
  assert.equal(x.doc.activeElement, x.nut, 'falsifier: focus rời nút'); assert.equal(x.nut.hidden, false, 'nút vẫn hiện');
  assert.equal(x.doc.body.dataset.man, 'jenkins', 'falsifier: bấm chuyển màn');
  x.nut.click(); assert.ok(x.dong() !== d2, 'bấm lần nữa: lại mới');
  // AC-676 (Q-T11): lớp mới có mọi cột 0 rồi tích lại (ca số ở «AC-676 nút xoá»)
  assert.ok(x.thu(0).cot.every((v) => v === 0), 'falsifier: lớp mới sau bấm còn cột > 0');
  assert.equal(x.dong().tagName, 'CANVAS');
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

// ── AC-676 (FR-310, D-T13, D-T14): heightmap trên canvas. Khối tuyết thật của shell, đồng hồ giả (t.mock.timers), Math.random có hạt giống.
const thongKe = (c) => { const m = c.reduce((a, b) => a + b, 0) / c.length; return { m, sd: Math.sqrt(c.reduce((a, b) => a + (b - m) ** 2, 0) / c.length), max: Math.max(...c), min: Math.min(...c) }; };
const chenhKe = (c) => { let d = 0; for (let i = 0; i < c.length - 1; i++) d = Math.max(d, Math.abs(c[i] - c[i + 1])); return d; };
const soVe = (x) => x.dem.ve;
const dongHo = (t) => t.mock.timers.enable({ apis: ['setTimeout'] });
// mock.timers.tick chỉ chạy hẹn đã có lúc gọi (hẹn nối sinh trong lúc tick chờ lần sau): tua từng 500 ms
const tua = (t, ms) => { for (let i = 0; i < ms; i += 500) t.mock.timers.tick(500); };

test('AC-676 lúc bật: trung bình 3–5 px, không đều (std > 0); mỗi tick bồi cục ở chỗ ngẫu nhiên, không dâng đều; hai cột kề chênh ≤ 1,5 px; không cột nào vượt trần riêng (14–24 px)', () => {
  for (const hat of [1, 2, 3, 7, 11]) {
    const x = chayTuyet({ hat }), r = x.thu(0), s = thongKe(r.cot);
    assert.ok(s.m >= 3 && s.m <= 5, `falsifier: lúc bật trung bình ${s.m.toFixed(2)} ngoài [3, 5] (hạt ${hat})`);
    assert.ok(s.sd > 0 && s.max > s.min, 'falsifier: lúc bật mọi cột bằng nhau');
    assert.ok(r.tran.every((v) => v >= 14 && v <= 24), 'trần riêng trong [14, 24]');
    assert.ok(thongKe(r.tran).sd > 1, 'falsifier: trần chung (đầy thành dải phẳng)');
    assert.equal(r.cot.length, Math.ceil(1200 / 2) + 1, 'cột 2 CSS px theo bề rộng #view');
    let truoc = r.cot, dinh = new Set();
    for (let k = 0; k < 400; k++) {
      const c = x.thu(1).cot;
      const tang = c.filter((v, i) => v > truoc[i] + 1e-6).length;
      assert.ok(tang < c.length / 2, `falsifier: tick ${k} dâng đều (${tang}/${c.length} cột cùng tăng)`);
      assert.ok(chenhKe(c) <= 1.5 + 1e-6, `falsifier: tick ${k} hai cột kề chênh ${chenhKe(c).toFixed(2)} > 1,5 px`);
      assert.ok(c.every((v, i) => v <= r.tran[i] + 1e-6 && v <= 24 && v >= 0), `falsifier: tick ${k} có cột vượt trần`);
      assert.ok(thongKe(c).sd > 0, 'falsifier: mọi cột bằng nhau');
      if (k % 40 === 39) dinh.add(c.indexOf(Math.max(...c)));
      truoc = c;
    }
    assert.ok(dinh.size >= 2, 'falsifier: đỉnh đống không bao giờ đổi chỗ (một hình phóng to)');
  }
});

test('AC-676 tích theo đồng hồ: tick setTimeout 500 ms (≤ 2 Hz, ≤ 1 hẹn chờ), tăng nhanh rồi chậm dần, đầy sau ~15 phút với std ≥ 1,5 px và max ≤ 24; đầy thì hết hẹn và không vẽ nữa; không rAF/setInterval', (t) => {
  dongHo(t);
  const x = chayTuyet({ dongHo: true, hat: 5 });
  assert.equal(x.cho.size, 1, 'bật: một hẹn tick'); assert.ok(x.nhip.every((ms) => ms === 500), 'falsifier: nhịp khác 500 ms');
  const moc = [];
  for (let phut = 1; phut <= 20; phut++) {
    tua(t, 60_000);
    assert.ok(x.cho.size <= 1, 'falsifier: hơn một hẹn chờ');
    if (phut === 20) { assert.equal(x.cho.size, 0, 'falsifier: đầy mà còn hẹn (đo trước khi gọi hook)'); const n0 = soVe(x); tua(t, 60_000); assert.equal(soVe(x), n0, 'falsifier: đầy rồi mà còn vẽ'); }
    moc.push(thongKe(x.thu(0).cot).m);
  }
  assert.ok(moc[0] - 4 > moc[9] - moc[8], 'falsifier: không nhanh lúc đầu, chậm về sau: ' + moc.map((v) => v.toFixed(1)));
  assert.ok(moc[2] >= 9 && moc[2] <= 16, `sau 3 phút ~12 px: ${moc[2].toFixed(2)}`);
  const r = x.thu(0), s = thongKe(r.cot);
  assert.ok(r.day && r.t >= 600 && r.t <= 1200, `falsifier: đầy lúc ${r.t} s (phải ~15 phút)`);
  assert.ok(s.sd >= 1.5, `falsifier: lúc đầy std ${s.sd.toFixed(2)} < 1,5 px (dải phẳng)`); assert.ok(s.max <= 24, 'falsifier: cột > 24 px');
  assert.ok(chenhKe(r.cot) <= 1.5 + 1e-6);
  assert.equal(x.cho.size, 0, 'falsifier: đầy mà còn hẹn'); assert.equal(r.chay, false);
  const n = soVe(x); tua(t, 60_000); assert.equal(soVe(x), n, 'falsifier: đầy rồi mà còn vẽ');
  assert.ok(x.nhip.length <= 1200 / 0.5 + 1, '≤ 2 Hz');
  // AC-679 (D-T18) nới: rAF chỉ trong đoạn quét (mốc «AC-679 quét: bắt đầu/hết»); ngoài đoạn đó không rAF, cả khối không setInterval
  const k = khoiTuyet().replace(/\/\/.*$/gm, ''), kq = doanQuet();
  assert.ok(!/requestAnimationFrame|setInterval/.test(ngoaiQuet().replace(/\/\/.*$/gm, '')), 'falsifier: rAF hoặc setInterval ngoài đoạn quét của khối tuyết');
  assert.ok(!/setInterval/.test(k) && /requestAnimationFrame/.test(kq), 'rAF chỉ ở đoạn quét');
  assert.ok(!/import\s*\(|require\(|<script|<svg|createElementNS/.test(k), 'falsifier: thư viện hoặc svg trong khối tuyết');
  for (const hat of [1, 2, 3, 4, 6, 8]) {  // nhiều hạt giống: đầy vẫn không phẳng
    const y = chayTuyet({ hat, w: [600, 1200, 1800][hat % 3] }), q = y.thu(3000), sq = thongKe(q.cot);
    assert.ok(q.day && sq.sd >= 1.5 && sq.max <= 24, `falsifier: hạt ${hat}: đầy std ${sq.sd.toFixed(2)}, max ${sq.max.toFixed(2)}`);
  }
});

test('AC-676 dừng/tiếp: trang ẩn và SSH thì hết hẹn, mảng và giờ không đổi; hiện lại/rời SSH thì tiếp; tắt (snow_dong, Midnight, Storm, Calm, reduced-motion) thì gỡ và hết hẹn', (t) => {
  dongHo(t);
  const x = chayTuyet({ dongHo: true });
  tua(t, 30_000);
  for (const [ten, vao, ra] of [['ẩn trang', () => x.an(true), () => x.an(false)], ['SSH', () => x.doiMan('ssh'), () => x.doiMan('git')]]) {
    vao(); const a = x.thu(0), n = soVe(x);
    assert.equal(x.cho.size, 0, `falsifier: ${ten} mà còn hẹn`); assert.equal(a.chay, false);
    tua(t, 120_000);
    const b = x.thu(0);
    assert.deepStrictEqual(b.cot, a.cot, `falsifier: ${ten}: mảng đổi`); assert.equal(b.t, a.t, `${ten}: giờ không tính`); assert.equal(soVe(x), n, `${ten}: không vẽ`);
    assert.ok(x.dong(), `${ten}: giữ lớp (không gỡ)`);
    ra(); assert.equal(x.cho.size, 1, `falsifier: hết ${ten} mà không tiếp`);
    tua(t, 5_000); assert.ok(x.thu(0).t > a.t, `${ten}: tiếp tích`);
  }
  x.doiMan('ssh'); x.doi({}); assert.equal(x.cho.size, 0, 'falsifier: jig-theme ở SSH hẹn lại'); x.doiMan('jenkins');
  for (const [ten, o] of [['snow_dong tắt', { lop: [] }], ['Midnight', { theme: 'midnight' }], ['Storm', { troi: 'storm' }], ['Calm', { lop: ['jig-tuyet-dong', 'jig-calm'] }], ['Snowfall tắt', { lop: ['jig-tuyet-dong', 'jig-tuyet-tat'] }]]) {
    x.doi(o); assert.equal(x.dong(), null); assert.equal(x.cho.size, 0, `falsifier: ${ten} mà còn hẹn`); assert.equal(x.thu(0), null, 'không lớp: hook null');
    x.doi({}); assert.equal(x.cho.size, 1);
  }
  x.giamDoi(true); assert.equal(x.cho.size, 0, 'falsifier: reduced-motion còn hẹn'); x.giamDoi(false);
  assert.equal(x.ro.filter((o) => o.n.length).length, 1, 'falsifier: ResizeObserver của lớp cũ chưa ngắt');
  // Nạp ở chế độ tắt: không hẹn
  for (const o of [{ lop: [] }, { theme: 'midnight' }, { troi: 'storm' }, { giam: true }, { lop: ['jig-tuyet-dong', 'jig-calm'] }]) assert.equal(chayTuyet({ dongHo: true, ...o }).cho.size, 0);
  // Nạp ở SSH hoặc trang ẩn: có lớp, chưa hẹn
  assert.equal(chayTuyet({ dongHo: true, man: 'ssh' }).cho.size, 0, 'falsifier: nạp ở SSH mà hẹn');
});

test('AC-676 nút xoá/lệnh (Q-T11): mảng về 0 rồi tích lại; hẹn cũ huỷ (một chuỗi tick); đầy rồi xoá thì chạy lại', (t) => {
  dongHo(t);
  const x = chayTuyet({ dongHo: true, coNut: true });
  x.thu(3000); assert.equal(x.cho.size, 0, 'đầy: hết hẹn');
  x.nut.click();
  const r = x.thu(0);
  assert.ok(r.cot.every((v) => v === 0), 'falsifier: xoá mà còn cột > 0'); assert.equal(r.t, 0); assert.equal(r.day, false);
  assert.equal(x.cho.size, 1, 'falsifier: xoá xong không tích lại (hoặc hơn một chuỗi tick)');
  tua(t, 60_000);
  const c = x.thu(0).cot, s = thongKe(c);
  assert.ok(s.max > 0 && s.sd > 0, 'falsifier: không tích lại sau xoá, hoặc tích đều');
  x.nut.click(); x.nut.click(); assert.equal(x.cho.size, 1, 'falsifier: bấm liên tiếp chồng hẹn');
});

test('AC-676 resize: rộng đổi thì nội suy mảng (giữ hình, không về 0), trần theo chỗ mới; DPR ≤ 2 cho bộ đệm; đầy rồi resize vẫn vẽ lại một lần, không hẹn lại', () => {
  const x = chayTuyet({ dpr: 3 }), d = x.dong();
  let r = x.thu(600);
  assert.equal(r.tl, 2, 'falsifier: DPR 3 dùng nguyên (bộ đệm > 2×)');
  assert.equal(d.width, 1200 * 2); assert.equal(d.height, 24 * 2);
  const m1 = thongKe(r.cot).m;
  x.resize(600); r = x.thu(0);
  assert.equal(r.cot.length, 301); assert.equal(d.width, 600 * 2);
  assert.ok(Math.abs(thongKe(r.cot).m - m1) < 2, `falsifier: resize làm đổi độ cao (${m1.toFixed(2)} → ${thongKe(r.cot).m.toFixed(2)})`);
  assert.ok(r.cot.every((v, i) => v <= r.tran[i] + 1e-6));
  assert.ok(chenhKe(r.cot) <= 1.5 + 1e-6, `falsifier: thu hẹp làm hai cột kề chênh ${chenhKe(r.cot).toFixed(2)} > 1,5 px`);
  x.resize(1800); r = x.thu(0); assert.ok(thongKe(r.cot).m > m1 - 2, 'falsifier: resize về 0');
  x.thu(3000); const n = soVe(x); x.resize(1000); assert.equal(soVe(x), n + 1, 'đầy: resize vẽ lại đúng một lần'); assert.equal(x.thu(0).chay, false);
  assert.equal(chayTuyet({ dpr: 1.5 }).thu(0).tl, 1.5);
});

test('AC-676 vẽ: mép cong quadraticCurveTo, gradient thân, viền 1 px, lấp lánh; màu chỉ từ token theme (--fr-snow, --accent-2, --info-ink); không vẽ khi đứng yên', () => {
  const x = chayTuyet(); x.thu(1);
  const ten = new Set(x.ve.map((l) => l[0]));
  for (const k of ['clearRect', 'setTransform', 'quadraticCurveTo', 'createLinearGradient', 'fill', 'stroke', 'fillRect']) assert.ok(ten.has(k), 'thiếu lệnh vẽ ' + k);
  const mau = x.ve.filter((l) => ['=fillStyle', '=strokeStyle', '=shadowColor', 'stop'].includes(l[0])).map((l) => l.at(-1)).filter((v) => typeof v === 'string');
  assert.ok(mau.length > 0 && mau.every((v) => Object.values(TOKEN).includes(v) || v === 'transparent'), 'falsifier: màu không từ token: ' + mau.filter((v) => !Object.values(TOKEN).includes(v)));
  assert.ok(x.ve.some((l) => l[0] === '=lineWidth' && l[1] === 1), 'viền 1 px');
  assert.ok(x.ve.filter((l) => l[0] === '=globalAlpha').every((l) => l[1] <= 1 && l[1] > 0));
  assert.ok(x.ve.filter((l) => l[0] === '=globalAlpha' && l[1] < 1).some((l) => l[1] <= .85), 'thân ≤ .85');
  const k = khoiTuyet();
  for (const tk of ["'--fr-snow'", "'--accent-2'", "'--info-ink'"]) assert.ok(k.includes(tk), 'đọc token ' + tk);
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|\b(rgb|hsl)a?\(/.test(k.replace(/\/\/.*$/gm, '').replace(/getElementById\('[^']*'\)/g, '')), 'falsifier: màu thô trong khối tuyết');
  assert.equal(x.dong().getAttribute('aria-hidden'), 'true');
});

// AC-677 (FR-310): ngăn kéo/hộp thoại (body.co-nen) thì ẩn lớp đọng bằng visibility (giữ phần tử, mảng), dừng tick; đóng thì hiện lại, tiếp tích. Thanh dính đáy Setup/Git cách đáy ≥ 25 px.
test('AC-677 CSS: body.co-nen .fr-dong visibility hidden (không display:none, không gỡ); không luật nào hiện lại .fr-dong; co-nen là lớp veNen (AC-666) đặt/gỡ trên body', () => {
  const css = cssShell(), sh = doc_('shell.html');
  assert.ok(css.includes('html[data-theme="frost"] body.co-nen .fr-dong{visibility:hidden}'), 'falsifier: mở ngăn kéo/hộp thoại mà lớp đọng vẫn visible');
  const nen = luat(css, /co-nen[^{]*\.fr-dong/);
  assert.ok(nen.length >= 1 && !nen.some(([, kb]) => /display:\s*none/.test(kb)), 'falsifier: co-nen gỡ hình hộp (display:none) thay vì visibility');
  assert.ok(!luat(css, /\.fr-dong/).some(([, kb]) => /visibility:\s*visible/.test(kb)), 'falsifier: có luật đè visibility:visible lên .fr-dong');
  // Hợp đồng với AC-666: veNen đặt/gỡ body.co-nen cả khi đổi màn (nền theo khung đang hiện)
  const a = sh.indexOf('G.veNen = (cu) => {'), b = sh.indexOf('G.jigNen =', a), v = sh.slice(a, b);
  assert.ok(a > 0 && v.includes("document.body.classList.add('co-nen')") && v.includes("document.body.classList.remove('co-nen')"), 'veNen đặt/gỡ body.co-nen');
  assert.ok(/G\.jigNen = [^\n]*G\.veNen\(\)/.test(sh), 'jigNen (shadeOn/shadeOff của khung) gọi veNen');
  const k = khoiTuyet();
  assert.ok(/new MutationObserver\(\(\) => \{ veNut\(\); chayDong\(\); \}\)\.observe\(document\.body, \{ attributes: true, attributeFilter: \['data-man', 'class'\] \}\)/.test(k), 'falsifier: observer không nghe class của body (co-nen không dừng/tiếp tick)');
});

test('AC-677 co-nen: mở thì hết hẹn, giữ phần tử và mảng, giờ không tính; đóng thì hẹn lại một chuỗi, mảng không về 0, tiếp tích; kết hợp SSH, trang ẩn, jig-theme, nạp lúc có nền', (t) => {
  dongHo(t);
  const x = chayTuyet({ dongHo: true, coNut: true });
  tua(t, 60_000);
  const d = x.dong(), a = x.thu(0), n = soVe(x);
  assert.ok(a.cot.some((c) => c > 0) && x.cho.size === 1);
  x.nen(true);
  assert.equal(x.cho.size, 0, 'falsifier: mở ngăn kéo mà timer chạy tiếp'); assert.equal(x.thu(0).chay, false);
  assert.strictEqual(x.dong(), d, 'falsifier: mở ngăn kéo mà gỡ lớp (phải visibility, giữ mảng)');
  tua(t, 120_000);
  const b = x.thu(0);
  assert.deepStrictEqual(b.cot, a.cot, 'falsifier: mảng đổi khi ẩn vì co-nen'); assert.equal(b.t, a.t, 'giờ không tính khi co-nen'); assert.equal(soVe(x), n, 'không vẽ khi co-nen');
  // jig-theme hay đổi màn lúc còn nền: vẫn không hẹn
  x.doi({}); assert.equal(x.cho.size, 0, 'falsifier: jig-theme lúc co-nen hẹn lại');
  x.doiMan('git'); assert.equal(x.cho.size, 0, 'falsifier: đổi màn lúc co-nen hẹn lại');
  x.nen(false);
  assert.strictEqual(x.dong(), d, 'falsifier: đóng mà lớp không còn (không hiện lại)');
  assert.deepStrictEqual(x.thu(0).cot, a.cot, 'falsifier: đóng ngăn kéo mà mảng về 0');
  assert.equal(x.cho.size, 1, 'falsifier: đóng mà timer không tiếp lại (hoặc hai chuỗi)');
  tua(t, 5_000); assert.ok(x.thu(0).t > a.t, 'đóng: tiếp tích'); assert.equal(x.cho.size, 1);
  // co-nen + SSH: rời SSH lúc còn nền thì không hẹn; gỡ nền lúc ở SSH thì không hẹn; hết cả hai thì hẹn
  x.nen(true); x.doiMan('ssh'); x.doiMan('jenkins'); assert.equal(x.cho.size, 0, 'falsifier: rời SSH lúc co-nen hẹn lại');
  x.doiMan('ssh'); x.nen(false); assert.equal(x.cho.size, 0, 'falsifier: gỡ nền ở SSH hẹn lại');
  x.doiMan('jenkins'); assert.equal(x.cho.size, 1);
  // co-nen + trang ẩn
  x.nen(true); x.an(true); x.an(false); assert.equal(x.cho.size, 0, 'falsifier: hiện trang lúc co-nen hẹn lại'); x.nen(false); assert.equal(x.cho.size, 1);
  // Nút xoá vẫn chạy (bảng lệnh) lúc có nền: lớp mới, không hẹn tới khi đóng
  x.nen(true); x.nut.onclick(); assert.ok(x.dong() && x.dong() !== d); assert.equal(x.cho.size, 0, 'falsifier: xoá lúc co-nen hẹn tick'); x.nen(false); assert.equal(x.cho.size, 1);
  // Bật lớp (jig-theme) khi đang có nền: có lớp, chưa hẹn; gỡ nền thì hẹn
  const y = chayTuyet({ dongHo: true });
  y.doi({ lop: [] }); y.nen(true); y.doi({}); assert.ok(y.dong()); assert.equal(y.cho.size, 0, "falsifier: tạo lớp lúc co-nen mà hẹn"); y.nen(false); assert.equal(y.cho.size, 1);
});

test('AC-677 hình học: .st-savebar (Setup) và .gl-bulk (Git) sticky bottom:0 dừng ở đệm đáy .view ≥ 25 px (Midnight và Frost) > dải tuyết đọng 24 px', () => {
  // rect(#view).bottom − (rect(iframe).top + rect(thanh).bottom) = đệm đáy của .view trong khung (iframe phủ hết #view); thanh không có bottom khác 0 ở bất kỳ luật nào
  const SAN = 25, cao = +/height:(\d+)px/.exec(luat(cssShell(), /^\s*html\[data-theme="frost"\] \.fr-dong\s*$/)[0][1])[1];
  assert.ok(cao < SAN, 'falsifier: lớp đọng cao ≥ 25 px');
  for (const [tep, lop] of [['man/setup/trang/setup.css', 'st-savebar'], ['man/git/trang/git.css', 'gl-bulk']]) {
    const r = luat(doc_(tep).replace(/\/\*[\s\S]*?\*\//g, ''), new RegExp('\\.' + lop + '(?![-\\w])'));
    const goc = r.find(([bc]) => bc.trim() === '.' + lop);
    assert.ok(goc && /position:sticky/.test(goc[1]) && /(^|;)bottom:0(;|$)/.test(goc[1]), `${lop}: sticky bottom:0`);
    for (const [bc, kb] of r) { const m = /(?:^|;)\s*(?:bottom|inset[^:]*):\s*([^;]+)/.exec(kb); if (m) assert.ok(/^0(px)?$/.test(m[1].trim()) || bc.includes(' '), `falsifier: ${bc} đặt bottom ${m[1]} (thanh xuống dải tuyết)`); }
  }
  const ui = doc_('ui/ui.css'), mid = doc_('ui/theme/midnight.css');
  const s9 = +/--s-9:\s*(\d+)px/.exec(mid)[1], pad = /(?:^|\n)\.view\{[^}]*padding:([^;}]+)/.exec(ui)[1].trim().split(/\s+/);
  const day = pad.length >= 3 ? pad[2] : pad[0];
  const midDay = day === 'var(--s-9)' ? s9 : parseFloat(day);
  const fr = /html\[data-theme="frost"\] body>\.view:not\(\.full\)\{padding:(\d+)px\}/.exec(ui);
  for (const [ten, v] of [['Midnight', midDay], ['Frost', fr ? +fr[1] : midDay]]) assert.ok(v >= SAN, `falsifier: ${ten} đệm đáy .view ${v} px < 25 (thanh dính chạm dải tuyết)`);
  for (const f of ['man/setup/trang/setup.html', 'man/git/trang/git.html']) assert.ok(/<main class="view" id="view">/.test(doc_(f)), `${f}: .view không .full`);
});

// ── AC-678 (FR-310, Q-T10): bồi tại x bông .gan/.giua chạm mặt đống (box-shadow px đọc lúc dựng/resize, pha animation mỗi tick), mặt nạ hạt ~98%.
// Bông thật lấy từ ui/theme/frost.css (vw/vh đổi ra px như getComputedStyle của Chromium: màu rgba trước, phẩy trong ngoặc). Đo hình ở Chromium: qa/ac-678.md.
function bongFrost(W, H) {
  const css = doc_('ui/theme/frost.css'), ra = {};
  for (const k of ['gan', 'giua']) {
    const m = css.match(new RegExp(`\\.fr-tuyet > \\.${k} \\{ width: (\\d+)px;[^}]*--fr-t: (\\d+)s; --fr-tre: (-?\\d+)s; --fr-troi: (-?\\d+)px; box-shadow: ([^;]+);`));
    assert.ok(m, 'khối .' + k + ' trong frost.css');
    const ds = m[5].split(', ').map((b) => { const [, x, y, a] = b.match(/(-?[\d.]+)vw (-?[\d.]+)vh #FFFFFF([0-9A-F]{2})/); return { x: +x * W / 100, y: +y * H / 100, a: parseInt(a, 16) / 255 }; });
    ra[k] = { sz: +m[1], T: +m[2] * 1000, tre: +m[3] * 1000, troi: +m[4], ds,
      shadow: ds.map((d) => `rgba(255, 255, 255, ${d.a.toFixed(2)}) ${d.x.toFixed(1)}px ${d.y.toFixed(1)}px 0px 0px`).join(', ') };
  }
  return ra;
}
const triX = (q) => (q < .25 ? 4 * q : q < .75 ? 2 - 4 * q : 4 * q - 4);

test('AC-678 CSS: mặt nạ hạt khi bật tuyết đọng nới ≥ 96% (bông chạm đống trước khi tan), chỉ khi html.jig-tuyet-dong ngoài SSH; frost.css giữ 84%', () => {
  const css = cssShell();
  const mk = luat(css, /\.fr-tuyet\s*$/).find(([, kb]) => kb.includes('--fr-snow-mask'));
  assert.ok(mk && mk[0].includes('html.jig-tuyet-dong') && mk[0].includes('body:not([data-man=ssh])'));
  const dung = [...mk[1].matchAll(/var\(--fr-snow\) (\d+)%/g)].map((m) => +m[1]);
  assert.ok(Math.max(...dung) >= 96 && Math.max(...dung) < 100, 'falsifier: mặt nạ < ~96% (bông tan trước khi chạm đống): ' + dung);
  // Đống cao tối đa 24 px trên #view ≥ 600 px: mép trên đống ≥ 96% ⇒ bông còn đục lúc chạm
  assert.ok(Math.max(...dung) / 100 * 600 >= 600 - 24, 'mép mặt nạ nằm dưới mặt đống cao nhất');
  assert.ok(doc_('ui/theme/frost.css').includes('#000000 84%, #00000000 100%'), 'frost.css không đổi (ghi đè ở shell)');
});

test('AC-678 chỗ bồi: mọi lần chạm ở x của một bông .gan/.giua (± trôi), đúng số lần theo chu kỳ; đống mọc ở chỗ chạm cao hơn rõ chỗ không bông nào chạm; .xa và bông ngoài #view không bồi', () => {
  const W = 1280, H = 800, cao = 740, B = bongFrost(W, H);
  for (const hat of [1, 5, 9]) {
    const x = chayTuyet({ hat, bong: B, H, cao, w: 1200 }), r0 = x.thu(0);
    assert.equal(r0.bong, B.gan.ds.filter((d) => d.y >= 0).length + B.giua.ds.filter((d) => d.y >= 0).length, 'đọc đủ bông .gan/.giua (bỏ bản sao −100vh), không đọc .xa');
    const r = x.thu(240);  // 120 s
    assert.ok(r.cham.length > 0, 'falsifier: không bông nào chạm (lùi về ngẫu nhiên)');
    for (const xc of r.cham) {
      const gan = ['gan', 'giua'].some((k) => B[k].ds.some((d) => d.y >= 0 && Math.abs(xc - (d.x + B[k].sz / 2)) <= Math.abs(B[k].troi) + 1e-6));
      assert.ok(gan, `falsifier: chạm ở x=${xc.toFixed(1)} không gần bông nào (bồi lệch toạ độ box-shadow)`);
      assert.ok(xc >= 0 && xc <= 1200, 'falsifier: bồi ngoài bề rộng #view');
    }
    // Số lần: mỗi bông trong #view chạm đúng 120 s / chu kỳ lần (± 1)
    let ky = 0, sb = 0;
    for (const k of ['gan', 'giua']) for (const d of B[k].ds) if (d.y >= 0 && d.x + B[k].sz / 2 + Math.abs(B[k].troi) < 1200) { ky += 120_000 / B[k].T; sb++; }
    assert.ok(Math.abs(r.cham.length - ky) <= sb + 2, `falsifier: số lần chạm ${r.cham.length} lệch kỳ vọng ${ky.toFixed(1)}`);
    // Mọc ở chỗ chạm: cột trong ±6 px của chỗ chạm tăng nhiều hơn rõ cột cách mọi chỗ chạm > 30 px
    const tang = r.cot.map((v, i) => v - r0.cot[i]), xs = r.cham;
    const gan_ = [], xa_ = [];
    tang.forEach((v, i) => { const d = Math.min(...xs.map((c) => Math.abs(c - i * 2))); if (d <= 6) gan_.push(v); else if (d > 30) xa_.push(v); });
    const tb = (a) => a.reduce((p, q) => p + q, 0) / a.length;
    assert.ok(xa_.length > 20 && gan_.length > 20, `đủ cột để so (gần ${gan_.length}, xa ${xa_.length})`);
    assert.ok(tb(gan_) > 1.5 * tb(xa_), `falsifier: đống không mọc ở chỗ bông chạm (gần ${tb(gan_).toFixed(2)} px, xa ${tb(xa_).toFixed(2)} px; hạt ${hat})`);
  }
});

test('AC-678 pha: bông chạm đúng tick đáy bông qua mặt đống (currentTime − delay theo chu kỳ, trôi x theo frTuyet); lệch pha thì không chạm; tick nối nhau không đếm trùng', () => {
  const H = 800, cao = 740, T = 11000, troi = 22, sz = 4, x0 = 300, y0 = 100;
  const B = { gan: { sz, T, tre: -5000, troi, shadow: `rgba(255, 255, 255, 0.75) ${x0}px ${y0}px 0px 0px, rgba(255, 255, 255, 0.75) ${x0}px ${y0 - H}px 0px 0px` } };
  const x = chayTuyet({ bong: B, H, cao, w: 1200 }), r0 = x.thu(0);
  assert.equal(r0.bong, 1);
  const i0 = Math.round((x0 + sz / 2) / 2), q = (cao - r0.cot[i0] - (y0 + sz)) / H;  // pha chạm (đáy bông = mặt đống); trôi nhỏ không đổi cột đáng kể ở mặt gần phẳng lúc bật
  const tai = (qq) => qq * T - 5000;  // currentTime cho pha qq (delay −5 s)
  x.tt.pha.gan = tai(q + 100 / T);  // 100 ms sau lúc chạm: tick (q1 − 500 ms, q1] chứa lúc chạm
  let r = x.thu(1);
  assert.equal(r.cham.length, 1, 'falsifier: bông qua mặt đống trong tick mà không bồi');
  assert.ok(Math.abs(r.cham[0] - (x0 + sz / 2 + troi * triX(q))) < 2.5, `falsifier: x chạm ${r.cham[0]} lệch trôi frTuyet`);
  // Mỗi ca một lớp mới (lần bồi trước nâng mặt đống ⇒ pha chạm sớm hơn)
  const moi = () => chayTuyet({ bong: B, H, cao, w: 1200 });
  for (const lech of [-0.2, 0.3, 0.6]) { const y = moi(); y.tt.pha.gan = tai(q + lech); assert.equal(y.thu(1).cham.length, 0, `falsifier: lệch pha ${lech} mà vẫn chạm (bồi không theo currentTime)`); }
  // Hai tick nối nhau (hook lùi 500 ms cho tick trước) quanh lúc chạm: đúng một lần
  for (const sau of [50, 250, 450, 700, 950]) { const y = moi(); y.tt.pha.gan = tai(q + sau / T); assert.equal(y.thu(2).cham.length, 1, `falsifier: đếm trùng/sót khi chạm cách cuối ${sau} ms`); }
  // Bông ngoài bề rộng #view (100vw > #view): không bồi
  const y = chayTuyet({ bong: { gan: { ...B.gan, shadow: `rgba(255, 255, 255, 0.75) 1260px ${y0}px 0px 0px` } }, H, cao, w: 1200 });
  y.tt.pha.gan = tai(q + 100 / T); assert.equal(y.thu(1).cham.length, 0, 'falsifier: bông bị cắt ngoài #view vẫn bồi ở mép');
});

test('AC-678 không đọc layout mỗi tick: kiểu bông và chiều cao #view chỉ đọc lúc dựng/resize; mỗi tick chỉ getAnimations; vẫn setTimeout 500 ms, đầy thì dừng; không đọc được pha thì lùi bồi ngẫu nhiên', (t) => {
  dongHo(t);
  const W = 1280, H = 800, B = bongFrost(W, H), x = chayTuyet({ dongHo: true, bong: B, H, w: 1200 });
  const k0 = x.dem.kieu, c0 = x.dem.cao;
  assert.equal(k0, 2, 'dựng: đọc kiểu .gan và .giua một lần (không .xa)');
  tua(t, 60_000);
  assert.equal(x.dem.kieu, k0, 'falsifier: đọc getComputedStyle bông mỗi tick');
  assert.equal(x.dem.cao, c0, 'falsifier: đọc chiều cao #view mỗi tick');
  assert.ok(x.dem.anim <= 2 * 120 + 2, `getAnimations ≤ 2 mỗi tick (${x.dem.anim})`);
  assert.ok(x.nhip.every((ms) => ms === 500) && x.cho.size === 1);
  x.view.clientHeight = 600; x.resize(1000);
  assert.equal(x.dem.kieu, k0 + 2, 'resize: đọc lại toạ độ bông (vw/vh đổi)'); assert.ok(x.dem.cao > c0);
  // Đầy theo đồng hồ: không phẳng, trần 24, lở; hết hẹn
  tua(t, 19 * 60_000);
  const r = x.thu(0), s = thongKe(r.cot);
  assert.ok(r.day && r.t <= 1200, `đầy sau ~15 phút (${r.t} s)`); assert.equal(x.cho.size, 0, 'falsifier: đầy mà còn hẹn');
  assert.ok(s.sd >= 1.5 && s.max <= 24 && chenhKe(r.cot) <= 1.5 + 1e-6, `falsifier: lúc đầy std ${s.sd.toFixed(2)} < 1,5 hoặc vượt trần/lở`);
  // Không animation (engine khác, chưa chạy): không chạm, vẫn tích như AC-676
  const y = chayTuyet({ bong: { gan: { ...B.gan, khongAnim: true }, giua: { ...B.giua, khongAnim: true } }, H }), ry = y.thu(600);
  assert.equal(ry.cham.length, 0); assert.ok(thongKe(ry.cot).m > 8, 'lùi về bồi ngẫu nhiên vẫn tích');
  const z = chayTuyet({ bong: { gan: { ...B.gan, shadow: 'none' }, giua: { ...B.giua, shadow: 'none' } }, H }), rz = z.thu(0);
  assert.equal(rz.bong, 0, 'box-shadow không đọc được: không bông'); assert.ok(thongKe(z.thu(600).cot).m > 8);
});

test('AC-678 đầy với bông thật (nhiều hạt giống, nhiều bề rộng): std ≥ 1,5 px, max ≤ 24, chênh kề ≤ 1,5; sau 3 phút ~12 px; nhanh rồi chậm', () => {
  for (const hat of [1, 2, 3, 4]) {
    const w = [600, 1200, 1800, 1000][hat - 1], H = 800, B = bongFrost(w + 80, H), x = chayTuyet({ hat, w, bong: B, H });
    const m1 = thongKe(x.thu(120).cot).m, m3 = thongKe(x.thu(240).cot).m, m10 = thongKe(x.thu(840).cot).m, m11 = thongKe(x.thu(120).cot).m;
    assert.ok(m3 >= 9 && m3 <= 16, `sau 3 phút ${m3.toFixed(2)} (hạt ${hat}, rộng ${w})`);
    assert.ok(m1 - 4 > m11 - m10, 'falsifier: không nhanh lúc đầu, chậm về sau');
    const r = x.thu(3000), s = thongKe(r.cot);
    assert.ok(r.day && s.sd >= 1.5 && s.max <= 24 && chenhKe(r.cot) <= 1.5 + 1e-6, `falsifier: hạt ${hat}: đầy std ${s.sd.toFixed(2)}, max ${s.max.toFixed(2)}`);
  }
});

// ── AC-679 (FR-311, D-T16…D-T19): người lao công dọn tuyết. Bấm nút/lệnh → quét trái → phải 5 s trên chính canvas .fr-dong (rAF giả), tick bồi vẫn chạy;
// mọi ca không quét được thì như AC-669. Đo hình thật (0/1,25/2,5/3,75/5 s) ở QA Chromium: docs/prds/prd-jig-frost-tuyet-dong-2026-12-15/qa/ac-679.md.
// Hình người trong lần vẽ gần nhất: đầu là arc, chổi cách thân CHOI px
const CHOI = 9;
// AC-680 (D-T22): lịch độc lập với mã — đường chổi −2 → rộng + 19, đoạn j dài 2 px (đoạn cuối có thể ngắn) đẩy cột j (ngoài mảng h = 0),
// mất (dài/240)·(1 + h/8) s; tổng = clamp(Σ, 3 s, 20 s), co/giãn đều. x(ms) nội suy tuyến tính trong đoạn; tQua(x) ngược lại
function lichMong(c, rong) {
  const L = rong + 21, m = Math.ceil(L / 2), t = [0];
  for (let j = 0; j < m; j++) t.push(t[j] + 1000 * (Math.min(2, L - 2 * j) / 240) * (1 + (j < c.length ? c[j] : 0) / 8));
  const sigma = t[m], tong = Math.min(20000, Math.max(3000, sigma)), f = tong / sigma, T = t.map((v) => v * f);
  const x = (ms) => { if (ms >= tong) return rong + 19; let j = 0; while (j < m - 1 && T[j + 1] <= ms) j++; return -2 + 2 * j + Math.min(2, L - 2 * j) * (ms - T[j]) / (T[j + 1] - T[j]); };
  const tQua = (px) => { const d = px + 2, j = Math.min(m - 1, Math.floor(d / 2)); return T[j] + (T[j + 1] - T[j]) * (d - 2 * j) / Math.min(2, L - 2 * j); };
  return { sigma, tong, f, x, tQua };
}
const nguoi = (x) => { const a = x.ve.find((l) => l[0] === 'arc'); return a ? { x: a[1], y: a[2], r: a[3] } : null; };
const mauVe = (x) => x.ve.filter((l) => ['=fillStyle', '=strokeStyle', '=shadowColor', 'stop'].includes(l[0])).map((l) => l.at(-1)).filter((v) => typeof v === 'string');
// Chạy rAF giả từng khung 16 ms tới khi hết khung chờ (hoặc quá han ms); mỗi khung gọi f(el, x người | null)
function chayKhung(x, f, { t0 = 1000, buoc = 16, han = 22000 } = {}) {
  let el = 0;
  for (; el <= han && x.kh.cho.size; el += buoc) { x.khung(t0 + el); f(el, nguoi(x)); }
  return el - buoc;
}

test('AC-679 mã: nút gọi quet(); rAF chỉ trong đoạn quét; hook jigQuetThu cạnh jigDongThu; màu chỉ token, không svg/asset/màu thô; lệnh bảng vẫn đi qua nút', () => {
  const sh = doc_('shell.html'), k = khoiTuyet(), q = doanQuet();
  assert.ok(k.includes('if (nutDong) nutDong.onclick = () => { quet(); };'), 'falsifier: nút không đi đường quet()');
  assert.ok(sh.includes("ra.push(['Clear settled snow', '', () => nt.click()])"), 'lệnh bảng gọi nút');
  assert.ok(k.indexOf('globalThis.jigQuetThu') > k.indexOf('globalThis.jigDongThu'), 'hook đặt sau jigDongThu');
  assert.ok(!/requestAnimationFrame/.test(ngoaiQuet().replace(/\/\/.*$/gm, '')), 'falsifier: rAF ngoài đoạn quét');
  assert.ok(/cancelAnimationFrame/.test(q), 'huỷ rAF');
  const ma = q.replace(/\/\/.*$/gm, '');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|\b(rgb|hsl)a?\(/.test(ma), 'falsifier: màu thô trong đoạn quét');
  assert.ok(!/<svg|createElementNS|new Image|url\(|\.png|\.svg|import\s*\(|fetch\(/.test(ma), 'falsifier: svg/asset ngoài');
  assert.ok(!/localStorage|sessionStorage/.test(q), 'không lưu');
});

test('AC-679 rAF: người đi trái → phải đơn điệu trong tổng của lịch AC-680 (±1 khung), cao ≤ 24 px, màu token; cột sau chổi về 0, cột trước giữ nguyên, không về 0 cùng một khung; có hạt bắn; xong thì hết người, hết rAF', () => {
  const x = chayTuyet({ coNut: true, raf: true }), d = x.dong();
  const c0 = x.thu(1200).cot, n = c0.length;
  assert.ok(c0.every((v) => v > 0), 'đã có tuyết mọi cột');
  const L = lichMong(c0, 1200);
  x.nut.focus(); x.nut.click();
  assert.strictEqual(x.dong(), d, 'falsifier: bấm mà gỡ lớp (xoá tức thì thay vì quét)');
  assert.equal(x.kh.cho.size, 1, 'falsifier: bấm mà không xin khung rAF');
  assert.equal(x.doc.activeElement, x.nut, 'focus ở lại nút');
  let truoc = -Infinity, hat = 0, het = null, dau = null, giua = 0;
  const xong = chayKhung(x, (el, ng) => {
    if (!ng) { if (het === null) het = el; return; }
    if (dau === null) dau = el;
    assert.ok(ng.x >= truoc, `falsifier: x lùi ở ${el} ms (${ng.x} < ${truoc})`); truoc = ng.x;
    assert.ok(ng.y - ng.r >= 0, 'falsifier: đầu người vượt đỉnh canvas 24 px');
    for (const l of x.ve) if (l[0] === 'fillRect') assert.ok(l[2] >= 0 && l[2] + l[4] <= 24 + 1e-6, `falsifier: vẽ ngoài dải 24 px (y ${l[2]})`);
    assert.ok(mauVe(x).every((v) => Object.values(TOKEN).includes(v) || v === 'transparent'), 'falsifier: màu người không từ token');
    const c = x.thu(0).cot, bx = ng.x + CHOI;
    for (let i = 0; i < n; i++) {
      if (i * 2 < bx - 2) assert.equal(c[i], 0, `falsifier: cột ${i} sau lưng còn tuyết ở ${el} ms`);
      else if (i * 2 > bx + 2) assert.equal(c[i], c0[i], `falsifier: cột ${i} trước mặt đổi ở ${el} ms`);
    }
    const z = c.filter((v) => v === 0).length;
    if (z > 0 && z < n) giua++;
    hat += x.ve.filter((l) => l[0] === 'fillRect' && l[3] === 1.5).length ? 1 : 0;
  });
  assert.ok(giua > 100, 'falsifier: mọi cột về 0 trong cùng một khung (không quét dần)');
  assert.ok(hat > 10, 'falsifier: không có hạt tuyết bắn lên');
  assert.equal(dau, 0, 'người hiện ngay khung đầu');
  assert.ok(het >= L.tong && het <= L.tong + 16, `falsifier: quét xong lúc ${het} ms (lịch ${L.tong.toFixed(0)} ms)`);
  assert.ok(xong <= L.tong + 1000, 'rAF ≤ tổng + 1 s');
  assert.equal(x.kh.cho.size, 0, 'falsifier: còn rAF sau khi xong');
  assert.equal(nguoi(x), null, 'falsifier: còn hình người sau khi xong');
  assert.ok(x.thu(0).cot.every((v) => v === 0), 'xong: mọi cột cũ đã dọn (không tick nào chạy)');
  assert.strictEqual(x.dong(), d, 'cùng canvas');
  const g = x.kh.goi; x.khung(99_999); assert.equal(x.kh.goi, g, 'falsifier: còn xin khung sau khi xong');
});

test('AC-679 jigQuetThu: 0 / ¼ / ½ / ¾ / hết tổng — x tăng, phần đã quét tăng, đúng lịch AC-680; lùi giờ bỏ qua; hết tổng thì hết người; không có lớp đọng thì null; huỷ rAF khi chuyển lái tay', () => {
  const x = chayTuyet({ raf: true, coNut: true }), c0 = x.thu(1200).cot, n = c0.length;
  let truoc = null;
  const L = lichMong(c0, 1200);
  for (const ms of [0, .25, .5, .75].map((f) => f * L.tong)) {
    const r = x.quet(ms);
    assert.ok(Math.abs(r.tong - L.tong) < 1e-6, `tong ${r.tong} ≠ lịch ${L.tong}`);
    assert.ok(Math.abs(r.x - L.x(ms)) < 1e-6, `falsifier: ${ms} ms x ${r.x} ≠ lịch ${L.x(ms)}`);
    assert.ok(r.quet && r.nguoi && !r.raf, `${ms} ms: đang quét, lái tay`);
    assert.equal(r.t, ms);
    if (truoc) { assert.ok(r.x > truoc.x && r.i > truoc.i, `falsifier: ${ms} ms không tiến`); }
    assert.ok(r.cot.slice(0, r.i).every((v) => v === 0) && r.cot.slice(r.i).every((v, j) => v === c0[r.i + j]), `falsifier: ${ms} ms sau/trước sai`);
    truoc = r;
  }
  assert.ok(Math.abs(x.quet(L.tong / 2).x - truoc.x) < 1e-9, 'falsifier: lùi giờ làm người lùi');
  assert.ok(truoc.i > n * .5 && truoc.i < n * .95, `¾ tổng: phần lớn bề rộng (${truoc.i}/${n})`);
  const r = x.quet(L.tong);
  assert.ok(!r.nguoi && r.cot.every((v) => v === 0), 'falsifier: hết tổng còn người hoặc còn tuyết cũ');
  assert.ok(Math.abs(r.tong - L.tong) < 1e-6, 'lần gọi làm xong vòng vẫn trả tong');
  assert.equal(nguoi(x), null); assert.equal(x.kh.cho.size, 0);
  // Đang quét bằng rAF rồi gọi hook: huỷ khung rAF, lái tay
  x.thu(600); x.nut.click(); assert.equal(x.kh.cho.size, 1);
  const h = x.kh.huy, r2 = x.quet(1000); assert.ok(r2.nguoi && !r2.raf); assert.equal(x.kh.cho.size, 0); assert.equal(x.kh.huy, h + 1);
  assert.equal(chayTuyet({ lop: [], raf: true }).quet(0), null, 'không lớp: null');
  // Lớp trống (vừa xoá, mọi cột 0): vẫn thấy người đi qua
  const y = chayTuyet({ raf: true, coNut: true }); y.ctx.jigQuetThu(20000); assert.ok(y.thu(0).cot.every((v) => v === 0));
  y.quet(1000); assert.ok(nguoi(y), 'falsifier: đống trống thì không vẽ người');
});

test('AC-679 D-T17: trong lúc quét tick bồi vẫn chạy (cả khi đã đầy), bồi được lên phần đã dọn, không xoá hộ phía trước; xong thì giữ phần đã bồi, giờ về 0, tích tiếp', (t) => {
  dongHo(t);
  let boiSau = 0;
  for (const hat of [3, 5, 9]) {
    const x = chayTuyet({ dongHo: true, raf: true, coNut: true, hat });
    const c0 = x.thu(3000).cot; assert.equal(x.cho.size, 0, 'đầy: hết hẹn');
    x.nut.click();
    assert.equal(x.cho.size, 1, 'falsifier: quét mà tick bồi không chạy lại (đầy thì dừng)');
    let el = 0, maxI = 0;
    for (; el < 21000 && x.kh.cho.size; el += 50) {
      x.khung(1000 + el);
      if (el % 500 === 450) t.mock.timers.tick(500);
      if (!x.kh.cho.size) break;
      const c = x.thu(0).cot, ng = nguoi(x); if (!ng) break;
      const bx = ng.x + CHOI;
      for (let i = 0; i < c.length; i++) if (i * 2 > bx + 2) assert.ok(c[i] >= c0[i] - 1e-6, `falsifier: hạt ${hat}: cột ${i} trước mặt bị xoá hộ ở ${el} ms`);
      maxI = Math.max(maxI, Math.floor(bx / 2));
      if (c.slice(0, Math.max(0, Math.floor((bx - 4) / 2))).some((v) => v > 0)) boiSau++;
      assert.equal(x.cho.size, 1, 'falsifier: tick dừng trong lúc quét');
    }
    while (x.kh.cho.size) x.khung(1000 + (el += 50));
    const r = x.thu(0);
    assert.equal(r.t, 0, 'xong: giờ tích về 0 như lớp mới');
    assert.equal(x.cho.size, 1, 'xong: tích tiếp');
    assert.ok(r.cot.some((v) => v > 0), `falsifier: hạt ${hat}: phần bồi trong lúc quét bị xoá khi xong`);
    tua(t, 30_000); assert.ok(thongKe(x.thu(0).cot).m > 1, 'tích lại');
  }
  assert.ok(boiSau > 0, 'falsifier: vùng đã dọn không bồi được trong lúc quét');
});

test('AC-679 D-T19: bấm lại, SSH, co-nen, ẩn trang giữa chừng → huỷ rAF, không người, lớp mới về 0 rồi tích lại như AC-669; đổi theme/tắt tuyết/reduced-motion → gỡ lớp, huỷ rAF; không rAF → như AC-669', (t) => {
  dongHo(t);
  const giua = (x) => { x.thu(1200); x.nut.click(); for (let el = 0; el <= 2000; el += 16) x.khung(1000 + el); assert.ok(nguoi(x), 'đang quét'); };
  for (const [ten, f, nutAn] of [['bấm lại', (x) => x.nut.click(), false], ['lệnh bảng lệnh', (x) => lenhThemThat(x.doc)().find((l) => l[0] === 'Clear settled snow')[2](), false],
    ['SSH', (x) => x.doiMan('ssh'), true], ['co-nen', (x) => x.nen(true), false], ['ẩn trang', (x) => x.an(true), false]]) {
    const x = chayTuyet({ dongHo: true, raf: true, coNut: true }), d = x.dong();
    giua(x);
    const h = x.kh.huy; f(x);
    assert.ok(x.dong() && x.dong() !== d, `falsifier: ${ten}: không tạo lớp mới (không xoá tức thì như AC-669)`);
    assert.equal(x.ds('.fr-dong').length, 1);
    assert.equal(x.kh.cho.size, 0, `falsifier: ${ten}: còn rAF`); assert.ok(x.kh.huy > h, `${ten}: cancelAnimationFrame`);
    assert.ok(x.thu(0).cot.every((v) => v === 0), `falsifier: ${ten}: lớp mới còn cột > 0`);
    assert.equal(nguoi(x), null, `falsifier: ${ten}: còn hình người`);
    x.khung(9000); assert.equal(nguoi(x), null); assert.equal(x.nut.hidden, nutAn);
    if (ten === 'SSH') { x.doiMan('git'); assert.equal(x.cho.size, 1, 'rời SSH: tích lại'); }
    else if (ten === 'co-nen') { x.nen(false); assert.equal(x.cho.size, 1); }
    else if (ten === 'ẩn trang') { x.an(false); assert.equal(x.cho.size, 1); }
    else assert.equal(x.cho.size, 1, `${ten}: tích lại`);
    tua(t, 10_000); assert.ok(x.thu(0).cot.some((v) => v > 0), `${ten}: tích lại`);
  }
  for (const [ten, o] of [['Calm', { lop: ['jig-tuyet-dong', 'jig-calm'] }], ['Midnight', { theme: 'midnight' }], ['Storm', { troi: 'storm' }], ['tắt tuyết', { lop: ['jig-tuyet-dong', 'jig-tuyet-tat'] }], ['snow_dong tắt', { lop: [] }], ['reduced-motion', null]]) {
    const x = chayTuyet({ dongHo: true, raf: true, coNut: true });
    giua(x);
    if (o) x.doi(o); else x.giamDoi(true);
    assert.equal(x.dong(), null, `${ten}: gỡ lớp`); assert.equal(x.kh.cho.size, 0, `falsifier: ${ten}: còn rAF`); assert.equal(x.cho.size, 0);
    x.khung(9000); assert.equal(x.ds('.fr-dong').length, 0);
    if (o) x.doi({}); else x.giamDoi(false);
    assert.ok(x.dong() && x.kh.cho.size === 0, `${ten} → đủ điều kiện: lớp mới, không tự quét`);
  }
  // Không có rAF: như AC-669 (lớp mới, mọi cột 0), không người
  const y = chayTuyet({ dongHo: true, coNut: true }), d = y.dong(); y.thu(1200); y.nut.click();
  assert.ok(y.dong() !== d && y.thu(0).cot.every((v) => v === 0) && nguoi(y) === null, 'falsifier: không rAF mà không xoá tức thì');
  assert.equal(y.ctx.jigQuetThu(0).quet, false, 'hook không rAF: như thường');
  // Đã bấm khi đang ở SSH/co-nen (nút ẩn ở SSH, lệnh vẫn có thể chạy lúc nền): như thường
  const z = chayTuyet({ dongHo: true, raf: true, coNut: true }), dz = z.dong(); z.thu(600); z.nen(true); z.nut.onclick();
  assert.ok(z.dong() !== dz && z.kh.cho.size === 0 && z.kh.goi === 0, 'falsifier: co-nen mà vẫn quét');
});

test('AC-679 SSH: không người, lớp đọng ẩn (visibility); resize lúc quét vẫn tiếp và xong', () => {
  const x = chayTuyet({ raf: true, coNut: true, man: 'ssh' }); x.thu(600);
  assert.equal(x.ctx.jigQuetThu(0).nguoi, false, 'falsifier: quét được ở SSH'); assert.equal(nguoi(x), null); assert.equal(x.kh.goi, 0);
  assert.ok(cssShell().includes('html[data-theme="frost"] body[data-man=ssh] .fr-dong{visibility:hidden}'));
  const y = chayTuyet({ raf: true, coNut: true }); y.thu(600); y.nut.click();
  for (let el = 0; el <= 2000; el += 16) y.khung(1000 + el);
  y.resize(800);
  for (let el = 2016; el <= 22000 && y.kh.cho.size; el += 16) y.khung(1000 + el);
  assert.equal(y.kh.cho.size, 0); assert.equal(nguoi(y), null); assert.ok(y.thu(0).cot.every((v) => v === 0), 'resize giữa chừng: xong vẫn dọn hết');
  // Khung trễ (tab vừa quay lại, rAF dồn): quá tổng + 1 s thì xong ngay, không kéo dài (AC-680 D-T23)
  const z = chayTuyet({ raf: true, coNut: true }); z.thu(600); z.nut.click(); z.khung(1000); z.khung(1000 + 21_500);
  assert.equal(z.kh.cho.size, 0, 'falsifier: rAF quá tổng + 1 s'); assert.equal(nguoi(z), null);
});

// ── AC-680 (D-T22, D-T23): tốc độ quét theo độ cao tuyết lúc bấm. Mỗi đoạn 2 px mất (2/240)·(1 + h/8) s; tổng = clamp(Σ, 3 s, 20 s), co/giãn đều; rAF ≤ tổng + 1 s.
// QA Chromium (rAF thật): docs/prds/prd-jig-frost-tuyet-dong-2026-12-15/qa/ac-680.md
// Lái tay từng 16 ms, trả giờ (ms) lúc x người lần đầu ≥ mỗi mốc px; kiểm x không lùi
function moc(x, mocs, tong) {
  const ra = mocs.map(() => null); let truoc = -Infinity;
  for (let ms = 0; ; ms += 16) {
    assert.ok(ms <= tong + 1000, `falsifier: còn người sau tổng + 1 s (${ms} ms, tổng ${tong})`);
    const r = x.quet(Math.min(ms, tong));
    if (!r.nguoi) { mocs.forEach((_, k) => { if (ra[k] === null) ra[k] = Math.min(ms, tong); }); return ra; }
    assert.ok(r.x >= truoc, `falsifier: x lùi ở ${ms} ms (${r.x} < ${truoc})`); truoc = r.x;
    mocs.forEach((p, k) => { if (ra[k] === null && r.x >= p) ra[k] = ms; });
  }
}

test('AC-680 lệch trái/phải: nửa h=24 đi chậm gấp ~4 lần nửa h=4 (> 1,5×), đúng lịch từng mốc ±1 khung; đổi phía thì đổi theo; jigQuetThu trả tong', () => {
  for (const [ten, f, cham] of [['trái cao', (i, n) => (i < n / 2 ? 24 : 4), 'trai'], ['phải cao', (i, n) => (i < n / 2 ? 4 : 24), 'phai']]) {
    const x = chayTuyet({ raf: true, coNut: true, datCot: true }); x.thu(0); x.ctx.__datCot(f);
    const c = x.thu(0).cot, L = lichMong(c, 1200);
    const r0 = x.quet(0); assert.ok(Math.abs(r0.tong - L.tong) < 1e-6, `${ten}: tong ${r0.tong} ≠ ${L.tong}`);
    assert.ok(L.tong < 20000 && L.tong > 13000, `${ten}: Σ ${L.tong}`);
    const [t0, tg, t1] = moc(x, [0, 600, 1200], L.tong), trai = tg - t0, phai = t1 - tg;
    for (const [px, t] of [[0, t0], [600, tg], [1200, t1]]) assert.ok(Math.abs(t - L.tQua(px)) <= 16, `falsifier: ${ten}: tới ${px} px lúc ${t} ms, lịch ${L.tQua(px).toFixed(0)}`);
    const [lau, nhanh] = cham === 'trai' ? [trai, phai] : [phai, trai];
    assert.ok(lau > 1.5 * nhanh, `falsifier: ${ten}: nửa cao ${lau} ms ≤ 1,5 × nửa thấp ${nhanh} ms`);
    assert.ok(Math.abs(lau / nhanh - 4 / 1.5) < .1, `${ten}: tỉ lệ ${(lau / nhanh).toFixed(2)} ≈ (1+24/8)/(1+4/8)`);
  }
  // Một đoạn h=24 riêng: 60 px/s (đoạn 2 px mất 33,3 ms); h=0: 240 px/s
  const y = chayTuyet({ raf: true, coNut: true, datCot: true, w: 1600 }); y.thu(0); y.ctx.__datCot(() => 24);
  const ty = y.quet(0).tong, Ly = lichMong(y.thu(0).cot, 1600);
  assert.ok(Math.abs(Ly.sigma - (1000 * 801 * 2 / 60 + 1000 * 19 / 240)) < 1e-6, `lịch mong: 801 cột h=24 ở 60 px/s + 19 px đuôi ở 240 px/s (${Ly.sigma})`);
  assert.ok(Math.abs(ty - 20000) < 1e-6, `h=24 rộng 1600: Σ ${Ly.sigma.toFixed(0)} > 20 s → tổng 20 s (${ty})`);
});

test('AC-680 lớp đầy (tích thật tới day) rộng 1280: tổng trong [15 s, 20 s]; 1920: chạm trần 20 s, co đều mọi cột (tỉ lệ mốc giữ như Σ)', () => {
  for (const hat of [3, 7, 11]) {
    const x = chayTuyet({ raf: true, coNut: true, w: 1280, hat }), r = x.thu(3000); assert.ok(r.day, 'đầy');
    const L = lichMong(r.cot, 1280), t = x.quet(0).tong;
    assert.ok(Math.abs(t - L.tong) < 1e-6, `hạt ${hat}: tong ${t} ≠ lịch ${L.tong}`);
    assert.ok(t >= 15000 && t <= 20000, `falsifier: hạt ${hat}: đầy 1280 tổng ${t} ms ngoài [15 s, 20 s]`);
  }
  const y = chayTuyet({ raf: true, coNut: true, w: 1920 }), r = y.thu(3000); assert.ok(r.day);
  const L = lichMong(r.cot, 1920), t = y.quet(0).tong;
  assert.ok(L.sigma > 20000, `Σ 1920 đầy ${L.sigma.toFixed(0)} > 20 s`);
  assert.equal(t, 20000, 'falsifier: vượt trần mà tổng ≠ 20 s');
  // Co đều: giờ tới giữa / tổng = Σ tới giữa / Σ (không cắt đuôi, không dồn tốc ở cuối)
  const [tg] = moc(y, [960], t), sGiua = L.tQua(960) / L.f;
  assert.ok(Math.abs(tg / t - sGiua / L.sigma) < 16 / t + 1e-9, `falsifier: không co đều (${(tg / t).toFixed(4)} vs ${(sGiua / L.sigma).toFixed(4)})`);
});

test('AC-680 lớp rỗng: tổng = max(3 s, (rộng + 21)/240 s) ở 400/700/1200/1280/1920; đi đều 240 px/s', () => {
  for (const w of [400, 699, 700, 1200, 1280, 1920]) {
    const x = chayTuyet({ raf: true, coNut: true, datCot: true, w }); x.thu(0); x.ctx.__datCot(() => 0);
    const t = x.quet(0).tong, mong = Math.max(3000, 1000 * (w + 21) / 240);
    assert.ok(Math.abs(t - mong) < 1e-6, `falsifier: rộng ${w}: rỗng tổng ${t} ≠ ${mong}`);
    const [a, b] = moc(x, [w / 4, (3 * w) / 4], t);
    const v = (w / 2) / ((b - a) / 1000), vMong = (w + 21) / (t / 1000);
    assert.ok(Math.abs(v - vMong) / vMong < .05, `rộng ${w}: ${v.toFixed(0)} px/s ≠ ${vMong.toFixed(0)}`);
  }
});

test('AC-680 rAF thật: x không lùi; hết người đúng tổng ±1 khung; khung quá 6 s vẫn đi (trần cũ bỏ); không còn rAF sau tổng + 1 s; đổi rộng giữa chừng không lệch tổng quá một khung', () => {
  const chay = (w, doi) => {
    const x = chayTuyet({ raf: true, coNut: true, w }), c = x.thu(3000).cot, L = lichMong(c, w);
    x.nut.click(); assert.equal(x.kh.cho.size, 1);
    let truoc = -Infinity, het = null, w_ = w, sau6 = false;
    const xong = chayKhung(x, (el, ng) => {
      if (!ng) { if (het === null) het = el; return; }
      if (el > 6000 && x.kh.cho.size) sau6 = true;
      assert.ok(ng.x >= truoc - 1e-9, `falsifier: x lùi ở ${el} ms (${ng.x} < ${truoc})`); truoc = ng.x;
      // Đổi rộng: lớp (và các cột) co/giãn theo tỉ lệ ⇒ mốc so x cũng co/giãn theo tỉ lệ đường đi (rộng + 21)
      if (doi && el >= doi[0] && w_ !== doi[1]) { const hd = ng.x + CHOI; x.resize(doi[1]); truoc = -2 + (hd + 2) * (doi[1] + 21) / (w_ + 21) - CHOI; w_ = doi[1]; }
    }, { han: 30000 });
    assert.ok(sau6, 'falsifier: rAF dừng ở 6 s (trần AC-679 cũ)');
    assert.ok(Math.abs(het - L.tong) <= 16, `falsifier: rộng ${w}${doi ? ' đổi ' + doi[1] : ''}: hết người lúc ${het} ms, tổng ${L.tong.toFixed(0)}`);
    assert.ok(xong <= L.tong + 1000, `falsifier: rAF lúc ${xong} ms > tổng + 1 s`);
    assert.equal(x.kh.cho.size, 0, 'falsifier: còn rAF');
    assert.ok(x.thu(0).cot.every((v) => v === 0), 'dọn hết');
    return L.tong;
  };
  chay(1280); chay(1920);
  chay(1280, [4000, 800]); chay(1280, [4000, 1800]); chay(1920, [12000, 1000]);
  // Khung trễ: nhảy từ 0 tới đúng tổng + 1 s → xong ngay; nhảy tới tổng + 0,9 s → cũng xong (đã quá tổng), không xin thêm khung
  for (const tre of [900, 1000, 5000]) {
    const z = chayTuyet({ raf: true, coNut: true, w: 1280 }), t = lichMong(z.thu(3000).cot, 1280).tong;
    z.nut.click(); z.khung(1000); assert.equal(z.kh.cho.size, 1); z.khung(1000 + t + tre);
    assert.equal(z.kh.cho.size, 0, `falsifier: trễ ${tre}: còn rAF sau tổng`); assert.equal(nguoi(z), null);
    assert.ok(z.thu(0).cot.every((v) => v === 0));
  }
  // Mã: trần rAF là tổng + 1 s của vòng, không còn hằng 5 s/6 s
  const q = doanQuet().replace(/\/\/.*$/gm, '');
  assert.ok(!/\b(5000|6000)\b/.test(q), 'falsifier: còn hằng 5 s/6 s trong đoạn quét');
  assert.ok(/V0 = 240/.test(q) && /H0 = 8/.test(q) && /TONG_MIN = 3000/.test(q) && /TONG_MAX = 20000/.test(q) && /TRE = 1000/.test(q), 'hằng D-T22/D-T23');
});

test('AC-680 chân bước theo quãng đường, chổi lắc theo giờ, biên độ lớn hơn ở đống cao; bất biến AC-679 (bồi sau lưng, không lở qua ranh) giữ', () => {
  const k = doanQuet();
  assert.ok(/Math\.sin\(q\.d \/ 27\)/.test(k), 'chân theo quãng q.d');
  assert.ok(/\(1\.2 \+ 1\.8 \* Math\.min\(1, q\.hd \/ CAO\)\) \* Math\.sin\(q\.t \/ 55\)/.test(k), 'chổi theo giờ, biên độ theo h');
  // Đo thật trên hình: đầu chổi (fillRect rộng 5, cao 3) lệch khỏi q.x — đống 24 lắc rộng hơn đống 4
  const bien = (h) => {
    const x = chayTuyet({ raf: true, coNut: true, datCot: true }); x.thu(0); x.ctx.__datCot(() => h);
    let max = 0; const t = x.quet(0).tong;
    for (let ms = 0; ms < t * .5; ms += 7) { const r = x.quet(ms); const b = x.ve.filter((l) => l[0] === 'fillRect' && l[3] === 5 && l[4] === 3).at(-1); if (b) max = Math.max(max, Math.abs(b[1] + 2.5 - r.x)); }
    return max;
  };
  const b24 = bien(24), b4 = bien(4);
  assert.ok(b24 > b4 + .8, `falsifier: biên độ chổi ở đống cao (${b24.toFixed(2)}) không lớn hơn đống thấp (${b4.toFixed(2)})`);
  // Chân: hai chân lệch nhau theo quãng — đứng yên giờ (lùi giờ bị bỏ) thì chân không đổi
  assert.ok(!/q\.t \/ 110/.test(k), 'falsifier: chân còn theo giờ');
});

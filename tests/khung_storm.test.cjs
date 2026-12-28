// AC-653 (PRD theme Storm 2026-12-15, D-S13, C-ST2..C-ST5): nền tảng theme Storm ở phần chung — gdSua (ui/chung.js) giữ rain/lightning/set_min/set_max,
// ui/theme-dau.js đặt data-theme gốc + data-troi, phát jig-theme khi các khoá đổi; JIG.setTheme (ui/jig.js) ở khung không có JIG_THEME.ap; storm.css (C-ST1).
// Mã thật trên vm và DOM giả, không trình duyệt, không cầu.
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

// Khối GD của chung.js (cùng mốc với tests/giao_dien.test.cjs)
function nenGd(kho = {}) {
  const C = doc_('ui/chung.js'), a = C.indexOf('const GD_KHOA='), b = C.indexOf('// FR-55, PRD §6', a);
  assert.ok(a >= 0 && b > a, 'mốc khối GD trong ui/chung.js');
  const nghe = [], ctx = { JSON, Object, Array, Number, Math, Event: class { constructor(t) { this.type = t; } }, JIG_THEME: { ds: THEMES },
    localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = v; } }, addEventListener: (t, f) => nghe.push([t, f]), dispatchEvent: (e) => nghe.filter(([t]) => t === e.type).forEach(([, f]) => f(e)) };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(C.slice(a, b), ctx);
  return { kho, x: (s) => thuong(vm.runInContext(s, ctx)) };
}

test('AC-653 gdSua giữ rain/lightning/set_min/set_max, kẹp 5–600 và đổi chỗ; gdLuu đổi khoá khác không xoá chúng', () => {
  const s = nenGd();
  const mac = s.x('gdSua({})'); assert.deepStrictEqual([mac.rain, mac.lightning, mac.set_min, mac.set_max], [true, false, 25, 60], 'mặc định');
  s.kho['jig-giao-dien'] = JSON.stringify({ ten_theme: 'storm', lightning: true, rain: false, set_min: 7 });
  s.x('gdLuu({co:110})');
  const k = JSON.parse(s.kho['jig-giao-dien']);
  assert.deepStrictEqual([k.ten_theme, k.lightning, k.rain, k.set_min, k.set_max, k.co], ['storm', true, false, 7, 60, 110], 'falsifier: gdLuu({co:110}) mất khoá');
  const g = (o) => { const r = s.x(`gdSua(${JSON.stringify(o)})`); return [r.set_min, r.set_max]; };
  assert.deepStrictEqual(g({ set_min: 1 }), [5, 60], 'set_min 1 → 5');
  assert.deepStrictEqual(g({ set_max: 9999 }), [25, 600], 'set_max kẹp 600');
  assert.deepStrictEqual(g({ set_min: 90, set_max: 30 }), [30, 90], 'min > max đổi chỗ');
  assert.deepStrictEqual(g({ set_min: 700, set_max: 1 }), [5, 600], 'kẹp rồi đổi chỗ');
  assert.deepStrictEqual(g({ set_min: '7', set_max: null }), [25, 60], 'không phải số: mặc định');
  assert.deepStrictEqual(g({ set_min: 7.6 }), [8, 60], 'làm tròn về nguyên');
  const r = s.x('gdSua({rain:"x",lightning:"true"})'); assert.deepStrictEqual([r.rain, r.lightning], [true, false], 'giá trị lạ: mặc định');
});

// ui/theme-dau.js trên html giả
function chayDau(g, giam = false) {
  const src = doc_('ui/theme-dau.js').replaceAll('__THEMES__', JSON.stringify(THEMES));
  const k = { 'jig-giao-dien': JSON.stringify(g) }, ev = {}, phat = [], hen = [], lop = new Set(), attr = { 'data-theme': 'midnight' };
  const html = { getAttribute: (a) => attr[a] ?? null, setAttribute: (a, v) => { attr[a] = String(v); }, removeAttribute: (a) => { delete attr[a]; },
    classList: { add: (c) => lop.add(c), remove: (c) => lop.delete(c), toggle: (c, b) => (b ? lop.add(c) : lop.delete(c)), contains: (c) => lop.has(c) } };
  const W = { localStorage: { getItem: (x) => k[x] ?? null }, matchMedia: () => ({ matches: giam }), addEventListener: (t, f) => { (ev[t] ||= []).push(f); },
    dispatchEvent: (e) => { phat.push(e.detail); }, setTimeout: (f, ms) => { hen.push([f, ms]); return hen.length; }, clearTimeout: () => {} };
  vm.runInNewContext(src, { window: W, document: { documentElement: html, hidden: false, head: { appendChild() {} }, createElement: () => ({}) },
    setTimeout: W.setTimeout, clearTimeout: W.clearTimeout, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o.detail; } }, JSON, Array });
  const doi = (moi) => { k['jig-giao-dien'] = JSON.stringify(moi); ev.storage.forEach((f) => f({ key: 'jig-giao-dien' })); };
  return { attr, lop, phat, doi, W };
}

test('AC-653 theme-dau: storm → data-theme frost + data-troi storm, frost/midnight không data-troi; Frost↔Storm không bật jig-doi-theme; đổi rain/lightning/set_min (storage) phát jig-theme đủ khoá', () => {
  let x = chayDau({ ten_theme: 'storm' });
  assert.deepStrictEqual([x.attr['data-theme'], x.attr['data-troi']], ['frost', 'storm'], 'lúc nạp');
  assert.deepStrictEqual(x.phat, [], 'lúc nạp không phát');
  assert.deepStrictEqual(THEMES.map((t) => x.W.JIG_THEME.goc(t)), ['midnight', 'frost', 'frost'], 'C-ST2 JIG_THEME.goc');
  assert.ok(!x.lop.has('jig-mua-tat') && !x.lop.has('jig-set'), 'mặc định: mưa bật, sét tắt');
  x.doi({ ten_theme: 'frost' });
  assert.equal(x.attr['data-theme'], 'frost'); assert.ok(!('data-troi' in x.attr), 'frost không có data-troi'); assert.ok(!x.lop.has('jig-doi-theme'), 'Frost ← Storm: không chuyển mượt');
  assert.deepStrictEqual([x.phat.at(-1).theme, x.phat.at(-1).goc, x.phat.at(-1).doi], ['frost', 'frost', false]);
  x.doi({ ten_theme: 'storm' });
  assert.equal(x.attr['data-troi'], 'storm'); assert.ok(!x.lop.has('jig-doi-theme'), 'Frost → Storm: không chuyển mượt');
  const d = x.phat.at(-1);
  assert.deepStrictEqual({ theme: d.theme, goc: d.goc, snow: d.snow, rain: d.rain, lightning: d.lightning, set_min: d.set_min, set_max: d.set_max, motion: d.motion, doi: d.doi },
    { theme: 'storm', goc: 'frost', snow: true, rain: true, lightning: false, set_min: 25, set_max: 60, motion: 'full', doi: false }, 'C-ST4 detail đủ khoá');
  assert.deepStrictEqual(Object.keys(d), ['theme', 'goc', 'snow', 'snow_dong', 'rain', 'lightning', 'set_min', 'set_max', 'motion', 'doi'], 'AC-660: mọi khoá liệt kê được');
  let n = x.phat.length;
  x.doi({ ten_theme: 'storm', rain: false }); assert.equal(x.phat.length, ++n, 'đổi rain: phát'); assert.ok(x.lop.has('jig-mua-tat')); assert.equal(x.phat.at(-1).rain, false);
  x.doi({ ten_theme: 'storm', rain: false, lightning: true }); assert.equal(x.phat.length, ++n, 'đổi lightning: phát'); assert.ok(x.lop.has('jig-set'));
  x.doi({ ten_theme: 'storm', rain: false, lightning: true, set_min: 7 }); assert.equal(x.phat.length, ++n, 'đổi set_min: phát'); assert.equal(x.phat.at(-1).set_min, 7);
  x.doi({ ten_theme: 'storm', rain: false, lightning: true, set_min: 7, set_max: 3 }); assert.equal(x.phat.length, ++n, 'đổi set_max: phát');
  assert.deepStrictEqual([x.phat.at(-1).set_min, x.phat.at(-1).set_max], [5, 7], 'kẹp rồi đổi chỗ như gdSua');
  x.doi({ ten_theme: 'storm', rain: false, lightning: true, set_min: 7, set_max: 3 }); assert.equal(x.phat.length, n, 'không đổi gì: không phát lại');
  x.doi({ ten_theme: 'midnight' });
  assert.equal(x.attr['data-theme'], 'midnight'); assert.ok(!('data-troi' in x.attr), 'midnight không có data-troi'); assert.ok(x.lop.has('jig-doi-theme'), 'Storm → Midnight: chuyển mượt');
  assert.ok(!x.lop.has('jig-mua-tat') && !x.lop.has('jig-set'), 'lớp theo khoá đã lưu (khoá mặc định)');
  x = chayDau({ ten_theme: 'midnight' }); assert.ok(!('data-troi' in x.attr)); x.doi({ ten_theme: 'storm' }); assert.ok(x.lop.has('jig-doi-theme'), 'Midnight → Storm: chuyển mượt');
});

test('AC-653 setTheme storm không JIG_THEME (khung không có ap): data-theme theo gốc + data-troi, detail có goc; về frost gỡ data-troi', async () => {
  const nghe = {}, doc = taoDom({ tuTao: false }), kho = {};
  doc.readyState = 'complete'; doc.hidden = false;
  globalThis.window = { document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener() {},
    dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1180, innerHeight: 760, location: { hash: '#jenkins', reload() {} },
    history: { replaceState() {} }, navigator: {}, console: { error() {} } };
  window.top = window;
  const M = await import(path.join(G, 'ui/jig.js'));
  const h = doc.documentElement, ds = [];
  (nghe['jig-theme'] ||= []).push((e) => ds.push(e.detail));
  window.JIG_THEME = { ds: THEMES };  // không có ap, không có goc: dùng bảng dự phòng
  kho['jig-giao-dien'] = JSON.stringify({ co: 110, lightning: true, set_min: 900 });
  assert.equal(M.JIG.setTheme('storm'), true);
  assert.deepStrictEqual([h.getAttribute('data-theme'), h.getAttribute('data-troi')], ['frost', 'storm']);
  assert.equal(JSON.parse(kho['jig-giao-dien']).ten_theme, 'storm', 'lưu id storm, không lưu gốc');
  const d = ds.at(-1); assert.deepStrictEqual([d.theme, d.goc, d.lightning, d.rain, d.set_min, d.set_max], ['storm', 'frost', true, true, 60, 600]);
  assert.deepStrictEqual(thuong(d), { theme: 'storm', goc: 'frost', snow: true, snow_dong: false, rain: true, lightning: true, set_min: 60, set_max: 600, motion: 'full', doi: true }, 'AC-660: JSON của detail (nhánh dự phòng) đủ khoá');
  assert.equal(M.JIG.setTheme('frost'), true);
  assert.equal(h.getAttribute('data-theme'), 'frost'); assert.ok(!h.getAttribute('data-troi'), 'frost: gỡ data-troi');
  window.JIG_THEME = { ds: THEMES, goc: (id) => (id === 'storm' ? 'frost' : id) };  // có goc: dùng nó
  assert.equal(M.JIG.setTheme('storm'), true); assert.equal(h.getAttribute('data-troi'), 'storm');
  assert.equal(M.JIG.setTheme('midnight'), true); assert.deepStrictEqual([h.getAttribute('data-theme'), h.getAttribute('data-troi') || null], ['midnight', null]);
});

test('AC-653 storm.css (C-ST1) và shell: token --st-* dưới bộ chọn phẩy, không khối token màu; Storm không có tuyết', () => {
  const st = doc_('ui/theme/storm.css'), khong = st.replace(/\/\*[\s\S]*?\*\//g, '');
  const m = /html\[data-theme="frost"\]\[data-troi="storm"\],\s*html\[data-theme="storm"\]\s*\{([^}]*)\}/.exec(khong);
  assert.ok(m, 'bộ chọn phẩy của C-ST1');
  const khoa = [...m[1].matchAll(/(--[\w-]+)\s*:/g)].map((x) => x[1]).sort();
  assert.deepStrictEqual(khoa, ['--st-bolt', '--st-flash', '--st-rain'], 'chỉ token trang trí --st-*');
  assert.ok(!/--(bg|surface|ink|accent|line|tm-|t-)[\w-]*\s*:/.test(khong), 'không khai token màu (bảng màu = Frost)');
  assert.match(khong, /html\[data-troi="storm"\] \.fr-tuyet \{ display: none; \}/, 'phòng thủ tuyết');
  assert.ok(doc_('shell.html').includes("h.dataset.theme === 'frost' && !h.dataset.troi &&"), 'shell không tạo .fr-tuyet ở theme phái sinh');
});

// AC-654 (FR-303): Storm dùng lại nguyên bảng màu và hình học Frost — mọi màn chỉ thấy data-theme="frost", không màn nào phải sửa.
// Đo: theme-dau thật cho ten_theme storm → data-theme frost; laFrost của ui/jig.js (qua brandTheo) đúng như Frost; không tệp màn nào rẽ nhánh theo 'storm'.
function cayTep(goc, loc) {
  const ra = [];
  for (const e of fs.readdirSync(path.join(G, goc), { withFileTypes: true })) {
    const p = path.join(goc, e.name);
    if (e.isDirectory()) { if (!['node_modules', 'tests', 'vendor'].includes(e.name)) ra.push(...cayTep(p, loc)); } else if (loc(p)) ra.push(p);
  }
  return ra;
}

test('AC-654 storm dùng token frost: data-theme frost, laFrost đúng (rail icon nét như Frost), /ssh/tach và mọi màn chỉ khoá theo frost', async () => {
  // 1. theme-dau (chèn mọi trang: shell, iframe màn, /ssh/tach, cửa sổ phụ — cau/pages.py HEAD_JS) với rain/lightning tắt
  const x = chayDau({ ten_theme: 'storm', rain: false, lightning: false });
  assert.equal(x.attr['data-theme'], 'frost', 'falsifier: Storm đặt data-theme khác frost → --bg của shell/iframe khác Frost');
  assert.ok(x.lop.has('jig-mua-tat') && !x.lop.has('jig-set'), 'rain/lightning tắt');
  assert.match(doc_('cau/pages.py'), /HEAD_JS = "<script>" \+ \(config\.UI_DEV \/ "theme-dau\.js"\)/, 'theme-dau chèn mọi trang (gồm /ssh/tach)');

  // 2. ui/jig.js: laFrost (đọc dataset.theme) → brandTheo ra icon nét, giống hệt Frost
  const doc = taoDom({ tuTao: false }), kho = {};
  doc.readyState = 'complete'; doc.hidden = false;
  if (!globalThis.window) {
    const nghe = {};
    globalThis.window = { addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener() {}, dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; },
      CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } }, innerWidth: 1180, innerHeight: 760, location: { hash: '#jenkins', reload() {} },
      history: { replaceState() {} }, navigator: {}, console: { error() {} } };
    window.top = window;
  }
  window.document = doc;
  window.localStorage = { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } };
  const h = doc.documentElement, dat = h.setAttribute.bind(h);
  h.setAttribute = (k, v) => { dat(k, v); if (k.startsWith('data-')) h.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(v); };  // như trình duyệt
  h.removeAttribute = (k) => { h.attrs.delete(k); if (k.startsWith('data-')) delete h.dataset[k.slice(5)]; };
  const M = await import(path.join(G, 'ui/jig.js'));
  window.JIG_THEME = { ds: THEMES, goc: (id) => (id === 'storm' ? 'frost' : id) };
  const ten = Object.keys(M.FROST_ICO), ve = () => ten.map((n) => String(M.brandTheo(n, 22)));
  assert.equal(M.JIG.setTheme('frost'), true); const fr = ve();
  assert.equal(M.JIG.setTheme('storm'), true);
  assert.deepStrictEqual([h.dataset.theme, h.dataset.troi], ['frost', 'storm']);
  const st = ve();
  assert.deepStrictEqual(st, fr, 'falsifier: rail/huy hiệu ở Storm khác Frost');
  assert.ok(st.every((s) => !/class="ico brand/.test(s)), 'falsifier: rail vẽ logo hãng thay icon nét (laFrost sai ở Storm)');
  assert.equal(M.JIG.setTheme('midnight'), true); assert.ok(ve().some((s) => /brand/.test(s)), 'đối chứng: Midnight vẽ logo hãng');

  // 3. Không màn nào phải sửa: tệp màn (trừ thẻ chọn theme ở Setup) và CSS chung không rẽ nhánh theo storm/data-troi; /ssh/tach khoá theo frost
  const lech = cayTep('man', (p) => /\.(css|js|html)$/.test(p) && !p.startsWith(path.join('man', 'setup')))
    .concat(cayTep('ui', (p) => /\.css$/.test(p) && !['storm.css', 'lunar.css'].some((f) => p.endsWith(path.join('theme', f)))))  // tệp của chính theme phái sinh (Lunar: PRD 2026-12-23, D-L2)
    .filter((p) => /storm|lunar|data-troi|dataset\.troi/.test(doc_(p)));
  assert.deepStrictEqual(lech, [], 'falsifier: một màn/CSS chung có luật riêng cho Storm');
  assert.match(doc_('man/ssh/trang/tach/tach.css'), /html\[data-theme="frost"\] \.sh-tach-dau/, '/ssh/tach theo bảng màu Frost');
  const khong = doc_('ui/theme/storm.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');  // khung hình 0%/100% không phải bộ chọn
  for (const m of khong.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    const bc = m[1].trim(); if (bc.startsWith('@')) continue;
    assert.ok(bc.split(',').every((s) => /data-troi="storm"|data-theme="storm"/.test(s)), `storm.css chỉ chạm trang có data-troi: ${bc}`);
  }
});

// AC-663: luật z 2 ở SSH của shell.html cho mưa, sét (dòng riêng, cạnh luật tuyết) được phép nâng; bỏ nó ra khi kiểm "không nâng ở màn khác".
const khongSsh = (sh) => sh.split('\n').filter((d) => !/^html\[data-theme="frost"\] body\[data-man=ssh\] \.st-mua,/.test(d)).join('\n');

// AC-656 (FR-304, D-S15, Q-S10, Q-S11): mưa Storm ở shell. Cắt khối script của shell.html theo chú thích đầu khối, chạy trên DOM giả, đếm .st-mua từng trường hợp.
function khoiMua() {
  const sh = doc_('shell.html'), a = sh.indexOf('// AC-656 (theme Storm'), b = sh.indexOf('// AC-657 (theme Storm', a);  // khối sét AC-657 đứng ngay sau, cắt riêng
  assert.ok(a >= 0 && b > a, 'mốc khối mưa trong shell.html');
  return sh.slice(a, b);
}
function chayMua({ troi = null, theme = 'frost', lop = [], giam = false, man = 'jenkins' } = {}) {
  const doc = taoDom({ tuTao: false }), h = doc.documentElement, view = doc.createElement('div'), nghe = {}, mm = [];
  view.id = 'view'; doc.body.append(view); doc.body.dataset.man = man;
  const dat = (o) => {
    h.dataset.theme = o.theme; if (o.troi) h.dataset.troi = o.troi; else delete h.dataset.troi;
    for (const c of ['jig-calm', 'jig-mua-tat', 'jig-tuyet-tat']) h.classList.toggle(c, o.lop.includes(c));
  };
  const tt = { giam };
  dat({ troi, theme, lop });
  const ctx = { document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); },
    matchMedia: () => ({ get matches() { return tt.giam; }, addEventListener: (t, f) => { if (t === 'change') mm.push(f); } }) };
  vm.runInNewContext(khoiMua(), ctx);
  const so = () => doc.querySelectorAll('.st-mua').length;
  const doi = (o) => { dat({ troi: null, theme: 'frost', lop: [], ...o }); (nghe['jig-theme'] || []).forEach((f) => f({ detail: {} })); };
  const giamDoi = (b) => { tt.giam = b; mm.forEach((f) => f({ matches: b })); };
  return { doc, view, so, doi, giamDoi };
}

test('AC-656 mưa: đúng một .st-mua (aria-hidden, ba <i> xa|giua|gan) trong #view khi storm+rain+Full+không reduced-motion; mất điều kiện gỡ ngay, không tải lại', () => {
  const x = chayMua({ troi: 'storm' });
  assert.equal(x.so(), 1, 'Storm + rain mặc định: có mưa');
  const m = x.doc.querySelector('.st-mua');
  assert.equal(m.parentNode, x.view, 'nằm trong #view');
  assert.equal(m.getAttribute('aria-hidden'), 'true');
  assert.deepStrictEqual(m.children.map((i) => [i.tagName, i.getAttribute('class')]), [['I', 'xa'], ['I', 'giua'], ['I', 'gan']]);
  x.doi({ troi: 'storm', lop: ['jig-calm'] }); assert.equal(x.so(), 0, 'falsifier: Calm vẫn mưa');
  x.doi({ troi: 'storm' }); assert.equal(x.so(), 1, 'Calm → Full: mưa lại');
  x.doi({ troi: 'storm', lop: ['jig-mua-tat'] }); assert.equal(x.so(), 0, 'rain tắt: gỡ');
  x.doi({ troi: 'storm', lop: ['jig-tuyet-tat'] }); assert.equal(x.so(), 1, 'snow tắt không liên quan mưa');
  x.giamDoi(true); assert.equal(x.so(), 0, 'hệ thống bật reduced-motion (matchMedia change): gỡ');
  x.giamDoi(false); assert.equal(x.so(), 1, 'tắt reduced-motion: mưa lại');
  x.doi({ theme: 'frost' }); assert.equal(x.so(), 0, 'falsifier: Frost (snow:true) có .st-mua');
  x.doi({ theme: 'midnight' }); assert.equal(x.so(), 0, 'falsifier: Midnight có .st-mua');
  for (let i = 0; i < 10; i++) { x.doi({ troi: 'storm' }); x.doi({ troi: 'storm' }); x.doi({ troi: 'storm', lop: i % 2 ? ['jig-calm'] : ['jig-mua-tat'] }); x.doi({ troi: 'storm' }); }
  assert.equal(x.so(), 1, 'falsifier: bật/tắt 10 lần có hơn một .st-mua');
  // Lúc nạp: không đủ điều kiện thì không tạo
  assert.equal(chayMua({ troi: 'storm', giam: true }).so(), 0, 'nạp khi reduced-motion');
  assert.equal(chayMua({ troi: 'storm', lop: ['jig-calm'] }).so(), 0, 'nạp khi Calm');
  assert.equal(chayMua({ theme: 'frost' }).so(), 0, 'nạp ở Frost');
  assert.equal(chayMua({ theme: 'midnight' }).so(), 0, 'nạp ở Midnight');
  assert.equal(chayMua({ troi: 'storm', man: 'ssh' }).so(), 1, 'SSH: mưa vẫn có (AC-663: nổi z 2 trên terminal, luật ở shell.html)');
});

test('AC-656 storm.css mưa: z 0 dưới thẻ, pointer-events none, mask như tuyết, luật ẩn phòng thủ (SSH: AC-663); D-S15 3 lớp 24+20+12 vạch; stMua chỉ transform', () => {
  const st = doc_('ui/theme/storm.css').replace(/\/\*[\s\S]*?\*\//g, ''), sh = doc_('shell.html');
  const goc = /html\[data-theme="frost"\]\[data-troi="storm"\] \.st-mua \{([^}]*)\}/.exec(st);
  assert.ok(goc, 'luật gốc .st-mua');
  for (const k of ['position: absolute', 'inset: 0', 'z-index: 0', 'overflow: hidden', 'pointer-events: none', 'mask-image: var(--fr-snow-mask)']) assert.ok(goc[1].includes(k), 'thiếu ' + k);
  assert.match(sh, /html\[data-theme="frost"\] #view>section\.man\{position:relative;z-index:1\}/, 'thẻ (section.man) z 1 trên mưa z 0');
  const an = (/([^{}]*)\{ display: none; \}/.exec(st.slice(st.indexOf('.st-mua > .gan'))) || [])[1] || '';
  for (const k of ['html[data-troi="storm"].jig-calm .st-mua', 'html[data-troi="storm"].jig-mua-tat .st-mua', 'html:not([data-troi="storm"]) .st-mua'])
    assert.ok(an.includes(k), 'luật ẩn: ' + k);
  assert.match(st, /@media \(prefers-reduced-motion: reduce\) \{ html\[data-troi="storm"\] \.st-mua \{ display: none; \} \}/);
  assert.ok(!/\.st-mua[^{]*\{[^}]*z-index:\s*[1-9]/.test(st + khongSsh(sh)), 'falsifier: mưa nâng trên thẻ ở màn khác SSH');
  assert.ok(!/\.fr-tuyet[^{]*\.st-mua|\.st-mua[^{]*\.fr-tuyet/.test(st + sh), 'bộ chọn mưa tách khỏi .fr-tuyet');
  const lop = { xa: [24, 10, '.48', '1.6s'], giua: [20, 14, '.72', '1.1s'], gan: [12, 20, '1', '.8s'] };
  let tong = 0;
  for (const [t, [n, cao, op, chu]] of Object.entries(lop)) {
    const r = new RegExp(`\\.st-mua > \\.${t} \\{([^}]*)\\}`).exec(st); assert.ok(r, 'lớp ' + t);
    const bong = r[1].split('box-shadow:')[1].split(',').map((s) => s.trim().replace(/;$/, '').trim());
    assert.ok(bong.every((b) => /^-?[\d.]+vw -?[\d.]+vh var\(--st-rain\)$/.test(b)), 'vạch màu --st-rain: ' + t);
    const x = [...new Set(bong.map((b) => b.split(' ')[0]))];
    assert.equal(x.length, n, `${t}: ${n} vạch`); assert.equal(bong.length, 3 * n, `${t}: mỗi vạch ba bản cách 100vh`);
    for (const v of x) {
      const y = bong.filter((b) => b.startsWith(v + ' ')).map((b) => parseFloat(b.split(' ')[1])).sort((p, q) => p - q);
      assert.ok(Math.abs(y[1] - y[0] - 100) < 0.11 && Math.abs(y[2] - y[1] - 100) < 0.11, `${t} ${v}: bản cách 100vh`);
    }
    assert.ok(r[1].includes(`height: ${cao}px`) && r[1].includes(`opacity: ${op}`) && r[1].includes(`--st-t: ${chu}`), `${t}: dài ${cao}px, opacity ${op}, chu kỳ ${chu}`);
    tong += n;
  }
  assert.equal(tong, 56, 'D-S15: 56 vạch');
  assert.match(st, /\.st-mua > i \{[^}]*width: 1px;[^}]*animation: stMua var\(--st-t\) linear infinite;/);
  const kf = /@keyframes stMua \{([\s\S]*?)\n  \}/.exec(st); assert.ok(kf, 'keyframe stMua');
  const kh = [...kf[1].matchAll(/\{([^}]*)\}/g)].map((m) => m[1].trim());
  assert.ok(kh.length === 2 && kh.every((k) => /^transform: rotate\(12deg\) translate3d\(0, [\d]+v?h?, 0\);$/.test(k.replace('0vh', '0'))), 'stMua chỉ transform, xiên 12°: ' + kh);
  assert.ok(kh[1].includes('100vh'));
});

// AC-657 (FR-305, D-S5): sét Storm ở shell. Cắt khối từ mốc AC-657 tới const hashMan, chạy trên DOM giả với t.mock.timers; setTimeout/clearTimeout bọc để đếm hẹn đang chờ.
function khoiSet() {
  const sh = doc_('shell.html'), a = sh.indexOf('// AC-657 (theme Storm'), b = sh.indexOf('// Theme Lunar New Year', a);  // khối Tết đứng ngay sau, kiểm ở tests/khung_lunar.test.cjs
  assert.ok(a >= 0 && b > a, 'mốc khối sét trong shell.html');
  return sh.slice(a, b);
}
function chaySet(t, { troi = 'storm', theme = 'frost', lop = ['jig-set'], giam = false, an = false, gd = { set_min: 25, set_max: 60 }, rnd = 0.5, shell = false } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  const doc = taoDom({ tuTao: false }), h = doc.documentElement, view = doc.createElement('div'), nghe = {}, mm = [], cho = new Set(), hen = [];
  view.id = 'view'; doc.body.append(view); doc.body.dataset.man = 'jenkins'; doc.hidden = an;
  doc.createElementNS = (ns, ten) => { assert.equal(ns, 'http://www.w3.org/2000/svg'); return doc.createElement(ten); };
  const dat = (o) => {
    h.dataset.theme = o.theme; if (o.troi) h.dataset.troi = o.troi; else delete h.dataset.troi;
    for (const c of ['jig-calm', 'jig-set', 'jig-mua-tat', 'jig-tuyet-tat']) h.classList.toggle(c, o.lop.includes(c));
  };
  const tt = { giam, rnd, gd };
  dat({ troi, theme, lop });
  const M = Object.create(Math); M.random = () => tt.rnd;
  const ctx = { document: doc, Math: M, gdDoc: () => ({ ...tt.gd }), addEventListener: (k, f) => { (nghe[k] ||= []).push(f); },
    setTimeout: (f, ms) => { const id = setTimeout(() => { cho.delete(id); f(); }, ms); cho.add(id); hen.push(ms); return id; },
    clearTimeout: (id) => { cho.delete(id); clearTimeout(id); },
    matchMedia: () => ({ get matches() { return tt.giam; }, addEventListener: (k, f) => { if (k === 'change') mm.push(f); } }) };
  if (shell) { delete ctx.gdDoc; ctx.JIG_THEME = { doc: () => ({ ...tt.gd }) }; }  // AC-658: shell thật không có gdDoc (không nạp chung.js)
  ctx.window = ctx; ctx.Date = Date;  // AC-658: hook window.jigSetThu, Date giả theo mock timers
  vm.runInNewContext(khoiSet(), ctx);
  const so = () => doc.querySelectorAll('.st-set').length;
  const cu = () => doc.querySelectorAll('.st-set > .cu').length;
  const doi = (o, detail = {}) => { dat({ troi: 'storm', theme: 'frost', lop: ['jig-set'], ...o }); (nghe['jig-theme'] || []).forEach((f) => f({ detail })); };
  const giamDoi = (b) => { tt.giam = b; mm.forEach((f) => f({ matches: b })); };
  const anDoi = (b) => { doc.hidden = b; (doc.nghe.visibilitychange || []).forEach((f) => f({})); };
  return { doc, view, so, cu, doi, giamDoi, anDoi, cho, hen, tt, ctx, tick: (ms) => t.mock.timers.tick(ms) };
}

test('AC-657 sét: đúng một .st-set (aria-hidden, không tabindex) khi storm+lightning+Full+không reduced-motion; mất điều kiện gỡ + huỷ hẹn ngay, không tải lại', (t) => {
  const x = chaySet(t);
  assert.equal(x.so(), 1, 'Storm + lightning: có lớp sét');
  const s = x.doc.querySelector('.st-set');
  assert.equal(s.parentNode, x.view, 'nằm trong #view');
  assert.equal(s.getAttribute('aria-hidden'), 'true'); assert.ok(!s.hasAttribute('tabindex'), 'không tabindex');
  assert.equal(x.cho.size, 1, 'một hẹn cú đang chờ');
  x.doi({ lop: ['jig-set', 'jig-calm'] }); assert.equal(x.so(), 0, 'falsifier: Calm vẫn có sét'); assert.equal(x.cho.size, 0, 'falsifier: Calm mà hẹn cú còn chờ');
  x.tick(700000); assert.equal(x.cu(), 0, 'Calm: không cú nào');
  x.doi({}); assert.equal(x.so(), 1, 'Calm → Full: sét lại'); assert.equal(x.cho.size, 1);
  x.doi({ lop: [] }); assert.equal(x.so(), 0, 'lightning tắt: gỡ'); assert.equal(x.cho.size, 0);
  x.doi({ lop: ['jig-set', 'jig-mua-tat', 'jig-tuyet-tat'] }); assert.equal(x.so(), 1, 'rain/snow tắt không liên quan sét');
  x.giamDoi(true); assert.equal(x.so(), 0, 'reduced-motion lúc chạy: gỡ'); assert.equal(x.cho.size, 0);
  x.giamDoi(false); assert.equal(x.so(), 1); assert.equal(x.cho.size, 1);
  x.doi({ troi: null }); assert.equal(x.so(), 0, 'falsifier: Frost có .st-set'); assert.equal(x.cho.size, 0);
  x.doi({ troi: null, theme: 'midnight' }); assert.equal(x.so(), 0, 'falsifier: Midnight có .st-set'); assert.equal(x.cho.size, 0);
  for (let i = 0; i < 10; i++) { x.doi({}); x.doi({}); x.doi({ lop: i % 2 ? ['jig-set', 'jig-calm'] : [] }); x.doi({}); }
  assert.equal(x.so(), 1, 'falsifier: bật/tắt 10 lần có hơn một .st-set'); assert.equal(x.cho.size, 1, 'bật/tắt 10 lần: đúng một hẹn');
  x.doi({ lop: [] }); assert.equal(x.cho.size, 0, 'falsifier: sau khi gỡ còn hẹn chờ');
  t.mock.timers.reset();
  // Lúc nạp: không đủ điều kiện thì không tạo, không hẹn
  for (const [o, ten] of [[{ giam: true }, 'reduced-motion'], [{ lop: ['jig-set', 'jig-calm'] }, 'Calm'], [{ lop: [] }, 'lightning tắt (mặc định)'], [{ troi: null }, 'Frost'], [{ troi: null, theme: 'midnight' }, 'Midnight']]) {
    const y = chaySet(t, o); assert.equal(y.so(), 0, 'nạp khi ' + ten); assert.equal(y.cho.size, 0, 'không hẹn khi ' + ten); t.mock.timers.reset();
  }
});

test('AC-657 sét: hẹn set_min + random·(set_max − set_min) giây; set_* đổi qua jig-theme thì hẹn lại ngay; trang ẩn huỷ hẹn, hiện lại hẹn lại không đánh bù', (t) => {
  const x = chaySet(t, { rnd: 0.5 });
  assert.deepStrictEqual(x.hen, [42500], '25 + .5·35 = 42.5 s (gdDoc lúc nạp)');
  x.tick(42499); assert.equal(x.cu(), 0, 'chưa tới hẹn');
  x.tick(1); assert.equal(x.cu(), 1, 'tới hẹn: một cú');
  const c = x.doc.querySelector('.st-set > .cu');
  assert.ok(c.querySelector('.chop') && c.querySelector('svg'), 'cú có lớp chớp và tia SVG');
  assert.equal(c.querySelector('svg').getAttribute('focusable'), 'false');
  assert.equal(x.cho.size, 1, 'sau cú: hẹn cú kế'); assert.equal(x.hen.length, 2);
  // Đổi set_max 600 → 6 (D-S5): hẹn lại ngay theo giá trị mới
  x.doi({}, { set_min: 5, set_max: 600 }); assert.equal(x.hen.at(-1), 302500, 'set_max 600: 5 + .5·595 s');
  x.doi({}, { set_min: 5, set_max: 6 }); assert.equal(x.hen.at(-1), 5500, 'set_max 6: hẹn lại 5.5 s');
  assert.equal(x.cho.size, 1, 'falsifier: hẹn cũ còn chờ sau khi đổi set_*');
  x.tick(5500); assert.equal(x.cu(), 1, 'cú kế theo hẹn mới (5.5 s), không chờ hẹn cũ 302.5 s');
  const n = x.hen.length; x.doi({ lop: ['jig-set', 'jig-mua-tat'] }, { set_min: 5, set_max: 6 }); assert.equal(x.hen.length, n, 'khoá khác đổi, set_* giữ: không hẹn lại');
  // Trang ẩn / hiện
  x.anDoi(true); assert.equal(x.cho.size, 0, 'trang ẩn: huỷ hẹn'); assert.equal(x.so(), 1, 'trang ẩn: giữ phần tử');
  const truoc = x.doc.querySelector('.st-set > .cu'); x.tick(600000); assert.equal(x.doc.querySelector('.st-set > .cu'), truoc, 'trang ẩn: không cú nào');
  x.anDoi(false); assert.equal(x.cho.size, 1, 'hiện lại: hẹn lại'); assert.equal(x.doc.querySelector('.st-set > .cu'), truoc, 'hiện lại: không đánh bù');
  x.anDoi(false); assert.equal(x.cho.size, 1, 'visibilitychange lặp: vẫn một hẹn');
  // Random biên: khoảng hẹn nằm trong [min, max]
  x.tt.rnd = 0; x.doi({}, { set_min: 10, set_max: 20 }); assert.equal(x.hen.at(-1), 10000);
  x.tt.rnd = 0.9999; x.doi({}, { set_min: 10, set_max: 21 }); assert.ok(x.hen.at(-1) <= 21000 && x.hen.at(-1) >= 10000);
  x.doi({ lop: [] }); assert.equal(x.cho.size, 0);
  t.mock.timers.reset();
  // Nạp khi trang ẩn: có phần tử, chưa hẹn; hiện lại mới hẹn
  const y = chaySet(t, { an: true }); assert.equal(y.so(), 1); assert.equal(y.cho.size, 0, 'nạp khi ẩn: không hẹn');
  y.anDoi(false); assert.equal(y.cho.size, 1);
  t.mock.timers.reset();
});

test('AC-657 storm.css sét: z 0 dưới thẻ, pointer-events none, ẩn ở Calm/không jig-set/reduced-motion (SSH: AC-663); tách khỏi .fr-tuyet; stSet chỉ opacity', () => {
  const st = doc_('ui/theme/storm.css').replace(/\/\*[\s\S]*?\*\//g, ''), sh = doc_('shell.html');
  const goc = /html\[data-theme="frost"\]\[data-troi="storm"\] \.st-set \{([^}]*)\}/.exec(st);
  assert.ok(goc, 'luật gốc .st-set');
  for (const k of ['position: absolute', 'inset: 0', 'z-index: 0', 'overflow: hidden', 'pointer-events: none']) assert.ok(goc[1].includes(k), 'thiếu ' + k);
  const an = (/([^{}]*)\{ display: none; \}/.exec(st.slice(st.indexOf('.st-set svg'))) || [])[1] || '';
  for (const k of ['html[data-troi="storm"].jig-calm .st-set', 'html[data-troi="storm"]:not(.jig-set) .st-set', 'html:not([data-troi="storm"]) .st-set'])
    assert.ok(an.includes(k), 'luật ẩn: ' + k);
  assert.match(st, /@media \(prefers-reduced-motion: reduce\) \{ html\[data-troi="storm"\] \.st-set \{ display: none; \} \}/);
  assert.ok(!/\.st-set[^{]*\{[^}]*z-index:\s*[1-9]/.test(st + khongSsh(sh)), 'falsifier: sét nâng trên thẻ ở màn khác SSH');
  assert.ok(!/\.fr-tuyet[^{]*\.st-set|\.st-set[^{]*\.fr-tuyet/.test(st + sh), 'bộ chọn sét tách khỏi .fr-tuyet');
  assert.match(st, /\.st-set \.chop \{[^}]*background: var\(--st-flash\);[^}]*opacity: \.12;/);
  assert.match(st, /\.st-set svg \{[^}]*stroke: var\(--st-bolt\);[^}]*stroke-opacity: \.35;[^}]*stroke-width: 1\.5px;/);
  assert.match(st, /\.st-set > \.cu \{[^}]*animation: stSet 2\.2s ease-out 1 both;/);
  const kf = /@keyframes stSet \{([\s\S]*?)\n  \}/.exec(st); assert.ok(kf, 'keyframe stSet');
  const op = [...kf[1].matchAll(/\{([^}]*)\}/g)].map((m) => m[1].trim());
  assert.ok(op.every((k) => /^opacity: [\d.]+;$/.test(k)), 'stSet chỉ opacity: ' + op);
  const v = op.map((k) => parseFloat(k.split(':')[1]));
  assert.ok(v.every((a) => a >= 0 && a <= 1) && v[0] === 0 && v.at(-1) === 0, 'opacity khung 0..1, đầu cuối 0');
  const dinh = v.filter((a, i) => i > 0 && i < v.length - 1 && a > v[i - 1] && a > v[i + 1]).length;
  assert.ok(dinh <= 2, 'stSet ≤ 2 đỉnh: ' + v);
});

// AC-658 (FR-305, WCAG 2.3.1): sét an toàn. Độ sáng hiệu dụng = opacity khung stSet (trên .cu) × hằng của lớp (.chop opacity, svg stroke-opacity) — đo theo tích, không đọc thẳng keyframe.
function soSet() {
  const st = doc_('ui/theme/storm.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const kf = /@keyframes stSet \{([\s\S]*?)\n  \}/.exec(st); assert.ok(kf, 'keyframe stSet');
  const khung = [...kf[1].matchAll(/([\d.]+)%\s*\{\s*opacity:\s*([\d.]+);\s*\}/g)].map((m) => [parseFloat(m[1]) / 100, parseFloat(m[2])]);
  const hang = (re) => { const m = re.exec(st); assert.ok(m, 'hằng lớp ' + re); return parseFloat(m[1]); };
  const an = /\.st-set > \.cu \{[^}]*animation: stSet ([\d.]+)(m?s)[^;]*;/.exec(st); assert.ok(an, 'animation stSet trên .cu');
  const dai = parseFloat(an[1]) * (an[2] === 's' ? 1000 : 1);
  const lap = /\.st-set > \.cu \{[^}]*animation: stSet [^;]*\s(infinite|[2-9]\d*)(?=[\s;])[^;]*;/.test(st);  // số lần lặp là từ riêng (không bắt "2" của 2.2s)
  return { st, khung, dai, lap, chop: hang(/\.st-set \.chop \{[^}]*opacity: ([\d.]+);/), tia: hang(/\.st-set svg \{[^}]*stroke-opacity: ([\d.]+);/) };
}

test('AC-658 stSet: ≤ 2 đỉnh, mọi lần đổi chiều sáng trong 1 s đầu, một lần; tích opacity khung × hằng lớp: chớp ≤ .12, tia ≤ .35; ≤ 3 lần đổi sáng/giây', () => {
  const { khung, dai, lap, chop, tia } = soSet();
  assert.ok(khung.length >= 3 && khung[0][0] === 0 && khung.at(-1)[0] === 1, 'khung 0%..100%: ' + JSON.stringify(khung));
  assert.ok(dai > 0 && dai <= 3000, 'falsifier: một cú dài hơn 3 s (' + dai + ' ms)');
  // AC-664: cú dài 2.2 s nhưng đỉnh và lần đổi chiều sáng cuối nằm trong 1 s đầu; sau đó chỉ tắt dần (không chớp thêm)
  { const vv = khung.map((k) => k[1]); let ch = 0, cuoi = 0; for (let i = 1; i < vv.length; i++) { const c = Math.sign(vv[i] - vv[i - 1]); if (c && c !== ch) { if (ch) cuoi = khung[i - 1][0] * dai; ch = c; } }
    assert.ok(cuoi <= 1000, 'falsifier: đổi chiều sáng sau 1 s đầu (' + cuoi + ' ms)'); }
  assert.ok(!lap, 'falsifier: stSet lặp (infinite / > 1 lần)');
  const v = khung.map((k) => k[1]);
  const dinh = v.filter((a, i) => i > 0 && i < v.length - 1 && a > v[i - 1] && a >= v[i + 1]).length;
  assert.ok(dinh >= 1 && dinh <= 2, 'falsifier: > 2 đỉnh trong một cú: ' + v);
  // Đổi sáng = đoạn đơn điệu đổi chiều (lên/xuống) giữa các khung; một chớp = cặp lên + xuống. ≤ 2 chớp ⇒ ≤ 3 lần đổi chiều sáng trong cú (≤ 1 s).
  let doi = 0, chieu = 0; for (let i = 1; i < v.length; i++) { const c = Math.sign(v[i] - v[i - 1]); if (c && c !== chieu) { if (chieu) doi++; chieu = c; } }
  assert.ok(doi <= 3, 'falsifier: > 3 lần đổi sáng trong 1 s: ' + doi);
  const max = Math.max(...v);
  assert.ok(max * chop <= 0.12 + 1e-9, 'falsifier: chớp hiệu dụng ' + (max * chop).toFixed(3) + ' > .12');
  assert.ok(max * tia <= 0.35 + 1e-9, 'falsifier: tia hiệu dụng ' + (max * tia).toFixed(3) + ' > .35');
  assert.ok(chop > 0 && tia > 0, 'hằng lớp dương (còn thấy được)');
  assert.match(soSet().st, /\.st-set svg path \{ vector-effect: non-scaling-stroke; \}/, 'falsifier: tia dày hơn 1.5 px (vector-effect không kế thừa, phải đặt trên path)');
});

test('AC-658 khoảng cú: set_min + random·(set_max − set_min), random 0/0.9999 trong [min,max]·1000; thiếu → 25/60; set_min:1 (sửa tay) kẹp 5 s; > 600 kẹp 600; min > max đổi chỗ', (t) => {
  for (const [gd, lo, hi, ten] of [[{ set_min: 25, set_max: 60 }, 25, 60, '25/60'], [{}, 25, 60, 'thiếu khoá'], [{ set_min: 1, set_max: 1 }, 5, 5, 'set_min:1'],
    [{ set_min: 1, set_max: 9 }, 5, 9, 'set_min 1 kẹp 5'], [{ set_min: 700, set_max: 9000 }, 600, 600, 'kẹp 600'], [{ set_min: 40, set_max: 10 }, 10, 40, 'đổi chỗ'], [{ set_min: 'x', set_max: null }, 25, 60, 'sai kiểu']]) {
    for (const rnd of [0, 0.9999]) {
      const x = chaySet(t, { gd, rnd });
      const ms = x.hen[0];
      assert.ok(ms >= lo * 1000 && ms <= hi * 1000, `falsifier: ${ten} random ${rnd} hẹn ${ms} ms ngoài [${lo},${hi}]·1000`);
      if (rnd === 0) assert.equal(ms, lo * 1000, ten + ': random 0 = min');
      t.mock.timers.reset();
    }
  }
  // Shell thật không nạp chung.js (không gdDoc): lúc nạp đọc localStorage qua JIG_THEME.doc() (thô) và kẹp — falsifier: set_* đã lưu bị bỏ qua (25/60) hoặc set_min:1 → < 5 s
  for (const [gd, ms] of [[{ set_min: 1, set_max: 1 }, 5000], [{ set_min: 7, set_max: 9 }, 7000], [{}, 25000]]) {
    const y = chaySet(t, { gd, rnd: 0, shell: true }); assert.equal(y.hen[0], ms, 'shell không gdDoc, lưu ' + JSON.stringify(gd)); t.mock.timers.reset();
  }
  // detail jig-theme chưa kẹp (nguồn khác) cũng bị kẹp ở shell
  const x = chaySet(t, { rnd: 0 });
  x.doi({}, { set_min: 1, set_max: 2 }); assert.equal(x.hen.at(-1), 5000, 'falsifier: detail set_min 1 → cú cách < 5 s');
  let lan = 0, truoc = null, ngan = Infinity;
  for (let i = 0; i < 20; i++) { x.tick(x.hen.at(-1)); const c = x.doc.querySelector('.st-set > .cu'); if (c !== truoc) { lan++; truoc = c; } }
  for (let i = 1; i < x.hen.length; i++) ngan = Math.min(ngan, x.hen[i]);
  assert.equal(lan, 20, '20 cú theo hẹn'); assert.ok(ngan >= 5000, 'mọi khoảng ≥ 5 s: ' + ngan);
  t.mock.timers.reset();
});

test('AC-658 a11y: .st-set aria-hidden, không tabindex; svg focusable=false aria-hidden; storm.css pointer-events none, không bắt focus; trang ẩn không hẹn giờ', (t) => {
  const x = chaySet(t, { rnd: 0 });
  x.tick(25000);
  const s = x.doc.querySelector('.st-set'), all = [s, ...s.querySelectorAll('.cu, .chop, svg, path')];
  assert.equal(s.getAttribute('aria-hidden'), 'true');
  assert.ok(all.every((e) => !e.hasAttribute('tabindex')), 'falsifier: Tab dừng ở lớp sét (tabindex)');
  assert.ok(all.every((e) => !['a', 'button', 'input', 'select', 'textarea'].includes(String(e.tagName).toLowerCase())), 'không phần tử nhận focus');
  const v = s.querySelector('svg'); assert.equal(v.getAttribute('focusable'), 'false'); assert.equal(v.getAttribute('aria-hidden'), 'true');
  const { st } = soSet();
  assert.match(st, /\.st-set \{[^}]*pointer-events: none;/, 'falsifier: click nút bên dưới lúc chớp không ăn');
  assert.ok(!/\.st-set[^{]*\{[^}]*pointer-events:\s*(auto|all|visible)/.test(st + doc_('shell.html')), 'không lớp con nào bật lại pointer-events');
  x.anDoi(true); assert.equal(x.cho.size, 0, 'falsifier: trang ẩn còn hẹn giờ'); x.tick(700000); assert.equal(x.cho.size, 0);
  t.mock.timers.reset();
});

test('AC-658 window.jigSetThu(): ép một cú ngay khi .st-set có (huỷ hẹn cũ, hẹn cú kế, đúng một hẹn); không có lớp sét thì không đánh; cách cú trước < 2.2 s (AC-664) thì bỏ', (t) => {
  const x = chaySet(t, { rnd: 0.5 });
  assert.equal(typeof x.ctx.jigSetThu, 'function', 'hook window.jigSetThu');
  assert.equal(x.cu(), 0);
  assert.equal(x.ctx.jigSetThu(), true); assert.equal(x.cu(), 1, 'ép một cú ngay'); assert.equal(x.cho.size, 1, 'đúng một hẹn sau cú ép');
  const c1 = x.doc.querySelector('.st-set > .cu');
  assert.equal(x.ctx.jigSetThu(), false, 'falsifier: hai cú trong 1 s (4 chớp/giây)'); assert.equal(x.doc.querySelector('.st-set > .cu'), c1);
  x.tick(999); assert.equal(x.ctx.jigSetThu(), false);
  x.tick(1200); assert.equal(x.ctx.jigSetThu(), false, 'AC-664 falsifier: cú mới chồng cú 2.2 s đang chạy (2199 ms)');
  x.tick(1); assert.equal(x.ctx.jigSetThu(), true); assert.notEqual(x.doc.querySelector('.st-set > .cu'), c1); assert.equal(x.cho.size, 1);
  x.doi({ lop: [] }); assert.equal(x.so(), 0); x.tick(5000);
  assert.equal(x.ctx.jigSetThu(), false, 'lightning tắt: không đánh'); assert.equal(x.so(), 0); assert.equal(x.cho.size, 0, 'không đánh thì không hẹn');
  x.doi({ lop: ['jig-set', 'jig-calm'] }); assert.equal(x.ctx.jigSetThu(), false, 'Calm: không đánh');
  t.mock.timers.reset();
});

// AC-663 (người dùng 2026-12-15, đảo D-S7, D-S14, thay AC-659): màn SSH có mưa và sét như màn khác; lớp nổi z 2 trên terminal (iframe SSH nền đục che z 0) như tuyết D-F3,
// pointer-events none nên gõ, bấm vẫn vào terminal. Cú tới hạn ở SSH vẫn đánh; jigSetThu() ở SSH đánh.
test('AC-663 sét: ở SSH cú tới hạn vẫn vẽ (chớp nền .chop + tia), hẹn cú kế; jigSetThu() ở SSH trả true', (t) => {
  const x = chaySet(t, { rnd: 0 });
  x.doc.body.dataset.man = 'ssh';
  assert.equal(x.so(), 1, 'lớp vẫn có, không dựng lại khi đổi màn');
  let truoc = null;
  for (let i = 0; i < 3; i++) {
    x.tick(x.hen.at(-1));
    const c = x.doc.querySelector('.st-set > .cu');
    assert.ok(c && c !== truoc, 'falsifier: cú bị bỏ ở SSH (lần ' + (i + 1) + ')'); truoc = c;
    assert.ok(c.querySelector('.chop') && c.querySelector('svg'), 'cú ở SSH có chớp nền và tia');
    assert.equal(x.cho.size, 1, 'sau cú: đúng một hẹn');
  }
  x.tick(2200);
  assert.equal(x.ctx.jigSetThu(), true, 'falsifier: jigSetThu() ở SSH trả false'); assert.notEqual(x.doc.querySelector('.st-set > .cu'), truoc);
  t.mock.timers.reset();
});

test('AC-663 CSS: storm.css không ẩn .st-mua/.st-set ở SSH; shell.html nâng .fr-tuyet, .st-mua, .st-set lên z 2 + pointer-events none ở SSH (mỗi lớp một luật)', () => {
  const st = doc_('ui/theme/storm.css').replace(/\/\*[\s\S]*?\*\//g, ''), sh = doc_('shell.html');
  assert.ok(!/data-man=ssh/.test(st), 'falsifier: storm.css còn luật SSH (display none ẩn mưa/sét ở SSH)');
  const css = [...sh.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1].replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  const luat = [...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)].map((m) => [m[1].split(',').map((x) => x.trim()), m[2]]);
  for (const lop of ['.fr-tuyet', '.st-mua', '.st-set']) {
    const ss = luat.filter(([sel]) => sel.includes('html[data-theme="frost"] body[data-man=ssh] ' + lop));
    assert.equal(ss.length, 1, 'falsifier: thiếu (hoặc lặp) luật SSH cho ' + lop);
    const kb = Object.fromEntries(ss[0][1].split(';').filter((d) => d.trim()).map((d) => d.split(':').map((x) => x.trim())));
    assert.ok(parseInt(kb['z-index'], 10) >= 2, 'falsifier: ' + lop + ' ở SSH z-index < 2 (' + kb['z-index'] + ')');
    assert.equal(kb['pointer-events'], 'none', 'falsifier: ' + lop + ' ở SSH bắt chuột (gõ/bấm không vào terminal)');
    assert.ok(!('display' in kb), 'luật SSH không đổi display');
  }
  // Mọi luật khác của shell nhắc .st-mua/.st-set không được display none hay bật pointer-events
  assert.ok(!luat.some(([sel, b]) => sel.some((x) => /st-(mua|set)/.test(x)) && /display:\s*none|pointer-events:\s*(auto|all|visible)/.test(b)), 'falsifier: shell.html ẩn hay bật chuột cho mưa/sét');
  // section.man (iframe màn) z 1 < 2: lớp nổi trên terminal
  assert.match(sh, /html\[data-theme="frost"\] #view>section\.man\{position:relative;z-index:1\}/);
});

// AC-664 (người dùng 2026-12-15 «hiệu ứng sét làm dài ra»): tia dài hơn (đáy ≥ 88% chiều cao, trước ~60%) và hiện lâu hơn (stSet 2.2 s, trước .9 s; sáng tới 50% ≈ 1.1 s,
// trước 42% của .9 s ≈ .38 s); giữ D-S6 (WCAG 2.3.1): ≤ 3 chớp/giây, đỉnh chớp ≤ .12, tia ≤ .35.
test('AC-664: animation-duration stSet > .9 s; thời gian sáng > .9 s; tia xuống ≥ 88 (viewBox 100) và dài hơn tia cũ; ≤ 3 chớp/giây; đỉnh ≤ .12/.35', (t) => {
  const { khung, dai, chop, tia } = soSet();
  assert.ok(dai >= 1800, 'falsifier: stSet không dài hơn .9 s cũ ≥ 2 lần (' + dai + ' ms)');
  const het = khung.find((k, i) => i > 0 && k[1] === 0 && khung.slice(i).every((z) => z[1] === 0));
  assert.ok(het && het[0] * dai >= 900, 'falsifier: thời gian sáng không dài hơn ~.38 s cũ (' + (het && het[0] * dai) + ' ms)');
  // ≤ 3 chớp trong mọi cửa sổ 1 s: đỉnh của một cú + cú kế sớm nhất (jigSetThu ≥ 2.2 s, hẹn ≥ 5 s) — đỉnh trong cửa sổ trượt 1 s
  const v = khung.map((k) => k[1]), dinh = khung.filter((k, i) => i > 0 && i < v.length - 1 && v[i] > v[i - 1] && v[i] >= v[i + 1]).map((k) => k[0] * dai);
  const moc = [...dinh, ...dinh.map((d) => d + 2200)];
  assert.ok(moc.every((a) => moc.filter((b) => b >= a && b < a + 1000).length <= 3), 'falsifier: > 3 chớp trong 1 s: ' + moc);
  const max = Math.max(...v);
  assert.ok(max * chop <= 0.12 + 1e-9 && max * tia <= 0.35 + 1e-9, 'falsifier: đỉnh vượt .12/.35');
  // Tia: chạy khối sét, đo điểm cuối và chiều dài đường gấp khúc với random 0, .5, .9999
  const doDai = (d) => { const p = [...d.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => [+m[1], +m[2]]); let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return { l, y: p.at(-1)[1] }; };
  for (const rnd of [0, 0.5, 0.9999]) {
    const x = chaySet(t, { rnd }); x.tick(x.hen[0]);
    const { l, y } = doDai(x.doc.querySelector('.st-set path').getAttribute('d'));
    assert.ok(y >= 88, 'falsifier: tia dừng ở ' + y + ' (< 88, như ~60 cũ)');
    assert.ok(l > 72, 'falsifier: tia không dài hơn tia cũ (≤ 60 + 12): ' + l.toFixed(1));
    t.mock.timers.reset();
  }
});

// AC-660 (FR-305): Midnight và Frost không đổi so với mốc 09a9a18 — rain/lightning bật (mặc định của Storm) không sinh lớp, hẹn giờ hay data-troi ở hai theme đó.
// Chuỗi thật: theme-dau đặt thuộc tính/lớp html từ jig-giao-dien → đem đúng thuộc tính/lớp đó chạy khối mưa và khối sét của shell.html.
test('AC-660 frost/midnight không có lớp storm: rain:true, lightning:true → không .st-mua/.st-set/hẹn giờ/data-troi; detail JSON đủ khoá; frost.css và khung_midnight giữ mốc', (t) => {
  const BAT = { rain: true, lightning: true, set_min: 5, set_max: 5, snow: true };
  for (const ten of ['frost', 'midnight']) {
    const x = chayDau({ ten_theme: ten, ...BAT });
    assert.ok(!('data-troi' in x.attr), `falsifier: ${ten} có data-troi`); assert.equal(x.attr['data-theme'], ten);
    const lop = [...x.lop].filter((c) => ['jig-calm', 'jig-set', 'jig-mua-tat', 'jig-tuyet-tat'].includes(c));
    assert.ok(lop.includes('jig-set') && !lop.includes('jig-mua-tat'), 'đúng điều kiện: lightning bật, rain bật (lớp html theo khoá, không theo theme)');
    assert.equal(chayMua({ theme: ten, lop }).so(), 0, `falsifier: ${ten} + rain có .st-mua`);
    const y = chaySet(t, { troi: null, theme: ten, lop, gd: BAT });
    assert.equal(y.so(), 0, `falsifier: ${ten} + lightning có .st-set`); assert.equal(y.cho.size, 0, `falsifier: ${ten} + lightning có hẹn sét`);
    y.tick(700000); assert.equal(y.cu(), 0); assert.equal(y.ctx.jigSetThu(), false, `${ten}: jigSetThu không đánh`);
    t.mock.timers.reset();
  }
  // Storm → Frost/Midnight lúc chạy (storage): gỡ data-troi, detail đủ chín khoá qua JSON
  const x = chayDau({ ten_theme: 'storm', ...BAT });
  assert.equal(x.attr['data-troi'], 'storm', 'đối chứng: Storm có data-troi');
  for (const ten of ['frost', 'midnight']) {
    x.doi({ ten_theme: ten, ...BAT }); assert.ok(!('data-troi' in x.attr), `falsifier: về ${ten} còn data-troi`);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(x.phat.at(-1))), { theme: ten, goc: ten, snow: true, snow_dong: false, rain: true, lightning: true, set_min: 5, set_max: 5, motion: 'full', doi: ten === 'midnight' },
      'falsifier: JSON.stringify(detail) thiếu goc/rain/lightning/set_min/set_max');
    assert.deepStrictEqual({ ...x.phat.at(-1) }, JSON.parse(JSON.stringify(x.phat.at(-1))), 'spread đủ khoá');
  }
  // Mốc 09a9a18: frost.css không đổi; tests/khung_midnight.test.cjs chỉ đổi đúng một dòng — dòng so detail jig-theme
  const { execFileSync } = require('node:child_process');
  const git = (...a) => execFileSync('git', ['-C', G, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  try { git('rev-parse', '--verify', '-q', '09a9a18'); } catch { t.skip('không có mốc 09a9a18 trong repo'); return; }
  assert.equal(git('diff', '09a9a18', '--', 'ui/theme/frost.css'), '', 'falsifier: frost.css khác mốc');
  const df = git('diff', '-U0', '09a9a18', '--', 'tests/khung_midnight.test.cjs').split('\n').filter((l) => /^[-+](?![-+])/.test(l));
  assert.equal(df.length, 2, 'falsifier: khung_midnight đổi ngoài dòng so detail: ' + df.join(' | '));
  assert.ok(df.every((l) => l.includes("assert.deepStrictEqual(JSON.parse(JSON.stringify(x.phat)), [{ theme: 'midnight'")), 'dòng đổi là dòng so detail');
});

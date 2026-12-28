// PRD theme Lunar New Year 2026-12-23 (D-L1…D-L7, C-L1…C-L5): ui/theme-dau.js (tet, data-tet-tat, detail), gdSua (ui/chung.js) giữ tet, khối Tết của shell.html
// (lớp trang trí, nhắc nghỉ), ui/theme/lunar.css. Mã thật trên vm và DOM giả, không trình duyệt, không cầu.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom } = require('./dom_gia.cjs');

const G = path.join(__dirname, '..');
const doc_ = (f) => fs.readFileSync(path.join(G, f), 'utf8');
const thuong = (x) => JSON.parse(JSON.stringify(x));
const THEMES = ['midnight', 'frost', 'lunar', 'storm'];
const LOI = 'Làm quần quật cả năm, tết rồi, nghỉ ngơi chút đi bạn.';
const MAC = { den: true, cay: true, qua: true, phao: true, hoa: true, nut: true, nghi: true, phut: 30, loi: LOI };

function chayDau(g) {
  const src = doc_('ui/theme-dau.js').replaceAll('__THEMES__', JSON.stringify(THEMES));
  const k = { 'jig-giao-dien': JSON.stringify(g) }, ev = {}, phat = [], lop = new Set(), attr = { 'data-theme': 'midnight' };
  const html = { getAttribute: (a) => attr[a] ?? null, setAttribute: (a, v) => { attr[a] = String(v); }, removeAttribute: (a) => { delete attr[a]; },
    classList: { add: (c) => lop.add(c), remove: (c) => lop.delete(c), toggle: (c, b) => (b ? lop.add(c) : lop.delete(c)), contains: (c) => lop.has(c) } };
  const W = { localStorage: { getItem: (x) => k[x] ?? null }, matchMedia: () => ({ matches: false }), addEventListener: (t, f) => { (ev[t] ||= []).push(f); }, dispatchEvent: (e) => { phat.push(e.detail); } };
  vm.runInNewContext(src, { window: W, document: { documentElement: html, hidden: false, head: { appendChild() {} }, createElement: () => ({}) },
    setTimeout: () => 1, clearTimeout: () => {}, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o.detail; } }, JSON, Array });
  return { attr, lop, phat, W, doi: (moi) => { k['jig-giao-dien'] = JSON.stringify(moi); ev.storage.forEach((f) => f({ key: 'jig-giao-dien' })); } };
}

test('Lunar D-L1: lunar → data-theme frost + data-troi lunar; Frost ↔ Lunar đổi màu mượt và doi = true (bảng màu khác); Frost ↔ Storm giữ như cũ', () => {
  const x = chayDau({ ten_theme: 'lunar' });
  assert.deepStrictEqual([x.attr['data-theme'], x.attr['data-troi']], ['frost', 'lunar'], 'lúc nạp');
  assert.ok(!x.lop.has('jig-doi-theme'), 'lúc nạp không chuyển mượt');
  x.doi({ ten_theme: 'frost' });
  assert.ok(!('data-troi' in x.attr)); assert.equal(x.phat.at(-1).doi, true, 'falsifier: terminal và màn không biết bảng màu đổi'); assert.ok(x.lop.has('jig-doi-theme'));
  x.lop.delete('jig-doi-theme'); x.doi({ ten_theme: 'storm' });
  assert.equal(x.phat.at(-1).doi, false); assert.ok(!x.lop.has('jig-doi-theme'), 'Frost → Storm: màu không đổi');
  x.doi({ ten_theme: 'lunar' }); assert.equal(x.phat.at(-1).doi, true, 'Storm → Lunar');
});

test('Lunar C-L2: JIG_THEME.tet điền mặc định, kẹp phút 1–240, lời ≤ 120 ký tự, giá trị lạ về mặc định', () => {
  const t = (o) => thuong(chayDau({}).W.JIG_THEME.tet(o === undefined ? undefined : { tet: o }));
  assert.deepStrictEqual(t(undefined), MAC); assert.deepStrictEqual(t('x'), MAC); assert.deepStrictEqual(t([1]), MAC);
  assert.deepStrictEqual(thuong(chayDau({}).W.JIG_THEME.tetMac), MAC);
  assert.deepStrictEqual([0, 1, 12.6, 240, 9999, '15', null].map((p) => t({ phut: p }).phut), [1, 1, 13, 240, 240, 30, 30]);
  assert.equal(t({ den: false }).den, false); assert.equal(t({ den: 'no' }).den, true);
  assert.equal(t({ loi: '   ' }).loi, LOI, 'rỗng: lời mặc định'); assert.equal(t({ loi: ' Nghỉ \n tay ' }).loi, 'Nghỉ tay');
  assert.equal([...t({ loi: '🧧'.repeat(200) }).loi].length, 120, 'cắt theo ký tự, không cắt đôi emoji');
  assert.ok(!('la' in t({ la: 1 })), 'khoá lạ bị bỏ');
});

test('Lunar C-L3, C-L4: data-tet-tat và detail.tet chỉ có ở Lunar; đổi khoá nào trong tet cũng phát; không đổi thì không phát lại', () => {
  const x = chayDau({ ten_theme: 'lunar', tet: { den: false, qua: false } });
  assert.equal(x.attr['data-tet-tat'], 'den qua');
  x.doi({ ten_theme: 'lunar', tet: { den: false } }); assert.equal(x.attr['data-tet-tat'], 'den'); assert.equal(x.phat.at(-1).tet.qua, true);
  let n = x.phat.length;
  for (const tet of [{ phut: 5 }, { phut: 5, loi: 'Uống nước' }, { phut: 5, loi: 'Uống nước', nghi: false }]) { x.doi({ ten_theme: 'lunar', tet }); assert.equal(x.phat.length, ++n, JSON.stringify(tet)); }
  x.doi({ ten_theme: 'lunar', tet: { nghi: false, loi: 'Uống nước', phut: 5 } }); assert.equal(x.phat.length, n, 'cùng giá trị: không phát');
  x.doi({ ten_theme: 'frost', tet: { den: false } });
  assert.ok(!('data-tet-tat' in x.attr), 'falsifier: theme khác vẫn mang lớp tắt của Tết'); assert.ok(!('tet' in x.phat.at(-1)));
  n = x.phat.length; x.doi({ ten_theme: 'frost', tet: { den: true } }); assert.equal(x.phat.length, n, 'Frost không quan tâm tet');
});

test('Lunar C-L1: gdLuu đổi khoá khác giữ nguyên tet; kho chưa có tet thì không thêm', () => {
  const C = doc_('ui/chung.js'), a = C.indexOf('const GD_KHOA='), b = C.indexOf('// FR-55, PRD §6', a), kho = {};
  const ctx = { JSON, Object, Array, Number, Math, Event: class {}, JIG_THEME: { ds: THEMES, tet: chayDau({}).W.JIG_THEME.tet }, localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = v; } }, addEventListener() {}, dispatchEvent() {} };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(C.slice(a, b), ctx);
  const luu = (g, x) => { kho['jig-giao-dien'] = JSON.stringify(g); vm.runInContext(`gdLuu(${JSON.stringify(x)})`, ctx); return JSON.parse(kho['jig-giao-dien']); };
  const k = luu({ ten_theme: 'lunar', tet: { phut: 45, loi: 'Uống nước', hoa: false } }, { co: 110 });
  assert.equal(k.ten_theme, 'lunar'); assert.deepStrictEqual(k.tet, { ...MAC, phut: 45, loi: 'Uống nước', hoa: false }, 'falsifier: đổi cỡ chữ làm mất tuỳ chọn Tết');
  assert.ok(!('tet' in luu({ ten_theme: 'frost' }, { co: 110 })), 'người không dùng Lunar: kho như cũ');
});

// ── Khối Tết của shell.html trên DOM giả với đồng hồ giả ──
// ve: true thì có canvas và requestAnimationFrame giả, tua bằng x.khung(ms); không thì shell rơi về bản không hình: đủ lời, không diễn
function chayTet(t, { troi = 'lunar', tet = {}, lop = [], giam = false, moc = null, now = 1e9, ve = false } = {}) {
  const sh = doc_('shell.html'), a = sh.indexOf('// Theme Lunar New Year'), b = sh.indexOf('const hashMan', a);
  assert.ok(a >= 0 && b > a, 'mốc khối Tết trong shell.html');
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now });
  const doc = taoDom({ tuTao: false }), h = doc.documentElement, nghe = {}, mm = [], tt = { giam, tet: { ...MAC, ...tet }, raf: 0 }, kho = moc === null ? {} : { 'jig-tet-nhac': String(moc) };
  const the = (cls, id, cha) => { const n = doc.createElement('div'); n.className = cls; if (id) n.id = id; cha.append(n); return n; };
  the('main', '', doc.body); const rail = the('rail', 'rail', doc.body); the('rail-sep', '', rail); the('view', 'view', doc.body); doc.hidden = false;
  const dat = (o) => { h.dataset.theme = 'frost'; if (o.troi) h.dataset.troi = o.troi; else delete h.dataset.troi; h.classList.toggle('jig-calm', (o.lop || []).includes('jig-calm')); };
  dat({ troi, lop });
  const ctx = { document: doc, JIG_THEME: { tet: () => ({ ...tt.tet }) }, localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = v; } }, addEventListener: (k, f) => { (nghe[k] ||= []).push(f); }, removeEventListener() {},
    setTimeout, clearTimeout, Date, Math, Array, matchMedia: () => ({ get matches() { return tt.giam; }, addEventListener: (k, f) => mm.push(f) }) };
  let bay = 0, sid = 0; const raf = new Map(), net = { so: 0, re: false };  // so: số lệnh vẽ, re: chuột đang ở trên lời nhắc
  if (ve) {
const kiem = (k) => (...x) => { net.so++; for (const q of x) if (typeof q === 'number' && !Number.isFinite(q)) assert.fail(`${k}(${x}): toạ độ hỏng`); }, dai = () => ({ addColorStop() {} });
    const HAM = Object.fromEntries('save restore translate rotate scale transform setTransform beginPath closePath moveTo lineTo quadraticCurveTo bezierCurveTo arc ellipse rect roundRect clip fill stroke fillRect strokeRect clearRect drawImage'.split(' ').map((k) => [k, kiem(k)])), but = () => ({ ...HAM, createLinearGradient: dai, createRadialGradient: dai });
    const cu = doc.createElement; doc.createElement = (k) => { const n = cu(k), m = n.matches.bind(n); n.matches = (q) => (q === ':hover' ? !!net.re : m(q)); if (k === 'canvas') { const c = but(); n.getContext = () => c; } return n; };
    Object.assign(ctx, { Path2D: class { constructor() { return but(); } }, requestAnimationFrame: (f) => { raf.set(++sid, f); return sid; }, cancelAnimationFrame: (i) => raf.delete(i), getComputedStyle: () => ({ getPropertyValue: () => 'a b c d' }), devicePixelRatio: 1, innerWidth: 1440 });
    ctx.JIG = { icon: () => '' }; Object.assign(doc.querySelector('#view'), { clientWidth: 1360, clientHeight: 852 });
  }
  ctx.window = ctx; vm.runInNewContext(sh.slice(a, b), ctx);
  const khung = (ms, nhip = 50) => { for (const e = bay + ms; bay < e;) { bay += nhip; const ds = [...raf.values()]; raf.clear(); ds.forEach((f) => f(1000 + bay)); } };
  const so = (s) => doc.querySelectorAll(s).length;
  return { doc, so, kho, ctx, khung, raf, net, tick: (ms) => t.mock.timers.tick(ms), doi: (o = {}) => { dat({ troi: 'lunar', ...o }); if (o.tet) tt.tet = { ...tt.tet, ...o.tet }; (nghe['jig-theme'] || []).forEach((f) => f({})); },
    an: (x) => { doc.hidden = x; (doc.nghe.visibilitychange || []).forEach((f) => f({})); } };
}
const LOP = ['.tet-den', '.tet-quat', '.tet-nen', '.tet-phao', '.tet-goc', '.tet-hoa', '.tet-truoc'];

test('Lunar D-L3, D-L5: mỗi lớp đúng một phần tử ở Lunar, aria-hidden; theme khác không có lớp nào; bật tắt nhiều lần không nhân đôi', (t) => {
  const x = chayTet(t);
  for (const l of LOP) { assert.equal(x.so(l), 1, l); }
  for (const l of ['.tet-den', '.tet-quat', '.tet-nen', '.tet-truoc']) assert.equal(x.doc.querySelector(l).getAttribute('aria-hidden'), 'true', l);
  for (let i = 0; i < 5; i++) { x.doi(); x.doi({ troi: 'storm' }); for (const l of LOP) assert.equal(x.so(l), 0, 'falsifier: Storm có ' + l); x.doi(); }
  for (const l of LOP) assert.equal(x.so(l), 1, l + ' sau 5 lượt đổi');
  x.doi({ troi: null }); for (const l of LOP) assert.equal(x.so(l), 0, 'Frost: ' + l);
});

test('Lunar C-L1: từng tuỳ chọn gỡ đúng lớp của nó; tắt cây giữ quà; Calm và reduced-motion bỏ cánh rơi và pháo hoa', (t) => {
  const x = chayTet(t), tat = (tet, mat) => { x.doi({ tet }); for (const l of LOP) assert.equal(x.so(l), mat.includes(l) ? 0 : 1, `${JSON.stringify(tet)} ${l}`); x.doi({ tet: MAC }); };
  tat({ den: false }, ['.tet-den']); tat({ phao: false }, ['.tet-phao']); tat({ hoa: false }, ['.tet-hoa', '.tet-truoc']); tat({ cay: false }, ['.tet-quat']); tat({ qua: false }, []);
  tat({ cay: false, qua: false }, ['.tet-quat', '.tet-goc']); tat({ cay: false, qua: false, phao: false, hoa: false }, ['.tet-quat', '.tet-goc', '.tet-phao', '.tet-hoa', '.tet-truoc', '.tet-nen']);
  x.doi({ tet: { cay: false } }); assert.equal(x.so('.tet-goc .cay'), 0); assert.equal(x.so('.tet-goc .qua'), 1); x.doi({ tet: MAC });
  x.doi({ lop: ['jig-calm'] }); assert.equal(x.so('.tet-canh'), 0, 'falsifier: Calm vẫn có cánh rơi'); assert.equal(x.so('.tet-goc'), 1); assert.equal(x.so('.tet-phao'), 0, 'Calm: không pháo hoa');
  t.mock.timers.reset(); const y = chayTet(t, { giam: true }); assert.equal(y.so('.tet-canh'), 0); assert.equal(y.so('.tet-den'), 1);
});

test('Lunar D-L6: nhắc sau đúng tet.phut phút rồi lặp lại; lời theo cấu hình, là chữ chứ không phải HTML; đóng thì gỡ; tắt thì thôi', (t) => {
  const x = chayTet(t, { tet: { phut: 10, loi: 'Uống <b>nước</b>' } }), P = 60000;
  x.tick(10 * P - 1); assert.equal(x.so('.tet-nghi'), 0, 'falsifier: nhắc sớm');
  x.tick(1); assert.equal(x.so('.tet-nghi'), 1);
  const the = x.doc.querySelector('.tet-nghi'); assert.equal(the.getAttribute('role'), 'status');
  assert.equal(the.querySelector('.loi').children[0].textContent, 'Uống <b>nước</b>'); assert.equal(the.querySelector('small'), null, 'D-L8: không còn dòng «Pháo hoa nhắc nghỉ · mỗi x phút»');
  assert.equal(x.so('.tet-bung'), 0, 'D-L8: nhắc nghỉ không bắn pháo hoa'); assert.equal(the.querySelectorAll('.tu.ra').length, 2, 'không có canvas: hiện đủ lời ngay');
  the.querySelector('button').click(); assert.equal(x.so('.tet-nghi'), 0, 'đóng');
  x.tick(10 * P); assert.equal(x.so('.tet-nghi'), 1, 'lần hai'); x.tick(10 * P); assert.equal(x.so('.tet-nghi'), 1, 'không chồng hai thẻ');
  x.doi({ tet: { nghi: false } }); assert.equal(x.so('.tet-nghi'), 0, 'tắt: gỡ thẻ đang hiện'); x.tick(60 * P); assert.equal(x.so('.tet-nghi'), 0, 'falsifier: tắt vẫn nhắc');
  x.doi({ tet: { nghi: true } }); x.tick(10 * P - 1); assert.equal(x.so('.tet-nghi'), 0, 'bật lại: đếm từ đầu'); x.tick(1); assert.equal(x.so('.tet-nghi'), 1);
  x.doi({ troi: 'storm' }); assert.equal(x.so('.tet-nghi'), 0); x.tick(60 * P); assert.equal(x.so('.tet-nghi'), 0, 'theme khác: không nhắc');
});

test('Lunar D-L6: đổi phút đếm lại, đổi lời giữ giờ; tải lại trang giữ mốc; mốc quá cũ thì đếm mới; Jig ẩn thì đợi mở lại; cửa sổ khác vừa nhắc thì thôi', (t) => {
  const P = 60000, x = chayTet(t, { tet: { phut: 30 } });
  x.tick(20 * P); x.doi({ tet: { loi: 'Đứng dậy đi' } }); x.doi({ tet: { hoa: false } }); x.tick(10 * P); assert.equal(x.so('.tet-nghi'), 1, 'đổi lời, trang trí: vẫn đúng phút 30');
  x.doc.querySelector('.tet-nghi button').click(); x.tick(20 * P); x.doi({ tet: { phut: 5 } }); x.tick(5 * P - 1); assert.equal(x.so('.tet-nghi'), 0, 'falsifier: đổi 30 → 5 là bắn ngay'); x.tick(1); assert.equal(x.so('.tet-nghi'), 1);
  x.doc.querySelector('.tet-nghi button').click(); x.an(true); x.tick(5 * P); assert.equal(x.so('.tet-nghi'), 0, 'đang ẩn: chưa hiện'); x.an(false); assert.equal(x.so('.tet-nghi'), 1, 'mở lại: hiện');
  x.doc.querySelector('.tet-nghi button').click(); x.tick(4 * P); x.kho['jig-tet-nhac'] = String(Date.now()); x.tick(P); assert.equal(x.so('.tet-nghi'), 0, 'cửa sổ khác vừa nhắc'); x.tick(4 * P); assert.equal(x.so('.tet-nghi'), 1);
  t.mock.timers.reset(); const y = chayTet(t, { now: 1e9, moc: 1e9 - 25 * P }); y.tick(5 * P); assert.equal(y.so('.tet-nghi'), 1, 'tải lại ở phút 25: nhắc sau 5 phút');
  t.mock.timers.reset(); const z = chayTet(t, { now: 1e9, moc: 1e9 - 600 * P }); z.tick(30 * P - 1); assert.equal(z.so('.tet-nghi'), 0, 'app tắt lâu: không nhắc ngay lúc mở'); z.tick(1); assert.equal(z.so('.tet-nghi'), 1);
});

test('Lunar C-L5: jigNghiThu hiện ngay ở Lunar kể cả khi công tắc nhắc tắt, không đụng giờ đang đếm; theme khác trả false', (t) => {
  const P = 60000, x = chayTet(t, { tet: { phut: 10 } });
  x.tick(4 * P); assert.equal(x.ctx.jigNghiThu(), true); assert.equal(x.so('.tet-nghi'), 1); x.doc.querySelector('.tet-nghi button').click();
  x.tick(6 * P); assert.equal(x.so('.tet-nghi'), 1, 'vẫn nhắc đúng phút 10');
  x.doi({ troi: null }); assert.equal(x.ctx.jigNghiThu(), false); assert.equal(x.so('.tet-nghi'), 0);
});

test('Lunar D-L8: đôi bạn diễn: lời ra từng từ đúng thứ tự sau khi cúi chào, đứng chơi rồi tự đi hết; không còn vòng vẽ nào', (t) => {
  const x = chayTet(t, { ve: true, tet: { phut: 10, loi: 'Uống nước đi bạn, nghỉ tay một chút, tết đến rồi!' } });
  assert.equal(x.ctx.jigNghiThu(), true); assert.equal(x.so('.tet-doi'), 1); assert.equal(x.doc.querySelector('.tet-doi').getAttribute('aria-hidden'), 'true');
  const ra = () => x.doc.querySelectorAll('.tet-nghi .tu.ra').map((n) => n.textContent); x.khung(6000); assert.deepStrictEqual(ra(), [], 'đang dạo chơi: chưa nói');
  let cu = [], buoc = 0; for (let i = 0; i < 400 && cu.length < 11; i++) { x.khung(50); const m = ra(); assert.ok(m.length - cu.length <= 1, 'falsifier: chữ hiện cả cụm, không phải từng từ'); if (m.length > cu.length) buoc++; assert.deepStrictEqual(m.slice(0, cu.length), cu); cu = m; }
  assert.equal(cu.join(' '), 'Uống nước đi bạn, nghỉ tay một chút, tết đến rồi!'); assert.equal(buoc, 11); assert.ok(x.net.so > 1000, 'có vẽ');
  x.khung(5000); assert.equal(x.so('.tet-nghi'), 1, 'còn đứng chơi'); assert.ok(x.doc.documentElement.classList.contains('tet-dang'), 'toast đang né'); x.khung(60000, 100); t.mock.timers.tick(700); assert.deepStrictEqual([x.so('.tet-nghi'), x.so('.tet-doi'), x.so('.tet-cham'), x.raf.size], [0, 0, 0, 0], 'falsifier: diễn xong vẫn chạy nền'); assert.ok(!x.doc.documentElement.classList.contains('tet-dang'));
});

test('Lunar D-L8: bấm × thì lời mất, hai bạn đi nhanh; đang rê chuột thì ở lại; đổi sang Calm thì đứng yên, đổi theme thì gỡ hết', (t) => {
  const x = chayTet(t, { ve: true, tet: { phut: 10 } }); x.ctx.jigNghiThu(); x.khung(20000, 100);
  x.doc.querySelector('.tet-nghi button').click(); t.mock.timers.tick(700); assert.deepStrictEqual([x.so('.tet-nghi'), x.so('.tet-doi')], [0, 1], 'còn chào rồi mới đi'); x.khung(9000); assert.deepStrictEqual([x.so('.tet-doi'), x.raf.size], [0, 0]);
  x.ctx.jigNghiThu(); x.khung(20000, 100); x.net.re = true; x.khung(90000, 100); x.tick(700); assert.deepStrictEqual([x.so('.tet-nghi'), x.so('.tet-doi')], [1, 1], 'falsifier: đang đọc mà họ bỏ đi');
  x.net.re = false; x.khung(40000, 100); t.mock.timers.tick(700); assert.equal(x.so('.tet-nghi'), 0);
  x.ctx.jigNghiThu(); x.khung(3000); x.doi({ lop: ['jig-calm'] }); assert.deepStrictEqual([x.so('.tet-nghi'), x.so('.tet-doi'), x.raf.size], [1, 1, 0], 'Calm: một hình tĩnh'); assert.equal(x.doc.querySelectorAll('.tet-nghi .tu').length, x.doc.querySelectorAll('.tet-nghi .tu.ra').length, 'Calm: đủ lời');
  x.doi({ troi: 'storm' }); assert.deepStrictEqual([x.so('.tet-nghi'), x.so('.tet-doi'), x.raf.size], [0, 0, 0]);
});

test('Lunar D-L8: đang mở hộp thoại thì đợi đóng mới nhắc; lần nhắc sau rút gọn; × có từ lúc đi vào; bấm vào người không làm hỏng màn diễn', (t) => {
  const P = 60000, x = chayTet(t, { ve: true, tet: { phut: 1 } }), noi = () => { let g = 0; while (!x.so('.tet-nghi .tu.ra') && g < 30000) { x.khung(100); g += 100; } return g; };
  x.doc.body.classList.add('co-nen'); x.tick(P + 9000); assert.equal(x.so('.tet-doi'), 0, 'falsifier: diễn sau lớp phủ, không ai thấy'); x.doc.body.classList.remove('co-nen'); x.tick(4000); assert.equal(x.so('.tet-doi'), 0, 'vừa đóng hộp: thở vài giây đã'); x.tick(6000); assert.equal(x.so('.tet-doi'), 1);
  const dau = noi(); x.khung(40000, 100); assert.equal(x.so('.tet-doi'), 0); x.tick(P); assert.equal(x.so('.tet-doi'), 1); const sau = noi(); assert.ok(sau < dau - 2500, `lần đầu ${dau} ms, lần sau ${sau} ms`);
  x.khung(9000); const c = x.doc.querySelector('.tet-cham'); for (let i = 0; i < 6; i++) { c.dispatchEvent({ type: 'click', clientX: 1300 + i * 12, stopPropagation() {} }); x.khung(200); } assert.equal(x.so('.tet-doi'), 1);
  x.khung(60000, 100); x.tick(700); x.ctx.jigNghiThu(); x.khung(1000); assert.equal(x.so('.tet-nghi button'), 0, 'chưa có bong bóng'); const dong = x.doc.querySelector('.tet-cham button'); dong.click(); x.khung(300); assert.equal(x.so('.tet-cham.di'), 1, 'vùng chặn còn tới khi khuất: nhấp đúp không rơi xuống nút bên dưới'); for (let i = 0; i < 8; i++) { dong.click(); x.khung(500); } x.khung(2500, 100); assert.deepStrictEqual([x.so('.tet-doi'), x.raf.size], [0, 0], 'đóng được ngay từ lúc đi vào; bấm × nhiều lần không làm họ chào lại từ đầu');
});

test('Lunar D-L9: pháo hoa nền cách nhau 1–3 phút ngẫu nhiên, vừa bật thì bắn ngay, tự gỡ khi xong; tắt, Calm, theme khác, Jig ẩn thì không bắn', (t) => {
  const P = 60000, x = chayTet(t, { ve: true, tet: { nghi: false } }), bung = () => x.so('.tet-bung');
  assert.equal(bung(), 0, 'vừa mở app: chưa bắn'); x.tick(P - 1); assert.equal(bung(), 0, 'falsifier: bắn sớm hơn 1 phút');
  const moc = []; let truoc = 0; for (let g = 60; g < 60 * 60; g++) { x.tick(1000); if (bung()) { moc.push(g - truoc); truoc = g; x.khung(9500, 500); assert.equal(bung(), 0, 'xong thì gỡ canvas'); } }
  assert.ok(moc.length >= 20 && moc.length <= 60, `${moc.length} lượt trong một giờ`); assert.ok(moc.every((m) => m >= 59 && m <= 181), moc.join(' ')); assert.ok(Math.max(...moc) - Math.min(...moc) > 30, 'falsifier: đều đặn, không ngẫu nhiên');
  x.doi({ tet: { phao: false } }); x.tick(30 * P); assert.equal(bung(), 0, 'tắt'); x.doi({ tet: { phao: true } }); assert.equal(bung(), 2, 'vừa bật: bắn ngay'); assert.equal(x.so('.tet-phao .tet-bung'), 1, 'một canvas sau thẻ, một bản nhạt trước thẻ');
  x.doi({ lop: ['jig-calm'] }); assert.equal(bung(), 0); x.tick(30 * P); assert.equal(bung(), 0, 'Calm'); x.doi(); x.khung(9500); x.an(true); x.tick(30 * P); assert.equal(bung(), 0, 'ẩn'); x.an(false); x.doi({ troi: 'storm' }); x.tick(30 * P); assert.equal(bung(), 0, 'theme khác');
});

test('Lunar lunar.css: mọi bộ chọn chỉ chạm trang Lunar; lớp trang trí không bắt chuột; Calm và reduced-motion tắt chuyển động; keyframe chỉ transform, opacity (trừ vệt nút)', () => {
  const css = doc_('ui/theme/lunar.css').replace(/url\("data:[^"]*"\)/g, 'url()').replace(/url\(data:[^)]*\)/g, 'url()').replace(/\/\*[\s\S]*?\*\//g, '');
  const kf = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)], khong = css.replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  for (const m of khong.matchAll(/([^{}]+)\{[^{}]*\}/g)) { const bc = m[1].trim(); if (!bc || bc.startsWith('@')) continue; assert.match(bc, /data-troi="lunar"|data-theme="lunar"/, 'falsifier: luật chạm theme khác: ' + bc); }
  assert.match(css, /:is\(\.tet-den, \.tet-nen, \.tet-truoc, \.tet-quat\) \{ pointer-events: none; \}/); assert.match(css, /\.tet-bung \{[^}]*pointer-events: none/);
  // !important: luật của từng lớp (.tet-den > i) đặc hiệu hơn, thiếu nó thì trang trí vẫn chạy khi hệ thống bật giảm chuyển động (đo trên Chromium: 15 animation còn chạy)
  assert.match(css, /\.jig-calm \.tet-nghi \.tu \{ animation: none !important; transition: none !important; \}/); assert.match(css, /\.tet-doi \{[^}]*pointer-events: none/); assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*html\[data-troi="lunar"\] :is\(\.tet-den, \.tet-nen, \.tet-truoc\) i,[^{]*\{ animation: none !important; transition: none !important; \}/);
  assert.ok(kf.length >= 7);
  for (const [, ten, than] of kf) for (const k of than.matchAll(/([\w-]+):/g)) assert.ok(['transform', 'opacity', ...(ten === 'tetLuot' ? ['background-position'] : [])].includes(k[1]), `${ten}: ${k[1]}`);
});

test('Lunar D-L10: Setup không mang trang trí ở tab nào; không luật nào tô riêng một mục của thanh bên', () => {
  const css = doc_('ui/theme/lunar.css'), a = css.indexOf('/* >>> setup'), doan = css.slice(a, css.indexOf('/* <<< setup', a)).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(doan, /\.st-body \.card \{ --fr-deco-img: none; \}/);
  assert.doesNotMatch(css, /data-tab=|\.st-nav|\.st-card/, 'falsifier: một tab hay một phần của Setup đổi theo Lunar còn phần khác thì không');
});

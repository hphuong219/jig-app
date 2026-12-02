// FR-102: Touch ID thay mã ở trang (ui/chung.js) trên trang Jenkins thật, DOM giả, cầu giả. Touch ID giả qua window.touchIdGia.
const test = require('./go_122.cjs')(require('node:test'), [
  "FR-102 Mac có Touch ID: ô mã ghi Empty: use Touch ID; để trống bấm Approve thì hỏi Touch ID trước, qua thì gửi duyệt với mã rỗng (cầu đã nhớ)",
  "FR-102 huỷ Touch ID: không gửi gì, nói gõ mã, con trỏ vào ô mã",
  "FR-102 đã gõ mã thì không hỏi Touch ID; Mac không có Touch ID thì như cũ",
  "FR-102 nút phụ (Cancel) và ô gõ tên env không bị Touch ID chặn; chưa có app (trình duyệt) thì không có Touch ID",
  "FR-102 nút chính có data-khong-tid: hook Touch ID bỏ qua, không hỏi Touch ID, onclick chạy như thường",
], "hook Touch ID trên nút j-nut của trang 1.22; hộp mã Midnight (JIG.guard) có nút Use Touch ID theo D-21, thử ở tests/khung_midnight.test.cjs «D-21 (FR-102) guard»");
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom } = require('./dom_gia.cjs');

const doc_ = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace('__CONG_CU__', () => doc_('ui/cong-cu.js'));  // FR-126: phần chung của bốn trang
const CHUNG = doc_('ui/chung.js');
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };
const B = { url: 'https://j/a/1/', id: 'i', repo: 'a', env: 'UAT', so: 1, ai: 'Lan', duoc: true, gate: { ok: true, ly_do: '' }, so_input: 1, rc_tag: 'v1' };

async function mo(tid) {
  const html = doc_('man/jenkins/trang/jenkins.html');
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '').split('<script>')[0];
  const goi = [], hoi = [];
  const tra = (u) => (u === '/cho-duyet' ? { build: [B] } : u === '/ma/nho' ? { nho: false, den: 0, luc: '' } : u.startsWith('/nhat-ky') ? { dong: [], tong: 0, du_an: [], env: [], repo: [] } : u === '/lich-su' ? [] : u === '/duyet' ? { kq: [{ ten: 'a #1' }] } : {});
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u, o = {}) => { goi.push([u.split('?')[0], o.body ? JSON.parse(o.body) : undefined]); return { ok: true, status: 200, json: async () => tra(u.split('?')[0]) }; },
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, localStorage: { getItem: () => null, setItem() {} }, location: { hash: '', reload() {} }, confirm: () => true,
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, Option: class {},
    requestAnimationFrame: () => 0, getComputedStyle: () => ({}), addEventListener: () => {},
  };
  ctx.window = ctx; ctx.top = ctx; ctx.self = ctx; ctx.parent = ctx;
  if (tid) ctx.touchIdGia = { postMessage: async (o) => { hoi.push(o); return tid(o); } };
  const nghe = [];
  const goc = doc.addEventListener.bind(doc);
  doc.addEventListener = (t, f, c) => { nghe.push([t, f, c]); goc(t, f, c); };
  vm.createContext(ctx);
  vm.runInContext(doc_('man/jenkins/trang/jenkins.js').replace('__CHUNG__', CHUNG).replace(/__ENV__/g, '["SIT","UAT","PROD"]').replace(/__REPO__/g, '{}').replace(/__URL__/g, '{}'), ctx);
  await ngat();
  // bấm thật: chạy bộ nghe click bắt ở pha capture của document trước, rồi tới onclick của nút (dom_gia không lan sự kiện)
  const bam = (b) => { const e = { target: b, type: 'click', chan: false, preventDefault() { this.chan = true; }, stopImmediatePropagation() { this.dung = true; } };
    for (const [t, f, c] of nghe) if (t === 'click' && c === true) { f(e); if (e.dung) return e; }
    if (b.onclick) b.onclick(e); const f = b.closest('form'); if (f && f.onsubmit && b.type !== 'button') f.onsubmit({ preventDefault() {}, submitter: b, target: f }); return e; };
  return { ctx, doc, goi, hoi, $: (q) => doc.querySelector(q), x: (s) => vm.runInContext(s, ctx), bam };
}
const moHop = async (s) => { const f = s.$('#dy-xn'); f.requestSubmit = (b) => f.onsubmit({ preventDefault() {}, submitter: b, target: f }); await s.x('veCho(true)'); await ngat(); s.x("dyMo(CHO_DS[0],'proceed')"); await ngat(); };

test('FR-102 Mac có Touch ID: ô mã ghi Empty: use Touch ID; để trống bấm Approve thì hỏi Touch ID trước, qua thì gửi duyệt với mã rỗng (cầu đã nhớ)', async () => {
  const s = await mo((o) => (o.hoi === 'co' ? { co: true } : { ok: true, nho: true, den: 9e9, luc: '13:00' }));
  assert.equal(s.$('#dy-xn-ma').placeholder, 'Empty: use Touch ID');
  await moHop(s);
  const e = s.bam(s.$('#dy-xn-nut')); await ngat();
  assert.ok(e.dung, 'nút chính bị chặn để hỏi Touch ID trước');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s.hoi.map((h) => h.hoi))), ['co', 'xac-nhan']);
  assert.match(s.hoi[1].viec, /^confirm: Approve 1 build on UAT/);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s.goi.filter(([u]) => u === '/duyet'))), [['/duyet', { url: B.url, id: 'i', hanh_dong: 'proceed', ma_xn: '' }]]);
});

test('FR-102 huỷ Touch ID: không gửi gì, nói gõ mã, con trỏ vào ô mã', async () => {
  const s = await mo((o) => (o.hoi === 'co' ? { co: true } : { huy: true }));
  await moHop(s);
  s.bam(s.$('#dy-xn-nut')); await ngat();
  assert.equal(s.goi.filter(([u]) => u === '/duyet').length, 0);
  assert.equal(s.doc.querySelector('.ma-tid').textContent, 'Touch ID was cancelled. Type the code instead.');
  assert.equal(s.doc.activeElement, s.$('#dy-xn-ma'));
});

test('FR-102 đã gõ mã thì không hỏi Touch ID; Mac không có Touch ID thì như cũ', async () => {
  let s = await mo((o) => (o.hoi === 'co' ? { co: true } : { ok: true }));
  await moHop(s);
  s.$('#dy-xn-ma').value = 'ma-go-tay-123';
  s.bam(s.$('#dy-xn-nut')); await ngat();
  assert.deepStrictEqual(s.hoi.map((h) => h.hoi), ['co']);
  assert.equal(s.goi.filter(([u]) => u === '/duyet')[0][1].ma_xn, 'ma-go-tay-123');
  s = await mo((o) => (o.hoi === 'co' ? { co: false } : { ok: true }));
  assert.ok(!s.$('#dy-xn-ma').placeholder);
  await moHop(s);
  s.bam(s.$('#dy-xn-nut')); await ngat();
  assert.deepStrictEqual(s.hoi.map((h) => h.hoi), ['co'], 'không có Touch ID thì không hỏi');
});

test('FR-102 nút phụ (Cancel) và ô gõ tên env không bị Touch ID chặn; chưa có app (trình duyệt) thì không có Touch ID', async () => {
  const s = await mo((o) => (o.hoi === 'co' ? { co: true } : { ok: true }));
  await moHop(s);
  const e = s.bam(s.$('#dy-xn-huy'));
  assert.ok(!e.dung);
  const s2 = await mo(null);
  assert.equal(s2.x('TID.co'), false);
});

test('FR-102 nút chính có data-khong-tid: hook Touch ID bỏ qua, không hỏi Touch ID, onclick chạy như thường', async () => {
  const s = await mo((o) => (o.hoi === 'co' ? { co: true } : { ok: true, nho: true, den: 9e9, luc: '13:00' }));
  await moHop(s);
  const b = s.$('#dy-xn-nut'); b.setAttribute('data-khong-tid', '');
  const e = s.bam(b); await ngat();
  assert.ok(!e.dung, 'hook không chặn nút có cờ');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s.hoi.map((h) => h.hoi))), ['co']);
});

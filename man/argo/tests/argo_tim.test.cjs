// FR-291 (AC-551, M-A13): khối «Other apps» của trang Argo trên DOM giả (tests/dom_gia.cjs), cầu giả trong fetch: không trình duyệt, không cầu thật, không mạng.
// GET /argo/tim giữ treo được (giuTim) để thả theo thứ tự test chọn. Chờ debounce bằng đồng hồ thật (300 ms).
// Falsifier: dòng Other apps có nút ghi, ô chọn lô hay data-app; Why? của app tìm thấy có Sync…, Delete pod…, Delete Secret… hay Actions; gõ 2 ký tự mà gọi /argo/tim;
// chữ cũ đè chữ mới; nhiều Project gọi hơn một lần mỗi chữ; load()/Refresh khi q < 3 gọi /argo/tim; đổi env còn khối env cũ; Compare hiện khối;
// ↑↓/Enter/x trúng dòng Other apps; Why?/log gửi header Project khác Project đã tìm.
// AC-556 (FR-291): nút «Add this repo to Project…» gọi JIG.addRepo (hộp của vo, ở đây là bản giả ghi tham số). Falsifier: nút hiện khi goi_y rỗng; vao_bang false mà nút bật;
// Argo gửi POST /du-an/*; ma gửi hộp khác Project đã tìm; sau ok gọi /argo/bang hơn một lần mỗi Project hay không gọi lại /argo/tim; huy mà đọc lại bảng;
// sau ok app không vào bảng mà trang im lặng; trước khi bảng đọc lại xong, app X có nút Sync/Restart.
process.env.TZ = 'Asia/Ho_Chi_Minh';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { taoDom, suKien, Phan } = require('../../../tests/dom_gia.cjs');

const G = path.join(__dirname, '..', '..', '..');
const SRC = fs.readFileSync(path.join(G, 'man/argo/trang/argo.js'), 'utf8');

// DOM giả: sự kiện nổi bọt, dataset theo thuộc tính data-* (như argo_lo.test.cjs)
const camel = (k) => k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const setA = Phan.prototype.setAttribute, delA = Phan.prototype.removeAttribute;
Phan.prototype.setAttribute = function (k, v) { setA.call(this, k, v); if (k.startsWith('data-')) this.dataset[camel(k)] = String(v); };
Phan.prototype.removeAttribute = function (k) { delA.call(this, k); if (k.startsWith('data-')) delete this.dataset[camel(k)]; };
Phan.prototype.dispatchEvent = function (e) {
  e.target ??= this;
  for (let n = this; n && !e.dung; n = n.parentNode) { (n.nghe[e.type] || []).slice().forEach((f) => f(e)); const h = n['on' + e.type]; if (h) h.call(n, e); }
  return !e.defaultPrevented;
};
Phan.prototype.insertAdjacentHTML = function (_, html) { const t = this.ownerDocument.createElement('div'); t.innerHTML = html; [...t.children].forEach((c) => this.append(c)); };

const nghe = {};
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete'; doc.hidden = false;
const view = doc.createElement('main'); view.className = 'view'; view.id = 'view'; doc.body.append(view);
const kho = {};
const mo = []; // W.open
globalThis.document = doc;
globalThis.CSS = { escape: (s) => String(s).replace(/["\\]/g, '\\$&') };
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1440, innerHeight: 900, location: { hash: '#argo', reload() {} },
  history: { replaceState() {} }, navigator: { clipboard: { writeText: async () => {} } }, console: { error() {} },
  JIG_ENVS: ['SIT', 'PT', 'PREPROD', 'PROD'], JIG_DU_AN: 'pay', open: (u) => { mo.push(u); },
};
window.top = window;
const phim = (key) => (nghe.keydown || []).slice().forEach((f) => f(suKien('keydown', { key })));
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const doi = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Cầu giả ──
const pod = (ten) => ({ ten, ready: true, tt: 'Running', khoi_dong: 0, luc: new Date(Date.now() - 3600e3).toISOString(), rs: 'x' });
const app = (env, ten, them = {}) => ({ ten, repo: ten.split('-').slice(2).join('-'), nhom: 'boundaries', ns: `pay-${env.toLowerCase()}`, tag: 'rc-1', ban: 'b'.repeat(40), health: 'Healthy', sync: 'Synced', chu: '',
  luc: new Date(Date.now() - 3600e3).toISOString(), ai: 'lan', dang: false, rs: 'x', deploy: 'x', secret: '', es: '', so_secret: 0, cay_loi: '', pods: [pod(ten + '-p1')], ...them });
const tok = { cum: 'nonprod', co: true, con_phut: 300, not_set: false };
const bangOf = (env, apps) => ({ env, cum: 'nonprod', url: 'https://argo.gia', not_set: false, token: tok, luc: '10:42', apps, trung: {}, khong: [] });
const BANG = { SIT: { pay: [app('SIT', 'sit-pay-order'), app('SIT', 'sit-pay-ledger')], cfm: [app('SIT', 'sit-cfm-web')] }, PT: { pay: [app('PT', 'pt-pay-order')], cfm: [] } };
// Kết quả /argo/tim theo env, chữ: app kho ngoài Project, app đã có trong bảng của cfm (cầu một Project không biết bảng của Project khác), app khớp ảnh
const timKq = (env, s) => {
  const e = env.toLowerCase();
  return { env, cum: 'nonprod', url: 'https://argo.gia', q: s, con: false, apps: [
    { ten: `${e}-kho-stock-svc`, ns: `kho-${e}`, du_an_argo: 'kho', sync: 'OutOfSync', health: 'Degraded', ban: 'a'.repeat(40), anh: ['stock-svc:v1'], khop: 'ten' },
    { ten: `${e}-cfm-web`, ns: `cfm-${e}`, sync: 'Synced', health: 'Healthy', ban: 'c'.repeat(40), anh: [], khop: 'ten' },
    { ten: `${e}-hang-img`, ns: `hang-${e}`, sync: 'Synced', health: 'Healthy', ban: 'd'.repeat(40), anh: ['stock-img:v2'], khop: 'anh', anh_khop: 'stock-img:v2' },
  ].filter((x) => x.ten.includes(s) || (x.anh_khop || '').includes(s)) };
};
const WHY = { ten: 'sit-kho-stock-svc', env: 'SIT', health: 'Degraded', sync: 'OutOfSync', ban: 'a'.repeat(40), chu: '', op: { pha: 'Failed', chu: 'x', bat_dau: '', xong: '', ai: 'lan', hong: [] },
  hong: [{ kind: 'Pod', ten: 'stock-svc-7f-a1', health: 'Degraded', chu: 'Error' }], loi_hong: '', canh: [], loi_canh: '', lech: [{ kind: 'Deployment', ten: 'stock-svc', ns: 'kho-sit', tt: 'OutOfSync' }],
  pods: [{ ten: 'stock-svc-7f-a1', ns: 'kho-sit', health: 'Healthy', chu: '', khoi_dong: 0, containers: ['app'], hong: false }],
  secrets: [{ ten: 'stock-env', ns: 'kho-sit', es: 'stock', aws: 'sit/kho/stock' }], quyen_xoa: null, quyen_xoa_cau: '', ngoai: true };
const goi = []; // [phương thức, đường, tham số, header X-Jig-Project]
let giuTim = false; const timCho = []; // giuTim: GET /argo/tim chờ test thả (tha(i, kq?))
let timTra = null; // kq riêng của test cho /argo/tim
let giuBang = null; // AC-556: Promise; /argo/bang chờ nó (xem bảng lúc đang đọc lại)
const json = (d) => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => JSON.parse(JSON.stringify(d)), clone() { return this; } });
window.fetch = async (u, o = {}) => {
  const [p, qs] = String(u).split('?'); const q = new URLSearchParams(qs || '');
  const body = o.body ? JSON.parse(o.body) : null;
  if (p === '/setup/prod') return json({ ds: [{ nguon: 'argo', trang_thai: 'khong_dung', co: false }], co: { argo: false } });
  const da = (o.headers || {})['X-Jig-Project'] || '';
  goi.push([o.method || 'GET', p, body || Object.fromEntries(q), da]);
  if (p === '/argo/bang' && giuBang) await giuBang;
  if (p === '/argo/bang') { const b = BANG[q.get('env')]; return json(b ? bangOf(q.get('env'), b[da || 'pay'] || []) : { loi: 'env', cau: 'This project has no such environment.' }); }
  if (p === '/argo/tim') {
    const kq = () => (timTra ? timTra(q.get('env'), q.get('q')) : timKq(q.get('env'), q.get('q')));
    if (giuTim) return new Promise((r) => timCho.push({ env: q.get('env'), q: q.get('q'), tha: (k) => r(json(k || kq())) }));
    return json(kq());
  }
  if (p === '/argo/vi-sao') return json(WHY);
  if (p === '/argo/log/c') return json({ ns: 'kho-sit', containers: ['app'] });
  if (p === '/argo/log') return json({ dong: ['started'], gio: ['2026-12-11T02:00:00Z'], tong: null, cat: false, pod: q.get('pod'), c: q.get('c'), prev: false, full: false });
  if (p === '/argo/log/song') return new Response(new ReadableStream({ start(c) { c.close(); } }), { headers: { 'Content-Type': 'application/x-ndjson' } });
  if (p === '/argo/commit') return json({ commit: {} });
  if (p === '/argo/app') return json({ bang: {}, khong_doc: [], luc: '10:45' });
  if (p === '/bang') return json({ bang: {} });
  return json({ loi: 'Not found' });
};
const tha = async (i, k) => { const [x] = timCho.splice(i, 1); x.tha(k); await ngat(10); };

let JIG;
const el = () => view.firstElementChild;
const $ = (s) => el().querySelector(s);
const txt = (n) => String(n.textContent).replace(/\s+/g, ' ').trim();
const tim = () => goi.filter(([m, p]) => m === 'GET' && p === '/argo/tim');
const oth = () => $('[data-oth]');
const othTen = () => oth().querySelectorAll('[data-oth-app]').map((n) => n.getAttribute('data-oth-app'));
const bam = (n) => { assert.ok(n, 'không có nút'); n.click(); };
const cuoi = (s) => { const x = doc.querySelectorAll(s); return x[x.length - 1] || null; };
async function cho(s) { for (let i = 0; i < 60; i++) { const x = cuoi(s); if (x && !(x.closest('.out'))) return x; await ngat(2); } return null; }
const go = async (s) => { const qi = $('[data-q]'); qi.value = s; qi.dispatchEvent(suKien('input')); await ngat(4); };
const goXong = async (s) => { await go(s); await doi(330); await ngat(10); };
const doiEnv = async (e) => { bam(doc.querySelector(`#env-chung [data-env="${e}"]`)); await ngat(20); assert.equal(JIG.env, e); };
const dong = async () => { const d = cuoi('.drawer'); if (d && !d.closest('.out')) { bam(d.querySelector('[data-close]')); await doi(230); } };
const lai = async () => { await go(''); await doi(10); goi.length = 0; giuTim = false; timCho.length = 0; timTra = null; };

test.before(async () => {
  const M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
  JIG = M.JIG;
  JIG.sleep = () => ngat(2);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-argo-tim-'));
  const f = path.join(tmp, 'argo.mjs');
  fs.writeFileSync(f, SRC.replace("from '/ui/jig.js'", `from ${JSON.stringify(pathToFileURL(path.join(G, 'ui/jig.js')).href)}`));
  await import(pathToFileURL(f).href);
  fs.rmSync(tmp, { recursive: true, force: true });
  await ngat(20);
});

test('AC-551 gõ 2 ký tự: 0 /argo/tim; gõ 3 ký tự: chưa gọi trước 300 ms, sau đó đúng 1 lời gọi env=SIT, Project của cửa sổ; khối hiện dưới bảng', async () => {
  await lai();
  assert.ok(oth().hidden, 'mở màn: khối ẩn');
  await goXong('st');
  assert.equal(tim().length, 0, 'gõ 2 ký tự mà gọi /argo/tim');
  assert.ok(oth().hidden);
  await go('sto'); await doi(150);
  assert.equal(tim().length, 0, 'gọi trước 300 ms');
  await doi(200); await ngat(10);
  assert.equal(tim().length, 1);
  assert.deepEqual([tim()[0][2].env, tim()[0][2].q, tim()[0][3]], ['SIT', 'sto', 'pay']);
  assert.ok(!oth().hidden);
  assert.deepEqual(oth().querySelector('.ag-oth-head').children.map(txt), ['Other apps', 'Read only. Sync and Restart stay on apps of this project.']);
  assert.deepEqual(othTen(), ['sit-kho-stock-svc', 'sit-hang-img']);
  assert.equal(el().querySelector('[data-list] [data-oth]'), null, 'khối nằm ngoài bảng');
  // chữ ngoài [a-z0-9._-] (cầu không nhận): không gọi
  await goXong('sto ck');
  assert.equal(tim().length, 1); assert.ok(oth().hidden);
});

test('AC-551 gõ nhanh sto → stock: chỉ kết quả của chữ cuối được vẽ; lời sto về muộn sau stock không đè', async () => {
  await lai();
  giuTim = true;
  await goXong('sto');
  assert.equal(timCho.length, 1);
  assert.equal(txt(oth().querySelector('.empty')), 'Searching Argo for other apps…');
  await goXong('stock');
  assert.equal(timCho.length, 2); assert.deepEqual(timCho.map((x) => x.q), ['sto', 'stock']);
  await tha(1);
  assert.deepEqual(othTen(), ['sit-kho-stock-svc', 'sit-hang-img']);
  await tha(0, { env: 'SIT', url: 'https://argo.gia', apps: [{ ten: 'sit-cu-sto', ns: 'x', sync: 'Synced', health: 'Healthy', ban: '', khop: 'ten' }] });
  assert.deepEqual(othTen(), ['sit-kho-stock-svc', 'sit-hang-img'], 'chữ cũ đè chữ mới');
  // xoá bớt chữ khi lời đang bay: lời về sau không vẽ
  await goXong('stoc'); await go('st'); await doi(10);
  await tha(0);
  assert.ok(oth().hidden, 'q < 3 mà khối còn');
});

test('AC-551 workspace 2 Project: một /argo/tim mỗi chữ, header Project của cửa sổ; khối không có app trong bảng của Project nào; load() và khiWs không gọi /argo/tim', async () => {
  await lai();
  globalThis.gopDs = () => [{ ma: 'pay', ten: 'Pay Core', envs: ['SIT'] }, { ma: 'cfm', ten: 'ClassForMe', envs: ['SIT'] }];
  try {
    window.khiWs(); await ngat(20);
    assert.ok(goi.some(([, p, , h]) => p === '/argo/bang' && h === 'cfm'));
    await goXong('sto'); await goXong('stoc');
    assert.equal(tim().length, 2, 'mỗi chữ một lời gọi dù nhiều Project');
    assert.deepEqual(tim().map((x) => x[3]), ['pay', 'pay']);
    await goXong('web');
    assert.equal(tim().length, 3);
    assert.deepEqual(othTen(), [], 'sit-cfm-web có trong bảng của Project cfm');
    assert.equal(txt(oth().querySelector('.empty')), 'No other app on SIT matches “web”.');
    const n = tim().length;
    window.khiWs(); // không đổi bộ Project: không đọc
    globalThis.gopDs = () => [{ ma: 'pay', ten: 'Pay Core', envs: ['SIT'] }];
    window.khiWs(); await ngat(20); // load(true)
    assert.equal(tim().length, n, 'load() gọi /argo/tim');
    assert.deepEqual(othTen(), ['sit-cfm-web'], 'load() vẽ lại khối từ kết quả đã có: cfm rời workspace thì app hiện ở khối');
  } finally { globalThis.gopDs = undefined; window.khiWs(); await ngat(20); }
});

test('AC-551 Refresh: q < 3 thì 0 /argo/tim; q ≥ 3 thì đúng 1 lời gọi bỏ đệm (moi=1)', async () => {
  await lai();
  await goXong('st'); goi.length = 0;
  bam($('[data-a=refresh]')); await ngat(20);
  assert.equal(tim().length, 0, 'Refresh khi q < 3 gọi /argo/tim');
  assert.ok(goi.some(([, p]) => p === '/argo/bang'));
  await goXong('stock'); goi.length = 0;
  bam($('[data-a=refresh]')); await ngat(20);
  assert.equal(tim().length, 1); assert.equal(tim()[0][2].moi, '1');
});

test('AC-551 đổi env SIT → PT: khối SIT biến ngay, kết quả SIT về muộn không vẽ, gọi lại env=PT', async () => {
  await lai();
  await goXong('stock-svc');
  assert.deepEqual(othTen(), ['sit-kho-stock-svc']);
  giuTim = true;
  bam($('[data-a=refresh]')); await ngat(10); // một lời SIT đang bay
  assert.equal(timCho.length, 1); assert.equal(timCho[0].env, 'SIT');
  await doiEnv('PT');
  assert.ok(!othTen().includes('sit-kho-stock-svc'), 'đổi env còn khối env cũ');
  assert.equal(timCho.length, 2); assert.equal(timCho[1].env, 'PT');
  await tha(0);
  assert.ok(!othTen().some((t) => t.startsWith('sit-')), 'kết quả SIT về muộn được vẽ');
  await tha(0);
  assert.deepEqual(othTen(), ['pt-kho-stock-svc']);
  giuTim = false;
  await doiEnv('SIT'); await ngat(10);
  assert.deepEqual(othTen(), ['sit-kho-stock-svc']);
});

test('AC-551 Compare environments: khối ẩn, 0 /argo/tim; về Latest thì tìm lại', async () => {
  await lai();
  await goXong('stock');
  assert.ok(!oth().hidden);
  goi.length = 0;
  bam($('[data-mode] [data-m=cmp]')); await ngat(10);
  assert.ok(oth().hidden, 'Compare mà hiện khối');
  await goXong('stoc');
  assert.equal(tim().length, 0, 'Compare mà gọi /argo/tim');
  assert.ok(oth().hidden);
  bam($('[data-mode] [data-m=latest]')); await ngat(10);
  assert.equal(tim().length, 1); assert.ok(!oth().hidden);
});

test('AC-551 dòng Other apps: không nút ghi, không ô chọn, không data-app, .ag-item; có Sync, Health, revision, ảnh khớp, Why?, Open in Argo', async () => {
  await lai();
  await goXong('stock');
  const b = oth();
  assert.deepEqual(othTen(), ['sit-kho-stock-svc', 'sit-hang-img']);
  for (const s of ['[data-a]', '[data-a=sync]', '[data-a=restart]', '[data-a=hard]', '[data-a=more]', '[data-a=secret]', '.check', '[data-pick]', '[data-app]', '.ag-item', '.ag-row']) assert.equal(b.querySelectorAll(s).length, 0, s);
  assert.ok(!/Sync…|Restart|Hard refresh|Delete|Reload/.test(txt(b.querySelector('[data-oth-list]'))), txt(b));
  const r = b.querySelector('[data-oth-app="sit-kho-stock-svc"]');
  assert.match(txt(r), /sit-kho-stock-svc ?kho-sit Degraded OutOfSync aaaaaaaa/);
  assert.equal(txt(r.querySelector('[data-o=why]')), 'Why?');
  const a = r.querySelector('a[data-o=argo]');
  assert.ok(a.getAttribute('href').endsWith('/applications/sit-kho-stock-svc'), a.getAttribute('href'));
  assert.equal(txt(a), 'Open in Argo');
  assert.match(txt(b.querySelector('[data-oth-app="sit-hang-img"]')), /stock-img:v2/, 'ảnh khớp');
  mo.length = 0; bam(a); assert.deepEqual(mo, ['https://argo.gia/applications/sit-kho-stock-svc']);
  // bảng không bị lọc thêm dòng: cùng số dòng .ag-item như bảng
  assert.equal($('[data-list]').querySelectorAll('[data-oth-app]').length, 0);
});

test('AC-551 Why? của app tìm thấy: không Sync…, Delete pod…, Delete Secret…, Restart one by one, Actions; có Logs; /argo/vi-sao và log mang Project đã tìm', async () => {
  await lai();
  await goXong('stock'); goi.length = 0;
  bam(oth().querySelector('[data-oth-app="sit-kho-stock-svc"] [data-o=why]'));
  const d = await cho('.drawer'); await ngat(10);
  assert.equal(txt(d.querySelector('h2')), 'Why? · sit-kho-stock-svc');
  assert.match(txt(d.querySelector('.drawer-head')), /read only, outside this project/);
  const vs = goi.filter(([, p]) => p === '/argo/vi-sao');
  assert.equal(vs.length, 1); assert.equal(vs[0][2].app, 'sit-kho-stock-svc'); assert.equal(vs[0][3], 'pay');
  for (const s of ['[data-w=sync]', '[data-w=delpod]', '[data-w=secret]', '[data-w=restart1]']) assert.equal(d.querySelectorAll(s).length, 0, s);
  assert.ok(!d.querySelectorAll('h4').map(txt).includes('Actions'), 'Why? có Actions');
  assert.ok(!/Sync…|Delete pod…|Delete Secret…|Restart one by one/.test(txt(d)), txt(d));
  assert.ok(d.querySelector('[data-w=ask]')); assert.ok(d.querySelector('[data-w=argo]'));
  goi.length = 0;
  bam(d.querySelector('[data-w=logs]')); await doi(240); await ngat(10);
  const lc = goi.filter(([, p]) => p === '/argo/log/c');
  assert.equal(lc.length, 1); assert.equal(lc[0][2].app, 'sit-kho-stock-svc'); assert.equal(lc[0][2].pod, 'stock-svc-7f-a1'); assert.equal(lc[0][3], 'pay');
  assert.ok(goi.filter(([, p]) => /^\/argo\/log/.test(p)).every((x) => x[3] === 'pay'));
  assert.ok(!goi.some(([m]) => m === 'POST'), 'mở Why?, Logs mà ghi');
  await dong();
});

test('AC-551 phím ↓, Enter, x khi khối có dòng: chỉ chạy trên bảng', async () => {
  await lai();
  await goXong('sit');
  assert.ok(othTen().length > 0);
  const nBang = $('[data-list]').querySelectorAll('.ag-item').length;
  assert.equal(nBang, 2);
  doc.activeElement = doc.body;
  phim('ArrowDown'); phim('ArrowDown'); phim('ArrowDown'); phim('ArrowDown');
  assert.equal(el().querySelectorAll('.sel').length, 1);
  assert.ok($('[data-list]').querySelectorAll('.ag-item')[1].querySelector('.ag-row').classList.contains('sel'));
  assert.equal(oth().querySelectorAll('.sel').length, 0);
  phim('x');
  assert.equal($('[data-list]').querySelectorAll('[data-pick]').filter((c) => c.checked).length, 1);
  assert.equal(txt($('[data-selbar]')).startsWith('1 selected'), true);
  phim('Enter');
  const d = await cho('.drawer'); await ngat(6);
  assert.equal(txt(d.querySelector('h2')), 'Why? · sit-pay-ledger');
  await dong();
  bam($('[data-selbar] [data-a=unpick]'));
});

test('AC-551 ba câu khác nhau: đang tìm, rỗng, lỗi (dang-nhap kèm Sign in); cắt 50 thì nói', async () => {
  await lai();
  giuTim = true;
  await goXong('zzz');
  assert.equal(txt(oth().querySelector('.empty')), 'Searching Argo for other apps…');
  await tha(0);
  assert.equal(txt(oth().querySelector('.empty')), 'No other app on SIT matches “zzz”.');
  await goXong('zzzz');
  await tha(0, { loi: 'dang-nhap', cau: '' });
  assert.equal(txt(oth().querySelector('.empty div')), 'Sign in to Argo to see apps.');
  assert.equal(txt(oth().querySelector('[data-o=signin]')), 'Sign in to Argo');
  assert.ok(oth().querySelector('[data-o=signin]'));
  await goXong('zzzzz');
  await tha(0, { loi: 'qua-gio' });
  assert.equal(txt(oth().querySelector('.empty')), 'Argo did not answer in time.');
  assert.equal(oth().querySelector('[data-o=signin]'), null);
  await goXong('stock');
  await tha(0, { env: 'SIT', url: 'https://argo.gia', con: true, apps: [{ ten: 'sit-kho-stock-svc', ns: 'kho-sit', sync: 'Synced', health: 'Healthy', ban: '', khop: 'ten' }] });
  assert.equal(txt(oth().querySelector('.ag-oth-con')), 'Only the first 50 apps are shown. Type more to narrow.');
  // Clear filters ở bảng rỗng bỏ chữ: khối ẩn
  giuTim = false;
});

// ── AC-556: nút «Add this repo to Project…» ──
const X = 'sit-kho-stock-svc';
const timAdd = (them = {}) => (env, s) => ({ env, cum: 'nonprod', url: 'https://argo.gia', q: s, con: false, apps: [
  { ten: X, ns: 'kho-sit', sync: 'OutOfSync', health: 'Degraded', ban: 'a'.repeat(40), anh: ['istio/proxyv2', 'cfm/kho/stock-svc', 'cfm/kho/stock-migrate'], khop: 'ten', goi_y: 'stock-svc', vao_bang: true, ...(them[X] || {}) },
  { ten: 'sit-kho-stock-nohint', ns: 'kho-sit', sync: 'Synced', health: 'Healthy', ban: '', anh: ['cfm/kho/other'], khop: 'ten', goi_y: '', vao_bang: false },
  { ten: 'sit-dup-stock-svc', ns: 'dup-sit', sync: 'Synced', health: 'Healthy', ban: '', anh: ['cfm/dup/stock-svc'], khop: 'ten', goi_y: 'stock-svc', vao_bang: false },
] });
const addOf = (ten) => oth().querySelector(`[data-oth-app="${ten}"] [data-o=add]`);
const bangGoi = () => goi.filter(([m, p]) => m === 'GET' && p === '/argo/bang');
const duAnPost = () => goi.filter(([m, p]) => m !== 'GET' && /^\/du-an\//.test(p));
const toasts = () => doc.querySelectorAll('.toast').filter((t) => !t.classList.contains('out')).map(txt);
const bangTen = () => $('[data-list]').querySelectorAll('[data-app]').map((n) => n.getAttribute('data-app'));
let addGoc;
const addGia = (kq, khi) => { const ds = []; JIG.addRepo = async (o) => { ds.push(o); if (khi) await khi(o); return kq; }; return ds; };
const traAdd = () => { JIG.addRepo = addGoc; };
const xoaX = () => { for (const ma of ['pay', 'cfm']) BANG.SIT[ma] = BANG.SIT[ma].filter((a) => a.ten !== X); };

test('AC-556 nút: goi_y rỗng thì không có; vao_bang false thì tắt kèm lý do; shell chưa có hộp (JIG.addRepo) thì không có', async () => {
  await lai(); addGoc = JIG.addRepo; timTra = timAdd();
  try {
    await goXong('stock');
    assert.deepEqual(othTen(), [X, 'sit-kho-stock-nohint', 'sit-dup-stock-svc']);
    const b = addOf(X);
    assert.ok(b, 'goi_y + vao_bang mà không có nút');
    assert.equal(txt(b), 'Add this repo to Project…');
    assert.ok(!b.hasAttribute('disabled'));
    assert.equal(addOf('sit-kho-stock-nohint'), null, 'goi_y rỗng mà có nút');
    const d = addOf('sit-dup-stock-svc');
    assert.ok(d && d.hasAttribute('disabled'), 'vao_bang false mà nút bật');
    assert.equal(d.parentNode.getAttribute('data-tip'), 'Jig would still not list this app: its name does not end with stock-svc, or another app has the project tag.');
    const ds = addGia({ ok: true, ma: 'pay', repo: 'stock-svc' });
    bam(d); await ngat(10);
    assert.equal(ds.length, 0, 'nút tắt mà vẫn mở hộp');
    JIG.addRepo = undefined;
    await goXong('stoc');
    assert.equal(oth().querySelectorAll('[data-o=add]').length, 0, 'không có JIG.addRepo mà vẫn vẽ nút');
  } finally { traAdd(); }
});

test('AC-556 bấm (workspace 2 Project, tìm ở Project cfm): hộp nhận repo stock-svc, ma cfm, app, env, tên khác từ ảnh; ok thì /argo/bang đúng 1 lần mỗi Project, /argo/tim thêm 1 (moi), app vào bảng và rời khối; không POST /du-an/*', async () => {
  await lai(); addGoc = JIG.addRepo; timTra = timAdd();
  globalThis.gopDs = () => [{ ma: 'pay', ten: 'Pay Core', envs: ['SIT'] }, { ma: 'cfm', ten: 'ClassForMe', envs: ['SIT'] }];
  window.JIG_DU_AN = 'cfm';
  try {
    window.khiWs(); await ngat(20);
    await goXong('stock');
    assert.equal(tim().at(-1)[3], 'cfm');
    let mo_ = null; giuBang = new Promise((r) => { mo_ = r; });
    const ds = addGia({ ok: true, ma: 'cfm', repo: 'stock-svc', gitlab: 'https://gitlab.gia/kho/stock-svc', so: 1 }, async () => { BANG.SIT.cfm.push(app('SIT', X)); });
    goi.length = 0;
    bam(addOf(X)); await ngat(10);
    assert.equal(ds.length, 1);
    assert.deepEqual(ds[0], { repo: 'stock-svc', ung_vien: ['proxyv2', 'stock-migrate'], ma: 'cfm', app: X, env: 'SIT', anh: ['istio/proxyv2', 'cfm/kho/stock-svc', 'cfm/kho/stock-migrate'] });
    // bảng đang đọc lại (cầu giữ /argo/bang): X chưa có dòng bảng nên không có nút Sync/Restart nào của X
    assert.ok(!bangTen().some((k) => k.includes(X)), 'trước khi bảng đọc xong mà X đã có dòng');
    assert.equal(el().querySelectorAll('[data-app]').filter((n) => n.getAttribute('data-app').includes(X))
      .flatMap((n) => [...n.querySelectorAll('[data-a=sync]'), ...n.querySelectorAll('[data-a=restart]')]).length, 0, 'X có nút Sync/Restart trước khi bảng đọc xong');
    mo_(); giuBang = null; await ngat(30);
    const bg = bangGoi();
    assert.deepEqual(bg.map((x) => x[3]).sort(), ['cfm', 'pay'], '/argo/bang không đúng 1 lần mỗi Project');
    assert.ok(bg.every((x) => x[2].moi === '1'), 'đọc lại bảng không bỏ đệm');
    assert.equal(tim().length, 1, 'không tìm lại, hay tìm lại hơn một lần');
    assert.equal(tim()[0][2].moi, '1'); assert.equal(tim()[0][3], 'cfm');
    assert.ok(bangTen().some((k) => k.includes(X)), 'app chưa vào bảng');
    assert.ok(!othTen().includes(X), 'app đã vào bảng mà còn ở khối');
    assert.ok(!toasts().some((t) => t.includes('still does not list')), 'app đã vào bảng mà vẫn cảnh báo');
    assert.deepEqual(duAnPost(), [], 'Argo tự POST /du-an/*');
  } finally { traAdd(); giuBang = null; xoaX(); window.JIG_DU_AN = 'pay'; globalThis.gopDs = undefined; window.khiWs(); await ngat(20); }
});

test('AC-556 huy hay loi: 0 /argo/bang, 0 /argo/tim, không toast của Argo', async () => {
  await lai(); addGoc = JIG.addRepo; timTra = timAdd();
  try {
    await goXong('stock');
    for (const kq of [{ huy: true }, { loi: 'Jig cannot be reached.', cau: null }]) {
      const t0 = toasts().length;
      addGia(kq); goi.length = 0;
      bam(addOf(X)); await ngat(20);
      assert.equal(bangGoi().length, 0, JSON.stringify(kq) + ' mà đọc lại bảng');
      assert.equal(tim().length, 0, JSON.stringify(kq) + ' mà tìm lại');
      assert.equal(toasts().length, t0);
      assert.deepEqual(duAnPost(), []);
    }
  } finally { traAdd(); }
});

test('AC-556 ok mà cầu vẫn không đưa app vào bảng: toast cảnh báo có tên repo, Project và app; không POST /du-an/*', async () => {
  await lai(); addGoc = JIG.addRepo; timTra = timAdd();
  try {
    await goXong('stock');
    addGia({ ok: true, ma: 'pay', repo: 'stock-svc', gitlab: '', so: 1 });
    goi.length = 0;
    bam(addOf(X)); await ngat(30);
    assert.equal(bangGoi().length, 1);
    assert.equal(tim().length, 1);
    const w = toasts().filter((t) => t.includes('still does not list'));
    assert.deepEqual(w, ['stock-svc is in pay now, but Jig still does not list sit-kho-stock-svc: its name does not end with stock-svc, or another app has the project tag.']);
    assert.ok(othTen().includes(X), 'app không vào bảng thì vẫn ở khối');
    assert.deepEqual(duAnPost(), []);
  } finally { traAdd(); }
});

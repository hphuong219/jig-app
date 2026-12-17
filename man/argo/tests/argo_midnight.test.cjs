// FR-192 đến FR-199 (AC-285, AC-286, AC-290, AC-291 phần trang): màn Argo CD của Jig Midnight (man/argo/trang/argo.js, ES module) chạy trên DOM giả
// (tests/dom_gia.cjs, thêm sự kiện nổi bọt và dataset theo thuộc tính) với cầu giả trong fetch: không trình duyệt, không cầu thật, không mạng.
// So nhãn, tập giá trị, hằng số với prototype/screens/argo.js và kiem-ke/argo.md mục B; hành vi đọc theo env, lọc, tìm, chi tiết dòng, hộp ghi, Live tail.
process.env.TZ = 'Asia/Ho_Chi_Minh'; // M-A3: giờ log theo giờ của máy (test đặt giờ VN để so)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { taoDom, suKien, Phan } = require('../../../tests/dom_gia.cjs');

const G = path.join(__dirname, '..', '..', '..');
const SRC = fs.readFileSync(path.join(G, 'man/argo/trang/argo.js'), 'utf8');
const CSS_SRC = fs.readFileSync(path.join(G, 'man/argo/trang/argo.css'), 'utf8');

// DOM giả: sự kiện nổi bọt (giao việc theo e.target.closest như trình duyệt), dataset theo thuộc tính data-*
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
  history: { replaceState() {} }, navigator: { clipboard: { writeText: async (t) => { window.clip = t; } } }, console: { error() {} },
  JIG_ENVS: ['SIT', 'PT', 'PROD'], JIG_DU_AN: 'pay', open: (u) => mo.push(u),
};
window.top = window;
const phim = (key, them = {}) => (nghe.keydown || []).slice().forEach((f) => f(suKien('keydown', { key, ...them })));
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

// ── Cầu giả ──
const pod = (ten, ready, tt = 'Running', khoi_dong = 0) => ({ ten, ready, tt, khoi_dong, luc: new Date(Date.now() - 3 * 3600e3).toISOString(), rs: ten.split('-').slice(0, -1).join('-') });
const SIT = [
  { ten: 'sit-pay-order-svc', repo: 'order-svc', nhom: 'boundaries', ns: 'pay-sit', tag: 'rc-1.2.0', ban: 'a'.repeat(40), health: 'Degraded', sync: 'OutOfSync', chu: 'Deployment "order-svc" exceeded its progress deadline',
    luc: new Date(Date.now() - 5 * 60e3).toISOString(), ai: 'lan', dang: false, rs: 'order-svc-7f9c', deploy: 'order-svc', secret: 'order-svc-env', es: 'order-svc', so_secret: 1, cay_loi: '',
    pods: [pod('order-svc-7f9c-xk2lp', false, 'CrashLoopBackOff', 14), pod('order-svc-7f9c-q8r2m', true)] },
  { ten: 'sit-pay-ledger', repo: 'ledger', nhom: 'boundaries', ns: 'pay-sit', tag: '1234abcd', ban: 'b'.repeat(40), health: 'Healthy', sync: 'Synced', chu: '', luc: new Date(Date.now() - 2 * 3600e3).toISOString(),
    ai: 'minh', dang: false, rs: 'ledger-5d8b', deploy: 'ledger', secret: 'ledger-env', es: '', so_secret: 0, cay_loi: '', pods: [pod('ledger-5d8b-q9wzt', true)] },
  { ten: 'sit-pay-web', repo: 'web', nhom: 'experiences', ns: 'pay-sit', tag: 'rc-2.0.0', ban: 'c'.repeat(40), health: 'Missing', sync: 'OutOfSync', chu: '', luc: '', ai: '', dang: false, rs: '', deploy: '', secret: '', es: '',
    so_secret: 0, cay_loi: '', pods: [] },
  { ten: 'sit-pay-cart', repo: 'cart', nhom: 'boundaries', ns: 'pay-sit', tag: 'rc-0.9.1', ban: 'd'.repeat(40), health: 'Progressing', sync: 'Synced', chu: 'Waiting for rollout to finish', luc: new Date(Date.now() - 3 * 86400e3).toISOString(),
    ai: 'automated', dang: false, rs: 'cart-1a2b', deploy: 'cart', secret: 'cart-env', es: 'cart', so_secret: 1, cay_loi: '', pods: [pod('cart-1a2b-aaaaa', true), pod('cart-1a2b-bbbbb', false, 'ContainerCreating')] },
];
const goi = []; // [phương thức, đường, thân]
let bang = { SIT: { env: 'SIT', cum: 'nonprod', url: 'https://argo.gia', not_set: false, token: { cum: 'nonprod', co: true, con_phut: 300, not_set: false }, luc: '10:42', apps: SIT, trung: {}, khong: [] },
  PT: { env: 'PT', cum: 'nonprod', url: 'https://argo.gia', not_set: false, token: { cum: 'nonprod', co: true, con_phut: 300, not_set: false }, luc: '10:43', apps: [], trung: {}, khong: ['order-svc'] },
  PROD: { env: 'PROD', cum: 'prod', url: '', not_set: true, token: { cum: 'prod', co: false, con_phut: 0, not_set: true }, loi: 'chua-dat', cau: 'Argo PROD: Not set. Add its address in Setup › General.', luc: '10:44' } };
let logDai = null; // AC-515: Show full trả log này ({dong, gio})
let awsTra = null; // AC-707: đáp của GET /argo/vi-sao?phan=aws (null: khoá AWS của order-svc, app khác rỗng)
let hoan = null; // AC-706: (đường, query) → Promise giữ lời đáp, hay null
let tienDo = []; let live = null; let giuaBang = null; // giuaBang: Argo giữa các bước của việc ghi, trả cho GET /argo/bang?repo=
const WHY = { ten: 'sit-pay-order-svc', env: 'SIT', health: 'Degraded', sync: 'OutOfSync', ban: 'a'.repeat(40), chu: 'progress deadline', op: { pha: 'Failed', chu: 'one or more objects failed', bat_dau: '', xong: '', ai: 'lan', hong: [] },
  hong: [{ kind: 'Pod', ten: 'order-svc-7f9c-xk2lp', health: 'Degraded', chu: 'CrashLoopBackOff' }], loi_hong: '', canh: [], loi_canh: 'Your Argo account cannot read events of this app.',
  lech: [{ kind: 'Deployment', ten: 'order-svc', ns: 'pay-sit', tt: 'OutOfSync' }],
  pods: [{ ten: 'order-svc-7f9c-xk2lp', ns: 'pay-sit', health: 'Degraded', chu: 'CrashLoopBackOff', khoi_dong: 14, containers: ['app', 'istio-proxy'], hong: true },
    { ten: 'order-svc-7f9c-q8r2m', ns: 'pay-sit', health: 'Healthy', chu: '', khoi_dong: 0, containers: ['app', 'istio-proxy'], hong: false }],
  secrets: [{ ten: 'order-svc-env', ns: 'pay-sit', es: 'order-svc', aws: 'sit/pay/order-svc' }], quyen_xoa: true, quyen_xoa_cau: '' };
const json = (d) => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => JSON.parse(JSON.stringify(d)) });
let coArgo = true; const coGoi = []; // AC-413: co của hàng argo ở GET /setup/prod (true: có URL Argo PROD); coGoi: mỗi lần trang đọc
window.fetch = async (u, o = {}) => {
  const [p, qs] = String(u).split('?'); const q = new URLSearchParams(qs || '');
  const body = o.body ? JSON.parse(o.body) : null;
  // AC-413 (D-80): GET /setup/prod (C-PROD-1, trường co của AC-410) quyết tab PROD của màn; ngoài goi để các đếm cũ giữ nguyên
  if (p === '/setup/prod') { coGoi.push(coArgo); return json({ ds: [{ nguon: 'argo', trang_thai: coArgo ? 'san_sang' : 'khong_dung', co: coArgo, sua: 'setup:prod:argo' }], co: { argo: coArgo } }); }
  goi.push([o.method || 'GET', p, body || Object.fromEntries(q), (o.headers || {})['X-Jig-Project'] || '']);
  const da = (o.headers || {})['X-Jig-Project'];
  if (hoan) { const w = hoan(p, q); if (w) await w; } // AC-706: test giữ một lời đáp (load chậm, đọc dòng chậm)
  if (p === '/argo/bang' && da) return json(da === 'pay' ? { ...bang.SIT, luc: '10:40', apps: [{ ...SIT[1], ten: 'sit-pay-ledger' }] } : { loi: 'qua-gio', cau: 'Argo did not answer in time.' });
  if (p === '/argo/bang' && q.get('repo') && giuaBang) return json(giuaBang);
  if (p === '/argo/bang') return json(bang[q.get('env')] || { loi: 'env', cau: 'This project has no such environment.' });
  if (p === '/argo/commit') return json({ commit: Object.fromEntries(q.getAll('c').map((c) => { const [r, t] = c.split('='); return [`${r}|${t}`, { id: 'abcdef1234567890', tieu_de: 'Fix ' + r, tac_gia: 'Lan' }]; })) });
  if (p === '/bang') return json({ bang: { 'order-svc': { SIT: { kq: 'SUCCESS', rc: 'rc-1.2.1', so: 9 } } } });
  if (p === '/argo/vi-sao' && q.get('phan') === 'aws') return json(awsTra ? awsTra(q.get('app')) : { ten: q.get('app'), env: 'SIT', aws: q.get('app') === 'sit-pay-order-svc' ? 'sit/pay/order-svc' : '' });
  if (p === '/argo/vi-sao') return json(q.get('app') === 'sit-pay-ledger' ? { ...WHY, ten: 'sit-pay-ledger', health: 'Healthy', sync: 'Synced', lech: [], hong: [], loi_canh: '', pods: [{ ten: 'ledger-5d8b-q9wzt', ns: 'pay-sit', health: 'Healthy', chu: '', khoi_dong: 0, containers: ['app'], hong: false }] } : WHY);
  if (p === '/argo/log/c') { // AC-512: container của một pod, không Why?
    const x = [...WHY.pods, { ten: 'ledger-5d8b-q9wzt', ns: 'pay-sit', containers: ['app'] }].find((y) => y.ten === q.get('pod'));
    return json(x ? { ns: x.ns, containers: x.containers } : { loi: 'khong-pod', cau: 'This pod is no longer in this app. Refresh Why?.' });
  }
  if (p === '/argo/ban') return json({ chu: 'Bump', ai: 'Lan', luc: '' });
  if (p === '/argo/links') return json({ env: 'SIT', app: q.get('app'), svc: [{ ten: 'order-svc', ns: 'pay-sit', kieu: 'ClusterIP', port: 80, url: 'http://order-svc.pay-sit.svc.cluster.local:80/order' }], route: [] });
  if (p === '/argo/xoa/mo') return json({ ma: 'ke-' + body.viec, env: 'SIT', app: body.app, viec: body.viec, secret: { ten: 'order-svc-env', ns: 'pay-sit', es: 'order-svc', aws: 'sit/pay/order-svc' }, pods: body.viec === 'pod' ? [body.pod] : body.viec === 'rs' ? [] : ['order-svc-7f9c-xk2lp', 'order-svc-7f9c-q8r2m'], rs: 'order-svc-7f9c', so_pod: 2, canh: [], co_ma: true, ...(body.viec === 'nap' ? { day_luc: { luc: new Date(Date.now() - 3 * 3600e3).toISOString().replace(/\.\d+Z$/, '+0000'), ai: 'lan', pham_vi: 'env' } } : {}) });
  if (p === '/argo/xoa') return json(body.xac_nhan === 'SIT' ? { ok: true, id: 'viec1' } : { loi: 'sai-env', cau: 'Type SIT to confirm.', giu: true });
  if (p === '/argo/xoa/tien-do') return json(tienDo.length > 1 ? tienDo.shift() : tienDo[0]);
  if (p === '/argo/sync/mo') return json({ ma: 'ke-sync', env: 'SIT', ban: 'e'.repeat(40), dich: 'main', lech: [{ kind: 'Deployment', ten: 'order-svc', bo: false }], dang: false, tu_dong: false, op: { bat_dau: 't0' } });
  if (p === '/argo/sync') return json(o.method === 'POST' ? { ok: true, app: body.app, env: 'SIT' } : { health: 'Healthy', dang: false, op: { bat_dau: 't1', pha: 'Succeeded' } });
  if (p === '/argo/lam-moi') return json({ ok: true, app: body.app, env: 'SIT', health: 'Healthy', sync: 'Synced' }); // FR-217
  if (p === '/argo/log/song') {
    const enc = new TextEncoder(); let ctl;
    const s = new ReadableStream({ start(c) { ctl = c; } });
    live = { aborted: false, push: (x) => ctl.enqueue(enc.encode(JSON.stringify(x) + '\n')), end: () => ctl.close(), q };
    o.signal.addEventListener('abort', () => { live.aborted = true; try { ctl.error(new Error('abort')); } catch { /* đã đóng */ } });
    return new Response(s, { headers: { 'Content-Type': 'application/x-ndjson' } });
  }
  if (p === '/argo/log' && logDai && q.get('full')) return json({ dong: logDai.dong, gio: logDai.gio, tong: logDai.dong.length, cat: false, pod: q.get('pod'), c: q.get('c'), prev: false, full: true }); // AC-515
  if (p === '/argo/log') return json({ dong: ['panic: missing DB_URL'], gio: ['2026-11-30T02:59:59Z'], tong: null, cat: false, pod: q.get('pod'), c: q.get('c'), prev: true, full: false });
  if (p === '/argo/hoi') return json({ ok: true, cau: 'Claude Code is open in Terminal with your question (12 lines) typed in. Read it, then press Return to send.' });
  if (p === '/argo/app') return json({ bang: { 'order-svc': { SIT: [SIT[0]] } }, khong_doc: [], luc: '10:45' }); // AC-413: Compare environments
  return json({ loi: 'Not found' });
};

let JIG, JIG_esc;
let giu = null; // khoá 2,2 giây giữ khung tiến độ sau khi xong
const khoa = () => { let r; const p = new Promise((x) => { r = x; }); giu = { p, mo: () => { giu = null; r(); } }; };
const el = () => view.firstElementChild;
const $ = (s) => el().querySelector(s);
const $$ = (s) => el().querySelectorAll(s);
const txt = (n) => String(n.textContent).replace(/\s+/g, ' ').trim();
const rows = () => $$('.ag-item').map((n) => n.getAttribute('data-app').split('|')[1]);
const bam = (n) => { assert.ok(n, 'không có nút'); n.click(); };
const cuoi = (s) => { const x = doc.querySelectorAll(s); return x[x.length - 1] || null; };
async function cho(s) { for (let i = 0; i < 60; i++) { const x = cuoi(s); if (x && !(x.closest('.out'))) return x; await ngat(2); } return null; }
async function moiEnv(e) { bam(doc.querySelector(`#env-chung [data-env=${e}]`)); await ngat(10); }

test.before(async () => {
  const M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
  JIG = M.JIG; JIG_esc = M.esc;
  JIG.sleep = (ms) => (ms === 2200 && giu ? giu.p : ngat(2)); // đồng hồ giả; 2,2 giây giữ khung tiến độ thì chờ test thả
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-argo-trang-'));
  const f = path.join(tmp, 'argo.mjs');
  fs.writeFileSync(f, SRC.replace("from '/ui/jig.js'", `from ${JSON.stringify(pathToFileURL(path.join(G, 'ui/jig.js')).href)}`));
  await import(pathToFileURL(f).href);
  fs.rmSync(tmp, { recursive: true, force: true });
  await ngat(20);
});

test('FR-192 (AC-285) đầu trang, thanh env, ô tóm tắt, thanh công cụ, bảng 8 cột như prototype; dòng phụ bỏ «on each environment» (M-A6); đọc /argo/bang?env=SIT', () => {
  assert.equal(txt($('.page-head h1')), 'Argo CD');
  assert.equal(txt($('.page-head p')), 'Apps of pay. Jig never prunes; every write asks first.');
  assert.ok(goi.some(([m, p, b]) => m === 'GET' && p === '/argo/bang' && b.env === 'SIT'));
  assert.equal(txt($('[data-token]')), 'Signed in'); assert.equal($('[data-token]').dataset.tip, 'Argo token for NON-PROD · expires in 5 h'); // M-A7
  assert.equal(txt($('[data-read]')), 'Read ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  assert.equal(doc.querySelector('#env-chung').getAttribute('aria-label'), 'Environment');
  assert.deepEqual($$('.ag-stat').map((b) => [b.getAttribute('data-h'), txt(b)]),
    [['Healthy', '1Healthy'], ['Progressing', '1Progressing'], ['Degraded', '1Degraded'], ['OutOfSync', '2OutOfSync'], ['Missing', '1Missing'], ['', '4All apps']]);
  assert.equal($('[data-q]').getAttribute('placeholder'), 'Search service or tag…  /');
  assert.deepEqual($$('[data-grp] button').map(txt), ['All', 'Backend', 'Web']);
  assert.equal(txt($('[data-count]')), '4 apps');
  assert.deepEqual($$('[data-head] > span').map(txt), ['', 'Service', 'Tag', 'Health', 'Sync', 'Pods', 'Last sync', 'Actions']);
  assert.deepEqual(rows(), ['sit-pay-order-svc', 'sit-pay-ledger', 'sit-pay-web', 'sit-pay-cart']); // thứ tự repo của workspace, không xếp
  assert.equal(txt($('.ag-foot')), 'Sync applies what is in Git to the cluster. Reload secrets and Restart write to the cluster and cannot be undone.');
  // lưới cột: đúng hằng của prototype ở hai mốc
  for (const g of ['26px minmax(170px,1fr) 156px 128px 112px 64px 88px 232px', '24px minmax(150px,1fr) 140px 118px 104px 52px 76px 222px']) assert.ok(CSS_SRC.includes(g), g); // hằng của prototype/screens/argo.css
  assert.ok(/@media \(max-width:1320px\)/.test(CSS_SRC));
});

test('FR-192 (AC-285) cột: Service icon theo nhóm, Tag bấm copy, Health có Why? ở Degraded/Missing, Sync, Pods ready/replicas có vạch, Last sync, Actions; app Missing 0 pod', () => {
  const r = (ten) => $(`[data-app="|${ten}"] .ag-row`);
  const o = r('sit-pay-order-svc');
  assert.equal(o.querySelector('.ag-kind').dataset.tip, 'Backend boundary');
  assert.equal(r('sit-pay-web').querySelector('.ag-kind').dataset.tip, 'Web experience');
  assert.equal(txt(o.querySelector('.ag-tag')), 'rc-1.2.0'); assert.equal(o.querySelector('.ag-tag').dataset.tip, 'Copy tag');
  assert.ok(o.querySelector('.ag-why')); assert.ok(r('sit-pay-web').querySelector('.ag-why')); assert.equal(r('sit-pay-ledger').querySelector('.ag-why'), null);
  assert.equal(o.querySelector('.ag-oos').dataset.tip, 'Git wants aaaaaaaa');
  assert.equal(txt(r('sit-pay-ledger').querySelector('.badge.ok')), 'Synced');
  assert.equal(txt(o.querySelector('.ag-pods .mono')), '1/2'); assert.deepEqual(o.querySelectorAll('.ag-pip i').map((i) => i.className), ['bad', 'on']);
  assert.equal(o.querySelector('.ag-pods').dataset.tip, '1 of 2 pods Ready'); assert.ok(o.querySelector('.ag-pods').classList.contains('short'));
  assert.deepEqual(r('sit-pay-cart').querySelectorAll('.ag-pip i').map((i) => i.className), ['on', 'wait']);
  assert.equal(txt(o.querySelector('.ag-ago')), '5 min ago'); assert.equal(o.querySelector('.ag-ago').dataset.tip, 'by lan');
  assert.deepEqual(o.querySelectorAll('.ag-acts button').filter((b) => !b.classList.contains('ag-sync')).map((b) => b.dataset.tip || b.getAttribute('aria-label')), ['Reload secrets', 'Restart pods (delete ReplicaSet)', 'Service links', 'Pod logs', 'More actions']);
  assert.ok(o.querySelector('.ag-sync')); assert.equal(r('sit-pay-ledger').querySelector('.ag-sync'), null);
  const w = r('sit-pay-web');
  assert.equal(txt(w.querySelector('.ag-pods .mono')), '0/0');
  assert.deepEqual(w.querySelectorAll('.ag-acts [data-a]').map((b) => [b.dataset.a, b.disabled]), [['sync', false], ['secret', true], ['restart', true], ['links', false], ['logs', true], ['more', false]]);
  // D-07: ⋯ là icon tô chép từ prototype (screens/argo.js:68), không phải icon nét more của SSH
  assert.equal(w.querySelector('[data-a=more] svg').getAttribute('fill'), 'currentColor');
  // M-A8, M-A9: commit dòng hai của Tag; câu health; not the latest build khi build Jenkins mới nhất khác tag
  assert.equal(txt(o.querySelector('.ag-cm')), 'abcdef12'); assert.equal(o.querySelector('.ag-cm').getAttribute('title'), 'Fix order-svc — Lan');
  assert.equal(txt(o.querySelector('.ag-old')), 'not the latest build');
  assert.match(txt(o.querySelector('.ag-hs')), /exceeded its progress deadline/);
});

test('FR-192 (AC-285) ô tóm tắt lọc, bấm lại bỏ lọc; OutOfSync lọc theo sync; tìm (phím /) và Backend, Web; lọc ra rỗng có Clear filters', async () => {
  bam($('[data-h=Missing]')); assert.deepEqual(rows(), ['sit-pay-web']); assert.equal(txt($('[data-count]')), '1 of 4 apps');
  assert.equal($('[data-h=Missing]').getAttribute('aria-pressed'), 'true');
  bam($('[data-h=Missing]')); assert.equal(rows().length, 4);
  bam($('[data-h=OutOfSync]')); assert.deepEqual(rows(), ['sit-pay-order-svc', 'sit-pay-web']); bam($('[data-h=""]'));
  phim('/'); assert.equal(doc.activeElement, $('[data-q]'));
  const qi = $('[data-q]'); qi.value = 'LEDGER'; qi.dispatchEvent(suKien('input'));
  assert.deepEqual(rows(), ['sit-pay-ledger']); assert.equal(txt($('.ag-name mark')), 'ledger');
  qi.value = 'rc-0.9'; qi.dispatchEvent(suKien('input')); assert.deepEqual(rows(), ['sit-pay-cart']); // tìm trên tên và tag
  qi.value = ''; qi.dispatchEvent(suKien('input'));
  bam($('[data-g=experiences]')); assert.deepEqual(rows(), ['sit-pay-web']);
  bam($('[data-g=boundaries]')); assert.deepEqual(rows(), ['sit-pay-order-svc', 'sit-pay-ledger', 'sit-pay-cart']);
  bam($('[data-h=Healthy]')); qi.value = 'zzz'; qi.dispatchEvent(suKien('input'));
  assert.equal(txt($('[data-list] .empty')), 'No app matches these filters.Clear filters');
  bam($('[data-a=clear]')); assert.equal(rows().length, 4); assert.equal(qi.value, ''); assert.equal($('[data-g=""]').getAttribute('aria-pressed'), 'true');
});

test('M-A9 đầu cột Service và Last sync xếp được (aria-sort, mũi tên), phím s; không có lần sync luôn ở cuối; ↑↓ Enter mở Why?', async () => {
  doc.activeElement = doc.body;
  bam($('[data-sort=sync]')); assert.deepEqual(rows(), ['sit-pay-order-svc', 'sit-pay-ledger', 'sit-pay-cart', 'sit-pay-web']);
  assert.equal($('[data-sort=sync]').parentNode.getAttribute('aria-sort'), 'descending');
  phim('s'); assert.deepEqual(rows(), ['sit-pay-cart', 'sit-pay-ledger', 'sit-pay-order-svc', 'sit-pay-web']);
  bam($('[data-sort=name]')); assert.deepEqual(rows(), ['sit-pay-cart', 'sit-pay-ledger', 'sit-pay-order-svc', 'sit-pay-web']);
  phim('ArrowDown'); phim('ArrowDown'); assert.ok($$('.ag-item')[1].querySelector('.ag-row').classList.contains('sel'));
  phim('Enter'); await ngat(10);
  const d = await cho('.drawer'); assert.equal(txt(d.querySelector('h2')), 'Why? · sit-pay-ledger');
  bam(d.querySelector('[data-close]')); await new Promise((r) => setTimeout(r, 230));
});

test('FR-193 (AC-286) chi tiết dòng: Pods · ReplicaSet, hàng pod (status, restart, Logs, Delete), Resources (AWS secret đọc từ Why?, Revision là revision Git M-A1); 0 pod có câu rỗng', async () => {
  const o = $('[data-app="|sit-pay-order-svc"]');
  o.querySelector('.ag-row .ag-name').click(); await ngat(10); // bấm vùng trống của dòng
  const d = $('[data-app="|sit-pay-order-svc"] .ag-detail');
  assert.equal(txt(d.querySelector('h4')), 'Pods · ReplicaSet order-svc-7f9c');
  assert.deepEqual(d.querySelectorAll('.ag-pod').map((r) => [txt(r.querySelector('.ag-ell')), txt(r.querySelector('.ag-bad,.ag-wait,.muted'))]), [['order-svc-7f9c-xk2lp', 'CrashLoopBackOff'], ['order-svc-7f9c-q8r2m', 'Running']]);
  assert.deepEqual(d.querySelectorAll('.ag-pod .ag-r button').map(txt), ['Logs', 'Delete', 'Logs', 'Delete']);
  assert.deepEqual(d.querySelectorAll('dt').map(txt), ['Deployment', 'Secret', 'Made by', 'AWS secret', 'Revision', 'Synced by']);
  assert.equal(txt(d.querySelector('.ag-lnk')), 'sit/pay/order-svc');
  assert.equal(txt(d.querySelectorAll('dd')[4]), 'aaaaaaaa');
  $('[data-app="|sit-pay-order-svc"] .ag-exp').click(); assert.equal($('[data-app="|sit-pay-order-svc"] .ag-detail'), null);
  $('[data-app="|sit-pay-web"] .ag-exp').click(); await ngat(4);
  assert.equal(txt($('[data-app="|sit-pay-web"] .ag-detail .empty')), 'No pods for this app right now.');
  $('[data-app="|sit-pay-web"] .ag-exp').click();
});

test('AC-707 mở rộng dòng có ExternalSecret: chỉ GET /argo/vi-sao?…phan=aws, không chạy Why?; ô hiện khoá; loi hiện câu why_; rỗng hiện —', async () => {
  const R = '[data-app="|sit-pay-cart"]';
  const o = () => { const d = $(`${R} .ag-detail`); const b = d.querySelector('[data-a=aws]'); return b ? txt(b) : txt(d.querySelector('[data-aws]')); };
  const mo_ = async () => { $(`${R} .ag-exp`).click(); await ngat(10); };
  const dong = async () => { $(`${R} .ag-exp`).click(); await ngat(4); assert.equal($(`${R} .ag-detail`), null); };
  try {
    goi.length = 0; awsTra = () => ({ loi: 'dang-nhap', cau: 'Your Argo sign-in has ended. Sign in to Argo.' });
    await mo_();
    assert.deepEqual(goi.filter(([, p]) => p === '/argo/vi-sao').map(([, , b]) => b), [{ app: 'sit-pay-cart', phan: 'aws' }], 'mở rộng dòng phải gọi đúng một /argo/vi-sao?phan=aws');
    assert.equal(o(), 'Your Argo sign-in has ended. Sign in to Argo.');
    await dong();
    awsTra = () => ({ ten: 'sit-pay-cart', env: 'SIT', aws: '' });
    await mo_(); assert.equal(o(), '—');
    await dong();
    awsTra = () => ({ ten: 'sit-pay-cart', env: 'SIT', aws: 'sit/pay/cart, sit/shared' });
    await mo_(); assert.equal(o(), 'sit/pay/cart, sit/shared');
    assert.equal(goi.filter(([, p, b]) => p === '/argo/vi-sao' && b.phan === 'aws').length, 3);
    assert.ok(!goi.some(([, p, b]) => p === '/argo/vi-sao' && b.phan !== 'aws'), 'mở rộng dòng mà chạy Why? (/argo/vi-sao không phan)');
    await dong();
  } finally { awsTra = null; }
});

test('FR-195 (AC-288), FR-193 (AC-286) Restart pods: hộp như prototype, gõ env, POST /argo/xoa {ma, xac_nhan}; khung tiến độ Step i of n theo tiến độ thật, Finished, toast', async () => {
  goi.length = 0; khoa();
  tienDo = [{ xong: false, buoc: [{ ten: 'Delete ReplicaSet', tt: 'xong' }, { ten: 'New ReplicaSet created', tt: 'dang' }, { tt: 'cho' }, { tt: 'cho' }] },
    { xong: true, ket_qua: 'ok', buoc: [{ ten: 'Delete ReplicaSet', tt: 'xong' }, { ten: 'ReplicaSet order-svc-7f9c made again', tt: 'xong' }, { tt: 'xong' }, { tt: 'xong' }] }];
  bam($('[data-app="|sit-pay-order-svc"] [data-a=restart]'));
  const m = await cho('.backdrop .modal');
  assert.equal(txt(m.querySelector('h2')), 'Restart pods of sit-pay-order-svc?');
  assert.match(txt(m.querySelector('.modal-body')), /Jig deletes ReplicaSet order-svc-7f9c\. Its 2 pods stop at once; Deployment order-svc makes a new ReplicaSet with the same tag rc-1\.2\.0 and new pods\./);
  assert.match(txt(m.querySelector('.modal-body')), /The service is unavailable until the new pods are Ready \(usually 20–60 s\)\. To restart without downtime, open the row and delete pods one by one\./);
  assert.equal(txt(m.querySelector('.field label')), 'Type SIT to confirm');
  const nut = m.querySelectorAll('.modal-foot .btn'); assert.deepEqual(nut.map(txt), ['Cancel', 'Delete ReplicaSet']); assert.ok(nut[1].disabled);
  const gate = m.querySelector('[data-gate]'); gate.value = 'sit'; gate.dispatchEvent(suKien('input')); assert.ok(nut[1].disabled, 'chữ thường không bật');
  gate.value = 'SIT'; gate.dispatchEvent(suKien('input')); assert.ok(!nut[1].disabled);
  bam(nut[1]); await ngat(4);
  assert.deepEqual(goi.filter(([m2]) => m2 === 'POST').map(([, p, b]) => [p, b]), [['/argo/xoa/mo', { app: 'sit-pay-order-svc', viec: 'rs' }], ['/argo/xoa', { ma: 'ke-rs', xac_nhan: 'SIT' }]]);
  const p = $('[data-app="|sit-pay-order-svc"] .ag-prog');
  assert.ok(p); assert.equal(txt(p.querySelector('b')), 'Restart pods');
  assert.deepEqual(p.querySelectorAll('.ag-steps li').map(txt), ['Delete ReplicaSet', 'New ReplicaSet created', 'Pod 1/2 Ready', 'Pod 2/2 Ready']);
  for (let i = 0; i < 30 && !/Finished/.test(txt($('[data-app="|sit-pay-order-svc"] .ag-prog-head') || { textContent: '' })); i++) await ngat(3);
  const q = $('[data-app="|sit-pay-order-svc"] .ag-prog');
  assert.match(txt(q.querySelector('.ag-prog-head')), /Finished.*100%/);
  assert.equal(txt(q.querySelectorAll('.ag-steps li')[1]), 'ReplicaSet order-svc-7f9c made again'); // M-A2
  assert.ok([...doc.querySelectorAll('.toast')].some((t) => /sit-pay-order-svc · Restart pods finished\. 1\/2 pods Ready\./.test(txt(t))));
  giu.mo(); await ngat(6);
  for (let i = 0; i < 20 && $('[data-app="|sit-pay-order-svc"] .ag-prog'); i++) await ngat(3);
  assert.equal($('[data-app="|sit-pay-order-svc"] .ag-prog'), null, 'khung tiến độ mất sau khi xong');
});

test('FR-194 (AC-287) Reload secrets: ba bước với tên thật, câu một pod chỉ khi một pod; bước của cầu (xoá, Ready từng pod) quy về bước prototype', async () => {
  bam($('[data-app="|sit-pay-order-svc"] [data-a=secret]'));
  const m = await cho('.backdrop .modal');
  assert.equal(txt(m.querySelector('h2')), 'Reload secrets of sit-pay-order-svc?');
  assert.deepEqual(m.querySelectorAll('.ag-plan li').map(txt), ['Delete Secret order-svc-env (made by ExternalSecret order-svc)', 'Wait until ExternalSecret makes it again from sit/pay/order-svc',
    'Restart 2 pods one at a time, waiting for each new pod to be Ready']);
  assert.ok(!/This app has one pod/.test(txt(m))); assert.match(txt(m), /Jig cannot undo this\./);
  assert.match(txt(m), /Last secret push from Jig on SIT: 3 h ago by lan\./); // 1.22 (FR-166, Q-M4): day_luc của kế hoạch, giờ dạng +0000 của cầu
  assert.deepEqual(m.querySelectorAll('.modal-foot .btn').map(txt), ['Cancel', 'Reload secrets & restart pods']);
  bam(m.querySelectorAll('.modal-foot .btn')[0]); await new Promise((r) => setTimeout(r, 230));
  const { stepAt, STEPS } = JIG.argo;
  assert.deepEqual(STEPS.nap(2), ['Delete Secret', 'Wait for ExternalSecret', 'Restart pod 1/2', 'Restart pod 2/2', 'Ready']);
  const b = (n) => Array.from({ length: 6 }, (_, i) => ({ tt: i < n ? 'xong' : 'cho' }));
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => stepAt('nap', b(n), false)), [0, 1, 2, 2, 3, 3]);
  assert.equal(stepAt('nap', b(6), true), Infinity);
  assert.deepEqual([0, 1, 2].map((n) => stepAt('pod', b(n), false)), [0, 1, 2]);
});

test('FR-197 (AC-290) Delete pod: hộp, câu một pod không có khi hai pod; Sync: hộp gõ env ở mọi env, diff tag → revision, không prune; theo dõi tới khi xong, toast', async () => {
  $('[data-app="|sit-pay-order-svc"] .ag-exp').click(); await ngat(4);
  bam($('[data-app="|sit-pay-order-svc"] [data-a=delpod]'));
  let m = await cho('.backdrop .modal');
  assert.equal(txt(m.querySelector('h2')), 'Delete pod?'); assert.match(txt(m), /Jig deletes pod order-svc-7f9c-xk2lp\. Kubernetes makes a new pod in its place\./);
  bam(m.querySelectorAll('.modal-foot .btn')[0]); await new Promise((r) => setTimeout(r, 230));
  goi.length = 0;
  bam($('[data-app="|sit-pay-order-svc"] .ag-sync'));
  m = await cho('.backdrop .modal');
  assert.equal(txt(m.querySelector('h2')), 'Sync sit-pay-order-svc?'); assert.ok(!m.classList.contains('danger'));
  assert.match(txt(m), /Argo applies Git to SIT\..*rc-1\.2\.0.*eeeeeeee.*Jig never prunes or deletes resources on Sync\./);
  assert.equal(txt(m.querySelector('.field label')), 'Type SIT to confirm');
  const g = m.querySelector('[data-gate]'); g.value = 'SIT'; g.dispatchEvent(suKien('input')); bam(m.querySelectorAll('.modal-foot .btn')[1]);
  for (let i = 0; i < 40 && !doc.querySelectorAll('.toast').some((t) => /Argo sync finished/.test(txt(t))); i++) await ngat(3);
  assert.deepEqual(goi.filter(([x]) => x === 'POST').map(([, p, b]) => [p, b]), [['/argo/sync/mo', { app: 'sit-pay-order-svc' }], ['/argo/sync', { ma: 'ke-sync', xac_nhan: 'SIT' }]]);
  assert.ok(goi.some(([x, p]) => x === 'GET' && p === '/argo/sync'), 'theo dõi operation');
  assert.ok(doc.querySelectorAll('.toast').some((t) => txt(t) === 'Argo sync finished. sit-pay-order-svc runs rc-1.2.0.'));
});

test('FR-193, AC-513, AC-706 việc ghi một app: giữa bước vẽ dòng từ cây trong tiến độ (không GET /argo/bang); xong thì đúng 1 GET /argo/bang?repo=…&app=…&moi=1, 0 GET cả bảng', async () => {
  const R = '[data-app="|sit-pay-order-svc"]';
  if (!$(`${R} .ag-detail`)) { $(`${R} .ag-exp`).click(); await ngat(4); }
  goi.length = 0; khoa();
  const cay = { rs: 'order-svc-7f9c', deploy: 'order-svc', secret: 'order-svc-env', es: 'order-svc', so_secret: 1, pods: [pod('order-svc-7f9c-n3wpd', false, 'ContainerCreating'), SIT[0].pods[1]] };
  tienDo = [{ xong: false, buoc: [{ ten: 'Delete pod', tt: 'xong' }, { ten: 'New pod is Ready', tt: 'dang' }], cay, app: { health: 'Progressing', sync: 'OutOfSync' } }];
  giuaBang = { ...bang.SIT, apps: [{ ...SIT[0], health: 'Healthy', pods: [pod('order-svc-7f9c-n3wpd', true), SIT[0].pods[1]] }] }; // Argo lúc việc xong (đọc một dòng)
  bam($(`${R} [data-a=delpod]`));
  const m = await cho('.backdrop .modal');
  const g = m.querySelector('[data-gate]'); g.value = 'SIT'; g.dispatchEvent(suKien('input')); bam(m.querySelectorAll('.modal-foot .btn')[1]);
  for (let i = 0; i < 40 && goi.filter(([, p]) => p === '/argo/xoa/tien-do').length < 3; i++) await ngat(3);
  assert.ok(!goi.some(([, p]) => p === '/argo/bang'), 'giữa bước có cây trong tiến độ: không GET /argo/bang nào');
  const r = $(R);
  assert.ok(txt(r.querySelector('.ag-health')).startsWith('Progressing'), 'health của app trong tiến độ'); assert.equal(r.querySelector('.ag-why'), null);
  assert.deepEqual(r.querySelectorAll('.ag-pod').map((x) => [txt(x.querySelector('.ag-ell')), txt(x.querySelector('.ag-bad,.ag-wait,.muted'))]), [['order-svc-7f9c-n3wpd', 'ContainerCreating'], ['order-svc-7f9c-q8r2m', 'Running']]);
  assert.equal(txt(r.querySelector('.ag-pods .mono')), '1/2'); assert.ok(r.querySelector('.ag-prog'), 'khung tiến độ còn');
  tienDo = [{ xong: true, ket_qua: 'ok', buoc: [{ tt: 'xong' }, { tt: 'xong' }, { tt: 'xong' }] }];
  for (let i = 0; i < 40 && !/Finished/.test(txt($(`${R} .ag-prog-head`) || { textContent: '' })); i++) await ngat(3);
  await ngat(6);
  const bg = goi.filter(([m2, p]) => m2 === 'GET' && p === '/argo/bang');
  assert.deepEqual(bg.map(([, , b]) => b), [{ env: 'SIT', repo: 'order-svc', app: 'sit-pay-order-svc', moi: '1' }], 'cuối việc một app: đúng một lần đọc dòng theo tên, không đọc cả bảng');
  assert.ok(txt($(`${R} .ag-health`)).startsWith('Healthy'), 'dòng vẽ theo lần đọc dòng cuối việc');
  assert.ok(doc.querySelectorAll('.toast').some((t) => /sit-pay-order-svc · Delete a pod finished\. 2\/2 pods Ready\./.test(txt(t))), 'toast đếm pod theo dòng vừa đọc');
  giuaBang = null; giu.mo(); await ngat(6);
  for (let i = 0; i < 20 && $(`${R} .ag-prog`); i++) await ngat(3);
  assert.equal($(`${R} .ag-prog`), null);
  bam($('[data-a=refresh]')); await ngat(20);
});

test('FR-193 cầu cũ (tiến độ không có cây): giữa bước vẫn đọc lại riêng dòng (GET /argo/bang?repo=…&moi=1, không app=)', async () => {
  const R = '[data-app="|sit-pay-order-svc"]';
  if (!$(`${R} .ag-detail`)) { $(`${R} .ag-exp`).click(); await ngat(4); }
  goi.length = 0; khoa();
  tienDo = [{ xong: false, buoc: [{ ten: 'Delete pod', tt: 'xong' }, { ten: 'New pod is Ready', tt: 'dang' }] }];
  giuaBang = { ...bang.SIT, apps: [{ ...SIT[0], health: 'Progressing', pods: [pod('order-svc-7f9c-n3wpd', false, 'ContainerCreating'), SIT[0].pods[1]] }] };
  bam($(`${R} [data-a=delpod]`));
  const m = await cho('.backdrop .modal');
  const g = m.querySelector('[data-gate]'); g.value = 'SIT'; g.dispatchEvent(suKien('input')); bam(m.querySelectorAll('.modal-foot .btn')[1]);
  for (let i = 0; i < 40 && !goi.some(([, p, b]) => p === '/argo/bang' && b.repo); i++) await ngat(3);
  await ngat(8);
  assert.ok(goi.some(([x, p, b]) => x === 'GET' && p === '/argo/bang' && b.repo === 'order-svc' && !b.app && b.moi === '1'), 'đọc lại một dòng giữa bước');
  assert.ok(txt($(R).querySelector('.ag-health')).startsWith('Progressing'));
  tienDo = [{ xong: true, ket_qua: 'ok', buoc: [{ tt: 'xong' }, { tt: 'xong' }, { tt: 'xong' }] }];
  for (let i = 0; i < 40 && !/Finished/.test(txt($(`${R} .ag-prog-head`) || { textContent: '' })); i++) await ngat(3);
  assert.ok(!goi.some(([, p, b]) => p === '/argo/bang' && !b.repo), 'không đọc cả bảng');
  giuaBang = null; giu.mo(); await ngat(6);
  for (let i = 0; i < 20 && $(`${R} .ag-prog`); i++) await ngat(3);
  bam($('[data-a=refresh]')); await ngat(20);
});

test('FR-197 (AC-290) Why?: drawer 640, đọc khi mở (M-A5), ba ô, Last sync, Unhealthy resources, Out of sync, nguyên nhân ở pod kèm dòng log cuối, 403 events, nút; Delete Secret only (M-A10)', async () => {
  bam($('[data-app="|sit-pay-order-svc"] .ag-why')); await ngat(12);
  const d = await cho('.drawer');
  assert.equal(d.style['--w'] || d.getAttribute('style'), '--w:640px');
  assert.equal(txt(d.querySelector('h2')), 'Why? · sit-pay-order-svc'); assert.equal(txt(d.querySelector('.drawer-head .muted')), 'pay-sit · read now. Nothing here changes the app.');
  assert.deepEqual(d.querySelectorAll('.ag-why-sum > div').map(txt), ['HealthDegraded', 'SyncOutOfSync', 'Pods1/2']);
  assert.deepEqual(d.querySelectorAll('h4').map(txt), ['Last sync', 'Unhealthy resources', 'Out of sync', 'The cause is in the pod', 'Warning events · last hour', 'Actions']);
  assert.match(txt(d.querySelector('.callout.err')), /Pod order-svc-7f9c-xk2lp is in CrashLoopBackOff \(restarted 14 times\)\. Last log line: ?panic: missing DB_URL/);
  assert.match(txt(d), /Your Argo account cannot read events of this app\./);
  assert.deepEqual(d.querySelectorAll('.ag-why-acts .btn').map(txt), ['Ask Claude', 'Logs of xk2lp', 'Sync…', 'Open in Argo']);
  bam(d.querySelector('[data-w=argo]')); assert.equal(mo.pop(), 'https://argo.gia/applications/sit-pay-order-svc');
  bam(d.querySelector('[data-close]')); await new Promise((r) => setTimeout(r, 230));
});

test('D-19, D-37 (1.22 FR-166, Q-M4): Why? › Unhealthy resources có Delete pod… ở hàng Pod (mở hộp Delete pod? của prototype); Actions có Restart pods one by one (gõ env, Restart pod i/n → Ready); token không xoá được thì khoá kèm lý do', async () => {
  const R = '[data-app="|sit-pay-order-svc"]';
  bam($(`${R} .ag-why`)); await ngat(12);
  let d = await cho('.drawer');
  const res = d.querySelectorAll('h4').find((h) => txt(h) === 'Unhealthy resources').nextElementSibling;
  const dp = res.querySelectorAll('.ag-res [data-w=delpod]');
  assert.deepEqual(dp.map((b) => [txt(b), b.dataset.pod, !!b.disabled]), [['Delete pod…', 'order-svc-7f9c-xk2lp', false]]);
  const acts = d.querySelectorAll('.ag-act');
  assert.deepEqual(acts.map((r) => txt(r.querySelector('.badge'))), ['Secret', 'Pods']);
  assert.equal(txt(acts[1].querySelector('.muted')), 'Restart pods one by one. Jig deletes one pod at a time and waits until its new pod is Ready, so the app keeps serving.');
  assert.equal(txt(acts[1].querySelector('[data-w=restart1]')), 'Restart one by one…'); assert.ok(!acts[1].querySelector('[data-w=restart1]').disabled);
  goi.length = 0;
  bam(dp[0]); await new Promise((r) => setTimeout(r, 230));
  let m = await cho('.backdrop .modal');
  assert.equal(txt(m.querySelector('h2')), 'Delete pod?'); assert.match(txt(m), /Jig deletes pod order-svc-7f9c-xk2lp\. Kubernetes makes a new pod in its place\./);
  assert.deepEqual(goi.filter(([x]) => x === 'POST').map(([, p, b]) => [p, b]), [['/argo/xoa/mo', { app: 'sit-pay-order-svc', viec: 'pod', pod: 'order-svc-7f9c-xk2lp' }]]);
  assert.equal(doc.querySelectorAll('.drawer').filter((x) => !x.closest('.out')).length, 0, 'Why? đóng khi mở hộp ghi');
  bam(m.querySelectorAll('.modal-foot .btn')[0]); await new Promise((r) => setTimeout(r, 230));
  // Restart pods one by one
  goi.length = 0; khoa();
  tienDo = [{ xong: false, buoc: [{ ten: 'Delete pod order-svc-7f9c-xk2lp', tt: 'xong' }, { ten: 'New pod is Ready', tt: 'xong' }, { ten: 'Delete pod order-svc-7f9c-q8r2m', tt: 'dang' }, { tt: 'cho' }] },
    { xong: true, ket_qua: 'ok', buoc: [{ tt: 'xong' }, { tt: 'xong' }, { tt: 'xong' }, { tt: 'xong' }] }];
  bam($(`${R} .ag-why`)); await ngat(12);
  d = await cho('.drawer');
  bam(d.querySelector('[data-w=restart1]')); await new Promise((r) => setTimeout(r, 230));
  m = await cho('.backdrop .modal');
  assert.equal(txt(m.querySelector('h2')), 'Restart pods of sit-pay-order-svc one by one?'); assert.ok(m.classList.contains('danger') || m.closest('.backdrop'));
  assert.match(txt(m.querySelector('.modal-body')), /Jig deletes the 2 pods one at a time\. Kubernetes makes a new pod for each; Jig waits until it is Ready before the next\./);
  assert.deepEqual(m.querySelectorAll('.ag-plan li').map(txt), ['Delete pod order-svc-7f9c-xk2lp, wait for its new pod', 'Delete pod order-svc-7f9c-q8r2m, wait for its new pod']);
  assert.ok(!/This app has one pod/.test(txt(m))); assert.match(txt(m), /Jig cannot undo this\./);
  assert.equal(txt(m.querySelector('.field label')), 'Type SIT to confirm');
  const nut = m.querySelectorAll('.modal-foot .btn'); assert.deepEqual(nut.map(txt), ['Cancel', 'Restart pods one by one']); assert.ok(nut[1].disabled);
  const g = m.querySelector('[data-gate]'); g.value = 'SIT'; g.dispatchEvent(suKien('input')); assert.ok(!nut[1].disabled); bam(nut[1]); await ngat(4);
  assert.deepEqual(goi.filter(([x]) => x === 'POST').map(([, p, b]) => [p, b]), [['/argo/xoa/mo', { app: 'sit-pay-order-svc', viec: 'restart' }], ['/argo/xoa', { ma: 'ke-restart', xac_nhan: 'SIT' }]]);
  const p = $(`${R} .ag-prog`);
  assert.ok(p); assert.equal(txt(p.querySelector('b')), 'Restart pods one by one');
  assert.deepEqual(p.querySelectorAll('.ag-steps li').map(txt), ['Restart pod 1/2', 'Restart pod 2/2', 'Ready']);
  for (let i = 0; i < 30 && !/Finished/.test(txt($(`${R} .ag-prog-head`) || { textContent: '' })); i++) await ngat(3);
  assert.match(txt($(`${R} .ag-prog-head`)), /Finished.*100%/);
  assert.ok([...doc.querySelectorAll('.toast')].some((t) => /sit-pay-order-svc · Restart pods one by one finished\./.test(txt(t))));
  giu.mo(); await ngat(6);
  for (let i = 0; i < 20 && $(`${R} .ag-prog`); i++) await ngat(3);
  const { stepAt, STEPS } = JIG.argo;
  assert.deepEqual(STEPS.restart(2), ['Restart pod 1/2', 'Restart pod 2/2', 'Ready']);
  const b = (n) => Array.from({ length: 4 }, (_, i) => ({ tt: i < n ? 'xong' : 'cho' }));
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => stepAt('restart', b(n), false)), [0, 0, 1, 1, 2]);
  // token không xoá được (can-i no): cả hai nút khoá kèm câu của cầu
  WHY.quyen_xoa = false; WHY.quyen_xoa_cau = 'Your Argo token cannot delete resources of this app.';
  try {
    bam($(`${R} .ag-why`)); await ngat(12);
    d = await cho('.drawer');
    for (const s of ['[data-w=delpod]', '[data-w=restart1]', '[data-w=secret]']) {
      const x = d.querySelector(s); assert.ok(x && x.disabled, s); assert.equal(x.getAttribute('data-tip'), 'Your Argo token cannot delete resources of this app.');
    }
    bam(d.querySelector('[data-close]')); await new Promise((r) => setTimeout(r, 230));
  } finally { WHY.quyen_xoa = true; WHY.quyen_xoa_cau = ''; }
});

test('FR-196 (AC-289 phần trang) Service links: popover 420 từ /argo/links, Copy, Copy port-forward (cổng 80 → 8080), không có HTTPRoute thì câu prototype', async () => {
  bam($('[data-app="|sit-pay-order-svc"] [data-a=links]')); await ngat(8);
  const p = doc.querySelector('.ag-pop'); assert.ok(p); assert.equal(p.style.width, '420px');
  assert.equal(txt(p.querySelector('.ag-lk-u')), 'http://order-svc.pay-sit.svc.cluster.local:80/order');
  assert.match(txt(p), /Service ?internal · ClusterIP/); assert.match(txt(p), /No HTTPRoute\. This service is reachable inside the cluster only\./);
  p.querySelector('[data-act=copy-pf]').click(); await ngat(2);
  assert.equal(window.clip, 'kubectl -n pay-sit port-forward svc/order-svc 8080:80');
  JIG.closePop();
});

test('FR-198 (AC-291 phần trang), AC-512 Pod logs: container qua /argo/log/c, không /argo/vi-sao; drawer 980, Live mặc định qua /argo/log/song (pod khoẻ), giờ của máy (M-A3), mức đoán từ chữ, tìm đếm dòng, lọc mức; đóng thì huỷ luồng', async () => {
  goi.length = 0;
  bam($('[data-app="|sit-pay-ledger"] [data-a=logs]')); await ngat(12);
  const d = await cho('.drawer');
  // AC-512: container đọc qua GET /argo/log/c của đúng pod; mở log từ menu dòng không chạy Why? (/argo/vi-sao)
  assert.deepEqual(goi.filter(([, p]) => p === '/argo/log/c').map(([, , b]) => b), [{ app: 'sit-pay-ledger', pod: 'ledger-5d8b-q9wzt' }]);
  assert.ok(!goi.some(([, p]) => p === '/argo/vi-sao'), 'mở log mà gọi /argo/vi-sao'); assert.equal(d.getAttribute('style'), '--w:980px'); assert.ok(d.classList.contains('ag-log-drawer'));
  assert.match(txt(d.querySelector('.drawer-head')), /Pod logs · sit-pay-ledger.*values that look like passwords or tokens are replaced with \[hidden by Jig\]/);
  assert.ok(live && !live.aborted); assert.equal(live.q.get('pod'), 'ledger-5d8b-q9wzt'); assert.equal(live.q.get('c'), 'app'); assert.match(live.q.get('w'), /^w[a-z0-9]+$/);
  assert.equal(txt(d.querySelector('[data-live-t]')), 'Live');
  live.push({ l: 'served GET /orders', t: '2026-11-30T09:00:00.123Z' });
  live.push({ l: 'WARN redis latency 300ms', t: '2026-11-30T09:00:01.000Z' });
  live.push({ l: 'ERROR cannot connect password=[hidden by Jig]', t: '2026-11-30T09:00:02.000Z' });
  await new Promise((r) => setTimeout(r, 200)); await ngat(4);
  const ln = d.querySelectorAll('.ag-ln');
  assert.deepEqual(ln.map((x) => [txt(x.querySelector('.l-ts')), txt(x.querySelector('.ag-lvl'))]), [['16:00:00.123', 'INFO'], ['16:00:01.000', 'WARN'], ['16:00:02.000', 'ERROR']]);
  assert.equal(txt(d.querySelector('[data-stat]')), '3 lines · ledger-5d8b-q9wzt');
  const qi = d.querySelector('[data-l=q]'); qi.value = 'redis'; qi.dispatchEvent(suKien('input'));
  assert.equal(txt(d.querySelector('[data-hits]')), '1 of 1 lines'); assert.ok(!d.querySelector('[data-l=up]').disabled);
  qi.value = 'khong-co'; qi.dispatchEvent(suKien('input')); assert.equal(txt(d.querySelector('[data-hits]')), 'No line matches'); qi.value = ''; qi.dispatchEvent(suKien('input'));
  bam(d.querySelector('[data-lv=error]')); assert.equal(d.querySelectorAll('.ag-ln').length, 1); assert.equal(txt(d.querySelector('[data-stat]')), '1 lines at error+ · ledger-5d8b-q9wzt');
  assert.deepEqual(d.querySelectorAll('[data-l=lv] button').map(txt), ['All', 'Info+', 'Warn+', 'Error']);
  assert.ok(!d.querySelector('.ag-ln').classList.contains('new'), 'đổi mức vẽ lại, chưa dòng nào mới');
  live.push({ l: 'served GET /orders/2', t: '2026-11-30T09:00:03.000Z' }); await new Promise((r) => setTimeout(r, 200)); await ngat(4);
  assert.equal(d.querySelectorAll('.ag-ln').length, 1); assert.ok(d.querySelector('.ag-ln').classList.contains('new'), 'như tick của prototype: k dòng cuối đang hiện (sau lọc mức) mang .new, k = số dòng của đợt');
  assert.deepEqual(['copy', 'wrap', 're'].map((k) => d.querySelector(`[data-l=${k}]`).getAttribute('aria-label')), ['Copy', 'Wrap', 'Refresh']); // M-A11
  bam(d.querySelector('[data-close]')); await ngat(4);
  assert.ok(live.aborted, 'đóng drawer thì huỷ luồng Live (cầu giết tiến trình con)');
  await new Promise((r) => setTimeout(r, 230));
});

test('FR-198 Live tail: Argo đóng luồng ngay sau mấy dòng cuối thì các dòng đó vẫn được vẽ, rồi Live thành Paused', async () => {
  live = null;
  bam($('[data-app="|sit-pay-ledger"] [data-a=logs]')); await ngat(12);
  const d = await cho('.drawer'); assert.ok(live && !live.aborted);
  live.push({ l: 'served GET /orders page=1', t: '2026-11-30T09:00:00.000Z' });
  await new Promise((r) => setTimeout(r, 60)); await ngat(4);
  assert.equal(d.querySelectorAll('.ag-ln').length, 1);
  live.push({ l: 'served GET /orders page=2', t: '2026-11-30T09:00:01.000Z' }); live.push({ l: 'served GET /orders page=3', t: '2026-11-30T09:00:02.000Z' }); live.end();
  await new Promise((r) => setTimeout(r, 60)); await ngat(6);
  assert.equal(d.querySelectorAll('.ag-ln').length, 3, 'dòng tới sau lần vẽ cuối không mất khi luồng hết');
  assert.equal(txt(d.querySelector('[data-stat]')), '3 lines · ledger-5d8b-q9wzt');
  assert.equal(txt(d.querySelector('[data-live-t]')), 'Paused');
  bam(d.querySelector('[data-close]')); await new Promise((r) => setTimeout(r, 230));
});

test('M-A4, AC-512 Pod logs của pod có restart mà chưa Ready: Previous run bật sẵn, đọc /argo/log?prev=1 một lần, không Live, không /argo/vi-sao', async () => {
  live = null; goi.length = 0;
  bam($('[data-app="|sit-pay-order-svc"] [data-a=logs]')); await ngat(14);
  const d = await cho('.drawer');
  assert.ok(d.querySelector('[data-l=prev]').checked); assert.equal(txt(d.querySelector('[data-live-t]')), 'Paused'); assert.equal(live, null);
  assert.ok(goi.some(([, p, b]) => p === '/argo/log' && b.prev === '1' && b.pod === 'order-svc-7f9c-xk2lp'));
  assert.equal(txt(d.querySelector('.ag-ln .ag-msg')), 'panic: missing DB_URL');
  assert.ok(!goi.some(([, p]) => p === '/argo/vi-sao'), 'AC-512: mở log mà gọi /argo/vi-sao');
  assert.equal(d.querySelectorAll('[data-l=ctr] option').map(txt).join(','), 'app,istio-proxy', 'AC-512: container từ /argo/log/c');
  bam(d.querySelector('[data-close]')); await new Promise((r) => setTimeout(r, 230));
});

// AC-515 (Q1-10 a): Show full của log lớn dựng một cửa sổ ≤ 2 000 dòng, ô tìm chờ 120 ms, đếm khớp một lượt; log ≤ 2 000 dòng đi đường cũ, HTML không đổi
const logGia = (n, dac = {}) => {
  const dong = Array.from({ length: n }, (_, i) => dac[i + 1] || `${i % 37 === 0 ? 'ERROR' : i % 11 === 0 ? 'WARN' : 'INFO'} served GET /${i % 3 ? 'orders' : 'carts'}/${i + 1} in ${i % 300}ms`);
  return { dong, gio: dong.map((_, i) => new Date(Date.UTC(2026, 11, 10, 2, 0, 0) + i * 10).toISOString()) };
};
async function moFull(n, dac) {
  logDai = logGia(n, dac); live = null;
  bam($('[data-app="|sit-pay-ledger"] [data-a=logs]')); await ngat(12);
  const d = await cho('.drawer'); const box = d.querySelector('[data-log]');
  const pd = Object.getOwnPropertyDescriptor(Phan.prototype, 'innerHTML'); const dem = { n: 0 };
  Object.defineProperty(box, 'innerHTML', { configurable: true, get() { return pd.get.call(this); }, set(v) { dem.n++; pd.set.call(this, v); } });
  bam(d.querySelector('[data-l=full]')); await ngat(16);
  return { d, box, dem };
}
const dongCur = (d) => txt(d.querySelector('.ag-ln.cur .ag-msg'));
const dongDau = (d) => txt(d.querySelector('.ag-ln .ag-msg'));
const dongVe = (d) => d.querySelectorAll('.ag-ln').length;

test('AC-515 Show full 50 000 dòng: mở và mỗi phím dựng ≤ 2 000 .ag-ln; 5 phím trong 100 ms một lần vẽ; 2 dòng khớp (10, 49 990), ↑/↓ tới cả hai; cuộn về đầu thấy dòng 1; Copy đủ 50 000 dòng', async () => {
  const K = 'zebra';
  const { d, box, dem } = await moFull(50000, { 10: 'INFO zebra crossing at line 10', 49990: 'WARN zebra crossing at line 49990' });
  assert.ok(live && live.aborted, 'Show full dừng Live');
  assert.ok(dongVe(d) > 0 && dongVe(d) <= 2000, `mở Show full dựng ${dongVe(d)} dòng`);
  assert.equal(txt(d.querySelector('[data-stat]')), '50000 lines · ledger-5d8b-q9wzt');
  assert.equal(txt(d.querySelector('[data-full]')), 'Showing the whole run · 50000 lines');
  assert.equal(txt([...d.querySelectorAll('.ag-ln .ag-msg')].pop()), logDai.dong[49999], 'mở Show full ở cuối log như cũ');
  // 5 phím liền: chưa vẽ ngay, chờ 120 ms sau phím cuối rồi vẽ một lần
  const qi = d.querySelector('[data-l=q]'); const n0 = dem.n;
  for (let i = 1; i <= 5; i++) { qi.value = K.slice(0, i); qi.dispatchEvent(suKien('input')); }
  assert.equal(dem.n, n0, 'phím đầu vẽ ngay, không chờ');
  await new Promise((r) => setTimeout(r, 160)); await ngat(4);
  assert.equal(dem.n - n0, 1, `5 phím trong 100 ms mà vẽ ${dem.n - n0} lần`);
  assert.ok(dongVe(d) <= 2000, `một phím dựng ${dongVe(d)} dòng`);
  assert.equal(txt(d.querySelector('[data-hits]')), '1 of 2 lines');
  assert.equal(dongCur(d), 'INFO zebra crossing at line 10', 'dòng khớp đầu là dòng 10');
  assert.equal(d.querySelectorAll('.ag-ln.cur mark').map(txt).join(), 'zebra');
  // ↑ về dòng khớp cuối (dòng 49 990, ngoài cửa sổ), ↑ nữa về dòng 10; ↓ đi tiếp
  qi.dispatchEvent(suKien('keydown', { key: 'ArrowUp' }));
  assert.equal(dongCur(d), 'WARN zebra crossing at line 49990'); assert.equal(d.querySelector('.ag-ln.cur').getAttribute('data-hit'), '1');
  assert.equal(txt(d.querySelector('[data-hits]')), '2 of 2 lines'); assert.ok(dongVe(d) <= 2000);
  qi.dispatchEvent(suKien('keydown', { key: 'ArrowUp' }));
  assert.equal(dongCur(d), 'INFO zebra crossing at line 10'); assert.equal(d.querySelector('.ag-ln.cur').getAttribute('data-hit'), '0');
  bam(d.querySelector('[data-l=down]')); assert.equal(dongCur(d), 'WARN zebra crossing at line 49990');
  // Enter chạy ngay phần ô tìm đang chờ rồi mới nhảy
  qi.value = 'zebra crossing at line'; qi.dispatchEvent(suKien('input')); const n1 = dem.n;
  qi.dispatchEvent(suKien('keydown', { key: 'Enter' }));
  assert.ok(dem.n > n1, 'Enter không chạy phần đang chờ'); assert.equal(txt(d.querySelector('[data-hits]')), '2 of 2 lines');
  await new Promise((r) => setTimeout(r, 160)); assert.equal(txt(d.querySelector('[data-hits]')), '2 of 2 lines', 'phần chờ không chạy lại sau Enter');
  // Đếm khớp bằng cách cũ (filter + RegExp 'ig' mỗi dòng) trên cùng dữ liệu
  for (const k of ['orders/1', 'ERROR', 'GET /carts/4', '(x', 'zebra']) {
    qi.value = k; qi.dispatchEvent(suKien('input')); await new Promise((r) => setTimeout(r, 140));
    const cu = logDai.dong.filter((x) => new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig').test(x)).length;
    assert.equal(txt(d.querySelector('[data-hits]')), cu ? `1 of ${cu} lines` : 'No line matches', `«${k}»`);
    assert.ok(dongVe(d) <= 2000);
  }
  // Cuộn: xuống gần cuối thì cửa sổ dời theo, về scrollTop 0 thì thấy dòng 1
  box.scrollTop = 45000 * 18; box.dispatchEvent(suKien('scroll')); await new Promise((r) => setTimeout(r, 40));
  assert.ok(Number((dongDau(d).match(/\/(\d+) in/) || [])[1]) > 40000, `cuộn xuống mà cửa sổ ở «${dongDau(d)}»`);
  box.scrollTop = 0; box.dispatchEvent(suKien('scroll')); await new Promise((r) => setTimeout(r, 40));
  assert.equal(dongDau(d), logDai.dong[0], 'cuộn về đầu không thấy dòng 1'); assert.ok(dongVe(d) <= 2000);
  const pad = d.querySelectorAll('.ag-pad'); assert.equal(pad.length, 2); assert.match(pad[1].getAttribute('style'), /^display:block;height:\d+px$/);
  // Copy lấy mọi dòng đang lọc, không chỉ cửa sổ
  qi.value = ''; qi.dispatchEvent(suKien('input')); await new Promise((r) => setTimeout(r, 140));
  bam(d.querySelector('[data-l=copy]')); await ngat(4);
  assert.equal(window.clip.split('\n').length, 50000); assert.equal(window.clip, logDai.dong.join('\n'));
  bam(d.querySelector('[data-close]')); await new Promise((r) => setTimeout(r, 230)); logDai = null;
});

test('AC-515 log ≤ 2 000 dòng: Show full 300 dòng vẽ đúng HTML của bản cũ (cả khi tìm), ô tìm không chờ, không phần đệm', async () => {
  const { d, box } = await moFull(300, { 7: 'ERROR panic: zebra' });
  const p = (n, w = 2) => String(n).padStart(w, '0');
  const cu = (q) => logDai.dong.map((x, i) => { // map của paint trước AC-515
    const lv = /\berror\b|\bpanic\b/i.test(x) ? 'error' : /\bwarn\b/i.test(x) ? 'warn' : 'info', t = new Date(logDai.gio[i]);
    const hit = q && x.toLowerCase().includes(q.toLowerCase()); let m = JIG_esc(x); if (hit) m = m.replace(new RegExp(JIG_esc(q), 'ig'), (y) => `<mark>${y}</mark>`);
    return `<span class="ag-ln lv-${lv} ${hit ? 'hit' : ''}" ${hit ? 'data-hit="0"' : ''}><span class="l-ts">${p(t.getHours())}:${p(t.getMinutes())}:${p(t.getSeconds())}.${p(t.getMilliseconds(), 3)}</span><span class="ag-lvl">${lv.toUpperCase()}</span><span class="ag-msg">${m}</span></span>`;
  }).join('');
  const chuan = (h) => { const x = doc.createElement('pre'); x.innerHTML = h; return x.innerHTML; };
  assert.equal(dongVe(d), 300); assert.equal(d.querySelectorAll('.ag-pad').length, 0);
  assert.equal(box.innerHTML, chuan(cu('')));
  const qi = d.querySelector('[data-l=q]'); qi.value = 'zebra'; qi.dispatchEvent(suKien('input'));
  assert.equal(txt(d.querySelector('[data-hits]')), '1 of 1 lines', 'log nhỏ: ô tìm vẽ ngay như cũ');
  assert.equal(box.innerHTML.replace(' cur', ''), chuan(cu('zebra')));
  bam(d.querySelector('[data-close]')); await new Promise((r) => setTimeout(r, 230)); logDai = null;
});

test('FR-192, FR-194 (AC-287), M-A12 menu ⋯: 8 mục đúng thứ tự (Hard refresh sau Sync…), Sync… khoá khi Synced kèm chữ Synced; Open in Argo mở URL của cụm', async () => {
  bam($('[data-app="|sit-pay-ledger"] [data-a=more]')); await ngat(2);
  const p = doc.querySelector('.ag-pop'); assert.equal(p.style.width, '230px');
  assert.deepEqual(p.querySelectorAll('button').map((b) => [txt(b), b.disabled]), [['Sync…Synced', true], ['Hard refreshGit & cluster', false], ['Why?health & events', false], ['Ask Claude', false], ['Reload secrets…', true], ['Restart pods…ReplicaSet', false], ['Pod logs', false], ['Open in Argo', false]]); // FR-194: Secret ledger-env làm tay (không ExternalSecret) thì Reload secrets khoá
  const key = $('[data-app="|sit-pay-ledger"] [data-a=secret]'); assert.equal(key.disabled, true);
  assert.equal(key.dataset.tip, 'Secret ledger-env was made by hand, not by ExternalSecret. Deleting it would lose it, so Jig does not.'); // câu 1.22 (argo_xoa TEXT tay)
  assert.equal($('[data-app="|sit-pay-order-svc"] [data-a=secret]').disabled, false);
  p.querySelector('[data-act=argo]').click(); assert.equal(mo.pop(), 'https://argo.gia/applications/sit-pay-ledger');
});

test('FR-217 (AC-328) Hard refresh từ menu ⋯: đúng 1 POST /argo/lam-moi {app}, không hộp gõ env, không đường ghi khác; dòng Refreshing lúc chờ; toast finished', async () => {
  goi.length = 0;
  bam($('[data-app="|sit-pay-ledger"] [data-a=more]')); await ngat(2);
  bam(doc.querySelector('.ag-pop [data-act=hard]'));
  assert.equal(txt($('[data-app="|sit-pay-ledger"] .badge.run')), 'Refreshing');
  assert.equal($('[data-app="|sit-pay-ledger"] .ag-prog'), null, 'không khung bước');
  await ngat(14);
  assert.equal(doc.querySelector('.backdrop [data-gate]'), null, 'không hộp gõ env');
  assert.deepEqual(goi.filter(([m]) => m === 'POST').map(([m, p, b]) => [m, p, b]), [['POST', '/argo/lam-moi', { app: 'sit-pay-ledger' }]]);
  assert.ok(goi.some(([m, p, b]) => m === 'GET' && p === '/argo/bang' && b.moi === '1'), 'đọc lại bảng');
  assert.ok(doc.querySelectorAll('.toast').some((t) => txt(t) === 'Hard refresh of sit-pay-ledger finished.'));
  assert.equal(JIG.argo.JOBS.size, 0);
});

test('FR-192 env không có app: «No Argo apps on PT.», dòng repo không có app (L2); FR-172, FR-199 (AC-292) env PROD chưa có địa chỉ: Not set, chip Not set, nút về Setup › General', async () => {
  await moiEnv('PT');
  assert.equal(txt($('[data-list] .empty')), 'No Argo apps on PT.'); assert.equal(txt($('[data-none]')), '1 repo has no app on PT: order-svc.');
  await moiEnv('PROD');
  assert.match(txt($('[data-list] .empty')), /Argo PROD: Not set\. Add its address in Setup › General\.Open Setup › General/);
  assert.equal(txt($('[data-token]')), 'Not set'); assert.match(txt($('[data-read]')), /PROD · every write needs the env name/);
  bam($('[data-a=setup]')); assert.equal(window.location.hash, '#setup/general');
  bang.SIT = { ...bang.SIT, loi: 'dang-nhap', cau: 'Your Argo sign-in has ended. Sign in to Argo.', apps: undefined, token: { cum: 'nonprod', co: false, con_phut: 0 } };
  await moiEnv('SIT');
  assert.match(txt($('[data-list] .empty')), /Your Argo sign-in has ended\. Sign in to Argo\.Sign in to Argo/); assert.equal(txt($('[data-token]')), 'Not signed in');
});

test('FR-169, FR-215: chỉ JIG.argo là tên mới; icon chỉ qua icon(), brand(); nhãn mục B của kiểm kê có nguyên văn trong mã', () => {
  assert.ok(JIG.argo && JIG.argo.LEVEL('panic: x') === 'error' && JIG.argo.LEVEL('Warning: y') === 'warn' && JIG.argo.LEVEL('hello') === 'info' && JIG.argo.LEVEL('DEBUG q') === 'debug');
  // D-63: request HTTP 4xx, 5xx là Error như prototype (screens/argo.js:438); 2xx, 3xx là Info; số 404 không đứng sau đường dẫn thì không tính
  assert.deepEqual(['[HttpRequest] GET /api/v1/store/0 404 Not Found', 'POST /api/v1/order 503 Service Unavailable', '[HttpRequest] GET /api/v1/store/120 200 14ms', 'GET /x 301 Moved', 'took 404 ms'].map(JIG.argo.LEVEL),
    ['error', 'error', 'info', 'info', 'info']);
  assert.doesNotMatch(SRC, /<svg/);
  for (const s of ['Search service or tag…  /', 'No app matches these filters.', 'Clear filters', 'No pods for this app right now.', 'Reading Argo…', 'PROD · every write needs the env name',
    'Restart pods (delete ReplicaSet)', 'Service links', 'More actions', 'Show pods of', 'Web experience', 'Backend boundary', 'Copy tag', 'Git wants', 'pods Ready',
    'internal · ', 'Copy port-forward', 'Open it from your Mac', 'No HTTPRoute. This service is reachable inside the cluster only.', 'health & events',
    'Reload secrets & restart pods', 'Delete ReplicaSet', 'This app has one pod, so it is down until the new pod is Ready.', 'Users see the restart.', 'Jig cannot undo this.',
    'Argo applies Git to', 'Jig never prunes or deletes resources on Sync.', 'read now. Nothing here changes the app.', 'The cause is in the pod', 'Warning events · last hour',
    'No warning events in the last hour.', 'values that look like passwords or tokens are replaced with [hidden by Jig]', 'Log of the container before its last restart', 'Previous run',
    'Downloading…', 'Search log…', 'No line matches', 'Previous · ⇧↵', 'Next · ↵', 'Info+', 'Warn+', 'No line matches this level.', 'The container has written no log yet.', 'Jump to latest',
    'Showing the last 200 lines · ', 'Show full', 'Showing the whole run · ', 'Copied tag', 'Copied AWS secret name', 'Copied service URL', 'Copied command', 'Copied URL',
    'in your browser', 'in Argo CD', 'finished.', 'Argo sync finished.', 'Saved to Downloads: ']) assert.ok(SRC.includes(s), s);
});

test('FR-192 (L2) workspace nhiều Project: mỗi Project một lời gọi kèm header của nó, cột Project, Project đọc hỏng thì câu kèm tên, phần kia còn; ghi theo Project của dòng', async () => {
  bang.SIT = { ...bang.SIT, loi: undefined, cau: undefined, apps: SIT, token: { cum: 'nonprod', co: true, con_phut: 300 } };
  globalThis.gopDs = () => [{ ma: 'pay', ten: 'Pay Core', envs: ['SIT'] }, { ma: 'cfm', ten: 'ClassForMe', envs: ['SIT'] }];
  goi.length = 0;
  window.khiWs(); await ngat(20);
  assert.deepEqual(goi.filter(([, p2]) => p2 === '/argo/bang').map((g) => g[3]).sort(), ['cfm', 'pay']);
  assert.deepEqual($$('[data-head] > span').map(txt), ['', 'Project', 'Service↑', 'Tag', 'Health', 'Sync', 'Pods', 'Last sync', 'Actions']); // xếp theo Service từ test trước vẫn giữ
  assert.ok($('[data-card]').classList.contains('ag-many'));
  assert.deepEqual($$('.ag-item').map((n) => [n.getAttribute('data-app'), txt(n.querySelector('.ag-proj'))]), [['pay|sit-pay-ledger', 'Pay Core']]);
  assert.match(txt($('[data-note]')), /ClassForMe: Argo did not answer in time\./); assert.equal($('[data-note]').hidden, false);
  goi.length = 0;
  bam($('[data-app="pay|sit-pay-ledger"] [data-a=links]')); await ngat(8);
  assert.deepEqual(goi.filter(([, p2]) => p2 === '/argo/links').map((g) => g[3]), ['pay']);
  JIG.closePop();
  globalThis.gopDs = undefined;
});

// AC-379 (FR-237, C-PROD-1): env cụm PROD đọc dòng Argo PROD của prod_access ở src của /argo/bang. Chưa san_sang (thiếu token, JWT hết hạn, 401, 403, treo,
// đang kiểm, không có src) thì mọi nút ghi tắt kèm lý do (hàng, menu ⋯, Why?, thanh chọn), gỡ disabled bằng tay cũng không POST; callout kèm Open Setup; đọc thì vẫn được.
test('AC-379 Argo PROD chưa sẵn sàng: nút ghi tắt kèm lý do, callout Open Setup tới setup:prod:argo, không POST ghi; san_sang thì bật; dang_kiem đọc lại src', async () => {
  const goc = bang.PROD;
  const apps = SIT.map((a) => ({ ...a, ten: a.ten.replace(/^sit-/, 'prod-'), ns: 'pay-prod' }));
  const row = (ly) => ({ nguon: 'argo', trang_thai: ly[0], ma: ly[1], ly_do: ly[2], danh_tinh: null, sua: 'setup:prod:argo', luc: 0 });
  const CA = [
    ['thieu', 'thieu_token', 'No Argo PROD token. Sign in to Argo PROD in Setup.'],
    ['het_phien', '401', 'Your Argo PROD sign-in has ended. Sign in to Argo PROD in Setup.'], // JWT hết hạn và 401 cùng het_phien (cầu)
    ['tu_choi', '403', 'Argo PROD refused this token.'],
    ['loi', 'qua_gio', 'Cannot reach Argo PROD. Check your VPN or network.'], // treo
  ];
  const datBang = (src) => { bang.PROD = { env: 'PROD', cum: 'prod', url: 'https://argo-prod.gia', not_set: false, token: { cum: 'prod', co: true, con_phut: 30, not_set: false }, luc: '10:44', apps, trung: {}, khong: [], ...(src === undefined ? {} : { src }) }; };
  const R = '[data-app="|prod-pay-order-svc"]';
  const ghiPost = () => goi.filter(([m, p]) => m === 'POST' && /^\/argo\/(sync|xoa)/.test(p));
  const kiemTat = async (ly, nhan) => {
    // hàng: Sync, Reload secrets, Restart pods, Delete pod (chi tiết dòng) tắt, mang data-pg-tat và lý do; Logs, Links, More vẫn bật
    for (const k of ['sync', 'secret', 'restart']) {
      const b = $(`${R} [data-a=${k}]`); assert.equal(b.disabled, true, `${nhan}: hàng ${k}`); assert.ok(b.hasAttribute('data-pg-tat'), `${nhan}: ${k} data-pg-tat`);
      assert.equal(b.getAttribute('aria-describedby'), 'pg-argo'); assert.equal(b.dataset.tip, ly);
    }
    for (const k of ['logs', 'links', 'more']) assert.equal($(`${R} [data-a=${k}]`).disabled, false, `${nhan}: ${k} là đọc`);
    // callout: lý do và Open Setup tới dòng Argo của hộp PROD access
    const pg = $('[data-pg]'); assert.equal(pg.hidden, false, nhan); assert.ok(txt(pg).includes(ly === 'Checking access…' ? 'Checking access to Argo CD PROD…' : ly), `${nhan}: callout có lý do`);
    if (nhan !== 'dang_kiem' && nhan !== 'không src') { const f = pg.querySelector('[data-pg-fix]'); assert.equal(f.getAttribute('data-pg-fix'), 'setup:prod:argo'); assert.equal(txt(f), 'Open Setup'); }
    // menu ⋯: Sync…, Reload secrets…, Restart pods… tắt; Hard refresh, Why?, Ask Claude, Pod logs, Open in Argo bật
    bam($(`${R} [data-a=more]`)); await ngat(2);
    const p = doc.querySelector('.ag-pop');
    assert.deepEqual(p.querySelectorAll('button').map((b) => [b.dataset.act, b.disabled]),
      [['sync', true], ['hard', false], ['why', false], ['ask', false], ['secret', true], ['restart', true], ['logs', false], ['argo', false]], nhan);
    phim('Escape'); doc.querySelectorAll('.ag-pop').forEach((x) => x.remove()); await ngat(2);
    // thanh chọn: Sync, Restart pods, Reload secrets tắt kèm lý do; Hard refresh bật
    bam($(`${R} [data-pick]`)); await ngat(2);
    const lo = (k) => $(`[data-selbar] [data-lo=${k}]`);
    for (const k of ['sync', 'rs', 'nap']) { assert.equal(lo(k).disabled, true, `${nhan}: lô ${k}`); assert.equal(lo(k).parentNode.dataset.tip, ly); }
    assert.equal(lo('hard').disabled, false, `${nhan}: Hard refresh lô là đọc`);
    bam($('[data-selbar] [data-a=unpick]')); await ngat(2);
    // Why?: đọc được; Sync…, Delete pod…, Delete Secret…, Restart one by one tắt kèm lý do
    bam($(`${R} .ag-why`)); await ngat(12);
    const d = await cho('.drawer');
    for (const w of ['sync', 'secret', 'restart1', 'delpod']) { const b = d.querySelector(`[data-w=${w}]`); assert.ok(b, `${nhan}: Why có ${w}`); assert.equal(b.disabled, true, `${nhan}: Why ${w}`); }
    assert.equal(d.querySelector('[data-w=restart1]').dataset.tip, ly);
    bam(d.querySelector('[data-close]')); await new Promise((r) => setTimeout(r, 230));
    // gỡ disabled bằng tay rồi bấm (và phím tắt đi qua cùng hàm): không mở kế hoạch nào, toast lý do
    goi.length = 0;
    for (const k of ['sync', 'restart', 'secret']) { const b = $(`${R} [data-a=${k}]`); b.removeAttribute('disabled'); b.disabled = false; b.click(); await ngat(4); }
    assert.deepEqual(ghiPost(), [], `${nhan}: không POST ghi`);
    assert.equal(doc.querySelector('.backdrop [data-gate]'), null, `${nhan}: không hộp gõ env`);
  };
  try {
    for (const c of CA) {
      datBang(row(c)); await moiEnv('PROD'); await ngat(10);
      await kiemTat(c[2], c[0]);
    }
    // Open Setup của callout: tới dòng Argo của hộp PROD access
    datBang(row(CA[0])); await moiEnv('SIT'); await moiEnv('PROD'); await ngat(10);
    window.location.hash = '#argo';
    const fix = $('[data-pg] [data-pg-fix]'); fix.click(); // DOM giả không nổi bọt tới document: chuyển sự kiện cho bộ nghe chung của AC-369 như trình duyệt
    if (window.location.hash === '#argo') { const ev = Object.assign(suKien('click'), { target: fix }); (doc.nghe.click || []).forEach((f) => f(ev)); }
    assert.equal(window.location.hash, '#setup/prod-argo');
    // không có src (cầu cũ) hay dang_kiem: «Checking access…», nút ghi tắt; dang_kiem đọc lại src sau 1,5 s, thành san_sang thì nút bật, callout ẩn
    datBang(undefined); await moiEnv('SIT'); await moiEnv('PROD'); await ngat(10);
    await kiemTat('Checking access…', 'không src');
    datBang({ nguon: 'argo', trang_thai: 'dang_kiem', ma: null, ly_do: 'Checking access…', danh_tinh: null, sua: 'setup:prod:argo', luc: 0 });
    await moiEnv('SIT'); await moiEnv('PROD'); await ngat(10);
    await kiemTat('Checking access…', 'dang_kiem');
    assert.match(txt($('[data-pg]')), /Checking access to Argo CD PROD…/);
    bang.PROD = { ...bang.PROD, src: { nguon: 'argo', trang_thai: 'san_sang', ma: null, ly_do: '', danh_tinh: 'lan@cfm', sua: 'setup:prod:argo', luc: 0 } };
    const truoc = goi.filter(([m, p, b]) => m === 'GET' && p === '/argo/bang' && b.env === 'PROD').length;
    for (let i = 0; i < 40 && $(`${R} [data-a=sync]`).hasAttribute('data-pg-tat'); i++) await new Promise((r) => setTimeout(r, 100)); // nút vừa bị gỡ disabled bằng tay ở trên
    assert.ok(goi.filter(([m, p, b]) => m === 'GET' && p === '/argo/bang' && b.env === 'PROD').length > truoc, 'đọc lại src');
    assert.equal($(`${R} [data-a=sync]`).disabled, false); assert.equal($('[data-pg]').hidden, true);
    // san_sang: nút ghi bật, không data-pg-tat; Sync mở kế hoạch thật
    datBang({ nguon: 'argo', trang_thai: 'san_sang', ma: null, ly_do: '', danh_tinh: 'lan@cfm', sua: 'setup:prod:argo', luc: 0 }); await moiEnv('SIT'); await moiEnv('PROD'); await ngat(10);
    for (const k of ['sync', 'secret', 'restart']) { const b = $(`${R} [data-a=${k}]`); assert.equal(b.disabled, false, `san_sang: ${k}`); assert.equal(b.hasAttribute('data-pg-tat'), false); }
    goi.length = 0; bam($(`${R} [data-a=sync]`)); await ngat(6);
    assert.deepEqual(ghiPost().map(([m, p]) => p), ['/argo/sync/mo'], 'san_sang: mở kế hoạch Sync');
    const bd = await cho('.backdrop'); if (bd) { const hb = bd.querySelector('[data-i="0"]') || bd.querySelector('.btn'); if (hb) hb.click(); phim('Escape'); await ngat(4); }
    // env cụm nonprod: không đọc src, không callout
    await moiEnv('PT'); assert.equal($('[data-pg]').hidden, true);
  } finally {
    bang.PROD = goc; doc.querySelectorAll('.backdrop').forEach((x) => x.remove());
    await moiEnv('SIT');
  }
});

// ── AC-413 (D-80, FR-243, FR-246): tab PROD của Argo theo URL Argo PROD (co của hàng argo ở GET /setup/prod), không theo Project khai PROD ──
// Fixture JIG_ENVS vẫn có PROD (Project cũ khai PROD): màn bỏ PROD đó, chỉ thêm PROD khi co. Mỗi test tự dựng màn (bien_lai chạy theo tên).
const tabs = () => doc.querySelectorAll('#env-chung [data-env]').map((b) => b.getAttribute('data-env'));
const chon = () => (doc.querySelector('#env-chung [aria-selected=true]') || { getAttribute: () => '' }).getAttribute('data-env');
async function moLai(co, env) {
  coArgo = co; if (env !== undefined) JIG.env = env;
  const h = doc.createElement('div'); view.replaceChildren(h); JIG.screens.argo.render(h, { envs: window.JIG_ENVS }); await ngat(20);
}
const docBang = (e) => goi.filter(([m, p, b]) => m === 'GET' && p === '/argo/bang' && b.env === e).length;

test('AC-413 F1/F2: không URL Argo PROD (co false) thì không có tab PROD dù Project khai PROD, Compare không cột PROD; có URL thì tab PROD đứng cuối, cột PROD có', async () => {
  try {
    await moLai(false, 'SIT');
    assert.deepEqual(tabs(), ['SIT', 'PT'], 'co false: không tab PROD');
    assert.equal(doc.querySelector('[data-env="PROD"]'), null);
    bam($('[data-m=cmp]')); await ngat(10);
    assert.deepEqual($$('.ag-cmp .row.head > span').map(txt), ['Repo', 'SIT', 'PT'], 'co false: Compare không cột PROD');
    assert.match($('.ag-cmp .row.head').getAttribute('style'), /repeat\(2,/);
    bam($('[data-m=latest]')); await ngat(4);
    await moLai(true, 'SIT');
    assert.deepEqual(tabs(), ['SIT', 'PT', 'PROD'], 'co true: tab PROD cuối');
    bam($('[data-m=cmp]')); await ngat(10);
    assert.deepEqual($$('.ag-cmp .row.head > span').map(txt), ['Repo', 'SIT', 'PT', 'PROD'], 'co true: Compare có cột PROD');
    bam($('[data-m=latest]')); await ngat(4);
  } finally { coArgo = true; }
});

test('AC-413 F4: mở màn khi env nhớ là SIT (có URL) thì vẫn SIT, không thành PROD; env nhớ là PROD của cửa sổ thì chờ co rồi chọn lại PROD, không đọc SIT trước', async () => {
  try {
    goi.length = 0;
    await moLai(true, 'SIT');
    assert.equal(JIG.env, 'SIT'); assert.equal(chon(), 'SIT');
    assert.equal(docBang('PROD'), 0, 'không đọc PROD'); assert.equal(docBang('SIT'), 1);
    goi.length = 0;
    await moLai(true, 'PROD');
    assert.equal(JIG.env, 'PROD'); assert.equal(chon(), 'PROD');
    assert.equal(docBang('SIT'), 0, 'PROD nhớ: không đọc SIT trước khi co về'); assert.equal(docBang('PROD'), 1);
    goi.length = 0;
    await moLai(false, 'PROD');
    assert.equal(JIG.env, 'SIT', 'co false: về env thấp'); assert.deepEqual(tabs(), ['SIT', 'PT']);
    assert.equal(docBang('SIT'), 1, 'đọc bảng env thấp đúng một lần'); assert.equal(docBang('PROD'), 0);
  } finally { coArgo = true; await moLai(true, 'SIT'); }
});

test('AC-413 F7: đang ở PROD mà cầu trả loi env (URL vừa xoá) hay src.co false thì tab PROD rút, về env thấp và đọc lại; quay lại màn (show) thì tab theo co mới', async () => {
  const goc = bang.PROD;
  try {
    await moLai(true, 'SIT');
    await moiEnv('PROD'); assert.equal(JIG.env, 'PROD');
    delete bang.PROD; // cầu: PROD không còn là env của màn
    goi.length = 0; bam($('[data-a=refresh]')); await ngat(20);
    assert.deepEqual(tabs(), ['SIT', 'PT'], 'loi env: tab PROD rút');
    assert.equal(JIG.env, 'SIT'); assert.equal(docBang('SIT'), 1, 'đọc lại bảng env thấp');
    bang.PROD = { ...goc, src: { nguon: 'argo', trang_thai: 'khong_dung', co: false, ma: null, ly_do: 'No Argo CD PROD address. Add it in Setup › General.', danh_tinh: null, sua: 'setup:prod:argo', luc: 0 } };
    await moLai(true, 'SIT'); await moiEnv('PROD'); await ngat(10);
    assert.deepEqual(tabs(), ['SIT', 'PT'], 'src.co false: tab PROD rút'); assert.equal(JIG.env, 'SIT');
    bang.PROD = goc;
    // shell mở lại màn (khiMo → show): đọc lại co
    await moLai(true, 'SIT');
    const n0 = coGoi.length;
    coArgo = false; JIG.screens.argo.show(); await ngat(10);
    assert.ok(coGoi.length > n0, 'show đọc lại /setup/prod'); assert.deepEqual(tabs(), ['SIT', 'PT'], 'xoá URL rồi quay lại: không tab PROD');
    coArgo = true; JIG.screens.argo.show(); await ngat(10);
    assert.deepEqual(tabs(), ['SIT', 'PT', 'PROD'], 'thêm URL rồi quay lại: có tab PROD');
    assert.equal(JIG.env, 'SIT', 'thêm tab không tự chọn PROD');
  } finally { bang.PROD = goc; coArgo = true; await moLai(true, 'SIT'); }
});

// ── AC-706 (FR-317, B-7): ghi MỘT app thì chỉ dòng đó đọc lại (GET /argo/bang?env&repo&app&moi=1); dòng khác, /bang Jenkins, /argo/quyen không đọc lại ──
const giu1 = () => { let r; const p = new Promise((x) => { r = x; }); return { p, tha: r }; };
const bangGet = () => goi.filter(([m, p]) => m === 'GET' && p === '/argo/bang').map(([, , b]) => b);
const node_ = (ten) => $(`[data-app="|${ten}"]`);

test('AC-706 Hard refresh một app: 0 GET cả bảng, 1 GET dòng theo tên; dòng khác giữ đúng phần tử, không đổi theo Argo; không /bang, không /argo/quyen', async () => {
  const goc = bang.SIT;
  try {
    await moLai(true, 'SIT');
    const khac = node_('sit-pay-cart'), khac2 = node_('sit-pay-order-svc');
    bang.SIT = { ...goc, apps: goc.apps.map((x) => (x.ten === 'sit-pay-cart' ? { ...x, health: 'Degraded' } : x.ten === 'sit-pay-ledger' ? { ...x, tag: 'rc-9.9.9' } : x)) }; // Argo đổi dòng khác giữa hai lần đọc
    goi.length = 0;
    bam($('[data-app="|sit-pay-ledger"] [data-a=more]')); await ngat(2);
    bam(doc.querySelector('.ag-pop [data-act=hard]')); await ngat(14);
    assert.deepEqual(bangGet(), [{ env: 'SIT', repo: 'ledger', app: 'sit-pay-ledger', moi: '1' }], 'Hard refresh một app đọc cả bảng hay đọc dòng sai');
    assert.ok(!goi.some(([, p]) => p === '/bang' || p === '/argo/quyen'), 'B-7: không /bang Jenkins, không /argo/quyen');
    assert.equal(txt(node_('sit-pay-ledger').querySelector('.ag-tag')), 'rc-9.9.9', 'dòng vừa làm mới vẽ theo lần đọc dòng');
    assert.equal(node_('sit-pay-cart'), khac, 'phần tử dòng khác bị thay'); assert.equal(node_('sit-pay-order-svc'), khac2);
    assert.ok(txt(node_('sit-pay-cart').querySelector('.ag-health')).startsWith('Progressing'), 'dòng khác đổi theo Argo: đã đọc cả bảng');
    assert.ok(doc.querySelectorAll('.toast').some((t) => txt(t) === 'Hard refresh of sit-pay-ledger finished.'));
  } finally { bang.SIT = goc; await moLai(true, 'SIT'); }
});

test('AC-706 Sync một app: từ POST tới toast 0 GET cả bảng; toast mang tag mới của lần đọc dòng', async () => {
  const goc = bang.SIT;
  try {
    await moLai(true, 'SIT');
    bang.SIT = { ...goc, apps: goc.apps.map((x) => (x.ten === 'sit-pay-order-svc' ? { ...x, tag: 'rc-1.3.0', sync: 'Synced' } : x)) };
    goi.length = 0;
    bam($('[data-app="|sit-pay-order-svc"] .ag-sync'));
    const m = await cho('.backdrop .modal');
    const g = m.querySelector('[data-gate]'); g.value = 'SIT'; g.dispatchEvent(suKien('input')); bam(m.querySelectorAll('.modal-foot .btn')[1]);
    for (let i = 0; i < 40 && !doc.querySelectorAll('.toast').some((t) => /Argo sync finished\. sit-pay-order-svc runs rc-1\.3\.0/.test(txt(t))); i++) await ngat(3);
    assert.ok(doc.querySelectorAll('.toast').some((t) => txt(t) === 'Argo sync finished. sit-pay-order-svc runs rc-1.3.0.'), 'toast không mang tag mới');
    assert.deepEqual(bangGet(), [{ env: 'SIT', repo: 'order-svc', app: 'sit-pay-order-svc', moi: '1' }], 'Sync một app đọc cả bảng');
  } finally { bang.SIT = goc; await moLai(true, 'SIT'); }
});

test('AC-706 dòng sau ghi không treo: app bị xoá (lần đọc dòng không có app) thì đọc cả bảng một lần', async () => {
  try {
    await moLai(true, 'SIT');
    giuaBang = { ...bang.SIT, apps: [] }; goi.length = 0;
    bam($('[data-app="|sit-pay-ledger"] [data-a=more]')); await ngat(2);
    bam(doc.querySelector('.ag-pop [data-act=hard]')); await ngat(20);
    assert.deepEqual(bangGet().map((b) => !!b.app), [true, false], 'không có dòng: đúng một lần đọc cả bảng sau lần đọc dòng');
    assert.equal(JIG.argo.JOBS.size, 0); assert.equal(node_('sit-pay-ledger').querySelector('.badge.run'), null, 'dòng không treo Refreshing');
    assert.doesNotMatch(txt(el()), /cannot read this app/);
  } finally { giuaBang = null; await moLai(true, 'SIT'); }
});

test('AC-706 E-A4: load() chậm (bắt đầu trước) về sau lần đọc dòng thì không đè dòng mới; E-A6: Refresh hay đổi env giữa lúc đọc dòng thì kết quả dòng bỏ', async () => {
  const goc = bang.SIT;
  try {
    await moLai(true, 'SIT');
    // E-A4: load giữ, Hard refresh xong trong lúc đó; dòng của lượt đọc dòng (Healthy, rc-2) thắng dòng của load (bảng cũ)
    let h = giu1();
    hoan = (p, q) => (p === '/argo/bang' && !q.get('repo') ? h.p : null);
    bam($('[data-a=refresh]')); await ngat(4);
    giuaBang = { ...goc, apps: [{ ...SIT[1], tag: 'rc-2' }] };
    await JIG.argo.hardRefresh({ ...SIT[1], env: 'SIT' }); await ngat(4);
    h.tha(); hoan = null; await ngat(20);
    assert.equal(txt(node_('sit-pay-ledger').querySelector('.ag-tag')), 'rc-2', 'load cũ về sau đè dòng mới');
    assert.equal(txt(node_('sit-pay-cart').querySelector('.ag-tag')), 'rc-0.9.1');
    bam($('[data-a=refresh]')); await ngat(20);
    // E-A6: lần đọc dòng giữ; Refresh (lượt mới) đọc bảng có rc-3 rồi lần đọc dòng (rc-2) về: dòng giữ rc-3
    bang.SIT = { ...goc, apps: goc.apps.map((x) => (x.ten === 'sit-pay-ledger' ? { ...x, tag: 'rc-3' } : x)) };
    h = giu1();
    hoan = (p, q) => (p === '/argo/bang' && q.get('app') ? h.p : null);
    const xong = JIG.argo.hardRefresh({ ...SIT[1], env: 'SIT' }); await ngat(4);
    bam($('[data-a=refresh]')); await ngat(20);
    h.tha(); hoan = null; await xong; await ngat(10);
    assert.equal(txt(node_('sit-pay-ledger').querySelector('.ag-tag')), 'rc-3', 'lần đọc dòng cũ hơn lượt Refresh mà vẫn vẽ');
    // đổi env giữa lúc đọc dòng: không vẽ gì vào env mới
    h = giu1();
    hoan = (p, q) => (p === '/argo/bang' && q.get('app') ? h.p : null);
    const xong2 = JIG.argo.hardRefresh({ ...SIT[1], env: 'SIT' }); await ngat(4);
    await moiEnv('PT');
    h.tha(); hoan = null; await xong2; await ngat(10);
    assert.equal(JIG.env, 'PT'); assert.equal(rows().length, 0, 'env PT không có dòng của SIT');
    await moiEnv('SIT');
  } finally { hoan = null; giuaBang = null; bang.SIT = goc; await moLai(true, 'SIT'); }
});

test('AC-706 E-A5: repo có hai app (trung) thì chỉ đúng app được ghi đổi; app kia còn trong bảng, giữ phần tử', async () => {
  const goc = bang.SIT;
  try {
    const hai = { ...SIT[1], ten: 'sit-pay-ledger-2', rs: 'ledger2-1a', pods: [pod('ledger2-1a-zzzzz', true)] };
    bang.SIT = { ...goc, apps: [...goc.apps, hai], trung: { ledger: 2 } };
    await moLai(true, 'SIT');
    const n2 = node_('sit-pay-ledger-2'); assert.ok(n2);
    giuaBang = { ...bang.SIT, apps: [{ ...SIT[1], tag: 'rc-5' }] }; goi.length = 0;
    bam($('[data-app="|sit-pay-ledger"] [data-a=more]')); await ngat(2);
    bam(doc.querySelector('.ag-pop [data-act=hard]')); await ngat(14);
    assert.deepEqual(bangGet(), [{ env: 'SIT', repo: 'ledger', app: 'sit-pay-ledger', moi: '1' }]);
    assert.equal(txt(node_('sit-pay-ledger').querySelector('.ag-tag')), 'rc-5');
    assert.equal(node_('sit-pay-ledger-2'), n2, 'app kia của repo bị vẽ lại'); assert.ok(rows().includes('sit-pay-ledger-2'));
  } finally { giuaBang = null; bang.SIT = goc; await moLai(true, 'SIT'); }
});

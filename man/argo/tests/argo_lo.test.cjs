// FR-216, FR-217 (AC-319 đến AC-328): Argo theo lô trên DOM giả (tests/dom_gia.cjs), cầu giả trong fetch: không trình duyệt, không cầu thật, không mạng.
// Khác cầu giả của argo_midnight.test.cjs: mã kế hoạch riêng từng app (ke-<viec>-<app>), giữ treo được yêu cầu theo đường (treo[đường]),
// đếm số yêu cầu đang chờ cao nhất theo đường, Date.now giả, 6 app SIT và 7 app PROD có địa chỉ và token.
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

// DOM giả: sự kiện nổi bọt, dataset theo thuộc tính data-* (như argo_midnight.test.cjs)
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
globalThis.document = doc;
globalThis.CSS = { escape: (s) => String(s).replace(/["\\]/g, '\\$&') };
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1440, innerHeight: 900, location: { hash: '#argo', reload() {} },
  history: { replaceState() {} }, navigator: { clipboard: { writeText: async () => {} } }, console: { error() {} },
  JIG_ENVS: ['SIT', 'PT', 'PREPROD', 'PROD'], JIG_DU_AN: 'pay', open: () => {},
};
window.top = window;
const phim = (key) => (nghe.keydown || []).slice().forEach((f) => f(suKien('keydown', { key })));
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

// Đồng hồ giả: test đẩy giờ bằng gio.toi(ms)
const that = Date.now;
const gio = { goc: that(), lech: 0, toi(ms) { this.lech += ms; } };
Date.now = () => gio.goc + gio.lech;

// ── Cầu giả ──
const pod = (ten, ready = true) => ({ ten, ready, tt: 'Running', khoi_dong: 0, luc: new Date(that() - 3 * 3600e3).toISOString(), rs: ten.split('-').slice(0, -1).join('-') });
const app = (env, repo, i, them = {}) => ({
  ten: `${env.toLowerCase()}-pay-${repo}`, repo, nhom: 'boundaries', ns: `pay-${env.toLowerCase()}`, tag: `rc-1.${i}.0`, ban: String(i).repeat(40), health: 'Healthy', sync: 'OutOfSync', chu: '',
  luc: new Date(that() - (i + 1) * 3600e3).toISOString(), ai: 'lan', dang: false, rs: `${repo}-7f9c`, deploy: repo, secret: '', es: '', so_secret: 0, cay_loi: '', pods: [pod(`${repo}-7f9c-aaaa${i}`)], ...them,
});
const REPOS = ['order', 'ledger', 'cart', 'web', 'auth', 'mail', 'report'];
const SIT = REPOS.slice(0, 6).map((r, i) => app('SIT', r, i, i === 2 || i === 5 ? { health: 'Degraded' } : {})); // 2 dòng Degraded: cart, mail
const PROD = REPOS.map((r, i) => app('PROD', r, i));
const tok = (cum) => ({ cum, co: true, con_phut: 300, not_set: false });
// AC-379: env cụm PROD mang C-PROD-1 của Argo PROD (prod_access); lô chạy khi san_sang
const SRC_OK = { nguon: 'argo', trang_thai: 'san_sang', ma: null, ly_do: '', danh_tinh: 'lan@cfm', sua: 'setup:prod:argo', luc: 0 };
const bang = {
  SIT: { env: 'SIT', cum: 'nonprod', url: 'https://argo.gia', not_set: false, token: tok('nonprod'), luc: '10:42', apps: SIT, trung: {}, khong: [] },
  PT: { env: 'PT', cum: 'nonprod', url: 'https://argo.gia', not_set: false, token: tok('nonprod'), luc: '10:43', apps: [], trung: {}, khong: [] },
  PREPROD: { env: 'PREPROD', cum: 'prod', url: 'https://argo-prod.gia', not_set: false, token: tok('prod'), src: SRC_OK, luc: '10:44', apps: REPOS.map((r, i) => app('PREPROD', r, i)), trung: {}, khong: [] }, // «PREPROD uses PROD»: cụm PROD
  PROD: { env: 'PROD', cum: 'prod', url: 'https://argo-prod.gia', not_set: false, token: tok('prod'), src: SRC_OK, luc: '10:44', apps: PROD, trung: {}, khong: [] },
};
const goi = []; // [phương thức, đường, thân, header X-Jig-Project]
const treo = {}; // đường -> true: yêu cầu POST của đường đó chờ tới khi test thả (tha(đường))
const cho = {}; // đường -> [hàm thả]
const dangCho = {}; const caoNhat = {}; // đường -> số yêu cầu đang chờ / cao nhất
const traLoi = {}; // đường -> (thân) => câu trả lời riêng của test
const json = (d) => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => JSON.parse(JSON.stringify(d)), clone() { return this; } }); // clone: bọc fetch của ui/chung.js (AC-327)
function tra(p, body, o) {
  if (traLoi[p]) return traLoi[p](body, o);
  if (p === '/argo/lam-moi') return { ok: true, app: body.app, env: body.app.split('-')[0].toUpperCase(), health: 'Healthy', sync: 'OutOfSync' };
  if (p === '/argo/sync/mo') return { ma: 'ke-sync-' + body.app, env: body.app.split('-')[0].toUpperCase(), ban: 'e'.repeat(40), dich: 'main', lech: [], dang: false, tu_dong: false, op: { bat_dau: 't0' } };
  if (p === '/argo/sync') return o.method === 'POST' ? { ok: true } : { health: 'Healthy', dang: false, op: { bat_dau: 't1', pha: 'Succeeded' } };
  if (p === '/argo/xoa/mo') return { ma: `ke-${body.viec}-${body.app}`, env: 'SIT', app: body.app, viec: body.viec, pods: [], rs: 'x', so_pod: 1 };
  return { loi: 'Not found' };
}
let coArgo = true; const coGoi = []; // AC-413: co của hàng argo ở GET /setup/prod (true: có URL Argo PROD); coGoi: mỗi lần trang đọc
window.fetch = async (u, o = {}) => {
  const [p, qs] = String(u).split('?'); const q = new URLSearchParams(qs || '');
  const body = o.body ? JSON.parse(o.body) : null;
  // AC-413 (D-80): GET /setup/prod (C-PROD-1, trường co của AC-410) quyết tab PROD của màn; ngoài goi để các đếm cũ giữ nguyên
  if (p === '/setup/prod') { coGoi.push(coArgo); return json({ ds: [{ nguon: 'argo', trang_thai: coArgo ? 'san_sang' : 'khong_dung', co: coArgo, sua: 'setup:prod:argo' }], co: { argo: coArgo } }); }
  goi.push([o.method || 'GET', p, body || Object.fromEntries(q), (o.headers || {})['X-Jig-Project'] || '']);
  if (p === '/argo/bang') return json(bang[q.get('env')] || { loi: 'env', cau: 'This project has no such environment.' });
  if (p === '/argo/commit') return json({ commit: {} });
  if (p === '/bang') return json({ bang: {} });
  if (o.method === 'POST' && treo[p]) {
    dangCho[p] = (dangCho[p] || 0) + 1; caoNhat[p] = Math.max(caoNhat[p] || 0, dangCho[p]);
    await new Promise((r) => (cho[p] ||= []).push(r));
    dangCho[p] -= 1;
  }
  return json(tra(p, body || Object.fromEntries(q), o)); // GET: tham số của query (vd id của /argo/xoa/tien-do)
};
const tha = async (p) => { treo[p] = false; for (let i = 0; i < 40 && (cho[p] || []).length + (dangCho[p] || 0) > 0; i++) { (cho[p] || []).splice(0).forEach((r) => r()); await ngat(4); } };
const tha1 = async (p) => { const r = (cho[p] || []).shift(); if (r) r(); await ngat(6); };

let JIG;
const el = () => view.firstElementChild;
const $ = (s) => el().querySelector(s);
const txt = (n) => String(n.textContent).replace(/\s+/g, ' ').trim();
const post = (p) => goi.filter(([m, x]) => m === 'POST' && x === p);
const lai = () => { goi.length = 0; for (const k of [treo, cho, dangCho, caoNhat, traLoi]) for (const x of Object.keys(k)) delete k[x]; };

test.before(async () => {
  const M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
  JIG = M.JIG;
  JIG.sleep = () => ngat(2);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-argo-lo-'));
  const f = path.join(tmp, 'argo.mjs');
  fs.writeFileSync(f, SRC.replace("from '/ui/jig.js'", `from ${JSON.stringify(pathToFileURL(path.join(G, 'ui/jig.js')).href)}`));
  await import(pathToFileURL(f).href);
  fs.rmSync(tmp, { recursive: true, force: true });
  await ngat(20);
});

test('pool(n): không quá n việc cùng lúc, kết quả đúng thứ tự, một việc ném lỗi thì các việc khác vẫn xong', async () => {
  let dang = 0, cao = 0;
  const kq = await JIG.argo.pool(3, [1, 2, 3, 4, 5, 6, 7], async (x) => { dang++; cao = Math.max(cao, dang); await ngat(2 + (x % 3)); dang--; if (x === 4) throw new Error('x'); return x * 10; });
  assert.equal(cao, 3);
  assert.deepEqual(kq.map((r) => (r && r.loi ? r.loi : r)), [10, 20, 30, 'mang', 50, 60, 70]);
  assert.deepEqual(await JIG.argo.pool(3, [], async () => 1), []);
});

test('FR-217 (AC-328) hardRefreshMany 4 app: tối đa 3 POST /argo/lam-moi đang chờ; thả hết thì đủ 4, không Sync, không xoá, không hộp gõ env; đọc lại bảng một lần', async () => {
  assert.equal(txt($('[data-count]')), '6 apps');
  lai();
  treo['/argo/lam-moi'] = true;
  const xs = SIT.slice(0, 4).map((a) => ({ ...a, env: 'SIT', p: null, url: 'https://argo.gia' }));
  const xong = JIG.argo.hardRefreshMany(xs);
  await ngat(10);
  assert.equal(dangCho['/argo/lam-moi'], 3, 'đúng 3 đang chờ');
  assert.equal(post('/argo/lam-moi').length, 3, 'app thứ tư chưa gửi');
  assert.equal(txt($(`[data-app="|${xs[0].ten}"] .badge.run`)), 'Refreshing');
  assert.equal($(`[data-app="|${xs[3].ten}"] .badge.run`), null, 'app chưa tới lượt không Refreshing');
  await tha1('/argo/lam-moi');
  assert.equal(post('/argo/lam-moi').length, 4, 'xong một thì app thứ tư mới gửi');
  assert.ok(dangCho['/argo/lam-moi'] <= 3);
  await tha('/argo/lam-moi');
  const r = await xong;
  assert.equal(caoNhat['/argo/lam-moi'], 3);
  assert.deepEqual(post('/argo/lam-moi').map(([, , b]) => b.app), xs.map((a) => a.ten));
  assert.deepEqual([r.ok, r.loi], [4, 0]);
  assert.equal(post('/argo/sync').length + post('/argo/sync/mo').length + post('/argo/xoa').length + post('/argo/xoa/mo').length, 0, 'không đường ghi khác');
  assert.equal(doc.querySelector('.backdrop [data-gate]'), null, 'không hộp gõ env');
  assert.equal(goi.filter(([m, p, b]) => m === 'GET' && p === '/argo/bang' && b.moi === '1').length, 1, 'đọc lại bảng một lần sau cả lô');
  assert.equal(JIG.argo.JOBS.size, 0);
});

test('FR-217 (AC-328, AC-381) hardRefreshMany: app lỗi (403, token Argo hết phiên) đếm vào loi, app khác vẫn chạy; hết phiên không bật toast lỗi riêng', async () => {
  lai();
  traLoi['/argo/lam-moi'] = (b) => (b.app === 'sit-pay-ledger' ? { loi: 'quyen', cau: 'Your Argo account cannot read this app. Ask your Argo admin for read access.' } : b.app === 'sit-pay-cart' ? { loi: 'dang-nhap', cau: 'Sign in to Argo to see apps.' } : { ok: true, app: b.app });
  const truoc = [...doc.querySelectorAll('.toast')].filter((t) => !t.classList.contains('out')).length;
  const r = await JIG.argo.hardRefreshMany(SIT.slice(0, 5).map((a) => ({ ...a, env: 'SIT', p: null })));
  assert.deepEqual([r.ok, r.loi], [3, 2]);
  assert.equal(r.kq[1].loi, 'quyen');
  assert.equal(post('/argo/lam-moi').length, 5);
  assert.equal([...doc.querySelectorAll('.toast')].filter((t) => !t.classList.contains('out')).length, truoc, 'lô không tự bật toast từng app (AC-321 làm toast tổng)');
});

// ── FR-216 (AC-319): ô chọn mỗi dòng, ô chọn tất cả theo dòng đang hiện, phím x, chọn xuyên Project; đổi env, bộ lọc, Refresh dọn lựa chọn ──
const rowsShown = () => [...el().querySelectorAll('[data-list] .ag-item')];
const bar = () => $('[data-selbar]');
const barTxt = () => (bar().hidden ? '' : [...bar().children].map(txt).filter(Boolean).join(' · '));
const bam = (n) => { n.dispatchEvent(suKien('click', { target: n })); };
const pickOf = (key) => $(`[data-app="${key}"] [data-pick]`);
const boChon = async () => { const c = bar().querySelector('[data-a=unpick]'); if (c) bam(c); await ngat(2); };

test('FR-216 (AC-319) mỗi dòng đang hiện có một ô chọn .check, đầu bảng có ô chọn tất cả; cột đầu vẫn là một cột (không thêm cột lưới)', async () => {
  await boChon();
  const n = rowsShown().length;
  assert.equal(n, 6);
  assert.equal(el().querySelectorAll('[data-list] [data-pick]').length, n);
  assert.ok([...el().querySelectorAll('[data-list] [data-pick]')].every((c) => c.classList.contains('check') && c.getAttribute('type') === 'checkbox'));
  const all = $('[data-head] [data-pick-all]');
  assert.ok(all && all.classList.contains('check'));
  assert.equal(all.getAttribute('aria-label'), 'Select all shown apps');
  assert.equal(el().querySelectorAll('[data-head] > span').length, 8, 'đầu bảng vẫn 8 ô như prototype');
  assert.ok(bar().hidden, 'chưa chọn thì không có thanh');
  assert.ok(bar().classList.contains('selbar'));
});

test('FR-216 (AC-319) falsifier: lọc Degraded (2 dòng) rồi chọn tất cả → «2 selected»; bỏ lọc giữ lựa chọn, ô đầu gạch; tìm làm app chọn rời bảng thì app đó rời lựa chọn', async () => {
  bam($('[data-h=Degraded]')); await ngat(2);
  assert.equal(rowsShown().length, 2);
  bam($('[data-pick-all]')); await ngat(2);
  assert.match(barTxt(), /^2 selected\b/);
  assert.ok($('[data-pick-all]').checked);
  assert.ok(rowsShown().every((r) => r.querySelector('[data-pick]').checked));
  bam($('[data-pick-all]')); await ngat(2);
  assert.equal(barTxt(), '', 'bấm lần nữa bỏ chọn các dòng đang hiện');
  bam($('[data-pick-all]')); await ngat(2);
  bam($('[data-h=Degraded]')); await ngat(2); // bỏ lọc: 6 dòng, 2 vẫn chọn
  assert.equal(rowsShown().length, 6);
  assert.match(barTxt(), /^2 selected\b/);
  assert.ok(!$('[data-pick-all]').checked && $('[data-pick-all]').indeterminate, 'chọn một phần dòng đang hiện: ô đầu gạch');
  bam($('[data-pick-all]')); await ngat(2);
  assert.match(barTxt(), /^6 selected\b/, 'chọn tất cả 6 dòng đang hiện');
  const qi = $('[data-q]'); qi.value = 'cart'; qi.dispatchEvent(suKien('input')); await ngat(2);
  assert.match(barTxt(), /^1 selected\b/, 'tìm: 5 app không còn hiện rời lựa chọn');
  qi.value = ''; qi.dispatchEvent(suKien('input')); await ngat(2);
  assert.match(barTxt(), /^1 selected\b/);
  assert.ok(pickOf('|sit-pay-cart').checked && !pickOf('|sit-pay-order').checked);
  bam($('[data-grp] [data-g="experiences"]')); await ngat(2); // Web: không app nào
  assert.equal(barTxt(), '', 'nhóm Web: app chọn không còn hiện');
  bam($('[data-grp] [data-g=""]')); await ngat(2);
});

test('FR-216 (AC-319) bấm ô của dòng chọn hay bỏ, không mở chi tiết; Clear trên thanh bỏ hết', async () => {
  bam(pickOf('|sit-pay-order')); await ngat(2);
  bam(pickOf('|sit-pay-ledger')); await ngat(2);
  assert.match(barTxt(), /^2 selected · .* · Clear$/);
  assert.ok(!$('[data-app="|sit-pay-order"]').classList.contains('open'), 'ô chọn không mở chi tiết');
  bam(pickOf('|sit-pay-order')); await ngat(2);
  assert.match(barTxt(), /^1 selected\b/);
  await boChon();
  assert.equal(barTxt(), '');
  assert.ok(!pickOf('|sit-pay-ledger').checked);
});

test('FR-216 (AC-319) phím x chọn hay bỏ dòng đang trỏ; ô chọn đang focus vẫn nhận phím', async () => {
  doc.activeElement = doc.body;
  phim('ArrowDown'); phim('x'); await ngat(2);
  assert.match(barTxt(), /^1 selected\b/);
  assert.ok(pickOf('|sit-pay-order').checked);
  pickOf('|sit-pay-order').focus();
  phim('ArrowDown'); phim('x'); await ngat(2);
  assert.match(barTxt(), /^2 selected\b/);
  phim('x'); await ngat(2);
  assert.match(barTxt(), /^1 selected\b/);
  await boChon(); doc.activeElement = doc.body;
});

test('FR-216 (AC-319) Refresh mà một app biến mất khỏi /argo/bang thì app đó rời lựa chọn', async () => {
  bam(pickOf('|sit-pay-order')); bam(pickOf('|sit-pay-ledger')); await ngat(2);
  assert.match(barTxt(), /^2 selected\b/);
  const goc = bang.SIT;
  bang.SIT = { ...goc, apps: SIT.filter((a) => a.repo !== 'ledger') };
  bam($('[data-a=refresh]')); await ngat(20);
  assert.equal(rowsShown().length, 5);
  assert.match(barTxt(), /^1 selected\b/);
  bang.SIT = goc;
  bam($('[data-a=refresh]')); await ngat(20);
  assert.match(barTxt(), /^1 selected\b/);
  assert.ok(pickOf('|sit-pay-order').checked && !pickOf('|sit-pay-ledger').checked);
});

test('FR-216 (AC-319) falsifier: đổi env thì không còn app nào được chọn, kể cả khi quay lại env cũ', async () => {
  bam($('[data-pick-all]')); await ngat(2);
  assert.match(barTxt(), /^6 selected\b/);
  bam($('#env-chung [data-env="PT"]'));
  assert.equal(barTxt(), '', 'thanh tắt ngay lúc đổi env');
  await ngat(20);
  assert.equal(JIG.env, 'PT');
  assert.equal(barTxt(), '');
  bam($('#env-chung [data-env="SIT"]')); await ngat(20);
  assert.equal(rowsShown().length, 6);
  assert.equal(barTxt(), '');
  assert.ok(rowsShown().every((r) => !r.querySelector('[data-pick]').checked));
  assert.ok(!$('[data-pick-all]').checked && !$('[data-pick-all]').indeterminate);
});

test('FR-216 (AC-319) workspace nhiều Project: chọn xuyên Project theo khoá Project|app; bộ Project đổi thì app cũ rời lựa chọn', async () => {
  globalThis.gopDs = () => [{ ma: 'pay', ten: 'Pay Core', envs: ['SIT'] }, { ma: 'cfm', ten: 'ClassForMe', envs: ['SIT'] }];
  window.khiWs(); await ngat(20);
  assert.equal(rowsShown().length, 12);
  bam(pickOf('pay|sit-pay-order')); bam(pickOf('cfm|sit-pay-order')); await ngat(2);
  assert.match(barTxt(), /^2 selected\b/, 'cùng tên app ở hai Project là hai lựa chọn');
  bam($('[data-pick-all]')); await ngat(2);
  assert.match(barTxt(), /^12 selected\b/);
  globalThis.gopDs = undefined;
  window.khiWs(); await ngat(20);
  assert.equal(rowsShown().length, 6);
  assert.equal(barTxt(), '', 'khoá của Project cũ không còn trong bảng');
});

// ── FR-216 (AC-320, Q2-a): trần 5 app một lô khi env đúng chữ PROD; PREPROD (cụm PROD) và non-PROD không trần ──
const CAP_ROW = 'Up to 5 apps per batch on PROD', CAP_ALL = 'Filter to 5 or fewer apps on PROD';
const tipOf = (c) => c.parentNode.getAttribute('data-tip');
const doiEnv = async (e) => { bam($(`#env-chung [data-env="${e}"]`)); await ngat(20); assert.equal(JIG.env, e); };

test('FR-216 (AC-320, AC-381) falsifier: PROD 7 dòng, chọn lần lượt 6 → ô thứ 6 khoá kèm lời, vẫn «5 selected»; phím x trên dòng 6 không thêm; bỏ một thì mở lại', async () => {
  await doiEnv('PROD');
  assert.equal(rowsShown().length, 7);
  const keys = PROD.map((a) => `|${a.ten}`);
  for (const k of keys.slice(0, 5)) bam(pickOf(k));
  await ngat(2);
  assert.match(barTxt(), /^5 selected\b/);
  const c6 = pickOf(keys[5]);
  assert.ok(c6.disabled, 'ô thứ 6 khoá');
  assert.equal(tipOf(c6), CAP_ROW);
  assert.ok(!pickOf(keys[0]).disabled && tipOf(pickOf(keys[0])) == null, 'ô đã tích vẫn bỏ được, không lời');
  c6.disabled = false; bam(c6); await ngat(2); // gọi thẳng nhánh click, không qua disabled
  assert.match(barTxt(), /^5 selected\b/, 'chọn ô thứ 6 vẫn 5');
  doc.activeElement = doc.body;
  for (let i = 0; i < 6; i++) phim('ArrowDown');
  phim('x'); await ngat(2);
  assert.match(barTxt(), /^5 selected\b/, 'phím x trên dòng 6 vẫn 5');
  assert.ok(!pickOf(keys[5]).checked);
  bam(pickOf(keys[0])); await ngat(2);
  assert.match(barTxt(), /^4 selected\b/);
  assert.ok(!pickOf(keys[5]).disabled && tipOf(pickOf(keys[5])) == null, 'dưới trần thì mở lại');
  bam(pickOf(keys[5])); await ngat(2);
  assert.match(barTxt(), /^5 selected\b/);
  assert.ok(pickOf(keys[6]).disabled && pickOf(keys[0]).disabled);
  await boChon();
  assert.ok(rowsShown().every((r) => !r.querySelector('[data-pick]').disabled));
});

test('FR-216 (AC-320) PROD: đang hiện 7 dòng thì ô chọn tất cả tắt kèm lời; lọc còn 3 thì bật, chọn tất cả → 3', async () => {
  const all = () => $('[data-pick-all]');
  assert.ok(all().disabled);
  assert.equal(tipOf(all()), CAP_ALL);
  all().disabled = false; bam(all()); await ngat(2);
  assert.equal(barTxt(), '', 'gọi thẳng nhánh chọn tất cả cũng không chọn');
  const qi = $('[data-q]'); qi.value = 'e'; qi.dispatchEvent(suKien('input')); await ngat(2); // order, ledger, web, report
  assert.equal(rowsShown().length, 4);
  assert.ok(!all().disabled && tipOf(all()) == null);
  qi.value = 't'; qi.dispatchEvent(suKien('input')); await ngat(2); // cart, auth, report
  assert.equal(rowsShown().length, 3);
  bam(all()); await ngat(2);
  assert.match(barTxt(), /^3 selected\b/);
  qi.value = ''; qi.dispatchEvent(suKien('input')); await ngat(2);
  assert.equal(rowsShown().length, 7);
  assert.ok(all().disabled && all().indeterminate, 'bỏ lọc: 7 dòng, ô đầu tắt, vẫn gạch');
  await boChon();
});

test('FR-216 (AC-320, Q2-a, AC-381) PREPROD dùng cụm PROD không bị trần: 7 dòng chọn tất cả → «7 selected»', async () => {
  await doiEnv('PREPROD');
  assert.equal(rowsShown().length, 7);
  assert.ok(!$('[data-pick-all]').disabled && tipOf($('[data-pick-all]')) == null);
  bam($('[data-pick-all]')); await ngat(2);
  assert.match(barTxt(), /^7 selected\b/);
  assert.ok(rowsShown().every((r) => !r.querySelector('[data-pick]').disabled));
  await boChon();
});

test('FR-216 (AC-320) falsifier: SIT 12 dòng (hai Project) chọn tất cả → «12 selected», không ô nào khoá', async () => {
  await doiEnv('SIT');
  globalThis.gopDs = () => [{ ma: 'pay', ten: 'Pay Core', envs: ['SIT'] }, { ma: 'cfm', ten: 'ClassForMe', envs: ['SIT'] }];
  window.khiWs(); await ngat(20);
  assert.equal(rowsShown().length, 12);
  assert.ok(!$('[data-pick-all]').disabled);
  bam($('[data-pick-all]')); await ngat(2);
  assert.match(barTxt(), /^12 selected · .* · Clear$/);
  assert.ok(rowsShown().every((r) => !r.querySelector('[data-pick]').disabled));
  await boChon();
  globalThis.gopDs = undefined; window.khiWs(); await ngat(20);
});

test('AC-320 (kèm AC-319) .ag-detail căn thẳng cột tên theo cột đầu 50px/48px: lề trái = 16 + cột đầu + gap', () => {
  const css = fs.readFileSync(path.join(G, 'man/argo/trang/argo.css'), 'utf8');
  assert.match(css, /\.ag-row\{grid-template-columns:50px /);
  assert.match(css, /\.ag-detail\{padding-left:74px\}/, '16 + 50 + 8');
  assert.match(css, /@media \(max-width:1320px\)\{\.ag-detail\{padding-left:70px\}\}/, '16 + 48 + 6');
});

// ── FR-216 (AC-321): thanh «n selected · Sync k · Restart pods k · Reload secrets k · Hard refresh k · Clear»; k là số app ĐỦ ĐIỀU KIỆN, 0 thì nút tắt kèm lời ──
const nut = (k) => bar().querySelector(`[data-lo="${k}"]`);
const dem = (k) => txt(nut(k));
const tipNut = (k) => nut(k).parentNode.getAttribute('data-tip');
const MULTI_ES = 'multiple ExternalSecret Secrets, use Why? on this app';
// Bảng SIT riêng cho AC-321: order Synced, ledger OutOfSync, cart 0 pod, web có 2 Secret do ExternalSecret sinh, auth Secret của ExternalSecret, mail Secret làm tay
const SIT321 = SIT.map((a) => ({ ...a,
  ...(a.repo === 'order' ? { sync: 'Synced' } : {}),
  ...(a.repo === 'cart' ? { pods: [] } : {}),
  ...(a.repo === 'web' ? { secret: 'web-env', es: 'web', so_secret: 2 } : {}),
  ...(a.repo === 'auth' ? { secret: 'auth-env', es: 'auth', so_secret: 1 } : {}),
  ...(a.repo === 'mail' ? { secret: 'mail-env', es: '', so_secret: 0 } : {}) }));
const chon = async (...repos) => { await boChon(); for (const r of repos) bam(pickOf(`|sit-pay-${r}`)); await ngat(2); };

test('FR-216 (AC-321) falsifier: 3 app, 1 Synced → «Sync 2»; thứ tự nút đúng PRD', async () => {
  await doiEnv('SIT');
  bang.SIT = { ...bang.SIT, apps: SIT321 };
  bam($('[data-a=refresh]')); await ngat(20);
  await chon('order', 'ledger', 'auth');
  assert.equal(barTxt(), '3 selected · Sync 2 · Restart pods 3 · Reload secrets 1 · Hard refresh 3 · Clear');
  assert.ok(!nut('sync').disabled && tipNut('sync') == null);
});

test('FR-216 (AC-321) falsifier: app đang chạy việc (JOBS chưa xong) không được đếm ở mọi nút; xong việc thì đếm lại', async () => {
  await chon('ledger', 'auth');
  const b = { kind: 'sync', done: false };
  JIG.argo.JOBS.set('|sit-pay-ledger', b);
  bam($('[data-a=refresh]')); await ngat(20); // vẽ lại bảng (và thanh) khi JOBS đổi
  assert.equal(barTxt(), '2 selected · Sync 1 · Restart pods 1 · Reload secrets 1 · Hard refresh 1 · Clear');
  await chon('ledger');
  for (const k of ['sync', 'rs', 'nap', 'hard']) { assert.ok(nut(k).disabled, k); assert.equal(tipNut(k), 'Another action is still running for this app.'); }
  JIG.argo.JOBS.delete('|sit-pay-ledger');
  bam($('[data-a=refresh]')); await ngat(20);
  assert.equal(barTxt(), '1 selected · Sync 1 · Restart pods 1 · Reload secrets 0 · Hard refresh 1 · Clear');
});

test('FR-216 (AC-321) falsifier: app nhiều Secret do ExternalSecret sinh không được đếm ở Reload, lời đúng câu PRD; Secret làm tay không đếm', async () => {
  await chon('web');
  assert.equal(dem('nap'), 'Reload secrets 0');
  assert.ok(nut('nap').disabled);
  assert.equal(tipNut('nap'), MULTI_ES);
  await chon('web', 'auth', 'mail');
  assert.equal(dem('nap'), 'Reload secrets 1', 'chỉ auth');
  await chon('mail');
  assert.match(tipNut('nap'), /made by hand/);
});

test('FR-216 (AC-321) app 0 pod không được đếm ở Restart và Reload; chỉ 1 app Synced → Sync tắt kèm lời', async () => {
  await chon('cart', 'auth');
  assert.equal(barTxt(), '2 selected · Sync 2 · Restart pods 1 · Reload secrets 1 · Hard refresh 2 · Clear');
  await chon('cart');
  assert.ok(nut('rs').disabled && nut('nap').disabled);
  assert.equal(tipNut('rs'), 'This app has no pods right now.');
  await chon('order');
  assert.ok(nut('sync').disabled);
  assert.equal(tipNut('sync'), 'Already Synced.');
  assert.ok(!nut('hard').disabled && tipNut('hard') == null);
});

test('FR-216 (AC-321) Hard refresh trên thanh: POST /argo/lam-moi đúng các app đủ điều kiện (bỏ app đang chạy việc), một toast tổng', async () => {
  await chon('order', 'ledger', 'cart');
  JIG.argo.JOBS.set('|sit-pay-cart', { kind: 'hard', done: false });
  bam($('[data-a=refresh]')); await ngat(20);
  assert.equal(dem('hard'), 'Hard refresh 2');
  lai();
  const truoc = [...doc.querySelectorAll('.toast')].filter((t) => !t.classList.contains('out')).length;
  bam(nut('hard')); await ngat(30);
  assert.deepEqual(post('/argo/lam-moi').map(([, , b]) => b.app).sort(), ['sit-pay-ledger', 'sit-pay-order']);
  assert.equal(post('/argo/sync').length + post('/argo/sync/mo').length + post('/argo/xoa').length + post('/argo/xoa/mo').length, 0);
  assert.equal([...doc.querySelectorAll('.toast')].filter((t) => !t.classList.contains('out')).length, truoc + 1, 'một toast tổng');
  assert.match(txt([...doc.querySelectorAll('.toast')].pop()), /Hard refresh of 2 apps finished/);
  JIG.argo.JOBS.delete('|sit-pay-cart');
  lai();
  await boChon();
  bang.SIT = { ...bang.SIT, apps: SIT };
  bam($('[data-a=refresh]')); await ngat(20);
});

// ── FR-217 (AC-322): một hộp xác nhận cho cả lô; Cancel không ghi; gõ env một lần; kế hoạch đầu một mình rồi tối đa 4 ──
const hop = () => [...doc.querySelectorAll('.backdrop')].filter((b) => !b.classList.contains('out')).map((b) => b.querySelector('.modal')).pop() || null;
const huy = async (m) => { bam(m.querySelectorAll('.modal-foot .btn')[0]); await ngat(6); };
const go = (m, v) => { const g = m.querySelector('[data-gate]'); g.value = v; g.dispatchEvent(suKien('input')); return m.querySelectorAll('.modal-foot .btn')[1]; };
const GHI = ['/argo/sync', '/argo/xoa', '/argo/lam-moi'];
const ghi = () => goi.filter(([m, x]) => m === 'POST' && GHI.includes(x)).length;
// Dòng của hộp: chữ của dòng; dòng Sync thì «tên tag → revision» (hai .tag của .ag-diff)
const dongLo = (m) => [...m.querySelectorAll('ol.ag-lo-list > li')].map((li) => { const t = [...li.querySelectorAll('.tag')].map(txt); return t.length ? `${txt(li.querySelector('b'))} ${t.join(' → ')}` : txt(li); });
const busy = () => JIG.screens.argo.busy();

test('FR-217 (AC-322) falsifier: chọn 3, Sync 3 → 3 POST /argo/sync/mo, một hộp liệt kê 3 app tag → revision; Cancel → 0 POST ghi, hết bận', async () => {
  await doiEnv('SIT');
  await chon('order', 'ledger', 'cart');
  lai();
  bam(nut('sync')); await ngat(20);
  assert.deepEqual(post('/argo/sync/mo').map(([, , b]) => b.app), ['sit-pay-order', 'sit-pay-ledger', 'sit-pay-cart']);
  const m = hop();
  assert.ok(m, 'có hộp');
  assert.equal(doc.querySelectorAll('.backdrop .modal').length, 1, 'một hộp cho cả lô');
  assert.equal(txt(m.querySelector('.modal-head h2')), 'Sync 3 apps on SIT?');
  assert.deepEqual(dongLo(m), ['sit-pay-order rc-1.0.0 → eeeeeeee', 'sit-pay-ledger rc-1.1.0 → eeeeeeee', 'sit-pay-cart rc-1.2.0 → eeeeeeee']);
  assert.ok(!m.classList.contains('danger'), 'Sync non-PROD không đỏ');
  assert.notEqual(busy(), '', 'hộp đang mở: lô vẫn bận');
  await huy(m);
  assert.equal(ghi(), 0, 'Cancel: không POST ghi nào');
  assert.equal(post('/argo/xoa/mo').length, 0);
  assert.equal(busy(), '');
  assert.equal(JIG.argo.LO.dang, false);
});

test('FR-217 (AC-322) falsifier: gõ sai env (chữ thường, env khác) thì nút chạy tắt; gõ đúng thì bật; OK giao đúng các kế hoạch đã duyệt', async () => {
  await chon('order', 'ledger', 'cart');
  lai();
  bam(nut('rs')); await ngat(20);
  const m = hop();
  assert.equal(txt(m.querySelector('.modal-head h2')), 'Restart pods of 3 apps on SIT?');
  assert.ok(m.classList.contains('danger'));
  const run = m.querySelectorAll('.modal-foot .btn')[1];
  assert.ok(run.disabled, 'chưa gõ thì tắt');
  assert.ok(go(m, 'sit').disabled, 'chữ thường không bật');
  assert.ok(go(m, 'PT').disabled, 'env khác không bật');
  assert.ok(!go(m, 'SIT').disabled, 'gõ đúng thì bật');
  assert.equal(m.querySelectorAll('[data-gate]').length, 1, 'gõ env một lần cho cả lô (Q-2)');
  bam(run); await ngat(10);
  assert.deepEqual(JIG.argo.LO.ds.map((x) => [x.key, x.k.ma]), [['|sit-pay-order', 'ke-rs-sit-pay-order'], ['|sit-pay-ledger', 'ke-rs-sit-pay-ledger'], ['|sit-pay-cart', 'ke-rs-sit-pay-cart']]);
  JIG.argo.LO.ds = [];
});

test('FR-217 (AC-322) Restart: dòng có số pod, cảnh báo 1 pod có downtime; app bị loại (0 pod, kế hoạch lỗi) ở Not included kèm lý do', async () => {
  bang.SIT = { ...bang.SIT, apps: SIT.map((a) => (a.repo === 'cart' ? { ...a, pods: [] } : a)) };
  bam($('[data-a=refresh]')); await ngat(20);
  await chon('order', 'ledger', 'cart', 'web');
  lai();
  traLoi['/argo/xoa/mo'] = (b) => (b.app === 'sit-pay-web' ? { loi: 'quyen', cau: 'Your Argo token cannot delete resources of this app.' }
    : { ma: `ke-rs-${b.app}`, env: 'SIT', app: b.app, viec: 'rs', pods: ['p1', 'p2'], rs: 'x', so_pod: b.app === 'sit-pay-order' ? 2 : 1 });
  bam(nut('rs')); await ngat(20);
  assert.deepEqual(post('/argo/xoa/mo').map(([, , b]) => b.app), ['sit-pay-order', 'sit-pay-ledger', 'sit-pay-web'], 'app 0 pod không mở kế hoạch');
  const m = hop();
  assert.equal(txt(m.querySelector('.modal-head h2')), 'Restart pods of 2 apps on SIT?');
  assert.deepEqual(dongLo(m), ['sit-pay-order · 2 pods', 'sit-pay-ledger · 1 pod 1 pod: down until Ready']);
  const bo = [...m.querySelectorAll('ul.ag-lo-list > li')].map(txt);
  assert.deepEqual(bo, ['sit-pay-cart: This app has no pods right now.', 'sit-pay-web: Your Argo token cannot delete resources of this app.']);
  await huy(m);
  assert.equal(ghi(), 0);
  bang.SIT = { ...bang.SIT, apps: SIT };
  bam($('[data-a=refresh]')); await ngat(20);
});

test('FR-217 (AC-322) Sync: app đang có sync chạy hay chưa đọc được revision vào Not included; Reload: chon-secret không mở hộp chọn Secret giữa lô', async () => {
  await chon('order', 'ledger', 'cart');
  lai();
  traLoi['/argo/sync/mo'] = (b) => ({ ma: 'ke-sync-' + b.app, env: 'SIT', ban: b.app === 'sit-pay-cart' ? '' : 'e'.repeat(40), dang: b.app === 'sit-pay-ledger', lech: [], op: {} });
  bam(nut('sync')); await ngat(20);
  let m = hop();
  assert.equal(txt(m.querySelector('.modal-head h2')), 'Sync 1 app on SIT?');
  assert.deepEqual([...m.querySelectorAll('ul.ag-lo-list > li')].map(txt), ['sit-pay-ledger: A sync is already running for this app.', 'sit-pay-cart: Argo could not read the Git revision of this app.']);
  await huy(m);
  lai();
  traLoi['/argo/xoa/mo'] = (b) => (b.app === 'sit-pay-order' ? { loi: 'chon-secret', secrets: ['a', 'b'], cau: 'pick' } : { ma: `ke-nap-${b.app}`, env: 'SIT', app: b.app, viec: 'nap', pods: ['p'], so_pod: 1, secret: { ten: 's' } });
  bang.SIT = { ...bang.SIT, apps: SIT.map((a) => ({ ...a, secret: a.repo + '-env', es: a.repo, so_secret: 1 })) };
  bam($('[data-a=refresh]')); await ngat(20);
  await chon('order', 'ledger');
  bam(nut('nap')); await ngat(20);
  m = hop();
  assert.equal(doc.querySelectorAll('.backdrop .modal').length - doc.querySelectorAll('.backdrop.out .modal').length, 1, 'không có hộp Choose a Secret');
  assert.equal(txt(m.querySelector('.modal-head h2')), 'Reload secrets of 1 app on SIT?');
  assert.deepEqual([...m.querySelectorAll('ul.ag-lo-list > li')].map(txt), [`sit-pay-order: ${MULTI_ES}`]);
  await huy(m);
  assert.equal(ghi(), 0);
  bang.SIT = { ...bang.SIT, apps: SIT };
  bam($('[data-a=refresh]')); await ngat(20);
});

test('FR-217 (AC-322) falsifier đệm lạnh: kế hoạch đầu gửi một mình, bận ngay lúc mở kế hoạch; thả ra thì tối đa 4 kế hoạch cùng lúc', async () => {
  await chon('order', 'ledger', 'cart', 'web', 'auth', 'mail');
  lai();
  treo['/argo/xoa/mo'] = true;
  bam(nut('rs')); await ngat(10);
  assert.equal(dangCho['/argo/xoa/mo'], 1, 'kế hoạch đầu một mình');
  assert.notEqual(busy(), '', 'bận từ trước POST /mo đầu (đổi env bị chặn)');
  bam(nut('rs')); await ngat(6);
  assert.equal(post('/argo/xoa/mo').length, 1, 'bấm lần nữa khi lô đang mở không mở lô thứ hai');
  await tha1('/argo/xoa/mo');
  assert.equal(dangCho['/argo/xoa/mo'], 4, '5 kế hoạch còn lại: 4 cùng lúc');
  await tha('/argo/xoa/mo'); await ngat(10);
  assert.equal(caoNhat['/argo/xoa/mo'], 4);
  assert.equal(post('/argo/xoa/mo').length, 6);
  const m = hop();
  assert.equal(dongLo(m).length, 6);
  await huy(m);
  assert.equal(ghi(), 0);
  assert.equal(busy(), '');
});

test('FR-217 (AC-322, AC-381) cụm PROD: hộp đỏ (danger, callout err) kể cả Sync, gõ PROD; token Argo hết phiên lúc mở kế hoạch thì không mở hộp, hết bận, MỘT toast hết phiên kèm Open Setup', async () => {
  await doiEnv('PROD');
  await boChon();
  for (const r of ['order', 'ledger']) bam(pickOf(`|prod-pay-${r}`));
  await ngat(2);
  lai();
  bam(nut('sync')); await ngat(20);
  let m = hop();
  assert.ok(m.classList.contains('danger'));
  assert.ok(m.querySelector('.callout.err'), 'khung đỏ PROD');
  assert.equal(txt(m.querySelector('[data-gate]').parentNode.querySelector('code')), 'PROD');
  assert.ok(go(m, 'SIT').disabled);
  await huy(m);
  lai();
  const truoc = new Set(doc.querySelectorAll('.toast'));
  traLoi['/argo/xoa/mo'] = (b) => (b.app === 'prod-pay-ledger' ? { loi: 'dang-nhap', cau: 'Sign in to Argo to see apps.' } : { ma: 'ke-rs-' + b.app, env: 'PROD', cum: 'prod', go: 'PROD', so_pod: 2 });
  bam(nut('rs')); await ngat(20);
  assert.equal(hop(), null, 'không mở hộp');
  const moi = [...doc.querySelectorAll('.toast')].filter((t) => !truoc.has(t) && !t.classList.contains('out'));
  assert.deepEqual(moi.map(txt).map((t) => t.replace(/\s*Open Setup.*$/, '')), ['Your Argo sign-in has ended. Sign in to Argo PROD in Setup.'], 'đúng một toast hết phiên do trang bật');
  assert.equal(txt(moi[0].querySelector('[data-toast-act]')), 'Open Setup');
  bam(moi[0].querySelector('[data-toast-close]')); await new Promise((r) => setTimeout(r, 260));
  assert.equal(busy(), '');
  assert.equal(ghi(), 0);
  await boChon();
  await doiEnv('SIT');
});

// ── FR-217 (AC-323): lô xuyên 2 Project — mỗi kế hoạch mở và gửi trong phạm vi Project của chính app đó (header X-Jig-Project), mã riêng từng app ──
test('FR-217 (AC-323) falsifier: lô Sync 3 app ở 2 Project (cùng tên app ở hai Project) → 3 POST /argo/sync/mo, mỗi POST mang Project của app; 3 mã khác nhau, mỗi mã đi với đúng app và Project của nó', async () => {
  globalThis.gopDs = () => [{ ma: 'pay', ten: 'Pay Core', envs: ['SIT'] }, { ma: 'cfm', ten: 'ClassForMe', envs: ['SIT'] }];
  window.khiWs(); await ngat(20);
  await boChon();
  for (const k of ['pay|sit-pay-order', 'cfm|sit-pay-order', 'cfm|sit-pay-ledger']) bam(pickOf(k));
  await ngat(2);
  lai();
  const hdr = (o) => (o.headers || {})['X-Jig-Project'] || '';
  traLoi['/argo/sync/mo'] = (b, o) => ({ ma: `ke-sync-${hdr(o)}-${b.app}`, env: 'SIT', ban: 'e'.repeat(40), dang: false, lech: [], op: {} });
  bam(nut('sync')); await ngat(20);
  assert.deepEqual(post('/argo/sync/mo').map(([, , b, p]) => `${p}|${b.app}`).sort(), ['cfm|sit-pay-ledger', 'cfm|sit-pay-order', 'pay|sit-pay-order'], 'mỗi kế hoạch mở trong Project của app');
  const m = hop();
  assert.equal(txt(m.querySelector('.modal-head h2')), 'Sync 3 apps on SIT?');
  bam(go(m, 'SIT')); await ngat(10);
  const ds = JIG.argo.LO.ds.map((x) => [x.key, x.a.p && x.a.p.ma, x.k.ma]);
  assert.deepEqual(ds.slice().sort(), [['cfm|sit-pay-ledger', 'cfm', 'ke-sync-cfm-sit-pay-ledger'], ['cfm|sit-pay-order', 'cfm', 'ke-sync-cfm-sit-pay-order'], ['pay|sit-pay-order', 'pay', 'ke-sync-pay-sit-pay-order']]);
  assert.equal(new Set(ds.map((x) => x[2])).size, 3, 'không dùng chung mã');
  // Gửi (AC-324, AC-326): POST /argo/sync nào cũng phải mang Project của kế hoạch nó gửi, mỗi mã một lần, xac_nhan là env chụp lúc bấm
  const cua = new Map(ds.map((x) => [x[2], x[1]]));
  const gui = post('/argo/sync');
  assert.ok(gui.every(([, , b, p]) => cua.get(b.ma) === p && b.xac_nhan === 'SIT'), JSON.stringify(gui));
  assert.equal(new Set(gui.map(([, , b]) => b.ma)).size, gui.length, 'mỗi mã gửi một lần');
  assert.equal(gui.length, 3, 'AC-326: lô Sync gửi đủ 3 app');
  JIG.argo.LO.ds = [];
  await boChon();
  globalThis.gopDs = undefined;
  window.khiWs(); await ngat(20);
});

// ── FR-217 (AC-324): Restart/Reload theo lô TUẦN TỰ; một app hỏng thì dừng lô, app còn lại Not started; bận suốt lô; env E chụp lúc bấm ──
// Cầu giả: POST /argo/xoa trả id job-<mã>; GET /argo/xoa/tien-do chưa xong tới khi test đặt XONG[mã] = ok | dung | loi.
const XONG = {};
const cauXoa = () => {
  for (const k of Object.keys(XONG)) delete XONG[k];
  traLoi['/argo/xoa'] = (b, o) => (o.method === 'POST' ? { ok: true, id: 'job-' + b.ma } : { loi: 'Not found' });
  traLoi['/argo/xoa/tien-do'] = (b) => {
    const k = XONG[String(b.id).slice(4)];
    return k ? { xong: true, ket_qua: k, cau: k === 'ok' ? 'Done.' : 'The new pod was not Ready within 180 s. Jig stopped.', buoc: [] } : { xong: false, buoc: [{ ten: 'Delete ReplicaSet', tt: 'xong' }] };
  };
};
const guiXoa = () => post('/argo/xoa').map(([, , b]) => b);
const dong = (r) => $(`[data-app="|sit-pay-${r}"]`);
const toastCuoi = () => txt([...doc.querySelectorAll('.toast')].pop());
// AC-326: toast tổng có nút Details → hộp từng app (tên, kết quả, lý do); đọc xong thì đóng hộp
const chiTiet = async () => {
  const t = [...doc.querySelectorAll('.toast')].pop();
  bam(t.querySelector('[data-toast-act]')); await ngat(4);
  const m = hop(), ds = [...m.querySelectorAll('[data-lo-kq] > li')].map(txt);
  await huy(m);
  return ds;
};
const chayLo = async (kind, ...repos) => {
  await chon(...repos);
  lai(); cauXoa();
  bam(nut(kind)); await ngat(20);
  const m = hop();
  bam(go(m, 'SIT')); await ngat(10);
};

test('FR-217 (AC-324) falsifier: Restart 3 app, app 2 không Ready (dung) → không POST /argo/xoa của app 3, app 3 «Not started»; app sau chỉ gửi khi app trước xong', async () => {
  await doiEnv('SIT');
  await chayLo('rs', 'order', 'ledger', 'cart');
  assert.deepEqual(post('/argo/xoa/mo').map(([, , b]) => b.app), ['sit-pay-order', 'sit-pay-ledger', 'sit-pay-cart'], 'kế hoạch của cả 3 mở lúc mở hộp');
  assert.deepEqual(guiXoa().map((b) => b.ma), ['ke-rs-sit-pay-order'], 'app 1 đang chạy: app 2 chưa gửi');
  assert.notEqual(busy(), '', 'lô đang chạy: bận');
  assert.match(txt(dong('ledger')), /Waiting in batch/);
  assert.ok(dong('ledger').querySelector('[data-a=restart]').disabled, 'dòng đang chờ trong lô: nút ghi tắt');
  bam($('#env-chung [data-env="PT"]')); await ngat(4);
  assert.equal(JIG.env, 'SIT', 'đổi env bằng tay bị chặn giữa lô');
  assert.match(toastCuoi(), /an Argo batch that is still running\. The environment stays SIT\./);
  XONG['ke-rs-sit-pay-order'] = 'ok'; await ngat(30);
  assert.deepEqual(guiXoa().map((b) => b.ma), ['ke-rs-sit-pay-order', 'ke-rs-sit-pay-ledger'], 'app 2 gửi sau khi app 1 xong');
  const i1 = goi.findIndex(([m, p, b]) => m === 'GET' && p === '/argo/xoa/tien-do' && b.id === 'job-ke-rs-sit-pay-order' && XONG['ke-rs-sit-pay-order']);
  const i2 = goi.findIndex(([m, p, b]) => m === 'POST' && p === '/argo/xoa' && b.ma === 'ke-rs-sit-pay-ledger');
  assert.ok(i1 >= 0 && i2 > i1, 'POST của app 2 đi sau tiến độ xong của app 1');
  assert.notEqual(busy(), '', 'chuyển app: vẫn bận');
  XONG['ke-rs-sit-pay-ledger'] = 'dung'; await ngat(30);
  assert.deepEqual(guiXoa().map((b) => b.ma), ['ke-rs-sit-pay-order', 'ke-rs-sit-pay-ledger'], 'không POST /argo/xoa của app 3');
  assert.ok(guiXoa().every((b) => b.xac_nhan === 'SIT'));
  assert.equal(busy(), '', 'lô dừng: hết bận');
  assert.match(txt(dong('cart')), /Not started/);
  assert.doesNotMatch(txt(dong('cart')), /Waiting in batch/);
  assert.match(toastCuoi(), /Restart pods of 3 apps on SIT: 1 ok, 1 failed, 0 skipped, 1 not started\./);
  assert.deepEqual(await chiTiet(), ['sit-pay-order OK', 'sit-pay-ledger Failed The new pod was not Ready within 180 s. Jig stopped.', 'sit-pay-cart Not started']);
  bam($('[data-a=refresh]')); await ngat(20);
  assert.doesNotMatch(txt(dong('cart')), /Not started/, 'Refresh bỏ dấu của lô đã xong');
});

test('AC-513 (FR-275) lô Restart 3 app xong cả: GET /argo/bang?moi=1 cả bảng đúng 1 lần (sau vòng, trước toast tổng); giữa bước tiến độ có cây thì không GET /argo/bang?repo=', async () => {
  await doiEnv('SIT');
  await chon('order', 'ledger', 'cart');
  lai(); cauXoa();
  const tienDo = traLoi['/argo/xoa/tien-do'];
  traLoi['/argo/xoa/tien-do'] = (b) => ({ ...tienDo(b), cay: { rs: 'x-2', pods: [{ ten: 'x-2-a', tt: 'Running', ready: true, khoi_dong: 0, luc: '', rs: 'x-2' }], so_secret: 0 }, app: { health: 'Progressing', sync: 'Synced' } });
  bam(nut('rs')); await ngat(20);
  bam(go(hop(), 'SIT')); await ngat(10);
  XONG['ke-rs-sit-pay-order'] = 'ok'; await ngat(30);
  XONG['ke-rs-sit-pay-ledger'] = 'ok'; await ngat(30);
  XONG['ke-rs-sit-pay-cart'] = 'ok'; await ngat(30);
  assert.equal(busy(), '');
  assert.match(toastCuoi(), /Restart pods of 3 apps on SIT: 3 ok, 0 failed, 0 skipped, 0 not started\./);
  const bg = goi.filter(([m, p, b]) => m === 'GET' && p === '/argo/bang');
  assert.equal(bg.filter(([, , b]) => b.moi === '1' && !b.repo).length, 1, `lô Restart 3 app đọc cả bảng ${bg.filter(([, , b]) => !b.repo).length} lần (phải 1)`);
  assert.equal(bg.filter(([, , b]) => b.repo).length, 0, 'lô: không đọc dòng nào (giữa bước có cây, cuối việc quiet)');
  const iBang = goi.findIndex(([m, p, b]) => m === 'GET' && p === '/argo/bang' && !b.repo), iCuoi = goi.findIndex(([m, p, b]) => p === '/argo/xoa/tien-do' && b.id === 'job-ke-rs-sit-pay-cart' && XONG['ke-rs-sit-pay-cart']);
  assert.ok(iBang > iCuoi, 'đọc bảng sau app cuối xong');
  await boChon();
});

test('FR-217 (AC-324) falsifier env: W.nhanEnv đổi env giữa lúc chuyển sang app 2 (POST giữ treo) → app 2, app 3 vẫn gửi xac_nhan SIT; bận suốt lúc chuyển; xong cả lô thì một toast tổng', async () => {
  await doiEnv('SIT');
  bang.SIT = { ...bang.SIT, apps: SIT.map((x) => ({ ...x, secret: x.repo + '-env', es: x.repo, so_secret: 1 })) };
  bam($('[data-a=refresh]')); await ngat(20);
  await chayLo('nap', 'order', 'ledger', 'cart');
  assert.deepEqual(guiXoa().map((b) => [b.ma, b.xac_nhan]), [['ke-nap-sit-pay-order', 'SIT']]);
  treo['/argo/xoa'] = true;
  XONG['ke-nap-sit-pay-order'] = 'ok'; await ngat(30);
  assert.equal(dangCho['/argo/xoa'], 1, 'POST của app 2 đang treo');
  assert.notEqual(busy(), '', 'giữa app 1 xong và app 2 bắt đầu: vẫn bận');
  window.nhanEnv('PT'); await ngat(10);
  assert.equal(JIG.env, 'PT', 'shell đẩy env không qua busy()');
  await tha('/argo/xoa'); await ngat(10);
  XONG['ke-nap-sit-pay-ledger'] = 'ok'; await ngat(30);
  XONG['ke-nap-sit-pay-cart'] = 'ok'; await ngat(30);
  assert.deepEqual(guiXoa().map((b) => [b.ma, b.xac_nhan]), [['ke-nap-sit-pay-order', 'SIT'], ['ke-nap-sit-pay-ledger', 'SIT'], ['ke-nap-sit-pay-cart', 'SIT']], 'env chụp lúc bấm');
  assert.equal(busy(), '');
  assert.match(toastCuoi(), /Reload secrets of 3 apps on SIT: 3 ok, 0 failed, 0 skipped, 0 not started\./);
  assert.ok(![...doc.querySelectorAll('.toast')].some((t) => /sit-pay-\w+ · Reload secrets finished/.test(txt(t))), 'lô không toast từng app');
  await doiEnv('SIT');
  bang.SIT = { ...bang.SIT, apps: SIT };
  bam($('[data-a=refresh]')); await ngat(20);
});

test('FR-217 (AC-324) đang mở kế hoạch app 2 (POST /argo/xoa/mo treo) → đổi env bị chặn', async () => {
  await chon('order', 'ledger');
  lai(); cauXoa();
  treo['/argo/xoa/mo'] = true;
  bam(nut('rs')); await ngat(6);
  await tha1('/argo/xoa/mo');
  assert.equal(dangCho['/argo/xoa/mo'], 1, 'kế hoạch app 2 đang mở');
  bam($('#env-chung [data-env="PT"]')); await ngat(4);
  assert.equal(JIG.env, 'SIT');
  await tha('/argo/xoa/mo'); await ngat(10);
  await huy(hop());
  assert.equal(busy(), '');
});

test('FR-217 (AC-324) rời màn Argo giữa lô: lô vẫn chạy tới hết; vào lại thấy khung tiến độ của app đang chạy', async () => {
  await chayLo('rs', 'order', 'ledger');
  view.replaceChildren(doc.createElement('div')); // rời màn: el cũ không còn trong trang
  XONG['ke-rs-sit-pay-order'] = 'ok'; await ngat(30);
  assert.deepEqual(guiXoa().map((b) => b.ma), ['ke-rs-sit-pay-order', 'ke-rs-sit-pay-ledger'], 'app 2 vẫn gửi khi đã rời màn');
  assert.notEqual(busy(), '');
  const h = doc.createElement('div'); view.replaceChildren(h); JIG.screens.argo.render(h, { envs: window.JIG_ENVS }); await ngat(20); // vào lại
  assert.ok(dong('ledger').querySelector('.ag-prog'), 'dòng app 2 có khung tiến độ');
  XONG['ke-rs-sit-pay-ledger'] = 'ok'; await ngat(30);
  assert.equal(busy(), '');
  assert.match(toastCuoi(), /Restart pods of 2 apps on SIT: 2 ok, 0 failed, 0 skipped, 0 not started\./);
  await boChon();
});

// ── FR-217 (AC-325): kế hoạch hết hạn giữa lô được mở lại cho riêng app tới lượt; khớp env (và revision với Sync) thì gửi mã MỚI, lệch thì bỏ qua «skipped: plan changed» ──
// Cầu giả: /argo/xoa/mo trả mã ke-<viec>-<app>-<lần mở>, han theo HAN (1 giây: Date.now giả tiến 2 giây là quá hạn), rs theo RS[app] (mặc định x).
const MO = {}; const RS = {}; let HAN = 1;
const cauMo = () => {
  for (const o of [MO, RS]) for (const k of Object.keys(o)) delete o[k];
  traLoi['/argo/xoa/mo'] = (b) => { MO[b.app] = (MO[b.app] || 0) + 1; return { ma: `ke-${b.viec}-${b.app}-${MO[b.app]}`, env: 'SIT', app: b.app, viec: b.viec, pods: [], rs: RS[b.app] || 'x', so_pod: 1, han: HAN }; };
};
const loHan = async (kind, ...repos) => {
  await doiEnv('SIT');
  await chon(...repos);
  lai(); cauXoa(); cauMo();
  bam(nut(kind)); await ngat(20);
  bam(go(hop(), 'SIT')); await ngat(10);
};
const moCua = () => post('/argo/xoa/mo').map(([, , b]) => b.app);

test('FR-217 (AC-325) falsifier: cầu trả han 1, lô Restart 2 app, đồng hồ tiến 2 giây sau app 1 → mở lại kế hoạch app 2 trước khi gửi, POST /argo/xoa mang mã MỚI; không gửi mã hết hạn', async () => {
  HAN = 1;
  await loHan('rs', 'order', 'ledger');
  assert.deepEqual(guiXoa().map((b) => b.ma), ['ke-rs-sit-pay-order-1'], 'app 1 gửi ngay mã vừa mở (chưa quá hạn): không mở lại');
  assert.deepEqual(moCua(), ['sit-pay-order', 'sit-pay-ledger']);
  gio.toi(2000);
  XONG['ke-rs-sit-pay-order-1'] = 'ok'; await ngat(30);
  assert.deepEqual(moCua(), ['sit-pay-order', 'sit-pay-ledger', 'sit-pay-ledger'], 'mở lại kế hoạch của riêng app 2');
  const iMo = goi.findIndex(([m, p, b], i) => m === 'POST' && p === '/argo/xoa/mo' && b.app === 'sit-pay-ledger' && i > goi.findIndex(([m2, p2]) => m2 === 'POST' && p2 === '/argo/xoa'));
  const iGui = goi.findIndex(([m, p, b]) => m === 'POST' && p === '/argo/xoa' && b.ma === 'ke-rs-sit-pay-ledger-2');
  assert.ok(iMo >= 0 && iGui > iMo, 'mở lại đi trước POST ghi của app 2');
  assert.deepEqual(guiXoa().map((b) => [b.ma, b.xac_nhan]), [['ke-rs-sit-pay-order-1', 'SIT'], ['ke-rs-sit-pay-ledger-2', 'SIT']], 'không gửi ke-rs-sit-pay-ledger-1 (hết hạn)');
  assert.equal(hop(), null, 'không hỏi lại');
  XONG['ke-rs-sit-pay-ledger-2'] = 'ok'; await ngat(30);
  assert.equal(busy(), '');
  assert.match(toastCuoi(), /Restart pods of 2 apps on SIT: 2 ok, 0 failed, 0 skipped, 0 not started\./);
  await boChon();
});

test('FR-217 (AC-325) falsifier: Restart mở lại thấy ReplicaSet khác → app đó «skipped: plan changed», không POST ghi của nó; app sau vẫn chạy với mã mới', async () => {
  HAN = 1;
  await loHan('rs', 'order', 'ledger', 'cart');
  RS['sit-pay-ledger'] = 'y'; // Deployment ra RS mới sau khi người dùng duyệt hộp
  gio.toi(2000);
  XONG['ke-rs-sit-pay-order-1'] = 'ok'; await ngat(40);
  assert.deepEqual(moCua().slice(3), ['sit-pay-ledger', 'sit-pay-cart'], 'mở lại app 2 rồi app 3');
  assert.deepEqual(guiXoa().map((b) => b.ma), ['ke-rs-sit-pay-order-1', 'ke-rs-sit-pay-cart-2'], 'không POST /argo/xoa của app 2; app 3 gửi mã mới');
  assert.match(txt(dong('ledger')), /Skipped/);
  assert.match(dong('ledger').querySelector('.badge.warn').getAttribute('title'), /skipped: plan changed\. The ReplicaSet changed\./);
  XONG['ke-rs-sit-pay-cart-2'] = 'ok'; await ngat(30);
  assert.equal(busy(), '');
  assert.match(toastCuoi(), /Restart pods of 3 apps on SIT: 2 ok, 0 failed, 1 skipped, 0 not started\./);
  assert.equal((await chiTiet())[1], 'sit-pay-ledger Skipped skipped: plan changed. The ReplicaSet changed.');
  await boChon();
});

test('FR-217 (AC-325) falsifier: cầu báo het-han cho POST ghi (đồng hồ lệch) → mở lại MỘT lần rồi gửi mã mới; mã cũ chỉ gửi một lần; hết hạn lần nữa thì dừng, không gửi lần ba', async () => {
  HAN = 600;
  await loHan('rs', 'order', 'ledger');
  // app 1 đã gửi mã 1 (cầu giả trả ok): giờ cho cầu báo hết hạn với mọi mã của ledger
  traLoi['/argo/xoa'] = (b, o) => (o.method !== 'POST' ? { loi: 'Not found' } : /ledger/.test(b.ma) ? { loi: 'het-han', cau: 'This box has expired. Open it again.' } : { ok: true, id: 'job-' + b.ma });
  XONG['ke-rs-sit-pay-order-1'] = 'ok'; await ngat(40);
  assert.deepEqual(guiXoa().map((b) => b.ma), ['ke-rs-sit-pay-order-1', 'ke-rs-sit-pay-ledger-1', 'ke-rs-sit-pay-ledger-2'], 'mã cũ một lần, mở lại một lần, mã mới một lần');
  assert.deepEqual(moCua(), ['sit-pay-order', 'sit-pay-ledger', 'sit-pay-ledger']);
  assert.equal(busy(), '', 'hết hạn lần nữa: dừng lô');
  assert.match(toastCuoi(), /Restart pods of 2 apps on SIT: 1 ok, 1 failed, 0 skipped, 0 not started\./);
  assert.equal((await chiTiet())[1], 'sit-pay-ledger Failed This box has expired. Open it again.');
  await boChon();
});

test('FR-217 (AC-325) freshPlan Sync (dùng chung cho AC-326): mở lại thấy revision khác → skipped «Git revision changed», không POST /argo/sync; khớp → mã mới; còn hạn → không mở lại', async () => {
  const fp = JIG.argo.freshPlan;
  assert.equal(typeof fp, 'function');
  lai();
  const a = { ...SIT[0], env: 'SIT', p: null };
  const k = { ma: 'ke-sync-cu', env: 'SIT', ban: 'e'.repeat(40), han: 1, dang: false, _luc: Date.now() };
  assert.deepEqual(await fp('sync', { a, k }, 'SIT'), { k }, 'còn hạn: dùng nguyên');
  assert.equal(post('/argo/sync/mo').length, 0);
  gio.toi(2000);
  traLoi['/argo/sync/mo'] = (b) => ({ ma: 'ke-sync-moi', env: 'SIT', ban: 'f'.repeat(40), dang: false, han: 1 });
  const x = { a, k };
  const r = await fp('sync', x, 'SIT');
  assert.equal(r.kq, 'bo');
  assert.equal(r.note, 'skipped: plan changed. Git revision changed.');
  assert.equal(x.k.ma, 'ke-sync-cu', 'lệch: không lấy mã mới');
  traLoi['/argo/sync/mo'] = () => ({ ma: 'ke-sync-moi', env: 'PT', ban: 'e'.repeat(40), dang: false, han: 1 });
  assert.equal((await fp('sync', { a, k }, 'SIT')).kq, 'bo', 'env khác hộp đã duyệt: bỏ qua');
  traLoi['/argo/sync/mo'] = () => ({ ma: 'ke-sync-moi', env: 'SIT', ban: 'e'.repeat(40), dang: false, han: 1 });
  const y = { a, k }, r2 = await fp('sync', y, 'SIT');
  assert.equal(r2.k.ma, 'ke-sync-moi'); assert.equal(y.k.ma, 'ke-sync-moi');
  traLoi['/argo/sync/mo'] = () => ({ loi: 'Your Argo sign-in has ended. Sign in to Argo.', kieu: 'dang-nhap' }); // FR-237: token Argo hết phiên
  assert.equal((await fp('sync', { a, k }, 'SIT', true)).kq, 'phien');
  assert.equal(post('/argo/sync').length, 0, 'freshPlan không gửi ghi');
  assert.ok(JIG.argo.planExpired({ loi: 'This sync box has expired. Open Sync again.' }) && JIG.argo.planExpired({ loi: 'het-han' }) && !JIG.argo.planExpired({ loi: 'sai-env' }));
});

// ── FR-217 (AC-326): lô Sync SONG SONG tối đa 3; một app lỗi không dừng app khác; mở lại kế hoạch gần hết hạn (AC-325); MỘT toast tổng có Details, báo macOS ──
const MAC = [];
const cauSync = (sai = {}) => {
  traLoi['/argo/sync'] = (b, o) => (o.method !== 'POST' ? { health: 'Healthy', dang: false, op: { bat_dau: 't1', pha: 'Succeeded' } }
    : Object.keys(sai).some((k) => b.ma.includes(k)) ? sai[Object.keys(sai).find((k) => b.ma.includes(k))](b) : { ok: true });
};
const guiSync = () => post('/argo/sync').map(([, , b]) => b);
const loSync = async (...repos) => {
  await doiEnv('SIT');
  await chon(...repos);
  bam(nut('sync')); await ngat(20);
  const m = hop();
  assert.equal(txt(m.querySelector('.modal-head h2')), `Sync ${repos.length} apps on SIT?`);
  bam(go(m, 'SIT')); await ngat(10);
};

test('FR-217 (AC-326) falsifier: Sync 5 app, POST /argo/sync giữ treo → đúng 3 đang chờ, không lúc nào quá 3; app 4 lỗi không dừng app 5; một toast tổng «4 ok, 1 failed, 0 skipped, 0 not started» có Details, báo macOS một lần', async () => {
  globalThis.baoMac = (t, b) => MAC.push([t, b]);
  MAC.length = 0;
  lai();
  cauSync({ 'sit-pay-web': () => ({ loi: 'Argo refused the sync: permission denied.' }) });
  treo['/argo/sync'] = true;
  const toast0 = JIG.toast; const luc = [];
  JIG.toast = (m, t, o) => { if (/^Sync of/.test(m)) luc.push(busy()); return toast0.call(JIG, m, t, o); };
  try {
    await loSync('order', 'ledger', 'cart', 'web', 'auth');
    assert.equal(dangCho['/argo/sync'], 3, 'đầy pool: 3 POST đang chờ');
    assert.notEqual(busy(), '');
    for (let i = 0; i < 6; i++) { await tha1('/argo/sync'); assert.ok((dangCho['/argo/sync'] || 0) <= 3); }
    await tha('/argo/sync'); await ngat(30);
  } finally { JIG.toast = toast0; }
  assert.equal(caoNhat['/argo/sync'], 3, 'không lúc nào quá 3 POST /argo/sync đang chờ');
  const gui = guiSync();
  assert.deepEqual(gui.map((b) => b.ma).sort(), ['ke-sync-sit-pay-auth', 'ke-sync-sit-pay-cart', 'ke-sync-sit-pay-ledger', 'ke-sync-sit-pay-order', 'ke-sync-sit-pay-web'], 'mỗi app một POST, mỗi mã một lần');
  assert.ok(gui.every((b) => b.xac_nhan === 'SIT'));
  assert.equal(luc.length, 1, 'một toast tổng');
  assert.notEqual(luc[0], '', 'lúc vẽ toast tổng lô vẫn bận');
  assert.equal(busy(), '', 'sau toast tổng hết bận');
  assert.match(toastCuoi(), /^Sync of 5 apps on SIT: 4 ok, 1 failed, 0 skipped, 0 not started\.Details$/);
  const t = [...doc.querySelectorAll('.toast')].pop();
  assert.ok(t.querySelector('[data-toast-act]') && t.querySelector('[data-toast-close]'), 'toast có nút Details và nút đóng');
  assert.ok(![...doc.querySelectorAll('.toast')].some((x) => /Argo sync finished/.test(txt(x))), 'lô không toast từng app');
  assert.equal(goi.filter(([m, p, b]) => m === 'GET' && p === '/argo/bang' && b.moi === '1' && !b.repo).length, 1, 'AC-513: lô Sync vẫn đọc cả bảng đúng một lần');
  assert.deepEqual(MAC, [['Sync of 5 apps on SIT', '4 ok, 1 failed, 0 skipped, 0 not started. sit-pay-web: Argo refused the sync: permission denied.']]);
  const ds = await chiTiet();
  assert.equal(ds.length, 5, 'hộp Details 5 dòng');
  assert.ok(ds.includes('sit-pay-web Failed Argo refused the sync: permission denied.') && ds.includes('sit-pay-auth OK'), JSON.stringify(ds));
  delete globalThis.baoMac;
  await boChon();
});

test('FR-217 (AC-326) falsifier: kế hoạch Sync gần hết hạn mở lại trước khi gửi (mã mới); revision đổi → skipped; cầu báo expired → mở lại MỘT lần, mã cũ không gửi lần hai; hết hạn lần nữa → failed', async () => {
  lai();
  const mo = {};
  traLoi['/argo/sync/mo'] = (b) => { mo[b.app] = (mo[b.app] || 0) + 1; return { ma: `ke-sync-${b.app}-${mo[b.app]}`, env: 'SIT', ban: b.app === 'sit-pay-cart' && mo[b.app] > 1 ? 'f'.repeat(40) : 'e'.repeat(40), dang: false, lech: [], op: { bat_dau: 't0' }, han: 1 }; };
  const het = { loi: 'This sync box has expired. Open Sync again.' };
  cauSync({ 'sit-pay-order-1': () => ({ ok: true }), 'sit-pay-ledger': () => het, 'sit-pay-web-1': () => het });
  treo['/argo/sync'] = true;
  await loSync('order', 'ledger', 'cart', 'web');
  // app 1-3 lấy chỗ trong pool trước khi đồng hồ tiến: gửi ngay mã vừa mở
  assert.deepEqual(guiSync().map((b) => b.ma).sort(), ['ke-sync-sit-pay-cart-1', 'ke-sync-sit-pay-ledger-1', 'ke-sync-sit-pay-order-1']);
  gio.toi(2000); // mọi kế hoạch đã quá hạn (han 1 s)
  await tha('/argo/sync'); await ngat(40);
  const ma = guiSync().map((b) => b.ma);
  assert.equal(ma.filter((m) => m === 'ke-sync-sit-pay-web-1').length, 0, 'app 4 tới lượt khi kế hoạch đã quá hạn: không gửi mã cũ');
  assert.deepEqual(ma.filter((m) => /web/.test(m)), ['ke-sync-sit-pay-web-2'], 'app 4 gửi mã mở lại');
  assert.deepEqual(ma.filter((m) => /ledger/.test(m)), ['ke-sync-sit-pay-ledger-1', 'ke-sync-sit-pay-ledger-2'], 'expired: mở lại một lần, mỗi mã gửi một lần, không lần ba');
  assert.deepEqual(ma.filter((m) => /cart/.test(m)), ['ke-sync-sit-pay-cart-1'], 'cart chưa hết hạn ở cầu: không mở lại');
  assert.equal(new Set(ma).size, ma.length, 'không mã nào gửi hai lần');
  assert.equal(busy(), '');
  assert.match(toastCuoi(), /^Sync of 4 apps on SIT: 3 ok, 1 failed, 0 skipped, 0 not started\./);
  const ds = await chiTiet();
  assert.ok(ds.includes('sit-pay-ledger Failed This sync box has expired. Open Sync again.'), JSON.stringify(ds));
  // revision đổi khi mở lại → skipped, không POST của app đó
  lai();
  for (const k of Object.keys(mo)) delete mo[k];
  traLoi['/argo/sync/mo'] = (b) => { mo[b.app] = (mo[b.app] || 0) + 1; return { ma: `ke-sync-${b.app}-${mo[b.app]}`, env: 'SIT', ban: b.app === 'sit-pay-cart' && mo[b.app] > 1 ? 'f'.repeat(40) : 'e'.repeat(40), dang: false, lech: [], op: { bat_dau: 't0' }, han: 1 }; };
  cauSync();
  treo['/argo/sync'] = true;
  await loSync('order', 'ledger', 'web', 'cart');
  gio.toi(2000);
  await tha('/argo/sync'); await ngat(40);
  assert.equal(guiSync().filter((b) => /cart/.test(b.ma)).length, 0, 'revision đổi: không POST /argo/sync của cart');
  assert.match(toastCuoi(), /^Sync of 4 apps on SIT: 3 ok, 0 failed, 1 skipped, 0 not started\./);
  assert.match(txt(dong('cart')), /Skipped/);
  assert.equal((await chiTiet())[3], 'sit-pay-cart Skipped skipped: plan changed. Git revision changed.');
  await boChon();
});

test('FR-217 (AC-326) rời màn giữa lô Sync: lô vẫn chạy tới toast tổng; một app lỗi mạng không làm app khác dừng', async () => {
  lai();
  cauSync({ 'sit-pay-order': () => { throw new Error('mạng'); } });
  treo['/argo/sync'] = true;
  await loSync('order', 'ledger');
  view.replaceChildren(doc.createElement('div'));
  await tha('/argo/sync'); await ngat(30);
  assert.equal(guiSync().length, 2);
  assert.equal(busy(), '');
  assert.match(toastCuoi(), /^Sync of 2 apps on SIT: 1 ok, 1 failed, 0 skipped, 0 not started\./);
  const h = doc.createElement('div'); view.replaceChildren(h); JIG.screens.argo.render(h, { envs: window.JIG_ENVS }); await ngat(20);
  await boChon();
});

// ── FR-217 (AC-327, AC-381): cụm PROD, token Argo PROD hết phiên giữa lô (FR-237: không còn phiên PROD, không còn bọc fetch của ui/chung.js).
// Trang tự bật MỘT toast «Your Argo sign-in has ended…» kèm Open Setup mỗi lô. Đếm theo phần tử còn hiện (lọc out, bẫy CI AC-327): = 1, không 0, không 2.
const HET = 'Your Argo sign-in has ended. Sign in to Argo.';
const tuChoi = { loi: 'dang-nhap', kieu: 'dang_nhap', cau: HET };
const cho5 = () => new Promise((r) => setTimeout(r, 5));
const signIn = () => [...doc.querySelectorAll('.toast')].filter((t) => !t.classList.contains('out') && /Argo sign-in has ended/.test(txt(t)) && [...t.querySelectorAll('[data-toast-act]')].some((b) => txt(b) === 'Open Setup'));
const dongSignIn = async () => { for (const t of signIn()) bam(t.querySelector('[data-toast-close]')); await new Promise((r) => setTimeout(r, 260)); assert.equal(signIn().length, 0); }; // toast tắt sau 220 ms
const toastLo = () => txt([...doc.querySelectorAll('.toast')].filter((t) => / apps on /.test(txt(t))).pop());
const chiTietLo = async () => {
  const t = [...doc.querySelectorAll('.toast')].filter((x) => / apps on /.test(txt(x))).pop();
  bam(t.querySelector('[data-toast-act]')); await ngat(4);
  const m = hop(), ds = [...m.querySelectorAll('[data-lo-kq] > li')].map(txt);
  await huy(m);
  return ds;
};
const chonProd = async (...repos) => { await boChon(); for (const r of repos) bam(pickOf(`|prod-pay-${r}`)); await ngat(2); };
const xacNhanProd = async (kind, n) => {
  bam(nut(kind)); await ngat(20);
  const m = hop();
  assert.ok(m.classList.contains('danger') && m.querySelector('.callout.err'), 'hộp lô cụm PROD: khung đỏ');
  assert.match(txt(m.querySelector('.modal-head h2')), new RegExp(` ${n} apps on PROD\\?$`));
  bam(go(m, 'PROD')); await ngat(10);
};

test('FR-217 (AC-327, AC-352, AC-381) falsifier: Restart 3 app PROD, app 2 bị từ chối vì token Argo hết phiên → app 1 xong, không POST ghi nào cho app 3, «Not started»; đúng MỘT toast hết phiên; toast tổng đếm not started', async () => {
  await doiEnv('PROD');
  await chonProd('order', 'ledger', 'cart');
  lai(); cauXoa();
  traLoi['/argo/xoa/mo'] = (b) => ({ ma: `ke-rs-${b.app}`, env: 'PROD', cum: 'prod', app: b.app, viec: 'rs', pods: [], rs: 'x', so_pod: 2 });
  traLoi['/argo/xoa'] = (b, o) => (o.method !== 'POST' ? { loi: 'Not found' } : /ledger/.test(b.ma) ? tuChoi : { ok: true, id: 'job-' + b.ma });
  const truoc = new Set(doc.querySelectorAll('.toast')); // AC-352: danh tính phần tử, không chỉ số (toast đóng còn 220 ms với lớp out)
  await xacNhanProd('rs', 3);
  assert.deepEqual(guiXoa().map((b) => b.ma), ['ke-rs-prod-pay-order'], 'app 1 đang chạy');
  XONG['ke-rs-prod-pay-order'] = 'ok'; await ngat(30); await cho5(); await ngat(4);
  assert.deepEqual(guiXoa().map((b) => b.ma), ['ke-rs-prod-pay-order', 'ke-rs-prod-pay-ledger'], 'không POST /argo/xoa của app 3');
  assert.equal(post('/argo/xoa/mo').filter(([, , b]) => b.app === 'prod-pay-cart').length, 1, 'app 3 chỉ có kế hoạch mở lúc hộp, không mở lại');
  assert.ok(guiXoa().every((b) => b.xac_nhan === 'PROD'));
  assert.equal(busy(), '');
  assert.match(txt($('[data-app="|prod-pay-cart"]')), /Not started/);
  assert.equal(signIn().length, 1, 'đúng một toast hết phiên Argo (trang bật, kèm Open Setup)');
  const moi = [...doc.querySelectorAll('.toast')].filter((t) => !truoc.has(t)).map(txt);
  assert.equal(moi.length, 2, 'chỉ toast hết phiên và toast tổng: ' + JSON.stringify(moi));
  assert.match(toastLo(), /^Restart pods of 3 apps on PROD: 1 ok, 1 failed, 0 skipped, 1 not started\./);
  assert.deepEqual(await chiTietLo(), ['prod-pay-order OK', `prod-pay-ledger Failed ${HET}`, 'prod-pay-cart Not started']);
  await dongSignIn();
});

test('FR-217 (AC-327, AC-381) falsifier: Sync 4 app PROD song song, app 2 và 3 bị từ chối vì token Argo hết phiên → app 4 không POST, «Not started»; app 1 đã gửi vẫn theo tới xong; MỘT toast hết phiên mỗi lô', async () => {
  await doiEnv('PROD');
  await chonProd('order', 'ledger', 'cart', 'web');
  lai();
  traLoi['/argo/sync/mo'] = (b) => ({ ma: `ke-sync-${b.app}`, env: 'PROD', cum: 'prod', ban: 'e'.repeat(40), dich: 'main', lech: [], dang: false, op: { bat_dau: 't0' } });
  let xong1 = false;
  traLoi['/argo/sync'] = (b, o) => (o.method === 'POST' ? (/ledger|cart/.test(b.ma) ? tuChoi : { ok: true })
    : b.app === 'prod-pay-order' && !xong1 ? { health: 'Progressing', dang: true, op: { bat_dau: 't1' } } : { health: 'Healthy', dang: false, op: { bat_dau: 't1', pha: 'Succeeded' } });
  treo['/argo/sync'] = true;
  const truoc = [...doc.querySelectorAll('.toast')].filter((t) => !t.classList.contains('out')).length;
  await xacNhanProd('sync', 4);
  assert.deepEqual(guiSync().map((b) => b.ma).sort(), ['ke-sync-prod-pay-cart', 'ke-sync-prod-pay-ledger', 'ke-sync-prod-pay-order'], 'pool 3: app 1..3 đã gửi');
  assert.equal(signIn().length, 0);
  await tha('/argo/sync'); await ngat(20); await cho5(); await ngat(10);
  assert.equal(guiSync().filter((b) => /web/.test(b.ma)).length, 0, 'app 4 chưa gửi thì không gửi nữa');
  assert.equal(post('/argo/sync/mo').filter(([, , b]) => b.app === 'prod-pay-web').length, 1, 'không mở lại kế hoạch app 4');
  assert.notEqual(busy(), '', 'app 1 đã gửi: lô còn theo tới xong, không bị huỷ');
  xong1 = true; await ngat(30);
  assert.equal(busy(), '');
  assert.equal(guiSync().length, 3);
  assert.match(txt($('[data-app="|prod-pay-web"]')), /Not started/);
  assert.match(toastLo(), /^Sync of 4 apps on PROD: 1 ok, 2 failed, 0 skipped, 1 not started\./);
  assert.equal(signIn().length, 1, 'hai lần từ chối song song → đúng một toast hết phiên cho cả lô');
  assert.equal([...doc.querySelectorAll('.toast')].filter((t) => !t.classList.contains('out')).length - truoc, 2, 'chỉ toast hết phiên và toast tổng: trang không tự toast lỗi từng app');
  const ds = await chiTietLo();
  assert.deepEqual(ds, ['prod-pay-order OK', `prod-pay-ledger Failed ${HET}`, `prod-pay-cart Failed ${HET}`, 'prod-pay-web Not started']);
  assert.equal(signIn().length, 1, 'toast tổng không thêm toast hết phiên');
  await dongSignIn();
  // mở lại kế hoạch (gần hết hạn) bị từ chối giữa lô: app đó failed, app chưa gửi sau nó không gửi
  lai();
  const mo = {};
  traLoi['/argo/sync/mo'] = (b) => { mo[b.app] = (mo[b.app] || 0) + 1; return mo[b.app] > 1 && b.app === 'prod-pay-ledger' ? tuChoi : { ma: `ke-sync-${b.app}-${mo[b.app]}`, env: 'PROD', cum: 'prod', ban: 'e'.repeat(40), lech: [], dang: false, op: { bat_dau: 't0' }, han: 1 }; };
  traLoi['/argo/sync'] = (b, o) => (o.method === 'POST' ? { ok: true } : { health: 'Healthy', dang: false, op: { bat_dau: 't1', pha: 'Succeeded' } });
  treo['/argo/sync/mo'] = false;
  await chonProd('order', 'ledger', 'cart', 'web');
  bam(nut('sync')); await ngat(20);
  gio.toi(2000); // mọi kế hoạch quá hạn trước khi gửi: lô mở lại từng app
  const m = hop(); bam(go(m, 'PROD')); await ngat(40); await cho5(); await ngat(20);
  const gui = guiSync().map((b) => b.ma);
  assert.ok(!gui.some((x) => /ledger/.test(x)), 'ledger mở lại bị từ chối: không gửi');
  assert.ok(!gui.some((x) => /web/.test(x)), 'app chưa gửi sau lúc hết phiên: không gửi');
  assert.equal(busy(), '');
  assert.match(toastLo(), /not started\./);
  assert.match(toastLo(), / 1 failed, 0 skipped, /);
  assert.equal(signIn().length, 1);
  await dongSignIn();
  await boChon();
  await doiEnv('SIT');
});

test('FR-217 (AC-327, AC-381) PREPROD dùng cụm PROD («PREPROD uses PROD»): hộp lô Sync khung đỏ, callout PREPROD ghi lên cụm PROD, gõ «PROD» (gõ PREPROD không chạy); mọi POST /argo/sync mang xac_nhan PROD', async () => {
  await doiEnv('PREPROD');
  assert.match(txt($('[data-read]')), /PROD cluster · every write needs PROD/, 'badge đầu bảng theo cụm');
  await boChon(); for (const r of ['order', 'ledger', 'cart']) bam(pickOf(`|preprod-pay-${r}`)); await ngat(2);
  lai();
  traLoi['/argo/sync/mo'] = (b) => ({ ma: `ke-sync-${b.app}`, env: 'PREPROD', go: 'PROD', cum: 'prod', ban: 'e'.repeat(40), lech: [], dang: false, op: { bat_dau: 't0' } });
  traLoi['/argo/sync'] = (b, o) => (o.method === 'POST' ? { ok: true } : { health: 'Healthy', dang: false, op: { bat_dau: 't1', pha: 'Succeeded' } });
  bam(nut('sync')); await ngat(20);
  const m = hop();
  assert.ok(m.classList.contains('danger') && m.querySelector('.callout.err'), 'cụm PROD: khung đỏ kể cả PREPROD');
  assert.match(txt(m.querySelector('.modal-head h2')), / 3 apps on PREPROD\?$/, 'tiêu đề vẫn env thật');
  assert.ok([...m.querySelectorAll('.callout')].some((c) => txt(c) === 'This PREPROD writes to the PROD cluster. Same checks as PROD.'), 'callout PREPROD ghi lên cụm PROD');
  assert.equal(txt(m.querySelector('[data-gate]').parentNode.querySelector('code')), 'PROD');
  assert.ok(go(m, 'PREPROD').disabled, 'gõ PREPROD: nút chạy tắt');
  bam(go(m, 'PROD')); await ngat(40);
  assert.equal(guiSync().length, 3);
  assert.ok(guiSync().every((b) => b.xac_nhan === 'PROD'), 'mọi POST ghi mang PROD: ' + JSON.stringify(guiSync()));
  assert.equal(busy(), '');
  assert.match(toastLo(), /^Sync of 3 apps on PREPROD: 3 ok, 0 failed, 0 skipped, 0 not started\./);
  await boChon();
  await doiEnv('SIT');
});

test('FR-237 (AC-381) PREPROD trên cụm PROD, một app: Restart pods gõ «PROD» kèm callout PREPROD, POST /argo/xoa mang xac_nhan PROD; Hard refresh không có hộp', async () => {
  await doiEnv('PREPROD');
  lai(); cauXoa();
  traLoi['/argo/xoa/mo'] = (b) => ({ ma: `ke-rs-${b.app}`, env: 'PREPROD', go: 'PROD', cum: 'prod', app: b.app, viec: 'rs', pods: [], rs: 'order-7f9c', so_pod: 2 });
  const a = { ...bang.PREPROD.apps[0], env: 'PREPROD', p: null };
  const chay = JIG.argo.restartPods(a); await ngat(20);
  const m = hop();
  assert.ok([...m.querySelectorAll('.callout.err')].some((c) => txt(c) === 'This PREPROD writes to the PROD cluster. Same checks as PROD.'));
  assert.ok(![...m.querySelectorAll('.callout')].some((c) => /This is PROD/.test(txt(c))), 'không nói «This is PROD» ở PREPROD');
  assert.equal(txt(m.querySelector('[data-gate]').parentNode.querySelector('code')), 'PROD');
  assert.ok(go(m, 'PREPROD').disabled);
  bam(go(m, 'PROD')); await chay; await ngat(20);
  assert.deepEqual(guiXoa().map((b) => b.xac_nhan), ['PROD']);
  XONG['ke-rs-preprod-pay-order'] = 'ok'; await ngat(30);
  lai();
  await JIG.argo.hardRefresh(a); await ngat(10);
  assert.equal(hop(), null, 'Hard refresh không hộp');
  assert.equal(post('/argo/lam-moi').length, 1);
  await doiEnv('SIT');
});

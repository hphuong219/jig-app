// D-76 (FR-200) phần trang: màn Secrets khi cầu còn dò account của env (`locate`, dang_do) hay dò hỏng (loi_do).
// Dựng man/secret/trang/sm.js thật trên DOM giả (tests/dom_gia.cjs) như sm_dung.test.cjs, nhưng cầu giả do test điều khiển từng bước.
// Đồng hồ chạy nhanh gấp 100 lần (setTimeout chia 100) để vòng 4 giây của dang_do và vòng hỏi Sign in 1 giây chạy được trong test.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { taoDom, suKien, Phan } = require('../../../tests/dom_gia.cjs');

const G = path.resolve(__dirname, '..', '..', '..');
const P = Phan.prototype;
const camel = (k) => k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const setA = P.setAttribute;
P.setAttribute = function (k, v) {
  setA.call(this, k, v);
  if (k.startsWith('data-')) this.dataset[camel(k)] = String(v);
  if (k === 'hidden' || k === 'disabled' || k === 'checked') this[k] = true;
};
P.insertAdjacentHTML = P.insertAdjacentHTML || function (where, h) { const t = new Phan('div', this.ownerDocument); t.innerHTML = h; [...t.children].forEach((c) => (where === 'beforeend' ? this.append(c) : this.prepend(c))); };
for (const k of ['offsetWidth', 'offsetLeft', 'offsetHeight']) if (!(k in P)) Object.defineProperty(P, k, { get: () => 0 });
P.getClientRects = P.getClientRects || function () { return [1]; };

const si = setInterval, st = setTimeout;
globalThis.setInterval = (f, ms) => { const t = si(f, ms); t.unref(); return t; };
globalThis.setTimeout = (f, ms = 0, ...a) => st(f, Math.ceil(ms / 100), ...a); // đồng hồ nhanh gấp 100
const nghe = {};
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete';
doc.hidden = false;
const goi = [];

// Cầu giả: test đổi S giữa các bước
const S = {
  profile: [
    { id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: [], status: 'expired', left: 0, shared: false },
    { id: 'aeh-preprod', role: 'Dev', region: 'ap-southeast-1', envs: ['PREPROD'], status: 'ok', left: 300, shared: false },
  ],
  dang_do: false, loi_do: {}, pha: 'wait', gt: { HOST: 'db.sit', PORT: '5' }, cho: [],
};
function reply(u, method) {
  const p = u.split('?')[0];
  if (p === '/sm/profile') return { profile: S.profile, ws: { ten: 'CFM', tag: 'classforme', du_an: 'classforme' }, envs: ['SIT', 'PT', 'UAT', 'PREPROD'], dang_do: S.dang_do, loi_do: S.loi_do };
  if (p === '/sm/ds') return S.ds || { own: [], hidden: 0, envs: ['PREPROD'] };
  if (p === '/sm/dang-nhap' && method === 'POST') return { ok: true, lenh: 'aws sso login --use-device-code' };
  if (p === '/sm/dang-nhap') return { pha: S.pha, ma: 'WXKD-PLQM' };
  if (p === '/sm/ma-tran') return S.mx || { hang: [] };
  if (p === '/sm/doi-chieu' && method === 'POST') return { ok: true };
  if (p === '/sm/doi-chieu') return { dang: false };
  if (p === '/sm/tep2') return S.tep || { tep: [] };
  if (p === '/sm/so-env' && method === 'POST') return S.so || { loi: 'not mocked' };
  if (p === '/sm/them-thieu' && method === 'POST') return { ket_qua: 'Added' };
  if (p === '/sm/gia-tri') { // AC-350: value của một field (cầu trả số/bool đã json.dumps thành chuỗi); PROD chưa phiên thì can_phien_prod
    const q = new URLSearchParams(u.split('?')[1]), e = q.get('env'), f = q.get('field');
    if (e === 'prod' && !S.phien) return { loi: 'Sign in to PROD first. Writes to PROD need a separate PROD session.', can_phien_prod: true };
    const g = (S.gt || {})[f]; return g === undefined ? { loi: 'Not in local file — fetch again', khong_co: true } : { gt: g };
  }
  return { loi: 'not mocked ' + u };
}
globalThis.window = { // localStorage nhớ thật (AC-339: JIG.store)
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: () => true, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { m: new Map(), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); } }, innerWidth: 1180, innerHeight: 760, location: { hash: '#secret', reload() {} }, history: { replaceState() {} },
  navigator: {}, console: { error: (e) => goi.push('LOI ' + (e && e.message)) }, JIG_ENVS: ['SIT', 'PT', 'UAT', 'PREPROD'],
  async fetch(u, o = {}) {
    goi.push((o.method || 'GET') + ' ' + u);
    if (u.startsWith('/sm/them-thieu')) S.gui = [u, o.body]; // AC-351: thân POST /sm/them-thieu
    if (u.startsWith('/sm/gia-tri')) { // AC-350: đếm lượt đọc đang bay; S.cham giữ lượt lại tới khi test mở (S.mo)
      S.bay = (S.bay || 0) + 1; S.dinh = Math.max(S.dinh || 0, S.bay);
      if (S.cham) await new Promise((r) => S.cho.push(r));
      S.bay--;
    }
    const d = reply(u, o.method || 'GET');
    return { json: async () => JSON.parse(JSON.stringify(d)) };
  },
};
window.top = window;
Object.assign(globalThis, { document: doc, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  requestAnimationFrame: (f) => f(), CSS: { escape: (s) => String(s).replace(/["\\]/g, '\\$&') }, addEventListener: window.addEventListener, removeEventListener: window.removeEventListener });
const ngat = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const cho = (ms) => new Promise((r) => st(r, ms)); // thời gian thật (không chia)
const $ = (s) => doc.querySelector(s);
const bam = (el) => { const e = suKien('click', { target: el }); for (let n = el; n && !e.dung; n = n.parentNode) { e.currentTarget = n; if (n.dispatchEvent) n.dispatchEvent(e); } };
let JIG;
const dung = async () => { goi.length = 0; await JIG.screens.secret.render($('.sm')); await ngat(60); };

test.before(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-sm-do-'));
  const f = path.join(tmp, 'sm.mjs'), ui = 'file://' + path.join(G, 'ui/jig.js');
  fs.writeFileSync(f, fs.readFileSync(path.join(G, 'man/secret/trang/sm.js'), 'utf8').replace("from '/ui/jig.js'", `from ${JSON.stringify(ui)}`));
  try { await import('file://' + f); ({ JIG } = await import(ui)); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  await ngat(60);
});

test('D-76 S3: locate hỏng thì trang báo theo từng env; Check again dò lại (moi=1); dò ổn thì hết báo', async () => {
  S.loi_do = { SIT: 'Not finished after 240 s: locate', UAT: 'AWS tools are not installed. Open Setup.' };
  await dung();
  const c = $('.sm-locerr');
  assert.ok(c, 'có callout lỗi dò');
  assert.match(c.textContent, /SIT.*240 s/);
  assert.match(c.textContent, /UAT.*AWS tools are not installed/);
  assert.doesNotMatch(c.textContent, /PREPROD/);
  S.loi_do = {};
  bam($('[data-relocate]'));
  await ngat(60);
  assert.ok(goi.includes('GET /sm/profile?moi=1'), goi.join('\n'));
  assert.ok(!$('.sm-locerr'), 'dò lại ổn: hết callout');
});

test('D-76 S2: Sign in xong và bấm kiểm lại phiên thì trang gọi /sm/profile?moi=1 (bỏ đệm locate, dò lại)', async () => {
  S.loi_do = {}; S.dang_do = false;
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: [], status: 'expired', left: 0, shared: false }];
  await dung();
  assert.strictEqual($('.sm-pick-acct').textContent, 'default');
  S.pha = 'xong';
  S.profile = [{ ...S.profile[0], envs: ['SIT', 'PT', 'UAT'], status: 'ok', left: 480 }];
  bam($('[data-signin]'));
  await cho(150); await ngat(60);
  const sau = goi.slice(goi.indexOf('POST /sm/dang-nhap'));
  assert.ok(sau.includes('GET /sm/profile?moi=1'), sau.join('\n'));
  assert.ok($('[data-recheck]'), 'đã đăng nhập: có nút kiểm lại phiên');
  goi.length = 0;
  bam($('[data-recheck]'));
  await ngat(60);
  assert.deepStrictEqual(goi.filter((x) => x.startsWith('GET /sm/profile')), ['GET /sm/profile?moi=1']);
});

test('D-76 S4: đang dò (dang_do) mà Sign in thì lượt đọc lại 4 giây không dựng lại màn, không huỷ vòng hỏi Sign in', async (t) => {
  S.loi_do = {}; S.dang_do = true; S.pha = 'wait';
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: [], status: 'expired', left: 0, shared: false }];
  await dung();
  bam($('[data-signin]'));
  t.after(() => { S.pha = 'huy'; S.dang_do = false; }); // test hỏng giữa chừng cũng dừng vòng dò, không treo tiến trình test
  await cho(200); await ngat(60); // ~20 giây theo đồng hồ của trang: nhiều lượt đọc lại dang_do
  const poll = goi.filter((x) => x === 'GET /sm/profile').length;
  const dau = goi.indexOf('GET /sm/profile', goi.indexOf('POST /sm/dang-nhap'));
  assert.ok(poll >= 3 && dau > 0, 'đã đọc lại khi dang_do: ' + goi.join(' | '));
  assert.ok(goi.slice(dau).filter((x) => x === 'GET /sm/dang-nhap').length >= 3, 'vòng hỏi Sign in còn chạy sau lượt đọc lại đầu: ' + goi.join(' | '));
  assert.match($('[data-sess]').textContent, /Waiting for approval in the browser/);
});

test('D-76 S4: dò xong thì thẻ profile cập nhật env tại chỗ (không cần mở lại màn)', async () => {
  S.loi_do = {}; S.dang_do = true; S.pha = 'wait';
  await cho(60); await ngat(60); // lượt Sign in huỷ ở test trước dừng hẳn
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: [], status: 'ok', left: 300, shared: false }];
  await dung();
  const tabs = $('[data-tabs]');
  assert.strictEqual($('.sm-envs').textContent, '');
  S.profile = [{ ...S.profile[0], envs: ['SIT', 'PT', 'UAT'] }]; S.dang_do = false;
  await cho(80); await ngat(60);
  assert.strictEqual($('.sm-envs').textContent, 'SITPTUAT');
  assert.strictEqual($('[data-tabs]'), tabs, 'không dựng lại cả màn');
  assert.ok(goi.some((x) => x.startsWith('GET /sm/ds?profile=default')), 'env đổi: đọc lại danh sách secret');
});

// AC-339 (FR-222): bộ chọn env chung ở tab Secrets. Profile default gom SIT/PT/UAT; chọn PT thì danh sách, số data-n, nhóm env chỉ còn PT;
// lựa chọn nhớ trong JIG.store theo Project (dựng lại màn, đổi tab rồi quay lại vẫn PT); env đã nhớ không còn trong Project thì về All.
const mkS = (env, svc) => ({ name: `classforme/${env.toLowerCase()}/${svc}`, env, svc, keys: ['A'], upd: 5, arn: 'arn:x', fetched: null, path: `/thu/aws_secrets_${env.toLowerCase()}.json` });
const AC339_DS = { own: ['SIT', 'PT', 'UAT'].flatMap((e) => ['notification', 'payment'].map((v) => mkS(e, v))).concat([mkS('SIT', 'identity')]), hidden: 0, envs: ['SIT', 'PT', 'UAT'] };
const rows = () => doc.querySelectorAll('.sm-row[data-n]').map((r) => r.getAttribute('data-n').split('/')[1]);
const heads = () => doc.querySelectorAll('.sm-ghead b').map((b) => b.textContent);
const chon = () => (doc.querySelector('[data-envf] [aria-selected=true]') || {}).textContent;

test('AC-339: chọn PT thì danh sách, số data-n, nhóm env chỉ còn PT; dựng lại màn và đổi tab rồi quay lại vẫn PT; All hiện lại đủ', async () => {
  window.localStorage.m.clear();
  S.loi_do = {}; S.dang_do = false; S.ds = AC339_DS;
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PT', 'UAT'], status: 'ok', left: 300, shared: false }];
  await dung();
  const f = doc.querySelector('[data-envf]');
  assert.ok(f, 'có bộ chọn env trên thanh công cụ');
  assert.deepStrictEqual(f.querySelectorAll('button').map((b) => b.textContent), ['All', 'SIT', 'PT', 'UAT', 'PREPROD'], 'All + env của Project');
  assert.strictEqual(chon(), 'All', 'mặc định All');
  assert.strictEqual(doc.querySelector('b[data-n]').textContent, '7');
  assert.deepStrictEqual(heads(), ['SIT', 'PT', 'UAT']);
  const ds0 = goi.filter((x) => x.startsWith('GET /sm/ds')).length;
  bam(f.querySelector('[data-fenv="PT"]')); await ngat();
  assert.strictEqual(goi.filter((x) => x.startsWith('GET /sm/ds')).length, ds0, 'chọn env không đọc lại AWS');
  assert.deepStrictEqual(heads(), ['PT'], 'chỉ còn nhóm PT');
  assert.deepStrictEqual([...new Set(rows())], ['pt'], 'chỉ còn hàng PT');
  assert.strictEqual(doc.querySelector('b[data-n]').textContent, '2', 'số đếm chỉ tính PT');
  assert.strictEqual(window.localStorage.m.get('jig-m-sm-env-classforme'), '"PT"', 'nhớ theo Project');
  const g = doc.querySelector('[data-group]'); g.checked = false; g.onchange({ target: g }); await ngat();
  assert.deepStrictEqual([...new Set(rows())], ['pt'], 'bỏ nhóm: vẫn chỉ hàng PT');
  g.checked = true; g.onchange({ target: g }); await ngat();
  await dung(); // dựng lại màn: trạng thái từ JIG.store
  assert.strictEqual(chon(), 'PT', 'dựng lại màn vẫn PT');
  assert.deepStrictEqual(heads(), ['PT']);
  JIG.secret.go('files'); await ngat(); JIG.secret.go('list'); await ngat(60);
  assert.strictEqual(chon(), 'PT', 'đổi tab rồi quay lại vẫn PT');
  assert.strictEqual(doc.querySelector('b[data-n]').textContent, '2');
  bam(doc.querySelector('[data-envf] [data-fenv=""]')); await ngat();
  assert.deepStrictEqual(heads(), ['SIT', 'PT', 'UAT'], 'All hiện lại đủ');
  assert.strictEqual(doc.querySelector('b[data-n]').textContent, '7');
});

test('AC-339: env đã nhớ không còn trong Project thì về All, không trống; env không có trong profile thì báo và có nút Show all', async () => {
  window.localStorage.m.clear();
  window.localStorage.m.set('jig-m-sm-env-classforme', '"PROD"');
  S.loi_do = {}; S.dang_do = false; S.ds = AC339_DS;
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PT', 'UAT'], status: 'ok', left: 300, shared: false }];
  await dung();
  assert.strictEqual(chon(), 'All');
  assert.deepStrictEqual(heads(), ['SIT', 'PT', 'UAT']);
  assert.strictEqual(doc.querySelector('b[data-n]').textContent, '7');
  bam(doc.querySelector('[data-envf] [data-fenv="PREPROD"]')); await ngat();
  assert.strictEqual(doc.querySelector('b[data-n]').textContent, '0');
  assert.match(doc.querySelector('.empty').textContent, /No PREPROD secrets in default/);
  bam(doc.querySelector('[data-envall]')); await ngat();
  assert.strictEqual(chon(), 'All');
  assert.strictEqual(doc.querySelector('b[data-n]').textContent, '7');
  S.ds = null; window.localStorage.m.clear();
});

// AC-340 (FR-222): Config matrix dùng chung bộ chọn env. Chọn PT thì chỉ còn cột PT; Compare with code chỉ POST /sm/doi-chieu env pt;
// Errors only chạy trên cột đang hiện; đổi ở Matrix thì tab Secrets theo và ngược lại.
const AC340_MX = { hang: [
  { service: 'payment', o: { sit: { tt: 'loi', ds: [{ bien: 'A', nhom: 'bat_buoc_thieu' }] }, pt: { tt: 'ok', ds: [] }, uat: { tt: 'ok', ds: [] } } },
  { service: 'notification', o: { sit: { tt: 'ok', ds: [] }, pt: { tt: 'loi', ds: [{ bien: 'B', nhom: 'bat_buoc_thieu' }] }, uat: { tt: 'ok', ds: [] } } },
] };
const cols = () => doc.querySelectorAll('.sm-mx-head span').slice(1).map((x) => x.textContent).filter(Boolean); // envDot cũng là span (rỗng)
const cells = () => doc.querySelectorAll('.sm-mx-c').map((c) => c.getAttribute('data-e'));
const svcs = () => doc.querySelectorAll('.sm-mx-svc').map((x) => x.textContent);

test('AC-340: Matrix chọn PT chỉ còn cột PT; Errors only trên cột đang hiện; Compare with code chỉ gọi env pt; All gọi mọi env', async () => {
  window.localStorage.m.clear();
  S.loi_do = {}; S.dang_do = false; S.ds = AC339_DS; S.mx = AC340_MX;
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PT', 'UAT'], status: 'ok', left: 300, shared: false }];
  await dung();
  JIG.secret.go('matrix'); await ngat(60);
  const f = doc.querySelector('[data-envf]');
  assert.ok(f && f.closest('.toolbar'), 'Matrix có bộ chọn env trên thanh công cụ');
  assert.strictEqual(chon(), 'All');
  assert.deepStrictEqual(cols(), ['SIT', 'PT', 'UAT', 'PREPROD'], 'All: mọi env');
  const mx0 = goi.filter((x) => x.startsWith('GET /sm/ma-tran')).length;
  bam(f.querySelector('[data-fenv="PT"]')); await ngat();
  assert.deepStrictEqual(cols(), ['PT'], 'chỉ còn cột PT');
  assert.deepStrictEqual([...new Set(cells())], ['PT'], 'chỉ còn ô PT');
  assert.strictEqual(goi.filter((x) => x.startsWith('GET /sm/ma-tran')).length, mx0, 'đổi env không đọc lại /sm/ma-tran');
  assert.strictEqual(window.localStorage.m.get('jig-m-sm-env-classforme'), '"PT"');
  const er = doc.querySelector('[data-err]'); er.checked = true; er.onchange({ target: er }); await ngat();
  assert.deepStrictEqual(svcs(), ['notification'], 'Errors only xét cột PT: payment lỗi ở SIT bị ẩn');
  er.checked = false; er.onchange({ target: er }); await ngat();
  goi.length = 0;
  doc.querySelector('[data-run]').onclick(); await cho(120); await ngat(60);
  const post = goi.filter((x) => x.startsWith('POST /sm/doi-chieu'));
  assert.strictEqual(post.length, 1, goi.join(' | '));
  assert.ok(!goi.some((x) => /doi-chieu\?env=(sit|uat|preprod)/.test(x)), 'không hỏi env khác: ' + goi.join(' | '));
  assert.ok(goi.some((x) => x.startsWith('GET /sm/doi-chieu?env=pt')), 'chạy env pt');
  bam(doc.querySelector('[data-envf] [data-fenv=""]')); await ngat();
  assert.deepStrictEqual(cols(), ['SIT', 'PT', 'UAT', 'PREPROD'], 'All hiện lại đủ cột');
  goi.length = 0;
  doc.querySelector('[data-run]').onclick(); await cho(300); await ngat(60);
  assert.strictEqual(goi.filter((x) => x.startsWith('POST /sm/doi-chieu')).length, 4, 'All: mọi env như cũ · ' + goi.join(' | '));
});

test('AC-340: đổi ở Matrix thì tab Secrets theo, đổi ở Secrets thì Matrix theo', async () => {
  window.localStorage.m.clear();
  S.loi_do = {}; S.dang_do = false; S.ds = AC339_DS; S.mx = AC340_MX;
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PT', 'UAT'], status: 'ok', left: 300, shared: false }];
  await dung();
  JIG.secret.go('matrix'); await ngat(60);
  bam(doc.querySelector('[data-envf] [data-fenv="UAT"]')); await ngat();
  JIG.secret.go('list'); await ngat(60);
  assert.strictEqual(chon(), 'UAT', 'Secrets theo Matrix');
  assert.deepStrictEqual(heads(), ['UAT']);
  bam(doc.querySelector('[data-envf] [data-fenv="SIT"]')); await ngat();
  JIG.secret.go('matrix'); await ngat(60);
  assert.strictEqual(chon(), 'SIT', 'Matrix theo Secrets');
  assert.deepStrictEqual(cols(), ['SIT']);
  S.ds = null; S.mx = null; window.localStorage.m.clear();
});

// AC-341 (FR-222): tab Files dùng chung bộ chọn env. Chọn PT thì chỉ còn tệp PT (không đọc lại /sm/tep2); đổi ở Files thì Secrets theo và ngược lại;
// All = mọi tệp như cũ; env không có tệp thì báo và có nút Show all environments.
const mkT = (e, kind) => ({ env: e, ten: `aws_secrets_${e}${kind === 'backup' ? '.backup-2026-12-01-0930' : ''}.json`, kind, phut: 30, so_key: 5, xoa_duoc: kind === 'backup' });
const AC341_TEP = { tep: ['sit', 'pt', 'uat'].flatMap((e) => [mkT(e, 'current'), mkT(e, 'backup')]) };
const fenvs = () => doc.querySelectorAll('.sm-frow[data-i] .sm-envchip').map((x) => x.textContent);

test('AC-341: Files chọn PT chỉ còn tệp PT, không đọc lại /sm/tep2; All đủ mọi env; env không có tệp thì báo, Show all về All', async () => {
  window.localStorage.m.clear();
  S.loi_do = {}; S.dang_do = false; S.ds = AC339_DS; S.tep = AC341_TEP;
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PT', 'UAT'], status: 'ok', left: 300, shared: false }];
  await dung();
  JIG.secret.go('files'); await ngat(60);
  const f = doc.querySelector('[data-envf]');
  assert.ok(f && f.closest('.toolbar'), 'Files có bộ chọn env trên thanh công cụ');
  assert.strictEqual(chon(), 'All');
  assert.deepStrictEqual(fenvs(), ['SIT', 'SIT', 'PT', 'PT', 'UAT', 'UAT'], 'All: mọi tệp');
  const t0 = goi.filter((x) => x.startsWith('GET /sm/tep2')).length;
  bam(f.querySelector('[data-fenv="PT"]')); await ngat();
  assert.deepStrictEqual(fenvs(), ['PT', 'PT'], 'chỉ còn tệp PT');
  assert.strictEqual(goi.filter((x) => x.startsWith('GET /sm/tep2')).length, t0, 'đổi env không đọc lại /sm/tep2');
  assert.strictEqual(window.localStorage.m.get('jig-m-sm-env-classforme'), '"PT"');
  const r = doc.querySelectorAll('.sm-frow[data-i]');
  assert.deepStrictEqual(r.map((x) => AC341_TEP.tep[+x.getAttribute('data-i')].env), ['pt', 'pt'], 'data-i trỏ đúng tệp PT (Compare, Delete dùng đúng tệp)');
  bam(doc.querySelector('[data-envf] [data-fenv="PREPROD"]')); await ngat();
  assert.deepStrictEqual(fenvs(), []);
  assert.match(doc.querySelector('.list .empty').textContent, /No PREPROD files on this Mac/);
  bam(doc.querySelector('[data-envall]')); await ngat();
  assert.strictEqual(chon(), 'All');
  assert.deepStrictEqual(fenvs(), ['SIT', 'SIT', 'PT', 'PT', 'UAT', 'UAT'], 'All hiện lại đủ');
});

test('AC-341: đổi ở Files thì tab Secrets và Matrix theo, đổi ở Secrets thì Files theo', async () => {
  window.localStorage.m.clear();
  S.loi_do = {}; S.dang_do = false; S.ds = AC339_DS; S.tep = AC341_TEP; S.mx = AC340_MX;
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PT', 'UAT'], status: 'ok', left: 300, shared: false }];
  await dung();
  JIG.secret.go('files'); await ngat(60);
  bam(doc.querySelector('[data-envf] [data-fenv="UAT"]')); await ngat();
  JIG.secret.go('list'); await ngat(60);
  assert.strictEqual(chon(), 'UAT', 'Secrets theo Files');
  assert.deepStrictEqual(heads(), ['UAT']);
  JIG.secret.go('matrix'); await ngat(60);
  assert.deepStrictEqual(cols(), ['UAT'], 'Matrix theo Files');
  JIG.secret.go('list'); await ngat(60);
  bam(doc.querySelector('[data-envf] [data-fenv="SIT"]')); await ngat();
  JIG.secret.go('files'); await ngat(60);
  assert.strictEqual(chon(), 'SIT', 'Files theo Secrets');
  assert.deepStrictEqual(fenvs(), ['SIT', 'SIT']);
  S.ds = null; S.mx = null; S.tep = null; window.localStorage.m.clear();
});

// AC-351 (FR-227): hộp «Add missing fields to <ENV>» — bấm, bỏ tích, đổi chọn, gõ ở hàng nào (kể cả hàng 0, 1) không đóng hộp, không POST /sm/them-thieu.
// Hộp chỉ đóng bằng Cancel, Esc, bấm nền; Add to file chỉ gửi hàng còn tích; PROD vẫn phải gõ PROD. JIG.modal thật (ui/jig.js).
const mkH = (field, bi_mat = false) => ({ secret: 'svc-a', field, a: 'string', b: 'missing', ket: ['chi_a'], bi_mat });
const AC351_SO = (b) => ({ env_a: 'sit', env_b: b, tep_a: { dau: 'da' }, tep_b: { dau: 'db' }, hang: [mkH('HOST'), mkH('PORT'), mkH('TOKEN', true)] });
const hop = () => doc.querySelectorAll('.backdrop').filter((b) => !b.classList.contains('out')).map((b) => b.querySelector('.modal'))[0] || null;
const moHop = async (b, so) => {
  window.localStorage.m.clear();
  S.loi_do = {}; S.dang_do = false; S.ds = AC339_DS; S.so = so || AC351_SO(b);
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PT', 'UAT', 'PREPROD'], status: 'ok', left: 300, shared: false }];
  await dung();
  JIG.secret.go('env'); await ngat(60);
  doc.querySelector('[data-b]').value = b.toUpperCase();
  bam(doc.querySelector('[data-go]')); await ngat(60);
  const add = doc.querySelector('[data-add]');
  assert.ok(add, 'có nút Add missing fields');
  bam(add); await ngat();
  assert.ok(hop(), 'hộp Add missing fields mở');
  return hop();
};
const them = () => goi.filter((x) => x.startsWith('POST /sm/them-thieu'));
const doi = (el, t, v) => { if (v !== undefined) { if (el.getAttribute('type') === 'checkbox') el.checked = v; else el.value = v; } const e = suKien(t, { target: el }); el.dispatchEvent(e); }; // dispatchEvent của dom_gia gọi cả on<t>

test('AC-351: bấm, bỏ tích, đổi chọn, gõ ở hàng 0 và 1 không đóng hộp, không POST /sm/them-thieu; Add to file gửi đúng hàng còn tích', async () => {
  const m = await moHop('pt');
  const rows = m.querySelectorAll('.sm-arow');
  assert.strictEqual(rows.length, 3);
  assert.ok(rows.every((r) => !r.hasAttribute('data-i')), 'hàng không mang data-i (JIG.modal coi data-i là nút chân hộp)');
  for (const i of [0, 1, 2]) {
    bam(rows[i]); await ngat();
    bam(rows[i].querySelector('.check')); await ngat();
    bam(rows[i].querySelector('[data-m]')); await ngat();
    bam(rows[i].querySelector('code')); await ngat();
    assert.ok(hop(), `bấm hàng ${i} không đóng hộp`);
  }
  doi(rows[1].querySelector('.check'), 'change', false); await ngat();
  doi(rows[0].querySelector('[data-m]'), 'change', 'moi'); await ngat();
  const v0 = rows[0].querySelector('[data-v]'); bam(v0); doi(v0, 'input', 'db.pt'); await ngat();
  const v2 = rows[2].querySelector('[data-v]'); bam(v2); doi(v2, 'input', 's3cret'); await ngat();
  assert.ok(hop(), 'bỏ tích, đổi chọn, gõ không đóng hộp');
  assert.strictEqual(them().length, 0, 'chưa có POST /sm/them-thieu');
  const ok = [...m.querySelectorAll('.modal-foot .btn')].pop();
  assert.ok(!ok.disabled, 'Add to file bật');
  bam(ok); await ngat(60);
  assert.ok(!hop(), 'Add to file đóng hộp');
  const p = them();
  assert.strictEqual(p.length, 1, goi.join(' | '));
  assert.deepStrictEqual(JSON.parse(S.gui[1]).them, [{ secret: 'svc-a', field: 'HOST', cach: 'moi', gt: 'db.pt' }, { secret: 'svc-a', field: 'TOKEN', cach: 'moi', gt: 's3cret' }], 'chỉ gửi hàng còn tích (bỏ PORT)');
});

test('AC-351: Cancel, Esc, bấm nền đóng hộp mà không POST; PROD-gõ: Add to file tắt tới khi gõ đúng PREPROD', async () => {
  let m = await moHop('pt');
  bam(m.querySelector('.modal-foot .btn')); await ngat();
  assert.ok(!hop(), 'Cancel đóng hộp');
  m = await moHop('pt');
  (nghe.keydown || []).slice().forEach((f) => f({ key: 'Escape' })); await ngat();
  assert.ok(!hop(), 'Esc đóng hộp');
  m = await moHop('pt');
  bam(m.parentNode); await ngat();
  assert.ok(!hop(), 'bấm nền đóng hộp');
  assert.strictEqual(them().length, 0);
  m = await moHop('preprod');
  const rows = m.querySelectorAll('.sm-arow');
  doi(rows[2].querySelector('.check'), 'change', false); bam(rows[1]); bam(rows[0]); await ngat();
  const ok = [...m.querySelectorAll('.modal-foot .btn')].pop(), g = m.querySelector('[data-gate]');
  assert.ok(g, 'env cao phải gõ tên env');
  assert.strictEqual(ok.disabled, true, 'chưa gõ PREPROD thì nút tắt');
  bam(ok); await ngat();
  assert.ok(hop() && them().length === 0, 'bấm nút tắt không gửi');
  doi(g, 'input', 'PREPROD'); await ngat();
  assert.ok(!ok.disabled, 'gõ PREPROD thì nút bật');
  bam(ok); await ngat(60);
  assert.strictEqual(them().length, 1);
  S.ds = null; S.so = null; window.localStorage.m.clear();
});

// AC-350 (FR-227): mở hộp là đọc ngay value của S qua GET /sm/gia-tri cho mỗi hàng «Copy from S» và hiện thẳng trong ô sửa được.
// Không sửa → cach 'chep' (cầu chép, giữ kiểu); sửa → 'moi' + chuỗi đã gõ. PROD chưa phiên: hàng báo + Sign in to PROD…, ô trống, Add bị chặn cho hàng đó.
const doc350 = () => goi.filter((x) => x.startsWith('GET /sm/gia-tri'));
const nut = (m) => [...m.querySelectorAll('.modal-foot .btn')].pop();

test('AC-350: Copy from SIT hiện thẳng value trong ô sửa được; không sửa → chep (số 5 không thành "5"), sửa → moi + chuỗi đã gõ; field bí mật không đọc', async () => {
  S.gt = { HOST: 'db.sit', PORT: '5' }; S.gui = null;
  const m = await moHop('pt'); await ngat(60);
  const rows = m.querySelectorAll('.sm-arow'), v = rows.map((r) => r.querySelector('[data-v]'));
  assert.deepStrictEqual(doc350().sort(), ['GET /sm/gia-tri?env=sit&secret=svc-a&field=HOST', 'GET /sm/gia-tri?env=sit&secret=svc-a&field=PORT'], 'đọc ngay khi mở, chỉ hàng Copy, không đọc TOKEN (bí mật)');
  assert.strictEqual(v[0].value, 'db.sit'); assert.strictEqual(v[1].value, '5');
  assert.ok(!v[0].hidden && !v[1].hidden && !v[0].readOnly && !v[1].readOnly, 'ô hiện, sửa được (không che)');
  assert.strictEqual(v[0].getAttribute('type'), null, 'ô không phải password');
  assert.strictEqual(rows[2].querySelector('[data-m]').getAttribute('disabled') !== null || rows[2].querySelector('[data-m]').disabled === true, true, 'select của field bí mật vẫn khoá');
  assert.doesNotMatch(m.textContent, /never shows it/);
  assert.match(m.textContent, /shows it here/);
  doi(v[0], 'input', 'db.pt'); doi(v[2], 'input', 's3cret'); await ngat();
  const ok = nut(m); assert.ok(!ok.disabled, 'Add to file bật');
  bam(ok); await ngat(60);
  assert.deepStrictEqual(JSON.parse(S.gui[1]).them, [
    { secret: 'svc-a', field: 'HOST', cach: 'moi', gt: 'db.pt' },
    { secret: 'svc-a', field: 'PORT', cach: 'chep', gt: '' },
    { secret: 'svc-a', field: 'TOKEN', cach: 'moi', gt: 's3cret' }], 'HOST sửa → moi; PORT không sửa → chep (cầu giữ số 5)');
});

test('AC-350: đổi sang New value rồi về Copy from thì đọc lại và điền; đọc ≤ 4 lượt song song; đang đọc thì ô khoá, Add tắt', async () => {
  S.gt = { HOST: 'db.sit', PORT: '5' }; S.cham = true; S.dinh = 0; S.cho = [];
  const so = AC351_SO('pt'); so.hang = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'HOST'].map((f) => mkH(f));
  'A1 A2 A3 A4 A5 A6'.split(' ').forEach((f, i) => { S.gt[f] = 'v' + i; });
  const m = await moHop('pt', so); await ngat(30);
  assert.strictEqual(S.dinh, 4, 'đúng 4 lượt bay cùng lúc');
  const rows = m.querySelectorAll('.sm-arow'), v = rows.map((r) => r.querySelector('[data-v]'));
  assert.ok(v[6].readOnly && v[6].value === '' && /Reading SIT/.test(v[6].placeholder), 'đang đọc: ô khoá, lời Reading SIT…');
  assert.ok(nut(m).disabled, 'còn hàng đang đọc thì Add tắt');
  S.cham = false; for (let i = 0; i < 8 && S.cho.length; i++) { S.cho.splice(0).forEach((r) => r()); await ngat(30); }
  assert.ok(S.dinh <= 4, 'không quá 4 lượt song song: ' + S.dinh);
  assert.deepStrictEqual(v.map((x) => x.value), ['v0', 'v1', 'v2', 'v3', 'v4', 'v5', 'db.sit']);
  assert.ok(!nut(m).disabled);
  const s6 = rows[6].querySelector('[data-m]');
  doi(s6, 'change', 'moi'); await ngat();
  assert.strictEqual(v[6].value, '', 'New value: ô trống');
  assert.ok(nut(m).disabled, 'New value trống thì Add tắt');
  goi.length = 0; S.gt.HOST = 'db.sit2';
  doi(s6, 'change', 'chep'); await ngat(60);
  assert.deepStrictEqual(doc350(), ['GET /sm/gia-tri?env=sit&secret=svc-a&field=HOST'], 'về Copy from: đọc lại');
  assert.strictEqual(v[6].value, 'db.sit2');
  bam(m.querySelector('.modal-foot .btn')); await ngat();
  S.gt = { HOST: 'db.sit', PORT: '5' };
});

test('AC-350: nguồn PROD chưa có phiên → hàng báo + Sign in to PROD…, ô trống, Add bị chặn cho hàng đó, không chặn hàng khác; đăng nhập xong thì đọc lại và điền', async () => {
  S.phien = false; S.gui = null;
  const so = { env_a: 'prod', env_b: 'pt', tep_a: { dau: 'da' }, tep_b: { dau: 'db' }, hang: [mkH('HOST'), mkH('TOKEN', true)] };
  const m = await moHop('pt', so); await ngat(60);
  const rows = m.querySelectorAll('.sm-arow'), v = rows.map((r) => r.querySelector('[data-v]')), msg = rows[0].querySelector('[data-msg]');
  assert.ok(!msg.hidden && /Sign in to PROD first/.test(msg.textContent), 'hàng HOST báo lời của cầu');
  const pp = msg.querySelector('[data-pp]');
  assert.ok(pp && /Sign in to PROD/.test(pp.textContent), 'có nút Sign in to PROD…');
  assert.ok(!pp.hasAttribute('data-i'), 'nút không mang data-i');
  assert.strictEqual(v[0].value, '', 'không điền');
  assert.ok(rows[1].querySelector('[data-msg]').hidden, 'hàng bí mật không báo');
  doi(v[1], 'input', 's3cret'); await ngat();
  assert.ok(nut(m).disabled, 'HOST còn tích, ô rỗng → Add tắt');
  bam(nut(m)); await ngat();
  assert.ok(hop() && !S.gui, 'bấm nút tắt không gửi');
  doi(rows[0].querySelector('.check'), 'change', false); await ngat();
  assert.ok(!nut(m).disabled, 'bỏ tích HOST → hàng khác Add được');
  doi(rows[0].querySelector('.check'), 'change', true); await ngat();
  assert.ok(nut(m).disabled);
  let dn = 0; window.ppDangNhap = async () => { dn++; S.phien = true; return true; };
  goi.length = 0; bam(pp); await ngat(60);
  assert.strictEqual(dn, 1);
  assert.deepStrictEqual(doc350(), ['GET /sm/gia-tri?env=prod&secret=svc-a&field=HOST'], 'đăng nhập xong đọc lại');
  assert.ok(msg.hidden && v[0].value === 'db.sit', 'điền value, hết lời báo');
  assert.ok(!nut(m).disabled);
  bam(nut(m)); await ngat(60);
  assert.deepStrictEqual(JSON.parse(S.gui[1]).them, [{ secret: 'svc-a', field: 'HOST', cach: 'chep', gt: '' }, { secret: 'svc-a', field: 'TOKEN', cach: 'moi', gt: 's3cret' }]);
  delete window.ppDangNhap; S.phien = false; S.ds = null; S.so = null; window.localStorage.m.clear();
});

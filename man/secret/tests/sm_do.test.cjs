// D-76 (FR-200) phần trang: màn Secrets khi cầu còn dò account của env (`locate`, dang_do) hay dò hỏng (loi_do).
// Dựng man/secret/trang/sm.js thật trên DOM giả (tests/dom_gia.cjs) như sm_dung.test.cjs, nhưng cầu giả do test điều khiển từng bước.
// Đồng hồ chạy nhanh gấp 100 lần (setTimeout chia 100) để vòng 4 giây của dang_do và vòng hỏi Sign in 1 giây chạy được trong test.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const PHIEN_CU = 'Sign in to ' + 'PROD'; // AC-386: ghép từ mảnh để rg của falsifier không vớ test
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
  if (p === '/sm/profile') return { profile: S.profile, ws: { ten: 'CFM', tag: 'classforme', du_an: 'classforme' }, envs: S.envs || ['SIT', 'PT', 'UAT', 'PREPROD'], dang_do: S.dang_do, loi_do: S.loi_do, ...(S.cmpOff ? { doi_chieu: false } : {}) };
  if (p === '/sm/truong') return S.tr ? S.tr(new URLSearchParams(u.split('?')[1]).get('env')) : { loi: 'not mocked ' + u }; // AC-392: Fill secrets
  if (p === '/sm/ds') return (typeof S.ds === 'function' ? S.ds() : S.ds) || { own: [], hidden: 0, envs: ['PREPROD'] }; // AC-383: hàm để đổi theo lượt đọc
  if (p === '/sm/fetch-mot' && method === 'POST') return S.fmR || { loi: 'not mocked fetch-mot' }; // AC-383
  if (p === '/sm/prod') { S.prodGoi = (S.prodGoi || 0) + 1; return { prod: typeof S.prod === 'function' ? S.prod() : S.prod || { nguon: 'aws', trang_thai: 'khong_dung', sua: 'setup:prod:aws' } }; } // AC-382
  if (p === '/sm/day-thu' && method === 'POST') return (typeof S.day === 'function' ? S.day(S.dayT[S.dayT.length - 1]) : S.day) || { loi: 'not mocked day-thu' }; // AC-382: kế hoạch Push
  if (p === '/sm/day' && method === 'POST') return S.dayR || { loi: 'not mocked day' };
  if (p === '/sm/luu' && method === 'POST') return S.luuR || { loi: 'not mocked luu' };
  if (p === '/sm/finder' && method === 'POST') return { ok: true };
  if (p === '/sm/dang-nhap' && method === 'POST') return S.pkce ? { ok: true, lenh: 'aws sso login --sso-session aeh', pkce: true } : { ok: true, lenh: 'aws sso login --use-device-code', pkce: false }; // AC-357
  if (p === '/sm/dang-nhap') return S.pkce ? { pha: S.pha, pkce: true } : { pha: S.pha, ma: 'WXKD-PLQM', pkce: false };
  if (p === '/sm/ma-tran') return S.mx || { hang: [] };
  if (p === '/sm/doi-chieu' && method === 'POST') return { ok: true };
  if (p === '/sm/doi-chieu') return { dang: false };
  if (p === '/sm/tep') return { tep: [] };
  if (p === '/sm/so-env' && method === 'POST') return S.so || { loi: 'not mocked' };
  if (p === '/sm/them-thieu' && method === 'POST') return { ket_qua: 'Added' };
  if (p === '/sm/so-truong' && method === 'POST') return { trung: Object.keys(S.soT.gt).filter((f) => (S.gt || {})[f] === S.soT.gt[f]) }; // AC-394: chỉ tên field trùng
  if (p === '/sm/khac') return S.khac(new URLSearchParams(u.split('?')[1]));
  if (p === '/sm/gia-tri') { // M-SM12: mọi value của một secret (ngăn kéo Keys). AC-384: PROD không field → chỉ tên field; có field → đúng field đó (+ goi_y khi có dich)
    const q = new URLSearchParams(u.split('?')[1]), e = q.get('env').toLowerCase(), fd = q.get('field'), dich = q.get('dich'), gt = S.gt || {};
    if (e === 'prod' && S.tuChoi) return { loi: S.tuChoi };
    if (fd) return fd in gt ? { gt: { [fd]: gt[fd] }, ...(dich ? { goi_y: gt[fd].replace(/PROD/g, dich.toUpperCase()) } : {}) } : { loi: 'Not in local file — fetch again', khong_co: true };
    if (e === 'prod') return { an: true, keys: Object.keys(gt) };
    return { gt: { ...gt } };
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
    if (u.startsWith('/sm/luu')) S.luu = JSON.parse(o.body); // AC-416: thân POST /sm/luu (Fill › Save to file)
    if (u.startsWith('/sm/fetch-mot')) S.fm = JSON.parse(o.body); // AC-383: tên gửi đi của Fetch
    if (u === '/sm/day-thu') (S.dayT ||= []).push(JSON.parse(o.body));
    if (u === '/sm/finder') S.finder = JSON.parse(o.body);
    if (u.split('?')[0] === '/sm/day') S.dayB = JSON.parse(o.body); // AC-383: tên gửi đi của Push
    if (u.startsWith('/sm/so-truong')) S.soT = JSON.parse(o.body); // AC-394: thân POST /sm/so-truong (Paste JSON ở PROD)
    const cham = S.cham && S.cham(u); if (cham) await cham; // AC-392: giữ một lượt đọc lại để lượt sau về trước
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

test('D-76 AC-317 S3: locate hỏng thì trang báo theo từng env; Check again dò lại (moi=1); dò ổn thì hết báo', async () => {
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

test('D-76 AC-317 S2: Sign in xong và bấm kiểm lại phiên thì trang gọi /sm/profile?moi=1 (bỏ đệm locate, dò lại)', async () => {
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

test('D-76 AC-317 S4: đang dò (dang_do) mà Sign in thì lượt đọc lại 4 giây không dựng lại màn, không huỷ vòng hỏi Sign in', async (t) => {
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

test('D-76 AC-317 S4: dò xong thì thẻ profile cập nhật env tại chỗ (không cần mở lại màn)', async () => {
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
  assert.ok(!doc.querySelector('[data-group]'), 'M-SM14: không còn công tắc Group by env, luôn nhóm theo env');
  await dung(); // dựng lại màn: trạng thái từ JIG.store
  assert.strictEqual(chon(), 'PT', 'dựng lại màn vẫn PT');
  assert.deepStrictEqual(heads(), ['PT']);
  JIG.secret.go('matrix'); await ngat(); JIG.secret.go('list'); await ngat(60);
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

// AC-351 (FR-227): hộp «Add missing fields to <ENV>» — bấm, bỏ tích, gõ ở hàng nào (kể cả hàng 0, 1) không đóng hộp, không POST /sm/them-thieu.
// Hộp chỉ đóng bằng Cancel, Esc, bấm nền; Add to file chỉ gửi hàng còn tích; PREPROD/PROD vẫn phải gõ tên env. JIG.modal thật (ui/jig.js).
// Hộp theo M-SM13 (PR #7): value nguồn (va/vb) và value gợi ý (goi_y, đã đổi tên env) về cùng /sm/so-env; không gọi /sm/gia-tri.
const mkH = (field, bi_mat = false, va = 'v-' + field.toLowerCase(), goi_y = va) => ({ secret: 'svc-a', field, a: 'text', b: 'missing', ket: ['chi_a'], nhac_chep: [], bi_mat, ...(va === null ? {} : { va, goi_y }) });
const AC351_SO = (b) => ({ env_a: 'sit', env_b: b, tep_a: { dau: 'da' }, tep_b: { dau: 'db' }, hang: [mkH('HOST', false, 'db.sit', 'db.' + b), mkH('PORT', false, '5'), mkH('TOKEN', true, 'tk-sit')] });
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
const nut = (m) => [...m.querySelectorAll('.modal-foot .btn')].pop();
const arows = (m) => m.querySelectorAll('.sm-arow').filter((r) => r.hasAttribute('data-r')); // hàng đầu bảng (head) không mang data-r

test('AC-351: bấm, bỏ tích, gõ ở hàng 0 và 1 không đóng hộp, không POST /sm/them-thieu; Add to file gửi đúng hàng còn tích', async () => {
  const m = await moHop('pt');
  const rows = arows(m);
  assert.strictEqual(rows.length, 3);
  assert.ok(m.querySelectorAll('.sm-arow').every((r) => !r.hasAttribute('data-i')), 'hàng không mang data-i (JIG.modal coi data-i là nút chân hộp)');
  for (const i of [0, 1, 2]) {
    bam(rows[i]); await ngat();
    bam(rows[i].querySelector('.check')); await ngat();
    bam(rows[i].querySelector('[data-v]')); await ngat();
    bam(rows[i].querySelector('code')); await ngat();
    assert.ok(hop(), `bấm hàng ${i} không đóng hộp`);
  }
  doi(rows[1].querySelector('.check'), 'change', false); await ngat();
  doi(rows[0].querySelector('[data-v]'), 'input', 'db.pt2'); await ngat();
  doi(rows[2].querySelector('[data-v]'), 'input', 's3cret'); await ngat();
  assert.ok(hop(), 'bỏ tích, gõ không đóng hộp');
  assert.strictEqual(them().length, 0, 'chưa có POST /sm/them-thieu');
  const ok = nut(m);
  assert.ok(!ok.disabled, 'Add to file bật');
  bam(ok); await ngat(60);
  assert.ok(!hop(), 'Add to file đóng hộp');
  assert.strictEqual(them().length, 1, goi.join(' | '));
  assert.deepStrictEqual(JSON.parse(S.gui[1]).them, [{ secret: 'svc-a', field: 'HOST', cach: 'moi', gt: 'db.pt2' }, { secret: 'svc-a', field: 'TOKEN', cach: 'moi', gt: 's3cret' }], 'chỉ gửi hàng còn tích (bỏ PORT)');
});

test('AC-351: Cancel, Esc, bấm nền đóng hộp mà không POST; PREPROD: Add to file tắt tới khi gõ đúng PREPROD, bấm hàng 1 không lách được ô gõ', async () => {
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
  const rows = arows(m);
  doi(rows[2].querySelector('.check'), 'change', false); bam(rows[1]); bam(rows[0]); await ngat();
  assert.ok(hop() && them().length === 0, 'bấm hàng 1 không gửi (không lách ô gõ PREPROD)');
  const ok = nut(m), g = m.querySelector('[data-gate]');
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

// AC-350 → M-SM13 (A1, 03/12): value nguồn hiện thẳng trong hộp (cột S), ô đích điền sẵn goi_y; không gọi /sm/gia-tri.
// Để nguyên value nguồn → cach 'chep' (cầu chép, giữ kiểu); khác → 'moi' + chữ trong ô. Nguồn PROD: không có va, Show từng field (AC-384, AC-385).
test('AC-350: value SIT hiện thẳng, ô PT điền sẵn goi_y; không sửa → chep (số 5 không thành "5"), goi_y khác hay sửa → moi; không gọi /sm/gia-tri', async () => {
  S.gui = null;
  const m = await moHop('pt'); await ngat(60);
  const rows = arows(m), v = rows.map((r) => r.querySelector('[data-v]'));
  assert.strictEqual(goi.filter((x) => x.startsWith('GET /sm/gia-tri')).length, 0, 'value về cùng /sm/so-env, không đọc từng field');
  assert.deepStrictEqual(rows.map((r) => r.querySelector('.sm-cval').textContent), ['db.sit', '5', 'tk-sit'], 'cột SIT hiện value nguồn');
  assert.deepStrictEqual(v.map((x) => x.value || x.textContent), ['db.pt', '5', 'tk-sit'], 'ô PT điền sẵn goi_y'); // dom_gia không lấy value của textarea từ nội dung
  assert.ok(!rows[0].querySelector('[data-sw]').hidden && rows[1].querySelector('[data-sw]').hidden, 'nhãn SIT → PT chỉ ở hàng đã đổi tên env');
  assert.ok(v.every((x) => !x.hidden && !x.readOnly && x.getAttribute('type') === null), 'ô không che, sửa được');
  doi(v[2], 'input', 's3cret'); await ngat();
  bam(nut(m)); await ngat(60);
  assert.deepStrictEqual(JSON.parse(S.gui[1]).them, [
    { secret: 'svc-a', field: 'HOST', cach: 'moi', gt: 'db.pt' },
    { secret: 'svc-a', field: 'PORT', cach: 'chep', gt: '' },
    { secret: 'svc-a', field: 'TOKEN', cach: 'moi', gt: 's3cret' }], 'HOST goi_y khác → moi; PORT để nguyên → chep (cầu giữ số 5); TOKEN sửa → moi');
});

test('AC-350, AC-384, AC-385: nguồn PROD — không value trong DOM tới khi Show; field thường hay bí mật để trống đều gửi chep (Q2-4 b2)', async () => {
  S.gui = null;
  const so = { env_a: 'prod', env_b: 'pt', tep_a: { dau: 'da' }, tep_b: { dau: 'db' }, hang: [{ ...mkH('HOST', false, null), an_a: true }, { ...mkH('TOKEN', true, null), an_a: true }] };
  const m = await moHop('pt', so); await ngat(60);
  const rows = arows(m), v = rows.map((r) => r.querySelector('[data-v]'));
  assert.ok(rows.every((r) => /Hidden/.test(r.querySelector('.sm-cval').textContent) && r.querySelector('.sm-cval [data-show]')), 'cột PROD: Hidden + Show');
  assert.ok(!m.textContent.includes(PHIEN_CU), 'không còn chữ đăng nhập phiên PROD');
  assert.deepStrictEqual(v.map((x) => x.value || x.textContent), ['', ''], 'không điền');
  assert.ok(!nut(m).disabled, 'AC-385: TOKEN bí mật PROD chưa Show, ô trống → Add vẫn bật (chép ở cầu)');
  assert.strictEqual(v[1].getAttribute('placeholder'), 'Empty: copy from PROD', 'AC-385: ô TOKEN nói chép từ PROD như field thường');
  bam(nut(m)); await ngat(60);
  assert.deepStrictEqual(JSON.parse(S.gui[1]).them, [{ secret: 'svc-a', field: 'HOST', cach: 'chep', gt: '' }, { secret: 'svc-a', field: 'TOKEN', cach: 'chep', gt: '' }]);
  S.ds = null; S.so = null; window.localStorage.m.clear();
});

// AC-384 (FR-238, D-79): value PROD che mặc định ở ngăn kéo Keys, Compare envs, Add missing; Show một field thì chỉ field đó hiện.
const PV = { HOST: 'PROD-VAL-host.prod', PORT: 'PROD-VAL-5432', TOKEN: 'PROD-VAL-tk' };
const coPV = (el) => Object.values(PV).filter((x) => (el.outerHTML || '').includes(x) || el.textContent.includes(x) || el.querySelectorAll('textarea,input').some((i) => String(i.value || '').includes(x)));
const giaTri = () => goi.filter((x) => x.startsWith('GET /sm/gia-tri'));

test('AC-384: Keys PROD — DOM không có value, không gọi /sm/gia-tri trước Show; Show HOST chỉ hiện HOST, Copy value chỉ ở HOST; SIT vẫn hiện ngay', async () => {
  S.gt = { ...PV }; S.tuChoi = null;
  const p = { id: 'aeh-prod', role: 'Dev', region: 'ap-southeast-1', envs: ['PROD'], status: 'ok', left: 300 };
  const sec = (env) => ({ name: `${env.toLowerCase()}/classforme/order`, env, keys: ['HOST', 'PORT'], upd: 5, arn: 'arn:x', path: '/thu/x.json', fetched: { keys: ['HOST', 'PORT'], phut: 1 } });
  goi.length = 0;
  JIG.secret.keysDrawer(sec('PROD'), p, () => {}); await ngat(60);
  const d = nk(), row = (k) => d.querySelectorAll('[data-k]').find((r) => r.dataset.k === k);
  assert.deepStrictEqual(coPV(doc.body), [], 'value PROD không vào DOM trước Show');
  assert.strictEqual(giaTri().length, 0, 'không đọc value PROD khi mở ngăn kéo: ' + goi.join(' | '));
  assert.ok(['HOST', 'PORT'].every((k) => row(k).querySelector('[data-show]') && row(k).querySelector('[data-cv]').hidden && row(k).querySelector('[data-v]').textContent === '••••'), 'mỗi hàng ••••, Show, Copy value ẩn');
  bam(row('HOST').querySelector('[data-show]')); await ngat(60);
  assert.deepStrictEqual(giaTri(), ['GET /sm/gia-tri?env=PROD&secret=prod%2Fclassforme%2Forder&field=HOST'], 'Show gọi đúng một field');
  assert.strictEqual(row('HOST').querySelector('[data-in]').value, PV.HOST, 'HOST hiện');
  assert.ok(!row('HOST').querySelector('[data-cv]').hidden && !row('HOST').querySelector('[data-show]'), 'HOST: Copy value hiện, nút Show bỏ');
  assert.strictEqual(row('PORT').querySelector('[data-v]').textContent, '••••', 'PORT vẫn che');
  assert.ok(row('PORT').querySelector('[data-cv]').hidden && row('PORT').querySelector('[data-show]'), 'PORT: Copy value vẫn ẩn, còn Show');
  assert.deepStrictEqual(coPV(doc.body), [PV.HOST], 'chỉ value HOST vào DOM');
  S.tuChoi = 'PROD refused'; bam(row('PORT').querySelector('[data-show]')); await ngat(60);
  assert.match(d.querySelector('[data-verr]').textContent, /PROD refused/, 'cầu từ chối: báo lỗi');
  assert.deepStrictEqual(coPV(doc.body), [PV.HOST], 'từ chối thì PORT không hiện');
  S.tuChoi = null;
  S.gt = { HOST: 'db.sit', PORT: '5' };
  JIG.secret.keysDrawer(sec('SIT'), p, () => {}); await ngat(60);
  assert.deepStrictEqual(doc.querySelectorAll('[data-in]').slice(-2).map((x) => x.value), ['db.sit', '5'], 'SIT: value hiện ngay, không Show');
  assert.strictEqual(nk().querySelectorAll('[data-show]').length, 0, 'SIT không có nút Show');
});

test('AC-384: Compare envs UAT ↔ PROD — ô PROD chỉ có loại value + Show, Show A chỉ hiện A; UAT hiện thẳng', async () => {
  S.gt = { ...PV };
  const h = (field, vb) => ({ secret: 'order', field, a: 'text', b: 'text', ket: ['khac'], nhac_a: [], nhac_b: [], va: 'uat-' + field, an_b: true });
  const so = { env_a: 'uat', env_b: 'prod', tep_a: { dau: 'da' }, tep_b: { dau: 'db' }, hang: [h('HOST'), h('PORT')] };
  window.localStorage.m.clear();
  Object.assign(S, { loi_do: {}, dang_do: false, ds: AC339_DS, so, envs: ['SIT', 'PT', 'UAT', 'PROD'] });
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PT', 'UAT'], status: 'ok', left: 300, shared: false }];
  await dung();
  JIG.secret.go('env'); await ngat(60);
  assert.match(doc.querySelector('.sm-cmpnote').textContent, /PROD values are hidden\. Show one field at a time\./);
  doc.querySelector('[data-a]').value = 'UAT'; doc.querySelector('[data-b]').value = 'PROD';
  bam(doc.querySelector('[data-go]')); await ngat(60);
  doi(doc.querySelector('[data-all]'), 'change', true); await ngat(30);
  const res = doc.querySelector('[data-res]'), crow = (f) => res.querySelectorAll('.sm-crow[data-ix]').find((r) => r.querySelectorAll('code')[1].textContent === f);
  assert.deepStrictEqual(coPV(res), [], 'value PROD không vào DOM trước Show');
  assert.ok(crow('HOST').textContent.includes('uat-HOST'), 'UAT hiện thẳng');
  assert.strictEqual(res.querySelectorAll('[data-show="b"]').length, 2, 'mỗi ô PROD một nút Show');
  goi.length = 0;
  bam(crow('HOST').querySelector('[data-show]')); await ngat(60);
  assert.deepStrictEqual(giaTri(), ['GET /sm/gia-tri?env=prod&secret=order&field=HOST']);
  assert.deepStrictEqual(coPV(doc.querySelector('[data-res]')), [PV.HOST], 'Show HOST: chỉ HOST hiện, PORT vẫn che');
  assert.ok(crow('PORT').querySelector('[data-show]') && !crow('HOST').querySelector('[data-show]'));
  Object.assign(S, { ds: null, so: null, envs: null }); window.localStorage.m.clear();
});

test('AC-384: Add missing nguồn PROD — Show hàng 0 chỉ hiện value hàng 0, ô đích điền goi_y của cầu; hàng 1 vẫn Hidden', async () => {
  S.gui = null; S.gt = { ...PV };
  const so = { env_a: 'prod', env_b: 'pt', tep_a: { dau: 'da' }, tep_b: { dau: 'db' }, hang: [{ ...mkH('HOST', false, null), an_a: true }, { ...mkH('PORT', false, null), an_a: true }] };
  const m = await moHop('pt', so); await ngat(60);
  const rows = arows(m), v = rows.map((r) => r.querySelector('[data-v]'));
  assert.deepStrictEqual(coPV(m), [], 'value PROD không vào hộp trước Show');
  goi.length = 0;
  bam(rows[0].querySelector('[data-show]')); await ngat(60);
  assert.deepStrictEqual(giaTri(), ['GET /sm/gia-tri?env=prod&secret=svc-a&field=HOST&dich=pt']);
  assert.ok(hop(), 'Show không đóng hộp');
  assert.strictEqual(rows[0].querySelector('.sm-cval').textContent, PV.HOST);
  assert.strictEqual(v[0].value, 'PT-VAL-host.prod', 'ô PT điền goi_y');
  assert.ok(/Hidden/.test(rows[1].querySelector('.sm-cval').textContent) && rows[1].querySelector('[data-show]'), 'hàng 1 vẫn che');
  assert.deepStrictEqual(coPV(m), [PV.HOST], 'chỉ value hàng 0');
  bam(nut(m)); await ngat(60);
  assert.deepStrictEqual(JSON.parse(S.gui[1]).them, [{ secret: 'svc-a', field: 'HOST', cach: 'moi', gt: 'PT-VAL-host.prod' }, { secret: 'svc-a', field: 'PORT', cach: 'chep', gt: '' }]);
  S.ds = null; S.so = null; window.localStorage.m.clear();
});

// AC-385 (FR-238, D-79, Q2-4 b2): value PROD, kể cả field bí mật, Copy, gợi ý, chép như field thường; chỉ còn che mặc định + Show.
test('AC-385: Keys PROD — field bí mật (TOKEN) sau Show có Copy value, chép đúng value; chưa Show thì Copy ẩn, DOM không value', async () => {
  S.gt = { ...PV }; S.tuChoi = null;
  const p = { id: 'aeh-prod', role: 'Dev', region: 'ap-southeast-1', envs: ['PROD'], status: 'ok', left: 300 };
  const s = { name: 'prod/classforme/pay', env: 'PROD', keys: ['TOKEN', 'PORT'], upd: 5, arn: 'arn:x', path: '/thu/x.json', fetched: { keys: ['TOKEN', 'PORT'], phut: 1 } };
  const cp = [], c0 = JIG.copy; JIG.copy = (v) => { cp.push(v); };
  try {
    JIG.secret.keysDrawer(s, p, () => {}); await ngat(60);
    const d = nk(), row = (k) => d.querySelectorAll('[data-k]').find((r) => r.dataset.k === k);
    assert.deepStrictEqual(coPV(d), [], 'chưa Show: không value PROD trong ngăn kéo');
    assert.ok(row('TOKEN').querySelector('[data-cv]').hidden, 'chưa Show: Copy value ẩn');
    bam(row('TOKEN').querySelector('[data-show]')); await ngat(60);
    const cv = row('TOKEN').querySelector('[data-cv]');
    assert.ok(!cv.hidden && !cv.disabled, 'TOKEN bí mật đã Show: Copy value bật');
    bam(cv); await ngat();
    assert.deepStrictEqual(cp, [PV.TOKEN], 'Copy value chép đúng value TOKEN');
    assert.deepStrictEqual(coPV(d), [PV.TOKEN], 'PORT vẫn che');
  } finally { JIG.copy = c0; }
});

test('AC-385: Add missing UAT nguồn PROD — Show field bí mật (TOKEN) điền goi_y của cầu vào ô UAT; giữ nguyên thì gửi chep, sửa thì gửi moi', async () => {
  S.gui = null; S.gt = { ...PV };
  const so = { env_a: 'prod', env_b: 'uat', tep_a: { dau: 'da' }, tep_b: { dau: 'db' }, hang: [{ ...mkH('TOKEN', true, null), an_a: true }, { ...mkH('PORT', false, null), an_a: true }] };
  const m = await moHop('uat', so); await ngat(60);
  const rows = arows(m), v = rows.map((r) => r.querySelector('[data-v]'));
  assert.deepStrictEqual(coPV(m), [], 'chưa Show: không value PROD trong hộp');
  assert.ok(rows[0].querySelector('[data-show]'), 'field bí mật PROD có nút Show');
  goi.length = 0;
  bam(rows[0].querySelector('[data-show]')); await ngat(60);
  assert.deepStrictEqual(giaTri(), ['GET /sm/gia-tri?env=prod&secret=svc-a&field=TOKEN&dich=uat']);
  assert.strictEqual(rows[0].querySelector('.sm-cval').textContent, PV.TOKEN, 'TOKEN hiện sau Show');
  assert.strictEqual(v[0].value, 'UAT-VAL-tk', 'ô UAT điền goi_y của field bí mật');
  assert.ok(!nut(m).disabled, 'Add bật');
  assert.deepStrictEqual(coPV(m), [PV.TOKEN], 'PORT vẫn che');
  bam(nut(m)); await ngat(60);
  assert.deepStrictEqual(JSON.parse(S.gui[1]).them, [{ secret: 'svc-a', field: 'TOKEN', cach: 'moi', gt: 'UAT-VAL-tk' }, { secret: 'svc-a', field: 'PORT', cach: 'chep', gt: '' }]);
  S.ds = null; S.so = null; window.localStorage.m.clear();
});

// ══ AC-392 (FR-238): trang Secrets 1.22 gỡ cùng test của nó (tests/fill_nap, secret_trang, cmp_trang, ma_tran_trang .test.cjs). Ca nào màn Midnight có
// hành vi tương ứng (sm.js ghi «1.22») mà sm_dien, sm_dung, sm_do chưa thử thì chép sang đây, viết lại trên ngăn kéo Fill secrets, Config matrix của sm.js.
const FL = (env, o = {}) => { const cdc = o.cdc !== false, f = (ten, x) => ({ ten, gt: '', co: false, bi_mat: false, can: false, khong_md: false, canh_bao: false, moi: false, the: [], mac_dinh: '', goi: '', min_byte: 0, ...x });
  return { tep: `aws_secrets_${env}.json`, sua_luc: o.sua || 1, co_doi_chieu: cdc, bo_qua: [], ghi_chu: [], service: [{ key: `${env}/classforme/order`, ten: 'order', co_doi_chieu: cdc, nhan: '', truong: [
    f('DB_URL', o.du ? { gt: 'postgres://h', co: true } : { can: cdc, khong_md: true, the: [['nang', 'code reads it, no default']] }),
    f('LOG_LEVEL', o.du ? { gt: 'info', co: true } : { can: cdc, canh_bao: true }),
    f('PORT', { gt: o.port || '80', co: true }),
  ] }] }; };
const nk = () => doc.querySelectorAll('.drawer').pop(); // ngăn kéo mới nhất (ngăn kéo đã đóng có thể còn trong DOM giả)
const q = (s) => nk().querySelector(s);
const qa = (s) => nk().querySelectorAll(s);
const fTab = async (id) => { bam(qa('.tabs button').find((b) => b.dataset.id === id)); await ngat(60); };
const fLai = async () => { await fTab('code'); await fTab('fill'); }; // mở lại mục Fill: sm.js đọc lại /sm/truong
const loc = async (v) => { const s = q('[data-floc]'); s.value = v; s.onchange(); await ngat(); };
const goO = (el, v) => { el.value = v; el.dispatchEvent(suKien('input', { target: el })); };
const fIn = (ten) => q(`[data-f="${ten}"] [data-fin]`);
const moFill = async (env = 'SIT') => { JIG.secret.fillDrawer({ env }); await ngat(60); };
const nen392 = async (them = {}) => {
  window.localStorage.m.clear(); Object.assign(S, { ds: null, mx: null, loi_do: {}, dang_do: false, envs: null, cmpOff: false, cham: null, tr: null }, them);
  S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PT', 'UAT'], status: 'ok', left: 300, shared: false }];
  await dung();
};

test('AC-392 ← fill_nap: mở lại Fill khi tệp không đổi thì không báo; tệp đổi khi đang gõ dở thì giữ bản nháp và báo; Reload bỏ bản nháp, nạp tệp mới', async () => {
  let sua = 1;
  await nen392({ tr: (e) => FL(e, { sua, port: String(80 + sua) }) });
  await moFill(); await loc('het');
  assert.strictEqual(fIn('PORT').value, '81');
  goO(fIn('DB_URL'), 'postgres://x');
  await fLai();
  assert.strictEqual(q('[data-fchg]').textContent, '', 'tệp không đổi: không báo');
  assert.strictEqual(fIn('DB_URL').value, 'postgres://x', 'bản nháp còn');
  sua = 2; await fLai();
  assert.match(q('[data-fchg]').textContent, /^The SIT secret file on this Mac changed after you started editing\. Your entered values are kept and not saved yet\. Reload the file to see it; this discards them\./);
  assert.strictEqual(fIn('DB_URL').value, 'postgres://x', 'tệp đổi không ghi đè giá trị đang gõ');
  bam(q('[data-freload]')); await ngat(60);
  assert.strictEqual(q('[data-fchg]').textContent, '', 'nạp lại thì hết báo');
  assert.strictEqual(fIn('DB_URL').value, '', 'Reload bỏ bản nháp');
  assert.strictEqual(fIn('PORT').value, '82', 'thấy tệp mới');
  assert.strictEqual(JIG.secret.unsavedAll(), 0);
});

test('AC-392 ← fill_nap: lượt đọc cũ về sau lượt mới (đổi env nhanh) thì bỏ, không hiện tệp của env kia', async () => {
  let tha = null;
  await nen392({ tr: (e) => FL(e), cham: (u) => (u === '/sm/truong?env=sit' && !tha ? new Promise((r) => { tha = r; }) : null) });
  JIG.secret.fillDrawer({ env: 'SIT' }); await ngat(20);
  assert.ok(tha, 'lượt đọc SIT đang treo');
  bam(qa('.seg button').find((b) => b.dataset.env === 'PT')); await ngat(60);
  assert.strictEqual(q('.sm-fl-key').textContent, 'pt/classforme/order');
  tha(); await ngat(60);
  assert.strictEqual(q('.sm-fl-key').textContent, 'pt/classforme/order', 'lượt SIT về sau không vẽ đè PT');
  assert.strictEqual(q('.seg [aria-selected=true]').dataset.env, 'PT');
});

test('AC-392 ← fill_nap: PROD chưa có tệp làm việc thì nói Fetch PROD tạo nó, bản .fetch- cũ không được sửa, nút sang Secrets; env khác giữ câu của cầu', async () => {
  await nen392({ envs: ['SIT', 'PT', 'UAT', 'PREPROD', 'PROD'], tr: (e) => ({ loi: `No secret file for ${e} yet.` }) });
  await moFill('PROD');
  assert.match(q('[data-flist]').textContent, /^PROD has no working file on this Mac yetFetch PROD to write aws_secrets_prod\.json; Fill secrets edits that file\. Copies fetched by older Jig versions \(aws_secrets_prod\.fetch-<time>\.json\) are not edited\.Go to Secrets$/);
  assert.doesNotMatch(q('[data-flist]').textContent, /Fetch it first/);
  bam(qa('.seg button').find((b) => b.dataset.env === 'SIT')); await ngat(60);
  assert.match(q('[data-flist]').textContent, /^No secret file for sit yet\.Fetch SIT on the Secrets tab to make the file, then fill it here\.Go to Secrets$/);
  JIG.secret.go('env'); await ngat(20);
  bam(q('[data-fgo]')); await ngat(60);
  assert.strictEqual(doc.querySelector('.tabs [aria-selected=true]').dataset.id, 'list', 'Go to Secrets: đóng ngăn kéo, về tab Secrets (nơi Fetch)');
});

test('AC-392 ← fill_nap FR-92: chưa so với mã thì Fill hiện mọi field và nói vì sao (Project tắt Compare nói khác); chọn tay Fields the code needs được giữ, Show all fields; có Compare thì về bộ lọc mặc định', async () => {
  let cdc = false;
  await nen392({ cmpOff: true, tr: (e) => FL(e, { cdc }) });
  await moFill();
  assert.strictEqual(q('[data-floc]').value, 'het');
  assert.deepStrictEqual(qa('[data-f]').map((r) => r.dataset.f), ['DB_URL', 'LOG_LEVEL', 'PORT']);
  assert.strictEqual(q('[data-fnote]').textContent, 'Compare with code is off for this project, so Jig does not know which fields the code needs. All fields are shown.');
  assert.ok(!q('[data-fnote]').hidden);
  assert.doesNotMatch(q('[data-flist]').textContent, /Every field the code needs has a value/);
  await nen392({ tr: (e) => FL(e, { cdc }) });
  await moFill();
  assert.strictEqual(q('[data-fnote]').textContent, 'SIT has not been compared with code yet, so Jig does not know which fields the code needs. All fields are shown.');
  await loc('can');
  assert.match(q('[data-flist]').textContent, /^Jig does not know which fields the code needsSIT has not been compared with code yet, so Jig does not know which fields the code needs\.Show all fields$/);
  await fLai();
  assert.strictEqual(q('[data-floc]').value, 'can', 'Jig không tự đổi lại lựa chọn của người dùng');
  bam(q('[data-fall]')); await ngat();
  assert.strictEqual(q('[data-floc]').value, 'het');
  assert.deepStrictEqual(qa('[data-f]').map((r) => r.dataset.f), ['DB_URL', 'LOG_LEVEL', 'PORT']);
  await moFill(); assert.strictEqual(q('[data-floc]').value, 'het', 'ngăn kéo mới: Jig tự hiện mọi field');
  cdc = true; await fLai();
  assert.strictEqual(q('[data-floc]').value, 'can', 'có Compare thì trả về bộ lọc mặc định');
  assert.ok(q('[data-fnote]').hidden);
  await nen392({ tr: (e) => FL(e, { du: true }) });
  await moFill();
  assert.strictEqual(q('[data-floc]').value, 'can');
  assert.match(q('[data-flist]').textContent, /^Nothing to fill on SITEvery field the code needs has a value in the file\.Show all fields$/);
});

test('AC-392 ← secret_trang AC-190, cmp_trang AC-215: chip đỏ «code needs, no default», bắt buộc ⚠ là chip vàng «code needs (warning)», không lặp nhãn của cầu', async () => {
  await nen392({ tr: (e) => FL(e) });
  await moFill();
  const tags = (ten) => q(`[data-f="${ten}"] [data-ftags]`).querySelectorAll('.badge').map((b) => [b.className, b.textContent]);
  assert.deepStrictEqual(tags('DB_URL'), [['badge', 'empty'], ['badge err', 'code needs, no default']], 'không lặp «code reads it, no default» của cầu');
  assert.deepStrictEqual(tags('LOG_LEVEL'), [['badge', 'empty'], ['badge warn', 'code needs (warning)']], 'cảnh báo: vàng, không đỏ');
  assert.deepStrictEqual(qa('[data-f]').map((r) => r.dataset.f), ['DB_URL', 'LOG_LEVEL'], 'Fields the code needs: bỏ field đã có value');
});

test('AC-392 ← ma_tran_trang: Jenkins «View in Secrets» (sessionStorage jig-secret-o) mở Config matrix đúng ô service × env, hiện chi tiết, rồi xoá khoá', async () => {
  const goc = globalThis.sessionStorage, ses = new Map([['jig-secret-o', JSON.stringify({ service: 'notification', env: 'pt', du_an: 'classforme' })]]);
  globalThis.sessionStorage = { getItem: (k) => (ses.has(k) ? ses.get(k) : null), setItem: (k, v) => ses.set(k, String(v)), removeItem: (k) => ses.delete(k) };
  const click = P.click; P.click = function () { bam(this); }; // sm.js gọi ô.click() rồi bắt ở rowsEl.onclick: DOM giả không nổi bọt ở click(), trình duyệt có
  try {
    await nen392({ mx: AC340_MX });
    await cho(30); await ngat(60); // sm.js bấm ô bằng setTimeout(…, 0): chờ đồng hồ thật một nhịp rồi mới xét
    assert.strictEqual(doc.querySelector('.tabs [aria-selected=true]').dataset.id, 'matrix');
    const on = doc.querySelector('.sm-mx-c.on');
    assert.ok(on, 'có ô được chọn');
    assert.deepStrictEqual([on.dataset.s, on.dataset.e], ['notification', 'PT']);
    assert.match(doc.querySelector('[data-det] .sm-det-h').textContent, /notification.*PT/);
    assert.ok(!ses.has('jig-secret-o'), 'khoá đã xoá: mở lại màn không nhảy ô nữa');
  } finally { globalThis.sessionStorage = goc; P.click = click; Object.assign(S, { mx: null }); }
});

test('AC-357: CLI ≥ 2.22 (pkce) thì thẻ Sign in không có .sm-code, chỉ «Finish sign-in in your browser»; CLI cũ vẫn hiện mã như AC-294', async (t) => {
  S.loi_do = {}; S.dang_do = false;
  const xem = async (pkce) => {
    S.pkce = pkce; S.pha = 'wait';
    S.profile = [{ id: 'default', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT'], status: 'expired', left: 0, shared: false }];
    await dung();
    JIG.secret.go('list'); await ngat(60); // test trước để màn ở tab Matrix (ui.tab nhớ giữa các lần dựng)
    bam($('[data-signin]'));
    await ngat(60);
    const mo = { code: !!$('.sm-code'), h: $('.sm-signin h3').textContent };
    await cho(40); await ngat(60);
    const cho_ = { code: $('.sm-code') && $('.sm-code').textContent, h: $('.sm-signin h3').textContent, card: $('.sm-signin').textContent, sess: $('[data-sess]').textContent };
    bam($('[data-cancel]')); await ngat(60);
    return { mo, cho: cho_ };
  };
  t.after(() => { S.pkce = false; S.pha = 'wait'; });
  const a = await xem(true);
  assert.strictEqual(a.mo.code, false, 'pkce: thẻ mở không có .sm-code');
  assert.strictEqual(a.cho.code, null, 'pkce: lúc chờ không có .sm-code');
  assert.strictEqual(a.cho.h, 'Finish sign-in in your browser');
  assert.doesNotMatch(a.cho.card, /WXKD|····/);
  assert.match(a.cho.sess, /Finish sign-in in your browser/);
  const b = await xem(false);
  assert.strictEqual(b.cho.code, 'WXKD-PLQM', 'CLI cũ: mã thiết bị hiện như AC-294');
  assert.strictEqual(b.cho.h, 'Approve the request in your browser');
});

// ══ AC-382 (FR-238): Fetch PROD, Push PROD theo C-PROD-1 của AWS PROD (cầu giả /sm/prod); lý do là chữ trong DOM (callout #pg-aws), không chỉ title ══
const AWS_HET = { nguon: 'aws', trang_thai: 'het_phien', ma: null, ly_do: 'AWS sign-in has expired for aeh-prod.', danh_tinh: null, sua: 'setup:prod:aws', luc: 1 };
const AWS_OK = { nguon: 'aws', trang_thai: 'san_sang', ma: null, ly_do: '', danh_tinh: 'aeh-prod · u@x (Dev)', sua: 'setup:prod:aws', luc: 1 };
const nen382 = async (prod) => {
  window.localStorage.m.clear();
  const sec = (env) => ({ name: `${env.toLowerCase()}/classforme/order`, env, svc: 'order', keys: ['HOST'], upd: 5, arn: 'arn:x', path: `/thu/${env}.json`, fetched: { phut: 3, keys: ['HOST'] } });
  Object.assign(S, { mx: null, loi_do: {}, dang_do: false, cmpOff: false, cham: null, tr: null, envs: ['SIT', 'PROD'], prod, prodGoi: 0,
    ds: { own: [sec('SIT'), sec('PROD')], hidden: 0, envs: ['SIT', 'PROD'] } });
  S.profile = [{ id: 'aeh-prod', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PROD'], status: 'ok', left: null, shared: false }];
  await dung();
  JIG.secret.go('list'); await ngat(60);
};
const tat = (b) => !!b && b.getAttribute('data-pg-tat') !== null && b.getAttribute('disabled') !== null;
const fetchBtns = (env) => doc.querySelectorAll('.sm-group').filter((g) => g.querySelector(`[data-fetchall="${env}"]`))
  .flatMap((g) => [g.querySelector(`[data-fetchall="${env}"]`), ...g.querySelectorAll('[data-a="fetch"]')]);

test('AC-382: AWS PROD het_phien → Fetch PROD (nhóm và hàng) tắt, lý do + Sign in AWS trong DOM; SIT vẫn bật; mở màn gọi /sm/prod?moi=1', async (t) => {
  t.after(() => { S.prod = null; S.envs = null; S.ds = null; });
  await nen382(AWS_HET);
  assert.ok(goi.includes('GET /sm/prod?moi=1'), goi.join('\n'));
  const pr = fetchBtns('PROD');
  assert.strictEqual(pr.length, 2);
  assert.ok(pr.every(tat), 'Fetch PROD tắt (disabled + data-pg-tat)');
  assert.ok(pr.every((b) => b.getAttribute('aria-describedby') === 'pg-aws'), 'nút trỏ tới callout lý do');
  const note = doc.querySelector('#pg-aws');
  assert.ok(note && /expired for aeh-prod/.test(note.textContent), 'lý do là chữ trong DOM');
  assert.ok(note.querySelector('[data-pg-fix="setup:prod:aws"]') && /Sign in AWS/.test(note.textContent), 'nút Sign in AWS');
  assert.ok(fetchBtns('SIT').every((b) => !tat(b)), 'SIT không bị PROD chặn');
  assert.ok(!$('.sm').textContent.includes(PHIEN_CU), 'màn không còn nút đăng nhập phiên PROD');
});

test('AC-382: AWS PROD san_sang → Fetch PROD bật; dang_kiem thì «Checking access…» rồi tự hỏi lại tới khi có kết quả', async (t) => {
  t.after(() => { S.prod = null; S.envs = null; S.ds = null; });
  await nen382(AWS_OK);
  assert.ok(fetchBtns('PROD').every((b) => !tat(b)), 'sts rc=0: Fetch PROD không bị tắt vì phiên');
  assert.ok(!doc.querySelector('.pg-note.err'), 'không có callout lỗi');
  let n = 0;
  await nen382(() => (++n < 3 ? { nguon: 'aws', trang_thai: 'dang_kiem', sua: 'setup:prod:aws' } : AWS_OK));
  assert.ok(fetchBtns('PROD').every(tat) && /Checking access/.test(doc.querySelector('#pg-aws').textContent), 'đang kiểm: tắt, Checking access');
  await cho(80); await ngat(60);
  assert.ok(S.prodGoi >= 3, 'hỏi lại /sm/prod khi còn dang_kiem');
  assert.ok(fetchBtns('PROD').every((b) => !tat(b)), 'có kết quả san_sang: bật, không cần mở lại màn');
});

test('AC-382: Push PROD — het_phien thì mọi nút Push tắt kèm callout lý do; san_sang thì bật', async (t) => {
  t.after(() => { S.prod = null; S.envs = null; S.ds = null; S.day = null; window.localStorage.m.clear(); });
  const day = (prod) => ({ ma: 'm1', profile: 'aeh-prod', env: 'PROD', muc: [{ key: 'prod/classforme/order', ghi: true, chon: true, them: ['A'], doi: [], bot: [], canh_bao: [] }], prod });
  const pushes = () => doc.querySelectorAll('[data-push]').filter((b) => b.closest('.sm-group').querySelector('[data-fetchall="PROD"]'));
  S.day = (b) => (b.env === 'PROD' ? day(AWS_HET) : { ma: 's', muc: [] });
  await nen382(AWS_HET);
  assert.strictEqual(pushes().length, 2, 'Push selected và nút của hàng');
  assert.ok(pushes().every(tat), 'Push PROD tắt');
  assert.ok(pushes().every((b) => b.getAttribute('aria-describedby') === 'pg-aws') && /expired for aeh-prod/.test(doc.querySelector('#pg-aws').textContent), 'lý do trong DOM');
  S.day = (b) => (b.env === 'PROD' ? day(AWS_OK) : { ma: 's', muc: [] });
  await nen382(AWS_OK);
  assert.ok(pushes().length === 2 && pushes().every((b) => !tat(b) && b.getAttribute('disabled') === null), 'Push PROD bật');
});

// ══ AC-383 (FR-238, C-PROD-2 theo secret): S1 đọc được mà không ghi được, S2 AWS từ chối đọc. Lý do là chữ cạnh hàng (data-qnote) ══
const sec383 = (svc, quyen) => ({ name: `prod/classforme/${svc}`, env: 'PROD', svc, keys: ['HOST'], upd: 5, arn: 'arn:x:' + svc, path: '/thu/PROD.json', fetched: null, quyen });
const Q_S1 = { doc: true, ghi: false, ly_do_doc: '', ly_do_ghi: 'Role ProdOps cannot write this secret (PutSecretValue denied by IAM policy).' };
const Q_S2 = { doc: false, ghi: true, ly_do_doc: 'Your role cannot read this secret (AccessDenied).', ly_do_ghi: '' };
const nen383 = async (ds) => {
  window.localStorage.m.clear();
  Object.assign(S, { mx: null, loi_do: {}, dang_do: false, cmpOff: false, cham: null, tr: null, envs: ['SIT', 'PROD'], prod: AWS_OK, prodGoi: 0, ds, fm: null, fmR: null, dayB: null });
  S.profile = [{ id: 'aeh-prod', role: 'Dev', region: 'ap-southeast-1', envs: ['SIT', 'PROD'], status: 'ok', left: null, shared: false }];
  await dung();
  JIG.secret.go('list'); await ngat(60);
};
const row383 = (svc) => doc.querySelector(`[data-n="prod/classforme/${svc}"]`);
const off383 = (b) => !!b && b.getAttribute('disabled') !== null;

test('AC-383: S2 doc=false → Fetch của hàng tắt, lý do cạnh hàng; S1 vẫn Fetch được; Fetch PROD (cả nhóm) chỉ gửi S1 và nói rõ 1 secret bị bỏ', async (t) => {
  t.after(() => { S.prod = null; S.envs = null; S.ds = null; S.fm = null; window.localStorage.m.clear(); });
  await nen383({ own: [sec383('order', Q_S1), sec383('notification', Q_S2)], hidden: 0, envs: ['PROD'] });
  const f1 = row383('order').querySelector('[data-a="fetch"]'), f2 = row383('notification').querySelector('[data-a="fetch"]');
  assert.ok(off383(f2) && f2.getAttribute('data-q-tat') !== null, 'Fetch S2 tắt');
  assert.match(row383('notification').querySelector('[data-qnote]').textContent, /cannot read this secret/, 'lý do là chữ trong DOM');
  assert.ok(!off383(f1), 'Fetch S1 bật (đọc được)');
  assert.ok(!row383('order').querySelector('[data-qnote]'), 'S1 không có ghi chú quyền đọc');
  bam(doc.querySelector('[data-fetchall="PROD"]')); await ngat();
  const m = hop();
  assert.ok(m, 'hộp Fetch mở');
  assert.match(m.querySelector('[data-qskip]').textContent, /1 secret is skipped/);
  goO(m.querySelector('[data-gate]'), 'PROD'); await ngat();
  bam(nut(m)); await ngat(60);
  assert.deepStrictEqual(S.fm && S.fm.ten, ['prod/classforme/order'], 'Fetch all không gửi S2');
});

test('AC-383: Fetch bị AWS từ chối (tu_choi) → trang đọc lại /sm/ds, hàng đó tắt Fetch', async (t) => {
  t.after(() => { S.prod = null; S.envs = null; S.ds = null; S.fm = null; S.fmR = null; window.localStorage.m.clear(); });
  let lan = 0; // lượt đọc /sm/ds sau khi đã POST /sm/fetch-mot (cầu đã học doc=false)
  await nen383(() => ({ own: [sec383('order', S.fm && ++lan ? { ...Q_S1, doc: false, ly_do_doc: 'Your role cannot read this secret (AccessDenied).' } : Q_S1)], hidden: 0, envs: ['PROD'] }));
  S.fmR = { loi: 'Your role cannot read prod/classforme/order (AccessDenied). The file is unchanged.', tu_choi: ['prod/classforme/order'] };
  bam(row383('order').querySelector('[data-a="fetch"]')); await ngat();
  goO(hop().querySelector('[data-gate]'), 'PROD'); await ngat();
  bam(nut(hop())); await ngat(60);
  assert.ok(lan >= 1, 'đọc lại /sm/ds sau tu_choi');
  assert.ok(off383(row383('order').querySelector('[data-a="fetch"]')), 'lần sau Fetch S1 tắt');
});

// ══ AC-632: Fetch bỏ secret AWS từ chối đọc ở MỌI env (SIT): hàng env thấp có quyen.doc (ghi null) hoặc chỉ doc của list ══
const sit630 = (svc, x) => ({ name: `sit/classforme/${svc}`, env: 'SIT', svc, keys: ['HOST'], upd: 5, arn: 'arn:x:' + svc, path: '/thu/SIT.json', fetched: null, ...x });
const Q_DOC = { doc: true, ghi: null, ly_do_doc: '', ly_do_ghi: '' };
const noRd = (x) => (x.quyen ? x.quyen.doc : x.doc) === false;
const Q_NO = { doc: false, ghi: null, ly_do_doc: 'Your role cannot read this secret (AccessDenied).', ly_do_ghi: '' };
test('AC-632: SIT có secret doc=false → Fetch lẻ tắt, Fetch all SIT chỉ gửi phần đọc được, hộp và toast nói N skipped', async (t) => {
  t.after(() => { S.prod = null; S.envs = null; S.ds = null; S.fm = null; S.fmR = null; window.localStorage.m.clear(); });
  const own = [sit630('order', { quyen: Q_DOC }), sit630('payment', { quyen: Q_NO }), sit630('notification', { doc: false }), sit630('media', { doc: true })];
  // sau POST /sm/fetch-mot: danh sách không còn hàng vừa Fetch (dom giả không có template.content để thay hàng)
  await nen383(() => ({ own: S.fm ? own.filter((x) => noRd(x)) : own, hidden: 0, envs: ['SIT'] }));
  const r = (svc) => doc.querySelector(`[data-n="sit/classforme/${svc}"]`);
  assert.ok(off383(r('payment').querySelector('[data-a="fetch"]')), 'Fetch lẻ của secret bị từ chối (quyen.doc false) tắt');
  assert.ok(off383(r('notification').querySelector('[data-a="fetch"]')), 'chưa có quyen thì đọc doc của list');
  assert.match(r('payment').querySelector('[data-qnote]').textContent, /cannot read this secret/);
  assert.ok(!off383(r('order').querySelector('[data-a="fetch"]')) && !r('order').querySelector('[data-qnote]'), 'secret đọc được: Fetch bật, không ghi chú');
  S.fmR = { ok: true, ket_qua: 'Fetched 2 into aws_secrets_sit.json.', tep: 'aws_secrets_sit.json' };
  bam(doc.querySelector('[data-fetchall="SIT"]')); await ngat();
  const m = hop();
  assert.ok(m, 'hộp Fetch mở');
  assert.match(m.querySelector('[data-qskip]').textContent, /2 secrets are skipped/);
  goO(m.querySelector('[data-gate]'), 'SIT'); await ngat();
  bam(nut(m)); await ngat(60);
  assert.deepStrictEqual(S.fm && S.fm.ten, ['sit/classforme/order', 'sit/classforme/media'], 'Fetch all SIT không gửi tên bị từ chối');
  const ts = doc.querySelectorAll('.toast').map((x) => x.textContent).join(' | ');
  assert.match(ts, /2 skipped/, 'toast nói số bị bỏ');
});

test('AC-383: dang_kiem_quyen → trang hỏi lại /sm/ds tới khi cầu có quyền, rồi thôi hỏi', async (t) => {
  t.after(() => { S.prod = null; S.envs = null; S.ds = null; window.localStorage.m.clear(); });
  let n = 0;
  const cho1 = { doc: null, ghi: null, ly_do_doc: '', ly_do_ghi: 'Checking permission…' };
  await nen383(() => (++n < 3 ? { own: [sec383('notification', cho1)], hidden: 0, envs: ['PROD'], dang_kiem_quyen: true } : { own: [sec383('notification', Q_S2)], hidden: 0, envs: ['PROD'] }));
  assert.ok(!off383(row383('notification').querySelector('[data-a="fetch"]')), 'chưa biết quyền đọc: chưa tắt');
  await cho(100); await ngat(60);
  assert.ok(n >= 3, 'hỏi lại khi còn dang_kiem_quyen');
  assert.ok(off383(row383('notification').querySelector('[data-a="fetch"]')), 'có kết quả: vẽ lại hàng, không cần mở lại màn');
  const da = n; await cho(80); await ngat(30);
  assert.strictEqual(n, da, 'hết dang_kiem_quyen thì thôi hỏi');
});

test('AC-383: Push PROD — S1 ghi=false: ô tắt, không tích, lý do cạnh hàng; Select all không tích S1; ghi null «Permission not checked» vẫn chọn được; POST chỉ gửi ô bật', async (t) => {
  t.after(() => { S.prod = null; S.envs = null; S.ds = null; S.day = null; S.dayB = null; window.localStorage.m.clear(); });
  S.day = { ma: 'm1', profile: 'aeh-prod', env: 'PROD', prod: AWS_OK, muc: [
    { key: 'prod/classforme/order', ghi: true, chon: false, them: [], doi: ['HOST'], bot: [], canh_bao: [], quyen: { ghi: false, ly_do: Q_S1.ly_do_ghi } },
    { key: 'prod/classforme/notification', ghi: true, chon: true, them: [], doi: ['A'], bot: [], canh_bao: [], quyen: { ghi: null, ly_do: 'Permission not checked: Jig could not read the IAM policy of this role.' } }] };
  S.dayR = { ok: ['prod/classforme/notification'], hong: [] };
  await nen383({ own: ['order', 'notification'].map((x) => ({ ...sec383(x, { doc: true, ghi: null, ly_do_doc: '', ly_do_ghi: '' }), fetched: { phut: 3, keys: ['HOST'] } })), hidden: 0, envs: ['PROD'] });
  const r1 = row383('order'), r2 = row383('notification'), ck = (r) => r.querySelector('.check');
  assert.ok(ck(r1).disabled && !ck(r1).checked, 'S1 ô tắt, không tích (falsifier PRD: Push của S1 không bật)');
  assert.match(r1.querySelector('[data-qnote]').textContent, /PutSecretValue denied by IAM policy/, 'lý do cạnh hàng');
  assert.strictEqual(r1.querySelector('[data-push]').getAttribute('disabled'), '', 'nút Push của hàng S1 tắt');
  assert.ok(!ck(r2).disabled && ck(r2).checked, 'ghi null vẫn chọn được');
  assert.match(r2.querySelector('[data-qnote]').textContent, /Permission not checked/);
  tich(doc.querySelector('[data-all]'), false); assert.ok(!ck(r2).checked && !ck(r1).checked);
  tich(doc.querySelector('[data-all]'), true); assert.ok(ck(r2).checked && !ck(r1).checked, 'Select all không tích S1');
  bam(doc.querySelector('[data-gsel] [data-push]')); await ngat(60);
  goO(hop().querySelector('[data-gate]'), 'PROD'); await ngat();
  bam(nut(hop())); await ngat(60);
  assert.deepStrictEqual(S.dayB && S.dayB.chon, ['prod/classforme/notification'], 'POST /sm/day chỉ có ô bật');
});

test('AC-383: Fill «Save and push» PROD — mục ghi=false thì lưu tệp, không gọi /sm/day, nêu lý do', () => {
  const fill = JS383.slice(JS383.indexOf('async function setPush'), JS383.indexOf('// ── Compare with code'));
  assert.ok(/if \(noWrite\(mm\)\) \{ stop\('Saved to the file, not pushed: '/.test(fill) && fill.indexOf('noWrite(mm)') < fill.indexOf("JIG.post('/sm/day',"), 'chặn trước POST /sm/day');
});
const tich = (el, v) => { el.checked = v; el.closest('[data-groups]').onchange({ target: el }); }; // change nổi bọt lên danh sách như DOM thật
const JS383 = fs.readFileSync(path.join(G, 'man/secret/trang/sm.js'), 'utf8');

// ══ AC-416 (FR-244, D-80): PROD hiện nhờ tệp PROD đã lưu, chưa có profile PROD ở Setup (C-PROD-1 aws thieu chua_dat). Ghi AWS PROD tắt kèm lý do
// (callout #pg-aws, nút mở Setup), không còn «Go to Secrets»; Fill PROD «Save to file» vẫn dùng được (sửa tệp trên Mac không cần AWS).
const AWS_THIEU = { nguon: 'aws', trang_thai: 'thieu', ma: 'chua_dat', ly_do: 'No AWS profile is set for PROD. Choose one in Setup › Workspaces.', danh_tinh: null, sua: 'setup:prod:aws', luc: 1 };

test('AC-416: chỉ có tệp PROD, không profile — lý do C-PROD-1 + mở Setup ở nhóm PROD (không «Go to Secrets»); Fetch, Push PROD tắt', async (t) => {
  t.after(() => { S.prod = null; S.envs = null; S.ds = null; S.day = null; window.localStorage.m.clear(); });
  S.day = (b) => (b.env === 'PROD' ? { khoa: { profile: '', env: 'PROD' }, prod: AWS_THIEU } : { ma: 's', muc: [] }); // midnight.push_plan: không profile nào mang PROD
  await nen382(AWS_THIEU);
  assert.ok(fetchBtns('PROD').every(tat), 'Fetch PROD tắt');
  const g = doc.querySelectorAll('.sm-group').find((x) => x.querySelector('[data-fetchall="PROD"]')), note = g.querySelector('#pg-aws');
  assert.ok(note && /No AWS profile is set for PROD/.test(note.textContent), 'lý do C-PROD-1 trong DOM');
  assert.ok(note.querySelector('[data-pg-fix="setup:prod:aws"]'), 'nút mở Setup › AWS PROD');
  assert.ok(!/Go to Secrets|Sign in to/.test(g.textContent), 'không «Go to Secrets», không «Sign in to <profile>»: ' + g.textContent);
  assert.ok(!g.querySelector('[data-gsel] [data-push]') && g.querySelectorAll('[data-push]').every((b) => b.getAttribute('disabled') !== null), 'không nút Push PROD nào bấm được');
});

test('AC-416: chỉ có tệp PROD, không profile — Fill PROD «Save to file» bật, gõ PROD rồi POST /sm/luu env prod', async (t) => {
  t.after(() => { S.prod = null; S.envs = null; S.tr = null; S.luu = null; window.localStorage.m.clear(); });
  await nen392({ envs: ['SIT', 'PT', 'UAT', 'PROD'], prod: AWS_THIEU, tr: (e) => FL(e) });
  await moFill('PROD');
  assert.strictEqual(q('.seg [aria-selected=true]').dataset.env, 'PROD');
  await loc('het');
  goO(fIn('PORT'), '81'); await ngat();
  const sv = q('[data-fsave]');
  assert.ok(sv && !sv.disabled, 'Save to file bật dù AWS PROD chưa cấu hình');
  bam(sv); await ngat(60);
  const m = hop();
  assert.ok(m, 'hộp xác nhận mở');
  const g = m.querySelector('[data-gate]');
  assert.ok(g, 'PROD phải gõ tên env');
  goO(g, 'PROD'); await ngat();
  bam([...m.querySelectorAll('.modal-foot .btn')].pop()); await ngat(60);
  assert.ok(S.luu, 'đã POST /sm/luu: ' + goi.join(' | '));
  assert.strictEqual(S.luu.env, 'prod'); assert.strictEqual(S.luu.xac_nhan, 'PROD');
  assert.deepStrictEqual(S.luu.thay, { 'prod/classforme/order': { PORT: '81' } });
});


// ══ AC-394 (FR-238, D-79, Q2-5 a): Fill secrets ở PROD — cầu trả gt null, an, ngan; Show một field; Paste JSON giữ «skipped: same value already» qua /sm/so-truong.
const FLP = () => { const f = (ten, x) => ({ ten, gt: null, an: true, ngan: 0, co: true, bi_mat: false, can: false, khong_md: false, canh_bao: false, moi: false, the: [], mac_dinh: '', goi: '', min_byte: 0, ...x });
  return { tep: 'aws_secrets_prod.json', sua_luc: 7, co_doi_chieu: true, bo_qua: [], ghi_chu: [], service: [{ key: 'prod/classforme/billing', ten: 'billing', co_doi_chieu: true, nhan: '', truong: [
    f('HOST', { can: true }), f('PORT', { can: true }), f('TOKEN', { can: true, bi_mat: true, min_byte: 32, ngan: 11 }), f('EMPTY', { co: false, can: true }),
  ] }] }; };

test('AC-394: Fill PROD — ô rỗng, không value trong DOM, không gọi /sm/gia-tri trước Show; ngan của cầu ra «too short»; Show HOST chỉ hiện HOST', async () => {
  S.gt = { ...PV }; S.tuChoi = null; S.soT = null;
  await nen392({ tr: (e) => (e === 'prod' ? FLP() : FL(e)), envs: ['SIT', 'PT', 'UAT', 'PROD'] });
  goi.length = 0;
  await moFill('PROD');
  if (q('[data-freload]')) { bam(q('[data-freload]')); await ngat(60); } // bản nháp PROD test AC-392 trước để lại (DRAFT sống suốt trang): bỏ
  assert.ok(goi.includes('GET /sm/truong?env=prod'), goi.join(' | '));
  assert.deepStrictEqual(coPV(nk()), [], 'value PROD không vào DOM trước Show');
  assert.strictEqual(giaTri().length, 0, 'mở Fill không đọc value PROD');
  assert.deepStrictEqual(['HOST', 'PORT', 'TOKEN'].map((t) => [fIn(t).value, fIn(t).getAttribute('placeholder')]), [['', 'hidden · Show'], ['', 'hidden · Show'], ['', 'hidden · Show']]);
  assert.ok(!q('[data-f="EMPTY"] [data-fshow]') && ['HOST', 'PORT', 'TOKEN'].every((t) => q(`[data-f="${t}"] [data-fshow]`)), 'Show chỉ ở field có value');
  assert.match(q('[data-f="TOKEN"] [data-ftags]').textContent, /too short: 11 of 32 bytes/, 'ngan do cầu tính');
  assert.strictEqual(q('[data-fcount]').textContent, 'No fields edited', 'ô rỗng ở PROD = không đổi, không phải xoá value');
  bam(q('[data-f="HOST"] [data-fshow]')); await ngat(60);
  assert.deepStrictEqual(giaTri(), ['GET /sm/gia-tri?env=prod&secret=prod%2Fclassforme%2Fbilling&field=HOST'], 'Show gọi đúng một field');
  assert.strictEqual(fIn('HOST').value, PV.HOST);
  assert.ok(!q('[data-f="HOST"] [data-fshow]') && q('[data-f="PORT"] [data-fshow]'), 'HOST hết nút Show, PORT còn');
  assert.deepStrictEqual([fIn('PORT').value, fIn('TOKEN').value], ['', ''], 'PORT, TOKEN vẫn che');
  assert.deepStrictEqual(coPV(nk()), [PV.HOST], 'chỉ value HOST vào DOM');
  assert.strictEqual(q('[data-fcount]').textContent, 'No fields edited', 'Show không thành bản nháp');
  S.tuChoi = 'PROD refused'; bam(q('[data-f="PORT"] [data-fshow]')); await ngat(60);
  assert.match(q('[data-fmsg]').textContent, /PROD refused/); assert.deepStrictEqual(coPV(nk()), [PV.HOST], 'cầu từ chối: PORT không hiện');
  S.tuChoi = null;
});

test('AC-394 (Q2-5 a): Paste JSON ở PROD — cầu so field còn che, chỉ trả tên trùng: PORT «skipped: same value already», TOKEN khác thì theo Overwrite; field đã Show so ở trang', async () => {
  goi.length = 0;
  bam(q('[data-fpaste]')); await ngat(30);
  const m = hop(), tx = m.querySelector('[data-ptxt]');
  doi(tx, 'input', JSON.stringify({ HOST: PV.HOST, PORT: PV.PORT, TOKEN: 'PROD-NEW-0123456789abcdef0123456789abcdef', EMPTY: 'e1' }));
  bam(m.querySelector('[data-pprev]')); await ngat(60);
  assert.deepStrictEqual(S.soT, { env: 'prod', secret: 'prod/classforme/billing', gt: { PORT: PV.PORT, TOKEN: 'PROD-NEW-0123456789abcdef0123456789abcdef' } }, 'chỉ hỏi cầu field còn che và có value');
  const why = () => Object.fromEntries(m.querySelectorAll('.sm-pj-row').slice(1).map((r) => [r.querySelector('code').textContent, r.querySelectorAll('.badge')[0].textContent]));
  assert.deepStrictEqual(why(), { HOST: 'skipped: same value already', PORT: 'skipped: same value already', TOKEN: 'skipped: already has a value', EMPTY: 'fill an empty field' });
  doi(m.querySelector('[data-pover]'), 'change', true); bam(m.querySelector('[data-pprev]')); await ngat(60);
  assert.strictEqual(why().TOKEN, 'replace the current value'); assert.strictEqual(why().PORT, 'skipped: same value already');
  assert.strictEqual(nut(m).textContent, 'Fill 2 fields');
  bam(nut(m)); await ngat(60);
  assert.deepStrictEqual([fIn('TOKEN').value, fIn('PORT').value, fIn('EMPTY').value], ['PROD-NEW-0123456789abcdef0123456789abcdef', '', 'e1']);
  assert.deepStrictEqual(coPV(nk()), [PV.HOST], 'Paste không đưa value PORT, TOKEN của tệp vào DOM');
  Object.assign(S, { envs: null, tr: null, soT: null });
});


// ══ Tab Secrets gộp Fetch, sửa value, Push: cột Changes, ô tích, kế hoạch dry-run của từng env (cầu giả /sm/day-thu, /sm/day, /sm/luu) ══
const gop = (env, svc, x) => ({ name: `${env.toLowerCase()}/classforme/${svc}`, env, svc, keys: ['HOST', 'PORT', 'CERT'], upd: 5, arn: 'arn:x', path: `/thu/${env.toLowerCase()}/aws_secrets_${env.toLowerCase()}.json`, fetched: { phut: 3, keys: ['HOST', 'PORT', 'CERT'] }, ...x });
const muc = (key, x) => ({ key, ghi: true, chon: true, them: [], doi: ['HOST'], bot: [], canh_bao: [], ...x });
const nenGop = async (own, day, envs = ['SIT', 'PT']) => {
  doc.querySelectorAll('.drawer-wrap').forEach((x) => x.remove()); JIG.secret.go('list'); await ngat(60); // ngăn kéo của test trước
  window.localStorage.m.clear();
  Object.assign(S, { mx: null, loi_do: {}, dang_do: false, cmpOff: false, cham: null, tr: () => ({ service: [] }), envs, prod: AWS_OK, prodGoi: 0, ds: () => ({ own: own(), hidden: 0, envs }), day, dayT: [], dayR: null, dayB: null, fm: null, fmR: null, luu: null, luuR: { ket_qua: 'ok' }, finder: null, gt: { HOST: 'db.sit', PORT: '5', CERT: 'a\r\nb' } });
  S.profile = [{ id: 'p1', role: 'Dev', region: 'ap-southeast-1', envs, status: 'ok', left: null, shared: false }];
  await dung(); await ngat(80);
};
const nhap = () => parseInt(JIG.screens.secret.busy(), 10) || 0; // số field chưa lưu (test trước có thể để lại)
const hang = (n) => doc.querySelector(`[data-n="${n}"]`), oTich = (n) => hang(n).querySelector('.check'), chg = (n) => hang(n).querySelector('[data-chg]').textContent;
const timO = async (v) => { const i = doc.querySelector('[data-q]'); i.value = v; i.oninput({ target: i }); await ngat(); };
const gsel = (E) => doc.querySelector(`[data-gsel="${E}"]`), toasts = () => doc.querySelectorAll('.toast').map((x) => x.textContent).join(' | ');
const BA = () => [gop('SIT', 'order'), gop('SIT', 'media'), gop('SIT', 'chat'), gop('PT', 'order')];
const DAY = (b) => ({ ma: 'm-' + b.env, profile: b.profile, env: b.env, muc: b.env === 'SIT' ? [muc('sit/classforme/order', { them: ['A'], doi: ['HOST', 'PORT'] }), muc('sit/classforme/media', { chon: false, doi: [], bot: ['X'], canh_bao: ['Will delete on AWS: X'] }), { ...muc('sit/classforme/chat'), ghi: false, doi: [] }] : [] });

test('Changes: so mọi env đang hiện theo profile đang chọn, tích sẵn theo chon của cầu; search không so lại; đổi env chỉ so env chưa có kết quả', async () => {
  await nenGop(BA, DAY);
  assert.deepStrictEqual(S.dayT, [{ env: 'SIT', profile: 'p1' }, { env: 'PT', profile: 'p1' }]);
  assert.strictEqual(chg('sit/classforme/order'), '+1 added~2 changed');
  assert.strictEqual(chg('sit/classforme/media'), '−1 removed');
  assert.strictEqual(chg('sit/classforme/chat'), 'No changes');
  assert.deepStrictEqual(['order', 'media', 'chat'].map((x) => oTich('sit/classforme/' + x).checked), [true, false, false], 'hàng có cảnh báo không tích sẵn');
  assert.match(gsel('SIT').textContent, /Fetch selected \(1\).*Push selected \(1\)/);
  assert.strictEqual(gsel('PT').textContent, '');
  await timO('media'); await timO('');
  bam(doc.querySelector('[data-envf] [data-fenv="PT"]')); await ngat(60);
  bam(doc.querySelector('[data-envf] [data-fenv=""]')); await ngat(60);
  assert.strictEqual(S.dayT.length, 2, 'search, đổi env không gọi lại dry-run');
  window.localStorage.setItem('jig-m-sm-env-classforme', '"PT"'); S.dayT = []; await dung(); await ngat(60);
  assert.deepStrictEqual(S.dayT.map((x) => x.env), ['PT'], 'đang lọc PT: chỉ so PT');
  bam(doc.querySelector('[data-envf] [data-fenv=""]')); await ngat(60);
  assert.deepStrictEqual(S.dayT.map((x) => x.env), ['PT', 'SIT'], 'SIT vừa hiện: so thêm SIT');
});

test('Ô tích: giữ qua search và đọc lại danh sách; hàng bị ẩn không đi theo Fetch, Push selected; hàng không đổi chỉ để Fetch', async () => {
  await nenGop(BA, DAY);
  tich(oTich('sit/classforme/chat'), true); tich(oTich('sit/classforme/order'), false); tich(oTich('sit/classforme/media'), true);
  assert.match(gsel('SIT').textContent, /Fetch selected \(2\).*Push selected \(1\)/, 'chat không đổi: không tính vào Push');
  await timO('chat');
  assert.match(gsel('SIT').textContent, /Fetch selected \(1\)/); assert.doesNotMatch(gsel('SIT').textContent, /Push selected/);
  bam(gsel('SIT').querySelector('[data-fetchsel]')); await ngat();
  assert.ok(!hop().querySelector('[data-qlose]'), 'chat không có thay đổi: không cảnh báo');
  S.fmR = { ok: true }; goO(hop().querySelector('[data-gate]'), 'SIT'); bam(nut(hop())); await ngat(80);
  assert.deepStrictEqual(S.fm.ten, ['sit/classforme/chat'], 'chỉ hàng đang hiện');
  await timO('');
  assert.deepStrictEqual(['order', 'media', 'chat'].map((x) => oTich('sit/classforme/' + x).checked), [false, true, false], 'lựa chọn còn nguyên, hàng vừa Fetch bỏ tích');
});

test('Fetch lên secret có thay đổi: hộp nêu tên; đang so hay so hỏng thì nói chưa biết, không chặn Fetch; so hỏng có Retry', async () => {
  await nenGop(BA, DAY);
  bam(doc.querySelector('[data-fetchall="SIT"]')); await ngat();
  assert.match(hop().querySelector('[data-qlose]').textContent, /differs from AWS in order, media\./);
  bam(hop().querySelectorAll('.modal-foot .btn')[0]); await ngat();
  await nenGop(BA, (b) => (b.env === 'SIT' ? { loi: 'Could not compare with AWS.' } : { ma: 'x', muc: [] }));
  assert.match(doc.querySelector('[data-pst="SIT"]').textContent, /Could not compare with AWS\./);
  assert.strictEqual(chg('sit/classforme/order'), '—');
  assert.strictEqual(hang('sit/classforme/order').querySelector('[data-a="fetch"]').getAttribute('disabled'), null);
  bam(doc.querySelector('[data-fetchall="SIT"]')); await ngat();
  assert.ok(hop().querySelector('[data-qunsure]')); bam(hop().querySelectorAll('.modal-foot .btn')[0]); await ngat();
  S.day = DAY; bam(doc.querySelector('[data-recmp="SIT"]')); await ngat(60);
  assert.strictEqual(chg('sit/classforme/order'), '+1 added~2 changed');
});

test('Push selected: so lại trước hộp, hộp theo kết quả mới, gửi mã kế hoạch mới; đẩy một phần thì nêu tên hỏng và so lại', async () => {
  let lan = 0;
  await nenGop(BA, (b) => (b.env === 'SIT' ? { ...DAY(b), ma: 'k' + ++lan, muc: lan === 1 ? DAY(b).muc : lan === 2 ? [muc('sit/classforme/order', { doi: ['HOST'] }), muc('sit/classforme/media', { chon: false, doi: ['PORT'] })] : [muc('sit/classforme/media', { doi: ['PORT'] })] } : { ma: 'p', muc: [] }));
  tich(oTich('sit/classforme/media'), true);
  S.dayR = { ok: ['sit/classforme/order'], hong: ['sit/classforme/media'] };
  bam(doc.querySelector('[data-gsel="SIT"] [data-push]')); await ngat(60);
  assert.strictEqual(lan, 2, 'dry-run lại trước hộp');
  assert.match(hop().textContent, /Push 2 secrets to SIT/);
  assert.deepStrictEqual(hop().querySelectorAll('.sm-prow').map((x) => x.textContent), ['sit/classforme/order~1 changed', 'sit/classforme/media~1 changed']);
  assert.ok(nut(hop()).disabled, 'phải gõ SIT');
  goO(hop().querySelector('[data-gate]'), 'SIT'); bam(nut(hop())); await ngat(80);
  assert.deepStrictEqual(S.dayB, { ma: 'k2', xac_nhan: 'SIT', chon: ['sit/classforme/order', 'sit/classforme/media'] });
  assert.match(toasts(), /Pushed 1 of 2 secrets to SIT\. Failed: media\./);
  assert.strictEqual(lan, 3, 'so lại sau khi đẩy');
  assert.strictEqual(chg('sit/classforme/order'), 'pushed'); assert.match(chg('sit/classforme/media'), /failed~1 changed/);
  assert.ok(!hang('sit/classforme/media').querySelector('[data-push]').disabled, 'đẩy lại được');
});

test('Push của một hàng chỉ gửi hàng đó; AWS đã giống tệp thì không mở hộp; Cancel không gửi', async () => {
  await nenGop(BA, DAY);
  bam(hang('sit/classforme/media').querySelector('[data-push]')); await ngat(60);
  assert.match(hop().textContent, /Push 1 secret to SIT/); assert.match(hop().textContent, /Will delete on AWS: X/, 'cảnh báo là chữ trong hộp');
  bam(hop().querySelectorAll('.modal-foot .btn')[0]); await ngat(60);
  assert.strictEqual(S.dayB, null);
  S.day = () => ({ ma: 'z', muc: [] });
  bam(hang('sit/classforme/media').querySelector('[data-push]')); await ngat(60);
  assert.ok(!hop() && S.dayB === null); assert.match(toasts(), /Nothing to push/);
});

test('Env khác so xong trong lúc đang push: đóng hộp rồi thì nút Push của env đó bật lại', async () => {
  let tha; const giu = new Promise((r) => { tha = r; });
  await nenGop(BA, (b) => (b.env === 'PT' ? { ma: 'pt', muc: [muc('pt/classforme/order')] } : DAY(b)));
  let n = 0; S.cham = (u) => (u === '/sm/day-thu' && ++n === 2 ? giu : null); // lượt so PT đang bay khi bấm Push SIT
  await dung();
  bam(hang('sit/classforme/order').querySelector('[data-push]')); await ngat(30);
  tha(); await ngat(80);
  bam(hop().querySelectorAll('.modal-foot .btn')[0]); await ngat(60);
  assert.strictEqual(gsel('PT').querySelector('[data-push]').getAttribute('disabled'), null);
  assert.strictEqual(hang('pt/classforme/order').querySelector('[data-push]').getAttribute('disabled'), null);
  S.cham = null;
});

test('Kết quả dry-run về muộn sau khi đổi profile thì bỏ', async () => {
  let tha; const giu = new Promise((r) => { tha = r; });
  await nenGop(BA, DAY);
  S.profile = [{ ...S.profile[0] }, { ...S.profile[0], id: 'p2' }];
  S.day = (b) => (b.profile === 'p1' ? DAY(b) : { ma: 'p2', muc: [] });
  let dau = true; S.cham = (u) => (u === '/sm/day-thu' && dau ? (dau = false, giu) : null);
  await dung();
  assert.ok(hang('sit/classforme/order').querySelector('.spin'), 'đang so: danh sách đã hiện, Changes quay');
  bam($('[data-pick]')); await ngat(); bam($('.sm-opt[data-id="p2"]')); await ngat(80);
  tha(); await ngat(80);
  assert.strictEqual(chg('sit/classforme/order'), 'No changes', 'kết quả của p1 không vẽ lên danh sách của p2');
  S.cham = null;
});

const KH = { HOST: { ten: 'HOST', loai: 'doi', cu: 'PROD-cu<b>', moi: 'PROD-moi' }, NEW: { ten: 'NEW', loai: 'them', moi: '' }, OLD: { ten: 'OLD', loai: 'bot', cu: 'x' } };
test('Changes: bấm nhãn mở hộp chỉ gồm key thay đổi, value cũ và mới; lỗi thì báo trong hộp; nhãn trong hộp Push không bấm được', async () => {
  await nenGop(BA, DAY); const hoi = [];
  S.khac = (q) => { hoi.push([q.get('env'), q.get('profile'), q.get('secret'), q.get('field')]); return { hang: Object.values(KH) }; };
  bam(hang('sit/classforme/order').querySelector('[data-chg] .badge.warn')); await ngat(60);
  assert.deepStrictEqual(hoi, [['SIT', 'p1', 'sit/classforme/order', null]]);
  assert.deepStrictEqual(hop().querySelectorAll('[data-f]').map((r) => r.textContent.trim()), ['HOSTchangedPROD-cu<b>PROD-moi', 'NEWaddednot on AWS(empty)', 'OLDremovedxnot in the file, push deletes it']);
  bam(nut(hop())); await ngat(60);
  S.khac = () => ({ loi: 'Sign in <first>' });
  bam(hang('sit/classforme/media').querySelector('[data-chg] .badge.err')); await ngat(60);
  assert.match(hop().textContent, /Sign in <first>/); bam(nut(hop())); await ngat(60);
  bam(hang('sit/classforme/order').querySelector('[data-push]')); await ngat(60);
  assert.ok(hop().querySelector('.sm-chg .badge') && !hop().querySelector('.sm-chg button'), 'hộp Push: nhãn là chữ'); bam(hop().querySelectorAll('.modal-foot .btn')[0]); await ngat(60);
});

test('Changes PROD: hộp che value, Show chỉ hiện đúng một key', async () => {
  await nenGop(() => [gop('PROD', 'order')], () => ({ ma: 'c', profile: 'p1', muc: [muc('prod/classforme/order', { quyen: { ghi: true } })] }), ['PROD']);
  S.khac = (q) => (q.get('field') ? { hang: [KH[q.get('field')]] } : { hang: ['HOST', 'OLD'].map((k) => ({ ten: k, loai: KH[k].loai, an: true })) });
  bam(hang('prod/classforme/order').querySelector('[data-chg] .badge')); await ngat(60);
  assert.doesNotMatch(hop().textContent, /PROD-/); assert.strictEqual(hop().querySelectorAll('[data-show]').length, 2);
  bam(hop().querySelector('[data-show]')); await ngat(60);
  assert.match(hop().textContent, /PROD-cu.*PROD-moi/); assert.strictEqual(hop().querySelectorAll('[data-show]').length, 1);
  bam(nut(hop())); await ngat(60);
});

const khoaK = (k) => $(`.drawer [data-k="${k}"]`);
const dong = async () => { bam($('.drawer [data-close]')); await ngat(); doc.querySelectorAll('.drawer-wrap').forEach((x) => x.remove()); };
test('Keys: chữ search khớp key thì điền sẵn Filter keys và lọc; chỉ khớp tên secret thì để trống', async () => {
  await nenGop(BA, DAY);
  await timO('port'); bam(hang('sit/classforme/order').querySelector('.sm-keys')); await ngat(60);
  assert.strictEqual($('[data-kq]').value, 'port');
  assert.deepStrictEqual(['HOST', 'PORT', 'CERT'].map((k) => !!khoaK(k).hidden), [true, false, true]);
  await dong();
  await timO('order'); bam(hang('sit/classforme/order').querySelector('.sm-keys')); await ngat(60);
  assert.strictEqual($('[data-kq]').value, ''); assert.ok(!khoaK('HOST').hidden);
  await dong(); await timO('');
});

test('Keys: sửa value, Save chỉ gửi field của secret đó, giữ CRLF, giữ bản nháp khác; xong thì so lại và tích lại theo cầu', async () => {
  let xong = false; const n0 = nhap();
  await nenGop(BA, (b) => (b.env === 'SIT' && xong ? { ma: 'n', muc: [muc('sit/classforme/chat', { doi: ['CERT'] })] } : { ma: 'c', muc: [] }));
  tich(oTich('sit/classforme/chat'), false);
  bam(hang('sit/classforme/media').querySelector('.sm-keys')); await ngat(60);
  goO(khoaK('HOST').querySelector('[data-in]'), 'nhap'); await dong();
  assert.strictEqual(nhap(), n0 + 1);
  bam(hang('sit/classforme/chat').querySelector('.sm-keys')); await ngat(60);
  assert.ok($('[data-kfoot]').hidden, 'bản nháp của secret khác không tính vào ngăn này');
  const i = khoaK('CERT').querySelector('[data-in]');
  const enter = (o, x = {}) => { let chan = false; o.onkeydown({ key: 'Enter', preventDefault() { chan = true; }, ...x }); return chan; };
  assert.deepStrictEqual([enter(khoaK('HOST').querySelector('[data-in]')), enter(khoaK('HOST').querySelector('[data-in]'), { shiftKey: true }), enter(i)], [true, false, false], 'Enter không chèn xuống dòng vào value một dòng');
  goO(i, 'a\nb'); assert.ok($('[data-kfoot]').hidden, 'như tệp (chỉ khác CRLF): không phải thay đổi');
  goO(i, 'a\nc'); assert.match($('[data-kcount]').textContent, /: 1$/);
  S.tr = () => ({ service: [{ key: 'sit/classforme/chat', truong: [{ ten: 'CERT', min_byte: 8 }] }] });
  bam($('[data-ksave]')); await ngat(60);
  assert.ok(!hop() && !S.luu, 'quá ngắn theo luật của mã: không lưu'); assert.match($('[data-verr]').textContent, /CERT is 4 bytes\. The code requires at least 8/);
  S.tr = () => ({ service: [] }); xong = true;
  bam($('[data-ksave]')); await ngat(60);
  assert.ok(!hop().querySelector('[data-gate]'), 'SIT không gõ env như Fill'); bam(nut(hop())); await ngat(80);
  assert.deepStrictEqual(S.luu, { env: 'sit', thay: { 'sit/classforme/chat': { CERT: 'a\r\nc' } }, xac_nhan: 'SIT' });
  assert.strictEqual(nhap(), n0 + 1, 'bản nháp của media còn');
  assert.strictEqual(khoaK('CERT').querySelector('[data-in]').value, 'a\r\nc'); assert.ok($('[data-kfoot]').hidden);
  await dong();
  assert.strictEqual(chg('sit/classforme/chat'), '~1 changed'); assert.ok(oTich('sit/classforme/chat').checked, 'tích lại theo cầu');
  bam(hang('sit/classforme/media').querySelector('.sm-keys')); await ngat(60);
  assert.strictEqual(khoaK('HOST').querySelector('[data-in]').value, 'nhap', 'mở lại: ô sửa mang bản nháp');
  const cp = [], c0 = JIG.copy; JIG.copy = (v) => { cp.push(v); }; bam(khoaK('HOST').querySelector('[data-cv]')); bam(khoaK('HOST').querySelector('[data-ck]')); JIG.copy = c0; assert.deepStrictEqual(cp, ['nhap', 'HOST'], 'chép đúng chữ đang thấy trong ô');
  bam($('[data-kundo]')); assert.strictEqual(khoaK('HOST').querySelector('[data-in]').value, 'db.sit', 'Discard: về value của tệp'); assert.strictEqual(nhap(), n0);
  await dong();
});

test('Keys: bản nháp gõ ở Keys còn nguyên khi mở Fill secrets lần đầu', async () => {
  const n0 = nhap();
  await nenGop(BA, () => ({ ma: 'c', muc: [] }));
  bam(hang('sit/classforme/chat').querySelector('.sm-keys')); await ngat(60);
  goO(khoaK('HOST').querySelector('[data-in]'), 'moi'); await dong();
  S.tr = () => ({ tep: 'aws_secrets_sit.json', sua_luc: 9, co_doi_chieu: false, bo_qua: [], ghi_chu: [], service: [{ key: 'sit/classforme/chat', ten: 'chat', co_doi_chieu: false, nhan: '', truong: [{ ten: 'HOST', gt: 'db.sit', co: true, the: [], min_byte: 0 }] }] });
  JIG.secret.fillDrawer({ env: 'SIT' }); await ngat(60);
  assert.strictEqual($('.drawer [data-f="HOST"] [data-fin]').value, 'moi');
  assert.match($('[data-fcount]').textContent, /: 1$/);
  goO($('.drawer [data-f="HOST"] [data-fin]'), 'db.sit'); assert.strictEqual(nhap(), n0); await dong();
});

test('Keys PROD: ô sửa chỉ có sau Show, Save phải gõ PROD; viền PROD theo ngăn kéo; key chữ thường và key ngoài tệp không sửa được', async () => {
  await nenGop(() => [gop('SIT', 'order'), gop('PROD', 'order', { keys: ['HOST', 'PORT', 'lower', 'NEW'], fetched: { phut: 3, keys: ['HOST', 'PORT', 'lower'] } })], () => ({ ma: 'c', muc: [] }), ['SIT', 'PROD']);
  S.gt = { HOST: 'PROD-h', PORT: 'PROD-p', lower: 'x' };
  const vien = window.envDang; assert.strictEqual(vien(), '');
  bam(hang('prod/classforme/order').querySelector('.sm-keys')); await ngat(60);
  assert.strictEqual(vien(), 'PROD');
  assert.ok(['HOST', 'PORT', 'lower'].every((k) => !khoaK(k).querySelector('[data-in]')), 'chưa Show: không có ô sửa'); assert.doesNotMatch($('.drawer').textContent, /PROD-h/);
  for (const k of ['HOST', 'lower']) { bam(khoaK(k).querySelector('[data-show]')); await ngat(60); }
  assert.deepStrictEqual(['HOST', 'PORT', 'lower', 'NEW'].map((k) => { const i = khoaK(k).querySelector('[data-in]'); return i ? i.getAttribute('readonly') === null : null; }), [true, null, false, null]);
  goO(khoaK('HOST').querySelector('[data-in]'), 'moi');
  bam($('[data-ksave]')); await ngat(60);
  assert.ok(nut(hop()).disabled, 'chưa gõ PROD'); goO(hop().querySelector('[data-gate]'), 'PROD'); bam(nut(hop())); await ngat(80);
  assert.deepStrictEqual(S.luu, { env: 'prod', thay: { 'prod/classforme/order': { HOST: 'moi' } }, xac_nhan: 'PROD' });
  await dong(); assert.strictEqual(vien(), '');
  bam(doc.querySelector('[data-envf] [data-fenv="PROD"]')); await ngat(60); assert.strictEqual(vien(), 'PROD', 'đang lọc PROD: viền PROD');
});

test('Đầu nhóm env: nút Finder mở đúng tệp của env; env chưa có tệp thì không có nút, không so với AWS', async () => {
  await nenGop(() => [gop('SIT', 'order'), gop('PT', 'order', { fetched: null })], DAY);
  assert.deepStrictEqual(S.dayT.map((x) => x.env), ['SIT']);
  assert.ok(!doc.querySelector('[data-finder="PT"]'));
  bam(doc.querySelector('[data-finder="SIT"]')); await ngat();
  assert.deepStrictEqual(S.finder, { env: 'sit', ten: 'aws_secrets_sit.json' });
  Object.assign(S, { envs: null, ds: null, day: null, prod: null, tr: null }); window.localStorage.m.clear();
});

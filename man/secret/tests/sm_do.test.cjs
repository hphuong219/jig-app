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
  dang_do: false, loi_do: {}, pha: 'wait',
};
function reply(u, method) {
  const p = u.split('?')[0];
  if (p === '/sm/profile') return { profile: S.profile, ws: { ten: 'CFM', tag: 'classforme', du_an: 'classforme' }, envs: ['SIT', 'PT', 'UAT', 'PREPROD'], dang_do: S.dang_do, loi_do: S.loi_do };
  if (p === '/sm/ds') return { own: [], hidden: 0, envs: ['PREPROD'] };
  if (p === '/sm/dang-nhap' && method === 'POST') return { ok: true, lenh: 'aws sso login --use-device-code' };
  if (p === '/sm/dang-nhap') return { pha: S.pha, ma: 'WXKD-PLQM' };
  return { loi: 'not mocked ' + u };
}
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: () => true, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: () => null, setItem() {} }, innerWidth: 1180, innerHeight: 760, location: { hash: '#secret', reload() {} }, history: { replaceState() {} },
  navigator: {}, console: { error: (e) => goi.push('LOI ' + (e && e.message)) }, JIG_ENVS: ['SIT', 'PT', 'UAT', 'PREPROD'],
  async fetch(u, o = {}) {
    goi.push((o.method || 'GET') + ' ' + u);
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

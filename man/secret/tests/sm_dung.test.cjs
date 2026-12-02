// PRD Jig Midnight §4.6: dựng màn Secrets thật (man/secret/trang/sm.js + ui/jig.js, ES module) trên DOM giả (tests/dom_gia.cjs), cầu giả trả dữ liệu
// SAO dữ liệu giả của prototype (man/secret/tests/trang_thai.cjs). Bắt lỗi chạy: thẻ lỗi «Secrets could not open», tab hỏng; đi các luồng chính.
// Không trình duyệt, không cầu thật. Không đo bố cục (DOM giả không có layout): phần đó là make do-1-1 MAN=secret.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { taoDom, suKien, Phan } = require('../../../tests/dom_gia.cjs');

const G = path.resolve(__dirname, '..', '..', '..');
const HOOK = require('./trang_thai.cjs');

// Bù phần DOM giả chưa có mà trang dùng: dataset, hidden, disabled, checked theo thuộc tính (DOM giả giữ chúng là trường riêng), insertAdjacentHTML, kích thước 0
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

const si = setInterval; // đồng hồ đếm lùi phiên (60 giây) không giữ tiến trình test
globalThis.setInterval = (f, ms) => { const t = si(f, ms); t.unref(); return t; };
const nghe = {};
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete';
doc.hidden = false;
const goi = [];
const ses = {};
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: () => true, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: () => null, setItem() {} }, innerWidth: 1180, innerHeight: 760, location: { hash: '#secret', reload() {} }, history: { replaceState() {} },
  navigator: {}, console: { error: (e) => goi.push('LOI ' + (e && e.message)) }, JIG_ENVS: ['SIT', 'PT', 'UAT', 'PREPROD'],
  async fetch(u, o = {}) {
    const body = o.body ? JSON.parse(o.body) : {};
    goi.push((o.method || 'GET') + ' ' + u);
    const d = HOOK._reply('http://x' + u, o.method || 'GET', body) ?? (u.startsWith('/sm/fetch-mot') ? { ok: true } : u === '/sm/day' ? { ok: body.chon } : { loi: 'not mocked ' + u });
    return { json: async () => JSON.parse(JSON.stringify(d)) };
  },
};
window.top = window;
Object.assign(globalThis, { document: doc, sessionStorage: { getItem: (k) => ses[k] ?? null, setItem: (k, v) => { ses[k] = v; }, removeItem: (k) => { delete ses[k]; } },
  requestAnimationFrame: (f) => f(), CSS: { escape: (s) => String(s).replace(/["\\]/g, '\\$&') }, addEventListener: window.addEventListener, removeEventListener: window.removeEventListener });
const ngat = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const $ = (s) => doc.querySelector(s);
const $$ = (s) => doc.querySelectorAll(s);
const bam = (el) => { const e = suKien('click', { target: el }); for (let n = el; n && !e.dung; n = n.parentNode) { e.currentTarget = n; if (n.dispatchEvent) n.dispatchEvent(e); } }; // DOM giả không nổi bọt: tự đi lên cha

test.before(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-sm-dung-'));
  const f = path.join(tmp, 'sm.mjs');
  fs.writeFileSync(f, fs.readFileSync(path.join(G, 'man/secret/trang/sm.js'), 'utf8').replace("from '/ui/jig.js'", `from ${JSON.stringify('file://' + path.join(G, 'ui/jig.js'))}`));
  try { await import('file://' + f); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  await ngat(60);
});

test('dựng tab Secrets: đầu trang, năm tab, thẻ profile, danh sách nhóm theo env, không thẻ lỗi', () => {
  assert.ok(!$('[data-loi-man]'), goi.join('\n'));
  assert.strictEqual($('.page-head h1').textContent, 'Secrets');
  assert.deepStrictEqual($$('.tabs button').map((b) => b.getAttribute('data-id')), ['list', 'env', 'matrix', 'push', 'files']);
  assert.strictEqual($('.sm-pick-acct').textContent, 'eduai-nonprod');
  assert.ok($('.sm-sess-ok') && $('.sm-sess-txt span').textContent === '5h 40m left');
  assert.deepStrictEqual($$('.sm-ghead b').map((b) => b.textContent), ['SIT', 'PT']);
  assert.strictEqual($$('.sm-group')[0].querySelectorAll('.sm-row[data-n]').length, 15);
  assert.ok($('.sm-scope').getAttribute('data-tip') === 'Every secret in this account belongs to this workspace');
});

test('drawer Keys của secret đã fetch: giữ là gọi cầu một field, thả là trả mặt nạ', async () => {
  const row = $$('.sm-row[data-n]').find((r) => r.querySelector('.sm-fetched.ok'));
  bam(row.querySelector('.btn[data-a=keys]'));
  await ngat();
  assert.ok($('.drawer'), 'drawer mở');
  const b = $$('.drawer [data-hold]').find((x) => !x.hasAttribute('disabled')), v = b.closest('[data-k]').querySelector('[data-v]');
  b.dispatchEvent(suKien('pointerdown', { target: b, preventDefault() {} }));
  await ngat();
  assert.strictEqual(v.textContent, 'probe-value');
  assert.ok(goi.some((x) => x.startsWith('GET /sm/gia-tri?env=SIT&secret=')));
  b.dispatchEvent(suKien('pointerup', { target: b }));
  assert.strictEqual(v.textContent, '••••••••••••');
  bam($('.drawer [data-close]'));
  await ngat();
});

test('bốn tab còn lại dựng được với dữ liệu của cầu (Compare envs, Config matrix, Push, Files)', async () => {
  bam($('.tabs [data-id=env]')); await ngat();
  bam($('[data-go]')); await ngat(60);
  assert.ok($('.sm-sum .sm-stat.err') && $$('.sm-crow').length > 1, 'kết quả Compare');
  bam($('.tabs [data-id=matrix]')); await ngat(60);
  assert.strictEqual($$('.sm-mx-row').length, 16, 'đầu + 15 service');
  bam($('.sm-mx-c.err')); await ngat(60);
  assert.ok($('[data-det] .sm-det-i') && /read by code at/.test($('[data-det] .sm-det-i .muted').textContent));
  bam($('.tabs [data-id=push]')); await ngat(60);
  assert.ok($('.sm-prow[data-n]') && $('[data-push]'), 'Push có hàng');
  assert.ok(!goi.some((x) => /setEnv/.test(x)));
  bam($('.tabs [data-id=files]')); await ngat(60);
  assert.strictEqual($$('.sm-frow[data-i]').length, 8);
  assert.ok(!$('[data-loi-man]'), goi.filter((x) => x.startsWith('LOI')).join('\n'));
});

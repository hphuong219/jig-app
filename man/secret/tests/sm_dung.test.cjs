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
globalThis.window = { // localStorage nhớ thật: bộ chọn env chung (M-SM15) đọc lại JIG.store
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: () => true, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { m: new Map(), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); } }, innerWidth: 1180, innerHeight: 760, location: { hash: '#secret', reload() {} }, history: { replaceState() {} },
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

test('dựng tab Secrets: đầu trang, năm tab, thẻ profile, thanh env của profile, không thẻ lỗi', () => {
  assert.ok(!$('[data-loi-man]'), goi.join('\n'));
  assert.strictEqual($('.page-head h1').textContent, 'Secrets');
  assert.deepStrictEqual($$('.tabs button').map((b) => b.getAttribute('data-id')), ['list', 'env', 'matrix', 'push', 'files']);
  assert.strictEqual($('.sm-pick-acct').textContent, 'eduai-nonprod');
  assert.ok($('.sm-sess-ok') && $('.sm-sess-txt span').textContent === '5h 40m left');
  // M-SM15 (A2, 03/12): bộ chọn env chung có All (mặc định); M-SM14: nhóm chỉ env profile này có secret, luôn nhóm (không Group by env); hàng chỉ ghi tên repo, nút copy chép đường đầy đủ
  const tabs = () => $$('[data-envf] button'), chon = () => tabs().find((b) => b.getAttribute('aria-selected') === 'true').textContent;
  assert.strictEqual(tabs()[0].textContent, 'All', 'có All');
  assert.deepStrictEqual([chon(), $$('.sm-ghead b').map((b) => b.textContent)], ['All', ['SIT', 'PT']], 'mặc định All, chỉ nhóm env có secret');
  const r0 = $$('.sm-row[data-n]')[0]; assert.ok(r0.dataset.n.includes('/')); assert.strictEqual(r0.querySelector('.sm-name code').textContent, r0.dataset.n.split('/').pop()); assert.strictEqual(r0.querySelector('[data-a=path]').getAttribute('data-tip'), 'Copy full path');
  assert.ok(!$('[data-group]') && !$('[data-envs]'), 'không công tắc Group by env, không thanh env riêng');
  bam(tabs().find((b) => b.dataset.fenv === 'PT')); assert.deepStrictEqual($$('.sm-ghead b').map((b) => b.textContent), ['PT']); bam(tabs()[0]);
  assert.deepStrictEqual($$('.sm-ghead b').map((b) => b.textContent), ['SIT', 'PT'], 'All hiện lại đủ');
  assert.strictEqual($$('.sm-group')[0].querySelectorAll('.sm-row[data-n]').length, 15);
  assert.ok($('.sm-scope').getAttribute('data-tip') === 'Every secret in this account belongs to this workspace');
});

test('M-SM12: drawer Keys của secret đã fetch: value hiện ngay, một lần gọi cầu', async () => {
  const row = $$('.sm-row[data-n]').find((r) => r.querySelector('.sm-fetched.ok'));
  bam(row.querySelector('.btn[data-a=keys]'));
  await ngat();
  assert.ok($('.drawer'), 'drawer mở');
  const r = $$('.drawer [data-k]')[0];
  assert.strictEqual(r.querySelector('[data-v]').textContent, 'probe-' + r.dataset.k);
  assert.strictEqual(goi.filter((x) => x.startsWith('GET /sm/gia-tri?env=SIT&secret=')).length, 1);
  bam($('.drawer [data-close]'));
  await ngat();
});

test('M-SM13: Add missing fields mở được: thấy value nguồn, ô đích điền sẵn, chip đổi env; gửi chep khi để nguyên, moi khi value khác', async () => {
  const goc = HOOK._reply, post = [];
  const f0 = window.fetch;
  window.fetch = async (u, o = {}) => {
    const b = o.body ? JSON.parse(o.body) : {};
    if (u === '/sm/them-thieu') { post.push(b); return { json: async () => ({ ket_qua: 'ok' }) }; }
    if (u !== '/sm/so-env') return f0(u, o);
    const h = (field, va, goi_y, bi_mat) => ({ secret: 'x/y/api', field, a: 'text', b: 'missing', ket: ['chi_a'], nhac_chep: [], va, goi_y, bi_mat });
    return { json: async () => ({ ...goc('http://x/sm/so-env', 'POST', b), hang: [h('DB_HOST', b.env_a + '-db', b.env_b + '-db', false), h('DB_PASSWORD', 'pw-1', 'pw-1', true)] }) };
  };
  try {
    bam($('.tabs [data-id=env]')); await ngat(); bam($('[data-go]')); await ngat(60);
    assert.deepStrictEqual($$('.sm-crow .sm-cval').map((x) => x.textContent), ['sit-db', 'pw-1'], 'Compare envs hiện value');
    bam($('[data-add]')); await ngat(60);
    const m = $$('.backdrop .modal').pop(), rows = m.querySelectorAll('.sm-arow[data-r]'), ok = [...m.querySelectorAll('.modal-foot .btn')].pop();
    assert.deepStrictEqual([...rows].map((r) => r.querySelector('.sm-cval').textContent), ['sit-db', 'pw-1']);
    assert.deepStrictEqual([...rows].map((r) => r.querySelector('[data-sw]').hidden), [false, true]);
    assert.ok(!ok.disabled, 'mọi ô đã điền sẵn'); bam(ok); await ngat(60);
    assert.deepStrictEqual(post[0].them, [{ secret: 'x/y/api', field: 'DB_HOST', cach: 'moi', gt: post[0].env_b + '-db' }, { secret: 'x/y/api', field: 'DB_PASSWORD', cach: 'chep', gt: '' }]);
  } finally { window.fetch = f0; }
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

// ── AC-701 (FR-316, E-S9, E-S11, E-0.9): mở màn có profile đã nhớ (sm-prof-<ws>) thì /sm/ds gửi trước khi /sm/profile trả; chỉ vẽ khi profile
// đó vẫn là profile đang chọn, phiên ok, workspace chưa đổi. /sm/profile giả bị giữ tới khi tha(): «truoc» là các request gửi lúc nó còn chờ.
async function moMan({ ws, nho, sua = (x) => x, doiWs }) {
  const { JIG } = await import('file://' + path.join(G, 'ui/jig.js')); // cùng URL với lần nạp của sm.mjs: cùng module
  bam($('.tabs [data-id=list]')); await ngat(60);
  const f0 = window.fetch, seen = [];
  let tha;
  const cho = new Promise((r) => { tha = r; });
  window.JIG_WS = ws;
  if (nho !== undefined) window.localStorage.setItem('jig-m-sm-prof-' + ws, JSON.stringify(nho));
  window.fetch = async (u, o = {}) => {
    seen.push(u);
    if (u.startsWith('/sm/profile')) { await cho; const d = sua(JSON.parse(JSON.stringify(HOOK._reply('http://x' + u, 'GET', {})))); return { json: async () => d }; }
    return f0(u, o);
  };
  try {
    const xong = JIG.screens.secret.render($('.sm'));
    await ngat(60);
    const truoc = [...seen];
    if (doiWs !== undefined) window.JIG_WS = doiWs;
    tha();
    await xong; await ngat(60);
    return { truoc, ds: seen.filter((u) => u.startsWith('/sm/ds')) };
  } finally { window.fetch = f0; window.JIG_WS = ''; }
}

test('AC-701: có sm-prof-<ws> → /sm/ds gửi trước khi /sm/profile trả, dùng đúng kết quả đó (một /sm/ds)', async () => {
  const r = await moMan({ ws: 'ws-a', nho: 'eduai-nonprod' });
  assert.deepStrictEqual(r.truoc.filter((u) => u.startsWith('/sm/ds')), ['/sm/ds?profile=eduai-nonprod'], JSON.stringify(r));
  assert.deepStrictEqual(r.ds, ['/sm/ds?profile=eduai-nonprod'], 'không gọi /sm/ds lần hai');
  assert.ok($$('.sm-row[data-n]').length > 0 && !$('.sm-gate'), 'vẽ danh sách từ kết quả sớm');
});

test('AC-701 E-S11: profile đã nhớ hết phiên SSO → kết quả sớm bị bỏ, vẽ thẻ Sign in, không vẽ danh sách', async () => {
  const het = (k) => ({ ...k, profile: k.profile.map((p) => (p.id === 'eduai-nonprod' ? { ...p, status: 'expired', left: 0 } : p)) });
  const r = await moMan({ ws: 'ws-b', nho: 'eduai-nonprod', sua: het });
  assert.ok(r.truoc.includes('/sm/ds?profile=eduai-nonprod'), JSON.stringify(r));
  assert.deepStrictEqual(r.ds, ['/sm/ds?profile=eduai-nonprod']);
  assert.ok($('.sm-gate') && !$$('.sm-row[data-n]').length, 'thẻ Sign in, không hàng secret');
});

test('AC-701 E-S9: thiếu JIG.ws().ma → không gọi /sm/ds sớm', async () => {
  const r = await moMan({ ws: '' });
  assert.ok(!r.truoc.some((u) => u.startsWith('/sm/ds')), JSON.stringify(r));
  assert.strictEqual(r.ds.length, 1, 'một /sm/ds sau /sm/profile như cũ');
});

test('AC-701: profile đã nhớ không còn trong danh sách → bỏ kết quả sớm, đọc profile đang chọn', async () => {
  const bo = (k) => ({ ...k, profile: k.profile.filter((p) => p.id !== 'aeh-shared-dev') });
  const r = await moMan({ ws: 'ws-c', nho: 'aeh-shared-dev', sua: bo });
  assert.deepStrictEqual(r.ds, ['/sm/ds?profile=aeh-shared-dev', '/sm/ds?profile=eduai-nonprod'], JSON.stringify(r));
  assert.strictEqual($('.sm-pick-acct').textContent, 'eduai-nonprod');
});

test('AC-701 E-0.9: đổi workspace lúc /sm/profile còn chờ → kết quả sớm của workspace cũ không vẽ', async () => {
  const r = await moMan({ ws: 'ws-d', nho: 'eduai-nonprod', doiWs: 'ws-e' });
  assert.deepStrictEqual(r.ds, ['/sm/ds?profile=eduai-nonprod', '/sm/ds?profile=eduai-nonprod'], 'đọc lại cho workspace mới');
});

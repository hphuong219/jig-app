// FR-144 (AC-215 đến AC-217): trang Secret của Project khác ClassForMe. Mã thật của chung.js + cau/trang/secret.{html,js} trên DOM giả
// (tests/dom_gia.cjs). Cầu giả trả kết quả theo khuôn doi_chieu_env.main_node: nhãn repo «partial», «empty repo», nhóm ⚠ không chặn, ghi chú PREPROD.
// Không cần trình duyệt, không cần Mac. Value đều là giả.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, suKien } = require('./dom_gia.cjs');

const G = process.env.JIG_GOC || path.join(__dirname, '..');
const doc_ = (f) => fs.readFileSync(path.join(G, f), 'utf8');
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };
const GHI = 'PREPROD has no manifest layer for this project: Jig compares with the code and .env.example only.';
const TRUONG = {
  tep: 'aws_secrets_prod.json', co_doi_chieu: true, doi_chieu: { che_do: 'main', luc: '2026-11-27 10:00' }, ghi_chu: [GHI],
  service: [
    { key: 'prod/saas/ai-store', ten: 'ai-store', co_doi_chieu: true, nhan: '', truong: [
      { ten: 'AI_API_KEY', gt: '', co: false, bi_mat: true, can: true, canh_bao: true, khong_md: false, moi: true, the: [['vua', 'required by code (warning)']], mac_dinh: '', goi: '' },
      { ten: 'PORT', gt: '3000', co: true, bi_mat: false, can: false, moi: false, the: [], mac_dinh: '', goi: '' }] },
    { key: 'prod/saas/workshop-web', ten: 'workshop-web', co_doi_chieu: true, nhan: 'mot_phan', truong: [
      { ten: 'VITE_API_URL', gt: 'https://gia', co: true, bi_mat: false, can: false, moi: false, the: [], mac_dinh: '', goi: '' }] }],
};
const KQ1 = { env: 'prod', tep: 'aws_secrets_prod.json', luc: '2026-11-27 10:00', che_do: 'main', khuon: 'node', vang_key: [], kiem_cheo: [], khong_co_ma: ['orphan-svc'], ghi_chu: [GHI],
  nguon: { 'ai-store': { ref: 'main', sha: 'abc1234', luc: '2026-11-20' }, 'workshop-web': { ref: 'main', sha: 'def5678', luc: '2026-11-20', nhan: 'mot_phan' },
    'eaw-payment': { nhan: 'repo_trong', ly_do: 'Empty repo: no source files' } },
  dich: { 'ai-store': { so_ma: 9, so_env: 2, bat_buoc_thieu: [], bat_buoc_canh_bao: ['AI_API_KEY', 'MUST_HAVE (sit)'], mac_dinh_local_canh_bao: ["CACHE_URL (default 'http://localhost:6379')"], khai_khong_doc: ['DECLARED_ONLY'] },
    'workshop-web': { so_ma: 1, so_env: 1 } } };
const KQ = { main: KQ1, build: null };

async function mo(TRUONG, KQ, MT = null) {
  const html = doc_('man/secret/trang/secret.html');
  const than = html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '').split('<script>')[0];
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = than;
  const hoi = [], cau = { dang: null, truong: 0, gui: [] };
  const tra = (u) => {
    if (u === '/ma/nho') return { nho: false, den: 0, luc: '', gio: 4 };
    if (u.startsWith('/sm/truong')) { cau.truong++; return TRUONG; }
    if (u.startsWith('/sm/doi-chieu')) { const q = new URLSearchParams(u.split('?')[1]); hoi.push(q.get('che_do')); return { dang: cau.dang, che_do: q.get('che_do'), ket_qua: KQ[q.get('che_do')] || null }; }
    if (u === '/sm/ma-tran' && MT) return MT;
    if (u === '/sm/tep') return { tep: [] };
    if (u === '/sm/sso') return { profile: [], phien: [] };
    if (u === '/cai-dat/trang-thai') return { thieu: { secret: [] } };
    return {};
  };
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u, o) => { if (o && o.method === 'POST') cau.gui.push([u, JSON.parse(o.body)]); const r = tra(u); return { ok: true, status: 200, json: async () => r }; },
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => null, setItem() {} }, location: { hash: '', reload() {} }, confirm: () => true,
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, Option: class { constructor(t, v) { const o = doc.createElement('option'); o.textContent = t; o.value = v; return o; } }, requestAnimationFrame: () => 0, getComputedStyle: () => ({}),
    addEventListener: () => {}, parent: { document: { querySelectorAll: () => [] } },
  };
  ctx.window = ctx; ctx.top = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(doc_('man/secret/trang/secret.js').replace('__CHUNG__', doc_('ui/chung.js')).replace(/__ENV__/g, '["sit","uat","prod"]'), ctx);
  await ngat();
  const $ = (s) => doc.querySelector(s);
  const chon = async (s, v) => { const o = $(s); o.value = v; (o.onchange || (() => {}))(suKien('change', { target: o })); await ngat(); };
  return { doc, $, hoi, chon, cau, ctx, chay: async (x) => { vm.runInContext(x, ctx); await ngat(); } };
}

const hangDc = (t, ten) => t.doc.querySelectorAll('#dc tbody tr').find((x) => x.firstChild && x.firstChild.textContent.split(' ')[0] === ten);

test('AC-216 Compare: web Vite có nhãn partial, repo trống có nhãn empty repo và không là dòng lỗi', async () => {
  const t = await mo(TRUONG, KQ);
  await t.chon('#dc-env', 'prod');
  await t.chon('#dc-ref', 'main');
  const web = hangDc(t, 'workshop-web');
  assert.ok(web, 'có dòng workshop-web');
  const c = web.firstChild.querySelector('span');
  assert.equal(c.textContent, 'partial');
  assert.match(c.className, /vua/);
  const tr = hangDc(t, 'eaw-payment');
  assert.equal(tr.firstChild.querySelector('span').textContent, 'empty repo');
  assert.ok(!tr.querySelector('.hong'), 'repo trống không phải ô lỗi đỏ');
  assert.match(tr.textContent, /no code yet/);
  const o = t.doc.querySelectorAll('#dc-o .o').map((x) => [x.querySelector('b').textContent, x.querySelector('span').textContent]);
  assert.ok(o.some(([n, x]) => n === '0' && x === 'Services missing a key or failed'), JSON.stringify(o));
  const rows = t.doc.querySelectorAll('#dc tbody tr').filter((x) => !x.hidden).map((x) => x.firstChild.textContent.split(' ')[0]);
  assert.equal(rows.at(-1), 'eaw-payment', 'repo không so xếp cuối');
});

test('AC-215 Compare: bắt buộc thiếu theo bộ đọc Node là Review (⚠), không vào Must fix', async () => {
  const t = await mo(TRUONG, KQ);
  await t.chon('#dc-env', 'prod');
  await t.chon('#dc-ref', 'main');
  const r = hangDc(t, 'ai-store');
  const th = t.doc.querySelectorAll('#dc thead th').map((x) => x.textContent);
  assert.equal(r.children[th.indexOf('Must fix')].textContent, '—', 'Must fix trống');
  assert.equal(r.children[th.indexOf('Review')].textContent, '3', 'hai bắt buộc ⚠ và một mặc định local ⚠');
  const ct = r.nextElementSibling;
  const h3 = ct.querySelectorAll('h3').map((x) => [x.textContent, x.parentNode.className]);
  assert.ok(h3.some(([x, c]) => x === 'Required by code, missing (warning, does not block) · 2' && /vua/.test(c)), JSON.stringify(h3));
  assert.ok(h3.some(([x]) => x === 'In .env.example, not found in code · 1'), JSON.stringify(h3));
  assert.ok(!h3.some(([x]) => /^Required but missing/.test(x)), 'không có nhóm ❌ Required but missing');
});

test('AC-217 Compare: ghi chú PREPROD (không có lớp manifest) hiện trên màn; khóa lạ ghi theo repo đã so, không ghi 12 services', async () => {
  const t = await mo(TRUONG, KQ);
  await t.chon('#dc-env', 'prod');
  await t.chon('#dc-ref', 'main');
  assert.equal(t.$('#dc-ghi').hidden, false);
  assert.equal(t.$('#dc-ghi').textContent, GHI);
  assert.match(t.$('#dc-cheo').textContent, /not in the compared repos: orphan-svc/);
  assert.doesNotMatch(t.$('#dc-cheo').textContent, /12 services/);
});

test('AC-219 Compare ClassForMe: không có ghi chú, câu 12 services giữ nguyên', async () => {
  const cfm = { ...KQ1, khuon: undefined, ghi_chu: undefined, nguon: { 'bff-portal': { ref: 'main', sha: 'abc1234', luc: '2026-11-20' } }, dich: { 'bff-portal': { so_ma: 1, so_env: 1 } } };
  const t = await mo(TRUONG, { main: cfm, build: null });
  await t.chon('#dc-env', 'prod');
  await t.chon('#dc-ref', 'main');
  assert.ok(!t.$('#dc-ghi') || t.$('#dc-ghi').hidden, 'ClassForMe không có ghi chú (SM-WC1: không có phần tử)');
  assert.match(t.$('#dc-cheo').textContent, /not in the 12 services: orphan-svc/);
  assert.equal(hangDc(t, 'bff-portal').firstChild.textContent, 'bff-portal', 'không có nhãn');
});

test('AC-215 Fill: bắt buộc ⚠ có chip vàng code needs (warning), không chip đỏ, không lặp nhãn', async () => {
  const t = await mo(TRUONG, KQ);
  await t.chon('#dn-env', 'prod');
  await t.chon('#dn-loc', 'het');
  const r = t.doc.querySelectorAll('#dn-ds .truong').find((x) => x.firstChild.textContent === 'AI_API_KEY');
  const chip = r.querySelectorAll('.nhan-t span').map((s) => [s.textContent, s.className]);
  assert.deepEqual(chip, [['code needs (warning)', 'kq vua']]);
});

test('AC-216 AC-217 Fill: thẻ service web có nhãn partial; ghi chú PREPROD ở đầu danh sách', async () => {
  const t = await mo(TRUONG, KQ);
  await t.chon('#dn-env', 'prod');
  await t.chon('#dn-loc', 'het');
  const the = t.doc.querySelectorAll('#dn-ds .dn-the').find((c) => c.dataset.key === 'prod/saas/workshop-web');
  assert.ok(the.querySelectorAll('.dn-tt span').some((s) => s.textContent === 'partial'), 'chip partial ở đầu thẻ');
  assert.ok(!t.doc.querySelectorAll('#dn-ds .dn-the').find((c) => c.dataset.key === 'prod/saas/ai-store').querySelectorAll('.dn-tt span').some((s) => s.textContent === 'partial'));
  assert.match((t.$('#dn-ghi') || { textContent: '' }).textContent, /PREPROD has no manifest layer/);
});

test('AC-216 Overview: repo trống là ô «empty repo», không phải «set · not checked» hay ô lỗi; service web có «partial»', async () => {
  const o0 = { loi: 0, xem: 0, luat: 0, ds: [], chua_kiem: [] };
  const MT = { env: ['sit', 'prod'], luc: { sit: { luc: '2026-11-27 10:00', che_do: 'main' } }, chua_day: {}, nguon: {}, hang: [
    { service: 'ai-store', o: { sit: { ...o0, tt: 'vua', xem: 2, ds: [{ nhom: 'bat_buoc_canh_bao', bien: 'AI_API_KEY' }, { nhom: 'bat_buoc_canh_bao', bien: 'MUST_HAVE' }] } } },
    { service: 'eaw-payment', o: { sit: { ...o0, tt: 'chua_kiem', nhan: 'repo_trong' } } },
    { service: 'py-svc', o: { sit: { ...o0, tt: 'chua_kiem', nhan: 'khong_so' } } },
    { service: 'workshop-web', o: { sit: { ...o0, tt: 'ok', nhan: 'mot_phan' } } }] };
  const t = await mo(TRUONG, KQ, MT);
  await t.chay('veMt()');
  const o = Object.fromEntries(t.doc.querySelectorAll('#mt tbody tr').map((r) => [r.firstChild.textContent, [r.querySelector('button.mt-o').textContent, r.querySelector('button.mt-o').className]]));
  assert.deepEqual(o['eaw-payment'], ['— empty repo', 'mt-o kq chua']);
  assert.deepEqual(o['py-svc'], ['— not compared', 'mt-o kq chua']);
  assert.deepEqual(o['workshop-web'], ['✓ OK · partial', 'mt-o kq ok']);
  assert.deepEqual(o['ai-store'], ['⚠ 2 to review', 'mt-o kq vua']);
});

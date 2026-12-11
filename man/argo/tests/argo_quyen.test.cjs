// AC-380 (FR-237, C-PROD-2 theo app): quyền Argo của từng app ở env cụm PROD trên DOM giả (tests/dom_gia.cjs), cầu giả trong fetch: không trình duyệt,
// không cầu thật, không mạng. GET /argo/quyen trả { quyen: { app: { quyen: {sync, delete}, ly_do } } } (khuôn JIG.prodGate).
// Falsifier: app A sync được mà delete không: Restart, Reload, Delete pod, Delete Secret của A bật thì sai, Sync của A tắt thì sai; lô có app thiếu quyền
// mà app đó vẫn được gửi (POST /argo/xoa/mo, /argo/sync/mo) thì sai; quyền null mà nút tắt hay thiếu «Permission not checked» thì sai;
// 403 lúc ghi mà nút còn bật hay phải đọc lại /argo/quyen mới tắt thì sai; env non-PROD gọi /argo/quyen thì sai.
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
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

// ── Cầu giả ──
const pod = (ten) => ({ ten, ready: true, tt: 'Running', khoi_dong: 0, luc: new Date(Date.now() - 3 * 3600e3).toISOString(), rs: ten.split('-').slice(0, -1).join('-') });
const app = (env, repo, i) => ({
  ten: `${env.toLowerCase()}-pay-${repo}`, repo, nhom: 'boundaries', ns: `pay-${env.toLowerCase()}`, tag: `rc-1.${i}.0`, ban: String(i).repeat(40), health: 'Healthy', sync: 'OutOfSync', chu: '',
  luc: new Date(Date.now() - (i + 1) * 3600e3).toISOString(), ai: 'lan', dang: false, rs: `${repo}-7f9c`, deploy: repo, secret: `${repo}-env`, es: `${repo}-es`, so_secret: 1, cay_loi: '',
  du_an_argo: 'pay', pods: [pod(`${repo}-7f9c-aaaa${i}`)],
});
const REPOS = ['order', 'ledger', 'cart', 'web'];
const tok = (cum) => ({ cum, co: true, con_phut: 300, not_set: false });
const SRC_OK = { nguon: 'argo', trang_thai: 'san_sang', ma: null, ly_do: '', danh_tinh: 'lan@cfm', sua: 'setup:prod:argo', luc: 0 };
const bang = {
  SIT: { env: 'SIT', cum: 'nonprod', url: 'https://argo.gia', not_set: false, token: tok('nonprod'), luc: '10:42', apps: REPOS.map((r, i) => app('SIT', r, i)), trung: {}, khong: [] },
  PROD: { env: 'PROD', cum: 'prod', url: 'https://argo-prod.gia', not_set: false, token: tok('prod'), src: SRC_OK, luc: '10:44', apps: REPOS.map((r, i) => app('PROD', r, i)), trung: {}, khong: [] },
};
const A = 'prod-pay-order', B = 'prod-pay-ledger', C = 'prod-pay-cart', D = 'prod-pay-web';
const DELETE_NO = 'Your Argo token cannot delete resources of this app.', SYNC_NO = 'Your Argo account cannot sync this app.', CHUA = 'Permission not checked';
const mot = (sync, del) => ({ quyen: { sync, delete: del }, ly_do: { sync: sync === false ? SYNC_NO : sync == null ? CHUA : '', delete: del === false ? DELETE_NO : del == null ? CHUA : '' } });
// A: sync được, delete không; B: cả hai; C: can-i hỏng (null); D: delete được, sync không
const QUYEN = { env: 'PROD', cum: 'prod', src: SRC_OK, quyen: { [A]: mot(true, false), [B]: mot(true, true), [C]: mot(null, null), [D]: mot(false, true) } };
const goi = []; // [phương thức, đường, thân|query]
const traLoi = {}; // đường -> (thân, o) => câu trả lời riêng của test
const quyenCho = { tha: null }; // GET /argo/quyen giữ treo tới khi test thả
const json = (d) => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => JSON.parse(JSON.stringify(d)), clone() { return this; } });
function tra(p, body, o) {
  if (traLoi[p]) return traLoi[p](body, o);
  if (p === '/argo/quyen') return QUYEN;
  if (p === '/argo/sync/mo') return { ma: 'ke-sync-' + body.app, env: 'PROD', go: 'PROD', cum: 'prod', ban: 'e'.repeat(40), dich: 'main', lech: [], dang: false, tu_dong: false, op: { bat_dau: 't0' } };
  if (p === '/argo/sync') return o.method === 'POST' ? { ok: true } : { health: 'Healthy', dang: false, op: { bat_dau: 't1', pha: 'Succeeded' } };
  if (p === '/argo/xoa/mo') return { ma: `ke-${body.viec}-${body.app}`, env: 'PROD', go: 'PROD', cum: 'prod', app: body.app, viec: body.viec, pods: [], rs: 'x', so_pod: 1 };
  if (p === '/argo/xoa') return { ok: true, id: 'viec-' + body.ma };
  if (p === '/argo/xoa/tien-do') return { xong: true, ket_qua: 'ok', cau: '', buoc: [] };
  if (p === '/argo/vi-sao') return { ten: body.app, env: 'PROD', health: 'Healthy', sync: 'OutOfSync', ban: 'e'.repeat(40), op: {}, hong: [], canh: [], lech: [], pods: [], secrets: [], quyen_xoa: true, quyen_xoa_cau: '' };
  return { loi: 'Not found' };
}
let coArgo = true; const coGoi = []; // AC-413: co của hàng argo ở GET /setup/prod (true: có URL Argo PROD); coGoi: mỗi lần trang đọc
window.fetch = async (u, o = {}) => {
  const [p, qs] = String(u).split('?'); const q = new URLSearchParams(qs || '');
  const body = o.body ? JSON.parse(o.body) : null;
  // AC-413 (D-80): GET /setup/prod (C-PROD-1, trường co của AC-410) quyết tab PROD của màn; ngoài goi để các đếm cũ giữ nguyên
  if (p === '/setup/prod') { coGoi.push(coArgo); return json({ ds: [{ nguon: 'argo', trang_thai: coArgo ? 'san_sang' : 'khong_dung', co: coArgo, sua: 'setup:prod:argo' }], co: { argo: coArgo } }); }
  goi.push([o.method || 'GET', p, body || Object.fromEntries(q)]);
  if (p === '/argo/bang') return json(bang[q.get('env')] || { loi: 'env', cau: 'This project has no such environment.' });
  if (p === '/argo/commit') return json({ commit: {} });
  if (p === '/bang') return json({ bang: {} });
  if (p === '/argo/quyen' && quyenCho.tha) await quyenCho.tha;
  return json(tra(p, body || Object.fromEntries(q), o));
};

let JIG;
const el = () => view.firstElementChild;
const $ = (s) => el().querySelector(s);
const txt = (n) => String(n.textContent).replace(/\s+/g, ' ').trim();
const bam = (n) => { n.dispatchEvent(suKien('click', { target: n })); };
const lai = () => { goi.length = 0; for (const x of Object.keys(traLoi)) delete traLoi[x]; };
const gets = (p) => goi.filter(([m, x]) => m === 'GET' && x === p);
const posts = (p) => goi.filter(([m, x]) => m === 'POST' && x === p);
const doiEnv = async (e) => { if (JIG.env !== e) { bam($(`#env-chung [data-env="${e}"]`)); await ngat(30); } assert.equal(JIG.env, e); };
const dong = (ten) => $(`[data-app="|${ten}"]`);
const nutDong = (ten, a) => dong(ten).querySelector(`.ag-acts [data-a=${a}]`);
const tat = (n) => !!n && n.hasAttribute('disabled');
const bar = () => $('[data-selbar]');
const boChon = async () => { const c = bar().querySelector('[data-a=unpick]'); if (c) bam(c); await ngat(2); };
const chon = async (...tens) => { await boChon(); for (const t of tens) bam(dong(t).querySelector('[data-pick]')); await ngat(2); };
const nutLo = (k) => bar().querySelector(`[data-lo=${k}]`);
const hop = () => [...doc.querySelectorAll('.backdrop')].filter((b) => !b.classList.contains('out')).map((b) => b.querySelector('.modal')).pop() || null;
const huy = async (m) => { bam(m.querySelectorAll('.modal-foot .btn')[0]); await ngat(6); };
const go = (m, v) => { const g = m.querySelector('[data-gate]'); g.value = v; g.dispatchEvent(suKien('input')); return m.querySelectorAll('.modal-foot .btn')[1]; };
const menu = async (ten) => { bam(nutDong(ten, 'more')); await ngat(4); const m = [...doc.querySelectorAll('.ag-menu')].pop(); assert.ok(m, 'có menu'); return m; };
const dongMenu = async () => { JIG.closePop(); await ngat(2); };
// PROD có quyền: thả /argo/quyen nếu đang treo, đọc lại bảng (không bấm Refresh)
const vaoProd = async () => { quyenCho.tha = null; await doiEnv('PROD'); await ngat(10); };

test.before(async () => {
  const M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
  JIG = M.JIG;
  JIG.sleep = () => ngat(2);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-argo-quyen-'));
  const f = path.join(tmp, 'argo.mjs');
  fs.writeFileSync(f, SRC.replace("from '/ui/jig.js'", `from ${JSON.stringify(pathToFileURL(path.join(G, 'ui/jig.js')).href)}`));
  await import(pathToFileURL(f).href);
  fs.rmSync(tmp, { recursive: true, force: true });
  await ngat(20);
});

test('AC-380 env non-PROD: không gọi /argo/quyen, nút ghi theo cũ (không «Permission not checked»)', async () => {
  await doiEnv('SIT');
  lai();
  bam($('[data-a=refresh]')); await ngat(20);
  assert.equal(gets('/argo/quyen').length, 0, 'SIT không hỏi quyền');
  assert.ok(!tat(nutDong('sit-pay-order', 'restart')));
  assert.ok(!String(el().innerHTML).includes(CHUA));
});

test('AC-380 PROD: bảng vẽ ngay, quyền tới sau (không chặn); trong lúc chờ nút ghi tắt kèm «Checking access…»; một GET /argo/quyen mỗi Project', async () => {
  await doiEnv('SIT');
  lai();
  let tha; quyenCho.tha = new Promise((r) => { tha = r; });
  bam($(`#env-chung [data-env="PROD"]`)); await ngat(30);
  assert.equal(JIG.env, 'PROD');
  assert.ok(dong(A), 'bảng đã vẽ khi /argo/quyen còn treo');
  assert.equal(gets('/argo/quyen').length, 1);
  assert.equal(gets('/argo/quyen')[0][2].env, 'PROD');
  for (const a of ['restart', 'secret', 'sync']) {
    const n = nutDong(A, a);
    assert.ok(tat(n), `${a} tắt trong lúc hỏi quyền`);
    assert.equal(n.getAttribute('data-tip'), 'Checking access…');
  }
  quyenCho.tha = null; tha(); await ngat(20);
  assert.ok(!tat(nutDong(A, 'sync')), 'xong thì Sync của A bật');
});

test('AC-380 falsifier: A sync được mà delete không → Restart, Reload, Delete pod, Delete Secret của A tắt kèm lý do; Sync của A bật; B bật hết', async () => {
  await vaoProd();
  for (const a of ['restart', 'secret']) {
    const n = nutDong(A, a);
    assert.ok(tat(n), `${a} của A tắt`);
    assert.ok(n.hasAttribute('data-pg-tat'), 'bộ chặn click của AC-369');
    assert.equal(n.getAttribute('data-tip'), DELETE_NO);
    assert.ok(!tat(nutDong(B, a)), `${a} của B bật`);
  }
  assert.ok(!tat(nutDong(A, 'sync')), 'Sync của A bật');
  // Delete pod ở chi tiết dòng
  bam(dong(A).querySelector('[data-a=toggle]')); await ngat(4);
  const del = dong(A).querySelector('[data-a=delpod]');
  assert.ok(tat(del), 'Delete pod của A tắt');
  bam(dong(A).querySelector('[data-a=toggle]')); await ngat(4);
  // Menu ⋯: Reload, Restart tắt kèm lý do cạnh mục; Sync bật
  const m = await menu(A);
  assert.ok(tat(m.querySelector('[data-act=restart]')) && tat(m.querySelector('[data-act=secret]')));
  assert.ok(txt(m.querySelector('[data-act=restart]')).includes(DELETE_NO), 'lý do cạnh mục Restart');
  assert.ok(!tat(m.querySelector('[data-act=sync]')));
  await dongMenu();
  // Why?: Delete Secret và Restart one by one tắt (cầu nói token xoá được nhưng C-PROD-2 nói không)
  lai();
  bam(nutDong(A, 'more')); await ngat(4);
  bam([...doc.querySelectorAll('.ag-menu')].pop().querySelector('[data-act=why]')); await ngat(10);
  const w = [...doc.querySelectorAll('[data-w=secret]')].pop();
  assert.ok(tat(w), 'Delete Secret của A tắt');
  assert.equal(w.getAttribute('data-tip'), DELETE_NO);
  assert.ok(tat([...doc.querySelectorAll('[data-w=restart1]')].pop()), 'Restart one by one của A tắt');
  doc.querySelectorAll('.drawer-wrap').forEach((x) => x.remove());
  // bấm thẳng (nút gỡ disabled bằng tay) cũng không mở kế hoạch
  lai();
  await JIG.argo.restartPods({ ...bang.PROD.apps[0], env: 'PROD', p: null, url: 'https://argo-prod.gia' });
  await ngat(6);
  assert.equal(posts('/argo/xoa/mo').length, 0, 'hàm ghi chặn app thiếu quyền');
});

test('AC-380 D delete được, sync không: Sync của D tắt kèm «cannot sync», Restart bật', async () => {
  await vaoProd();
  const n = nutDong(D, 'sync');
  assert.ok(tat(n));
  assert.equal(n.getAttribute('data-tip'), SYNC_NO);
  assert.ok(!tat(nutDong(D, 'restart')));
});

test('AC-380 quyền null (can-i hỏng): nút BẬT kèm «Permission not checked» (Q-A), ở tooltip dòng, menu và thanh lô', async () => {
  await vaoProd();
  for (const a of ['restart', 'secret', 'sync']) {
    const n = nutDong(C, a);
    assert.ok(!tat(n), `${a} của C bật`);
    assert.ok(String(n.getAttribute('data-tip')).includes(CHUA), `${a} có «Permission not checked»`);
  }
  const m = await menu(C);
  assert.ok(!tat(m.querySelector('[data-act=restart]')));
  assert.ok(txt(m.querySelector('[data-act=restart]')).includes(CHUA));
  await dongMenu();
  await chon(C);
  assert.ok(txt(bar()).includes(CHUA), 'thanh lô nói rõ');
  assert.equal(txt(nutLo('rs')), 'Restart pods 1', 'app null vẫn vào lô');
  await boChon();
});

test('AC-380 falsifier lô: Restart {A, B} chỉ mở kế hoạch cho B, A ở «Not included» kèm lý do; Sync {A, D} chỉ mở cho A', async () => {
  await vaoProd();
  await chon(A, B);
  assert.equal(txt(nutLo('rs')), 'Restart pods 1', 'đếm app đủ điều kiện');
  lai();
  bam(nutLo('rs')); await ngat(20);
  assert.deepEqual(posts('/argo/xoa/mo').map(([, , b]) => b.app), [B], 'A không được gửi');
  const m = hop();
  assert.ok(m, 'có hộp');
  const bo = [...m.querySelectorAll('ul.ag-lo-list > li')].map(txt);
  assert.deepEqual(bo, [`${A}: ${DELETE_NO}`]);
  await huy(m);
  await chon(A, D);
  assert.equal(txt(nutLo('sync')), 'Sync 1');
  lai();
  bam(nutLo('sync')); await ngat(20);
  assert.deepEqual(posts('/argo/sync/mo').map(([, , b]) => b.app), [A], 'D không được gửi');
  const m2 = hop();
  assert.deepEqual([...m2.querySelectorAll('ul.ag-lo-list > li')].map(txt), [`${D}: ${SYNC_NO}`]);
  await huy(m2);
  await boChon();
  assert.equal(posts('/argo/sync').length + posts('/argo/xoa').length, 0, 'Cancel: không ghi');
});

test('AC-380 falsifier: 403 lúc ghi → nút của app tắt ngay, không cần câu trả lời mới của /argo/quyen', async () => {
  await vaoProd();
  // Restart pods của B: cầu chạy việc, Argo trả 403 giữa việc (thieu_quyen). /argo/quyen treo suốt ca: nút tắt chỉ nhờ trang tự học
  let tha; quyenCho.tha = new Promise((r) => { tha = r; });
  lai();
  traLoi['/argo/xoa/tien-do'] = () => ({ xong: true, ket_qua: 'dung', thieu_quyen: true, cau: 'Argo refused the delete: your token cannot delete this (HTTP 403). Jig stopped. Nothing was deleted.', buoc: [] });
  const a = { ...bang.PROD.apps[1], env: 'PROD', p: null, url: 'https://argo-prod.gia' };
  const xong = JIG.argo.restartPods(a);
  await ngat(10);
  const m = hop();
  assert.ok(m, 'hộp Restart');
  bam(go(m, 'PROD')); await ngat(30);
  await xong;
  assert.equal(posts('/argo/xoa').length, 1);
  assert.ok(gets('/argo/quyen').every(([, , q]) => !q.moi), 'đọc lại bảng sau việc ghi không bỏ đệm quyền của cầu (không moi)');
  assert.ok(tat(nutDong(B, 'restart')), 'Restart của B tắt sau 403');
  assert.ok(tat(nutDong(B, 'secret')), 'Reload của B tắt sau 403');
  assert.ok(!tat(nutDong(B, 'sync')), 'Sync của B không đổi');
  // Sync bị cầu từ chối vì quyền (403 đã học, kieu quyen) → Sync của C tắt ngay
  lai();
  traLoi['/argo/sync/mo'] = () => ({ loi: SYNC_NO, kieu: 'quyen' });
  bam(nutDong(C, 'sync')); await ngat(10);
  assert.ok(tat(nutDong(C, 'sync')), 'Sync của C tắt sau khi cầu từ chối');
  assert.equal(nutDong(C, 'sync').getAttribute('data-tip'), SYNC_NO);
  assert.ok(!tat(nutDong(C, 'restart')), 'Restart của C vẫn bật (null)');
  // cầu đã học 403 (argo-cani): câu trả lời tới sau giữ nút tắt
  QUYEN.quyen[B] = mot(true, false); QUYEN.quyen[C] = mot(false, null);
  quyenCho.tha = null; tha(); await ngat(20);
  assert.ok(tat(nutDong(B, 'restart')) && tat(nutDong(C, 'sync')));
  QUYEN.quyen[B] = mot(true, true); QUYEN.quyen[C] = mot(null, null);
});

test('AC-380 bấm Refresh gửi moi cho /argo/quyen (cầu bỏ đệm quyền của env, giữ điều học từ 403)', async () => {
  await vaoProd();
  lai();
  bam($('[data-a=refresh]')); await ngat(20);
  assert.equal(gets('/argo/quyen').length, 1);
  assert.equal(gets('/argo/quyen')[0][2].moi, '1');
  assert.ok(!tat(nutDong(B, 'restart')), 'đọc lại quyền: B delete true như cầu nói');
});

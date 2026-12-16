// Cột Argo của màn Jenkins: build đang chạy thì «After build»; build success thì đọc /jenkins/argo mỗi 30 giây (AC-684), vẽ một icon mỗi pod (image cũ › image mới),
// hover hay bấm icon hiện tag (commit hash khi không có tag), dừng khi image mới chạy hết (Live) hay quá 30 phút (Not live). Build hỏng thì không theo.
// Mã thật man/jenkins/trang/jenkins.js + ui/jig.js trên DOM giả (tests/dom_gia.cjs), cầu giả. Hẹn giờ 30 giây (ARGO_MS) được bắt lại để test tự gọi.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const G = path.resolve(__dirname, '..', '..', '..');
const { taoDom, suKien, Phan } = require(path.join(G, 'tests/dom_gia.cjs'));

Phan.prototype.getClientRects = function () { return this.isConnected ? [1] : []; };
Object.defineProperty(Phan.prototype, 'offsetLeft', { get() { return 0; } });
Object.defineProperty(Phan.prototype, 'offsetWidth', { get() { return 10; } });
const realTimeout = setTimeout, realInterval = setInterval;
let argoTicks = [];
globalThis.setTimeout = (...a) => { const t = realTimeout(...a); t.unref?.(); return t; };
globalThis.setInterval = (f, ms, ...a) => { if (ms === 30000) argoTicks.push(f); const t = realInterval(f, ms, ...a); t.unref?.(); return t; };
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete'; doc.hidden = false;
const view = doc.createElement('main'); view.id = 'view'; view.className = 'view'; doc.body.append(view);
const kho = {}, nghe = {};
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1400, innerHeight: 800, location: { hash: '#jenkins', reload() {} },
  history: { replaceState() {} }, navigator: {}, console: { error() {} }, top: { location: { hash: '' } }, JIG_DU_AN: 'pay', JIG_ENVS: ['SIT', 'UAT'],
};
const NOW = Date.now(), MIN = 60000;
const ST = ['Checkout', 'Build', 'Docker Push', 'Helm Deploy'];
const steps = (st) => ST.map((n) => ({ n, st, ms: 1000 }));
const R = (repo, tt, o = {}) => ({ repo, nhom: 'api', so: o.so || 10, url: `https://jk/job/SIT/job/${repo}/${o.so || 10}/`, tt, kq: { running: 'BUILDING', failed: 'FAILURE' }[tt] || 'SUCCESS',
  tag: o.rc || o.sha || '', rc: o.rc || '', sha: o.sha || '', luc: o.luc ?? NOW - 6 * MIN, ms: o.ms ?? 300000, ai: 'Lan', ai_id: 'lan', buoc: steps(tt === 'running' ? 'run' : tt === 'failed' ? 'fail' : 'done'),
  cur: 3, dau: null, bo: ['SonarQube'], hong: tt === 'failed' ? { n: 'Build', loai: 'build', sua: 'rebuild' } : null, cho_tu: null, tu_choi: '' });
let rows = [], argo = () => ({ loi: 'argo' }), calls = [];
const reply = (u) => {
  const p = u.split('?')[0], q = new URLSearchParams(u.split('?')[1] || '');
  if (p === '/jenkins/hang') return { hang: rows, env: q.get('env'), luc: '09:00', cum: [{ cum: 'nonprod', url: 'https://jk', env: ['SIT', 'UAT'], not_set: false }], thieu: [] };
  if (p === '/jenkins/argo') return argo(q);
  if (p === '/toi') return { toi: {} };
  if (p === '/cai-dat/trang-thai') return { du_an_ds: [{ ma: 'pay', ten: 'Pay Core' }] };
  return { loi: 'not in fake: ' + p };
};
window.fetch = async (u, o = {}) => { calls.push(u); return { json: async () => reply(u, o) }; };
const ngat = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
let M, host;
const tmp = path.join(os.tmpdir(), `jig-jk-argo-${process.pid}.mjs`);
test.before(async () => {
  M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
  const src = fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.js'), 'utf8').replace("from '/ui/jig.js'", `from '${pathToFileURL(path.join(G, 'ui/jig.js')).href}'`);
  fs.writeFileSync(tmp, src);
  await import(pathToFileURL(tmp).href);
  fs.rmSync(tmp, { force: true });
});
test.after(() => { fs.rmSync(tmp, { force: true }); });

async function open() {
  calls = []; argoTicks = [];
  M.JIG.env = 'SIT';
  host = doc.createElement('div'); view.replaceChildren(host);
  M.JIG.screens.jenkins.render(host, { ws: { du_an: [] }, project: 'pay', envs: ['SIT', 'UAT'], sub: '' });
  await ngat(); return host;
}
const tick = async () => { argoTicks[argoTicks.length - 1](); await ngat(); };
const $ = (s, r = host) => r.querySelector(s);
const $$ = (s, r = host) => r.querySelectorAll(s);
const txt = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
const cell = (repo) => $(`.jk-row[data-k="|${repo}"] [data-argo]`);
const argoCalls = () => calls.filter((u) => u.startsWith('/jenkins/argo'));
const pod = (ten, tag, ready, tt = ready ? 'Running' : 'ContainerCreating') => ({ ten, tag, ready, tt });
const app = (pods, o = {}) => ({ ten: 'sit-x', sync: 'OutOfSync', health: 'Progressing', tag: '', pods, ...o });

test('hàm thuần: khớp tag theo RC_TAG hay commit, vai của pod, Live chỉ khi mọi pod là image mới và ready, app Synced Healthy; scale 0 theo tag của app', () => {
  const A = M.JIG.jenkins, j = { rc: 'v2.0.1', sha: 'a1b2c3d4' };
  assert.equal(A.ARGO_MS, 30000); assert.equal(A.ARGO_MAX_MS, 30 * MIN);
  assert.ok(A.tagHit('v2.0.1', j) && A.tagHit('a1b2c3d4', j) && A.tagHit('sit-a1b2c3d4', j) && A.tagHit('v2.0.1-hotfix', j));
  assert.ok(!A.tagHit('v2.0.10', j) && !A.tagHit('v2.0.0', j) && !A.tagHit('', j));
  const roles = A.podRoles(app([pod('a', 'v2.0.0', true), pod('b', 'v2.0.0', true, 'Terminating'), pod('c', 'v2.0.1', false), pod('d', 'v2.0.1', true)]), j).map((p) => p.r);
  assert.deepEqual(roles, ['run', 'stop', 'start', 'ready']);
  assert.ok(!A.argoLive(app([pod('d', 'v2.0.1', true)]), j), 'chưa Synced Healthy thì chưa Live');
  assert.ok(A.argoLive(app([pod('d', 'v2.0.1', true)], { sync: 'Synced', health: 'Healthy' }), j));
  assert.ok(!A.argoLive(app([pod('a', 'v2.0.0', true), pod('d', 'v2.0.1', true)], { sync: 'Synced', health: 'Healthy' }), j), 'còn pod image cũ');
  assert.ok(A.argoLive(app([], { sync: 'Synced', health: 'Healthy', tag: 'v2.0.1' }), j), 'scale về 0: tag của app là image mới');
  assert.ok(!A.argoLive(app([], { sync: 'Synced', health: 'Healthy', tag: 'v2.0.0' }), j));
});

test('build đang chạy: After build, không gọi Argo; build hỏng và build success quá 30 phút: dấu gạch, không gọi Argo', async () => {
  rows = [R('pay', 'running', { luc: NOW - 2 * MIN, ms: null }), R('bad', 'failed'), R('old', 'success', { luc: NOW - 90 * MIN, rc: 'v1' })];
  await open();
  assert.deepEqual($('.row.head.jk-grid').children.map(txt), ['', 'Service', 'Pipeline', 'Argo', 'Triggered ↓', 'Actions']);
  assert.equal(txt(cell('pay')), 'After build');
  assert.equal(txt(cell('bad')), '—');
  assert.equal(txt(cell('old')), '—');
  await tick();
  assert.equal(argoCalls().length, 0, 'không có build nào chờ Argo thì không đọc Argo');
});

test('build success: đọc Argo ngay, vẽ pod image cũ › image mới; mỗi 30 giây đọc lại; Live thì thôi đọc', async () => {
  rows = [R('order', 'success', { rc: 'v2.0.1', sha: 'a1b2c3d4' })];
  let n = 0;
  argo = (q) => {
    n++;
    assert.equal(q.get('env'), 'SIT'); assert.equal(q.get('repo'), 'order');
    if (n === 1) return { env: 'SIT', app: { order: app([pod('order-old-1', 'v2.0.0', true), pod('order-old-2', 'v2.0.0', true)]) }, khong: [] };
    if (n === 2) return { env: 'SIT', app: { order: app([pod('order-old-1', 'v2.0.0', true), pod('order-old-2', 'v2.0.0', true, 'Terminating'), pod('order-new-1', 'v2.0.1', true), pod('order-new-2', 'v2.0.1', false)]) }, khong: [] };
    return { env: 'SIT', app: { order: app([pod('order-new-1', 'v2.0.1', true), pod('order-new-2', 'v2.0.1', true)], { sync: 'Synced', health: 'Healthy' }) }, khong: [] };
  };
  await open();
  assert.equal(argoCalls().length, 1, 'success vừa thấy: đọc Argo ngay');
  assert.deepEqual($$('.jk-ab', cell('order')).map((b) => b.className.split(' ').find((c) => c.startsWith('r-'))), ['r-run', 'r-run']);
  assert.equal(txt($('.jk-ag-l', cell('order'))), 'Waiting');
  await tick();
  assert.deepEqual($$('.jk-ab', cell('order')).map((b) => b.className.split(' ').find((c) => c.startsWith('r-'))), ['r-run', 'r-stop', 'r-ready', 'r-start']);
  assert.ok($('.jk-agsep', cell('order')), 'dấu › giữa image cũ và image mới');
  assert.equal(txt($('.jk-ag-l', cell('order'))), 'Rolling 1/2', 'mẫu là số pod image cũ lúc chưa rollout');
  await tick();
  assert.equal(txt($('.jk-ag-l', cell('order'))), 'Live');
  assert.deepEqual($$('.jk-ab', cell('order')).map((b) => b.className.split(' ').find((c) => c.startsWith('r-'))), ['r-ready', 'r-ready']);
  const before = argoCalls().length;
  await tick();
  assert.equal(argoCalls().length, before, 'Live rồi thì không đọc Argo nữa');
});

test('icon pod: aria-label và popover có tag (RC_TAG trước, commit khi không có tag); bấm để ghim, bấm lại bỏ ghim; lỗi đọc Argo nói rõ', async () => {
  rows = [R('order', 'success', { rc: 'v2.0.1', sha: 'a1b2c3d4' }), R('web', 'success', { sha: 'beef1234' })];
  argo = () => ({ env: 'SIT', app: { order: app([pod('order-new-1', 'v2.0.1', false)]), web: app([pod('web-old-1', '9f8e7d6c', true)]) }, khong: [] });
  await open();
  const nb = $('.jk-ab', cell('order'));
  assert.equal(nb.getAttribute('aria-label'), 'New image · starting: v2.0.1');
  assert.match(txt($('.jk-agpop', nb)), /New image · startingv2\.0\.1Podorder-new-1StatusContainerCreatingCommita1b2c3d4Copy tag/);
  const ob = $('.jk-ab', cell('web'));
  assert.equal(ob.getAttribute('aria-label'), 'Old image · running: 9f8e7d6c');
  assert.match(txt($('.jk-agpop', ob)), /no tag · commit hash.*Copy hash/);
  nb.click(); let p = nb.parentNode; while (p) { (p.nghe.click || []).forEach((f) => f(suKien('click', { target: nb }))); p = p.parentNode; } await ngat();
  assert.ok(nb.classList.contains('pin'), 'bấm icon thì ghim popover');
  nb.click(); p = nb.parentNode; while (p) { (p.nghe.click || []).forEach((f) => f(suKien('click', { target: nb }))); p = p.parentNode; } await ngat();
  assert.ok(!nb.classList.contains('pin'), 'bấm lại thì bỏ ghim');
  argo = () => ({ loi: 'dang-nhap' });
  rows = [R('order', 'success', { rc: 'v3' })];
  await open();
  assert.equal(txt(cell('order')), 'Sign in to Argo');
});

test('build đang chạy chuyển sang success ở lần đọc bảng kế tiếp: bắt đầu đọc Argo ngay, không chờ 30 giây', async () => {
  rows = [R('pay', 'running', { luc: NOW - 2 * MIN, ms: null, so: 7, rc: 'v9' })];
  argo = () => ({ env: 'SIT', app: { pay: app([pod('pay-1', 'v8', true)]) }, khong: [] });
  await open();
  assert.equal(argoCalls().length, 0);
  rows = [R('pay', 'success', { luc: NOW - 2 * MIN, ms: 100000, so: 7, rc: 'v9' })];
  $('[data-refresh]').onclick(); await ngat(20);
  assert.equal(argoCalls().length, 1);
  assert.equal(txt($('.jk-ag-l', cell('pay'))), 'Waiting');
});

test('popover đang ghim còn ghim sau khi danh sách vẽ lại (lần đọc bảng 10 giây; WebKit không đặt focus khi bấm nút)', async () => {
  rows = [R('order', 'success', { rc: 'v2.0.1', sha: 'a1b2c3d4' })];
  argo = () => ({ env: 'SIT', app: { order: app([pod('order-old-1', 'v2.0.0', true), pod('order-new-1', 'v2.0.1', false)]) }, khong: [] });
  await open();
  const b = $$('.jk-ab', cell('order'))[1];
  b.click(); let p = b.parentNode; while (p) { (p.nghe.click || []).forEach((f) => f(suKien('click', { target: b }))); p = p.parentNode; } await ngat();
  assert.ok(b.classList.contains('pin'));
  $('[data-refresh]').onclick(); await ngat(20);
  const now = $$('.jk-ab', cell('order'));
  assert.ok(now[1] && now[1].classList.contains('pin') && !now[0].classList.contains('pin'), 'đúng icon đó vẫn ghim');
});

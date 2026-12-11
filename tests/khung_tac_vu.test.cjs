// FR-260..264 (PRD chỉ báo tác vụ): JIG.task của ui/jig.js trên DOM giả (tests/dom_gia.cjs), cầu giả tests/tac_vu_gia.cjs, đồng hồ giả của node:test.
// AC-470: sổ tác vụ của trang, t.id/get/post/fetch/tien/huy, jigTasks, jigDangDo gộp tác vụ (chan), hộp đè lên thì dừng đồng hồ (V8, Q-S7).
// Không trình duyệt, không cầu thật.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, suKien } = require('./dom_gia.cjs');
const { cauGia } = require('./tac_vu_gia.cjs');

const G = path.join(__dirname, '..');

// window giả như tests/khung_midnight.test.cjs: jig.js đọc window lúc nạp nên dựng trước khi import
const nghe = {};
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete';
doc.hidden = false;
const kho = {};
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1180, innerHeight: 760, location: { hash: '#git', reload() {} },
  history: { replaceState: (a, b, h) => { window.location.hash = h; } }, navigator: {}, console: { error() {} },
};
window.top = window;
const ngat = async (n = 5) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
// Đồng hồ giả: bước rồi nhả các Promise đang chờ (setImmediate không bị giả)
const buoc = async (t, ms, moi = 100) => { for (let d = 0; d < ms; d += moi) { t.mock.timers.tick(Math.min(moi, ms - d)); await ngat(); } };
const dongHo = (t) => t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
// DOM giả không nổi bọt: bấm nút của hộp là click của nền (hộp trên cùng còn mở) với target là nút
const hopTren = () => doc.querySelectorAll('.backdrop').filter((x) => !x.classList.contains('out')).at(-1);
const bamHop = (sel) => { const bd = hopTren(), n = [...bd.querySelectorAll('.modal-foot .btn')].find((x) => x.matches(sel)); bd.dispatchEvent(suKien('click', { target: n })); };
const sach = () => { doc.querySelectorAll('.backdrop, .drawer-wrap').forEach((x) => x.remove()); window.top = window; };
let M;
test.before(async () => { M = await import(path.join(G, 'ui/jig.js')); });

test('AC-470 JIG.task trả đúng kết quả fn; jigTasks() có một phần tử lúc chạy; fn ném thì sổ rỗng và lỗi được ném lại', async () => {
  sach();
  let giua = null, xong;
  const p = M.JIG.task('Approving 3 MRs', async () => { giua = window.jigTasks(); await new Promise((r) => { xong = r; }); return { ok: 7 }; }, { han: 90, nguon: 'GitLab' });
  await ngat();
  assert.equal(giua.length, 1); assert.deepEqual(Object.keys(giua[0]).sort(), ['chan', 'han', 'huyDuoc', 'id', 'luc', 'n', 'nguon', 'nhan', 'tong']);
  assert.deepEqual([giua[0].nhan, giua[0].nguon, giua[0].han, giua[0].huyDuoc, giua[0].chan], ['Approving 3 MRs', 'GitLab', 90, true, true]);
  assert.equal(window.jigTasks().length, 1);
  xong(); assert.deepEqual(await p, { ok: 7 }); assert.deepEqual(window.jigTasks(), []);
  await assert.rejects(M.JIG.task('Boom', async () => { assert.equal(window.jigTasks().length, 1); throw new Error('nổ'); }), /nổ/);
  assert.deepEqual(window.jigTasks(), [], 'fn ném (async) thì tác vụ vẫn rời sổ');
  await assert.rejects(M.JIG.task('Boom sync', () => { throw new Error('nổ ngay'); }), /nổ ngay/);
  assert.deepEqual(window.jigTasks(), [], 'fn ném đồng bộ cũng rời sổ');
  assert.equal(await M.JIG.task('Plain', () => 5), 5, 'fn không async vẫn trả kết quả');
});

test('AC-470 t.id khớp khuôn lõi ^[a-z0-9][a-z0-9-]{7,63}$ và ^[a-z0-9]{8,40}$; hai tác vụ hai id khác nhau', async () => {
  sach();
  const ids = [];
  for (let i = 0; i < 50; i++) await M.JIG.task('x', (t) => { ids.push(t.id); });
  for (const id of ids) { assert.match(id, /^[a-z0-9][a-z0-9-]{7,63}$/); assert.match(id, /^[a-z0-9]{8,40}$/); assert.equal(id.length, 16); }
  assert.equal(new Set(ids).size, ids.length);
  let a, b; let ra;
  const p = M.JIG.task('a', async (t) => { a = t.id; await M.JIG.task('b', (u) => { b = u.id; ra = window.jigTasks().map((x) => x.id); }); });
  await p; assert.notEqual(a, b); assert.deepEqual(ra, [a, b], 'hai tác vụ cùng lúc: jigTasks có cả hai, đúng id');
});

test('AC-470 t.post {du_an} mang X-Jig-Project và X-Jig-Task; t.get, t.fetch giữ header người gọi; layDa, guiDa của chung.js đi qua t.fetch', async () => {
  sach();
  const cau = cauGia({ tra: (g) => ({ ok: true, url: g.url }) }); window.fetch = cau.fetch;
  let id;
  await M.JIG.task('Write', async (t) => {
    id = t.id;
    assert.deepEqual(await t.post('/x', { a: 1 }, { du_an: 'pay' }), { ok: true, url: '/x' });
    await t.get('/y', { du_an: 'cfm' });
    await t.get('/z');
    await (await t.fetch('/f', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Jig-Project': 'tool' }, body: '{}' })).json();
    await (await t.fetch('/h', { headers: new Headers({ 'X-A': '1' }) })).json();
  });
  const g = (u) => cau.goi.find((x) => x.url === u).headers;
  assert.equal(g('/x')['x-jig-project'], 'pay'); assert.equal(g('/x')['x-jig-task'], id); assert.equal(g('/x')['content-type'], 'application/json');
  assert.deepEqual(cau.goi.find((x) => x.url === '/x').body, { a: 1 });
  assert.equal(g('/y')['x-jig-project'], 'cfm'); assert.equal(g('/y')['x-jig-task'], id);
  assert.equal(g('/z')['x-jig-task'], id); assert.ok(!('x-jig-project' in g('/z')), 'không du_an: để bọc fetch của chung.js thêm Project của trang');
  assert.deepEqual([g('/f')['x-jig-project'], g('/f')['x-jig-task'], g('/f')['content-type']], ['tool', id, 'application/json']);
  assert.deepEqual([g('/h')['x-a'], g('/h')['x-jig-task']], ['1', id], 'Headers: chép rồi thêm');
  // JIG.get/post gọi theo chữ ký cũ: không header tác vụ
  cau.goi.length = 0; await M.JIG.get('/cu'); await M.JIG.post('/cu2', {});
  assert.ok(!('x-jig-task' in cau.goi[0].headers) && !('x-jig-task' in cau.goi[1].headers));
  // ui/chung.js: lớp bọc fetch (FR-133) và layDa, guiDa, mã thật cắt từ tệp, chạy trong vm như trang /git (Project của trang cfm).
  // Có t: lời gọi mang tac_vu, lớp bọc trao cho t.fetch, t.fetch gọi lại lớp bọc (window.fetch của trang) rồi tới fetch gốc. Không t: như cũ.
  const src = fs.readFileSync(path.join(G, 'ui/chung.js'), 'utf8');
  const a = src.indexOf('const khungApp='), b = src.indexOf('\nconst lay=');
  const i = src.indexOf('const daDau='), j = src.indexOf('\n', src.indexOf('const guiDa='));
  assert.ok(a > 0 && b > a && i > b && j > i);
  const trang = [];
  const ctx = { fetch: (u, o) => { trang.push([u, o]); return cau.fetch(u, o); }, JSON, Headers, JIG_DU_AN: 'cfm', JIG_WS: '', location: { pathname: '/git' }, sessionStorage: { getItem: () => null } };
  ctx.window = ctx; ctx.top = ctx;
  vm.createContext(ctx); vm.runInContext(src.slice(a, b) + '\n' + src.slice(i, j) + '\nthis.layDa=layDa;this.guiDa=guiDa;', ctx);
  const fetchCu = window.fetch; window.fetch = ctx.fetch;  // t.fetch của jig.js gọi window.fetch của trang: lớp bọc
  try {
    cau.goi.length = 0;
    let soi = null;
    await M.JIG.task('Merge', async (t) => { id = t.id; soi = await ctx.guiDa('pay', '/gui', { b: 2 }, t); await ctx.layDa('pay', '/lay', t); await ctx.layDa('', '/lay2', t); });
    assert.deepEqual(soi, { ok: true, url: '/gui' });
    assert.deepEqual(trang.map((x) => x[0]), ['/gui', '/lay', '/lay2'], 'mỗi lời gọi tới fetch gốc đúng một lần');
    assert.ok(trang.every(([, o]) => !('tac_vu' in o)), 'tac_vu không lọt xuống fetch gốc');
    for (const u of ['/gui', '/lay']) assert.deepEqual([g(u)['x-jig-task'], g(u)['x-jig-project']], [id, 'pay'], u);
    assert.deepEqual([g('/lay2')['x-jig-task'], g('/lay2')['x-jig-project']], [id, 'cfm'], 'không ma: lớp bọc gắn Project của trang');
    assert.deepEqual(cau.goi.find((x) => x.url === '/gui').body, { b: 2 });
    trang.length = 0; await ctx.guiDa('pay', '/gui2', {}); assert.deepEqual(trang.map((x) => x[0]), ['/gui2'], 'không t: như cũ');
    assert.ok(!('x-jig-task' in g('/gui2'))); assert.equal(g('/gui2')['x-jig-project'], 'pay');
  } finally { window.fetch = fetchCu; }
});

test('AC-470 abort: t.fetch không reject mà trả Response JSON có huy; t.post trả huy, khong_ro, loi (câu Q-L2); JIG.post bị abort không trả «Jig cannot be reached.»', async (t) => {
  sach(); dongHo(t);
  const cau = cauGia({ khongTra: true }); window.fetch = cau.fetch;
  const kq = {};
  const p = M.JIG.task('Merging', async (k) => {
    const a = k.fetch('/f', { method: 'POST', body: '{}' }), b = k.post('/p', {}), c = k.get('/g'), d = k.fetch('/fg');
    const e = M.JIG.post('/jp', {}, { signal: k.signal, nguon: 'Jenkins' }), f = M.JIG.get('/jg', { signal: k.signal });
    await ngat(); assert.equal(cau.cho().length, 6);
    window.jigTaskHuy(k.id);
    const r = await a; kq.fs = r.status; kq.f = await r.json(); kq.fg = await (await d).json();
    kq.p = await b; kq.g = await c; kq.jp = await e; kq.jg = await f; kq.huy = k.huy;
    return kq.p;
  }, { nguon: 'GitLab' });
  const r = await p;
  assert.equal(kq.fs, 200); assert.equal(kq.f.huy, true); assert.equal(kq.f.khong_ro, true); assert.deepEqual(kq.fg, { huy: true, kieu: 'huy', loi: 'Cancelled.' });
  assert.deepEqual(kq.p, { huy: true, kieu: 'huy', khong_ro: true, loi: 'Cancelled. Jig stopped waiting, but GitLab may already have done it. Check GitLab before trying again.' });
  assert.deepEqual(kq.g, { huy: true, kieu: 'huy', loi: 'Cancelled.' }); assert.deepEqual(kq.jg, { huy: true, kieu: 'huy', loi: 'Cancelled.' });
  assert.equal(kq.jp.huy, true); assert.notEqual(kq.jp.loi, 'Jig cannot be reached.'); assert.match(kq.jp.loi, /Jenkins may already have done it/);
  assert.equal(kq.huy, true); assert.equal(r.huy, true); assert.deepEqual(window.jigTasks(), []);
  // lỗi mạng khác (không phải abort) vẫn như cũ: get/post → «Jig cannot be reached.», t.fetch ném như fetch
  window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
  await M.JIG.task('Net', async (k) => {
    assert.deepEqual(await k.post('/x', {}), { loi: 'Jig cannot be reached.' }); assert.deepEqual(await k.get('/x'), { loi: 'Jig cannot be reached.' });
    await assert.rejects(k.fetch('/x'), /Failed to fetch/);
  });
  // abort lúc đang đọc thân: json() của Response từ t.fetch trả kết quả huỷ, không ném
  const ctl = []; window.fetch = (u, o) => Promise.resolve({ status: 200, json: () => new Promise((a, b) => ctl.push(() => { const e = new Error('x'); e.name = 'AbortError'; b(e); })), text: () => Promise.resolve('') });
  await M.JIG.task('Body', async (k) => { const res = await k.fetch('/b'); const j = res.json(); window.jigTaskHuy(k.id); ctl[0](); assert.deepEqual(await j, { huy: true, kieu: 'huy', loi: 'Cancelled.' }); });
});

test('AC-470 jigDangDo có «<nhãn> (still running)» khi tác vụ chạy, nối sau busy() của màn; chan:false thì không có; mặc định có cả khi chưa mount', async () => {
  sach();
  assert.equal(typeof window.jigDangDo, 'function'); assert.equal(window.jigDangDo(), '');
  let ban = '';
  M.JIG.screen('git', { render() {}, busy: () => ban });
  let mo; const cho = new Promise((r) => { mo = r; });
  const p = M.JIG.task('Approving 3 MRs', () => cho);
  const q = M.JIG.task('Waiting for the browser sign-in', () => cho, { chan: false });
  await ngat();
  assert.equal(window.jigTasks().length, 2, 'chan:false vẫn lên rail');
  assert.equal(window.jigDangDo(), 'Approving 3 MRs (still running)');
  ban = 'a draft MR comment'; assert.equal(window.jigDangDo(), 'a draft MR comment; Approving 3 MRs (still running)');
  M.JIG.screen('git', { render() {}, busy: () => { throw new Error('x'); } });
  assert.equal(window.jigDangDo(), 'Approving 3 MRs (still running)', 'busy() ném thì vẫn còn tác vụ');
  mo(); await p; await q; assert.equal(window.jigDangDo(), '');
});

test('AC-470 V5: khung SSH có jigDangDo() khác rỗng thì đổi Project không hỏi; khung API thì hỏi, chữ «discards unsaved or running work»', async () => {
  const { mo, W1, W2 } = require('./ws_nap.cjs');
  const vao = () => mo({ ds: [W1, W2], dang: W2.ma, du_an: 'pay', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'pay' }, app: ['cuaSoWs', 'baoMac'], confirm: () => false });
  const s = await vao(); s.f('ssh').doi = 'Running a command (still running)';
  assert.equal(await s.ctx.jigDoiDa('tool'), true); assert.deepEqual(s.S.hoi, [], 'SSH không nằm trong khungDs(): không hỏi');
  const a = await vao(); a.moKhung('ap'); a.f('ap').doi = 'Sending request (still running)';
  assert.equal(await a.ctx.jigDoiDa('tool'), false);
  assert.deepEqual(a.S.hoi, ['Switching project discards unsaved or running work: Sending request (still running). Switch anyway?']);
  assert.match(fs.readFileSync(path.join(G, 'ui/chung.js'), 'utf8'), /confirm\('Switching project discards unsaved or running work: '/);
});

test('AC-470 V8: fn mở JIG.confirm 10 s rồi t.post 2 s: lúc hộp mở jigTasks() rỗng; sau đó tuổi tác vụ < 8 s', async (t) => {
  sach(); dongHo(t);
  const cau = cauGia({ tre: 2000 }); window.fetch = cau.fetch;
  const tuoi = () => { const x = window.jigTasks()[0]; return x ? Date.now() - x.luc : null; };
  const p = M.JIG.task('Triggering 4 builds', async (k) => {
    const ok = await M.JIG.confirm({ title: 'Trigger?', confirm: 'Trigger' });
    return ok && k.post('/jenkins/chay', {});
  }, { nguon: 'Jenkins' });
  await ngat();
  assert.equal(window.jigTasks().length, 0, 'hộp mở ngay lúc khai: ẩn');
  await buoc(t, 10000, 500);
  assert.deepEqual(window.jigTasks(), [], 'hộp mở 10 s: không có tác vụ nào hiện');
  bamHop('.primary'); await ngat();
  assert.equal(window.jigTasks().length, 1); assert.ok(tuoi() < 1000, 'đồng hồ không tính 10 s hộp mở: ' + tuoi());
  await buoc(t, 1900); assert.ok(tuoi() >= 1800 && tuoi() < 8000, 'tuổi ' + tuoi());
  await buoc(t, 200); assert.deepEqual(await p, { ok: true }); assert.deepEqual(window.jigTasks(), []);
});

test('AC-470 Q-S7: tác vụ khai trong JIG.modal đang mở vẫn hiện, vẫn đếm; confirm đè lên modal thì ẩn, đóng confirm thì hiện lại, không tính thời gian bị đè', async (t) => {
  sach(); dongHo(t);
  const hop = M.JIG.modal({ title: 'Find projects', actions: [{ label: 'Close', value: null }] }); await ngat();
  let mo; const p = M.JIG.task('Finding projects', () => new Promise((r) => { mo = r; }), { nguon: 'GitLab' });
  await ngat();
  const tuoi = () => { const x = window.jigTasks()[0]; return x ? Date.now() - x.luc : null; };
  await buoc(t, 3000, 500);
  assert.equal(window.jigTasks().length, 1, 'trong modal: vẫn hiện'); assert.equal(tuoi(), 3000);
  const c = M.JIG.confirm({ title: 'Code?', confirm: 'OK' }); await ngat();
  assert.deepEqual(window.jigTasks(), [], 'confirm đè lên: ẩn');
  await buoc(t, 5000, 500);
  bamHop('.primary'); await c; await ngat();
  assert.equal(window.jigTasks().length, 1, 'confirm đóng: hiện lại'); assert.equal(tuoi(), 3000, '5 s bị đè không tính');
  await buoc(t, 1000); assert.equal(tuoi(), 4000);
  mo(); await p; bamHop('.btn'); await hop;
});

test('AC-470 JIG.poller có run kéo 3 s: jigTasks() rỗng suốt 3 s (poll không khai tác vụ)', async (t) => {
  sach(); dongHo(t);
  const host = doc.createElement('div'); host.innerHTML = String(M.JIG.liveChip('x')); doc.body.append(host); host.getClientRects = () => [1];
  let dang = false; const p = M.JIG.poller(host, 10, async () => { dang = true; await new Promise((r) => setTimeout(r, 3000)); dang = false; });
  p.now(); await ngat(); assert.ok(dang);
  for (let i = 0; i < 30; i++) { await buoc(t, 100); assert.deepEqual(window.jigTasks(), []); }
  assert.ok(!dang); p.stop(); host.remove();
});

test('AC-470 shell nhận jigTaskDoi mỗi lần sổ đổi (khai, tien, hộp, xong); pagehide xoá sổ và báo shell sổ rỗng', async () => {
  sach();
  const bao = []; const shell = { jigTaskDoi: (w) => bao.push(w.jigTasks()), jigNen() {} };
  window.top = shell;
  let mo; const p = M.JIG.task('Approving 3 MRs', async (k) => { k.tien(1, 3); await new Promise((r) => { mo = r; }); });
  await ngat();
  assert.equal(bao.length, 2); assert.deepEqual([bao[1][0].n, bao[1][0].tong], [1, 3]);
  const c = M.JIG.confirm({ title: 'x' }); await ngat(); assert.deepEqual(bao.at(-1), [], 'hộp đè: báo sổ ẩn');
  bamHop('.ghost'); await c; await ngat(); assert.equal(bao.at(-1).length, 1);
  const n = bao.length;
  (nghe.pagehide || []).forEach((f) => f({ type: 'pagehide' }));
  assert.equal(bao.length, n + 1); assert.deepEqual(bao.at(-1), [], 'pagehide: shell nhận sổ rỗng'); assert.deepEqual(window.jigTasks(), []);
  mo(); await p; window.top = window;
});

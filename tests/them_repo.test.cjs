// AC-553 (FR-291): hộp dùng chung JIG.addRepo của ui/jig.js chạy trên DOM giả (tests/dom_gia.cjs), fetch giả ghi đường, thân, header;
// shell giả (window.top) có workspace hai Project và ba khung: Argo (khung gọi), Jenkins (đang bận), GitLab (rảnh), Secrets (chưa nạp).
// Không trình duyệt, không cầu. e2e thật trên Mac: tests/e2e_them_repo_wk.sh.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { taoDom, suKien, Phan } = require('./dom_gia.cjs');

const G = path.join(__dirname, '..');
const nghe = {};
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete';
doc.hidden = false;
const kho = {};
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1180, innerHeight: 760, location: { hash: '#argo', reload() {} },
  history: { replaceState() {} }, navigator: {}, console: { error() {} }, JIG_DU_AN: 'pay',
};

// ── shell giả ──
const topDoc = taoDom({ tuTao: false });
const khung = (k, w, chuaNap) => { const d = new Phan('div', topDoc); d.id = k + '-khung'; const f = new Phan('iframe', topDoc); f.contentWindow = w; if (chuaNap) f.setAttribute('data-src', '/x'); d.append(f); topDoc.body.append(d); };
khung('ar', window);                                                // khung gọi
khung('jk', { jigDangDo: () => 'Trigger build (still running)' }); // bận
khung('gt', { jigDangDo: () => '' });                             // rảnh
khung('sm', { jigDangDo: () => '' }, true);                       // chưa nạp
const TEN = { pay: 'Pay Core', tool: 'Tooling' };
const napLai = [];
let ws = { ma: 'w1', ten: 'Payments', du_an: ['pay', 'tool'] };
window.top = { document: topDoc, jigWs: () => ws, jigTenDa: (m) => TEN[m] || m, jigDuAn: () => 'pay', jigNapLai: (ds) => napLai.push(ds), jigNen() {}, jigTaskDoi() {} };

// ── cầu giả ──
const goi = [];
const tra = {};
const thuong = (h) => Object.fromEntries(Object.entries(h || {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
const loiHuy = () => { const e = new Error('aborted'); e.name = 'AbortError'; return e; };
window.fetch = (url, k = {}) => {
  const g = { url, duong: String(url).split('?')[0], method: k.method || 'GET', headers: thuong(k.headers), body: k.body ? JSON.parse(k.body) : null, keepalive: !!k.keepalive };
  goi.push(g);
  const f = tra[g.duong];
  const v = typeof f === 'function' ? f(g) : f !== undefined ? f : g.duong === '/du-an/tim/tien-do' ? { cho: true } : { ok: true };
  return new Promise((res, rej) => {
    if (k.signal) { if (k.signal.aborted) return rej(loiHuy()); k.signal.addEventListener('abort', () => rej(loiHuy())); }
    Promise.resolve(v).then((x) => res({ ok: true, status: 200, json: async () => x }));
  });
};
const cho = () => { let r; const p = new Promise((x) => { r = x; }); p.tra = r; return p; }; // trả lời treo tới khi p.tra(v)

const phim = (key) => (nghe.keydown || []).slice().forEach((f) => f(suKien('keydown', { key })));
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const hop = () => doc.querySelectorAll('.backdrop').filter((x) => !x.classList.contains('out')).pop() || null;
const cua = (d) => goi.filter((g) => g.duong === d);
const HANG = (them = {}) => ({
  hang: [
    { repo: 'order-api', nhom: 'svc', jenkins: 'AEH/other/{env}/order-api', gitlab: 'g/other/order-api', bang_chung: 'ten', envs: ['SIT', 'QA'], trong: false, env_moi: ['QA'], ...them },
    { repo: 'ledger', nhom: 'svc', jenkins: 'AEH/pay/{env}/ledger', gitlab: 'g/pay/ledger', bang_chung: 'link', envs: ['SIT'], trong: true, env_moi: [] },
  ],
  gitlab_nhom: 'g/other', dang_quet: false,
});

let M;
test.before(async () => { M = await import(path.join(G, 'ui/jig.js')); M.JIG.TOAST_MS = 5; });
test.beforeEach(() => { goi.length = 0; napLai.length = 0; for (const k of Object.keys(tra)) delete tra[k]; ws = { ma: 'w1', ten: 'Payments', du_an: ['pay', 'tool'] }; doc.querySelectorAll('.toast').forEach((x) => x.remove()); });

// Mở hộp, chờ dựng. → { p, bd, q, nut(tên) }
const mo = async (o = { repo: 'order-api', ma: 'pay' }) => {
  const p = M.JIG.addRepo(o); await ngat();
  const bd = hop(), q = (s) => bd.querySelector(s);
  return { p, bd, q, find: q('[data-ar-find]'), add: q('[data-ar-add]'), huy: q('[data-ar-huy]'), inp: q('[data-ar-repo]'), sel: q('[data-ar-dich]') };
};
const doiDich = (h, ma) => { h.sel.value = ma; h.sel.onchange(); };

test('AC-553 Add gửi repos = repo đã chọn cộng dòng đã trong Project, ma và X-Jig-Project = Project đích (khác Project của trang); trả {ok, ma, repo, so}', async () => {
  tra['/du-an/tim'] = HANG(); tra['/du-an/cap-nhat'] = { ok: true, so: 4 };
  const h = await mo();
  doiDich(h, 'tool');
  h.find.click(); await ngat();
  const tim = cua('/du-an/tim');
  assert.equal(tim.length, 1);
  assert.deepStrictEqual({ link: tim[0].body.link, ma: tim[0].body.ma }, { link: 'order-api', ma: 'tool' });
  assert.equal(tim[0].headers['x-jig-project'], 'tool', 'Find mang header Project đích');
  assert.match(tim[0].body.luot, /^[a-z0-9]{16}$/);
  assert.ok(tim[0].headers['x-jig-task'], 'Find là một tác vụ (JIG.task)');
  assert.equal(h.add.disabled, false);
  h.add.click(); await ngat();
  const cn = cua('/du-an/cap-nhat');
  assert.equal(cn.length, 1);
  assert.deepStrictEqual(cn[0].body, { repos: ['order-api', 'ledger'], ma: 'tool' });
  assert.equal(cn[0].headers['x-jig-project'], 'tool');
  assert.deepStrictEqual(await h.p, { ok: true, ma: 'tool', repo: 'order-api', gitlab: 'g/other/order-api', so: 4 });
});

test('AC-553 danh sách Project đích chỉ gồm Project của workspace cửa sổ; ma ngoài workspace không được chọn; All projects chỉ có ma', async () => {
  let h = await mo({ repo: 'x', ma: 'zzz' });
  assert.deepStrictEqual(h.sel.querySelectorAll('option').map((x) => x.getAttribute('value')), ['pay', 'tool']);
  assert.deepStrictEqual(h.sel.querySelectorAll('option').map((x) => x.textContent), ['Pay Core', 'Tooling']);
  assert.equal(h.sel.value, 'pay', 'ma ngoài workspace: chọn Project đầu của workspace');
  h.huy.click(); await h.p;
  h = await mo({ repo: 'x', ma: 'tool' });
  assert.equal(h.sel.value, 'tool');
  h.huy.click(); await h.p;
  ws = { ma: '', ten: 'All projects', du_an: [] };
  h = await mo({ repo: 'x', ma: 'pay' });
  assert.deepStrictEqual(h.sel.querySelectorAll('option').map((x) => x.getAttribute('value')), ['pay']);
  assert.equal(h.sel.disabled, true);
  h.huy.click(); await h.p;
});

test('AC-553 Add tắt khi đang Find, khi dòng không có job Jenkins, khi repo đã trong Project, khi sửa tên sau Find; bấm cũng không gửi', async () => {
  const p = cho(); tra['/du-an/tim'] = () => p;
  const h = await mo();
  assert.equal(h.add.disabled, true, 'chưa Find');
  h.find.click(); await ngat();
  assert.equal(h.add.disabled, true, 'đang Find');
  assert.match(h.q('[data-ar-why]').textContent, /Wait for the search/);
  h.add.click(); await ngat();
  p.tra(HANG({ jenkins: '' })); await ngat();
  assert.equal(h.add.disabled, true, 'không có job');
  assert.match(h.q('[data-ar-why]').textContent, /No Jenkins job found/);
  tra['/du-an/tim'] = HANG({ trong: true }); h.find.click(); await ngat();
  assert.equal(h.add.disabled, true, 'đã trong Project');
  assert.match(h.q('[data-ar-why]').textContent, /Already in Pay Core/);
  tra['/du-an/tim'] = HANG(); h.find.click(); await ngat();
  assert.equal(h.add.disabled, false);
  h.inp.value = 'order-apix'; h.inp.oninput(); await ngat();
  assert.equal(h.add.disabled, true, 'sửa tên: kết quả cũ bỏ');
  h.add.click(); await ngat();
  assert.equal(cua('/du-an/cap-nhat').length, 0);
  h.huy.click(); assert.deepStrictEqual(await h.p, { huy: true });
});

test('AC-553 Cancel, Esc, bấm nền, pagehide lúc đang Find gửi /du-an/tim/huy đúng luot (header Project đích) rồi trả {huy:true}', async () => {
  for (const cach of ['cancel', 'esc', 'nen', 'doiDich']) {
    goi.length = 0;
    tra['/du-an/tim'] = () => cho();
    const h = await mo();
    h.find.click(); await ngat();
    const luot = cua('/du-an/tim')[0].body.luot;
    if (cach === 'cancel') h.huy.click();
    else if (cach === 'esc') phim('Escape');
    else if (cach === 'nen') h.bd.dispatchEvent(suKien('click', { target: h.bd }));
    else { doiDich(h, 'tool'); await ngat(); assert.deepStrictEqual(cua('/du-an/tim/huy').map((g) => g.body.luot), [luot], 'đổi Project đích lúc Find: huỷ lượt cũ'); h.huy.click(); }
    const kq = await h.p; await ngat();
    assert.deepStrictEqual(kq, { huy: true }, cach);
    const huy = cua('/du-an/tim/huy');
    assert.deepStrictEqual(huy.map((g) => g.body.luot), [luot], cach + ': một lần huỷ, đúng luot');
    assert.equal(huy[0].headers['x-jig-project'], 'pay', cach);
    assert.equal(cua('/du-an/cap-nhat').length, 0);
  }
  goi.length = 0;
  tra['/du-an/tim'] = () => cho();
  const h = await mo();
  h.find.click(); await ngat();
  const luot = cua('/du-an/tim')[0].body.luot;
  (nghe.pagehide || []).slice().forEach((f) => f(suKien('pagehide')));
  const huy = cua('/du-an/tim/huy');
  assert.equal(huy.length, 1); assert.equal(huy[0].body.luot, luot); assert.equal(huy[0].keepalive, true, 'pagehide: fetch keepalive');
  h.huy.click(); await h.p;
});

test('AC-553 nhieu: hiện ứng viên của cầu (bỏ link không https://, ≤ 10), chọn một thì Find lại bằng link của nó rồi Add được', async () => {
  tra['/du-an/tim'] = (g) => (g.body.link === 'dup'
    ? { loi: 'More than one GitLab repo is named dup. Pick one.', nhieu: true, con: true, ung_vien: [{ gitlab: 'g/a/dup', link: 'https://gl.x/g/a/dup' }, { gitlab: 'g/b/dup', link: 'https://gl.x/g/b/dup' }, { gitlab: 'g/c/dup', link: 'javascript:alert(1)' }] }
    : HANG({ repo: 'dup', gitlab: 'g/b/dup' }));
  const h = await mo({ repo: 'dup', ma: 'pay' });
  h.find.click(); await ngat();
  const c = h.q('[data-ar-res]').querySelectorAll('[data-ar-cand]');
  assert.deepStrictEqual(c.map((x) => x.textContent), ['g/a/dup', 'g/b/dup']);
  assert.match(h.q('[data-ar-res]').textContent, /More than one GitLab repo is named dup/);
  assert.match(h.q('[data-ar-res]').textContent, /Only the first 10/);
  assert.equal(h.add.disabled, true);
  c[1].click(); await ngat();
  const tim = cua('/du-an/tim');
  assert.equal(tim.length, 2); assert.equal(tim[1].body.link, 'https://gl.x/g/b/dup'); assert.equal(tim[1].headers['x-jig-project'], 'pay');
  assert.equal(h.add.disabled, false);
  h.huy.click(); await h.p;
});

test('AC-553 cầu từ chối Add (FR-134 việc dở): câu của cầu hiện trong hộp, không toast ok, không nạp khung; đóng thì trả {loi, cau}', async () => {
  const cau = { loi: 'Pay Core has a job running (Trigger build). Wait for it to finish.' };
  tra['/du-an/tim'] = HANG(); tra['/du-an/cap-nhat'] = cau;
  const h = await mo();
  h.find.click(); await ngat();
  h.add.click(); await ngat();
  assert.ok(hop() === h.bd, 'hộp vẫn mở');
  assert.match(h.q('[data-ar-res] .callout.err').textContent, /has a job running/);
  assert.equal(doc.querySelectorAll('.toast').length, 0);
  assert.equal(napLai.length, 0);
  phim('Escape');
  assert.deepStrictEqual(await h.p, { loi: cau.loi, cau });
});

test('AC-553 Add xong: toast có tên repo và Project, jigNapLai chỉ nhận khung đã nạp, không bận, không phải khung gọi (gt)', async () => {
  tra['/du-an/tim'] = HANG(); tra['/du-an/cap-nhat'] = { ok: true, so: 3 };
  const h = await mo();
  h.find.click(); await ngat();
  h.add.click(); await ngat();
  await h.p;
  assert.deepStrictEqual(napLai, [['gt']], 'không ar (khung gọi), không jk (bận), không sm (chưa nạp), không cd');
  const t = doc.querySelectorAll('.toast').pop();
  assert.match(t.textContent, /order-api added to Pay Core/);
  // Đóng hộp (Esc) lúc đang ghi: vẫn chờ kết quả ghi, ok thì nạp khung và trả ok
  napLai.length = 0; const p = cho(); tra['/du-an/cap-nhat'] = () => p;
  const h2 = await mo();
  h2.find.click(); await ngat();
  h2.add.click(); await ngat();
  assert.equal(h2.huy.disabled, true, 'đang ghi: Cancel tắt');
  phim('Escape'); await ngat();
  p.tra({ ok: true, so: 5 });
  assert.deepStrictEqual(await h2.p, { ok: true, ma: 'pay', repo: 'order-api', gitlab: 'g/other/order-api', so: 5 });
  assert.deepStrictEqual(napLai, [['gt']]);
  // Ngoài shell: không nạp gì, không lỗi
  const top0 = window.top; window.top = window;
  try {
    const h3 = await mo(); h3.find.click(); await ngat(); h3.add.click(); await ngat();
    assert.equal((await h3.p).ok, true);
  } finally { window.top = top0; }
});

test('AC-553 gọi hai lần lúc hộp mở: một .backdrop, cùng promise; đóng rồi mở lại được', async () => {
  const a = M.JIG.addRepo({ repo: 'x', ma: 'pay' }); await ngat();
  const b = M.JIG.addRepo({ repo: 'y', ma: 'tool' }); await ngat();
  assert.strictEqual(a, b);
  assert.equal(doc.querySelectorAll('.backdrop').filter((x) => !x.classList.contains('out')).length, 1);
  assert.equal(hop().querySelector('[data-ar-repo]').value, 'x');
  phim('Escape'); assert.deepStrictEqual(await a, { huy: true });
  const c = M.JIG.addRepo({ repo: 'z' }); await ngat();
  assert.notStrictEqual(c, a);
  phim('Escape'); await c;
});

test('AC-553 chữ của cầu và của bên gọi được escape: tên, đường GitLab, câu lỗi có thẻ không thành phần tử', async () => {
  const x = '<img src=x onerror=alert(1)>';
  tra['/du-an/tim'] = (g) => (g.body.link === 'a' ? { loi: 'GitLab has no repo named ' + x } : HANG({ repo: x, gitlab: x, jenkins: x, envs: [x], env_moi: [x] }));
  const h = await mo({ repo: x, ung_vien: [x], ma: 'pay', app: x, env: 'sit', anh: [x] });
  assert.equal(h.bd.querySelectorAll('img').length, 0);
  assert.equal(h.inp.value, x);
  h.find.click(); await ngat();
  assert.equal(h.bd.querySelectorAll('img').length, 0);
  assert.ok(h.q('[data-ar-res]').textContent.includes(x));
  h.inp.value = 'a'; h.inp.oninput(); h.find.click(); await ngat();
  assert.equal(h.bd.querySelectorAll('img').length, 0);
  assert.ok(h.q('.callout.err').textContent.includes(x));
  h.huy.click(); await h.p;
});

test('AC-553 tiến độ thật từ /du-an/tim/tien-do (giây, env xong, product lines), không phần trăm', async (t) => {
  const p = cho(); tra['/du-an/tim'] = () => p;
  tra['/du-an/tim/tien-do'] = { giay: 7, repos: 1, env: { SIT: { thay: 1 }, UAT: { dang: true } }, rong: { xong: 2, tong: 5, repo: 1 } };
  const h = await mo();
  h.find.click(); await ngat();
  await new Promise((r) => setTimeout(r, 1100)); await ngat();
  const tien = cua('/du-an/tim/tien-do');
  assert.ok(tien.length >= 1); assert.equal(tien[0].url, '/du-an/tim/tien-do?luot=' + cua('/du-an/tim')[0].body.luot);
  const s = h.q('[data-ar-prog]').textContent;
  assert.match(s, /Reading Jenkins \(SIT done\)/); assert.match(s, /all product lines: 2\/5/); assert.match(s, /7 s/); assert.ok(!s.includes('%'));
  p.tra(HANG()); await ngat();
  assert.equal(h.q('[data-ar-prog]').textContent, '');
  h.huy.click(); await h.p;
});

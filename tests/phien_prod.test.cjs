// FR-101 (decision 23/11): PROD session in the pages. Real chung.js on the fake DOM in vm, fake bridge: chip, write lock on PROD,
// Sign in to PROD… in the write dialog (focus goes to the PROD box), refusal from the bridge (can_phien_prod), idle return to the lowest env.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom } = require('./dom_gia.cjs');
const doc_ = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ngat = async (n = 4) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };
const HET = 'PROD session ended. Sign in again to continue.';
const CAN = 'Production needs its own sign-in. Use Sign in to PROD…';

const S_loi = (t, m) => { t.S.loiTra = m; };
async function mo({ ops = true, env = 'prod', phien = null, midnight = false } = {}) {
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = '<nav id="du-an-tabs" class="j-tabs"><button class="j-kn">All connected</button></nav><nav class="nav"><button data-man="a">A</button></nav>'
    + '<select id="env"><option value="sit">sit</option><option value="uat">uat</option><option value="prod">prod</option></select>'
    + '<form id="f" class="j-hoi"><label>Environment name<input class="j-o" id="go"></label><label>Confirmation code<input class="j-o" id="ma" type="password" data-ma></label>'
    + '<button class="j-nut j-nut--nguy" id="nut">Push to AWS</button><button type="button" class="j-nut j-nut--phu" id="huy">Cancel</button><p class="goi" id="loi"></p></form>';
  // AC-329: a Midnight page shows the refusal nowhere; only the page's JIG.toast (fake: same contract as ui/jig.js, AC-331) may show it
  if (midnight) doc.body.innerHTML = '<nav id="du-an-tabs" class="j-tabs"><button class="j-kn">All connected</button></nav>'
    + '<select id="env"><option value="sit">sit</option><option value="prod">prod</option></select><main id="view"><p>Applications</p></main>';
  const now = { t: Date.now() };
  class D extends Date { static now() { return now.t; } }
  const S = { co: false, da: false, den: 0, luc: '', vai_ops: ops, dang: false, loi: '', ve_thap: false, nghi_phut: 15, ...(phien || {}) }, goi = [];
  const tra = (u, o) => {
    if (o && o.method === 'POST') goi.push(u);
    if (u === '/phien-prod/dang-nhap') { Object.assign(S, { co: true, da: true, den: Math.floor(now.t / 1000) + 3600, luc: '15:00' }); return { ok: true, dang: true }; }
    if (u === '/phien-prod/dang-xuat') { Object.assign(S, { co: false, den: 0 }); return { ...S }; }
    if (u === '/phien-prod') return { ...S };
    if (u === '/sm/luu') return { loi: S.loiTra || (S.da ? HET : CAN), can_phien_prod: true };
    if (u === '/ma/nho') return { nho: false, den: 0, luc: '' };
    if (u === '/vai') return { khoa_prod: !ops, chi_doc_secret: false };
    return {};
  };
  const res = (k) => ({ ok: true, status: 200, json: async () => k, clone() { return this; } });
  const ctx = {
    document: doc, console, Date: D, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u, o) => res(tra(u, o)),
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => env, setItem() {} }, location: { hash: '', reload() {} }, confirm: () => true, alert() {},
    Event: class { constructor(t) { this.type = t; } }, addEventListener: () => {},
  };
  ctx.window = ctx; ctx.self = ctx;
  const toasts = [];
  if (midnight) ctx.JIG = {
    esc: (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    toast: (msg, type, o) => { const t = doc.createElement('div'); t.className = 'toast'; t.innerHTML = '<span>' + msg + '</span>'; t.dataset.type = type; t.act = o && o.action; t.dong = () => t.remove(); let box = doc.querySelector('.toasts'); if (!box) { box = doc.createElement('div'); box.className = 'toasts'; doc.body.append(box); } box.append(t); toasts.push({ msg, type, o }); return t; },
  };
  const bao = [];
  ctx.top = { baoNho: (t) => bao.push(t), document: { querySelectorAll: () => [] } };
  vm.createContext(ctx);
  vm.runInContext(doc_('ui/chung.js') + "\nlamThanhEnv([$('#env')],[],null);", ctx);
  await ngat();
  const $ = (s) => doc.querySelector(s);
  return { doc, $, S, ctx, now, goi, bao, toasts, nap: async () => { await ctx.ppLay(); await ngat(); } };
}

test('FR-101 DevOps on PROD without a session: write button locked, typed text kept, line with Sign in to PROD…', async () => {
  const t = await mo();
  t.$('#go').value = 'PRO';
  t.ctx.ppVe();
  assert.equal(t.$('#nut').disabled, true);
  assert.equal(t.$('#huy').disabled, false, 'Cancel stays usable');
  const b = t.$('#f').querySelector('.pp-bao');
  assert.ok(b, 'line in the dialog');
  assert.equal(b.firstChild.textContent, CAN);
  assert.equal(b.querySelector('button').textContent, 'Sign in to PROD…');
  assert.equal(t.$('#go').value, 'PRO');
  assert.equal(t.$('#pp-chip'), null, 'no chip without a session');
});

test('FR-101 lock only on PROD: other env unlocks and restores the button', async () => {
  const t = await mo();
  assert.equal(t.$('#nut').disabled, true);
  t.ctx.chonEnvTay('uat');
  t.ctx.ppVe();
  assert.equal(t.$('#nut').disabled, false);
  assert.equal(t.$('#f').querySelector('.pp-bao'), null);
});

test('FR-101 roles that do not write PROD: no session lock here (role lock stays elsewhere)', async () => {
  const t = await mo({ ops: false });
  t.ctx.ppVe();
  assert.equal(t.$('#nut').disabled, false);
  assert.equal(t.$('#f').querySelector('.pp-bao'), null);
});

test('FR-101 chip PROD session · n min left; 10 min or less turns yellow with renew', async () => {
  const t = await mo();
  Object.assign(t.S, { co: true, da: true, den: Math.floor(t.now.t / 1000) + 50 * 60, luc: '14:50' });
  await t.nap();
  const c = t.$('#pp-chip');
  assert.equal(c.textContent, 'PROD session · 50 min left');
  assert.ok(c.classList.contains('j-hieu--nang'));
  assert.equal(t.$('#du-an-tabs').children.indexOf(c), t.$('#du-an-tabs').children.indexOf(t.$('.j-kn')) - 1, 'chip sits before Connections');
  assert.equal(t.$('#nut').disabled, false, 'session open: PROD writes unlocked');
  t.now.t += 41 * 60 * 1000;
  t.ctx.ppVe();
  assert.equal(c.textContent, 'PROD session · 9 min left · renew');
  assert.ok(c.classList.contains('j-hieu--vua'));
});

test('FR-101 session ends: writes lock at once, dialog says PROD session ended, typed text kept, chip goes', async () => {
  const t = await mo({ phien: { co: true, da: true, luc: '14:00' } });
  t.S.den = Math.floor(t.now.t / 1000) + 120;
  await t.nap();
  t.$('#go').value = 'PROD';
  assert.equal(t.$('#nut').disabled, false);
  t.now.t += 3 * 60 * 1000;
  t.ctx.ppVe();
  assert.equal(t.$('#nut').disabled, true);
  assert.equal(t.$('#f').querySelector('.pp-bao').firstChild.textContent, HET);
  assert.equal(t.$('#go').value, 'PROD');
  assert.equal(t.$('#pp-chip'), null);
});

test('FR-101 Sign in to PROD… in the dialog: one bridge step, stays in the dialog, focus on the PROD box', async () => {
  const t = await mo();
  t.$('#go').value = 'PR';
  t.$('#f').querySelector('.pp-bao').querySelector('button').click();
  await ngat(6);
  assert.deepEqual(t.goi, ['/phien-prod/dang-nhap']);
  assert.equal(t.$('#nut').disabled, false);
  assert.equal(t.$('#f').querySelector('.pp-bao'), null);
  assert.equal(t.doc.activeElement, t.$('#go'));
  assert.equal(t.$('#go').value, 'PR');
  assert.match(t.bao.join(' '), /Signed in to PROD until 15:00/);
  assert.equal(t.$('#pp-chip').textContent, 'PROD session · 60 min left');
});

test('FR-101 bridge refuses with can_phien_prod: Sign in to PROD… appears next to the refusal', async () => {
  const t = await mo({ env: 'sit' });
  const k = await (await t.ctx.fetch('/sm/luu', { method: 'POST', headers: {}, body: '{}' })).json();
  t.$('#loi').textContent = k.loi;
  await ngat();
  const n = t.$('#loi').nextElementSibling;
  assert.ok(n && n.classList.contains('pp-nut'), 'button after the refusal');
  assert.equal(n.textContent, 'Sign in to PROD…');
  n.click();
  await ngat(6);
  assert.ok(t.goi.includes('/phien-prod/dang-nhap'));
});

test('AC-329 Midnight: 3 POST at once refused with can_phien_prod give exactly one err toast with Sign in to PROD…', async () => {
  const t = await mo({ midnight: true, phien: { da: true } });
  S_loi(t, 'PROD <session> ended.');
  await Promise.all([1, 2, 3].map(() => t.ctx.fetch('/sm/luu', { method: 'POST', headers: {}, body: '{}' })));
  await ngat();
  assert.equal(t.doc.querySelectorAll('.toast').length, 1, 'one toast, not 0 or 3');
  assert.equal(t.toasts.length, 1);
  assert.equal(t.toasts[0].type, 'err');
  assert.equal(t.toasts[0].msg, 'PROD &lt;session&gt; ended.', 'refusal text escaped');
  assert.equal(t.toasts[0].o.action.label, 'Sign in to PROD…');
  assert.equal(t.doc.querySelectorAll('.pp-nut').length, 0, 'no inline button on a Midnight page');
  await t.ctx.fetch('/sm/luu', { method: 'POST', headers: {}, body: '{}' });
  await ngat();
  assert.equal(t.toasts.length, 1, 'still one while the toast is up');
});

test('AC-329 Midnight: action signs in to PROD, open session closes the toast; a later refusal gives one toast again', async () => {
  const t = await mo({ midnight: true, phien: { da: true } });
  await t.ctx.fetch('/sm/luu', { method: 'POST', headers: {}, body: '{}' });
  await ngat();
  const el = t.doc.querySelector('.toast');
  el.act.onClick();
  await ngat(6);
  assert.ok(t.goi.includes('/phien-prod/dang-nhap'), 'action calls the PROD sign-in');
  assert.equal(t.doc.querySelectorAll('.toast').length, 0, 'session open: toast gone');
  t.S.co = false; t.S.den = 0;
  await Promise.all([1, 2].map(() => t.ctx.fetch('/sm/luu', { method: 'POST', headers: {}, body: '{}' })));
  await ngat();
  assert.equal(t.doc.querySelectorAll('.toast').length, 1);
  assert.equal(t.toasts.length, 2);
  t.doc.querySelector('.toast').dong();
  await t.ctx.fetch('/sm/luu', { method: 'POST', headers: {}, body: '{}' });
  await ngat();
  assert.equal(t.toasts.length, 3, 'dismissed toast: next refusal shows again');
});

test('AC-329 form page: still exactly one .pp-nut after #loi, JIG.toast not called', async () => {
  const t = await mo({ env: 'sit' });
  const toast = [];
  t.ctx.JIG = { toast: (...a) => { toast.push(a); return {}; } };
  for (let i = 0; i < 3; i++) {
    const k = await (await t.ctx.fetch('/sm/luu', { method: 'POST', headers: {}, body: '{}' })).json();
    t.$('#loi').textContent = k.loi;
    await ngat();
  }
  assert.equal(t.doc.querySelectorAll('.pp-nut').length, 1);
  assert.equal(toast.length, 0);
});

test('FR-101 idle return: ticked, 15 min without input on PROD goes back to the lowest env; not ticked stays', async () => {
  const t = await mo({ phien: { ve_thap: false } });
  t.now.t += 16 * 60 * 1000;
  assert.equal(t.ctx.ppKiemNghi(), false);
  assert.equal(t.ctx.envDang(), 'prod');
  t.S.ve_thap = true;
  await t.nap();
  assert.equal(t.ctx.ppKiemNghi(), true);
  assert.equal(t.ctx.envDang(), 'sit');
  assert.match(t.bao.join(' '), /Back to SIT after 15 min idle on PROD/);
});

test('AC-330 busy 16 min on PROD: env stays, no message, no environment-stays toast; idle 15 min after busy goes back', async () => {
  const t = await mo({ phien: { ve_thap: true } });
  await t.nap();
  let dung = 0;
  const chon = t.ctx.chonEnvTay;
  t.ctx.chonEnvTay = (x) => { dung++; return chon(x); };
  t.ctx.jigDangDo = () => 'Sync running';
  for (let i = 0; i < 32; i++) { t.now.t += 30 * 1000; assert.equal(t.ctx.ppKiemNghi(), false); }
  assert.equal(t.ctx.envDang(), 'prod');
  assert.equal(dung, 0);
  assert.equal(t.bao.length, 0);
  t.ctx.jigDangDo = () => '';
  t.now.t += 30 * 1000;
  assert.equal(t.ctx.ppKiemNghi(), false);
  t.now.t += 14 * 60 * 1000;
  assert.equal(t.ctx.ppKiemNghi(), false);
  assert.equal(t.ctx.envDang(), 'prod');
  t.now.t += 60 * 1000;
  assert.equal(t.ctx.ppKiemNghi(), true);
  assert.equal(t.ctx.envDang(), 'sit');
  assert.match(t.bao.join(' '), /Back to SIT after 15 min idle on PROD/);
});

test('AC-330 jigDangDo that throws counts as not busy (old behaviour)', async () => {
  const t = await mo({ phien: { ve_thap: true } });
  await t.nap();
  t.ctx.jigDangDo = () => { throw new Error('x'); };
  t.now.t += 16 * 60 * 1000;
  assert.equal(t.ctx.ppKiemNghi(), true);
  assert.equal(t.ctx.envDang(), 'sit');
});

test('FR-101 sources: shell palette has the three commands, Setup has the Production card, Connections row buttons', () => {
  const sh = doc_('shell.html'), cd = doc_('man/setup/trang/setup.js');  // Jig Midnight: Setup › Security (FR-212) thay thẻ Production của Setup 1.22
  for (const x of ["'Sign in to PROD'", "'Renew PROD session'", "'Sign out of PROD'"]) assert.ok(sh.includes(x), x);
  assert.ok(!sh.includes("r.ma === 'phien_prod'") && sh.includes("r.ma === 'prod'"), 'Connections: dòng prod (AC-370) thay phien_prod');
  // AC-365 (FR-233): Setup bỏ khối Production (phiên PROD); Security chỉ còn cờ về env thấp và Idle time, trạng thái PROD ở hộp PROD access của Connections
  assert.ok(!cd.includes('Sign in to PROD…') && !cd.includes('data-prod-state') && cd.includes('Return to the lowest env when idle on PROD') && cd.includes('Idle time') && cd.includes('data-prod-box'));
  for (const f of ['ui/chung.js']) assert.ok(!/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệịỉĩọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]/i.test(doc_(f).split('// FR-101 (decision 23/11)')[1] || ''), f);
});

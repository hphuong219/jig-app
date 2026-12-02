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

async function mo({ ops = true, env = 'prod', phien = null } = {}) {
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = '<nav id="du-an-tabs" class="j-tabs"><button class="j-kn">All connected</button></nav><nav class="nav"><button data-man="a">A</button></nav>'
    + '<select id="env"><option value="sit">sit</option><option value="uat">uat</option><option value="prod">prod</option></select>'
    + '<form id="f" class="j-hoi"><label>Environment name<input class="j-o" id="go"></label><label>Confirmation code<input class="j-o" id="ma" type="password" data-ma></label>'
    + '<button class="j-nut j-nut--nguy" id="nut">Push to AWS</button><button type="button" class="j-nut j-nut--phu" id="huy">Cancel</button><p class="goi" id="loi"></p></form>';
  const now = { t: Date.now() };
  class D extends Date { static now() { return now.t; } }
  const S = { co: false, da: false, den: 0, luc: '', vai_ops: ops, dang: false, loi: '', ve_thap: false, nghi_phut: 15, ...(phien || {}) }, goi = [];
  const tra = (u, o) => {
    if (o && o.method === 'POST') goi.push(u);
    if (u === '/phien-prod/dang-nhap') { Object.assign(S, { co: true, da: true, den: Math.floor(now.t / 1000) + 3600, luc: '15:00' }); return { ok: true, dang: true }; }
    if (u === '/phien-prod/dang-xuat') { Object.assign(S, { co: false, den: 0 }); return { ...S }; }
    if (u === '/phien-prod') return { ...S };
    if (u === '/sm/luu') return { loi: S.da ? HET : CAN, can_phien_prod: true };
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
  const bao = [];
  ctx.top = { baoNho: (t) => bao.push(t), document: { querySelectorAll: () => [] } };
  vm.createContext(ctx);
  vm.runInContext(doc_('ui/chung.js') + "\nlamThanhEnv([$('#env')],[],null);", ctx);
  await ngat();
  const $ = (s) => doc.querySelector(s);
  return { doc, $, S, ctx, now, goi, bao, nap: async () => { await ctx.ppLay(); await ngat(); } };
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

test('FR-101 sources: shell palette has the three commands, Setup has the Production card, Connections row buttons', () => {
  const sh = doc_('shell.html'), cd = doc_('man/setup/trang/setup.js');  // Jig Midnight: Setup › Security (FR-212) thay thẻ Production của Setup 1.22
  for (const x of ["'Sign in to PROD'", "'Renew PROD session'", "'Sign out of PROD'"]) assert.ok(sh.includes(x), x);
  assert.ok(sh.includes("r.ma === 'phien_prod'"));
  assert.ok(cd.includes('Sign in to PROD…') && cd.includes('Return to the lowest env when idle on PROD') && cd.includes('Idle time') && cd.includes('Signed in to PROD until') && cd.includes('data-prod-state'));
  for (const f of ['ui/chung.js']) assert.ok(!/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệịỉĩọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]/i.test(doc_(f).split('// FR-101 (decision 23/11)')[1] || ''), f);
});

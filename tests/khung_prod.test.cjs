// AC-369 (FR-234): thành phần nút ghi PROD dùng chung của ui/jig.js (prodGate, prodGateAll, prodNote, prodBtn, prodCheck, openSetup, bộ chặn [data-pg-tat])
// trên DOM giả (tests/dom_gia.cjs), và window.jigMoSetup của shell.html. Không trình duyệt, không cầu. e2e WebKit: tests/e2e_khung_prod_wk.sh.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, suKien } = require('./dom_gia.cjs');

const G = path.join(__dirname, '..');
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete';
const nghe = {};
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: () => {},
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: () => null, setItem() {} }, location: { hash: '#jenkins' }, history: { replaceState() {} }, navigator: {}, console: { error() {} },
};
window.top = window;
let J;
test.before(async () => { J = (await import(path.join(G, 'ui/jig.js'))).JIG; });

// C-PROD-1 giả (khuôn của cau/prod_access.py _row)
const src = (trang_thai, them = {}) => ({ nguon: 'jenkins', trang_thai, ma: null, ly_do: '', danh_tinh: null, sua: 'setup:prod:jenkins', luc: 1, ...them });
const TU = src('tu_choi', { ma: 401, ly_do: 'Jenkins PROD rejected the token (401).' });
const ve = (s) => { const d = doc.createElement('div'); d.innerHTML = String(s); doc.body.append(d); return d; };
const chu = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
// Bấm như trình duyệt: pha capture ở document trước, rồi nổi bọt từ đích lên; stopImmediatePropagation dừng cả hai
const bam = (el) => {
  const e = suKien('click', { target: el });
  for (const f of (doc.nghe.click || []).slice()) { f(e); if (e.dung) return e; }
  for (let p = el; p && !e.dung; p = p.parentNode) (p.nghe && p.nghe.click || []).slice().forEach((f) => f(e));
  return e;
};

test('AC-369 dang_kiem → tắt, «Checking access…»; src null cũng vậy', () => {
  for (const s of [src('dang_kiem'), null, undefined]) {
    const g = J.prodGate(s, { quyen: { build: true } }, 'build');
    assert.equal(g.on, false); assert.equal(g.tt, 'dang_kiem'); assert.equal(g.why, 'Checking access…');
  }
  const n = ve(J.prodNote(src('dang_kiem')));
  assert.ok(n.querySelector('.callout.info#pg-jenkins')); assert.match(chu(n), /Checking access to Jenkins PROD…/);
  const b = ve(J.prodBtn({ label: 'Trigger', act: 'build', src: null, id: 'tg0' }));
  assert.ok(b.querySelector('button').disabled); assert.equal(chu(b.querySelector('#tg0-why')), 'Checking access…');
});

test('AC-369 san_sang + quyen.build=null → bật, có «Permission not checked» thấy được (Q-A)', () => {
  for (const q of [{ quyen: { build: null } }, { build: null }, { quyen: {} }]) {
    const g = J.prodGate(src('san_sang'), q, 'build');
    assert.equal(g.on, true); assert.equal(g.tt, 'chua_ro'); assert.equal(g.why, 'Permission not checked');
  }
  const d = ve(J.prodBtn({ label: 'Trigger', act: 'build', src: src('san_sang'), quyen: { quyen: { build: null } }, id: 'tg1' }));
  const b = d.querySelector('#tg1');
  assert.equal(b.disabled, false); assert.ok(!b.hasAttribute('data-pg-tat'));
  assert.equal(chu(d.querySelector('small.pg-why.pg-chua')), 'Permission not checked'); assert.equal(b.getAttribute('aria-describedby'), 'tg1-why');
});

test('AC-369 tu_choi → tắt, lý do của nguồn, đích setup:prod:*; prodNote có [data-pg-fix]; aria-describedby trỏ đúng phần tử chứa lý do', () => {
  const g = J.prodGate(TU, { quyen: { build: true } }, 'build');
  assert.equal(g.on, false); assert.equal(g.why, TU.ly_do); assert.match(g.fix, /^setup:prod:/); assert.equal(g.of, 'src'); assert.equal(g.fixLabel, 'Open Setup');
  // Không có ly_do: câu mặc định theo trạng thái, vẫn có đích
  for (const tt of ['chua_kiem', 'thieu', 'tu_choi', 'het_phien', 'loi']) { const x = J.prodGate(src(tt, { sua: '' }), undefined, 'build'); assert.equal(x.on, false, tt); assert.ok(x.why.length > 5, tt); assert.equal(x.fix, 'setup:prod:jenkins', tt); }
  assert.equal(J.prodGate({ ...TU, nguon: 'aws', sua: 'setup:prod:aws' }).fixLabel, 'Sign in AWS');
  assert.equal(J.prodGate({ ...TU, nguon: 'keycloak', sua: 'setup:prod:keycloak' }).fixLabel, 'Edit login');
  const d = ve(J.prodNote(TU, { retry: true }) + '' + J.prodBtn({ label: 'Trigger', act: 'build', src: TU, id: 'tg2' }));
  const fix = d.querySelector('[data-pg-fix]');
  assert.ok(fix && /^setup:prod:/.test(fix.getAttribute('data-pg-fix'))); assert.equal(chu(fix), 'Open Setup');
  assert.ok(d.querySelector('[data-pg-retry="jenkins"]'));
  const b = d.querySelector('#tg2'), dich = d.querySelector('#' + b.getAttribute('aria-describedby'));
  assert.ok(b.disabled && b.hasAttribute('data-pg-tat') && b.getAttribute('aria-disabled') === 'true');
  assert.ok(dich && chu(dich).includes(TU.ly_do), 'aria-describedby trỏ vào phần tử chứa ly_do');
});

test('AC-369 san_sang + quyen.build=false → tắt, .pg-why cạnh nút chứa lý do của mục', () => {
  const q = { quyen: { build: false, replay: true }, ly_do: { build: 'You cannot build pay-api on Jenkins PROD.' } };
  const g = J.prodGate(src('san_sang'), q, 'build');
  assert.equal(g.on, false); assert.equal(g.of, 'item'); assert.equal(g.fix, null); assert.equal(g.why, q.ly_do.build);
  assert.equal(J.prodGate(src('san_sang'), { build: false }, 'build').why, 'Your Jenkins account cannot build this item.');
  assert.equal(J.prodGate(src('san_sang'), q, 'replay').on, true);
  const d = ve(J.prodBtn({ label: 'Trigger', act: 'build', src: src('san_sang'), quyen: q, id: 'tg3' }));
  const b = d.querySelector('#tg3'), w = b.nextElementSibling;
  assert.ok(b.disabled && b.hasAttribute('data-pg-tat'));
  assert.ok(w && w.classList.contains('pg-why') && w.id === 'tg3-why' && chu(w) === q.ly_do.build); assert.equal(b.getAttribute('aria-describedby'), 'tg3-why');
});

test('AC-369 không có quyen (API) + san_sang → bật; khong_dung → bật', () => {
  const a = J.prodGate(src('san_sang', { nguon: 'keycloak' }), undefined, 'send');
  assert.equal(a.on, true); assert.equal(a.tt, 'bat');
  assert.equal(J.prodGate(src('san_sang'), null, 'send').on, true);
  const d = ve(J.prodBtn({ label: 'Send', act: 'send', src: src('san_sang', { nguon: 'keycloak' }), id: 'tg4' }));
  assert.equal(d.querySelector('#tg4').disabled, false); assert.ok(!d.querySelector('.pg-why'));
  const k = J.prodGate(src('khong_dung'), { quyen: { build: false } }, 'build');
  assert.equal(k.on, true); assert.equal(k.tt, 'na'); assert.equal(String(J.prodNote(src('khong_dung'))), '');
  // kiem_lai (Q-S2): dùng trạng thái cũ, không vẽ Checking
  assert.equal(J.prodGate(src('san_sang', { kiem_lai: true }), undefined, 'x').on, true);
  assert.equal(J.prodGate({ ...TU, kiem_lai: true }).tt, 'tat');
});

test('AC-369 lý do không chỉ nằm trong title: nút tắt không có title mang lý do, có phần tử thấy được chứa lý do', () => {
  const q = { quyen: { build: false }, ly_do: { build: 'No Build permission on this job.' } };
  for (const [s, qq, why] of [[TU, undefined, TU.ly_do], [src('san_sang'), q, q.ly_do.build]]) {
    const d = ve(J.prodNote(s) + '' + J.prodBtn({ label: 'Trigger', act: 'build', src: s, quyen: qq, id: 'tg5' + (qq ? 'b' : 'a') }));
    const b = d.querySelector('button[data-pg-tat]');
    assert.ok(!(b.getAttribute('title') || '').includes(why), 'title không mang lý do');
    const ids = (b.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    const thay = ids.map((i) => d.querySelector('#' + i)).filter((n) => n && !n.hidden && chu(n).includes(why));
    assert.equal(thay.length, 1, 'phần tử thấy được chứa lý do');
  }
});

test('AC-369 bộ chặn: gỡ disabled bằng tay rồi bấm → handler của màn không chạy; vẽ lại vẫn tắt; [data-pg-fix] mở Setup', () => {
  const khung = ve('');
  let chay = 0; khung.addEventListener('click', (e) => { if (e.target.closest('[data-act=trigger]')) chay++; });
  const veNut = () => { khung.innerHTML = String(J.prodNote(TU)) + J.prodBtn({ label: 'Trigger', act: 'build', src: TU, id: 'tg6', attrs: { 'data-act': 'trigger' } }); return khung.querySelector('#tg6'); };
  let b = veNut();
  b.disabled = false; b.removeAttribute('disabled');
  const e = bam(b);
  assert.equal(chay, 0); assert.ok(e.defaultPrevented);
  b = veNut();  // màn vẽ lại
  assert.ok(b.disabled && b.hasAttribute('data-pg-tat')); b.disabled = false; bam(b); assert.equal(chay, 0);
  // bấm vào phần tử con của nút tắt cũng bị chặn
  const con = doc.createElement('span'); b.append(con); bam(con); assert.equal(chay, 0);
  // nút bật thì handler chạy
  khung.innerHTML = String(J.prodBtn({ label: 'Trigger', act: 'build', src: src('san_sang'), id: 'tg7', attrs: { 'data-act': 'trigger' } }));
  bam(khung.querySelector('#tg7')); assert.equal(chay, 1);
  // bộ chặn gắn một lần mỗi document dù gọi nhiều lần
  assert.equal((doc.nghe.click || []).length, 1);
  // [data-pg-fix] → openSetup → shell jigMoSetup
  const goi = []; window.jigMoSetup = (d) => goi.push(d);
  try { khung.innerHTML = String(J.prodNote(TU)); bam(khung.querySelector('[data-pg-fix]')); } finally { delete window.jigMoSetup; }
  assert.deepEqual(goi, ['setup:prod:jenkins']);
  // Retry: hàm của màn chạy với tên nguồn, phát jig:pg-retry
  const r = [], ev = []; window.addEventListener('jig:pg-retry', (x) => ev.push(x.detail));
  khung.innerHTML = String(J.prodNote(TU, { retry: (n) => r.push(n) })); bam(khung.querySelector('[data-pg-retry]'));
  assert.deepEqual([r, ev], [['jenkins'], ['jenkins']]);
});

test('AC-369 prodGateAll: 3 mục, 1 tắt vì quyền → tắt, «1 of 3 selected…»; nút thanh lô dùng gate', () => {
  const ok = { src: src('san_sang'), quyen: { quyen: { submit: true } }, act: 'submit' };
  const ko = { src: src('san_sang'), quyen: { quyen: { submit: false }, ly_do: { submit: 'You are not a submitter of this build.' } }, act: 'submit' };
  const g = J.prodGateAll([ok, ko, ok]);
  assert.equal(g.on, false); assert.match(g.why, /^1 of 3 selected cannot submit: You are not a submitter of this build\.$/);
  assert.equal(J.prodGateAll([ok, ok]).on, true);
  assert.equal(J.prodGateAll([ok, { ...ok, quyen: { quyen: { submit: null } } }]).tt, 'chua_ro');
  const n = J.prodGateAll([ok, { src: TU, act: 'submit' }]); assert.equal(n.on, false); assert.equal(n.fix, 'setup:prod:jenkins');
  assert.equal(J.prodGateAll([ok, { src: null, act: 'submit' }]).tt, 'dang_kiem');
  assert.equal(J.prodGateAll([]).on, false);
  const d = ve(J.prodBtn({ label: 'Approve 3', act: 'submit', gate: g, id: 'lo1' }));
  assert.ok(d.querySelector('#lo1').disabled); assert.match(chu(d.querySelector('#lo1-why')), /^1 of 3 selected/);
});

test('AC-369 prodCheck: ô chọn tắt có disabled, data-pg-tat và .pg-why; bật thì giữ checked', () => {
  const q = { quyen: { submit: false }, ly_do: { submit: 'Not a submitter.' } };
  const d = ve(J.prodCheck({ act: 'submit', src: src('san_sang'), quyen: q, id: 'ck1', checked: true, attrs: { 'aria-label': 'Select build 12' } }));
  const c = d.querySelector('#ck1');
  assert.ok(c.classList.contains('check') && c.disabled && c.hasAttribute('data-pg-tat') && !c.checked);
  assert.equal(chu(d.querySelector('#ck1-why.pg-why')), 'Not a submitter.'); assert.equal(c.getAttribute('aria-label'), 'Select build 12');
  const e = ve(J.prodCheck({ act: 'submit', src: src('san_sang'), quyen: { quyen: { submit: true } }, id: 'ck2', checked: true }));
  assert.ok(e.querySelector('#ck2').checked && !e.querySelector('#ck2').disabled);
});

test('AC-369 openSetup: gọi shell jigMoSetup đúng một lần với đích; không có shell thì hash #setup/prod-<nguon>', () => {
  const goi = []; window.jigMoSetup = (d) => goi.push(d);
  try { assert.equal(J.openSetup('setup:prod:jenkins'), true); } finally { delete window.jigMoSetup; }
  assert.deepEqual(goi, ['setup:prod:jenkins']);
  J.openSetup('setup:prod:jenkins'); assert.equal(window.location.hash, '#setup/prod-jenkins');
  J.openSetup('c-gd'); assert.equal(window.location.hash, '#setup/c-gd');
  J.openSetup(''); assert.equal(window.location.hash, '#setup');
});

test('AC-369 shell jigMoSetup: hash #setup/<sub>, sang Setup, chờ khung rồi moO(prod-<nguon>); id cũ giữ; rỗng không gọi moO', () => {
  const shell = fs.readFileSync(path.join(G, 'shell.html'), 'utf8');
  const i = shell.indexOf('window.jigMoSetup = '), j = shell.indexOf('\n  };', i);
  assert.ok(i > 0 && j > i, 'shell có window.jigMoSetup');
  const S = { hash: [], sang: [], moO: [], focus: 0 };
  const ctx = { String, history: { replaceState: (a, b, h) => S.hash.push(h) }, sang: (m) => S.sang.push(m), window: {} };
  const f = { focus: () => S.focus++ };
  ctx.window.jigSetup = (lam) => lam({ moO: (x) => S.moO.push(x) }, f);
  vm.runInNewContext(shell.slice(i, j + 4), ctx);
  ctx.window.jigMoSetup('setup:prod:jenkins'); ctx.window.jigMoSetup('c-gd'); ctx.window.jigMoSetup('');
  assert.deepEqual(S.hash, ['#setup/prod-jenkins', '#setup/c-gd', '#setup']);
  assert.deepEqual(S.sang, ['cai-dat', 'cai-dat', 'cai-dat']); assert.deepEqual(S.moO, ['prod-jenkins', 'c-gd']); assert.equal(S.focus, 2);
});

test('AC-369 nguồn: các đường cũ mở Setup (hash cai-dat, setTimeout rồi moO) đã gộp vào jigMoSetup / JIG.openSetup', () => {
  for (const f of ['ui/cong-cu.js', 'ui/chung.js', 'shell.html']) {
    const s = fs.readFileSync(path.join(G, f), 'utf8');
    assert.ok(!/location\.hash\s*=\s*['"]#?cai-dat['"]/.test(s), f + ' còn location.hash=\'cai-dat\'');
    assert.ok(!/setTimeout\([^;\n]*moO\(/.test(s), f + ' còn setTimeout(...moO');
  }
  const shell = fs.readFileSync(path.join(G, 'shell.html'), 'utf8');
  assert.ok(/\['Appearance', '', \(\) => window\.jigMoSetup\('c-gd'\)/.test(shell), 'Appearance qua jigMoSetup');
  assert.ok(/moSetupD=d=>\{try\{if\(window\.JIG&&window\.JIG\.openSetup\)/.test(fs.readFileSync(path.join(G, 'ui/chung.js'), 'utf8')));
});

// ── AC-411 (D-80, FR-243): PROD theo nguồn. withProd, envTabs({prod}) + seg.setProd, sstore, envMem; mount giữ PROD nhớ theo cửa sổ.
// Nhớ env là mã thật của ui/chung.js (laProdEnv … envGhi), chạy với workspace 'w1' đã có (wsCo đúng như app có workspace).
const kho = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const cuaSo = () => {  // cửa sổ mới: sessionStorage trống; localStorage giữ qua các lần mở app
  window.sessionStorage = kho();
  const s = fs.readFileSync(path.join(G, 'ui/chung.js'), 'utf8'), i = s.indexOf('const laProdEnv='), j = s.indexOf('\n', s.indexOf('const envGhi='));
  assert.ok(i > 0 && j > i, 'chung.js có laProdEnv … envGhi');
  const c = { JSON, sessionStorage: window.sessionStorage, localStorage: window.localStorage, ra: null };
  vm.runInNewContext(`const wsMa=()=>'w1',wsCo=()=>true,wsCu=()=>false;const wsNho=()=>{try{return JSON.parse(localStorage.getItem('jig-ws-w1')||'null')||{}}catch(e){return{}}};
    const wsGhi=(t,v)=>{const k=wsNho();if(v==null)delete k[t];else k[t]=v;localStorage.setItem('jig-ws-w1',JSON.stringify(k))};${s.slice(i, j)};ra={envNho,envGhi};`, c);
  window.JIG_CU = c.ra; J.env = 'SIT';  // JIG.env của module mới nạp
  return c.ra;
};
const prodNhoCua = () => { try { return JSON.parse(window.sessionStorage.getItem('jig-env-prod') || 'null'); } catch { return null; } };
// Mở một màn như Khung: JIG_ENVS của trang, rồi JIG.screen → mount → render(host, ctx)
const moMan = (id, envs, ve) => { window.JIG_ENVS = envs; let ctx = null, seg = null; J.screen(id, { render(h, c) { ctx = c; seg = ve(c); if (seg) h.append(seg); } }); return { ctx, seg }; };
const chon = (seg) => seg.querySelectorAll('[aria-selected=true]').map((b) => b.getAttribute('data-env'));
const tabs = (seg) => seg.querySelectorAll('button[data-env]').map((b) => b.getAttribute('data-env'));
const bamTab = (seg, e) => seg.dispatchEvent(suKien('click', { target: seg.querySelector(`[data-env=${e}]`) }));

test('AC-411 (a) withProd: đúng một PROD cuối khi co, không PROD khi không co; dạng co: bool, hàng, mảng hàng, null; không đổi mảng vào', () => {
  assert.deepEqual(J.withProd(['SIT'], false), ['SIT']);
  assert.deepEqual(J.withProd(['SIT', 'PROD'], true), ['SIT', 'PROD']);
  assert.deepEqual(J.withProd(['SIT', 'PROD', 'UAT'], false), ['SIT', 'UAT']);
  assert.deepEqual(J.withProd(['PROD', 'SIT', 'PROD'], true), ['SIT', 'PROD'], 'hai PROD vào → một PROD cuối');
  assert.deepEqual(J.withProd(['SIT'], [{ nguon: 'jenkins', co: false }, { nguon: 'argo', co: true }]), ['SIT', 'PROD']);
  assert.deepEqual(J.withProd(['SIT'], [{ co: false }, null]), ['SIT']);
  assert.deepEqual(J.withProd(['SIT'], { nguon: 'jenkins', co: true }), ['SIT', 'PROD']);
  assert.deepEqual(J.withProd(['SIT'], { nguon: 'jenkins', co: false, trang_thai: 'san_sang' }), ['SIT']);
  for (const x of [null, undefined, 'PROD', 1, {}]) assert.deepEqual(J.withProd(['SIT', 'PROD'], x), ['SIT'], String(x));
  assert.deepEqual(J.withProd([], true), ['PROD']); assert.deepEqual(J.withProd(undefined, false), []);
  const vao = ['SIT', 'PROD']; J.withProd(vao, false); assert.deepEqual(vao, ['SIT', 'PROD']);
});

test('AC-411 (f) mount: JIG_ENVS=[] → ctx.envs=[] (không rơi về ENVS); JIG_ENVS có PROD: ctx.envs giữ PROD tới AC-422, màn chưa chuyển vẫn có tab PROD', () => {
  window.localStorage = kho(); cuaSo();
  const a = moMan('x1', [], () => null);
  assert.deepEqual(a.ctx.envs, []);
  const b = moMan('x2', ['SIT', 'PROD'], (c) => J.envTabs({ envs: c.envs }));
  assert.deepEqual(b.ctx.envs, ['SIT', 'PROD']); assert.deepEqual(tabs(b.seg), ['SIT', 'PROD'], 'màn chưa dùng prod: tab như cũ');
  assert.deepEqual(J.withProd(b.ctx.envs, false), ['SIT'], 'màn đã chuyển: PROD của Project không tính');
  const c = moMan('x3', ['SIT', 'PROD'], (x) => J.envTabs({ envs: x.envs, prod: false }));
  assert.deepEqual(tabs(c.seg), ['SIT']); assert.deepEqual(c.seg.envs(), ['SIT']); assert.deepEqual(window.envDs(), ['SIT']);
});

test('AC-411 (d) cửa sổ mới: sessionStorage trống, PROD trong localStorage (jig-env, jig-ws-w1) → mount, envTabs({prod:true}) không ở PROD', () => {
  window.localStorage = kho(); window.localStorage.setItem('jig-env', 'PROD'); window.localStorage.setItem('jig-ws-w1', JSON.stringify({ env: 'PROD' }));
  cuaSo();
  for (const envs of [['SIT', 'UAT'], ['SIT', 'UAT', 'PROD']]) {
    const { seg } = moMan('api', envs, (c) => J.envTabs({ envs: c.envs, prod: true }));
    assert.notEqual(J.env, 'PROD', envs.join()); assert.deepEqual(chon(seg), ['SIT']); assert.deepEqual(tabs(seg), ['SIT', 'UAT', 'PROD']);
  }
});

test('AC-411 (c) PROD ở API → Jenkins (tab PROD về muộn, hay không có URL PROD) → API trong cùng cửa sổ: vẫn PROD', () => {
  for (const envs of [['SIT', 'UAT'], ['SIT', 'UAT', 'PROD']]) {  // Project sau AC-422 và Project hôm nay còn PROD
    window.localStorage = kho(); const cu = cuaSo();
    let api = moMan('api', envs, (c) => J.envTabs({ envs: c.envs, prod: true }));
    bamTab(api.seg, 'PROD'); assert.equal(J.env, 'PROD'); assert.equal(cu.envNho(), 'PROD');
    // Jenkins có URL PROD: hàng C-PROD-1 về sau khi vẽ
    const doi = [];
    const jk = moMan('jenkins', envs, (c) => J.envTabs({ envs: c.envs, prod: undefined, onChange: (e) => doi.push(e) }));
    assert.equal(J.env, 'SIT', 'chưa có tab PROD: env thấp, im lặng'); assert.deepEqual(tabs(jk.seg), ['SIT', 'UAT']);
    assert.deepEqual(prodNhoCua(), { ma: 'w1', env: 'PROD' }, 'nhớ PROD của cửa sổ còn');
    jk.seg.setProd({ nguon: 'jenkins', co: true, trang_thai: 'san_sang' });
    assert.equal(J.env, 'PROD', 'tab PROD về: khôi phục PROD'); assert.deepEqual(chon(jk.seg), ['PROD']); assert.deepEqual(doi, ['PROD']);
    api = moMan('api', envs, (c) => J.envTabs({ envs: c.envs, prod: true }));
    assert.equal(J.env, 'PROD', envs.join()); assert.deepEqual(chon(api.seg), ['PROD']);
    // Jenkins không có URL PROD: setProd(false), quay lại API vẫn PROD
    const jk2 = moMan('jenkins', envs, (c) => J.envTabs({ envs: c.envs, prod: undefined }));
    jk2.seg.setProd({ nguon: 'jenkins', co: false }); assert.equal(J.env, 'SIT'); assert.deepEqual(tabs(jk2.seg), ['SIT', 'UAT']);
    api = moMan('api', envs, (c) => J.envTabs({ envs: c.envs, prod: true }));
    assert.equal(J.env, 'PROD', 'Jenkins không URL rồi về API: ' + envs.join()); assert.equal(cu.envNho(), 'PROD');
  }
});

test('AC-411 (e) setProd(false) khi đang PROD → env thấp đầu, onChange một lần, phát jig:env, nhớ PROD của cửa sổ còn', () => {
  window.localStorage = kho(); const cu = cuaSo(); cu.envGhi('PROD');
  const doi = [], ev = []; window.addEventListener('jig:env', (e) => ev.push(e.detail));
  const { seg } = moMan('argo', ['SIT', 'PT'], (c) => J.envTabs({ envs: c.envs, prod: true, onChange: (e) => doi.push(e) }));
  assert.equal(J.env, 'PROD'); ev.length = 0;
  seg.setProd(false);
  assert.equal(J.env, 'SIT'); assert.deepEqual(doi, ['SIT']); assert.deepEqual(ev, ['SIT']); assert.deepEqual(chon(seg), ['SIT']); assert.deepEqual(tabs(seg), ['SIT', 'PT']);
  assert.equal(cu.envNho(), 'PROD');
  seg.setProd(false); assert.deepEqual(doi, ['SIT'], 'không đổi gì thì không gọi lại');
  seg.setProd(true); assert.equal(J.env, 'PROD', 'tab về lại, người dùng chưa bấm: khôi phục'); assert.deepEqual(doi, ['SIT', 'PROD']);
});

test('AC-411 setProd(true) sau khi người dùng đã bấm env thấp: không tự sang PROD; nhanEnv(PROD) của shell lúc chưa có tab thì tab về sẽ chọn PROD', () => {
  window.localStorage = kho(); const cu = cuaSo(); cu.envGhi('PROD');
  const a = moMan('jenkins', ['SIT', 'UAT'], (c) => J.envTabs({ envs: c.envs, prod: undefined }));
  assert.equal(J.env, 'SIT'); bamTab(a.seg, 'UAT'); assert.equal(J.env, 'UAT');
  a.seg.setProd(true); assert.equal(J.env, 'UAT'); assert.deepEqual(tabs(a.seg), ['SIT', 'UAT', 'PROD']); assert.deepEqual(chon(a.seg), ['UAT']);
  cuaSo();
  const b = moMan('jenkins', ['SIT', 'UAT'], (c) => J.envTabs({ envs: c.envs, prod: undefined }));
  assert.equal(J.env, 'UAT', 'cửa sổ mới: env thấp nhớ của workspace'); window.nhanEnv('PROD'); assert.equal(J.env, 'UAT');
  b.seg.setProd(true); assert.equal(J.env, 'PROD');
});

test('AC-411 env thấp rỗng (Project chỉ có PROD) + prod:true, không nhớ PROD → JIG.env rỗng, không tab nào được chọn', () => {
  window.localStorage = kho(); cuaSo();
  const { ctx, seg } = moMan('api', [], (c) => J.envTabs({ envs: c.envs, prod: true }));
  assert.deepEqual(ctx.envs, []); assert.equal(J.env, ''); assert.deepEqual(tabs(seg), ['PROD']); assert.deepEqual(chon(seg), []);
  bamTab(seg, 'PROD'); assert.equal(J.env, 'PROD');
});

test('AC-411 sstore, envMem: PROD chỉ ở sessionStorage; localStorage giữ env thấp gần nhất; cửa sổ mới không ra PROD', () => {
  window.localStorage = kho(); cuaSo();
  J.sstore.set('a', { x: 1 }); assert.deepEqual(J.sstore.get('a'), { x: 1 }); assert.equal(window.sessionStorage.getItem('jig-m-a'), '{"x":1}');
  J.sstore.set('a', null); assert.equal(J.sstore.get('a', 'd'), 'd');
  const m = J.envMem('cho-env');
  m.set('w1', 'UAT'); assert.equal(m.get('w1'), 'UAT');
  m.set('w1', 'PROD');
  assert.equal(m.get('w1'), 'PROD'); assert.equal(window.sessionStorage.getItem('jig-m-cho-env-w1'), '"PROD"'); assert.equal(window.localStorage.getItem('jig-m-cho-env-w1'), '"UAT"');
  assert.equal(m.get('w2'), undefined, 'workspace khác: riêng');
  cuaSo(); assert.equal(m.get('w1'), 'UAT', 'cửa sổ mới: env thấp gần nhất');
  window.localStorage.setItem('jig-m-cho-env-w1', '"PROD"'); assert.equal(m.get('w1'), undefined, 'PROD lọt vào localStorage cũng bỏ');
});

// ── AC-372 (FR-234): về env thấp khi rảnh ở PROD, theo cửa sổ. ui/chung.js thật trên DOM giả trong vm (mỗi khung một vm),
// và khối AC-372 thật của shell.html (cắt từ chú thích tới «})();») làm window.top. Đồng hồ giả chung cho cả cửa sổ. ──
const ngat372 = async (n = 4) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };
const SHELL372 = (() => { const s = fs.readFileSync(path.join(G, 'shell.html'), 'utf8'), i = s.indexOf('// AC-372 (FR-234): idle on PROD'); return s.slice(i, s.indexOf('})();', i) + 5); })();
const PHUT = 60 * 1000;
// Cửa sổ giả: shell (top) + các khung. nghi: câu trả lời của GET /setup/nghi; 'loi' thì ném. shell:false = trang mở lẻ (top === window).
function cuaSo372({ nghi = { ve_thap: true, nghi_phut: 15, da_luu: true }, shell = true } = {}) {
  const now = { t: Date.UTC(2026, 11, 13, 2) };
  class D extends Date { static now() { return now.t; } }
  const S = { nghi, goi: [], bao: [], khung: [], dang: null, prod: false, nghe: {}, nhip: [] };
  const tra = (u) => { S.goi.push(u); if (u === '/setup/nghi') { if (S.nghi === 'loi') throw new Error('mạng'); return S.nghi; } if (u === '/sm/luu') return { loi: 'Production needs its own sign-in.', can_phien_prod: true }; return {}; };
  const top = shell ? {
    Date: D, Promise, Number, Array, JSON, console, setInterval: (f, ms) => { S.nhip.push([ms, f]); return 0; },
    fetch: async (u) => { const k = tra(u); return { json: async () => k }; },
    baoNho: (t) => S.bao.push(t),
    document: {
      visibilityState: 'visible', body: { classList: { contains: (c) => c === 'prod' && S.prod } },
      addEventListener: (t, f) => { (S.nghe[t] ||= []).push(f); },
      querySelectorAll: (s) => (s === 'section.man iframe' ? S.khung.map((w) => ({ contentWindow: w })) : []),
      querySelector: (s) => (s === 'section.man.dang iframe' && S.dang ? { contentWindow: S.dang } : null),
    },
  } : null;
  if (top) { top.window = top; vm.createContext(top); vm.runInContext(SHELL372, top); }
  // Một khung chạy ui/chung.js thật, thanh env sit/uat/prod; toast: JIG.toast giả cùng hợp đồng ui/jig.js (action, ms, dong)
  const khung = async (env, { midnight = true } = {}) => {
    const doc = taoDom({ tuTao: false });
    doc.body.innerHTML = '<nav class="nav"><button data-man="a">A</button></nav><select id="env"><option value="sit">sit</option><option value="uat">uat</option><option value="prod">prod</option></select>';
    const toasts = [];
    const ctx = {
      document: doc, console, Date: D, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
      fetch: async (u) => { const k = tra(u); return { ok: true, status: 200, json: async () => k, clone() { return this; } }; },
      setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
      sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => env, setItem() {} }, location: { hash: '', reload() {} }, confirm: () => true, alert() {},
      Event: class { constructor(t) { this.type = t; } }, addEventListener: () => {},
    };
    ctx.window = ctx; ctx.self = ctx; ctx.top = top || ctx; if (!top) ctx.baoNho = (t) => S.bao.push(t);
    if (midnight) ctx.JIG = { toast: (msg, type, o) => { const t = { msg, type, o, mo: true, dong() { t.mo = false; } }; toasts.push(t); return t; } };
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(G, 'ui/chung.js'), 'utf8') + "\nlamThanhEnv([$('#env')],[],null);", ctx);
    await ngat372();
    if (ctx.envDang() !== env) ctx.chonEnvTay(env);
    // window bên trong vm là proxy toàn cục, không phải ctx: khung giả trỏ đúng cái trang thấy (contentWindow === window ở ngDangXem)
    const me = vm.runInContext('window', ctx); S.khung.push(me); if (!S.dang) S.dang = me;
    const go = () => (doc.nghe.keydown || []).forEach((f) => f({ type: 'keydown' }));
    return { ctx, me, doc, toasts, go, env: () => ctx.envDang(), mo: () => toasts.filter((t) => t.mo) };
  };
  // Nhịp 30 s của khung đang hiện: chạy tới `phut` phút; trả phút (tính từ lúc gọi) lần đầu nghiKiem về env thấp, hay null
  const chay = (k, phut, moiPhut) => { const dau = now.t; let ve = null;
    for (let i = 1; i <= phut * 2; i++) { now.t = dau + i * 30000; if (moiPhut && i % 2 === 0) moiPhut(i / 2); if (k.ctx.nghiKiem() && ve === null) ve = i / 2; }
    return ve; };
  return { S, top, now, khung, chay };
}

test('AC-372 bật 15 phút: 16 phút không thao tác ở PROD → về env thấp nhất, câu «Back to SIT after 15 min idle on PROD.»; trước 15 phút vẫn PROD', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('prod');
  assert.equal(a.env(), 'prod');
  assert.equal(w.chay(a, 14.5), null); assert.equal(a.env(), 'prod', '14,5 phút: còn PROD');
  assert.equal(w.chay(a, 1.5), 0.5); assert.equal(a.env(), 'sit');
  assert.match(w.S.bao.join(' '), /Back to SIT after 15 min idle on PROD\./);
  assert.ok(w.S.goi.includes('/setup/nghi'), 'shell đọc GET /setup/nghi lúc mở');
});

test('AC-372 /setup/nghi lỗi, chưa đọc được lần nào → mặc định bật 15 phút; lỗi sau khi đã đọc thì giữ giá trị đã biết', async () => {
  const w = cuaSo372({ nghi: 'loi' }); await ngat372(); const a = await w.khung('prod');
  assert.deepEqual(w.top.jigNghiCfg(), { bat: true, phut: 15 });
  assert.equal(w.chay(a, 16), 15); assert.equal(a.env(), 'sit');
  const v = cuaSo372({ nghi: { ve_thap: true, nghi_phut: 5 } }); await ngat372();
  v.S.nghi = 'loi'; await v.top.jigNghiLai(); assert.deepEqual(v.top.jigNghiCfg(), { bat: true, phut: 5 }, 'lỗi đọc: giữ đã biết');
  v.S.nghi = { ve_thap: 'x', nghi_phut: 5 }; await v.top.jigNghiLai(); assert.deepEqual(v.top.jigNghiCfg(), { bat: true, phut: 5 }, 'khuôn lạ: giữ đã biết');
});

test('AC-372 ve_thap:false → 20 phút vẫn PROD, không toast; Setup lưu bật rồi jigNghiLai → về', async () => {
  const w = cuaSo372({ nghi: { ve_thap: false, nghi_phut: 15 } }); await ngat372(); const a = await w.khung('prod');
  assert.equal(w.chay(a, 20), null); assert.equal(a.env(), 'prod'); assert.equal(a.toasts.length, 0); assert.equal(w.S.bao.length, 0);
  w.S.nghi = { ve_thap: true, nghi_phut: 15 }; await w.top.jigNghiLai();
  assert.equal(w.chay(a, 0.5), 0.5, 'đã rảnh hơn 15 phút: nhịp kế về'); assert.equal(a.env(), 'sit');
});

test('AC-372 hai khung: B (UAT) gõ phím mỗi phút suốt 20 phút, A đang hiện ở PROD → không bị đẩy về; B thôi gõ thì 15 phút sau về', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('prod'), b = await w.khung('uat');
  assert.equal(w.S.dang, a.me); assert.equal(b.env(), 'uat');
  assert.equal(w.chay(a, 20, () => b.go()), null); assert.equal(a.env(), 'prod'); assert.equal(a.mo().length, 0, 'không cảnh báo');
  assert.equal(w.chay(a, 15), 15); assert.equal(a.env(), 'sit');
});

test('AC-372 gõ trong shell (thanh bên, topbar) cũng là thao tác của cửa sổ', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('prod');
  assert.equal(w.chay(a, 20, () => (w.S.nghe.keydown || []).forEach((f) => f({ type: 'keydown' }))), null); assert.equal(a.env(), 'prod');
});

test('AC-330 bận 16 phút ở PROD: env giữ, không câu báo, không toast; hết bận đủ 15 phút thì về', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('prod');
  a.ctx.jigDangDo = () => 'Sync running';
  assert.equal(w.chay(a, 16), null); assert.equal(a.env(), 'prod'); assert.equal(w.S.bao.length, 0); assert.equal(a.toasts.length, 0);
  a.ctx.jigDangDo = () => '';
  assert.equal(w.chay(a, 14.5), null); assert.equal(a.env(), 'prod');
  assert.equal(w.chay(a, 1), 0.5); assert.equal(a.env(), 'sit'); assert.match(w.S.bao.join(' '), /Back to SIT after 15 min idle on PROD/);
});

test('AC-330 jigDangDo ném lỗi = không bận', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('prod');
  a.ctx.jigDangDo = () => { throw new Error('x'); };
  assert.equal(w.chay(a, 16), 15); assert.equal(a.env(), 'sit');
});

test('AC-372 khung khác (không phải khung đang hiện) bận → khung đang hiện ở PROD không bị đẩy về', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('prod'), b = await w.khung('uat');
  b.ctx.jigDangDo = () => 'Trigger build (still running)';
  assert.equal(w.top.jigBan(), true);
  assert.equal(w.chay(a, 20), null); assert.equal(a.env(), 'prod');
  b.ctx.jigDangDo = () => ''; assert.equal(w.top.jigBan(), false);
});

test('AC-372 khung không hiện không tự đổi env, kể cả khi đang PROD', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('uat'), b = await w.khung('prod');
  assert.equal(w.S.dang, a.me);
  assert.equal(w.chay(b, 20), null); assert.equal(b.env(), 'prod');
});

test('AC-372 phút 14,5: toast warn «Stay on PROD» (ms 0); bấm → 2 phút sau vẫn PROD, đủ 15 phút từ lúc bấm mới về', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('prod');
  assert.equal(w.chay(a, 13.5), null); assert.equal(a.toasts.length, 0, 'chưa tới phút cảnh báo (phut − 1)');
  assert.equal(w.chay(a, 1), null);
  assert.equal(a.mo().length, 1); const t = a.mo()[0];
  assert.equal(t.type, 'warn'); assert.equal(t.o.ms, 0); assert.equal(t.o.action.label, 'Stay on PROD');
  assert.equal(t.msg, 'No activity on PROD for 14 min. Jig switches back to SIT in 1 min.');
  w.now.t += 10000; a.ctx.nghiKiem(); assert.equal(a.toasts.length, 1, 'nhịp sau không thêm toast');
  t.o.action.onClick(); t.dong();
  assert.equal(w.chay(a, 2), null); assert.equal(a.env(), 'prod', '2 phút sau khi bấm: vẫn PROD');
  assert.equal(w.chay(a, 12.5), null); assert.equal(a.env(), 'prod', '14,5 phút sau khi bấm: vẫn PROD');
  assert.equal(a.mo().length, 1, 'cảnh báo lại trước phút cuối');
  assert.equal(w.chay(a, 0.5), 0.5); assert.equal(a.env(), 'sit'); assert.equal(a.mo().length, 0, 'về thì tắt toast');
});

test('AC-372 có thao tác sau cảnh báo → nhịp sau tắt toast', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('prod');
  w.chay(a, 14.5); assert.equal(a.mo().length, 1);
  a.go(); w.chay(a, 0.5); assert.equal(a.mo().length, 0); assert.equal(a.env(), 'prod');
});

test('AC-372 trang không có JIG: cảnh báo qua top.baoNho', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('prod', { midnight: false });
  w.chay(a, 14.5); assert.match(w.S.bao.join(' '), /No activity on PROD for 14 min\. Jig switches back to SIT in 1 min\./);
});

test('AC-372 nghi_phut 5 → về sau 5 phút, 4,5 phút còn PROD', async () => {
  const w = cuaSo372({ nghi: { ve_thap: true, nghi_phut: 5, da_luu: true } }); await ngat372(); const a = await w.khung('prod');
  assert.equal(w.chay(a, 4.5), null); assert.equal(a.env(), 'prod'); assert.match(a.mo()[0].msg, /for 4 min/);
  assert.equal(w.chay(a, 0.5), 0.5); assert.equal(a.env(), 'sit'); assert.match(w.S.bao.join(' '), /after 5 min idle/);
});

test('AC-372 shell: đọc lại /setup/nghi khi cửa sổ hiện lại; jigThaoTac đặt lại mốc', async () => {
  const w = cuaSo372(); await ngat372();
  const n = () => w.S.goi.filter((u) => u === '/setup/nghi').length, truoc = n();
  w.S.nghi = { ve_thap: false, nghi_phut: 30 }; (w.S.nghe.visibilitychange || []).forEach((f) => f({})); await ngat372();
  assert.equal(n(), truoc + 1); assert.deepEqual(w.top.jigNghiCfg(), { bat: false, phut: 30 });
  const m = w.top.jigNghiMoc(); w.now.t += 5 * PHUT; assert.equal(w.top.jigNghiMoc(), m); w.top.jigThaoTac(); assert.equal(w.top.jigNghiMoc(), m + 5 * PHUT);
});

test('AC-372 trang mở lẻ (không shell): mốc tại trang, tự đọc /setup/nghi khi ở PROD', async () => {
  const w = cuaSo372({ shell: false, nghi: { ve_thap: true, nghi_phut: 5 } }); const a = await w.khung('prod');
  assert.equal(w.chay(a, 0.5), null); await ngat372(); assert.ok(w.S.goi.includes('/setup/nghi'));
  assert.equal(w.chay(a, 4), null); assert.equal(a.env(), 'prod');
  a.go(); assert.equal(w.chay(a, 4.5), null, 'gõ phím: mốc mới');
  assert.equal(w.chay(a, 0.5), 0.5); assert.equal(a.env(), 'sit');
});

test('AC-372 nhịp 30 s ở shell: gọi nghiKiem của khung đang hiện; khung không có nghiKiem (SSH, Setup) thì không lỗi', async () => {
  const w = cuaSo372(); await ngat372(); const a = await w.khung('prod');
  const n = w.S.nhip.filter(([ms]) => ms === 30000); assert.equal(n.length, 1);
  w.now.t += 16 * PHUT; n[0][1](); assert.equal(a.env(), 'sit');
  w.S.dang = {}; n[0][1](); w.S.dang = { get nghiKiem() { throw new Error('x'); } }; n[0][1]();
  const l = w.S.nhip.filter(([ms]) => ms === 60000); assert.equal(l.length, 1);
  const t = w.S.goi.length; l[0][1](); await ngat372(); assert.equal(w.S.goi.length, t, 'không ở PROD: không đọc lại');
  w.S.prod = true; l[0][1](); await ngat372(); assert.equal(w.S.goi.length, t + 1, 'ở PROD: đọc lại mỗi 60 s');
});

// ── AC-368 (FR-234, D-77): không còn phiên PROD ở Khung: chip #tb-prod, lệnh Sign in/Renew/Sign out trong Bảng lệnh, toast và nút
// Sign in to PROD… khi cầu trả can_phien_prod, mã chết PROD_KHOA, PP, ppVe, ppKhung, ppLay. ──
const CAM368 = /tb-prod|PROD_KHOA|ppVe|ppKhung|ppToast|ppTuChoi|ppDangNhap|ppDangXuat|ppLay|window\.PP\b|phienProd|dsYeuCau|can_phien_prod|Sign in to PROD|phien-prod|pp-chip|pp-nut|pp-bao/;
const tepUi = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? tepUi(path.join(d, e.name)) : [path.join(d, e.name)]));
test('AC-368 nguồn: ui/** và shell.html không còn chip, lệnh, toast, bộ bọc can_phien_prod hay mã chết của phiên PROD', () => {
  const sai = [];
  for (const f of [path.join(G, 'shell.html'), ...tepUi(path.join(G, 'ui'))]) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((d, i) => { if (CAM368.test(d)) sai.push(path.relative(G, f) + ':' + (i + 1) + ' ' + d.trim().slice(0, 80)); });
  }
  assert.deepEqual(sai, []);
  const ch = fs.readFileSync(path.join(G, 'ui/chung.js'), 'utf8');
  assert.doesNotMatch(ch, /hoiYeuCau|\bPP\b|\bpp[A-Z]\w*/, 'chung.js không còn khối PP, hoiYeuCau');
});

test('AC-368 chung.js chạy thật: nạp, POST bị cầu từ chối kèm can_phien_prod → không gọi /phien-prod, không toast, không nút Sign in to PROD…', async () => {
  const w = cuaSo372(); const a = await w.khung('prod');
  for (const k of ['PP', 'ppLay', 'ppVe', 'ppDangNhap', 'ppDangXuat', 'hoiYeuCau', 'dsYeuCau']) assert.equal(a.me[k], undefined, k);
  a.doc.body.innerHTML += '<form id="f"><p id="loi">Production needs its own sign-in.</p><input data-ma=""><button class="j-nut j-nut--chinh">Save</button></form>';
  w.S.goi.length = 0;
  const r = await a.me.fetch('/sm/luu', { method: 'POST', body: '{}' }); await r.json(); await ngat372();
  assert.deepEqual(w.S.goi.filter((u) => String(u).startsWith('/phien-prod')), []);
  assert.equal(a.toasts.length, 0, 'không toast');
  assert.equal(a.doc.querySelectorAll('.pp-nut,.pp-bao,#pp-chip').length, 0);
  assert.equal(a.doc.querySelector('#f button').disabled, false, 'nút ghi không bị khoá theo phiên');
});

test('AC-368 shell: Bảng lệnh không đọc /phien-prod, không có lệnh Sign in/Renew/Sign out of PROD; topbar chỉ Connections, Activity', () => {
  const sh = fs.readFileSync(path.join(G, 'shell.html'), 'utf8');
  for (const s of ['Renew PROD session', 'Sign out of PROD', 'PROD session ·', 'docPP', 'PPS']) assert.ok(!sh.includes(s), s);
  assert.match(sh, /phai\.append\(window\.ketNoiNut\(document\), window\.hoatDongNut\(document\)\)/);
});

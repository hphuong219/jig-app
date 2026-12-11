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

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

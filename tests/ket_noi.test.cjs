// FR-104: chỉ báo Connections ở shell. Chạy đúng đoạn FR-104 của shell.html và khối #kn-hop trên DOM giả, /ket-noi là đồ giả.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { taoDom, suKien } = require('./dom_gia.cjs');
const doc = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const shell = doc('shell.html');
// AC-509: Fix in Setup đi qua window.jigSetup (khai ở khối workspace, ngoài đoạn FR-104): chạy kèm đúng dòng thật của nó
const JIG_SETUP = shell.match(/^  window\.jigSetup = .*$/m)[0];
const MA = JIG_SETUP + '\n' + shell.slice(shell.indexOf('// ── FR-104'), shell.lastIndexOf('</script>'));
const THAN = shell.slice(shell.indexOf('<div class="kn-hop"'), shell.indexOf('<aside class="hd"'));
const ngat = () => new Promise((r) => setImmediate(r));
const KN = { tieu_de: { tt: 'loi', chu: 'GitLab not working' }, ds: [
  { ma: 'jenkins', ten: 'Jenkins', tt: 'ok', chu: 'Working', luc: '10:05', sua: 'c-jenkins' },
  { ma: 'gitlab', ten: 'GitLab', tt: 'loi', chu: 'Token was rejected (HTTP 401). Create a new one.', luc: '10:05', tu: '09:40', sua: 'c-gitlab' },
  { ma: 'aws', ten: 'AWS', tt: 'vua', chu: 'SSO expires in 23 h', sua: 'c-aws' },
  { ma: 'argo', ten: 'Argo', tt: 'chua', chu: 'Not signed in', sua: 'c-argo' }] };

function mo({ an = false, kn = KN, chuaNap = false } = {}) {
  const d = taoDom({ tuTao: false });
  d.body.innerHTML = THAN;
  d.visibilityState = an ? 'hidden' : 'visible';
  const S = { goi: [], den: [], moO: [], nghe: [] };
  const trang = taoDom({ tuTao: false }); trang.defaultView = { frameElement: null };
  // chuaNap: khung Setup còn about:blank (AC-509), chưa có moO; tai() là lúc trang Setup nạp xong
  const cw = chuaNap ? {} : { moO: (id) => S.moO.push(id) };
  const cd = { contentWindow: cw, addEventListener: (t, f, o) => S.nghe.push({ t, f, o }) };
  S.tai = () => { cw.moO = (id) => S.moO.push(id); const l = S.nghe.filter((x) => x.t === 'load'); S.nghe = S.nghe.filter((x) => x.t !== 'load' || !(x.o && x.o.once)); l.forEach((x) => x.f()); };
  const q = d.querySelector.bind(d); d.querySelector = (s) => (s === '#cd-khung iframe' ? cd : q(s));
  const fetch = async (u) => { S.goi.push(u); return { json: async () => kn }; };
  global.window = {};
  new Function('document', 'fetch', 'chuyen', 'innerWidth', 'setInterval', MA)(d, fetch, (m) => S.den.push(m), 1280, () => 0);
  return { d, S, trang, w: global.window, $: (s) => d.querySelector(s) };
}

test('FR-104 nút ghi chuyện nặng nhất bằng chữ, màu theo mức; app ẩn thì không gọi', async () => {
  const t = mo();
  const b = t.w.ketNoiNut(t.trang); t.trang.body.append(b);
  assert.equal(b.textContent, 'Checking connections…');
  await ngat(); await ngat();
  assert.deepEqual(t.S.goi, ['/ket-noi?kiem=1']);
  assert.equal(b.textContent, 'GitLab not working');
  assert.ok(b.classList.contains('loi'));
  assert.equal(b.getAttribute('aria-label'), 'Connections: GitLab not working');
  const an = mo({ an: true }); await ngat();
  assert.deepEqual(an.S.goi, []);
});

test('FR-104 bấm nút: danh sách từng dịch vụ; vàng có Renew, đỏ có Fix in Setup, lỗi ghi từ lúc nào', async () => {
  const t = mo(); const b = t.w.ketNoiNut(t.trang); t.trang.body.append(b); await ngat(); await ngat();
  b.click();
  assert.equal(t.$('#kn-hop').hidden, false); assert.equal(b.getAttribute('aria-expanded'), 'true');
  const r = t.$('#kn-ds').querySelectorAll('.kn-dong');
  assert.equal(r.length, 4);
  assert.match(r[0].textContent, /^JenkinsWorking · checked 10:05$/);
  assert.match(r[1].textContent, /^GitLabToken was rejected \(HTTP 401\)\. Create a new one\. · since 09:40Fix in Setup$/);
  assert.match(r[2].textContent, /^AWSSSO expires in 23 hRenew$/);
  assert.equal(r[3].querySelectorAll('button').length, 0);
  assert.equal(t.d.activeElement, t.$('#kn-moi'));
  r[1].querySelector('button').click();
  assert.deepEqual(t.S.den, ['cai-dat']); assert.deepEqual(t.S.moO, ['c-gitlab']);
  assert.equal(t.$('#kn-hop').hidden, true); assert.equal(b.getAttribute('aria-expanded'), 'false');
});

test('AC-509 Fix in Setup khi Setup chưa nạp: moO(<mục>) gọi sau load, đúng một lần', async () => {
  const t = mo({ chuaNap: true }); const b = t.w.ketNoiNut(t.trang); t.trang.body.append(b); await ngat(); await ngat();
  b.click(); t.$('#kn-ds').querySelectorAll('.kn-dong')[1].querySelector('button').click();
  assert.deepEqual(t.S.den, ['cai-dat']); assert.deepEqual(t.S.moO, [], 'trang Setup chưa có: chưa gọi được');
  assert.equal(t.$('#kn-hop').hidden, true);
  t.S.tai(); assert.deepEqual(t.S.moO, ['c-gitlab'], 'nạp xong thì tới đúng mục');
  t.S.tai(); assert.deepEqual(t.S.moO, ['c-gitlab'], 'lần nạp sau không gọi lại');
});

test('FR-104 Esc đóng hộp, trả focus về nút; Check now đòi kiểm lại ngay', async () => {
  const t = mo(); const b = t.w.ketNoiNut(t.trang); t.trang.body.append(b); await ngat(); await ngat();
  b.click(); t.$('#kn-moi').click(); await ngat(); await ngat();
  assert.deepEqual(t.S.goi, ['/ket-noi?kiem=1', '/ket-noi?kiem=1&moi=1']);
  t.$('#kn-hop').dispatchEvent(suKien('keydown', { key: 'Escape' }));
  assert.equal(t.$('#kn-hop').hidden, true); assert.equal(t.trang.activeElement, b);
});

// FR-168, M-K1 (Midnight): shell có topbar giữ Connections, Activity ở mép phải; trang trong shell đó không thêm bản thứ hai (JIG_TOPBAR)
test('AC-607 FR-104 mọi màn có đúng một nút Connections ở hàng trên cùng có sẵn, không thêm thanh', () => {
  assert.match(doc('ui/chung.js'), /const cumPhai=nh=>\{try\{if\(window\.top!==window&&window\.top\.JIG_TOPBAR\)return\}catch\(e\)\{\}const kn=window\.top&&window\.top!==window&&window\.top\.ketNoiNut\?\.\(document\);if\(kn\)nh\.append\(kn\)/);
  assert.match(doc('shell.html'), /window\.JIG_TOPBAR = true;/); assert.match(doc('shell.html'), /phai\.append\(window\.ketNoiNut\(document\), window\.hoatDongNut\(document\)\)/);  // AC-607: không còn chip pp (AC-368). FR-131: hàng Project, hay hàng mục khi workspace một Project (ws_trang.test.cjs)
  assert.equal(doc('ui/chung.js').split('cumPhai(').length - 1, 2);
  // Jig Midnight: Setup dựng lại (FR-209) không có hàng nút riêng; Connections ở topbar của shell (M-K1) và ở Setup › Connections
  assert.doesNotMatch(doc('man/setup/trang/setup.js'), /ketNoiNut/);
  assert.match(doc('man/ssh/trang/js/ket-noi.js'), /if \(cum\) cum\.append\(tao\(document\)\);/);
  assert.match(doc('man/ssh/trang/js/THU_TU'), /^ket-noi\.js$/m);
});

// AC-370 (FR-234): dòng «PROD n/m ready» của cầu thay dòng PROD session; Open Setup tới nguồn đầu tiên chưa sẵn sàng
test('AC-370 dòng PROD vẽ chữ của cầu; chưa đủ thì Open Setup gọi jigMoSetup(setup:prod:<nguồn>); không còn Sign in to PROD', async () => {
  const kn = { tieu_de: { tt: 'ok', chu: 'All connected' }, ds: [
    { ma: 'prod', ten: 'PROD', tt: 'vua', rieng: true, chu: 'PROD 2/4 ready · 1 not checked', sua: 'setup:prod:argo' }] };
  const t = mo({ kn }); const den = []; t.w.jigMoSetup = (x) => den.push(x);
  const b = t.w.ketNoiNut(t.trang); t.trang.body.append(b); await ngat(); await ngat();
  b.click();
  const r = t.$('#kn-ds').querySelectorAll('.kn-dong');
  assert.equal(r.length, 1);
  assert.match(r[0].textContent, /^PRODPROD 2\/4 ready · 1 not checkedOpen Setup$/);
  assert.doesNotMatch(r[0].textContent, /Sign in to PROD|Sign out of PROD|Renew/);
  r[0].querySelector('button').click();
  assert.deepEqual(den, ['setup:prod:argo']);
  assert.equal(t.$('#kn-hop').hidden, true);
  const ok = mo({ kn: { ...kn, ds: [{ ...kn.ds[0], tt: 'ok', chu: 'PROD 2/2 ready' }] } });
  const b2 = ok.w.ketNoiNut(ok.trang); ok.trang.body.append(b2); await ngat(); await ngat(); b2.click();
  assert.equal(ok.$('#kn-ds').querySelectorAll('button').length, 0);
  assert.doesNotMatch(MA, /phien_prod|phienProd\(r\.tt/);
});

test('AC-370 Fix in Setup và Renew đi qua jigMoSetup (chờ khung Setup nạp lười), không gọi moO thẳng', async () => {
  const t = mo(); const den = []; t.w.jigMoSetup = (x) => den.push(x);
  const b = t.w.ketNoiNut(t.trang); t.trang.body.append(b); await ngat(); await ngat();
  b.click(); let r = t.$('#kn-ds').querySelectorAll('.kn-dong');
  r[1].querySelector('button').click();
  assert.deepEqual(den, ['c-gitlab']); assert.deepEqual(t.S.moO, []); assert.deepEqual(t.S.den, []);
  assert.equal(t.$('#kn-hop').hidden, true);
  b.click(); r = t.$('#kn-ds').querySelectorAll('.kn-dong');
  r[2].querySelector('button').click();
  assert.deepEqual(den, ['c-gitlab', 'c-aws']); assert.deepEqual(t.S.moO, []);
});

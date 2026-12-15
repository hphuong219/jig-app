// FR-301 (PRD ssh-gitlab-login 2026-12-15) phần trang (man/ssh/trang/sh.js) trong DOM giả với cầu giả (sh_nap.cjs). Phần cầu ở ssh_gitlab_login.py.
// AC-641 (D-G4): «Sign in to GitLab when a terminal opens» ở menu chuột phải tab terminal và menu Host (chuột phải, Shift+F10), mặc định có dấu
// với mọi env (Host PROD cũng vậy); trạng thái lấy từ GET /ssh/them-host gitlab_tat; bấm gửi POST /ssh/gitlab-login {host, bat} và đổi dấu theo phản hồi.
const test = require('node:test');
const assert = require('node:assert');
const { napSsh, suKien } = require('./sh_nap.cjs');

const MAY = [{ ten: 'uat-app-01', dia_chi: 'deploy@10.20.41.11' }, { ten: 'prod-db-01', dia_chi: '10.20.61.5' }];
const st = (phien = {}) => ({ may: MAY, phien, giu: [], giu_so: {}, giu_host: true });
const open1 = () => st({ 'uat-app-01': { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] } });
const INFO = (tat) => ({ env: { 'prod-db-01': 'PROD' }, env_host: { 'prod-db-01': 'PROD', 'uat-app-01': 'UAT' }, bastion: {}, include: true, gitlab_tat: tat });
const LABEL = 'Sign in to GitLab when a terminal opens';

async function nap(tat = []) {
  let off = tat.slice();
  const S = await napSsh({
    status: st(), info: INFO(tat), host: { '/home/u': () => [] },
    tra: (u, b) => {
      if (u !== '/ssh/gitlab-login') return undefined;
      off = b.bat ? off.filter((h) => h !== b.host) : [...new Set([...off, b.host])];
      return { ok: true, tat: off };
    },
  });
  return S;
}
const item = (S) => S.$$('.sh-menu button').find((b) => b.textContent.trim() === LABEL);

test('AC-641: menu chuột phải tab terminal có công tắc GitLab, mặc định có dấu; bấm tắt rồi bật gửi POST /ssh/gitlab-login và đổi dấu', async () => {
  const S = await nap();
  await S.bam('[data-hp]'); await S.bam('[data-h="uat-app-01"]'); await S.trangThai(open1());
  await S.bamPhai('.sh-tab.on');
  const items = S.$$('.sh-menu button').map((b) => b.textContent.trim());
  assert.deepEqual(items.slice(0, 4), ['Extend session…', 'Saved commands…', 'Ports…', 'Disconnect'], 'bốn việc Session giữ chỗ cũ');
  let b = item(S);
  assert.ok(b, 'có mục ' + LABEL);
  assert.equal(b.getAttribute('role'), 'menuitemcheckbox');
  assert.equal(b.getAttribute('aria-checked'), 'true', 'mặc định BẬT');
  await S.bam(b); await S.ngat();
  assert.deepEqual(S.post('/ssh/gitlab-login').pop()[1], { host: 'uat-app-01', bat: false });
  await S.bamPhai('.sh-tab.on');
  b = item(S);
  assert.equal(b.getAttribute('aria-checked'), 'false', 'sau khi tắt bỏ dấu');
  await S.bam(b); await S.ngat();
  assert.deepEqual(S.post('/ssh/gitlab-login').pop()[1], { host: 'uat-app-01', bat: true });
  await S.bamPhai('.sh-tab.on');
  assert.equal(item(S).getAttribute('aria-checked'), 'true');
});

test('AC-641: menu Host (chuột phải hàng Host, Shift+F10): Host PROD mặc định có dấu; Host đã tắt ở cầu (gitlab_tat) không dấu; không mở kết nối', async () => {
  const S = await nap(['uat-app-01']);
  await S.bam('[data-hp]');
  await S.bamPhai('[data-h="prod-db-01"]');
  let b = item(S);
  assert.ok(b, 'menu Host có mục ' + LABEL);
  assert.equal(b.getAttribute('aria-checked'), 'true', 'Host PROD không mặc định khác BẬT');
  assert.equal(S.$$('.sh-menu button')[0].textContent.trim(), 'Connect');
  await S.bam(b); await S.ngat();
  assert.deepEqual(S.post('/ssh/gitlab-login').pop()[1], { host: 'prod-db-01', bat: false });
  assert.equal(S.post('/ssh/mo').length, 0, 'đổi công tắc không mở kết nối, không hỏi gõ PROD');
  assert.equal(S.hop(), null);
  await S.bam('[data-hp]');
  const row = S.$('[data-h="uat-app-01"]');
  row.onkeydown(suKien('keydown', { key: 'F10', shiftKey: true, target: row })); await S.ngat();
  b = item(S);
  assert.equal(b.getAttribute('aria-checked'), 'false', 'Host đã tắt ở cầu');
  await S.bam(b); await S.ngat();
  assert.deepEqual(S.post('/ssh/gitlab-login').pop()[1], { host: 'uat-app-01', bat: true });
});

test('AC-641: cầu từ chối thì báo lỗi, dấu không đổi', async () => {
  const S = await napSsh({ status: st(), info: INFO([]), tra: (u) => (u === '/ssh/gitlab-login' ? { loi: 'This Host is not in ~/.ssh/config.' } : undefined) });
  await S.bam('[data-hp]');
  await S.bamPhai('[data-h="uat-app-01"]');
  await S.bam(item(S)); await S.ngat();
  assert.match(S.doc.body.textContent, /This Host is not in ~\/\.ssh\/config\./);
  await S.bamPhai('[data-h="uat-app-01"]');
  assert.equal(item(S).getAttribute('aria-checked'), 'true');
});

// AC-645 (D-G5, C-G2, C-G4): nút «Open GitLab sign-in» kèm user_code ở hàng tab. Cầu tách mốc jig:gl-ma vào tab.gl của ảnh trạng thái
// (chỉ trong pha đăng nhập: ssh_gitlab_login.py AC-645 đo phần tmux thật); trang chỉ vẽ nút khi pha «ma», origin đúng và chưa quá hạn.
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const libP = import(pathToFileURL(path.join(__dirname, '..', 'trang', 'sh-lib.js')).href);
const GL = 'https://gitlab.devops.systematicfunctions.com';
const URI = GL + '/oauth/device', CODE = 'WXYZ-1234';
const BAD = ['http://gitlab.devops.systematicfunctions.com/oauth/device', GL + '.evil.io/oauth/device', 'https://x@gitlab.devops.systematicfunctions.com/oauth/device',
  GL + ':8443/oauth/device', GL + ':443/oauth/device', 'https://evil.io/oauth/device', GL + '\\@evil.io/', GL, 'javascript:alert(1)//' + GL + '/', ''];
const glSt = (gl, more = []) => st({ 'uat-app-01': { tabs: [{ id: '@1', dang: true, ten: '', host: '', ...(gl ? { gl } : {}) }, ...more], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] } });
const ma = (o = {}) => ({ pha: 'ma', uri: URI, ma: CODE, het: Math.floor(Date.now() / 1000) + 900, ...o });
async function napGl(gl, tra) {
  const S = await napSsh({ status: st(), info: INFO([]), host: { '/home/u': () => [] }, tra });
  await S.bam('[data-hp]'); await S.bam('[data-h="uat-app-01"]'); await S.trangThai(glSt(gl));
  return S;
}

test('AC-645: glOk chỉ nhận https://gitlab.devops.systematicfunctions.com/…: http, .evil.io, userinfo, :8443, :443, host lạ, «\\@», không đường, javascript đều không', async () => {
  const L = await libP;
  assert.equal(L.GL_ORIGIN, GL);
  assert.ok(L.glOk(URI) && L.glOk(URI + '?a=1#b'));
  for (const u of [...BAD, null, 5, ['x'], URI + ' x']) assert.equal(L.glOk(u), false, String(u));
});

test('AC-645: pha «ma», origin đúng → nút «Open GitLab sign-in» kèm user_code; bấm gửi POST /ssh/gitlab-mo {url} (verification_uri)', async () => {
  const S = await napGl(ma(), (u) => (u === '/ssh/gitlab-mo' ? { ok: true } : undefined));
  const b = S.$('.sh-tabs [data-gl]');
  assert.ok(b, 'có nút');
  assert.match(b.textContent, /Open GitLab sign-in/);
  assert.match(b.textContent, /WXYZ-1234/);
  await S.bam(b); await S.ngat();
  assert.deepEqual(S.post('/ssh/gitlab-mo').map((x) => x[1]), [{ url: URI }]);
});

test('AC-645: origin sai (http, .evil.io, userinfo, :8443, :443, host lạ…) hay mã sai khuôn → không có nút', async () => {
  for (const uri of BAD) {
    const S = await napGl(ma({ uri }));
    assert.equal(S.$('[data-gl]'), null, uri);
  }
  for (const code of ['', 'WX;YZ', '<b>x</b>', 'A'.repeat(33)]) {
    const S = await napGl(ma({ ma: code }));
    assert.equal(S.$('[data-gl]'), null, code);
  }
});

test('AC-645: ngoài pha «ma» (bat-dau, xong, loi, mốc shell/tmux → gl rỗng) hay đã quá expires_in → không nút; nút đang hiện thì gỡ khi xong, loi, mốc host', async () => {
  for (const gl of [null, {}, { pha: 'bat-dau' }, { pha: 'xong' }, { pha: 'loi' }, ma({ het: Math.floor(Date.now() / 1000) - 1 }), ma({ het: undefined })]) {
    const S = await napGl(gl);
    assert.equal(S.$('[data-gl]'), null, JSON.stringify(gl));
  }
  for (const next of [{ pha: 'xong' }, { pha: 'loi' }, null]) {
    const S = await napGl(ma());
    assert.ok(S.$('[data-gl]'));
    await S.trangThai(glSt(next));
    assert.equal(S.$('[data-gl]'), null, 'sau ' + JSON.stringify(next));
  }
});

test('AC-645: quá expires_in khi đang hiện → nhịp tick gỡ nút (không chờ ảnh trạng thái mới)', async () => {
  const real = Date.now;
  try {
    const S = await napGl(ma({ het: Math.floor(real() / 1000) + 60 }));
    assert.ok(S.$('[data-gl]'));
    await S.tick();
    assert.ok(S.$('[data-gl]'), 'chưa hết hạn: còn');
    Date.now = () => real() + 61000;
    await S.tick();
    assert.equal(S.$('[data-gl]'), null);
  } finally { Date.now = real; }
});

test('AC-645: nút theo tab đang chọn: tab khác của Host ở pha đăng nhập thì tab này không có nút; cầu từ chối thì báo lỗi', async () => {
  const S = await napGl(null, (u) => (u === '/ssh/gitlab-mo' ? { loi: 'Jig opens only the sign-in page on ' + GL + '.' } : undefined));
  await S.trangThai(glSt(null, [{ id: '@2', dang: false, ten: '', host: '', gl: ma() }]));
  assert.equal(S.$('[data-gl]'), null, 'tab @1 không ở pha đăng nhập');
  await S.trangThai(glSt(ma()));
  await S.bam('[data-gl]'); await S.ngat();
  assert.match(S.doc.body.textContent, /Jig opens only the sign-in page/);
});

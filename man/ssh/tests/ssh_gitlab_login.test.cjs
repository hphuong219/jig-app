// FR-301 (PRD ssh-gitlab-login 2026-12-15) phần trang (man/ssh/trang/sh.js) trong DOM giả với cầu giả (sh_nap.cjs). Phần cầu ở ssh_gitlab_login.py.
// AC-672 (D-G16): công tắc theo Host của AC-641 đã bỏ: không mục «Sign in to GitLab when a terminal opens» ở menu tab hay menu Host, không POST /ssh/gitlab-login.
const test = require('node:test');
const assert = require('node:assert');
const { napSsh } = require('./sh_nap.cjs');

const MAY = [{ ten: 'uat-app-01', dia_chi: 'deploy@10.20.41.11' }, { ten: 'prod-db-01', dia_chi: '10.20.61.5' }];
const st = (phien = {}) => ({ may: MAY, phien, giu: [], giu_so: {}, giu_host: true });
const open1 = () => st({ 'uat-app-01': { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] } });
const INFO = { env: { 'prod-db-01': 'PROD' }, env_host: { 'prod-db-01': 'PROD', 'uat-app-01': 'UAT' }, bastion: {}, include: true };
const LABEL = 'Sign in to GitLab when a terminal opens';
const item = (S) => S.$$('.sh-menu button').find((b) => /GitLab/.test(b.textContent));

test('AC-672: công tắc AC-641 đã gỡ: menu tab không có mục GitLab, hàng Host không có menu, trang không gọi POST /ssh/gitlab-login', async () => {
  const S = await napSsh({ status: st(), info: INFO, host: { '/home/u': () => [] } });
  await S.bam('[data-hp]'); await S.bam('[data-h="uat-app-01"]'); await S.trangThai(open1());
  await S.bamPhai('.sh-tab.on');
  const items = S.$$('.sh-menu button').map((b) => b.textContent.trim());
  assert.deepEqual(items.slice(0, 5), ['Extend session…', 'Saved commands…', 'Ports…', 'Disconnect', 'Rename terminal…'], 'bốn việc Session giữ chỗ cũ, ngay sau là Rename');
  assert.equal(item(S), undefined, 'menu tab không còn mục GitLab');
  await S.bam('[data-hp]');
  await S.bamPhai('[data-h="prod-db-01"]');
  assert.equal(item(S), undefined, 'hàng Host không có mục GitLab');
  const row = S.$('[data-h="uat-app-01"]');
  assert.equal(row.onkeydown || null, null, 'hàng Host không còn Shift+F10 mở menu');
  assert.equal(S.post('/ssh/gitlab-login').length, 0);
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../trang/sh.js'), 'utf8');
  assert.ok(!src.includes('/ssh/gitlab-login') && !src.includes(LABEL) && !src.includes('gitlab_tat'), 'sh.js không còn công tắc');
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
  const S = await napSsh({ status: st(), info: INFO, host: { '/home/u': () => [] }, tra });
  await S.bam('[data-hp]'); await S.bam('[data-h="uat-app-01"]'); await S.trangThai(glSt(gl));
  return S;
}

test('AC-645: glOk chỉ nhận https://gitlab.devops.systematicfunctions.com/…: http, .evil.io, userinfo, :8443, :443, host lạ, «\\@», không đường, javascript đều không', async () => {
  const L = await libP;
  assert.equal(L.GL_ORIGIN, GL);
  assert.ok(L.glOk(URI) && L.glOk(URI + '?a=1#b'));
  for (const u of [...BAD, null, 5, ['x'], URI + ' x']) assert.equal(L.glOk(u), false, String(u));
});

test('AC-645: pha «ma», origin đúng → nút «Open GitLab sign-in» kèm user_code; bấm gửi POST /ssh/gitlab-mo {url} (link có mã, AC-674)', async () => {
  const S = await napGl(ma(), (u) => (u === '/ssh/gitlab-mo' ? { ok: true } : undefined));
  const b = S.$('.sh-tabs [data-gl]');
  assert.ok(b, 'có nút');
  assert.match(b.textContent, /Open GitLab sign-in/);
  assert.match(b.textContent, /WXYZ-1234/);
  await S.bam(b); await S.ngat();
  assert.deepEqual(S.post('/ssh/gitlab-mo').map((x) => x[1]), [{ url: URI + '?user_code=' + CODE }]);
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

// AC-673 (FR-301, D-G14, gộp AC-643): tab đang chọn không có token còn hạn → ở hàng tab: phiên chưa có token (gh 0) là nút «Sign in to GitLab»,
// hết hạn là chỉ báo «GitLab sign-in expired» + nút «Sign in again». Cầu tách mốc jig:gh-<GITLAB_LOGIN_EXPIRES> vào tab.gh (Host không có gitlab-login thì
// không có gh; ssh_gitlab_login.py AC-673 đo phần tmux thật). Không bao giờ tự đăng nhập: chỉ khi bấm mới gửi POST /ssh/tab {lam: 'gitlab-lai'}; cầu hỏi Host
// và trả {lai} (đã chạy lại lệnh tab có pha đăng nhập), {ban, bao} (đang chạy chương trình) hay {loi}.
const BUSY = 'Claude in this tab keeps the old sign-in. Exit it, sign in, then start it again';
const ghSt = (gh, more = [], gl) => st({ 'uat-app-01': { tabs: [{ id: '@1', dang: true, ten: '', host: 'tmux', ...(gh === undefined ? {} : { gh }), ...(gl ? { gl } : {}) }, ...more], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] } });
const nowS = () => Math.floor(Date.now() / 1000);
const lai = (S) => S.post('/ssh/tab').map((x) => x[1]).filter((b) => b.lam === 'gitlab-lai');
async function napGh(gh, tra, more, gl) {
  const S = await napSsh({ status: st(), info: INFO, host: { '/home/u': () => [] }, tra });
  await S.bam('[data-hp]'); await S.bam('[data-h="uat-app-01"]'); await S.trangThai(ghSt(gh, more, gl));
  return S;
}

test('AC-673: glHetHan: gh quá khứ hay 0 → hết hạn; tương lai, không có, sai kiểu → không', async () => {
  const L = await libP;
  const n = 1765800000;
  assert.equal(L.glHetHan({ gh: n - 1 }, n), true);
  assert.equal(L.glHetHan({ gh: n }, n), true);
  assert.equal(L.glHetHan({ gh: 0 }, n), true, 'phiên không có token');
  for (const gh of [n + 60, undefined, null, String(n - 1), NaN, -1, 1.5]) assert.equal(L.glHetHan({ gh }, n), false, String(gh));
  assert.equal(L.glHetHan(null, n), false);
});

test('AC-673: EXPIRES quá khứ → chỉ báo + «Sign in again»; không token (gh 0) → chỉ nút «Sign in to GitLab»; không bấm thì không gửi gì', async () => {
  for (const [gh, nut, het] of [[nowS() - 120, 'Sign in again', true], [0, 'Sign in to GitLab', false]]) {
    const S = await napGh(gh);
    const ind = S.$('.sh-tabs [data-gh-het]'), b = S.$('.sh-tabs [data-gh]');
    assert.equal(!!(ind && /GitLab sign-in expired/.test(ind.textContent)), het, 'chỉ báo hết hạn ' + gh);
    assert.ok(b && b.textContent.trim() === nut, 'có nút ' + nut);
    assert.doesNotMatch(b.getAttribute('data-tip') || '', /gitlab-login|eval/, 'gợi ý không bảo gõ lệnh');
    await S.tick(); await S.tick(); await S.ngat();
    assert.deepEqual(lai(S), [], 'chưa bấm: không POST gitlab-lai');
  }
});

test('AC-673: còn hạn hay không có mốc (Host không có gitlab-login) → không nút; tab khác của Host hết hạn thì tab đang chọn không có; đang ở pha Open GitLab sign-in thì không', async () => {
  for (const gh of [nowS() + 3600, undefined]) {
    const S = await napGh(gh);
    assert.equal(S.$('[data-gh-het]'), null, String(gh));
    assert.equal(S.$('[data-gh]'), null, String(gh));
  }
  const S = await napGh(nowS() + 3600, undefined, [{ id: '@2', dang: false, ten: '', host: 'tmux', gh: 0 }]);
  assert.equal(S.$('[data-gh]'), null, 'tab @1 còn hạn');
  const S2 = await napGh(0, undefined, [], ma());
  assert.ok(S2.$('[data-gl]'), 'nút Open GitLab sign-in');
  assert.equal(S2.$('[data-gh]'), null, 'không chồng chỉ báo hết hạn lên pha đăng nhập');
});

test('AC-673: còn hạn rồi qua giờ hết hạn → nhịp tick hiện chỉ báo (ảnh trạng thái không đổi); ảnh mới không còn gh → gỡ', async () => {
  const real = Date.now;
  try {
    const S = await napGh(Math.floor(real() / 1000) + 60);
    assert.equal(S.$('[data-gh]'), null);
    Date.now = () => real() + 61000;
    await S.tick();
    assert.ok(S.$('[data-gh]'), 'qua hạn: có nút');
    assert.deepEqual(lai(S), [], 'hiện chỉ báo không gõ gì');
    await S.trangThai(ghSt(undefined));
    assert.equal(S.$('[data-gh]'), null);
  } finally { Date.now = real; }
});

test('AC-673: bấm nút → POST /ssh/tab {host, lam: gitlab-lai, id}; cầu báo đang chạy chương trình → hiện đúng câu; lỗi → báo lỗi', async () => {
  let reply = { ok: true, ban: true, bao: BUSY };
  const S = await napGh(nowS() - 10, (u, b) => (u === '/ssh/tab' && b.lam === 'gitlab-lai' ? reply : undefined));
  await S.bam('.sh-tabs [data-gh]'); await S.ngat();
  assert.deepEqual(lai(S), [{ host: 'uat-app-01', lam: 'gitlab-lai', id: '@1' }]);
  assert.ok(S.doc.body.textContent.includes(BUSY), 'câu khi pane đang chạy claude');
  reply = { loi: 'Jig could not check whether this terminal is free, so it did nothing. Try again in a moment.' };
  await S.bam('.sh-tabs [data-gh]'); await S.ngat();
  assert.match(S.doc.body.textContent, /could not check whether this terminal is free/);
  reply = { ok: true, lai: true };
  await S.bam('.sh-tabs [data-gh]'); await S.ngat();
  assert.equal(lai(S).length, 3, 'mỗi lần bấm một POST');
});

// AC-647 (FR-301): End on Host và ✕ tab cuối gửi cùng POST /ssh/tat {tren_host}; cầu thu hồi token GitLab của các phiên trước khi tắt và trả gitlab ok|loi
// (ssh_gitlab_login.py AC-647 đo phần cầu). Trang chỉ nói «Signed out of GitLab» khi ok; loi (Host không trả lời, GitLab không nhận) nói là không đăng xuất được.
const SIGNED = /Signed out of GitLab on uat-app-01\./;
const NOT_OUT = /Jig could not sign out of GitLab on uat-app-01\./;
const toasts = (S) => S.chu('.toasts') || '';

test('AC-647: End on Host → POST /ssh/tat tren_host; gitlab ok → «Signed out of GitLab»; loi → không đăng xuất được; không trường → im; Host không trả lời → chỉ lỗi', async () => {
  const cases = [[{ ok: true, gitlab: 'ok' }, 'ok'], [{ ok: true, gitlab: 'loi' }, 'loi'], [{ ok: true }, 'im'],
    [{ loi: 'Could not end the programs on the Host, so Jig did not disconnect. The Host did not respond.' }, 'host']];
  for (const [reply, want] of cases) {
    const S = await napGh(undefined, (u) => (u === '/ssh/tat' ? reply : undefined));
    await S.bamPhai('.sh-tab.on');
    await S.bam(S.$$('.sh-menu button').find((b) => b.textContent.trim() === 'End on Host'));
    await S.nutHop('End on Host'); await S.ngat();
    assert.deepEqual(S.post('/ssh/tat').pop()[1], { host: 'uat-app-01', tren_host: true }, want);
    const t = toasts(S);
    assert.equal(SIGNED.test(t), want === 'ok', want + ': ' + t);
    assert.equal(NOT_OUT.test(t), want === 'loi', want + ': ' + t);
    if (want === 'host') assert.match(t, /did not disconnect/);
  }
});

test('AC-647: ✕ tab không cuối → POST /ssh/tab dong, không báo GitLab; ✕ tab cuối → POST /ssh/tat tren_host, cùng báo; Detach tab cuối → không tren_host, không báo', async () => {
  const S = await napGh(undefined, (u) => (u === '/ssh/tat' ? { ok: true, gitlab: 'ok' } : u === '/ssh/tab' ? { ok: true } : undefined), [{ id: '@2', dang: false, ten: '', host: 'tmux' }]);
  await S.bam('.sh-tab.on [data-x]'); await S.nutHop('Close window'); await S.ngat();
  assert.deepEqual(S.post('/ssh/tab').pop()[1], { host: 'uat-app-01', lam: 'dong', id: '@1' });
  assert.equal(S.post('/ssh/tat').length, 0, 'tab không cuối không gửi /ssh/tat');
  assert.doesNotMatch(toasts(S), /GitLab/);
  await S.trangThai(ghSt(undefined));
  await S.bam('.sh-tab.on [data-x]'); await S.nutHop('Close window'); await S.ngat();
  assert.deepEqual(S.post('/ssh/tat').pop()[1], { host: 'uat-app-01', tren_host: true });
  assert.match(toasts(S), SIGNED);

  const D = await napGh(undefined, (u) => (u === '/ssh/tat' ? { ok: true } : undefined));
  await D.bam('[data-detach]'); await D.ngat();
  assert.deepEqual(D.post('/ssh/tat').pop()[1], { host: 'uat-app-01' }, 'Detach tab cuối: không tren_host');
  assert.doesNotMatch(toasts(D), /GitLab/);
});

// AC-674 (D-G18): link của nút có sẵn mã. Lệnh Host chọn link (ssh_gitlab_login.py AC-674); trang giữ link khi nó có đúng một user_code bằng mã trên nút,
// không thì ghép lại user_code=<mã>; origin kiểm cả trước và sau.
const LINK = URI + '?user_code=' + CODE;
test('AC-674: glLink giữ link có đúng một user_code trùng mã; lệch, thiếu, hai user_code thì ghép lại user_code=<mã> (bỏ fragment)', async () => {
  const L = await libP;
  assert.equal(L.glLink(LINK, CODE), LINK);
  assert.equal(L.glLink(LINK + '&src=cli', CODE), LINK + '&src=cli');
  assert.equal(L.glLink(URI, CODE), LINK);
  assert.equal(L.glLink(URI + '?user_code=AAAA-0000', CODE), LINK);
  assert.equal(L.glLink(LINK + '&user_code=' + CODE, CODE), LINK);
  assert.equal(L.glLink(URI + '?src=cli#user_code=' + CODE, CODE), URI + '?src=cli&user_code=' + CODE);
  assert.equal(L.glLink('không phải url', CODE), '');
});

test('AC-674: nút gửi link có mã: mốc mang link có mã → gửi nguyên; mốc mang uri trần hay mã khác → gửi link ghép đúng mã trên nút', async () => {
  for (const [uri, want] of [[LINK + '&src=cli', LINK + '&src=cli'], [URI, LINK], [URI + '?user_code=AAAA-0000', LINK]]) {
    const S = await napGl(ma({ uri }), (u) => (u === '/ssh/gitlab-mo' ? { ok: true } : undefined));
    const b = S.$('.sh-tabs [data-gl]');
    assert.ok(b, uri);
    assert.match(b.textContent, /WXYZ-1234/);
    assert.match(b.getAttribute('data-tip'), new RegExp('user_code=' + CODE));
    await S.bam(b); await S.ngat();
    assert.deepEqual(S.post('/ssh/gitlab-mo').map((x) => x[1]), [{ url: want }], uri);
  }
});

test('AC-674: link evil (cả khi có user_code trùng mã) → không có nút', async () => {
  for (const uri of ['https://evil.io/oauth/device?user_code=' + CODE, GL + '.evil.io/oauth/device?user_code=' + CODE, 'http://gitlab.devops.systematicfunctions.com/oauth/device?user_code=' + CODE]) {
    const S = await napGl(ma({ uri }));
    assert.equal(S.$('[data-gl]'), null, uri);
  }
});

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

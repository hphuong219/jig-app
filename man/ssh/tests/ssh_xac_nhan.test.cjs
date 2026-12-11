// FR-171 (AC-264) phía trang màn SSH Midnight, D-09: lưu tệp ở env thấp không hỏi như prototype; Host PREPROD, PROD gõ tên env khi lưu, xoá, tạo, đổi tên, tải lên;
// tên env đã gõ đi ở trường xac_nhan (header X-Fa-Xac-Nhan cho /ssh/len) để cầu kiểm lại (man/ssh/tests/ssh_xac_nhan.py). SSH không hỏi mã (Q-M2).
// Kèm FR-208: màn khác đang mở trong shell (iframe SSH bị ẩn) thì Explorer không đọc lại.
const test = require('node:test');
const assert = require('node:assert');
const { napSsh, suKien } = require('./sh_nap.cjs');

const HOME = '/home/u';
const FS = {
  [HOME]: () => [{ ten: 'app', thu_muc: true, co: 4096, luc: 100 }, { ten: 'notes.md', thu_muc: false, co: 30, luc: 100 }],
  [HOME + '/app']: () => [{ ten: 'a.log', thu_muc: false, co: 10, luc: 100 }],
};
const MAY = [{ ten: 'uat-app-01', dia_chi: '10.20.41.11' }, { ten: 'cfm-prod-db', dia_chi: '10.20.61.5' }];
const phien = (h) => ({ may: MAY, phien: { [h]: { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', tach: [] } }, giu: [], giu_so: {}, giu_host: true });
const info = { env: {}, env_host: { 'uat-app-01': 'UAT', 'cfm-prod-db': 'PROD' }, bastion: {}, include: true };

async function mo(h) {
  const S = await napSsh({ status: phien(h), info, host: FS, tra: (u) => (u === '/ssh/xoa-hoi' ? { ma: 'm1', so: 2 } : undefined) });
  await S.ngat(10);
  return S;
}
const sua = async (S) => {
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  await S.bam('[data-mode="code"]'); await S.ngat(10); // AC-462: .md mở ở Preview
  const ta = S.$('.sh-ed-ta'); ta.value = 'abcd'; ta.oninput(); await S.ngat();
};

test('FR-171 (AC-264), D-09: lưu ở env thấp không hỏi (prototype), gửi ngay, không gõ env, không mã', async () => {
  const S = await mo('uat-app-01');
  await sua(S);
  await S.bam('[data-save]'); await S.ngat(10);
  assert.equal(S.hop(), null, 'D-09: không hộp Save ở env thấp');
  const b = S.post('/ssh/luu').pop()[1];
  assert.equal(b.xac_nhan, ''); assert.equal(b.ma_xn, undefined, 'SSH không hỏi mã');
});

test('FR-171 (AC-264): Host PROD: lưu phải gõ PROD (nút Save khoá tới khi gõ đúng, nút danger), gửi xac_nhan', async () => {
  const S = await mo('cfm-prod-db');
  await sua(S);
  await S.phim('s', { metaKey: true });
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Save notes.md on cfm-prod-db?');
  assert.match(h.textContent, /Type PROD to confirm/);
  const nut = h.querySelectorAll('.modal-foot .btn').pop();
  assert.ok(nut.disabled && nut.classList.contains('danger'));
  await S.goHop('PROD'); assert.ok(!nut.disabled);
  await S.nutHop('Save'); await S.ngat(10);
  assert.equal(S.post('/ssh/luu').pop()[1].xac_nhan, 'PROD');
});

test('FR-171 (AC-264): Host PROD: Delete gõ PROD ngoài cổng 600 ms; gửi xac_nhan cùng mã của /ssh/xoa-hoi', async () => {
  const S = await mo('cfm-prod-db');
  const tree = S.$('[data-tree]');
  await S.bam(`.sh-row[data-p="${HOME}/app"]`); await S.ngat(6);
  S.$(`.sh-row[data-p="${HOME}/app"]`).focus?.();
  tree.onkeydown(suKien('keydown', { key: 'Backspace', metaKey: true, target: tree })); await S.ngat(10);
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Delete app?');
  assert.match(h.textContent, /This deletes ~\/app and the 2 items in it on cfm-prod-db\. It cannot be undone\./);
  assert.match(h.textContent, /Type PROD to confirm/);
  const nut = h.querySelectorAll('.modal-foot .btn').pop();
  await new Promise((r) => setTimeout(r, 650)); await S.ngat();
  assert.ok(nut.disabled, 'qua 600 ms mà chưa gõ PROD: vẫn khoá');
  await S.goHop('PROD'); assert.ok(!nut.disabled);
  await S.nutHop('Delete'); await new Promise((r) => setTimeout(r, 420)); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/xoa').pop()[1], { host: 'cfm-prod-db', ma: 'm1', xac_nhan: 'PROD' });
});

test('FR-171 (AC-264): Host PROD: New File hỏi gõ PROD rồi mới tạo; env thấp tạo ngay như prototype', async () => {
  const S = await mo('cfm-prod-db');
  await S.bam('[data-more]');
  await S.bam(S.$$('.sh-menu button').find((b) => b.textContent.includes('New File')));
  await S.ngat(6);
  const ni = S.$('[data-name]'); ni.value = 'x.txt';
  ni.onkeydown(suKien('keydown', { key: 'Enter', target: ni })); await S.ngat(10);
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Create x.txt?');
  assert.equal(S.post('/ssh/tao').length, 0, 'chưa gửi khi hộp đang mở');
  await S.goHop('PROD'); await S.nutHop('Create'); await S.ngat(10);
  assert.equal(S.post('/ssh/tao').pop()[1].xac_nhan, 'PROD');

  const U = await mo('uat-app-01');
  await U.bam('[data-more]');
  await U.bam(U.$$('.sh-menu button').find((b) => b.textContent.includes('New Folder')));
  await U.ngat(6);
  const n2 = U.$('[data-name]'); n2.value = 'd';
  n2.onkeydown(suKien('keydown', { key: 'Enter', target: n2 })); await U.ngat(10);
  assert.equal(U.hop(), null, 'env thấp: không hộp');
  assert.deepEqual(U.post('/ssh/tao').pop()[1], { host: 'uat-app-01', cha: HOME, ten: 'd', kieu: 'thu_muc', xac_nhan: '' });
});

test('FR-171 (AC-264): Host PROD: tải lên hỏi một lần cho cả lô; huỷ thì hàng đợi rỗng', async () => {
  const S = await mo('cfm-prod-db');
  const fin = S.$('[data-file-in]');
  fin.files = [{ name: 'a.txt', size: 3 }, { name: 'b.txt', size: 4 }];
  fin.onchange({ target: fin }); await S.ngat(6);
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Upload 2 files to cfm-prod-db?');
  assert.match(h.textContent, /Type PROD to confirm/);
  await S.nutHop('Cancel'); await S.ngat(6);
  assert.ok(S.$('[data-q]').hidden, 'không có mục nào trong hàng đợi');
});

test('FR-208 (AC-301): màn khác đang mở trong shell (iframe SSH ẩn) thì Explorer không đếm, không đọc lại; mở lại thì đọc tiếp', async () => {
  const S = await mo('uat-app-01');
  const n0 = S.post('/ssh/thu-muc-nhieu').length;
  S.W.frameElement = { getClientRects: () => [] };
  await S.tick(25); await S.ngat(6);
  assert.equal(S.post('/ssh/thu-muc-nhieu').length, n0, 'ẩn: không lệnh ssh nào');
  S.W.frameElement = { getClientRects: () => [1] };
  await S.tick(10); await S.ngat(6);
  assert.equal(S.post('/ssh/thu-muc-nhieu').length, n0 + 1);
  delete S.W.frameElement;
});

test('FR-208 (AC-301, «giữ ô đang gõ»): ảnh trạng thái mới qua SSE không dựng lại Explorer cùng host (ô Go to Folder giữ chữ) và không vẽ lại tab tệp đang sửa', async () => {
  const S = await mo('uat-app-01');
  S.$('[data-go]').onclick(); await S.ngat();
  const gi = S.$('[data-gi]'); gi.value = '~/ap';
  await S.trangThai({ ...phien('uat-app-01'), giu_so: { x: 1 } });
  assert.equal(S.$('[data-gi]'), gi, 'cùng ô nhập'); assert.equal(gi.value, '~/ap'); assert.ok(!S.$('[data-goto]').hidden, 'ô Go to Folder vẫn mở');
  gi.onkeydown(suKien('keydown', { key: 'Escape', target: gi })); await S.ngat();
  await sua(S);
  const st = S.$('[data-fstate]');
  await S.trangThai({ ...phien('uat-app-01'), giu_so: { x: 2 } });
  assert.equal(S.$('[data-fstate]'), st, 'tab tệp không vẽ lại');
  assert.equal(S.chu('[data-fstate]'), 'Unsaved changes');
});

test('FR-205 (L2, FR-66 1.22): ảnh trạng thái đổi kết nối của tab terminal đang chọn thì vẽ dải Connection lost; nối lại thì gỡ', async () => {
  const S = await mo('uat-app-01');
  const k = (ket) => ({ ...phien('uat-app-01'), phien: { 'uat-app-01': { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: ket, tu_noi: false, tach: [] } } });
  await S.trangThai(k('dut'));
  assert.match(S.chu('.sh-lost'), /Connection lost\./);
  assert.equal(S.chu('[data-reconnect]'), 'Reconnect now');
  await S.trangThai(k('xong'));
  assert.equal(S.$('.sh-lost'), null);
});

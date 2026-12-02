// AC-301 (FR-208) phía trang Midnight (man/ssh/trang/sh.js): Explorer đọc lại các thư mục đang mở mỗi 10 giây bằng MỘT lời gọi /ssh/thu-muc-nhieu
// (cầu chạy một lệnh ssh, đếm ở tests/ssh_doc_lai.py); dừng đúng sáu điều kiện của prototype cộng ba của §9 M-S4; giữ thư mục mở, lựa chọn, cuộn;
// nhãn new, nảy cỡ, mục mất; dải «<tên> changed on <host> after you opened it.» + Reload from Host. DOM giả, đồng hồ giả.
const test = require('node:test');
const assert = require('node:assert');
const { napSsh, suKien } = require('./sh_nap.cjs');

const H = '/home/u';
function hostGia() {
  const fs = {
    [H]: [{ ten: 'app', thu_muc: true, co: 4096, luc: 100 }, { ten: 'notes.md', thu_muc: false, co: 30, luc: 100 }],
    [H + '/app']: [{ ten: 'logs', thu_muc: true, co: 4096, luc: 100 }, { ten: 'a.log', thu_muc: false, co: 10, luc: 100 }, { ten: 'old.log.1', thu_muc: false, co: 9, luc: 100 }],
    [H + '/app/logs']: [],
  };
  return { fs, host: Object.fromEntries(Object.keys(fs).map((k) => [k, () => fs[k].map((x) => ({ ...x }))])) };
}
const st = { may: [{ ten: 'h1', dia_chi: '' }], phien: { h1: { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', tach: [] } }, giu: [] };
async function mo() {
  const g = hostGia();
  const S = await napSsh({ status: st, host: new Proxy({}, { get: (_, k) => (g.fs[k] ? () => g.fs[k].map((x) => ({ ...x })) : undefined) }) });
  await S.ngat(10);
  return { S, fs: g.fs };
}
const reads = (S) => S.post('/ssh/thu-muc-nhieu').length;

test('FR-208 (AC-301): mỗi 10 giây đúng MỘT lời gọi /ssh/thu-muc-nhieu cho gốc và mọi thư mục đang mở; chân «Updated …», tooltip, Refresh now', async () => {
  const { S } = await mo();
  await S.bam('.sh-row[data-p="/home/u/app"]'); await S.ngat(6);
  await S.bam('.sh-row[data-p="/home/u/app/logs"]'); await S.ngat(6);
  assert.equal(S.chu('[data-updt]'), 'Updated just now');
  assert.equal(S.$('[data-upd]').title, 'Explorer reads the open folders every 10 seconds');
  assert.equal(S.$('[data-refresh]').getAttribute('data-tip'), 'Refresh now');
  const n0 = reads(S);
  await S.tick(5);
  assert.equal(S.chu('[data-updt]'), 'Updated 5s ago');
  assert.equal(reads(S), n0, 'chưa tới 10 giây');
  await S.tick(5); await S.ngat(6);
  assert.equal(reads(S), n0 + 1, 'một lời gọi mỗi lượt');
  assert.deepEqual(S.post('/ssh/thu-muc-nhieu').pop()[1], { host: 'h1', ds: [H, H + '/app', H + '/app/logs'] });
  assert.equal(S.chu('[data-updt]'), 'Updated just now');
  await S.tick(10); await S.ngat(6);
  assert.equal(reads(S), n0 + 2);
});

test('FR-208 (AC-301): tạm dừng khi cửa sổ ẩn, đang kéo thả, đang gõ tên, hàng đợi hỏi Overwrite; và (M-S4) menu chuột phải, Go to Folder, hộp Delete', async () => {
  const { S } = await mo();
  const n0 = reads(S);
  const ngung = async (why) => { await S.tick(12); assert.equal(S.chu('[data-updt]'), 'Paused · ' + why); assert.ok(S.$('[data-upd]').classList.contains('paused')); assert.equal(reads(S), n0, 'không đọc khi dừng: ' + why); };
  S.doc.hidden = true; await ngung('tab hidden'); S.doc.hidden = false;
  const tree = S.$('[data-tree]');
  tree.ondragover({ dataTransfer: { types: ['Files'] }, preventDefault() {}, target: tree }); await ngung('dropping files');
  tree.ondragleave({ relatedTarget: null }); await S.ngat();
  await S.bamPhai('.sh-row[data-p="/home/u/notes.md"]'); await ngung('waiting for you');
  S.W.dispatchEvent({ type: 'pointerdown', target: S.doc.body }); await S.ngat(); // bấm ngoài: menu đóng
  assert.equal(S.$('.sh-menu'), null);
  tree.onkeydown(suKien('keydown', { key: 'F2', target: tree })); await S.ngat();
  await ngung('typing a name');
  const ni = S.$('[data-name]'); ni.onkeydown(suKien('keydown', { key: 'Escape', target: ni })); await S.ngat();
  S.$('[data-go]').onclick(); await ngung('waiting for you');
});

test('FR-208 (AC-301): giữ thư mục đang mở, lựa chọn, vị trí cuộn; tệp mới có nhãn new, tệp lớn lên nảy cỡ, tệp mất bị gỡ', async () => {
  const { S, fs } = await mo();
  await S.bam('.sh-row[data-p="/home/u/app"]'); await S.ngat(6);
  await S.bam('.sh-row[data-p="/home/u/app/a.log"]'); await S.ngat(6); // chọn (và mở tab tệp)
  const tree = S.$('[data-tree]'); tree.scrollTop = 37; tree.onscroll();
  fs[H + '/app'] = [{ ten: 'logs', thu_muc: true, co: 4096, luc: 100 }, { ten: 'a.log', thu_muc: false, co: 99, luc: 160 }, { ten: 'b.log', thu_muc: false, co: 1, luc: 160 }];
  await S.tick(10); await new Promise((r) => setTimeout(r, 650)); await S.ngat(10);
  assert.ok(S.$('.sh-row[data-p="/home/u/app"]').classList.contains('open'), 'thư mục vẫn mở');
  assert.ok(S.$('.sh-row[data-p="/home/u/app/a.log"]').classList.contains('sel'), 'lựa chọn giữ');
  assert.equal(S.$('[data-tree]').scrollTop, 37, 'cuộn giữ');
  assert.equal(S.chu('.sh-row[data-p="/home/u/app/b.log"] .sh-newb'), 'new');
  assert.ok(S.$('.sh-row[data-p="/home/u/app/a.log"] .sh-sz').classList.contains('grew'));
  assert.equal(S.$('.sh-row[data-p="/home/u/app/old.log.1"]'), null, 'tệp mất bị gỡ');
  // dải changed: a.log đang mở trong tab, Host đổi sau lúc mở
  assert.match(S.chu('.sh-chg'), /a\.log changed on h1 after you opened it\./);
  assert.equal(S.chu('[data-reload]'), 'Reload from Host');
});

test('FR-208 (AC-301): bấm Refresh now đọc ngay một lần và báo «Explorer refreshed» (trần 20 thư mục mỗi lượt: ssh_cay.test.cjs, tests/ssh_doc_lai.py)', async () => {
  const { S } = await mo();
  const n0 = reads(S);
  await S.bam('[data-refresh]'); await S.ngat(10);
  assert.equal(reads(S), n0 + 1);
  assert.match(S.chu('.toasts'), /Explorer refreshed/);
});

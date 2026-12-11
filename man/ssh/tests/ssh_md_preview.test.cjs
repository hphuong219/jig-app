// AC-462 (FR-91, M-S1): màn /ssh Midnight mở .md/.markdown ở Preview qua mọi lối đi qua openFile() (cây, Go to file, mo-tep, tạo/đổi tên,
// mở lại workspace) như trang 1.22 (js/soan.js mdMacDinh). Mở kèm số dòng (kết quả Find in Folder) thì vào Code và nhảy dòng.
// Tab đã mở giữ chế độ người dùng chọn; nút Code vẫn chuyển được; .html và tệp khác vẫn mở Code. DOM giả, cầu giả (sh_nap.cjs).
const test = require('node:test');
const assert = require('node:assert');
const { napSsh } = require('./sh_nap.cjs');

const HOME = '/home/u';
const FS = { [HOME]: () => [
  { ten: 'app', thu_muc: true, co: 4096, luc: 100 }, { ten: 'notes.md', thu_muc: false, co: 30, luc: 100 },
  { ten: 'GUIDE.markdown', thu_muc: false, co: 30, luc: 100 }, { ten: 'page.html', thu_muc: false, co: 60, luc: 100 }, { ten: 'run.sh', thu_muc: false, co: 10, luc: 100 },
] };
const MD = { kieu: 'chu', co: 30, chu: '# Notes\n\nline 2\nline 3\n', ban: '1 30', sua: true, ly_do: '', crlf: false };
const TEP = { [HOME + '/notes.md']: MD, [HOME + '/GUIDE.markdown']: MD, [HOME + '/page.html']: { kieu: 'chu', co: 40, chu: '<!doctype html><p>x</p>', ban: '1 40', sua: true, ly_do: '', crlf: false } };
const st = { may: [{ ten: 'uat-app-01', dia_chi: '10.20.41.11' }], phien: { 'uat-app-01': { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', tach: [] } }, giu: [], giu_so: {}, giu_host: true };
const nap = (tra) => napSsh({ status: st, host: FS, tep: TEP, tra });
const lenh = async (S, k, v) => { S.W.dispatchEvent({ type: 'message', origin: S.W.location.origin, source: S.W.parent, data: { jig: 'lenh', k, v } }); await S.ngat(10); };
const mode = (S) => S.$$('[data-mode]').find((b) => b.getAttribute('aria-selected') === 'true')?.getAttribute('data-mode');
const laPreview = (S) => { assert.equal(mode(S), 'preview'); assert.ok(S.$('article.sh-md'), 'có article.sh-md'); assert.equal(S.$('.sh-ed-ta'), null, 'không có ô soạn'); };
const laCode = (S) => { assert.equal(mode(S), 'code'); assert.equal(S.$('article.sh-md'), null, 'không có Preview'); assert.ok(S.$('.sh-ed-ta'), 'có ô soạn'); };

test('AC-462 falsifier 1: bấm notes.md hay GUIDE.markdown trong cây mở Preview, không mở ô soạn; nút Code vẫn chuyển được', async () => {
  const S = await nap(); await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  laPreview(S);
  assert.match(S.chu('article.sh-md'), /Notes/);
  await S.bam('[data-mode="code"]'); await S.ngat(10);
  laCode(S);
  await S.bam(`.sh-row[data-p="${HOME}/GUIDE.markdown"]`); await S.ngat(10);
  laPreview(S);
});

test('AC-462 falsifier 2: chọn Code, rời sang tab khác rồi quay lại (cây hay tab) vẫn là Code', async () => {
  const S = await nap(); await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  await S.bam('[data-mode="code"]'); await S.ngat(10);
  laCode(S);
  await S.bam(S.$$('.sh-tab').find((t) => !t.classList.contains('file') && !t.classList.contains('sh-new'))); await S.ngat(10);
  assert.equal(S.$('[data-mode]'), null, 'đang ở tab terminal');
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  laCode(S);
  await S.bam(S.$$('.sh-tab').find((t) => !t.classList.contains('file') && !t.classList.contains('sh-new'))); await S.ngat(10);
  await S.bam('.sh-tab.file'); await S.ngat(10);
  laCode(S);
  // ngược lại: tab đang Preview mở lại từ cây vẫn Preview
  await S.bam('[data-mode="preview"]'); await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/page.html"]`); await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  laPreview(S);
});

test('AC-462 falsifier 3: mở notes.md từ kết quả Find in Folder (có số dòng) vào Code, kể cả khi tab đang Preview', async () => {
  const S = await nap((u, b) => (u === '/ssh/tim' && b && b.kieu === 'chu' ? { ds: [{ tep: 'notes.md', dong: 3, chu: 'line 2' }] } : undefined));
  await S.ngat(10);
  const tim = async () => {
    await lenh(S, 'tim-thu-muc');
    const q = S.hop().querySelector('[data-q]'); q.value = 'line'; await q.onkeydown({ key: 'Enter' }); await S.ngat(10);
    await S.bam(S.hop().querySelector('[data-k="0"]')); await S.ngat(10);
  };
  await tim();
  laCode(S);
  // tab đã mở ở Preview: mở có dòng thì chuyển về Code
  await S.bam('[data-mode="preview"]'); await S.ngat(10);
  laPreview(S);
  await tim();
  laCode(S);
});

test('AC-462 falsifier 4: page.html và tệp khác vẫn mở Code; lệnh mo-tep mở .md ở Preview', async () => {
  const S = await nap(); await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/page.html"]`); await S.ngat(10);
  laCode(S);
  assert.equal(S.$('iframe.sh-html'), null);
  await S.bam(`.sh-row[data-p="${HOME}/run.sh"]`); await S.ngat(10);
  assert.equal(S.$('[data-mode]'), null, '.sh không có Code/Preview');
  assert.ok(S.$('.sh-ed-ta'));
  await lenh(S, 'mo-tep', HOME + '/GUIDE.markdown');
  laPreview(S);
});

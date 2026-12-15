// D-19 (Q-M4), D-39, D-40: tính năng 1.22 của màn SSH mà prototype không vẽ, giữ trong component của prototype. DOM giả, cầu giả (sh_nap.cjs).
// Khôi phục không gian (màn rỗng, hộp Reopen), Show diff (menu tab tệp, hộp Overwrite), Wrap và cỡ chữ editor, Run JS (nút đầu tệp, sandbox),
// cổng đang nghe trong Ports, lệnh Bảng lệnh của tab tệp. Phần thuần (diff, dòng tóm tắt, cỡ chữ, CSP xem trước) thử trực tiếp sh-lib.js.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { napSsh } = require('./sh_nap.cjs');

const HOME = '/home/u';
const FS = { [HOME]: () => [{ ten: 'app', thu_muc: true, co: 4096, luc: 100 }, { ten: 'notes.md', thu_muc: false, co: 30, luc: 100 }, { ten: 'page.html', thu_muc: false, co: 60, luc: 100 }] };
const MAY = [{ ten: 'uat-app-01', dia_chi: '10.20.41.11' }, { ten: 'sit-app-01', dia_chi: '10.20.21.11' }];
const st = (phien = {}) => ({ may: MAY, phien, giu: [], giu_so: {}, giu_host: true });
const open1 = (tabs = [{ id: '@1', dang: true, ten: '' }]) => st({ 'uat-app-01': { tabs, ket_noi: 'xong', tach: [] } });
const lib = () => import(pathToFileURL(path.join(__dirname, '..', 'trang', 'sh-lib.js')).href);
const lenh = async (S, k, v) => { (S.W.__lenh || []); await S.ngat(); };

test('D-19 Show diff: lineDiff theo dòng như 1.22 (bỏ đầu, cuối trùng; − là bản Host, + là bản đang sửa), câu dẫn', async () => {
  const L = await lib();
  const d = L.lineDiff(['a', 'b', 'c', 'd'], ['a', 'b', 'x', 'd']);
  assert.equal(d.dau, 2);
  assert.deepEqual(d.ra.map((r) => r.join('')).sort(), ['+x', '-c']);
  assert.equal(L.diffNote(d), 'Lines with − are on the Host. Lines with + are your edits. From line 3.');
  assert.equal(L.diffNote(L.lineDiff(['a'], ['a'])), 'The two versions are identical.');
  const big = L.lineDiff(Array.from({ length: 2100 }, (_, i) => 'h' + i), Array.from({ length: 2100 }, (_, i) => 'm' + i));
  assert.equal(big.ra.length, 4200, 'quá 4 triệu ô: liệt kê thô, không treo');
});

test('D-19 khôi phục không gian, Run JS, cỡ chữ: phần thuần của sh-lib', async () => {
  const L = await lib();
  assert.equal(L.wsLine({ so_tab: 2, so_tep: 1, so_cong: 0, con: true }), '2 terminals, 1 file, still running');
  assert.equal(L.wsLine({ so_tab: 1, so_tep: 0, so_cong: 3, con: false }), '1 terminal, 3 ports');
  assert.equal(L.edSize(13, 1), 14); assert.equal(L.edSize(20, 1), 20); assert.equal(L.edSize(11, -1), 11);
  const h = L.previewDoc('<!doctype html><p>x', false);
  assert.ok(h.startsWith('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\''), 'CSP đứng sau doctype, trước nội dung');
  assert.ok(!h.includes('localStorage'), 'Run JS tắt: không kho tạm');
  assert.ok(L.previewDoc('<p>x', true).includes('localStorage'), 'Run JS bật: kho tạm cho localStorage');
  assert.ok(L.isOuter('https://x/a.js') && L.isOuter('//x/a.js') && L.isOuter('#a') && !L.isOuter('lib/a.js'));
  assert.equal(L.assetName('a%20b.css?v=1'), 'a b.css');
});

test('D-40 (D-19): màn rỗng có «Reopen last workspace…» khi cầu còn ảnh; hộp liệt kê Host; Reopen gửi Host đã chọn; Not now bỏ ảnh', async () => {
  const WS = { host: [{ host: 'uat-app-01', so_tab: 2, so_tep: 1, so_cong: 0, con: true, luc: 2 }, { host: 'sit-app-01', so_tab: 1, so_tep: 0, so_cong: 0, con: false, luc: 1 }] };
  const S = await napSsh({ status: st(), host: FS, tra: (u) => (u === '/ssh/khong-gian' ? WS : u === '/ssh/khoi-phuc' ? { ok: true, mo: { 'uat-app-01': { tep: [HOME + '/notes.md'], cay: HOME } }, loi_host: {} } : undefined) });
  assert.equal(S.chu('[data-reopen]'), 'Reopen last workspace…');
  assert.ok(S.$('[data-reopen]').classList.contains('btn') && S.$('[data-reopen]').classList.contains('ghost') && S.$('[data-reopen]').classList.contains('sm'));
  await S.bam('[data-reopen]');
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Reopen your last workspace?');
  assert.deepEqual(h.querySelectorAll('.sh-ws b').map((b) => b.textContent), ['uat-app-01', 'sit-app-01']);
  assert.match(h.textContent, /2 terminals, 1 file, still running/);
  const c = h.querySelectorAll('.sh-ws .check')[1]; c.checked = false; c.onchange(); // bỏ chọn sit-app-01
  await S.nutHop('Reopen'); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/khoi-phuc').pop()[1], { hosts: ['uat-app-01'] });
  assert.equal(S.kho['sh-root:uat-app-01'], JSON.stringify(HOME), 'gốc cây của lần trước');
  // Host mở lại: Explorer sẵn sàng thì mở tệp của lần trước
  await S.trangThai(open1()); await S.ngat(20);
  assert.ok(S.post('/ssh/tep').some(([, b]) => b.duong === HOME + '/notes.md'), 'tệp của lần trước được mở');
  assert.ok(S.$('.sh-tab.file'), 'tab tệp mở lại');

  const S2 = await napSsh({ status: st(), host: FS, tra: (u) => (u === '/ssh/khong-gian' ? WS : undefined) });
  await S2.bam('[data-reopen]'); await S2.nutHop('Not now'); await S2.ngat();
  assert.equal(S2.post('/ssh/khong-gian/bo').length, 1);
  assert.equal(S2.$('[data-reopen]'), null, 'bỏ ảnh thì nút mất');
});

test('D-40: không có ảnh cũ hay đã có Phiên thì màn rỗng đúng prototype (không có nút Reopen)', async () => {
  const S = await napSsh({ status: st(), host: FS, tra: (u) => (u === '/ssh/khong-gian' ? { host: [] } : undefined) });
  assert.equal(S.$('[data-reopen]'), null);
});

test('D-10, D-40: mở tệp, đóng tệp, đổi gốc cây thì báo cầu không gian (chỉ đường dẫn) sau 1,5 giây', async () => {
  const S = await napSsh({ status: open1(), host: FS });
  await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  await new Promise((r) => setTimeout(r, 1700)); await S.ngat();
  assert.deepEqual(S.post('/ssh/khong-gian').pop()[1], { host: 'uat-app-01', tep: [HOME + '/notes.md'], cay: HOME });
});

test('D-39 (D-19): chuột phải tab tệp: Show diff, Reload from Host, Wrap Lines, Smaller/Larger Text, Download, Copy Path, Close, đóng nhiều (FR-138); Show diff mở hộp − +', async () => {
  const S = await napSsh({ status: open1(), host: FS, tep: { [HOME + '/notes.md']: { kieu: 'chu', co: 3, chu: 'a\nb\nc', ban: '1 3', sua: true, ly_do: '', crlf: false } } });
  await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  await S.bam('[data-mode="code"]'); await S.ngat(10); // AC-462: .md mở ở Preview
  const ta = S.$('.sh-ed-ta'); ta.value = 'a\nX\nc'; ta.oninput(); await S.ngat();
  await S.bamPhai('.sh-tab.file');
  const items = S.$$('.sh-menu button').map((b) => b.textContent.trim().replace(/⌘.*$/, ''));
  assert.deepEqual(items, ['Show diff', 'Reload from Host', 'Wrap Lines', 'Smaller Text', 'Larger Text', 'Download', 'Copy Path', 'Close', 'Close All to the Left', 'Close All to the Right', 'Close All Files']);
  assert.equal(S.$$('.sh-menu hr').length, 3);
  const left = S.$$('.sh-menu button')[8];
  assert.ok(left.disabled && left.getAttribute('title') === 'No files to the left.', 'FR-138: một tệp thì Left khoá kèm lý do');
  assert.equal(S.$$('.sh-menu button')[2].getAttribute('role'), 'menuitemcheckbox');
  await S.bam(S.$$('.sh-menu button')[0]); await S.ngat(10);
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Changes in notes.md');
  assert.match(h.textContent, /Lines with − are on the Host\. Lines with \+ are your edits\. From line 2\./);
  assert.deepEqual(h.querySelectorAll('.sh-diff .del').map((n) => n.textContent), ['- b']);
  assert.deepEqual(h.querySelectorAll('.sh-diff .add').map((n) => n.textContent), ['+ X']);
  await S.nutHop('Close');
  // Wrap và cỡ chữ nhớ qua lần mở sau
  await S.bamPhai('.sh-tab.file'); await S.bam(S.$$('.sh-menu button')[2]);
  assert.equal(S.kho['jig-m-sh-wrap'], 'true');
  await S.bamPhai('.sh-tab.file'); await S.bam(S.$$('.sh-menu button')[4]);
  assert.equal(S.kho['jig-m-sh-ed-co'], '14');
});

test('D-39 (D-19): Overwrite của prototype có thêm Show diff; xem xong quay lại hộp Overwrite', async () => {
  const S = await napSsh({ status: open1(), host: FS, tra: (u) => (u === '/ssh/luu' ? { doi: true } : undefined) });
  await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  await S.bam('[data-mode="code"]'); await S.ngat(10); // AC-462: .md mở ở Preview
  const ta = S.$('.sh-ed-ta'); ta.value = 'zz'; ta.oninput(); await S.ngat();
  await S.bam('[data-save]'); await S.ngat(10);
  let h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Overwrite notes.md on uat-app-01?');
  assert.deepEqual(h.querySelectorAll('.modal-foot .btn').map((b) => b.textContent.trim()), ['Cancel', 'Show diff', 'Overwrite']);
  await S.nutHop('Show diff'); await S.ngat(10);
  assert.equal(S.hop().querySelector('h2').textContent, 'Changes in notes.md');
  await S.nutHop('Close'); await S.ngat(10);
  h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Overwrite notes.md on uat-app-01?', 'quay lại hộp Overwrite');
  await S.nutHop('Overwrite'); await S.ngat(10);
  assert.equal(S.post('/ssh/luu').pop()[1].de, true);
});

test('D-39 (D-19): Run JS chỉ ở Preview của tệp .html; tắt thì sandbox rỗng; bật thì allow-scripts và nhớ; menu tab có Run JS ✓', async () => {
  const S = await napSsh({ status: open1(), host: FS, tep: { [HOME + '/page.html']: { kieu: 'chu', co: 40, chu: '<!doctype html><p>x</p><script>1</script>', ban: '1 40', sua: true, ly_do: '', crlf: false } } });
  await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/page.html"]`); await S.ngat(10);
  assert.equal(S.$('[data-runjs]'), null, 'Code: không có Run JS');
  await S.bam('[data-mode="preview"]'); await S.ngat(10);
  assert.equal(S.chu('[data-runjs]'), 'Run JS');
  assert.equal(S.$('[data-runjs]').getAttribute('aria-pressed'), 'false');
  assert.equal(S.$('iframe.sh-html').getAttribute('sandbox'), '');
  await S.bam('[data-runjs]'); await S.ngat(10);
  assert.equal(S.kho['jig-m-sh-js'], 'true');
  assert.equal(S.$('[data-runjs]').getAttribute('aria-pressed'), 'true');
  assert.equal(S.$('iframe.sh-html').getAttribute('sandbox'), 'allow-scripts');
  await S.bamPhai('.sh-tab.file');
  const js = S.$$('.sh-menu button').find((b) => b.textContent.trim() === 'Run JS');
  assert.ok(js && js.getAttribute('aria-checked') === 'true');
});

test('D-19: Ports có cổng đang nghe trên Host, Forward một lần bấm (1.22 cong.js)', async () => {
  const S = await napSsh({ status: open1(), host: FS, tra: (u) => (u.startsWith('/ssh/cong/nghe') ? { nghe: [{ xa: 5432, dich: 'localhost', mac: 5433, da: false, ten: 'postgres' }, { xa: 8080, dich: 'localhost', mac: 8080, da: true }] } : u.startsWith('/ssh/cong?') ? { cong: [], luu: [] } : u === '/ssh/cong' ? { ok: true, cong: [] } : undefined) });
  await S.ngat(10);
  await S.bamPhai('.sh-tab.on'); await S.bam(S.$$('.sh-menu button')[2]); await S.ngat(10);
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Ports on uat-app-01');
  assert.match(h.textContent, /Listening on the Host/);
  const b = h.querySelector('[data-fw]');
  assert.equal(b.textContent, 'Forward to Mac 5433');
  assert.match(h.textContent, /Mac 8080/);
  await S.bam(b); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/cong').pop()[1], { host: 'uat-app-01', kieu: 'L', mac: 5433, xa: 5432, dich: 'localhost' });
});

test('D-10: Bảng lệnh: detach là tách tab đang chọn; tep-nut xem đổi Code/Preview; tab chuyển giữa tab tệp', async () => {
  const S = await napSsh({ status: open1([{ id: '@1', dang: true, ten: '' }, { id: '@2', dang: false, ten: '' }]), host: FS });
  await S.ngat(10);
  const send = async (k, v) => { (S.W.__nghe || []); const ev = { origin: S.W.location.origin, source: S.W.parent, data: { jig: 'lenh', k, v } }; S.W.dispatchEvent({ type: 'message', ...ev }); await S.ngat(10); };
  await send('detach');
  assert.deepEqual(S.post('/ssh/tab').filter(([, b]) => b.lam === 'tach').pop()[1], { host: 'uat-app-01', lam: 'tach', id: '@1' });
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  assert.ok(S.$('.sh-md'), 'AC-462: .md mở ở Preview');
  await send('tep-nut', 'xem');
  assert.equal(S.$('.sh-md'), null, 'Toggle Preview: về Code');
  await send('tep-nut', 'xem');
  assert.ok(S.$('.sh-md'), 'Toggle Preview: Markdown xem trước');
});

test('FR-138 (1.22, D-19): Close All Files hỏi một lần cho mọi tệp chưa lưu (Discard All, Cancel, Save All); Save All lưu rồi đóng, tệp lưu hỏng ở lại kèm câu báo', async () => {
  const FS2 = { [HOME]: () => ['a', 'b', 'c', 'd'].map((n) => ({ ten: n + '.txt', thu_muc: false, co: 3, luc: 100 })) };
  const S = await napSsh({ status: open1(), host: FS2, tra: (u, b) => (u === '/ssh/luu' ? (b.duong.endsWith('/c.txt') ? { doi: true } : { ok: true, ban: '2 1' }) : undefined) });
  await S.ngat(10);
  for (const n of ['a', 'b', 'c', 'd']) { await S.bam(`.sh-row[data-p="${HOME}/${n}.txt"]`); await S.ngat(10); }
  const edit = async (n) => { await S.bam(S.$$('.sh-tab.file').find((t) => t.textContent.includes(n + '.txt'))); await S.ngat(6); const ta = S.$('.sh-ed-ta'); ta.value = 'SUA'; ta.oninput(); await S.ngat(); };
  await edit('b'); await edit('c');
  // Close All to the Left của c: a, b; b chưa lưu nên hỏi
  await S.bamPhai(S.$$('.sh-tab.file').find((t) => t.textContent.includes('c.txt')));
  await S.bam(S.$$('.sh-menu button').find((b) => b.textContent.trim() === 'Close All to the Left')); await S.ngat(6);
  let h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Save changes to 1 file?');
  assert.deepEqual(h.querySelectorAll('.modal-foot .btn').map((b) => b.textContent.trim()), ['Discard All', 'Cancel', 'Save All']);
  assert.deepEqual(h.querySelectorAll('.sh-names li').map((n) => n.textContent), ['b.txt']);
  await S.nutHop('Cancel'); await S.ngat(6);
  assert.equal(S.$$('.sh-tab.file').length, 4, 'Cancel không đóng gì');
  await S.bamPhai(S.$$('.sh-tab.file').find((t) => t.textContent.includes('c.txt')));
  await S.bam(S.$$('.sh-menu button').find((b) => b.textContent.trim() === 'Close All to the Left')); await S.ngat(6);
  await S.nutHop('Discard All'); await S.ngat(6);
  assert.deepEqual(S.$$('.sh-tab.file').map((t) => t.textContent.trim()), ['c.txt', 'd.txt'], 'a, b đóng; Discard All không lưu');
  assert.equal(S.post('/ssh/luu').length, 0);
  // Close All Files từ Bảng lệnh: c chưa lưu, lưu bị xung đột (doi) nên c ở lại
  const ev = { type: 'message', origin: S.W.location.origin, source: S.W.parent, data: { jig: 'lenh', k: 'dong-nhieu', v: 'het' } };
  S.W.dispatchEvent(ev); await S.ngat(6);
  assert.equal(S.hop().querySelector('h2').textContent, 'Save changes to 1 file?');
  await S.nutHop('Save All'); await S.ngat(10);
  if (S.hop()) { await S.nutHop('Cancel'); await S.ngat(10); } // hộp Overwrite của c: không ghi đè
  assert.deepEqual(S.$$('.sh-tab.file').map((t) => t.textContent.trim()), ['c.txt']);
  assert.match(S.chu('.toasts'), /1 file stayed open because it is not saved\./);
});

test('FR-205 (AC-298), FR-80 của 1.22: đóng tab terminal: hộp của prototype, con trỏ ở Cancel, nói lệnh còn chạy; số :n của tab khác không đánh lại', async () => {
  const S = await napSsh({ status: open1([{ id: '@1', dang: false, ten: '' }, { id: '@2', dang: false, ten: '' }, { id: '@3', dang: true, ten: '' }]), host: FS, tra: (u, b) => (u === '/ssh/tab' && b && b.lam === 'chay' ? { ok: true, ranh: false, lenh: 'sleep' } : undefined) });
  await S.ngat(10);
  const ten = () => S.$$('.sh-tab').filter((t) => !t.classList.contains('sh-new') && !t.classList.contains('file')).map((t) => t.textContent.trim());
  assert.deepEqual(ten(), ['uat-app-01', 'uat-app-01:2', 'uat-app-01:3']);
  await S.bam(S.$$('.sh-tab [data-x]')[1]); await S.ngat(10);
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Close uat-app-01?');
  assert.match(h.textContent, /“sleep” is still running in this terminal\. Closing the terminal stops it\./);
  await S.nutHop('Close window'); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/tab').filter(([, b]) => b.lam === 'dong').pop()[1], { host: 'uat-app-01', lam: 'dong', id: '@2' });
  await S.trangThai(open1([{ id: '@1', dang: false, ten: '' }, { id: '@3', dang: true, ten: '' }]));
  assert.deepEqual(ten(), ['uat-app-01', 'uat-app-01:3'], 'tab :3 giữ số');
});

test('FR-138 (1.22): Shift+F10 trên tab tệp mở menu ngay dưới tab; Esc đóng menu, con trỏ về tab; chuột phải tab tệp không đổi tệp đang xem', async () => {
  const S = await napSsh({ status: open1(), host: FS });
  await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/page.html"]`); await S.ngat(10);
  const t0 = S.$$('.sh-tab.file')[0];
  await S.bamPhai(t0);
  assert.equal(S.chu('.sh-tab.file.on'), 'page.html', 'tệp đang xem không đổi');
  assert.ok(S.$('.sh-menu'));
  const nut = S.$$('.sh-menu button').find((b) => !b.disabled);
  S.noi(nut, require('./sh_nap.cjs').suKien('keydown', { key: 'Escape', target: nut })); await S.ngat();
  assert.equal(S.$('.sh-menu'), null);
  const t1 = S.$$('.sh-tab.file')[0];
  t1.onkeydown(require('./sh_nap.cjs').suKien('keydown', { key: 'F10', shiftKey: true, target: t1 })); await S.ngat();
  assert.ok(S.$('.sh-menu'), 'Shift+F10 mở menu');
  assert.equal(S.$$('.sh-menu button').find((b) => b.textContent.trim() === 'Close All to the Left').getAttribute('title'), 'No files to the left.');
});

test('FR-206 (AC-299): Find folder… của Bảng lệnh (lệnh tim-thu-muc-ten) tìm thư mục theo tên trên Host, chọn là đặt gốc cây', async () => {
  const FS3 = { ...FS, [HOME + '/app/logs']: () => [{ ten: 'x.log', thu_muc: false, co: 3, luc: 100 }], [HOME + '/app']: () => [{ ten: 'logs', thu_muc: true, co: 4096, luc: 100 }] };
  const S = await napSsh({ status: open1(), host: FS3, tra: (u, b) => (u === '/ssh/tim' && b && b.kieu === 'thu_muc' ? { ds: ['.', './app', './app/logs'] } : undefined) });
  await S.ngat(10);
  S.W.dispatchEvent({ type: 'message', origin: S.W.location.origin, source: S.W.parent, data: { jig: 'lenh', k: 'tim-thu-muc-ten' } }); await S.ngat(10);
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Find Folder');
  assert.deepEqual(S.post('/ssh/tim').pop()[1], { host: 'uat-app-01', duong: HOME, kieu: 'thu_muc' });
  assert.deepEqual(h.querySelectorAll('[data-j] b').map((b) => b.textContent), ['app', 'logs']);
  await S.bam(h.querySelectorAll('[data-j]')[1]); await S.ngat(10);
  assert.equal(S.$('.sh-crumb.on').textContent, 'logs', 'chọn là đặt gốc cây');
});

test('D-39 (AC-53 của 1.22): chốt giành phím: app báo xem trước nhận focus mà không vừa có cú bấm hay kích hoạt thì tắt Run JS và báo; vừa kích hoạt app thì không', async () => {
  const S = await napSsh({ status: open1(), host: FS, tep: { [HOME + '/page.html']: { kieu: 'chu', co: 40, chu: '<p>x</p>', ban: '1 40', sua: true, ly_do: '', crlf: false } } });
  await S.ngat(10);
  assert.equal(typeof S.W.jigGianh, 'function'); assert.equal(typeof S.W.jigBam, 'function');
  await S.bam(`.sh-row[data-p="${HOME}/page.html"]`); await S.ngat(10);
  await S.bam('[data-mode="preview"]'); await S.ngat(10);
  await S.bam('[data-runjs]'); await S.ngat(10);
  assert.equal(S.kho['jig-m-sh-js'], 'true');
  S.W.jigBam(); S.W.jigGianh(Date.now()); await S.ngat(10);
  assert.equal(S.kho['jig-m-sh-js'], 'true', 'app vừa được kích hoạt: không phải giành');
  await new Promise((r) => setTimeout(r, 450));
  S.W.jigGianh(Date.now()); await S.ngat(10);
  assert.equal(S.kho['jig-m-sh-js'], 'false', 'giành: Run JS tắt');
  assert.match(S.chu('.toasts'), /A preview tried to take your keyboard\. Scripts are off until you turn Run JS back on\./);
  assert.equal(S.$('iframe.sh-html').getAttribute('sandbox'), '');
});

test('FR-138 (1.22): đóng tab khác thì editor của tệp đang xem không bị gỡ rồi gắn lại (giữ chỗ cuộn, con trỏ)', async () => {
  const S = await napSsh({ status: open1(), host: FS });
  await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  await S.bam(`.sh-row[data-p="${HOME}/page.html"]`); await S.ngat(10);
  const ed = S.$('.sh-body .sh-ed'); let go = 0; const r0 = ed.remove.bind(ed); ed.remove = () => { go++; r0(); };
  await S.bamPhai(S.$$('.sh-tab.file')[1]);
  await S.bam(S.$$('.sh-menu button').find((b) => b.textContent.trim() === 'Close All to the Left')); await S.ngat(10);
  assert.deepEqual(S.$$('.sh-tab.file').map((t) => t.textContent.trim()), ['page.html']);
  assert.equal(S.$('.sh-body .sh-ed'), ed, 'cùng một editor');
  assert.equal(go, 0, 'không gỡ khỏi trang');
  assert.ok(S.$('.sh-body').children.indexOf(S.$('.sh-fh')) < S.$('.sh-body').children.indexOf(ed), 'đầu tệp vẫn đứng trước editor');
});

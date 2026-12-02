// AC-300 (FR-207): Jump into folder, ↑ Up one level, ← Back trên màn SSH Midnight (man/ssh/trang/sh.js), DOM giả, cầu giả.
// Jump đặt thư mục làm gốc (Set as Tree Root), cây trượt vào (sh-rooted, shRoot 320 ms); Up lên thư mục cha, khoá ở /; Back về gốc trước,
// khoá khi lịch sử rỗng; lịch sử theo Host, trong phiên. Kèm breadcrumb (~, gộp … khi hơn 4 đoạn) và phần thuần ở sh-lib.js.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { napSsh } = require('./sh_nap.cjs');

const H = '/home/u';
const dir = (...names) => () => names.map((n) => (n.endsWith('/') ? { ten: n.slice(0, -1), thu_muc: true, co: 4096, luc: 1 } : { ten: n, thu_muc: false, co: 5, luc: 1 }));
const fs1 = {
  '/': dir('etc/', 'home/', 'var/'), '/home': dir('u/'), [H]: dir('app/', 'notes.md'), [H + '/app']: dir('logs/', 'deep/', 'app.yaml'),
  [H + '/app/logs']: dir('a.log'), [H + '/app/deep']: dir('x/'), [H + '/app/deep/x']: dir('y/'), [H + '/app/deep/x/y']: dir('z.txt'),
};
const st = { may: [{ ten: 'h1', dia_chi: '' }], phien: { h1: { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', tach: [] } }, giu: [] };

async function mo() {
  const S = await napSsh({ status: st, host: fs1 });
  await S.ngat(10);
  return S;
}
const root = (S) => S.$('.sh-crumb.on').getAttribute('data-cr');

test('FR-207 (AC-300): Jump into folder đặt thư mục làm gốc, cây trượt vào; Back về gốc trước; lịch sử rỗng thì Back khoá', async () => {
  const S = await mo();
  assert.equal(root(S), H);
  assert.ok(S.$('[data-back]').disabled, 'lịch sử rỗng: Back khoá');
  assert.equal(S.$('[data-back]').getAttribute('data-tip'), 'Back');
  await S.bam('.sh-row[data-p="/home/u/app"] [data-a="jump"]'); await S.ngat(6);
  assert.equal(root(S), H + '/app');
  assert.ok(S.$('.sh-tree').classList.contains('sh-rooted'), 'shRoot chạy');
  assert.ok(!S.$('[data-back]').disabled);
  assert.equal(S.chu('[data-count]'), '3 items');
  assert.equal(S.kho['sh-root:h1'], JSON.stringify(H + '/app'), 'nhớ gốc theo Host (FR-87 của 1.22)');
  await S.bam('[data-back]'); await S.ngat(6);
  assert.equal(root(S), H);
  assert.ok(S.$('[data-back]').disabled, 'Back không ghi thêm lịch sử');
});

test('FR-207 (AC-300): ↑ Up one level lên cha và ghi lịch sử; ở / thì Up khoá', async () => {
  const S = await mo();
  assert.equal(S.$('[data-upl]').getAttribute('data-tip'), 'Up one level');
  await S.bam('[data-upl]'); await S.ngat(6);
  assert.equal(root(S), '/home');
  await S.bam('[data-upl]'); await S.ngat(6);
  assert.equal(root(S), '/');
  assert.ok(S.$('[data-upl]').disabled, 'ở / thì Up khoá');
  await S.bam('[data-back]'); await S.ngat(6); assert.equal(root(S), '/home');
  await S.bam('[data-back]'); await S.ngat(6); assert.equal(root(S), H);
  assert.ok(S.$('[data-back]').disabled);
});

test('FR-206, FR-207 (AC-300): breadcrumb bắt đầu bằng ~ dưới home, gộp … khi hơn 4 đoạn (title liệt kê đoạn bị gộp), bấm đoạn là đặt gốc', async () => {
  const S = await mo();
  assert.deepEqual(S.$$('.sh-crumb').map((b) => b.textContent), ['~']);
  await S.bam('.sh-row[data-p="/home/u/app"] [data-a="jump"]'); await S.ngat(6);
  await S.bam('.sh-row[data-p="/home/u/app/deep"] [data-a="jump"]'); await S.ngat(6);
  await S.bam('.sh-row[data-p="/home/u/app/deep/x"] [data-a="jump"]'); await S.ngat(6);
  await S.bam('.sh-row[data-p="/home/u/app/deep/x/y"] [data-a="jump"]'); await S.ngat(6);
  const cr = S.$$('.sh-crumb');
  assert.deepEqual(cr.map((b) => b.textContent), ['~', '…', 'x', 'y']);
  assert.equal(cr[1].getAttribute('title'), 'app/deep');
  assert.equal(cr[3].getAttribute('title'), H + '/app/deep/x/y');
  await S.bam(cr[1]); await S.ngat(6);
  assert.equal(root(S), H + '/app/deep');
  // lịch sử theo Host: 5 lần đặt gốc thì Back 5 lần về ~
  for (let i = 0; i < 5; i++) { await S.bam('[data-back]'); await S.ngat(6); }
  assert.equal(root(S), H);
});

test('FR-206, FR-207 (AC-300): Go to Folder ⌘⇧R thay hàng đường dẫn, điền ~gốc/, Tab gợi ý, Enter đi tới, sai thì «No such folder: …»', async () => {
  const S = await mo();
  assert.equal(S.$('[data-go]').getAttribute('data-tip'), 'Go to Folder ⌘⇧R');
  await S.phim('r', { metaKey: true, shiftKey: true });
  const g = S.$('[data-goto]'), i = S.$('[data-gi]');
  assert.ok(!g.hidden && S.$('.sh-path').hidden);
  assert.equal(i.value, '~/');
  assert.equal(i.getAttribute('placeholder'), 'Path · Tab suggests folders');
  assert.match(S.chu('[data-updt]'), /^Paused · /, 'M-S4: ô Go to Folder đang mở thì Explorer không đọc lại');
  i.value = '~/a'; await i.onkeydown({ key: 'Tab', preventDefault() {}, stopPropagation() {} }); await S.ngat();
  assert.equal(i.value, '~/app/', 'một gợi ý thì tự điền');
  i.value = '~/app/zz'; await i.onkeydown({ key: 'Tab', preventDefault() {}, stopPropagation() {} }); await S.ngat();
  assert.equal(S.chu('[data-goerr]'), 'No folder starts with that.');
  i.value = '~/nope'; await i.onkeydown({ key: 'Enter', preventDefault() {}, stopPropagation() {} }); await S.ngat(6);
  assert.equal(S.chu('[data-goerr]'), 'No such folder: ~/nope');
  i.value = 'app/logs'; await i.onkeydown({ key: 'Enter', preventDefault() {}, stopPropagation() {} }); await S.ngat(6);
  assert.equal(root(S), H + '/app/logs');
  assert.ok(S.$('[data-goto]').hidden && !S.$('.sh-path').hidden);
});

test('FR-207 (AC-300): phần thuần: resolve, parent, crumbs, rows (Reading…, This folder is empty., List cut), batchDirs ≤ 20', async () => {
  const L = await import(pathToFileURL(path.join(__dirname, '..', 'trang', 'sh-lib.js')).href);
  assert.equal(L.resolve('/a/b', '../c/./d', '/home/u'), '/a/c/d');
  assert.equal(L.resolve('/a', '~/x', '/home/u'), '/home/u/x');
  assert.equal(L.resolve('/a', '/', '/home/u'), '/');
  assert.equal(L.parent('/a'), '/'); assert.equal(L.parent('/'), '/');
  assert.equal(L.tilde('/home/u/a', '/home/u'), '~/a'); assert.equal(L.tilde('/home/uu', '/home/u'), '/home/uu');
  assert.deepEqual(L.crumbs('/', '/home/u').map((c) => c.n), ['/']);
  assert.deepEqual(L.crumbs('/var/log/nginx/old/x', '/home/u').map((c) => c.n), ['/', '…', 'old', 'x']);
  const x = { root: '/r', open: new Set(['/r', '/r/a', '/r/b']), hidden: false, edit: null, dirs: new Map([['/r', { ds: [{ ten: 'a', thu_muc: true }, { ten: 'b', thu_muc: true }, { ten: 'c', thu_muc: true }] }], ['/r/b', { ds: [], cat: false }]]) };
  assert.deepEqual(L.rows(x).map((r) => r.note || r.p), ['/r/a', 'Reading…', '/r/b', 'This folder is empty.', '/r/c']);
  x.dirs.set('/r/a', { ds: [{ ten: 'f', thu_muc: false }], cat: true });
  assert.ok(L.rows(x).some((r) => r.note === 'Showing the first 1 items. List cut.'), 'M-S10: câu List cut của 1.22');
  const many = { root: '/r', open: new Set(Array.from({ length: 30 }, (_, i) => '/r/d' + i)) };
  const b = L.batchDirs(many);
  assert.equal(b.length, 20); assert.equal(b[0], '/r');
  const hid = { root: '/r', open: new Set(['/r/a/b']) }; // cha /r/a đang gập: không đọc
  assert.deepEqual(L.batchDirs(hid), ['/r']);
  assert.equal(L.REFRESH, 10); assert.deepEqual([L.W_DEF, L.W_MIN, L.W_MAX], [300, 200, 520]);
  assert.deepEqual([L.FRESH_MS, L.GREW_MS, L.GOTO_FILE_MAX, L.FIND_MAX, L.FIND_CUT], [6000, 2500, 40, 60, 140]);
});

test('FR-206 (kiểm kê SSH mục B, title hàng): thư mục `<tên> · <n> items · <giờ>` theo số cầu đếm (so), chưa đọc vẫn có số; tệp `<tên> · <cỡ> · <giờ>`', async () => {
  const so = { '/': dir('home/'), '/home': dir('u/'), [H]: () => [{ ten: 'app', thu_muc: true, co: 4096, luc: 1, so: 1 }, { ten: 'rong', thu_muc: true, co: 4096, luc: 1, so: 0 }, { ten: 'khoa', thu_muc: true, co: 4096, luc: 1 }, { ten: 'a.txt', thu_muc: false, co: 5, luc: 1 }] };
  const S = await napSsh({ status: st, host: so });
  await S.ngat(10);
  const t = (p) => S.$(`.sh-row[data-p="${p}"]`).getAttribute('title').split(' · ').slice(0, 2).join(' · ');
  assert.equal(t(H + '/app'), 'app · 1 item', 'thư mục chưa mở vẫn có số mục (cầu đếm cùng lượt ls)');
  assert.equal(t(H + '/rong'), 'rong · 0 items');
  assert.equal(S.$(`.sh-row[data-p="${H}/khoa"]`).getAttribute('title').split(' · ').length, 2, 'thư mục cầu không đếm được (không đọc được): không đoán số');
  assert.equal(t(H + '/a.txt'), 'a.txt · 5 B');
});

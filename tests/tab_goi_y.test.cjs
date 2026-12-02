// AC-181 (FR-85): Tab gợi ý thư mục ở ô Go to Folder của Explorer. Chạy đúng khối mã thật trong shell.html trên DOM giả
// (tests/dom_gia.cjs), dựng từ đúng đoạn HTML của ô trong shell.html; cầu /ssh/thu-muc là đồ giả trả tay.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { taoDom, suKien } = require('./dom_gia.cjs');

const SHELL = fs.readFileSync(path.join(__dirname, '..', 'shell.html'), 'utf8');
const cat = (a, b) => { const i = SHELL.indexOf(a), j = SHELL.indexOf(b, i); assert.ok(i >= 0 && j > i, 'không thấy ' + a); return SHELL.slice(i, j); };
const KHOI = cat('  const suaDuong = () =>', "  addEventListener('resize', () => { dongGoi();");
const HTML = cat('<div class="st-vet"', '<div class="st-ds"');
const ngat = () => new Promise((r) => setImmediate(r));

const tm = (...t) => t.map((ten) => ({ ten, thu_muc: true }));
const tep = (...t) => t.map((ten) => ({ ten, thu_muc: false }));

// host: thư mục cha -> danh sách | {loi} | hàm trả Promise (để trả tay, thử câu trả lời đến muộn)
function dung(host = {}, { F = { host: 'srv', duong: '/home/u' } } = {}) {
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = HTML;
  const S = { hoi: [], di: [], chon: null };
  const o = doc.querySelector('#st-duong');
  o.setSelectionRange = (a, b) => { S.chon = [a, b]; };
  const tao = (t, x, c) => { const n = doc.createElement(t); if (x != null) n.textContent = x; if (c) n.className = c; return n; };
  const postTim = async (d, t) => {
    S.hoi.push([d, t.host, t.duong]); const x = host[t.duong];
    if (typeof x === 'function') return x();
    if (x === undefined) return { loi: 'This path does not exist on the Host.' };
    return x.loi ? x : { duong: '/abs', ds: x.ds || x, cat: !!x.cat, tran: 2000 };
  };
  const code = `let F=S.F;const stDuong=document.querySelector("#st-duong");${KHOI};return {suaDuong,xongSua,tachGoi,locGoi}`;
  const h = new Function('document', 'tao', 'vet', 'S', 'guiTep', 'postTim', code)(doc, tao, doc.querySelector('#st-vet'), { ...S, F }, (m) => S.di.push(m), postTim);
  const phim = async (key, them = {}) => { const e = suKien('keydown', { key, ...them }); o.onkeydown(e); await ngat(); await ngat(); return e; };
  const go = async (v) => { o.value = v; o.dispatchEvent(suKien('input')); await ngat(); };
  const muc = () => doc.querySelector('#st-goi-ds').children;
  const hop = doc.querySelector('#st-goi');
  return Object.assign(S, { doc, o, h, phim, go, muc, hop, bao: doc.querySelector('#st-goi-bao'), them: doc.querySelector('#st-goi-them'), mo: () => !hop.hidden });
}
const moO = (s, v) => { s.h.suaDuong(); s.o.value = v; };

test('AC-181 một thư mục khớp: Tab hỏi đúng thư mục cha trên Host đang chọn, điền cha/ten/, con trỏ ở cuối, không mở danh sách', async () => {
  const s = dung({ '~/': [...tm('projects', 'Downloads'), ...tep('profile.txt')] });
  moO(s, '~/pro');
  const e = await s.phim('Tab');
  assert.ok(e.defaultPrevented, 'Tab không được rời ô');
  assert.deepEqual(s.hoi, [['/ssh/thu-muc', 'srv', '~/']]);
  assert.equal(s.o.value, '~/projects/');
  assert.deepEqual(s.chon, [11, 11]);
  assert.equal(s.mo(), false); assert.equal(s.o.getAttribute('aria-expanded'), 'false');
  assert.equal(s.bao.hidden, true);
});

test('AC-181 chỉ lấy thư mục, thư mục ẩn chỉ khi tiền tố mở bằng dấu chấm; đúng hoa thường trước, không có mới so không phân biệt', async () => {
  const s = dung({ '/r/': [...tm('.cache', 'cfg', 'Cfg2', 'app'), ...tep('c.txt', '.config')] });
  assert.deepEqual(s.h.locGoi([...tm('.cache', 'cfg', 'Cfg2'), ...tep('c.txt')], 'c'), ['cfg']);
  assert.deepEqual(s.h.locGoi([...tm('.cache', 'Cfg2', 'Cache'), ...tep('c.txt')], 'c'), ['Cfg2', 'Cache'], 'không có khớp đúng hoa thường thì không phân biệt');
  assert.deepEqual(s.h.locGoi([...tm('.cache', 'cfg'), ...tep('.config')], '.'), ['.cache'], 'tiền tố . thì có thư mục ẩn, vẫn không có tệp');
  assert.deepEqual(s.h.locGoi(tm('.cache', 'cfg'), ''), ['cfg'], 'tiền tố rỗng không có thư mục ẩn');
  moO(s, '/r/.'); await s.phim('Tab');
  assert.equal(s.o.value, '/r/.cache/');
});

test('AC-181 ~ một mình hỏi ~/ ; đường không có / hỏi thư mục nhà (chuỗi rỗng) như /ssh/thu-muc; / là gốc', async () => {
  const s = dung({ '~/': tm('work'), '': tm('projects'), '/': tm('etc', 'usr') });
  moO(s, '~'); await s.phim('Tab'); assert.equal(s.o.value, '~/work/');
  moO(s, 'proj'); await s.phim('Tab'); assert.equal(s.o.value, 'projects/');
  moO(s, '/u'); await s.phim('Tab'); assert.equal(s.o.value, '/usr/');
  assert.deepEqual(s.hoi.map((x) => x[2]), ['~/', '', '/']);
});

test('AC-181 nhiều thư mục khớp: điền phần chung dài nhất, mở listbox ngay dưới ô với option, aria-expanded true', async () => {
  const s = dung({ '/w/': [...tm('factory-agent', 'factory-agent-jig-tab', 'fe', 'zz'), ...tep('factory.txt')] });
  moO(s, '/w/fa'); await s.phim('Tab');
  assert.equal(s.o.value, '/w/factory-agent');
  assert.ok(s.mo()); assert.equal(s.o.getAttribute('aria-expanded'), 'true'); assert.equal(s.o.getAttribute('role'), 'combobox');
  assert.equal(s.doc.querySelector('#st-goi-ds').getAttribute('role'), 'listbox');
  assert.equal(s.o.getAttribute('aria-controls'), 'st-goi-ds');
  assert.deepEqual(s.muc().map((n) => n.textContent), ['factory-agent/', 'factory-agent-jig-tab/']);
  assert.ok(s.muc().every((n) => n.getAttribute('role') === 'option' && n.getAttribute('aria-selected') === 'false'));
  assert.ok(s.hop.classList.contains('j-menu'));
  assert.equal(s.them.hidden, true);
});

test('AC-181 phần chung theo kiểu không phân biệt hoa thường thay chữ đã gõ bằng chữ đúng của tên', async () => {
  const s = dung({ '/': tm('Documents', 'Docker') });
  moO(s, '/doc'); await s.phim('Tab');
  assert.equal(s.o.value, '/Doc'); assert.ok(s.mo());
});

test('AC-181 Tab/↓ chọn mục kế (vòng về đầu), Shift+Tab/↑ mục trước, aria-activedescendant theo mục chọn; danh sách mở thì Tab không hỏi lại Host', async () => {
  const s = dung({ '/w/': tm('a1', 'a2', 'a3') });
  moO(s, '/w/a'); await s.phim('Tab');
  const id = () => s.o.getAttribute('aria-activedescendant'), sel = () => s.muc().map((n) => n.getAttribute('aria-selected')).indexOf('true');
  assert.equal(id(), null);
  let e = await s.phim('Tab'); assert.ok(e.defaultPrevented); assert.equal(sel(), 0); assert.equal(id(), s.muc()[0].id);
  await s.phim('ArrowDown'); assert.equal(sel(), 1);
  await s.phim('Tab'); assert.equal(sel(), 2);
  await s.phim('Tab'); assert.equal(sel(), 0, 'vòng về đầu');
  e = await s.phim('Tab', { shiftKey: true }); assert.ok(e.defaultPrevented); assert.equal(sel(), 2, 'Shift+Tab vòng về cuối');
  await s.phim('ArrowUp'); assert.equal(sel(), 1); assert.equal(id(), s.muc()[1].id);
  assert.equal(s.hoi.length, 1, 'chuyển mục không hỏi Host');
  assert.equal(s.o.value, '/w/a', 'chuyển mục chưa đổi chữ');
});

test('AC-181 Shift+Tab khi danh sách chưa mở cũng gợi ý, không rời ô; ↑↓ khi chưa có danh sách không làm gì', async () => {
  const s = dung({ '/w/': tm('a1', 'b') });
  moO(s, '/w/a');
  const d = await s.phim('ArrowDown'); assert.ok(!d.defaultPrevented); assert.equal(s.hoi.length, 0);
  const e = await s.phim('Tab', { shiftKey: true }); assert.ok(e.defaultPrevented); assert.equal(s.o.value, '/w/a1/');
});

test('AC-181 Enter khi đang chọn một gợi ý: điền …/ten/, đóng danh sách, vẫn ở trong ô, không đi tới; Enter lần nữa mới đi tới', async () => {
  const s = dung({ '/w/': tm('a1', 'a2'), '/w/a2/': tm('src', 'docs') });
  moO(s, '/w/a'); await s.phim('Tab'); await s.phim('Tab'); await s.phim('Tab');
  const e = await s.phim('Enter');
  assert.ok(e.defaultPrevented);
  assert.equal(s.o.value, '/w/a2/'); assert.equal(s.mo(), false); assert.equal(s.o.hidden, false); assert.equal(s.doc.activeElement, s.o);
  assert.deepEqual(s.di, [], 'chưa đi tới');
  await s.phim('Tab'); assert.deepEqual(s.muc().map((n) => n.textContent), ['src/', 'docs/'], 'Tab tiếp gợi ý cấp sau');
  await s.phim('Escape'); await s.phim('Enter');
  assert.deepEqual(s.di, [{ lam: 'vao', duong: '/w/a2/' }]);
});

test('AC-181 Enter khi danh sách mở mà chưa chọn mục: đi tới thư mục đang gõ như cũ', async () => {
  const s = dung({ '/w/': tm('a1', 'a2') });
  moO(s, '/w/a'); await s.phim('Tab'); await s.phim('Enter');
  assert.deepEqual(s.di, [{ lam: 'vao', duong: '/w/a' }]);
});

test('AC-181 bấm chuột vào gợi ý: mousedown không lấy focus của ô, click điền cha/ten/ và đóng danh sách', async () => {
  const s = dung({ '/w/': tm('a1', 'a2') });
  moO(s, '/w/a'); await s.phim('Tab');
  const md = suKien('mousedown'); s.muc()[1].onmousedown(md); assert.ok(md.defaultPrevented);
  s.muc()[1].click();
  assert.equal(s.o.value, '/w/a2/'); assert.equal(s.mo(), false); assert.equal(s.doc.activeElement, s.o);
});

test('AC-181 Esc đóng danh sách trước, ô còn mở; Esc lần nữa mới rời ô', async () => {
  const s = dung({ '/w/': tm('a1', 'a2') });
  moO(s, '/w/a'); await s.phim('Tab');
  let e = await s.phim('Escape');
  assert.ok(e.defaultPrevented); assert.ok(e.dung, 'không cho Esc lan ra ngoài khi chỉ đóng danh sách');
  assert.equal(s.mo(), false); assert.equal(s.doc.activeElement, s.o); assert.equal(s.o.hidden, false);
  e = await s.phim('Escape');
  assert.notEqual(s.doc.activeElement, s.o, 'Esc lần hai rời ô');
});

test('AC-181 quá 50 thư mục khớp: hiện 50 mục và ghi số còn lại', async () => {
  const ds = tm(...Array.from({ length: 137 }, (_, i) => 'd' + String(i).padStart(3, '0')));
  const s = dung({ '/m/': ds });
  moO(s, '/m/'); await s.phim('Tab');
  assert.equal(s.muc().length, 50); assert.equal(s.them.hidden, false); assert.equal(s.them.textContent, '87 more. Keep typing to narrow.');
  assert.equal(s.o.value, '/m/d', 'vẫn điền phần chung');
});

test('AC-181 không thư mục nào khớp: không đổi chữ, báo No folders match. ở vùng status', async () => {
  const s = dung({ '/w/': [...tm('a'), ...tep('zeta')] });
  moO(s, '/w/z'); await s.phim('Tab');
  assert.equal(s.o.value, '/w/z'); assert.equal(s.mo(), false);
  assert.equal(s.bao.getAttribute('role'), 'status'); assert.equal(s.bao.hidden, false); assert.equal(s.bao.textContent, 'No folders match.');
  await s.go('/w/zz'); assert.equal(s.bao.hidden, true, 'gõ tiếp thì câu báo tắt');
});

test('AC-181 thư mục cha không đọc được hay cầu không trả lời: không đổi chữ, báo câu lỗi, không văng', async () => {
  const s = dung({ '/khoa/': { loi: 'You do not have permission to do this on the Host.' }, '/x/': () => Promise.reject(new Error('mất mạng')) });
  moO(s, '/khoa/a'); await s.phim('Tab');
  assert.equal(s.o.value, '/khoa/a'); assert.match(s.bao.textContent, /permission/);
  moO(s, '/x/a'); await s.phim('Tab');
  assert.equal(s.o.value, '/x/a'); assert.equal(s.bao.textContent, 'Jig could not reach the Host.');
  moO(s, '/khong/a'); await s.phim('Tab');
  assert.match(s.bao.textContent, /does not exist/);
});

test('AC-181 chưa có Host: Tab không rời ô, báo Open a Host first., không hỏi cầu', async () => {
  const s = dung({}, { F: null });
  s.h.suaDuong(); s.o.value = '/a';
  const e = await s.phim('Tab');
  assert.ok(e.defaultPrevented); assert.equal(s.hoi.length, 0); assert.equal(s.bao.textContent, 'Open a Host first.');
});

test('AC-181 câu trả lời đến muộn bị bỏ: gõ tiếp trong lúc chờ, hay Tab lần hai rồi lần một tới sau', async () => {
  const cho = []; const tay = (ds) => () => new Promise((r) => cho.push(() => r({ duong: '/', ds })));
  const s = dung({ '/w/': tay(tm('alpha', 'beta')) });
  moO(s, '/w/a'); await s.phim('Tab');
  await s.go('/w/b');
  cho.shift()(); await ngat(); await ngat();
  assert.equal(s.o.value, '/w/b', 'câu cũ không ghi đè chữ mới'); assert.equal(s.mo(), false);
  // Tab hai lần liên tiếp: câu của lần một tới sau câu của lần hai
  const s2 = dung({ '/w/': tay(tm('alpha', 'beta')), '/v/': tay(tm('one')) });
  moO(s2, '/w/a'); await s2.phim('Tab'); s2.o.value = '/v/o'; await s2.phim('Tab');
  cho.pop()(); await ngat(); await ngat(); assert.equal(s2.o.value, '/v/one/');
  cho.pop()(); await ngat(); await ngat(); assert.equal(s2.o.value, '/v/one/', 'câu của lần Tab cũ bị bỏ');
});

test('AC-181 rời ô trong lúc chờ thì câu trả lời bị bỏ; rời ô đóng danh sách và câu báo', async () => {
  const cho = []; const s = dung({ '/w/': () => new Promise((r) => cho.push(() => r({ duong: '/w', ds: tm('a1', 'a2') }))), '/v/': tm('x1', 'x2') });
  moO(s, '/w/a'); await s.phim('Tab'); s.o.dispatchEvent(suKien('blur'));
  cho.shift()(); await ngat(); await ngat();
  assert.equal(s.mo(), false); assert.equal(s.o.hidden, true);
  moO(s, '/v/x'); await s.phim('Tab'); assert.ok(s.mo());
  s.o.dispatchEvent(suKien('blur')); assert.equal(s.mo(), false); assert.equal(s.o.getAttribute('aria-expanded'), 'false');
});

test('AC-181 gõ tiếp khi danh sách mở: lọc lại từ lần đọc trước không hỏi Host; không còn mục hay đổi thư mục cha thì đóng', async () => {
  const s = dung({ '/w/': tm('app', 'apple', 'apricot', 'b') });
  moO(s, '/w/a'); await s.phim('Tab');
  assert.equal(s.o.value, '/w/ap'); assert.equal(s.muc().length, 3);
  await s.go('/w/app'); assert.deepEqual(s.muc().map((n) => n.textContent), ['app/', 'apple/']);
  await s.go('/w/appz'); assert.equal(s.mo(), false);
  await s.go('/w/a'); assert.equal(s.mo(), false, 'đã đóng thì gõ không tự mở lại');
  await s.phim('Tab'); assert.ok(s.mo());
  await s.go('/w/a/'); assert.equal(s.mo(), false, 'đổi thư mục cha thì đóng');
  assert.equal(s.hoi.length, 2);
});

test('AC-181 bộ gõ đang ghép chữ (IME) thì Tab, Enter, Esc để bộ gõ xử lý', async () => {
  const s = dung({ '/w/': tm('a1') });
  moO(s, '/w/a');
  const e = await s.phim('Tab', { isComposing: true }); assert.ok(!e.defaultPrevented); assert.equal(s.hoi.length, 0);
});

test('AC-181 CSS của danh sách chỉ dùng token, không mã màu rời; danh sách nổi dưới ô theo vị trí của ô', () => {
  const css = SHELL.slice(SHELL.indexOf('/* Go to Folder (FR-85)'), SHELL.indexOf('.st-ds{'));
  assert.ok(css.includes('.st-goi{position:fixed'));
  assert.ok(!/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i.test(css), 'không có mã màu rời');
  for (const t of ['--accent-soft', '--accent-ink', '--hover', '--muted', '--ink']) assert.ok(css.includes(t), t);
  assert.ok(KHOI.includes("goiHop.style.top = r.bottom + 2 + 'px'"));
});

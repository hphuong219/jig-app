// FR-116, AC-109: «mở có 2 terminal thì không mở được nữa» (Jig 1.17). Cầu mở terminal thật nhưng hàng tab đứng yên vì lượt đổi tên mất ô mà không có blur;
// bấm tiếp thì cầu tới trần 6. Mã thật của trang SSH (tests/nap_ssh.cjs) trong DOM giả, cầu giả có trạng thái. CAY=<cây mã khác> chạy cùng phép thử trên cây đó.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const CAY = process.env.CAY || path.join(__dirname, '..');
const { napTrang, ngat } = require(path.join(CAY, 'tests/nap_ssh.cjs'));
const { suKien } = require(path.join(CAY, 'tests/dom_gia.cjs'));

async function mo(so = 2) {
  const S = { so: 0, tabs: [], ban: 1000, het: false, nem: false, loi: null };
  for (let i = 0; i < so; i++) S.tabs.push({ id: '@' + ++S.so, dang: i === so - 1, ten: '', host: 'tmux', dut: false });
  const tt = () => ({ may: [{ ten: 'a' }, { ten: 'b' }], phien: S.het ? {} : { a: { url: 'u1', tabs: JSON.parse(JSON.stringify(S.tabs)), con_phut: 200, han_phut: 240, cong: 0, ket_noi: 'xong', dut: false, tach: [...(S.tach || [])] } }, giu: [], toi_da: 6, han_phut: 240, giu_host: true, phien_ban: S.ban++ });
  const tab = (b) => {
    if (S.nem) throw new TypeError('Load failed');
    if (S.loi) return { loi: S.loi };
    if (b.lam === 'moi') { if (S.tabs.length >= 6) return { loi: 'A Host can have 6 terminals at most. Close one first.' }; S.tabs.forEach((x) => { x.dang = false; }); S.tabs.push({ id: '@' + ++S.so, dang: true, ten: '', host: '', dut: false }); }
    if (b.lam === 'doi-ten') { const x = S.tabs.find((y) => y.id === b.id); if (!x) return { loi: 'This terminal no longer exists.' }; x.ten = b.ten; }
    if (b.lam === 'chon') S.tabs.forEach((x) => { x.dang = x.id === b.id; });
    return { ok: true };
  };
  const goi = [];
  let s = null;
  class Terminal { constructor(o) { this.options = { ...o }; this.cols = 80; this.rows = 24; this.unicode = {}; } loadAddon() {} attachCustomKeyEventHandler() {} open(n) { this.textarea = s.doc.createElement('textarea'); n.append(this.textarea); } onData() {} onBinary() {} onResize() {} onWriteParsed() {} write() {} dispose() {} focus() {} reset() {} }
  s = napTrang({
    JIG_TERM: 'pty', Terminal, Unicode11Addon: { Unicode11Addon: class {} }, FitAddon: { FitAddon: class { fit() {} } }, WebSocket: class { send() {} close() {} }, TextEncoder, JigIme: { gan: () => ({ dispose() {} }) },
    setTimeout: () => 0, clearTimeout() {}, webkit: { messageHandlers: { jigCuaSo: { postMessage: () => {} } } }, location: { origin: 'http://127.0.0.1:8301', host: '127.0.0.1:8301', href: 'http://127.0.0.1:8301/ssh', hash: '', ancestorOrigins: [] },
    fetch: async (u, o = {}) => { const b = typeof o.body === 'string' ? JSON.parse(o.body) : o.body; if (u === '/ssh/tab') goi.push(b); const r = u === '/ssh/tab' ? tab(b) : u.startsWith('/ssh/trang-thai') ? tt() : {}; return { ok: true, json: async () => JSON.parse(JSON.stringify(r)) }; },
  });
  await ngat(20);
  const hang = () => s.doc.querySelectorAll('#ttabs .ttab').filter((d) => !d.classList.contains('ttab-cong'));
  return Object.assign(s, {
    S, goi, hang, ten: () => hang().map((d) => d.querySelector('.tab-ten').textContent), bao: () => s.doc.querySelector('#bao').textContent,
    them: async () => { s.doc.querySelector('#ttabs .nut-moi').onclick(); await ngat(20); }, anh: async () => { await s.h.nap(); await ngat(10); },
    menu: (i) => { const d = hang()[i]; d.oncontextmenu(suKien('contextmenu', { clientX: 9, clientY: 9, target: d })); return (chu) => s.doc.querySelectorAll('.menu-tab [role=menuitem]').find((b) => b.textContent.startsWith(chu)); },
    sua: () => s.doc.querySelectorAll('.ttab-sua'), doiTen: async (i) => { hang()[i].querySelector('.tab-ten').ondblclick(suKien('dblclick')); await ngat(3); },
    khop: () => assert.deepEqual(hang().length, S.tabs.length, `hàng tab ${hang().length}, cầu ${S.tabs.length}`),
  });
}

test('bấm + Terminal, bấm dồn: mỗi terminal cầu mở là một tab ở trang, tới trần thì nói ra', async () => {
  const s = await mo();
  await s.them(); s.khop(); assert.equal(s.hang().length, 3);
  for (let i = 0; i < 4; i++) s.doc.querySelector('#ttabs .nut-moi').onclick();
  await ngat(60);
  assert.equal(s.hang().length, 6); assert.match(s.bao(), /6 terminals at most/);
});
test('menu chuột phải đang mở mà hàng tab vẽ lại (tab mới vừa báo về Host): Rename mở ô ở tab đang có, terminal mở thêm vẫn hiện', async () => {
  const s = await mo();
  await s.them();
  const muc = s.menu(2);
  s.S.tabs[2].host = 'tmux';
  await s.anh();
  muc('Rename').onclick();
  assert.equal(s.sua().length, 1, 'có ô đổi tên trong hàng tab'); assert.ok(s.hang()[2].contains(s.sua()[0]));
  s.sua()[0].value = 'logs'; s.sua()[0].onkeydown(suKien('keydown', { key: 'Enter' })); await ngat(20);
  assert.equal(s.S.tabs[2].ten, 'logs'); assert.equal(s.ten()[2], 'logs');
  await s.them(); s.khop(); assert.equal(s.hang().length, 4);
});
test('menu chuột phải mở rồi tab đó đóng mất: Rename không làm gì, hàng tab không đứng', async () => {
  const s = await mo();
  const muc = s.menu(0);
  s.S.tabs.shift(); s.S.tabs[0].dang = true; await s.anh();
  muc('Rename').onclick(); await ngat(5);
  assert.equal(s.sua().length, 0);
  await s.them(); s.khop(); assert.equal(s.hang().length, 2);
});
test('lệnh đổi tên tới phần tử của lần vẽ trước: không mở lượt đổi tên nào', async () => {
  const s = await mo();
  const cu = s.hang()[1].querySelector('.tab-ten');
  s.S.tabs[1].dut = true; await s.anh();
  cu.suaTen(); await ngat(3);
  assert.equal(s.x('suaTen'), null); assert.equal(s.sua().length, 0);
  await s.them(); s.khop();
});
test('Phiên thôi khi đang đổi tên (không có blur): mở lại thì hàng tab theo cầu, tên gõ dở không gửi', async () => {
  const s = await mo();
  await s.doiTen(1); s.sua()[0].value = 'dở';
  s.S.het = true; await s.anh(); s.S.het = false; await s.anh();
  assert.equal(s.sua().length, 0);
  await s.them(); s.khop(); assert.equal(s.hang().length, 3);
  assert.deepEqual(s.goi.filter((b) => b.lam === 'doi-ten'), []);
});
test('ô đổi tên mất con trỏ mà không có blur (panel ẩn, khung ẩn): lần vẽ sau lưu tên rồi vẽ lại', async () => {
  const s = await mo();
  await s.doiTen(0); s.sua()[0].value = 'web'; s.doc.activeElement = s.doc.body;
  await s.anh(); await s.anh();
  assert.equal(s.sua().length, 0); assert.equal(s.S.tabs[0].ten, 'web');
  await s.them();
  assert.equal(s.sua().length, 0); s.khop(); assert.equal(s.hang().length, 3); assert.equal(s.S.tabs[0].ten, 'web');
});
test('panel chứa hàng tab bị ẩn khi đang đổi tên: kết thúc lượt đổi tên', async () => {
  const s = await mo();
  await s.doiTen(0);
  const p = s.doc.querySelector('#ttabs').parentNode; p.hidden = true; p.setAttribute('hidden', '');
  s.x("kyTerm=''"); s.x('veTerm(PHIEN[chon])'); await ngat(5);
  assert.equal(s.sua().length, 0);
});
test('đang gõ tên thì lượt vẽ lại không cướp ô; Enter lưu đúng tab', async () => {
  const s = await mo();
  await s.doiTen(0); s.sua()[0].value = 'api';
  s.S.tabs[1].dut = true; await s.anh(); await s.anh();
  assert.equal(s.sua().length, 1); assert.equal(s.doc.activeElement, s.sua()[0]);
  s.sua()[0].onkeydown(suKien('keydown', { key: 'Enter' })); await ngat(20);
  assert.deepEqual(s.goi.filter((b) => b.lam === 'doi-ten').map((b) => [b.host, b.id, b.ten]), [['a', '@1', 'api']]); assert.equal(s.ten()[0], 'api');
});
test('⌘T lúc đang gõ tên: lưu tên, terminal mới hiện ngay', async () => {
  const s = await mo();
  await s.doiTen(1); s.sua()[0].value = 'db';
  s.x("tabLam('moi')"); await ngat(30);
  s.khop(); assert.equal(s.hang().length, 3); assert.equal(s.S.tabs[1].ten, 'db'); assert.equal(s.sua().length, 0);
});
test('Move to New Window sau một lượt Rename hỏng (menu mở lúc hàng tab vẽ lại): tab đã tách thôi hiện, bấm tab còn lại thì vào được', async () => {
  const s = await mo(3), app = [];
  s.ctx.webkit.messageHandlers.jigCuaSo.postMessage = (m) => app.push(m.lam);
  const muc = s.menu(1);
  s.S.tabs[1].host = ''; await s.anh(); s.S.tabs[1].host = 'tmux'; await s.anh();
  muc('Rename').onclick(); await ngat(3);
  if (s.sua().length) s.sua()[0].onblur();
  s.menu(1)('Move to New Window').onclick(); await ngat(3);
  s.S.tach = ['@2']; await s.anh();
  assert.deepEqual(app.filter((x) => x === 'tach'), ['tach']); assert.deepEqual(s.ten(), ['Terminal 1', 'Terminal 3']);
  const n = s.goi.length; s.hang()[0].querySelector('.tab-ten').onclick(); await ngat(10);
  assert.deepEqual(s.goi.slice(n).map((b) => b.lam + ' ' + b.id), ['chon @1']);
});
test('⌘⇧N lúc đang gõ tên tab: lưu tên, tab đã tách thôi hiện ngay', async () => {
  const s = await mo(3);
  await s.doiTen(1); s.sua()[0].value = 'JIg';
  s.x("tachTab('@2')"); await ngat(5);
  s.S.tach = ['@2']; await s.anh();
  assert.equal(s.S.tabs[1].ten, 'JIg'); assert.equal(s.sua().length, 0); assert.deepEqual(s.ten(), ['Terminal 1', 'Terminal 3']);
});
test('cầu không trả lời khi mở terminal: nói ra, không im lặng', async () => {
  const s = await mo(); const loi = [], nghe = (e) => loi.push(e);
  process.on('unhandledRejection', nghe);
  s.S.nem = true; await s.them(); process.off('unhandledRejection', nghe);
  assert.equal(s.bao(), 'Jig cannot be reached.'); assert.deepEqual(loi, []);
  s.S.nem = false; s.S.loi = 'Invalid path.'; await s.them(); assert.equal(s.bao(), 'Invalid path.');
});
test('giữ ⌘T, ⌘⇧N: phím tự lặp không mở thêm; bấm từng lần thì mỗi lần một lệnh; phím khác vẫn lặp được', () => {
  const vm = require('node:vm'), fs = require('node:fs');
  const nghe = {}, gui = [], chan = [];
  const w = { addEventListener: (t, f) => { const c = nghe[t]; nghe[t] = c ? (e) => { c(e); f(e); } : f; }, top: { postMessage: (m) => gui.push(m.k) }, parent: {}, HTMLElement: class {}, Date, Set, Array, location: {}, document: { readyState: 'complete', getElementById: () => null, hasFocus: () => true, head: { append() {} } } };
  w.HTMLElement.prototype.focus = () => {}; w.window = w;
  vm.runInNewContext(fs.readFileSync(path.join(CAY, 'app/phim.js'), 'utf8'), w);
  const bam = (code, shift, repeat) => nghe.keydown({ code, key: code.slice(3), metaKey: true, ctrlKey: false, altKey: false, shiftKey: shift, repeat, target: null, preventDefault: () => chan.push(code), stopImmediatePropagation() {} });
  bam('KeyT', false, false); for (let i = 0; i < 30; i++) bam('KeyT', false, true); bam('KeyT', false, false);
  bam('KeyN', true, false); for (let i = 0; i < 5; i++) bam('KeyN', true, true);
  bam('KeyJ', false, true);
  assert.deepEqual(gui, ['cmd+t', 'cmd+t', 'cmd+shift+n', 'cmd+j']); assert.equal(chan.length, 39, 'phím lặp cũng không lọt vào terminal');
});

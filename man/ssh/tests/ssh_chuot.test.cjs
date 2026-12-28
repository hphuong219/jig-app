// Chuột trong terminal (app/terminal_ime.js, JigChuot): chọn chữ khi chương trình giữ cả chuột (Claude Code), ⌘ hay Ctrl+bấm mở link http(s).
// Terminal và DOM giả; ở đây kiểm sự kiện nào tới xterm, link nào mở. Vẽ và bấm thật thì xem bằng trình duyệt trên tests/mock.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const goc = path.join(__dirname, '..', '..', '..');
const NGUON = fs.readFileSync(path.join(goc, 'app', 'terminal_ime.js'), 'utf8');

class Ev {
  constructor(type, o = {}) { Object.assign(this, { button: 0, buttons: 0, detail: 1, clientX: 0, clientY: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false }, o, { type, chan: false, nuot: false }); }
  preventDefault() { this.chan = true; }
  stopImmediatePropagation() { this.nuot = true; }
}
const nut = (ten) => {
  const n = { ten, nghe: {}, addEventListener(k, f) { (this.nghe[k] = this.nghe[k] || []).push(f); }, removeEventListener(k, f) { this.nghe[k] = (this.nghe[k] || []).filter((g) => g !== f); },
    phat(e) { for (const f of [...(this.nghe[e.type] || [])]) { if (e.nuot) break; f(e); } return e; } };
  return n;
};
/** dong: các dòng trên màn; ô rộng 10×20 px. che: chế độ chuột xterm đang nhận. toi: sự kiện tới được xterm (không bị nuốt). */
function dung({ dong = [], che = 'any', mac = true, cols = 40 } = {}) {
  const toi = [], mo = [], D = nut('doc'), el = nut('el');
  const hai = (c) => /[\u1100-\u11ff\u2e80-\u9fff]/.test(c);
  const hang = dong.map((s) => { const o = []; for (const c of s) { o.push({ c, w: hai(c) ? 2 : 1 }); if (hai(c)) o.push({ c: '', w: 0 }); } while (o.length < cols) o.push({ c: '', w: 1 }); return o; });
  Object.assign(el, { title: '', removeAttribute() { this.title = ''; }, contains: () => true, querySelector: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0, width: cols * 10, height: 200 }) }),
    ownerDocument: Object.assign(D, { defaultView: {} }), dispatchEvent(e) { e.target = el; gui(e); } });
  const term = { element: el, cols, rows: 10, modes: { mouseTrackingMode: che }, options: {}, chon: false, focus() {}, hasSelection() { return this.chon; }, clearSelection() { this.chon = false; },
    registerLinkProvider(p) { this.pr = p; return { dispose() {} }; },
    buffer: { active: { viewportY: 0, getLine: (y) => hang[y] && { isWrapped: false, getCell: (x) => hang[y][x] && { getWidth: () => hang[y][x].w, getChars: () => hang[y][x].c } } } } };
  const gui = (e) => { e.target = e.target || el; D.phat(e); if (!e.nuot) el.phat(e); if (!e.nuot) toi.push(e); return e; };
  const win = {};
  new Function('window', 'document', 'addEventListener', 'navigator', 'MouseEvent', NGUON)(win, { querySelector: () => null }, () => {}, { platform: mac ? 'MacIntel' : 'Linux x86_64' }, Ev);
  const g = win.JigChuot.gan(term, { mo: (u) => mo.push(u) });
  const bam = (cot, h, o = {}) => { const v = { clientX: cot * 10 + 5, clientY: h * 20 + 10, ...o }; const e = gui(new Ev('mousedown', { ...v, buttons: 1 })); gui(new Ev('mouseup', v)); return e; };
  return { win, term, el, D, toi, mo, g, gui, bam, link: (h) => win.JigChuot.linkDong(term, h).map((l) => l.url) };
}
const tom = (d) => d.toi.map((e) => e.type + (e.altKey ? '+alt' : '') + (e.shiftKey ? '+shift' : '') + (e.detail > 1 ? 'x' + e.detail : ''));

test('chương trình giữ cả chuột: kéo thành chọn chữ của xterm (Option trên Mac, Shift nơi khác), chương trình không thấy cú kéo', () => {
  for (const [mac, phim] of [[true, '+alt'], [false, '+shift']]) {
    const d = dung({ mac });
    d.gui(new Ev('mousedown', { clientX: 20, clientY: 10, buttons: 1 }));
    d.gui(new Ev('mousemove', { clientX: 22, clientY: 10, buttons: 1 }));
    assert.deepStrictEqual(tom(d).filter((t) => t.startsWith('mousedown')), [], 'mới nhích 2 px chưa phải kéo');
    d.gui(new Ev('mousemove', { clientX: 60, clientY: 10, buttons: 1 }));
    const xuong = d.toi.filter((e) => e.type === 'mousedown');
    assert.deepStrictEqual(xuong.map((e) => [e.altKey, e.shiftKey, e.clientX]), [[phim === '+alt', phim === '+shift', 20]], 'chọn từ đúng chỗ bấm');
  }
});

test('chương trình giữ cả chuột: bấm không kéo vẫn tới chương trình đúng một lần nhấn, một lần nhả, và bỏ vùng chọn cũ', () => {
  const d = dung(); d.term.chon = true;
  d.bam(3, 1);
  const t = tom(d);
  assert.strictEqual(t.filter((x) => x === 'mousedown').length, 1); assert.ok(t.includes('mouseup') && t.indexOf('mousedown') < t.indexOf('mouseup'), t.join());
  assert.strictEqual(d.term.chon, false);
});

test('bấm đúp, bấm ba lần là chọn từ, chọn dòng của xterm', () => {
  for (const n of [2, 3]) { const d = dung(); d.gui(new Ev('mousedown', { detail: n, buttons: 1 })); assert.deepStrictEqual(tom(d), ['mousedown+altx' + n]); }
});

test('đang có vùng chọn thì di chuột không tới chương trình (xterm coi báo cáo chuột là phím gõ, xoá vùng chọn); không có thì vẫn tới', () => {
  const d = dung(); d.term.chon = true;
  assert.ok(d.gui(new Ev('mousemove', { clientX: 90, clientY: 90 })).nuot);
  d.term.chon = false; assert.ok(!d.gui(new Ev('mousemove', { clientX: 90, clientY: 90 })).nuot);
});

test('AC-85 giữ nguyên: shell, vim, htop (chế độ drag) và không có chuột thì mọi cú bấm, kéo đi thẳng như cũ', () => {
  for (const che of ['drag', 'vt200', 'none']) {
    const d = dung({ che }); d.term.chon = true;
    const a = d.gui(new Ev('mousedown', { clientX: 20, clientY: 10, buttons: 1 })), b = d.gui(new Ev('mousemove', { clientX: 90, clientY: 10, buttons: 1 })), c = d.gui(new Ev('mousemove', { clientX: 95, clientY: 10 }));
    assert.deepStrictEqual([a.nuot, a.chan, b.nuot, c.nuot], [false, false, false, false], che); assert.strictEqual(d.toi.length, 3, che);
  }
});

test('⌘+bấm và Ctrl+bấm mở link, không tới chương trình; bấm thường và bấm ngoài link không mở; mọi chế độ chuột', () => {
  const dong = ['xem https://a.vn/x?y=1 nhe'];
  for (const che of ['any', 'drag', 'none']) for (const phim of ['metaKey', 'ctrlKey']) {
    const d = dung({ dong, che }); const e = d.bam(8, 0, { [phim]: true });
    assert.deepStrictEqual(d.mo, ['https://a.vn/x?y=1'], che + phim); assert.ok(e.nuot && e.chan);
  }
  const h = dung({ dong }); h.bam(8, 0, { ctrlKey: true }); h.bam(8, 0, { ctrlKey: true, detail: 2 }); assert.strictEqual(h.mo.length, 1, 'nhấp đúp chỉ mở một lần');
  const d = dung({ dong }); d.bam(8, 0); d.bam(1, 0, { ctrlKey: true }); d.bam(8, 3, { metaKey: true }); d.bam(8, 0, { ctrlKey: true, altKey: true });
  assert.deepStrictEqual(d.mo, []);
});

test('Ctrl+bấm trên Mac là bấm phải: mousedown rồi contextmenu chỉ mở một lần, không bật menu; chỉ có contextmenu cũng mở', () => {
  const dong = ['https://a.vn/x'], o = { clientX: 35, clientY: 10, ctrlKey: true };
  const d = dung({ dong }); d.gui(new Ev('mousedown', { ...o, button: 2 })); const m = d.gui(new Ev('contextmenu', o));
  assert.deepStrictEqual(d.mo, ['https://a.vn/x']); assert.ok(m.chan);
  const k = dung({ dong }); k.gui(new Ev('contextmenu', o)); assert.deepStrictEqual(k.mo, ['https://a.vn/x']);
  const p = dung({ dong }); const e = p.gui(new Ev('contextmenu', { ...o, ctrlKey: false })); assert.ok(!e.chan && !p.mo.length, 'bấm phải thường giữ như cũ');
});

test('tìm link: bỏ dấu câu và ngoặc thừa ở cuối, giữ ngoặc có cặp, chỉ http và https', () => {
  const l = (s) => dung({ dong: [s], cols: 100 }).link(0);
  assert.deepStrictEqual(l('(https://a.vn/b).'), ['https://a.vn/b']);
  assert.deepStrictEqual(l('https://a.vn/wiki/X_(y), het'), ['https://a.vn/wiki/X_(y)']);
  assert.deepStrictEqual(l('"http://a.vn/b" va https://c.vn/d!'), ['http://a.vn/b', 'https://c.vn/d']);
  assert.deepStrictEqual(l('file:///etc/passwd javascript:alert(1) ftp://a.vn https://'), []);
  assert.deepStrictEqual(l('│ https://a.vn/b │'), ['https://a.vn/b']);
  assert.deepStrictEqual(l('漢字 https://a.vn/x'), ['https://a.vn/x']);
});

test('link dài bị chương trình cắt xuống dòng: bấm dòng nào cũng ra đủ; dòng sau là chữ thường thì không nối', () => {
  const dai = 'https://gitlab.example.com/nhom/kho/-/merge_requests/431/diffs?view=parallel#note_99', W = 36;
  const dong = ['  ' + dai.slice(0, W), '  ' + dai.slice(W, 2 * W), '  ' + dai.slice(2 * W) + ' xong'];
  for (const h of [0, 1, 2]) assert.deepStrictEqual(dung({ dong }).link(h), [dai], 'dòng ' + h);
  assert.deepStrictEqual(dung({ dong: ['  xem them https://a.example.com/abcdef', '  roi lam tiep'] }).link(0), ['https://a.example.com/abcdef']);
  assert.deepStrictEqual(dung({ dong: ['  https://a.vn/x', '  12/34'] }).link(0), ['https://a.vn/x'], 'link chưa chạm mép phải');
});

test('link OSC 8: mở địa chỉ thật, bỏ giao thức khác http(s)', () => {
  const d = dung({ dong: ['bam vao day'] });
  d.term.options.linkHandler.hover({}, 'https://a.vn/that'); d.bam(4, 0, { ctrlKey: true }); assert.deepStrictEqual(d.mo, ['https://a.vn/that']);
  const k = dung({ dong: ['bam vao day'] }); k.term.options.linkHandler.hover({}, 'file:///etc/passwd'); k.bam(4, 0, { ctrlKey: true }); assert.deepStrictEqual(k.mo, []);
});

test('⌘C trong WebKit: nhận beforecopy khi xterm có vùng chọn để menu Copy không mờ', () => {
  const d = dung(); assert.ok(!d.gui(new Ev('beforecopy')).chan); d.term.chon = true; assert.ok(d.gui(new Ev('beforecopy')).chan);
});

test('gỡ terminal thì gỡ hết trình nghe', () => {
  const d = dung(); d.gui(new Ev('mousedown', { buttons: 1 })); d.g.dispose();
  assert.strictEqual([...Object.values(d.el.nghe), ...Object.values(d.D.nghe)].flat().length, 0);
});

test('ba trang terminal đều gắn: Midnight (sh-term.js), /ssh/cu và cửa sổ tách (js/pty.js); lệnh Copy lấy chữ xterm đang chọn trước', () => {
  const doc = (t) => fs.readFileSync(path.join(goc, 'man', 'ssh', 'trang', t), 'utf8');
  for (const t of ['sh-term.js', 'js/pty.js']) { assert.match(doc(t), /JigChuot\.gan\(term, \{/, t); assert.match(doc(t), /x\.chuot\.dispose\(\)/, t); }
  const c = doc('sh.js'); const ham = c.slice(c.indexOf('async function copyTerm'), c.indexOf('async function endOnHost'));
  assert.ok(ham.indexOf('getSelection()') > 0 && ham.indexOf('getSelection()') < ham.indexOf('/ssh/chep-term'));
});

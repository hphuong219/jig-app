// Mỗi test là một đơn vị trong .bmv/units.toml. Chuỗi sự kiện chép từ log WebKit thật với Simple Telex, 6/11/2026.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const NGUON = fs.readFileSync(process.env.IME_JS || path.join(__dirname, '../app/terminal_ime.js'), 'utf8');

function dung(coTerm = true) {
  const nghe = {}, gui = [];
  const t = { value: '', focusSo: 0, focus() { this.focusSo++; doc.activeElement = t; } };
  const body = {};
  const doc = { body, activeElement: body, querySelector: () => t };
  const win = { term: coTerm ? { input: (d) => gui.push(d) } : undefined };
  const add = (k, f) => { (nghe[k] = nghe[k] || []).push(f); };
  new Function('window', 'document', 'addEventListener', NGUON)(win, doc, add);
  const phat = (k, e) => { let dung = false; for (const f of nghe[k] || []) f({ stopImmediatePropagation() { dung = true; }, ...e }); return dung; };
  const nhap = (loai, moi) => { phat('beforeinput', { target: t }); t.value = moi; phat('input', { target: t, inputType: loai }); };
  return { t, doc, body, gui, phat, nhap, dong: () => { const r = []; for (const c of gui.join('')) { if (c === '\x7f') r.pop(); else r.push(c); } return r.join(''); } };
}

test('AC-1 Telex thay chữ bằng insertReplacementText ra đúng dòng terminal', () => {
  const d = dung();
  d.t.value = 'vi';
  for (const v of ['vie', 'viê', 'viêt', 'việt']) d.nhap('insertReplacementText', v);
  assert.strictEqual(d.gui.join(''), 'e\x7fêt\x7f\x7fệt');
  assert.strictEqual('vi' + d.dong(), 'việt');
});

test('AC-2 insertText tới terminal đúng một lần', () => {
  const d = dung();
  assert.strictEqual(d.phat('input', { target: d.t, inputType: 'insertText', data: 'a', isComposing: false }), true);
  assert.deepStrictEqual(d.gui, ['a']);
  d.phat('keypress', { target: d.t });
  assert.strictEqual(d.phat('input', { target: d.t, inputType: 'insertText', data: 'b', isComposing: false }), false);
  assert.deepStrictEqual(d.gui, ['a']);
});

test('AC-23 giữ Shift gõ chữ qua bộ gõ: chữ đầu tới terminal dù input đến trước keydown 229', () => {
  const d = dung();
  d.phat('keydown', { target: d.t, keyCode: 16, key: 'Shift', isComposing: false });
  for (const c of 'HE') {
    d.phat('beforeinput', { target: d.t }); d.t.value += c;
    assert.strictEqual(d.phat('input', { target: d.t, inputType: 'insertText', data: c, isComposing: false }), true);
    assert.strictEqual(d.phat('keydown', { target: d.t, keyCode: 229, key: c, isComposing: false }), true);
  }
  assert.deepStrictEqual(d.gui, ['H', 'E']);
});

test('AC-23 sau keypress của xterm, chữ qua bộ gõ ở lượt sau vẫn tới terminal', async () => {
  const d = dung();
  d.phat('keypress', { target: d.t });
  await new Promise((r) => setTimeout(r, 5));
  d.phat('input', { target: d.t, inputType: 'insertText', data: 'e', isComposing: false });
  assert.deepStrictEqual(d.gui, ['e']);
});

test('AC-38 chữ tạm của Telex ra terminal ngay từng chữ, xterm không thấy composition', () => {
  const d = dung();
  assert.strictEqual(d.phat('compositionstart', { target: d.t, data: '' }), true);
  assert.strictEqual(d.phat('compositionupdate', { target: d.t, data: 'S' }), true);
  assert.deepStrictEqual(d.gui, ['S']);
  d.phat('compositionupdate', { target: d.t, data: 'SH' });
  assert.deepStrictEqual(d.gui, ['S', 'H']);
  assert.strictEqual(d.phat('keydown', { target: d.t, keyCode: 229, key: 'H', isComposing: true }), true);
  assert.strictEqual(d.phat('compositionend', { target: d.t, data: 'SH' }), true);
  assert.deepStrictEqual(d.gui, ['S', 'H']);
});

test('AC-38 đổi dấu lùi rồi gõ lại, huỷ thì xoá sạch', () => {
  const d = dung();
  d.phat('compositionstart', { target: d.t, data: '' });
  for (const v of ['t', 'ti', 'tie', 'tiê', 'tiế']) d.phat('compositionupdate', { target: d.t, data: v });
  assert.strictEqual(d.dong(), 'tiế');
  d.phat('compositionupdate', { target: d.t, data: '' });
  d.phat('compositionend', { target: d.t, data: '' });
  assert.strictEqual(d.dong(), '');
  d.phat('compositionstart', { target: d.t, data: '' });
  d.phat('compositionupdate', { target: d.t, data: 'a' });
  d.phat('compositionend', { target: d.t, data: 'a' });
  assert.strictEqual(d.dong(), 'a');
});

test('AC-3 phím 229 không tới xterm', () => {
  const d = dung();
  assert.strictEqual(d.phat('keydown', { target: d.t, keyCode: 229, key: 'e', isComposing: false }), true);
  assert.strictEqual(d.phat('keydown', { target: d.t, keyCode: 229, key: 'e', isComposing: true }), true);
  assert.strictEqual(d.phat('keydown', { target: d.t, keyCode: 91, key: 'Meta', isComposing: true }), false);
});

test('AC-4 phím điều khiển xoá ngữ cảnh ô nhập, phím bổ trợ thì không', () => {
  const d = dung();
  for (const [e, con] of [[{ key: 'Backspace' }, ''], [{ key: 'ArrowLeft' }, ''], [{ key: 'c', ctrlKey: true }, ''], [{ key: 'Shift' }, 'abc'], [{ key: 'a' }, 'abc']]) {
    d.t.value = 'abc';
    d.phat('keydown', { target: d.t, keyCode: 1, isComposing: false, ...e });
    assert.strictEqual(d.t.value, con, e.key);
  }
});

test('AC-5 focus khung terminal chuyển xuống ô nhập', () => {
  const d = dung();
  d.phat('focus', {});
  assert.strictEqual(d.t.focusSo, 1);
  d.doc.activeElement = d.body;
  d.phat('keydown', { target: d.body, keyCode: 86, key: 'v' });
  assert.strictEqual(d.t.focusSo, 2);
});

test('AC-84 Shift+Enter trong terminal gửi ESC + Enter, không gửi Enter trần', () => {
  const d = dung(); let chan = false;
  const e = { target: d.t, key: 'Enter', keyCode: 13, shiftKey: true, isComposing: false, preventDefault() { chan = true; } };
  assert.strictEqual(d.phat('keydown', e), true);
  assert.deepStrictEqual(d.gui, ['\x1b\r']); assert.ok(chan);
});

test('AC-84 Enter trần, Cmd+Shift+Enter và lúc đang ghép chữ thì để xterm xử lý như cũ', () => {
  const d = dung();
  for (const e of [{ key: 'Enter', shiftKey: false }, { key: 'Enter', shiftKey: true, metaKey: true }, { key: 'Enter', shiftKey: true, isComposing: true }]) {
    d.phat('keydown', { target: d.t, keyCode: 13, isComposing: false, preventDefault() {}, ...e });
  }
  assert.deepStrictEqual(d.gui, []);
});


// Bộ gõ ngoài (EVKey, OpenKey, GoTiengViet, UniKey Mac) chặn phím thật rồi phát Backspace × n và một phím keyCode 0 mang chuỗi Unicode.
// Thứ tự chép từ log WKWebView thật (tests/e2e_ime_ngoai.cjs, 17/11/2026): một chữ thì xterm gửi ngay ở keydown (keyCode 65);
// nhiều chữ ("ệt") thì keydown không gửi, keypress mang charCode chữ đầu và xterm gửi đúng chữ đó, rồi input insertText mang cả đoạn.
// Chữ hoa có Shift đi keypress rồi input cùng chữ. Mô phỏng xterm: nó chỉ thấy sự kiện terminal_ime.js không chặn.
function xterm(d) {
  const keydown = (key, keyCode, them = {}) => {
    if (d.phat('keydown', { target: d.t, key, keyCode, isComposing: false, ...them })) return true;
    if (key === 'Backspace') { d.gui.push('\x7f'); return true; }
    if (keyCode >= 48 && [...key].length === 1 && !them.shiftKey) { d.gui.push(key); return true; }
    return false;
  };
  const keypress = (charCode) => { if (!d.phat('keypress', { target: d.t, charCode })) d.gui.push(String.fromCharCode(charCode)); };
  const input = (data) => { d.phat('beforeinput', { target: d.t }); d.t.value += data; d.phat('input', { target: d.t, inputType: 'insertText', data, isComposing: false }); };
  const MA = { t: 84, i: 73, e: 69, n: 78, g: 71, ' ': 32, V: 86 };
  const buoc = (b) => {
    if (b.x) for (let i = 0; i < b.x; i++) keydown('Backspace', 8);
    if (b.c !== undefined && !keydown(b.c, b.kc ?? 65)) { keypress(b.c.charCodeAt(0)); input(b.c); }
    if (b.k) for (const c of b.k) if (!keydown(c, MA[c] ?? 65, { shiftKey: c !== c.toLowerCase() })) { keypress(c.charCodeAt(0)); input(c); }
  };
  return { keydown, keypress, input, buoc };
}
const TIENG_VIET = [{ k: 'tie' }, { x: 1 }, { c: 'ê' }, { x: 1 }, { c: 'ế' }, { k: 'ng Vie' }, { x: 1 }, { c: 'ê' }, { k: 't' }, { x: 2 }, { c: 'ệt' }];

test('AC-130 bộ gõ ngoài lùi 2 rồi gửi "ệt" trong một phím: terminal nhận đủ "tiếng Việt", chữ hoa không gửi hai lần', () => {
  const d = dung(), x = xterm(d);
  for (const b of TIENG_VIET) x.buoc(b);
  assert.strictEqual(d.dong(), 'tiếng Việt');
});

test('AC-130 bộ gõ ngoài gõ "tieengs": lùi 3 rồi gửi "ếng" trong một phím', () => {
  const d = dung(), x = xterm(d);
  for (const b of [{ k: 'tie' }, { x: 1 }, { c: 'ê' }, { k: 'ng' }, { x: 3 }, { c: 'ếng' }]) x.buoc(b);
  assert.strictEqual(d.dong(), 'tiếng');
});

test('AC-130 bộ gõ ngoài gõ chậm, mỗi phím một lượt: vẫn đủ chữ', async () => {
  const d = dung(), x = xterm(d);
  for (const b of TIENG_VIET) { x.buoc(b); await new Promise((r) => setTimeout(r, 3)); }
  assert.strictEqual(d.dong(), 'tiếng Việt');
});

test('AC-130 dồn dập: keypress của phím trước còn nhớ khi chữ không có keypress tới, chữ đó vẫn tới terminal', () => {
  const d = dung(), x = xterm(d);
  x.buoc({ k: 'V' });
  // Cùng lượt sự kiện, trước khi setTimeout kịp chạy: chữ qua bộ gõ tới trước keydown 229 của nó.
  x.input('i');
  assert.strictEqual(x.keydown('i', 229), true);
  assert.strictEqual(d.dong(), 'Vi');
});

test('AC-130 keypress chữ khác chữ trong input: gửi cả đoạn input, không lặp chữ của keypress', () => {
  const d = dung(), x = xterm(d);
  x.keypress('a'.charCodeAt(0));
  x.input('ệt');
  assert.strictEqual(d.dong(), 'aệt');
});

test('AC-130 GoTiengViet: keyCode phím vừa bấm, phím thật lọt qua và phím thật xen giữa loạt tổng hợp, terminal ra đúng thứ tự sự kiện', () => {
  // keyCode của phím s, e, j trong WebKit là 83, 69, 74. Phím thật không bị chặn thì bộ gõ lùi thêm một để xoá nó.
  const d = dung(), x = xterm(d);
  for (const b of [{ k: 'tiee' }, { x: 2 }, { c: 'ê', kc: 69 }, { k: 'ngs' }, { x: 4 }, { c: 'ếng', kc: 83 }, { k: ' Vie' }, { x: 1 }, { k: 't' }, { c: 'ê', kc: 69 }, { x: 2 }, { c: 'ệt', kc: 74 }]) x.buoc(b);
  // Ô nhập thường cũng ra đúng chuỗi này: phím t lọt vào giữa lúc bộ gõ lùi 1 và gửi "ê".
  assert.strictEqual(d.dong(), 'tiếng Việt');
});

// AC-133 (ADR-1, FR-74): trang SSH ở đường pty có nhiều Terminal trong cùng tài liệu, mỗi cái gắn bằng JigIme.gan(term).
// Cùng logic như trên, chỉ đổi chỗ tìm terminal: theo ô nhập ẩn của từng Terminal, trạng thái riêng từng cái.
function dungGan() {
  const nghe = {};
  const add = (k, f) => { (nghe[k] = nghe[k] || []).push(f); };
  const body = {};
  const doc = { body, activeElement: body, querySelector: () => A.t };
  const mk = () => {
    const gui = [];
    const t = { value: '', focusSo: 0, focus() { this.focusSo++; doc.activeElement = t; } };
    return { t, gui, term: { textarea: t, input: (d) => gui.push(d) } };
  };
  const A = mk(), B = mk(), win = {};
  new Function('window', 'document', 'addEventListener', NGUON)(win, doc, add);
  const gA = win.JigIme.gan(A.term), gB = win.JigIme.gan(B.term);
  const phat = (k, e) => { let dung = false; for (const f of nghe[k] || []) f({ stopImmediatePropagation() { dung = true; }, ...e }); return dung; };
  const xem = (X) => ({
    t: X.t, gui: X.gui, phat, doc, body,
    nhap: (loai, moi) => { phat('beforeinput', { target: X.t }); X.t.value = moi; phat('input', { target: X.t, inputType: loai }); },
    dong: () => { const r = []; for (const c of X.gui.join('')) { if (c === '\x7f') r.pop(); else r.push(c); } return r.join(''); },
  });
  return { A: xem(A), B: xem(B), gA, gB, win, nghe, add, doc, phat };
}

test('AC-133 hai Terminal một trang: insertReplacementText (AC-1) ở B chỉ tới B', () => {
  const d = dungGan();
  d.B.t.value = 'vi';
  for (const v of ['vie', 'viê', 'viêt', 'việt']) d.B.nhap('insertReplacementText', v);
  assert.strictEqual('vi' + d.B.dong(), 'việt');
  assert.deepStrictEqual(d.A.gui, []);
});

test('AC-133 chữ tạm của Telex (AC-38) giữ trạng thái riêng từng Terminal', () => {
  const d = dungGan();
  d.phat('compositionstart', { target: d.A.t, data: '' });
  for (const v of ['v', 'vi', 'vie']) d.phat('compositionupdate', { target: d.A.t, data: v });
  d.phat('compositionstart', { target: d.B.t, data: '' });
  d.phat('compositionupdate', { target: d.B.t, data: 'a' });
  d.phat('compositionend', { target: d.B.t, data: 'a' });
  for (const v of ['viê', 'viêt', 'việt']) d.phat('compositionupdate', { target: d.A.t, data: v });
  d.phat('compositionend', { target: d.A.t, data: 'việt' });
  assert.strictEqual(d.A.dong(), 'việt');
  assert.strictEqual(d.B.dong(), 'a');
});

test('AC-133 phím 229 (AC-3), Shift+Enter (AC-84) và ngữ cảnh ô nhập (AC-4) theo đúng Terminal nhận phím', () => {
  const d = dungGan();
  assert.strictEqual(d.phat('keydown', { target: d.B.t, keyCode: 229, key: 'e', isComposing: false }), true);
  assert.strictEqual(d.phat('keydown', { target: d.A.t, key: 'Enter', keyCode: 13, shiftKey: true, isComposing: false, preventDefault() {} }), true);
  assert.deepStrictEqual(d.A.gui, ['\x1b\r']);
  assert.deepStrictEqual(d.B.gui, []);
  d.A.t.value = 'abc'; d.B.t.value = 'xyz';
  d.phat('keydown', { target: d.B.t, key: 'ArrowLeft', keyCode: 37, isComposing: false });
  assert.deepStrictEqual([d.A.t.value, d.B.t.value], ['abc', '']);
});

test('AC-133 bộ gõ ngoài (AC-130) ở Terminal thứ hai: đủ "tiếng Việt"', () => {
  const d = dungGan(), x = xterm(d.B);
  for (const b of TIENG_VIET) x.buoc(b);
  assert.strictEqual(d.B.dong(), 'tiếng Việt');
  assert.deepStrictEqual(d.A.gui, []);
});

test('AC-133 sự kiện của ô khác (CodeMirror, ô tìm) không tới terminal nào; trang tự trao focus, bộ gõ không giành', () => {
  const d = dungGan(), o = { value: '' };
  assert.strictEqual(d.phat('input', { target: o, inputType: 'insertText', data: 'a', isComposing: false }), false);
  assert.strictEqual(d.phat('compositionupdate', { target: o, data: 'a' }), false);
  d.phat('focus', {});
  d.phat('keydown', { target: d.body, keyCode: 86, key: 'v' });
  assert.deepStrictEqual([d.A.t.focusSo, d.B.t.focusSo, d.A.gui.length, d.B.gui.length], [0, 0, 0, 0]);
});

test('AC-133 dispose: Terminal đã đóng không nhận gì; bản app tiêm thêm vào trang đã có JigIme thì không gắn lần hai', () => {
  const d = dungGan();
  d.gB.dispose();
  assert.strictEqual(d.phat('input', { target: d.B.t, inputType: 'insertText', data: 'a', isComposing: false }), false);
  const so = Object.values(d.nghe).reduce((n, l) => n + l.length, 0);
  new Function('window', 'document', 'addEventListener', NGUON)(d.win, d.doc, d.add);
  assert.strictEqual(Object.values(d.nghe).reduce((n, l) => n + l.length, 0), so);
  d.phat('input', { target: d.A.t, inputType: 'insertText', data: 'q', isComposing: false });
  assert.deepStrictEqual(d.A.gui, ['q']);
});

// Chạy app/phim.js thật với window giả. AC-20, AC-21, AC-26, AC-51, AC-186.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function dung() {
  const nghe = {}; const gui = []; const tin = []; const nhan = [];
  const w = { addEventListener: (t, f) => { const c = nghe[t]; nghe[t] = c ? (e) => { c(e); f(e); } : f; }, top: { postMessage: (m) => { gui.push(m.k); tin.push(m); } }, Date, document: { hasFocus: () => !!w.coFocus, readyState: 'complete', getElementById: () => null }, HTMLElement: function () {} }; w.window = w;
  w.HTMLElement.prototype.focus = function () { nhan.push(this.ten); };
  vm.runInNewContext(fs.readFileSync(process.env.PHIM_JS || path.join(__dirname, '..', 'app/phim.js'), 'utf8'), w);
  const phim = (code, mod = {}, them = {}) => {
    const e = { code, key: code.replace(/^(Key|Digit)/, ''), metaKey: !!mod.cmd, ctrlKey: !!mod.ctrl, altKey: !!mod.alt, shiftKey: !!mod.shift, chan: false, preventDefault() { e.chan = true; }, stopImmediatePropagation() {}, ...them };
    nghe.keydown(e); return e;
  };
  const nut = (lop) => { const n = Object.create(w.HTMLElement.prototype); n.ten = lop; n.classList = { contains: (c) => c === lop }; return n; };
  return { phim, gui, tin, nghe, nhan, nut, w, win: vm.runInContext('window', w) };
}

const O = 'xterm-helper-textarea';
test('AC-51 khung chưa được trao focus thì terminal không tự giành được', () => {
  const { nut, nhan } = dung(); nut(O).focus(); assert.deepEqual(nhan, []);
});
test('AC-51 trang cha trao focus thì terminal nhận, dù app không active', () => {
  const { nghe, nut, nhan, win } = dung(); nghe.focus({ target: win }); nut(O).focus(); assert.deepEqual(nhan, [O]);
});
test('AC-51 mất focus rồi thì lại không tự giành được', () => {
  const { nghe, nut, nhan, win } = dung(); nghe.focus({ target: win }); nghe.blur({ target: win }); nut(O).focus(); assert.deepEqual(nhan, []);
});
test('AC-51 ô nhập trong khung đổi focus không tính là mất focus của khung', () => {
  const { nghe, nut, nhan, win } = dung(); nghe.focus({ target: win }); nghe.blur({ target: {} }); nut(O).focus(); assert.deepEqual(nhan, [O]);
});
test('AC-51 khung đang giữ focus sẵn, không có sự kiện nào, vẫn nhận được', () => {
  const { nut, nhan, w } = dung(); w.coFocus = true; nut(O).focus(); assert.deepEqual(nhan, [O]);
});
test('AC-51 chỉ chặn ô nhập của terminal, phần tử khác giữ nguyên', () => {
  const { nut, nhan } = dung(); nut('cm-content').focus(); assert.deepEqual(nhan, ['cm-content']);
});

for (const [code, mod, k] of [['KeyP', { cmd: 1, shift: 1 }, 'cmd+shift+p'], ['KeyR', { cmd: 1, shift: 1 }, 'cmd+shift+r'], ['KeyO', { cmd: 1 }, 'cmd+o'], ['KeyB', { cmd: 1 }, 'cmd+b'], ['KeyJ', { cmd: 1 }, 'cmd+j'], ['Digit1', { cmd: 1 }, 'cmd+1'], ['Digit3', { cmd: 1 }, 'cmd+3'], ['KeyW', { cmd: 1 }, 'cmd+w'], ['KeyE', { cmd: 1, shift: 1 }, 'cmd+shift+e'], ['Tab', { ctrl: 1 }, 'ctrl+tab'], ['Tab', { ctrl: 1, shift: 1 }, 'ctrl+shift+tab'], ['KeyP', { cmd: 1 }, 'cmd+p'], ['KeyF', { cmd: 1, shift: 1 }, 'cmd+shift+f'], ['KeyL', { cmd: 1, shift: 1 }, 'cmd+shift+l'], ['KeyT', { cmd: 1 }, 'cmd+t'], ['BracketLeft', { cmd: 1, shift: 1 }, 'cmd+shift+bracketleft'], ['BracketRight', { cmd: 1, shift: 1 }, 'cmd+shift+bracketright'], ['KeyV', { cmd: 1, shift: 1 }, 'cmd+shift+v']]) {
  test(`AC-20 ${k} thuộc về app`, () => {
    const { phim, gui } = dung(); const e = phim(code, mod);
    assert.deepEqual(gui, [k]); assert.ok(e.chan);
  });
}
test('AC-26 cmd+alt+c thuộc về app, kể cả khi phím ra ký tự của Option', () => {
  const [code, mod, k] = ['KeyC', { cmd: 1, alt: 1 }, 'cmd+alt+c'];
  const { phim, gui } = dung(); const e = phim(code, mod);
  assert.deepEqual(gui, [k]); assert.ok(e.chan);
});
for (const [code, mod, ten] of [['KeyC', { ctrl: 1 }, 'Ctrl+C'], ['KeyD', { ctrl: 1 }, 'Ctrl+D'], ['KeyR', { ctrl: 1 }, 'Ctrl+R'], ['KeyZ', { ctrl: 1 }, 'Ctrl+Z'], ['KeyB', { ctrl: 1 }, 'Ctrl+B'], ['KeyG', { ctrl: 1 }, 'Ctrl+G ở terminal'], ['KeyA', {}, 'chữ thường'], ['KeyF', { cmd: 1 }, 'Cmd+F'], ['KeyC', { cmd: 1 }, 'Cmd+C'], ['KeyV', { cmd: 1 }, 'Cmd+V'], ['KeyR', { cmd: 1 }, 'Cmd+R'], ['KeyQ', { cmd: 1 }, 'Cmd+Q']]) {
  test(`AC-21 ${ten} không bị app giữ`, () => {
    const { phim, gui } = dung(); const e = phim(code, mod);
    assert.deepEqual(gui, []); assert.ok(!e.chan);
  });
}
test('AC-21 Ctrl+G trong Tab tệp thuộc về app', () => {
  const { phim, gui } = dung(); phim('KeyG', { ctrl: 1 }, { target: { closest: () => ({}) } });
  assert.deepEqual(gui, ['ctrl+g']);
});
test('AC-21 đang gõ tổ hợp bộ gõ thì không bắt', () => {
  const { phim, gui } = dung(); phim('KeyO', { cmd: 1 }, { isComposing: true });
  assert.deepEqual(gui, []);
});
test('AC-20 chuỗi Cmd+K Cmd+S mở bảng phím, Cmd+S lẻ trong Tab tệp để CodeMirror lưu', () => {
  const { phim, gui } = dung();
  phim('KeyK', { cmd: 1 }); phim('MetaLeft', { cmd: 1 }, { key: 'Meta' });
  const e = phim('KeyS', { cmd: 1 });
  assert.deepEqual(gui, ['cmd+k cmd+s']); assert.ok(e.chan);
  const e2 = phim('KeyS', { cmd: 1 }, { target: { closest: () => ({}) } });
  assert.equal(gui.length, 1); assert.ok(!e2.chan);
});
test('AC-47 Cmd+S từ terminal báo lên app, không nằm lại trong iframe ttyd', () => {
  const { phim, gui } = dung(); const e = phim('KeyS', { cmd: 1 }, { target: { closest: () => null } });
  assert.deepEqual(gui, ['cmd+s']); assert.ok(e.chan);
});

test('AC-53 khung mất phím báo lên trang trên cùng', () => {
  const { nghe, tin, w } = dung(); nghe.blur({ target: w });
  assert.deepEqual(tin, [{ jig: 'roi' }]);
});

test('AC-53 trang trên cùng bảo lấy lại phím thì focus đúng phần tử vừa giữ', () => {
  const { nghe, w } = dung(); let so = 0; const o = { focus: () => so++ };
  nghe.focusin({ target: o }); nghe.message({ source: w.top, data: { jig: 'lay-phim' } });
  assert.equal(so, 1);
});

test('AC-53 terminal đã mất focus vì trang giành, lệnh lấy lại phím vẫn qua được chốt focus của khung', () => {
  const { nghe, nhan, nut, w, win } = dung(); const o = nut('xterm-helper-textarea');
  nghe.focus({}); nghe.focusin({ target: o }); nghe.blur({ target: win });
  o.focus(); assert.deepEqual(nhan, []);
  nghe.message({ source: w.top, data: { jig: 'lay-phim' } });
  assert.deepEqual(nhan, ['xterm-helper-textarea']);
});

test('AC-53 cú bấm thật vào terminal trao focus trước lúc xterm gọi focus(), sự kiện giả thì không', () => {
  const { nghe, nhan, nut } = dung(); const o = nut('xterm-helper-textarea');
  nghe.mousedown({ isTrusted: false }); o.focus(); assert.deepEqual(nhan, []);
  nghe.mousedown({ isTrusted: true }); o.focus(); assert.deepEqual(nhan, ['xterm-helper-textarea']);
});

test('AC-53 tin lấy lại phím từ khung khác bị bỏ qua, nên xem trước không điều khiển được focus', () => {
  const { nghe } = dung(); let so = 0; const o = { focus: () => so++ };
  nghe.focusin({ target: o }); nghe.message({ source: {}, data: { jig: 'lay-phim' } });
  assert.equal(so, 0);
});

test('AC-85 Cmd+C trong terminal khi xterm không có chữ chọn: app chép vùng tmux vừa chọn', () => {
  const { phim, gui, nut } = dung(); const e = phim('KeyC', { cmd: 1 }, { target: nut(O) });
  assert.deepEqual(gui, ['cmd+c']); assert.ok(e.chan);
});
test('AC-85 Cmd+C khi xterm có chữ chọn bằng Option+kéo: để menu Copy chép như cũ', () => {
  const { phim, gui, nut, win } = dung(); win.term = { hasSelection: () => true };
  const e = phim('KeyC', { cmd: 1 }, { target: nut(O) });
  assert.deepEqual(gui, []); assert.ok(!e.chan);
});
test('AC-85 Cmd+C ngoài terminal (trình soạn, ô nhập) không bị app giữ', () => {
  const { phim, gui } = dung(); const e = phim('KeyC', { cmd: 1 }, { target: { classList: { contains: () => false }, closest: () => null } });
  assert.deepEqual(gui, []); assert.ok(!e.chan);
});


// AC-108: dán ảnh trong terminal
function danAnh({ chu = '', anh = true, lop = O, cha = true } = {}) {
  const r = dung(), cho = [];
  r.w.parent = cha ? { postMessage: (m, o, tr) => cho.push({ m, o, tr }) } : r.w;
  r.w.location = { ancestorOrigins: ['http://127.0.0.1:8399'] };
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer;
  const file = { type: 'image/png', arrayBuffer: () => Promise.resolve(bytes) };
  const items = anh ? [{ kind: 'file', type: 'image/png', getAsFile: () => file }] : [];
  const d = { types: [...(chu ? ['text/plain'] : []), ...(anh ? ['Files'] : [])], getData: (k) => (k === 'text/plain' ? chu : ''), items: Object.assign({ length: items.length }, items) };
  const e = { target: { classList: { contains: (c) => c === lop } }, clipboardData: d, chan: false, dung: false, preventDefault() { e.chan = true; }, stopImmediatePropagation() { e.dung = true; } };
  r.nghe.paste(e);
  return { e, cho };
}
test('AC-108 clipboard chỉ có ảnh: chặn xterm, gửi ảnh cho trang cha đúng origin', async () => {
  const { e, cho } = danAnh(); await new Promise((r) => setImmediate(r));
  assert.equal(e.chan && e.dung, true);
  assert.equal(cho.length, 1); assert.equal(cho[0].m.jig, 'dan-anh'); assert.equal(cho[0].m.loai, 'image/png'); assert.equal(cho[0].m.anh.byteLength, 4);
  assert.equal(cho[0].o, 'http://127.0.0.1:8399'); assert.deepEqual(cho[0].tr, [cho[0].m.anh]);
});
test('AC-108 có chữ thì để xterm dán chữ như cũ', async () => {
  const { e, cho } = danAnh({ chu: 'ls -la' }); await new Promise((r) => setImmediate(r));
  assert.equal(e.chan, false); assert.equal(cho.length, 0);
});
test('AC-108 không phải ô nhập của terminal, không có ảnh, hay không nằm trong trang cha thì bỏ qua', async () => {
  for (const x of [danAnh({ lop: 'cm-content' }), danAnh({ anh: false }), danAnh({ cha: false })]) { await new Promise((r) => setImmediate(r)); assert.equal(x.e.chan, false); assert.equal(x.cho.length, 0); }
});
test('AC-186 ⌘⇧N (Move Terminal to New Window) thuộc về app, không xuống Host', () => {
  const { phim, gui } = dung(); const e = phim('KeyN', { cmd: 1, shift: 1 });
  assert.deepEqual(gui, ['cmd+shift+n']); assert.ok(e.chan);
});

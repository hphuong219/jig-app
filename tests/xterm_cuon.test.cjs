// AC-191 (FR-93): thanh cuộn của xterm.js 6 ở cả hai cửa sổ (Phương 18/11 «sao lại có thanh scroll trông thô thế»). Luật CSS của Jig ghi đè
// man/ssh/trang/vendor/xterm.css (không sửa vendor): viewport trong suốt (nền #000 của vendor lộ thành thanh đen dày ở đáy), không thanh ngang,
// thanh dọc mảnh theo token --muted. Đo thật hai cửa sổ ở tests/e2e_tach.cjs (e2e_tach_mac.sh).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const goc = path.join(__dirname, '..', 'man', 'ssh', 'trang');
const luat = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), kb: m[2] }));
const tim = (css, sel) => luat(css).filter((r) => r.sel.split(',').map((s) => s.trim()).includes(sel));
const CSS = { 'trang.css': fs.readFileSync(path.join(goc, 'ssh.css'), 'utf8'), 'tach/tach.css': fs.readFileSync(path.join(goc, 'tach', 'tach.css'), 'utf8') };

for (const [ten, css] of Object.entries(CSS)) {
  test(`AC-191 ${ten}: viewport xterm trong suốt, bắt đầu từ .xt để thắng luật vendor`, () => {
    const r = tim(css, '.xt .xterm .xterm-viewport');
    assert.ok(r.length, 'thiếu luật .xt .xterm .xterm-viewport');
    assert.match(r.map((x) => x.kb).join(';'), /background-color:\s*transparent/);
  });
  test(`AC-191 ${ten}: thanh ngang ẩn hẳn`, () => {
    const r = tim(css, '.xt .xterm .xterm-scrollable-element>.scrollbar.horizontal');
    assert.ok(r.length, 'thiếu luật ẩn thanh ngang');
    assert.match(r.map((x) => x.kb).join(';'), /display:\s*none/);
  });
  test(`AC-191 ${ten}: thanh dọc mảnh, màu theo token --sb (cùng thanh cuộn chung của Jig), không xám đặc`, () => {
    const r = tim(css, '.xt .xterm .xterm-scrollable-element>.scrollbar.vertical>.slider');
    assert.ok(r.length, 'thiếu luật slider dọc');
    const kb = r.map((x) => x.kb).join(';');
    assert.match(kb, /var\(--sb\)/);
    assert.match(kb, /width:\s*[4-6]px/);
  });
}

for (const [ten, css] of Object.entries(CSS)) {
  test(`AC-191 ${ten}: thanh dọc nổi, rộng không quá 8 px, không rãnh xám đặc`, () => {
    const r = tim(css, '.xt .xterm .xterm-scrollable-element>.scrollbar.vertical');
    assert.match(r.map((x) => x.kb).join(';'), /width:\s*[1-8]px/);
    const v = tim(css, '.xt .xterm .xterm-viewport').map((x) => x.kb).join(';');
    assert.match(v, /scrollbar-width:\s*none/);
    assert.ok(tim(css, '.xt .xterm .xterm-viewport::-webkit-scrollbar').length, 'thiếu luật ẩn rãnh webkit của viewport');
  });
}

test('AC-191 không sửa man/ssh/trang/vendor: nền #000 của xterm.css còn nguyên, luật Jig nằm ngoài vendor', () => {
  const v = fs.readFileSync(path.join(goc, 'vendor', 'xterm.css'), 'utf8');
  assert.match(v, /\.xterm \.xterm-viewport\s*\{[^}]*background-color:\s*#000/);
  assert.doesNotMatch(v, /scrollbar\.horizontal/);
});

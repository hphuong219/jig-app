// AC-193 (Phương 18/11 «có, sửa cả hai trong 1.14.3»): chỉ báo vị trí cuộn của tmux ([n/m] vàng, góc phải trên) bị cụm nút nổi che, nên Jig hiện nhãn riêng
// «Scrolled · n/m · type to return» ở góc phải dưới, cả hai cửa sổ. Đo thật hai cửa sổ ở tests/e2e_tach.cjs (ảnh ~/jig-anh/AC-193).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const goc = path.join(__dirname, '..', 'man', 'ssh', 'trang');
const src = fs.readFileSync(path.join(goc, 'js', 'pty.js'), 'utf8');
const a = src.indexOf('const xtCuon = x => {'), b = src.indexOf('const taoXt = ');
const chay = (dong, nenVang) => {
  const x = { cuon: { hidden: true, textContent: '' }, term: { buffer: { active: { viewportY: 0, getLine: () => ({ translateToString: () => dong, getCell: () => ({ isBgPalette: () => nenVang, getBgColor: () => 3 }) }) } }, onWriteParsed: (f) => { x.ghi = f; } } };
  vm.runInNewContext(src.slice(a, b) + ';xtCuon(x)', { x, requestAnimationFrame: (f) => f() });
  x.ghi();
  return x.cuon;
};

test('AC-193 pty.js: có khai nhãn cuộn và gắn vào mỗi terminal', () => {
  assert.ok(a > 0 && b > a, 'thiếu xtCuon');
  assert.match(src, /x\.cuon = el\('div', null, 'xt-cuon'\)/);
  assert.match(src, /xtCuon\(x\)/);
});
test('AC-193 nhãn hiện «Scrolled · 42/78 · type to return» khi hàng đầu có chỉ báo tmux nền vàng', () => {
  const c = chay('                                  10:01 [42/78]', true);
  assert.strictEqual(c.hidden, false);
  assert.strictEqual(c.textContent, 'Scrolled · 42/78 · type to return');
});
test('AC-193 nhãn hiện cả khi tmux ghi thêm số kết quả tìm', () => {
  assert.strictEqual(chay('10:01 [3/9] (2 results)', true).hidden, false);
});
test('AC-193 nhãn ẩn khi hàng đầu không có chỉ báo', () => {
  assert.strictEqual(chay('$ ls', true).hidden, true);
});
test('AC-193 nhãn ẩn khi «[1/2]» do chương trình tự in (không nền vàng)', () => {
  assert.strictEqual(chay('step [1/2]', false).hidden, true);
});
for (const [ten, tep] of [['man/ssh/trang/ssh.css', 'ssh.css'], ['man/ssh/trang/tach/tach.css', path.join('tach', 'tach.css')]]) {
  test(`AC-193 ${ten}: nhãn góc phải dưới, không nhận chuột, không đè lên góc phải trên`, () => {
    const css = fs.readFileSync(path.join(goc, tep), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const m = /\.xt>\.xt-cuon\{([^}]*)\}/.exec(css);
    assert.ok(m, 'thiếu luật .xt>.xt-cuon');
    assert.match(m[1], /position:absolute/);
    assert.match(m[1], /bottom:/);
    assert.match(m[1], /right:/);
    assert.doesNotMatch(m[1], /(^|;)top:/);
    assert.match(m[1], /pointer-events:none/);
    assert.match(css, /\.xt>\.xt-cuon\[hidden\]\{display:none\}/);
  });
}

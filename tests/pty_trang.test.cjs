// AC-132 (FR-74, ADR-1), AC-185 (lề terminal ở đường pty mặc định): ở cờ CAU_TERM=pty, khung terminal là Terminal của xterm.js trong tài liệu trang SSH, không iframe ttyd.
// Nạp cả trang thật (tests/nap_ssh.cjs) trong DOM giả, với xterm.js, FitAddon và WebSocket giả: đo việc trang làm, không dò chuỗi mã.
// Cái cần trình duyệt thật (vẽ, bộ gõ, phím NSEvent) đo bằng e2e trên Mac: tests/e2e_*.
const test = require('node:test');
const assert = require('node:assert');
const { napTrang, ngat } = require('./nap_ssh.cjs');

const TT = (phien) => ({ may: [{ ten: 'a' }, { ten: 'b' }], phien, giu: [], toi_da: 6, han_phut: 240, giu_host: true });
const P = (url, tabs) => ({ url, tabs, con_phut: 200, han_phut: 240, cong: 0, ket_noi: 'xong' });

function trang({ phien = { a: P('u1', [{ id: '@1', dang: true }, { id: '@2', dang: false }]) }, pty = true, dap = {} } = {}) {
  const hen = [], T = [], W = [], goi = [];
  const tt = { v: TT(phien) };
  let doc = null;
  class Terminal {
    constructor(o) {
      this.options = { ...o };
      this.cols = 100;
      this.rows = 30;
      this.viet = [];
      this.cb = {};
      this.unicode = { activeVersion: '6' };
      this.addons = [];
      this.reset = () => { this.soReset = (this.soReset || 0) + 1; };
      this.focus = () => { this.soFocus = (this.soFocus || 0) + 1; };
      T.push(this);
    }
    loadAddon(a) { this.addon = a; this.addons.push(a); }
    attachCustomKeyEventHandler(f) { this.phim = f; }
    open(el) { this.textarea = doc.createElement('textarea'); this.textarea.classList.add('xterm-helper-textarea'); el.append(this.textarea); this.el = el; }
    onData(f) { this.cb.data = f; }
    onBinary(f) { this.cb.bin = f; }
    onResize(f) { this.cb.resize = f; }
    onWriteParsed() {}
    write(b, xong) { this.viet.push([b, xong]); }
    dispose() { this.boDi = true; }
  }
  class WebSocket {
    constructor(u) { this.url = u; this.readyState = 0; this.gui = []; W.push(this); }
    send(d) { this.gui.push(typeof d === 'string' ? JSON.parse(d) : Array.from(d)); }
    close() { this.readyState = 3; this.dong = true; }
    mo() { this.readyState = 1; this.onopen && this.onopen(); }
    toi(n) { this.onmessage({ data: new Uint8Array(n).buffer }); }
    dut() { this.readyState = 3; this.onclose && this.onclose(); }
    get lenh() { return this.gui.filter((x) => !Array.isArray(x)); }
  }
  const ime = [], mm = [];
  const gia = {
    setTimeout: (f, ms) => { hen.push([ms, f]); return hen.length; }, clearTimeout() {},
    matchMedia: () => ({ matches: false, addEventListener: (t, f) => mm.push(f) }),
    location: { origin: 'http://127.0.0.1:8301', host: '127.0.0.1:8301', href: 'http://127.0.0.1:8301/ssh', hash: '', ancestorOrigins: [] },
    ...(pty ? { JIG_TERM: 'pty', Terminal, Unicode11Addon: { Unicode11Addon: class { constructor() { this.u11 = true; } } }, FitAddon: { FitAddon: class { fit() { this.so = (this.so || 0) + 1; } } }, WebSocket, TextEncoder, JigIme: { gan: (t) => { ime.push(t); return { dispose() { t.imeBo = true; } }; } } } : {}),
  };
  // fetch riêng: thân có thể là ảnh (ArrayBuffer), không phải JSON
  const fetch = async (u, o = {}) => {
    goi.push([u, typeof o.body === 'string' ? JSON.parse(o.body) : o.body, o.headers || {}]);
    const r = u.startsWith('/ssh/trang-thai') ? tt.v : dap[u.split('?')[0]] ?? {};
    return { ok: true, json: async () => JSON.parse(JSON.stringify(r)) };
  };
  const s = napTrang({ ...gia, fetch });
  doc = s.doc;
  Object.assign(s, { hen, T, W, tt, ime, mm, goiCau: goi });
  // Chạy hẹn nối lại của khung Host h (pty.js giữ mã hẹn ở XT[h].hen), trả số ms nó chờ; không có hẹn thì -1.
  s.chay = async (h = 'a') => {
    const id = s.x(`XT[${JSON.stringify(h)}] && XT[${JSON.stringify(h)}].hen`);
    if (!id || !hen[id - 1]) return -1;
    const [m, f] = hen[id - 1];
    hen[id - 1] = [m, () => {}];
    await f();
    await ngat();
    return m;
  };
  return s;
}
const xt = (s, h = 'a') => s.doc.querySelectorAll('#khung>.xt').find((d) => d.dataset.h === h) || null;

test('AC-132 cờ pty: khung terminal là Terminal của xterm.js trong trang, không có iframe ttyd; WebSocket /ssh/pty đúng Host, tab đang chọn, cỡ của xterm', async () => {
  const s = trang(); await ngat(20);
  assert.equal(s.doc.querySelectorAll('#khung>iframe').length, 0);
  assert.ok(xt(s) && xt(s).classList.contains('hien'));
  assert.equal(s.T.length, 1);
  assert.equal(s.W.length, 1);
  const u = new URL(s.W[0].url);
  assert.deepStrictEqual([u.protocol, u.host, u.pathname, u.searchParams.get('host'), u.searchParams.get('tab'), u.searchParams.get('c'), u.searchParams.get('r')], ['ws:', '127.0.0.1:8301', '/ssh/pty', 'a', '@1', '100', '30']);
  assert.equal(s.W[0].binaryType, 'arraybuffer');
  // Tuỳ chọn ttyd đã truyền bằng -t nay là tuỳ chọn của Terminal
  const o = s.T[0].options;
  assert.deepStrictEqual([o.scrollback, o.fontSize, o.macOptionClickForcesSelection, o.altClickMovesCursor, o.minimumContrastRatio], [0, 13, true, false, 4.5]);
  assert.equal(s.ime.length, 1, 'bộ gõ gắn theo từng Terminal (AC-133)');
});

test('AC-132 cờ ttyd: vẫn là iframe như trước, không dựng xterm', async () => {
  const s = trang({ pty: false }); await ngat(20);
  assert.equal(s.doc.querySelectorAll('#khung>iframe').length, 1);
  assert.equal(s.doc.querySelectorAll('#khung>.xt').length, 0);
  assert.equal(s.h.PTY, false);
});

test('AC-132 byte hai chiều: gõ là khung nhị phân, đổi cỡ là {"t":"r"}, đổi tab là {"t":"w"} trên cùng WebSocket, không nối lại', async () => {
  const s = trang(); await ngat(20);
  const w = s.W[0]; w.mo();
  s.T[0].cb.data('é\r');
  assert.deepStrictEqual(w.gui[0], [...Buffer.from('é\r')]);
  s.T[0].cb.bin('\x80');
  assert.deepStrictEqual(w.gui[1], [0x80]);
  s.T[0].cb.resize({ cols: 90, rows: 20 });
  assert.deepStrictEqual(w.lenh.pop(), { t: 'r', c: 90, r: 20 });
  s.tt.v = TT({ a: P('u1', [{ id: '@1', dang: false }, { id: '@2', dang: true }]) });
  await s.h.nap(); await ngat();
  assert.deepStrictEqual(w.lenh.pop(), { t: 'w', w: '@2' });
  assert.equal(s.W.length, 1);
});

test('AC-132 áp lực ngược: quá 1 MB chưa vẽ thì xin dừng, vẽ xong xuống dưới 128 KB thì xin đọc tiếp', async () => {
  const s = trang(); await ngat(20);
  const w = s.W[0]; w.mo();
  for (let i = 0; i < 17; i++) w.toi(65536);
  assert.deepStrictEqual(w.lenh, [{ t: 'p' }]);
  const viet = s.T[0].viet;
  viet.slice(0, 15).forEach(([, xong]) => xong());
  assert.deepStrictEqual(w.lenh, [{ t: 'p' }], 'còn 128 KB chưa vẽ: chưa đọc tiếp');
  viet[15][1]();
  assert.deepStrictEqual(w.lenh, [{ t: 'p' }, { t: 'g' }]);
});

test('AC-132 cầu khởi động lại: WebSocket đứt thì nối lại trong ≤ 3 s, lấy lại cookie trước, tmux vẽ lại trên màn đã xoá', async () => {
  const s = trang(); await ngat(20);
  s.W[0].mo();
  s.W[0].dut();
  const ms = await s.chay();
  assert.ok(ms <= 3000, ms);
  assert.equal(s.W.length, 2);
  assert.ok(s.goiCau.some(([u]) => u === '/ssh/pty/cookie'));
  assert.equal(new URL(s.W[1].url).searchParams.get('tab'), '@1');
  s.W[1].mo();
  assert.equal(s.T[0].soReset, 1);
  assert.equal(s.T.length, 1, 'cùng một Terminal, không dựng lại');
  // Cầu chưa lên lại: thử tiếp, mỗi lần chờ không quá 1 s
  s.W[1].dut();
  let tong = 0;
  for (let i = 0; i < 4; i++) { const m = await s.chay(); assert.ok(m <= 1000, m); tong += m; s.W[s.W.length - 1].dut(); }
  assert.ok(s.W.length >= 6);
});

test('AC-132 mở lại Host (url mới): cùng Terminal nối lại vào phiên mới; Phiên tắt hẳn (không còn trong PHIEN, không ở giu): bỏ khung, không nối lại', async () => {
  const s = trang(); await ngat(20);
  const w = s.W[0]; w.mo();
  s.tt.v = TT({ a: P('u2', [{ id: '@5', dang: true }]) });
  await s.h.nap(); await ngat();
  assert.deepStrictEqual(w.lenh.pop(), { t: 'w', w: '@5' });
  w.dut();
  await s.chay();
  assert.equal(s.T.length, 1);
  assert.equal(new URL(s.W[1].url).searchParams.get('tab'), '@5');
  s.tt.v = TT({});
  await s.h.nap(); await ngat();
  assert.ok(s.W[1].dong && s.T[0].boDi && s.T[0].imeBo);
  assert.equal(s.doc.querySelectorAll('#khung>.xt').length, 0);
  s.W[1].dut();
  assert.equal(await s.chay(), -1);
  assert.equal(s.W.length, 2);
});

test('AC-132 cầu khởi động lại (FR-74): Host chỉ còn trong giu thì giữ khung, nối lại với lai=1 để cầu nhận lại Phiên; lần nối đầu không có lai', async () => {
  const s = trang(); await ngat(20);
  assert.equal(new URL(s.W[0].url).searchParams.get('lai'), null);
  s.W[0].mo();
  s.W[0].dut();
  s.tt.v = { ...TT({}), giu: ['a'] };
  await s.h.nap(); await ngat();
  assert.equal(s.T[0].boDi, undefined);
  await s.chay();
  assert.equal(new URL(s.W[1].url).searchParams.get('lai'), '1');
  s.W[1].mo();
  s.tt.v = TT({ a: P('u9', [{ id: '@1', dang: true }]) });
  await s.h.nap(); await ngat();
  assert.deepStrictEqual([s.T.length, s.T[0].soReset], [1, 1]);
});

test('AC-132 phím của app (AC-20, AC-21): Cmd+T, Cmd+W, Cmd+P, Cmd+J, Ctrl+Tab không tới xterm; chữ thường và Ctrl+C thì tới', async () => {
  const s = trang(); await ngat(20);
  const k = s.T[0].phim;
  for (const e of [{ key: 't', metaKey: true }, { key: 'w', metaKey: true }, { key: 'p', metaKey: true }, { key: 'j', metaKey: true }, { key: 'Tab', ctrlKey: true }]) assert.equal(k({ type: 'keydown', ...e }), false, JSON.stringify(e));
  for (const e of [{ key: 'a' }, { key: 'c', ctrlKey: true }, { key: 'Enter', shiftKey: true }]) assert.equal(k({ type: 'keydown', ...e }), true, JSON.stringify(e));
});

test('AC-132 đổi theme (AC-58) và đổi bố cục (FR-65): không dựng lại Terminal, không nối lại WebSocket, không mất chữ', async () => {
  const s = trang(); await ngat(20);
  s.W[0].mo();
  s.W[0].toi(10);
  const theme = s.T[0].options.theme;
  s.mm.forEach((f) => f({ matches: true }));
  assert.notStrictEqual(s.T[0].options.theme, theme, 'màu đặt lại tại chỗ');
  s.h.doiBo('editor'); await ngat();
  s.h.doiBo('panel'); await ngat();
  const theo = s.ctx.dangTheo.filter((o) => o.n === xt(s));
  assert.equal(theo.length, 1);
  theo[0].f();
  assert.ok(s.T[0].addon.so >= 2, 'fit lại theo khung');
  assert.deepStrictEqual([s.T.length, s.W.length, s.T[0].boDi, s.T[0].soReset, s.T[0].viet.length], [1, 1, undefined, undefined, 1]);
  assert.equal(s.doc.querySelectorAll('#khung>.xt').length, 1);
});

test('AC-132 dán khi clipboard chỉ có ảnh (AC-108): trang gửi ảnh thẳng lên cầu, không qua postMessage; có chữ thì để xterm dán', async () => {
  const s = trang(); await ngat(20);
  const ta = s.T[0].textarea;
  const dan = (types, items) => { const e = { clipboardData: { types, items, getData: (t) => (types.includes(t) ? 'chữ' : '') }, preventDefault() { e.chan = true; }, stopImmediatePropagation() {} }; (ta.nghe.paste || []).forEach((f) => f(e)); return e; };
  const e1 = dan(['text/plain'], [{ kind: 'string', type: 'text/plain' }]);
  assert.ok(!e1.chan);
  const anh = { kind: 'file', type: 'image/png', getAsFile: () => ({ type: 'image/png', arrayBuffer: async () => new Uint8Array([1, 2]).buffer }) };
  const e2 = dan(['Files'], Object.assign([anh], { length: 1 }));
  assert.ok(e2.chan);
  await ngat();
  const g = s.goiCau.find(([u]) => u === '/ssh/dan-anh');
  assert.ok(g && g[2]['X-Fa-Host'] === 'a' && g[2]['X-Fa-Loai'] === 'image/png' && g[1].byteLength === 2);
});

test('AC-132 bấm Host (AC-50): vào terminal là term.focus() của đúng Host; lúc đang đợi Host mới, ô nhập của xterm cũ nhả focus (AC-51)', async () => {
  const s = trang({ phien: { a: P('u1', [{ id: '@1', dang: true }]), b: P('u3', [{ id: '@3', dang: true }]) } }); await ngat(20);
  s.W.forEach((w) => w.mo());
  const [ta, tb] = s.T;
  const truoc = tb.soFocus || 0;
  s.h.mo('b'); await ngat();
  assert.ok((tb.soFocus || 0) > truoc);
  assert.ok(xt(s, 'b').classList.contains('hien') && !xt(s, 'a').classList.contains('hien'));
  assert.equal(s.h.laTerm(ta.textarea), true);
  assert.equal(s.h.laTerm(s.doc.body), false);
});

// Ô gõ chữ như ô tìm Host (#r-tim là input type=search); DOM giả không dựng thẻ input từ HTML nên tạo thẳng.
const oGo = (s) => { const o = s.doc.createElement('input'); o.type = 'search'; s.doc.body.append(o); return o; };
test('FR-117 nối lại không kéo focus vào terminal: đang gõ ở ô tìm Host thì focus và chữ ở yên đó, terminal không nhận ký tự nào', async () => {
  const s = trang(); await ngat(20);
  s.W[0].mo();
  const o = oGo(s), t = s.T[0];
  o.focus();
  const truoc = t.soFocus || 0;
  s.W[0].dut();
  await s.chay();
  s.W[1].mo();
  assert.equal(s.doc.activeElement, o, 'focus vẫn ở ô tìm Host');
  assert.equal(t.soFocus || 0, truoc, 'không gọi term.focus() khi nối lại');
  // phím gõ tiếp ở ô tìm không tới WebSocket của terminal
  assert.equal(s.W[1].gui.filter(Array.isArray).length, 0);
});

test('FR-117 nối lại khi không ô nào giữ focus cũng không tự vào terminal: chỉ bấm, chọn tab hay phím mới đưa focus vào', async () => {
  const s = trang(); await ngat(20);
  s.W[0].mo();
  const t = s.T[0], truoc = t.soFocus || 0;
  s.doc.activeElement = s.doc.body;
  s.W[0].dut();
  await s.chay();
  s.W[1].mo();
  assert.equal(t.soFocus || 0, truoc);
  s.h.vaoTerm();
  assert.ok((t.soFocus || 0) > truoc, 'lệnh của người dùng (⌘J, chọn tab) vẫn vào được terminal');
});

test('FR-117 lần mở đầu (tải lại trang) nhường focus khi người dùng đang gõ ở ô khác; ô không gõ (body, nút) thì vẫn vào terminal như AC-50', async () => {
  const s = trang(); await ngat(20);
  const o = oGo(s); o.focus();
  s.W[0].mo();
  assert.equal(s.T[0].soFocus || 0, 0);
  assert.equal(s.doc.activeElement, o);
  assert.equal(s.h.dangGoNoiKhac(), true);
  const s2 = trang(); await ngat(20);
  s2.W[0].mo();
  assert.equal(s2.T[0].soFocus, 1);
  assert.equal(s2.h.dangGoNoiKhac(), false);
  s2.T[0].textarea.focus();
  assert.equal(s2.h.dangGoNoiKhac(), false, 'ô nhập ẩn của xterm là terminal, không phải ô khác');
});

test('AC-185 lề trong 12/16 px ở đường pty như ở ttyd: một luật cho #khung>iframe và #khung>.xt, xterm mở trong .xt-o bên trong lề; cửa sổ phụ cùng lề, cùng token', async () => {
  const fs = require('node:fs'), path = require('node:path');
  const s = trang(); await ngat(20);
  const d = xt(s), o = s.T[0].el;
  assert.ok(o && o.classList.contains('xt-o') && o.parentNode === d, 'xterm mở trong .xt-o, con của .xt');
  const css = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.css'), 'utf8');
  assert.match(css, /#khung>iframe,#khung>\.xt\{box-sizing:border-box;padding:var\(--k-5\) var\(--k-6\)\}/);
  assert.match(css, /#khung>\.xt>\.xt-o,#khung>\.xt>\.xt-o>\.xterm\{height:100%\}/);
  const phu = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'tach', 'tach.css'), 'utf8');
  assert.match(phu, /#khung>\.xt\{[^}]*box-sizing:border-box;padding:var\(--k-5\) var\(--k-6\)/);
  const tok = fs.readFileSync(path.join(__dirname, '..', 'ui', 'token.css'), 'utf8');
  assert.match(tok, /--k-5:12px/); assert.match(tok, /--k-6:16px/);
});

test('AC-192 độ rộng ô theo Unicode 11: pty.js nạp addon unicode11 và đặt activeVersion 11, bật allowProposedApi; cầu phục vụ và nạp addon ở cả hai cửa sổ', async () => {
  const fs = require('node:fs'), path = require('node:path');
  const s = trang(); await ngat(20);
  const t = s.T[0];
  assert.ok(t.addons.some((a) => a.u11), 'chưa loadAddon(new Unicode11Addon())');
  assert.equal(t.unicode.activeVersion, '11');
  assert.equal(t.options.allowProposedApi, true);
  const goc = path.join(__dirname, '..');
  const py = fs.readFileSync(path.join(goc, 'man', 'ssh', 'cau', 'pty.py'), 'utf8');
  assert.match(py, /"\/ssh\/vendor\/addon-unicode11\.js": VENDOR_DIR \/ "addon-unicode11\.js"/);
  assert.match(py, /<script src="\/ssh\/vendor\/addon-unicode11\.js"><\/script>/);
  assert.ok(fs.existsSync(path.join(goc, 'man', 'ssh', 'trang', 'vendor', 'addon-unicode11.js')) && fs.existsSync(path.join(goc, 'man', 'ssh', 'trang', 'vendor', 'LICENSE-addon-unicode11')));
  assert.match(fs.readFileSync(path.join(goc, 'build-app.sh'), 'utf8'), /rsync -a --exclude tests\/ --exclude __pycache__\/ --exclude README\.md --exclude TESTS man nguon/);  // FR-215: vendor ở man/ssh/trang/vendor, gói chép cả man/
  assert.match(fs.readFileSync(path.join(goc, 'man', 'ssh', 'trang', 'tach', 'tach.html'), 'utf8'), /__SSH_TERM__/);
});

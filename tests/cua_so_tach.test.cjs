// AC-186, AC-187 (FR-90): tab terminal ra cửa sổ riêng. Mã thật của trang SSH (tests/nap_ssh.cjs) và của trang phụ man/ssh/trang/tach/ trong DOM giả,
// với xterm.js, WebSocket và webkit.messageHandlers.jigCuaSo giả: đo việc trang làm và tin trang gửi app, không dò chuỗi mã.
// Phần của app (NSWindow, khung nhớ, màn hình, chỗ thả) và hai cửa sổ thật đo bằng e2e trên Mac: tests/e2e_tach_mac.sh.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { napTrang, napSsh, ngat } = require('./nap_ssh.cjs');
const { suKien } = require('./dom_gia.cjs');

const TT = (phien, giu = []) => ({ may: [{ ten: 'a' }, { ten: 'b' }], phien, giu, toi_da: 6, han_phut: 240, giu_host: true });
const P = (tabs, them = {}) => ({ url: 'u1', tabs, con_phut: 200, han_phut: 240, cong: 0, ket_noi: 'xong', ...them });
const BA = () => [
  { id: '@1', dang: false, ten: '' },
  { id: '@2', dang: true, ten: '' },
  { id: '@3', dang: false, ten: 'logs' },
];

// Xterm, FitAddon, WebSocket giả như tests/pty_trang.test.cjs.
function giaTerm(doc) {
  const T = [],
    W = [];
  class Terminal {
    constructor(o) {
      this.options = { ...o };
      this.cols = 100;
      this.rows = 30;
      this.focus = () => {};
      this.reset = () => {};
      T.push(this);
    }
    loadAddon() {}
    attachCustomKeyEventHandler() {}
    open(el) {
      this.textarea = doc().createElement('textarea');
      el.append(this.textarea);
    }
    onData() {}
    onBinary() {}
    onResize() {} onWriteParsed() {} unicode = {}
    write() {}
    dispose() {
      this.boDi = true;
    }
  }
  class WebSocket {
    constructor(u) {
      this.url = u;
      this.readyState = 0;
      this.gui = [];
      W.push(this);
    }
    send(d) {
      this.gui.push(typeof d === 'string' ? JSON.parse(d) : Array.from(d));
    }
    close() {
      this.readyState = 3;
      this.dong = true;
    }
    mo() {
      this.readyState = 1;
      this.onopen && this.onopen();
    }
  }
  return { T, W, gia: { JIG_TERM: 'pty', Terminal, Unicode11Addon: { Unicode11Addon: class {} }, FitAddon: { FitAddon: class { fit() {} } }, WebSocket, TextEncoder, JigIme: { gan: () => ({ dispose() {} }) } } };
}

// Trang SSH chính. app: có webkit.messageHandlers.jigCuaSo; pty: đường pty (mặc định FR-89) hay ttyd.
function chinh({ phien = { a: P(BA()) }, pty = true, app = true } = {}) {
  const tin = [],
    hen = [];
  const tt = { v: TT(phien) };
  let doc = null;
  const xt = giaTerm(() => doc);
  const fetch = async (u, o = {}) => {
    const r = u.startsWith('/ssh/trang-thai') ? tt.v : {};
    s && s.goi.push([u, typeof o.body === 'string' ? JSON.parse(o.body) : o.body]);
    return { ok: true, json: async () => JSON.parse(JSON.stringify(r)) };
  };
  let s = null;
  s = napTrang({
    fetch,
    setTimeout: (f, ms) => {
      hen.push([ms, f]);
      return hen.length;
    },
    clearTimeout() {},
    location: { origin: 'http://127.0.0.1:8301', host: '127.0.0.1:8301', href: 'http://127.0.0.1:8301/ssh', hash: '', ancestorOrigins: [] },
    ...(pty ? xt.gia : {}),
    ...(app ? { webkit: { messageHandlers: { jigCuaSo: { postMessage: (m) => tin.push(JSON.parse(JSON.stringify(m))) } } } } : {}),
  });
  s.goi = [];
  doc = s.doc;
  Object.assign(s, { tin, hen, tt, T: xt.T, W: xt.W });
  s.tabs = () => s.doc.querySelectorAll('#ttabs .ttab').filter((d) => !d.classList.contains('ttab-cong'));
  s.ten = () => s.tabs().map((d) => d.querySelector('.tab-ten').textContent);
  s.tach = () => s.tin.filter((m) => m.lam === 'tach');
  s.anh = async (v) => {
    s.tt.v = v;
    await s.h.nap();
    await ngat();
  };
  return s;
}
const menu = (s, i) => {
  const d = s.tabs()[i];
  d.oncontextmenu(suKien('contextmenu', { clientX: 40, clientY: 30, target: d }));
  return s.doc.querySelector('.menu-tab');
};
const muc = (m, chu) => m.querySelectorAll('[role=menuitem]').find((b) => b.textContent.startsWith(chu));

test('AC-186 chuột phải trên tab terminal: menu có Move to New Window ⌘⇧N; chọn là báo app đúng Host, tab, tên; tab rời hàng tab ngay', async () => {
  const s = chinh();
  await ngat(20);
  assert.deepStrictEqual(s.ten(), ['Terminal 1', 'Terminal 2', 'logs']);
  const m = menu(s, 0);
  assert.ok(m, 'có menu');
  const n = muc(m, 'Move to New Window');
  assert.ok(n && n.textContent.includes('⌘⇧N'));
  assert.equal(n.getAttribute('aria-disabled'), null);
  n.click();
  assert.deepStrictEqual(s.tach(), [{ lam: 'tach', host: 'a', tab: '@1', ten: 'Terminal 1', keo: false }]);
  assert.equal(s.doc.querySelector('.menu-tab'), null, 'chọn xong thì menu đóng');
  assert.deepStrictEqual(s.ten(), ['Terminal 2', 'logs'], 'tab rời ngay, tên mặc định của tab khác không đổi số');
});

test('AC-186 cầu ghi tab ở cửa sổ riêng (phien[h].tach): cửa sổ chính không hiện tab đó; tab đang chọn bị tách thì chọn tab khác ở cầu và ở khung xem', async () => {
  const s = chinh();
  await ngat(20);
  s.W[0].mo();
  await s.anh(TT({ a: P(BA(), { tach: ['@2'] }) }));
  assert.deepStrictEqual(s.ten(), ['Terminal 1', 'logs']);
  assert.deepStrictEqual(
    s.goi.filter(([u]) => u === '/ssh/tab').map(([, b]) => b),
    [{ host: 'a', lam: 'chon', id: '@1' }],
  );
  assert.deepStrictEqual(s.W[0].gui.filter((x) => !Array.isArray(x)).pop(), { t: 'w', w: '@1' }, 'khung xem của cửa sổ chính sang tab còn lại');
  await s.anh(TT({ a: P(BA(), { tach: ['@2'] }) }));
  assert.equal(s.goi.filter(([u]) => u === '/ssh/tab').length, 1, 'không xin chọn lại mỗi ảnh');
});

test('AC-186 mọi tab của Host ở cửa sổ riêng: khung xterm ở đây ẩn (một tab không hiện hai nơi), hàng tab nói rõ, + vẫn còn', async () => {
  const s = chinh();
  await ngat(20);
  await s.anh(TT({ a: P(BA(), { tach: ['@1', '@2', '@3'] }) }));
  assert.equal(s.tabs().length, 0);
  assert.match(s.doc.querySelector('#ttabs').textContent, /Terminals are in separate windows/);
  assert.ok(s.doc.querySelector('#ttabs .nut-moi'), 'vẫn mở được terminal mới');
  const x = s.doc.querySelectorAll('#khung>.xt')[0];
  assert.ok(x && !x.classList.contains('hien'));
});

test('AC-186 đóng cửa sổ phụ (cầu bỏ dấu): tab hiện lại ở cửa sổ chính, đúng chỗ cũ', async () => {
  const s = chinh();
  await ngat(20);
  await s.anh(TT({ a: P(BA(), { tach: ['@1'] }) }));
  assert.deepStrictEqual(s.ten(), ['Terminal 2', 'logs']);
  await s.anh(TT({ a: P(BA(), { tach: [] }) }));
  assert.deepStrictEqual(s.ten(), ['Terminal 1', 'Terminal 2', 'logs']);
});

test('AC-186 app không mở được cửa sổ (cầu không ghi dấu): tab tự hiện lại sau 3 s', async () => {
  const s = chinh();
  await ngat(20);
  muc(menu(s, 2), 'Move to New Window').click();
  assert.deepStrictEqual(s.ten(), ['Terminal 1', 'Terminal 2']);
  const [ms, f] = s.hen.filter(([m]) => m > 3000).pop();
  assert.ok(ms > 3000);
  s.x('TACH_CHO["a\\n@3"] = 1');
  f();
  assert.deepStrictEqual(s.ten(), ['Terminal 1', 'Terminal 2', 'logs']);
});

test('AC-186 mỗi ảnh trạng thái mới đi tới app nguyên vẹn (có cả tab đã tách) để chuyển cho các cửa sổ phụ', async () => {
  const s = chinh();
  await ngat(20);
  await s.anh({ ...TT({ a: P(BA(), { tach: ['@3'] }) }), phien_ban: 7 });
  const k = s.tin.filter((m) => m.lam === 'trang-thai').pop().k;
  assert.equal(k.phien_ban, 7);
  assert.deepStrictEqual(
    k.phien.a.tabs.map((t) => t.id),
    ['@1', '@2', '@3'],
  );
  assert.deepStrictEqual(k.phien.a.tach, ['@3']);
});

test('AC-186 ⌘⇧N và Bảng lệnh (Move Terminal to New Window): tách tab đang chọn', async () => {
  const s = chinh();
  await ngat(20);
  s.x('LENH_KHUNG.tach()');
  assert.deepStrictEqual(s.tach(), [{ lam: 'tach', host: 'a', tab: '@2', ten: 'Terminal 2', keo: false }]);
  // phim.js giữ ⌘⇧N cho app: tests/phim.test.cjs. Phím thật qua menu và Bảng lệnh: e2e trên Mac.
});

test('AC-186 cờ ttyd: mục mờ, title nói vì sao; chọn hay ⌘⇧N không báo app', async () => {
  const s = chinh({ pty: false });
  await ngat(20);
  const n = muc(menu(s, 0), 'Move to New Window');
  assert.equal(n.getAttribute('aria-disabled'), 'true');
  assert.match(n.title, /CAU_TERM=ttyd/);
  n.click();
  s.x('LENH_KHUNG.tach()');
  assert.deepStrictEqual(s.tach(), []);
  assert.match(s.doc.querySelector('#bao').textContent, /CAU_TERM=ttyd/);
});

test('AC-186 ngoài app (trình duyệt): mục mờ, title nói chỉ có trong app Jig', async () => {
  const s = chinh({ app: false });
  await ngat(20);
  const n = muc(menu(s, 1), 'Move to New Window');
  assert.equal(n.getAttribute('aria-disabled'), 'true');
  assert.match(n.title, /only in the Jig app/);
});

test('AC-186 menu chuột phải: Esc đóng và trả con trỏ về terminal; bấm ra ngoài thì đóng', async () => {
  const s = chinh();
  await ngat(20);
  const m = menu(s, 0);
  (m.nghe.keydown || []).forEach((f) => f(suKien('keydown', { key: 'Escape' })));
  assert.equal(s.doc.querySelector('.menu-tab'), null);
  menu(s, 0);
  (s.ctx.nghe.mousedown || []).forEach((f) => f(suKien('mousedown', { target: s.doc.body })));
  assert.equal(s.doc.querySelector('.menu-tab'), null);
});

// AC-187: kéo tab thả ra ngoài
const keo = (s, i, hieu) => {
  const d = s.tabs()[i];
  (d.nghe.dragstart || []).forEach((f) => f(suKien('dragstart', { dataTransfer: { setData() {} } })));
  (d.nghe.dragend || []).forEach((f) => f(suKien('dragend', { dataTransfer: { dropEffect: hieu } })));
};

test('AC-187 kéo tab terminal thả ra ngoài (dropEffect none): báo app keo, app xét chỗ thả; tab chưa rời tới khi cầu ghi dấu', async () => {
  const s = chinh();
  await ngat(20);
  keo(s, 2, 'none');
  assert.deepStrictEqual(s.tach(), [{ lam: 'tach', host: 'a', tab: '@3', ten: 'logs', keo: true }]);
  assert.deepStrictEqual(s.ten(), ['Terminal 1', 'Terminal 2', 'logs'], 'app có thể bỏ qua (thả trong cửa sổ): không giấu trước');
});

test('AC-187 kéo trong cửa sổ như cũ: thả lên hàng Tab tệp hay vùng thả (dropEffect move) không báo app', async () => {
  const s = chinh();
  await ngat(20);
  keo(s, 0, 'move');
  assert.deepStrictEqual(s.tach(), []);
  const t = chinh({ pty: false });
  await ngat(20);
  keo(t, 0, 'none');
  assert.deepStrictEqual(t.tach(), [], 'cờ ttyd: thả ra ngoài không làm gì');
});

// Trang phụ: man/ssh/trang/tach/THU_TU (pty.js, phien.js, tach.js) sau ui/chung.js, như cầu ghép.
const TACH = path.join(__dirname, '..', 'man', 'ssh', 'trang', 'tach');
function phu({ q = '?host=a&tab=@2', pty = true, app = true, anh = TT({ a: P(BA()) }), dap = {} } = {}) {
  const goi = [];
  const tin = [],
    hen = [],
    nhip = [];
  let doc = null;
  const xt = giaTerm(() => doc);
  const tt = { v: anh };
  const fetch = async (u, o = {}) => {
    const b = o.body ? JSON.parse(o.body) : undefined;
    if (b) goi.push([u, b]);
    const r = u.startsWith('/ssh/trang-thai') ? tt.v : typeof dap[u] === 'function' ? dap[u](b) : (dap[u] ?? {});
    return { ok: true, json: async () => JSON.parse(JSON.stringify(r)) };
  };
  const s = napSsh(['phien'], {
    fetch,
    setTimeout: (f, ms) => {
      hen.push([ms, f]);
      return hen.length;
    },
    clearTimeout() {},
    setInterval: (f, ms) => {
      nhip.push([ms, f]);
      return nhip.length;
    },
    location: { origin: 'http://127.0.0.1:8301', host: '127.0.0.1:8301', href: 'http://127.0.0.1:8301/ssh/tach' + q, search: q, hash: '', ancestorOrigins: [] },
    ...(pty ? xt.gia : {}),
    ...(app ? { webkit: { messageHandlers: { jigCuaSo: { postMessage: (m) => tin.push(JSON.parse(JSON.stringify(m))) } } } } : {}),
    close() {
      s.daDong = true;
    },
  });
  doc = s.doc;
  doc.body.innerHTML = fs.readFileSync(path.join(TACH, 'tach.html'), 'utf8').split('<body>')[1].split('__SSH_TERM__')[0];
  s.x(fs.readFileSync(path.join(__dirname, '..', 'ui', 'chung.js'), 'utf8'));
  s.x(fs.readFileSync(path.join(TACH, 'tach.js'), 'utf8'));
  Object.assign(s, { tin, hen, nhip, tt, T: xt.T, W: xt.W, goi });
  s.$ = (q2) => doc.querySelector(q2);
  return s;
}

test('AC-186 trang phụ: một Terminal nối /ssh/pty đúng Host, đúng tab, tach=1; tiêu đề là <Host> · <tên tab>', async () => {
  const s = phu();
  await ngat(20);
  assert.deepStrictEqual(fs.readFileSync(path.join(TACH, 'THU_TU'), 'utf8').split('\n').filter(Boolean), ['js/pty.js', 'js/phien.js', 'tach/tach.js']);
  assert.equal(s.T.length, 1);
  assert.equal(s.W.length, 1);
  const u = new URL(s.W[0].url);
  assert.deepStrictEqual([u.pathname, u.searchParams.get('host'), u.searchParams.get('tab'), u.searchParams.get('tach')], ['/ssh/pty', 'a', '@2', '1']);
  assert.equal(s.doc.title, 'a · Terminal 2');
  assert.equal(s.$('#ten').textContent, 'a · Terminal 2');
  const t = phu({ q: '?host=a&tab=@3' });
  await ngat(20);
  assert.equal(t.doc.title, 'a · logs');
});

test('AC-186 trang phụ: trạng thái từ cửa sổ chính (jigTrangThai) — đứt thì chấm đỏ và Disconnected, sắp hết giờ thì hiện giờ còn lại; ảnh cũ hơn bị bỏ', async () => {
  const s = phu();
  await ngat(20);
  assert.equal(s.$('#dau').dataset.kieu, 'ok');
  assert.equal(s.$('#gio').hidden, true);
  const dut = BA();
  dut[1].dut = true;
  s.x('jigTrangThai')({ ...TT({ a: P(dut, { dut: true, ket_noi: 'dut' }) }), phien_ban: 5 });
  assert.equal(s.$('#dau').dataset.kieu, 'nang');
  assert.equal(s.$('#tt').textContent, 'Disconnected');
  s.x('jigTrangThai')({ ...TT({ a: P(BA(), { con_phut: 12 }) }), phien_ban: 6 });
  assert.equal(s.$('#dau').dataset.kieu, 'ok');
  assert.equal(s.$('#gio').hidden, false);
  assert.equal(s.$('#gio').textContent, '12 m left');
  s.x('jigTrangThai')({ ...TT({ a: P(dut, { ket_noi: 'dut' }) }), phien_ban: 4 });
  assert.equal(s.$('#dau').dataset.kieu, 'ok', 'ảnh cũ tới muộn không vẽ đè');
});

test('AC-186 trang phụ: không nhận ảnh nào quá 8 s thì tự hỏi /ssh/trang-thai', async () => {
  const s = phu();
  await ngat(20);
  const [ms, f] = s.nhip[0];
  assert.equal(ms, 4000);
  s.tt.v = { ...TT({ a: P(BA(), { con_phut: 3 }) }), phien_ban: 9 };
  s.x('lucAnh = Date.now() - 9000');
  f();
  await ngat();
  assert.equal(s.$('#gio').textContent, '3 m left');
});

test('AC-186 trang phụ: tab đã thoát hay Phiên đã Disconnect/End on Host thì thôi nối và báo app đóng cửa sổ; cầu khởi động lại (giu) thì chờ', async () => {
  const s = phu();
  await ngat(20);
  s.x('jigTrangThai')({ ...TT({ a: P([BA()[0]]) }), phien_ban: 3 });
  assert.deepStrictEqual(s.tin.pop(), { lam: 'dong', host: 'a', tab: '@2', ly: 'This terminal has closed.' });
  assert.ok(s.T[0].boDi && s.W[0].dong);
  const t = phu();
  await ngat(20);
  t.x('jigTrangThai')({ ...TT({}, ['a']), phien_ban: 3 });
  assert.deepStrictEqual(t.tin.filter((m) => m.lam === 'dong'), [], 'phiên tmux còn (cầu vừa khởi động lại): chưa đóng');
  t.x('jigTrangThai')({ ...TT({}), phien_ban: 4 });
  assert.deepStrictEqual(t.tin.pop(), { lam: 'dong', host: 'a', tab: '@2', ly: 'The Session on a ended.' });
});

test('AC-186 trang phụ: Move to Main Window xin app đóng và trả tab về; app gọi jigVe thì gửi {"t":"ve"} để tab về cửa sổ chính ngay', async () => {
  const s = phu();
  await ngat(20);
  s.W[0].mo();
  s.$('#ve').click();
  assert.deepStrictEqual(s.tin.pop(), { lam: 've', host: 'a', tab: '@2' });
  s.x('jigVe()');
  assert.deepStrictEqual(s.W[0].gui.pop(), { t: 've' });
});

test('AC-186 trang phụ: phím của app khác ⌘W (⌘O, ⌘⇧P…) chuyển về cửa sổ chính; tin không phải của chính trang thì bỏ', async () => {
  const s = phu();
  await ngat(20);
  const ban = (d, source = s.x('window')) => (s.ctx.nghe.message || []).forEach((f) => f({ source, data: d }));
  ban({ jig: 'phim', k: 'cmd+shift+p' });
  assert.deepStrictEqual(s.tin.pop(), { lam: 'phim', k: 'cmd+shift+p' });
  const n = s.tin.length;
  ban({ jig: 'phim', k: 'cmd+o' }, {});
  ban({ jig: 'phim', k: 'cmd+shift+n' });
  assert.equal(s.tin.length, n);
});

test('AC-186 trang phụ ở cờ ttyd hay thiếu tab trong địa chỉ: không dựng terminal, báo lý do', async () => {
  const s = phu({ pty: false });
  await ngat(20);
  assert.equal(s.W.length, 0);
  assert.match(s.$('#bao').textContent, /CAU_TERM=ttyd/);
  const t = phu({ q: '?host=a&tab=;x' });
  await ngat(20);
  assert.equal(t.W.length, 0);
  assert.match(t.$('#bao').textContent, /no terminal/);
});

test('AC-186 mọi terminal đã tách: giữa vùng terminal có khối nói rõ, mỗi cửa sổ phụ một nút Bring back (đường của ⌘W), và New Terminal', async () => {
  const s = chinh();
  await ngat(20);
  await s.anh(TT({ a: P(BA(), { tach: ['@1', '@2', '@3'] }) }));
  const d = s.doc.querySelector('#pn-than .tach-rong');
  assert.ok(d, 'khối nằm trong vùng terminal');
  assert.match(d.textContent, /All terminals are in separate windows\./);
  const nut = d.querySelectorAll('button').map((b) => b.textContent);
  assert.deepStrictEqual(nut, ['Bring back Terminal 1', 'Bring back Terminal 2', 'Bring back logs', 'New Terminal']);
  d.querySelectorAll('button')[2].click();
  assert.deepStrictEqual(s.tin.pop(), { lam: 've', host: 'a', tab: '@3' });
  d.querySelectorAll('button')[3].click();
  await ngat();
  assert.ok(s.goi.some(([u, b]) => u === '/ssh/tab' && b.lam === 'moi'), 'New Terminal mở tab mới');
  await s.anh(TT({ a: P(BA(), { tach: ['@1', '@2'] }) }));
  assert.equal(s.doc.querySelector('.tach-rong'), null, 'có tab về thì khối đi');
});

test('AC-186 khối khi mọi terminal đã tách: chỉ dùng token (sáng, tối như trang); một terminal thì câu số ít', async () => {
  const s = chinh({ phien: { a: P([{ id: '@1', dang: true, ten: '' }]) } });
  await ngat(20);
  await s.anh(TT({ a: P([{ id: '@1', dang: true, ten: '' }], { tach: ['@1'] }) }));
  assert.match(s.doc.querySelector('.tach-rong').textContent, /This terminal is in a separate window\./);
  const css = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.css'), 'utf8').split('\n').filter((l) => /\.tach-(rong|hop|cau|nut)/.test(l)).join('\n');
  assert.ok(css && !/#[0-9a-f]{3,8}\b|rgb\(|\d+px/i.test(css), 'không màu rời, không px rời: ' + css);
});

test('AC-186 trang phụ có lề quanh terminal: 12 px trên dưới, 16 px trái phải, bằng token --k-5, --k-6', () => {
  const css = fs.readFileSync(path.join(TACH, 'tach.css'), 'utf8'),
    tok = fs.readFileSync(path.join(__dirname, '..', 'ui', 'token.css'), 'utf8');
  const m = /#khung>\.xt\{[^}]*padding:([^;}]+)/.exec(css);
  assert.ok(m, 'khung xterm của trang phụ có lề trong');
  assert.equal(m[1].trim(), 'var(--k-5) var(--k-6)');
  assert.match(tok, /--k-5:12px/);
  assert.match(tok, /--k-6:16px/);
});

// AC-189 (FR-90 sửa, Phương 18/11): ⌘W và nút đỏ ở cửa sổ phụ đóng tab terminal, hỏi nếu đang chạy lệnh; không trả tab về.
const CHAY = (k) => ({ '/ssh/tab': (b) => (b.lam === 'chay' ? { ok: true, cuoi: false, ranh: null, lenh: '', ...k } : { ok: true }), '/ssh/tat': { ok: true } });
const cmdW = (s) => (s.ctx.nghe.message || []).forEach((f) => f({ source: s.x('window'), data: { jig: 'phim', k: 'cmd+w' } }));
const tabGoi = (s) => s.goi.filter(([u]) => u === '/ssh/tab').map(([, b]) => b.lam);

test('AC-189 ⌘W khi shell rảnh: hỏi Host rồi đóng tab luôn (đúng tab), không hộp thoại, không trả tab về; app đóng cửa sổ', async () => {
  const s = phu({ dap: CHAY({ ranh: true, lenh: 'zsh' }) });
  await ngat(20);
  s.W[0].mo();
  cmdW(s);
  await ngat(10);
  assert.deepStrictEqual(s.goi.filter(([u]) => u === '/ssh/tab').map(([, b]) => b), [{ host: 'a', lam: 'chay', id: '@2' }, { host: 'a', lam: 'dong', id: '@2' }]);
  assert.equal(s.$('#hop').hidden, true);
  assert.deepStrictEqual(s.tin.pop(), { lam: 'dong', host: 'a', tab: '@2', ly: 'closed' });
  assert.ok(!s.tin.some((m) => m.lam === 've') && !s.W[0].gui.some((x) => x.t === 've'), 'không trả tab về');
  assert.ok(s.W[0].dong, 'thôi nối terminal');
});

test('AC-189 nút đỏ (app gọi jigDong) đi cùng đường với ⌘W; jigDong trả true để app chờ trang', async () => {
  const s = phu({ dap: CHAY({ ranh: true, lenh: 'bash' }) });
  await ngat(20);
  assert.equal(s.x('jigDong()'), true);
  await ngat(10);
  assert.deepStrictEqual(tabGoi(s), ['chay', 'dong']);
});

test('AC-189 đang chạy lệnh: hộp thoại nêu tên lệnh, Cancel giữ nguyên; Close Terminal mới tắt', async () => {
  const s = phu({ dap: CHAY({ ranh: false, lenh: 'sleep' }) });
  await ngat(20);
  cmdW(s);
  await ngat(10);
  assert.equal(s.$('#hop').hidden, false);
  assert.match(s.$('#hop-tua').textContent, /^Close Terminal 2\?$/);
  assert.match(s.$('#hop-noi').textContent, /“sleep” is still running in Terminal 2/);
  const nut = () => s.$('#hop-nut').querySelectorAll('button');
  assert.deepStrictEqual(nut().map((b) => b.textContent), ['Cancel', 'Close Terminal']);
  assert.equal(s.doc.activeElement, nut()[0], 'Cancel được chọn sẵn, Enter không tắt');
  nut()[0].click();
  await ngat();
  assert.equal(s.$('#hop').hidden, true);
  assert.deepStrictEqual(tabGoi(s), ['chay']);
  assert.ok(!s.tin.some((m) => m.lam === 'dong'));
  cmdW(s);
  await ngat(10);
  nut()[1].click();
  await ngat(10);
  assert.deepStrictEqual(tabGoi(s), ['chay', 'chay', 'dong']);
  assert.equal(s.tin.pop().lam, 'dong');
});

test('AC-189 không biết có lệnh chạy không (lỗi, quá hạn, Host không có tmux): vẫn hỏi, không đóng mù; Esc là Cancel', async () => {
  const s = phu({ dap: CHAY({ ranh: null }) });
  await ngat(20);
  cmdW(s);
  await ngat(10);
  assert.match(s.$('#hop-noi').textContent, /^Jig could not tell if a command is running\./);
  (s.$('#hop').nghe.keydown || []).forEach((f) => f(suKien('keydown', { key: 'Escape' })));
  assert.equal(s.$('#hop').hidden, true);
  assert.deepStrictEqual(tabGoi(s), ['chay']);
});

test('AC-189 tab cuối của Phiên: hỏi Disconnect (đúng đường của cửa sổ chính); Disconnect thì cửa sổ phụ đóng', async () => {
  const s = phu({ dap: CHAY({ cuoi: true, ranh: true }) });
  await ngat(20);
  cmdW(s);
  await ngat(10);
  assert.equal(s.$('#hop-tua').textContent, 'This is the last terminal of a');
  const nut = s.$('#hop-nut').querySelectorAll('button');
  assert.deepStrictEqual(nut.map((b) => b.textContent), ['Cancel', 'Disconnect']);
  assert.deepStrictEqual(tabGoi(s), ['chay'], 'không tự đóng tab cuối dù shell rảnh');
  nut[1].click();
  await ngat(10);
  assert.deepStrictEqual(s.goi.filter(([u]) => u === '/ssh/tat').map(([, b]) => b), [{ host: 'a' }]);
  assert.equal(s.tin.pop().lam, 'dong');
});

test('AC-189 cầu không đóng được tab: báo lỗi, cửa sổ phụ giữ nguyên', async () => {
  const s = phu({ dap: { '/ssh/tab': (b) => (b.lam === 'chay' ? { ok: true, cuoi: false, ranh: true, lenh: 'sh' } : { loi: 'tmux could not do this.' }) } });
  await ngat(20);
  cmdW(s);
  await ngat(10);
  assert.match(s.$('#bao').textContent, /tmux could not do this/);
  assert.ok(!s.tin.some((m) => m.lam === 'dong'));
});

// AC-764, AC-765 (FR-324) ở cửa sổ tách: Extend khi sắp hết hạn; hết hạn thì cửa sổ ở lại với lý do.
const dongTach = (s) => s.tin.filter((m) => m.lam === 'dong');
test('AC-764 trang phụ: còn 14 phút có nút Extend, 16 phút thì không; bấm gửi /ssh/gia-han không kèm số giờ (hạn của Phiên), gia hạn xong nút mất', async () => {
  let s = phu({ anh: TT({ a: P(BA(), { con_phut: 16 }) }) });
  await ngat(20);
  assert.equal(s.$('#them').hidden, true);
  s = phu({ anh: TT({ a: P(BA(), { con_phut: 14 }) }), dap: { '/ssh/gia-han': () => { s.tt.v = TT({ a: P(BA(), { con_phut: 240 }) }); return { ok: true }; } } });
  await ngat(20);
  assert.equal(s.$('#them').hidden, false);
  s.$('#them').click();
  await ngat(20);
  assert.deepStrictEqual(s.goi.filter(([u]) => u === '/ssh/gia-han').map(([, b]) => b), [{ host: 'a' }]);
  assert.equal(s.$('#them').hidden, true);
  assert.equal(s.$('#gio').hidden, true);
});

test('AC-764 trang phụ: gia hạn hỏng thì báo lỗi, nút còn và bấm lại được', async () => {
  const s = phu({ anh: TT({ a: P(BA(), { con_phut: 14 }) }), dap: { '/ssh/gia-han': { loi: 'The terminal is still opening. Try again.' } } });
  await ngat(20);
  s.$('#them').click();
  await ngat(20);
  assert.match(s.$('#bao').textContent, /still opening/);
  assert.ok(!s.$('#them').hidden && !s.$('#them').disabled);
});

test('AC-765 trang phụ: hết hạn thì cửa sổ ở lại, nói time limit, bỏ Extend; Close Window, ⌘W, nút đỏ mới xin app đóng', async () => {
  for (const dongBang of [(s) => s.$('#ve').click(), cmdW, (s) => s.x('jigDong()')]) {
    const s = phu();
    await ngat(20);
    s.x('jigTrangThai')({ ...TT({}), phien_ban: 3, dong_vi: [{ host: 'a', ly: 'het_han', luc: 1, giu: true }] });
    assert.match(s.$('#bao').textContent, /Session on a reached its time limit\..*keep running in tmux/);
    assert.equal(s.$('#them').hidden, true);
    assert.deepStrictEqual(dongTach(s), [], 'không tự đóng');
    dongBang(s);
    await ngat(10);
    assert.equal(dongTach(s).length, 1);
    assert.deepStrictEqual(tabGoi(s), [], 'không hỏi cầu về tab đã mất');
  }
});

test('AC-765 trang phụ: thoát shell, tự ngắt, cầu cũ không có dong_vi, hay Host khác hết hạn: tự đóng như trước', async () => {
  for (const dong_vi of [[{ host: 'a', ly: 'thoat', luc: 1, giu: true }], [], undefined, [{ host: 'b', ly: 'het_han', luc: 1, giu: true }]]) {
    const s = phu();
    await ngat(20);
    s.x('jigTrangThai')({ ...TT({}), phien_ban: 3, ...(dong_vi ? { dong_vi } : {}) });
    assert.equal(dongTach(s).length, 1, JSON.stringify(dong_vi));
    assert.doesNotMatch(s.$('#bao').textContent, /time limit/);
  }
});

// AC-768 (FR-324): cầu chưa đọc được mốc thì ảnh không có con_phut (het null). /ssh/cu và cửa sổ tách cùng đọc js/phien.js.
const chuaBiet = (tabs, them = {}) => { const p = P(tabs, { het: null, ...them }); delete p.con_phut; return p; };
const LA = /NaN|undefined|null|Invalid/;
// Mọi chữ về hạn mà người dùng đọc được từ một Phiên: thanh, nút Extend, menu Session, hộp Extend.
const chuHan = (s, k) => {
  s.ctx.kThu = k;
  return JSON.parse(JSON.stringify(s.x(`(() => { veThanh(kThu); const h = noiHop('them', 'a', kThu); return {
    gio: ttPhien(kThu).gio, du: chuPhien(ttPhien(kThu)), nut: $('#t-them').title, anNut: $('#t-them').hidden, anGio: $('#t-han').hidden,
    menu: mucPhien(kThu).find((m) => m.id === 'them').ta, hop: h.cau[0], hopNut: h.nut[1].chu }; })()`)));
};

test('AC-768 trang phụ: chưa biết mốc thì tooltip nói chưa biết, không NaN, không số phút; giờ và Extend ẩn; mốc về dưới 15 phút thì hiện', async () => {
  const s = phu({ anh: TT({ a: chuaBiet(BA()) }) });
  await ngat(20);
  assert.match(s.$('#dau').title, /End time unknown/);
  assert.doesNotMatch(s.$('#dau').title + s.$('#gio').textContent, LA);
  assert.doesNotMatch(s.$('#dau').title, /\d+ m\b|left/);
  assert.equal(s.$('#gio').hidden, true);
  assert.equal(s.$('#them').hidden, true);
  s.x('jigTrangThai')({ ...TT({ a: P(BA(), { con_phut: 9 }) }), phien_ban: 5 });
  assert.equal(s.$('#gio').textContent, '9 m left');
  assert.equal(s.$('#them').hidden, false);
});

test('AC-768 /ssh/cu: chưa biết mốc: thanh, nút Extend, menu và hộp hỏi không NaN, không bịa số phút; Extend vẫn nói số giờ sẽ có', async () => {
  const s = chinh({ phien: { a: chuaBiet(BA()) } });
  await ngat(20);
  const c = chuHan(s, chuaBiet(BA()));
  assert.doesNotMatch(JSON.stringify(c), LA);
  for (const t of [c.gio, c.nut, c.menu, c.hop]) assert.match(t, /end time (is )?unknown/i);
  assert.doesNotMatch(c.gio + c.menu + c.du, /\d+ m\b|left/);
  assert.ok(c.anNut && c.anGio);
  assert.match(c.nut, /Add 4 hours|Add 4 h/); assert.match(c.hopNut, /^Extend to 4 h/);
  assert.doesNotMatch(s.doc.body.textContent, /NaN|undefined/);
});

test('AC-768 /ssh/cu: biết mốc thì chữ như cũ, kể cả 0 phút', async () => {
  const s = chinh();
  await ngat(20);
  for (const [phut, chu] of [[0, '0 m'], [14, '14 m'], [239, '3 h 59 m']]) {
    const c = chuHan(s, P(BA(), { con_phut: phut }));
    assert.equal(c.gio, `${chu} left`);
    assert.ok(c.du.endsWith(` · ${chu} left`), c.du);
    assert.ok(c.nut.startsWith(`Session ends in ${chu}. Add `), c.nut);
    assert.equal(c.menu, `Session ends in ${chu}. Add time.`);
    assert.match(c.hop, new RegExp(`^It ends in ${chu}\\. Extend makes it end 4 h\\S* from now\\.$`));
    assert.equal(c.anNut, phut >= 15);
  }
});

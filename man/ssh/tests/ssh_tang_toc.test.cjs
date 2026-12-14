// AC-458: hiệu năng màn SSH Midnight (man/ssh/trang/sh.js, sh-term.js, sh-lib.js) trong DOM giả (sh_nap.cjs).
// P1 luồng SSE /ssh/su-kien tự nối lại có backoff (cầu đóng mỗi luồng sau 600 s); khung SSH ẩn thì không hỏi /ssh/trang-thai mỗi 3 s.
// P2 kéo thanh chia Explorer không bão {t:'r'}: lúc kéo không refit, thả ra refit một lần; ResizeObserver gộp theo khung hình.
// P3 cây: Intl.Collator dựng sẵn (rows() 2000 mục ≤ 5 ms, thứ tự như localeCompare cũ); lượt 10 s dữ liệu y hệt thì không vẽ lại cây.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { napSsh, suKien } = require('./sh_nap.cjs');

const H = '/home/u';
const st = { may: [{ ten: 'h1', dia_chi: '' }], phien: { h1: { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', tach: [] } }, giu: [] };
const fsGia = () => ({
  [H]: [{ ten: 'app', thu_muc: true, co: 4096, luc: 100 }, { ten: 'notes.md', thu_muc: false, co: 30, luc: 100 }],
  [H + '/app']: [{ ten: 'a.log', thu_muc: false, co: 10, luc: 100 }],
});
const hostOf = (fs) => new Proxy({}, { get: (_, k) => (fs[k] ? () => fs[k].map((x) => ({ ...x })) : undefined) });

// Đồng hồ giả cho setTimeout/clearTimeout của sh.js (chỉ trong khối chạy); setImmediate của S.ngat vẫn thật.
function dongHo() {
  const real = { st: globalThis.setTimeout, ct: globalThis.clearTimeout };
  let t = 0, id = 0; const q = new Map();
  globalThis.setTimeout = (f, ms = 0) => { q.set(++id, { f, at: t + ms }); return id; };
  globalThis.clearTimeout = (i) => { q.delete(i); };
  return {
    async chay(ms, ngat) {
      const end = t + ms;
      for (;;) {
        const due = [...q.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        q.delete(due[0]); t = due[1].at; due[1].f(); await ngat();
      }
      t = end;
    },
    tra() { globalThis.setTimeout = real.st; globalThis.clearTimeout = real.ct; },
  };
}
const hoiTT = (S) => S.goi.filter(([u]) => u === '/ssh/trang-thai').length;

test('AC-458 P1: cầu đóng luồng SSE (onerror) → trang mở EventSource mới trong ≤ 2 s; luồng mới có sự kiện thì thôi hỏi 3 s', async () => {
  const S = await napSsh({ status: st, host: hostOf(fsGia()) });
  const C = dongHo();
  try {
    assert.equal(S.es.length, 1);
    S.es[0].onerror(); // cầu đóng luồng sau STATUS_STREAM_LIFE
    await C.chay(2000, () => S.ngat());
    assert.equal(S.es.length, 2, 'nối lại trong ≤ 2 s (giờ giả)');
    assert.equal(S.es[1].u, '/ssh/su-kien');
    await S.trangThai(st); // luồng mới phát ảnh
    const n0 = hoiTT(S);
    await C.chay(30000, () => S.ngat());
    assert.equal(hoiTT(S) - n0, 0, 'SSE sống thì không hỏi /ssh/trang-thai định kỳ');
    // lỗi liền: chờ tăng dần (1 s, 2 s, 4 s…), không bão kết nối
    S.es[1].onerror();
    await C.chay(1000, () => S.ngat()); assert.equal(S.es.length, 3);
    S.es[2].onerror();
    await C.chay(1500, () => S.ngat()); assert.equal(S.es.length, 3, 'lần lỗi thứ hai chờ 2 s');
    await C.chay(500, () => S.ngat()); assert.equal(S.es.length, 4);
    await C.chay(3000, () => S.ngat());
    assert.ok(hoiTT(S) - n0 >= 1, 'chừng nào luồng chưa có sự kiện thì vẫn hỏi định kỳ');
  } finally { C.tra(); }
});

test('AC-458 P1: khung SSH ẩn 30 s (màn khác đang mở) thì không có lần hỏi /ssh/trang-thai 3 s nào; hiện lại thì hỏi tiếp', async () => {
  const S = await napSsh({ status: st, host: hostOf(fsGia()) });
  const C = dongHo();
  try {
    S.es[0].onerror();
    S.W.frameElement = { getClientRects: () => [] };
    const n0 = hoiTT(S);
    await C.chay(30000, () => S.ngat());
    assert.equal(hoiTT(S) - n0, 0, 'khung ẩn: không hỏi');
    S.W.frameElement = { getClientRects: () => [1] };
    S.es.slice(1).forEach((e) => e.onerror()); // các luồng nối lại cũng chưa sống
    await C.chay(3500, () => S.ngat());
    assert.ok(hoiTT(S) - n0 >= 1, 'khung hiện lại: hỏi tiếp');
  } finally { C.tra(); delete S.W.frameElement; }
});

// Terminal giả như napTerm() của ssh_midnight.test.cjs: FitAddon.fit() đổi cỡ theo co, mỗi lần đổi là một {t:'r'}.
function termGia(W) {
  const co = { c: 132, r: 40 }, ws = [], ro = [], raf = [];
  class Term {
    constructor() { this.cols = 80; this.rows = 24; this.l = []; this.options = {}; this.textarea = null; }
    loadAddon(a) { if (a.activate) a.activate(this); }
    attachCustomKeyEventHandler() {} open() {} onData() {} onBinary() {} focus() {} reset() {} write() {} dispose() {}
    onResize(f) { this.l.push(f); }
    resize(c, r) { if (c === this.cols && r === this.rows) return; this.cols = c; this.rows = r; this.l.forEach((f) => f({ cols: c, rows: r })); }
  }
  const keys = ['Terminal', 'FitAddon', 'WebSocket', 'ResizeObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'JIG_TERM'];
  const cu = Object.fromEntries(keys.map((k) => [k, W[k]]));
  Object.assign(W, {
    JIG_TERM: 'pty', Terminal: Term, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    FitAddon: { FitAddon: class { activate(t) { this.t = t; } fit() { this.t.resize(co.c, co.r); } } },
    WebSocket: class { constructor(u) { this.url = u; this.readyState = 0; this.sent = []; ws.push(this); } send(d) { this.sent.push(d); } close() { this.readyState = 3; } mo() { this.readyState = 1; this.onopen(); } },
    ResizeObserver: class { constructor(f) { this.f = f; ro.push(this); } observe() {} disconnect() {} },
  });
  return {
    co, ws, ro, raf,
    coRaf() { W.requestAnimationFrame = (f) => { raf.push(f); return raf.length; }; W.cancelAnimationFrame = () => {}; },
    r: (w) => w.sent.filter((d) => typeof d === 'string').map((d) => JSON.parse(d)).filter((k) => k.t === 'r'),
    tra: () => { for (const k of keys) { if (cu[k] === undefined) delete W[k]; else W[k] = cu[k]; } },
  };
}

async function moTerm() {
  const S = await napSsh({ status: st, host: hostOf(fsGia()) });
  S.W.JIG_TERM = 'pty'; // sh_nap đặt '' khi nạp
  await S.bam('[data-hp]'); await S.bam('[data-h="h1"]'); await S.trangThai(st); await S.ngat(10);
  return S;
}

test('AC-458 P2: kéo thanh chia Explorer 300 px (40 lần đổi cỡ) → ≤ 2 lệnh {t:\'r\'}, gửi sau khi thả với cỡ cuối', async () => {
  const W = globalThis.window;
  const T = termGia(W);
  try {
    const S = await moTerm();
    assert.equal(T.ws.length, 1, 'terminal h1 đã nối');
    T.ws[0].mo();
    const r0 = T.r(T.ws[0]).length;
    const drag = S.$('[data-drag]');
    drag.onpointerdown(suKien('pointerdown', { clientX: 300, pointerId: 1 }));
    assert.ok(S.$('.sh-grid').classList.contains('resizing'));
    for (let i = 1; i <= 40; i++) { // mỗi 7,5 px: cột terminal đổi một ký tự, ResizeObserver báo
      drag.onpointermove({ clientX: 300 + i * 7.5 });
      T.co.c = 132 - i; T.ro.forEach((o) => o.f());
    }
    assert.equal(T.r(T.ws[0]).length - r0, 0, 'đang kéo: không gửi đổi cỡ');
    drag.onpointerup({});
    const sent = T.r(T.ws[0]).slice(r0);
    assert.ok(sent.length >= 1 && sent.length <= 2, `≤ 2 lệnh {t:'r'} (gửi ${sent.length})`);
    assert.deepEqual(sent.pop(), { t: 'r', c: 92, r: 40 }, 'cỡ cuối');
    assert.equal(drag.onpointermove, null);
  } finally { T.tra(); }
});

test('AC-458 P2: ngoài lúc kéo, nhiều lần ResizeObserver trong một khung hình gộp thành một lần fit', async () => {
  const W = globalThis.window;
  const T = termGia(W);
  T.coRaf();
  try {
    const S = await moTerm();
    T.ws[0].mo();
    const r0 = T.r(T.ws[0]).length;
    for (let i = 1; i <= 10; i++) { T.co.c = 132 - i; T.ro.forEach((o) => o.f()); }
    assert.equal(T.r(T.ws[0]).length - r0, 0, 'chưa tới khung hình');
    assert.equal(T.raf.length, 1, 'một rAF cho cả loạt');
    T.raf.shift()();
    assert.deepEqual(T.r(T.ws[0]).slice(r0), [{ t: 'r', c: 122, r: 40 }]);
    T.co.c = 100; T.ro.forEach((o) => o.f()); assert.equal(T.raf.length, 1, 'khung sau xin rAF mới');
    S.$('[data-drag]'); // giữ S sống tới đây
  } finally { T.tra(); }
});

const LIB = pathToFileURL(path.join(__dirname, '..', 'trang', 'sh-lib.js')).href;
const mk = (n) => Array.from({ length: n }, (_, i) => ({ ten: (i % 7 ? 'file-' : 'dir-') + i + (i % 3 ? '.log' : ''), thu_muc: !(i % 7) }));

test('AC-458 P3: thứ tự cây như localeCompare(\'en\', {numeric:true}) cũ: thư mục trước, số tự nhiên, hoa thường, dấu chấm', async () => {
  const L = await import(LIB);
  const cu = (a, b) => (!!b.thu_muc - !!a.thu_muc) || String(a.ten).localeCompare(String(b.ten), 'en', { numeric: true });
  const ten = ['file10', 'file2', 'File1', 'file1', '.env', '.bashrc', '_x', 'a.b.c', 'a.b', 'a-b', 'a_b', 'Z', 'z', 'Ä', 'é', 'e', '10', '9', '0x1', 'log.1', 'log.10', 'log.2', 'v1.10.0', 'v1.9.0', '日本', 'ñ', ''];
  const ds = [...ten.map((t) => ({ ten: t })), ...ten.slice(0, 10).map((t) => ({ ten: t + '-d', thu_muc: true })), ...mk(500)];
  assert.deepEqual(ds.slice().sort(L.natural).map((k) => k.ten + (k.thu_muc ? '/' : '')), ds.slice().sort(cu).map((k) => k.ten + (k.thu_muc ? '/' : '')));
});

test('AC-458 P3: rows() 2000 mục ≤ 5 ms (trước: ~27 ms)', async () => {
  const L = await import(LIB);
  const x = { root: '/r', open: new Set(['/r']), dirs: new Map([['/r', { ds: mk(2000) }]]), hidden: true, edit: null };
  for (let k = 0; k < 3; k++) L.rows(x);
  const t = [];
  for (let k = 0; k < 15; k++) { const a = performance.now(); L.rows(x); t.push(performance.now() - a); }
  t.sort((a, b) => a - b);
  assert.ok(t[7] <= 5, `trung vị ${t[7].toFixed(2)} ms`);
});

test('AC-458 P3: lượt đọc lại 10 s với dữ liệu y hệt không vẽ lại cây; dữ liệu đổi thì vẽ', async () => {
  const fs = fsGia();
  const S = await napSsh({ status: st, host: hostOf(fs) });
  await S.ngat(10);
  await S.bam('.sh-row[data-p="/home/u/app"]'); await S.ngat(6);
  const tree = S.$('[data-tree]');
  const P = Object.getPrototypeOf(tree), d = Object.getOwnPropertyDescriptor(P, 'innerHTML') || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(P), 'innerHTML');
  let ve = 0;
  Object.defineProperty(tree, 'innerHTML', { configurable: true, get() { return d.get.call(this); }, set(v) { ve++; d.set.call(this, v); } });
  const doc0 = S.post('/ssh/thu-muc-nhieu').length;
  await S.tick(10); await S.ngat(10);
  assert.equal(S.post('/ssh/thu-muc-nhieu').length - doc0, 1, 'có đọc lại');
  assert.equal(ve, 0, 'dữ liệu y hệt: không gán innerHTML của [data-tree]');
  fs[H + '/app'] = [{ ten: 'a.log', thu_muc: false, co: 10, luc: 100 }, { ten: 'b.log', thu_muc: false, co: 1, luc: 120 }];
  await S.tick(10); await S.ngat(10);
  assert.equal(ve, 1, 'dữ liệu đổi: vẽ lại một lần');
  assert.equal(S.chu('.sh-row[data-p="/home/u/app/b.log"] .sh-newb'), 'new');
});

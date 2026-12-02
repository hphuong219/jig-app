// Nạp module thật của màn SSH (man/ssh/trang/js/*.js) vào một vm context với DOM giả (ADR-5): test gọi hàm thật, không dò chuỗi mã.
// Các module là script cổ điển nối liền nhau, nên khai báo cấp đầu (const, let) của mọi tệp nằm chung một tầm; trong vm
// cũng vậy: nạp từng tệp bằng runInContext, rồi x('tên') đọc hay x('tên=…') đặt biến của trang.
// Hàm của module không nạp mà mã có gọi thì đưa vào gia (đồ giả), vd napSsh(['xem'], { veTrang() {} }).
// '__CHUNG__' ở đầu nen.js thay bằng ui/chung.js như cầu làm (server.py).
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, suKien } = require('./dom_gia.cjs');

const D = path.join(__dirname, '..', 'man', 'ssh', 'trang', 'js');
const CHUNG = path.join(__dirname, '..', 'ui', 'chung.js');

function khoGia() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, clear: () => m.clear(), get length() { return m.size; } };
}

function napSsh(teps, gia = {}) {
  const document = gia.document || taoDom();
  const ctx = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, Promise, JSON, Math, Date, URL, URLSearchParams,
    document, localStorage: khoGia(), sessionStorage: khoGia(),
    location: { origin: 'http://127.0.0.1:8301', href: 'http://127.0.0.1:8301/ssh', hash: '', ancestorOrigins: [] },
    getComputedStyle: () => ({ getPropertyValue: () => '' }), innerWidth: 1280, innerHeight: 800,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    ResizeObserver: class { constructor(f) { this.f = f; (ctx.dangTheo ||= []).push(this); } observe(n) { this.n = n; } disconnect() {} },
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    nghe: {},
    ...gia,
  };
  ctx.window = ctx;
  ctx.parent ??= ctx;
  ctx.top ??= ctx;
  ctx.addEventListener ??= (t, f) => { (ctx.nghe[t] ||= []).push(f); };
  ctx.removeEventListener ??= () => {};
  vm.createContext(ctx);
  // pty.js giữ trợ giúp chung cho khung terminal (iframe ttyd hay xterm.js của đường pty, ADR-1): module nào cũng có thể gọi, nên luôn nạp, ngay sau nen.js.
  if (!teps.includes('pty')) teps = teps.includes('nen') ? teps.flatMap((t) => (t === 'nen' ? ['nen', 'pty'] : [t])) : ['pty', ...teps];
  for (const t of teps) {
    let ma = fs.readFileSync(path.join(D, t + '.js'), 'utf8');
    if (t === 'nen') ma = ma.replace('__CHUNG__', () => fs.readFileSync(CHUNG, 'utf8'));
    vm.runInContext(ma, ctx, { filename: 'man/ssh/trang/js/' + t + '.js' });
  }
  const x = (bt) => vm.runInContext(bt, ctx);
  const ban = (t, them = {}) => { const e = suKien(t, them); (ctx.nghe[t] || []).forEach((f) => f(e)); return e; };  // bắn sự kiện ở window
  const h = new Proxy({}, { get: (_, k) => x(String(k)) });  // h.ten: khai báo cấp đầu của trang (const, let không nằm trên ctx)
  return { ctx, x, h, doc: document, ban };
}

// Cả trang SSH như cầu ghép (mọi module theo THU_TU, kể cả khoi.js chạy lúc mở trang) trong DOM giả.
// dap(url, body) trả JSON cho fetch (mặc định {}); s.goi ghi [url, body] mọi lần trang gọi cầu.
const THU_TU = () => fs.readFileSync(path.join(D, 'THU_TU'), 'utf8').split('\n').map((t) => t.trim()).filter(Boolean).map((t) => t.replace(/\.js$/, ''));
function napTrang({ dap = () => ({}), ...gia } = {}) {
  const goi = [];
  const fetch = async (u, o = {}) => { const body = o.body ? JSON.parse(o.body) : undefined; goi.push([u, body]); const r = await dap(u, body); return { ok: true, json: async () => JSON.parse(JSON.stringify(r ?? {})) }; };
  const s = napSsh(THU_TU(), { fetch, CM: { tao() { return {}; }, md: (t) => t }, ...gia });
  s.goi = goi;
  return s;
}

// Chờ các lời hứa đang treo chạy xong (vài vòng vi tác vụ và một vòng setImmediate).
const ngat = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
// Ra đối tượng thường của realm test, để assert.deepStrictEqual không vấp prototype của vm.
const thuong = (v) => JSON.parse(JSON.stringify(v));

module.exports = { napSsh, napTrang, ngat, thuong, THU_TU };

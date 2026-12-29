// man/ssh/tests/sh_nap.cjs — nạp màn SSH Midnight (man/ssh/trang/sh.js, ES module) trong DOM giả (tests/dom_gia.cjs) với cầu giả.
// Không trình duyệt, không cầu thật: fetch, EventSource, setInterval là đồ giả do test điều khiển. Mỗi lần nạp là một bản module mới (?n),
// cùng một ui/jig.js. Không phải test (không có đuôi .test.cjs); test của màn gọi napSsh().
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { taoDom, suKien, Phan } = require('../../../tests/dom_gia.cjs');

const G = path.join(__dirname, '..', '..', '..');
const TRANG = path.join(G, 'man', 'ssh', 'trang');

// Phần DOM mà dom_gia chưa có, màn SSH cần
Phan.prototype.insertAdjacentHTML = function (pos, html) { const t = new Phan('div', this.ownerDocument); t.innerHTML = html; [...t.children].forEach((c) => this.append(c)); };
Phan.prototype.setSelectionRange = function () {};
Phan.prototype.getClientRects = function () { return this.isConnected ? [1] : []; };
Phan.prototype.setPointerCapture = function () {};
// dataset của trình duyệt đọc từ thuộc tính data-*: dom_gia giữ dataset là đối tượng rời, nên chép khi gán thuộc tính
const setA = Phan.prototype.setAttribute;
Phan.prototype.setAttribute = function (k, v) { setA.call(this, k, v); if (/^data-/.test(k)) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v); };

const W = (globalThis.window ||= {});
const nghe = {};
Object.assign(W, {
  addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; },
  CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  innerWidth: 1440, innerHeight: 900, navigator: {}, console: { error() {} }, history: { replaceState() {} },
  location: { hash: '#ssh', host: '127.0.0.1:1', origin: 'http://127.0.0.1:1', reload() {} },
});
W.top = W; W.parent = W;
W.window = W;
globalThis.CSS = { escape: (s) => String(s).replace(/"/g, '\\"') };
// Node đôi khi gọi hẹn giờ sớm 1 ms so với Date.now; WebKit thì không. Trang đo lại bằng Date.now (nút Delete, 600 ms) nên trang giả cũng không được gọi trước hạn.
// Đồng hồ lấy lúc nạp tệp: test giả Date.now không làm vòng chờ kẹt. Còn thiếu quá 5 ms là đồng hồ máy bị chỉnh lùi: không chờ.
const hen = globalThis.setTimeout, gio = Date.now;
globalThis.setTimeout = (f, ms = 0, ...a) => {
  const han = gio() + ms;
  return hen(() => {
    for (let c = han - gio(); c > 0 && c <= 5; c = han - gio());
    f(...a);
  }, ms);
};
let lan = 0;

/** status: ảnh /ssh/trang-thai ban đầu; host: {đường: () => [mục]} giả hệ tệp; tep: {đường: phản hồi /ssh/tep}; tra: (đường, thân) → phản hồi riêng. */
async function napSsh({ status = { may: [], phien: {}, giu: [] }, info = { env: {}, bastion: {}, include: true }, host = {}, tep = {}, tra = null } = {}) {
  const doc = taoDom({ tuTao: false });
  doc.readyState = 'complete'; doc.hidden = false;
  const kho = {}, goi = [], ticks = [], es = [];
  W.document = doc; globalThis.document = doc;
  for (const k of Object.keys(nghe)) delete nghe[k];
  W.localStorage = { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); }, removeItem: (k) => { delete kho[k]; } };
  W.JIG_ENVS = ['SIT', 'PT', 'UAT', 'PREPROD', 'PROD'];
  W.JIG_TERM = ''; // không có xterm trong DOM giả: màn vẽ phần còn lại
  const tra2 = async (u, o) => {
    const than = o && o.body && typeof o.body === 'string' ? JSON.parse(o.body) : null;
    goi.push([u, than]);
    if (tra) { const r = tra(u, than); if (r !== undefined) return r; }
    if (u === '/ssh/them-host') return than ? { ok: true, ten: than.host } : info;
    if (u === '/ssh/trang-thai') return status;
    if (u === '/ssh/thu-muc-nhieu') return { nha: '/home/u', ds: than.ds.map((d) => { const p = d === '~' ? '/home/u' : d; return host[p] ? { duong: d, that: p, ds: host[p](), cat: false } : { duong: d, mat: true }; }) };
    if (u === '/ssh/tep') return tep[than.duong] || { kieu: 'chu', co: 3, chu: 'abc', ban: '1 3', sua: true, ly_do: '', crlf: false };
    return { ok: true };
  };
  W.fetch = async (u, o) => { const r = await tra2(u, o); return { json: async () => r, ok: true }; };
  globalThis.fetch = W.fetch;
  W.EventSource = class { constructor(u) { this.u = u; this.l = {}; es.push(this); } addEventListener(t, f) { this.l[t] = f; } close() {} };
  globalThis.setInterval = (f) => { ticks.push(f); return ticks.length; };
  globalThis.clearInterval = () => {};
  // module mới mỗi lần nạp: thay đường /ui/, /ssh/ bằng tệp thật
  const src = fs.readFileSync(path.join(TRANG, 'sh.js'), 'utf8')
    .replace("'/ui/jig.js'", JSON.stringify(pathToFileURL(path.join(G, 'ui', 'jig.js')).href))
    .replace("'/ssh/sh-lib.js'", JSON.stringify(pathToFileURL(path.join(TRANG, 'sh-lib.js')).href))
    .replace("'/ssh/sh-term.js'", JSON.stringify(pathToFileURL(path.join(TRANG, 'sh-term.js')).href));
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-sh-'));
  const f = path.join(d, `sh-${++lan}.mjs`);
  fs.writeFileSync(f, src);
  try { await import(pathToFileURL(f).href); } finally { fs.rmSync(d, { recursive: true, force: true }); }
  const S = {
    doc, goi, kho, es, W,
    $: (s) => doc.querySelector(s), $$: (s) => doc.querySelectorAll(s),
    ngat: async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); },
    tick: async (n = 1) => { for (let i = 0; i < n; i++) { ticks.forEach((t) => t()); await S.ngat(); } },
    trangThai: async (s) => { status = s; es.forEach((e) => e.l['trang-thai'] && e.l['trang-thai']({ data: JSON.stringify(s) })); await S.ngat(); },
    // sự kiện nổi lên như trình duyệt: phần tử rồi từng cha (dom_gia chỉ gọi trên chính phần tử)
    noi: (n, e) => { for (let p = n; p && !e.dung; p = p.parentNode) { e.currentTarget = p; ((p.nghe && p.nghe[e.type]) || []).forEach((f) => f(e)); const h = p['on' + e.type]; if (h) h.call(p, e); } return e; },
    bam: async (sel, them = {}) => { const n = typeof sel === 'string' ? doc.querySelector(sel) : sel; if (!n) throw new Error('không thấy ' + sel); if (n.disabled) return n; S.noi(n, suKien('click', { target: n, ...them })); await S.ngat(); return n; },
    bamPhai: async (sel, them = {}) => { const n = typeof sel === 'string' ? doc.querySelector(sel) : sel; if (!n) throw new Error('không thấy ' + sel); S.noi(n, suKien('contextmenu', { target: n, clientX: 10, clientY: 10, ...them })); await S.ngat(); },
    phim: async (key, mod = {}, target = doc.body) => { (nghe.keydown || []).slice().forEach((h) => h(suKien('keydown', { key, target, code: 'Key' + key.toUpperCase(), ...mod }))); await S.ngat(); },
    hop: () => doc.querySelectorAll('.backdrop').filter((b) => !b.classList.contains('out')).pop() || null,
    nutHop: async (chu) => { const b = S.hop(); const n = b && b.querySelectorAll('.modal-foot .btn').find((x) => x.textContent.trim() === chu); if (!n) throw new Error('hộp không có nút ' + chu); await S.bam(n); },
    goHop: async (v) => { const i = S.hop().querySelector('[data-gate]'); i.value = v; i.dispatchEvent(suKien('input', { target: i })); await S.ngat(); },
    chu: (sel) => { const n = doc.querySelector(sel); return n ? n.textContent.replace(/\s+/g, ' ').trim() : null; },
    post: (u) => goi.filter(([x, t]) => x === u && t),
  };
  await S.ngat(10);
  return S;
}

module.exports = { napSsh, suKien };

// Khung thử của ws_khung và ws_cua_so: chạy trọn script của shell.html trên DOM giả (tests/dom_gia.cjs) trong vm.
// Cầu giả giữ luật của cau/workspaces.py và hợp đồng mục 8: workspace, Project của yêu cầu theo hai header, thiếu thì theo mặc định của app.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, suKien, Phan } = require('./dom_gia.cjs');
const SHELL = fs.readFileSync(process.env.SHELL_HTML || path.join(__dirname, '..', 'shell.html'), 'utf8');
const THAN = SHELL.slice(SHELL.indexOf('<body>') + 6, SHELL.lastIndexOf('<script>'));
const MA = SHELL.slice(SHELL.lastIndexOf('<script>') + 8, SHELL.lastIndexOf('</script>'));
const ngat = async (n = 3) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };
const thuong = (x) => JSON.parse(JSON.stringify(x));

// dom_gia không nối dataset với thuộc tính data-*, không có khung con: thêm ở đây, chỉ cho test nạp tệp này
Object.defineProperty(Phan.prototype, 'dataset', { set() {}, get() {
  const n = this, k = (c) => 'data-' + c.replace(/[A-Z]/g, (x) => '-' + x.toLowerCase());
  return new Proxy({}, { get: (_, c) => (typeof c === 'string' && n.hasAttribute(k(c)) ? n.getAttribute(k(c)) : undefined), set: (_, c, v) => { n.setAttribute(k(c), v); return true; }, deleteProperty: (_, c) => { n.removeAttribute(k(c)); return true; } });
} });
// AC-509: jigSetup chờ load bằng { once: true } (khung Setup nạp lười); dom_gia bỏ qua tuỳ chọn, ở đây giữ đúng luật trình duyệt
const ngheGoc = Phan.prototype.addEventListener;
Phan.prototype.addEventListener = function (t, f, o) { if (!(o && o.once)) return ngheGoc.call(this, t, f); const g = (e) => { this.removeEventListener(t, g); f(e); }; return ngheGoc.call(this, t, g); };
Object.defineProperty(Phan.prototype, 'offsetWidth', { get() { return this.className.includes('ws-menu') ? 340 : 0; } });
Object.defineProperty(Phan.prototype, 'offsetHeight', { get() { return this.className.includes('ws-menu') ? 300 : 0; } });
// AC-510: gán src là tài liệu mới: bỏ địa chỉ replace cũ, việc dở của tài liệu cũ mất; gán trang thật thì đếm mo (nạp từ data-src), about:blank thì không
Object.defineProperty(Phan.prototype, 'src', { configurable: true, get() { return this._src; }, set(v) { this._src = v; if (this.tagName !== 'IFRAME') return; const w = this.contentWindow; delete w.den; w.doi = null; if (v && v !== 'about:blank') w.mo++; } });
// Địa chỉ khung đang nạp: replace của Khung, rồi src, rồi about:blank
const khungUrl = (n) => (n._cw && n._cw.den) || n.src || n.getAttribute('src') || 'blank';
Object.defineProperty(Phan.prototype, 'contentWindow', { get() { const n = this; return this.tagName === 'IFRAME' ? (this._cw ||= {
  nap: 0, mo: 0, goi: [], doi: null, env: null, location: { get pathname() { return khungUrl(n).split('?')[0]; }, get search() { const q = khungUrl(n).split('?')[1]; return q ? '?' + q : ''; }, reload: () => { this._cw.nap++; }, replace: (u) => { this._cw.nap++; this._cw.den = u; } }, document: { getElementById: () => null }, postMessage: (m) => this._cw.goi.push(m),
  veThieu: () => this._cw.goi.push('veThieu'), khiMo: () => this._cw.goi.push('khiMo'), nhanEnv: (e) => this._cw.goi.push('env ' + e), jigDangDo: () => this._cw.doi }) : undefined; } });

const DU_AN = [{ ma: 'cfm', ten: 'ClassForMe' }, { ma: 'pay', ten: 'Pay Core' }, { ma: 'tool', ten: 'Tooling' }];
const CC = ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'];
const W1 = { ma: 'aaaaaaaa', ten: 'CFM', mau: 1, du_an: ['cfm'], cong_cu: ['cho', 'jenkins', 'git', 'ssh'] };
const W2 = { ma: 'bbbbbbbb', ten: 'Pay and Tools', mau: 5, du_an: ['pay', 'tool'], cong_cu: ['jenkins', 'secret', 'api'] };
const RONG = { ma: 'cccccccc', ten: 'Old team', mau: 3, du_an: [], cong_cu: CC };
const CHO = { build: [{ du_an: 'cfm' }, { du_an: 'cfm' }], mr: [{ du_an: 'cfm' }], loi: [], mot_phan: [], dem: 3, ngoai: { ds: [{ du_an: 'pay' }], dem: 1, loi: [], dang_doc: [] } };

async function mo({ ds = [], dang = '', du_an = 'cfm', vai = {}, hash = '', phien = {}, kho = {}, cho = CHO, cam = {}, confirm = () => true, cho_dap, giao_dien, hong = {}, la, ds_da = DU_AN, search = '', app = [], chung } = {}) {
  const doc = taoDom({ tuTao: false }); doc.body.innerHTML = THAN; doc.hasFocus = () => true; doc.visibilityState = 'visible';
  // chung: cửa sổ khác của cùng app (chung cầu, chung localStorage); sự kiện storage tới mọi cửa sổ khác
  const S = { ds: thuong(ds), dang, du_an, job: false, chay: [], build: {}, hong, goi: [], dau: [], hoi: [], app: [], hen: [], cho, cau: null }, cau = chung ? chung.S.cau : S; S.cau = cau;
  if (chung) kho = chung.kho;
  const moi = DU_AN.map((p) => p.ma), tatCa = () => ({ ma: '', ten: 'All projects', mau: 0, du_an: moi, cong_cu: CC });
  const xem = (h = {}) => { const ma = 'ws' in h ? h.ws : cau.dang, w = cau.ds.find((x) => x.ma === ma); return thuong({ ds: cau.ds, dang: w && w.du_an.includes(('da' in h && moi.includes(h.da) && h.da) || cau.du_an) ? w : tatCa(), toi_da: 20, ten_dai: 40, so_mau: 7, hong: false, dang_chay: cau.chay }); };
  const doi = (b) => {
    const w = b.ma ? cau.ds.find((x) => x.ma === b.ma) : { du_an: moi };
    if (!w) return { loi: 'This workspace no longer exists.' };
    if (!w.du_an.length) return { loi: 'has no projects' };
    const d = [b.du_an, cau.du_an].find((c) => w.du_an.includes(c)) || w.du_an[0];
    if (d !== cau.du_an && cau.job) return { loi: 'A job is running. Wait for it to finish, then switch workspace.' };
    const khac = d !== cau.du_an; cau.du_an = d; cau.dang = b.ma; return { ok: true, doi_du_an: khac, ...xem() };
  };
  const doiDa = (b, h) => { if ('ws' in h && h.ws && !cau.ds.some((w) => w.ma === h.ws)) return { loi: 'Unknown workspace.' }; if (!xem(h).dang.du_an.includes(b.ma)) return { loi: 'This project is not in the workspace you are using. Switch workspace first.' }; if (cau.job) return { loi: 'Busy.' }; cau.du_an = b.ma; return { ok: true }; };
  const dap = (u, b, h) => (u === '/workspace' ? la || xem(h) : u === '/workspace/doi' ? doi(b) : u === '/du-an/doi' ? doiDa(b, h) : u === '/vai' ? { vai: 'ops', xong: true, an: [], cong_cu: CC, ...vai }
    : u === '/cai-dat/trang-thai' ? { du_an: { ma: 'da' in h && moi.includes(h.da) ? h.da : cau.du_an }, du_an_ds: ds_da, ws: la || xem(h) } : u === '/cho-toi' ? S.cho : u.startsWith('/build?') ? cau.build[decodeURIComponent(u.split('url=')[1])] || {} : u === '/phien-prod' ? { co: false } : u.startsWith('/ket-noi') ? { tieu_de: { tt: 'ok', chu: '' }, ds: [] } : {});
  const fetch = async (u, o = {}) => {
    const b = o.body ? JSON.parse(o.body) : undefined, dau = new Headers(o.headers || {}), h = {}; S.goi.push(b ? [u, b] : [u]);
    if (dau.has('X-Jig-Workspace')) h.ws = dau.get('X-Jig-Workspace'); if (dau.has('X-Jig-Project')) h.da = dau.get('X-Jig-Project'); S.dau.push([u, h]);
    if (S.hong[u] === 'mat') throw new Error('mạng');
    if (S.hong[u] === 'mat-dap') { dap(u, b, h); throw new Error('mạng'); }
    const k = thuong(dap(u, b, h)); if (cho_dap && cho_dap[u]) await cho_dap[u](S.goi.filter((x) => x[0] === u).length);
    return { ok: true, json: async () => k };
  };
  const nghe = {}, phat = (k, v) => cau.cacCua.forEach((c) => { if (c.nghe !== nghe) (c.nghe.storage || []).forEach((g) => g({ type: 'storage', key: k, newValue: v })); });
  cau.cacCua ||= []; cau.cacCua.push({ nghe });
  const kh = (o, chungCua) => ({ getItem: (k) => { if (o.__cam) throw new Error('cấm'); return k in o ? o[k] : null; }, setItem: (k, v) => { if (o.__cam) throw new Error('cấm'); const cu = o[k]; o[k] = String(v); if (chungCua && cu !== o[k]) phat(k, o[k]); }, removeItem: (k) => { if (chungCua && k in o) { delete o[k]; phat(k, null); } else delete o[k]; } });
  if (giao_dien) kho['jig-giao-dien'] = JSON.stringify(giao_dien);
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, URLSearchParams, Headers, parseInt, parseFloat, isNaN,
    fetch, sessionStorage: kh(phien), localStorage: kh(kho, true), location: { hash, search, origin: 'http://127.0.0.1:8301', reload() {} }, history: { replaceState: (a, b, h) => { const m = /^(\?[^#]*)?(#.*)?$/.exec(h); if (m[1]) ctx.location.search = m[1]; ctx.location.hash = m[2] || ''; } },
    setTimeout: (f, t) => { if (!t) return setTimeout(f, 0); const x = { f, t }; S.hen.push(x); return x; }, clearTimeout: (x) => { S.hen = S.hen.filter((y) => y !== x); }, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, matchMedia: () => ({ addEventListener() {} }),
    addEventListener: (t, f) => (nghe[t] ||= []).push(f), dispatchEvent: (e) => (nghe[e.type] || []).forEach((f) => f(e)), Event: class { constructor(t) { this.type = t; } }, ResizeObserver: class { observe() {} },
    confirm: (t) => { S.hoi.push(t); return confirm(t); }, innerWidth: 1280, innerHeight: 800, webkit: { messageHandlers: Object.fromEntries(app.map((k) => [k, { postMessage: (m) => S.app.push([k, thuong(m)]) }])) }, navigator: {}, getComputedStyle: () => ({}),
  };
  ctx.window = ctx; ctx.top = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  // Khung tạo lúc chạy script: kiểm các khoá đã có trước đó bằng móc ở innerHTML của khung đầu
  const ct = doc.querySelector('#ct-khung'), goc = Object.getOwnPropertyDescriptor(Phan.prototype, 'innerHTML');
  Object.defineProperty(ct, 'innerHTML', { set(v) { S.lucTaoKhung = { phien: { ...phien }, kho: { ...kho } }; goc.set.call(ct, v); }, get() { return goc.get.call(ct); } });
  vm.runInContext(MA, ctx);
  if (!cho_dap || !cho_dap.ngung) await ngat();
  const $ = (q) => doc.querySelector(q), $$ = (q) => doc.querySelectorAll(q);
  const f = (k) => $('#' + k + '-khung iframe').contentWindow;
  // AC-509: Git, Argo, Secrets, API, Setup nạp lười; mo(k) cho khung k nạp như khi người dùng đã mở màn đó
  const MAN = { ct: 'cho', jk: 'jenkins', gt: 'git', ar: 'argo', sm: 'secret', ap: 'api', cd: 'cai-dat' };
  return { S, ctx, cau, moKhung: (...ks) => ks.forEach((k) => ctx.napKhung(MAN[k])), url: (k) => { const n = $('#' + k + '-khung iframe'); return n.hasAttribute('data-src') ? 'cho ' + n.getAttribute('data-src') : khungUrl(n); }, taiXong: (k) => $('#' + k + '-khung iframe').dispatchEvent(suKien('load')), chuaHen: (t) => S.hen.filter((x) => x.t === t).length,
    chayHen: async (t) => { const l = S.hen.filter((x) => x.t === t); S.hen = S.hen.filter((x) => x.t !== t); l.forEach((x) => x.f()); await ngat(); }, dauCua: (u) => S.dau.filter((x) => x[0] === u).map((x) => x[1]), doc, $, $$, f, phien, kho, nghe, ban: (t, o) => (nghe[t] || []).forEach((g) => g(suKien(t, o))),
    man: () => doc.body.getAttribute('data-man'), hien: () => $$('aside a.muc').filter((a) => !a.hidden).map((a) => a.dataset.man),
    bao: () => $$('.bao-nho').map((b) => b.textContent), dang: () => JSON.parse(phien['jig-ws-dang'] || 'null'), nho: (m) => JSON.parse(kho['jig-ws-' + m] || '{}'),
    nap: () => ['ct', 'jk', 'gt', 'ar', 'sm', 'ap', 'cd', 'ssh'].filter((k) => f(k).nap).join(' '), post: (u) => S.goi.filter((x) => x[0] === u && x[1]).map((x) => x[1]),
    moMenu: async () => { $('#rail-ws').click(); await ngat(); return $('#ws-menu'); }, muc: () => $('#ws-menu').querySelectorAll('button'), phim: (k) => { const e = suKien('keydown', { key: k, target: doc.activeElement }); $('#ws-menu').onkeydown(e); return e; },
    lenh: async (q) => { $('#rail-tim').click(); await ngat(); $('#bang-o').value = q; $('#bang-o').oninput(); return $('#bang-ds').querySelectorAll('button').map((b) => b.querySelector('span').textContent); },
    chayLenh: async (t) => { $('#rail-tim').click(); await ngat(); $('#bang-o').value = t; $('#bang-o').oninput(); const b = $('#bang-ds').querySelectorAll('button').find((x) => x.querySelector('span').textContent === t); assert.ok(b, 'có lệnh ' + t); b.click(); await ngat(); } };
}

module.exports = { mo, ngat, thuong, SHELL, THAN, DU_AN, CC, W1, W2, RONG, CHO, taoDom, suKien, Phan };

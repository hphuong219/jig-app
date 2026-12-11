// AC-515 (FR-275, Q1-10 a) ĐO: Show full của Pod logs với log lớn — mỗi lần dựng (mở Show full, mỗi phím ở ô tìm) bao nhiêu byte HTML, bao nhiêu dòng .ag-ln, bao nhiêu ms.
// Chạy trên DOM giả (tests/dom_gia.cjs), cầu giả trong fetch; không trình duyệt, không cầu thật. Gán innerHTML của khung log chỉ ghi lại chuỗi (không phân tích),
// nên ms là thời gian dựng chuỗi và đếm khớp của trang, không gồm layout của WebKit.
//   node man/argo/tests/do_log_tim.cjs [đường argo.js, mặc định man/argo/trang/argo.js] [số dòng, mặc định 50000]
// So trước/sau: git show <mã>:man/argo/trang/argo.js > /tmp/argo_truoc.js && node man/argo/tests/do_log_tim.cjs /tmp/argo_truoc.js
process.env.TZ = 'Asia/Ho_Chi_Minh';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { taoDom, suKien, Phan } = require('../../../tests/dom_gia.cjs');

const G = path.join(__dirname, '..', '..', '..');
const NGUON = path.resolve(process.argv[2] || path.join(G, 'man/argo/trang/argo.js'));
const N = Number(process.argv[3]) || 50000;
const PHIM = 'order';

const camel = (k) => k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const setA = Phan.prototype.setAttribute, delA = Phan.prototype.removeAttribute;
Phan.prototype.setAttribute = function (k, v) { setA.call(this, k, v); if (k.startsWith('data-')) this.dataset[camel(k)] = String(v); };
Phan.prototype.removeAttribute = function (k) { delA.call(this, k); if (k.startsWith('data-')) delete this.dataset[camel(k)]; };
Phan.prototype.dispatchEvent = function (e) {
  e.target ??= this;
  for (let n = this; n && !e.dung; n = n.parentNode) { (n.nghe[e.type] || []).slice().forEach((f) => f(e)); const h = n['on' + e.type]; if (h) h.call(n, e); }
  return !e.defaultPrevented;
};
Phan.prototype.insertAdjacentHTML = function (_, html) { const t = this.ownerDocument.createElement('div'); t.innerHTML = html; [...t.children].forEach((c) => this.append(c)); };

const nghe = {};
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete'; doc.hidden = false;
const view = doc.createElement('main'); view.className = 'view'; view.id = 'view'; doc.body.append(view);
const kho = {};
globalThis.document = doc;
globalThis.CSS = { escape: (s) => String(s).replace(/["\\]/g, '\\$&') };
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1440, innerHeight: 900, location: { hash: '#argo', reload() {} },
  history: { replaceState() {} }, navigator: { clipboard: { writeText: async () => {} } }, console: { error() {} },
  JIG_ENVS: ['SIT'], JIG_DU_AN: 'pay', open() {},
};
window.top = window;
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

const MUC = ['INFO', 'WARN', 'ERROR'];
const DONG = Array.from({ length: N }, (_, i) => `${MUC[i % 37 === 0 ? 2 : i % 11 === 0 ? 1 : 0]} served GET /${i % 3 ? 'orders' : 'carts'}/${i} in ${i % 300}ms user=u${i % 97}`);
const GIO = DONG.map((_, i) => new Date(Date.UTC(2026, 11, 10, 2, 0, 0) + i * 10).toISOString());
const APP = { ten: 'sit-pay-ledger', repo: 'ledger', nhom: 'boundaries', ns: 'pay-sit', tag: '1234abcd', ban: 'b'.repeat(40), health: 'Healthy', sync: 'Synced', chu: '', luc: '', ai: '', dang: false,
  rs: 'ledger-5d8b', deploy: 'ledger', secret: '', es: '', so_secret: 0, cay_loi: '', pods: [{ ten: 'ledger-5d8b-q9wzt', ready: true, tt: 'Running', khoi_dong: 0, luc: '', rs: 'ledger-5d8b' }] };
const json = (d) => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => d });
window.fetch = async (u) => {
  const [p, qs] = String(u).split('?'); const q = new URLSearchParams(qs || '');
  if (p === '/argo/bang') return json({ env: 'SIT', cum: 'nonprod', url: 'https://argo.gia', not_set: false, token: { cum: 'nonprod', co: true, con_phut: 300, not_set: false }, luc: '10:42', apps: [APP], trung: {}, khong: [] });
  if (p === '/argo/log/c') return json({ ns: 'pay-sit', containers: ['app'] });
  if (p === '/argo/log/song') return new Response(new ReadableStream({ start(c) { c.close(); } }), { headers: { 'Content-Type': 'application/x-ndjson' } });
  if (p === '/argo/log') return json(q.get('full') ? { dong: DONG, gio: GIO, tong: N, cat: false } : { dong: DONG.slice(-200), gio: GIO.slice(-200), tong: null, cat: false });
  return json({ loi: 'Not found' });
};

// setTimeout 120 ms (chờ phím của ô tìm): đo thời gian chạy của hàm chờ
const st0 = globalThis.setTimeout; let doTre = [];
globalThis.setTimeout = (f, ms, ...x) => st0(ms === 120 ? () => { const t = performance.now(); f(...x); doTre.push(performance.now() - t); } : f, ms, ...x);
const ngu = (ms) => new Promise((r) => st0(r, ms));

(async () => {
  const M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
  M.JIG.sleep = () => ngat(2);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-do-log-'));
  const f = path.join(tmp, 'argo.mjs');
  fs.writeFileSync(f, fs.readFileSync(NGUON, 'utf8').replace("from '/ui/jig.js'", `from ${JSON.stringify(pathToFileURL(path.join(G, 'ui/jig.js')).href)}`));
  await import(pathToFileURL(f).href);
  fs.rmSync(tmp, { recursive: true, force: true });
  await ngat(20);
  view.firstElementChild.querySelector('[data-app="|sit-pay-ledger"] [data-a=logs]').click();
  await ngat(20); await ngu(50); await ngat(6);
  const d = [...doc.querySelectorAll('.drawer')].pop();
  const box = d.querySelector('[data-log]');
  let dung = [];
  Object.defineProperty(box, 'innerHTML', { configurable: true, get() { return ''; }, set(v) { const s = String(v); dung.push({ byte: Buffer.byteLength(s), ln: (s.match(/class="ag-ln /g) || []).length }); this.textContent = ''; } });
  const ra = (ten, ms) => {
    const byte = dung.reduce((a, x) => a + x.byte, 0), ln = Math.max(0, ...dung.map((x) => x.ln));
    console.log(`${ten.padEnd(30)} ${String(dung.length).padStart(2)} lần dựng  ${(byte / 1e6).toFixed(2).padStart(6)} MB HTML  ${String(ln).padStart(6)} .ag-ln/lần  ${ms.toFixed(1).padStart(7)} ms`);
    dung = []; doTre = [];
  };
  console.log(`${path.relative(G, NGUON) || NGUON} · ${N} dòng · Show full rồi gõ «${PHIM}» từng phím`);
  let t = performance.now();
  d.querySelector('[data-l=full]').click();
  await ngat(30);
  ra('mở Show full', performance.now() - t);
  const qi = d.querySelector('[data-l=q]');
  for (let i = 1; i <= PHIM.length; i++) {
    qi.value = PHIM.slice(0, i);
    t = performance.now(); qi.dispatchEvent(suKien('input')); const dongBo = performance.now() - t;
    await ngu(160);
    ra(`phím «${PHIM.slice(0, i)}» ${d.querySelector('[data-hits]').textContent}`, dongBo + doTre.reduce((a, x) => a + x, 0));
  }
  // 5 phím liền (cách nhau 10 ms) rồi chờ: đếm số lần dựng
  qi.value = ''; qi.dispatchEvent(suKien('input')); await ngu(160); dung = []; doTre = [];
  let ms = 0;
  for (const c of 'carts') { qi.value += c; const t0 = performance.now(); qi.dispatchEvent(suKien('input')); ms += performance.now() - t0; await ngu(10); }
  await ngu(160);
  ra(`5 phím liền «carts» ${d.querySelector('[data-hits]').textContent}`, ms + doTre.reduce((a, x) => a + x, 0));
  [...doc.querySelectorAll('[data-close]')].pop()?.click();
  await ngat(4);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

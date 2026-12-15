// man/jenkins/tests/so_dom.cjs — so 1:1 prototype ‖ Jig của màn Jenkins trên DOM GIẢ (tests/dom_gia.cjs), dùng khi không bật được trình duyệt (PRD §8 đo
// trên Chrome/WebKit; đây là bản thay thế không có bố cục): dựng prototype/screens/jenkins.js (với app.js, data.js, icons-brand.js) và man/jenkins/trang/jenkins.js
// (với ui/jig.js, cầu giả cùng loại dữ liệu với prototype: man/jenkins/tests/trang_thai.cjs) ở cùng trạng thái, rồi so như tests/proto/so.py:
//   P1 anatomy: tập đường khoá (thẻ + lớp không phải trạng thái + data-id chữ) của phần tử hiện, anh em liên tiếp cùng khoá gộp một;
//   P2 nhãn: chữ lá, placeholder, data-tip, aria-label, title — chỉ chữ TĨNH (có nguyên văn trong mã nguồn của bên đó);
//   lớp phủ (hộp, ngăn kéo): tiêu đề, placeholder, anatomy, nhãn.
// KHÔNG đo: bề rộng track, computed style, font, pixel, chuyển động (cần trình duyệt). Dùng: node man/jenkins/tests/so_dom.cjs [trạng thái…] [--json]
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const G = path.resolve(__dirname, '..', '..', '..');
const PROTO = path.join(G, 'docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype');
const { taoDom, suKien, Phan } = require(path.join(G, 'tests/dom_gia.cjs'));
const DATA = require('./trang_thai.cjs')._data;

// dataset gắn với thuộc tính data-* như trình duyệt (prototype đọc row.dataset.id); dom_gia để dataset là đối tượng rời
const camel = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), kebab = (k) => 'data-' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
Object.defineProperty(Phan.prototype, 'dataset', { configurable: true, set() {}, get() { const n = this; return new Proxy({}, {
  get: (_, k) => (typeof k === 'string' ? n.getAttribute(kebab(k)) ?? undefined : undefined), set: (_, k, v) => { n.setAttribute(kebab(k), v); return true; },
  has: (_, k) => n.hasAttribute(kebab(k)), deleteProperty: (_, k) => { n.removeAttribute(kebab(k)); return true; },
  ownKeys: () => [...n.attrs.keys()].filter((a) => a.startsWith('data-')).map((a) => camel(a.slice(5))), getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }); } });
// vài lớp giả mà prototype dùng: :hover (DOM giả không có chuột: không khớp), :last-child (lọc sau), :not([hidden]) (bỏ, mọi hàng đang hiện)
const qsa0 = Phan.prototype.querySelectorAll, mt0 = Phan.prototype.matches;
const lastEl = (n) => { const ds = n.parentNode ? n.parentNode.children.filter((c) => c instanceof Phan) : []; return ds[ds.length - 1] === n; };
Phan.prototype.querySelectorAll = function (sel) {
  return sel.split(',').flatMap((x) => { x = x.trim().replace(/:not\(\[hidden\]\)/g, ''); if (/:hover/.test(x)) return []; if (/:last-child$/.test(x)) return qsa0.call(this, x.replace(/:last-child$/, '')).filter(lastEl); return qsa0.call(this, x); });
};
Phan.prototype.matches = function (sel) { return sel.split(',').some((x) => { x = x.trim(); if (/:hover/.test(x)) return false; return mt0.call(this, x.replace(/:not\(\[hidden\]\)/g, '').replace(/:last-child$/, '')) && (!/:last-child$/.test(x) || lastEl(this)); }); };
Phan.prototype.getClientRects = function () { return this.isConnected && !this.hidden ? [1] : []; };
for (const k of ['offsetLeft', 'offsetWidth', 'scrollHeight']) Object.defineProperty(Phan.prototype, k, { get() { return 0; }, configurable: true });
const ngat = async (ms = 0) => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); if (ms) await new Promise((r) => setTimeout(r, ms)); for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };
const STATE_CLS = /^(on|sel|dang|flash|out|held|busy|open|ch-bump|stagger-child|s-[a-z]+)$/;
const keyOf = (el) => { const cls = [...el.classList.ds].filter((c) => !STATE_CLS.test(c)).sort(); const id = el.getAttribute('data-id'); return el.tagName.toLowerCase() + (cls.length ? '.' + cls.join('.') : '') + (id && !/^\d+$/.test(id) ? `[data-id=${id}]` : ''); };
const shown = (el) => el instanceof Phan && !el.hidden && !/^(SCRIPT|STYLE|TEMPLATE|SVG)$/.test(el.tagName) && !(el.classList.contains('out'));
function anatomy(root, path = '', depth = 0) {
  const rows = []; let prev = null;
  for (const el of root.children) {
    if (!shown(el)) continue;
    const meaningful = el.classList.ds.length || el.hasAttribute('data-id');
    if (!meaningful) { rows.push(...anatomy(el, path, depth)); continue; }
    const k = keyOf(el);
    if (prev && prev.k === k) continue;
    const row = { p: path + '>' + k, k }; rows.push(row); prev = row;
    if (depth < 9) rows.push(...anatomy(el, path + '>' + k, depth + 1));
  }
  return rows;
}
function labels(root) {
  const set = new Set();
  const walk = (el) => {
    if (!shown(el)) return;
    for (const a of ['placeholder', 'data-tip', 'aria-label', 'title']) { const v = el.getAttribute(a); if (v && v.trim()) set.add(v.trim()); }
    for (const n of el.children) { if (n instanceof Phan) walk(n); else if (String(n.textContent).trim()) set.add(String(n.textContent).replace(/\s+/g, ' ').trim()); }
  };
  walk(root);
  return [...set];
}
const srcProto = ['app.js', 'index.html', 'screens/jenkins.js'].map((f) => fs.readFileSync(path.join(PROTO, f), 'utf8')).join('\n');
const srcApp = [path.join(G, 'shell.html'), ...fs.readdirSync(path.join(G, 'ui')).filter((f) => /\.(js|html)$/.test(f)).map((f) => path.join(G, 'ui', f)),
  ...fs.readdirSync(path.join(G, 'man/jenkins/trang')).filter((f) => /\.(js|html)$/.test(f)).map((f) => path.join(G, 'man/jenkins/trang', f))].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const isStatic = (t, src) => { t = t.trim(); if (t.length < 2 || !/[A-Za-z]/.test(t)) return false; if (src.includes(t)) return true; const parts = t.split(/[\d:#/·•,()]+/).map((p) => p.trim()).filter((p) => p.length >= 4); return parts.length > 0 && parts.every((p) => src.includes(p)); };

// ── Một «trình duyệt» giả: window + document; prototype chạy bằng vm, app chạy bằng import ESM ──
function mkWindow() {
  const doc = taoDom({ tuTao: false }); doc.readyState = 'complete'; doc.hidden = false;
  const kho = {}, nghe = {};
  const w = { __kho: kho,
    document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
    dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); }, removeItem: (k) => { delete kho[k]; } }, innerWidth: 1440, innerHeight: 900,
    location: { hash: '#jenkins', reload() {} }, history: { replaceState() {} }, navigator: {}, console, requestAnimationFrame: () => 0, ResizeObserver: class { observe() {} },
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, Promise, Math, Date, JSON, Object, Array, String, Number, Set, Map, URLSearchParams, encodeURIComponent,
  };
  w.window = w; w.top = w; w.self = w;
  return w;
}
async function protoSide() {
  const w = mkWindow();
  const view = w.document.createElement('main'); view.id = 'view'; view.className = 'view'; w.document.body.append(view);
  vm.createContext(w);
  for (const f of ['icons-brand.js', 'data.js', 'app.js', 'screens/jenkins.js']) vm.runInContext(fs.readFileSync(path.join(PROTO, f), 'utf8'), w, { filename: f });
  const host = w.document.createElement('div'); view.append(host);
  w.JIG.screens.jenkins.render(host, { ws: w.MOCK.workspaces[0] });
  await ngat(800);
  return { w, host };
}
// seedData của prototype (trang_thai.cjs seedInPage) chạy trong một cửa sổ prototype giả, một lần cho cả lượt so
let protoData;
const PD = () => {
  if (protoData !== undefined) return protoData;
  if (process.env.SO_DOM_TINH === '1') return (protoData = null);
  const w = mkWindow(); vm.createContext(w);
  for (const f of ['icons-brand.js', 'data.js']) vm.runInContext(fs.readFileSync(path.join(PROTO, f), 'utf8'), w, { filename: f });
  w.__steps = DATA.P_STEPS;
  const seed = vm.runInContext(`(${DATA.seedInPage.toString()})(__steps)`, w);
  return (protoData = DATA.fromProto(JSON.parse(JSON.stringify(seed))));
};
let appMod = null, appW = null;
async function appSide() {
  // jig.js và jenkins.js giữ window lúc nạp: một window cho mọi trạng thái, dọn body mỗi lần
  const w = appW || (appW = mkWindow());
  Object.assign(globalThis, { window: w });
  w.document.body.replaceChildren();
  w.localStorage.clear?.(); for (const k of Object.keys(w.__kho || {})) delete w.__kho[k];
  // Dữ liệu: như hook của phép đo thật (trang_thai.cjs appData): seedData của prototype chạy trong cửa sổ prototype (cùng V8 với bên prototype ở đây),
  // chuyển sang hàng của cầu bằng fromProto. SO_DOM_TINH=1: dữ liệu tĩnh rows(), bang(), tt() như trước.
  const P = PD();
  const D = P || { envs: DATA.ENVS, hang: DATA.rows, bang: DATA.bang, tt: DATA.tt, why: () => DATA.WHY, log: () => DATA.LOG, plan: DATA.PLAN };
  w.JIG_DU_AN = 'eduai'; w.JIG_ENVS = D.envs;
  const json = (x) => ({ json: async () => x });
  const curTag = (e, repo) => (D.hang(e).find((r) => r.repo === repo) || {}).tag;
  w.fetch = async (u, o = {}) => {
    const p = u.split('?')[0], q = new URLSearchParams(u.split('?')[1] || '');
    if (p === '/jenkins/hang') return json({ hang: D.hang(q.get('env')), env: q.get('env'), cum: [], thieu: [] });
    if (p === '/jenkins/so-sanh') return json({ bang: D.bang(), tt: D.tt() });
    if (p === '/toi') return json({ toi: { nonprod: { id: 'khoalv' } } });
    if (p === '/cai-dat/trang-thai') return json({ du_an_ds: [{ ma: 'eduai', ten: 'eduai-workshop-adlc' }] });
    if (p === '/jenkins/vi-sao') return json(D.why(q.get('url')));
    if (p === '/jenkins/replay/ke-hoach') return json(D.plan(JSON.parse(o.body || '{}').url || []));
    if (p === '/ma/nho') return json({ nho: false });
    if (p === '/jenkins/helm/ke-hoach') { const u = JSON.parse(o.body || '{}').url || ''; const m = /job\/([^/]+)\/(\d+)\/$/.exec(u) || []; return json({ ma: 'h', env: 'SIT', kieu: 'helm', co_ma: true, muc: [{ url: u, repo: m[1], so: +m[2], bo: ['Checkout'], tiep: +m[2] + 1, diff: [] }] }); }
    if (p === '/jenkins/log-tu') return json({ chu: D.log(q.get('url')), tiep: 10, con: false });
    if (p === '/jenkins/quyen') return json({ co: false, san_sang: null, ap_dung: false }); // AC-412: Jenkins PROD chưa cấu hình → không tab PROD (prototype SIT PT UAT PREPROD)
    if (p === '/jenkins/rebuild/tham-so') return json({ params: [], khac: [], giong: true }); // FR-224: prototype không có danh sách param → câu y prototype
    if (p === '/ke-hoach') { const d = JSON.parse(o.body || '{}'); return json({ ma: 'p', env: d.env, co_ma: true, muc: (d.repo || []).map((s) => { const [ten, t] = s.split(':'); return { ten, params: ['IMAGE_TAG=' + (t || 'abcdef01')], trung: !!t && curTag(d.env, ten) === t }; }) }); }
    return json({ loi: 'fake: ' + p });
  };
  const view = w.document.createElement('main'); view.id = 'view'; view.className = 'view'; w.document.body.append(view);
  if (!appMod) {
    await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
    const tmp = path.join(os.tmpdir(), `jig-jk-so-${process.pid}.mjs`);
    fs.writeFileSync(tmp, fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.js'), 'utf8').replace("from '/ui/jig.js'", `from '${pathToFileURL(path.join(G, 'ui/jig.js')).href}'`));
    try { appMod = await import(pathToFileURL(tmp).href); } finally { fs.rmSync(tmp, { force: true }); }
  }
  const JIG = (await import(pathToFileURL(path.join(G, 'ui/jig.js')).href)).JIG;
  JIG.env = 'SIT';
  const host = w.document.createElement('div'); view.replaceChildren(host);
  JIG.screens.jenkins.render(host, { ws: { du_an: [] }, project: 'eduai', envs: DATA.ENVS, sub: '' });
  await ngat(50);
  return { w, host, JIG };
}
// bấm như người dùng: onclick của chính nút rồi bộ nghe click của các tầng cha (dom_gia không lan sự kiện)
const fire = (n, type) => { const e = suKien(type, { target: n }); for (let p = n; p && !e.dung; p = p.parentNode) { if (typeof p['on' + type] === 'function') p['on' + type](e); (p.nghe[type] || []).forEach((f) => f(e)); } };
async function click(n, ms = 50) { if (!n) throw new Error('không có phần tử để bấm'); if (n.disabled) return; fire(n, 'click'); await ngat(ms); }
async function change(n, ms = 50) { fire(n, 'change'); await ngat(ms); }
async function input(n, v, ms = 50) { n.value = v; fire(n, 'input'); await ngat(ms); }
const q = (r, s) => r.querySelector(s);
const STATES = {
  sit: async () => {},
  uat: async (s) => { await click(q(s.host, '.seg [data-env="UAT"]'), 900); },
  why: async (s) => { await click(q(s.host, '.jk-row.st-failed [data-a=why]'), 300); },
  replay: async (s) => { await click(q(s.host, '.jk-row [data-a=replay]'), 300); },
  guard: async (s) => { await STATES.replay(s); const m = [...s.w.document.querySelectorAll('.backdrop')].filter((b) => !b.classList.contains('out')).pop(); await click(q(m, '.modal-foot .btn.primary'), 300); },
  rebuild: async (s) => { await click(q(s.host, '.jk-row [data-a=rebuild]'), 300); },
  helm: async (s) => { await click(q(s.host, '.jk-row [data-a=helm]'), 300); }, // D-02: guard của prototype ngay, không hộp kế hoạch
  compare: async (s) => { await click(q(s.host, '.seg [data-m=compare]'), 300); },
  trigger1: async (s) => { await STATES.uat(s); await click(q(s.host, '[data-trigger]'), 300); },
  trigger2: async (s) => { await STATES.trigger1(s); const c = q(s.w.document.body, '.jk-trow .check'); c.checked = true; await change(c); await click(q(s.w.document.body, '[data-plan]'), 1200); },
  log: async (s) => { await click(q(s.host, '.jk-row.st-success .jk-id'), 300); },
  rong: async (s) => { await input(q(s.host, '[data-q]'), 'zzzz'); },
  compare_uat: async (s) => { await STATES.uat(s); await click(q(s.host, '.seg [data-m=compare]'), 300); },
  rong_toi: async (s) => { await STATES.rong(s); const m = q(s.host, '[data-mine]'); m.checked = true; await change(m); },
};
function snapshot(s) {
  const overlays = [...s.w.document.body.children].filter((x) => shown(x) && (x.classList.contains('backdrop') || x.classList.contains('drawer-wrap'))).map((x) => {
    const m = q(x, '.modal, .drawer'); const h = q(m, '.modal-head h2, .drawer-head h2');
    return { k: keyOf(m), title: h ? h.textContent.replace(/\s+/g, ' ').trim() : '', anatomy: anatomy(m).map((r) => r.k), labels: labels(m), ph: m.querySelectorAll('input').map((i) => i.getAttribute('placeholder') || '') };
  });
  return { anatomy: anatomy(s.host.parentNode).map((r) => r.p), labels: labels(s.host), overlays };
}
const SVC_RE = new RegExp('\\b(' + DATA.SVC.map(([n]) => n).sort((a, b) => b.length - a.length).join('|') + ')\\b', 'g');
const norm = (t) => String(t).replace(SVC_RE, '<svc>').replace(/\d+/g, '#'); // tên service, chuỗi thời gian, số đếm là dữ liệu: so khuôn, không so giá trị
function compare(a, b) {
  const out = [];
  a = { ...a, labels: a.labels.map(norm), overlays: a.overlays.map((o) => ({ ...o, labels: o.labels.map(norm), title: norm(o.title) })) };
  b = { ...b, labels: b.labels.map(norm), overlays: b.overlays.map((o) => ({ ...o, labels: o.labels.map(norm), title: norm(o.title) })) };
  const A = new Set(a.anatomy), B = new Set(b.anatomy);
  for (const x of A) if (!B.has(x)) out.push(['chi_proto', 'anatomy', x, '']);
  for (const x of B) if (!A.has(x)) out.push(['chi_app', 'anatomy', '', x]);
  const la = new Set(a.labels.filter((t) => isStatic(t, srcProto))), lb = new Set(b.labels.filter((t) => isStatic(t, srcApp)));
  for (const x of la) if (!b.labels.includes(x)) out.push(['chi_proto', 'nhãn', x, '']);
  for (const x of lb) if (!a.labels.includes(x)) out.push(['chi_app', 'nhãn', '', x]);
  const used = new Set();
  for (const o of a.overlays) {
    const i = b.overlays.findIndex((y, j) => !used.has(j) && y.k === o.k); if (i < 0) { out.push(['chi_proto', `lớp phủ ${o.k}`, o.title, '']); continue; }
    used.add(i); const p = b.overlays[i];
    if (o.title !== p.title) out.push(['khac_chu', `lớp phủ ${o.k} tiêu đề`, o.title, p.title]);
    for (const x of new Set(o.anatomy)) if (!p.anatomy.includes(x)) out.push(['chi_proto', `lớp phủ ${o.k} anatomy`, x, '']);
    for (const x of new Set(p.anatomy)) if (!o.anatomy.includes(x)) out.push(['chi_app', `lớp phủ ${o.k} anatomy`, '', x]);
    for (const x of new Set(o.ph)) if (!p.ph.includes(x)) out.push(['chi_proto', `lớp phủ ${o.k} placeholder`, x, '']);
    for (const x of new Set(p.ph)) if (!o.ph.includes(x)) out.push(['chi_app', `lớp phủ ${o.k} placeholder`, '', x]);
    for (const x of o.labels.filter((t) => isStatic(t, srcProto))) if (!p.labels.includes(x)) out.push(['chi_proto', `lớp phủ ${o.k} nhãn`, x, '']);
    for (const x of p.labels.filter((t) => isStatic(t, srcApp))) if (!o.labels.includes(x)) out.push(['chi_app', `lớp phủ ${o.k} nhãn`, '', x]);
  }
  b.overlays.forEach((p, j) => { if (!used.has(j)) out.push(['chi_app', `lớp phủ ${p.k}`, '', p.title]); });
  return out;
}
// Miễn trừ §9 (cùng mã với tests/proto/mien_tru.json): dòng «nhóm | khoá | prototype | app»
const EXEMPT = JSON.parse(fs.readFileSync(path.join(G, 'tests/proto/mien_tru.json'), 'utf8'));
const exemptOf = (line) => Object.entries(EXEMPT).find(([k, rs]) => !k.startsWith('_') && rs.some((r) => new RegExp(r).test(line)));
async function run(names) {
  const res = {};
  for (const n of names) {
    const a = await protoSide(); await STATES[n](a);
    const b = await appSide(); await STATES[n](b);
    const diffs = compare(snapshot(a), snapshot(b)).map((d) => d.join(' | '));
    res[n] = { lech: diffs.filter((l) => !exemptOf(l)), mien: diffs.filter((l) => exemptOf(l)).map((l) => exemptOf(l)[0] + ' ' + l) };
  }
  return res;
}
module.exports = { run, STATES };
if (require.main === module) {
  const names = process.argv.slice(2).filter((x) => !x.startsWith('--'));
  run(names.length ? names : Object.keys(STATES)).then((r) => {
    if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 1));
    else for (const [n, x] of Object.entries(r)) { console.log(`## ${n}: ${x.lech.length} lệch ngoài §9 (${x.mien.length} đã trừ theo §9)`); x.lech.forEach((l) => console.log('  ' + l)); }
    process.exit(Object.values(r).some((x) => x.lech.length) ? 1 : 0);
  }).catch((e) => { console.error(e); process.exit(2); });
}

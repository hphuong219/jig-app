// man/setup/tests/setup_dom.cjs — dựng màn Setup Midnight (man/setup/trang/setup.js) và màn Setup của prototype (screens/setup.js) trên DOM giả
// (tests/dom_gia.cjs), không trình duyệt, không cầu: cầu giả trả ảnh /setup/m dựng từ fx(). Dùng chung cho setup_midnight.test.cjs và setup_proto.test.cjs.
// dom_gia không nối dataset với data-* và không cho sự kiện nổi lên: hai việc đó vá ở đây (chỉ trong test).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { taoDom, suKien, Phan } = require('../../../tests/dom_gia.cjs');

const G = path.resolve(__dirname, '..', '..', '..');
const PROTO = path.join(G, 'docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype');
const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const sa = Phan.prototype.setAttribute, ra = Phan.prototype.removeAttribute;
Phan.prototype.setAttribute = function (k, v) { sa.call(this, k, v); if (k.startsWith('data-')) this.dataset[camel(k.slice(5))] = String(v); if (k === 'disabled') this.disabled = true; if (k === 'hidden') this.hidden = true; };
Phan.prototype.removeAttribute = function (k) { ra.call(this, k); if (k.startsWith('data-')) delete this.dataset[camel(k.slice(5))]; if (k === 'disabled') this.disabled = false; };
// prototype/screens/setup.js dùng «.modal-foot .btn:last-child»: dom_gia chưa hiểu :last-child, vá cho trường hợp ở cuối bộ chọn
const qsa = Phan.prototype.querySelectorAll;
Phan.prototype.querySelectorAll = function (s) {
  if (!/:last-child\s*$/.test(s)) return qsa.call(this, s);
  return qsa.call(this, s.replace(/:last-child\s*$/, '')).filter((n) => { const p = n.parentNode; const ds = p ? p.children.filter((c) => c instanceof Phan) : []; return ds[ds.length - 1] === n; });
};
if (!Object.getOwnPropertyDescriptor(Phan.prototype, 'type')) Object.defineProperty(Phan.prototype, 'type', { get() { return (this.getAttribute('type') || (this.tagName === 'INPUT' ? 'text' : '')).toLowerCase(); }, set(v) { this.setAttribute('type', v); }, configurable: true });
// Sự kiện nổi lên như trình duyệt (dừng khi stopPropagation), rồi tới document và window
function fire(el, type, them = {}) {
  const e = suKien(type, { target: el, bubbles: true, ...them });
  for (let n = el; n && !e.dung; n = n.parentNode) { e.currentTarget = n; (n.nghe[type] || []).slice().forEach((f) => f(e)); const h = n['on' + type]; if (h && !e.dung) h.call(n, e); }
  if (!e.dung) { const d = el.ownerDocument; (d.nghe[type] || []).slice().forEach((f) => f(e)); }
  return e;
}
const click = (el) => { if (!el || el.disabled) return null; return fire(el, 'click'); };
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

// ── Ảnh /setup/m giả (cùng khoá với man/setup/cau/midnight.view) ──
// prod_access (cau/prod_access.view): paFx({ jenkins: 'het_phien', ... }) đặt trạng thái từng nguồn; nguồn không nêu là khong_dung, co: false
// (AC-419: co = nguồn đã cấu hình; câu khong_dung theo nguồn, chép từ cau/prod_access.py:KHONG_DUNG)
const PA_NGUON = ['jenkins', 'argo', 'aws', 'keycloak'];
const PA_KD = { jenkins: 'No Jenkins PROD address. Add it in Setup › General.', argo: 'No Argo CD PROD address. Add it in Setup › General.', aws: 'No AWS PROD profile or saved PROD env file.', keycloak: 'No Keycloak PROD settings in API.' };
const PA_LY = { chua_kiem: 'Not checked yet.', dang_kiem: 'Checking access…', thieu: 'No Jenkins PROD token yet.', tu_choi: 'Jenkins PROD refused this token (HTTP 403).', het_phien: 'Token rejected (HTTP 401). Paste a new one.', loi: 'Cannot reach Jenkins PROD. Check your VPN.', san_sang: '' };
function paFx(tt = {}, them = {}) {
  const ds = PA_NGUON.map((n) => ({ nguon: n, trang_thai: tt[n] || 'khong_dung', co: !!tt[n] && tt[n] !== 'khong_dung', ma: null, ly_do: tt[n] && tt[n] !== 'khong_dung' ? PA_LY[tt[n]] : PA_KD[n], danh_tinh: tt[n] === 'san_sang' ? `${n}-ops` : null, sua: `setup:prod:${n}`, luc: 1, ...(them[n] || {}) }));
  const dung = ds.filter((r) => r.trang_thai !== 'khong_dung');
  return { co: Object.fromEntries(ds.map((r) => [r.nguon, r.co])), ds, san_sang: dung.filter((r) => r.trang_thai === 'san_sang').length, tong: dung.length, dau: (dung.find((r) => r.trang_thai !== 'san_sang') || {}).nguon || null };
}
const ENVS = ['SIT', 'PT', 'UAT', 'PREPROD'];
function fx(over = {}) {
  const base = {
    ten: 'Lan Tran', to_chuc: 'AEH', preprod: 'np', preprod_env: false,
    addr: {
      'general.ep.jenkins.np': { url: 'https://jenkins.nonprod.corp.example', src: 'nguoi-dung', var: '', fallback: '' }, 'general.ep.jenkins.prod': { url: 'https://jenkins.prod.corp.example', src: 'nguoi-dung', var: '', fallback: '' },
      'general.ep.argo.np': { url: 'https://argocd.nonprod.corp.example', src: 'nguoi-dung', var: '', fallback: '' }, 'general.ep.argo.prod': { url: '', src: 'mac-dinh', var: '', fallback: '' },
      'general.gitlab': { url: 'https://gitlab.corp.example', src: 'nguoi-dung', var: '', fallback: '' }, 'general.sso': { url: 'https://aeh.awsapps.com/start', src: 'nguoi-dung', var: '', fallback: '' },
    },
    conn: {
      gitlab: { url: 'https://gitlab.corp.example', token: true, ok: true, err: '', who: '@lantt', scope: 'api, read_repository', last: 4, label: 'Personal access token' },
      jenkins: { np: { url: 'https://jenkins.nonprod.corp.example', token: true, ok: true, err: '', who: 'lantt', last: 4 }, prod: { url: 'https://jenkins.prod.corp.example', token: false, ok: null, err: '', who: '', last: null } },
      argo: { np: { url: 'https://argocd.nonprod.corp.example', token: true, ok: false, err: 'Token expired. Sign in again.', who: '', exp: '', last: 2, dang: false, bao: '', nhac: '', kieu: '', cach: '' },
        prod: { url: '', token: false, ok: null, err: '', who: '', exp: '', last: null, dang: false, bao: '' } },
      aws: { url: 'https://aeh.awsapps.com/start', ok: true, err: '', tools: true, brew: true, who: 'SSO · aeh', exp: 'Session ends 18:40', profiles: 4, dang: false, cai_dang: false, loi: '', chu: 'Working' },
    },
    code: { set: true, changed: 12 * 1440, remember: '15', places: 'Jenkins (Replay, Retrigger Helm, Rebuild, Trigger builds), Waiting (Approve, Reject) and API write requests outside PREPROD' },
    idle: { on: true, min: '15' }, prod_access: paFx(), // AC-365 (FR-233): C-PROD-1 của prod_access.view; EduAI không có PROD nên cả bốn khong_dung
    tools: { ds: [['python3', '/opt/homebrew/bin/python3', 'Python 3.12.7'], ['git', '/usr/bin/git', 'git version 2.45.1'], ['ssh', '/usr/bin/ssh', 'OpenSSH_9.8p1'], ['tmux', '/opt/homebrew/bin/tmux', 'tmux 3.5a'], ['aws', '', ''], ['kubectl', '/opt/homebrew/bin/kubectl', 'Client v1.31.2'], ['node', '/opt/homebrew/bin/node', 'v22.11.0'], ['brew', '/opt/homebrew/bin/brew', 'Homebrew 4.4.6'], ['claude', '', ''], ['ttyd', '', '']]
      .map(([n, p, v]) => ({ n, path: p, src: p ? 'path' : '', env: '', v, optional: n === 'ttyd', own: ['git', 'kubectl', 'claude'].includes(n),
        for: { python3: 'Starting Jig', git: 'Tags, push, merge requests', ssh: 'SSH', tmux: 'SSH terminals that survive restarts', aws: 'Fetch Secrets, AWS SSO', kubectl: 'Pod logs from Argo CD', node: 'Argo sign-in window', brew: 'Installing the tools above', claude: 'Ask Claude on a host (SSH)', ttyd: 'Only with CAU_TERM=ttyd' }[n],
        inst: { python3: 'brew install python', git: 'xcode-select --install', ssh: 'Comes with macOS.', tmux: 'brew install tmux', aws: 'brew install awscli', kubectl: 'brew install kubectl', node: 'brew install node', brew: 'Get it from brew.sh', claude: 'npm install -g @anthropic-ai/claude-code', ttyd: 'brew install ttyd' }[n] })), v_cho: false },
    term_ttyd: false, rail_an: [],
    ws: { ds: [{ ma: 'w1', ten: 'EduAI', mau: 1, du_an: ['eduai'], cong_cu: ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'] }, { ma: 'w2', ten: 'CFM', mau: 2, du_an: ['classforme'], cong_cu: ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'] }],
      dang: { ma: 'w1', ten: 'EduAI', mau: 1, du_an: ['eduai'], cong_cu: ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'] }, toi_da: 20, ten_dai: 40, so_mau: 7, hong: false },
    du_an: { ma: 'eduai', ten: 'eduai-workshop-adlc' },
    du_an_ds: [{ ma: 'eduai', ten: 'eduai-workshop-adlc', mau: 1, so_repo: 18, envs: ENVS, co_san: false, nhom: 'aehtechx/agentic-development/eduai/eduai-workshop-adlc', tag: 'eduai', doi_chieu: true },
      { ma: 'classforme', ten: 'classforme', mau: 2, so_repo: 9, envs: ['SIT', 'UAT', 'PREPROD', 'PROD'], co_san: true, nhom: 'classforme', tag: 'cfm', doi_chieu: true }],
    aws_profiles: ['eduai-sit', 'eduai-pt', 'eduai-uat', 'eduai-preprod', 'cfm-sit', 'cfm-prod'], aws_env: {},
    xuat: { co_noi: true, bat: false, du_an: ['eduai'], tep: '/Users/lan/cfm-bmv/web-client/devops/devops.json', luc: null }, themes: [{ id: 'midnight', name: 'Midnight' }], lien_ket: {},
  };
  return { ...base, ...over };
}

// ── Cửa sổ giả cho màn Jig: window, localStorage, fetch tới cầu giả ──
function jigWindow() {
  const nghe = {}, kho = {}, doc = taoDom({ tuTao: false });
  doc.readyState = 'complete'; doc.hidden = false;
  const view = doc.createElement('main'); view.className = 'view'; view.id = 'view'; doc.body.append(view);
  const w = {
    document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
    dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); }, removeItem: (k) => { delete kho[k]; } }, sessionStorage: { removeItem() {} },
    innerWidth: 1180, innerHeight: 760, location: { hash: '#setup', reload() {} }, history: { replaceState: (a, b, h) => { w.location.hash = h; } }, navigator: { clipboard: { writeText: async () => {} } }, console: { error() {} },
    JIG_ENVS: ENVS, nghe, kho, calls: [], routes: {},
  };
  w.top = w;
  globalThis.Event = class { constructor(t) { this.type = t; } };
  w.fetch = async (u, o = {}) => {
    const m = (o.method || 'GET') + ' ' + String(u).split('?')[0], body = o.body ? JSON.parse(o.body) : null;
    w.calls.push({ m, body, headers: o.headers || {} });
    const f = w.routes[m];
    const r = typeof f === 'function' ? await f(body) : f !== undefined ? f : { loi: 'no route ' + m };
    return { json: async () => JSON.parse(JSON.stringify(r)) };
  };
  return w;
}

let JIGM = null, nap = 0;
// Dựng (lại) màn Jig: module setup.js mới mỗi lần (trạng thái của màn sạch), ui/jig.js dùng chung một bản
async function mountJig(m = fx(), { hash = '#setup', routes = {}, keep = false } = {}) {
  const w = globalThis.window && globalThis.window.__jigSetup ? globalThis.window : Object.assign(jigWindow(), { __jigSetup: true });
  if (!keep) for (const k of Object.keys(w.kho)) if (k !== 'jig-giao-dien') w.localStorage.removeItem(k); // tab nhớ, nháp của lần dựng trước không lẫn sang test sau
  globalThis.window = w; globalThis.document = w.document; globalThis.fetch = w.fetch; globalThis.localStorage = w.localStorage;
  w.location.hash = hash; w.calls.length = 0;
  w.routes = { 'GET /setup/m': () => m, 'POST /setup/kiem-het': () => m, ...routes };
  if (!JIGM) JIGM = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
  const src = fs.readFileSync(path.join(G, 'man/setup/trang/setup.js'), 'utf8').replace("from '/ui/jig.js'", `from ${JSON.stringify(pathToFileURL(path.join(G, 'ui/jig.js')).href)}`);
  const f = path.join(os.tmpdir(), `jig-setup-${process.pid}-${++nap}.mjs`);
  fs.writeFileSync(f, src);
  try { await import(pathToFileURL(f).href); } finally { fs.rmSync(f, { force: true }); }
  await ngat(10);
  return { w, doc: w.document, root: w.document.querySelector('#view'), JIG: JIGM.JIG };
}

// ── Prototype trên DOM giả: app.js, icons-brand.js, data.js, screens/setup.js trong một vm ──
function mountProto({ tab = 'general', ws = 'eduai', store = {} } = {}) {
  const doc = taoDom({ tuTao: false }); doc.readyState = 'complete';
  const view = doc.createElement('main'); view.className = 'view'; view.id = 'view'; doc.body.append(view);
  const kho = Object.fromEntries(Object.entries({ ws, ...store }).map(([k, v]) => ['jigp-' + k, JSON.stringify(v)]));
  const ctx = { document: doc, console, setTimeout, clearTimeout, Promise, JSON, Math, Date, Object, Array, String, Number, Set, Map, RegExp, Error,
    localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, location: { hash: '#setup/' + tab }, history: { replaceState() {} },
    addEventListener() {}, dispatchEvent() {}, requestAnimationFrame() {}, ResizeObserver: class { observe() {} }, CustomEvent: class {} };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['icons-brand.js', 'data.js', 'app.js', 'screens/setup.js']) vm.runInContext(fs.readFileSync(path.join(PROTO, f), 'utf8'), ctx, { filename: f });
  const host = doc.createElement('div'); view.append(host);
  const w = ctx.MOCK.workspaces.find((x) => x.id === ws);
  ctx.JIG.screens.setup.render(host, { ws: w });
  return { ctx, doc, root: view };
}

// ── Phép dò tĩnh như tests/proto/probe.js (P1 anatomy, P2 nhãn) nhưng không có layout: ẩn = thuộc tính hidden, hay huy hiệu rỗng không dirty ──
const STATE_CLS = /^(on|sel|dang|flash|out|held|busy|open|ch-bump|stagger-child|s-[a-z]+|st-dirty|st-touched|st-shake|st-pulse-ok|st-c-(ok|err|idle|run)|live|off|miss|warn|dirty)$/;
const hid = (el) => el.hidden || el.hasAttribute('hidden') || (el.classList.contains('st-nav-badge') && !el.classList.contains('dirty') && !el.textContent.trim()) || /^(SCRIPT|STYLE|TEMPLATE|svg|OPTION)$/i.test(el.tagName);
const keyOf = (el) => { const cls = [...el.classList.ds].filter((c) => !STATE_CLS.test(c)).sort(); const id = el.getAttribute('data-id'); return el.tagName.toLowerCase() + (cls.length ? '.' + cls.join('.') : '') + (id ? `[data-id=${id}]` : ''); };
function anatomy(root, p = '', d = 0) {
  const rows = []; let prev = null;
  for (const el of root.children) {
    if (!(el instanceof Phan) || hid(el)) continue;
    if (!el.classList.ds.length && !el.hasAttribute('data-id')) { rows.push(...anatomy(el, p, d)); continue; }
    const k = keyOf(el);
    if (prev && prev.k === k) { prev.n++; continue; }
    const row = { p: p + '>' + k, k, n: 1 }; rows.push(row); prev = row;
    if (d < 9) rows.push(...anatomy(el, p + '>' + k, d + 1));
  }
  return rows;
}
function labels(root) {
  const set = new Set();
  const walk = (el) => {
    if (!(el instanceof Phan) || hid(el)) return;
    for (const a of ['placeholder', 'data-tip', 'aria-label', 'title']) { const v = el.getAttribute(a); if (v && v.trim()) set.add(v.trim()); }
    for (const n of el.children) if (!(n instanceof Phan) && n.textContent.trim()) set.add(n.textContent.replace(/\s+/g, ' ').trim()); else walk(n);
  };
  walk(root);
  return [...set];
}
const iconsOf = (root) => {
  const out = [];
  const walk = (el, host) => { if (!(el instanceof Phan) || el.hidden) return; const h = el.hasAttribute('data-tip') || el.hasAttribute('aria-label') || /^(BUTTON|A)$/.test(el.tagName) || el.classList.contains('badge') ? el : host;
    if (el.tagName === 'SVG') { const p = el.querySelector('path[fill]'); out.push(`${p ? 'brand:' + (p.getAttribute('d') || '').slice(0, 20) : (el.innerHTML || '').replace(/\s+/g, ' ').slice(0, 40)}@${h ? keyOf(h) : ''}`); return; }
    for (const c of el.children) walk(c, h); };
  walk(root, null);
  return out;
};
module.exports = { G, PROTO, fx, paFx, ENVS, fire, click, ngat, mountJig, mountProto, anatomy, labels, iconsOf, keyOf, suKien };

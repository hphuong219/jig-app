// man/setup/trang/setup.js — màn Setup Midnight (FR-209 đến FR-213). Khung render là prototype/screens/setup.js (sha 2fcb2d2415366c25): cùng lớp, data-*,
// nhãn, thứ tự. MOCK và JIG.sleep thay bằng cầu (/setup/m, /setup/luu, /setup/ep/thu, /setup/ket-noi/*, /setup/kiem-het, /setup/cong-cu/*);
// phần mô phỏng bỏ (L3). Tính năng 1.22 prototype không vẽ giữ trong component của prototype (L2, L5, Q-M4), mỗi chỗ ghi mã §9.
// Giao diện (Appearance) ghi jig-giao-dien như 1.22 (shell, SSH, API, app Mac đọc), không qua Save. Chỉ thêm JIG.setup.
import { JIG, esc, icon, brandTheo } from '/ui/jig.js';
// Theme Frost: logo hãng trong Setup thành icon nét đơn sắc như zip (brandTheo); data-st-br để vẽ lại tại chỗ khi đổi theme (không dựng lại tab)
const brand = (n, s = 22, o) => String(brandTheo(n, s, o)).replace(/^<(svg|span)/, `<$1 data-st-br="${n}:${s}${o && o.mono ? ':m' : ''}"`);
const logoLai = () => document.querySelectorAll('[data-st-br]').forEach((x) => { const [n, s, m] = x.dataset.stBr.split(':'); x.outerHTML = brand(n, Number(s), m ? { mono: true } : undefined); });

const W_ = window;
const LS = (() => { try { return W_.localStorage; } catch { return null; } })();
const ENV_ORDER = ['DEV', 'SIT', 'PT', 'QA', 'UAT', 'STAGING', 'PREPROD', 'PROD'];
const RAIL = ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'];
const RAIL_NAME = { cho: 'Waiting', jenkins: 'Jenkins', git: 'GitLab', argo: 'Argo CD', secret: 'Secrets', ssh: 'SSH', api: 'API' };
const RAIL_ICO = { cho: () => icon('hourglass'), jenkins: () => brand('jenkins', 18), git: () => brand('gitlab', 18), argo: () => brand('argo', 18), secret: () => brand('amazonaws', 18), ssh: () => icon('terminal'), api: () => brand('postman', 18) };

// ── Giao diện: jig-giao-dien của 1.22 (ui/chung.js gdSua) + motion (FR-170). Ghi thẳng để motion không bị gdSua bỏ ──
const GD = 'jig-giao-dien';
const SIZE = { sm: 90, md: 100, lg: 110, xl: 125 }; // M-ST13: Extra large (125 %) của 1.22 ở cuối
const FONT_PROTO = [['JetBrains Mono', 'JetBrains Mono'], ['System', 'SF Mono'], ['Menlo', 'Menlo'], ['Fira Code', 'Fira Code']]; // giá trị 1.22 · nhãn prototype
const FONT_122 = ['Monaco', 'Courier New', 'Source Code Pro', 'Cascadia Code', 'Hack', 'IBM Plex Mono']; // FR-212: font 1.22 có trên máy, sau bốn font của prototype
const TERM_DEF = { font: 'Menlo', tco: 13 };
const lookRaw = () => { try { const k = JSON.parse(LS.getItem(GD) || '{}'); return k && typeof k === 'object' ? k : {}; } catch { return {}; } };
const look = () => {
  const k = lookRaw();
  const co = Object.entries(SIZE).find(([, v]) => v === k.co);
  return { size: co ? co[0] : 'md', railSide: k.rail_ben === 'phai' ? 'right' : 'left', sideSide: k.ben === 'phai' ? 'right' : 'left', motion: k.motion === 'calm' ? 'calm' : 'full',
    termFont: typeof k.font === 'string' ? k.font : TERM_DEF.font, termSize: Number.isInteger(k.tco) ? k.tco : TERM_DEF.tco, thu_tu: Array.isArray(k.thu_tu) ? k.thu_tu.filter((x, i, l) => RAIL.includes(x) && l.indexOf(x) === i) : [] };
};
const hasApp = () => { try { return !!(W_.webkit && W_.webkit.messageHandlers && W_.webkit.messageHandlers.giaoDien); } catch { return false; } };
function lookSet(patch) {
  const k = { ...lookRaw(), ...patch };
  try { LS.setItem(GD, JSON.stringify(k)); } catch { JIG.toast('Could not save: this window does not allow storage.', 'err'); return; }
  if ('co' in patch || 'theme' in patch) try { W_.webkit.messageHandlers.giaoDien.postMessage({ theme: k.theme || 'auto', co: k.co || 100 }); } catch { /* ngoài app */ }
  try { W_.dispatchEvent(new Event('jig-gd')); } catch { /* DOM giả */ }
  document.body.classList.toggle('st-calm', k.motion === 'calm');
}
const themeNow = () => { const t = lookRaw().ten_theme; return typeof t === 'string' && /^[a-z0-9-]{1,40}$/.test(t) && M && M.themes.some((x) => x.id === t) ? t : 'midnight'; };
const railOrder = () => { const t = look().thu_tu.slice(); RAIL.forEach((m, i) => { if (t.includes(m)) return; let j = -1; for (let x = i - 1; x >= 0 && j < 0; x--) j = t.indexOf(RAIL[x]); t.splice(j + 1, 0, m); }); return t; };

// Tab: id, nhãn, icon, mô tả ngắn (prototype S:49-57)
const TABS = [
  { id: 'general', label: 'General', ico: 'user', sub: 'Profile and organization' },
  { id: 'workspaces', label: 'Workspaces', ico: 'folder', sub: 'Projects and AWS envs' },
  { id: 'connections', label: 'Connections', ico: 'link', sub: 'GitLab, Jenkins, Argo, AWS' },
  { id: 'security', label: 'Security', ico: 'lock', sub: 'Code and PROD idle' },
  { id: 'appearance', label: 'Appearance', ico: 'palette', sub: 'Theme, size, layout' },
  { id: 'tools', label: 'Tools', ico: 'tool', sub: 'Programs on this Mac' },
  { id: 'sharing', label: 'Sharing', ico: 'share', sub: 'DevOps page' },
];
const TOOL_ICO = { python3: () => icon('box'), git: () => brand('gitlab', 18, { mono: true }), ssh: () => icon('terminal'), tmux: () => icon('log'), aws: () => brand('amazonaws', 18), kubectl: () => brand('kubernetes', 18), node: () => icon('box'), brew: () => icon('download'), claude: () => icon('sparkle'), ttyd: () => icon('globe') };
const AG_CHO = { chrome: 'Sign in on the Chrome tab Jig opened. macOS may ask to let Jig read Chrome Safe Storage.', 'cua-so': 'Sign in in the Argo window Jig opened.', cau: 'Sign in on the tab just opened in your browser.' };

// ── Trạng thái: M (ảnh của cầu), saved (suy từ M), draft (đang sửa, sống qua đổi tab, mất khi tải lại) ──
let M = null, root = null, tab = 'general', W = null, CTX = null, loadErr = '';
const S = { saved: {}, draft: {} };
const EPT = {}; // kết quả Test của từng ô endpoint
const busy = {}; // đơn vị kết nối đang Test
const typed = {}; // ô token đang gõ, theo đơn vị: {t, user, err}. Chỉ trong bộ nhớ của trang, không vào HTML; lưu được thì bỏ (M-ST16)
let toolBusy = false, verTry = 0, poll = 0, argoWait = 0, argoVia = 'cau'; // argoVia: lối vừa bấm (app mở tab Chrome hay cầu mở trình duyệt), cho câu chờ trước khi app báo cầu (AC-127)
const val = (k) => (k in S.draft ? S.draft[k] : S.saved[k]);
const dirtyKeys = (t) => Object.keys(S.draft).filter((k) => k.startsWith(t + '.') && S.draft[k] !== S.saved[k]);
const tabs = () => TABS.filter((t) => t.id !== 'sharing' || (M && (M.xuat.co_noi || M.xuat.bat))); // M-ST11: ẩn khi máy không có trang DevOps
const envSort = (a) => [...new Set(a)].sort((x, y) => (ENV_ORDER.indexOf(x) + 99) % 108 - (ENV_ORDER.indexOf(y) + 99) % 108);

function wsNow() {
  const d = (M.ws && M.ws.dang) || { ma: '', ten: 'All projects', du_an: M.du_an_ds.map((p) => p.ma) };
  const ps = M.du_an_ds.filter((p) => (d.du_an || []).includes(p.ma));
  const envs = envSort(ps.flatMap((p) => p.envs || []).map((e) => String(e).toUpperCase()));
  return { id: d.ma || 'all', ma: d.ma || '', name: d.ten || 'All projects', mau: d.mau || 0, projects: ps, envs: envs.length ? envs : CTX.envs, du_an: d.du_an || [] };
}
// D-80 (FR-245, AC-417, AC-419): Project không còn cờ PROD; PROD theo nguồn. Phần PROD của thẻ Jenkins, Argo theo URL PROD ở General
// (counted, off), không theo «workspace có PROD». Hàng profile AWS PROD luôn có (mapEnvs, form workspace).
// Env không Project nào khai thì không đoán profile theo tag (tài khoản PROD thường không mang tag, như aeh-prod-saas của ClassForMe).
const awsMap = () => (M.aws_env || {})[W.id] || {};
const mapEnvs = () => (W.envs.includes('PROD') ? W.envs : [...W.envs, 'PROD']);
const declares = (projects, e) => projects.some((p) => (p.envs || []).some((x) => String(x).toUpperCase() === e));
const awsGuess = (e, projects = W.projects) => { if (!declares(projects, e)) return ''; const ps = M.aws_profiles; for (const p of projects) { const g = `${p.tag}-${e.toLowerCase()}`; if (ps.includes(g)) return g; } return ''; };
const awsOf = (e) => { const m = awsMap(); return e in m ? m[e] : awsGuess(e); };
function savedFrom() {
  const s = { 'general.name': M.ten, 'general.org': M.to_chuc, 'general.ep.preprod': M.preprod };
  for (const [k, a] of Object.entries(M.addr)) s[k] = a.url;
  for (const e of mapEnvs()) s[`workspaces.${W.id}.${e}`] = awsOf(e);
  for (const t of RAIL) s['tools.rail.' + t] = !M.rail_an.includes(t);
  s['security.idle'] = !!M.idle.on; s['security.idleMin'] = String(M.idle.min); s['security.remember'] = String(M.code.remember);
  s['sharing.on'] = !!M.xuat.bat; for (const p of M.du_an_ds) s['sharing.p.' + p.ma] = M.xuat.du_an.includes(p.ma);
  return s;
}
function take(m) { if (!m || m.loi || !m.conn) return false; M = m; W = wsNow(); S.saved = savedFrom(); paTick(); return true; }
async function load() { const m = await JIG.get('/setup/m'); if (!take(m)) { loadErr = (m && m.loi) || 'Jig cannot be reached.'; return false; } loadErr = ''; return true; }
// AC-456: vòng chờ chỉ đọc /setup/cho (dang, bao, loi của AWS, Argo, Argo PROD và v_cho; cầu không đọc Keychain) rồi vá vào M; hết chờ mới load() một lần
async function peek() {
  const c = await JIG.get('/setup/cho');
  if (!M || !c || c.loi || !c.aws || !c.argo) return false;
  Object.assign(M.conn.aws, c.aws); Object.assign(M.conn.argo.np, c.argo.np); Object.assign(M.conn.argo.prod, c.argo.prod); M.tools.v_cho = !!c.v_cho;
  return true;
}

// Công cụ trên rail (FR-213): công tắc toàn cục, nguồn chính của rail (thay vai). Shell đọc qua top.jigRailAn và jig-m-rail-an (storage)
function applyRail() {
  const an = RAIL.filter((t) => S.saved['tools.rail.' + t] === false);
  JIG.store.set('rail-an', an);
  try { if (W_.top && typeof W_.top.jigRailAn === 'function') W_.top.jigRailAn(an); } catch { /* ngoài shell */ }
}

// ── Khung ──
async function render(el, ctx) {
  root = el; CTX = ctx;
  const sub = JIG.sub(), pn = prodOf(sub);
  tab = pn ? 'connections' : TABS.some((t) => t.id === sub) ? sub : JIG.store.get('setup-tab', 'general');
  el.innerHTML = JIG.pageHead({
    iconName: 'gear', title: 'Setup', sub: 'Everything Jig needs on this Mac. Tokens stay in the macOS Keychain.',
    actions: `<span class="st-health" data-health></span><button class="btn" data-checkall>${icon('refresh')}Check everything</button>`,
  }) + `<div class="st-wrap"><nav class="st-nav" role="tablist" aria-orientation="vertical" aria-label="Setup sections"><span class="st-nav-ink"></span></nav><section class="st-body" role="tabpanel"><div class="st-pane"><div class="st-stack">${[0, 1].map(() => '<div class="card st-card"><div class="st-card-body"><div class="skel" style="width:30%"></div><div class="skel" style="width:70%"></div><div class="skel" style="width:55%"></div></div></div>').join('')}</div></div></section></div>`;
  el.querySelector('.st-nav').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); });
  el.querySelector('.st-nav').addEventListener('keydown', (e) => {
    const ids = tabs().map((t) => t.id), i = ids.indexOf(tab), j = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: ids.length - 1 }[e.key];
    if (j == null) return; e.preventDefault(); go(ids[(j + ids.length) % ids.length]); el.querySelector(`[data-tab="${tab}"]`)?.focus();
  });
  el.querySelector('[data-checkall]').onclick = checkAll;
  // Ô nhập data-k của mọi tab: một lần trên .st-body (pane vẽ lại nhiều lần, không gắn thêm)
  const body = el.querySelector('.st-body');
  body.addEventListener('input', (e) => {
    const i = e.target.closest('[data-k]'); if (!i) return;
    S.draft[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value;
    refreshDirty(); i.closest('.st-field,label')?.classList.add('st-touched');
  });
  body.addEventListener('change', (e) => { const i = e.target.closest('select[data-k]'); if (i) { S.draft[i.dataset.k] = i.value; refreshDirty(); } });
  if (W_.ResizeObserver) new W_.ResizeObserver(moveInk).observe(el.querySelector('.st-nav'));
  try { W_.top.addEventListener('hashchange', onHash); } catch { W_.addEventListener('hashchange', onHash); }
  W_.addEventListener('jig-theme', (e) => { if (tab === 'appearance' && root && root.isConnected) themeMark(root.querySelector('.st-body'), e && e.detail); logoLai(); }); // đổi ở Bảng lệnh, cửa sổ khác
  if (!(await load())) { paneError(); return; }
  ready();
  if (pn) focusProd(pn); // AC-365: #setup/prod-<nguon> lúc mở Setup
}
function ready() {
  if (!tabs().some((t) => t.id === tab)) tab = 'general';
  drawNav(); draw(); applyRail();
  JIG.setup.ready = true;
  const cho = document.documentElement.dataset.setupCho;
  if (cho) { delete document.documentElement.dataset.setupCho; try { const [f, x] = JSON.parse(cho); JIG.setup[f]?.(x); } catch { /* bỏ */ } }
  // Mở Setup: kiểm đơn vị đã quá 5 phút như chỉ báo Connections (1.22 kiểm GitLab, Jenkins khi mở); không chặn trang
  JIG.post('/setup/kiem-het', { nhe: true }).then((m) => { if (take(m)) { badges(); if (tab === 'connections' && !Object.keys(busy).length) redrawConns(); } });
  tick();
}
function paneError() {
  const body = root.querySelector('.st-body');
  body.innerHTML = `<div class="st-pane"><div class="card card-pad"><div class="callout err">${icon('alert')}<span><b>Setup could not read this Mac.</b> ${esc(loadErr)}</span></div><div style="margin-top:var(--s-5)"><button class="btn" data-reload>${icon('refresh')}Try again</button></div></div></div>`;
  body.querySelector('[data-reload]').onclick = async () => { if (await load()) ready(); else paneError(); };
}
function drawNav() {
  const nav = root.querySelector('.st-nav');
  nav.innerHTML = '<span class="st-nav-ink"></span>' + tabs().map((t) => `<button role="tab" data-tab="${t.id}" aria-selected="${t.id === tab}"><span class="st-nav-ico">${icon(t.ico)}</span><span class="st-nav-txt"><b>${t.label}</b><small>${t.sub}</small></span><span class="st-nav-badge" data-badge="${t.id}"></span></button>`).join('');
}

function go(id) {
  if (id === tab || !tabs().some((t) => t.id === id)) return;
  tab = id; JIG.store.set('setup-tab', id);
  JIG.setSub(id);
  root.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
  draw();
}
// Bảng lệnh (⌘⇧P) mở #setup/appearance khi đang ở Setup: shell không dựng lại màn, nên tự nghe hash của cửa sổ trên
// AC-365: #setup/prod-<nguon> tới dòng của hộp PROD access, kể cả khi đang đứng ở Connections (go bỏ qua tab đang mở nên focusProd gọi riêng)
function onHash() { if (!root || !root.isConnected) return; let h = ''; try { h = W_.top.location.hash; } catch { h = W_.location.hash; } if (!/^#setup\//.test(h)) return; const s = JIG.sub(), n = prodOf(s); if (n) { go('connections'); if (M) focusProd(n); } else go(s); }

function moveInk() {
  const on = root?.querySelector('.st-nav [aria-selected=true]'), ink = root?.querySelector('.st-nav-ink');
  if (on && ink) { ink.style.top = on.offsetTop + 'px'; ink.style.height = on.offsetHeight + 'px'; }
}

function draw() {
  const body = root.querySelector('.st-body');
  body.innerHTML = `<div class="st-pane">${PANES[tab]()}</div>${saveBar()}`;
  wire(body); moveInk(); refreshDirty();
  body.scrollTop = 0;
}

const saveBar = () => `<div class="st-savebar" data-savebar hidden><span class="dot warn"></span><span data-dcount>Unsaved changes</span><span class="grow"></span><button class="btn ghost" data-revert>Revert</button><button class="btn primary" data-save>${icon('check')}Save changes</button></div>`;

// Gắn sự kiện chung cho ô nhập data-k
function wire(body) {
  body.querySelectorAll('[data-k]').forEach((i) => {
    const k = i.dataset.k, v = val(k);
    if (i.type === 'checkbox') i.checked = !!v; else if (i.type === 'radio') i.checked = i.value === v; else i.value = v ?? '';
  });
  body.querySelector('[data-revert]').onclick = () => { dirtyKeys(tab).forEach((k) => delete S.draft[k]); draw(); JIG.toast('Changes reverted', 'info'); };
  body.querySelector('[data-save]').onclick = save;
  (WIRE[tab] || (() => {}))(body);
}

function refreshDirty() {
  const n = dirtyKeys(tab).length, bar = root.querySelector('[data-savebar]');
  if (bar) { bar.hidden = !n; bar.querySelector('[data-dcount]').textContent = n === 1 ? '1 unsaved change' : `${n} unsaved changes`; }
  root.querySelectorAll('.st-body [data-k]').forEach((i) => i.closest('.st-field,.st-railtool')?.classList.toggle('st-dirty', S.draft[i.dataset.k] !== undefined && S.draft[i.dataset.k] !== S.saved[i.dataset.k]));
  badges();
}

async function save() {
  const keys = dirtyKeys(tab), btn = root.querySelector('[data-save]');
  if (!keys.length) return;
  const badEp = keys.find((k) => k.startsWith('general.ep.') && k !== 'general.ep.preprod' && epErr(String(val(k)).trim()));
  if (badEp) { const i = root.querySelector(`[data-k="${badEp}"]`); i?.focus(); i?.closest('.st-ep-cell')?.classList.add('st-shake'); JIG.toast('Fix the address marked in red first.', 'err'); return; }
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Saving…';
  const r = await JIG.post('/setup/luu', { tab, gia_tri: Object.fromEntries(keys.map((k) => [k, S.draft[k]])) });
  btn.disabled = false; btn.innerHTML = icon('check') + 'Save changes';
  if (r.loi) { // Câu của cầu (luật 1.22, M-ST2) ở dưới đúng ô; ô khác giữ nguyên chữ đã gõ
    for (const [k, m] of Object.entries(r.hang || {})) {
      const i = root.querySelector(`[data-k="${k}"]`), cell = i && i.closest('.st-field');
      const er = cell && (cell.querySelector('[data-ep-err]') || cell.querySelector('small[role=alert]') || cell.appendChild(Object.assign(document.createElement('small'), { role: 'alert' })));
      if (er) { er.setAttribute('role', 'alert'); er.hidden = false; er.textContent = m; i.setAttribute('aria-invalid', 'true'); cell.classList.add('st-shake'); }
    }
    JIG.toast(esc(r.loi), 'err'); return;
  }
  keys.forEach((k) => delete S.draft[k]);
  take(r); applyRail();
  if (tab === 'workspaces' || tab === 'sharing' || tab === 'general') shellRead();
  draw(); JIG.toast(`Saved ${keys.length} change${keys.length > 1 ? 's' : ''}`);
  root.querySelectorAll('.st-pane .card').forEach((c) => c.classList.add('flash'));
}
// Địa chỉ, workspace đổi: shell đọc lại workspace, các màn nạp lại (1.22 napKhung)
function shellRead() { try { const t = W_.top; if (t && typeof t.jigWsLai === 'function') t.jigWsLai(); } catch { /* ngoài shell */ } }
function reloadTools(ds) { try { const t = W_.top; if (t && typeof t.jigNapLai === 'function') t.jigNapLai(ds); } catch { /* ngoài shell */ } }

// Đơn vị kết nối: GitLab, AWS là một; Jenkins, Argo CD là hai (NON-PROD, PROD). PROD chỉ tính khi workspace có PROD (prototype S:161-165).
const PART = { np: 'NON-PROD', prod: 'PROD' };
const CONN = [{ id: 'gitlab', name: 'GitLab', b: 'gitlab', tokenLabel: 'Personal access token' }, { id: 'jenkins', name: 'Jenkins', b: 'jenkins', tokenLabel: 'API token', user: true, parts: true },
  { id: 'argo', name: 'Argo CD', b: 'argo', tokenLabel: 'argocd.token', parts: true }, { id: 'aws', name: 'AWS', b: 'amazonaws', sso: true }];
const unitT = (id, k) => (k ? M.conn[id][k] : M.conn[id]);
const units = () => CONN.flatMap((c) => (c.parts ? ['np', 'prod'].map((k) => ({ c, k, t: unitT(c.id, k), url: S.saved[`general.ep.${c.id}.${k}`], counted: k === 'np' || !!S.saved[`general.ep.${c.id}.${k}`] })) : [{ c, t: unitT(c.id), url: unitT(c.id).url, counted: true }]));
const unitOk = (u) => !!u.t.ok && !!u.url;
// Lỗi của địa chỉ endpoint; rỗng là hợp lệ (Not set). Câu của prototype (S:167); luật 1.22 của cầu chạy thêm khi Save (M-ST2)
const epErr = (v) => (!v ? '' : /\s/.test(v) ? 'No spaces in an address.' : !/^https:\/\//.test(v) ? 'Use https:// at the start.' : !/^https:\/\/[^/\s]+\.[^/\s]+/.test(v) ? 'Add a host name, like https://jenkins.example.com' : '');
const toolsReq = () => M.tools.ds.filter((t) => !t.optional);

// Huy hiệu trên tab: chấm dirty, số kết nối lỗi, công cụ thiếu
function badges() {
  if (!root || !M) return;
  const bad = { connections: units().filter((u) => u.counted && !unitOk(u)).length, tools: toolsReq().filter((t) => !t.path).length };
  tabs().forEach((t) => {
    const b = root.querySelector(`[data-badge="${t.id}"]`); if (!b) return;
    const d = dirtyKeys(t.id).length;
    b.className = 'st-nav-badge' + (d ? ' dirty' : bad[t.id] ? ' warn' : '');
    b.textContent = d ? '' : bad[t.id] || '';
    b.title = d ? 'Unsaved changes' : bad[t.id] ? `${bad[t.id]} need attention` : '';
  });
  const us = units().filter((u) => u.counted), total = us.length + toolsReq().length, ready = us.filter(unitOk).length + toolsReq().filter((t) => t.path).length;
  const h = root.querySelector('[data-health]');
  h.innerHTML = `<span class="st-ring" style="--p:${Math.round((ready / total) * 100)}"></span><span><b>${ready}</b>/${total} ready</span>`;
}

// Check everything: kiểm lại thật mọi đơn vị có token và dò lại công cụ (FR-209), không chỉ đếm
async function checkAll() {
  const b = root.querySelector('[data-checkall]'); b.disabled = true; b.innerHTML = '<span class="spin"></span>Checking…';
  const m = await JIG.post('/setup/kiem-het', {});
  b.disabled = false; b.innerHTML = icon('refresh') + 'Check everything';
  if (!take(m)) { JIG.toast(esc((m && m.loi) || 'Jig cannot be reached.'), 'err'); return; }
  const badC = units().filter((u) => u.counted && !unitOk(u)).length, bad = badC + toolsReq().filter((t) => !t.path).length;
  JIG.toast(bad ? `${bad} item${bad > 1 ? 's' : ''} need attention` : 'Everything is ready', bad ? 'warn' : 'ok');
  if (badC && tab !== 'connections') go('connections'); else draw();
}

// ── Khối dựng dùng chung (prototype S:196-199) ──
const sec = (title, sub, inner, extra = '') => `<div class="card st-card stagger-child">${title ? `<div class="st-card-head"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>${extra}</div>` : ''}<div class="st-card-body">${inner}</div></div>`;
const field = (k, label, hint = '', attrs = '') => `<div class="st-field"><label for="f-${k}">${label}</label><input class="input" id="f-${k}" data-k="${k}" ${attrs}>${hint ? `<small>${hint}</small>` : ''}</div>`;
const toggle = (k, label, hint = '') => `<label class="st-toggle st-field"><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" class="switch" data-k="${k}"></label>`;
const segRadio = (name, opts, cur, off = '') => `<div class="st-seg" role="radiogroup"${off ? ` title="${esc(off)}"` : ''}>${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${v === cur ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${l}</span></label>`).join('')}</div>`;
const chip = (e) => `<span class="st-env" style="--c:${JIG.ENV_C[e] || 'var(--idle)'}">${esc(e)}</span>`;
const lockedBy = (a) => (a && a.var ? `Set by ${a.var}` : ''); // L2 (1.22): biến môi trường thắng ô của Setup

// Bảng Jenkins & Argo CD: 2 hàng công cụ × 2 cột NON-PROD | PROD
const EP = [['jenkins', 'Jenkins'], ['argo', 'Argo CD']];
const epCell = (id, k, n) => { const key = `general.ep.${id}.${k}`, a = M.addr[key]; return `<div class="st-ep-cell st-field" data-ep="${key}" role="cell"><input class="input mono" data-k="${key}" aria-label="${n} ${PART[k]} address" placeholder="https://${id === 'argo' ? 'argocd' : 'jenkins'}.${k === 'np' ? 'nonprod' : 'prod'}.example.com" spellcheck="false" autocomplete="off" ${a.var ? 'disabled' : ''}><div class="st-ep-act"><span class="st-ep-st" data-ep-st aria-live="polite"></span><span class="grow"></span><span data-tipw><button class="btn sm ghost" data-ep-test>${icon('activity')}Test</button></span><button class="btn sm ghost icon" data-ep-open data-tip="Open in browser" aria-label="Open ${n} ${PART[k]}">${icon('external')}</button></div><small class="st-ep-err" data-ep-err role="alert" hidden></small></div>`; };
const npEnvs = () => { const pp = val('general.ep.preprod') === 'prod'; return W.envs.filter((e) => e !== 'PROD' && !(pp && e === 'PREPROD')); };
const prEnvs = () => { const pp = val('general.ep.preprod') === 'prod'; return [...(pp && W.envs.includes('PREPROD') ? ['PREPROD'] : []), 'PROD']; }; // AC-419: địa chỉ PROD luôn dùng cho PROD
const epChips = () => `<div class="st-ep-use"><span class="st-ep-lab">NON-PROD address is used by</span>${npEnvs().map(chip).join('') || '<span class="faint">no env</span>'}</div><div class="st-ep-use"><span class="st-ep-lab">PROD address is used by</span>${prEnvs().map(chip).join('')}</div>`;
const epTable = () => `<div class="st-ep"><div class="st-ep-h">${brand('jenkins', 16)}${brand('argo', 16)}<b>Jenkins &amp; Argo CD endpoints</b><span class="faint st-small">One address for NON-PROD envs, one for PROD.</span></div>
    <div class="st-ep-grid" role="table" aria-label="Jenkins and Argo CD endpoints"><div class="st-ep-row st-ep-head" role="row"><span role="columnheader"></span><span role="columnheader" class="st-ep-col">NON-PROD <small>SIT, PT, UAT…</small></span><span role="columnheader" class="st-ep-col prod">PROD</span></div>
    ${EP.map(([id, n]) => `<div class="st-ep-row" role="row"><span class="st-ep-tool" role="rowheader">${brand(id, 20)}<b>${n}</b></span>${['np', 'prod'].map((k) => epCell(id, k, n)).join('')}</div>`).join('')}</div>
    <div class="st-ep-note"><div data-ep-chips>${epChips()}</div>${W.envs.includes('PREPROD') ? `<label class="st-ep-pp st-field">PREPROD uses<select class="select" data-k="general.ep.preprod" ${M.preprod_env ? 'disabled title="Set by JIG_PREPROD_USES"' : ''}><option value="np">NON-PROD</option><option value="prod">PROD</option></select></label>` : ''}</div></div>`;

// L2 (1.22): bản dựng thiếu skill; dòng đã chuyển thư mục dữ liệu (FR-140, chỉ máy từng có thư mục cũ)
const notes = () => (M.skill === false ? `<div class="callout err">${icon('alert')}<span>This build of Jig has no Jenkins, Argo or Secret tools. Install a release build.</span></div>` : '')
  + (M.chuyen ? `<div class="callout ${M.chuyen.ok ? '' : 'err'}">${icon(M.chuyen.ok ? 'info' : 'alert')}<span>${esc(M.chuyen.cau)}</span></div>` : '');
const wsColor = (n) => (n ? `var(--ws-${n})` : 'var(--surface-3)');
// Hàng workspace ghi nhóm GitLab của Project như prototype (S:223 {gitlabGroup}); Project chưa biết nhóm thì ghi tên
const projGroup = (ma) => { const p = M.du_an_ds.find((x) => x.ma === ma); return (p && (p.nhom || p.ten)) || ma; };
const wsEnvs = (w) => envSort(M.du_an_ds.filter((p) => (w.du_an || []).includes(p.ma)).flatMap((p) => (p.envs || []).map((e) => String(e).toUpperCase())));
const profilesOf = (ps) => { const tags = ps.map((p) => p.tag).filter(Boolean), mine = M.aws_profiles.filter((p) => tags.some((t) => p.startsWith(t))); return mine.length ? mine : M.aws_profiles; }; // M-ST10
const ALL_WS = () => ({ ma: '', ten: 'All projects', mau: 0, du_an: M.du_an_ds.map((p) => p.ma), cong_cu: [...RAIL] });
const envProfiles = () => W.envs.filter((e) => awsOf(e)).length;
const minText = (n) => `${+n} min`; // prototype S:234: «remembered for {n} min after you type it»
const agoText = (m) => (m == null ? '' : JIG.ago(m));
// L2, Q-M4: 1.22 có link tạo token GitLab (cai_dat.links). Chữ giữ nguyên của prototype, cả câu là link tới trang tạo token của GitLab đang dùng
// L2, Q-M4: link của 1.22 tới trang tạo API token và trang xem User ID của Jenkins (cụm của phần đang sửa). Chữ nhãn giữ nguyên của prototype
const jkLink = (url, path, label) => (/^https:\/\//.test(url || '') ? `<a href="${esc(url.replace(/\/+$/, '') + path)}" target="_blank" rel="noopener">${label}</a>` : label);
const glHint = () => { const t = 'Needs <code>api</code> scope. Create one in GitLab → Preferences → Access tokens.', u = M && M.lien_ket && M.lien_ket.gitlab; return /^https:\/\//.test(u || '') ? `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : t; };

const connsHtml = () => `<div class="st-conns stagger">${CONN.map((c, i) => connCard(c, i)).join('')}</div>`;
const PANES = {
  general: () => {
    const h = M.conn.gitlab.who, ag = M.addr['general.gitlab'], as = M.addr['general.sso'];
    return `<div class="st-stack stagger">` + notes() + sec('You', 'Shown in activity logs and on merge requests you approve.', `<div class="st-grid2">${field('general.name', 'Display name', '', 'maxlength="120" autocomplete="off"')}<div class="st-field"><label>GitLab handle</label><div class="st-ro">${h ? `<code>${esc(h)}</code><span class="badge ok">${icon('check')}from GitLab</span>` : `<code>—</code><span class="badge">${M.conn.gitlab.token ? 'Not checked yet' : 'No GitLab token yet'}</span>`}</div></div></div>`)
      + sec('Organization', 'Addresses every project of the organization uses. Workspaces may override them.',
        `${field('general.org', 'Organization name', '', 'maxlength="120" autocomplete="off"')}<div class="st-grid2">${field('general.gitlab', `${brand('gitlab', 14)} GitLab address`, esc(lockedBy(ag)), `spellcheck="false" ${ag.var ? 'disabled' : ''}`)}${field('general.sso', `${brand('amazonaws', 14)} AWS SSO start URL`, esc(lockedBy(as)), `spellcheck="false" ${as.var ? 'disabled' : ''}`)}</div>${epTable()}`,
        `<button class="btn sm" data-import>${icon('download')}Import from file…</button>`) + `</div>`;
  },

  workspaces: () => {
    const cur = (M.ws.dang && M.ws.dang.ma) || '';
    const rows = [...M.ws.ds, ...(cur && M.ws.ds.length ? [] : [{ ma: '', ten: 'All projects', mau: 0, du_an: M.du_an_ds.map((p) => p.ma) }])]; // All projects của 1.22: chỉ hiện khi đang dùng
    return `<div class="st-stack stagger">` + sec('Workspaces', 'A workspace groups projects that share tools and secrets. Switch from the rail.',
      `<div class="list st-ws">${rows.map((w, i) => `<div class="st-ws-row ${w.ma === cur ? 'on' : ''}" style="--i:${i}"><span class="st-ws-av" style="--ws:${wsColor(w.mau)}">${esc((w.ten || '?')[0])}</span><div class="grow"><b>${esc(w.ten)}</b> ${w.ma === cur ? '<span class="badge info">Current</span>' : ''}<div class="faint mono st-small">${esc((w.du_an || []).map(projGroup).join(', ') || '—')}</div></div><div class="st-envs">${wsEnvs(w).map(chip).join('')}</div><button class="btn sm ghost" data-ws-edit="${esc(w.ma)}" >Edit</button></div>`).join('')}</div>`,
      `<button class="btn sm" data-ws-add ${M.ws.ds.length >= M.ws.toi_da ? `disabled data-tip="Jig keeps up to ${M.ws.toi_da} workspaces"` : ''}>${icon('plus')}New workspace</button>`)
      + `</div>`;
  },

  connections: () => (paLast = prodBox()) + connsHtml(),

  security: () => {
    const cd = M.code;
    return `<div class="st-stack stagger">` + sec('Confirmation code', `You type this code in ${esc(cd.places)}. Jig stores only a hash.`, // M-ST12: câu từ confirm.CODE_PLACES
      `<div class="st-code"><span class="st-code-ico">${icon('key')}</span><div class="grow"><b>${cd.set ? 'Code is set' : 'No code yet'}</b><div class="faint st-small">${cd.set ? `Last changed ${esc(agoText(cd.changed))} · ` : ''}${+val('security.remember') ? `remembered for ${esc(minText(val('security.remember')))} after you type it` : 'asked every time'}</div></div><button class="btn" data-code-change>${cd.set ? 'Change code' : 'Set code'}</button><button class="btn ghost" data-code-forgot ${cd.set && hasReset() ? '' : `disabled data-tip="${cd.set ? 'Reset works in the Jig app' : 'No code to reset'}"`}>Forgot code</button><button class="btn ghost" id="ma-nho-quen" hidden>Forget code</button></div>
      <div id="ma-nho-cd" role="status"></div>
      <div class="st-field st-inline"><label for="f-security.remember">Remember the code for</label><select class="select" id="f-security.remember" data-k="security.remember"><option value="0">Ask every time</option><option value="5">5 min</option><option value="15">15 min</option><option value="60">1 hour</option></select></div>`)
      // AC-365 (FR-233): Jig không giữ phiên PROD, khối Production bỏ; trạng thái PROD ở hộp PROD access của Connections. Còn cờ về env thấp khi nghỉ (AC-393, cả Mac)
      + sec('PROD idle', 'PROD writes use your own PROD tokens. See PROD access in Connections.',
        `${toggle('security.idle', 'Return to the lowest env when idle on PROD', 'Leaves PROD after the time below without activity.')}
        <div class="st-field st-inline"><label for="f-security.idleMin">Idle time</label><select class="select" id="f-security.idleMin" data-k="security.idleMin"><option value="5">5 min</option><option value="15">15 min</option><option value="30">30 min</option></select></div>`) + `</div>`;
  },

  appearance: () => {
    const l = look(), off = hasApp() ? '' : 'Works in the Jig app';
    // FR-167, D-41, D-F6, D-L7: theme của app là tệp ui/theme/<id>.css. Chọn được khi có tệp VÀ lõi áp được theme cho mọi khung (JIG.setTheme); thiếu một
    // trong hai thì option «(Coming soon)» bị khoá (theme phái sinh storm, lunar thì không liệt kê).
    const fonts = [...FONT_PROTO, ...FONT_122.filter((f) => f === l.termFont || hasFont(f)).map((f) => [f, f])];
    if (!fonts.some(([v]) => v === l.termFont)) fonts.push([l.termFont, l.termFont + ' (not on this Mac)']);
    return `<div class="st-stack stagger">` + sec('Theme', 'Every color comes from one theme file. New themes drop in without touching any screen.',
      themeBox())
      + sec('Text and motion', 'Applies at once to the whole app.',
        `<div class="st-opt"><span><b>Text size</b><small>Scales every label and table.</small></span>${segRadio('size', [['sm', 'Small'], ['md', 'Default'], ['lg', 'Large'], ['xl', 'Extra large']], l.size, off)}</div>
          <div class="st-opt"><span><b>Motion</b><small>Calm keeps state changes, drops decorative movement.</small></span>${segRadio('motion', [['full', 'Full'], ['calm', 'Calm']], l.motion)}</div>
          <div class="st-preview"><span class="badge run"><span class="dot run"></span>Running</span><span class="tag">v1.9.2-a0daa5e</span><span>The quick brown fox approves build #412.</span></div>`)
      + sec('Layout', 'Where the tool rail and side panels sit.',
        `<div class="st-opt"><span><b>Rail side</b></span>${segRadio('railSide', [['left', 'Left'], ['right', 'Right']], l.railSide)}</div>
          <div class="st-opt"><span><b>Side panels</b><small>Lists in SSH and API.</small></span>${segRadio('sideSide', [['left', 'Left'], ['right', 'Right']], l.sideSide)}</div>`)
      + sec(`${icon('terminal')} Terminal`, 'Used by SSH terminals.',
        `<div class="st-grid2"><div class="st-field"><label for="st-tf">Font</label><select class="select" id="st-tf" data-look="termFont">${fonts.map(([v, n]) => `<option value="${esc(v)}" ${v === l.termFont ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div><div class="st-field"><label for="st-ts">Size</label><select class="select" id="st-ts" data-look="termSize">${termSizes(l.termSize).map((s) => `<option ${s === l.termSize ? 'selected' : ''} value="${s}">${s} px</option>`).join('')}</select></div></div>
          <pre class="st-term" style="font-family:${esc(termFamily(l.termFont))};font-size:${l.termSize}px"><span class="ok">khoalv@sit-app-01</span>:<span class="info">~/eduai</span>$ tail -f logs/bff-workshop.log<br><span class="faint">10:42:07</span> INFO  GET /health 200 3ms<span class="st-cur"></span></pre>`, `<button class="btn sm ghost" data-look-reset>Reset to default</button>`) + `</div>`;
  },

  tools: () => `<div class="st-stack stagger">` + sec('Tools on this Mac', 'Jig looks for these programs on start. Missing ones only turn off the feature that needs them.',
    `<div class="list st-tools"><div class="row head st-tool-row"><span></span><span>Program</span><span>Path</span><span>Used for</span><span></span></div>${M.tools.ds.map((t, i) => toolRow(t, i)).join('')}</div>`,
    `<button class="btn sm" data-tool-scan>${icon('refresh')}Scan again</button>`)
    + sec('Tools on the rail', 'Choose which tools show on the rail. Setup is always there.',
      `<div class="st-railtools">${railOrder().map((id) => `<label class="st-railtool" draggable="true" data-rail="${id}">${RAIL_ICO[id]()}<span>${RAIL_NAME[id]}</span><input type="checkbox" class="switch" data-k="tools.rail.${id}" aria-label="Show ${RAIL_NAME[id]} on the rail"></label>`).join('')}</div>`) + `</div>`,

  sharing: () => {
    const x = M.xuat, sot = x.sot || [], wsOf = (ma) => M.ws.ds.filter((w) => w.du_an.includes(ma)).map((w) => w.ten).join(', ');
    return `<div class="st-stack stagger">` + sec('Share with the DevOps page', 'This Mac has the factory-agent DevOps page. When sharing is on, Jig writes secret names, field names and counts of the ticked projects after each Fetch or Save.',
      `<div class="callout"><span>${icon('alert')}</span><span>That page has no sign-in: anyone on the network can read these <b>names</b>. Secret <b>values</b> are never shared.</span></div>
      ${toggle('sharing.on', 'Share secret names with the DevOps page', `Writes to <code>${esc(x.tep)}</code>`)}
      <div class="st-share-list" data-share-list><div class="st-mini-h">Projects to share</div>${M.du_an_ds.map((p) => `<label class="st-share"><input type="checkbox" class="check" data-k="sharing.p.${esc(p.ma)}"><span class="dot" style="background:${wsColor(p.mau)}"></span><b>${esc(p.ten)}</b><span class="faint">${esc(wsOf(p.ma))}</span></label>`).join('')}</div>
      <div class="st-share-last faint st-small">${icon('clock')} Last written: ${x.luc == null ? 'never' : esc(JIG.ago(x.luc))}</div>${sot.length ? `
      <div class="callout err" data-share-left><span>${icon('alert')}</span><span>Secret names you stopped sharing may still be in ${sot.map((f) => `<code>${esc(f)}</code>`).join(', ')}. ${x.bat ? 'Jig tries again after each Fetch or Save. You can also delete it yourself.' : 'Try to remove it again, or delete it yourself.'}</span></div>` : ''}`, // AC-777
      x.bat || sot.length ? `<button class="btn sm ghost" data-share-off>${x.bat ? 'Turn off and remove the file' : 'Remove the file'}</button>` : '') + `</div>`;
  },
};
// ── Theme (PRD theme Frost 2026-12-14: D-F2, D-F6, M-ST19; PRD theme Storm 2026-12-15: D-S2, AC-655, M-ST20; PRD theme Lunar 2026-12-23: D-L7). Tên, mô tả từ
// cầu (_themes của man/setup/cau/midnight.py), dự phòng khi cầu cũ. THEME_ORDER: thứ tự trong ô chọn; hai theme đầu luôn có (thiếu tệp thì Coming soon), theme
// phái sinh của frost (storm, lunar) chỉ có khi cầu liệt kê ui/theme/<id>.css. Theme lạ xếp sau, lọc theo THEME_ORDER (theo THEME_CARD mà quên thứ tự thì theme mất) ──
const THEME_ORDER = ['midnight', 'frost', 'storm', 'lunar'];
const THEME_CARD = { midnight: { name: 'Midnight', sub: 'Pure black, indigo glow' }, frost: { name: 'Frost', sub: 'Obsidian winter, snowfall' }, storm: { name: 'Storm', sub: 'Obsidian rain, distant lightning' },
  lunar: { name: 'Lunar New Year', sub: 'Obsidian Tết, peach blossom and fireworks' } };
function themeCards() {
  const cur = themeNow(), can = (id) => id === 'midnight' || (typeof JIG.setTheme === 'function' && M.themes.some((t) => t.id === id));
  const has = (id) => M.themes.some((t) => t.id === id), ids = [...THEME_ORDER.filter((id, i) => i < 2 || has(id)), ...M.themes.map((t) => t.id).filter((id) => !THEME_ORDER.includes(id))];
  return ids.map((id) => { const m = M.themes.find((t) => t.id === id) || {}, d = THEME_CARD[id] || {}; return { id, name: m.name || d.name || id, sub: m.sub || d.sub || `ui/theme/${id}.css`, on: id === cur, soon: !can(id) }; });
}
const themeCur = () => { const ds = themeCards(); return ds.find((t) => t.on) || ds[0]; };
// D-L7: một ô chọn, xem trước bên cạnh, dưới ô chọn chỉ là tuỳ chọn của theme đang dùng (thay hàng khoá «Frost theme only» của D-S17). Thêm theme: thêm một
// dòng ở THEME_ORDER, THEME_CARD, và nếu có tuỳ chọn thì ở THEME_OPTS, nếu có nét trang trí thì ở PV_LOP; bố cục không đổi.
const themeBox = () => {
  const t = themeCur(), opts = themeOpts(t);
  return `<div class="st-look"><div class="st-field st-look-pick"><label for="st-theme">Active theme</label><select class="select" id="st-theme" data-theme-select aria-describedby="st-theme-sub">${themeCards().map((x) => `<option value="${esc(x.id)}" ${x.on ? 'selected' : ''} ${x.soon ? 'disabled' : ''}>${esc(x.name)}${x.soon ? ' (Coming soon)' : ''}</option>`).join('')}</select><small id="st-theme-sub" data-theme-sub>${esc(t.sub)}</small></div>
    <div class="st-look-view" data-theme-view>${themePrev(t.id)}</div>
    <div class="st-look-opts" data-theme-opts="${esc(t.id)}" ${opts ? '' : 'hidden'}>${opts}</div></div>`;
};
// Công tắc của một hàng tuỳ chọn: tip có chữ thì khoá (chỉ khoá phụ thuộc trong cùng theme). Lớp hàng không trùng lớp mà ui/theme/*.css nhắm tới (.st-mua, .st-set, .tet-*)
const optRow = (cls, row, key, name, small, on, tip = '') => `<label class="st-opt ${cls}" ${row}><span><b>${name}</b><small>${small}</small></span><span data-tipw ${tip ? `data-tip="${tip}"` : ''}><input type="checkbox" class="switch" ${key} aria-label="${name}" ${on ? 'checked' : ''} ${tip ? 'disabled' : ''}></span></label>`;
const THEME_OPTS = { frost: () => snowRow() + dongRow(), storm: () => rainRow() + setRow() + gapRow(), lunar: () => tetRows() + nghiBox() };
const themeOpts = (t) => (THEME_OPTS[t.id] ? `<div class="st-mini-h">${esc(t.name)} options</div>${THEME_OPTS[t.id]()}` : '');
// Frost. D-F2: khoá snow (mặc định bật) trong jig-giao-dien, shell đọc qua sự kiện jig-theme của ui/theme-dau.js. Calm, reduced-motion: shell không vẽ tuyết.
const snowOn = (d) => (d && typeof d.snow === 'boolean' ? d.snow : lookRaw().snow !== false);
const snowRow = () => optRow('st-snow', 'data-snow-row', 'data-snow', 'Snowfall', 'Snow drifts over every screen. Stops when Motion is Calm.', snowOn());
// AC-671 (PRD Frost tuyết đọng, D-T12, FR-309, M-ST21): tuyết đọng (snow_dong, mặc định TẮT, đúng như gdSua của ui/chung.js: chỉ nhận true) ngay dưới Snowfall,
// khoá khi Snowfall tắt. Calm không khoá (shell tự dừng). Ghi qua lookSet như snow, không qua Save, không gửi app.
const dongOn = (d) => (d && typeof d.snow_dong === 'boolean' ? d.snow_dong : lookRaw().snow_dong === true);
const dongTip = (d) => (!snowOn(d) ? 'Turn on Snowfall first' : '');
const dongRow = () => optRow('st-dong', 'data-dong-row', 'data-dong', 'Settled snow', 'Snow builds up along the bottom edge over 15 minutes. Stops when Motion is Calm.', dongOn(), dongTip());
// Storm. AC-661 (D-S12, M-ST20): mưa (rain, mặc định bật) và sét (lightning, mặc định tắt). Calm không khoá (shell tự dừng). Ghi qua lookSet như snow, không qua Save, không gửi app.
const rainOn = (d) => (d && typeof d.rain === 'boolean' ? d.rain : lookRaw().rain !== false);
const setOn = (d) => (d && typeof d.lightning === 'boolean' ? d.lightning : lookRaw().lightning === true);
const rainRow = () => optRow('st-rain', 'data-rain-row', 'data-rain', 'Rain', 'Rain falls behind the cards. Stops when Motion is Calm.', rainOn());
const setRow = () => optRow('st-lightning', 'data-set-row', 'data-set', 'Lightning', 'Lightning flickers behind the cards now and then. Stops when Motion is Calm.', setOn());
// AC-662 (D-S5, D-S16, M-ST20): giây giữa hai cú sét, set_min/set_max (thiếu thì 25/60). Ô hiện giá trị đã kẹp 5–600 và đổi chỗ như gdSua (ui/chung.js), không ghi lại khi chỉ đọc.
// Ghi khi change (blur, Enter), không theo phím: rỗng hay không phải số thì trả ô về giá trị cũ; làm tròn, kẹp, min > max thì ghi đổi chỗ. Khoá khi Lightning tắt.
const GAP_DEF = { set_min: 25, set_max: 60 };
const gapSec = (x, m) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(600, Math.max(5, Math.round(x))) : m);
function gapNow(d) {
  const k = lookRaw(), pick = (n) => gapSec(d && typeof d[n] === 'number' ? d[n] : k[n], GAP_DEF[n]);
  const a = pick('set_min'), b = pick('set_max');
  return a > b ? { set_min: b, set_max: a } : { set_min: a, set_max: b };
}
const gapTip = (d) => (!setOn(d) ? 'Turn on Lightning first' : '');
const gapRow = () => {
  const g = gapNow(), tip = gapTip(), box = (n, by) => `<input class="input" type="number" min="5" max="600" step="1" inputmode="numeric" data-gap="${n}" aria-labelledby="st-gap-t ${by}" value="${g[n]}" ${tip ? 'disabled' : ''}>`;
  return `<div class="st-opt st-set-gap" data-set-gap><span><b id="st-gap-t">Time between strikes</b><small>A random gap between the two values, 5 to 600 seconds.</small></span><span class="st-gap" data-tipw ${tip ? `data-tip="${tip}"` : ''}><span id="st-gap-a">Every</span>${box('set_min', 'st-gap-a')}<span id="st-gap-b">to</span>${box('set_max', 'st-gap-b')}<span>seconds</span></span></div>`;
};
function gapMark(b, d) {
  const r = b && b.querySelector('[data-set-gap]'); if (!r) return;
  const g = gapNow(d), tip = gapTip(d);
  r.querySelectorAll('[data-gap]').forEach((i) => { i.value = String(g[i.dataset.gap]); i.disabled = !!tip; });
  tipMark(r.querySelector('[data-tipw]'), tip);
}
function wireGap(b) {
  const r = b && b.querySelector('[data-set-gap]'); if (!r) return;
  r.querySelectorAll('[data-gap]').forEach((i) => { i.onchange = () => {
    const v = String(i.value == null ? '' : i.value).trim(), n = Number(v);
    if (!v || !Number.isFinite(n)) { gapMark(b); return; } // rỗng, «abc»: không ghi
    const g = { ...gapNow(), [i.dataset.gap]: gapSec(n, GAP_DEF[i.dataset.gap]) };
    const out = g.set_min > g.set_max ? { set_min: g.set_max, set_max: g.set_min } : g;
    lookSet(out); gapMark(b);
    const s = gapNow(); JIG.toast(`Lightning every ${s.set_min}–${s.set_max} s`, 'ok');
  }; });
}
// Lunar (C-L1, C-L2): khoá lồng tet trong jig-giao-dien. Mặc định và giới hạn chỉ JIG_THEME.tet (ui/theme-dau.js) biết; trang cũ chưa có thì đọc thẳng kho, công tắc
// thiếu khoá tính là bật. Ghi lồng qua lookSet, giữ các khoá khác của tet và của jig-giao-dien.
const TET = [['den', 'Fairy lights', 'Twinkling bulbs along the top bar.'], ['cay', 'Kumquat and pine trees', 'A potted kumquat on the rail, a pine in the bottom corner.'],
  ['qua', 'Bánh chưng, gifts and lì xì', 'Rice cakes, gift boxes and red envelopes by the trees.'], ['phao', 'Background fireworks', 'A short show behind the cards, every 1 to 3 minutes.'],
  ['hoa', 'Falling peach petals', 'Petals drift over every screen. Stops when Motion is Calm.'], ['nut', 'Button shimmer', 'A light sheen passes over the main buttons.']];
const tetRaw = () => { const t = lookRaw().tet; return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; };
const tetNow = (d) => { if (d && d.tet && typeof d.tet === 'object') return d.tet; try { if (typeof W_.JIG_THEME.tet === 'function') return W_.JIG_THEME.tet(lookRaw()); } catch { /* trang cũ */ } return tetRaw(); };
const tetSet = (key, v) => lookSet({ tet: { ...tetRaw(), [key]: v } });
const tetRows = () => { const t = tetNow(); return TET.map(([k, name, small]) => optRow('st-tuy', `data-tet-row="${k}"`, `data-tet="${k}"`, name, small, t[k] !== false)).join(''); };
// Nhắc nghỉ (D-L6): bật tắt, số phút, lời nhắc, xem thử (shell: window.top.jigNghiThu, C-L5). Tắt thì hai ô và nút khoá.
const nghiTip = (t) => (t.nghi === false ? 'Turn on Break reminder first' : '');
const nghiBox = () => {
  const t = tetNow(), tip = nghiTip(t), off = tip ? 'disabled' : '', w = `data-tipw ${tip ? `data-tip="${tip}"` : ''}`;
  return `<div class="st-nghi" data-nghi-box>${optRow('st-tuy', 'data-tet-row="nghi"', 'data-tet="nghi"', 'Break reminder', 'A couple in red Tết outfits strolls in, bows and says your message.', !tip)}
    <div class="st-opt st-nghi-gap"><span><b id="st-nghi-t">Time between breaks</b><small>1 to 240 minutes.</small></span><span class="st-gap" ${w}><span id="st-nghi-a">Every</span><input class="input" type="number" min="1" max="240" step="1" inputmode="numeric" data-nghi="phut" aria-labelledby="st-nghi-t st-nghi-a" value="${esc(t.phut ?? '')}" ${off}><span>minutes</span></span></div>
    <div class="st-field"><label for="st-nghi-loi">Message</label><textarea class="input" id="st-nghi-loi" rows="2" maxlength="120" autocomplete="off" data-nghi="loi" aria-describedby="st-nghi-h" ${off}>${esc(t.loi ?? '')}</textarea></div>
    <div class="st-nghi-cuoi"><small id="st-nghi-h">Leave it empty to use the default message.</small><span ${w}><button class="btn sm" data-nghi-thu ${off}>${icon('sparkle')}Preview</button></span></div></div>`;
};
// ep: ô vừa ghi xong thì điền lại cả khi đang focus; sự kiện từ nơi khác không đè chữ người dùng đang gõ
function nghiMark(b, d, ep) {
  const r = b && b.querySelector('[data-nghi-box]'); if (!r) return;
  const t = tetNow(d), tip = nghiTip(t);
  r.querySelectorAll('[data-nghi]').forEach((i) => { if (ep || i !== document.activeElement) i.value = String(t[i.dataset.nghi] ?? ''); i.disabled = !!tip; });
  r.querySelector('[data-nghi-thu]').disabled = !!tip;
  r.querySelectorAll('.st-gap,.st-nghi-cuoi [data-tipw]').forEach((w) => tipMark(w, tip));
}
function wireTet(b) {
  b.querySelectorAll('[data-tet]').forEach((i) => { const k = i.dataset.tet, name = k === 'nghi' ? 'Break reminder' : TET.find((x) => x[0] === k)[1]; i.onchange = () => { tetSet(k, i.checked); themeMark(b); JIG.toast(`${name} ${i.checked ? 'on' : 'off'}`, 'ok'); }; });
  const phut = b.querySelector('[data-nghi="phut"]'), loi = b.querySelector('[data-nghi="loi"]'), thu = b.querySelector('[data-nghi-thu]');
  if (phut) phut.onchange = () => { // rỗng, chữ, ngoài 1–240: không ghi, trả về số cũ
    const v = String(phut.value ?? '').trim(), n = Math.round(Number(v)), ok = v !== '' && n >= 1 && n <= 240;
    if (ok) tetSet('phut', n);
    nghiMark(b, null, true); JIG.toast(ok ? `Break reminder every ${n} min` : 'Enter 1 to 240 minutes.', ok ? 'ok' : 'warn');
  };
  if (loi) {
    loi.onchange = () => { // rỗng: JIG_THEME.tet trả lời mặc định, ô hiện lại lời đó
      const cu = tetNow().loi, v = String(loi.value ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (v !== cu) tetSet('loi', v);
      nghiMark(b, null, true); if (tetNow().loi !== cu) JIG.toast(v ? 'Break message saved' : 'Default break message restored', 'ok');
    };
    loi.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); loi.onchange(); } }; // một dòng chữ: Enter là lưu, không xuống dòng (bộ gõ đang ghép thì để yên)
  }
  if (thu) thu.onclick = () => { let ok = false; try { ok = typeof W_.top.jigNghiThu === 'function' && W_.top.jigNghiThu() !== false; } catch { /* ngoài shell */ } if (!ok) JIG.toast('The preview plays in the main Jig window.', 'info'); };
}
// ── Xem trước (F-ST2, D-L7): một khung app nhỏ vẽ bằng token của CHÍNH theme, không của theme đang áp: chép mọi biến --* của luật html[data-theme="<id>"]
// (tệp ui/theme/<id>.css cầu ghép vào trang) lên .st-th-prev. Không viết màu ở đây; tệp theme chỉ khớp html[data-theme] nên không đặt data-theme lên khung được.
// C-ST2 (AC-655): theme phái sinh (storm, lunar) gộp biến của gốc JIG_THEME.goc(id) rồi của chính id (--st-*, --tet-*).
// PV_LOP: lớp trang trí của từng theme; data-off liệt kê tuỳ chọn đang tắt để CSS ẩn đúng lớp, không dựng lại khung.
const PV_LOP = {
  frost: '<i class="st-pv-snow"></i><i class="st-pv-snow gan"></i><i class="st-pv-bank"></i>',
  storm: '<i class="st-pv-rain"></i><i class="st-pv-rain gan"></i><i class="st-pv-flash"></i><i class="st-pv-bolt"></i>',
  lunar: `<i class="st-pv-phao"></i><i class="st-pv-den"></i><i class="st-pv-quat"></i><i class="st-pv-thong"></i><i class="st-pv-qua"></i><span class="st-pv-hoa">${'<i></i>'.repeat(7)}</span>`,
};
const prevOff = (id, d) => {
  if (id === 'frost') return [!snowOn(d) && 'snow', !(snowOn(d) && dongOn(d)) && 'dong'].filter(Boolean).join(' ');
  if (id === 'storm') return [!rainOn(d) && 'rain', !setOn(d) && 'set'].filter(Boolean).join(' ');
  if (id === 'lunar') { const t = tetNow(d); return TET.map(([k]) => k).filter((k) => t[k] === false).join(' '); }
  return '';
};
const PV_ICO = [['cho', 'hourglass'], ['jenkins', 'tool'], ['git', 'merge'], ['argo', 'box'], ['secret', 'key'], ['ssh', 'terminal']];
const PV_KPI = [['ok', '12', 'Passed'], ['run', '3', 'Running'], ['err', '1', 'Failed']];
const PV_ROW = [['run', 'web-app', 'Running'], ['ok', 'api-gateway', 'Passed'], ['ok', 'auth-service', 'Passed'], ['err', 'mail-worker', 'Failed']];
const themePrev = (id) => `<div class="st-th-prev st-th-${esc(id)}" data-theme-prev="${esc(id)}" data-off="${prevOff(id)}" aria-hidden="true">
  <span class="st-pv-rail"><i class="st-pv-ws">E</i>${PV_ICO.map(([k, n]) => `<i class="st-pv-ico ${k === 'jenkins' ? 'on' : ''}" data-pv="${k}">${icon(n)}</i>`).join('')}</span>
  <span class="st-pv-top"><i class="st-pv-line"></i><i class="st-pv-line s"></i><i class="st-pv-chip"></i></span>
  <span class="st-pv-main"><span class="st-pv-head"><b>Jenkins</b><i class="st-pv-btn">${icon('check')}Approve</i></span>
    <span class="st-pv-kpis">${PV_KPI.map(([c, n, l]) => `<span class="st-pv-kpi ${c}"><b>${n}</b><small>${l}</small></span>`).join('')}</span>
    <span class="st-pv-table"><i class="st-pv-line"></i>${PV_ROW.map(([c, n, l]) => `<span class="st-pv-row ${c}"><i class="st-pv-dot"></i><b>${n}</b><i class="st-pv-tag">${l}</i></span>`).join('')}</span></span>${PV_LOP[id] || ''}</div>`;
const themeVarsSeen = {};
const themeGoc = (id) => { try { const g = window.JIG_THEME && typeof window.JIG_THEME.goc === 'function' ? window.JIG_THEME.goc(id) : id; return typeof g === 'string' && g ? g : id; } catch { return id; } };
function themeVars(id) {
  const g = themeGoc(id);
  return g === id ? themeVarsOf(id) : [...themeVarsOf(g), ...themeVarsOf(id)];
}
function themeVarsOf(id) {
  if (id in themeVarsSeen) return themeVarsSeen[id];
  const out = [], sel = `html[data-theme="${id}"]`;
  const walk = (rules) => { for (const r of rules || []) {
    if (r.selectorText && r.selectorText.split(',').some((x) => x.trim() === sel)) { for (let i = 0; i < r.style.length; i++) { const p = r.style[i]; if (p.startsWith('--')) out.push([p, r.style.getPropertyValue(p)]); } }
    else if (r.cssRules) walk(r.cssRules);
  } };
  try { for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch { /* sheet khác origin */ } } } catch { /* DOM giả */ }
  return (themeVarsSeen[id] = out);
}
function themePaint(b) {
  b.querySelectorAll('[data-theme-prev]').forEach((p) => {
    if (!p.style || !p.style.setProperty) return;
    const vs = themeVars(p.dataset.themePrev); for (const [k, v] of vs) p.style.setProperty(k, v);
    p.classList.toggle('st-pv-mau', vs.some(([k]) => k === '--tet-ic-cho')); // Lunar có bộ icon rail nhiều màu: thay icon nét
  });
}
// Đổi theme, tuỳ chọn, motion (ô chọn này, Bảng lệnh, cửa sổ khác): sửa tại chỗ, không vẽ lại pane (stIn, stagger không chạy lại, cuộn và nháp giữ).
// Theme đổi thì thay khối tuỳ chọn và khung xem trước; cùng theme thì chỉ sửa từng hàng, để phím Space trên công tắc giữ focus.
// d: detail của sự kiện jig-theme (cửa sổ khác, Bảng lệnh) nếu có
function themeMark(b, d) {
  const s = b && b.querySelector('[data-theme-select]'); if (!s) return;
  const t = themeCur(), o = b.querySelector('[data-theme-opts]'), v = b.querySelector('[data-theme-view]');
  if (s.value !== t.id) s.value = t.id;
  b.querySelector('[data-theme-sub]').textContent = t.sub;
  if (o.dataset.themeOpts !== t.id) {
    const a = document.activeElement, giu = !!a && a !== o && o.contains(a);
    o.setAttribute('data-theme-opts', t.id); o.innerHTML = themeOpts(t); o.hidden = !o.innerHTML; wireOpts(b);
    if (giu) s.focus({ preventScroll: true }); // focus đang ở hàng vừa mất
  }
  const p = v.querySelector('[data-theme-prev]');
  if (p.dataset.themePrev !== t.id) { v.innerHTML = themePrev(t.id); themePaint(b); }
  v.querySelector('[data-theme-prev]').setAttribute('data-off', prevOff(t.id, d));
  lockRow(b.querySelector('[data-snow]'), snowOn(d));
  lockRow(b.querySelector('[data-dong]'), dongOn(d), dongTip(d));
  lockRow(b.querySelector('[data-rain]'), rainOn(d));
  lockRow(b.querySelector('[data-set]'), setOn(d));
  gapMark(b, d);
  b.querySelectorAll('[data-tet]').forEach((i) => lockRow(i, tetNow(d)[i.dataset.tet] !== false));
  nghiMark(b, d);
}
const tipMark = (w, tip) => { if (w) { if (tip) w.setAttribute('data-tip', tip); else w.removeAttribute('data-tip'); } };
function lockRow(i, on, tip = '') {
  if (!i) return;
  i.checked = on; i.disabled = !!tip; tipMark(i.closest('[data-tipw]'), tip);
}
function wireSwitch(b, sel, key, name) {
  const i = b.querySelector(sel); if (!i) return;
  i.onchange = () => { lookSet({ [key]: i.checked }); themeMark(b); JIG.toast(i.checked ? `${name} on` : `${name} off`, 'ok'); };
}
// Gắn sự kiện cho khối tuỳ chọn của theme đang dùng (lúc vẽ tab và mỗi lần đổi theme)
function wireOpts(b) {
  wireSwitch(b, '[data-snow]', 'snow', 'Snowfall'); wireSwitch(b, '[data-dong]', 'snow_dong', 'Settled snow');
  wireSwitch(b, '[data-rain]', 'rain', 'Rain'); wireSwitch(b, '[data-set]', 'lightning', 'Lightning'); wireGap(b);
  wireTet(b); nghiMark(b, null, true);
}
// D-13: tập cỡ chữ terminal của prototype (11, 12, 13, 14, 16); cỡ đang dùng ngoài tập (1.22 cho 11–20) vẫn hiện để không đổi ngầm
const TERM_SIZES = [11, 12, 13, 14, 16];
const termSizes = (n) => (TERM_SIZES.includes(n) ? TERM_SIZES : [...TERM_SIZES, n].sort((a, b) => a - b));
const termFamily = (f) => (f === 'System' ? 'ui-monospace, Menlo, monospace' : `"${f}", Menlo, monospace`);
// Font có trên Mac này (1.22 coFont): bề rộng chữ như nhau dù dự phòng là serif hay sans-serif
const fontSeen = {};
function hasFont(f) {
  if (f in fontSeen) return fontSeen[f];
  try { const c = document.createElement('canvas').getContext('2d'), w = (x) => { c.font = '40px ' + x; return c.measureText('mmmwwwiiill0O').width; }; fontSeen[f] = w('serif') !== w('sans-serif') && w(`"${f}", serif`) === w(`"${f}", sans-serif`); } catch { fontSeen[f] = false; }
  return fontSeen[f];
}
const hasReset = () => { try { return !!W_.webkit.messageHandlers.datLaiMa; } catch { return false; } };

// Trạng thái hiển thị của một đơn vị (prototype S:273)
const stOf = (t, url, b) => (b ? ['run', 'Testing…'] : !url ? ['', 'Not set'] : t.ok ? ['ok', 'Connected'] : t.ok === null || t.ok === undefined ? ['', 'Not set up'] : ['err', 'Needs attention']);
const lastText = (t) => (t.last == null ? '' : t.last < 1 ? 'Checked just now' : `Checked ${JIG.ago(t.last)}`);
// Ô token gõ thẳng trên thẻ (M-ST16). Test and save: cầu thử token trước, được mới lưu. Chữ đang gõ nằm ở `typed`, WIRE.connections điền lại sau mỗi lần vẽ.
const unitName = (c, k) => (k ? `${c.name} ${PART[k]}` : c.name);
function tokenBox(c, k, t, url, lock = '', extra = '') {
  const key = k ? `${c.id}:${k}` : c.id, off = lock || busy[key] ? 'disabled' : '', name = esc(unitName(c, k));
  return `${c.user ? `<div class="st-uid"><label>${jkLink(url, '/me/api/json?pretty=true', 'User ID')}</label><input class="input" data-uid ${off} autocomplete="off" spellcheck="false" aria-label="${name} User ID"></div>` : ''}<div class="st-token"><label>${c.id === 'jenkins' ? jkLink(url, '/me/configure', c.tokenLabel) : c.tokenLabel}${k === 'prod' ? ' (PROD, kept apart)' : ''}</label><div class="st-token-row"><input class="input mono" type="password" data-t ${off} placeholder="${t.token ? 'Saved. Paste a new one to replace it' : 'Paste token'}" autocomplete="off" spellcheck="false" aria-label="${name} ${c.tokenLabel}"><span data-tipw ${lock ? `data-tip="${lock}"` : ''}><button class="btn sm" data-token-save disabled>Test and save</button></span>${extra}</div>${c.id === 'gitlab' ? `<small>${glHint()}</small>` : ''}<div data-terr role="status"></div></div>`;
}
// Thẻ Jenkins / Argo CD: hai phần NON-PROD và PROD, địa chỉ lấy từ General
function splitCard(c, i) {
  const all = ['np', 'prod'].map((k) => ({ k, t: unitT(c.id, k), url: S.saved[`general.ep.${c.id}.${k}`] })), worst = all.some((u) => u.t.ok === false && u.url) ? 'err' : all.every((u) => u.t.ok && u.url) ? 'ok' : 'idle';
  return `<div class="card st-conn st-split st-c-${worst}" data-conn="${c.id}" style="--i:${i}">
      <div class="st-conn-head"><span class="st-conn-logo">${brand(c.b, 26)}</span><div class="grow"><h3>${c.name}</h3><a class="st-small" href="#setup/general" data-edit-ep>${icon('link')}Edit endpoints in General</a></div></div>
      ${all.map(({ k, t, url }) => {
        const b = busy[`${c.id}:${k}`], st = stOf(t, url, b), off = k === 'prod' && !url, argoNp = c.id === 'argo' && k === 'np', argoPr = c.id === 'argo' && k === 'prod';
        return `<section class="st-part ${k} ${off ? 'off' : ''}" data-u="${c.id}:${k}"><div class="st-part-h"><span class="st-part-tag ${k}">${PART[k]}</span><span class="st-part-envs">${(k === 'np' ? npEnvs() : prEnvs()).map(chip).join('')}</span><span class="grow"></span><span class="badge ${st[0]}">${b ? '<span class="spin"></span>' : `<span class="dot ${st[0]}"></span>`}${st[1]}</span></div>
          ${!url ? `<div class="st-part-empty"><span>${icon('info')}No ${PART[k]} address for ${c.name} yet.</span><button class="btn sm" data-goto-ep="${c.id}.${k}">Set in General ${icon('right')}</button></div>` : `
          <a class="st-small mono st-part-url" href="${esc(url)}" target="_blank" rel="noopener" data-open title="${esc(url)}">${esc(url.replace(/^https?:\/\//, ''))} ${icon('external')}</a>
          ${t.err && !t.ok && !b ? `<div class="callout err st-small">${icon('alert')}<span>${esc(t.err)}</span></div>` : ''}
          ${(argoNp || argoPr) && t.bao && !t.dang ? `<div class="callout err st-small" data-argo-bao>${icon('alert')}<span>${esc(t.bao)}</span></div>` : ''}
          ${t.who || t.exp ? `<dl class="st-conn-meta">${t.who ? `<dt>Signed in as</dt><dd>${esc(t.who)}</dd>` : ''}${t.exp ? `<dt>Expires</dt><dd>${esc(t.exp)}</dd>` : ''}</dl>` : ''}
          ${tokenBox(c, k, t, url, '', `${argoNp ? `<button class="btn sm ${t.ok ? 'ghost' : ''}" data-argo-sso>${t.dang ? 'Cancel sign-in' : `${icon('signin')}Sign in to Argo`}</button>` : ''}${argoPr ? `<button class="btn sm ${t.ok ? 'ghost' : ''}" data-argo-sso-prod>${t.dang ? 'Cancel sign-in' : `${icon('signin')}Sign in to Argo`}</button>` : '' /* FR-211, D-18: Argo PROD bền trong Keychain, Sign in to Argo bằng trình duyệt như NON-PROD (M-ST4) */}${'' /* D-68 (PRD FR-211 «cạnh ô dán token», M-ST4): Sign in to Argo nằm trong hàng token, sau Test and save */}`)}
          <div class="st-part-foot"><span data-tipw ${t.token ? '' : 'data-tip="Add a token first"'}><button class="btn sm ${t.ok === false ? 'primary' : ''}" data-test ${t.token ? '' : 'disabled'}>${icon('activity')}Test connection</button></span>${t.token ? `<button class="btn sm ghost" data-forget>${icon('trash')}Forget</button>` : ''}<span class="grow"></span><span class="faint st-small">${argoNp && (t.dang || argoWait > Date.now()) ? esc((t.nhac ? t.nhac + ' ' : '') + (AG_CHO[t.dang ? (t.kieu === 'app' ? t.cach : 'cau') : argoVia] || AG_CHO.chrome)) : argoPr && t.dang ? AG_CHO.cau : esc(lastText(t))}</span></div>`}
        </section>`;
      }).join('')}</div>`;
}

// Thẻ kết nối (GitLab, AWS)
function connCard(c, i) {
  if (c.parts) return splitCard(c, i);
  const t = unitT(c.id), b = busy[c.id] || (c.sso && t.dang), url = t.url || '';
  const st = b ? ['run', c.sso && t.cai_dang ? 'Installing…' : 'Testing…'] : !url ? ['', 'Not set'] : t.ok ? ['ok', 'Connected'] : t.ok === null || t.ok === undefined ? ['', 'Not set up'] : ['err', 'Needs attention'];
  const awsBtn = !c.sso ? '' : !t.tools ? `<button class="btn sm primary" data-aws-install ${t.cai_dang ? 'disabled' : ''}>${t.cai_dang ? '<span class="spin"></span>Installing…' : `${icon('download')}Install AWS tools`}</button>`
    : `<button class="btn sm primary" data-sso>${t.dang ? '<span class="spin"></span>Waiting for browser…' : `${icon('signin')}Sign in with SSO`}</button>`;
  const err = t.err || (c.id === 'gitlab' && M.keychain) || (c.sso && (t.loi || (!t.tools && !t.brew ? 'Homebrew is needed first. See brew.sh.' : '')));
  return `<div class="card st-conn ${c.prod ? 'prod' : ''} st-c-${st[0] || 'idle'}" data-conn="${c.id}" data-u="${c.id}:" style="--i:${i}">
      <div class="st-conn-head"><span class="st-conn-logo">${brand(c.b, 26)}</span><div class="grow"><h3>${c.name}</h3><a class="st-small mono" href="${esc(url)}" target="_blank" rel="noopener" data-open>${esc(url.replace(/^https?:\/\//, ''))} ${icon('external')}</a></div><span class="badge ${st[0]}">${b ? '<span class="spin"></span>' : `<span class="dot ${st[0]}"></span>`}${st[1]}</span></div>
      ${err && !t.ok && !b ? `<div class="callout err st-small">${icon('alert')}<span>${esc(err)}</span></div>` : ''}
      <dl class="st-conn-meta">${t.who ? `<dt>Signed in as</dt><dd>${esc(t.who)}</dd>` : ''}${t.scope ? `<dt>Scopes</dt><dd class="mono">${esc(t.scope)}</dd>` : ''}${t.exp ? `<dt>${c.sso ? 'Session' : 'Expires'}</dt><dd>${esc(t.exp)}</dd>` : ''}${c.sso ? `<dt>Profiles</dt><dd>${envProfiles()} env profile${envProfiles() === 1 ? '' : 's'}</dd>` : ''}</dl>
      ${c.sso ? '' : tokenBox(c, '', t, url)}
      <div class="st-conn-foot">${c.sso ? `${awsBtn}<span data-tipw ${t.tools ? '' : 'data-tip="Install AWS tools first"'}><button class="btn sm" data-test ${t.tools ? '' : 'disabled'}>${icon('activity')}Test connection</button></span><button class="btn sm ghost" data-profiles>Profiles…</button>` : `<span data-tipw ${t.token ? '' : 'data-tip="Add a token first"'}><button class="btn sm ${t.ok === false ? 'primary' : ''}" data-test ${t.token ? '' : 'disabled'}>${icon('activity')}Test connection</button></span>${t.token ? `<button class="btn sm ghost" data-forget>${icon('trash')}Forget</button>` : ''}`}<span class="grow"></span><span class="faint st-small" data-last>${esc(c.sso ? (t.ok ? '' : t.chu || '') : lastText(t))}</span></div></div>`;
}

function toolRow(t, i) {
  const s = toolBusy ? '<span class="spin"></span>' : t.path ? `<span class="badge ok">${icon('check')}Found</span>` : t.optional ? '<span class="badge">Not needed</span>' : `<span class="badge warn">${icon('alert')}Missing</span>`;
  const lock = t.env ? `disabled data-tip="Set by ${esc(t.env)}"` : ''; // M-K3; một data-tip cho mỗi nút (thuộc tính trùng thì trình duyệt giữ cái đầu)
  return `<div class="row st-tool-row ${t.path ? '' : 'miss'}" style="--i:${i}" data-tool="${t.n}"><span class="st-tool-ico">${(TOOL_ICO[t.n] || (() => icon('box')))()}</span><span><b class="mono">${t.n}</b><div class="faint st-small">${esc(t.v || '—')}</div></span><span class="mono st-small ${t.path ? 'muted' : 'faint'} st-path" title="${esc(t.path)}">${esc(t.path) || 'not found on PATH'}</span><span class="muted st-small">${esc(t.for)}</span><span class="st-tool-act">${s}${t.path ? `<button class="btn sm ghost icon" data-tool-path ${lock || 'data-tip="Use another path"'} aria-label="Use another path">${icon('folder')}</button>` : `<button class="btn sm" data-tool-install>${icon('download')}Install</button><button class="btn sm ghost" data-tool-path ${lock}>Set path…</button>`}</span></div>`;
}

// ── Sự kiện riêng từng tab ──
function openUrl(u) { if (!u) return; const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); }
const pickFile = (cb) => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = () => f.files && f.files[0] && cb(f.files[0]); f.click(); };
// jig-org.json (FR-43, FR-210): khoá theo to-chuc.json, devops.env hay tên ngắn; chỉ địa chỉ và tên tổ chức, không token
const ORG_KEYS = { 'general.org': ['org', 'organization', 'name', 'ten'], 'general.gitlab': ['gitlab', 'GITLAB_URL'], 'general.sso': ['aws', 'sso', 'AWS_SSO_START_URL'],
  'general.ep.jenkins.np': ['jenkins', 'JENKINS_NONPROD_URL'], 'general.ep.jenkins.prod': ['jenkins_prod', 'JENKINS_PROD_URL'], 'general.ep.argo.np': ['argo', 'ARGO_URL', 'ARGO_NONPROD_URL'], 'general.ep.argo.prod': ['argo_prod', 'ARGO_PROD_URL'] };
function orgValues(d) {
  const flat = { ...(d && typeof d === 'object' ? d : {}), ...((d && d.urls) || {}) }, ep = (d && d.endpoints) || {}, out = {};
  const str = (v) => (typeof v === 'string' ? v : v && typeof v.url === 'string' ? v.url : null);
  for (const [k, names] of Object.entries(ORG_KEYS)) for (const n of names) { const v = str(flat[n]); if (v != null) { out[k] = v.trim(); break; } }
  for (const s of ['jenkins', 'argo']) for (const p of ['np', 'prod']) { const v = str((ep[s] || {})[p] || (ep[s] || {})[p === 'np' ? 'nonprod' : 'prod']); if (v != null) out[`general.ep.${s}.${p}`] = v.trim(); }
  const pp = String(flat.preprod_uses || '').toLowerCase(); if (pp === 'prod' || pp === 'nonprod') out['general.ep.preprod'] = pp === 'prod' ? 'prod' : 'np';
  return out;
}
async function projPost(path, body, ma) { try { return await (await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(ma ? { 'X-Jig-Project': ma } : {}) }, body: JSON.stringify(body) })).json(); } catch { return { loi: 'Jig cannot be reached.' }; } }

const WIRE = {
  general(b) {
    const paint = (cell) => {
      const key = cell.dataset.ep, i = cell.querySelector('input'), v = i.value.trim(), a = M.addr[key], e = a.var ? '' : epErr(v), r = EPT[key], st = cell.querySelector('[data-ep-st]'), er = cell.querySelector('[data-ep-err]');
      i.setAttribute('aria-invalid', String(!!e)); er.hidden = !e; er.textContent = e;
      // M-K3: nút khoá có lý do bằng chữ (prototype khoá không ghi lý do). Nút mở giữ tip «Open in browser» của prototype; lý do ở nút Test, dòng trạng thái và dòng lỗi của ô
      const why = !v ? 'Type an address first' : e, tb = cell.querySelector('[data-ep-test]');
      tb.disabled = !!why; cell.querySelector('[data-ep-open]').disabled = !!why;
      if (why) tb.parentNode.setAttribute('data-tip', why); else tb.parentNode.removeAttribute('data-tip'); // D-68: lý do ở span bọc nút khoá
      st.className = 'st-ep-st ' + (r?.busy ? 'run' : r ? (r.ok ? 'ok' : 'err') : '');
      st.innerHTML = r?.busy ? '<span class="spin"></span>Testing…' : r ? (r.ok ? `${icon('check')}Reachable · ${r.ms} ms` : `${icon('x')}${esc(r.msg)}`) : a.var ? `<span class="faint">${esc(lockedBy(a))}</span>` : v ? '' : '<span class="faint">Not set</span>';
    };
    b.querySelectorAll('[data-ep]').forEach((cell) => {
      const key = cell.dataset.ep, i = cell.querySelector('input');
      paint(cell);
      i.addEventListener('input', () => { delete EPT[key]; paint(cell); });
      cell.querySelector('[data-ep-test]').onclick = async () => {
        const v = i.value.trim(); EPT[key] = { busy: true, v }; paint(cell);
        const r = await JIG.post('/setup/ep/thu', { khoa: key, url: M.addr[key].var ? '' : v });
        if (EPT[key]?.v !== v) return; // đã sửa trong lúc thử
        EPT[key] = r.ok ? { ok: true, ms: r.ms } : { ok: false, msg: r.msg || r.loi || 'Could not reach the host.' };
        if (cell.isConnected) { paint(cell); cell.classList.add(r.ok ? 'st-pulse-ok' : 'st-shake'); setTimeout(() => cell.classList.remove('st-shake', 'st-pulse-ok'), 900); }
      };
      cell.querySelector('[data-ep-open]').onclick = () => openUrl(i.value.trim());
    });
    b.querySelector('[data-k="general.ep.preprod"]')?.addEventListener('change', () => { b.querySelector('[data-ep-chips]').innerHTML = epChips(); });
    b.querySelector('[data-import]').onclick = () => JIG.modal({
      title: 'Import organization addresses', body: '<p>Pick a <code>jig-org.json</code> your DevOps team shared. Jig shows the changes before saving.</p><div class="st-drop" data-drop role="button" tabindex="0">' + icon('download') + '<b>Drop jig-org.json here</b><small>or click to choose</small></div><div data-imp-err></div>',
      actions: [{ label: 'Cancel', kind: 'ghost', value: null }],
      onMount(m, done) {
        const z = m.querySelector('[data-drop]'), err = (t) => { m.querySelector('[data-imp-err]').innerHTML = `<div class="callout err st-small" style="margin-top:12px">${icon('alert')}<span>${esc(t)}</span></div>`; };
        const use = (file) => file.text().then((s) => { let d; try { d = JSON.parse(s); } catch { err('This file is not JSON. Pick the jig-org.json your DevOps team shared.'); return; } const v = orgValues(d); if (!Object.keys(v).length) { err('This file has no addresses Jig knows.'); return; } done(v); });
        z.onclick = () => pickFile(use); z.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickFile(use); } };
        z.ondragover = (e) => { e.preventDefault(); z.classList.add('st-over'); }; z.ondragleave = () => z.classList.remove('st-over');
        z.ondrop = (e) => { e.preventDefault(); z.classList.remove('st-over'); const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) use(f); };
      },
    }).then((v) => {
      if (!v) return;
      let n = 0; for (const [k, x] of Object.entries(v)) { if (M.addr[k] && M.addr[k].var) continue; if (x !== S.saved[k]) { S.draft[k] = x; if (k !== 'general.org' && k !== 'general.ep.preprod') n++; } }
      draw(); JIG.toast(`${n} address${n === 1 ? '' : 'es'} changed. Review, then Save.`, 'info');
    });
  },
  workspaces(b) {
    b.querySelector('[data-ws-add]').onclick = () => wsForm(null);
    b.querySelectorAll('[data-ws-edit]').forEach((x) => { x.onclick = () => wsForm(M.ws.ds.find((w) => w.ma === x.dataset.wsEdit) || ALL_WS()); });
  },
  connections(b) {
    const pb = b.querySelector('[data-prod-box]'); if (pb) wireProd(pb); // AC-365
    const unit = (el) => { const [id, k] = el.dataset.u.split(':'), c = CONN.find((x) => x.id === id); return { c, k, key: k ? `${id}:${k}` : id, t: unitT(id, k), name: k ? `${c.name} ${PART[k]}` : c.name, url: k ? S.saved[`general.ep.${id}.${k}`] : unitT(id).url, sel: `[data-u="${el.dataset.u}"]` }; };
    b.querySelectorAll('[data-edit-ep]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); go('general'); setTimeout(() => root.querySelector('.st-ep')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60); }; });
    b.querySelectorAll('[data-goto-ep]').forEach((x) => { x.onclick = () => gotoEp(x.dataset.gotoEp); });
    b.querySelectorAll('[data-u]').forEach((el) => {
      const u = unit(el), c = u.c;
      const test = async () => {
        busy[u.key] = true; redrawConns();
        const r = await JIG.post('/setup/ket-noi/thu', { u: u.k ? u.key : c.id });
        delete busy[u.key]; take(r.m);
        redrawConns(); root.querySelector(u.sel)?.classList.add(r.ok ? 'st-pulse-ok' : 'st-shake');
        JIG.toast(r.ok ? `${esc(u.name)}: connected` : `${esc(u.name)}: ${esc(r.loi || 'not connected')}`, r.ok ? 'ok' : 'err');
      };
      el.querySelector('[data-test]')?.addEventListener('click', test);
      const ti = el.querySelector('[data-t]');
      if (ti && !ti.disabled) {
        const ui = el.querySelector('[data-uid]'), go = el.querySelector('[data-token-save]'), te = el.querySelector('[data-terr]'), d = typed[u.key] || {};
        ti.value = d.t || ''; if (ui) ui.value = d.user ?? (u.t.who || '');
        const chk = () => {
          const v = ti.value.trim(), why = !v ? 'Paste a token first' : v.length < 12 ? 'This does not look like a token. Check for missing characters.' : ui && !ui.value.trim() ? 'Enter your Jenkins user ID' : '';
          go.disabled = !!why; go.classList.toggle(u.k === 'prod' ? 'danger' : 'primary', !why); if (why) go.parentNode.setAttribute('data-tip', why); else go.parentNode.removeAttribute('data-tip');
          const e = (typed[u.key] || {}).err || (v && why) || '';
          te.innerHTML = e ? `<div class="callout err st-small">${icon('alert')}<span>${esc(e)}</span></div>` : '';
        };
        const keep = () => { typed[u.key] = { t: ti.value, user: ui ? ui.value : undefined }; chk(); };
        ti.oninput = keep; if (ui) ui.oninput = keep;
        const save = async () => {
          if (go.disabled) return;
          const body = { u: u.k ? u.key : c.id, gia_tri: ti.value, user: ui ? ui.value.trim() : '' };
          keep(); busy[u.key] = true; if (u.k === 'prod') paMark(c.id); redrawConns(); // AC-365: lưu token PROD thì dòng của hộp PROD access kiểm lại ngay
          const r = await JIG.post('/setup/ket-noi/token', body);
          delete busy[u.key];
          if (!r.loi) delete typed[u.key]; else if (typed[u.key]) typed[u.key].err = `${r.loi} The token was not saved.`;
          take(r.m); redrawConns();
          root.querySelector(u.sel)?.classList.add(r.loi ? 'st-shake' : 'st-pulse-ok');
          JIG.toast(r.loi ? `${esc(u.name)}: ${esc(r.loi)}` : `${esc(u.name)}: connected`, r.loi ? 'err' : 'ok');
          if (!r.loi) reloadTools(['ct', 'jk', 'gt', 'ar', 'sm']);
        };
        go.onclick = save;
        [ti, ui].forEach((x) => { if (x) x.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); } }; });
        chk();
      }
      el.querySelector('[data-forget]')?.addEventListener('click', async () => {
        if (!await JIG.confirm({ title: `Forget ${esc(u.name)} token?`, body: `<p>Jig removes it from the Keychain. Screens that need ${esc(u.name)} stop working until you add a new one.</p>`, confirm: 'Forget token', danger: true })) return;
        const r = await JIG.post('/setup/ket-noi/quen', { u: u.k ? u.key : c.id });
        if (r.loi) { JIG.toast(esc(r.loi), 'err'); return; }
        take(r); redrawConns(); JIG.toast(`${esc(u.name)} token removed`, 'info');
      });
      el.querySelector('[data-argo-sso]')?.addEventListener('click', argoSignIn); // M-ST4
      el.querySelector('[data-argo-sso-prod]')?.addEventListener('click', argoProdSignIn); // FR-211, D-18
      el.querySelector('[data-sso]')?.addEventListener('click', awsSignIn);
      el.querySelector('[data-aws-install]')?.addEventListener('click', async () => { const k = await JIG.post('/cai-dat/cai-aws', {}); if (k.loi) JIG.toast(esc(k.loi), 'err'); await refresh(); tick(); });
      el.querySelector('[data-profiles]')?.addEventListener('click', awsProfiles);
    });
  },
  security(b) {
    // L2, Q-M4 (FR-88 của 1.22): mã đang nhớ thì «Code confirmed until HH:MM.» và nút Forget code; ui/chung.js veMaNho điền #ma-nho-cd, #ma-nho-quen
    try { if (typeof W_.veMaNho === 'function') W_.veMaNho(); } catch { /* ngoài trang có ui/chung.js */ }
    b.querySelector('[data-code-change]').onclick = () => codeModal(false);
    b.querySelector('[data-code-forgot]').onclick = () => JIG.confirm({ title: 'Reset the confirmation code?', body: '<p>Jig opens a window outside this page to set a new code. Builds and merges ask for the new code afterwards.</p>', confirm: 'Reset code' }).then((ok) => ok && resetCode());
  },
  appearance(b) {
    const chon = b.querySelector('[data-theme-select]');
    chon.onchange = () => {
      const t = themeCards().find((x) => x.id === chon.value);
      if (!t || t.soon) { themeMark(b); return; } // option khoá không chọn được; phòng khi giá trị lạ
      lookSet({ theme: 'dark', ten_theme: t.id }); try { if (typeof JIG.setTheme === 'function') JIG.setTheme(t.id); } catch { /* lõi chưa có */ } // Q-M9, D-26: app Mac luôn tối; lõi áp theme cho mọi khung (D-41)
      themeMark(b); JIG.toast('Theme applied'); // F-ST1: không vẽ lại pane, focus ở lại ô chọn, màu chuyển mượt (html.jig-doi-theme của ui/theme-dau.js)
    };
    themePaint(b); wireOpts(b);
    b.querySelectorAll('.st-seg input').forEach((r) => { r.onchange = () => {
      const v = r.value, n = r.getAttribute('name');
      if (n === 'size') lookSet({ co: SIZE[v] }); else if (n === 'motion') lookSet({ motion: v });
      else if (n === 'railSide') lookSet({ rail_ben: v === 'right' ? 'phai' : 'trai' }); else if (n === 'sideSide') lookSet({ ben: v === 'right' ? 'phai' : 'trai' });
      JIG.toast({ size: 'Text size changed', motion: 'Motion: ' + v, railSide: 'Rail moved ' + v, sideSide: 'Side panels: ' + v }[n], 'ok');
      moveInk();
    }; });
    b.querySelectorAll('[data-look]').forEach((s) => { s.onchange = () => { if (s.dataset.look === 'termSize') lookSet({ tco: +s.value }); else lookSet({ font: s.value }); draw(); }; });
    b.querySelector('[data-look-reset]').onclick = () => { lookSet({ ...TERM_DEF }); draw(); JIG.toast('Appearance reset'); }; // M-ST6: chỉ phần Terminal; câu toast của prototype (D-13)
  },
  tools(b) {
    const bind = () => b.querySelectorAll('[data-tool]').forEach((r) => {
      const t = M.tools.ds.find((x) => x.n === r.dataset.tool);
      r.querySelector('[data-tool-install]')?.addEventListener('click', async () => {
        const v = await JIG.modal({ title: `Install ${esc(t.n)}`, body: `<p>Run this in Terminal, then press <b>Scan again</b>.</p><pre class="log st-cmd">${esc(t.inst)}</pre>`, actions: [{ label: 'Close', kind: 'ghost', value: null }, { label: `${icon('copy')}Copy command`, kind: 'primary', value: 1 }] });
        if (v) JIG.copy(t.inst, 'Command copied');
      });
      r.querySelector('[data-tool-path]')?.addEventListener('click', async () => {
        let p = '', err = '';
        const v = await JIG.modal({ title: `Path to ${esc(t.n)}`, body: `<div class="st-field"><label>Full path</label><input class="input mono" data-p value="${esc(t.path || '/usr/local/bin/' + t.n)}" spellcheck="false"><small>Jig runs <code>${esc(t.n)} --version</code> to check it.</small></div>`, actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Check and use', kind: 'primary', value: 1 }], onMount: (m) => { const i = m.querySelector('[data-p]'); i.oninput = () => { p = i.value; }; p = i.value; } });
        if (!v) return;
        toolBusy = true; redrawTools();
        const k = await JIG.post('/setup/cong-cu/duong', { ten: t.n, duong: p });
        toolBusy = false; err = k.loi || '';
        await refresh(); redrawTools();
        if (err) JIG.toast(esc(err), 'err'); else JIG.toast(`${esc(t.n)} found at <code>${esc(p)}</code>`);
        reloadTools(['jk', 'sm']);
      });
    });
    const redrawTools = () => { const l = b.querySelector('.st-tools'); l.querySelectorAll('[data-tool]').forEach((r, i) => { const t = M.tools.ds.find((x) => x.n === r.dataset.tool); const n = document.createElement('div'); n.innerHTML = toolRow(t, i); r.replaceWith(n.firstChild); }); bind(); badges(); };
    WIRE._redrawTools = redrawTools;
    bind();
    b.querySelector('[data-tool-scan]').onclick = async (e) => {
      const x = e.currentTarget; x.disabled = true; x.innerHTML = '<span class="spin"></span>Scanning…';
      toolBusy = true; redrawTools();
      const k = await JIG.post('/setup/cong-cu/quet', {});
      toolBusy = false; if (k.ds) M.tools = k; verTry = 0;
      redrawTools(); x.disabled = false; x.innerHTML = icon('refresh') + 'Scan again';
      if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
      const miss = toolsReq().filter((t) => !t.path).length; JIG.toast(miss ? `${miss} tool${miss > 1 ? 's' : ''} still missing` : 'All tools found', miss ? 'warn' : 'ok');
      tick();
    };
    // M-ST14: kéo thả ô để đổi thứ tự rail (FR-125), áp ngay như 1.22
    let drag = '';
    b.querySelectorAll('[data-rail]').forEach((x) => {
      x.ondragstart = (e) => { drag = x.dataset.rail; x.classList.add('st-drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', RAIL_NAME[drag]); } catch { /* DOM giả */ } };
      x.ondragend = () => { drag = ''; x.classList.remove('st-drag'); };
      x.ondragover = (e) => { if (!drag || drag === x.dataset.rail) return; e.preventDefault(); x.classList.add('st-over'); };
      x.ondragleave = () => x.classList.remove('st-over');
      x.ondrop = (e) => { e.preventDefault(); x.classList.remove('st-over'); moveRail(drag, x.dataset.rail); drag = ''; };
      // D-58 (Q-M4, FR-125 của 1.22 có nút Move up/down): bàn phím đổi thứ tự như kéo thả. Option+↑/← lên trước, Option+↓/→ ra sau; focus ở lại công tắc
      x.querySelector('input').addEventListener('keydown', (e) => {
        const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
        if (!e.altKey || !d) return;
        e.preventDefault();
        const t = railOrder(), to = t[t.indexOf(x.dataset.rail) + d];
        if (!to) return;
        moveRail(x.dataset.rail, to); root.querySelector(`[data-rail="${x.dataset.rail}"] input`)?.focus();
      });
    });
  },
  sharing(b) {
    const on = b.querySelector('[data-k="sharing.on"]'), sync = () => b.querySelector('[data-share-list]').classList.toggle('off', !on.checked); // theo nháp, chưa cần Save
    on.addEventListener('input', sync); on.addEventListener('change', sync); sync();
    b.querySelector('[data-share-off]')?.addEventListener('click', async () => {
      if (!await JIG.confirm(M.xuat.bat ? { title: 'Turn off sharing?', body: '<p>Jig stops writing secret names for the DevOps page and removes the file it wrote.</p>', confirm: 'Turn off and remove the file', danger: true }
        : { title: 'Remove the shared file?', body: '<p>Sharing is already off. Jig will try to remove the file it wrote for the DevOps page.</p>', confirm: 'Remove the file', danger: true })) return;
      const r = await JIG.post('/setup/chia-se/tat', {});
      if (r.loi) { JIG.toast(esc(r.loi), 'err'); if (await load()) draw(); return; } // AC-777: cài đặt có thể đã tắt dù còn tệp, đọc lại cho đúng
      ['sharing.on', ...M.du_an_ds.map((p) => 'sharing.p.' + p.ma)].forEach((k) => delete S.draft[k]);
      take(r); draw(); JIG.toast(r.da_xoa ? 'Sharing is off. The shared file was removed.' : 'Sharing is off.', 'info');
    });
  },
};
function moveRail(from, to) {
  const t = railOrder(), i = t.indexOf(from), j = t.indexOf(to);
  if (i < 0 || j < 0 || i === j) return;
  t.splice(i, 1); t.splice(j, 0, from); lookSet({ thu_tu: t }); draw();
  JIG.toast(`${RAIL_NAME[from]} is now number ${j + 1}.`);
}
function redrawConns() { if (tab !== 'connections') { badges(); return; } const b = root.querySelector('.st-body'), g = b.querySelector('.st-conns'); if (!g) return; const n = document.createElement('div'); n.innerHTML = connsHtml(); 
  // Đang gõ token mà thẻ vẽ lại (đơn vị khác Test xong, chờ đăng nhập Argo): giữ con trỏ ở đúng ô
  const a = document.activeElement, box = a && g.contains(a) && a.matches('[data-t],[data-uid]') ? a.closest('[data-u]').dataset.u : '', f = box && (a.matches('[data-t]') ? '[data-t]' : '[data-uid]'), at = box && [a.selectionStart, a.selectionEnd];
  g.replaceWith(n.firstChild); WIRE.connections(b); badges(); redrawProd();
  const i = box && root.querySelector(`[data-u="${box}"] ${f}`); if (i && !i.disabled) { i.focus({ preventScroll: true }); try { i.setSelectionRange(...at); } catch { /* DOM giả */ } }
}
// ── AC-365 (FR-233): hộp «PROD access» đầu tab Connections. Chỉ hiện trạng thái C-PROD-1 của cau/prod_access.py (M.prod_access của /setup/m, GET /setup/prod);
// Jig không giữ phiên PROD. Mỗi dòng: ✓ + danh tính, hay ! + lý do bằng chữ + nút sửa tại chỗ; Check kiểm lại một nguồn (POST /setup/prod/kiem).
// Hộp vẽ lại riêng ([data-prod-box]) để chữ đang gõ trong ô token không mất. Đích #setup/prod-<nguon> (shell jigMoSetup → moO) cuộn tới dòng và focus nút sửa.
const PA = ['jenkins', 'argo', 'aws', 'keycloak'];
const PA_FIX = { jenkins: 'Edit token', argo: 'Edit token', aws: 'Sign in AWS', keycloak: 'Edit login' }; // Keycloak: «Edit login» mở ngăn kéo Keycloak của màn API (#api/keycloak, AC-387)
const PA_BAD = ['thieu', 'tu_choi', 'het_phien', 'loi'];
const prodOf = (id) => { const x = /^(?:setup:)?prod[-:](jenkins|argo|aws|keycloak)$/.exec(String(id || '')); return x ? x[1] : ''; };
const paRow = (n) => ((M && M.prod_access && M.prod_access.ds) || []).find((r) => r.nguon === n) || { nguon: n, trang_thai: 'chua_kiem', ly_do: 'Not checked yet.' };
const paName = (n) => (n === 'aws' ? (awsMap().PROD || awsOf('PROD') ? `AWS profile ${awsMap().PROD || awsOf('PROD')}` : 'AWS PROD profile') : { jenkins: 'Jenkins PROD token', argo: 'Argo PROD token', keycloak: 'Keycloak PROD (API)' }[n]);
function paLine(n) {
  const r = paRow(n), tt = r.trang_thai, bad = PA_BAD.includes(tt), name = esc(paName(n));
  const ico = tt === 'san_sang' ? icon('check') : tt === 'dang_kiem' ? '<span class="spin"></span>' : bad ? icon('alert') : '<span class="dot"></span>';
  const msg = tt === 'san_sang' ? esc(r.danh_tinh || 'Ready') : tt === 'dang_kiem' ? 'Checking access…' : tt === 'khong_dung' ? esc(r.ly_do || 'Not set up for PROD.') : esc(r.ly_do || 'Not checked yet.');
  const again = r.kiem_lai && tt !== 'dang_kiem' ? '<span class="faint st-small" data-pa-again><span class="spin"></span>Checking again…</span>' : '';
  const btns = tt === 'khong_dung' ? '' : `${bad ? `<button class="btn sm primary" data-prod-fix="${n}">${PA_FIX[n]}</button>` : ''}<button class="btn sm ghost" data-prod-check="${n}" ${tt === 'dang_kiem' ? 'disabled' : ''}>Check</button>`;
  return `<div class="st-pa-row ${tt === 'san_sang' ? 'ok' : bad ? 'bad' : tt === 'dang_kiem' ? 'run' : 'idle'}" data-prod-row="${n}" data-tt="${tt}" tabindex="-1"><span class="st-pa-ico">${ico}</span><b>${name}</b><span class="st-pa-msg" data-pa-msg>${msg}</span>${again}<span class="grow"></span>${btns}</div>`;
}
function prodBox() {
  const v = (M && M.prod_access) || { ds: [], san_sang: 0, tong: 0 }, none = PA.every((n) => paRow(n).co === false); // AC-419: không nguồn PROD nào được cấu hình (co của prod_access.view)
  return `<section class="card st-pa" data-prod-box aria-label="PROD access"><div class="st-pa-head"><h3>${icon('shield')}PROD access</h3><span class="faint st-small">Status only. Jig does not hold a PROD session.</span><span class="grow"></span>${none ? '' : `<span class="badge ${v.tong && v.san_sang === v.tong ? 'ok' : 'warn'}" data-pa-sum>${v.san_sang}/${v.tong} ready</span>`}</div>
    ${none ? `<p class="faint st-small" data-pa-none>No PROD source is set up. Add a Jenkins or Argo PROD address in General, or an AWS PROD profile in Workspaces.</p>` : `<div class="st-pa-list">${PA.map(paLine).join('')}</div>`}</section>`;
}
function wireProd(box) {
  box.querySelectorAll('[data-prod-check]').forEach((x) => { x.onclick = () => paCheck(x.dataset.prodCheck); });
  box.querySelectorAll('[data-prod-fix]').forEach((x) => { x.onclick = () => paFix(x.dataset.prodFix); });
}
// Vẽ lại riêng hộp (không đụng thẻ) khi nội dung đổi; giữ focus ở đúng nút của đúng dòng. Không đổi thì để nguyên (giữ cuộn, nhấn của focusProd)
let paLast = '';
function redrawProd() {
  if (tab !== 'connections' || !root) return;
  const old = root.querySelector('[data-prod-box]'), h = prodBox(); if (!old || h === paLast) return;
  paLast = h;
  const a = document.activeElement, at = a && old.contains(a) ? a.closest('[data-prod-row]') : null, which = at && (a.matches('[data-prod-fix]') ? '[data-prod-fix]' : a.matches('[data-prod-check]') ? '[data-prod-check]' : '');
  const n = document.createElement('div'); n.innerHTML = h; const box = n.firstChild; old.replaceWith(box); wireProd(box);
  if (at) { const row = box.querySelector(`[data-prod-row="${at.dataset.prodRow}"]`), on = (sel) => [...row.querySelectorAll(sel)].find((x) => !x.disabled), f = (which && on(which)) || on('button') || row; f.focus({ preventScroll: true }); }
}
// Dòng đang kiểm ngay ở trang (trước khi cầu trả), như lúc lưu token PROD
function paMark(n) {
  if (!M || !M.prod_access || !PA.includes(n)) return;
  M.prod_access = { ...M.prod_access, ds: (M.prod_access.ds || []).map((r) => (r.nguon === n && r.trang_thai !== 'khong_dung' ? { ...r, trang_thai: 'dang_kiem', ly_do: 'Checking access…' } : r)) };
}
async function paCheck(n) {
  paMark(n); redrawProd();
  const v = await JIG.post('/setup/prod/kiem', { nguon: n });
  if (!v || v.loi || !Array.isArray(v.ds)) { JIG.toast(esc((v && v.loi) || 'Jig cannot be reached.'), 'err'); return; }
  M.prod_access = v; paEnd = 0; redrawProd(); paTick();
}
function paFix(n) {
  if (n === 'aws') { (async () => { await awsSignIn(); if (M.conn.aws.ok) await paCheck('aws'); })(); return; }
  if (n === 'keycloak') { try { W_.top.location.hash = 'api/keycloak'; } catch { W_.location.hash = 'api/keycloak'; } return; }
  // Jenkins, Argo: phần PROD của thẻ, focus ô token (Jenkins chưa có User ID thì ô User ID); chưa có địa chỉ thì nút Set in General
  const part = root.querySelector(`[data-u="${n}:prod"]`); if (!part) return;
  const uid = part.querySelector('[data-uid]'), on = (sel) => [...part.querySelectorAll(sel)].find((x) => !x.disabled), f = (uid && !uid.disabled && !String(uid.value || '').trim() ? uid : null) || on('[data-t]') || part.querySelector('[data-goto-ep]') || on('button');
  part.scrollIntoView({ block: 'center' }); part.classList.add('st-pulse-ok'); setTimeout(() => part.classList.remove('st-pulse-ok'), 900);
  f?.focus({ preventScroll: true });
}
function focusProd(n) {
  if (tab !== 'connections' || !root) return;
  const row = root.querySelector(`[data-prod-row="${n}"]`) || root.querySelector('[data-prod-box]'); if (!row) return;
  row.scrollIntoView({ block: 'center' }); row.classList.remove('st-pulse-ok'); void row.offsetWidth; row.classList.add('st-pulse-ok');
  (row.querySelector('[data-prod-fix]') || [...row.querySelectorAll('[data-prod-check]')].find((x) => !x.disabled) || row).focus({ preventScroll: true });
}
// Còn dòng dang_kiem hay kiem_lai: hỏi lại GET /setup/prod mỗi 2 s, tối đa 30 s (prod_access kiểm ở nền, /setup/prod không chặn)
let paT = 0, paEnd = 0;
function paTick() {
  clearTimeout(paT);
  const busyRow = ((M && M.prod_access && M.prod_access.ds) || []).some((r) => r.trang_thai === 'dang_kiem' || r.kiem_lai);
  if (!busyRow) { paEnd = 0; return; }
  if (!paEnd) paEnd = Date.now() + 30000; else if (Date.now() >= paEnd) { paEnd = 0; return; } // hết 30 s: dừng; lần take() sau mở lượt mới
  paT = setTimeout(async () => {
    if (!root || !root.isConnected || !M) return;
    const v = await JIG.get('/setup/prod');
    if (v && !v.loi && Array.isArray(v.ds)) { M.prod_access = v; redrawProd(); }
    paTick();
  }, 2000);
}
function gotoEp(k) {
  go('general');
  setTimeout(() => { const i = root.querySelector(`[data-k="general.ep.${k}"]`); if (!i) return; i.scrollIntoView({ block: 'center', behavior: 'smooth' }); i.focus({ preventScroll: true }); i.closest('.st-ep-cell').classList.add('st-pulse-ok'); }, 80);
}
async function refresh() { if (await load()) { if (['connections', 'security', 'tools'].includes(tab)) draw(); else badges(); } }
// Đọc lại khi có việc đang chờ (đăng nhập Argo, AWS, cài AWS tools) hay phiên bản công cụ còn đang hỏi
function tick() {
  clearTimeout(poll);
  const c = M && M.conn, wait = c && (c.argo.np.dang || c.argo.prod.dang || c.aws.dang || argoWait > Date.now()), ver = M && M.tools.v_cho && verTry < 3;
  if (!wait && !ver) return;
  poll = setTimeout(async () => {
    if (!root || !root.isConnected) return;
    if (ver) verTry++;
    if (await peek()) {
      const c2 = M.conn, still = c2.argo.np.dang || c2.argo.prod.dang || c2.aws.dang || argoWait > Date.now() || (M.tools.v_cho && verTry < 3);
      if (!still && !(await load())) { tick(); return; }
      if (tab === 'connections' && wait) redrawConns(); else if (!still && tab === 'tools' && WIRE._redrawTools && !toolBusy) WIRE._redrawTools(); badges();
    }
    tick();
  }, wait ? 1500 : 2500);
}
async function argoSignIn() {
  const t = M.conn.argo.np, w = (() => { try { return W_.webkit.messageHandlers.argoDangNhap; } catch { return null; } })();
  if (t.dang) { if (t.kieu === 'app') { try { w && w.postMessage('huy'); } catch { /* bỏ */ } await JIG.post('/argo/app', { trang: 'huy' }); } else await JIG.post('/setup/argo/huy', {}); argoWait = 0; }
  else if (w) { argoWait = Date.now() + 10000; argoVia = 'chrome'; try { w.postMessage('mo'); } catch { /* bỏ */ } }
  else { argoVia = 'cau'; const k = await JIG.post('/setup/argo/dang-nhap', {}); if (k.loi) JIG.toast(esc(k.loi), 'err'); else argoWait = Date.now() + 10000; }
  await load(); redrawConns(); tick();
}
// Sign in to Argo của phần PROD (D-18): cầu mở trang SSO của Argo PROD trong trình duyệt, chờ nền rồi giữ token trong Keychain; bấm lần nữa là huỷ
async function argoProdSignIn() {
  const t = M.conn.argo.prod;
  if (t.dang) await JIG.post('/setup/argo-prod/huy', {});
  else { const k = await JIG.post('/setup/argo-prod/dang-nhap', {}); if (k.loi) JIG.toast(esc(k.loi), 'err'); }
  await load(); redrawConns(); tick();
}
async function awsSignIn() {
  const t = M.conn.aws;
  if (t.dang) { await JIG.post('/cai-dat/aws/huy', {}); await refresh(); return; }
  const k = await JIG.post('/cai-dat/aws/dang-nhap', {});
  if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
  await peek(); redrawConns();
  const wait = async () => { for (let n = 0; n < 240 && M.conn.aws.dang; n++) { await new Promise((r) => setTimeout(r, 1500)); if (!root.isConnected) return false; await peek(); } return true; };
  if (!(await wait())) return;
  await load(); redrawConns();
  if (M.conn.aws.ok) JIG.toast('AWS SSO: signed in'); else if (M.conn.aws.loi) JIG.toast(esc(M.conn.aws.loi), 'err');
}
// Profiles…: profile theo env của workspace, và đường 1.22 thêm profile từ danh sách account (List accounts, tick, Add profiles)
// Hộp chỉ hiển thị; gán profile ở form của workspace đang dùng (nút Choose per env mở form, hiện cả khi chưa đăng nhập SSO).
async function awsProfiles() {
  const pf = (e) => val(`workspaces.${W.id}.${e}`) || '';
  let toEnv = false;
  await JIG.modal({
    title: `${brand('amazonaws', 20)} AWS profiles`, width: 560,
    body: `<div class="list">${mapEnvs().map((e) => `<div class="row" style="grid-template-columns:90px 1fr auto">${chip(e)}<code>${esc(pf(e) || '—')}</code><span class="badge ${e === 'PROD' ? 'err' : pf(e) ? 'ok' : ''}">${e === 'PROD' ? 'Separate profile' : pf(e) ? 'Ready' : 'Not chosen'}</span></div>`).join('')}</div><div style="display:flex;align-items:center;gap:10px;margin-top:12px"><p class="st-small faint grow" style="margin:0" data-env-hint>Each workspace chooses its own profile per env.</p><button class="btn sm" data-env-go>Choose per env</button></div><div data-acc style="margin-top:12px"><button class="btn sm" data-acc-ds ${M.conn.aws.ok ? '' : 'disabled data-tip="Sign in with SSO first"'}>List accounts…</button></div>`,
    onMount(m, done) {
      m.querySelector('[data-env-go]').onclick = () => { toEnv = true; done(null); };
      const box = m.querySelector('[data-acc]');
      m.querySelector('[data-acc-ds]').onclick = async () => {
        box.innerHTML = '<div class="skel" style="width:60%"></div>';
        const k = await JIG.post('/cai-dat/aws/ds', {});
        if (k.loi) { box.innerHTML = `<div class="callout err st-small">${icon('alert')}<span>${esc(k.loi)}</span></div>`; return; }
        box.innerHTML = `<p class="st-small faint">Tick the accounts you work with and choose a role with Secrets Manager access.</p><div class="list">${k.ds.map((a, i) => `<div class="row" style="grid-template-columns:24px 1fr 1fr 1fr"><span ${a.da_co.length ? 'data-tip="Profile already added"' : ''}><input type="checkbox" class="check" data-a="${i}" ${a.da_co.length ? 'disabled checked title="Profile already added"' : ''} aria-label="${esc(a.ten)}"></span><span class="st-small">${esc(a.ten)} · ${esc(a.id)}</span><select class="select" data-r="${i}" ${a.da_co.length ? 'disabled' : ''}>${a.roles.map((r) => `<option>${esc(r)}</option>`).join('')}</select><input class="input mono" data-n="${i}" value="${esc(a.da_co[0] || a.goi_y)}" ${a.da_co.length ? 'disabled' : ''} aria-label="Profile name for ${esc(a.ten)}"></div>`).join('')}</div><div style="margin-top:10px"><button class="btn sm primary" data-acc-add>Add profiles</button></div>`;
        box.querySelector('[data-acc-add]').onclick = async () => {
          const ds = k.ds.map((a, i) => ({ a, i })).filter(({ i }) => { const c = box.querySelector(`[data-a="${i}"]`); return c.checked && !c.disabled; }).map(({ a, i }) => ({ account: a.id, role: box.querySelector(`[data-r="${i}"]`).value, ten: box.querySelector(`[data-n="${i}"]`).value.trim() }));
          if (!ds.length) { JIG.toast('Tick at least one account.', 'warn'); return; }
          const r = await JIG.post('/cai-dat/aws/them', { ds });
          if (r.loi) { JIG.toast(esc(r.loi), 'err'); return; }
          JIG.toast('Added: ' + esc(r.them.join(', '))); await load();
        };
      };
    },
  });
  if (!toEnv) { draw(); return; }
  go('workspaces');
  wsForm(M.ws.ds.find((w) => w.ma === W.ma) || ALL_WS(), true);
}

// Kết quả tìm Project từ link GitLab: dòng tóm tắt của prototype, rồi bảng repo và ô tên, mã, tag của 1.22 (L2, Q-M4)
const BC = { link: ['ok', 'link matches'], duong: ['ok', 'path matches'], ten: ['warn', 'name only'], gan: ['warn', 'similar name'], nhieu: ['err', 'several found'], khong: ['err', 'not found'] };
// D-74 (D-19, FR-141, AC-212): mức Code check từng repo của Find và dòng tóm tắt, như 1.22 (cầu trả hang[].kha_nang, kha_nang của /du-an/tim)
const KN = { co_the: ['ok', 'can compare'], mot_phan: ['warn', 'partial'], chua_ho_tro: ['', 'not supported'], chua_danh_gia: ['', 'not checked'] };
const knLevel = (x) => (x && x.muc === 'chua_danh_gia' && x.trong ? ['', 'empty repo'] : KN[(x || {}).muc] || ['', 'not checked']);
const knBadge = (x) => { const [c, t] = knLevel(x); const tip = x ? [x.ly_do, ...(x.bang_chung || [])].filter(Boolean).join('\n') : ''; return `<span class="badge${c ? ' ' + c : ''}" data-kn-muc${tip ? ` title="${esc(tip)}"` : ''}>${esc(t)}</span>`; };
function knLine(ds, all) {
  const n = (f) => ds.filter(f).length, co = n((x) => x && x.muc === 'co_the'), mp = n((x) => x && x.muc === 'mot_phan'), tr = n((x) => x && x.muc === 'chua_danh_gia' && x.trong), kh = ds.length - co - mp - tr;
  const parts = [co + ' can compare', mp + ' partial', ...(tr ? [tr + (tr === 1 ? ' empty repo' : ' empty repos')] : []), ...(kh ? [kh + ' not compared'] : [])];
  return 'Code check: ' + parts.join(', ') + '.' + (all && all.doi_chieu_goi_y ? ' Compare with code turns on for a new project when you save.' : ' No repo Jig can compare yet.');
}
// own: Project đã có trong Jig của link này (null: Project mới). scope: Project đang dùng lúc quét, bảng quét ở cầu nằm theo nó (cầu chỉ nhận header của Project trong workspace đang dùng; Project đích đi trong nội dung). Form workspace lưu; ở đây chỉ chọn.
function foundRows(out, k, own, scope, changed) {
  const hang = k.hang || [], chon = new Set(hang.filter((h) => h.jenkins && (own && hang.some((x) => x.trong) ? h.trong : ['link', 'duong', 'ten'].includes(h.bang_chung))).map((h) => h.repo));
  const name = String(k.goi_y || ''), jobs = hang.filter((h) => h.jenkins).length, prodJobs = hang.filter((h) => (h.envs || []).includes('PROD')).length;
  const awsEnvs = envSort(hang.flatMap((h) => (h.envs || []).map((e) => String(e).toUpperCase()))); // D-19 (Q-M4): Find AWS profiles… của 1.22 theo env của repo tìm được
  const id0 = name.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/^[-_]+/, '').slice(0, 60);
  let id = id0; for (let i = 2; M.du_an_ds.some((p) => p.ma === id); i++) id = `${id0}-${i}`;
  out.innerHTML = `<div class="st-found stagger"><div style="--i:0">${brand('gitlab', 18)}<b>${esc(name)}</b><span class="badge ok">${icon('check')}Found</span><span class="faint st-small">${hang.length} repos · ${jobs} with Jenkins jobs${prodJobs ? ` · ${prodJobs} on PROD` : ''}</span></div>${own ? `<div style="--i:1" class="faint st-small">Already in Jig as ${esc(own.ten)}. Saving updates its repos.</div>` : ''}
    <div class="st-found-repos"><div class="list">${hang.map((h, i) => `<div class="row"><input type="checkbox" class="check" data-r="${i}" ${chon.has(h.repo) ? 'checked' : ''} ${h.jenkins ? '' : 'disabled title="No Jenkins job for this repo"'} aria-label="${esc(h.repo)}"><b class="mono st-small">${esc(h.repo)}${own && h.trong ? ' <span class="badge">in project</span>' : ''}</b><span class="st-small faint" title="${esc(h.jenkins || '')}">${esc((h.envs || []).join(' ') || '—')}<span data-keys="${i}"></span></span><span class="badge ${(BC[h.bang_chung] || ['', ''])[0]}">${esc((BC[h.bang_chung] || ['', h.bang_chung])[1])}</span><span data-kn-i="${i}">${k.dang_quet ? '<span class="badge"><span class="spin"></span>checking</span>' : knBadge(h.kha_nang)}</span></div>`).join('')}</div><p class="faint st-small" data-kn>${k.dang_quet ? 'Code check runs in the background. You can save now; if it fails, Compare with code checks again.' : esc(knLine(hang.map((h) => h.kha_nang), k.kha_nang))}</p>
    <div class="st-grid2"><div class="st-field"><label for="st-np-tag">AWS project tag</label><input class="input mono" id="st-np-tag" value="${esc(own ? own.tag : id0.split('-')[0])}" ${own ? 'disabled' : ''} spellcheck="false" autocomplete="off"></div></div>
    ${awsEnvs.length ? `<div class="st-add" data-aws-find><div class="st-field"><label for="st-np-env">AWS environment</label><select class="select" id="st-np-env">${awsEnvs.map((e) => `<option value="${esc(e.toLowerCase())}">${esc(e)}</option>`).join('')}</select></div><button class="btn ghost sm" data-find-aws>${icon('search')}Find AWS profiles…</button><select class="select mono" data-aws-prof aria-label="AWS profile" hidden></select><button class="btn sm" data-count-keys hidden>Count keys</button></div><p class="faint st-small" data-aws-msg role="status"></p>` : ''}</div></div>`;
  const picked = () => hang.filter((h, i) => h.jenkins && out.querySelector(`[data-r="${i}"]`).checked), tagBox = out.querySelector('#st-np-tag');
  out.querySelectorAll('[data-r]').forEach((x) => { x.onchange = changed; }); tagBox.addEventListener('change', changed);
  // D-19, D-42: Setup 1.22 «Find AWS profiles…» rồi «Count keys» (/du-an/sm): profile có secret của env, đếm tên key theo repo (chỉ đọc tên, không value)
  const fa = out.querySelector('[data-find-aws]');
  if (fa) {
    const env = out.querySelector('#st-np-env'), prof = out.querySelector('[data-aws-prof]'), cnt = out.querySelector('[data-count-keys]'), msg = out.querySelector('[data-aws-msg]');
    const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('faint', !bad); msg.style.color = bad ? 'var(--err-ink)' : ''; };
    const reset = () => { prof.hidden = true; cnt.hidden = true; prof.replaceChildren(); out.querySelectorAll('[data-keys]').forEach((x) => { x.textContent = ''; }); say(''); };
    env.onchange = reset; tagBox.addEventListener('input', reset);
    fa.onclick = async () => {
      reset(); fa.disabled = true; say('Finding AWS profiles…');
      const r = await projPost('/du-an/sm', { env: env.value, tag: tagBox.value.trim() }, scope);
      fa.disabled = false; if (!out.isConnected) return;
      if (r.loi) { say(r.loi, true); return; }
      prof.innerHTML = (r.profile || []).map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join(''); prof.hidden = false; cnt.hidden = false;
      say('Confirm the profile, then count keys. Only key names are read.'); prof.focus();
    };
    cnt.onclick = async () => {
      cnt.disabled = true; say('Reading key names…');
      const r = await projPost('/du-an/sm', { env: env.value, tag: tagBox.value.trim(), profile: prof.value }, scope);
      cnt.disabled = false; if (!out.isConnected) return;
      if (r.loi) { say(r.loi, true); return; }
      hang.forEach((h, i) => { const n = (r.so || {})[h.repo]; const x = out.querySelector(`[data-keys="${i}"]`); if (x) x.textContent = n == null ? '' : ` · ${n} key${n === 1 ? '' : 's'}`; });
      say(`Account ${r.account || '—'}. ${+r.khac || 0} more keys carry this project tag but match no repo.`);
    };
  }
  const KH = /^[a-z0-9][a-z0-9_-]{0,63}$/;
  return {
    own, scope, id, name: own ? own.ten : name ? name[0].toUpperCase() + name.slice(1) : '',
    repos: () => picked().map((h) => h.repo), tag: () => tagBox.value.trim(), envs: () => envSort(picked().flatMap((h) => (h.envs || []).map((e) => String(e).toUpperCase()))),
    why: () => (!picked().length ? 'Tick at least one repo that has a Jenkins job.' : !KH.test(tagBox.value.trim()) ? 'AWS project tag uses lowercase letters, numbers and dashes.' : !KH.test(id) ? 'This link has no usable project name.' : ''),
    fill(v) {
      if (!v.kha_nang || !out.querySelector('[data-kn]')) return;
      hang.forEach((h, i) => { h.kha_nang = v.kha_nang[h.repo]; out.querySelector(`[data-kn-i="${i}"]`).innerHTML = knBadge(h.kha_nang); });
      out.querySelector('[data-kn]').textContent = knLine(hang.map((h) => h.kha_nang), v.tong);
    },
  };
}

const TOOL_FRAMES = ['ct', 'jk', 'gt', 'ar', 'sm', 'ap'];
// Tiến độ của một lượt Find: số thật từ cầu (/du-an/tim/tien-do), không có phần trăm đoán. Dựng một lần rồi sửa tại chỗ để spinner và thanh không giật về đầu.
const SCAN_WHY = { chua_dat: 'no address', token: 'no token, or it was rejected', mang: 'cannot be reached' };
function scanBox(box, onCancel) {
  const t0 = Date.now(), row = (id, name, ico) => `<div class="st-scan-row" data-s="${id}"><span class="st-scan-st"><span class="dot"></span></span>${brand(ico, 16)}<b>${name}</b><span class="st-scan-v faint">Waiting</span></div>`;
  box.innerHTML = `<div class="st-scan" role="group" aria-label="Search progress">${row('gl', 'GitLab', 'gitlab')}${row('jk', 'Jenkins', 'jenkins')}
    <div class="st-scan-foot"><span class="st-scan-bar"><i></i></span><span class="faint mono st-small" data-scan-t>0:00</span><button type="button" class="btn sm ghost" data-scan-x>Cancel</button></div><p class="st-small faint" role="status" data-scan-say>Reading GitLab…</p></div>`;
  const q = (x) => box.querySelector(x), ok = new Set();
  const set = (id, state, html) => {
    const r = q(`[data-s="${id}"]`), st = r.querySelector('.st-scan-st'), v = r.querySelector('.st-scan-v');
    if (r.dataset.st !== state) { r.dataset.st = state; st.innerHTML = state === 'run' ? '<span class="spin"></span>' : state === 'ok' ? icon('check') : '<span class="dot"></span>'; }
    if (r.dataset.html !== html) { r.dataset.html = html; v.innerHTML = html; }
  };
  const say = (t) => { const x = q('[data-scan-say]'); if (x.textContent !== t) x.textContent = t; };
  q('[data-scan-x]').onclick = onCancel;
  const tick = setInterval(() => { if (!box.isConnected || !q('[data-scan-t]')) { clearInterval(tick); return; } const n = Math.floor((Date.now() - t0) / 1000); q('[data-scan-t]').textContent = `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; }, 500);
  return {
    stop: () => clearInterval(tick),
    draw(v) {
      if (!q('.st-scan')) return;
      const n = v.repos || 0, env = v.env || {}, r = v.rong || {};
      set('gl', n ? 'ok' : 'run', n ? `${n} repo${n === 1 ? '' : 's'}` : 'Reading repos…');
      const chips = Object.entries(env).filter(([, x]) => x.dang || x.thay || x.loi).map(([e, x]) => {
        if (!x.dang) ok.add(e);
        const t = x.dang ? '<span class="spin"></span>' : x.loi && !x.thay ? esc(SCAN_WHY[x.loi] || 'could not be read') : `${x.thay}/${n}`;
        return `<span class="st-env st-scan-env ${x.dang ? 'run' : x.loi ? 'bad' : x.thay < n ? 'part' : ''}" style="--c:${JIG.ENV_C[e] || 'var(--idle)'}" ${!x.dang && x.thieu && x.thieu.length && !x.loi ? `title="${esc('No job: ' + x.thieu.join(', '))}"` : ''}>${esc(e)} ${t}</span>`;
      });
      const wide = r.tong && r.xong < r.tong ? `<span class="faint">Searching other folders for ${r.repo} repo${r.repo === 1 ? '' : 's'}: ${r.xong}/${r.tong}</span>` : '';
      set('jk', n ? 'run' : '', chips.join('') + wide || (n ? 'Reading environments…' : 'Waiting'));
      q('.st-scan-bar i').style.transform = `scaleX(${(((n ? 1 : 0) + Math.min(7, ok.size)) / 9).toFixed(3)})`;
      say(n ? 'Reading Jenkins…' : 'Reading GitLab…');
    },
  };
}

// Đường GitLab của một link: so với nhóm GitLab của Project đã có
const linkPath = (v) => { try { return decodeURIComponent(new URL(v).pathname).replace(/\/-\/.*$/, '').replace(/^\/+|\/+$/g, '').replace(/\.git$/, '').toLowerCase(); } catch { return ''; } };

// Một lượt Find trong form workspace. Chỉ đợi GitLab và Jenkins. Cancel, đóng form hay rời trang thì cầu giết mọi tiến trình con và không lưu gì. Đã lưu Project thì quét mã chạy nốt ở nền.
// o: { owner(link) Project đã có của link hay null, state() form vẽ lại }. Trả { result, running, saved(), close() }.
function projFinder(m, o) {
  const input = m.querySelector('#st-gl'), prog = m.querySelector('[data-proj-prog]'), out = m.querySelector('[data-proj-res]'), btn = m.querySelector('[data-proj-find]');
  let run = null; // { id, box }
  const F = { result: null, running: false };
  const err = (t) => { prog.innerHTML = ''; out.innerHTML = `<div class="callout err st-small">${icon('alert')}<span>${esc(t)}</span></div>`; };
  const end = () => { if (run) run.box.stop(); run = null; btn.disabled = false; };
  const drop = () => { F.result = null; F.running = false; out.innerHTML = ''; };
  const cancel = () => { if (!run) return; const id = run.id; end(); prog.innerHTML = ''; drop(); JIG.post('/du-an/tim/huy', { luot: id }); };
  const find = async () => {
    const v = input.value.trim();
    if (!/^https?:\/\/[^/]+\/.+/.test(v)) { err(`Paste a GitLab group or project link, like ${M.addr['general.gitlab'].url || 'https://gitlab.example.com'}/group/project`); input.focus(); return; }
    cancel(); drop(); btn.disabled = true; F.running = true;
    const own = o.owner(v), scope = M.du_an.ma, me = { id: Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8).padEnd(6, '0')).join('') };
    me.box = scanBox(prog, () => { cancel(); out.innerHTML = '<p class="faint st-small" role="status">Cancelled. Nothing was saved.</p>'; o.state(); input.focus(); });
    run = me; o.state();
    let found = false;
    const poll = async () => {
      while (run === me) {
        const t = await JIG.get('/du-an/tim/tien-do?luot=' + me.id);
        if (run !== me) return;
        if (!t.loi && !t.cho) { if (!found) me.box.draw(t); else if (t.ma && t.ma.het) { F.result && F.result.fill(t); end(); return; } }
        await JIG.sleep(500);
      }
    };
    const k = projPost('/du-an/tim', { link: v, luot: me.id, ma: own ? own.ma : '' }, scope); poll();
    const r = await k;
    if (run !== me) return; // đã Cancel
    F.running = false;
    if (r.loi) { end(); err(r.loi); o.state(); return; }
    found = true; btn.disabled = false;
    F.result = foundRows(out, r, own, scope, o.state); F.result.link = v;
    me.box.stop(); prog.innerHTML = ''; if (!r.dang_quet) end(); // quét mã chạy nốt ở nền, người dùng không phải đợi
    o.state();
  };
  btn.onclick = find; input.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault?.(); find(); } };
  input.addEventListener('input', () => { if (F.result && input.value.trim() !== F.result.link) { if (run) cancel(); else drop(); } }); // link đổi thì bảng cũ không còn của nó
  W_.addEventListener('pagehide', cancel);
  F.saved = () => { const later = !!run; end(); prog.innerHTML = ''; drop(); return later; }; // Project đã lưu: không huỷ quét mã
  F.close = () => { W_.removeEventListener('pagehide', cancel); cancel(); };
  return F;
}

// Form workspace (FR-129, M-ST15): một workspace là một Project. Tên, màu, link GitLab (New: Find; Edit: sửa link hay quét lại), profile AWS theo env, công cụ. Lưu một lần.
// D-80 (FR-245, AC-417, M-ST18): không còn ô PROD; hàng profile AWS PROD luôn có, chọn «—» là bỏ profile PROD.
// All projects là có sẵn: đổi profile AWS, quét lại mã và xoá Project khỏi Jig. atAws: mở form rồi đứng ở ô profile đầu (Connections › Profiles… › Choose per env).
async function wsForm(w, atAws = false) {
  const all = !!w && !w.ma;
  const f = w ? { ma: w.ma, ten: w.ten, mau: w.mau, du_an: [...w.du_an], cong_cu: [...w.cong_cu] } : { ma: '', ten: '', mau: [1, 2, 3, 4, 5, 6, 7].slice(0, M.ws.so_mau).find((i) => !M.ws.ds.some((x) => x.mau === i)) || 1, du_an: [], cong_cu: [...RAIL] };
  const aws = {}; let prodSent = false, changed = false, finder = null, later = null; // later: đã đổi repo; true là quét mã còn chạy nốt
  // aws: chỉ phần người dùng đã chạm; prodSent: profile PROD đã đổi (đặt hay xoá) thì nạp lại các màn
  const projOf = (ma) => M.du_an_ds.find((p) => p.ma === ma), first = w && !all ? w.du_an[0] : '', rest = all ? [] : f.du_an.slice(1); // rest: workspace cũ có nhiều Project, giữ nguyên
  const gl = () => (M.addr['general.gitlab'].url || '').replace(/\/+$/, ''), linkOf = (p) => (p && p.nhom && gl() ? `${gl()}/${p.nhom}` : '');
  let link0 = all ? '' : linkOf(projOf(f.du_an[0]));
  // Project của workspace sau khi lưu: theo bảng Find nếu có, không thì Project đang gán
  const target = () => { const r = finder && finder.result; if (!r) return projOf(f.du_an[0]); return { ...(r.own || {}), ma: r.own ? r.own.ma : r.id, tag: r.tag(), envs: [...((r.own && r.own.envs) || []), ...r.envs().filter((e) => e !== 'PROD')] }; };
  const projects = () => (all ? M.du_an_ds : [target(), ...rest.map(projOf)].filter(Boolean));
  const savedMap = () => ((f.ma || all) && !swapped() ? (M.aws_env || {})[f.ma || 'all'] || {} : {});
  const swapped = () => !!first && (target() || {}).ma !== first;
  // env thấp của Project, rồi hàng PROD luôn có (AC-417); env không khai thì không đoán profile theo tag
  const envs = () => [...envSort(projects().flatMap((p) => (p.envs || []).map((e) => String(e).toUpperCase()))).filter((e) => e !== 'PROD'), ...(projects().length ? ['PROD'] : [])];
  const savedAws = (e) => { const x = savedMap(); return e in x ? x[e] : awsGuess(e, projects()); };
  const projRow = (p) => `<div class="st-wsp" data-proj="${esc(p.ma)}"><span class="st-wsp-t grow"><b>${esc(p.ten)}</b><span class="faint st-small">${esc(p.nhom || p.ma)} · ${p.so_repo} repos · AWS tag <code>${esc(p.tag)}</code>${p.co_san ? ' · built in' : ` · Compare with code ${p.doi_chieu ? 'on' : 'off'}`}</span></span>${p.co_san ? '' : `<button type="button" class="btn sm ghost" data-proj-rescan>${icon('refresh')}Rescan code</button><button type="button" class="btn sm ghost icon" data-proj-del data-tip="Delete from Jig" aria-label="Delete ${esc(p.ten)} from Jig">${icon('trash')}</button>`}</div>`;
  const v = await JIG.modal({
    title: all ? 'All projects' : w ? 'Edit workspace' : 'New workspace', width: 760,
    body: `<div class="st-wsf">${all ? '<p class="st-small faint">All projects is built in. You can choose its AWS profiles; a workspace without its own choice uses them.</p><div class="st-field"><label>Projects in Jig</label><div class="st-wsf-proj" data-wsf-proj></div></div>' : `<div class="st-field"><label for="st-wsf-ten">Name</label><input class="input" id="st-wsf-ten" data-nw placeholder="e.g. Payments" maxlength="${M.ws.ten_dai}" value="${esc(f.ten)}" autocomplete="off" spellcheck="false"></div>
      <div class="st-field"><label>Color</label><div class="st-wsf-mau" role="group" aria-label="Color">${Array.from({ length: M.ws.so_mau }, (_, i) => i + 1).map((n) => `<button type="button" style="--ws:var(--ws-${n})" data-mau="${n}" aria-pressed="${f.mau === n}" aria-label="Color ${n}"></button>`).join('')}</div></div>
      <div class="st-field"><div class="st-add"><div class="st-field grow"><label for="st-gl">Project link</label><input class="input mono" id="st-gl" value="${esc(link0)}" placeholder="${esc(gl() || 'https://gitlab.example.com')}/group/project" spellcheck="false" autocomplete="off"></div><button type="button" class="btn" data-proj-find></button></div>${rest.length ? `<small class="faint">This older workspace also has ${esc(rest.map((x) => (projOf(x) || { ten: x }).ten).join(', '))}. Saving keeps it.</small>` : ''}<div data-proj-prog></div><div data-proj-res></div></div>`}
      <div data-wsf-env></div>
      ${all ? '' : `<div class="st-field"><label>Tools to show</label><div class="st-wsf-tick">${RAIL.map((t) => `<label><input type="checkbox" class="check" data-t="${t}" ${f.cong_cu.includes(t) ? 'checked' : ''}>${RAIL_NAME[t]}</label>`).join('')}</div></div>`}
      <div data-wsf-used></div>
      <p class="st-small faint" data-wsf-msg role="status"></p></div>`,
    actions: [...(w && !all ? [{ label: 'Delete workspace', kind: 'danger', value: 'xoa' }] : []), { label: 'Cancel', kind: 'ghost', value: null }, { label: w ? 'Save' : 'Create', kind: 'primary', value: 'luu' }],
    onMount(m, done) {
      const ok = [...m.querySelectorAll('.modal-foot .btn')].pop(), msg = m.querySelector('[data-wsf-msg]'), name = m.querySelector('[data-nw]'), envBox = m.querySelector('[data-wsf-env]'), projBox = m.querySelector('[data-wsf-proj]'), link = m.querySelector('#st-gl'), btn = m.querySelector('[data-proj-find]');
      let saving = false, drawn = '';
      // Repos in use: bỏ tick thì Secrets không đọc repo đó (cầu ghi ngay); repo vẫn thuộc Project, Jenkins, Argo, Git như cũ
      const usedBox = m.querySelector('[data-wsf-used]'), usedOf = !all && w ? projOf(f.du_an[0]) : null;
      if (usedBox && usedOf && !usedOf.co_san && (usedOf.repos || []).length) {
        usedBox.innerHTML = `<div class="st-field"><label>Repos in use</label><p class="st-small faint">Secrets reads only the ticked repos. Jenkins, Argo and Git still show every repo.</p><div class="st-wsf-tick">${usedOf.repos.map((r) => `<label><input type="checkbox" class="check" data-used="${esc(r.ten)}" ${r.dung ? 'checked' : ''}>${esc(r.ten)}</label>`).join('')}</div></div>`;
        usedBox.querySelectorAll('[data-used]').forEach((x) => {
          x.onchange = async () => {
            const off = [...usedBox.querySelectorAll('[data-used]')].filter((y) => !y.checked).map((y) => y.dataset.used);
            const k = await projPost('/du-an/repo-dung', { ma: usedOf.ma, tat: off }, M.du_an.ma);
            if (!k || k.loi) { x.checked = !x.checked; JIG.toast(esc((k && k.loi) || 'Jig cannot be reached.'), 'err'); return; }
            usedOf.repos.forEach((r) => { r.dung = !off.includes(r.ten); });
            reloadTools(['sm']);
          };
        });
      }
      const drawEnv = () => {
        const es = envs(), ps = projects(), opts = profilesOf(ps);
        envBox.innerHTML = !ps.length ? '' : `<div class="st-wsf"><div class="st-field"><label>Environments</label><div class="st-envs st-wsf-envs">${es.filter((e) => e !== 'PROD').map(chip).join('')}</div></div>
          <div class="st-field"><label>AWS profile per environment</label><div class="st-envmap">${es.map((e) => { const cur = e in aws ? aws[e] : savedAws(e); return `<div class="st-field st-envmap-row"><label for="f-ws-${e}">${chip(e)}</label><select class="select mono" id="f-ws-${e}" data-aws="${e}">${['', ...new Set([...(e === 'PROD' ? M.aws_profiles : opts), cur].filter(Boolean))].map((p) => `<option value="${esc(p)}" ${p === cur ? 'selected' : ''}>${esc(p || '—')}</option>`).join('')}</select>${e === 'PROD' ? '<span class="badge err">Separate profile</span>' : M.conn.aws.ok ? '<span class="badge ok">Signed in</span>' : '<span class="badge">Not signed in</span>'}</div>`; }).join('')}</div></div></div>`;
        envBox.querySelectorAll('[data-aws]').forEach((x) => { const e = x.dataset.aws; x.value = e in aws ? aws[e] : savedAws(e); x.onchange = () => { aws[e] = x.value; }; });
        drawn = key();
      };
      const key = () => JSON.stringify([projects().map((p) => [p.ma, p.tag]), envs(), finder && finder.result ? finder.result.envs() : 0]);
      const chk = () => {
        let why = '';
        if (!all) {
          const ten = name.value.trim().replace(/\s+/g, ' '), low = ten.toLowerCase(), url = link.value.trim(), same = !!link0 && url === link0, r = finder.result;
          f.ten = ten; f.cong_cu = [...m.querySelectorAll('[data-t]')].filter((x) => x.checked).map((x) => x.dataset.t);
          const lab = same ? 'Rescan' : 'Find'; if (btn.dataset.lab !== lab) { btn.dataset.lab = lab; btn.innerHTML = icon(same ? 'refresh' : 'search') + lab; }
          why = !ten ? 'Name the workspace.' : low === 'all projects' || M.ws.ds.some((y) => y.ma !== f.ma && y.ten.toLowerCase() === low) ? 'Another workspace has this name.'
            : finder.running ? 'Wait for the search, or cancel it.' : r ? r.why() : !f.du_an.length ? 'Paste the GitLab link of the project, then press Find.' : url !== link0 ? 'The link changed. Press Find to read it.' : '';
          why = why || (!f.cong_cu.length ? 'Pick at least one tool.' : '');
        }
        ok.disabled = saving || !!why; msg.textContent = why; msg.classList.add('faint');
        return !why;
      };
      const state = () => { if (finder.result && !name.value.trim()) name.value = finder.result.name.slice(0, M.ws.ten_dai); if (key() !== drawn) drawEnv(); chk(); };
      const drawProj = () => {
        if (!projBox) return;
        projBox.innerHTML = M.du_an_ds.map(projRow).join('');
        projBox.querySelectorAll('[data-proj]').forEach((row) => {
          const p = projOf(row.dataset.proj), rs = row.querySelector('[data-proj-rescan]'), del = row.querySelector('[data-proj-del]');
          if (rs) rs.onclick = async () => { // FR-141: quét lại mã của Project (1.22 Scan code again)
            rs.disabled = true; rs.innerHTML = '<span class="spin"></span>Rescanning…';
            const k = await projPost('/du-an/quet-ma', { ma: p.ma }, M.du_an.ma);
            if (k.loi) { rs.disabled = false; rs.innerHTML = icon('refresh') + 'Rescan code'; JIG.toast(esc(k.loi), 'err'); return; }
            await load(); drawProj(); reloadTools(TOOL_FRAMES); JIG.toast(`${esc(p.ten)}: Compare with code is ${k.doi_chieu ? 'on' : 'off'}`);
          };
          if (del) del.onclick = () => delProject(p);
        });
      };
      const delProject = async (p) => {
        const cur = M.du_an.ma === p.ma || CTX.project === p.ma, used = M.ws.ds.filter((x) => x.du_an.includes(p.ma)).map((x) => x.ten);
        if (cur && typeof W_.hoiBoDo === 'function' && !W_.hoiBoDo()) return;
        if (!await JIG.confirm({ title: `Delete ${esc(p.ten)} from Jig?`, body: `<p>Jig forgets this project in every workspace.${used.length ? ` It is used by <b>${esc(used.join(', '))}</b>.` : ''} Nothing changes in GitLab.</p>`, confirm: 'Delete', danger: true, typeToConfirm: p.ten })) return;
        const k = await JIG.post('/du-an/xoa', { ma: p.ma });
        if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
        changed = true; await load(); shellRead();
        if (cur) { const next = W.projects.find((x) => x.ma !== p.ma); try { if (next && typeof W_.top.jigDoiDa === 'function') await W_.top.jigDoiDa(next.ma, { hoi: false }); } catch { /* ngoài shell */ } reloadTools(TOOL_FRAMES); }
        drawProj(); drawEnv(); chk(); JIG.toast(`${esc(p.ten)} deleted from Jig`, 'info');
      };
      const fail = (t) => { saving = false; chk(); msg.textContent = t; msg.classList.remove('faint'); };
      const save = async () => {
        if (saving || !chk()) return;
        const r = finder && finder.result, next = [(target() || {}).ma, ...rest];
        // đổi repo của Project đang dùng, hay sửa workspace đang dùng làm đổi Project: hỏi việc dở
        if ((r && r.own && r.own.ma === M.du_an.ma || f.ma && M.ws.dang.ma === f.ma && !next.includes(M.du_an.ma)) && typeof W_.hoiBoDo === 'function' && !W_.hoiBoDo()) return;
        saving = true; ok.disabled = true; msg.textContent = 'Saving…';
        const swap = swapped(), es = envs(), shown = Object.fromEntries(es.map((e) => [e, e in aws ? aws[e] : savedAws(e)]));
        if (!all) {
          if (r) {
            const k = r.own ? await projPost('/du-an/cap-nhat', { repos: r.repos(), ma: r.own.ma }, r.scope) : await projPost('/du-an/them', { ten: f.ten, ma: r.id, tag: r.tag(), repos: r.repos(), chon: false }, r.scope);
            if (k.loi) { fail(k.loi); return; }
            // bước sau hỏng thì Save lại không thêm Project lần nữa
            changed = true; later = finder.saved(); f.du_an = next; await load(); link0 = linkOf(projOf(next[0])); link.value = link0;
          }
          const k = await JIG.post('/workspace/luu', { ...(f.ma ? { ma: f.ma } : {}), ten: f.ten, mau: f.mau, du_an: f.du_an, cong_cu: f.cong_cu });
          if (k.loi) { fail(k.loi); return; }
          f.ma = k.ma || f.ma; changed = true; // bước sau hỏng thì Save lại là sửa workspace này, không tạo thêm
        }
        const keys = es.filter((e) => swap || e in aws); // đổi sang Project khác thì profile cũ của workspace không còn đúng: ghi cả bảng đang hiện
        const gia = Object.fromEntries(keys.map((e) => [`workspaces.${f.ma || 'all'}.${e}`, shown[e]]));
        const kP = `workspaces.${f.ma || 'all'}.PROD`, oldP = ((M.aws_env || {})[f.ma || 'all'] || {}).PROD || ''; // chọn «—» gửi PROD rỗng (đường aws)
        if (Object.keys(gia).length) { const x = await JIG.post('/setup/luu', { tab: 'workspaces', gia_tri: gia }); if (x.loi) { fail('AWS profiles were not saved: ' + x.loi); return; } }
        if (kP in gia && (gia[kP] || '') !== oldP) prodSent = true; // profile PROD đổi: các màn đọc lại PROD của nguồn AWS
        done('luu');
      };
      ok.addEventListener('click', (e) => { e.stopPropagation(); save(); }); // form ở lại tới khi lưu xong
      if (!all) finder = projFinder(m, { state, owner: (u) => { const path = linkPath(u), cur = projOf(f.du_an[0]); return cur && (!cur.nhom || cur.nhom.toLowerCase() === path) ? cur : M.du_an_ds.find((p) => (p.nhom || '').toLowerCase() === path) || null; } });
      m.addEventListener('input', () => (all ? chk() : state())); m.addEventListener('change', chk);
      m.querySelectorAll('[data-mau]').forEach((b) => { b.onclick = () => { f.mau = +b.dataset.mau; m.querySelectorAll('[data-mau]').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.mau === f.mau))); }; });
      if (name) name.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) save(); };
      drawProj(); drawEnv(); chk();
      setTimeout(() => { const a = atAws || all ? envBox.querySelector('[data-aws]') : name; if (a) { a.scrollIntoView?.({ block: 'center' }); a.focus(); } }, 40);
    },
  });
  if (finder) finder.close();
  if (v === 'xoa') {
    if (!await JIG.confirm({ title: `Delete workspace ${esc(w.ten)}?`, body: `<p>Projects, secrets and builds are not deleted.${M.ws.dang.ma === w.ma ? ' Jig goes back to All projects.' : ''}</p>`, confirm: 'Delete workspace', danger: true })) return;
    const cur = M.ws.dang.ma === w.ma, k = await JIG.post('/workspace/xoa', { ma: w.ma });
    if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
    try { LS.removeItem('jig-ws-' + w.ma); if (cur && /^prod$/i.test(LS.getItem('jig-env') || '')) LS.removeItem('jig-env'); if (cur) W_.sessionStorage.removeItem('jig-env-prod'); } catch { /* kho bị chặn */ } // về All projects không tự vào PROD (FR-132)
    await load(); shellRead(); draw(); JIG.toast(`${esc(w.ten)} deleted.${cur ? ' Jig is back in All projects.' : ''}`, 'info'); return;
  }
  if (v !== 'luu') { if (changed) { await load(); shellRead(); draw(); } return; }
  const before = M.du_an.ma;
  await load(); shellRead(); if (M.du_an.ma !== before || prodSent || later !== null) reloadTools(TOOL_FRAMES);
  draw(); JIG.toast(`${esc(all ? 'All projects' : f.ten)} saved.${later ? ' Code check continues in the background.' : ''}`);
}

function codeModal(reset) {
  const cd = M.code;
  JIG.modal({
    title: reset ? 'Set a new confirmation code' : cd.set ? 'Change confirmation code' : 'Set a confirmation code', width: 460,
    body: `${reset || !cd.set ? '' : '<div class="st-field"><label>Current code</label><input class="input" type="password" data-c0 autocomplete="off"></div>'}<div class="st-field" style="margin-top:12px"><label>New code</label><input class="input" type="password" data-c1 autocomplete="off"></div><div class="st-field" style="margin-top:12px"><label>Repeat</label><input class="input" type="password" data-c2 autocomplete="off"><small data-cmsg></small></div>`,
    actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Save code', kind: 'primary', value: 1 }],
    onMount(m, done) {
      const [c0, c1, c2] = ['[data-c0]', '[data-c1]', '[data-c2]'].map((s) => m.querySelector(s)), ok = [...m.querySelectorAll('.modal-foot .btn')].pop(), msg = m.querySelector('[data-cmsg]');
      const chk = () => {
        // AC-463 (Authority 11/12): mã 1..200 ký tự, không ngưỡng 10, không thước; cầu cũng chặn rỗng và >200
        const a = c1.value, good = a.length >= 1 && a.length <= 200 && a === c2.value && (!c0 || c0.value.length);
        msg.textContent = c2.value && a !== c2.value ? 'Codes do not match.' : a.length > 200 ? 'Use 1 to 200 characters.' : '';
        ok.disabled = !good;
      };
      m.addEventListener('input', chk); chk(); setTimeout(() => (c0 || c1).focus(), 40);
      // Cầu kiểm mã cũ (khoá sai 5 lần như lúc trigger): sai thì hộp ở lại, câu của cầu dưới ô
      ok.addEventListener('click', async (e) => {
        e.stopPropagation(); if (ok.disabled) return; ok.disabled = true;
        const k = await JIG.post('/cai-dat/ma', { moi: c1.value, cu: c0 ? c0.value : '' });
        if (k.loi) { msg.textContent = k.loi; ok.disabled = false; return; }
        done(1);
      });
    },
  }).then(async (v) => { if (v) { await refresh(); JIG.toast('Confirmation code saved'); } });
}
// Forgot code: app hỏi Touch ID hay mật khẩu máy rồi xoá mã (1.22, FR-102); trang chờ tới khi cầu báo không còn mã
async function resetCode() {
  try { W_.webkit.messageHandlers.datLaiMa.postMessage('mo'); } catch { JIG.toast('Reset works in the Jig app', 'warn'); return; }
  JIG.toast('Confirm with Touch ID or your Mac password.', 'info');
  for (let n = 0; n < 40; n++) { await new Promise((r) => setTimeout(r, 1500)); if (!(await load())) continue; if (!M.code.set) { draw(); codeModal(true); return; } }
}

// ── Lối vào của shell (setup.html): moO(id cũ của 1.22, prod-<nguon>), moWorkspaces, moDau ──
const MO_O = { 'c-gd': 'appearance', 'c-prod': 'connections', 'c-ma': 'security', 'c-gitlab': 'connections', 'c-jenkins': 'connections', 'c-argo': 'connections', 'c-aws': 'connections',
  'c-ws': 'workspaces', 'c-duan': 'workspaces', 'c-cong-cu': 'tools', 'c-to-chuc': 'general', 'c-xuat': 'sharing' };
JIG.setup = {
  ready: false,
  moO(id) {
    // AC-365 (FR-233): prod-<nguon> (shell jigMoSetup), setup:prod:<nguon>, prod:<nguon> tới dòng của hộp PROD access; c-prod (chip cũ, tới AC-368) tới dòng chưa sẵn sàng đầu tiên
    const pn = prodOf(id) || (id === 'c-prod' ? (M && M.prod_access && M.prod_access.dau) || PA.find((n) => paRow(n).trang_thai !== 'khong_dung') || PA[0] : '');
    if (pn) { go('connections'); focusProd(pn); return; }
    const t = MO_O[id] || (TABS.some((x) => x.id === id) ? id : 'general'); go(t);
    const card = { 'c-gitlab': 'gitlab', 'c-jenkins': 'jenkins', 'c-argo': 'argo', 'c-aws': 'aws' }[id];
    setTimeout(() => { const c = card ? root.querySelector(`[data-conn="${card}"]`) : null; if (c) { c.scrollIntoView({ block: 'center' }); c.classList.add('st-pulse-ok'); } (c && [...c.querySelectorAll('button')].find((x) => !x.disabled))?.focus(); }, 60);
  },
  moWorkspaces(kieu) { go('workspaces'); if (kieu === 'moi' && M && M.ws.ds.length < M.ws.toi_da) wsForm(null); },
  moDau() { const f = [...root.querySelectorAll('.st-pane input, .st-pane select, .st-pane button')].find((x) => !x.disabled) || root.querySelector('.st-nav [aria-selected=true]'); f?.focus(); },
};

JIG.screen('setup', {
  render,
  show() { if (M) refresh(); }, // mở lại Setup: cửa sổ khác có thể vừa đổi workspace, token
  busy() { const n = TABS.reduce((a, t) => a + dirtyKeys(t.id).length, 0); return n ? `${n} unsaved change${n > 1 ? 's' : ''} in Setup` : ''; },
});

// man/setup/trang/setup.js — màn Setup Midnight (FR-209 đến FR-213). Khung render là prototype/screens/setup.js (sha 2fcb2d2415366c25): cùng lớp, data-*,
// nhãn, thứ tự. MOCK và JIG.sleep thay bằng cầu (/setup/m, /setup/luu, /setup/ep/thu, /setup/ket-noi/*, /setup/kiem-het, /setup/cong-cu/*);
// phần mô phỏng bỏ (L3). Tính năng 1.22 prototype không vẽ giữ trong component của prototype (L2, L5, Q-M4), mỗi chỗ ghi mã §9.
// Giao diện (Appearance) ghi jig-giao-dien như 1.22 (shell, SSH, API, app Mac đọc), không qua Save. Chỉ thêm JIG.setup.
import { JIG, esc, icon, brand } from '/ui/jig.js';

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
  return { size: co ? co[0] : 'md', railIcon: k.rail === 'icon', railSide: k.rail_ben === 'phai' ? 'right' : 'left', sideSide: k.ben === 'phai' ? 'right' : 'left', motion: k.motion === 'calm' ? 'calm' : 'full',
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
  { id: 'security', label: 'Security', ico: 'lock', sub: 'Code and production' },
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
// AC-334 (FR-219): PROD thuộc workspace khi Project khai PROD hay Setup đã gán profile cho PROD (cùng luật _has_prod của Secrets, man/secret/cau/midnight.py).
// Hàng PROD của «AWS environment per env» luôn có (Project co_san như ClassForMe không khai PROD được); env không khai thì không đoán profile theo tag.
const awsMap = () => (M.aws_env || {})[W.id] || {};
const hasProd = () => W.envs.includes('PROD') || !!awsMap().PROD;
const mapEnvs = () => (W.envs.includes('PROD') ? W.envs : [...W.envs, 'PROD']);
const awsGuess = (e) => { if (!W.envs.includes(e)) return ''; const ps = M.aws_profiles; for (const p of W.projects) { const g = `${p.tag}-${e.toLowerCase()}`; if (ps.includes(g)) return g; } return ''; };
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
function take(m) { if (!m || m.loi || !m.conn) return false; M = m; W = wsNow(); S.saved = savedFrom(); return true; }
async function load() { const m = await JIG.get('/setup/m'); if (!take(m)) { loadErr = (m && m.loi) || 'Jig cannot be reached.'; return false; } loadErr = ''; return true; }

// Công cụ trên rail (FR-213): công tắc toàn cục, nguồn chính của rail (thay vai). Shell đọc qua top.jigRailAn và jig-m-rail-an (storage)
function applyRail() {
  const an = RAIL.filter((t) => S.saved['tools.rail.' + t] === false);
  JIG.store.set('rail-an', an);
  try { if (W_.top && typeof W_.top.jigRailAn === 'function') W_.top.jigRailAn(an); } catch { /* ngoài shell */ }
}

// ── Khung ──
async function render(el, ctx) {
  root = el; CTX = ctx;
  const sub = JIG.sub();
  tab = TABS.some((t) => t.id === sub) ? sub : JIG.store.get('setup-tab', 'general');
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
  if (!(await load())) { paneError(); return; }
  ready();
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
function onHash() { if (!root || !root.isConnected) return; let h = ''; try { h = W_.top.location.hash; } catch { h = W_.location.hash; } if (/^#setup\//.test(h)) go(JIG.sub()); }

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
const units = () => CONN.flatMap((c) => (c.parts ? ['np', 'prod'].map((k) => ({ c, k, t: unitT(c.id, k), url: S.saved[`general.ep.${c.id}.${k}`], counted: k === 'np' || hasProd() })) : [{ c, t: unitT(c.id), url: unitT(c.id).url, counted: true }]));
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
const prEnvs = () => { const pp = val('general.ep.preprod') === 'prod'; return W.envs.filter((e) => e === 'PROD' || (pp && e === 'PREPROD')); };
const epChips = () => `<div class="st-ep-use"><span class="st-ep-lab">NON-PROD address is used by</span>${npEnvs().map(chip).join('') || '<span class="faint">no env</span>'}</div><div class="st-ep-use"><span class="st-ep-lab">PROD address is used by</span>${prEnvs().length ? prEnvs().map(chip).join('') : `<span class="faint">No PROD env in ${esc(W.name)}. You can still fill it in for other workspaces.</span>`}</div>`;
const epTable = () => `<div class="st-ep"><div class="st-ep-h">${brand('jenkins', 16)}${brand('argo', 16)}<b>Jenkins &amp; Argo CD endpoints</b><span class="faint st-small">One address for NON-PROD envs, one for PROD.</span></div>
    <div class="st-ep-grid" role="table" aria-label="Jenkins and Argo CD endpoints"><div class="st-ep-row st-ep-head" role="row"><span role="columnheader"></span><span role="columnheader" class="st-ep-col">NON-PROD <small>SIT, PT, UAT…</small></span><span role="columnheader" class="st-ep-col prod">PROD ${hasProd() ? '' : '<small>No PROD env in this workspace</small>'}</span></div>
    ${EP.map(([id, n]) => `<div class="st-ep-row" role="row"><span class="st-ep-tool" role="rowheader">${brand(id, 20)}<b>${n}</b></span>${['np', 'prod'].map((k) => epCell(id, k, n)).join('')}</div>`).join('')}</div>
    <div class="st-ep-note"><div data-ep-chips>${epChips()}</div>${W.envs.includes('PREPROD') ? `<label class="st-ep-pp st-field">PREPROD uses<select class="select" data-k="general.ep.preprod" ${M.preprod_env ? 'disabled title="Set by JIG_PREPROD_USES"' : ''}><option value="np">NON-PROD</option><option value="prod">PROD</option></select></label>` : ''}</div></div>`;

// L2 (1.22): bản dựng thiếu skill; dòng đã chuyển thư mục dữ liệu (FR-140, chỉ máy từng có thư mục cũ)
const notes = () => (M.skill === false ? `<div class="callout err">${icon('alert')}<span>This build of Jig has no Jenkins, Argo or Secret tools. Install a release build.</span></div>` : '')
  + (M.chuyen ? `<div class="callout ${M.chuyen.ok ? '' : 'err'}">${icon(M.chuyen.ok ? 'info' : 'alert')}<span>${esc(M.chuyen.cau)}</span></div>` : '');
const wsColor = (n) => (n ? `var(--ws-${n})` : 'var(--surface-3)');
// Hàng workspace ghi nhóm GitLab của Project như prototype (S:223 {gitlabGroup}); Project chưa biết nhóm thì ghi tên
const projGroup = (ma) => { const p = M.du_an_ds.find((x) => x.ma === ma); return (p && (p.nhom || p.ten)) || ma; };
const wsEnvs = (w) => envSort(M.du_an_ds.filter((p) => (w.du_an || []).includes(p.ma)).flatMap((p) => (p.envs || []).map((e) => String(e).toUpperCase())));
// AC-334: hàng PROD mà Project không khai liệt kê mọi profile (tài khoản PROD thường không mang tag của Project, như aeh-prod-saas của ClassForMe)
const wsProfiles = () => { const tags = W.projects.map((p) => p.tag).filter(Boolean), mine = M.aws_profiles.filter((p) => tags.some((t) => p.startsWith(t))); return mine.length ? mine : M.aws_profiles; }; // M-ST10
const envProfiles = () => W.envs.filter((e) => awsOf(e)).length;
const minText = (n) => `${+n} min`; // prototype S:234: «remembered for {n} min after you type it»
const agoText = (m) => (m == null ? '' : JIG.ago(m));
// L2, Q-M4: 1.22 có link tạo token GitLab (cai_dat.links). Chữ giữ nguyên của prototype, cả câu là link tới trang tạo token của GitLab đang dùng
// L2, Q-M4: link của 1.22 tới trang tạo API token và trang xem User ID của Jenkins (cụm của phần đang sửa). Chữ nhãn giữ nguyên của prototype
const jkLink = (url, path, label) => (/^https:\/\//.test(url || '') ? `<a href="${esc(url.replace(/\/+$/, '') + path)}" target="_blank" rel="noopener">${label}</a>` : label);
const glHint = () => { const t = 'Needs <code>api</code> scope. Create one in GitLab → Preferences → Access tokens.', u = M && M.lien_ket && M.lien_ket.gitlab; return /^https:\/\//.test(u || '') ? `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : t; };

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
      `<div class="list st-ws">${rows.map((w, i) => `<div class="st-ws-row ${w.ma === cur ? 'on' : ''}" style="--i:${i}"><span class="st-ws-av" style="--ws:${wsColor(w.mau)}">${esc((w.ten || '?')[0])}</span><div class="grow"><b>${esc(w.ten)}</b> ${w.ma === cur ? '<span class="badge info">Current</span>' : ''}<div class="faint mono st-small">${esc((w.du_an || []).map(projGroup).join(', ') || '—')}</div></div><div class="st-envs">${wsEnvs(w).map(chip).join('')}</div><button class="btn sm ghost" data-ws-edit="${esc(w.ma)}" ${w.ma ? '' : 'disabled data-tip="All projects is built in"'}>Edit</button></div>`).join('')}</div>`,
      `<button class="btn sm" data-ws-add ${M.ws.ds.length >= M.ws.toi_da ? `disabled data-tip="Jig keeps up to ${M.ws.toi_da} workspaces"` : ''}>${icon('plus')}New workspace</button>`)
      + sec(`Projects in ${esc(W.name)}`, 'Each project is a GitLab group. Jig reads its repos, Jenkins jobs and Argo apps.',
        `<div class="st-proj">${W.projects.map((p) => `<div class="st-proj-main" data-proj="${esc(p.ma)}"><span class="brand-badge">${brand('gitlab', 22)}</span><div class="grow"><b>${esc(p.ten)}</b><div class="faint st-small">${esc(p.nhom || p.ma)} · ${p.so_repo} repos · AWS tag <code>${esc(p.tag)}</code>${p.co_san ? '' : ` · Compare with code ${p.doi_chieu ? 'on' : 'off'}`}</div></div><button class="btn sm" data-proj-rescan ${p.co_san ? `disabled data-tip="${esc(p.ten)} is built in"` : ''}>${icon('refresh')}Rescan</button><button class="btn sm ghost icon" data-proj-del data-tip="${p.co_san ? `${esc(p.ten)} is built in` : 'Remove from workspace'}" aria-label="Remove" ${p.co_san ? 'disabled' : ''}>${icon('trash')}</button></div>`).join('')}
        <div class="st-add"><div class="st-field grow"><label for="st-gl">Add a project from a GitLab link</label><input class="input mono" id="st-gl" placeholder="${esc(M.addr['general.gitlab'].url || 'https://gitlab.example.com')}/group/project" spellcheck="false" autocomplete="off"></div><button class="btn" data-proj-find>${icon('search')}Find</button></div><div data-proj-res></div></div>`)
      + sec('AWS environment per env', `Which AWS profile Jig uses to read secrets of ${esc(W.name)}.`,
        `<div class="st-envmap">${mapEnvs().map((e) => `<div class="st-field st-envmap-row"><label for="f-ws-${e}"><span class="st-env" style="--c:${JIG.ENV_C[e] || 'var(--idle)'}">${esc(e)}</span></label><select class="select mono" id="f-ws-${e}" data-k="workspaces.${W.id}.${e}">${['', ...new Set([...(W.envs.includes(e) ? wsProfiles() : M.aws_profiles), awsOf(e)].filter(Boolean))].map((p) => `<option value="${esc(p)}">${esc(p || '—')}</option>`).join('')}</select>${e === 'PROD' ? '<span class="badge err">Separate sign-in</span>' : M.conn.aws.ok ? '<span class="badge ok">Signed in</span>' : '<span class="badge">Not signed in</span>'}</div>`).join('')}</div>`) + `</div>`;
  },

  connections: () => `<div class="st-conns stagger">${CONN.map((c, i) => connCard(c, i)).join('')}</div>`,

  security: () => {
    const cd = M.code, pp = W_.PP && W_.PP.co !== undefined ? W_.PP : M.prod, on = pp.co && (!pp.den || pp.den * 1000 > Date.now());
    return `<div class="st-stack stagger">` + sec('Confirmation code', `You type this code in ${esc(cd.places)}. Jig stores only a hash.`, // M-ST12: câu từ confirm.CODE_PLACES
      `<div class="st-code"><span class="st-code-ico">${icon('key')}</span><div class="grow"><b>${cd.set ? 'Code is set' : 'No code yet'}</b><div class="faint st-small">${cd.set ? `Last changed ${esc(agoText(cd.changed))} · ` : ''}${+val('security.remember') ? `remembered for ${esc(minText(val('security.remember')))} after you type it` : 'asked every time'}</div></div><button class="btn" data-code-change>${cd.set ? 'Change code' : 'Set code'}</button><button class="btn ghost" data-code-forgot ${cd.set && hasReset() ? '' : `disabled data-tip="${cd.set ? 'Reset works in the Jig app' : 'No code to reset'}"`}>Forgot code</button><button class="btn ghost" id="ma-nho-quen" hidden>Forget code</button></div>
      <div id="ma-nho-cd" role="status"></div>
      <div class="st-field st-inline"><label for="f-security.remember">Remember the code for</label><select class="select" id="f-security.remember" data-k="security.remember"><option value="0">Ask every time</option><option value="5">5 min</option><option value="15">15 min</option><option value="60">1 hour</option></select></div>`)
      + sec(`${brand('amazonaws', 16)} Production`, hasProd() ? 'Production uses a separate sign-in: the AWS SSO role for prod, Jenkins PROD and Argo PROD. Jig never reuses nonprod tokens for PROD.' : `${esc(W.name)} has no PROD environment. These settings apply to workspaces that do.`,
        `<div class="st-prod ${hasProd() ? '' : 'off'} ${on ? 'live' : ''}"><span class="dot ${on ? 'err' : hasProd() ? 'idle' : ''}"></span><div class="grow"><b data-prod-state>${on ? `Signed in to PROD until ${esc(pp.luc)}` : pp.dang ? 'Signing in to PROD…' : 'Not signed in to PROD'}</b><div class="faint st-small" data-prod-sub>${on ? 'Writes to production are on for this Mac.' : pp.dang ? 'Approve it in your browser.' : pp.loi ? esc(pp.loi) : 'Reads still work. Writes ask for a PROD sign-in.'}</div></div><span data-tipw ${hasProd() || on ? '' : `data-tip="No PROD env in ${esc(W.name)}"`}><button class="btn ${on ? '' : 'danger'}" data-prod ${hasProd() || on ? '' : 'disabled'} ${pp.dang ? 'disabled' : ''}>${on ? 'Sign out of PROD' : `${icon('signin')}Sign in to PROD…`}</button></span></div>
        ${toggle('security.idle', 'Return to the lowest env when idle on PROD', 'Leaves PROD and signs out after the time below without activity.')}
        <div class="st-field st-inline"><label for="f-security.idleMin">Idle time</label><select class="select" id="f-security.idleMin" data-k="security.idleMin"><option value="5">5 min</option><option value="15">15 min</option><option value="30">30 min</option></select></div>`) + `</div>`;
  },

  appearance: () => {
    const l = look(), off = hasApp() ? '' : 'Works in the Jig app';
    // FR-167, FR-212 (D-41): ba thẻ của prototype, rồi theme khác có trong ui/theme/. Theme chọn được khi có tệp ui/theme/<id>.css VÀ lõi áp được theme
    // cho mọi khung (JIG.setTheme); thiếu một trong hai thì Coming soon như prototype, bấm không đổi gì (không báo «Theme applied» khi không áp được).
    const cur = themeNow(), can = (id) => id === 'midnight' || (typeof JIG.setTheme === 'function' && M.themes.some((t) => t.id === id));
    const themes = [{ id: 'midnight', name: 'Midnight', sub: 'Deep navy, indigo glow' }, { id: 'daylight', name: 'Daylight', sub: 'Light, high contrast' }, { id: 'terminal', name: 'Phosphor', sub: 'Green-on-black, mono first' },
      ...M.themes.filter((t) => !['midnight', 'daylight', 'terminal'].includes(t.id)).map((t) => ({ id: t.id, name: t.name, sub: `ui/theme/${t.id}.css` }))].map((t) => ({ ...t, on: t.id === cur, soon: !can(t.id) }));
    const fonts = [...FONT_PROTO, ...FONT_122.filter((f) => f === l.termFont || hasFont(f)).map((f) => [f, f])];
    if (!fonts.some(([v]) => v === l.termFont)) fonts.push([l.termFont, l.termFont + ' (not on this Mac)']);
    return `<div class="st-stack stagger">` + sec('Theme', 'Every color comes from one theme file. New themes drop in without touching any screen.',
      `<div class="st-themes">${themes.map((t, i) => `<button class="st-theme st-th-${esc(t.id)} ${t.on ? 'on' : ''}" data-theme-pick="${esc(t.id)}" ${t.soon ? 'aria-disabled="true"' : ''} style="--i:${i}"><span class="st-th-prev"><i class="r"></i><i class="h"></i><i class="c1"></i><i class="c2"></i><i class="b"></i></span><span class="st-th-name"><b>${esc(t.name)}</b>${t.soon ? '<span class="badge">Coming soon</span>' : t.on ? `<span class="badge ok">${icon('check')}In use</span>` : ''}</span><small>${esc(t.sub)}</small></button>`).join('')}</div>`)
      + sec('Text and motion', 'Applies at once to the whole app.',
        `<div class="st-opt"><span><b>Text size</b><small>Scales every label and table.</small></span>${segRadio('size', [['sm', 'Small'], ['md', 'Default'], ['lg', 'Large'], ['xl', 'Extra large']], l.size, off)}</div>
          <div class="st-opt"><span><b>Motion</b><small>Calm keeps state changes, drops decorative movement.</small></span>${segRadio('motion', [['full', 'Full'], ['calm', 'Calm']], l.motion)}</div>
          <div class="st-preview"><span class="badge run"><span class="dot run"></span>Running</span><span class="tag">v1.9.2-a0daa5e</span><span>The quick brown fox approves build #412.</span></div>`)
      + sec('Layout', 'Where the tool rail and side panels sit.',
        `<div class="st-opt"><span><b>Rail labels</b><small>Icon-only gives the screen more room.</small></span>${segRadio('railIcon', [['0', 'Icon and label'], ['1', 'Icon only']], l.railIcon ? '1' : '0')}</div>
          <div class="st-opt"><span><b>Rail side</b></span>${segRadio('railSide', [['left', 'Left'], ['right', 'Right']], l.railSide)}</div>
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
    const x = M.xuat, wsOf = (ma) => M.ws.ds.filter((w) => w.du_an.includes(ma)).map((w) => w.ten).join(', ');
    return `<div class="st-stack stagger">` + sec('Share with the DevOps page', 'This Mac has the factory-agent DevOps page. When sharing is on, Jig writes secret names, field names and counts of the ticked projects after each Fetch or Save.',
      `<div class="callout"><span>${icon('alert')}</span><span>That page has no sign-in: anyone on the network can read these <b>names</b>. Secret <b>values</b> are never shared.</span></div>
      ${toggle('sharing.on', 'Share secret names with the DevOps page', `Writes to <code>${esc(x.tep)}</code>`)}
      <div class="st-share-list" data-share-list><div class="st-mini-h">Projects to share</div>${M.du_an_ds.map((p) => `<label class="st-share"><input type="checkbox" class="check" data-k="sharing.p.${esc(p.ma)}"><span class="dot" style="background:${wsColor(p.mau)}"></span><b>${esc(p.ten)}</b><span class="faint">${esc(wsOf(p.ma))}</span></label>`).join('')}</div>
      <div class="st-share-last faint st-small">${icon('clock')} Last written: ${x.luc == null ? 'never' : esc(JIG.ago(x.luc))}</div>`,
      x.bat ? '<button class="btn sm ghost" data-share-off>Turn off and remove the file</button>' : '') + `</div>`;
  },
};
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
// Thẻ Jenkins / Argo CD: hai phần NON-PROD và PROD, địa chỉ lấy từ General
function splitCard(c, i) {
  const all = ['np', 'prod'].map((k) => ({ k, t: unitT(c.id, k), url: S.saved[`general.ep.${c.id}.${k}`] })), worst = all.some((u) => u.t.ok === false && u.url) ? 'err' : all.every((u) => u.t.ok && u.url) ? 'ok' : 'idle';
  return `<div class="card st-conn st-split st-c-${worst}" data-conn="${c.id}" style="--i:${i}">
      <div class="st-conn-head"><span class="st-conn-logo">${brand(c.b, 26)}</span><div class="grow"><h3>${c.name}</h3><a class="st-small" href="#setup/general" data-edit-ep>${icon('link')}Edit endpoints in General</a></div></div>
      ${all.map(({ k, t, url }) => {
        const b = busy[`${c.id}:${k}`], st = stOf(t, url, b), off = k === 'prod' && !hasProd(), argoNp = c.id === 'argo' && k === 'np', argoSess = c.id === 'argo' && k === 'prod' && !t.kept, argoPr = c.id === 'argo' && k === 'prod' && t.kept;
        return `<section class="st-part ${k} ${off ? 'off' : ''}" data-u="${c.id}:${k}"><div class="st-part-h"><span class="st-part-tag ${k}">${PART[k]}</span><span class="st-part-envs">${off ? `<span class="faint st-small">Not used in ${esc(W.name)}</span>` : (k === 'np' ? npEnvs() : prEnvs()).map(chip).join('')}</span><span class="grow"></span><span class="badge ${st[0]}">${b ? '<span class="spin"></span>' : `<span class="dot ${st[0]}"></span>`}${st[1]}</span></div>
          ${!url ? `<div class="st-part-empty"><span>${icon('info')}No ${PART[k]} address for ${c.name} yet.</span><button class="btn sm" data-goto-ep="${c.id}.${k}">Set in General ${icon('right')}</button></div>` : `
          <a class="st-small mono st-part-url" href="${esc(url)}" target="_blank" rel="noopener" data-open title="${esc(url)}">${esc(url.replace(/^https?:\/\//, ''))} ${icon('external')}</a>
          ${t.err && !t.ok && !b ? `<div class="callout err st-small">${icon('alert')}<span>${esc(t.err)}</span></div>` : ''}
          ${t.who || t.exp ? `<dl class="st-conn-meta">${t.who ? `<dt>Signed in as</dt><dd>${esc(t.who)}</dd>` : ''}${t.exp ? `<dt>Expires</dt><dd>${esc(t.exp)}</dd>` : ''}</dl>` : ''}
          <div class="st-token"><label>${c.tokenLabel}${k === 'prod' ? ' (PROD, kept apart)' : ''}</label><div class="st-token-row"><input class="input mono" value="${t.token ? '••••••••••••••••' : ''}" placeholder="Not set" readonly spellcheck="false" autocomplete="off" aria-label="${c.name} ${PART[k]} ${c.tokenLabel}"><button class="btn sm" data-token-edit ${argoSess ? 'disabled data-tip="Argo PROD signs in with the PROD session"' : ''}>${t.token && !t.session ? 'Replace' : 'Add token'}</button>${argoNp ? `<button class="btn sm ${t.ok ? 'ghost' : ''}" data-argo-sso>${t.dang ? 'Cancel sign-in' : `${icon('signin')}Sign in to Argo`}</button>` : ''}${argoPr ? `<button class="btn sm ${t.ok ? 'ghost' : ''}" data-argo-sso-prod>${t.dang ? 'Cancel sign-in' : `${icon('signin')}Sign in to Argo`}</button>` : '' /* FR-211, D-18: Argo PROD bền trong Keychain, Sign in to Argo bằng trình duyệt như NON-PROD (M-ST4) */}${argoSess && !off && !t.ok ? `<button class="btn sm" data-argo-prod>${icon('signin')}Sign in to Argo</button>` : '' /* FR-211, M-ST4: Argo PROD của 1.22 đăng nhập trong phiên PROD (chưa có ARGO_PROD_TOKEN, Q-M10): nút đưa tới Security › Sign in to PROD… */}${'' /* D-68 (PRD FR-211 «cạnh ô dán token», M-ST4): Sign in to Argo nằm trong hàng token, sau Replace/Add token */}</div></div>
          <div class="st-part-foot"><span data-tipw ${t.token && !argoSess ? '' : `data-tip="${argoSess ? 'Argo PROD signs in with the PROD session' : 'Add a token first'}"`}><button class="btn sm ${t.ok === false ? 'primary' : ''}" data-test ${t.token && !argoSess ? '' : 'disabled'}>${icon('activity')}Test connection</button></span>${t.token && !t.session ? `<button class="btn sm ghost" data-forget>${icon('trash')}Forget</button>` : ''}<span class="grow"></span><span class="faint st-small">${argoNp && (t.dang || argoWait > Date.now()) ? esc((t.nhac ? t.nhac + ' ' : '') + (AG_CHO[t.dang ? (t.kieu === 'app' ? t.cach : 'cau') : argoVia] || AG_CHO.chrome)) : argoPr && t.dang ? AG_CHO.cau : (argoNp || argoPr) && t.bao ? esc(t.bao) : esc(lastText(t))}</span></div>`}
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
      ${c.sso ? '' : `<div class="st-token"><label>${c.tokenLabel}</label><div class="st-token-row"><input class="input mono" value="${t.token ? '••••••••••••••••' : ''}" placeholder="Not set" readonly data-token spellcheck="false" autocomplete="off"><button class="btn sm" data-token-edit>${t.token ? 'Replace' : 'Add token'}</button></div></div>`}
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
    b.querySelectorAll('[data-ws-edit]').forEach((x) => { x.onclick = () => wsForm(M.ws.ds.find((w) => w.ma === x.dataset.wsEdit)); });
    b.querySelectorAll('[data-proj]').forEach((row) => {
      const p = M.du_an_ds.find((x) => x.ma === row.dataset.proj);
      row.querySelector('[data-proj-rescan]').onclick = async (e) => { // FR-141: quét lại mã của Project (1.22 Scan code again)
        const x = e.currentTarget; x.disabled = true; x.innerHTML = '<span class="spin"></span>Rescanning…';
        const k = await projPost('/du-an/quet-ma', {}, p.ma);
        x.disabled = false; x.innerHTML = icon('refresh') + 'Rescan';
        if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
        await load(); draw(); reloadTools(['ct', 'jk', 'gt', 'ar', 'sm', 'ap']); JIG.toast(`${esc(p.ten)}: Compare with code is ${k.doi_chieu ? 'on' : 'off'}`);
      };
      row.querySelector('[data-proj-del]').onclick = async () => {
        const cur = M.du_an.ma === p.ma || CTX.project === p.ma;
        if (cur && typeof W_.hoiBoDo === 'function' && !W_.hoiBoDo()) return; // đổi Project của cửa sổ: hỏi việc dở ở màn khác (1.22)
        if (!await JIG.confirm({ title: `Remove ${esc(p.ten)}?`, body: `<p>Jig forgets this project in <b>${esc(W.name)}</b>. Nothing changes in GitLab.</p>`, confirm: 'Remove', danger: true, typeToConfirm: p.ten })) return;
        const k = await JIG.post('/du-an/xoa', { ma: p.ma });
        if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
        await load(); shellRead();
        const next = W.projects.find((x) => x.ma !== p.ma);
        if (M.du_an.ma === p.ma || CTX.project === p.ma) { try { if (next && typeof W_.top.jigDoiDa === 'function') await W_.top.jigDoiDa(next.ma, { hoi: false }); } catch { /* ngoài shell */ } reloadTools(['ct', 'jk', 'gt', 'ar', 'sm', 'ap']); }
        draw(); JIG.toast(`${esc(p.ten)} removed from Jig`, 'info');
      };
    });
    const find = async () => {
      const i = b.querySelector('#st-gl'), out = b.querySelector('[data-proj-res]'), v = i.value.trim();
      if (!/^https?:\/\/[^/]+\/.+/.test(v)) { out.innerHTML = `<div class="callout err st-small">${icon('alert')}<span>Paste a GitLab group or project link, like ${esc(M.addr['general.gitlab'].url || 'https://gitlab.example.com')}/group/project</span></div>`; i.focus(); return; }
      out.innerHTML = '<div class="st-found"><div class="skel" style="width:40%"></div><div class="skel" style="width:70%;margin-top:8px"></div></div>';
      const k = await JIG.post('/du-an/tim', { link: v });
      if (!out.isConnected) return;
      if (k.loi) { out.innerHTML = `<div class="callout err st-small">${icon('alert')}<span>${esc(k.loi)}</span></div>`; return; }
      foundRows(out, k, i);
    };
    b.querySelector('[data-proj-find]').onclick = find;
    b.querySelector('#st-gl').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) find(); };
  },
  connections(b) {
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
      el.querySelector('[data-token-edit]')?.addEventListener('click', async () => {
        const prod = u.k === 'prod', t = u.t;
        let user = '';
        const v = await JIG.modal({
          title: `${brand(c.b, 20)} ${t.token ? 'Replace' : 'Add'} ${esc(u.name)} token`, width: 520, danger: prod,
          body: `${prod ? `<div class="callout err st-small" style="margin-bottom:12px">${icon('alert')}<span>This token is for <b>PROD</b> (${esc(u.url || '')}). Jig keeps it apart from NON-PROD tokens.</span></div>` : ''}${c.user ? `<div class="st-field"><label>${jkLink(u.url, '/me/api/json?pretty=true', 'User ID')}</label><input class="input" data-uid value="${esc(t.who || '')}" autocomplete="off" spellcheck="false"></div>` : ''}<div class="st-field" style="margin-top:12px"><label>${c.id === 'jenkins' ? jkLink(u.url, '/me/configure', c.tokenLabel) : c.tokenLabel}</label><div class="st-reveal"><input class="input mono" type="password" data-t placeholder="Paste token" autocomplete="off" spellcheck="false"><button class="btn icon ghost" data-eye aria-label="Show token">${icon('eye')}</button></div><small>${c.id === 'gitlab' ? glHint() : 'Saved to the macOS Keychain. Never written to disk.'}</small></div><div data-terr></div>`,
          actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Save and test', kind: prod ? 'danger' : 'primary', value: 1 }],
          onMount(m) {
            const ti = m.querySelector('[data-t]'), ui = m.querySelector('[data-uid]'), ok = [...m.querySelectorAll('.modal-foot .btn')].pop(); ok.disabled = true; setTimeout(() => ti.focus(), 40);
            const chk = () => { user = ui ? ui.value.trim() : ''; ok.disabled = ti.value.trim().length < 12 || (ui && !user); m.querySelector('[data-terr]').innerHTML = ti.value && ti.value.trim().length < 12 ? '<p class="st-small" style="color:var(--err-ink);margin:6px 0 0">This does not look like a token. Check for missing characters.</p>' : ''; };
            ti.oninput = chk; if (ui) ui.oninput = chk;
            m.querySelector('[data-eye]').onclick = () => { ti.type = ti.type === 'password' ? 'text' : 'password'; };
            ok.addEventListener('click', () => { u.value = ti.value; }, true);
          },
        });
        if (!v) return;
        const value = u.value; u.value = '';
        busy[u.key] = true; redrawConns();
        const r = await JIG.post('/setup/ket-noi/token', { u: u.k ? u.key : c.id, gia_tri: value, user });
        delete busy[u.key]; take(r.m); redrawConns();
        root.querySelector(u.sel)?.classList.add(r.loi ? 'st-shake' : 'st-pulse-ok');
        JIG.toast(r.loi ? `${esc(u.name)}: ${esc(r.loi)}` : `${esc(u.name)}: connected`, r.loi ? 'err' : 'ok');
        if (!r.loi) reloadTools(['ct', 'jk', 'gt', 'ar', 'sm']);
      });
      el.querySelector('[data-forget]')?.addEventListener('click', async () => {
        if (!await JIG.confirm({ title: `Forget ${esc(u.name)} token?`, body: `<p>Jig removes it from the Keychain. Screens that need ${esc(u.name)} stop working until you add a new one.</p>`, confirm: 'Forget token', danger: true })) return;
        const r = await JIG.post('/setup/ket-noi/quen', { u: u.k ? u.key : c.id });
        if (r.loi) { JIG.toast(esc(r.loi), 'err'); return; }
        take(r); redrawConns(); JIG.toast(`${esc(u.name)} token removed`, 'info');
      });
      el.querySelector('[data-argo-sso]')?.addEventListener('click', argoSignIn); // M-ST4
      el.querySelector('[data-argo-sso-prod]')?.addEventListener('click', argoProdSignIn); // FR-211, D-18
      el.querySelector('[data-argo-prod]')?.addEventListener('click', () => JIG.setup.moO('c-prod')); // M-ST4, FR-211: Argo PROD qua phiên PROD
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
    const p = b.querySelector('[data-prod]');
    // Phiên PROD đổi (ui/chung.js ppVe → vePhien) vẽ lại thẻ trong lúc hộp đang mở: nút cũ rời DOM, focus và «Signing in…» phải theo nút đang hiện
    const live = () => (p.isConnected ? p : (root && root.querySelector('[data-prod]')) || p);
    p.onclick = async () => {
      const pp = W_.PP || {};
      if (pp.co && (!pp.den || pp.den * 1000 > Date.now())) { if (typeof W_.ppDangXuat === 'function' && await W_.ppDangXuat()) JIG.toast('Signed out of PROD', 'info'); await refresh(); return; }
      if (!await JIG.confirm({ title: 'Sign in to PROD', danger: true, body: '<p>Opens the AWS SSO prod role, Jenkins PROD and Argo PROD sign-in. Every write still asks for your code.</p>', confirm: 'Sign in to PROD', typeToConfirm: 'PROD' })) { live().focus(); return; } // huỷ (Esc, Cancel): focus về nút đã mở hộp như 1.22
      const n = live(); n.disabled = true; n.innerHTML = '<span class="spin"></span>Signing in…';
      const ok = typeof W_.ppDangNhap === 'function' ? await W_.ppDangNhap(n) : false;
      await refresh();
      if (ok) JIG.toast('Signed in to PROD', 'warn'); else if ((W_.PP || {}).loi) JIG.toast(esc(W_.PP.loi), 'err');
    };
  },
  appearance(b) {
    b.querySelectorAll('[data-theme-pick]').forEach((x) => { x.onclick = () => {
      if (x.getAttribute('aria-disabled')) { x.classList.remove('st-shake'); void x.offsetWidth; x.classList.add('st-shake'); JIG.toast(`${esc(x.querySelector('b').textContent)} is on the way. Themes are a single CSS file.`, 'info'); return; }
      const id = x.dataset.themePick; // Q-M9, D-26: app Mac luôn tối; theme của trang là tệp ui/theme/<id>.css, lõi áp cho mọi khung (D-41)
      lookSet({ theme: 'dark', ten_theme: id }); try { if (typeof JIG.setTheme === 'function') JIG.setTheme(id); } catch { /* lõi chưa có */ }
      draw(); JIG.toast('Theme applied');
    }; });
    b.querySelectorAll('.st-seg input').forEach((r) => { r.onchange = () => {
      const v = r.value, n = r.getAttribute('name');
      if (n === 'size') lookSet({ co: SIZE[v] }); else if (n === 'motion') lookSet({ motion: v }); else if (n === 'railIcon') lookSet({ rail: v === '1' ? 'icon' : 'chu' });
      else if (n === 'railSide') lookSet({ rail_ben: v === 'right' ? 'phai' : 'trai' }); else if (n === 'sideSide') lookSet({ ben: v === 'right' ? 'phai' : 'trai' });
      JIG.toast({ size: 'Text size changed', motion: 'Motion: ' + v, railIcon: v === '1' ? 'Rail: icon only' : 'Rail: icon and label', railSide: 'Rail moved ' + v, sideSide: 'Side panels: ' + v }[n], 'ok');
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
      if (!await JIG.confirm({ title: 'Turn off sharing?', body: '<p>Jig stops writing secret names for the DevOps page and removes the file it wrote.</p>', confirm: 'Turn off and remove the file', danger: true })) return;
      const r = await JIG.post('/setup/chia-se/tat', {});
      if (r.loi) { JIG.toast(esc(r.loi), 'err'); return; }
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
function redrawConns() { if (tab !== 'connections') { badges(); return; } const b = root.querySelector('.st-body'), g = b.querySelector('.st-conns'); if (!g) return; const n = document.createElement('div'); n.innerHTML = PANES.connections(); g.replaceWith(n.firstChild); WIRE.connections(b); badges(); }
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
    if (await load()) { if (tab === 'connections' && wait) redrawConns(); else if (tab === 'tools' && WIRE._redrawTools && !toolBusy) WIRE._redrawTools(); badges(); }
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
  await load(); redrawConns();
  const wait = async () => { for (let n = 0; n < 240 && M.conn.aws.dang; n++) { await new Promise((r) => setTimeout(r, 1500)); if (!root.isConnected) return; await load(); } };
  await wait(); redrawConns();
  if (M.conn.aws.ok) JIG.toast('AWS SSO: signed in'); else if (M.conn.aws.loi) JIG.toast(esc(M.conn.aws.loi), 'err');
}
// Profiles…: profile theo env của workspace, và đường 1.22 thêm profile từ danh sách account (List accounts, tick, Add profiles)
// Hộp chỉ hiển thị; gán profile ở Workspaces › AWS environment per env (nút Choose per env dẫn tới, hiện cả khi chưa đăng nhập SSO). Cột profile đọc nháp của thẻ đó.
async function awsProfiles() {
  const pf = (e) => val(`workspaces.${W.id}.${e}`) || '';
  let toEnv = false;
  await JIG.modal({
    title: `${brand('amazonaws', 20)} AWS profiles`, width: 560,
    body: `<div class="list">${W.envs.map((e) => `<div class="row" style="grid-template-columns:90px 1fr auto">${chip(e)}<code>${esc(pf(e) || '—')}</code><span class="badge ${e === 'PROD' ? 'err' : pf(e) ? 'ok' : ''}">${e === 'PROD' ? 'Separate sign-in' : pf(e) ? 'Ready' : 'Not chosen'}</span></div>`).join('')}</div><div style="display:flex;align-items:center;gap:10px;margin-top:12px"><p class="st-small faint grow" style="margin:0" data-env-hint>Choose which profile each env uses in Workspaces › AWS environment per env.</p><button class="btn sm" data-env-go>Choose per env</button></div><div data-acc style="margin-top:12px"><button class="btn sm" data-acc-ds ${M.conn.aws.ok ? '' : 'disabled data-tip="Sign in with SSO first"'}>List accounts…</button></div>`,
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
  const f = root.querySelector(`#f-ws-${W.envs[0]}`);
  if (f) { f.scrollIntoView?.({ block: 'center' }); f.focus(); }
}

// Kết quả tìm Project từ link GitLab: dòng tóm tắt của prototype, rồi bảng repo và ô tên, mã, tag của 1.22 (L2, Q-M4)
const BC = { link: ['ok', 'link matches'], ten: ['warn', 'name only'], gan: ['warn', 'similar name'], nhieu: ['err', 'several found'], khong: ['err', 'not found'] };
// D-74 (D-19, FR-141, AC-212): mức Code check từng repo của Find và dòng tóm tắt, như 1.22 (cầu trả hang[].kha_nang, kha_nang của /du-an/tim)
const KN = { co_the: ['ok', 'can compare'], mot_phan: ['warn', 'partial'], chua_ho_tro: ['', 'not supported'], chua_danh_gia: ['', 'not checked'] };
const knLevel = (x) => (x && x.muc === 'chua_danh_gia' && x.trong ? ['', 'empty repo'] : KN[(x || {}).muc] || ['', 'not checked']);
const knBadge = (x) => { const [c, t] = knLevel(x); const tip = x ? [x.ly_do, ...(x.bang_chung || [])].filter(Boolean).join('\n') : ''; return `<span class="badge${c ? ' ' + c : ''}" data-kn-muc${tip ? ` title="${esc(tip)}"` : ''}>${esc(t)}</span>`; };
function knLine(ds, all) {
  const n = (f) => ds.filter(f).length, co = n((x) => x && x.muc === 'co_the'), mp = n((x) => x && x.muc === 'mot_phan'), tr = n((x) => x && x.muc === 'chua_danh_gia' && x.trong), kh = ds.length - co - mp - tr;
  const parts = [co + ' can compare', mp + ' partial', ...(tr ? [tr + (tr === 1 ? ' empty repo' : ' empty repos')] : []), ...(kh ? [kh + ' not compared'] : [])];
  return 'Code check: ' + parts.join(', ') + '.' + (all && all.doi_chieu_goi_y ? ' Compare with code turns on for a new project when you save.' : ' No repo Jig can compare yet.');
}
function foundRows(out, k, input) {
  const hang = k.hang || [], chon = new Set(hang.filter((h) => (hang.some((x) => x.trong) ? h.trong : h.jenkins && (h.bang_chung === 'link' || h.bang_chung === 'ten'))).map((h) => h.repo));
  const name = String(k.goi_y || ''), jobs = hang.filter((h) => h.jenkins).length, apps = hang.filter((h) => h.argo && h.argo.length).length, inProj = hang.some((h) => h.trong);
  const awsEnvs = envSort(hang.flatMap((h) => (h.envs || []).map((e) => String(e).toUpperCase()))); // D-19 (Q-M4): Find AWS profiles… của 1.22 theo env của repo tìm được
  const id0 = name.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/^[-_]+/, '').slice(0, 64);
  out.innerHTML = `<div class="st-found stagger"><div style="--i:0">${brand('gitlab', 18)}<b>${esc(name)}</b><span class="badge ok">${icon('check')}Found</span><span class="faint st-small">${hang.length} repos · ${jobs} Jenkins jobs · ${apps} Argo apps</span></div><div style="--i:1" class="st-found-act">${inProj ? `<button class="btn sm" data-proj-upd>Update ${esc(M.du_an.ten)}</button>` : ''}<button class="btn primary sm" data-proj-add>${icon('plus')}Add to ${esc(W.name)}</button></div>
    <div class="st-found-repos"><div class="list">${hang.map((h, i) => `<div class="row"><input type="checkbox" class="check" data-r="${i}" ${chon.has(h.repo) ? 'checked' : ''} ${h.jenkins ? '' : 'disabled title="No Jenkins job for this repo"'} aria-label="${esc(h.repo)}"><b class="mono st-small">${esc(h.repo)}${h.trong ? ' <span class="badge">in project</span>' : ''}</b><span class="st-small faint" title="${esc(h.jenkins || '')}">${esc((h.envs || []).join(' ') || '—')}<span data-keys="${i}"></span></span><span class="badge ${(BC[h.bang_chung] || ['', ''])[0]}">${esc((BC[h.bang_chung] || ['', h.bang_chung])[1])}</span>${knBadge(h.kha_nang)}</div>`).join('')}</div><p class="faint st-small" data-kn>${esc(knLine(hang.map((h) => h.kha_nang), k.kha_nang))}</p>
    <div class="st-grid2"><div class="st-field"><label for="st-np-ten">Name</label><input class="input" id="st-np-ten" value="${esc(name ? name[0].toUpperCase() + name.slice(1) : '')}" autocomplete="off"></div><div class="st-field"><label for="st-np-ma">ID</label><input class="input mono" id="st-np-ma" value="${esc(id0)}" spellcheck="false" autocomplete="off"></div><div class="st-field"><label for="st-np-tag">AWS project tag</label><input class="input mono" id="st-np-tag" value="${esc(id0.split('-')[0])}" spellcheck="false" autocomplete="off"></div></div>
    ${awsEnvs.length ? `<div class="st-add" data-aws-find><div class="st-field"><label for="st-np-env">AWS environment</label><select class="select" id="st-np-env">${awsEnvs.map((e) => `<option value="${esc(e.toLowerCase())}">${esc(e)}</option>`).join('')}</select></div><button class="btn ghost sm" data-find-aws>${icon('search')}Find AWS profiles…</button><select class="select mono" data-aws-prof aria-label="AWS profile" hidden></select><button class="btn sm" data-count-keys hidden>Count keys</button></div><p class="faint st-small" data-aws-msg role="status"></p>` : ''}</div></div>`;
  const picked = () => hang.filter((h, i) => out.querySelector(`[data-r="${i}"]`).checked).map((h) => h.repo);
  // D-19, D-42: Setup 1.22 «Find AWS profiles…» rồi «Count keys» (/du-an/sm): profile có secret của env, đếm tên key theo repo (chỉ đọc tên, không value)
  const fa = out.querySelector('[data-find-aws]');
  if (fa) {
    const env = out.querySelector('#st-np-env'), prof = out.querySelector('[data-aws-prof]'), cnt = out.querySelector('[data-count-keys]'), msg = out.querySelector('[data-aws-msg]');
    const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('faint', !bad); msg.style.color = bad ? 'var(--err-ink)' : ''; };
    const reset = () => { prof.hidden = true; cnt.hidden = true; prof.replaceChildren(); out.querySelectorAll('[data-keys]').forEach((x) => { x.textContent = ''; }); say(''); };
    env.onchange = reset; out.querySelector('#st-np-tag').addEventListener('input', reset);
    fa.onclick = async () => {
      reset(); fa.disabled = true; say('Finding AWS profiles…');
      const r = await JIG.post('/du-an/sm', { env: env.value, tag: out.querySelector('#st-np-tag').value.trim() });
      fa.disabled = false; if (!out.isConnected) return;
      if (r.loi) { say(r.loi, true); return; }
      prof.innerHTML = (r.profile || []).map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join(''); prof.hidden = false; cnt.hidden = false;
      say('Confirm the profile, then count keys. Only key names are read.'); prof.focus();
    };
    cnt.onclick = async () => {
      cnt.disabled = true; say('Reading key names…');
      const r = await JIG.post('/du-an/sm', { env: env.value, tag: out.querySelector('#st-np-tag').value.trim(), profile: prof.value });
      cnt.disabled = false; if (!out.isConnected) return;
      if (r.loi) { say(r.loi, true); return; }
      hang.forEach((h, i) => { const n = (r.so || {})[h.repo]; const x = out.querySelector(`[data-keys="${i}"]`); if (x) x.textContent = n == null ? '' : ` · ${n} key${n === 1 ? '' : 's'}`; });
      say(`Account ${r.account || '—'}. ${+r.khac || 0} more keys carry this project tag but match no repo.`);
    };
  }
  out.querySelector('[data-proj-add]').onclick = async (e) => {
    const x = e.currentTarget, ten = out.querySelector('#st-np-ten').value.trim(), ma = out.querySelector('#st-np-ma').value.trim(), tag = out.querySelector('#st-np-tag').value.trim(), repos = picked();
    const KH = /^[a-z0-9][a-z0-9_-]{0,63}$/, why = !repos.length ? 'Tick at least one repo that has a Jenkins job.' : !ten ? 'Name the project.' : !KH.test(ma) ? 'ID uses lowercase letters, numbers and dashes.' : M.du_an_ds.some((p) => p.ma === ma) ? 'This ID is in use.' : !KH.test(tag) ? 'AWS project tag uses lowercase letters, numbers and dashes.' : '';
    if (why) { JIG.toast(why, 'warn'); return; }
    x.disabled = true;
    const r = await JIG.post('/du-an/them', { ten, ma, tag, repos, chon: false });
    if (r.loi) { x.disabled = false; JIG.toast(esc(r.loi), 'err'); return; }
    const w = M.ws.dang;
    if (w && w.ma) { const s = await JIG.post('/workspace/luu', { ma: w.ma, ten: w.ten, mau: w.mau, du_an: [...w.du_an, r.ma || ma], cong_cu: w.cong_cu }); if (s.loi) JIG.toast(esc(s.loi), 'warn'); }
    await load(); shellRead(); out.innerHTML = ''; input.value = ''; draw(); JIG.toast(`${esc(ten)} added to ${esc(W.name)}`);
  };
  out.querySelector('[data-proj-upd]')?.addEventListener('click', async () => {
    if (typeof W_.hoiBoDo === 'function' && !W_.hoiBoDo()) return;
    const r = await JIG.post('/du-an/cap-nhat', { repos: picked() });
    if (r.loi) { JIG.toast(esc(r.loi), 'err'); return; }
    await load(); out.innerHTML = ''; input.value = ''; draw(); reloadTools(['ct', 'jk', 'gt', 'ar', 'sm', 'ap']); JIG.toast(`Saved. ${esc(M.du_an.ten)} now has ${r.so} repos.`);
  });
}

// Hộp workspace (FR-129 của 1.22: tên, màu, Project, công cụ; xoá ở hộp sửa) vẽ bằng modal của prototype
async function wsForm(w) {
  const f = w ? { ma: w.ma, ten: w.ten, mau: w.mau, du_an: [...w.du_an], cong_cu: [...w.cong_cu] } : { ma: '', ten: '', mau: [1, 2, 3, 4, 5, 6, 7].slice(0, M.ws.so_mau).find((i) => !M.ws.ds.some((x) => x.mau === i)) || 1, du_an: [], cong_cu: [...RAIL] };
  const v = await JIG.modal({
    title: w ? 'Edit workspace' : 'New workspace', width: 560,
    body: `<div class="st-wsf"><div class="st-field"><label for="st-wsf-ten">Name</label><input class="input" id="st-wsf-ten" data-nw placeholder="e.g. Payments" maxlength="${M.ws.ten_dai}" value="${esc(f.ten)}" autocomplete="off" spellcheck="false"></div>
      <div class="st-field"><label>Color</label><div class="st-wsf-mau" role="group" aria-label="Color">${Array.from({ length: M.ws.so_mau }, (_, i) => i + 1).map((n) => `<button type="button" style="--ws:var(--ws-${n})" data-mau="${n}" aria-pressed="${f.mau === n}" aria-label="Color ${n}"></button>`).join('')}</div></div>
      <div class="st-field"><label>Projects</label><div class="st-wsf-tick">${M.du_an_ds.map((p) => `<label><input type="checkbox" class="check" data-p="${esc(p.ma)}" ${f.du_an.includes(p.ma) ? 'checked' : ''}>${esc(p.ten)}</label>`).join('')}</div></div>
      <div class="st-field"><label>Tools to show</label><div class="st-wsf-tick">${RAIL.map((t) => `<label><input type="checkbox" class="check" data-t="${t}" ${f.cong_cu.includes(t) ? 'checked' : ''}>${RAIL_NAME[t]}</label>`).join('')}</div></div>
      <p class="st-small faint" data-wsf-msg>${w ? '' : 'You can add projects to it afterwards.'}</p></div>`,
    actions: [...(w ? [{ label: 'Delete workspace', kind: 'danger', value: 'xoa' }] : []), { label: 'Cancel', kind: 'ghost', value: null }, { label: w ? 'Save' : 'Create', kind: 'primary', value: 'luu' }],
    onMount(m, done) {
      const ok = [...m.querySelectorAll('.modal-foot .btn')].pop(), msg = m.querySelector('[data-wsf-msg]'), name = m.querySelector('[data-nw]');
      const chk = () => {
        const ten = name.value.trim().replace(/\s+/g, ' '), low = ten.toLowerCase();
        f.ten = ten; f.du_an = [...m.querySelectorAll('[data-p]')].filter((x) => x.checked).map((x) => x.dataset.p); f.cong_cu = [...m.querySelectorAll('[data-t]')].filter((x) => x.checked).map((x) => x.dataset.t);
        const why = !ten ? 'Name the workspace.' : low === 'all projects' || M.ws.ds.some((y) => y.ma !== f.ma && y.ten.toLowerCase() === low) ? 'Another workspace has this name.' : !f.du_an.length ? 'Pick at least one project.' : !f.cong_cu.length ? 'Pick at least one tool.' : '';
        ok.disabled = !!why; msg.textContent = why || (w ? '' : 'You can add projects to it afterwards.');
      };
      m.addEventListener('input', chk); m.addEventListener('change', chk);
      m.querySelectorAll('[data-mau]').forEach((b) => { b.onclick = () => { f.mau = +b.dataset.mau; m.querySelectorAll('[data-mau]').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.mau === f.mau))); }; });
      name.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing && !ok.disabled) done('luu'); };
      chk(); setTimeout(() => name.focus(), 40);
    },
  });
  if (v === 'xoa') {
    if (!await JIG.confirm({ title: `Delete workspace ${esc(w.ten)}?`, body: `<p>Projects, secrets and builds are not deleted.${M.ws.dang.ma === w.ma ? ' Jig goes back to All projects.' : ''}</p>`, confirm: 'Delete workspace', danger: true })) return;
    const cur = M.ws.dang.ma === w.ma, k = await JIG.post('/workspace/xoa', { ma: w.ma });
    if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
    try { LS.removeItem('jig-ws-' + w.ma); if (cur && /^prod$/i.test(LS.getItem('jig-env') || '')) LS.removeItem('jig-env'); if (cur) W_.sessionStorage.removeItem('jig-env-prod'); } catch { /* kho bị chặn */ } // về All projects không tự vào PROD (FR-132)
    await load(); shellRead(); draw(); JIG.toast(`${esc(w.ten)} deleted.${cur ? ' Jig is back in All projects.' : ''}`, 'info'); return;
  }
  if (v !== 'luu') return;
  if (f.ma && M.ws.dang.ma === f.ma && !f.du_an.includes(M.du_an.ma) && typeof W_.hoiBoDo === 'function' && !W_.hoiBoDo()) return; // sửa workspace đang dùng làm đổi Project
  const k = await JIG.post('/workspace/luu', { ...(f.ma ? { ma: f.ma } : {}), ten: f.ten, mau: f.mau, du_an: f.du_an, cong_cu: f.cong_cu });
  if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
  const before = M.du_an.ma;
  await load(); shellRead(); if (M.du_an.ma !== before) reloadTools(['ct', 'jk', 'gt', 'ar', 'sm', 'ap']);
  draw(); JIG.toast(`${esc(f.ten)} saved.`);
}

function codeModal(reset) {
  const cd = M.code;
  JIG.modal({
    title: reset ? 'Set a new confirmation code' : cd.set ? 'Change confirmation code' : 'Set a confirmation code', width: 460,
    body: `${reset || !cd.set ? '' : '<div class="st-field"><label>Current code</label><input class="input" type="password" data-c0 autocomplete="off"></div>'}<div class="st-field" style="margin-top:12px"><label>New code, 10 or more characters</label><input class="input" type="password" data-c1 autocomplete="off"><div class="st-meter"><i></i></div></div><div class="st-field" style="margin-top:12px"><label>Repeat</label><input class="input" type="password" data-c2 autocomplete="off"><small data-cmsg></small></div>`,
    actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Save code', kind: 'primary', value: 1 }],
    onMount(m, done) {
      const [c0, c1, c2] = ['[data-c0]', '[data-c1]', '[data-c2]'].map((s) => m.querySelector(s)), ok = [...m.querySelectorAll('.modal-foot .btn')].pop(), msg = m.querySelector('[data-cmsg]'), bar = m.querySelector('.st-meter i');
      const chk = () => {
        const a = c1.value, good = a.length >= 10 && a === c2.value && (!c0 || c0.value.length);
        bar.style.width = Math.min(100, a.length * 8) + '%'; bar.dataset.lv = a.length >= 14 ? 'ok' : a.length >= 10 ? 'warn' : 'err';
        msg.textContent = c2.value && a !== c2.value ? 'Codes do not match.' : a && a.length < 10 ? `${10 - a.length} more characters.` : '';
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

// ── Lối vào của shell (setup.html): moO(id cũ của 1.22), moWorkspaces, moDau, vePhien ──
const MO_O = { 'c-gd': 'appearance', 'c-prod': 'security', 'c-ma': 'security', 'c-gitlab': 'connections', 'c-jenkins': 'connections', 'c-argo': 'connections', 'c-aws': 'connections',
  'c-ws': 'workspaces', 'c-duan': 'workspaces', 'c-cong-cu': 'tools', 'c-to-chuc': 'general', 'c-xuat': 'sharing' };
JIG.setup = {
  ready: false,
  moO(id) {
    const t = MO_O[id] || (TABS.some((x) => x.id === id) ? id : 'general'); go(t);
    const card = { 'c-gitlab': 'gitlab', 'c-jenkins': 'jenkins', 'c-argo': 'argo', 'c-aws': 'aws' }[id];
    setTimeout(() => { const c = card ? root.querySelector(`[data-conn="${card}"]`) : id === 'c-prod' ? root.querySelector('.st-prod') : null; if (c) { c.scrollIntoView({ block: 'center' }); c.classList.add('st-pulse-ok'); } (c && [...c.querySelectorAll('button')].find((x) => !x.disabled))?.focus(); }, 60);
  },
  moWorkspaces(kieu) { go('workspaces'); if (kieu === 'moi' && M && M.ws.ds.length < M.ws.toi_da) wsForm(null); },
  moDau() { const f = [...root.querySelectorAll('.st-pane input, .st-pane select, .st-pane button')].find((x) => !x.disabled) || root.querySelector('.st-nav [aria-selected=true]'); f?.focus(); },
  vePhien() { if (tab === 'security' && root && root.isConnected) { const p = W_.PP; if (p && M) M.prod = { ...M.prod, ...p }; draw(); } },
};

JIG.screen('setup', {
  render,
  show() { if (M) refresh(); }, // mở lại Setup: cửa sổ khác có thể vừa đổi workspace, token
  busy() { const n = TABS.reduce((a, t) => a + dirtyKeys(t.id).length, 0); return n ? `${n} unsaved change${n > 1 ? 's' : ''} in Setup` : ''; },
});

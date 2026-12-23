// man/cho/trang/cho.js — màn Waiting on me (PRD Jig Midnight FR-174 đến FR-178), dựng 1:1 từ prototype/screens/cho.js: cùng bố cục, tên lớp,
// data-id, nhãn, hằng số (đọc lại 45 s, D-F2, vàng ≥ 60 phút build, ≥ 120 phút MR, hàng rời 420 ms, giữ 1,5 s, skeleton 420 ms) và chuyển động.
// Dữ liệu thật từ cầu, không MOCK (L3): GET /cho/doc (build chờ duyệt ở mọi env có Approval, MR đang mở tôi merge được), POST /cho/duyet/nhieu (Approve,
// Reject theo lô; server kiểm mã), GET /cho/xu-ly (ai đã duyệt hay từ chối), GET /cho/log, POST /cho/mr/gop, /cho/mr/dong (không mã, FR-171; hộp Merge không gõ nhánh, D-16).
// MR không có nút Approve: duyệt MR làm trên GitLab. Lệch prototype có mã §9: M-W2 (lý do Reject ≥ 3 ký tự), M-W3 (toast ghi tên), M-W4 (20 mục, một Project),
// M-W5 (không viền PROD ở tab GitLab), M-W6 (không hai dấu cách), M-W7 (PT có Approval), M-J1 (stage thật). Hộp Merge theo prototype (D-16).
// Phần 1.22 prototype không vẽ (L2), mặc component prototype: nguồn đọc lỗi (.callout.err, số «?»), Jenkins PROD Not set, build có tham số
// (Answer in Jenkins), workspace nhiều Project (tên Project trên hàng), việc ở workspace khác (D-19, D-31). ⌘A như ô chọn tất cả (D-30).
import { JIG, esc, icon, brandTheo, ENV_C, HIGH } from '/ui/jig.js';

const W = window;
const POLL_S = 45; // FR-177, D-F2 (AC-685): Jig đọc lại build chờ duyệt mỗi 45 giây
const WARN_BUILD_MIN = 60; // thời gian chờ ở Approval tô vàng
const WARN_MR_MIN = 120; // MR chưa cập nhật tô vàng
const LEAVE_MS = 420;
const GONE_MS = 1500;
const SKEL_MS = 420;
const LOT_MAX = 20; // M-W4: tối đa 20 mục, một Project mỗi lô
const BG_S = 45; // màn không hiện: đọc nền cho số rail, Dock (D-F2, AC-685; thay chu kỳ 60 s của 1.22)
// AC-414 (D-80, D-71): env đã chọn nhớ theo workspace; PROD chỉ nhớ theo cửa sổ (sessionStorage), localStorage không bao giờ giữ PROD
const ENV_MEM = JIG.envMem('cho-env');

// ── Nối shell (trang nằm trong iframe của shell.html) ──
const topWin = () => { try { return W.top && W.top !== W ? W.top : null; } catch { return null; } };
const shell = (n, ...a) => { try { const t = topWin(); return t && typeof t[n] === 'function' ? t[n](...a) : undefined; } catch { return undefined; } };
const goShell = (hash) => { try { (topWin() || W).location.hash = hash; } catch { /* không đổi được màn */ } };
const secondWindow = () => { try { return !!(topWin() && topWin().jigCuaPhu); } catch { return false; } };
// Gọi cầu với Project nêu đích danh (lớp fetch của ui/chung.js giữ header mình đặt): đọc, ghi ở Project của mục (M-W4)
const hdr = (p) => (p ? { 'X-Jig-Project': p } : {});
const getP = async (path, p) => { try { return await (await W.fetch(path, { cache: 'no-store', headers: hdr(p) })).json(); } catch { return { loi: 'Jig cannot be reached.' }; } };
const postP = async (path, body, p) => {
  try { return await (await W.fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...hdr(p) }, body: JSON.stringify(body) })).json(); } catch { return { loi: 'Jig cannot be reached.' }; }
};

// ── Dữ liệu ──
const bkey = (b) => b.url + '|' + b.id;
const NUM = new Map(); // data-id của hàng là số như prototype (#id); khoá thật là url|input
const numOf = (k) => { if (!NUM.has(k)) NUM.set(k, NUM.size + 1); return NUM.get(k); };
const hue = (n) => [...String(n || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 5;
// Chữ đầu của hai từ đầu như MOCK.people của prototype (Khoa Le Van → KL); một từ thì hai chữ đầu (prototype person())
const initials = (n) => { const w = String(n || '?').trim().split(/\s+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || '?').slice(0, 2)).toUpperCase(); };
const avatar = (name) => `<span class="jk-av" style="--c:var(--ws-${hue(name) + 1})" data-tip="${esc(name)}">${esc(initials(name))}</span>`;
const glAvatar = (name, size = 24) => `<span class="gl-av" style="--c:var(--ws-${hue(name) + 1});--sz:${size}px" data-tip="${esc(name)}">${esc(initials(name))}</span>`;
const jobOf = (b) => ({ ...b, prodSide: b.cum === 'prod', key: bkey(b), n: numOf(bkey(b)), svc: b.repo || '', tag: b.tag || b.rc_tag || b.image_tag || '', by: { name: b.ai || 'unknown' }, since: b.cho_tu || b.luc || Date.now() });
const stepper = (j) => JIG.stepper((j.stage || []).map((s) => ({ n: s.ten, st: s.tt }))); // M-J1: stage thật từ wfapi

const mrKey = (m) => `${m.repo} !${m.iid}`;
const PIPE = { success: ['ok', 'passed'], failed: ['err', 'failed'], running: ['run', 'running'], pending: ['', 'pending'] };
const pipeOf = (s) => ({ created: 'pending', waiting_for_resource: 'pending', preparing: 'pending', scheduled: 'pending' })[s] || s || '';
const pipeBadge = (m) => { const p = pipeOf(m.pipeline); const [k, l] = PIPE[p] || ['', p || 'none']; return `<span class="badge ${k} gl-pipe">${p === 'running' ? '<span class="spin"></span>' : `<span class="dot ${k}"></span>`}${esc(l)}</span>`; };
// Lý do khoá Merge theo thứ tự của prototype (git.js mergeBlock, FR-188), rồi các trạng thái GitLab mà 1.22 đã có câu (L2)
const GOP = { need_rebase: 'Needs a rebase', blocked_status: 'Blocked by another merge request', requested_changes: 'A reviewer requested changes', ci_must_pass: 'Pipeline must pass',
  ci_still_running: 'Pipeline is still running', checking: 'GitLab is still checking it', unchecked: 'GitLab is still checking it', preparing: 'GitLab is still checking it',
  approvals_syncing: 'GitLab is still checking it', not_open: 'No longer open', conflict: 'Has conflicts', draft_status: 'Draft — mark as ready first' };
const approvers = (m) => (m.nguoi_duyet || []).length;
const mergeBlock = (m) => {
  const p = pipeOf(m.pipeline), x = approvers(m), need = m.can || 0;
  if (m.nhap) return 'Draft — mark as ready first';
  if (m.xung_dot) return 'Has conflicts — rebase on ' + m.dich;
  if (p === 'failed') return 'Pipeline failed';
  if (p === 'running' || p === 'pending') return 'Pipeline must pass (' + p + ')';
  if (x < need) return `Needs ${need - x} more approval${need - x > 1 ? 's' : ''}`;
  if (m.threads) return `${m.threads} unresolved thread${m.threads > 1 ? 's' : ''}`;
  if (m.gop === 'discussions_not_resolved') return 'Unresolved threads'; // cầu không đếm được thread (L2)
  if (m.gop && m.gop !== 'mergeable' && m.gop !== 'not_approved') return GOP[m.gop] || 'GitLab status: ' + String(m.gop).replace(/_/g, ' ');
  if (!m.quyen_gop) return 'Your account cannot merge this merge request';
  return '';
};
const mergeable = (m) => !mergeBlock(m);

// Chọn theo workspace (trong bộ nhớ của trang như prototype). Build mới vào hàng chờ thì mặc định được tích; MR thì không.
const SEL = {};
const selOf = (ws) => (SEL[ws.ma || ''] ||= { jk: new Set(), seen: new Set(), gl: new Set() });
let DATA = null; // lần đọc /cho/doc gần nhất (nguồn lỗi thì giữ phần của lần đọc được trước)
const BY = new Map(); // khoá build → build
const DONE = new Set(); // build tôi vừa duyệt, từ chối: rời ngay, không đợi lượt đọc sau
// AC-738 (C-P1): MR tôi vừa merge, đóng từ Waiting (khoá mrKey). Lượt /cho/doc bắt đầu trước lúc ghi có thể còn mang MR đó:
// apply() lọc theo tập này cho tới khi một lượt đọc GitLab không lỗi không còn MR đó (mở lại trên web thì hiện lại).
const GL_DONE = new Set();
let SNAP = {}; // ảnh chụp lần đọc gần nhất: env → khoá build đang chờ (danh sách chỉ đổi khi đọc lại)

const envsOf = () => (DATA && DATA.envs) || [];
// AC-376 (FR-236): dòng cụm PROD (PROD, PREPROD uses = prod) theo phép kiểm Jenkins PROD (C-PROD-1 ở DATA.prod). Chưa sẵn sàng thì không chọn được.
// AC-377: theo từng build thì thêm quyen.submit (jenkins AC-374): false tắt kèm ly_do.submit, null (hay chưa có khoá) bật kèm «Permission not checked».
const qOf = (j) => ({ quyen: { submit: j.quyen && j.quyen.submit !== undefined ? j.quyen.submit : null }, ly_do: j.ly_do && typeof j.ly_do === 'object' ? j.ly_do : {} });
const gateOf = (j) => JIG.prodGate((DATA && DATA.prod) || null, j && j.prodSide ? qOf(j) : undefined, 'submit');
const pick = (j) => !!j.duoc && (!j.prodSide || gateOf(j).on);
const whyCls = (g) => 'pg-why ch-why' + (g && g.tt === 'dang_kiem' ? ' pg-chua' : '');
const prodEnv = (e) => ((DATA && DATA.prod_envs) || []).includes(e);
const take = (ws) => {
  const s = selOf(ws), m = {};
  envsOf().forEach((e) => {
    m[e] = [...BY.values()].filter((j) => j.env === e && !DONE.has(j.key)).sort((a, b) => a.since - b.since).map((j) => j.key);
    // AC-376: dòng PROD còn tắt (Jenkins PROD chưa sẵn sàng, đang kiểm) chưa tính là «đã thấy»: bật lên thì được tích sẵn như build mới
    m[e].forEach((k) => { const j = BY.get(k); if (!s.seen.has(k) && !(j.duoc && !pick(j))) { s.seen.add(k); if (pick(j)) s.jk.add(k); } });
  });
  return (SNAP = m);
};
const shown = (env) => (SNAP[env] || []).map((k) => BY.get(k)).filter((j) => j && !DONE.has(j.key));
const shownAll = () => envsOf().flatMap(shown);
const glNeed = () => (DATA && DATA.mr) || [];

// Nạp một lần đọc. Nguồn lỗi: giữ phần đọc được gần nhất của nguồn đó, dòng lỗi nói rõ (L2, 1.22)
function apply(k) {
  const prev = DATA, errs = k.loi || [];
  const jErr = errs.some((x) => x.nguon === 'Jenkins'), gErr = errs.some((x) => x.nguon === 'GitLab');
  if (prev && jErr) { k.build = prev.build; k.envs = (k.envs || []).length ? k.envs : prev.envs; }
  // AC-376: cụm PROD của một Project không đọc được: giữ build PROD đọc được trước (tắt qua pick), không coi là «người khác đã xử lý»
  const pBad = new Set(((k.prod_loi) || []).map((x) => x.du_an));
  if (prev && !jErr && pBad.size) {
    const have = new Set((k.build || []).map(bkey));
    k.build = (k.build || []).concat((prev.build || []).filter((b) => b.cum === 'prod' && pBad.has(b.du_an) && !have.has(bkey(b))));
  }
  if (prev && gErr) { k.mr = prev.mr; k.mr_da = prev.mr_da; }
  if (!gErr && Array.isArray(k.mr)) { const now = new Set(k.mr.map(mrKey)); [...GL_DONE].forEach((x) => now.has(x) || GL_DONE.delete(x)); }
  if (GL_DONE.size && Array.isArray(k.mr)) k.mr = k.mr.filter((m) => !GL_DONE.has(mrKey(m)));
  DATA = k;
  BY.clear();
  (k.build || []).forEach((b) => { const j = jobOf(b); BY.set(j.key, j); });
  [...DONE].forEach((x) => BY.has(x) || DONE.delete(x));
  return jErr;
}

// Số trên rail và Dock = MR cần tôi duyệt + build đang chờ (FR-174); nguồn lỗi thì «?» như 1.22
const railCount = (ws) => (DATA && DATA.dem === '?' ? '?' : String(glNeed(ws).length + shownAll().length));
function updRail(ws) {
  if (!DATA) return;
  const n = railCount(ws), t = n === '0' ? '' : n;
  shell('railCho', t);
  // eslint-disable-next-line no-undef -- soDock của ui/chung.js (số trên Dock, FR-137: chỉ cửa sổ chính)
  if (!secondWindow() && typeof soDock === 'function') soDock(t);
}

let cur = null;

function render(host, { ws }) {
  const st = selOf(ws);
  const sub = JIG.sub();
  const tab = ['gitlab', 'jenkins'].includes(sub) ? sub : JIG.store.get('cho-tab', 'jenkins');
  host.className = 'ch';
  host.innerHTML = JIG.pageHead({
    iconName: 'hourglass', title: 'Waiting on me', sub: `Approvals in ${esc(ws.ten)} that need you — act right here.`,
    actions: `<button class="btn" data-refresh>${icon('refresh')}Refresh</button>`,
  }) + '<div data-tabs></div><div data-body></div>';
  const body = host.querySelector('[data-body]');
  let env = null;
  const pickEnv = () => {
    const envs = envsOf();
    if (envs.includes(env)) return;
    // AC-414: chưa chọn trong cửa sổ này thì không tự chọn PROD (chỉ có PROD: không chọn tab nào, «Pick an environment», Q-414-4)
    const k = ENV_MEM.get(ws.ma || ''), low = envs.filter((e) => e !== 'PROD');
    env = envs.includes(k) ? k : low.find((e) => shown(e).length) || low[0] || null;
  };
  // sending: khoá build đang gửi Approve, Reject, và khoá MR (mrKey) đang gửi Merge, Close (AC-738). Trong lúc gửi không đọc lại (poller paused), và build đó không bao giờ bị coi là «người khác xử lý».
  const C = cur = { el: host, ws, tab, fresh: new Set(), first: true, moi: false, last: 0, sending: new Set() };
  const tabs = JIG.tabs([{ id: 'gitlab', label: 'GitLab', icon: brandTheo('gitlab', 16) }, { id: 'jenkins', label: 'Jenkins', icon: brandTheo('jenkins', 16) }], {
    active: tab, onChange: (id) => { C.tab = id; JIG.store.set('cho-tab', id); JIG.setSub(id); draw(true); },
  });
  tabs.el.querySelectorAll('button').forEach((b) => b.insertAdjacentHTML('beforeend', `<span class="ch-n" data-n="${b.getAttribute('data-id')}"></span>`));
  host.querySelector('[data-tabs]').append(tabs.el);
  if (sub !== tab) JIG.setSub(tab);

  const bump = (s, n) => { if (s && s.textContent !== String(n)) { s.textContent = n; s.classList.toggle('zero', !n); s.classList.remove('ch-bump'); void s.offsetWidth; s.classList.add('ch-bump'); } };
  C.counts = () => {
    if (!DATA) return;
    bump(host.querySelector('[data-n=gitlab]'), glNeed(ws).length);
    bump(host.querySelector('[data-n=jenkins]'), shownAll().length);
    envsOf().forEach((e) => bump(host.querySelector(`[data-envn="${e}"]`), shown(e).length));
    updRail(ws);
  };
  // Viền đỏ cả cửa sổ khi làm việc với PROD ở tab Jenkins; tab GitLab không viền (M-W5). Env của Waiting không ghi vào env chung.
  C.frameEnv = () => (C.tab === 'jenkins' && env ? env : '');
  if (typeof JIG.frameEnv === 'function') JIG.frameEnv(() => (cur === C ? C.frameEnv() : ''));
  const prodFrame = () => shell('veProd');
  const draw = C.draw = (anim) => { pickEnv(); C.tab === 'jenkins' ? drawJk(anim) : drawGl(anim); C.counts(); prodFrame(); };

  // ── Lỗi nguồn, Not set, việc ở workspace khác (L2: prototype không vẽ; câu của 1.22 trong component prototype) ──
  const problems = (which) => {
    const many = DATA && DATA.du_an && DATA.du_an.length > 1;
    const errs = ((DATA && DATA.loi) || []).filter((x) => x.nguon === which);
    const out = errs.map((x) => `<div class="callout err">${icon('alert')}<span>${x.ten && many ? `<b>${esc(x.ten)}:</b> ` : ''}${esc(x.loi)} ${x.doc_luc ? `Last read at ${esc(x.doc_luc)}.` : 'Not read yet.'}${['het_han', 'quyen', 'thieu', 'tu_choi'].includes(x.kieu) ? `<button class="btn sm" data-setup="connections">${icon('gear')}Open Setup</button>` : ''}</span></div>`);
    if (which === 'GitLab') ((DATA && DATA.mot_phan) || []).forEach((x) => out.push(`<div class="callout warn">${icon('alert')}<span>${esc(x.ten)}: could not read merge requests of ${esc(x.repo)}.</span></div>`));
    // AC-376: một dòng mỗi Project khi Jenkins PROD chưa sẵn sàng, ở env cụm PROD; Open Setup tới Setup › PROD access (JIG.openSetup)
    if (which === 'Jenkins' && env) ((DATA && DATA.prod_loi) || []).filter((x) => (x.envs || []).includes(env)).forEach((x) => out.push(`<div class="callout err ch-ploi" role="status">${icon('alert')}<span>${x.ten && many ? `<b>${esc(x.ten)}:</b> ` : ''}${esc(/^Jenkins PROD\b/.test(String(x.ly_do || '')) ? x.ly_do : 'Jenkins PROD: ' + (x.ly_do || ''))}<button class="btn sm" data-setup="prod-jenkins">${icon('gear')}Open Setup</button></span></div>`));
    if (which === 'Jenkins' && env && ((DATA && DATA.chua_dat) || []).includes(env)) out.push(`<div class="callout warn">${icon('alert')}<span>Jenkins PROD: Not set. Add its address in Setup › General.<button class="btn sm" data-setup="general">${icon('gear')}Open Setup</button></span></div>`);
    return out.length ? `<div class="ch-loi">${out.join('')}</div>` : '';
  };
  // Việc ở workspace khác (FR-131 của 1.22, giữ theo D-19): một dòng cuối, không vào số. Có việc thì dòng là nút .btn.ghost.sm mở danh sách
  // (D-31): mỗi việc một hàng .row trong .card, nút «Open in <WS>» đổi workspace rồi mở Waiting ở đúng tab, env của việc đó.
  const wsList = () => (typeof WS_DS !== 'undefined' && Array.isArray(WS_DS) ? WS_DS : []); // eslint-disable-line no-undef -- WS_DS của ui/chung.js
  const wsOf = (x) => wsList().find((w) => w.ma !== ws.ma && (w.du_an || []).includes(x.du_an));
  const other = () => { const h = otherInner(); return h ? `<div class="ch-obox">${h}</div>` : ''; };
  const otherInner = () => {
    const n = DATA && DATA.ngoai;
    if (!n || !((n.ds || []).length || (n.loi || []).length || (n.dang_doc || []).length)) return '';
    const names = (ds) => (ds.length < 2 ? ds.join('') : ds.slice(0, -1).join(', ') + ' and ' + ds[ds.length - 1]);
    const parts = [];
    if ((n.loi || []).length) parts.push(names(n.loi) + ' could not be read');
    if ((n.dang_doc || []).length) parts.push('reading ' + names(n.dang_doc) + '…');
    const ds = n.ds || [];
    const groups = {};
    ds.forEach((x) => { const w = wsOf(x); if (w) (groups[w.ma] ||= { w, n: 0 }).n++; });
    const btns = Object.values(groups).map((g) => `<button class="btn sm" data-ws="${esc(g.w.ma)}">${g.n} in ${esc(g.w.ten)}${icon('right')}</button>`).join('');
    const line = parts.length ? 'Other workspaces: ' + esc(parts.join(' · ')) : `${ds.length} more in other workspaces`;
    C.otherDs = ds; // nút của hàng trỏ vào đúng danh sách đang vẽ (lượt đọc sau có thể đổi thứ tự DATA.ngoai.ds)
    if (!ds.length) return `<div class="ch-other">${icon('info')}<span>${line}</span></div>`;
    const open = !!C.otherOpen;
    return `<div class="ch-other"><button class="btn ghost sm" data-other aria-expanded="${open}" aria-controls="ch-other-ds">${icon(open ? 'chevron' : 'right')}<span>${line}</span></button>${btns}</div>`
      + (open ? `<div class="card ch-olist" id="ch-other-ds" aria-label="Waiting on me in other workspaces">${ds.map((x, i) => otherRow(x, i)).join('')}</div>` : '');
  };
  const otherRow = (x, i) => {
    const w = wsOf(x), b = x.loai === 'build';
    const title = b ? `${esc(x.repo)} <span class="ch-id mono">#${esc(x.so)}</span>` : `${esc(x.repo)} <span class="ch-iid mono">!${esc(x.iid)}</span> ${esc(x.tieu_de || '')}`;
    const tag = b ? x.rc_tag || x.image_tag || '' : '';
    const who = String((b ? x.ai : x.tac_gia) || 'unknown');
    const min = b ? (x.luc ? (Date.now() - x.luc) / 6e4 : null) : x.luc ? (Date.now() - Date.parse(x.luc)) / 6e4 : null;
    return `<div class="row ch-orow" data-i="${i}"><span class="badge">${b ? 'Build' : 'MR'}</span>
      <div class="ch-main"><div class="ch-title">${title}</div><div class="ch-meta"><span class="faint">${esc(x.ten || x.du_an || '')}</span>${b ? `<span class="ch-envtag" style="--c:${ENV_C[x.env] || 'var(--idle)'}">${esc(x.env)}</span>` : ''}${tag ? `<span class="tag">${esc(tag)}</span>` : ''}${x.cua_toi ? '<span class="faint">you started this</span>' : ''}</div></div>
      <span class="ch-who">${avatar(who)}<span class="muted">${esc(who)}</span></span>
      <span class="ch-age">${min === null ? '' : icon('clock') + JIG.ago(Math.max(0, min))}</span>
      <span class="ch-act">${w ? `<button class="btn sm" data-wsgo="${i}">Open in ${esc(w.ten)}${icon('right')}</button>` : ''}</span></div>`;
  };
  // Đổi workspace (shell) rồi ở lại Waiting của workspace đó; goTo: tab, env của việc vừa bấm (nhớ theo workspace đích như lựa chọn của người dùng)
  const switchWs = async (b, ma, x) => {
    b.disabled = true;
    if (x) { JIG.store.set('cho-tab', x.loai === 'build' ? 'jenkins' : 'gitlab'); if (x.loai === 'build' && x.env) ENV_MEM.set(ma, x.env); }
    const ok = await shell('jigDoiWs', ma, x ? { du_an: x.du_an } : undefined);
    if (ok === true) goShell(x ? '#cho/' + (x.loai === 'build' ? 'jenkins' : 'gitlab') : '#cho');
    if (b.isConnected) b.disabled = false;
    if (ok === undefined) JIG.toast('Open this in the Jig app.', 'info');
  };
  const wire = (box) => {
    box.querySelectorAll('[data-setup]').forEach((b) => { // FR-172: Not set → General; token → Connections; AC-376: prod-jenkins → Setup › PROD access
      const d = b.getAttribute('data-setup') || 'general';
      b.onclick = () => (d.startsWith('prod-') ? JIG.openSetup('setup:prod:' + d.slice(5)) : goShell('#setup/' + d));
    });
    box.querySelectorAll('[data-ws]').forEach((b) => { b.onclick = () => switchWs(b, b.getAttribute('data-ws')); }); // đổi xong thì ở lại Waiting của workspace đó
    box.querySelectorAll('[data-other]').forEach((b) => { b.onclick = () => { C.otherOpen = !C.otherOpen; redrawOther(); }; });
    box.querySelectorAll('[data-wsgo]').forEach((b) => { b.onclick = () => { const x = (C.otherDs || [])[+b.getAttribute('data-wsgo')], w = x && wsOf(x); if (w) switchWs(b, w.ma, x); }; });
  };
  // Vẽ lại riêng phần việc ở workspace khác (mở, đóng danh sách) mà không vẽ lại bảng: giữ lựa chọn, cuộn và focus của nút
  const redrawOther = (keepFocus = true) => {
    const box = body.querySelector('.ch-obox');
    if (!box) { const h = other(); if (h && body.querySelector('[data-jlist], .ch-bar, .ch-empty')) { body.insertAdjacentHTML('beforeend', h); wire(body.querySelector('.ch-obox')); } return; }
    const had = box.contains(W.document.activeElement) ? W.document.activeElement : null;
    const focusKey = had ? (had.hasAttribute('data-other') ? '[data-other]' : had.hasAttribute('data-ws') ? `[data-ws="${had.getAttribute('data-ws')}"]` : had.hasAttribute('data-wsgo') ? `[data-wsgo="${had.getAttribute('data-wsgo')}"]` : '') : '';
    const h = otherInner();
    if (!h) { box.remove(); return; }
    box.innerHTML = h; wire(box);
    const b = keepFocus ? box.querySelector('[data-other]') : focusKey ? box.querySelector(focusKey) : null;
    if (b && b.focus) b.focus();
  };

  // Đọc lại build chờ duyệt mỗi 45 s (tạm dừng khi hộp mở, đang gửi Approve/Reject hay cửa sổ ẩn; ngăn kéo Log không làm dừng, JIG.poller). Giữ lựa chọn; build mới tích sẵn; build người khác đã xử lý rời kèm tên.
  async function refreshJk() {
    const moi = C.moi; C.moi = false;
    const k = await JIG.get('/cho/doc' + (moi ? '?moi=1' : ''));
    if (!host.isConnected) return;
    C.last = Date.now();
    if (!k || !Array.isArray(k.build)) {
      C.fail = (k && k.loi) || 'Jig cannot be reached.';
      if (!DATA) { await waitSkel; body.innerHTML = `<div class="card card-pad"><div class="callout err">${icon('alert')}<span>${esc(C.fail)}</span></div></div>`; } else JIG.toast(esc(C.fail), 'err');
      return;
    }
    C.fail = '';
    const first = C.first, viewEnv = env, envsBefore = envsOf().join();
    const before = first || !viewEnv ? [] : shown(viewEnv).map((j) => j.key);
    const old = new Map(BY);
    const jErr = apply(k);
    // AC-376: phép kiểm Jenkins PROD còn chạy (lần đầu sau khi mở cầu): đọc lại sau 2 s, tối đa 5 lần, không đợi chu kỳ 45 s mới bật dòng PROD
    if (k.prod && k.prod.trang_thai === 'dang_kiem' && (k.prod_envs || []).length && (C.kiem = (C.kiem || 0) + 1) <= 5) setTimeout(() => { if (host.isConnected && C.poll) C.poll.now(); }, 2000);
    else if (!(k.prod && k.prod.trang_thai === 'dang_kiem')) C.kiem = 0;
    take(ws);
    pickEnv();
    if (first) { C.first = false; await waitSkel; if (host.isConnected) draw(true); return; }
    const gone = jErr ? [] : before.filter((x) => !BY.has(x) && !DONE.has(x) && !C.sending.has(x));
    gone.forEach((x) => st.jk.delete(x));
    C.fresh = new Set(viewEnv === env ? shown(env).map((j) => j.key).filter((x) => !before.includes(x)) : []);
    // Ai đã xử lý: hỏi Jenkins theo Project của build (FR-177); không đọc được thì «elsewhere»
    const goneJobs = gone.map((x) => old.get(x)).filter(Boolean);
    const who = {};
    if (goneJobs.length) {
      const byP = {};
      goneJobs.forEach((j) => (byP[j.du_an || ''] ||= []).push(j));
      await Promise.all(Object.entries(byP).map(async ([p, js]) => {
        const r = await getP('/cho/xu-ly?' + js.map((j) => 'url=' + encodeURIComponent(j.url)).join('&'), p);
        Object.assign(who, (r && r.xu_ly) || {});
      }));
      if (!host.isConnected) return;
    }
    const note = (j) => { const w = who[j.url] || {}; const rej = w.kq === 'rejected'; return { rej, txt: w.ai ? `${rej ? 'Rejected' : 'Approved'} by ${w.ai}` : `${rej ? 'Rejected' : 'Approved'} elsewhere`, ai: w.ai || '' }; };
    const goneRows = goneJobs.map((j) => {
      const r = body.querySelector(`.ch-jrow[data-id="${j.n}"]`);
      if (r) { const t = note(j); r.classList.add('ch-gone'); const c = r.querySelector('[data-c]'); if (c) { c.checked = false; c.disabled = true; } r.querySelector('.ch-act').innerHTML = `<span class="badge ${t.rej ? 'err' : 'ok'} ch-gnote">${esc(t.txt)}</span>`; }
      return r;
    }).filter(Boolean);
    if (C.tab === 'jenkins' && goneRows.length) { await JIG.sleep(GONE_MS); await leave(goneRows); }
    if (!host.isConnected) return;
    const freshN = C.fresh.size; // drawList xoá C.fresh sau khi vẽ (prototype đọc sau khi đã xoá nên toast không bao giờ hiện ở tab Jenkins)
    if (envsOf().join() !== envsBefore) draw(false); else if (C.tab === 'jenkins') drawList(false); else drawGlIf();
    redrawOther(false); // việc ở workspace khác nằm ngoài [data-jlist]: vẽ lại theo lượt đọc này (giữ mở, đóng và focus)
    C.counts(); prodFrame();
    // M-W3: toast ghi tên người xử lý như hàng; không đọc được tên thì «someone else»
    goneJobs.forEach((j) => { const t = note(j); JIG.toast(`${esc(j.svc)} <span class="mono">#${esc(j.so)}</span> was ${t.rej ? 'rejected' : 'approved'} by ${t.ai ? esc(t.ai) : 'someone else'}`, 'info'); });
    if (freshN) JIG.toast(`${freshN} new build${freshN > 1 ? 's' : ''} waiting on ${esc(env)} — selected for you`, 'warn');
  }
  const poll = C.poll = JIG.poller(host, POLL_S, refreshJk, { source: 'Jenkins', paused: () => C.sending.size > 0 });
  // Đang ở màn khác (Waiting không hiện) mà cửa sổ còn hiện: vẫn đọc mỗi 45 giây cho số trên rail và Dock (FR-50, D-F2), không vẽ, không toast.
  // Cửa sổ ẩn thì không đọc (FR-177). Mở lại Waiting thì show() đọc ngay và vẽ lại. ?nen=1: cầu chỉ đọc nguồn đã hết hạn của workspace,
  // không kéo Project ngoài workspace (AC-459); phần ngoài của lượt này là đệm cũ, show() đọc lại đầy đủ.
  const quiet = setInterval(async () => {
    if (!host.isConnected) { clearInterval(quiet); return; }
    if (W.document.hidden || host.getClientRects().length) return;
    const k = await JIG.get('/cho/doc?nen=1');
    if (!host.isConnected || !k || !Array.isArray(k.build) || C.first) return;
    apply(k); take(ws); pickEnv(); C.counts();
  }, BG_S * 1000);
  // Tab GitLab đang mở mà lượt đọc mang MR khác: vẽ lại (giữ lựa chọn)
  let glSig = '';
  const sigOf = () => (DATA ? JSON.stringify([(DATA.mr || []).map(mrKey), (DATA.mr_da || []).map(mrKey), DATA.loi]) : '');
  const drawGlIf = () => { if (sigOf() !== glSig) drawGl(false); };

  host.querySelector('[data-refresh]').onclick = async () => {
    const b = host.querySelector('[data-refresh]'); b.disabled = true; b.innerHTML = '<span class="spin"></span>Reading…';
    C.moi = true;
    await poll.now(); if (!host.isConnected) return;
    b.disabled = false; b.innerHTML = icon('refresh') + 'Refresh';
    if (C.tab === 'gitlab') drawGl(false);
    if (C.fail) return;
    const errs = (DATA && DATA.loi) || [];
    if (errs.length) JIG.toast(esc(errs.map((x) => x.loi).join(' ')), 'err');
    else JIG.toast('Read GitLab and Jenkins just now');
  };
  const skel = () => `<div class="card">${Array.from({ length: 4 }, () => '<div class="row" style="grid-template-columns:20px 1fr 220px 120px 140px"><span class="skel" style="width:16px;height:16px"></span><div style="display:grid;gap:6px"><span class="skel" style="width:40%"></span><span class="skel" style="width:65%"></span></div><span class="skel"></span><span class="skel"></span><span class="skel"></span></div>').join('')}</div>`;

  // Hàng rời danh sách: thu chiều cao rồi vẽ lại
  const leave = (rows) => new Promise((r) => { rows.forEach((x) => { x.style.setProperty('--h', x.offsetHeight + 'px'); x.classList.add('ch-leave'); }); setTimeout(r, rows.length ? LEAVE_MS : 0); });

  // ── Tab Jenkins: chọn một env có Approval (PT, UAT, PREPROD, PROD của workspace, M-W7) rồi làm việc với env đó ──
  function drawJk(anim) {
    const envs = envsOf();
    body.innerHTML = `<div class="ch-jtop">
        <div class="seg ch-envseg" role="tablist" aria-label="Approval environment"><span class="pill"></span>${envs.map((e) => { const n = shown(e).length; return `<button role="tab" data-env="${esc(e)}" aria-selected="${e === env}"><span class="env-dot" style="--c:${ENV_C[e] || 'var(--idle)'}"></span>${esc(e)}<span class="ch-n ${n ? '' : 'zero'}" data-envn="${esc(e)}">${n}</span></button>`; }).join('')}</div>
        ${envs.length ? `<span class="faint ch-hint">Only ${esc(envs.join(', '))} have an Approval step</span>` : ''}<div class="grow"></div>${JIG.liveChip('Jig reads builds awaiting approval every 45 s')}</div>
      <div data-jlist></div>${other()}`;
    wire(body);
    const seg = body.querySelector('.ch-envseg');
    const movePill = () => { const on = seg.querySelector('[aria-selected=true]'), p = seg.querySelector('.pill'); if (on) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; } };
    W.requestAnimationFrame?.(movePill);
    C.selectEnv = (v) => {
      if (!v || v === env || !envs.includes(v)) return;
      env = v; ENV_MEM.set(ws.ma || '', env);
      seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', String(x.getAttribute('data-env') === v))); movePill(); prodFrame(); drawList(true);
    };
    seg.onclick = (e) => { const b = e.target.closest('[data-env]'); if (b) C.selectEnv(b.getAttribute('data-env')); };
    drawList(anim);
  }
  function drawList(anim) {
    const box = body.querySelector('[data-jlist]'); if (!box) return;
    const all = shown(env), can = all.filter(pick), sel = can.filter((j) => st.jk.has(j.key)), high = HIGH.has(env);
    const head = problems('Jenkins');
    if (!all.length) {
      const rest = envsOf().filter((e) => e !== env && shown(e).length);
      box.innerHTML = head + (env ? `<div class="card ch-jempty" style="--c:${ENV_C[env] || 'var(--idle)'}"><div class="empty"><span class="ch-okring">${icon('check')}</span><b>No builds waiting for approval on ${esc(env)}</b><span>Builds paused at Approval on ${esc(env)} show up here. Jig checks again every 45 s.</span>
        ${rest.length ? `<div class="btn-group">${rest.map((e) => `<button class="btn sm" data-goenv="${esc(e)}"><span class="env-dot" style="--c:${ENV_C[e] || 'var(--idle)'}"></span>${shown(e).length} waiting on ${esc(e)}${icon('right')}</button>`).join('')}</div>` : ''}</div></div>`
        : envsOf().length ? pickOne() : empty('jenkins'));
      box.querySelectorAll('[data-goenv]').forEach((b) => { b.onclick = () => C.selectEnv(b.getAttribute('data-goenv')); });
      wire(box);
      return;
    }
    const projects = new Set(sel.map((j) => j.du_an));
    // M-K3, M-W4: nút khoá có lý do bằng chữ
    // AC-376: env cụm PROD mà Jenkins PROD chưa sẵn sàng: Approve, Reject tắt với lý do bằng chữ trên thanh (không chỉ data-tip)
    const g = prodEnv(env) || all.some((j) => j.prodSide) ? gateOf() : null, why = g && !g.on ? g.why : '';
    const block = why || !sel.length ? why || 'Select builds first' : sel.length > LOT_MAX ? `Tick at most ${LOT_MAX} builds at a time` : projects.size > 1 ? 'Pick items from one project' : '';
    const btn = (b) => (block ? `<span data-tip="${esc(block)}">${b}</span>` : b);
    box.innerHTML = head + `<div class="ch-bar">
        <input type="checkbox" class="check" data-all aria-label="Select all builds on ${esc(env)}" ${can.length ? '' : 'disabled'}>
        <span><b>${sel.length}</b> of ${can.length} selected on <span class="ch-envtag" style="--c:${ENV_C[env] || 'var(--idle)'}">${esc(env)}</span></span>
        <span class="faint ch-hint">${high ? `${icon('lock')}type <code>${esc(env)}</code> and your code to approve` : 'approved builds continue to Helm Deploy'}</span>
        <div class="grow"></div>${why ? `<small class="${whyCls(g)}" id="ch-bar-why">${esc(why)}</small>` : ''}
        ${btn(`<button class="btn sm ok" data-apv ${block ? 'disabled' : ''}${why ? ' aria-describedby="ch-bar-why"' : ''}>${icon('check')}Approve${sel.length ? ' ' + sel.length : ''} on ${esc(env)}</button>`)}
        ${btn(`<button class="btn sm danger" data-rej ${block ? 'disabled' : ''}${why ? ' aria-describedby="ch-bar-why"' : ''}>${icon('x')}Reject${sel.length ? ' ' + sel.length : ''}</button>`)}</div>
      <section class="card ch-env ${env === 'PROD' ? 'prod' : ''}" style="--c:${ENV_C[env] || 'var(--idle)'}">
        <div class="${anim ? 'stagger' : ''}">${all.map((j, i) => jkRow(j, i)).join('')}</div></section>`;
    const a = box.querySelector('[data-all]'); a.checked = can.length > 0 && sel.length === can.length; a.indeterminate = sel.length > 0 && sel.length < can.length;
    a.onchange = () => { can.forEach((j) => (a.checked ? st.jk.add(j.key) : st.jk.delete(j.key))); drawList(false); };
    box.querySelectorAll('[data-c]').forEach((c) => { c.onchange = () => { const j = all.find((x) => x.n === +c.closest('[data-id]').getAttribute('data-id')); if (j) { if (c.checked) st.jk.add(j.key); else st.jk.delete(j.key); } drawList(false); }; });
    box.querySelector('[data-apv]').onclick = () => answer(sel, true);
    box.querySelector('[data-rej]').onclick = () => answer(sel, false);
    box.querySelectorAll('[data-act]').forEach((b) => { b.onclick = (e) => { e.preventDefault(); const j = all.find((x) => x.n === +b.closest('[data-id]').getAttribute('data-id')); if (j) { if (b.getAttribute('data-act') === 'log') logDrawer(j); else openJenkins(j); } }; });
    wire(box);
    C.fresh.clear();
  }
  const projName = (x) => (DATA && DATA.du_an && DATA.du_an.length > 1 && x.ten ? `<span class="faint">${esc(x.ten)}</span>` : ''); // workspace nhiều Project (L2)
  // AC-376: dòng PROD tắt vì Jenkins PROD chưa sẵn sàng: ô chọn disabled, lý do ngắn bằng chữ trong .ch-pnote (aria-describedby)
  // AC-377: build không có quyền duyệt cũng tắt như vậy, lý do của build; quyền chưa rõ (null) thì bật, chữ «Permission not checked» cạnh hàng
  const jkRow = (j, i) => { const g = j.duoc && j.prodSide ? gateOf(j) : null, why = g && !g.on ? g.why : '', note = g && g.on && g.tt === 'chua_ro' ? g.why : ''; return `<label class="row ch-jrow ${st.jk.has(j.key) ? 'sel' : ''} ${C.fresh.has(j.key) ? 'ch-new' : ''}" style="--i:${i}" data-id="${j.n}">
      ${j.duoc ? `<input type="checkbox" class="check" data-c ${why ? `disabled aria-describedby="ch-why-${j.n}"` : (note ? `aria-describedby="ch-why-${j.n}" ` : '') + (st.jk.has(j.key) ? 'checked' : '')} aria-label="Select ${esc(j.svc)} #${esc(j.so)}">` : '<span></span>'}
      <div class="ch-main"><div class="ch-title">${esc(j.svc)}${C.fresh.has(j.key) ? '<span class="badge warn ch-newb">new</span>' : ''}</div><div class="ch-meta"><span class="tag">${esc(j.tag)}</span><span class="ch-id mono">#${esc(j.so)}</span>${projName(j)}</div></div>
      <div class="ch-pipe">${stepper(j)}<span class="ch-pnote">${why || note ? `Paused at <b>Approval</b> · <small class="${whyCls(g)}" id="ch-why-${j.n}">${esc(why || note)}</small>` : j.duoc ? 'Paused at <b>Approval</b> · next: Helm Deploy' : `Paused at <b>Approval</b> · <a href="${esc(j.url)}" target="_blank" rel="noopener">Answer in Jenkins</a>`}</span></div>
      <span class="ch-who">${avatar(j.by.name)}<span class="muted">${esc(j.by.name)}</span></span>
      <span class="ch-age ${(Date.now() - j.since) / 6e4 >= WARN_BUILD_MIN ? 'warn' : ''}">${icon('clock')}${JIG.ago((Date.now() - j.since) / 6e4)}</span>
      <span class="ch-act"><button class="btn ghost icon sm" data-act="log" data-tip="Log" aria-label="Log">${icon('log')}</button><button class="btn ghost icon sm" data-act="open" data-tip="Open in Jenkins" aria-label="Open in Jenkins">${icon('external')}</button></span></label>`; };

  const openJenkins = (j) => { try { W.open(j.url, '_blank', 'noopener'); } catch { JIG.toast(`Opening <code>${esc(j.url)}</code>`, 'info'); } };
  function logDrawer(j) {
    const { el, root } = JIG.drawer({
      title: `${esc(j.svc)} <span class="faint mono">#${esc(j.so)}</span>`, sub: `${esc(j.env)} · ${esc(j.tag)} · triggered by ${esc(j.by.name)}`, width: 720,
      actions: `<button class="btn sm" data-open>${icon('external')}Open in Jenkins</button>`,
    });
    root.querySelector('[data-open]').onclick = () => openJenkins(j);
    el.innerHTML = '<pre class="log jk-log"><span class="l-ts">Reading log…</span></pre>';
    getP('/cho/log?url=' + encodeURIComponent(j.url), j.du_an).then((k) => {
      const pre = el.querySelector('pre'); if (!pre) return;
      if (!k || k.loi) { el.innerHTML = `<div class="callout err">${icon('alert')}<span>${esc((k && k.loi) || 'Jig cannot be reached.')}</span></div>`; return; }
      pre.innerHTML = String(k.log || '').split('\n').map((l) => (/\bERROR\b|FAILED|FAILURE|Exception|Traceback|fatal:/.test(l) ? `<span class="l-err">${esc(l)}</span>`
        : /Proceed or Abort|Input requested/.test(l) ? `<span class="l-warn">${esc(l)}</span>` : /^\[Pipeline\] (stage|\{)/.test(l) ? `<span class="l-info">${esc(l)}</span>` : esc(l))).join('\n');
      pre.scrollTop = pre.scrollHeight;
    });
  }

  async function answer(list, approve) {
    if (!list.length) return;
    const nho = await JIG.get('/ma/nho'); // FR-88: cầu đang nhớ mã thì ô mã để trống được
    const r = await JIG.guard({
      title: `${approve ? 'Approve' : 'Reject'} ${list.length} build${list.length > 1 ? 's' : ''} on ${esc(env)}`,
      env, danger: !approve, reason: approve ? false : 'required', code: nho && nho.nho ? 'optional' : true, confirm: approve ? `Approve ${list.length}` : `Reject ${list.length}`,
      body: `<p>${approve ? 'These builds continue to <b>Helm Deploy</b> on' : 'These builds are aborted at Approval on'} <b>${esc(env)}</b>:</p><ul class="ch-ul">${list.map((j) => `<li><b>${esc(j.svc)}</b> <span class="tag">${esc(j.tag)}</span> <span class="faint mono">#${esc(j.so)}</span></li>`).join('')}</ul>`,
    });
    if (!r || !host.isConnected) return;
    // Đóng hộp xong thì chu kỳ 45 s thường đã quá hạn: không để lượt đọc chen vào lúc đang gửi rồi coi build của chính mình là «người khác xử lý»
    list.forEach((j) => C.sending.add(j.key));
    let k;
    try {
      k = await postP('/cho/duyet/nhieu', { muc: list.map((j) => ({ url: j.url, id: j.id })), hanh_dong: approve ? 'proceed' : 'abort', env, ly_do: r.reason || '', xac_nhan: r.env, ma_xn: r.code || '' }, list[0].du_an);
    } finally {
      list.forEach((j) => C.sending.delete(j.key));
    }
    if (!host.isConnected) return;
    if (!k || !Array.isArray(k.kq)) { JIG.toast(esc((k && k.loi) || 'Jig cannot be reached.'), 'err'); return; }
    const okKeys = new Set(k.kq.filter((x) => x.ok).map((x) => x.url + '|' + x.id)), bad = k.kq.filter((x) => !x.ok);
    const done = list.filter((j) => okKeys.has(j.key));
    done.forEach((j) => { DONE.add(j.key); st.jk.delete(j.key); }); // trước khi hàng trượt ra: lượt đọc chen vào lúc này không coi là «người khác xử lý»
    await leave(done.map((j) => body.querySelector(`.ch-jrow[data-id="${j.n}"]`)).filter(Boolean));
    drawList(false); C.counts();
    if (done.length) JIG.toast(approve ? `Approved ${done.length} on ${esc(env)} — deploying with Helm. <a href="#jenkins">View in Jenkins</a>` : `Rejected ${done.length} on ${esc(env)}`, approve ? 'ok' : 'warn');
    if (bad.length) JIG.toast(bad.map((x) => `${esc(x.ten)}: ${esc(x.loi)}`).join('<br>'), 'err');
    if (bad.some((x) => x.kieu === 'quyen') && C.poll) C.poll.now(); // AC-377: cầu đã học 403: đọc lại một lần, hàng đó tắt ngay
  }

  // ── Tab GitLab: MR đang mở tôi merge được (không nháp, GitLab cho tài khoản merge). Merge, Close từng MR hay theo lô đã tích ──
  const upd = (m) => Math.max(0, (Date.now() - Date.parse(m.luc || '')) / 6e4 || 0);
  function drawGl(anim) {
    glSig = sigOf();
    const list = [...glNeed(ws)].sort((a, b) => upd(b) - upd(a));
    const head = problems('GitLab');
    if (!list.length) { body.innerHTML = head + empty('gitlab') + other(); wire(body); return; }
    const sel = list.filter((m) => st.gl.has(mrKey(m))), mg = sel.filter(mergeable);
    const projects = new Set(sel.map((m) => m.du_an));
    const block = !sel.length ? 'Select merge requests first' : sel.length > LOT_MAX ? `Tick at most ${LOT_MAX} merge requests at a time` : projects.size > 1 ? 'Pick items from one project' : '';
    const group = ((DATA && DATA.nhom) || []).join(', ');
    const tip = (b, why) => (why ? `<span data-tip="${esc(why)}">${b}</span>` : b);
    const mgWhy = block || (mg.length ? '' : 'None of the selected merge requests can be merged yet');
    body.innerHTML = head + `<div class="ch-bar">
        <input type="checkbox" class="check" data-all aria-label="Select all merge requests">
        <span><b>${sel.length}</b> of ${list.length} selected</span><span class="faint ch-hint">${sel.length ? `${mg.length} ready to merge · ` : ''}${esc(group)}</span>
        <div class="grow"></div><a class="btn ghost sm" href="#git">${brandTheo('gitlab', 15)}Open GitLab screen</a>
        ${tip(`<button class="btn sm primary" data-merge-sel ${mgWhy ? 'disabled' : ''}>${icon('merge')}Merge${mg.length ? ' ' + mg.length : ''}</button>`, mgWhy)}
        ${tip(`<button class="btn sm danger" data-close-sel ${block ? 'disabled' : ''}>${icon('close')}Close${sel.length ? ' ' + sel.length : ''}</button>`, block)}</div>
      <div class="card"><div class="row head ch-grow"><span></span><span>Merge request</span><span>Author</span><span>Pipeline</span><span>Approvals</span><span>Waiting</span><span class="ch-r">Actions</span></div>
        <div class="${anim ? 'stagger' : ''}">${list.map((m, i) => glRow(m, i)).join('')}</div></div>${other()}`;
    wire(body);
    const a = body.querySelector('[data-all]'); a.checked = sel.length === list.length; a.indeterminate = sel.length > 0 && sel.length < list.length;
    a.onchange = () => { list.forEach((m) => (a.checked ? st.gl.add(mrKey(m)) : st.gl.delete(mrKey(m)))); drawGl(false); };
    body.querySelectorAll('[data-c]').forEach((c) => { c.onchange = () => { const k = c.closest('[data-k]').getAttribute('data-k'); if (c.checked) st.gl.add(k); else st.gl.delete(k); drawGl(false); }; });
    body.querySelector('[data-merge-sel]').onclick = () => glMerge(mg);
    body.querySelector('[data-close-sel]').onclick = () => glClose(sel);
    body.querySelectorAll('[data-act]').forEach((b) => { b.onclick = (e) => {
      e.preventDefault();
      const m = list.find((x) => mrKey(x) === b.closest('[data-k]').getAttribute('data-k')); if (!m) return;
      if (b.getAttribute('data-act') === 'close') glClose([m]); else glMerge([m]);
    }; });
  }
  // Gửi lần lượt từng MR (cầu đọc lại MR trước mỗi lần ghi); MR hỏng không chặn MR sau. Hàng làm xong rời cùng lúc, lỗi gom một toast.
  async function glSend(ms, send) {
    const done = [], bad = [];
    // AC-738: poller 45 s dừng trong lúc gửi (paused khi C.sending khác rỗng); MR ghi xong vào GL_DONE ngay, trước khi hàng trượt ra
    const sending = ms.map(mrKey);
    sending.forEach((x) => C.sending.add(x));
    try {
      for (const m of ms) {
        const k = await send(m);
        if (k && k.ok) { done.push(m); GL_DONE.add(mrKey(m)); } else bad.push(`${esc(mrKey(m))}: ${esc((k && k.loi) || 'Jig cannot be reached.')}`);
        if (!host.isConnected) return null;
      }
    } finally {
      sending.forEach((x) => C.sending.delete(x));
    }
    const keys = new Set(done.map(mrKey));
    await leave([...body.querySelectorAll('[data-k]')].filter((r) => keys.has(r.getAttribute('data-k'))));
    keys.forEach((k) => st.gl.delete(k));
    if (DATA) DATA.mr = (DATA.mr || []).filter((x) => !keys.has(mrKey(x)));
    draw(false);
    if (bad.length) JIG.toast(bad.join('<br>'), 'err');
    return done;
  }
  // Hộp Merge theo prototype (screens/cho.js:196, D-16): chỉ xác nhận, không gõ nhánh, không mã, không Squash, Delete source branch.
  // Cầu vẫn so nhánh đích trang đã hiện với nhánh đích lúc gửi (MR đổi nhánh đích giữa chừng thì không merge).
  async function glMerge(ms) {
    if (!ms.length) return;
    const one = ms.length === 1, m = ms[0];
    const ok = await JIG.confirm({ title: one ? `Merge ${esc(mrKey(m))}` : `Merge ${ms.length} merge requests`, confirm: one ? 'Merge' : `Merge ${ms.length}`,
      body: (one ? `<p class="ch-mergebox"><b>${esc(m.tieu_de)}</b></p><p><code>${esc(m.nguon)}</code> → <code>${esc(m.dich)}</code>.` : `<ul class="ch-ul ch-mergebox">${ms.map((x) => `<li><b>${esc(mrKey(x))}</b> <code>${esc(x.nguon)}</code> → <code>${esc(x.dich)}</code></li>`).join('')}</ul><p>Merged one at a time.`) + ' A merge cannot be undone.</p>' });
    if (!ok) return;
    const done = await glSend(ms, (x) => postP('/cho/mr/gop', { pid: x.pid, iid: x.iid, sha: x.sha, nhanh: x.dich }, x.du_an));
    if (done && done.length) JIG.toast(done.length === 1 ? `Merged <b>${esc(mrKey(done[0]))}</b> into ${esc(done[0].dich)}` : `Merged ${done.length} merge requests`);
  }
  async function glClose(ms) {
    if (!ms.length) return;
    const one = ms.length === 1, m = ms[0];
    const ok = await JIG.confirm({ title: one ? `Close ${esc(mrKey(m))}?` : `Close ${ms.length} merge requests?`, danger: true, confirm: one ? 'Close merge request' : `Close ${ms.length}`,
      body: (one ? `<p><b>${esc(m.tieu_de)}</b></p>` : `<ul class="ch-ul">${ms.map((x) => `<li><b>${esc(mrKey(x))}</b> ${esc(x.tieu_de)}</li>`).join('')}</ul>`)
        + (one ? `<p>The merge request is closed on GitLab, not merged. The branch <code>${esc(m.nguon)}</code> stays. Anyone can reopen it on GitLab.</p>` : '<p>They are closed on GitLab, not merged. Source branches stay. Anyone can reopen them on GitLab.</p>') });
    if (!ok) return;
    const done = await glSend(ms, (x) => postP('/cho/mr/dong', { pid: x.pid, iid: x.iid }, x.du_an));
    if (done && done.length) JIG.toast(done.length === 1 ? `Closed <b>${esc(mrKey(done[0]))}</b>` : `Closed ${done.length} merge requests`, 'info');
  }
  const glRow = (m, i) => {
    const k = mrKey(m), block = mergeBlock(m), x = approvers(m), n = m.can || 0, done = x >= n;
    const who = String(m.tac_gia || 'unknown');
    return `<label class="row ch-grow ${st.gl.has(k) ? 'sel' : ''}" style="--i:${i}" data-k="${esc(k)}">
      <input type="checkbox" class="check" data-c ${st.gl.has(k) ? 'checked' : ''} aria-label="Select ${esc(k)}">
      <div class="ch-main"><div class="ch-title" title="${esc(m.tieu_de)}">${esc(m.tieu_de)}</div><div class="ch-meta"><span class="mono ch-iid">${esc(m.repo)} !${esc(m.iid)}</span><span class="mono faint">${esc(m.nguon)} → ${esc(m.dich)}</span>${m.threads ? `<span class="ch-warn">${esc(m.threads)} thread${m.threads > 1 ? 's' : ''}</span>` : m.gop === 'discussions_not_resolved' ? '<span class="ch-warn">unresolved threads</span>' : ''}${m.xung_dot ? '<span class="ch-warn">conflicts</span>' : ''}${projName(m)}</div></div>
      <span class="ch-who">${glAvatar(who, 24)}<span class="muted">${esc(who.split(' ')[0])}</span></span>
      <span>${pipeBadge(m)}</span>
      <span class="ch-appr ${done ? 'ok' : ''}"><b>${x}</b>/${n}<span class="ch-pips">${Array.from({ length: Math.min(n, 8) }, (_, y) => `<i class="${y < x ? 'on' : ''}"></i>`).join('')}</span></span>
      <span class="ch-age ${upd(m) >= WARN_MR_MIN ? 'warn' : ''}">${icon('clock')}${JIG.ago(upd(m))}</span>
      <span class="ch-act"><span ${block ? `data-tip="${esc(block)}"` : 'data-tip="Ready to merge"'}><button class="btn sm primary" data-act="merge" ${block ? 'disabled' : ''}>${icon('merge')}Merge</button></span>
        <button class="btn sm danger" data-act="close">${icon('close')}Close</button>
        <a class="btn ghost icon sm" href="#git" data-tip="Open in GitLab screen" aria-label="Open in GitLab screen">${icon('external')}</a></span></label>`;
  };

  const pickOne = () => '<div class="card ch-jpick"><div class="empty ch-empty"><b>Pick an environment</b><span>Choose an environment above to see builds waiting for approval.</span></div></div>';
  const empty = (t) => `<div class="card"><div class="empty ch-empty">${brandTheo(t, 36)}<b>Nothing waiting on you in ${t === 'gitlab' ? 'GitLab' : 'Jenkins'}</b><span>${t === 'gitlab' ? 'No open merge request you can merge.' : `No build is paused at Approval in ${esc(envsOf().join(', ') || ws.ten)}.`}</span><a class="btn sm" href="#${t === 'gitlab' ? 'git' : 'jenkins'}">Open ${t === 'gitlab' ? 'GitLab' : 'Jenkins'}</a></div></div>`;

  // ⌘A (FR-121 của 1.22, giữ theo Q-M4, D-30): focus ở trong danh sách hay thanh chọn (không ở ô chữ, không trong hộp) thì làm như ô chọn tất cả
  // của .ch-bar đang hiện: chưa chọn hay một phần thì chọn hết mục duyệt được, đã hết thì bỏ hết. Focus quay về đúng ô sau khi vẽ lại.
  C.selectAllKey = (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || String(e.key || '').toLowerCase() !== 'a') return;
    const t = e.target;
    if (!t || !t.closest || !host.contains(t) || t.closest('.modal, .drawer')) return;
    const box = String(t.tagName || '').toUpperCase() === 'INPUT' && String(t.type || (t.getAttribute && t.getAttribute('type')) || '').toLowerCase() === 'checkbox';
    if (t.isContentEditable || (/^(INPUT|TEXTAREA|SELECT)$/i.test(t.tagName || '') && !box)) return;
    if (!t.closest('.ch-bar, .ch-env, label.ch-grow, .ch-grow')) return;
    const a = body.querySelector('.ch-bar [data-all]'); if (!a || a.disabled) return;
    e.preventDefault();
    const q = (v) => String(v).replace(/["\\]/g, '\\$&'); // giá trị trong [attr="…"]: repo, khoá MR là chữ của GitLab
    const row = t.closest('[data-id], [data-k]'), key = row ? (row.hasAttribute('data-id') ? `[data-id="${q(row.getAttribute('data-id'))}"]` : `[data-k="${q(row.getAttribute('data-k'))}"]`) : '';
    a.checked = !a.checked; a.onchange && a.onchange();
    const f = (key && body.querySelector(key + ' [data-c]')) || body.querySelector('.ch-bar [data-all]');
    if (f && f.focus) f.focus();
  };

  // Mở màn: skeleton (ít nhất 420 ms như prototype) cho tới lần đọc đầu; mở lại sau khi đã có dữ liệu thì dựng ngay
  const waitSkel = JIG.sleep(DATA ? 0 : SKEL_MS);
  if (DATA) { C.first = false; take(ws); pickEnv(); draw(true); } else body.innerHTML = skel();
  poll.now();
}

// V2-CH W6 (Frost như zip): icon tab GitLab/Jenkins, nút «Open GitLab screen», thẻ rỗng cả tab dựng bằng brandTheo (Frost: icon nét đơn sắc; Midnight:
// brand() như prototype, DOM không đổi). Đổi theme lúc chạy: thay icon tại chỗ, không vẽ lại danh sách (giữ ô tích, cuộn).
W.addEventListener?.('jig-theme', () => {
  const doi = (el, n, size) => { if (el) el.outerHTML = String(brandTheo(n, size)); };
  W.document.querySelectorAll('.tabs [data-id="gitlab"], .tabs [data-id="jenkins"]').forEach((b) => doi(b.firstElementChild, b.getAttribute('data-id'), 16));
  W.document.querySelectorAll('.ch-bar a.btn[href="#git"]').forEach((a) => doi(a.firstElementChild, 'gitlab', 15));
  W.document.querySelectorAll('.ch-empty').forEach((e) => doi(e.firstElementChild, /Open GitLab/.test(e.textContent) ? 'gitlab' : 'jenkins', 36));
});

// ⌘A trong danh sách của Waiting (D-30)
W.document.addEventListener('keydown', (e) => { if (cur && cur.selectAllKey) cur.selectAllKey(e); });

// Link trong trang (#jenkins, #git) đổi màn của shell, không đổi hash của khung
W.document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault();
  goShell(a.getAttribute('href'));
});

JIG.cho = {
  /** Env đang làm việc của Waiting (M-W5: tab GitLab không có env). Shell đọc qua JIG.frameEnv (window.envDang) để viền PROD. */
  envDang: () => (cur ? cur.frameEnv() : ''),
  /** Shell báo một câu cho Waiting (window.baoCho: mục mở từ màn khác không còn chờ, lỗi mở mục). Chữ thường, được escape. */
  say: (msg) => { if (msg) JIG.toast(esc(String(msg)), 'warn'); },
  /** Lệnh «Select all you can approve» của Bảng lệnh (FR-121 của 1.22, D-30, D-66): chọn hết mục duyệt được ở tab đang mở qua ô chọn tất cả của .ch-bar.
   *  Chỉ chọn, không bao giờ bỏ chọn (như chonHetDuyet của 1.22); đã chọn hết thì không đổi. ⌘A thì bật/tắt như ô (D-30). → true nếu đã đổi lựa chọn. */
  selectAll: () => {
    const a = cur && cur.el.isConnected ? cur.el.querySelector('.ch-bar [data-all]') : null;
    if (!a || a.disabled || (a.checked && !a.indeterminate)) return false;
    a.checked = true; if (a.onchange) a.onchange();
    return true;
  },
  /** Đọc lại ngay như nút Refresh. */
  refresh: () => cur && cur.el.querySelector('[data-refresh]')?.click(),
  /** Đọc lại và dựng lại như lần mở đầu (không toast, không đánh dấu build mới): phép đo 1:1 dùng sau khi đổi dữ liệu cầu (man/cho/tests/trang_thai.cjs). */
  reload: () => { if (!cur) return undefined; cur.first = true; cur.moi = true; return cur.poll.now(); },
};

JIG.screen('cho', {
  render,
  // Shell mở lại Waiting: đọc ngay khi lần đọc trước đã quá chu kỳ
  show() { if (cur && cur.el.isConnected) { cur.counts && cur.counts(); if (Date.now() - cur.last > POLL_S * 1000) cur.poll.now(); } },
});

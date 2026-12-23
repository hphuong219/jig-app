// man/jenkins/trang/jenkins.js — màn Jenkins Midnight (PRD Jig Midnight §4.3, FR-179 đến FR-185). Khung render chép prototype/screens/jenkins.js
// (sha ở PRD Phụ lục A): cùng anatomy, tên lớp, data-*, nhãn, tập giá trị, hằng số. MOCK, JIG.sleep, tick() mô phỏng của prototype bỏ (L3);
// dữ liệu thật từ cầu: /jenkins/hang (một env, stepper từ wfapi), /jenkins/bang (mọi env, Compare), /toi, /jenkins/vi-sao, /jenkins/log-tu,
// /jenkins/replay*, /jenkins/helm*, /jenkins/rebuild, /ke-hoach, /chay, /viec/*, /lich-su, /nhat-ky.
// Phần giữ của 1.22 (Q-M4, §9 M-J8 đến M-J11): ~N min left, xếp theo thời gian chạy, BUILDING trên cùng, History, Advanced params, Notify me,
// khối theo dõi lô, dòng repo không có build, cột Project; lỗi đọc, Not set, nhiều Project (L2). Duyệt build ở Waiting (FR-185).
// ES module: chỉ thêm JIG.jenkins vào window (FR-215). Icon chỉ qua icon(), brandTheo() của ui/jig.js (Midnight: brand() như prototype; Frost: icon nét, V2-JK J7).
import { JIG, esc, icon, brandTheo, APPROVAL, ENV_C } from '/ui/jig.js';

const W = window;
const D = () => W.document;
const API = (JIG.jenkins = JIG.jenkins || {});
const POLL = 45; // D-F1 (AC-684): đọc lại mỗi 45 giây (thay FR-180 «10 giây»); cần sớm hơn thì bấm Refresh
const AGO_MS = 30000; // «x min ago» làm mới mỗi 30 giây (prototype)
const LOG_MS = 2000; // drawer log: dòng mới mỗi 2 giây khi build đang chạy
const REPO_MAX = 20; // cầu: tối đa 20 repo một kế hoạch Trigger, 20 build một lần Replay
const BUILD_NO_MS = 15000; // D-03: chờ hàng đợi Jenkins cấp số build cho toast Rebuild
const ARGO_MS = 30000; // AC-684 (Authority 2026-12-16): cột Argo đọc Argo mỗi 30 giây (trước 15), chỉ khi có build vừa success đang chờ Argo
const ARGO_MAX_MS = 30 * 60000; // quá 30 phút sau success mà Argo chưa chạy image mới: Not live, thôi đọc
const LATER_TRIES = 3; // D-03, D-33: toast chờ số build tối đa ba lần đọc bảng rồi hiện với số đã có
const PA_MS = 1500; // AC-373: C-PROD-1 của Jenkins PROD còn dang_kiem thì hỏi lại /jenkins/quyen sau 1,5 giây
const num = (n) => (n ? ` <span class="mono">#${esc(n)}</span>` : ''); // « #n» của toast prototype
const mmss = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const STATUS_TOAST = { waiting: ['is waiting for approval', 'warn'], success: ['deployed to', 'ok'], failed: ['failed', 'err'], rejected: ['was rejected', 'warn'], running: ['is running again', 'info'] };
const TT_ST = { dang_chay: 'running', xong: 'done', loi: 'failed', mat_lien_lac: 'lost contact', cho_duyet: 'waiting for approval' }; // trạng thái lô trigger (1.22)
const KQ = { ok: 'done', loi: 'failed', khong_ro: 'unknown result' };
const TT = { approve: 'Approve build', reject: 'Reject build', 'approve-mr': 'Approve MR', 'merge-mr': 'Merge MR', trigger: 'Trigger', 'auto-approve': 'Auto-approve', tag: 'Create tag', 'argo-sync': 'Argo sync', fetch: 'Fetch secrets', push: 'Push secrets', save: 'Save fields', 'add-missing': 'Add missing fields', 'delete-file': 'Delete file', 'api-call': 'API call', request: 'Request', 'prod-sign-in': 'PROD sign-in (old)', 'prod-sign-out': 'PROD sign-out (old)' };
const PARAM_VALUE = /^[\w.:/+-]*$/; // giá trị param cầu nhận (man/jenkins/cau/jenkins.py PARAM)
const GATE_KEYS = new Set(['RC_TAG', 'IMAGE_TAG']); // FR-224: Rebuild ở env có gate chỉ kiểm hai param này (cầu GATE_KEYS)
const SRC = { PT: 'SIT', UAT: 'SIT', PREPROD: 'UAT', PROD: 'PREPROD' }; // env nguồn của gate (GATE_SRC của skill jenkins): Trigger chọn sẵn tag ở đó và chỉ ghi «on» env này
const ERR_LINE = /\bERROR\b|\berror:|FAILED|FAILURE|Caused by|Exception|Traceback|fatal:|exit code [1-9]|npm ERR!/;

// ── Gọi cầu: JSON; da (mã Project) gửi header X-Jig-Project khi màn gộp nhiều Project (FR-135); không thì lớp bọc fetch của chung.js gắn ──
async function call(path, body, da) {
  const headers = { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(da ? { 'X-Jig-Project': da } : {}) };
  try {
    const r = await W.fetch(path, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { cache: 'no-store', headers });
    return await r.json();
  } catch { return { loi: 'Jig cannot be reached.' }; }
}
const openUrl = (u) => { if (!u) return; const a = D().createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; D().body.append(a); a.click(); a.remove(); };
const toTop = (hash) => { try { (W.top || W).location.hash = hash; } catch { W.location.hash = hash; } };
const notifyMac = (t, b) => { try { W.webkit.messageHandlers.baoMac.postMessage({ t, b }); } catch { /* ngoài app Mac */ } };
const notifyOn = () => { try { return W.localStorage.getItem('tb-bao') !== '0'; } catch { return true; } }; // khoá của 1.22, shell đọc cùng khoá
const cssEsc = (s) => String(s).replace(/["\\]/g, '\\$&');
const fromHTML = (h) => { const x = D().createElement('div'); x.innerHTML = h; return x.firstElementChild; };
const addHTML = (el, h) => { const x = D().createElement('span'); x.innerHTML = h; el.append(x); }; // thêm vào cuối <pre> log mà không dựng lại cả khối

// ── Hàng của cầu → bản ghi kiểu prototype (j) ──
const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || '?';
const hue = (s) => ([...String(s || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 5) + 1;
function adapt(r, da = '', daTen = '') {
  return {
    key: `${da}|${r.repo}`, da, daTen, id: r.so, svc: r.repo, group: r.nhom === 'web' ? 'experiences' : 'boundaries', url: r.url, tag: r.tag || '—', rc: r.rc || '', sha: r.sha || '',
    by: { name: r.ai || '', handle: r.ai_id || '' }, at: r.luc || 0, ms: r.ms, uoc: r.uoc, status: r.tt, steps: (r.buoc || []).map((s) => ({ n: s.n, st: s.st })), cur: r.cur || 0,
    mode: r.dau ? r.dau.kieu : '', prev: r.dau ? r.dau.truoc : null, fail: r.hong, bo: r.bo && r.bo.length ? r.bo : ['SonarQube'],
    since: r.cho_tu || r.luc || 0, note: r.tu_choi || '', readErr: r.doc_loi || '',
  };
}
const isWeb = (j) => j.group === 'experiences';
const canReplay = (j) => j.status === 'failed' && !!j.fail && j.fail.sua === 'replay';
const failName = (j) => (j.fail && j.fail.n) || (j.steps[j.cur] || {}).n || '';
const elapsed = (j) => (j.status === 'running' || j.status === 'waiting' ? (Date.now() - j.at) / 1000 : (j.ms || 0) / 1000);

// Stepper, câu dưới stepper, icon trạng thái: như prototype stepper(), note(), stIcon() (M-J1: stage thật từ wfapi; M-J8: ~N min left)
function note(j) {
  const vis = j.steps.filter((x) => x.st !== 'na');
  if (j.status === 'running') {
    const i = j.steps.slice(0, j.cur + 1).filter((x) => x.st !== 'na').length;
    const left = j.uoc ? Math.round((j.uoc / 1000 - elapsed(j)) / 60) : null;
    return `<span class="jk-note run"><b>Step ${i}/${vis.length}</b> · ${esc((j.steps[j.cur] || {}).n || 'Starting')} · <span data-el="${esc(j.key)}" class="mono">${mmss(elapsed(j))}</span>${left != null && left > 0 ? ` · ~${left} min left` : ''}</span>`;
  }
  if (j.status === 'waiting') return `<span class="jk-note warn"><span class="badge warn jk-wb">${icon(frost() ? 'clock' : 'hourglass')}Waiting approval</span> ${JIG.ago((Date.now() - j.since) / 60000)}</span>`;
  if (j.status === 'failed') return `<span class="jk-note err">Failed at <b>${esc(failName(j) || 'an unknown stage')}</b> · ${mmss(elapsed(j))}</span>`;
  if (j.status === 'rejected') return `<span class="jk-note">${j.note ? `Rejected by ${esc(j.note)}` : 'Rejected'}</span>`;
  return `<span class="jk-note ok">Deployed · ${mmss(elapsed(j))}</span>`;
}
// Icon trạng thái đầu hàng. Midnight: đúng prototype (.spin, hourglass, close không vòng). Frost: bộ của ô stepper Frost (STEP_FR ui/jig.js:
// check, x, clock, upload; Rejected là x có vòng), số đo ở jenkins.css. Đổi theme lúc chạy: vẽ lại tại chỗ theo aria-label (cuối tệp).
const frost = () => { try { return D().documentElement.dataset.theme === 'frost'; } catch { return false; } };
const ST_MID = {
  running: '<span class="spin" aria-label="Running"></span>',
  waiting: () => `<span class="jk-si warn" aria-label="Waiting">${icon('hourglass')}</span>`,
  failed: () => `<span class="jk-si err" aria-label="Failed">${icon('x')}</span>`,
  rejected: () => `<span class="jk-si idle" aria-label="Rejected">${icon('close')}</span>`,
  success: () => `<span class="jk-si ok" aria-label="Success">${icon('check')}</span>`,
};
const ST_FR = { running: ['run', 'upload', 'Running'], waiting: ['warn', 'clock', 'Waiting'], failed: ['err', 'x', 'Failed'], rejected: ['idle', 'x', 'Rejected'], success: ['ok', 'check', 'Success'] };
const stIconOf = (st) => {
  if (frost() && ST_FR[st]) { const [c, n, l] = ST_FR[st]; return `<span class="jk-si ${c}" aria-label="${l}">${icon(n)}</span>`; }
  const m = ST_MID[st]; return typeof m === 'function' ? m() : m || '';
};
const stIcon = (j) => stIconOf(j.status);
const stepper = (j) => (j.steps.length ? String(JIG.stepper(j.steps)) : `<span class="jk-nostep">${esc(j.readErr || 'Stages not read yet')}</span>`);

// ── Cột Argo: pod của app trên Argo sau khi build success. Mỗi pod một icon: image cũ (pod chạy, download là đang tắt) › image mới (up là đang khởi động, check là ready) ──
const tagHit = (t, j) => !!t && [j.rc, j.sha].some((x) => x && (t === x || t.startsWith(x + '-') || t.endsWith('-' + x) || (x.length >= 7 && t.includes(x))));
const ROLE = { run: ['pod', 'Old image · running'], stop: ['download', 'Old image · stopping'], start: ['up', 'New image · starting'], ready: ['check', 'New image · ready'] };
const ARGO_ERR = { 'dang-nhap': 'Sign in to Argo', 'chua-dat': 'Argo not set', 'qua-gio': 'Argo did not answer', 'khong-app': 'No Argo app' };
function podRoles(a, j) {
  return (a.pods || []).map((p) => { const nw = tagHit(p.tag, j); return { ...p, nw, r: nw ? (p.ready ? 'ready' : 'start') : /terminat/i.test(p.tt) ? 'stop' : 'run' }; });
}
// Image mới chạy hết: mọi pod là image mới và ready, app Synced và Healthy. App không còn pod (scale về 0): tag image của app là image mới.
function argoLive(a, j) {
  const ps = podRoles(a, j);
  const done = ps.length ? ps.every((p) => p.r === 'ready') : tagHit(a.tag, j);
  return done && a.sync === 'Synced' && a.health === 'Healthy';
}
function podBtn(p, j) {
  const main = p.nw ? j.rc || j.sha || p.tag : p.tag || 'unknown';
  const hash = /^[0-9a-f]{7,40}$/i.test(main);
  const rows = [['Pod', `<span class="mono">${esc(p.ten)}</span>`], ['Status', esc(p.tt || (p.ready ? 'Ready' : 'Not ready'))],
    p.nw && j.rc && j.sha ? ['Commit', `<span class="mono">${esc(j.sha)}</span>`] : hash ? ['Tag', '<span class="faint">no tag · commit hash</span>'] : null].filter(Boolean);
  return `<button type="button" class="jk-ab r-${p.r}" data-ab aria-label="${esc(ROLE[p.r][1])}: ${esc(main)}">${icon(ROLE[p.r][0])}<span class="jk-agpop" role="tooltip"><span class="jk-agpop-t">${ROLE[p.r][1]}</span><span class="jk-agpop-m mono">${esc(main)}</span><span class="jk-agpop-d">${rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</span><span class="btn sm jk-agcopy" data-agcopy="${esc(main)}">${icon('copy')}Copy ${hash ? 'hash' : 'tag'}</span></span></button>`;
}
function argoCell(j, t) {
  if (!t || t.phase === 'off') return '<span class="faint">—</span>';
  if (t.phase === 'build') return `<span class="jk-ag-l faint">${icon('clock')}After build</span>`;
  const a = t.data;
  if (!a) return t.err ? `<span class="jk-ag-l warn">${icon('alert')}${esc(ARGO_ERR[t.err] || 'Cannot read Argo')}</span>` : '<span class="jk-ag-l faint"><span class="spin"></span>Checking Argo</span>';
  const ps = podRoles(a, j), old = ps.filter((p) => !p.nw), nw = ps.filter((p) => p.nw), ready = nw.filter((p) => p.r === 'ready').length;
  const bar = ps.length ? `<span class="jk-agbar">${old.map((p) => podBtn(p, j)).join('')}${old.length && nw.length ? '<span class="jk-agsep">›</span>' : ''}${nw.map((p) => podBtn(p, j)).join('')}</span>` : '';
  const want = Math.max(t.want || 0, nw.length);
  const label = t.phase === 'live' ? `<span class="jk-ag-l ok">Live${ps.length ? '' : ' · 0 pods'}</span>`
    : t.phase === 'warn' ? '<span class="jk-ag-l warn">Not live after 30 min</span>'
      : nw.length ? `<span class="jk-ag-l run">Rolling <span class="mono">${ready}/${want}</span></span>`
        : `<span class="jk-ag-l info">${ps.length ? 'Waiting' : 'No pods'}</span>`;
  return `${bar}${label}${t.err ? `<span class="jk-ag-e" data-tip="${esc(ARGO_ERR[t.err] || 'Cannot read Argo')}">${icon('alert')}</span>` : ''}`;
}

// Câu hỏi cho Claude (FR-107, FR-111 của 1.22; §9 M-J9)
const question = (j, w, env, daTen) => ['Why did this Jenkins build fail?', ...(daTen ? ['Project: ' + daTen] : []), `Job: ${j.svc} on ${env}, build #${j.id} (${j.url})`,
  `Result: ${w.kq || 'FAILURE'}${j.ms ? ' after ' + mmss(j.ms / 1000) : ''}`, w.stage ? 'Failed stage: ' + w.stage : 'No stage is marked as failed.',
  `Last ${(w.dong || []).length} lines of the build log:`, '```', ...(w.dong || []).map((x) => x.chu), '```', 'Explain the likely cause and how to fix it. Do not change any files yet.'].join('\n');

// Dòng log tô màu như drawer của prototype: [Pipeline] là info, dòng lỗi đỏ, dòng cảnh báo vàng
const TS_LINE = /^\s*\[?(\d{4}-\d\d-\d\d[T ])?\d\d:\d\d:\d\d/; // dòng mang dấu giờ (Timestamper): màu phụ như l-ts của prototype
const logLine = (s) => (/^\[Pipeline\]/.test(s) ? `<span class="l-info">${esc(s)}</span>` : ERR_LINE.test(s) ? `<span class="l-err">${esc(s)}</span>` : TS_LINE.test(s) ? `<span class="l-ts">${esc(s)}</span>` : /\bWARN(ING)?\b|skipped due to when conditional/.test(s) ? `<span class="l-warn">${esc(s)}</span>` : esc(s));

const RESULT = { SUCCESS: 'success', UNSTABLE: 'success', FAILURE: 'failed', NOT_BUILT: 'failed', ABORTED: 'aborted' }; // kết quả Jenkins → «— STATUS —» của drawer log

let busyWhy = '';
let tracked = []; // URL build của lô đang theo (shell theo tiếp khi rời Project: jigBuildDo)

JIG.screen('jenkins', {
  busy() { return busyWhy; },
  render(host, ctx) {
    // AC-412 (D-80, FR-243): env của màn = env thấp của Project + PROD khi Jenkins PROD đã cấu hình (có URL). Cờ co đọc ở lần load đầu
    // (/jenkins/quyen không env); trước đó chưa có tab PROD. Không JIG.setEnv ở đây: envTabs tự chọn env thấp mà không xoá PROD đã nhớ của cửa sổ (D-71).
    const envGoc = ctx.envs && ctx.envs.length ? ctx.envs : ['SIT'];
    let envs = JIG.withProd(envGoc, false), coRead = false, coSet = false;
    const S = { mode: JIG.store.get('jk-mode', 'builds'), filter: 'all', mine: JIG.store.get('jk-mine', false), q: '', sort: JIG.store.get('jk-sort', { k: 'at', dir: -1 }), open: new Set(), diffOnly: false, rsel: new Set(), snap: new Map() };
    if (!['builds', 'compare', 'history'].includes(S.mode)) S.mode = 'builds';
    if (!S.sort || !['svc', 'at', 'dur'].includes(S.sort.k)) S.sort = { k: 'at', dir: -1 };
    const P = { names: {}, list: [ctx.project || W.JIG_DU_AN || ''] }; // Project của trang; workspace nhiều Project: mọi Project của nó (M-J11, L2)
    const wsDa = (ctx.ws && ctx.ws.du_an) || [];
    if (wsDa.length > 1) P.list = wsDa.slice();
    const multi = () => P.list.length > 1;
    const hover = { rows: false, mx: false }; // chuột trong vùng hàng / ma trận (prototype dùng :hover): đọc lại giữ thứ tự, rời mới xếp lại
    const daTen = (ma) => P.names[ma] || ma;
    host.className = 'jk';
    host.innerHTML = String(JIG.pageHead({
      brandName: 'jenkins', title: 'Jenkins', sub: `${esc(daTen(P.list[0]))} · builds of the environment you pick`,
      actions: `${JIG.liveChip(`Jig reads build status from Jenkins every ${POLL} s`)}
          <button class="btn" data-refresh>${icon('refresh')}Refresh</button><button class="btn primary" data-trigger>${icon('play')}Trigger builds</button>`,
    })) + '<div class="toolbar jk-bar-top"><div data-env></div><div class="grow"></div><div data-mode></div></div><div data-body></div><div data-batch></div>';
    const body = host.querySelector('[data-body]');
    const seg = JIG.envTabs({ envs, prod: false, onChange: () => { if (!coSet) load(true); }, busy: () => busyWhy });
    host.querySelector('[data-env]').append(seg);
    const mode = D().createElement('div'); mode.className = 'seg';
    // M-J10: History là mục thứ ba của seg chế độ (Activity log, Trigger batches của 1.22)
    mode.innerHTML = '<span class="pill"></span>' + [['builds', 'Latest builds'], ['compare', 'Compare environments'], ['history', 'History']].map(([k, l]) => `<button data-m="${k}" aria-selected="${S.mode === k}">${l}</button>`).join('');
    host.querySelector('[data-mode]').append(mode);
    const movePill = () => { const on = mode.querySelector('[aria-selected=true]'), p = mode.querySelector('.pill'); if (on && p) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; } };
    W.requestAnimationFrame?.(movePill);
    const setMode = (m) => { S.mode = m; JIG.store.set('jk-mode', m); mode.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', String(x.getAttribute('data-m') === m))); movePill(); };
    mode.onclick = (e) => {
      const b = e.target.closest('[data-m]'); if (!b || b.getAttribute('data-m') === S.mode) return;
      setMode(b.getAttribute('data-m'));
      if (S.mode !== 'history' && (!d.loaded || d.stale)) load(true); else draw(true); // mở ở History hay đổi env ở History: chưa đọc env này
      if (S.mode === 'compare') refreshAll();
    };
    host.querySelector('[data-refresh]').onclick = () => { paNew = true; poll.now(); };
    host.querySelector('[data-trigger]').onclick = (e) => { if (!pgTat(e)) triggerDrawer(); };

    // d: dữ liệu của env đang xem. jobs: hàng đã chuyển sang khuôn prototype; all: bảng mọi env (Compare, tag của drawer Trigger) theo Project
    const d = { env: JIG.env, jobs: [], thieu: {}, err: '', cum: [], detailErr: '', loaded: false, stale: false, all: null, me: null, meErr: '', meRead: false, pa: null };
    const fresh = new Set(); // hàng mới do Jig tạo (Replay, Helm): jk-new
    const later = []; // D-03, D-33: toast chờ số build mới [{ items: [{ key, after }], say(ns), n }]
    function flushLater() {
      for (const t of later.slice()) {
        if (t.env !== d.env) continue; // số build theo job của đúng env
        const ns = t.items.map((it) => (d.jobs.find((x) => x.key === it.key && +x.id > +it.after) || {}).id);
        t.n = (t.n || 0) + 1;
        if (ns.every(Boolean) || t.n >= LATER_TRIES) { later.splice(later.indexOf(t), 1); JIG.toast(t.say(ns)); }
      }
    }
    // Cột Argo: AT[key] = { id, env, phase: build|watch|live|warn|off, since, data, err, want }. Build đang chạy thì chờ (After build);
    // success thì đọc Argo mỗi 30 giây (ARGO_MS) tới khi image mới chạy hết (live) hay quá 30 phút (warn). Build đã success trước khi mở màn mà chưa quá 30 phút cũng theo.
    const AT = new Map();
    function argoTrack() {
      const now = Date.now();
      let start = false;
      for (const j of d.jobs) {
        let t = AT.get(j.key);
        if (!t || t.id !== j.id || t.env !== d.env) {
          const end = (+j.at || 0) + (+j.ms || 0);
          const ph = j.status === 'running' || j.status === 'waiting' ? 'build' : j.status === 'success' && end && now - end < ARGO_MAX_MS ? 'watch' : 'off';
          t = { id: j.id, env: d.env, phase: ph, since: end || now, data: null, err: '', want: 0 };
          AT.set(j.key, t);
          start = start || ph === 'watch';
        } else if (t.phase === 'build' && j.status === 'success') { t.phase = 'watch'; t.since = now; start = true; }
        if (j.status === 'failed' || j.status === 'rejected') t.phase = 'off';
      }
      return start;
    }
    let argoBusy = false;
    async function argoTick() {
      if (argoBusy || !host.isConnected || S.mode !== 'builds' || D().hidden || !host.getClientRects().length) return; // D-F5: màn Jenkins ẩn (đang ở màn khác) thì không đọc, như poller
      const env = d.env, now = Date.now();
      const watch = d.jobs.filter((j) => { const t = AT.get(j.key); return t && t.env === env && t.phase === 'watch'; });
      watch.forEach((j) => { const t = AT.get(j.key); if (now - t.since > ARGO_MAX_MS) t.phase = 'warn'; });
      const go = watch.filter((j) => AT.get(j.key).phase === 'watch');
      if (go.length) {
        argoBusy = true;
        try {
          const by = new Map();
          go.forEach((j) => { if (!by.has(j.da)) by.set(j.da, []); by.get(j.da).push(j); });
          await Promise.all([...by].map(async ([da, js]) => {
            const k = await call(`/jenkins/argo?env=${encodeURIComponent(env)}&repo=${encodeURIComponent(js.map((j) => j.svc).join(','))}`, null, multi() ? da : '');
            if (env !== d.env) return;
            js.forEach((j) => {
              const t = AT.get(j.key); if (!t || t.phase !== 'watch') return;
              if (!k || k.loi) { t.err = (k && k.loi) || 'argo'; return; }
              const a = (k.app || {})[j.svc];
              if (!a) { t.err = 'khong-app'; return; }
              const ps = podRoles(a, j);
              t.err = ''; t.data = a;
              if (!t.want) t.want = ps.some((p) => p.nw) ? 0 : ps.length; // số pod image cũ lúc chưa rollout: mẫu của «Rolling n/m»
              if (argoLive(a, j)) t.phase = 'live';
            });
          }));
        } finally { argoBusy = false; }
      }
      patchArgo(watch);
    }
    function patchArgo(js) {
      js.forEach((j) => { const c = body.querySelector(`.jk-row[data-k="${cssEsc(j.key)}"] [data-argo]`); if (c && !c.querySelector('.jk-ab.pin')) c.innerHTML = argoCell(j, AT.get(j.key)); });
    }
    let wantNew = false; // vừa ghi (Replay, Helm, Rebuild, Trigger): lượt đọc sau bỏ đệm 8 giây của bảng để hàng mới hiện ngay

    // AC-412: Jenkins PROD đã cấu hình chưa (cầu chỉ đọc tệp, không mạng). Lỗi → coi như chưa (không tab PROD). setProd có thể khôi phục PROD
    // đã chọn trong cửa sổ này: onChange khi đó không load lần nữa, load đang chạy đọc tiếp JIG.env mới.
    async function readCo() {
      const k = await call('/jenkins/quyen').catch(() => null);
      const co = !!(k && k.co === true);
      envs = JIG.withProd(envGoc, co);
      coSet = true;
      try { seg.setProd(co); } finally { coSet = false; }
      d.env = JIG.env;
    }
    async function readEnv(env, moi) {
      if (wantNew) { moi = true; wantNew = false; }
      const res = await Promise.all(P.list.map((da) => call(`/jenkins/hang?env=${encodeURIComponent(env)}${moi ? '&moi=1' : ''}`, null, multi() ? da : '').then((k) => [da, k])));
      if (env !== JIG.env) return false;
      const errs = res.filter(([, k]) => !k || k.loi);
      const ok = res.filter(([, k]) => k && !k.loi);
      if (ok.length || !d.loaded || d.env !== env) {
        d.jobs = ok.flatMap(([da, k]) => (k.hang || []).map((r) => adapt(r, multi() ? da : '', multi() ? daTen(da) : '')));
        d.thieu = Object.fromEntries(ok.map(([da, k]) => [multi() ? da : '', k.thieu || []]));
        d.detailErr = ((ok.find(([, k]) => k.chi_tiet_loi) || [])[1] || {}).chi_tiet_loi || '';
      }
      d.cum = (ok[0] || errs[0] || [])[1]?.cum || d.cum;
      d.env = env; d.stale = false;
      d.err = errs.length ? errs.map(([da, k]) => (multi() ? daTen(da) + ': ' : '') + ((k && k.loi) || 'Jig could not read Jenkins.')).join(' ') : '';
      d.loaded = true;
      if (later.length && ok.length) flushLater();
      return true;
    }
    async function refreshAll() {
      const first = !d.all; // lần đầu (ma trận đang là skeleton): vẽ có stagger như prototype
      const res = await Promise.all(P.list.map((da) => call('/jenkins/so-sanh', null, multi() ? da : '').then((k) => [da, k])));
      d.all = Object.fromEntries(res.filter(([, k]) => k && !k.loi).map(([da, k]) => [multi() ? da : '', k.bang || {}]));
      d.allTt = Object.fromEntries(res.filter(([, k]) => k && !k.loi).map(([da, k]) => [multi() ? da : '', k.tt || {}]));
      if (S.mode === 'compare' && !hover.mx) drawCompare(first);
    }
    async function readMe() { const k = await call('/toi'); d.me = k && k.toi ? new Set(Object.values(k.toi).map((x) => x && x.id).filter(Boolean)) : null; d.meErr = (k && k.loi) || ''; d.meRead = true; }
    const isMe = (j) => !!(d.me && j.by.handle && d.me.has(j.by.handle));

    // Lần đầu và đổi env: skeleton khi đang đọc thật (M-J3), rồi vẽ có stagger
    async function load(skel) {
      if (!coRead) { coRead = true; await readCo(); if (!host.isConnected) return; } // AC-412: tab PROD theo URL Jenkins PROD, trước lần đọc đầu
      S.open.clear(); whyCache.clear();
      if (S.mode === 'history') { d.stale = true; draw(true); return; }
      if (skel) body.innerHTML = S.mode === 'builds' ? skeleton() : body.innerHTML;
      const ok = await readEnv(JIG.env, false);
      if (!ok || !host.isConnected) return;
      await readPa(false).catch(() => false); // AC-373: env ở cụm prod: C-PROD-1 trước lần vẽ đầu (chưa có thì nút tắt «Checking access…»)
      if (!host.isConnected) return;
      S.snap = new Map(d.jobs.map((j) => [j.key + '#' + j.id, j.status]));
      const go = argoTrack();
      draw(true); poll.reset();
      if (go) argoTick();
    }
    const skeleton = () => `<div class="jk-stats" style="--n:${APPROVAL.has(JIG.env) ? 5 : 4}">${'<div class="jk-stat"><div class="skel" style="width:40%;height:22px"></div><div class="skel" style="width:70%"></div></div>'.repeat(APPROVAL.has(JIG.env) ? 5 : 4)}</div>
        <div class="card">${Array.from({ length: 7 }, () => '<div class="row" style="grid-template-columns:20px 1fr 260px 160px 140px 120px"><div class="skel" style="width:16px;height:16px;border-radius:50%"></div><div class="skel" style="width:60%"></div><div class="skel"></div><div class="skel" style="width:50%"></div><div class="skel" style="width:70%"></div><div class="skel"></div></div>').join('')}</div>`;

    const visible = () => d.jobs.filter((j) => (!S.mine || isMe(j)) && (!S.q || j.svc.includes(S.q.toLowerCase())));
    const cntOf = (all, k) => all.filter((j) => k === 'all' || j.status === k || (k === 'failed' && j.status === 'rejected')).length;
    const cluster = () => (d.cum || []).find((c) => (c.env || []).map((e) => String(e).toUpperCase()).includes(d.env));

    // ── AC-373 (FR-235): nút ghi của env ở cụm prod theo C-PROD-1 của Jenkins PROD (/jenkins/quyen → cau/prod_access), thành phần AC-369.
    // Env nonprod: không đọc, không gate (đo 1:1 SIT..PREPROD không đổi). Chưa đọc hay dang_kiem: tắt «Checking access…». Lý do nằm trong callout
    // prodNote (id pg-jenkins) đầu thân màn; nút tắt mang data-pg-tat (bộ chặn click của jig.js) và aria-describedby trỏ vào callout đó.
    let paNew = false, paTimer = 0, onPa = null; // onPa: ngăn kéo Trigger đang mở vẽ lại callout và nút khi C-PROD-1 đổi
    const prodSide = () => (cluster() || {}).cum === 'prod';
    const pgSrc = () => (d.pa && d.pa.san_sang) || null;
    const pgOf = (act) => (prodSide() && !(d.pa && d.pa.ap_dung === false) ? JIG.prodGate(pgSrc(), undefined, act) : null);
    const pgOff = (act) => { const g = pgOf(act); return !!g && !g.on; };
    const pgAttr = (act) => (pgOff(act) ? ' disabled aria-disabled="true" data-pg-tat aria-describedby="pg-jenkins"' : '');
    const pgTat = (e) => !!(e && e.target && e.target.closest && e.target.closest('[data-pg-tat]'));
    const paKey = () => JSON.stringify(pgSrc() && [pgSrc().trang_thai, pgSrc().ma, pgSrc().ly_do, d.pa.jobs || null]);
    // ── AC-605 (C-PROD-2, D-112): quyền Build, Replay theo job (/jenkins/quyen → client.job_rights, đệm ở cầu, kiểm nền). Mỗi Project một bảng
    // jobs[da][repo] = { quyen: { build, replay }, ly_do }. Repo chưa đọc: quyen {} → prodGate chua_ro (nút bật kèm «Permission not checked»).
    // false: nút, ô chọn tắt, lý do là chữ .pg-why cạnh nút (không chỉ title). Nguồn chưa san_sang: luật C-PROD-1 cũ (callout pg-jenkins).
    const jobQ = (da, svc) => { const t = d.pa && d.pa.jobs && d.pa.jobs[da || '']; return (t && t[svc]) || { quyen: {}, ly_do: {} }; };
    const pgJob = (da, svc, act) => (prodSide() && !(d.pa && d.pa.ap_dung === false) ? JIG.prodGate(pgSrc(), jobQ(da, svc), act) : null);
    const pgJobOff = (j, act) => { const g = pgJob(j.da, j.svc, act); return !!g && !g.on; };
    const pwId = (da, svc, act) => `jk-pw-${String((da ? da + '-' : '') + svc).replace(/[^\w-]/g, '_')}-${act}`;
    // → [thuộc tính của nút hay ô, chữ lý do đặt ngay sau]. Nguồn (dang_kiem, chưa san_sang): như pgAttr; mục: .pg-why theo id riêng
    const pgRow = (da, svc, act) => {
      const g = pgJob(da, svc, act); if (!g) return ['', ''];
      if (g.of === 'src') return [g.on ? '' : ' disabled aria-disabled="true" data-pg-tat aria-describedby="pg-jenkins"', ''];
      const id = pwId(da, svc, act);
      if (g.tt === 'chua_ro') return [` aria-describedby="${id}"`, `<small class="pg-why pg-chua" id="${id}">Permission not checked</small>`];
      if (g.on) return ['', ''];
      return [` disabled aria-disabled="true" data-pg-tat aria-describedby="${id}"`, `<small class="pg-why" id="${id}">${esc(g.why)}</small>`];
    };
    // → true khi trạng thái đổi (người gọi vẽ lại). moi: Refresh, bỏ đệm C-PROD-1 ở cầu (và quyền theo job đã đọc, AC-605).
    async function readPa(moi) {
      clearTimeout(paTimer);
      const before = paKey();
      if (!prodSide()) { d.pa = null; return before !== paKey(); }
      const env = d.env;
      // AC-605: workspace nhiều Project: quyền theo job của từng Project (repo là của Project). moi chỉ đi ở lượt đầu: quên của cầu là của cả máy
      const res = await Promise.all(P.list.map((da, i) => call(`/jenkins/quyen?env=${encodeURIComponent(env)}${moi && !i ? '&moi=1' : ''}`, null, multi() ? da : '').then((k) => [multi() ? da : '', k])));
      const k = res[0][1];
      if (env !== d.env || !host.isConnected) return false;
      d.pa = k && !k.loi ? k : { ap_dung: true, san_sang: { nguon: 'jenkins', trang_thai: 'loi', ly_do: (k && k.loi) || 'Jig cannot be reached.', sua: 'setup:prod:jenkins' } };
      d.pa.jobs = Object.fromEntries(res.filter(([, x]) => x && !x.loi && x.job).map(([da, x]) => [da, x.job]));
      const s = pgSrc();
      if (d.pa.ap_dung !== false && (!s || s.trang_thai === 'dang_kiem' || s.kiem_lai || res.some(([, x]) => x && x.kiem_quyen))) {
        paTimer = setTimeout(async () => { if (host.isConnected && await readPa(false) && S.mode !== 'history' && d.loaded) draw(false); }, PA_MS);
      }
      const ch = before !== paKey();
      if (ch && onPa) onPa();
      return ch;
    }
    // Callout trong ngăn kéo Trigger (ngăn kéo nằm ngoài thân màn, không thấy callout pg-jenkins): nút Check gate trỏ aria-describedby vào đây
    const drNote = () => {
      const g = pgOf('build'); if (!g || g.on) return '';
      return g.tt === 'dang_kiem' ? `<div class="callout info jk-pgdr" id="jk-pg-dr" role="status">${icon('info')}<span>Checking access to Jenkins PROD…</span></div>`
        : `<div class="callout err jk-pgdr" id="jk-pg-dr" role="status">${icon('alert')}<span class="grow"><b>Jenkins PROD</b>: ${esc(g.why)}</span><button class="btn sm" type="button" data-pg-fix="${esc(g.fix)}">${esc(g.fixLabel)}</button></div>`;
    };
    const pgSet = (b, off, desc) => {
      if (!b) return;
      for (const [k, v] of [['aria-disabled', 'true'], ['data-pg-tat', ''], ['aria-describedby', desc]]) { if (off) b.setAttribute(k, v); else b.removeAttribute(k); }
    };
    // Nút Trigger builds ở đầu trang nằm ngoài thân màn: đặt thuộc tính mỗi lần vẽ
    function gateHead() {
      const b = host.querySelector('[data-trigger]'); if (!b) return;
      const off = pgOff('build');
      b.disabled = off; pgSet(b, off, 'pg-jenkins');
    }

    // L2: lỗi đọc, cụm PROD chưa đặt địa chỉ (FR-172 Not set), stage không đọc được; câu của cầu, vẽ bằng callout của prototype
    function errBlock() {
      const c = cluster(), out = [];
      if (c && c.not_set) out.push(`<div class="callout err jk-err"${prodSide() ? ' id="pg-jenkins"' : ''}>${icon('alert')}<span>${esc(c.chu || 'Jenkins PROD: Not set. Add its address in Setup › General.')}</span><a class="btn sm" href="#setup/general" data-top="setup/general">Open Setup</a></div>`);
      else {
        if (pgOf('build')) out.push(String(JIG.prodNote(pgSrc(), { retry: () => readPa(true).then(() => draw(false)) }))); // AC-373: một callout lý do của Jenkins PROD (Not set đã có callout riêng)
        if (d.err) out.push(`<div class="callout err jk-err">${icon('alert')}<span>${esc(d.err)}</span><button class="btn sm" data-retry>${icon('refresh')}Try again</button></div>`);
      }
      if (d.detailErr) out.push(`<div class="callout jk-err">${icon('info')}<span>Jig read the builds but not their stages. ${esc(d.detailErr)}</span></div>`);
      return out.join('');
    }

    function draw(anim) {
      gateHead();
      if (S.mode === 'compare') return drawCompare(anim);
      if (S.mode === 'history') return drawHistory();
      hover.rows = false;
      const all = visible();
      const tiles = [['all', 'All builds', 'activity', ''], ['running', 'Running', 'play', 'run'], ['waiting', 'Waiting approval', 'hourglass', 'warn'], ['failed', 'Failed', 'alert', 'err'], ['success', 'Success', 'check', 'ok']].filter((t) => t[0] !== 'waiting' || APPROVAL.has(d.env)); // chỉ SIT không có Approval (Q-M14, M-W7)
      const c = cluster();
      body.innerHTML = `${errBlock()}<div class="jk-stats ${anim ? 'stagger' : ''}" style="--n:${tiles.length}">${tiles.map(([k, l, ic, cl], i) => `<button class="jk-stat ${cl} ${S.filter === k ? 'on' : ''}" data-f="${k}" style="--i:${i}" ${k === 'waiting' ? 'data-tip="Approve these in Waiting"' : ''} aria-pressed="${S.filter === k}"><span class="jk-stat-ic">${icon(ic)}</span><b data-cnt="${k}">${cntOf(all, k)}</b><span>${l}</span></button>`).join('')}</div>
          <div class="card jk-list">
            <div class="card-head"><h3>Latest builds</h3><span class="badge" ${c && c.url ? `data-tip="Reading from Jenkins ${c.cum === 'prod' ? 'PROD' : 'NON-PROD'} · ${esc(c.url)}"` : ''}><span class="env-dot" style="--c:${ENV_C[d.env] || 'var(--idle)'}"></span>${esc(d.env)}</span><span class="faint jk-sub">one row per service · latest trigger first</span><div class="grow" style="flex:1"></div>
              <label class="jk-mine"><input type="checkbox" class="switch" data-mine ${S.mine ? 'checked' : ''} ${d.me ? '' : d.meRead ? `disabled title="${esc(d.meErr || 'Jig could not read which Jenkins user you are.')}"` : 'disabled'}>Triggered by me</label>
              <label class="search">${icon('search')}<input class="input" data-q placeholder="Filter services" value="${esc(S.q)}"></label></div>
            <div class="row head jk-grid ${multi() ? 'jk-multi' : ''}"><span></span>${multi() ? '<span>Project</span>' : ''}<button class="jk-sort" data-s="svc">Service ${S.sort.k === 'svc' ? (S.sort.dir > 0 ? '↑' : '↓') : ''}</button><button class="jk-sort" data-s="dur">Pipeline ${S.sort.k === 'dur' ? (S.sort.dir < 0 ? '↓' : '↑') : ''}</button><span data-tip="Pods on Argo after the build succeeds: old image › new image">Argo</span><button class="jk-sort" data-s="at">Triggered ${S.sort.k === 'at' ? (S.sort.dir < 0 ? '↓' : '↑') : ''}</button><span class="jk-r">Actions</span></div>
            <div data-sonarbar></div><div data-rows></div><div data-thieu></div>
          </div>`;
      drawRows(anim);
      body.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { if (b.getAttribute('data-f') === 'waiting') { toTop('cho/jenkins'); return; } S.filter = b.getAttribute('data-f'); body.querySelectorAll('[data-f]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); drawRows(true); }; });
      body.querySelector('[data-mine]').onchange = (e) => { S.mine = e.target.checked; JIG.store.set('jk-mine', S.mine); draw(false); };
      const q = body.querySelector('[data-q]');
      q.oninput = () => { S.q = q.value.trim(); drawRows(false); counts(); };
      body.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { const k = b.getAttribute('data-s'); S.sort = S.sort.k === k ? { k, dir: -S.sort.dir } : { k, dir: k === 'svc' ? 1 : -1 }; JIG.store.set('jk-sort', S.sort); draw(false); }; });
    }
    function thieuLine() {
      const t = body.querySelector('[data-thieu]'); if (!t) return;
      const miss = Object.entries(d.thieu).flatMap(([da, rs]) => rs.map((r) => (multi() ? daTen(da) + ' · ' : '') + r));
      t.innerHTML = miss.length && !S.q && !S.mine && S.filter === 'all' ? `<p class="faint jk-thieu">${miss.length} repo${miss.length > 1 ? 's have' : ' has'} no build on ${esc(d.env)}: ${esc(miss.join(', '))}</p>` : '';
    }
    function counts() {
      const all = visible();
      body.querySelectorAll('[data-cnt]').forEach((b) => {
        const n = cntOf(all, b.getAttribute('data-cnt'));
        if (b.textContent !== String(n)) { b.textContent = n; b.classList.remove('jk-pop'); void b.offsetWidth; b.classList.add('jk-pop'); }
      });
    }

    function sorted() {
      let js = visible();
      if (S.filter !== 'all') js = js.filter((j) => j.status === S.filter || (S.filter === 'failed' && j.status === 'rejected'));
      const k = S.sort.k, dir = S.sort.dir;
      return js.sort((a, b) => {
        if (k === 'svc') return dir * a.svc.localeCompare(b.svc);
        if (k === 'dur') return dir * (elapsed(a) - elapsed(b));
        const pin = k === 'at' && dir < 0 ? (b.status === 'running') - (a.status === 'running') : 0; // M-J8: build đang chạy luôn trên cùng ở cách xếp mặc định
        return pin || dir * (a.at - b.at);
      });
    }
    function actions(j) {
      const ext = `<button class="btn ghost icon sm" data-a="open" data-tip="Open in Jenkins" aria-label="Open in Jenkins">${icon('external')}</button>`;
      const log = `<button class="btn ghost icon sm" data-a="log" data-tip="${j.status === 'running' ? 'Live log' : 'Log'}" aria-label="Log">${icon('log')}</button>`;
      if (j.status === 'failed') {
        const k = j.fail ? j.fail.sua : 'rebuild';
        const [a, why] = pgRow(j.da, j.svc, k === 'replay' ? 'replay' : 'build'); // AC-605: quyền theo job, lý do là chữ cạnh nút
        const btn = k === 'replay' ? `<button class="btn sm jk-fix" data-a="replay"${a} data-tip="Jenkins Replay: same parameters, ${esc(j.bo[0])} stage disabled">${icon('skip')}Replay, skip ${esc(j.bo[0])}</button>`
          : k === 'helm' ? `<button class="btn sm jk-fix" data-a="helm"${a} data-tip="Run only the Helm deploy job again, same image">${brandTheo('helm', 10, { tile: true })}Retrigger Helm</button>`
            : `<button class="btn sm" data-a="rebuild"${a}>${icon('replay')}Rebuild</button>`;
        const fix = why ? `<span class="jk-pgw">${btn}${why}</span>` : btn;
        return `<button class="btn sm jk-whyb ${S.open.has(j.key) ? 'on' : ''}" data-a="why" aria-expanded="${S.open.has(j.key)}">${icon('info')}Why failed?</button>${fix}${ext}`;
      }
      if (j.status === 'rejected') { const [a, why] = pgRow(j.da, j.svc, 'build'), btn = `<button class="btn sm" data-a="rebuild"${a}>${icon('replay')}Rebuild</button>`; return `${why ? `<span class="jk-pgw">${btn}${why}</span>` : btn}${log}${ext}`; }
      if (j.status === 'waiting') return `<a class="btn sm jk-fix" href="#cho/jenkins" data-top="cho/jenkins">${icon('hourglass')}Review in Waiting</a>${log}${ext}`;
      return log + ext;
    }
    // AC-605: ô chọn Replay của job không có quyền Replay thì tắt (bỏ khỏi lựa chọn); lý do đã nằm cạnh nút Replay của chính hàng đó
    const rselBox = (j) => {
      const off = pgJobOff(j, 'replay');
      return `<input type="checkbox" class="check jk-rck" data-rsel ${S.rsel.has(j.key) && !off ? 'checked' : ''}${off ? ` disabled aria-disabled="true" data-pg-tat aria-describedby="${pwId(j.da, j.svc, 'replay')}"` : ''} aria-label="Select ${esc(j.svc)} #${esc(j.id)} for replay" data-tip="Select to replay several">`;
    };
    const canPick = (j) => canReplay(j) && !pgJobOff(j, 'replay');
    function rowHTML(j, i) {
      const extra = j.mode === 'replay' ? `<span class="jk-mark" data-tip="Cause: Replayed #${esc(j.prev)} · ${esc(j.bo[0])} disabled">${icon('skip')}Replayed #${esc(j.prev)}</span>`
        : j.mode === 'helm' ? `<span class="jk-mark" data-tip="Helm job retriggered from #${esc(j.prev)}">${icon('refresh')}helm only</span>` : '';
      const who = j.by.name ? (isMe(j) ? 'You' : j.by.handle ? j.by.name.split(' ')[0] : j.by.name) : '—';
      return `<div class="row jk-grid ${multi() ? 'jk-multi' : ''} jk-row st-${j.status} ${j.flash ? 'jk-flash' : ''} ${fresh.has(j.key + '#' + j.id) ? 'jk-new' : ''}" style="--i:${i}" data-id="${esc(j.id)}" data-k="${esc(j.key)}" tabindex="-1">
          <span class="jk-stc">${canReplay(j) ? rselBox(j) : stIcon(j)}</span>
          ${multi() ? `<span class="jk-proj">${esc(j.daTen)}</span>` : ''}
          <div class="jk-svc"><div class="jk-name">${esc(j.svc)}<span class="faint jk-grp">${isWeb(j) ? 'web' : 'api'}</span></div>
            <div class="jk-meta"><span class="tag" data-tip="Image tag being built">${esc(j.tag)}</span><button class="jk-id" data-a="log" data-tip="Build id — open log">#${esc(j.id)}</button>${extra}</div></div>
          <div class="jk-pipe">${stepper(j)}${note(j)}</div>
          <div class="jk-ag" data-argo>${argoCell(j, AT.get(j.key))}</div>
          <div class="jk-who"><span class="jk-av" style="--c:var(--ws-${hue(j.by.handle || j.by.name)})" data-tip="${esc(j.by.name || 'Unknown')}">${esc(initials(j.by.name))}</span><div><div class="jk-by">${esc(who)}</div><div class="faint jk-ago" data-ago="${esc(j.key)}">${JIG.ago((Date.now() - j.at) / 60000)}</div></div></div>
          <div class="jk-act">${actions(j)}</div>
        </div>${S.open.has(j.key) && j.status === 'failed' ? whyHTML(j) : ''}`;
    }

    // Why failed? (FR-181): cầu đọc log của build hỏng khi mở; nhiều khung mở cùng lúc được. Đang đọc: skeleton (L2, như M-A5 của Argo)
    const whyCache = new Map();
    function whyHTML(j) {
      const w = whyCache.get(j.key + '#' + j.id);
      const head = `<div class="jk-why-h">${JIG.stageIcon(failName(j))}<span>Failed at <b>${esc((w && w.stage) || failName(j) || 'an unknown stage')}</b></span></div>`;
      const wrap = (inner, log) => `<div class="jk-why" data-why="${esc(j.id)}" data-k="${esc(j.key)}"><div class="jk-why-in"><div class="jk-why-sum">${head}${inner}</div><pre class="log jk-why-log">${log}</pre></div></div>`;
      if (!w || w === 'loading') return wrap('<div class="jk-why-wait"><div class="skel" style="width:80%;height:16px;margin-top:12px"></div><div class="skel" style="width:60%"></div><div class="skel" style="width:70%"></div></div>', '');
      if (w.loi) return wrap(`<div class="callout err">${icon('alert')}<span>${esc(w.loi)}</span></div><div class="btn-group"><button class="btn sm" data-a="log">${icon('log')}Full log</button></div>`, '');
      const k = w.loai;
      const hint = k === 'sonar' || k === 'lcov' ? `Rebuilding fails the same way: the code has not changed. <b>Replay</b> reruns #${esc(j.id)} with its parameters and the <b>${esc(j.bo[0])}</b> stage disabled — the commit then skips the Quality Gate.`
        : k === 'helm' ? '<b>Retrigger Helm</b> deploys the same image again — no rebuild. Check the image exists in ECR first.' : 'Fix the code and push, or rebuild if the failure is flaky.';
      const lines = (w.dong || []).map((x) => (x.loi ? `<span class="l-err">${esc(x.chu)}</span>` : esc(x.chu))).join('\n');
      const ask = W.top && typeof W.top.hoiClaude === 'function' ? `<button class="btn sm" data-a="ask">${icon('sparkle')}Ask Claude about this failure</button>` : '';
      return wrap(`<p class="jk-cause">${esc(w.nguyen_nhan || 'Jig found no error line in the log.')}</p><ul>${(w.gach || []).map((b) => `<li>${esc(b)}</li>`).join('')}</ul><p class="faint jk-hint">${hint}</p>
            <div class="btn-group"><button class="btn sm" data-a="copyerr">${icon('copy')}Copy error</button><button class="btn sm" data-a="log">${icon('log')}Full log</button>${ask}</div>`, lines);
    }
    async function loadWhy(j) {
      const id = j.key + '#' + j.id, had = whyCache.get(id);
      if (had && had !== 'loading' && !had.loi) return;
      whyCache.set(id, 'loading');
      const w = await call('/jenkins/vi-sao?url=' + encodeURIComponent(j.url), null, j.da);
      whyCache.set(id, w && !w.loi ? w : { loi: (w && w.loi) || 'Jig could not read the log.' });
      if (!S.open.has(j.key)) return;
      const el = body.querySelector(`.jk-why[data-k="${cssEsc(j.key)}"]`);
      if (el) el.replaceWith(fromHTML(whyHTML(j)));
    }

    let resort = false;
    const track = (el, k, leave) => { if (!el || el.dataset.hov) return; el.dataset.hov = '1'; el.addEventListener('mouseenter', () => { hover[k] = true; }); el.addEventListener('mouseleave', () => { hover[k] = false; if (leave) leave(); }); };
    // AC-652 (FR-302): số stage lớn nhất của các hàng đang hiện, đặt một lần trên .jk-list (mỗi hàng là grid riêng: biến chung thì cột Pipeline, Argo thẳng mọi hàng)
    function nst(box) {
      const list = box.closest('.jk-list'); if (!list) return;
      const n = Math.max(0, ...[...box.querySelectorAll('.jk-row')].map((r) => r.querySelectorAll('.jk-step').length));
      if (n) list.style.setProperty('--jk-nst', String(n)); else list.style.removeProperty('--jk-nst');
    }
    function drawRows(anim) {
      const box = body.querySelector('[data-rows]'); if (!box) return;
      resort = false;
      track(box, 'rows', () => { if (resort) { resort = false; drawRows(false); } });
      const js = sorted();
      const pin = box.querySelector('.jk-ab.pin'), pinRow = pin && pin.closest('[data-k]'); // popover image đang ghim: ghim lại sau khi vẽ lại cả danh sách
      const pinAt = pin ? [pinRow.getAttribute('data-k'), [...pinRow.querySelectorAll('.jk-ab')].indexOf(pin)] : null;
      box.className = anim ? 'stagger' : '';
      box.innerHTML = js.length ? js.map(rowHTML).join('') : d.loaded && !d.jobs.length && !S.mine && !S.q && S.filter === 'all'
        ? `<div class="empty">${icon('filter')}<div>No builds on ${esc(d.env)} yet.</div></div>`
        : `<div class="empty">${icon('filter')}<div>No builds match${S.mine ? ' — you have not triggered any here' : ''}.</div><button class="btn sm" data-clear>Clear filters</button></div>`;
      js.forEach((j) => { j.flash = false; });
      if (pinAt) box.querySelector(`.jk-row[data-k="${cssEsc(pinAt[0])}"]`)?.querySelectorAll('.jk-ab')[pinAt[1]]?.classList.add('pin');
      fresh.clear();
      nst(box);
      sonarBar(); thieuLine();
      const c = box.querySelector('[data-clear]'); if (c) c.onclick = () => { S.filter = 'all'; S.mine = false; S.q = ''; JIG.store.set('jk-mine', false); draw(false); };
    }

    // Build fail ở SonarQube: chọn nhiều để Replay cùng lúc (FR-182)
    function sonarBar() {
      const bar = body.querySelector('[data-sonarbar]'); if (!bar) return;
      const fs = visible().filter(canReplay);
      [...S.rsel].forEach((k) => { if (!fs.some((j) => j.key === k && canPick(j))) S.rsel.delete(k); });
      const n = S.rsel.size;
      bar.innerHTML = fs.length ? `<div class="jk-sonarbar">${brandTheo('sonarqube', 16)}<span><b>${fs.length} build${fs.length > 1 ? 's' : ''} failed at SonarQube</b> <span class="faint">· rebuilding will not help, the code is the same. Replay them with the scan stage disabled.</span></span><div class="grow"></div>
          <button class="btn sm ghost" data-rall>${n && n === fs.filter(canPick).length ? 'Clear' : 'Select all ' + fs.filter(canPick).length}</button>
          <button class="btn sm jk-fix" data-rgo ${pgOff('replay') ? pgAttr('replay') : n ? '' : 'disabled title="Tick the builds to replay first."'}>${icon('skip')}Replay ${n || ''} selected…</button></div>` : '';
      body.querySelectorAll('[data-rsel]').forEach((c) => { const r = c.closest('.jk-row'); c.checked = S.rsel.has(r.getAttribute('data-k')); r.classList.toggle('sel', c.checked); });
    }
    body.addEventListener('change', (e) => {
      if (!e.target.matches('[data-rsel]')) return;
      const k = e.target.closest('[data-k]').getAttribute('data-k');
      if (e.target.checked) S.rsel.add(k); else S.rsel.delete(k);
      sonarBar();
    });

    // Một ủy quyền click cho cả thân màn
    body.addEventListener('click', (e) => {
      const cp = e.target.closest('[data-agcopy]'); if (cp) { JIG.copy(cp.getAttribute('data-agcopy'), 'Copied'); return; }
      const ab = e.target.closest('[data-ab]');
      body.querySelectorAll('.jk-ab.pin').forEach((x) => { if (x !== ab) x.classList.remove('pin'); });
      if (ab) { ab.classList.toggle('pin'); return; }
      const top = e.target.closest('[data-top]'); if (top) { e.preventDefault(); toTop(top.getAttribute('data-top')); return; }
      if (pgTat(e)) return; // AC-373: nút ghi PROD đang tắt (bộ chặn của jig.js đã chặn ở pha capture; giữ ở đây khi ai gỡ thuộc tính)
      if (e.target.closest('[data-retry]')) { poll.now(); return; }
      if (e.target.closest('[data-rall]')) { const fs = visible().filter(canPick); if (fs.length && S.rsel.size === fs.length) S.rsel.clear(); else fs.forEach((j) => S.rsel.add(j.key)); sonarBar(); return; }
      if (e.target.closest('[data-rgo]')) { replayFlow(d.jobs.filter((j) => S.rsel.has(j.key))); return; }
      const a = e.target.closest('[data-a]'); if (!a) return;
      const row = a.closest('[data-k]'); const key = row && row.getAttribute('data-k');
      const j = d.jobs.find((x) => x.key === key); if (!j) return;
      const act = a.getAttribute('data-a');
      if (act === 'open') openUrl(j.url);
      else if (act === 'log') logDrawer(j);
      else if (act === 'why') { if (S.open.has(key)) S.open.delete(key); else { S.open.add(key); loadWhy(j); } drawRows(false); }
      else if (act === 'copyerr') { const w = whyCache.get(j.key + '#' + j.id); JIG.copy((w && w.nguyen_nhan) || failName(j), 'Error copied'); }
      else if (act === 'ask') { const w = whyCache.get(j.key + '#' + j.id); if (w && !w.loi && W.top && W.top.hoiClaude) W.top.hoiClaude(question(j, w, d.env, j.daTen)); }
      else rerun(j, act);
    });

    // ── Ngăn kéo log (FR-185): rộng 720, đuôi log rồi dòng mới mỗi 2 giây khi build đang chạy; xong thì «— STATUS —» ──
    function logDrawer(j) {
      const { el, root } = JIG.drawer({
        title: `${esc(j.svc)} <span class="faint mono">#${esc(j.id)}</span>`, sub: `${esc(d.env)} · ${esc(j.tag)} · triggered by ${esc(j.by.name || 'unknown')}`, width: 720,
        actions: `<button class="btn sm" data-open>${icon('external')}Open in Jenkins</button>`,
      });
      root.querySelector('[data-open]').onclick = () => openUrl(j.url);
      el.innerHTML = '<pre class="log jk-log"><span class="l-ts">Reading the log…</span></pre>';
      const pre = el.firstChild;
      let at = -1, live = j.status === 'running' || j.status === 'waiting';
      const add = (text) => { const lines = String(text || '').split('\n'); if (lines[lines.length - 1] === '') lines.pop(); if (lines.length) addHTML(pre, (pre.textContent ? '\n' : '') + lines.map(logLine).join('\n')); pre.scrollTop = pre.scrollHeight; };
      const end = (st) => { addHTML(pre, `\n<span class="l-info">— ${esc(String(st).toUpperCase())} —</span>`); pre.scrollTop = pre.scrollHeight; };
      const step = async () => {
        if (!pre.isConnected) return;
        const k = await call(`/jenkins/log-tu?url=${encodeURIComponent(j.url)}&tu=${at}`, null, j.da);
        if (!pre.isConnected) return;
        if (at < 0) pre.innerHTML = '';
        if (!k || k.loi) { addHTML(pre, `${pre.textContent ? '\n' : ''}<span class="l-err">${esc((k && k.loi) || 'Jig cannot be reached.')}</span>`); return; }
        add(k.chu); at = k.tiep || at;
        if (!k.con && !live) { end(j.status); return; }
        if (!k.con) { // log hết khi đang xem: trạng thái của hàng nếu đã đọc lại, không thì kết quả Jenkins mà cầu trả kèm (hàng có thể đã là build mới hơn)
          const now = d.jobs.find((x) => x.key === j.key);
          const st = now && now.id === j.id && !['running', 'waiting'].includes(now.status) ? now.status : RESULT[k.kq] || '';
          if (st) { live = false; end(st); return; }
        }
        setTimeout(step, LOG_MS);
      };
      step();
    }

    // ── Replay bỏ Sonar (FR-182): kế hoạch (chưa gửi gì) rồi guard; Retrigger Helm (FR-183): kế hoạch rồi guard; Rebuild (FR-184): guard ──
    const diffOf = (m) => (m.diff || []).map(([s, l]) => (s === '+' ? `<span class="jk-add">+${esc(l)}</span>` : `<span class="jk-ctx"> ${esc(l)}</span>`)).join('');
    async function busyCall(why, path, payload, da) { busyWhy = why; try { return await call(path, payload, da); } finally { busyWhy = ''; } }
    async function codeMode() { const k = await call('/ma/nho'); return k && k.nho ? 'optional' : true; } // FR-88: cầu đang nhớ mã thì ô mã không bắt buộc
    async function replayFlow(list) {
      list = list.filter(canPick); if (!list.length) return; // AC-605: job không có quyền Replay không vào kế hoạch
      const da = list[0].da;
      if (list.some((j) => j.da !== da)) { JIG.toast('Replay builds of one project at a time.', 'warn'); return; }
      const p = await busyCall('Jig is building a plan', '/jenkins/replay/ke-hoach', { url: list.map((j) => j.url) }, da);
      if (!p || p.loi) { JIG.toast(esc((p && p.loi) || 'Jig could not build the plan.'), 'err'); return; }
      const muc = p.muc || [], web = muc.some((m) => m.web), many = muc.length > 1;
      const sec = muc.map((m) => `<section class="jk-rp">
            <div class="jk-rp-h"><b>${esc(m.repo)}</b><span class="mono faint">#${esc(m.so)}</span><span class="badge err">FAILED at SonarQube</span><span class="grow"></span><span class="jk-rp-next">${icon('right')}expected <b class="mono">#${esc(m.tiep)}</b></span></div>
            <div class="jk-rp-skip"><span class="faint">Disable</span>${(m.bo || []).map((n) => `<span class="jk-chip">${esc(n)}</span>`).join('')}<span class="faint">${m.web ? 'static web pipeline' : 'Node pipeline · SonarQube and Trivy run in parallel inside'}</span></div>
            <pre class="log jk-diff">${diffOf(m)}</pre>
            ${m.moi_hon ? `<div class="jk-w jk-rp-newer">${icon('alert')}Job already has a newer build #${esc(m.moi_hon)}. Replay reruns the old parameters of #${esc(m.so)} but checks out the current HEAD of the branch.</div>` : ''}
          </section>`).join('');
      const go = await JIG.modal({
        title: `Replay plan · ${muc.length} build${many ? 's' : ''} on ${esc(p.env)}`, width: 740,
        body: `<p class="jk-rp-lead">Jenkins <b>Replay</b> reruns each build with its exact parameters and an edited pipeline script. The job has no parameter to skip scans, and a plain rebuild fails the same way. <b>Nothing is sent yet.</b></p>${sec}
            <div class="callout jk-rp-warn">${icon('alert')}<div><b>These commits skip the Quality Gate.</b> Their image or artifact goes on to ${esc(p.env)} without passing SonarQube.${web ? '<br><b>Static web:</b> a SUCCESS build caches the artifact, so later builds of the same commit — UAT included — reuse it and skip Sonar too.' : ''}</div></div>`,
        actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: `Approve replay${many ? ' of ' + muc.length : ''}…`, kind: 'primary', value: true }],
      });
      if (!go) return;
      const ok = await JIG.guard({
        title: `Replay ${muc.length} build${many ? 's' : ''} on ${esc(p.env)}`, env: p.env, confirm: `Replay ${muc.length}`, code: await codeMode(),
        body: `<p>POST <code>{build}/replay/run</code> for:</p><ul class="jk-ul">${muc.map((m) => `<li><b>${esc(m.repo)}</b> <span class="faint mono">#${esc(m.so)}</span> — skip ${esc((m.bo || []).join(', '))}</li>`).join('')}</ul><p>Runs <b>without the SonarQube Quality Gate</b>. This cannot be undone.</p>`,
      });
      if (!ok) return;
      await sendReplay('/jenkins/replay', p, ok, da, (made) => `Replayed ${made.map((n) => `${esc(n.repo)}${num(n.moi)}`).join(', ')} · ${muc.every((m) => m.web) ? 'SonarQube' : web ? 'scan stages' : 'Security Scans'} skipped`);
    }
    async function sendReplay(path, p, ok, da, okText) {
      const k = await busyCall('Jig is sending the replay to Jenkins', path, { ma: p.ma, xac_nhan: ok.env, ma_xn: ok.code }, da);
      if (!k || k.loi) { JIG.toast(esc((k && k.loi) || 'Jig cannot be reached.'), 'err'); return; }
      const made = (k.ket_qua || []).filter((x) => !x.loi), bad = (k.ket_qua || []).filter((x) => x.loi);
      const key = (m) => `${multi() ? da : ''}|${m.repo}`;
      made.forEach((m) => { if (m.moi) fresh.add(`${key(m)}#${m.moi}`); });
      wantNew = true;
      S.rsel.clear(); S.filter = 'all'; S.sort = { k: 'at', dir: -1 }; S.open.clear();
      // D-33 (như D-03): toast đúng khuôn prototype có #n; cầu chưa thấy build mới (hàng đợi chậm) thì toast ở lần đọc bảng kế tiếp
      if (made.length && made.every((m) => m.moi)) JIG.toast(okText(made));
      else if (made.length) later.push({ env: p.env, items: made.map((m) => ({ key: key(m), after: m.so, m })), say: (ns) => okText(made.map((m, i) => ({ ...m, moi: m.moi || ns[i] }))) });
      bad.forEach((b) => JIG.toast(`${esc(b.repo)} #${esc(b.so)}: ${esc(b.loi)}`, 'err'));
      await poll.now();
    }
    async function rerun(j, kind) {
      if (kind === 'replay') return replayFlow([j]);
      if (kind === 'helm') {
        // D-02 (FR-183, Q-M5): giao diện đúng hộp guard của prototype, không có hộp kế hoạch riêng. Cầu vẫn dựng kế hoạch ngầm trước khi mở hộp
        // (Jenkins có cho Restart from Stage ở Helm Deploy không, sống 10 phút); dựng hỏng thì toast lỗi và không mở hộp.
        const p = await busyCall('Jig is building a plan', '/jenkins/helm/ke-hoach', { url: j.url }, j.da);
        if (!p || p.loi) { JIG.toast(esc((p && p.loi) || 'Jig could not build the plan.'), 'err'); return; }
        const ok = await JIG.guard({ title: `Retrigger Helm ${esc(j.svc)} #${esc(j.id)} on ${esc(p.env)}`, env: p.env, confirm: 'Retrigger Helm', code: await codeMode(), body: `<p>Starts a new build of <b>${esc(j.svc)}</b> <span class="tag">${esc(j.tag)}</span> running only the <b>Helm Deploy</b> job with the same image. Earlier stages are reused.</p>` });
        if (!ok) return;
        await sendReplay('/jenkins/helm', p, ok, j.da, (made) => `Retrigger Helm started · ${esc(j.svc)}${num(made[0].moi)}`);
        return;
      }
      // FR-224 (AC-343): hộp liệt kê param của build gốc mà cầu sẽ gửi lại; «with the same parameters» chỉ khi job không còn param nào khác
      // GET: gọi call() trực tiếp (busyCall bị tests/post_trang.test.cjs xếp là đường POST)
      busyWhy = 'Jig is reading the build parameters';
      let tp;
      try { tp = await call('/jenkins/rebuild/tham-so?url=' + encodeURIComponent(j.url), null, j.da); } finally { busyWhy = ''; }
      if (!tp || tp.loi) { JIG.toast(esc((tp && tp.loi) || 'Jig cannot be reached.'), 'err'); return; }
      const cm = await codeMode();
      const asked = JIG.guard({ title: `Rebuild ${esc(j.svc)} #${esc(j.id)} on ${esc(d.env)}`, env: d.env, confirm: 'Rebuild', code: cm, body: rebuildBody(j, tp) });
      const fields = rebuildFields(d.env); // FR-224 (AC-344): ô sửa từng param, kiểm ngay trong hộp
      const ok = await asked;
      if (!ok) return;
      const ed = fields();
      if (ed.bad.length) { JIG.toast(esc(ed.bad[0]) + ' Nothing was sent.', 'err'); return; } // chặn lần cuối (Touch ID có thể mở lại nút)
      busyWhy = 'Jig is starting the rebuild';
      let k, no = 0;
      try {
        k = await call('/jenkins/rebuild', { url: j.url, xac_nhan: ok.env, ma_xn: ok.code, ...(ed.params ? { params: ed.params } : {}) }, j.da);
        if (k && !k.loi && k.viec) no = await buildNo(k.viec, j.da, j.svc); // D-03: chờ hàng đợi Jenkins cấp số build, tối đa 15 giây
      } finally { busyWhy = ''; }
      if (!k || k.loi) { JIG.toast(esc((k && k.loi) || 'Jig cannot be reached.'), 'err'); return; }
      wantNew = true;
      S.open.delete(j.key); S.filter = 'all'; S.sort = { k: 'at', dir: -1 };
      draw(false);
      const say = (n) => `Rebuild started · ${esc(j.svc)}${n ? ` <span class="mono">#${esc(n)}</span>` : ''}`;
      if (no) JIG.toast(say(no)); else later.push({ env: d.env, items: [{ key: j.key, after: j.id }], say: (ns) => say(ns[0]) }); // D-03: quá hạn thì toast khi lần đọc bảng kế tiếp thấy build mới
      if (k.viec) followBatch(k.viec, j.da, d.env, [j.svc]);
      if (!no) await poll.now();
    }
    function rebuildBody(j, tp) {
      const ps = (tp.params || []).map((p) => { const i = String(p).indexOf('='); return [String(p).slice(0, i), String(p).slice(i + 1)]; });
      const lead = tp.giong ? 'with the same parameters' : ps.length ? 'with these parameters of the original build' : 'with the job defaults';
      const head = `<p data-rb-lead="${lead}">Starts a new build of <b>${esc(j.svc)}</b> <span class="tag">${esc(j.tag)}</span> from Checkout ${lead}${ps.length ? ':' : '.'}</p>`; // một nút chữ như prototype (đo 1:1)
      // FR-224 (AC-344): mỗi param một ô điền sẵn giá trị gốc, sửa được; trống = gửi rỗng (placeholder «(empty)»)
      const list = ps.length ? `<dl class="jk-params" data-rb-params>${ps.map(([k, v]) => `<dt class="mono"><label for="rb-${esc(k)}">${esc(k)}</label></dt><dd><input class="input mono" id="rb-${esc(k)}" data-rb-k="${esc(k)}" data-rb-v="${esc(v)}" value="${esc(v)}" placeholder="(empty)" autocomplete="off" spellcheck="false"></dd>`).join('')}</dl><p class="jk-perr" data-rb-err role="alert" hidden></p>` : '';
      const other = (tp.khac || []).length ? `<p class="jk-hint">Other parameters use the job defaults: ${(tp.khac || []).map((n) => `<span class="mono">${esc(n)}</span>`).join(', ')}.</p>` : '';
      return head + list + other;
    }
    // FR-224 (AC-344): gắn vào hộp guard vừa mở. Mỗi lần gõ: giá trị phải qua PARAM của cầu (không khoảng trắng); env có gate (APPROVAL) thì
    // RC_TAG/IMAGE_TAG chỉ được giữ giá trị gốc hay để trống, như Trigger («Params can change the name, not the tag»). Lỗi thì khoá nút Rebuild.
    // → () => { params: ["K=V"…] khi có ô đã sửa, null khi y gốc (cầu tự đọc lại param gốc, không tin trang); bad: [câu lỗi] }
    function rebuildFields(env) {
      const bs = [...D().querySelectorAll('.backdrop')].filter((x) => !x.classList.contains('out'));
      const m = bs.length ? bs[bs.length - 1].querySelector('.modal') : null;
      const ins = m ? [...m.querySelectorAll('[data-rb-k]')] : [];
      const read = () => {
        const bad = [];
        let changed = false;
        ins.forEach((i) => {
          const k = i.getAttribute('data-rb-k'), v = String(i.value), was = i.getAttribute('data-rb-v') || '';
          let why = '';
          if (!PARAM_VALUE.test(v)) why = `${k}: use letters, digits and . _ : / + - only, no spaces.`;
          else if (APPROVAL.has(env) && GATE_KEYS.has(k) && v && v !== was) why = `${k}=${v} is not a value the gate checked. On ${env}, ${k} can only keep ${was ? was : 'its value'} or be empty.`;
          i.setAttribute('aria-invalid', String(!!why));
          if (why) bad.push(why);
          if (v !== was) changed = true;
        });
        return { bad, changed, params: changed ? ins.map((i) => `${i.getAttribute('data-rb-k')}=${i.value}`) : null };
      };
      if (!m || !ins.length) return () => ({ bad: [], params: null });
      const btn = [...m.querySelectorAll('.modal-foot .btn')].pop(), err = m.querySelector('[data-rb-err]'), lead = m.querySelector('[data-rb-lead]');
      const first = lead ? lead.innerHTML : '', edited = lead ? first.replace(' ' + lead.getAttribute('data-rb-lead') + ':', ' with these parameters:') : '';
      const show = () => {
        const r = read();
        err.textContent = r.bad.join(' '); err.hidden = !r.bad.length;
        if (lead) lead.innerHTML = r.changed ? edited : first; // đã sửa thì không còn «with the same parameters»
        if (r.bad.length) btn.disabled = true; // sau trình nghe của guard (đăng ký trước): guard mở nút theo mã/env, ở đây khoá lại khi param sai
      };
      m.addEventListener('input', show);
      return read;
    }
    // D-03: số build Jenkins cấp cho lô Rebuild (/viec/<id>.build), hỏi mỗi giây tới BUILD_NO_MS; 0 khi chưa có
    async function buildNo(id, da, svc) {
      const t0 = Date.now();
      while (Date.now() - t0 < BUILD_NO_MS) {
        const v = await call('/viec/' + encodeURIComponent(id), null, da);
        const u = ((v && v.build) || []).find((x) => String(x).includes('/job/' + svc + '/')) || ((v && v.build) || [])[0];
        const m = /\/(\d+)\/?$/.exec(String(u || ''));
        if (m) return +m[1];
        if (!v || v.loi || (v.trang_thai && v.trang_thai !== 'dang_chay')) return 0;
        await new Promise((r) => setTimeout(r, 1000));
      }
      return 0;
    }

    // ── Đọc lại mỗi POLL = 45 giây (FR-180, D-F1): so trạng thái → hàng nháy + toast (tối đa 3); chuột trong bảng thì giữ thứ tự, rời bảng mới xếp lại ──
    async function softRefresh() {
      if (S.mode === 'history') return;
      const paCh = await readPa(paNew).catch(() => false); paNew = false; // AC-373: Refresh (paNew) kiểm lại Jenkins PROD; lượt đọc lại 45 giây chỉ đọc đệm của cầu
      if (S.mode === 'compare') { await refreshAll(); if (paCh && !hover.mx) draw(false); return; }
      const ok = await readEnv(JIG.env, false);
      if (!ok || !host.isConnected || S.mode !== 'builds') return;
      const prev = S.snap;
      const argoGo = argoTrack();
      const changed = d.jobs.filter((j) => { const k = j.key + '#' + j.id; return prev.has(k) ? prev.get(k) !== j.status : [...prev.keys()].some((x) => x.startsWith(j.key + '#')); });
      S.snap = new Map(d.jobs.map((j) => [j.key + '#' + j.id, j.status]));
      changed.forEach((j) => { j.flash = true; });
      changed.slice(0, 3).forEach((j) => { const m = STATUS_TOAST[j.status] || ['changed', 'info']; JIG.toast(`${esc(j.svc)} <span class="mono">#${esc(j.id)}</span> ${j.status === 'failed' ? 'failed at ' + esc(failName(j)) : j.status === 'success' ? m[0] + ' ' + esc(d.env) : m[0]}`, m[1]); });
      if (changed.length > 3) JIG.toast(`${changed.length - 3} more builds changed`, 'info');
      const box = body.querySelector('[data-rows]');
      if (!box || paCh || !!d.err !== !!body.querySelector('.callout.err.jk-err')) return draw(false);
      counts();
      if (!hover.rows && !box.contains(D().activeElement)) { drawRows(false); if (argoGo) argoTick(); return; }
      box.querySelectorAll('.jk-row').forEach((r) => {
        const j = d.jobs.find((x) => x.key === r.getAttribute('data-k')); if (!j) return;
        if (r.querySelector('.jk-ab.pin')) return; // popover image đang ghim: giữ hàng tới khi bỏ ghim
        r.replaceWith(fromHTML(rowHTML(j, 0))); j.flash = false;
      });
      nst(box);
      sonarBar();
      resort = true; // xếp lại một lần khi chuột rời vùng hàng (track)
      if (argoGo) argoTick();
    }
    const poll = JIG.poller(host, POLL, softRefresh, { source: 'Jenkins' }); // FR-180: dừng khi có hộp hay cửa sổ ẩn, ngăn kéo không làm dừng

    // ── So môi trường (FR-185): ma trận service × env, ô tô khi tag khác env bên trái; công tắc Only differences; promote mở drawer Trigger ──
    function drawCompare(anim) {
      if (!d.all) { body.innerHTML = `<div class="card jk-cmp">${Array.from({ length: 6 }, () => '<div class="row" style="grid-template-columns:1.1fr 1fr 1fr 1fr"><div class="skel" style="width:60%"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>').join('')}</div>`; return; }
      const tagOf = (b) => (b ? b.rc || b.sha || '' : '');
      const svcs = Object.entries(d.all).flatMap(([da, t]) => Object.keys(t).map((name) => ({ name, da, t: t[name] || {} }))).filter((s) => !S.q || s.name.includes(S.q.toLowerCase())); // thứ tự service như bảng của cầu (thứ tự job), như prototype theo danh sách service
      const cell = (k, s) => s.t[envs[k]];
      const dif = (k, s) => k > 0 && !!tagOf(cell(k - 1, s)) && tagOf(cell(k, s)) !== tagOf(cell(k - 1, s));
      const rows = svcs.filter((s) => !S.diffOnly || envs.some((_, k) => dif(k, s)));
      const ci = envs.indexOf(d.env), src = ci > 0 ? envs[ci - 1] : null;
      const diff = src ? svcs.filter((s) => dif(ci, s)) : [];
      const stOf = (s, e, b) => (((d.allTt || {})[s.da] || {})[s.name] || {})[e] || (!b ? '' : b.kq === 'BUILDING' ? 'running' : b.kq === 'FAILURE' || b.kq === 'NOT_BUILT' || b.kq === 'ABORTED' ? 'failed' : 'success');
      body.innerHTML = `${errBlock()}<div class="card jk-cmp">
          <div class="card-head"><h3>Compare environments</h3><span class="faint jk-sub">latest build tag per env · highlighted when it differs from the env on its left</span><div style="flex:1"></div>
            <label class="jk-mine"><input type="checkbox" class="switch" data-diff ${S.diffOnly ? 'checked' : ''}>Only differences</label>
            <button class="btn primary" data-promote ${pgOff('build') ? pgAttr('build') : diff.length ? '' : 'disabled'} ${src ? '' : `data-tip="${esc(d.env)} is the first env — nothing to promote from"`}>${icon('play')}${src ? `Trigger ${diff.length} where ${esc(d.env)} differs from ${esc(src)}` : 'Pick a later env to promote'}</button></div>
          <div class="jk-mx" style="--n:${envs.length}">
            <div class="jk-mx-r head"><span>Service</span>${envs.map((e) => `<span class="${e === d.env ? 'cur' : ''}"><span class="env-dot" style="--c:${ENV_C[e] || 'var(--idle)'}"></span>${esc(e)}</span>`).join('')}</div>
            <div class="${anim ? 'stagger' : ''}">${rows.map((s, i) => `<div class="jk-mx-r" style="--i:${i}"><span class="jk-name">${esc(s.name)}${multi() ? ` <span class="faint jk-grp">${esc(daTen(s.da))}</span>` : ''}</span>${envs.map((e, k) => {
        const b = cell(k, s), st = b ? stOf(s, e, b) : '';
        return `<span class="jk-mx-c ${dif(k, s) ? 'dif' : ''} ${e === d.env ? 'cur' : ''}" data-tip="${esc(e)} · ${b ? '#' + esc(b.so) + ' · ' + st : 'no build'}"><span class="dot ${{ running: 'run', waiting: 'warn', failed: 'err', rejected: '', success: 'ok' }[st] || ''}"></span><span class="mono">${esc(tagOf(b) || '—')}</span></span>`;
      }).join('')}</div>`).join('') || `<div class="empty">${icon('check')}All environments run the same tags.</div>`}</div></div></div>`;
      hover.mx = false; track(body.querySelector('.jk-mx'), 'mx');
      body.querySelector('[data-diff]').onchange = (e) => { S.diffOnly = e.target.checked; drawCompare(false); };
      body.querySelector('[data-promote]').onclick = (e) => pgTat(e) || triggerDrawer(diff.map((s) => ({ svc: s.name, da: s.da, tag: tagOf(cell(ci - 1, s)) })), src);
    }

    // ── History (M-J10): Activity log và Trigger batches của 1.22, vẽ bằng card, row, select của prototype ──
    const H = { du_an: '', env: '', repo: '', thao_tac: '' };
    const query = () => new URLSearchParams(Object.entries(H).filter((x) => x[1])).toString();
    function drawHistory() {
      body.innerHTML = `<div class="card jk-hist"><div class="card-head"><h3>Activity log</h3><span class="faint jk-sub" data-nk-dem></span><div class="grow" style="flex:1"></div>
          <button class="btn sm" data-nk-xuat>${icon('download')}Export CSV</button><button class="btn sm" data-nk-moi>${icon('refresh')}Refresh</button></div>
          <p class="faint jk-thieu">Every write Jig made: approvals, triggers, tags, fetches, pushes, saved fields and deleted files. Jig only adds lines and never edits or deletes them. No secret values, tokens or codes.</p>
          <div class="jk-hist-f"><select class="select" data-h="du_an" aria-label="Filter by project"></select><select class="select" data-h="env" aria-label="Filter by environment"></select><select class="select" data-h="repo" aria-label="Filter by repo"></select><select class="select" data-h="thao_tac" aria-label="Filter by action"></select></div>
          <div class="row head jk-hist-g"><span>Time</span><span>Project</span><span>Action</span><span>Env</span><span>Repo</span><span>Target</span><span>Tag or sha</span><span>Gate</span><span>Result</span></div><div data-nk-ds><div class="row"><div class="skel" style="width:60%"></div></div></div></div>
        <div class="card jk-hist"><div class="card-head"><h3>Trigger batches</h3><div class="grow" style="flex:1"></div></div>
          <div class="row head jk-lot-g"><span>Time</span><span>Env</span><span>Repo</span><span>Result</span><span>View</span></div><div data-ls-ds><div class="row"><div class="skel" style="width:60%"></div></div></div></div>`;
      body.querySelectorAll('[data-h]').forEach((s) => { s.onchange = () => { H[s.getAttribute('data-h')] = s.value; readLog(); }; });
      body.querySelector('[data-nk-moi]').onclick = () => { readLog(); readBatches(); };
      body.querySelector('[data-nk-xuat]').onclick = () => { const a = D().createElement('a'); a.href = '/nhat-ky/xuat?' + query(); a.download = ''; D().body.append(a); a.click(); a.remove(); };
      readLog(); readBatches();
    }
    const fill = (s, items, all, v) => { if (s) s.innerHTML = `<option value="">${esc(all)}</option>` + items.map(([g, t]) => `<option value="${esc(g)}" ${g === v ? 'selected' : ''}>${esc(t)}</option>`).join(''); };
    async function readLog() {
      const k = await call('/nhat-ky?' + query());
      const box = body.querySelector('[data-nk-ds]'); if (!box) return;
      if (!k || k.loi) { box.innerHTML = `<div class="callout err jk-err">${icon('alert')}<span>${esc((k && k.loi) || 'Jig could not read the activity log.')}</span></div>`; return; }
      const sel = (n) => body.querySelector(`[data-h="${n}"]`);
      fill(sel('du_an'), (k.du_an || []).map((p) => [p.ma, p.ten]), 'All projects', H.du_an);
      fill(sel('env'), (k.env || []).map((e) => [e, e]), 'All envs', H.env);
      fill(sel('repo'), (k.repo || []).map((r) => [r, r]), 'All repos', H.repo);
      fill(sel('thao_tac'), Object.entries(TT), 'All actions', H.thao_tac);
      const names = Object.fromEntries((k.du_an || []).map((p) => [p.ma, p.ten]));
      body.querySelector('[data-nk-dem]').textContent = `${(k.dong || []).length} of ${k.tong || 0}`;
      box.innerHTML = (k.dong || []).length ? k.dong.map((x) => `<div class="row jk-hist-g"><span class="mono">${esc(x.luc)}</span><span>${esc(names[x.du_an] || x.du_an || '—')}</span><span>${esc(TT[x.thao_tac] || x.thao_tac)}</span><span>${esc(x.env || '—')}</span><span>${esc(x.repo || '—')}</span><span data-tip="${esc(x.doi_tuong)}">${esc(x.doi_tuong || '—')}</span><span class="mono">${esc(x.ref || '—')}</span><span>${esc(x.gate || '—')}</span><span>${esc(KQ[x.ket_qua] || x.ket_qua)}</span></div>`).join('')
        : `<div class="empty">${icon('clock')}<div>No actions yet.</div></div>`;
    }
    async function readBatches() {
      const k = await call('/lich-su');
      const box = body.querySelector('[data-ls-ds]'); if (!box) return;
      if (!Array.isArray(k)) { box.innerHTML = `<div class="callout err jk-err">${icon('alert')}<span>${esc((k && k.loi) || 'Jig could not read trigger batches.')}</span></div>`; return; }
      box.innerHTML = k.length ? k.map((x) => `<div class="row jk-lot-g"><span class="mono">${esc(x.luc)}</span><span>${esc(x.env)}</span><span>${esc((x.repo || []).join(', '))}</span><span>${esc(TT_ST[x.trang_thai] || x.trang_thai)}</span><span><button class="btn sm ghost" data-lo="${esc(x.id)}">${icon('log')}View</button></span></div>`).join('')
        : `<div class="empty">${icon('play')}<div>No trigger batches yet.</div></div>`;
      box.querySelectorAll('[data-lo]').forEach((b) => { b.onclick = () => { const x = k.find((y) => y.id === b.getAttribute('data-lo')); if (x) followBatch(x.id, '', x.env, x.repo || []); }; });
    }

    // ── Khối theo dõi lô (M-J10, M-J11): log của lô, build vừa trigger, báo Mac khi xong (Notify me when a build finishes) ──
    const batchHost = host.querySelector('[data-batch]');
    let batchTimer = 0;
    function followBatch(id, da, env, repos) {
      clearTimeout(batchTimer);
      batchHost.innerHTML = `<div class="card jk-batch" data-lo-id="${esc(id)}"><div class="card-head"><h3>Builds</h3><span class="badge"><span class="env-dot" style="--c:${ENV_C[env] || 'var(--idle)'}"></span>${esc(env)}</span><span class="faint jk-sub" data-lo-tt>running</span><div class="grow" style="flex:1"></div>
          <label class="jk-mine"><input type="checkbox" class="switch" data-notify ${notifyOn() ? 'checked' : ''}>Notify me when a build finishes</label><button class="btn ghost icon sm" data-lo-dong aria-label="Close">${icon('x')}</button></div>
        <div class="jk-batch-b" data-lo-b><span class="faint">${esc(repos.join(', '))}</span></div><pre class="log jk-batch-log" data-lo-log></pre></div>`;
      batchHost.querySelector('[data-notify]').onchange = (e) => { try { W.localStorage.setItem('tb-bao', e.target.checked ? '1' : '0'); } catch { /* kho bị chặn */ } };
      batchHost.querySelector('[data-lo-dong]').onclick = () => { clearTimeout(batchTimer); batchHost.innerHTML = ''; tracked = []; };
      const tick = async () => {
        if (!host.isConnected) return; // màn đã dựng lại hay rời trang: thôi hỏi lô
        const v = await call('/viec/' + encodeURIComponent(id), null, da);
        const card = batchHost.querySelector(`[data-lo-id="${cssEsc(id)}"]`); if (!card || !host.isConnected) return;
        if (!v || v.loi) { card.querySelector('[data-lo-tt]').textContent = (v && v.loi) || 'Jig cannot be reached.'; batchTimer = setTimeout(tick, 5000); return; }
        const pre = card.querySelector('[data-lo-log]'); pre.innerHTML = String(v.log || '').split('\n').map(logLine).join('\n'); pre.scrollTop = pre.scrollHeight;
        card.querySelector('[data-lo-tt]').textContent = TT_ST[v.trang_thai] || v.trang_thai;
        tracked = (v.build || []).slice();
        card.querySelector('[data-lo-b]').innerHTML = (v.build || []).length ? v.build.map((u) => `<a class="row" href="${esc(u)}" target="_blank" rel="noopener">${icon('external')}<span class="mono">${esc(u)}</span></a>`).join('') : `<span class="faint">${esc(repos.join(', '))}</span>`;
        if (v.trang_thai === 'dang_chay') { batchTimer = setTimeout(tick, 3000); return; }
        tracked = [];
        if (card.querySelector('[data-notify]').checked) notifyMac(`Trigger batch on ${v.env || env}: ${TT_ST[v.trang_thai] || v.trang_thai}`, v.trang_thai === 'xong' ? 'Finished.' : 'Open Jig to see the log.');
        poll.now();
      };
      tick();
    }
    window.jigBuildDo = () => tracked.slice(); // shell theo tiếp các build này khi cửa sổ rời Project (FR-134); nợ 1.22 có sẵn, không thêm tên mới

    // ── Trigger theo kế hoạch (FR-185): chọn service và tag → kiểm gate → gõ env + mã → trigger. /ke-hoach, /chay của 1.22 ──
    function triggerDrawer(pre = [], from = null) {
      const env = d.env, noRef = !APPROVAL.has(env); // SIT: HEAD main, không gate (M-J4)
      const da = multi() ? (pre[0] && pre[0].da) || P.list[0] : '';
      const table = () => (d.all && d.all[da]) || {};
      const tagOf = (b) => (b ? b.rc || b.sha || '' : '');
      const svcs = [...new Set([...Object.keys(table()), ...d.jobs.filter((j) => j.da === da).map((j) => j.svc), ...(d.thieu[da] || [])])].sort();
      const picked = new Map(pre.map((p) => [p.svc, p.tag]));
      const tagsOf = (s) => [...new Set(envs.map((e) => tagOf((table()[s] || {})[e])).filter(Boolean))];
      // FR-223 (AC-342): tag GitLab qua /tags?repo= của màn Git (mới nhất trước), tag đang chạy trên env kèm ghi chú env, «Other ref…» gõ tay
      const gl = new Map(), chosen = new Map(); let glErr = '';
      const onSrc = (s, t) => (SRC[env] && tagOf((table()[s] || {})[SRC[env]]) === t ? [SRC[env]] : []);
      const listOf = (s) => [...new Set([...(gl.get(s) || []), ...tagsOf(s)])];
      const srcTag = (s) => (env === 'UAT' ? (gl.get(s) || [])[0] || '' : SRC[env] ? tagOf((table()[s] || {})[SRC[env]]) : ''); // UAT build RC tag mới: tag GitLab mới nhất
      const defOf = (s) => picked.get(s) || chosen.get(s) || srcTag(s) || listOf(s)[0] || '';
      const optsOf = (s) => { const v = defOf(s), l = listOf(s), all = v && !l.includes(v) ? [v, ...l] : l; const on = (t) => onSrc(s, t);
        return (all.length ? all.map((t) => `<option value="${esc(t)}" ${t === v ? 'selected' : ''}>${esc(t)}${on(t).length ? ' · on ' + esc(on(t).join(', ')) : ''}</option>`).join('') : '<option value="">No tag on any env</option>') + '<option value="__ref">Other ref…</option>'; };
      const glNote = () => { const n = dr.el.querySelector('[data-tgl]'); if (n) n.innerHTML = glErr ? `<div class="callout err jk-tgl">${icon('alert')}<span>Could not read tags from GitLab (${esc(glErr)}). Showing the tags running on the envs.</span></div>` : ''; };
      const readTags = async () => {
        if (noRef) return;
        const q = svcs.slice(); const one = async () => { for (let s; (s = q.shift());) {
          const k = await call('/tags?repo=' + encodeURIComponent(s), null, da);
          if (k && Array.isArray(k.tag)) gl.set(s, k.tag.map((t) => t.ten).filter(Boolean)); else glErr = glErr || (k && k.loi) || 'Jig cannot be reached.';
          if (!dr.el.isConnected) return;
          const sel = dr.el.querySelector(`.jk-trow[data-svc="${cssEsc(s)}"] select.jk-tsel`); if (sel) sel.innerHTML = optsOf(s);
        } };
        await Promise.all([one(), one(), one(), one()]);
        if (dr.el.isConnected) { glNote(); if (dr.el.querySelector('[data-tn]')) dr.el.onchange && dr.el.onchange({ target: dr.el }); }
      };
      const curOf = (s) => { const j = d.jobs.find((x) => x.svc === s && x.da === da); return j ? j.tag : '—'; };
      const dr = JIG.drawer({ title: `Trigger builds on <span class="jk-envname" style="--c:${ENV_C[env] || 'var(--idle)'}">${esc(env)}</span>`, sub: from ? `Promote the tags running on ${esc(from)}` : 'Pick services and tags. Nothing is sent to Jenkins until you confirm.', width: 760 });
      let params = '';
      // AC-605: ô của service không có quyền Build ở Jenkins PROD tắt (bỏ khỏi lựa chọn), lý do là chữ dưới tên; chưa đọc được thì bật kèm
      // «Permission not checked». Chỉ luật theo mục: nguồn chưa sẵn sàng đã tắt nút Check gate kèm callout jk-pg-dr. Vẽ lại tại chỗ khi quyền đổi (onPa).
      const trowGate = () => dr.el.querySelectorAll('.jk-trow').forEach((r) => {
        const s = r.getAttribute('data-svc'), c = r.querySelector('.check'), w = r.querySelector('[data-tw]'), g = pgJob(da, s, 'build'), id = pwId(da, s, 'build').replace('jk-pw-', 'jk-pt-');
        const off = !!g && !g.on && g.of === 'item', unk = !!g && g.tt === 'chua_ro';
        c.disabled = off; if (off) c.checked = false;
        pgSet(c, off, id); if (unk) c.setAttribute('aria-describedby', id);
        r.classList.toggle('jk-toff', off);
        if (w) w.innerHTML = off || unk ? `<small class="pg-why${unk ? ' pg-chua' : ''}" id="${id}">${unk ? 'Permission not checked' : esc(g.why)}</small>` : '';
      });
      const step1 = () => {
        dr.el.innerHTML = `<div class="toolbar"><label class="search">${icon('search')}<input class="input" data-tq placeholder="Filter services"></label><div class="grow"></div><button class="btn sm ghost" data-tall>Select all</button><button class="btn sm ghost" data-tnone>Clear</button></div>
            <div class="card jk-tl">${svcs.map((s) => `<label class="row jk-trow ${picked.has(s) ? 'sel' : ''}" data-svc="${esc(s)}"><input type="checkbox" class="check" ${picked.has(s) ? 'checked' : ''}><span class="jk-name">${esc(s)}<span data-tw></span></span><span class="faint">now <span class="mono">${esc(curOf(s))}</span></span>${!noRef && chosen.has(s) && !listOf(s).includes(chosen.get(s)) ? `<input class="input jk-tsel" data-tref value="${esc(chosen.get(s))}" placeholder="Tag, branch or sha" spellcheck="false" autocomplete="off">` : `<select class="select jk-tsel" ${noRef ? 'disabled title="SIT always builds HEAD main and takes no ref."' : ''}>${noRef ? '<option value="">HEAD main</option>' : optsOf(s)}</select>`}</label>`).join('')}</div><div data-tgl></div>
            <details class="jk-adv" ${params ? 'open' : ''}><summary>Advanced: set params instead of the gate</summary><label>One KEY=value per line. Only IMAGE_TAG, RC_TAG, GIT_TAG, SHORT_COMMIT. Values must be ones the gate checked<textarea class="input" data-tparam spellcheck="false">${esc(params)}</textarea></label></details>
            <div data-pgdr>${drNote()}</div><div class="jk-tfoot"><span class="muted" data-tn></span><label class="jk-mine"><input type="checkbox" class="switch" data-tnotify ${notifyOn() ? 'checked' : ''}>Notify me when a build finishes</label><div class="grow"></div><button class="btn primary" data-plan>${icon('shield')}Check gate and build plan</button></div>`;
        const sync = () => {
          dr.el.querySelectorAll('.jk-trow').forEach((r) => { const on = r.querySelector('.check').checked && !r.querySelector('.check').disabled; r.classList.toggle('sel', on); if (on) picked.set(r.getAttribute('data-svc'), r.querySelector('.jk-tsel').value.trim()); else picked.delete(r.getAttribute('data-svc')); });
          dr.el.querySelector('[data-tn]').textContent = `${picked.size} selected`;
          const b = dr.el.querySelector('[data-plan]'), off = pgOff('build'); b.disabled = off || !picked.size || picked.size > REPO_MAX;
          b.title = !picked.size ? 'Select at least one service.' : picked.size > REPO_MAX ? `Select at most ${REPO_MAX} services.` : '';
          pgSet(b, off, 'jk-pg-dr'); // AC-373: thêm điều kiện, không đè title của chọn service
        };
        dr.el.onchange = (e) => {
          const t = e.target, row = t.closest ? t.closest('.jk-trow') : null;
          if (t.matches && t.matches('[data-tnotify]')) { try { W.localStorage.setItem('tb-bao', t.checked ? '1' : '0'); } catch { /* kho bị chặn */ } return; }
          if (t.matches && t.matches('select.jk-tsel') && t.value === '__ref') { // Other ref…: đổi ô thành input gõ tay
            const i = fromHTML('<input class="input jk-tsel" data-tref placeholder="Tag, branch or sha" spellcheck="false" autocomplete="off">'); t.replaceWith(i); i.focus?.();
          }
          if (row && t.matches('.jk-tsel')) chosen.set(row.getAttribute('data-svc'), t.value === '__ref' ? '' : t.value.trim());
          sync();
        };
        dr.el.oninput = (e) => { if (e.target.matches && e.target.matches('[data-tref]')) { chosen.set(e.target.closest('.jk-trow').getAttribute('data-svc'), e.target.value.trim()); sync(); } };
        trowGate(); sync(); glNote();
        dr.el.querySelector('[data-tq]').oninput = (e) => dr.el.querySelectorAll('.jk-trow').forEach((r) => { r.hidden = !r.getAttribute('data-svc').includes(e.target.value.toLowerCase()); });
        dr.el.querySelector('[data-tall]').onclick = () => { dr.el.querySelectorAll('.jk-trow').forEach((r) => { if (!r.hidden && !r.querySelector('.check').disabled) r.querySelector('.check').checked = true; }); sync(); };
        dr.el.querySelector('[data-tnone]').onclick = () => { dr.el.querySelectorAll('.jk-trow .check').forEach((c) => { c.checked = false; }); sync(); };
        dr.el.querySelector('[data-tparam]').oninput = (e) => { params = e.target.value; };
        dr.el.querySelector('[data-plan]').onclick = () => { if (!pgOff('build')) step2(); };
        onPa = () => { const n = dr.el.isConnected && dr.el.querySelector('[data-pgdr]'); if (!n) return; n.innerHTML = drNote(); trowGate(); sync(); };
      };
      const step2 = async () => {
        dr.el.onchange = null; dr.el.oninput = null; onPa = null;
        dr.el.innerHTML = `<div class="jk-checking"><span class="spin"></span>Checking gate for ${picked.size} service${picked.size > 1 ? 's' : ''} against GitLab…</div>${'<div class="skel" style="height:34px;margin:8px 0"></div>'.repeat(Math.min(picked.size, 5))}`;
        const specs = [...picked].map(([s, t]) => (noRef || !t ? s : `${s}:${t}`));
        const k = await busyCall('Jig is checking the gate', '/ke-hoach', { env, repo: specs, param: params.split('\n').map((x) => x.trim()).filter(Boolean) }, da);
        if (!dr.el.isConnected) return;
        if (!k || k.loi || k.chan) {
          dr.el.innerHTML = `<div class="callout err">${icon('alert')}<span>${esc((k && (k.loi || k.ly_do)) || 'Jig cannot be reached.')}</span></div>${k && k.log ? `<pre class="log jk-tlog">${String(k.log).split('\n').map(logLine).join('\n')}</pre>` : ''}<div class="jk-tfoot"><div class="grow"></div><button class="btn ghost" data-back>Back</button></div>`;
          dr.el.querySelector('[data-back]').onclick = step1; return;
        }
        const plan = (k.muc || []).map((m) => ({ svc: m.ten, param: (m.params || []).join(' ') || '—', warn: m.trung ? `Tag already on ${env} — rebuilds the same image` : '' }));
        const codeOpt = await codeMode();
        dr.el.innerHTML = `<div class="callout info">${icon('info')}<span>${noRef ? 'SIT has no gate: building HEAD main.' : `Gate passed for ${plan.length}.`} Review the plan, then type the env name and your code.</span></div>
            ${k.co_ma === false ? `<div class="callout err">${icon('alert')}<span>No confirmation code set, so nothing can be triggered. Open Setup to set one.</span></div>` : ''}
            <div class="card jk-plan"><div class="row head" style="grid-template-columns:1.2fr 1.6fr 1.4fr"><span>Repo</span><span>Param</span><span>Warnings</span></div>${plan.map((p) => `<div class="row" style="grid-template-columns:1.2fr 1.6fr 1.4fr"><span class="jk-name">${esc(p.svc)}</span><code>${esc(p.param)}</code><span class="${p.warn ? 'jk-w' : 'faint'}">${p.warn ? icon('alert') + esc(p.warn) : '—'}</span></div>`).join('')}</div>
            ${env === 'PROD' ? `<div class="callout err jk-prod">${icon('alert')}<span><b>PRODUCTION</b> · Jenkins PROD</span></div>` : ''}
            <div class="jk-tconf"><div class="field"><label>Environment name</label><input class="input" data-e placeholder="${esc(env)}" autocomplete="off" spellcheck="false"></div><div class="field"><label>Confirmation code</label><input class="input" type="password" data-c autocomplete="off"></div>
              <button class="btn ghost" data-back>Back</button><button class="btn danger" data-go disabled>${icon('play')}Trigger ${plan.length}</button></div><div data-terr></div>`;
        const e = dr.el.querySelector('[data-e]'), c = dr.el.querySelector('[data-c]'), go = dr.el.querySelector('[data-go]');
        const v = () => { go.disabled = pgOff('build') || !(e.value.trim() === env && (codeOpt === 'optional' || c.value.length > 0) && k.co_ma !== false); }; // gõ đúng tên env như prototype và guard
        e.oninput = v; c.oninput = v; setTimeout(() => e.focus(), 50);
        c.onkeydown = (ev) => { if (ev.key === 'Enter' && !go.disabled) go.click(); };
        dr.el.querySelector('[data-back]').onclick = step1;
        go.onclick = async () => {
          if (pgOff('build')) return;
          go.disabled = true; go.innerHTML = '<span class="spin"></span>Triggering…';
          const r = await busyCall('A trigger batch is being sent', '/chay', { ma: k.ma, xac_nhan: e.value.trim(), ma_xn: c.value }, da);
          if (!r || r.loi) {
            dr.el.querySelector('[data-terr]').innerHTML = `<div class="callout err jk-prod">${icon('alert')}<span>${esc((r && r.loi) || 'Jig cannot be reached.')}</span></div>`;
            go.innerHTML = `${icon('play')}Trigger ${plan.length}`;
            if (r && r.giu) { c.value = ''; c.focus(); v(); }
            return;
          }
          wantNew = true;
          dr.close(); S.filter = 'all'; S.sort = { k: 'at', dir: -1 };
          if (S.mode !== 'builds') setMode('builds');
          draw(false); JIG.toast(`Triggered ${plan.length} build${plan.length > 1 ? 's' : ''} on ${esc(env)}`);
          if (r.viec) followBatch(r.viec, da, env, plan.map((p) => p.svc));
        };
      };
      if (!d.all) refreshAll().then(() => { if (dr.el.isConnected && dr.el.querySelector('.jk-tl')) step1(); });
      step1(); readTags();
    }

    // ── Phím của bảng (FR-55 của 1.22): ↑↓ đi giữa các hàng, Enter mở log, s đổi cách xếp (Service ↔ Triggered) ──
    const keys = (k) => {
      if (S.mode !== 'builds' || [...D().querySelectorAll('.backdrop, .drawer-wrap')].some((x) => !x.classList.contains('out'))) return false;
      const rows = [...body.querySelectorAll('.jk-row')]; if (!rows.length) return false;
      const cur = D().activeElement && D().activeElement.closest ? D().activeElement.closest('.jk-row') : null;
      if (k === 'down' || k === 'up') { const i = rows.indexOf(cur); const n = rows[Math.max(0, Math.min(rows.length - 1, i < 0 ? 0 : i + (k === 'down' ? 1 : -1)))]; n.focus(); n.scrollIntoView?.({ block: 'nearest' }); return true; }
      if (k === 'open' && cur) { // như 1.22: Enter trên build hỏng mở Why?, build khác mở log
        const j = d.jobs.find((x) => x.key === cur.getAttribute('data-k')); if (!j) return true;
        if (j.status === 'failed') { if (S.open.has(j.key)) S.open.delete(j.key); else { S.open.add(j.key); loadWhy(j); } drawRows(false); body.querySelector(`.jk-row[data-k="${cssEsc(j.key)}"]`)?.focus(); } else logDrawer(j);
        return true;
      }
      if (k === 'sort') { S.sort = S.sort.k === 'svc' ? { k: 'at', dir: -1 } : { k: 'svc', dir: 1 }; JIG.store.set('jk-sort', S.sort); draw(false); return true; }
      return false;
    };
    D().addEventListener('keydown', (e) => {
      if (!host.isConnected || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target; if (t && /^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(t.tagName || '') && !(t.classList && t.classList.contains('jk-row'))) return;
      const k = { ArrowDown: 'down', ArrowUp: 'up', Enter: 'open', s: 'sort' }[e.key];
      if (k && keys(k)) e.preventDefault();
    });
    API.keys = keys;

    // «x min ago», «Waiting … min» làm mới mỗi 30 giây; đồng hồ m:ss của build đang chạy mỗi giây
    const agoT = setInterval(() => { if (!host.isConnected) { clearInterval(agoT); return; } d.jobs.forEach((j) => { const a = body.querySelector(`[data-ago="${cssEsc(j.key)}"]`); if (a) a.textContent = JIG.ago((Date.now() - j.at) / 60000); }); }, AGO_MS);
    const argoT = setInterval(() => { if (!host.isConnected) { clearInterval(argoT); return; } argoTick(); }, ARGO_MS);
    const clock = setInterval(() => { if (!host.isConnected) { clearInterval(clock); return; } d.jobs.forEach((j) => { if (j.status !== 'running') return; const t = body.querySelector(`[data-el="${cssEsc(j.key)}"]`); if (t) t.textContent = mmss(elapsed(j)); }); }, 1000);

    call('/cai-dat/trang-thai').then((k) => {
      if (!k || !Array.isArray(k.du_an_ds)) return;
      k.du_an_ds.forEach((p) => { P.names[p.ma] = p.ten; });
      const s = host.querySelector('.page-head p'); if (s) s.textContent = `${multi() ? (ctx.ws && ctx.ws.ten) || daTen(P.list[0]) : daTen(P.list[0])} · builds of the environment you pick`;
      if (multi()) { d.jobs.forEach((j) => { j.daTen = daTen(j.da); }); if (S.mode === 'builds' && d.loaded) draw(false); }
    });
    readMe().then(() => { if (S.mode === 'builds' && d.loaded) draw(false); });
    load(true);
    if (S.mode === 'compare') refreshAll();
  },
});

// API của màn cho test và cho shell (không thêm tên toàn cục nào khác JIG.jenkins; jigBuildDo là nợ 1.22 có sẵn). keys(k) do render đặt.
// V2-JK J7 (Frost như zip): logo Sonar trên thanh SonarQube, Helm trên nút Retrigger Helm theo theme (brandTheo); đổi theme lúc chạy thì thay tại chỗ, không dựng lại bảng.
// Midnight ra đúng chuỗi brand() cũ nên DOM đo 1:1 không đổi.
window.addEventListener?.('jig-theme', () => {
  const ST_OF = { Running: 'running', Waiting: 'waiting', Failed: 'failed', Rejected: 'rejected', Success: 'success' };
  document.querySelectorAll('.jk-stc>[aria-label]').forEach((x) => { const st = ST_OF[x.getAttribute('aria-label')]; if (st && x.parentNode) x.parentNode.innerHTML = stIconOf(st); });
  document.querySelectorAll('.jk-wb').forEach((b) => { b.innerHTML = `${icon(frost() ? 'clock' : 'hourglass')}Waiting approval`; });
  document.querySelectorAll('.jk-sonarbar').forEach((b) => { if (b.firstElementChild) b.firstElementChild.outerHTML = String(brandTheo('sonarqube', 16)); });
  document.querySelectorAll('.jk-fix[data-a="helm"]').forEach((b) => { if (b.firstElementChild) b.firstElementChild.outerHTML = String(brandTheo('helm', 10, { tile: true })); });
});
Object.assign(API, { adapt, note, stIcon, mmss, question, canReplay, tagHit, podRoles, argoLive, argoCell, POLL, AGO_MS, LOG_MS, ARGO_MS, ARGO_MAX_MS });

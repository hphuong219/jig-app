// Màn Secrets (AWS Secrets Manager), PRD Jig Midnight §4.6 (FR-200 đến FR-204). Khung render chép prototype/screens/secret.js (Phụ lục A):
// cùng thứ tự vùng, tên lớp, data-*, nhãn, hằng; MOCK và JIG.sleep thay bằng lời gọi cầu (L3). Value đọc từ tệp đã fetch và hiện thẳng (M-SM12): ai
// fetch được là có quyền xem. Ghi và Fetch ở PROD đi qua JIG.prodGate theo C-PROD-1 của AWS PROD (AC-382, FR-238: /sm/prod, không phiên PROD).
// Ngăn kéo Fill secrets dựng bằng component Midnight (D-23).
// Lệch prototype chỉ theo §9: M-SM1 (thật, đếm lùi), M-SM5 (env của profile từ Setup), M-SM6, M-SM7, M-SM8, M-SM11, M-SM12 (value hiện thẳng), M-SM13 (Add missing có value), M-SM14 (tên repo, env có secret), M-SM15 (bộ chọn env chung, FR-222).
import { JIG, html, icon, brandTheo, esc, raw } from '/ui/jig.js';

const H = 60; // phút

// ── Hằng và hàm chung của prototype ──
const kindOf = (k) => (/URL|DSN|ORIGINS|BROKERS/.test(k) ? 'URL' : /MS$|PORT/.test(k) ? 'number' : /KEY|SECRET|PASSWORD/.test(k) ? 'secret' : /FLAGS/.test(k) ? 'JSON' : 'text');
// FR-228: left null = phiên dùng được mà không biết hạn (sts rc=0, hay CLI tự làm mới token): «Signed in» không kèm số, không đếm lùi
const leftLabel = (m) => (m == null ? '' : m >= H ? `${Math.floor(m / H)}h ${m % H}m left` : `${m}m left`);
const validFor = (m) => (m == null ? '' : m >= H ? `${Math.floor(m / H)}h${m % H ? ` ${m % H}m` : ''}` : `${m}m`);
const sess = (p) => (p.status === 'ok' ? ['ok', 'Signed in', leftLabel(p.left)] : p.status === 'expired' ? ['warn', 'Session expired', 'Sign in again'] : ['err', 'Not signed in', 'Sign in to read secrets']);
const cloudUp = raw(String(icon('upload')).replace(/<path.*\/>/, '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/><path d="M12 13v8M8 17l4-4 4 4"/>')); // Push: đám mây mũi tên lên, chưa có trong LINE của ui/jig.js; khung, nét, màu là của icon()
const envDot = (e) => `<span class="env-dot" style="--c:${JIG.ENV_C[e] || 'var(--idle)'}"></span>`;
const leaf = (n) => n.split('/').pop(); // sit/saas/agentic/eaw-notification → eaw-notification (M-SM14)
const ago = (m) => (m == null ? '—' : JIG.ago(m));
const errCard = (msg, retry) => `<div class="callout err sm-err">${icon('alert')}<span>${esc(msg)}</span>${retry ? `<button class="btn sm" data-retry>${icon('refresh')}Retry</button>` : ''}</div>`;

// ── Trạng thái của trang (như prototype: giữ qua đổi tab, mất khi tải lại) ──
let ui = { tab: 'list', q: '', open: {} };
let W = { ten: '', tag: '', du_an: '' }, ENVS = [], PROFILES = [], CO_SETUP = false, CMP_OFF = false, DANG_DO = false, LOI_DO = {};
const wsKey = () => JIG.ws().ma || W.du_an || 'all';
let SCR = null; // phần tử của màn (render)
// AC-701 (FR-316): mở màn có profile đã nhớ của workspace (sm-prof-<ws>) thì /sm/ds chạy song song với /sm/profile. Chỉ load() đầu tiên dùng,
// khi profile đó vẫn là profile đang chọn, workspace chưa đổi và phiên ok (E-S11, E-0.9); mọi ca khác bỏ và đọc lại như cũ. Thiếu JIG.ws().ma: không gọi sớm (E-S9).
let PRE = null;
// Frost (V2-SM): logo AWS trong màn dựng theo theme (brandTheo: Frost icon nét đơn sắc, Midnight đúng brand() cũ). Đổi theme lúc chạy: vẽ lại tại chỗ, không dựng lại màn
let themeOn = false;
const relogo = () => {
  if (!SCR) return;
  SCR.querySelectorAll('.sm-awstile').forEach((x) => { x.innerHTML = String(brandTheo('amazonaws', 22)); });
  SCR.querySelectorAll('.sm-signin-art > svg').forEach((x) => { const t = document.createElement('template'); t.innerHTML = String(brandTheo('amazonaws', 40)); x.replaceWith(t.content.firstChild); });
};

// ── AC-382 (FR-238): C-PROD-1 của AWS PROD (cầu /sm/prod, cau/prod_access). Mở màn có PROD thì kiểm lại (moi: cầu hỏi sts); dang_kiem thì hỏi lại
// mỗi 1,5 giây. Fetch PROD, Push PROD, Save and push PROD dùng JIG.prodBtn/prodGate; lý do là chữ thấy được (prodNote), không chỉ title.
let PRODA = null;
const hasProd = () => ENVS.includes('PROD');
const prodOk = (E) => E !== 'PROD' || JIG.prodGate(PRODA, undefined, 'write').on;
const prodNote = () => JIG.prodNote(PRODA, { retry: () => readProd(true) });
function setProd(r) {
  if (!r || typeof r !== 'object') return;
  PRODA = r;
  clearTimeout(ui.pgT);
  if (r.trang_thai === 'dang_kiem') ui.pgT = setTimeout(() => { if (SCR && SCR.isConnected) readProd(false); }, 1500);
  if (ui.onProd) ui.onProd();
}
async function readProd(fresh = false) {
  try { const k = await JIG.get('/sm/prod' + (fresh ? '?moi=1' : '')); if (k && k.prod) setProd(k.prod); } catch { /* cầu không trả lời: giữ trạng thái cũ */ }
}
// Nút ghi theo env: PROD thì JIG.prodBtn (tắt kèm lý do khi AWS PROD chưa sẵn sàng), env khác là nút thường cùng thuộc tính
function envBtn(E, { label, icon: ic, kind = '', attrs = {} }) {
  if (E === 'PROD') return String(JIG.prodBtn({ label, icon: ic, kind, act: 'write', src: PRODA, attrs }));
  const at = Object.entries(attrs).map(([k, v]) => ` ${esc(k)}${v === true || v === '' ? '' : `="${esc(v)}"`}`).join('');
  return `<button class="btn${kind ? ' ' + kind : ''}"${at}>${ic === cloudUp ? ic : ic ? icon(ic) : ''}${esc(label)}</button>`;
}

// AC-383 (FR-238, C-PROD-2 theo secret): cầu gắn `quyen` {doc, ghi, ly_do_doc, ly_do_ghi} vào hàng PROD. doc=false: AWS từ chối đọc (Fetch tắt);
// ghi=false: role không ghi được (Push bỏ tích, ô tắt); null: chưa biết («Permission not checked», vẫn bật). Lý do là chữ trong DOM, không chỉ title.
// AC-632: mọi env — hàng env thấp cũng có quyen.doc (ghi null); hàng chưa có quyen thì đọc doc của list.
const noRead = (s) => !!s && (s.quyen ? s.quyen.doc === false : s.doc === false);
const whyRead = (s) => (s && s.quyen && s.quyen.ly_do_doc) || 'Your role cannot read this secret.';
const noWrite = (c) => !!(c && c.quyen && c.quyen.ghi === false);
const qNote = (t, kind = 'err') => `<span class="sm-qnote ${kind}" data-qnote>${icon(kind === 'err' ? 'lock' : 'alert')}${esc(t)}</span>`;

// D-76: cầu còn dò account của env (dang_do) thì đọc lại sau 4 giây, tới khi dò xong. S4: chỉ vẽ lại câu báo lỗi dò và thẻ profile
// (ui.onProfiles của tab Secrets), không dựng lại cả màn: dựng lại huỷ luồng Sign in đang chạy, mất focus, cuộn và ngăn kéo đang mở.
function watchDo() {
  clearTimeout(ui.doT);
  if (!DANG_DO) return;
  ui.doT = setTimeout(async () => {
    if (!SCR || !SCR.isConnected) return;
    try { await readProfiles(); } catch { /* cầu không trả lời: thử lại ở lượt sau */ }
    if (!SCR.isConnected) return;
    drawLocErr(SCR);
    if (ui.onProfiles) ui.onProfiles();
    watchDo();
  }, 4000);
}

async function readProfiles(fresh = false) {
  const k = await JIG.get('/sm/profile' + (fresh ? '?moi=1' : '')); // moi: cầu bỏ đệm 10 phút của `locate` và dò lại
  if (k.loi) throw new Error(k.loi);
  W = k.ws || W; ENVS = k.envs || []; PROFILES = k.profile || []; CO_SETUP = !!k.co_setup; CMP_OFF = k.doi_chieu === false;
  DANG_DO = !!k.dang_do; // D-76: cầu còn đang dò (locate) account của env
  LOI_DO = k.loi_do && typeof k.loi_do === 'object' ? k.loi_do : {}; // D-76 S3: {ENV: câu} khi `locate` không chạy tới kết luận
  return k;
}

// D-76 S3: dò account của env hỏng (thiếu skill, timeout, chưa cài boto3) thì nói rõ env nào, thay vì chỉ thấy bớt env
function drawLocErr(el) {
  const box = el.querySelector('[data-locerr]'), e = Object.entries(LOI_DO);
  if (!box) return;
  box.innerHTML = e.length ? `<div class="callout sm-locerr" role="status">${icon('alert')}<div class="sm-locerr-b">${e.map(([env, m]) => `<div>Could not check which AWS account holds <b>${esc(env)}</b>: ${esc(m)}</div>`).join('')}<div class="faint">Until a check works, environments come from profile names only.</div></div><button class="btn sm" data-relocate>${icon('refresh')}Check again</button></div>` : '';
  const b = box.querySelector('[data-relocate]');
  if (b) b.onclick = async () => { b.disabled = true; try { await readProfiles(true); } catch { /* giữ ảnh cũ */ } JIG.screens.secret.render(el); };
}

JIG.screen('secret', {
  async render(el) {
    el.className = 'sm'; SCR = el;
    if (!themeOn) { themeOn = true; window.addEventListener('jig-theme', relogo); }
    // Jenkins «View in Secrets» (1.22, L5): sessionStorage jig-secret-o = {service, env, du_an} mở Config matrix đúng ô, rồi xoá khoá
    try { const o = JSON.parse(sessionStorage.getItem('jig-secret-o') || 'null'); if (o && o.service && o.env && (!o.du_an || !window.JIG_DU_AN || o.du_an === window.JIG_DU_AN)) { sessionStorage.removeItem('jig-secret-o'); ui.tab = 'matrix'; ui.cell = { s: String(o.service), e: String(o.env).toUpperCase() }; } } catch { /* kho bị chặn */ }
    PRE = null;
    const ma0 = JIG.ws().ma, pid0 = ma0 && ui.tab === 'list' ? JIG.store.get('sm-prof-' + ma0) : '';
    if (pid0) PRE = { ws: ma0, id: pid0, p: JIG.get('/sm/ds?profile=' + encodeURIComponent(pid0)).catch(() => null) };
    try { await readProfiles(); } catch (e) { el.innerHTML = errCard(String(e.message || e), true); el.querySelector('[data-retry]').onclick = () => JIG.screens.secret.render(el); return; }
    watchDo(); // D-76: dò xong thì vẽ lại với đủ env (profile của SIT/PT/UAT có thể chỉ hiện sau lần dò đầu)
    ui.onProd = null;
    if (hasProd()) readProd(true); // AC-382: mở màn có PROD thì kiểm AWS PROD (sts); không chờ, nút PROD «Checking access…» tới khi có kết quả
    el.innerHTML = JIG.pageHead({ brandName: 'amazonaws', title: 'Secrets', sub: `AWS Secrets Manager · project tag <code>project=${esc(W.tag)}</code>`, actions: `<button class="btn ghost sm-aws" data-act="console">${icon('external')}AWS console</button>` }) + '<div data-tabs></div><div data-locerr></div><div data-body></div>';
    el.querySelector('[data-act=console]').onclick = openConsole;
    const body = el.querySelector('[data-body]');
    if (JIG.frameEnv) JIG.frameEnv(() => envNow()); // FR-171, M-SM9: viền PROD theo env đang lọc ở tab Secrets hay ngăn kéo Keys, Fill; tab khác không có env
    const draw = () => { envNow = () => ''; ui.onProd = null; ({ list: drawList, env: drawCompare, matrix: drawMatrix })[ui.tab](body); JIG.frameEnv && JIG.frameEnv(); };
    const tabs = JIG.tabs([
      { id: 'list', label: 'Secrets', icon: icon('key', 'sm-ti') }, { id: 'env', label: 'Compare envs', icon: icon('share', 'sm-ti') },
      { id: 'matrix', label: 'Config matrix', icon: icon('activity', 'sm-ti') },
    ], { active: ui.tab, onChange: (id) => { ui.tab = id; draw(); } });
    el.querySelector('[data-tabs]').append(tabs.el);
    drawLocErr(el);
    JIG.secret.go = (id) => tabs.select(id);
    draw();
  },
  busy() { const n = unsavedAll(); return n ? `${plural(n, 'unsaved field', 'unsaved fields')} in Secrets` : ''; }, // shell hỏi trước khi rời màn khi Fill còn giá trị chưa lưu (1.22)
});

// M-SM11: mở console Secrets Manager của account, region của profile đang chọn (trình duyệt của Mac qua shell)
function openConsole() {
  const p = PROFILES.find((x) => x.id === JIG.store.get('sm-prof-' + wsKey())) || PROFILES.find((x) => x.status === 'ok') || PROFILES[0];
  const region = (p && p.region) || 'ap-southeast-1';
  const url = `https://${region}.console.aws.amazon.com/secretsmanager/listsecrets?region=${region}`;
  const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.click(); // app Mac mở liên kết _blank bằng trình duyệt
  JIG.toast(`Opening the Secrets Manager console for <b>${esc(p ? p.id : region)}</b>`, 'info');
}

// ══ FR-222 (AC-339, M-SM15): MỘT bộ chọn env chung cho hai tab Secrets, Config matrix (AC-340) ══
// '' là All (mặc định). Nhớ theo Project bằng JIG.store (khoá jig-m-sm-env-<dự án>). Env đã nhớ không còn trong Project thì về All; không xoá
// khoá, vì lúc cầu còn dò account (dang_do) ENVS có thể thiếu env tạm thời. Chỉ ẩn/hiện: không đổi luật PROD (Fetch vẫn gõ env, nút PROD theo prodGate).
const envKey = () => 'sm-env-' + (W.du_an || wsKey());
const envOpts = () => (ENVS.length ? ENVS : [...new Set(PROFILES.flatMap((p) => p.envs || []))]);
const pickEnv = (saved, opts) => (saved && opts.includes(saved) ? saved : '');
const envSel = () => pickEnv(JIG.store.get(envKey(), ''), envOpts());
const envOn = (sel, e) => !sel || e === sel;
function envFilter(onChange) {
  const sel = envSel(), opts = envOpts();
  const seg = document.createElement('div'); seg.className = 'seg sm-envf'; seg.setAttribute('role', 'tablist'); seg.setAttribute('aria-label', 'Show environment'); seg.setAttribute('data-envf', '');
  seg.innerHTML = '<span class="pill"></span>' + ['', ...opts].map((e) => `<button role="tab" data-fenv="${esc(e)}" aria-selected="${e === sel}">${e ? `${envDot(e)}${esc(e)}` : 'All'}</button>`).join('');
  const move = () => { const on = seg.querySelector('[aria-selected=true]') || seg.querySelector('button'); const p = seg.querySelector('.pill'); if (on && p) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; } };
  seg.pick = (v) => { // bấm nút, hay «Show all environments» của danh sách trống gọi pick('')
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.fenv === v))); move();
    JIG.store.set(envKey(), v); onChange(v);
  };
  seg.addEventListener('click', (ev) => { const b = ev.target.closest('button[data-fenv]'); if (b) seg.pick(b.dataset.fenv); });
  requestAnimationFrame(move); if (window.ResizeObserver) new ResizeObserver(move).observe(seg);
  return seg;
}

// ══ Tab Secrets ══
function drawList(body) {
  if (!PROFILES.length) {
    body.innerHTML = `<div class="card sm-gate"><span class="sm-gate-ico err">${icon('lock')}</span><div><h3>No AWS profile in ~/.aws/config yet</h3><p class="muted">Add one in Setup › AWS: List accounts, tick the account and its role, then Add profiles.</p></div><button class="btn primary" data-setup>${icon('gear')}Open Setup</button></div>`;
    body.querySelector('[data-setup]').onclick = () => { try { top.location.hash = 'setup'; } catch { /* ngoài shell */ } };
    return;
  }
  const pickCur = () => PROFILES.find((p) => p.id === JIG.store.get('sm-prof-' + wsKey())) || PROFILES.find((p) => p.status === 'ok') || PROFILES[0];
  let cur = pickCur();
  body.innerHTML = '<div class="card sm-prof" data-prof></div><div data-out></div>';
  const profEl = body.querySelector('[data-prof]'), out = body.querySelector('[data-out]');
  // D-76 S4: dò xong (watchDo) thì cập nhật thẻ profile tại chỗ; đang Sign in hay đang mở menu thì hoãn tới khi xong
  let stale = false;
  ui.onProfiles = () => {
    if (!profEl.isConnected) return;
    if (signing || profEl.querySelector('.sm-menu')) { stale = true; return; }
    stale = false;
    const was = cur, now = pickCur();
    if (!now) return;
    cur = now;
    drawProf();
    if (now.id !== was.id || now.status !== was.status || now.envs.join() !== was.envs.join()) load();
  };
  let listed = null; // { own, hidden } của profile đang chọn

  // FR-200: thời gian còn lại đếm lùi mỗi phút; hết thì Session expired
  const tick = setInterval(() => {
    if (!profEl.isConnected) { clearInterval(tick); return; }
    let changed = false;
    PROFILES.forEach((p) => { if (p.status === 'ok' && p.left != null) { p.left -= 1; changed = true; if (p.left <= 0) { p.status = 'expired'; p.left = 0; } } });
    if (changed && !signing && !profEl.querySelector('.sm-menu')) { drawProf(); if (cur.status !== 'ok') load(); } // menu đang mở: vẽ ở phút sau
  }, 60000);

  function drawProf() {
    const [k, l1, l2] = sess(cur);
    profEl.innerHTML = `
      <button class="sm-pick" data-pick aria-haspopup="listbox" aria-expanded="false">
        <span class="sm-awstile">${brandTheo('amazonaws', 22)}</span>
        <span class="sm-pick-txt"><span class="sm-pick-sub">AWS profile</span><span class="sm-pick-acct">${esc(cur.id)}</span></span>
        <span class="sm-chev">${icon('chevron')}</span>
      </button>
      <div class="sm-meta">
        <div><span class="faint">Environments</span><span class="sm-envs">${cur.envs.map((e) => `<span class="sm-envchip">${envDot(e)}${esc(e)}</span>`).join('')}</span></div>
        <div><span class="faint">Role · Region</span><span class="mono">${esc(cur.role)} · ${esc(cur.region)}</span></div>
      </div>
      <div class="sm-sess sm-sess-${k}" data-sess>
        <span class="dot ${k}"></span><span class="sm-sess-txt"><b>${l1}</b><span>${l2}</span></span>
        ${cur.status === 'ok' ? `<button class="btn ghost sm icon" data-recheck data-tip="Check the session again">${icon('refresh')}</button>` : `<button class="btn primary" data-signin>${icon('signin')}Sign in</button>`}
      </div>`;
    profEl.querySelector('[data-pick]').onclick = (e) => openMenu(e.currentTarget);
    profEl.querySelector('[data-signin]')?.addEventListener('click', signIn);
    profEl.querySelector('[data-recheck]')?.addEventListener('click', async (e) => {
      const b = e.currentTarget; b.querySelector('svg').classList.add('sm-rot');
      try { await readProfiles(true); watchDo(); } catch { /* giữ ảnh cũ */ } // D-76 S2: kiểm lại phiên thì dò lại account của env (bỏ đệm locate)
      b.querySelector('svg')?.classList.remove('sm-rot');
      cur = PROFILES.find((p) => p.id === cur.id) || cur;
      if (cur.status === 'ok') JIG.toast(`<b>${esc(cur.id)}</b> is signed in${cur.left == null ? '' : ` · ${leftLabel(cur.left)}`}`);
      else { drawProf(); load(); }
    });
  }

  // Danh sách profile: hộp thả xuống tự dựng (tên profile + env + trạng thái phiên)
  function openMenu(btn) {
    if (profEl.querySelector('.sm-menu')) return closeMenu();
    btn.setAttribute('aria-expanded', 'true');
    const m = document.createElement('div'); m.className = 'sm-menu'; m.setAttribute('role', 'listbox');
    m.innerHTML = `<div class="sm-menu-h">AWS profiles in <code>~/.aws/config</code> for ${esc(W.ten)}</div>` + PROFILES.map((p, i) => {
      const [k, l1, l2] = sess(p); return `<button role="option" class="sm-opt ${p.id === cur.id ? 'on' : ''}" data-id="${esc(p.id)}" style="--i:${i}" aria-selected="${p.id === cur.id}">
        <span class="dot ${k}"></span>
        <span class="sm-opt-main"><b>${esc(p.id)}</b>${p.shared ? '<span class="badge info sm-mini">shared</span>' : ''}</span>
        <span class="sm-opt-envs">${p.envs.map((e) => `<span class="sm-envchip">${envDot(e)}${esc(e)}</span>`).join('')}</span>
        <span class="sm-opt-sess ${k}">${l1}<small>${p.status === 'ok' ? l2 : ''}</small></span>
        ${p.id === cur.id ? `<span class="sm-tick">${icon('check')}</span>` : '<span></span>'}
      </button>`;
    }).join('');
    profEl.append(m);
    const opts = [...m.querySelectorAll('.sm-opt')]; (opts.find((o) => o.classList.contains('on')) || opts[0]).focus();
    m.onclick = (e) => { const o = e.target.closest('[data-id]'); if (!o) return; choose(o.dataset.id); };
    m.onkeydown = (e) => { const i = opts.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); opts[(i + 1) % opts.length].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); opts[(i - 1 + opts.length) % opts.length].focus(); } if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); btn.focus(); } };
    setTimeout(() => addEventListener('mousedown', outside), 0);
  }
  const outside = (e) => { if (!e.target.closest('.sm-menu,[data-pick]')) closeMenu(); };
  function closeMenu() { const m = profEl.querySelector('.sm-menu'); removeEventListener('mousedown', outside); if (!m) return; m.classList.add('out'); profEl.querySelector('[data-pick]')?.setAttribute('aria-expanded', 'false'); setTimeout(() => { m.remove(); if (stale) ui.onProfiles(); }, 150); }
  function choose(id) {
    closeMenu(); if (id === cur.id) return;
    cur = PROFILES.find((p) => p.id === id); JIG.store.set('sm-prof-' + wsKey(), id);
    drawProf(); profEl.classList.remove('sm-swap'); void profEl.offsetWidth; profEl.classList.add('sm-swap');
    load();
  }

  // FR-201, FR-229: đăng nhập SSO. CLI ≥ 2.22 thì PKCE (r.pkce: không có mã, chỉ «Finish sign-in in your browser»); CLI cũ thì mã thiết bị như AC-294
  let signing = null;
  async function signIn() {
    const p = cur, token = signing = {};
    const sessEl = profEl.querySelector('[data-sess]');
    const r = await JIG.post('/sm/dang-nhap', { profile: p.id });
    if (signing !== token) return;
    if (r.loi) { signing = null; JIG.toast(esc(r.loi), 'err'); return; }
    sessEl.className = 'sm-sess sm-sess-run';
    sessEl.innerHTML = `<span class="spin"></span><span class="sm-sess-txt"><b>Opening browser…</b><span>${esc(r.lenh || 'aws sso login')}</span></span><button class="btn ghost sm" data-cancel>Cancel</button>`;
    sessEl.querySelector('[data-cancel]').onclick = async () => { signing = null; await JIG.post('/sm/dang-nhap/huy'); cur = PROFILES.find((x) => x.id === cur.id) || cur; drawProf(); load(); JIG.toast('Sign-in cancelled', 'info'); };
    const pkce = !!r.pkce;
    showSigning(p, '', 'open', pkce);
    let phase = 'open';
    for (;;) {
      await JIG.sleep(1000);
      if (signing !== token || !profEl.isConnected) return; // rời tab Secrets: thôi hỏi (cầu vẫn giữ lượt, trần 300 giây)
      const s = await JIG.get('/sm/dang-nhap');
      if (signing !== token) return;
      if (s.pha === 'wait' && phase !== 'wait') { phase = 'wait'; sessEl.querySelector('b').textContent = pkce ? 'Finish sign-in in your browser' : 'Waiting for approval in the browser'; showSigning(p, s.ma || '', 'wait', pkce); }
      if (s.pha === 'xong') break;
      if (s.pha === 'loi' || s.pha === 'huy' || !s.pha || s.loi) { signing = null; cur = PROFILES.find((x) => x.id === cur.id) || cur; drawProf(); load(); if (s.loi) JIG.toast(esc(s.loi), 'err'); return; }
    }
    signing = null;
    if (hasProd()) readProd(true); // AC-382: đăng nhập SSO xong thì AWS PROD kiểm lại (sts), nút PROD bật không cần mở lại app
    try { await readProfiles(true); watchDo(); } catch { /* đọc lại ở lần sau */ } // D-76 S2: vừa đăng nhập thì `locate` mới thấy profile này, dò lại
    cur = PROFILES.find((x) => x.id === p.id) || cur;
    drawProf(); profEl.querySelector('[data-sess]').classList.add('sm-sess-done');
    JIG.toast(`Signed in to <b>${esc(cur.id)}</b>${cur.status === 'ok' && cur.left != null ? ` · session valid for ${validFor(cur.left)}` : ''}`);
    load(true);
  }
  function showSigning(p, code, phase, pkce) {
    const c = code || '····-····';
    out.innerHTML = `<div class="card sm-signin">
      <div class="sm-signin-art">${brandTheo('amazonaws', 40)}<span class="sm-signin-ring ${phase}"></span></div>
      <h3>${phase === 'open' ? 'Opening the AWS sign-in page…' : pkce ? 'Finish sign-in in your browser' : 'Approve the request in your browser'}</h3>
      ${pkce ? '<p class="muted">Sign in there and click <b>Allow</b>. Jig continues on its own when AWS confirms.</p>'
    : `<p class="muted">Check that the browser shows this code, then click <b>Allow</b>.</p>
      <div class="sm-code">${c.split('').map((ch, i) => `<span style="--i:${i}">${esc(ch)}</span>`).join('')}</div>`}
      <p class="faint" style="font-size:var(--fs-xs)">Profile <b>${esc(p.id)}</b> · role ${esc(p.role)}</p>
    </div>`;
  }

  async function load(fresh = false) {
    const p = cur, pre = PRE;
    PRE = null; // AC-701: kết quả sớm chỉ cho lần load đầu
    if (p.status !== 'ok') {
      const [k] = sess(p);
      const envs = p.envs.length ? p.envs : ENVS;
      out.innerHTML = `<div class="card sm-gate">
        <span class="sm-gate-ico ${k}">${icon('lock')}</span>
        <div><h3>${p.status === 'expired' ? `Your session for ${esc(p.id)} has expired` : `Sign in to ${esc(p.id)}`}</h3><p class="muted">Jig needs an AWS SSO session for <code>${esc(p.id)}</code> to list the secrets of ${envs.map((e) => `<b>${esc(e)}</b>`).join(', ')}. It reads key names only.</p></div>
        <button class="btn primary" data-signin2>${icon('signin')}Sign in</button></div>`;
      out.querySelector('[data-signin2]').onclick = signIn;
      return;
    }
    out.innerHTML = `<div class="toolbar"><span class="skel" style="width:280px;height:34px"></span><div class="grow"></div><span class="skel" style="width:160px;height:22px"></span></div><div class="card">${Array.from({ length: 7 }, () => '<div class="row sm-row"><span class="skel" style="width:55%"></span><span class="skel" style="width:40px"></span><span class="skel" style="width:60px"></span><span class="skel" style="width:150px;height:26px"></span></div>').join('')}</div>`;
    const early = pre && !fresh && pre.id === p.id && pre.ws === JIG.ws().ma ? await pre.p : null;
    if (p !== cur) return;
    const k = early || await JIG.get('/sm/ds?profile=' + encodeURIComponent(p.id) + (fresh ? '&moi=1' : ''));
    if (p !== cur) return;
    if (k.dang_nhap) { p.status = 'expired'; p.left = 0; drawProf(); return load(); }
    if (k.loi) { out.innerHTML = errCard(k.loi, true); out.querySelector('[data-retry]').onclick = () => load(true); return; }
    listed = k;
    if (k.prod) setProd(k.prod); // AC-382: /sm/ds có PROD thì kèm C-PROD-1 của AWS PROD
    clearTimeout(ui.qT);
    // M-SM14: chip env của thẻ profile theo env tìm thấy secret thật
    const chips = profEl.querySelector('.sm-envs'), found = foundEnvs();
    if (chips && found.length) chips.innerHTML = found.map((e) => `<span class="sm-envchip">${envDot(e)}${esc(e)}</span>`).join('');
    drawSecrets();
  }

  // M-SM14: chỉ env mà profile này có secret, theo thứ tự env của Project
  const foundEnvs = () => { const has = new Set(listed.own.map((s) => s.env)); return [...ENVS.filter((e) => has.has(e)), ...[...has].filter((e) => !ENVS.includes(e))]; };

  function drawSecrets() {
    const { own, hidden } = listed;
    out.innerHTML = `
      <div class="toolbar">
        <label class="search">${icon('search')}<input class="input" placeholder="Search secret or key name" data-q value="${esc(ui.q)}" aria-label="Search secrets"></label>
        ${envOpts().length > 1 ? '<span data-envslot></span>' : ''}
        <div class="grow"></div>
        <span class="sm-scope" data-tip="${hidden ? `${hidden} secrets of other workspaces in this account are hidden` : 'Every secret in this account belongs to this workspace'}">${icon('filter')}<b data-n>${own.length}</b>&nbsp;secrets of <code>${esc(W.tag)}</code>${hidden ? `<span class="faint">&nbsp;· ${hidden} of other workspaces hidden</span>` : ''}</span>
      </div>
      <div data-groups></div>`;
    const q = out.querySelector('[data-q]'), groups = out.querySelector('[data-groups]');
    q.oninput = () => { ui.q = q.value; list(); };
    const fseg = envOpts().length > 1 ? envFilter(() => { list(); compareShown(); JIG.frameEnv && JIG.frameEnv(); }) : null; // FR-222: chọn env thì chỉ lọc lại; env mới hiện chưa so với AWS thì so
    if (fseg) out.querySelector('[data-envslot]').replaceWith(fseg);
    envNow = () => { const f = foundEnvs(); return !groups.isConnected ? '' : envSel() || (f.length === 1 ? f[0] : ''); }; JIG.frameEnv && JIG.frameEnv();

    // Cột Changes: dry-run Push của từng env (/sm/day-thu, chưa ghi gì) theo profile đang chọn. plans[env] = { st: 'run' | 'ok' | 'loi' | 'khoa', muc: Map(tên → mục có thay đổi), ma }.
    // Cầu giữ khoá kế hoạch chung nên trang so lần lượt từng env; `first` (Push, vừa Save, vừa Fetch) chen lên đầu hàng.
    const plans = {}, tick = new Map(), wait = []; // tick: ô người dùng tự bấm; chưa bấm thì theo `chon` của kế hoạch
    let shown = [], pumping = false, pushing = false;
    const pump = async () => { if (pumping) return; pumping = true; while (wait.length) await wait.shift()(); pumping = false; };
    function compare(E, first = false) {
      const p = plans[E] = { st: 'run', muc: plans[E] ? plans[E].muc : new Map() }, live = () => plans[E] === p && groups.isConnected;
      paintEnv(E);
      return new Promise((res) => {
        wait[first ? 'unshift' : 'push'](async () => {
          const k = live() ? await JIG.post('/sm/day-thu', { env: E, profile: cur.id }) : null;
          if (!k || !live()) { res(null); return; } // đã đổi profile, rời tab hay có lượt so mới hơn
          Object.assign(p, { st: k.khoa ? 'khoa' : k.loi ? 'loi' : 'ok', loi: k.loi || '', ma: k.ma, profile: k.profile, muc: new Map((k.muc || []).filter((m) => m.ghi).map((m) => [m.key, m])) });
          if (k.prod) setProd(k.prod); // AC-382: Push PROD kèm C-PROD-1 của AWS PROD
          paintEnv(E); res(p);
        });
        pump();
      });
    }
    const hasFile = (E) => own.some((s) => s.env === E && s.fetched);
    const compareShown = () => foundEnvs().filter((e) => envOn(envSel(), e) && !plans[e] && hasFile(e)).forEach((e) => compare(e));
    const change = (s) => plans[s.env] && plans[s.env].muc.get(s.name);
    const tickOff = (s) => { const c = change(s); return noWrite(c) || (noRead(s) && !c); }; // AC-383: ô của secret không ghi được không chọn được
    const ticked = (s) => !tickOff(s) && (tick.has(s.name) ? tick.get(s.name) : !!(change(s) || {}).chon);
    const picked = (E) => shown.filter((s) => s.env === E && ticked(s)); // chỉ hàng đang hiện: hàng bị search, bộ lọc env ẩn không đi theo
    const toFetch = (E) => picked(E).filter((s) => !noRead(s)), toPush = (E) => picked(E).filter(change);

    function list() {
      const v = ui.q.trim().toLowerCase(), sel = envSel();
      const ds = shown = own.filter((s) => envOn(sel, s.env) && (!v || s.name.toLowerCase().includes(v) || (s.keys || []).some((k) => k.toLowerCase().includes(v))));
      out.querySelector('[data-n]').textContent = ds.length;
      if (!ds.length) {
        groups.innerHTML = sel && !v && own.length ? `<div class="card"><div class="empty">${icon('filter')}<b>No ${esc(sel)} secrets in ${esc(cur.id)}</b><span>Secrets of other environments are hidden by the environment filter.</span><button class="btn sm" data-envall>Show all environments</button></div></div>`
          : v ? `<div class="card"><div class="empty">${icon('search')}<b>No secret matches “${esc(ui.q)}”</b><span>Search looks at secret names and key names.</span><button class="btn sm" data-clear>Clear search</button></div></div>`
          : `<div class="card"><div class="empty">${icon('key')}<b>No secrets of ${esc(W.tag)} in this account</b><span>Jig lists secrets named &lt;env&gt;/… whose ProvisionedBy tag belongs to this project.</span></div></div>`;
        groups.querySelector('[data-clear]')?.addEventListener('click', () => { ui.q = ''; q.value = ''; list(); });
        groups.querySelector('[data-envall]')?.addEventListener('click', () => fseg && fseg.pick(''));
        return;
      }
      const by = foundEnvs().filter((e) => envOn(sel, e)).map((e) => [e, ds.filter((s) => s.env === e)]).filter(([, l]) => l.length);
      groups.innerHTML = by.map(([env, l]) => `<section class="card sm-group">
        <div class="sm-ghead">${envDot(env)}<b>${esc(env)}</b><span class="badge">${l.length}</span><span class="faint sm-gpath">${esc(l[0].path)}</span>${hasFile(env) ? `<button class="btn ghost sm icon" data-finder="${esc(env)}" data-tip="Show in Finder" aria-label="Show the ${esc(env)} secret file in Finder">${icon('file')}</button>` : ''}<div class="grow"></div>
          <button class="btn sm" data-cmp="${esc(env)}">${icon('share')}Compare</button><span class="sm-gsel" data-gsel="${esc(env)}">${selHtml(env)}</span>${envBtn(env, { label: 'Fetch all', icon: 'download', kind: 'sm primary', attrs: { 'data-fetchall': env, 'aria-label': `Fetch all ${env} secrets to file` } })}</div>
        ${env === 'PROD' ? prodNote() : ''}<div data-pst="${esc(env)}">${planNote(env)}</div>
        <div class="row head sm-row"><input type="checkbox" class="check" data-all="${esc(env)}" ${allOn(env) ? 'checked' : ''} aria-label="Select all ${esc(env)} secrets"><span>Secret</span><span>Keys</span><span>Changes</span><span>Updated</span><span class="sm-r">Actions</span></div>
        <div class="list stagger">${l.map((s, i) => rowHtml(s, i)).join('')}</div></section>`).join('');
    }
    // Phần của một env đổi theo kế hoạch và ô tích: vẽ tại chỗ, không dựng lại danh sách
    const allOn = (E) => { const l = shown.filter((s) => s.env === E && !tickOff(s)); return l.length > 0 && l.every(ticked); };
    const selHtml = (E) => {
      const f = toFetch(E).length, n = toPush(E).length, run = pushing || (plans[E] || {}).st !== 'ok';
      return (f ? envBtn(E, { label: `Fetch selected (${f})`, icon: 'download', kind: 'sm', attrs: { 'data-fetchsel': E } }) : '')
        + (n ? (run ? `<button class="btn sm danger" data-push="${esc(E)}" disabled>${cloudUp}Push selected (${n})</button>` : envBtn(E, { label: `Push selected (${n})`, icon: cloudUp, kind: 'sm danger', attrs: { 'data-push': E } })) : '');
    };
    function planNote(E) {
      const p = plans[E]; if (!p) return '';
      const again = `<button class="btn sm" data-recmp="${esc(E)}">${icon('refresh')}Retry</button>`, say = (t, b = '') => `<div class="callout sm-pst" role="status">${icon('alert')}<span>${t}</span>${b}</div>`;
      if (p.st === 'loi') return say(`Changes are not shown: ${esc(p.loi)}`, again);
      if (p.st === 'khoa') return E === 'PROD' && !prodOk(E) ? '' : cur.envs.includes(E) ? say(`Changes are not shown: sign in to <code>${esc(cur.id)}</code> again.`, again) : say(`Changes are not shown: <code>${esc(cur.id)}</code> is not the profile of ${esc(E)}. Choose it in Setup › Workspaces.`);
      const lost = p.st === 'ok' ? [...p.muc.keys()].filter((n) => !own.some((s) => s.name === n)) : [];
      return lost.length ? say(`The file also changes ${plural(lost.length, 'secret', 'secrets')} not in this list: ${lost.map((n) => `<code>${esc(n)}</code>`).join(', ')}.`) : '';
    }
    // Nhãn thay đổi. Ở hàng secret (mo) là nút mở hộp value cũ, mới; trong hộp Push chỉ là chữ
    const badges = (c, mo) => {
      const tip = c.canh_bao.join(' · '), nh = (kind, chu, t) => (mo ? `<button type="button" class="badge ${kind}" data-a="chg" data-tip="${esc(t || 'See old and new values')}">${chu}</button>` : `<span class="badge ${kind}"${t ? ` data-tip="${esc(t)}"` : ''}>${chu}</span>`);
      return `${c.them.length ? nh('ok', `+${c.them.length} added`) : ''}${c.doi.length ? nh('warn', `~${c.doi.length} changed`) : ''}${c.bot.length ? nh('err', `−${c.bot.length} removed`, tip) : ''}${!c.bot.length && c.canh_bao.length ? nh('err', `${icon('alert')}empty`, tip) : ''}`;
    };
    function chgHtml(s) {
      const p = plans[s.env], c = change(s), sent = p && p.sent && p.sent.get(s.name);
      if (!s.fetched || !p || p.st === 'loi' || p.st === 'khoa') return '<span class="faint">—</span>';
      if (p.st === 'run') return '<span class="spin" role="status" aria-label="Comparing with AWS"></span>';
      return `${sent ? `<span class="badge ${sent}">${icon(sent === 'ok' ? 'check' : 'x')}${sent === 'ok' ? 'pushed' : 'failed'}</span>` : ''}${c ? badges(c, true) : sent ? '' : '<span class="faint">No changes</span>'}`;
    }
    const tickHtml = (s) => `<input type="checkbox" class="check" data-ck ${ticked(s) ? 'checked' : ''} ${tickOff(s) ? 'disabled data-q-tat' : ''} aria-label="Select ${esc(s.name)}">`;
    const whyWrite = (s) => { const q = (change(s) || {}).quyen; return !q ? '' : q.ghi === false ? qNote(q.ly_do || 'Your role cannot write this secret.') : q.ghi === null && q.ly_do ? qNote(q.ly_do, 'warn') : ''; };
    const pushHtml = (s) => {
      const c = change(s), lab = `Push ${s.name} to AWS ${s.env}`;
      return c && !noWrite(c) && !pushing && plans[s.env].st === 'ok' ? envBtn(s.env, { label: '', icon: cloudUp, kind: 'sm icon', attrs: { 'data-a': 'push', 'data-push': '', 'data-tip': 'Push to AWS', 'aria-label': lab } })
        : `<button class="btn sm icon" data-a="push" data-push disabled data-tip="${c ? 'Push to AWS' : 'Nothing to push'}" aria-label="${esc(lab)}">${cloudUp}</button>`;
    };
    function paintEnv(E) {
      const box = groups.querySelector(`[data-gsel="${E}"]`); if (!box) return;
      box.innerHTML = selHtml(E);
      groups.querySelector(`[data-pst="${E}"]`).innerHTML = planNote(E);
      groups.querySelector(`[data-all="${E}"]`).checked = allOn(E);
      shown.filter((s) => s.env === E).forEach((s) => {
        const row = groups.querySelector(`[data-n="${CSS.escape(s.name)}"]`), at = (k, h) => { row.querySelector(k).innerHTML = h; };
        at('[data-tk]', tickHtml(s)); at('[data-chg]', chgHtml(s)); at('[data-why]', whyWrite(s)); at('[data-pu]', pushHtml(s));
      });
    }
    ui.onProd = () => { if (groups.isConnected && own.some((s) => s.env === 'PROD')) list(); }; // AC-382: AWS PROD đổi trạng thái thì vẽ lại nút Fetch PROD
    // AC-383: cầu còn kiểm quyền ghi ở nền (dang_kiem_quyen) thì đọc lại /sm/ds sau 1,5 giây, chỉ vẽ lại danh sách
    const reread = async () => {
      const k = await JIG.get('/sm/ds?profile=' + encodeURIComponent(cur.id));
      if (!groups.isConnected || k.loi || k.dang_nhap) return;
      listed = k; own.splice(0, own.length, ...k.own); list(); watchRights(k);
    };
    const watchRights = (k) => { clearTimeout(ui.qT); if (k && k.dang_kiem_quyen) ui.qT = setTimeout(() => { if (groups.isConnected) reread(); }, 1500); };
    function rowHtml(s, i) {
      return `<div class="row sm-row" data-n="${esc(s.name)}" style="--i:${i}">
        <span class="sm-tk" data-tk>${tickHtml(s)}</span>
        <div class="sm-name"><code title="${esc(s.name)}">${esc(leaf(s.name))}</code><button class="btn ghost sm icon" data-a="path" data-tip="Copy full path" aria-label="Copy full path of ${esc(s.name)}">${icon('copy')}</button>${noRead(s) ? qNote(whyRead(s)) : ''}<span data-why>${whyWrite(s)}</span></div>
        <button class="sm-keys" data-a="keys" data-tip="See and edit keys" aria-label="Keys of ${esc(s.name)}">${icon('key')}${s.keys ? s.keys.length : '?'}</button>
        <span class="sm-chg" data-chg>${chgHtml(s)}</span>
        <span class="faint sm-upd">${ago(s.upd)}</span>
        <div class="sm-acts">${noRead(s) ? `<button class="btn sm icon" data-a="fetch" data-q-tat disabled aria-label="Fetch ${esc(s.name)}: your role cannot read it">${icon('download')}</button>` : envBtn(s.env, { label: '', icon: 'download', kind: 'sm icon', attrs: { 'data-a': 'fetch', 'data-tip': 'Fetch to file', 'aria-label': `Fetch ${s.name} to file` } })}<span data-pu>${pushHtml(s)}</span></div>
        <span class="sm-prog"><i></i></span></div>`;
    }
    groups.onchange = (e) => {
      const all = e.target.closest('[data-all]'), row = e.target.closest('[data-n]'), s = row && own.find((x) => x.name === row.dataset.n);
      if (all) shown.filter((x) => x.env === all.dataset.all).forEach((x) => tick.set(x.name, all.checked));
      else if (s) tick.set(s.name, e.target.checked);
      if (all || s) paintEnv(all ? all.dataset.all : s.env);
    };
    groups.onclick = (e) => {
      const fi = e.target.closest('[data-finder]'); if (fi) return showFile(fi.dataset.finder);
      const rc = e.target.closest('[data-recmp]'); if (rc) return compare(rc.dataset.recmp, true);
      const fs = e.target.closest('[data-fetchsel]'); if (fs) return fetchFlow(toFetch(fs.dataset.fetchsel));
      const pu = e.target.closest('[data-gsel] [data-push]'); if (pu) return pushFlow(pu.dataset.push, toPush(pu.dataset.push).map((s) => s.name));
      const ca = e.target.closest('[data-cmp]'); if (ca) { ui.cmpFrom = ca.dataset.cmp; JIG.secret.go('env'); return; }
      const fa = e.target.closest('[data-fetchall]'); if (fa) { const all = own.filter((s) => s.env === fa.dataset.fetchall); return fetchFlow(all.filter((s) => !noRead(s)), all.filter(noRead).length); } // AC-383: Fetch all bỏ secret AWS từ chối đọc
      const row = e.target.closest('[data-n]'), a = e.target.closest('[data-a]'); if (!row || !a) return;
      const s = own.find((x) => x.name === row.dataset.n);
      if (a.dataset.a === 'path') JIG.copy(s.name, 'Full path copied');
      if (a.dataset.a === 'keys') keysDrawer(s, cur, () => fetchFlow([own.find((x) => x.name === s.name) || s]), { q: ui.q, onSave: () => { tick.delete(s.name); compare(s.env, true); reread(); } });
      if (a.dataset.a === 'chg') changesBox(s, cur);
      if (a.dataset.a === 'fetch') fetchFlow([s]);
      if (a.dataset.a === 'push') pushFlow(s.env, [s.name]);
    };
    async function showFile(E) { // mở Finder, chọn sẵn tệp (open -R ở cầu)
      const r = await JIG.post('/sm/finder', { env: E.toLowerCase(), ten: `aws_secrets_${E.toLowerCase()}.json` });
      if (!r || r.loi) JIG.toast(esc((r && r.loi) || 'Jig cannot be reached.'), 'err');
    }
    // Push: so lại với AWS ngay trước hộp xác nhận, nên hộp và kế hoạch gửi đi là trạng thái mới nhất của tệp và AWS
    async function pushFlow(E, names) {
      if (!prodOk(E)) return JIG.toast(esc(JIG.prodGate(PRODA, undefined, 'write').why), 'err');
      if (pushing || !names.length) return;
      pushing = true;
      try {
        const p = await compare(E, true);
        if (!p) return;
        if (p.st !== 'ok') { JIG.toast(`Nothing was pushed: could not compare ${esc(E)} with AWS.`, 'err'); return; }
        const pick = names.map((n) => p.muc.get(n)).filter((c) => c && !noWrite(c));
        if (!pick.length) { JIG.toast('AWS already has these values. Nothing to push.', 'info'); return; }
        const ok = await JIG.confirm({ title: `Push ${plural(pick.length, 'secret', 'secrets')} to ${esc(E)}`, danger: true, confirm: 'Push to AWS', typeToConfirm: E,
          body: `<p>Writes the selected changes with profile <b>${esc(p.profile)}</b>. Services load new values on their next deploy. Only updates existing secrets. Never creates or deletes one.</p>
            <div class="list sm-plist">${pick.map((c) => `<div class="row sm-prow"><code>${esc(c.key)}</code><span class="sm-chg">${badges(c)}</span>${c.canh_bao.map((w) => `<small class="sm-pwarn">${esc(w)}</small>`).join('')}</div>`).join('')}</div>` });
        if (!ok) return;
        if (!prodOk(E)) return JIG.toast(esc(JIG.prodGate(PRODA, undefined, 'write').why), 'err'); // trạng thái AWS PROD đổi lúc hộp đang mở
        pick.forEach((c) => groups.querySelector(`[data-n="${CSS.escape(c.key)}"]`)?.classList.add('sm-busy'));
        const r = await JIG.post('/sm/day', { ma: p.ma, xac_nhan: E, chon: pick.map((c) => c.key) });
        pick.forEach((c) => groups.querySelector(`[data-n="${CSS.escape(c.key)}"]`)?.classList.remove('sm-busy'));
        if (r.loi) { JIG.toast(esc(r.loi), 'err'); compare(E, true); return; }
        const done = r.ok || [], n = done.length;
        if (n === pick.length) JIG.toast(`Pushed ${plural(n, 'secret', 'secrets')} to ${esc(E)} · deploy to load`);
        else JIG.toast(`Pushed ${n} of ${plural(pick.length, 'secret', 'secrets')} to ${esc(E)}. Failed: ${pick.filter((c) => !done.includes(c.key)).map((c) => esc(leaf(c.key))).join(', ')}.`, 'warn');
        done.forEach((k) => tick.delete(k));
        const after = await compare(E, true);
        if (after) after.sent = new Map(pick.map((c) => [c.key, done.includes(c.key) ? 'ok' : 'err']));
      } finally { pushing = false; Object.keys(plans).forEach(paintEnv); } // env khác có thể vừa so xong lúc nút Push còn khoá
    }
    // Fetch về file: luôn gõ tên env (FR-171, chữ hoa M-SM7); value đi thẳng vào file, không qua trang. Một secret thì GỘP vào tệp (FR-204).
    async function fetchFlow(ds, skip = 0) {
      const no = ds.filter(noRead); ds = ds.filter((s) => !noRead(s)); skip += no.length; // AC-383: cả lối Fetch từ ngăn kéo Keys
      if (!ds.length) { if (skip) JIG.toast(esc(no.length === 1 ? whyRead(no[0]) : `Your role cannot read ${skip} of these secrets.`), 'err'); return; }
      const env = ds[0].env, one = ds.length === 1;
      if (!prodOk(env)) { JIG.toast(esc(JIG.prodGate(PRODA, undefined, 'write').why), 'err'); return; } // AC-382: cả lối Fetch từ ngăn kéo Keys
      const lose = ds.filter(change), unsure = ds.some((s) => s.fetched) && (plans[env] || {}).st !== 'ok';
      const ok = await JIG.confirm({
        title: one ? `Fetch ${esc(ds[0].svc)} (${esc(env)}) to file` : `Fetch ${ds.length} ${esc(env)} secrets to file`, danger: env === 'PROD' || env === 'PREPROD', confirm: 'Fetch', typeToConfirm: env,
        body: `<p>Jig reads ${one ? `<b>${esc(ds[0].name)}</b>` : `<b>${ds.length}</b> secrets`} from <b>${esc(cur.id)}</b> and writes the values to</p><p><code class="sm-path">${esc(ds[0].path)}</code></p><p>The current file is kept as a <code>.backup-</code> copy. Open <b>Keys</b> to see the values after that.</p>${lose.length ? `<div class="callout" data-qlose>${icon('alert')}<span>The file differs from AWS in ${lose.map((s) => `<b>${esc(leaf(s.name))}</b>`).join(', ')}. Fetch replaces ${lose.length === 1 ? 'it' : 'them'} with the values on AWS, so edits you have not pushed are lost.</span></div>` : ''}${unsure ? `<div class="callout" data-qunsure>${icon('alert')}<span>Jig has not finished comparing this file with AWS. Edits you have not pushed are replaced.</span></div>` : ''}${skip ? `<p class="sm-qskip" data-qskip>${icon('lock')}${skip} ${skip === 1 ? 'secret is' : 'secrets are'} skipped: your role cannot read ${skip === 1 ? 'it' : 'them'}.</p>` : ''}`,
      });
      if (!ok) return;
      const rows = ds.map((s) => groups.querySelector(`[data-n="${CSS.escape(s.name)}"]`)).filter(Boolean);
      rows.forEach((r) => r.classList.add('sm-busy')); rows[0]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const r = await JIG.post('/sm/fetch-mot', { profile: cur.id, env, ten: ds.map((s) => s.name), xac_nhan: env });
      if (r.loi) { rows.forEach((x) => x.classList.remove('sm-busy')); JIG.toast(esc(r.loi), 'err'); if (r.dang_nhap) { cur.status = 'expired'; drawProf(); load(); } else if (r.tu_choi) reread(); return; } // AC-383: AWS vừa từ chối đọc → vẽ lại hàng (Fetch tắt)
      compare(env, true);
      const k = await JIG.get('/sm/ds?profile=' + encodeURIComponent(cur.id));
      if (!k.loi) { listed = k; own.splice(0, own.length, ...k.own); }
      ds.forEach((s) => tick.delete(s.name));
      list();
      ds.forEach((s) => { const row = groups.querySelector(`[data-n="${CSS.escape(s.name)}"]`); if (row) { row.style.animation = 'flash 1.2s var(--ease)'; row.classList.add('flash'); } });
      const got = ds.length - (r.bo_qua || []).length, sk = skip + (r.bo_qua || []).length; // AC-632: cầu có thể bỏ thêm tên AWS vừa từ chối
      JIG.toast(`Fetched ${one ? esc(ds[0].svc) : got + ' secrets'} · ${esc(env)} → <code>aws_secrets_${esc(env.toLowerCase())}.json</code>${sk ? ` · ${sk} skipped (your role cannot read ${sk === 1 ? 'it' : 'them'})` : ''}`, sk ? 'warn' : 'ok');
    }
    list(); watchRights(listed); compareShown();
  }

  drawProf(); load();
}

// Hộp mở từ nhãn ở cột Changes: chỉ các key khác AWS, value cũ (AWS) và mới (tệp trên Mac), đọc lại lúc mở (GET /sm/khac). PROD: che, Show từng key.
function changesBox(s, p) {
  const read = (one) => JIG.get(`/sm/khac?env=${encodeURIComponent(s.env)}&profile=${encodeURIComponent(p.id)}&secret=${encodeURIComponent(s.name)}${one ? `&field=${encodeURIComponent(one)}` : ''}`);
  const KIND = { them: ['ok', 'added'], doi: ['warn', 'changed'], bot: ['err', 'removed'] };
  const val = (r, k, none) => (r.an ? '<span class="sm-cval sm-val off">••••</span>' : k in r ? `<span class="sm-cval">${r[k] ? esc(r[k]) : '<span class="faint">(empty)</span>'}</span>` : `<span class="faint">${none}</span>`);
  const cells = (r) => `<span class="sm-vkey"><code class="sm-kname">${esc(r.ten)}</code><span class="badge ${KIND[r.loai][0]}">${KIND[r.loai][1]}</span>${r.an ? `<button class="btn ghost sm" data-show>${icon('eye')}Show</button>` : ''}</span>${val(r, 'cu', 'not on AWS')}${val(r, 'moi', 'not in the file, push deletes it')}`;
  return JIG.modal({
    title: `Changes in ${esc(leaf(s.name))} (${esc(s.env)})`, width: 940, body: '<div data-vbody><span class="spin" role="status" aria-label="Reading from AWS"></span></div>',
    async onMount(m) {
      const box = m.querySelector('[data-vbody]'), k = await read();
      if (k.loi) { box.innerHTML = errCard(k.loi, false); return; }
      if (!k.hang.length) { box.innerHTML = `<div class="empty">${icon('check')}<b>The file matches AWS</b></div>`; return; }
      box.innerHTML = `<div class="card"><div class="row head sm-vrow"><span>Key</span><span>Old value · AWS</span><span>New value · file on this Mac</span></div><div class="list">${k.hang.map((r) => `<div class="row sm-vrow" data-f="${esc(r.ten)}">${cells(r)}</div>`).join('')}</div></div>`;
      box.onclick = async (e) => {
        const b = e.target.closest('[data-show]'); if (!b) return;
        const at = b.closest('[data-f]'), ten = at.dataset.f; b.disabled = true;
        const one = await read(ten), r = (one.hang || [])[0];
        if (!r) { b.disabled = false; JIG.toast(esc(one.loi || 'AWS already has this value.'), one.loi ? 'err' : 'info'); return; }
        at.innerHTML = cells(r);
      };
    },
  });
}

// Ngăn kéo key (FR-203, M-SM12): value của mọi key, đọc một lần từ FILE ĐÃ FETCH trên Mac qua cầu (GET /sm/gia-tri, không gọi AWS).
// Sửa value ở đây dùng chung bản nháp DRAFT với Fill secrets; Save chỉ ghi field của secret này vào tệp. q: chữ ở ô search của danh sách; onSave(): tệp vừa đổi.
function keysDrawer(s, p, onFetch, { q = '', onSave } = {}) {
  const fit = (i) => { i.style.height = 'auto'; i.style.height = Math.min(120, i.scrollHeight + 2) + 'px'; }; // ô value cao theo nội dung; hàng đang bị lọc thì đo lại khi hiện
  const f = s.fetched, keys = s.keys || [], path = s.path, hid = String(s.env).toUpperCase() === 'PROD'; // AC-384 (D-79): value PROD che, Show từng field
  const E = String(s.env).toUpperCase(), prevFrame = envNow, find = keys.some((k) => k.toUpperCase().includes(q.trim().toUpperCase())) ? q.trim() : ''; // chữ chỉ khớp tên secret thì không lọc key
  const miss = f ? keys.filter((k) => !f.keys.includes(k)) : [];
  const d = JIG.drawer({ title: `<code>${esc(s.name)}</code>`, sub: `profile ${esc(p.id)} · ${keys.length} keys on AWS · updated ${ago(s.upd)}`, width: 900, actions: `<button class="btn sm" data-arn>${icon('copy')}Copy ARN</button>`, onClose: () => { envNow = prevFrame; JIG.frameEnv && JIG.frameEnv(); } });
  envNow = () => (d.root.isConnected ? E : prevFrame()); JIG.frameEnv && JIG.frameEnv();
  const src = f
    ? `<div class="callout ${miss.length ? '' : 'info'} sm-sec">${icon(miss.length ? 'alert' : 'folder')}<div class="sm-src"><div>Values from the local file · fetched ${JIG.ago(f.phut)}</div><code title="${esc(path)}">${esc(path)}</code><div class="sm-src-sub">${miss.length ? `${miss.length} key${miss.length > 1 ? 's are' : ' is'} on AWS but not in the local file. Fetch again to get ${miss.length > 1 ? 'them' : 'it'}.` : 'Jig reads the local file, not AWS. Fetch again if the secret changed on AWS.'}</div></div>${miss.length ? `<button class="btn sm" data-refetch>${icon('download')}Fetch again</button>` : ''}</div>`
    : `<div class="callout sm-sec">${icon('lock')}<div class="sm-src"><div><b>Not fetched yet</b></div><div class="sm-src-sub">Values are read from the local file <code>${esc(path)}</code>. Fetch first to see them.</div></div><button class="btn sm primary" data-refetch>${icon('download')}Fetch</button></div>`;
  d.el.innerHTML = `${src}<div data-verr></div>
    <label class="search sm-kq">${icon('search')}<input class="input" placeholder="Filter keys" data-kq value="${esc(find)}"></label>
    <div class="card stagger" data-keys>${keys.map((k, i) => `<div class="row sm-krow" style="--i:${i}" data-k="${esc(k)}"><span class="sm-kcell"><code class="sm-kname">${esc(k)}</code><button class="btn ghost sm icon" data-ck data-tip="Copy key" aria-label="Copy key ${esc(k)}">${icon('copy')}</button></span><span class="tag sm-kind">${kindOf(k)}</span>
      <span class="sm-kcell">${f && miss.includes(k) ? '<span class="badge warn sm-notlocal">not in local file</span>' : `<span class="sm-val${hid && f ? ' off' : ''}" data-v>${hid && f ? '••••' : '—'}</span>`}${hid && f && !miss.includes(k) ? `<button class="btn ghost sm" data-show>${icon('eye')}Show</button>` : ''}<button class="btn ghost sm icon" data-cv hidden data-tip="Copy value" aria-label="Copy value of ${esc(k)}">${icon('copy')}</button></span></div>`).join('')}</div>
    <div class="sm-fl-foot" data-kfoot hidden><span class="faint" data-kcount></span><button class="btn ghost" data-kundo>Discard</button><button class="btn ${JIG.HIGH.has(E) ? 'danger' : 'primary'}" data-ksave>${icon('download')}Save to file</button></div>`;
  d.root.querySelector('[data-arn]').onclick = () => JIG.copy(s.arn, 'ARN copied');
  d.el.querySelector('[data-refetch]')?.addEventListener('click', () => { d.close(); onFetch(); });
  const kq = d.el.querySelector('[data-kq]'); kq.oninput = () => { const v = kq.value.trim().toUpperCase(); d.el.querySelectorAll('[data-k]').forEach((r) => { r.hidden = !r.dataset.k.toUpperCase().includes(v); }); d.el.querySelectorAll('[data-in]').forEach(fit); }; if (find) kq.oninput();
  d.el.querySelectorAll('[data-k]').forEach((r) => { r.querySelector('[data-ck]').onclick = () => JIG.copy(r.dataset.k, 'Key name copied'); });
  if (!f) return;
  const dr = () => draftOf(E).draft, mine = () => Object.keys(dr()).filter((x) => x.startsWith(s.name + '|')), fail = (t) => { d.el.querySelector('[data-verr]').innerHTML = t ? errCard(t, false) : ''; };
  const count = () => { const n = mine().length; d.el.querySelector('[data-kfoot]').hidden = !n; d.el.querySelector('[data-kcount]').textContent = `Fields to save to ${path.split('/').pop()}: ${n}`; };
  const vals = {}; // value của tệp đã đọc về trang (PROD: chỉ field đã Show)
  function view(r) {
    const k = r.dataset.k, id = s.name + '|' + k, v = r.querySelector('[data-v]'), c = r.querySelector('[data-cv]'), crlf = vals[k].includes('\r\n'); // textarea đổi CRLF thành LF: trả lại như tệp
    const now = () => (id in dr() ? dr()[id] : vals[k]);
    v.classList.remove('off');
    v.innerHTML = `<textarea class="input sm-kin" data-in rows="1" ${NAME_OK.test(k) ? '' : 'readonly'} placeholder="(empty)" aria-label="Value of ${esc(k)}" spellcheck="false" autocomplete="off"></textarea>`; // cầu chỉ ghi field tên [A-Z][A-Z0-9_]*
    const i = v.querySelector('[data-in]'), mark = () => { i.classList.toggle('sm-kmod', id in dr()); fit(i); };
    i.value = now(); mark();
    i.oninput = () => { const t = crlf ? i.value.replace(/\r?\n/g, '\r\n') : i.value; if (t === vals[k]) delete dr()[id]; else dr()[id] = t; mark(); count(); };
    i.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !i.value.includes('\n')) e.preventDefault(); }; // value một dòng: Enter không chèn xuống dòng, Shift+Enter thì có
    c.hidden = false; c.onclick = () => JIG.copy(now(), 'Value copied');
  }
  d.el.querySelector('[data-kundo]').onclick = () => { mine().forEach((x) => delete dr()[x]); fail(''); d.el.querySelectorAll('[data-k]').forEach((r) => { if (r.dataset.k in vals) view(r); }); count(); };
  d.el.querySelector('[data-ksave]').onclick = async (e) => {
    const b = e.currentTarget, sent = Object.fromEntries(mine().map((x) => [x.slice(s.name.length + 1), dr()[x]])), names = Object.keys(sent), tep = path.split('/').pop();
    const long = names.find((k) => sent[k].length > 8192); if (long) { fail(`${long} is longer than 8192 characters.`); return; }
    b.disabled = true;
    const t = await JIG.get('/sm/truong?env=' + encodeURIComponent(E.toLowerCase())), fs = ((t.service || []).find((x) => x.key === s.name) || {}).truong || []; // luật độ dài như Fill secrets
    const sh = fs.find((f) => f.ten in sent && tooShort(f, sent[f.ten]));
    if (sh) { b.disabled = false; fail(shortMsg(sh.ten, tooShort(sh, sent[sh.ten]), sh.min_byte)); return; }
    if (!await confirmSave(E, tep, names.length)) { b.disabled = false; return; }
    const r = await JIG.post('/sm/luu', { env: E.toLowerCase(), thay: { [s.name]: sent }, xac_nhan: E });
    b.disabled = false;
    if (r.loi) { fail(r.loi); return; }
    fail('');
    names.forEach((k) => { vals[k] = sent[k]; if (dr()[s.name + '|' + k] === sent[k]) delete dr()[s.name + '|' + k]; });
    d.el.querySelectorAll('[data-k]').forEach((x) => { if (x.dataset.k in sent) view(x); });
    count(); JIG.toast(`Saved ${plural(names.length, 'field', 'fields')} to <code>${esc(tep)}</code>`);
    if (onSave) onSave();
  };
  count();
  // PROD: cầu trả đúng một field mỗi lần Show (?field=); env khác đọc mọi value một lần
  const read = (one) => JIG.get(`/sm/gia-tri?env=${encodeURIComponent(s.env)}&secret=${encodeURIComponent(s.name)}${one ? `&field=${encodeURIComponent(one)}` : ''}`).then((res) => {
    if (res.loi) { // AC-382 (FR-238): không còn nút đăng nhập phiên PROD ở đây; ngăn kéo đọc tệp trên Mac, Sign in AWS ở thẻ profile
      d.el.querySelector('[data-verr]').innerHTML = errCard(res.loi, false);
      return; }
    d.el.querySelector('[data-verr]').innerHTML = '';
    d.el.querySelectorAll('[data-k]').forEach((r) => {
      const k = r.dataset.k;
      if (!r.querySelector('[data-v]') || !res.gt || !(k in res.gt)) return;
      vals[k] = res.gt[k]; r.querySelector('[data-show]')?.remove(); view(r);
    });
  });
  if (!hid) { read(); return; }
  d.el.querySelectorAll('[data-k]').forEach((r) => { const b = r.querySelector('[data-show]'); if (b) b.onclick = () => read(r.dataset.k); });
}

// ══ Tab Compare envs: so trường giữa hai env, chỉ tên + loại value (cầu 1.22 /sm/so-env, đủ loại kết luận của 1.22) ══
// Một hàng → các kết luận [mức, chữ]. Năm chữ của prototype; ba loại 1.22 thêm (empty on one side, same secret value, same value) giữ chữ 1.22.
function findings(r, A, B) {
  const out = [];
  for (const m of r.ket || []) {
    if (m === 'chi_a') out.push(['err', `missing in ${B}`]);
    else if (m === 'chi_b') out.push(['warn', `only in ${B}`]);
    else if (m === 'rong') out.push(['err', 'empty on one side']);
    else if (m === 'trung_bi_mat') out.push(['err', 'same secret value']);
    else if (m === 'nhac_env') { (r.nhac_b || []).forEach((x) => out.push(['err', `${B} value points to ${String(x).toUpperCase()}`])); (r.nhac_a || []).forEach((x) => out.push(['err', `${A} value points to ${String(x).toUpperCase()}`])); }
    else if (m === 'kieu') out.push(['warn', 'kind differs']);
    else if (m === 'trung') out.push(['warn', 'same value']);
    else if (m === 'khac') out.push(['ok', 'differs as expected']);
  }
  return out.length ? out : [['ok', 'differs as expected']];
}
const worst = (fs) => (fs.some((f) => f[0] === 'err') ? 'err' : fs.some((f) => f[0] === 'warn') ? 'warn' : 'ok');

function drawCompare(body) {
  const envs = ENVS, a0 = ui.cmpFrom && envs.includes(ui.cmpFrom) ? ui.cmpFrom : envs[0], b0 = envs.find((e) => e !== a0);
  body.innerHTML = `<div class="card card-pad sm-cmpbar">
      <label class="field"><span class="faint sm-lab">From</span><select class="select" data-a>${envs.map((e) => `<option ${e === a0 ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label>
      <button class="btn ghost icon sm-swapbtn" data-swap data-tip="Swap" aria-label="Swap environments">⇄</button>
      <label class="field"><span class="faint sm-lab">To</span><select class="select" data-b>${envs.map((e) => `<option ${e === b0 ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label>
      <button class="btn primary" data-go>${icon('share')}Compare</button>
      <p class="faint sm-cmpnote">Compares the newest secret file of each environment on this Mac, field by field. PROD values are hidden. Show one field at a time.</p>
    </div><div data-res></div>`;
  const A = body.querySelector('[data-a]'), B = body.querySelector('[data-b]'), res = body.querySelector('[data-res]');
  body.querySelector('[data-swap]').onclick = () => { [A.value, B.value] = [B.value, A.value]; };
  const run = async () => {
    const a = A.value, b = B.value; if (a === b) { JIG.toast('Choose two different environments', 'warn'); return; }
    res.innerHTML = `<div class="card card-pad" style="display:grid;gap:10px;margin-top:16px">${'<span class="skel" style="height:20px"></span>'.repeat(6)}</div>`;
    const k = await JIG.post('/sm/so-env', { env_a: a.toLowerCase(), env_b: b.toLowerCase() });
    if (k.loi) { res.innerHTML = `<div style="margin-top:16px">${errCard(k.loi + (/No secret file/.test(k.loi) ? await filesNote() : ''), false)}</div>`; return; }
    showCompare(res, k, run);
  };
  body.querySelector('[data-go]').onclick = run;
  if (ui.cmpFrom) { ui.cmpFrom = null; run(); }
}

// 1.22: Compare thiếu tệp thì nói luôn env nào có tệp trên Mac, khỏi thử từng cặp
async function filesNote() {
  const t = await JIG.get('/sm/tep'), c = [...new Set((t.tep || []).filter((f) => f.hien_tai || f.env === 'prod').map((f) => f.env.toUpperCase()))];
  return c.length === 0 ? ' No environment has a secret file on this Mac yet.' : c.length === 1 ? ` Only ${c[0]} has a secret file on this Mac.` : ` Secret files on this Mac: ${c.join(', ')}.`;
}

function showCompare(res, k, again) {
  const A = k.env_a.toUpperCase(), B = k.env_b.toUpperCase();
  const rows = (k.hang || []).map((r) => { const f = findings(r, A, B); return { r, f, w: worst(f), ka: r.a === 'missing' ? '—' : r.a, kb: r.b === 'missing' ? '—' : r.b }; });
  const cnt = (t) => rows.filter((x) => x.w === t).length;
  const add = [[k.env_b, 'chi_a'], [k.env_a, 'chi_b']].map(([d, m]) => [d, (k.hang || []).filter((h) => h.field && h.field !== '(value)' && !h.chuoi && (h.ket || []).includes(m))]).filter(([, l]) => l.length);
  // Value thật (M-SM12). PROD (an_a/an_b, AC-384): loại value + Show, cầu trả đúng field đó. Không có value (cả secret thiếu) thì còn loại value như trước.
  const cell = (r, side, kind) => (typeof r['v' + side] === 'string' && r['v' + side] ? `<span class="sm-cval">${esc(r['v' + side])}</span>`
    : r['an_' + side] ? `<span class="sm-cval sm-hid"><span class="tag">${esc(kind)}</span><button class="btn ghost sm" data-show="${side}">${icon('eye')}Show</button></span>` : `<span class="tag">${esc(kind)}</span>`);
  let shownAll = false;
  const draw = (all) => {
    shownAll = all;
    const ds = rows.filter((x) => all || x.w !== 'ok');
    res.innerHTML = `<div class="sm-sum stagger"><div class="sm-stat err" style="--i:0"><b>${cnt('err')}</b><span>must fix</span></div><div class="sm-stat warn" style="--i:1"><b>${cnt('warn')}</b><span>review</span></div><div class="sm-stat ok" style="--i:2"><b>${cnt('ok')}</b><span>differ as expected</span></div><label class="sm-sw" style="margin-left:auto"><input type="checkbox" class="switch" data-all ${all ? 'checked' : ''}>Show expected differences</label>${add.map(([d, l]) => `<button class="btn sm" data-add="${esc(d)}">${icon('plus')}Add ${l.length} missing field${l.length > 1 ? 's' : ''} to ${esc(d.toUpperCase())}</button>`).join('')}</div>
      <div class="card"><div class="row head sm-crow"><span>Secret</span><span>Field</span><span>${esc(A)}</span><span>${esc(B)}</span><span>Finding</span></div><div class="list stagger">${ds.map((x, i) => `<div class="row sm-crow" style="--i:${Math.min(i, 20)}" data-ix="${i}"><code title="${esc(x.r.secret)}">${esc(leaf(x.r.secret))}</code><code>${esc(x.r.field || '(whole secret)')}</code>${cell(x.r, 'a', x.ka)}${cell(x.r, 'b', x.kb)}<span>${x.f.map((f) => `<span class="badge ${f[0]}">${esc(f[1])}</span>`).join(' ')}${x.r.chuoi ? ` <span class="faint">not key–value, read as ${esc(x.r.chuoi.join(' · '))}</span>` : ''}</span></div>`).join('')}</div></div>`;
    res.querySelector('[data-all]').onchange = (e) => draw(e.target.checked);
    res.querySelectorAll('[data-show]').forEach((b) => { b.onclick = async () => { // AC-384: Show một field PROD, chỉ ô đó
      const x = ds[+b.closest('[data-ix]').dataset.ix], side = b.dataset.show, env = side === 'a' ? k.env_a : k.env_b;
      const g = await JIG.get(`/sm/gia-tri?env=${encodeURIComponent(env)}&secret=${encodeURIComponent(x.r.secret)}&field=${encodeURIComponent(x.r.field || '(value)')}`);
      const one = g.gt && Object.values(g.gt)[0];
      if (g.loi || typeof one !== 'string') { JIG.toast(esc(g.loi || 'Could not read the value.'), 'err'); return; }
      x.r['v' + side] = one; delete x.r['an_' + side]; draw(shownAll);
    }; });
    res.querySelectorAll('[data-add]').forEach((b) => { b.onclick = () => addMissing(k, b.dataset.add, add.find(([d]) => d === b.dataset.add)[1], again); });
  };
  draw(false);
}

// Add missing fields (1.22 FR-105, Q-M6 giữ; M-SM13): thêm field env kia có mà env đích chưa có. Thấy đủ key và value nguồn; ô đích điền sẵn value đã đổi tên env nguồn sang env đích.
// Để nguyên value nguồn thì cầu chép thẳng từ tệp (giữ kiểu, xuống dòng); value khác thì gửi chữ trong ô.
const addHow = (x) => (x.goc === null ? (x.gt ? 'moi' : 'chep') : x.gt === x.goc ? 'chep' : 'moi');
const addReady = (x) => (addHow(x) === 'chep' || !!x.gt.trim()); // AC-385 (Q2-4 b2): value PROD chưa Show (goc null) vẫn chép ở cầu như field thường, kể cả field bí mật
// AC-351: hàng mang data-r, không data-i — JIG.modal (ui/jig.js) bắt click theo closest('[data-i]') = nút chân hộp; data-i trong thân là bấm hàng 0 = Cancel, hàng 1 = Add to file.
async function addMissing(k, dich, items, again) {
  const src = dich === k.env_b ? k.env_a : k.env_b, S = src.toUpperCase(), D = dich.toUpperCase(), side = src === k.env_a ? 'a' : 'b';
  const rows = items.map((h) => ({ h, on: true, goc: typeof h['v' + side] === 'string' ? h['v' + side] : null, gt: h.goi_y || '' })); // nguồn PROD: goc null tới khi Show (AC-384)
  const v = await JIG.modal({
    title: `Add missing fields to ${esc(D)}`, width: 1240, danger: D === 'PROD',
    body: `<div class="sm-amod"><p class="muted">Adds the fields that are in ${esc(S)} but not in ${esc(D)}. The ${esc(D)} value starts from the ${esc(S)} value, with ${esc(S)} names changed to ${esc(D)}. Check each one before you add it. Nothing is pushed to AWS.</p>
      <div class="card"><div class="row head sm-arow"><span></span><span>Field</span><span>${esc(S)} value</span><span>${esc(D)} value</span></div><div class="list">${rows.map((x, i) => `<div class="row sm-arow" data-r="${i}"><input type="checkbox" class="check" checked aria-label="Add ${esc(x.h.field)} of ${esc(x.h.secret)}">
        <span class="sm-akey"><code>${esc(x.h.field)}</code><span class="faint" title="${esc(x.h.secret)}">${esc(leaf(x.h.secret))}</span><span>${x.h.bi_mat ? '<span class="badge warn">secret</span>' : ''}<span class="badge info" data-sw ${x.goc !== null && x.gt !== x.goc ? '' : 'hidden'}>${esc(S)} → ${esc(D)}</span></span></span>
        <span class="sm-cval">${x.goc === null ? `<span class="faint">Hidden</span> <button class="btn ghost sm" data-show>${icon('eye')}Show</button>` : x.goc ? esc(x.goc) : '<span class="faint">(empty)</span>'}</span>
        <textarea class="input" data-v rows="${Math.min(8, Math.max(2, Math.ceil(x.gt.length / 44), x.gt.split('\n').length))}" placeholder="${x.goc === null ? `Empty: copy from ${esc(S)}` : `value for ${esc(D)}`}" autocomplete="off" spellcheck="false" aria-label="${esc(D)} value of ${esc(x.h.field)} in ${esc(x.h.secret)}">${esc(x.gt)}</textarea></div>`).join('')}</div></div>
      ${JIG.HIGH.has(D) ? `<div class="field" style="margin-top:14px"><label>Type <code>${esc(D)}</code> to confirm</label><input class="input" data-gate autocomplete="off" spellcheck="false"></div>` : ''}</div>`,
    actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: 'Add to file', kind: D === 'PROD' ? 'danger' : 'primary', value: true }],
    onMount(m) {
      const b = [...m.querySelectorAll('.modal-foot .btn')].pop(), g = m.querySelector('[data-gate]');
      const ok = () => { const on = rows.filter((x) => x.on); b.disabled = !on.length || !on.every(addReady) || (g && g.value.trim() !== D); };
      m.querySelectorAll('.sm-arow[data-r]').forEach((r) => { // AC-351: data-r, không data-i
        const x = rows[+r.dataset.r], i = r.querySelector('[data-v]'); let was = x.gt;
        i.style.height = Math.min(220, i.scrollHeight + 2) + 'px'; // cao theo value, kéo được thêm
        r.querySelector('.check').onchange = (e) => { x.on = e.target.checked; ok(); };
        i.oninput = () => { x.gt = i.value; r.querySelector('[data-sw]').hidden = x.goc === null || was === x.goc || x.gt !== was; i.setAttribute('aria-invalid', String(!addReady(x))); ok(); };
        const sh = r.querySelector('[data-show]');
        if (sh) sh.onclick = async () => { // AC-384: Show value PROD của đúng hàng này; cầu kèm goi_y (tên env nguồn đổi sang env đích) khi ô đích còn trống
          const g = await JIG.get(`/sm/gia-tri?env=${encodeURIComponent(src)}&secret=${encodeURIComponent(x.h.secret)}&field=${encodeURIComponent(x.h.field)}&dich=${encodeURIComponent(dich)}`);
          const one = g.gt && g.gt[x.h.field];
          if (g.loi || typeof one !== 'string') { JIG.toast(esc(g.loi || 'Could not read the value.'), 'err'); return; }
          x.goc = one; sh.parentNode.textContent = one || '(empty)';
          if (!x.gt && typeof g.goi_y === 'string') { x.gt = was = g.goi_y; i.value = x.gt; }
          r.querySelector('[data-sw]').hidden = was === x.goc || x.gt !== was; ok();
        };
      });
      g?.addEventListener('input', ok); ok();
    },
  });
  if (!v) return;
  const r = await JIG.post('/sm/them-thieu', { env_a: k.env_a, env_b: k.env_b, dich, dau: { [k.env_a]: k.tep_a.dau, [k.env_b]: k.tep_b.dau }, them: rows.filter((x) => x.on).map((x) => ({ secret: x.h.secret, field: x.h.field, cach: addHow(x), gt: addHow(x) === 'moi' ? x.gt : '' })), xac_nhan: D });
  if (r.loi) { JIG.toast(esc(r.loi), 'err'); return; }
  JIG.toast(esc(r.ket_qua));
  again();
}

// ══ Tab Config matrix: kết quả Compare with code mới nhất (cầu 1.22 /sm/ma-tran), service × env ══
const FIX = new Set(['bat_buoc_thieu', 'gia_tri_sai', 'mac_dinh_local']);
const GROUP_TEXT = { gia_tri_sai: 'breaks a rule', mac_dinh_local: 'code default only works locally', thieu_so_tham_chieu: 'set in another environment, not here', khong_mac_dinh: 'not set, code has no default', ngoai_bat_buoc: 'required, supplied externally', bi_mat_rong: 'empty secret', nham_moi_truong: 'points to another environment', co_dieu_kien: 'conditionally required', bat_buoc_canh_bao: 'required by code, missing (warning)', mac_dinh_local_canh_bao: 'code default only works locally (warning)', khong_doc: '' };
// Ô của ma trận → [mức, glyph, chữ] theo prototype; ◌ «set, not checked» của 1.22 giữ chữ 1.22 (L2).
function cellOf(o) {
  if (!o) return ['', '—', 'not compared yet'];
  if (o.nhan === 'repo_trong' || o.nhan === 'khong_so') return ['', '—', REPO_TAG[o.nhan][0]]; // FR-144 (1.22): repo trống, khuôn chưa hỗ trợ là nhãn, không phải ô lỗi
  const c = cellBase(o); if (o.nhan === 'mot_phan') c[2] += ' · partial'; // web build-time: so mức chỉ tên
  return c;
}
// AC-779: việc còn phải sửa của ô. Key vừa lưu vào tệp thì không còn thiếu, dù lượt so cũ còn ghi, trừ khi đang trống; value sai luật thì vẫn nêu.
// vd: ds [A thiếu, B thiếu, C thiếu], chua_day ['A', 'C'], trong ['C'] → [B, C]
const toFix = (o) => (o.ds || []).filter((x) => FIX.has(x.nhom) && (x.nhom === 'gia_tri_sai' || !(o.chua_day || []).includes(x.bien) || (o.trong || []).includes(x.bien)));
function cellBase(o) {
  if ((o.chua_day || []).length) { // lưu vào tệp mà chưa đẩy: còn việc phải sửa thì nói việc đó trước
    const fix = toFix(o); if (!fix.length) return ['run', icon('upload'), 'saved, not pushed to AWS'];
    return cellBase({ tt: fix.every((x) => x.nhom === 'gia_tri_sai') ? 'luat' : 'loi' });
  }
  if (o.day && !o.day.nap) return ['run', icon('clock'), 'pushed, deploy to load'];
  if (o.tt === 'loi') return ['err', icon('x'), 'missing'];
  if (o.tt === 'luat') return ['err', icon('shield'), 'breaks a rule'];
  if (o.tt === 'vua') return ['warn', icon('alert'), 'review'];
  if (o.tt === 'chua_kiem') return ['', icon('info'), 'set, not checked'];
  return ['ok', icon('check'), 'OK'];
}

// Phát hiện đã bỏ qua của ô (1.22 FR-98: biến, lý do, người, ngày), dưới các phát hiện còn lại
const ignored = (o) => ((o && o.bo_qua) || []).map((b) => `<div class="sm-det-i sm-det-ig"><code>${esc(b.bien)}</code><span class="muted">ignored: ${esc(b.ly_do)} <span class="faint">(${esc([b.nguoi, b.ngay].filter(Boolean).join(', '))})</span></span></div>`).join('');

// FR-222 (AC-340): cột là env của bộ chọn env chung (envSel); All = mọi env. Errors only, Compare with code chỉ trên cột đang hiện.
const mxEnvs = () => { const sel = envSel(); return ENVS.filter((e) => envOn(sel, e)); };
async function drawMatrix(body) {
  let envs = mxEnvs();
  const det0 = `<div class="empty" style="padding:24px">${icon('info')}<span>Click a cell to see what is wrong and where to fix it.</span></div>`;
  body.innerHTML = `<div class="toolbar"><span class="muted" style="font-size:var(--fs-sm)">Each cell is the latest <b>Compare with code</b> of that environment. Values are not shown.</span><div class="grow"></div>${ENVS.length > 1 ? '<span data-envslot></span>' : ''}<label class="sm-sw"><input type="checkbox" class="switch" data-err>Errors only</label><button class="btn" data-run>${icon('refresh')}Compare with code</button></div>
    <div class="sm-mx-wrap"><div class="card sm-mx" style="--n:${envs.length}"><div class="sm-mx-row sm-mx-head" data-mxhead></div><div class="stagger" data-rows></div></div>
    <div class="card card-pad sm-mx-det" data-det>${det0}</div></div>`;
  const rowsEl = body.querySelector('[data-rows]'), det = body.querySelector('[data-det]'), runB = body.querySelector('[data-run]'), mx = body.querySelector('.sm-mx'), headEl = body.querySelector('[data-mxhead]');
  const head = () => { mx.style.setProperty('--n', envs.length); headEl.innerHTML = `<span>Service</span>${envs.map((e) => `<span>${envDot(e)}${esc(e)}</span>`).join('')}`; };
  head();
  let M = { hang: [] };
  const cell = (s, e) => cellOf(((M.hang.find((h) => h.service === s) || {}).o || {})[e.toLowerCase()]);
  const draw = (errOnly) => {
    if (!M.hang.length) { // D-56: chưa có kết quả Compare with code (hay Project tắt Compare): vẫn mở được Fill secrets
      rowsEl.innerHTML = `<div class="empty sm-mx-none">${icon('activity')}<b>${CMP_OFF ? 'Compare with code is off for this project' : 'No Compare with code yet'}</b><span>${CMP_OFF ? 'No repo Jig can compare. Rescan its code in Setup › Workspaces › All projects › Edit. You can still fill the secret files by hand.' : 'Run Compare with code to see what each service needs.'}</span><button class="btn sm" data-fill0>${icon('tool')}Fill secrets</button></div>`;
      rowsEl.querySelector('[data-fill0]').onclick = () => fillDrawer({ env: envs[0] || ENVS[0] }); return;
    }
    rowsEl.innerHTML = M.hang.map((h) => h.service).filter((s) => !errOnly || envs.some((e) => cell(s, e)[0] === 'err')).map((s, i) => `<div class="sm-mx-row" style="--i:${i}"><span class="sm-mx-svc">${esc(s)}</span>${envs.map((e) => { const [k, g, l] = cell(s, e); return `<button class="sm-mx-c ${k}" data-s="${esc(s)}" data-e="${esc(e)}" data-tip="${esc(l)}">${g}</button>`; }).join('')}</div>`).join('');
  };
  const read = async () => { const k = await JIG.get('/sm/ma-tran'); if (k.loi) { rowsEl.innerHTML = errCard(k.loi, false); return false; } M = k; const ce = body.querySelector('[data-err]'); if (!ce) return false; draw(ce.checked); return true; };
  await read();
  // FR-222: đổi env ở đây là đổi lựa chọn chung (tab Secrets, Files theo); chỉ vẽ lại cột, không đọc lại /sm/ma-tran
  const fseg = ENVS.length > 1 ? envFilter(() => { envs = mxEnvs(); head(); det.innerHTML = det0; draw(body.querySelector('[data-err]').checked); }) : null;
  if (fseg) body.querySelector('[data-envslot]').replaceWith(fseg);
  if (ui.cell) { const c = ui.cell; ui.cell = null; if (fseg && !envs.includes(c.e) && ENVS.includes(c.e)) fseg.pick(''); setTimeout(() => rowsEl.querySelector(`[data-s="${CSS.escape(c.s)}"][data-e="${CSS.escape(c.e)}"]`)?.click(), 0); } // mở thẳng ô của env đang ẩn → All
  body.querySelector('[data-err]').onchange = (e) => draw(e.target.checked);
  // 1.22 (Q-M4 không bỏ): ←→↑↓ đi giữa các ô, Enter mở chi tiết (nút)
  rowsEl.onkeydown = (ev) => {
    const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[ev.key], b = ev.target.closest && ev.target.closest('.sm-mx-c'); if (!d || !b) return;
    const g = [...rowsEl.querySelectorAll('.sm-mx-row')].map((r) => [...r.querySelectorAll('.sm-mx-c')]), r = g.findIndex((x) => x.includes(b)), n = (g[r + d[0]] || [])[g[r].indexOf(b) + d[1]];
    if (n) { ev.preventDefault(); n.focus(); }
  };
  rowsEl.onclick = async (e) => {
    const c = e.target.closest('[data-s]'); if (!c) return; rowsEl.querySelectorAll('.sm-mx-c.on').forEach((x) => x.classList.remove('on')); c.classList.add('on');
    const S = c.dataset.s, E = c.dataset.e, o = ((M.hang.find((h) => h.service === S) || {}).o || {})[E.toLowerCase()], [k, g, l] = cell(S, E);
    const ds = (o && o.ds) || [];
    let where = {};
    if (ds.some((x) => x.nhom === 'bat_buoc_thieu')) { const v = await JIG.get(`/sm/vi-tri?env=${encodeURIComponent(E.toLowerCase())}&service=${encodeURIComponent(S)}`); where = v.vi_tri || {}; }
    const line = (x) => {
      if (x.nhom === 'chua_day') return ((o.trong || []).includes(x.bien) ? 'cleared' : 'saved') + ' in the file on this Mac, not pushed to AWS yet';
      if (x.nhom === 'bat_buoc_thieu') { const p = (where[x.bien] || [])[0]; return p ? html`read by code at <code>${p.tep}:${p.dong}</code>, not in the file` : 'read by code, not in the file'; }
      if (x.nhom === 'khong_doc') return x.chu;
      return (GROUP_TEXT[x.nhom] || x.nhom) + (x.chi_tiet && x.nhom === 'gia_tri_sai' ? ': ' + x.chi_tiet : '');
    };
    const wait = (o && o.chua_day) || [], left = wait.length ? ds.filter((x) => !FIX.has(x.nhom) || toFix(o).includes(x)) : ds; // AC-779: key chưa đẩy và phát hiện còn lại cùng hiện
    const items = [...left, ...wait.map((b) => ({ nhom: 'chua_day', bien: b }))], sent = k === 'run' && !wait.length;
    const fillBtn = '<div class="sm-det-act"><button class="btn sm" data-fix>' + icon('tool') + 'Fill in Secrets</button></div>'; // D-56: ô OK, chưa so cũng mở được Fill secrets (Q-M4)
    const ign = ds.filter((x) => x.bien && x.nhom !== 'nguon_ngoai' && !(E === 'PROD' && FIX.has(x.nhom))); // 1.22: PROD không bỏ qua phát hiện phải sửa
    det.innerHTML = `<div class="sm-det-h">${envDot(E)}<b>${esc(S)}</b><span class="faint">${esc(E)}</span><span class="badge ${k}">${g} ${esc(l)}</span></div>
      ${k === 'ok' || (k === '' && (!o || REPO_TAG[o.nhan])) ? `<p class="muted">${k === 'ok' ? 'Every variable the code reads is set and passes its rules.' : !o ? 'This environment has not been compared with code yet.' : esc(o.ly_do || REPO_TAG[o.nhan][2])}</p>${ignored(o) ? `<div class="list">${ignored(o)}</div>` : ''}${fillBtn}` : `${sent ? '<p class="muted">pushed, the service must be redeployed</p>' : ''}<div class="list">${items.map((x) => `<div class="sm-det-i"><code>${esc(x.bien || '')}</code><span class="muted">${x.nhom === 'bat_buoc_thieu' ? line(x) : esc(line(x))}</span></div>`).join('')}${o && o.tt === 'chua_kiem' ? (o.chua_kiem || []).map((b) => `<div class="sm-det-i"><code>${esc(b)}</code><span class="muted">set, not checked</span></div>`).join('') : ''}${ignored(o)}</div>
      <div class="sm-det-act"><button class="btn sm" data-fix>${icon('tool')}Fill in Secrets</button>${ign.length ? '<button class="btn ghost sm" data-ign>Ignore with a reason</button>' : ''}</div>`}`;
    det.classList.remove('flash'); void det.offsetWidth; det.classList.add('flash');
    det.querySelector('[data-fix]')?.addEventListener('click', () => fillDrawer({ env: E, service: S, field: (items.find((x) => x.bien) || {}).bien || '' }));
    det.querySelector('[data-ign]')?.addEventListener('click', () => ignoreFlow(S, E, ign, async () => { await read(); rowsEl.querySelector(`[data-s="${CSS.escape(S)}"][data-e="${CSS.escape(E)}"]`)?.click(); })); // 1.22: chi tiết còn mở, thấy phát hiện đã bỏ qua
  };
  // Compare with code: một lượt mỗi lần như 1.22 (cầu chỉ chạy một phép so), lần lượt từng env có tệp, chế độ build; chế độ main và bảng theo service ở ngăn kéo Fill secrets › Compare with code (D-46)
  runB.onclick = async () => {
    const run = envs.slice(); // FR-222: chỉ env đang hiện (All = mọi env); đổi bộ chọn giữa chừng không đổi lượt đang chạy
    runB.disabled = true; runB.innerHTML = '<span class="spin"></span>Pulling code of ' + M.hang.length + ' services…';
    rowsEl.querySelectorAll('.sm-mx-c').forEach((c, i) => { c.style.animationDelay = (i % run.length) * 60 + 'ms'; c.classList.add('sm-scan'); });
    const done = [], skipped = [];
    for (const e of run) {
      const r = await JIG.post('/sm/doi-chieu', { env: e.toLowerCase(), che_do: 'build' });
      if (r.loi) { skipped.push(`${e}: ${r.loi}`); continue; }
      for (let t = 0; t < 400; t++) { await JIG.sleep(1500); const v = await JIG.get(`/sm/doi-chieu?env=${encodeURIComponent(e.toLowerCase())}&che_do=build`); if (!v.dang) break; }
      done.push(e);
    }
    rowsEl.querySelectorAll('.sm-mx-c').forEach((c) => c.classList.remove('sm-scan')); runB.disabled = false; runB.innerHTML = icon('refresh') + 'Compare with code';
    await read();
    if (done.length) JIG.toast('Compared code with the secret files of ' + done.map(esc).join(', '));
    if (skipped.length) JIG.toast(esc(skipped.join(' · ')), 'warn');
  };
}

// Ignore with a reason (FR-98 của 1.22): chọn biến, ghi lý do ≥ 3 ký tự; cầu ghi .jig/ignore.json. PREPROD, PROD gõ tên env (FR-171; cầu kiểm /sm/bo-qua theo ENV_FROM)
async function ignoreFlow(svc, env, ds, after) {
  const names = [...new Set(ds.map((x) => x.bien))];
  let pick = names[0], why = '', typed = '';
  const v = await JIG.modal({
    title: `Ignore a finding on ${esc(svc)} · ${esc(env)}`, width: 520,
    body: `<div class="field"><label>Variable</label><select class="select" data-b>${names.map((n) => `<option>${esc(n)}</option>`).join('')}</select></div><div class="field" style="margin-top:14px"><label>Reason</label><input class="input" data-r maxlength="300" autocomplete="off"></div><p class="faint" style="font-size:var(--fs-xs)">Written to <code>.jig/ignore.json</code> in the devops repo; commit it to share.</p>${JIG.HIGH.has(env) ? `<div class="field" style="margin-top:14px"><label>Type <code>${esc(env)}</code> to confirm</label><input class="input" data-gate autocomplete="off" spellcheck="false"></div>` : ''}`,
    actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: 'Ignore', kind: JIG.HIGH.has(env) ? 'danger' : 'primary', value: true }],
    onMount(m) { const b = [...m.querySelectorAll('.modal-foot .btn')].pop(), s = m.querySelector('[data-b]'), r = m.querySelector('[data-r]'), g = m.querySelector('[data-gate]'); const ok = () => { pick = s.value; why = r.value.trim(); typed = g ? g.value.trim() : env; b.disabled = why.length < 3 || typed !== env; }; s.onchange = ok; r.oninput = ok; g?.addEventListener('input', ok); ok(); setTimeout(() => r.focus(), 50); },
  });
  if (!v) return;
  const r = await JIG.post('/sm/bo-qua', { bien: pick, service: svc, env: env.toLowerCase(), ly_do: why, xac_nhan: typed });
  if (r.loi) { JIG.toast(esc(r.loi), 'err'); return; }
  JIG.toast(esc(r.ket_qua)); after();
}

// ══ Fill secrets, Compare with code, Paste JSON (D-23, D-46, D-47): ngăn kéo dựng bằng component Midnight (drawer, .tabs, .row, .input, .btn, .badge, .callout),
// thay trang 1.22 trong iframe. Không ô Confirmation code (Q-M2); ghi ở PREPROD, PROD gõ tên env (FR-171). Value đi qua trang ở đây như 1.22 (ngoại lệ thứ nhất của FR-18),
// trừ PROD (AC-394, FR-238, D-79): cầu trả gt null, an, ngan; Show đọc một field qua /sm/gia-tri; Paste JSON hỏi /sm/so-truong field nào trùng (không value).
const FILTERS = [['can', 'Fields the code needs'], ['het', 'All fields'], ['trong', 'Empty fields only'], ['chua', 'Read by code, not in the file'], ['md', 'Has a code default']];
const REPO_TAG = { mot_phan: ['partial', 'warn', 'Browser app: Jig compares variable names only. Required and defaults are not read.'], repo_trong: ['empty repo', '', 'The repo has no code yet. Nothing to compare.'], khong_so: ['not compared', '', 'Jig cannot read env variables in this code yet.'] };
const repoTag = (n, why) => { const x = REPO_TAG[n]; return x ? `<span class="badge ${x[1]} sm-rtag" data-tip="${esc(why || x[2])}">${x[0]}</span>` : ''; };
const LAYER = { nang: 'err', vua: 'warn', ok: 'ok' };
const NAME_OK = /^[A-Z][A-Z0-9_]{0,99}$/;
const bytesOf = (v) => new TextEncoder().encode(String(v)).length;
const tooShort = (d, v) => { v = String(v || ''); return d && d.min_byte && v.trim() && bytesOf(v) < d.min_byte ? bytesOf(v) : 0; };
const fileShort = (d) => (d.an ? d.ngan || 0 : tooShort(d, d.gt)); // AC-394: value PROD che thì cầu tính số byte thiếu
const hiddenIn = (d, k, draft) => !!d.an && !(k in draft); // value của tệp chưa ở trang: PROD chưa Show, chưa gõ
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Generate (1.22, yêu cầu 23/11): giá trị sinh trên Mac bằng crypto.getRandomValues, điền vào ô như khi gõ; chưa gửi đi đâu cho tới Save to file
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const b64 = (u) => btoa(String.fromCharCode(...u));
const hex = (u) => [...u].map((x) => x.toString(16).padStart(2, '0')).join('');
const uuid4 = () => { const u = rnd(16); u[6] = (u[6] & 15) | 64; u[8] = (u[8] & 63) | 128; const h = hex(u); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
const PASS_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#%+-.:=?@^_~';
const password = (n) => { const o = []; while (o.length < n) { const x = rnd(1)[0]; if (x < 256 - (256 % PASS_CH.length)) o.push(PASS_CH[x % PASS_CH.length]); } return o.join(''); };
const GEN = [['32 random bytes · base64', 'Most keys: 44 characters, 32 bytes of randomness', () => b64(rnd(32))], ['32 random bytes · hex', '64 characters 0-9a-f', () => hex(rnd(32))],
  ['64 random bytes · base64', '88 characters, for signing keys that need more', () => b64(rnd(64))], ['UUID', 'Random v4 UUID', uuid4], ['Password · 24 characters', 'Letters, digits and symbols, no quotes or spaces', () => password(24)]];
function genMenu(btn, input, label) {
  const esc_ = (e) => { if (e.key === 'Escape' && btn.hasAttribute('data-pop')) { removeEventListener('keydown', esc_, true); btn.setAttribute('aria-expanded', 'false'); setTimeout(() => btn.focus(), 0); } };
  addEventListener('keydown', esc_, true); // trước popKey của JIG.popover: Esc đóng menu và trả con trỏ về nút Generate
  btn.setAttribute('aria-expanded', 'true');
  const p = JIG.popover(btn, `<div class="ag-menu sm-gen" role="menu">${GEN.map(([t, d], i) => `<button role="menuitem" data-act="${i}"><span class="sm-gen-t">${t}</span><span class="faint">${d}</span></button>`).join('')}</div>`, {
    width: 400, onClick: (a) => { removeEventListener('keydown', esc_, true); btn.setAttribute('aria-expanded', 'false'); input.value = GEN[+a][2](); input.oninput && input.oninput(); input.focus(); JIG.toast(`Generated a value for ${esc(label)} on this Mac. It is saved only when you click Save to file.`); },
  });
  p.onkeydown = (e) => { const l = [...p.querySelectorAll('button')], k = l.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(k + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); } };
  return p;
}

// Paste JSON (FR-123 của 1.22): đọc và xếp ngay trên trang, chữ dán không đi qua cầu; hỏng một chỗ là không điền gì
const unquote = (v) => { v = v.trim(); const q = v[0]; return v.length > 1 && (q === '"' || q === "'") && v.endsWith(q) ? v.slice(1, -1) : v; };
function parsePaste(t) {
  const s = String(t || '').trim(), gt = {}, none = ' Nothing was filled.';
  if (!s) return { loi: 'Paste JSON or KEY=value lines first.' };
  const add = (k, v, at) => (!NAME_OK.test(k) ? `${at}${k} is not a field name: use capital letters, digits and _.` : k in gt ? `${at}${k} appears twice.` : v.length > 8192 ? `${at}${k} is longer than 8192 characters.` : ((gt[k] = v), ''));
  if (s[0] === '{' || s[0] === '[') {
    let d; try { d = JSON.parse(s); } catch (e) { return { loi: `Not valid JSON (${e.message}).${none}` }; }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return { loi: 'JSON must be one object of "KEY": "value" pairs.' + none };
    for (const [k, v] of Object.entries(d)) { if (v !== null && typeof v === 'object') return { loi: `${k} has a nested value. Only flat "KEY": "value" pairs can be filled.${none}` }; const l = add(k, v === null ? '' : String(v), ''); if (l) return { loi: l + none }; }
  } else {
    const ls = s.split(/\r?\n/);
    for (let i = 0; i < ls.length; i++) {
      const x = ls[i].trim(); if (!x || x[0] === '#') continue;
      const m = x.replace(/^export\s+/, '').match(/^([A-Za-z_][A-Za-z0-9_.-]*)\s*=(.*)$/);
      if (!m) return { loi: `Line ${i + 1} is not KEY=value.${none}` };
      const l = add(m[1], unquote(m[2]), `Line ${i + 1}: `); if (l) return { loi: l + none };
    }
  }
  return Object.keys(gt).length ? { gt } : { loi: 'Nothing to fill.' };
}
// same: field mà cầu báo value trong tệp trùng value dán (/sm/so-truong, AC-394) — chỉ dùng cho field PROD còn che
function planPaste(s, gt, overwrite, draft, same = []) {
  return Object.entries(gt).map(([ten, v]) => {
    const d = s.truong.find((x) => x.ten === ten), k = s.key + '|' + ten, r = (ok, why) => ({ ten, ok, why });
    if (!v.trim()) return r(false, 'skipped: empty value');
    if (!d) return { ...r(false, 'Jig does not see the code reading this key'), ask: true }; // AC-779: hỏi từng key, không bỏ
    const hid = hiddenIn(d, k, draft), cur = hid ? '' : String(k in draft ? draft[k] : d.gt);
    if (tooShort(d, v)) return { ...r(false, `breaks a rule: ${bytesOf(v)} of ${d.min_byte} bytes`), block: true };
    if (hid ? !d.co : !cur.trim()) return r(true, d.moi ? 'fill a missing field' : 'fill an empty field');
    if (hid ? same.includes(ten) : cur === v) return r(false, 'skipped: same value already');
    if (!(k in draft) && (d.the || []).some(([, t]) => /^invalid value/.test(t))) return r(true, 'replace a value that breaks a rule');
    return overwrite ? r(true, 'replace the current value') : r(false, 'skipped: already has a value');
  }).sort((a, b) => !!b.ask - !!a.ask || b.ok - a.ok);
}

// Bản nháp theo env, sống qua đóng, mở ngăn kéo (đóng ngăn kéo không làm mất giá trị đã gõ); busy() của màn báo cho shell khi rời màn
const DRAFT = {}; // ENV → { draft: {'key|FIELD': value}, added: {key: [{ten, gt, loi}]}, sig }
const draftOf = (E) => (DRAFT[E] ||= { draft: {}, added: {}, sig: '' });
const addedOk = (dr) => Object.entries(dr.added).flatMap(([k, l]) => l.filter((x) => x.ten && !x.loi && x.gt.trim()).map((x) => [k, x.ten, x.gt]));
const unsaved = (dr) => Object.keys(dr.draft).length + addedOk(dr).length;
const unsavedAll = () => Object.values(DRAFT).reduce((n, dr) => n + unsaved(dr), 0);
const KEPT = new Set(); // 'ENV|secret|FIELD' vừa thêm và lưu: vẫn hiện ở bộ lọc mặc định tới khi tắt Jig (AC-779)
const confirmSave = (E, tep, n) => JIG.confirm({ title: `Save ${plural(n, 'field', 'fields')} to ${esc(tep)}`, danger: JIG.HIGH.has(E), confirm: 'Save to file', typeToConfirm: JIG.HIGH.has(E) ? E : undefined,
  body: `<p>Writes the edited values of <b>${esc(E)}</b> to <code>${esc(tep)}</code> on this Mac. The current file is kept as a <code>.backup-</code> copy. Nothing is pushed to AWS until you push it on the <b>Secrets</b> tab.</p>` });
const shortMsg = (f, b, min) => `${f} is ${b} bytes. The code requires at least ${min}. Nothing can be saved until it is fixed.`;
let envNow = () => ''; // env shell vẽ viền PROD (FR-171): env đang lọc ở tab Secrets hay ngăn kéo Keys, Fill đang mở

function fillDrawer({ env, service = '', field = '', view = 'fill' } = {}) {
  const st = { env: ENVS.includes(env) ? env : ENVS[0], loc: 'can', locHand: false, locAuto: false, q: '', K: null, turn: 0, mode: 'build', C: null, poll: null };
  const closed = new Set(JIG.store.get('sm-fill-closed', []));
  const keepClosed = () => JIG.store.set('sm-fill-closed', [...closed]);
  const prevFrame = envNow;
  const d = JIG.drawer({ title: view === 'code' ? 'Compare with code' : 'Fill secrets', sub: 'Values stay on this Mac; nothing is pushed until you push it on the Secrets tab', width: 1080, onClose: () => { clearTimeout(st.poll); envNow = prevFrame; JIG.frameEnv && JIG.frameEnv(); } });
  envNow = () => (d.root.isConnected ? st.env : prevFrame()); JIG.frameEnv && JIG.frameEnv();
  d.el.classList.add('sm-fl');
  d.el.innerHTML = '<div data-ftabs></div><div data-fview></div>';
  const viewEl = d.el.querySelector('[data-fview]');
  const tabs = JIG.tabs([{ id: 'fill', label: 'Fill secrets', icon: icon('pencil', 'sm-ti') }, { id: 'code', label: 'Compare with code', icon: icon('share', 'sm-ti') }],
    { active: view, onChange: (id) => { view = id; d.root.querySelector('.drawer-head h2').textContent = id === 'code' ? 'Compare with code' : 'Fill secrets'; drawView(); } });
  d.el.querySelector('[data-ftabs]').append(tabs.el);
  const envBar = () => localEnvTabs(ENVS, st.env, (e) => {
    const dr = draftOf(st.env);
    if (view === 'fill' && unsaved(dr)) {
      JIG.confirm({ title: 'Discard the values you entered?', danger: true, confirm: 'Discard', body: `<p>${plural(unsaved(dr), 'field', 'fields')} of ${esc(st.env)} are not saved yet. Changing the environment discards them.</p>` })
        .then((ok) => { if (ok) { delete DRAFT[st.env]; st.env = e; JIG.frameEnv && JIG.frameEnv(); drawView(); } else drawView(); });
      return;
    }
    st.env = e; JIG.frameEnv && JIG.frameEnv(); drawView();
  });
  const drawView = () => { clearTimeout(st.poll); if (view === 'code') drawCode(); else drawFill(); };

  // ── Fill secrets ──
  function drawFill() {
    viewEl.innerHTML = `<div class="toolbar sm-fl-bar"><span data-fseg></span>
      <select class="select" data-floc aria-label="Filter fields">${FILTERS.map(([v, t]) => `<option value="${v}" ${v === st.loc ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <label class="search">${icon('search')}<input class="input" data-fq placeholder="Search repos or fields" aria-label="Search repos or fields" value="${esc(st.q)}" spellcheck="false" autocomplete="off"></label>
      <div class="grow"></div><button class="btn ghost sm" data-fcol>Collapse all</button><button class="btn ghost sm" data-fexp>Expand all</button><button class="btn sm" data-fpaste>${icon('upload')}Paste JSON…</button></div>
      <p class="faint sm-fl-help">Each box shows the current value in the file on the Mac. Edit and save: only changed boxes are written, and nothing is pushed to AWS. Clearing a box deletes the value. Add field adds a new field to that repo's secret. Tags such as “code needs” and “code default” come from the latest Compare with code.</p>
      <div data-fchg></div><p class="faint sm-fl-note" data-fnote role="status" hidden></p><div data-fmsg></div>
      <div data-flist><div class="card card-pad">${'<span class="skel" style="height:20px;display:block;margin:8px 0"></span>'.repeat(5)}</div></div>
      <div class="sm-fl-foot"><span data-fcount>No fields edited</span><button class="btn primary" data-fsave disabled>${icon('download')}Save to file</button></div>`;
    viewEl.querySelector('[data-fseg]').append(envBar());
    const loc = viewEl.querySelector('[data-floc]'), q = viewEl.querySelector('[data-fq]');
    loc.onchange = () => { st.loc = loc.value; st.locHand = true; st.locAuto = false; list(); };
    q.oninput = () => { st.q = q.value; list(); };
    q.onkeydown = (e) => { if (e.key === 'Escape' && q.value) { e.preventDefault(); e.stopPropagation(); q.value = st.q = ''; list(); } };
    viewEl.querySelector('[data-fcol]').onclick = () => setAll(false);
    viewEl.querySelector('[data-fexp]').onclick = () => setAll(true);
    viewEl.querySelector('[data-fpaste]').onclick = () => pasteModal();
    viewEl.querySelector('[data-fsave]').onclick = save;
    readFill();
  }
  const msg = (kind, text) => { const m = viewEl.querySelector('[data-fmsg]'); if (m) m.innerHTML = text ? `<div class="callout ${kind} sm-fl-msg" role="status">${icon(kind === 'err' ? 'alert' : kind === 'info' ? 'check' : 'info')}<span>${text}</span></div>` : ''; };
  const sigOf = (k) => JSON.stringify([k.tep || '', k.sua_luc || 0, k.loi || '']);
  async function readFill(force = false) {
    const t = ++st.turn, E = st.env, k = await JIG.get('/sm/truong?env=' + encodeURIComponent(E.toLowerCase()));
    if (t !== st.turn || E !== st.env || view !== 'fill' || !d.root.isConnected) return;
    const dr = draftOf(E), sig = sigOf(k), changed = !!dr.sig && dr.sig !== sig && unsaved(dr) > 0 && !force;
    if (!changed) { if (dr.sig && dr.sig !== sig) { dr.draft = {}; dr.added = {}; } dr.sig = sig; }
    st.K = k;
    for (const s of k.service || []) { // AC-779: field thêm tay mà lượt so mới thấy mã đọc → value sang ô của field đó, không thành tên trùng
      const own = (x) => s.truong.some((f) => f.moi && f.ten === x.ten), add = dr.added[s.key] || [];
      add.filter((x) => own(x) && x.gt.trim()).forEach((x) => { dr.draft[s.key + '|' + x.ten] ??= x.gt; });
      if (add.some(own)) dr.added[s.key] = add.filter((x) => !own(x));
    }
    // tệp đổi khi đang có giá trị gõ dở (Fetch, Save ở chỗ khác): không bỏ bản nháp, nói ra và để người dùng nạp lại (1.22)
    const chg = viewEl.querySelector('[data-fchg]');
    chg.innerHTML = changed ? `<div class="callout sm-fl-msg" role="status">${icon('alert')}<span>The ${esc(E)} secret file on this Mac changed after you started editing. Your entered values are kept and not saved yet. Reload the file to see it; this discards them.</span><button class="btn sm" data-freload data-tip="Discards the values you entered">${icon('refresh')}Reload the file</button></div>` : '';
    chg.querySelector('[data-freload]')?.addEventListener('click', () => { delete DRAFT[E]; readFill(true); });
    if (!st.locHand && !k.loi) { if (!k.co_doi_chieu && st.loc === 'can') { st.loc = 'het'; st.locAuto = true; } else if (k.co_doi_chieu && st.locAuto) { st.loc = 'can'; st.locAuto = false; } viewEl.querySelector('[data-floc]').value = st.loc; }
    list();
    if (service) { const s = service, f = field; service = field = ''; jump(s, f); }
  }
  const notCompared = () => (CMP_OFF ? 'Compare with code is off for this project' : `${st.env} has not been compared with code yet`) + ', so Jig does not know which fields the code needs.';
  function note() {
    const K = st.K, el = viewEl.querySelector('[data-fnote]'), out = [...(K.ghi_chu || [])];
    if (K.service && !K.co_doi_chieu && st.loc !== 'can') out.push(notCompared() + ' All fields are shown.');
    const skip = Array.isArray(K.bo_qua) ? K.bo_qua.map((x) => x.ten) : [];
    if (skip.length) out.push(`${skip.join(', ')} ${skip.length === 1 ? 'holds' : 'hold'} a single value, not a set of fields, so Fill secrets does not list ${skip.length === 1 ? 'it' : 'them'}.`);
    el.hidden = !out.length; el.textContent = out.join(' ');
  }
  function list() {
    const K = st.K, box = viewEl.querySelector('[data-flist]'), E = st.env, dr = draftOf(E); if (!K || !box) return;
    if (K.loi) {
      viewEl.querySelector('[data-fnote]').hidden = true;
      const nofile = /No secret file|Fetch it first/.test(K.loi);
      box.innerHTML = `<div class="card"><div class="empty">${icon(nofile ? 'folder' : 'alert')}<b>${nofile ? (E === 'PROD' ? 'PROD has no working file on this Mac yet' : esc(K.loi)) : esc(K.loi)}</b><span>${nofile ? (E === 'PROD' ? 'Fetch PROD to write aws_secrets_prod.json; Fill secrets edits that file. Copies fetched by older Jig versions (aws_secrets_prod.fetch-&lt;time&gt;.json) are not edited.' : `Fetch ${esc(E)} on the Secrets tab to make the file, then fill it here.`) : ''}</span><button class="btn sm" data-fgo>${icon(nofile ? 'download' : 'refresh')}${nofile ? 'Go to Secrets' : 'Retry'}</button></div></div>`;
      box.querySelector('[data-fgo]').onclick = () => { if (nofile) { d.close(); JIG.secret.go('list'); } else readFill(true); };
      count(); return;
    }
    note();
    const loc = st.loc, find = st.q.trim().toUpperCase();
    const match = (s, f) => loc === 'het' || (loc === 'trong' && !f.co && !f.moi) || (loc === 'can' && (f.can || !!fileShort(f) || (f.the || []).some(([, t]) => /^invalid value/.test(t)) || (s.key + '|' + f.ten) in dr.draft || KEPT.has(`${E}|${s.key}|${f.ten}`))) || (loc === 'chua' && f.moi) || (loc === 'md' && !!f.mac_dinh);
    const cards = (K.service || []).map((s) => {
      const repo = !!find && (String(s.ten).toUpperCase().includes(find) || String(s.key).toUpperCase().includes(find));
      const fs = s.truong.filter((f) => match(s, f) && (!find || repo || f.ten.includes(find))), add = dr.added[s.key] || [];
      if (!fs.length && !add.length && ((find && !repo) || loc !== 'het')) return '';
      const inFile = s.truong.filter((f) => !f.moi), notIn = s.truong.filter((f) => f.moi), need = s.truong.filter((f) => f.can && !f.co).length, empty = inFile.filter((f) => !f.co).length;
      const open = !!find || !closed.has(s.ten);
      const a = fs.filter((f) => !f.moi), b = fs.filter((f) => f.moi);
      return `<section class="card sm-fl-card ${open ? '' : 'sm-fl-shut'}" data-svc="${esc(s.key)}" aria-label="${esc(s.ten)}">
        <div class="card-head sm-fl-head"><button class="btn ghost icon sm sm-fl-tw" data-ftw aria-expanded="${open}" aria-label="${open ? 'Collapse' : 'Expand'} ${esc(s.ten)}" data-tip="${open ? 'Collapse' : 'Expand'}">${icon('chevron')}</button>
          <h3 data-ftw>${esc(s.ten)}</h3>${repoTag(s.nhan)}<code class="faint sm-fl-key">${esc(s.key)}</code>
          <span class="sm-fl-cnt"><span class="badge">${inFile.length} in file</span>${need ? `<span class="badge err">${need} need a value</span>` : ''}${empty ? `<span class="badge warn">${empty} empty</span>` : ''}${notIn.length ? `<span class="badge">${notIn.length} read by code, not in file</span>` : ''}<span class="badge info" data-fed hidden></span></span>
          <div class="grow"></div><button class="btn ghost sm" data-fadd aria-label="Add field to ${esc(s.ten)}">${icon('plus')}Add field</button></div>
        <div class="list sm-fl-body" ${open ? '' : 'hidden'}>
          ${a.length ? `<div class="sm-fl-sub">In the file</div>${a.map((f) => rowHtml(s, f)).join('')}` : ''}
          ${b.length ? `<div class="sm-fl-sub">Read by code, not in the file</div>${b.map((f) => rowHtml(s, f)).join('')}` : ''}
          ${!s.co_doi_chieu && loc === 'het' && !find ? '<p class="faint sm-fl-hint">Run Compare with code to also list the fields the code reads with a default.</p>' : ''}
          <div data-fnew>${add.length ? '<div class="sm-fl-sub">New fields</div>' : ''}${add.map((x, i) => newHtml(s, x, i)).join('')}</div>
        </div></section>`;
    }).filter(Boolean);
    if (!cards.length && K.service) {
      box.innerHTML = loc === 'can' && !find ? `<div class="card"><div class="empty">${icon('check')}<b>${K.co_doi_chieu ? `Nothing to fill on ${esc(E)}` : 'Jig does not know which fields the code needs'}</b><span>${K.co_doi_chieu ? 'Every field the code needs has a value in the file.' : esc(notCompared())}</span><button class="btn sm" data-fall>Show all fields</button></div></div>`
        : `<div class="card"><div class="empty">${icon('search')}<b>No fields match the filter.</b></div></div>`;
      box.querySelector('[data-fall]')?.addEventListener('click', () => { st.loc = 'het'; st.locHand = true; viewEl.querySelector('[data-floc]').value = 'het'; list(); });
      count(); return;
    }
    box.innerHTML = `<div class="stagger">${cards.join('')}</div>`;
    box.querySelectorAll('[data-svc]').forEach((c) => wireCard(c, K.service.find((s) => s.key === c.dataset.svc)));
    count();
  }
  function tagsHtml(f) {
    const t = [];
    if (!f.co && !f.moi) t.push('<span class="badge">empty</span>');
    if (f.can) t.push(`<span class="badge ${f.canh_bao ? 'warn' : 'err'}">${f.canh_bao ? 'code needs (warning)' : f.khong_md ? 'code needs, no default' : f.moi ? 'code needs, no field yet' : 'code needs'}</span>`);
    (f.the || []).forEach(([c, x]) => { if (!(f.can && /^(required|empty secret|code reads it, no default|required by code \(warning\))$/.test(x))) t.push(`<span class="badge ${LAYER[c] || ''}">${esc(x)}</span>`); });
    return t.join('');
  }
  function rowHtml(s, f) {
    const k = s.key + '|' + f.ten, dr = draftOf(st.env), v = k in dr.draft ? dr.draft[k] : f.an ? '' : f.gt, fix = f.can && (!f.co || fileShort(f)) || (f.the || []).some(([, t]) => /^invalid value/.test(t));
    const ph = f.moi ? (f.goi || 'not in the file') : f.an && f.co ? 'hidden · Show' : ''; // AC-394: PROD ô rỗng, value chỉ tới khi Show
    return `<div class="row sm-fl-row ${f.moi ? 'sm-fl-moi' : ''}" data-f="${esc(f.ten)}"><code class="sm-fl-name">${esc(f.ten)}</code><span class="sm-fl-tags" data-ftags>${tagsHtml(f)}</span>
      <input class="input sm-fl-in" data-fin value="${esc(v)}" ${ph ? `placeholder="${esc(ph)}"` : ''} aria-label="${esc(f.ten)} in ${esc(s.ten)}" spellcheck="false" autocomplete="off">
      <span class="sm-fl-act">${f.an && f.co ? `<button class="btn ghost sm" data-fshow aria-label="Show ${esc(f.ten)} in ${esc(s.ten)}">${icon('eye')}Show</button>` : ''}<button class="btn ghost sm" data-fgen aria-haspopup="menu" aria-expanded="false" aria-label="Generate a value for ${esc(f.ten)} in ${esc(s.ten)}" data-tip="Generate a random value on this Mac">${icon('sparkle')}Generate</button>${fix ? `<button class="btn ghost sm" data-fsp aria-label="Set ${esc(f.ten)} and push to ${esc(st.env)}">${icon('upload')}Set value and push to ${esc(st.env)}…</button>` : ''}</span></div>`;
  }
  const newErr = (s, x, dr) => (!x.ten ? '' : !NAME_OK.test(x.ten) ? 'Use capital letters, digits and _' : s.truong.some((f) => f.ten === x.ten) || (dr.added[s.key] || []).some((y) => y !== x && y.ten === x.ten) ? 'This field already exists' : '');
  const newHtml = (s, x, i) => `<div class="row sm-fl-row sm-fl-new" data-fnew-i="${i}"><input class="input sm-fl-in" data-fnn placeholder="NEW_FIELD" value="${esc(x.ten)}" aria-label="New field name in ${esc(s.ten)}" spellcheck="false" autocomplete="off"><span class="sm-fl-tags" data-fnt></span>
    <input class="input sm-fl-in" data-fnv placeholder="value" value="${esc(x.gt)}" aria-label="New field value in ${esc(s.ten)}" spellcheck="false" autocomplete="off">
    <span class="sm-fl-act"><button class="btn ghost sm" data-fgen aria-haspopup="menu" aria-expanded="false" aria-label="Generate a value for the new field in ${esc(s.ten)}" data-tip="Generate a random value on this Mac">${icon('sparkle')}Generate</button><button class="btn ghost icon sm" data-fdel aria-label="Remove new field" data-tip="Remove">${icon('x')}</button></span></div>`;
  function wireCard(c, s) {
    const body = c.querySelector('.sm-fl-body'), dr = draftOf(st.env);
    const setOpen = (v, keep) => { c.classList.toggle('sm-fl-shut', !v); body.hidden = !v; const t = c.querySelector('button[data-ftw]'); t.setAttribute('aria-expanded', String(v)); t.setAttribute('aria-label', (v ? 'Collapse ' : 'Expand ') + s.ten); t.dataset.tip = v ? 'Collapse' : 'Expand'; if (keep) { if (v) closed.delete(s.ten); else closed.add(s.ten); keepClosed(); } };
    c.setOpen = setOpen;
    c.querySelectorAll('[data-ftw]').forEach((b) => { b.onclick = () => setOpen(body.hidden, true); });
    c.querySelector('[data-fadd]').onclick = () => {
      if (body.hidden) setOpen(true, true);
      (dr.added[s.key] ||= []).push({ ten: '', gt: '', loi: '' }); list();
      const n = [...viewEl.querySelectorAll(`[data-svc="${CSS.escape(s.key)}"] [data-fnn]`)].pop(); if (n) n.focus();
    };
    c.querySelectorAll('[data-f]').forEach((r) => {
      const f = s.truong.find((x) => x.ten === r.dataset.f), k = s.key + '|' + f.ten, i = r.querySelector('[data-fin]'), tags = r.querySelector('[data-ftags]');
      const shortTag = () => { const b = f.an && i.value === '' ? f.ngan || 0 : tooShort(f, i.value); tags.querySelector('.sm-fl-short')?.remove(); if (b) tags.insertAdjacentHTML('afterbegin', `<span class="badge err sm-fl-short">too short: ${b} of ${f.min_byte} bytes</span>`); };
      i.oninput = () => { if (f.an ? i.value === '' : i.value === f.gt) delete dr.draft[k]; else dr.draft[k] = i.value; shortTag(); count(); }; // PROD che: ô rỗng = không đổi
      shortTag();
      r.querySelector('[data-fshow]')?.addEventListener('click', async (e) => { // AC-394: Show đúng một field (Activity reveal ghi secret:field)
        const b = e.currentTarget; b.disabled = true;
        const g = await JIG.get(`/sm/gia-tri?env=${encodeURIComponent(st.env.toLowerCase())}&secret=${encodeURIComponent(s.key)}&field=${encodeURIComponent(f.ten)}`);
        if (!g.gt || typeof g.gt[f.ten] !== 'string') { b.disabled = false; msg('err', esc(g.loi || `Could not read ${f.ten}.`)); return; }
        f.gt = g.gt[f.ten]; f.an = false; delete f.ngan;
        if (!(k in dr.draft)) i.value = f.gt; else if (dr.draft[k] === f.gt) delete dr.draft[k];
        i.removeAttribute('placeholder'); b.remove(); shortTag(); count();
      });
      r.querySelector('[data-fgen]').onclick = (e) => genMenu(e.currentTarget, i, `${f.ten} in ${s.ten}`);
      r.querySelector('[data-fsp]')?.addEventListener('click', (e) => setPush(s, f, e.currentTarget));
    });
    c.querySelectorAll('[data-fnew-i]').forEach((r) => wireNew(r, s, (dr.added[s.key] || [])[+r.dataset.fnewI]));
  }
  function wireNew(r, s, x) {
    const dr = draftOf(st.env), n = r.querySelector('[data-fnn]'), v = r.querySelector('[data-fnv]'), t = r.querySelector('[data-fnt]');
    const paint = () => { x.loi = newErr(s, x, dr); t.innerHTML = x.loi ? `<span class="badge err">${esc(x.loi)}</span>` : '<span class="badge ok">new field</span>'; n.setAttribute('aria-invalid', String(!!x.loi)); count(); };
    n.oninput = () => { const c = n.selectionStart; n.value = n.value.toUpperCase(); try { n.setSelectionRange(c, c); } catch { /* ô không chọn được */ } x.ten = n.value.trim(); paint(); };
    v.oninput = () => { x.gt = v.value; count(); };
    r.querySelector('[data-fgen]').onclick = (e) => genMenu(e.currentTarget, v, `the new field in ${s.ten}`);
    r.querySelector('[data-fdel]').onclick = () => { dr.added[s.key] = (dr.added[s.key] || []).filter((y) => y !== x); r.remove(); count(); };
    paint();
  }
  const shortOnes = () => { const K = st.K, dr = draftOf(st.env); return (K && K.service || []).flatMap((s) => s.truong.flatMap((f) => { const k = s.key + '|' + f.ten, b = k in dr.draft ? tooShort(f, dr.draft[k]) : 0; return b ? [[s.ten, f.ten, b, f.min_byte]] : []; })); };
  function count() {
    const dr = draftOf(st.env), n = unsaved(dr), sh = shortOnes(), c = viewEl.querySelector('[data-fcount]'), b = viewEl.querySelector('[data-fsave]'); if (!c || !b) return;
    c.textContent = sh.length ? shortMsg(sh[0][1], sh[0][2], sh[0][3]) : n ? `Fields to save to ${(st.K && st.K.tep) || ''}: ${n}` : 'No fields edited';
    c.className = sh.length ? 'sm-fl-bad' : 'faint';
    b.disabled = !n || !!sh.length; b.innerHTML = `${icon('download')}${n ? `Save ${plural(n, 'field', 'fields')} to file` : 'Save to file'}`;
    b.className = 'btn ' + (JIG.HIGH.has(st.env) ? 'danger' : 'primary');
    viewEl.querySelectorAll('[data-svc]').forEach((card) => { const k = card.dataset.svc, m = Object.keys(dr.draft).filter((x) => x.slice(0, x.lastIndexOf('|')) === k).length + addedOk(dr).filter((x) => x[0] === k).length, e = card.querySelector('[data-fed]'); e.textContent = m ? `${m} edited` : ''; e.hidden = !m; });
  }
  const setAll = (v) => viewEl.querySelectorAll('[data-svc]').forEach((c) => c.setOpen && c.setOpen(v, true));
  async function save() { // D-48: hộp xác nhận ở mọi env, gõ env ở PREPROD, PROD; không mã xác nhận
    const dr = draftOf(st.env), E = st.env, K = st.K;
    if (Object.values(dr.added).some((l) => l.some((x) => x.loi || (x.gt.trim() && !x.ten)))) { msg('err', 'Fix the new field names marked in red before saving.'); return; }
    const thay = {};
    Object.entries(dr.draft).forEach(([k, v]) => { const i = k.lastIndexOf('|'); (thay[k.slice(0, i)] ||= {})[k.slice(i + 1)] = v; });
    addedOk(dr).forEach(([k, f, v]) => { (thay[k] ||= {})[f] = v; });
    const n = unsaved(dr); if (!n) return;
    if (!await confirmSave(E, K.tep, n)) return;
    const b = viewEl.querySelector('[data-fsave]'); b.disabled = true;
    const r = await JIG.post('/sm/luu', { env: E.toLowerCase(), thay, xac_nhan: E });
    if (r.loi) { msg('err', esc(r.loi)); count(); return; }
    addedOk(dr).forEach(([key, f]) => KEPT.add(`${E}|${key}|${f}`));
    delete DRAFT[E];
    msg('info', esc(r.ket_qua) + (r.doi_chieu && r.doi_chieu.ok ? ' Comparing with code again.' : ''));
    JIG.toast(`Saved ${plural(n, 'field', 'fields')} to <code>${esc(K.tep)}</code>`);
    await readFill(true);
  }
  // Mở từ ô ma trận: đúng service, đúng field (1.22 «Open in Fill secrets»)
  function jump(svc, f) {
    const find = () => f && [...viewEl.querySelectorAll('[data-fin]')].find((x) => x.getAttribute('aria-label') === `${f} in ${svc}`);
    let i = find();
    if (f && !i && (st.loc !== 'het' || st.q)) { st.loc = 'het'; st.locHand = true; st.q = ''; viewEl.querySelector('[data-floc]').value = 'het'; viewEl.querySelector('[data-fq]').value = ''; list(); i = find(); } // field của phát hiện nằm ngoài bộ lọc: hiện mọi field
    const c = [...viewEl.querySelectorAll('[data-svc]')].find((x) => x.getAttribute('aria-label') === svc);
    if (f && !i) { msg('', `${esc(f)} is not in the ${esc(st.env)} secret file for ${esc(svc)}. Add it with <b>Add field</b>.`); if (c) { c.setOpen && c.setOpen(true); c.scrollIntoView({ block: 'center' }); } return; }
    const card = (i && i.closest('[data-svc]')) || c; if (card && card.setOpen) card.setOpen(true);
    if (i) { i.focus(); i.scrollIntoView({ block: 'center' }); } else if (c) c.scrollIntoView({ block: 'start' });
  }

  // Paste JSON (JIG.modal Midnight): chỉ điền bản nháp; vẫn đi Save to file rồi Push ở tab Secrets
  async function pasteModal() {
    const K = st.K, E = st.env, dr = draftOf(E);
    if (!K || !(K.service || []).length) { msg('err', 'No secret file to fill for this environment yet. Fetch it first.'); return; }
    let plan = null;
    const old = K.sua_luc && new Date(K.sua_luc * 1000).toDateString() !== new Date().toDateString() ? new Date(K.sua_luc * 1000).toLocaleString() : '';
    const v = await JIG.modal({
      title: `Paste JSON or KEY=value into ${esc(E)}`, width: 720, danger: E === 'PROD',
      body: `${E === 'PROD' ? `<div class="callout err sm-fl-prod">${icon('alert')}<span><b>PRODUCTION</b> · values for PROD</span></div>` : ''}
        <p class="muted">Only the keys you paste can change. Every other key of the service stays as it is. Nothing is written until Save to file, and nothing reaches AWS until you push it on the Secrets tab.</p>
        ${old ? `<div class="callout sm-fl-msg">${icon('clock')}<span>The file on this Mac was last changed ${esc(old)}. Pushing writes the whole service from this file, so an old file can bring old values back.</span><button class="btn sm" data-pfetch>${icon('download')}Fetch first</button></div>` : ''}
        <div class="sm-pj-bar"><label class="field"><span class="faint sm-lab">Service</span><select class="select" data-psvc>${K.service.map((s) => `<option value="${esc(s.key)}">${esc(s.ten)}</option>`).join('')}</select></label><span class="faint sm-pj-key" data-pkey></span>
          <label class="sm-sw"><input type="checkbox" class="switch" data-pover>Overwrite fields that already have a value</label></div>
        <textarea class="input sm-pj-in" data-ptxt rows="8" spellcheck="false" autocomplete="off" aria-label="Pasted values" placeholder='{"KEY": "value"} or KEY=value lines'></textarea>
        <div class="sm-pj-bar"><button class="btn ghost sm" data-pfile>${icon('file')}Choose file…</button><input type="file" data-pfin accept=".json,.env,text/plain" hidden><div class="grow"></div><button class="btn sm primary" data-pprev>Preview</button></div>
        <div data-pmsg></div><div data-pres></div>`,
      actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: 'Fill 0 fields', kind: 'primary', value: true }],
      onMount(m, done) {
        const go = [...m.querySelectorAll('.modal-foot .btn')].pop(), sv = m.querySelector('[data-psvc]'), tx = m.querySelector('[data-ptxt]'), ov = m.querySelector('[data-pover]'), res = m.querySelector('[data-pres]'), pm = m.querySelector('[data-pmsg]');
        const keyOf = () => { m.querySelector('[data-pkey]').textContent = 'One AWS secret per service: ' + sv.value; };
        const reset = () => { plan = null; res.innerHTML = ''; pm.innerHTML = ''; go.disabled = true; go.textContent = 'Fill 0 fields'; };
        keyOf(); reset();
        sv.onchange = () => { keyOf(); reset(); }; tx.oninput = reset; ov.onchange = reset;
        const fin = m.querySelector('[data-pfin]');
        m.querySelector('[data-pfile]').onclick = () => fin.click();
        fin.onchange = async () => { const f = fin.files && fin.files[0]; fin.value = ''; if (!f) return; if (f.size > 262144) { pm.innerHTML = `<div class="callout err sm-fl-msg">${icon('alert')}<span>The file is larger than 256 KB.</span></div>`; return; } tx.value = await f.text(); reset(); };
        m.querySelector('[data-pfetch]')?.addEventListener('click', () => { done(false); d.close(); JIG.secret.go('list'); });
        m.querySelector('[data-pprev]').onclick = async () => {
          reset(); const p = parsePaste(tx.value); if (p.loi) { pm.innerHTML = `<div class="callout err sm-fl-msg">${icon('alert')}<span>${esc(p.loi)}</span></div>`; return; }
          const s = K.service.find((x) => x.key === sv.value); if (!s) return;
          // AC-394 (Q2-5 a): field PROD còn che có value — cầu so value dán với tệp, chỉ trả tên field trùng
          const ask = Object.fromEntries(Object.entries(p.gt).filter(([t, v]) => { const f = s.truong.find((x) => x.ten === t); return f && f.co && v.trim() && hiddenIn(f, s.key + '|' + t, dr.draft); }));
          let same = [];
          if (Object.keys(ask).length) {
            const tx0 = tx.value, ov0 = ov.checked, sv0 = sv.value, c = await JIG.post('/sm/so-truong', { env: E.toLowerCase(), secret: s.key, gt: ask });
            if (tx.value !== tx0 || ov.checked !== ov0 || sv.value !== sv0) return; // ô đổi trong lúc chờ cầu: bấm Preview lại
            if (c.loi || !Array.isArray(c.trung)) { pm.innerHTML = `<div class="callout err sm-fl-msg">${icon('alert')}<span>${esc(c.loi || 'Could not compare with the file.')}</span></div>`; return; }
            same = c.trung;
          }
          const rows = planPaste(s, p.gt, ov.checked, dr.draft, same), odd = rows.filter((r) => r.ask), rest = rows.filter((r) => !r.ask), blocked = rows.filter((r) => r.block).length;
          const base = s.co_doi_chieu && K.doi_chieu ? `compared with ${K.doi_chieu.che_do === 'main' ? 'main' : 'the build running on ' + E}, ${K.doi_chieu.luc}` : 'not compared with code yet';
          plan = { s, gt: p.gt, rows };
          const table = (head, l) => (l.length ? `<div class="card sm-pj-card"><div class="row head sm-pj-row${head.length < 3 ? ' sm-pj-odd' : ''}">${head.map((h) => `<span>${h}</span>`).join('')}</div><div class="list">${l.join('')}</div></div>` : '');
          const val = (r) => `<span class="sm-cval">${esc(p.gt[r.ten])}</span>`;
          res.innerHTML = `${table([`${plural(odd.length, 'key', 'keys')} to decide`, 'Value'], odd.map((r) => `<div class="row sm-pj-row sm-pj-odd"><label class="sm-pj-ask"><input type="checkbox" class="check" data-pask="${esc(r.ten)}" aria-label="Fill ${esc(r.ten)} anyway"><code>${esc(r.ten)}</code><span class="muted">${esc(r.why)} (${esc(base)}). Fill it anyway?</span></label>${val(r)}</div>`))}
            ${odd.length ? '<p class="faint sm-pj-sum">New in the code? Run Compare with code again first, and choose main if it is not deployed yet. Otherwise check the spelling and the service.</p>' : ''}
            ${table(['Field', 'Result', 'Value'], rest.map((r) => `<div class="row sm-pj-row"><code>${esc(r.ten)}</code><span><span class="badge ${r.ok ? 'ok' : r.block ? 'err' : ''}">${r.ok ? icon('check') : r.block ? icon('shield') : ''}${esc(r.why)}</span></span>${val(r)}</div>`))}
            <p class="faint sm-pj-sum" data-psum></p>`;
          const tally = () => {
            const n = rows.filter((r) => r.ok).length, no = odd.filter((r) => !r.ok).length;
            res.querySelector('[data-psum]').textContent = `${n} to fill, ${rest.filter((r) => !r.ok && !r.block).length} skipped${blocked ? `, ${blocked} blocked` : ''}${no ? `, ${no} not ticked` : ''}. Only these keys of ${s.ten} can change; every other key stays as it is.`;
            go.textContent = `Fill ${plural(n, 'field', 'fields')}`; go.disabled = !n; return n;
          };
          const boxes = [...res.querySelectorAll('[data-pask]')];
          boxes.forEach((c) => { c.onchange = () => { odd.find((r) => r.ten === c.dataset.pask).ok = c.checked; tally(); }; });
          const n = tally(); (boxes[0] || (n ? go : tx)).focus(); // có key phải hỏi thì con trỏ ở ô tick, Enter không đi qua câu hỏi
        };
        setTimeout(() => tx.focus(), 50);
      },
    });
    if (!v || !plan) return;
    const ok = plan.rows.filter((r) => r.ok);
    for (const r of ok) { // key lạ đã tick đi đường Add field; đã thêm từ lần dán trước thì thay value
      const add = r.ask ? (dr.added[plan.s.key] ||= []) : null, had = add && add.find((x) => x.ten === r.ten);
      if (!add) dr.draft[plan.s.key + '|' + r.ten] = plan.gt[r.ten]; else if (had) had.gt = plan.gt[r.ten]; else add.push({ ten: r.ten, gt: plan.gt[r.ten], loi: '' });
    }
    if (closed.delete(plan.s.ten)) keepClosed();
    list();
    msg('info', `Filled ${plural(ok.length, 'field', 'fields')} of ${esc(plan.s.ten)} from the paste. Not saved yet: check them, then Save to file.`);
    JIG.post('/sm/dan', { env: E.toLowerCase(), service: plan.s.ten, so: ok.length });
  }

  // Set value and push (1.22 FR-103 vòng 3, D-47): lưu một field vào tệp rồi đẩy đúng secret của service đó; field khác của service cũng lệch AWS thì dừng sau khi lưu
  async function setPush(s, f, opener) {
    const E = st.env, K = st.K, rule = (b) => (b ? `Too short: ${b} of ${f.min_byte} bytes. ` : '') + `Code requires at least ${f.min_byte} bytes (${esc(f.luat)}).`;
    let val = '';
    const ok = await JIG.modal({
      title: `Set ${esc(f.ten)} on ${esc(E)}`, width: 600, danger: true,
      body: `${E === 'PROD' ? `<div class="callout err sm-fl-prod">${icon('alert')}<span><b>PRODUCTION</b> · AWS ${esc(E)}</span></div>${prodNote()}` : ''}
        <p class="muted">Saves to <code>${esc(K.tep)}</code> on this Mac and pushes this one field to AWS ${esc(E)} (<code>${esc(s.key)}</code>). Other keys are not touched: if other fields of ${esc(s.ten)} also differ from AWS, Jig saves to the file and does not push. Secret values are never copied from another environment.</p>
        <div class="field"><label>Value</label><div class="sm-pj-bar"><input class="input mono sm-sp-in" data-sv autocomplete="off" spellcheck="false" aria-label="Value of ${esc(f.ten)}"><button class="btn ghost sm" data-sgen>${icon('sparkle')}Generate 32 random bytes</button></div>${f.min_byte ? `<small data-srule>${rule(0)}</small>` : ''}</div>
        <div class="field" style="margin-top:14px"><label>Type <code>${esc(E)}</code> to confirm</label><input class="input" data-gate autocomplete="off" spellcheck="false"></div>`,
      actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: `Save and push to AWS ${esc(E)}`, kind: 'danger', value: true }],
      onMount(m) {
        const b = [...m.querySelectorAll('.modal-foot .btn')].pop(), i = m.querySelector('[data-sv]'), g = m.querySelector('[data-gate]'), rl = m.querySelector('[data-srule]');
        const chk = () => { val = i.value; const t = tooShort(f, val); if (rl) rl.textContent = rule(t); b.disabled = !val.trim() || !!t || g.value.trim() !== E || !prodOk(E); }; // AC-382: PROD theo prodGate của AWS PROD
        i.oninput = chk; g.oninput = chk;
        m.querySelector('[data-sgen]').onclick = () => { i.value = GEN[0][2](); chk(); i.focus(); };
        chk(); setTimeout(() => i.focus(), 50);
      },
    });
    if (!ok) { opener && opener.focus(); return; }
    const stop = (t) => { msg('err', esc(t)); JIG.toast(esc(t), 'err'); };
    if (!prodOk(E)) return stop(JIG.prodGate(PRODA, undefined, 'write').why); // AC-382: trạng thái AWS PROD đổi lúc hộp đang mở
    const r1 = await JIG.post('/sm/luu', { env: E.toLowerCase(), thay: { [s.key]: { [f.ten]: val } }, xac_nhan: E }); val = '';
    if (r1.loi) return stop(r1.loi);
    const k = await JIG.post('/sm/day-thu', { env: E, keys: [s.key] }); // AC-698: dry-run đúng secret này
    if (k.khoa) return stop(`Saved to the file, not pushed: ${E} needs profile ${k.khoa.profile || '?'}. Sign in on the Secrets tab, then push it there.`);
    if (k.loi) return stop('Saved to the file, not pushed: ' + k.loi);
    const mm = (k.muc || []).find((y) => y.key === s.key);
    if (!mm || !mm.ghi) { msg('info', 'Saved to the file. AWS already has this value: nothing to push.'); return readFill(true); }
    if (noWrite(mm)) { stop('Saved to the file, not pushed: ' + (mm.quyen.ly_do || 'your role cannot write this secret.')); return readFill(true); } // AC-383: C-PROD-2 theo secret
    const other = [...mm.them, ...mm.doi, ...mm.bot].filter((x) => x !== f.ten);
    if (other.length || mm.bot.length || mm.canh_bao.length) { stop(`Saved to the file, not pushed: other fields of ${s.ten} also differ from AWS (${other.join(', ') || mm.canh_bao.join(' ')}). Review them on the Secrets tab.`); return readFill(true); }
    const r = await JIG.post('/sm/day', { ma: k.ma, xac_nhan: E, chon: [s.key] });
    if (r.loi || (r.hong || []).length) { stop('Saved to the file, not pushed: ' + (r.loi || 'AWS did not take it. Push it again on the Secrets tab.')); return readFill(true); }
    JIG.toast(`Set ${esc(f.ten)} and pushed ${esc(s.ten)} to ${esc(E)} · deploy to load`);
    msg('info', `Saved ${esc(f.ten)} to the file and pushed ${esc(s.ten)} to AWS ${esc(E)}. Pods get the new value after their next deploy.`);
    readFill(true);
  }

  // ── Compare with code (1.22: hai chế độ build, main; một lượt mỗi lần; bảng theo service, nhóm phát hiện, kiểm chéo, Ask Claude, Ignore) ──
  function drawCode() {
    const E = st.env, prodNote = E === 'PROD' ? ' (uses preprod build)' : '';
    viewEl.innerHTML = `<div class="toolbar sm-fl-bar"><span data-fseg></span>
      <label class="sm-cc-ref"><span class="faint sm-lab">Code</span><select class="select" data-cref aria-label="Code to compare"><option value="build" ${st.mode === 'build' ? 'selected' : ''}>Build running on ${esc(E)}${prodNote}</option><option value="main" ${st.mode === 'main' ? 'selected' : ''}>main</option></select></label>
      <button class="btn primary" data-cgo>${icon('share')}Compare</button><div class="grow"></div><span class="faint sm-cc-when" data-cwhen></span></div>
      <p class="faint sm-fl-help">Pulls the code of the services from GitLab, finds every env variable it reads, and compares them with the secret file. Runs after each fetch. Shows variable names only, never values.</p>
      <div data-cstat></div><div data-cres></div>`;
    viewEl.querySelector('[data-fseg]').append(envBar());
    viewEl.querySelector('[data-cref]').onchange = (e) => { st.mode = e.target.value; readCode(); };
    viewEl.querySelector('[data-cgo]').onclick = runCode;
    readCode();
  }
  const modeName = (m, e) => (m === 'main' ? 'vs main' : 'vs latest build' + (e === 'PROD' ? ' (uses preprod build)' : ''));
  async function runCode() {
    const b = viewEl.querySelector('[data-cgo]'); b.disabled = true;
    const r = await JIG.post('/sm/doi-chieu', { env: st.env.toLowerCase(), che_do: st.mode });
    if (r.loi) { b.disabled = false; viewEl.querySelector('[data-cstat]').innerHTML = `<div class="callout err sm-fl-msg">${icon('alert')}<span>${esc(r.loi)}</span></div>`; return; }
    readCode();
  }
  async function readCode() {
    clearTimeout(st.poll);
    const E = st.env, m = st.mode, t = ++st.turn, k = await JIG.get(`/sm/doi-chieu?env=${encodeURIComponent(E.toLowerCase())}&che_do=${encodeURIComponent(m)}`);
    if (t !== st.turn || view !== 'code' || !d.root.isConnected) return;
    const stat = viewEl.querySelector('[data-cstat]'), b = viewEl.querySelector('[data-cgo]');
    if (k.loi) { stat.innerHTML = `<div class="callout err sm-fl-msg">${icon('alert')}<span>${esc(k.loi)}</span></div>`; return; }
    if (k.dang) {
      b.disabled = true; stat.innerHTML = `<div class="callout info sm-fl-msg" role="status"><span class="spin"></span><span>Comparing ${esc(String(k.dang.env || '').toUpperCase())}: ${esc(k.dang.buoc || '')}</span></div>`;
      st.poll = setTimeout(readCode, 1500); return;
    }
    b.disabled = false; stat.innerHTML = '';
    showCode(k.ket_qua);
  }
  function showCode(k) {
    const E = st.env, res = viewEl.querySelector('[data-cres]'), when = viewEl.querySelector('[data-cwhen]');
    if (!k) {
      when.textContent = '';
      const what = st.mode === 'main' ? 'main' : `the build running on ${E}`;
      res.innerHTML = `<div class="card"><div class="empty">${icon('share')}<b>${esc(E)} has not been compared with ${esc(what)} yet</b><span>Compares every env var the code reads with the ${esc(E)} secret file. Values are never shown.</span><button class="btn sm primary" data-cnow>Compare ${esc(E)} with ${st.mode === 'main' ? 'main' : 'the running build'}</button></div></div>`;
      res.querySelector('[data-cnow]').onclick = runCode; return;
    }
    if (k.loi) { res.innerHTML = `<div class="callout err sm-fl-msg">${icon('alert')}<span>${esc(k.loi)}</span></div>`; return; }
    const dates = [...new Set(Object.values(k.nguon || {}).map((n) => n.luc).filter(Boolean))].sort();
    when.textContent = `${modeName(k.che_do || st.mode, E)} · ${k.tep} · compared ${k.luc}${dates.length ? ` · commits ${dates[0]}${dates.length > 1 ? ' to ' + dates.at(-1) : ''}` : ''}`;
    const skipOf = (n) => n && (n.nhan === 'repo_trong' || n.nhan === 'khong_so');
    const score = (r) => { const n = k.nguon[r], x = k.dich[r]; return skipOf(n) && !x ? -1 : n.loi || !x ? 1e6 : countOf(x, 'Must fix') * 1e3 + countOf(x, 'Review'); };
    const repos = Object.keys(k.nguon || {}).sort((a, b) => score(b) - score(a) || a.localeCompare(b));
    const many = (f) => repos.filter(f).length, cross = (k.kiem_cheo || []).filter((x) => x.startsWith(BAD_MARK)).length;
    const tile = (n, t, c) => `<div class="sm-stat ${n ? c : 'ok'}"><b>${n}</b><span>${t}</span></div>`;
    const chip = (n, c) => (n ? `<span class="badge ${c}">${n}</span>` : '<span class="faint">—</span>');
    const rows = repos.map((r, i) => {
      const n = k.nguon[r], x = k.dich[r], commit = (n.so ? `#${n.so} · ${n.tag ? n.tag + ' · ' : ''}` : '') + (n.sha || n.ref || '—') + (n.luc ? ' · ' + n.luc : '') + (n.doi_ref ? ' (using main)' : '');
      const head = `<span class="sm-cc-svc"><b>${esc(r)}</b>${repoTag(n.nhan, n.ly_do)}</span><code class="faint sm-cc-commit">${esc(commit)}</code>`;
      if (skipOf(n) && !x) return `<div class="row sm-cc-row" data-repo="${esc(r)}" style="--i:${Math.min(i, 20)}">${head}<span class="faint sm-cc-wide">${esc(REPO_TAG[n.nhan][2])}</span></div>`;
      if (n.loi || !x) return `<div class="row sm-cc-row" data-repo="${esc(r)}" style="--i:${Math.min(i, 20)}">${head}<span class="sm-cc-wide"><span class="badge err">${esc(n.loi ? 'Could not pull code: ' + n.loi : (k.vang_key || []).includes(r) ? 'No key in the secret file' : 'No result')}</span></span></div>`;
      return `<div class="row sm-cc-row" data-repo="${esc(r)}" style="--i:${Math.min(i, 20)}">${head}${chip(countOf(x, 'Must fix'), 'err')}${chip(countOf(x, 'Review'), 'warn')}${chip((x.khong_mac_dinh || []).length, 'warn')}<span class="mono faint">${(x.mac_dinh || []).length || '—'}</span><span class="mono faint">${(x.thua || []).length || '—'}</span><span class="mono">${x.so_ma} / ${x.so_env}</span><button class="btn ghost sm" data-cview aria-expanded="false">View</button>${missLine(x, (k.moi_thay || {})[r], k.luc)}</div>
        <div class="sm-cc-det" data-cdet="${esc(r)}" hidden></div>`;
    });
    res.innerHTML = `<div class="sm-sum sm-cc-sum stagger">${tile(many((r) => k.dich[r] && countOf(k.dich[r], 'Must fix')), 'Services to fix', 'err')}${tile(many((r) => !k.dich[r] && !skipOf(k.nguon[r])), 'Services missing a key or failed', 'err')}${tile(cross, 'Cross-service mismatches', 'err')}${tile(many((r) => k.dich[r] && countOf(k.dich[r], 'Review')), 'Services to review', 'warn')}${tile(repos.reduce((s, r) => s + ((k.dich[r] || {}).khong_mac_dinh || []).length, 0), 'Fields not set, code has no default', 'warn')}</div>
      ${(k.ghi_chu || []).length ? `<p class="faint sm-fl-note" data-cnote role="status">${esc(k.ghi_chu.join(' '))}</p>` : ''}
      <div class="card"><div class="row head sm-cc-row"><span>Service</span><span>Commit</span><span>Must fix</span><span>Review</span><span>No default</span><span>Has default</span><span>Extra</span><span>Code reads / env has</span><span></span></div><div class="list stagger">${rows.join('')}</div></div>
      <div class="card card-pad sm-cc-cross"><h3>Cross-service checks</h3>${(k.kiem_cheo || []).map((x) => { const bad = x.startsWith(BAD_MARK); return `<div class="sm-cc-x"><span class="badge ${bad ? 'err' : 'warn'}">${bad ? 'mismatch' : 'review'}</span><span>${esc(x.slice(2))}</span></div>`; }).join('') || '<p class="faint">No mismatches.</p>'}${(k.khong_co_ma || []).length ? `<p class="faint">${k.khuon ? 'In the secret but not in the compared repos: ' : 'In the secret but not in the services: '}${esc(k.khong_co_ma.join(', '))}</p>` : ''}</div>`;
    res.querySelectorAll('[data-cmore]').forEach((b) => { b.onclick = () => { b.parentNode.querySelectorAll('.sm-cc-m[hidden]').forEach((x) => { x.hidden = false; }); b.remove(); }; });
    res.querySelectorAll('[data-cview]').forEach((b) => { b.onclick = () => {
      const r = b.closest('[data-repo]').dataset.repo, det = res.querySelector(`[data-cdet="${CSS.escape(r)}"]`), open = det.hidden;
      if (open && !det.innerHTML) det.innerHTML = codeDetail(k, r);
      det.hidden = !open; b.textContent = open ? 'Hide' : 'View'; b.setAttribute('aria-expanded', String(open));
      det.querySelectorAll('[data-cign]').forEach((g) => { g.onclick = () => ignoreFlow(r, E, [{ bien: g.dataset.cign }], () => readCode()); });
      det.querySelector('[data-cask]')?.addEventListener('click', () => askClaude(k, r));
    }; });
  }
  function codeDetail(k, r) {
    const x = k.dich[r] || {}, E = st.env;
    const groups = CODE_GROUPS.map(([lvl, key, label]) => { const l = x[key] || []; if (!l.length) return ''; const c = lvl === 'Must fix' ? 'err' : lvl === 'Review' ? 'warn' : '';
      return `<div class="sm-cc-g ${c}"><h4>${esc(label)} · ${l.length}</h4><div class="sm-cc-vars">${l.map((v) => `<span class="sm-cc-v"><code>${esc(v)}</code>${lvl !== 'Info' && !(lvl === 'Must fix' && E === 'PROD') ? `<button class="btn ghost sm" data-cign="${esc(String(v).split(' ')[0])}" aria-label="Ignore ${esc(String(v).split(' ')[0])} for ${esc(r)} on ${esc(E)} with a reason">Ignore on ${esc(E)} only…</button>` : ''}</span>`).join('')}</div></div>`; }).join('');
    const ask = hasClaude() && CODE_GROUPS.some((g) => g[0] !== 'Info' && (x[g[1]] || []).length) ? `<button class="btn ghost sm" data-cask data-tip="Opens Claude on your Host with these findings typed in. Secret values are never included. You press Return to send.">${icon('sparkle')}Ask Claude about ${esc(r)}</button>` : '';
    const ign = (x.bo_qua || []).length ? `<div class="sm-cc-g"><h4>Ignored · ${x.bo_qua.length}</h4>${x.bo_qua.map((b) => `<div class="sm-cc-ig"><code>${esc(b.bien)}</code> ${esc(b.ly_do)} <span class="faint">(${esc([b.nguoi, b.ngay].filter(Boolean).join(', '))})</span></div>`).join('')}</div>` : '';
    return groups + ask + ign;
  }
  function askClaude(k, r) {
    const n = k.nguon[r] || {}, x = k.dich[r] || {}, l = [`Why does ${r} fail the secret check on ${String(k.env).toUpperCase()}?`, `Repo: ${r}, code at ${n.ref || ''} ${(n.sha || '').slice(0, 12)}`, `Secret file: ${k.tep}, compared ${k.luc}`];
    CODE_GROUPS.forEach((g) => { if (g[0] !== 'Info' && (x[g[1]] || []).length) l.push(`${g[0]}, ${g[2]}: ${x[g[1]].join(', ')}`); });
    l.push('For each key, find where the code reads it (file:line) and what value it expects. Do not change any files yet.');
    try { top.hoiClaude(l.join('\n')); } catch { /* ngoài shell */ }
  }
  drawView();
  return { st, el: d.el, close: d.close };
}
const hasClaude = () => { try { return typeof top.hoiClaude === 'function'; } catch { return false; } };
const CODE_GROUPS = [['Must fix', 'bat_buoc_thieu', 'Required but missing'], ['Must fix', 'gia_tri_sai', 'Invalid value'], ['Must fix', 'mac_dinh_local', 'Code default only works locally'],
  ['Review', 'thieu_so_tham_chieu', 'Set in another environment, not here'], ['Review', 'khong_mac_dinh', 'Not set, code has no default'],
  ['Review', 'ngoai_bat_buoc', 'Required, supplied externally'], ['Review', 'bi_mat_rong', 'Empty secret'], ['Review', 'nham_moi_truong', 'Points to another environment'], ['Review', 'co_dieu_kien', 'Conditionally required'],
  ['Review', 'bat_buoc_canh_bao', 'Required by code, missing (warning, does not block)'], ['Review', 'mac_dinh_local_canh_bao', 'Code default only works locally (warning, does not block)'],
  ['Info', 'nguon_ngoai', 'Supplied externally, not checked'], ['Info', 'mac_dinh', 'Has a default in code, no need to set'], ['Info', 'thua', 'In the secret, Jig does not see the code reading it'],
  ['Info', 'khai_khong_doc', 'In .env.example, not found in code'], ['Info', 'doc_khong_khai', 'Read in code, not in .env.example']];
// AC-772: tên key mã đọc mà secret chưa có, ngay trên hàng của service. Mỗi nhãn một cột của bảng; nhóm và nhãn chi tiết theo CODE_GROUPS (cùng bộ nhóm với MISSING_GROUPS của cầu).
// Không tính biến cấp từ nguồn ngoài và biến runtime Go tự đọc (mọi service Go đều có): secret không thiếu chúng.
const MISSING = [['Must fix', 'err', ['bat_buoc_thieu', 'mac_dinh_local']],
  ['Review', 'warn', ['bat_buoc_canh_bao', 'mac_dinh_local_canh_bao', 'thieu_so_tham_chieu', 'khong_mac_dinh', 'bi_mat_rong', 'co_dieu_kien']], ['Has default', '', ['mac_dinh']]];
const MISS_MAX = 8, GO_RUNTIME = '(chosen by the Go runtime)';
function missLine(x, seen = {}, now = '') {
  const label = (key) => CODE_GROUPS.find((g) => g[1] === key)[2];
  const parts = MISSING.map(([lvl, c, keys]) => {
    const l = keys.flatMap((key) => (x[key] || []).filter((v) => !String(v).endsWith(GO_RUNTIME)).map((v) => ({ name: String(v).split(' ')[0], tip: label(key) })));
    if (!l.length) return '';
    const at = (v) => seen[v.name] || '', fresh = (v) => !!now && at(v) === now;
    l.sort((a, b) => at(b).localeCompare(at(a)) || a.name.localeCompare(b.name)); // key mới thấy gần nhất lên trước
    const max = Math.max(MISS_MAX, l.filter(fresh).length), rest = l.length - max; // key mới của lượt này không bao giờ bị rút gọn
    return `<span class="sm-cc-mg"><span class="badge ${c}">${lvl}</span>${l.map((v, i) => `<span class="sm-cc-m" data-tip="${esc(v.tip)}"${i < max ? '' : ' hidden'}><code>${esc(v.name)}</code>${fresh(v) ? '<span class="badge info">new</span>' : ''}</span>`).join('')}${rest > 0 ? `<button class="btn ghost sm" type="button" data-cmore>+${rest} more</button>` : ''}</span>`;
  }).join('');
  return parts && `<div class="sm-cc-miss"><span class="faint">Read by code, not set in the secret</span>${parts}</div>`;
}
const BAD_MARK = '\u274c'; // dấu «lệch» ở đầu câu kiểm chéo của cầu (jig_check); trang không vẽ ký tự này, chỉ đọc nó
const countOf = (x, lvl) => CODE_GROUPS.filter((g) => g[0] === lvl).reduce((s, g) => s + (x[g[1]] || []).length, 0);

// Thanh env của riêng ngăn kéo Fill (cùng markup .seg của JIG.envTabs), không đổi env chung của app.
function localEnvTabs(envs, cur, onChange) {
  const seg = document.createElement('div'); seg.className = 'seg'; seg.setAttribute('role', 'tablist'); seg.setAttribute('aria-label', 'Environment');
  seg.innerHTML = '<span class="pill"></span>' + envs.map((e) => `<button role="tab" data-env="${esc(e)}" aria-selected="${e === cur}"><span class="env-dot" style="--c:${JIG.ENV_C[e] || 'var(--idle)'}"></span>${esc(e)}</button>`).join('');
  const move = () => { const on = seg.querySelector('[aria-selected=true]') || seg.querySelector('button'); const p = seg.querySelector('.pill'); if (on && p) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; } };
  seg.addEventListener('click', (ev) => { const b = ev.target.closest('button[data-env]'); if (!b) return; seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', String(x === b))); move(); onChange(b.dataset.env); });
  requestAnimationFrame(move); if (window.ResizeObserver) new ResizeObserver(move).observe(seg);
  return seg;
}

// Hàm của màn cho shell và test (đặt cuối module: các hằng ở trên đã khởi tạo)
JIG.secret = { addHow, addReady, keysDrawer, pickEnv, envOn, kindOf, leftLabel, sess, findings, cellOf, go: JIG.secret?.go || (() => {}), parsePaste, planPaste, tooShort, GEN, fillDrawer, unsavedAll };

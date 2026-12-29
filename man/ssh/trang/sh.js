// man/ssh/trang/sh.js — màn SSH Midnight (PRD Jig Midnight §4.7, FR-205 đến FR-208). ES module, trang /ssh của cầu (man/ssh/trang/sh.html).
// Khung render chép từ prototype/screens/ssh.js (sha 0fbd4db1e04ad1b4): cùng anatomy, tên lớp, data-*, nhãn, hằng số. Thay phần mô phỏng (L3):
// host từ ~/.ssh/config (/ssh/trang-thai), terminal là xterm + PTY + tmux thật (sh-term.js, M-S1), Explorer đọc thật (/ssh/thu-muc-nhieu: một lệnh ssh
// mỗi lượt, FR-208), tệp đọc, lưu, tạo, đổi tên, xoá, tải lên, tải về qua cầu, editor là CodeMirror của 1.22 (/ssh/cm.js, M-S1).
// Giữ việc 1.22 mà prototype không vẽ (Q-M4, L5): menu chuột phải của tab terminal (Extend session…, Saved commands…, Ports…, Disconnect; M-S11),
// Reconnect khi đứt, tmux thiếu trên Mac, cắt 2 000 mục (M-S10), nhớ gốc cây theo Host, Ask Claude từ màn khác, lệnh của Bảng lệnh shell.
// Phím chỉ ⌘ (M-S3). Nhánh lỗi prototype không có (L2) dùng câu 1.22 trong component prototype (.callout, .empty, .badge).
import { JIG, icon, esc } from '/ui/jig.js';
import * as L from '/ssh/sh-lib.js';
import { createTerm, available as termReady } from '/ssh/sh-term.js';

const { REFRESH, split, join, parent, base, sizeTxt } = L;
const W = window;
const ic = (n) => icon(n); // prototype: ic() cho icon riêng của màn (up, back, jump, more, file, upload, hide, pencil, edit); Jig: bộ LINE của ui/jig.js
const now = () => Date.now();
const lsGet = (k, d) => { try { const v = W.localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch { /* kho bị chặn */ } };

let el = null, ctx = null, ST = null, INFO = { env: {}, bastion: {}, include: true }, tabs = [], cur = -1, timer = 0, dragging = false, expectNew = '', delOpen = false;
const HS = {}; // Explorer theo host
const XT = {}; // terminal theo host
const waitOpen = new Set(); // host đang mở (/ssh/mo chưa xong)
const MAY = () => (ST && ST.may) || [];
const PHIEN = () => (ST && ST.phien) || {};
const curTab = () => tabs[cur];
const curHost = () => (curTab() ? curTab().host : '');
const X = () => { const h = curHost(); return h && PHIEN()[h] ? HS[h] : null; };
const termTabs = (h) => tabs.filter((s) => s.kind === 'term' && s.host === h && s.id);
const isDirty = (s) => s.kind === 'file' && (s.ed ? s.ed.doi() : s.text != null && s.text !== s.saved);
const envOf = (h) => L.envOfHost(h, { ...(INFO.env_host || {}), ...(INFO.env || {}) }, (ctx && ctx.envs) || []); // cầu tính (add_host.host_env); thiếu thì đoán như cầu
const toast = (m, t, o) => JIG.toast(m, t, o);
const post = (p, b) => JIG.post(p, b);
// AC-484 (FR-265, Q-V1, Q1-b): thao tác dài lên rail của shell. SSH không có Cancel (huyDuoc:false); chan:false vì đổi Project không nạp lại khung SSH.
// nguon là Host. Hộp xác nhận (askWrite, JIG.confirm, JIG.modal) luôn ở ngoài job; poll, SSE, pty, đọc lại cây, saveWs không khai.
const job = (h, nhan, han, fn) => JIG.task(nhan, fn, { han, nguon: h || '', huyDuoc: false, chan: false });
/** FR-171: lệnh ghi lên Host. Host PREPROD, PROD: hộp gõ tên env (cầu kiểm lại trường xac_nhan: man/ssh/cau typed_write). always: có hộp cả ở env
 *  thấp (lưu, xoá tệp: FR-171 kể tên). → null khi huỷ; '' hay tên env đã gõ (gửi ở xac_nhan) khi được ghi. */
async function askWrite(h, { title, body, confirm, always = false }) {
  const e = envOf(h), high = JIG.HIGH.has(e);
  if (!high && !always) return '';
  const ok = await JIG.confirm({ title, body, confirm, danger: e === 'PROD', typeToConfirm: high ? e : undefined });
  return ok ? (high ? e : '') : null;
}
// Màn SSH là iframe của shell; shell giữ iframe khi sang màn khác (section ẩn). Khi đó màn không «đang mở» (FR-208): Explorer không đọc lại.
const frameHidden = () => { try { const f = W.frameElement; return !!f && !f.getClientRects().length; } catch { return false; } };

function render(host, c) {
  el = host; ctx = c; PORTS = {}; portSig = {}; // AC-338: mở lại màn thì hỏi lại số tunnel
  const side = (typeof gdDoc === 'function' && gdDoc().ben === 'phai') ? 'right' : 'left'; // eslint-disable-line no-undef
  JIG.fullView(true);
  const sw = JIG.store.get('sh-w', L.W_DEF), hid = JIG.store.get('sh-hide', false);
  host.innerHTML = `<div class="sh-grid ${side === 'right' ? 'flip' : ''} ${hid ? 'hide' : ''}" style="--sh-w:${Math.max(L.W_MIN, Math.min(L.W_MAX, +sw || L.W_DEF))}px"><aside class="sh-side" aria-label="Host and files">
        <div class="sh-hp"><button class="sh-hp-btn" data-hp aria-haspopup="listbox" aria-expanded="false"><span class="dot" data-hpdot></span><span class="sh-hp-name mono" data-hpname>Choose a host</span><span class="sh-hp-n" data-hpn></span><span class="sh-hp-car">${icon('chevron')}</span></button>
          <div class="sh-hp-menu" data-hpmenu hidden><div class="sh-search"><input class="input" placeholder="Filter hosts" data-hq></div><div class="list" data-hosts></div><div class="sh-hp-foot"><span class="faint" data-hcount></span><button class="btn sm ghost" data-add-host>${icon('plus')}Add host</button></div></div></div>
        <div class="sh-ex" data-ex></div>
      <div class="sh-drag" data-drag title="Drag to resize · double-click to reset"></div></aside>
      <section class="sh-main"><div class="sh-tabs" data-tabs></div><div class="sh-notes" data-notes hidden></div><div class="sh-body" data-body tabindex="-1" style="outline:none"><div class="sh-xts" data-xts hidden></div></div></section></div>`;
  host.querySelector('[data-add-host]').onclick = addHost;
  const body = host.querySelector('[data-body]'); body.addEventListener('click', dropHold); body.addEventListener('focusin', (e) => { if (hold && e.target !== body) { hold = null; drawHold(); } });
  const grid = host.querySelector('.sh-grid'), drag = host.querySelector('[data-drag]');
  drag.onpointerdown = (e) => {
    e.preventDefault(); drag.setPointerCapture?.(e.pointerId); grid.classList.add('resizing');
    const x0 = e.clientX, w0 = grid.querySelector('.sh-side').offsetWidth, dir = grid.classList.contains('flip') ? -1 : 1;
    drag.onpointermove = (m) => { const w = Math.max(L.W_MIN, Math.min(L.W_MAX, w0 + (m.clientX - x0) * dir)); grid.style.setProperty('--sh-w', w + 'px'); };
    // AC-458: lúc kéo terminal không refit (sh-term.js bỏ ResizeObserver khi .resizing); thả ra thì refit một lần, một {t:'r'} mỗi terminal
    drag.onpointerup = drag.onpointercancel = () => {
      drag.onpointermove = drag.onpointerup = drag.onpointercancel = null; grid.classList.remove('resizing'); JIG.store.set('sh-w', grid.querySelector('.sh-side').offsetWidth);
      Object.values(XT).forEach((y) => y.refit());
    };
  };
  drag.ondblclick = () => { grid.style.setProperty('--sh-w', L.W_DEF + 'px'); JIG.store.set('sh-w', L.W_DEF); };
  JIG.ssh.toggle = () => { const h = grid.classList.toggle('hide'); JIG.store.set('sh-hide', h); drawTabs(); };
  // Phím của màn: chỉ ⌘ (M-S3: Ctrl+B là prefix tmux, Ctrl+P, Ctrl+S là phím của shell). Bỏ qua khi có hộp.
  const kb = (e) => {
    if (!host.isConnected) return W.removeEventListener('keydown', kb);
    if ([...document.querySelectorAll('.backdrop')].some((b) => !b.classList.contains('out'))) return;
    const k = String(e.key || '').toLowerCase(), m = e.metaKey && !e.ctrlKey;
    if (m && !e.shiftKey && k === 'b') { e.preventDefault(); JIG.ssh.toggle(); }
    else if (m && !e.shiftKey && k === 'p' && X()) { e.preventDefault(); goToFile(X()); }
    else if (m && e.shiftKey && k === 'f' && X()) { e.preventDefault(); findIn(X(), X().root); }
    else if (m && !e.shiftKey && k === 'f' && bodyEl()?.querySelector('.sh-md')) { e.preventDefault(); findMd(); }
    else if (m && e.shiftKey && k === 'r' && X()) { e.preventDefault(); openGo(); }
    else if (m && !e.shiftKey && k === 's' && curTab()?.kind === 'file') { e.preventDefault(); saveFile(curTab()); }
  };
  W.addEventListener('keydown', kb);
  host.querySelector('[data-hq]').oninput = () => drawHosts();
  const btn = host.querySelector('[data-hp]'), menu = host.querySelector('[data-hpmenu]');
  const shut = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.onclick = () => { const o = menu.hidden; menu.hidden = !o; btn.setAttribute('aria-expanded', String(o)); if (o) { drawHosts(); setTimeout(() => host.querySelector('[data-hq]').focus(), 20); } };
  const out = (e) => { if (!host.isConnected) return W.removeEventListener('pointerdown', out); if (!menu.hidden && !e.target.closest('.sh-hp')) shut(); if (!e.target.closest('.sh-menu')) closeMenu(); };
  const esc2 = (e) => { if (!host.isConnected) return W.removeEventListener('keydown', esc2); if (e.key === 'Escape' && !menu.hidden) shut(); };
  W.addEventListener('pointerdown', out); W.addEventListener('keydown', esc2);
  menu.addEventListener('click', (e) => { if (e.target.closest('[data-h]')) shut(); });
  clearInterval(timer); timer = setInterval(tick, 1000);
  drawHosts(); drawTabs(); drawMain(); drawEx();
  start();
}

// ── Trạng thái Phiên: /ssh/trang-thai và luồng SSE /ssh/su-kien (FR-75); lỗi thì hỏi định kỳ ──
// AC-458: cầu đóng mỗi luồng sau STATUS_STREAM_LIFE (600 s) hay khi khởi động lại → nối lại sau SSE_WAIT × 2^(lỗi liền − 1), trần SSE_WAIT_MAX
// (như 1.22 js/su-kien.js). Chừng nào luồng chưa có sự kiện thì hỏi mỗi POLL_MS; khung SSH ẩn (màn khác đang mở) thì không hỏi.
const SSE_WAIT = 1000, SSE_WAIT_MAX = 30000, POLL_MS = 3000;
let sse = null, pollT = 0, sseT = 0, sseFails = 0;
async function start() {
  const [info, s] = await Promise.all([JIG.get('/ssh/them-host'), JIG.get('/ssh/trang-thai')]);
  if (info && !info.loi) INFO = info;
  if (s && !s.loi) onStatus(s);
  else { ST = { may: [], phien: {}, giu: [] }; drawHosts(); }
  loadWs();
  if (sse) { sse.close(); sse = null; }
  clearTimeout(sseT); sseFails = 0; listen();
}
function listen() {
  sseT = 0;
  if (sse || !el || !el.isConnected) return;
  let es;
  try { es = new W.EventSource('/ssh/su-kien'); } catch { poll(); return; }
  sse = es;
  es.addEventListener('trang-thai', (e) => {
    if (sse !== es) return;
    sseFails = 0; clearTimeout(pollT); pollT = 0; // luồng sống: thôi hỏi định kỳ
    try { onStatus(JSON.parse(e.data)); } catch { /* ảnh hỏng: chờ ảnh sau */ }
  });
  es.onerror = () => {
    if (sse !== es) return;
    es.close(); sse = null; sseFails++;
    if (!pollT) poll(); // đang chờ lượt hỏi thì không dời lượt đó
    clearTimeout(sseT); sseT = setTimeout(listen, Math.min(SSE_WAIT_MAX, SSE_WAIT * 2 ** (sseFails - 1)));
  };
}
function poll() {
  clearTimeout(pollT);
  pollT = setTimeout(async () => {
    pollT = 0;
    if (!el || !el.isConnected) return;
    if (!frameHidden()) { const s = await JIG.get('/ssh/trang-thai'); if (s && !s.loi) onStatus(s); }
    if (!sse || sseFails) poll(); // luồng mới đã có sự kiện thì handler trên đã dừng; chưa có thì hỏi tiếp
  }, POLL_MS);
}
const statusNow = async () => { const s = await JIG.get('/ssh/trang-thai'); if (s && !s.loi) onStatus(s); };

// AC-338 (FR-221, M-S14): số tunnel đang sống của Host trên hàng tab. Ảnh trạng thái chỉ đếm tunnel cầu còn giữ (phien.cong, kể cả đã đứt),
// nên khi số đó khác 0 thì hỏi GET /ssh/cong kèm kiem=1 (cầu hỏi master) và đếm hàng không dut. Hỏi lại khi ảnh đổi số/kết nối,
// sau mỗi việc trong hộp Ports, và mỗi PORT_EVERY giây chỉ cho Host có tunnel (không tunnel thì không hỏi gì).
const PORT_EVERY = 15, portAsk = {};
let PORTS = {}, portSig = {}, portTick = 0;
const portLive = (r) => ((r && r.cong) || []).filter((t) => !t.dut).length;
function seePorts(h, r) {
  if (!r || !Array.isArray(r.cong)) return;
  const n = portLive(r);
  if ((PORTS[h] || 0) === n) return;
  if (n) PORTS[h] = n; else delete PORTS[h];
  drawTabs();
}
async function askPorts(h) {
  const so = portAsk[h] = (portAsk[h] || 0) + 1;
  const r = await JIG.get('/ssh/cong?host=' + encodeURIComponent(h) + '&kiem=1');
  if (so !== portAsk[h] || !PHIEN()[h]) return; // lượt cũ về muộn không đè lượt mới; Phiên đã tắt thì bỏ
  seePorts(h, r);
}
function watchPorts(every) {
  for (const h of Object.keys(PORTS)) if (!PHIEN()[h]) { delete PORTS[h]; delete portSig[h]; }
  for (const [h, k] of Object.entries(PHIEN())) {
    const n = +k.cong || 0, sig = [n, k.ket_noi, k.dut].join('|');
    if (!n) { portSig[h] = sig; if (PORTS[h]) { delete PORTS[h]; drawTabs(); } continue; }
    if (every || portSig[h] !== sig) { portSig[h] = sig; askPorts(h); }
  }
}

// Dấu trạng thái của tab terminal đang chọn: đổi thì vẽ lại vùng chính (dải mất kết nối, nối xong); không đổi thì không vẽ, không lấy focus
const termSig = () => { const s = curTab(); if (!s || s.kind !== 'term') return ''; const k = PHIEN()[s.host] || {}; return [s.host, s.id, k.ket_noi, k.tu_noi, k.lan_noi, k.toi_da_noi, k.giu_tren_host].join('|'); };
// ── AC-353 (FR-90 của 1.22, js/cua-so.js): tab terminal ra cửa sổ riêng của app. App (main.swift CuaSoTach.nhan) chỉ nhận {lam:'tach', host, tab, ten, keo}
// từ cửa sổ chính, mở NSWindow /ssh/tach nối đúng cửa sổ tmux; cầu ghi tab vào phien[h].tach nên hàng tab ở đây bỏ nó (syncTermTabs) tới khi cửa sổ phụ đóng.
// Từ lúc bấm tới lúc cầu ghi dấu, tab đã thôi hiện (MOVE_WAIT); quá MOVE_WAIT_MS mà cầu chưa ghi (app không mở được) thì tab hiện lại.
const MOVE_WAIT = {}, MOVE_WAIT_MS = 3000;
const jigWin = () => W.webkit && W.webkit.messageHandlers && W.webkit.messageHandlers.jigCuaSo;
const tellWin = (m) => { try { const j = jigWin(); if (!j) return false; j.postMessage(m); return true; } catch { return false; } };
// Lý do không tách được (title của mục mờ), rỗng là tách được. Câu của 1.22 (coTach).
const whyNoWindow = () => W.JIG_TERM !== 'pty' ? 'Separate windows need the built-in terminal. Jig is running with CAU_TERM=ttyd.'
  : !jigWin() ? 'Separate windows work only in the Jig app.' : '';
function withPendingMoves(phien) {
  const out = {};
  for (const [h, k] of Object.entries(phien || {})) {
    const tach = [...(k.tach || [])];
    for (const t of k.tabs || []) { const c = MOVE_WAIT[h + '\n' + t.id]; if (c && now() - c < MOVE_WAIT_MS && !tach.includes(t.id)) tach.push(t.id); }
    out[h] = { ...k, tach };
  }
  return out;
}
// Ảnh trạng thái đi tới các cửa sổ phụ qua app (jigTrangThai của /ssh/tach), như khung.js của 1.22
function toWindows(s) { if (jigWin()) tellWin({ lam: 'trang-thai', k: s }); }
function moveToWindow(s, keo) {
  if (!s || s.kind !== 'term' || !s.id) return;
  const why = whyNoWindow();
  if (why) return toast(esc(why), 'info');
  const t = ((PHIEN()[s.host] || {}).tabs || []).find((y) => y.id === s.id) || {}, win = winNo(s.host, s.id);
  tellWin({ lam: 'tach', host: s.host, tab: s.id, ten: t.ten || (win > 1 ? `${s.host}:${win}` : s.host), keo: !!keo });
  if (keo) return; // kéo ra ngoài: app xét chỗ thả, chưa giấu tab
  MOVE_WAIT[s.host + '\n' + s.id] = now();
  setTimeout(() => { if (ST) onStatus(ST); }, MOVE_WAIT_MS + 50);
  if (ST) onStatus(ST);
}

// AC-791: người dùng tự sang tab khác trong lúc chờ một Host nối hay một terminal mới (expectNew) thì thôi chờ: tab đó hiện ra ở hàng tab, màn ở lại.
// Tab đang xem mất thì màn tự chọn tab khác. hold: tab tự chọn mà người dùng chưa bấm vào, con trỏ chưa đặt vào terminal hay tệp của nó.
let hold = null;
/** Chọn tab thay cho tab lost ở vị trí i: cùng Host trước. vd: A còn terminal → terminal đó, gõ được ngay; A hết tab → tab của B, hold = tab đó */
function moveOn(lost, i) {
  const own = tabs.filter((t) => t.host === lost.host && (t.kind === 'file' || t.id || t.wait)), near = (ds) => ds.find((t) => tabs.indexOf(t) >= i) || ds[ds.length - 1];
  const t = (lost.kind === 'term' && near(own.filter((y) => y.kind === 'term'))) || near(own) || tabs[Math.min(i, tabs.length - 1)];
  cur = t ? tabs.indexOf(t) : -1;
  hold = t && (lost === hold || t.host !== lost.host || (lost.kind === 'term' && t.kind === 'file')) ? t : null;
}
/** Câu báo khi đang giữ con trỏ, gỡ khi thôi. vd: hold là terminal của uat-app-02 → «The tab you were using is no longer here. This is uat-app-02. Click the terminal to type.» */
function drawHold() {
  if (curTab() !== hold) hold = null;
  const b = bodyEl(), old = b.querySelector('[data-hold]');
  if (!hold) { old?.remove(); return; }
  if (old) return;
  const f = hold.kind === 'file';
  b.insertAdjacentHTML('beforeend', `<div class="callout info sh-lost" role="status" data-hold style="top:auto;bottom:var(--s-4);background:linear-gradient(var(--info-soft),var(--info-soft)),var(--surface-2)">${icon('info')}<span>The tab you were using is no longer here. This is ${f ? `<b>${esc(base(hold.path))}</b> on ` : ''}<b>${esc(hold.host)}</b>. Click the ${f ? 'file' : 'terminal'} to type.</span></div>`);
}
function onStatus(s) {
  const before = tabs.length, had = new Set(tabs.filter((t) => t.kind === 'term').map((t) => t.host + '\n' + t.id)), keep = curTab(), sig = termSig();
  ST = s;
  toWindows(s);
  const view = withPendingMoves(s.phien);
  tabs = L.syncTermTabs(tabs.filter((t) => !(t.kind === 'term' && !t.id && PHIEN()[t.host] && (PHIEN()[t.host].tabs || []).length)), view);
  for (const h of waitOpen) if (!tabs.some((t) => t.host === h && t.kind === 'term')) tabs.push({ kind: 'term', host: h, id: '', wait: true });
  // tab mới của host đang chờ (+, Open terminal here, Ask Claude) thì chọn nó; không thì giữ tab đang chọn
  const fresh = tabs.find((t) => t.kind === 'term' && t.id && !had.has(t.host + '\n' + t.id) && (t.host === expectNew || !before));
  if (fresh) { cur = tabs.indexOf(fresh); if (fresh.host === expectNew) expectNew = ''; }
  else if (keep && !tabs.includes(keep) && keep.kind === 'term' && ((view[keep.host] || {}).tach || []).includes(keep.id)) {
    // AC-353: tab vừa ra cửa sổ riêng: chọn tab terminal còn lại của cùng Host (ở đây và ở cầu); không còn tab nào thì như tab bị đóng
    const alt = tabs.findIndex((t) => t.kind === 'term' && t.host === keep.host && t.id);
    if (alt >= 0) { cur = alt; post('/ssh/tab', { host: keep.host, lam: 'chon', id: tabs[alt].id }); } else moveOn(keep, cur);
  } else if (keep && !tabs.includes(keep)) moveOn(keep, cur);
  else cur = keep ? tabs.indexOf(keep) : Math.min(cur, tabs.length - 1);
  if (cur < 0 && tabs.length) cur = 0;
  for (const h of Object.keys(XT)) if (!PHIEN()[h]) { XT[h].dispose(); delete XT[h]; }
  for (const h of Object.keys(PHIEN())) ensureX(h);
  tellShell();
  // Ảnh trạng thái tới qua SSE mỗi khi Phiên đổi (cả mỗi phút đếm hạn): chỉ vẽ lại phần đổi. Không dựng lại Explorer cùng host (giữ ô Go to Folder,
  // ô tên đang gõ) và không dựng lại tab tệp đang chọn (CodeMirror không mất focus, con trỏ khi đang gõ)
  if (!el) return;
  drawTabs(); drawHosts(true);
  if (curTab() !== keep || !curTab() || termSig() !== sig) drawMain();
  const x = X(), box = el.querySelector('[data-ex]');
  if (box && box.dataset.k !== (x ? x.host : '')) drawEx();
  if (x && pendFiles[x.host]) openPending(x);
  askLater();
  watchPorts(false);
}

// Shell 1.22 (shell.html) đọc ảnh này cho Bảng lệnh: danh sách Host (⌘O), Host đang chọn. `mo` để rỗng để cột Explorer cũ của shell không hiện
// cạnh Explorer của màn (FR-205 dời Explorer vào màn; shell gỡ cột đó ở bước khung). `so`: số Phiên cho số trên rail khi shell đọc trường này.
function tellShell() {
  try {
    if (W.parent === W || !ST) return;
    W.parent.postMessage({ ssh: 'trang-thai', may: MAY(), mo: {}, so: Object.keys(PHIEN()).length, dut: [], noi: [], giu: ST.giu || [], giu_so: ST.giu_so || {}, chon: curHost(), dang: '', phien: [], sel: curHost() }, W.location.origin);
  } catch { /* không có shell */ }
}

// ── Host picker ──
function drawHosts(quiet) { // quiet: vẽ lại do ảnh trạng thái (SSE), không chạy lại rowIn của danh sách đang mở (như M-S7)
  if (!el) return;
  const box = el.querySelector('[data-hosts]'), all = MAY();
  const q = (el.querySelector('[data-hq]').value || '').toLowerCase(), list = all.filter((h) => h.ten.toLowerCase().includes(q) || String(h.dia_chi || '').toLowerCase().includes(q));
  el.querySelector('[data-hcount]').textContent = `${list.length} of ${all.length} hosts`;
  const ch = curHost() && PHIEN()[curHost()] ? curHost() : '', nT = ch ? termTabs(ch).length : 0;
  el.querySelector('[data-hpname]').textContent = ch || 'Choose a host';
  el.querySelector('[data-hpdot]').className = 'dot ' + (ch ? L.hostDot(PHIEN()[ch]) : '');
  const hn = el.querySelector('[data-hpn]'); hn.textContent = ch ? String(nT) : `${all.length} hosts`; hn.classList.toggle('n', !!ch); hn.title = ch ? `${nT} terminal${nT === 1 ? '' : 's'} on this host` : '';
  box.className = 'list stagger';
  const giu = ST ? ST.giu || [] : [];
  box.innerHTML = list.length ? list.map((h, i) => {
    const live = !!PHIEN()[h.ten], env = envOf(h.ten), k = PHIEN()[h.ten], st = L.hostDot(k);
    const note = k && k.ket_noi === 'dut' ? '<span class="sh-note-err">Connection lost.</span>' : giu.includes(h.ten) ? `<span class="sh-note-warn">${esc(String((ST.giu_so || {})[h.ten] || ''))} running on Host</span>` : '';
    return `<button class="sh-host ${live ? 'live' : ''} ${curHost() === h.ten ? 'on' : ''}" data-h="${esc(h.ten)}" style="--i:${i}${quiet ? ';animation:none' : ''}"><span class="dot ${st}"></span><span class="sh-host-t"><b class="mono">${esc(h.ten)}</b><small>${esc(h.dia_chi || h.ten)}${env ? ` · ${esc(env)}` : ''}${note ? ` · ${note}` : ''}</small></span>${live ? '<span class="badge ok">Open</span>' : `<span class="sh-go">${icon('right')}</span>`}</button>`;
  }).join('') : `<div class="empty sh-small">${icon('search')}No host matches</div>`;
  // AC-672 (D-G16): bỏ menu Host của AC-641 (chỉ có công tắc tự login GitLab)
  box.querySelectorAll('[data-h]').forEach((b) => (b.onclick = () => connect(b.dataset.h)));
}

async function connect(name, cwd, claude) {
  if (!name) return;
  if (claude === 'nguy') { // AC-640 (D-122): Claude Skip Permissions chỉ trên Phiên đang mở, hỏi một hộp danger; Huỷ hay Phiên đóng thì không gửi gì, không rơi sang /ssh/mo
    const gone = () => toast(`${esc(name)} is not connected. Connect first, then open Claude.`, 'err');
    if (!PHIEN()[name]) return gone();
    if (!await JIG.confirm({ title: `Open Claude with Skip Permissions on ${esc(name)}?`, danger: true, confirm: 'Open with Skip Permissions',
      body: `<p>Claude Code starts in <code>${esc(cwd || '~')}</code> on <b>${esc(name)}</b> with <code>--dangerously-skip-permissions</code>.</p><p>It will run commands, edit and delete files on this Host <b>without asking you</b>.</p><p class="faint">Claude refuses this flag when it runs as root.</p>` })) return;
    if (!PHIEN()[name]) return gone();
    expectNew = name;
    const r = await post('/ssh/tab', { host: name, lam: 'claude-nguy', thu_muc: cwd });
    if (r.loi) { expectNew = ''; return toast(esc(r.loi), 'err'); }
    return statusNow();
  }
  const k = PHIEN()[name];
  if (k && !cwd) { const t = tabs.findIndex((s) => s.kind === 'term' && s.host === name); if (t >= 0) { cur = t; hold = null; expectNew = ''; } refreshAll(); return; }
  if (k) { // terminal mới trên host đang mở (+, Open terminal here, Open Claude here)
    expectNew = name;
    const r = await post('/ssh/tab', { host: name, lam: claude ? 'claude' : 'moi', thu_muc: cwd });
    if (r.loi) { expectNew = ''; return toast(esc(r.loi), 'err'); }
    return statusNow();
  }
  if (waitOpen.has(name)) return;
  if (envOf(name) === 'PROD' && !await JIG.confirm({ title: `Open a terminal on ${esc(name)}?`, danger: true, body: '<p>This is a <b>production</b> host.</p>', confirm: 'Connect', typeToConfirm: 'PROD' })) return; // Q-M13, M-S12
  lsSet('ssh-gan', [name, ...lsGet('ssh-gan', []).filter((x) => x !== name)].slice(0, 5)); // Host gần đây của Bảng lệnh ⌘O (shell)
  waitOpen.add(name); expectNew = name;
  tabs.push({ kind: 'term', host: name, id: '', wait: true }); cur = tabs.length - 1; refreshAll();
  const r = await post('/ssh/mo', { host: name });
  waitOpen.delete(name);
  if (r.loi) {
    const was = curTab(); tabs = tabs.filter((t) => !(t.kind === 'term' && t.host === name && !t.id)); expectNew = '';
    if (tabs.includes(was)) cur = tabs.indexOf(was); else if (was) moveOn(was, cur);
    if ((r.cai_dat || []).includes('tmux')) needTmux(name, r.loi); else toast(`${esc(name)}: ${esc(r.loi)}`, 'err');
    return refreshAll();
  }
  ensureX(name);
  await statusNow();
}
const refreshAll = () => { if (!el) return; drawTabs(); drawMain(); drawHosts(); drawEx(); };

// FR-109 của 1.22: Mac thiếu tmux. Câu 1.22 trong thẻ của prototype (L2)
function needTmux(h, why) {
  JIG.modal({
    title: `One thing before ${esc(h)}`, width: 520,
    body: `<p>Jig needs <b>tmux on this Mac</b> (the Host has its own). It keeps your terminals running when you close Jig or your Mac sleeps.</p><div class="callout"><code>brew install tmux</code></div><p class="faint">Paste it in Terminal. No Homebrew yet? Install it from brew.sh first (about 3 minutes). Asked only once.</p><p class="faint">${esc(why || '')}</p>`,
    actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Copy', kind: '', value: 'copy' }, { label: 'I installed it, check again', kind: 'primary', value: 'again' }],
  }).then((v) => { if (v === 'copy') JIG.copy('brew install tmux'); if (v === 'again') connect(h); });
}

// ── Hàng tab: terminal và tệp chung một hàng (Q-M1) ──
function drawTabs() {
  if (!el) return;
  const box = el.querySelector('[data-tabs]'), hidden = el.querySelector('.sh-grid').classList.contains('hide'), s0 = curTab();
  const termOn = s0 && s0.kind === 'term' && PHIEN()[s0.host];
  box.innerHTML = `<button class="btn sm ghost icon sh-side-btn" data-side data-tip="${hidden ? 'Show' : 'Hide'} Explorer ⌘B" aria-label="Toggle Explorer" aria-pressed="${!hidden}">${icon('folder')}</button>` + tabs.map((s, i) => s.kind === 'file'
    ? `<button class="sh-tab file ${i === cur ? 'on' : ''}" data-t="${i}"${s.seen ? ' data-seen' : ''} title="${esc(s.host + ':' + s.path)}">${ic('file')}<span>${esc(base(s.path))}</span>${isDirty(s) ? '<span class="sh-dirty" title="Unsaved changes"></span>' : ''}<span class="sh-x" data-x="${i}" role="button" aria-label="Close file">${icon('x')}</span></button>`
    : (() => {
      const k = PHIEN()[s.host], t = ((k && k.tabs) || []).find((y) => y.id === s.id), win = s.id ? winNo(s.host, s.id) : 1, busy = s.wait || (k && (k.ket_noi === 'dang' || k.ket_noi === 'lai'));
      const lab = win > 1 ? `${s.host}:${win}` : s.host; // AC-354: nhãn là tên đã đặt (Rename), rỗng thì host:win; title giữ host:win
      return `<button class="sh-tab ${i === cur ? 'on' : ''}" data-t="${i}"${s.seen ? ' data-seen' : ''}${t && t.ten ? ` title="${esc(lab)}"` : ''}><span class="env-dot" style="--c:${JIG.ENV_C[envOf(s.host)] || 'var(--idle)'}"></span>${t && t.ten ? `<span class="mono">${esc(t.ten)}</span>` : `<span class="mono">${esc(s.host)}</span>${win > 1 ? `<span class="faint">:${win}</span>` : ''}`}${L.isClaudeTab(t) ? '<span class="sh-claude">✻</span>' : ''}${busy ? '<span class="spin"></span>' : ''}<span class="sh-x" data-x="${i}" role="button" aria-label="Close session">${icon('x')}</span></button>`;
    })()).join('')
    + `<button class="sh-tab sh-new" data-new${newSeen ? ' data-seen' : ''} data-tip="New terminal on this host" ${cur < 0 || !PHIEN()[curHost()] ? 'disabled' : ''}>${icon('plus')}</button><span class="grow"></span>` + glBtn() + ghBtn() + portBtn()
    + (termOn ? `<button class="btn sm ghost" data-claude>${icon('sparkle')}Ask Claude</button><button class="btn sm ghost icon" data-clear data-tip="Clear" aria-label="Clear">${icon('trash')}</button><button class="btn sm ghost" data-detach>Detach</button>` : '') + hanBar();
  tabs.forEach((s) => { s.seen = true; }); newSeen = true; // M-S7: rowIn chỉ cho tab mới, không chạy lại mỗi lần vẽ (dấu là thuộc tính data-seen, không thêm lớp ngoài prototype)
  box.querySelector('.sh-tab.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  box.querySelector('[data-side]').onclick = () => JIG.ssh.toggle();
  box.querySelectorAll('[data-t]').forEach((b) => {
    b.onclick = (e) => { const x = e.target.closest('[data-x]'); if (x) return close(+x.dataset.x); select(+b.dataset.t); };
    b.onkeydown = (e) => { if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') { const s = tabs[+b.dataset.t]; if (!s || (s.kind === 'term' && !s.id)) return; e.preventDefault(); menu(b, s.kind === 'file' ? fileMenu(s) : termMenu(s)); } };
    b.oncontextmenu = (e) => {
      const s = tabs[+b.dataset.t]; if (!s || (s.kind === 'term' && !s.id)) return;
      e.preventDefault();
      // tab tệp: menu áp vào tab được bấm, tệp đang xem không đổi (1.22 FR-138); Esc trả con trỏ về tab đó. Tab terminal: chọn rồi mở menu (M-S11)
      if (s.kind === 'term') select(+b.dataset.t);
      el.querySelector(`.sh-tab[data-t="${b.dataset.t}"]`)?.focus();
      menu({ x: e.clientX, y: e.clientY }, s.kind === 'file' ? fileMenu(s) : termMenu(s));
    };
  });
  // AC-354: nhấp đúp tab terminal mở ô đổi tên (1.22 js/terminal.js:113). Bắt ở hàng tab vì cú nhấp đầu (select) vẽ lại các nút tab
  box.ondblclick = (e) => { const b = e.target.closest?.('[data-t]'); if (!b || e.target.closest('[data-x]')) return; const s = tabs[+b.dataset.t]; if (s && s.kind === 'term' && s.id) renameTerm(s); };
  box.querySelector('[data-new]').onclick = () => { const h = curHost(); if (h) connect(h, X() ? X().root : '/'); };
  box.querySelector('[data-clear]')?.addEventListener('click', () => { const x = XT[curHost()]; if (x) { x.write('\x0c'); x.focus(); } });
  box.querySelector('[data-detach]')?.addEventListener('click', () => detach(curTab()));
  const cl = box.querySelector('[data-claude]');
  if (cl) { // bấm trái: Claude thường; chuột phải, Shift+F10, phím ContextMenu: menu có thêm Skip Permissions (AC-640)
    cl.addEventListener('click', () => connect(curHost(), X() ? X().root : '/', true));
    cl.oncontextmenu = (e) => { e.preventDefault(); menu({ x: e.clientX, y: e.clientY }, claudeMenu()); };
    cl.onkeydown = (e) => { if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') { e.preventDefault(); menu(cl, claudeMenu()); } };
  }
  box.querySelector('[data-ports]')?.addEventListener('click', () => ports(curHost()));
  box.querySelector('[data-gl]')?.addEventListener('click', openGitlab);
  box.querySelector('[data-gh]')?.addEventListener('click', signInAgain);
  box.querySelectorAll('[data-extend]').forEach((b) => b.addEventListener('click', () => extendSession(b.dataset.extend)));
  drawNotes(); drawHold();
}
// AC-764 (FR-324): mọi Phiên còn dưới 15 phút hiện giờ còn lại kèm Extend ở cuối hàng tab, kể cả Host không phải tab đang chọn hay tab đã ra cửa sổ riêng
// (một mốc cho cả Phiên). Tính từ mốc het nên tick vẽ lại đúng lúc, không chờ ảnh trạng thái.
const hanNow = () => Object.entries(PHIEN()).filter(([, k]) => L.nearEnd(k, now())).map(([h, k]) => [h, L.leftMin(k, now())]).sort((a, b) => a[1] - b[1]);
let hanShown = '';
function hanBar() {
  const ds = hanNow(); hanShown = ds.join('|');
  return ds.length ? `<span class="sh-han" data-han>${ds.map(([h, m]) => `<span class="badge warn" title="${esc(`The Session on ${h} ends at ${L.clockTxt(L.endMs(PHIEN()[h], now()), now())}`)}">${icon('clock')}${esc(h)}: ${L.leftTxt(m)}</span><button class="btn sm" data-extend="${esc(h)}" aria-label="Extend session on ${esc(h)}">Extend</button>`).join('')}</span>` : '';
}
// AC-765 (FR-324): vì sao Phiên đóng (dong_vi của cầu; cầu cũ không có thì im). Cầu không ghi khi người dùng tự Disconnect, End on Host, và bỏ khi mở lại Host.
// Giữ tới khi bấm Reopen hay đóng dải; lần đóng đã xem (luc) nhớ ở localStorage để nạp lại trang không hiện lại.
let notesKey = '';
function drawNotes() {
  const box = el && el.querySelector('[data-notes]'); if (!box) return;
  const seen = lsGet('ssh-dong-xem', {}) || {};
  const ds = ((ST && Array.isArray(ST.dong_vi) && ST.dong_vi) || []).filter((d) => d && d.host && !PHIEN()[d.host] && !waitOpen.has(d.host) && seen[d.host] !== d.luc);
  const key = JSON.stringify(ds);
  if (key === notesKey && box.hidden === !ds.length) return; // ảnh đổi mà dải không đổi: không vẽ lại, nút đang có focus giữ nguyên
  notesKey = key; box.hidden = !ds.length;
  box.innerHTML = ds.map((d) => {
    const h = esc(d.host), at = `It closed at ${L.clockTxt(d.luc, now())}.`;
    const say = d.ly === 'het_han'
      ? `<b>Session on ${h} reached its time limit.</b> ${at}${d.giu === true ? ' Programs keep running in tmux on the Host.' : d.giu === false ? ' Programs that were not in tmux on the Host have stopped.' : ''}`
      : `<b>Session on ${h} closed because its last terminal exited.</b> ${at}`;
    return `<div class="callout ${d.ly === 'het_han' ? '' : 'info'} sh-note-end" role="status" data-end="${h}" data-ly="${esc(d.ly)}">${icon(d.ly === 'het_han' ? 'clock' : 'info')}<span>${say}</span><button class="btn sm" data-end-open>Reopen</button><button class="btn sm ghost icon" data-end-x aria-label="Dismiss">${icon('x')}</button></div>`;
  }).join('');
  box.querySelectorAll('[data-end]').forEach((n) => {
    const d = ds.find((v) => v.host === n.dataset.end);
    n.querySelector('[data-end-open]').onclick = () => connect(d.host);
    n.querySelector('[data-end-x]').onclick = () => { lsSet('ssh-dong-xem', { ...(lsGet('ssh-dong-xem', {}) || {}), [d.host]: d.luc }); drawNotes(); };
  });
}
function claudeMenu() {
  const h = curHost(), d = X() ? X().root : '/';
  return [{ l: 'Open Claude in Folder', f: () => connect(h, d, true) }, { l: 'Open Claude in Folder (Skip Permissions)…', f: () => connect(h, d, 'nguy') }];
}
// AC-645 (FR-301, D-G5): tab terminal đang chọn ở pha đăng nhập GitLab (mốc jig:gl-ma) → nút «Open GitLab sign-in» kèm user_code. Ẩn khi gl-xong,
// gl-loi, mốc shell/tmux (cầu xoá gl), hay quá expires_in (tick vẽ lại khi nút đổi). Bấm: cầu kiểm lại origin rồi mở trình duyệt mặc định.
// AC-674 (D-G18): g.uri là link đã có mã (L.glLink: user_code trong link trùng mã trên nút), POST /ssh/gitlab-mo gửi đúng link đó.
const glNow = () => { const s = curTab(), k = s && s.kind === 'term' && s.id && PHIEN()[s.host]; return k ? L.glNut((k.tabs || []).find((y) => y.id === s.id), now() / 1000) : null; };
let glShown = '';
function glBtn() {
  const g = glNow(); glShown = g ? g.uri + ' ' + g.ma : '';
  return g ? `<button class="btn sm sh-gl" data-gl data-tip="Opens ${esc(g.uri)} in your browser. Check that GitLab shows this code." aria-label="Open GitLab sign-in, code ${esc(g.ma)}">Open GitLab sign-in<span class="badge mono">${esc(g.ma)}</span></button>` : '';
}
async function openGitlab() {
  const g = glNow(); if (!g) return drawTabs();
  const r = await post('/ssh/gitlab-mo', { url: g.uri });
  if (r && r.loi) toast(esc(r.loi), 'err');
}
// AC-673 (FR-301, D-G14): tab terminal đang chọn trên Host có gitlab-login (cầu có mốc jig:gh-) mà không có token còn hạn → nút «Sign in to GitLab»
// (gh 0: phiên chưa có token) hay chỉ báo «GitLab sign-in expired» + nút «Sign in again» (gh đã qua). Không bao giờ tự đăng nhập: chỉ khi bấm, cầu hỏi Host
// (FR-90 chay): shell rảnh thì chạy lại lệnh của tab có pha đăng nhập (link, mã, nút Open GitLab sign-in hiện sau đó), đang chạy chương trình thì trả câu báo.
// Đang có nút Open GitLab sign-in (pha đăng nhập) thì không vẽ. Tick vẽ lại khi qua giờ hết hạn (ảnh trạng thái không đổi lúc đó).
const ghTab = () => { const s = curTab(), k = s && s.kind === 'term' && s.id && PHIEN()[s.host]; return k ? { s, t: (k.tabs || []).find((y) => y.id === s.id) } : null; };
const ghNow = () => { const x = ghTab(); return !!x && !glNow() && L.glHetHan(x.t, now() / 1000); };
let ghShown = false, ghBusy = false;
function ghBtn() {
  ghShown = ghNow();
  if (!ghShown) return '';
  const never = ghTab().t.gh === 0, tip = 'Restarts the shell in this terminal and signs in to GitLab. Jig first checks that nothing is running in it.';
  return (never ? '' : '<span class="badge warn sh-gh-het" data-gh-het>GitLab sign-in expired</span>')
    + `<button class="btn sm sh-gh" data-gh${ghBusy ? ' disabled' : ''} data-tip="${tip}">${never ? 'Sign in to GitLab' : 'Sign in again'}</button>`;
}
async function signInAgain() {
  const x = ghTab(); if (!x || ghBusy || !ghNow()) return drawTabs();
  ghBusy = true; drawTabs();
  let r;
  try { r = await post('/ssh/tab', { host: x.s.host, lam: 'gitlab-lai', id: x.s.id }); } finally { ghBusy = false; }
  if (r && r.loi) toast(esc(r.loi), 'err');
  else if (r && r.ban) toast(esc(r.bao || ''), 'warn');
  statusNow();
}
// AC-338 (M-S14): nút số tunnel đang sống của Host đang chọn; không có tunnel thì không vẽ gì
function portBtn() {
  const h = curHost(), n = PHIEN()[h] ? PORTS[h] || 0 : 0;
  if (!n) return '';
  const c = n + ' forwarded port' + (n > 1 ? 's' : '');
  return `<button class="btn sm ghost sh-pc" data-ports data-tip="${esc(c)} on ${esc(h)} · open Ports" aria-label="${esc(c)} on ${esc(h)}. Open Ports">Ports<span class="badge info">${n}</span></button>`;
}
const WIN = new Map(); // host\nid → số cửa sổ: tab đầu 1, tab mới lấy số lớn nhất đang dùng + 1; đóng tab khác không đánh số lại (prototype, 1.22)
function winNo(h, id) {
  const k = h + '\n' + id; if (WIN.has(k)) return WIN.get(k);
  const live = tabs.filter((t) => t.kind === 'term' && t.host === h && t.id && WIN.has(h + '\n' + t.id)).map((t) => WIN.get(h + '\n' + t.id));
  const n = live.length ? Math.max(...live) + 1 : L.winOf(PHIEN(), h, id);
  WIN.set(k, n); return n;
}
let newSeen = false; // nút + cũng chỉ trượt vào lần vẽ đầu (M-S7)
const select = (i) => { if (!tabs[i]) return; if (i !== cur) expectNew = ''; cur = i; hold = null; const s = tabs[i]; if (s.kind === 'term' && s.id) post('/ssh/tab', { host: s.host, lam: 'chon', id: s.id }); refreshAll(); };

/** AC-791: sau hộp hỏi, tab s còn mở không; không thì báo. vd: notes.md đã đóng → false, toast «notes.md is no longer open. Nothing else was closed.» */
function stillOpen(s) {
  if (tabs.includes(s)) return true;
  toast(`${s.kind === 'file' ? esc(base(s.path)) : 'This terminal on ' + esc(s.host)} is no longer open. Nothing else was closed.`, 'info');
  return false;
}
/** AC-791: Host còn terminal nào khác s không, kể cả terminal ở cửa sổ riêng (danh sách của cầu, không phải hàng tab). vd: @1 ở cửa sổ riêng, s là @2 → true */
const hasOther = (s) => ((PHIEN()[s.host] || {}).tabs || []).some((t) => t.id !== s.id);
async function close(i, quiet) {
  const s = tabs[i]; if (!s) return;
  if (s.kind === 'file') {
    if (isDirty(s) && !await JIG.confirm({ title: `Discard changes to ${esc(base(s.path))}?`, body: '<p>Your edits are not saved on the host.</p>', confirm: 'Discard', danger: true })) return;
    if (!stillOpen(s)) return;
    const keep = curTab(); // AC-791: đóng tab khác thì ở lại tab đang xem, chữ đang gõ không sang Host khác
    s.ed?.huy?.(); tabs.splice(tabs.indexOf(s), 1); if (keep === s) moveOn(s, cur); else cur = tabs.indexOf(keep); saveWs(s.host); return refreshAll();
  }
  if (!s.id || s.closing) return;
  if (!quiet) {
    s.closing = true;
    const ok = await JIG.modal({
      title: `Close ${esc(s.host)}?`, danger: true, body: '<p>Closing ends the tmux window. Use <b>Detach</b> to keep it running.</p><p class="faint" data-running hidden></p>',
      actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: 'Close window', kind: 'danger', value: true }],
      onMount(m) { // FR-80 của 1.22: lệnh còn chạy trong tab thì nói tên lệnh (cầu hỏi tmux trên Host, không chờ để mở hộp); con trỏ ở Cancel (an toàn)
        setTimeout(() => m.querySelector('.modal-foot .btn')?.focus(), 0);
        post('/ssh/tab', { host: s.host, lam: 'chay', id: s.id }).then((r) => { const n = m.querySelector('[data-running]'); if (n && r && r.ranh === false && r.lenh) { n.textContent = `“${r.lenh}” is still running in this terminal. Closing the terminal stops it.`; n.hidden = false; } });
      },
    });
    s.closing = false;
    if (!ok) { XT[s.host]?.focus(); return; }
    if (!stillOpen(s)) return;
  }
  // Tab cuối của host: đóng cửa sổ tmux cuối là kết thúc Phiên trên Host (End on Host của 1.22)
  const r = hasOther(s) ? await post('/ssh/tab', { host: s.host, lam: 'dong', id: s.id }) : await job(s.host, `Ending session on ${s.host}`, 20, () => post('/ssh/tat', { host: s.host, tren_host: true }));
  if (r.loi) return toast(esc(r.loi), 'err');
  gitlabOut(s.host, r);
  statusNow();
}
// AC-647 (FR-301): End on Host và ✕ tab cuối — cầu thu hồi token GitLab của các phiên trước khi tắt. Chỉ nói «Signed out» khi cầu báo ok;
// loi (GitLab không nhận, Host không trả lời) thì nói token còn sống tới hạn; không có trường gitlab (không có gì để thu hồi) thì im.
function gitlabOut(h, r) {
  if (r && r.gitlab === 'ok') toast(`Signed out of GitLab on ${esc(h)}.`, 'ok');
  else if (r && r.gitlab === 'loi') toast(`Jig could not sign out of GitLab on ${esc(h)}. The sign-in stops working by itself within 2 hours.`, 'err');
}
// Detach (D-10): đóng một tab, tmux của tab đó trên Host chạy tiếp (tab mới + hay lần mở Host sau nhận lại). Tab cuối của Host: ngắt Phiên, giữ tmux
// (Disconnect của 1.22). Host không có tmux thì nói rõ là chương trình sẽ dừng.
async function detach(s) {
  if (!s || s.kind !== 'term' || !s.id || !PHIEN()[s.host]) return;
  const h = s.host;
  if (ST && ST.giu_host === false && !await JIG.confirm({ title: `Disconnect ${esc(h)}?`, body: '<p>This Host has no tmux: what runs in its terminals stops when the connection closes.</p>', confirm: 'Disconnect', danger: true })) return;
  if (!stillOpen(s)) return;
  const r = hasOther(s) ? await post('/ssh/tab', { host: h, lam: 'tach', id: s.id }) : await post('/ssh/tat', { host: h });
  if (r.loi) return toast(esc(r.loi), 'err');
  if (ST && ST.giu_host !== false) toast(`Detached. tmux keeps ${esc(h)} running.`, 'info');
  statusNow();
}
// Disconnect (M-S11, việc của ⋯ Session 1.22): ngắt cả Phiên của Host, tmux trên Host chạy tiếp
async function disconnect(h) {
  if (!h || !PHIEN()[h]) return;
  if (ST && ST.giu_host === false && !await JIG.confirm({ title: `Disconnect ${esc(h)}?`, body: '<p>This Host has no tmux: what runs in its terminals stops when the connection closes.</p>', confirm: 'Disconnect', danger: true })) return;
  const r = await post('/ssh/tat', { host: h });
  if (r.loi) return toast(esc(r.loi), 'err');
  if (ST && ST.giu_host !== false) toast(`Detached. tmux keeps ${esc(h)} running.`, 'info');
  statusNow();
}

// ── Menu chuột phải của tab terminal: việc của ⋯ Session 1.22 (M-S11) ──
function termMenu(s) {
  const k = PHIEN()[s.host] || {}, why = whyNoWindow();
  return [
    { l: 'Extend session…', f: () => extendSession(s.host) }, { l: 'Saved commands…', f: () => savedCommands(s.host) }, { l: 'Ports…', f: () => ports(s.host) }, { l: 'Disconnect', f: () => disconnect(s.host) },
    { sep: 1 },
    { l: 'Rename terminal…', f: () => renameTerm(s) },
    ...(k.dut ? [{ l: 'Reconnect now', f: () => reconnect(s.host) }] : []),
    { l: 'Copy from terminal', f: () => copyTerm(s) },
    { l: 'Move to New Window', off: !!why, t: why, f: () => moveToWindow(s) }, // AC-353: mờ kèm lý do ngoài app hay CAU_TERM=ttyd
    { l: 'End on Host', danger: true, f: () => endOnHost(s.host) },
  ];
}
// AC-766 (FR-324): cầu đặt mốc mới = bây giờ + số giờ, nên số giờ nhỏ hơn giờ còn lại là rút ngắn. Hộp hiện giờ kết thúc mới; sớm hơn mốc đang có thì hỏi thêm một
// hộp. Set Session Timeout của Bảng lệnh (hours có sẵn) qua cùng chỗ hỏi. Mốc đọc lại sau mỗi hộp: Phiên có thể đã đóng hay được gia hạn ở cửa sổ khác.
const hoursOk = (g) => typeof g === 'number' && g >= 0.25 && g <= 24;
let exTick = null;
async function extendSession(h, hours) {
  let k = PHIEN()[h]; if (!k) return;
  let g = hours;
  if (g == null) {
    // AC-768: cầu chưa đọc được mốc (het null) thì nói chưa biết; mốc về lúc hộp đang mở thì draw đổi câu này.
    const endSay = (y) => { const t = now(), m0 = L.leftMin(y, t); return m0 == null ? 'Jig does not know yet when this Session ends. The new end replaces the current one.' : `Session ends in ${m0 >= 60 ? Math.floor(m0 / 60) + ' h ' + (m0 % 60) + ' m' : m0 + ' m'}, at ${L.clockTxt(L.endMs(y, t), t)}.`; };
    let unknown = L.endMs(k, now()) == null;
    const v = await JIG.modal({
      title: `Extend session on ${esc(h)}`, width: 440,
      body: `<p data-han-cu>${esc(endSay(k))}</p><div class="field"><label>Hours from now</label><input class="input" type="number" min="0.25" max="24" step="0.25" value="${Math.min(24, Math.max(0.25, (k.han_phut || 240) / 60))}" data-g></div><p class="sh-han-moi" role="status" data-han-moi></p>`,
      actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Extend', kind: 'primary', value: 1 }],
      onMount(m, done) {
        const i = m.querySelector('[data-g]'), out = m.querySelector('[data-han-moi]'), ok = [...m.querySelectorAll('.modal-foot .btn')].pop();
        const draw = () => {
          g = parseFloat(i.value); ok.disabled = !hoursOk(g);
          const t = now(), old = L.endMs(PHIEN()[h], t), next = t + g * 3600000, early = hoursOk(g) && old != null && next < old;
          const say = !hoursOk(g) ? 'Enter a number of hours from 0.25 to 24.' : `New end: ${L.clockTxt(next, t)}.${early ? ` This is earlier than the current end, ${L.clockTxt(old, t)}. The Session gets shorter.` : ''}`;
          if (out.textContent !== say) out.textContent = say;
          if (unknown && old != null) { unknown = false; m.querySelector('[data-han-cu]').textContent = endSay(PHIEN()[h]); }
          out.classList.toggle('som', early);
        };
        i.oninput = draw; i.onkeydown = (e) => { if (e.key === 'Enter' && !ok.disabled) { e.preventDefault(); done(1); } };
        exTick = draw; draw(); setTimeout(() => i.focus(), 40);
      },
    });
    exTick = null;
    if (!v) return;
  }
  if (!hoursOk(g)) return toast('Enter a number of hours from 0.25 to 24.', 'err');
  const gone = () => toast(`The Session on ${esc(h)} has closed. It was not extended.`, 'err');
  k = PHIEN()[h]; if (!k) return gone();
  const t = now(), old = L.endMs(k, t), next = t + g * 3600000, early = old != null && next < old;
  if (early) {
    if (!await JIG.confirm({ title: `Shorten session on ${esc(h)}?`, danger: true, confirm: 'Shorten session',
      body: `<p>The Session on <b>${esc(h)}</b> now ends at <b>${esc(L.clockTxt(old, t))}</b>. With this change it ends earlier, at <b>${esc(L.clockTxt(next, t))}</b>.</p>` })) return;
    if (!PHIEN()[h]) return gone();
  }
  const r = await post('/ssh/gia-han', { host: h, gio: g });
  if (r.loi) toast(esc(r.loi), 'err');
  await statusNow();
  if (!r.loi) toast(`Session on ${esc(h)} ${old == null ? 'updated' : early ? 'shortened' : 'extended'}. It now ends at ${esc(L.clockTxt(L.endMs(PHIEN()[h], now()) ?? now() + g * 3600000, now()))}.`, 'ok');
}
async function renameTerm(s) {
  const t = ((PHIEN()[s.host] || {}).tabs || []).find((y) => y.id === s.id) || {};
  let name = t.ten || '';
  const v = await JIG.modal({
    title: 'Rename terminal', width: 440, body: `<div class="field"><label>Name</label><input class="input" maxlength="40" value="${esc(name)}" data-n></div>`,
    actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Rename', kind: 'primary', value: 1 }],
    onMount(m, done) { const i = m.querySelector('[data-n]'); i.oninput = () => { name = i.value; }; i.onkeydown = (e) => { if (e.key === 'Enter') done(1); }; setTimeout(() => i.select(), 40); },
  });
  if (!v) return;
  const r = await post('/ssh/tab', { host: s.host, lam: 'doi-ten', id: s.id, ten: name });
  if (r.loi) toast(esc(r.loi), 'err');
  statusNow();
}
async function reconnect(h) {
  const r = await post('/ssh/noi-lai', { host: h, cay: HS[h] ? HS[h].root : '' });
  toast(r.loi ? esc(r.loi) : 'Run ssh again in every terminal.', r.loi ? 'err' : 'info');
  statusNow();
}
async function copyTerm(s) {
  // Chữ chọn bằng xterm (kéo trong Claude Code, Option+kéo) nằm ở trang này; còn lại là chữ tmux giữ, hỏi cầu
  const t = XT[s.host]?.term, chon = t && t.hasSelection && t.hasSelection() ? t.getSelection() : '';
  if (chon) {
    let ok = true;
    try { await W.navigator.clipboard.writeText(chon); } catch { try { W.top.webkit.messageHandlers.chep.postMessage(chon); } catch { ok = false; } }
    toast(ok ? 'Copied' : 'Could not copy to the clipboard.', ok ? 'ok' : 'err');
    return;
  }
  const r = await job(s.host, 'Copying terminal text', 15, () => post('/ssh/chep-term', { host: s.host, tab: s.id }));
  toast(r.loi ? esc(r.loi) : 'Copied', r.loi ? 'err' : 'ok');
}
async function endOnHost(h) {
  if (!await JIG.confirm({ title: `End everything on ${esc(h)}?`, body: '<p>Close the connection and stop what runs in its terminals on the Host.</p>', confirm: 'End on Host', danger: true })) return;
  const r = await job(h, `Ending session on ${h}`, 20, () => post('/ssh/tat', { host: h, tren_host: true }));
  if (r.loi) toast(esc(r.loi), 'err');
  else gitlabOut(h, r);
  statusNow();
}
// Lệnh lưu sẵn của host (1.22 lenh.js): Insert gõ lệnh vào terminal mà không bấm Enter
async function savedCommands(h) {
  let list = ((await JIG.get('/ssh/lenh-luu?host=' + encodeURIComponent(h))).lenh) || [];
  JIG.modal({
    title: 'Saved commands', width: 600, actions: [{ label: 'Close', kind: 'ghost', value: null }],
    body: `<p class="faint">Commands kept for this Host. Insert types one without pressing Enter.</p><div class="sh-pick" data-l></div><div class="sh-cmd-add"><input class="input" placeholder="Name" maxlength="60" data-n><input class="input mono" placeholder="Command" data-c><button class="btn" data-add>${icon('plus')}Add</button></div><p class="sh-goerr" data-err hidden></p>`,
    onMount(m, done) {
      const l = m.querySelector('[data-l]'), err = m.querySelector('[data-err]');
      const draw = () => { l.innerHTML = list.length ? list.map((c) => `<div class="sh-cmd" data-id="${esc(c.id)}"><span class="sh-cmd-t"><b>${esc(c.ten)}</b><span class="faint mono">${esc(c.lenh)}</span></span><button class="btn sm" data-go data-tip="Type it into the terminal without pressing Enter">Insert</button><button class="btn sm ghost icon" data-del aria-label="Delete ${esc(c.ten)}">${icon('trash')}</button></div>`).join('') : '<p class="faint">No saved commands yet.</p>'; };
      const say = (r) => { err.hidden = !r.loi; err.textContent = r.loi || ''; if (r.lenh) { list = r.lenh; draw(); } };
      l.onclick = async (e) => {
        const row = e.target.closest('[data-id]'); if (!row) return;
        if (e.target.closest('[data-go]')) { const r = await post('/ssh/lenh-luu/go', { host: h, id: row.dataset.id }); if (r.loi) return say(r); done(null); XT[h]?.focus(); }
        if (e.target.closest('[data-del]')) say(await post('/ssh/lenh-luu/xoa', { host: h, id: row.dataset.id }));
      };
      m.querySelector('[data-add]').onclick = async () => { const r = await post('/ssh/lenh-luu', { host: h, ten: m.querySelector('[data-n]').value, lenh: m.querySelector('[data-c]').value }); say(r); if (!r.loi) { m.querySelector('[data-n]').value = ''; m.querySelector('[data-c]').value = ''; } };
      draw();
    },
  });
}
// Ports (1.22 cong.js, FR-67): tunnel đi nhờ kết nối chính của Phiên.
// AC-336 (FR-221): bảng Forwarded Mac | Host | Direction | Every time như 1.22, câu đầy đủ khi rê; Mac → Host đang sống có Open in browser;
// tunnel đứt (master ssh mất, cầu xét lại khi GET kèm kiem) ghi closed kèm Reopen; tunnel đã lưu chưa mở có Open và Forget.
const congChu = (t) => (t.kieu === 'L' ? 'Mac ' + t.mac + ' → ' + t.dich + ':' + t.xa : 'Host ' + t.xa + ' → ' + t.dich + ':' + t.mac);
const congDu = (t) => (t.kieu === 'L' ? 'localhost:' + t.mac + ' on this Mac reaches ' + t.dich + ':' + t.xa + ' from the Host' : 'Port ' + t.xa + ' on the Host reaches ' + t.dich + ':' + t.mac + ' from this Mac');
const congCot = (t) => (t.kieu === 'L' ? ['localhost:' + t.mac, t.dich + ':' + t.xa, 'Mac → Host'] : [t.dich + ':' + t.mac, 'localhost:' + t.xa, 'Host → Mac']);
const congHang = (t, attr, tip, moi, nut) => { const [m, x, hu] = congCot(t); return `<tr ${attr} title="${esc(tip)}"><td class="mono${t.dut || !t.id ? ' sh-pt-dut' : ''}">${esc(m)}</td><td class="mono">${esc(x)}</td><td>${esc(hu)}</td><td>${moi}</td><td class="sh-pt-nut">${nut}</td></tr>`; };
async function ports(h) {
  let v = await JIG.get('/ssh/cong?host=' + encodeURIComponent(h) + '&kiem=1');
  seePorts(h, v);
  JIG.modal({
    title: `Ports on ${esc(h)}`, width: 680, actions: [{ label: 'Close', kind: 'ghost', value: null }],
    body: `<p class="faint sh-small">Forwarded</p><table class="sh-pt"><thead><tr><th>Mac</th><th>Host</th><th>Direction</th><th title="Open every time this Host connects">Every time</th><th></th></tr></thead><tbody data-l></tbody></table>`
      + `<div class="sh-pt-muc"><p class="faint sh-small">Listening on the Host</p><button class="btn sm ghost" data-nghe-moi title="Look again for listening ports">Look again</button></div>`
      + `<table class="sh-pn"><thead><tr><th>Port</th><th>Program</th><th></th></tr></thead><tbody data-nghe aria-label="Ports listening on the Host"></tbody></table>`
      + `<p class="faint sh-small">Add port</p><div class="sh-pt-f" data-f><label class="sh-pt-rong">Direction<select class="select" data-k><option value="L">Mac → Host (local forward)</option><option value="R">Host → Mac (remote forward)</option></select></label>`
      + `<label>Port on this Mac<input class="input mono" inputmode="numeric" autocomplete="off" data-m></label><label>Port on Host<input class="input mono" inputmode="numeric" autocomplete="off" placeholder="Same as Mac" data-x></label>`
      + `<label><span data-nhan-dich>Target on Host</span><input class="input mono" placeholder="localhost" autocomplete="off" spellcheck="false" data-d></label>`
      + `<p class="faint sh-small sh-pt-rong" data-goi></p><div class="sh-pt-rong sh-pt-gui"><label class="sh-pt-tu"><input type="checkbox" class="check" data-tu>Open every time this Host connects</label><button class="btn primary" data-add>${icon('plus')}Forward</button></div></div><p class="sh-goerr" data-err hidden></p>`,
    onMount(m) {
      const l = m.querySelector('[data-l]'), err = m.querySelector('[data-err]');
      const draw = () => {
        const cong = (v && v.cong) || [], luu = (v && v.luu) || [];
        l.innerHTML = cong.map((t) => congHang(t, `data-id="${esc(t.id)}"`, congDu(t),
          `<button class="btn sm ghost" data-keep aria-pressed="${t.luu ? 'true' : 'false'}" title="${t.luu ? 'Saved: opens every time this Host connects. Click to stop.' : 'Open every time this Host connects'}" aria-label="${esc((t.luu ? 'Stop opening ' : 'Always open ') + congChu(t))}">${t.luu ? 'Yes' : 'No'}</button>`,
          (t.dut ? '<span class="badge err" title="The connection to the Host dropped, so this forward is closed">closed</span><button class="btn sm" data-again>Reopen</button>'
            : t.kieu === 'L' ? `<a class="btn sm" href="http://localhost:${esc(String(t.mac))}/" target="_blank" rel="noopener" data-open>Open in browser</a>` : '')
          + `<button class="btn sm ghost icon" data-close aria-label="Stop ${esc(congChu(t))}" title="Stop this forward">${icon('x')}</button>`)).join('')
          + luu.map((t, i) => congHang(t, `data-luu="${i}"`, 'Saved, not open now. ' + congDu(t),
            '<span class="faint">Yes · saved, not open</span>',
            `<button class="btn sm" data-mo>Open</button><button class="btn sm ghost" data-quen aria-label="Forget ${esc(congChu(t))}" title="Stop opening this forward every time this Host connects">Forget</button>`)).join('')
          || '<tr><td colspan="5" class="faint">No forwarded ports. Forward one from the list below, or add a port.</td></tr>';
        if (v && v.bao) { err.hidden = false; err.textContent = v.bao; }
      };
      const take = (r) => { if (r.cong) { v = r; seePorts(h, r); } err.hidden = !r.loi; err.textContent = r.loi || ''; draw(); };
      // D-19 (Q-M4), AC-337 (FR-221): cổng đang nghe trên Host là bảng Port | Program như 1.22 cong.js, Look again hỏi lại; Forward một lần bấm.
      // Mỗi lượt hỏi có số thứ tự: lượt cũ về muộn không đè lượt mới.
      const nl = m.querySelector('[data-nghe]'); let soNghe = 0;
      const dongNghe = (t, lop) => `<tr><td colspan="3" class="${lop || 'faint'}">${t}</td></tr>`;
      const listen = async () => {
        const so = ++soNghe;
        if (!nl.children.length) nl.innerHTML = dongNghe('<span class="spin"></span> Looking for ports…');
        const k = await job(h, `Looking for ports on ${h}`, 15, () => JIG.get('/ssh/cong/nghe?host=' + encodeURIComponent(h))), ds = (k && k.nghe) || [];
        if (!nl.isConnected || so !== soNghe) return;
        nl.innerHTML = ds.map((x, i) => `<tr data-xa="${esc(String(x.xa))}"><td class="mono">${esc(String(x.xa) + (x.dich !== 'localhost' ? ' on ' + x.dich : ''))}</td><td>${esc(x.ten || '')}</td><td class="sh-pt-nut">${x.da ? `<span class="faint mono">Mac ${esc(String(x.mac))}</span>` : `<button class="btn sm" data-fw="${i}" ${x.mac ? '' : 'disabled'} ${x.mac ? '' : `data-tip="No free port near ${esc(String(x.xa))} on this Mac. Use Add port below."`} aria-label="Forward Host port ${esc(String(x.xa))} to Mac port ${esc(String(x.mac || ''))}">${x.mac && x.mac !== x.xa ? 'Forward to Mac ' + esc(String(x.mac)) : 'Forward'}</button>`}</td></tr>`).join('')
          + (k && k.loi ? dongNghe(esc(k.loi), 'sh-goerr') : ds.length ? '' : dongNghe('Nothing is listening on the Host that Jig can see.'));
        nl.onclick = async (e) => {
          const b = e.target.closest('[data-fw]'); if (!b) return; const x = ds[+b.dataset.fw]; b.disabled = true;
          const r = await job(h, `Opening port ${x.mac}`, 15, () => post('/ssh/cong', { host: h, kieu: 'L', mac: x.mac, xa: x.xa, dich: x.dich }));
          take(r); if (!r.loi) toast(`Forwarded. localhost:${esc(String(x.mac))} on this Mac now reaches port ${esc(String(x.xa))} on the Host.`, 'ok');
          listen();
        };
      };
      m.querySelector('[data-nghe-moi]').onclick = () => listen();
      listen();
      l.onclick = async (e) => {
        const sv = e.target.closest('[data-luu]');
        if (sv) {
          const c = ((v && v.luu) || [])[+sv.dataset.luu]; if (!c) return;
          if (e.target.closest('[data-mo]')) { take(await job(h, `Opening port ${c.mac}`, 15, () => post('/ssh/cong', { host: h, kieu: c.kieu, mac: c.mac, xa: c.xa, dich: c.dich }))); statusNow(); }
          if (e.target.closest('[data-quen]')) take(await post('/ssh/cong/luu', { host: h, spec: [c.kieu, c.mac, c.xa, c.dich].join(':'), luu: false }));
          return;
        }
        const row = e.target.closest('[data-id]'); if (!row) return;
        const t = (v.cong || []).find((c) => String(c.id) === row.dataset.id);
        if (e.target.closest('[data-close]')) { take(await job(h, `Closing port ${t ? t.mac : row.dataset.id}`, 15, () => post('/ssh/cong/dong', { host: h, id: row.dataset.id }))); statusNow(); }
        if (e.target.closest('[data-again]')) { take(await job(h, `Reopening port ${t ? t.mac : row.dataset.id}`, 15, () => post('/ssh/cong/lai', { host: h, id: row.dataset.id }))); statusNow(); }
        if (e.target.closest('[data-keep]')) take(await post('/ssh/cong/luu', { host: h, id: row.dataset.id, luu: !(t && t.luu) }));
      };
      // AC-337 (FR-221): ô thêm cổng có nhãn như 1.22 cong.js; câu giải thích và nhãn đích đổi theo chiều; ô Open every time lưu tunnel vừa mở.
      const f = m.querySelector('[data-f]'), q = (k) => f.querySelector(`[data-${k}]`);
      const congGoi = () => {
        const k = q('k').value, mc = q('m').value.trim() || '…', x = q('x').value.trim() || mc, d = q('d').value.trim() || 'localhost';
        q('nhan-dich').textContent = k === 'L' ? 'Target on Host' : 'Target on Mac';
        q('goi').textContent = k === 'L' ? 'localhost:' + mc + ' on this Mac reaches ' + d + ':' + x + ' from the Host. Only this Mac can use it.'
          : 'Port ' + x + ' on the Host reaches ' + d + ':' + mc + ' from this Mac. Only the Host itself can use it.';
      };
      f.oninput = congGoi; f.onchange = congGoi;
      f.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('input.input')) { e.preventDefault(); q('add').click(); } };
      q('add').onclick = async () => {
        const nut = q('add'), k = q('k').value, mac = +q('m').value, xa = +q('x').value;
        nut.disabled = true;
        try {
          let r = await job(h, `Opening port ${mac || xa}`, 15, () => post('/ssh/cong', { host: h, kieu: k, mac: mac || xa, xa: xa || mac, dich: q('d').value.trim() || 'localhost' }));
          if (r.loi) {
            if (r.goi_y && k === 'L') { if (!q('x').value) q('x').value = q('m').value; q('m').value = r.goi_y; congGoi(); }
            return take(r);
          }
          const moi = (r.cong || []).slice(-1)[0];
          if (q('tu').checked && moi) { const s2 = await post('/ssh/cong/luu', { host: h, id: moi.id, luu: true }); if (s2.loi) { take(r); err.hidden = false; err.textContent = s2.loi; return; } r = s2; }
          q('m').value = q('x').value = ''; q('tu').checked = false; congGoi();
          take(r); statusNow(); listen();
        } finally { nut.disabled = false; }
      };
      congGoi();
      draw();
    },
  });
}

function drawMain() {
  if (!el) return;
  const s = curTab();
  if (s && s.kind === 'file') drawEditor(s); else drawTerm();
  drawHold();
  const b = bodyEl(), at = document.activeElement;
  if (!hold || at?.closest?.('.backdrop')) return; // đang ở hộp thoại: để yên con trỏ và dấu của nó
  // note: lớp giữ tiêu điểm của ui/jig.js không tự đưa con trỏ sang ô nhập của terminal đang hiện, hay sang dòng cùng tên trong cây tệp của Host khác.
  // Chỉ lấy con trỏ khi nó ở body hay ở ô nhập của terminal; khung không có tiêu điểm (đang ở màn khác, bảng lệnh) thì không giành
  document.__jigKeepFocus?.note(b);
  if (document.hasFocus?.() && (!at || at === document.body || at.classList.contains('xterm-helper-textarea'))) b.focus({ preventScroll: true });
}
/** Người dùng bấm vào thân màn khi đang giữ con trỏ. vd: bấm câu báo → câu mất, con trỏ vào terminal */
function dropHold() {
  const s = hold; if (!s) return;
  hold = null; drawHold();
  if (s.kind === 'term') XT[s.host]?.focus(); else s.ed?.focus?.();
}
const bodyEl = () => el.querySelector('[data-body]');
const xtsEl = () => el.querySelector('[data-xts]');
const clearBody = (b, keep) => { [...b.children].forEach((n) => { if (n !== keep && !(n.matches && n.matches('[data-xts]'))) n.remove(); }); };

// ── Terminal thật (M-S1) ──
function ensureX(h) {
  if (!HS[h]) {
    HS[h] = { host: h, home: '', root: lsGet('sh-root:' + h, ''), hist: [], open: new Set(), dirs: new Map(), sel: '', hidden: !!JIG.store.get('sh-hidden', false), fresh: new Map(), grew: new Map(), edit: null, scroll: 0, age: 0, queue: [], busy: false, first: true };
    loadFirst(HS[h]);
  }
  return HS[h];
}
function termFor(h) {
  if (XT[h] || !termReady() || !el) return XT[h];
  XT[h] = createTerm(h, xtsEl(), { onFocusWanted: () => curHost() === h && curTab()?.kind === 'term' && !hold && !typing(), toast });
  return XT[h];
}
const typing = () => { const a = document.activeElement; if (!a || a === document.body || a.classList.contains('xterm-helper-textarea')) return false; return a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable || (a.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|file)$/i.test(a.type || '')); };
function drawTerm() {
  const t = bodyEl(), s = curTab(), xts = xtsEl();
  t.className = 'sh-body sh-term';
  clearBody(t);
  if (!s || s.kind !== 'term') {
    xts.hidden = true;
    t.insertAdjacentHTML('beforeend', `<div class="sh-empty"><div class="sh-empty-ico">${icon('terminal')}</div><b>No terminal open</b><span>Choose a host from the menu above Explorer to open a terminal.</span><span class="faint sh-small">Sessions run in tmux on the host, so closing Jig does not stop them.</span>${WS.length && !Object.keys(PHIEN()).length ? `<button class="btn sm ghost" data-reopen>${icon('refresh')}Reopen last workspace…</button>` : ''}</div>`);
    t.querySelector('[data-reopen]')?.addEventListener('click', reopenWs);
    return;
  }
  const k = PHIEN()[s.host];
  if (k && k.ket_noi === 'dut') { // dải kết nối 1.22 (FR-66) trong callout của prototype (L2)
    t.insertAdjacentHTML('beforeend', `<div class="callout err sh-lost">${icon('alert')}<span><b>Connection lost.</b> ${k.tu_noi ? `Reconnecting (${k.lan_noi || 1}/${k.toi_da_noi || 8})…` : 'Check the network, then reconnect.'} ${k.giu_tren_host ? 'Programs keep running on the Host.' : ''}</span><button class="btn sm" data-reconnect>Reconnect now</button></div>`);
    t.querySelector('[data-reconnect]').onclick = () => reconnect(s.host);
  }
  if (!termReady()) { xts.hidden = true; t.insertAdjacentHTML('beforeend', '<div class="callout err">' + icon('alert') + '<span>This page cannot show terminals (xterm.js did not load). Reload Jig.</span></div>'); return; }
  xts.hidden = !s.id;
  if (!s.id) { t.insertAdjacentHTML('beforeend', `<div class="sh-empty"><span class="spin"></span><span class="faint sh-small">Connecting to ${esc(s.host)}…</span></div>`); return; }
  const x = termFor(s.host);
  Object.values(XT).forEach((y) => y.el.classList.toggle('on', y === x));
  if (x) { x.show(s.id); if (!typing() && hold !== s) x.focus(); W.term = x.term; }
}

// ── Explorer ──
function drawEx() {
  if (!el) return;
  const box = el.querySelector('[data-ex]'), x = X();
  box.dataset.k = x ? x.host : '';
  if (!x) { box.innerHTML = `<div class="sh-ex-empty">${icon('folder')}<b>Explorer</b><span>Files of the host show here once a terminal is open.</span></div>`; return; }
  if (!x.root) { box.innerHTML = `<div class="sh-ex-empty"><span class="spin"></span><span>Reading…</span></div>`; return; }
  const shown = L.crumbs(x.root, x.home);
  box.innerHTML = `<div class="sh-ex-h"><b>Explorer</b><span class="sh-count" data-count></span><span class="grow"></span>
        <button class="btn sm ghost" data-find aria-haspopup="menu" data-tip="Go to File ⌘P · Find in Folder ⌘⇧F">${icon('search')}Find</button>
        <button class="btn sm ghost icon" data-hidden aria-pressed="${x.hidden}" data-tip="${x.hidden ? 'Hide' : 'Show'} hidden files" aria-label="Show hidden files">${x.hidden ? icon('eye') : ic('hide')}</button>
        <button class="btn sm ghost icon" data-more aria-haspopup="menu" data-tip="More" aria-label="More actions">${ic('more')}</button></div>
      <div class="sh-path"><button class="btn sm ghost icon" data-back ${x.hist.length ? '' : 'disabled'} data-tip="Back" aria-label="Back">${ic('back')}</button><button class="btn sm ghost icon" data-upl ${x.root === '/' ? 'disabled' : ''} data-tip="Up one level" aria-label="Up one level">${ic('up')}</button>
        <nav class="sh-crumbs" data-crumbs aria-label="Folder path">${shown.map((c, i) => `${(i > 0 && shown[0].p !== '/') || i > 1 ? '<span class="sh-sep">/</span>' : ''}<button class="sh-crumb ${i === shown.length - 1 ? 'on' : ''}" data-cr="${esc(c.p)}" ${c.cut ? `title="${esc(c.cut)}"` : `title="${esc(c.p)}"`}>${esc(c.p === x.home ? '~' : c.n)}</button>`).join('')}</nav>
        <button class="btn sm ghost icon" data-go data-tip="Go to Folder ⌘⇧R" aria-label="Go to folder">${ic('pencil')}</button></div>
      <div class="sh-goto" data-goto hidden><input class="input mono" data-gi role="combobox" aria-label="Go to folder" aria-autocomplete="list" spellcheck="false" autocomplete="off" placeholder="Path · Tab suggests folders"><div class="sh-sug" data-sug hidden role="listbox"></div><p class="sh-goerr" data-goerr hidden></p></div>
      <div class="sh-tree" data-tree role="tree" aria-label="Files on ${esc(x.host)}"></div>
      <div class="sh-q" data-q></div>
      <div class="sh-upd" data-upd><span class="sh-ring" data-ring></span><span data-updt>Updated just now</span><span class="grow"></span><button class="btn sm ghost icon" data-refresh data-tip="Refresh now" aria-label="Refresh now">${icon('refresh')}</button></div>
      <input type="file" multiple hidden data-file-in><input type="file" webkitdirectory hidden data-dir-in>`;
  box.querySelector('[data-find]').onclick = (e) => menu(e.currentTarget, [{ l: 'Go to File…', k: '⌘P', f: () => goToFile(x) }, { l: 'Find in Folder…', k: '⌘⇧F', f: () => findIn(x, x.root) }]);
  box.querySelector('[data-hidden]').onclick = () => { setHidden(x, !x.hidden); toast(x.hidden ? 'Showing hidden files' : 'Hiding hidden files', 'info'); };
  box.querySelector('[data-more]').onclick = (e) => menu(e.currentTarget, ctxItems(x.root, true));
  box.querySelector('[data-back]').onclick = () => { if (x.hist.length) setRoot(x, x.hist.pop(), true); };
  box.querySelector('[data-upl]').onclick = () => setRoot(x, parent(x.root));
  box.querySelectorAll('[data-cr]').forEach((b) => (b.onclick = () => b.dataset.cr !== x.root && setRoot(x, b.dataset.cr)));
  box.querySelector('[data-go]').onclick = openGo;
  box.querySelector('[data-refresh]').onclick = () => refresh(x, true);
  const fin = box.querySelector('[data-file-in]'), din = box.querySelector('[data-dir-in]'); // AC-775: ô chọn thuộc về x của lần vẽ này
  fin.onchange = (e) => { const fs = [...e.target.files]; e.target.value = ''; enqueue(x, fs, fin.dataset.upTo || x.root); };
  din.onchange = (e) => { const fs = [...e.target.files]; e.target.value = ''; pickFolder(x, fs, din.dataset.upTo || x.root); }; // AC-751
  wireGo(box, x);
  drawTree(); drawQueue(); paintUpd();
}
const setHidden = (x, v) => { x.hidden = v; JIG.store.set('sh-hidden', v); drawEx(); };

async function readDirs(x, paths) {
  const r = await post('/ssh/thu-muc-nhieu', { host: x.host, ds: paths });
  if (r.loi) return r;
  if (r.nha) x.home = r.nha;
  return r;
}
async function loadFirst(x) {
  const want = x.root || '~';
  let r = await readDirs(x, [want]);
  let d = r.ds && r.ds[0];
  if (!r.loi && d && d.mat && want !== '~') { // FR-87 của 1.22: gốc nhớ không còn thì về home
    toast(`Could not open ${esc(want)} on ${esc(x.host)}, so Explorer shows your home folder.`, 'warn');
    r = await readDirs(x, ['~']); d = r.ds && r.ds[0];
  }
  if (r.loi || !d || d.mat) { x.err = r.loi || 'This folder no longer exists on the Host.'; x.root = x.root || '/'; if (X() === x) drawEx(); return; }
  x.root = d.that || want; x.open.add(x.root); x.dirs.set(x.root, d); x.age = 0;
  lsSet('sh-root:' + x.host, x.root);
  if (X() === x) { drawEx(); openPending(x); }
}

// AC-789: mọi thao tác Explorer nhận x (Explorer nơi thao tác bắt đầu), không hỏi lại X() sau khi chờ người dùng hay chờ mạng.
async function setRoot(x, p, fromBack) {
  if (gone(x, L.tilde(p, x.home), 'Not opened')) return;
  if (!x.dirs.has(p)) {
    const r = await readDirs(x, [p]), d = r.ds && r.ds[0];
    if (r.loi || !d || d.mat) return toast('No such folder: ' + esc(p), 'err');
    x.dirs.set(p, d);
  }
  if (!fromBack && p !== x.root) x.hist.push(x.root);
  x.root = p; x.open.add(p); x.sel = ''; x.scroll = 0; lsSet('sh-root:' + x.host, p);
  saveWs(x.host);
  if (X() !== x) return;
  drawEx(); el.querySelector('.sh-tree')?.classList.add('sh-rooted');
}

// AC-458: một DateTimeFormat dựng sẵn, cùng chữ với Date.toLocaleString('en-GB') (dựng formatter mỗi hàng mỗi lần vẽ cây)
const WHEN = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
// AC-458: dữ liệu một thư mục như lượt trước thì lượt 10 s không vẽ lại cây (không mất hover, không dựng lại innerHTML)
const dirSig = (d) => (d ? JSON.stringify([d.mat || false, d.loi || '', d.cat || false, d.that || '', d.ds || []]) : '');

function drawTree() {
  const x = X(), tree = el && el.querySelector('[data-tree]'); if (!x || !tree) return;
  const hadFocus = tree.contains(document.activeElement) && !document.activeElement.matches('input');
  const dirtyPaths = new Set(tabs.filter((s) => s.kind === 'file' && s.host === x.host && isDirty(s)).map((s) => s.path));
  const list = L.rows(x), t = now();
  if (x.err && !x.dirs.has(x.root)) { tree.innerHTML = `<p class="sh-note sh-note-err" style="--d:0">${esc(x.err)}</p>`; el.querySelector('[data-count]').textContent = ''; return; }
  tree.innerHTML = list.map((r) => {
    const pad = `style="--d:${r.depth}"`;
    if (r.note) return `<p class="sh-note ${r.err ? 'sh-note-err' : ''}" ${pad}>${r.note === 'Reading…' ? '<span class="spin"></span>' : ''}${esc(r.note)}</p>`;
    if (r.input) { const e = x.edit; return `<div class="sh-inrow" ${pad}><span class="sh-car"></span>${e.kind === 'dir' || (e.kind === 'rename' && e.dir) ? icon('folder') : ic('file')}<input class="input mono sh-name" data-name value="${esc(e.value || '')}" aria-label="${e.kind === 'rename' ? 'New name' : e.kind === 'dir' ? 'Folder name' : 'File name'}" aria-invalid="${!!e.err}" spellcheck="false" autocomplete="off">${e.err ? `<p class="sh-inerr" role="alert">${esc(e.err)}</p>` : ''}</div>`; }
    const n = r.node, fresh = x.fresh.has(r.p) && t - x.fresh.get(r.p) < L.FRESH_MS, grew = x.grew.has(r.p) && t - x.grew.get(r.p) < L.GREW_MS;
    const sub = r.dir && x.dirs.get(r.p), kids = !r.dir ? null : typeof n.so === 'number' ? n.so : sub && !sub.mat && !sub.loi ? sub.ds.length : null; // số mục: cầu đếm cùng lượt ls (n.so), không thì thư mục đã đọc
    const when = typeof n.luc === 'number' ? WHEN.format(n.luc * 1000) : n.luc || '';
    const title = [n.ten, r.dir ? (kids == null ? '' : `${kids} item${kids === 1 ? '' : 's'}`) : sizeTxt(n.co), when].filter(Boolean).join(' · ');
    const lock = L.isLock(n.ten);
    return `<div class="sh-row ${r.dir ? 'dir' : ''} ${x.open.has(r.p) ? 'open' : ''} ${x.sel === r.p ? 'sel' : ''} ${fresh ? 'fresh' : ''} ${lock ? 'lock' : ''} ${n.ten.startsWith('.') ? 'dotf' : ''} ${isOpenFile(x, r.p) ? 'shown' : ''}" role="treeitem" ${r.dir ? `aria-expanded="${x.open.has(r.p)}"` : ''} aria-selected="${x.sel === r.p}" tabindex="${x.sel === r.p ? 0 : -1}" data-p="${esc(r.p)}" ${pad} title="${esc(title)}">
        <span class="sh-car">${r.dir ? icon('right') : ''}</span>${icon(L.iconOf(r))}<span class="sh-nm">${esc(n.ten)}</span>${dirtyPaths.has(r.p) ? '<span class="sh-dirty" title="Unsaved changes"></span>' : ''}${fresh ? '<span class="sh-newb">new</span>' : ''}
        ${r.dir ? '' : `<span class="sh-sz ${grew ? 'grew' : ''}">${sizeTxt(n.co)}</span>`}
        <span class="sh-acts">${r.dir ? `<button data-a="jump" data-tip="Jump into folder" aria-label="Jump into ${esc(n.ten)}">${ic('jump')}</button><button data-a="term" data-tip="Open terminal here" aria-label="Open terminal in ${esc(n.ten)}" class="mono">&gt;_</button><button data-a="claude" data-tip="Open Claude here" aria-label="Open Claude in ${esc(n.ten)}" class="sh-cl">✻</button>` : ''}<button data-a="dl" data-tip="Download${r.dir ? ' as .tar.gz' : ''}" aria-label="Download ${esc(n.ten)}">${icon('download')}</button></span></div>`;
  }).join('') || `<p class="sh-note">This folder is empty.</p>`;
  const cnt = list.filter((r) => r.p).length; el.querySelector('[data-count]').textContent = `${cnt} item${cnt === 1 ? '' : 's'}`;
  tree.scrollTop = x.scroll;
  if (!tree.querySelector('[tabindex="0"]')) tree.querySelector('.sh-row')?.setAttribute('tabindex', '0');
  if (hadFocus) tree.querySelector('.sh-row.sel')?.focus({ preventScroll: true });
  wireTree(tree, x);
  const ni = tree.querySelector('[data-name]');
  if (ni) { ni.focus(); const dot = ni.value.lastIndexOf('.'); ni.setSelectionRange(0, dot > 0 && x.edit.kind !== 'dir' ? dot : ni.value.length); wireName(ni, x); }
}
const isOpenFile = (x, p) => curTab()?.kind === 'file' && curTab().host === x.host && curTab().path === p;
const nodeOf = (x, p) => { const d = x.dirs.get(parent(p)); return d && !d.mat ? d.ds.find((k) => k.ten === base(p)) : null; };
const isDirP = (x, p) => p === x.root || !!(nodeOf(x, p) || {}).thu_muc;

function wireTree(tree, x) {
  tree.onscroll = () => { x.scroll = tree.scrollTop; };
  tree.onclick = (e) => {
    const row = e.target.closest('.sh-row'); if (!row) return; const p = row.dataset.p, a = e.target.closest('[data-a]')?.dataset.a;
    select2(p, row);
    if (a === 'jump') return setRoot(x, p);
    if (a === 'term') return connect(x.host, p);
    if (a === 'claude') return connect(x.host, p, true);
    if (a === 'dl') return download(x, p);
    activate(p);
  };
  tree.oncontextmenu = (e) => { e.preventDefault(); const row = e.target.closest('.sh-row'); if (row) select2(row.dataset.p, row); menu({ x: e.clientX, y: e.clientY }, ctxItems(row ? row.dataset.p : x.root, !row)); };
  tree.onkeydown = (e) => {
    if (e.target.matches('input')) return;
    const rs = [...tree.querySelectorAll('.sh-row')], i = rs.findIndex((r) => r.dataset.p === x.sel), r = rs[i];
    const go = (j) => { const n = rs[Math.max(0, Math.min(rs.length - 1, j))]; if (n) { select2(n.dataset.p, n); n.focus(); n.scrollIntoView({ block: 'nearest' }); } };
    const m = e.metaKey; // M-S3: chỉ ⌘
    if (e.key === 'ArrowDown') { e.preventDefault(); go(i + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); go(i - 1); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); } else if (e.key === 'End') { e.preventDefault(); go(rs.length - 1); }
    else if (e.key === 'ArrowRight' && r?.classList.contains('dir')) { e.preventDefault(); if (!x.open.has(x.sel)) activate(x.sel); else go(i + 1); }
    else if (e.key === 'ArrowLeft' && r) { e.preventDefault(); if (r.classList.contains('dir') && x.open.has(x.sel)) activate(x.sel); else { const pp = parent(x.sel), pr = rs.findIndex((n) => n.dataset.p === pp); if (pr >= 0) go(pr); } }
    else if (e.key === 'Enter' && r) { e.preventDefault(); activate(x.sel); } // Q-M11: Enter mở, F2 đổi tên
    else if (e.key === 'F2' && r) { e.preventDefault(); startEdit(x, 'rename', x.sel); }
    else if (m && e.key === 'Backspace' && r) { e.preventDefault(); del(x, x.sel); }
    else if (m && e.altKey && e.code === 'KeyC' && r) { e.preventDefault(); JIG.copy(x.sel, 'Path copied'); }
  };
  // Kéo tệp từ Finder thả vào thư mục (1.22 st-q). AC-753 (FR-319): thư mục kéo vào lên cả cây (Entries API), tệp lẫn vào lên như cũ
  const target = (ev) => { const row = ev.target.closest('.sh-row'); return !row ? x.root : row.classList.contains('dir') ? row.dataset.p : parent(row.dataset.p); };
  const clear = () => { dragging = false; tree.classList.remove('drop'); tree.querySelectorAll('.dropto').forEach((n) => n.classList.remove('dropto')); };
  tree.ondragover = (e) => { if (![...(e.dataTransfer?.types || [])].includes('Files')) return; e.preventDefault(); dragging = true; tree.classList.add('drop'); const t = target(e); tree.querySelectorAll('.sh-row.dropto').forEach((n) => n.classList.remove('dropto')); tree.querySelector(`.sh-row[data-p="${CSS.escape(t)}"]`)?.classList.add('dropto'); };
  tree.ondragleave = (e) => { if (!tree.contains(e.relatedTarget)) clear(); };
  tree.ondrop = (e) => {
    e.preventDefault(); const t = target(e); clear();
    const files = [], roots = []; // webkitGetAsEntry, getAsFile chỉ dùng được trong lúc xử lý drop: lấy hết ở đây rồi mới duyệt bất đồng bộ
    for (const it of e.dataTransfer.items || []) { if (it.kind !== 'file') continue; const en = it.webkitGetAsEntry && it.webkitGetAsEntry(); if (en && en.isDirectory) { roots.push(en); continue; } const f = it.getAsFile(); if (f) files.push(f); }
    if (!files.length && !roots.length) files.push(...(e.dataTransfer.files || []));
    if (roots.length) dropFolders(x, roots, files, t); else enqueue(x, files, t);
  };
}
function select2(p, row) {
  const x = X(); x.sel = p;
  el.querySelectorAll('.sh-row').forEach((n) => { const on = n.dataset.p === p; n.classList.toggle('sel', on); n.setAttribute('aria-selected', on); n.tabIndex = on ? 0 : -1; });
  if (row && document.activeElement !== row) row.focus({ preventScroll: true });
}
async function activate(p) {
  const x = X(); if (!x) return;
  if (!isDirP(x, p)) return openFile(x, p);
  if (x.open.has(p) && p !== x.root) { x.open.delete(p); drawTree(); return; }
  x.open.add(p);
  if (!x.dirs.has(p)) { drawTree(); const r = await readDirs(x, [p]); x.dirs.set(p, r.loi ? { ds: [], loi: r.loi } : r.ds[0]); }
  if (X() === x) drawTree();
}

// ── Menu nổi chung: nút Find, ⋯, chuột phải cây, chuột phải tab terminal ──
let menuEl = null;
function closeMenu() { menuEl?.remove(); menuEl = null; }
function menu(at, items) {
  closeMenu();
  const back = document.activeElement;
  const m = (menuEl = document.createElement('div')); m.className = 'sh-menu'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => (it.sep ? '<hr>' : `<button role="${it.check != null ? 'menuitemcheckbox' : 'menuitem'}" ${it.check != null ? `aria-checked="${it.check}"` : ''} data-i="${i}" class="${it.danger ? 'danger' : ''}" ${it.off ? 'disabled' : ''} ${it.t ? `title="${esc(it.t)}"` : ''}><span class="sh-mi">${it.check ? icon('check') : ''}</span><span>${esc(it.l)}</span>${it.k ? `<kbd>${it.k}</kbd>` : ''}</button>`)).join('');
  document.body.append(m);
  const btn = !!at.getBoundingClientRect, r = btn ? at.getBoundingClientRect() : { left: at.x, right: at.x, bottom: at.y };
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(W.innerWidth - w - 8, r.left)) + 'px';
  m.style.top = Math.max(8, Math.min(W.innerHeight - h - 8, r.bottom + (btn ? 4 : 0))) + 'px';
  m.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b || b.disabled) return; closeMenu(); items[+b.dataset.i].f(); };
  m.onkeydown = (e) => { const bs = [...m.querySelectorAll('button')].filter((x) => !x.disabled), i = bs.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); } if (e.key === 'Escape') { e.preventDefault(); closeMenu(); if (back && back.isConnected && back !== document.body) back.focus(); } };
  [...m.querySelectorAll('button')].find((x) => !x.disabled)?.focus();
}
let picking = null; // ô chọn đang mở: giữ tham chiếu vì Explorer có thể vẽ lại và bỏ ô này trước khi người dùng chọn xong
// Menu chuột phải như 1.22 (menu-cay), thứ tự B4 kiểm kê. Đứng ở tệp thì thao tác thư mục áp vào thư mục chứa nó.
function ctxItems(p, isRoot) {
  const x = X(), box = el.querySelector('[data-ex]');
  const pick = (i) => (it) => { picking = i; picking.dataset.upTo = it.dir; picking.click(); }; // AC-775: ô lấy lúc mở menu, cùng Host với đường dẫn của menu
  const act = {
    'goto-file': () => goToFile(x), find: (it) => findIn(x, it.dir), 'new-file': (it) => startEdit(x, 'file', it.dir), 'new-dir': (it) => startEdit(x, 'dir', it.dir),
    upload: pick(box.querySelector('[data-file-in]')),
    'upload-dir': pick(box.querySelector('[data-dir-in]')), // AC-751: input webkitdirectory (bảng chọn thư mục, AC-762)
    term: (it) => connect(x.host, it.dir), claude: (it) => connect(x.host, it.dir, true), 'claude-nguy': (it) => connect(x.host, it.dir, 'nguy'), root: (it) => setRoot(x, it.dir),
    hidden: () => setHidden(x, !x.hidden), refresh: () => refresh(x, true), rename: () => startEdit(x, 'rename', p), delete: () => del(x, p), copy: () => JIG.copy(p, 'Path copied'), download: () => download(x, p),
  };
  return L.ctxSpec(p, isRoot, { isDir: isDirP(x, p), root: x.root, hidden: x.hidden }).map((it) => (it.sep ? it : { ...it, f: () => act[it.id](it) }));
}

// ── Ô nhập tên tại chỗ: New File, New Folder, Rename ──
async function startEdit(x, kind, p) {
  const verb = kind === 'rename' ? 'Not renamed' : 'Not created';
  if (gone(x, base(p), verb)) return;
  if (X() !== x) return toast(`${verb}: Explorer no longer shows ${esc(x.host)}. Open that Host, then try again.`, 'warn'); // ô nhập tên nằm trong cây của Host đó
  if (kind === 'rename') { const n = nodeOf(x, p); if (!n) return; x.edit = { kind, path: p, parent: parent(p), value: n.ten, dir: !!n.thu_muc }; }
  else { x.edit = { kind, parent: p, value: '' }; x.open.add(p); if (!x.dirs.has(p)) { const r = await readDirs(x, [p]); if (!r.loi) x.dirs.set(p, r.ds[0]); } }
  drawTree(); paintUpd();
}
function wireName(i, x) {
  const done = async () => {
    const e = x.edit, v = i.value.trim(), d = x.dirs.get(e.parent);
    const err = L.nameError(v, d && d.ds ? d.ds.map((k) => k.ten) : [], e.kind === 'rename' ? base(e.path) : null);
    if (err) { e.err = err; e.value = i.value; drawTree(); return; }
    const p = join(e.parent, v);
    if (e.kind === 'rename' && v === base(e.path)) { x.edit = null; drawTree(); paintUpd(); return; }
    // FR-171: host PREPROD, PROD gõ tên env trước khi tạo hay đổi tên (env thấp ghi ngay như prototype)
    const where = `<code>${esc(L.tilde(e.kind === 'rename' ? e.path : p, x.home))}</code> on <b>${esc(x.host)}</b>`;
    const xn = await askWrite(x.host, e.kind === 'rename'
      ? { title: `Rename ${esc(base(e.path))} to ${esc(v)}?`, body: `<p>This renames ${where}.</p>`, confirm: 'Rename' }
      : { title: `Create ${esc(v)}?`, body: `<p>This creates ${where}.</p>`, confirm: 'Create' });
    if (xn == null || gone(x, e.kind === 'rename' ? base(e.path) : v, e.kind === 'rename' ? 'Not renamed' : 'Not created')) { e.value = i.value; drawTree(); return; }
    const r = e.kind === 'rename' ? await post('/ssh/doi-ten', { host: x.host, duong: e.path, ten: v, xac_nhan: xn }) : await post('/ssh/tao', { host: x.host, cha: e.parent, ten: v, kieu: e.kind === 'dir' ? 'thu_muc' : 'tep', xac_nhan: xn });
    if (r.ton_tai || r.loi) { e.err = r.ton_tai ? `${v} already exists here.` : r.loi; e.value = i.value; drawTree(); return; }
    if (e.kind === 'rename') {
      tabs.forEach((s) => { if (s.kind === 'file' && s.host === x.host && (s.path === e.path || s.path.startsWith(e.path + '/'))) s.path = p + s.path.slice(e.path.length); });
      if (x.open.has(e.path)) { x.open.delete(e.path); x.open.add(p); }
      toast(`Renamed to ${esc(v)}`);
    } else x.fresh.set(p, now());
    x.edit = null; x.sel = p;
    await reread(x, [e.parent]);
    drawTree(); drawTabs(); paintUpd(); el.querySelector('.sh-row.sel')?.focus();
    if (e.kind === 'file' && X() === x) openFile(x, p); // màn đã sang Host khác: không kéo người dùng về
  };
  i.onkeydown = (e) => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); done(); } if (e.key === 'Escape') { e.preventDefault(); x.edit = null; drawTree(); paintUpd(); el.querySelector('.sh-row.sel')?.focus(); } };
  i.oninput = () => { x.edit.value = i.value; if (x.edit.err) { x.edit.err = ''; i.removeAttribute('aria-invalid'); i.parentElement.querySelector('.sh-inerr')?.remove(); } };
  i.onblur = () => setTimeout(() => { if (x.edit && document.activeElement !== i && i.isConnected && !document.querySelector('.backdrop')) { x.edit = null; drawTree(); paintUpd(); } }, 120);
}
async function reread(x, dirs) {
  const r = await readDirs(x, dirs.slice(0, L.MAX_BATCH));
  if (!r.loi) for (const d of r.ds) x.dirs.set(d.duong, d.mat ? { ds: [], mat: true } : d);
}

// Xoá: hộp của prototype, cộng phần 1.22 giữ (G): Checking… đếm mục trên Host, nút chỉ nhận sau 600 ms (cổng FR-21)
async function del(x, p) {
  const n = nodeOf(x, p); if (!n || gone(x, n.ten, 'Not deleted')) return;
  delOpen = true;
  let code = '', ready = 0;
  // FR-171: host PREPROD, PROD gõ tên env (ô như JIG.confirm); nút Delete chỉ nhận khi đã đủ thông tin được 600 ms và tên env đã gõ đúng
  const env = envOf(x.host), high = JIG.HIGH.has(env);
  const say = (inside) => `This deletes <code>${esc(L.tilde(p, x.home))}</code>${inside} on <b>${esc(x.host)}</b>. It cannot be undone.`;
  const ok = await JIG.modal({
    title: `Delete ${esc(n.ten)}?`, danger: true,
    body: `<p data-dl>${say(n.thu_muc ? '<span class="faint" data-cnt> Checking…</span>' : '')}</p>`
      + (high ? `<div class="field" style="margin-top:14px"><label>Type <code>${esc(env)}</code> to confirm</label><input class="input" data-gate autocomplete="off" spellcheck="false"></div>` : ''),
    actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: 'Delete', kind: 'danger', value: true }],
    onMount(m) {
      const b = [...m.querySelectorAll('.modal-foot .btn')].pop(), g = m.querySelector('[data-gate]'); b.disabled = true;
      const can = () => !!ready && now() - ready >= L.DEL_GATE_MS && (!g || g.value.trim() === env);
      if (g) { g.addEventListener('input', () => { b.disabled = !can(); }); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' && can()) b.click(); }); setTimeout(() => g.focus(), 50); }
      post('/ssh/xoa-hoi', { host: x.host, duong: p }).then((r) => {
        if (r.loi) { m.querySelector('[data-dl]').insertAdjacentHTML('afterend', `<div class="callout err">${icon('alert')}<span>${esc(r.loi)}</span></div>`); m.querySelector('[data-cnt]')?.remove(); return; }
        code = r.ma;
        if (n.thu_muc) m.querySelector('[data-dl]').innerHTML = say(` and the <b>${r.cat ? r.so + '+' : r.so || 0} item${r.so === 1 ? '' : 's'}</b> in it`); // prototype ghi cả «0 items»
        ready = now(); setTimeout(() => { if (m.isConnected) b.disabled = !can(); }, L.DEL_GATE_MS);
      });
      b.addEventListener('click', (e) => { if (!can()) e.stopPropagation(); }, true);
    },
  });
  delOpen = false;
  if (!ok || !code || gone(x, n.ten, 'Not deleted')) return;
  if (X() === x) el.querySelector(`.sh-row[data-p="${CSS.escape(p)}"]`)?.classList.add('gone');
  const [r] = await Promise.all([job(x.host, `Deleting ${n.ten}`, 120, () => post('/ssh/xoa', { host: x.host, ma: code, xac_nhan: high ? env : '' })), JIG.sleep(L.DEL_GONE_MS)]);
  if (r.loi) { toast(esc(r.loi), 'err'); await reread(x, [parent(p)]); return drawTree(); }
  // M-S6: tab tệp dưới đường đã xoá giữ chữ, đánh dấu không còn trên Host (1.22), không đóng mất bản Unsaved
  tabs.forEach((s) => { if (s.kind === 'file' && s.host === x.host && (s.path === p || s.path.startsWith(p + '/'))) s.mat = true; });
  x.open.delete(p); if (x.sel === p) x.sel = '';
  await reread(x, [parent(p)]);
  refreshAll(); toast(`Deleted ${esc(n.ten)}`, 'info');
}

async function download(x, p) {
  const n = nodeOf(x, p) || { ten: base(p), thu_muc: p === x.root };
  if (gone(x, n.ten, 'Not downloaded')) return;
  if (L.isLock(n.ten)) return toast('Jig does not download .env files. Use Secrets.', 'warn');
  if (n.thu_muc) toast(`Packing ${esc(n.ten)}.tar.gz…`, 'info');
  const r = await post('/ssh/tai-ve', { host: x.host, duong: p, thu_muc: !!n.thu_muc });
  if (r.loi) return toast(esc(r.loi), 'err');
  const a = document.createElement('a'); a.href = '/ssh/tai?ma=' + encodeURIComponent(r.ma); a.download = n.thu_muc ? n.ten + '.tar.gz' : n.ten; document.body.append(a); a.click(); a.remove();
  toast(n.thu_muc ? `${esc(n.ten)}.tar.gz saved to Downloads` : `${esc(n.ten)} saved to Downloads`);
}

// ── Go to Folder: Tab gợi ý thư mục, Enter đi tới ──
function openGo() {
  const x = X(); if (!x) return;
  if (el.querySelector('.sh-grid').classList.contains('hide')) JIG.ssh.toggle();
  const g = el.querySelector('[data-goto]'), i = g.querySelector('[data-gi]');
  g.hidden = false; el.querySelector('.sh-path').hidden = true; i.value = L.tilde(x.root, x.home) + '/'; i.focus(); i.setSelectionRange(i.value.length, i.value.length);
  paintUpd();
}
function wireGo(box, x) {
  const g = box.querySelector('[data-goto]'), i = g.querySelector('[data-gi]'), sug = g.querySelector('[data-sug]'), er = g.querySelector('[data-goerr]');
  let opts = [], k = -1;
  const shut = () => { g.hidden = true; sug.hidden = true; er.hidden = true; box.querySelector('.sh-path').hidden = false; paintUpd(); };
  const suggest = async () => {
    const v = i.value, dirPart = v.endsWith('/') ? v : v.replace(/[^/]*$/, ''), pre = v.slice(dirPart.length), abs = L.resolve(x.root, dirPart || '.', x.home);
    let d = x.dirs.get(abs);
    if (!d) { const r = await readDirs(x, [abs]); d = r.loi ? null : r.ds[0]; if (d && !d.mat) x.dirs.set(abs, d); }
    opts = d && !d.mat ? d.ds.filter((c) => c.thu_muc && c.ten.startsWith(pre) && (x.hidden || !c.ten.startsWith('.') || pre.startsWith('.'))).sort(L.natural).map((c) => dirPart + c.ten + '/') : [];
    if (opts.length === 1) { i.value = opts[0]; sug.hidden = true; er.hidden = true; return; }
    k = -1; sug.hidden = !opts.length; sug.innerHTML = opts.map((o, j) => `<button role="option" data-o="${j}" class="mono">${icon('folder')}${esc(o)}</button>`).join('');
    er.hidden = !!opts.length; er.textContent = opts.length ? '' : 'No folder starts with that.';
  };
  sug.onmousedown = (e) => e.preventDefault();
  sug.onclick = (e) => { const b = e.target.closest('[data-o]'); if (b) { i.value = opts[+b.dataset.o]; i.focus(); suggest(); } };
  i.oninput = () => { sug.hidden = true; er.hidden = true; };
  i.onkeydown = async (e) => {
    e.stopPropagation();
    const mark = () => sug.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === k));
    if (e.key === 'Tab') { e.preventDefault(); suggest(); }
    else if (e.key === 'ArrowDown' && !sug.hidden) { e.preventDefault(); k = (k + 1) % opts.length; mark(); }
    else if (e.key === 'ArrowUp' && !sug.hidden) { e.preventDefault(); k = (k - 1 + opts.length) % opts.length; mark(); }
    else if (e.key === 'Enter') {
      e.preventDefault(); if (k >= 0 && !sug.hidden) { i.value = opts[k]; suggest(); return; }
      const p = L.resolve(x.root, i.value.replace(/(.)\/$/, '$1'), x.home), typed = i.value;
      const r = x.dirs.has(p) ? { ds: [x.dirs.get(p)] } : await readDirs(x, [p]), d = r.ds && r.ds[0];
      if (!r.loi && d && !d.mat) { x.dirs.set(p, d); shut(); setRoot(x, p); } else { er.hidden = false; er.textContent = `No such folder: ${typed}`; }
    }
    else if (e.key === 'Escape') { e.preventDefault(); shut(); }
  };
  i.onblur = () => setTimeout(() => { if (!g.contains(document.activeElement) && !g.hidden) shut(); }, 150);
}

// ── Go to File (⌘P) và Find in Folder (⌘⇧F): cầu chạy find/grep trên Host (/ssh/tim), trang lọc ──
// Go to File (⌘P) của prototype; dir: Find Folder… của 1.22 (FR-206: bảng tìm thư mục theo tên chuyển vào Bảng lệnh), cùng hộp, chọn là đặt gốc cây
// AC-484: lượt tìm đang chờ lên rail; đóng hộp lúc còn chờ thì rail tắt ngay và cầu dừng find/grep trên Host (/ssh/huy-tim)
const timDong = (x) => {
  let dang = 0, het, dong = new Promise((r) => { het = r; });
  return {
    chay: (nhan, than) => { dang++; return job(x.host, nhan, 40, () => Promise.race([post('/ssh/tim', than), dong])).finally(() => { dang--; }); },
    dong: () => { if (dang) post('/ssh/huy-tim', { host: x.host }); het(null); },
  };
};
function goToFile(x, dir) {
  const what = dir ? 'folder' : 'file', tim = timDong(x);
  if (gone(x, L.tilde(x.root, x.home), 'Not searched')) return;
  let all = null;
  JIG.modal({
    title: dir ? 'Find Folder' : 'Go to File', width: 560, actions: [],
    body: `<input class="input mono" style="width:100%" placeholder="${dir ? 'Folder' : 'File'} name under ${esc(L.tilde(x.root, x.home))} on ${esc(x.host)}" data-q><div class="sh-pick" data-l><p class="faint"><span class="spin"></span> Listing ${what}s…</p></div>`,
    onMount(m, done) {
      m.querySelector('.modal-foot').remove();
      const q = m.querySelector('[data-q]'), l = m.querySelector('[data-l]'); let k = 0, hit = [];
      const draw = () => {
        if (!all) return;
        const v = q.value.toLowerCase(); hit = all.ds.filter((p) => p !== '.' && p.toLowerCase().includes(v)).slice(0, L.GOTO_FILE_MAX); k = Math.max(0, Math.min(k, hit.length - 1));
        l.innerHTML = all.loi ? `<p class="faint">${esc(all.loi)}</p>` : hit.map((p, j) => `<button class="${j === k ? 'on' : ''}" data-j="${j}">${dir ? icon('folder') : ic('file')}<b>${esc(base(p))}</b><span class="faint mono">${esc(L.tilde(parent(join(x.root, p)), x.home))}</span></button>`).join('') || `<p class="faint">No ${what} matches.</p>`;
      };
      tim.chay(`Listing ${what}s in ${L.tilde(x.root, x.home)}`, { host: x.host, duong: x.root, kieu: dir ? 'thu_muc' : 'ten' }).then((r) => { if (!r || r.huy) return; all = r.loi ? { ds: [], loi: r.loi } : { ...r, ds: (r.ds || []).map((p) => String(p).replace(/^\.\//, '')) }; draw(); });
      const pick = (p) => { done(null); if (dir) setRoot(x, join(x.root, p)); else reveal(x, join(x.root, p)); };
      l.onclick = (e) => { const b = e.target.closest('[data-j]'); if (b) pick(hit[+b.dataset.j]); };
      q.oninput = () => { k = 0; draw(); };
      q.onkeydown = (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); k = Math.min(hit.length - 1, k + 1); draw(); } if (e.key === 'ArrowUp') { e.preventDefault(); k = Math.max(0, k - 1); draw(); } if (e.key === 'Enter' && hit[k]) pick(hit[k]); };
      setTimeout(() => q.focus(), 30);
    },
  }).then(tim.dong);
}
function findIn(x, dir) {
  if (gone(x, L.tilde(dir, x.home), 'Not searched')) return;
  const tim = timDong(x); let so = 0;
  JIG.modal({
    title: `Find in ${esc(L.tilde(dir, x.home))}`, width: 640, actions: [],
    body: `<input class="input mono" style="width:100%" placeholder="Text to find, e.g. ERROR" data-q><div class="sh-pick sh-hits" data-l><p class="faint">Type and press Enter. Jig runs grep on ${esc(x.host)}.</p></div>`,
    onMount(m, done) {
      m.querySelector('.modal-foot').remove();
      const q = m.querySelector('[data-q]'), l = m.querySelector('[data-l]');
      q.onkeydown = async (e) => {
        if (e.key !== 'Enter' || !q.value.trim()) return;
        l.innerHTML = '<p class="faint"><span class="spin"></span> Searching…</p>';
        const v = q.value.trim(), lan = ++so, r = await tim.chay(`Searching “${v}” in ${L.tilde(dir, x.home)}`, { host: x.host, duong: dir, kieu: 'chu', q: v });
        if (!r || r.huy || lan !== so) return; // hộp đã đóng, hay Enter mới huỷ lượt này (cầu trả {huy:true}): không vẽ «No match.»
        if (r.loi) { l.innerHTML = `<p class="faint">${esc(r.loi)}</p>`; return; }
        const hits = (r.ds || []).slice(0, L.FIND_MAX);
        l.innerHTML = hits.length ? `<p class="faint">${hits.length} match${hits.length > 1 ? 'es' : ''}${r.het ? ' · Stopped after 30 seconds. Results are partial.' : r.cat ? ' · Too many results. Showing the first ' + hits.length + '.' : ''}</p>` + hits.map((h, k) => `<button data-k="${k}"><span class="mono sh-hit-f">${esc(L.tilde(join(dir, h.tep), x.home))}:${h.dong}</span><span class="mono sh-hit-l">${L.markHit(h.chu.trim().slice(0, L.FIND_CUT), v)}</span></button>`).join('') : '<p class="faint">No match.</p>';
        l.onclick = (ev) => { const b = ev.target.closest('[data-k]'); if (b) { const h = hits[+b.dataset.k]; done(null); reveal(x, join(dir, h.tep), h.dong - 1); } };
      };
      setTimeout(() => q.focus(), 30);
    },
  }).then(tim.dong);
}
// Mở mọi thư mục cha để thấy tệp trong cây, rồi mở tệp
async function reveal(x, p, line) {
  if (!x || gone(x, base(p), 'Not opened')) return;
  if (x.root !== '/' && !p.startsWith(x.root + '/')) await setRoot(x, parent(p));
  const need = [];
  for (let d = parent(p); d.startsWith(x.root) && d !== x.root; d = parent(d)) { x.open.add(d); if (!x.dirs.has(d)) need.push(d); }
  if (need.length) await reread(x, need);
  x.sel = p; openFile(x, p, line);
}

// ── Tab tệp: CodeMirror của 1.22 (M-S1), Preview .md/.html, ⌘S lưu, dải changed ──
async function openFile(x, p, line) {
  if (L.isLock(base(p))) { toast('Jig hides .env on hosts. Use Secrets to read config.', 'warn'); return; } // Q-M13
  let i = tabs.findIndex((s) => s.kind === 'file' && s.host === x.host && s.path === p);
  if (i < 0) { const n = nodeOf(x, p); tabs.push({ kind: 'file', host: x.host, path: p, mode: line == null && L.langOf(p) === 'md' ? 'preview' : 'code', loading: true, at: n && typeof n.luc === 'number' ? n.luc : null, }); i = tabs.length - 1; }
  if (i !== cur) expectNew = '';
  const s = tabs[i]; cur = i; hold = null; s.line = line; if (line != null) s.mode = 'code'; drawTabs(); drawHosts(); drawTree(); saveWs(x.host);
  if (s.loading) { drawEditor(s); await loadFile(s); }
  if (curTab() === s) drawEditor(s);
}
async function loadFile(s, last) {
  const r = await job(s.host, `Opening ${base(s.path)}`, 30, () => post('/ssh/tep', { host: s.host, duong: s.path, cuoi: !!last }));
  s.loading = false; s.err = ''; s.note = ''; s.img = ''; s.noPrev = false;
  if (r.loi) { s.err = r.loi; return; }
  if (r.kieu === 'anh') { s.img = r.anh; return; }
  if (r.kieu === 'nhi_phan') { s.note = 'This is a binary file and cannot be shown.'; return; }
  if (r.kieu === 'lon') { s.note = 'This image is larger than 3 MB and cannot be shown.'; return; }
  s.text = s.saved = r.chu; s.ban = r.ban; s.crlf = r.crlf; s.sua = r.sua; s.why = r.ly_do; s.cat = r.cat; s.size = r.co; s.last = !!last; s.mat = false; s.changed = false;
  s.ed?.huy?.(); s.ed = null; s.edEl = null;
  makeEditor(s);
}
function makeEditor(s) {
  const lang = L.langOf(s.path);
  s.edEl = document.createElement('div'); s.edEl.className = 'sh-ed';
  if (W.CM && typeof W.CM.tao === 'function') {
    if (ED.co !== L.ED_CO_DEF) s.edEl.style.setProperty('--cm-co', ED.co + 'px');
    s.ed = W.CM.tao({ cha: s.edEl, chu: s.text, ten: base(s.path), chiDoc: !s.sua, ngat: ED.wrap, onDoi: () => onEdit(s), onLuu: () => saveFile(s) });
    if (s.cat && s.last) s.ed.cuoi?.();
    return;
  }
  // Không có CodeMirror: editor của prototype (gutter, lớp tô màu, textarea)
  s.edEl.innerHTML = `<pre class="sh-gut" aria-hidden="true"></pre><div class="sh-ed-in"><pre class="sh-ed-hl" aria-hidden="true"></pre><textarea class="sh-ed-ta" spellcheck="false" aria-label="Contents of ${esc(base(s.path))}"></textarea></div>`;
  const ta = s.edEl.querySelector('.sh-ed-ta'), pre = s.edEl.querySelector('.sh-ed-hl'), gut = s.edEl.querySelector('.sh-gut');
  const paint = () => { pre.innerHTML = L.hl(s.text, lang) + '\n'; gut.textContent = s.text.split('\n').map((_, i) => i + 1).join('\n'); };
  ta.value = s.text; ta.readOnly = !s.sua; paint();
  ta.oninput = () => { s.text = ta.value; paint(); onEdit(s); };
  ta.onscroll = () => { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; gut.scrollTop = ta.scrollTop; };
  ta.onkeydown = (e) => { if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); ta.oninput(); } };
}
function onEdit(s) {
  const is = isDirty(s);
  if (is === !!s.wasDirty) return;
  s.wasDirty = is;
  const b = bodyEl();
  if (curTab() === s) {
    const st = b.querySelector('[data-fstate]'); if (st) { st.className = 'sh-fstate' + (is ? ' dirty' : ''); st.innerHTML = is ? '<span class="sh-dirty"></span>Unsaved changes' : `${icon('check')}Saved on host`; }
    const sv = b.querySelector('[data-save]'); if (sv) { sv.disabled = !is; sv.classList.toggle('primary', is); }
  }
  drawTabs(); drawTree();
}
// AC-793: dựng và lọc Preview Markdown; cộng lại quá MD_HAN ms, thẻ lồng quá sâu hay marked hỏng thì ném lỗi
const MD_HAN = 2000;
function mdPreview(text) {
  if (!W.CM || !W.CM.md) return L.mdHtml(text);
  const end = now() + MD_HAN, h = sanitize(W.CM.md(text), end);
  if (now() > end) throw new Error('Preview took too long');
  return h;
}
function drawEditor(s) {
  const b = bodyEl(); if (!b) return;
  // Dựng Preview trước khi đụng tới màn: hỏng thì về hẳn Code, nên vẽ lại không dựng lại, trình soạn đang hiện giữ nguyên chỗ; bấm Preview là thử lại
  let md = '';
  if (s.mode === 'preview' && L.langOf(s.path) === 'md' && !s.loading && !s.err && !s.img && !s.note) {
    try { md = mdPreview(s.ed ? s.ed.lay() : s.text); s.noPrev = false; } catch { s.mode = 'code'; s.noPrev = true; }
  }
  xtsEl().hidden = true;
  b.className = 'sh-body sh-file';
  // Editor của tab đang hiện giữ nguyên chỗ (không gỡ rồi gắn lại): vị trí cuộn, con trỏ không mất khi vẽ lại đầu tệp, dải changed, đóng tab khác
  const showEd = !s.loading && !s.err && !s.img && !s.note && !(s.mode === 'preview' && L.canPreview(s.path)) && s.edEl, keep = showEd && s.edEl.parentNode === b ? s.edEl : null;
  clearBody(b, keep);
  const put = (h) => { if (!keep) return b.insertAdjacentHTML('beforeend', h); const t = document.createElement('div'); t.innerHTML = h; [...t.childNodes].forEach((n) => b.insertBefore(n, keep)); };
  const lang = L.langOf(s.path), canPrev = L.canPreview(s.path), dirty = isDirty(s), ro = !s.loading && !s.err && s.text != null && !s.sua;
  const state = dirty ? '<span class="sh-dirty"></span>Unsaved changes' : s.mat ? `${icon('alert')}File no longer on the Host` : ro && !s.sua ? `${icon('lock')}Read only: ${esc(s.why || '')}` : `${icon('check')}Saved on host`;
  put(`<div class="sh-fh"><span class="mono sh-fp" title="${esc(s.host + ':' + s.path)}">${esc(L.tilde(parent(s.path), (HS[s.host] || {}).home))}/<b>${esc(base(s.path))}</b></span><span class="faint sh-small">${sizeTxt(s.size != null ? s.size : (s.text || '').length)} · ${lang || 'text'}</span>
        <span class="grow"></span><span class="sh-fstate ${dirty ? 'dirty' : ''}" data-fstate>${state}</span>
        ${s.cat ? `<button class="btn sm ghost" data-end>${s.last ? 'Show start' : 'Show end'}</button>` : ''}
        ${lang === 'html' && s.mode === 'preview' ? `<button class="btn sm ghost" data-runjs aria-pressed="${L.runJs()}" data-tip="${L.RUN_TIP}">${L.runJs() ? icon('check') : ''}Run JS</button>` : ''}
        ${canPrev ? `<div class="sh-seg" role="tablist"><button role="tab" aria-selected="${s.mode === 'code'}" data-mode="code">${ic('edit')}Code</button><button role="tab" aria-selected="${s.mode === 'preview'}" data-mode="preview">${icon('eye')}Preview</button></div>` : ''}
        <button class="btn sm ghost icon" data-fdl data-tip="Download" aria-label="Download">${icon('download')}</button><button class="btn sm ${dirty ? 'primary' : ''}" data-save ${dirty || s.mat ? '' : 'disabled'}>Save <kbd>⌘S</kbd></button></div>
      ${s.changed ? `<div class="callout info sh-chg">${icon('info')}<span>${esc(base(s.path))} changed on ${esc(s.host)} after you opened it.</span><button class="btn sm" data-reload>Reload from Host</button></div>` : ''}
      ${s.noPrev && s.mode === 'code' && !s.loading ? `<div class="callout info" role="status" data-noprev style="flex:none;align-items:center;margin:var(--s-3) var(--s-4) 0;padding:var(--s-3) var(--s-5)">${icon('info')}<span>This file is too complex to preview. Showing the code instead.</span></div>` : ''}`);
  if (s.loading) put('<div class="sh-ed-load"><div class="skel" style="width:40%"></div><div class="skel" style="width:70%"></div><div class="skel" style="width:55%"></div></div>');
  else if (s.err) put(`<div class="callout err sh-chg">${icon('alert')}<span>${esc(s.err)}</span><button class="btn sm" data-retry>Try again</button></div>`);
  else if (s.img) put(`<div class="sh-img"><img alt="${esc(base(s.path))}" src="${esc(s.img)}"></div>`);
  else if (s.note) put(`<div class="empty sh-small">${icon('file')}${esc(s.note)}</div>`);
  else if (s.mode === 'preview' && canPrev) {
    if (lang === 'md') put(`<article class="sh-md">${md}</article>`);
    else showHtml(s, b, s.ed ? s.ed.lay() : s.text);
  } else if (s.edEl) { if (!keep) b.append(s.edEl); if (s.line != null) { gotoLine(s, s.line); s.line = null; } }
  b.querySelectorAll('[data-mode]').forEach((m) => (m.onclick = () => { s.mode = m.dataset.mode; drawEditor(s); }));
  b.querySelector('[data-runjs]')?.addEventListener('click', () => L.setRunJs(!L.runJs()));
  b.querySelector('[data-save]').onclick = () => saveFile(s, false, s.mat);
  b.querySelector('[data-fdl]').onclick = () => { const x = HS[s.host]; if (x) { const keep = X(); if (keep === x) download(x, s.path); } };
  b.querySelector('[data-end]')?.addEventListener('click', async () => { s.loading = true; drawEditor(s); await loadFile(s, !s.last); if (curTab() === s) drawEditor(s); });
  b.querySelector('[data-retry]')?.addEventListener('click', async () => { s.loading = true; drawEditor(s); await loadFile(s); if (curTab() === s) drawEditor(s); });
  b.querySelector('[data-reload]')?.addEventListener('click', async () => {
    if (isDirty(s) && !await JIG.confirm({ title: 'Reload and lose your edits?', body: '<p>The host copy replaces what you typed.</p>', confirm: 'Reload', danger: true })) return;
    s.loading = true; drawEditor(s); await loadFile(s); s.at = null; s.wasDirty = false; drawEditor(s); drawTabs(); drawTree();
  });
  drawHold(); // vẽ lại thân màn làm mất câu báo của AC-791
}
// Xem trước HTML trên Host (D-19 Run JS, cách làm 1.22 xem.js): Run JS tắt thì sandbox="" không chạy script; bật thì allow-scripts. CSP chồng lên trang
// chặn mọi tải ra ngoài; JS, CSS, ảnh trang trỏ tới được nhúng từ Host (/ssh/xem-phu). Trang có script mà Run JS tắt: callout của prototype kèm nút Run JS
function showHtml(s, b, text) {
  const f = document.createElement('iframe'); f.className = 'sh-html'; f.setAttribute('sandbox', L.runJs() ? 'allow-scripts' : ''); f.title = 'Preview of ' + base(s.path);
  b.append(f);
  const n = (s.xn = (s.xn || 0) + 1);
  L.build(s, text).catch(() => ({ html: L.previewDoc(String(text || ''), L.runJs()), sandbox: L.runJs() ? 'allow-scripts' : '', note: '', off: false })).then((r) => { // nhúng hỏng thì xem chữ gốc như 1.22
    if (s.xn !== n || !f.isConnected) return;
    f.setAttribute('sandbox', r.sandbox); f.srcdoc = r.html;
    if (r.note) { const t = b.querySelector('.sh-fh .faint'); if (t) t.textContent += ' · ' + r.note; }
    if (r.off) {
      f.insertAdjacentHTML('beforebegin', `<div class="callout info sh-chg" data-jsoff>${icon('info')}<span>${L.OFF_NOTE}</span><button class="btn sm" data-runjs-on data-tip="${L.RUN_TIP}">Run JS</button></div>`);
      b.querySelector('[data-runjs-on]').onclick = () => L.setRunJs(true);
    }
  });
}
// marked không làm sạch HTML, tệp trên Host không đáng tin: chỉ giữ thẻ, thuộc tính, link trong danh sách; thẻ lạ bỏ vỏ giữ chữ.
// vd: '<a href="java&#9;script:x()" onclick="y()">A</a>' → '<a>A</a>'; '<a href="https://x.vn">A</a>' → giữ nguyên
const MD_TAGS = new Set('a abbr b blockquote br code dd del details div dl dt em h1 h2 h3 h4 h5 h6 hr i img input ins kbd li mark ol p pre q s samp small span strong sub summary sup table tbody td tfoot th thead tr u ul var'.split(' '));
const MD_DROP = new Set('script style iframe object embed template noscript noembed noframes xmp plaintext textarea select title'.split(' '));
const MD_ATTRS = new Set('align alt checked colspan disabled open rowspan start title type'.split(' '));
const MD_NAMES = [...MD_ATTRS, 'class', 'href', 'id', 'name', 'src']; // mọi tên mdAttr có thể giữ: thêm tên vào mdAttr thì thêm cả ở đây
/** Một thuộc tính: giá trị được giữ, null là bỏ. id và link # cùng thêm tiền tố md- để không trùng id của Jig. vd: ('a', 'href', '#muc') → '#md-muc'; ('a', 'href', '/cai-dat') → null */
function mdAttr(tag, name, v) {
  if (MD_ATTRS.has(name)) return v;
  if (name === 'id' || (tag === 'a' && name === 'name')) return 'md-' + v;
  if (name === 'class') return tag === 'code' && /^language-[\w+#.-]+$/.test(v) ? v : null;
  if (tag === 'img' && name === 'src') return /^data:image\//i.test(v) ? v : null;
  if (tag !== 'a' || name !== 'href') return null;
  return v[0] === '#' ? '#md-' + v.slice(1) : /^(?:https?:\/\/|mailto:)/i.test(v) ? v : null;
}
/** Bản sạch của một phần tử, chưa có con. null là bỏ vỏ giữ con, undefined là bỏ cả cụm. */
function mdEl(doc, n) {
  if (n instanceof HTMLFormElement) return null; // không đọc gì trên form: <input name="attributes"> bên trong đè được mọi thuộc tính của nó
  const tag = n.localName;
  if (n.namespaceURI !== 'http://www.w3.org/1999/xhtml' || MD_DROP.has(tag) || (tag === 'input' && n.type !== 'checkbox')) return undefined;
  if (!MD_TAGS.has(tag)) return null;
  const el = doc.createElement(tag);
  // Hỏi theo tên, không duyệt n.attributes: WebKit duyệt tập đó chậm bậc hai, một thẻ vài chục nghìn thuộc tính là đứng màn
  if (n.hasAttributes()) for (const k of MD_NAMES) { const x = n.getAttribute(k), v = x === null ? null : mdAttr(tag, k, x); if (v !== null) el.setAttribute(k, v); }
  if (tag === 'a' && n.getAttribute('target') === '_blank' && /^https?:\/\//i.test(n.getAttribute('href'))) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); } // app Mac mở trình duyệt nhờ target này
  return el;
}
/** Duyệt cây nguồn một lượt, dựng cây mới chỉ gồm phần được phép; không đệ quy, thời gian tuyến tính theo số nút. Chú thích HTML bị bỏ.
 *  Cả hai cây ở tài liệu trơ của template: ảnh không tải, on… không chạy. Đi bằng TreeWalker vì n.firstChild của form đè được.
 *  Quá giờ `end` thì ném lỗi. */
function sanitize(h, end) {
  const t = document.createElement('template'); t.innerHTML = String(h);
  const doc = t.content.ownerDocument, root = doc.createElement('div'), up = [];
  const w = doc.createTreeWalker(t.content, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let to = root, text = ''; // to: phần tử đích đang nhận con; text: chữ gom lại thành một nút, vì WebKit chậm bậc hai khi có nhiều nút chữ liền nhau
  const flush = () => { if (text) to.append(text); text = ''; };
  let n = w.firstChild();
  while (n) {
    if (now() > end) throw new Error('Preview took too long');
    const el = n instanceof Text ? undefined : mdEl(doc, n);
    if (n instanceof Text) text += n.data;
    if (el) { flush(); to.append(el); }
    if (el !== undefined && (n = w.firstChild())) { up.push(to); to = el || to; continue; }
    while (!(n = w.nextSibling()) && up.length) { // hết con: về cha
      w.parentNode(); const p = up.pop();
      if (p !== to) { flush(); to = p; }
    }
  }
  flush();
  return root.innerHTML;
}
// ⌘F ở Preview Markdown: thanh tìm chữ trong bài (không phân biệt hoa thường; tô <mark>, đếm, Enter/⇧Enter, Esc đóng). Tab Code dùng tìm kiếm của CodeMirror.
function findMd() {
  const b = bodyEl(), art = b && b.querySelector('.sh-md'); if (!art) return;
  let bar = b.querySelector('.sh-mdfind');
  if (!bar) {
    b.insertAdjacentHTML('beforeend', `<div class="sh-mdfind" role="search"><input class="input" placeholder="Find in preview" aria-label="Find in preview" spellcheck="false" autocomplete="off" data-mq><span class="faint sh-small" data-mn aria-live="polite"></span>
      <button class="btn sm ghost icon sh-mf-up" data-mp aria-label="Previous match" data-tip="Previous ⇧↵">${icon('chevron')}</button><button class="btn sm ghost icon" data-mx aria-label="Next match" data-tip="Next ↵">${icon('chevron')}</button><button class="btn sm ghost icon" data-mc aria-label="Close find" data-tip="Close Esc">${icon('x')}</button></div>`);
    bar = b.querySelector('.sh-mdfind');
    const q = bar.querySelector('[data-mq]'), n = bar.querySelector('[data-mn]');
    let hits = [], at = -1;
    const clear = () => { art.querySelectorAll('mark.sh-hit').forEach((x) => x.replaceWith(...x.childNodes)); art.normalize(); hits = []; at = -1; };
    const go = (d) => {
      if (!hits.length) return;
      hits[at]?.classList.remove('on'); at = (at + d + hits.length) % hits.length; hits[at].classList.add('on');
      hits[at].scrollIntoView({ block: 'center' }); n.textContent = `${at + 1}/${hits.length}`;
    };
    const run = () => {
      clear(); const k = q.value.toLowerCase(); n.textContent = '';
      if (!k) return;
      const w = document.createTreeWalker(art, NodeFilter.SHOW_TEXT), ts = [];
      for (let t = w.nextNode(); t; t = w.nextNode()) ts.push(t);
      for (let t of ts) {
        let i = t.data.toLowerCase().indexOf(k);
        while (i >= 0) {
          const r = t.splitText(i); t = r.splitText(k.length);
          const mk = document.createElement('mark'); mk.className = 'sh-hit'; r.replaceWith(mk); mk.append(r); hits.push(mk);
          i = t.data.toLowerCase().indexOf(k);
        }
      }
      if (hits.length) go(1); else n.textContent = 'No results';
    };
    const shut = () => { clear(); bar.remove(); art.focus?.(); };
    q.oninput = run;
    q.onkeydown = (e) => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); go(e.shiftKey ? -1 : 1); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); } };
    bar.querySelector('[data-mp]').onclick = () => go(-1);
    bar.querySelector('[data-mx]').onclick = () => go(1);
    bar.querySelector('[data-mc]').onclick = shut;
  }
  const q = bar.querySelector('[data-mq]'); q.focus(); q.select();
}
function gotoLine(s, line) {
  if (s.ed && s.ed.view) { try { const v = s.ed.view, ln = v.state.doc.line(Math.min(v.state.doc.lines, line + 1)); v.dispatch({ selection: { anchor: ln.from, head: ln.to }, scrollIntoView: true }); v.focus(); } catch { /* dòng ngoài tệp */ } return; }
  const ta = s.edEl && s.edEl.querySelector('.sh-ed-ta'); if (!ta) return;
  const ls = s.text.split('\n'), pos = ls.slice(0, line).join('\n').length + (line ? 1 : 0); ta.focus(); ta.setSelectionRange(pos, pos + (ls[line] || '').length);
}

async function saveFile(s, overwrite, create, confirmed, batch) {
  if (!s || s.kind !== 'file' || s.saving || s.loading || s.err || (!isDirty(s) && !create && !overwrite)) return;
  if (!s.sua) return;
  s.saving = true;
  if (!confirmed) { // D-09: lưu không hỏi như prototype; Host PREPROD, PROD gõ tên env (D-38: cầu FR-171 đòi). Overwrite, Recreate là bước của cùng lần lưu
    const home = (HS[s.host] || {}).home;
    const xn = await askWrite(s.host, { title: `Save ${esc(base(s.path))} on ${esc(s.host)}?`, body: `<p>This writes your changes to <code>${esc(L.tilde(s.path, home))}</code> on <b>${esc(s.host)}</b>.</p>`, confirm: 'Save' });
    if (xn == null) { s.saving = false; return; }
    s.xn = xn;
  }
  const b = curTab() === s ? bodyEl().querySelector('[data-save]') : null; if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span>Saving…'; }
  const text = s.ed ? s.ed.lay() : s.text, mark = s.ed && s.ed.moc ? s.ed.moc() : null;
  const r = await job(s.host, `Saving ${base(s.path)}`, 30, () => post('/ssh/luu', { host: s.host, duong: s.path, chu: text, ban: s.ban || '', crlf: !!s.crlf, de: !!overwrite, tao: !!create, xac_nhan: s.xn || '' }));
  s.saving = false;
  if (r.doi && batch) { s.conflict = true; return; } // lô (FR-138): tệp xung đột ở lại, không hỏi từng tệp
  if (r.mat && batch) { s.mat = true; return; }
  if (r.doi) {
    if (curTab() === s) drawEditor(s);
    for (;;) { // hộp Overwrite của prototype; Show diff (D-19, 1.22) là nút thứ ba của cùng hộp
      const v = await JIG.modal({ title: `Overwrite ${esc(base(s.path))} on ${esc(s.host)}?`, danger: true, body: '<p>The file changed on the host after you opened it. Overwrite replaces those changes with yours.</p>',
        actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Show diff', kind: '', value: 'diff' }, { label: 'Overwrite', kind: 'danger', value: 'ow' }] });
      if (v === 'diff') { await showDiff(s); continue; }
      if (v === 'ow') return saveFile(s, true, false, true);
      return;
    }
  }
  if (r.mat) {
    s.mat = true; if (curTab() === s) drawEditor(s);
    if (await JIG.confirm({ title: `${esc(base(s.path))} is no longer on ${esc(s.host)}`, body: '<p>Save creates it again with your text.</p>', confirm: 'Recreate' })) return saveFile(s, false, true, true);
    return;
  }
  if (r.loi) { toast(esc(r.loi), 'err'); if (curTab() === s) drawEditor(s); return; }
  s.ban = r.ban; s.mat = false; s.changed = false; s.at = null; s.saved = text;
  if (s.ed && mark) s.ed.datGoc(mark);
  s.wasDirty = isDirty(s);
  const x = HS[s.host]; if (x) { x.grew.set(s.path, now()); await reread(x, [parent(s.path)]); }
  if (curTab() === s) drawEditor(s);
  drawTabs(); drawTree();
  toast(`Saved ${esc(base(s.path))} on ${esc(s.host)}`);
}

// ── D-19 (Q-M4): việc 1.22 của tab tệp mà prototype không vẽ, ở menu chuột phải của tab tệp (cùng component .sh-menu) và Bảng lệnh ──
const ED = { wrap: !!JIG.store.get('sh-wrap', false), co: +JIG.store.get('sh-ed-co', L.ED_CO_DEF) || L.ED_CO_DEF };
function fileMenu(s) {
  const ok = !s.loading && !s.err && s.text != null, html = L.langOf(s.path) === 'html';
  return [
    { l: 'Show diff', f: () => showDiff(s), off: !ok }, { l: 'Reload from Host', f: () => reloadFile(s), off: s.loading },
    { sep: 1 },
    { l: 'Wrap Lines', check: ED.wrap, f: toggleWrap }, { l: 'Smaller Text', f: () => edText(-1), off: ED.co <= L.ED_CO_MIN }, { l: 'Larger Text', f: () => edText(1), off: ED.co >= L.ED_CO_MAX },
    ...(html ? [{ l: 'Run JS', check: L.runJs(), f: () => L.setRunJs(!L.runJs()) }] : []),
    { sep: 1 },
    { l: 'Download', f: () => downloadFile(s) }, { l: 'Copy Path', k: '⌘⌥C', f: () => JIG.copy(s.path, 'Path copied') },
    { sep: 1 },
    { l: 'Close', k: '⌘W', f: () => close(tabs.indexOf(s)) },
    ...['trai', 'phai', 'het'].map((k) => { const g = fileGroup(k, s); return { l: MANY[k].l, f: () => closeMany(k, s), off: !g.length, t: g.length ? '' : MANY[k].none }; }),
  ];
}
// ── Đóng nhiều tab tệp (FR-138 của 1.22): Close All to the Left, to the Right, Close All Files ở menu tab tệp và Bảng lệnh; một hộp cho mọi tệp chưa lưu ──
const MANY = {
  trai: { l: 'Close All to the Left', none: 'No files to the left.', pick: (f, i) => f.slice(0, Math.max(i, 0)) },
  phai: { l: 'Close All to the Right', none: 'No files to the right.', pick: (f, i) => (i < 0 ? [] : f.slice(i + 1)) },
  het: { l: 'Close All Files', none: 'No files are open.', pick: (f) => [...f] },
};
const fileGroup = (k, s) => { const f = tabs.filter((t) => t.kind === 'file'); return MANY[k] ? MANY[k].pick(f, f.indexOf(s)) : []; };
const listNames = (ds) => { const n = ds.map((t) => (ds.some((y) => y !== t && base(y.path) === base(t.path)) ? t.path : base(t.path))); return n.length > 5 ? [...n.slice(0, 5), `and ${n.length - 5} more`] : n; };
let manyOpen = false;
async function closeMany(k, s) {
  if (manyOpen || !MANY[k]) return;
  const anchor = s && s.kind === 'file' ? s : null, group = fileGroup(k, anchor);
  if (!group.length) return toast(!fileGroup('het').length ? MANY.het.none : anchor || k === 'het' ? MANY[k].none : 'Select a file tab first.', 'info');
  const dirty = group.filter(isDirty);
  let v = 'bo';
  if (dirty.length) {
    manyOpen = true;
    v = await JIG.modal({
      title: `Save changes to ${dirty.length === 1 ? '1 file' : dirty.length + ' files'}?`, danger: true,
      body: `<p>If you close without saving, your changes are lost.</p><ul class="sh-names">${listNames(dirty).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`,
      actions: [{ label: 'Discard All', kind: 'danger', value: 'bo' }, { label: 'Cancel', kind: 'ghost', value: null }, { label: 'Save All', kind: 'primary', value: 'luu' }],
      onMount(m) { setTimeout(() => [...m.querySelectorAll('.modal-foot .btn')].pop()?.focus(), 0); }, // con trỏ ở Save All như 1.22: Enter là lưu
    });
    manyOpen = false;
    if (!v) return;
    if (v === 'luu') for (const t of dirty) if (tabs.includes(t)) await saveFile(t, false, false, false, true);
  }
  // Ở lại: Discard All thì tệp có chữ mới ngoài hộp; Save All thì tệp chưa lưu được (xung đột, mất trên Host, lỗi)
  const stay = (t) => (v === 'bo' ? isDirty(t) && !dirty.includes(t) : isDirty(t) || t.mat);
  const keep = group.filter((t) => tabs.includes(t) && stay(t)), gone = group.filter((t) => tabs.includes(t) && !stay(t));
  const was = curTab();
  gone.forEach((t) => t.ed?.huy?.());
  tabs = tabs.filter((t) => !gone.includes(t));
  if (!keep.length && was && !tabs.includes(was)) moveOn(was, cur); else cur = tabs.indexOf(keep[0] || was);
  if (cur < 0 && tabs.length) cur = 0;
  refreshAll(); new Set(gone.map((t) => t.host)).forEach(saveWs);
  if (keep.length) toast(`${keep.length === 1 ? '1 file' : keep.length + ' files'} stayed open because ${keep.length === 1 ? 'it is' : 'they are'} not saved.`, 'warn');
}
function toggleWrap() { ED.wrap = !ED.wrap; JIG.store.set('sh-wrap', ED.wrap); tabs.forEach((t) => t.ed?.ngat?.(ED.wrap)); }
function edText(d) {
  ED.co = L.edSize(ED.co, d); JIG.store.set('sh-ed-co', ED.co);
  tabs.forEach((t) => t.edEl?.style.setProperty('--cm-co', ED.co + 'px'));
}
async function reloadFile(s) {
  if (!s || s.kind !== 'file' || s.loading) return;
  if (isDirty(s) && !await JIG.confirm({ title: 'Reload and lose your edits?', body: '<p>The host copy replaces what you typed.</p>', confirm: 'Reload', danger: true })) return;
  s.loading = true; if (curTab() === s) drawEditor(s);
  await loadFile(s); s.at = null; s.wasDirty = false;
  if (curTab() === s) drawEditor(s); drawTabs(); drawTree();
}
function downloadFile(s) { const x = HS[s.host]; if (x && X() === x) download(x, s.path); }
// Show diff (1.22 soan.js xemKhac): bản trên Host với chữ đang sửa, theo dòng (L.lineDiff)
async function showDiff(s) {
  const r = await job(s.host, `Opening ${base(s.path)}`, 30, () => post('/ssh/tep', { host: s.host, duong: s.path }));
  if (r.loi || r.kieu !== 'chu' || r.cat) return toast(esc(r.loi || 'Cannot compare: the file on the Host is over 1 MB or is not text.'), 'warn');
  const mine = s.ed ? s.ed.lay() : s.text, d = L.lineDiff(String(r.chu).replace(/\r\n/g, '\n').split('\n'), String(mine || '').split('\n'));
  return JIG.modal({
    title: `Changes in ${esc(base(s.path))}`, width: 760, actions: [{ label: 'Close', kind: 'ghost', value: null }],
    body: `<p class="faint">${esc(L.diffNote(d))}</p>${d.ra.length ? `<pre class="sh-diff">${d.ra.map(([k, t]) => `<span class="${k === '-' ? 'del' : k === '+' ? 'add' : ''}">${esc(k + ' ' + t)}</span>`).join('')}</pre>` : ''}`,
  });
}

// ── D-19 (Q-M4): khôi phục không gian lần trước (1.22 khong-gian.js; cầu: man/ssh/cau/workspace.py) ──
// Màn rỗng (No terminal open) có nút .btn.ghost.sm `Reopen last workspace…` khi cầu còn ảnh của Host chưa mở; hộp liệt kê Host (đánh dấu sẵn), Reopen
// mở lại terminal ở đúng thư mục, tệp, cổng; Not now bỏ ảnh. Tệp của Host mở lại chỉ mở khi Host đó là Host đang chọn (không đọc cùng lúc mọi Host).
let WS = [];
const pendFiles = {};
let wsT = {};
async function loadWs() {
  if (Object.keys(PHIEN()).length) return;
  const r = await JIG.get('/ssh/khong-gian');
  WS = (r && !r.loi && r.host) || [];
  if (WS.length && !curTab()) drawMain();
}
async function reopenWs() {
  let pick = WS.map((x) => x.host);
  const v = await JIG.modal({
    title: 'Reopen your last workspace?', width: 520,
    body: `<div class="list" data-ws>${WS.map((x) => `<label class="row sh-ws"><input type="checkbox" class="check" checked value="${esc(x.host)}"><b class="mono">${esc(x.host)}</b><span class="faint sh-small">${esc(L.wsLine(x))}</span></label>`).join('')}</div><p class="faint sh-small" style="margin:12px 0 0">Terminals open in the folders you left them in. Files and forwarded ports open again too.</p>`,
    actions: [{ label: 'Not now', kind: 'ghost', value: 'no' }, { label: 'Reopen', kind: 'primary', value: 'yes' }],
    onMount(m) { m.querySelectorAll('[data-ws] .check').forEach((c) => (c.onchange = () => { pick = [...m.querySelectorAll('[data-ws] .check')].filter((y) => y.checked).map((y) => y.value); })); },
  });
  if (v === 'no') { await post('/ssh/khong-gian/bo', {}); WS = []; return drawMain(); }
  if (v !== 'yes' || !pick.length) return;
  const r = await job(pick.join(', '), 'Reopening workspace', 60, () => post('/ssh/khoi-phuc', { hosts: pick }));
  WS = [];
  Object.entries(r.mo || {}).forEach(([h, o]) => { if (o.cay) lsSet('sh-root:' + h, o.cay); if ((o.tep || []).length) pendFiles[h] = o.tep.slice(); });
  Object.entries(r.loi_host || {}).forEach(([h, e]) => toast(`${esc(h)}: ${esc(e)}`, 'err'));
  const first = Object.keys(r.mo || {})[0]; if (first) expectNew = first;
  await statusNow();
}
async function openPending(x) {
  const ds = pendFiles[x.host]; if (!ds || X() !== x || !x.root) return;
  delete pendFiles[x.host];
  for (const p of ds) { if (X() !== x) return; await openFile(x, p); }
}
// Trang báo cầu tệp đang mở và gốc cây của Host (chỉ đường dẫn), để lần sau mở lại đúng chỗ
function saveWs(h) {
  if (!h || !PHIEN()[h] || pendFiles[h]) return;
  clearTimeout(wsT[h]);
  wsT[h] = setTimeout(() => { if (PHIEN()[h]) post('/ssh/khong-gian', { host: h, tep: tabs.filter((t) => t.kind === 'file' && t.host === h).map((t) => t.path), cay: (HS[h] && HS[h].root) || '' }); }, 1500);
}

// ── Hàng đợi upload ở chân Explorer (1.22 tai-len.js, /ssh/len): tiến độ %, Cancel, trùng tên → Overwrite/Skip, lỗi kèm × ──
// AC-775: mọi hàm tải lên nhận x (Explorer của Host lúc thả hay lúc mở bảng chọn), không hỏi lại X() sau khi chờ.
/** Phiên của Host bị tác động đã đóng thì báo, không gửi gì. vd: gone(x, 'app', 'Not deleted') → true, toast «Not deleted: app. The Session on uat-app-01 has closed.» */
function gone(x, what, verb = 'Not uploaded') {
  if (PHIEN()[x.host]) return false;
  toast(`${verb}: ${esc(what)}. The Session on ${esc(x.host)} has closed.`, 'err');
  return true;
}
/** Tên để kể trong câu báo. vd: namesOf([{ name: 'a' }]) → 'a'; ba tệp → '3 files' */
const namesOf = (fs) => (fs.length === 1 ? fs[0].name : `${fs.length} files`);
/** Tệp chưa lên mà hàng đợi của Host đó không hiện trên màn: báo một lần. vd: màn ở B, a.log trùng ở A → «Not uploaded to A yet: a.log. …» */
function tellAway(x) {
  if (X() === x) return;
  const ds = x.queue.filter((q) => !q.tm && q.told !== q.st && (q.st === 'ask' || q.st === 'err'));
  if (!ds.length) return;
  ds.forEach((q) => (q.told = q.st));
  toast(`Not uploaded to ${esc(x.host)} yet: ${esc(namesOf(ds))}. Open this Host in Explorer to see why.`, 'warn');
}
async function enqueue(x, files, dir, xn) {
  if (!files.length || gone(x, namesOf(files))) return;
  // FR-171: host PREPROD, PROD gõ tên env một lần cho cả lô (env thấp tải lên ngay như prototype). xn có sẵn: lô thả lẫn thư mục đã hỏi (dropFolders)
  if (xn === undefined) {
    const n = files.length; xn = await askWrite(x.host, { title: `Upload ${n} file${n === 1 ? '' : 's'} to ${esc(x.host)}?`, body: `<p>Jig writes ${n === 1 ? esc(files[0].name) : 'them'} to <code>${esc(L.tilde(dir, x.home))}</code> on <b>${esc(x.host)}</b>.</p>`, confirm: 'Upload' });
    if (xn == null || gone(x, namesOf(files))) return;
  }
  const names = new Set(((x.dirs.get(dir) || {}).ds || []).map((k) => k.ten));
  files.forEach((f) => x.queue.push({ id: Math.random().toString(36).slice(2), f, name: f.name, size: f.size, dir, st: names.has(f.name) ? 'ask' : 'up', pct: 0, de: false, xn }));
  drawQueue(); paintUpd(); pump(x);
}
// AC-484: một tác vụ cho cả lượt bơm (rail «Uploading 3 files to h»), tiến độ theo số tệp xong; không Cancel trên rail (Cancel ở hàng đợi)
async function pump(x) {
  if (x.pumping) return;
  const ups = x.queue.filter((q) => q.st === 'up'), n = ups.length; if (!n) return tellAway(x);
  const nf = ups.reduce((s, q) => s + (q.tm ? q.n : 1), 0); // FR-319: hàng thư mục tính theo số tệp của nó trong nhãn; tiến độ rail vẫn theo hàng
  x.pumping = true;
  try { await job(x.host, `Uploading ${nf} file${nf === 1 ? '' : 's'} to ${x.host}`, 3600, (t) => pumpRun(x, t, n)); } finally { x.pumping = false; }
  tellAway(x);
}
async function pumpRun(x, t, n) {
  const len = []; // tệp lẻ đã lên trong lượt này
  let xong = 0; t.tien(0, n);
  for (;;) {
    const it = x.queue.find((q) => q.st === 'up'); if (!it || !el || !el.isConnected) break;
    if (it.tm) { // FR-319: cả thư mục là một hàng; tmRun tự gửi từng tệp, không reread sau mỗi tệp (AC-758)
      await tmRun(x, it);
      if (it.st === 'up') break; // màn đóng giữa chừng: giữ hàng, lần bơm sau làm tiếp (cầu đếm tệp gửi lại một lần)
      xong++; t.tien(xong, Math.max(n, xong + x.queue.filter((q) => q.st === 'up').length));
      continue;
    }
    const r = await new Promise((res) => {
      const q = new XMLHttpRequest(); it.xhr = q;
      q.open('POST', '/ssh/len');
      q.setRequestHeader('Content-Type', 'application/json'); // AC-623: cầu chỉ nhận POST mang Content-Type application/json (cau/server.py), thiếu là 403
      q.setRequestHeader('X-Fa-Host', x.host); q.setRequestHeader('X-Fa-Duong', encodeURIComponent(join(it.dir, it.name))); q.setRequestHeader('X-Fa-De', it.de ? '1' : '0'); q.setRequestHeader('X-Fa-Xac-Nhan', it.xn || '');
      q.upload.onprogress = (e) => { if (e.lengthComputable) { it.pct = (100 * e.loaded) / e.total; if (X() === x) drawQueue(); } };
      q.onload = () => { try { res(JSON.parse(q.responseText)); } catch { res({ loi: 'The upload did not finish.' }); } };
      q.onerror = () => res({ loi: 'Jig cannot be reached.' });
      q.onabort = () => res({ huy: true });
      q.send(it.f);
    });
    it.xhr = null;
    if (r.huy || it.st !== 'up') continue;
    if (r.ton_tai) { it.st = 'ask'; drawQueue(); paintUpd(); continue; }
    if (r.loi) { it.st = 'err'; it.err = r.loi; drawQueue(); continue; }
    const p = join(it.dir, it.name), had = ((x.dirs.get(it.dir) || {}).ds || []).some((k) => k.ten === it.name);
    if (had) x.grew.set(p, now()); else x.fresh.set(p, now());
    x.open.add(it.dir);
    it.st = 'done'; len.push(it); xong++; t.tien(xong, Math.max(n, xong + x.queue.filter((q) => q.st === 'up').length));
    await reread(x, [it.dir]);
    if (X() === x) { drawQueue(); drawTree(); }
    setTimeout(() => { x.queue = x.queue.filter((q) => q !== it); if (X() === x) { drawQueue(); paintUpd(); } }, L.DONE_MS);
  }
  if (len.length) toast(`${esc(namesOf(len))} uploaded to ${esc(x.host)}.`, 'ok'); // AC-775: nêu Host, hàng Done chỉ hiện ở Explorer của Host đó
}
function drawQueue() {
  const x = X(), box = el && el.querySelector('[data-q]'); if (!x || !box) return;
  box.hidden = !x.queue.length;
  box.innerHTML = x.queue.length ? `<div class="sh-q-h">${ic('upload')}Uploading to ${esc(x.host)}</div>` + x.queue.map((q) => q.tm ? tmRow(x, q) : `<div class="sh-qi ${q.st}" data-qi="${q.id}"><span class="mono sh-qn" title="${esc(join(q.dir, q.name))}">${esc(q.name)}${q.dir === x.root ? '' : ` <span class="faint">→ ${esc(base(q.dir))}</span>`}</span>
      ${q.st === 'ask' ? '<span class="sh-qt warn">already exists</span><button class="btn sm" data-qa="ow">Overwrite</button><button class="btn sm ghost" data-qa="skip">Skip</button>' : q.st === 'done' ? `<span class="sh-qt ok">${icon('check')}Done</span>` : q.st === 'err' ? `<span class="sh-qt warn" title="${esc(q.err)}">${esc(q.err)}</span><button class="btn sm ghost icon" data-qa="skip" aria-label="Dismiss">${icon('x')}</button>` : `<span class="sh-qt">${Math.round(q.pct)}%</span><button class="btn sm ghost" data-qa="cancel">Cancel</button>`}
      ${q.st === 'up' ? `<i class="sh-qbar" style="width:${q.pct}%"></i>` : ''}</div>`).join('') : '';
  box.onclick = (e) => {
    const b = e.target.closest('[data-qa]'); if (!b) return; const q = x.queue.find((v) => v.id === b.closest('[data-qi]').dataset.qi); if (!q) return;
    if (q.tm) { if (b.dataset.qa === 'cancel') tmCancel(x, q); else x.queue = x.queue.filter((v) => v !== q); drawQueue(); paintUpd(); return; }
    if (b.dataset.qa === 'ow') { q.st = 'up'; q.de = true; pump(x); }
    else { x.queue = x.queue.filter((v) => v !== q); if (b.dataset.qa === 'cancel') { q.st = 'cancel'; q.xhr?.abort(); toast(`Upload of ${esc(q.name)} cancelled`, 'info'); } }
    drawQueue(); paintUpd();
  };
}

// ── FR-319 Upload Folder (AC-751..761): gom thư mục → kiểm ở trang (tên, trần) → askWrite một lần → kiem → một hộp gộp khi đích đã có → tao →
// từng tệp POST /ssh/len kèm X-Fa-Lo → xong. Hợp đồng route: docs/prds/prd-jig-ssh-upload-folder-2026-12-22/ban-giao/dot1-cau.md.
// Một hàng đợi mỗi thư mục (q.tm); đọc lại cây tối đa mỗi 5 giây và một lần khi xong, không sau mỗi tệp (AC-758).
const tmPost = (x, it, buoc, more) => post('/ssh/len-thu-muc', { host: x.host, buoc, xac_nhan: it.xn || '', ...more });
function tmWhy(r, it) {
  const ds = (r.ten_hong || r.lien_ket || r.xung_dot || r.khong_tao || []).map((v) => (v === '.' ? it.name : String(v)));
  const more = (r.so_hong || r.so_lien_ket || r.so_xung_dot || ds.length) - Math.min(ds.length, 5);
  return String(r.loi || 'The upload did not finish.') + (ds.length ? ' ' + ds.slice(0, 5).join(', ') + (more > 0 ? ` and ${more} more` : '') : '');
}
// AC-751: bảng chọn (input webkitdirectory). App cũ (AC-762 chưa có) chỉ cho chọn tệp: tệp không có webkitRelativePath → báo cập nhật, không tải
function pickFolder(x, fs, dir) {
  const g = L.pickedFolders(fs);
  if (g.old) return toast('This version of Jig can only choose files here. Update Jig to upload a folder, or drag the folder from Finder into Explorer.', 'warn');
  if (!g.ds.length) return toast(`Nothing was uploaded: Jig found nothing it can upload in this folder. ${L.TM_NOTE} To create an empty folder, drag it from Finder into Explorer.`, 'info', { ms: L.TM_NOTE_MS });
  queueFolders(x, g.ds, [], dir);
}
// AC-753: kéo thả. Đọc hết mọi thư mục trước; một thư mục đọc lỗi hay vượt trần thì không gửi gì (cả tệp thả kèm), không nửa cây
async function dropFolders(x, roots, files, dir) {
  const ds = [];
  for (const en of roots) {
    let d; try { d = await L.walkEntry(en); } catch { d = { loi: 'Jig could not read this folder on the Mac. Nothing was uploaded.' }; }
    if (d.loi) return toast(`${esc(en.name)}/: ${esc(d.loi)}`, 'err');
    ds.push(d);
  }
  queueFolders(x, ds, files, dir);
}
async function queueFolders(x, ds, loose, dir) {
  const left = (i) => [...ds.slice(i).map((d) => d.ten + '/'), ...(i || !loose.length ? [] : [namesOf(loose)])].join(', ');
  if (gone(x, left(0))) return;
  for (const d of ds) { const why = L.folderProblem(dir, d); if (why) return toast(`${esc(d.ten)}/: ${esc(why)}`, 'err'); } // AC-755, AC-756: không gọi cầu
  // FR-171 (AC-759): PREPROD, PROD gõ tên env một lần cho cả lượt (mọi thư mục và tệp thả kèm); bước kiem, tao, xong và mọi /ssh/len mang xac_nhan
  const nf = ds.reduce((s, d) => s + d.files.length, 0) + loose.length, what = ds.map((d) => `<b>${esc(d.ten)}/</b>`).join(', ');
  const xn = await askWrite(x.host, { title: `Upload ${ds.length === 1 ? esc(ds[0].ten) + '/' : ds.length + ' folders'} to ${esc(x.host)}?`,
    body: `<p>Jig writes ${what}${loose.length ? ` and ${loose.length} file${loose.length === 1 ? '' : 's'}` : ''} (${nf} file${nf === 1 ? '' : 's'} in all) to <code>${esc(L.tilde(dir, x.home))}</code> on <b>${esc(x.host)}</b>.</p>`, confirm: 'Upload' });
  if (xn == null || gone(x, left(0))) return;
  if (loose.length) enqueue(x, loose, dir, xn);
  for (const [i, d] of ds.entries()) { if (i && gone(x, left(i))) return; await tmPrep(x, d, dir, xn); } // hai thư mục thả cùng lúc: hai lô, hai hàng, hỏi gộp lần lượt
}
async function tmCheck(x, it) {
  const r = await tmPost(x, it, 'kiem', { dich: it.dir, ten: it.name, dirs: it.d.dirs, files: it.d.files.map((v) => ({ rel: v.rel, co: v.f.size })) });
  if (!r.loi) { it.ma = r.ma; it.co = !!r.co; it.trung = new Set(r.trung || []); it.duong = r.duong; }
  return r;
}
// Tệp sẽ gửi: chưa lên (it.ok) và (ghi đè, hay không trùng). n = đã lên + sẽ gửi; tệp trùng bị bỏ qua không tính vào n
function tmPlan(it) {
  const left = it.d.files.filter((v) => !it.ok.has(v.rel));
  it.send = left.filter((v) => it.de === 'ghi_de' || !it.trung.has(v.rel));
  it.skip = left.length - it.send.length; it.n = it.ok.size + it.send.length;
  it.bytes = it.done + it.send.reduce((s, v) => s + (v.f.size || 0), 0);
}
async function tmPrep(x, d, dir, xn) {
  const it = { id: Math.random().toString(36).slice(2), tm: true, name: d.ten, dir, d, xn, st: 'chk', n: d.files.length, late: [], ok: new Set(), trung: new Set(),
    skip: 0, bytes: 0, done: 0, cur: 0, de: 'bo_qua', ma: '', duong: '', huy: false, run: false, made: false, end: false, err: '' };
  x.queue.push(it); if (X() === x) { drawQueue(); paintUpd(); }
  const r = await tmCheck(x, it);
  if (it.huy) return tmEnd(x, it, true);
  if (r.loi) { x.queue = x.queue.filter((q) => q !== it); if (X() === x) { drawQueue(); paintUpd(); } return toast(`${esc(it.name)}/ on ${esc(x.host)}: ${esc(tmWhy(r, it))}`, 'err'); }
  if (it.co) { // AC-754: đích đã có → một hộp cho cả thư mục; Cancel không gọi tao (xong huy để cầu quên lô)
    const N = it.trung.size;
    const v = await JIG.modal({ title: `${esc(it.name)} already exists on ${esc(x.host)}`,
      body: `<p><code>${esc(L.tilde(it.duong, x.home))}</code> is already on <b>${esc(x.host)}</b>. ${N ? `${N} of the ${it.n} file${it.n === 1 ? '' : 's'} you chose ${N === 1 ? 'is' : 'are'} already there.` : 'None of the files you chose are there yet.'}</p><p>Jig adds your files into it and keeps everything else in it.</p>`,
      actions: [{ label: 'Cancel', kind: 'ghost', value: null }, ...(N ? [{ label: 'Merge, skip existing', kind: 'primary', value: 'bo_qua' }, { label: `Merge and overwrite ${N}`, kind: 'danger', value: 'ghi_de' }] : [{ label: 'Merge', kind: 'primary', value: 'bo_qua' }])] });
    if (!v || it.huy) return tmEnd(x, it, true, !v);
    it.de = v;
  }
  tmPlan(it); it.st = 'up';
  if (X() === x) { drawQueue(); paintUpd(); }
  pump(x);
}
function tmSend(x, it, v) {
  return new Promise((res) => {
    const q = new XMLHttpRequest(); it.xhr = q;
    q.open('POST', '/ssh/len');
    q.setRequestHeader('Content-Type', 'application/json'); // AC-623
    q.setRequestHeader('X-Fa-Host', x.host); q.setRequestHeader('X-Fa-Duong', encodeURIComponent(it.duong + '/' + v.rel));
    q.setRequestHeader('X-Fa-De', it.de === 'ghi_de' && it.trung.has(v.rel) ? '1' : '0'); q.setRequestHeader('X-Fa-Xac-Nhan', it.xn || ''); q.setRequestHeader('X-Fa-Lo', it.ma);
    q.upload.onprogress = (e) => { if (e.lengthComputable) { it.cur = e.loaded; if (X() === x) drawQueue(); } };
    q.onload = () => { try { res(JSON.parse(q.responseText)); } catch { res({ loi: 'The upload did not finish.' }); } };
    q.onerror = () => res({ loi: 'Jig cannot be reached.' });
    q.onabort = () => res({ huy: true });
    q.send(v.f);
  }).finally(() => { it.xhr = null; it.cur = 0; });
}
async function tmRun(x, it) {
  it.run = true;
  try {
    let r = await tmPost(x, it, 'tao', { ma: it.ma, de: it.de });
    if (r.het_han && !it.huy) { // lô chờ trong hàng quá 15 phút: kiểm lại; tệp mới trùng theo lựa chọn cũ (chưa hỏi thì bỏ qua, không ghi đè im lặng)
      const c = await tmCheck(x, it);
      if (!c.loi) { tmPlan(it); r = await tmPost(x, it, 'tao', { ma: it.ma, de: it.de }); } else r = c;
    }
    if (it.huy) return await tmEnd(x, it, true);
    if (r.loi) { it.err = tmWhy(r, it); return await tmEnd(x, it, false); }
    if (!it.made && !it.co) x.fresh.set(it.duong, now());
    it.made = true; x.open.add(it.dir);
    let seen = now();
    for (const v of it.send) {
      if (it.ok.has(v.rel)) continue;
      if (it.huy) break; // AC-757: không tệp nào bắt đầu sau Cancel
      if (!el || !el.isConnected) return; // màn đóng: giữ hàng ở 'up'
      const q = await tmSend(x, it, v);
      if (it.huy || q.huy) break;
      if (q.ton_tai) { it.late.push(v.rel); it.n--; it.bytes -= v.f.size || 0; } // tệp xuất hiện sau kiem: cầu không ghi, kể tên ở tmEnd (AC-776)
      else if (q.loi) { it.err = `${v.rel}: ${q.loi}`; break; }
      else { it.ok.add(v.rel); it.done += v.f.size || 0; }
      if (X() === x) drawQueue();
      if (now() - seen >= L.TM_READ_MS) { await tmRead(x, it); seen = now(); }
    }
    await tmEnd(x, it, it.huy);
  } finally { it.run = false; }
}
// Đọc lại cây cho lô: thư mục đích (thấy A) và các thư mục đang mở bên trong A; một lệnh ssh (≤ 20 thư mục)
async function tmRead(x, it) {
  const ds = new Set([it.dir, ...[...x.open].filter((p) => it.duong && (p === it.duong || p.startsWith(it.duong + '/')))]);
  await reread(x, [...ds]);
  if (X() === x) drawTree();
}
// Hết lô, lỗi hay Cancel: báo cầu (xong) đúng một lần; cầu ghi dòng nhật ký SSH-LEN-TM (AC-760). quiet: Cancel ở hộp gộp, không toast
async function tmEnd(x, it, huy, quiet) {
  if (it.end) return; it.end = true;
  const r = it.ma ? await tmPost(x, it, 'xong', { ma: it.ma, huy: !!huy }) : {};
  const k = Math.max(it.ok.size, typeof r.so === 'number' ? r.so : 0); // tệp bị abort khi cầu đã ghi xong: cầu đếm, trang chưa biết
  if (it.made) await tmRead(x, it);
  // AC-776: tệp vướng giữa lúc tải, kể tên ở mọi kết cục (xong, dừng vì lỗi, Cancel)
  const late = it.late.length ? `Not uploaded, already on ${x.host}: ${it.late.slice(0, 5).join(', ')}${it.late.length > 5 ? ` and ${it.late.length - 5} more` : ''}.` : '';
  if (huy) { it.st = 'cancel'; x.queue = x.queue.filter((q) => q !== it); if (!quiet) toast(`Cancelled after ${k} of ${it.n} files. Uploaded files stay on the Host. ${late ? esc(late) + ' ' : ''}${L.TM_NOTE}`, 'info', { ms: L.TM_NOTE_MS }); }
  else if (it.err) { it.st = 'err'; it.err = `Stopped after ${k} of ${it.n} files. ${it.err}${late ? ' ' + late : ''}`; toast(`${esc(it.name)}/: the upload to ${esc(x.host)} stopped. ${X() === x ? '' : esc(it.err) + ' '}${L.TM_NOTE}`, 'warn', { ms: L.TM_NOTE_MS }); }
  else if (late) { // AC-776: hàng ở lại tới khi người dùng đóng, không ghi Done
    it.st = 'err'; it.err = `${k} file${k === 1 ? '' : 's'} uploaded. ${late}`;
    toast(`${esc(it.name)}/ on ${esc(x.host)}: ${esc(it.err)} ${it.skip ? `${it.skip} more skipped, as you chose. ` : ''}${L.TM_NOTE}`, 'warn', { ms: L.TM_NOTE_MS });
  } else {
    it.st = 'done';
    // AC-763: toast luôn có, kể cả khi không tệp nào bị bỏ qua (hàng Done biến mất sau DONE_MS)
    toast(`${esc(it.name)}/ on ${esc(x.host)}: ${k} file${k === 1 ? '' : 's'} uploaded. ${it.skip ? `${it.skip} already on ${esc(x.host)} ${it.skip === 1 ? 'was' : 'were'} skipped. ` : ''}${L.TM_NOTE}`, 'ok', { ms: L.TM_NOTE_MS });
    setTimeout(() => { x.queue = x.queue.filter((q) => q !== it); if (X() === x) { drawQueue(); paintUpd(); } }, L.DONE_MS);
  }
  if (X() === x) { drawQueue(); drawTree(); paintUpd(); }
}
// Cancel trên hàng thư mục: gỡ hàng ngay, ngắt tệp đang gửi. Câu báo khi cầu đã quên lô (tmEnd); đang kiem thì tmPrep thấy huy rồi gọi tmEnd
function tmCancel(x, it) {
  it.huy = true; it.xhr?.abort();
  x.queue = x.queue.filter((q) => q !== it);
  if (!it.run && it.st === 'up') tmEnd(x, it, true);
}
function tmRow(x, q) {
  const k = q.ok.size, pct = q.bytes ? Math.min(100, (100 * (q.done + q.cur)) / q.bytes) : q.n ? (100 * k) / q.n : 0;
  const st = q.st === 'chk' ? '<span class="sh-qt">Checking…</span><button class="btn sm ghost" data-qa="cancel">Cancel</button>'
    : q.st === 'done' ? `<span class="sh-qt ok">${icon('check')}Done · ${k} file${k === 1 ? '' : 's'}</span>`
      : q.st === 'err' ? `<span class="sh-qt warn" title="${esc(q.err)}">${esc(q.err)}</span><button class="btn sm ghost icon" data-qa="skip" aria-label="Dismiss">${icon('x')}</button>`
        : `<span class="sh-qt">${k}/${q.n} files · ${Math.round(pct)}%</span><button class="btn sm ghost" data-qa="cancel">Cancel</button>`;
  return `<div class="sh-qi ${q.st === 'chk' ? 'up' : q.st}" data-qi="${q.id}" data-tm><span class="mono sh-qn" title="${esc(join(q.dir, q.name))}">${esc(q.name)}/${q.dir === x.root ? '' : ` <span class="faint">→ ${esc(base(q.dir))}</span>`}</span>
      ${st}${q.st === 'up' ? `<i class="sh-qbar" style="width:${pct}%"></i>` : ''}</div>`;
}

// ── Tự đọc lại mỗi 10 giây (FR-208): một lệnh ssh cho mọi thư mục đang mở; giữ mở/gập, lựa chọn, cuộn, focus, ô đang gõ ──
const pausedOf = (x) => L.pausedWhy({ docHidden: document.hidden, dragging, editing: !!x.edit, asking: x.queue.some((q) => q.st === 'ask'), goto: !!(el && el.querySelector('[data-goto]') && !el.querySelector('[data-goto]').hidden), menu: !!menuEl, del: delOpen });
function paintUpd() {
  const x = X(), u = el?.querySelector('[data-upd]'); if (!x || !u) return;
  const why = pausedOf(x);
  u.classList.toggle('paused', !!why);
  u.querySelector('[data-updt]').textContent = L.updText(why, x.age);
  u.querySelector('[data-ring]').style.setProperty('--p', Math.min(100, (x.age / REFRESH) * 100));
  u.title = L.UPD_TIP;
}
function tick() {
  if (!el || !el.isConnected) { clearInterval(timer); timer = 0; return; }
  if (++portTick >= PORT_EVERY && !frameHidden()) { portTick = 0; watchPorts(true); } // AC-338: chỉ Host có tunnel mới được hỏi
  if (glShown) { const g = glNow(); if (!g || g.uri + ' ' + g.ma !== glShown) drawTabs(); } // AC-645: quá expires_in thì gỡ nút
  if (hanNow().join('|') !== hanShown) drawTabs(); // AC-764: vừa xuống dưới 15 phút, hay số phút đổi
  exTick?.(); // AC-766: hộp Extend đang mở: giờ kết thúc mới trôi theo đồng hồ
  if (ghNow() !== ghShown) drawTabs(); // AC-643: token vừa qua giờ hết hạn thì hiện chỉ báo
  const x = X(); if (!x) return;
  const t = now();
  el.querySelectorAll('.sh-row.fresh').forEach((r) => { if (t - (x.fresh.get(r.dataset.p) || 0) > L.FRESH_MS) { r.classList.remove('fresh'); r.querySelector('.sh-newb')?.remove(); } });
  el.querySelectorAll('.sh-row .sh-sz.grew').forEach((z) => { const p = z.closest('.sh-row').dataset.p; if (t - (x.grew.get(p) || 0) > L.GREW_MS) z.classList.remove('grew'); }); // AC-458: cây không còn vẽ lại mỗi 10 s
  if (frameHidden()) return; // màn khác đang mở trong shell: không đếm, không đọc lại (FR-208 «màn SSH đang mở»)
  if (!pausedOf(x) && x.root && !x.busy) { x.age++; if (x.age >= REFRESH) refresh(x); }
  paintUpd();
}
async function refresh(x, manual) {
  if (!x.root || x.busy || (manual && gone(x, L.tilde(x.root, x.home), 'Not refreshed'))) return;
  x.busy = true;
  const btn = X() === x ? el.querySelector('[data-refresh]') : null; btn?.classList.add('spinning');
  x.age = 0; paintUpd();
  const paths = L.batchDirs(x), before = new Map(paths.map((p) => [p, x.dirs.get(p)]));
  const r = await readDirs(x, paths);
  x.busy = false;
  btn?.classList.remove('spinning');
  if (r.loi) { if (manual) toast(esc(r.loi), 'err'); return; }
  const lost = [];
  let same = true;
  for (const d of r.ds) {
    const old = before.get(d.duong), nd = d.mat ? { ds: [], mat: true } : d, diff = L.diffDir(old && !old.mat ? old.ds : null, nd.ds);
    diff.fresh.forEach((n) => x.fresh.set(join(d.duong, n), now()));
    diff.grew.forEach((n) => x.grew.set(join(d.duong, n), now()));
    diff.gone.forEach((n) => lost.push(join(d.duong, n)));
    d.next = nd;
    if (same && dirSig(before.get(d.duong)) !== dirSig(nd)) same = false;
  }
  if (lost.length && X() === x) { lost.forEach((p) => el.querySelector(`.sh-row[data-p="${CSS.escape(p)}"]`)?.classList.add('gone')); await JIG.sleep(L.GONE_MS); }
  for (const d of r.ds) x.dirs.set(d.duong, d.next);
  lost.forEach((p) => { if (x.sel === p) x.sel = ''; });
  checkOpenFiles(x);
  if (!el.isConnected || X() !== x || x.edit) return; // đang gõ tên: không vẽ lại, lượt sau sẽ cập nhật
  if (!same || manual) drawTree();
  if (curTab()?.kind === 'file') drawEditorBanner();
  if (manual) toast('Explorer refreshed', 'ok');
}
// Tệp đang mở bị đổi trên Host: so mtime của Host (không so với đồng hồ của Mac)
function checkOpenFiles(x) {
  for (const s of tabs) {
    if (s.kind !== 'file' || s.host !== x.host || s.loading || s.err) continue;
    const n = nodeOf(x, s.path); if (!n || typeof n.luc !== 'number') continue;
    if (s.at == null) { s.at = n.luc; continue; }
    if (n.luc > s.at && !s.saving) s.changed = true;
  }
}
function drawEditorBanner() {
  const s = curTab(); if (!s || !s.changed || el.querySelector('.sh-chg') || s.loading) return;
  drawEditor(s); // editor là phần tử giữ nguyên (CodeMirror): con trỏ, vùng chọn, cuộn không mất
}
document.addEventListener('visibilitychange', () => { if (el?.isConnected) paintUpd(); });

// ── Add host (FR-205, Q-M1): khối Host vào ~/.ssh/jig_hosts, ProxyJump là bastion của env ──
async function addHost() {
  const envs = (ctx && ctx.envs && ctx.envs.length ? ctx.envs : JIG.ENVS), env0 = JIG.env && envs.includes(JIG.env) ? JIG.env : envs[0];
  let host = '', env = env0, bastion = '', include = false;
  for (let step = 0; step < 3; step++) {
    const needB = step > 0 && !bastion && !INFO.bastion[env];
    const v = await JIG.modal({
      title: 'Add host',
      body: `<div class="field"><label>Host or IP</label><input class="input mono" data-ah placeholder="10.20.21.30" value="${esc(host)}"></div><div class="field" style="margin-top:12px"><label>Environment</label><select class="select" data-env>${envs.map((e) => `<option ${e === env ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></div>${needB ? `<div class="field" style="margin-top:12px"><label>Bastion of ${esc(env)}</label><input class="input mono" data-bastion placeholder="bastion-${esc(env.toLowerCase())}"></div>` : ''}<p class="faint" style="font-size:var(--fs-xs);margin:12px 0 0">Jig connects through the bastion of the environment with your SSH key.</p>`,
      actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Add host', kind: 'primary', value: 1 }],
      onMount: (m) => {
        const a = m.querySelector('[data-ah]'), s = m.querySelector('[data-env]'), bb = m.querySelector('[data-bastion]');
        a.oninput = () => { host = a.value.trim(); }; s.onchange = () => { env = s.value; }; if (bb) bb.oninput = () => { bastion = bb.value.trim(); };
        setTimeout(() => (bb || a).focus(), 40);
      },
    });
    if (!v) return;
    let r = await post('/ssh/them-host', { host, env, bastion, include });
    if (r.can_bastion) { if (needB) toast('Type the bastion of ' + esc(env) + '.', 'warn'); continue; }
    if (r.can_include) {
      if (!await JIG.confirm({ title: 'Add Include to ~/.ssh/config?', body: `<p>Jig keeps the hosts it adds in <code>${esc(r.tep)}</code>. ssh reads that file only when <code>~/.ssh/config</code> has the line <code>Include ${esc(r.tep)}</code>. Jig adds it once at the top.</p>`, confirm: 'Add Include' })) return;
      include = true;
      r = await post('/ssh/them-host', { host, env, bastion, include });
    }
    if (r.loi) { toast(esc(r.loi), 'err'); continue; }
    if (r.ok) {
      const info = await JIG.get('/ssh/them-host'); if (info && !info.loi) INFO = info;
      await statusNow(); drawHosts(); toast('Host added'); return;
    }
  }
}

// ── Nối với shell 1.22 (shell.html chưa dời Explorer, FR-205): lệnh Bảng lệnh tới qua postMessage {jig:'lenh', k, v} ──
const LENH = {
  focus: () => { const s = curTab(); if (hold) return; if (s?.kind === 'term') XT[s.host]?.focus(); else s?.ed?.focus?.(); },
  'term-moi': () => { const h = curHost(); if (h) connect(h, X() ? X().root : '/'); },
  'term-nha': () => { const h = curHost(); if (h) connect(h, (X() && X().home) || '/'); },
  'term-ten': () => { const s = curTab(); if (s?.kind === 'term' && s.id) renameTerm(s); },
  cong: () => curHost() && ports(curHost()),
  'lenh-luu': () => curHost() && savedCommands(curHost()),
  'lenh-go': (id) => curHost() && post('/ssh/lenh-luu/go', { host: curHost(), id }).then((r) => r.loi && toast(esc(r.loi), 'err')),
  ngat: () => disconnect(curHost()),
  detach: () => detach(curTab()),
  het: () => curHost() && endOnHost(curHost()),
  han: (g) => curHost() && extendSession(curHost(), g == null || g === '' ? undefined : +g),
  'chep-term': () => { const s = curTab(); if (s?.kind === 'term' && s.id) copyTerm(s); },
  cwd: async () => { const h = curHost(); if (!h) return; const r = await post('/ssh/cwd', { host: h }); const d = r.duong; if (d && HS[h]) setRoot(HS[h], d); else if (r.loi) toast(esc(r.loi), 'err'); },
  // Bảng lệnh của shell: việc của tab tệp (D-19: Toggle Word Wrap, cỡ chữ, Toggle Preview, Download, Reload File from Host; thêm Show diff, Run JS)
  'tep-nut': (v) => {
    const s = curTab(); if (s?.kind !== 'file') return;
    if (v === 'ngat') return toggleWrap();
    if (v === 'nho' || v === 'to') return edText(v === 'nho' ? -1 : 1);
    if (v === 'xem') { if (L.canPreview(s.path)) { s.mode = s.mode === 'preview' ? 'code' : 'preview'; drawEditor(s); } return; }
    if (v === 'tai') return downloadFile(s);
    if (v === 'khac') return showDiff(s);
    if (v === 'js') return L.setRunJs(!L.runJs());
    if (v === 'lay') return reloadFile(s);
    bodyEl().querySelector('[data-reload],[data-retry]')?.click();
  },
  tim: () => { const s = curTab(); if (s?.kind === 'file') s.ed?.tim?.(); },
  dong: () => { if (cur >= 0) close(cur); },
  tab: (d) => { const f = tabs.map((t, j) => [t, j]).filter(([t]) => t.kind === 'file'); if (!f.length) return; const k = f.findIndex(([, j]) => j === cur); select(f[(k + (+d || 1) + f.length) % f.length][1]); },
  'term-tab': (d) => { const f = tabs.map((t, j) => [t, j]).filter(([t]) => t.kind === 'term' && t.id); if (!f.length) return; const k = f.findIndex(([, j]) => j === cur); select(f[(k + (+d || 1) + f.length) % f.length][1]); },
  host: (d) => { const hs = Object.keys(PHIEN()); if (!hs.length) return; const k = hs.indexOf(curHost()); connect(hs[(k + (+d || 1) + hs.length) % hs.length]); },
  noi: () => curHost() && reconnect(curHost()),
  rieng: () => moveToWindow(curTab()), // AC-353: ⌘⇧N và Bảng lệnh (Move Terminal to New Window, Open Terminal in Window)
  tach: () => LENH.rieng(),
  'mo-tep': (p) => reveal(X(), String(p || '')), // mở tệp trên Host đang chọn (thay postMessage {ssh:'tep', lam:'moDuong'} của trang 1.22)
  'khong-gian': () => (WS.length ? reopenWs() : toast('No workspace to reopen.', 'info')),
  'dong-nhieu': (v) => closeMany(v, curTab()),
  'dong-so': (n) => close(+n - 1),
  // lệnh mới cho shell sau khi bỏ cột Explorer cũ (phím ⌘ do app bắt rồi báo shell): ⌘B, ⌘P, ⌘⇧F, ⌘⇧R, ⌘S
  'tim-thu-muc-ten': () => X() && goToFile(X(), true), // FR-206: Find folder… của Bảng lệnh
  'ben-doi': () => JIG.ssh.toggle(), 'di-tep': () => X() && goToFile(X()), 'tim-thu-muc': () => X() && findIn(X(), X().root), 'toi-thu-muc': () => X() && openGo(), luu: () => curTab()?.kind === 'file' && saveFile(curTab()),
};
W.addEventListener('message', (e) => {
  if (e.origin !== W.location.origin || e.source !== W.parent || !e.data || e.data.jig !== 'lenh') return;
  const f = LENH[e.data.k]; if (f) f(e.data.v);
});
// Ask Claude từ màn khác (FR-107, FR-111): tab Claude ở thư mục của Explorer, câu hỏi gõ sẵn, Jig không bấm Enter
// Cùng mẫu với SECRET của man/ssh/cau/ask.py: cầu che lại trước khi gõ, nên phần xem trước là đúng chữ sẽ gõ (1.22 hoi-claude.js)
const HOI_CHE = [
  /\b([A-Z0-9_.-]*(?:TOKEN|SECRET|PASSWORD|PASSWD|PWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY|CREDENTIALS?)[A-Z0-9_.-]*)(\s*[=:]\s*)("[^"]*"|'[^']*'|\S+)/gi,
  /\b(Bearer|Basic)(\s+)([A-Za-z0-9._~+/=-]{8,})/gi,
  /()()\b(glpat-[A-Za-z0-9_-]{10,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abpr]-[A-Za-z0-9-]{10,})/g,
];
const cheHoi = (chu) => HOI_CHE.reduce((t, p) => t.replace(p, '$1$2[hidden]'), String(chu || ''));
let hoiCho = null; // câu hỏi tới khi chưa có Host: giữ tới khi một Host nối xong
async function hoiClaude(chu) {
  const h = curHost() && PHIEN()[curHost()] && PHIEN()[curHost()].ket_noi !== 'dut' ? curHost() : Object.keys(PHIEN()).find((y) => PHIEN()[y].ket_noi !== 'dut');
  if (!h) {
    hoiCho = chu;
    toast('Open a Host to ask Claude. Your question is kept until a Host is connected.', 'info');
    const b = el && el.querySelector('[data-hp]'); if (b && el.querySelector('[data-hpmenu]').hidden) b.click();
    return 'cho';
  }
  hoiCho = null;
  const tm = HS[h] ? HS[h].root : '';
  const ok = await JIG.confirm({ title: 'Ask Claude', body: `<p>Opens Claude Code on ${esc(h)} in ${esc(tm || 'your home folder')}, with this question typed in. Nothing is sent until you press Enter in Claude. No secret values are included.</p><pre class="sh-ask">${esc(cheHoi(chu))}</pre>`, confirm: 'Open Claude tab' });
  if (!ok) return 'huy';
  if (!PHIEN()[h]) { toast(`The Session on ${esc(h)} closed. Nothing was sent to Claude.`, 'err'); return 'loi'; }
  toast(`Opening Claude on ${esc(h)}. Jig types your question when Claude is ready…`, 'info');
  expectNew = h;
  const r = await job(h, `Asking Claude on ${h}`, 40, () => post('/ssh/hoi-claude', { host: h, chu: String(chu || ''), thu_muc: tm }));
  await statusNow();
  toast(r.loi ? esc(r.loi) : `Your question is typed into Claude on ${esc(h)}. Read it, then press Return to send.`, r.loi ? 'err' : 'ok');
  if (r.loi) expectNew = '';
  return r.loi ? 'loi' : 'ok';
}
const askLater = () => { if (hoiCho && Object.values(PHIEN()).some((k) => k.ket_noi === 'xong')) hoiClaude(hoiCho); };

// D-19 Run JS: chốt giành phím và vẽ lại xem trước khi bật tắt
L.xemSetup({ post, toast, store: JIG.store, hidden: frameHidden, redraw: () => { const s = curTab(); if (el && s?.kind === 'file' && s.mode === 'preview') drawEditor(s); } });

// FR-125, FR-212 (e2e_gd_wk): Setup › Appearance đổi font, cỡ chữ terminal hay bên Explorer thì áp ngay cho terminal đang mở và lưới,
// như js/pty.js của 1.22 (gdNghe ở ui/chung.js nghe storage của jig-giao-dien); không chờ vẽ lại màn
if (typeof gdNghe === 'function') { // eslint-disable-line no-undef
  gdNghe((k) => { // eslint-disable-line no-undef
    for (const x of Object.values(XT)) x?.setFont?.();
    el?.querySelector('.sh-grid')?.classList.toggle('flip', !!k && k.ben === 'phai');
  });
}
// F-SH1 (PRD theme Frost): đổi theme lúc chạy (JIG.setTheme ở khung khác, storage của jig-giao-dien) thì MỌI terminal lấy lại --tm-* tại chỗ:
// không nối lại, không reset, không tạo lại Terminal. Nghe sự kiện jig-theme (ui/theme-dau.js) và data-theme của <html> (MutationObserver có thì dùng:
// DOM giả của test không có); setTheme() bỏ qua khi bảng màu không đổi nên hai đường cùng kích chỉ đổi một lần. CodeMirror đi theo var(--t-*) tự nhiên (F-SH5).
const theoTheme = () => { for (const x of Object.values(XT)) x?.setTheme?.(); };
W.addEventListener?.('jig-theme', theoTheme);
if (typeof W.MutationObserver === 'function' && W.document?.documentElement) new W.MutationObserver(theoTheme).observe(W.document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

JIG.ssh = {
  toggle: () => {}, connect, hoiClaude, refresh: (manual) => { const x = X(); return x && refresh(x, manual); },
  moHost: (h) => connect(String(h || '')),
  ngatHost: (h) => disconnect(String(h || '')),
  soChuaLuu: () => tabs.filter(isDirty).length,
  moTep: (p) => reveal(X(), String(p || '')),
  busy: () => { const n = tabs.filter(isDirty).length; return n ? `${n} file${n === 1 ? ' has' : 's have'} unsaved changes` : ''; },
};
// shell.html 1.22 gọi thẳng các hàm này trên cửa sổ của khung (khung.contentWindow.moHost…): giữ tới khi shell gọi JIG.ssh.* (báo điều phối khung)
Object.assign(W, { moHost: JIG.ssh.moHost, ngatHost: JIG.ssh.ngatHost, hoiClaude, soChuaLuu: JIG.ssh.soChuaLuu });

JIG.screen('ssh', { render, show() { drawMain(); }, busy: () => JIG.ssh.busy() });

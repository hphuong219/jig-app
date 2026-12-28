// man/ssh/trang/sh-term.js — terminal thật của màn SSH Midnight (M-S1: xterm.js, PTY, tmux thay terminal giả của prototype). ES module, cầu phục vụ ở
// /ssh/sh-term.js. Cùng giao thức với 1.22 (man/ssh/trang/js/pty.js, ADR-1, FR-74): WebSocket /ssh/pty?host=&tab=&c=&r=, khung nhị phân là byte PTY,
// khung chữ JSON là lệnh: {t:'r',c,r} đổi cỡ, {t:'w',w} xem cửa sổ tmux khác, {t:'p'} / {t:'g'} tạm dừng / đọc tiếp (quá 1 MB chưa vẽ).
// Một Terminal mỗi Host; đổi tab terminal của cùng Host là đổi cửa sổ tmux đang xem, không nối lại, không mất chữ.
// Phím của app (⌘…, Ctrl+Tab) không tới Host (AC-20, AC-21); Ctrl+B, Ctrl+P, Ctrl+S tới Host (M-S3: chỉ bắt ⌘).

const W = typeof window !== 'undefined' ? window : globalThis;
export const HIGH_WATER = 1 << 20; // quá 1 MB chưa vẽ thì xin cầu ngừng đọc PTY
export const LOW_WATER = HIGH_WATER / 8; // xuống 128 KB thì đọc tiếp
export const RETRY_MS = [200, 500, 1000]; // chờ trước mỗi lần nối lại: cầu khởi động lại thì nối lại trong ≤ 3 s (FR-74)
const COLORS = ['background', 'foreground', 'cursor', 'cursorAccent', 'selectionBackground', 'black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white',
  'brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite'];

const escH = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); // JIG.toast nhận HTML
export const appKey = (e) => e.type === 'keydown' && (e.metaKey || (e.ctrlKey && e.key === 'Tab'));
export const available = () => W.JIG_TERM === 'pty' && typeof W.Terminal === 'function';

/** Màu terminal từ token --tm-* của theme (M-K5). */
export function theme() {
  const s = W.getComputedStyle(W.document.documentElement);
  return Object.fromEntries(COLORS.map((t) => [t, s.getPropertyValue('--tm-' + t).trim()]).filter(([, v]) => v));
}
/** Font và cỡ terminal: Setup › Appearance (ui/chung.js gdDoc), không có thì như prototype (JetBrains Mono 13). */
export function font() {
  try {
    // eslint-disable-next-line no-undef
    const k = typeof gdDoc === 'function' ? gdDoc() : null;
    // eslint-disable-next-line no-undef
    if (k && typeof gdFont === 'function') return { fontFamily: gdFont(k), fontSize: k.tco || 13 };
  } catch { /* kho bị chặn */ }
  return { fontFamily: "'JetBrains Mono', Menlo, monospace", fontSize: 13 };
}

/** Kéo chọn (AC-85): bỏ báo cáo kéo chừng nào con trỏ chưa rời ô đã bấm, để tmux không cuộn lên khi chọn chữ ở dòng đầu. */
export function mouseFilter(state, s) {
  const m = /^\x1b\[<(\d+);(\d+;\d+)([Mm])$/.exec(s);
  if (!m) return s;
  const drag = m[1] & 32;
  if (drag && state.cell === m[2]) return '';
  state.cell = !drag && m[3] === 'M' && m[1] < 64 ? m[2] : '';
  return s;
}

/** Dựng terminal cho host trong phần tử cha. opts: { onFocusWanted() → bool, onLost(), toast(msg, type) }. */
export function createTerm(host, parentEl, opts = {}) {
  const D = W.document;
  const el = D.createElement('div');
  el.className = 'sh-xt';
  el.dataset.h = host;
  const inner = D.createElement('div');
  inner.className = 'sh-xt-o';
  el.append(inner);
  parentEl.append(el);
  const mau = theme();
  const term = new W.Terminal({ ...font(), scrollback: 0, macOptionClickForcesSelection: true, altClickMovesCursor: false, minimumContrastRatio: 4.5, theme: mau, allowProposedApi: true });
  if (W.Unicode11Addon) { term.loadAddon(new W.Unicode11Addon.Unicode11Addon()); term.unicode.activeVersion = '11'; } // AC-192
  const fit = W.FitAddon ? new W.FitAddon.FitAddon() : null;
  if (fit) term.loadAddon(fit);
  term.attachCustomKeyEventHandler((e) => !appKey(e));
  term.open(inner);
  const enc = new TextEncoder();
  const x = { host, el, term, fit, tab: '', ws: null, open: false, tries: 0, fails: 0, pending: 0, paused: false, gone: false, timer: 0, mouse: { cell: '' }, mau: JSON.stringify(mau) };
  x.ime = W.JigIme ? W.JigIme.gan(term) : null;
  // Kéo chọn chữ khi chương trình giữ cả chuột (Claude Code), ⌘ hay Ctrl+bấm mở link http(s): app/terminal_ime.js
  x.chuot = W.JigChuot ? W.JigChuot.gan(term, { mo: (u) => { W.open(u, '_blank', 'noopener'); if (opts.toast) opts.toast('Opened <code>' + escH(u.split('/')[2]) + '</code> in your browser', 'info'); } }) : null;
  const cmd = (o) => { if (x.ws && x.ws.readyState === 1) x.ws.send(JSON.stringify(o)); };
  const send = (b) => { if (x.ws && x.ws.readyState === 1) x.ws.send(b); };
  const connect = () => {
    if (x.gone) return;
    const q = new URLSearchParams({ host, tab: x.tab || '', c: term.cols, r: term.rows, ...(x.tries ? { lai: 1 } : {}) });
    const ws = new W.WebSocket('ws://' + W.location.host + '/ssh/pty?' + q);
    ws.binaryType = 'arraybuffer';
    x.ws = ws; x.pending = 0; x.paused = false;
    ws.onopen = () => {
      if (x.ws !== ws) return;
      const again = !!x.tries;
      x.open = true; x.tries = 0; x.fails = 0;
      if (again) term.reset(); // tmux vẽ lại cả màn
      cmd({ t: 'r', c: term.cols, r: term.rows }); // AC-318: fit lúc WS còn CONNECTING thì onResize bị bỏ, gửi lại cỡ thật khi mở
      el.dataset.xong = '1';
      if (!again && opts.onFocusWanted && opts.onFocusWanted()) term.focus(); // FR-117: không cướp focus khi người dùng đang gõ ở ô khác
    };
    ws.onmessage = (e) => {
      if (typeof e.data === 'string') return;
      const b = new Uint8Array(e.data);
      x.pending += b.length;
      term.write(b, () => {
        x.pending -= b.length;
        if (x.paused && x.pending < LOW_WATER) { x.paused = false; cmd({ t: 'g' }); }
      });
      if (!x.paused && x.pending > HIGH_WATER) { x.paused = true; cmd({ t: 'p' }); }
    };
    ws.onclose = () => {
      if (x.ws !== ws) return;
      const wasOpen = x.open;
      x.open = false; x.ws = null;
      if (x.gone) return;
      if (!wasOpen) x.fails++;
      x.tries++;
      const wait = RETRY_MS[Math.min(x.tries, RETRY_MS.length) - 1];
      x.timer = setTimeout(async () => {
        x.timer = 0;
        if (x.gone) return;
        await W.fetch('/ssh/pty/cookie').catch(() => {}); // cầu khởi động lại thì cookie cũ hết hiệu lực
        if (x.fails >= 3 && opts.onLost) opts.onLost();
        connect();
      }, wait);
    };
  };
  // Ảnh dán vào terminal (AC-108): clipboard chỉ có ảnh thì cầu ghi lên Host rồi dán đường dẫn
  if (term.textarea) term.textarea.addEventListener('paste', (e) => {
    const d = e.clipboardData;
    if (!d || !d.items || (Array.from(d.types || []).includes('text/plain') && d.getData('text/plain'))) return;
    const it = Array.from({ length: d.items.length }, (_, i) => d.items[i]).find((i) => i && i.kind === 'file' && /^image\//.test(i.type));
    const img = it && it.getAsFile();
    if (!img) return;
    e.preventDefault(); e.stopImmediatePropagation();
    img.arrayBuffer().then(async (buf) => {
      opts.toast && opts.toast('Pasting image into ' + escH(host) + '…', 'info');
      try {
        const r = await (await W.fetch('/ssh/dan-anh', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Fa-Host': host, 'X-Fa-Loai': String(img.type || '') }, body: buf })).json();
        opts.toast && opts.toast(r.loi ? escH(r.loi) : 'Image pasted as ' + escH(r.duong) + '. Jig deletes it from the Host after a day.', r.loi ? 'err' : 'ok');
      } catch { opts.toast && opts.toast('Could not paste the image.', 'err'); }
    });
  }, true);
  term.onData((s) => { const d = mouseFilter(x.mouse, s); if (d) send(enc.encode(d)); });
  term.onBinary((s) => send(Uint8Array.from(s, (c) => c.charCodeAt(0) & 255)));
  term.onResize(({ cols, rows }) => cmd({ t: 'r', c: cols, r: rows }));
  const refit = () => { try { if (el.getClientRects().length && fit) fit.fit(); } catch { /* đang ẩn */ } };
  // AC-458: mỗi lần đổi cỡ là một {t:'r'} → SIGWINCH, tmux và TUI trên Host vẽ lại. Đang kéo thanh chia (.sh-grid.resizing) thì bỏ,
  // sh.js refit một lần khi thả; ngoài lúc kéo thì gộp các lần đổi trong một khung hình.
  let fitRaf = 0;
  const onRo = () => {
    if (el.closest('.sh-grid.resizing')) return;
    if (typeof W.requestAnimationFrame !== 'function') return refit();
    if (!fitRaf) fitRaf = W.requestAnimationFrame(() => { fitRaf = 0; if (!x.gone) refit(); });
  };
  x.ro = W.ResizeObserver ? new W.ResizeObserver(onRo) : null;
  if (x.ro) x.ro.observe(el);
  refit();
  return Object.assign(x, {
    /** Xem cửa sổ tmux id (tab terminal). Lần đầu thì nối; đã nối thì chỉ bảo cầu đổi cửa sổ. */
    show(id) {
      if (id && id !== x.tab) { x.tab = id; if (x.ws) cmd({ t: 'w', w: id }); }
      refit(); // AC-318: fit trước khi nối, để /ssh/pty?c=&r= mang cỡ thật (như 1.22 js/pty.js), không 80x24
      if (!x.ws && !x.timer) connect();
    },
    write: (s) => send(enc.encode(s)),
    focus: () => term.focus(),
    refit,
    /** F-SH1 (PRD theme Frost): đọc lại --tm-* của theme đang áp, đổi màu tại chỗ (không nối lại, không reset). Bảng màu không đổi thì thôi. */
    setTheme() {
      const t = theme(), k = JSON.stringify(t);
      if (k === x.mau) return false;
      x.mau = k; term.options.theme = t;
      return true;
    },
    setFont() { Object.assign(term.options, font()); refit(); },
    dispose() {
      x.gone = true; clearTimeout(x.timer);
      if (x.ws) x.ws.close();
      if (x.ime) x.ime.dispose();
      if (x.chuot) x.chuot.dispose();
      if (x.ro) x.ro.disconnect();
      if (fitRaf && W.cancelAnimationFrame) W.cancelAnimationFrame(fitRaf);
      term.dispose(); el.remove();
    },
  });
}

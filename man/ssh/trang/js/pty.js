// Terminal ở đường pty (ADR-1, FR-74; mặc định của cầu từ FR-89): mỗi Host một Terminal của xterm.js ngay trong tài liệu này, không iframe ttyd.
// Terminal nói WebSocket /ssh/pty với chính cầu; cầu mở PTY chạy tmux, mỗi khung xem là một phiên nhóm nên chọn được cửa sổ riêng.
// Đường ttyd (CAU_TERM=ttyd, đường lui) không đi qua đây: PTY sai thì mọi hàm dưới trả về như khung là iframe.
const PTY = window.JIG_TERM === 'pty' && typeof Terminal === 'function';
const XT = {}; // host -> khung terminal: { el, term, fit, ws, tab, mo, lan, ... }
// Màu terminal đọc từ biến --tm-* của theme. Dùng chung với đường ttyd (theo-term.js) và cửa sổ phụ (ssh/tach, FR-90).
const MAU_TM = [
  'background',
  'foreground',
  'cursor',
  'cursorAccent',
  'selectionBackground',
  'black',
  'red',
  'green',
  'yellow',
  'blue',
  'magenta',
  'cyan',
  'white',
  'brightBlack',
  'brightRed',
  'brightGreen',
  'brightYellow',
  'brightBlue',
  'brightMagenta',
  'brightCyan',
  'brightWhite',
];
// Quá 1 MB chưa vẽ thì xin cầu ngừng đọc PTY, xuống 128 KB thì xin đọc tiếp
const XT_CAO = 1 << 20;
const XT_THAP = XT_CAO / 8;
// Chờ trước mỗi lần nối lại, rồi mỗi giây một lần: cầu khởi động lại thì trang nối lại trong ≤ 3 s (FR-74)
const XT_CHO = [200, 500, 1000];
const xtMa = PTY ? new TextEncoder() : null;
// Phím của app không được tới Host (AC-20, AC-21): Cmd+… và Ctrl+Tab. phim.js của app bắt trước ở pha capture; đây là lớp thứ hai cho trình duyệt không có app.
const xtPhimApp = e => e.type === 'keydown' && (e.metaKey || (e.ctrlKey && e.key === 'Tab'));
const mauTerm = () => {
  const s = getComputedStyle(document.documentElement);
  return Object.fromEntries(MAU_TM.map(t => [t, s.getPropertyValue('--tm-' + t).trim()]).filter(([, v]) => v));
};
const xtLenh = (x, o) => {
  if (x.ws && x.ws.readyState === 1) x.ws.send(JSON.stringify(o));
};
const xtGui = (x, b) => {
  if (x.ws && x.ws.readyState === 1) x.ws.send(b);
};
// Cửa sổ tmux khung này xem: tab đang chọn của Phiên (cầu giữ ở phiên gốc, /ssh/tab chon). Đổi thì bảo cầu, không nối lại.
const xtTab = (x, k) => {
  const ds = (k && k.tabs) || [],
    t = ds.find(y => y.dang) || ds[0];
  if (!t || t.id === x.tab) return;
  x.tab = t.id;
  xtLenh(x, { t: 'w', w: t.id });
};
const xtNoi = x => {
  if (x.bo) return;
  // lai=1: khung này đã nối rồi, nay nối lại. Cầu vừa khởi động lại thì nhận lại Phiên tmux còn sống (FR-74).
  const q = new URLSearchParams({
      host: x.h,
      tab: x.tab || '',
      c: x.term.cols,
      r: x.term.rows,
      ...(x.lan ? { lai: 1 } : {}),
      // FR-90: khung của cửa sổ phụ chỉ xem tab của nó; cầu ghi tab đó vào phien[h].tach để cửa sổ chính thôi hiện
      ...(x.tach ? { tach: 1 } : {}),
    }),
    ws = new WebSocket('ws://' + location.host + '/ssh/pty?' + q);
  ws.binaryType = 'arraybuffer';
  x.ws = ws;
  x.cho = 0;
  x.dung = false;
  ws.onopen = () => {
    if (x.ws !== ws) return;
    x.mo = true;
    // nối lại: tmux vẽ lại cả màn, bỏ trạng thái cũ của xterm (màn phụ, màu dở)
    const lai = !!x.lan;
    if (lai) x.term.reset();
    x.lan = 0;
    x.loi = 0;
    x.el.dataset.xong = 1;
    // FR-117: nối lại không phải việc người dùng làm, nên không đụng focus; lần mở đầu cũng nhường khi người dùng đang gõ ở ô khác.
    if (!lai && x.h === chon && !tabHien() && !doi && !dangGoNoiKhac()) x.term.focus();
  };
  ws.onmessage = e => {
    if (typeof e.data === 'string') return;
    const b = new Uint8Array(e.data);
    x.cho += b.length;
    x.term.write(b, () => {
      x.cho -= b.length;
      if (x.dung && x.cho < XT_THAP) {
        x.dung = false;
        xtLenh(x, { t: 'g' });
      }
    });
    if (!x.dung && x.cho > XT_CAO) {
      x.dung = true;
      xtLenh(x, { t: 'p' });
    }
  };
  ws.onclose = () => {
    if (x.ws !== ws) return;
    const daMo = x.mo;
    x.mo = false;
    x.ws = null;
    if (x.bo) return;
    if (!daMo) x.loi = (x.loi || 0) + 1;
    x.lan = (x.lan || 0) + 1;
    const cho = XT_CHO[Math.min(x.lan, XT_CHO.length) - 1];
    // Cầu khởi động lại thì cookie cũ hết hiệu lực (mỗi lần khởi động một mã): lấy lại trước mỗi lần nối. Nối mãi không được thì hỏi lại trạng thái (Phiên có thể đã tắt).
    x.hen = setTimeout(async () => {
      x.hen = 0;
      if (x.bo) return;
      await fetch('/ssh/pty/cookie').catch(() => {});
      if (x.loi >= 3 && typeof nap === 'function') nap().catch(() => {});
      xtNoi(x);
    }, cho);
  };
};
// Ảnh dán vào terminal (AC-108): clipboard chỉ có ảnh thì gửi ảnh lên cầu, cầu ghi lên Host rồi dán đường dẫn. Có chữ thì để xterm dán.
const xtDan = (x, e) => {
  const d = e.clipboardData;
  if (!d || !d.items) return;
  if (Array.from(d.types || []).includes('text/plain') && d.getData('text/plain')) return;
  const muc = Array.from({ length: d.items.length }, (_, i) => d.items[i]).find(
    i => i && i.kind === 'file' && /^image\//.test(i.type),
  );
  const anh = muc && muc.getAsFile();
  if (!anh) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  anh.arrayBuffer().then(b => danAnh(x.h, anh.type, b));
};
// AC-193: tmux ở copy-mode vẽ «10:01 [42/78]» nền vàng ở góc phải trên, chỗ cụm nút nổi che. Đọc đúng hàng đó từ buffer xterm (ở cả hai đường tmux Mac
// và Host, cả hai cửa sổ, không cần cầu) rồi hiện nhãn riêng ở góc phải dưới. Nền vàng (màu 3 của bảng) là dấu của chỉ báo, nên «[1/2]» chương trình tự in không kích nhãn.
const xtCuon = x => {
  x.cuonCho = 0;
  const doc = () => {
    x.cuonCho = 0;
    let n = null;
    const l = x.term.buffer.active.getLine(x.term.buffer.active.viewportY);
    const t = l ? l.translateToString(true) : '';
    const m = /\[(\d+)\/(\d+)\](?: \(.*\))?$/.exec(t);
    if (m) {
      const c = l.getCell(m.index + 1);
      if (c && c.isBgPalette() && c.getBgColor() === 3) n = m;
    }
    x.cuon.hidden = !n;
    if (n) x.cuon.textContent = 'Scrolled \u00b7 ' + n[1] + '/' + n[2] + ' \u00b7 type to return';
  };
  x.term.onWriteParsed(() => {
    if (!x.cuonCho) x.cuonCho = requestAnimationFrame(doc);
  });
};
// Kéo chọn (AC-85): xterm báo một lượt «kéo» ngay tại ô vừa bấm. tmux thấy chuột ở dòng trên cùng mà không đổi cột thì tưởng người dùng kéo vượt mép
// và cuộn lên liền, nên chọn chữ ở dòng đầu thành chọn lẫn lịch sử. Bỏ báo cáo kéo chừng nào con trỏ chưa rời ô đã bấm.
const xtChuot = (x, s) => {
  const m = /^\x1b\[<(\d+);(\d+;\d+)([Mm])$/.exec(s);
  if (!m) return s;
  const keo = m[1] & 32;
  if (keo && x.oBam === m[2]) return '';
  x.oBam = !keo && m[3] === 'M' && m[1] < 64 ? m[2] : '';
  return s;
};
const chuTerm = (k = typeof gdDoc === 'function' ? gdDoc() : null) =>
  k ? { fontFamily: gdFont(k), fontSize: k.tco } : { fontFamily: 'Menlo, monospace', fontSize: 13 };
const taoXt = (h, k, tach) => {
  const d = el('div', null, 'xt');
  d.dataset.h = h;
  d.dataset.u = k.url;
  d.title = 'Terminal on ' + h;
  $('#khung').append(d);
  const mau = mauTerm();
  const term = new Terminal({
    // FR-125: font và cỡ người dùng chọn ở Setup › Appearance (chung.js), mặc định Menlo 13
    ...chuTerm(),
    // tmux giữ lịch sử và cuộn (AC-33), như ttyd -t scrollback=0
    scrollback: 0,
    macOptionClickForcesSelection: true,
    altClickMovesCursor: false,
    minimumContrastRatio: 4.5,
    theme: mau,
    // addon Unicode 11 cần allowProposedApi (AC-192)
    allowProposedApi: true,
  });
  // Độ rộng ô theo Unicode 11 như tmux và Claude Code: ✅ ① và chữ CJK chiếm 2 ô; bảng mặc định (Unicode 6) coi là 1 ô nên con trỏ lệch, chữ vỡ (AC-192)
  term.loadAddon(new Unicode11Addon.Unicode11Addon());
  term.unicode.activeVersion = '11';
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit);
  term.attachCustomKeyEventHandler(e => !xtPhimApp(e));
  // Lề 12/16 px nằm ở .xt (CSS); xterm mở trong .xt-o để FitAddon đo phần bên trong lề, không tràn ra lề (AC-185)
  const o = el('div', null, 'xt-o');
  d.append(o);
  term.open(o);
  const x = { h, el: d, term, fit, u: k.url, tab: '', mo: false, lan: 0, loi: 0, cho: 0, dung: false, tach: !!tach };
  x.mau = JSON.stringify(mau); // bảng màu đang dùng (đổi theme so để khỏi gán thừa)
  x.ime = window.JigIme ? window.JigIme.gan(term) : null;
  // Kéo chọn chữ khi chương trình giữ cả chuột (Claude Code), ⌘ hay Ctrl+bấm mở link http(s): app/terminal_ime.js
  x.chuot = window.JigChuot
    ? window.JigChuot.gan(term, {
        mo: u => {
          window.open(u, '_blank', 'noopener');
          bao('Opened ' + u.split('/')[2] + ' in your browser');
        },
      })
    : null;
  x.cuon = el('div', null, 'xt-cuon');
  x.cuon.hidden = true;
  d.append(x.cuon);
  xtCuon(x);
  if (term.textarea) term.textarea.addEventListener('paste', e => xtDan(x, e), true);
  term.onData(s => {
    const d = xtChuot(x, s);
    if (d) xtGui(x, xtMa.encode(d));
  });
  term.onBinary(s =>
    xtGui(
      x,
      Uint8Array.from(s, c => c.charCodeAt(0) & 255),
    ),
  );
  term.onResize(({ cols, rows }) => xtLenh(x, { t: 'r', c: cols, r: rows }));
  // Đổi bố cục (FR-65) chỉ dời toạ độ của khung: fit lại cỡ, không nạp lại, không mất chữ.
  x.theo = new ResizeObserver(() => {
    try {
      fit.fit();
    } catch (e) {}
  });
  x.theo.observe(d);
  try {
    fit.fit();
  } catch (e) {}
  xtTab(x, k);
  XT[h] = x;
  xtNoi(x);
  return x;
};
const boXt = h => {
  const x = XT[h];
  if (!x) return;
  delete XT[h];
  x.bo = true;
  clearTimeout(x.hen);
  if (x.ws) x.ws.close();
  if (x.ime) x.ime.dispose();
  if (x.chuot) x.chuot.dispose();
  x.theo.disconnect();
  if (x.cuonCho) cancelAnimationFrame(x.cuonCho);
  x.term.dispose();
  x.el.remove();
  if (window.term === x.term) window.term = undefined;
};
// Gọi từ veKhung thay cho phần dựng iframe ttyd: khung theo đúng Phiên đang mở, Phiên mới (url khác) là khung mới.
const veXt = th => {
  // Phiên tắt thì bỏ khung. Host còn trong GIU (phiên tmux còn, cầu vừa khởi động lại) thì giữ khung để nó nối lại; mở lại Host (url mới)
  // cũng giữ: cùng Terminal nối lại vào phiên mới, tmux vẽ lại.
  Object.keys(XT).forEach(h => {
    if (!PHIEN[h] && !GIU.includes(h)) boXt(h);
  });
  Object.entries(PHIEN).forEach(([h, k]) => {
    const x = XT[h] || (k.tabs.length ? taoXt(h, k) : null);
    if (!x) return;
    xtTab(x, k);
    // FR-90: mọi tab của Host đang ở cửa sổ riêng thì khung này không hiện, kẻo một tab hiện ở hai nơi
    const hien = h === chon && th && !!k.tabs.length;
    x.el.classList.toggle('hien', hien);
    // phim.js của app: Cmd+C khi xterm có chữ chọn (Option+kéo) để menu Copy chép
    if (hien) window.term = x.term;
  });
};
// Khung terminal theo kiểu nào cũng vậy: iframe ttyd hay div của xterm.js.
const khungCua = h => (XT[h] && XT[h].el) || $(`#khung>iframe[data-h="${h}"]`);
const khungHien = () => $('#khung>iframe.hien') || $('#khung>.xt.hien');
// Focus của xterm.js luôn ở ô nhập ẩn của nó; của ttyd là chính iframe.
const laTerm = a => !!a && (a.tagName === 'IFRAME' || !!(a.classList && a.classList.contains('xterm-helper-textarea')));
// FR-117: người dùng đang gõ ở ô khác (tìm Host, Bảng lệnh, ô đường dẫn, trình soạn Tab tệp): việc tự động như nối lại, tải lại trang, iframe tải xong
// không được kéo focus vào terminal, kẻo chữ gõ dở chạy thành lệnh trên Host. Nút không tính: bấm nút mở Host là ý muốn vào terminal.
const dangGoNoiKhac = () => {
  const a = document.activeElement;
  if (!a || a === document.body || laTerm(a)) return false;
  const t = a.tagName;
  if (t === 'TEXTAREA' || t === 'SELECT' || a.isContentEditable) return true;
  return t === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|color|file|image)$/i.test(a.type || '');
};
const vaoKhung = (f, giu) => {
  if (!f) return;
  const x = f.dataset && XT[f.dataset.h];
  if (x && x.el === f) return x.term.focus();
  // iframe ttyd: WebKit bỏ qua focus() ở phần tử đang là activeElement (AC-50), nên blur trước.
  if (!giu) f.blur();
  f.focus();
};
// Đổi theme hệ thống (AC-58) hay theme của Jig (F-SH1, F-SH3 PRD theme Frost: JIG.setTheme ở cửa sổ chính tới /ssh/cu, /ssh/tach qua storage,
// ui/theme-dau.js đổi data-theme rồi phát jig-theme): đổi màu của từng Terminal tại chỗ, không nạp lại, không nối lại, không reset.
// Theme của Jig mà bảng màu không đổi (jig-theme và MutationObserver cùng kích, hay chỉ đổi snow/motion) thì thôi. Trong khối if: không thêm tên toàn cục.
if (PTY) {
  const doiMauTerm = luon => {
    const m = mauTerm(),
      k = JSON.stringify(m);
    Object.values(XT).forEach(x => {
      if (!luon && x.mau === k) return;
      x.mau = k;
      x.term.options.theme = m;
    });
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => doiMauTerm(true));
  addEventListener('jig-theme', () => doiMauTerm());
  if (typeof MutationObserver === 'function')
    new MutationObserver(() => doiMauTerm()).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
}
// FR-125: đổi font hay cỡ chữ terminal tại chỗ, như đổi theme: không nạp lại, chỉ fit lại cỡ.
if (PTY && typeof gdNghe === 'function')
  gdNghe(k =>
    Object.values(XT).forEach(x => {
      const c = chuTerm(k);
      if (x.term.options.fontFamily === c.fontFamily && x.term.options.fontSize === c.fontSize) return;
      Object.assign(x.term.options, c);
      try {
        x.fit.fit();
      } catch (e) {}
    }),
  );
// Ghi ảnh lên Host rồi dán đường dẫn vào terminal đang chọn của Host đó (AC-108). Đường ttyd: ảnh tới từ khung ttyd qua postMessage; đường pty: từ xterm của trang.
const danAnh = async (h, loai, anh) => {
  bao('Pasting image into ' + h + '…');
  try {
    const r = await (
      await fetch('/ssh/dan-anh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Fa-Host': h, 'X-Fa-Loai': String(loai || '') },
        body: anh,
      })
    ).json();
    if (r.loi) return bao(r.loi, true);
    bao('Image pasted as ' + r.duong + '. Jig deletes it from the Host after a day.');
    setTimeout(() => {
      if ($('#bao').textContent.startsWith('Image pasted')) bao('');
    }, 6000);
  } catch (x) {
    bao('Could not paste the image.', true);
  }
};

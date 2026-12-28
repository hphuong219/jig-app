// Bộ gõ trong WKWebView cho xterm. Chrome không cần: nó không có các nhánh dưới đây.
// Hai cách dùng, chung một logic (AC-133): app tiêm tệp này vào mọi frame, và ở khung ttyd nó tự gắn vào terminal duy nhất (`window.term`).
// Trang SSH ở đường pty (ADR-1) tự nạp tệp này từ cầu và gọi JigIme.gan(term) cho từng Terminal; bản app tiêm vào sau đó thấy JigIme thì thôi.
(function () {
  if (window.JigIme) return;
  const M = new Map(); // ô nhập ẩn của từng Terminal -> trạng thái của nó
  let ttyd = null; // khung ttyd: một terminal, tìm lại mỗi lần vì ttyd dựng xterm sau khi trang nạp
  const tao = (layTerm) => ({ term: layTerm, truoc: '', soan: '', xtermGui: '' });
  const motKhung = () => document.querySelector('.xterm-helper-textarea');
  // Trạng thái của ô nhận sự kiện; null là sự kiện không phải của terminal nào.
  const cua = (o) => {
    if (M.size) return M.get(o) || null;
    const t = motKhung();
    if (!t || o !== t) return null;
    if (!ttyd) ttyd = tao(() => window.term);
    return ttyd;
  };

  // Chữ đã gửi thành chữ mới: lùi tới chỗ khác nhau rồi gõ phần còn lại.
  const doi = (term, cu, moi) => {
    const a = [...cu], b = [...moi];
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    if (a.length > i || b.length > i) term.input('\x7f'.repeat(a.length - i) + b.slice(i).join(''), true);
  };

  // Terminal cuộn qua tmux nên xterm không có lịch sử riêng, thanh cuộn của nó chỉ là một rãnh trống.
  document.head?.append(Object.assign(document.createElement('style'), { textContent: '.xterm-viewport::-webkit-scrollbar{display:none}' }));

  // iframe.focus() chỉ tới BODY của khung ttyd. Khi đó phím không vào xterm và WebKit tắt luôn input context. Trang nhiều Terminal tự trao focus.
  addEventListener('focus', () => { if (M.size) return; const t = motKhung(); if (t && document.activeElement !== t) t.focus(); });

  addEventListener('keydown', (e) => {
    const s = cua(e.target);
    if (!s) { if (!M.size && e.target === document.body) { const t = motKhung(); if (t) t.focus(); } return; }
    const t = e.target, term = s.term();
    s.xtermGui = '';
    // Phím 229 là phím bộ gõ đã xử lý xong: trong WKWebView chữ của nó tới trước keydown này. Cho xterm thấy thì nó gửi lại.
    if (e.keyCode === 229) { e.stopImmediatePropagation(); return; }
    if (e.isComposing) return;
    // Shift+Enter xuống dòng mà không gửi lệnh: gửi ESC + Enter như VS Code sau /terminal-setup của Claude Code. xterm tự gửi Enter trần.
    if (e.key === 'Enter' && e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && term) {
      e.preventDefault(); e.stopImmediatePropagation(); term.input('\x1b\r', true); return;
    }
    // Terminal đã đổi dòng mà ô nhập ẩn không đổi theo: bộ gõ sẽ sửa trên ngữ cảnh cũ.
    const phu = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key);
    if (!phu && (e.key.length > 1 || e.ctrlKey)) t.value = '';
  }, true);

  // Có keypress thì xterm đã gửi chữ của phím này, nhưng chỉ một chữ: charCode là chữ đầu. Bộ gõ ngoài (EVKey, OpenKey…) phát một phím
  // mang cả đoạn, vd lùi 2 rồi "ệt", nên input đi kèm còn phần sau phải tự gửi. Nhớ đúng chữ xterm đã gửi, chỉ cho phím này: phím sau xoá.
  addEventListener('keypress', (e) => {
    const s = cua(e.target);
    if (!s) return;
    // Không đọc được mã chữ thì coi như xterm đã gửi trọn chữ của phím này, như trước.
    const c = e.charCode || e.which || e.keyCode, k = c ? String.fromCharCode(c) : true;
    s.xtermGui = k; setTimeout(() => { if (s.xtermGui === k) s.xtermGui = ''; });
  }, true);

  addEventListener('beforeinput', (e) => { const s = cua(e.target); if (s) s.truoc = e.target.value; }, true);

  // Telex giữ cả từ làm chữ tạm từ lúc gõ chữ hoa. xterm chỉ gửi khi từ kết thúc, và gửi hai lần nếu bấm Cmd giữa chừng.
  // Đẩy thẳng ra terminal để chữ hiện ngay. Xoá hay đổi dấu thì lùi rồi gõ lại như nhánh thay chữ dưới đây.
  for (const loai of ['compositionstart', 'compositionupdate', 'compositionend']) addEventListener(loai, (e) => {
    const s = cua(e.target), term = s && s.term();
    if (!term) return;
    e.stopImmediatePropagation();
    if (loai === 'compositionstart') { s.soan = ''; return; }
    doi(term, s.soan, e.data);
    s.soan = loai === 'compositionend' ? '' : e.data;
  }, true);

  // Telex của macOS có lúc sửa chữ đã gõ bằng cách thay đoạn cuối, xterm chỉ nhận insertText nên chữ mất âm thầm.
  addEventListener('input', (e) => {
    const s = cua(e.target), term = s && s.term();
    if (!term) return;
    const t = e.target;
    // xterm bỏ qua insertText khi đang có phím giữ, kể cả Shift. Chữ tới trước keydown nên không biết trước được: luôn tự gửi.
    if (e.inputType === 'insertText' && e.data && !e.isComposing) {
      // Chữ khác chữ keypress thì không phải của phím đó: gửi cả.
      const da = s.xtermGui === true ? e.data : s.xtermGui && e.data.startsWith(s.xtermGui) ? s.xtermGui : '';
      s.xtermGui = '';
      if (da === e.data) return;
      e.stopImmediatePropagation();
      term.input(e.data.slice(da.length), true);
      return;
    }
    if (!['insertReplacementText', 'deleteContentBackward'].includes(e.inputType)) return;
    doi(term, s.truoc, t.value);
  }, true);

  // Gắn bộ gõ cho một Terminal của xterm.js đã open(). Mỗi Terminal giữ trạng thái riêng; trình nghe vẫn ở pha capture của cửa sổ như trên.
  window.JigIme = {
    gan(term) {
      const o = term.textarea;
      if (!o) return { dispose() {} };
      M.set(o, tao(() => term));
      return { dispose() { M.delete(o); } };
    },
  };
})();

// Chuột trong terminal: chọn chữ khi chương trình giữ cả chuột (Claude Code), và mở link bằng ⌘+bấm hay Ctrl+bấm. Hai trang SSH gọi JigChuot.gan(term, { mo }).
// tmux chuyển chế độ chuột của chương trình ra tới xterm: shell, vim, htop là 'drag' (kéo đi vào tmux như cũ, AC-85), chương trình nghe mọi chuyển động (Claude Code) là 'any'.
// Chỉ ở 'any' thì kéo, bấm đúp, bấm ba lần là chọn chữ của xterm rồi ⌘C chép; bấm thường và cuộn vẫn tới chương trình. Trước đó kéo đi thẳng vào chương trình, và giữ Option cũng
// không được: mỗi báo cáo di chuột bị xterm coi là phím gõ nên xoá vùng chọn ngay khi chuột nhúc nhích.
(function () {
  if (window.JigChuot) return;
  const URL_ = /https?:\/\/[^\s<>"'`{}|\\^\u2500-\u259f\u3000-\u303f]+/gi, TIEP = /^[^\s<>"'`{}|\\^\u2500-\u259f\u3000-\u303f]+/;
  const NGUONG = 4; // px: chưa đi quá thì là bấm, không phải kéo

  // Ô của một dòng: chữ và cột. Chữ hai ô (CJK, emoji) chiếm một phần tử, ô nối sau nó bỏ qua.
  const oDong = (term, y) => {
    const d = term.buffer.active.getLine(y), ra = [];
    if (!d) return ra;
    for (let x = 0; x < term.cols; x++) { const c = d.getCell(x); if (c && c.getWidth() !== 0) ra.push({ c: c.getChars() || ' ', x, y }); }
    while (ra.length && ra[ra.length - 1].c === ' ') ra.pop();
    return ra;
  };
  // Bỏ dấu câu dính cuối link; ngoặc đóng chỉ giữ khi trong link có ngoặc mở tương ứng.
  const gon = (s) => {
    for (;;) {
      const c = s[s.length - 1];
      if (/[.,;:!?*…]/.test(c)) s = s.slice(0, -1);
      else if ((c === ')' && s.split('(').length < s.split(')').length) || (c === ']' && s.split('[').length < s.split(']').length)) s = s.slice(0, -1);
      else return s;
    }
  };
  // Link có mặt ở dòng y: [{ url, o: [ô…] }]. Link dài bị chương trình tự cắt xuống dòng: link chạm mép phải và dòng sau mở đầu bằng một đoạn giống phần còn lại của link thì nối.
  const linkDong = (term, y) => {
    const ra = [];
    let dau = y;
    for (let i = 0; i < 8 && dau > 0 && (oDong(term, dau - 1).pop() || { x: 0 }).x >= term.cols - 9; i++) dau--;
    for (let r = dau; r <= y; r++) {
      const o = oDong(term, r), s = o.map((k) => k.c).join('');
      const vt = []; o.forEach((k, i) => { for (let j = 0; j < k.c.length; j++) vt.push(i); }); // vị trí trong chuỗi → ô
      for (const m of s.matchAll(URL_)) {
        let url = m[0], os = o.slice(vt[m.index], vt[m.index + url.length - 1] + 1), sau = r;
        while (m.index + m[0].length === s.length && os[os.length - 1].x >= term.cols - 9 && sau - r < 8) {
          const k = oDong(term, sau + 1); let i = 0;
          while (i < k.length && k[i].c === ' ' && i <= 6) i++;
          const t = TIEP.exec(k.slice(i).map((q) => q.c).join(''));
          const noi = term.buffer.active.getLine(sau + 1);
          if (!t || !((noi && noi.isWrapped) || /[/?=&%#_~+\d-]/.test(t[0].replace(/[.,;:!?)\]]+$/, '')) || t[0].length >= 20) || /^https?:/i.test(t[0]) || /^[-*•]$/.test(t[0])) break;
          const them = k.slice(i, i + [...t[0]].length);
          url += t[0]; os = os.concat(them); sau++;
          if (i + them.length < k.length || them[them.length - 1].x < term.cols - 9) break;
        }
        const g = gon(url); os = os.slice(0, os.length - (url.length - g.length));
        if (/^https?:\/\/[^/]/i.test(g) && os.some((k) => k.y === y)) ra.push({ url: g, o: os });
      }
    }
    return ra;
  };

  window.JigChuot = {
    linkDong,
    gan(term, { mo }) {
      const el = term.element, D = el && el.ownerDocument;
      if (!el || !D) return { dispose() {} };
      const mac = /Mac/.test(navigator.platform || ''), NHAC = mac ? '⌘+click or Ctrl+click to open' : 'Ctrl+click to open';
      const cua = new WeakSet(); // sự kiện do chính tệp này phát lại
      let giu = null, luc = 0, osc = '';
      const tat = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
      const tatCa = () => term.modes.mouseTrackingMode === 'any';
      const linkTai = (e) => {
        if (osc) return osc;
        const m = el.querySelector('.xterm-screen'), r = m && m.getBoundingClientRect();
        if (!r || !r.width) return '';
        const x = Math.floor((e.clientX - r.left) / (r.width / term.cols)), y = Math.floor((e.clientY - r.top) / (r.height / term.rows)) + term.buffer.active.viewportY;
        const k = linkDong(term, y).find((l) => l.o.some((q) => q.y === y && (q.x === x || (q.x === x - 1 && q.c.codePointAt(0) > 0x10ff))));
        return k ? k.url : '';
      };
      const phat = (loai, e, them) => {
        const n = new MouseEvent(loai, { bubbles: true, cancelable: true, composed: true, view: D.defaultView, detail: 1, button: 0, buttons: loai === 'mouseup' ? 0 : 1, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, ...them });
        cua.add(n); (el.contains(e.target) ? e.target : el).dispatchEvent(n);
      };
      // Phím mà xterm hiểu là «ép chọn chữ dù chương trình giữ chuột»: Option trên Mac, Shift ở nơi khác
      const chon = (e, lan) => phat('mousedown', e, { detail: lan, ...(mac ? { altKey: true } : { shiftKey: true }) });
      const thoi = () => { giu = null; D.removeEventListener('mousemove', keo, true); D.removeEventListener('mouseup', tha, true); };
      const keo = (e) => {
        if (!giu || !(e.buttons & 1)) { thoi(); return; }
        if (Math.hypot(e.clientX - giu.clientX, e.clientY - giu.clientY) < NGUONG) return;
        const d = giu; thoi(); chon(d, 1); // xterm nghe tiếp mousemove, mouseup thật ở document
      };
      // Không kéo: trả cú bấm cho chương trình như chưa có gì
      const tha = (e) => { const d = giu; thoi(); if (d) { term.clearSelection(); phat('mousedown', d); phat('mouseup', e); } };
      const moLink = (e) => { const u = linkTai(e); if (!u) return false; tat(e); if (Date.now() - luc > 600) { luc = Date.now(); mo(u); } return true; };
      const xuong = (e) => {
        if (cua.has(e)) return;
        if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.button === 0 || (mac && e.ctrlKey)) && moLink(e)) return;
        if (e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !tatCa()) return;
        tat(e); thoi(); term.focus();
        if (e.detail >= 2) { chon(e, Math.min(3, e.detail)); return; }
        giu = e; D.addEventListener('mousemove', keo, true); D.addEventListener('mouseup', tha, true);
      };
      // Đang có vùng chọn thì không báo di chuột cho chương trình: báo là mất vùng chọn trước khi kịp ⌘C
      const re = (e) => { if (!e.buttons && !cua.has(e) && tatCa() && term.hasSelection()) e.stopImmediatePropagation(); };
      // Ctrl+bấm trên Mac cũng là bấm phải: vừa mở link thì không bật menu
      const phai = (e) => { if (Date.now() - luc < 600) tat(e); else if (mac && e.ctrlKey) moLink(e); };
      // WebKit chỉ bật menu Copy (⌘C) khi trang có vùng chọn của trình duyệt, hoặc trang nhận beforecopy. Vùng chọn của xterm không phải của trình duyệt nên phải nhận.
      const truocChep = (e) => { if (term.hasSelection()) e.preventDefault(); };
      el.addEventListener('mousedown', xuong, true); el.addEventListener('mousemove', re, true); el.addEventListener('contextmenu', phai, true); el.addEventListener('beforecopy', truocChep);
      const nhac = (bat) => { if (bat) el.title = NHAC; else el.removeAttribute('title'); };
      const pr = term.registerLinkProvider({ provideLinks(y, tra) {
        tra(linkDong(term, y - 1).map((l) => ({
          text: l.url, range: { start: { x: l.o[0].x + 1, y: l.o[0].y + 1 }, end: { x: l.o[l.o.length - 1].x + 1, y: l.o[l.o.length - 1].y + 1 } }, decorations: { pointerCursor: true, underline: true },
          activate() {}, hover() { nhac(true); }, leave() { nhac(false); },
        })));
      } });
      // Link OSC 8 (chữ hiện khác địa chỉ): xterm biết địa chỉ, cùng cách bấm, chỉ http và https
      term.options.linkHandler = { activate() {}, hover(e, u) { osc = /^https?:\/\//i.test(u) ? u : ''; nhac(!!osc); }, leave() { osc = ''; nhac(false); } };
      return { dispose() { thoi(); pr.dispose(); el.removeEventListener('mousedown', xuong, true); el.removeEventListener('mousemove', re, true); el.removeEventListener('contextmenu', phai, true); el.removeEventListener('beforecopy', truocChep); } };
    },
  };
})();

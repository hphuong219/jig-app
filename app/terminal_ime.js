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

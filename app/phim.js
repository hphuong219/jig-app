// Phím của Jig: app nạp vào mọi frame, kể cả terminal khác origin. Bắt ở pha capture để xterm và máy xa không nhận, rồi báo lên shell.html.
(function () {
  // ttyd gọi focus() khi terminal nối xong, kể cả ở khung đang ẩn, và trên Chrome việc đó cướp phím của Host đang hiện; inert của iframe không chặn được.
  // Khung con chỉ nhận focus khi trang cha đã trao. Sự kiện focus vẫn tới khi app không active, còn hasFocus() lúc đó luôn false nên một mình nó không đủ.
  let trao = false;
  if (window.top !== window) {
    addEventListener('focus', () => { trao = true; }, true);
    // xterm gọi focus() ngay trong mousedown, trước khi khung nhận focus. Cú bấm thật vào khung cũng là trao.
    addEventListener('mousedown', (e) => { if (e.isTrusted) trao = true; }, true);
    addEventListener('blur', (e) => { if (e.target === window) trao = false; }, true);
    const goc = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function (...a) { if (trao || document.hasFocus() || !this.classList.contains('xterm-helper-textarea')) return goc.apply(this, a); };
  }
  const APP = new Set(['cmd+shift+p', 'cmd+o', 'cmd+b', 'cmd+j', 'cmd+1', 'cmd+2', 'cmd+3', 'cmd+4', 'cmd+5', 'cmd+6', 'cmd+w', 'cmd+shift+e', 'ctrl+tab', 'ctrl+shift+tab', 'cmd+p', 'cmd+shift+f', 'cmd+shift+r', 'cmd+alt+c', 'cmd+shift+l', 'cmd+t', 'cmd+shift+bracketleft', 'cmd+shift+bracketright', 'cmd+shift+v', 'cmd+shift+n', 'cmd+shift+a', 'cmd+comma', 'cmd+slash', 'cmd+alt+arrowright', 'cmd+alt+arrowleft']);
  const BO_TRO = ['Meta', 'Control', 'Shift', 'Alt', 'CapsLock'];
  const ten = (e) => {
    const k = e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.code.startsWith('Digit') ? e.code.slice(5) : e.code.toLowerCase();
    return [e.metaKey && 'cmd', e.ctrlKey && 'ctrl', e.altKey && 'alt', e.shiftKey && 'shift', k].filter(Boolean).join('+');
  };
  const bao = (e, k) => { e.preventDefault(); e.stopImmediatePropagation(); window.top.postMessage({ jig: 'phim', k }, '*'); };
  const trongTep = (e) => !!(e.target && e.target.closest && e.target.closest('.cm-editor'));
  let cho = 0;
  addEventListener('keydown', (e) => {
    if (e.isComposing || BO_TRO.includes(e.key)) return;
    const k = ten(e);
    if (cho) {
      const con = Date.now() - cho < 1500; cho = 0;
      if (con && k === 'cmd+s') return bao(e, 'cmd+k cmd+s');
    }
    // Cmd+C trong terminal: chữ chọn bằng Option+kéo là của xterm, để menu Copy chép như cũ. Kéo thường là tmux chọn, xterm không có gì để chép.
    if (k === 'cmd+c' && e.target && e.target.classList && e.target.classList.contains('xterm-helper-textarea')) {
      if (window.term && window.term.hasSelection && window.term.hasSelection()) return;
      return bao(e, k);
    }
    if (k === 'cmd+k') { e.preventDefault(); e.stopImmediatePropagation(); cho = Date.now(); return; }
    // Cmd+S trong Tab tệp để CodeMirror lưu. Ở chỗ khác, nhất là terminal khác origin, không báo lên thì Tab tệp không lưu được.
    // Giữ ⌘T, ⌘⇧N: phím tự lặp không mở thêm terminal, cửa sổ; một lần bấm là một
    if (e.repeat && (k === 'cmd+t' || k === 'cmd+shift+n')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (APP.has(k) || (k === 'ctrl+g' && trongTep(e)) || (k === 'cmd+s' && !trongTep(e))) bao(e, k);
  }, true);
  // Trang terminal: Panel thu lại lúc con trỏ xterm ở đáy thì ô nhập ẩn nằm ngoài khung, trình duyệt cuộn body để lộ nó rồi không trả về, terminal trôi khỏi khung. Trang này khác origin nên chỉ script tiêm mới chặn được.
  const giuKhung = () => { if (document.getElementById('terminal-container')) document.head.append(Object.assign(document.createElement('style'), { textContent: 'body{overflow:clip!important}' })); };
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') addEventListener('DOMContentLoaded', giuKhung); else giuKhung(); }
  // Dán ảnh vào terminal: clipboard chỉ có ảnh (ảnh chụp màn hình) thì gửi ảnh lên trang SSH, Jig ghi lên Host rồi dán đường dẫn.
  // Có chữ thì để xterm dán chữ như cũ. Chỉ gửi cho trang cha đã nhúng khung này.
  addEventListener('paste', (e) => {
    const o = e.target, d = e.clipboardData;
    // Trang SSH ở đường pty (ADR-1) có xterm ngay trong tài liệu và tự gửi ảnh lên cầu (AC-108): không chặn, không postMessage.
    if (!o || !o.classList || !o.classList.contains('xterm-helper-textarea') || !d || !d.items || window.parent === window || window.JIG_TERM === 'pty') return;
    if (Array.from(d.types || []).includes('text/plain') && d.getData('text/plain')) return;
    const muc = Array.from({ length: d.items.length }, (_, i) => d.items[i]).find((i) => i && i.kind === 'file' && /^image\//.test(i.type));
    const anh = muc && muc.getAsFile();
    if (!anh) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const cha = ((typeof location !== 'undefined' && location.ancestorOrigins) || [])[0] || '*';
    anh.arrayBuffer().then((b) => window.parent.postMessage({ jig: 'dan-anh', loai: anh.type, anh: b }, cha, [b]));
  }, true);
  // Trang xem trước giành phím thì app dừng trang đó rồi trả phím lại đây. iframe.focus() từ trang cha không lấy lại được, chỉ chính khung bị mất mới gọi focus() được.
  let cuoi = null;
  addEventListener('focusin', (e) => { cuoi = e.target; }, true);
  addEventListener('blur', () => window.top.postMessage({ jig: 'roi' }, '*'));
  addEventListener('message', (e) => { if (e.source === window.top && e.data && e.data.jig === 'lay-phim' && cuoi) { trao = true; cuoi.focus(); } });
})();

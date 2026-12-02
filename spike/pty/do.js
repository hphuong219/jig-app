// Bộ đo chèn vào trang (trang spike hoặc trang ttyd để so). Chỉ dùng API công khai của xterm.js: input, onData, onWriteParsed, buffer.
// Driver gọi: D.echo(term, n), D.cat(term, cmd), D.text(term), D.waitText(term, s, ms), D.imeSynthetic(term).
(function () {
  'use strict';
  const now = () => performance.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const parsed = (term) => new Promise((r) => { const d = term.onWriteParsed(() => { d.dispose(); r(); }); });
  const stats = (a) => {
    const s = [...a].sort((x, y) => x - y), p = (k) => s[Math.min(s.length - 1, Math.floor(k * s.length))];
    return { n: s.length, min: +s[0].toFixed(2), p50: +p(0.5).toFixed(2), p95: +p(0.95).toFixed(2), max: +s[s.length - 1].toFixed(2) };
  };
  const lines = (term, from, to) => {
    const b = term.buffer.active, out = [];
    for (let y = Math.max(0, from); y < Math.min(b.length, to); y++) { const l = b.getLine(y); if (l) out.push(l.translateToString(true)); }
    return out;
  };
  const D = (window.D = {});
  D.text = (term) => lines(term, 0, term.buffer.active.length).join('\n');
  D.view = (term) => { const b = term.buffer.active; return lines(term, b.viewportY, b.viewportY + term.rows).join('\n'); };
  D.waitText = async (term, s, ms = 10000) => {
    const t0 = now();
    while (now() - t0 < ms) {
      if (D.view(term).includes(s)) return +(now() - t0).toFixed(1);
      await Promise.race([parsed(term), sleep(50)]);
    }
    return -1;
  };
  // Phím → chữ vọng lại. term.input đi đúng đường onData như khi gõ; mốc 1 là lúc xterm parse xong byte vọng, mốc 2 là khung vẽ kế tiếp.
  D.echo = async (term, n = 50) => {
    const parse = [], paint = [];
    await sleep(200);
    for (let i = 0; i < n; i++) {
      const t0 = now();
      const p = parsed(term);
      term.input('x', true);
      await p;
      parse.push(now() - t0);
      await frame();
      paint.push(now() - t0);
      const back = parsed(term);
      term.input('\x7f', true);
      await Promise.race([back, sleep(500)]);
      await sleep(15);
    }
    return { parse: stats(parse), paint: stats(paint) };
  };
  // Phím thật từ trình duyệt/WKWebView: driver gửi phím, mốc đầu là keydown ở trang.
  D.keyProbe = (term) => {
    const r = (D.keys = []);
    let t0 = 0;
    addEventListener('keydown', () => { t0 = now(); }, true);
    term.onWriteParsed(() => { if (t0) { r.push(now() - t0); t0 = 0; } });
    return true;
  };
  D.keyStats = () => (D.keys && D.keys.length ? stats(D.keys) : null);
  // Lệnh in nhiều rồi in dấu kết thúc. DO''NE để dòng lệnh vọng lại không trùng dấu.
  D.cat = async (term, cmd, ms = 120000) => {
    const id = Math.random().toString(36).slice(2, 8);
    await sleep(200);
    const t0 = now();
    term.input(`${cmd}; echo DO''NE${id}\r`, true);
    const w = await D.waitText(term, 'DONE' + id, ms);
    return { ms: w < 0 ? -1 : +(now() - t0).toFixed(0) };
  };
  // Bộ gõ giả: phát đúng chuỗi sự kiện WebKit phát khi gõ Telex "vieejt" trong một composition, rồi nhánh insertReplacementText.
  D.imeSynthetic = async (term) => {
    const ta = term.textarea, got = [];
    const d = term.onData((x) => got.push(x));
    ta.focus();
    const steps = ['v', 'vi', 'vie', 'viê', 'viêt', 'việt'];
    const base = ta.value;
    ta.dispatchEvent(new CompositionEvent('compositionstart', { data: '' }));
    for (const s of steps) {
      ta.value = base + s;
      ta.dispatchEvent(new CompositionEvent('compositionupdate', { data: s }));
      ta.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', data: s, isComposing: true }));
    }
    ta.dispatchEvent(new CompositionEvent('compositionend', { data: 'việt' }));
    await sleep(100);
    const composition = got.splice(0);
    // Nhánh macOS sửa chữ đã gửi: gõ "viet" thường rồi bộ gõ thay "viet" bằng "việt".
    for (const c of 'viet') {
      ta.value += c;
      ta.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: c }));
    }
    await sleep(50);
    const typed = got.splice(0);
    ta.value = ta.value.slice(0, -4) + 'việt';
    ta.dispatchEvent(new InputEvent('input', { inputType: 'insertReplacementText', data: null }));
    await sleep(100);
    const replaced = got.splice(0);
    d.dispose();
    term.input('\x15', true); // Ctrl+U xoá dòng đã gõ
    return { composition, typed, replaced };
  };
  // Chụp chuỗi onData trong lúc driver gõ bằng IME thật (CDP Input.imeSetComposition).
  D.dataTap = (term) => { const got = (D.tap = []); D.tapOff = term.onData((x) => got.push(x)); return true; };
})();

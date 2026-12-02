// Spike: nhiều xterm.js trong CÙNG một tài liệu, mỗi cái một WebSocket tới server.py. Không iframe, không ttyd.
// ?t=tmux:0,tmux:1 (mặc định) · raw · long:<byte>. Đo bằng do.js (driver chèn vào), trang này chỉ nối dây.
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  const specs = (q.get('t') || 'tmux:0,tmux:1').split(',');
  const enc = new TextEncoder();
  const HI = 1 << 20; // quá 1 MB chưa vẽ thì bảo server ngừng đọc PTY, xuống 128 KB thì đọc tiếp
  const ctl = (t, o) => { if (t.ws.readyState === 1) t.ws.send(JSON.stringify(o)); };
  const S = (window.S = { terms: [] });

  const open = (spec) => {
    const [m, a] = spec.split(':');
    const box = document.createElement('div');
    box.className = 'pane';
    document.getElementById('panes').append(box);
    const term = new Terminal({ fontFamily: 'Menlo, monospace', fontSize: 13, scrollback: m === 'raw' ? 1000 : 0,
      macOptionClickForcesSelection: true, altClickMovesCursor: false, minimumContrastRatio: 4.5 });
    const fit = new FitAddon.FitAddon();
    term.loadAddon(fit);
    term.open(box);
    fit.fit();
    const arg = m === 'long' ? `n=${a || 10000}` : `w=${a || 0}`;
    const ws = new WebSocket(`ws://${location.host}/ws?m=${m}&${arg}&c=${term.cols}&r=${term.rows}`);
    ws.binaryType = 'arraybuffer';
    const t = { spec, term, fit, ws, box, rx: 0, pending: 0, paused: false, closed: false, error: null };
    t.opened = new Promise((ok) => { ws.onopen = () => ok(true); ws.onerror = () => { t.error = 'ws error'; ok(false); }; });
    ws.onmessage = (e) => {
      if (typeof e.data === 'string') return;
      const b = new Uint8Array(e.data);
      t.rx += b.length;
      t.pending += b.length;
      if (t.onrx) t.onrx(b.length);
      term.write(b, () => {
        t.pending -= b.length;
        if (t.paused && t.pending < HI / 8) { t.paused = false; ctl(t, { t: 'g' }); }
      });
      if (!t.paused && t.pending > HI) { t.paused = true; ctl(t, { t: 'p' }); }
    };
    ws.onclose = () => { t.closed = true; };
    term.onData((d) => { if (ws.readyState === 1) ws.send(enc.encode(d)); });
    term.onBinary((d) => { if (ws.readyState === 1) ws.send(Uint8Array.from(d, (c) => c.charCodeAt(0))); });
    term.onResize(({ cols, rows }) => ctl(t, { t: 'r', c: cols, r: rows }));
    new ResizeObserver(() => fit.fit()).observe(box);
    return t;
  };

  S.terms = specs.map(open);
  S.ready = Promise.all(S.terms.map((t) => t.opened));
})();

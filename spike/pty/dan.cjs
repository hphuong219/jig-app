// Thử riêng (PRD mục 9): dán 10 000 byte vào zsh trần qua xterm.js trên Chrome của Mac (CDP 9222), chờ tới 30 s, in cuối bộ đệm. Cần server.py ở :8341.
const path = require('path');
const { chromium } = require(path.join(process.env.HOME, 'cfm-bmv/bug-sheet/node_modules/playwright-core'));
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  try {
    await p.goto('http://127.0.0.1:8341/?t=raw');
    await p.waitForFunction(() => window.S && window.S.ready);
    await p.evaluate(() => S.ready);
    await p.waitForTimeout(800);
    const r = await p.evaluate(async () => {
      const t = S.terms[0].term, sent = [];
      const d = t.onData((x) => sent.push(x.length));
      t.input("printf %s '" + 'a'.repeat(10000) + "' | wc -c | sed 's/^ */LEN=/'\r", true);
      d.dispose();
      const t0 = performance.now();
      const all = () => { const bf = t.buffer.active, o = []; for (let y = 0; y < bf.length; y++) o.push(bf.getLine(y).translateToString(true)); return o.join('\n'); };
      while (performance.now() - t0 < 30000 && !/LEN=\d+/.test(all())) await new Promise((r) => setTimeout(r, 200));
      const m = all().match(/LEN=(\d+)/);
      return { sent, ms: Math.round(performance.now() - t0), len: m ? +m[1] : null, rx: S.terms[0].rx, tail: all().trim().slice(-200) };
    });
    console.log(JSON.stringify(r));
  } finally { await p.close(); await ctx.close(); }
  process.exit(0);
})();

// Driver đo spike trên Mac: node run.cjs wk|chrome. Cần server.py ở :8341, ttyd so sánh ở :8342 (chay.sh dựng sẵn).
// wk: bộ lái ./wk (WKWebView thật, dựng từ wk.swift). chrome: Chrome của Mac qua CDP http://127.0.0.1:9222, mở context riêng rồi đóng.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const B = process.argv[2] || 'wk';
const DIR = process.env.SPIKE_DIR || '/tmp/jigS';
const BASE = 'http://127.0.0.1:8341';
const TTYD = 'http://127.0.0.1:8342';
const TTYD_LONG = 'http://127.0.0.1:8343';
const DO = fs.readFileSync(path.join(__dirname, 'do.js'), 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wkDriver() {
  const p = spawn(path.join(DIR, 'wk'), [], { stdio: ['pipe', 'pipe', 'inherit'] });
  let id = 0, buf = '';
  const wait = new Map();
  let ready;
  const san = new Promise((r) => { ready = r; });
  p.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i); buf = buf.slice(i + 1);
      let o; try { o = JSON.parse(l); } catch { continue; }
      if (o.san) ready();
      if (o.id !== undefined && wait.has(o.id)) { wait.get(o.id)(o); wait.delete(o.id); }
    }
  });
  await san;
  const send = (o) => new Promise((r) => { o.id = ++id; wait.set(o.id, r); p.stdin.write(JSON.stringify(o) + '\n'); });
  return {
    go: (u) => send({ di: u }),
    ev: async (js) => { const o = await send({ js }); if (o.loi) throw new Error(o.loi); return o.kq; },
    keys: (s) => send({ phim: s }),
    mod: (k, m) => send({ to: k, mod: m }),
    ime: null,
    close: async () => { p.stdin.end(); await sleep(300); p.kill(); },
  };
}

async function chromeDriver() {
  const { chromium } = require(process.env.PW || path.join(process.env.HOME, 'cfm-bmv/bug-sheet/node_modules/playwright-core'));
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  return {
    go: (u) => page.goto(u),
    ev: (js) => page.evaluate(`(async () => { ${js} })()`),
    keys: async (s) => { for (const c of s) await page.keyboard.press(c === '\n' ? 'Enter' : c); },
    mod: (k, m) => page.keyboard.press([...m.map((x) => ({ cmd: 'Meta', ctrl: 'Control', shift: 'Shift', alt: 'Alt' })[x]), k].join('+')),
    ime: async (steps, commit) => {
      for (const s of steps) await cdp.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length });
      await cdp.send('Input.insertText', { text: commit });
    },
    close: async () => { await page.close(); await ctx.close(); await browser.close(); },
  };
}

async function untilTrue(d, js, ms = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { try { if (await d.ev(js)) return true; } catch { /* trang chưa nạp */ } await sleep(200); }
  return false;
}

async function spikePage(d, q) {
  // WKWebView: go() trả về trước khi trang mới nạp. Chờ đúng trang mới, không thì do.js chèn vào trang cũ rồi mất.
  await d.go(BASE + '/?t=' + q);
  if (!(await untilTrue(d, `return !!(window.S && window.S.ready) && location.search === ${JSON.stringify('?t=' + q)} && !window.D`))) throw new Error('trang spike không nạp');
  const ok = await d.ev('return await S.ready');
  await d.ev(DO);
  return ok;
}

(async () => {
  const d = B === 'chrome' ? await chromeDriver() : await wkDriver();
  const r = { browser: B, at: new Date().toISOString() };
  const T = (i) => `S.terms[${i}].term`;
  try {
    // 1. Hai terminal cùng lúc, hai cửa sổ tmux khác nhau, WebSocket qua CSP connect-src 'self'
    r.ws_open = await spikePage(d, 'tmux:0,tmux:1');
    await sleep(1500);
    r.two = await d.ev(`return S.terms.map(t => ({ cols: t.term.cols, rows: t.term.rows, a: D.view(t.term).includes('WIN-A'), b: D.view(t.term).includes('WIN-B') }))`);
    r.two_text = await d.ev(`return S.terms.map(t => D.view(t.term).trim().slice(0, 120))`);
    // 2. Độ trễ phím → vọng, qua tmux
    r.echo_tmux = await d.ev(`return await D.echo(${T(0)}, 50)`);
    // 3. Phím thật của trình duyệt/WKWebView → vọng
    await d.ev(`D.keyProbe(${T(0)}); ${T(0)}.focus(); return true`);
    for (let i = 0; i < 20; i++) { await d.keys('x'); await sleep(120); }
    r.key_real_tmux = await d.ev('return D.keyStats()');
    await d.ev(`${T(0)}.input('\\x15', true); return true`);
    // 4. Phím của app bắt ở pha capture trong cùng tài liệu: xterm không nhận Cmd+T
    await d.ev(`window.capt = 0; addEventListener('keydown', e => { if (e.metaKey && e.key.toLowerCase() === 't') { e.preventDefault(); e.stopImmediatePropagation(); capt++; } }, true); D.dataTap(${T(0)}); ${T(0)}.focus(); return true`);
    await d.mod('t', ['cmd']);
    await sleep(300);
    r.app_key = await d.ev('D.tapOff.dispose(); return { captured: capt, xterm_sent: D.tap }');
    // 5. Bộ gõ: chuỗi sự kiện giả của Telex, và (Chrome) IME thật qua CDP
    r.ime_synthetic = await d.ev(`return await D.imeSynthetic(${T(1)})`);
    if (d.ime) {
      await d.ev(`D.dataTap(${T(1)}); ${T(1)}.focus(); return true`);
      await d.ime(['v', 'vi', 'vie', 'viê', 'viêt', 'việt'], 'việt');
      await sleep(300);
      r.ime_cdp = await d.ev(`D.tapOff.dispose(); ${T(1)}.input('\\x15', true); return D.tap`);
    }
    // 6. cat 5 MB qua tmux
    const rx0 = await d.ev('return S.terms[0].rx');
    r.cat_tmux = await d.ev(`return await D.cat(${T(0)}, 'cat ${DIR}/5mb.txt')`);
    r.cat_tmux.ws_bytes = (await d.ev('return S.terms[0].rx')) - rx0;
    // 7. Đổi cỡ: khung phải thu còn 400 px, stty size trong pane phải khớp cols/rows của xterm
    await d.ev(`S.terms[1].box.style.flex = '0 0 400px'; return true`);
    await sleep(800);
    await d.ev(`${T(1)}.input('clear; stty size | sed "s/^/SZ=/"\\r', true); return true`);
    await d.ev(`return await D.waitText(${T(1)}, 'SZ=', 5000)`);
    r.resize = await d.ev(`const t = ${T(1)}; const m = D.view(t).match(/SZ=(\\d+) (\\d+)/); return { xterm: [t.rows, t.cols], stty: m ? [+m[1], +m[2]] : null }`);

    // 8. Không tmux: zsh trần, để biết phần nào là của tmux
    await spikePage(d, 'raw');
    await sleep(800);
    r.echo_raw = await d.ev(`return await D.echo(${T(0)}, 50)`);
    r.cat_raw = await d.ev(`return await D.cat(${T(0)}, 'cat ${DIR}/5mb.txt')`);
    // 9. Gõ (dán) một dòng 10 000 byte vào terminal
    await d.ev(`${T(0)}.input('clear\\r', true); return true`);
    await sleep(300);
    await d.ev(`${T(0)}.input("printf %s '" + 'a'.repeat(10000) + "' | wc -c | sed 's/^ */LEN=/'\\r", true); return true`);
    await d.ev(`return await D.waitText(${T(0)}, 'LEN=', 8000)`);
    r.paste_10k = await d.ev(`const m = D.view(${T(0)}).match(/LEN=(\\d+)/); return m ? +m[1] : null`);

    // 10. Lệnh dài cho tmux: 10 KB, 50 KB, 200 KB qua argv (đường của Jig: cầu → tmux new-session <lệnh>, không qua ttyd)
    await spikePage(d, 'long:10000,long:50000,long:200000');
    r.long = [];
    for (let i = 0; i < 3; i++) r.long.push(await d.ev(`const w = await D.waitText(${T(i)}, 'LONG-OK', 8000); const m = D.view(${T(i)}).match(/LONG-OK (\\d+)/); return { spec: S.terms[${i}].spec, ms: w, pad: m ? +m[1] : null, closed: S.terms[${i}].closed }`));

    // 11. So với ttyd 1.7.7 (iframe như app, ở đây mở thẳng): cùng phép đo trên window.term của ttyd
    await d.go(TTYD + '/');
    if (await untilTrue(d, 'return !!(window.term && window.term.buffer)')) {
      await sleep(1500);
      await d.ev(DO);
      r.echo_ttyd = await d.ev('return await D.echo(window.term, 50)');
      r.cat_ttyd = await d.ev(`return await D.cat(window.term, 'cat ${DIR}/5mb.txt')`);
    } else r.echo_ttyd = 'ttyd page not ready';
    // 12. ttyd với lệnh 10 KB: còn sống sau khi trang nối không
    await d.go(TTYD_LONG + '/');
    await sleep(3000);
    try { execFileSync('pgrep', ['-f', 'ttyd -i 127.0.0.1 -p 8343']); r.ttyd_long_alive = true; } catch { r.ttyd_long_alive = false; }
  } catch (e) {
    r.error = String(e && e.stack || e);
  } finally {
    await d.close().catch(() => {});
  }
  fs.writeFileSync(path.join(DIR, `kq-${B}.json`), JSON.stringify(r, null, 1));
  console.log(JSON.stringify(r, null, 1));
  process.exit(0);
})();

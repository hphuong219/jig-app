#!/usr/bin/env node
/* tests/mock/chup.cjs — chụp các màn của mock server (cau_gia.py) bằng Playwright, tối đa 4 trang song song trong một trình duyệt.

  node tests/mock/chup.cjs --url http://127.0.0.1:8399 --theme lunar --man jenkins,git --ra <thư mục>
    --man   cho,jenkins,git,argo,secret,ssh,api,setup (mặc định cả 8)
    --w 1440 --h 900 --dpr 1     cỡ cửa sổ
    --calm                       Motion = Calm (không cánh rơi, không nhấp nháy)
    --gd '{"tet":{"hoa":false}}' trộn thêm vào localStorage jig-giao-dien
    --bam 'argo=.ag-exp'         bấm bộ chọn trong màn trước khi chụp; lặp lại được, theo thứ tự
    --ten sau                    đuôi tên tệp: <man>-<theme>-sau.png
    --cho 1500                   chờ thêm mili giây sau khi vẽ xong (vd bắt một nhịp động)
  In lỗi console, lỗi mạng từng màn; thoát 1 khi có màn không vẽ được dữ liệu.
  PLAYWRIGHT_CORE=<thư mục playwright-core>, CHROMIUM=<tệp chạy> để đổi bản đang dùng. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DOI_SO = process.argv.slice(2);
const co = (k) => DOI_SO.includes('--' + k);
const lay = (k, mac) => { const i = DOI_SO.indexOf('--' + k); return i >= 0 && DOI_SO[i + 1] != null ? DOI_SO[i + 1] : mac; };
const nhieu = (k) => DOI_SO.flatMap((x, i) => (x === '--' + k && DOI_SO[i + 1] ? [DOI_SO[i + 1]] : []));

function playwright() {
  const G = path.join(os.homedir(), '.npm-global/lib/node_modules');
  const cho = [process.env.PLAYWRIGHT_CORE, path.join(G, '@playwright/mcp/node_modules/playwright-core'), path.join(G, 'playwright-core'), path.join(G, 'playwright'), 'playwright-core', 'playwright'].filter(Boolean);
  for (const p of cho) { try { return require(p); } catch { /* thử chỗ sau */ } }
  console.error('Không thấy playwright-core. Đặt PLAYWRIGHT_CORE=<thư mục playwright-core>. Đã thử:\n  ' + cho.join('\n  '));
  process.exit(3);
}

const MAN = ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api', 'setup'];
// Màn đã vẽ dữ liệu: chạy trong iframe của màn, trả true khi xong
const XONG = {
  cho: () => !!document.querySelector('.ch-main, .ch-title') && !document.querySelector('.skel'),
  jenkins: () => document.querySelectorAll('.jk-row[data-k]').length > 0 && ![...document.querySelectorAll('[data-argo]')].some((x) => /Checking Argo/.test(x.textContent)),
  git: () => document.querySelectorAll('.gl-title').length > 0,
  argo: () => document.querySelectorAll('.ag-item').length > 0 && !document.querySelector('[data-list].stagger'),
  secret: () => document.querySelectorAll('.sm-row[data-n]').length > 0,
  ssh: () => document.querySelectorAll('.sh-row').length > 0 && [...document.querySelectorAll('.xterm-rows')].some((x) => x.textContent.trim().length > 40),
  api: () => document.querySelectorAll('.ap-r').length > 0,
  setup: () => !!(window.JIG && window.JIG.setup && window.JIG.setup.ready) && document.querySelectorAll('input').length > 2,
};
const BO_QUA = /favicon|Download the React/;

(async () => {
  const url = lay('url', 'http://127.0.0.1:8399').replace(/\/$/, ''), theme = lay('theme', 'frost'), ra = path.resolve(lay('ra', path.join(os.tmpdir(), 'jig-chup')));
  const man = lay('man', MAN.join(',')).split(',').map((x) => x.trim()).filter(Boolean), la = man.filter((m) => !XONG[m]);
  if (la.length) { console.error(`--man không có: ${la.join(', ')}. Có: ${MAN.join(', ')}`); process.exit(2); }
  let gd = { ten_theme: theme, ...(co('calm') ? { motion: 'calm' } : {}) };
  try { gd = { ...gd, ...JSON.parse(lay('gd', '{}')) }; } catch (e) { console.error('--gd không phải JSON: ' + e.message); process.exit(2); }
  const bam = nhieu('bam').map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]);
  const duoi = `-${gd.ten_theme}${co('calm') ? '-calm' : ''}${lay('ten', '') ? '-' + lay('ten', '') : ''}.png`;
  fs.mkdirSync(ra, { recursive: true });
  const t0 = Date.now(), { chromium } = playwright();
  const b = await chromium.launch({ headless: true, ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
  const het = setTimeout(() => { console.error('Quá 90 giây, dừng.'); b.close().finally(() => process.exit(4)); }, 90000);
  const ctx = await b.newContext({ viewport: { width: +lay('w', 1440), height: +lay('h', 900) }, deviceScaleFactor: +lay('dpr', 1) });
  await ctx.addInitScript((g) => { try { if (window === window.top) localStorage.setItem('jig-giao-dien', JSON.stringify(g)); } catch { /* khung sandbox */ } }, gd);

  async function mot(m) {
    const loi = [], bat = Date.now(), p = await ctx.newPage();
    const ghi = (x) => { const s = String(x).replace(/\s+/g, ' ').slice(0, 300); if (!BO_QUA.test(s) && !loi.includes(s)) loi.push(s); };
    p.on('console', (x) => { if (x.type() === 'error') ghi('console: ' + x.text() + (x.location().url ? ` (${x.location().url.replace(url, '')})` : '')); });
    p.on('pageerror', (e) => ghi('script: ' + (e.stack || e.message)));
    p.on('requestfailed', (r) => { const w = (r.failure() || {}).errorText || ''; if (w !== 'net::ERR_ABORTED') ghi(`mạng: ${r.method()} ${r.url().replace(url, '')} ${w}`); });
    p.on('response', async (r) => {
      const d = r.url().replace(url, '');
      if (r.status() >= 400) return ghi(`HTTP ${r.status()} ${r.request().method()} ${d}`);
      if (!/json/.test(r.headers()['content-type'] || '')) return;
      const t = await r.text().catch(() => ''); // cầu trả lỗi trong thân 200: {"loi": …}
      if (t.startsWith('{"loi"')) ghi(`${r.request().method()} ${d}: ${t.slice(0, 160)}`);
    });
    let ok = false, vi = '';
    for (let lan = 0; lan < 2 && !ok; lan++) {
      try { // lần hai: server vừa nạp lại giữa chừng (ai đó sửa CSS)
        await p.goto(`${url}/#${m}`, { waitUntil: 'load', timeout: 15000 });
        const h = await p.waitForSelector('section.man.dang iframe', { state: 'attached', timeout: 10000 });
        const f = await h.contentFrame();
        await f.waitForFunction(XONG[m], null, { timeout: 12000, polling: 100 });
        ok = true;
        for (const [k, sel] of bam) if (k === m) await f.locator(sel).first().click({ timeout: 4000 });
        // chữ đã nạp font, hiệu ứng vào màn đã xong (hiệu ứng lặp mãi thì không chờ), chỉ báo Connections đã có kết quả
        const yen = () => document.fonts.status === 'loaded' && !document.getAnimations().some((a) => { const t = a.effect && a.effect.getComputedTiming(); return a.playState === 'running' && t && Number.isFinite(t.endTime) && t.endTime < 4000; });
        await Promise.all([p, f].map((x) => x.waitForFunction(yen, null, { timeout: 3500, polling: 100 }).catch(() => {})));
        await p.waitForFunction(() => !/Checking connections|Connections…/.test(document.body.innerText), null, { timeout: 3000 }).catch(() => {});
        if (+lay('cho', 0)) await p.waitForTimeout(+lay('cho', 0));
      } catch (e) { vi = String(e.message).split('\n')[0]; }
    }
    const tep = path.join(ra, m + duoi);
    await p.screenshot({ path: tep, timeout: 15000 }).catch((e) => { ok = false; vi = 'chụp hỏng: ' + e.message.split('\n')[0]; });
    await p.close();
    console.log(`${ok ? 'OK  ' : 'HỎNG'} ${m.padEnd(8)} ${((Date.now() - bat) / 1000).toFixed(1)}s  ${tep}${ok ? '' : '  ← ' + vi}${loi.map((x) => '\n       · ' + x).join('')}`);
    return ok && !loi.length ? 0 : ok ? 1 : 2;
  }
  const hang = [...man], kq = [];
  await Promise.all(Array.from({ length: Math.min(4, man.length) }, async () => { while (hang.length) kq.push(await mot(hang.shift())); }));
  clearTimeout(het);
  await b.close();
  console.log(`${kq.length} màn · ${kq.filter((x) => x === 0).length} sạch · ${kq.filter((x) => x === 1).length} có lỗi in ở trên · ${kq.filter((x) => x === 2).length} hỏng · ${((Date.now() - t0) / 1000).toFixed(1)} giây`);
  process.exit(kq.includes(2) ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

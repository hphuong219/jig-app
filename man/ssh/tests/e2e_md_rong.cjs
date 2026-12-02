// AC-188 (FR-91, M-S13) ở màn Midnight /ssh trên Chrome thật: tab README.md ở Preview thì bề ngang .sh-md bằng .sh-body (chênh ≤ 12 px)
// ở viewport 1280 px, 1920 px, khi hiện và khi ẩn Explorer. Chạy qua man/ssh/tests/e2e_md_rong.sh (cầu thử, Host "srv"), không bao giờ trỏ cầu thật.
// Đột biến ngược (max-width:820px trả lại) thì ở 1920 px .sh-md ≈ 820 px → HONG.
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = process.env.E2E_URL;
if (!URL_ || /:8301/.test(URL_)) { console.log('HONG AC-188 thiếu E2E_URL hoặc đang trỏ cầu thật'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} AC-188 ${ten} ${them}`.trimEnd()); if (!dung) hong++; };
setTimeout(() => { console.log('HONG AC-188 hết giờ'); process.exit(3); }, 180000).unref();
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  try {
    const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message));
    await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe', { timeout: 20000 }); await ngu(2500);
    const fr = p.frames().find((x) => /\/ssh(\?|$)/.test(x.url()));
    kiem('trang Midnight /ssh (không phải /ssh/cu)', !!fr && !!(await fr.$('.sh-grid')), fr ? fr.url() : 'không thấy khung /ssh');
    await fr.evaluate(() => window.moHost('srv'));
    const readme = fr.locator('.sh-row[data-p$="/README.md"]');
    await readme.waitFor({ timeout: 30000 }); await readme.click();
    await fr.locator('[data-mode=preview]').waitFor({ timeout: 15000 }); await fr.locator('[data-mode=preview]').click();
    await fr.locator('.sh-md').waitFor({ timeout: 10000 }); await ngu(500);
    const do_ = () => fr.evaluate(() => { const m = document.querySelector('.sh-md'), bd = document.querySelector('.sh-body'); return m && bd ? [Math.round(m.getBoundingClientRect().width), Math.round(bd.getBoundingClientRect().width), getComputedStyle(m).paddingLeft, innerWidth] : null; });
    const doLuc = async (ten, mongRong) => {
      const v = await do_();
      kiem(`${ten}: .sh-md bằng .sh-body (chênh ≤ 12 px)`, !!v && v[1] > mongRong && v[1] - v[0] <= 12 && parseFloat(v[2]) >= 16, v ? `md ${v[0]} body ${v[1]} lề ${v[2]} khung ${v[3]}` : 'không có .sh-md');
    };
    const anHien = async (an) => { const dang = await fr.evaluate(() => document.querySelector('.sh-grid').classList.contains('hide')); if (dang !== an) { await fr.click('[data-side]'); await ngu(800); } };
    await doLuc('1280 px, Explorer hiện', 800);
    await anHien(true); await doLuc('1280 px, ẩn Explorer', 1000);
    await anHien(false); await p.setViewportSize({ width: 1920, height: 1080 }); await ngu(900);
    await doLuc('1920 px, Explorer hiện', 1300);
    await anHien(true); await doLuc('1920 px, ẩn Explorer', 1600);
    kiem('không có lỗi JS', !loi.length, loi.join(' | '));
    await fr.evaluate(async () => { try { await fetch('/ssh/tat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ host: 'srv' }) }); } catch (e) {} }).catch(() => {});
  } catch (e) { console.log('HONG AC-188 lỗi ' + e.message); hong++; } finally { await c.close().catch(() => {}); }
  console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
})();

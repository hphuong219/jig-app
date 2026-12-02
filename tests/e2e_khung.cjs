// Bấm thật Khung và phím. Chạy trên Mac, Chrome headless cổng 9222, cầu THỬ. T=<thư mục thử> node tests/e2e_khung.cjs
const fs = require('fs'); const path = require('path');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const T = process.env.T, URL_ = process.env.E2E_URL || 'http://127.0.0.1:8311/';
if (!T || /:8301/.test(URL_)) { console.log('Thiếu T hoặc đang trỏ cầu thật'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`); if (!dung) hong++; };
setTimeout(() => { console.log('HONG hết giờ'); process.exit(3); }, 150000).unref();
let dong = async () => {};
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); dong = () => c.close().catch(() => {});
  for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8') });
  const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe');
  const k = p.frameLocator('#ssh-khung iframe');
  await ngu(1500); for (let i = 0; i < 5 && !await p.locator('.ssh-may[data-h="srv"]').isVisible(); i++) { await p.click('a[data-man=ssh]'); await ngu(800); }
  const doiTerm = async (h) => { for (let i = 0; i < 40; i++) { const e = await k.locator(`#khung>iframe[data-h="${h}"]`).elementHandle({ timeout: 1000 }).catch(() => null); const f = e && await e.contentFrame(); if (f && await f.evaluate(() => !!window.term).catch(() => false)) return f; await ngu(200); } throw new Error('không có terminal ' + h); };
  const chu = (f) => f.evaluate(() => { const b = window.term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; });
  const bam = async (x, ms = 350) => { await p.keyboard.press(x); await ngu(ms); };
  const bangMo = () => p.locator('#bang').isVisible();
  const man = () => p.evaluate(() => document.body.dataset.man);

  kiem('AC-22', 'không còn chữ trang trí cố định', !(await p.locator('aside').textContent()).includes('runs on Mac') && (await p.locator('aside .logo').textContent()) === '');

  // Cmd+O
  await bam('Meta+KeyO');
  kiem('AC-22', 'Cmd+O mở chọn Host', await bangMo() && (await p.locator('#bang-ds').textContent()).includes('srv'));
  await p.keyboard.type('srv2'); await ngu(150); await p.keyboard.press('ArrowDown'); await ngu(50);
  kiem('AC-22', 'lọc Host theo chữ', await p.locator('.bang-dong').count() === 1);
  await p.keyboard.press('Escape'); await ngu(200);
  await bam('Meta+KeyO'); await p.keyboard.type('srv'); await ngu(150); await p.keyboard.press('Enter');
  const t = await doiTerm('srv'); await ngu(900);
  kiem('AC-22', 'Enter mở Host và terminal nhận phím', !await bangMo());
  await p.keyboard.type('echo TU-O\n'); await ngu(700);
  kiem('AC-22', 'gõ được ngay sau Cmd+O', (await chu(t)).includes('TU-O'));

  // Con trỏ ở terminal
  await bam('Meta+Shift+KeyP');
  kiem('AC-20', 'Cmd+Shift+P mở khi con trỏ ở terminal', await bangMo());
  await p.keyboard.type('reconnect'); await ngu(150);
  kiem('AC-22', 'tìm lệnh không cần dấu', (await p.locator('.bang-dong').first().textContent()).includes('Reconnect'));
  await p.keyboard.press('Escape'); await ngu(400);
  kiem('AC-22', 'Esc đóng và trả con trỏ về terminal', !await bangMo());
  await p.keyboard.type('echo SAU-ESC\n'); await ngu(700);
  kiem('AC-22', 'gõ tiếp vào terminal sau Esc', (await chu(t)).includes('SAU-ESC'));
  await p.keyboard.type('sleep 30\n'); await ngu(400); await p.keyboard.press('Control+KeyC'); await ngu(500); await p.keyboard.type('echo SAU-CC\n'); await ngu(700);
  kiem('AC-21', 'Ctrl+C tới máy xa', (await chu(t)).includes('SAU-CC'));

  // Cmd+B
  const rong = () => p.evaluate(() => document.querySelector('main').getBoundingClientRect().width);
  const r0 = await rong(); await bam('Meta+KeyB');
  kiem('AC-22', 'Cmd+B ẩn hoàn toàn thanh bên', !await p.locator('aside').isVisible() && await rong() > r0, `${r0} -> ${await rong()}`);
  await p.keyboard.type('echo KHONG-BEN\n'); await ngu(700);
  kiem('AC-22', 'ẩn thanh bên vẫn gõ được', (await chu(t)).includes('KHONG-BEN'));
  await bam('Meta+KeyB');

  // Cmd+1 2 3
  await bam('Meta+Digit1'); kiem('AC-22', 'Cmd+1 tới Jenkins', await man() === 'jenkins', await man());
  await bam('Meta+Digit2'); kiem('AC-22', 'Cmd+2 tới Secret', await man() === 'secret', await man());
  await bam('Meta+Digit3', 600); kiem('AC-22', 'Cmd+3 về SSH', await man() === 'ssh', await man());
  await p.keyboard.type('echo VE-SSH\n'); await ngu(700);
  kiem('AC-22', 'về SSH giữ Phiên và gõ được', (await chu(t)).includes('VE-SSH'));

  // Cmd+Shift+E, tệp, Cmd+J
  await bam('Meta+Shift+KeyE', 500);
  kiem('AC-22', 'Cmd+Shift+E đưa con trỏ vào Cây tệp', await p.evaluate(() => document.activeElement.classList.contains('st-hang')));
  await p.fill('#st-duong', 'du-an'); await p.press('#st-duong', 'Enter'); await ngu(600);
  await p.locator('#st-ds .st-hang', { hasText: 'nginx.conf' }).click(); await k.locator('.trang.hien .cm-content').waitFor(); await ngu(300);
  await p.locator('#st-ds .st-hang', { hasText: 'crlf.txt' }).click(); await ngu(600);
  const hop = () => Promise.all([k.locator('.trang.hien').boundingBox(), k.locator('#khung>iframe[data-h="srv"]').boundingBox()]);
  kiem('AC-22', 'mặc định tệp chiếm cả vùng làm việc', !await k.locator('#khung>iframe.hien').count());
  await bam('Meta+KeyJ', 500);
  const [a, c2] = await hop();
  kiem('AC-22', 'Cmd+J: tệp trên, terminal dưới, không đè nhau', a.y + a.height <= c2.y + 1 && await k.locator('#khung>iframe.hien').count() === 1, `${Math.round(a.y + a.height)} ${Math.round(c2.y)}`);
  await p.keyboard.type('echo PANEL\n'); await ngu(700);
  kiem('AC-22', 'Cmd+J đưa con trỏ vào terminal', (await chu(t)).includes('PANEL'));
  await bam('Meta+KeyJ', 400); kiem('AC-22', 'Cmd+J lần hai ẩn terminal', !await k.locator('#khung>iframe.hien').count());

  // Ctrl+Tab, Ctrl+G, Cmd+W
  const tabChon = () => k.locator('#tabs .tab[aria-selected="true"] .tab-ten').textContent();
  const t0 = await tabChon(); await bam('Control+Tab'); const t1 = await tabChon(); await bam('Control+Shift+Tab');
  kiem('AC-22', 'Ctrl+Tab đổi tab, Ctrl+Shift+Tab về', t0 !== t1 && await tabChon() === t0, `${t0} ${t1}`);
  await k.locator('.trang.hien .cm-content').click(); await bam('Control+KeyG');
  kiem('AC-22', 'Ctrl+G trong tệp mở ô số dòng', await bangMo() && (await p.getAttribute('#bang-o', 'placeholder')).includes('Line'));
  await p.keyboard.type('2'); await p.keyboard.press('Enter'); await ngu(400);
  kiem('AC-22', 'Ctrl+G đưa con trỏ tới đúng dòng', (await k.locator('.trang.hien .cm-activeLineGutter').first().textContent()).includes('2'));
  await p.keyboard.type('#sua'); await ngu(200);
  await bam('Meta+KeyW', 200);
  kiem('AC-6', 'Cmd+W tab chưa lưu chỉ hỏi', await k.locator('#tabs .tab').count() === 3);
  await p.keyboard.press('Escape'); await ngu(200); await k.locator('.trang.hien .cm-content').click();
  await bam('Meta+KeyW', 800); await bam('Meta+KeyW', 500);
  kiem('AC-22', 'Cmd+W hỏi rồi đóng', await k.locator('#tabs .tab').count() === 2);
  await bam('Meta+KeyW', 400);
  kiem('AC-22', 'Cmd+W đóng tab không có thay đổi', await k.locator('#tabs .tab').count() === 1);
  await bam('Meta+KeyW', 300);
  kiem('AC-22', 'Cmd+W không còn tab thì không làm gì', await k.locator('#tabs .tab').count() === 1 && await man() === 'ssh');

  // Cmd+K Cmd+S
  await p.keyboard.press('Meta+KeyK'); await bam('Meta+KeyS');
  kiem('AC-22', 'Cmd+K Cmd+S mở bảng phím', await bangMo() && (await p.locator('#bang-ds').textContent()).includes('⌘⇧P'));
  await p.keyboard.press('Escape'); await ngu(200);
  kiem('AC-150', 'còn nhiều thời gian: không hiện giờ, không Extend', !await k.locator('#t-han').isVisible() && !await k.locator('#t-them').isVisible());
  kiem('AC-1x', 'không có lỗi JS', loi.length === 0, loi.join(' | ').slice(0, 200));
  await p.evaluate(() => fetch('/ssh/tat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"host":"srv"}' }));
  await c.close(); await b.close(); console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
})().catch(async (e) => { console.log('VO', e.message.slice(0, 350)); await dong(); process.exit(4); });

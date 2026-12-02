// AC-180 (FR-62): Open Sessions có × Disconnect cho từng Phiên. Bấm thật trên Chrome của Mac qua CDP, cầu thử + sshd thử (Host "srv").
// Chạy qua tests/e2e_dong_phien_mac.sh (mac.py e2e) hoặc tests/e2e_thu.sh; không bao giờ trỏ cầu thật 8301.
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = (process.env.E2E_URL || '').replace(/\/$/, ''), HOST = process.env.HOST_THU || 'srv';
if (!URL_ || /:8301\b/.test(URL_)) { console.log('Thiếu E2E_URL hoặc đang trỏ cầu thật'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0, ok = 0;
const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} AC-180 ${ten} ${them}`.trimEnd()); if (dung) ok++; else hong++; return dung; };
const post = (d, t) => fetch(URL_ + d, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: URL_ }, body: JSON.stringify(t) }).then((r) => r.json());
const mo = async () => Object.keys((await fetch(URL_ + '/ssh/trang-thai').then((r) => r.json())).phien || {});
let dong = async () => {};
// CSP của cầu cấm unsafe-eval nên không dùng waitForFunction: hỏi lặp bằng evaluate
const cho = async (fr, fn, ms, ten) => { const het = Date.now() + ms; while (Date.now() < het) { if (await fr.evaluate(fn).catch(() => false)) return; await ngu(200); } throw new Error('chờ quá hạn: ' + ten); };
setTimeout(async () => { console.log('HONG AC-180 hết giờ'); await post('/ssh/tat', { host: HOST }).catch(() => {}); await dong(); process.exit(3); }, 180000).unref();

(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); dong = () => c.close().catch(() => {});
  const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message));
  await p.goto(URL_ + '/#ssh'); await p.waitForSelector('#ssh-khung iframe');
  const f = await (await p.$('#ssh-khung iframe')).contentFrame();
  const moPhien = async () => {
    await cho(f, () => typeof moHost === 'function' && typeof MAY !== 'undefined' && MAY.length > 0, 15000, 'danh sách Host');
    await f.evaluate((h) => moHost(h), HOST);
    await cho(f, () => document.querySelector('#t-tt')?.dataset.tt === 'xong', 30000, 'Phiên nối xong');
    await cho(p, () => document.querySelector('#hp-nut') && document.querySelector('#ssh-nav').classList.contains('co-phien'), 10000, 'hàng Host ở cột bên');
    if (!(await p.locator('#hp-nut').isVisible())) await p.click('aside a.muc[data-man=ssh]');
    await p.locator('#hp-nut').waitFor({ state: 'visible' });
  };
  await moPhien();
  kiem(`Phiên ${HOST} mở`, (await mo()).includes(HOST));

  // FR-62 sửa 25/11: ✕ Disconnect nằm ở từng hàng của Open Sessions, mở từ hàng Host của cột bên.
  // 1. × luôn thấy (không cần rê chuột), vùng bấm ≥ 28 px, aria-label có tên Host
  const moDs = async () => { if (!(await p.locator('#hp-menu').isVisible())) await p.locator('#hp-nut').click(); await ngu(250); };
  await moDs(); await p.mouse.move(5, 795); await ngu(300);
  if (process.env.ANH) await p.screenshot({ path: process.env.ANH });  // ảnh cho người xem, không chấm
  const x = p.locator(`#hp-menu .hp-x[data-ngat="${HOST}"]`);
  const hop = x.count().then((n) => n === 1);
  kiem('hàng Phiên có nút ✕', await hop);
  const bb = await x.boundingBox();
  kiem('× hiện khi chưa rê chuột, vùng bấm ≥ 28 px', await x.isVisible() && bb && bb.width >= 28 && bb.height >= 28, JSON.stringify(bb));
  kiem('× có aria-label Disconnect <Host>', (await x.getAttribute('aria-label')) === 'Disconnect ' + HOST);

  // 2. Delete trên hàng mở hộp thoại; Esc thì thôi, Phiên còn
  await moDs(); await p.locator(`#hp-menu .hp-may[data-h="${HOST}"]`).focus(); await p.keyboard.press('Delete'); await ngu(400);
  kiem('Delete trên hàng mở hộp thoại Disconnect của đúng Host', (await f.evaluate(() => !document.querySelector('#hop').hidden && document.querySelector('#hop-tua').textContent)) === `Disconnect ${HOST}?`);
  await f.evaluate(() => document.querySelector('#hop-nut button')?.focus()); await p.keyboard.press('Escape'); await ngu(400);
  kiem('Esc đóng hộp thoại, Phiên vẫn mở', (await f.evaluate(() => document.querySelector('#hop').hidden)) && (await mo()).includes(HOST));

  // 3. bấm × rồi Enter: Phiên của Host đó đóng
  await moDs(); await x.click(); await ngu(800);  // hộp thoại bỏ qua Enter trong HAI_MS đầu
  kiem('bấm × mở hộp thoại', await f.evaluate(() => !document.querySelector('#hop').hidden));
  await p.keyboard.press('Enter');
  let con = true; for (let i = 0; i < 40 && con; i++) { await ngu(250); con = (await mo()).includes(HOST); }
  kiem('Enter trong hộp thoại ngắt đúng Host', !con);
  kiem('không có lỗi JS trên trang', loi.length === 0, JSON.stringify(loi.slice(0, 3)));
  console.log(`${hong ? 'HONG' : 'XANH'} AC-180 e2e: ${ok} ok, ${hong} HONG`);
  await post('/ssh/tat', { host: HOST }).catch(() => {}); await dong(); process.exit(hong ? 1 : 0);
})().catch(async (e) => { console.log('HONG AC-180 không chạy hết: ' + e.message.split('\n')[0]); await post('/ssh/tat', { host: HOST }).catch(() => {}); await dong(); process.exit(1); });

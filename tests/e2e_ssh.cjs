// Bấm thật trên màn SSH. Chạy trên Mac, nối Chrome headless cổng 9222, nhắm cầu THỬ (không dùng 8301).
// T=<thư mục thử> node tests/e2e_ssh.cjs
const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const T = process.env.T, URL_ = process.env.E2E_URL || 'http://127.0.0.1:8311/';
// Cổng sshd và thư mục theo khe thử, để không bao giờ kill nhầm sshd của khe khác.
const SSHD = process.env.E2E_SSHD || new URL(URL_).port.slice(0, 2) + '22', DA = process.env.E2E_DU_AN || '/home/thu/du-an';
if (!T || /:8301/.test(URL_)) { console.log('Thiếu T hoặc đang trỏ cầu thật'); process.exit(2); }
const NHA = path.join(T, 'nha'), CONF = path.join(NHA, 'du-an/nginx.conf');
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`); if (!dung) hong++; };
setTimeout(() => { console.log('HONG hết giờ'); process.exit(3); }, 200000).unref();

let dong = async () => {};
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); dong = () => c.close().catch(() => {});
  for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8') });
  const p = await c.newPage(); const loiTrang = []; p.on('pageerror', (e) => loiTrang.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe');
  const k = p.frameLocator('#ssh-khung iframe');
  const moNav = async () => { await ngu(1500); for (let i = 0; i < 5 && !await p.locator('.ssh-may[data-h="srv"]').isVisible(); i++) { await p.click('a[data-man=ssh]'); await ngu(800); } await p.waitForSelector('.ssh-may[data-h="srv"]', { timeout: 5000 }); };
  await moNav();
  const host = (h) => p.click(`.ssh-may[data-h="${h}"]`);
  const hien = () => p.evaluate(() => document.querySelector('.ssh-may[aria-current="true"]')?.dataset.h);
  const termCua = async (h) => { const f = await k.locator(`#khung>iframe[data-h="${h}"]`).elementHandle(); return f.contentFrame(); };
  const doiTerm = async (h) => { for (let i = 0; i < 40; i++) { const f = await termCua(h).catch(() => null); if (f && await f.evaluate(() => !!window.term).catch(() => false)) return f; await ngu(200); } throw new Error('không có terminal ' + h); };
  const chuTerm = (f) => f.evaluate(() => { const b = window.term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; });
  const moTep = async (thuMuc, ten) => { await p.waitForSelector('#st-ds .st-hang'); if (thuMuc) { await p.fill('#st-duong', thuMuc); await p.press('#st-duong', 'Enter'); await ngu(500); } await p.locator('#st-ds .st-hang', { hasText: ten }).first().click(); await k.locator('.trang.hien .cm-content').waitFor(); };
  const go = async (chu) => { await k.locator('.trang.hien .cm-content').click(); await p.keyboard.press('Meta+ArrowDown').catch(() => {}); await p.keyboard.type(chu); await ngu(100); };
  const bamHai = async (loc, ms) => { const r = await loc.boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.click(x, y); await ngu(ms); await p.mouse.click(x, y); };
  const tt = () => k.locator('#ed-dau>.trang-dau .goi').first().textContent();
  const nutTrang = (ten) => k.locator('#ed-dau>.trang-dau button', { hasText: ten });
  const luu = async () => { await k.locator('.trang.hien .cm-content').click(); await p.keyboard.press('Meta+s'); await ngu(900); };

  await host('srv'); await doiTerm('srv');
  await moTep('du-an', 'nginx.conf');

  // AC-6: ×
  await go('#sua');
  const x = k.locator('#tabs button.tab-x').last();
  for (const ms of [0, 120, 250, 400]) {
    await bamHai(x, ms);
    kiem('AC-6', `bấm đúp × ${ms} ms giữ tab`, await k.locator('.trang.hien').count() === 1 && (await k.locator('.trang.hien .cm-content').textContent()).includes('#sua'));
    await p.keyboard.press('Escape'); await ngu(80);
  }
  kiem('AC-6', 'Esc trả nhãn nút', !(await x.textContent()).includes('Discard?'), await x.textContent());
  // AC-6, AC-126: Tải lại. Bấm đúp Reload from Host: cú đầu mở hộp thoại, cú hai rơi vào hộp thoại trong HAI_MS nên không tính.
  const lai = nutTrang('Reload from Host'), hop = k.locator('#hop');
  for (const ms of [0, 250]) { await k.locator('#ed-dau>.trang-dau [aria-haspopup]').click(); await ngu(80); await bamHai(lai, ms); await ngu(100);
    kiem('AC-6', `bấm đúp Tải lại ${ms} ms giữ chữ`, (await k.locator('.trang.hien .cm-content').textContent()).includes('#sua') && await hop.isVisible()); await p.keyboard.press('Escape'); await ngu(80); }
  kiem('AC-126', 'Esc đóng hộp thoại Reload from Host, giữ chữ', !await hop.isVisible() && (await k.locator('.trang.hien .cm-content').textContent()).includes('#sua'));

  // AC-12 + AC-6 Ghi đè
  fs.appendFileSync(CONF, '#xa-dbl\n');
  await luu();
  kiem('AC-12', 'xung đột báo gọn', (await tt()).includes('Changed on the Host'), await tt());
  await nutTrang('Show diff').click(); await k.locator('.khac').waitFor();
  const khac = await k.locator('.khac').textContent();
  kiem('AC-12', 'xem được dòng của Host và bản đang sửa', khac.includes('- #xa-dbl') && /\+ .*#sua/.test(khac));
  const de = nutTrang('Overwrite');
  await bamHai(de, 120); await ngu(600);
  kiem('AC-6', 'bấm đúp Ghi đè không ghi', fs.readFileSync(CONF, 'utf8').includes('#xa-dbl') && await hop.isVisible());
  await p.keyboard.press('Enter'); await ngu(300);
  kiem('AC-126', 'Enter ở hộp thoại Overwrite là Cancel, không ghi', fs.readFileSync(CONF, 'utf8').includes('#xa-dbl') && !await hop.isVisible());
  await de.click(); await ngu(700); await k.locator('#hop-nut button', { hasText: 'Overwrite' }).click(); await ngu(900);
  kiem('AC-6', 'bấm lần hai sau khi đọc thì ghi', !fs.readFileSync(CONF, 'utf8').includes('#xa-dbl') && fs.readFileSync(CONF, 'utf8').includes('#sua'));
  kiem('AC-12', 'lưu xong khung khác biệt tự đóng', await k.locator('.khac').count() === 0);

  // AC-10
  const conf2 = CONF + '.doi'; await go('#them'); fs.renameSync(CONF, conf2); await luu();
  kiem('AC-10', 'tệp bị xoá báo đúng', (await tt()).includes('no longer on the Host'), await tt());
  await nutTrang('Recreate').click(); await ngu(900);
  kiem('AC-10', 'tạo lại có đủ chữ', fs.existsSync(CONF) && fs.readFileSync(CONF, 'utf8').includes('#them'));
  fs.unlinkSync(conf2);

  // AC-6, AC-118 Ngắt: bấm đúp mục Disconnect trong menu không lọt qua hộp thoại
  await go('#nua'); await k.locator('#t-menu').click();
  await bamHai(k.locator('#m-phien [data-lam=ngat]'), 120); await ngu(300);
  kiem('AC-6', 'bấm đúp Ngắt không cắt Phiên', await k.locator('#hop').isVisible() && (await p.evaluate(() => fetch('/ssh/trang-thai').then((r) => r.json()))).phien.srv != null);
  await p.keyboard.press('Escape');
  kiem('AC-118', 'Esc đóng hộp thoại, con trỏ về nút Session', !await k.locator('#hop').isVisible() && await k.evaluate(() => document.activeElement.id === 't-menu'));

  // AC-7
  await k.locator('#tabs .tab-ten').first().click({ timeout: 3000 });
  await c.route('**/ssh/mo', async (r) => { await ngu(800); r.continue(); });
  await host('srv2'); await ngu(60); await host('srv'); await ngu(2500);
  kiem('AC-7', 'Host bấm sau cùng là Host được chọn', await hien() === 'srv', await hien());
  await c.unroute('**/ssh/mo');

  // AC-8
  const t1 = await doiTerm('srv'); await doiTerm('srv2').catch(() => {});
  await host('srv2'); await ngu(500); await p.keyboard.type('echo TOI-SRV2\n'); await ngu(800);
  const t2 = await doiTerm('srv2');
  kiem('AC-8', 'chuyển Host xong gõ được ngay', (await chuTerm(t2)).includes('TOI-SRV2'));
  await host('srv'); await ngu(500); await p.keyboard.type('echo TOI-SRV\n'); await ngu(800);
  kiem('AC-8', 'quay lại Host cũ gõ được ngay', /TOI-SRV\n/.test(await chuTerm(t1)), JSON.stringify((await chuTerm(t1)).trim().slice(-120)) + ' | hiện ' + await hien() + ' | ' + await k.locator('#khung>iframe.hien').count());

  // AC-19
  await host('srv2'); await ngu(400); await p.keyboard.type('exit\n'); await ngu(6000);
  let st = await p.evaluate(() => fetch('/ssh/trang-thai').then((r) => r.json()));
  kiem('AC-19', 'exit ở một tên Host kết thúc ngay', st.phien.srv2 == null, Object.keys(st.phien).join());
  await host('srv'); await ngu(400); await p.keyboard.type('echo CON-SONG\n'); await ngu(800);
  kiem('AC-19', 'tên Host kia vẫn sống', (await chuTerm(t1)).includes('CON-SONG'));

  // AC-11
  const con = () => execSync(`lsof -nP -a -c sshd -iTCP:${SSHD} -sTCP:ESTABLISHED -t || true`).toString().trim().split('\n').filter(Boolean);
  // Tiến trình nghe của sshd dừng thì Jig tự nối lại mà chưa được: trạng thái đang nối đứng yên đủ lâu để thấy (AC-113).
  const nghe = () => execSync(`lsof -nP -a -c sshd -iTCP:${SSHD} -sTCP:LISTEN -t || true`).toString().trim().split('\n').filter(Boolean);
  const nguNghe = (sig) => nghe().forEach((id) => { try { process.kill(+id, sig); } catch {} });
  nguNghe('SIGSTOP');
  const luc = Date.now(); con().forEach((id) => { try { process.kill(+id, 'SIGKILL'); } catch {} });
  await p.waitForSelector('.ssh-may[data-h="srv"] .cham.dut', { timeout: 12000 }).catch(() => {});
  kiem('AC-11', 'đứt rõ ràng: menu báo', await p.locator('.ssh-may[data-h="srv"] .cham.dut').count() === 1, `${Date.now() - luc} ms`);
  await ngu(4500);
  kiem('AC-113', 'đang tự nối lại: chấm vàng, nhãn reconnecting, nút Reconnect vẫn có', await p.locator('.ssh-may[data-h="srv"] .cham.dut.noi').count() === 1
    && (await k.locator('#t-tt-chu').textContent()).startsWith('Reconnecting') && await k.locator('#t-noi').isVisible());
  nguNghe('SIGCONT'); const luc3 = Date.now();
  for (let i = 0; i < 60 && (await p.locator('.ssh-may[data-h="srv"] .cham.dut').count() || await k.locator('#t-noi').isVisible()); i++) await ngu(500);
  kiem('AC-113', 'Host nghe lại thì tự nối lại, không ai bấm', await p.locator('.ssh-may[data-h="srv"] .cham.dut').count() === 0 && !await k.locator('#t-noi').isVisible(), `${Date.now() - luc3} ms`);
  await k.locator('#khung>iframe.hien').click().catch(() => {}); await p.keyboard.type('echo SAU-NOI\n'); await ngu(800);
  kiem('AC-11', 'terminal dùng được sau khi nối lại', (await chuTerm(await doiTerm('srv'))).includes('SAU-NOI'));

  // Mạng im lặng
  const dung = con().concat(nghe()); const luc2 = Date.now(); dung.forEach((id) => process.kill(+id, 'SIGSTOP'));  // cả tiến trình nghe, kẻo Jig tự nối lại trước khi trang kịp thấy đứt
  await p.waitForSelector('.ssh-may[data-h="srv"] .cham.dut', { timeout: 145000 }).catch(() => {});
  const mat = Date.now() - luc2; dung.forEach((id) => { try { process.kill(+id, 'SIGCONT'); } catch {} });
  kiem('AC-11', 'mạng im lặng: báo đỏ trong 2 phút 15 giây', mat < 135000 && await p.locator('.ssh-may[data-h="srv"] .cham.dut').count() === 1, `${mat} ms`);

  // AC-17
  await p.fill('#st-duong', '/khong/co/dau'); await p.press('#st-duong', 'Enter'); await ngu(900);
  const ve = (await p.locator('body').textContent()) + (await k.locator('body').textContent());
  kiem('AC-17', 'đường dẫn sai không hiện chuỗi thô', !/\/bin\/sh|client_loop/.test(ve));
  kiem('AC-1x', 'không có lỗi JS trên trang', loiTrang.length === 0, loiTrang.join(' | ').slice(0, 200));

  await p.evaluate(() => fetch('/ssh/tat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"host":"srv"}' }));
  await c.close(); await b.close();
  console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
})().catch(async (e) => { console.log('VO', e.message.slice(0, 400)); await dong(); process.exit(4); });

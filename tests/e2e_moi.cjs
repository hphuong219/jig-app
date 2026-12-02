// Bấm thật các tính năng đợt 3 của màn SSH, chạy với Host Linux thật (lnx) và sshd thử (srv). Chạy trên Mac, Chrome headless cổng 9222, cầu THỬ.
// T=<thư mục thử> node tests/e2e_moi.cjs
const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const T = process.env.T, URL_ = process.env.E2E_URL || 'http://127.0.0.1:8311/';
// Cổng sshd và thư mục theo khe thử, để không bao giờ kill nhầm sshd của khe khác.
const SSHD = process.env.E2E_SSHD || new URL(URL_).port.slice(0, 2) + '22', DA = process.env.E2E_DU_AN || '/home/thu/du-an';
if (!T || /:8301/.test(URL_)) { console.log('Thiếu T hoặc đang trỏ cầu thật'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`); if (!dung) hong++; };
setTimeout(() => { console.log('HONG hết giờ'); process.exit(3); }, 200000).unref();
const xa = (h, lenh) => execSync(`${T}/ssh-test ${h} ${JSON.stringify(lenh)}`, { encoding: 'utf8', timeout: 12000 });
let dong = async () => {};
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); dong = () => c.close().catch(() => {});
  for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8') });
  await c.addInitScript({ content: "window.__chep=[];try{Object.defineProperty(navigator,'clipboard',{value:{writeText:async(t)=>{window.__chep.push(t)}}})}catch(e){}" });
  const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe');
  const k = p.frameLocator('#ssh-khung iframe');
  await ngu(1500);
  const bam = async (x, ms = 400) => { await p.keyboard.press(x); await ngu(ms); };
  const doiTerm = async (h) => { for (let i = 0; i < 50; i++) { const e = await k.locator(`#khung>iframe[data-h="${h}"]`).elementHandle({ timeout: 1000 }).catch(() => null); const f = e && await e.contentFrame(); if (f && await f.evaluate(() => !!window.term).catch(() => false)) return f; await ngu(200); } throw new Error('không có terminal ' + h); };
  const man = (f) => f.evaluate(() => { const b = window.term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; });
  const go = async (s, ms = 800) => { await p.keyboard.type(s + '\n'); await ngu(ms); };
  const soTab = () => k.locator('#ttabs .ttab').count();
  const tabChon = () => k.locator('#ttabs .ttab[aria-selected="true"] .tab-ten').textContent();
  const doiTab = async (n) => { for (let i = 0; i < 30 && await soTab() !== n; i++) await ngu(200); return await soTab() === n; };
  const moHost = async (h) => { await bam('Meta+KeyO'); await p.keyboard.type(h); await ngu(200); await p.keyboard.press('Enter'); const t = await doiTerm(h); await ngu(1500); return t; };
  const duong = () => p.inputValue('#st-duong');
  const doiDuong = async (d) => { for (let i = 0; i < 30 && await duong() !== d; i++) await ngu(200); return duong(); };

  // FR-20 và FR-24 trên Linux thật
  let t = await moHost('lnx');
  await go('cd /tmp');
  kiem('AC-27', 'Phiên mở có một tab, không có nút đóng tab cuối', await doiTab(1) && await k.locator('#ttabs .tab-x').count() === 0);
  await bam('Meta+KeyT', 1500);
  kiem('AC-27', 'Cmd+T mở tab mới và chọn nó', await doiTab(2) && await tabChon() === 'Terminal 2', await tabChon());
  await go('cd /etc; echo TAB-HAI');
  kiem('AC-27', 'gõ vào đúng tab mới', (await man(t)).includes('TAB-HAI'));
  await bam('Meta+Shift+KeyL', 900);
  kiem('AC-28', 'Cmd+Shift+L tới thư mục của tab 2', await doiDuong('/etc') === '/etc', await duong());
  await bam('Meta+Shift+BracketLeft', 900);
  kiem('AC-27', 'Cmd+Shift+[ về tab 1', await tabChon() === 'Terminal 1', await tabChon());
  await bam('Meta+Shift+KeyL', 900);
  kiem('AC-28', 'tab 1 có thư mục riêng', await doiDuong('/tmp') === '/tmp', await duong());
  await go('cd /usr'); await ngu(6000);
  kiem('AC-28', 'cd không tự kéo Cây tệp', await duong() === '/tmp', await duong());
  await go('sleep 40 &'); await go('cd /var');
  await bam('Meta+Shift+KeyL', 900);
  kiem('AC-28', 'tiến trình nền không làm lệch tab', await doiDuong('/var') === '/var', await duong());
  await bam('Meta+Shift+BracketRight', 800);
  kiem('AC-27', 'Cmd+Shift+] sang tab 2', await tabChon() === 'Terminal 2', await tabChon());
  await bam('Meta+Shift+BracketLeft', 900);

  // Đóng tab đầu, vốn là tab đã dựng kết nối
  // FR-80 sửa 25/11: ⌘W đóng ngay khi shell rảnh; đang chạy lệnh hay không biết thì hộp thoại Close Terminal
  await bam('Meta+KeyW', 2500);
  if (await k.locator('#hop').isVisible()) { await ngu(700); await k.locator('#hop-nut button', { hasText: 'Close Terminal' }).click(); }
  kiem('AC-27', 'Cmd+W đóng tab terminal', await doiTab(1));
  await k.locator('#ttabs .tab-ten').first().click(); await ngu(600);
  await go('echo CON-SONG-SAU-DONG');
  kiem('AC-27', 'tab còn lại sống sau khi đóng tab đầu', (await man(t)).includes('CON-SONG-SAU-DONG'));

  // Giới hạn, bền
  for (let i = 0; i < 5; i++) await bam('Meta+KeyT', 700);
  kiem('AC-27', 'mở đủ 6 tab', await doiTab(6));
  await bam('Meta+KeyT', 700);
  kiem('AC-27', 'tab thứ 7 bị từ chối và báo', await soTab() === 6 && (await k.locator('#bao').textContent()).includes('6 terminals'), await k.locator('#bao').textContent());
  await p.reload(); await p.waitForSelector('#ssh-khung iframe'); await ngu(2000);
  kiem('AC-27', 'tải lại cửa sổ vẫn đủ tab', await doiTab(6));
  await bam('Meta+KeyO'); await p.keyboard.type('lnx'); await ngu(200); await p.keyboard.press('Enter'); t = await doiTerm('lnx'); await ngu(1200);

  // FR-12
  await p.fill('#st-duong', DA); await p.press('#st-duong', 'Enter'); await doiDuong(DA); await ngu(800);
  await bam('Meta+KeyP', 1200);
  await p.keyboard.type('cauhinh'); await ngu(300);
  const hang = () => p.locator('.bang-dong').count();
  kiem('AC-24', 'Cmd+P tìm theo một phần tên', await hang() === 1 && (await p.locator('.bang-dong').first().textContent()).includes('cau-hinh.yaml'), await p.locator('#bang-ds').textContent());
  await p.keyboard.press('Enter'); await k.locator('.trang.hien .cm-content').waitFor({ timeout: 6000 }); await ngu(400);
  kiem('AC-24', 'Enter mở đúng tệp', (await k.locator('#ed-dau>.trang-dau .dg').textContent()) === DA + '/con/cau-hinh.yaml', await k.locator('#ed-dau>.trang-dau .dg').textContent());
  await bam('Meta+KeyP', 500); await p.keyboard.type('khong-duoc'); await ngu(300);
  kiem('AC-24', 'bỏ qua .git và node_modules', await hang() === 0 && (await p.locator('#bang-ds').textContent()).includes('No matching'));
  await p.keyboard.press('Escape'); await ngu(300);

  // FR-14
  await bam('Meta+Shift+KeyF', 500); await p.keyboard.type('tim-toi-day'); await p.keyboard.press('Enter');
  for (let i = 0; i < 30 && !await hang(); i++) await ngu(200);
  const ds = await p.locator('#bang-ds').textContent();
  kiem('AC-25', 'Cmd+Shift+F thấy đúng 2 dòng, bỏ .git và node_modules', await hang() === 2 && ds.includes('cau-hinh.yaml:3') && !ds.includes('khong-duoc'), ds.slice(0, 120));
  const vt = await p.locator('.bang-dong').allTextContents(); await p.keyboard.press(vt[0].includes('cau-hinh') ? 'ArrowDown' : 'ArrowUp'); await ngu(100); if (vt[0].includes('cau-hinh')) { await p.keyboard.press('ArrowUp'); await ngu(100); } else await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter'); await ngu(1500);
  kiem('AC-25', 'Enter mở thẳng tới dòng kết quả', (await k.locator('.trang.hien .cm-activeLineGutter').first().textContent()).includes(vt[0].includes('cau-hinh') ? '3' : '1'), await k.locator('.trang.hien .cm-activeLineGutter').first().textContent());
  await bam('Meta+Shift+KeyF', 500); await p.keyboard.type('khong-co-chu-nay'); await p.keyboard.press('Enter'); await ngu(1200);
  kiem('AC-25', 'không có kết quả thì nói rõ', (await p.locator('#bang-ds').textContent()).includes('No matches'));
  await p.keyboard.press('Escape'); await ngu(300);

  // FR-19
  await p.locator('#st-ds .st-hang', { hasText: 'nginx.conf' }).click({ button: 'right' }); await ngu(250);
  kiem('AC-26', 'chuột phải hiện Copy Path', await p.locator('#menu-cay').isVisible());
  await p.click('#menu-chep'); await ngu(250);
  let chep = await p.evaluate(() => window.__chep.slice());
  kiem('AC-26', 'chép đúng đường dẫn đầy đủ', chep.at(-1) === DA + '/nginx.conf', chep.at(-1));
  await p.locator('#st-ds .st-hang', { hasText: /^con$/ }).focus(); await bam('Meta+Alt+KeyC', 300);
  chep = await p.evaluate(() => window.__chep.slice());
  kiem('AC-26', 'Option+Cmd+C chép mục đang chọn, kể cả thư mục', chep.at(-1) === DA + '/con', chep.at(-1));

  // FR-11
  await p.fill('#st-duong', DA + '/nginx.conf'); await p.press('#st-duong', 'Enter'); await ngu(1500);
  kiem('AC-30', 'dán đường dẫn tệp thì mở tệp', (await k.locator('#ed-dau>.trang-dau .dg').textContent()) === DA + '/nginx.conf' && await duong() === DA, await duong());

  // FR-13: tab đang chọn trong tầm nhìn
  await p.fill('#st-duong', '/home/thu/nhieu'); await p.press('#st-duong', 'Enter'); await doiDuong('/home/thu/nhieu'); await ngu(300);
  for (const r of await p.locator('#st-ds .st-hang').all()) { await r.click(); await ngu(160); }
  await ngu(500);
  const trong = await k.locator('#tabs').evaluate((h) => { const a = h.getBoundingClientRect(), b = h.querySelector('.tab[aria-selected="true"]').getBoundingClientRect(); return b.left >= a.left - 1 && b.right <= a.right + 1 && h.scrollWidth > h.clientWidth; });
  kiem('AC-31', 'nhiều tab tràn mà tab đang chọn vẫn thấy', trong);
  kiem('AC-57', 'nhiều tab tệp tràn mà tab terminal vẫn thấy trọn', await k.locator('#ttabs').evaluate((h) => { const a = h.getBoundingClientRect(), b = h.querySelector('.ttab').getBoundingClientRect(); return b.width > 0 && b.left >= a.left - 1 && b.right <= a.right + 1; }));

  // FR-10
  await bam('Meta+Shift+KeyP', 300); await p.keyboard.type('session timeout'); await ngu(200); await p.keyboard.press('Enter'); await ngu(400);
  kiem('AC-29', 'lệnh mở ô nhập giờ, bảng không tự đóng', await p.locator('#bang').isVisible() && (await p.getAttribute('#bang-o', 'placeholder')).includes('Hours'));
  await p.keyboard.type('8'); await p.keyboard.press('Enter'); await ngu(900);
  kiem('AC-29', 'báo mốc mới', (await k.locator('#bao').textContent()).includes('8 h'), await k.locator('#bao').textContent());

  // Upload rồi chuyển Host, FR-11
  const tepLon = path.join(T, 'tai-len-lon.bin'); fs.writeFileSync(tepLon, Buffer.alloc(30 * 1024 * 1024, 7));
  await p.fill('#st-duong', DA); await p.press('#st-duong', 'Enter'); await doiDuong(DA);
  await p.setInputFiles('#st-tep', tepLon); await ngu(150);
  const t2 = await moHost('srv');
  const st = await (await fetch(URL_ + 'ssh/trang-thai')).json();
  kiem('AC-29', 'mốc mới chỉ ở Phiên đó', st.phien.lnx.han_phut === 480 && st.phien.srv.han_phut === 240, `${st.phien.lnx.han_phut} ${st.phien.srv.han_phut}`);
  for (let i = 0; i < 60 && !/tai-len-lon/.test(xa('lnx', 'ls ' + DA)); i++) await ngu(300); await ngu(800);
  await moHost('lnx'); await doiDuong(DA); await ngu(1200);
  kiem('AC-30', 'tải xong khi đã chuyển Host, quay lại Cây tệp có tệp', await p.locator('#st-ds .st-hang', { hasText: 'tai-len-lon.bin' }).count() === 1);

  // Nối lại nhiều tab, FR-10 và FR-23
  await moHost('srv'); await bam('Meta+KeyT', 1200);
  kiem('AC-27', 'Phiên srv có 2 tab', await doiTab(2));
  execSync(`lsof -nP -a -c sshd -iTCP:${SSHD} -sTCP:ESTABLISHED -t | xargs kill -9`);
  for (let i = 0; i < 40 && !await k.locator('#t-noi').isVisible(); i++) await ngu(300);
  kiem('AC-27', 'đứt thì báo và mọi tab có dấu đứt', await k.locator('#t-noi').isVisible() && await k.locator('#ttabs .ttab.dut').count() === 2, String(await k.locator('#ttabs .ttab.dut').count()));
  await k.locator('#t-noi').click(); await ngu(6000);
  kiem('AC-27', 'Reconnect đưa cả hai tab về', !await k.locator('#t-noi').isVisible() && await k.locator('#ttabs .ttab.dut').count() === 0);
  await go('echo NOI-LAI-TAB'); const f2 = await doiTerm('srv');
  kiem('AC-27', 'gõ được sau khi nối lại', (await man(f2)).includes('NOI-LAI-TAB'));

  // Host không phải Linux
  await bam('Meta+Shift+KeyL', 1200);
  kiem('AC-28', 'Host không phải Linux thì báo và giữ Cây tệp', (await k.locator('#bao').textContent()).includes('not Linux'), await k.locator('#bao').textContent());

  // Dọn: Ngắt không để lại gì
  for (const h of ['srv', 'lnx']) await p.evaluate((host) => fetch('/ssh/tat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ host }) }), h);
  await ngu(1500);
  const sau = xa('lnx', 'ps -u thu -o tty=,comm= | grep -c pts; true').trim();
  kiem('AC-27', 'ngắt xong không còn shell nào trên Host', sau === '0', sau);
  let conMaster = true; try { execSync(`${T}/ssh-test -o ControlPath=${T}/dk/%n -O check lnx 2>/dev/null`); } catch { conMaster = false; }
  kiem('AC-27', 'ngắt xong master đã dừng', !conMaster);
  kiem('AC-27', 'ngắt xong không còn dấu đứt', fs.readdirSync(path.join(T, 'dk')).filter((x) => x.startsWith('dut-')).length === 0);
  // Giao diện tiếng Anh: quét chữ, title, aria-label, placeholder ở cả bốn trang, kể cả phần đang ẩn
  const VI = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
  for (const duongTrang of ['', 'jenkins', 'secret', 'ssh']) {
    const q = await c.newPage(); await q.goto(URL_ + duongTrang); await ngu(900);
    const sot = await q.evaluate((nguon) => { const vi = new RegExp(nguon, 'i'), ra = []; const di = (n) => { if (['SCRIPT', 'STYLE', 'IFRAME'].includes(n.tagName)) return; for (const a of ['title', 'aria-label', 'placeholder']) if (vi.test(n.getAttribute(a) || '')) ra.push(n.getAttribute(a)); for (const x of n.childNodes) { if (x.nodeType === 3 && vi.test(x.textContent)) ra.push(x.textContent.trim()); else if (x.nodeType === 1) di(x); } }; di(document.documentElement); return ra; }, VI.source);
    kiem('AC-32', `trang /${duongTrang} không còn chữ tiếng Việt`, sot.length === 0 && await q.evaluate(() => document.documentElement.lang) === 'en', sot.slice(0, 4).join(' | ').slice(0, 160));
    await q.close();
  }
  kiem('AC-1x', 'không có lỗi JS', loi.length === 0, loi.join(' | ').slice(0, 300));
  await c.close(); await b.close(); console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
})().catch(async (e) => { console.log('VO', e.message.slice(0, 400)); await dong(); process.exit(4); });

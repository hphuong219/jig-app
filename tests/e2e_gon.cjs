// Bấm thật đợt thiết kế gọn: menu tệp, Bảng lệnh, Disconnect, theme terminal, cửa sổ hẹp. Chạy trên Mac, Chrome headless cổng 9222, cầu THỬ.
// T=<thư mục thử> E2E_URL=http://127.0.0.1:<cổng>/ node tests/e2e_gon.cjs
const fs = require('fs'); const path = require('path');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const T = process.env.T, URL_ = process.env.E2E_URL || 'http://127.0.0.1:8311/';
if (!T || /:8301/.test(URL_)) { console.log('Thiếu T hoặc đang trỏ cầu thật'); process.exit(2); }
const CONF = path.join(T, 'nha/du-an/nginx.conf');
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`); if (!dung) hong++; };
setTimeout(() => { console.log('HONG hết giờ'); process.exit(3); }, 120000).unref();
let dong = async () => {};
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); dong = () => c.close().catch(() => {});
  for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8') });
  const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe');
  await p.evaluate(async () => { const k = await (await fetch('/ssh/trang-thai')).json(); for (const h of Object.keys(k.phien)) await fetch('/ssh/tat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ host: h }) }); });
  await p.reload(); await p.waitForSelector('#ssh-khung iframe'); await ngu(1500);
  const k = p.frameLocator('#ssh-khung iframe');
  const conTro = () => k.locator('body').evaluate(() => { const a = document.activeElement; return { chu: a.textContent, nguy: a.classList.contains('nguy'), trinh: !!(a.closest && a.closest('.cm-editor')) }; });
  const bam = async (x, ms = 350) => { await p.keyboard.press(x); await ngu(ms); };
  const doiTerm = async () => { for (let i = 0; i < 50; i++) { const e = await k.locator('#khung>iframe[data-h="srv"]').elementHandle({ timeout: 800 }).catch(() => null); const f = e && await e.contentFrame(); if (f && await f.evaluate(() => !!window.term).catch(() => false)) return f; await ngu(200); } throw new Error('không có terminal'); };
  // Chrome dùng chung có lúc chậm chuyển con trỏ: chờ ô của Bảng lệnh có con trỏ rồi mới gõ, kẻo chữ rơi vào trình soạn.
  const doi = async (ham, x) => { for (let i = 0; i < 40; i++) { if (await p.evaluate(ham, x)) return; await ngu(100); } throw new Error('hết giờ chờ Bảng lệnh'); };
  const moBang = async () => { await p.keyboard.press('Meta+Shift+KeyP'); await doi(() => document.activeElement === document.querySelector('#bang-o') && !document.querySelector('#bang').hidden); };
  const lenh = async (t) => { await moBang(); await p.keyboard.type(t); await doi((x) => ((document.querySelector('.bang-dong.dang') || {}).textContent || '').includes(x), t); await p.keyboard.press('Enter'); await ngu(500); };

  // Trạng thái rỗng
  kiem('AC-57', 'chưa có Host thì có gợi ý phím', (await k.locator('#r-phim').textContent()).includes('⌘O') && await k.locator('#r-phim').isVisible());
  kiem('AC-57', 'thanh bên chỉ là thanh icon khi chưa mở Host', (await p.locator('aside').boundingBox()).width <= 45, String((await p.locator('aside').boundingBox()).width));

  await bam('Meta+KeyO'); await p.keyboard.type('srv'); await ngu(200); await p.keyboard.press('Enter');
  let t = await doiTerm(); await ngu(1600);

  // Hàng tab và số dòng
  kiem('AC-57', 'tab terminal nằm chung thanh với tab Host', await k.locator('#dau #ttabs').count() === 1);
  const dong1 = await t.evaluate(() => term.rows);
  kiem('AC-57', 'chỉ terminal: tối thiểu 50 dòng ở cửa sổ cao 800', dong1 >= 50, String(dong1));
  kiem('AC-57', 'không có phủ cỡ khi đổi kích thước', await t.evaluate(() => !document.querySelector('.xterm-overlay')));

  // Disconnect nằm trong menu Session (FR-64)
  await k.locator('#t-menu').click(); await ngu(150);
  kiem('AC-118', 'menu Session có Disconnect và End on Host, mỗi mục một dòng hậu quả', await k.locator('#m-phien [data-lam=ngat] .muc-ta').isVisible() && await k.locator('#m-phien [data-lam=het] .muc-ta').isVisible());
  await p.keyboard.press('Escape'); await ngu(150);

  // Tệp
  await p.fill('#st-duong', 'du-an'); await p.press('#st-duong', 'Enter'); await ngu(700);
  await p.locator('#st-ds .st-hang', { hasText: 'nginx.conf' }).click(); await k.locator('.trang.hien .cm-content').waitFor(); await ngu(500);
  const thanh = () => k.locator('#ed-dau>.trang-dau>button:visible, #ed-dau>.trang-dau .cong button:visible');
  kiem('AC-57', 'tệp chưa sửa: thanh chỉ có một nút', await thanh().count() === 1, (await thanh().allTextContents()).join());
  const them = k.locator('#ed-dau>.trang-dau [aria-haspopup]'), menu = k.locator('#ed-dau>.trang-dau .them');
  await them.click(); await ngu(150);
  kiem('AC-57', 'menu có đủ thao tác', ['Find', 'Wrap', 'Smaller Text', 'Larger Text', 'Download', 'Reload from Host'].every((x, i, a) => a.length === 6) && (await menu.locator('button').allTextContents()).join() === 'Find,Wrap,Smaller Text,Larger Text,Download,Reload from Host', (await menu.locator('button').allTextContents()).join());
  await p.keyboard.press('ArrowDown'); await ngu(60);
  kiem('AC-57', 'phím mũi tên đi trong menu', (await conTro()).chu === 'Wrap');
  await p.keyboard.press('Escape'); await ngu(150);
  kiem('AC-57', 'Esc đóng menu, con trỏ về trình soạn', !await menu.isVisible() && (await conTro()).trinh);
  await them.click(); await ngu(100); await k.locator('.trang.hien .cm-content').click({ position: { x: 300, y: 200 } }); await ngu(120);
  kiem('AC-57', 'bấm ra ngoài đóng menu', !await menu.isVisible());

  // Bảng lệnh tới được thao tác trong menu
  const co = () => p.evaluate(() => getComputedStyle(document.querySelector('#ssh-khung iframe').contentDocument.documentElement).getPropertyValue('--cm-co').trim());
  const co0 = await co(); await lenh('Increase Editor'); const co1 = await co();
  await lenh('Decrease Editor');
  kiem('AC-57', 'Bảng lệnh đổi được cỡ chữ', co0 !== co1 && await co() === co0, `${co0} ${co1}`);
  const nutWrap = k.locator('#ed-dau>.trang-dau .them button', { hasText: 'Wrap' }); const w0 = await nutWrap.getAttribute('aria-pressed');
  await lenh('Toggle Word Wrap');
  kiem('AC-57', 'Bảng lệnh đổi được Wrap', await nutWrap.getAttribute('aria-pressed') !== w0);
  await lenh('Toggle Word Wrap');

  // FR-21 qua menu và qua Bảng lệnh
  const nd = fs.readFileSync(CONF, 'utf8');
  await k.locator('.trang.hien .cm-content').click(); await p.keyboard.press('Meta+ArrowDown').catch(() => {}); await p.keyboard.type('#gon'); await ngu(250);
  kiem('AC-57', 'tệp có sửa: Save hiện', await k.locator('#ed-dau>.trang-dau button', { hasText: 'Save' }).isVisible());
  const co_chu = () => k.locator('.trang.hien .cm-content').textContent().then((x) => x.includes('#gon'));
  await moBang(); await p.keyboard.type('Get File'); await ngu(120); await p.keyboard.press('Enter'); await ngu(150);
  // FR-69 (AC-126): câu hỏi là hộp thoại của FR-64, nút Discard Changes không chọn sẵn nên Enter là Cancel; phải Tab tới nút mới bỏ chữ.
  const hoi = k.locator('#hop'), ct = await conTro();
  await p.keyboard.press('Enter'); await ngu(60);
  kiem('AC-57', 'Enter trong 600 ms không vượt xác nhận', await co_chu());
  kiem('AC-126', 'lệnh Reload File from Host mở hộp thoại, chưa bỏ chữ', await hoi.isVisible() && (await k.locator('#hop-tua').textContent()).startsWith('Discard your changes'));
  kiem('AC-126', 'con trỏ nằm ở Cancel, không ở nút bỏ chữ', ct.chu === 'Cancel', JSON.stringify(ct));
  await p.keyboard.press('Escape'); await ngu(150);
  kiem('AC-57', 'Esc huỷ, giữ chữ', await co_chu() && !await hoi.isVisible());
  await lenh('Reload File from Host'); await ngu(750); await p.keyboard.press('Enter'); await ngu(300);
  kiem('AC-126', 'Enter sau 600 ms là Cancel, giữ chữ', await co_chu() && !await hoi.isVisible());
  await lenh('Reload File from Host'); await ngu(750); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await ngu(900);
  kiem('AC-57', 'Tab tới Discard Changes rồi Enter thì đọc lại từ Host', !await co_chu() && !await menu.isVisible());
  kiem('AC-57', 'không ghi gì lên Host', fs.readFileSync(CONF, 'utf8') === nd);

  // Tệp ẩn, đường dẫn dài
  const soHang = () => p.locator('#st-ds .st-hang').count(); await p.fill('#st-duong', path.join(T, 'nha')); await p.press('#st-duong', 'Enter'); await ngu(700);
  const h0 = await soHang(); await lenh('Toggle Hidden Files');
  kiem('AC-57', 'Bảng lệnh bật được tệp ẩn', await soHang() > h0, `${h0} ${await soHang()} ${await p.evaluate(() => [document.querySelector('#st-an').checked, document.activeElement.id, document.querySelector('#bang').hidden, document.querySelector('#bang-o').value].join('/'))}`);
  await lenh('Toggle Hidden Files');
  kiem('AC-57', 'ô đường dẫn hiện phần cuối', await p.evaluate(() => { const o = document.querySelector('#st-duong'); return o.scrollWidth > o.clientWidth && o.scrollLeft + o.clientWidth >= o.scrollWidth - 2; }));

  // Chia: thanh tab terminal thành đầu Panel. Con trỏ terminal ở đáy là ca làm trang ttyd cuộn mất khi Panel thu lại.
  await k.locator('#tabs .tab-ten').first().click(); await ngu(400); await k.locator('#khung>iframe.hien').click().catch(() => {}); await p.keyboard.type('seq 1 90\n'); await ngu(900);
  // scrollback=0: xterm không giữ lịch sử, lăn chuột phải tới tmux và vẫn xem lại được.
  const dinh = () => t.evaluate(() => { const b = term.buffer.active; return b.getLine(b.viewportY).translateToString(true).trim(); });
  const d0 = await dinh(); const khungT = await k.locator('#khung>iframe.hien').boundingBox();
  await p.mouse.move(khungT.x + 200, khungT.y + 200); for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, -120); await ngu(40); } await ngu(500);
  const d1 = await dinh(); kiem('AC-58', 'lăn chuột trong terminal xem lại được lịch sử qua tmux', d0 !== d1, `${d0} -> ${d1}`);
  await p.keyboard.press('q'); await ngu(400);
  await k.locator('#tabs .tab-ten').nth(1).click(); await ngu(600);
  await bam('Meta+KeyJ', 900);
  const vi = await t.evaluate(() => { const s = document.querySelector('.xterm-screen').getBoundingClientRect(); return { top: Math.round(s.top), cuon: document.body.scrollTop + document.documentElement.scrollTop, cao: innerHeight, day: Math.round(s.bottom) }; });
  kiem('AC-57', 'Cmd+J với terminal đầy: dòng đầu không bị cắt, terminal nằm trong khung', vi.cuon === 0 && vi.top >= 0 && vi.day <= vi.cao, JSON.stringify(vi));
  kiem('AC-57', 'chia: tab terminal về đầu Panel', await k.locator('#khung>#ttabs').count() === 1);
  const r2 = await t.evaluate(() => term.rows); kiem('AC-57', 'chia: tối thiểu 22 dòng', r2 >= 22, String(r2));
  await bam('Meta+KeyJ', 500);
  kiem('AC-57', 'tắt Panel: tab terminal về chung thanh, thấy được khi đang xem tệp', await k.locator('#dau #ttabs .ttab').first().isVisible());
  kiem('AC-57', 'đang xem tệp: tab terminal không ở trạng thái chọn', await k.locator('#ttabs .ttab[aria-selected="true"]').count() === 0);
  await k.locator('#ttabs .ttab .tab-ten').first().click(); await ngu(500);
  kiem('AC-57', 'bấm tab terminal từ tệp: về terminal, không chia, không cần bấm Host', await k.locator('#khung>iframe.hien').count() === 1 && !await k.locator('.trang.hien').count() && !await k.locator('#khung.chia').count());

  // Theme terminal theo app. Đổi theme lúc đang chạy đo ở WebKit thật, tests/wk_do.swift, vì Chrome dùng chung không áp giả lập vào iframe.
  const nen = () => p.evaluate(() => getComputedStyle(document.querySelector('#ssh-khung iframe').contentDocument.documentElement).getPropertyValue('--surface').trim());
  const bg = () => t.evaluate(() => term.options.theme.background);
  const n1 = await nen(); kiem('AC-58', 'terminal cùng nền với app', await bg() === n1, `${await bg()} ${n1}`);

  // Cửa sổ hẹp
  await p.setViewportSize({ width: 900, height: 800 }); await ngu(900);
  const tran = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  kiem('AC-57', '900 px: không tràn ngang', tran[0] <= tran[1], tran.join());
  kiem('AC-57', '900 px: Disconnect vẫn thấy', await ngat.isVisible());
  await p.setViewportSize({ width: 820, height: 520 }); await ngu(900);
  kiem('AC-57', 'cỡ tối thiểu 820x520: Cây tệp và terminal còn dùng được', await p.locator('#st-duong').isVisible() && await t.evaluate(() => term.cols >= 60 && term.rows >= 20), await t.evaluate(() => term.cols + 'x' + term.rows));
  kiem('AC-1x', 'không có lỗi JS', loi.length === 0, loi.join(' | ').slice(0, 200));
  await p.evaluate(() => fetch('/ssh/tat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"host":"srv"}' }));
  await c.close(); await b.close(); console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
})().catch(async (e) => { console.log('VO', e.message.slice(0, 350)); await dong(); process.exit(4); });

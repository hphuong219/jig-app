// Bấm thật Cây tệp và các thao tác tệp, trên cả Linux (lnx) và macOS (srv). Chạy trên Mac, Chrome headless cổng 9222, cầu THỬ.
// T=<thư mục thử> E2E_URL=http://127.0.0.1:8611/ HOSTS='lnx=/home/thu/k6/cay srv=<T>/nha/cay' node tests/e2e_cay.cjs
const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const T = process.env.T, URL_ = process.env.E2E_URL || 'http://127.0.0.1:8311/';
if (!T || /:8301/.test(URL_)) { console.log('Thiếu T hoặc đang trỏ cầu thật'); process.exit(2); }
const HOSTS = (process.env.HOSTS || `lnx=/home/thu/k6/cay srv=${T}/nha/cay`).split(' ').map((x) => x.split('='));
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`); if (!dung) hong++; };
setTimeout(() => { console.log('HONG hết giờ'); process.exit(3); }, 420000).unref();
const xa = (h, lenh) => execSync(`${T}/ssh-test ${h} sh -s 2>/dev/null`, { input: lenh, encoding: 'utf8', timeout: 20000 });
let dong = async () => {};
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); dong = () => c.close().catch(() => {});
  for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8') });
  await c.addInitScript({ content: "window.__chep=[];try{Object.defineProperty(navigator,'clipboard',{value:{writeText:async(t)=>{window.__chep.push(t)}}})}catch(e){}" });
  const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message)); p.on('dialog', (d) => d.accept());
  const hoiCau = []; p.on('request', (r) => { if (/\/ssh\/(tai-ve|thu-muc)$/.test(r.url())) hoiCau.push([r.url().split('/').pop(), JSON.parse(r.postData() || '{}')]); });
  await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe');
  const k = p.frameLocator('#ssh-khung iframe');
  await ngu(1500);
  const bam = async (x, ms = 400) => { await p.keyboard.press(x); await ngu(ms); };
  const doiTerm = async (h) => { for (let i = 0; i < 50; i++) { const e = await k.locator(`#khung>iframe[data-h="${h}"]`).elementHandle({ timeout: 1000 }).catch(() => null); const f = e && await e.contentFrame(); if (f && await f.evaluate(() => !!window.term).catch(() => false)) return f; await ngu(200); } throw new Error('không có terminal ' + h); };
  const moHost = async (h) => { await bam('Meta+KeyO'); await p.keyboard.type(h); await ngu(200); await p.keyboard.press('Enter'); const t = await doiTerm(h); await ngu(1500); return t; };
  const duong = () => p.inputValue('#st-duong');
  const doi = async (ham, ms = 6000) => { for (let i = 0; i < ms / 100; i++) { if (await ham()) return true; await ngu(100); } return false; };
  const hangs = () => p.$$eval('#st-ds .st-hang', (n) => n.map((x) => ({ d: x.dataset.duong, mo: x.getAttribute('aria-expanded'), le: parseFloat(getComputedStyle(x).paddingLeft) })));
  const co = async (d) => (await hangs()).some((x) => x.d === d);
  const hang = async (d) => (await hangs()).find((x) => x.d === d);
  const doiHang = (d) => doi(() => co(d));
  const bamHang = async (d, tuy = {}) => { for (let i = 0; ; i++) { try { const e = await p.evaluateHandle((x) => [...document.querySelectorAll('#st-ds .st-hang')].find((n) => n.dataset.duong === x), d); return await e.asElement().click({ timeout: 2000, ...tuy }); } catch (l) { if (i > 3) throw new Error('không bấm được ' + d + ': ' + l.message); await ngu(300); } } };
  const chonHang = async (d) => { await p.evaluate((x) => [...document.querySelectorAll('#st-ds .st-hang')].find((n) => n.dataset.duong === x).focus(), d); await ngu(80); };
  const dangO = () => p.evaluate(() => document.activeElement.dataset.duong || document.activeElement.tagName);
  const lenh = async (t) => { await bam('Meta+Shift+KeyP', 250); await p.keyboard.type(t); await ngu(150); await p.keyboard.press('Enter'); await ngu(350); };
  const gapTen = async (ten) => { await p.waitForSelector('input.st-nhap'); await p.keyboard.press('Meta+KeyA'); await p.keyboard.type(ten); await p.keyboard.press('Enter'); await ngu(700); };
  const sanXoa = () => doi(() => p.evaluate(() => !document.querySelector('#hoi-xoa').disabled));
  const chuTab = () => k.locator('.trang.hien .cm-content').textContent();
  const dgTab = () => k.locator('#ed-dau>.trang-dau .dg').textContent();
  const hoiCauDe = (d) => p.evaluate(async (x) => (await (await fetch('/ssh/xoa-hoi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) })).json()), d);
  const coTren = (h, d) => xa(h, `[ -e '${d}' ] && echo CO || echo KHONG`).trim() === 'CO';

  for (const [h, B] of HOSTS) {
    console.log('── ' + h + ' ' + B);
    xa(h, `B='${B}'; rm -rf "$B"; mkdir -p "$B/a/b/c" "$B/.an" "$B/trong" "$B/khoa" "$B/to" "$B/xoa-day/con"
echo sau > "$B/a/b/c/sau.txt"; echo mot > "$B/a/mot.txt"; echo an > "$B/.an/an.txt"; echo tim-cay-day > "$B/a/b/tim.txt"; echo goc > "$B/goc.txt"; echo x > "$B/xoa-day/con/1"; echo x > "$B/xoa-day/2"
echo khoa > "$B/khoa/giu.txt"; echo nl > "$B/dong1
dong2"; echo giu > "$B/dong1"; cd "$B/to"; seq 1 1995 | while read i; do : > f$i; done`);
    const t = await moHost(h);
    await p.fill('#st-duong', B); await p.press('#st-duong', 'Enter'); await doi(async () => (await duong()) === B && await co(B + '/a'));

    // AC-43 mở tại chỗ
    let dem = hoiCau.length;
    await bamHang(B + '/a'); await doiHang(B + '/a/b');
    kiem('AC-43', 'bấm thư mục mở ngay trong cây, gốc không đổi', await duong() === B && await co(B + '/a/mot.txt') && await co(B + '/goc.txt'), await duong());
    kiem('AC-43', 'tải lười: chỉ đọc đúng một cấp', hoiCau.slice(dem).filter((x) => x[0] === 'thu-muc').length === 1, String(hoiCau.slice(dem).length));
    kiem('AC-43', 'cấp sâu thụt lề hơn cấp trên', (await hang(B + '/a/b')).le > (await hang(B + '/a')).le, `${(await hang(B + '/a')).le} ${(await hang(B + '/a/b')).le}`);
    kiem('AC-43', 'hàng báo trạng thái mở', (await hang(B + '/a')).mo === 'true' && (await hang(B + '/a/b')).mo === 'false');
    await chonHang(B + '/a/b'); await bam('ArrowRight', 150); await doiHang(B + '/a/b/c');
    kiem('AC-43', 'phím phải mở thư mục, con trỏ ở lại', await dangO() === B + '/a/b', await dangO());
    await bam('ArrowRight', 150);
    kiem('AC-43', 'phím phải lần hai vào con đầu', await dangO() === B + '/a/b/c', await dangO());
    await bam('ArrowRight', 150); await doiHang(B + '/a/b/c/sau.txt'); await bam('ArrowRight', 150);
    kiem('AC-43', 'xuống tới tệp ở cấp sâu', await dangO() === B + '/a/b/c/sau.txt', await dangO());
    await bam('ArrowRight', 150);
    kiem('AC-43', 'phím phải trên tệp không làm gì', await dangO() === B + '/a/b/c/sau.txt');
    await bam('ArrowLeft', 150);
    kiem('AC-43', 'phím trái trên tệp về thư mục cha', await dangO() === B + '/a/b/c', await dangO());
    await bam('ArrowLeft', 300);
    kiem('AC-43', 'phím trái trên thư mục mở thì gập', !await co(B + '/a/b/c/sau.txt') && await dangO() === B + '/a/b/c', await dangO());
    await bam('ArrowLeft', 150);
    kiem('AC-43', 'phím trái trên thư mục gập về cha', await dangO() === B + '/a/b', await dangO());
    await bam('ArrowDown', 150);
    kiem('AC-43', 'phím xuống đi theo hàng đang hiện', await dangO() === B + '/a/b/c', await dangO());
    await bam('ArrowRight', 300); await doiHang(B + '/a/b/c/sau.txt'); await bamHang(B + '/a'); await doi(async () => !await co(B + '/a/b'));
    await bamHang(B + '/a'); await doiHang(B + '/a/b/c/sau.txt');
    kiem('AC-43', 'gập rồi mở lại giữ cấp trong như VS Code', await co(B + '/a/b/c/sau.txt'));
    await chonHang(B + '/a/b/c/sau.txt'); await bam('Space', 900);
    kiem('AC-43', 'Space mở tệp ở cấp sâu đúng đường dẫn', (await dgTab()) === B + '/a/b/c/sau.txt', await dgTab());
    await bamHang(B + '/a/mot.txt'); await ngu(900);
    kiem('AC-43', 'bấm tệp ở cấp sâu mở đúng tệp', (await dgTab()) === B + '/a/mot.txt' && (await chuTab()).includes('mot'));
    kiem('AC-43', 'tệp đang mở được tô ở đúng hàng', await p.$$eval('#st-ds .st-dong.dang .st-hang', (n) => n.map((x) => x.dataset.duong).join()) === B + '/a/mot.txt');

    // AC-44 không làm hỏng các việc cũ
    xa(h, `echo moi > '${B}/a/b/c/them.txt'`);
    await p.click('#st-moi'); await doiHang(B + '/a/b/c/them.txt');
    kiem('AC-44', 'làm mới giữ thư mục đang mở và thấy tệp mới ở cấp sâu', (await hang(B + '/a')).mo === 'true' && (await hang(B + '/a/b/c')).mo === 'true' && await co(B + '/a/b/c/them.txt'));
    xa(h, `rm -rf '${B}/a/b/c'`);
    await p.click('#st-moi'); await doi(async () => !await co(B + '/a/b/c'));
    kiem('AC-44', 'thư mục mất trên Host thì làm mới không báo lỗi, không còn hàng', !await co(B + '/a/b/c') && await duong() === B);
    xa(h, `mkdir -p '${B}/a/b/c'; echo sau > '${B}/a/b/c/sau.txt'`);
    await p.click('#st-moi'); await doiHang(B + '/a/b/c');
    kiem('AC-44', 'dựng lại thư mục thì hiện gập', (await hang(B + '/a/b/c')).mo === 'false');
    await bamHang(B + '/a/b/c'); await doiHang(B + '/a/b/c/sau.txt');
    kiem('AC-44', 'tệp ẩn mặc định không hiện', !await co(B + '/.an'));
    await p.check('#st-an'); await doiHang(B + '/.an');
    await bamHang(B + '/.an'); await doiHang(B + '/.an/an.txt');
    kiem('AC-44', 'Show hidden files hiện và mở được thư mục ẩn', await co(B + '/.an/an.txt'));
    await p.uncheck('#st-an'); await doi(async () => !await co(B + '/.an'));
    kiem('AC-44', 'tắt Show hidden files thì mất cả cây con ẩn', !await co(B + '/.an/an.txt') && await co(B + '/a/b/c/sau.txt'));
    await bamHang(B + '/a/b/c/sau.txt', { button: 'right' }); await ngu(200);
    kiem('AC-44', 'menu chuột phải có đủ lệnh trên tệp', (await p.locator('#menu-cay button:visible').allTextContents()).join('|') === 'New File|New Folder|Upload Files|RenameF2|Delete⌘⌫|Copy Path⌘⌥C', (await p.locator('#menu-cay button:visible').allTextContents()).join('|'));
    await p.click('#menu-chep'); await ngu(200);
    kiem('AC-44', 'Copy Path ở cấp sâu ra đúng đường dẫn đầy đủ', (await p.evaluate(() => window.__chep.at(-1))) === B + '/a/b/c/sau.txt', await p.evaluate(() => window.__chep.at(-1)));
    await chonHang(B + '/a/b'); await bam('Meta+Alt+KeyC', 250);
    kiem('AC-44', 'Option+Cmd+C chép thư mục ở cấp sâu', (await p.evaluate(() => window.__chep.at(-1))) === B + '/a/b');
    dem = hoiCau.length;
    await p.evaluate((x) => { const r = [...document.querySelectorAll('#st-ds .st-hang')].find((n) => n.dataset.duong === x); r.parentNode.querySelector('.st-tai').click(); }, B + '/a/b/c/sau.txt'); await ngu(500);
    const ve = hoiCau.slice(dem).find((x) => x[0] === 'tai-ve');
    kiem('AC-44', 'tải về trên hàng ở cấp sâu đúng đường dẫn', ve && ve[1].duong === B + '/a/b/c/sau.txt' && !ve[1].thu_muc, JSON.stringify(ve));
    dem = hoiCau.length;
    await p.evaluate((x) => { const r = [...document.querySelectorAll('#st-ds .st-hang')].find((n) => n.dataset.duong === x); r.parentNode.querySelector('.st-tai').click(); }, B + '/a/b'); await ngu(500);
    const ve2 = hoiCau.slice(dem).find((x) => x[0] === 'tai-ve');
    kiem('AC-44', 'tải thư mục ở cấp sâu đúng đường dẫn', ve2 && ve2[1].duong === B + '/a/b' && ve2[1].thu_muc === true, JSON.stringify(ve2));
    const tepLen = path.join(T, 'len cây.txt'); fs.writeFileSync(tepLen, 'noi dung len');
    await bamHang(B + '/a/b', { button: 'right' }); await ngu(200);
    kiem('AC-44', 'menu trên thư mục có Set as Tree Root', await p.locator('#menu-goc').isVisible());
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 4000 }), p.click('#menu-len')]); await fc.setFiles(tepLen);
    await doi(() => co(B + '/a/b/len cây.txt'));
    kiem('AC-44', 'tải lên từ hàng vào đúng thư mục ở cấp sâu', xa(h, `cat '${B}/a/b/len cây.txt'`).trim() === 'noi dung len' && await co(B + '/a/b/len cây.txt'));
    await chonHang(B + '/a/mot.txt'); await p.setInputFiles('#st-tep', tepLen); await ngu(200);
    await doi(() => co(B + '/a/len cây.txt'), 1500);
    await bamHang(B + '/trong'); await doi(async () => (await p.textContent('#st-ds')).includes('This folder is empty.'));
    kiem('AC-44', 'thư mục rỗng nói rõ ngay trong cây', (await p.textContent('#st-ds')).includes('This folder is empty.'));
    await bamHang(B + '/trong');
    await bam('Meta+KeyP', 900); await p.keyboard.type('sau.txt'); await ngu(400);
    kiem('AC-45', 'Cmd+P tìm từ gốc của cây, thấy tệp ở cấp sâu', (await p.textContent('#bang-ds')).includes('sau.txt') && (await p.textContent('#bang-ds')).includes('a/b/c'), (await p.textContent('#bang-ds')).slice(0, 80));
    await p.keyboard.press('Escape'); await ngu(250);
    await bam('Meta+Shift+KeyF', 300);
    kiem('AC-45', 'Cmd+Shift+F nói rõ tìm trong gốc của cây', (await p.getAttribute('#bang-o', 'placeholder')) === 'Search in ' + B, await p.getAttribute('#bang-o', 'placeholder'));
    await p.keyboard.type('tim-cay-day'); await p.keyboard.press('Enter'); await doi(async () => (await p.textContent('#bang-ds')).includes('tim.txt'));
    kiem('AC-45', 'Cmd+Shift+F mở cây không làm hẹp phạm vi tìm', (await p.textContent('#bang-ds')).includes('a/b/tim.txt'), (await p.textContent('#bang-ds')).slice(0, 80));
    await p.keyboard.press('Escape'); await ngu(250);
    await bamHang(B + '/a/b', { button: 'right' }); await ngu(200); await p.click('#menu-goc'); await doi(async () => (await duong()) === B + '/a/b');
    kiem('AC-45', 'Set as Tree Root đổi gốc, đường dẫn và danh sách theo', await duong() === B + '/a/b' && await co(B + '/a/b/c') && !await co(B + '/goc.txt'));
    await bam('Meta+Shift+KeyF', 300);
    kiem('AC-45', 'Cmd+Shift+F đi theo gốc mới', (await p.getAttribute('#bang-o', 'placeholder')) === 'Search in ' + B + '/a/b');
    await p.keyboard.press('Escape'); await ngu(250);
    await p.click('#st-len'); await doi(async () => (await duong()) === B + '/a'); await p.click('#st-len'); await doi(async () => (await duong()) === B && await co(B + '/goc.txt'));
    kiem('AC-45', 'nút lên thư mục cha vẫn chạy, thư mục đã mở vẫn mở', await duong() === B && (await hang(B + '/a')).mo === 'true', await duong());
    await p.fill('#st-duong', B + '/a/mot.txt'); await p.press('#st-duong', 'Enter'); await doi(async () => (await duong()) === B + '/a'); await ngu(800);
    kiem('AC-45', 'ô đường dẫn: dán đường dẫn tệp vẫn mở tệp', (await dgTab()) === B + '/a/mot.txt' && await duong() === B + '/a');
    await p.fill('#st-duong', B); await p.press('#st-duong', 'Enter'); await doi(async () => (await duong()) === B && await co(B + '/goc.txt'));

    // Reveal
    await k.locator('#tabs .tab-ten').first().click(); await ngu(500);
    await p.keyboard.type(`cd '${B}/a/b'\n`); await ngu(800); await bam('Meta+Shift+KeyL', 1200);
    if (h === 'lnx') { await doi(async () => (await duong()) === B + '/a/b'); kiem('AC-44', 'Reveal đổi gốc tới thư mục của terminal', await duong() === B + '/a/b', `${await duong()} ${await k.locator('#bao').textContent()}`); }
    else kiem('AC-44', 'Host không đọc được thư mục thì giữ nguyên cây', await duong() === B, await duong());
    await p.fill('#st-duong', B); await p.press('#st-duong', 'Enter'); await doi(async () => (await duong()) === B && await co(B + '/goc.txt'));

    // AC-45 trần
    await bamHang(B + '/to'); await doiHang(B + '/to/f1');
    await ngu(1200);
    const so = (await hangs()).length, chu = await p.textContent('#st-ds'), dau = await p.textContent('#st-dem');
    kiem('AC-45', 'cả cây không vượt SSH_TOI_DA_TEP hàng và nói rõ', so === 2000 && chu.includes('Showing the first 2000 items') && dau.includes('list cut'), `${so} ${dau}`);
    await bamHang(B + '/to'); await doi(async () => !await co(B + '/to/f1'));
    kiem('AC-45', 'gập thư mục lớn thì hàng sau nó hiện lại', await co(B + '/trong') && !(await p.textContent('#st-dem')).includes('list cut'));

    // AC-39 tạo
    await chonHang(B + '/a/mot.txt'); await lenh('New File'); await gapTen('tệp mới.txt');
    await doi(async () => (await dgTab().catch(() => '')) === B + '/a/tệp mới.txt');
    kiem('AC-39', 'New File từ Bảng lệnh tạo cạnh mục đang chọn và mở tab', coTren(h, B + '/a/tệp mới.txt') && (await dgTab()) === B + '/a/tệp mới.txt', await dgTab());
    await doiHang(B + '/a/tệp mới.txt');
    kiem('AC-39', 'hàng mới hiện trong cây', await co(B + '/a/tệp mới.txt'));
    await bamHang(B + '/a/b', { button: 'right' }); await ngu(200); await p.click('#menu-moi-tm'); await gapTen('thư mục mới');
    await doiHang(B + '/a/b/thư mục mới');
    kiem('AC-39', 'New Folder từ menu tạo trong thư mục, con trỏ ở hàng mới', xa(h, `[ -d '${B}/a/b/thư mục mới' ] && echo CO`).trim() === 'CO' && await dangO() === B + '/a/b/thư mục mới', await dangO());
    await p.mouse.click(120, 700, { button: 'right' }); await ngu(150);
    await p.keyboard.press('Escape'); await ngu(100);
    await chonHang(B + '/goc.txt'); await lenh('New File'); await gapTen('goc.txt');
    kiem('AC-39', 'trùng tên thì báo ngay tại ô, ô còn mở', (await p.textContent('#st-ds .st-loi').catch(() => '')).includes('already exists') && await p.isVisible('input.st-nhap'));
    await bam('Escape', 300);
    kiem('AC-39', 'Esc bỏ ô, không ghi đè, con trỏ về hàng cũ', xa(h, `cat '${B}/goc.txt'`).trim() === 'goc' && !await p.isVisible('input.st-nhap') && await dangO() === B + '/goc.txt', await dangO());
    await chonHang(B + '/khoa'); xa(h, `chmod 555 '${B}/khoa'`);
    await lenh('New File'); await gapTen('khong-duoc.txt');
    kiem('AC-39', 'lỗi quyền báo câu dễ đọc', (await p.textContent('#st-ds .st-loi').catch(() => '')).includes('You do not have permission'), await p.textContent('#st-ds .st-loi').catch(() => ''));
    await bam('Escape', 300);

    // AC-40 đổi tên
    await bamHang(B + '/a/mot.txt'); await ngu(900);
    await k.locator('.trang.hien .cm-content').click(); await p.keyboard.press('Meta+ArrowDown'); await p.keyboard.type('CHU-DANG-SUA'); await ngu(200);
    kiem('AC-40', 'tab đang có chữ chưa lưu', await k.locator('#tabs .tab.doi[aria-selected="true"]').count() === 1);
    await chonHang(B + '/a/mot.txt'); await bam('F2', 200);
    kiem('AC-40', 'F2 mở ô, chọn phần tên không gồm đuôi', await p.evaluate(() => { const o = document.querySelector('input.st-nhap'); return o && o.value === 'mot.txt' && o.selectionStart === 0 && o.selectionEnd === 3; }));
    await p.keyboard.type('hai'); await p.keyboard.press('Enter'); await doiHang(B + '/a/hai.txt');
    kiem('AC-40', 'tệp trên Host đổi tên, không còn tên cũ', coTren(h, B + '/a/hai.txt') && !coTren(h, B + '/a/mot.txt'));
    kiem('AC-40', 'Tab đi theo tên mới, không mất chữ đang sửa', (await dgTab()) === B + '/a/hai.txt' && (await chuTab()).includes('CHU-DANG-SUA') && (await k.locator('#tabs .tab[aria-selected="true"] .tab-ten').textContent()).includes('hai.txt'), await dgTab());
    await k.locator('.trang.hien .cm-content').click(); await bam('Meta+KeyS', 900);
    kiem('AC-40', 'Cmd+S ghi vào tên mới, không tạo lại tên cũ', xa(h, `cat '${B}/a/hai.txt'`).includes('CHU-DANG-SUA') && !coTren(h, B + '/a/mot.txt'));
    await chonHang(B + '/a/hai.txt'); await bam('Enter', 200);
    kiem('AC-40', 'Enter trên hàng cũng đổi tên', await p.isVisible('input.st-nhap'));
    await p.keyboard.press('Meta+KeyA'); await p.keyboard.type('tệp mới.txt'); await p.keyboard.press('Enter'); await ngu(700);
    kiem('AC-40', 'đổi sang tên của một tab đang mở thì báo tại ô', (await p.textContent('#st-ds .st-loi').catch(() => '')).includes('A tab is open') && coTren(h, B + '/a/hai.txt'));
    await p.keyboard.press('Meta+KeyA'); await p.keyboard.type('b'); await p.keyboard.press('Enter'); await ngu(700);
    kiem('AC-40', 'đổi trùng tên thư mục thì báo tại ô, không chui vào trong', (await p.textContent('#st-ds .st-loi').catch(() => '')).includes('already exists') && coTren(h, B + '/a/hai.txt') && !coTren(h, B + '/a/b/hai.txt'));
    await bam('Escape', 300);
    await bamHang(B + '/a/b/c/sau.txt'); await ngu(900);
    await k.locator('.trang.hien .cm-content').click(); await p.keyboard.type('X'); await ngu(150);
    await chonHang(B + '/a/b'); await bam('F2', 200); await gapTen('bb'); await doiHang(B + '/a/bb/c/sau.txt');
    kiem('AC-40', 'đổi tên thư mục: tab của tệp bên trong đi theo, cây vẫn mở', (await dgTab()) === B + '/a/bb/c/sau.txt' && (await hang(B + '/a/bb/c')).mo === 'true' && (await chuTab()).includes('X'), await dgTab());
    await k.locator('.trang.hien .cm-content').click(); await bam('Meta+KeyS', 900);
    kiem('AC-40', 'lưu tệp trong thư mục vừa đổi tên', xa(h, `cat '${B}/a/bb/c/sau.txt'`).includes('X'));
    await chonHang(B + '/khoa/giu.txt').catch(async () => { await bamHang(B + '/khoa'); await doiHang(B + '/khoa/giu.txt'); await chonHang(B + '/khoa/giu.txt'); });
    await bam('F2', 200); await gapTen('doi.txt');
    kiem('AC-40', 'đổi tên thiếu quyền báo câu dễ đọc, tệp còn nguyên', (await p.textContent('#st-ds .st-loi').catch(() => '')).includes('You do not have permission') && coTren(h, B + '/khoa/giu.txt'));
    await bam('Escape', 300); xa(h, `chmod 755 '${B}/khoa'`);

    // AC-41 xoá
    await chonHang(B + '/goc.txt'); await p.keyboard.press('Meta+Backspace'); await sanXoa();
    kiem('AC-41', 'Cmd+Backspace hỏi và hiện đúng tên', (await p.textContent('#hoi-tua')) === 'Delete “goc.txt”?' && (await p.textContent('#hoi-chi')).includes('cannot be undone'), await p.textContent('#hoi-tua'));
    await p.keyboard.press('Enter'); await ngu(250);
    kiem('AC-41', 'Enter trong 600 ms bị bỏ qua', await p.isVisible('#hoi') && coTren(h, B + '/goc.txt'));
    await ngu(500); await bam('Escape', 300);
    kiem('AC-41', 'Esc huỷ, tệp còn, con trỏ về hàng', !await p.isVisible('#hoi') && coTren(h, B + '/goc.txt') && await dangO() === B + '/goc.txt', await dangO());
    await p.keyboard.press('Meta+Backspace'); await sanXoa(); await p.dblclick('#hoi-xoa'); await ngu(400);
    kiem('AC-41', 'bấm đúp không vượt được', await p.isVisible('#hoi') && coTren(h, B + '/goc.txt'));
    await ngu(400); await bam('Enter', 900);
    kiem('AC-41', 'Enter sau 600 ms xoá thật và cây bỏ hàng', !coTren(h, B + '/goc.txt') && !await co(B + '/goc.txt') && !await p.isVisible('#hoi'));
    kiem('AC-41', 'con trỏ sang hàng kế bên', (await dangO()).startsWith(B + '/'), await dangO());
    await bamHang(B + '/xoa-day', { button: 'right' }); await ngu(200); await p.click('#menu-xoa'); await sanXoa();
    kiem('AC-41', 'thư mục có nội dung nói rõ', (await p.textContent('#hoi-chi')).includes('contains 3 items'), await p.textContent('#hoi-chi'));
    await ngu(700); await p.click('#hoi-xoa'); await ngu(900);
    kiem('AC-41', 'xoá cả thư mục có nội dung', !coTren(h, B + '/xoa-day'));
    await bamHang(B + '/trong', { button: 'right' }); await ngu(200); await p.click('#menu-xoa'); await sanXoa();
    kiem('AC-41', 'thư mục rỗng nói là rỗng', (await p.textContent('#hoi-chi')).includes('empty folder'));
    await bam('Escape', 200);
    await bamHang(B + '/a/hai.txt'); await ngu(800); await k.locator('.trang.hien .cm-content').click(); await p.keyboard.type('Z'); await ngu(200);
    await chonHang(B + '/a/hai.txt'); await lenh('Delete'); await sanXoa(); await ngu(700); await bam('Enter', 900);
    await k.locator('#tabs .tab-ten', { hasText: 'hai.txt' }).click(); await ngu(300);
    kiem('AC-41', 'tab chưa lưu của tệp vừa xoá báo theo FR-13, giữ chữ', (await k.locator('#ed-dau>.trang-dau .goi').textContent()) === 'File no longer on the Host' && (await chuTab()).includes('CHU-DANG-SUA'), await k.locator('#ed-dau>.trang-dau .goi').textContent());
    await k.locator('.trang.hien button', { hasText: 'Recreate' }).click(); await ngu(900);
    kiem('AC-41', 'Recreate tạo lại đúng chữ đang sửa', xa(h, `cat '${B}/a/hai.txt'`).includes('CHU-DANG-SUA'));
    await p.click('#st-moi'); await doiHang(B + '/a/hai.txt');
    const nha = xa(h, 'cd; pwd -P').trim();
    for (const d of ['/', '', '//', nha, nha + '/', path.dirname(nha)]) { const r = await hoiCauDe({ host: h, duong: d }); kiem('AC-41', `từ chối "${d}"`, !!r.loi && !r.ma, r.loi); }
    const lo = await p.evaluate(async (x) => (await (await fetch('/ssh/xoa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) })).json()), { host: h, ma: 'gia' });
    kiem('AC-41', 'không có mã thì cầu không xoá', !!lo.loi, lo.loi);

    // AC-42 tên lạ qua đúng ô gõ
    kiem('AC-42', 'tên có xuống dòng là một hàng riêng, không nhầm tệp trùng phần đầu', await co(B + '/dong1\ndong2') && await co(B + '/dong1'));
    await chonHang(B + '/dong1\ndong2'); await p.keyboard.press('Meta+Backspace'); await sanXoa();
    kiem('AC-42', 'hộp xác nhận hiện đúng tên có xuống dòng', (await p.textContent('#hoi-tua')) === 'Delete “dong1\ndong2”?');
    await ngu(700); await bam('Enter', 900);
    kiem('AC-42', 'xoá đúng tệp có xuống dòng, tệp trùng phần đầu còn', xa(h, `cat '${B}/dong1'`).trim() === 'giu' && !await co(B + '/dong1\ndong2') && await co(B + '/dong1'));
    for (const t of ['a b c', '-rf', "nháy'đơn", 'nháy"kép', '$(touch BAY)', '`touch BAY`', ';touch BAY;', 'chữ Việt đầy đủ']) {
      await chonHang(B + '/khoa'); await lenh('New Folder'); await gapTen(t);
      const d = B + '/khoa/' + t;
      await doiHang(d);
      await chonHang(d); await bam('F2', 200); await p.keyboard.press('Meta+KeyA'); await p.keyboard.type(t + '2'); await p.keyboard.press('Enter');
      const ok = await doiHang(d + '2'); await chonHang(d + '2'); await p.keyboard.press('Meta+Backspace'); await sanXoa();
      const dung = (await p.textContent('#hoi-tua')) === `Delete “${t}2”?`; await ngu(700); await bam('Enter', 700);
      kiem('AC-42', `tạo, đổi tên, xoá: ${t}`, ok && dung && !await co(d + '2'));
    }
    kiem('AC-42', 'không lệnh nào thoát khỏi chuỗi', xa(h, `ls -a '${B}' '${B}/khoa' ~ | grep -c BAY; true`).trim() === '0');
    await p.locator('#hp-lam-nut').click(); await p.locator('#hp-lam [data-lam=ngat]').click(); await ngu(700); await k.locator('#hop [data-lam=ngat]').click().catch(() => {}); await ngu(1500);
    xa(h, `chmod -R u+rwx '${B}' 2>/dev/null; rm -rf '${B}'`);
  }
  kiem('chung', 'không có lỗi JS trên trang', !loi.length, loi.slice(0, 3).join(' | '));
  await dong(); console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
})().catch(async (e) => { console.log('HONG văng', e.message); await dong(); process.exit(1); });

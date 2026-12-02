// Chạy qua tests/e2e_proto.sh (dựng cầu thử, Host "srv", cây mẫu GOC). Nối Chrome của Mac qua CDP 9222, không launch.
// Đo trên trang đã render những chỗ màn SSH phải khớp prototype.html (bảng ở docs/prds/prd-jig-giao-dien-ssh-2026-11-17/doi-chieu.md).
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = process.env.E2E_URL, H = 'srv', MA = process.env.MA || 'không rõ mã';
let GOC = process.env.GOC;
if (!URL_ || !GOC || /:8301/.test(URL_)) { console.log('VO thiếu E2E_URL, GOC hoặc đang trỏ cầu thật'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${MA} ${ten} ${them}`); if (!dung) hong++; };
setTimeout(() => { console.log('HONG hết giờ'); process.exit(3); }, 240000).unref();
// Phép so kiểu dáng chờ tới khi khớp, có hạn CHO_MS, rồi mới chấm (giá trị mong đợi giữ nguyên); hết hạn thì in giá trị đo cuối và theme lúc đó.
// Giá trị mong là của theme sáng; Chrome 9222 dùng chung làm page mất giả lập khi agent khác đóng kết nối (tests/e2e_theme.cjs),
// nên mỗi vòng đo đặt lại theme nếu cần; số lần đặt lại in ra.
// E2E_SAI=faint,select: cố ý mong sai một màu, để chứng minh phép chờ vẫn đỏ được (không dùng ở lượt thật).
const CHO_MS = 3000, SAI = (process.env.E2E_SAI || '').split(',');
const sai = (ma, v) => (SAI.includes(ma) ? 'rgb(1, 2, 3)' : v);
const { giuTheme } = require('./e2e_theme.cjs');
let theme = async () => '', th = null;
const kiemCho = async (ten, do_, mong) => {
  const t0 = Date.now(), m = JSON.stringify(mong); let v;
  const lan0 = th.lan;
  for (;;) { await th.dam(); v = JSON.stringify(await do_().catch((e) => 'LOI ' + e.message)); if (v === m || Date.now() - t0 >= CHO_MS) break; await ngu(100); }
  kiem(ten, v === m, (v === m ? (Date.now() - t0 > 150 ? `khớp sau ${Date.now() - t0} ms` : '') : `đo ${v} mong ${m} sau ${Date.now() - t0} ms ${await theme()}`) + (th.lan > lan0 ? ` (đặt lại theme sáng ${th.lan - lan0} lần)` : ''));
};
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  try {
    const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message));
    await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe'); await ngu(2000);
    const fr = p.frames().find((x) => x.url().includes('/ssh')), k = p.frameLocator('#ssh-khung iframe');
    const st = (loc, f) => loc.evaluate((n, f) => getComputedStyle(n)[f], f);
    th = giuTheme(p, 'light');
    theme = async () => JSON.stringify(await p.evaluate(() => ({ toi: matchMedia('(prefers-color-scheme: dark)').matches, an: document.visibilityState, focus: document.hasFocus() })).catch(() => ({})));
    // Màn rỗng
    await kiemCho('màn rỗng: câu giải thích cỡ thân 14 px, đường dẫn mã không nền', async () => [await st(k.locator('#r-goi'), 'fontSize'), await st(k.locator('#r-goi code'), 'backgroundColor')], ['14px', 'rgba(0, 0, 0, 0)']);
    await kiemCho('màn rỗng: Host không chạy gì chấm --faint', () => st(k.locator('.r-dong .cham').first(), 'backgroundColor'), sai('faint', 'rgb(138, 147, 157)'));
    kiem('màn rỗng: ô tìm lề 12, bo 8', await st(k.locator('#r-tim'), 'paddingLeft') === '12px' && await st(k.locator('#r-tim'), 'borderRadius') === '8px');
    // Mở Host, vào cây mẫu
    await fr.evaluate((h) => moHost(h), H);
    for (let i = 0; i < 60; i++) { if (await fr.evaluate(() => !!document.querySelector('#khung>iframe.hien, #khung>.xt.hien') && !!chon)) break; await ngu(500); }
    await ngu(1500);
    await p.evaluate((g) => document.querySelector('#ssh-khung iframe').contentWindow.postMessage({ ssh: 'tep', lam: 'vao', duong: g }, location.origin), GOC); await ngu(2000);
    GOC = await p.locator('#st-vet').getAttribute('title');  // macOS đổi /tmp thành /private/tmp: lấy đúng đường cầu trả về
    // E2E_QUAY=1: chứng minh phép giữ theme có tác dụng: đóng một kết nối CDP thứ hai giữa chừng, page mất theme sáng, các phép so màu sau vẫn xanh
    { const mat = await th.quay(); if (mat !== null) kiem('chứng minh: đóng một kết nối CDP thứ hai làm page mất theme sáng (các phép sau phải vẫn xanh)', mat === true); }
    const dang = p.locator('aside a.muc.dang');
    await kiemCho('thanh hoạt động: ô rộng 48 cao ≥ 44 có chữ dưới biểu tượng (prototype persona 20/11), nền --select, chữ --accent-ink', async () => { const h = await dang.boundingBox(); return [h.width, h.height >= 44, await dang.locator('.chu').isVisible(), await st(dang, 'backgroundColor'), await st(dang, 'color')]; }, [48, true, true, 'rgb(228, 235, 252)', 'rgb(30, 75, 191)']);
    const dem = p.locator('#n-ssh');
    await kiemCho('thanh hoạt động: huy hiệu số tròn nền --ok chữ --on-ok', async () => [await dem.textContent(), await st(dem, 'backgroundColor'), await st(dem, 'color'), (await dem.boundingBox()).height], ['1', 'rgb(26, 115, 70)', 'rgb(255, 255, 255)', 16]);
    kiem('Explorer: đầu cao 40, breadcrumb cao 30, cây cách breadcrumb 8', (await p.locator('.st-dau').boundingBox()).height === 40 && (await p.locator('#st-vet').boundingBox()).height === 30
      && Math.round((await p.locator('#st-ds').boundingBox()).y - ((await p.locator('#st-vet').boundingBox()).y + 30)) === 8);
    const cuoi = p.locator('#st-vet button:last-child');
    kiem('breadcrumb: đoạn cuối đủ chữ, không co', await cuoi.textContent() === 'du-an' && await cuoi.evaluate((n) => n.scrollWidth <= n.clientWidth));
    const hang = (d) => p.locator(`#st-ds .st-hang[data-duong="${d}"]`);
    const tm = hang(GOC + '/ui');
    await kiemCho('hàng thư mục: mũi, biểu tượng viền màu --accent, tên không đuôi /', async () => [await tm.textContent(), await tm.locator('.st-mui').count(), await st(tm.locator('.st-ic'), 'backgroundColor')], ['ui', 1, 'rgb(36, 87, 214)']);
    kiem('hàng tệp: chỗ mũi để trống, tên thẳng cột với thư mục', Math.round((await hang(GOC + '/VERSION').locator('.st-ten').boundingBox()).x) === Math.round((await tm.locator('.st-ten').boundingBox()).x));
    await tm.click(); await ngu(1500);
    kiem('bấm thư mục: mở ra, mũi xoay, cấp trong thụt 16 px', await tm.getAttribute('aria-expanded') === 'true' && (await st(tm.locator('.st-mui'), 'transform')) !== 'none'
      && parseFloat(await st(hang(GOC + '/ui/token.css'), 'paddingLeft')) - parseFloat(await st(hang(GOC + '/VERSION'), 'paddingLeft')) === 16);
    await hang(GOC + '/README.md').click(); await ngu(2000);
    // AC-188 (FR-91): xem trước Markdown giãn hết bề ngang khung, không còn cột 860 px căn giữa; chênh chỉ là thanh cuộn
    { const khung = await k.locator('iframe.md:visible').first().boundingBox(), body = await k.frameLocator('iframe.md:visible').first().locator('body').evaluate((n) => n.getBoundingClientRect().width);
      kiem('AC-188 xem Markdown: body giãn theo khung (chênh ≤ 12 px)', !!khung && khung.width > 900 && khung.width - body <= 12, `khung ${khung && khung.width} body ${body}`); }
    await hang(GOC + '/Makefile').click(); await ngu(2000);
    await kiemCho('hàng tệp đang mở nền --select', () => p.evaluate(() => { const d = document.querySelector('#st-ds .st-dong.dang'); return d ? [d.querySelector('.st-hang').dataset.duong, getComputedStyle(d).backgroundColor] : ['không có hàng .dang', '']; }), [GOC + '/Makefile', sai('select', 'rgb(228, 235, 252)')]);
    kiem('tab tệp: biểu tượng tệp trước tên, chữ 400', await k.locator('#tabs .tab[aria-selected="true"] .tab-ten').evaluate((n) => getComputedStyle(n, '::before').width) === '16px' && await st(k.locator('#tabs .tab[aria-selected="true"] .tab-ten'), 'fontWeight') === '400');
    await p.mouse.move(700, 300); await ngu(300);
    kiem('tab tệp: × ẩn ở tab không chọn, hiện ở tab đang chọn', await st(k.locator('#tabs .tab:not([aria-selected="true"]) .tab-x'), 'opacity') === '0' && await st(k.locator('#tabs .tab[aria-selected="true"] .tab-x'), 'opacity') === '1');
    // AC-151 thay hàng đường dẫn của AC-160 (dòng 26, 27 ở doi-chieu.md): cỡ và số dòng lên hàng Tab tệp, chữ phụ 12.5 px --muted, dạt phải sát nút, trước cụm Phiên
    const bar = k.locator('#ed-dau>.trang-dau');
    kiem('hàng công cụ tệp trên hàng Tab tệp: chữ 12.5 px, không còn hàng đường dẫn', await st(bar, 'fontSize') === '12.5px' && await k.locator('.trang.hien>.trang-dau:visible').count() === 0);
    const goi = await k.locator('#ed-dau>.trang-dau .tt').boundingBox(), cum = await k.locator('#cum').boundingBox(), tb = await k.locator('#tabs').boundingBox();
    kiem('hàng công cụ tệp: cỡ tệp dạt phải sau tab, trước cụm Phiên', goi.x >= tb.x + tb.width && goi.x + goi.width < cum.x, `${Math.round(tb.x + tb.width)} ${Math.round(goi.x)} ${Math.round(cum.x)}`);
    // Sửa Makefile: chấm ở tab và ở cây; Discard thì mất
    await k.locator('.trang.hien .cm-content').click(); await p.keyboard.press('End'); await p.keyboard.type(' '); await ngu(800);
    kiem('chưa lưu: tab mang lớp doi, chấm 8 px ở chỗ ×, tên không có ●', await k.locator('#tabs .tab.doi').count() === 1 && await k.locator('#tabs .tab.doi .tab-x').evaluate((n) => getComputedStyle(n, '::before').width) === '8px'
      && !(await k.locator('#tabs .tab.doi .tab-ten').textContent()).includes('●'));
    kiem('chưa lưu: chấm --vua cạnh tệp trên cây, đọc được', await hang(GOC + '/Makefile').locator('.st-doi').count() === 1 && await hang(GOC + '/Makefile').getAttribute('aria-label') === 'Makefile, unsaved changes');
    await k.locator('#tabs .tab.doi .tab-x').click(); await ngu(800);
    await k.locator('#hop-nut button', { hasText: 'Discard' }).click(); await ngu(1500);
    kiem('Discard: tab đóng, chấm trên cây mất', await k.locator('#tabs .tab.doi').count() === 0 && await hang(GOC + '/Makefile').locator('.st-doi').count() === 0);
    // Khung terminal đang hiện ở cờ nào cũng vậy: iframe ở ttyd, .xt (xterm.js) ở pty mặc định (AC-185)
    const f = k.locator('#khung>iframe.hien, #khung>.xt.hien').first();
    kiem('terminal lề trong 12/16 px', await st(f, 'paddingTop') === '12px' && await st(f, 'paddingLeft') === '16px' && await st(f, 'paddingBottom') === '12px' && await st(f, 'paddingRight') === '16px', `${await f.evaluate((n) => n.tagName + '.' + n.className)} ${await st(f, 'padding')}`);
    // AC-152: một terminal, Ports không mở thì panel không có hàng tab, tab terminal không hiện; nút + vẫn 28 px ở cụm nổi
    { const noi = await k.locator('#pn.noi').count() === 1, t = noi ? null : (await k.locator('.pn .ttab').first().boundingBox()).height, n = (await k.locator('.pn .nut-moi').boundingBox()).height;
      kiem(noi ? 'panel một terminal: không có tab terminal (AC-152), nút + 28' : 'tab terminal ở panel cao 30, nút + 28', (noi ? await k.locator('.pn .ttab:not(.ttab-cong):visible').count() === 0 : t === 30) && n === 28, `tab ${t} nút ${n}`); }
    kiem('không có lỗi JS', !loi.length, loi.join(' | '));
    await fr.evaluate(async () => { for (const h of Object.keys(PHIEN)) await gui('/ssh/tat', { host: h }); });
  } finally {
    await c.close().catch(() => {});
    if (th) console.log(`info theme: đặt lại theme sáng ${th.lan} lần`);
    console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
  }
})();

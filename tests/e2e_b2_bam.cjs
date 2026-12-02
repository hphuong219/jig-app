// Chạy trên Mac với cầu THỬ (không trỏ 8301), Chrome mở sẵn cổng CDP 9222: node tests/e2e_b2_bam.cjs. Bấm thật trên màn SSH của cầu thử 8321: kéo tab lên/xuống, Cmd+J, + một lần, terminal không mất chữ; AC-151 (hàng công cụ tệp trên hàng Tab tệp), AC-152 (panel một terminal không có hàng tab).
const fs = require('fs');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = process.env.E2E_URL || 'http://127.0.0.1:8321/', H = process.env.E2E_HOST || 'lab-cfm-remote', GOC = process.env.E2E_GOC || '/home/lab-cfm/projects/phuonglh/factory-agent/cfm-devops-console/';
if (/:8301/.test(URL_)) { console.log('Đang trỏ cầu thật 8301'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`); if (!dung) hong++; };
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(require('path').join(__dirname, '..', 'app', f), 'utf8') });
    const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message));
    await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe'); await ngu(2000);
    const fr = p.frames().find((x) => x.url().includes('/ssh')), k = p.frameLocator('#ssh-khung iframe');
    await fr.evaluate((h) => moHost(h), H);
    for (let i = 0; i < 60; i++) { if (await fr.evaluate(() => !!document.querySelector('#khung>iframe.hien') && !!PHIEN[chon])) break; await ngu(500); }
    await ngu(3000);
    const term = async () => { const f = await k.locator('#khung>iframe.hien').elementHandle(); return f.contentFrame(); };
    const chu = async () => (await term()).evaluate(() => { const b = window.term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; });
    const bo = () => fr.evaluate(() => boCuc());
    // AC-150: không còn hàng thanh Phiên; cụm Phiên ở mép phải hàng tab terminal khi chưa có tệp
    const hop = (q) => fr.evaluate((q) => { const n = document.querySelector(q); if (!n || !n.getClientRects().length) return null; const r = n.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; }, q);
    kiem('AC-150', 'không còn #dau và nút Ports trên thanh', await k.locator('#dau').count() === 0 && await k.locator('#t-cong').count() === 0);
    kiem('AC-150', 'chỉ terminal: cụm Phiên ở mép phải hàng của panel, ở đỉnh màn SSH (AC-152: hàng đó nổi ở góc trên phải; FR-62 sửa 25/11: không còn hàng tab Host)', await fr.evaluate(() => document.querySelector('#cum').parentNode.id === 'pn-dau') && (await hop('#pn-dau')).t <= 8 && (await hop('#cum')).r <= (await hop('#pn-dau')).r, JSON.stringify([await hop('#pn-dau'), await hop('#cum')]));
    // AC-152: một terminal, Ports không mở: không có hàng tab của panel, terminal chiếm cả panel; +, Ports, cụm Phiên nổi góc trên phải, bấm được, rê thì rõ
    const noi = () => fr.evaluate(() => { const pn = document.querySelector('#pn'), r = pn.getBoundingClientRect(), d = document.querySelector('#pn-dau').getBoundingClientRect(), fn = document.querySelector('#khung>iframe.hien'), f = fn ? fn.getBoundingClientRect() : { top: NaN, height: NaN }, n = document.querySelector('#ttabs .nut-moi').getBoundingClientRect();
      return { noi: pn.classList.contains('noi'), tmTren: Math.round(f.top - r.top), tmCao: Math.round(f.height), pnCao: Math.round(r.height), dauTren: Math.round(d.top - r.top), dauPhai: Math.round(r.right - d.right), dauCao: Math.round(d.height), nut: [Math.round(n.width), Math.round(n.height)], trung: !!document.elementFromPoint(n.left + n.width / 2, n.top + n.height / 2)?.closest('.nut-moi'), mo: +getComputedStyle(document.querySelector('#pn-dau')).opacity, tabTerm: [...document.querySelectorAll('#ttabs .ttab:not(.ttab-cong)')].filter((x) => x.getClientRects().length).length }; });
    { const a = await noi();
      kiem('AC-152', 'một terminal: không có hàng tab của panel, terminal từ mép trên panel và cao bằng panel', a.noi && a.tmTren === 0 && a.tmCao === a.pnCao && a.tabTerm === 0, JSON.stringify(a));
      kiem('AC-152', 'một terminal: cụm nổi ở góc trên phải, + vùng bấm ≥ 28 px và bấm trúng (nằm trên terminal)', a.dauTren <= 8 && a.dauPhai <= 16 && a.nut[0] >= 28 && a.nut[1] >= 28 && a.trung, JSON.stringify(a));
      const d = await k.locator('#pn-dau').boundingBox(); await p.mouse.move(d.x + d.width / 2, d.y + d.height / 2); await ngu(400); const ro = (await noi()).mo;
      await p.mouse.move(640, 500); await ngu(400);
      kiem('AC-152', 'cụm nổi mờ khi không rê, rõ hẳn khi rê', a.mo < 1 && ro === 1 && (await noi()).mo < 1, `${a.mo} ${ro}`); }
    // Connected: hàng tab không có phần tử trạng thái nào hiện (chỉ Commands và Session ▾), chữ đầy đủ ở dòng đầu menu Session
    const hienCum = () => fr.evaluate(() => [...document.querySelectorAll('#cum *')].filter((n) => n.id && n.getClientRects().length && !n.closest('.an-chu')).map((n) => n.id));
    kiem('AC-150', 'Connected, cột bên đang hiện: cụm chỉ có nút Claude, không chấm, không chữ, không giờ; Session ở ⋯ của hàng Host', JSON.stringify(await hienCum()) === '["t-claude"]', JSON.stringify(await hienCum()));
    await p.locator('#hp-lam-nut').click(); await ngu(200);
    kiem('AC-150', 'dòng đầu menu Session là chữ đầy đủ của Phiên', /^Connected · .* left$/.test(await p.locator('#hp-lam .hp-nhom').textContent()), await p.locator('#hp-lam .hp-nhom').textContent());
    await p.keyboard.press('Escape'); await ngu(150);
    // mở một tệp: bố cục panel, tệp trên terminal dưới
    await fr.evaluate(async (g) => { if (boCuc() === 'editor') doiBo('panel'); await moDuong(g + 'README.md'); }, GOC); await ngu(2000);
    kiem('AC-122', 'mở tệp: thấy cùng lúc tệp và panel terminal', await k.locator('.trang.hien').isVisible() && await k.locator('#khung>iframe.hien').isVisible() && await k.locator('#pn').isVisible());
    kiem('AC-150', 'có tệp: cụm Phiên lên mép phải hàng Tab tệp, hàng này ở đỉnh màn SSH (FR-62 sửa 25/11)', await fr.evaluate(() => document.querySelector('#cum').parentNode.id === 'ed-dau') && (await hop('#ed-dau')).t === 0 && (await hop('#cum')).r <= (await hop('#ed-dau')).r);
    kiem('AC-122', 'không còn tab mang tên Host', (await k.locator('#tabs .tab-ten').allTextContents()).every((t) => !t.includes(H)));
    // AC-151: không còn hàng đường dẫn; cỡ, số dòng, Source/Preview, … lên hàng Tab tệp trước cụm Phiên; đường đầy đủ ở tooltip và dòng đầu menu …
    const thanh = () => fr.evaluate(() => { const o = document.querySelector('#ed-dau'), b = o.querySelector(':scope>.trang-dau'), r = (q) => { const n = typeof q === 'string' ? document.querySelector(q) : q; if (!n || !n.getClientRects().length) return null; const x = n.getBoundingClientRect(); return { l: Math.round(x.left), r: Math.round(x.right), t: Math.round(x.top), b: Math.round(x.bottom), w: Math.round(x.width), h: Math.round(x.height) }; };
      return { gon: ['gon-1', 'gon-2'].filter((c) => o.classList.contains(c)), dau: r(o), bar: b && r(b), tt: b && r(b.querySelector('.tt')), md: b && r(b.querySelector('.nut-md')), mdChu: b && b.querySelector('.nut-md').textContent, them: b && r(b.querySelector('[aria-haspopup]')), cum: r('#cum'), tab: r('#tabs'), tran: document.querySelector('#tabs').scrollWidth > document.querySelector('#tabs').clientWidth + 1, ttChu: b && b.querySelector('.tt').textContent,
        trongTrang: !!document.querySelector('.trang.hien>.trang-dau')?.getClientRects().length, than: r('.trang.hien>.trang-than'), edThan: r('#ed-than') }; });
    { const a = await thanh(), dg = GOC + 'README.md';
      kiem('AC-151', 'mở tệp: không có hàng đường dẫn, thân tệp bắt đầu ngay dưới hàng Tab tệp và cao bằng cả vùng tệp (lấy lại 34 px)', !a.trongTrang && a.than.t === a.dau.b && a.than.h === a.edThan.h && a.dau.h === 38, JSON.stringify([a.dau, a.than, a.edThan]));
      kiem('AC-151', 'cỡ, số dòng, Source, … nằm trên hàng Tab tệp, trước cụm Phiên, không đè tab', !!a.bar && a.bar.t >= a.dau.t && a.bar.b <= a.dau.b && a.bar.r <= a.cum.l + 1 && a.bar.l >= a.tab.r - 1 && /lines?$/.test(a.ttChu) && !!a.md && !!a.them && a.gon.length === 0, JSON.stringify(a));
      kiem('AC-151', 'đường đầy đủ ở tooltip của tab đang chọn', await k.locator('#tabs .tab[aria-selected="true"] .tab-ten').getAttribute('title') === dg);
      await k.locator('#ed-dau .trang-dau [aria-haspopup]').click(); await ngu(200);
      kiem('AC-151', 'dòng đầu menu … là đường đầy đủ, con trỏ ở mục bấm đầu (Find)', (await k.locator('#ed-dau .them > :first-child').textContent()) === dg && await fr.evaluate(() => document.activeElement.textContent) === 'Find', await k.locator('#ed-dau .them > :first-child').textContent());
      await p.keyboard.press('Escape'); await ngu(150); }
    // gõ dấu vào terminal
    const MARK = 'JIG_B2_' + Date.now();
    await k.locator('#khung>iframe.hien').click(); await ngu(300); await p.keyboard.type('echo ' + MARK); await p.keyboard.press('Enter'); await ngu(1500);
    kiem('AC-122', 'terminal nhận chữ gõ', (await chu()).split(MARK).length >= 3);
    await fr.evaluate(() => { document.querySelector('#khung>iframe.hien').__dau = 1; });
    // + một lần bấm (AC-152: + nằm ở cụm nổi khi chỉ có một terminal)
    const so0 = await k.locator('#ttabs .ttab:not(.ttab-cong)').count();
    await k.locator('#ttabs .nut-moi').click(); await ngu(3000);
    const so1 = await k.locator('#ttabs .ttab:not(.ttab-cong)').count();
    kiem('AC-122', '+ thêm terminal trong một lần bấm, tệp vẫn ở trên', so1 === so0 + 1 && await k.locator('.trang.hien').isVisible(), `${so0}→${so1}`);
    { const a = await noi();
      kiem('AC-152', 'thêm terminal thứ hai: hàng tab của panel hiện lại (38 px), terminal ngay dưới nó, iframe không nạp lại', !a.noi && a.dauTren === 0 && a.dauCao === 38 && a.tmTren === 38 && a.tabTerm === 2 && await fr.evaluate(() => [...document.querySelectorAll('#khung>iframe')].some((f) => f.__dau === 1)), JSON.stringify(a)); }
    await k.locator('#ttabs .ttab:not(.ttab-cong) .tab-ten').first().click(); await ngu(2000);
    // kéo tab terminal lên hàng tệp bằng chuột
    await k.locator('#ttabs .ttab:not(.ttab-cong)').first().dragTo(k.locator('#ed-dau')); await ngu(1500);
    kiem('AC-122', 'kéo tab terminal lên hàng tệp: bố cục editor, panel biến mất', await bo() === 'editor' && !await k.locator('#pn').isVisible() && await k.locator('#ed-dau #ttabs').count() === 1);
    kiem('AC-150', 'bố cục editor: nút Terminals to panel và cụm Phiên thấy trọn trong hàng tab', await fr.evaluate(() => { const d = document.querySelector('#ed-dau').getBoundingClientRect(), n = document.querySelector('#ttabs .nut-xuong').getBoundingClientRect(), c = document.querySelector('#cum').getBoundingClientRect(); return n.width > 0 && n.right <= c.left + 1 && c.right <= d.right + 1 && document.elementFromPoint(n.left + n.width / 2, n.top + n.height / 2)?.closest('.nut-xuong'); }));
    kiem('AC-122', 'đổi bố cục không nạp lại iframe ttyd', await fr.evaluate(() => [...document.querySelectorAll('#khung>iframe')].some((f) => f.__dau === 1 && f.classList.contains('hien'))));
    kiem('AC-122', 'terminal không mất chữ sau khi lên', (await chu()).includes(MARK));
    // Ctrl+Tab ở bố cục editor đi qua cả tệp
    await k.locator('#tabs .tab-ten').first().click(); await ngu(500);
    kiem('AC-122', 'bấm Tab tệp ở bố cục editor: tệp ra trước, terminal ẩn', await k.locator('.trang.hien').isVisible() && await k.locator('#khung>iframe.hien').count() === 0);
    // kéo xuống vùng thả bằng chuột
    await k.locator('#ttabs .ttab:not(.ttab-cong) .tab-ten').first().click(); await ngu(800);
    const tab = await k.locator('#ttabs .ttab:not(.ttab-cong)').first().boundingBox(), khung = await k.locator('#khung').boundingBox();
    await p.mouse.move(tab.x + tab.width / 2, tab.y + tab.height / 2); await p.mouse.down(); await p.mouse.move(tab.x + tab.width / 2 + 10, tab.y + 40, { steps: 5 }); await ngu(300);
    const thay = await k.locator('#tha').isVisible();
    await p.mouse.move(khung.x + khung.width / 2, khung.y + khung.height * 0.85, { steps: 10 }); await ngu(200); await p.mouse.up(); await ngu(1500);
    kiem('AC-122', 'kéo xuống: vùng thả hiện ra, thả là về panel', thay && await bo() === 'panel' && await k.locator('#pn #ttabs').count() === 1);
    kiem('AC-122', 'terminal vẫn không mất chữ sau khi xuống', (await chu()).includes(MARK) && await fr.evaluate(() => [...document.querySelectorAll('#khung>iframe')].some((f) => f.__dau === 1)));
    // Cmd+J: ẩn, hiện panel; nút Move terminals next to your files; Cmd+J ở editor về panel
    await k.locator('#khung>iframe.hien').click(); await p.keyboard.press('Meta+j'); await ngu(800);
    const an = !await k.locator('#pn').isVisible(); await p.keyboard.press('Meta+j'); await ngu(800);
    kiem('AC-122', 'Cmd+J ẩn rồi hiện panel', an && await k.locator('#pn').isVisible());
    await k.locator('#ttabs .nut-len').click(); await ngu(800); const len = await bo();
    await k.locator('#khung>iframe.hien').click(); await p.keyboard.press('Meta+j'); await ngu(1000);
    kiem('AC-122', 'nút Move terminals next to your files rồi Cmd+J về panel', len === 'editor' && await bo() === 'panel');
    // kéo đường kẻ: 120 px tối thiểu, nhớ chiều cao
    const ke = await k.locator('#chia-ke').boundingBox();
    await p.mouse.move(ke.x + 200, ke.y + 3); await p.mouse.down(); await p.mouse.move(ke.x + 200, ke.y + 600, { steps: 8 }); await p.mouse.up(); await ngu(500);
    const cao = await fr.evaluate(() => [document.querySelector('#pn').offsetHeight, localStorage.getItem('jig-panel-cao')]);
    kiem('AC-122', 'kéo đường kẻ xuống hết: panel còn 120 px và nhớ', cao[0] === 120 && cao[1] === '120', JSON.stringify(cao));
    await k.locator('#chia-ke').dblclick(); await ngu(500);
    kiem('AC-122', 'bấm đúp đường kẻ ẩn panel', !await k.locator('#pn').isVisible() && await k.locator('#pn-mo').isVisible());
    await k.locator('#pn-mo').click(); await ngu(500);
    // Ports
    await k.locator('#cum .ttab-cong .tab-ten').click(); await ngu(2500);
    kiem('AC-123', 'tab Ports mở bảng Ports trong panel', await k.locator('#pn-than #pt').isVisible() && await k.locator('.ttab-cong[aria-selected="true"]').count() === 1);
    await k.locator('#pt [data-them]').click(); await k.locator('#pt [name=mac]').type('5199');
    kiem('AC-123', 'Add port mở biểu mẫu tại chỗ, Local forward, cổng Host theo cổng Mac', await k.locator('#pt form').isVisible() && await k.locator('#pt [name=kieu]').inputValue() === 'L' && await k.locator('#pt [name=xa]').inputValue() === '5199');
    // FR-62 sửa 25/11: hàng Host ở cột bên, trên Explorer; ▾ mở danh sách Phiên và Open Host…; trang SSH không còn hàng tab Host
    { const hn = await p.locator('#hp-nut').boundingBox(), ex = await p.locator('.st-dau').boundingBox(); await p.locator('#hp-nut').click(); await ngu(200);
      kiem('AC-121', 'hàng Host ở cột bên ngay trên Explorer, cao 28; ▾ có Phiên đang chọn và Open Host…; trang SSH không còn hàng tab Host', await p.locator('#hp-ten').textContent() === H && hn.height === 28 && hn.y + hn.height <= ex.y && await p.locator('#hp-menu .hp-may[data-h="' + H + '"][aria-current="true"]').isVisible() && await p.locator('#hp-them').isVisible() && await k.locator('#htabs').count() === 0, JSON.stringify([hn, ex]));
      await p.keyboard.press('Escape'); await ngu(150); }
    // AC-150 + AC-31: 1024 px, nhiều tệp: cụm Phiên không bị đẩy ra ngoài, hàng Tab tệp cuộn ngang
    await p.setViewportSize({ width: 1024, height: 768 }); await ngu(600);
    { const a = await thanh();
      kiem('AC-151', '1024 px, một tệp: hàng không tràn, cỡ và số dòng vẫn hiện', !a.tran && a.gon.length === 0 && !!a.tt && a.tt.w > 20, JSON.stringify(a)); }
    await fr.evaluate(async (g) => { hienTab(''); for (const t of ['Makefile', 'VERSION', 'biome.json', 'deploy.sh', 'build-app.sh', 'cai-dat.sh', 'phat-hanh.sh', 'devops_cau.py', 'du_an.py', 'jig_cfg.py', 'man/api/cau/goi_api.py', 'kiem_env.py']) await moDuong(g + t); }, GOC); await ngu(2000);
    const tr = await fr.evaluate(() => { const t = document.querySelector('#tabs'), d = document.querySelector('#ed-dau').getBoundingClientRect(), c = document.querySelector('#cum').getBoundingClientRect(), tb = t.getBoundingClientRect(); return { tran: t.scrollWidth > t.clientWidth + 1, cumPhai: Math.round(c.right), hangPhai: Math.round(d.right), cumTrai: Math.round(c.left), tabPhai: Math.round(tb.right), cuon: Math.round(t.scrollLeft) }; });
    kiem('AC-150', '1024 px, 13 tệp: tab cuộn ngang, cụm Phiên nằm trọn trong hàng, không đè tab', tr.tran && tr.cumPhai <= tr.hangPhai && tr.cumTrai >= tr.tabPhai, JSON.stringify(tr));
    await fr.evaluate((g) => hienTab(g + 'README.md'), GOC); await ngu(600);
    { const a = await thanh();
      kiem('AC-151', '1024 px, 13 tệp: cỡ, số dòng ẩn trước, rồi chữ Edit (còn biểu tượng 28 px); …, nút Edit/Preview không bị đẩy ra, nằm trước cụm', a.tran && a.gon.includes('gon-1') && !a.tt && !!a.md && a.md.w >= 28 && a.md.w <= 30 && a.mdChu === 'Edit' && !!a.them && a.them.r <= a.cum.l + 1 && a.cum.r <= a.dau.r + 1 && a.bar.l >= a.tab.r - 1, JSON.stringify(a));
      kiem('AC-151', '1024 px, 13 tệp: bấm trúng Source và …', await fr.evaluate(() => { const b = document.querySelector('#ed-dau>.trang-dau'); return ['.nut-md', '[aria-haspopup]'].every((q) => { const r = b.querySelector(q).getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(q) === b.querySelector(q); }); })); }
    // Hàng tab cuộn mượt (scroll-behavior:smooth, ui/thanh-phan.css): chờ tới khi tab đang chọn vào tầm nhìn, có hạn 3 s, rồi chấm; hết hạn thì in số đo cuối.
    // E2E_SAI=tam: đo tab cuối (ngoài tầm nhìn khi đang xem tab đầu) để chứng minh phép chờ vẫn đỏ được.
    { const t0 = Date.now(); let a;
      for (;;) { a = await fr.evaluate((sai) => { const t = document.querySelector('#tabs'), x = sai ? [...t.querySelectorAll('.tab')].at(-1) : t.querySelector('.tab[aria-selected="true"]'); if (!x) return { co: false }; const r = x.getBoundingClientRect(), h = t.getBoundingClientRect(); return { co: true, trong: r.left >= h.left - 1 && r.right <= h.right + 1, ten: x.textContent, cuon: Math.round(t.scrollLeft), tab: [Math.round(r.left), Math.round(r.right)], hang: [Math.round(h.left), Math.round(h.right)], muot: getComputedStyle(t).scrollBehavior }; }, (process.env.E2E_SAI || '').split(',').includes('tam'));
        if (a.trong || Date.now() - t0 >= 3000) break; await ngu(100); }
      kiem('AC-31', 'tab đang chọn nằm trong tầm nhìn khi tràn', !!a.trong, JSON.stringify({ ...a, sau_ms: Date.now() - t0 })); }
    await fr.evaluate(() => doiBo('editor')); await ngu(800);
    kiem('AC-150', '1024 px, 13 tệp, bố cục editor: nút Terminals to panel và cụm Phiên vẫn bấm được', await fr.evaluate(() => { const d = document.querySelector('#ed-dau').getBoundingClientRect(), n = document.querySelector('#ttabs .nut-xuong').getBoundingClientRect(), c = document.querySelector('#cum').getBoundingClientRect(); return n.width > 0 && c.right <= d.right + 1 && !!document.elementFromPoint(n.left + n.width / 2, n.top + n.height / 2)?.closest('.nut-xuong') && !!document.querySelector('#t-claude').contains(document.elementFromPoint((r => r.left + r.width / 2)(document.querySelector('#t-claude').getBoundingClientRect()), c.top + c.height / 2)); }));
    await fr.evaluate(() => doiBo('panel')); await ngu(500);
    await fr.evaluate(() => { for (const b of [...ft(chon).tabs]) dongTab(b); }); await ngu(500);
    // AC-150: đang nối lại thì một chấm vàng (bấm là Reconnect), dải vẫn báo; bọc fetch để /ssh/trang-thai báo đứt rồi gỡ ra
    await p.setViewportSize({ width: 1280, height: 800 });
    await fr.evaluate(async () => { window.__f0 = window.fetch; window.fetch = async (u, o) => { const r = await window.__f0(u, o); if (!String(u).includes('/ssh/trang-thai')) return r; const j = await r.json(); for (const x of Object.values(j.phien || {})) Object.assign(x, { ket_noi: 'lai', dut: true, tu_noi: true, lan_noi: 2, toi_da_noi: 8 }); return new Response(JSON.stringify(j)); }; await nap(); }); await ngu(500);
    const cham = await fr.evaluate(() => { const n = document.querySelector('#t-noi'), r = n.getBoundingClientRect(), h = n.closest('.ed-dau,.pn-dau').getBoundingClientRect(); return { hien: r.width > 0, mau: getComputedStyle(n, '::before').backgroundColor, vua: getComputedStyle(document.documentElement).getPropertyValue('--vua').trim(), ten: n.getAttribute('aria-label'), trongHang: r.top >= h.top && r.bottom <= h.bottom, dai: document.querySelector('#dai').textContent }; });
    kiem('AC-150', 'đang nối lại: chấm hiện trên hàng tab, aria-label nói rõ trạng thái, dải FR-66 vẫn báo', cham.hien && cham.trongHang && /^Reconnect\. Reconnecting \(2 of 8\)/.test(cham.ten) && /Reconnecting/.test(cham.dai) && JSON.stringify(await hienCum()) === '["t-noi","t-claude"]', JSON.stringify(cham));
    await fr.evaluate(async () => { window.fetch = window.__f0; await nap(); }); await ngu(500);
    kiem('AC-150', 'về Connected: chấm biến mất', JSON.stringify(await hienCum()) === '["t-claude"]', JSON.stringify(await hienCum()));
    // đóng terminal vừa thêm
    await fr.evaluate(async () => { const ds = PHIEN[chon].tabs; if (ds.length > 1) await gui('/ssh/tab', { host: chon, lam: 'dong', id: ds[ds.length - 1].id }); await nap(); });
    await ngu(800);
    { const a = await noi();
      kiem('AC-152', 'đóng về một terminal: hàng tab của panel ẩn lại, iframe vẫn là khung cũ', a.noi && a.tmTren === 0 && await fr.evaluate(() => [...document.querySelectorAll('#khung>iframe')].some((f) => f.__dau === 1 && f.classList.contains('hien'))), JSON.stringify(a)); }
    await fr.evaluate(() => moCong()); await ngu(1500);
    { const a = await noi();
      kiem('AC-152', 'mở Ports với một terminal: hàng tab hiện, Ports đang chọn', !a.noi && a.dauCao === 38 && await k.locator('.ttab-cong[aria-selected="true"]').count() === 1, JSON.stringify(a)); }
    await fr.evaluate(() => hienTerm()); await ngu(800);
    kiem('AC-152', 'về terminal (Ports không mở): hàng ẩn lại', (await noi()).noi);
    await fr.evaluate(async (g) => { await moDuong(g + 'VERSION'); }, GOC); await ngu(1500);
    { const a = await noi();
      kiem('AC-152', 'có tệp, một terminal: vẫn không có hàng tab của panel, đường kẻ còn', a.noi && a.tmTren === 0 && await k.locator('#chia-ke').isVisible(), JSON.stringify(a)); }
    await k.locator('#chia-ke').dblclick(); await ngu(500);
    const an2 = !await k.locator('#pn').isVisible() && await k.locator('#pn-mo').isVisible();
    await k.locator('#pn-mo').click(); await ngu(500);
    await k.locator('#khung>iframe.hien').click(); await p.keyboard.press('Meta+j'); await ngu(800);
    const an3 = !await k.locator('#pn').isVisible(); await p.keyboard.press('Meta+j'); await ngu(800);
    kiem('AC-152', 'hàng tab ẩn: bấm đúp đường kẻ và Cmd+J vẫn ẩn, hiện panel', an2 && an3 && await k.locator('#pn').isVisible() && (await noi()).noi);
    { const ke = await k.locator('#chia-ke').boundingBox(), h0 = await fr.evaluate(() => document.querySelector('#pn').offsetHeight);
      await p.mouse.move(ke.x + 200, ke.y + 3); await p.mouse.down(); await p.mouse.move(ke.x + 200, ke.y - 120, { steps: 6 }); await p.mouse.up(); await ngu(500);
      const h1 = await fr.evaluate(() => document.querySelector('#pn').offsetHeight);
      kiem('AC-152', 'hàng tab ẩn: kéo đường kẻ vẫn đổi chiều cao panel', h1 >= h0 + 100, `${h0}→${h1}`); }
    await fr.evaluate(() => { for (const b of [...ft(chon).tabs]) dongTab(b); }); await ngu(500);
    kiem('chung', 'không có lỗi JS trên trang', !loi.length, loi.join(' | '));
  } finally { await c.close().catch(() => {}); }
  console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
})().catch((e) => { console.log('LOI', e.message); process.exit(1); });

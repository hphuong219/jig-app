// AC-151, AC-152 (FR-65b), AC-182 (FR-86), AC-183 (FR-87) đo trên Chrome thật qua CDP 9222 (không launch), chạy được ở cả hai cờ terminal: CAU_TERM=ttyd (iframe) và pty (xterm.js).
// Gọi qua tests/e2e_gon2.sh dưới tests/e2e_thu.sh (cầu thử, Host "srv"); không trỏ cầu thật 8301.
const fs = require('fs');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = process.env.E2E_URL, H = process.env.E2E_HOST || 'srv', GOC = process.env.E2E_GOC, CO = process.env.CAU_TERM || 'ttyd';
if (!URL_ || !GOC || /:8301/.test(URL_)) { console.log('Thiếu E2E_URL, E2E_GOC hoặc đang trỏ cầu thật 8301'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} [${CO}] ${ten} ${them}`.trimEnd()); if (!dung) hong++; };
const Q = '#khung>iframe.hien,#khung>.xt.hien';
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(require('path').join(__dirname, '..', 'app', f), 'utf8') });
    const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message));
    await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe'); await ngu(2000);
    const fr = p.frames().find((x) => x.url().includes('/ssh')), k = p.frameLocator('#ssh-khung iframe');
    kiem('AC-132', 'đúng cờ terminal của cầu', await fr.evaluate(() => PTY) === (CO === 'pty'));
    await fr.evaluate((h) => moHost(h), H);
    for (let i = 0; i < 60; i++) { if (await fr.evaluate((q) => !!document.querySelector(q) && !!PHIEN[chon], Q)) break; await ngu(500); }
    await ngu(2500);
    await fr.evaluate((q) => { document.querySelector(q).__dau = 1; }, Q);
    const cu = () => fr.evaluate(() => [...document.querySelectorAll('#khung>iframe,#khung>.xt')].some((f) => f.__dau === 1 && f.classList.contains('hien')));
    const noi = () => fr.evaluate((q) => { const pn = document.querySelector('#pn'), r = pn.getBoundingClientRect(), d = document.querySelector('#pn-dau').getBoundingClientRect(), fn = document.querySelector(q), f = fn ? fn.getBoundingClientRect() : { top: NaN, height: NaN }, n = document.querySelector('#ttabs .nut-moi').getBoundingClientRect();
      return { noi: pn.classList.contains('noi'), tmTren: Math.round(f.top - r.top), tmCao: Math.round(f.height), pnCao: Math.round(r.height), dauTren: Math.round(d.top - r.top), dauPhai: Math.round(r.right - d.right), dauCao: Math.round(d.height), nut: [Math.round(n.width), Math.round(n.height)], trung: !!document.elementFromPoint(n.left + n.width / 2, n.top + n.height / 2)?.closest('.nut-moi'), mo: +getComputedStyle(document.querySelector('#pn-dau')).opacity }; }, Q);
    let a = await noi();
    kiem('AC-152', 'một terminal: không có hàng tab của panel, terminal từ mép trên panel, cao bằng panel', a.noi && a.tmTren === 0 && a.tmCao === a.pnCao, JSON.stringify(a));
    kiem('AC-152', 'cụm nổi góc trên phải, + ≥ 28 px, bấm trúng trên terminal, mờ khi không rê', a.dauTren <= 8 && a.dauPhai <= 16 && a.nut[0] >= 28 && a.nut[1] >= 28 && a.trung && a.mo < 1, JSON.stringify(a));
    await k.locator('#ttabs .nut-moi').click(); await ngu(3000);
    a = await noi();
    kiem('AC-152', '+ thêm terminal thứ hai: hàng tab hiện 38 px, terminal ngay dưới, khung terminal không dựng lại', !a.noi && a.dauTren === 0 && a.dauCao === 38 && a.tmTren === 38 && await cu(), JSON.stringify(a));
    await k.locator('#ttabs .ttab:not(.ttab-cong) .tab-ten').first().click(); await ngu(1500);
    await fr.evaluate(async () => { const ds = PHIEN[chon].tabs; await gui('/ssh/tab', { host: chon, lam: 'dong', id: ds[ds.length - 1].id }); await nap(); }); await ngu(1500);
    a = await noi();
    kiem('AC-152', 'đóng về một terminal: hàng ẩn lại, khung terminal vẫn là khung cũ', a.noi && a.tmTren === 0 && await cu(), JSON.stringify(a));
    await fr.evaluate(() => moCong()); await ngu(1500);
    a = await noi(); const cg = await fr.evaluate(() => !document.querySelector('#pt').hidden);
    await fr.evaluate(() => hienTerm()); await ngu(800);
    kiem('AC-152', 'mở Ports: hàng tab hiện; về terminal: ẩn lại', !a.noi && a.dauCao === 38 && cg && (await noi()).noi, JSON.stringify(a));
    // AC-182: nút Claude ở chỗ Commands: title theo thư mục Explorer, bấm là tab Claude mới ở đúng thư mục đó
    const chuTerm = async () => { if (CO === 'pty') return fr.evaluate(() => { const b = XT[chon].term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; });
      const f = await (await k.locator('#khung>iframe.hien').elementHandle()).contentFrame(); return f.evaluate(() => { const b = window.term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; }); };
    await fr.evaluate(async (g) => { await napTep(g.replace(/\/$/, '')); }, GOC); await ngu(1500);
    const dgE = await fr.evaluate(() => ft(chon).duong), baseE = dgE.split('/').pop();
    { const n = await k.locator('#t-claude').boundingBox(), tieu = await k.locator('#t-claude').getAttribute('title');
      kiem('AC-182', 'nút Claude ở chỗ Commands: không còn #t-lenh, title theo thư mục Explorer, vùng bấm ≥ 28 px', await k.locator('#t-lenh').count() === 0 && tieu === 'New Claude session in ' + dgE && n.width >= 28 && n.height >= 28, tieu); }
    await k.locator('#t-claude').click(); await ngu(3000);
    { const tb = await fr.evaluate(() => { const ds = PHIEN[chon].tabs, x = ds[ds.length - 1]; return { so: ds.length, ten: x.ten, dang: !!x.dang }; });
      kiem('AC-182', 'bấm nút Claude: thêm một tab Claude đang chọn, tên claude · <thư mục Explorer>', tb.so === 2 && tb.ten === 'claude · ' + baseE && tb.dang, JSON.stringify(tb));
      // e2e_thu.sh cho cầu thử gõ claude giả ($T/gia/claude, CAU_CLAUDE_LENH): nó in JIG-CLAUDE-GIA cwd=<pwd>. Không bao giờ chạy Claude Code thật.
      let t = '', luc = Date.now();
      while (Date.now() - luc < 30000 && !/JIG-CLAUDE-GIA cwd=/.test(t = await chuTerm().catch(() => ''))) await ngu(500);
      const dong = (t.split('\n').find((x) => x.includes('JIG-CLAUDE-GIA cwd=')) || '').trim();
      // Bằng chứng là bản giả: dấu JIG-CLAUDE-GIA chỉ claude giả in, và tiến trình đang chạy là chính tệp $T/gia/claude
      const gia = process.env.T ? process.env.T + '/gia/claude' : '', ps = gia ? require('child_process').execFileSync('/bin/ps', ['-axo', 'command'], { encoding: 'utf8' }) : '';
      kiem('AC-182', 'lệnh chạy là claude giả của cầu thử ($T/gia/claude), không phải Claude Code thật', !!gia && dong.startsWith('JIG-CLAUDE-GIA cwd=') && ps.split('\n').some((x) => x.includes(gia)), JSON.stringify([dong, gia]));
      kiem('AC-182', 'tab Claude mới chạy ở đúng thư mục Explorer (pwd do claude giả in)', dong === 'JIG-CLAUDE-GIA cwd=' + dgE, JSON.stringify([dong, dgE]));
      await fr.evaluate(async () => { const ds = PHIEN[chon].tabs; if (ds.length > 1) await gui('/ssh/tab', { host: chon, lam: 'dong', id: ds[ds.length - 1].id }); await nap(); hienTerm(); }); await ngu(1500); }
    // AC-151 ở 1280: mở tệp
    await fr.evaluate(async (g) => { await moDuong(g + 'README.md'); }, GOC); await ngu(2000);
    const thanh = () => fr.evaluate(() => { const o = document.querySelector('#ed-dau'), b = o.querySelector(':scope>.trang-dau'), r = (n) => { if (typeof n === 'string') n = document.querySelector(n); if (!n || !n.getClientRects().length) return null; const x = n.getBoundingClientRect(); return { l: Math.round(x.left), r: Math.round(x.right), t: Math.round(x.top), b: Math.round(x.bottom), w: Math.round(x.width), h: Math.round(x.height) }; };
      return { gon: ['gon-1', 'gon-2'].filter((c) => o.classList.contains(c)), dau: r(o), bar: b && r(b), tt: b && r(b.querySelector('.tt')), md: b && r(b.querySelector('.nut-md')), them: b && r(b.querySelector('[aria-haspopup]')), cum: r('#cum'), tab: r('#tabs'), tran: document.querySelector('#tabs').scrollWidth > document.querySelector('#tabs').clientWidth + 1, than: r('.trang.hien>.trang-than'), edThan: r('#ed-than'), trongTrang: !!document.querySelector('.trang.hien>.trang-dau')?.getClientRects().length }; });
    let t = await thanh();
    kiem('AC-151', '1280: không có hàng đường dẫn, thân tệp ngay dưới hàng Tab tệp, cao bằng cả vùng tệp', !t.trongTrang && t.than.t === t.dau.b && t.than.h === t.edThan.h, JSON.stringify([t.dau, t.than, t.edThan]));
    kiem('AC-151', '1280: cỡ, số dòng, Source, … trên hàng Tab tệp, sau tab, trước cụm Phiên', !!t.bar && !!t.tt && !!t.md && !!t.them && t.bar.l >= t.tab.r - 1 && t.bar.r <= t.cum.l + 1 && t.gon.length === 0, JSON.stringify(t));
    a = await noi();
    kiem('AC-152', 'có tệp, một terminal: không có hàng tab panel, đường kẻ còn', a.noi && a.tmTren === 0 && await k.locator('#chia-ke').isVisible(), JSON.stringify(a));
    await k.locator('#chia-ke').dblclick(); await ngu(500);
    const an = !await k.locator('#pn').isVisible(); await k.locator('#pn-mo').click(); await ngu(600);
    kiem('AC-152', 'hàng tab ẩn: bấm đúp đường kẻ ẩn panel, Show terminals hiện lại', an && await k.locator('#pn').isVisible() && (await noi()).noi);
    // AC-151 ở 1024: 13 tệp, README đang xem
    await p.setViewportSize({ width: 1024, height: 768 }); await ngu(600);
    t = await thanh();
    kiem('AC-151', '1024, một tệp: không tràn, cỡ và số dòng vẫn hiện', !t.tran && t.gon.length === 0 && !!t.tt, JSON.stringify(t));
    await fr.evaluate(async (g) => { for (const x of ['Makefile', 'VERSION', 'biome.json', 'deploy.sh', 'build-app.sh', 'cai-dat.sh', 'phat-hanh.sh', 'devops_cau.py', 'du_an.py', 'jig_cfg.py', 'man/api/cau/goi_api.py', 'kiem_env.py']) await moDuong(g + x); hienTab(g + 'README.md'); }, GOC); await ngu(2500);
    t = await thanh();
    kiem('AC-151', '1024, 13 tệp: cỡ và số dòng ẩn, Source còn biểu tượng 28 px, … trước cụm, cụm trong hàng', t.tran && t.gon.includes('gon-1') && t.gon.includes('gon-2') && !t.tt && t.md.w >= 28 && t.md.w <= 30 && t.them.r <= t.cum.l + 1 && t.cum.r <= t.dau.r + 1, JSON.stringify(t));
    kiem('AC-151', '1024, 13 tệp: bấm trúng Source và …', await fr.evaluate(() => { const b = document.querySelector('#ed-dau>.trang-dau'); return ['.nut-md', '[aria-haspopup]'].every((q) => { const r = b.querySelector(q).getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(q) === b.querySelector(q); }); }));
    await fr.evaluate(() => { for (const x of [...ft(chon).tabs]) dongTab(x); }); await ngu(500);
    await p.setViewportSize({ width: 1280, height: 800 }); await ngu(300);
    // AC-183: nhớ thư mục Explorer theo Host qua End session, mở lại trang (như thoát mở lại app) và cầu khởi động lại
    const { execFileSync, spawn } = require('child_process');
    const dgT = GOC.replace(/\/$/, '') + '/tests';
    let ctx = { fr, k };
    const moLai = async () => { ctx.fr = p.frames().find((x) => x.url().includes('/ssh')); ctx.k = p.frameLocator('#ssh-khung iframe');
      await ctx.fr.evaluate((h) => moHost(h), H);
      for (let i = 0; i < 60; i++) { if (await ctx.fr.evaluate(() => !!PHIEN[chon] && !!ft(chon).duong && !dangDoc).catch(() => false)) break; await ngu(500); } await ngu(800); };
    const cayGio = async () => ({ trang: await ctx.fr.evaluate(() => ft(chon).duong), shell: await p.evaluate(() => document.querySelector('#st-duong').value), bao: await ctx.fr.evaluate(() => document.querySelector('#bao').textContent) });
    const ketPhien = () => ctx.fr.evaluate(async () => { const h = chon; await gui('/ssh/tat', { host: h }); delete PHIEN[h]; ketThuc(h); await nap(); });
    await fr.evaluate(async (d) => { await napTep(d); }, dgT); await ngu(1500);
    await ketPhien(); await ngu(1500); await moLai();
    let cy = await cayGio();
    kiem('AC-183', 'End session rồi mở lại Host: Explorer ở đúng thư mục cũ (trang và Explorer của shell)', cy.trang === dgT && cy.shell === dgT, JSON.stringify(cy));
    await p.reload(); await p.waitForSelector('#ssh-khung iframe'); await ngu(2500); await moLai();
    cy = await cayGio();
    kiem('AC-183', 'mở lại trang (như thoát mở lại app): Explorer vẫn ở thư mục cũ', cy.trang === dgT && cy.shell === dgT, JSON.stringify(cy));
    if (process.env.KHOI) {
      const cong = new URL(URL_).port, pid = +execFileSync('/usr/sbin/lsof', ['-ti', 'tcp:' + cong, '-sTCP:LISTEN'], { encoding: 'utf8' }).trim().split('\n')[0];
      process.kill(pid, 'SIGTERM'); await ngu(2000);
      spawn('/bin/bash', [process.env.KHOI], { stdio: 'ignore', detached: true }).unref();
      for (let i = 0; i < 60; i++) { try { execFileSync('/usr/bin/curl', ['-s', '-o', '/dev/null', '-m', '1', URL_]); break; } catch { await ngu(250); } }
      await p.reload(); await p.waitForSelector('#ssh-khung iframe'); await ngu(2500); await moLai();
      cy = await cayGio();
      kiem('AC-183', 'cầu khởi động lại (KHOI): Explorer vẫn ở thư mục cũ', cy.trang === dgT && cy.shell === dgT, JSON.stringify(cy));
    } else kiem('AC-183', 'cầu khởi động lại: thiếu KHOI (chạy qua tests/e2e_thu.sh)', false);
    // thư mục đã nhớ bị xoá trên Host: về home, báo một câu
    const dgX = GOC.replace(/\/$/, '') + '/tmp-ac183';
    fs.mkdirSync(dgX, { recursive: true });
    await ctx.fr.evaluate(async (d) => { await napTep(d); }, dgX); await ngu(1500);
    await ketPhien(); fs.rmSync(dgX, { recursive: true, force: true }); await ngu(1500); await moLai(); await ngu(1500);
    cy = await cayGio();
    kiem('AC-183', 'thư mục đã nhớ không còn: Explorer về home, báo một câu, không văng', cy.trang !== dgX && !!cy.trang && cy.shell === cy.trang && cy.bao === `Could not open ${dgX} on ${H}, so Explorer shows your home folder.`, JSON.stringify(cy));
    kiem('chung', 'không có lỗi JS trên trang', !loi.length, loi.join(' | '));
    await p.frames().find((x) => x.url().includes('/ssh')).evaluate(async () => { for (const h of Object.keys(PHIEN)) await gui('/ssh/tat', { host: h }); }).catch(() => {});
  } finally { await c.close().catch(() => {}); }
  console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
})().catch((e) => { console.log('LOI', e.message); process.exit(1); });

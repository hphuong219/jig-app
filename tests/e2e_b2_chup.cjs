// Chạy trên Mac với cầu THỬ (không trỏ 8301), Chrome mở sẵn cổng CDP 9222: node tests/e2e_b2_chup.cjs <rộng> <cao>. Chụp cặp prototype ‖ app ở cùng trạng thái. Nối Chrome qua CDP 9222, không launch.
// E2E_HOST, E2E_GOC đổi Host và thư mục có README.md, Makefile (cầu thử với sshd loopback). TIEN_TO=gon-truoc|gon-sau (AC-150), gon2-truoc|gon2-sau (AC-151, AC-152): chỉ chụp app ở các cảnh chỉ terminal, có tệp mở, bố cục editor, tab Ports, hai terminal, gần hết giờ, đang nối lại; chạy được ở cả hai cờ terminal; tên ảnh <TIEN_TO>-<cảnh>-<rộng>.png.
const fs = require('fs');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = process.env.E2E_URL || 'http://127.0.0.1:8321/', H = process.env.E2E_HOST || 'lab-cfm-remote', GOC = process.env.E2E_GOC || '/home/lab-cfm/projects/phuonglh/factory-agent/cfm-devops-console/', TIEN_TO = process.env.TIEN_TO || '';
const [W, HH] = process.argv.slice(2).map(Number), OUT = process.env.OUT || '/tmp/jigA/anh/';
fs.mkdirSync(OUT, { recursive: true });
if (/:8301/.test(URL_)) { console.log('Đang trỏ cầu thật 8301'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
const TT = ['rong', 'host', 'tep', 'editor', 'keo', 'ports', 'hp'];
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  // Prototype: ẩn thanh điều khiển của prototype để so cùng khung
  const cp = await b.newContext({ viewport: { width: W, height: HH } });
  if (!TIEN_TO) try {
    const p = await cp.newPage(); await p.goto('file://' + require('path').join(__dirname, '..', 'docs/prds/prd-jig-giao-dien-ssh-2026-11-17/prototype.html')); await p.addStyleTag({ content: '.proto{display:none!important}.app{height:100%!important}' });
    if (W <= 1024) await p.evaluate(() => { document.querySelector('#p-narrow').click(); });
    for (const t of TT) {
      await p.evaluate((t) => { S.files = ['README.md', 'nginx.conf']; S.layout = 'panel'; S.pane = 't1'; S.panelHidden = false; document.body.classList.remove('dragging-panel'); closeMenus(); S.state = 'ok';
        if (t === 'rong') S.state = 'empty'; if (t === 'host') S.files = []; if (t === 'editor') { S.layout = 'editor'; S.top = 't1'; } if (t === 'keo') document.body.classList.add('dragging-panel'); if (t === 'ports') S.pane = 'ports'; draw(); }, t);
      if (t === 'hp') await p.click('#hp-btn');
      await ngu(300); await p.screenshot({ path: `${OUT}b2-${t}-proto-${W}.png` });
    }
  } finally { await cp.close().catch(() => {}); }
  const c = await b.newContext({ viewport: { width: W, height: HH } });
  try {
    for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(require('path').join(__dirname, '..', 'app', f), 'utf8') });
    const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message));
    await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe'); await ngu(2000);
    const fr = p.frames().find((x) => x.url().includes('/ssh'));
    // Màn rỗng: ngắt mọi Phiên của cầu thử (tmux trên Host vẫn chạy)
    await fr.evaluate(async () => { for (const h of Object.keys(PHIEN)) await gui('/ssh/tat', { host: h }); await nap(); localStorage.setItem('ssh-gan', JSON.stringify(['lab-cfm-remote', 'codex-backend', 'cfm-new-local'])); kyRong = ''; ve(); bao(''); });
    await ngu(1500);
    const chup = async (t) => { await ngu(800); await p.screenshot({ path: TIEN_TO ? `${OUT}${TIEN_TO}-${t}-${W}.png` : `${OUT}b2-${t}-app-${W}.png` });
      // Đo vùng làm việc (AC-150): đỉnh #than, cao của terminal đang hiện và của thân Tab tệp
      if (TIEN_TO) console.log(JSON.stringify({ t, W, ...(await fr.evaluate(() => { const c = (q) => { const n = document.querySelector(q); return n && n.getClientRects().length ? Math.round(n.getBoundingClientRect().height) : 0; }; return { than: Math.round(document.querySelector('#than').getBoundingClientRect().top), tm: c('#khung>iframe.hien') || c('#khung>.xt.hien'), ed: c('#ed-than'), tep: c('.trang.hien>.trang-than'), pt: c('#pt') }; })) })); };
    if (!TIEN_TO) await chup('rong');
    await fr.evaluate((h) => moHost(h), H);
    for (let i = 0; i < 60; i++) { if (await fr.evaluate(() => !!document.querySelector('#khung>iframe.hien,#khung>.xt.hien') && !!PHIEN[chon])) break; await ngu(500); }
    await ngu(3000);
    await fr.evaluate(() => { for (const b of [...ft(chon).tabs]) { ft(chon).tabs.splice(0, 1); b.el.remove(); } ft(chon).hien = ''; if (boCuc() === 'editor') doiBo('panel'); kyTab = ''; ve(); });
    if (TIEN_TO) { await p.locator('#st-vet').evaluate((v) => v.click()); await p.fill('#st-duong', GOC); await p.press('#st-duong', 'Enter'); await ngu(800); }
    await chup(TIEN_TO ? 'term' : 'host');
    if (TIEN_TO) {
      await fr.evaluate(async (g) => { await moDuong(g + 'README.md'); await moDuong(g + 'Makefile'); hienTab(g + 'README.md'); }, GOC); await ngu(2000);
      await chup('tep');
      await fr.evaluate(() => doiBo('editor')); await chup('editor');
      await fr.evaluate(() => doiBo('panel')); await ngu(600);
      await fr.evaluate(() => moCong()); await ngu(2500); await chup('ports');
      await fr.evaluate(() => hienTerm()); await ngu(300);
      // Hai terminal (AC-152: hàng tab của panel hiện lại), rồi đóng terminal vừa thêm
      await fr.evaluate(async () => { await gui('/ssh/tab', { host: chon, lam: 'moi' }); await nap(); }); await ngu(2500); await chup('hai');
      await fr.evaluate(async () => { const ds = PHIEN[chon].tabs; if (ds.length > 1) await gui('/ssh/tab', { host: chon, lam: 'dong', id: ds[ds.length - 1].id }); await nap(); }); await ngu(1500);
      // Gần hết giờ (AC-150): bọc fetch để Phiên còn 12 phút, giờ và Extend hiện
      await fr.evaluate(async () => { window.__f0 = window.fetch; window.fetch = async (u, o) => { const r = await window.__f0(u, o); if (!String(u).includes('/ssh/trang-thai')) return r; const j = await r.json(); for (const k of Object.values(j.phien || {})) k.con_phut = 12; return new Response(JSON.stringify(j)); }; await nap(); });
      await ngu(800); await chup('het');
      await fr.evaluate(async () => { window.fetch = window.__f0; await nap(); });
      // Đang nối lại: bọc fetch của trang để /ssh/trang-thai báo Phiên đứt và đang tự nối (lượt 2 of 8).
      await fr.evaluate(async () => { const f0 = window.fetch; window.fetch = async (u, o) => { const r = await f0(u, o); if (!String(u).includes('/ssh/trang-thai')) return r; const j = await r.json(); for (const k of Object.values(j.phien || {})) { Object.assign(k, { ket_noi: 'lai', dut: true, tu_noi: true, lan_noi: 2, toi_da_noi: 8 }); (k.tabs || []).forEach((t) => { t.dut = true; }); } return new Response(JSON.stringify(j)); }; await nap(); });
      await ngu(1500); await chup('lai');
      console.log(JSON.stringify({ W, loi })); await c.close().catch(() => {}); process.exit(0);
    }
    await fr.evaluate(async (g) => { await moDuong(g + 'README.md'); await moDuong(g + 'Makefile'); hienTab(g + 'README.md'); }, GOC); await ngu(2000);
    await chup('tep');
    await fr.evaluate(() => doiBo('editor')); await chup('editor');
    await fr.evaluate(() => doiBo('panel')); await ngu(600);
    await fr.evaluate(() => { const d = document.querySelector('#ttabs .ttab'); d.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: new DataTransfer() })); });
    await chup('keo');
    await fr.evaluate(() => { document.querySelector('#ttabs .ttab').dispatchEvent(new DragEvent('dragend', { bubbles: true })); moCong(); }); await ngu(2500);
    await chup('ports');
    await fr.evaluate(() => hienTab('')); await chup('hp');  // FR-62 sửa 20/11: Host ở hàng tab trên cùng, ảnh này chụp hàng đó
    console.log(JSON.stringify({ W, loi }));
  } finally { await c.close().catch(() => {}); }
  process.exit(0);
})().catch((e) => { console.log('LOI', e.message); process.exit(1); });

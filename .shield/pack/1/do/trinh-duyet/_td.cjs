// Phép đo trình duyệt của lăng kính trinh-duyet (Shield vòng 1, lát A) cho các đơn vị chỉ có bộ e2e cũ không còn chạy được
// (tests/e2e_ssh.cjs, e2e_moi.cjs… tìm Host ở danh sách .ssh-may đã bỏ). Chrome thật của Mac qua CDP 9222 (không launch),
// cầu thử + sshd thử của tests/e2e_thu.sh qua _td.sh: Host srv, srv2 (cùng sshd), hong (cổng đóng), HOME của Host = $T/nha.
// Mỗi đơn vị in "ok  <AC-n> …" hay "HONG <AC-n> …"; đơn vị văng thì in "KHONG-DO <AC-n> …" (không đo được). UNIT="AC-6 AC-7" chạy một phần.
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = (process.env.E2E_URL || '').replace(/\/$/, ''), T = process.env.T || '', DK = T + '/dk', N = T + '/nha', NS = 'trinh-duyet-hunter';
if (!URL_ || /:8301\b/.test(URL_) || !T) { console.log('KHONG-DO thiếu E2E_URL, T hoặc đang trỏ cầu thật'); process.exit(3); }
const GOC = path.join(__dirname, '../../../../..');
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (d, t) => fetch(URL_ + d, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: URL_ }, body: JSON.stringify(t) }).then((r) => r.json());
const tt = () => fetch(URL_ + '/ssh/trang-thai').then((r) => r.json());
const tm = (...a) => { try { return execFileSync('/opt/homebrew/bin/tmux', ['-L', process.env.SOCK, ...a], { encoding: 'utf8', env: { ...process.env, TMUX_TMPDIR: process.env.TMUX_TMPDIR } }); } catch (e) { return ''; } };
const thuMuc = (u) => { const d = `${N}/${NS}.${u}`; fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); return d; };
let hongTong = 0, coDo = 0;
const DS = {};
const don = (u, f) => { DS[u] = f; };

// Một trang mới: shell + khung SSH. clipboard giả ghi vào window.top.__chep.
async function moTrang(b, { mau = 'light', rong = 1280, cao = 800 } = {}) {
  const c = await b.newContext({ viewport: { width: rong, height: cao }, colorScheme: mau });
  for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(path.join(GOC, 'app', f), 'utf8') });
  await c.addInitScript({ content: "try{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(t)=>{(window.top.__chep=window.top.__chep||[]).push(t)},readText:async()=>''}})}catch(e){}" });
  const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message)); p.on('dialog', (d) => d.dismiss().catch(() => {}));
  await p.goto(URL_ + '/#ssh'); await p.waitForSelector('#ssh-khung iframe');
  const fr = await (await p.$('#ssh-khung iframe')).contentFrame(), k = p.frameLocator('#ssh-khung iframe');
  const cho = async (fn, ms = 15000, arg) => { const het = Date.now() + ms; while (Date.now() < het) { if (await fr.evaluate(fn, arg).catch(() => false)) return true; await ngu(150); } return false; };
  await cho(() => typeof moHost === 'function' && typeof MAY !== 'undefined' && MAY.length > 0);
  const moHost = async (h, doi = true) => { await fr.evaluate((x) => moHost(x), h); if (doi) { await cho((x) => !!PHIEN[x] && PHIEN[x].tabs.length > 0 && san(x) && document.querySelector('#t-tt')?.dataset.tt === 'xong', 40000, h); await ngu(1200); } };
  const chuTerm = (h) => fr.evaluate((x) => { const t = XT[x || chon]; if (!t) return ''; const bf = t.term.buffer.active; let s = ''; for (let i = 0; i < bf.length; i++) s += bf.getLine(i).translateToString(true) + '\n'; return s; }, h);
  const vaoTerm = async () => { const r = await k.locator('#khung>.xt.hien').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await ngu(300); };
  const go = async (s, ms = 600) => { await p.keyboard.type(s); await p.keyboard.press('Enter'); await ngu(ms); };
  const moTep = async (d) => { await fr.evaluate((x) => moDuong(x), d); await cho((x) => { const b = tabHien(); return !!b && b.duong === x && !!b.ed; }, 15000, d); await ngu(400); };
  const chuTep = () => fr.evaluate(() => tabHien()?.ed?.lay() ?? null);
  const vaoTep = async () => { await k.locator('.trang.hien .cm-content').click(); await p.keyboard.press('Meta+ArrowDown').catch(() => {}); await ngu(100); };
  const bamHai = async (loc, ms) => { const r = await loc.boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.click(x, y); await ngu(ms); await p.mouse.click(x, y); };
  const hop = () => fr.evaluate(() => { const o = document.querySelector('#hop'); if (!o || o.hidden) return null; const t = document.querySelector('#hop-the');
    return { role: t.getAttribute('role'), modal: t.getAttribute('aria-modal'), tua: document.querySelector('#hop-tua').textContent, noi: document.querySelector('#hop-noi').textContent,
      nut: [...document.querySelectorAll('#hop-nut button')].map((b) => ({ chu: b.textContent, nguy: b.className.includes('nguy'), chinh: b.classList.contains('chinh') })), focus: document.activeElement && document.activeElement.textContent }; });
  const vaoCay = async (d) => { await p.click('#st-them'); await ngu(200); await p.click('#st-di-muc'); await ngu(300); await p.fill('#st-duong', d); await p.press('#st-duong', 'Enter');
    const het = Date.now() + 15000; while (Date.now() < het) { if (await p.evaluate((x) => [...document.querySelectorAll('#st-ds .st-hang')].some((b) => (b.dataset.duong || '').startsWith(x + '/')) || /empty/i.test(document.querySelector('#st-ds')?.innerText || ''), d)) break; await ngu(200); } await ngu(500); };
  const hang = (d) => p.locator(`#st-ds .st-hang[data-duong="${d.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\a ')}"]`);
  const hangDs = () => p.evaluate(() => [...document.querySelectorAll('#st-ds .st-hang')].map((b) => b.dataset.duong));
  const menuCay = async (d, id) => { await hang(d).first().click({ button: 'right' }); await ngu(300); await p.click(id); await ngu(400); };
  const nhapTen = async (ten) => { await p.waitForSelector('#st-ds .st-nhap', { timeout: 5000 }); await p.fill('#st-ds .st-nhap', ten); await p.press('#st-ds .st-nhap', 'Enter'); await ngu(1500);
    return p.evaluate(() => (document.querySelector('#st-ds .st-loi') || {}).textContent || ''); };
  return { vaoCay, hang, hangDs, menuCay, nhapTen, c, p, fr, k, loi, cho, moHost, chuTerm, vaoTerm, go, moTep, chuTep, vaoTep, bamHai, hop };
}
const tatHet = async () => { for (const host of ['srv', 'srv2', 'hong']) await post('/ssh/tat', { host, tren_host: true }).catch(() => {}); await ngu(500); };

// ── AC-6: bấm đúp không vượt bước xác nhận (FR-21): × của tab tệp đang sửa, Reload from Host, Overwrite
don('AC-6', async (x, kiem) => {
  const d = thuMuc('AC-6'), f = d + '/a.conf'; fs.writeFileSync(f, 'mot\nhai\n');
  await x.moHost('srv'); await x.moTep(f); await x.vaoTep(); await x.p.keyboard.type('#sua'); await ngu(300);
  const X_ = x.k.locator('#tabs .tab[aria-selected="true"] .tab-x, #tabs .tab.chon .tab-x').first();
  const Xc = (await X_.count()) ? X_ : x.k.locator('#tabs .tab-x').last();
  for (const ms of [0, 150, 300, 500]) {
    await x.bamHai(Xc, ms); await ngu(200);
    kiem(`bấm đúp × của tab đang sửa cách ${ms} ms: tab còn, chữ còn, tệp trên Host không đổi`, (await x.chuTep() || '').includes('#sua') && fs.readFileSync(f, 'utf8') === 'mot\nhai\n', JSON.stringify(await x.hop()));
    await x.p.keyboard.press('Escape'); await ngu(250);
  }
  fs.appendFileSync(f, '#xa\n'); await x.p.keyboard.press('Meta+s'); await ngu(1200);
  const de = x.k.locator('.trang-dau button', { hasText: 'Overwrite' }).first();
  await de.waitFor({ timeout: 5000 }).catch(() => {});
  for (const ms of [0, 200, 400]) {
    await x.bamHai(de, ms); await ngu(300);
    kiem(`xung đột: bấm đúp Overwrite cách ${ms} ms không ghi đè bản trên Host`, fs.readFileSync(f, 'utf8').includes('#xa') && !fs.readFileSync(f, 'utf8').includes('#sua'));
    await x.p.keyboard.press('Escape'); await ngu(250);
  }
});

// ── AC-126: hộp thoại Reload from Host (chưa lưu) và Overwrite (xung đột)
don('AC-126', async (x, kiem) => {
  const d = thuMuc('AC-126'), f = d + '/b.txt'; fs.writeFileSync(f, 'goc\n');
  await x.moHost('srv'); await x.moTep(f); await x.vaoTep(); await x.p.keyboard.type('sua126 '); await ngu(300);
  const moLay = async () => { await x.fr.evaluate(() => { const b = tabHien(); b.tepNut.lay.click(); }); await ngu(150); };
  await moLay(); let h = await x.hop();
  kiem('Reload from Host có chữ chưa lưu: mở hộp thoại role=dialog aria-modal, hai nút Cancel và Discard Changes', !!h && h.role === 'dialog' && h.modal === 'true' && h.nut.map((n) => n.chu).sort().join('|') === 'Cancel|Discard Changes', JSON.stringify(h));
  kiem('Discard Changes vai nguy hiểm, không chọn sẵn: con trỏ ở Cancel', !!h && h.nut.find((n) => n.chu === 'Discard Changes')?.nguy && h.focus === 'Cancel', JSON.stringify(h));
  await x.p.keyboard.press('Enter'); await ngu(100);
  kiem('Enter trong HAI_MS không làm gì: hộp còn, chữ còn', !!(await x.hop()) && (await x.chuTep()).includes('sua126'));
  await ngu(700); await x.p.keyboard.press('Enter'); await ngu(300);
  kiem('Enter sau HAI_MS là Cancel: hộp đóng, chữ còn', !(await x.hop()) && (await x.chuTep()).includes('sua126'));
  await moLay(); await x.p.keyboard.press('Escape'); await ngu(300);
  kiem('Esc đóng hộp, chữ còn', !(await x.hop()) && (await x.chuTep()).includes('sua126'));
  await moLay(); const nutBo = x.k.locator('#hop-nut button', { hasText: 'Discard Changes' });
  await nutBo.click(); await ngu(300);
  kiem('bấm Discard Changes ngay trong HAI_MS (như bấm đúp lọt) không bỏ chữ', (await x.chuTep()).includes('sua126'));
  await ngu(700); if (await x.hop()) await nutBo.click(); await ngu(1200);
  kiem('Discard Changes sau HAI_MS: tab về bản trên Host', (await x.chuTep()) === 'goc\n' || (await x.chuTep()) === 'goc', JSON.stringify(await x.chuTep()));
  await x.vaoTep(); await x.p.keyboard.type('#sua2'); fs.writeFileSync(f, 'goc\n#xa\n'); await x.p.keyboard.press('Meta+s'); await ngu(1200);
  await x.fr.evaluate(() => tabHien().nutDe.click()); await ngu(150); h = await x.hop();
  kiem('Overwrite khi xung đột: hộp hai nút Cancel và Overwrite, Overwrite nguy hiểm, con trỏ ở Cancel', !!h && h.nut.map((n) => n.chu).sort().join('|') === 'Cancel|Overwrite' && h.nut.find((n) => n.chu === 'Overwrite').nguy && h.focus === 'Cancel', JSON.stringify(h));
  await ngu(700); await x.p.keyboard.press('Enter'); await ngu(600);
  kiem('Enter ở hộp Overwrite là Cancel: bản trên Host giữ nguyên', fs.readFileSync(f, 'utf8') === 'goc\n#xa\n');
  const bl = await x.fr.evaluate(() => document.body.innerText);
  kiem('không còn chữ kiểu haiLan (Discard changes?, Click again to overwrite)', !/Discard changes\?|Click again to overwrite/.test(bl));
});

// ── AC-12: xung đột cho xem khác biệt, chỉ ra dòng của Host và dòng đang sửa
don('AC-12', async (x, kiem) => {
  const d = thuMuc('AC-12'), f = d + '/c.conf'; fs.writeFileSync(f, 'dong1\ndong2\n');
  await x.moHost('srv'); await x.moTep(f); await x.vaoTep(); await x.p.keyboard.type('#cua-toi'); await ngu(200);
  fs.writeFileSync(f, 'dong1\ndong2\n#cua-host\n'); await x.p.keyboard.press('Meta+s'); await ngu(1200);
  const tt_ = await x.fr.evaluate(() => tabHien().el.closest('body').innerText);
  kiem('lưu khi Host đã đổi: báo xung đột, tệp trên Host không bị ghi', /Changed on the Host/i.test(tt_) && !fs.readFileSync(f, 'utf8').includes('#cua-toi'));
  await x.fr.evaluate(() => tabHien().nutKhac.click()); await ngu(1200);
  const kh = await x.fr.evaluate(() => { const o = document.querySelector('.trang.hien .khac') || document.querySelector('.khac'); return o ? { cu: [...o.querySelectorAll('.cu')].map((e) => e.textContent), moi: [...o.querySelectorAll('.moi')].map((e) => e.textContent), chu: o.innerText } : null; });
  kiem('Show diff: dòng − là của Host (#cua-host), dòng + là chữ đang sửa (#cua-toi)', !!kh && kh.cu.some((t) => t.includes('#cua-host')) && kh.moi.some((t) => t.includes('#cua-toi')), JSON.stringify(kh));
});

// ── AC-10: tệp bị xoá báo đúng lý do và cứu được chữ; tạo lại không ghi đè tệp đã có
don('AC-10', async (x, kiem) => {
  const d = thuMuc('AC-10'), f = d + '/e.txt'; fs.writeFileSync(f, 'mot\n');
  await x.moHost('srv'); await x.moTep(f); await x.vaoTep(); await x.p.keyboard.type('cuu10 '); fs.unlinkSync(f); await x.p.keyboard.press('Meta+s'); await ngu(1300);
  const s = await x.fr.evaluate(() => { const b = tabHien(); return { mat: !!b.mat, loi: b.loi, chu: document.querySelector('.trang.hien')?.innerText || '', thanh: b.bar ? b.bar.innerText : '', tao: !!b.nutTao && b.nutTao.style.display !== 'none' }; });
  kiem('tệp bị xoá: báo đã bị xoá (không phải thiếu quyền), có Recreate, chữ còn trong tab', s.mat && !/permission/i.test(s.chu + s.thanh + s.loi) && /delet|no longer|removed/i.test(s.chu + s.thanh + s.loi) && s.tao && (await x.chuTep()).includes('cuu10'), JSON.stringify(s).slice(0, 300));
  fs.writeFileSync(f, 'nguoi-khac\n');
  await x.fr.evaluate(() => tabHien().nutTao.click()); await ngu(1300);
  kiem('trong lúc đó có người tạo lại tệp: Recreate không ghi đè tệp đã có', fs.readFileSync(f, 'utf8') === 'nguoi-khac\n', JSON.stringify(fs.readFileSync(f, 'utf8')));
  fs.unlinkSync(f); await x.fr.evaluate(() => { tabHien().mat = true; tabHien().nutTao.click(); }); await ngu(1300);
  kiem('tệp vẫn mất: Recreate ghi lại đúng chữ đang sửa', fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('cuu10'), fs.existsSync(f) ? JSON.stringify(fs.readFileSync(f, 'utf8')) : 'không có tệp');
});

// ── AC-17: lỗi không hiện chuỗi thô của ssh hay sh
don('AC-17', async (x, kiem) => {
  const co = await x.fr.evaluate(() => MAY.map((m) => m.ten));
  if (!co.includes('hong')) throw new Error('trang không thấy Host hong: ' + co.join(','));
  await x.fr.evaluate(() => moHost('hong')); await ngu(15000);
  const ui = [];
  for (const f of x.p.frames()) ui.push(await f.evaluate(() => { const o = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const e = n.parentElement; if (!e || e.closest('script,style,.xterm,.xt')) continue; if (n.textContent.trim()) o.push(n.textContent.trim()); } document.querySelectorAll('[title]').forEach((e) => o.push(e.title)); return o.join(' ¦ '); }).catch(() => ''));
  const st = await tt(), ph = (st.phien || {}).hong || {};
  const tho = /client_loop|\/bin\/sh|ssh: |Connection refused|port 9\b|kex_exchange|Permission denied \(|Broken pipe/i;
  const chu = ui.join(' ¦ ');
  const coBao = /Could not|cannot|Can.t|unreachable|disconnected|lost|Reconnect|not connect|refused|failed/i.test(chu);
  kiem('Host không tới được: giao diện có báo bằng lời, không có chuỗi thô của ssh hay sh', coBao && !tho.test(chu), JSON.stringify(chu.match(new RegExp('.{0,80}(' + tho.source + ').{0,40}', 'i')) || chu.slice(-400)));
  kiem('trạng thái cầu gửi trang (/ssh/trang-thai) cho Host đó không mang chuỗi thô', !tho.test(JSON.stringify(ph)), JSON.stringify(ph).slice(0, 300));
});

// ── AC-7: Host bấm sau cùng là Host được chọn
don('AC-7', async (x, kiem) => {
  await x.fr.evaluate(() => { moHost('srv2'); moHost('srv'); }); await x.cho(() => !!PHIEN.srv && san('srv'), 40000); await ngu(4000);
  kiem('bấm srv2 rồi srv ngay: sau khi mọi phản hồi về, Host đang chọn là srv', (await x.fr.evaluate(() => chon)) === 'srv', await x.fr.evaluate(() => chon + ' ' + Object.keys(PHIEN)));
  await x.fr.evaluate(() => { moHost('srv2'); }); await ngu(50); await x.fr.evaluate(() => { moHost('srv'); }); await ngu(5000);
  kiem('srv2 đang mở dở mà bấm lại srv: vẫn ở srv', (await x.fr.evaluate(() => chon)) === 'srv');
});

// ── AC-19: hai tên Host cùng máy không chung kết nối
don('AC-19', async (x, kiem) => {
  await x.moHost('srv'); await x.moHost('srv2');
  const ds = fs.readdirSync(DK);
  kiem('srv và srv2 (cùng đích) mỗi tên một ControlPath riêng theo tên Host', ds.includes('srv') && ds.includes('srv2'), JSON.stringify(ds));
  await post('/ssh/tat', { host: 'srv2' }); await ngu(800);
  const st = await tt();
  kiem('ngắt srv2 không kéo srv: srv còn Phiên và master', !!(st.phien && st.phien.srv) && fs.readdirSync(DK).includes('srv'), JSON.stringify(Object.keys(st.phien || {})));
});

// ── AC-51: chữ gõ ngay sau khi bấm Host tới đúng Host, đủ ký tự đầu
don('AC-51', async (x, kiem) => {
  await x.moHost('srv2'); await x.vaoTerm();
  // Đường người dùng: ⌘O (Open Host…) từ terminal của srv2, gõ tên, Enter, rồi gõ ngay lệnh khi srv chưa nối xong
  await x.p.keyboard.press('Meta+KeyO'); await ngu(400); await x.p.keyboard.type('srv'); await ngu(250);
  const bang = await x.p.evaluate(() => [...document.querySelectorAll('#bang-ds [role=option], #bang-ds > *')].map((e) => e.textContent.trim()).slice(0, 6));
  await x.p.keyboard.press('Enter'); await x.p.keyboard.type('echo td51-abc', { delay: 15 }); await x.p.keyboard.press('Enter');
  await x.cho(() => !!PHIEN.srv && san('srv'), 40000); await ngu(3500);
  const a = await x.chuTerm('srv'), b2 = await x.chuTerm('srv2');
  kiem('Open Host srv rồi gõ ngay: đủ "echo td51-abc" chạy ở srv, không mất ký tự đầu, không rơi vào srv2', /(^|\n)td51-abc\s*(\n|$)/.test(a) && !b2.includes('td51'), JSON.stringify({ bang, srv: a.split('\n').filter((l) => l.includes('td51') || l.includes('51')), srv2: b2.split('\n').filter((l) => l.includes('td51')) }));
});

// ── AC-20: phím của app bắt được ở mọi frame (terminal), kể cả chuỗi Cmd+K Cmd+S; xterm không gửi phím đó lên Host
don('AC-20', async (x, kiem) => {
  await x.moHost('srv'); await x.vaoTerm();
  await x.fr.evaluate(() => { window.__d = []; XT[chon].term.onData((d) => window.__d.push(d)); });
  await x.p.keyboard.press('Meta+Shift+KeyP'); await ngu(500);
  kiem('Cmd+Shift+P từ terminal mở Bảng lệnh của khung', await x.p.evaluate(() => !document.querySelector('#bang').hidden));
  await x.p.keyboard.press('Escape'); await ngu(300); await x.vaoTerm();
  await x.p.keyboard.press('Meta+KeyK'); await ngu(150); await x.p.keyboard.press('Meta+KeyS'); await ngu(600);
  const ph = await x.p.evaluate(() => ({ hien: !document.querySelector('#bang').hidden, chu: document.querySelector('#bang-ds')?.innerText.slice(0, 400) || '' }));
  kiem('Cmd+K Cmd+S từ terminal mở bảng Keyboard Shortcuts', ph.hien && /cmd|⌘/i.test(ph.chu), JSON.stringify(ph).slice(0, 300));
  await x.p.keyboard.press('Escape'); await ngu(300);
  const d = (await x.fr.evaluate(() => window.__d.join(''))).replace(/\x1b\[<\d+;\d+;\d+[Mm]/g, '');
  kiem('các phím app ấy không tới shell trên Host (xterm không gửi byte nào)', d === '', JSON.stringify(d));
});

// ── AC-21: phím của máy xa không bị app giữ (Ctrl+C, Ctrl+G)
don('AC-21', async (x, kiem) => {
  await x.moHost('srv'); await x.vaoTerm();
  await x.go('sleep 30; echo td21-xong', 800); await x.p.keyboard.press('Control+KeyC'); await ngu(500); await x.go('echo td21-sau', 1500);
  const s = await x.chuTerm();
  kiem('Ctrl+C trong terminal tới shell: sleep bị ngắt, lệnh sau chạy ngay', /\ntd21-sau/.test(s) && !/\ntd21-xong/.test(s), JSON.stringify(s.split('\n').filter((l) => l.includes('td21'))));
  const nhan = []; await x.fr.evaluate(() => { window.__d = []; XT[chon].term.onData((d) => window.__d.push(d)); });
  await x.p.keyboard.press('Control+KeyG'); await ngu(300);
  kiem('Ctrl+G trong terminal tới xterm (byte 0x07), không bị app nuốt', (await x.fr.evaluate(() => window.__d.join(''))).includes('\x07'));
});

// ── AC-26: Option+Cmd+C lấy đường dẫn tệp
don('AC-26', async (x, kiem) => {
  const d = thuMuc('AC-26'), f = d + '/duong dan.txt'; fs.writeFileSync(f, 'a\n');
  await x.moHost('srv'); await x.moTep(f); await x.vaoTep(); await x.p.evaluate(() => { window.__chep = []; });
  await x.p.keyboard.press('Alt+Meta+KeyC'); await ngu(600);
  const c = await x.p.evaluate(() => window.__chep || []);
  kiem('Option+Cmd+C trong Tab tệp chép đường dẫn đầy đủ của tệp', c.includes(f), JSON.stringify(c));
  await x.vaoTerm(); await x.p.evaluate(() => { window.__chep = []; }); await x.p.keyboard.press('Alt+Meta+KeyC'); await ngu(600);
  const c2 = await x.p.evaluate(() => window.__chep || []);
  kiem('Option+Cmd+C từ terminal cũng tới khung (chép một đường dẫn)', c2.length === 1 && c2[0].startsWith('/'), JSON.stringify(c2));
});

// ── AC-32: giao diện toàn tiếng Anh
don('AC-32', async (x, kiem) => {
  await x.moHost('srv');
  const VN = /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/;
  const lay = async () => { const ra = []; for (const f of x.p.frames()) { const t = await f.evaluate(() => { const o = []; const w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const e = n.parentElement; if (!e || e.closest('script,style,.xterm,.cm-content,.xt')) continue; const s = n.textContent.trim(); if (s) o.push(s); }
    document.querySelectorAll('[title],[aria-label],[placeholder]').forEach((e) => ['title', 'aria-label', 'placeholder'].forEach((a) => e.getAttribute(a) && o.push(e.getAttribute(a)))); return o; }).catch(() => []); ra.push(...t.map((s) => [f.url().replace(URL_, ''), s])); } return ra; };
  const tat = [];
  for (const m of ['ssh', 'trigger', 'secret', 'api', 'cai-dat']) { await x.p.evaluate((h) => { location.hash = h; }, m); await ngu(2500); tat.push(...(await lay()).map((r) => [m, ...r])); }
  const vn = tat.filter((r) => VN.test(r[2]) && !r[2].includes(NS));
  kiem(`mọi trang (SSH, Jenkins, Secrets, API, Setup): ${tat.length} chuỗi hiện ra, không chuỗi nào tiếng Việt`, tat.length > 50 && vn.length === 0, JSON.stringify(vn.slice(0, 6)));
});

// ── AC-58: terminal theo theme của app, đổi theme không mất Phiên, không chừa cột thanh cuộn
don('AC-58', async (x, kiem) => {
  await x.moHost('srv'); await x.vaoTerm(); await x.go('echo td58-con', 800);
  const doMau = () => x.fr.evaluate(() => { const t = XT[chon]; const bg = getComputedStyle(document.body).backgroundColor; const xs = document.querySelector('#khung>.xt.hien .xterm-viewport') || document.querySelector('#khung>.xt.hien'); return { term: t.term.options.theme && t.term.options.theme.background, body: bg, vp: xs ? getComputedStyle(xs).backgroundColor : '', cols: t.term.cols }; });
  const sang = await doMau(); await x.p.emulateMedia({ colorScheme: 'dark' }); await ngu(1500); const toi = await doMau();
  const rgb = (s) => (s || '').replace(/\s/g, '').toLowerCase();
  kiem('đổi theme hệ thống sáng → tối: màu nền terminal đổi theo', !!sang.term && !!toi.term && rgb(sang.term) !== rgb(toi.term), JSON.stringify({ sang, toi }));
  const sinh = (c) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return -1; const n = parseInt(m[1], 16); return ((n >> 16) + ((n >> 8) & 255) + (n & 255)) / 3; };
  kiem('theme sáng thì terminal sáng, theme tối thì terminal tối', sinh(sang.term) > 128 && sinh(toi.term) >= 0 && sinh(toi.term) < 128, `${sang.term} ${toi.term}`);
  kiem('đổi theme không mất Phiên, chữ cũ còn', !!(await x.fr.evaluate(() => !!PHIEN.srv)) && (await x.chuTerm()).includes('td58-con'));
  const cot = await x.fr.evaluate(() => { const t = XT[chon].term, el = document.querySelector('#khung>.xt.hien'), sc = el.querySelector('.xterm-screen'), cs = getComputedStyle(el), xe = el.querySelector('.xterm'), xs = xe ? getComputedStyle(xe) : cs; return { rong: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (xe && xe !== el ? parseFloat(xs.paddingLeft) + parseFloat(xs.paddingRight) : 0), pad: [cs.paddingLeft, cs.paddingRight, xs.paddingLeft, xs.paddingRight], man: sc ? sc.getBoundingClientRect().width : 0, o: t._core?._renderService?.dimensions?.css?.cell?.width || 0 }; });
  kiem('xterm không chừa cột cho thanh cuộn: phần thừa bên phải dưới hai ô chữ', cot.o > 0 && cot.rong - cot.man < cot.o * 2 + 20, JSON.stringify(cot));
});

// ── AC-118: Session ▾ là menu, Disconnect và End on Host là hộp thoại
don('AC-118', async (x, kiem) => {
  await x.moHost('srv');
  await x.k.locator('#t-menu').click(); await ngu(300);
  const m = await x.fr.evaluate(() => { const m = document.querySelector('#m-phien'); return { hien: !m.hidden, role: m.getAttribute('role'), muc: [...m.querySelectorAll('[role=menuitem]')].map((b) => b.querySelector('.muc-chu')?.textContent + '|' + (b.querySelector('.muc-ta')?.textContent || '')), focus: document.activeElement.dataset.lam }; });
  kiem('Session ▾ mở menu role=menu, có Extend…, Disconnect, End on Host…, mỗi mục một dòng hậu quả', m.hien && m.role === 'menu' && ['Extend', 'Disconnect', 'End on Host'].every((t) => m.muc.some((s) => s.startsWith(t))) && m.muc.every((s) => s.split('|')[1].trim().length > 0), JSON.stringify(m));
  const f0 = m.focus; await x.p.keyboard.press('ArrowDown'); await ngu(100); const f1 = await x.fr.evaluate(() => document.activeElement.dataset.lam);
  kiem('mũi tên xuống dời con trỏ sang mục kế', !!f1 && f1 !== f0, `${f0} → ${f1}`);
  await x.p.keyboard.press('Escape'); await ngu(200);
  kiem('Esc đóng menu và trả con trỏ về nút Session', await x.fr.evaluate(() => document.querySelector('#m-phien').hidden && document.activeElement.id === 't-menu'));
  await x.k.locator('#t-menu').click(); await ngu(300); await x.k.locator('#m-phien [data-lam=ngat]').click(); await ngu(200);
  let h = await x.hop();
  kiem('Disconnect mở hộp thoại role=dialog aria-modal, câu hậu quả có số terminal và tên Host, nút ghi Disconnect', !!h && h.role === 'dialog' && h.modal === 'true' && /\d/.test(h.tua + h.noi) && (h.tua + h.noi).includes('srv') && h.nut.some((n) => n.chu === 'Disconnect'), JSON.stringify(h));
  const vong = []; for (let i = 0; i < 4; i++) { await x.p.keyboard.press('Tab'); await ngu(60); vong.push(await x.fr.evaluate(() => !!document.activeElement.closest('#hop-the'))); }
  kiem('Tab không thoát khỏi hộp thoại đang mở', vong.every(Boolean), JSON.stringify(vong));
  await x.p.keyboard.press('Escape'); await ngu(300);
  kiem('Esc đóng hộp thoại, Phiên còn, con trỏ không kẹt trong hộp đã đóng', !(await x.hop()) && (await x.fr.evaluate(() => !!PHIEN.srv && !document.activeElement.closest('#hop'))));
  await x.k.locator('#t-menu').click(); await ngu(300); if (!(await x.k.locator('#m-phien [data-lam=het]').count())) throw new Error('menu không có End on Host (CAU_SSH_GIU?)'); await x.k.locator('#m-phien [data-lam=het]').click(); await ngu(50); await x.p.keyboard.press('Enter'); await ngu(600);
  kiem('End on Host: Enter ngay trong HAI_MS không kết thúc Phiên', !!(await x.fr.evaluate(() => !!PHIEN.srv)) && !!(await x.hop()));
  h = await x.hop();
  kiem('End on Host: nút ghi đúng động từ, nút nguy hiểm không chọn sẵn (Enter không kết thúc mọi thứ)', !!h && h.nut.some((n) => /End/.test(n.chu) && n.nguy && !n.chinh), JSON.stringify(h));
  await ngu(700); await x.p.keyboard.press('Enter'); await ngu(1500);
  kiem('End on Host: Enter sau HAI_MS không kết thúc Phiên (Enter là nút an toàn)', !!(await x.fr.evaluate(() => !!PHIEN.srv)));
});

// ── AC-27: tab terminal tối đa 6, đóng một tab không kéo tab khác
don('AC-27', async (x, kiem) => {
  await x.moHost('srv');
  for (let i = 0; i < 7; i++) { await x.fr.evaluate(() => tabLam('moi')); await ngu(1500); }
  await ngu(1500); const so = await x.fr.evaluate(() => PHIEN.srv.tabs.length);
  kiem('bấm + bảy lần: tối đa 6 tab terminal', so === 6, String(so));
  const ids = await x.fr.evaluate(() => PHIEN.srv.tabs.map((t) => t.id));
  await post('/ssh/tab', { host: 'srv', lam: 'dong', id: ids[0] }); await x.fr.evaluate(() => nap()); await ngu(2000);
  const con = await x.fr.evaluate(() => PHIEN.srv && PHIEN.srv.tabs.map((t) => t.id));
  kiem('đóng tab đầu: năm tab còn lại vẫn đó', !!con && con.length === 5 && ids.slice(1).every((i) => con.includes(i)), JSON.stringify(con));
  await x.vaoTerm(); await x.go('echo td27-song', 1200);
  kiem('tab còn lại vẫn chạy lệnh', (await x.chuTerm()).includes('\ntd27-song'));
});

// ── AC-29: đổi mốc tự tắt chỉ áp dụng cho Phiên đang chạy
don('AC-29', async (x, kiem) => {
  await x.moHost('srv'); const truoc = (await tt()).phien.srv; await x.vaoTerm();
  await x.p.keyboard.press('Meta+Shift+KeyP'); await ngu(400); await x.p.keyboard.type('Set Session Timeout'); await ngu(300); await x.p.keyboard.press('Enter'); await ngu(400);
  await x.p.keyboard.type('8'); await x.p.keyboard.press('Enter'); await ngu(1500);
  const sau = (await tt()).phien.srv;
  await x.moHost('srv2'); const st = await tt(), s2 = st.phien.srv2;
  kiem('Set Session Timeout 8 giờ đổi mốc của Phiên srv thành 480 phút', !!sau && sau.han_phut === 480, `${truoc.han_phut} → ${sau && sau.han_phut}`);
  kiem('Phiên mở sau (srv2) và mặc định của cầu vẫn 240 phút', !!s2 && s2.han_phut === truoc.han_phut && st.han_phut === truoc.han_phut, `${s2 && s2.han_phut} mặc định ${st.han_phut}`);
});

// ── AC-30: dán đường dẫn tệp vào ô đường dẫn thì mở tệp
don('AC-30', async (x, kiem) => {
  const d = thuMuc('AC-30'), f = d + '/mo-tu-o.txt'; fs.writeFileSync(f, 'noi-dung-30\n');
  await x.moHost('srv'); await x.p.click('#st-them'); await ngu(200); await x.p.click('#st-di-muc'); await ngu(300);
  await x.p.fill('#st-duong', f); await x.p.press('#st-duong', 'Enter'); await ngu(2500);
  const b = await x.fr.evaluate(() => { const b = tabHien(); return b && { duong: b.duong, chu: b.ed && b.ed.lay() }; });
  const bao = await x.p.evaluate(() => document.body.innerText).catch(() => '');
  kiem('dán đường dẫn tệp vào ô Go to Folder, Enter: mở tệp đó, không báo không có thư mục', !!b && b.duong === f && (b.chu || '').includes('noi-dung-30') && !/No such folder|not a folder/i.test(bao), JSON.stringify(b));
});

// ── AC-28: đọc thư mục của tab terminal không gõ gì vào terminal, không ghi gì lên Host
don('AC-28', async (x, kiem) => {
  const d = thuMuc('AC-28'); fs.mkdirSync(d + '/con');
  await x.moHost('srv'); await x.vaoTerm(); await x.go('cd ' + d + '/con && clear', 1500);
  const truocNha = fs.readdirSync(N).sort().join(','), truocTm = fs.readdirSync(d).sort().join(',');
  const man0 = await x.chuTerm(); const hist0 = tm('list-windows', '-a');
  await x.vaoTerm(); await x.p.keyboard.press('Meta+Shift+KeyL'); await ngu(3000);
  const man1 = await x.chuTerm();
  const cay = await x.fr.evaluate(() => ft(chon).duong);
  kiem('Reveal in Files (Cmd+Shift+L) đưa Explorer tới đúng thư mục của terminal', [d + '/con', fs.realpathSync(d) + '/con'].includes(cay), JSON.stringify(cay));
  kiem('đọc thư mục không gõ gì vào terminal (màn trước, sau như nhau)', man0.trimEnd() === man1.trimEnd(), JSON.stringify(man1.trimEnd().split('\n').slice(-3)));
  kiem('đọc thư mục không ghi tệp nào lên Host (nhà, thư mục làm việc)', fs.readdirSync(N).sort().join(',') === truocNha && fs.readdirSync(d).sort().join(',') === truocTm);
});

// ── AC-59: Option+click trong terminal không gửi phím mũi tên (đường pty mặc định), Option+kéo chọn được chữ
don('AC-59', async (x, kiem) => {
  await x.moHost('srv'); await x.vaoTerm(); for (let i = 0; i < 6; i++) await x.go('echo td59-' + i, 150);
  await x.fr.evaluate(() => { window.__d = []; XT[chon].term.onData((d) => window.__d.push(d)); });
  const r = await x.k.locator('#khung>.xt.hien .xterm-screen').boundingBox();
  await x.p.keyboard.down('Alt'); await x.p.mouse.click(r.x + 200, r.y + 10); await ngu(500); await x.p.keyboard.up('Alt');
  const d = await x.fr.evaluate(() => window.__d.join(''));
  kiem('Option+click ở dòng khác không gửi phím mũi tên vào shell', !/\x1b\[[ABCD]|\x1bO[ABCD]/.test(d), JSON.stringify(d));
  await x.p.keyboard.down('Alt'); await x.p.mouse.move(r.x + 2, r.y + 4); await x.p.mouse.down(); await x.p.mouse.move(r.x + r.width - 4, r.y + r.height - 4, { steps: 8 }); await x.p.mouse.up(); await x.p.keyboard.up('Alt');
  const chon_ = await x.fr.evaluate(() => XT[chon].term.getSelection());
  kiem('Option+kéo vẫn chọn được chữ', chon_.includes('td59-'), JSON.stringify(chon_.slice(0, 60)));
});

// ── AC-131: nâng cấp WebSocket /ssh/pty từ trang khác origin hay khung sandbox (Origin null) không mở được PTY
don('AC-131', async (x, kiem) => {
  await x.moHost('srv');
  const u = await x.fr.evaluate(() => { const t = PHIEN[chon].tabs[0]; return { host: chon, tab: t.id }; });
  const ws = new URL(URL_); const wsu = `ws://${ws.host}/ssh/pty?host=${encodeURIComponent(u.host)}&tab=${encodeURIComponent(u.tab)}`;
  const thu = `(u)=>new Promise((ok)=>{let w;try{w=new WebSocket(u)}catch(e){return ok('loi '+e.message)}const t=setTimeout(()=>{try{w.close()}catch(e){};ok('cho')},4000);w.onopen=()=>{clearTimeout(t);w.close();ok('mo')};w.onerror=()=>{clearTimeout(t);ok('loi')}})`;
  const sv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<!doctype html><title>x</title>'); }).listen(0, '127.0.0.1'); await ngu(200);
  const p2 = await x.c.newPage(); await p2.goto(`http://127.0.0.1:${sv.address().port}/`);
  const kq1 = await p2.evaluate(`(${thu})(${JSON.stringify(wsu)})`);
  kiem('trang khác origin (127.0.0.1:<cổng khác>) không nối được /ssh/pty', kq1 !== 'mo', kq1);
  const kq2 = await p2.evaluate(`new Promise((ok)=>{const f=document.createElement('iframe');f.setAttribute('sandbox','allow-scripts');f.srcdoc='<script>('+${JSON.stringify(thu)}+')('+${JSON.stringify(JSON.stringify(wsu))}+').then(k=>parent.postMessage(k,"*"))<\\/script>';addEventListener('message',(e)=>ok(e.data));document.body.append(f);setTimeout(()=>ok('het'),8000)})`);
  kiem('khung sandbox (Origin null) không nối được /ssh/pty', kq2 !== 'mo', kq2);
  const kq3 = await x.fr.evaluate(`(${thu})(${JSON.stringify(wsu)})`);
  kiem('đối chứng: chính trang SSH của cầu nối được', kq3 === 'mo', kq3);
  sv.close(); await p2.close();
});


// ── AC-39: tạo tệp, thư mục không ghi đè tên đã có, không chui qua symlink gãy, lỗi quyền báo câu dễ đọc
don('AC-39', async (x, kiem) => {
  const d = thuMuc('AC-39'); fs.writeFileSync(d + '/co.txt', 'giu-nguyen\n'); fs.mkdirSync(d + '/tm'); fs.symlinkSync(d + '/khong-co/dich.txt', d + '/gay'); fs.mkdirSync(d + '/khoa'); fs.chmodSync(d + '/khoa', 0o555);
  await x.moHost('srv'); await x.vaoCay(d);
  await x.menuCay(d + '/tm', '#menu-moi-tep'); let l = await x.nhapTen('../co.txt');
  await x.p.keyboard.press('Escape'); await ngu(300);
  await x.menuCay(d + '/co.txt', '#menu-moi-tep'); l = await x.nhapTen('co.txt');
  kiem('New File trùng tên tệp có sẵn: báo đã có, nội dung tệp cũ giữ nguyên', /already exists/i.test(l) && fs.readFileSync(d + '/co.txt', 'utf8') === 'giu-nguyen\n', JSON.stringify(l));
  await x.p.fill('#st-ds .st-nhap', 'gay'); await x.p.press('#st-ds .st-nhap', 'Enter'); await ngu(1500); l = await x.p.evaluate(() => (document.querySelector('#st-ds .st-loi') || {}).textContent || '');
  kiem('New File trùng tên symlink gãy: không tạo tệp ở đích của link', !fs.existsSync(d + '/khong-co/dich.txt') && !fs.existsSync(d + '/khong-co'), JSON.stringify(l));
  await x.p.keyboard.press('Escape'); await ngu(300);
  await x.menuCay(d + '/co.txt', '#menu-moi-tm'); l = await x.nhapTen('tm');
  kiem('New Folder trùng tên thư mục có sẵn: báo đã có', /already exists/i.test(l), JSON.stringify(l));
  await x.p.keyboard.press('Escape'); await ngu(300);
  await x.menuCay(d + '/khoa', '#menu-moi-tep'); l = await x.nhapTen('moi.txt');
  kiem('tạo trong thư mục không có quyền ghi: câu báo dễ đọc, không chuỗi thô của sh', !!l && !/\/bin\/sh|sh: |touch:|mkdir:|ln:|Permission denied$/.test(l) && !fs.existsSync(d + '/khoa/moi.txt'), JSON.stringify(l));
  await x.p.keyboard.press('Escape'); await ngu(300);
  await x.menuCay(d + '/co.txt', '#menu-moi-tep'); l = await x.nhapTen('moi-39.txt');
  kiem('đối chứng: tên mới thì tạo được tệp rỗng', !l && fs.existsSync(d + '/moi-39.txt'), JSON.stringify(l));
  fs.chmodSync(d + '/khoa', 0o755);
});

// ── AC-40: đổi tên không ghi đè, không chui vào thư mục trùng tên; Tab tệp đi theo tên mới, Cmd+S ghi vào tên mới
don('AC-40', async (x, kiem) => {
  const d = thuMuc('AC-40'); fs.writeFileSync(d + '/a.txt', 'A\n'); fs.writeFileSync(d + '/b.txt', 'B\n'); fs.mkdirSync(d + '/tm');
  await x.moHost('srv'); await x.vaoCay(d);
  await x.menuCay(d + '/a.txt', '#menu-ten'); let l = await x.nhapTen('b.txt');
  kiem('đổi a.txt thành b.txt (đã có): báo đã có, hai tệp giữ nguyên', /already exists/i.test(l) && fs.readFileSync(d + '/b.txt', 'utf8') === 'B\n' && fs.readFileSync(d + '/a.txt', 'utf8') === 'A\n', JSON.stringify(l));
  await x.p.fill('#st-ds .st-nhap', 'tm'); await x.p.press('#st-ds .st-nhap', 'Enter'); await ngu(1500); l = await x.p.evaluate(() => (document.querySelector('#st-ds .st-loi') || {}).textContent || '');
  kiem('đổi a.txt thành tm (thư mục có sẵn): không chui vào tm', fs.existsSync(d + '/a.txt') && !fs.existsSync(d + '/tm/a.txt'), JSON.stringify(l));
  await x.p.keyboard.press('Escape'); await ngu(300);
  await x.moTep(d + '/a.txt'); await x.vaoTep(); await x.p.keyboard.type('dang-sua-40 '); await ngu(200);
  await x.menuCay(d + '/a.txt', '#menu-ten'); await ngu(200);
  const cungTen = await x.nhapTen('c.txt');
  await ngu(800);
  const tab = await x.fr.evaluate(() => { const b = tabHien() || ft(chon).tabs[0]; return b && { duong: b.duong, chu: b.ed.lay() }; });
  kiem('đổi tên tệp đang mở: Tab tệp đi theo tên mới, chữ đang sửa còn', fs.existsSync(d + '/c.txt') && !!tab && tab.duong === d + '/c.txt' && tab.chu.includes('dang-sua-40'), JSON.stringify({ cungTen, tab }));
  await x.fr.evaluate((f) => { const b = ft(chon).tabs.find((t) => t.duong === f); if (b) luu(b); }, d + '/c.txt'); await ngu(1500);
  kiem('lưu sau khi đổi tên ghi vào tên mới, không tạo lại tên cũ', fs.readFileSync(d + '/c.txt', 'utf8').includes('dang-sua-40') && !fs.existsSync(d + '/a.txt'));
});

// ── AC-41: xoá phải xác nhận, chỉ xoá đúng thứ đã xác nhận; cầu từ chối gốc, thư mục nhà, đường rỗng, và xoá không có mã
don('AC-41', async (x, kiem) => {
  const d = thuMuc('AC-41'); fs.writeFileSync(d + '/xoa.txt', 'x\n'); fs.writeFileSync(d + '/ke.txt', 'k\n');
  await x.moHost('srv'); await x.vaoCay(d);
  await x.menuCay(d + '/xoa.txt', '#menu-xoa'); await ngu(80); await x.p.keyboard.press('Enter'); await ngu(250);
  kiem('Enter ngay khi hộp Delete vừa mở (trong 600 ms) không xoá', fs.existsSync(d + '/xoa.txt'));
  await x.p.keyboard.press('Escape'); await ngu(300);
  kiem('Esc đóng hộp, không xoá', fs.existsSync(d + '/xoa.txt') && await x.p.evaluate(() => document.querySelector('#hoi').hidden));
  await x.menuCay(d + '/xoa.txt', '#menu-xoa'); await x.p.waitForFunction(() => !document.querySelector('#hoi-xoa').disabled, null, { timeout: 8000 }).catch(() => {});
  const c = await x.p.evaluate(() => ({ tua: document.querySelector('#hoi-tua').textContent, chi: document.querySelector('#hoi-chi').textContent }));
  await ngu(700); const r = await x.p.locator('#hoi-xoa').boundingBox(); await x.p.mouse.click(r.x + 5, r.y + 5); await ngu(100); await x.p.mouse.click(r.x + 5, r.y + 5); await ngu(1500);
  kiem('xác nhận xoá: hộp nêu đúng tên, chỉ xoá xoa.txt, ke.txt còn', /xoa\.txt/.test(c.tua) && !fs.existsSync(d + '/xoa.txt') && fs.existsSync(d + '/ke.txt'), JSON.stringify(c));
  const hoi = async (duong) => x.fr.evaluate((t) => gui('/ssh/xoa-hoi', { host: 'srv', duong: t }), duong);
  const g = await hoi('/'), nh = await hoi(N), r0 = await hoi(''), nh2 = await hoi(N + '/');
  kiem('cầu không cấp mã xoá cho /, thư mục nhà, đường rỗng', !g.ma && !nh.ma && !r0.ma && !nh2.ma, JSON.stringify({ g, nh, r0, nh2 }).slice(0, 300));
  const kx = await x.fr.evaluate(() => gui('/ssh/xoa', { host: 'srv', ma: '' }));
  kiem('cầu không xoá khi không có mã', !!kx.loi && fs.existsSync(d + '/ke.txt'), JSON.stringify(kx));
});

// ── AC-42: tên lạ (dấu cách, gạch đầu, chữ Việt, nháy, $(), xuống dòng) chạy đúng, không chèn lệnh
don('AC-42', async (x, kiem) => {
  const d = thuMuc('AC-42'); const ten = "-x 'a\" $(touch PWN42) ;tệp.txt"; fs.writeFileSync(d + '/a', 'A\n'); fs.writeFileSync(d + '/b', 'B\n'); fs.writeFileSync(d + '/a\nb', 'AB\n');
  await x.moHost('srv'); await x.vaoCay(d);
  await x.menuCay(d + '/a', '#menu-moi-tep'); const l = await x.nhapTen(ten);
  const ds = fs.readdirSync(d);
  kiem('New File tên lạ: tạo đúng tên đó, không có PWN42 ở đâu cả', ds.includes(ten.normalize('NFC')) && !ds.includes('PWN42') && !fs.existsSync(N + '/PWN42') && !fs.existsSync(T + '/PWN42'), JSON.stringify({ l, ds }));
  const nl = d + '/a\nb';
  const co = await x.hang(nl).count();
  if (!co) throw new Error('cây không hiện hàng tên có xuống dòng: ' + JSON.stringify(await x.hangDs()));
  await x.menuCay(nl, '#menu-xoa'); await x.p.waitForFunction(() => !document.querySelector('#hoi-xoa').disabled, null, { timeout: 8000 }).catch(() => {}); await ngu(700);
  await x.p.click('#hoi-xoa'); await ngu(1500);
  kiem('xoá tệp tên có xuống dòng "a\\nb": chỉ nó mất, a và b còn', !fs.existsSync(nl) && fs.existsSync(d + '/a') && fs.existsSync(d + '/b'), JSON.stringify(fs.readdirSync(d)));
  await x.menuCay(d + '/' + ten.normalize('NFC'), '#menu-ten'); const l2 = await x.nhapTen("đổi tên 'x'.txt");
  kiem('đổi tên tệp tên lạ sang tên có dấu cách, chữ Việt, nháy: đúng tên mới, không PWN42', fs.existsSync(d + "/đổi tên 'x'.txt".normalize('NFC')) && !fs.readdirSync(d).includes('PWN42'), JSON.stringify({ l2, ds: fs.readdirSync(d) }));
});

// ── AC-43: cây mở, gập tại chỗ, tải lười từng cấp, phím phải trái
don('AC-43', async (x, kiem) => {
  const d = thuMuc('AC-43'); fs.mkdirSync(d + '/m1/m2/m3', { recursive: true }); fs.writeFileSync(d + '/m1/m2/m3/sau.txt', 's\n'); fs.writeFileSync(d + '/m1/con.txt', 'c\n'); fs.mkdirSync(d + '/khac'); fs.writeFileSync(d + '/khac/k.txt', 'k\n');
  await x.moHost('srv'); await x.vaoCay(d);
  const doc = []; x.p.on('request', (q) => { if (q.url().endsWith('/ssh/thu-muc')) doc.push(JSON.parse(q.postData() || '{}').duong); });
  await x.hang(d + '/m1').first().click(); await ngu(1500);
  const ds = await x.hangDs(), goc = await x.fr.evaluate(() => ft(chon).duong);
  kiem('bấm thư mục m1: mở tại chỗ (con của m1 hiện ngay dưới m1), gốc cây không đổi', ds.includes(d + '/m1/con.txt') && ds.indexOf(d + '/m1/con.txt') === ds.indexOf(d + '/m1') + 2 - (ds.includes(d + '/m1/m2') ? 0 : 1) && goc === d, JSON.stringify({ goc, ds }));
  kiem('tải lười: chỉ đọc đúng m1, không đọc m1/m2 hay cả cây', doc.length >= 1 && doc.every((t) => t === d + '/m1'), JSON.stringify(doc));
  await x.hang(d + '/m1').first().focus(); await x.p.keyboard.press('ArrowLeft'); await ngu(800);
  kiem('phím trái ở thư mục đang mở: gập lại', !(await x.hangDs()).includes(d + '/m1/con.txt'));
  await x.hang(d + '/khac').first().focus(); await x.p.keyboard.press('ArrowRight'); await ngu(1200);
  kiem('phím phải ở thư mục đang gập: mở ra', (await x.hangDs()).includes(d + '/khac/k.txt'));
  await x.p.keyboard.press('ArrowRight'); await ngu(200);
  kiem('phím phải lần nữa: con trỏ vào con đầu', await x.p.evaluate(() => document.activeElement.dataset.duong) === d + '/khac/k.txt');
  await x.p.keyboard.press('ArrowLeft'); await ngu(200);
  kiem('phím trái ở hàng con: con trỏ về thư mục cha', await x.p.evaluate(() => document.activeElement.dataset.duong) === d + '/khac');
});

// ── AC-44: làm mới giữ trạng thái mở; Copy Path ở cấp sâu đúng đường đầy đủ
don('AC-44', async (x, kiem) => {
  const d = thuMuc('AC-44'); fs.mkdirSync(d + '/p/q', { recursive: true }); fs.writeFileSync(d + '/p/q/sau.txt', 's\n');
  await x.moHost('srv'); await x.vaoCay(d);
  await x.hang(d + '/p').first().click(); await ngu(1200); await x.hang(d + '/p/q').first().click(); await ngu(1200);
  fs.writeFileSync(d + '/p/q/moi.txt', 'm\n');
  await x.p.click('#st-moi'); await ngu(2500);
  const ds = await x.hangDs();
  kiem('Refresh: p và p/q vẫn mở, thấy tệp mới trong p/q', ds.includes(d + '/p/q/sau.txt') && ds.includes(d + '/p/q/moi.txt'), JSON.stringify(ds));
  await x.p.evaluate(() => { window.__chep = []; });
  await x.menuCay(d + '/p/q/sau.txt', '#menu-chep'); await ngu(500);
  const c = await x.p.evaluate(() => window.__chep || []);
  kiem('Copy Path ở hàng cấp sâu: đúng đường đầy đủ của hàng đó', c.includes(d + '/p/q/sau.txt'), JSON.stringify(c));
  const tai = []; x.p.on('request', (q) => { if (/tai|download/i.test(q.url())) tai.push(q.url() + ' ' + (q.postData() || '')); });
  const v = x.hang(d + '/p/q/sau.txt').first().locator('xpath=..').locator('.st-tai');
  if (await v.count()) { await v.click({ force: true }); await ngu(1500); }
  kiem('tải về ở hàng cấp sâu gọi đúng đường đầy đủ', tai.some((t) => t.includes(encodeURIComponent(d + '/p/q/sau.txt')) || t.includes(d + '/p/q/sau.txt')), JSON.stringify(tai).slice(0, 300));
});

// ── AC-45: Cmd+P tìm trong gốc của cây kể cả khi đang đứng ở thư mục con; cây không vượt trần hàng mà không báo
don('AC-45', async (x, kiem) => {
  const d = thuMuc('AC-45'); fs.mkdirSync(d + '/a'); fs.mkdirSync(d + '/b'); fs.writeFileSync(d + '/b/tim45-xa.txt', 'x\n'); fs.writeFileSync(d + '/a/tim45-gan.txt', 'x\n');
  const nhieu = d + '/nhieu'; fs.mkdirSync(nhieu); for (let i = 0; i < 2050; i++) fs.writeFileSync(`${nhieu}/f${String(i).padStart(4, '0')}.txt`, '');
  await x.moHost('srv'); await x.vaoCay(d);
  await x.hang(d + '/a').first().click(); await ngu(1200); await x.hang(d + '/a/tim45-gan.txt').first().focus().catch(() => {});
  await x.p.keyboard.press('Meta+KeyP'); await ngu(400); await x.p.keyboard.type('tim45'); await ngu(4000);
  const kq = await x.p.evaluate(() => document.querySelector('#bang-ds')?.innerText || '');
  kiem('Cmd+P khi đang ở a/: tìm cả gốc cây (thấy b/tim45-xa.txt)', kq.includes('tim45-xa') && kq.includes('tim45-gan'), JSON.stringify(kq.slice(0, 300)));
  await x.p.keyboard.press('Escape'); await ngu(300);
  await x.hang(nhieu).first().click(); await ngu(4000);
  const r = await x.p.evaluate(() => ({ n: document.querySelectorAll('#st-ds .st-hang').length, chu: document.querySelector('#st-ds').innerText.match(/List cut at \d+ items|Showing the first \d+ items[^\n]*/) }));
  kiem('mở thư mục 2050 tệp: cây không vẽ quá 2000 hàng tệp và có câu báo cắt', r.n <= 2000 + 10 && !!r.chu, JSON.stringify(r));
});

// ── AC-34: xem trước HTML mặc định không chạy script, không tải gì từ ngoài
don('AC-34', async (x, kiem) => {
  const trung = []; const bay = http.createServer((q, r) => { trung.push(q.method + ' ' + q.url); r.end('x'); }).listen(0, '127.0.0.1'); await ngu(200);
  const B = `http://127.0.0.1:${bay.address().port}`, d = thuMuc('AC-34'), f = d + '/tan-cong.html';
  fs.writeFileSync(f, `<!doctype html><html><head><title>x</title><link rel="stylesheet" href="${B}/css"><link rel="preconnect" href="${B}/pre"><script src="${B}/js"></script></head><body><h1 id="h">tieu-de-34</h1><img src="${B}/img"><iframe src="${B}/khung"></iframe><script>document.getElementById('h').textContent='SCRIPT-CHAY';fetch('${B}/fetch');top.__bi=1</script><form action="${B}/form"></form><object data="${B}/obj"></object></body></html>`);
  await x.moHost('srv'); await x.moTep(f); await ngu(500);
  const b = await x.fr.evaluate(() => { const b = tabHien(); if (b && !b.md) xemMd(b, true); return { md: b && !!b.md }; }); await ngu(2500);
  const xem = await x.fr.evaluate(() => { const f = document.querySelector('.trang.hien iframe.md') || document.querySelector('iframe.md'); return f ? { sb: f.getAttribute('sandbox'), csp: (f.srcdoc || '').slice(0, 400) } : null; });
  let chu = ''; for (const fr of x.p.frames()) { const t = await fr.evaluate(() => document.getElementById('h')?.textContent || '').catch(() => ''); if (t) chu = t; }
  kiem('xem trước HTML mở ở khung sandbox không cho script', !!xem && xem.sb !== null && !/allow-scripts/.test(xem.sb), JSON.stringify(xem));
  kiem('script trong tệp không chạy (tiêu đề giữ nguyên, top không bị đụng)', chu === 'tieu-de-34' && !(await x.p.evaluate(() => window.__bi)), chu);
  await ngu(1500);
  kiem('không request nào ra ngoài (css, js, img, iframe, preconnect, fetch, object)', trung.length === 0, JSON.stringify(trung));
  bay.close();
});


const sh = (l) => { try { return execFileSync('/bin/bash', ['-c', l], { encoding: 'utf8', timeout: 20000 }); } catch (e) { return (e.stdout || '') + ''; } };
const catKetNoi = () => { const pid = fs.readFileSync(T + '/sshd.pid', 'utf8').trim(); sh(`pkill -P ${pid} 2>/dev/null; true`); };
const chuTab = async (x, i) => { await x.fr.evaluate((n) => { const t = PHIEN[chon].tabs[n]; const e = document.querySelectorAll('#ttabs .ttab:not(.ttab-cong) .tab-ten')[n]; if (e) e.click(); }, i); await ngu(1500); };

// ── AC-11: terminal ghi dấu đứt khi mất kết nối, lệnh terminal có ServerAlive; trang báo đứt
don('AC-11', async (x, kiem) => {
  await x.moHost('srv'); await x.fr.evaluate(() => tabLam('moi')); await ngu(3000);
  const lenh = sh(`TMUX_TMPDIR='${process.env.TMUX_TMPDIR}' /opt/homebrew/bin/tmux -L '${process.env.SOCK}' list-panes -a -F '#{pane_id} #{pane_start_command}' 2>/dev/null`);
  kiem('lệnh ssh của mỗi tab có ServerAliveInterval và ServerAliveCountMax', /ServerAliveInterval=\d+/.test(lenh) && /ServerAliveCountMax=\d+/.test(lenh), lenh.slice(0, 300));
  const thay = { dau: [], tt: new Set() }; let xong = false;
  const nhin = (async () => { while (!xong) { const ds = fs.readdirSync(DK).filter((f) => /^dut-/.test(f)); if (ds.length) thay.dau = [...new Set([...thay.dau, ...ds])]; const t = await x.fr.evaluate(() => document.querySelector('#t-tt')?.dataset.tt).catch(() => ''); if (t) thay.tt.add(t); await ngu(150); } })();
  catKetNoi(); await ngu(9000); xong = true; await nhin;
  kiem('cắt kết nối: mỗi tab (2 tab) một dấu đứt dut-… theo pane', thay.dau.length >= 2, JSON.stringify(thay.dau));
  kiem('trang báo đứt hay đang nối lại (không còn Connected)', thay.tt.has('dut') || thay.tt.has('lai'), JSON.stringify([...thay.tt]));
});

// ── AC-113 (phần mạng rớt mà IP không đổi): tab đứt thì Jig tự nối lại khi có đường, không ai bấm; trang hiện đang nối lại
don('AC-113', async (x, kiem) => {
  await x.moHost('srv'); await x.vaoTerm(); await x.go('echo td113-truoc', 800);
  const tts = new Set(); let xong = false;
  const nhin = (async () => { while (!xong) { const t = await x.fr.evaluate(() => document.querySelector('#t-tt')?.dataset.tt).catch(() => ''); if (t) tts.add(t); await ngu(150); } })();
  catKetNoi(); const luc = Date.now(); let lai = false;
  for (let i = 0; i < 120; i++) { await ngu(500); if (i > 4 && (await x.fr.evaluate(() => document.querySelector('#t-tt')?.dataset.tt)) === 'xong' && !fs.readdirSync(DK).some((f) => /^dut-/.test(f))) { lai = true; break; } }
  xong = true; await nhin;
  kiem('sau khi đứt, trang có trạng thái Reconnecting (lai) hay Disconnected trước khi về Connected', tts.has('lai') || tts.has('dut'), JSON.stringify([...tts]));
  kiem('sshd vẫn nghe: Jig tự nối lại không cần bấm, về Connected, hết dấu đứt', lai, `${Date.now() - luc} ms ${JSON.stringify([...tts])}`);
  await ngu(1500); await x.vaoTerm(); await x.go('echo td113-sau', 1500);
  kiem('nối lại xong gõ tiếp được', (await x.chuTerm()).includes('\ntd113-sau'));
});

// ── AC-83: nối lại mở lại mỗi tab ở thư mục đã làm việc, không tráo thư mục giữa hai tab
don('AC-83', async (x, kiem) => {
  const d = thuMuc('AC-83'); fs.mkdirSync(d + '/mot'); fs.mkdirSync(d + '/hai');
  await x.moHost('srv'); await x.vaoTerm(); await x.go(`cd ${d}/mot`, 800);
  await x.fr.evaluate(() => tabLam('moi')); await ngu(3000); await x.vaoTerm(); await x.go(`cd ${d}/hai`, 800);
  catKetNoi();
  for (let i = 0; i < 120; i++) { await ngu(500); if (i > 4 && (await x.fr.evaluate(() => document.querySelector('#t-tt')?.dataset.tt)) === 'dut') break; if (i > 4 && (await x.fr.evaluate(() => document.querySelector('#t-tt')?.dataset.tt)) === 'xong' && !fs.readdirSync(DK).some((f) => /^dut-/.test(f))) break; }
  if ((await x.fr.evaluate(() => document.querySelector('#t-tt')?.dataset.tt)) === 'dut') { await x.k.locator('#t-noi').click().catch(() => {}); }
  for (let i = 0; i < 80; i++) { await ngu(500); if ((await x.fr.evaluate(() => document.querySelector('#t-tt')?.dataset.tt)) === 'xong' && !fs.readdirSync(DK).some((f) => /^dut-/.test(f))) break; }
  await ngu(2000);
  const pw = [];
  for (const i of [0, 1]) { await chuTab(x, i); await x.vaoTerm(); await x.go('pwd', 1200); const m = (await x.chuTerm()).split('\n').filter((l) => l.startsWith('/') && l.includes(NS)); pw.push(m[m.length - 1] || ''); }
  const r = (q) => [q, fs.realpathSync(q)];
  kiem('sau khi nối lại: tab 1 ở mot, tab 2 ở hai (không về home, không tráo)', r(d + '/mot').includes(pw[0]) && r(d + '/hai').includes(pw[1]), JSON.stringify(pw));
});

// ── AC-24: Mở nhanh tệp (Cmd+P) có trần, danh sách bị cắt thì báo
don('AC-24', async (x, kiem) => {
  const d = thuMuc('AC-24'); for (let i = 0; i < 205; i++) { const c = `${d}/c${i}`; fs.mkdirSync(c); for (let j = 0; j < 100; j++) fs.writeFileSync(`${c}/td24-${j}.txt`, ''); }
  fs.writeFileSync(d + '/zz-td24-cuoi.txt', '');
  await x.moHost('srv'); await x.vaoCay(d); await x.vaoTerm();
  await x.p.keyboard.press('Meta+KeyP'); await ngu(500); await x.p.keyboard.type('td24'); await ngu(12000);
  const b = await x.p.evaluate(() => ({ chu: document.querySelector('#bang-ds')?.innerText || '', n: document.querySelectorAll('#bang-ds [role=option]').length }));
  kiem('20501 tệp (trần 20000): danh sách Cmd+P báo bị cắt (Too many results / Showing the first …)', /Too many results|Showing the first|cut|Stopped after/i.test(b.chu), JSON.stringify({ n: b.n, cuoi: b.chu.slice(-200) }));
  kiem('vẫn giữ phần đã có: có kết quả hiện ra', b.n > 0 || /td24-/.test(b.chu), String(b.n));
});

// ── AC-25: Tìm trên Host (Cmd+Shift+F) dừng khi huỷ và khi hết giờ, không để lại tiến trình
don('AC-25', async (x, kiem) => {
  const d = thuMuc('AC-25'); fs.writeFileSync(d + '/a.txt', 'td25zq co\n'); sh(`mkfifo '${d}/zz-ong'`);
  const conTim = () => sh(`pgrep -fl 'grep -rnIiF' | grep -v pgrep || true`).trim();
  const bang = () => x.p.evaluate(() => ({ hien: !document.querySelector('#bang').hidden, o: document.querySelector('#bang-o').value, ds: document.querySelector('#bang-ds')?.innerText || '' }));
  await x.moHost('srv'); await x.vaoCay(d);
  const timTu = async () => { await x.p.keyboard.press('Meta+Shift+KeyF'); await ngu(500); await x.p.fill('#bang-o', 'td25zq'); await ngu(100); await x.p.press('#bang-o', 'Enter'); };
  await timTu(); let dang = ''; for (let i = 0; i < 20 && !dang; i++) { await ngu(300); dang = conTim(); }
  const b0 = await bang();
  if (!dang) throw new Error('điều kiện đo không có: không thấy lệnh tìm chạy trên Host ' + JSON.stringify(b0).slice(0, 200));
  await x.p.keyboard.press('Escape'); await ngu(3000);
  kiem('đóng bảng khi đang tìm (huỷ): không còn tiến trình tìm trên Host sau 3 s', !conTim(), conTim());
  await timTu(); await ngu(36000);
  const b = await bang();
  kiem('hết giờ: không còn tiến trình tìm trên Host', !conTim(), conTim());
  await x.p.keyboard.press('Escape');
});

// ── AC-81: Ports: forward theo số cổng, đi nhờ master của Phiên, chỉ nghe loopback, tắt theo Phiên
don('AC-81', async (x, kiem) => {
  const sv = http.createServer((q, r) => r.end('td81-host')).listen(0, '127.0.0.1'); await ngu(200);
  const XA = sv.address().port, MAC = 20000 + Math.floor(Math.random() * 9000);
  await x.moHost('srv');
  const soSsh = () => +sh(`pgrep -f 'ssh -F ${T}/cfg' | wc -l`).trim();
  const truoc = soSsh();
  await x.fr.evaluate(() => moCong()); await ngu(1200);
  await x.k.locator('#pt [data-them]').click(); await ngu(400);
  const mac = await x.fr.evaluate(() => { const f = document.querySelector('#pt form'); return { kieu: f.kieu.value }; });
  kiem('Add port: mặc định Local forward', mac.kieu === 'L', JSON.stringify(mac));
  await x.k.locator('#pt form [name=mac]').fill(String(MAC)); await x.k.locator('#pt form [name=xa]').fill(String(XA)); await x.k.locator('#pt form .j-nut--chinh').click(); await ngu(2500);
  const nghe = sh(`lsof -nP -iTCP:${MAC} -sTCP:LISTEN 2>/dev/null`);
  const lay = await fetch(`http://127.0.0.1:${MAC}/`).then((r) => r.text()).catch((e) => 'loi ' + e.message);
  kiem('local forward tới được dịch vụ trên Host', lay === 'td81-host', lay);
  kiem('cổng Mac chỉ nghe 127.0.0.1', /127\.0\.0\.1:\d+ \(LISTEN\)/.test(nghe) && !/\*:\d+ \(LISTEN\)/.test(nghe), nghe.split('\n').slice(1).join(' | '));
  kiem('không mở thêm tiến trình ssh (đi nhờ master)', soSsh() <= truoc, `${truoc} → ${soSsh()}`);
  const xau = await x.fr.evaluate(() => gui('/ssh/cong', { host: chon, kieu: 'L', mac: '1;touch PWN81', xa: '80', dich: '' }));
  kiem('đầu vào lạ (1;touch PWN81) bị từ chối, không tới ssh', !!xau.loi && !fs.existsSync(N + '/PWN81') && !fs.existsSync(T + '/PWN81'), JSON.stringify(xau));
  await post('/ssh/tat', { host: 'srv', tren_host: true }); await ngu(2000);
  kiem('Phiên tắt thì tunnel tắt', !sh(`lsof -nP -iTCP:${MAC} -sTCP:LISTEN 2>/dev/null`).trim());
  sv.close();
});

// ── AC-57: khung gọn: thao tác tệp còn đường tới (menu …, Bảng lệnh); Reload File from Host từ Bảng lệnh hỏi khi có chữ chưa lưu; ẩn thanh bên thì terminal rộng thêm
don('AC-57', async (x, kiem) => {
  const d = thuMuc('AC-57'), f = d + '/g.txt'; fs.writeFileSync(f, 'goc\n');
  await x.moHost('srv'); await x.moTep(f);
  const m = await x.fr.evaluate(() => { const b = tabHien(); return [...b.them.querySelectorAll('button')].map((n) => n.textContent.trim()); });
  kiem('menu … của Tab tệp có Find, Download, Reload from Host, cỡ chữ', ['Find', 'Download', 'Reload from Host', 'Smaller Text', 'Larger Text'].every((t) => m.some((s) => s.startsWith(t))), JSON.stringify(m));
  await x.vaoTep(); await x.p.keyboard.type('chua-luu57 '); await ngu(200);
  await x.p.keyboard.press('Meta+Shift+KeyP'); await ngu(400); await x.p.keyboard.type('Reload File from Host'); await ngu(300); await x.p.keyboard.press('Enter'); await ngu(800);
  const h = await x.hop();
  kiem('Reload File from Host từ Bảng lệnh khi có chữ chưa lưu: hỏi bằng hộp thoại, chữ còn', !!h && (await x.chuTep()).includes('chua-luu57'), JSON.stringify(h));
  await x.p.keyboard.press('Escape'); await ngu(300);
  await x.fr.evaluate(() => hienTab('')); await ngu(800);
  const c0 = await x.fr.evaluate(() => XT[chon].term.cols);
  await x.p.keyboard.press('Meta+KeyB'); await ngu(1500);
  const c1 = await x.fr.evaluate(() => XT[chon].term.cols);
  kiem('ẩn thanh bên (Cmd+B): terminal tăng cột', c1 > c0, `${c0} → ${c1}`);
  await x.p.keyboard.press('Meta+KeyB'); await ngu(800);
  const ds = await x.fr.evaluate(() => { const r = document.querySelector('#khung>.xt.hien').getBoundingClientRect(), p = document.querySelector('#pn').getBoundingClientRect(); return { r: [r.top, r.bottom], p: [p.top, p.bottom] }; });
  kiem('terminal nằm trọn trong panel (không bị đẩy khỏi khung)', ds.r[0] >= ds.p[0] - 1 && ds.r[1] <= ds.p[1] + 1, JSON.stringify(ds));
});


// ── X-san.tim-chu-het-gio: Tìm chữ hết giờ mà chưa có dòng nào thì Bảng báo đã dừng sau 30 giây (Host srv có login shell zsh như mọi Mac)
don('X-san.tim-chu-het-gio', async (x, kiem) => {
  const d = thuMuc('X-tim'); fs.writeFileSync(d + '/a.txt', 'td25zq co\n'); sh(`mkfifo '${d}/zz-ong'`);
  const conTim = () => sh(`pgrep -fl 'grep -rnIiF' | grep -v pgrep || true`).trim();
  await x.moHost('srv'); await x.vaoCay(d);
  console.log('    login shell của Host srv: ' + sh(`'${process.env.SSH_THU}' srv 'echo $0 $SHELL'`).trim());
  await x.p.keyboard.press('Meta+Shift+KeyF'); await ngu(500); await x.p.fill('#bang-o', 'td25zq'); await x.p.press('#bang-o', 'Enter');
  let dang = ''; for (let i = 0; i < 20 && !dang; i++) { await ngu(300); dang = conTim(); }
  if (!dang) throw new Error('điều kiện đo không có: lệnh tìm không chạy');
  await ngu(36000);
  const b = await x.p.evaluate(() => document.querySelector('#bang-ds')?.innerText || '');
  kiem('tìm treo tới hết 30 s: Bảng báo "Stopped after 30 seconds", không nói "No matches."', /Stopped after 30 seconds/.test(b) && !/No matches/.test(b), JSON.stringify(b.slice(0, 200)));
});

// ── AC-49: mốc tự tắt nằm trong tmux server: cầu chết thì tới mốc Phiên vẫn tắt, lúc chờ không có tiến trình hẹn
don('AC-49', async (x, kiem) => {
  const cau = () => sh(`pgrep -f '${T.replace(/\/t$/, '')}/src/devops_cau.py' || true`).trim().split('\n').filter(Boolean);
  for (const pid of cau()) sh(`kill ${pid}`); await ngu(1500);
  sh(`CAU_SSH_HAN=50 nohup /bin/bash '${process.env.KHOI}' >/dev/null 2>&1 &`);
  for (let i = 0; i < 50; i++) { if (await tt().then(() => true).catch(() => false)) break; await ngu(200); }
  await x.p.reload(); await ngu(1500); x.fr = await (await x.p.$('#ssh-khung iframe')).contentFrame(); x.k = x.p.frameLocator('#ssh-khung iframe');
  await x.cho(() => typeof moHost === 'function' && MAY.length > 0);
  await x.fr.evaluate(() => moHost('srv')); await x.cho(() => !!PHIEN.srv && san('srv'), 40000); await ngu(2000);
  const S = 'web-srv', het = +tm('show-options', '-qv', '-t', `=${S}:`, '@jig_het').trim();
  kiem('mốc @jig_het nằm trong tmux server, cách bây giờ khoảng 50 s', het > Date.now() / 1000 && het - Date.now() / 1000 <= 55, String(het - Math.round(Date.now() / 1000)));
  await x.c.close().catch(() => {}); for (const pid of cau()) sh(`kill -9 ${pid}`); await ngu(1000);
  kiem('điều kiện đo: cầu đã chết, Phiên tmux còn', !cau().length && tm('has-session', '-t', `=${S}`) !== null && tm('list-sessions', '-F', '#{session_name}').split('\n').includes(S));
  const cho_ = sh(`ps -axo pid,command | grep -E 'jig_het|hen [0-9]{9}' | grep -v grep || true`).trim();
  kiem('lúc chờ không có tiến trình hẹn nào (chỉ đồng hồ trong tmux)', !cho_, cho_);
  while (Date.now() / 1000 < het + 8) await ngu(1000);
  const con = tm('list-sessions', '-F', '#{session_name}').split('\n').filter((t) => t === S || t.startsWith(S + '~'));
  kiem('tới mốc: Phiên tmux tắt dù Jig và cầu đã thoát', con.length === 0, JSON.stringify(con));
  sh(`nohup /bin/bash '${process.env.KHOI}' >/dev/null 2>&1 &`);
  for (let i = 0; i < 50; i++) { if (await tt().then(() => true).catch(() => false)) break; await ngu(200); }
});


// ── AC-121: bộ chọn Host chuyển Phiên một lần bấm; thanh bên không còn danh sách mọi Host; kéo mép 220–520 px, nhớ qua lần mở sau
don('AC-121', async (x, kiem) => {
  await x.moHost('srv'); await x.moHost('srv2');
  await x.p.click('#hp-nut'); await ngu(400);
  const ds = await x.p.evaluate(() => [...document.querySelectorAll('#hp-menu .ssh-may')].map((b) => b.dataset.h));
  await x.p.click('#hp-menu .ssh-may[data-h="srv"]'); await ngu(1500);
  kiem('Open Sessions liệt kê Phiên đang mở; chọn srv là chuyển sang srv trong một lần bấm', ds.includes('srv') && ds.includes('srv2') && (await x.fr.evaluate(() => chon)) === 'srv', JSON.stringify(ds));
  const ben = await x.p.evaluate(() => { const st = document.querySelector('#ssh-nav') || document.querySelector('#st'); return { may: st ? [...st.querySelectorAll('.ssh-may')].filter((e) => !e.closest('#hp-menu')).length : -1, hong: st ? /\bhong\b/.test(st.innerText) : null, tim: !!(st && st.querySelector('input[type=search]')) }; });
  kiem('đang có Phiên: thanh bên không có danh sách mọi Host (Host hong chưa mở không hiện), không có ô tìm Host', ben.may === 0 && ben.hong === false && !ben.tim, JSON.stringify(ben));
  const rong = () => x.p.evaluate(() => Math.round(document.querySelector('#ssh-nav').getBoundingClientRect().width));
  const keo = async (dx) => { const r = await x.p.locator('#ssh-keo').boundingBox(); await x.p.mouse.move(r.x + 3, r.y + 200); await x.p.mouse.down(); await x.p.mouse.move(r.x + 3 + dx, r.y + 200, { steps: 6 }); await x.p.mouse.up(); await ngu(300); };
  await keo(-600); const nho = await rong(); await keo(900); const to = await rong(); await keo(-100); const giua = await rong();
  kiem('kéo mép phải: không dưới 220 px, không quá 520 px', nho >= 218 && nho <= 224 && to >= 516 && to <= 522, `${nho} ${to}`);
  await x.p.reload(); await ngu(2500);
  kiem('độ rộng nhớ qua lần mở sau', Math.abs((await rong()) - giua) <= 2, `${giua} → ${await rong()}`);
});

(async () => {
  const chay = (process.env.UNIT || '').split(/[\s,]+/).filter(Boolean); const ds = chay.length ? chay : Object.keys(DS);
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  setTimeout(() => { console.log('KHONG-DO hết giờ chung'); process.exit(3); }, 20 * 60000).unref();
  for (const u of ds) {
    if (!DS[u]) { console.log(`KHONG-DO ${u} chưa có phép đo`); continue; }
    let x = null; const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${u} ${ten} ${dung ? '' : them}`.trimEnd()); if (!dung) hongTong++; coDo++; };
    try {
      await tatHet(); x = await moTrang(b);
      await Promise.race([DS[u](x, kiem), ngu(150000).then(() => { throw new Error('hết giờ 150 s'); })]);
      if (x.loi.length) console.log(`    lỗi trang ${u}: ${x.loi.slice(0, 3).join(' | ').slice(0, 300)}`);
    } catch (e) { console.log(`KHONG-DO ${u} ${String(e.message || e).split('\n')[0].slice(0, 300)}`); }
    if (x) await x.c.close().catch(() => {});
  }
  await tatHet();
  console.log(hongTong ? `HONG-TONG ${hongTong}` : `XONG ${coDo}`);
  process.exit(0);
})().catch((e) => { console.log('KHONG-DO', String(e.message || e).slice(0, 300)); process.exit(3); });

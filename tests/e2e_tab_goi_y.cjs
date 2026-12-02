// AC-181 (FR-85): Tab gợi ý thư mục ở ô Go to Folder của Explorer. Bấm phím thật trên Chrome của Mac qua CDP (không launch),
// cầu thử + sshd thử (Host "srv") của tests/e2e_thu.sh. Cây thử dựng trong $T/nha, không đụng thư mục nhà thật.
// Chạy qua tests/e2e_tab_goi_y_mac.sh (mac.py e2e); không bao giờ trỏ cầu thật 8301. ANH=<thư mục> thì chụp ảnh sáng, tối.
const fs = require('node:fs');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = (process.env.E2E_URL || '').replace(/\/$/, ''), HOST = process.env.HOST_THU || 'srv', T = process.env.T || '', ANH = process.env.ANH || '';
if (!URL_ || /:8301\b/.test(URL_) || !T) { console.log('VO thiếu E2E_URL, T hoặc đang trỏ cầu thật'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0, ok = 0;
const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} AC-181 ${ten} ${them}`.trimEnd()); if (dung) ok++; else hong++; return dung; };
const post = (d, t) => fetch(URL_ + d, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: URL_ }, body: JSON.stringify(t) }).then((r) => r.json());
let dong = async () => {};
// CSP của cầu cấm unsafe-eval nên không dùng waitForFunction: hỏi lặp bằng evaluate
const cho = async (fr, fn, ms, ten, arg) => { const het = Date.now() + ms; while (Date.now() < het) { if (await fr.evaluate(fn, arg).catch(() => false)) return true; await ngu(150); } console.log('    (chờ quá hạn: ' + ten + ')'); return false; };
setTimeout(async () => { console.log('HONG AC-181 hết giờ'); await post('/ssh/tat', { host: HOST }).catch(() => {}); await dong(); process.exit(3); }, 180000).unref();

// Cây thử: hai thư mục chung tiền tố, một tệp cùng tiền tố (không được gợi ý), một thư mục ẩn, một cấp con có hai thư mục
const N = T + '/nha';
for (const d of ['khac', 'du-an-mot/con/src', 'du-an-mot/con/docs', 'du-an-hai', '.an-du', 'Zeta']) fs.mkdirSync(N + '/' + d, { recursive: true });
fs.writeFileSync(N + '/du-an.txt', 'x\n');

(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' }); dong = () => c.close().catch(() => {});
  const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message));
  // Chrome 9222 dùng chung: giữ theme trước phép so màu và ảnh chụp (tests/e2e_theme.cjs)
  const th = require('./e2e_theme.cjs').giuTheme(p, 'light');
  await p.goto(URL_ + '/#ssh'); await p.waitForSelector('#ssh-khung iframe');
  const f = await (await p.$('#ssh-khung iframe')).contentFrame();
  await cho(f, () => typeof moHost === 'function' && typeof MAY !== 'undefined' && MAY.length > 0, 15000, 'danh sách Host');
  await f.evaluate((h) => moHost(h), HOST);
  await cho(f, () => document.querySelector('#t-tt')?.dataset.tt === 'xong', 30000, 'Phiên nối xong');
  await cho(p, () => { const v = document.querySelector('#st-vet'); return !!v && v.offsetParent !== null && !!v.title; }, 15000, 'Explorer hiện');

  const o = p.locator('#st-duong');
  const tt = () => p.evaluate(() => { const o = document.querySelector('#st-duong'), h = document.querySelector('#st-goi'), b = document.querySelector('#st-goi-bao');
    return { v: o.value, an: o.hidden, focus: document.activeElement === o, mo: !h.hidden, muc: [...document.querySelectorAll('#st-goi-ds [role=option]')].map((n) => n.textContent),
      chon: o.getAttribute('aria-activedescendant'), chonChu: (document.getElementById(o.getAttribute('aria-activedescendant') || '-') || {}).textContent, mx: o.getAttribute('aria-expanded'), bao: b.hidden ? '' : b.textContent }; });
  // Mở ô bằng đường chuột của người dùng: menu … → Go to Folder…
  const moO = async (chu) => {
    await th.dam();  // Chrome 9222 dùng chung: kết nối khác đóng làm page mất focus giả lập, ô đóng theo blur
    if (await o.isHidden()) { await p.click('#st-them'); await p.click('#st-di-muc'); await cho(p, () => document.activeElement === document.querySelector('#st-duong'), 3000, 'ô có focus'); }
    await o.fill(chu);  // fill bắn sự kiện input như gõ
  };
  const doi = (fn, ten, arg) => cho(p, fn, 5000, ten, arg);

  // E2E_QUAY=1: chứng minh phép giữ theme và focus có tác dụng: đóng một kết nối CDP thứ hai trước các bước, page mất giả lập, các phép sau phải vẫn xanh
  { const mat = await th.quay(); if (mat !== null) kiem('chứng minh: đóng một kết nối CDP thứ hai làm page mất theme sáng (các phép sau phải vẫn xanh)', mat === true); }
  // 1. Một kết quả: điền cha/ten/, không mở danh sách, focus ở ô
  await moO(N + '/k'); await p.keyboard.press('Tab');
  await doi((v) => document.querySelector('#st-duong').value === v, 'điền khac/', N + '/khac/');
  let s = await tt();
  kiem('một kết quả: Tab điền cha/khac/, không mở danh sách, focus còn ở ô', s.v === N + '/khac/' && !s.mo && s.focus, JSON.stringify(s));

  // 2. Nhiều kết quả: phần chung, listbox chỉ có thư mục (không có du-an.txt), aria-expanded
  await moO(N + '/du'); await p.keyboard.press('Tab');
  await doi(() => !document.querySelector('#st-goi').hidden, 'danh sách mở');
  s = await tt();
  kiem('nhiều kết quả: điền phần chung du-an-, mở listbox hai thư mục, không có tệp', s.v === N + '/du-an-' && s.mo && s.mx === 'true' && JSON.stringify(s.muc) === '["du-an-hai/","du-an-mot/"]' && s.focus, JSON.stringify(s));
  const bo = await p.locator('#st-goi').boundingBox(), bi = await o.boundingBox();
  kiem('danh sách nằm ngay dưới ô, cùng bề ngang', bo && bi && Math.abs(bo.y - (bi.y + bi.height)) <= 4 && Math.abs(bo.width - bi.width) <= 1, JSON.stringify({ bo, bi }));
  await th.dam();
  const nen = await p.evaluate(() => getComputedStyle(document.querySelector('#st-goi')).backgroundColor);
  kiem('danh sách dùng nền --surface của j-menu', /^rgb\(/.test(nen) && nen !== 'rgba(0, 0, 0, 0)', nen);

  // 3. Tab/↓/Shift+Tab/↑ chuyển mục, Tab không rời ô
  await p.keyboard.press('Tab'); s = await tt(); const m1 = s.chonChu;
  await p.keyboard.press('ArrowDown'); s = await tt(); const m2 = s.chonChu;
  await p.keyboard.press('Shift+Tab'); s = await tt(); const m3 = s.chonChu;
  await p.keyboard.press('ArrowUp'); s = await tt(); const m4 = s.chonChu;
  kiem('Tab chọn mục đầu, ↓ mục sau, Shift+Tab lùi, ↑ vòng về cuối; focus không rời ô', m1 === 'du-an-hai/' && m2 === 'du-an-mot/' && m3 === 'du-an-hai/' && m4 === 'du-an-mot/' && s.focus, JSON.stringify([m1, m2, m3, m4, s.focus]));

  // 4. Enter khi đang chọn: điền …/du-an-mot/, ở lại trong ô, chưa đi tới
  const truoc = await p.locator('#st-vet').getAttribute('title');
  await p.keyboard.press('Enter'); await ngu(300); s = await tt();
  kiem('Enter khi đang chọn: điền …/du-an-mot/, đóng danh sách, ô vẫn mở và có focus', s.v === N + '/du-an-mot/' && !s.mo && !s.an && s.focus, JSON.stringify(s));
  await ngu(500); kiem('Enter khi đang chọn chưa đi tới thư mục', (await p.locator('#st-vet').getAttribute('title')) === truoc);

  // 5. Tab cấp kế: một thư mục con; rồi hai thư mục, phần chung rỗng
  await p.keyboard.press('Tab'); await doi((v) => document.querySelector('#st-duong').value === v, 'con/', N + '/du-an-mot/con/');
  await p.keyboard.press('Tab'); await doi(() => !document.querySelector('#st-goi').hidden, 'danh sách cấp con');
  s = await tt();
  kiem('Tab cấp kế: …/con/ rồi danh sách docs/, src/', s.v === N + '/du-an-mot/con/' && JSON.stringify(s.muc) === '["docs/","src/"]', JSON.stringify(s));

  // 6. Esc lần một đóng danh sách, ô còn; Esc lần hai rời ô
  await p.keyboard.press('Escape'); await ngu(200); s = await tt();
  kiem('Esc lần một chỉ đóng danh sách, ô còn mở và có focus', !s.mo && !s.an && s.focus, JSON.stringify(s));
  await p.keyboard.press('Escape'); await ngu(200); s = await tt();
  kiem('Esc lần hai rời ô', s.an && !s.focus, JSON.stringify(s));

  // 7. Không khớp: chữ không đổi, câu báo ở vùng status
  await moO(N + '/qq'); await p.keyboard.press('Tab');
  await doi(() => !document.querySelector('#st-goi-bao').hidden, 'câu báo');
  s = await tt();
  kiem('không khớp: chữ không đổi, báo No folders match.', s.v === N + '/qq' && s.bao === 'No folders match.' && !s.mo && s.focus, JSON.stringify(s));
  await moO(N + '/khong-co/a'); await p.keyboard.press('Tab');
  await doi(() => !document.querySelector('#st-goi-bao').hidden, 'câu lỗi');
  s = await tt();
  kiem('thư mục cha không có: chữ không đổi, báo câu lỗi của cầu', s.v === N + '/khong-co/a' && !!s.bao && s.focus, JSON.stringify(s));

  // 8. Thư mục ẩn chỉ khi tiền tố mở bằng dấu chấm; không phân biệt hoa thường khi không có khớp đúng
  await moO(N + '/.'); await p.keyboard.press('Tab'); await doi((v) => document.querySelector('#st-duong').value === v, '.an-du/', N + '/.an-du/');
  kiem('tiền tố . gợi ý thư mục ẩn .an-du/', (await tt()).v === N + '/.an-du/');
  await moO(N + '/z'); await p.keyboard.press('Tab'); await doi((v) => document.querySelector('#st-duong').value === v, 'Zeta/', N + '/Zeta/');
  kiem('không có khớp đúng hoa thường: z → Zeta/', (await tt()).v === N + '/Zeta/');

  // 9. Bấm chuột vào gợi ý: điền, ô không mất focus
  await moO(N + '/du'); await p.keyboard.press('Tab'); await doi(() => !document.querySelector('#st-goi').hidden, 'danh sách mở lại');
  await p.locator('#st-goi-ds [role=option]', { hasText: 'du-an-hai/' }).click(); await ngu(200); s = await tt();
  kiem('bấm chuột vào gợi ý: điền …/du-an-hai/, ô còn focus', s.v === N + '/du-an-hai/' && !s.mo && s.focus, JSON.stringify(s));

  // 10. Enter khi không có gợi ý đang chọn: đi tới thư mục như cũ
  await p.keyboard.press('Enter');
  const di = await cho(p, () => /\/nha\/du-an-hai$/.test(document.querySelector('#st-vet').title), 8000, 'đi tới du-an-hai');
  kiem('Enter khi không chọn gợi ý: Explorer đi tới thư mục đã điền', di, await p.locator('#st-vet').getAttribute('title'));

  // 11. ~ : gợi ý thư mục nhà của tài khoản ssh, không văng
  await moO('~'); await p.keyboard.press('Tab'); await ngu(1500); s = await tt();
  kiem('~ một mình: Tab hỏi thư mục nhà, ô còn focus, không lỗi', s.focus && (s.v.startsWith('~/') || !!s.bao), JSON.stringify({ v: s.v, mo: s.mo, n: s.muc.length, bao: s.bao }));
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');

  // 12. Câu trả lời đến muộn (gõ nhanh): giữ câu của cầu lại 1,2 s bằng page.route, trong lúc đó gõ tiếp hay Tab lần nữa
  let giu = '';
  await p.route('**/ssh/thu-muc', async (r) => { const d = JSON.parse(r.request().postData() || '{}').duong; if (giu && d === giu) { giu = ''; await ngu(1200); } await r.continue(); });
  giu = N + '/'; await moO(N + '/du'); await p.keyboard.press('Tab'); await ngu(100); await p.keyboard.type('x'); await ngu(1800); s = await tt();
  kiem('gõ tiếp khi câu trả lời chưa tới: câu tới muộn bị bỏ, chữ giữ …/dux, không mở danh sách', s.v === N + '/dux' && !s.mo && s.focus, JSON.stringify(s));
  giu = N + '/'; await o.fill(N + '/k'); await p.keyboard.press('Tab'); await ngu(100); await o.fill(N + '/du-an-mot/c'); await p.keyboard.press('Tab');
  await doi((v) => document.querySelector('#st-duong').value === v, 'con/ của lần Tab hai', N + '/du-an-mot/con/'); await ngu(1800); s = await tt();
  kiem('Tab lần hai trước khi câu của lần một tới: câu cũ (khac/) bị bỏ, chữ giữ …/du-an-mot/con/', s.v === N + '/du-an-mot/con/' && s.focus, JSON.stringify(s));
  await p.unroute('**/ssh/thu-muc'); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');

  // 13. Ảnh sáng, tối với danh sách đang mở (chụp cuối: chụp ảnh có thể làm trang mất focus, ô đóng theo blur như trước FR-85)
  if (ANH) {
    fs.mkdirSync(ANH, { recursive: true });
    for (const [ten, mau] of [['sang', 'light'], ['toi', 'dark']]) {
      await th.doi(mau); await ngu(300);
      await moO(N + '/du'); await p.keyboard.press('Tab'); await doi(() => !document.querySelector('#st-goi').hidden, 'danh sách để chụp');
      await p.keyboard.press('Tab');
      kiem(`ảnh ${ten}: danh sách mở, có mục đang chọn trước khi chụp`, (await tt()).mo && !!(await tt()).chon);
      kiem(`ảnh ${ten}: page đúng theme ${mau} lúc chụp`, await th.dam());
      await p.screenshot({ path: `${ANH}/tab-goi-y-${ten}.png` });
      const sau = await tt(); console.log(`info AC-181 sau khi chụp ${ten}: ô ${sau.an ? 'đã đóng (trang mất focus lúc chụp)' : 'còn mở'}`);
      if (!sau.an) { await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); }
    }
    await th.doi('light');
  }
  console.log(`info AC-181 theme: đặt lại ${th.lan} lần, focus giả lập đặt lại ${th.lanFocus} lần`);

  kiem('không có lỗi JS trên trang', loi.length === 0, JSON.stringify(loi.slice(0, 3)));
  console.log(`${hong ? 'HONG' : 'XANH'} AC-181 e2e: ${ok} ok, ${hong} HONG`);
  await post('/ssh/tat', { host: HOST }).catch(() => {}); await dong(); process.exit(hong ? 1 : 0);
})().catch(async (e) => { console.log('HONG AC-181 không chạy hết: ' + e.message.split('\n')[0]); await post('/ssh/tat', { host: HOST }).catch(() => {}); await dong(); process.exit(1); });

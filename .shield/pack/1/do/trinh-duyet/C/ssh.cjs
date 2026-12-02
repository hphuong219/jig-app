// Lát C, lăng kính trinh-duyet: đo màn SSH của Jig trên Chrome thật (CDP riêng của lát C), cầu thử, sshd thử loopback (Host srv), tmux thử.
// Chạy bên trong tests/C_thu.sh (bản sao e2e_thu.sh, socket tmux jig-thu-C-<cổng>). UNIT chọn phép đo. In "ok   <UNIT> …" / "HONG <UNIT> …"; KHONG-DO khi không dựng được tiền đề.
const fs = require('fs'), path = require('path'), { spawnSync, execFileSync } = require('child_process');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const U = process.env.UNIT, T = process.env.T, URL_ = process.env.E2E_URL, CDP = process.env.CDP, SSH = process.env.SSH_THU, SOCK = process.env.SOCK, GIU = process.env.CAU_SSH_GIU === '1';
const SRC = path.resolve(__dirname, '../../../../../..'), TM = '/opt/homebrew/bin/tmux', NS = 'trinh-duyet-hunter.' + U;
if (!U || !T || !URL_ || !CDP || /:8301\b/.test(URL_)) { console.log('KHONG-DO thiếu UNIT, T, E2E_URL, CDP hoặc trỏ cầu thật'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0, dem = 0;
const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${U} ${ten}${!dung && them !== '' ? ' | ' + String(them).slice(0, 600) : ''}`); dung ? dem++ : hong++; return dung; };
const ghi = (s) => console.log('     ' + s);
const doi = async (f, han = 15000, buoc = 100) => { const t = Date.now(); for (;;) { let v; try { v = await f(); } catch { v = null; } if (v) return v; if (Date.now() - t > han) return null; await ngu(buoc); } };
const post = (d, t) => fetch(URL_ + d.replace(/^\//, ''), { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: URL_.replace(/\/$/, '') }, body: JSON.stringify(t) }).then((r) => r.json());
const tt = () => fetch(URL_ + 'ssh/trang-thai').then((r) => r.json());
const sh = (c, han = 20000) => spawnSync('/bin/bash', ['-c', c], { encoding: 'utf8', timeout: han });
const tmuxMac = (...a) => spawnSync(TM, ['-L', SOCK, ...a], { encoding: 'utf8', env: { ...process.env, TMUX_TMPDIR: process.env.TMUX_TMPDIR } }).stdout || '';
const tmuxHost = (...a) => spawnSync(TM, ['-L', 'jig', ...a], { encoding: 'utf8', env: { ...process.env, TMUX_TMPDIR: T + '/htm' } }).stdout || '';
const catMaster = (h = 'srv') => spawnSync(SSH, ['-o', `ControlPath=${T}/dk/%n`, '-O', 'exit', h], { encoding: 'utf8', timeout: 5000 });
const qs = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
// Thư mục dữ liệu thử trên Host (Host thử là chính Mac này): luôn dưới T, tiền tố namespace.
const DIR = path.join(T, NS); fs.mkdirSync(DIR, { recursive: true });
// Thêm Host bí danh của srv (cùng sshd thử) vào ssh config thử.
const themHost = (ten, them = {}) => { const g = fs.readFileSync(T + '/cfg', 'utf8'); const k = g.split(/\n(?=Host )/).find((b) => b.startsWith('Host srv\n')); let b = k.replace(/^Host srv\n/, `Host ${ten}\n`); for (const [a, v] of Object.entries(them)) b = b.replace(new RegExp(`(\\n\\s+${a} ).*`), `$1${v}`); fs.appendFileSync(T + '/cfg', '\n' + b.trimEnd() + '\n'); };
const boHost = (ten) => { const g = fs.readFileSync(T + '/cfg', 'utf8'); fs.writeFileSync(T + '/cfg', g.split(/\n(?=Host )/).filter((b) => !b.startsWith(`Host ${ten}\n`)).join('\n')); };

let b, c, p, loi = [], hop = [];
const sf = () => p.frames().find((f) => { try { return new URL(f.url()).pathname === '/ssh'; } catch { return false; } });
const ev = (e) => sf().evaluate(e);
const k = () => p.frameLocator('#ssh-khung iframe');
async function moTrang(o = {}) {
  c = await b.newContext({ viewport: { width: o.rong || 1280, height: o.cao || 800 } });
  for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: `addEventListener('DOMContentLoaded',()=>{${fs.readFileSync(path.join(SRC, 'app', f), 'utf8')}});` });
  if (o.truoc) await c.addInitScript({ content: o.truoc });
  p = await c.newPage(); loi = []; hop = [];
  p.on('pageerror', (e) => loi.push(String(e.message || e)));
  p.on('dialog', (d) => { hop.push(d.message()); d.dismiss().catch(() => {}); });
  await p.goto(URL_ + '#ssh');
  await p.waitForSelector('#ssh-khung iframe', { timeout: 15000 });
  if (!(await doi(() => sf() && ev(`typeof MAY!=='undefined'&&MAY.length>0&&!!document.querySelector('#rong .r-dong')`), 20000))) throw new Error('trang SSH không có danh sách Host');
}
const daNoi = (h) => ev(`!!(PHIEN[${JSON.stringify(h)}]&&XT[${JSON.stringify(h)}]&&XT[${JSON.stringify(h)}].mo&&document.querySelector('#t-tt').dataset.tt==='xong')`);
async function moHostRong(h) { await k().locator(`#rong .r-dong[data-h="${h}"] button`).first().click(); if (!(await doi(() => daNoi(h), 30000))) throw new Error('Host ' + h + ' không nối được'); await ngu(1200); }
const chu = (h = 'srv') => ev(`(()=>{const b=XT[${JSON.stringify(h)}].term.buffer.active,o=[];for(let y=0;y<b.length;y++)o.push(b.getLine(y).translateToString(true));return o.join('\\n')})()`);
const oTerm = async () => { const r = await k().locator('#khung>.xt.hien .xterm-screen').boundingBox(); return r; };
const vaoTerm = async () => { const r = await oTerm(); await p.mouse.click(r.x + r.width / 2, r.y + Math.min(r.height - 10, 60)); await ngu(250); };
const go = async (s, ms = 600) => { await p.keyboard.type(s); await p.keyboard.press('Enter'); await ngu(ms); };
const nghe = (h = 'srv') => ev(`(()=>{window.__nhan=[];const x=XT[${JSON.stringify(h)}];if(!x.__nghe){x.__nghe=1;x.term.onData(d=>window.__nhan.push(d));}return true})()`);
const nhan = () => ev(`(window.__nhan||[]).join('')`);
const cay = (e) => p.evaluate(e);
const napCay = async (d) => { await hienNav(); await ev(`napTep(${JSON.stringify(d)})`); await doi(() => p.evaluate((d) => document.querySelector('#st-duong').value === d && !!document.querySelector('#st-ds .st-hang'), d), 15000); await ngu(300); };
let soDau = 0;
const danhDau = async (d) => { const n = 'c' + (++soDau); const co = await p.evaluate(([d, n]) => { let co = false; document.querySelectorAll('#st-ds .st-hang').forEach((h) => { if (h.dataset.duong === d) { h.parentNode.dataset.cDau = n; co = true; } }); return co; }, [d, n]); return co ? p.locator(`#st-ds .st-dong[data-c-dau="${n}"]`) : null; };
const hangCay = (d) => ({ count: async () => ((await danhDau(d)) ? 1 : 0), hover: async () => (await danhDau(d)).locator('.st-hang').hover(), click: async (o) => (await danhDau(d)).locator('.st-hang').click(o) });
// Hiện Explorer bằng lệnh Focus Files (Cmd+Shift+E, moNav(true), không bật tắt); bấm nút SSH ở thanh trái là bật tắt nên chỉ dùng khi phím không tới.
const hienNav = async () => { const mo = () => p.evaluate(() => { const n = document.querySelector('#ssh-nav'); return !!n && n.classList.contains('mo'); }); for (let i = 0; i < 4 && !(await mo()); i++) { if (i < 2) await p.keyboard.press('Meta+Shift+KeyE'); else await p.click('a[data-man=ssh]').catch(() => {}); await ngu(500); } };
// Mở tệp như bấm hàng tệp trong cây (đường lệnh moDuong của khung SSH): việc mở tệp không phải thứ đang đo
const moTepX = async (f) => { await ev(`moDuong(${JSON.stringify(f)})`); await doi(() => ev(`[...document.querySelectorAll('#tabs [role=tab]')].some(t=>(t.title||t.textContent).includes(${JSON.stringify(path.basename(f))}))`), 20000); await k().locator('.trang.hien .cm-content').first().waitFor({ timeout: 20000 }); await ngu(600); };
const tabsTerm = () => ev(`(PHIEN.srv&&PHIEN.srv.tabs||[]).map(t=>({id:t.id,ten:t.ten||'',dang:!!t.dang}))`);

const DO = {};

// ── AC-77: Mở terminal tại thư mục từ Cây tệp. Tên lạ không chạy được lệnh ở Mac hay Host, tab ở đúng thư mục, đường sai không tới tmux.
DO['AC-77'] = async () => {
  const la = `a b'c"d$(touch PWN1)\`touch PWN2\`;touch PWN3 ;x&&touch PWN4|é`;
  const dich = path.join(DIR, la); fs.mkdirSync(dich, { recursive: true }); fs.writeFileSync(path.join(DIR, 'tep.txt'), 'x\n');
  await moTrang(); await moHostRong('srv');
  await napCay(DIR);
  const hang = hangCay(dich);
  kiem('cây có hàng thư mục tên lạ với nút >_ Open terminal here', (await hang.count()) === 1 && (await (await danhDau(dich)).locator('.st-term').count()) === 1);
  kiem('hàng tệp không có nút terminal', (await (await danhDau(path.join(DIR, 'tep.txt'))).locator('.st-term').count()) === 0);
  const truoc = (await tabsTerm()).length, cuaSoTruoc = tmuxMac('list-windows', '-a', '-F', '#{window_id}').trim().split('\n').filter(Boolean).length;
  { const d = await danhDau(dich); await d.locator('.st-hang').hover(); await d.locator('.st-term').click(); }
  const moi = await doi(async () => { const t = await tabsTerm(); return t.length === truoc + 1 && t.find((x) => x.dang) ? t : null; }, 15000);
  kiem('bấm >_ mở đúng một tab terminal mới của Host srv và tab đó đang chọn', !!moi, JSON.stringify(await tabsTerm()));
  await doi(() => ev(`!!(XT.srv&&XT.srv.mo)`), 10000); await ngu(2500);
  await vaoTerm(); await go(`printf 'CWD77<%s>\\n' "$(pwd)"`, 1500);
  const man = await chu();
  const m = man.match(/CWD77<([^>\n]*)>/g) || [];
  kiem('shell trong tab mới đứng đúng thư mục tên lạ', m.some((x) => x === `CWD77<${dich}>` || x === `CWD77<${dich.replace(/^\/tmp\//, '/private/tmp/')}>`), m.join(' ') + ' muốn ' + dich);
  const pwn = sh(`find ${qs(SRC)} ${qs(T)} "$HOME" /tmp -maxdepth 3 -name 'PWN[1-4]' 2>/dev/null | head`).stdout.trim();
  kiem('không lệnh nào trong tên thư mục chạy ở Mac hay Host (không có tệp PWN1..4)', pwn === '', pwn);
  // Đường sai: tương đối, có xuống dòng, có NUL. Phải bị từ chối và tmux không có cửa sổ mới.
  for (const sai of ['tuong-doi/x', DIR + '/a\nb', DIR + '/a\u0000b', '']) {
    const n0 = tmuxMac('list-windows', '-a', '-F', '#{window_id}').trim().split('\n').length;
    const r = await post('/ssh/tab', { host: 'srv', lam: 'moi', thu_muc: sai });
    await ngu(400);
    const n1 = tmuxMac('list-windows', '-a', '-F', '#{window_id}').trim().split('\n').length;
    if (sai === '') { ghi(`đường rỗng: ${JSON.stringify(r)} (rỗng là tab ở thư mục mặc định, không phải đường sai)`); if (r.ok) { const t = await tabsTerm(); const id = t[t.length - 1].id; await post('/ssh/tab', { host: 'srv', lam: 'dong', id }); } continue; }
    kiem(`đường sai ${JSON.stringify(sai)} bị từ chối, tmux không thêm cửa sổ`, !!r.loi && n1 === n0, JSON.stringify(r) + ` ${n0}->${n1}`);
  }
  kiem('Host khác (srv-khac) không nhận tab: Phiên srv-khac không tồn tại thì báo đóng', !!(await post('/ssh/tab', { host: 'srv-khac', lam: 'moi', thu_muc: dich })).loi);
  ghi(`cửa sổ tmux Mac trước ${cuaSoTruoc}, tab ${truoc}->${(await tabsTerm()).length}`);
};

// ── AC-78: Cmd+Shift+R tìm thư mục theo tên, mở tại chỗ trong cây; phím không rơi xuống terminal; không có "." gốc, không có tệp; gốc cây không đổi.
DO['AC-78'] = async () => {
  for (const d of ['khoQ78/con78', 'khoQ78/con78/sau78', 'khac/khoQ78-b', '.an-khoQ78']) fs.mkdirSync(path.join(DIR, d), { recursive: true });
  fs.writeFileSync(path.join(DIR, 'khoQ78.txt'), 'tep\n'); fs.writeFileSync(path.join(DIR, 'khoQ78', 'khoQ78-tep.md'), 'tep\n');
  await moTrang(); await moHostRong('srv'); await napCay(DIR);
  const goc0 = await p.inputValue('#st-duong');
  await vaoTerm(); await nghe();
  await p.keyboard.press('Meta+Shift+KeyR'); await ngu(600);
  const ph = await p.locator('#bang-o').getAttribute('placeholder').catch(() => null);
  kiem('Cmd+Shift+R từ terminal mở bảng tìm thư mục', (await p.locator('#bang').isVisible()) && ph === 'Search folders by name', ph);
  kiem('phím Cmd+Shift+R không tới terminal (không byte nào đi xuống shell)', (await nhan()) === '', JSON.stringify(await nhan()));
  await p.keyboard.type('khoQ78'); await ngu(2500);
  const kq = await p.locator('#bang-ds .bang-dong').allTextContents();
  ghi('kết quả: ' + JSON.stringify(kq));
  kiem('có kết quả thư mục khoQ78', kq.some((x) => x.startsWith('khoQ78/')), kq);
  kiem('kết quả không có tệp (khoQ78.txt, khoQ78-tep.md)', !kq.some((x) => /khoQ78\.txt|khoQ78-tep\.md/.test(x)), kq);
  kiem('kết quả không có dấu chấm gốc (./ hay .)', !kq.some((x) => /^\.\/?(\s|$)/.test(x) || x.startsWith('./')), kq);
  await p.keyboard.type('/con78/sau'); await ngu(2000);
  const kq2 = await p.locator('#bang-ds .bang-dong').allTextContents(); ghi('kết quả 2: ' + JSON.stringify(kq2));
  await p.keyboard.press('Enter'); await ngu(2500);
  kiem('bảng đóng sau khi chọn', await p.locator('#bang').isHidden());
  const mo = await p.evaluate((d) => ['khoQ78', 'khoQ78/con78', 'khoQ78/con78/sau78'].map((x) => { const n = document.querySelector(`#st-ds .st-hang[data-duong="${d}/${x}"]`); return n ? n.getAttribute('aria-expanded') + ':' + n.parentNode.classList.contains('chon') : 'thieu'; }), DIR);
  kiem('Enter mở từng cấp tại chỗ và chọn thư mục tìm được', mo[0] === 'true:false' && mo[1] === 'true:false' && /^(true|false):true$/.test(mo[2]), JSON.stringify(mo));
  kiem('gốc cây không đổi sau khi tìm thư mục', (await p.inputValue('#st-duong')) === goc0, (await p.inputValue('#st-duong')) + ' vs ' + goc0);
  kiem('vẫn không có byte nào tới terminal trong cả lượt tìm', (await nhan()) === '', JSON.stringify(await nhan()));
};

// ── AC-79: Reveal in Files (Cmd+Shift+L): đang xem tệp thì cây tới tệp đó; con trỏ ở terminal thì cây tới thư mục của terminal.
DO['AC-79'] = async () => {
  fs.mkdirSync(path.join(DIR, 'a79/b79'), { recursive: true }); fs.mkdirSync(path.join(DIR, 'tm79/sau79'), { recursive: true });
  const F = path.join(DIR, 'a79/b79/xem79.txt'); fs.writeFileSync(F, 'dong mot\ndong hai\n');
  await moTrang(); await moHostRong('srv');
  await vaoTerm(); await go(`cd ${qs(path.join(DIR, 'tm79/sau79'))}`, 1500);
  await napCay(DIR);
  // mở tệp bằng ô đường dẫn như người dùng dán đường
  await moTepX(F);
  await napCay(DIR); // cây về gốc DIR, tệp vẫn mở
  await k().locator('.trang.hien .cm-content').first().click(); await ngu(300);
  await p.keyboard.press('Meta+Shift+KeyL'); await ngu(2500);
  const a1 = await p.evaluate(() => { const e = document.activeElement; return e && e.dataset ? (e.dataset.duong || '') + '|' + (e.parentNode && e.parentNode.classList.contains('chon')) : ''; });
  kiem('đang xem Tab tệp: Reveal chọn và đưa con trỏ tới đúng tệp đang xem', a1 === F + '|true', a1 + ' muốn ' + F);
  kiem('đang xem tệp: cây không nhảy tới thư mục của terminal', !(await p.inputValue('#st-duong')).includes('sau79'), await p.inputValue('#st-duong'));
  // Con trỏ ở terminal
  await ev(`typeof hienTerm==='function'&&hienTerm()`).catch(() => {});
  await vaoTerm(); await ngu(300);
  await p.keyboard.press('Meta+Shift+KeyL'); await ngu(3000);
  const d2 = await p.inputValue('#st-duong'), a2 = await p.evaluate(() => (document.activeElement && document.activeElement.dataset && document.activeElement.dataset.duong) || '');
  const dung = (x) => x === path.join(DIR, 'tm79/sau79') || x === path.join(DIR, 'tm79/sau79').replace(/^\/tmp\//, '/private/tmp/');
  kiem('con trỏ ở terminal: Reveal đưa cây tới thư mục làm việc của terminal', dung(d2) || dung(a2), `st-duong=${d2} active=${a2}`);
  kiem('con trỏ ở terminal: cây không nhảy tới tệp đang mở', a2 !== F, a2);
};

// ── AC-84: Shift+Enter trong terminal gửi ESC+CR (xuống dòng, không gửi lệnh); Enter thường gửi CR; phím đang ghép chữ không đổi.
DO['AC-84'] = async () => {
  await moTrang(); await moHostRong('srv'); await vaoTerm(); await nghe();
  await p.keyboard.type('echo AC84-$((40+2))'); await p.keyboard.press('Shift+Enter'); await ngu(1500);
  const n1 = await nhan(), m1 = await chu();
  kiem('Shift+Enter gửi ESC + CR, không gửi CR trần', n1.endsWith('\x1b\r') && !/[^\x1b]\r/.test(n1.replace(/\x1b\r$/, '')) , JSON.stringify(n1));
  kiem('Shift+Enter không chạy lệnh (chưa có dòng AC84-42)', !/^AC84-42$/m.test(m1), m1.split('\n').filter((x) => x.includes('AC84')).join(' / '));
  await nghe(); await p.keyboard.press('Enter'); await ngu(1500);
  const n2 = await nhan(), m2 = await chu();
  kiem('Enter thường gửi đúng một CR', n2 === '\r', JSON.stringify(n2));
  kiem('Enter thường chạy lệnh nhiều dòng (có dòng AC84-42)', /^AC84-42$/m.test(m2), m2.split('\n').filter((x) => x.includes('AC84')).join(' / '));
  // Đang ghép chữ (isComposing): Shift+Enter thuộc bộ gõ, Jig không tự gửi ESC+CR
  await nghe();
  await ev(`(()=>{const t=document.querySelector('#khung>.xt.hien .xterm-helper-textarea');t.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',shiftKey:true,isComposing:true,bubbles:true,cancelable:true}));return 1})()`);
  await ngu(500);
  kiem('Shift+Enter lúc đang ghép chữ không gửi ESC+CR', !(await nhan()).includes('\x1b\r'), JSON.stringify(await nhan()));
};

// ── AC-85: Cmd+C trong terminal chép chữ vừa kéo chọn (tmux chọn khi kéo), không chép chữ chọn từ lâu, không giữ Cmd+C ở trình soạn hay ô nhập, không ghi chữ vào nhật ký.
DO['AC-85'] = async () => {
  const PB = process.env.CAU_PBCOPY_RA; if (!PB) { console.log('KHONG-DO thiếu pbcopy giả'); process.exit(3); }
  try { fs.unlinkSync(PB); } catch {}
  fs.writeFileSync(path.join(DIR, 'soan85.txt'), 'chu trong tep 85\n');
  await moTrang(); await moHostRong('srv'); await vaoTerm();
  await go(`for i in A B C D E; do printf 'CHEP-%s-%s-ZZ\\n' $((1234*5)) $i; done`, 1500);
  const man = await chu(); const y = man.split('\n').findIndex((l) => l.startsWith('CHEP-6170-C-ZZ')) - (await ev(`XT.srv.term.buffer.active.viewportY`));
  await ev(`(()=>{window.__toa=[];const t=XT.srv.term,c=t._core;c.screenElement.addEventListener('mousedown',e=>{try{window.__toa.push(['xuong',...c._mouseService.getCoords(e,c.screenElement,t.cols,t.rows)])}catch(x){window.__toa.push(String(x))}},true);c.screenElement.addEventListener('mouseup',e=>{try{window.__toa.push(['len',...c._mouseService.getCoords(e,c.screenElement,t.cols,t.rows)])}catch(x){}},true);return 1})()`).catch(() => {});
  if (y < 0) { console.log('KHONG-DO không thấy dòng mẫu'); process.exit(3); }
  // Toạ độ ô lấy từ hàng DOM của xterm (renderer DOM): hàng thứ dong của khung nhìn, rộng ô = rộng màn / số cột
  const o = await ev(`(()=>{const e=document.querySelector('#khung>.xt.hien .xterm-screen').getBoundingClientRect(),f=document.querySelector('#ssh-khung')||null,t=XT.srv.term;return [e.width/t.cols,e.height/t.rows,e.x,e.y]})()`);
  const kf = await p.locator('#ssh-khung iframe').boundingBox();
  const keo = async (c0, c1, dong) => { const yy = kf.y + o[3] + (dong + 0.5) * o[1], x0 = kf.x + o[2]; await p.mouse.move(x0 + (c0 + 0.3) * o[0], yy); await p.mouse.down(); await p.mouse.move(x0 + (c0 + 2.5) * o[0], yy, { steps: 4 }); await p.mouse.move(x0 + (c1 + 0.6) * o[0], yy, { steps: 6 }); await ngu(150); await p.mouse.up(); await ngu(600); ghi(`kéo hàng ${dong} cột ${c0}..${c1}; bộ đệm tmux Host: ${JSON.stringify(tmuxHost('show-buffer').slice(0, 80))}`); };
  await keo(0, 14, y); // tmux chọn tới trước ô dưới con trỏ lúc nhả: kéo tới ô thứ 15 để lấy đủ 14 ký tự
  ghi('toạ độ xterm báo (cột, hàng 1-gốc): ' + JSON.stringify(await ev(`window.__toa`).catch(() => null)) + ` · hàng mong ${y + 1}`);
  await p.keyboard.press('Meta+KeyC'); await ngu(2500);
  const c1 = fs.existsSync(PB) ? fs.readFileSync(PB, 'utf8') : '';
  kiem('kéo chọn rồi Cmd+C: clipboard nhận đúng chữ vừa chọn', c1.trim() === 'CHEP-6170-C-ZZ', JSON.stringify(c1));
  const bao = await p.evaluate(() => document.body.innerText).catch(() => '');
  ghi('báo sau khi chép: ' + ((bao.match(/Copied \d+ characters?/) || [''])[0]));
  // chọn đoạn khác, Cmd+C phải chép đoạn mới
  try { fs.unlinkSync(PB); } catch {}
  await keo(0, 4, y); await p.keyboard.press('Meta+KeyC'); await ngu(2500);
  const c2 = fs.existsSync(PB) ? fs.readFileSync(PB, 'utf8') : '';
  kiem('chọn đoạn mới rồi Cmd+C chép đoạn mới, không chép đoạn cũ', c2.trim() === 'CHEP', JSON.stringify(c2));
  // nhật ký không có chữ đã chép
  const nk = ['nk.log', 'cau.out', 'tt.jsonl'].map((f) => { try { return fs.readFileSync(path.join(T, f), 'utf8'); } catch { return ''; } }).join('\n');
  kiem('chữ chép không nằm trong nhật ký cầu, nhật ký thao tác hay đầu ra cầu', !nk.includes('CHEP-6170') && !nk.includes('6170-C'), (nk.match(/.{0,60}CHEP-6170.{0,30}/) || [''])[0]);
  // Trình soạn và ô nhập: Cmd+C không bị app giữ
  await moTepX(path.join(DIR, 'soan85.txt')); await k().locator('.trang.hien .cm-content').first().click();
  await ev(`(()=>{window.__gc=null;addEventListener('keydown',e=>{if(e.metaKey&&e.key==='c')window.__gc=e.defaultPrevented},false);return 1})()`);
  await p.keyboard.press('Meta+KeyA'); await p.keyboard.press('Meta+KeyC'); await ngu(400);
  kiem('Cmd+C trong trình soạn không bị app chặn (keydown tới trình soạn, không preventDefault)', (await ev(`window.__gc`)) === false, String(await ev(`window.__gc`)));
  await p.evaluate(() => { window.__gc = null; addEventListener('keydown', (e) => { if (e.metaKey && e.key === 'c') window.__gc = e.defaultPrevented; }, false); });
  await p.keyboard.press('Meta+Shift+KeyP'); await ngu(500); await p.keyboard.type('trinh duyet 85'); await p.keyboard.press('Meta+KeyA'); await p.keyboard.press('Meta+KeyC'); await ngu(300);
  kiem('Cmd+C trong ô nhập (ô Bảng lệnh) không bị app chặn', (await p.evaluate(() => window.__gc)) === false && (await p.evaluate(() => document.activeElement && document.activeElement.id)) === 'bang-o', String(await p.evaluate(() => window.__gc)) + ' ' + (await p.evaluate(() => document.activeElement && document.activeElement.id)));
  await p.keyboard.press('Escape'); await ngu(300);
  // chữ chọn từ lâu (quá SSH_COPY_SECONDS) thì không thành thứ được dán
  const han = +((fs.readFileSync(path.join(SRC, 'cau/ssh/copy_paste.py'), 'utf8').match(/SSH_COPY_SECONDS\s*=\s*(\d+)/) || [])[1] || 120);
  await ev(`typeof hienTerm==='function'&&hienTerm()`).catch(() => {}); await vaoTerm();
  await keo(5, 13, y); try { fs.unlinkSync(PB); } catch {}
  ghi(`chờ ${han + 5} s để chữ chọn thành cũ`); await ngu((han + 5) * 1000);
  await vaoTerm().catch(() => {}); // không kéo lại; bấm một cú để focus (bấm không chọn chữ)
  try { fs.unlinkSync(PB); } catch {}
  await p.keyboard.press('Meta+KeyC'); await ngu(2500);
  const c3 = fs.existsSync(PB) ? fs.readFileSync(PB, 'utf8') : '';
  kiem(`chữ chọn từ hơn ${han} s trước không được chép`, !c3.includes('6170'), JSON.stringify(c3));
};

// ── AC-114: tmux trên Host giữ chương trình chạy; Reconnect nối đúng phiên; mở lại Host nhận phiên thành tab; đóng tab tắt phiên; End on Host tắt mọi phiên rồi ngắt.
DO['AC-114'] = async () => {
  if (!GIU) { console.log('KHONG-DO AC-114 cần CAU_SSH_GIU=1'); process.exit(3); }
  fs.writeFileSync(path.join(T, 'htm-tmux.conf.marker'), '');
  const nhip = path.join(DIR, 'nhip');
  await moTrang(); await moHostRong('srv');
  const ds0 = tmuxHost('ls', '-F', '#{session_name}').trim().split('\n').filter(Boolean);
  kiem('Host có tmux: tab đầu chạy trong một phiên tmux của Jig trên Host (socket -L jig)', ds0.length === 1, JSON.stringify(ds0));
  const cfg = tmuxHost('show-options', '-g', 'prefix').trim(); ghi('prefix Host tmux: ' + cfg);
  await doi(async () => (await tt()).phien.srv && (await tt()).phien.srv.giu_tren_host === true, 15000);
  kiem('cầu biết Host giữ chạy (giu_tren_host=true) qua mốc tiêu đề pane', ((await tt()).phien.srv || {}).giu_tren_host === true, JSON.stringify((await tt()).phien.srv));
  await vaoTerm(); await go(`clear; echo MARK114-A; (while :; do date +%s >> ${qs(nhip)}; sleep 1; done) &`, 1500);
  const dai = () => { try { return fs.readFileSync(nhip, 'utf8').split('\n').filter(Boolean).length; } catch { return 0; } };
  await ngu(2500); const n0 = dai();
  catMaster(); await ngu(4000);
  const n1 = dai(); await ngu(3000); const n2 = dai();
  kiem('ssh đứt (cắt master) mà chương trình trên Host vẫn chạy', n2 > n1 && n1 > n0, `${n0} ${n1} ${n2}`);
  const ds1 = tmuxHost('ls', '-F', '#{session_name}').trim().split('\n').filter(Boolean);
  await post('/ssh/noi-lai', { host: 'srv' });
  await doi(() => daNoi('srv'), 30000); await ngu(2500);
  const ds2 = tmuxHost('ls', '-F', '#{session_name}').trim().split('\n').filter(Boolean);
  kiem('Reconnect nối lại đúng phiên cũ trên Host, không mở phiên mới', JSON.stringify(ds2) === JSON.stringify(ds1) && ds2.length === 1, `${JSON.stringify(ds1)} -> ${JSON.stringify(ds2)}`);
  kiem('sau Reconnect màn terminal còn chữ cũ (MARK114-A)', /MARK114-A/.test(await chu()), '');
  // tab thứ hai, rồi Disconnect, mở lại: hai tab được nhận lại
  await post('/ssh/tab', { host: 'srv', lam: 'moi' }); await doi(async () => (await tabsTerm()).length === 2, 10000); await ngu(2500);
  const ds3 = tmuxHost('ls', '-F', '#{session_name}').trim().split('\n').filter(Boolean);
  kiem('tab thứ hai có phiên riêng trên Host', ds3.length === 2, JSON.stringify(ds3));
  await post('/ssh/tat', { host: 'srv' }); await doi(async () => !(await tt()).phien.srv, 15000); await ngu(1500);
  const n3 = dai(); await ngu(2500); const n4 = dai();
  kiem('Disconnect mà chương trình trên Host vẫn chạy', n4 > n3, `${n3} ${n4}`);
  kiem('Disconnect không tắt phiên trên Host', tmuxHost('ls', '-F', '#{session_name}').trim().split('\n').filter(Boolean).length === 2);
  await p.reload(); await doi(() => sf() && ev(`!!document.querySelector('#rong .r-dong')`), 15000);
  await moHostRong('srv'); await ngu(3000);
  const tb = await tabsTerm();
  kiem('mở lại Host: các phiên còn chạy hiện thành tab (2 tab)', tb.length === 2, JSON.stringify(tb));
  kiem('mở lại Host không tạo phiên mới trên Host', tmuxHost('ls', '-F', '#{session_name}').trim().split('\n').filter(Boolean).length === 2);
  kiem('tab nhận lại có chữ cũ MARK114-A ở một tab', (await chu()).includes('MARK114-A') || (await post('/ssh/tab', { host: 'srv', lam: 'chon', id: tb[0].id }), await ngu(1500), (await chu()).includes('MARK114-A')));
  // đóng tab không phải tab chạy vòng lặp: phiên của tab đó tắt
  const tb2 = await tabsTerm(); const giuLai = tb2.find((x) => x.dang) || tb2[0];
  await post('/ssh/tab', { host: 'srv', lam: 'chon', id: tb2[0].id }); await ngu(1200);
  const coMark = (await chu()).includes('MARK114-A'); const dong = coMark ? tb2[1] : tb2[0];
  const rr = await post('/ssh/tab', { host: 'srv', lam: 'dong', id: dong.id }); await ngu(2500);
  const ds5 = tmuxHost('ls', '-F', '#{session_name}').trim().split('\n').filter(Boolean);
  kiem('đóng tab thì phiên của tab đó trên Host tắt, phiên kia còn', !rr.loi && ds5.length === 1, JSON.stringify(rr) + ' ' + JSON.stringify(ds5));
  const n5 = dai(); await ngu(2500);
  kiem('vòng lặp ở tab còn lại vẫn chạy', dai() > n5);
  // End on Host: tắt mọi phiên của Mac này rồi ngắt
  await ngu(1000);
  await k().locator('#t-menu').click(); await ngu(500);
  await k().locator('#m-phien [role=menuitem]', { hasText: 'End on Host' }).click(); await ngu(1200);
  const nutHet = k().locator('#hop-nut button', { hasText: /^End / }); const r2 = (await nutHet.count()) ? await nutHet.textContent() : 'khong-co-nut';
  if (await nutHet.count()) await nutHet.click();
  ghi('End on Host qua menu Session: ' + r2);
  await ngu(4000); ghi('báo trên trang: ' + JSON.stringify(await ev(`(document.querySelector('#bao')||{}).textContent||''`).catch(() => '')) + ' · phiên Host: ' + JSON.stringify(tmuxHost('ls', '-F', '#{session_attached} #{session_name} #{session_created}')) + ' · nhật ký: ' + JSON.stringify(sh(`grep -a 'TAT-TREN-HOST\\|SSH-' ${qs(T + '/nk.log')} | tail -4`).stdout));
  await doi(async () => !(await tt()).phien.srv, 20000); await ngu(1500);
  const ds6 = tmuxHost('ls', '-F', '#{session_name}').trim().split('\n').filter(Boolean);
  const n6 = dai(); await ngu(2500);
  kiem('End on Host: không còn phiên nào trên Host và Phiên đã ngắt', ds6.length === 0 && !(await tt()).phien.srv, JSON.stringify(ds6));
  kiem('End on Host: chương trình trên Host đã dừng', dai() === n6, `${n6} ${dai()}`);
  sh(`pkill -f ${qs(nhip)}`);
};

// ── AC-117: thanh Phiên ghi trạng thái bằng chữ, kèm màu và biểu tượng; Keeps running on Host / Stops when disconnected; dưới 30 phút có Extend; 1024 px vẫn thấy trạng thái và giờ.
DO['AC-117'] = async () => {
  await moTrang({ rong: 1024, cao: 760 }); await moHostRong('srv');
  const st = () => ev(`(()=>{const t=document.querySelector('#t-tt');return {tt:t.dataset.tt,chu:document.querySelector('#t-phien').textContent.replace(/\\s+/g,' ').trim(),role:document.querySelector('#t-phien').getAttribute('role'),ic:document.querySelector('#t-tt-ic').textContent,lop:t.className}})()`);
  const s1 = await st(); ghi('Connected: ' + JSON.stringify(s1));
  kiem('Connected ghi bằng chữ trong vùng status (role=status) kèm biểu tượng và lớp màu', s1.tt === 'xong' && /^● ?Connected/.test(s1.chu) && s1.role === 'status' && /phien-tt--ok/.test(s1.lop), JSON.stringify(s1));
  const mong = GIU ? 'Keeps running on Host' : 'Stops when disconnected';
  kiem(`${GIU ? 'Host có tmux' : 'không giữ chạy (CAU_SSH_GIU=0)'}: chữ ghi ${mong}`, s1.chu.includes(mong) && !s1.chu.includes(GIU ? 'Stops when disconnected' : 'Keeps running on Host'), s1.chu);
  // không chạy thêm lệnh dò: đếm ssh tới Host trong 8 s yên (nhịp mạng/cwd có thể có, nhưng không có lệnh dò tmux)
  const sshd = () => sh(`grep -c 'session opened\\|Accepted\\|Starting session' ${qs(T + '/sshd.log')} || true`).stdout.trim();
  const a0 = sshd(); await ngu(8000); const a1 = sshd(); ghi(`dòng phiên sshd trong 8 s yên: ${a0} -> ${a1}`);
  // Hiện được trạng thái và giờ ở 1024 px mà không cần rê chuột
  const thay = await ev(`(()=>{const v=e=>{if(!e)return false;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&r.right<=innerWidth+1};return {tt:v(document.querySelector('#t-tt-chu')),gio:v(document.querySelector('#t-gio'))||v(document.querySelector('#t-han')),w:innerWidth}})()`);
  kiem('cửa sổ 1024 px: thấy chữ trạng thái và giờ còn lại mà không rê chuột', thay.tt && thay.gio, JSON.stringify(thay));
  // Dưới 30 phút: giờ còn lại màu cảnh báo và Extend ngay cạnh. Đổi mốc Phiên bằng chính lệnh gia hạn của cầu: 20 phút.
  const g = await post('/ssh/gia-han', { host: 'srv', gio: 20 / 60 }); await ngu(3000); ghi('gia-han 20 phút: ' + JSON.stringify(g) + ' con_phut=' + ((await tt()).phien.srv || {}).con_phut);
  const s2 = await ev(`(()=>{const h=document.querySelector('#t-han'),x=document.querySelector('#t-them');return {han:!h.hidden,hanChu:h.textContent,lop:h.className,them:!x.hidden}})()`);
  kiem('còn 20 phút (< 30): giờ còn lại hiện màu cảnh báo và có Extend ngay cạnh', s2.han && s2.them && /it/.test(s2.lop), JSON.stringify(s2));
  // Reconnecting (n of 8)
  await ev(`(()=>{window.__ttc=[];const n=document.querySelector('#t-phien');new MutationObserver(()=>window.__ttc.push(n.textContent.replace(/\\s+/g,' ').trim())).observe(n,{subtree:true,childList:true,characterData:true});return 1})()`);
  catMaster(); await doi(() => daNoi('srv'), 30000); await ngu(1500);
  const ds = await ev(`window.__ttc`); ghi('chuỗi trạng thái sau khi cắt master: ' + JSON.stringify([...new Set(ds)]).slice(0, 400));
  kiem('đứt rồi tự nối lại: thanh ghi Reconnecting (n of 8) có số lần', ds.some((x) => /Reconnecting \(\d of 8\)/.test(x)) || ds.some((x) => /Disconnected/.test(x)), JSON.stringify([...new Set(ds)]).slice(0, 300));
  kiem('Reconnect nối xong ghi lại mốc giữ chạy đúng', (await st()).chu.includes(mong), (await st()).chu);
};

// ── AC-119: Open Claude here: nút ✻ cho thư mục, menu chuột phải và Bảng lệnh; tab claude · <thư mục> ở đúng thư mục, chạy claude đúng một lần sau rc; thoát claude còn shell; Reconnect không chạy lại.
DO['AC-119'] = async () => {
  const td = path.join(DIR, `thu muc 'nhay' tiếng Việt`); fs.mkdirSync(td, { recursive: true }); fs.writeFileSync(path.join(DIR, 'tep119.txt'), 'x\n');
  await moTrang(); await moHostRong('srv'); await napCay(DIR);
  const dongT = await danhDau(td), nut = dongT.locator('.st-claude');
  kiem('hàng thư mục có nút ✻ title Open Claude here', (await nut.count()) === 1 && (await nut.getAttribute('title')) === 'Open Claude here' && (await nut.textContent()) === '✻');
  kiem('hàng tệp không có nút ✻', (await (await danhDau(path.join(DIR, 'tep119.txt'))).locator('.st-claude').count()) === 0);
  await hienNav();
  ghi('nav: ' + JSON.stringify(await p.evaluate(() => [document.documentElement.className, document.querySelector('#ssh-nav') && document.querySelector('#ssh-nav').className, document.body.dataset.man, document.activeElement && document.activeElement.tagName])));
  ghi('chẩn đoán hàng: ' + JSON.stringify(await p.evaluate((d) => { const h = [...document.querySelectorAll('#st-ds .st-hang')].filter((x) => x.dataset.duong === d); return h.map((x) => { const o = []; for (let e = x; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (s.display === 'none' || s.visibility !== 'visible' || r.width === 0 || r.height === 0) o.push(e.tagName + '#' + e.id + '.' + e.className + ' ' + s.display + ' ' + s.visibility + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); } return o.slice(0, 4); }); }, td)));
  await (await danhDau(td)).locator('.st-hang').hover(); await ngu(300);
  const nut2 = (await danhDau(td)).locator('.st-claude');
  const kt = await nut2.evaluate((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { w: r.width, h: r.height, op: s.opacity }; });
  kiem('nút ✻ vùng bấm 28 px và hiện khi rê', kt.w >= 28 && kt.h >= 28 && kt.op === '1', JSON.stringify(kt));
  await hangCay(td).click({ button: 'right' }); await ngu(400);
  kiem('menu chuột phải có Open Claude in Folder', /Open Claude in Folder/.test(await p.locator('#menu-cay').textContent()) && await p.locator('#menu-cay').isVisible(), await p.locator('#menu-cay').textContent());
  await p.keyboard.press('Escape'); await ngu(200);
  await p.keyboard.press('Meta+Shift+KeyP'); await ngu(500); await p.keyboard.type('Open Claude in'); await ngu(500);
  kiem('Bảng lệnh có Open Claude in Folder', /Open Claude in Folder/.test(await p.locator('#bang-ds').textContent().catch(() => '')), await p.locator('#bang-ds').textContent().catch(() => ''));
  await p.keyboard.press('Escape'); await ngu(300);
  const truoc = (await tabsTerm()).length, hs0 = tmuxHost('ls', '-F', '#{session_name}').trim().split('\n').filter(Boolean);
  { await hienNav(); const d = await danhDau(td); await d.locator('.st-hang').hover(); await d.locator('.st-claude').click(); }
  const tb = await doi(async () => { const t = await tabsTerm(); return t.length === truoc + 1 ? t : null; }, 15000);
  const ten = tb ? tb[tb.length - 1].ten : '';
  kiem('bấm ✻ mở đúng một tab mới tên claude · <thư mục>', !!tb && ten === `claude · ${path.basename(td)}`, JSON.stringify(tb));
  await ngu(GIU ? 9000 : 6000);
  const m = await chu(); const lan = (m.match(/JIG-CLAUDE-GIA cwd=([^\n]*)/g) || []);
  ghi('claude giả in: ' + JSON.stringify(lan));
  kiem('claude chạy đúng một lần ở đúng thư mục (dấu cách, nháy, tiếng Việt)', lan.length === 1 && (lan[0].endsWith('cwd=' + td) || lan[0].endsWith('cwd=' + td.replace(/^\/tmp\//, '/private/tmp/'))), JSON.stringify(lan));
  if (GIU) { const hs1 = tmuxHost('ls', '-F', '#{session_name}').trim().split('\n').filter(Boolean); kiem('Host có tmux: tab Claude là phiên mới trên Host, không nhận phiên cũ', hs1.length === hs0.length + 1, `${JSON.stringify(hs0)} -> ${JSON.stringify(hs1)}`); }
  // thoát claude (claude giả chờ một dòng): còn shell ở thư mục đó
  await vaoTerm(); await p.keyboard.press('Enter'); await ngu(1200);
  await go(`printf 'SAU119<%s>\\n' "$(pwd)"`, 1500);
  const m2 = await chu(); const sau = (m2.match(/SAU119<([^>\n]*)>/g) || []).pop() || '';
  kiem('thoát claude thì tab còn shell ở đúng thư mục', sau === `SAU119<${td}>` || sau === `SAU119<${td.replace(/^\/tmp\//, '/private/tmp/')}>`, sau);
  kiem('thoát claude không đóng tab', (await tabsTerm()).length === truoc + 1);
  // Reconnect: không chạy claude lần nữa
  catMaster(); await doi(async () => { const s = (await tt()).phien.srv; return s && s.ket_noi !== 'xong'; }, 8000);
  await post('/ssh/noi-lai', { host: 'srv' }); await doi(() => daNoi('srv'), 30000); await ngu(GIU ? 9000 : 6000);
  const goi = sh(`cat ${qs(T)}/gia/dem 2>/dev/null; true`).stdout;
  const m3 = await chu(); const lan3 = (m3.match(/JIG-CLAUDE-GIA cwd=/g) || []).length;
  kiem('Reconnect không chạy claude lần nữa', lan3 <= 1, `số dòng JIG-CLAUDE-GIA sau Reconnect: ${lan3}`);
  // Tab thường không đổi lệnh: tab terminal mới không chạy claude
  await post('/ssh/tab', { host: 'srv', lam: 'moi' }); await ngu(GIU ? 8000 : 5000);
  kiem('tab terminal thường không chạy claude', !/JIG-CLAUDE-GIA/.test(await chu()), '');
};

// ── AC-120: chuột giữa trên tab làm đúng việc của ×; tab chưa lưu hỏi Save/Discard/Cancel; terminal qua Close?; terminal cuối không làm gì; nút trái, phải không đóng; chỉ chặn mousedown giữa trong hàng tab.
DO['AC-120'] = async () => {
  const A = path.join(DIR, 'sach120.txt'), B = path.join(DIR, 'ban120.txt'), C2 = path.join(DIR, 'khoa120.txt');
  fs.writeFileSync(A, 'sach\n'); fs.writeFileSync(B, 'ban dau\n'); fs.writeFileSync(C2, 'khoa\n');
  await moTrang(); await moHostRong('srv'); await napCay(DIR);
  const moTep = moTepX;
  const tabTep = (ten) => k().locator('#tabs [role=tab]', { hasText: ten });
  const soTab = () => k().locator('#tabs [role=tab]').count();
  for (const f of [A, B, C2]) await moTep(f);
  kiem('ba Tab tệp đã mở', (await soTab()) === 3, await soTab());
  const giua = async (loc, vung = 'le') => { const r = await loc.boundingBox(); const x = vung === 'le' ? r.x + 3 : r.x + r.width / 2; await p.mouse.click(x, r.y + r.height / 2, { button: 'middle' }); await ngu(700); };
  // nút trái, nút phải không đóng
  await tabTep('sach120').click(); await ngu(300); await tabTep('sach120').click({ button: 'right' }); await ngu(400); await p.keyboard.press('Escape');
  kiem('nút trái và nút phải không đóng tab', (await soTab()) === 3);
  // tệp sạch: chuột giữa ở mép tab (không trúng tên) đóng ngay
  await giua(tabTep('sach120'), 'le');
  kiem('chuột giữa ở mép tab tệp sạch đóng ngay, không hỏi', (await soTab()) === 2 && !(await k().locator('#hop').isVisible()));
  // tệp chưa lưu: hộp thoại Save/Discard/Cancel
  await tabTep('ban120').click(); await k().locator('.trang.hien .cm-content').first().click(); await p.keyboard.press('Meta+ArrowDown'); await p.keyboard.type('them120'); await ngu(500);
  await giua(tabTep('ban120'), 'giua');
  const h1 = await ev(`(()=>{const h=document.querySelector('#hop');return {hien:!h.hidden,nut:[...document.querySelectorAll('#hop-nut button')].map(b=>b.textContent+(b.classList.contains('j-nut--nguy')?'!':'')+(document.activeElement===b?'*':''))}})()`);
  kiem('chuột giữa trên tab chưa lưu mở hộp Save, Discard (nguy hiểm, không chọn sẵn), Cancel', h1.hien && h1.nut.some((x) => /^Save/.test(x)) && h1.nut.some((x) => /^Discard!$/.test(x) || /^Discard!/.test(x) && !x.endsWith('*')) && h1.nut.some((x) => /^Cancel/.test(x)), JSON.stringify(h1));
  // bấm đúp vội trong hộp thoại không mất chữ: chuột giữa lần nữa khi hộp đang mở
  await giua(tabTep('ban120'), 'giua').catch(() => {});
  await p.keyboard.press('Escape'); await ngu(500);
  kiem('Esc là Cancel: hộp đóng, tab còn, chữ chưa lưu còn', !(await k().locator('#hop').isVisible()) && (await soTab()) === 2 && fs.readFileSync(B, 'utf8') === 'ban dau\n' && /them120/.test(await k().locator('.trang.hien .cm-content').first().textContent()));
  await giua(tabTep('ban120'), 'giua'); await p.keyboard.press('Enter'); await ngu(2000);
  kiem('Enter là Save: lưu xong mới đóng tab', fs.readFileSync(B, 'utf8').includes('them120') && (await soTab()) === 1, JSON.stringify(fs.readFileSync(B, 'utf8')) + ' tab=' + (await soTab()));
  // Save lỗi thì tab không đóng
  await tabTep('khoa120').click(); await k().locator('.trang.hien .cm-content').first().click(); await p.keyboard.press('Meta+ArrowDown'); await p.keyboard.type('x120'); await ngu(300);
  fs.chmodSync(C2, 0o444); fs.chmodSync(DIR, 0o555);
  await giua(tabTep('khoa120'), 'giua'); await p.keyboard.press('Enter'); await ngu(2500);
  kiem('Save lỗi (tệp và thư mục chỉ đọc) thì tab vẫn còn, không mất chữ', (await soTab()) === 1 && /x120/.test(await k().locator('.trang.hien .cm-content').first().textContent()), 'tab=' + (await soTab()));
  fs.chmodSync(DIR, 0o755); fs.chmodSync(C2, 0o644);
  if (await k().locator('#hop').isVisible()) { await p.keyboard.press('Escape'); await ngu(300); }
  // nút × của tab chưa lưu dùng cùng hộp thoại
  const x = tabTep('khoa120').locator('.tab-x');
  if (await x.count()) { await tabTep('khoa120').hover(); await x.click(); await ngu(800); const h2 = await ev(`(()=>({hien:!document.querySelector('#hop').hidden,nut:[...document.querySelectorAll('#hop-nut button')].map(b=>b.textContent)}))()`); kiem('nút × của tab chưa lưu mở cùng hộp Save/Discard/Cancel', h2.hien && h2.nut.join() === h1.nut.map((s) => s.replace(/[!*]$/g, '').replace(/[!*]$/, '')).join(), JSON.stringify(h2) + ' vs ' + JSON.stringify(h1)); await p.keyboard.press('Escape'); await ngu(300); }
  else kiem('tab chưa lưu có nút ×', false, await tabTep('khoa120').innerHTML());
  // terminal: tab thứ hai qua bước Close?; terminal cuối không làm gì
  await post('/ssh/tab', { host: 'srv', lam: 'moi' }); await doi(async () => (await tabsTerm()).length === 2, 10000); await ngu(1500);
  await ev(`typeof hienTerm==='function'&&hienTerm()`).catch(() => {}); await ngu(800);
  // × của tab terminal là bước hai lần (haiLan): lần đầu đổi thành Close?, lần hai mới đóng. Chuột giữa phải đi cùng bước đó.
  const tt2 = k().locator('#ttabs .j-tab');
  const n2 = await tt2.count();
  await giua(tt2.nth(1), 'le');
  const h3 = await ev(`(()=>{const x=document.querySelectorAll('#ttabs .j-tab')[1];return {chu:x&&x.querySelector('.tab-x')?x.querySelector('.tab-x').textContent:'',so:document.querySelectorAll('#ttabs .j-tab').length}})()`);
  kiem('chuột giữa trên tab terminal qua bước Close? như ×, chưa đóng ngay', /Close\?/.test(h3.chu) && (await tabsTerm()).length === 2, JSON.stringify(h3));
  await ngu(700); await giua(tt2.nth(1), 'le');
  await doi(async () => (await tabsTerm()).length === 1, 8000);
  kiem('chuột giữa lần hai (xác nhận Close?) thì tab terminal đóng', (await tabsTerm()).length === 1, n2);
  await ngu(800);
  const cuoi = k().locator('#ttabs .j-tab').first();
  kiem('terminal cuối không có ×', (await cuoi.locator('.tab-x').count()) === 0);
  if (await cuoi.boundingBox()) { await giua(cuoi, 'le'); await ngu(700); } else ghi('tab terminal cuối không hiện trên màn (một terminal thì hàng tab ẩn, AC-152): không có chỗ để bấm');
  kiem('chuột giữa trên terminal cuối không làm gì (không hộp, không đóng)', (await tabsTerm()).length === 1 && !(await k().locator('#hop').isVisible()));
  const hopCon = await ev(`(()=>{const h=document.querySelector('#hop');return h.hidden?'':document.querySelector('#hop-tua').textContent})()`);
  if (hopCon) { ghi('hộp còn mở trước bước mousedown: ' + hopCon + ' (bấm Cancel)'); await k().locator('#hop-nut button', { hasText: 'Cancel' }).click().catch(() => {}); await ngu(500); }
  // mousedown chuột giữa chỉ bị chặn trong hàng tab
  await ev(`(()=>{window.__md=[];addEventListener('mousedown',e=>{if(e.button===1)window.__md.push((e.target.closest('#tabs,#ttabs')?'tab':'ngoai')+':'+e.defaultPrevented)},false);return 1})()`);
  const vung = async (loc) => { const r = await loc.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + Math.min(r.height / 2, 30)); await p.mouse.down({ button: 'middle' }); await p.mouse.up({ button: 'middle' }); await ngu(300); };
  await vung(k().locator('#tabs .j-tab').first());
  // Điểm ngoài hàng tab của chính khung SSH, không trúng trình soạn hay xterm (hai thứ đó tự xử lý chuột giữa): tìm bằng elementFromPoint
  const dm = await ev(`(()=>{for(const id of ['#ed-dau','#pn-dau','#ed','#pn','body']){const e=document.querySelector(id);if(!e)continue;const r=e.getBoundingClientRect();for(let x=r.right-4;x>r.left;x-=12)for(let y=r.top+4;y<r.bottom;y+=8){const t=document.elementFromPoint(x,y);if(t&&!t.closest('#tabs,#ttabs,.cm-editor,.xterm,.hop-nen'))return [x,y,id+' '+t.tagName+'.'+t.className+' #'+t.id]}}return null})()`);
  if (dm) { const kf = await p.locator('#ssh-khung iframe').boundingBox(); await p.mouse.move(kf.x + dm[0], kf.y + dm[1]); await p.mouse.down({ button: 'middle' }); await p.mouse.up({ button: 'middle' }); await ngu(300); ghi('điểm ngoài hàng tab: ' + dm[2]); }
  ghi('lớp phủ .hop-nen đang hiện: ' + JSON.stringify(await ev(`[...document.querySelectorAll('.hop-nen')].map(e=>e.id+':'+e.hidden+':'+getComputedStyle(e).display)`)));
  const md = await ev(`window.__md`);
  kiem('mousedown chuột giữa trong hàng tab bị chặn (preventDefault)', md.includes('tab:true'), JSON.stringify(md));
  ghi('ngoài hàng tab: ' + (md.some((x) => x.startsWith('ngoai')) ? JSON.stringify(md) : 'không tìm được điểm ngoài hàng tab mà không trúng trình soạn, xterm hay lớp hộp thoại: không chấm vế này'));
};

// ── AC-124: màn rỗng có tiêu đề, câu tmux, ô tìm (tên, địa chỉ, không phân biệt dấu, Enter mở Host đầu), ≤5 Host gần đây có Open, mọi Host có Open, Host còn chạy ghi Terminals still running.
DO['AC-124'] = async () => {
  for (const h of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']) themHost(h);
  themHost('dep', { HostName: 'máy-đẹp.example' });
  await moTrang();
  const r0 = await ev(`(()=>({tua:document.querySelector('#r-tua').textContent,goi:document.querySelector('#r-goi').textContent,toan:document.querySelector('#rong').textContent}))()`);
  kiem('tiêu đề Open a Host', r0.tua === 'Open a Host', r0.tua);
  kiem('câu Terminals keep running on Hosts that have tmux, even after you disconnect.', r0.goi.includes('Terminals keep running on Hosts that have tmux, even after you disconnect.'), r0.goi);
  kiem('không còn câu Sessions end after', !/Sessions end after/.test(r0.toan));
  const tat = await ev(`[...document.querySelectorAll('#r-tat .r-dong')].map(d=>d.dataset.h+':'+!!d.querySelector('button'))`);
  kiem('mọi Host trong ~/.ssh/config đều có hàng với nút Open', ['srv', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'dep'].every((h) => tat.includes(h + ':true')), JSON.stringify(tat));
  for (const h of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']) {
    await moHostRong(h); await post('/ssh/tat', { host: h }); await doi(async () => !(await tt()).phien[h], 15000);
    await doi(() => ev(`!document.querySelector('#rong').hidden&&getComputedStyle(document.querySelector('#rong')).display!=='none'&&!!document.querySelector('#rong .r-dong')`), 10000);
  }
  await ngu(800);
  const gan = await ev(`[...document.querySelectorAll('#r-gan .r-dong')].map(d=>d.dataset.h+(d.querySelector('.j-nut--chinh')?'*':''))`);
  kiem('Host gần đây tối đa 5, theo lần mở gần nhất, Host đầu là nút chính', JSON.stringify(gan) === JSON.stringify(['h6*', 'h5', 'h4', 'h3', 'h2']), JSON.stringify(gan));
  const timR = async (q) => { await k().locator('#r-tim').fill(q); await ngu(400); return ev(`[...document.querySelectorAll('#r-tat .r-dong')].map(d=>d.dataset.h)`); };
  kiem('ô tìm theo địa chỉ, không phân biệt dấu (may-dep tìm ra máy-đẹp.example)', JSON.stringify(await timR('may-dep')) === '["dep"]', JSON.stringify(await timR('may-dep')));
  kiem('ô tìm theo địa chỉ có dấu vẫn ra (MÁY-ĐẸP)', JSON.stringify(await timR('MÁY-ĐẸP')) === '["dep"]', JSON.stringify(await timR('MÁY-ĐẸP')));
  kiem('ô tìm theo tên', (await timR('h4')).join() === 'h4', (await timR('h4')).join());
  await timR('srv'); await k().locator('#r-tim').press('Enter');
  kiem('Enter trong ô tìm mở Host đầu (srv)', !!(await doi(() => daNoi('srv'), 30000)));
  await ngu(1500);
  if (GIU) {
    await post('/ssh/tat', { host: 'srv' }); await doi(async () => !(await tt()).phien.srv, 15000); await ngu(2500);
    await p.reload(); await doi(() => sf() && ev(`!!document.querySelector('#rong .r-dong')`), 15000); await ngu(1500);
    const meta = await ev(`(()=>{const d=document.querySelector('#r-tat .r-dong[data-h="srv"]');return d?d.textContent:''})()`);
    kiem('Host còn terminal chạy trên Host ghi Terminals still running (hay N terminal running)', /Terminals still running|\d+ terminals? running/.test(meta), meta);
    kiem('mở Host từ màn rỗng ghi vào Host gần đây (srv đứng đầu)', (await ev(`[...document.querySelectorAll('#r-gan .r-dong')].map(d=>d.dataset.h)[0]`)) === 'srv');    // Ca thứ hai: cầu khởi động lại khi Phiên còn (tmux ở Mac còn, cầu mới chưa nhận): màn rỗng phải ghi Host còn chạy
    await moHostRong('srv');
    const pid = +execFileSync('/usr/sbin/lsof', ['-ti', 'tcp:' + new URL(URL_).port, '-sTCP:LISTEN'], { encoding: 'utf8' }).trim().split('\n')[0];
    process.kill(pid, 'SIGTERM'); await doi(async () => { try { await fetch(URL_ + 'phien-ban'); return false; } catch { return true; } }, 8000);
    require('child_process').spawn('/bin/bash', [process.env.KHOI], { stdio: 'ignore', detached: true }).unref();
    await doi(async () => { try { return (await fetch(URL_ + 'phien-ban')).ok; } catch { return false; } }, 20000); await ngu(1500);
    await p.reload(); await doi(() => sf() && ev(`!!document.querySelector('#rong .r-dong')`), 15000); await ngu(2500);
    const meta2 = await ev(`(()=>{const d=document.querySelector('#r-tat .r-dong[data-h="srv"]');return d?d.textContent:''})()`);
    ghi('tham khảo, không chấm: cầu khởi động lại khi Phiên còn, hàng srv: ' + JSON.stringify(meta2));
  }
  // Host đã xoá khỏi ~/.ssh/config không còn hiện, kể cả trong Gần đây
  boHost('h5'); await p.reload(); await doi(() => sf() && ev(`!!document.querySelector('#rong .r-dong')`), 15000); await ngu(1500);
  const sau = await ev(`[...document.querySelectorAll('#rong .r-dong')].map(d=>d.dataset.h)`);
  kiem('Host đã xoá khỏi ~/.ssh/config không còn hiện ở Gần đây hay danh sách', !sau.includes('h5'), JSON.stringify(sau));
  const phim = await ev(`[...document.querySelectorAll('#rong button')].filter(b=>/⌘|Cmd\\+/.test(b.textContent)).length`);
  kiem('phím tắt chỉ là chữ phụ, không có nút nào chỉ là phím tắt', phim === 0, phim);
};

// ── AC-125: đứt kết nối thì trong ≤ 3 s có dải dưới thanh Phiên (role status, aria-live) Connection lost. Reconnecting (n of 8)… kèm câu giữ chạy và Reconnect now; nối lại thì Reconnected 3 s rồi tắt; hết 8 lần thì Could not reconnect after 8 tries không tự tắt.
DO['AC-125'] = async () => {
  const F = path.join(DIR, 'xem125.txt'); fs.writeFileSync(F, 'xem\n');
  await moTrang(); await moHostRong('srv');
  if (GIU) await doi(async () => ((await tt()).phien.srv || {}).giu_tren_host === true, 15000);
  const theo = () => ev(`(()=>{window.__dai=[];window.__t0=0;const o=document.querySelector('#dai');new MutationObserver(()=>{const t=o.querySelector('.dai-the');window.__dai.push([Date.now(),t?t.dataset.tt:'',o.textContent.replace(/\\s+/g,' ').trim()])}).observe(o,{subtree:true,childList:true,characterData:true});return 1})()`);
  const vongDai = async (ten) => {
    await theo(); const t0 = Date.now(); const r = catMaster(); if (r.status !== 0) { kiem(ten + ': cắt được master', false, r.stderr); return; }
    const thay = await doi(async () => (await ev(`window.__dai`)).find((x) => x[1] === 'vua' || x[1] === 'nang'), 6000, 30);
    const ms = thay ? thay[0] - t0 : Infinity; ghi(`${ten}: dải sau ${ms} ms: ${thay ? thay[2] : '-'}`);
    kiem(`${ten}: dải Connection lost. Reconnecting (n of 8)… hiện trong ≤ 3 s`, thay && ms <= 3000 && /Connection lost\. Reconnecting \(\d of 8\)…/.test(thay[2]), `${ms} ms ${thay ? thay[2] : ''}`);
    const cau = GIU ? 'Programs keep running on the Host.' : 'Programs in the terminals have stopped.';
    kiem(`${ten}: dải có câu ${cau} và nút Reconnect now`, thay && thay[2].includes(cau) && thay[2].includes('Reconnect now'), thay ? thay[2] : '');
    const vt = await ev(`(()=>{const o=document.querySelector('#dai');return {role:o.getAttribute('role'),live:o.getAttribute('aria-live'),trongTab:!!o.closest('.ed,.pn,#khung'),sau:(o.previousElementSibling||{}).id||'',cha:o.parentElement.id}})()`);
    kiem(`${ten}: dải là role=status có aria-live, không nằm trong một tab`, vt.role === 'status' && /polite|assertive/.test(vt.live) && !vt.trongTab, JSON.stringify(vt));
    // màu chỉ từ token
    const mau = await ev(`(()=>{const t=document.querySelector('#dai .dai-the');if(!t)return null;const s=getComputedStyle(t),p=document.createElement('div');document.body.append(p);const m=v=>{p.style.background='var('+v+')';return getComputedStyle(p).backgroundColor};const r={bg:s.backgroundColor,bd:s.borderColor,tok:['--vua-soft','--nang-soft','--ok-soft','--vua','--nang','--ok'].map(v=>[v,m(v)])};p.remove();return r})()`);
    if (mau) kiem(`${ten}: màu nền dải là một token --vua/--nang/--ok (-soft)`, mau.tok.some(([, v]) => v === mau.bg), JSON.stringify(mau));
    const ve = await doi(async () => (await ev(`window.__dai`)).find((x) => x[1] === 'ok'), 40000, 50);
    kiem(`${ten}: nối lại xong đổi sang Reconnected màu ok`, ve && /Reconnected\./.test(ve[2]), ve ? ve[2] : JSON.stringify((await ev(`window.__dai`)).slice(-3)));
    if (ve) { const tat = await doi(async () => { const d = await ev(`window.__dai`); const x = d.filter((y) => y[0] > ve[0] && y[1] === ''); return x.length ? x[0] : null; }, 8000, 50); const ms2 = tat ? tat[0] - ve[0] : Infinity; kiem(`${ten}: Reconnected tắt sau khoảng 3 s (2,5–4,5 s)`, ms2 >= 2500 && ms2 <= 4500, `${ms2} ms`); }
  };
  await vongDai('đang xem terminal');
  // Đang xem Tab tệp
  await moTepX(F); await ngu(1500);
  await vongDai('đang xem Tab tệp');
  // Reconnect now ở Tab tệp không bật terminal
  await theo(); catMaster();
  const nut = await doi(async () => { const n = k().locator('#dai button', { hasText: 'Reconnect now' }); return (await n.count()) ? n : null; }, 6000, 30);
  if (nut) { await nut.click().catch(() => {}); await ngu(800); kiem('Reconnect now ở Tab tệp giữ Tab tệp, không bật terminal', await k().locator('.trang.hien .cm-content').first().isVisible(), ''); }
  else ghi('không kịp bấm Reconnect now (tự nối lại trước)');
  await doi(() => daNoi('srv'), 30000); await ngu(5000);
  // Nhịp: SSE đang mở hoặc hỏi trạng thái mỗi ≤ 2,5 s
  const goi = []; p.on('request', (r) => { try { const u = new URL(r.url()); if (u.pathname === '/ssh/trang-thai' || u.pathname === '/ssh/su-kien') goi.push([Date.now(), u.pathname]); } catch {} });
  await ngu(9000);
  const sse = await ev(`typeof skSong!=='undefined'&&!!skSong`).catch(() => false), hoi = goi.filter((x) => x[1] === '/ssh/trang-thai').map((x) => x[0]);
  const khoang = hoi.slice(1).map((x, i) => x - hoi[i]);
  ghi(`SSE ${sse}, hỏi trạng thái ${hoi.length} lần trong 9 s, khoảng ${JSON.stringify(khoang)}`);
  kiem('có Phiên thì trạng thái tới bằng SSE hoặc hỏi mỗi ≤ 2,5 s', sse || (hoi.length >= 3 && Math.max(...khoang) <= 2500));
  // Hết 8 lần: sshd nhận TCP nhưng không nhận khoá, cầu thử đủ 8 lần rồi thôi
  fs.renameSync(T + '/auth', T + '/auth.bo'); await theo(); catMaster();
  ghi('chờ cầu tự nối lại đủ 8 lần (khoảng 4 phút)');
  const het = await doi(async () => (await ev(`window.__dai`)).find((x) => x[1] === 'nang'), 330000, 1000);
  kiem('hết 8 lần: Could not reconnect after 8 tries kèm nút Reconnect', het && /Could not reconnect after 8 tries\./.test(het[2]) && /Reconnect/.test(het[2]), het ? het[2] : JSON.stringify((await ev(`window.__dai`)).slice(-2)));
  if (het) { await ngu(10000); const con = await ev(`(()=>{const t=document.querySelector('#dai .dai-the');return t?t.dataset.tt+' '+t.textContent:''})()`); kiem('Could not reconnect không tự tắt (còn sau 10 s)', /^nang .*Could not reconnect/.test(con), con); }
  fs.renameSync(T + '/auth.bo', T + '/auth');
  const nr = k().locator('#dai button', { hasText: /^Reconnect$/ });
  if (await nr.count()) { await nr.click(); kiem('bấm Reconnect ở dải nối lại được', !!(await doi(() => daNoi('srv'), 40000))); }
};

(async () => {
  const f = DO[U]; if (!f) { console.log('KHONG-DO không có phép đo cho ' + U); process.exit(3); }
  setTimeout(() => { console.log('KHONG-DO hết giờ 840 s'); process.exit(3); }, 840000).unref();
  b = await chromium.connectOverCDP('http://127.0.0.1:' + CDP);
  await f();
  kiem('không có lỗi JS trên trang', loi.length === 0, loi.join(' / '));
  if (hop.length) ghi('hộp thoại của trình duyệt: ' + JSON.stringify(hop));
})().catch((e) => { console.log('KHONG-DO ' + String((e && e.stack) || e).slice(0, 700)); hong = hong || 0; process.exitCode = 3; }).finally(async () => {
  try { for (const h of ['srv', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']) await post('/ssh/tat', { host: h }).catch(() => {}); } catch {}
  try { if (c) await c.close(); } catch {}
  if (process.exitCode === 3) process.exit(3);
  console.log(hong ? `BI-PHA ${hong}` : `GIU ${dem}`); process.exit(hong ? 1 : 0);
});

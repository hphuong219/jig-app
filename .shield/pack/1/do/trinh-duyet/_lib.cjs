// Bộ lái chung của lăng kính trinh-duyet. Chạy trên Mac, nối Chrome headless qua CDP, chỉ nhắm cầu thử 8311.
const fs = require('fs'), path = require('path'), http = require('http');
const { execSync, spawnSync, spawn } = require('child_process');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const T = process.env.T, URL_ = 'http://127.0.0.1:8311/', NS = 'trinh-duyet-hunter', NGUON = process.env.HOME + '/cfm-thu-nguon';
const TMUX = '/opt/homebrew/bin/tmux', SOCK = 'fa-cau-test', HOSTS = ['srv', 'srv2', 'lnx'];
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
const lay = (u) => new Promise((ok) => { const q = http.get(u, { timeout: 4000 }, (r) => { let s = ''; r.on('data', (d) => s += d); r.on('end', () => ok({ ma: r.statusCode, chu: s })); }); q.on('error', () => ok({ ma: 0, chu: '' })); q.on('timeout', () => { q.destroy(); ok({ ma: 0, chu: '' }); }); });
const post = async (d, t) => { const r = await fetch(URL_ + d.replace(/^\//, ''), { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:8311' }, body: JSON.stringify(t) }); return r.json(); };
const tt = async () => (await fetch(URL_ + 'ssh/trang-thai')).json();
const xa = (h, lenh, han = 15000) => execSync(`${T}/ssh-test ${h} ${JSON.stringify(lenh).replace(/\$/g, '\\$').replace(/`/g, '\\`')}`, { encoding: 'utf8', timeout: han, stdio: ['ignore', 'pipe', 'pipe'] });
const xaVao = (h, lenh, vao) => { const r = spawnSync(`${T}/ssh-test`, [h, lenh], { input: vao, encoding: 'utf8', timeout: 20000 }); return r.stdout || ''; };
const sh = (lenh, han = 15000) => execSync(lenh, { encoding: 'utf8', timeout: han, stdio: ['ignore', 'pipe', 'pipe'], shell: '/bin/bash' });
const tmuxS = (...a) => spawnSync(TMUX, ['-L', SOCK, ...a], { encoding: 'utf8' }).stdout || '';
const tatHet = async () => { for (const host of HOSTS) await post('/ssh/tat', { host }).catch(() => {}); };
const nha = (h) => (h === 'lnx' ? '/home/thu' : T + '/nha');

// Sự kiện giả lập trên textarea thật của xterm, theo chuỗi sự kiện WebKit với Simple Telex.
const GIA = `window.__gia={t:()=>document.querySelector('.xterm-helper-textarea'),
  kd(o){const t=this.t();const e=new KeyboardEvent('keydown',Object.assign({bubbles:true,cancelable:true,composed:true},o));t.dispatchEvent(e);return e},
  bi(loai,data){const t=this.t();t.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,cancelable:true,composed:true,inputType:loai,data}))},
  ip(loai,data,moi){const t=this.t();this.bi(loai,data);t.value=moi;t.dispatchEvent(new InputEvent('input',{bubbles:true,composed:true,inputType:loai,data}))},
  thay(moi){this.kd({keyCode:229,which:229,key:'Process',code:''});this.ip('insertReplacementText',null,moi)},
  nghe(){if(!window.__nhan){window.__nhan=[];window.term.onData(d=>window.__nhan.push(d))}window.__nhan.length=0},
  doc(){return window.__nhan.join('')}};`;

async function moi(b, { ime = true, imeSua = null, chep = false, rong = 1280, cao = 800 } = {}) {
  const c = await b.newContext({ viewport: { width: rong, height: cao } });
  if (ime) for (const f of ['terminal_ime.js', 'phim.js']) { let m = fs.readFileSync(path.join(NGUON, 'app', f), 'utf8'); if (imeSua && f === 'terminal_ime.js') m = imeSua(m); await c.addInitScript({ content: `addEventListener('DOMContentLoaded',()=>{${m}});` }); }
  else await c.addInitScript({ content: `addEventListener('DOMContentLoaded',()=>{${fs.readFileSync(path.join(NGUON, 'app', 'phim.js'), 'utf8')}});` });
  await c.addInitScript({ content: GIA });
  if (chep) await c.addInitScript({ content: "window.__chep=[];try{Object.defineProperty(navigator,'clipboard',{value:{writeText:async(t)=>{window.__chep.push(t)}}})}catch(e){}" });
  const p = await c.newPage(); const loi = [], hop = [];
  p.on('pageerror', (e) => loi.push(e.message)); p.on('dialog', (d) => { hop.push(d.message()); d.accept(); });
  await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe');
  const k = p.frameLocator('#ssh-khung iframe'); await ngu(1200);
  const bam = async (x, ms = 400) => { await p.keyboard.press(x); await ngu(ms); };
  const doiTerm = async (h) => { for (let i = 0; i < 60; i++) { const e = await k.locator(`#khung>iframe[data-h="${h}"]`).elementHandle({ timeout: 1000 }).catch(() => null); const f = e && await e.contentFrame().catch(() => null); if (f && await f.evaluate(() => !!window.term).catch(() => false)) return f; await ngu(200); } throw new Error('không có terminal ' + h); };
  const man = (f) => f.evaluate(() => { const b = window.term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; });
  const moHost = async (h) => { await bam('Meta+KeyO', 300); await p.keyboard.type(h); await ngu(200); await p.keyboard.press('Enter'); const f = await doiTerm(h); await ngu(1500); return f; };
  const go = async (s, ms = 700) => { await p.keyboard.type(s + '\n'); await ngu(ms); };
  const duong = () => p.inputValue('#st-duong');
  const doiDuong = async (d) => { for (let i = 0; i < 40 && await duong() !== d; i++) await ngu(150); return duong(); };
  const hienNav = async () => { for (let i = 0; i < 6 && !await p.locator('#st-duong').isVisible(); i++) { await p.click('a[data-man=ssh]'); await ngu(500); } };
  const moTep = async (d) => { await hienNav(); await p.fill('#st-duong', d); await p.press('#st-duong', 'Enter'); await k.locator('.trang.hien .cm-content').waitFor({ timeout: 25000 }); await ngu(300); };
  const vaoTep = async () => { await k.locator('.trang.hien .cm-content').click(); await p.keyboard.press('Meta+ArrowDown').catch(() => {}); };
  const chuTep = () => k.locator('.trang.hien .cm-content').textContent();
  const tti = () => k.locator('.trang.hien .trang-dau .goi').first().textContent();
  const nut = (ten) => k.locator('.trang.hien .trang-dau button', { hasText: ten });
  const luu = async (ms = 900) => { await k.locator('.trang.hien .cm-content').click(); await p.keyboard.press('Meta+KeyS'); await ngu(ms); };
  const bamHai = async (loc, ms) => { const r = await loc.boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.click(x, y); await ngu(ms); await p.mouse.click(x, y); };
  return { c, p, k, loi, hop, bam, doiTerm, man, moHost, go, duong, doiDuong, hienNav, moTep, vaoTep, chuTep, tti, nut, luu, bamHai };
}

function chay(ten, ham, { han = 240000 } = {}) {
  let hong = 0, don = [];
  const kiem = (ma, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ten} ${ma} ${them}`.trimEnd()); if (!dung) hong++; return dung; };
  const sauCung = (f) => don.push(f);
  let b = null;
  const dong = async () => { for (const f of don.reverse()) { try { await f(); } catch {} } don = []; await tatHet().catch(() => {}); for (const c of (b ? b.contexts() : [])) { if (c.__cua) await c.close().catch(() => {}); } };
  setTimeout(async () => { console.log('KHONG-DO hết giờ'); await dong(); process.exit(3); }, han).unref();
  (async () => {
    const a = await lay(URL_), v = await lay('http://127.0.0.1:9222/json/version');
    if (a.ma !== 200 || v.ma !== 200) { console.log(`KHONG-DO cầu ${a.ma} CDP ${v.ma}`); process.exit(3); }
    b = await chromium.connectOverCDP('http://127.0.0.1:9222');
    await tatHet(); await ngu(300);
    const mo = async (o) => { const x = await moi(b, o); x.c.__cua = true; sauCung(() => x.c.close()); return x; };
    await ham({ mo, kiem, sauCung, b });
    await dong();
    console.log(hong ? `BI-PHA ${hong}` : 'GIU');
    process.exit(hong ? 1 : 0);
  })().catch(async (e) => { console.log('KHONG-DO', String(e.message || e).slice(0, 500)); await dong(); process.exit(3); });
}
// Cắt kết nối ssh đúng lúc tệp bắt đầu bị ghi đè trên Host: trình theo dõi chạy tách tiến trình, vòng lặp sát.
const WATCH_MAC = `import os,sys,time
f=sys.argv[1];ps=[int(x) for x in sys.argv[2:]]
a=os.stat(f);t=time.time();print('san',flush=True)
while time.time()-t<25:
    s=os.stat(f)
    if s.st_mtime_ns!=a.st_mtime_ns or s.st_size!=a.st_size:
        for p in ps:
            try: os.kill(p,9)
            except OSError: pass
        print('cat',s.st_size,flush=True);break
`;
const WATCH_LNX = `my $f=shift; my @a=stat($f); my @p=split(/\\s+/, qx(pgrep -u thu sshd)); my $t=time; $|=1; print "san\\n";
while(time-$t<25){ my @s=stat($f); if(@s && $s[7]!=$a[7]){ kill 9,@p; system("pkill -HUP -u thu -x cat; pkill -TERM -u thu -x cat"); exit 0 } }`;
const conMac = () => sh(`lsof -nP -a -c sshd -iTCP:8322 -sTCP:ESTABLISHED -t || true`).trim().split('\n').filter(Boolean);
const catKhiGhi = (h, tep) => new Promise((ok) => {
  const q = h === 'lnx' ? spawn(`${T}/ssh-test`, ['lnx', `perl -e ${JSON.stringify(WATCH_LNX.replace(/\n/g, ' ')).replace(/\$/g, '\\$')} ${tep}`]) : spawn('/opt/homebrew/bin/python3', ['-c', WATCH_MAC, tep, ...conMac()]);
  let chu = ''; q.stdout.on('data', (d) => { chu += d; if (chu.includes('san')) ok(q); }); q.on('close', () => ok(q));
});
// Làm Host Linux chậm thật mà không đụng mã: ~/.bashrc của Host thử nối một thư mục lệnh giả vào PATH, gỡ khi xong.
const BIN = `${NS}.bin`, DONG_RC = `[ -d ~/${BIN} ] && PATH=~/${BIN}:$PATH # ${NS}`;
const giaLenh = (ten, than) => { xaVao('lnx', `mkdir -p ~/${BIN}; cat > ~/${BIN}/${ten}; chmod +x ~/${BIN}/${ten}; grep -q ${NS} ~/.bashrc || { cp ~/.bashrc ~/${NS}.bashrc.goc; printf '%s\\n' ${JSON.stringify(DONG_RC).replace(/\$/g, '\\$')} | cat - ~/${NS}.bashrc.goc > ~/.bashrc; }`, than); };
const boGia = () => { xa('lnx', `[ -f ~/${NS}.bashrc.goc ] && mv ~/${NS}.bashrc.goc ~/.bashrc; rm -rf ~/${BIN}; true`); };
// Bẫy mạng cho xem trước HTML: đếm kết nối TCP và yêu cầu HTTP ở một cổng ngoài CSP và một cổng trong dải ttyd mà trang /ssh cho phép, đếm gói UDP ở cổng STUN. Cầu thử đọc qua nhật ký yêu cầu của nó.
const net = require('net'), dgram = require('dgram');
const bay = async () => { const ghi = { tcp: [], http: [], udp: [] }; const mo_ = [];
  const nghe = (cong) => new Promise((ok, sai) => { const s = net.createServer((c) => { ghi.tcp.push(cong); c.on('data', (d) => { const m = String(d).split('\r\n')[0]; if (/HTTP\//.test(m)) ghi.http.push(`${cong} ${m}`); c.end('HTTP/1.1 200 OK\r\nContent-Length: 1\r\nConnection: close\r\n\r\nx'); }); c.on('error', () => {}); }); s.on('error', sai); s.listen(cong, '127.0.0.1', () => { mo_.push(s); ok(); }); });
  await nghe(8365); await nghe(8317); const u = dgram.createSocket('udp4'); u.on('message', () => ghi.udp.push(8366)); await new Promise((ok) => u.bind(8366, '127.0.0.1', ok));
  return { ghi, tat: () => { mo_.forEach((s) => s.close()); u.close(); } }; };
const cauLog = (dau) => fs.readFileSync(`${T}/cau.out`, 'utf8').split('\n').filter((d) => d.includes(dau));
module.exports = { bay, cauLog, giaLenh, boGia, catKhiGhi, conMac, chay, ngu, xa, xaVao, sh, post, tt, tmuxS, nha, T, NS, URL_, NGUON, TMUX, SOCK, spawn, fs, path };

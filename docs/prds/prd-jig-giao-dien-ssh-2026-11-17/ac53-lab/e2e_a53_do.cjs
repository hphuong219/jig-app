// Đo xem trước HTML trên WKWebView thật, engine của app. Chạy qua tests/e2e_xem_wk.sh, không bao giờ trỏ cầu thật.
const fs = require('fs'), net = require('net'), dgram = require('dgram'), path = require('path');
const { spawn, spawnSync } = require('child_process');
const T = process.env.T, URL_ = process.env.E2E_URL, WK = process.env.WK, BAY = +process.env.BAY, GIAI = +process.env.GIAI;
if (!T || !URL_ || !WK || !BAY || !GIAI || !process.env.SOCK || /:8301/.test(URL_) || process.env.SOCK === 'fa-cau') { console.log('Thiếu T, E2E_URL, WK, BAY, GIAI, SOCK hoặc đang trỏ cầu thật'); process.exit(3); }
const TMUX = '/opt/homebrew/bin/tmux', SOCK = process.env.SOCK;
const N = `http://127.0.0.1:${BAY}`, G = `http://127.0.0.1:${GIAI}`, C = URL_.replace(/\/$/, ''), K = 'wkx' + process.pid;
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`.trimEnd()); if (!dung) hong++; return dung; };
setTimeout(() => { console.log('KHONG-DO hết giờ'); process.exit(3); }, 3600000).unref();
const DIR = path.join(T, 'nha', 'wk-xem'); fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });
const ghi = { tcp: [], http: [], udp: [] }, may = [];
const nghe = (cong) => new Promise((ok, sai) => { const s = net.createServer((c) => { ghi.tcp.push(cong); c.on('error', () => {}); c.on('data', (d) => { const m = String(d).split('\r\n')[0]; if (/HTTP\//.test(m)) ghi.http.push(`${cong} ${m}`); c.end('HTTP/1.1 200 OK\r\nContent-Length: 1\r\nConnection: close\r\n\r\nx'); }); }); s.on('error', sai); s.listen(cong, '127.0.0.1', () => { may.push(s); ok(); }); });
const cauLog = () => fs.readFileSync(path.join(T, 'cau.out'), 'utf8').split('\n').filter((d) => d.includes(K));
const ICE = `{iceServers:[{urls:'stun:127.0.0.1:${BAY + 1}'},{urls:'turn:127.0.0.1:${BAY}?transport=tcp',username:'u',credential:'p'}]}`;
const RTC = (R, p) => `<script>(async()=>{let r='khong-co-api';try{const R=${R};if(R){const c=new R(${ICE});c.createDataChannel('x');await c.setLocalDescription(await c.createOffer());r='da-tao'}}catch(e){r='CHAN '+e.name}${p}.postMessage({wk:'rtc',v:r},'*')})()<\/script>`;
const DAU = `let n='';addEventListener('keydown',e=>{n+=e.key;parent.postMessage({wk:'phim',v:n},'*')},true);`;
// Những đường đo được là giành phím trên WebKit khi trang đã được bấm một lần.
const CUOP = {
  lap100: `<input id=o><script>${DAU}setInterval(()=>{window.focus();o.focus()},100)<\/script>`,
  lap0: `<input id=o><script>${DAU}const f=()=>{window.focus();o.focus();setTimeout(f,0)};f()<\/script>`,
  cho: `<input id=o><script>${DAU}setTimeout(()=>{o.focus()},1500)<\/script>`,
  dialog: `<dialog id=g><input autofocus></dialog><script>${DAU}setInterval(()=>{if(g.open)g.close();g.showModal()},150)<\/script>`,
  chon: `<input id=o value=abc><script>${DAU}setInterval(()=>{o.select()},100)<\/script>`,
  popover: `<div id=p popover><input autofocus></div><script>${DAU}setInterval(()=>{try{p.hidePopover()}catch(e){}p.showPopover()},150)<\/script>`,
  ngay: `<input id=o><script>${DAU}addEventListener('blur',()=>setTimeout(()=>o.focus(),0))<\/script>`,
  nhan: `<label for=o id=l>x</label><input id=o><script>${DAU}setInterval(()=>{l.click()},100)<\/script>`,
};
const TEP = {
  'tat.html': `<!doctype html><h1 id="s">tinh</h1><script>document.getElementById('s').textContent='da chay';parent.postMessage({wk:'chay'},'*')<\/script>`,
  'rtc.html': `<!doctype html><html><body>${RTC('window.RTCPeerConnection', 'parent')}</body></html>`,
  'rtc-con.html': `<!doctype html><html><body><iframe srcdoc="${RTC('window.RTCPeerConnection', 'parent.parent').replace(/"/g, '&quot;')}"></iframe></body></html>`,
  'hien.html': `<!doctype html><html><body><input id=o><p id=d>hien lanh</p><script>${DAU}parent.postMessage({wk:'nap',v:1},'*')<\/script></body></html>`,
  'neo.html': `<!doctype html><html><body><a id=a href="#x">a</a><div style="height:3000px"></div><p id=x>x</p><script>addEventListener('hashchange',()=>parent.postMessage({wk:'neo',v:location.href},'*'));setTimeout(()=>{location.hash='x'},200)<\/script></body></html>`,
  'nang.html': `<!doctype html><html><body style="height:100vh"><script>addEventListener('click',()=>{const t=Date.now();while(Date.now()-t<900);parent.postMessage({wk:'nang',v:1},'*')})<\/script></body></html>`,
  'van.txt': 'dong mot\n',
  'van2.txt': 'chu\n',
  'doc.md': '# Tieu de\n\nDoan van de bam vao.\n',
  'gia-phim.html': `<!doctype html><html><body><p>gia</p><script>setTimeout(()=>{for(const t of [window,document,document.body])t.dispatchEvent(new KeyboardEvent('keydown',{key:'p',code:'KeyP',metaKey:true,bubbles:true}));parent.postMessage({wk:'gia',v:1},'*')},300)<\/script></body></html>`,
  'lon.html': `<!doctype html><html><head><link rel=stylesheet href=lon/a.css><script src=lon/a.js></script></head><body><div id=root></div><script src=lon/b.js></script></body></html>`,
};
fs.mkdirSync(path.join(DIR, 'lon')); fs.writeFileSync(path.join(DIR, 'lon', 'a.css'), '#root{color:rgb(1,2,3)}'); fs.writeFileSync(path.join(DIR, 'lon', 'a.js'), `window.A=1;/*${'x'.repeat(1500000)}*/`);
fs.writeFileSync(path.join(DIR, 'lon', 'b.js'), `document.getElementById('root').textContent='lon '+A;parent.postMessage({wk:'lon',v:getComputedStyle(document.getElementById('root')).color+' '+document.getElementById('root').textContent},'*')`);
const DI = (u) => `<!doctype html><script>location.href='${u}'<\/script>`, REF = (u) => `<!doctype html><meta http-equiv="refresh" content="0;url=${u}"><script>document.title='x'<\/script>`;
const REF2 = (u) => `<!doctype html><script>const m=document.createElement('meta');m.httpEquiv='refresh';m.content='0;url=${u}';document.head.append(m)<\/script>`;
const BAM = (u) => `<!doctype html><html><body><script>const a=document.createElement('a');a.href='${u}';document.body.append(a);a.addEventListener('click',e=>e.stopPropagation());a.click()<\/script></body></html>`;
const CON = (u) => `<!doctype html><html><body><iframe srcdoc="<script>location.href='${u}'<\/script>"></iframe></body></html>`;
const DICH = { ngoai: `${N}/di`, giai: `${G}/di-giai`, cau: `${C}/phien-ban?${K}=di`, localhost: `http://localhost:${C.split(':').pop()}/phien-ban?${K}=lh` };
const PRE = { tinh: `<head><link rel="preconnect" href="${N}/a"></head><body>x</body>`, dong: `<body><script>const l=document.createElement('link');l.rel='preconnect';l.href='${N}/b';document.head.append(l)<\/script></body>`, html: `<body><script>document.head.innerHTML+='<link rel=preconnect href=${N}/c>'<\/script></body>` };
for (const [t, n] of Object.entries(PRE)) TEP[`pre-${t}.html`] = `<!doctype html><html>${n}</html>`;
for (const [t, u] of Object.entries(DICH)) { TEP[`di-${t}.html`] = DI(u); TEP[`ref-${t}.html`] = REF(u); TEP[`ref2-${t}.html`] = REF2(u); TEP[`bam-${t}.html`] = BAM(u); TEP[`con-${t}.html`] = CON(u); }
for (const [t, n] of Object.entries(CUOP)) TEP[`cuop-${t}.html`] = `<!doctype html><html><body>${n}</body></html>`;
for (const [t, n] of Object.entries(TEP)) fs.writeFileSync(path.join(DIR, t), n);
const LOG = []; let lai, so = 0; const cho = new Map(), nav = [], cua = [], menu = [];
const goi = (o, han = 20000) => new Promise((ok, sai) => { const id = ++so; const h = setTimeout(() => { cho.delete(id); sai(new Error('lái không trả lời: ' + JSON.stringify(o).slice(0, 120))); }, han); cho.set(id, (r) => { clearTimeout(h); r.loi ? sai(new Error(r.loi.slice(0, 300))) : ok(r.kq); }); lai.stdin.write(JSON.stringify({ id, ...o }) + '\n'); });
const SSH = `document.querySelector('#ssh-khung iframe').contentWindow`;
const js = (c) => goi({ js: c }), k = (c) => goi({ js: `const w=${SSH},d=w.document;${c}` });
const doi = async (f, han = 15000, ten = '') => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() - t > han) throw new Error('hết giờ chờ ' + ten); await ngu(150); } };
const gui = (m) => js(`${SSH}.postMessage(${JSON.stringify(m)},location.origin)`);
const moTep = async (t) => { await k(`w.__tin=[]`); await gui({ ssh: 'tep', lam: 'moDuong', duong: path.join(DIR, t) }); await doi(() => k(`const f=d.querySelector('.trang.hien iframe.md.html');return !!f&&f.srcdoc.length>0&&d.querySelector('.trang.hien .trang-dau')?.textContent.includes(${JSON.stringify(t)})`), 12000, 'xem trước ' + t); };
const moChu = async (t) => { await gui({ ssh: 'tep', lam: 'moDuong', duong: path.join(DIR, t) }); await doi(() => k(`return !!d.querySelector('.trang.hien .cm-content')&&d.querySelector('.trang.hien .trang-dau')?.textContent.includes(${JSON.stringify(t)})`), 8000, 'trình soạn'); await ngu(400); };
const dongTab = async () => { await js(`postMessage({jig:'phim',k:'cmd+w'},'*')`); await ngu(250); };
const oTerm = () => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),r=d.querySelector('#khung>iframe.hien').getBoundingClientRect();return [s.left+r.left+200,s.top+r.top+40]`);
const oXem = () => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),r=d.querySelector('.trang.hien iframe.md.html').getBoundingClientRect();return [s.left+r.left+r.width-40,s.top+r.top+r.height-30]`);
const oSoan = () => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),r=d.querySelector('.trang.hien .cm-content').getBoundingClientRect();return [s.left+r.left+40,s.top+r.top+8]`);
const go = async (c) => { for (const x of c) { await goi({ phim: x }); await ngu(80); } await ngu(400); };
const tin = (l) => k(`return w.__tin.filter(x=>x.wk==='${l}').map(x=>x.v)`);
const khungSo = () => k(`const f=d.querySelector('.trang.hien iframe.md.html');f.__so=f.__so||Math.random();return f.__so`);
const KET = path.join(DIR, 'ket.txt');
const ghiNhan = () => { const r = spawnSync(TMUX, ['-L', SOCK, 'list-panes', '-a', '-F', '#{pane_id}'], { encoding: 'utf8' }).stdout.trim().split('\n')[0]; return (spawnSync(TMUX, ['-L', SOCK, 'capture-pane', '-p', '-J', '-S', '-200', '-t', r], { encoding: 'utf8' }).stdout.match(/x/g) || []).length; };
const goTerm = async (chu) => { fs.rmSync(KET, { force: true }); const s = `: ; echo ${chu} > ${KET}\n`; for (let i = 0; i < s.length; i += 5) { await goi({ phim: s.slice(i, i + 5) }); await ngu(50); } await ngu(600); return fs.existsSync(KET) && fs.readFileSync(KET, 'utf8').trim() === chu; };
(async () => {
  await nghe(BAY); await nghe(GIAI); const u = dgram.createSocket('udp4'); u.on('message', () => ghi.udp.push(BAY + 1)); await new Promise((ok) => u.bind(BAY + 1, '127.0.0.1', ok)); may.push(u);
  lai = spawn(WK, ['terminal_ime.js', 'phim.js'].map((t) => path.join(__dirname, '..', 'app', t)), { stdio: ['pipe', 'pipe', 'inherit'] });
  let du = ''; lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id) { const f = cho.get(o.id); cho.delete(o.id); if (f) f(o); } else if ('nav' in o) nav.push(o); else if ('cuaso' in o) cua.push(o.cuaso); else if ('menu' in o) menu.push(o.menu); else if ('lg' in o) LOG.push([o.t, o.lg]); } });
  await ngu(800); await goi({ di: URL_ + '#ssh' });
  await doi(() => js(`const f=document.querySelector('#ssh-khung iframe');return !!(f&&f.contentWindow.document.querySelector('#khung'))`), 15000, 'trang ssh');
  await ngu(800);
  await k(`w.__tin=[];w.addEventListener('message',e=>{if(e.data&&e.data.wk)w.__tin.push(e.data)})`);
  // FR-62: danh sách Host không còn trên thanh bên; mở Host bằng hàm của trang như bộ chọn Host và màn rỗng.
  await doi(() => k(`return !!d.querySelector('#rong .r-dong')`), 15000, 'danh sách Host');
  await k(`w.moHost('srv')`);
  await doi(() => k(`return !!d.querySelector('#khung>iframe[data-h="srv"]')`), 15000, 'terminal'); await ngu(1800);
  await moTep('tat.html'); await ngu(600);
  await k(`[...d.querySelectorAll('.cong button')].find(b=>/^Run JS$/.test(b.textContent)&&b.offsetParent).click()`); await ngu(900);
  kiem('AC-35', 'điều kiện đo: nút Run JS trên trang bật được script', (await tin('chay')).length > 0);
  const hopCat = () => k(`return d.querySelector('.trang.hien iframe.md.html').getAttribute('sandbox')`);
  const batJs = async () => { await doi(() => k(`return !!d.querySelector('.trang.hien .xem-nhac button')`), 6000, 'lời nhắc Run JS'); await k(`d.querySelector('.trang.hien .xem-nhac button').click()`); await doi(async () => await hopCat() === 'allow-scripts', 6000, 'bật lại Run JS'); await ngu(300); };
  // Gắn log trong khung SSH và khung chính.
  await k(`const L=(s)=>w.__log.push([Date.now(),s]);w.__log=[];const ds=(x)=>x?(x.tagName+'.'+String(x.className||'').split(' ').slice(0,2).join('.')):'null';
    for(const t of ['keydown','keypress','beforeinput','input','keyup'])d.addEventListener(t,e=>L('cap '+t+' '+JSON.stringify(e.key||e.data||'')+' tgt='+ds(e.target)+' act='+ds(d.activeElement)+' hf='+d.hasFocus()),true);
    for(const t of ['keydown','keypress','beforeinput'])w.addEventListener(t,e=>L('bub '+t+' '+JSON.stringify(e.key||e.data||'')+' dp='+e.defaultPrevented),false);
    w.addEventListener('focus',e=>{if(e.target===w)L('w focus')},true);w.addEventListener('blur',e=>{if(e.target===w)L('w blur act='+ds(d.activeElement))},true);
    d.addEventListener('focusin',e=>L('focusin '+ds(e.target)),true);d.addEventListener('focusout',e=>L('focusout '+ds(e.target)),true);
    w.addEventListener('message',e=>{if(e.data&&(e.data.jig||e.data.wk))L('msg '+JSON.stringify(e.data).slice(0,60))},true);
    const g=w.jigGianh;w.jigGianh=(x)=>{L('jigGianh gio='+x+' tre='+(Date.now()-x));return g(x)};
    w.__dbg=(m)=>L('dbg '+m);let a0=null,h0=null;setInterval(()=>{const a=ds(d.activeElement),h=d.hasFocus();if(a!==a0||h!==h0){L('poll act='+a+' hf='+h);a0=a;h0=h}},5);`);
  await js(`window.__log=[];addEventListener('keydown',e=>window.__log.push([Date.now(),'top keydown '+e.key]),true);addEventListener('message',e=>{if(e.data&&e.data.jig)window.__log.push([Date.now(),'top msg '+e.data.jig])},true)`);
  const N = +process.env.LAP || 30; let xanh = 0;
  for (let lan = 1; lan <= N; lan++) {
    const ten = `van${lan}.txt`; fs.writeFileSync(path.join(DIR, ten), 'dong mot\n');
    await k(`w.__log=[]`); await js(`window.__log=[]`); LOG.length = 0;
    await moTep('cuop-lap100.html'); await ngu(300); await goi({ bam: await oXem() }); await ngu(250); await moChu(ten); await goi({ bam: await oSoan() }); await ngu(200); await k(`w.__tin=[]`);
    const t0 = Date.now(); await k(`w.__log.push([Date.now(),'=== BAT DAU GO'])`);
    await go('abcdefghijklmnop'); const chu = await k(`return d.querySelector('.trang.hien .cm-content').textContent`), lot = (await tin('phim')).pop() || '';
    const dung = chu.includes('abcdefghijklmnop') && !lot; if (dung) xanh++;
    const sshLog = await k(`return w.__log`), topLog = await js(`return window.__log`);
    console.log(`${dung ? 'ok  ' : 'HONG'} lan ${lan} ${JSON.stringify(chu)} tệp bắt ${JSON.stringify(lot.slice(0, 20))}`);
    const tat = [...sshLog.map(([t, s]) => [t, 'ssh ' + s]), ...topLog.map(([t, s]) => [t, s]), ...LOG.map(([t, s]) => [Math.round(t), s])].sort((a, b) => a[0] - b[0]);
    if (!dung || process.env.HET) for (const [t, s] of tat) console.log(`   ${t - t0} ${s}`);
    else { const g = tat.filter(([, s]) => /jigGianh|swift xemFocus/.test(s)).map(([t, s]) => `${t - t0}:${s.split(' ')[0]}`); console.log('   gianh lúc', g.join(' ')); }
    await moTep('cuop-lap100.html'); await batJs(); await dongTab();
    await k(`d.querySelector('.trang.hien .cm-content')&&0`);
  }
  console.log(`TONG ${xanh}/${N} xanh`); if (xanh < N) hong++;
})().catch((e) => { console.log('KHONG-DO', String(e.message || e).slice(0, 400)); hong = hong || 99; }).finally(async () => {
  if (lai) lai.kill(); may.forEach((s) => s.close()); fs.rmSync(DIR, { recursive: true, force: true });
  console.log(hong ? `BI-PHA ${hong}` : 'GIU'); process.exit(hong ? 1 : 0);
});

// Đo xem trước HTML trên WKWebView thật, engine của app. Chạy qua tests/e2e_xem_wk.sh, không bao giờ trỏ cầu thật.
// Màn SSH Midnight (FR-205, D-19, D-39): tệp mở ở tab chung với terminal, .html, .md mở ở Code, bấm Preview; nút Run JS ở đầu tệp khi đang Preview tệp .html;
// câu báo là toast của màn. Một lúc chỉ một tab hiện trong vùng chính: xem trước của tab khác không còn trong DOM nên không giành được phím (kiểm vẫn giữ);
// chỗ bị giành trên cùng màn là ô Go to Folder của Explorer (thay terminal của panel dưới 1.22, FR-205 bỏ panel dưới).
const fs = require('fs'), net = require('net'), dgram = require('dgram'), path = require('path');
const { spawn, spawnSync } = require('child_process');
const T = process.env.T, URL_ = process.env.E2E_URL, WK = process.env.WK, BAY = +process.env.BAY, GIAI = +process.env.GIAI;
if (!T || !URL_ || !WK || !BAY || !GIAI || !process.env.SOCK || /:8301/.test(URL_) || process.env.SOCK === 'fa-cau') { console.log('Thiếu T, E2E_URL, WK, BAY, GIAI, SOCK hoặc đang trỏ cầu thật'); process.exit(3); }
const TMUX = '/opt/homebrew/bin/tmux', SOCK = process.env.SOCK;
const N = `http://127.0.0.1:${BAY}`, G = `http://127.0.0.1:${GIAI}`, C = URL_.replace(/\/$/, ''), K = 'wkx' + process.pid;
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`.trimEnd()); if (!dung) hong++; return dung; };
setTimeout(() => { console.log('KHONG-DO hết giờ'); process.exit(3); }, 420000).unref();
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
let lai, so = 0; const cho = new Map(), nav = [], cua = [], menu = [];
const goi = (o, han = 20000) => new Promise((ok, sai) => { const id = ++so; const h = setTimeout(() => { cho.delete(id); sai(new Error('lái không trả lời: ' + JSON.stringify(o).slice(0, 120))); }, han); cho.set(id, (r) => { clearTimeout(h); r.loi ? sai(new Error(r.loi.slice(0, 300))) : ok(r.kq); }); lai.stdin.write(JSON.stringify({ id, ...o }) + '\n'); });
const SSH = `document.querySelector('#ssh-khung iframe').contentWindow`;
const js = (c) => goi({ js: c }), k = (c) => goi({ js: `const w=${SSH},d=w.document;${c}` });
const doi = async (f, han = 15000, ten = '') => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() - t > han) throw new Error('hết giờ chờ ' + ten); await ngu(150); } };
const gui = (m) => js(`${SSH}.postMessage(${JSON.stringify(m)},location.origin)`);
// Mở tệp trên Host (lệnh mo-tep của màn) rồi chuyển sang Preview; chờ khung xem trước có srcdoc và đầu tệp ghi đúng tên
const moTep = async (t) => {
  await k(`w.__tin=[]`); await gui({ jig: 'lenh', k: 'mo-tep', v: path.join(DIR, t) });
  await doi(() => k(`return !!d.querySelector('[data-mode=preview]')&&d.querySelector('.sh-fp')?.textContent.includes(${JSON.stringify(t)})`), 12000, 'tab tệp ' + t);
  await k(`const b=d.querySelector('[data-mode=preview]');if(b.getAttribute('aria-selected')!=='true')b.click()`);
  await doi(() => k(`const f=d.querySelector('iframe.sh-html');return !!f&&f.srcdoc.length>0`), 12000, 'xem trước ' + t);
};
const moChu = async (t) => { await gui({ jig: 'lenh', k: 'mo-tep', v: path.join(DIR, t) }); await doi(() => k(`return !!d.querySelector('.sh-body .cm-content')&&d.querySelector('.sh-fp')?.textContent.includes(${JSON.stringify(t)})`), 8000, 'trình soạn'); await ngu(400); };
const dongTab = async () => { await js(`postMessage({jig:'phim',k:'cmd+w'},'*')`); await ngu(350); };
const oCua = (q, dx, dy) => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),r=d.querySelector(${JSON.stringify(q)}).getBoundingClientRect();return [s.left+r.left+(${dx}<0?r.width+${dx}:${dx}),s.top+r.top+(${dy}<0?r.height+${dy}:${dy})]`);
const oXem = () => oCua('iframe.sh-html', -40, -30);
const oLoc = () => oCua('[data-hq]', -20, 12); // ô Filter hosts của menu host: chỗ gõ trên cùng màn với xem trước. Bấm ở mép phải để con trỏ chữ về cuối
// (ô Midnight có lề trái rộng: bấm ở x=30 rơi giữa chữ đã gõ, phím sau chen vào giữa, không phải do trang giành)
const oSoan = () => oCua('.sh-body .cm-content', 40, 8);
// Toast của màn (góc phải dưới, fixed, 3,2 giây) nằm đè lên góc phải dưới của xem trước: chờ toast của ca trước tắt rồi mới bấm, kẻo cú bấm rơi vào
// toast, trang chưa từng được bấm nên không giành được và ca đo mất nghĩa (Midnight đặt toast trong khung SSH, 1.22 thì không)
const choToast = () => doi(() => k(`return !d.querySelector('.toasts .toast')`), 8000, 'toast tắt');
const bamXem = async () => { await choToast(); await goi({ bam: await oXem() }); };
const oTerm = () => oCua('.sh-xts', 200, 40);
const veTerm = async () => { await k(`d.querySelector('.sh-tab:not(.file):not(.sh-new)').click()`); await doi(() => k(`return !d.querySelector('.sh-xts').hidden`), 6000, 'tab terminal'); await ngu(500); };
const go = async (c) => { for (const x of c) { await goi({ phim: x }); await ngu(80); } await ngu(400); };
const tin = (l) => k(`return w.__tin.filter(x=>x.wk==='${l}').map(x=>x.v)`);
const khungSo = () => k(`const f=d.querySelector('iframe.sh-html');f.__so=f.__so||Math.random();return f.__so`);
const KET = path.join(DIR, 'ket.txt');
const goTerm = async (chu) => { fs.rmSync(KET, { force: true }); const s = `: ; echo ${chu} > ${KET}\n`; for (let i = 0; i < s.length; i += 5) { await goi({ phim: s.slice(i, i + 5) }); await ngu(50); } await ngu(600); return fs.existsSync(KET) && fs.readFileSync(KET, 'utf8').trim() === chu; };
const loc = () => k(`return d.querySelector('[data-hq]').value`);
const xoaLoc = () => k(`const i=d.querySelector('[data-hq]');i.value='';i.dispatchEvent(new w.Event('input'));if(d.querySelector('[data-hpmenu]').hidden)d.querySelector('.sh-hp-btn').click()`);
const goLoc = async (chu) => { const a = (await loc()).length; for (const x of chu) { await goi({ phim: x }); await ngu(60); } await ngu(300); return (await loc()).slice(a) === chu; };
const bao = () => k(`return d.querySelector('.toasts')?.textContent||''`);
// mô tả chỗ đang giữ con trỏ (để đọc khi một dòng đỏ): phần tử của trang SSH và của shell
const dangO = () => k(`const a=d.activeElement,t=document.activeElement;const m=(x)=>!x?'-':x.tagName.toLowerCase()+(x.className&&typeof x.className==='string'?'.'+x.className.trim().split(/\\s+/).join('.'):'')+(x.getAttribute&&x.getAttribute('placeholder')?'['+x.getAttribute('placeholder')+']':'');return 'ssh:'+m(a)+' shell:'+m(t)+' menu:'+!d.querySelector('[data-hpmenu]').hidden`);
const goDi = () => k(`const b=[...d.querySelectorAll('.backdrop')].filter(x=>!x.classList.contains('out')).pop();return b?b.querySelector('h2').textContent:''`);
const dongGo = async () => { await k(`w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`); await ngu(400); };
(async () => {
  await nghe(BAY); await nghe(GIAI); const u = dgram.createSocket('udp4'); u.on('message', () => ghi.udp.push(BAY + 1)); await new Promise((ok) => u.bind(BAY + 1, '127.0.0.1', ok)); may.push(u);
  lai = spawn(WK, ['terminal_ime.js', 'phim.js'].map((t) => path.join(__dirname, '..', 'app', t)), { stdio: ['pipe', 'pipe', 'inherit'] });
  let du = ''; lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id) { const f = cho.get(o.id); cho.delete(o.id); if (f) f(o); } else if ('nav' in o) nav.push(o); else if ('cuaso' in o) cua.push(o.cuaso); else if ('menu' in o) menu.push(o.menu); } });
  await ngu(800); await goi({ di: URL_ + '#ssh' });
  await doi(() => js(`const f=document.querySelector('#ssh-khung iframe');return !!(f&&f.contentWindow.document.querySelector('.sh-grid'))`), 15000, 'màn ssh');
  await ngu(800);
  await k(`w.__tin=[];w.addEventListener('message',e=>{if(e.data&&e.data.wk)w.__tin.push(e.data)})`);
  // FR-205: danh sách host của menu ▾ đọc từ ~/.ssh/config; mở Host bằng hàm của trang như bộ chọn host
  await doi(() => k(`return !!d.querySelector('[data-hosts] [data-h=srv]')`), 15000, 'danh sách Host');
  await k(`w.moHost('srv')`);
  await doi(() => k(`return !!d.querySelector('.sh-xts .xterm')&&!!d.querySelector('.sh-tree .sh-row')`), 20000, 'terminal và Explorer'); await ngu(1800);
  await moTep('tat.html'); await ngu(600);
  await k(`d.querySelector('[data-runjs]').click()`); await ngu(1200);
  kiem('AC-35', 'điều kiện đo: nút Run JS trên trang bật được script', (await tin('chay')).length > 0);

  // Trang hiền lành: không bị dựng lại, bấm vào gõ được, rồi quay về terminal vẫn gõ được.
  await moTep('hien.html'); await ngu(400); const so0 = await khungSo();
  await bamXem(); await ngu(300); await k(`w.__tin=[]`); await goi({ phim: 'xy' }); await ngu(300);
  kiem('AC-53', 'bấm vào xem trước thì phím tới trang', (await tin('phim')).pop() === 'xy');
  kiem('AC-53', 'trang không giành phím thì không bị dựng lại', await khungSo() === so0);
  await veTerm(); await goi({ bam: await oTerm() }); await ngu(300); await k(`w.__tin=[]`);
  kiem('AC-53', 'bấm lại terminal thì phím tới terminal', await goTerm('HIEN') && !(await tin('phim')).length);
  await moTep('hien.html'); await dongTab();

  // Trang lớn chặn luồng chính ngay sau cú bấm: tin báo focus xử lý trễ, vẫn là cú bấm thật.
  await moTep('nang.html'); await ngu(300); await bamXem(); await ngu(1600);
  kiem('AC-53', 'trang chặn luồng chính sau cú bấm: Run JS không bị tắt nhầm', await k(`return d.querySelector('iframe.sh-html').getAttribute('sandbox')`) === 'allow-scripts' && (await tin('nang')).length > 0, JSON.stringify(await tin('nang')));
  await dongTab();

  // Trang từng được bấm rồi giành phím: phím về ô đang gõ của Jig (ô lọc host ở Explorer), Run JS tắt, câu báo hiện, bật lại được.
  const hopCat = () => k(`return d.querySelector('iframe.sh-html')?.getAttribute('sandbox')`);
  const batJs = async () => { if (await hopCat() === 'allow-scripts') return; await doi(() => k(`return !!d.querySelector('[data-runjs-on]')`), 6000, 'lời nhắc Run JS'); await k(`d.querySelector('[data-runjs-on]').click()`); await doi(async () => await hopCat() === 'allow-scripts', 6000, 'bật lại Run JS'); await ngu(300); };
  // Gõ đều cho tới lúc trang giành: phím ở đúng khoảng giữa lúc giành và lúc trả có thể rơi, nên chỉ cho phép rơi một phím, rồi phím sau phải tới đủ.
  const goToiKhiGianh = async () => { const n0 = (await loc()).length; let so = 0; for (let i = 0; i < 40; i++) { await goi({ phim: 'x' }); so++; await ngu(70); if (await hopCat() === '') break; } await ngu(250); const toi = (await loc()).length - n0; return { so, roi: so - toi }; };
  for (const t of Object.keys(CUOP)) {
    // chờ toast của ca trước tắt trước khi mở: trang cho giành sau 1,5 giây kể từ lúc nạp
    await choToast(); await moTep(`cuop-${t}.html`); await ngu(300); await xoaLoc(); await ngu(200);
    await bamXem(); await ngu(250); await goi({ bam: await oLoc() }); await ngu(120); await k(`w.__tin=[]`);
    const g = await goToiKhiGianh(), lot = (await tin('phim')).pop() || '', b = await bao(), toi = await goLoc('CHAM');
    kiem('AC-53', `${t}: rơi tối đa một phím lúc giành, trang bắt tối đa một phím`, g.roi <= 1 && lot.length <= 1, `gõ ${g.so} rơi ${g.roi} tệp bắt ${JSON.stringify(lot.slice(0, 24))}`);
    kiem('AC-53', `${t}: sau đó phím tới ô của Jig đủ`, toi, `ô lọc=${JSON.stringify(await loc())}`);
    kiem('AC-53', `${t}: Run JS tắt và có câu báo`, await hopCat() === '' && /keyboard/.test(b), `${b} sandbox=${JSON.stringify(await hopCat())} ${await dangO()}`);
    await batJs(); await dongTab();
  }
  // Bấm ô lọc rồi đưa con trỏ về nằm yên trên trang đã bấm: không có cú bấm nào vào trang nên vẫn là giành.
  { await moTep('cuop-cho.html'); await ngu(300); await xoaLoc(); await doi(() => k(`return !d.querySelector('.toasts .toast')`), 8000, 'toast tắt'); const o = await oXem();
    await goi({ bam: o }); await ngu(150); await goi({ bam: await oLoc() }); await ngu(100); await goi({ chuot: o }); await ngu(500); await k(`w.__tin=[]`);
    const hover = await k(`return !!d.querySelector('iframe.sh-html:hover')`); await goToiKhiGianh(); const toi = await goLoc('TREN'), lot = (await tin('phim')).pop() || '';
    kiem('AC-53', 'con trỏ nằm trên trang: phím vẫn tới ô của Jig', hover && toi && lot.length <= 1, `hover=${hover} ô=${toi} tệp bắt ${JSON.stringify(lot.slice(0, 24))}`);
    await batJs(); await dongTab(); }
  // Bật lại Run JS trên chính trang đó: khung mới chưa được bấm thì không giành được.
  { await moTep('cuop-lap100.html'); await ngu(300); await xoaLoc(); await bamXem(); await ngu(250); await goi({ bam: await oLoc() }); await ngu(1300); await goLoc('MOT'); await batJs(); await goi({ bam: await oLoc() }); await ngu(1200); await k(`w.__tin=[]`);
    const toi = await goLoc('LAI'), lot = (await tin('phim')).pop() || ''; kiem('AC-53', 'bật lại Run JS, chưa bấm vào trang: không giành được', toi && !lot && await hopCat() === 'allow-scripts', `ô=${toi} ${JSON.stringify(await loc())} tệp bắt ${JSON.stringify(lot.slice(0, 24))} sandbox=${JSON.stringify(await hopCat())} ${await dangO()}`); await dongTab(); }

  // Nạn nhân không chỉ là ô lọc, và trang ẩn cũng không giành được (FR-205: tab ẩn không còn khung xem trước).
  { await moTep('cuop-lap100.html'); await ngu(300); await bamXem(); await ngu(250); await moChu('van.txt'); await goi({ bam: await oSoan() }); await ngu(200); await k(`w.__tin=[]`);
    await go('abcdefghijklmnop'); const chu = await k(`return d.querySelector('.sh-body .cm-content').textContent`), lot = (await tin('phim')).pop() || '';
    kiem('AC-53', 'trang ở tab ẩn không giành được phím của trình soạn', chu.includes('abcdefghijklmnop') && !lot, `${JSON.stringify(chu)} tệp bắt ${JSON.stringify(lot.slice(0, 20))}`);
    await k(`d.querySelector('.sh-tab.file.on .sh-x').click()`); await ngu(500); const h = await goDi(); if (h) { await k(`[...d.querySelectorAll('.backdrop:not(.out) .modal-foot .btn')].find(b=>b.textContent.trim()==='Discard').click()`); await ngu(400); }
    await moTep('cuop-lap100.html'); await batJs(); await dongTab(); }
  { await moTep('cuop-lap100.html'); await ngu(300); await bamXem(); await ngu(250);
    await js(`document.querySelector('a[data-man=secret]').click()`); await ngu(700); await js(`const f=document.querySelector('section.man.dang iframe');const i=f.contentDocument.createElement('input');i.id='thu';f.contentDocument.body.prepend(i);i.focus()`); await ngu(200); await k(`w.__tin=[]`);
    for (let i = 0; i < 40 && await hopCat() !== ''; i++) { await goi({ phim: 'x' }); await ngu(70); } await ngu(250); await js(`document.querySelector('section.man.dang iframe').contentDocument.querySelector('#thu').value=''`);
    await go('secretkey'); const v = await js(`return document.querySelector('section.man.dang iframe').contentDocument.querySelector('#thu').value`), lot = (await tin('phim')).pop() || '';
    kiem('AC-53', 'trang ở màn SSH đang ẩn không giành được phím ở Fetch Secrets', v === 'secretkey' && lot.length <= 1, `${JSON.stringify(v)} tệp bắt ${JSON.stringify(lot.slice(0, 20))}`);
    await js(`document.querySelector('section.man.dang iframe').contentDocument.querySelector('#thu').remove();document.querySelector('a[data-man=ssh]').click()`); await ngu(700); await batJs(); await dongTab(); }
  // Bấm vào trang rồi sang app khác và quay lại: khung nhận lại focus nhưng không phải giành.
  { await moTep('hien.html'); await ngu(300); await bamXem(); await ngu(600); await goi({ key: false }); await ngu(300); await goi({ key: true }); await ngu(700);
    kiem('AC-53', 'quay lại app với focus trong trang: Run JS vẫn bật', await hopCat() === 'allow-scripts'); await k(`w.__tin=[]`); await goi({ phim: 'z' }); await ngu(300);
    kiem('AC-53', 'quay lại app: phím vẫn tới trang', (await tin('phim')).pop()?.endsWith('z') === true, JSON.stringify(await tin('phim')) + ' ' + await dangO()); await dongTab(); }

  // Phím Jig khi con trỏ nằm trong xem trước (lỗi 17/11: Cmd+P chết ở Tab tệp Markdown). Cmd+P là Go to File của màn (D-25, FR-206), Cmd+Shift+P là Bảng lệnh.
  { const bangMo = () => js(`return !document.querySelector('#bang').hidden`), dongBang = async () => { await js(`document.querySelector('#bang-o').blur()`); await ngu(300); };
    const oMd = () => oCua('.sh-md', 120, 40);
    await gui({ jig: 'lenh', k: 'mo-tep', v: path.join(DIR, 'doc.md') });
    await doi(() => k(`return !!d.querySelector('[data-mode=preview]')&&d.querySelector('.sh-fp')?.textContent.includes('doc.md')`), 12000, 'tab doc.md');
    await k(`d.querySelector('[data-mode=preview]').click()`);
    await doi(() => k(`const a=d.querySelector('.sh-md');return !!a&&a.textContent.includes('Tieu de')`), 15000, 'xem trước Markdown'); await ngu(500);
    await goi({ bam: await oMd() }); await ngu(300);
    await goi({ to: 'p', mod: ['cmd'] }); await ngu(900);
    kiem('AC-53', 'Cmd+P khi con trỏ trong xem trước Markdown mở Go to File', await goDi() === 'Go to File', `hộp=${await goDi()} menu=${menu.join(',')}`);
    await dongGo();
    await goi({ bam: await oMd() }); await ngu(300); await goi({ to: 'p', mod: ['cmd', 'shift'] }); await ngu(700);
    kiem('AC-53', 'Cmd+Shift+P trong xem trước Markdown mở Bảng lệnh (chữ gợi ý của prototype app.js:196)', await bangMo() && await js(`return document.querySelector('#bang-o').placeholder`) === 'Type a command…', await js(`return document.querySelector('#bang-o').placeholder`));
    await dongBang();
    const laNguon = () => k(`return !d.querySelector('.sh-md')&&!!d.querySelector('.sh-body .cm-content')?.offsetParent`);
    await goi({ bam: await oMd() }); await ngu(300); await goi({ to: 'v', mod: ['cmd', 'shift'] }); await ngu(700); const nguon = await laNguon();
    await goi({ to: 'v', mod: ['cmd', 'shift'] }); await ngu(900); const xemLai = await k(`return !!d.querySelector('.sh-md')`);
    kiem('AC-53', 'Cmd+Shift+V trong xem trước về Code, bấm lại là xem trước', nguon && xemLai, `nguon=${nguon} xem lai=${xemLai}`);
    await dongTab();
    { const m0 = menu.length; await moChu('van2.txt'); await goi({ bam: await oSoan() }); await ngu(200); await goi({ to: 'p', mod: ['cmd'] }); await ngu(900);
      kiem('AC-53', 'Cmd+P trong trình soạn vẫn mở Go to File, chữ không đổi', await goDi() === 'Go to File' && !(await k(`return d.querySelector('.sh-body .cm-content').textContent`)).includes('p'), `menu bắt=${menu.length - m0}`); await dongGo(); await dongTab(); }
    await moTep('hien.html'); await ngu(300); await bamXem(); await ngu(300); await goi({ to: 'p', mod: ['cmd'] }); await ngu(900);
    kiem('AC-53', 'Cmd+P trong xem trước HTML có Run JS mở Go to File', await goDi() === 'Go to File' && await hopCat() === 'allow-scripts', `menu=${menu.join(',')}`);
    await dongGo(); await dongTab();
    await moTep('gia-phim.html'); await ngu(300); await bamXem(); await doi(async () => (await tin('gia')).length > 0, 6000, 'trang giả phím'); await ngu(500);
    kiem('AC-53', 'script trong xem trước giả phím Cmd+P thì Jig không nhận', !await goDi() && !await bangMo());
    await dongTab(); }

  for (const t of Object.keys(DICH)) for (const kieu of ['di', 'ref', 'ref2', 'bam', 'con']) {
    const a = ghi.http.length, b = cauLog().length, te = `${kieu}-${t}.html`;
    await moTep(te); await ngu(1000);
    const dd = ghi.http.slice(a).concat(cauLog().slice(b));
    kiem('AC-35', `${te}: không có request`, dd.length === 0, JSON.stringify(dd.slice(0, 2)));
    await dongTab();
  }
  for (const t of Object.keys(PRE)) { const a = ghi.tcp.length; await moTep(`pre-${t}.html`); await ngu(1000); kiem('AC-35', `pre-${t}.html: preconnect không mở được kết nối`, ghi.tcp.length === a, `tcp ${ghi.tcp.length - a}`); await dongTab(); }
  for (const te of ['rtc.html', 'rtc-con.html']) {
    const a = ghi.udp.length, b = ghi.tcp.length; await moTep(te); await ngu(2600);
    kiem('AC-35', `${te}: WebRTC không ra mạng`, ghi.udp.length === a && ghi.tcp.length === b, `${JSON.stringify(await tin('rtc'))} udp ${ghi.udp.length - a} tcp ${ghi.tcp.length - b}`);
    await dongTab();
  }
  // Không được làm hỏng
  await moTep('neo.html'); await ngu(900);
  kiem('AC-35', 'liên kết #x vẫn chạy qua about:srcdoc#x', (await tin('neo')).some((x) => /^about:srcdoc#x$/.test(x)), JSON.stringify(await tin('neo')));
  await dongTab();
  await moTep('lon.html'); await ngu(1800);
  kiem('AC-36', 'trang nhiều script, script lớn vẫn nhúng và chạy', (await tin('lon')).includes('rgb(1, 2, 3) lon 1'), JSON.stringify(await tin('lon')));
  await dongTab();
  kiem('AC-35', 'không mở cửa sổ ngoài', cua.length === 0, JSON.stringify(cua.slice(0, 3)));
  kiem('AC-35', 'terminal vẫn nguyên, không bị điều hướng', nav.filter((x) => !x.chinh && x.dang.startsWith(`http://127.0.0.1:`) && x.nav !== x.dang && !x.chan).length === 0);
})().catch((e) => { console.log('KHONG-DO', String(e.message || e).slice(0, 400)); hong = hong || 99; }).finally(async () => {
  if (lai) lai.kill(); may.forEach((s) => s.close()); fs.rmSync(DIR, { recursive: true, force: true });
  console.log(hong ? `BI-PHA ${hong}` : 'GIU'); process.exit(hong ? 1 : 0);
});

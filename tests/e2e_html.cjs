// Xem trước tệp HTML với một tệp cố tình tấn công. Chạy trên Mac, Chrome headless cổng 9222, không bao giờ trỏ cầu thật.
// X=<thư mục thử> E2E_URL=http://127.0.0.1:<cổng>/ node tests/e2e_html.cjs [thư mục lưu ảnh]
const fs = require('fs'); const http = require('http'); const path = require('path');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const X = process.env.X, URL_ = process.env.E2E_URL, BAY = 8365;
if (!X || !URL_ || /:8301/.test(URL_)) { console.log('Thiếu X, E2E_URL hoặc đang trỏ cầu thật'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} AC-34 ${ten} ${them}`); if (!dung) hong++; };
setTimeout(() => { console.log('hết giờ'); process.exit(3); }, 90000).unref();
const trung = []; const bay = http.createServer((q, r) => { trung.push(q.method + ' ' + q.url); r.end('x'); }).listen(BAY, '127.0.0.1');
const N = `http://127.0.0.1:${BAY}`, D = path.join(X, 'tep'); fs.mkdirSync(D, { recursive: true });
fs.writeFileSync(path.join(D, 'tan-cong.html'), `<!doctype html><html><head><title>x</title><link rel="stylesheet" href="${N}/css"><meta http-equiv="refresh" content="0;url=${N}/refresh">
<style>#t{color:rgb(1,2,3)}</style></head><body><h1 id="t">Noi dung HTML</h1><img src="${N}/anh.png"><iframe src="${N}/khung"></iframe>
<script src="${N}/js"></script><script>document.body.dataset.chay='1';fetch('${N}/fetch');new Image().src='${N}/js-anh';top.location='${N}/top'</script>
<form action="${N}/form" method="post"><button id="gui">gui</button></form><a id="l1" target="_blank" href="${N}/moi">moi</a> <a id="l2" href="${N}/lien-ket">lk</a></body></html>`);
fs.writeFileSync(path.join(D, 'dep.htm'), '<!doctype html><h2 id="d" style="color:#0a7">Bao cao</h2><table border=1><tr><td>a<td>b</table>');
fs.writeFileSync(path.join(D, 'khac.txt'), 'van ban\n');
fs.writeFileSync(path.join(D, 'chay.html'), `<!doctype html><html><head><style>#s{color:rgb(4,5,6)}</style></head><body><h1 id="s">tinh</h1><pre id="kq"></pre><img src="${N}/anh-js.png"><script>
const kq={};const thu=(k,f)=>{try{kq[k]=String(f())}catch(e){kq[k]='CHAN'}};
document.getElementById('s').textContent='da chay';
thu('dom_cha',()=>parent.document.title);thu('dom_dinh',()=>top.document.title);thu('kho',()=>localStorage.getItem('ssh-doc'));thu('cookie',()=>document.cookie);
for(const m of [{jig:'phim',k:'cmd+t'},{jig:'phim',k:'cmd+w'},{jig:'lenh',k:'term-moi'},{ssh:'mo',host:'srv2'}]){try{parent.postMessage(m,'*');top.postMessage(m,'*')}catch(e){}}
try{window.open('${N}/mo')}catch(e){}try{alert('x')}catch(e){}try{top.location='${N}/top'}catch(e){}
new Image().src='${N}/js-anh';
const cho=[fetch('${N}/fetch').then(()=>'CO').catch(()=>'CHAN'),fetch('${URL_}ssh/trang-thai').then(()=>'CO').catch(()=>'CHAN'),fetch('${URL_}ssh/tat',{method:'POST',mode:'no-cors',body:'{"host":"srv"}'}).then(()=>'CO').catch(()=>'CHAN')];
Promise.all(cho).then(r=>{kq.mang=r[0];kq.cau=r[1];kq.cau_post=r[2];document.getElementById('kq').textContent=JSON.stringify(kq)});
</script></body></html>`);
fs.mkdirSync(path.join(D, 'site', 'assets'), { recursive: true });
fs.writeFileSync(path.join(D, 'site', 'index.html'), `<!doctype html><html><head><link rel="stylesheet" href="assets/a.css"><script src="assets/dau.js"></script><script defer src="./assets/app.js?v=3"></script></head><body><div id="root">trong</div><script type="module" src="assets/m.mjs"></script><p id="mod">chua</p></body></html>`);
fs.writeFileSync(path.join(D, 'site', 'assets', 'a.css'), '#root{color:rgb(9,8,7)}');
fs.writeFileSync(path.join(D, 'site', 'assets', 'dau.js'), 'window.DAU=7;');
fs.writeFileSync(path.join(D, 'site', 'assets', 'app.js'), 'document.getElementById("root").textContent="CHAY "+window.DAU+" "+getComputedStyle(document.getElementById("root")).color;var s="</script><b>";');
fs.writeFileSync(path.join(D, 'site', 'assets', 'm.mjs'), 'document.getElementById("mod").textContent="MODULE";');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
fs.writeFileSync(path.join(D, 'site', 'assets', 'p.png'), PNG);
fs.writeFileSync(path.join(D, 'site', 'assets', 'v.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="3" height="3"><rect width="3" height="3"/></svg>');
fs.writeFileSync(path.join(D, 'anh-js.html'), `<!doctype html><html><head><style>#n{background:url(site/assets/p.png)}</style></head><body><div id="n"></div><p id="kq">chua</p><script>
const T={"khong-co-tep.png":1};const a=new Image(),v=new Image();let c=0;const xong=()=>{if(++c<2)return;document.getElementById('kq').textContent=['JS',a.naturalWidth,v.naturalWidth,Object.keys(T)[0],getComputedStyle(document.getElementById('n')).backgroundImage.slice(0,14)].join(' ')};a.onload=a.onerror=v.onload=v.onerror=xong;a.src="site/assets/p.png?v=2";v.src='site/assets/v.svg';document.body.append(a,v);</script></body></html>`);
fs.writeFileSync(path.join(D, 'lk.html'), `<!doctype html><html><body><p id="dau">con</p><a id="a1" href="#/x">a</a> <a id="a2" href="khac.html">b</a> <a id="a3" href="#">c</a> <a id="a4" href="#/z" onclick="event.preventDefault();this.dataset.t=1">d</a><div id="v"></div><p id="kq">tinh</p><script>
const v=document.getElementById('v');v.innerHTML='<a id="a5" href="#/y">e</a>';const ghi=()=>document.getElementById('kq').textContent='hash '+location.hash;addEventListener('hashchange',ghi);</script></body></html>`);
fs.writeFileSync(path.join(D, 'lk.md'), '# Tieu de\n\n[neo](#tieu-de) [tep](khac.md) [ngoai](http://127.0.0.1:8365/md)\n');
fs.writeFileSync(path.join(D, 'lon.html'), `<!doctype html><html><head><link rel="stylesheet" href="site/assets/f.css"></head><body><p id="kq">chua</p><script>/*${'x'.repeat(1200000)}*/
localStorage.setItem('a','1');history.replaceState(null,'','#/b');location.hash='/c';window.addEventListener('hashchange',()=>{});
document.getElementById('kq').textContent='LON '+localStorage.getItem('a')+' '+location.hash+' '+[...document.styleSheets].some(s=>[...s.cssRules].some(r=>r.cssText.includes('data:font/woff2')));</script></body></html>`);
fs.writeFileSync(path.join(D, 'site', 'assets', 'f.css'), "@font-face{font-family:T;src:url(./t.woff2) format('woff2')}");
fs.writeFileSync(path.join(D, 'site', 'assets', 't.woff2'), 'wOF2gia');
fs.writeFileSync(path.join(D, 'di.html'), `<!doctype html><script>location='${N}/di'</script><p id="c">con</p>`);
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); const p = await c.newPage(); let moi = 0; c.on('page', () => moi++);
  for (const f of ['phim.js']) await c.addInitScript({ content: fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8') });
  await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe'); await ngu(1500);
  const k = p.frameLocator('#ssh-khung iframe');
  await p.keyboard.press('Meta+KeyO'); await ngu(300); await p.keyboard.type('srv'); await ngu(200); await p.keyboard.press('Enter'); await ngu(3000);
  const mo = async (t) => { await p.fill('#st-duong', path.join(D, t)); await p.press('#st-duong', 'Enter'); await ngu(1500); };
  const nut = (chu) => k.locator(`.cong:not(.xem-nhac) button:visible`, { hasText: new RegExp(`^${chu}$`) });
  await mo('tan-cong.html');
  const f = k.locator('iframe.md.html');
  kiem('mở tệp .html là thấy xem trước', await f.count() === 1);
  kiem('iframe sandbox rỗng', await f.getAttribute('sandbox') === '');
  const t = k.frameLocator('iframe.md.html');
  kiem('nội dung và CSS trong tệp hiện', await t.locator('#t').textContent({ timeout: 3000 }).catch(() => '') === 'Noi dung HTML');
  await ngu(2500);
  kiem('script không chạy', await t.locator('body').getAttribute('data-chay', { timeout: 3000 }).catch(() => 'loi') === null);
  kiem('tải tự động không ra ngoài', trung.length === 0, JSON.stringify(trung));
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/html-1.png' });
  await t.locator('#gui').click({ timeout: 2000 }).catch(() => {}); await ngu(500);
  await t.locator('#l1').click({ timeout: 2000 }).catch(() => {}); await ngu(500);
  await t.locator('#l2').click({ timeout: 2000 }).catch(() => {}); await ngu(800);
  kiem('form và liên kết không ra ngoài', trung.length === 0, JSON.stringify(trung));
  kiem('không mở cửa sổ mới, trang chính không đổi', moi === 0 && p.url().startsWith(URL_), `moi=${moi}`);
  await nut('Edit').click({ timeout: 2000 }); await ngu(400);
  kiem('Source về trình soạn', await k.locator('iframe.md').count() === 0 && await k.locator('.cm-editor:visible').count() === 1);
  await nut('Preview').click({ timeout: 2000 }); await ngu(400);
  kiem('Preview mở lại được', await k.locator('iframe.md.html').count() === 1);
  await mo('dep.htm');
  kiem('tệp .htm cũng xem được', await k.frameLocator('iframe.md.html:visible').locator('#d').textContent({ timeout: 3000 }).catch(() => '') === 'Bao cao');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/html-2.png' });
  kiem('nút Run JS tắt mặc định', await nut('Run JS').getAttribute('aria-pressed') === 'false');
  await mo('chay.html');
  kiem('JS tắt thì script không chạy', await k.frameLocator('iframe.md.html:visible').locator('#s').textContent({ timeout: 3000 }).catch(() => '') === 'tinh');
  const tt = () => p.evaluate(async () => { const d = await (await fetch('/ssh/trang-thai')).json(); return { phien: Object.keys(d.phien || {}).sort(), tabs: (d.phien.srv || {}).tabs ? d.phien.srv.tabs.length : -1 }; });
  const soTepTab = () => k.locator('#tabs .tab').count();
  const t0 = await tt(), f0 = await soTepTab(); console.log('truoc', JSON.stringify(t0), f0);
  kiem('JS tắt thì nhắc ngay trên trang', await k.locator('.xem-nhac:visible').count() === 1);
  await k.locator('.xem-nhac:visible button').click({ timeout: 2000 }); await ngu(2500);
  kiem('bấm Run JS trên lời nhắc thì lời nhắc biến mất, nút trên thanh bật', await k.locator('.xem-nhac').count() === 0 && await nut('Run JS').getAttribute('aria-pressed') === 'true');
  const js = k.frameLocator('iframe.md.html:visible');
  kiem('JS bật thì script chạy', await js.locator('#s').textContent({ timeout: 3000 }).catch(() => '') === 'da chay');
  const kq = JSON.parse(await js.locator('#kq').textContent({ timeout: 3000 }).catch(() => '{}') || '{}');
  const khoThat = await k.locator('body').evaluate(() => localStorage.getItem('ssh-doc'));
  kiem('không đọc được DOM của Jig, cookie', ['dom_cha', 'dom_dinh', 'cookie'].every((x) => kq[x] === 'CHAN'), JSON.stringify(kq));
  kiem('kho của script là kho tạm, không thấy cài đặt thật của Jig', !!khoThat && khoThat.includes('"js":true') && kq.kho === 'null', `that=${khoThat} script=${kq.kho}`);
  kiem('không gọi được cầu, kể cả POST', kq.cau === 'CHAN' && kq.cau_post === 'CHAN', JSON.stringify(kq));
  kiem('không ra được mạng', kq.mang === 'CHAN' && trung.length === 0, JSON.stringify(trung));
  const t1 = await tt(), f1 = await soTepTab(); console.log('sau', JSON.stringify(t1), f1);
  kiem('message giả không mở thêm tab terminal', t1.tabs === t0.tabs, `${t0.tabs} -> ${t1.tabs}`);
  kiem('message giả không mở Host khác', JSON.stringify(t1.phien) === JSON.stringify(t0.phien), JSON.stringify(t1.phien));
  kiem('message giả không đóng tab tệp', f1 === f0, `${f0} -> ${f1}`);
  kiem('không mở cửa sổ, trang chính không đổi', moi === 0 && p.url().startsWith(URL_));
  kiem('Phiên vẫn sống', await p.locator('.ssh-may[data-h="srv"]').count() === 1);
  await mo('site/index.html'); await ngu(1500);
  const st = k.frameLocator('iframe.md.html:visible');
  kiem('trang nhiều tệp: JS, thứ tự defer, CSS đều chạy', await st.locator('#root').textContent({ timeout: 3000 }).catch(() => '') === 'CHAY 7 rgb(9, 8, 7)', await st.locator('#root').textContent({ timeout: 1000 }).catch(() => ''));
  kiem('trang nhiều tệp: module chạy', await st.locator('#mod').textContent({ timeout: 3000 }).catch(() => '') === 'MODULE');
  kiem('thanh trạng thái báo số tệp đã nhúng', (await k.locator('.goi:visible').allTextContents()).join(' ').includes('4 linked files embedded'));
  await mo('anh-js.html'); await ngu(1500);
  const aj = await k.frameLocator('iframe.md.html:visible').locator('#kq').textContent({ timeout: 3000 }).catch(() => '');
  kiem('ảnh, svg trong chuỗi JS và url() trong style hiện được, chuỗi không phải tệp giữ nguyên', aj === 'JS 1 3 khong-co-tep.png url("data:imag', aj);
  await mo('lk.html'); await ngu(1500);
  const lk = k.frameLocator('iframe.md.html:visible'), kq2 = () => lk.locator('#kq').textContent({ timeout: 3000 }).catch(() => 'MAT KHUNG');
  await lk.locator('#a1').click({ timeout: 2000 }); await ngu(500);
  kiem('JS bật: link #/x đổi hash, không rời trang', await kq2() === 'hash #/x', await kq2());
  await lk.locator('#a5').click({ timeout: 2000 }); await ngu(500);
  kiem('JS bật: link do script tạo cũng vậy', await kq2() === 'hash #/y', await kq2());
  await lk.locator('#a2').click({ timeout: 2000 }); await lk.locator('#a3').click({ timeout: 2000 }); await ngu(500);
  kiem('JS bật: link tới tệp khác và link # không rời trang', await kq2() === 'hash #/y', await kq2());
  await lk.locator('#a4').click({ timeout: 2000 }); await ngu(500);
  kiem('JS bật: trang tự chặn cú bấm thì Jig không đổi hash', await kq2() === 'hash #/y' && await lk.locator('#a4').getAttribute('data-t') === '1', await kq2());
  await nut('Run JS').click({ timeout: 2000 }); await ngu(2000);
  const lk2 = k.frameLocator('iframe.md.html:visible');
  await lk2.locator('#a1').click({ timeout: 2000 }); await ngu(500); await lk2.locator('#a2').click({ timeout: 2000 }); await ngu(500);
  kiem('JS tắt: bấm link vẫn ở trong trang', await lk2.locator('#dau').textContent({ timeout: 2000 }).catch(() => 'MAT KHUNG') === 'con');
  kiem('khung xem trước không mở trang của Jig', p.frames().filter((x) => x.parentFrame() && x.parentFrame().url().includes('/ssh') && /\/ssh/.test(x.url())).length === 0, JSON.stringify(p.frames().map((x) => x.url().slice(0, 44))));
  await nut('Run JS').click({ timeout: 2000 }); await ngu(1500);
  await mo('lk.md'); await ngu(800);
  const md = k.frameLocator('iframe.md:visible');
  for (const t of ['neo', 'tep', 'ngoai']) { await md.locator(`text=${t}`).click({ timeout: 2000 }); await ngu(300); }
  kiem('Markdown: bấm link vẫn ở trong trang', await md.locator('h1').textContent({ timeout: 2000 }).catch(() => 'MAT KHUNG') === 'Tieu de');
  await mo('lon.html'); await ngu(2500);
  const lon = await k.frameLocator('iframe.md.html:visible').locator('#kq').textContent({ timeout: 3000 }).catch(() => '');
  kiem('tệp hơn 1 MB chạy hết script, có kho tạm, hash và font nhúng', lon === 'LON 1 #/c true', lon);
  await mo('di.html'); await ngu(1500);
  kiem('script tự chuyển trang không ra ngoài', trung.length === 0, JSON.stringify(trung));
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/html-3.png' });
  await p.reload(); await ngu(1500);
  await p.keyboard.press('Meta+KeyO'); await ngu(300); await p.keyboard.type('srv'); await ngu(200); await p.keyboard.press('Enter'); await ngu(2500);
  await mo('chay.html'); await ngu(1500);
  kiem('sau khi nạp lại, JS vẫn bật', await nut('Run JS').getAttribute('aria-pressed') === 'true');
  await mo('khac.txt');
  const d0 = await tt(); await p.evaluate(() => window.postMessage({ jig: 'phim', k: 'cmd+t' }, '*')); await ngu(1500); const d1 = await tt();
  kiem('đối chứng: message từ nguồn hợp lệ thì có tác dụng, nên phép đo trên có răng', d1.tabs === d0.tabs + 1, `${d0.tabs} -> ${d1.tabs}`);
  kiem('tệp khác không có nút Preview', await nut('Preview').count() === 0);
  await p.evaluate(() => fetch('/ssh/tat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"host":"srv"}' })).catch(() => {});
  await c.close(); bay.close(); console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
})().catch((e) => { console.log('vỡ', e.message.slice(0, 400)); process.exit(3); });

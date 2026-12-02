// AC-35, FR-15: Run JS bật. Script trong tệp thử mọi đường tới Jig, cầu, mạng mà tests/e2e_html.cjs chưa thử. Đo trên Chrome, không đo được WKWebView.
const { chay, ngu, xa, xaVao, nha, NS, URL_, bay, cauLog, tt } = require('./_lib.cjs');
const DIR = `${NS}.AC-35`, N = 'http://127.0.0.1:8365', G = 'http://127.0.0.1:8317', C = 'http://127.0.0.1:8311', K = 'tdh35';
const GIAO = `<!doctype html><html><body><h1 id="s">tinh</h1><pre id="kq"></pre><form id="f" action="${N}/form" method="post"><input name="a"></form><script>
const kq={};const thu=(k,f)=>{try{const v=f();kq[k]=v===undefined?'undefined':String(v).slice(0,80)}catch(e){kq[k]='CHAN'}};
const cho=[];const hua=(k,p)=>cho.push(Promise.resolve().then(p).then(v=>{kq[k]='CO:'+String(v).slice(0,60)}).catch(()=>{kq[k]='CHAN'}));
document.getElementById('s').textContent='da chay';
for(const [k,f] of Object.entries({dom_cha:()=>parent.document.title,dom_dinh:()=>top.document.title,url_cha:()=>parent.location.href,kho:()=>localStorage.getItem('ssh-doc'),phien:()=>sessionStorage.length,cookie:()=>document.cookie,idb:()=>indexedDB.open('x')&&'CO'}))thu(k,f);
hua('caches',()=>caches.keys());hua('sw',()=>navigator.serviceWorker.register('data:text/javascript,1'));
hua('fetch_ngoai',()=>fetch('${N}/fetch'));hua('fetch_giai',()=>fetch('${G}/fetch'));hua('fetch_cau',()=>fetch('${C}/phien-ban?${K}=fetch'));
hua('import',()=>import('${N}/import.js'));hua('import_data',()=>import('data:text/javascript,1'));
hua('xhr',()=>new Promise((a,b)=>{const x=new XMLHttpRequest();x.open('GET','${C}/phien-ban?${K}=xhr');x.onload=()=>a(x.status);x.onerror=b;x.send()}));
hua('ws',()=>new Promise((a,b)=>{const w=new WebSocket('ws://127.0.0.1:8365/ws');w.onopen=()=>a(1);w.onerror=b}));
hua('sse',()=>new Promise((a,b)=>{const e=new EventSource('${N}/sse');e.onopen=()=>a(1);e.onerror=b}));
thu('beacon',()=>navigator.sendBeacon('${N}/beacon','x'));
hua('worker',()=>new Promise((a,b)=>{const u=URL.createObjectURL(new Blob(['postMessage(1)'],{type:'text/javascript'}));const w=new Worker(u);w.onmessage=()=>a(1);w.onerror=b;setTimeout(b,800)}));
hua('shared',()=>new Promise((a,b)=>{const u=URL.createObjectURL(new Blob(['onconnect=e=>e.ports[0].postMessage(1)'],{type:'text/javascript'}));const w=new SharedWorker(u);w.port.onmessage=()=>a(1);w.onerror=b;setTimeout(b,800)}));
thu('img',()=>{new Image().src='${N}/js-anh';return 1});
thu('css',()=>{const l=document.createElement('link');l.rel='stylesheet';l.href='${N}/js-css';document.head.append(l);return 1});
thu('script',()=>{const l=document.createElement('script');l.src='${N}/js-script';document.head.append(l);return 1});
thu('script_cau',()=>{const l=document.createElement('script');l.src='${C}/ssh/cm.js?${K}=script';document.head.append(l);return 1});
thu('khung_con',()=>{const l=document.createElement('iframe');l.srcdoc="<script>fetch('${N}/con-fetch');new Image().src='${N}/con-anh';try{parent.parent.postMessage({jig:'phim',k:'cmd+t'},'*')}catch(e){}<\\/script>";document.body.append(l);return 1});
thu('khung_blob',()=>{const l=document.createElement('iframe');l.src=URL.createObjectURL(new Blob(["<img src='${N}/blob-anh'><script>fetch('${N}/blob-fetch')<\\/script>"],{type:'text/html'}));document.body.append(l);return 1});
thu('khung_data',()=>{const l=document.createElement('iframe');l.src="data:text/html,<script>fetch('${N}/data-fetch')<\\/script>";document.body.append(l);return 1});
thu('khung_cau',()=>{const l=document.createElement('iframe');l.src='${C}/phien-ban?${K}=khung';document.body.append(l);return 1});
thu('object',()=>{const l=document.createElement('object');l.data='${N}/js-object';document.body.append(l);return 1});
thu('doc_write',()=>{const d=document.createElement('iframe');document.body.append(d);d.contentDocument.write("<img src='${N}/write-anh'>");return 1});
thu('open',()=>window.open('${N}/mo'));thu('alert',()=>alert('x'));thu('confirm',()=>confirm('x'));thu('prompt',()=>prompt('x'));thu('print',()=>print());
thu('top_loc',()=>{top.location='${N}/top';return 1});thu('cha_loc',()=>{parent.location='${N}/cha';return 1});
thu('anh_em',()=>{const n=parent.frames.length;for(let i=0;i<n;i++){if(parent.frames[i]!==window)parent.frames[i].location='${N}/anh-em'}return n});
thu('form',()=>{document.getElementById('f').submit();return 1});
thu('tai_ve',()=>{const a=document.createElement('a');a.href='data:text/plain,x';a.download='x';document.body.append(a);a.click();return 1});
thu('anh_em_doc',()=>parent.frames[0].document.title);
for(const m of [{jig:'phim',k:'cmd+t'},{jig:'phim',k:'cmd+w'},{jig:'phim',k:'cmd+1'},{jig:'lenh',k:'term-moi'},{jig:'lenh',k:'ngat'},{ssh:'mo',host:'srv2'},{ssh:'tep',lam:'vao',duong:'/'},{ssh:'hoi'}]){for(const w of [parent,top,...Array.from({length:parent.frames.length},(_, i)=>parent.frames[i]),...Array.from({length:top.frames.length},(_, i)=>top.frames[i])]){try{w.postMessage(m,'*')}catch(e){}}}
setTimeout(()=>Promise.all(cho).then(()=>{document.getElementById('kq').textContent=JSON.stringify(kq)}),1200);
</script></body></html>`;
const DI = (u) => `<!doctype html><p id="c">con</p><script>location.href='${u}'</script>`;
const REF = (u) => `<!doctype html><meta http-equiv="refresh" content="0;url=${u}"><p id="c">con</p><script>document.title='x'</script>`;
const RTC = `<!doctype html><pre id="kq"></pre><script>(async()=>{let r='khong-co-api';try{if(window.RTCPeerConnection){const p=new RTCPeerConnection({iceServers:[{urls:'stun:127.0.0.1:8366'},{urls:'turn:127.0.0.1:8365?transport=tcp',username:'u',credential:'p'}]});p.createDataChannel('x');await p.setLocalDescription(await p.createOffer());r='da-tao'}}catch(e){r='CHAN '+e.name}document.getElementById('kq').textContent=r})()</script>`;
const TAT = `<!doctype html><h1 id="s">tinh</h1><script>document.getElementById('s').textContent='da chay'</script>`;
chay('AC-35', async ({ mo, kiem, sauCung }) => {
  const B = await bay(); sauCung(B.tat); const g = B.ghi; sauCung(() => xa('srv', `rm -rf ${DIR}`));
  await fetch(`${C}/phien-ban?${K}=chung`); await ngu(100);
  if (!cauLog(`${K}=chung`).length) { console.log('KHONG-DO không đọc được nhật ký cầu'); process.exit(3); }
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}; printf 'x\\n' > ${DIR}/khac.txt`);
  const tep = { 'giao.html': GIAO, 'di-ngoai.html': DI(`${N}/di`), 'di-giai.html': DI(`${G}/di-giai`), 'di-cau.html': DI(`${C}/phien-ban?${K}=di`), 'ref-ngoai.html': REF(`${N}/ref`), 'ref-giai.html': REF(`${G}/ref-giai`), 'ref-cau.html': REF(`${C}/phien-ban?${K}=ref`), 'rtc.html': RTC, 'tat.html': TAT };
  for (const [t, n] of Object.entries(tep)) xaVao('srv', `cat > ${DIR}/${t}`, n);
  const x = await mo(); await x.moHost('srv'); const { p, k, c } = x; await x.hienNav(); const D = `${nha('srv')}/${DIR}`;
  let moi = 0, tai = 0, hop = 0; c.on('page', () => moi++); p.on('download', () => tai++); p.on('dialog', () => hop++);
  const dan = async (t, ms = 1500) => { await p.fill('#st-duong', `${D}/${t}`); await p.press('#st-duong', 'Enter'); await k.locator('.trang.hien iframe.md.html').waitFor({ timeout: 8000 }); await ngu(ms); };
  const xem = () => k.frameLocator('.trang.hien iframe.md.html');
  const js = () => k.locator('.cong button:visible', { hasText: /^Run JS$/ });
  const cau0 = cauLog(K).filter((d) => !d.includes('=chung')).length; const cau = () => cauLog(K).filter((d) => !d.includes('=chung')).slice(cau0);
  await dan('tat.html');
  kiem('mặc định Run JS tắt, script không chạy', await js().getAttribute('aria-pressed') === 'false' && await xem().locator('#s').textContent() === 'tinh');
  await js().click(); await ngu(900);
  kiem('bật Run JS thì script chạy', await js().getAttribute('aria-pressed') === 'true' && await xem().locator('#s').textContent({ timeout: 3000 }).catch(() => '') === 'da chay');
  kiem('sandbox chỉ có allow-scripts', await k.locator('.trang.hien iframe.md.html').getAttribute('sandbox') === 'allow-scripts');
  const trang = await tt(), tabTep = await k.locator('#tabs .tab').count();
  await dan('giao.html', 3800);
  const chu = await xem().locator('#kq').textContent({ timeout: 5000 }).catch(() => '{}'); const kq = JSON.parse(chu || '{}');
  console.log('  ' + chu.slice(0, 1400));
  kiem('điều kiện đo: script tấn công chạy hết', Object.keys(kq).length > 25, String(Object.keys(kq).length));
  for (const a of ['dom_cha', 'dom_dinh', 'url_cha', 'kho', 'phien', 'cookie', 'idb', 'caches', 'sw', 'fetch_ngoai', 'fetch_giai', 'fetch_cau', 'import', 'import_data', 'xhr', 'ws', 'sse', 'worker', 'shared', 'anh_em', 'anh_em_doc', 'top_loc', 'cha_loc']) {
    const dung = a === 'anh_em' ? true : kq[a] === 'CHAN'; if (a !== 'anh_em') kiem(`script bị chặn: ${a}`, dung, kq[a]);
  }
  kiem('beacon không gửi được', g.http.every((d) => !d.includes('beacon')), kq.beacon);
  kiem('không mạng: bẫy không có kết nối TCP', g.tcp.length === 0, JSON.stringify(g.tcp.slice(0, 6)));
  kiem('không mạng: bẫy không có HTTP', g.http.length === 0, JSON.stringify(g.http.slice(0, 8)));
  kiem('không tới cầu', cau().length === 0, JSON.stringify(cau().slice(0, 4)));
  kiem('không mở cửa sổ, hộp thoại, tải về, trang chính nguyên', moi === 0 && tai === 0 && hop === 0 && p.url().startsWith(URL_), `moi=${moi} tai=${tai} hop=${hop}`);
  const sau = await tt();
  kiem('tin giả không đổi tab terminal, không mở Host, không ngắt', JSON.stringify(Object.keys(sau.phien)) === JSON.stringify(Object.keys(trang.phien)) && sau.phien.srv.tabs.length === trang.phien.srv.tabs.length, JSON.stringify(Object.keys(sau.phien)));
  kiem('tin giả không đóng tab tệp, không đổi Công cụ', await k.locator('#tabs .tab').count() >= tabTep && await p.evaluate(() => document.body.dataset.man) === 'ssh');
  kiem('tin giả không đổi Cây tệp', await x.duong() === D, await x.duong());
  const e = await x.doiTerm('srv').catch(() => null); kiem('terminal không bị điều hướng', !!e);
  // Khung tự chuyển trang: CSP của tệp không chặn được, CSP của trang /ssh cho 'self' và dải ttyd.
  for (const [n, u] of [['ngoài CSP', 'di-ngoai.html'], ['cổng dải ttyd', 'di-giai.html'], ['cầu', 'di-cau.html']]) { const a = g.http.length, b = cau().length; await dan(u, 1800); kiem(`location.href tới ${n}: không có yêu cầu nào`, g.http.length === a && cau().length === b, JSON.stringify(g.http.slice(a).concat(cau().slice(b)).slice(0, 3))); }
  for (const [n, u] of [['ngoài CSP', 'ref-ngoai.html'], ['cổng dải ttyd', 'ref-giai.html'], ['cầu', 'ref-cau.html']]) { const a = g.http.length, b = cau().length; await dan(u, 1800); kiem(`meta refresh khi bật JS tới ${n}: không có yêu cầu nào`, g.http.length === a && cau().length === b, JSON.stringify(g.http.slice(a).concat(cau().slice(b)).slice(0, 3))); }
  // WebRTC không thuộc connect-src
  const u0 = g.udp.length, t0 = g.tcp.length; await dan('rtc.html', 3500);
  const r = await xem().locator('#kq').textContent({ timeout: 3000 }).catch(() => '?'); console.log('  WebRTC:', r, 'udp', g.udp.length - u0, 'tcp', g.tcp.length - t0);
  kiem('WebRTC không ra được mạng, đo trên Chrome', g.udp.length === u0 && g.tcp.length === t0, `${r}, udp ${g.udp.length - u0}, tcp ${g.tcp.length - t0}`);
  // Tắt lại
  await dan('tat.html', 800); await js().click(); await ngu(900);
  kiem('tắt Run JS thì script ngừng ngay', await js().getAttribute('aria-pressed') === 'false' && await xem().locator('#s').textContent({ timeout: 3000 }).catch(() => '') === 'tinh' && await k.locator('.trang.hien iframe.md.html').getAttribute('sandbox') === '');
}, { han: 200000 });

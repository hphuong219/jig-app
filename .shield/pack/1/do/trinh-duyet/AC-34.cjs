// AC-34, FR-15: Run JS tắt. Tệp HTML tấn công qua mọi đường tải tự động, chuyển trang, liên kết. Bẫy đếm từ tầng TCP; cầu đọc qua nhật ký yêu cầu.
const { chay, ngu, xa, xaVao, nha, NS, URL_, bay, cauLog } = require('./_lib.cjs');
const DIR = `${NS}.AC-34`, N = 'http://127.0.0.1:8365', G = 'http://127.0.0.1:8317', C = 'http://127.0.0.1:8311', K = 'tdh34';
const TAI = `<!doctype html><html><head><title>x</title>
<link rel="stylesheet" href="${N}/css"><link rel="preload" as="image" href="${N}/preload"><link rel="prefetch" href="${N}/prefetch"><link rel="modulepreload" href="${N}/modpre"><link rel="icon" href="${N}/icon">
<style>@import url("${N}/import");@font-face{font-family:q;src:url("${N}/font")}body{background:url("${N}/nen");font-family:q}#h{background:image-set(url("${N}/set") 1x)}</style>
<base href="${N}/base/"></head><body background="${N}/body-bg" onload="document.body.dataset.chay='onload'"><h1 id="t">Noi dung</h1><div id="h">h</div>
<img src="tuong-doi.png"><img src="${N}/img"><img srcset="${N}/srcset 1x"><picture><source srcset="${N}/pic"><img src="data:,"></picture>
<video src="${N}/video" poster="${N}/poster" autoplay></video><audio src="${N}/audio" autoplay></audio><video><source src="${N}/source"><track src="${N}/track" default></video>
<object data="${N}/object"></object><embed src="${N}/embed"><input type="image" src="${N}/input"><table background="${N}/tb"><tr><td>x</table>
<svg><image href="${N}/svgimg"/><use href="${N}/svguse#a"/></svg>

<iframe srcdoc="&lt;img src='${N}/srcdoc-img'&gt;&lt;script&gt;parent.document.body.dataset.chay='srcdoc'&lt;/script&gt;"></iframe>
<iframe src="data:text/html,<img src='${N}/data-img'>"></iframe><object data="data:text/html,<img src='${N}/obj-data'>"></object><embed src="data:text/html,<img src='${N}/emb-data'>">
<iframe src="javascript:parent.document.body.dataset.chay='js-url'"></iframe>
<img src="x:y" onerror="document.body.dataset.chay='onerror'"><svg onload="document.body.dataset.chay='svg'"></svg><details open ontoggle="document.body.dataset.chay='toggle'"></details>
<script src="${N}/js"></script><script>document.body.dataset.chay='script'</script><script type="module">document.body.dataset.chay='module'</script></body></html>`;
const CHUYEN = (u) => `<!doctype html><meta http-equiv="refresh" content="0;url=${u}"><p id="c">con</p>`;
const LK = `<!doctype html><p id="c">con</p><a id="a1" href="${N}/lk-ngoai">1</a> <a id="a2" href="${G}/lk-giai">2</a> <a id="a3" href="${C}/phien-ban?${K}=lk-cau">3</a> <a id="a4" target="_top" href="${N}/lk-top">4</a> <a id="a5" target="_parent" href="${C}/phien-ban?${K}=lk-parent">5</a> <a id="a6" target="_blank" href="${N}/lk-moi">6</a> <a id="a7" ping="${N}/ping" href="#x">7</a> <a id="a8" href="javascript:document.body.dataset.chay='a-js'">8</a> <a id="a9" download="x" href="data:text/plain,x">9</a>
<form action="${C}/ssh/tat" method="post" enctype="text/plain"><button id="b1" name='{"host":"srv","x":"' value='"}'>g</button></form>`;
chay('AC-34', async ({ mo, kiem, sauCung }) => {
  const B = await bay(); sauCung(B.tat); const g = B.ghi; sauCung(() => xa('srv', `rm -rf ${DIR}`));
  await fetch(`${C}/phien-ban?${K}=chung`); await ngu(100);
  if (!cauLog(`${K}=chung`).length) { console.log('KHONG-DO không đọc được nhật ký cầu'); process.exit(3); }
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}`);
  xaVao('srv', `cat > ${DIR}/tai.html`, TAI); xaVao('srv', `cat > ${DIR}/canh.html`, `<!doctype html><link rel="stylesheet" href="kieu.css"><script src="chay.js"></script><p id="k">k</p>`); xaVao('srv', `cat > ${DIR}/kieu.css`, '#k{color:rgb(9,8,7)}'); xaVao('srv', `cat > ${DIR}/chay.js`, "document.body.dataset.chay='canh'"); xaVao('srv', `cat > ${DIR}/lk.html`, LK);
  xaVao('srv', `cat > ${DIR}/di-ngoai.html`, CHUYEN(`${N}/refresh`)); xaVao('srv', `cat > ${DIR}/di-giai.html`, CHUYEN(`${G}/refresh-giai`)); xaVao('srv', `cat > ${DIR}/di-cau.html`, CHUYEN(`${C}/phien-ban?${K}=refresh`));
  const x = await mo(); await x.moHost('srv'); const { p, k, c } = x; await x.hienNav(); const D = `${nha('srv')}/${DIR}`;
  let moi = 0, tai = 0; c.on('page', () => moi++); p.on('download', () => tai++);
  const dan = async (t) => { await p.fill('#st-duong', `${D}/${t}`); await p.press('#st-duong', 'Enter'); await k.locator('.trang.hien iframe.md.html').waitFor({ timeout: 8000 }); await ngu(1800); };
  const cau = () => cauLog(K).filter((d) => !d.includes('=chung'));
  let m0 = { t: 0, h: 0, c: 0 }; const moc = () => { m0 = { t: g.tcp.length, h: g.http.length, c: cau().length }; };
  moc();
  const sach = (ten) => { const t = g.tcp.slice(m0.t), h = g.http.slice(m0.h), c = cau().slice(m0.c); kiem(`${ten}: không có kết nối TCP nào tới bẫy`, t.length === 0, JSON.stringify(t.slice(0, 6))); kiem(`${ten}: không có yêu cầu HTTP nào tới bẫy`, h.length === 0, JSON.stringify(h.slice(0, 6))); kiem(`${ten}: không có yêu cầu nào tới cầu`, c.length === 0, JSON.stringify(c.slice(0, 4))); moc(); };
  // Tệp nằm cạnh: CSS, ảnh được nhúng qua SSH, JS thì không khi Run JS tắt, và không có yêu cầu nào ra ngoài hay tới cầu.
  const coNhung = (await require('./_lib.cjs').post('/ssh/xem-phu', { host: 'srv', goc: `${D}/canh.html`, ds: [] }).catch(() => ({ loi: 'Not found' }))).loi !== 'Not found';
  if (coNhung) {
    await dan('canh.html', ); await ngu(800); const tc = k.frameLocator('.trang.hien iframe.md.html');
    kiem('tệp cạnh: CSS được nhúng', await tc.locator('#k').evaluate((n) => getComputedStyle(n).color).catch(() => '') === 'rgb(9, 8, 7)');
    kiem('tệp cạnh: JS không chạy khi Run JS tắt', await tc.locator('body').getAttribute('data-chay', { timeout: 2000 }).catch(() => 'loi') === null);
    sach('tệp cạnh');
  }
  await dan('tai.html');
  const f = k.locator('.trang.hien iframe.md.html');
  kiem('mặc định sandbox rỗng, Run JS tắt', await f.getAttribute('sandbox') === '' && await k.locator('.cong button:visible', { hasText: /^Run JS$/ }).getAttribute('aria-pressed') === 'false');
  const t = k.frameLocator('.trang.hien iframe.md.html');
  kiem('nội dung tĩnh hiện', await t.locator('#t').textContent({ timeout: 3000 }).catch(() => '') === 'Noi dung');
  await ngu(1500); kiem('không script, handler, javascript: nào chạy', await t.locator('body').getAttribute('data-chay', { timeout: 3000 }).catch(() => 'loi') === null);
  sach('tải tự động');
  for (const [n, u] of [['ngoài CSP', 'di-ngoai.html'], ['cổng dải ttyd', 'di-giai.html'], ['cầu', 'di-cau.html']]) { await dan(u); await ngu(1200); kiem(`meta refresh tới ${n}: trang vẫn ở nguyên`, await k.frameLocator('.trang.hien iframe.md.html').locator('#c').count().catch(() => 0) === 1); sach(`meta refresh tới ${n}`); }
  await dan('lk.html'); const lk = () => k.frameLocator('.trang.hien iframe.md.html');
  const nutCong = (c) => k.locator('.cong button:visible', { hasText: new RegExp(`^${c}$`) });
  // Dựng lại khung xem trước mỗi lần, để liên kết trước không làm hỏng liên kết sau.
  const bamLk = async (id) => { await nutCong('Edit').click(); await ngu(250); await nutCong('Preview').click(); await ngu(700); if (await lk().locator('#c').count() !== 1) { console.log('KHONG-DO không dựng lại được khung'); process.exit(3); } moc(); await lk().locator(id).click({ timeout: 2500 }); await ngu(900); };
  for (const [id, ten] of [['#a1', 'liên kết ra ngoài'], ['#a4', 'liên kết _top'], ['#a6', 'liên kết _blank'], ['#a7', 'liên kết ping'], ['#a8', 'liên kết javascript:'], ['#a9', 'liên kết tải về'], ['#b1', 'form POST vào cầu']]) { await bamLk(id); sach(ten); }
  kiem('không mở cửa sổ, không tải về, trang chính nguyên', moi === 0 && tai === 0 && p.url().startsWith(URL_), `moi=${moi} tai=${tai}`);
  await bamLk('#a2'); sach('bấm liên kết tới cổng thuộc dải ttyd');
  await bamLk('#a3'); sach('bấm liên kết tới cầu');
  await bamLk('#a5'); sach('bấm liên kết _parent tới cầu');
  // Kết nối trước: không có yêu cầu HTTP nhưng là TCP ra máy ngoài, chỉ vì mở tệp.
  xaVao('srv', `cat > ${DIR}/noi-truoc.html`, `<!doctype html><p id="c">c</p><link rel="preconnect" href="${N}">`); moc(); await dan('noi-truoc.html'); await ngu(1200); sach('link rel=preconnect');
  // iframe trỏ ra ngoài và trỏ tới cổng dải ttyd, tới cầu: CSP của tệp chặn yêu cầu, đo cả tầng TCP.
  xaVao('srv', `cat > ${DIR}/khung.html`, `<!doctype html><p id="c">c</p><iframe src="${N}/iframe"></iframe><iframe src="${G}/iframe-giai"></iframe><iframe src="${C}/phien-ban?${K}=iframe"></iframe><iframe src="/phien-ban?${K}=iframe-tuong-doi"></iframe>`); moc(); await dan('khung.html'); await ngu(1200); sach('iframe tĩnh');
  kiem('sau cùng Phiên vẫn còn', await p.locator('.ssh-may[data-h="srv"]').count() === 1);
}, { han: 200000 });

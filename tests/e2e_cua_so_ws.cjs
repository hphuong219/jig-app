// FR-137 (AC-208) trên WKWebView thật: cầu giả, trang giả gửi đúng tin như hop-dong.md mục 10, lớp App thật của app/main.swift (tests/wk_cua_so_ws.swift).
// Chạy qua tests/e2e_cua_so_ws_mac.sh trên Mac. Không đụng cầu thật 8301.
const fs = require('fs'), path = require('path'), http = require('http');
const { spawn } = require('child_process');
const { WK, E2E_TAI: TAI } = process.env;
if (!WK || !TAI) { console.log('Thiếu WK hoặc E2E_TAI'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0, phep = 0;
const kiem = (ten, dung, them = '') => { phep++; if (!dung) hong++; console.log(`${dung ? 'ok  ' : 'HONG'} AC-208 ${ten} ${dung ? '' : typeof them === 'string' ? them : JSON.stringify(them)}`.trimEnd()); };

// ── Cầu giả ──
const daGoi = [], ping = {};
const TRANG = `<!doctype html><meta charset=utf-8><title>Jig</title><div id="ssh-khung"><iframe src="about:blank"></iframe></div><iframe id="khung"></iframe><input type=file id=tep><script>
window.__nho=[];window.__den=[];window.__phim=[];window.__argo=[];window.__gianh=[];window.__lan=Math.random();window.__do='';window.__cl=0;
window.baoNho=t=>__nho.push(t);window.denTu=t=>__den.push(t);window.soChuaLuu=()=>__cl;window.jigCuaSoDo=()=>{if(__do==='nem')throw Error('x');return __do};window.jigArgoBao=t=>__argo.push(t);
window.__hoi=[];window.__hoiKq='ok';window.hoiClaude=async t=>{__hoi.push(t);if(__hoiKq==='nem')throw Error('x');if(__hoiKq==='cho')await new Promise(r=>window.__hoiTra=r);return __hoiKq};
document.querySelector('#ssh-khung iframe').contentWindow.jigGianh=t=>__gianh.push(t);
addEventListener('message',e=>{if(e.data&&e.data.jig==='phim')__phim.push(e.data.k)});
setInterval(()=>fetch('/ping'+location.search).catch(()=>{}),200);
window.gui=(h,m)=>webkit.messageHandlers[h].postMessage(m);
</script>`;
const may = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); daGoi.push(q.method + ' ' + q.url);
  const tra = (t, loai = 'application/json', them = {}) => { r.writeHead(200, { 'Content-Type': loai, 'Cache-Control': 'no-store', ...them }); r.end(typeof t === 'string' ? t : JSON.stringify(t)); };
  if (u.pathname === '/ping') { const k = u.searchParams.get('ws') ?? 'chinh'; ping[k] = (ping[k] || 0) + 1; return tra({}); }
  if (u.pathname === '/phien-ban') return tra({ ban: 'cfm-devops' });
  if (u.pathname === '/ssh/trang-thai') return tra({ phien: {} });
  if (u.pathname === '/lich-su') return tra([]);
  if (u.pathname === '/argo/trang-thai') return tra({});  // thiếu url: app báo lỗi thẳng vào khung đã bấm
  if (u.pathname === '/cai-dat/ma/dat-lai') return tra({ loi: 'GIA loi dat lai' });
  if (u.pathname === '/ma/touch-id') return tra({ ok: true, nho: true });
  if (u.pathname === '/tai') return tra('noi dung', 'application/octet-stream', { 'Content-Disposition': 'attachment; filename="tep-thu.txt"' });
  if (u.pathname === '/tai-hong') { r.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': '1000', 'Content-Disposition': 'attachment; filename="hong.bin"' }); r.write('ab'); return setTimeout(() => r.destroy(), 200); }
  if (q.method === 'POST') return tra({ ok: true });
  if (u.pathname === '/') return tra(TRANG, 'text/html');
  tra(`<!doctype html><meta charset=utf-8><body>con<script>window.gui=(h,m)=>webkit.messageHandlers[h].postMessage(m);window.__daNap=1</script>`, 'text/html');
});
// Nguồn lạ: cổng khác trên loopback.
const la = http.createServer((q, r) => { daGoi.push('LA ' + q.url); r.writeHead(200, { 'Content-Type': 'text/html', 'Access-Control-Allow-Origin': '*', ...(q.url === '/tai' ? { 'Content-Disposition': 'attachment; filename="la.txt"' } : {}) }); r.end(`<script>
try{webkit.messageHandlers.cuaSoWs.postMessage({ma:'badbad00',ten:'la'});webkit.messageHandlers.baoMac.postMessage({t:'LA',b:''});webkit.messageHandlers.soDock.postMessage('66')}catch(e){}</script>`); });

let lai, so = 0, GOC = '', LA = ''; const cho = new Map(), nhat = [];
const goi = (lam, o = {}, han = 8000) => new Promise((ok, sai) => { const id = ++so, h = setTimeout(() => { cho.delete(id); sai(new Error('lái không trả lời ' + lam)); }, han); cho.set(id, (m) => { clearTimeout(h); m.loi ? sai(new Error(m.loi)) : ok(m.kq); }); lai.stdin.write(JSON.stringify({ id, lam, ...o }) + '\n'); });
const js = (w, c) => goi('js', { w, js: c }), v = (w, bt) => js(w, `return (${bt})`);
const gui = (w, h, m) => js(w, `gui(${JSON.stringify(h)},${JSON.stringify(m)});return 1`);
const ds = () => goi('ds'), mas = async () => (await ds()).ds.map((c) => c.ma);
const doi = async (f, han = 5000) => { const t = Date.now(); for (;;) { const x = await Promise.resolve().then(f).catch(() => null); if (x) return x; if (Date.now() - t > han) return null; await ngu(60); } };
const nhatTu = (i, khoa) => nhat.slice(i).filter((o) => khoa in o);
const A = 'aaaa1111', B = 'bbbb2222', C = 'cccc3333', E = 'dddd4444', F = 'eeee5555';
const san = (w) => doi(() => v(w, '!!window.gui&&document.readyState==="complete"'));
const mo = async (ma, ten, tu = '') => { await gui(tu, 'cuaSoWs', { ma, ten }); await doi(async () => (await mas()).includes(ma)); return san(ma || 'all'); };
const dong = async (w) => { await goi('dong', { w }).catch(() => 0); return doi(async () => !(await mas()).includes(w === 'all' ? '' : w)); };

// Sự kiện storage: localStorage giữa các cửa sổ (Khung: jig-ws-tin), sessionStorage giữa khung chính và khung con cùng cửa sổ (Setup: jig-ws-dang). In độ trễ.
const khoChung = async (w) => {
  const nghe = `window.__kho=[];addEventListener('storage',e=>{if(e.newValue!==null)__kho.push([e.key,+e.newValue,performance.timeOrigin+performance.now()])})`;
  const dat = (k, kho) => `const o=[];for(let i=0;i<20;i++){const t=performance.timeOrigin+performance.now();o.push(t);${kho}.setItem('${k}',String(t));${kho}.removeItem('${k}');await new Promise(r=>setTimeout(r,25))}return o`;
  const tre = (ds, k) => ds.filter((x) => x[0] === k).map((x) => x[2] - x[1]).sort((x, y) => x - y);
  const so = (d) => `${d.length}/20, giữa ${d[d.length >> 1]?.toFixed(1)} ms, lớn nhất ${d.at(-1)?.toFixed(1)} ms`;
  const do_ = async (ten, tu, den, kho, k, doc = '__kho') => {
    await js(tu, dat(k, kho)); await doi(async () => tre(await v(den, doc), k).length >= 20, 4000);
    const d = tre(await v(den, doc), k); console.log(`     ${ten}: ${so(d)}`); kiem(`storage ${ten}: đủ 20/20, trễ dưới 1 giây`, d.length === 20 && d.at(-1) < 1000, so(d));
  };
  for (const x of ['', w]) await js(x, `${nghe};const f=document.querySelector('#khung');f.src='/cai-dat';await new Promise(r=>f.onload=r);f.contentWindow.eval(${JSON.stringify(nghe)});return 1`);
  const con = `document.querySelector('#khung').contentWindow`;
  await do_('localStorage chính → phụ', '', w, 'localStorage', 'jig-ws-tin');
  await do_('localStorage phụ → chính', w, '', 'localStorage', 'jig-ws-tin');
  await do_('localStorage chính → khung con của phụ', '', w, 'localStorage', 'jig-giao-dien', con + '.__kho');
  await do_('sessionStorage khung chính → khung con, cửa sổ chính', '', '', 'sessionStorage', 'jig-ws-dang', con + '.__kho');
  await do_('sessionStorage khung chính → khung con, cửa sổ phụ', w, w, 'sessionStorage', 'jig-ws-dang', con + '.__kho');
  await do_('sessionStorage khung con → khung chính, cửa sổ phụ', w, w, con + '.sessionStorage', 'jig-du-an');
  await goi('an', { w }); await ngu(800);
  await do_('localStorage chính → phụ đang ẩn', '', w, 'localStorage', 'jig-an');
  const chinh = (await v('', '__kho')).map((x) => x[0]), phu = (await v(w, '__kho')).map((x) => x[0]);
  kiem('sessionStorage của cửa sổ này không tới cửa sổ kia', !chinh.includes('jig-du-an') && !chinh.includes('jig-ws-dang') && !phu.includes('jig-ws-dang'), [chinh, phu]);
  // như Khung và Setup: giá trị là chuỗi JSON đầy đủ, khung con đọc được ngay trong sự kiện
  await js(w, `${con}.eval("window.__dang=null;addEventListener('storage',e=>{if(e.key==='jig-ws-dang')__dang=e.newValue===sessionStorage.getItem('jig-ws-dang')&&JSON.parse(e.newValue).ma})");sessionStorage.setItem('jig-ws-dang',JSON.stringify({ma:'cccc3333',ten:'Gamma'}));return 1`);
  kiem('Setup: khung con nhận jig-ws-dang và đọc lại đúng giá trị mới', await doi(() => v(w, `${con}.__dang==='cccc3333'`), 3000));
  await gui('', 'cuaSoWs', { ma: w }); await ngu(200);
};

(async () => {
  await new Promise((r) => may.listen(0, '127.0.0.1', r)); await new Promise((r) => la.listen(0, '127.0.0.1', r));
  const cong = may.address().port; GOC = `http://127.0.0.1:${cong}`; LA = `http://127.0.0.1:${la.address().port}`;
  if (cong === 8301) process.exit(3);
  fs.writeFileSync(process.env.CAU_KHOA_APP_TEP, 'khoa-gia');
  lai = spawn(WK, [], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, CAU_PORT: String(cong) } });
  let du = ''; lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id !== undefined && cho.has(o.id)) { cho.get(o.id)(o); cho.delete(o.id); } else nhat.push(o); } });
  const thoatMa = new Promise((r) => lai.on('exit', (m, s) => r(s || m)));
  setTimeout(() => { console.log('HONG hết giờ'); lai.kill('SIGKILL'); process.exit(3); }, 240000).unref();
  kiem('mở app: chỉ cửa sổ chính, trang chính nạp', await doi(() => v('', '!!window.gui'), 15000) && !(await ds()).ds.length);
  let n = 0;
  if (process.env.E2E_CHI_KHO) { kiem('kho ghi đĩa như app thật', (await goi('kho')) === true); await mo(A, 'Alpha'); return await khoChung(A); }

  // Chưa có cửa sổ phụ: Quit và Dock như 1.17
  await js('', `__do='typed text in main';return 1`);
  kiem('SM-WC1: chưa có cửa sổ phụ, cầu không phải con của app: thoát ngay', (await goi('thoat')) === 'ngay');
  await goi('cau', { co: true }); n = nhat.length;
  kiem('SM-WC1: cầu là con của app, không có cửa sổ phụ: không hỏi jigCuaSoDo của cửa sổ chính', (await goi('thoat')) === 'doi' && await doi(() => nhatTu(n, 'thoat')[0]?.thoat === true) && !nhatTu(n, 'hop').length, nhat.slice(n));
  await js('', `__cl=2;return 1`); n = nhat.length; await goi('tra', { n: 2 }); await goi('thoat');
  kiem('SM-WC1: tệp chưa lưu ở cửa sổ chính vẫn hỏi như cũ, đúng câu cũ', await doi(() => nhatTu(n, 'thoat')[0]?.thoat === false) && nhatTu(n, 'hop')[0]?.info === 'Unsaved files will be lost: 2' && nhatTu(n, 'hop')[0]?.gan === '(app)', nhat.slice(n));
  await js('', `__cl=0;__do='';return 1`); await goi('cau', {});
  await gui('', 'soDock', '3'); kiem('số Dock từ cửa sổ chính', await doi(async () => (await ds()).dock === '3'));

  // Tin hỏng không mở gì
  for (const m of [{ ma: 'AAAA1111' }, { ma: 'aaaa111' }, { ma: 'aaaa11112' }, { ma: 'aaaa1111\n' }, { ma: 'zzzz1111' }, { ma: '../../x1' }, { ma: 'aa1&x=12' }, { ma: 11112222 }, { ma: null }, { ma: ['aaaa1111'] }, { ten: 'x' }, {}]) await gui('', 'cuaSoWs', m);
  await gui('', 'cuaSoWs', 'aaaa1111'); await gui('', 'cuaSoWs', 5);
  await js('', `const f=document.createElement('iframe');f.src=${JSON.stringify(LA + '/la')};document.body.append(f);return 1`);
  await doi(() => daGoi.includes('LA /la')); await ngu(500);
  kiem('mã sai dạng (kể cả có xuống dòng cuối), thiếu mã, tin không phải object: không mở cửa sổ nào', !(await ds()).ds.length, await mas());
  kiem('tin từ nguồn lạ (cổng khác): cuaSoWs, baoMac, soDock đều bị bỏ', !(await ds()).ds.length && (await ds()).dock === '3' && !nhat.some((o) => o.bao === 'LA'), nhat);

  // Mở
  await goi('key', { w: '' });
  kiem('mở cửa sổ phụ của workspace', await mo(A, 'Alpha'));
  let k = (await ds()).ds[0], ch = (await ds()).chinh;
  kiem('nạp GOC/?cua=phu&ws=<mã>, tên cửa sổ «Jig · <tên>», là cửa sổ trước', k?.url === `${GOC}/?cua=phu&ws=${A}` && k.tua === 'Jig · Alpha' && k.key, k);
  kiem('không gộp tab với cửa sổ chính, macOS không nhớ để mở lại', k.tab === true && k.nho === false, k);
  kiem('đặt lệch cửa sổ chính, không đè khít, góc trên trong màn hình', k.khung[0] !== ch.khung[0] && (await ds()).man.some((m) => k.khung[0] >= m[0] && k.khung[1] <= m[1]), [k.khung, ch.khung]);
  kiem('cửa sổ phụ có phim.js, sessionStorage riêng, localStorage chung', await (async () => { await js(A, `sessionStorage.s='a';localStorage.l='a';return 1`); return (await v('', `sessionStorage.s===undefined&&localStorage.l==='a'`)) && (await js(A, `const n=__phim.length;document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'p',code:'KeyP',metaKey:true,shiftKey:true,bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,200));return __phim.length>n`)); })());
  await mo(B, 'X'.repeat(30) + '\u0000\n‮​<b>' + 'Ộ'.repeat(40));
  k = (await ds()).ds.find((c) => c.ma === B);
  kiem('tên cắt 40 ký tự, bỏ ký tự điều khiển, đảo chiều, vô hình', k.tua === 'Jig · ' + ('X'.repeat(30) + '<b>' + 'Ộ'.repeat(7)), k.tua);
  await goi('key', { w: '' }); await gui('', 'cuaSoWs', { ma: A, ten: 'Alpha' }); await ngu(300);
  kiem('workspace đã mở: đưa ra trước, không mở thêm', (await mas()).length === 2 && (await ds()).ds[0].key);
  await mo('', undefined, A); kiem('mã rỗng: All projects, mở được từ cửa sổ phụ', (await ds()).ds.find((c) => c.ma === '')?.tua === 'Jig · All projects' && (await ds()).ds.find((c) => c.ma === '')?.url === `${GOC}/?cua=phu&ws=`, await ds());
  await mo(C, 'Gamma');
  await gui(A, 'cuaSoWs', { ma: F, ten: 'Năm' }); await ngu(300);
  kiem('cửa sổ phụ thứ năm: không mở, câu báo ở đúng cửa sổ gọi', (await mas()).length === 4 && (await v(A, `__nho.join()`)) === 'Jig keeps up to 4 workspace windows. Close one first.' && (await v('', `__nho.length`)) === 0, await v(A, '__nho'));
  await gui('', 'cuaSoWs', { ma: F, ten: 'Năm' }); await ngu(300);
  kiem('quá trần gọi từ cửa sổ chính: báo ở cửa sổ chính', (await v('', `__nho.length`)) === 1 && (await v(A, `__nho.length`)) === 1);
  await goi('key', { w: '' }); await gui('', 'cuaSoWs', { ma: C }); await ngu(200);
  kiem('đã đủ bốn mà workspace đang mở: vẫn đưa ra trước', (await ds()).ds.find((c) => c.ma === C).key && (await v('', `__nho.length`)) === 1);

  // Đóng và rò
  for (const w of [B, 'all', C]) await goi('nhoYeu', { w });
  await goi('phim', { w: C, lap: true }); await ngu(300); kiem('⌘W giữ phím (lặp) không đóng', (await mas()).includes(C));
  await goi('phim', { w: C, shift: true }); await ngu(300); kiem('⌘⇧W không đóng', (await mas()).includes(C));
  kiem('⌘W đóng cửa sổ phụ, không hỏi khi không có việc dở', (n = nhat.length, await goi('phim', { w: C })) === true && await doi(async () => !(await mas()).includes(C)) && !nhatTu(n, 'hop').length);
  await goi('phim', { w: '' }); await ngu(300);
  kiem('⌘W ở cửa sổ chính không đóng cửa sổ chính', (await ds()).chinh.hien === true);
  kiem('nút đỏ đóng cửa sổ phụ', await dong(B) && await dong('all'));
  kiem('đóng rồi: WKWebView, cửa sổ, đối tượng của app không còn sống', await doi(async () => (await goi('yeu')).length === 0, 8000), await goi('yeu'));
  const p0 = { ...ping }, conChay = await doi(() => ping[A] > p0[A] + 2 && ping.chinh > p0.chinh + 2, 10000); await ngu(600);
  kiem('đối chứng: script của cửa sổ còn mở vẫn chạy', conChay, [p0, ping]);
  kiem('đóng rồi: script của trang không chạy tiếp', ping[C] === p0[C] && ping[B] === p0[B] && ping[''] === p0[''], [p0, ping]);
  kiem('đóng cửa sổ phụ không gỡ handler chung: cửa sổ chính và cửa sổ phụ khác vẫn gửi được', await (async () => { await gui('', 'soDock', '4'); return await doi(async () => (await ds()).dock === '4') && await mo(B, 'Beta', A); })());

  // Việc dở khi đóng
  await js(B, `__do='3 unsaved fields in Secrets';return 1`); await goi('tra', { n: 1 }); n = nhat.length; await goi('dong', { w: B }); await ngu(500);
  let h = nhatTu(n, 'hop')[0];
  kiem('đóng khi có việc dở: hỏi bằng hộp gắn vào đúng cửa sổ đó, Stay giữ lại', (await mas()).includes(B) && h?.gan === 'Jig · Beta' && h.hop === 'Close this window?' && h.info === 'Closing discards 3 unsaved fields in Secrets.' && h.nut.join() === 'Stay,Close', h);
  await goi('tra', { n: 1, giu: true }); n = nhat.length; await goi('dong', { w: B }); await goi('phim', { w: B }); await ngu(400); await goi('dong', { w: B }); await ngu(300);
  kiem('đang hỏi thì bấm đóng nữa không ra hộp thứ hai', nhatTu(n, 'hop').length === 1, nhatTu(n, 'hop'));
  await goi('traSheet', { n: 1 }); await goi('tra', { n: 2 });
  await js(B, `__do='nem';return 1`); n = nhat.length; await goi('dong', { w: B });
  kiem('jigCuaSoDo lỗi: không đóng im lặng, hỏi; Close thì đóng', await doi(async () => !(await mas()).includes(B)) && /not responding/.test(nhatTu(n, 'hop')[0]?.info || ''), nhat.slice(n));
  await mo(B, 'Beta'); await js(B, `__do='a\\n\\u202eb'+'c'.repeat(900);return 1`); await goi('tra', { n: 1 }); n = nhat.length; await goi('dong', { w: B }); await ngu(400);
  h = nhatTu(n, 'hop')[0]; kiem('chuỗi việc dở từ trang: bỏ ký tự điều khiển, cắt ngắn', h && h.info.length < 330 && !/[\n‮]/.test(h.info), h);
  await js(B, `__do='';return 1`);

  // Tải lại, phím menu
  await goi('key', { w: B }); let l1 = await v(B, '__lan'), l0 = await v('', '__lan'); await goi('taiLai');
  kiem('Reload Window tải lại đúng cửa sổ đang ở trước, cửa sổ chính không đổi', await doi(async () => (await v(B, '__lan')) && (await v(B, '__lan')) !== l1) && (await v('', '__lan')) === l0 && (await ds()).ds.find((c) => c.ma === B).url === `${GOC}/?cua=phu&ws=${B}`);
  await san(B); await js(B, `__do='text typed in Setup';return 1`); l1 = await v(B, '__lan'); await goi('tra', { n: 1 }); n = nhat.length; await goi('taiLai'); await ngu(500);
  h = nhatTu(n, 'hop')[0]; kiem('Reload khi có việc dở: hỏi ở cửa sổ đó, Stay không tải', (await v(B, '__lan')) === l1 && h?.hop === 'Reload the window?' && h.gan === 'Jig · Beta' && h.info === 'Reload discards text typed in Setup.', h);
  await js(B, `__do='';return 1`);
  await goi('menu', { k: 'cmd+r' }); await ngu(300);
  kiem('phím menu (⌘R…) tới cửa sổ phụ đang ở trước, không tới cửa sổ chính', (await v(B, `__phim.join()`)) === 'cmd+r' && !(await v('', `__phim.join()`)).includes('cmd+r'));
  await goi('key', { w: '' }); await goi('menu', { k: 'cmd+r' }); await ngu(300);
  kiem('phím menu khi cửa sổ chính ở trước: tới cửa sổ chính như cũ', (await v('', `__phim.join()`)).includes('cmd+r') && (await v(B, `__phim.join()`)) === 'cmd+r');
  await goi('key', { w: '' }); l0 = await v('', '__lan'); await js('', `__cl=1;return 1`); n = nhat.length; await goi('taiLai'); await ngu(400);
  kiem('Reload ở cửa sổ chính: vẫn hỏi tệp chưa lưu như cũ', (await v('', '__lan')) === l0 && nhatTu(n, 'hop')[0]?.info === 'Unsaved files will be lost: 1.' && nhatTu(n, 'hop')[0]?.gan === '(app)', nhat.slice(n));
  await js('', `__cl=0;return 1`);

  // Đổi workspace tại chỗ: tên theo document.title, mã theo địa chỉ (hop-dong.md mục 11)
  const url = (w, u) => js(w, `history.replaceState(null,'',${JSON.stringify(u)});return 1`), tua = (w, t) => js(w, `document.title=${JSON.stringify(t)};return 1`);
  await tua(B, 'Jig · Delta'); await url(B, `/?cua=phu&ws=${E}#git`);
  kiem('đổi workspace trong cửa sổ phụ: mã theo địa chỉ (replaceState), tên theo document.title, không mở thêm', await doi(async () => (await ds()).ds.find((c) => c.ma === E)?.tua === 'Jig · Delta') && (await mas()).length === 2, await ds());
  await goi('key', { w: '' }); await gui('', 'cuaSoWs', { ma: E, ten: 'x' }); await ngu(300);
  kiem('workspace đang dùng của cửa sổ đó được coi là đã mở: đưa ra trước', (await mas()).length === 2 && (await ds()).ds.find((c) => c.ma === E)?.key === true && (await ds()).ds.find((c) => c.ma === E)?.tua === 'Jig · Delta');
  await gui('', 'cuaSoWs', { ma: B, ten: 'Beta' }); kiem('workspace cũ của cửa sổ đó không còn là đã mở: mở cửa sổ mới', await doi(async () => (await mas()).join() === [A, E, B].join()), await mas()); await san(B); await dong(B);
  for (const u of ['/?cua=phu&ws=XXXX1111', '/?cua=phu', '/jenkins', '/?cua=phu&ws=bbbb2222&ws=cccc3333', '/?cua=chinh&ws=bbbb2222']) { await url(E, u); await ngu(100); }
  kiem('địa chỉ sai khuôn: giữ mã đang có', (await mas()).join() === [A, E].join(), await mas());
  await url(E, `/?cua=phu&ws=`); kiem('địa chỉ ws rỗng: All projects', await doi(async () => (await mas()).join() === [A, ''].join()), await mas()); await url('all', `/?cua=phu&ws=${E}`); await doi(async () => (await mas()).includes(E));
  for (const x of ['', 'Jig', 'Evil title here', 'Jig · ', 'Jig · ‮']) { await tua(E, x); await ngu(100); }
  kiem('document.title rỗng hay không có «Jig · »: giữ tên đang có', (await ds()).ds.find((c) => c.ma === E)?.tua === 'Jig · Delta', await ds());
  await tua(E, 'Jig · A‮​B' + 'y'.repeat(90));
  kiem('document.title: bỏ ký tự điều khiển, cắt 40', await doi(async () => (await ds()).ds.find((c) => c.ma === E)?.tua === 'Jig · AB' + 'y'.repeat(38)), await ds());
  await tua(E, 'Jig · Delta'); await tua('', 'Jig · Gia'); await ngu(300);
  kiem('tên cửa sổ chính không theo document.title', (await ds()).chinh.tua === 'Jig' && (await ds()).ds.find((c) => c.ma === E)?.tua === 'Jig · Delta' && (await mas()).length === 2);
  for (const w of [E, '']) await gui(w, 'cuaSoWs', { dang: C, ten: 'La' }); await ngu(300);
  kiem('tin lạ {dang, ten}: không đổi tên, không đổi mã, không mở gì', (await mas()).join() === [A, E].join() && (await ds()).chinh.tua === 'Jig' && (await ds()).ds.find((c) => c.ma === E)?.tua === 'Jig · Delta', await ds());
  const l2 = await v(E, '__lan'); await goi('key', { w: E }); await goi('taiLai'); await doi(async () => (await v(E, '__lan')) && (await v(E, '__lan')) !== l2);
  kiem('tải lại sau khi đổi: vẫn ở workspace mới', (await ds()).ds.find((c) => c.ma === E)?.url === `${GOC}/?cua=phu&ws=${E}`, await ds()); await san(E);
  await khoChung(A);

  // SSH
  await goi('an', { w: '' }); await gui(A, 'cuaSoWs', { chinh: 'ssh' });
  kiem('{chinh}: cửa sổ chính đang ẩn hiện ra trước và chạy denTu đúng công cụ', await doi(async () => (await v('', `__den.join()`)) === 'ssh') && (await ds()).chinh.hien && (await ds()).chinh.key);
  await goi('key', { w: A }); for (const x of ['', 'SSH', "');alert(1)//", 'a'.repeat(21), '-ssh', 'ssh\n', 5, ['ssh']]) await gui(A, 'cuaSoWs', { chinh: x }); await gui('', 'cuaSoWs', { chinh: 'ssh' }); await ngu(300);
  kiem('{chinh} sai dạng hay từ cửa sổ chính: bỏ', (await v('', `__den.length`)) === 1 && (await ds()).ds[0].key);
  // Ask Claude từ cửa sổ phụ
  const Q = 'Why "did" \'it\' fail?\n</script>${x}`); __hoi.push(1); (`\u2028 Lỗi CAU-HOI-RIENG', LOI = 'Claude may not have your question. Check the main Jig window.';
  await goi('an', { w: '' }); await js(A, `__nho.length=0;return 1`); n = nhat.length; daGoi.length = 0;
  await gui(A, 'cuaSoWs', { chinh: 'ssh', claude: Q });
  kiem('Ask Claude từ cửa sổ phụ: cửa sổ chính ra trước, hoiClaude ở đó nhận nguyên văn một lần, không chạy thành mã', await doi(async () => (await v('', `__hoi.length`)) === 1) && (await v('', `__hoi[0]`)) === Q && (await ds()).chinh.key && (await ds()).chinh.hien && (await v('', `__den.length`)) === 1, await v('', '__hoi'));
  await ngu(300); kiem('câu hỏi tới nơi: cửa sổ đã hỏi không bị báo gì', (await v(A, '__nho.length')) === 0 && (await v(A, '__hoi.length')) === 0);
  kiem('câu hỏi không ghi log, không lưu: không có ở nhật ký app, cầu, UserDefaults, localStorage', !JSON.stringify(nhat.slice(n)).includes('CAU-HOI-RIENG') && !daGoi.join().includes('CAU-HOI-RIENG') && !daGoi.some((x) => /argo|POST/.test(x)) && (await goi('nhoDia', { chu: 'CAU-HOI-RIENG' })) === false && !(await v('', 'JSON.stringify(localStorage)+JSON.stringify(sessionStorage)')).includes('CAU-HOI-RIENG'), daGoi);
  for (const kq of ['loi', 'nem']) {
    await js('', `__hoiKq='${kq}';return 1`); await js(A, `__nho.length=0;return 1`); await gui(A, 'cuaSoWs', { chinh: 'ssh', claude: 'q ' + kq });
    kiem(`hoiClaude ở cửa sổ chính ${kq === 'loi' ? 'trả loi' : 'lỗi'}: báo ở đúng cửa sổ đã hỏi`, await doi(async () => (await v(A, '__nho.join()')) === LOI) && !(await v('', '__nho.join()')).includes(LOI) && !(await v(E, '__nho.join()')).includes(LOI), await v(A, '__nho'));
  }
  for (const kq of ['cho', 'huy', 'ok']) { await js('', `__hoiKq='${kq === 'cho' ? 'cho' : kq}';return 1`); await js(A, `__nho.length=0;return 1`); const h0 = await v('', '__hoi.length'); await gui(A, 'cuaSoWs', { chinh: 'ssh', claude: 'q' }); await doi(async () => (await v('', '__hoi.length')) > h0); if (kq === 'cho') await js('', `__hoiTra();return 1`); await ngu(250); kiem(`hoiClaude trả ${kq}: không báo lỗi`, (await v(A, '__nho.length')) === 0, await v(A, '__nho')); }
  await js('', `__hoiKq='cho';return 1`); await mo(F, 'Eta', A); await gui(F, 'cuaSoWs', { chinh: 'ssh', claude: 'sap dong' }); await doi(async () => (await v('', '__hoi.at(-1)')) === 'sap dong'); await goi('nhoYeu', { w: F }); await dong(F); const hetGiu = await doi(async () => (await goi('yeu')).length === 0, 4000);
  await js('', `__hoiKq='loi';const h=__hoiTra;h();return 1`); await js('', `__nho.length=0;return 1`); await ngu(300);
  kiem('cửa sổ đã hỏi đóng trước khi có kết quả: không báo nhầm cửa sổ khác, không giữ cửa sổ sống trong lúc chờ', (await v('', '__nho.length')) === 0 && (await v(A, '__nho.length')) === 0 && hetGiu, await goi('yeu'));
  await js('', `__hoiKq='ok';return 1`);
  let h1 = await v('', '__hoi.length'); await goi('key', { w: A }); await js(A, `__nho.length=0;return 1`);
  for (const m of [{ chinh: 'ssh', claude: '' }, { chinh: 'ssh', claude: 5 }, { chinh: 'ssh', claude: null }, { chinh: 'ssh', claude: ['x'] }, { chinh: 'git', claude: 'x' }, { claude: 'x' }]) await gui(A, 'cuaSoWs', m);
  await gui('', 'cuaSoWs', { chinh: 'ssh', claude: 'tu chinh' }); await ngu(300);
  kiem('câu hỏi rỗng, không phải chuỗi, công cụ khác SSH, hay từ cửa sổ chính: bỏ, cửa sổ chính không bị kéo ra', (await v('', '__hoi.length')) === h1 && (await ds()).ds[0].key && (await v('', '__den.length')) === 1 && (await mas()).length === 2, [await v('', '__hoi'), await v('', '__den')]);
  await js(A, `gui('cuaSoWs',{chinh:'ssh',claude:'é'.repeat(20001)});return 1`); await ngu(400);
  kiem('câu hỏi quá 20 000 ký tự: không gửi, nói ở cửa sổ đã hỏi', (await v('', '__hoi.length')) === h1 && (await v(A, '__nho.join()')) === 'That question is too long for Claude. Ask about less text.' && (await ds()).ds[0].key, await v(A, '__nho'));
  await js(A, `gui('cuaSoWs',{chinh:'ssh',claude:'é'.repeat(20000)});return 1`);
  kiem('câu hỏi đúng 20 000 ký tự: gửi đủ', await doi(() => v('', `__hoi.at(-1).length===20000`)));
  await js('', `window.__giuHoi=hoiClaude;delete window.hoiClaude;window.hoiClaude=undefined;return 1`); await js(A, `__nho.length=0;return 1`); await gui(A, 'cuaSoWs', { chinh: 'ssh', claude: 'x' });
  kiem('cửa sổ chính chưa có hoiClaude (chưa nạp xong): báo ở cửa sổ đã hỏi', await doi(async () => (await v(A, '__nho.join()')) === LOI)); await js('', `window.hoiClaude=__giuHoi;return 1`);

  await js(A, `document.querySelector('#khung').src='/ssh';return 1`); await ngu(500); const a1 = daGoi.some((x) => x === 'GET /ssh');
  await js(A, `document.querySelector('#khung').src='/%73sh/x';return 1`); await ngu(400); const a2 = daGoi.some((x) => /sh\/x$/.test(x));
  await js(A, `document.querySelector('#khung').src='/jenkins?du_an=x&ws=${A}';return 1`); const a3 = await doi(() => v(A, `document.querySelector('#khung').contentWindow.__daNap===1`));
  kiem('khung /ssh trong cửa sổ phụ bị chặn ở app, khung công cụ khác nạp được', !a1 && !a2 && a3, [a1, a2, a3]);
  await js('', `document.querySelector('#khung').src='/ssh';return 1`);
  kiem('cửa sổ chính vẫn nạp /ssh', await doi(() => daGoi.includes('GET /ssh')));

  // Không ra ngoài GOC
  const ua = `${GOC}/?cua=phu&ws=${A}`; n = nhat.length;
  for (const u of [LA + '/di', GOC + '/', GOC + '/?cua=phu', GOC + '/?cua=phu&ws=xxxx', GOC + '/?cua=phu&cua=chinh&ws=' + A, GOC + '/jenkins', 'about:blank', 'data:text/html,x', 'file:///etc/hosts', `http://localhost:${cong}/?cua=phu&ws=${A}`]) { await js(A, `location.href=${JSON.stringify(u)};return 1`).catch(() => 0); await ngu(250); }
  kiem('khung chính cửa sổ phụ: cổng khác, mất tham số, trang khác, about, data, file, localhost đều bị chặn', (await ds()).ds[0].url === ua && !daGoi.includes('LA /di') && (await v(A, '!!window.gui')) && !nhatTu(n, 'ngoai').length, [(await ds()).ds[0].url, nhat.slice(n)]);
  await js(A, `location.href='https://example.invalid/a';return 1`); await ngu(300); await js(A, `window.open('https://example.invalid/b');window.open('file:///etc/hosts');window.open('x-la:y');return 1`); await ngu(300);
  kiem('link ngoài sang trình duyệt, chỉ http và https', nhatTu(n, 'ngoai').map((o) => o.ngoai).join() === 'https://example.invalid/a,https://example.invalid/b' && (await ds()).ds[0].url === ua, nhatTu(n, 'ngoai'));
  await js(A, `location.hash='jenkins';return 1`); await ngu(200); kiem('đổi #… trong cửa sổ phụ được', (await v(A, 'location.hash')) === '#jenkins'); await js(A, `location.hash='';return 1`);
  await js(A, `document.querySelector('#khung').src=${JSON.stringify(LA + '/con')};return 1`); await ngu(400);
  kiem('khung con sang nguồn lạ bị chặn', !daGoi.includes('LA /con'));

  // Tải tệp, chọn tệp
  await js(A, `const a=document.createElement('a');a.href='/tai';a.download='';document.body.append(a);a.click();return 1`);
  kiem('tải tệp từ cửa sổ phụ: tệp về, câu báo ở đúng cửa sổ đó', await doi(async () => (await v(A, `__nho.join('|')`)).includes('Saved to Downloads: tep-thu')) && fs.readdirSync(TAI).some((t) => t.startsWith('tep-thu')) && !(await v('', `__nho.join('|')`)).includes('Saved'), [fs.readdirSync(TAI), await v('', '__nho')]);
  await js(A, `const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['x']));a.download='tu-blob.txt';document.body.append(a);a.click();return 1`);
  kiem('tải blob từ cửa sổ phụ', await doi(() => fs.existsSync(path.join(TAI, 'tu-blob.txt'))));
  await js(A, `const a=document.createElement('a');a.href=${JSON.stringify(LA + '/tai')};a.download='la.txt';document.body.append(a);a.click();return 1`); await ngu(500);
  kiem('tải tệp từ nguồn lạ bị chặn ở cửa sổ phụ', !daGoi.includes('LA /tai'));
  await js(A, `const a=document.createElement('a');a.href='/tai-hong';a.download='';document.body.append(a);a.click();return 1`);
  kiem('tải hỏng: báo ở đúng cửa sổ', await doi(async () => (await v(A, `__nho.join('|')`)).includes('Download failed')) && !(await v('', `__nho.join('|')`)).includes('Download failed'));
  await js('', `const a=document.createElement('a');a.href='/tai';a.download='';document.body.append(a);a.click();return 1`);
  kiem('tải tệp từ cửa sổ chính: báo ở cửa sổ chính như cũ', await doi(async () => (await v('', `__nho.join('|')`)).includes('Saved to Downloads')));
  n = nhat.length; await js(A, `document.querySelector('#tep').click();return 1`);
  kiem('chọn tệp từ cửa sổ phụ: hộp gắn vào cửa sổ đó', await doi(() => nhatTu(n, 'chonTep')[0]?.chonTep === 'Jig · Alpha'), nhatTu(n, 'chonTep'));
  n = nhat.length; await js('', `document.querySelector('#tep').click();return 1`);
  kiem('chọn tệp từ cửa sổ chính: gắn vào cửa sổ chính như cũ', await doi(() => nhatTu(n, 'chonTep')[0]?.chonTep === 'Jig'), nhatTu(n, 'chonTep'));

  // Dock, báo Mac, clipboard, focus xem trước
  await gui(A, 'soDock', '99'); await ngu(300); kiem('số Dock từ cửa sổ phụ bị bỏ', (await ds()).dock === '4');
  n = nhat.length; await gui(A, 'baoMac', { t: 'Tu A', b: '' }); await doi(() => nhatTu(n, 'bao').length); await goi('key', { w: '' }); await goi('bamBao');
  kiem('báo Mac từ cửa sổ phụ: bấm vào thì về cửa sổ đó', (await ds()).ds[0].key === true && nhatTu(n, 'bao')[0].cua !== '');
  await gui(E, 'baoMac', { t: 'Tu E', b: '' }); await doi(() => nhat.some((o) => o.bao === 'Tu E')); await dong(E); await goi('key', { w: A }); await goi('bamBao');
  kiem('cửa sổ đã gửi báo đóng rồi: về cửa sổ chính', (await ds()).chinh.key === true);
  await mo(E, 'Delta'); await goi('key', { w: A }); await goi('bamBao');
  kiem('mở lại cùng workspace là cửa sổ khác: báo cũ vẫn về cửa sổ chính', (await ds()).chinh.key === true);
  n = nhat.length; await gui('', 'baoMac', { t: 'Tu chinh', b: '' }); await doi(() => nhatTu(n, 'bao').length); await goi('key', { w: A }); await goi('bamBao');
  kiem('báo Mac từ cửa sổ chính: như cũ, không mang mã cửa sổ', (await ds()).chinh.key === true && nhatTu(n, 'bao')[0].cua === '');
  await gui(A, 'chep', 'chu tu A'); kiem('chép từ cửa sổ phụ', await doi(async () => (await ds()).clip === 'chu tu A'));
  const xem = `const f=document.createElement('iframe');f.srcdoc='<p>x';document.body.append(f);await new Promise(r=>f.onload=r);f.contentWindow.dispatchEvent(new Event('focus'));await new Promise(r=>setTimeout(r,400));return 1`;
  await js(A, xem); const g1 = await v('', '__gianh.length'); await js('', xem); const g2 = await doi(() => v('', '__gianh.length'));
  kiem('khung xem trước nhận focus: ở cửa sổ phụ không đụng SSH cửa sổ chính, ở cửa sổ chính như cũ', g1 === 0 && g2 === 1, [g1, g2]);

  // Argo, Touch ID, đặt lại mã
  await gui(A, 'argoDangNhap', 'mo');
  kiem('đăng nhập Argo từ cửa sổ phụ: lỗi báo ở đúng cửa sổ gọi', await doi(async () => (await v(A, `__argo.length`)) === 1) && (await v('', `__argo.length`)) === 0 && (await v(E, `__argo.length`)) === 0);
  n = nhat.length; await goi('argoLoi'); await doi(() => nhatTu(n, 'bao').length); await goi('key', { w: '' }); await goi('bamBao');
  kiem('báo Mac của đăng nhập Argo: bấm về cửa sổ đã bấm đăng nhập', (await ds()).ds[0].key === true, nhat.slice(n));
  await gui('', 'argoDangNhap', 'mo');
  kiem('đăng nhập Argo từ cửa sổ chính như cũ', await doi(async () => (await v('', `__argo.length`)) === 1) && (await v(A, `__argo.length`)) === 1);
  const tid = await js(A, `return [(await webkit.messageHandlers.touchId.postMessage({hoi:'co'})).co,(await webkit.messageHandlers.touchId.postMessage({hoi:'xac-nhan',viec:'x'})).ok].join()`);
  kiem('Touch ID từ cửa sổ phụ: câu trả lời về đúng trang gọi', tid === 'true,true', tid);
  n = nhat.length; await gui(A, 'datLaiMa', 'mo');
  kiem('đặt lại mã từ cửa sổ phụ: lỗi hiện ở hộp gắn vào cửa sổ đó', await doi(() => nhatTu(n, 'hop')[0]?.gan === 'Jig · Alpha') && nhatTu(n, 'hop')[0].info === 'GIA loi dat lai', nhat.slice(n));
  n = nhat.length; await gui('', 'datLaiMa', 'mo'); kiem('đặt lại mã từ cửa sổ chính: hộp như cũ', await doi(() => nhatTu(n, 'hop')[0]?.gan === '(app)'));

  // Cửa sổ tách SSH không đổi
  await gui('', 'jigCuaSo', { lam: 'tach', host: 'srv', tab: '@1', ten: 'T1' });
  await doi(() => v('tach', '!!window.gui')); const so0 = (await mas()).length;
  await gui('tach', 'cuaSoWs', { ma: F, ten: 'F' }); const hoiTach = await v('', '__hoi.length'); await gui('tach', 'cuaSoWs', { chinh: 'ssh' }); await gui('tach', 'cuaSoWs', { chinh: 'ssh', claude: 'tu tach' }); await gui(A, 'jigCuaSo', { lam: 'tach', host: 'srv', tab: '@2', ten: 'T2' }); await ngu(400);
  k = await ds();
  kiem('cửa sổ tách SSH vẫn mở; nó không mở được workspace, cửa sổ phụ không tách được terminal', k.tach.length === 1 && k.ds.length === so0 && (await v('', '__den.length')) === 1 && (await v('', '__hoi.length')) === hoiTach, [k.tach, so0]);
  await goi('key', { w: 'tach' }); n = await v('', `__phim.length`); await goi('menu', { k: 'cmd+j' }); await ngu(200);
  kiem('phím menu ở cửa sổ tách vẫn vào cửa sổ tách', (await v('', `__phim.length`)) === n);

  // Appearance
  await gui(A, 'giaoDien', { theme: 'dark', co: 125 });
  kiem('cỡ chữ đổi ở cửa sổ phụ: mọi cửa sổ theo, cả cỡ nhỏ nhất', await doi(async () => { const x = await ds(); return [x.chinh, ...x.ds, ...x.tach].every((c) => c.zoom === 1.25) && [x.chinh, ...x.ds].every((c) => c.minW === 1025); }), await ds());
  await mo(B, 'Beta'); k = (await ds()).ds.find((c) => c.ma === B); kiem('cửa sổ phụ mở sau cũng theo cỡ đó', k.zoom === 1.25 && k.minW === 1025, k);
  await gui('', 'giaoDien', { theme: 'auto', co: 100 }); kiem('đổi ở cửa sổ chính: cửa sổ phụ theo', await doi(async () => { const x = await ds(); return [x.chinh, ...x.ds].every((c) => c.zoom === 1 && c.minW === 820); }));

  // Trang treo
  await js(B, `setTimeout(()=>{const t=Date.now();while(Date.now()-t<3500);},50);return 1`); await ngu(200); await goi('tra', { n: 1 }); n = nhat.length; let t0 = Date.now(); await goi('dong', { w: B });
  const chinhSong = await Promise.race([v('', '1+1').then(() => Date.now() - t0 < 1000), ngu(1000).then(() => false)]);
  kiem('trang treo: 1 giây sau hỏi, không đóng im lặng, không kẹt', await doi(() => nhatTu(n, 'hop').length === 1, 2500) && /not responding/.test(nhatTu(n, 'hop')[0].info) && (await mas()).includes(B), nhat.slice(n));
  console.log('     cửa sổ chính trả lời khi cửa sổ phụ treo:', chinhSong);

  // Thoát
  n = nhat.length; kiem('thoát khi cửa sổ phụ treo: vẫn ra hộp hỏi trong 5 giây, nói cửa sổ nào', (await goi('thoat')) === 'doi' && await doi(() => /Beta is not responding/.test(nhatTu(n, 'hop')[0]?.info || ''), 5000) && await doi(() => nhatTu(n, 'thoat').length === 1), nhat.slice(n));
  await ngu(3500); await doi(() => v(B, '1'));
  await js(A, `__do='2 unsaved fields in Secrets';return 1`); await js(E, `__do='text typed in Setup';return 1`); await js('', `__do='an unsaved workspace in Setup';__cl=1;return 1`);
  await goi('tra', { n: 2 }); n = nhat.length; const t1 = await goi('thoat'); await doi(() => nhatTu(n, 'thoat').length);
  h = nhatTu(n, 'hop')[0];
  kiem('thoát: hỏi việc chưa lưu ở mọi cửa sổ kể cả khi cầu không phải con của app; Stay thì không thoát', t1 === 'doi' && h?.info === 'Unsaved files will be lost: 1\nThe main window: an unsaved workspace in Setup will be lost\nAlpha: 2 unsaved fields in Secrets will be lost\nDelta: text typed in Setup will be lost' && nhatTu(n, 'thoat')[0]?.thoat === false && nhatTu(n, 'thoat').length === 1, h);
  await goi('cau', { co: true }); await goi('tra', { n: 1 }); n = nhat.length; await goi('thoat');
  kiem('cầu là con của app: cùng câu hỏi; Quit thì thoát', await doi(() => nhatTu(n, 'thoat')[0]?.thoat === true) && nhatTu(n, 'hop').length === 1);
  await goi('cau', {}); for (const w of [A, E, '']) await js(w, `__do='';window.__cl=0;return 1`);
  n = nhat.length; daGoi.length = 0; await goi('thoatThat');
  const ma = await Promise.race([thoatMa, ngu(8000).then(() => 'kẹt')]);
  kiem('⌘Q thật (terminateLater) khi ba cửa sổ phụ mở, không việc dở: thoát, báo cầu quên mã, không hộp', ma === 0 && daGoi.includes('POST /ma/quen') && !nhatTu(n, 'hop').length, [ma, nhat.slice(n)]);
  kiem('cả lượt: không chạm Keychain, không mở Chrome', !nhat.some((o) => 'keychain' in o || o.ngoai === 'chrome'));
})().catch((e) => { console.log('HONG', e.stack); hong++; }).finally(() => { try { lai.kill('SIGKILL'); } catch {} console.log(hong ? `HONG ${hong}/${phep}` : `XANH ${phep}`); process.exit(hong ? 1 : 0); });

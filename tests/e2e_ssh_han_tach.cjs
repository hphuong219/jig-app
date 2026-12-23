// AC-765, AC-768 (FR-324): cửa sổ SSH tách khi Phiên hết giờ, trên WKWebView thật. Chạy qua tests/e2e_ssh_han_tach_wk.sh (Phiên hạn 25 giây); không bao giờ trỏ cầu thật 8301.
const path = require('path'), { spawn } = require('child_process');
const { T, E2E_URL: U, WK } = process.env;
if (!T || !U || !WK || /:8301/.test(U)) { console.log('Thiếu T, E2E_URL, WK hoặc đang trỏ cầu thật'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0, so = 0; const cho = new Map(), nhat = [];
const kiem = (ma, t, d, x = '') => { console.log(`${d ? 'ok  ' : 'HONG'} ${ma} ${t}${d ? '' : ' ' + x}`); if (!d) hong++; };
const lai = spawn(WK, ['terminal_ime.js', 'phim.js'].map((t) => path.join(__dirname, '..', 'app', t)), { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, E2E_GOC: U } });
let du = '';
lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id) { const f = cho.get(o.id); cho.delete(o.id); if (f) f(o); } else nhat.push(o); } });
const goi = (o) => new Promise((ok, sai) => { const id = ++so, h = setTimeout(() => sai(new Error('lái không trả lời')), 15000); cho.set(id, (r) => { clearTimeout(h); r.loi ? sai(new Error(r.loi.slice(0, 300))) : ok(r.kq); }); lai.stdin.write(JSON.stringify({ id, ...o }) + '\n'); });
const js = (c, w = '') => goi({ js: c, w }), soCua = async () => (await goi({ ds: 1 })).ds.length;
const doi = async (f, han, ten) => { const t = Date.now(); let e = ''; for (;;) { const v = await f().catch((x) => { e = x; return null; }); if (v) return v; if (Date.now() - t > han) { console.log('     hết giờ chờ', ten, String(e)); return null; } await ngu(100); } };
const post = (d, o) => js(`const r=await fetch(${JSON.stringify(d)},{method:'POST',headers:{'Content-Type':'application/json'},body:${JSON.stringify(JSON.stringify(o))}});return await r.json()`);
const anh = () => js(`return await (await fetch('/ssh/trang-thai')).json()`);
const mo = async () => { // mở Phiên srv, tách tab đầu ra cửa sổ riêng như kéo tab
  await post('/ssh/mo', { host: 'srv' });
  const a = await doi(async () => { const x = await anh(); return x.phien.srv && x.phien.srv.tabs.length && x; }, 15000, 'Phiên');
  const id = a.phien.srv.tabs[0].id, w = 'srv\n' + id;
  await goi({ tha: [600, 500], tin: { host: 'srv', tab: id, ten: 'Terminal 1' } });
  return { w, noi: await doi(() => js(`return !!(typeof XT!=='undefined'&&XT.srv&&XT.srv.mo&&XT.srv.term)`, w), 15000, 'cửa sổ tách nối') };
};
const xem = async (w) => JSON.parse(await js(`const q=s=>document.querySelector(s);return JSON.stringify({tt:q('#tt').textContent,bao:q('#bao').hidden?'':q('#bao').textContent,them:!q('#them').hidden,ve:q('#ve').textContent})`, w));
const hetGio = (w) => doi(async () => { const x = await xem(w); return /time limit/i.test(x.bao) && x; }, 60000, 'hết giờ');
const dongHet = (han, ten) => doi(async () => !(await soCua()), han, ten);
setTimeout(() => { console.log('HONG AC-765 hết giờ'); process.exit(1); }, 300000).unref();
(async () => {
  await ngu(800); await goi({ di: U }); await doi(() => js(`return location.protocol==='http:'&&document.readyState==='complete'`), 10000, 'trang chính');
  let { w, noi } = await mo();
  kiem('AC-765', 'cửa sổ tách nạp trọn, terminal nối', !!noi); if (!noi) return;
  kiem('AC-765', 'cửa sổ tách có nút Extend', !!await doi(async () => (await xem(w)).them, 12000, 'Extend'));
  const ht = await hetGio(w);
  kiem('AC-765', 'Phiên hết giờ thật: cửa sổ ở lại, nói lý do, nút thành Close Window', !!ht && ht.ve === 'Close Window' && ht.tt === 'Time limit reached' && await soCua() === 1, JSON.stringify(ht));
  await ngu(2000);
  kiem('AC-765', 'hai giây sau cửa sổ vẫn còn, trang chưa xin đóng', await soCua() === 1 && !nhat.some((o) => o.tin === 'dong'));
  await js(`document.querySelector('#ve').click();return true`, w);
  kiem('AC-765', 'bấm Close Window: cửa sổ đóng', !!await dongHet(4000, 'Close Window'));
  ({ w } = await mo()); await hetGio(w); await goi({ dong: 1, w });
  kiem('AC-765', 'nút đỏ sau khi hết giờ: đóng ngay', !!await dongHet(3000, 'nút đỏ'));
  ({ w } = await mo()); const h0 = (await anh()).phien.srv.het; await ngu(3000);
  await js(`document.querySelector('#them').click();return true`, w); await ngu(1500);
  const h1 = (await anh()).phien.srv.het;
  kiem('AC-768', 'Extend ở cửa sổ tách: giờ kết thúc của Phiên dời muộn hơn', h1 - h0 >= 2, `${h0} → ${h1}`);
  await ngu(Math.max(0, h0 * 1000 - Date.now()) + 1500);
  kiem('AC-764', 'qua giờ kết thúc cũ: Phiên và cửa sổ vẫn còn', !!(await anh()).phien.srv && await soCua() === 1);
  await post('/ssh/tat', { host: 'srv' });
  kiem('AC-765', 'Disconnect: cửa sổ tự đóng, không báo hết giờ', !!await dongHet(15000, 'Disconnect'));
})().catch((e) => { console.log('HONG AC-765 không chạy hết: ' + e.message); hong++; }).finally(() => { lai.kill(); console.log(hong ? 'HONG ' + hong : 'XANH'); process.exit(hong ? 1 : 0); });

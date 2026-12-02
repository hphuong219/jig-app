// AC-140 (FR-75, SM-23): đo từ lúc cắt master (`ssh -O exit`) tới lúc thanh Phiên của trang SSH đổi sang đứt, trên Chrome thật qua CDP.
// Chạy trên Mac qua tests/e2e_su_kien.sh (cầu thử, sshd thử, Host "srv"); không bao giờ trỏ cầu thật 8301.
// Hai chế độ: SSE (mặc định của trang) và chỉ hỏi định kỳ (EventSource bị gỡ trước khi trang chạy) để so.
const { spawnSync } = require('child_process');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const T = process.env.T, URL_ = (process.env.E2E_URL || '').replace(/\/$/, ''), SSH = process.env.SSH_THU, HOST = process.env.HOST_THU || 'srv';
const N = +(process.env.LAN || 5), TRAN_MS = 1000;
if (!T || !URL_ || !SSH || /:8301\b/.test(URL_)) { console.log('Thiếu T, E2E_URL, SSH_THU hoặc đang trỏ cầu thật'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0, ok = 0;
const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} AC-140 ${ten} ${them}`.trimEnd()); if (dung) ok++; else hong++; return dung; };
const post = (d, t) => fetch(URL_ + d, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: URL_ }, body: JSON.stringify(t) }).then((r) => r.json());
const trangThai = () => fetch(URL_ + '/ssh/trang-thai').then((r) => r.json());
const catMaster = () => spawnSync(SSH, ['-o', `ControlPath=${T}/dk/%n`, '-O', 'exit', HOST], { encoding: 'utf8', timeout: 5000 });
const p50 = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
let dong = async () => {};
setTimeout(async () => { console.log('HONG AC-140 hết giờ'); await post('/ssh/tat', { host: HOST }).catch(() => {}); await dong(); process.exit(3); }, 300000).unref();

async function cheDo(b, ten, sse) {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  dong = () => c.close().catch(() => {});
  // Gỡ ở mọi khung, không xét đường: khung /ssh có thể dùng lại Window của about:blank, lúc đó script chạy khi đường chưa phải /ssh
  if (!sse) await c.addInitScript(() => { delete window.EventSource; });
  const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message));
  const goi = []; p.on('request', (r) => { const u = new URL(r.url()); if (u.pathname === '/ssh/trang-thai' || u.pathname === '/ssh/su-kien') goi.push(u.pathname); });
  await p.goto(URL_ + '/#ssh'); await p.waitForSelector('#ssh-khung iframe');
  const f = await (await p.$('#ssh-khung iframe')).contentFrame();
  await f.waitForFunction(() => typeof moHost === 'function' && typeof MAY !== 'undefined' && MAY.length > 0, null, { timeout: 15000 });
  await f.evaluate((h) => moHost(h), HOST);
  const tt = () => f.evaluate(() => document.querySelector('#t-tt')?.dataset.tt || '');
  const choXong = async (ms) => { const het = Date.now() + ms; while (Date.now() < het) { if ((await tt()) === 'xong') return true; await ngu(100); } return false; };
  if (!kiem(`${ten}: Phiên ${HOST} nối xong`, await choXong(30000), await tt())) { await c.close(); return []; }
  if (sse) kiem(`${ten}: trang dùng luồng SSE (skSong), một luồng /ssh/su-kien`, await f.evaluate(() => skSong && !!SK), JSON.stringify(goi.filter((g) => g === '/ssh/su-kien').length));
  else kiem(`${ten}: không có EventSource thì trang chỉ hỏi /ssh/trang-thai`, !goi.includes('/ssh/su-kien') && (await f.evaluate(() => SK === null)));
  const tre = [];
  for (let i = 0; i < N; i++) {
    await ngu(1500 + Math.random() * 2000);  // để master mới yên; lệch pha ngẫu nhiên so với nhịp hỏi 2 s
    await f.evaluate(() => { window.__dut = 0; const n = document.querySelector('#t-tt'); const o = new MutationObserver(() => { if (!window.__dut && /^(lai|dut)$/.test(n.dataset.tt)) { window.__dut = Date.now(); o.disconnect(); } }); o.observe(n, { attributes: true, attributeFilter: ['data-tt'] }); });
    const t0 = Date.now(); const r = catMaster();
    if (r.status !== 0) { kiem(`${ten}: lần ${i + 1} cắt được master`, false, (r.stderr || '').trim()); break; }
    let t1 = 0; const het = Date.now() + 8000;
    while (!t1 && Date.now() < het) { t1 = await f.evaluate(() => window.__dut); if (!t1) await ngu(20); }
    const ms = t1 ? t1 - t0 : Infinity; tre.push(ms);
    console.log(`     ${ten} lần ${i + 1}: ${t1 ? ms + ' ms' : 'không thấy đứt trong 8 s'}  (${await tt()})`);
    await post('/ssh/noi-lai', { host: HOST });
    if (!(await choXong(30000))) { kiem(`${ten}: lần ${i + 1} nối lại xong`, false, await tt()); break; }
  }
  const bao = await f.evaluate(() => { const b = document.querySelector('#bao'); return b.hidden ? '' : b.textContent; });
  kiem(`${ten}: không có lỗi trang, không câu báo nào`, !loi.length && !bao, [...loi, bao].filter(Boolean).join(' | '));
  await post('/ssh/tat', { host: HOST });
  for (let i = 0; i < 30 && Object.keys((await trangThai()).phien).length; i++) await ngu(300);
  await c.close();
  return tre;
}

(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const sse = await cheDo(b, 'SSE', true);
  kiem(`SSE: cắt master ${sse.length} lần, lần nào trang cũng thấy đứt trong ≤ ${TRAN_MS} ms (SM-23)`, sse.length === N && sse.every((ms) => ms <= TRAN_MS), `[${sse.join(', ')}] ms, p50 ${p50(sse)}, max ${Math.max(...sse)}`);
  const hoi = await cheDo(b, 'Hỏi định kỳ', false);
  const thay = hoi.filter((ms) => ms !== Infinity);
  // Không chấm độ trễ của đường lui: tự nối lại trên loopback xong trong vài trăm ms, nên đứt ngắn hơn nhịp hỏi 2 s có thể lọt hẳn giữa hai lần hỏi.
  console.log(`     so: SSE p50 ${p50(sse)} ms max ${Math.max(...sse)} ms · chỉ hỏi 2 s: thấy ${thay.length}/${hoi.length} lần đứt, [${hoi.map((ms) => (ms === Infinity ? 'lọt' : ms)).join(', ')}] ms`);
  console.log(`${hong ? 'HONG' : 'XANH'} AC-140 e2e: ${ok} ok, ${hong} HONG`);
  process.exit(hong ? 1 : 0);
})().catch(async (e) => { console.log('HONG AC-140 không chạy hết: ' + e.message.split('\n')[0]); await post('/ssh/tat', { host: HOST }).catch(() => {}); await dong(); process.exit(1); });

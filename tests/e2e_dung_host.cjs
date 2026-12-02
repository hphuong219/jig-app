// FR-22: chuột thật qua CDP, có làm chậm /ssh/mo để lộ race. Chữ phải vào đúng Host, đủ từ ký tự đầu, không vào Host khác.
// Chạy trên Mac, nhắm cầu THỬ: T=<thư mục thử> E2E_URL=http://127.0.0.1:8k11/ node tests/e2e_dung_host.cjs [tên nhóm]
const fs = require('fs'); const path = require('path');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const T = process.env.T, URL_ = process.env.E2E_URL || '', CHI = process.argv[2] || '';
if (!T || !URL_ || /:8301/.test(URL_)) { console.log('Thiếu T, E2E_URL hoặc đang trỏ cầu thật'); process.exit(2); }
const CF = path.join(T, 'cfg/config'), GOC = fs.readFileSync(CF, 'utf8');
const A = 'lnx', B = 'lnxb', CHAM = 't4.a', GACH = 't4-a';
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0, ok = 0; const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ten} ${them}`); if (dung) ok++; else hong++; };
const post = (d, t) => fetch(URL_.replace(/\/$/, '') + d, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: URL_.replace(/\/$/, '') }, body: JSON.stringify(t) }).then((r) => r.json());
const trangThai = () => fetch(URL_.replace(/\/$/, '') + '/ssh/trang-thai').then((r) => r.json());
const khoi = (ten, cong, user) => `\nHost ${ten}\n  HostName 127.0.0.1\n  Port ${cong}\n  User ${user}\n  IdentityFile ${T}/clientkey\n  IdentitiesOnly yes\n  UserKnownHostsFile ${T}/kh\n  StrictHostKeyChecking no\n`;
let dong = async () => {};
const tra = async () => { for (const h of [A, B, CHAM, GACH, 'srv']) await post('/ssh/tat', { host: h }).catch(() => {}); fs.writeFileSync(CF, GOC); await dong(); };
setTimeout(async () => { console.log('HONG hết giờ'); await tra(); process.exit(3); }, 400000).unref();

(async () => {
  fs.writeFileSync(CF, GOC + khoi(B, 8332, 'thu') + khoi(CHAM, 8422, process.env.USER) + khoi(GACH, 8332, 'thu'));
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); dong = () => c.close().catch(() => {});
  for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8') });
  const p = await c.newPage(); const loiTrang = []; p.on('pageerror', (e) => loiTrang.push(e.message));
  await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe');
  const k = p.frameLocator('#ssh-khung iframe');
  const nav = async () => { for (let i = 0; i < 8 && !await p.locator(`.ssh-may[data-h="${A}"]`).isVisible(); i++) { await p.click('a[data-man=ssh]'); await ngu(600); } };
  const hien = () => p.evaluate(() => document.querySelector('.ssh-may[aria-current="true"]')?.dataset.h);
  const bam = (h) => p.click(`.ssh-may[data-h="${h}"]`);
  const khung = async (h) => { const e = await k.locator(`#khung>iframe[data-h="${h}"]`).elementHandle({ timeout: 300 }).catch(() => null); return e && e.contentFrame(); };
  const doiTerm = async (h) => { for (let i = 0; i < 60; i++) { const f = await khung(h).catch(() => null); if (f && /\$\s*$/.test(await man(f))) return f; await ngu(200); } throw new Error('terminal không lên: ' + h); };
  const man = (f) => f.evaluate(() => { const t = window.term; if (!t) return ''; const b = t.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; }).catch(() => '');
  const cham = async (ms) => { await c.route('**/ssh/mo', async (r) => { await ngu(ms); r.continue(); }); return () => c.unroute('**/ssh/mo'); };
  const tatHet = async () => { for (const h of [A, B, CHAM, GACH]) await post('/ssh/tat', { host: h }); for (let i = 0; i < 20; i++) { await ngu(300); if (!Object.keys((await trangThai()).phien).length) break; } if (Object.keys((await trangThai()).phien).length) throw new Error('Phiên chưa tắt, các nhóm đo sẽ nhiễm nhau'); await p.reload(); await p.waitForSelector('#ssh-khung iframe'); await ngu(1200); await nav(); };
  let so = 0;
  // Gõ một lệnh echo, xem lệnh chạy ở Host nào. Mất ký tự đầu thì `cho` không chạy nên không có dòng kết quả.
  const go = async () => { const m = `TOI${Date.now() % 1000000}x${++so}`; await p.keyboard.type(`echo ${m}\n`); return m; };
  const noiToi = async (m, doi = 5000) => { const hs = Object.keys((await trangThai()).phien), ra = new Set(); const het = Date.now() + doi; while (Date.now() < het) { for (const h of hs) { const f = await khung(h).catch(() => null); if (f && (await man(f)).includes('\n' + m)) ra.add(h); } if (ra.size) { await ngu(500); for (const h of hs) { const f = await khung(h).catch(() => null); if (f && (await man(f)).includes('\n' + m)) ra.add(h); } break; } await ngu(250); } return [...ra]; };
  const chuVao = async (ten, h, m) => { const n = await noiToi(m); kiem(ten, n.length === 1 && n[0] === h, `chữ tới: ${n.join(',') || 'không Host nào'}, Host đang hiện: ${await hien()}`); };
  const nhom = async (ma, lam) => { if (CHI && CHI !== ma) return; console.log('# ' + ma); try { await lam(); } catch (e) { kiem(ma + ' không chạy hết', false, e.message.split('\n')[0]); } await tatHet(); };

  await ngu(1200); await nav();

  await nhom('chua-mo', async () => {
    const bo = await cham(900); await bam(B); await ngu(80); await bam(A); await ngu(3500); await bo();
    kiem('chưa mở: bấm B rồi A, chọn A', await hien() === A, await hien());
    await doiTerm(A); await chuVao('chữ vào A', A, await go());
  });
  await nhom('quay-lai', async () => {
    await bam(A); await doiTerm(A); await ngu(600);
    const bo = await cham(900); await bam(B); await ngu(80); await bam(A); await ngu(3000); await bo();
    kiem('đã mở A: bấm B rồi về A, ở lại A', await hien() === A, await hien());
    await doiTerm(B); await ngu(600); await chuVao('chữ vào A sau khi B mở xong sau lưng', A, await go());
  });
  await nhom('ba-host', async () => {
    const bo = await cham(700); await bam(A); await ngu(60); await bam(B); await ngu(60); await bam('srv'); await ngu(5000); await bo();
    kiem('ba Host: bấm A, B, srv, chọn srv', await hien() === 'srv', await hien());
    await doiTerm('srv'); await chuVao('chữ vào srv', 'srv', await go()); await post('/ssh/tat', { host: 'srv' });
  });
  await nhom('bam-dup', async () => {
    await bam(A); await doiTerm(A); await ngu(600);
    await p.dblclick(`.ssh-may[data-h="${B}"]`); await ngu(3500);
    kiem('bấm đúp B khi đang ở A, chọn B', await hien() === B, await hien());
    await doiTerm(B); await chuVao('chữ vào B sau bấm đúp', B, await go());
  });
  await nhom('hai-lan', async () => {
    await bam(A); await doiTerm(A); await ngu(600);
    const bo = await cham(500); await bam(B); await ngu(150); await bam(B); await ngu(3000); await bo();
    kiem('bấm B hai lần trong lúc đang mở, chọn B', await hien() === B, await hien());
    await doiTerm(B); await chuVao('chữ vào B', B, await go());
  });
  await nhom('qua-lai', async () => {
    await bam(A); await doiTerm(A); await ngu(600);
    const bo = await cham(700); await bam(B); await ngu(80); await bam(A); await ngu(80); await bam(B); await ngu(3000); await bo();
    kiem('bấm B, A, B lúc B đang mở, chọn B', await hien() === B, await hien());
    await doiTerm(B); await chuVao('chữ vào B', B, await go());
  });
  // Gõ ngay trong lúc Host đang mở: không được rơi vào Host cũ, không được mất.
  for (const ms of [0, 900]) await nhom('go-ngay-' + ms, async () => {
    await bam(A); await doiTerm(A); await ngu(600);
    const bo = ms ? await cham(ms) : () => {}; await bam(B); const m = await go(); await ngu(ms + 1500); await bo();
    kiem(`bấm B, gõ ngay (mở chậm ${ms} ms), chọn B`, await hien() === B, await hien());
    await chuVao('chữ vào B, đủ từ ký tự đầu', B, m);
  });
  await nhom('go-ngay-doi-y', async () => {
    await bam(A); await doiTerm(A); await ngu(600);
    const bo = await cham(900); await bam(B); await p.keyboard.type('rm -rf nham'); await bam(A); await ngu(3000); await bo();
    const fa = await khung(A), fb = await doiTerm(B); await ngu(400);
    kiem('chữ gõ cho B rồi đổi ý về A không rơi vào A', !(await man(fa)).includes('rm -rf nham'));
    kiem('chữ đó không chạy ở B', !(await man(fb)).includes('rm -rf nham'));
    await chuVao('gõ tiếp vào A', A, await go());
  });
  await nhom('doi-host-dang-mo', async () => {
    await bam(A); await doiTerm(A); await bam(B); await doiTerm(B); await ngu(600);
    for (const [den, tu] of [[A, B], [B, A], [A, B]]) { await bam(den); await chuVao(`đổi ${tu} sang ${den}, gõ ngay`, den, await go()); }
  });
  await nhom('bam-lai', async () => {
    await bam(A); await doiTerm(A); await ngu(600);
    for (let i = 0; i < 4; i++) { await bam(A); await ngu(500); await chuVao(`bấm lại Host đang chọn lần ${i}, đợi rồi gõ`, A, await go()); }
    for (let i = 0; i < 4; i++) { await bam(A); await chuVao(`bấm lại Host đang chọn lần ${i}, gõ ngay`, A, await go()); }
  });
  await nhom('ten-phien', async () => {
    await bam(CHAM); await doiTerm(CHAM); await ngu(500); await p.keyboard.type('echo MAY-$(uname -s)\n'); await ngu(1000);
    kiem('điều kiện đo: Host đầu là macOS', (await man(await khung(CHAM))).includes('\nMAY-Darwin'));
    await bam(GACH); await ngu(1500); const f = await doiTerm(GACH); await ngu(500); await p.keyboard.type('echo KIEM-$(uname -s)\n'); await ngu(1200);
    const m = await man(f); console.log('  terminal Host thứ hai:', JSON.stringify(m.trim().slice(-60)));
    kiem('Host thứ hai vào đúng máy Linux', m.includes('\nKIEM-Linux') && !m.includes('KIEM-Darwin'));
    kiem('hai Phiên có đường terminal riêng', (await trangThai()).phien[CHAM].url !== (await trangThai()).phien[GACH].url);
    kiem('hai Host đều còn Phiên', Object.keys((await trangThai()).phien).length === 2);
  });
  kiem('không có lỗi trang', !loiTrang.length, loiTrang.join(' | ').slice(0, 200));
  console.log(`TONG ok=${ok} hong=${hong}`);
  await tra(); process.exit(hong ? 1 : 0);
})().catch(async (e) => { console.log('HONG', e.message); await tra(); process.exit(4); });

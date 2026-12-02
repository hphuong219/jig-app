// AC-184 (FR-88): gõ mã xác nhận một lần trong phiên. Bấm thật trên Chrome headless của Mac (CDP, nối vào, không launch) vào cầu thử E2E_URL,
// skill Jenkins giả nói với Jenkins giả ở loopback (tests/e2e_ma_nho.sh dựng). Không bao giờ trỏ cầu thật 8301. ANH=<thư mục> nhận ảnh.
// Luồng: Setup chưa nhớ → Trigger PREPROD gõ tên env và mã → Trigger lần hai: ô mã thay bằng Code confirmed until, vẫn phải gõ tên env, không gõ mã
// → Secret và Setup cũng thấy đang nhớ → Forget code ở Setup: mọi trang hiện lại ô mã → POST /chay mã rỗng bị cầu từ chối.
const fs = require('node:fs');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = (process.env.E2E_URL || '').replace(/\/$/, ''), W = process.env.W || '', MA = process.env.MA || '', ANH = process.env.ANH || '', CDP = process.env.CDP || '';
if (!URL_ || /:8301\b/.test(URL_) || !W || !MA || !CDP) { console.log('VO thiếu E2E_URL, W, MA, CDP hoặc đang trỏ cầu thật'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0;
const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} AC-184 ${ten}${dung || !them ? '' : '  (' + String(them).slice(0, 300) + ')'}`); if (!dung) hong++; return dung; };
// CSP của cầu cấm unsafe-eval nên không dùng waitForFunction: hỏi lặp bằng evaluate
const cho = async (fr, fn, ms, ten, arg) => { const het = Date.now() + ms; while (Date.now() < het) { if (await fr.evaluate(fn, arg).catch(() => false)) return true; await ngu(150); } console.log('    (chờ quá hạn: ' + ten + ')'); return false; };
// hop-dong 4: đường ghi kèm Project (trang thật nhận từ JIG_DU_AN)
const post = async (d, t) => { const da = (await fetch(URL_ + '/cai-dat/trang-thai').then((r) => r.json())).du_an.ma; return fetch(URL_ + d, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: URL_, 'X-Jig-Project': da }, body: JSON.stringify(t) }).then((r) => r.json()); };
const soJk = () => { try { return fs.readFileSync(W + '/jk-yeu-cau.jsonl', 'utf8').split('\n').filter(Boolean).length; } catch { return 0; } };
const choLo = async () => { const het = Date.now() + 30000; while (Date.now() < het) { const ls = await fetch(URL_ + '/lich-su').then((r) => r.json()).catch(() => []); if (ls.length && ls.every((v) => v.trang_thai !== 'dang_chay')) return true; await ngu(300); } return false; };
setTimeout(() => { console.log('HONG AC-184 hết giờ'); process.exit(3); }, 240000).unref();

// trạng thái các ô mã trong một khung: [id, nhãn ẩn, ghi chú hiện, chữ ghi chú]
const oMa = () => [...document.querySelectorAll('input[data-ma]')].map((o) => { const l = o.closest('label'), n = l.nextElementSibling; const co = n && n.classList.contains('ma-nho');
  return [o.id, l.hidden, co ? !n.hidden : false, co ? n.firstChild.textContent : '']; });

(async () => {
  const b = await chromium.connectOverCDP(CDP);
  const c = await b.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: 'light' });
  const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ').replace(/https?:\/\/[^/]+/g, '')));
  await p.goto(URL_ + '/#cai-dat');
  await cho(p, () => !!document.querySelector('#cd-khung iframe') && !!document.querySelector('#jk-khung iframe'), 15000, 'các khung');
  const moMan = async (m) => { await p.click(`aside a.muc[data-man=${m}]`); await ngu(400); };  // thanh bên như người dùng bấm; shell không nghe hashchange
  const khung = async (k) => (await p.$(k + ' iframe')).contentFrame();
  const cd = await khung('#cd-khung'), jk = await khung('#jk-khung'), sm = await khung('#sm-khung');
  await cho(cd, () => !!document.querySelector('#ma-nho-goi') && typeof veMaNho === 'function', 15000, 'Setup nạp xong');
  const goi = await cd.evaluate(() => document.querySelector('#ma-nho-goi').textContent);
  kiem('Setup có dòng: Jig remembers it for 4 hours, or until you quit Jig', /Jig remembers it for 4 hours, or until you quit Jig/.test(goi), goi);
  kiem('Setup chưa nhớ: không ghi giờ, không có Forget code', await cd.evaluate(() => document.querySelector('#ma-nho-cd').textContent === '' && document.querySelector('#ma-nho-quen').hidden));
  if (ANH) await (await cd.$('#c-ma')).screenshot({ path: ANH + '/1-setup-chua-nho.png' });

  // Trigger lần 1: gõ tên env và mã
  await moMan('jenkins');
  await jk.click('.nav button[data-man=trigger]'); await ngu(300);
  await cho(jk, () => typeof coMa === 'function' && document.querySelectorAll('#ds input[type=checkbox]').length > 0, 20000, 'trang Jenkins có repo');
  const o1 = await jk.evaluate(oMa);
  kiem('Jenkins chưa nhớ: hai ô mã đều hiện, không có Code confirmed', o1.length === 2 && o1.every((x) => !x[1] && !x[2]), JSON.stringify(o1));
  const lap = async () => {
    await jk.evaluate(() => { const e = document.querySelector('#env'); e.value = 'PREPROD'; e.dispatchEvent(new Event('change')); document.querySelectorAll('#ds input[type=checkbox]').forEach((x, i) => { x.checked = i === 0; }); document.querySelector('#f').requestSubmit(); });
    return cho(jk, () => !document.querySelector('#xn').hidden, 20000, 'form xác nhận Trigger');
  };
  kiem('lập kế hoạch Trigger PREPROD (gate giả ✅)', await lap());
  await jk.fill('#xn-o', 'PREPROD');
  kiem('chưa nhớ: gõ tên env mà chưa gõ mã thì nút Trigger khoá', await jk.evaluate(() => document.querySelector('#xn-nut').disabled));
  await jk.fill('#xn-ma', MA);
  kiem('chưa nhớ: gõ đủ tên env và mã thì nút mở', await jk.evaluate(() => !document.querySelector('#xn-nut').disabled));
  if (ANH) await (await jk.$('#xn')).screenshot({ path: ANH + '/2-trigger-go-ma.png' });
  await jk.click('#xn-nut');
  const het1 = Date.now() + 15000; while (soJk() < 1 && Date.now() < het1) await ngu(200);
  kiem('Trigger lần 1 tới Jenkins giả', soJk() === 1, soJk());
  kiem('lô 1 chạy xong', await choLo());

  // Trigger lần 2: ô mã thay bằng Code confirmed, vẫn gõ tên env
  await cho(jk, () => MA_NHO.nho === true, 8000, 'trang biết cầu đang nhớ');
  const o2 = await jk.evaluate(oMa);
  kiem('sau lần gõ đúng: hai ô mã ở Jenkins ẩn, thay bằng Code confirmed until HH:MM', o2.length === 2 && o2.every((x) => x[1] && x[2] && /^Code confirmed until \d\d:\d\d$/.test(x[3])), JSON.stringify(o2));
  kiem('lập lại kế hoạch Trigger PREPROD', await lap());
  kiem('đang nhớ: chưa gõ tên env thì nút Trigger khoá', await jk.evaluate(() => document.querySelector('#xn-nut').disabled));
  await jk.fill('#xn-o', 'PREPRO');
  kiem('đang nhớ: gõ thiếu tên env thì vẫn khoá', await jk.evaluate(() => document.querySelector('#xn-nut').disabled));
  await jk.fill('#xn-o', 'PREPROD');
  kiem('đang nhớ: gõ đúng tên env thì nút mở, không cần mã', await jk.evaluate(() => !document.querySelector('#xn-nut').disabled && document.querySelector('#xn-ma').value === ''));
  kiem('đang nhớ: ô Environment name vẫn hiện, có nút Forget code cạnh chỗ ô mã', await jk.evaluate(() => !document.querySelector('#xn-o').closest('label').hidden && document.querySelector('#xn-ma').closest('label').nextElementSibling.querySelector('button').textContent === 'Forget code'));
  if (ANH) await (await jk.$('#xn')).screenshot({ path: ANH + '/3-trigger-ma-nho.png' });
  await jk.click('#xn-nut');
  const het2 = Date.now() + 15000; while (soJk() < 2 && Date.now() < het2) await ngu(200);
  kiem('Trigger lần 2 (mã nhớ) tới Jenkins giả', soJk() === 2, soJk());
  kiem('lô 2 chạy xong', await choLo());

  // các trang khác cũng thấy đang nhớ
  await cho(sm, () => typeof MA_NHO !== 'undefined' && MA_NHO.nho === true, 8000, 'Secret biết đang nhớ');
  const o3 = await sm.evaluate(oMa);
  kiem('Secret đang nhớ: sáu ô mã ẩn, có Code confirmed', o3.length === 6 && o3.every((x) => x[1] && x[2]), JSON.stringify(o3));
  if (ANH) { await moMan('secret'); await sm.click('.nav button[data-man=dien]'); await ngu(500); const the = await sm.$('#dn-ma'); const c2 = the && await the.evaluateHandle((o) => o.closest('.j-the'));
    if (c2) await c2.asElement().screenshot({ path: ANH + '/4b-secret-dang-nho.png' }).catch((e) => console.log('    (ảnh Secret: ' + e.message.split('\n')[0] + ')')); }
  await moMan('cai-dat');
  await cho(cd, () => /^Code confirmed until \d\d:\d\d\.$/.test(document.querySelector('#ma-nho-cd').textContent) && !document.querySelector('#ma-nho-quen').hidden, 8000, 'Setup ghi giờ');
  kiem('Setup đang nhớ: ghi Code confirmed until HH:MM. và có nút Forget code', await cd.evaluate(() => /^Code confirmed until \d\d:\d\d\.$/.test(document.querySelector('#ma-nho-cd').textContent) && !document.querySelector('#ma-nho-quen').hidden),
    await cd.evaluate(() => document.querySelector('#ma-nho-cd').textContent));
  kiem('Setup đang nhớ: ô Current code để đổi mã không bao giờ bị ẩn theo mã nhớ', await cd.evaluate(() => !document.querySelector('#ma-cu').hasAttribute('data-ma') && !document.querySelector('#l-cu').hidden));
  if (ANH) await (await cd.$('#c-ma')).screenshot({ path: ANH + '/4-setup-dang-nho.png' });

  // Forget code ở Setup: mọi trang hiện lại ô mã
  await cd.click('#ma-nho-quen');
  await cho(cd, () => document.querySelector('#ma-nho-cd').textContent === '' && document.querySelector('#ma-nho-quen').hidden, 5000, 'Setup quên');
  kiem('Forget code: cầu quên (/ma/nho)', (await fetch(URL_ + '/ma/nho').then((r) => r.json())).nho === false);
  kiem('Forget code ở Setup: Jenkins hiện lại hai ô mã', await cho(jk, () => [...document.querySelectorAll('input[data-ma]')].every((o) => !o.closest('label').hidden), 5000, 'Jenkins hiện ô'));
  kiem('Forget code ở Setup: Secret hiện lại mọi ô mã', await cho(sm, () => [...document.querySelectorAll('input[data-ma]')].every((o) => !o.closest('label').hidden), 5000, 'Secret hiện ô'));
  await moMan('jenkins');
  kiem('lập kế hoạch lần 3 sau Forget code', await lap());
  await jk.fill('#xn-o', 'PREPROD');
  kiem('sau Forget code: gõ tên env mà chưa gõ mã thì nút khoá lại', await jk.evaluate(() => document.querySelector('#xn-nut').disabled && !document.querySelector('#xn-ma').closest('label').hidden));
  if (ANH) await (await jk.$('#xn')).screenshot({ path: ANH + '/5-sau-forget-code.png' });

  // trang sửa tay gửi mã rỗng: cầu từ chối, Jenkins giả không nhận gì
  const kh = await post('/ke-hoach', { env: 'PREPROD', repo: [await jk.evaluate(() => document.querySelector('#ds input[type=checkbox]').value)], param: [] });
  const r = await post('/chay', { ma: kh.ma, xac_nhan: 'PREPROD', ma_xn: '' });
  kiem('POST /chay mã rỗng khi cầu đã quên: từ chối Type the confirmation code.', r.loi === 'Type the confirmation code.' && r.giu === true, JSON.stringify(r));
  await ngu(1500);
  kiem('Jenkins giả không nhận lần trigger mã rỗng', soJk() === 2, soJk());
  kiem('không có lỗi JS trên trang', loi.length === 0, loi.join(' | '));
  await c.close();
  await b.close().catch(() => {});
  console.log(`e2e_ma_nho.cjs: ${hong} HONG`);
  process.exit(hong ? 1 : 0);
})().catch((e) => { console.log('HONG AC-184 lỗi kịch bản: ' + e.message); process.exit(1); });

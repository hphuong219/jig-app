// AC-190 (FR-92): Fill secrets báo field mã đọc không có mặc định; kết quả Compare with code tách theo chế độ. Bấm thật trên Chrome headless
// của Mac (CDP, nối vào, không launch) vào cầu thử E2E_URL với dữ liệu giả của tests/e2e_secret.sh. Không bao giờ trỏ cầu thật 8301.
// Luồng: Fill prod → bộ lọc Fields the code needs có ORD_PII_ENCRYPTION_KEY chip đỏ → Compare prod chế độ main: tiêu đề vs main, ô đếm field
// không mặc định → Save ORD_PII_ENCRYPTION_KEY giả (tự so lại chế độ build) → Compare build: vs latest build (uses preprod build), kết quả build
// → quay lại main: vẫn kết quả main cũ 13:43. ANH=<thư mục> nhận ảnh.
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = (process.env.E2E_URL || '').replace(/\/$/, ''), MA = process.env.MA || '', ANH = process.env.ANH || '', CDP = process.env.CDP || '';
if (!URL_ || /:8301\b/.test(URL_) || !MA || !CDP) { console.log('VO thiếu E2E_URL, MA, CDP hoặc đang trỏ cầu thật'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0;
const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} AC-190 ${ten}${dung || !them ? '' : '  (' + String(them).slice(0, 400) + ')'}`); if (!dung) hong++; return dung; };
// CSP của cầu cấm unsafe-eval nên không dùng waitForFunction: hỏi lặp bằng evaluate
const cho = async (fr, fn, ms, ten, arg) => { const het = Date.now() + ms; while (Date.now() < het) { if (await fr.evaluate(fn, arg).catch(() => false)) return true; await ngu(150); } console.log('    (chờ quá hạn: ' + ten + ')'); return false; };
setTimeout(() => { console.log('HONG AC-190 hết giờ'); process.exit(3); }, 180000).unref();

const hangDn = () => [...document.querySelectorAll('#dn-ds .truong')].filter((r) => r.offsetParent).map((r) => [r.firstChild.textContent, [...r.querySelectorAll('.nhan-t span')].map((s) => s.textContent + '|' + s.className)]);
const oDc = () => [...document.querySelectorAll('#dc-o .o')].map((o) => o.querySelector('b').textContent + ' ' + o.querySelector('span').textContent);
const dongDc = (r) => { const th = [...document.querySelectorAll('#dc thead th')].map((x) => x.textContent), t = [...document.querySelectorAll('#dc tbody tr')].find((x) => x.firstChild.textContent === r);
  return t ? Object.fromEntries(th.map((h, i) => [h, t.children[i] ? t.children[i].textContent : ''])) : null; };

(async () => {
  const b = await chromium.connectOverCDP(CDP);
  const c = await b.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'light' });
  const p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(e.message));
  await p.goto(URL_ + '/');
  await cho(p, () => !!document.querySelector('aside a[data-man=secret]'), 15000, 'thanh bên');
  await p.click('aside a[data-man=secret]'); await ngu(800);
  const sm = p.frames().find((f) => new URL(f.url()).pathname === '/secret');
  kiem('mở được trang Secret', !!sm);
  // FR-101: các ô chọn env riêng (#dn-seg, #dc-seg) đã ẩn, chọn env bằng thanh Environment dùng chung #env-chung.
  await cho(sm, () => typeof veDn === 'function' && !!document.querySelector('#env-chung [data-env]'), 15000, 'Secret nạp xong');

  // ── Fill prod ──
  await sm.click('.nav [data-man=dien]');
  await sm.click('#env-chung [data-env=prod]');
  await cho(sm, () => document.querySelectorAll('#dn-ds .truong').length > 0, 10000, 'Fill có field');
  await sm.selectOption('#dn-loc', 'can'); await ngu(300);
  const can = await sm.evaluate(hangDn);
  const pii = can.find((h) => h[0] === 'ORD_PII_ENCRYPTION_KEY');
  kiem('Fill prod, bộ lọc Fields the code needs: có ORD_PII_ENCRYPTION_KEY', !!pii, JSON.stringify(can));
  kiem('ORD_PII_ENCRYPTION_KEY có đúng một chip đỏ "code needs, no default"', !!pii && pii[1].length === 1 && pii[1][0] === 'code needs, no default|kq nang', JSON.stringify(pii));
  kiem('ORD_FLAG có trong tệp mà rỗng: chip empty và code needs, no default', can.some((h) => h[0] === 'ORD_FLAG' && h[1].includes('code needs, no default|kq nang')), JSON.stringify(can));
  kiem('bộ lọc không có field đã có giá trị hay field có mặc định', !can.some((h) => ['ORD_REGION', 'DB_URL', 'HTTP_TIMEOUT'].includes(h[0])), JSON.stringify(can));
  const dau = await sm.evaluate(() => document.querySelector('#dn-ds .dn-the[aria-label=order-fulfilment] .dn-dem').textContent);
  kiem('đầu thẻ order-fulfilment đếm 2 need a value', /2 need a value/.test(dau), dau);
  const demDn = await sm.evaluate(() => document.querySelector('#dn-dem').textContent);
  kiem('dòng đếm ghi nhãn lấy từ Compare vs main 13:43 (tệp cũ prod.json)', /tags from Compare vs main, 2026-11-18 13:43/.test(demDn), demDn);
  if (ANH) await p.screenshot({ path: ANH + '/1-fill-prod-code-needs.png' });
  await sm.selectOption('#dn-loc', 'het'); await ngu(300);
  const het = await sm.evaluate(hangDn);
  kiem('Tất cả field: HTTP_TIMEOUT có mặc định không bị báo cần', het.some((h) => h[0] === 'HTTP_TIMEOUT' && !h[1].some((x) => /code needs/.test(x))), JSON.stringify(het));
  const thuTu = het.filter((h) => h[1].some((x) => /^code needs/.test(x))).map((h) => h[0]);
  kiem('field cần lên đầu nhóm', het.findIndex((h) => h[0] === 'ORD_FLAG') < het.findIndex((h) => h[0] === 'DB_URL') && het.findIndex((h) => h[0] === 'ORD_PII_ENCRYPTION_KEY') < het.findIndex((h) => h[0] === 'HTTP_TIMEOUT'), JSON.stringify(het.map((h) => h[0])) + ' cần: ' + thuTu);
  if (ANH) await p.screenshot({ path: ANH + '/2-fill-prod-tat-ca.png' });

  // ── Compare prod, chế độ main (tệp cũ) ──
  await sm.click('.nav [data-man=doi-chieu]');
  await sm.click('#env-chung [data-env=prod]'); await ngu(300);
  const nhanBuild = await sm.evaluate(() => document.querySelector('#dc-ref option[value=build]').textContent);
  kiem('prod: Latest build of the environment (uses preprod build)', nhanBuild === 'Build running on PROD (uses preprod build)', nhanBuild);
  await sm.selectOption('#dc-ref', 'main');
  await cho(sm, () => /^vs main/.test(document.querySelector('#dc-dem').textContent), 10000, 'tiêu đề vs main');
  const tdMain = await sm.evaluate(() => document.querySelector('#dc-dem').textContent);
  kiem('tiêu đề Compare ghi vs main, lúc so 13:43, khoảng ngày commit', tdMain === 'vs main · aws_secrets_prod.json · compared 2026-11-18 13:43 · commits 2026-11-10 to 2026-11-17', tdMain);
  const oMain = await sm.evaluate(oDc);
  kiem('ô tổng có 2 Fields not set, code has no default', oMain.includes('2 Fields not set, code has no default'), JSON.stringify(oMain));
  const dMain = await sm.evaluate(dongDc, 'order-fulfilment');
  kiem('hàng order-fulfilment: cột No default 2, Commit abc1234 · 2026-11-17', !!dMain && dMain['No default'] === '2' && dMain.Commit === 'abc1234 · 2026-11-17', JSON.stringify(dMain));
  if (ANH) await p.screenshot({ path: ANH + '/3-compare-prod-vs-main.png' });

  // ── Save ORD_PII_ENCRYPTION_KEY giả ở Fill: cầu tự so lại chế độ build ──
  await sm.click('.nav [data-man=dien]'); await ngu(300);
  await sm.fill('[aria-label="ORD_PII_ENCRYPTION_KEY in order-fulfilment"]', 'gia-khoa-e2e-190');
  await sm.fill('#dn-ma', MA); await ngu(200);
  kiem('FR-101: chưa đăng nhập PROD thì Save to file khoá', await sm.evaluate(() => document.querySelector('#dn-nut').disabled));
  await sm.evaluate(() => window.ppDangNhap(null));
  await cho(sm, () => !document.querySelector('#dn-nut').disabled, 15000, 'FR-101: đăng nhập PROD xong thì Save mở lại');
  await sm.click('#dn-nut');
  await cho(sm, () => /Fields saved to aws_secrets_prod\.json: 1/.test(document.querySelector('#dn-bao').textContent), 10000, 'Save xong');
  const baoLuu = await sm.evaluate(() => document.querySelector('#dn-bao').textContent);
  kiem('Save ghi 1 field và báo đang so lại với mã', /Fields saved to aws_secrets_prod\.json: 1\..*Comparing with code again\./.test(baoLuu), baoLuu);
  // Save chạy phép so build ở nền; sang Compare chờ nó xong (cầu ghi prod.build.json thì trang hết dòng Comparing)
  await sm.click('.nav [data-man=doi-chieu]'); await ngu(500);
  await cho(sm, () => !document.querySelector('#dc-nut').disabled && document.querySelector('#dc-bao').hidden, 30000, 'phép so build xong');
  await ngu(1500);
  const tdSau = await sm.evaluate(() => [document.querySelector('#dc-ref').value, document.querySelector('#dc-dem').textContent]);
  kiem('sau Save, ô Code còn main thì vẫn hiện kết quả main cũ 13:43 (không bị build đè)', tdSau[0] === 'main' && /^vs main · .* compared 2026-11-18 13:43/.test(tdSau[1]), JSON.stringify(tdSau));
  if (ANH) await p.screenshot({ path: ANH + '/4-sau-save-van-main.png' });

  // ── chế độ build ──
  await sm.selectOption('#dc-ref', 'build');
  await cho(sm, () => /^vs latest build/.test(document.querySelector('#dc-dem').textContent), 10000, 'tiêu đề vs latest build');
  const tdBuild = await sm.evaluate(() => document.querySelector('#dc-dem').textContent);
  kiem('chế độ build: tiêu đề vs latest build (uses preprod build), commits 2026-11-10 to 2026-11-15', /^vs latest build \(uses preprod build\) · aws_secrets_prod\.json · compared \d{4}-\d\d-\d\d \d\d:\d\d · commits 2026-11-10 to 2026-11-15$/.test(tdBuild), tdBuild);
  const dBuild = await sm.evaluate(dongDc, 'order-fulfilment');
  kiem('chế độ build: hàng order-fulfilment là kết quả build (fff9999, 1 field không mặc định)', !!dBuild && dBuild['No default'] === '1' && /^fff9999 · 2026-11-15/.test(dBuild.Commit), JSON.stringify(dBuild));
  if (ANH) await p.screenshot({ path: ANH + '/5-compare-prod-vs-build.png' });
  await sm.selectOption('#dc-ref', 'main');
  await cho(sm, () => /^vs main/.test(document.querySelector('#dc-dem').textContent), 10000, 'quay lại main');
  const dLai = await sm.evaluate(dongDc, 'order-fulfilment');
  kiem('quay lại main: vẫn kết quả main (abc1234, 2 field)', !!dLai && dLai['No default'] === '2' && /^abc1234/.test(dLai.Commit), JSON.stringify(dLai));
  await sm.click('#env-chung [data-env=uat]'); await ngu(300);
  const nhanUat = await sm.evaluate(() => document.querySelector('#dc-ref option[value=build]').textContent);
  kiem('env khác prod: nhãn build không có ghi chú preprod', nhanUat === 'Build running on UAT', nhanUat);

  // ── Fill theo kết quả mới hơn: build vừa so sau Save ──
  await sm.click('.nav [data-man=dien]'); await ngu(300);
  await cho(sm, () => /tags from Compare vs latest build/.test(document.querySelector('#dn-dem').textContent), 10000, 'Fill tự nạp lại sau phép so build');
  const demSau = await sm.evaluate(() => document.querySelector('#dn-dem').textContent);
  kiem('Fill dùng kết quả mới hơn: vs latest build sau Save', /tags from Compare vs latest build \(uses preprod build\), \d{4}-/.test(demSau), demSau);
  if (ANH) await p.screenshot({ path: ANH + '/6-fill-theo-build-moi-hon.png' });
  // ── Lỗi 1.17: env chưa có tệp, Fetch xong vào Fill secrets thì vẫn thấy «No secret file». Skill AWS SM giả (tests/e2e_secret.sh). ──
  await sm.click('#env-chung [data-env=sit]'); await sm.click('.nav [data-man=dien]');
  await cho(sm, () => /No secret file for sit yet/.test(document.querySelector('#dn-ds').textContent), 10000, 'Fill SIT chưa có tệp');
  await sm.click('.nav [data-man=fetch]'); await sm.click('#do');
  await cho(sm, () => !document.querySelector('#f2').hidden && !!document.querySelector('#profile option'), 15000, 'Find profiles giả');
  await sm.click('#lap'); await cho(sm, () => !document.querySelector('#f3').hidden, 15000, 'danh sách key giả');
  await sm.fill('#xn-o', 'sit'); await cho(sm, () => !document.querySelector('#xn-nut').disabled, 5000, 'Fetch mở');
  await sm.click('#xn-nut'); await cho(sm, () => { const b = document.querySelector('#bao3'); return /^bao (ok|nang)$/.test(b.className) && !/^(Account|Fetching)/.test(b.textContent); }, 20000, 'Fetch xong');
  const baoFetch = await sm.evaluate(() => [document.querySelector('#bao3').className, document.querySelector('#bao3').textContent]);
  kiem('Fetch SIT giả xong không lỗi', baoFetch[0] === 'bao ok', JSON.stringify(baoFetch));
  await sm.click('.nav [data-man=dien]'); await sm.selectOption('#dn-loc', 'het');
  await cho(sm, () => document.querySelectorAll('#dn-ds .truong').length > 0, 10000, 'Fill có field của tệp vừa Fetch');
  const sauFetch = await sm.evaluate(() => [[...document.querySelectorAll('#dn-ds .truong')].map((r) => r.firstChild.textContent).join(','), document.querySelector('#dn-dem').textContent]);
  const dcSit = await sm.evaluate(() => [document.querySelector('#dc-dem').textContent, document.querySelector('#dc-bao') ? document.querySelector('#dc-bao').textContent : '']);
  kiem('Fetch xong, mở Fill secrets thấy field của tệp vừa Fetch, trước khi phép so sau Fetch xong', sauFetch[0] === 'FETCH_GIA_A,FETCH_GIA_B' && /^aws_secrets_sit\.json · fields: 2$/.test(sauFetch[1]), JSON.stringify([sauFetch, dcSit]));
  if (ANH) await p.screenshot({ path: ANH + '/7-fill-sau-fetch.png' });
  kiem('trang không có lỗi JS', loi.length === 0, loi.join(' | '));
  await c.close(); await b.close().catch(() => {});
  process.exit(hong ? 1 : 0);
})().catch((e) => { console.log('HONG AC-190 ' + e.message); process.exit(1); });

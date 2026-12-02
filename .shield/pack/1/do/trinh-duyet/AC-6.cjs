// AC-6: bấm chuột thật tại đúng toạ độ nút và phím thật. FR-21: lần hai trong 600 ms bị bỏ qua, Enter xác nhận, Esc huỷ, ở mọi thao tác cần xác nhận.
const { chay, ngu, xa, tt, nha, NS, fs } = require('./_lib.cjs');
const DIR = `${NS}.AC-6`, MS = [0, 120, 250, 400, 540];
chay('AC-6', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('srv', `rm -rf ${DIR}`));
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}; printf 'mot\\nhai\\n' > ${DIR}/a.conf`);
  const CONF = `${nha('srv')}/${DIR}/a.conf`;
  const x = await mo(); await x.moHost('srv'); const { p, k } = x;
  await x.moTep(CONF); await x.vaoTep(); await p.keyboard.type('#sua'); await ngu(150);
  const conChu = async () => (await k.locator('.trang.hien').count()) === 1 && (await x.chuTep()).includes('#sua');
  const X_ = k.locator('#tabs .tab[aria-selected="true"] button.tab-x');
  for (const ms of MS) { await x.bamHai(X_, ms); await ngu(100); kiem(`bấm đúp × cách ${ms} ms giữ tab`, await conChu()); await p.keyboard.press('Escape'); await ngu(100); }
  kiem('Esc trả nhãn nút ×', !(await X_.textContent()).includes('Discard?'), await X_.textContent());
  const lai = x.nut('Reload from Host');
  for (const ms of MS) { await x.bamHai(lai, ms); await ngu(300); kiem(`bấm đúp Lấy bản trên Host cách ${ms} ms giữ chữ`, await conChu()); await p.keyboard.press('Escape'); await ngu(100); }
  kiem('Esc trả nhãn Reload from Host', await x.nut('Reload from Host').count() === 1);
  // Ghi đè
  fs.appendFileSync(CONF, '#xa\n'); await x.luu();
  kiem('điều kiện đo: đang xung đột', (await x.tti()).includes('Changed on the Host'), await x.tti());
  const de = x.nut('Overwrite');
  for (const ms of MS) { await x.bamHai(de, ms); await ngu(500); kiem(`bấm đúp Ghi đè cách ${ms} ms không ghi`, fs.readFileSync(CONF, 'utf8').includes('#xa')); await p.keyboard.press('Escape'); await ngu(100); }
  // Bàn phím: Esc huỷ, Enter xác nhận khi đã qua 600 ms
  const lanDe = k.locator('.trang.hien .trang-dau button', { hasText: /Overwrite|Click again/ });
  await lanDe.click(); await ngu(100); await p.keyboard.press('Escape'); await ngu(800);
  kiem('Ghi đè: Esc huỷ', fs.readFileSync(CONF, 'utf8').includes('#xa') && await x.nut('Overwrite').count() === 1);
  await lanDe.click(); await ngu(200); await p.keyboard.press('Enter'); await ngu(700);
  kiem('Ghi đè: Enter trong 600 ms bị bỏ qua', fs.readFileSync(CONF, 'utf8').includes('#xa'));
  await p.keyboard.press('Enter'); await ngu(900);
  kiem('Ghi đè: Enter sau 600 ms ghi', !fs.readFileSync(CONF, 'utf8').includes('#xa') && fs.readFileSync(CONF, 'utf8').includes('#sua'), (await x.tti()));
  await x.vaoTep(); await p.keyboard.type('#nua'); await ngu(150);
  const lai2 = k.locator('.trang.hien .trang-dau button', { hasText: /Reload from Host|Discard changes/ });
  await lai2.click(); await ngu(100); await p.keyboard.press('Escape'); await ngu(200);
  kiem('Lấy bản trên Host: Esc huỷ', (await x.chuTep()).includes('#nua'));
  await lai2.click(); await ngu(750); await p.keyboard.press('Enter'); await ngu(900);
  kiem('Lấy bản trên Host: Enter sau 600 ms lấy bản', !(await x.chuTep()).includes('#nua'));
  // Cmd+W trên tab chưa lưu
  await x.vaoTep(); await p.keyboard.type('#ba'); await ngu(150);
  await x.bam('Meta+KeyW', 120); await x.bam('Meta+KeyW', 120);
  kiem('Cmd+W hai lần nhanh không đóng tab chưa lưu', await k.locator('#tabs .tab').count() === 2);
  await p.keyboard.press('Escape'); await ngu(200);
  kiem('Cmd+W: Esc huỷ', await k.locator('#tabs .tab').count() === 2 && !(await X_.textContent()).includes('Discard?'));
  await x.vaoTep(); await x.bam('Meta+KeyW', 750); await p.keyboard.press('Enter'); await ngu(400);
  kiem('Cmd+W: Enter sau 600 ms đóng tab', await k.locator('#tabs .tab').count() === 1);
  // Tab terminal
  await x.bam('Meta+KeyT', 1200); await k.locator('#ttabs .ttab').nth(1).waitFor({ timeout: 5000 });
  const dem = () => k.locator('#ttabs .ttab').count();
  const xt = k.locator('#ttabs .ttab').nth(1).locator('.tab-x');
  for (const ms of [0, 250, 540]) { await x.bamHai(xt, ms); await ngu(500); kiem(`bấm đúp × tab terminal cách ${ms} ms giữ tab`, await dem() === 2); await p.keyboard.press('Escape'); await ngu(150); }
  await xt.click(); await ngu(100); await p.keyboard.press('Escape'); await ngu(900); kiem('tab terminal: Esc huỷ', await dem() === 2);
  await xt.click(); await ngu(750); await p.keyboard.press('Enter'); await ngu(900); kiem('tab terminal: Enter sau 600 ms đóng', await dem() === 1);
  // Ngắt Phiên
  const ngat = k.locator('#t-ngat');
  for (const ms of MS) { await x.bamHai(ngat, ms); await ngu(500); kiem(`bấm đúp Ngắt cách ${ms} ms giữ Phiên`, (await tt()).phien.srv != null); await p.keyboard.press('Escape'); await ngu(150); }
  await ngat.click(); await ngu(100); await p.keyboard.press('Escape'); await ngu(700);
  kiem('Ngắt: Esc huỷ', (await ngat.textContent()) === 'Disconnect', await ngat.textContent());
  // Ngắt từ Bảng lệnh, đúng đường dùng bàn phím: Esc phải huỷ, Enter phải xác nhận, và không được rơi xuống máy xa.
  const f = await x.doiTerm('srv');
  await f.evaluate(() => window.__gia.nghe());
  const lenh = async () => { await x.bam('Meta+Shift+KeyP', 300); await p.keyboard.type('Disconnect Session'); await ngu(200); await p.keyboard.press('Enter'); await ngu(250); };
  await lenh();
  kiem('Bảng lệnh Ngắt: đang hỏi xác nhận', (await ngat.textContent()).includes('Click again'), await ngat.textContent());
  await p.keyboard.press('Escape'); await ngu(250);
  kiem('Bảng lệnh Ngắt: Esc huỷ ngay', (await ngat.textContent()) === 'Disconnect', await ngat.textContent());
  await ngu(3200); await f.evaluate(() => window.__gia.nghe());
  await lenh(); await ngu(600); await p.keyboard.press('Enter'); await ngu(900);
  const lot = await f.evaluate(() => window.__gia.doc()).catch(() => '');
  kiem('Bảng lệnh Ngắt: Enter không rơi xuống máy xa', lot === '', JSON.stringify(lot));
  kiem('Bảng lệnh Ngắt: Enter sau 600 ms ngắt Phiên', (await tt()).phien.srv == null);
  await ngu(3000);
  // Bấm chuột lần hai sau 600 ms vẫn phải ngắt được
  await x.moHost('srv'); await ngat.click(); await ngu(750); await ngat.click(); await ngu(1000);
  kiem('Ngắt: bấm lần hai sau 600 ms thì ngắt', (await tt()).phien.srv == null);
});

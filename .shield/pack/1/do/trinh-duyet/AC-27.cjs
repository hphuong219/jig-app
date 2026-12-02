// AC-27, FR-20 trên Linux thật: mỗi tab một shell, tối đa 6, đóng tab đầu, dấu đứt theo tab, Ngắt không để lại gì.
const { chay, ngu, xa, sh, tt, tmuxS, T, NS, fs, post } = require('./_lib.cjs');
const DIR = `${NS}.AC-27`;
const song = () => xa('lnx', `ps -u thu -o stat=,tty=,comm= | awk '$1 !~ /^Z/ && $2 != "?"' | wc -l`).trim();
chay('AC-27', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('lnx', `rm -rf ${DIR}`));
  xa('lnx', `rm -rf ${DIR}; mkdir ${DIR}`);
  const x = await mo(); await x.moHost('lnx'); const { p, k } = x;
  const so = () => k.locator('#ttabs .ttab').count();
  const doi = async (n) => { for (let i = 0; i < 40 && await so() !== n; i++) await ngu(200); return await so() === n; };
  const chon = () => k.locator('#ttabs .ttab[aria-selected="true"] .tab-ten').textContent();
  kiem('Phiên mở có một tab, tab cuối không có nút đóng', await doi(1) && await k.locator('#ttabs .tab-x').count() === 0);
  await x.go(`echo $$ > ${DIR}/t1`);
  for (let i = 2; i <= 6; i++) { await x.bam('Meta+KeyT', 1300); kiem(`Cmd+T mở tab ${i}`, await doi(i) && await chon() === `Terminal ${i}`, await chon()); await x.go(`echo $$ > ${DIR}/t${i}`, 500); }
  const vo = [1, 2, 3, 4, 5, 6].map((i) => xa('lnx', `cat ${DIR}/t${i}`).trim());
  kiem('mỗi tab một shell riêng', new Set(vo).size === 6, vo.join(' '));
  await x.bam('Meta+KeyT', 900);
  kiem('tab thứ 7 bị từ chối và báo', await so() === 6 && (await k.locator('#bao').textContent()).includes('6 terminals'), await k.locator('#bao').textContent());
  await p.reload(); await p.waitForSelector('#ssh-khung iframe'); await ngu(2000);
  await x.bam('Meta+KeyO', 300); await p.keyboard.type('lnx'); await ngu(200); await p.keyboard.press('Enter'); await x.doiTerm('lnx'); await ngu(1000);
  kiem('tải lại cửa sổ vẫn đủ 6 tab', await doi(6));
  // Đóng tab đầu, là tab đã dựng kết nối
  const dongDau = k.locator('#ttabs .ttab').first().locator('.tab-x');
  await dongDau.click(); await ngu(750); await dongDau.click(); kiem('đóng tab đầu', await doi(5));
  await ngu(800); await k.locator('#ttabs .tab-ten').nth(1).click(); await ngu(700);
  await x.go(`echo $$ > ${DIR}/sau`, 800);
  kiem('tab khác vẫn sống đúng shell cũ sau khi đóng tab đầu', xa('lnx', `cat ${DIR}/sau`).trim() === vo[2], xa('lnx', `cat ${DIR}/sau`).trim());
  kiem('Phiên không báo đứt', !(await tt()).phien.lnx.dut);
  // Đứt một tab: shell của tab đó chết bất thường.
  await x.go('kill -9 $$', 1500); for (let i = 0; i < 40 && !(await tt()).phien.lnx.dut; i++) await ngu(250);
  let tabs = (await tt()).phien.lnx.tabs; console.log('  ' + JSON.stringify(tabs));
  kiem('một tab đứt: đúng một dấu đứt', tabs.filter((t) => t.dut).length === 1, String(tabs.filter((t) => t.dut).length));
  for (let i = 0; i < 30 && await k.locator('#ttabs .ttab.dut').count() !== 1; i++) await ngu(200);
  kiem('một tab đứt: chỉ tab đó đỏ', await k.locator('#ttabs .ttab.dut').count() === 1);
  await k.locator('#t-noi').click(); await ngu(3000);
  tabs = (await tt()).phien.lnx.tabs; kiem('Reconnect đưa tab đó về', tabs.length === 5 && tabs.every((t) => !t.dut));
  await k.locator('#ttabs .tab-ten').nth(2).click(); await ngu(700); await x.go(`echo $$ > ${DIR}/sau2`, 800);
  kiem('Reconnect không đụng tab còn sống', xa('lnx', `cat ${DIR}/sau2`).trim() === vo[3], xa('lnx', `cat ${DIR}/sau2`).trim());
  // Đứt cả kết nối: master chết, mọi tab có dấu
  await x.go(`pkill -9 -u thu sshd`, 300);
  for (let i = 0; i < 40 && !(await tt()).phien.lnx.tabs.every((t) => t.dut); i++) await ngu(250);
  tabs = (await tt()).phien.lnx.tabs; kiem('đứt kết nối: mỗi tab một dấu đứt', tabs.length === 5 && tabs.every((t) => t.dut), String(tabs.filter((t) => t.dut).length));
  for (let i = 0; i < 40 && await k.locator('#ttabs .ttab.dut').count() !== 5; i++) await ngu(200);
  await k.locator('#t-noi').click(); await ngu(9000);
  tabs = (await tt()).phien.lnx.tabs; kiem('Reconnect đưa cả năm tab về', tabs.every((t) => !t.dut), JSON.stringify(tabs.map((t) => t.dut)));
  await x.go('echo NOI-LAI', 900); const f = await x.doiTerm('lnx'); kiem('gõ được sau khi nối lại', (await x.man(f)).includes('\nNOI-LAI'));
  // Ngắt
  await post('/ssh/tat', { host: 'lnx' }); await ngu(1800);
  kiem('Ngắt xong không còn shell nào trên Host', song() === '0', song());
  kiem('Ngắt xong không còn dấu đứt', fs.readdirSync(`${T}/dk`).filter((d) => d.startsWith('dut-web-lnx')).length === 0);
  let con = true; try { sh(`${T}/ssh-test -o ControlPath=${T}/dk/%n -O check lnx 2>/dev/null`); } catch { con = false; } kiem('Ngắt xong master đã dừng', !con);
  kiem('Ngắt xong không còn phiên tmux', !tmuxS('ls').includes('web-lnx'));
}, { han: 220000 });

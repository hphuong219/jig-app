// FR-24: Reveal phải đúng thư mục của tab đang chọn hoặc báo không đọc được, kể cả sau khi một tab vừa nối lại làm shell của nó mới hơn tab sau.
const { chay, ngu, xa, tt } = require('./_lib.cjs');
chay('X-san.cwd-sau-noi-lai', async ({ mo, kiem }) => {
  const x = await mo(); await x.moHost('lnx'); const { p, k } = x; await x.hienNav();
  await x.go('cd /tmp'); await x.bam('Meta+KeyT', 1300); await x.go('cd /etc');
  await x.bam('Meta+Shift+BracketLeft', 900); await x.go('kill -9 $$', 1200);
  for (let i = 0; i < 40 && !(await tt()).phien.lnx.dut; i++) await ngu(250);
  kiem('điều kiện đo: tab 1 đứt riêng', (await tt()).phien.lnx.tabs.filter((t) => t.dut).length === 1);
  for (let i = 0; i < 40 && !await k.locator('#t-noi').isVisible(); i++) await ngu(200);
  await k.locator('#t-noi').click(); await ngu(3500);
  await x.go('cd /var'); await ngu(300);
  await x.bam('Meta+Shift+KeyL', 1200); await ngu(600);
  const d = await x.duong(), bao = await k.locator('#bao').textContent();
  console.log(`  tab 1 ở /var, Cây tệp: ${d}, báo: ${bao}`);
  kiem('Cây tệp tới đúng /var hoặc báo không đọc được, không được nhảy sang thư mục của tab khác', d === '/var' || (!!bao && d !== '/etc'), d);
});

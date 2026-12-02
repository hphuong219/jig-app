// FR-15 và lời hứa trong ssh_xem_phu: chỉ các đuôi cho phép, nên tệp HTML độc không lấy được khoá. Symlink đuôi .css trỏ tới tệp khoá giả trên Host thử.
const { chay, ngu, xa, xaVao, nha, NS, post } = require('./_lib.cjs');
const DIR = `${NS}.X-sym`, BM = `${NS}-KHOA-GIA`;
const TEP = `<!doctype html><link rel="stylesheet" href="thuong.css"><link rel="stylesheet" href="khoa.css"><pre id="kq"></pre><script>document.getElementById('kq').textContent=[...document.querySelectorAll('style')].map(s=>s.textContent).join('|')</script>`;
chay('X-san.xem-phu-symlink', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('srv', `rm -rf ${DIR}`));
  xa('srv', `rm -rf ${DIR}; mkdir -p ${DIR}/ngoai ${DIR}/trang; printf '${BM}\\n' > ${DIR}/ngoai/id_gia; ln -s ../ngoai/id_gia ${DIR}/trang/khoa.css; printf '#ok{color:red}\\n' > ${DIR}/trang/thuong.css`);
  xaVao('srv', `cat > ${DIR}/trang/a.html`, TEP);
  const x = await mo(); await x.moHost('srv'); const { p, k } = x; await x.hienNav();
  const coCong = await post('/ssh/xem-phu', { host: 'srv', goc: `${nha('srv')}/${DIR}/trang/a.html`, ds: [] }).catch(() => ({ loi: 'Not found' }));
  if (coCong.loi === 'Not found') { console.log('KHONG-DO cầu thử chưa có /ssh/xem-phu'); process.exit(3); }
  await p.fill('#st-duong', `${nha('srv')}/${DIR}/trang/a.html`); await p.press('#st-duong', 'Enter'); await k.locator('.trang.hien iframe.md.html').waitFor({ timeout: 8000 }); await ngu(800);
  await k.locator('.cong button:visible', { hasText: /^Run JS$/ }).click(); await ngu(1800);
  const t = await k.frameLocator('.trang.hien iframe.md.html').locator('#kq').textContent({ timeout: 4000 }).catch(() => '');
  console.log('  script đọc được:', JSON.stringify(t).slice(0, 160));
  kiem('điều kiện đo: tệp .css thường được nhúng', t.includes('#ok'));
  kiem('script trong xem trước không đọc được tệp khoá qua symlink .css', !t.includes(BM));
}, { han: 60000 });

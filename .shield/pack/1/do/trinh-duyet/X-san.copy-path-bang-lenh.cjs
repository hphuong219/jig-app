// FR-4, FR-19: Bảng lệnh chạy được mọi việc trong Phụ lục A. Lệnh Copy Path chạy từ Bảng phải chép mục đang chọn trong Cây tệp, như phím Option+Cmd+C.
const { chay, ngu, xa, nha, NS } = require('./_lib.cjs');
const DIR = `${NS}.X-copy`;
chay('X-san.copy-path-bang-lenh', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('lnx', `rm -rf ${DIR}`));
  xa('lnx', `rm -rf ${DIR}; mkdir ${DIR}; printf 'a\\n' > ${DIR}/a.conf`);
  const D = `${nha('lnx')}/${DIR}`; const x = await mo({ chep: true }); await x.moHost('lnx'); const { p } = x; await x.hienNav();
  await p.fill('#st-duong', D); await p.press('#st-duong', 'Enter'); await x.doiDuong(D); await ngu(600);
  const cuoi = () => p.evaluate(() => window.__chep.at(-1));
  await p.locator('#st-ds .st-hang', { hasText: 'a.conf' }).first().focus(); await x.bam('Meta+Alt+KeyC', 300);
  kiem('điều kiện đo: phím chép đúng mục đang chọn', await cuoi() === `${D}/a.conf`, await cuoi());
  await p.evaluate(() => { window.__chep.length = 0; });
  await p.locator('#st-ds .st-hang', { hasText: 'a.conf' }).first().focus(); await x.bam('Meta+Shift+KeyP', 300); await p.keyboard.type('Copy Path'); await ngu(200); await p.keyboard.press('Enter'); await ngu(400);
  kiem('Copy Path từ Bảng lệnh chép mục đang chọn trong Cây tệp', await cuoi() === `${D}/a.conf`, await cuoi());
}, { han: 60000 });

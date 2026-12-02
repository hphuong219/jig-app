// AC-24, FR-12: danh sách có trần 20000, hết giờ thì báo và giữ phần đã có. Tệp thật trên sshd cục bộ, Host chậm thật trên Linux qua lệnh find giả trong PATH.
const { chay, ngu, xa, xaVao, sh, nha, NS, T, giaLenh, boGia } = require('./_lib.cjs');
const DIR = `${NS}.AC-24`;
chay('AC-24', async ({ mo, kiem, sauCung }) => {
  sauCung(() => { xa('srv', `rm -rf ${DIR}`); xa('lnx', `rm -rf ${DIR}`); boGia(); });
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}; cd ${DIR}; seq -f 'tep%05g.txt' 1 20100 | xargs touch; mkdir .git node_modules; touch .git/khong-duoc.txt node_modules/khong-duoc.txt`, 60000);
  const D = `${nha('srv')}/${DIR}`;
  const conLai = xa('srv', `cd ${DIR}; find . \\( -name .git -o -name node_modules \\) -prune -o -type f -print | tail -n 1`).trim().replace('./', '');
  const x = await mo(); await x.moHost('srv'); const { p } = x; await x.hienNav();
  await p.fill('#st-duong', D); await p.press('#st-duong', 'Enter'); await x.doiDuong(D); await ngu(600);
  const ds = () => p.locator('#bang-ds').innerText();
  const doiXong = async () => { for (let i = 0; i < 60 && /Listing files|Searching/.test(await ds()); i++) await ngu(200); };
  await x.bam('Meta+KeyP', 300); await doiXong(); await ngu(300);
  kiem('quá trần: báo bị cắt', /Too many results/.test(await ds()), (await ds()).split('\n').pop());
  const n = await p.locator('.bang-dong').count(); kiem('danh sách không rỗng', n > 0, String(n));
  await p.keyboard.type('tep00001'); await ngu(300);
  kiem('lọc trong danh sách đã có', await p.locator('.bang-dong').count() === 1 && /Too many results/.test(await ds()));
  await p.fill('#bang-o', ''); await p.keyboard.type(conLai); await ngu(400);
  const v = await ds(); console.log(`  gõ tên ngoài trần ${conLai}: ${JSON.stringify(v).slice(0, 120)}`);
  kiem('tên nằm ngoài trần: không được nói không có mà không báo danh sách bị cắt', /Too many results/.test(v) || (await p.locator('.bang-dong').count()) > 0, v.replace(/\n/g, ' '));
  await p.keyboard.press('Escape'); await ngu(300); await x.c.close();
  // Host chậm: find in được một phần rồi treo.
  xa('lnx', `rm -rf ${DIR}; mkdir ${DIR}; cd ${DIR}; touch mot.conf hai.conf ba.conf`);
  giaLenh('find', '#!/bin/sh\n/usr/bin/find "$@"\nexec sleep 100\n');
  const y = await mo(); await y.moHost('lnx'); await y.hienNav();
  const q = y.p, DL = `${nha('lnx')}/${DIR}`;
  await q.fill('#st-duong', DL); await q.press('#st-duong', 'Enter'); await y.doiDuong(DL); await ngu(500);
  const luc = Date.now(); await y.bam('Meta+KeyP', 300);
  const ds2 = () => q.locator('#bang-ds').innerText();
  for (let i = 0; i < 180 && /Listing files/.test(await ds2()); i++) await ngu(250);
  const giay = (Date.now() - luc) / 1000; await ngu(300); const v2 = await ds2();
  console.log(`  sau ${giay.toFixed(1)} s: ${JSON.stringify(v2).slice(0, 150)}`);
  kiem('tự dừng quanh 30 giây', giay > 28 && giay < 34, `${giay.toFixed(1)} s`);
  kiem('hết giờ thì báo', /Stopped after 30 seconds/.test(v2), v2.replace(/\n/g, ' '));
  kiem('hết giờ giữ phần đã có', await q.locator('.bang-dong').count() === 3, String(await q.locator('.bang-dong').count()));
  await q.keyboard.press('Escape'); await ngu(300);
  boGia();
});

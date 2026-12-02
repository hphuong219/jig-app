// AC-12, FR-13: xem khác biệt thật. Chỉ ra dòng của Host, dòng đang sửa, phần đó phải đọc được trong khung nhìn.
const { chay, ngu, xa, xaVao, nha, NS } = require('./_lib.cjs');
const DIR = `${NS}.AC-12`;
const DAI = 'x'.repeat(600);
chay('AC-12', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('lnx', `rm -rf ${DIR}`));
  xa('lnx', `rm -rf ${DIR}; mkdir ${DIR}`);
  xaVao('lnx', `cat > ${DIR}/a.conf`, 'dong 1\ndong 2\ndong 3\ndong 4\ndong 5\n');
  xaVao('lnx', `cat > ${DIR}/crlf.txt`, 'mot\r\nhai\r\n');
  xaVao('lnx', `cat > ${DIR}/dai.conf`, `${DAI}A\nsau\n`);
  const D = `${nha('lnx')}/${DIR}`; const x = await mo(); await x.moHost('lnx'); const { p, k } = x;
  await x.moTep(`${D}/a.conf`); await x.vaoTep(); await p.keyboard.type('# sửa của tôi'); await ngu(200);
  xa('lnx', `sed -i 's/dong 2/dong hai cua host/' ${DIR}/a.conf`); await x.luu(1200);
  kiem('xung đột báo đúng', (await x.tti()).includes('Changed on the Host'), await x.tti());
  await x.nut('Show diff').click(); await k.locator('.trang.hien .khac').waitFor({ timeout: 4000 }); await ngu(200);
  const chu = await k.locator('.trang.hien .khac').innerText();
  console.log('  ' + JSON.stringify(chu).slice(0, 240));
  kiem('thấy dòng của Host', /^- dong hai cua host$/m.test(chu));
  kiem('thấy dòng đang sửa', /^\+ .*# sửa của tôi/m.test(chu));
  kiem('hai phía có màu riêng', await k.locator('.trang.hien .khac .cu').count() > 0 && await k.locator('.trang.hien .khac .moi').count() > 0);
  kiem('xem khác biệt không làm mất chữ, chưa ghi gì', (await x.chuTep()).includes('# sửa của tôi') && !xa('lnx', `cat ${DIR}/a.conf`).includes('sửa của tôi'));
  await x.nut('Show diff').click(); await ngu(300); kiem('bấm lần nữa đóng khung khác biệt', await k.locator('.trang.hien .khac').count() === 0);
  // CRLF: không được báo mọi dòng đều khác
  await x.moTep(`${D}/crlf.txt`); await x.vaoTep(); await p.keyboard.type('ba'); await ngu(200);
  xa('lnx', `printf 'mot\\r\\nhai\\r\\nhost\\r\\n' > ${DIR}/crlf.txt`); await x.luu(1200);
  await x.nut('Show diff').click(); await k.locator('.trang.hien .khac').waitFor({ timeout: 4000 }); await ngu(200);
  const c2 = await k.locator('.trang.hien .khac').innerText();
  kiem('CRLF chỉ hiện dòng khác thật', !/^[-+] mot/m.test(c2) && /^- host/m.test(c2), JSON.stringify(c2).slice(0, 160));
  // Dòng dài: chỗ khác nằm ở cuối dòng, phải đọc được trong khung nhìn
  await x.moTep(`${D}/dai.conf`); await k.locator('.trang.hien .cm-content').click(); await p.keyboard.press('Meta+ArrowDown'); await p.keyboard.type('edit'); await ngu(200);
  xa('lnx', `sed -i 's/xA$/xB/' ${DIR}/dai.conf`); await x.luu(1200);
  await x.nut('Show diff').click(); await k.locator('.trang.hien .khac').waitFor({ timeout: 4000 }); await ngu(300);
  const hop = await k.locator('.trang.hien .khac').evaluate((n) => { const a = n.getBoundingClientRect(), b = n.closest('.trang').getBoundingClientRect(); return { phai: Math.round(a.right), khung: Math.round(b.right), rong: Math.round(a.width), cuonNgang: n.scrollWidth > n.clientWidth }; });
  kiem('dòng dài: khung khác biệt không tràn ra ngoài tab', hop.phai <= hop.khung + 1, JSON.stringify(hop));
  const ed = await k.locator('.trang.hien .cm-hop').boundingBox();
  kiem('dòng dài: trình soạn vẫn còn chỗ để so', ed && ed.width > 200, JSON.stringify(ed));
  // Tệp bị xoá trong lúc xem khác biệt: báo được
  await x.nut('Show diff').click(); await ngu(200); xa('lnx', `rm ${DIR}/dai.conf`); await x.nut('Show diff').click(); await ngu(900);
  kiem('tệp mất khi xem khác biệt: có báo, chữ còn', (await x.tti()).length > 0 && (await x.chuTep()).includes('edit') && await k.locator('.trang.hien .khac').count() === 0, await x.tti());
});

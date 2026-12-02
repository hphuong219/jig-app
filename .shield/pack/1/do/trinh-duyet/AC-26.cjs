// AC-26, FR-19: chuột phải thật, phím Option+Cmd+C thật qua CDP. Clipboard được thay bằng stub để không đè clipboard của máy; nhánh AppKit trong app không đo được ở đây.
const { chay, ngu, xa, nha, NS } = require('./_lib.cjs');
const DIR = `${NS}.AC-26`;
chay('AC-26', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('lnx', `rm -rf ${DIR}`));
  xa('lnx', `rm -rf ${DIR}; mkdir -p ${DIR}/con; printf 'a\\n' > "${DIR}/tệp a.conf"; printf 'h\\n' > ${DIR}/.an`);
  const D = `${nha('lnx')}/${DIR}`; const x = await mo({ chep: true }); const f = await x.moHost('lnx'); const { p } = x; await x.hienNav();
  await p.fill('#st-duong', D); await p.press('#st-duong', 'Enter'); await x.doiDuong(D); await ngu(600);
  const cuoi = () => p.evaluate(() => window.__chep.at(-1));
  const hang = (t) => p.locator('#st-ds .st-hang', { hasText: t }).first();
  await hang('tệp a.conf').click({ button: 'right' }); await ngu(250);
  kiem('chuột phải vào tệp hiện Copy Path', await p.locator('#menu-cay').isVisible() && (await p.locator('#menu-cay').innerText()).includes('Copy Path'));
  await p.click('#menu-chep'); await ngu(250);
  kiem('chép đường dẫn đầy đủ của tệp', await cuoi() === `${D}/tệp a.conf`, await cuoi());
  kiem('menu đóng và có báo đã chép', !await p.locator('#menu-cay').isVisible() && (await p.locator('.bao-nho').last().textContent()).includes('Copied'));
  await hang('con/').click({ button: 'right' }); await ngu(250); await p.keyboard.press('Enter'); await ngu(250);
  kiem('chuột phải vào thư mục, Enter chép không có gạch chéo cuối', await cuoi() === `${D}/con`, await cuoi());
  await hang('tệp a.conf').click({ button: 'right' }); await ngu(250); await p.keyboard.press('Escape'); await ngu(250);
  kiem('Esc đóng menu không chép', !await p.locator('#menu-cay').isVisible() && await cuoi() === `${D}/con`);
  await p.locator('#st-an').check(); await ngu(200);
  await hang('.an').focus(); await x.bam('Meta+Alt+KeyC', 300);
  kiem('Option+Cmd+C chép mục đang chọn, tệp ẩn', await cuoi() === `${D}/.an`, await cuoi());
  await hang('con/').focus(); await x.bam('Meta+Alt+KeyC', 300);
  kiem('Option+Cmd+C chép thư mục đang chọn', await cuoi() === `${D}/con`, await cuoi());
  // Di chuyển bằng mũi tên trong Cây tệp rồi lấy đường dẫn
  await x.bam('Meta+Shift+KeyE', 400); await p.keyboard.press('ArrowDown'); await ngu(100); await x.bam('Meta+Alt+KeyC', 300);
  const ten = await p.evaluate(() => document.activeElement.dataset.duong);
  kiem('Option+Cmd+C theo mục đang chọn bằng bàn phím', !!ten && await cuoi() === ten, `${ten} | ${await cuoi()}`);
  kiem('không có lỗi JS', x.loi.length === 0, x.loi.join(' | ').slice(0, 200));
});

// AC-31, FR-13: mở nhiều Tab tệp thật tràn dải tab. Đo hộp thật của tab đang chọn sau khi cuộn mượt đã xong.
const { chay, ngu, xa, nha, NS } = require('./_lib.cjs');
const DIR = `${NS}.AC-31`;
chay('AC-31', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('srv', `rm -rf ${DIR}`));
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}; cd ${DIR}; for i in $(seq 10 27); do echo x > tep-co-ten-kha-dai-so-$i.conf; done`);
  const x = await mo(); await x.moHost('srv'); const { p, k } = x; await x.hienNav(); const D = `${nha('srv')}/${DIR}`;
  await p.fill('#st-duong', D); await p.press('#st-duong', 'Enter'); await x.doiDuong(D); await ngu(500);
  const trong = () => k.locator('#tabs').evaluate((h) => { const a = h.getBoundingClientRect(), b = h.querySelector('.tab[aria-selected="true"]').getBoundingClientRect(); return { dung: b.left >= a.left - 1 && b.right <= a.right + 1, tran: h.scrollWidth > h.clientWidth, a: [a.left, a.right].map(Math.round), b: [b.left, b.right].map(Math.round) }; });
  const hang = await p.locator('#st-ds .st-hang').all(); let sai = 0;
  for (const r of hang) { await r.click(); await ngu(650); const t = await trong(); if (!t.dung) { sai++; console.log('  lệch', JSON.stringify(t)); } }
  const t0 = await trong(); kiem('điều kiện đo: dải tab đang tràn', t0.tran, JSON.stringify(t0));
  kiem('mở lần lượt 18 tab: tab mới luôn thấy', sai === 0, `sai ${sai}`);
  sai = 0; for (let i = 0; i < 20; i++) { await x.bam('Control+Tab', 1300); const t = await trong(); if (!t.dung) { sai++; console.log('  lệch Ctrl+Tab', i, JSON.stringify(t)); } } kiem('Ctrl+Tab qua mọi tab: luôn thấy', sai === 0, `sai ${sai}`);
  sai = 0; for (let i = 0; i < 7; i++) { await x.bam('Control+Shift+Tab', 1300); const t = await trong(); if (!t.dung) { sai++; console.log('  lệch Ctrl+Shift+Tab', i, JSON.stringify(t)); } } kiem('Ctrl+Shift+Tab: luôn thấy', sai === 0, `sai ${sai}`);
  await p.keyboard.press('Control+Tab'); for (let i = 0; i < 4; i++) await p.keyboard.press('Control+Tab'); await ngu(900);
  kiem('Ctrl+Tab liên tiếp nhanh: tab cuối cùng thấy', (await trong()).dung, JSON.stringify(await trong()));
  // Chọn tab tận cuối rồi đổi bề ngang
  await p.locator('#st-ds .st-hang').last().click(); await ngu(800);
  kiem('tab cuối đang thấy trước khi đổi cỡ', (await trong()).dung);
  await p.setViewportSize({ width: 900, height: 800 }); await ngu(900);
  let t = await trong(); kiem('thu nhỏ cửa sổ: tab đang chọn vẫn thấy', t.dung, JSON.stringify(t));
  await p.setViewportSize({ width: 1280, height: 800 }); await ngu(700);
  await p.locator('#st-ds .st-hang').last().click(); await ngu(800);
  await x.bam('Meta+KeyB', 800); await x.bam('Meta+KeyB', 900);
  t = await trong(); kiem('ẩn hiện thanh bên: tab đang chọn vẫn thấy', t.dung, JSON.stringify(t));
  // Đóng tab
  await p.locator('#st-ds .st-hang').nth(5).click(); await ngu(700);
  await x.bam('Meta+KeyW', 800); kiem('đóng tab: tab đang chọn mới vẫn thấy', (await trong()).dung);
  // Hàng nút hiện thêm làm dải tab hẹp lại: nút Reconnect, nhãn đứt
  kiem('không có lỗi JS', x.loi.length === 0, x.loi.join(' | ').slice(0, 200));
}, { han: 150000 });

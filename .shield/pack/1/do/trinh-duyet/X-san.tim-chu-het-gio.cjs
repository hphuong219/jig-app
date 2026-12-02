// FR-14: Cmd+Shift+F hết giờ mà chưa có dòng nào, Bảng phải nói là đã dừng, không được nói không có kết quả. Treo thật bằng FIFO với grep macOS.
const { chay, ngu, xa, nha, NS } = require('./_lib.cjs');
const DIR = `${NS}.X-tim`, Q = `${NS}-khong-co`;
chay('X-san.tim-chu-het-gio', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('srv', `rm -rf ${DIR}`));
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}; printf 'chu\\n' > ${DIR}/a.txt; mkfifo ${DIR}/z-fifo`);
  const x = await mo(); await x.moHost('srv'); await x.hienNav(); const { p } = x, D = `${nha('srv')}/${DIR}`;
  await p.fill('#st-duong', D); await p.press('#st-duong', 'Enter'); await x.doiDuong(D); await ngu(500);
  const ds = () => p.locator('#bang-ds').innerText();
  const luc = Date.now(); await x.bam('Meta+Shift+KeyF', 300); await p.keyboard.type(Q); await p.keyboard.press('Enter'); await ngu(600);
  for (let i = 0; i < 180 && /Searching/.test(await ds()); i++) await ngu(250);
  const g = (Date.now() - luc) / 1000, v = await ds(); console.log(`  sau ${g.toFixed(1)} s: ${JSON.stringify(v)}`);
  kiem('điều kiện đo: tìm chạy tới hết giờ', g > 28, `${g.toFixed(1)} s`);
  kiem('hết giờ mà chưa có dòng nào: báo đã dừng sau 30 giây', /Stopped after 30 seconds/.test(v), v.replace(/\n/g, ' '));
  kiem('không nói dứt khoát là không có kết quả', !/^No matches\.?$/m.test(v), v.replace(/\n/g, ' '));
}, { han: 100000 });

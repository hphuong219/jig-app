// AC-11, FR-23 sau khi người dùng đổi mốc: đọc ServerAlive từ lệnh ssh thật của pane. Mạng im lặng ngắn thì shell sống tiếp, lâu hơn thì có dấu đứt.
const { chay, ngu, xa, sh, tmuxS, tt, T, NS, nha, conMac, fs } = require('./_lib.cjs');
const DIR = `${NS}.AC-11`, HAN_DUT = 5000;
chay('AC-11', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('srv', `rm -rf ${DIR}`));
  let dung = []; sauCung(() => dung.forEach((c) => { try { process.kill(+c, 'SIGCONT'); } catch {} }));
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}; printf 'mot\\n' > ${DIR}/a.conf`);
  const x = await mo(); const { p, k } = x; let f = await x.moHost('srv');
  const lenh = tmuxS('list-panes', '-a', '-F', '#{pane_start_command}');
  const iv = +(lenh.match(/ServerAliveInterval=(\d+)/) || [])[1], ct = +(lenh.match(/ServerAliveCountMax=(\d+)/) || [])[1];
  if (!iv || !ct) { console.log('KHONG-DO không đọc được ServerAlive'); process.exit(3); }
  const ngan = process.env.DO_THU ? 4 : iv * ct - 15, lau = iv * (ct + 1) + 10;
  console.log(`  ServerAliveInterval=${iv} ServerAliveCountMax=${ct}, im lặng ngắn ${ngan} s, phải báo đứt trong ${lau} s`);
  if (!process.env.DO_THU) { kiem('lệnh ssh chờ khoảng 2 phút trước khi bỏ kết nối', iv * ct >= 100, `${iv * ct} s`); kiem('mốc báo đứt không quá 2 phút 15 giây', lau <= 135, `${lau} s`); if (iv * ct < 100) return; }
  const dutDs = () => p.locator('.ssh-may[data-h="srv"] .cham.dut').count();
  const hanHien = async () => { const h = k.locator('#t-han'); return (await h.isVisible()) && (await h.textContent()).includes('disconnected') && await k.locator('#t-noi').isVisible(); };
  const noi = async () => { await k.locator('#t-noi').click(); await ngu(5000); };
  await x.hienNav();
  // Đứt rõ ràng, cắt ngay sau một nhịp hỏi trạng thái: đó là trường hợp xấu nhất của nhịp 5 giây.
  for (let i = 0; i < 2; i++) {
    await p.waitForResponse((r) => r.url().endsWith('/ssh/trang-thai'), { timeout: 12000 });
    const luc = Date.now(); conMac().forEach((c) => { try { process.kill(+c, 'SIGKILL'); } catch {} });
    await p.waitForSelector('.ssh-may[data-h="srv"] .cham.dut', { timeout: 15000 }).catch(() => {});
    const ms = Date.now() - luc;
    kiem(`đứt rõ ràng lần ${i}: Danh sách Host báo trong 5 giây`, await dutDs() === 1 && ms <= HAN_DUT, `${ms} ms`);
    kiem(`đứt rõ ràng lần ${i}: có nhãn và nút Reconnect`, await hanHien());
    const ten = sh(`ls ${T}/dk`).split('\n').filter((d) => d.startsWith('dut-web-srv%'));
    kiem(`đứt rõ ràng lần ${i}: dấu đứt theo pane`, ten.length === 1, ten.join(' '));
    await noi();
    kiem(`Reconnect lần ${i}: hết đỏ`, await dutDs() === 0 && !await k.locator('#t-noi').isVisible());
  }
  // Thanh bên ẩn và đang ở Tab tệp: vẫn thấy được
  await x.moTep(`${nha('srv')}/${DIR}/a.conf`); await x.vaoTep(); await p.keyboard.type('#giu'); await ngu(200);
  await x.bam('Meta+KeyB', 300);
  conMac().forEach((c) => { try { process.kill(+c, 'SIGKILL'); } catch {} });
  let thay = false; const l2 = Date.now(); for (let i = 0; i < 40 && !thay; i++) { thay = await hanHien(); if (!thay) await ngu(200); }
  kiem('thanh bên ẩn, đang ở Tab tệp: vẫn thấy báo đứt', thay, `${Date.now() - l2} ms`);
  kiem('chữ đang sửa còn sau khi đứt', (await x.chuTep()).includes('#giu'));
  await noi(); await x.bam('Meta+KeyB', 300);
  await x.vaoTep(); await x.luu(1200); kiem('Reconnect xong lưu được chữ đang sửa', xa('srv', `cat ${DIR}/a.conf`).includes('#giu'), await x.tti());
  await x.bam('Meta+KeyJ', 300); await k.locator('#tabs .tab-ten').first().click(); await ngu(600);
  f = await x.doiTerm('srv');
  await x.go(`echo $$ > ${DIR}/vo; (while :; do date +%s >> ${DIR}/nhip; sleep 1; done) &`, 900);
  const vo = xa('srv', `cat ${DIR}/vo`).trim();
  // Im lặng ngắn: shell phải sống tiếp, không có dấu đứt.
  dung = conMac(); const a = Date.now(); dung.forEach((c) => process.kill(+c, 'SIGSTOP'));
  let boiDo = false; while (Date.now() - a < ngan * 1000) { if (await dutDs()) boiDo = true; await ngu(1000); }
  dung.forEach((c) => { try { process.kill(+c, 'SIGCONT'); } catch {} }); dung = []; await ngu(4000);
  kiem(`im lặng ${ngan} s: không báo đứt`, !boiDo && await dutDs() === 0);
  await x.go(`echo SAU-IM-$$`, 1200);
  kiem(`im lặng ${ngan} s: vẫn đúng shell cũ gõ được`, (await x.man(f)).includes(`\nSAU-IM-${vo}`), vo);
  const n1 = +xa('srv', `wc -l < ${DIR}/nhip`).trim(); await ngu(2500); const n2 = +xa('srv', `wc -l < ${DIR}/nhip`).trim();
  kiem(`im lặng ${ngan} s: lệnh nền trên Host vẫn chạy`, n2 > n1, `${n1} -> ${n2}`);
  // Im lặng lâu: có dấu đứt và Danh sách Host báo.
  dung = conMac(); const b = Date.now(); dung.forEach((c) => process.kill(+c, 'SIGSTOP'));
  await p.waitForSelector('.ssh-may[data-h="srv"] .cham.dut', { timeout: (lau + 15) * 1000 }).catch(() => {});
  const ms = Date.now() - b;
  kiem('im lặng lâu: Danh sách Host báo đứt trong mốc', await dutDs() === 1 && ms <= lau * 1000, `${ms} ms, mốc ${lau} s`);
  kiem('im lặng lâu: có dấu đứt và nút Reconnect', await hanHien() && (await tt()).phien.srv.dut === true);
  dung.forEach((c) => { try { process.kill(+c, 'SIGKILL'); } catch {} }); dung = [];
  await noi(); f = await x.doiTerm('srv'); await x.vaoTep().catch(() => {});
  kiem('nối lại sau im lặng lâu: hết đỏ', await dutDs() === 0);
}, { han: 450000 });

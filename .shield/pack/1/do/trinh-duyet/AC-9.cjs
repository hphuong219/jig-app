// AC-9, FR-13: ghi xong mà mất phản hồi thật, cắt ssh đúng lúc ghi trên Host. Đo trên cả sshd cục bộ và Linux thật.
const { chay, ngu, xa, xaVao, sh, nha, tt, NS, fs, catKhiGhi } = require('./_lib.cjs');
const DIR = `${NS}.AC-9`;
const noi = async (x) => { const n = x.k.locator('#t-noi'); for (let i = 0; i < 60 && !await n.isVisible(); i++) await ngu(250); if (!await n.isVisible()) throw new Error('không thấy nút Reconnect'); await n.click(); await ngu(4500); };
const mot = async (mo, kiem, h) => {
  const tep = `${nha(h)}/${DIR}/a.conf`;
  xa(h, `rm -rf ${DIR}; mkdir ${DIR}`); xaVao(h, `cat > ${DIR}/a.conf`, 'dong dau\n' + 'noi dung\n'.repeat(90000));
  const x = await mo(); await x.moHost(h); await x.moTep(tep); await x.vaoTep(); await x.p.keyboard.type('#mot'); await ngu(200);
  const q = await catKhiGhi(h, tep); await x.luu(2500); const tt1 = await x.tti(); q.kill();
  const dinh = xa(h, `tail -c 5 ${DIR}/a.conf`, 20000).includes('#mot');
  console.log(`  ${h}: sau khi cắt, trạng thái "${tt1}", trên Host có bản mới: ${dinh}`);
  if (/^Saved/.test(tt1) || !dinh) { await x.c.close(); return 'lai'; }
  kiem(`${h}: lần lưu mất phản hồi báo lỗi, không báo xung đột`, tt1.length > 0 && !/Changed on the Host/.test(tt1), tt1);
  await noi(x);
  await x.luu(1500);
  kiem(`${h}: lưu lại đúng bản đã ghi không báo xung đột`, /^Saved/.test(await x.tti()), await x.tti());
  await x.vaoTep(); await x.p.keyboard.type('#hai'); await ngu(200); await x.luu(1500);
  kiem(`${h}: sửa tiếp rồi lưu không báo xung đột`, /^Saved/.test(await x.tti()), await x.tti());
  kiem(`${h}: Host có bản mới nhất`, xa(h, `tail -c 5 ${DIR}/a.conf`, 20000).includes('#hai'));
  // Mất phản hồi lần nữa, rồi người khác sửa: phải báo xung đột, không được ghi đè.
  await x.vaoTep(); await x.p.keyboard.type('#ba'); await ngu(200);
  const q2 = await catKhiGhi(h, tep); await x.luu(2500); q2.kill(); await noi(x);
  xa(h, `printf '#nguoi-khac\\n' >> ${DIR}/a.conf`, 20000); await ngu(200);
  await x.vaoTep(); await x.p.keyboard.type('#bon'); await ngu(200); await x.luu(1500);
  kiem(`${h}: bản của người khác sau khi mất phản hồi vẫn báo xung đột`, (await x.tti()).includes('Changed on the Host'), await x.tti());
  kiem(`${h}: chữ người khác không bị ghi đè`, xa(h, `tail -c 13 ${DIR}/a.conf`, 20000).includes('#nguoi-khac'));
  await x.c.close(); return 'xong';
};
chay('AC-9', async ({ mo, kiem, sauCung }) => {
  sauCung(() => { xa('srv', `rm -rf ${DIR}`); xa('lnx', `rm -rf ${DIR}`); });
  for (const h of ['srv', 'lnx']) {
    let r = 'lai'; for (let i = 0; i < 3 && r === 'lai'; i++) { r = await mot(mo, kiem, h); await require('./_lib.cjs').post('/ssh/tat', { host: h }); await ngu(1500); }
    if (r === 'lai') { console.log('KHONG-DO không cắt kịp phản hồi'); process.exit(3); }
  }
}, { han: 300000 });

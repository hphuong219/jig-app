// AC-29, FR-10: đổi mốc qua Bảng lệnh thật, đọc han_phut và con_phut từ cầu.
const { chay, ngu, tt, post } = require('./_lib.cjs');
chay('AC-29', async ({ mo, kiem }) => {
  const x = await mo(); await x.moHost('lnx'); await x.moHost('srv'); const { p, k } = x;
  const moc = async (v) => { await x.bam('Meta+Shift+KeyP', 300); await p.keyboard.type('Set Session Timeout'); await ngu(200); await p.keyboard.press('Enter'); await ngu(350); await p.keyboard.type(String(v)); await p.keyboard.press('Enter'); await ngu(900); };
  await moc(8);
  let s = await tt();
  kiem('đổi mốc áp dụng cho Phiên đang chọn', s.phien.srv.han_phut === 480 && s.phien.srv.con_phut >= 478, JSON.stringify(s.phien.srv).slice(0, 110));
  kiem('Phiên khác đang mở giữ 4 giờ', s.phien.lnx.han_phut === 240, String(s.phien.lnx.han_phut));
  kiem('mặc định của cầu giữ 4 giờ', s.han_phut === 240, String(s.han_phut));
  kiem('báo mốc mới', (await k.locator('#bao').textContent()).includes('8 h'), await k.locator('#bao').textContent());
  await x.moHost('srv2'); s = await tt();
  kiem('Phiên mở sau dùng mặc định 4 giờ', s.phien.srv2.han_phut === 240, String(s.phien.srv2.han_phut));
  await post('/ssh/tat', { host: 'srv' }); await ngu(6500);
  await x.moHost('srv'); s = await tt();
  kiem('Ngắt rồi mở lại đúng Host đó về 4 giờ', s.phien.srv.han_phut === 240, String(s.phien.srv.han_phut));
  // Không cần khởi động lại, đổi lần nữa và rút ngắn
  await moc(0.25); s = await tt();
  kiem('đổi được xuống 15 phút', s.phien.srv.han_phut === 15 && s.phien.srv.con_phut <= 15, JSON.stringify(s.phien.srv.han_phut));
  await ngu(5500);
  kiem('còn dưới 30 phút: báo và cho gia hạn', await k.locator('#t-han').isVisible() && await k.locator('#t-them').isVisible(), await k.locator('#t-them').textContent());
  await k.locator('#t-them').click(); await ngu(900); s = await tt();
  kiem('gia hạn dùng mốc của Phiên này', s.phien.srv.han_phut === 15 && s.phien.lnx.han_phut === 240 && s.phien.srv2.han_phut === 240);
  // Giá trị sai
  await moc(25); s = await tt();
  kiem('mốc quá 24 giờ bị từ chối, giữ nguyên', s.phien.srv.han_phut === 15 && /0\.25 to 24/.test(await k.locator('#bao').textContent()), await k.locator('#bao').textContent());
});

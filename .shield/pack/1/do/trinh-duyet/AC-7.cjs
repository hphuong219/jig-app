// AC-7, FR-22: chuột thật lên Danh sách Host. Host bấm sau cùng là Host được chọn và chữ gõ đi vào đúng Host đó.
const { chay, ngu, tt, post } = require('./_lib.cjs');
chay('AC-7', async ({ mo, kiem }) => {
  const x = await mo(); const { p, c } = x;
  const nav = async () => { for (let i = 0; i < 6 && !await p.locator('.ssh-may[data-h="srv"]').isVisible(); i++) { await p.click('a[data-man=ssh]'); await ngu(600); } };
  const hien = () => p.evaluate(() => document.querySelector('.ssh-may[aria-current="true"]')?.dataset.h);
  const bam = (h) => p.click(`.ssh-may[data-h="${h}"]`);
  const cham = async (ms) => { await c.route('**/ssh/mo', async (r) => { await ngu(ms); r.continue(); }); return () => c.unroute('**/ssh/mo'); };
  const tatHet = async () => { for (const h of ['srv', 'srv2', 'lnx']) await post('/ssh/tat', { host: h }); await ngu(5500); };
  // Chữ phải vào Host đang hiện, và không được vào Host nào khác.
  const goVao = async (h) => { const hs = (await tt()).phien; const fs_ = {}; for (const t of Object.keys(hs)) fs_[t] = await x.doiTerm(t); await ngu(800); const m = `TOI-${Date.now() % 1000000}`; await p.keyboard.type(`echo ${m}\n`); await ngu(1000);
    const noi = []; for (const t of Object.keys(fs_)) if ((await x.man(fs_[t])).includes('\n' + m)) noi.push(t); console.log(`  chữ gõ tới: ${noi.join(',') || 'không Host nào'}, Host đang hiện: ${await hien()}`); return noi.length === 1 && noi[0] === h; };
  await nav();
  // Hai Host chưa mở, phản hồi Host đầu về sau khi đã bấm Host sau
  let bo = await cham(900); await bam('srv2'); await ngu(80); await bam('srv'); await ngu(3500); await bo();
  kiem('chưa mở: bấm srv2 rồi srv, chọn srv', await hien() === 'srv', await hien());
  kiem('chữ gõ vào srv', await goVao('srv'));
  await tatHet(); await nav();
  // Host đã mở, bấm Host mới đang mở dở rồi quay lại
  await bam('srv'); await x.doiTerm('srv'); await ngu(1000);
  bo = await cham(900); await bam('srv2'); await ngu(80); await bam('srv'); await ngu(3000); await bo();
  kiem('đã mở: bấm srv2 rồi về srv, ở lại srv', await hien() === 'srv', await hien());
  kiem('chữ gõ vào srv sau khi quay lại', await goVao('srv'));
  await tatHet(); await nav();
  // Ba Host chưa mở
  bo = await cham(700); await bam('srv'); await ngu(60); await bam('srv2'); await ngu(60); await bam('lnx'); await ngu(5000); await bo();
  kiem('ba Host: bấm srv, srv2, lnx, chọn lnx', await hien() === 'lnx', await hien());
  await tatHet(); await nav();
  // Bấm đúp một Host mới khi đang đứng ở Host khác: lần bấm sau cùng là chính Host đó.
  await bam('srv'); await x.doiTerm('srv'); await ngu(1000);
  await p.dblclick('.ssh-may[data-h="srv2"]'); await ngu(3500);
  kiem('bấm đúp srv2 khi đang ở srv, chọn srv2', await hien() === 'srv2', await hien());
  kiem('chữ gõ đi vào đúng Host đang hiện sau khi bấm đúp', await goVao(await hien()));
  await tatHet(); await nav();
  await bam('srv'); await x.doiTerm('srv'); await ngu(1000);
  bo = await cham(500); await bam('srv2'); await ngu(150); await bam('srv2'); await ngu(3000); await bo();
  kiem('bấm srv2 hai lần trong lúc đang mở, chọn srv2', await hien() === 'srv2', await hien());
});

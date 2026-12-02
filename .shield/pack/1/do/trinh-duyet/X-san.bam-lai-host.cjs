// FR-22, đo trên Chrome: bấm lại Host đang chọn ở Danh sách Host rồi gõ, chữ phải tới terminal của Host đó.
const { chay, ngu } = require('./_lib.cjs');
chay('X-san.bam-lai-host', async ({ mo, kiem }) => {
  const x = await mo(); const { p } = x; const a = await x.moHost('srv'); await x.hienNav();
  for (let i = 0; i < 3; i++) {
    await p.click('.ssh-may[data-h="srv"]'); await ngu(500);
    await p.keyboard.type(`echo LAI${i}\n`); await ngu(800);
    kiem(`bấm lại Host đang chọn lần ${i} rồi gõ, chữ tới terminal`, (await x.man(a)).includes(`\nLAI${i}`));
  }
});

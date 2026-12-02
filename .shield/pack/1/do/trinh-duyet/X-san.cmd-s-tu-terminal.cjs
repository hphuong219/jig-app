// FR-7, Phụ lục A: Tổ hợp có Cmd thuộc về app. Tab tệp chưa lưu, Panel terminal mở, con trỏ ở terminal, Cmd+S phải lưu tệp. Đo trên Chrome.
const { chay, ngu, xa, nha, NS } = require('./_lib.cjs');
const DIR = `${NS}.X-cmds`;
chay('X-san.cmd-s-tu-terminal', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('srv', `rm -rf ${DIR}`));
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}; printf 'mot\\n' > ${DIR}/a.conf`);
  const x = await mo(); const f = await x.moHost('srv'); const { p, k } = x;
  await x.moTep(`${nha('srv')}/${DIR}/a.conf`); await x.vaoTep(); await p.keyboard.type('#chua-luu'); await ngu(200);
  await x.bam('Meta+KeyJ', 600);
  await p.keyboard.type('echo TOI-PANEL\n'); await ngu(600);
  kiem('điều kiện đo: con trỏ ở terminal', (await x.man(f)).includes('\nTOI-PANEL'));
  await x.bam('Meta+KeyS', 1200);
  kiem('Cmd+S từ terminal lưu Tab tệp đang mở', xa('srv', `cat ${DIR}/a.conf`).includes('#chua-luu'), xa('srv', `cat ${DIR}/a.conf`).trim());
});

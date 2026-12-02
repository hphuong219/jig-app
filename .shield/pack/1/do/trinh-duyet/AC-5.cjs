// AC-5: focus thật của Chrome. Sau khi chuyển Host chữ đầu tiên phải tới đúng terminal, không bấm vào khung trước.
const { chay, ngu, NS } = require('./_lib.cjs');
chay('AC-5', async ({ mo, kiem }) => {
  const x = await mo(); const a = await x.moHost('srv'); const b = await x.moHost('srv2');
  const ae = (f) => f.evaluate(() => document.activeElement && document.activeElement.className);
  await x.go('PS1="$ "');
  const hostNut = (h) => x.p.click(`.ssh-may[data-h="${h}"]`);
  await x.hienNav();
  for (let i = 0; i < 4; i++) for (const [h, f] of [['srv', a], ['srv2', b]]) {
    await hostNut(h); await ngu(150);
    const dau = `Q${i}${h}`;
    await x.p.keyboard.type(`echo ${dau}\n`); await ngu(500);
    kiem(`bấm ${h} lần ${i} rồi gõ ngay: đủ chữ đầu`, (await x.man(f)).includes(`\n${dau}\n`), '');
  }
  for (const [h, f] of [['srv', a], ['srv2', b]]) {
    await x.bam('Meta+KeyO', 250); await x.p.keyboard.type(h); await ngu(150); await x.p.keyboard.press('Enter'); await ngu(200);
    await x.p.keyboard.type(`echo O${h}\n`); await ngu(500);
    kiem(`Cmd+O sang ${h} rồi gõ ngay`, (await x.man(f)).includes(`\nO${h}\n`));
    kiem(`con trỏ nằm ở ô nhập của xterm trên ${h}`, (await ae(f)) === 'xterm-helper-textarea', await ae(f));
  }
  // iframe.focus() từ cha: rơi xuống ô nhập chứ không dừng ở BODY.
  const e = await x.k.locator('#khung>iframe.hien').elementHandle();
  await b.evaluate(() => document.activeElement.blur());
  await e.evaluate((n) => { n.blur(); n.focus(); }); await ngu(150);
  kiem('iframe.focus() chuyển xuống ô nhập', (await ae(b)) === 'xterm-helper-textarea', await ae(b));
  await b.evaluate(() => document.activeElement.blur()); await ngu(50);
  kiem('điều kiện đo: con trỏ đã về BODY', (await b.evaluate(() => document.activeElement.tagName)) === 'BODY');
  await x.p.keyboard.type('echo BODY\n'); await ngu(500);
  kiem('phím rơi vào BODY của khung vẫn được đưa về ô nhập, phím sau tới terminal', /cho BODY|echo BODY/.test(await x.man(b)), '');
  await x.p.reload(); await x.p.waitForSelector('#ssh-khung iframe'); await ngu(2500);
  await x.bam('Meta+KeyO', 250); await x.p.keyboard.type('srv'); await ngu(150); await x.p.keyboard.press('Enter');
  const c = await x.doiTerm('srv'); await ngu(1000);
  await x.p.keyboard.type(`echo SAU-TAI\n`); await ngu(600);
  kiem('tải lại cửa sổ rồi chọn Host, gõ được ngay', (await x.man(c)).includes('\nSAU-TAI\n'));
});

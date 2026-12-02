// AC-2: phím thật qua CDP và insertText. Trình duyệt là Chrome, không phải WebKit.
const { chay, ngu, xa, NS } = require('./_lib.cjs');
const F = `${NS}.AC-2.txt`;
chay('AC-2', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('lnx', `rm -f ${F}`));
  const x = await mo(); const f = await x.moHost('lnx');
  await x.go('export LC_ALL=C.UTF-8; exec bash --norc'); await x.go('PS1="$ "');
  const cua = (s) => f.evaluate(() => window.__gia.doc()).then((d) => [d, d === s]);
  await f.evaluate(() => window.__gia.nghe());
  const chu = 'trinhduyet hunter ABC 123 ~!@';
  await x.p.keyboard.type(chu); await ngu(300);
  let [d, ok] = await cua(chu); kiem('phím thường tới terminal đúng một lần', ok, JSON.stringify(d));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200);
  await f.evaluate(() => window.__gia.nghe());
  for (const c of 'tiếng việt') { await x.p.keyboard.insertText(c); await ngu(20); }
  await ngu(300); [d, ok] = await cua('tiếng việt'); kiem('insertText không có keydown tới đúng một lần', ok, JSON.stringify(d));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200);
  await f.evaluate(() => window.__gia.nghe());
  const cdp = await x.c.newCDPSession(x.p);
  await cdp.send('Input.imeSetComposition', { text: 'ệ', selectionStart: 1, selectionEnd: 1 }); await ngu(60);
  await cdp.send('Input.insertText', { text: 'ệ' }); await ngu(300);
  [d, ok] = await cua('ệ'); kiem('tổ hợp bộ gõ thật của Chrome tới đúng một lần', ok, JSON.stringify(d));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200);
  await f.evaluate(() => { window.__gia.t().value = ''; window.__gia.nghe(); });
  // Sau một phím 229 bị chặn, phím thường phải trả về cho xterm.
  await f.evaluate(() => { const g = window.__gia; g.kd({ keyCode: 229, which: 229, key: 'a', code: 'KeyA' }); g.ip('insertText', 'a', 'a'); }); await ngu(50);
  await x.p.keyboard.type('bcd'); await ngu(300);
  [d, ok] = await cua('abcd'); kiem('phím thường sau phím 229 không gửi đôi', ok, JSON.stringify(d));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200);
  await x.p.keyboard.type(`printf '%s\\n' ${'x'.repeat(40)}y > ${F}\n`); await ngu(600);
  const t = xa('lnx', `cat ${F}`).trim(); kiem('gõ nhanh 40 ký tự: Host nhận đúng, không lặp không mất', t === 'x'.repeat(40) + 'y', t);
});

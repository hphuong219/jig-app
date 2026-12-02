// AC-23, sự kiện giả lập: phím Shift thật qua CDP, phím chữ đi qua bộ gõ là keyCode 229 rồi insertText. Đối chứng không có script.
const { chay, ngu, xa, NS } = require('./_lib.cjs');
const F = `${NS}.AC-23.txt`;
const goHoa = async (x, f, chu) => {
  await f.evaluate(() => { window.__gia.t().value = ''; window.__gia.nghe(); });
  await x.p.keyboard.down('Shift'); await ngu(20);
  let v = '';
  for (const c of chu) { v += c; await f.evaluate(([c1, v1]) => { const g = window.__gia; g.kd({ keyCode: 229, which: 229, key: c1, code: 'KeyA', shiftKey: true }); g.ip('insertText', c1, v1); }, [c, v]); await ngu(15); }
  await x.p.keyboard.up('Shift'); await ngu(120);
  return f.evaluate(() => window.__gia.doc());
};
chay('AC-23', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('lnx', `rm -f ${F}`));
  let x = await mo(); let f = await x.moHost('lnx');
  await x.go('export LC_ALL=C.UTF-8; exec bash --norc'); await x.go('PS1="$ "');
  await x.p.keyboard.type(`printf '%s\\n' `); await ngu(100);
  const n = await goHoa(x, f, 'ABCĐ');
  kiem('giữ Shift gõ qua bộ gõ tới terminal đúng một lần, sự kiện giả lập', n === 'ABCĐ', JSON.stringify(n));
  await f.evaluate(() => window.__gia.nghe());
  await x.p.keyboard.type('xyz'); await ngu(200);
  const sau = await f.evaluate(() => window.__gia.doc());
  kiem('phím thường sau đó trả lại cho xterm, không gửi đôi', sau === 'xyz', JSON.stringify(sau));
  await x.p.keyboard.type(` > ${F}\n`); await ngu(500);
  const t = xa('lnx', `cat ${F}`).trim(); kiem('Host nhận đúng chữ', t === 'ABCĐxyz', t);
  await f.evaluate(() => { window.__gia.t().value = ''; window.__gia.nghe(); });
  await x.p.keyboard.press('Shift+KeyQ'); await ngu(200);
  const q = await f.evaluate(() => window.__gia.doc()); kiem('Shift+chữ qua phím thường đúng một lần', q === 'Q', JSON.stringify(q));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200); await x.c.close();
  x = await mo({ imeSua: (m) => m.replace(/if \(chan229 && .*\n/, '\n') }); f = await x.moHost('lnx'); await x.p.keyboard.press('Control+KeyC'); await ngu(300);
  const d = await goHoa(x, f, 'ABC');
  kiem('đối chứng: bỏ nhánh tự gửi trong script thì chữ mất, phép đo có răng', d !== 'ABC', JSON.stringify(d));
  await x.p.keyboard.press('Control+KeyU');
});

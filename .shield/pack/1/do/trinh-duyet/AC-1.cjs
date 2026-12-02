// AC-1, sự kiện giả lập trên xterm thật, shell bash UTF-8 trên Host Linux. Đối chứng: cùng chuỗi sự kiện, không nạp terminal_ime.js.
const { chay, ngu, xa, NS } = require('./_lib.cjs');
const TU = [['việt', ['v', 'vi', 'vie', 'viê', 'viêt', 'việt']], ['đường', ['d', 'đ', 'đu', 'đư', 'đưo', 'đươ', 'đươn', 'đương', 'đường']], ['người', ['n', 'ng', 'ngu', 'ngư', 'ngưo', 'ngươ', 'ngươi', 'người']], ['toán', ['t', 'to', 'toa', 'toan', 'toán']], ['hoà', ['h', 'ho', 'hoa', 'hoà']]];
const F = `${NS}.AC-1.txt`;
const goTu = async (f, chuoi) => { for (const v of chuoi) { await f.evaluate((m) => window.__gia.thay(m), v); await ngu(15); } };
const lan = async (x, f) => {
  for (const [dung, chuoi] of TU) {
    xa('lnx', `rm -f ${F}`);
    await f.evaluate(() => { window.__gia.t().value = ''; }); await x.p.keyboard.type(`printf '%s\\n' `); await ngu(100);
    await f.evaluate(() => { window.__gia.t().value = ''; window.__gia.nghe(); });
    await goTu(f, chuoi); await ngu(150);
    const nhan = await f.evaluate(() => window.__gia.doc());
    await x.p.keyboard.type(` > ${F}\n`); await ngu(500);
    const thay = xa('lnx', `cat ${F} 2>/dev/null; true`).trim();
    console.log(`  ${dung}: tệp=${JSON.stringify(thay)} nhận=${JSON.stringify(nhan)}`);
    if (x.__ghi) x.__ghi(dung, thay);
  }
};
chay('AC-1', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('lnx', `rm -f ${F}`));
  let x = await mo(); let f = await x.moHost('lnx');
  await x.go('export LC_ALL=C.UTF-8; exec bash --norc'); await x.go('PS1="$ "');
  x.__ghi = (d, t) => kiem(`Telex ra đúng chữ ${d} trên Host, sự kiện giả lập`, t === d, t);
  await lan(x, f);
  // Hai từ cùng một ngữ cảnh ô nhập: phần đầu không được gửi lại.
  await f.evaluate(() => { window.__gia.t().value = ''; }); await x.p.keyboard.type(`printf '%s\\n' '`); await ngu(100);
  await f.evaluate(() => { window.__gia.t().value = ''; window.__gia.nghe(); });
  await goTu(f, ['v', 'vi', 'vie', 'viê', 'viêt', 'việt']);
  await f.evaluate(() => { const g = window.__gia; g.kd({ keyCode: 229, which: 229, key: ' ', code: 'Space' }); g.ip('insertText', ' ', 'việt '); });
  await goTu(f, ['việt n', 'việt na', 'việt nam']); await ngu(150);
  await x.p.keyboard.type(`' > ${F}\n`); await ngu(500);
  const hai = xa('lnx', `cat ${F}`).trim(); kiem('hai từ nối nhau trong một ô nhập, sự kiện giả lập', hai === 'việt nam', hai);
  await x.c.close();
  // Đối chứng: phép đo phải thấy khác khi thiếu script.
  x = await mo({ ime: false }); f = await x.moHost('lnx'); await x.p.keyboard.press('Control+KeyC'); await ngu(300);
  let sai = 0; x.__ghi = (d, t) => { if (t !== d) sai++; };
  await lan(x, f);
  kiem('đối chứng: thiếu terminal_ime.js thì chữ sai, phép đo có răng', sai > 0, `sai ${sai}/${TU.length}`);
});

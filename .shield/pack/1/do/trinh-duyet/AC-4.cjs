// AC-4: phím thật qua CDP trên xterm thật. Riêng nhánh phím 229 là sự kiện giả lập.
const { chay, ngu } = require('./_lib.cjs');
const DK = ['Backspace', 'Delete', 'Enter', 'Escape', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'F1', 'Control+KeyC', 'Control+KeyA', 'Control+KeyL', 'Control+KeyE'];
const BT = ['Shift', 'Control', 'Alt', 'CapsLock'];
chay('AC-4', async ({ mo, kiem }) => {
  const x = await mo(); const f = await x.moHost('lnx');
  await x.go('export LC_ALL=C.UTF-8; exec bash --norc'); await x.go('PS1="$ "');
  const con = async (k) => { await f.evaluate(() => { window.__gia.t().value = 'abc'; }); await x.p.keyboard.press(k); await ngu(60); return f.evaluate(() => window.__gia.t().value); };
  for (const k of DK) { const v = await con(k); kiem(`${k} xoá ngữ cảnh`, v === '', JSON.stringify(v)); }
  await x.p.keyboard.press('Control+KeyC'); await ngu(200);
  for (const k of BT) { await f.evaluate(() => { window.__gia.t().value = 'abc'; }); await x.p.keyboard.down(k); await ngu(40); const v = await f.evaluate(() => window.__gia.t().value); await x.p.keyboard.up(k); kiem(`${k} giữ ngữ cảnh`, v === 'abc', JSON.stringify(v)); }
  await f.evaluate(() => { window.__gia.t().value = ''; }); await x.p.keyboard.press('Control+KeyU'); await ngu(200);
  // Falsifier: sau Backspace Telex không được sửa theo chữ đã xoá.
  await x.p.keyboard.type('xy'); await ngu(100);
  await f.evaluate(() => { const g = window.__gia; g.t().value = ''; for (const v of ['v', 'vi', 'vie']) g.thay(v); }); await ngu(100);
  await x.p.keyboard.press('Backspace'); await ngu(150);
  const sauXoa = await f.evaluate(() => window.__gia.t().value);
  kiem('sau Backspace ô nhập trống, Telex không còn thấy chữ đã xoá', sauXoa === '', JSON.stringify(sauXoa));
  await f.evaluate(() => { const g = window.__gia; g.nghe(); g.thay('e'); g.thay('ê'); }); await ngu(900);
  const dong = await f.evaluate(() => { const b = window.term.buffer.active; return b.getLine(b.baseY + b.cursorY).translateToString(true); });
  kiem('Telex sau Backspace sửa đúng trên chữ mới, sự kiện giả lập', dong.endsWith('xyviê'), JSON.stringify(dong));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200);
  // Backspace đi qua bộ gõ: keyCode 229 và deleteContentBackward, đúng một lần xoá.
  await f.evaluate(() => { const g = window.__gia; g.t().value = ''; for (const v of ['a', 'ab', 'abc']) g.thay(v); g.nghe(); g.kd({ keyCode: 229, which: 229, key: 'Backspace', code: 'Backspace' }); g.ip('deleteContentBackward', null, 'ab'); }); await ngu(150);
  const nhan = await f.evaluate(() => window.__gia.doc());
  kiem('Backspace qua bộ gõ gửi đúng một lần xoá, sự kiện giả lập', nhan === '\x7f', JSON.stringify(nhan));
  await x.p.keyboard.press('Control+KeyU'); await ngu(100);
  await f.evaluate(() => { window.__gia.t().value = ''; window.__gia.nghe(); });
  await x.p.keyboard.press('Backspace'); await ngu(150);
  const that = await f.evaluate(() => window.__gia.doc());
  kiem('Backspace thật gửi đúng một lần xoá', that === '\x7f', JSON.stringify(that));
});

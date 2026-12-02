// AC-3, sự kiện giả lập: keydown 229 không composition dừng ở terminal_ime.js; đối chứng không có script thì xterm gửi lại ô nhập.
const { chay, ngu } = require('./_lib.cjs');
const dem = async (f) => {
  await f.evaluate(() => { const g = window.__gia, t = g.t(); window.__toi = 0; if (!window.__coNghe) { window.__coNghe = 1; t.addEventListener('keydown', () => { window.__toi++; }); } t.value = 'e'; g.nghe(); });
  await f.evaluate(() => { const g = window.__gia, t = g.t(); g.kd({ keyCode: 229, which: 229, key: 'e', code: 'KeyE' }); g.bi('insertText', 'ê'); t.value = 'ê'; }); await ngu(120);
  return f.evaluate(() => ({ nhan: window.__gia.doc(), toi: window.__toi }));
};
chay('AC-3', async ({ mo, kiem }) => {
  let x = await mo(); let f = await x.moHost('srv');
  const a = await dem(f);
  kiem('phím 229 không tới listener của ô nhập, sự kiện giả lập', a.toi === 0, JSON.stringify(a));
  kiem('xterm không gửi lại ô nhập khi độ dài không đổi, sự kiện giả lập', a.nhan === '', JSON.stringify(a));
  const b = await f.evaluate(() => { const g = window.__gia; window.__toi = 0; g.kd({ keyCode: 229, which: 229, key: 'e', code: 'KeyE', isComposing: true }); return window.__toi; });
  kiem('đang composition thì phím 229 vẫn tới xterm, sự kiện giả lập', b === 1, String(b));
  await x.p.keyboard.press('Control+KeyU'); await x.c.close();
  x = await mo({ ime: false }); f = await x.moHost('srv');
  const c = await dem(f);
  kiem('đối chứng: thiếu script thì xterm gửi lại ô nhập, phép đo có răng', c.toi === 1 && c.nhan !== '', JSON.stringify(c));
  await x.p.keyboard.press('Control+KeyU');
});

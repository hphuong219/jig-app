// AC-20: phím thật qua CDP ở từng frame. Ghi k mà frame báo lên Khung, chặn trước khi lệnh chạy để không gây tác dụng phụ.
const { chay, ngu, xa, xaVao, nha, NS } = require('./_lib.cjs');
const APP = [['Meta+Shift+KeyP', 'cmd+shift+p'], ['Meta+KeyO', 'cmd+o'], ['Meta+KeyB', 'cmd+b'], ['Meta+KeyJ', 'cmd+j'], ['Meta+Digit1', 'cmd+1'], ['Meta+Digit2', 'cmd+2'], ['Meta+Digit3', 'cmd+3'], ['Meta+KeyW', 'cmd+w'], ['Meta+Shift+KeyE', 'cmd+shift+e'], ['Control+Tab', 'ctrl+tab'], ['Control+Shift+Tab', 'ctrl+shift+tab'], ['Meta+KeyP', 'cmd+p'], ['Meta+Shift+KeyF', 'cmd+shift+f'], ['Meta+Alt+KeyC', 'cmd+alt+c'], ['Meta+Shift+KeyL', 'cmd+shift+l'], ['Meta+KeyT', 'cmd+t'], ['Meta+Shift+BracketLeft', 'cmd+shift+bracketleft'], ['Meta+Shift+BracketRight', 'cmd+shift+bracketright']];
const DIR = `${NS}.AC-20`;
chay('AC-20', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('srv', `rm -rf ${DIR}`));
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}; printf 'a\\nb\\n' > ${DIR}/a.conf; printf '# tieu de\\n\\nchu\\n' > ${DIR}/doc.md`);
  const x = await mo(); const f = await x.moHost('srv');
  const p = x.p, D = `${nha('srv')}/${DIR}`;
  const chan = (v) => p.evaluate((b) => { window.__k = []; window.__chan = b; if (!window.__coK) { window.__coK = 1; addEventListener('message', (e) => { if (e.data && e.data.jig === 'phim' && window.__chan) { window.__k.push(e.data.k); e.stopImmediatePropagation(); } }, true); } }, v);
  const quet = async (ten, cua) => {
    for (const [phim, k] of APP) { await chan(true); await p.keyboard.press(phim); await ngu(60); const got = await p.evaluate(() => window.__k.slice()); kiem(`${ten}: ${k} tới Khung đúng một lần`, got.length === 1 && got[0] === k, JSON.stringify(got)); }
    if (cua) await cua();
  };
  await chan(true);
  // Terminal, khác origin
  await f.evaluate(() => window.__gia.nghe());
  await quet('terminal');
  const lot = await f.evaluate(() => window.__gia.doc()); kiem('terminal: không byte nào của phím app lọt xuống máy xa', lot === '', JSON.stringify(lot));
  await p.keyboard.press('Meta+KeyK'); await ngu(40); await p.keyboard.press('Meta+KeyS'); await ngu(80);
  let g = await p.evaluate(() => window.__k.slice()); kiem('terminal: chuỗi Cmd+K Cmd+S', g.at(-1) === 'cmd+k cmd+s', JSON.stringify(g));
  await chan(true); await p.keyboard.press('Meta+KeyK'); await ngu(1700); await p.keyboard.press('Meta+KeyS'); await ngu(80);
  g = await p.evaluate(() => window.__k.slice()); kiem('terminal: quá 1,5 giây thì không còn là chuỗi', !g.includes('cmd+k cmd+s'), JSON.stringify(g));
  await chan(true); await p.keyboard.press('Meta+KeyK'); await ngu(40); await p.keyboard.press('KeyA'); await ngu(40); await p.keyboard.press('Meta+KeyS'); await ngu(80);
  g = await p.evaluate(() => window.__k.slice()); kiem('terminal: có phím chen giữa thì không còn là chuỗi', !g.includes('cmd+k cmd+s'), JSON.stringify(g));
  await p.keyboard.press('Control+KeyU'); await ngu(200);
  await chan(false);
  await x.bam('Meta+Shift+KeyP', 300); kiem('terminal: Cmd+Shift+P mở Bảng lệnh thật', await p.locator('#bang').isVisible()); await p.keyboard.press('Escape'); await ngu(300);
  await p.keyboard.press('Meta+KeyK'); await x.bam('Meta+KeyS', 300); kiem('terminal: Cmd+K Cmd+S mở bảng phím thật', await p.locator('#bang').isVisible() && (await p.locator('#bang-ds').textContent()).includes('⌘⇧P')); await p.keyboard.press('Escape'); await ngu(300);
  // Trình soạn
  await x.moTep(`${D}/a.conf`); await x.vaoTep(); await chan(true);
  await quet('trình soạn');
  await p.keyboard.press('Meta+KeyK'); await ngu(40); await p.keyboard.press('Meta+KeyS'); await ngu(80);
  g = await p.evaluate(() => window.__k.slice()); kiem('trình soạn: chuỗi Cmd+K Cmd+S', g.at(-1) === 'cmd+k cmd+s', JSON.stringify(g));
  await chan(false);
  // Ô đường dẫn của Cây tệp, ở trang trên cùng
  await p.locator('#st-duong').focus(); await chan(true); await quet('ô đường dẫn'); await chan(false);
  // Bảng lệnh đang mở
  await x.bam('Meta+Shift+KeyP', 300); await chan(true); await quet('ô Bảng lệnh'); await chan(false); await p.keyboard.press('Escape'); await ngu(300);
  // Jenkins, Secret: chỉ đặt focus, không bấm gì trên trang
  for (const [ten, phim, sel] of [['Jenkins', 'Meta+Digit1', '#jk-khung iframe'], ['Secret', 'Meta+Digit2', '#sm-khung iframe']]) {
    await x.bam(phim, 500);
    await p.evaluate((s) => document.querySelector(s).contentWindow.focus(), sel); await ngu(150);
    kiem(`${ten}: điều kiện đo, con trỏ ở trong khung`, await p.evaluate((s) => document.activeElement === document.querySelector(s), sel));
    await chan(true); await quet(ten); await chan(false);
  }
  await x.bam('Meta+Digit3', 500);
  // Khung xem Markdown: iframe sandbox
  await p.fill('#st-duong', `${D}/doc.md`); await p.press('#st-duong', 'Enter');
  await x.k.locator('.trang.hien iframe.md').waitFor({ timeout: 8000 }); await ngu(300);
  await x.k.frameLocator('.trang.hien iframe.md').locator('h1').click(); await ngu(150);
  await chan(true); await p.keyboard.press('Meta+Shift+KeyP'); await ngu(150);
  g = await p.evaluate(() => window.__k.slice()); await chan(false);
  kiem('khung xem Markdown: Cmd+Shift+P tới Khung, đo trên Chrome', g.includes('cmd+shift+p'), JSON.stringify(g));
  // Dù bộ nạp của WebKit có chạy được script trong khung sandbox, tin của khung đó mang origin null: Khung có nhận không?
  await p.keyboard.press('Escape').catch(() => {}); await ngu(200);
  const md = await (await x.k.locator('.trang.hien iframe.md').elementHandle()).contentFrame();
  if (md) { const r = await md.evaluate(() => { window.top.postMessage({ jig: 'phim', k: 'cmd+shift+p' }, '*'); return 1; }).catch(() => 0); await ngu(250);
    if (r) kiem('khung xem Markdown: tin phím từ khung sandbox được Khung nhận', await p.locator('#bang').isVisible()); }
});

// AC-28, FR-24: Reveal không gõ gì vào terminal, không ghi gì lên Host. Đo byte, màn hình, tệp mới, lịch sử; đúng thư mục của từng tab.
const { chay, ngu, xa, nha, NS } = require('./_lib.cjs');
const DIR = `${NS}.AC-28`;
chay('AC-28', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('lnx', `rm -rf ${DIR}`));
  xa('lnx', `rm -rf ${DIR}; mkdir -p "${DIR}/co dau cach ệ" ${DIR}/xoa; touch ${DIR}/.moc`);
  const x = await mo(); const f = await x.moHost('lnx'); const { p, k } = x; await x.hienNav();
  const H = nha('lnx');
  const dongCuoi = () => f.evaluate(() => { const b = window.term.buffer.active; return b.getLine(b.baseY + b.cursorY).translateToString(true); });
  await x.go('cd /tmp'); await ngu(1500); await p.keyboard.type('echo PHAN-GO'); await ngu(400);
  const manTruoc = await x.man(f), dongTruoc = await dongCuoi();
  await f.evaluate(() => window.__gia.nghe());
  const lich0 = xa('lnx', `cat ~/.bash_history 2>/dev/null | wc -l`).trim();
  await x.bam('Meta+Shift+KeyL', 900);
  kiem('Cmd+Shift+L đưa Cây tệp tới thư mục của terminal', await x.doiDuong('/tmp') === '/tmp', await x.duong());
  const gui = await f.evaluate(() => window.__gia.doc()); kiem('không một byte nào đi vào terminal', gui === '', JSON.stringify(gui));
  kiem('dòng đang gõ dở không đổi', (await dongCuoi()) === dongTruoc, await dongCuoi());
  kiem('màn hình terminal không đổi', (await x.man(f)) === manTruoc);
  await x.k.locator('#khung>iframe.hien').click({ position: { x: 300, y: 300 } }).catch(() => {}); await p.keyboard.press('Control+KeyU'); await ngu(300);
  const moi = xa('lnx', `find ~ /tmp -xdev -newer ~/${DIR}/.moc -type f 2>/dev/null | grep -v -e '/.bash_history' ; true`).trim();
  kiem('không có tệp mới trên Host', moi === '', moi.slice(0, 200));
  kiem('lịch sử shell không thêm dòng', xa('lnx', `cat ~/.bash_history 2>/dev/null | wc -l`).trim() === lich0);
  // Cây tệp đứng yên khi cd
  await x.go('cd /usr'); await ngu(6000); kiem('cd không tự kéo Cây tệp', await x.duong() === '/tmp', await x.duong());
  // Lệnh tiền cảnh ở thư mục khác
  await x.go('(cd /var; exec sleep 25)', 700); await x.bam('Meta+Shift+KeyL', 900);
  kiem('đang chạy lệnh tiền cảnh: đọc thư mục của lệnh đó', await x.doiDuong('/var') === '/var', await x.duong());
  await p.keyboard.press('Control+KeyC'); await ngu(400);
  // Thư mục có dấu cách, có chữ Việt
  await p.keyboard.type(`cd ~/${DIR}/co\\ dau\\ cach\\ `); await p.keyboard.insertText('ệ'); await p.keyboard.press('Enter'); await ngu(800);
  await x.bam('Meta+Shift+KeyL', 900); const dc = `${H}/${DIR}/co dau cach ệ`;
  kiem('thư mục có dấu cách và chữ Việt', await x.doiDuong(dc) === dc, await x.duong());
  // Hai tab
  await x.bam('Meta+KeyT', 1300); await x.go('cd /etc'); await x.bam('Meta+Shift+KeyL', 900);
  kiem('tab 2 có thư mục riêng', await x.doiDuong('/etc') === '/etc', await x.duong());
  await x.bam('Meta+Shift+BracketLeft', 900); await x.bam('Meta+Shift+KeyL', 900);
  kiem('quay về tab 1 đọc đúng thư mục tab 1', await x.doiDuong(dc) === dc, await x.duong());
  // Thư mục đã bị xoá
  await x.go(`cd ~/${DIR}/xoa`); xa('lnx', `rm -rf ${DIR}/xoa`); await ngu(200); const giu = await x.duong();
  await x.bam('Meta+Shift+KeyL', 1000);
  kiem('thư mục đã mất: báo rõ, giữ Cây tệp', /no longer exists/.test(await k.locator('#bao').textContent()) && await x.duong() === giu, await k.locator('#bao').textContent());
  await x.go('cd ~');
  // Host không phải Linux
  const y = await x.moHost('srv'); await ngu(600); await x.hienNav(); await x.doiDuong(`${nha('srv')}`); const g2 = await x.duong();
  await x.bam('Meta+Shift+KeyL', 1200);
  kiem('Host không phải Linux: báo rõ, giữ Cây tệp', /not Linux/.test(await k.locator('#bao').textContent()) && await x.duong() === g2, await k.locator('#bao').textContent());
});

// AC-17, PRD §8: gây lỗi thật ở mọi đường từ trình duyệt, đọc chữ trên giao diện. Không tính chữ trong terminal, đó là luồng của máy xa.
const { chay, ngu, xa, xaVao, sh, nha, NS, T, conMac, fs } = require('./_lib.cjs');
const DIR = `${NS}.AC-17`;
const THO = /client_loop|\/bin\/(ba|da)?sh|\bbash:|\bsh:|No such file|Permission denied|Broken pipe|Connection (refused|reset|closed|timed)|closed by remote|mux_client|Control socket|__FA_|JIG: |\bssh:|Traceback|line \d+:|Operation not|Not a directory|kex_exchange|banner exchange|Is a directory/;
chay('AC-17', async ({ mo, kiem, sauCung }) => {
  sauCung(() => { xa('lnx', `chmod -R u+rwx ${DIR}; rm -rf ${DIR}`); });
  xa('lnx', `rm -rf ${DIR}; mkdir -p ${DIR}/khoa ${DIR}/chi-doc ${DIR}/mat; printf 'a\\n' > ${DIR}/a.conf; printf 'b\\n' > ${DIR}/b.conf; printf 'c\\n' > ${DIR}/chi-doc/c.conf; chmod 000 ${DIR}/khoa; chmod 555 ${DIR}/chi-doc`);
  const D = `${nha('lnx')}/${DIR}`; const x = await mo(); await x.moHost('lnx'); const { p, k } = x; await x.hienNav();
  const doc = (l) => l.innerText({ timeout: 300 }).catch(() => '');
  const ve = async () => (await doc(p.locator('aside'))) + '\n' + (await doc(k.locator('#bao'))) + '\n' + (await doc(k.locator('.trang.hien .trang-dau'))) + '\n' + (await doc(k.locator('.trang.hien .trang-than'))).slice(0, 300) + '\n' + (await doc(p.locator('#bang'))) + (await p.locator('.bao-nho').allInnerTexts().catch(() => [])).join(' ');
  const kiemCau = async (ten, cau) => { const v = await ve(); const m = v.match(THO); kiem(`${ten}: không có chuỗi thô`, !m, m ? m[0] : ''); if (cau) kiem(`${ten}: có câu dễ đọc`, cau.test(v), v.replace(/\s+/g, ' ').slice(0, 150)); };
  const duong = async (d) => { await p.fill('#st-duong', d); await p.press('#st-duong', 'Enter'); await ngu(1000); };
  await duong('/khong/co/dau'); await kiemCau('đường dẫn không có', /does not exist/);
  await duong('/root'); await kiemCau('thư mục không có quyền', /permission/i);
  await duong(`${D}/khoa`); await kiemCau('thư mục khoá', /permission/i);
  await duong(`${D}/a.conf/x`); await kiemCau('đường dẫn đi xuyên tệp', /does not exist/);
  await duong('/etc/shadow'); await ngu(600); await kiemCau('tệp không có quyền đọc', /permission to read/i);
  await duong(D); await ngu(300);
  // Lưu vào tệp vừa mất quyền ghi
  await x.moTep(`${D}/b.conf`); await x.vaoTep(); await p.keyboard.type('#b'); await ngu(200);
  xa('lnx', `chmod 444 ${DIR}/b.conf`); await x.luu(1200); await kiemCau('lưu khi mất quyền ghi', /permission to write/i); xa('lnx', `chmod 644 ${DIR}/b.conf`);
  // Tải lên thư mục chỉ đọc
  fs.writeFileSync(`${T}/${NS}.AC-17.txt`, 'x'); sauCung(() => fs.unlinkSync(`${T}/${NS}.AC-17.txt`));
  await duong(`${D}/chi-doc`); await p.setInputFiles('#st-tep', `${T}/${NS}.AC-17.txt`); await ngu(1500);
  await kiemCau('tải lên thư mục chỉ đọc', /permission to write/i);
  await p.locator('#st-q button', { hasText: '×' }).click().catch(() => {});
  // Tải về tệp vừa bị xoá
  await duong(D); await ngu(300); xa('lnx', `rm ${DIR}/a.conf`);
  await p.locator('#st-ds .st-dong', { hasText: 'a.conf' }).hover(); await p.locator('#st-ds .st-dong', { hasText: 'a.conf' }).locator('.st-tai').click(); await ngu(1000);
  await kiemCau('tải về tệp đã mất', /Could not read/i);
  // Tìm trong thư mục vừa bị xoá
  await duong(`${D}/mat`); await ngu(300); xa('lnx', `rm -rf ${DIR}/mat`);
  await x.bam('Meta+KeyP', 1200); await kiemCau('Cmd+P ở thư mục đã mất', /does not exist/); await p.keyboard.press('Escape'); await ngu(300);
  await x.bam('Meta+Shift+KeyF', 300); await p.keyboard.type('abc'); await p.keyboard.press('Enter'); await ngu(1200); await kiemCau('Cmd+Shift+F ở thư mục đã mất', /does not exist/); await p.keyboard.press('Escape'); await ngu(300);
  await duong(D); await ngu(300);
  // Tab terminal không đọc được thư mục: Host không phải Linux
  await x.c.close();
  const y = await mo(); await y.moHost('srv'); await y.bam('Meta+Shift+KeyL', 1500);
  { const v = await y.k.locator('#bao').innerText(); kiem('Host không phải Linux: không có chuỗi thô', !THO.test(v) && /not Linux/.test(v), v); }
  // Mất kết nối thật: listener dừng, kết nối cắt. ssh không vào được Host.
  const nghe = +sh(`cat ${T}/sshd.pid`).trim();
  sauCung(() => { try { process.kill(nghe, 'SIGCONT'); } catch {} });
  await y.hienNav(); await y.moTep(`${nha('srv')}/du-an/crlf.txt`).catch(() => {});
  process.kill(nghe, 'SIGSTOP'); conMac().forEach((c) => { try { process.kill(+c, 'SIGKILL'); } catch {} }); await ngu(300);
  await y.p.fill('#st-duong', '/tmp'); await y.p.press('#st-duong', 'Enter'); await ngu(9500);
  const v2 = await y.p.locator('aside').innerText();
  process.kill(nghe, 'SIGCONT'); await ngu(300);
  const m = v2.match(THO); kiem('Host không vào được: không có chuỗi thô', !m, m ? m[0] : v2.replace(/\s+/g, ' ').slice(-120));
  console.log('  câu báo:', v2.replace(/\s+/g, ' ').slice(-140));
}, { han: 200000 });

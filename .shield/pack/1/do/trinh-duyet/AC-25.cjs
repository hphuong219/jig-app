// AC-25, FR-12, FR-14: đếm tiến trình thật trên Host Linux và sshd cục bộ. Treo thật: grep giả trên Linux, FIFO với grep của macOS.
const { chay, ngu, xa, sh, post, nha, NS, giaLenh, boGia } = require('./_lib.cjs');
const DIR = `${NS}.AC-25`, Q = `${NS}-q`;
const conLnx = () => xa('lnx', `ps -u thu -o stat=,args= | awk '$1 !~ /^Z/' | grep -E 'nice|find \\.|-rnIiF|sleep (30|100)|head -n|cut -c1-400|cat$' | grep -v -e 'ps -u' -e 'grep -E' -e awk | wc -l`).trim();
const conMac = () => { try { return sh(`pgrep -f -- 'grep -rnIiF.*${Q}|__FA_HET_TIM__' | wc -l`).trim(); } catch { return '?'; } };
chay('AC-25', async ({ mo, kiem, sauCung }) => {
  sauCung(() => { xa('lnx', `rm -rf ${DIR}`); xa('srv', `rm -rf ${DIR}`); boGia(); });
  xa('lnx', `rm -rf ${DIR}; mkdir -p ${DIR}/con; printf 'co ${Q} day\\n' > ${DIR}/a.txt; touch ${DIR}/b.txt ${DIR}/con/c.txt`);
  const x = await mo(); await x.moHost('lnx'); const { p } = x; await x.hienNav(); const D = `${nha('lnx')}/${DIR}`;
  await p.fill('#st-duong', D); await p.press('#st-duong', 'Enter'); await x.doiDuong(D); await ngu(500);
  const ds = () => p.locator('#bang-ds').innerText();
  const tim = async (q) => { await x.bam('Meta+Shift+KeyF', 300); await p.keyboard.type(q); await p.keyboard.press('Enter'); };
  // Xong thì kết thúc
  await tim(Q); await ngu(1200);
  kiem('tìm chữ thấy kết quả', await p.locator('.bang-dong').count() === 1, await ds());
  kiem('tìm xong không để lại tiến trình trên Host', conLnx() === '0', conLnx());
  await p.keyboard.press('Escape'); await ngu(300);
  await x.bam('Meta+KeyP', 1200); kiem('Cmd+P xong không để lại tiến trình', conLnx() === '0', conLnx()); await p.keyboard.press('Escape'); await ngu(300);
  // Huỷ
  giaLenh('grep', '#!/bin/sh\ncase "$1" in -rnIiF) exec sleep 100;; *) exec /usr/bin/grep "$@";; esac\n');
  giaLenh('find', '#!/bin/sh\nexec sleep 100\n');
  await tim(Q); await ngu(1500);
  kiem('đang tìm: có tiến trình trên Host', +conLnx() > 0, conLnx());
  await p.keyboard.press('Escape'); await ngu(1500);
  kiem('Esc huỷ tìm chữ: không còn tiến trình', conLnx() === '0', conLnx());
  await p.fill('#st-duong', `${D}/con`); await p.press('#st-duong', 'Enter'); await x.doiDuong(`${D}/con`); await ngu(400);
  await x.bam('Meta+KeyP', 1500); kiem('đang liệt kê: có tiến trình trên Host', +conLnx() > 0, conLnx());
  await p.keyboard.press('Escape'); await ngu(1500);
  kiem('Esc huỷ Cmd+P: không còn tiến trình', conLnx() === '0', conLnx());
  // Tìm mới thay tìm cũ
  await tim(Q); await ngu(1000); await p.fill('#bang-o', Q + '2'); await p.keyboard.press('Enter'); await ngu(1500);
  const haiLenh = +xa('lnx', `ps -u thu -o stat=,comm=,args= | awk '$1 !~ /^Z/ && $2 == "sleep" && $NF == 100' | wc -l`).trim();
  kiem('tìm mới thay tìm cũ, chỉ một lệnh tìm', haiLenh === 1, String(haiLenh));
  await p.keyboard.press('Escape'); await ngu(1500);
  // Hết giờ
  const luc = Date.now(); await tim(Q); for (let i = 0; i < 180 && /Searching/.test(await ds()); i++) await ngu(250);
  const g = (Date.now() - luc) / 1000; await ngu(800);
  kiem('hết giờ tự dừng quanh 30 giây', g > 28 && g < 34, `${g.toFixed(1)} s`);
  kiem('hết giờ không còn tiến trình', conLnx() === '0', conLnx());
  await p.keyboard.press('Escape'); await ngu(300);
  // Ngắt Phiên giữa lúc tìm
  await tim(Q); await ngu(1200); await post('/ssh/tat', { host: 'lnx' }); await ngu(2000);
  kiem('Ngắt Phiên giữa lúc tìm: không còn tiến trình', conLnx() === '0', conLnx());
  boGia(); await x.c.close();
  // macOS: grep -r mở FIFO là treo thật, không cần lệnh giả.
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}; printf 'co ${Q} day\\n' > ${DIR}/a.txt; mkfifo ${DIR}/z-fifo`);
  const y = await mo(); await y.moHost('srv'); await y.hienNav(); const q = y.p, DS = `${nha('srv')}/${DIR}`;
  await q.fill('#st-duong', DS); await q.press('#st-duong', 'Enter'); await y.doiDuong(DS); await ngu(500);
  await y.bam('Meta+Shift+KeyF', 300); await q.keyboard.type(Q); await q.keyboard.press('Enter'); await ngu(1500);
  const dang = conMac(); kiem('sshd cục bộ: đang tìm có tiến trình', +dang > 0, dang);
  await q.keyboard.press('Escape'); await ngu(1500);
  kiem('sshd cục bộ: Esc huỷ không còn tiến trình', conMac() === '0', conMac());
}, { han: 200000 });

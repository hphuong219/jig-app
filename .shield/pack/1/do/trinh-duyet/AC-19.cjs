// AC-19, FR-23: srv và srv2 cùng một sshd. Kết nối, master, exit, Ngắt của tên này không chạm tên kia.
const { chay, ngu, xa, sh, tt, post, T, NS, conMac } = require('./_lib.cjs');
const chk = (h) => { try { return sh(`${T}/ssh-test -o ControlPath=${T}/dk/%n -O check ${h} 2>&1`); } catch (e) { return String(e.stdout || e.stderr || ''); } };
const pid = (h) => { const m = chk(h).match(/pid=(\d+)/); return m ? +m[1] : 0; };
chay('AC-19', async ({ mo, kiem }) => {
  const x = await mo(); const { p, k } = x; const a = await x.moHost('srv'); const b = await x.moHost('srv2');
  const pa = pid('srv'), pb = pid('srv2');
  kiem('mỗi tên một master riêng', pa && pb && pa !== pb, `${pa} ${pb}`);
  kiem('hai kết nối TCP riêng tới sshd', conMac().length >= 2, String(conMac().length));
  kiem('hai socket điều khiển theo tên Host', sh(`ls ${T}/dk`).split('\n').includes('srv') && sh(`ls ${T}/dk`).split('\n').includes('srv2'), sh(`ls ${T}/dk`).replace(/\n/g, ' '));
  const go = async (h, m) => { await x.bam('Meta+KeyO', 250); await p.keyboard.type(h); await ngu(150); await p.keyboard.press('Enter'); await ngu(500); await p.keyboard.type(`echo ${m}\n`); await ngu(800); };
  // exit ở tên này
  await go('srv2', 'TRUOC-EXIT'); await p.keyboard.type('exit\n');
  let st = null; const luc = Date.now(); for (let i = 0; i < 40; i++) { st = await tt(); if (!st.phien.srv2) break; await ngu(250); }
  kiem('exit ở srv2 kết thúc Phiên srv2', !st.phien.srv2, `${Date.now() - luc} ms`);
  await ngu(800); await go('srv', 'SAU-EXIT');
  kiem('srv vẫn sống sau khi srv2 exit', (await x.man(a)).includes('\nSAU-EXIT') && pid('srv') === pa && !(await tt()).phien.srv.dut);
  // Kết nối của tên này chết
  const b2 = await x.moHost('srv2'); const pb2 = pid('srv2'); kiem('mở lại srv2 có master riêng', pb2 && pb2 !== pa, `${pa} ${pb2}`);
  process.kill(pb2, 'SIGKILL');
  for (let i = 0; i < 40 && !(await tt()).phien.srv2?.dut; i++) await ngu(250);
  st = await tt(); kiem('master srv2 chết thì srv2 báo đứt', !!st.phien.srv2?.dut); kiem('srv không báo đứt', !st.phien.srv.dut);
  await go('srv', 'SAU-DUT'); kiem('srv gõ được sau khi srv2 đứt', (await x.man(a)).includes('\nSAU-DUT') && pid('srv') === pa);
  // Ngắt bằng nút
  await go('srv2', 'x'); await ngu(300);
  await post('/ssh/tat', { host: 'srv2' }); await ngu(1500);
  st = await tt(); kiem('Ngắt srv2 chỉ tắt srv2', !st.phien.srv2 && !!st.phien.srv);
  await x.bam('Meta+KeyO', 250); await p.keyboard.type('srv'); await ngu(150); await p.keyboard.press('Enter'); await ngu(600);
  await x.moTep(`${T}/nha/du-an/crlf.txt`); kiem('lệnh tệp của srv vẫn đi được', (await x.chuTep()).length > 0);
  kiem('master srv không đổi', pid('srv') === pa);
});

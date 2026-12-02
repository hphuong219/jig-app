// FR-22, FR-23: hai tên Host khác nhau chỉ khác dấu chấm và gạch ngang phải là hai Phiên riêng. Thêm tạm hai dòng Host vào config của cầu thử, trỏ về đúng hai Host thử, dọn khi xong.
const { chay, ngu, xa, tt, post, T, NS, fs } = require('./_lib.cjs');
const CF = `${T}/cfg/config`, A = 'tdh.a', B = 'tdh-a';
chay('X-san.ten-phien-trung', async ({ mo, kiem, sauCung }) => {
  const goc = fs.readFileSync(CF, 'utf8'); const tra = async () => { await post('/ssh/tat', { host: A }); await post('/ssh/tat', { host: B }); fs.writeFileSync(CF, goc); };
  sauCung(tra);
  const dong = (ten, cong, user) => `\nHost ${ten}\n  HostName 127.0.0.1\n  Port ${cong}\n  User ${user}\n  IdentityFile ${T}/clientkey\n  IdentitiesOnly yes\n  UserKnownHostsFile ${T}/kh\n  StrictHostKeyChecking no\n`;
  fs.writeFileSync(CF, goc + dong(A, 8322, 'phuong') + dong(B, 8332, 'thu'));
  const x = await mo(); const a = await x.moHost(A); await x.go('echo HOST-$(uname -s)', 900);
  kiem('điều kiện đo: Host đầu là macOS', (await x.man(a)).includes('HOST-Darwin'));
  const b = await x.moHost(B); await ngu(1200); await x.go('echo KIEM-$(uname -s)', 1200);
  const m = await x.man(b); console.log('  terminal của Host thứ hai:', JSON.stringify(m.trim().slice(-80)));
  kiem('Host thứ hai vào đúng máy Linux, không rơi vào terminal của Host đầu', m.includes('KIEM-Linux') && !m.includes('KIEM-Darwin'));
}, { han: 60000 });

// AC-21: phím thật qua CDP, byte đo ngay trên Host Linux bằng một trình đọc tty ở chế độ raw.
const { chay, ngu, xa, xaVao, nha, NS, tt } = require('./_lib.cjs');
const DIR = `${NS}.AC-21`;
const PL = `use POSIX; system("stty raw -echo"); open(F,">>",$ARGV[0]); my $o=select(F);$|=1;select($o);
while(sysread(STDIN,$c,1)){ printf F "%02x\\n",ord($c); last if $c eq "Q"; } system("stty sane");`;
const CT = 'ACDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
chay('AC-21', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('lnx', `rm -rf ${DIR}`));
  xa('lnx', `rm -rf ${DIR}; mkdir ${DIR}`); xaVao('lnx', `cat > ${DIR}/d.pl`, PL);
  const x = await mo(); const f = await x.moHost('lnx'), p = x.p;
  await x.go(`perl ${DIR}/d.pl ${DIR}/b.txt`, 900);
  for (const c of CT) { await p.keyboard.press(`Control+Key${c}`); await ngu(120); }
  await ngu(600);
  await p.keyboard.press('Control+KeyB'); await ngu(250);
  await p.keyboard.press('Escape'); await ngu(250);
  await p.keyboard.type('Q'); await ngu(900);
  const co = xa('lnx', `cat ${DIR}/b.txt 2>/dev/null; true`).trim().split('\n');
  console.log('  byte tới Host:', co.join(' '));
  for (const c of CT) { const hx = (c.charCodeAt(0) - 64).toString(16).padStart(2, '0'); kiem(`Ctrl+${c} tới máy xa`, co.includes(hx), hx); }
  kiem('Ctrl+B tới máy xa', co.includes('02'), `byte tới Host có 02: ${co.includes('02')}`);
  if (!co.includes('Q'.charCodeAt(0).toString(16))) { await p.keyboard.type('QQ'); await ngu(600); await p.keyboard.press('Control+KeyC'); await ngu(300); }
  await x.go('stty sane; clear', 500);
  // Tác dụng thật của việc tmux nuốt tiền tố: Ctrl+B rồi c mở cửa sổ mới dù người dùng chỉ gõ cho máy xa.
  const truoc = (await tt()).phien.lnx.tabs.length;
  await p.keyboard.press('Control+KeyB'); await ngu(200); await p.keyboard.type('c'); await ngu(1200);
  const sau = (await tt()).phien.lnx.tabs.length;
  kiem('Ctrl+B c không đẻ tab terminal mới', sau === truoc, `${truoc} -> ${sau}`);
  // Ctrl+C dừng được lệnh thật
  await x.go('sleep 30', 400); await p.keyboard.press('Control+KeyC'); await ngu(500); await x.go('echo SAU-CC', 600);
  kiem('Ctrl+C dừng lệnh trên máy xa', (await x.man(f)).includes('\nSAU-CC'));
});

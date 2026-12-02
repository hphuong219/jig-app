// AD-1: mở đủ ba Phiên trên cầu thử, đọc socket nghe thật bằng lsof theo pid của cầu thử và ttyd con của nó. Thử nối từ IP không phải loopback của Mac.
const { chay, ngu, sh, tt, post } = require('./_lib.cjs');
const net = require('net'), os = require('os');
const noi = (ip, cong) => new Promise((ok) => { const s = net.connect({ host: ip, port: cong, timeout: 1500 }); s.on('connect', () => { s.destroy(); ok(true); }); s.on('error', () => ok(false)); s.on('timeout', () => { s.destroy(); ok(false); }); });
chay('AD-1', async ({ mo, kiem }) => {
  const x = await mo(); for (const h of ['srv', 'srv2', 'lnx']) await x.moHost(h);
  const cau = sh(`lsof -nP -iTCP:8311 -sTCP:LISTEN -t`).trim().split('\n')[0];
  const con = sh(`pgrep -P ${cau} || true`).trim().split('\n').filter(Boolean);
  const dongs = sh(`lsof -nP -a -iTCP -sTCP:LISTEN -p ${[cau, ...con].join(',')}`).trim().split('\n').slice(1);
  console.log(dongs.map((d) => '  ' + d.replace(/\s+/g, ' ').slice(0, 90)).join('\n'));
  const cong = dongs.map((d) => (d.match(/TCP (\S+):(\d+) \(LISTEN\)/) || []).slice(1));
  kiem('có cầu và đủ ba ttyd đang nghe', cong.length >= 4, String(cong.length));
  for (const [dc, c] of cong) kiem(`cổng ${c} chỉ nghe 127.0.0.1`, dc === '127.0.0.1', dc);
  const ip = Object.values(os.networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal).map((a) => a.address);
  kiem('điều kiện đo: Mac có IP ngoài loopback', ip.length > 0, ip.join(' '));
  for (const a of ip) for (const [, c] of cong) kiem(`${a}:${c} không nối được`, !await noi(a, +c));
  for (const [, c] of cong) kiem(`[::1]:${c} không nối được`, !await noi('::1', +c));
  const r = sh(`curl -s -o /dev/null -w '%{http_code}' -H 'Host: evil.example' http://127.0.0.1:8311/ssh/trang-thai`);
  kiem('Host header lạ bị từ chối', r === '403', r);
});

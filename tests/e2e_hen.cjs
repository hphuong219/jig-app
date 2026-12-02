// Mốc tắt của FR-10 khi Jig và cầu đã thoát, cầu bị giết thật, mốc rút còn vài chục giây. Chạy trên Mac, Chrome headless cổng 9222, cầu THỬ.
// T=<thư mục thử> SOCK=<socket tmux thử> E2E_URL=http://127.0.0.1:<cổng>/ node tests/e2e_hen.cjs
// Script tự bật cầu từ $T/cau, nên cầu đang chạy của khe bị tắt: xong phải nạp lại.
const fs = require('fs'); const { execSync, spawnSync, spawn } = require('child_process');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const T = process.env.T, SOCK = process.env.SOCK, URL_ = process.env.E2E_URL || '';
const PORT = +(URL_.match(/:(\d+)\//) || [])[1], TMUX = '/opt/homebrew/bin/tmux', HOST = 'srv', PHIEN = 'web-srv', DK = `${T}/dk`;
if (!T || !SOCK || !PORT || PORT === 8301 || SOCK === 'fa-cau') { console.log('Thiếu T, SOCK, E2E_URL hoặc đang trỏ cầu thật'); process.exit(2); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`.trimEnd()); if (!dung) hong++; };
setTimeout(() => { console.log('HONG hết giờ'); process.exit(3); }, 280000).unref();
const tm = (...a) => { const r = spawnSync(TMUX, ['-L', SOCK, ...a], { encoding: 'utf8' }); return { rc: r.status, out: (r.stdout || '').trim() }; };
const conPhien = () => tm('has-session', '-t', '=' + PHIEN).rc === 0;
const het = () => +tm('show-options', '-qv', '-t', `=${PHIEN}:`, '@jig_het').out;
const han = () => +tm('show-options', '-qv', '-t', `=${PHIEN}:`, '@jig_han').out;
const nay = () => Date.now() / 1000;
const sh = (l) => execSync(l, { encoding: 'utf8', shell: '/bin/bash', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const post = async (d, t) => (await fetch(URL_ + d, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: URL_.replace(/\/$/, '') }, body: JSON.stringify(t) })).json();
const tt = async () => (await fetch(URL_ + 'ssh/trang-thai')).json();
const doiCau = async () => { for (let i = 0; i < 40; i++) { try { await tt(); return; } catch { await ngu(100); } } throw new Error('cầu không lên'); };
const conTep = () => fs.readdirSync(DK).filter((f) => /^(hen|mo|dut)-/.test(f));
const conTtyd = () => { try { return sh(`pgrep -f '[t]tyd.* -p ${PORT + 2} ' || true`); } catch { return ''; } };
const master = () => spawnSync(`${T}/ssh-test`, ['-o', `ControlPath=${DK}/%n`, '-O', 'check', HOST], { encoding: 'utf8' }).status === 0;

let cau = null;
const batCau = async (giay) => {
  cau = spawn('/opt/homebrew/bin/python3', ['cau/devops_cau.py'], { cwd: T, detached: true, stdio: 'ignore', env: { ...process.env, CAU_TERM: 'ttyd', CAU_SSH_HAN: String(giay), DEVOPS_TOOL_HOME: `${T}/tool`, CAU_PORT: String(PORT), CAU_SSH_CONG: String(PORT + 2), CAU_SSH_CONFIG: `${T}/cfg/config`, CAU_SSH_BIN: `${T}/ssh-test`, CAU_SSH_DK: DK, CAU_NHAT_KY: `${T}/nk.log`, CAU_MA_TEP: `${T}/ma.json`, PYTHONDONTWRITEBYTECODE: '1' } });
  cau.unref(); await doiCau();
};
const tatCau = async (tinHieu) => { process.kill(cau.pid, tinHieu); for (let i = 0; i < 40; i++) { try { process.kill(cau.pid, 0); await ngu(50); } catch { break; } } cau = null; };
const sach = () => { tm('kill-server'); for (const f of conTep()) fs.rmSync(`${DK}/${f}`, { force: true }); if (conTtyd()) sh(`pkill -f '[t]tyd.* -p ${PORT + 2} ' || true`); };

(async () => {
  try { process.kill(+fs.readFileSync(`${T}/cau.keep`, 'utf8')); } catch {}
  await ngu(400); sach();
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const c = await b.newContext({ viewport: { width: 900, height: 600 } });
  const noi = async () => { const r = await post('ssh/mo', { host: HOST }); if (!r.ok) throw new Error(JSON.stringify(r)); const p = await c.newPage(); await p.goto((await tt()).phien[HOST].url); for (let i = 0; i < 40 && !conPhien(); i++) await ngu(100); await ngu(700); return p; };

  // Cầu bị SIGKILL: không còn ai trong Mac biết mốc ngoài tmux
  await batCau(22);
  let p = await noi();
  const h1 = het();
  kiem('AC-49', 'mở Phiên có mốc trong tmux', Math.abs(h1 - nay() - 22) < 4, `còn ${(h1 - nay()).toFixed(1)} s`);
  const srv = tm('display-message', '-p', '#{pid}').out, con = sh(`ps -o args= -p $(pgrep -P ${srv} | paste -sd, -)`).split('\n');
  kiem('AC-49', 'lúc chờ tmux không đẻ tiến trình cho bộ hẹn', con.length === 1 && !/sleep|hen-/.test(con[0]), con.map((x) => x.slice(0, 40)).join(' | '));
  await p.close(); await tatCau('SIGKILL');
  kiem('AC-49', 'điều kiện đo: cầu đã chết, Phiên còn', conPhien(), `còn ${(h1 - nay()).toFixed(1)} s`);
  for (let i = 0; i < 300 && conPhien(); i++) await ngu(100);
  const tre = nay() - h1; await ngu(1200);
  kiem('AC-49', 'cầu chết vẫn tắt đúng mốc', !conPhien() && tre > -0.5 && tre < 2.5, `lệch ${tre.toFixed(1)} s`);
  kiem('AC-49', 'tắt xong không còn ttyd', !conTtyd(), conTtyd());
  kiem('AC-49', 'không còn master ssh', !master());
  kiem('AC-49', 'không còn tệp dấu', conTep().length === 0, conTep().join(' '));
  kiem('AC-49', 'tmux server tự thoát khi hết Phiên', tm('list-sessions').rc !== 0);

  // Cmd+Q: cầu nhận TERM. Mở lại trước mốc phải giữ mốc và giữ Phiên, không được cộng lại từ đầu
  sach(); await batCau(26);
  p = await noi();
  const h2 = het(), pane = tm('display-message', '-p', '-t', `=${PHIEN}:`, '#{pane_id} #{pane_pid}').out;
  await p.close(); await tatCau('SIGTERM'); await ngu(600);
  kiem('AC-49', 'Cmd+Q: ttyd tắt, Phiên còn', !conTtyd() && conPhien());
  await ngu(5000); await batCau(26);
  kiem('AC-49', 'mở lại: Phiên ở mục giữ', (await tt()).giu.includes(HOST));
  p = await noi();
  kiem('AC-49', 'mở lại: giữ nguyên mốc, không cộng lại từ đầu', het() === h2, `${h2} -> ${het()}`);
  kiem('AC-49', 'mở lại: đúng Phiên cũ', tm('display-message', '-p', '-t', `=${PHIEN}:`, '#{pane_id} #{pane_pid}').out === pane);
  kiem('AC-49', 'mở lại: cầu dùng đúng mốc đó', Math.abs((await tt()).phien[HOST].con_phut - Math.floor((h2 - nay()) / 60)) <= 1);
  for (let i = 0; i < 300 && conPhien(); i++) await ngu(100);
  const tre2 = nay() - h2;
  kiem('AC-49', 'tới mốc cũ thì tắt', !conPhien() && tre2 > -0.5 && tre2 < 2.5, `lệch ${tre2.toFixed(1)} s`);
  await ngu(600); const s2 = await tt(); await p.close();
  kiem('AC-49', 'cầu còn sống thì thấy Phiên đã hết', !s2.phien[HOST]);
  kiem('AC-49', 'nhật ký ghi là hết hạn', fs.readFileSync(`${T}/nk.log`, 'utf8').trim().split('\n').pop().includes('hết hạn'));
  await tatCau('SIGTERM');

  // Đổi mốc, gia hạn, Ngắt
  sach(); await batCau(14);
  p = await noi(); const h3 = het();
  kiem('AC-29', 'đổi mốc từ Bảng lệnh đổi trong tmux', (await post('ssh/gia-han', { host: HOST, gio: 0.25 })).ok && Math.abs(het() - nay() - 900) < 3 && han() === 900, `mốc ${(het() - nay()).toFixed(0)} s`);
  await ngu(Math.max(0, (h3 - nay() + 2.5) * 1000));
  kiem('AC-49', 'quá mốc cũ mà Phiên còn: lần hẹn cũ đã bỏ', conPhien());
  const h4 = het(); await ngu(1100);
  kiem('AC-29', 'gia hạn không có số dùng mốc của Phiên', (await post('ssh/gia-han', { host: HOST })).ok && het() > h4 && han() === 900);
  kiem('AC-49', 'Ngắt Phiên', (await post('ssh/tat', { host: HOST })).ok && !conPhien());
  await ngu(500); await p.close();
  kiem('AC-49', 'Ngắt xong không còn tiến trình của Phiên', !conTtyd() && !master() && tm('list-sessions').rc !== 0 && !sh("pgrep -fl '[h]en-web-srv' || true"), conTtyd());
  kiem('AC-49', 'Ngắt xong không còn tệp hẹn', conTep().length === 0, conTep().join(' '));

  // Phiên của bản cũ: mở bằng chuỗi cũ, cầu đã thoát. Nối lại phải áp dụng mà không giết Phiên
  await tatCau('SIGTERM'); sach();
  tm('new-session', '-d', '-s', PHIEN, '-n', 't', `${T}/ssh-test ${HOST}`, ';', 'set', 'status', 'off', ';', 'set', 'mouse', 'on');
  await ngu(800);
  const cu = tm('display-message', '-p', '-t', `=${PHIEN}:`, '#{pane_id} #{pane_pid}').out;
  kiem('AC-21', 'điều kiện đo: Phiên cũ còn tiền tố, chưa có mốc', tm('show-options', '-gv', 'prefix').out === 'C-b' && !het());
  await batCau(600);
  p = await noi();
  kiem('AC-21', 'Phiên cũ: tắt tiền tố khi nối lại', tm('show-options', '-v', '-t', `=${PHIEN}:`, 'prefix').out === 'None');
  kiem('AC-21', 'Phiên cũ: không bị giết', tm('display-message', '-p', '-t', `=${PHIEN}:`, '#{pane_id} #{pane_pid}').out === cu);
  kiem('AC-49', 'Phiên cũ: có mốc từ lúc nối lại', Math.abs(het() - nay() - 600) < 5);
  await p.locator('.xterm-helper-textarea').focus(); await p.keyboard.press('Control+KeyB'); await ngu(200); await p.keyboard.type('c'); await ngu(900);
  kiem('AC-21', 'Phiên cũ: Ctrl+B c không đẻ tab', (await tt()).phien[HOST].tabs.length === 1);
  kiem('AC-27', 'lệnh tmux của Jig vẫn chạy: mở, chọn, đóng tab', (await post('ssh/tab', { host: HOST, lam: 'moi' })).ok && (await tt()).phien[HOST].tabs.length === 2);
  const ds = (await tt()).phien[HOST].tabs;
  kiem('AC-27', 'chọn và đóng tab', (await post('ssh/tab', { host: HOST, lam: 'chon', id: ds[0].id })).ok && (await post('ssh/tab', { host: HOST, lam: 'dong', id: ds[1].id })).ok && (await tt()).phien[HOST].tabs.length === 1);
  await post('ssh/tat', { host: HOST }); await p.close(); await c.close(); await tatCau('SIGTERM'); sach();
  console.log(hong ? `HONG ${hong}` : 'XANH');
  process.exit(hong ? 1 : 0);
})().catch(async (e) => { console.log('HONG', String(e.stack || e).slice(0, 600)); try { if (cau) process.kill(cau.pid, 'SIGTERM'); } catch {} sach(); process.exit(3); });

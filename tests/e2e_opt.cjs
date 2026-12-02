// Option+click trong terminal không được gửi phím mũi tên. xterm mặc định làm vậy để dời con trỏ, shell nhận thành lùi lịch sử lệnh.
// Chạy trên Mac, Chrome headless cổng 9222: node tests/e2e_opt.cjs. Tự mở ttyd riêng, socket tmux riêng, không đụng cầu thật.
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const TTYD = '/opt/homebrew/bin/ttyd', TMUX = '/opt/homebrew/bin/tmux', SOCK = 'fa-cau-opt', CONG = 8374;
const NGUON = require('./nguon_cau.cjs').nguonCau();
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ten} ${them}`); if (!dung) hong++; };
const man = () => execFileSync(TMUX, ['-L', SOCK, 'capture-pane', '-p', '-t', 't'], { encoding: 'utf8' });
const do_ = async (b, co) => {
  const t = spawn(TTYD, ['-i', '127.0.0.1', '-p', CONG, '-O', '-W', '-t', 'disableLeaveAlert=true', '-t', 'macOptionClickForcesSelection=true', ...co,
    TMUX, '-u', '-L', SOCK, 'new-session', '-A', '-s', 't', 'cat -v', ';', 'set', 'status', 'off', ';', 'set', 'mouse', 'on'], { stdio: 'ignore' });
  const c = await b.newContext({ viewport: { width: 900, height: 600 } }), p = await c.newPage();
  try {
    await ngu(700); await p.goto(`http://127.0.0.1:${CONG}/`); await p.waitForSelector('.xterm-screen'); await ngu(1000);
    await p.click('.xterm-screen'); for (let i = 0; i < 6; i++) { await p.keyboard.press('Enter'); await ngu(40); } await ngu(300);
    const r = await p.locator('.xterm-screen').boundingBox();
    await p.keyboard.down('Alt'); await p.mouse.click(r.x + 200, r.y + 8); await ngu(600); const m = man();
    await p.keyboard.up('Alt'); await p.keyboard.type('chu de chon'); await p.keyboard.press('Enter'); await ngu(400);
    await p.keyboard.down('Alt'); await p.mouse.move(r.x + 2, r.y + 8); await p.mouse.down(); await p.mouse.move(r.x + 400, r.y + r.height - 4, { steps: 6 }); await p.mouse.up(); await p.keyboard.up('Alt');
    return { m, chon: await p.evaluate(() => window.term.getSelection()) };
  } finally { await c.close().catch(() => {}); t.kill(); try { execFileSync(TMUX, ['-L', SOCK, 'kill-server'], { stdio: 'ignore' }); } catch {} await ngu(300); }
};
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  kiem('điều kiện đo: thiếu cờ thì Option+click gửi phím mũi tên', (await do_(b, [])).m.includes('^['));
  const co = [...NGUON.matchAll(/"(altClickMovesCursor=[a-z]+)"/g)].flatMap((m) => ['-t', m[1]]);
  const k = await do_(b, co);
  kiem('AC-59 cờ của Jig chặn phím mũi tên khi Option+click', co.length > 0 && !k.m.includes('^['), co.join(' '));
  kiem('AC-59 Option+kéo vẫn chọn được chữ', k.chon.includes('chu de chon'), JSON.stringify(k.chon.trim().slice(0, 40)));
  await b.close().catch(() => {}); console.log(hong ? `HONG ${hong}` : 'XANH'); process.exit(hong ? 1 : 0);
})().catch((e) => { console.log('VO', e.message); process.exit(2); });

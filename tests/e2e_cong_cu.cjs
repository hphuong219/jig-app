// e2e_cong_cu.cjs — AC-170, gọi từ tests/e2e_cong_cu.sh trên Mac. Bấm thật trên Chrome headless (CDP 8499) vào cầu thử 8491.
// pha1: máy giả không có Homebrew → Setup báo Not found, SSH báo thiếu kèm Open Setup; nhập đường sai rồi đúng; mở terminal thật.
// pha2: cầu mở lại → Setup còn đường đã đặt, SSH mở được ngay.
const { chromium } = require(require('os').homedir() + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const { spawnSync } = require('child_process');
const T = process.env.T, TM = process.env.TM, TTYD = process.env.TTYD, PHA = process.argv[2];
let sai = 0;
const ok = (ten, d, them) => { if (!d) sai++; console.log((d ? 'ok   ' : 'HONG ') + 'AC-170 ' + ten + (d || them === undefined ? '' : '  (' + String(them).slice(0, 300) + ')')); };
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
const tm = (...a) => spawnSync(TM, ['-L', 'fa-cau', ...a], { encoding: 'utf8', env: { ...process.env, TMUX_TMPDIR: T + '/tm' } });

// ANH=<thư mục>: chụp cho người xem, không chấm. Mỗi cảnh ở rộng 1280 và 1024; loc là phần tử, không có thì cả trang.
async function anh(p, ten, loc) {
  if (!process.env.ANH) return;
  for (const w of [1280, 1024]) {
    await p.setViewportSize({ width: w, height: 900 }); await ngu(400);
    const tep = `${process.env.ANH}/cau-hinh-${ten}-${w}.png`;
    if (loc) await loc.screenshot({ path: tep }); else await p.screenshot({ path: tep });
  }
  await p.setViewportSize({ width: 1180, height: 900 }); await ngu(300);
}

async function hang(cd, ten) {
  const h = cd.locator(`#cc-ds .cc-hang[data-ten="${ten}"]`);
  return { h, chu: (await h.textContent()) || '' };
}

async function moThu(p, ssh) {
  const r = await ssh.evaluate(async () => { window.moHost('thu'); await new Promise((x) => setTimeout(x, 2500)); const b = document.querySelector('#bao'); return { bao: b.hidden ? '' : b.textContent, link: !!b.querySelector('a') }; });
  return r;
}

async function terminalChay(p) {
  const st = await p.evaluate(async () => (await fetch('/ssh/trang-thai')).json());
  const ph = st.phien && st.phien.thu;
  ok('cầu có Phiên thu với url ttyd', !!(ph && ph.url), JSON.stringify(st).slice(0, 300));
  if (!ph) return;
  const q = await p.context().newPage();
  await q.goto(ph.url);
  let ls = '';
  for (let i = 0; i < 40; i++) { await ngu(250); ls = tm('list-sessions', '-F', '#{session_name}').stdout || ''; if (ls.trim()) break; }
  const phien = ls.trim().split('\n')[0];
  ok('ttyd bật tmux của Setup, có phiên trên socket thử', !!phien, ls);
  let man = '';
  for (let i = 0; i < 40 && phien; i++) {
    await ngu(300);
    if (i === 6) tm('send-keys', '-t', '=' + phien + ':', 'echo JIG-OK-$((40+2))', 'Enter');
    man = tm('capture-pane', '-p', '-t', '=' + phien + ':').stdout || '';
    if (/JIG-OK-42/.test(man)) break;
  }
  ok('terminal thật: ssh tới sshd thử, shell trả lời', /JIG-OK-42/.test(man), man.trim().split('\n').slice(-5).join(' | '));
  await q.close();
  await p.evaluate(async () => fetch('/ssh/tat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ host: 'thu' }) }));
}

(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:8499');
  const c = await b.newContext({ viewport: { width: 1180, height: 900 } }), p = await c.newPage();
  const loi = []; p.on('pageerror', (e) => loi.push(String(e)));
  await p.goto('http://127.0.0.1:8491/#cai-dat'); await ngu(1500);
  const cd = p.frameLocator('#cd-khung iframe');
  if (PHA === 'pha1') {
    let tmx = await hang(cd, 'tmux'), td = await hang(cd, 'ttyd');
    ok('Setup: tmux Not found, cách cài brew install tmux', /Not found/.test(tmx.chu) && /brew install tmux/.test(tmx.chu), tmx.chu);
    ok('Setup: ttyd Not found', /Not found/.test(td.chu), td.chu);
    ok('Setup: huy hiệu đếm công cụ thiếu', /not found/.test(await cd.locator('#b-cong-cu').textContent()));
    await anh(p, 'b-not-found', cd.locator('#c-cong-cu'));
    // màn SSH trước khi nhập
    await p.goto('http://127.0.0.1:8491/#ssh'); await ngu(1500);
    const sshF = p.frames().find((f) => /\/ssh$/.test(f.url()));
    let r = await moThu(p, sshF);
    ok('SSH: báo thiếu tmux và ttyd, có link Open Setup', /cannot find tmux and ttyd/.test(r.bao) && r.link, JSON.stringify(r));
    await anh(p, 'd-ssh-thieu');
    await p.frameLocator('#ssh-khung iframe').locator('#bao a').click(); await ngu(600);
    ok('Open Setup chuyển sang màn Setup', await p.evaluate(() => location.hash === '#cai-dat'));
    // đường sai rồi đúng
    tmx = await hang(cd, 'tmux');
    await tmx.h.locator('input').fill('/usr/bin/true'); await tmx.h.locator('button', { hasText: 'Check' }).click(); await ngu(800);
    tmx = await hang(cd, 'tmux');
    ok('đường không phải tmux bị từ chối, hàng vẫn Not found', /does not look like tmux/.test(tmx.chu) && /Not found/.test(tmx.chu), tmx.chu);
    await anh(p, 'c-check-sai', cd.locator('#c-cong-cu'));
    await tmx.h.locator('input').fill(TM); await tmx.h.locator('button', { hasText: 'Check' }).click(); await ngu(1000);
    tmx = await hang(cd, 'tmux');
    ok('nhập đường tmux đúng: found, set by you', tmx.chu.includes(TM + ' · set by you') && /found/.test(tmx.chu), tmx.chu);
    td = await hang(cd, 'ttyd');
    await td.h.locator('input').fill(TTYD); await td.h.locator('button', { hasText: 'Check' }).click(); await ngu(1000);
    td = await hang(cd, 'ttyd');
    ok('nhập đường ttyd đúng: found', td.chu.includes(TTYD + ' · set by you'), td.chu);
    ok('Setup báo đã đặt', /ttyd is set/.test(await cd.locator('#m-cong-cu').textContent()));
    // giờ mở được terminal, không mở lại cầu
    await p.goto('http://127.0.0.1:8491/#ssh'); await ngu(1500);
    r = await moThu(p, p.frames().find((f) => /\/ssh$/.test(f.url())));
    ok('SSH sau khi nhập: không còn báo thiếu', !/cannot find/.test(r.bao), JSON.stringify(r));
    await terminalChay(p);
  } else if (PHA === 'pha3') {
    ok('lượt login shell: Setup ghi all found', (await cd.locator('#b-cong-cu').textContent()) === 'all found', await cd.locator('#cc-ds').textContent());
    await anh(p, 'a-du', cd.locator('#c-cong-cu'));
  } else {
    const tmx = await hang(cd, 'tmux');
    ok('mở lại cầu: tmux vẫn found, set by you', tmx.chu.includes(TM + ' · set by you'), tmx.chu);
    await p.goto('http://127.0.0.1:8491/#ssh'); await ngu(1500);
    const r = await moThu(p, p.frames().find((f) => /\/ssh$/.test(f.url())));
    ok('mở lại cầu: SSH không báo thiếu', !/cannot find/.test(r.bao), JSON.stringify(r));
    await terminalChay(p);
  }
  ok('không có lỗi JS trên trang', loi.length === 0, loi.join(' | '));
  await c.close(); await b.close().catch(() => {});
  process.exit(sai ? 1 : 0);
})().catch((e) => { console.log('HONG AC-170 e2e văng: ' + e.message); process.exit(1); });

// e2e_to_chuc.cjs — AC-171, gọi từ tests/e2e_to_chuc.sh trên Mac. Bấm thật trên Chrome headless (CDP 8549) vào cầu thử E2E_URL.
// pha1: Setup mặc định, GitLab lấy dòng devops.env thử → nhập sai, Save báo trong hàng, không lưu → Check từng ô vào máy giả → Save đúng → link token, Argo, Setup tự kiểm token
//       đi tới máy mới ngay, không mở lại cầu. pha2: cầu mở lại với JENKINS_NONPROD_URL → hàng Jenkins ghi set by, ô khoá.
// ANH=<thư mục>: chụp mục Organization ở rộng 1280 và 1024, tên url-<cảnh>-<rộng>.png.
const { chromium } = require(require('os').homedir() + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const fs = require('fs');
const URL_ = process.env.E2E_URL, W = process.env.W, PHA = process.argv[2];
if (!URL_ || !W || /:8301/.test(URL_)) { console.log('Thiếu E2E_URL, W hoặc đang trỏ cầu thật'); process.exit(3); }
let sai = 0;
const ok = (ten, d, them) => { if (!d) sai++; console.log((d ? 'ok   ' : 'HONG ') + 'AC-171 ' + ten + (d || them === undefined ? '' : '  (' + String(them).slice(0, 300) + ')')); };
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
const MAY = { jenkins: 'https://localhost:8544', gitlab: 'https://localhost:8545', argo: 'https://localhost:8546', aws: 'https://localhost:8547/start' };

async function anh(p, cd, ten) {
  if (!process.env.ANH) return;
  for (const w of [1280, 1024]) {
    await p.setViewportSize({ width: w, height: 900 }); await ngu(500);
    await cd.locator('#c-to-chuc').screenshot({ path: `${process.env.ANH}/url-${ten}-${w}.png` });
  }
  await p.setViewportSize({ width: 1180, height: 900 }); await ngu(300);
}

const hang = async (cd, ten) => { const h = cd.locator(`#tc-ds .cc-hang[data-ten="${ten}"]`); return { h, chu: (await h.textContent()) || '' }; };
const go = async (cd, ten, chu) => { const { h } = await hang(cd, ten); await h.locator('input').fill(chu); };
const bao = async (cd, ten) => (await (await hang(cd, ten)).h.locator('p[role=status]').textContent()) || '';
const luu = async (cd) => { await cd.locator('#n-tc').click(); await ngu(900); };
const kiemO = async (cd, ten) => { const { h } = await hang(cd, ten); const t0 = Date.now(); await h.locator('button', { hasText: 'Check' }).click();
  await h.locator('p[role=status]').filter({ hasNotText: /^Checking/ }).filter({ hasText: /\S/ }).waitFor({ timeout: 8000 }).catch(() => {}); return Date.now() - t0; };

(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:8549');
  const c = await b.newContext({ viewport: { width: 1180, height: 900 } }), p = await c.newPage();
  const loi = []; p.on('pageerror', (e) => loi.push(String(e)));
  await p.goto(URL_ + '#cai-dat'); await ngu(2000);
  const cd = p.frameLocator('#cd-khung iframe');
  await cd.locator('#c-to-chuc').scrollIntoViewIfNeeded();
  if (PHA === 'pha1') {
    const ten = await cd.locator('#tc-ds .cc-hang strong').allTextContents();
    ok('Setup có mục Organization với sáu ô (FR-122 thêm Jenkins PROD, Argo PROD)', (await cd.locator('#c-to-chuc h2').textContent()) === 'Organization' && JSON.stringify(ten) === JSON.stringify(['Jenkins URL', 'GitLab URL', 'Argo URL', 'Jenkins PROD URL', 'Argo PROD URL', 'AWS access portal URL']), ten);
    const jk = await hang(cd, 'jenkins');
    ok('mặc định: Jenkins hiện địa chỉ AEH và nguồn default', /jenkins\.nonprod\.tooling\.systematicfunctions\.com/.test(jk.chu) && /default/.test(jk.chu), jk.chu);
    const gl = await hang(cd, 'gitlab');
    ok('devops.env thử có GITLAB_URL: GitLab hiện dòng đó, from devops.env', gl.chu.includes('https://gitlab.cu-trong-devops-env.invalid') && /from devops\.env/.test(gl.chu), gl.chu);
    ok('huy hiệu 1 changed (dòng devops.env)', (await cd.locator('#b-to-chuc').textContent()) === '1 changed');
    await anh(p, cd, 'mac-dinh');

    // nhập sai: báo trong hàng, không lưu ô nào
    await go(cd, 'jenkins', 'http://localhost:8544'); await go(cd, 'gitlab', MAY.gitlab + '/group'); await go(cd, 'argo', MAY.argo);
    await luu(cd);
    ok('Save sai: hàng Jenkins báo https://', /https:\/\//.test(await bao(cd, 'jenkins')), await bao(cd, 'jenkins'));
    ok('Save sai: hàng GitLab báo đường thừa', /path after the host/.test(await bao(cd, 'gitlab')), await bao(cd, 'gitlab'));
    ok('Save sai: hàng Argo đúng không có lỗi, câu chung Nothing was saved', (await bao(cd, 'argo')) === '' && /Nothing was saved/.test(await cd.locator('#m-to-chuc').textContent()));
    ok('Save sai: không có tệp to-chuc.json', !fs.existsSync(W + '/../to-chuc.json'));
    ok('Save sai: hàng Argo vẫn default, chữ đã gõ còn nguyên', /default/.test((await hang(cd, 'argo')).chu) && (await (await hang(cd, 'jenkins')).h.locator('input').inputValue()) === 'http://localhost:8544');
    await anh(p, cd, 'nhap-sai');

    // Check từng ô vào máy giả, chưa lưu
    for (const [t, re] of [['jenkins', /Jenkins 2\.462\.3 answered/], ['gitlab', /GitLab answered/], ['argo', /Argo CD answered/], ['aws', /AWS access portal answered \(HTTP 302\)/]]) {
      await go(cd, t, MAY[t]);
      const ms = await kiemO(cd, t);
      ok(`Check ${t}: ${re.source.replace(/\\/g, '')} trong ${ms} ms (≤ 5 s)`, re.test(await bao(cd, t)) && ms <= 5000, await bao(cd, t));
    }
    await go(cd, 'gitlab', 'https://khong-co-may.invalid');
    const ms = await kiemO(cd, 'gitlab');
    ok(`Check máy không có: báo Cannot find trong ${ms} ms`, /Cannot find khong-co-may\.invalid|did not answer|Cannot reach|refused/.test(await bao(cd, 'gitlab')) && ms <= 5000, await bao(cd, 'gitlab'));
    ok('Check không lưu gì', !fs.existsSync(W + '/../to-chuc.json'));

    // Save đúng
    await go(cd, 'gitlab', MAY.gitlab);
    await luu(cd);
    ok('Save đúng: câu Saved', /^Saved\./.test(await cd.locator('#m-to-chuc').textContent()), await cd.locator('#m-to-chuc').textContent());
    for (const t of Object.keys(MAY)) { const x = await hang(cd, t); ok(`Save đúng: ${t} set by you, ${MAY[t]}`, x.chu.includes(MAY[t]) && /set by you/.test(x.chu), x.chu); }
    ok('huy hiệu 4 changed', (await cd.locator('#b-to-chuc').textContent()) === '4 changed');
    ok('link token GitLab, Jenkins, Argo đổi ngay', (await cd.locator('#a-gitlab').getAttribute('href')).startsWith(MAY.gitlab + '/-/user_settings/') && (await cd.locator('#a-jenkins').getAttribute('href')) === MAY.jenkins + '/me/configure'
      && (await cd.locator('#a-argo').getAttribute('href')) === MAY.argo);
    await anh(p, cd, 'da-dat');
    // dùng ngay: Setup tự kiểm token bằng skill thật, không mở lại cầu
    await cd.locator('#lai').click();
    await cd.locator('#b-gitlab').filter({ hasText: 'thu-gitlab' }).waitFor({ timeout: 40000 }).catch(() => {});
    await cd.locator('#b-jenkins').filter({ hasText: 'thu-jenkins' }).waitFor({ timeout: 40000 }).catch(() => {});
    ok('Check again: skill thật hỏi GitLab mới, ra user thu-gitlab', (await cd.locator('#b-gitlab').textContent()) === 'thu-gitlab', await cd.locator('#b-gitlab').textContent() + ' ' + await cd.locator('#m-gitlab').textContent());
    ok('Check again: skill thật hỏi Jenkins mới, ra user thu-jenkins', (await cd.locator('#b-jenkins').textContent()) === 'thu-jenkins', await cd.locator('#b-jenkins').textContent() + ' ' + await cd.locator('#m-jenkins').textContent());
    const st = await p.evaluate(async () => (await fetch('/cai-dat/trang-thai')).json());
    ok('cầu: argo_view (app Mac, tab Argo) đã theo Argo mới', st.argo && st.argo.url === MAY.argo, st.argo && st.argo.url);
  } else {
    const jk = await hang(cd, 'jenkins');
    ok('biến thắng: Jenkins hiện https://127.0.0.1:8544 · set by JENKINS_NONPROD_URL', jk.chu.includes('https://127.0.0.1:8544') && /set by JENKINS_NONPROD_URL/.test(jk.chu), jk.chu);
    ok('ô Jenkins khoá, có câu giải thích', (await jk.h.locator('input').isDisabled()) && /JENKINS_NONPROD_URL is set, so Jig uses it/.test(jk.chu));
    ok('ô khác vẫn là giá trị đã Save', /set by you/.test((await hang(cd, 'gitlab')).chu));
    await anh(p, cd, 'bien');
  }
  ok('không có lỗi JS trên trang', loi.length === 0, loi.join(' | '));
  await c.close(); await b.close().catch(() => {});
  process.exit(sai ? 1 : 0);
})().catch((e) => { console.log('HONG AC-171 e2e văng: ' + e.message); process.exit(1); });

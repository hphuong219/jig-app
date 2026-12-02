#!/usr/bin/env node
// argo_login.cjs — chạy TRÊN MAC: mở cửa sổ Chrome riêng để người dùng tự đăng nhập SSO Argo CD, lấy cookie argocd.token lưu vào tệp 600.
// Không nhập hộ tài khoản, không in token, không đụng devops.env. Hồ sơ Chrome riêng giữ phiên Microsoft nên lần sau thường không phải gõ lại.
const fs = require('fs'), path = require('path');
// Đường dự phòng, chỉ dùng khi bấm «Dùng cửa sổ riêng». Cần playwright-core: đặt CAU_PLAYWRIGHT hoặc `npm i playwright-core` trong thư mục này.
const { chromium } = require(process.env.CAU_PLAYWRIGHT || (fs.existsSync(path.join(__dirname, 'node_modules/playwright-core')) ? path.join(__dirname, 'node_modules/playwright-core') : process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core'));
const URL_ARGO = (process.env.ARGO_URL || 'https://argocd.int.nonprod.tooling.authenticeducationhub.com').replace(/\/$/, '');
const TEP = process.env.CAU_ARGO_TOKEN || process.env.HOME + '/.config/fa-cau/argo-nonprod.token';
const HO_SO = process.env.CAU_ARGO_PROFILE || process.env.HOME + '/.config/fa-cau/chrome-argo';
const HAN = Number(process.env.CAU_ARGO_HAN || 300) * 1000;

// Cookie dài bị Argo chia thành argocd.token, argocd.token-1…; mảnh đầu mang tiền tố "<số mảnh>:".
const ghep = (ds) => {
  const manh = ds.filter((c) => /^argocd\.token(-\d+)?$/.test(c.name)).sort((a, b) => Number(a.name.split('-')[1] || 0) - Number(b.name.split('-')[1] || 0));
  return manh.map((c) => c.value).join('').replace(/^\d+:/, '');
};
const conHan = (t) => {
  try {
    const p = t.split('.');
    return p.length === 3 && JSON.parse(Buffer.from(p[1], 'base64url')).exp > Date.now() / 1000 + 60;
  } catch { return false; }
};

(async () => {
  fs.mkdirSync(path.dirname(TEP), { recursive: true, mode: 0o700 });
  fs.mkdirSync(HO_SO, { recursive: true, mode: 0o700 });
  const ctx = await chromium.launchPersistentContext(HO_SO, { channel: 'chrome', headless: process.env.ARGO_HEADLESS === '1', viewport: null, args: ['--window-size=960,760'], ignoreDefaultArgs: ['--enable-automation'] });
  let dong = false;
  ctx.on('close', () => { dong = true; });
  const pg = ctx.pages()[0] || await ctx.newPage();
  await pg.goto(`${URL_ARGO}/auth/login?return_url=${encodeURIComponent(URL_ARGO + '/applications')}`, { timeout: 30000 }).catch(() => {});
  const het = Date.now() + HAN;
  let cuoi = 'page not opened yet';  // chỉ tên cookie và độ dài, để biết kẹt ở đâu mà không lộ token
  while (Date.now() < het && !dong) {
    const ds = await ctx.cookies(URL_ARGO).catch(() => []);
    const t = ghep(ds);
    try { cuoi = `Last page: ${new URL(pg.url()).host}. Argo cookies: ${ds.filter((c) => c.name.startsWith('argocd')).map((c) => `${c.name} (${c.value.length})`).join(', ') || 'none'}.`; } catch {}
    if (conHan(t)) {
      const tam = TEP + '.tmp';
      fs.writeFileSync(tam, t, { mode: 0o600 });
      fs.renameSync(tam, TEP);
      await ctx.close();
      console.log('Argo token saved.');
      process.exit(0);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  const quaGio = !dong;
  if (quaGio) await ctx.close();
  console.log((quaGio ? 'Timed out waiting for sign-in. ' : 'Window closed before sign-in finished. ') + cuoi);
  process.exit(3);
})().catch((e) => { console.log('Error: ' + String(e.message || e).slice(0, 200)); process.exit(1); });

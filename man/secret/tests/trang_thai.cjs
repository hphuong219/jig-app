// Trạng thái P4 của màn Secrets cho tests/proto/chay.cjs (PRD Jig Midnight §8: profile ok, expired, none; Sign in hai pha; danh sách nhóm và không nhóm;
// drawer Keys ba nguồn; Hold; menu profile; hộp Fetch; bốn tab còn lại). Mỗi hàm đưa hai bên về cùng trạng thái bằng cùng một chuỗi thao tác.
// Bên app: cầu thử của do_1_1.sh không có ~/.aws/config, nên mọi đường /sm/* của khung màn được trả bằng dữ liệu SAO đúng dữ liệu giả của prototype
// (screens/secret.js: PROFILES.eduai, mk(), hash(), cell(), Push, Files) qua page.route, rồi nạp lại iframe của màn. Chỉ dùng cho phép đo, không là dữ liệu thật.
const H = 60;
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const KEYS = ['DATABASE_URL', 'REDIS_URL', 'JWT_PUBLIC_KEY', 'JWT_ISSUER', 'LOG_LEVEL', 'SENTRY_DSN', 'S3_BUCKET', 'OPENAI_API_KEY', 'KAFKA_BROKERS', 'HTTP_TIMEOUT_MS', 'FEATURE_FLAGS', 'SMTP_PASSWORD', 'PAYMENT_WEBHOOK_SECRET', 'CORS_ORIGINS'];
const kindOf = (k) => (/URL|DSN|ORIGINS|BROKERS/.test(k) ? 'URL' : /MS$|PORT/.test(k) ? 'number' : /KEY|SECRET|PASSWORD/.test(k) ? 'secret' : /FLAGS/.test(k) ? 'JSON' : 'text');
const SVC = ['ai-store', 'assignment-practice', 'bff-master-workshop', 'bff-platform-console', 'bff-workshop', 'classroom-session', 'eaw-conversation', 'eaw-notification', 'eaw-payment',
  'file-management', 'identity-workspace', 'learning-insights', 'lesson-authoring', 'organization-seats', 'platform-operations'];
const WS = { ten: 'EduAI', tag: 'eduai', du_an: 'eduai-workshop-adlc' };
const ENVS = ['SIT', 'PT', 'UAT', 'PREPROD'];
const PROFILES = [
  { id: 'eduai-nonprod', role: 'DevOpsEngineer', region: 'ap-southeast-1', envs: ['SIT', 'PT'], status: 'ok', left: 5 * H + 40, shared: false },
  { id: 'eduai-uat', role: 'DevOpsEngineer', region: 'ap-southeast-1', envs: ['UAT'], status: 'expired', left: 0, shared: false },
  { id: 'eduai-preprod', role: 'ReadOnlySecrets', region: 'ap-southeast-1', envs: ['PREPROD'], status: 'none', left: 0, shared: false },
  { id: 'aeh-shared-dev', role: 'PowerUser', region: 'ap-southeast-1', envs: ['SIT'], status: 'ok', left: 75, shared: true },
];
const ACCT = { 'eduai-nonprod': '412788901123', 'aeh-shared-dev': '190233847562' };
const path = (env) => `~/devops-tool/resources/${WS.du_an}/${env.toLowerCase()}/aws_secrets_${env.toLowerCase()}.json`;
function mk(tag, env, svc, p) {
  const h = hash(tag + env + svc), n = 5 + (h % 9);
  const keys = KEYS.filter((_, i) => (h >> i) & 1 || i < 3).slice(0, n);
  const name = `${tag}/${env.toLowerCase()}/${svc}`, hf = hash(name);
  const fetched = hf % 3 === 0 ? { phut: 2 * 24 * 60 + (hf % 600), keys: (hf >> 4) % 3 === 0 ? keys.slice(0, -2) : [...keys] } : null;
  return { name, env, svc, keys, upd: (h % 40) * 37 + 20, arn: `arn:aws:secretsmanager:${p.region}:${ACCT[p.id]}:secret:${name}-${(h % 0xffffff).toString(36).slice(0, 6)}`, fetched, path: path(env) };
}
function secretsIn(p) {
  const own = p.envs.flatMap((env) => SVC.filter((s, i) => !(p.shared && i % 3)).map((svc) => mk(WS.tag, env, svc, p)));
  const hidden = p.shared ? ['cfm', 'lms'].length * 4 : 0;
  return { own, hidden, envs: p.envs };
}
function compareEnv(a, b) {
  const hang = [];
  SVC.slice(0, 9).forEach((svc) => KEYS.slice(0, 10).forEach((k) => {
    const h = hash(svc + k + a + b) % 23;
    if (h === 0) hang.push({ secret: svc, field: k, a: kindOf(k), b: 'missing', ket: ['chi_a'], chuoi: ['x'] });
    else if (h === 1) hang.push({ secret: svc, field: k, a: 'missing', b: kindOf(k), ket: ['chi_b'], chuoi: ['x'] });
    else if (h === 2) hang.push({ secret: svc, field: k, a: kindOf(k), b: kindOf(k), ket: ['nhac_env'], nhac_a: [], nhac_b: [a.toLowerCase()] });
    else if (h === 3) hang.push({ secret: svc, field: k, a: kindOf(k), b: 'text', ket: ['kieu'] });
    else if (h < 9) hang.push({ secret: svc, field: k, a: kindOf(k), b: kindOf(k), ket: ['khac'] });
  }));
  return { kieu: 'env', env_a: a.toLowerCase(), env_b: b.toLowerCase(), hang, tep_a: { dau: '1' }, tep_b: { dau: '2' } };
}
function matrix() {
  const hang = SVC.map((s) => ({ service: s, o: Object.fromEntries(ENVS.map((e) => {
    const h = hash(s + e) % 11, keys = KEYS.filter((_, i) => (hash(s + i) % 5) === 0).slice(0, 3);
    const o = h < 6 ? { tt: 'ok', ds: [] } : h < 7 ? { tt: 'loi', ds: keys.map((bien) => ({ nhom: 'bat_buoc_thieu', bien })) } : h < 8 ? { tt: 'luat', ds: keys.map((bien) => ({ nhom: 'bat_buoc_thieu', bien })) }
      : h < 9 ? { tt: 'vua', ds: keys.map((bien) => ({ nhom: 'nham_moi_truong', bien })) } : h < 10 ? { tt: 'ok', ds: [], chua_day: keys } : null;
    return [e.toLowerCase(), o];
  }).filter(([, o]) => o)) }));
  return { env: ENVS.map((e) => e.toLowerCase()), hang };
}
function push(env) {
  const p = PROFILES.find((x) => x.envs.includes(env));
  if (!p || p.status !== 'ok') return { khoa: { profile: p ? p.id : '', env } };
  const muc = SVC.map((s) => ({ s, h: hash(s + env) % 7 })).filter((x) => x.h < 3).map((x) => {
    const add = x.h === 0 ? 2 : 0, chg = 1 + (x.h % 2), del = x.h === 2 ? 1 : 0;
    return { key: `${WS.tag}/${env.toLowerCase()}/${x.s}`, ghi: true, chon: !del, them: KEYS.slice(0, add), doi: KEYS.slice(0, chg), bot: KEYS.slice(0, del), canh_bao: del ? ['Will delete on AWS: DATABASE_URL'] : [] };
  });
  return { ma: 'm', profile: p.id, env, muc };
}
const files = () => ({ tep: ENVS.flatMap((e, i) => [
  { env: e.toLowerCase(), ten: `aws_secrets_${e.toLowerCase()}.json`, kind: 'current', phut: 30 + i * 200, so_key: 120 + i * 7, xoa_duoc: false },
  { env: e.toLowerCase(), ten: `aws_secrets_${e.toLowerCase()}.backup-2026-11-2${7 - i}-0930.json`, kind: 'backup', phut: 2600 + i * 900, so_key: 118 + i * 7, xoa_duoc: true },
]) });

function reply(url, method, body) {
  const u = new URL(url), q = u.searchParams, p = u.pathname;
  if (p === '/sm/profile') return { profile: PROFILES, ws: WS, envs: ENVS };
  if (p === '/sm/ds') return secretsIn(PROFILES.find((x) => x.id === q.get('profile')) || PROFILES[0]);
  if (p === '/sm/dang-nhap' && method === 'POST') return { ok: true, lenh: `aws sso login --profile ${body.profile}`, pha: 'open' };
  if (p === '/sm/dang-nhap') return { pha: 'wait', ma: ['WXKD-PLQM', 'HRTV-ZMCA', 'QPLN-8FJS'][hash('eduai-uat') % 3], profile: 'eduai-uat' };
  if (p === '/sm/so-env') return compareEnv(body.env_a.toUpperCase(), body.env_b.toUpperCase());
  if (p === '/sm/ma-tran') return matrix();
  if (p === '/sm/vi-tri') return { vi_tri: Object.fromEntries(KEYS.map((x) => [x, [{ tep: 'src/config.ts', dong: (hash(x) % 90) + 10 }]])) };
  if (p === '/sm/day-thu') return push(body.env);
  if (p === '/sm/tep2') return files();
  if (p === '/sm/gia-tri') return { gt: 'probe-value' };
  return null;
}

// Màn của bên: prototype là trang; app là iframe của màn trong shell
const scr = (page, ben) => (ben === 'proto' ? page : page.frames().find((f) => /\/secret(\?|$)/.test(f.url())) || page.mainFrame());

async function setup(page, ben) {
  if (ben !== 'app') return page;
  await page.route(/\/sm\//, async (route) => {
    const r = route.request();
    let body = {};
    try { body = JSON.parse(r.postData() || '{}'); } catch { /* không có thân */ }
    const d = reply(r.url(), r.method(), body);
    if (d) await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
    else await route.continue();
  });
  const f = scr(page, ben);
  await f.evaluate(() => location.reload());
  await f.waitForLoadState('load').catch(() => {});
  await f.waitForSelector('.sm-prof, .page-head', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900);
  return scr(page, ben);
}
const pick = async (f, page, id) => { await f.click('[data-pick]'); await page.waitForTimeout(300); await f.click(`.sm-opt[data-id="${id}"]`); await page.waitForTimeout(900); };
const tab = async (f, page, id) => { await f.click(`.tabs [data-id=${id}]`); await page.waitForTimeout(1200); };
async function keysOf(page, ben, sel) {
  const f = await setup(page, ben);
  const row = sel === 'none' ? f.locator('.sm-row[data-n]:not(:has(.sm-fetched))').first() : f.locator(`.sm-row[data-n]:has(.sm-fetched.${sel})`).first();
  await row.locator('[data-a=keys].btn').click(); await page.waitForTimeout(700);
  return f;
}

module.exports = {
  _reply: reply, // dữ liệu sao của cầu, dùng lại ở man/secret/tests/sm_dung.test.cjs (không phải trạng thái)
  async ok(page, ben) { await setup(page, ben); },
  // Trạng thái mặc định (chay.cjs gọi _mac_dinh, D-27): bên app cùng secret mẫu của prototype
  async _mac_dinh(page, ben) { await setup(page, ben); },
  async flat(page, ben) { const f = await setup(page, ben); await f.click('[data-group]'); await page.waitForTimeout(600); },
  async search(page, ben) { const f = await setup(page, ben); await f.fill('[data-q]', 'zzzz-khong-co'); await page.waitForTimeout(400); },
  async menu(page, ben) { const f = await setup(page, ben); await f.click('[data-pick]'); await page.waitForTimeout(500); },
  async expired(page, ben) { const f = await setup(page, ben); await pick(f, page, 'eduai-uat'); },
  async none(page, ben) { const f = await setup(page, ben); await pick(f, page, 'eduai-preprod'); },
  async 'signin-open'(page, ben) { const f = await setup(page, ben); await pick(f, page, 'eduai-uat'); await f.click('[data-signin]'); await page.waitForTimeout(350); },
  async 'signin-wait'(page, ben) { const f = await setup(page, ben); await pick(f, page, 'eduai-uat'); await f.click('[data-signin]'); await page.waitForTimeout(1700); },
  async 'keys-ok'(page, ben) { await keysOf(page, ben, 'ok'); },
  async 'keys-miss'(page, ben) { await keysOf(page, ben, 'warn'); },
  async 'keys-none'(page, ben) { await keysOf(page, ben, 'none'); },
  async hold(page, ben) {
    const f = await keysOf(page, ben, 'ok');
    const b = f.locator('.drawer [data-hold]:not([disabled])').first(); const box = await b.boundingBox();
    if (box) { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.waitForTimeout(500); }
  },
  async fetch(page, ben) { const f = await setup(page, ben); await f.locator('.sm-row[data-n] [data-a=fetch]').first().click(); await page.waitForTimeout(600); },
  async cmp(page, ben) { const f = await setup(page, ben); await tab(f, page, 'env'); await f.click('[data-go]'); await page.waitForTimeout(1300); },
  async 'cmp-bar'(page, ben) { const f = await setup(page, ben); await tab(f, page, 'env'); },
  async matrix(page, ben) { const f = await setup(page, ben); await tab(f, page, 'matrix'); },
  async 'matrix-cell'(page, ben) { const f = await setup(page, ben); await tab(f, page, 'matrix'); await f.locator('.sm-mx-c.err').first().click(); await page.waitForTimeout(700); },
  async push(page, ben) { const f = await setup(page, ben); await tab(f, page, 'push'); },
  async 'push-lock'(page, ben) { const f = await setup(page, ben); await tab(f, page, 'push'); await f.click('.seg [data-env=PREPROD]'); await page.waitForTimeout(1000); },
  async files(page, ben) { const f = await setup(page, ben); await tab(f, page, 'files'); },
};

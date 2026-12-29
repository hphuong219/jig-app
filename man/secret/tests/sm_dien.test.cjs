// PRD Jig Midnight FR-204 (AC-297), D-23, D-46, D-47: ngăn kéo Fill secrets, Paste JSON, Compare with code (build, main), Set value and push dựng bằng
// component Midnight thay trang 1.22 trong iframe; không còn ô Confirmation code (Q-M2); ghi ở PREPROD, PROD gõ tên env (FR-171).
// Dựng màn Secrets thật (man/secret/trang/sm.js + ui/jig.js) trên DOM giả (tests/dom_gia.cjs), cầu giả: dữ liệu sao prototype (trang_thai.cjs) cộng
// /sm/truong, /sm/luu, /sm/doi-chieu, /sm/day-thu, /sm/day, /sm/dan, /sm/bo-qua giả ở đây. Không trình duyệt, không cầu thật, không value thật.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { taoDom, suKien, Phan } = require('../../../tests/dom_gia.cjs');

const G = path.resolve(__dirname, '..', '..', '..');
const HOOK = require('./trang_thai.cjs');

const P = Phan.prototype;
const camel = (k) => k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const setA = P.setAttribute;
P.setAttribute = function (k, v) {
  setA.call(this, k, v);
  if (k.startsWith('data-')) this.dataset[camel(k)] = String(v);
  if (k === 'hidden' || k === 'disabled' || k === 'checked') this[k] = true;
};
const remA = P.removeAttribute;
P.removeAttribute = function (k) { remA.call(this, k); if (k.startsWith('data-')) delete this.dataset[camel(k)]; };
P.insertAdjacentHTML = P.insertAdjacentHTML || function (where, h) { const t = new Phan('div', this.ownerDocument); t.innerHTML = h; [...t.children].forEach((c) => (where === 'beforeend' ? this.append(c) : this.prepend(c))); };
for (const k of ['offsetWidth', 'offsetLeft', 'offsetHeight']) if (!(k in P)) Object.defineProperty(P, k, { get: () => 0 });
P.getClientRects = P.getClientRects || function () { return [1]; };
P.setSelectionRange = P.setSelectionRange || function () {};

const si = setInterval;
globalThis.setInterval = (f, ms) => { const t = si(f, ms); t.unref(); return t; };
const nghe = {};
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete';
doc.hidden = false;
const goi = [];
const than = []; // [đường, thân] của mọi POST
const ses = {};
const KEYS = ['DATABASE_URL', 'REDIS_URL', 'JWT_PUBLIC_KEY', 'JWT_ISSUER', 'LOG_LEVEL', 'SENTRY_DSN', 'S3_BUCKET', 'OPENAI_API_KEY', 'KAFKA_BROKERS', 'HTTP_TIMEOUT_MS', 'FEATURE_FLAGS', 'SMTP_PASSWORD', 'PAYMENT_WEBHOOK_SECRET', 'CORS_ORIGINS']; // KEYS của prototype
const SVC = ['ai-store', 'assignment-practice', 'bff-master-workshop'];
const SVC_ALL = HOOK._reply('http://x/sm/ma-tran', 'GET', {}).hang.map((h) => h.service);
// Tệp đã fetch của env: mỗi service 14 key của prototype; DATABASE_URL, JWT_PUBLIC_KEY, LOG_LEVEL mã cần mà trống; JWT_PUBLIC_KEY luật ≥ 32 byte; JWT_ISSUER sai luật;
// SENTRY_DSN mã đọc mà chưa có trong tệp; còn lại có value
const truong = (env) => ({
  tep: `aws_secrets_${env}.json`, sua_luc: 1764460800, co_doi_chieu: true, doi_chieu: { che_do: 'build', luc: '2026-11-30 09:00' }, bo_qua: [{ ten: 'landing-web', ly_do: 'not a set of fields' }], ghi_chu: [],
  service: SVC_ALL.map((s) => ({ key: `eduai/${env}/${s}`, ten: s, co_doi_chieu: true, nhan: s === 'bff-master-workshop' ? 'mot_phan' : '',
    truong: KEYS.map((k, i) => { const need = i < 6 && i % 2 === 0, moi = k === 'SENTRY_DSN'; return { ten: k, gt: need || moi ? '' : 'v-' + k.toLowerCase(), co: !need && !moi, bi_mat: /KEY|SECRET|PASSWORD/.test(k), can: need, khong_md: false, canh_bao: false, moi, the: k === 'JWT_ISSUER' ? [['nang', 'invalid value: not a URL']] : [], mac_dinh: '', goi: '', min_byte: k === 'JWT_PUBLIC_KEY' ? 32 : 0, luat: 'base64, 32 bytes' }; }) })),
});
let DC = null; // kết quả Compare with code giả theo chế độ
let DC_THAY = null; // AC-772: kết quả thay cho dcResult
const dcResult = (env, mode) => ({ env, che_do: mode, tep: `aws_secrets_${env}.json`, luc: '2026-12-01 08:00', kiem_cheo: ['❌ DATABASE_URL differs between ai-store and bff-master-workshop'], khong_co_ma: ['OLD_KEY'], ghi_chu: ['PREPROD has no manifest layer for this project: Jig compares with the code and .env.example only.'], vang_key: [],
  nguon: { 'ai-store': { so: 41, sha: 'abc1234', ref: 'main', luc: '2026-11-29' }, 'bff-master-workshop': { nhan: 'repo_trong' }, 'assignment-practice': { loi: 'GitLab 404' } },
  dich: { 'ai-store': { bat_buoc_thieu: ['DATABASE_URL'], nham_moi_truong: ['REDIS_URL'], khong_mac_dinh: ['LOG_LEVEL'], mac_dinh: ['HTTP_TIMEOUT_MS = 30s'], thua: [], so_ma: 9, so_env: 6, bo_qua: [{ bien: 'SENTRY_DSN', ly_do: 'set by the platform', nguoi: 'an', ngay: '2026-11-30' }] } } });
const PUSH_MUC = (env) => SVC.map((s, i) => ({ key: `eduai/${env.toLowerCase()}/${s}`, ghi: true, chon: true, them: [], doi: i === 0 ? ['JWT_PUBLIC_KEY'] : ['REDIS_URL', 'LOG_LEVEL'], bot: [], canh_bao: [] }));
const MATRIX_IGN = (() => { const m = HOOK._reply('http://x/sm/ma-tran', 'GET', {}); const o = m.hang[0].o[Object.keys(m.hang[0].o)[0]]; o.bo_qua = [{ bien: 'SENTRY_DSN', ly_do: 'set by the platform', nguoi: 'an', ngay: '2026-11-30' }]; return m; })();
let MX = MATRIX_IGN;
let SUA = null; // AC-779: sửa phản hồi /sm/truong cho một ca
function reply(u, method, body) {
  const url = new URL('http://x' + u), q = url.searchParams, p = url.pathname;
  if (p === '/sm/truong') { const t = truong(q.get('env')); if (SUA) SUA(t); return t; }
  if (p === '/sm/ma-tran') return MX;
  if (p === '/sm/luu') return { ket_qua: `Fields saved to aws_secrets_${body.env}.json: ${Object.values(body.thay).reduce((n, x) => n + Object.keys(x).length, 0)}. Previous version in aws_secrets_${body.env}.backup-x.json. Not pushed to AWS.`, doi_chieu: { ok: true } };
  if (p === '/sm/dan') return { ok: true };
  if (p === '/sm/doi-chieu' && method === 'POST') { DC = { ...dcResult(body.env, body.che_do), ...DC_THAY }; return { ok: true }; }
  if (p === '/sm/doi-chieu') return { dang: null, che_do: q.get('che_do'), ket_qua: DC && DC.che_do === q.get('che_do') ? DC : null };
  if (p === '/sm/day-thu') return { ma: 'm1', profile: 'eduai-nonprod', env: body.env, muc: PUSH_MUC(body.env) };
  if (p === '/sm/day') return { ok: body.chon, hong: [] };
  if (p === '/sm/bo-qua') return { ok: true, ket_qua: 'Ignored' };
  return HOOK._reply('http://x' + u, method, body);
}
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: () => true, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: () => null, setItem() {} }, innerWidth: 1440, innerHeight: 900, location: { hash: '#secret', reload() {} }, history: { replaceState() {} },
  navigator: {}, console: { error: (e) => goi.push('LOI ' + (e && e.message)) },
  async fetch(u, o = {}) {
    const body = o.body ? JSON.parse(o.body) : {};
    goi.push((o.method || 'GET') + ' ' + u);
    if (o.method === 'POST') than.push([u, body]);
    const d = reply(u, o.method || 'GET', body) ?? { loi: 'not mocked ' + u };
    return { json: async () => JSON.parse(JSON.stringify(d)) };
  },
};
window.top = window;
Object.assign(globalThis, { document: doc, sessionStorage: { getItem: (k) => ses[k] ?? null, setItem: (k, v) => { ses[k] = v; }, removeItem: (k) => { delete ses[k]; } },
  requestAnimationFrame: (f) => f(), CSS: { escape: (s) => String(s).replace(/["\\]/g, '\\$&') }, addEventListener: window.addEventListener, removeEventListener: window.removeEventListener });
const ngat = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const $ = (s) => doc.querySelector(s);
const $$ = (s) => doc.querySelectorAll(s);
const bam = (el) => { const e = suKien('click', { target: el }); for (let n = el; n && !e.dung; n = n.parentNode) { e.currentTarget = n; if (n.dispatchEvent) n.dispatchEvent(e); } };
const go = (el, v) => { el.value = v; el.dispatchEvent(suKien('input', { target: el })); };
const modal = () => $$('.backdrop').filter((b) => !b.classList.contains('out')).pop();
const nutCuoi = () => [...modal().querySelectorAll('.modal-foot .btn')].pop();
const sau = (u) => than.filter(([x]) => x === u);
let S;

test.before(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-sm-dien-'));
  const f = path.join(tmp, 'sm.mjs');
  fs.writeFileSync(f, fs.readFileSync(path.join(G, 'man/secret/trang/sm.js'), 'utf8').replace("from '/ui/jig.js'", `from ${JSON.stringify('file://' + path.join(G, 'ui/jig.js'))}`));
  try { await import('file://' + f); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  await ngat(60);
  S = globalThis.JIG ? globalThis.JIG.secret : (await import('file://' + path.join(G, 'ui/jig.js'))).JIG.secret;
});

// ── Hàm thuần ──
test('Paste JSON: JSON phẳng, dòng KEY=value (export, nháy, chú thích), và mọi lỗi đều không điền gì', () => {
  assert.deepStrictEqual(S.parsePaste('{"A_B": "x", "N": 3, "E": null}'), { gt: { A_B: 'x', N: '3', E: '' } });
  assert.deepStrictEqual(S.parsePaste('# c\nexport A=1\nB = "two words"\n\nC=\'q\''), { gt: { A: '1', B: 'two words', C: 'q' } });
  const loi = (t) => S.parsePaste(t).loi || '';
  assert.match(loi(''), /^Paste JSON or KEY=value lines first\.$/);
  assert.match(loi('{"A": {"b": 1}}'), /A has a nested value.*Nothing was filled\.$/);
  assert.match(loi('{"a": "x"}'), /a is not a field name: use capital letters, digits and _\. Nothing was filled\.$/);
  assert.match(loi('A=1\nA=2'), /^Line 2: A appears twice\. Nothing was filled\.$/);
  assert.match(loi('A=1\nnot a pair'), /^Line 2 is not KEY=value\. Nothing was filled\.$/);
  assert.match(loi('{"A": "' + 'x'.repeat(8193) + '"}'), /longer than 8192 characters/);
  assert.match(loi('{bad json'), /^Not valid JSON \(/);
  assert.match(loi('[1,2]'), /JSON must be one object/);
});

test('Paste JSON xếp từng key: trống bỏ, key Jig không thấy mã đọc thì hỏi (AC-779), phạm luật độ dài chặn, ô trống điền, trùng bỏ, có value thì chỉ thay khi bật Overwrite', () => {
  const s = truong('sit').service[0];
  const r = S.planPaste(s, { DATABASE_URL: 'postgres://h', REDIS_URL: 'v-redis_url', JWT_ISSUER: 'new', JWT_PUBLIC_KEY: 'short', NOPE: 'x', LOG_LEVEL: '  ', SENTRY_DSN: 'https://s' }, false, {});
  const by = Object.fromEntries(r.map((x) => [x.ten, x]));
  assert.strictEqual(by.DATABASE_URL.why, 'fill an empty field'); assert.ok(by.DATABASE_URL.ok);
  assert.strictEqual(by.REDIS_URL.why, 'skipped: same value already');
  assert.strictEqual(by.JWT_ISSUER.why, 'replace a value that breaks a rule'); assert.ok(by.JWT_ISSUER.ok);
  assert.strictEqual(by.JWT_PUBLIC_KEY.why, 'breaks a rule: 5 of 32 bytes'); assert.ok(by.JWT_PUBLIC_KEY.block && !by.JWT_PUBLIC_KEY.ok);
  assert.strictEqual(by.NOPE.why, 'Jig does not see the code reading this key'); assert.ok(by.NOPE.ask && !by.NOPE.ok, 'AC-779: hỏi, chưa điền');
  assert.strictEqual(by.LOG_LEVEL.why, 'skipped: empty value');
  assert.strictEqual(by.SENTRY_DSN.why, 'fill a missing field');
  assert.ok(r[0].ask, 'AC-779: key phải hỏi lên đầu');
  const th = r.filter((x) => !x.ask); assert.ok(th.findIndex((x) => !x.ok) > th.findLastIndex((x) => x.ok), 'rồi tới key điền được');
  const s2 = { ...s, truong: s.truong.map((f) => (f.ten === 'REDIS_URL' ? { ...f, gt: 'old' } : f)) };
  assert.strictEqual(S.planPaste(s2, { REDIS_URL: 'new' }, false, {})[0].why, 'skipped: already has a value');
  assert.strictEqual(S.planPaste(s2, { REDIS_URL: 'new' }, true, {})[0].why, 'replace the current value');
  assert.ok(S.planPaste({ ...s, co_doi_chieu: false }, { NOPE: 'x' }, true, {})[0].ask, 'chưa so với mã cũng hỏi; Overwrite không kéo theo');
});

test('Generate: năm kiểu, ngẫu nhiên thật trên Mac, đúng khuôn', () => {
  assert.deepStrictEqual(S.GEN.map((g) => g[0]), ['32 random bytes · base64', '32 random bytes · hex', '64 random bytes · base64', 'UUID', 'Password · 24 characters']);
  const [b, h, b64, u, p] = S.GEN.map((g) => g[2]());
  assert.match(b, /^[A-Za-z0-9+/]{43}=$/); assert.strictEqual(Buffer.from(b, 'base64').length, 32);
  assert.match(h, /^[0-9a-f]{64}$/); assert.strictEqual(Buffer.from(b64, 'base64').length, 64);
  assert.match(u, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.match(p, /^[^ '"]{24}$/);
  assert.notStrictEqual(S.GEN[0][2](), b);
  assert.strictEqual(S.tooShort({ min_byte: 32 }, 'abc'), 3); assert.strictEqual(S.tooShort({ min_byte: 32 }, ''), 0); assert.strictEqual(S.tooShort({ min_byte: 0 }, 'a'), 0);
});

// ── Ngăn kéo trên DOM giả ──
test('Config matrix: ô có phát hiện đã bỏ qua hiện biến, lý do, người, ngày; Fill in Secrets mở ngăn kéo Midnight đúng env, service, field (không iframe 1.22, không mã xác nhận)', async () => {
  bam($('.tabs [data-id=matrix]')); await ngat(60);
  const h0 = MATRIX_IGN.hang[0]; bam($(`.sm-mx-c[data-s="${h0.service}"][data-e="${Object.keys(h0.o)[0].toUpperCase()}"]`)); await ngat(60);
  assert.match($('[data-det]').textContent, /SENTRY_DSN.*ignored: set by the platform \(an, 2026-11-30\)/);
  const c = $$('.sm-mx-c.err').find((x) => !['PREPROD', 'PROD'].includes(x.dataset.e)), svc = c.dataset.s, env = c.dataset.e; bam(c); await ngat(60);
  const bien = $('[data-det] .sm-det-i code').textContent;
  bam($('[data-det] [data-fix]')); await ngat(80);
  assert.ok($('.drawer.sm-fl, .drawer .sm-fl'), 'ngăn kéo Fill');
  assert.ok(!$('.drawer iframe'), 'không còn iframe trang 1.22');
  assert.strictEqual($('.drawer-head h2').textContent, 'Fill secrets');
  assert.deepStrictEqual($$('.drawer .tabs button').map((b) => b.textContent.trim()), ['Fill secrets', 'Compare with code']);
  assert.ok(goi.includes('GET /sm/truong?env=' + env.toLowerCase()), goi.slice(-5).join(' | '));
  assert.strictEqual($('.drawer .seg [aria-selected=true]').dataset.env, env);
  assert.ok(!/Confirmation code/i.test($('.drawer').textContent));
  assert.strictEqual(doc.activeElement && doc.activeElement.getAttribute('aria-label'), `${bien} in ${svc}`, 'con trỏ ở field của phát hiện đầu (bộ lọc mở rộng khi field nằm ngoài lọc)');
  assert.match($('[data-fnote]').textContent, /landing-web holds a single value, not a set of fields, so Fill secrets does not list it\./);
});

test('Fill: thẻ service có số đếm, nhãn của Compare, chip partial; field bí mật không che (M-SM12); sửa một ô thì đếm và nút Save đổi chữ', async () => {
  const card = $$('.drawer [data-svc]').find((c) => c.getAttribute('aria-label') === 'ai-store');
  assert.match(card.querySelector('.sm-fl-cnt').textContent.replace(/\s+$/, ''), /^13 in file3 need a value3 empty1 read by code, not in file$/);
  const bff = $$('.drawer [data-svc]').find((c) => c.getAttribute('aria-label') === 'bff-master-workshop');
  assert.strictEqual(bff.querySelector('.sm-rtag').textContent, 'partial');
  const row = (n) => card.querySelector(`[data-f="${n}"]`);
  assert.match(row('DATABASE_URL').querySelector('[data-ftags]').textContent, /emptycode needs/);
  assert.match(row('JWT_ISSUER').querySelector('[data-ftags]').textContent, /invalid value: not a URL/);
  assert.ok(!row('JWT_PUBLIC_KEY').querySelector('[data-fin]').classList.contains('sm-fl-mask') && !row('JWT_PUBLIC_KEY').querySelector('[data-fshow]'));
  go(row('JWT_PUBLIC_KEY').querySelector('[data-fin]'), 'short');
  assert.match($('[data-fcount]').textContent, /^JWT_PUBLIC_KEY is 5 bytes\. The code requires at least 32\. Nothing can be saved until it is fixed\.$/);
  assert.ok($('[data-fsave]').disabled);
  assert.match(row('JWT_PUBLIC_KEY').querySelector('.sm-fl-short').textContent, /too short: 5 of 32 bytes/);
  go(row('JWT_PUBLIC_KEY').querySelector('[data-fin]'), '');
  go(row('DATABASE_URL').querySelector('[data-fin]'), 'postgres://db');
  assert.strictEqual($('[data-fcount]').textContent, 'Fields to save to aws_secrets_' + $('.drawer .seg [aria-selected=true]').dataset.env.toLowerCase() + '.json: 1');
  assert.match($('[data-fsave]').textContent, /Save 1 field to file/);
  assert.strictEqual(card.querySelector('[data-fed]').textContent, '1 edited');
  assert.strictEqual(S.unsavedAll(), 1, 'busy() của màn thấy bản nháp');
});

test('Generate trong Fill: menu năm mục, chọn là điền ô như khi gõ, Save đếm', async () => {
  const card = $$('.drawer [data-svc]').find((c) => c.getAttribute('aria-label') === 'ai-store'), r = card.querySelector('[data-f="LOG_LEVEL"]');
  const b = r.querySelector('[data-fgen]'); bam(b); await ngat();
  const items = $$('.ag-pop .sm-gen button');
  assert.strictEqual(items.length, 5); assert.strictEqual(b.getAttribute('aria-expanded'), 'true');
  bam(items[3]); await ngat();
  assert.match(r.querySelector('[data-fin]').value, /^[0-9a-f-]{36}$/);
  assert.strictEqual(doc.activeElement, r.querySelector('[data-fin]'));
  assert.match($('[data-fcount]').textContent, /: 2$/);
  assert.match($$('.toast').pop().textContent, /Generated a value for LOG_LEVEL in ai-store on this Mac\. It is saved only when you click Save to file\./);
});

test('Add field: tên viết hoa, trùng tên báo đỏ và chặn Save; tên hợp lệ đếm vào bản nháp', async () => {
  const card = () => $$('.drawer [data-svc]').find((c) => c.getAttribute('aria-label') === 'ai-store');
  bam(card().querySelector('[data-fadd]')); await ngat();
  const r = card().querySelector('.sm-fl-new'), n = r.querySelector('[data-fnn]'), v = r.querySelector('[data-fnv]');
  go(n, 'redis_url'); assert.strictEqual(n.value, 'REDIS_URL'); assert.match(r.querySelector('[data-fnt]').textContent, /This field already exists/);
  go(v, 'x'); bam($('[data-fsave]')); await ngat();
  assert.match($('[data-fmsg]').textContent, /Fix the new field names marked in red before saving\./);
  assert.ok(!modal(), 'không mở hộp lưu khi tên mới lỗi');
  go(n, 'NEW_FLAG'); assert.strictEqual(r.querySelector('[data-fnt]').textContent, 'new field');
  assert.match($('[data-fcount]').textContent, /: 3$/);
});

test('Save to file ở env thấp: hộp xác nhận không gõ env, gửi /sm/luu không có ma_xn, nạp lại tệp', async () => {
  const E = $('.drawer .seg [aria-selected=true]').dataset.env;
  bam($('[data-fsave]')); await ngat();
  assert.match(modal().querySelector('h2').textContent, /^Save 3 fields to aws_secrets_\w+\.json$/);
  assert.ok(!modal().querySelector('[data-gate]'), `${E} không gõ env`);
  assert.ok(!/Confirmation code/i.test(modal().textContent));
  bam(nutCuoi()); await ngat(60);
  const [, b] = sau('/sm/luu').pop();
  assert.strictEqual(b.env, E.toLowerCase()); assert.strictEqual(b.xac_nhan, E); assert.ok(!('ma_xn' in b));
  const key = Object.keys(b.thay).find((k) => k.endsWith('/ai-store'));
  assert.deepStrictEqual(Object.keys(b.thay[key]).sort(), ['DATABASE_URL', 'LOG_LEVEL', 'NEW_FLAG']);
  assert.match($('[data-fmsg]').textContent, /Fields saved to .*Not pushed to AWS\. Comparing with code again\./);
  assert.strictEqual(S.unsavedAll(), 0);
});

test('PREPROD: Save đòi gõ PREPROD, nút danger; đổi env khi có bản nháp thì hỏi bỏ', async () => {
  const seg = $('.drawer .seg'), pre = [...seg.querySelectorAll('button')].find((b) => b.dataset.env === 'PREPROD');
  bam(pre); await ngat(60);
  assert.ok(goi.includes('GET /sm/truong?env=preprod'));
  const card = $$('.drawer [data-svc]')[0];
  go(card.querySelector('[data-f="DATABASE_URL"] [data-fin]'), 'x');
  assert.ok($('[data-fsave]').classList.contains('danger'));
  bam($('[data-fsave]')); await ngat();
  const g = modal().querySelector('[data-gate]'); assert.ok(g && nutCuoi().disabled);
  go(g, 'PREPROD'); assert.ok(!nutCuoi().disabled);
  bam(modal().querySelector('.modal-foot .btn')); await ngat(); // Cancel
  bam([...$('.drawer .seg').querySelectorAll('button')].find((b) => b.dataset.env === 'SIT')); await ngat();
  assert.match(modal().querySelector('h2').textContent, /Discard the values you entered\?/);
  bam(nutCuoi()); await ngat(60);
  assert.strictEqual($('.drawer .seg [aria-selected=true]').dataset.env, 'SIT');
  assert.strictEqual(S.unsavedAll(), 0);
});

test('Paste JSON: hộp Midnight, xem trước từng key và value (M-SM12), Fill N fields điền bản nháp, ghi nhật ký số field', async () => {
  bam($('[data-fpaste]')); await ngat();
  assert.match(modal().querySelector('h2').textContent, /^Paste JSON or KEY=value into SIT$/);
  assert.strictEqual(nutCuoi().textContent, 'Fill 0 fields'); assert.ok(nutCuoi().disabled);
  const tx = modal().querySelector('[data-ptxt]'); assert.ok(!tx.classList.contains('sm-fl-mask'));
  tx.value = '{"DATABASE_URL":"postgres://sit","SENTRY_DSN":"https://x","REDIS_URL":"v-redis_url"}';
  bam(modal().querySelector('[data-pprev]')); await ngat();
  const t = modal().querySelector('[data-pres]').textContent;
  assert.match(t, /DATABASE_URL.*fill an empty field.*postgres:\/\/sit/);
  assert.match(t, /2 to fill, 1 skipped\. Only these keys of ai-store can change; every other key stays as it is\./);
  assert.strictEqual(nutCuoi().textContent, 'Fill 2 fields');
  bam(nutCuoi()); await ngat(60);
  assert.strictEqual(S.unsavedAll(), 2);
  assert.match($('[data-fmsg]').textContent, /Filled 2 fields of ai-store from the paste\. Not saved yet: check them, then Save to file\./);
  const [, b] = sau('/sm/dan').pop(); assert.deepStrictEqual(b, { env: 'sit', service: 'ai-store', so: 2 });
});

test('Set value and push: lưu một field rồi Push đúng secret của service; gõ env ở mọi env, không mã xác nhận', async () => {
  const card = $$('.drawer [data-svc]').find((c) => c.getAttribute('aria-label') === 'ai-store'), r = card.querySelector('[data-f="JWT_PUBLIC_KEY"]');
  bam(r.querySelector('[data-fsp]')); await ngat();
  assert.match(modal().querySelector('h2').textContent, /^Set JWT_PUBLIC_KEY on SIT$/);
  assert.ok(!/Confirmation code/i.test(modal().textContent));
  const i = modal().querySelector('[data-sv]'); go(i, 'short');
  assert.match(modal().querySelector('[data-srule]').textContent, /^Too short: 5 of 32 bytes\./);
  bam(modal().querySelector('[data-sgen]'));
  go(modal().querySelector('[data-gate]'), 'SIT'); assert.ok(!nutCuoi().disabled);
  assert.strictEqual(nutCuoi().textContent, 'Save and push to AWS SIT');
  bam(nutCuoi()); await ngat(80);
  const luu = sau('/sm/luu').pop()[1], day = sau('/sm/day').pop()[1];
  assert.deepStrictEqual(Object.keys(luu.thay), ['eduai/sit/ai-store']); assert.match(luu.thay['eduai/sit/ai-store'].JWT_PUBLIC_KEY, /^[A-Za-z0-9+/]{43}=$/);
  assert.deepStrictEqual(sau('/sm/day-thu').pop()[1], { env: 'SIT', keys: ['eduai/sit/ai-store'] }); // AC-698
  assert.deepStrictEqual(day, { ma: 'm1', xac_nhan: 'SIT', chon: ['eduai/sit/ai-store'] });
  assert.match($$('.toast').pop().textContent, /Set JWT_PUBLIC_KEY and pushed ai-store to SIT · deploy to load/);
});

test('Set value and push dừng sau khi lưu khi field khác của service cũng lệch AWS', async () => {
  const card = $$('.drawer [data-svc]').find((c) => c.getAttribute('aria-label') === 'assignment-practice'), n = sau('/sm/day').length;
  bam(card.querySelector('[data-f="DATABASE_URL"] [data-fsp]')); await ngat();
  go(modal().querySelector('[data-sv]'), 'postgres://x'); go(modal().querySelector('[data-gate]'), 'SIT');
  bam(nutCuoi()); await ngat(80);
  assert.strictEqual(sau('/sm/day').length, n, 'không push');
  assert.match($('[data-fmsg]').textContent, /Saved to the file, not pushed: other fields of assignment-practice also differ from AWS \(REDIS_URL, LOG_LEVEL\)\. Review them on the Secrets tab\./);
});

test('Compare with code: chọn main, chạy một lượt, bảng theo service (nhãn repo, lỗi kéo mã), ô đếm, kiểm chéo, chi tiết nhóm, Ignore', async () => {
  bam([...$$('.drawer .tabs button')].find((b) => b.dataset.id === 'code')); await ngat(60);
  assert.strictEqual($('.drawer-head h2').textContent, 'Compare with code');
  const ref = $('[data-cref]'); assert.deepStrictEqual(ref.querySelectorAll('option').map((o) => o.textContent), ['Build running on SIT', 'main']);
  assert.match($('[data-cres]').textContent, /SIT has not been compared with the build running on SIT yet/);
  ref.value = 'main'; ref.onchange({ target: ref }); await ngat(60);
  assert.ok(goi.includes('GET /sm/doi-chieu?env=sit&che_do=main'));
  bam($('[data-cgo]')); await ngat(60);
  assert.deepStrictEqual(sau('/sm/doi-chieu').pop()[1], { env: 'sit', che_do: 'main' });
  assert.match($('[data-cwhen]').textContent, /^vs main · aws_secrets_sit\.json · compared 2026-12-01 08:00 · commits 2026-11-29$/);
  const rows = $$('.sm-cc-row[data-repo]').map((r) => r.dataset.repo);
  assert.deepStrictEqual(rows, ['assignment-practice', 'ai-store', 'bff-master-workshop'], 'lỗi trước, repo trống cuối');
  assert.match($('[data-repo="assignment-practice"]').textContent, /Could not pull code: GitLab 404/);
  assert.match($('[data-repo="bff-master-workshop"]').textContent, /empty repo.*The repo has no code yet\. Nothing to compare\./);
  assert.deepStrictEqual($$('.sm-cc-sum .sm-stat').map((x) => x.textContent), ['1Services to fix', '1Services missing a key or failed', '1Cross-service mismatches', '1Services to review', '1Fields not set, code has no default']);
  assert.match($('[data-cnote]').textContent, /PREPROD has no manifest layer for this project/);
  assert.match($('.sm-cc-cross').textContent, /mismatchDATABASE_URL differs.*In the secret but not in the services: OLD_KEY/);
  bam($('[data-repo="ai-store"] [data-cview]')); await ngat();
  const det = $('[data-cdet="ai-store"]');
  assert.ok(!det.hidden); assert.match(det.textContent, /Required but missing · 1DATABASE_URL.*Points to another environment · 1REDIS_URL.*Ignored · 1SENTRY_DSN set by the platform \(an, 2026-11-30\)/);
  assert.ok(det.querySelector('.sm-cc-g.err') && det.querySelector('.sm-cc-g.warn'));
  bam(det.querySelector('[data-cign="REDIS_URL"]')); await ngat();
  assert.match(modal().querySelector('h2').textContent, /Ignore a finding on ai-store · SIT/);
  bam(modal().querySelector('.modal-foot .btn')); await ngat();
  assert.ok(!/Confirmation code/i.test($('.drawer').textContent));
});

test('đóng ngăn kéo: bản nháp chưa lưu còn đó, mở lại thấy; busy() báo shell', async () => {
  bam([...$$('.drawer .tabs button')].find((b) => b.dataset.id === 'fill')); await ngat(60);
  const before = S.unsavedAll();
  bam($('.drawer [data-close]')); await ngat();
  assert.strictEqual(S.unsavedAll(), before);
  assert.ok(before > 0);
  S.fillDrawer({ env: 'SIT' }); await ngat(80);
  assert.match($('[data-fcount]').textContent, new RegExp(`: ${before}$`));
  assert.ok(!$$('.sm-err').length && !goi.some((x) => x.startsWith('LOI')), goi.filter((x) => x.startsWith('LOI')).join('\n'));
});

test('D-56: ma trận chưa có kết quả (Project tắt Compare) vẫn mở được Fill secrets; ô OK, ô repo trống cũng có Fill in Secrets; ô repo trống, web partial mang nhãn 1.22 (FR-144)', async () => {
  bam($('.drawer [data-close]')); await ngat();
  MX = { env: ['sit'], hang: [] };
  bam($('.tabs [data-id=files]')); await ngat(40); bam($('.tabs [data-id=matrix]')); await ngat(60);
  assert.match($('.sm-mx-none').textContent, /No Compare with code yet.*Fill secrets/);
  bam($('[data-fill0]')); await ngat(80);
  assert.strictEqual($('.drawer .seg [aria-selected=true]').dataset.env, 'SIT');
  bam($('.drawer [data-close]')); await ngat();
  MX = { env: ['sit'], hang: [{ service: 'ai-store', o: { sit: { tt: 'ok', ds: [] } } }, { service: 'eaw-payment', o: { sit: { tt: 'chua_kiem', ds: [], chua_kiem: [], nhan: 'repo_trong', ly_do: '' } } }, { service: 'workshop-web', o: { sit: { tt: 'vua', ds: [{ nhom: 'khong_mac_dinh', bien: 'VITE_X' }], nhan: 'mot_phan' } } }] };
  bam($('.tabs [data-id=files]')); await ngat(40); bam($('.tabs [data-id=matrix]')); await ngat(60);
  const tip = (sv) => $(`.sm-mx-c[data-s="${sv}"][data-e="SIT"]`);
  assert.strictEqual(tip('eaw-payment').dataset.tip, 'empty repo'); assert.ok(!tip('eaw-payment').classList.contains('err'));
  assert.strictEqual(tip('workshop-web').dataset.tip, 'review · partial');
  bam(tip('eaw-payment')); await ngat(40);
  assert.match($('[data-det]').textContent, /The repo has no code yet\. Nothing to compare\./); assert.ok($('[data-det] [data-fix]'));
  bam(tip('ai-store')); await ngat(40);
  assert.match($('[data-det]').textContent, /Every variable the code reads is set and passes its rules\./);
  bam($('[data-det] [data-fix]')); await ngat(80);
  assert.ok($('.drawer .sm-fl')); bam($('.drawer [data-close]')); await ngat();
  MX = MATRIX_IGN;
});

test('AC-772: bảng Compare hiện ngay tên key mã đọc mà secret chưa có: bắt buộc khác có mặc định, đủ key thì không dòng thừa, quá dài thì rút gọn, key mới lên đầu, tên escape, không value', async () => {
  const LUC = '2026-12-23 09:00', nhieu = Array.from({ length: 12 }, (_, i) => `ORD_CU_${String(i).padStart(2, '0')}`), moi = Array.from({ length: 10 }, (_, i) => `ORD_MOI_${i}`);
  const x = (o) => ({ bat_buoc_thieu: [], khong_mac_dinh: [], mac_dinh: [], thua: [], so_ma: 9, so_env: 6, ...o });
  DC_THAY = { luc: LUC, nguon: Object.fromEntries(['order-fulfilment', 'du-key', 'nhieu-key', 'nhieu-moi', 'xau'].map((r) => [r, { ref: 'main', sha: 'abc1234' }])),
    dich: { 'order-fulfilment': x({ bat_buoc_thieu: ['ORD_BAT_BUOC'], mac_dinh: ['ORD_DOI_SOAT_BAT = false'], thua: ['ORD_THUA'] }),
      'du-key': x({ mac_dinh: ['GOGC (chosen by the Go runtime)'], thua: ['KEY_THUA'], nguon_ngoai: ['DB_HOST'] }),
      'nhieu-key': x({ mac_dinh: [...nhieu, 'ORD_ZZ_MOI = false'] }), 'nhieu-moi': x({ mac_dinh: [...nhieu, ...moi] }),
      xau: x({ khong_mac_dinh: ['<i>X</i>'] }) },
    moi_thay: { 'nhieu-key': { ORD_ZZ_MOI: LUC, ORD_CU_05: '2026-12-20 08:00' }, 'nhieu-moi': Object.fromEntries(moi.map((m) => [m, LUC])) } };
  S.fillDrawer({ env: 'SIT', view: 'code' }); await ngat(80);
  const ref = $('[data-cref]'); ref.value = 'main'; ref.onchange({ target: ref }); await ngat(60);
  bam($('[data-cgo]')); await ngat(60);
  const hang = (r) => $(`.drawer .sm-cc-row[data-repo="${r}"]`), an = (el) => { for (let n = el; n; n = n.parentNode) if (n.hidden) return true; return false; };
  const ten = (r) => hang(r).querySelectorAll('code').filter((c) => !an(c)).map((c) => c.textContent).filter((t) => t !== 'abc1234');
  // tên hiện trên hàng, chưa bấm View; mỗi nhóm mang nhãn cột của nó
  assert.deepStrictEqual(ten('order-fulfilment'), ['ORD_BAT_BUOC', 'ORD_DOI_SOAT_BAT']);
  const nhan = (v) => { let n = hang('order-fulfilment').querySelectorAll('code').find((c) => c.textContent === v); while (!n.querySelector('.badge')) n = n.parentNode; const b = n.querySelector('.badge'); return [b.textContent, b.classList.contains('err')]; };
  assert.deepStrictEqual(nhan('ORD_BAT_BUOC'), ['Must fix', true]);
  assert.deepStrictEqual(nhan('ORD_DOI_SOAT_BAT'), ['Has default', false]);
  // đủ key: chỉ còn biến runtime Go, biến cấp ngoài, key thừa: không dòng nào thêm
  assert.deepStrictEqual(ten('du-key'), []);
  assert.doesNotMatch(hang('du-key').textContent, /not set in the secret|Has default|Review/);
  // dài: 8 tên, key mới nhất trước, kèm số còn lại; bấm thì đủ
  const nut = hang('nhieu-key').querySelector('[data-cmore]');
  assert.deepStrictEqual(ten('nhieu-key'), ['ORD_ZZ_MOI', 'ORD_CU_05', 'ORD_CU_00', 'ORD_CU_01', 'ORD_CU_02', 'ORD_CU_03', 'ORD_CU_04', 'ORD_CU_06']);
  assert.match(nut.textContent, /5/);
  assert.strictEqual(hang('nhieu-key').querySelectorAll('.badge').filter((b) => b.textContent === 'new').length, 1, 'chỉ key của lượt này mang nhãn new');
  bam(nut); await ngat();
  assert.strictEqual(ten('nhieu-key').length, 13); assert.ok(!hang('nhieu-key').querySelector('[data-cmore]'));
  // quá 8 key mới: không key mới nào bị rút gọn
  assert.deepStrictEqual(ten('nhieu-moi'), moi); assert.match(hang('nhieu-moi').querySelector('[data-cmore]').textContent, /12/);
  // tên là chữ, không thành thẻ; giá trị (kể cả mặc định) không lên hàng
  assert.deepStrictEqual(ten('xau'), ['<i>X</i>']); assert.ok(!hang('xau').querySelector('i'));
  assert.doesNotMatch($('[data-cres]').innerHTML, /= ?false/);
  assert.ok(!goi.some((g) => g.startsWith('LOI')), goi.filter((g) => g.startsWith('LOI')).join('\n'));
  bam($('.drawer [data-close]')); await ngat(); DC_THAY = null;
});

// ── AC-779: key Jig không thấy mã đọc thì hỏi từng key; ma trận nói đúng việc còn lại sau Save, sau Push ──
const dongHop = async () => { bam(modal().querySelector('.modal-foot .btn')); await ngat(); };
const moFill = async (env, sua = null) => { $$('.drawer').forEach((x) => x.remove()); SUA = sua; S.fillDrawer({ env }); await ngat(80); };
const dan = async (o, de = false) => {
  bam($('[data-fpaste]')); await ngat(); const m = modal();
  if (de) { const v = m.querySelector('[data-pover]'); v.checked = true; v.onchange({ target: v }); }
  m.querySelector('[data-ptxt]').value = JSON.stringify(o); bam(m.querySelector('[data-pprev]')); await ngat(); return m;
};
const oHoi = (m) => m.querySelectorAll('input').filter((i) => i.getAttribute('type') === 'checkbox' && !i.hasAttribute('data-pover'));
const tenHoi = (c) => { for (let n = c.parentNode; n && n.querySelectorAll; n = n.parentNode) { const t = n.querySelector('code'); if (t) return t.textContent.trim(); } return ''; };
const tick = (m, ten) => { const c = oHoi(m).find((x) => tenHoi(x) === ten); assert.ok(c, 'có ô hỏi của ' + ten); c.checked = true; c.onchange({ target: c }); };
const luuTep = async (sua) => { SUA = sua; bam($('[data-fsave]')); await ngat(); bam(nutCuoi()); await ngat(80); SUA = null; return Object.values(sau('/sm/luu').pop()[1].thay)[0]; };
const coKey = (ten, o) => (t) => { t.service[0].truong.push({ ten, gt: '', co: false, can: false, moi: false, bi_mat: false, khong_md: false, canh_bao: false, the: [], min_byte: 0, goi: '', mac_dinh: '', luat: '', ...o }); };

test('AC-779: dán 16 key có 2 key Jig không thấy mã đọc: hai ô hỏi chưa tick, đứng đầu, con trỏ ở ô đầu, có gợi ý so lại', async () => {
  await moFill('SIT'); const m = await dan({ ...Object.fromEntries(KEYS.map((k) => [k, 'x'.repeat(40)])), LA_MOT: 'v1', LA_HAI: 'v2' });
  assert.deepStrictEqual(oHoi(m).map((c) => [tenHoi(c), !!c.checked]), [['LA_MOT', false], ['LA_HAI', false]], 'mỗi key một ô, không có ô tick tất cả');
  assert.deepStrictEqual(m.querySelectorAll('[data-pres] code').slice(0, 2).map((x) => x.textContent.trim()), ['LA_MOT', 'LA_HAI']);
  assert.ok(doc.activeElement === oHoi(m)[0], 'Enter theo thói quen không đi qua câu hỏi');
  assert.match(m.textContent, /Jig does not see the code reading this key \(compared with the build running on SIT, 2026-11-30 09:00\)/);
  assert.match(m.textContent, /Compare with code again/); assert.ok(!/not read by/.test(m.textContent));
  await dongHop();
});

test('AC-779: chỉ key đã tick được điền và lưu, lưu xong còn thấy ở bộ lọc mặc định; dán lại thì thay value, không thêm dòng', async () => {
  await moFill('PT'); const n0 = S.unsavedAll(); let m = await dan({ LA_MOT: 'v1', LA_HAI: 'v2' }); assert.ok(nutCuoi().disabled); tick(m, 'LA_MOT'); assert.match(nutCuoi().textContent, /1 field/); bam(nutCuoi()); await ngat(60);
  m = await dan({ LA_MOT: 'v3' }); assert.ok(!oHoi(m)[0].checked, 'lựa chọn không nhớ'); tick(m, 'LA_MOT'); bam(nutCuoi()); await ngat(60); assert.strictEqual(S.unsavedAll(), n0 + 1);
  assert.deepStrictEqual(await luuTep(coKey('LA_MOT', { gt: 'v3', co: true })), { LA_MOT: 'v3' }); assert.ok($('.drawer [data-f="LA_MOT"]'));
});

test('AC-779: Overwrite không kéo theo; bấm Preview lại thì về chưa tick; PROD cũng hỏi', async () => {
  const n0 = S.unsavedAll(); let m = await dan({ LA_BA: 'x' }, true); assert.ok(!oHoi(m)[0].checked && nutCuoi().disabled); tick(m, 'LA_BA');
  bam(m.querySelector('[data-pprev]')); await ngat(); assert.ok(!oHoi(m)[0].checked && nutCuoi().disabled); await dongHop(); assert.strictEqual(S.unsavedAll(), n0);
  await moFill('PROD'); m = await dan({ LA_BA: 'x' }); assert.strictEqual(tenHoi(oHoi(m)[0]), 'LA_BA'); assert.ok(nutCuoi().disabled); await dongHop();
});

test('AC-779: dòng hỏi ghi lần so đang dựa vào: main kèm giờ, hay chưa so', async () => {
  await moFill('UAT', (t) => { t.doi_chieu = { che_do: 'main', luc: '2026-12-24 10:11' }; });
  let m = await dan({ LA_BON: 'q' }); assert.match(m.textContent, /compared with main, 2026-12-24 10:11/); await dongHop();
  await moFill('PT', (t) => { t.co_doi_chieu = false; t.doi_chieu = null; t.service.forEach((s) => { s.co_doi_chieu = false; }); });
  m = await dan({ LA_BON: 'q' }); assert.match(m.textContent, /not compared with code yet/); assert.strictEqual(oHoi(m).length, 1); await dongHop();
});

test('AC-779: lượt so sau thấy mã đọc key đang thêm dở: value còn, lưu được, không báo trùng tên', async () => {
  await moFill('UAT'); const m = await dan({ LA_NAM: 'z' }); tick(m, 'LA_NAM'); bam(nutCuoi()); await ngat(60); SUA = coKey('LA_NAM', { can: true, moi: true });
  for (const id of ['code', 'fill']) { bam($$('.drawer .tabs button').find((b) => b.dataset.id === id)); await ngat(80); }
  assert.ok(!/already exists/.test($('.drawer').textContent)); assert.deepStrictEqual(await luuTep(null), { LA_NAM: 'z' });
});

test('AC-779: ma trận, ô và chi tiết: chưa đẩy, đã đẩy chưa deploy, còn key bắt buộc thiếu, key vừa lưu, key vừa xoá trắng', async () => {
  const thieu = (bien) => ({ nhom: 'bat_buoc_thieu', bien }), goc = MX;
  for (const [o, chu, chiTiet] of [
    [{ tt: 'ok', ds: [], chua_day: ['A_MOT'], day: { so: 1 } }, 'saved, not pushed to AWS', /A_MOT.*not pushed to AWS yet/],
    [{ tt: 'ok', ds: [], day: { so: 1 } }, 'pushed, deploy to load', /must be redeployed/],
    [{ tt: 'loi', ds: [thieu('B_HAI')], chua_day: ['A_MOT'] }, 'missing', /B_HAI.*not in the file.*A_MOT.*not pushed to AWS yet/],
    [{ tt: 'vua', ds: [{ nhom: 'khong_mac_dinh', bien: 'C_BA' }], chua_day: ['A_MOT'] }, 'saved, not pushed to AWS', /C_BA.*no default.*A_MOT/],
    [{ tt: 'loi', ds: [thieu('A_MOT')], chua_day: ['A_MOT'], trong: [] }, 'saved, not pushed to AWS', /A_MOTsaved in the file/],
    [{ tt: 'loi', ds: [thieu('A_MOT')], chua_day: ['A_MOT'], trong: ['A_MOT'] }, 'missing', /A_MOT.*not in the file.*A_MOTcleared in the file/],
    [{ tt: 'loi', ds: [thieu('A_MOT')], trong: [] }, 'missing', /A_MOT.*not in the file/],
    [{ tt: 'ok', ds: [], day: { so: 1, nap: 2 } }, 'OK', /set and passes/]]) {
    MX = JSON.parse(JSON.stringify(goc)); const h = MX.hang[0], e = Object.keys(h.o)[0]; h.o[e] = o;
    bam($('.tabs [data-id=list]')); await ngat(60); bam($('.tabs [data-id=matrix]')); await ngat(80);
    const c = $(`.sm-mx-c[data-s="${h.service}"][data-e="${e.toUpperCase()}"]`); assert.strictEqual(c.dataset.tip, chu); bam(c); await ngat(60);
    const d = $('[data-det]').textContent; assert.match(d, chiTiet); if (o.chua_day) assert.ok(!/redeployed/.test(d), d);
  }
  MX = goc;
});

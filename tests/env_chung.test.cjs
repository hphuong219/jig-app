// FR-101 (phần thanh env): thanh env dùng chung của trang Secrets. Mã thật của chung.js + cau/trang/secret.{html,js} trên DOM giả trong vm, cầu giả.
const test = require('./go_122.cjs')(require('node:test'), [
  "FR-101 API dùng chung thanh; shell tô viền đỏ theo env của màn đang xem",
  "FR-101 API: thanh env chỉ chặn khi luồng ĐANG chạy; luồng xong (LG còn cho Run again) thì đổi env được",
], "trang API 1.22; thanh env và khoá env khi chạy luồng nay ở man/api/tests/api_trang.test.cjs (M-P7)");
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom } = require('./dom_gia.cjs');
const doc_ = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ngat = async (n = 4) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };

async function mo(luu = null) {
  const html = doc_('man/secret/trang/secret.html');
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '').split('<script>')[0];
  const kho = { 'jig-env': luu }, S = { prod: 0 };
  const tra = (u) => (u === '/ma/nho' ? { nho: false, den: 0, luc: '', gio: 4 } : u.startsWith('/sm/truong') ? { service: [], tep: 'x.json' } : u === '/sm/tep' ? { tep: [] } : u === '/sm/sso' ? { profile: [], phien: [] } : u === '/cai-dat/trang-thai' ? { thieu: { secret: [] } } : {});
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u) => ({ ok: true, status: 200, json: async () => tra(u) }),
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = v; } }, location: { hash: '', reload() {} }, confirm: () => true,
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, Option: class { constructor(t, v) { const o = doc.createElement('option'); o.textContent = t; o.value = v; return o; } }, requestAnimationFrame: () => 0, getComputedStyle: () => ({}),
    addEventListener: () => {},
  };
  ctx.window = ctx; ctx.self = ctx;
  // DOM giả không tự chọn option đầu cho ô điền sau khi dựng như trình duyệt: lamThanhEnv chạy lúc đó, nên đặt trước khi chạy trang
  const goc = doc.querySelector.bind(doc);
  doc.querySelector = (s) => { const n = goc(s); if (n && n.tagName === 'SELECT' && /^#(env|dc-env|dn-env|dy-env)$/.test(s) && !n.value && n.querySelectorAll('option').length) n.value = n.querySelectorAll('option')[0].value || n.querySelectorAll('option')[0].textContent; return n; };
  ctx.top = { veProd: () => S.prod++, document: { querySelectorAll: () => [] } };
  vm.createContext(ctx);
  vm.runInContext(doc_('man/secret/trang/secret.js').replace('__CHUNG__', doc_('ui/chung.js')).replace(/__ENV__/g, '["sit","uat","prod"]'), ctx);
  await ngat();
  const $ = (s) => doc.querySelector(s);
  const gt = () => ['#dn-env', '#env', '#dc-env', '#dy-env'].map((s) => $(s).value);
  const bam = async (e) => { $('#env-chung').querySelectorAll('button').find((b) => b.dataset.env === e).click(); await ngat(); };
  return { doc, $, kho, S, ctx, gt, bam, bao: () => $('#env-chung').querySelector('.j-env-bao').textContent };
}

test('FR-101 Secrets có một thanh env ngay dưới hàng mục, thay nút env riêng của bốn tab', async () => {
  const t = await mo();
  const b = t.$('#env-chung');
  const c = b.parentNode.children; assert.equal(c[c.indexOf(b) - 1], t.$('.nav'));
  assert.deepEqual(b.querySelectorAll('button').map((x) => x.textContent), ['SIT', 'UAT', 'PROD']);
  assert.deepEqual(['#env-seg', '#dc-seg', '#dn-seg', '#dy-seg'].map((s) => t.$(s).hidden), [true, true, true, true]);
  assert.equal(b.getAttribute('aria-label'), 'Environment');
});

test('FR-101 đổi env ở thanh: mọi tab theo, nhớ cho Công cụ khác', async () => {
  const t = await mo();
  await t.bam('uat');
  assert.deepEqual(t.gt(), ['uat', 'uat', 'uat', 'uat']);
  assert.equal(t.kho['jig-env'], 'uat');
  assert.equal(t.$('#env-chung').querySelector('[aria-pressed=true]').textContent, 'UAT');
});

test('FR-101 PROD: thanh đỏ, dòng You are working on PRODUCTION, báo shell tô viền', async () => {
  const t = await mo();
  const truoc = t.S.prod;
  await t.bam('prod');
  assert.ok(t.$('#env-chung').classList.contains('prod'));
  assert.equal(t.bao(), 'You are working on PRODUCTION');
  assert.ok(t.S.prod > truoc);
  assert.equal(t.ctx.envDang(), 'prod');
});

test('FR-101 Công cụ đang chạy việc thì từ chối đổi, nói lý do, env giữ nguyên', async () => {
  const t = await mo();
  t.$('#do').disabled = true;
  await t.bam('uat');
  assert.deepEqual(t.gt(), ['sit', 'sit', 'sit', 'sit']);
  assert.equal(t.bao(), 'Finding profiles is still running. The environment stays SIT.');
  assert.equal(t.kho['jig-env'], null);
});

test('FR-101 Fill không bỏ bản nháp (người dùng bấm Cancel): không tab nào đổi', async () => {
  const t = await mo();
  t.$('#dn-env').onchange = () => { t.$('#dn-env').value = 'sit'; };  // như Fill khi confirm trả false
  await t.bam('uat');
  assert.deepEqual(t.gt(), ['sit', 'sit', 'sit', 'sit']);
});

test('FR-101 mở Công cụ khi Công cụ khác đã chọn env: theo env chung; env không có ở đây thì nói rõ', async () => {
  const t = await mo('uat');
  assert.deepEqual(t.gt(), ['uat', 'uat', 'uat', 'uat']);
  t.ctx.nhanEnv('PREPROD');
  assert.equal(t.bao(), 'No PREPROD here. Showing UAT.');
});

test('FR-101 API dùng chung thanh; shell tô viền đỏ theo env của màn đang xem', () => {
  assert.match(doc_('man/api/trang/api.html'), /lamThanhEnv\(\[\$\('#ap-env'\)\],\[\$\('#ap-env-seg'\)\]/);
  const sh = doc_('shell.html');
  assert.match(sh, /body\.prod::after\{[^}]*border:3px solid var\(--env-prod\)/);
  assert.match(sh, /document\.body\.classList\.toggle\('prod', \/\^prod\$\/i\.test\(e\)\)/);
});

test('FR-101 API: thanh env chỉ chặn khi luồng ĐANG chạy; luồng xong (LG còn cho Run again) thì đổi env được', () => {
  const s = doc_('man/api/trang/api.html');
  assert.match(s, /const chayLuong=async\(ids,ten,xn\)=>\{lgDang=true;try\{await chayLuong1\(ids,ten,xn\)\}finally\{lgDang=false\}\};/);
  assert.match(s, /lgDang&&LG\?'Flow '\+LG\.ten\+' is still running'/);
  assert.doesNotMatch(s, /:LG\?'Flow '/);
});

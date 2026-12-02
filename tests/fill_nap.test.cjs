// Lỗi Phương báo trên 1.17: Fetch xong vào Fill secrets thì không thấy tệp. Mã thật của chung.js + cau/trang/secret.{html,js} trên DOM giả, cầu giả giữ tệp theo env.
// Fill đọc lại tệp khi Fetch xong, khi mở lại mục Fill, khi xoá tệp; có giá trị đang gõ thì không ghi đè mà báo. PROD không có tệp làm việc: câu nói đúng lý do.
// JIG_GOC trỏ cây 1.17 (b99a7f1) để thấy test đỏ trước khi sửa.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, Phan } = require('./dom_gia.cjs');

const doc_ = (f) => fs.readFileSync(path.join(process.env.JIG_GOC || path.join(__dirname, '..'), f), 'utf8');
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };
const hua = () => { const h = {}; h.p = new Promise((r) => { h.mo = r; }); return h; };

// MutationObserver giả đủ cho thuộc tính: trang theo dõi lớp của .man để biết mục nào đang mở
const THEO = new Map();
const goc = Phan.prototype.setAttribute;
Phan.prototype.setAttribute = function (k, v) { const cu = this.getAttribute(k); goc.call(this, k, v); if (cu !== String(v)) (THEO.get(this) || []).forEach(([f, loc]) => { if (!loc || loc.includes(k)) f([{ type: 'attributes', attributeName: k, target: this }]); }); };
class MO { constructor(f) { this.f = f; } observe(n, o = {}) { if (!THEO.has(n)) THEO.set(n, []); THEO.get(n).push([this.f, o.attributeFilter]); } disconnect() {} }

const TEP = (env, sua_luc, truong) => ({ tep: `aws_secrets_${env}.json`, sua_luc, co_doi_chieu: false, doi_chieu: null, service: [{ key: `aeh-${env}-order`, ten: 'order', co_doi_chieu: false, truong: truong.map(([ten, gt]) => ({ ten, gt, co: !!gt, can: false, moi: false, the: [] })) }] });

// tep: {env: tệp hay null}. Fetch giả ghi tệp mới vào env của kế hoạch.
async function mo({ tep = { sit: null, uat: TEP('uat', 100, [['UAT_A', 'a']]) }, dap = {}, tatSo = false, locMac = false } = {}) {
  const html = doc_('man/secret/trang/secret.html'), doc = taoDom({ tuTao: false });
  doc.body.innerHTML = html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '').split('<script>')[0];
  for (const n of doc.querySelectorAll('[data-man]')) n.dataset.man = n.getAttribute('data-man');
  if (tatSo) doc.querySelector('.nav [data-man=doi-chieu]').hidden = true;  // Project tắt Compare with code (doi_chieu False), như veThieu làm
  const S = { tep, goi: [], ghi: null };
  const tra = async (u, b) => {
    const d = u.split('?')[0], e = (/env=(\w+)/.exec(u) || [])[1];
    if (d in dap) return dap[d](b, u);
    if (d === '/sm/truong') { const t = S.tep[e]; return t ? JSON.parse(JSON.stringify(t)) : { loi: `No secret file for ${e} yet.` }; }
    if (d === '/sm/fetch') { S.ghi = S.ghi || TEP('sit', 200, [['DB_URL', 'postgres://gia'], ['SMTP_HOST', 'smtp.gia']]); S.tep[b.env_gia || 'sit'] = S.ghi; return { ket_qua: 'Fetched 2 keys.', log: '' }; }
    if (d === '/sm/xoa') return { ket_qua: 'Deleted.' };
    if (d === '/sm/tep') return { tep: Object.entries(S.tep).filter(([, t]) => t).map(([env, t]) => ({ env, ten: t.tep, luc: '2026-11-26 09:00', tuoi: 0, so_key: t.so_key ?? t.service.length, quyen: '600', hien_tai: t.hien_tai ?? true, thua: false, xoa_duoc: true })), tom: {} };
    if (d === '/ma/nho') return { nho: false, den: 0, luc: '' };
    if (d === '/cai-dat/trang-thai') return { thieu: { secret: [] } };
    if (d === '/sm/sso') return { profile: [] };
    return {};
  };
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u, o = {}) => { const b = o.body ? JSON.parse(o.body) : undefined; S.goi.push(u); const k = await tra(u, b); return { ok: true, status: 200, json: async () => k, clone() { return this; } }; },
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, localStorage: { getItem: () => null, setItem() {} }, location: { hash: '', pathname: '/secret', reload() {} }, confirm: () => true, alert() {},
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: MO, Option: class { constructor(t, v) { const o = doc.createElement('option'); o.textContent = t; o.value = v; return o; } },
    requestAnimationFrame: () => 0, getComputedStyle: () => ({}), addEventListener: (t, f) => { if (t === 'focus') (S.focus = S.focus || []).push(f); },
  };
  ctx.window = ctx; ctx.self = ctx; ctx.top = { veProd() {}, document: { querySelectorAll: () => [] } };
  const q0 = doc.querySelector.bind(doc);
  doc.querySelector = (s) => { const n = q0(s); if (n && n.tagName === 'SELECT' && !n.value && n.querySelectorAll('option').length) n.value = n.querySelectorAll('option')[0].value || n.querySelectorAll('option')[0].textContent; return n; };
  vm.createContext(ctx);
  vm.runInContext(doc_('man/secret/trang/secret.js').replace('__CHUNG__', () => doc_('ui/chung.js')).replace(/__ENV__/g, '["sit","uat","prod"]'), ctx);
  await ngat();
  const $ = (s) => doc.querySelector(s);
  if (!locMac) { $('#dn-loc').value = 'het'; vm.runInContext('if(DN.service)veDn()', ctx); }  // xem mọi field: field giả không có nhãn của Compare
  const t = { ctx, doc, S, $, x: (c) => vm.runInContext(c, ctx),
    muc: async (m) => { doc.querySelectorAll('.nav button').find((b) => b.dataset.man === m).click(); await ngat(); },
    truong: () => doc.querySelectorAll('#dn-ds .truong').map((r) => r.firstChild.textContent),
    rong: () => $('#dn-ds').textContent,
    fetch: async (envFetch = 'sit') => { vm.runInContext(`ma='m';env='${envFetch}'`, ctx); $('#xn-o').value = envFetch; S.envFetch = envFetch; await $('#f3').onsubmit({ preventDefault() {} }); await ngat(); },
    go: (ten, v) => { const i = doc.querySelectorAll('#dn-ds .truong').find((r) => r.firstChild.textContent === ten).querySelector('input'); i.value = v; i.oninput(); },
    env: async (e) => { $('#env-chung').querySelectorAll('button').find((b) => b.dataset.env === e).click(); await ngat(); } };
  return t;
}

test('Fill secrets: mở trang khi env chưa có tệp, Fetch xong, mở Fill thì thấy field của tệp mới (lỗi của 1.17)', async () => {
  const t = await mo();
  await t.muc('dien'); assert.match(t.rong(), /No secret file for sit yet\./);
  await t.muc('fetch'); await t.fetch('sit');
  assert.match(t.$('#bao3').textContent, /Fetched 2 keys/);
  await t.muc('dien');
  assert.deepEqual(t.truong(), ['DB_URL', 'SMTP_HOST']);
  assert.match(t.$('#dn-dem').textContent, /^aws_secrets_sit\.json · fields: 2/);
});

test('Fill secrets: Fetch xong khi đang đứng ở Fill (không chuyển mục) cũng nạp tệp mới; Fetch của env khác thì Fill không đổi', async () => {
  const t = await mo();
  await t.fetch('sit'); assert.deepEqual(t.truong(), ['DB_URL', 'SMTP_HOST'], 'Fetch vừa xong, Fill đã theo');
  const u = await mo({ tep: { sit: TEP('sit', 100, [['CU', 'x']]), uat: TEP('uat', 100, [['UAT_A', 'a']]) } });
  await u.env('uat'); assert.deepEqual(u.truong(), ['UAT_A']); const n = u.S.goi.filter((x) => x.startsWith('/sm/truong')).length;
  u.S.ghi = TEP('sit', 300, [['MOI', 'y']]); await u.fetch('sit'); assert.deepEqual(u.truong(), ['UAT_A']); assert.equal(u.S.goi.filter((x) => x.startsWith('/sm/truong')).length, n, 'Fetch SIT không đọc lại tệp UAT');
  await u.env('sit'); assert.deepEqual(u.truong(), ['MOI']);
});

test('Fill secrets: đang có giá trị gõ dở thì Fetch không ghi đè; báo tệp đã đổi, nút nạp lại; nạp lại thì thấy tệp mới và hết báo', async () => {
  const t = await mo({ tep: { sit: TEP('sit', 100, [['DB_URL', 'cu']]) } });
  await t.muc('dien'); t.go('DB_URL', 'dang-go');
  await t.fetch('sit'); await t.muc('dien');
  assert.equal(t.doc.querySelectorAll('#dn-ds .truong input')[0].value, 'dang-go', 'chữ đang gõ còn nguyên');
  assert.equal(t.x('soDien()'), 1);
  const b = t.$('#dn-doi'); assert.ok(b, 'có câu báo'); assert.equal(b.getAttribute('role'), 'status');
  assert.match(b.textContent, /^The SIT secret file on this Mac changed after you started editing\. Your entered values are kept and not saved yet\. Reload the file to see it; this discards them\. Reload the file$/);
  b.querySelector('button').click(); await ngat();
  assert.deepEqual(t.truong(), ['DB_URL', 'SMTP_HOST']); assert.equal(t.$('#dn-doi'), null); assert.equal(t.x('soDien()'), 0);
});

test('Fill secrets: mở lại mục Fill (bấm mục, Khung mở lại Secrets, app được focus) mà tệp trên Mac đã đổi ở chỗ khác thì đọc lại; tệp không đổi thì không vẽ lại', async () => {
  const t = await mo({ tep: { sit: TEP('sit', 100, [['A', '1']]) } });
  await t.muc('dien'); const the = t.$('#dn-ds .dn-the');
  await t.muc('fetch'); await t.muc('dien'); assert.equal(t.$('#dn-ds .dn-the'), the, 'tệp như cũ: giữ nguyên, không nhấp nháy');
  t.S.tep.sit = TEP('sit', 150, [['A', '1'], ['B', '2']]); await t.muc('fetch'); await t.muc('dien'); assert.deepEqual(t.truong(), ['A', 'B']);
  t.S.tep.sit = TEP('sit', 160, [['C', '3']]); t.ctx.khiMo(); await ngat(); assert.deepEqual(t.truong(), ['C']);
  t.S.tep.sit = TEP('sit', 170, [['D', '4']]); t.S.focus.forEach((f) => f()); await ngat(); assert.deepEqual(t.truong(), ['D']);
  t.S.tep.sit = TEP('sit', 180, [['E', '5']]); await t.muc('fetch'); t.ctx.khiMo(); await ngat(); assert.deepEqual(t.truong(), ['D'], 'không đứng ở Fill thì không đọc');
});

test('Fill secrets: tệp bị xoá hay chưa có khi mở lại thì Fill nói chưa có tệp; xoá tệp ở danh sách tệp thì so lại tệp của env đang mở', async () => {
  const t = await mo({ tep: { sit: TEP('sit', 100, [['A', '1']]) } });
  await t.muc('dien'); t.S.tep.sit = null; await t.muc('fetch'); await t.muc('dien'); assert.match(t.rong(), /No secret file for sit yet\./);
  const u = await mo({ tep: { sit: TEP('sit', 100, [['A', '1']]) } }); await u.muc('tep'); await ngat();
  u.S.tep.sit = TEP('sit', 110, [['A', '1'], ['Z', '9']]); const n = u.S.goi.filter((x) => x.startsWith('/sm/truong')).length;
  u.doc.querySelectorAll('#tep button').find((b) => b.textContent === 'Delete').click(); await ngat();
  assert.ok(u.S.goi.filter((x) => x.startsWith('/sm/truong')).length > n); assert.deepEqual(u.truong(), ['A', 'Z']);
});

test('Fill secrets: lượt đọc cũ về sau lượt mới (đổi env nhanh) thì bỏ, không hiện tệp của env kia', async () => {
  const h = hua(); const t = await mo({ dap: { '/sm/truong': (b, u) => (/env=uat/.test(u) ? h.p : TEP('sit', 1, [['SIT_X', 's']])) } });
  await t.env('uat'); await t.env('sit'); h.mo(TEP('uat', 1, [['UAT_X', 'u']])); await ngat();
  assert.deepEqual(t.truong(), ['SIT_X']); assert.equal(t.x('dnEnv'), 'sit');
});

test('Fill secrets PROD: chưa có tệp làm việc thì nói Fetch PROD tạo nó (quyết định 26/11), bản .fetch- cũ không được sửa, nút sang Fetch', async () => {
  const t = await mo({ tep: { sit: null, prod: null } });
  await t.env('prod'); await t.muc('dien');
  assert.match(t.rong(), /^PROD has no working file on this Mac yet\. Fetch PROD to write aws_secrets_prod\.json; Fill secrets edits that file\. Copies fetched by older Jig versions \(aws_secrets_prod\.fetch-<time>\.json\) are not edited\. Go to Fetch$/);
  assert.doesNotMatch(t.rong(), /Fetch it first|dated copies/);
  t.$('#dn-ds').querySelector('button').click(); await ngat(); assert.ok(t.$('#m-fetch').classList.contains('dang'));
  const c = await mo({ tep: { sit: null, prod: TEP('prod', 1, [['P', 'x']]) } }); await c.env('prod'); await c.muc('dien'); assert.deepEqual(c.truong(), ['P'], 'có tệp làm việc PROD thì Fill như cũ');
  const s = await mo({ tep: { sit: null } }); await s.muc('dien'); assert.match(s.rong(), /No secret file for sit yet\. Go to Fetch$/, 'env khác giữ câu cũ');
});

// ── Project khác CFM (khuôn edu-ai: doi_chieu False, không có kết quả Compare; một secret là chuỗi thường) ──
const SO = (t) => ({ ...t, co_doi_chieu: true, doi_chieu: { che_do: 'main', luc: '2026-11-26 09:00' } });
test('FR-92 edu-ai: Project tắt Compare with code thì Fill hiện mọi field ngay, nói vì sao; không còn câu sai «Every field the code needs has a value»', async () => {
  const t = await mo({ tep: { sit: TEP('sit', 1, [['A_URL', 'x'], ['B', 'y']]) }, tatSo: true, locMac: true });
  await t.muc('dien');
  assert.equal(t.$('#dn-loc').value, 'het'); assert.deepEqual(t.truong(), ['A_URL', 'B']);
  assert.equal(t.$('#dn-ghi').textContent, 'Compare with code is off for this project, so Jig does not know which fields the code needs. All fields are shown.'); assert.equal(t.$('#dn-ghi').getAttribute('role'), 'status');
  assert.doesNotMatch(t.rong(), /Every field the code needs has a value/);
  const u = await mo({ tep: { sit: TEP('sit', 1, [['A_URL', 'x']]) }, locMac: true }); await u.muc('dien');
  assert.equal(u.$('#dn-ghi').textContent, 'SIT has not been compared with code yet, so Jig does not know which fields the code needs. All fields are shown.');
  // WebKit thật: Fill vẽ trước khi trang-thai về; trang-thai nói Project tắt Compare thì ghi chú sửa theo (khiWs sau veThieu)
  u.x('GOP_TT={du_an:{ma:"eduai-workshop-adlc",doi_chieu:false}};khiWs()');
  assert.equal(u.$('#dn-ghi').textContent, 'Compare with code is off for this project, so Jig does not know which fields the code needs. All fields are shown.');
});
test('FR-92 chưa so với mã mà người dùng chọn Fields the code needs: nói thật là chưa biết, nút Show all fields; lựa chọn của người dùng được giữ khi đọc lại', async () => {
  const t = await mo({ tep: { sit: TEP('sit', 1, [['A', 'x']]) }, tatSo: true, locMac: true }); await t.muc('dien');
  t.$('#dn-loc').value = 'can'; t.$('#dn-loc').onchange(); await ngat(1);
  assert.match(t.rong(), /^Jig does not know which fields the code needsCompare with code is off for this project, so Jig does not know which fields the code needs\.Show all fields$/);
  t.S.tep.sit = TEP('sit', 2, [['A', 'x'], ['B', 'y']]); await t.muc('fetch'); await t.muc('dien'); assert.equal(t.$('#dn-loc').value, 'can', 'Jig không tự đổi lại lựa chọn của người dùng');
  t.$('#dn-ds').querySelector('button').click(); await ngat(1); assert.equal(t.$('#dn-loc').value, 'het'); assert.deepEqual(t.truong(), ['A', 'B']);
});
test('FR-92 CFM (đã so với mã): bộ lọc mặc định Fields the code needs và câu Nothing to fill như cũ; Jig đã tự hiện mọi field rồi có Compare thì trả về bộ lọc mặc định', async () => {
  const t = await mo({ tep: { sit: SO(TEP('sit', 1, [['A', 'x']])) }, locMac: true }); await t.muc('dien');
  assert.equal(t.$('#dn-loc').value, 'can'); assert.match(t.rong(), /^Nothing to fill on SITEvery field the code needs has a value in the file\.Show all fields$/); assert.equal(t.$('#dn-ghi'), null);
  const u = await mo({ tep: { sit: TEP('sit', 1, [['A', 'x']]) }, locMac: true }); await u.muc('dien'); assert.equal(u.$('#dn-loc').value, 'het');
  u.S.tep.sit = SO(TEP('sit', 2, [['A', 'x']])); await u.muc('fetch'); await u.muc('dien'); assert.equal(u.$('#dn-loc').value, 'can'); assert.equal(u.$('#dn-ghi'), null);
});
test('FR-92 edu-ai: secret là chuỗi thường (không phải tập field) thì Fill nói có bao nhiêu secret không liệt kê được, không lặng lẽ bỏ', async () => {
  for (const [so, chu] of [[15, '1 secret in the file holds a single value, not a set of fields, so Fill secrets does not list it.'], [16, '2 secrets in the file hold a single value, not a set of fields, so Fill secrets does not list them.']]) {
    const t = await mo({ tep: { sit: SO({ ...TEP('sit', 1, Array.from({ length: 3 }, (_, i) => ['F' + i, 'x'])), so_key: so, service: Array.from({ length: 14 }, (_, i) => ({ ...TEP('sit', 1, [['F', 'x']]).service[0], key: 'k' + i, ten: 's' + i })) }) }, locMac: true });
    await t.muc('tep'); await t.muc('dien'); assert.equal(t.$('#dn-ghi').textContent, chu);
  }
  const d = await mo({ tep: { sit: SO(TEP('sit', 1, [['A', 'x']])) }, locMac: true }); await d.muc('tep'); await d.muc('dien'); assert.equal(d.$('#dn-ghi'), null, 'đủ thì không nói gì');
  const h = hua(), m = await mo({ tep: { sit: SO({ ...TEP('sit', 1, [['A', 'x']]), so_key: 2 }) }, locMac: true, dap: { '/sm/tep': () => h.p } }); await m.muc('dien'); assert.equal(m.$('#dn-ghi'), null, 'chưa biết số trong tệp');
  h.mo({ tep: [{ env: 'sit', ten: 'aws_secrets_sit.json', luc: '', tuoi: 0, so_key: 2, quyen: '600', hien_tai: true, thua: false, xoa_duoc: false }], tom: {} }); await ngat();
  assert.match(m.$('#dn-ghi').textContent, /^1 secret in the file holds a single value/, 'danh sách tệp về sau Fill thì vẫn nói');
});
test('FR-104 Compare environments khi chỉ SIT có tệp: câu của cầu kèm env nào có tệp trên Mac', async () => {
  const loi = (e) => ({ loi: `No secret file for ${e.toUpperCase()} on this Mac yet. Fetch it first.` });
  for (const [tep, sau] of [[{ sit: TEP('sit', 1, [['A', 'x']]) }, ' Only SIT has a secret file on this Mac.'], [{ sit: TEP('sit', 1, [['A', 'x']]), uat: TEP('uat', 1, [['A', 'x']]) }, ' Secret files on this Mac: SIT, UAT.'], [{ sit: TEP('sit', 1, [['A', 'x']]), uat: { ...TEP('uat', 1, [['A', 'x']]), hien_tai: false } }, ' Only SIT has a secret file on this Mac.'], [{}, ' No environment has a secret file on this Mac yet.']]) {
    const t = await mo({ tep, dap: { '/sm/so-env': (b) => loi(b.env_b) } }); await t.muc('tep'); await t.muc('so-env');
    t.$('#se-b').value = 'prod'; await t.$('#se-do').onclick(); await ngat(1);
    assert.equal(t.$('#se-bao').textContent, 'No secret file for PROD on this Mac yet. Fetch it first.' + sau);
  }
});

// Đúng đường của Phương: Project edu-ai (doi_chieu False, nên không có phép so nào nạp lại Fill), trang mở khi SIT chưa có tệp, Fetch xong mở Fill.
const EDU = ['account-svc', 'billing-svc', 'catalog-svc', 'content-svc', 'course-svc', 'enrol-svc', 'grading-svc', 'identity-svc', 'notify-svc', 'report-svc', 'admin-web', 'learner-web', 'mentor-web', 'mobile-bff'];
const TEP_EDU = () => ({ tep: 'aws_secrets_sit.json', sua_luc: 500, co_doi_chieu: false, doi_chieu: null, bo_qua: [{ ten: 'landing-web', ly_do: 'not a set of fields' }], so_key: 15,
  service: EDU.map((r) => ({ key: 'edu/sit/' + r, ten: r, co_doi_chieu: false, truong: [r.toUpperCase().replace(/-/g, '_') + '_URL', 'DB_PASSWORD', 'LOG_LEVEL'].map((ten) => ({ ten, gt: 'gia', co: true, can: false, moi: false, the: [] })) })) });
test('FR-92 edu-ai, đường của Phương: trang mở khi SIT chưa có tệp, Fetch xong, mở Fill thấy 14 service; nói Project tắt Compare và secret landing-web không liệt kê được', async () => {
  const t = await mo({ tep: { sit: null }, tatSo: true, locMac: true });
  await t.muc('dien'); assert.match(t.rong(), /No secret file for sit yet\./);
  t.S.ghi = TEP_EDU(); await t.muc('fetch'); await t.fetch('sit'); await t.muc('dien');
  assert.equal(t.doc.querySelectorAll('#dn-ds .dn-the').length, 14);
  assert.equal(t.$('#dn-loc').value, 'het');
  assert.equal(t.$('#dn-ghi').textContent, 'Compare with code is off for this project, so Jig does not know which fields the code needs. All fields are shown. landing-web holds a single value, not a set of fields, so Fill secrets does not list it.');
});
test('FR-92 cầu nêu tên secret bị bỏ (bo_qua): Fill nói đúng tên, số ít số nhiều; cầu cũ không có bo_qua thì đếm như trước', async () => {
  const mot = await mo({ tep: { sit: SO({ ...TEP('sit', 1, [['A', 'x']]), bo_qua: [{ ten: 'landing-web', ly_do: 'not a set of fields' }] }) }, locMac: true }); await mot.muc('dien');
  assert.equal(mot.$('#dn-ghi').textContent, 'landing-web holds a single value, not a set of fields, so Fill secrets does not list it.');
  const hai = await mo({ tep: { sit: SO({ ...TEP('sit', 1, [['A', 'x']]), bo_qua: [{ ten: 'a-web', ly_do: 'x' }, { ten: 'b-svc', ly_do: 'x' }] }) }, locMac: true }); await hai.muc('dien');
  assert.equal(hai.$('#dn-ghi').textContent, 'a-web, b-svc hold a single value, not a set of fields, so Fill secrets does not list them.');
  const khong = await mo({ tep: { sit: SO({ ...TEP('sit', 1, [['A', 'x']]), bo_qua: [], so_key: 9 }) }, locMac: true }); await khong.muc('tep'); await khong.muc('dien');
  assert.equal(khong.$('#dn-ghi'), null, 'cầu nói không bỏ gì thì tin cầu');
});

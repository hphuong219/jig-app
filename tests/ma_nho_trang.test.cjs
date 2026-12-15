// AC-184 (FR-88): mã nhớ ở các form. Mã thật của chung.js + trang Jenkins, Secret, API, Setup chạy trên DOM giả (tests/dom_gia.cjs)
// trong một ngữ cảnh vm (window là chính ngữ cảnh, như trình duyệt). Cầu giả giữ trạng thái nhớ giống cầu thật: gõ đúng thì nhớ,
// mã rỗng khi chưa nhớ thì từ chối, /ma/quen thì quên. Không cần trình duyệt, không cần Mac.
const test = require('./go_122.cjs')(require('./go_122.cjs')(require('node:test'), [
  "AC-184 Jenkins, Git đang nhớ: cả năm ô mã ẩn, thay bằng Code confirmed until 14:32 và nút Forget code",
  "AC-184 Jenkins, Git chưa nhớ: ô mã hiện như cũ, không có dòng Code confirmed",
  "AC-184 Trigger PROD đang nhớ: vẫn phải gõ tên môi trường, gửi mã rỗng",
  "AC-184 Trigger PROD chưa nhớ: gõ tên môi trường chưa đủ, phải gõ mã; gõ đúng thì các form khác ẩn ô mã",
  "AC-184 Forget code: cầu quên, mọi ô mã hiện lại, nút Trigger khoá lại khi thiếu mã",
  "AC-184 cầu đã quên mà trang còn ẩn ô (hết 4 giờ giữa chừng): cầu từ chối mã rỗng, trang hiện lại ô mã",
  "AC-184 API: ô mã chỉ ở PROD (data-can); đang nhớ thì PROD hiện Code confirmed thay ô, ô tên env vẫn còn",
  "AC-184 Setup: có dòng Jig remembers it for 4 hours, or until you quit Jig; đang nhớ thì ghi giờ và có Forget code",
  "AC-184 API gửi lên PROD đang nhớ: lần gửi đầu hỏi tên env, ô mã thay bằng Code confirmed; gõ prod rồi gửi thì mã rỗng",
  "AC-184 chữ đã gõ trong ô mã bị xoá khi ô bị ẩn vì cầu bắt đầu nhớ (không gửi mã thừa)",
  "FR-110 Jenkins, Git: Waiting on me, Merge requests, Activity, History rỗng thì có câu và đúng một nút; lỗi thì nói không đọc được và có Retry",
  "FR-110 Jenkins: đang đọc thì không có chữ kiểu No items",
  "FR-110 API: chưa có request thì có Import…; lọc không ra thì có Clear search",
], "ô mã của trang Jenkins, GitLab, API, Setup 1.22; Midnight: mã ở JIG.guard của màn, mã nhớ và Forget code ở man/setup/tests/setup_midnight.test.cjs (AC-305)"), [  // AC-392: trang Secrets 1.22 (secret.js) gỡ
  "AC-184 Secret đang nhớ: bốn ô mã (thêm key thiếu, lưu field, đẩy lên AWS, xoá tệp) ẩn, có Forget code",
  "AC-184 Secret đẩy lên AWS PROD đang nhớ: ô Environment name vẫn còn và vẫn bắt gõ, mã thì không",
  "FR-110 Secrets: chưa có tệp secret thì Fill và Secret files nói vậy, nút Go to Fetch; cầu không tới thì Retry",
], 'trang Secrets 1.22 gỡ ở AC-392');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, suKien } = require('./dom_gia.cjs');

const G = path.join(__dirname, '..');
const doc_ = (f) => fs.readFileSync(path.join(G, f), 'utf8').replace('__CONG_CU__', () => doc_('ui/cong-cu.js'));  // FR-126: phần chung của bốn trang
const CHUNG = doc_('ui/chung.js');
const MA_DUNG = 'Ma-Thu-184-khong-that';
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };

function trangCua(ten) {
  if (ten === 'api' || ten === 'cai-dat') {
    const html = doc_(ten === 'api' ? 'man/api/trang/api.html' : 'man/setup/trang/setup.html');
    return { than: html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '').split('<script>')[0], js: html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>')) };
  }
  const html = doc_(`man/${ten}/trang/${ten}.html`);
  return { than: html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '').split('<script>')[0], js: doc_(`man/${ten}/trang/${ten}.js`) };
}

const TRANG_THAI = { skill: true, ma: true, gitlab: true, jenkins: true, argo: { con_phut: 0, dang: false, bao: '', co: false }, aws_cli: true, boto3: true, brew: true, aws: { dang: false },
  cai: { dang: false }, aws_profile: ['p'], du_an: { ma: 'a', ten: 'A' }, du_an_ds: [{ ma: 'a', ten: 'A', so_repo: 1, co_san: true }], xuat: { co_noi: false, bat: false, du_an: [] },
  cong_cu: [], to_chuc: [], lien_ket: {}, thieu: { jenkins: [], secret: [] } };

// cau: trạng thái cầu giả. nho: đang nhớ. goi: các POST đã gửi.
async function mo(ten, { nho = false, dap = {} } = {}) {
  const cau = { nho, goi: [], quen: 0 };
  const { than, js } = trangCua(ten);
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = than;
  const tra = (u, b) => {
    // dap: ghi đè câu trả lời theo đường (khoá kết thúc bằng * là tiền tố); giá trị là hàm thì ném lỗi được (cầu không tới)
    const kd = Object.keys(dap).find((k) => (k.endsWith('*') ? u.startsWith(k.slice(0, -1)) : u === k));
    if (kd) return typeof dap[kd] === 'function' ? dap[kd](b) : dap[kd];
    if (u === '/ma/nho') return cau.nho ? { nho: true, den: Math.floor(Date.now() / 1000) + 3600, luc: '14:32', gio: 4 } : { nho: false, den: 0, luc: '', gio: 4 };
    if (u === '/ma/quen') { cau.nho = false; cau.quen++; return { ok: true }; }
    if (u === '/ke-hoach') return { ma: 'p1', env: 'PROD', muc: [{ ten: 'svc-a', params: [] }], co_ma: true, log: '' };
    if (u === '/chay') {
      if (b.xac_nhan !== 'PROD') return { loi: 'Environment name does not match. Build the plan again.' };
      if (b.ma_xn === MA_DUNG) { cau.nho = true; return { viec: 'v1' }; }
      if (!b.ma_xn) return cau.nho ? { viec: 'v1' } : { loi: 'Type the confirmation code.', giu: true };
      return { loi: 'Wrong confirmation code. Attempts left: 4.', giu: true };
    }
    if (u === '/lich-su') return [];
    if (u.startsWith('/nhat-ky')) return { dong: [], tong: 0, du_an: [], env: [], repo: [] };
    if (u === '/cai-dat/trang-thai') return TRANG_THAI;
    if (u.startsWith('/viec/')) return { trang_thai: 'xong', log: '', build: [] };
    if (u === '/api/gui') {
      if (b.xac_nhan !== b.env) return { loi: `Type ${b.env} to send write requests to ${b.env}.`, can_xn: true, can_ma: /^prod/i.test(b.env) };
      if (/^prod/i.test(b.env) && !b.ma_xn && !cau.nho) return { loi: 'Type the confirmation code.', can_xn: true, can_ma: true };
      return { ok: true, ma_http: 200, ghi: true, than: '{}', dau: {}, mau: '/x' };
    }
    if (u === '/sm/tep') return { tep: [] };
    if (u === '/cai-dat/kiem') return { ok: true, ten: 'u', pham_vi: ['api'], vao: true };
    if (u === '/api/trang') return { goc: {}, bien: {}, kc: {}, req: [], bo: [], mau: [], chay: {}, secret: [] };
    return {};
  };
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u, o = {}) => { const b = o.body ? JSON.parse(o.body) : undefined; if (o.method === 'POST') cau.goi.push([u, b]); const r = tra(u, b); if (r instanceof Error) throw r; return { ok: true, status: 200, json: async () => r }; },
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => null, setItem() {} }, location: { hash: '', reload() {} }, confirm: () => true,
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, Option: class { constructor(t, v) { const o = doc.createElement('option'); o.textContent = t; o.value = v; return o; } }, requestAnimationFrame: () => 0, getComputedStyle: () => ({}),
    addEventListener: () => {}, parent: { document: { querySelectorAll: () => [] } },
  };
  ctx.window = ctx; ctx.top = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  const code = js.replace('__CHUNG__', CHUNG).replace(/__ENV__/g, '["SIT","UAT","PROD"]').replace(/__REPO__/g, '{}').replace(/__URL__/g, '{}');
  vm.runInContext(code, ctx);
  await ngat();
  const $ = (s) => doc.querySelector(s);
  const go = async (s, chu) => { const i = $(s); i.value = chu; i.dispatchEvent(suKien('input', { target: i })); await ngat(); };
  const nhanMa = (id) => $('#' + id).closest('label');
  const ghiChu = (id) => { const n = nhanMa(id).nextElementSibling; return n && n.classList.contains('ma-nho') ? n : null; };
  return { doc, $, cau, ctx, go, nhanMa, ghiChu, chay: (s) => vm.runInContext(s, ctx) };
}

const O_JENKINS = ['dy-xn-ma', 'xn-ma'], O_GIT = ['tg-ma', 'mr-xn-ma', 'mr-gop-ma'];
const O_SECRET = ['se-ma', 'dn-ma', 'dy-ma', 'xoa-ma'];

async function lapKeHoach(t) {
  t.$('#f').dispatchEvent(suKien('submit'));
  await ngat();
  assert.equal(t.$('#xn').hidden, false, 'form xác nhận trigger hiện');
}

test('AC-184 Jenkins, Git đang nhớ: cả năm ô mã ẩn, thay bằng Code confirmed until 14:32 và nút Forget code', async () => {
  for (const [trang, ds] of [['jenkins', O_JENKINS], ['git', O_GIT]]) { const t = await mo(trang, { nho: true }); for (const id of ds) {
    assert.equal(t.nhanMa(id).hidden, true, id + ' ẩn');
    const n = t.ghiChu(id);
    assert.ok(n && !n.hidden, id + ' có dòng ghi chú');
    assert.equal(n.firstChild.textContent, 'Code confirmed until 14:32');
    assert.equal(n.querySelector('button').textContent, 'Forget code');
  } }
});

test('AC-184 Jenkins, Git chưa nhớ: ô mã hiện như cũ, không có dòng Code confirmed', async () => {
  for (const [trang, ds] of [['jenkins', O_JENKINS], ['git', O_GIT]]) { const t = await mo(trang); for (const id of ds) {
    assert.equal(t.nhanMa(id).hidden, false, id + ' hiện');
    const n = t.ghiChu(id);
    assert.ok(!n || n.hidden, id + ' không có ghi chú hiện');
  } }
});

test('AC-184 Trigger PROD đang nhớ: vẫn phải gõ tên môi trường, gửi mã rỗng', async () => {
  const t = await mo('jenkins', { nho: true });
  await lapKeHoach(t);
  assert.equal(t.$('#xn-nut').disabled, true, 'chưa gõ PROD thì khoá');
  await t.go('#xn-o', 'PRO');
  assert.equal(t.$('#xn-nut').disabled, true, 'gõ thiếu thì vẫn khoá');
  await t.go('#xn-o', 'PROD');
  assert.equal(t.$('#xn-nut').disabled, false, 'gõ đúng PROD thì mở, không cần mã');
  t.$('#xn').dispatchEvent(suKien('submit'));
  await ngat();
  const [u, b] = t.cau.goi.find((x) => x[0] === '/chay');
  assert.equal(u, '/chay');
  assert.equal(b.xac_nhan, 'PROD');
  assert.equal(b.ma_xn, '', 'không gửi mã nào');
});

test('AC-184 Trigger PROD chưa nhớ: gõ tên môi trường chưa đủ, phải gõ mã; gõ đúng thì các form khác ẩn ô mã', async () => {
  const t = await mo('jenkins');
  await lapKeHoach(t);
  await t.go('#xn-o', 'PROD');
  assert.equal(t.$('#xn-nut').disabled, true, 'thiếu mã thì khoá');
  await t.go('#xn-ma', MA_DUNG);
  assert.equal(t.$('#xn-nut').disabled, false);
  t.$('#xn').dispatchEvent(suKien('submit'));
  await ngat();
  assert.equal(t.cau.goi.find((x) => x[0] === '/chay')[1].ma_xn, MA_DUNG);
  assert.equal(t.cau.nho, true, 'cầu giả nhớ sau lần gõ đúng');
  await ngat();
  assert.equal(t.nhanMa('dy-xn-ma').hidden, true, 'sau POST trang hỏi lại /ma/nho: ô mã của hộp duyệt ẩn');
  assert.equal(t.ghiChu('dy-xn-ma').hidden, false);
});

test('AC-184 Forget code: cầu quên, mọi ô mã hiện lại, nút Trigger khoá lại khi thiếu mã', async () => {
  const t = await mo('jenkins', { nho: true });
  await lapKeHoach(t);
  await t.go('#xn-o', 'PROD');
  assert.equal(t.$('#xn-nut').disabled, false);
  t.ghiChu('xn-ma').querySelector('button').click();
  await ngat();
  assert.equal(t.cau.quen, 1, 'POST /ma/quen một lần');
  assert.deepEqual(t.cau.goi.find((x) => x[0] === '/ma/quen'), ['/ma/quen', { vi: 'nut' }]);
  for (const id of O_JENKINS) assert.equal(t.nhanMa(id).hidden, false, id + ' hiện lại');
  assert.equal(t.ghiChu('xn-ma').hidden, true);
  assert.equal(t.$('#xn-nut').disabled, true, 'mã trống thì khoá lại');
});

test('AC-184 cầu đã quên mà trang còn ẩn ô (hết 4 giờ giữa chừng): cầu từ chối mã rỗng, trang hiện lại ô mã', async () => {
  const t = await mo('jenkins', { nho: true });
  await lapKeHoach(t);
  await t.go('#xn-o', 'PROD');
  t.cau.nho = false; // cầu hết hạn, trang chưa biết
  t.$('#xn').dispatchEvent(suKien('submit'));
  await ngat();
  assert.match(t.$('#bao').textContent, /Type the confirmation code/);
  assert.equal(t.$('#xn').hidden, false, 'form còn để gõ mã');
  assert.equal(t.nhanMa('xn-ma').hidden, false, 'ô mã hiện lại');
  assert.equal(t.$('#xn-nut').disabled, true);
});

test('AC-184 Secret đang nhớ: bốn ô mã (thêm key thiếu, lưu field, đẩy lên AWS, xoá tệp) ẩn, có Forget code', async () => {
  const t = await mo('secret', { nho: true });
  for (const id of O_SECRET) {
    assert.equal(t.nhanMa(id).hidden, true, id);
    assert.equal(t.ghiChu(id).hidden, false, id);
  }
  const t2 = await mo('secret');
  for (const id of O_SECRET) assert.equal(t2.nhanMa(id).hidden, false, id);
});

test('AC-184 Secret đẩy lên AWS PROD đang nhớ: ô Environment name vẫn còn và vẫn bắt gõ, mã thì không', async () => {
  const t = await mo('secret', { nho: true });
  assert.equal(t.$('#dy-o').closest('label').hidden, false, 'ô tên môi trường không bị ẩn');
  t.chay("dyMa='s1';dyEnv='prod'");
  const hop = t.doc.createElement('input'); hop.type = 'checkbox'; hop.checked = true;
  t.$('#dy-bang').append(hop);
  await t.go('#dy-o', 'pro');
  assert.equal(t.$('#dy-nut').disabled, true, 'gõ thiếu tên env thì khoá');
  await t.go('#dy-o', 'prod');
  assert.equal(t.$('#dy-nut').disabled, false, 'gõ đúng prod thì mở, không cần mã');
  const t2 = await mo('secret');
  t2.chay("dyMa='s1';dyEnv='prod'");
  const h2 = t2.doc.createElement('input'); h2.type = 'checkbox'; h2.checked = true;
  t2.$('#dy-bang').append(h2);
  await t2.go('#dy-o', 'prod');
  assert.equal(t2.$('#dy-nut').disabled, true, 'chưa nhớ: gõ prod mà thiếu mã thì khoá');
});

test('AC-184 API: ô mã chỉ ở PROD (data-can); đang nhớ thì PROD hiện Code confirmed thay ô, ô tên env vẫn còn', async () => {
  const t = await mo('api', { nho: true });
  assert.equal(t.nhanMa('ap-xn-ma').hidden, true, 'chưa cần mã: ẩn');
  assert.ok(!t.ghiChu('ap-xn-ma') || t.ghiChu('ap-xn-ma').hidden, 'chưa cần mã: không có ghi chú');
  t.chay("maCan('#ap-xn-ma',true)");
  assert.equal(t.nhanMa('ap-xn-ma').hidden, true, 'PROD, đang nhớ: ô mã ẩn');
  assert.equal(t.ghiChu('ap-xn-ma').hidden, false, 'PROD, đang nhớ: có Code confirmed');
  assert.equal(t.$('#ap-xn-o').closest('label').hidden, false, 'ô gõ tên env vẫn hiện');
  const t2 = await mo('api');
  t2.chay("maCan('#lg-xn-ma',true)");
  assert.equal(t2.nhanMa('lg-xn-ma').hidden, false, 'PROD, chưa nhớ: ô mã hiện');
  t2.chay("maCan('#lg-xn-ma',false)");
  assert.equal(t2.nhanMa('lg-xn-ma').hidden, true, 'không phải PROD: ẩn');
});

test('AC-184 Setup: có dòng Jig remembers it for 4 hours, or until you quit Jig; đang nhớ thì ghi giờ và có Forget code', async () => {
  const t = await mo('cai-dat', { nho: true });
  const goi = t.$('#ma-nho-goi').textContent;
  assert.match(goi, /Jig remembers it for 4 hours, or until you quit Jig/);
  assert.match(goi, /Steps that ask you to type the environment name still ask every time/);
  assert.match(t.$('#c-ma').textContent, /trigger, approve or reject builds, approve or merge merge requests, create tags, push, edit or delete secret files, and send write requests to production/);
  assert.doesNotMatch(goi, /lock/i, 'không có tính năng khoá app');
  assert.match(goi, /Changing the code always needs the current code/);
  assert.equal(t.$('#ma-nho-cd').textContent, 'Code confirmed until 14:32.');
  assert.equal(t.$('#ma-nho-quen').hidden, false);
  assert.equal(t.$('#ma-cu').closest('label').querySelector('input').hasAttribute('data-ma'), false, 'ô mã cũ của Setup không bao giờ bị ẩn');
  t.$('#ma-nho-quen').click();
  await ngat();
  assert.equal(t.cau.quen, 1);
  assert.equal(t.$('#ma-nho-cd').textContent, '');
  assert.equal(t.$('#ma-nho-quen').hidden, true);
});

test('AC-184 API gửi lên PROD đang nhớ: lần gửi đầu hỏi tên env, ô mã thay bằng Code confirmed; gõ prod rồi gửi thì mã rỗng', async () => {
  const t = await mo('api', { nho: true });
  const env = t.$('#ap-env');
  env.append(Object.assign(t.doc.createElement('option'), { value: 'prod', textContent: 'prod' }));
  env.value = 'prod';
  t.$('#ap-f').dispatchEvent(suKien('submit'));
  await ngat();
  assert.equal(t.$('#ap-xn').hidden, false, 'hỏi tên env');
  assert.equal(t.nhanMa('ap-xn-ma').hidden, true, 'đang nhớ: ô mã ẩn');
  assert.equal(t.ghiChu('ap-xn-ma').hidden, false, 'đang nhớ: Code confirmed');
  await t.go('#ap-xn-o', 'prod');
  t.$('#ap-f').dispatchEvent(suKien('submit'));
  await ngat();
  const cuoi = t.cau.goi.filter((x) => x[0] === '/api/gui').pop()[1];
  assert.equal(cuoi.xac_nhan, 'prod');
  assert.equal(cuoi.ma_xn, '');
  const t2 = await mo('api');
  const e2 = t2.$('#ap-env');
  e2.append(Object.assign(t2.doc.createElement('option'), { value: 'prod', textContent: 'prod' }));
  e2.value = 'prod';
  t2.$('#ap-f').dispatchEvent(suKien('submit'));
  await ngat();
  assert.equal(t2.nhanMa('ap-xn-ma').hidden, false, 'chưa nhớ: PROD hiện ô mã');
});

test('AC-184 chữ đã gõ trong ô mã bị xoá khi ô bị ẩn vì cầu bắt đầu nhớ (không gửi mã thừa)', async () => {
  const t = await mo('git');
  await t.go('#tg-ma', 'dang-go-do');
  t.cau.nho = true;
  await t.chay('veMaNho()');
  await ngat();
  assert.equal(t.nhanMa('tg-ma').hidden, true);
  assert.equal(t.$('#tg-ma').value, '');
});


// FR-110: danh sách không có mục nói đúng một trong ba trạng thái (đang đọc, không có mục, không đọc được), một câu lý do, đúng một nút chính.
// Dữ liệu giả rỗng và giả lỗi cho từng màn; đếm nút hành động trong khối trạng thái.
const khoi = (t, q) => { const o = t.$(q); return { tt: o.dataset.tt, chu: o.querySelector('span') && o.querySelector('span').textContent, nut: o.querySelectorAll('button').map((b) => b.textContent), hien: !o.hidden }; };
const LOI = () => new Error('down');
test('FR-110 Jenkins, Git: Waiting on me, Merge requests, Activity, History rỗng thì có câu và đúng một nút; lỗi thì nói không đọc được và có Retry', async () => {
  const t = await mo('jenkins', { dap: { '/cho-duyet*': { build: [] }, '/mr*': { mr: [], nhom: 'cfm' } } });
  await t.chay('veCho(); veNk(); veLs()'); await ngat();
  const g = await mo('git', { dap: { '/mr*': { mr: [], nhom: 'cfm' } } }); await g.chay('veMr()'); await ngat();
  assert.deepStrictEqual(khoi(t, '#cho-rong'), { tt: 'rong', chu: 'Nothing is waiting for your approval.', nut: ['Check again'], hien: true });
  assert.equal(t.$('#cho').hidden, false, 'khung Waiting on me không biến mất khi rỗng');
  assert.deepStrictEqual(khoi(g, '#mr-rong'), { tt: 'rong', chu: 'No open merge requests in cfm.', nut: ['Check again'], hien: true });
  assert.deepStrictEqual(khoi(t, '#nk-rong').nut, ['Trigger a build']); assert.equal(khoi(t, '#nk-rong').tt, 'rong');
  assert.deepStrictEqual(khoi(t, '#ls-rong').nut, ['Trigger a build']); assert.equal(khoi(t, '#ls-rong').tt, 'rong');
  const e = await mo('jenkins', { dap: { '/cho-duyet*': { build: [], loi: 'Cannot reach Jenkins. Check your VPN or network.', kieu: 'khong_toi' }, '/mr*': { mr: [], loi: 'GitLab refused: your account does not have permission for this. Ask a Maintainer of the project to give you the right role.', kieu: 'quyen' }, '/nhat-ky*': LOI, '/lich-su': LOI } });
  await e.chay('veCho(); veNk(); veLs()'); await ngat();
  const h = await mo('git', { dap: { '/mr*': { mr: [], loi: 'GitLab refused: your account does not have permission for this. Ask a Maintainer of the project to give you the right role.', kieu: 'quyen' } } }); await h.chay('veMr()'); await ngat();
  for (const q of ['#cho-rong', '#mr-rong', '#nk-rong', '#ls-rong']) {
    const k = khoi(q === '#mr-rong' ? h : e, q);
    assert.equal(k.tt, 'loi', q); assert.deepStrictEqual(k.nut, ['Retry'], q); assert.ok(!/^No |Nothing/.test(k.chu), q + ': lỗi không nói là không có mục');
  }
  assert.match(khoi(h, '#mr-rong').chu, /GitLab refused: .*Ask a Maintainer/, 'lỗi quyền nêu hệ thống và ai cấp quyền');
});
test('FR-110 Jenkins: đang đọc thì không có chữ kiểu No items', async () => {
  const html = doc_('man/jenkins/trang/jenkins.html') + doc_('man/git/trang/git.html');
  for (const id of ['mr-rong', 'nk-rong', 'ls-rong']) assert.match(html, new RegExp(`id="${id}"[^>]*>Reading [^<]*…<`), id);
});
test('FR-110 API: chưa có request thì có Import…; lọc không ra thì có Clear search', async () => {
  const t = await mo('api');
  await t.chay('veDs()'); await ngat();
  assert.deepStrictEqual(khoi(t, '#ap-rong'), { tt: 'rong', chu: 'No requests yet. Import a Postman collection, or write one on the right and click Save.', nut: ['Import…'], hien: true });
  await t.chay("CAI.req=[{id:'r1',ten:'login',pp:'POST',duong:'/auth',bo:'',thu_muc:''}];$('#ap-tim').value='zzz';veDs()"); await ngat();
  assert.deepStrictEqual(khoi(t, '#ap-rong').nut, ['Clear search']);
  t.$('#ap-rong').querySelector('button').click(); await ngat();
  assert.equal(t.$('#ap-rong').hidden, true, 'xoá lọc thì danh sách hiện lại');
});
test('FR-110 Secrets: chưa có tệp secret thì Fill và Secret files nói vậy, nút Go to Fetch; cầu không tới thì Retry', async () => {
  const t = await mo('secret', { dap: { '/sm/truong*': { loi: 'No secret file for prod on this Mac yet. Fetch it first.' } } });
  await t.chay("napDn(); veTep()"); await ngat();
  const dn = t.$('#dn-ds .tt-ds');
  assert.equal(dn.dataset.tt, 'rong'); assert.deepStrictEqual(dn.querySelectorAll('button').map((b) => b.textContent), ['Go to Fetch']);
  const tp = t.$('#tep tbody .tt-ds');
  assert.equal(tp.dataset.tt, 'rong'); assert.deepStrictEqual(tp.querySelectorAll('button').map((b) => b.textContent), ['Go to Fetch']);
  const e = await mo('secret', { dap: { '/sm/truong*': LOI, '/sm/tep': LOI } });
  await e.chay("napDn(); veTep()"); await ngat();
  for (const q of ['#dn-ds .tt-ds', '#tep tbody .tt-ds']) { const o = e.$(q); assert.equal(o.dataset.tt, 'loi', q); assert.deepStrictEqual(o.querySelectorAll('button').map((b) => b.textContent), ['Retry'], q); }
});

// AC-190 (FR-92): trang Secret, màn Fill secrets và Compare with code. Mã thật của chung.js + cau/trang/secret.{html,js} chạy trên DOM giả
// (tests/dom_gia.cjs) trong ngữ cảnh vm. Cầu giả trả kết quả sm_fields và view_compare theo khuôn của man/secret/cau/sm.py, value đều là giả.
// Không cần trình duyệt, không cần Mac.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, suKien } = require('./dom_gia.cjs');

const G = path.join(__dirname, '..');
const doc_ = (f) => fs.readFileSync(path.join(G, f), 'utf8');
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };

// Fill: ORD_PII_ENCRYPTION_KEY chưa có trong tệp, mã đọc không mặc định → can, khong_md; HTTP_TIMEOUT có mặc định. Thứ tự như sm_fields trả:
// trong tệp thì rỗng và cần lên đầu; chưa có thì bắt buộc, rồi không mặc định, rồi có mặc định (tests/sm_dien.py kiểm thứ tự ở cầu).
const TRUONG = {
  tep: 'aws_secrets_prod.json', co_doi_chieu: true, doi_chieu: { che_do: 'main', luc: '2026-11-18 13:43' },
  service: [{ key: 'aeh-prod-order-fulfilment', ten: 'order-fulfilment', co_doi_chieu: true, truong: [
    { ten: 'ORD_FLAG', gt: '', co: false, bi_mat: false, can: true, khong_md: true, moi: false, the: [['vua', 'code reads it, no default']], mac_dinh: '', goi: '' },
    { ten: 'DB_URL', gt: 'postgres://gia', co: true, bi_mat: false, can: false, moi: false, the: [], mac_dinh: '', goi: '' },
    { ten: 'JWT_SECRET', gt: '', co: false, bi_mat: true, can: true, khong_md: false, moi: true, the: [['nang', 'required']], mac_dinh: '', goi: '' },
    { ten: 'ORD_PII_ENCRYPTION_KEY', gt: '', co: false, bi_mat: true, can: true, khong_md: true, moi: true, the: [['vua', 'code reads it, no default']], mac_dinh: '', goi: '' },
    { ten: 'HTTP_TIMEOUT', gt: '', co: false, bi_mat: false, can: false, moi: true, the: [['', 'code default: 30s']], mac_dinh: '30s', goi: 'empty: code uses 30s' },
  ] }],
};
const kq = (cheDo, x) => ({ env: 'prod', tep: 'aws_secrets_prod.json', luc: cheDo === 'main' ? '2026-11-18 13:43' : '2026-11-18 13:50', che_do: cheDo, vang_key: [], kiem_cheo: [],
  nguon: { 'order-fulfilment': { ref: 'main', sha: 'abc1234', luc: '2026-11-17', doi_ref: false }, notification: { ref: 'main', sha: 'def5678', luc: '2026-11-10', doi_ref: false } },
  dich: { 'order-fulfilment': { so_ma: 3, so_env: 2, khong_mac_dinh: x, mac_dinh: ['HTTP_TIMEOUT = 30s'] }, notification: { so_ma: 1, so_env: 1 } } });
const KQ = { main: kq('main', ['ORD_PII_ENCRYPTION_KEY', 'ORD_FLAG']), build: kq('build', ['ORD_BUILD_ONLY']) };

async function mo() {
  const html = doc_('man/secret/trang/secret.html');
  const than = html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '').split('<script>')[0];
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = than;
  const hoi = [], cau = { dang: null, truong: 0, gui: [] };
  const tra = (u) => {
    if (u === '/ma/nho') return { nho: false, den: 0, luc: '', gio: 4 };
    if (u.startsWith('/sm/truong')) { cau.truong++; return TRUONG; }
    if (u.startsWith('/sm/doi-chieu')) { const q = new URLSearchParams(u.split('?')[1]); hoi.push(q.get('che_do')); return { dang: cau.dang, che_do: q.get('che_do'), ket_qua: KQ[q.get('che_do')] || null }; }
    if (u === '/sm/tep') return { tep: [] };
    if (u === '/sm/sso') return { profile: [], phien: [] };
    if (u === '/cai-dat/trang-thai') return { thieu: { secret: [] } };
    return {};
  };
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u, o) => { if (o && o.method === 'POST') cau.gui.push([u, JSON.parse(o.body)]); const r = tra(u); return { ok: true, status: 200, json: async () => r }; },
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => null, setItem() {} }, location: { hash: '', reload() {} }, confirm: () => true,
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, Option: class { constructor(t, v) { const o = doc.createElement('option'); o.textContent = t; o.value = v; return o; } }, requestAnimationFrame: () => 0, getComputedStyle: () => ({}),
    addEventListener: () => {}, parent: { document: { querySelectorAll: () => [] } },
  };
  ctx.window = ctx; ctx.top = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(doc_('man/secret/trang/secret.js').replace('__CHUNG__', doc_('ui/chung.js')).replace(/__ENV__/g, '["sit","uat","prod"]'), ctx);
  await ngat();
  const $ = (s) => doc.querySelector(s);
  const chon = async (s, v) => { const o = $(s); o.value = v; (o.onchange || (() => {}))(suKien('change', { target: o })); await ngat(); };
  return { doc, $, hoi, chon, cau, ctx, chay: async (x) => { vm.runInContext(x, ctx); await ngat(); } };
}

const hang = (t, ten) => t.doc.querySelectorAll('#dn-ds .truong').find((r) => r.firstChild.textContent === ten);
const chip = (r) => r.querySelectorAll('.nhan-t span').map((s) => [s.textContent, s.className]);

test('AC-190 Fill: field mã đọc không mặc định mà tệp chưa có hay rỗng có chip đỏ code needs, no default; field có mặc định không', async () => {
  const t = await mo();
  await t.chon('#dn-env', 'prod');
  await t.chon('#dn-loc', 'het');
  const pii = chip(hang(t, 'ORD_PII_ENCRYPTION_KEY'));
  assert.deepEqual(pii, [['code needs, no default', 'kq nang']], 'một chip đỏ, không lặp nhãn vừa code reads it, no default');
  assert.deepEqual(chip(hang(t, 'ORD_FLAG')), [['empty', 'kq'], ['code needs, no default', 'kq nang']]);
  assert.deepEqual(chip(hang(t, 'JWT_SECRET')), [['code needs, no field yet', 'kq nang']], 'field bắt buộc giữ chip cũ');
  assert.ok(!chip(hang(t, 'HTTP_TIMEOUT')).some(([x]) => /code needs/.test(x)), 'field có mặc định không bị báo cần');
});

test('AC-190 Fill: bộ lọc Fields the code needs giữ field không mặc định, bỏ field có mặc định và field đã có giá trị', async () => {
  const t = await mo();
  await t.chon('#dn-env', 'prod');
  await t.chon('#dn-loc', 'can');
  const ten = t.doc.querySelectorAll('#dn-ds .truong').map((r) => r.firstChild.textContent);
  assert.deepEqual(ten, ['ORD_FLAG', 'JWT_SECRET', 'ORD_PII_ENCRYPTION_KEY']);
});

test('AC-190 Fill: đầu thẻ service đếm N need a value gồm cả field không mặc định; dòng đếm ghi kết quả Compare nào', async () => {
  const t = await mo();
  await t.chon('#dn-env', 'prod');
  const dem = t.doc.querySelectorAll('#dn-ds .dn-dem span').map((s) => [s.textContent, s.className]);
  assert.ok(dem.some(([x, c]) => x === '3 need a value' && c === 'kq nang'), JSON.stringify(dem));
  assert.match(t.$('#dn-dem').textContent, /tags from Compare vs main, 2026-11-18 13:43/);
});

test('AC-190 Compare: tiêu đề ghi vs main kèm ngày commit; ô tổng và cột No default đếm field không mặc định', async () => {
  const t = await mo();
  await t.chon('#dc-env', 'prod');
  await t.chon('#dc-ref', 'main');
  assert.equal(t.hoi.at(-1), 'main', 'trang hỏi kết quả của chế độ đang chọn');
  assert.equal(t.$('#dc-dem').textContent, 'vs main · aws_secrets_prod.json · compared 2026-11-18 13:43 · commits 2026-11-10 to 2026-11-17');
  const o = t.doc.querySelectorAll('#dc-o .o').map((x) => [x.querySelector('b').textContent, x.querySelector('span').textContent]);
  assert.ok(o.some(([n, x]) => n === '2' && x === 'Fields not set, code has no default'), JSON.stringify(o));
  const th = t.doc.querySelectorAll('#dc thead th').map((x) => x.textContent);
  const cot = th.indexOf('No default');
  assert.ok(cot > 0, 'có cột No default');
  const r = t.doc.querySelectorAll('#dc tbody tr').find((x) => x.firstChild.textContent === 'order-fulfilment');
  assert.equal(r.children[cot].textContent, '2');
  assert.equal(r.children[1].textContent, 'abc1234 · 2026-11-17', 'cột Commit có ngày commit');
});

test('AC-190 Compare: chế độ build hiện kết quả build, không lẫn main; prod ghi uses preprod build', async () => {
  const t = await mo();
  await t.chon('#dc-env', 'prod');
  await t.chon('#dc-ref', 'build');
  assert.equal(t.hoi.at(-1), 'build');
  assert.match(t.$('#dc-dem').textContent, /^vs latest build \(uses preprod build\) · .* compared 2026-11-18 13:50/);
  assert.equal(t.$('#dc-ref').querySelector('option[value="build"]').textContent, 'Build running on PROD (uses preprod build)');
  const o = t.doc.querySelectorAll('#dc-o .o').map((x) => [x.querySelector('b').textContent, x.querySelector('span').textContent]);
  assert.ok(o.some(([n, x]) => n === '1' && x === 'Fields not set, code has no default'), 'đếm theo kết quả build: ' + JSON.stringify(o));
  await t.chon('#dc-env', 'uat');
  assert.equal(t.$('#dc-ref').querySelector('option[value="build"]').textContent, 'Build running on UAT', 'env khác prod không có ghi chú');
});

test('AC-190 Fill tự nạp lại khi phép so của env đang xem chạy xong (Save tự so build ở nền), trừ khi đang sửa dở', async () => {
  const t = await mo();
  await t.chon('#dn-env', 'prod');
  const n0 = t.cau.truong;
  t.cau.dang = { env: 'prod', che_do: 'build', buoc: 'Pulling code' };
  await t.chon('#dc-env', 'prod');
  assert.equal(t.cau.truong, n0, 'đang so thì chưa nạp lại');
  t.cau.dang = null;
  await t.chay('theoDc()');
  assert.equal(t.cau.truong, n0 + 1, 'so xong thì Fill nạp lại nhãn mới');
  await t.chay('theoDc()');
  assert.equal(t.cau.truong, n0 + 1, 'chỉ nạp một lần cho mỗi phép so');
  const o = t.$('[aria-label="ORD_FLAG in order-fulfilment"]');
  o.value = 'dang-go'; o.dispatchEvent(suKien('input', { target: o })); await new Promise((r) => setImmediate(r));
  t.cau.dang = { env: 'prod', che_do: 'build', buoc: 'x' };
  await t.chay('theoDc()');
  t.cau.dang = null;
  await t.chay('theoDc()');
  assert.equal(t.cau.truong, n0 + 1, 'đang có ô sửa dở thì không nạp lại, không mất chữ đang gõ');
  assert.equal(t.$('[aria-label="ORD_FLAG in order-fulfilment"]').value, 'dang-go');
});


// FR-123: dán cả cụm vào Fill. Value đều là giả.
const go = async (t, s, v) => { const o = t.$(s); o.value = v; o.dispatchEvent(suKien('input', { target: o })); await ngat(1); };
const xem = (t) => t.doc.querySelectorAll('#dj-bang tbody tr').map((r) => r.querySelectorAll('td').map((c) => c.textContent));

test('FR-123 đọc JSON phẳng và dòng KEY=value; hỏng một chỗ thì báo đúng chỗ và không điền gì', async () => {
  const t = await mo();
  const d = (x) => JSON.parse(JSON.stringify(t.ctx.djDoc(x)));
  assert.deepEqual(d('{"A_KEY": "x", "N": 5, "B": true, "Z": null}'), { gt: { A_KEY: 'x', N: '5', B: 'true', Z: '' } });
  assert.deepEqual(d('# note\nexport A_KEY="x y"\n\nB=\'q\'\nC = a=b\r\nD='), { gt: { A_KEY: 'x y', B: 'q', C: 'a=b', D: '' } });
  assert.match(d('{"A": {"x": 1}}').loi, /^A has a nested value.*Nothing was filled\.$/);
  assert.match(d('{"A": 1,').loi, /^Not valid JSON \(.+\)\. Nothing was filled\.$/);
  assert.match(d('[1]').loi, /^JSON must be one object/);
  assert.equal(d('A=1\n\nnot a line').loi, 'Line 3 is not KEY=value. Nothing was filled.');
  assert.equal(d('a_low=1').loi, 'Line 1: a_low is not a field name: use capital letters, digits and _. Nothing was filled.');
  assert.equal(d('A=1\nA=2').loi, 'Line 2: A appears twice. Nothing was filled.');
  assert.equal(d('A=' + 'x'.repeat(8193)).loi, 'Line 1: A is longer than 8192 characters. Nothing was filled.');
  assert.equal(d('   ').loi, 'Paste JSON or KEY=value lines first.');
  assert.equal(d('# only a comment').loi, 'Nothing to fill.');
});

test('FR-123 xem trước xếp nhóm kèm lý do, chỉ ghi số byte, không bao giờ hiện value; Overwrite mới thay value đang có', async () => {
  const t = await mo();
  await t.chon('#dn-env', 'prod');
  t.$('#dn-dan').click(); await ngat(1);
  assert.ok(t.$('#dj').open, 'hộp mở');
  assert.equal(t.doc.activeElement, t.$('#dj-o'), 'focus vào ô dán');
  assert.ok(t.$('#dj-o').classList.contains('an'), 'ô dán che chữ');
  const dan = '{"ORD_PII_ENCRYPTION_KEY": "bi-mat-gia-32-byte-aaaaaaaaaaaaa", "ORD_FLAG": "on", "DB_URL": "postgres://moi", "NOT_READ": "v", "HTTP_TIMEOUT": ""}';
  await go(t, '#dj-o', dan);
  t.$('#dj-xem').click(); await ngat(1);
  const r = xem(t);
  assert.deepEqual(r, [
    ['ORD_PII_ENCRYPTION_KEY', '✓ fill a missing field', '32 bytes'],
    ['ORD_FLAG', '✓ fill an empty field', '2 bytes'],
    ['DB_URL', '— skipped: already has a value', '14 bytes'],
    ['NOT_READ', '— skipped: not read by the code', '1 byte'],
    ['HTTP_TIMEOUT', '— skipped: empty value', '0 bytes'],
  ]);
  assert.ok(!t.$('#dj').outerHTML.includes('bi-mat-gia') || t.$('#dj-o').value.includes('bi-mat-gia'), 'value chỉ nằm trong ô dán');
  assert.ok(!t.$('#dj-bang').outerHTML.includes('bi-mat-gia') && !t.$('#dj-bang').outerHTML.includes('postgres://moi'), 'bảng xem trước không có value');
  assert.equal(t.$('#dj-dien').textContent, 'Fill 2 fields');
  assert.match(t.$('#dj-tong').textContent, /^2 to fill, 3 skipped\. Only these keys of order-fulfilment can change; every other key stays as it is\.$/);
  t.$('#dj-de').checked = true; t.$('#dj-de').dispatchEvent(suKien('change', { target: t.$('#dj-de') })); await ngat(1);
  assert.ok(t.$('#dj-bang').hidden && t.$('#dj-dien').disabled, 'đổi tuỳ chọn thì phải xem trước lại');
  t.$('#dj-xem').click(); await ngat(1);
  assert.deepEqual(xem(t)[2], ['DB_URL', '✓ replace the current value', '14 bytes']);
});

test('FR-123 Fill N fields chỉ điền bản nháp, xoá chữ dán, nhật ký chỉ có số field và tên service; Save vẫn cần mã', async () => {
  const t = await mo();
  await t.chon('#dn-env', 'prod');
  await t.chon('#dn-loc', 'het');
  t.$('#dn-dan').click(); await ngat(1);
  await go(t, '#dj-o', 'ORD_FLAG=on\nORD_PII_ENCRYPTION_KEY=gia-khoa\nDB_URL=postgres://gia');
  t.$('#dj-xem').click(); await ngat(1);
  t.$('#dj-dien').click(); await ngat();
  assert.ok(!t.$('#dj').open, 'hộp đóng');
  assert.equal(t.$('#dj-o').value, '', 'chữ dán bị xoá');
  assert.equal(t.$('[aria-label="ORD_FLAG in order-fulfilment"]').value, 'on');
  assert.equal(t.$('[aria-label="ORD_PII_ENCRYPTION_KEY in order-fulfilment"]').value, 'gia-khoa');
  assert.equal(t.$('[aria-label="DB_URL in order-fulfilment"]').value, 'postgres://gia', 'field đã có value không bị thay khi không tick Overwrite');
  assert.equal(t.$('#dn-so').textContent, 'Fields to save to aws_secrets_prod.json: 2');
  assert.ok(t.$('#dn-nut').disabled, 'chưa có mã thì chưa Save được');
  assert.equal(t.$('#dn-nut').textContent, 'Save 2 fields to file', 'FR-105: nút ghi nói động từ, số lượng, đích');
  const log = t.cau.gui.filter(([u]) => u === '/sm/dan');
  assert.deepEqual(log, [['/sm/dan', { env: 'prod', service: 'order-fulfilment', so: 2 }]], 'cầu chỉ nhận số field và tên service');
  assert.ok(!t.cau.gui.some(([u]) => u === '/sm/luu'), 'chưa ghi tệp');
  assert.match(t.$('#dn-bao').textContent, /Filled 2 fields of order-fulfilment from the paste\. Not saved yet/);
});

test('FR-123 dán hỏng thì báo lỗi, không có nút Fill; đóng hộp bằng Close xoá chữ dán', async () => {
  const t = await mo();
  await t.chon('#dn-env', 'prod');
  t.$('#dn-dan').click(); await ngat(1);
  await go(t, '#dj-o', '{"ORD_FLAG": {"x": 1}}');
  t.$('#dj-xem').click(); await ngat(1);
  assert.match(t.$('#dj-bao').textContent, /ORD_FLAG has a nested value/);
  assert.ok(t.$('#dj-bang').hidden && t.$('#dj-dien').disabled);
  t.$('#dj-dong').click(); await ngat(1);
  assert.equal(t.$('#dj-o').value, '');
  assert.equal(t.$('[aria-label="ORD_FLAG in order-fulfilment"]').value, '', 'không điền gì');
  assert.equal(t.doc.activeElement, t.$('#dn-dan'), 'focus về nút đã mở hộp');
});

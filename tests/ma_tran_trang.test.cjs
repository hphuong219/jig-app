// FR-103 vòng 3, FR-98, FR-123 (PRD 3b, prototype 20/11): trang Secrets theo prototype đã chốt. Mã thật của chung.js + cau/trang/secret.{html,js}
// chạy trên DOM giả (tests/dom_gia.cjs) trong vm. Cầu giả trả khuôn của man/secret/cau/matrix.py và man/secret/cau/sm.py, value đều là giả. Không trình duyệt, không Mac, không AWS.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, suKien } = require('./dom_gia.cjs');

const G = path.join(__dirname, '..');
const doc_ = (f) => fs.readFileSync(path.join(G, f), 'utf8');
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };

const o = (x) => ({ tt: 'ok', loi: 0, xem: 0, luat: 0, ds: [], chua_kiem: [], bo_qua: [], ref: 'main', sha: 'abc1234', ...x });
const MT = () => ({
  env: ['sit', 'uat', 'prod'], luc: { sit: { luc: '2026-11-23 09:00', che_do: 'main' }, uat: { luc: '2026-11-22 10:00', che_do: 'build' }, prod: { luc: '2026-11-21 08:00', che_do: 'main' } },
  chua_day: { sit: {}, uat: { notification: ['NOTI_SMTP_TIMEOUT'] }, prod: {} }, nguon: {},
  hang: [
    { service: 'identity', o: { sit: o({ tt: 'luat', loi: 1, luat: 1, ds: [{ nhom: 'gia_tri_sai', bien: 'IDN_OTP_HMAC_KEY', chi_tiet: '≥ 32 bytes (identity-account/application/bam_otp.go) (currently 24 bytes)' }] }), uat: o({}), prod: o({ tt: 'loi', loi: 1, ds: [{ nhom: 'bat_buoc_thieu', bien: 'IDN_DB_URL', chi_tiet: '' }] }) } },
    { service: 'notification', o: { sit: o({ tt: 'chua_kiem', chua_kiem: ['PAY_WEBHOOK_SECRET'] }), uat: o({ tt: 'vua', xem: 1, ds: [{ nhom: 'khong_mac_dinh', bien: 'NOTI_SMTP_TIMEOUT', chi_tiet: '' }], chua_day: ['NOTI_SMTP_TIMEOUT'] }) } },
    { service: 'order-fulfilment', o: { sit: o({ day: { luc: '2026-11-23 10:00', so: 812 } }), uat: o({ day: { luc: '2026-11-22 10:00', so: 800, nap: 806 } }), prod: o({ tt: 'loi', loi: 1, xem: 1, bo_qua: [{ bien: 'X', ly_do: 'r', nguoi: 'a', ngay: 'b' }], ds: [{ nhom: 'bat_buoc_thieu', bien: 'ORD_PII_ENCRYPTION_KEY', chi_tiet: '' }, { nhom: 'khong_mac_dinh', bien: 'ORD_RETRY_MAX', chi_tiet: '' }] }) } },
  ],
});
const truong = (env) => ({
  tep: 'aws_secrets_' + env + '.json', co_doi_chieu: true, doi_chieu: { che_do: 'main', luc: '2026-11-23 09:00' }, sua_luc: 1,
  service: [{ key: 'aeh-' + env + '-identity', ten: 'identity', co_doi_chieu: true, truong: [
    { ten: 'IDN_OTP_HMAC_KEY', gt: 'ngan-24-byte-gia-gia-gia', co: true, bi_mat: true, can: false, moi: false, the: [['nang', 'invalid value: ≥ 32 bytes']], mac_dinh: '', goi: '', min_byte: 32, luat: '≥ 32 bytes (identity-account/application/bam_otp.go)' },
    { ten: 'IDN_LOG_LEVEL', gt: 'info', co: true, bi_mat: false, can: false, moi: false, the: [], mac_dinh: '', goi: '', min_byte: 0, luat: '' },
  ] }],
});

async function mo(o2 = {}) {
  const html = doc_('man/secret/trang/secret.html');
  const than = html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '').split('<script>')[0];
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = than;
  doc.querySelectorAll('[data-man]').forEach((b) => { b.dataset.man = b.getAttribute('data-man'); });  // DOM giả không đổ data-* của HTML vào dataset
  const cau = { gui: [], lay: [], mt: o2.mt || MT(), vai: o2.vai || { vai_ds: ['dev'], chi_doc_secret: false, khoa_prod: false }, tra: o2.tra || {}, ss: { m: { ...(o2.ss || {}) }, getItem(k) { return k in this.m ? this.m[k] : null; }, setItem(k, v) { this.m[k] = String(v); }, removeItem(k) { delete this.m[k]; } } };
  const tra = (u, b) => {
    for (const [k, f] of Object.entries(cau.tra)) if (u.startsWith(k)) return f(u, b);
    if (u === '/ma/nho') return { nho: false, den: 0, luc: '', gio: 4 };
    if (u === '/sm/ma-tran') return cau.mt;
    if (u === '/vai') return cau.vai;
    if (u === '/yeu-cau') return { ds: [] };
    if (u.startsWith('/sm/vi-tri')) return { sha: 'abc1234', vi_tri: { IDN_OTP_HMAC_KEY: [{ tep: 'application/bam_otp.go', dong: 31, url: 'https://gitlab.example/x/identity/-/blob/abc1234/application/bam_otp.go#L31' }] } };
    if (u.startsWith('/sm/truong')) return truong(new URLSearchParams(u.split('?')[1]).get('env'));
    if (u.startsWith('/sm/doi-chieu')) return { dang: null, che_do: 'main', ket_qua: null };
    if (u === '/sm/tep') return { tep: [], hom_nay: '2026-11-23', tom: { sit: { fetch: '2026-11-23 09:12', so_service: 5, so_field: 63 }, uat: { fetch: '2026-11-18 13:40', so_service: 5, so_field: 60 } } };
    if (u === '/sm/sso') return { profile: [], phien: [] };
    if (u === '/cai-dat/trang-thai') return { thieu: { secret: [] } };
    return {};
  };
  const top = { hoi: [], hoiClaude: (q) => { top.hoi.push(q); }, trig: [], moTrigger: (s, e) => { top.trig.push([s, e]); } };
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams, Uint8Array, btoa,
    crypto: { getRandomValues: (a) => { for (let i = 0; i < a.length; i++) a[i] = (i * 37 + 11) & 255; return a; } },
    fetch: async (u, x) => { const b = x && x.body ? JSON.parse(x.body) : null; if (x && x.method === 'POST') cau.gui.push([u, b]); else cau.lay.push(u); const r = tra(u, b); return { ok: true, status: 200, json: async () => r }; },
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: cau.ss, localStorage: { getItem: () => null, setItem() {} }, location: { hash: '', reload() {} }, confirm: () => true,
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, Option: class { constructor(t, v) { const x = doc.createElement('option'); x.textContent = t; x.value = v === undefined ? t : v; return x; } }, requestAnimationFrame: () => 0, getComputedStyle: () => ({}),
    addEventListener: () => {}, parent: { document: { querySelectorAll: () => [] } },
  };
  ctx.window = ctx; ctx.top = Object.assign(top, { document: { querySelectorAll: () => [] }, location: { hash: '' } }); ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(doc_('man/secret/trang/secret.js').replace('__CHUNG__', doc_('ui/chung.js')).replace(/__ENV__/g, '["sit","uat","prod"]'), ctx);
  await ngat();
  const $ = (s) => doc.querySelector(s);
  const go = async (s, v) => { const x = $(s); x.value = v; if (x.oninput) x.oninput(suKien('input', { target: x })); (x.nghe.input || []).forEach((f) => f(suKien('input', { target: x }))); await ngat(1); };
  const chon = async (s, v) => { const x = $(s); x.value = v; (x.onchange || (() => {}))(suKien('change', { target: x })); (x.nghe.change || []).forEach((f) => f(suKien('change', { target: x }))); await ngat(); };
  const envBar = async (e) => { doc.querySelectorAll('#env-chung button').find((b) => b.textContent === e.toUpperCase()).click(); await ngat(); };
  const o_ = (k) => doc.querySelectorAll('#mt tbody button').find((b) => b.dataset.o === k) || null;  // dataset của DOM giả không phản chiếu ra thuộc tính
  return { doc, $, cau, ctx, top, go, chon, envBar, o: o_, bam: async (b) => { b.click(); await ngat(); } };
}
const chu = (t, k) => t.o(k).textContent;

test('FR-103 ma trận: đủ năm trạng thái có ký hiệu và chữ, fixed in Mac file, ô — có ngày; PROD ghi (production) và tô cột', async () => {
  const t = await mo();
  assert.equal(chu(t, 'identity|sit'), '⛔ breaks a rule');
  assert.equal(chu(t, 'notification|sit'), '◌ set · not checked');
  assert.equal(chu(t, 'order-fulfilment|sit'), '⏳ pushed · deploy to load');
  assert.equal(chu(t, 'order-fulfilment|uat'), '✓ OK · loaded since #806');
  assert.equal(chu(t, 'notification|uat'), '⏳ fixed in Mac file, not pushed');
  assert.equal(chu(t, 'order-fulfilment|prod'), '❌ 1 to fix, ⚠ 1 · 1 ignored');
  assert.equal(chu(t, 'notification|prod'), '— not checked (2026-11-21)');
  assert.equal(chu(t, 'identity|uat'), '✓ OK');
  const th = t.doc.querySelectorAll('#mt-dau th');
  assert.equal(th[3].firstChild.textContent, 'PROD (production)');
  assert.ok(th[3].classList.contains('mt-prod') && t.o('identity|prod').closest('td').classList.contains('mt-prod'), 'cột PROD tô màu');
  assert.ok(!t.$('#mt-chu').hidden && /⛔ breaks a rule.*◌ set, not checked.*⏳ pushed, deploy to load/.test(t.$('#mt-chu').textContent), 'chú giải ngay dưới bảng');
  assert.ok(!t.$('#mt-goi').hidden && /arrow keys and Enter/.test(t.$('#mt-goi').textContent));
  assert.ok(t.doc.querySelectorAll('#mt tbody td button.mt-o').length === 9, 'mọi ô đều bấm được, cả ✓ và —');
});

test('FR-103 ma trận: mũi tên đi giữa các ô; Errors only giữ hàng có ⏳ hay chưa push', async () => {
  const t = await mo();
  const a = t.o('identity|sit');
  a.focus();
  t.$('#mt').dispatchEvent(Object.assign(suKien('keydown', { target: a }), { key: 'ArrowRight' }));
  assert.equal(t.doc.activeElement, t.o('identity|uat'));
  t.$('#mt').dispatchEvent(Object.assign(suKien('keydown', { target: t.o('identity|uat') }), { key: 'ArrowDown' }));
  assert.equal(t.doc.activeElement, t.o('notification|uat'));
  t.$('#mt-loi').checked = true; t.$('#mt-loi').onchange(); await ngat(1);
  assert.equal(t.doc.querySelectorAll('#mt tbody tr').length, 3, 'mỗi hàng có ít nhất một ô cần làm');
});

test('FR-103 chi tiết ô: Key / What / Why có tệp:dòng, Fix có Set value, Open code (GitLab), Ask Claude theo phát hiện, Ignore', async () => {
  const t = await mo();
  await t.bam(t.o('identity|sit'));
  const ct = t.$('#mt-ct');
  assert.ok(!ct.hidden && t.$('#mt-goi').hidden);
  const dd = ct.querySelectorAll('.mt-pt dd').map((x) => x.textContent);
  assert.match(dd[0], /^IDN_OTP_HMAC_KEY breaks a rule$/);
  assert.match(dd[1], /value breaks a rule in the code: ≥ 32 bytes .*currently 24 bytes/);
  assert.match(dd[2], /^application\/bam_otp\.go:31 reads IDN_OTP_HMAC_KEY\. Code of identity at main abc1234, compared 2026-11-23 09:00\.$/);
  const nut = ct.querySelectorAll('.mt-pt dd button, .mt-pt dd a').map((b) => b.textContent);
  assert.deepEqual(nut, ['Set value and push to SIT…', 'Open code', 'Open in Fill secrets', 'Ask Claude', 'Ignore on SIT only…']);
  assert.match(ct.querySelector('a').href, /\/-\/blob\/abc1234\/application\/bam_otp\.go#L31$/);
  ct.querySelectorAll('button').find((b) => b.textContent === 'Ask Claude').click();
  assert.match(t.top.hoi[0], /^Why does identity fail the secret check on SIT for IDN_OTP_HMAC_KEY\?\nFinding: Invalid value/);
  assert.match(t.top.hoi[0], /reads it at application\/bam_otp\.go:31/);
  assert.ok(!/ngan-24/.test(t.top.hoi[0]), 'không có value');
});

test('FR-103 chi tiết ô ✓, — và ◌: every key is set; Compare now; not checked có lý do', async () => {
  const t = await mo();
  await t.bam(t.o('identity|uat'));
  assert.match(t.$('#mt-ct').textContent, /✓ identity on UAT: every key the code reads is set\./);
  await t.bam(t.o('notification|prod'));
  assert.match(t.$('#mt-ct').textContent, /was not in the last comparison \(2026-11-21 08:00\)/);
  const c = t.$('#mt-ct').querySelectorAll('button').find((b) => b.textContent === 'Compare now');
  c.click(); await ngat();
  assert.ok(t.cau.gui.some(([u, b]) => u === '/sm/doi-chieu' && b.env === 'prod' && b.che_do === 'main'), 'Compare now chạy Compare with code của env đó');
  await t.bam(t.o('notification|sit'));
  assert.match(t.$('#mt-ct').textContent, /PAY_WEBHOOK_SECRET not checked.*code has no rule Jig can check/);
});

test('FR-103 PROD: không có Ignore cho must-fix với mọi vai; vai khoá PROD có 🔒 và Copy request, không có nút sửa', async () => {
  let t = await mo();
  await t.bam(t.o('order-fulfilment|prod'));
  let b = t.$('#mt-ct').querySelectorAll('button').map((x) => x.textContent);
  assert.equal(b.filter((x) => x === 'Ignore on PROD only…').length, 1, 'chỉ dòng review có Ignore, must-fix thì không');
  t = await mo({ vai: { vai_ds: ['dev'], chi_doc_secret: false, khoa_prod: true } });
  await t.bam(t.o('order-fulfilment|prod'));
  b = t.$('#mt-ct').querySelectorAll('button').map((x) => x.textContent);
  assert.ok(!b.some((x) => /Ignore|Set value|Open in Fill/.test(x)), b.join(','));
  assert.match(t.$('#mt-ct .khoa-prod').textContent, /^🔒 Production is applied by DevOps/);
});

test('FR-109 Release approver ở env thường: dòng 🔒 Read only và Copy request for DevOps, không có nút sửa', async () => {
  const t = await mo({ vai: { vai_ds: ['lead'], chi_doc_secret: true, khoa_prod: true } });
  await t.bam(t.o('identity|sit'));
  const k = t.$('#mt-ct .khoa-prod');
  assert.match(k.textContent, /^🔒 Read only\. Release approvers can look at secrets but not change them\./);
  assert.ok(k.querySelector('button').textContent === 'Copy request for DevOps');
  assert.ok(!t.$('#mt-ct').querySelectorAll('button').some((x) => /Set value|Ignore/.test(x.textContent)));
});

test('PRD 3b Set KEY on ENV: Generate 32 random bytes, chặn khoá ngắn, lưu rồi đẩy đúng một secret qua đường ghi có sẵn, rồi dải Next: Trigger', async () => {
  const day = [];
  const t = await mo({ tra: {
    '/sm/luu': () => ({ ket_qua: 'Fields saved', doi_chieu: { ok: true } }), '/sm/do': () => ({ profile: ['cfm-sit'] }),
    '/sm/day-lap': () => ({ ma: 'M1', env: 'sit', muc: [{ key: 'aeh-sit-identity', trang_thai: 'UPDATE', them: [], bot: [], doi: ['IDN_OTP_HMAC_KEY'], canh_bao: [], ghi: true, chon: true }] }),
    '/sm/day': (u, b) => { day.push(b); return { ok: ['aeh-sit-identity'], hong: [], log: '' }; },
  } });
  await t.bam(t.o('identity|sit'));
  await t.bam(t.$('#mt-ct').querySelectorAll('button').find((b) => b.textContent === 'Set value and push to SIT…'));
  assert.ok(t.$('#sk').open && t.$('#sk-tua').textContent === 'Set IDN_OTP_HMAC_KEY on SIT' && t.$('#sk-prod').hidden);
  assert.ok(t.$('#sk-o').classList.contains('an'), 'field bí mật che sẵn');
  await t.go('#sk-o', 'ngan'); await t.go('#sk-ma', '1234');
  assert.ok(t.$('#sk-nut').disabled && /Too short: 4 of 32 bytes/.test(t.$('#sk-luat').textContent));
  t.$('#sk-sinh').click(); await ngat(1);
  assert.equal(t.$('#sk-o').value.length, 44, 'Generate 32 random bytes · base64');
  assert.ok(!t.$('#sk-nut').disabled);
  assert.equal(t.$('#sk-nut').textContent, 'Save and push to AWS SIT');
  await t.bam(t.$('#sk-nut'));
  const luu = t.cau.gui.find(([u]) => u === '/sm/luu')[1];
  assert.deepEqual(Object.keys(luu.thay), ['aeh-sit-identity']);
  assert.equal(luu.ma_xn, '1234');
  assert.deepEqual(day, [{ ma: 'M1', xac_nhan: 'sit', ma_xn: '1234', chon: ['aeh-sit-identity'] }], 'đẩy đúng secret của service');
  assert.ok(!t.$('#sk').open, 'xong thì đóng hộp');
  assert.match(t.$('#mt-tiep').textContent, /^Next: identity on SIT reads the new key only after a deploy\.Trigger identity on SIT…Not now$/);
  t.$('#mt-tiep').querySelector('button').click();
  assert.deepEqual(t.top.trig, [['identity', 'sit']]);
});

test('PRD 3b Set KEY: field khác của service cũng lệch AWS thì lưu rồi dừng, không đẩy kèm; PROD đòi gõ PROD', async () => {
  const t = await mo({ tra: {
    '/sm/luu': () => ({ ket_qua: 'ok' }), '/sm/do': () => ({ profile: ['p'] }),
    '/sm/day-lap': () => ({ ma: 'M', muc: [{ key: 'aeh-prod-identity', them: ['OTHER'], bot: [], doi: ['IDN_DB_URL'], canh_bao: [], ghi: true }] }),
  } });
  await t.bam(t.o('identity|prod'));
  await t.bam(t.$('#mt-ct').querySelectorAll('button').find((b) => b.textContent === 'Set value and push to PROD…'));
  assert.ok(!t.$('#sk-prod').hidden && !t.$('#sk-env-nhan').hidden, 'dải PRODUCTION, ô gõ tên env');
  await t.go('#sk-o', 'postgres://gia'); await t.go('#sk-ma', '1');
  assert.ok(t.$('#sk-nut').disabled, 'chưa gõ PROD');
  await t.go('#sk-env', 'PROD');
  await t.bam(t.$('#sk-nut'));
  assert.match(t.$('#sk-bao').textContent, /^Saved to the file, not pushed: other fields of identity also differ from AWS \(OTHER\)/);
  assert.ok(!t.cau.gui.some(([u]) => u === '/sm/day'));
});

test('PRD 3b badge n not pushed trên Push to AWS; dải saved… not in AWS yet ở tab khác, không ở Overview; Discard dẫn sang Fetch', async () => {
  const t = await mo();
  await t.envBar('uat');
  assert.equal(t.$('#dy-chua').textContent, '1 not pushed');
  assert.ok(!t.$('#chua-day'), 'Overview không có dải');
  await t.bam(t.doc.querySelector('.nav [data-man="dien"]'));
  assert.match(t.$('#chua-day').textContent, /^1 field saved to the UAT file on this Mac, not in AWS yet\. Go to Push to AWS Discard$/);
  t.$('#chua-day').querySelectorAll('button')[1].click(); await ngat(1);
  assert.ok(t.$('#m-fetch').classList.contains('dang') && /fetch UAT again/.test(t.$('#ft-bo').textContent));
  await t.bam(t.doc.querySelector('.nav [data-man="day"]'));
  assert.ok(!t.$('#chua-day'), 'tab Push không có dải');
});

test('PRD 3b thanh env ẩn ở Overview, hiện ở tab khác; Fetch ghi Fetched today · n services · m fields hay Last fetched', async () => {
  const t = await mo();
  assert.ok(t.$('#env-chung').hidden, 'Overview');
  await t.bam(t.doc.querySelector('.nav [data-man="fetch"]'));
  assert.ok(!t.$('#env-chung').hidden);
  assert.equal(t.$('#ft-tt').textContent, '✓ Fetched today 09:12 · 5 services · 63 fields');
  await t.envBar('uat');
  assert.equal(t.$('#ft-tt').textContent, 'Last fetched 2026-11-18 13:40 · 5 services · 60 fields');
});

test('PRD 3b Fill: lọc mặc định Fields the code needs, chip too short: n of 32 bytes chặn Save, rỗng thì Show all fields', async () => {
  const t = await mo();
  await t.chon('#dn-env', 'sit');
  assert.equal(t.$('#dn-loc').value, 'can');
  const r = t.doc.querySelectorAll('#dn-ds .truong');
  assert.deepEqual(r.map((x) => x.firstChild.textContent), ['IDN_OTP_HMAC_KEY'], 'chỉ field cần sửa (sai luật)');
  assert.ok(r[0].querySelectorAll('.nhan-t span').some((s) => s.textContent === 'too short: 24 of 32 bytes' && s.className === 'kq nang dn-ngan'));
  await t.go('[aria-label="IDN_OTP_HMAC_KEY in identity"]', 'van-ngan'); await t.go('#dn-ma', '1');
  assert.ok(t.$('#dn-nut').disabled && /IDN_OTP_HMAC_KEY is 8 bytes\. The code requires at least 32/.test(t.$('#dn-so').textContent));
  await t.go('[aria-label="IDN_OTP_HMAC_KEY in identity"]', 'x'.repeat(32));
  assert.ok(!t.$('#dn-nut').disabled && !r[0].querySelectorAll('.nhan-t span').some((s) => /too short/.test(s.textContent)));
  t.cau.tra['/sm/truong'] = () => ({ ...truong('sit'), service: [{ ...truong('sit').service[0], truong: [truong('sit').service[0].truong[1]] }] });
  await t.chon('#dn-env', 'uat');
  assert.match(t.$('#dn-ds').textContent, /^Nothing to fill on UATEvery field the code needs has a value in the file\.Show all fields$/);
  t.$('#dn-ds').querySelector('button').click(); await ngat(1);
  assert.equal(t.$('#dn-loc').value, 'het');
  assert.equal(t.doc.querySelectorAll('#dn-ds .truong').length, 1);
});

test('PRD 3b Paste JSON: khoá ngắn vào nhóm ⛔ blocked, không điền; dải PRODUCTION và One AWS secret per service; vai chỉ đọc khoá nút', async () => {
  const t = await mo();
  await t.chon('#dn-env', 'prod');
  await t.chon('#dn-loc', 'het');
  t.$('#dn-dan').click(); await ngat(1);
  assert.ok(!t.$('#dj-prod').hidden && t.$('#dj-khoa').textContent === 'One AWS secret per service: aeh-prod-identity');
  await t.go('#dj-o', 'IDN_OTP_HMAC_KEY=ngan\nIDN_LOG_LEVEL=debug');
  t.$('#dj-de').checked = true;
  t.$('#dj-xem').click(); await ngat(1);
  const kq = t.doc.querySelectorAll('#dj-bang tbody tr').map((x) => x.children[1].textContent);
  assert.deepEqual(kq, ['✓ replace the current value', '⛔ breaks a rule: 4 of 32 bytes']);
  assert.match(t.$('#dj-tong').textContent, /^1 to fill, 0 skipped, 1 blocked\./);
  assert.ok(t.$('#dn-dan').hasAttribute('data-ghi'), 'Paste JSON… khoá theo data-ghi với vai chỉ đọc');
});

test('PRD 3b Compare environments: field bí mật không có Copy from, chỉ Set value; nút thêm vào PROD khoá với vai khoá PROD kèm 🔒', async () => {
  const k = { kieu: 'env', env_a: 'uat', env_b: 'prod', tep_a: { ten: 'a', luc: '', tuoi: 0, dau: '1', lam_viec: true, moi_nhat: true }, tep_b: { ten: 'b', luc: '', tuoi: 0, dau: '2', lam_viec: true, moi_nhat: true },
    dem: { chi_a: 2 }, hang: [{ secret: 'identity', field: 'IDN_OTP_HMAC_KEY', a: 'text', b: 'missing', ket: ['chi_a'], nhac_a: [], nhac_b: [], nhac_chep: [], bi_mat: true },
      { secret: 'identity', field: 'IDN_LOG_LEVEL', a: 'text', b: 'missing', ket: ['chi_a'], nhac_a: [], nhac_b: [], nhac_chep: [], bi_mat: false }] };
  let t = await mo({ tra: { '/sm/so-env': () => k } });
  await t.chon('#se-a', 'uat'); await t.chon('#se-b', 'prod');
  await t.bam(t.$('#se-do'));
  const b = t.$('#se-them button');
  assert.equal(b.textContent, 'Add 2 missing fields to PROD');
  await t.bam(b);
  const s = t.doc.querySelectorAll('#se-them-bang tbody select');
  assert.deepEqual(s[0].querySelectorAll('option').map((x) => x.textContent), ['Set value…'], 'bí mật: chỉ đặt value mới');
  assert.ok(s[0].disabled);
  assert.deepEqual(s[1].querySelectorAll('option').map((x) => x.textContent), ['Copy from UAT', 'New value']);
  t = await mo({ tra: { '/sm/so-env': () => k }, vai: { vai_ds: ['dev'], chi_doc_secret: false, khoa_prod: true } });
  await t.chon('#se-a', 'uat'); await t.chon('#se-b', 'prod');
  await t.bam(t.$('#se-do'));
  assert.ok(t.$('#se-them button').disabled);
  assert.match(t.$('#se-them .khoa-prod').textContent, /^🔒 Production is applied by DevOps/);
});

test('PRD 3b Compare with code: chưa so thì ENV has not been compared … yet và nút Compare; Fetch PROD đòi mã xác nhận', async () => {
  const t = await mo({ tra: { '/sm/lap': () => ({ ma: 'L', env: 'prod', account: '1', profile: 'p', muc: [{ key: 'k', loai: 'x', service: 's', khop: '', co_value: true, chon: true }], log: '', dich: '/x', chu_y: '' }), '/sm/do': () => ({ profile: ['p'] }) } });
  await t.chon('#dc-env', 'uat');
  assert.match(t.$('#dc-rong').textContent, /^UAT has not been compared with the build running on UAT yet\./);
  assert.equal(t.$('#dc-rong').querySelector('button').textContent, 'Compare UAT with the running build');
  await t.chon('#env', 'prod');
  t.$('#f1').onsubmit(suKien('submit')); await ngat();
  t.$('#f2').onsubmit(suKien('submit')); await ngat();
  assert.ok(!t.$('#xn-ma-nhan').hidden);
  await t.go('#xn-o', 'prod');
  assert.ok(t.$('#xn-nut').disabled, 'PROD: chưa có mã thì chưa Fetch');
  await t.go('#xn-ma', '1234');
  assert.ok(!t.$('#xn-nut').disabled);
  t.$('#f3').onsubmit(suKien('submit')); await ngat();
  assert.equal(t.cau.gui.find(([u]) => u === '/sm/fetch')[1].ma_xn, '1234');
});

test('Jenkins View in Secrets: jig-secret-o mở Overview đúng ô service × env, hiện chi tiết, rồi xoá khoá', async () => {
  const t = await mo({ ss: { 'jig-secret-o': JSON.stringify({ tab: 'tong', service: 'identity', env: 'SIT' }), 'Fetch Secrets': 'dien' } });
  assert.ok(t.$('#m-tong').classList.contains('dang'), 'mở Overview dù tab nhớ là Fill');
  assert.ok(!t.$('#mt-ct').hidden && /^identity on SIT/.test(t.$('#mt-ct h3').textContent));
  assert.equal(t.o('identity|sit').getAttribute('aria-expanded'), 'true');
  assert.equal(t.cau.ss.getItem('jig-secret-o'), null, 'đọc một lần rồi xoá');
});

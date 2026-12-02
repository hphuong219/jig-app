// FR-121: Select all you can approve. Mã thật của chung.js + cau/trang/jenkins.{html,js}, cau/trang/secret.{html,js} trên DOM giả trong vm, cầu giả.
const test = require('./go_122.cjs')(require('node:test'), [
  "FR-121 build: Select all chỉ đếm build duyệt được, không PROD, không gate trượt; ba trạng thái",
  "FR-121 build: PROD vẫn tự tick được từng cái; tối đa 20 mục",
  "FR-121 hộp xác nhận lô liệt kê từng mục (repo, tag, env, người chạy) và vẫn đòi mã",
  "FR-121 MR: chỉ đếm MR duyệt được (không nháp, chưa duyệt, được duyệt); ⌘A trong danh sách là Select all, trong ô chữ thì không",
], "trang Jenkins, GitLab 1.22; chọn nhiều nay ở man/cho/tests/cho_midnight.test.cjs (FR-176) và man/git/tests/git_midnight.test.cjs (FR-187)");
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom } = require('./dom_gia.cjs');

const doc_ = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace('__CONG_CU__', () => doc_('ui/cong-cu.js'));  // FR-126: phần chung của bốn trang
const CHUNG = doc_('ui/chung.js');
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };
const OK = { ok: true, ly_do: '' };
const B = (repo, env, them = {}) => ({ url: 'https://j/' + repo + '/' + env, id: 'i', repo, env, so: 7, rc_tag: 'v1.' + repo.length, ai: 'an', duoc: true, gate: OK, so_input: 1, ...them });
const M = (iid, them = {}) => ({ pid: 1, iid, repo: 'svc', tieu_de: 't' + iid, nguon: 'f', dich: 'main', sha: 'abcdef123456', tac_gia: 'an', nguoi_duyet: [], can: 1, ...them });

async function mo(ten, dap = {}) {
  const html = doc_(`man/${ten}/trang/${ten}.html`);
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '').split('<script>')[0];
  const tra = (u) => {
    const k = Object.keys(dap).find((x) => u.split('?')[0] === x);
    if (k) return dap[k];
    if (u === '/ma/nho') return { nho: false, den: 0, luc: '', gio: 4 };
    if (u.startsWith('/nhat-ky')) return { dong: [], tong: 0, du_an: [], env: [], repo: [] };
    if (u === '/cai-dat/trang-thai') return { thieu: { jenkins: [], secret: [] } };
    if (u.startsWith('/sm/truong')) return { service: [], tep: 'x.json' };
    if (u === '/sm/sso') return { profile: [], phien: [] };
    if (u === '/lich-su') return [];
    return {};
  };
  const nghe = [];
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u) => ({ ok: true, status: 200, json: async () => tra(u) }),
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => null, setItem() {} }, location: { hash: '', reload() {} }, confirm: () => true,
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, Option: class { constructor(t, v) { const o = doc.createElement('option'); o.textContent = t; o.value = v; return o; } },
    requestAnimationFrame: () => 0, getComputedStyle: () => ({}), addEventListener: () => {}, parent: { document: { querySelectorAll: () => [] } },
  };
  ctx.window = ctx; ctx.top = ctx; ctx.self = ctx;
  const goc = doc.addEventListener ? doc.addEventListener.bind(doc) : null;
  doc.addEventListener = (t, f, o) => { nghe.push([t, f]); if (goc) goc(t, f, o); };
  vm.createContext(ctx);
  vm.runInContext(doc_(`man/${ten}/trang/${ten}.js`).replace('__CHUNG__', CHUNG).replace(/__ENV__/g, '["SIT","UAT","PROD"]').replace(/__REPO__/g, '{}').replace(/__URL__/g, '{}'), ctx);
  await ngat();
  const $ = (q) => doc.querySelector(q);
  const phim = (e) => nghe.filter(([t]) => t === 'keydown').forEach(([, f]) => f(e));
  return { ctx, doc, $, phim, x: (s) => vm.runInContext(s, ctx) };
}
const o_ = (s, bang) => s.doc.querySelectorAll(bang + ' input').filter((i) => i.dataset.khoa);
const tick = (s, bang) => o_(s, bang).map((i) => i.checked);
const bam = (s, q) => { const x = s.$(q); x.checked = !x.checked; x.onchange(); };

test('FR-121 build: Select all chỉ đếm build duyệt được, không PROD, không gate trượt; ba trạng thái', async () => {
  const s = await mo('jenkins', { '/cho-duyet': { build: [B('a', 'UAT'), B('bb', 'UAT'), B('c', 'PROD'), B('d', 'UAT', { gate: { ok: false, ly_do: 'x' } })] } });
  assert.equal(s.$('#cho-het-hang').hidden, false);
  assert.equal(s.$('#cho-het-chu').textContent, 'Select all you can approve (2)');
  assert.deepStrictEqual(tick(s, '#cho-ds'), [false, false, false], 'ô tick chỉ có ở build duyệt được (gate trượt không có ô)');
  bam(s, '#cho-het');
  assert.deepStrictEqual(tick(s, '#cho-ds'), [true, true, false], 'PROD không được chọn theo Select all');
  assert.equal(s.$('#cho-het').checked, true);
  assert.equal(s.$('#cho-chon').textContent, 'Approve selected (2)');
  bam(s, '#cho-het');
  assert.deepStrictEqual(tick(s, '#cho-ds'), [false, false, false], 'bấm lần nữa thì bỏ hết');
  const x = o_(s, '#cho-ds')[0]; x.checked = true; x.onchange();
  assert.equal(s.$('#cho-het').indeterminate, true, 'chọn một phần');
  assert.equal(s.$('#cho-het').getAttribute('aria-checked'), 'mixed');
  bam(s, '#cho-het');
  assert.deepStrictEqual(tick(s, '#cho-ds'), [true, true, false], 'đang một phần thì chọn hết');
});

test('FR-121 build: PROD vẫn tự tick được từng cái; tối đa 20 mục', async () => {
  const ds = Array.from({ length: 23 }, (_, i) => B('r' + i, 'UAT'));
  const s = await mo('jenkins', { '/cho-duyet': { build: [B('p', 'PROD'), ...ds] } });
  assert.equal(s.$('#cho-het-chu').textContent, 'Select all you can approve (20)');
  bam(s, '#cho-het');
  assert.equal(s.$('#cho-chon').textContent, 'Approve selected (20)');
  const p = o_(s, '#cho-ds')[0]; p.checked = true; p.onchange();
  assert.equal(s.$('#cho-chon').textContent, 'Approve selected (21)', 'tick tay PROD vẫn được');
});

test('FR-121 hộp xác nhận lô liệt kê từng mục (repo, tag, env, người chạy) và vẫn đòi mã', async () => {
  const s = await mo('jenkins', { '/cho-duyet': { build: [B('a', 'UAT'), B('bb', 'SIT')] } });
  bam(s, '#cho-het');
  s.$('#cho-chon').onclick();
  assert.equal(s.$('#dy-xn').hidden, false);
  const li = s.doc.querySelectorAll('#dy-xn-ds .dy-dong').map((l) => l.textContent);
  assert.deepStrictEqual(li, ['a #7 · v1.1 · UAT · started by an', 'bb #7 · v1.2 · SIT · started by an']);
  assert.match(s.$('#dy-xn-nhan').textContent, /^Approve 2 builds\. Each is checked again like a single approval\./);
  assert.ok(s.$('#dy-xn-ma'), 'vẫn có ô mã');
});

test('FR-121 MR: chỉ đếm MR duyệt được (không nháp, chưa duyệt, được duyệt); ⌘A trong danh sách là Select all, trong ô chữ thì không', async () => {
  const s = await mo('git', { '/mr': { mr: [M(1), M(2), M(3, { nhap: true }), M(4, { da_duyet: true }), M(5, { duoc: false })] } });
  await s.x('veMr(true)'); await ngat();
  assert.equal(s.$('#mr-het-chu').textContent, 'Select all you can approve (2)');
  const o = o_(s, '#mr-ds')[0];
  o.focus();
  const e = { metaKey: true, key: 'a', preventDefault() { e.chan = 1; } };
  s.phim(e);
  assert.ok(e.chan);
  assert.equal(s.$('#mr-chon').textContent, 'Approve selected (2)');
  s.$('#mr-xn-ma').focus();
  const e2 = { metaKey: true, key: 'a', preventDefault() { e2.chan = 1; } };
  s.phim(e2);
  assert.equal(e2.chan, undefined, 'ô nhập giữ ⌘A là chọn chữ');
  assert.match(doc_('man/git/trang/git.js'), /'Approved \('\+\(kq\.length-sai\.length\)\+' of '\+kq\.length\+'\), not merged\.'/);
});

test('FR-121 Bảng lệnh có Select all you can approve, gọi vào trang Jenkins, hay Git khi đang ở Git', () => {
  assert.match(doc_('shell.html'), /\['Select all you can approve', '', \(\) => \{ const git = manDang\(\) === 'git'; if \(!git && manDang\(\) !== 'jenkins'\) denCongCu\('jenkins'\);[^\n]*w\.chonHetDuyet\(\)/);
});

test('FR-121 Secret files: Select all ba trạng thái; Compare selected files nói cần đúng hai tệp', async () => {
  const f = (ten) => ({ env: 'uat', ten, hien_tai: true, xoa_duoc: false, kieu: 'json', luc: '', co_key: true, mode: '600' });
  const s = await mo('secret', { '/sm/tep': { tep: [f('a.json'), f('b.json'), f('c.json')] } });
  await s.x('veTep()'); await ngat();
  const hop = () => s.doc.querySelectorAll('#tep tbody input').filter((x) => x.type === 'checkbox');
  assert.equal(hop().length, 3);
  assert.equal(s.$('#so-goi').textContent, 'Compare needs exactly two files.');
  bam(s, '#tep-het');
  assert.deepStrictEqual(hop().map((x) => x.checked), [true, true, true]);
  assert.equal(s.$('#so-nut').disabled, true);
  assert.equal(s.$('#so-goi').textContent, 'Compare needs exactly two files (3 selected).');
  hop()[2].checked = false; hop()[2].onchange();
  assert.equal(s.$('#tep-het').indeterminate, true);
  assert.equal(s.$('#so-nut').disabled, false);
  assert.equal(s.x('dc().length'), 2, 'ô Select all ở tiêu đề không tính là một tệp');
  bam(s, '#tep-het');
  assert.deepStrictEqual(hop().map((x) => x.checked), [true, true, true], 'đang một phần thì chọn hết');
  bam(s, '#tep-het');
  assert.deepStrictEqual(hop().map((x) => x.checked), [false, false, false]);
});

// FR-107, FR-111: Ask Claude about a failure. Trang Jenkins (hộp build đỏ), Secrets (Compare with code) và màn SSH thật trên DOM giả, cầu giả.
const test = require('./go_122.cjs')(require('./go_122.cjs')(require('node:test'), [
  "FR-111 hộp build đỏ: stage lỗi, thời lượng, dòng log, Open in Jenkins, Ask Claude about this failure",
  "FR-111 đọc log lỗi thì không có Ask Claude (không có gì để hỏi), vẫn có Open in Jenkins",
], "hộp build đỏ của trang Jenkins 1.22; Why failed? và Ask Claude nay ở man/jenkins/tests/jenkins_midnight.test.cjs (FR-181)"), [  // AC-392: trang Secrets 1.22 (secret.js) gỡ
  "FR-107 Compare with code: Ask Claude about <service> chỉ khi có Must fix hoặc Review; câu hỏi có key, commit, không có value",
], 'trang Secrets 1.22 gỡ ở AC-392');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom } = require('./dom_gia.cjs');
const { napTrang, ngat: ngatSsh } = require('./nap_ssh.cjs');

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
const DO = { url: 'https://j/job/uat/job/order-svc/806/', env: 'UAT', repo: 'order-svc', so: 806, dang: false, kq: 'FAILURE', ms: 95000, bat_dau: 1,
  stage: [{ ten: 'Build', tt: 'SUCCESS' }, { ten: 'Unit test', tt: 'FAILED' }],
  vi_sao: { stage: 'Unit test', dong: [{ chu: 'npm ERR! Test failed', loi: true }, { chu: '[Pipeline] }', loi: false }] } };

test('FR-111 hộp build đỏ: stage lỗi, thời lượng, dòng log, Open in Jenkins, Ask Claude about this failure', async () => {
  const s = await mo('jenkins');
  const hoi = []; s.ctx.hoiClaude = async (q) => { hoi.push(q); return 'ok'; };
  const d = s.x('buildKhoi')(DO);
  assert.equal(d.querySelector('.bk-vs h3').textContent, 'Failed at stage: Unit test');
  assert.ok(d.textContent.includes('1m 35s'), 'thời lượng');
  assert.equal(d.querySelector('.bk-vs mark').textContent, 'npm ERR! Test failed');
  const nut = [...d.querySelector('.bk-vs-nut').children];
  assert.deepStrictEqual(nut.map((x) => x.textContent), ['Open in Jenkins', 'Ask Claude about this failure']);
  assert.equal(nut[0].href, DO.url + 'console');
  await nut[1].onclick(); await ngat();
  assert.equal(hoi.length, 1);
  assert.equal(hoi[0], ['Why did this Jenkins build fail?', 'Job: order-svc on UAT, build #806 (' + DO.url + ')', 'Result: FAILURE after 1m 35s', 'Failed stage: Unit test',
    'Last 2 lines of the build log:', '```', 'npm ERR! Test failed', '[Pipeline] }', '```', 'Explain the likely cause and how to fix it. Do not change any files yet.'].join('\n'));
  assert.equal(nut[1].disabled, false);
});

test('FR-111 đọc log lỗi thì không có Ask Claude (không có gì để hỏi), vẫn có Open in Jenkins', async () => {
  const s = await mo('jenkins');
  s.ctx.hoiClaude = async () => 'ok';
  const d = s.x('buildKhoi')({ ...DO, vi_sao: { stage: 'Unit test', dong: [], loi: 'Jenkins: you are not allowed.' } });
  assert.deepStrictEqual([...d.querySelector('.bk-vs-nut').children].map((x) => x.textContent), ['Open in Jenkins']);
});

test('FR-107 Compare with code: Ask Claude about <service> chỉ khi có Must fix hoặc Review; câu hỏi có key, commit, không có value', async () => {
  const s = await mo('secret', { '/sm/tep': { tep: [] } });
  const hoi = []; s.ctx.hoiClaude = async (q) => { hoi.push(q); return 'ok'; };
  const k = { env: 'uat', tep: 'aws_secrets_uat.json', luc: '2026-11-23 10:00', che_do: 'build', nguon: { 'order-svc': { ref: 'v1.13.2', sha: 'abcdef1234567890' }, 'web': { ref: 'main', sha: '1234567' } },
    dich: { 'order-svc': { bat_buoc_thieu: ['ORD_PII_ENCRYPTION_KEY'], bi_mat_rong: ['SMTP_PASS'], mac_dinh: ['PORT'], so_ma: 3, so_env: 2 }, 'web': { mac_dinh: ['PORT'], so_ma: 1, so_env: 1 } } };
  s.x('veDc')(k); await ngat();
  const nut = s.doc.querySelectorAll('#dc tbody button').filter((b) => b.textContent.startsWith('Ask Claude'));
  assert.deepStrictEqual(nut.map((b) => b.textContent), ['Ask Claude about order-svc'], 'web chỉ có Info: không có nút');
  nut[0].onclick();
  assert.equal(hoi[0], ['Why does order-svc fail the secret check on UAT?', 'Repo: order-svc, code at v1.13.2 abcdef123456', 'Secret file: aws_secrets_uat.json, compared 2026-11-23 10:00',
    'Must fix, Required but missing: ORD_PII_ENCRYPTION_KEY', 'Review, Empty secret: SMTP_PASS', 'For each key, find where the code reads it (file:line) and what value it expects. Do not change any files yet.'].join('\n'));
});

test('FR-107 shell: top.hoiClaude chuyển sang SSH rồi gọi trang SSH', () => {
  assert.match(doc_('shell.html'), /window\.hoiClaude = \(chu\) => \{ chuyen\('ssh'\); if \(lyAn\('ssh'\)\) return Promise\.resolve\('loi'\); const f = document\.querySelector\('#ssh-khung iframe'\); return f && f\.contentWindow\.hoiClaude \? f\.contentWindow\.hoiClaude\(chu\)/);
});

const P = { tabs: [{ id: 1, ten: 'zsh', dang: true }], con_phut: 200, han_phut: 240, cong: 0, url: 'http://127.0.0.1:7681/x', giu_tren_host: true };
const TT = (phien) => ({ may: [{ ten: 'srv' }], phien, giu: [], toi_da: 6, han_phut: 240, giu_host: true });

test('FR-107 SSH: có Host thì gửi /ssh/hoi-claude với Host đang chọn và thư mục Explorer, báo người dùng tự bấm Return', async () => {
  const s = napTrang({ dap: (u) => (u.startsWith('/ssh/trang-thai') ? TT({ srv: P }) : u === '/ssh/hoi-claude' ? { ok: true, dong: 3 } : {}), setTimeout: () => 0, clearTimeout() {} });
  await ngatSsh(20);
  s.x("ft('srv').duong='/srv/app'");
  const kq = s.ctx.hoiClaude('Why?');
  await ngatSsh(5);
  // P:769-771: hộp xem trước câu hỏi; chưa bấm Open Claude tab thì chưa gửi gì
  assert.equal(s.doc.querySelector('#hop').hidden, false);
  assert.equal(s.doc.querySelector('#hop-tua').textContent, 'Ask Claude');
  assert.match(s.doc.querySelector('#hop-noi').textContent, /on srv in \/srv\/app, with this question typed in\. Nothing is sent until you press Enter in Claude\. No secret values are included\./);
  assert.equal(s.doc.querySelector('#hop-noi .hop-pre').textContent, 'Why?');
  assert.equal(s.goi.filter(([u]) => u === '/ssh/hoi-claude').length, 0);
  const nut = s.doc.querySelector('#hop-nut').querySelectorAll('button');
  assert.deepStrictEqual(nut.map((b) => b.textContent), ['Cancel', 'Open Claude tab']);
  s.x('HOP.luc = 0');
  nut[1].click();
  assert.equal(await kq, 'ok');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s.goi.filter(([u]) => u === '/ssh/hoi-claude'))), [['/ssh/hoi-claude', { host: 'srv', chu: 'Why?', thu_muc: '/srv/app' }]]);
  assert.equal(s.doc.querySelector('#bao').textContent, 'Your question is typed into Claude on srv. Read it, then press Return to send.');
});

test('FR-107 SSH: hộp xem trước che value secret như chữ sẽ gõ vào Claude', async () => {
  const s = napTrang({ dap: (u) => (u.startsWith('/ssh/trang-thai') ? TT({ srv: P }) : {}), setTimeout: () => 0, clearTimeout() {} });
  await ngatSsh(20);
  s.ctx.hoiClaude('fail DB_PASSWORD=hunter2\nAuthorization: Bearer abcdefgh12345\nglpat-abcdefghij12 ok');
  await ngatSsh(5);
  assert.equal(s.doc.querySelector('#hop-noi .hop-pre').textContent, 'fail DB_PASSWORD=[hidden]\nAuthorization: Bearer [hidden]\n[hidden] ok');
});

test('FR-107 SSH: chưa có Host thì giữ câu hỏi, mở ô tìm Host; Host nối xong thì hỏi đúng một lần', async () => {
  let tt = TT({});
  const gui = [];
  const s = napTrang({ dap: (u) => (u.startsWith('/ssh/trang-thai') ? tt : u === '/ssh/hoi-claude' ? { ok: true } : {}), setTimeout: () => 0, clearTimeout() {},
    parent: { postMessage: (m) => gui.push(m) }, location: { origin: 'http://127.0.0.1:8301', href: '', hash: '', ancestorOrigins: ['http://127.0.0.1:8301'] } });
  await ngatSsh(20);
  assert.equal(await s.ctx.hoiClaude('Why?'), 'cho');
  assert.ok(gui.some((m) => m.jig === 'phim' && m.k === 'cmd+o'), 'mở ô tìm Host');
  assert.match(s.doc.querySelector('#bao').textContent, /^Open a Host to ask Claude\. Your question is kept/);
  assert.equal(s.goi.filter(([u]) => u === '/ssh/hoi-claude').length, 0);
  tt = { ...TT({ srv: P }), phien_ban: 1 };
  await s.h.nap(); await ngatSsh(20);
  await s.h.nap(); await ngatSsh(20);
  assert.equal(s.doc.querySelector('#hop-tua').textContent, 'Ask Claude', 'Host nối xong: hỏi qua hộp xem trước');
  s.x('HOP.luc = 0');
  s.doc.querySelector('#hop-nut').querySelectorAll('button')[1].click();
  await ngatSsh(20);
  assert.deepStrictEqual(s.goi.filter(([u]) => u === '/ssh/hoi-claude').map(([, b]) => b.host + ':' + b.chu), ['srv:Why?']);
});

test('P:769-771 SSH: Cancel ở hộp xem trước thì không gửi gì, trả huy; Phiên thôi giữa chừng cũng vậy', async () => {
  let tt = TT({ srv: P });
  const s = napTrang({ dap: (u) => (u.startsWith('/ssh/trang-thai') ? tt : u === '/ssh/hoi-claude' ? { ok: true } : {}), setTimeout: () => 0, clearTimeout() {} });
  await ngatSsh(20);
  const kq = s.ctx.hoiClaude('Why?');
  await ngatSsh(5);
  s.doc.querySelector('#hop-nut').querySelectorAll('button')[0].click();
  assert.equal(await kq, 'huy');
  assert.equal(s.doc.querySelector('#hop').hidden, true);
  const kq2 = s.ctx.hoiClaude('Again?');
  await ngatSsh(5);
  tt = { ...TT({}), phien_ban: 2 };
  await s.h.nap(); await ngatSsh(20);
  assert.equal(await kq2, 'huy', 'Phiên thôi thì hộp đóng, lời hứa không treo');
  assert.equal(s.goi.filter(([u]) => u === '/ssh/hoi-claude').length, 0);
});

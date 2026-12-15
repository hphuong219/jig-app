// FR-214, AC-307 (PRD Jig Midnight §4.8, §5): màn API dựng theo prototype trên khung ui/jig.js, giữ chức năng 1.22 (kiem-ke/api.md F1).
// Chạy man/api/trang/api.js (ES module) trên DOM giả (tests/dom_gia.cjs) với cầu giả (fetch); không trình duyệt, không cầu thật.
// Ca biên của AC-307: gửi request ghi ở SIT có hộp (Q-M2: hộp Confirmation code). Kèm M-P2 đến M-P7 của §9.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { taoDom, suKien, Phan } = require('../../../tests/dom_gia.cjs');
// DOM giả không điền dataset từ thuộc tính data-*: thêm ở đây (trình duyệt có sẵn), không sửa tệp dùng chung
const camel = (k) => k.slice(5).replace(/-([a-z])/g, (m, c) => c.toUpperCase());
const setA = Phan.prototype.setAttribute, delA = Phan.prototype.removeAttribute;
Phan.prototype.setAttribute = function (k, v) { setA.call(this, k, v); if (String(k).startsWith('data-')) this.dataset[camel(k)] = String(v); };
Phan.prototype.removeAttribute = function (k) { delA.call(this, k); if (String(k).startsWith('data-')) delete this.dataset[camel(k)]; };

const G = path.join(__dirname, '..', '..', '..');
const SRC = fs.readFileSync(path.join(G, 'man/api/trang/api.js'), 'utf8');
const CSS = fs.readFileSync(path.join(G, 'man/api/trang/api.css'), 'utf8');
const PROTO = path.join(G, 'docs/prds/prd-jig-midnight-prototype-2026-11-30');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-api-trang-'));
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));

// ── window, document giả; fetch giả ghi lại lời gọi ──
const nghe = {};
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete';
doc.hidden = false;
const kho = {};
const chep = [];
let cau = {};
const goi = [];
globalThis.document = doc;
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1180, innerHeight: 760, location: { hash: '#api', reload() {} },
  history: { replaceState() {} }, navigator: { clipboard: { writeText: (t) => { chep.push(t); return Promise.resolve(); } } }, console: { error() {} },
  JIG_ENVS: ['SIT', 'UAT', 'PREPROD', 'PROD'], JIG_DU_AN: 'pay',
  fetch: async (u, o = {}) => {
    const than = o.body ? JSON.parse(o.body) : null;
    goi.push([u, than]);
    const k = Object.keys(cau).find((p) => u === p || u.startsWith(p + '?'));
    const v = await (k ? (typeof cau[k] === 'function' ? cau[k](than, u) : cau[k]) : { loi: 'Not found' });
    return { json: async () => JSON.parse(JSON.stringify(v)) };
  },
};
window.top = window;
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const cho = (ms) => new Promise((r) => setTimeout(r, ms));
// bấm có nổi bọt (DOM giả không nổi bọt): như trình duyệt, dừng khi stopPropagation
const bam = (n) => { const e = suKien('click', { target: n }); for (let p = n; p && !e.dung; p = p.parentNode) { if (p === n && n.disabled) return; p.dispatchEvent(e); } };
const $ = (s) => doc.querySelector(s);
const $$ = (s) => doc.querySelectorAll(s);
const modal = () => [...$$('.backdrop')].filter((b) => !b.classList.contains('out')).pop();
const toasts = () => $$('.toast').map((t) => t.textContent);
const chu = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
// menu của màn: bấm đầu cột collection (D-19: chức năng 1.22 nằm trong mục menu), rồi bấm mục data-act
const menuMo = () => { window.JIG.closePop(); bam($('[data-colls]')); return $('.ag-pop'); };
const mucMenu = (act) => menuMo().querySelector(`[data-act="${act}"]`);
const chonMenu = (act) => { const b = mucMenu(act); assert.ok(b && !b.disabled, 'mục menu ' + act); bam(b); };

const R = (o) => ({ dau: [], than: '', xac_thuc: 'khong', bo: 'EduAI workshop', lay: [], kiem: [], ghi_chu: '', ghi: false, gql: false, ...o });
const C0 = () => ({
  goc: { SIT: 'https://sit.eduai.test', PREPROD: 'https://preprod.eduai.test' }, bien: { SIT: { user_name: 'an', api_token: '(hidden)' } }, kc: { realm: {}, co_pass: true },
  bo: { 'EduAI workshop': { bien: ['lessonId'], bien_goc: 'baseUrl' } }, envs: ['SIT', 'UAT', 'PREPROD', 'PROD'],
  req: [
    R({ id: 'h1', ten: 'Health', pp: 'GET', duong: '/bff-workshop/health', thu_muc: 'bff-workshop', kiem: [{ loai: 'status', duong: '', ss: 'bang', gt: '200' }] }),
    R({ id: 'c1', ten: 'Create session', pp: 'POST', duong: '/bff-workshop/v1/sessions', thu_muc: 'bff-workshop', ghi: true, dau: [['Content-Type', 'application/json'], ['Authorization', 'Bearer {{api_token}}']], than: '{"title": "Smoke {{$timestamp}}", "lessonId": "{{lessonId}}"}' }),
    R({ id: 'q1', ten: 'Who am I', pp: 'POST', duong: '/bff-portal/graphql', thu_muc: 'Portal/Session', gql: true, than: '{"query": "query WhoAmI { me { id email } }", "variables": {"a": 1}}', ghi_chu: 'console.log(jsonData)' }),
    R({ id: 'd1', ten: 'Remove member', pp: 'DELETE', duong: '/identity/v1/members/{{memberId}}', thu_muc: 'identity-workspace', ghi: true }),
  ],
});
const OK = (o = {}) => ({ ok: true, ma_http: 200, ms: 182, dau: [['Content-Type', 'application/json'], ['X-Request-Id', 'rq-1']], than: '{"status":"ok","n":3,"up":true,"x":null}', nhi_phan: false, co: 40, cat: false, loai: 'application/json', mau: 'GET /x', ghi: false, kiem_kq: [{ mo_ta: 'Status = 200', dat: true, thuc: '200' }], da_lay: [], ...o });

let n = 0;
async function mo(them = {}, doiNguon = (x) => x) {
  goi.length = 0; chep.length = 0;
  cau = { '/api/trang': C0(), '/api/bien': { ten: ['user_name', 'api_token'], secret: ['identity.API_KEY'], chay: [{ ten: 'token', tu: 'Sign in' }] }, '/api/mau': { mau: [{ ma: 'cfm', ten: 'CFM', mo_ta: 'Portal and marketplace.', so: 55 }] }, '/ma/nho': { nho: false }, ...them };
  doc.body.replaceChildren();
  const f = path.join(TMP, `api${++n}.mjs`);
  fs.writeFileSync(f, doiNguon(SRC).replace("'/ui/jig.js'", JSON.stringify(pathToFileURL(path.join(G, 'ui/jig.js')).href)));
  await import(pathToFileURL(f).href);
  await ngat(10);
  return window.JIG.api;
}

test('FR-214 bố cục prototype: page-head Postman (API, Import collection), thanh env, lưới cây | request trên, Response dưới; cây theo thư mục, GQL, W, method tô màu', async () => {
  window.JIG && (window.JIG.env = 'SIT');
  await mo();
  const ph = $('.page-head');
  assert.equal(chu(ph.querySelector('h1')), 'API');
  assert.match(chu(ph.querySelector('p')), /^Send requests from the EduAI workshop Postman collection with the env's own variables\.$/);
  assert.ok(ph.querySelector('.brand-badge svg.brand'), 'logo Postman trong huy hiệu');
  assert.deepStrictEqual([...ph.querySelectorAll('.actions .btn')].map(chu), ['Import collection'], 'page-head như prototype: chỉ Import collection (Settings ở menu, D-19)');
  assert.ok($('.toolbar [data-envbar], .toolbar') && $('#env-chung'), 'thanh env .seg');
  assert.deepStrictEqual([...$$('#env-chung button')].map(chu), ['SIT', 'UAT', 'PREPROD', 'PROD']);
  assert.ok($('.ap-grid > aside.card.ap-coll') && $('.ap-grid > section.ap-main > .card.ap-req') && $('.ap-main > .card.ap-res'));
  assert.equal(chu($('.ap-coll-h b')), 'EduAI workshop');
  assert.equal(chu($('.ap-coll-h .faint')), '4');
  // đầu cột như prototype (logo, tên, số); cụm tên và số là nút mở menu, không thêm nút có lớp riêng
  const hb = $('.ap-coll-h > button[data-colls]');
  assert.ok(hb && hb.querySelector('b') && hb.querySelector('.faint') && !hb.className && hb.getAttribute('aria-haspopup') === 'menu');
  assert.equal($('.ap-coll-h').querySelectorAll('.btn').length, 0);
  assert.ok(!$('.ap-namebar') && !$('[data-flow]') && !$('[data-settings]'), 'không còn hàng tên, nút Run flow to here, nút Settings thường trực');
  assert.ok($('[data-save]').hasAttribute('hidden'), 'request đã lưu, chưa sửa: không có Save (prototype không có)');
  assert.equal($('.ap-search .input').getAttribute('placeholder'), 'Filter requests');
  assert.deepStrictEqual([...$$('.ap-f')].map(chu), ['bff-workshop', 'Portal / Session', 'identity-workspace'], 'thư mục lồng hiện «Portal / Session» như prototype');
  assert.deepStrictEqual([...$$('.ap-r')].map((r) => chu(r.querySelector('.ap-m'))), ['GET', 'POST', 'GQL', 'DELETE']);
  assert.deepStrictEqual([...$$('.ap-r .ap-m')].map((m) => m.className), ['ap-m ap-m-get', 'ap-m ap-m-post', 'ap-m ap-m-post', 'ap-m ap-m-delete']);
  assert.deepStrictEqual([...$$('.ap-r')].map((r) => !!r.querySelector('.ap-w')), [false, true, false, true], 'W chỉ ở request ghi (cờ của cầu)');
  assert.equal($('.ap-w').getAttribute('data-tip'), 'Writes data');
  assert.equal($('.ap-run').getAttribute('data-tip'), 'Run folder');
  assert.equal($('.ap-run').getAttribute('aria-label'), 'Run folder bff-workshop');
  assert.ok($('.ap-r.on[data-r="h1"]'), 'request đầu được chọn');
  // card request: method lớn, URL tô biến, Send ⌘↵, dòng resolved, ba tab của prototype trước
  assert.equal($('.ap-m.big').childNodes[0].textContent, 'GET');
  assert.ok($('.ap-m.big').classList.contains('ap-m-get'));
  assert.equal(chu($('.ap-url')), '{{baseUrl}}/bff-workshop/health');
  assert.equal($('.ap-url .ap-var').getAttribute('data-tip'), 'https://sit.eduai.test');
  assert.equal(chu($('[data-send]')), 'Send⌘↵');
  assert.equal(chu($('.ap-resolved')), 'https://sit.eduai.test/bff-workshop/health');
  assert.deepStrictEqual([...$$('.ap-rtabs .tabs button')].map(chu).slice(0, 3), ['Body', 'Headers 0', 'Variables SIT']);
  assert.equal(chu($('[data-rbody] .ap-none')), 'GET request has no body.');
  // Response rỗng như prototype
  assert.equal(chu($('.ap-res-h')), 'Response');
  assert.equal(chu($('.ap-empty b')), 'Send the request to see the response');
  assert.equal(chu($('.ap-empty > span')), '⌘ ↵ sends from anywhere in the request');
});

test('FR-214 request đọc gửi qua /api/doc, không hộp; Response: mã, ms, cỡ, JSON tô màu, Pretty · Raw · Headers, copy; kiểm hiện dưới đầu card', async () => {
  await mo({ '/api/doc': OK() });
  bam($('[data-send]'));
  await ngat();
  assert.ok(!modal(), 'request đọc không có hộp');
  const g = goi.find((x) => x[0] === '/api/doc');
  assert.ok(g && g[1].env === 'SIT' && g[1].req.ten === 'Health' && g[1].req.id === 'h1' && !('ma_xn' in g[1]), JSON.stringify(g));
  assert.equal(chu($('.ap-code-b')), '200 OK');
  assert.ok($('.ap-code-b').classList.contains('ok'));
  assert.deepStrictEqual([...$$('.ap-res-h > .faint')].map(chu), ['182 ms', '40 B']);
  assert.ok($('.ap-json .j-key') && $('.ap-json .j-s') && $('.ap-json .j-n') && $('.ap-json .j-k'), 'khoá, chuỗi, số, bool/null tô màu');
  assert.deepStrictEqual([...$$('.ap-rseg button')].map(chu), ['Pretty', 'Raw', 'Headers']);
  assert.match(chu($('.ap-checks')), /Status = 200/);
  assert.ok($('.ap-st[data-st="h1"] .dot.ok'), 'chấm trạng thái trong cây');
  bam($('[data-v="raw"]'));
  assert.equal(chu($('.ap-json')), '{"status":"ok","n":3,"up":true,"x":null}');
  bam($('[data-v="headers"]'));
  assert.match(chu($('.ap-json')), /Content-Type: application\/json X-Request-Id: rq-1/);
  bam($('[data-copy]'));
  await ngat();
  assert.match(chep.pop(), /"status": "ok"/);
  assert.ok(toasts().some((t) => /Response copied/.test(t)));
  assert.equal($('[data-copy]').getAttribute('data-tip'), 'Copy response');
});

test('AC-307 ca biên: request ghi ở SIT có hộp Confirmation code (ô Your code, Send khoá tới 4 ký tự); gửi /api/gui với mã, env gõ là SIT', async () => {
  await mo({ '/api/gui': OK({ ma_http: 201, ghi: true }) });
  bam($('[data-r="c1"]'));
  assert.equal(chu($('.ap-resolved .badge.warn')), 'Writes data · asks for your code');
  bam($('[data-send]'));
  await ngat();
  const m = modal();
  assert.ok(m, 'có hộp');
  assert.equal(chu(m.querySelector('.modal-head h2')), 'Confirmation code');
  assert.match(chu(m.querySelector('.modal-body')), /^Create session writes data on SIT\. Type your confirmation code\./);
  const i = m.querySelector('[data-code]'), send = [...m.querySelectorAll('.modal-foot .btn')].pop();
  assert.equal(i.getAttribute('placeholder'), 'Your code');
  assert.equal(i.getAttribute('type'), 'password');
  assert.deepStrictEqual([...m.querySelectorAll('.modal-foot .btn')].map(chu), ['Cancel', 'Send']);
  assert.ok(send.disabled);
  i.value = 'abc'; i.oninput(); assert.ok(send.disabled, '3 ký tự: còn khoá');
  i.value = 'ma-12345'; i.oninput(); assert.ok(!send.disabled);
  bam(send);
  await ngat();
  assert.ok(!goi.some((x) => x[0] === '/api/doc'), 'request ghi không đi đường đọc');
  const g = goi.find((x) => x[0] === '/api/gui');
  assert.ok(g && g[1].ma_xn === 'ma-12345' && g[1].xac_nhan === 'SIT' && g[1].env === 'SIT', JSON.stringify(g));
  assert.equal(chu($('.ap-code-b')), '201 Created');
});

test('D-21 (FR-102): hộp Confirmation code của API có Use Touch ID khi app có Touch ID; huỷ thì gõ mã, qua thì Send gửi mã rỗng (cầu nhớ mã); không có app thì không có nút', async () => {
  // không có handler (trình duyệt, phép đo 1:1): hộp đúng khuôn prototype
  await mo({ '/api/gui': OK({ ma_http: 201, ghi: true }) });
  bam($('[data-r="c1"]')); bam($('[data-send]')); await ngat();
  assert.ok(modal() && !modal().querySelector('[data-tid]'), 'không có app: không có nút Touch ID');
  bam(modal().querySelector('.modal-foot .btn')); await ngat();
  const hoi = []; let tra = { huy: true };
  window.touchIdGia = { postMessage: async (m) => { hoi.push(m); return m.hoi === 'co' ? { co: true } : tra; } };
  try {
    await mo({ '/api/gui': OK({ ma_http: 201, ghi: true }) });
    bam($('[data-r="c1"]')); bam($('[data-send]')); await ngat(10);
    const m = modal(), t = m.querySelector('[data-tid]'), i = m.querySelector('[data-code]'), send = [...m.querySelectorAll('.modal-foot .btn')].pop();
    assert.ok(t, 'có nút Use Touch ID');
    assert.equal(chu(t), 'Use Touch ID');
    assert.equal(t.className, 'btn ghost sm', 'component sẵn có của prototype (.btn.ghost.sm)');
    assert.ok(t.querySelector('svg'), 'icon key qua JIG.icon');
    assert.ok(send.disabled, 'chưa có mã, chưa Touch ID: Send khoá');
    // D-51: nút của JIG.touchIdNut (ui/jig.js), ngay sau ô mã, câu báo role=status ngay sau nút
    assert.ok(i.nextElementSibling === t && t.nextElementSibling === m.querySelector('[role=status]'), 'nút ngay sau ô mã, câu báo sau nút');
    bam(t); await ngat();
    assert.deepStrictEqual(hoi.map((x) => x.hoi), ['co', 'xac-nhan']);
    assert.match(hoi[1].viec, /^confirm: send Create session on SIT$/);
    assert.equal(chu(m.querySelector('[role=status]')), 'Touch ID was cancelled. Type the code instead.');
    assert.ok(send.disabled && !i.disabled, 'huỷ: vẫn phải gõ mã');
    tra = { ok: true, luc: '13:00' };
    bam(t); await ngat();
    assert.equal(chu(m.querySelector('[role=status]')), 'Code confirmed until 13:00');
    assert.ok(i.disabled && (i.placeholder ?? i.getAttribute('placeholder')) === 'Confirmed with Touch ID' && t.hidden); // JIG.touchIdNut đặt thuộc tính placeholder (DOM giả không phản chiếu ra attribute)
    assert.ok(!send.disabled, 'Touch ID qua: Send mở');
    bam(send); await ngat();
    const g = goi.find((x) => x[0] === '/api/gui');
    assert.ok(g && g[1].ma_xn === '' && g[1].xac_nhan === 'SIT', 'gửi mã rỗng: cầu dùng mã đã nhớ ' + JSON.stringify(g && g[1]));
    // cầu đang nhớ mã (FR-88): ô mã không bắt buộc, không có nút Touch ID (như JIG.guard)
    cau['/ma/nho'] = { nho: true, luc: '13:00' };
    bam($('[data-send]')); await ngat(10);
    const m2 = modal();
    assert.ok(m2 && !m2.querySelector('[data-tid]'), 'đang nhớ mã: không có Touch ID');
    assert.ok(![...m2.querySelectorAll('.modal-foot .btn')].pop().disabled, 'đang nhớ mã: Send mở');
    bam(m2.querySelector('.modal-foot .btn')); await ngat();
    cau['/ma/nho'] = { nho: false };
    // PREPROD gõ tên env, không hỏi mã: không có Touch ID (PROD hỏi mã: test AC-388)
    window.chonEnvTay('PREPROD'); await ngat();
    bam($('[data-send]')); await ngat(10);
    assert.ok(/Send a write request to PREPROD\?/.test(chu(modal())) && !modal().querySelector('[data-tid]'));
    bam(modal().querySelector('.modal-foot .btn')); await ngat();
    window.chonEnvTay('SIT'); await ngat();
  } finally { delete window.touchIdGia; }
});

test('F1 #23 (L2): workspace gộp có thanh chọn Project cạnh env, giữ câu 1.22 «Project … Writes go to one project at a time.»; hộp ghi nêu Project ở dòng đầu', async () => {
  const doi = [], G = { gopTai: async () => ({}), gopDs: () => [{ ma: 'cfm', ten: 'ClassForMe' }, { ma: 'pay', ten: 'Pay Core' }], gopWs: () => ({ ds: [1], dang: {} }),
    doiDuAn: async (m) => { doi.push(m); }, daTrang: () => 'cfm', daTen: (m) => ({ cfm: 'ClassForMe', pay: 'Pay Core' })[m] };
  Object.assign(globalThis, G);
  try {
    await mo({ '/api/gui': OK({ ma_http: 201 }) });
    await ngat();
    const bar = $('[data-envbar]');
    assert.ok(bar.querySelector('#env-chung'), 'thanh env vẫn ở đầu');
    assert.deepStrictEqual([...bar.querySelectorAll('.ap-proj-t')].map(chu), ['Project', 'Writes go to one project at a time.']);
    const bs = [...bar.querySelectorAll('.ap-proj [data-p]')];
    assert.deepStrictEqual(bs.map((b) => [chu(b), b.getAttribute('aria-pressed')]), [['ClassForMe', 'true'], ['Pay Core', 'false']]);
    bam(bs[0]); await ngat(); assert.deepStrictEqual(doi, [], 'bấm Project đang mở: không đổi');
    bam(bs[1]); await ngat(); assert.deepStrictEqual(doi, ['pay']);
    bam($('[data-r="c1"]'));
    bam($('[data-send]')); await ngat();
    const m = modal();
    assert.equal(chu(m.querySelector('.modal-body .ap-proj-l')), 'Project: ClassForMe', 'dòng đầu hộp ghi nêu Project');
    bam(m.querySelector('.modal-foot .btn')); await ngat();
    assert.ok(!goi.some((x) => x[0] === '/api/gui'), 'Cancel: không gửi');
  } finally {
    for (const k of Object.keys(G)) delete globalThis[k];
  }
});

test('AC-307 hủy hộp thì không gửi gì; cầu nói request đọc là ghi thì hỏi rồi gửi qua /api/gui', async () => {
  await mo({ '/api/doc': { loi: 'x', can_xn: true, ghi: true }, '/api/gui': OK() });
  bam($('[data-r="c1"]'));
  bam($('[data-send]'));
  await ngat();
  bam(modal().querySelector('.modal-foot .btn'));
  await ngat();
  assert.ok(!goi.some((x) => ['/api/gui', '/api/doc'].includes(x[0])), 'Cancel: không gửi');
  bam($('[data-r="h1"]'));
  bam($('[data-send]'));
  await ngat();
  assert.ok(goi.some((x) => x[0] === '/api/doc'));
  const m = modal();
  assert.ok(m && /Confirmation code/.test(chu(m)), 'cầu quyết: hỏi mã');
  const i = m.querySelector('[data-code]'); i.value = 'ma-12345'; i.oninput();
  bam([...m.querySelectorAll('.modal-foot .btn')].pop());
  await ngat();
  assert.ok(goi.some((x) => x[0] === '/api/gui' && x[1].ma_xn === 'ma-12345'));
});

test('FR-171 (Q-M2): request ghi ở PREPROD gõ tên env (Send a write request to PREPROD?), không hỏi mã; nút danger', async () => {
  await mo({ '/api/gui': OK() });
  window.JIG.setEnv('PREPROD');
  await mo({ '/api/gui': OK() });
  assert.equal(window.JIG.env, 'PREPROD');
  bam($('[data-r="c1"]'));
  assert.equal(chu($('.ap-resolved .badge.warn')), 'Writes data · asks you to type PREPROD');
  bam($('[data-send]'));
  await ngat();
  const m = modal();
  assert.equal(chu(m.querySelector('.modal-head h2')), 'Send a write request to PREPROD?');
  assert.ok(m.querySelector('.modal').classList.contains('danger'));
  assert.match(chu(m.querySelector('.modal-body')), /Create session changes data on PREPROD\. Type the env name to send\.Type PREPROD to confirm/);
  assert.ok(!m.querySelector('[data-code]'), 'không có ô mã');
  const g = m.querySelector('[data-gate]'), b = [...m.querySelectorAll('.modal-foot .btn')].pop();
  assert.ok(b.disabled && b.classList.contains('danger'));
  g.value = 'PREPROD'; g.dispatchEvent(suKien('input'));
  assert.ok(!b.disabled);
  bam(b);
  await ngat();
  const x = goi.find((y) => y[0] === '/api/gui');
  assert.ok(x && x[1].xac_nhan === 'PREPROD' && x[1].ma_xn === '' && x[1].env === 'PREPROD', JSON.stringify(x));
  window.JIG.setEnv('SIT');
});

test('M-P2: mã ba bậc, chữ chuẩn HTTP (404 Not Found vàng, 503 đỏ); M-P6: 401 không có «token expired», gợi ý Run flow to here', async () => {
  await mo({ '/api/doc': OK({ ma_http: 404, kiem_kq: [] }) });
  bam($('[data-r="h1"]'));
  bam($('[data-send]')); await ngat();
  assert.equal(chu($('.ap-code-b')), '404 Not Found');
  assert.ok($('.ap-code-b').classList.contains('warn'));
  assert.ok(!$('.ap-err'));
  cau['/api/doc'] = OK({ ma_http: 503, kiem_kq: [] });
  bam($('[data-send]')); await ngat();
  assert.equal(chu($('.ap-code-b')), '503 Service Unavailable');
  assert.ok($('.ap-code-b').classList.contains('err'));
  cau['/api/doc'] = OK({ ma_http: 401, kiem_kq: [{ mo_ta: 'Status = 200', dat: false, thuc: '401' }] });
  bam($('[data-send]')); await ngat();
  assert.equal(chu($('.ap-code-b')), '401 Unauthorized');
  assert.doesNotMatch(chu($('.ap-res')), /token expired|Run Sign in/);
  assert.equal(chu($('.ap-err [data-fix]')), 'Run flow to here');
  assert.match(chu($('.ap-checks')), /Status = 200got 401/);
  assert.ok($('.ap-st[data-st="h1"] .dot.err'), 'kiểm không đạt: chấm đỏ');
});

test('FR-214 lỗi của cầu (L2) nằm trong callout của card Response; đang gửi: Sending…, skeleton, thanh tiến độ; M-P7 khoá đổi env khi đang gửi', async () => {
  let tra;
  await mo({ '/api/doc': () => new Promise((r) => { tra = r; }) });
  bam($('[data-r="h1"]'));
  bam($('[data-send]')); await ngat();
  assert.equal(chu($('[data-send]')), 'Sending…');
  assert.ok($('[data-send]').disabled && $('[data-send] .spin'));
  assert.ok($('.ap-res .ap-prog') && $$('.ap-res .skel').length === 3);
  assert.ok($('.ap-st[data-st="h1"] .spin'));
  bam($('#env-chung [data-env="UAT"]'));
  assert.equal(window.JIG.env, 'SIT', 'env giữ nguyên');
  assert.ok(toasts().some((t) => t === 'A request is still being sent. The environment stays SIT.'), toasts().join('|'));
  tra({ loi: 'No value for {{memberId}} on SIT. Add it in API settings, run the request that saves it, or fetch the secret file for SIT.' });
  await ngat();
  assert.match(chu($('.ap-err')), /^No value for \{\{memberId\}\} on SIT/);
  assert.equal(chu($('[data-send]')), 'Send⌘↵');
});

test('FR-214 đang gửi: biến của env mới về sau khi đã bấm Send (card request vẽ lại) thì nút vẫn Sending… và khoá (lỗi e2e_api_midnight_wk bắt trên WebKit)', async () => {
  let bien, tra;
  await mo({ '/api/doc': () => new Promise((r) => { tra = r; }) });
  cau['/api/bien'] = () => new Promise((r) => { bien = r; });
  bam($('#env-chung [data-env="UAT"]')); await ngat();
  bam($('[data-r="h1"]'));
  bam($('[data-send]')); await ngat();
  assert.equal(chu($('[data-send]')), 'Sending…');
  bien({ ten: [], secret: [], chay: [] }); await ngat();
  assert.equal(chu($('[data-send]')), 'Sending…', 'card vẽ lại vẫn giữ trạng thái đang gửi');
  assert.ok($('[data-send]').disabled);
  tra(OK()); await ngat();
  assert.equal(chu($('[data-send]')), 'Send⌘↵');
  assert.ok(!$('[data-send]').disabled);
  assert.equal(chu($('.ap-code-b')), '200 OK');
  cau['/api/bien'] = { ten: [], secret: [], chay: [] };
  bam($('#env-chung [data-env="SIT"]')); await ngat();
});

test('D-61 (FR-101 1.22): mở màn (shell gọi khiMo, rồi nhanEnv) khi env chung không có ở Project này thì giữ env đang xem, toast «No PT here. Showing SIT.»; env có thì theo, không báo', async () => {
  window.JIG && (window.JIG.env = 'SIT');
  let chung = null;
  window.JIG_CU = { envNho: () => chung };
  try {
    await mo({ '/api/trang': C0() });
    const n0 = toasts().length;
    // shell.chuyen: khiMo() (show của màn) rồi nhanEnv(envNho())
    const moMan = async () => { window.khiMo(); window.nhanEnv(chung); await ngat(); };
    chung = 'pt'; await moMan();
    assert.equal(window.JIG.env, 'SIT', 'giữ env đang xem');
    assert.equal($('#env-chung [aria-selected="true"]').getAttribute('data-env'), 'SIT');
    assert.deepStrictEqual(toasts().slice(n0), ['No PT here. Showing SIT.']);
    chung = 'UAT'; await moMan();
    assert.equal(window.JIG.env, 'UAT', 'env có ở Project: theo env chung');
    assert.equal($('#env-chung [aria-selected="true"]').getAttribute('data-env'), 'UAT');
    assert.equal(toasts().length, n0 + 1, 'env có: không báo');
    chung = null; await moMan();
    assert.equal(window.JIG.env, 'UAT');
    assert.equal(toasts().length, n0 + 1, 'chưa có env chung: không báo');
    chung = 'SIT'; await moMan();
  } finally { delete window.JIG_CU; }
});
test('M-P4 Run folder chạy cả request ghi, hỏi một lần (cầu báo can_xn qua /api/luong/doc); card Flow, toast của prototype; Stop at the first failed check', async () => {
  const buoc = [{ id: 'h1', ten: 'Health', pp: 'GET', loi: '', ma_http: 200, ms: 20, kiem_kq: [{ mo_ta: 'Status = 200', dat: true }], da_lay: [], than: '{"a":1}', them: [] },
    { id: 'c1', ten: 'Create session', pp: 'POST', loi: '', ma_http: 500, ms: 30, kiem_kq: [{ mo_ta: 'Status = 201', dat: false, thuc: '500' }], da_lay: [], than: '' }];
  await mo({ '/api/luong/doc': { loi: 'This flow has 1 write request. Confirm once to run it on SIT.', can_xn: true, ghi: 1 }, '/api/luong': { ok: true, dat: false, buoc, tong: 2, ids: ['h1', 'c1'], them: {}, bien_chay: [] } });
  bam($('[data-run]')); await ngat();
  assert.ok(toasts().some((t) => t === 'Running 2 requests in bff-workshop'), toasts().join('|'));
  const d = goi.find((x) => x[0] === '/api/luong/doc');
  assert.deepStrictEqual(d[1], { env: 'SIT', ids: ['h1', 'c1'], dung_khi_sai: true });
  const m = modal();
  assert.match(chu(m), /Flow: bff-workshop \(1 write request\) writes data on SIT/);
  const i = m.querySelector('[data-code]'); i.value = 'ma-12345'; i.oninput();
  bam([...m.querySelectorAll('.modal-foot .btn')].pop());
  await ngat();
  assert.ok(goi.some((x) => x[0] === '/api/luong' && x[1].ma_xn === 'ma-12345' && x[1].xac_nhan === 'SIT'));
  assert.equal(chu($('.ap-res-h b')), 'Flow: bff-workshop on SIT');
  assert.equal(chu($('.ap-res-h .badge')), 'failed');
  assert.match(chu($('.ap-res-h')), /1 of 2 passed\./);
  assert.equal($$('.ap-step').length, 2);
  assert.ok($('.ap-st[data-st="h1"] .dot.ok') && $('.ap-st[data-st="c1"] .dot.err'));
  assert.ok(toasts().some((t) => t === 'bff-workshop: 1 of 2 passed'), toasts().join('|'));
  assert.equal(chu($('.ap-stop')), 'Stop at the first failed check');
  assert.equal(chu($('[data-again]')), 'Run again');
});

test('F1 #15: Run flow to here chạy các request phía trên trong cùng thư mục rồi request này; luồng chỉ đọc không có hộp', async () => {
  await mo({ '/api/luong/doc': { ok: true, dat: true, buoc: [{ id: 'h1', ten: 'Health', pp: 'GET', loi: '', ma_http: 200, ms: 5, kiem_kq: [], da_lay: [], than: '' }], tong: 1, ids: ['h1'], them: {}, bien_chay: [] } });
  bam($('[data-r="h1"]'));
  const b = mucMenu('flow');
  assert.equal(chu(b), 'Run flow to here');
  assert.equal(b.getAttribute('data-tip'), 'Run flow to here: runs the requests above this one in the same folder, in order, then this one', 'F1 #28: câu hướng dẫn 1.22 rút gọn ở data-tip');
  bam(b); await ngat();
  assert.ok(!$('.ag-pop'), 'bấm mục thì menu đóng');
  assert.deepStrictEqual(goi.find((x) => x[0] === '/api/luong/doc')[1].ids, ['h1']);
  assert.ok(!modal() && !goi.some((x) => x[0] === '/api/luong'));
  assert.equal(chu($('.ap-res-h b')), 'Flow: bff-workshop → Health on SIT');
  assert.equal(chu($('.ap-res-h .badge')), 'passed');
});

test('M-P3 tab Variables: chỉ tên; value chỉ của biến không bí mật trong Settings, (hidden) cho biến bí mật; tệp secret chỉ tên; câu của prototype', async () => {
  await mo();
  bam([...$$('.ap-rtabs .tabs button')].find((b) => /Variables/.test(chu(b))));
  const kv = chu($('[data-rbody] .ap-kv'));
  assert.match(kv, /\{\{baseUrl\}\}https:\/\/sit\.eduai\.test/);
  assert.match(kv, /\{\{user_name\}\}an/);
  assert.match(kv, /\{\{api_token\}\}\(hidden\)/);
  assert.match(kv, /From the secret file of SIT \(names only\):\{\{identity\.API_KEY\}\}/);
  assert.match(kv, /Saved by requests on SIT \(values hidden\):Clear saved values\{\{token\}\}from Sign in/);
  assert.match(kv, /\{\{\$guid\}\}Dynamic/);
  assert.equal(chu($('[data-rbody] .ap-note')), 'Secrets come from AWS for SIT, never from the collection file.');
  // tooltip của {{biến}} (prototype: value · Dynamic · Not set in ENV): biến bí mật chỉ (hidden), biến không có thì đỏ
  bam($('[data-r="c1"]'));
  bam([...$$('.ap-rtabs .tabs button')].find((b) => /Headers/.test(chu(b))));
  const tip = (t) => { const v = $$('[data-rbody] .ap-var').find((x) => chu(x) === t); return v && [v.getAttribute('data-tip'), v.classList.contains('miss')]; };
  assert.deepStrictEqual(tip('{{api_token}}'), ['(hidden)', false]);
  bam([...$$('.ap-rtabs .tabs button')].find((b) => chu(b) === 'Body'));
  assert.deepStrictEqual(tip('{{$timestamp}}'), ['Dynamic', false]);
  assert.deepStrictEqual(tip('{{lessonId}}'), ['Collection variable', false]);
  bam($('[data-r="d1"]'));
  assert.deepStrictEqual([...$$('.ap-url .ap-var')].map((v) => [chu(v), v.getAttribute('data-tip'), v.classList.contains('miss')]),
    [['{{baseUrl}}', 'https://sit.eduai.test', false], ['{{memberId}}', 'Not set in SIT', true]]);
});

test('FR-214 thân rỗng như prototype: DELETE không có thân hiện «DELETE request has no body.»; bấm vào thì viết được thân (F1 #8, 1.22)', async () => {
  await mo();
  bam($('[data-r="d1"]'));
  const n = $('[data-rbody] .ap-none');
  assert.equal(chu(n), 'DELETE request has no body.');
  assert.ok(!$('[data-rbody] [data-body]'), 'chưa có ô soạn khi chưa bấm');
  bam(n);
  const p = $('[data-rbody] [data-body]');
  assert.ok(p && doc.activeElement === p, 'bấm câu rỗng thì thành ô soạn, có focus');
  p.textContent = '{"why": "test"}'; p.oninput();
  assert.equal(window.JIG.api.S.work.than, '{"why": "test"}');
  assert.ok(window.JIG.api.busy().includes('changes to a request in API'), 'thân mới là việc dở (F1 #24)');
});

test('M-P5 cURL dựng từ mẫu: giữ {{biến}}, có header và thân; tooltip Template; F1 #7, #8: sửa header, thân, method, đường dẫn đi vào request', async () => {
  await mo({ '/api/gui': OK(), '/ma/nho': { nho: true, luc: '14:20' } });
  bam($('[data-r="c1"]'));
  // sửa đường dẫn
  const p = $('[data-path]'); p.textContent = '/bff-workshop/v1/sessions?x={{user_name}}'; p.oninput();
  assert.equal(chu($('.ap-resolved')).replace('Writes data · asks for your code', ''), 'https://sit.eduai.test/bff-workshop/v1/sessions?x={{user_name}}');
  // sửa header ở tab Headers: thêm một dòng
  bam([...$$('.ap-rtabs .tabs button')].find((b) => /Headers/.test(chu(b))));
  const kv = $('[data-heads]'), ks = kv.querySelectorAll('[data-hk]'), vs = kv.querySelectorAll('[data-hv]');
  assert.equal(ks.length, 3, 'hai header và một dòng trống');
  ks[2].textContent = 'X-Trace'; vs[2].textContent = '{{$guid}}'; kv.oninput();
  assert.equal(kv.querySelectorAll('[data-hk]').length, 4, 'gõ vào dòng trống thì có dòng trống mới');
  assert.match(chu($('.ap-rtabs [data-id="headers"]')), /Headers 3/);
  assert.equal(chu($('.ap-note')), 'Sign-in NoneKeycloak token for the environment');
  // tab Tests: request chưa có quy tắc thì không có tab (như prototype); mở bằng mục menu Checks and saved values
  assert.ok(!$('.ap-rtabs [data-id="tests"]'));
  chonMenu('tests');
  assert.equal($('.ap-rtabs [data-id="tests"]').getAttribute('aria-selected'), 'true');
  // thêm kiểm; đổi sang tab khác rồi sửa header không mất quy tắc
  bam($('[data-add="check"]'));
  assert.equal($$('[data-check]').length, 1);
  assert.equal(chu($('.ap-rules-h')), 'ChecksAdd');
  bam([...$$('.ap-rtabs .tabs button')].find((b) => /Headers/.test(chu(b))));
  $('[data-heads]').oninput();
  // gửi: payload mang phần đã sửa; mã nhớ (FR-88) cho gửi với ô trống
  bam($('[data-send]')); await ngat();
  const m = modal();
  assert.match(chu(m), /Code remembered until 14:20/);
  const b = [...m.querySelectorAll('.modal-foot .btn')].pop();
  assert.ok(!b.disabled, 'đang nhớ mã: Send bật khi ô trống');
  bam(b); await ngat();
  const g = goi.find((x) => x[0] === '/api/gui')[1].req;
  assert.equal(g.duong, '/bff-workshop/v1/sessions?x={{user_name}}');
  assert.deepStrictEqual(g.dau, [['Content-Type', 'application/json'], ['Authorization', 'Bearer {{api_token}}'], ['X-Trace', '{{$guid}}']]);
  assert.deepStrictEqual(g.kiem, [{ loai: 'status', duong: '', ss: 'bang', gt: '200' }]);
  assert.equal($('[data-curl]').getAttribute('data-tip'), 'Template: variables are not filled in');
  bam($('[data-curl]')); await ngat();
  const c = chep.pop();
  assert.equal(c, "curl -X POST 'https://sit.eduai.test/bff-workshop/v1/sessions?x={{user_name}}' -H 'Content-Type: application/json' -H 'Authorization: Bearer {{api_token}}' -H 'X-Trace: {{$guid}}' --data-raw '{\"title\": \"Smoke {{$timestamp}}\", \"lessonId\": \"{{lessonId}}\"}'");
  assert.ok(toasts().some((t) => t.startsWith('cURL copied: curl -X POST')));
});

test('FR-214 GraphQL: tab Query (prototype), tô j-k, j-f; sửa query giữ variables; F1 #11 tab Notes; HEAD có màu riêng', async () => {
  await mo();
  bam($('[data-r="q1"]'));
  assert.deepStrictEqual([...$$('.ap-rtabs .tabs button')].map(chu), ['Query', 'Headers 0', 'Variables SIT', 'Notes'], 'không quy tắc: không có tab Tests');
  const q = $('[data-gq]');
  assert.ok(q.querySelector('.j-k'), 'query tô j-k như prototype hlGql');
  assert.equal(chu(q), 'query WhoAmI { me { id email } }');
  q.textContent = 'query WhoAmI { me { id } }'; q.oninput();
  assert.deepStrictEqual(JSON.parse(window.JIG.api.S.work.than), { query: 'query WhoAmI { me { id } }', variables: { a: 1 } });
  bam([...$$('.ap-rtabs .tabs button')].find((b) => chu(b) === 'Notes'));
  assert.equal(chu($('[data-rbody] pre.ap-code')), 'console.log(jsonData)');
  const s = $('[data-m]'); s.value = 'HEAD'; s.onchange();
  assert.ok($('.ap-m.big').classList.contains('ap-m-head'));
  assert.match(CSS, /\.ap-m-head\{color:var\(--accent-ink\)\}/);
});

test('F1 #4, #17, #26: New request ở menu; Save cạnh Send khi có thay đổi chưa lưu, hộp Save request hỏi tên, Collection, Folder; Rename or move…, Delete request… ở menu; lọc theo tên, method, đường, collection; rỗng «No request matches» có Clear search, Esc xoá ô lọc', async () => {
  const saved = (than) => { const c = C0(); const r = { ...than.req, id: 'n1', ghi: false, gql: false }; c.req.push(r); return { ok: true, ...c, vua_luu: r }; };
  await mo({ '/api/req/luu': (d) => (d.req.ten === 'Bad' ? { loi: 'Give the request a name.' } : saved(d)), '/api/req/xoa': () => ({ ok: true, ...C0() }) });
  assert.ok(!mucMenu('save') || mucMenu('save').disabled, 'request đã lưu, chưa sửa: Save request khoá');
  chonMenu('new');
  assert.ok(!$('.ap-r.on'), 'request mới chưa có trong cây');
  assert.ok(mucMenu('flow').disabled && mucMenu('del-req').disabled && mucMenu('rename').disabled, 'chưa lưu: chưa chạy luồng, xoá, đổi tên được');
  window.JIG.closePop();
  // F1 #4: không có hàng tên thường trực; Save cạnh Send chỉ khi request mới hay có thay đổi
  assert.ok(!$('.ap-namebar'));
  const sv = $('.ap-urlbar [data-save]');
  assert.ok(sv && sv.hasAttribute('hidden'), 'request mới chưa gõ gì: chưa có Save');
  const p0 = $('[data-path]'); p0.textContent = '/ping0'; p0.oninput();
  assert.ok(!sv.hasAttribute('hidden'), 'request mới đã gõ: Save hiện ở thanh URL');
  bam(sv); await ngat();
  let m = modal();
  assert.equal(chu(m.querySelector('.modal-head h2')), 'Save request');
  assert.deepStrictEqual([...m.querySelectorAll('.field label')].map(chu), ['Request name', 'Collection', 'Folder']);
  assert.equal(m.querySelector('#ap-tm').getAttribute('placeholder'), 'for example Login/Admin');
  assert.equal(m.querySelector('#ap-bo').value, 'EduAI workshop', 'Collection điền sẵn collection đang mở');
  const ok = [...m.querySelectorAll('.modal-foot .btn')].pop();
  assert.deepStrictEqual([...m.querySelectorAll('.modal-foot .btn')].map(chu), ['Cancel', 'Save']);
  assert.ok(ok.disabled, 'thiếu tên: Save khoá');
  const ten = m.querySelector('#ap-ten'); ten.value = 'Bad'; ten.oninput();
  bam(ok); await ngat();
  assert.ok(toasts().some((t) => t === 'Give the request a name.'), 'lỗi của cầu: toast');
  bam($('.ap-urlbar [data-save]')); await ngat();
  m = modal();
  assert.equal(m.querySelector('#ap-ten').value, 'Bad', 'mở lại hộp: giữ chữ đã gõ');
  const t2 = m.querySelector('#ap-ten'); t2.value = 'Ping'; t2.oninput();
  const tm = m.querySelector('#ap-tm'); tm.value = 'bff-workshop'; tm.oninput();
  bam([...m.querySelectorAll('.modal-foot .btn')].pop()); await ngat();
  const g = goi.filter((x) => x[0] === '/api/req/luu').pop()[1].req;
  assert.equal(g.ten, 'Ping'); assert.equal(g.bo, 'EduAI workshop'); assert.equal(g.thu_muc, 'bff-workshop'); assert.ok(!('id' in g));
  assert.ok($('.ap-r.on[data-r="n1"]'));
  assert.ok(toasts().some((t) => t === 'Saved.'));
  assert.ok($('.ap-urlbar [data-save]').hasAttribute('hidden'), 'đã lưu: Save ẩn');
  // sửa đường dẫn: Save hiện lại; lưu request đã có tên thì không hỏi
  const p = $('[data-path]'); p.textContent = '/ping'; p.oninput();
  assert.ok(!$('.ap-urlbar [data-save]').hasAttribute('hidden'), 'có thay đổi chưa lưu: Save hiện');
  bam($('.ap-urlbar [data-save]')); await ngat();
  assert.ok(!modal(), 'request đã có tên: lưu thẳng');
  assert.equal(goi.filter((x) => x[0] === '/api/req/luu').pop()[1].req.duong, '/ping');
  // Rename or move…: hộp điền sẵn
  chonMenu('rename'); await ngat();
  m = modal();
  assert.equal(chu(m.querySelector('.modal-head h2')), 'Rename or move request');
  assert.equal(m.querySelector('#ap-ten').value, 'Ping');
  bam(m.querySelector('.modal-foot .btn')); await ngat();
  // Delete request…: hộp xác nhận danger
  chonMenu('del-req'); await ngat();
  m = modal();
  assert.equal(chu(m.querySelector('.modal-head h2')), 'Delete request');
  bam([...m.querySelectorAll('.modal-foot .btn')].pop()); await ngat();
  assert.ok(goi.some((x) => x[0] === '/api/req/xoa'));
  // lọc
  const q = $('[data-q]');
  q.value = 'delete'; q.oninput();
  assert.deepStrictEqual([...$$('.ap-r')].map((r) => r.getAttribute('data-r')), ['d1']);
  q.value = 'gql'; q.oninput();
  assert.deepStrictEqual([...$$('.ap-r')].map((r) => r.getAttribute('data-r')), ['q1']);
  q.value = 'khong-co'; q.oninput();
  assert.equal(chu($('.ap-tree .empty > span')), 'No request matches');
  assert.equal(chu($('.ap-tree .empty [data-clear-q]')), 'Clear search', 'F1 #26: rỗng do lọc có nút Clear search (1.22 FR-110)');
  bam($('.ap-tree .empty [data-clear-q]'));
  assert.equal(q.value, ''); assert.equal($$('.ap-r').length, 4); assert.equal(doc.activeElement, q);
  q.value = 'khong-co'; q.oninput();
  const e = suKien('keydown', { key: 'Escape' }); q.onkeydown(e);
  assert.equal(q.value, ''); assert.equal($$('.ap-r').length, 4);
});

test('F1 #18: thư mục đóng/mở được nhớ; F1 #17 menu collection có Run collection, Delete collection…', async () => {
  await mo();
  bam($('[data-f]'));
  assert.ok(!$('.ap-f').classList.contains('open'));
  assert.ok(JSON.parse(kho['jig-m-api-dong-pay']).length === 1);
  await mo();
  assert.ok(!$('.ap-f').classList.contains('open'), 'mở lại màn: thư mục vẫn đóng');
  bam($('[data-f]'));
  const pop = menuMo();
  assert.ok(pop && pop.querySelector('.ag-menu'));
  assert.deepStrictEqual([...pop.querySelectorAll('button')].map(chu), ['EduAI workshop4', 'Run collection', 'New request', 'Import collection', 'Delete collection…',
    'Save request', 'Rename or move…', 'Run flow to here', 'Checks and saved values', 'Delete request…', 'API settings…']);
  window.JIG.closePop();
  // chuột phải trên một request: chọn request đó rồi mở cùng menu
  const r = $('[data-r="c1"]'); let chan = false;
  r.oncontextmenu({ preventDefault: () => { chan = true; } });
  assert.ok(chan && $('.ap-r.on[data-r="c1"]') && $('.ag-pop [data-act="del-req"]'));
  window.JIG.closePop();
});

test('F1 #2, #3: ngăn kéo API settings (Environments, Keycloak), Save settings gửi /api/cai; mật khẩu không quay về trang', async () => {
  await mo({ '/api/cai': (d) => ({ ok: true, ...C0(), goc: d.goc }) });
  chonMenu('settings');
  const dr = $('.drawer');
  assert.equal(chu(dr.querySelector('.drawer-head h2')), 'API settings');
  assert.deepStrictEqual([...dr.querySelectorAll('.ap-set h3')].map(chu), ['Environments', 'Keycloak']);
  assert.equal(dr.querySelector('[data-goc="SIT"]').value, 'https://sit.eduai.test');
  assert.equal(dr.querySelector('[data-bien="SIT"]').value, 'user_name=an\napi_token=(hidden)');
  assert.equal(dr.querySelector('[data-kc="pass"]').value, '');
  assert.equal(dr.querySelector('[data-kc="pass"]').getAttribute('placeholder'), 'saved, type to replace');
  assert.match(window.JIG.api.busy(), /^$/);
  dr.querySelector('[data-goc="UAT"]').value = 'https://uat.eduai.test';
  assert.equal(window.JIG.api.busy(), 'API settings', 'sửa Settings chưa lưu là việc dở');
  bam(dr.querySelector('[data-save-set]')); await ngat();
  const g = goi.find((x) => x[0] === '/api/cai')[1];
  assert.equal(g.goc.UAT, 'https://uat.eduai.test');
  assert.deepStrictEqual(g.bien.SIT, { user_name: 'an', api_token: '(hidden)' });
  assert.ok(!('pass' in g.kc), 'không gõ mật khẩu: không gửi (cầu giữ cái cũ)');
  assert.equal(window.JIG.api.busy(), '');
  bam(dr.querySelector('[data-close]'));
});

test('F1 #19: hộp Import collection của prototype; bộ có sẵn, dán JSON thì nút chính thành Import, báo cáo trong hộp', async () => {
  await mo({ '/api/nhap': { ok: true, ...C0(), ten_bo: 'Shop flow', so: 6, thu_muc: 2, lay: 3, kiem: 6, bao: ['2 script line(s) were not converted.'], bo_qua: ['file field'] } });
  bam($('[data-import]')); await ngat();
  const m = modal();
  assert.match(chu(m.querySelector('.modal-head h2')), /Import collection$/);
  assert.ok(m.querySelector('.modal-head svg.brand'), 'logo Postman ở tiêu đề');
  assert.match(chu(m), /Pick a \.postman_collection\.json and its \.env\.json\./);
  assert.match(chu(m), /Built into Jig55 requests\. Portal and marketplace\.Import CFM/);
  const btns = [...m.querySelectorAll('.modal-foot .btn')];
  assert.deepStrictEqual(btns.map(chu), ['Cancel', 'Choose files…']);
  const t = m.querySelector('[data-paste]'); t.value = '{"info":{"name":"Shop flow"},"item":[]}'; t.oninput();
  assert.equal(chu(btns[1]), 'Import');
  bam(btns[1]); await ngat();
  assert.ok(modal() === m, 'hộp còn mở');
  assert.equal(goi.find((x) => x[0] === '/api/nhap')[1].env, 'SIT');
  assert.match(chu(m.querySelector('[data-st]')), /^Imported "Shop flow": 6 requests in 2 folders, 3 saved values and 6 checks from scripts\.$/);
  assert.match(chu(m.querySelector('[data-bao]')), /Skipped file field/);
  assert.equal(chu(btns[0]), 'Close');
  bam(btns[0]); await ngat();
});

test('F1 #24 việc dở: sửa request chưa lưu, request đang chạy; collection trống: câu 1.22 và nút Import…', async () => {
  await mo();
  assert.equal(window.JIG.api.busy(), '');
  const p = $('[data-path]'); p.textContent = '/x'; p.oninput();
  assert.equal(window.JIG.api.busy(), 'changes to a request in API');
  await mo({ '/api/trang': { ...C0(), req: [], bo: {} } });
  assert.equal(chu($('.ap-tree .empty')), 'No requests yet. Import a Postman collection, or write one on the right and click Save.Import…');
  assert.match(chu($('.page-head p')), /^Send requests from a Postman collection/);
});

test('F1 #23 (L2), F1 #13: workspace một Project (như prototype) thì hộp ghi không có dòng Project; thiếu base URL thì chữ Settings ở dòng resolved mở API settings', async () => {
  const G = { gopTai: async () => ({}), gopDs: () => null, gopWs: () => ({ ds: [1], dang: {} }), doiDuAn: async () => {}, daTrang: () => 'pay', daTen: () => 'Pay' };
  Object.assign(globalThis, G);
  try {
    await mo();
    await ngat();
    assert.ok(!$('[data-envbar] .ap-proj'), 'một Project: không có thanh chọn Project');
    bam($('[data-r="c1"]'));
    bam($('[data-send]')); await ngat();
    const m = modal();
    assert.equal(chu(m.querySelector('.modal-head h2')), 'Confirmation code');
    assert.ok(!m.querySelector('.ap-proj-l'), 'hộp như prototype: không có dòng Project');
    bam(m.querySelector('.modal-foot .btn')); await ngat();
  } finally {
    for (const k of Object.keys(G)) delete globalThis[k];
  }
  await mo();
  window.JIG.setEnv('UAT');
  await mo();
  assert.equal(window.JIG.env, 'UAT');
  bam($('[data-r="h1"]'));
  assert.equal(chu($('.ap-resolved')), 'No base URL for UAT. Set it in Settings.');
  const ln = $('.ap-resolved [data-open-set]');
  assert.ok(ln && !ln.className && chu(ln) === 'Settings');
  bam(ln);
  assert.equal(chu($('.drawer .drawer-head h2')), 'API settings');
  bam($('.drawer [data-close]'));
  window.JIG.setEnv('SIT');
});

test('FR-214 CSS chép prototype: tiền tố .ap-, lưới 270 px | ≤ 1280 px cửa sổ 230 px (1208 px trong iframe), chiều cao như prototype, hiệu ứng apProg, shFloatAp, pop, fade', () => {
  const proto = fs.readFileSync(path.join(PROTO, 'prototype/screens/api.css'), 'utf8');
  for (const r of ['.ap-grid{display:grid;grid-template-columns:270px minmax(0,1fr);gap:var(--s-5);', '.ap-tree{flex:1;overflow:auto;padding:0 var(--s-3) var(--s-4)}', '.ap-kids{display:grid;grid-template-rows:0fr;transition:grid-template-rows var(--d-3) var(--ease)}',
    '.ap-prog{position:absolute;left:0;right:0;bottom:-1px;height:2px;', '@keyframes apProg{from{background-position:-40% 0}to{background-position:140% 0}}', '.ap-code-b{animation:pop var(--d-3) var(--ease-spring)}',
    '@keyframes shFloatAp{50%{transform:translateY(-4px)}}', '.ap-r.on{background:var(--accent-soft);color:var(--ink);box-shadow:inset 2px 0 0 var(--accent)}']) {
    assert.ok(proto.includes(r) && CSS.includes(r), r);
  }
  assert.match(CSS, /height:max\(480px,calc\(100vh - 174px\)\)/);
  assert.match(proto, /height:max\(480px,calc\(100vh - 222px\)\)/);
  assert.match(CSS, /@media \(max-width:1208px\)\{\s*\.ap-grid\{grid-template-columns:230px minmax\(0,1fr\)\}/);
  assert.doesNotMatch(CSS, /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsl\(/, 'không mã màu thô');
});

test('P2 (kiem-ke/api.md mục B): nhãn tĩnh của prototype có nguyên văn trong mã trang (trừ chỗ có mã §9)', () => {
  const src = SRC + fs.readFileSync(path.join(G, 'ui/jig.js'), 'utf8');
  for (const s of ['Import collection', 'Filter requests', 'No request matches', 'Run folder', 'Writes data', 'Send', '⌘↵', 'Sending…', 'Writes data · asks for your code', 'Query', 'Body', 'Headers', 'Variables',
    'request has no body.', 'Secrets come from AWS for', 'never from the collection file.', 'Not set in', 'Dynamic', 'Response', 'Send the request to see the response', 'sends from anywhere in the request',
    'Pretty', 'Raw', 'Copy response', 'cURL', 'Response copied', 'cURL copied', 'Running ', 'all ', 'passed', 'stopped at the first error', 'Send a write request to', 'changes data on',
    'Type the env name to send.', 'Confirmation code', 'writes data on', 'Type your confirmation code.', 'Your code', 'Cancel', 'Choose files…', 'Pick a <code>.postman_collection.json</code> and its <code>.env.json</code>.',
    "Send requests from the ${collLabel(S.cur)} Postman collection with the env's own variables."]) assert.ok(src.includes(s), s);
  const ma = SRC.replace(/^\s*\/\/.*$/gm, '');
  for (const s of ['token expired', 'Run Sign in', 'Prototype: import is not simulated', 'X-Jig-Env', 'MOCK', 'JIG.sleep']) assert.ok(!ma.includes(s), 'phần mô phỏng (L3) hay M-P6 không có: ' + s);
});

test('AC-457 (AC-P1): response 2 MB mặc định Raw, không tô; Pretty tô đúng một lần, Headers, Pretty, Save dùng lại HTML đã tô', async () => {
  window.JIG && (window.JIG.env = 'SIT');
  // response giả ~2 MB, nhiều dấu nháy (esc thành &quot; làm chuỗi phình nếu dựng Raw bằng innerHTML)
  const rows = []; let len = 0;
  for (let i = 0; len < 2 * 1024 * 1024; i++) { const r = `{"id":${i},"name":"item ${i}","ok":true,"x":null}`; rows.push(r); len += r.length + 1; }
  const big = '[' + rows.join(',') + ']';
  const h1 = C0().req[0];
  // đếm số lần hlJson chạy: bọc thân hàm trong nguồn nạp cho test (mã thật không đổi)
  globalThis.__hlN = 0;
  const dem = (src) => { const a = 'const hlJson = (o) => '; assert.ok(src.includes(a), 'tìm thấy hlJson'); return src.replace(a, a + '(globalThis.__hlN = (globalThis.__hlN || 0) + 1) && '); };
  await mo({ '/api/doc': OK({ than: big, co: big.length }), '/api/req/luu': (d) => { const c = C0(); const r = { ...h1, ...d.req, id: 'h1' }; c.req[0] = r; return { ok: true, ...c, vua_luu: r }; } }, dem);
  // chuỗi lớn nhất gán vào innerHTML
  const ds = Object.getOwnPropertyDescriptor(Phan.prototype, 'innerHTML');
  let max = 0;
  Object.defineProperty(Phan.prototype, 'innerHTML', { configurable: true, get: ds.get, set(v) { max = Math.max(max, String(v).length); ds.set.call(this, v); } });
  try {
    bam($('[data-send]'));
    await ngat();
    const t0 = Date.now();
    assert.equal(chu($('.ap-code-b')), '200 OK');
    console.log(`# AC-457 lần vẽ đầu: chuỗi innerHTML lớn nhất ${max} ký tự, hlJson ${globalThis.__hlN} lần`);
    assert.ok(max <= 3 * 1024 * 1024, `lần vẽ đầu sinh chuỗi ${max} > 3 MB`);
    assert.equal(globalThis.__hlN, 0, 'response > 256 KB: lần vẽ đầu không tô');
    assert.ok($('[data-v="raw"]').classList.contains('on') && !$('[data-v="pretty"]').classList.contains('on'), 'mặc định Raw');
    assert.equal($('.ap-json').textContent, big, 'Raw đúng nguyên văn');
    bam($('[data-v="pretty"]'));
    assert.ok($('.ap-json .j-key'), 'Pretty có tô màu');
    bam($('[data-v="headers"]'));
    bam($('[data-v="pretty"]'));
    const p = $('[data-path]'); p.textContent = '/bff-workshop/health2'; p.oninput();
    bam($('.ap-urlbar [data-save]')); await ngat();
    assert.ok(toasts().some((t) => t === 'Saved.'), 'đã lưu');
    assert.ok($('[data-v="pretty"]').classList.contains('on') && $('.ap-json .j-key'), 'sau Save vẫn Pretty');
    console.log(`# AC-457 sau Pretty → Headers → Pretty → Save: hlJson ${globalThis.__hlN} lần (${Date.now() - t0} ms)`);
    assert.ok(globalThis.__hlN <= 1, `hlJson gọi ${globalThis.__hlN} lần`);
    // response nhỏ sau đó vẫn mặc định Pretty (không đổi lựa chọn của người dùng)
    cau['/api/doc'] = OK(); bam($('[data-send]')); await ngat();
    assert.ok($('[data-v="pretty"]').classList.contains('on') && $('.ap-json .j-key'), 'response nhỏ: Pretty tô màu');
  } finally { Object.defineProperty(Phan.prototype, 'innerHTML', ds); }
});

// ── AC-387 (FR-239, PRD bỏ phiên PROD): cổng Keycloak PROD ──
const KCP = () => {
  const C = C0(); C.goc.PROD = 'https://prod.eduai.test'; C.kc = { server: 'https://kc.test', client: 'jig', user: '{{svc.USER}}', realm: { PROD: 'prod-realm' }, co_pass: true };
  C.req.push(R({ id: 'k1', ten: 'My profile', pp: 'GET', duong: '/identity/v1/me', thu_muc: 'identity-workspace', xac_thuc: 'kc' })); return C;
};
const TU_CHOI = { nguon: 'keycloak', trang_thai: 'tu_choi', ma: '401', ly_do: 'Keycloak PROD rejected the user or password. Check the user and password in API settings.', sua: 'setup:prod:keycloak', danh_tinh: null };
const SAN_SANG = { nguon: 'keycloak', trang_thai: 'san_sang', ma: null, ly_do: '', sua: 'setup:prod:keycloak', danh_tinh: 'alice' };

test('AC-387 PROD, Keycloak PROD tu_choi: Send của request dùng Keycloak tắt, lý do bằng chữ, aria-describedby; request không đăng nhập vẫn gửi; Run collection, Run folder tắt; Check again gửi lai:true', async () => {
  if (!window.JIG) await mo();
  window.JIG.setEnv('PROD');
  try {
    await mo({ '/api/trang': KCP(), '/api/prod/kiem': (d) => (d.lai ? SAN_SANG : TU_CHOI), '/api/doc': OK() });
    assert.equal(window.JIG.env, 'PROD');
    assert.ok(goi.some((x) => x[0] === '/api/prod/kiem' && x[1].lai === false), 'mở PROD: hỏi cầu lai:false');
    bam($('[data-r="k1"]')); await ngat();
    const s = $('[data-send]');
    assert.ok(s.disabled && s.getAttribute('aria-disabled') === 'true' && s.getAttribute('aria-describedby') === 'pg-keycloak', 'Send của request Keycloak tắt, trỏ lý do');
    const note = $('#pg-keycloak');
    assert.ok(note && /rejected the user or password/.test(chu(note)) && note.classList.contains('callout'), 'lý do là chữ trong callout: ' + chu(note));
    assert.ok(note.querySelector('[data-kc-edit]') && note.querySelector('[data-kc-again]'), 'Edit login, Check again ngay trong callout');
    goi.length = 0;
    $('[data-req]').onkeydown({ metaKey: true, key: 'Enter', preventDefault() {} }); await ngat();
    assert.ok(!goi.some((x) => x[0] === '/api/doc' || x[0] === '/api/gui'), '⌘↵ không gửi khi nút tắt');
    // Run folder: thư mục có request Keycloak tắt, thư mục khác bật; Run collection (có request Keycloak) tắt kèm lý do trong mục
    const runs = [...$$('[data-run]')], idr = runs.find((b) => /identity-workspace/.test(b.getAttribute('aria-label'))), bff = runs.find((b) => /bff-workshop/.test(b.getAttribute('aria-label')));
    assert.ok(idr.disabled && idr.getAttribute('aria-describedby') === 'pg-keycloak' && !bff.disabled, 'Run folder theo request trong thư mục');
    const pop = menuMo();
    assert.ok(pop.querySelector('[data-act="run"]').disabled && /rejected the user or password/.test(chu(pop.querySelector('.pg-why'))), 'Run collection tắt, lý do bằng chữ trong mục');
    assert.ok(pop.querySelector('[data-act="flow"]').disabled, 'Run flow to here của request Keycloak tắt');
    window.JIG.closePop();
    // request không đăng nhập: Send bật, gửi được
    bam($('[data-r="h1"]')); await ngat();
    assert.ok(!$('[data-send]').disabled && !$('[data-send]').hasAttribute('aria-describedby'), 'request không đăng nhập: Send bật');
    goi.length = 0; bam($('[data-send]')); await ngat();
    assert.ok(goi.some((x) => x[0] === '/api/doc' && x[1].env === 'PROD'), 'request không đăng nhập ở PROD gửi được');
    // Check again: lai:true, cầu trả san_sang thì Send của request Keycloak bật
    bam($('[data-r="k1"]')); await ngat();
    goi.length = 0; bam($('#pg-keycloak [data-kc-again]')); await ngat();
    assert.ok(goi.some((x) => x[0] === '/api/prod/kiem' && x[1].lai === true), 'Check again gửi lai:true');
    assert.ok(!$('[data-send]').disabled && !$('#pg-keycloak'), 'san_sang: Send bật, không còn callout');
  } finally { window.JIG.setEnv('SIT'); }
});

test('AC-387 dang_kiem: Send của request Keycloak tắt, có chữ «Checking access…»; cầu trả kc tu_choi giữa luồng thì Run again tắt', async () => {
  if (!window.JIG) await mo();
  window.JIG.setEnv('PROD');
  try {
    await mo({ '/api/trang': KCP(), '/api/prod/kiem': () => new Promise(() => {}) });
    bam($('[data-r="k1"]')); await ngat();
    assert.ok($('[data-send]').disabled && /Checking access…/.test(chu($('#pg-keycloak'))), chu($('#pg-keycloak')));
    bam($('[data-r="h1"]')); await ngat();
    assert.ok(!$('[data-send]').disabled, 'request không đăng nhập không chờ Keycloak');
    // san_sang, chạy thư mục có request Keycloak; cầu báo Keycloak từ chối (k.kc) thì nút tắt ngay
    const buoc = [{ id: 'k1', ten: 'My profile', pp: 'GET', loi: TU_CHOI.ly_do, kiem_kq: [], da_lay: [], than: '', them: [] }];
    await mo({ '/api/trang': KCP(), '/api/prod/kiem': SAN_SANG, '/api/luong/doc': { ok: true, dat: false, buoc, tong: 2, ids: ['d1', 'k1'], them: {}, bien_chay: [], kc: TU_CHOI } });
    const idr = [...$$('[data-run]')].find((b) => /identity-workspace/.test(b.getAttribute('aria-label')));
    assert.ok(!idr.disabled, 'san_sang: Run folder bật');
    bam(idr); await ngat();
    const again = $('[data-again]');
    assert.ok(again && again.disabled && again.getAttribute('aria-describedby') === 'pg-keycloak', 'Run again tắt theo kc cầu trả');
    assert.ok(/rejected the user or password/.test(chu($('#pg-keycloak'))));
  } finally { window.JIG.setEnv('SIT'); }
});

test('AC-387 #api/keycloak (Setup › Edit login): ngăn kéo mở, cuộn tới Keycloak, focus Realm PROD; Server rỗng thì focus Server; không đổi env', async () => {
  window.location.hash = '#api/keycloak';
  try {
    await mo({ '/api/trang': KCP() });
    const dr = $('.drawer');
    assert.ok(dr && chu(dr.querySelector('.drawer-head h2')) === 'API settings', 'ngăn kéo mở');
    assert.equal(dr.querySelector('[data-kc-sec]').cuon, 1, 'scrollIntoView trên mục Keycloak');
    assert.equal(doc.activeElement, dr.querySelector('[data-realm="PROD"]'), 'focus Realm PROD');
    assert.equal(window.JIG.env, 'SIT', 'không đổi env');
    bam(dr.querySelector('[data-close]'));
    window.location.hash = '#api/keycloak';
    const C = KCP(); C.kc.server = '';
    await mo({ '/api/trang': C });
    assert.equal(doc.activeElement, $('.drawer [data-kc="server"]'), 'Server rỗng: focus Server');
    bam($('.drawer [data-close]'));
  } finally { window.location.hash = '#api'; }
});

// ── AC-388 (FR-239, PRD bỏ phiên PROD): ghi ở PROD gõ PROD kèm mã (mã nhớ, Touch ID thay gõ mã); luồng PROD liệt kê đủ bước, xác nhận một lần ──
const PRODC = () => { const C = C0(); C.goc.PROD = 'https://prod.eduai.test'; return C; };
const goVao = (el, v) => { el.value = v; const e = suKien('input', { target: el }); for (let p = el; p; p = p.parentNode) p.dispatchEvent(e); };
const KE5 = [{ id: 's0', ten: 'Sign in', pp: 'POST', mau: '/auth/login', kc: false, ghi: true, them: true },
  { id: 'h1', ten: 'Health', pp: 'GET', mau: '/bff-workshop/health', kc: false, ghi: false, them: false },
  { id: 'c1', ten: 'Create session', pp: 'POST', mau: '/bff-workshop/v1/sessions', kc: false, ghi: true, them: false },
  { id: 'q1', ten: 'Who am I', pp: 'POST', mau: '/bff-portal/graphql', kc: false, ghi: false, them: false },
  { id: 'd1', ten: 'Remove member', pp: 'DELETE', mau: '/identity/v1/members/{{memberId}}', kc: false, ghi: true, them: false }];
const RUN_OK = { ok: true, dat: true, buoc: [], tong: 5, ids: KE5.map((b) => b.id), them: {}, bien_chay: [] };

test('AC-388 PROD: hộp ghi có ô PROD, ô mã, callout PRODUCTION; gửi xac_nhan PROD kèm ma_xn; cầu nhớ mã thì ô mã không bắt buộc; Touch ID khi app có; badge PROD', async () => {
  if (!window.JIG) await mo();
  window.JIG.setEnv('PROD');
  try {
    await mo({ '/api/trang': PRODC(), '/api/gui': OK({ ma_http: 201, ghi: true }) });
    assert.equal(window.JIG.env, 'PROD');
    bam($('[data-r="c1"]')); await ngat();
    assert.equal(chu($('.ap-resolved .badge.warn')), 'Writes data · asks you to type PROD and your code');
    bam($('[data-send]')); await ngat(10);
    let m = modal();
    assert.equal(chu(m.querySelector('.modal-head h2')), 'Send a write request to PROD?');
    assert.ok(m.querySelector('[data-e]') && m.querySelector('[data-c]'), 'ô gõ PROD và ô mã');
    assert.match(chu(m.querySelector('.jk-prod')), /PRODUCTION · API PROD/);
    assert.ok(!m.querySelector('[data-tid]'), 'không có app: không có Touch ID');
    const b = [...m.querySelectorAll('.modal-foot .btn')].pop();
    goVao(m.querySelector('[data-e]'), 'PROD');
    assert.ok(b.disabled, 'gõ PROD mà chưa có mã (cầu không nhớ): Send khoá');
    goVao(m.querySelector('[data-c]'), 'ma-12345');
    assert.ok(!b.disabled);
    bam(b); await ngat();
    let g = goi.find((x) => x[0] === '/api/gui');
    assert.ok(g && g[1].xac_nhan === 'PROD' && g[1].ma_xn === 'ma-12345' && g[1].env === 'PROD', JSON.stringify(g));
    // cầu đang nhớ mã: ô mã không bắt buộc, chỉ gõ PROD
    cau['/ma/nho'] = { nho: true, luc: '13:00' }; goi.length = 0;
    bam($('[data-send]')); await ngat(10);
    m = modal();
    const b2 = [...m.querySelectorAll('.modal-foot .btn')].pop();
    assert.ok(m.querySelector('[data-e]') && b2.disabled, 'vẫn phải gõ PROD');
    goVao(m.querySelector('[data-e]'), 'PROD');
    assert.ok(!b2.disabled, 'mã nhớ thay việc gõ mã');
    bam(b2); await ngat();
    g = goi.find((x) => x[0] === '/api/gui');
    assert.ok(g && g[1].xac_nhan === 'PROD' && g[1].ma_xn === '', JSON.stringify(g));
    cau['/ma/nho'] = { nho: false };
    // app có Touch ID: nút dưới ô mã; qua thì chỉ cần gõ PROD
    window.touchIdGia = { postMessage: async (q) => (q.hoi === 'co' ? { co: true } : { ok: true, luc: '13:00' }) };
    try {
      bam($('[data-send]')); await ngat(10);
      m = modal();
      const t = m.querySelector('[data-tid]'), b3 = [...m.querySelectorAll('.modal-foot .btn')].pop();
      assert.ok(t, 'có Use Touch ID');
      bam(t); await ngat();
      goVao(m.querySelector('[data-e]'), 'PROD');
      assert.ok(!b3.disabled, 'Touch ID vừa qua: không bắt gõ mã');
      bam(m.querySelector('.modal-foot .btn')); await ngat();
    } finally { delete window.touchIdGia; }
  } finally { window.JIG.setEnv('SIT'); }
});

test('AC-388 luồng PROD: hộp liệt kê đủ 5 bước (kể cả bước added by Jig), nút Run 5 steps, chỉ một hộp, gửi ke_ma; danh sách đổi thì mở lại một lần; luồng toàn GET vẫn hỏi', async () => {
  if (!window.JIG) await mo();
  window.JIG.setEnv('PROD');
  try {
    let hop = 0;
    const doc5 = { loi: 'This flow has 3 write requests. Confirm once to run it on PROD.', can_xn: true, ghi: 3, ids: KE5.map((b) => b.id), them: { s0: ['token'] }, buoc_ke: KE5, ke_ma: 'm1' };
    await mo({ '/api/trang': PRODC(), '/api/luong/doc': doc5, '/api/luong': RUN_OK });
    const od = window.JIG.modal; window.JIG.modal = (o) => { hop++; return od.call(window.JIG, o); };
    try {
      bam($('[data-run]')); await ngat(10);
      let m = modal();
      assert.equal(chu(m.querySelector('.modal-head h2')), 'Run a flow on PROD?');
      const li = [...m.querySelectorAll('.ap-flow-ke li')];
      assert.equal(li.length, 5, 'đủ 5 bước');
      assert.match(chu(li[0]), /Sign in.*added by Jig/);
      assert.match(chu(li[4]), /DELETE.*\{\{memberId\}\}/);
      const b = [...m.querySelectorAll('.modal-foot .btn')].pop();
      assert.equal(chu(b), 'Run 5 steps');
      goVao(m.querySelector('[data-e]'), 'PROD'); goVao(m.querySelector('[data-c]'), 'ma-12345');
      bam(b); await ngat(10);
      const runs = goi.filter((x) => x[0] === '/api/luong');
      assert.equal(runs.length, 1);
      assert.ok(runs[0][1].ke_ma === 'm1' && runs[0][1].xac_nhan === 'PROD' && runs[0][1].ma_xn === 'ma-12345', JSON.stringify(runs[0][1]));
      assert.equal(hop, 1, 'chỉ một hộp cho cả luồng');
      assert.ok(!modal());
      // danh sách đổi giữa lúc xem và lúc chạy: cầu trả buoc_ke mới, trang mở lại hộp một lần với danh sách mới, gửi ke_ma mới
      let lan = 0; hop = 0;
      cau['/api/luong'] = () => (lan++ ? RUN_OK : { loi: 'The flow changed. Confirm again.', can_xn: true, ghi: 3, buoc_ke: KE5.slice(1), ke_ma: 'm2' });
      goi.length = 0;
      bam($('[data-run]')); await ngat(10);
      m = modal();
      goVao(m.querySelector('[data-e]'), 'PROD'); goVao(m.querySelector('[data-c]'), 'ma-12345');
      bam([...m.querySelectorAll('.modal-foot .btn')].pop()); await ngat(10);
      m = modal();
      assert.ok(m && m.querySelectorAll('.ap-flow-ke li').length === 4, 'mở lại với danh sách mới');
      goVao(m.querySelector('[data-e]'), 'PROD'); goVao(m.querySelector('[data-c]'), 'ma-12345');
      bam([...m.querySelectorAll('.modal-foot .btn')].pop()); await ngat(10);
      assert.deepStrictEqual(goi.filter((x) => x[0] === '/api/luong').map((x) => x[1].ke_ma), ['m1', 'm2']);
      assert.equal(hop, 2);
      // luồng toàn GET ở PROD: cầu báo can_xn, ghi 0: vẫn có hộp, không có «(0 write requests)»
      cau['/api/luong/doc'] = { loi: 'This flow has 1 request. Confirm once to run it on PROD.', can_xn: true, ghi: 0, ids: ['h1'], them: {}, buoc_ke: [KE5[1]], ke_ma: 'g1' };
      cau['/api/luong'] = RUN_OK; goi.length = 0; hop = 0;
      bam($('[data-r="h1"]')); bam(mucMenu('flow')); await ngat(10);
      m = modal();
      assert.ok(m && m.querySelectorAll('.ap-flow-ke li').length === 1 && !/write request/.test(chu(m)), 'luồng toàn GET ở PROD vẫn hỏi');
      assert.equal(chu([...m.querySelectorAll('.modal-foot .btn')].pop()), 'Run 1 step');
      bam(m.querySelector('.modal-foot .btn')); await ngat();
      assert.ok(!goi.some((x) => x[0] === '/api/luong'), 'Cancel: không chạy');
    } finally { window.JIG.modal = od; }
  } finally { window.JIG.setEnv('SIT'); }
});

// ── AC-415 (D-80, FR-243): màn API luôn có PROD, không theo cờ PROD của Project (JIG_ENVS chỉ có env thấp) ──
const LOW = ['SIT', 'UAT', 'PREPROD'];
const KC_KD = { nguon: 'keycloak', trang_thai: 'khong_dung', ma: null, ly_do: 'No Keycloak PROD settings in API.', sua: 'setup:prod:keycloak', danh_tinh: null };
async function moLow(envNho, them = {}, jigEnvs = LOW) {
  const cu = window.JIG_ENVS;
  window.JIG_ENVS = jigEnvs.slice();
  window.JIG_CU = { envNho: () => envNho };
  return { cu, k: await mo({ '/api/prod': KC_KD, '/api/prod/kiem': KC_KD, ...them }) };
}
const xongLow = (cu) => { window.JIG_ENVS = cu; delete window.JIG_CU; window.JIG.setEnv('SIT'); };

test('AC-415 JIG_ENVS không có PROD: thanh env có PROD ở cuối; ngăn kéo có Base URL, Variables, Realm PROD; hộp Import có đích PROD', async () => {
  if (!window.JIG) await mo();
  window.JIG.env = 'SIT';
  const { cu } = await moLow('SIT', { '/api/trang': { ...C0(), envs: [...LOW, 'PROD'] } });
  try {
    assert.deepStrictEqual([...$$('#env-chung button')].map(chu), ['SIT', 'UAT', 'PREPROD', 'PROD']);
    chonMenu('settings');
    const dr = $('.drawer');
    assert.ok(dr.querySelector('[data-goc="PROD"]') && dr.querySelector('[data-bien="PROD"]') && dr.querySelector('[data-realm="PROD"]'), 'ô PROD trong ngăn kéo');
    bam(dr.querySelector('[data-close]')); await ngat();
    bam($('[data-import]')); await ngat();
    const m = modal();
    assert.deepStrictEqual([...m.querySelectorAll('#ap-imp-env option')].map(chu), ['SIT', 'UAT', 'PREPROD', 'PROD'], 'Q-415-3: Import env cho chọn PROD');
    bam(m.querySelector('.modal-foot .btn')); await ngat();
  } finally { xongLow(cu); }
});

test('AC-415 cầu chưa trả envs (trang dùng env của khung): ngăn kéo vẫn có Base URL, Realm PROD, đúng một lần', async () => {
  if (!window.JIG) await mo();
  window.JIG.env = 'SIT';
  const { cu } = await moLow('SIT', { '/api/trang': { ...C0(), envs: [] } });
  try {
    chonMenu('settings');
    const dr = $('.drawer');
    assert.equal(dr.querySelectorAll('[data-goc="PROD"]').length, 1, 'Base URL PROD');
    assert.ok(dr.querySelector('[data-realm="PROD"]'), 'Realm PROD');
    bam(dr.querySelector('[data-close]')); await ngat();
  } finally { xongLow(cu); }
});

test('AC-415 Project cũ còn PROD trong JIG_ENVS và envs của cầu: PROD đúng một lần, ở cuối', async () => {
  if (!window.JIG) await mo();
  window.JIG.env = 'SIT';
  const { cu } = await moLow('SIT', { '/api/trang': { ...C0(), envs: ['SIT', 'PROD', 'UAT'] } }, ['SIT', 'PROD', 'UAT']);
  try {
    assert.deepStrictEqual([...$$('#env-chung button')].map(chu), ['SIT', 'UAT', 'PROD']);
  } finally { xongLow(cu); }
});

test('AC-415 mở app mới (sessionStorage trống, env nhớ lâu dài không phải PROD): API không mở ở PROD', async () => {
  if (!window.JIG) await mo();
  for (const nho of [null, 'UAT']) {
    window.JIG.env = '';
    const { cu } = await moLow(nho);
    try {
      assert.notEqual(window.JIG.env, 'PROD', 'env nhớ ' + nho);
      assert.equal(window.JIG.env, nho || 'SIT');
      assert.equal($('#env-chung [aria-selected="true"]').getAttribute('data-env'), nho || 'SIT');
    } finally { xongLow(cu); }
  }
});

test('AC-415 đã chọn PROD trong cửa sổ (Q-415-2), Project không cờ PROD: mở API vẫn ở PROD, không toast «No PROD here»', async () => {
  if (!window.JIG) await mo();
  window.JIG.env = 'SIT';
  const { cu } = await moLow('PROD');
  try {
    const n0 = toasts().length;
    window.khiMo(); window.nhanEnv('PROD'); await ngat();
    assert.equal(window.JIG.env, 'PROD');
    assert.equal($('#env-chung [aria-selected="true"]').getAttribute('data-env'), 'PROD');
    assert.ok(!toasts().slice(n0).some((t) => /No PROD here/.test(t)), 'không báo No PROD here');
  } finally { xongLow(cu); }
});

test('F-AP1, F-AP2 (PRD theme Frost 2026-12-14, tĩnh): Frost chỉ THÊM luật dưới html[data-theme="frost"]; rê tên collection gạch chân; apProg có quầng; luật prototype giữ nguyên', () => {
  const i = CSS.indexOf('/* ── Theme Frost');
  assert.ok(i > 0, 'có khối Frost ở cuối api.css');
  const fr = CSS.slice(i).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const l of fr.split('}').map((x) => x.trim()).filter(Boolean)) assert.match(l, /^html\[data-theme="frost"\] /, 'mọi luật Frost mang html[data-theme="frost"]: ' + l.slice(0, 60));
  assert.match(fr, /html\[data-theme="frost"\] \.ap-coll-h>button:hover b,html\[data-theme="frost"\] \.ap-coll-h>button\[data-pop\] b\{text-decoration:underline;/, 'F-AP2: rê/menu mở có gạch chân (Frost --accent-ink gần --ink)');
  assert.match(fr, /html\[data-theme="frost"\] \.ap-prog\{filter:drop-shadow\(0 0 3px var\(--accent\)\)\}/, 'F-AP1: vệt apProg có quầng');
  assert.doesNotMatch(fr, /@keyframes|animation/, 'không định nghĩa lại keyframe');
  assert.ok(CSS.slice(0, i).includes('.ap-prog{position:absolute;left:0;right:0;bottom:-1px;height:2px;background:linear-gradient(90deg,transparent,var(--accent),var(--accent-2),transparent);background-size:40% 100%;background-repeat:no-repeat;animation:apProg .9s linear infinite}'), 'luật gốc .ap-prog không đổi');
  assert.ok(CSS.slice(0, i).includes('.ap-coll-h>button:hover b,.ap-coll-h>button[data-pop] b{color:var(--accent-ink)}'), 'luật gốc rê collection không đổi');
});

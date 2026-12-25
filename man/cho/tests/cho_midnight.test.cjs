// AC-267, AC-268, AC-269, AC-270, AC-271 (FR-174 đến FR-178): trang Waiting Midnight (man/cho/trang/cho.js) trên DOM giả (tests/dom_gia.cjs),
// cầu giả (fetch), shell giả (railCho, veProd, hash), đồng hồ giả (node:test mock timers). Không trình duyệt, không cầu thật.
// cho.js là ES module import '/ui/jig.js': mỗi ca chép cho.js ra tệp tạm trỏ import về ui/jig.js thật (một bản jig.js cho cả tệp), nên mỗi ca có trạng thái trang mới.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { taoDom, suKien, Phan } = require('../../../tests/dom_gia.cjs');

const G = path.join(__dirname, '..', '..', '..');
const SRC = fs.readFileSync(path.join(G, 'man/cho/trang/cho.js'), 'utf8');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-cho-test-'));
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));
// Layout giả: phần tử luôn «hiện» (poller không đọc khi host ẩn); insertAdjacentHTML như trình duyệt
Phan.prototype.getClientRects = function () { return [1]; };
Phan.prototype.insertAdjacentHTML = function (_pos, h) { const t = new Phan('div', this.ownerDocument); t.innerHTML = h; [...t.children].forEach((c) => this.append(c)); };

const NOW = Date.parse('2026-11-30T03:00:00Z');
const STAGES = ['Checkout', 'Build', 'Unit Test', 'SonarQube', 'Security Scans', 'Docker Push'].map((n) => ({ ten: n, tt: 'done' })).concat([{ ten: 'Approval', tt: 'wait' }]);
const B = (repo, so, env, o = {}) => ({ url: `https://jk/job/${env}/job/${repo}/${so}/`, id: 'in' + so, env, repo, so, ai: 'Thu Tran', ai_id: 'thutt', cua_toi: false, luc: NOW - 90 * 6e4,
  cho_tu: NOW - 30 * 6e4, tag: 'v1.2.' + so, rc_tag: 'v1.2.' + so, image_tag: '', stage: STAGES, so_input: 1, co_tham_so: false, duoc: true, du_an: 'cfm', ten: 'ClassForMe', ...o });
const MR = (iid, o = {}) => ({ pid: 7, iid, repo: 'cfm-api', tieu_de: 'feat ' + iid, url: '', sha: 's' + iid, nguon: 'f/' + iid, dich: 'main', tac_gia: 'Cong Nguyen',
  luc: new Date(NOW - 30 * 6e4).toISOString(), nhap: false, xung_dot: false, pipeline: 'success', nguoi_duyet: ['Thu Tran'], can: 2, da_duyet: false, duoc: true, gop: 'not_approved',
  quyen_gop: true, du_an: 'cfm', ten: 'ClassForMe', ...o });
const DOC = (o = {}) => ({ ws: { ma: 'w1', ten: 'CFM' }, du_an: [{ ma: 'cfm', ten: 'ClassForMe' }], dang: 'cfm', envs: ['PT', 'UAT', 'PREPROD'], chua_dat: [],
  build: [B('cfm-api', 101, 'UAT'), B('cfm-web', 102, 'UAT', { cho_tu: NOW - 90 * 6e4 }), B('cfm-admin', 201, 'PREPROD')], mr: [MR(1), MR(2, { pipeline: 'failed', luc: new Date(NOW - 200 * 6e4).toISOString() })],
  mr_da: [], nhom: ['classforme'], loi: [], mot_phan: [], dem: 5, luc: '10:00', ngoai: { ds: [], dem: 0, loi: [], dang_doc: [] }, ...o });

// window giả dùng chung (jig.js giữ window lúc nạp); document, kho, shell đổi theo từng ca
const nghe = {};
const kho = {};
const phienKho = {}; // sessionStorage giả (của riêng cửa sổ, AC-414)
const S = {};
globalThis.window = {
  document: null, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: () => true, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } }, console: { error() {} },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } },
  sessionStorage: { getItem: (k) => phienKho[k] ?? null, setItem: (k, v) => { phienKho[k] = String(v); }, removeItem: (k) => { delete phienKho[k]; } }, location: { hash: '' }, navigator: {}, innerWidth: 1440, innerHeight: 900,
  requestAnimationFrame: (f) => f(), open: (u) => S.opened.push(u), fetch: async (u, o = {}) => { const r = S.route(u, o); S.calls.push({ u, o, body: o.body ? JSON.parse(o.body) : null }); return { json: async () => r }; },
};
let M;
let n = 0;
test.before(async () => { M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href); });
const ngat = async (k = 4) => { for (let i = 0; i < k; i++) { await new Promise((r) => setImmediate(r)); } };

/** Mở trang Waiting. theme: data-theme của <html> (Frost). dap: { '/cho/doc': obj|fn, … }; hash của shell; kho (localStorage) và phien (sessionStorage, cửa sổ mới = {}) trước. */
async function mo(t, { dap = {}, hash = '#cho', store = {}, phien = {}, tick = true, phu = false, theme = '' } = {}) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: NOW });
  Object.keys(kho).forEach((k) => delete kho[k]); Object.assign(kho, store);
  const ph = { ...phien }; Object.keys(phienKho).forEach((k) => delete phienKho[k]); Object.assign(phienKho, ph);
  const doc = taoDom({ tuTao: false }); doc.readyState = 'complete'; doc.hidden = false;
  if (theme) doc.documentElement.dataset.theme = theme; // brandTheo, stepper đọc data-theme lúc vẽ
  const view = doc.createElement('main'); view.className = 'view'; view.id = 'view'; doc.body.append(view);
  window.document = doc;
  Object.assign(S, { calls: [], opened: [], rail: [], dock: [], prod: 0, doc, dap: { '/ma/nho': { nho: false }, ...dap } });
  globalThis.soDock = (x) => S.dock.push(x); // ui/chung.js: số trên Dock của app Mac
  S.route = (u, o) => { const k = Object.keys(S.dap).find((x) => u.split('?')[0] === x); const v = k ? S.dap[k] : { loi: 'no route ' + u }; return typeof v === 'function' ? v(u, o) : JSON.parse(JSON.stringify(v)); };
  const shellLoc = { hash };
  window.top = { location: shellLoc, history: { replaceState: (a, b, h) => { shellLoc.hash = h; } }, railCho: (x) => S.rail.push(x), veProd: () => { S.prod++; S.frame = window.envDang ? window.envDang() : ''; }, // như veProd thật của shell.html: đọc envDang của khung (JIG.frameEnv)
    jigWs: () => ({ ma: 'w1', ten: 'CFM', du_an: ['cfm'] }), jigNen() {}, jigCuaPhu: phu };
  S.shell = window.top;
  const f = path.join(TMP, `cho-${++n}.mjs`);
  fs.writeFileSync(f, SRC.replace("from '/ui/jig.js'", `from '${pathToFileURL(path.join(G, 'ui/jig.js')).href}'`));
  await import(pathToFileURL(f).href);
  await ngat();
  if (tick) { t.mock.timers.tick(420); await ngat(); }
  return { doc, $: (q) => doc.querySelector(q), $$: (q) => doc.querySelectorAll(q), txt: (q) => (doc.querySelector(q) || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim() };
}
// Bấm có nổi bọt (dom_gia không nổi bọt): backdrop của hộp, seg, ô tích nghe ở cha
const bam = (el) => { const e = suKien('click', { target: el }); for (let p = el; p && !e.dung; p = p.parentNode) { (p.nghe.click || []).forEach((f) => f(e)); if (p !== el && p.onclick) p.onclick(e); else if (p === el && p.onclick) p.onclick(e); } };
const go = (el, v) => { el.value = v; const e = suKien('input', { target: el }); for (let p = el; p; p = p.parentNode) (p.nghe.input || []).forEach((f) => f(e)); };
const tich = (el, on) => { el.checked = on; el.onchange && el.onchange(suKien('change', { target: el })); };
const toasts = (s) => s.$$('.toast').map((x) => x.textContent.replace(/\s+/g, ' ').trim());
const posts = (p) => S.calls.filter((c) => c.u.split('?')[0] === p);
// Hàng MR tìm theo tên người dùng thấy, không theo khoá trong mã. vd hangMr(s, 'cfm-api !1') → hàng của MR đó; không có → undefined
const tenMr = (r) => r.querySelector('.ch-iid').textContent.trim();
const hangMr = (s, ten) => s.$$('label.ch-grow').find((r) => tenMr(r) === ten);
const nutMr = (s, ten, act) => hangMr(s, ten).querySelector(`[data-act=${act}]`);

test('FR-174 (AC-267) hai tab GitLab, Jenkins theo thứ tự, logo 16 px và ô số; mặc định Jenkins; số rail = MR + build chờ; page-head và skeleton', async (t) => {
  let tra = null;
  const s = await mo(t, { tick: false, dap: { '/cho/doc': () => tra } });
  assert.equal(s.$$('.ch .card .row').length, 4, 'chưa có dữ liệu: skeleton 4 hàng'); assert.equal(s.$$('.ch .skel').length, 24);
  t.mock.timers.tick(420); await ngat();
  assert.equal(s.txt('.ch .callout.err'), 'Jig cannot be reached.', 'lần đọc đầu lỗi: thẻ lỗi thay skeleton (L2)');
  tra = DOC(); window.JIG.cho.refresh(); await ngat(); await ngat();
  assert.equal(s.txt('.page-head h1'), 'Waiting on me');
  assert.equal(s.txt('.page-head p'), 'Approvals in CFM that need you — act right here.');
  assert.ok(s.$('.page-head .brand-badge svg.ico'), 'huy hiệu hourglass');
  const tabs = s.$$('.tabs button');
  assert.deepEqual(tabs.map((b) => b.dataset.id ?? b.getAttribute('data-id')), ['gitlab', 'jenkins']);
  assert.ok(tabs[0].querySelector('svg.brand') && tabs[1].querySelector('.brand-disc'), 'logo GitLab, đĩa Jenkins');
  assert.equal(s.$('.tabs [aria-selected=true]').getAttribute('data-id'), 'jenkins');
  assert.equal(s.txt('[data-n=gitlab]'), '2'); assert.equal(s.txt('[data-n=jenkins]'), '3');
  assert.equal(S.rail.at(-1), '5', 'rail = 2 MR + 3 build');
  assert.equal(S.dock.at(-1), '5', 'số trên Dock như rail (FR-50, FR-137)');
  assert.equal(S.shell.location.hash, '#cho/jenkins');
});

test('FR-174 (AC-267) hash thắng store; nguồn lỗi thì số rail «?» và dòng lỗi kèm lần đọc được; 0 thì ô số xám', async (t) => {
  const loi = [{ du_an: 'cfm', ten: 'ClassForMe', nguon: 'GitLab', kieu: 'het_han', loi: 'The GitLab token is missing, expired or rejected. Open Setup.', doc_luc: '09:58' }];
  const s = await mo(t, { hash: '#cho/gitlab', store: { 'jig-m-cho-tab': '"jenkins"' }, dap: { '/cho/doc': DOC({ mr: [], loi, dem: '?' }) } });
  assert.equal(s.$('.tabs [aria-selected=true]').getAttribute('data-id'), 'gitlab');
  assert.equal(S.rail.at(-1), '?');
  assert.match(s.txt('.ch-loi .callout.err'), /GitLab token is missing.*Last read at 09:58\./);
  bam(s.$('.ch-loi [data-setup]')); assert.equal(S.shell.location.hash, '#setup/connections', 'token hỏng: về Setup › Connections');
  assert.ok(s.$('[data-n=gitlab]').classList.contains('zero'));
  assert.equal(s.txt('.ch-empty b'), 'Nothing waiting on you in GitLab');
  assert.equal(s.txt('.ch-empty span'), 'No open merge request you can merge.');
  assert.equal(s.txt('.ch-empty a'), 'Open GitLab');
});

test('AC-459, AC-685 màn ẩn mà cửa sổ còn hiện: đọc nền mỗi 45 s bằng /cho/doc?nen=1 (không kéo Project ngoài workspace)', async (t) => {
  await mo(t, { dap: { '/cho/doc': DOC() } });
  const rects = Phan.prototype.getClientRects;
  Phan.prototype.getClientRects = function () { return []; };
  try {
    S.calls.length = 0;
    for (let i = 0; i < 10; i++) { t.mock.timers.tick(45_000); await ngat(); }
    const doc = S.calls.filter((c) => c.u.split('?')[0] === '/cho/doc').map((c) => c.u);
    assert.deepEqual(doc, Array(10).fill('/cho/doc?nen=1'), 'đúng 10 lượt ?nen=1 trong 10 × 45 s');
  } finally { Phan.prototype.getClientRects = rects; }
});

test('AC-685 (D-F2) chu kỳ 45 s: màn mở đúng 1 GET /cho/doc ở 45 s, không trước; màn ẩn 10 × 45 s đúng 10 GET ?nen=1; cửa sổ ẩn hay hộp mở thì không GET; chữ «every 45 s»', async (t) => {
  const s = await mo(t, { dap: { '/cho/doc': DOC() } });
  const doc = () => posts('/cho/doc').map((c) => c.u);
  assert.equal(s.$('.jk-live').getAttribute('data-tip'), 'Jig reads builds awaiting approval every 45 s');
  bam(s.$('.ch-envseg [data-env=PT]'));
  assert.match(s.txt('.ch-jempty'), /Jig checks again every 45 s\./);
  // Màn mở: 44 s chưa đọc, tới 45 s đúng một GET thường (không ?nen=1)
  let n0 = doc().length;
  t.mock.timers.tick(44000); await ngat(); assert.deepEqual(doc().slice(n0), [], 'màn mở: không GET trước 45 s');
  t.mock.timers.tick(1000); await ngat(); await ngat(); assert.deepEqual(doc().slice(n0), ['/cho/doc'], 'màn mở: đúng 1 GET ở 45 s');
  // Hộp mở: quá nhiều chu kỳ vẫn không GET
  s.doc.body.append(Object.assign(s.doc.createElement('div'), { className: 'backdrop' }));
  n0 = doc().length; t.mock.timers.tick(3 * 45000); await ngat(); assert.deepEqual(doc().slice(n0), [], 'hộp mở: không GET');
  s.$('.backdrop').remove();
  // Cửa sổ ẩn: cả màn mở lẫn màn ẩn đều không GET
  s.doc.hidden = true;
  n0 = doc().length; t.mock.timers.tick(3 * 45000); await ngat(); assert.deepEqual(doc().slice(n0), [], 'cửa sổ ẩn (màn mở): không GET');
  const rects = Phan.prototype.getClientRects;
  Phan.prototype.getClientRects = function () { return []; };
  try {
    n0 = doc().length; t.mock.timers.tick(3 * 45000); await ngat(); assert.deepEqual(doc().slice(n0), [], 'cửa sổ ẩn (màn ẩn): không GET');
    // Màn ẩn, cửa sổ hiện: 10 × 45 s đúng 10 GET ?nen=1
    s.doc.hidden = false; n0 = doc().length;
    for (let i = 0; i < 10; i++) { t.mock.timers.tick(45000); await ngat(); }
    assert.deepEqual(doc().slice(n0), Array(10).fill('/cho/doc?nen=1'), 'màn ẩn: 10 × 45 s đúng 10 GET ?nen=1');
  } finally { Phan.prototype.getClientRects = rects; }
});

test('FR-175 (AC-268) thanh env Approval environment chỉ env có Approval của workspace, chấm màu, số; câu Only …; chip 45 s; env đầu có build; rỗng có nút nhảy env', async (t) => {
  const s = await mo(t, { dap: { '/cho/doc': DOC() } });
  const seg = s.$('.ch-envseg');
  assert.equal(seg.getAttribute('aria-label'), 'Approval environment');
  assert.deepEqual(seg.querySelectorAll('button').map((b) => b.textContent), ['PT0', 'UAT2', 'PREPROD1']);
  assert.ok(seg.querySelectorAll('.env-dot').length === 3 && !s.$('[data-env=SIT]'), 'không có SIT');
  assert.equal(s.txt('.ch-jtop .ch-hint'), 'Only PT, UAT, PREPROD have an Approval step');
  assert.equal(s.$('.jk-live').getAttribute('data-tip'), 'Jig reads builds awaiting approval every 45 s');
  assert.equal(s.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'UAT', 'PT rỗng: env đầu có build');
  bam(s.$('.ch-envseg [data-env=PT]'));
  assert.equal(s.txt('.ch-jempty b'), 'No builds waiting for approval on PT');
  assert.match(s.txt('.ch-jempty'), /Builds paused at Approval on PT show up here\. Jig checks again every 45 s\./);
  assert.deepEqual(s.$$('[data-goenv]').map((b) => b.textContent.trim()), ['2 waiting on UAT', '1 waiting on PREPROD']);
  assert.equal(kho['jig-m-cho-env-w1'], '"PT"', 'nhớ env theo workspace');
  bam(s.$('[data-goenv=PREPROD]'));
  assert.equal(s.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'PREPROD');
  assert.equal(S.frame, 'PREPROD', 'shell hỏi env của Waiting để viền PROD');
});

test('FR-175 (AC-268) Jenkins PROD chưa đặt địa chỉ: Not set ở env đó; tab GitLab không có env cho viền PROD (M-W5)', async (t) => {
  const s = await mo(t, { dap: { '/cho/doc': DOC({ envs: ['UAT', 'PREPROD'], chua_dat: ['PREPROD'], build: [B('cfm-api', 101, 'UAT')] }) } });
  bam(s.$('.ch-envseg [data-env=PREPROD]'));
  assert.match(s.txt('.ch-loi'), /Jenkins PROD: Not set\. Add its address in Setup › General\./);
  bam(s.$('.ch-loi [data-setup]')); assert.equal(S.shell.location.hash, '#setup/general', 'Not set: về Setup › General (FR-172)');
  bam(s.$('.tabs [data-id=gitlab]'));
  assert.equal(window.JIG.cho.envDang(), '');
  assert.equal(S.frame, '', 'shell không viền khi tab GitLab (M-W5)');
});

test('FR-176 (AC-269) hàng build như prototype; build mới tích sẵn; Approve theo lô qua hộp: mã, POST /cho/duyet/nhieu đúng Project; hàng rời, số giảm, toast', async (t) => {
  const s = await mo(t, { dap: { '/cho/doc': DOC(), '/cho/duyet/nhieu': (u, o) => ({ kq: JSON.parse(o.body).muc.map((x) => ({ ...x, ten: 'x', ok: true })) }) } });
  assert.equal(s.$$('.ch-env .ch-jrow').length, 2);
  const r = s.$$('.ch-jrow')[0];
  assert.equal(r.querySelector('.ch-title').textContent, 'cfm-web', 'chờ lâu nhất trên cùng');
  assert.equal(r.querySelector('.ch-pnote').textContent, 'Paused at Approval · next: Helm Deploy');
  assert.equal(r.querySelector('.ch-age').textContent, '2 h ago'); assert.ok(r.querySelector('.ch-age').classList.contains('warn'), '≥ 60 phút: vàng');
  assert.ok(!s.$$('.ch-jrow')[1].querySelector('.ch-age').classList.contains('warn'));
  assert.equal(r.querySelectorAll('.jk-step').length, 7); assert.equal(r.querySelector('.jk-step.s-wait').getAttribute('data-tip'), 'Approval · waiting');
  assert.equal(r.querySelector('.jk-av').getAttribute('data-tip'), 'Thu Tran');
  assert.deepEqual(r.querySelectorAll('[data-act]').map((b) => b.getAttribute('aria-label')), ['Log', 'Open in Jenkins']);
  assert.equal(s.txt('.ch-bar>span'), '2 of 2 selected on UAT');
  assert.equal(s.txt('.ch-bar .ch-hint'), 'approved builds continue to Helm Deploy');
  assert.equal(s.txt('[data-apv]'), 'Approve 2 on UAT'); assert.equal(s.txt('[data-rej]'), 'Reject 2');
  assert.deepEqual(s.$$('.ch-bar button').map((b) => b.getAttribute('data-apv') !== null ? 'apv' : b.getAttribute('data-rej') !== null ? 'rej' : '?'), ['apv', 'rej'], 'Approve trước Reject');
  assert.ok(s.$$('.ch-bar .btn').every((b) => b.classList.contains('sm')), 'nút trên thanh chọn cỡ sm');
  bam(s.$('[data-apv]')); await ngat();
  const m = s.$('.modal');
  assert.equal(m.querySelector('h2').textContent, 'Approve 2 builds on UAT');
  assert.match(m.querySelector('.modal-body').textContent, /These builds continue to Helm Deploy on UAT:/);
  assert.ok(!m.querySelector('[data-e]'), 'UAT không gõ env'); assert.ok(m.querySelector('[data-c]'), 'luôn có Confirmation code');
  const ok = m.querySelectorAll('.modal-foot .btn').at(-1); assert.equal(ok.textContent, 'Approve 2'); assert.ok(ok.disabled);
  go(m.querySelector('[data-c]'), 'ma-12345'); assert.ok(!ok.disabled);
  bam(ok); await ngat(); t.mock.timers.tick(420); await ngat();
  const p = posts('/cho/duyet/nhieu')[0];
  assert.deepEqual(p.body, { muc: [{ url: 'https://jk/job/UAT/job/cfm-web/102/', id: 'in102' }, { url: 'https://jk/job/UAT/job/cfm-api/101/', id: 'in101' }], hanh_dong: 'proceed', env: 'UAT', ly_do: '', xac_nhan: 'UAT', ma_xn: 'ma-12345' });
  assert.equal(p.o.headers['X-Jig-Project'], 'cfm');
  assert.equal(s.txt('.ch-jempty b'), 'No builds waiting for approval on UAT');
  assert.equal(s.txt('[data-n=jenkins]'), '1'); assert.equal(S.rail.at(-1), '3');
  assert.ok(toasts(s).includes('Approved 2 on UAT — deploying with Helm. View in Jenkins'));
});

test('FR-176 (AC-269) Reject ở PREPROD: lý do ≥ 3 ký tự (M-W2), gõ PREPROD, mã; build có tham số: Answer in Jenkins, không ô tích; M-W4: hai Project thì khoá kèm lý do', async (t) => {
  const s = await mo(t, { store: { 'jig-m-cho-env-w1': '"PREPROD"' }, dap: { '/cho/doc': DOC({ build: [B('cfm-admin', 201, 'PREPROD'), B('cfm-pay', 202, 'PREPROD', { duoc: false, co_tham_so: true })] }), '/cho/duyet/nhieu': { kq: [{ url: 'https://jk/job/PREPROD/job/cfm-admin/201/', id: 'in201', ten: 'cfm-admin #201', ok: true }] } } });
  assert.equal(s.txt('.ch-bar .ch-hint'), 'type PREPROD and your code to approve');
  const p2 = s.$$('.ch-jrow')[1];
  assert.ok(!p2.querySelector('[data-c]')); assert.equal(p2.querySelector('.ch-pnote a').textContent, 'Answer in Jenkins');
  assert.equal(s.txt('.ch-bar>span'), '1 of 1 selected on PREPROD');
  bam(s.$('[data-rej]')); await ngat();
  const m = s.$('.modal');
  assert.equal(m.querySelector('h2').textContent, 'Reject 1 build on PREPROD'); assert.ok(m.classList.contains('danger'));
  assert.match(m.textContent, /These builds are aborted at Approval on PREPROD:/);
  assert.match(m.textContent, /Reason \(kept in Jig Activity; Jenkins does not record it\)/); assert.equal(m.querySelector('[data-r]').getAttribute('maxlength'), '200');
  const ok = m.querySelectorAll('.modal-foot .btn').at(-1);
  go(m.querySelector('[data-e]'), 'PREPROD'); go(m.querySelector('[data-c]'), 'ma'); go(m.querySelector('[data-r]'), 'no');
  assert.ok(ok.disabled, 'lý do 2 ký tự: chưa bật');
  go(m.querySelector('[data-r]'), 'wrong tag'); assert.ok(!ok.disabled);
  bam(ok); await ngat(); t.mock.timers.tick(420); await ngat();
  const b = posts('/cho/duyet/nhieu')[0].body;
  assert.deepEqual([b.hanh_dong, b.env, b.ly_do, b.xac_nhan], ['abort', 'PREPROD', 'wrong tag', 'PREPROD']);
  assert.ok(toasts(s).includes('Rejected 1 on PREPROD'));
});

test('FR-176 (AC-269) M-W4: chọn build của hai Project thì Approve khoá với lý do', async (t) => {
  const s = await mo(t, { dap: { '/cho/doc': DOC({ du_an: [{ ma: 'cfm', ten: 'ClassForMe' }, { ma: 'pay', ten: 'Pay' }], build: [B('cfm-api', 101, 'UAT'), B('pay-api', 501, 'UAT', { du_an: 'pay', ten: 'Pay' })] }) } });
  assert.ok(s.$('[data-apv]').disabled); assert.equal(s.$('[data-apv]').parentNode.getAttribute('data-tip'), 'Pick items from one project');
  assert.match(s.$$('.ch-jrow')[0].textContent, /ClassForMe/, 'workspace nhiều Project: tên Project trên hàng (L2)');
});

test('FR-176 (AC-269) M-W4: quá 20 build thì Approve khoá với lý do', async (t) => {
  const many = Array.from({ length: 21 }, (_, i) => B('svc' + i, 300 + i, 'UAT'));
  const s2 = await mo(t, { dap: { '/cho/doc': DOC({ build: many }) } });
  assert.equal(s2.$('[data-apv]').parentNode.getAttribute('data-tip'), 'Tick at most 20 builds at a time');
});

test('FR-177 (AC-270, AC-685) đọc lại 45 s, dừng khi có hộp hay cửa sổ ẩn; giữ ô đã bỏ tích; build mới tích sẵn, badge new, toast', async (t) => {
  let tra = DOC();
  const s = await mo(t, { dap: { '/cho/doc': () => tra } });
  const doc0 = posts('/cho/doc').length;
  tich(s.$$('.ch-jrow [data-c]')[0], false);
  assert.equal(s.txt('.ch-bar>span'), '1 of 2 selected on UAT');
  t.mock.timers.tick(44000); await ngat(); assert.equal(posts('/cho/doc').length, doc0, 'chưa tới 45 s');
  tra = DOC({ build: [...DOC().build, B('cfm-new', 103, 'UAT', { cho_tu: NOW })] });
  t.mock.timers.tick(1000); await ngat(); await ngat();
  assert.equal(posts('/cho/doc').length, doc0 + 1);
  assert.equal(s.txt('.ch-bar>span'), '2 of 3 selected on UAT', 'ô đã bỏ tích giữ nguyên; build mới tích sẵn');
  const nr = s.$$('.ch-jrow').find((r) => r.textContent.includes('cfm-new'));
  assert.ok(nr.classList.contains('ch-new')); assert.equal(nr.querySelector('.ch-newb').textContent, 'new');
  assert.ok(toasts(s).includes('1 new build waiting on UAT — selected for you'));
  s.doc.body.append(Object.assign(s.doc.createElement('div'), { className: 'backdrop' }));
  t.mock.timers.tick(50000); await ngat(); assert.equal(posts('/cho/doc').length, doc0 + 1, 'có hộp: không đọc (quá 45 s)');
  assert.match(s.txt('.jk-live [data-t]'), / · paused$/);
  s.$('.backdrop').remove(); s.doc.hidden = true;
  t.mock.timers.tick(50000); await ngat(); assert.equal(posts('/cho/doc').length, doc0 + 1, 'cửa sổ ẩn: không đọc (quá 45 s)');
  s.doc.hidden = false; t.mock.timers.tick(1000); await ngat(); assert.equal(posts('/cho/doc').length, doc0 + 2);
});

test('FR-177 (AC-270) build người khác đã xử lý: hàng mờ, ô tích khoá, badge tên, giữ 1,5 s rồi rời; toast ghi tên (M-W3); không đọc được tên thì «elsewhere»', async (t) => {
  let tra = DOC();
  const s = await mo(t, { dap: { '/cho/doc': () => tra, '/cho/xu-ly': (u) => ({ xu_ly: { 'https://jk/job/UAT/job/cfm-web/102/': { kq: 'rejected', ai: 'Huy Pham' }, 'https://jk/job/UAT/job/cfm-api/101/': { kq: '', ai: '' } } }) } });
  tra = DOC({ build: [B('cfm-admin', 201, 'PREPROD')] });
  t.mock.timers.tick(45000); await ngat(); await ngat();
  const x = posts('/cho/xu-ly')[0];
  assert.match(x.u, /url=https%3A%2F%2Fjk%2Fjob%2FUAT%2Fjob%2Fcfm-web%2F102%2F/); assert.equal(x.o.headers['X-Jig-Project'], 'cfm');
  const rows = s.$$('.ch-jrow');
  assert.ok(rows.every((r) => r.classList.contains('ch-gone') && r.querySelector('[data-c]').disabled && !r.querySelector('[data-c]').checked));
  assert.deepEqual(rows.map((r) => r.querySelector('.ch-gnote').textContent), ['Rejected by Huy Pham', 'Approved elsewhere']);
  assert.ok(rows[0].querySelector('.ch-gnote').classList.contains('err'));
  t.mock.timers.tick(1500); await ngat(); assert.ok(rows[0].classList.contains('ch-leave'));
  t.mock.timers.tick(420); await ngat();
  assert.equal(s.txt('.ch-jempty b'), 'No builds waiting for approval on UAT');
  assert.ok(toasts(s).includes('cfm-web #102 was rejected by Huy Pham')); assert.ok(toasts(s).includes('cfm-api #101 was approved by someone else'));
});

test('FR-177 (AC-270) đang gửi Approve thì không đọc lại; lượt đọc ngay sau đó không coi build của chính mình là «người khác xử lý»', async (t) => {
  let tra = DOC(), xong = null;
  const s = await mo(t, { dap: { '/cho/doc': () => tra, '/cho/xu-ly': { xu_ly: {} }, '/cho/duyet/nhieu': (u, o) => new Promise((r) => { xong = () => r({ kq: JSON.parse(o.body).muc.map((x) => ({ ...x, ten: 'x', ok: true })) }); }) } });
  const doc0 = posts('/cho/doc').length;
  bam(s.$('[data-apv]')); await ngat();
  const m = s.$('.modal'); go(m.querySelector('[data-c]'), 'ma-12345');
  t.mock.timers.tick(50000); await ngat(); // hộp mở lâu: quá chu kỳ 45 s
  bam(m.querySelectorAll('.modal-foot .btn').at(-1)); await ngat();
  tra = DOC({ build: [B('cfm-admin', 201, 'PREPROD')] }); // Jenkins đã chạy tiếp hai build vừa duyệt
  t.mock.timers.tick(5000); await ngat(); await ngat();
  assert.equal(posts('/cho/doc').length, doc0, 'đang gửi: không đọc lại');
  assert.match(s.txt('.jk-live [data-t]'), / · paused$/);
  xong(); await ngat(); await ngat();
  t.mock.timers.tick(1000); await ngat(); await ngat(); // lượt đọc chen vào lúc hàng đang trượt ra
  t.mock.timers.tick(420); await ngat(); await ngat();
  assert.ok(posts('/cho/doc').length > doc0, 'gửi xong thì đọc lại');
  assert.equal(posts('/cho/xu-ly').length, 0, 'không hỏi ai đã xử lý build của chính mình');
  assert.ok(!s.$('.ch-gone'));
  const ts = toasts(s);
  assert.ok(ts.includes('Approved 2 on UAT — deploying with Helm. View in Jenkins'));
  assert.ok(!ts.some((x) => /by someone else|was approved by/.test(x)), ts.join(' | '));
  assert.equal(s.txt('.ch-jempty b'), 'No builds waiting for approval on UAT');
});

test('FR-178 (AC-271) tab GitLab: cột, sắp cập nhật lâu nhất trên cùng; không có Approve; mỗi MR có Merge, Close; Merge khoá kèm lý do; hộp Merge như prototype (D-16); Close có hộp danger', async (t) => {
  const s = await mo(t, { hash: '#cho/gitlab', dap: { '/cho/doc': DOC({ mr: [MR(1, { gop: 'mergeable', nguoi_duyet: ['Thu Tran', 'Huy Pham'] }), MR(2, { pipeline: 'failed', luc: new Date(NOW - 200 * 6e4).toISOString() })] }), '/cho/mr/gop': { ok: true, ten: 'cfm-api !1', dich: 'main' }, '/cho/mr/dong': { ok: true } } });
  assert.deepEqual(s.$('.row.head.ch-grow').children.map((c) => c.textContent), ['', 'Merge request', 'Author', 'Pipeline', 'Approvals', 'Waiting', 'Actions']);
  const rows = s.$$('label.ch-grow');
  assert.deepEqual(rows.map(tenMr), ['cfm-api !2', 'cfm-api !1']);
  assert.ok(rows[0].querySelector('.ch-age').classList.contains('warn'), '≥ 120 phút: vàng');
  assert.equal(s.$$('[data-act=approve],[data-apv],.ch-done').length, 0, 'không còn Approve');
  assert.deepEqual(rows.map((r) => r.querySelectorAll('.ch-act button').map((b) => b.textContent.trim())), [['Merge', 'Close'], ['Merge', 'Close']]);
  assert.equal(rows[0].querySelector('[data-act=merge]').parentNode.getAttribute('data-tip'), 'Pipeline failed'); assert.ok(rows[0].querySelector('[data-act=merge]').disabled);
  assert.equal(rows[1].querySelector('[data-act=merge]').parentNode.getAttribute('data-tip'), 'Ready to merge');
  assert.ok(rows[0].querySelector('[data-act=close]').classList.contains('danger'));
  assert.equal(s.txt('.ch-bar>span'), '0 of 2 selected', 'MR không tích sẵn');
  assert.equal(s.txt('.ch-bar .ch-hint'), 'classforme');
  assert.deepEqual(s.$$('.ch-bar button').map((b) => [b.textContent.trim(), b.hasAttribute('disabled')]), [['Merge', true], ['Close', true]], 'thanh chọn: Merge trước Close, khoá khi chưa chọn');
  assert.ok(s.$$('.ch-bar .btn').every((b) => b.classList.contains('sm')), 'mọi nút trên thanh chọn cỡ sm (Open GitLab screen, Merge, Close)');
  bam(rows[1].querySelector('[data-act=merge]')); await ngat();
  const mm = s.$$('.modal').at(-1);
  assert.equal(mm.querySelector('h2').textContent, 'Merge cfm-api !1');
  assert.match(mm.textContent, /f\/1 → main\. A merge cannot be undone\./);
  const ok = mm.querySelectorAll('.modal-foot .btn').at(-1);
  // D-16: hộp Merge đúng prototype (screens/cho.js:196): chỉ JIG.confirm, không ô gõ nhánh, không mã, không Squash, Delete source branch
  assert.ok(!ok.disabled, 'không gõ nhánh: nút Merge bấm được ngay'); assert.ok(!mm.querySelector('[data-gate]'), 'không ô gõ nhánh');
  assert.ok(!mm.querySelector('[data-c]'), 'không mã'); assert.ok(!mm.querySelector('input'), 'không công tắc Squash, Delete source branch');
  assert.deepEqual(mm.querySelectorAll('.modal-foot .btn').map((b) => b.textContent.trim()), ['Cancel', 'Merge']);
  bam(ok); await ngat(); t.mock.timers.tick(420); await ngat();
  assert.deepEqual(posts('/cho/mr/gop')[0].body, { pid: 7, iid: 1, sha: 's1', nhanh: 'main' });
  assert.ok(!hangMr(s, 'cfm-api !1')); assert.ok(toasts(s).includes('Merged cfm-api !1 into main'));
  bam(nutMr(s, 'cfm-api !2', 'close')); await ngat();
  const mc = s.$$('.modal').at(-1);
  assert.ok(mc.classList.contains('danger') || mc.querySelector('.danger'), 'hộp danger');
  assert.equal(mc.querySelector('h2').textContent, 'Close cfm-api !2?');
  assert.match(mc.textContent, /The branch f\/2 stays\. Anyone can reopen it on GitLab\./);
  bam(mc.querySelectorAll('.modal-foot .btn').at(-1)); await ngat(); t.mock.timers.tick(420); await ngat();
  assert.deepEqual(posts('/cho/mr/dong')[0].body, { pid: 7, iid: 2 });
  assert.ok(!hangMr(s, 'cfm-api !2')); assert.ok(toasts(s).includes('Closed cfm-api !2'));
});

test('FR-178 tab GitLab chọn nhiều: chọn tất cả, Merge N chỉ tính MR merge được, Close N một hộp, gửi lần lượt; MR hỏng ở lại kèm toast lỗi', async (t) => {
  const s = await mo(t, { hash: '#cho/gitlab', dap: { '/cho/doc': DOC({ mr: [MR(1, { gop: 'mergeable', nguoi_duyet: ['Thu Tran', 'Huy Pham'] }), MR(2), MR(3, { gop: 'mergeable', nguoi_duyet: ['a', 'b'] })] }),
    '/cho/mr/dong': (u, o) => (JSON.parse(o.body).iid === 2 ? { loi: 'GitLab refused. Nothing was closed.' } : { ok: true }) } });
  const all = s.$('.ch-bar [data-all]'); all.checked = true; all.onchange(); await ngat();
  assert.equal(s.txt('.ch-bar>span'), '3 of 3 selected');
  assert.equal(s.txt('.ch-bar .ch-hint'), '2 ready to merge · classforme');
  assert.deepEqual(s.$$('.ch-bar button').map((b) => [b.textContent.trim(), b.hasAttribute('disabled')]), [['Merge 2', false], ['Close 3', false]]);
  bam(s.$('[data-close-sel]')); await ngat();
  const m = s.$$('.modal').at(-1);
  assert.equal(m.querySelector('h2').textContent, 'Close 3 merge requests?');
  bam(m.querySelectorAll('.modal-foot .btn').at(-1)); await ngat(); await ngat(); t.mock.timers.tick(420); await ngat();
  assert.deepEqual(posts('/cho/mr/dong').map((p) => p.body.iid).sort(), [1, 2, 3], 'mỗi MR một lần gửi');
  assert.ok(hangMr(s, 'cfm-api !2') && !hangMr(s, 'cfm-api !1') && !hangMr(s, 'cfm-api !3'), 'MR hỏng ở lại, MR đóng được rời');
  assert.ok(toasts(s).some((x) => x.startsWith('cfm-api !2: GitLab refused')), toasts(s).join(' | '));
  assert.ok(toasts(s).includes('Closed 2 merge requests'), toasts(s).join(' | '));
});

test('FR-176 ngăn kéo Log 720 px: tiêu đề, dòng phụ, Open in Jenkins; log của cầu theo Project', async (t) => {
  const s = await mo(t, { dap: { '/cho/doc': DOC(), '/cho/log': { log: '[Pipeline] stage\nDeploy cfm-web? Proceed or Abort\nERROR x' } } });
  bam(s.$$('.ch-jrow')[0].querySelector('[data-act=log]')); await ngat();
  const d = s.$('.drawer');
  assert.equal(d.getAttribute('style'), '--w:720px'); assert.equal(d.querySelector('h2').textContent, 'cfm-web #102');
  assert.equal(d.querySelector('.drawer-head .muted').textContent, 'UAT · v1.2.102 · triggered by Thu Tran');
  assert.equal(posts('/cho/log')[0].o.headers['X-Jig-Project'], 'cfm');
  assert.ok(d.querySelector('pre.log.jk-log .l-warn') && d.querySelector('.l-err'));
  bam(d.querySelector('[data-open]')); assert.deepEqual(S.opened, ['https://jk/job/UAT/job/cfm-web/102/']);
});

test('FR-174 số trên Dock: cửa sổ chính mới đặt (FR-137); cửa sổ phụ chỉ số trên rail; app Mac có số trên Dock', async (t) => {
  await mo(t, { phu: true, dap: { '/cho/doc': DOC({ build: [], mr: [], dem: 0 }) } });
  assert.deepEqual(S.dock, []); assert.equal(S.rail.at(-1), '', '0 thì ẩn số');
  const sw = fs.readFileSync(path.join(G, 'app/main.swift'), 'utf8');
  assert.match(sw, /NSApp\.dockTile\.badgeLabel = t\.isEmpty \|\| t == "0" \? nil : String\(t\.prefix\(4\)\)/);
  assert.match(sw, /userContentController\.add\(self, name: "soDock"\)/);
});

test('FR-131 (AC-196, L2) việc ở workspace khác: một dòng cuối, nút theo workspace đổi workspace; nguồn ngoài lỗi thì nói tên, không vào số', async (t) => {
  globalThis.WS_DS = [{ ma: 'w1', ten: 'CFM', du_an: ['cfm'] }, { ma: 'w2', ten: 'Pay', du_an: ['pay'] }]; // ui/chung.js
  const s = await mo(t, { dap: { '/cho/doc': DOC({ ngoai: { ds: [{ du_an: 'pay' }, { du_an: 'pay' }], dem: 2, loi: [], dang_doc: [] } }) } });
  assert.equal(s.txt('.ch-other span'), '2 more in other workspaces'); assert.equal(S.rail.at(-1), '5', 'việc ở workspace khác không vào số');
  let doi = null; S.shell.jigDoiWs = async (ma) => { doi = ma; return true; };
  bam(s.$('.ch-other [data-ws]')); await ngat(); assert.equal(doi, 'w2'); assert.equal(s.txt('.ch-other [data-ws]'), '2 in Pay');
  assert.equal(S.shell.location.hash, '#cho', 'đổi workspace xong thì ở lại Waiting');
  delete globalThis.WS_DS;
});

test('FR-131 (AC-196, L2) nguồn ở workspace khác đọc lỗi: nói tên, không ghi số', async (t) => {
  const s2 = await mo(t, { dap: { '/cho/doc': DOC({ ngoai: { ds: [], dem: 0, loi: ['Pay'], dang_doc: [] } }) } });
  assert.equal(s2.txt('.ch-other span'), 'Other workspaces: Pay could not be read');
});

test('FR-174, AC-685 đang ở màn khác: đọc nền mỗi 45 giây cho số rail và Dock (?nen=1), không đọc trước 45 giây; cửa sổ ẩn thì không đọc (FR-177)', async (t) => {
  let tra = DOC();
  const s = await mo(t, { dap: { '/cho/doc': () => tra } });
  const n0 = posts('/cho/doc').length;
  s.$('.ch').getClientRects = () => []; // shell đang hiện màn khác: khung Waiting không có hộp hiển thị
  tra = DOC({ build: [B('cfm-api', 101, 'UAT')], mr: [] });
  t.mock.timers.tick(44000); await ngat(); assert.equal(posts('/cho/doc').length, n0, 'màn ẩn: chưa tới 45 giây thì không đọc');
  t.mock.timers.tick(1000); await ngat(); await ngat();
  assert.deepEqual(posts('/cho/doc').slice(n0).map((c) => c.u), ['/cho/doc?nen=1'], 'tới 45 giây: đúng một lượt đọc nền'); assert.equal(S.rail.at(-1), '1'); assert.equal(S.dock.at(-1), '1');
  assert.equal(s.$$('.ch-jrow').length, 2, 'không vẽ lại khi màn không hiện');
  s.doc.hidden = true; t.mock.timers.tick(120000); await ngat(); assert.equal(posts('/cho/doc').length, n0 + 1, 'cửa sổ ẩn: không đọc');
});

// ⌘A trên document của khung (cho.js nghe keydown ở document)
const cmdA = (s, target, o = {}) => { const e = suKien('keydown', { target, key: 'a', metaKey: true, ...o }); (s.doc.nghe.keydown || []).forEach((f) => f(e)); return e; };
const ticks = (s, q) => s.$$(q).map((c) => (c.checked ? 1 : 0)).join('');

test('FR-121 (Q-M4, D-30) ⌘A trong danh sách Waiting như ô chọn tất cả: một phần hay chưa chọn thì chọn hết, hết thì bỏ hết; ô chữ, hộp thì không; focus về đúng ô', async (t) => {
  const s = await mo(t, { dap: { '/cho/doc': DOC({ build: [B('cfm-api', 101, 'UAT'), B('cfm-web', 102, 'UAT'), B('cfm-x', 103, 'UAT', { duoc: false, co_tham_so: true })] }) } });
  assert.equal(ticks(s, '.ch-jrow [data-c]'), '11', 'build mới tích sẵn; build có tham số không có ô tích');
  tich(s.$$('.ch-jrow [data-c]')[0], false);
  assert.ok(s.$('.ch-bar [data-all]').indeterminate, 'một phần');
  const c1 = s.$$('.ch-jrow [data-c]')[1]; c1.focus();
  const e1 = cmdA(s, c1);
  assert.ok(e1.defaultPrevented, '⌘A không chọn chữ của trang');
  assert.equal(ticks(s, '.ch-jrow [data-c]'), '11', 'một phần → chọn hết mục duyệt được');
  assert.equal(s.txt('.ch-bar>span'), '2 of 2 selected on UAT');
  assert.equal(s.doc.activeElement.closest('[data-id]').getAttribute('data-id'), c1.closest('[data-id]').getAttribute('data-id'), 'focus về đúng ô sau khi vẽ lại');
  cmdA(s, s.doc.activeElement);
  assert.equal(ticks(s, '.ch-jrow [data-c]'), '00', 'hết → bỏ hết');
  cmdA(s, s.$('.ch-bar [data-all]'));
  assert.equal(ticks(s, '.ch-jrow [data-c]'), '11', 'focus ở ô chọn tất cả của thanh: cũng chạy');
  const ctrl = cmdA(s, s.$$('.ch-jrow [data-c]')[0], { metaKey: false, ctrlKey: true });
  assert.ok(ctrl.defaultPrevented && ticks(s, '.ch-jrow [data-c]') === '00', 'Ctrl+A như ⌘A');
  const ngoai = cmdA(s, s.$('h1'));
  assert.ok(!ngoai.defaultPrevented && ticks(s, '.ch-jrow [data-c]') === '00', 'focus ngoài danh sách: không làm gì');
  tich(s.$$('.ch-jrow [data-c]')[0], true);
  bam(s.$('[data-rej]')); await ngat();
  const r = s.$('.modal [data-r]');
  const trongHop = cmdA(s, r);
  assert.ok(!trongHop.defaultPrevented, 'ô chữ trong hộp: ⌘A chọn chữ như thường');
  assert.equal(ticks(s, '.ch-jrow [data-c]'), '10');
  bam(s.$('.modal .modal-foot .btn')); await ngat();
  bam(s.$('.tabs [data-id=gitlab]'));
  assert.equal(ticks(s, 'label.ch-grow [data-c]'), '00', 'MR không tích sẵn');
  cmdA(s, s.$$('label.ch-grow [data-c]')[0]);
  assert.equal(ticks(s, 'label.ch-grow [data-c]'), '11', 'tab GitLab: chọn hết MR cần tôi');
  assert.equal(s.txt('.ch-bar>span'), '2 of 2 selected');
  assert.equal(window.JIG.cho.selectAll(), false, 'JIG.cho.selectAll (lệnh «Select all you can approve» của Bảng lệnh): đã chọn hết thì không đổi, không bỏ chọn');
  assert.equal(ticks(s, 'label.ch-grow [data-c]'), '11');
  tich(s.$$('label.ch-grow [data-c]')[0], false);
  assert.equal(window.JIG.cho.selectAll(), true, 'một phần → chọn hết');
  assert.equal(ticks(s, 'label.ch-grow [data-c]'), '11');
  tich(s.$$('label.ch-grow [data-c]')[0], false); tich(s.$$('label.ch-grow [data-c]')[1], false);
  assert.equal(window.JIG.cho.selectAll(), true, 'chưa chọn → chọn hết');
  assert.equal(ticks(s, 'label.ch-grow [data-c]'), '11');
});

test('FR-131 (AC-196, Q-M4, D-19, D-31) việc ở workspace khác: nút mở danh sách; mỗi việc một hàng (loại, việc, Project, env, người, thời gian); Open in <WS> đổi workspace, ở lại Waiting đúng tab, env', async (t) => {
  globalThis.WS_DS = [{ ma: 'w1', ten: 'CFM', du_an: ['cfm'] }, { ma: 'w2', ten: 'Pay', du_an: ['pay'] }];
  t.after(() => { globalThis.WS_DS = undefined; });
  const ds = [{ loai: 'build', du_an: 'pay', ten: 'Pay Core', url: 'https://jk/p/1/', id: 'i', env: 'PREPROD', repo: 'pay-api', so: 9, ai: 'An Vo', cua_toi: true, luc: NOW - 125 * 6e4, rc_tag: 'v2.0.0', image_tag: '' },
    { loai: 'mr', du_an: 'pay', ten: 'Pay Core', pid: 3, iid: 41, repo: 'pay-web', tieu_de: 'Fix login redirect', tac_gia: 'Lan Pham', luc: new Date(NOW - 30 * 6e4).toISOString(), sha: 'abc' }];
  const s = await mo(t, { dap: { '/cho/doc': DOC({ ngoai: { ds, dem: 2, loi: [], dang_doc: [] } }) } });
  const nut = s.$('.ch-other [data-other]');
  assert.equal(nut.textContent.trim(), '2 more in other workspaces');
  assert.ok(nut.classList.contains('btn') && nut.classList.contains('ghost') && nut.classList.contains('sm'), 'component của prototype (.btn.ghost.sm)');
  assert.equal(nut.getAttribute('aria-expanded'), 'false'); assert.ok(!s.$('.ch-olist'), 'đóng: chưa có danh sách');
  tich(s.$$('.ch-jrow [data-c]')[0], false);
  bam(nut);
  assert.equal(s.$('.ch-other [data-other]').getAttribute('aria-expanded'), 'true');
  assert.equal(s.doc.activeElement, s.$('.ch-other [data-other]'), 'focus ở lại nút');
  const rows = s.$$('.ch-olist .row.ch-orow');
  assert.equal(rows.length, 2);
  const cells = (r) => r.children.map((c) => c.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
  assert.deepEqual(cells(rows[0]), ['Build', 'pay-api #9Pay CorePREPRODv2.0.0you started this', 'AVAn Vo', '2 h ago', 'Open in Pay']);
  assert.equal(rows[0].querySelector('.ch-envtag').textContent, 'PREPROD'); assert.equal(rows[0].querySelector('.ch-meta .faint').textContent, 'Pay Core');
  assert.deepEqual(cells(rows[1]), ['MR', 'pay-web !41 Fix login redirectPay Core', 'LPLan Pham', '30 min ago', 'Open in Pay']);
  assert.equal(ticks(s, '.ch-jrow [data-c]'), '01', 'mở danh sách không vẽ lại bảng, giữ lựa chọn');
  assert.equal(S.rail.at(-1), '5', 'việc ở workspace khác không vào số');
  t.mock.timers.tick(45000); await ngat(); await ngat();
  assert.equal(s.$$('.ch-olist .ch-orow').length, 2, 'lượt đọc 45 s: danh sách vẫn mở');
  // Lượt đọc mang danh sách việc ở workspace khác đã đổi: dòng và các hàng vẽ theo lượt đọc mới (không giữ bản cũ), nút của hàng trỏ đúng việc đang hiện
  S.dap['/cho/doc'] = DOC({ ngoai: { ds: [ds[1]], dem: 1, loi: [], dang_doc: [] } });
  t.mock.timers.tick(45000); await ngat(); await ngat();
  assert.equal(s.$('.ch-other [data-other]').textContent.trim(), '1 more in other workspaces', 'số theo lượt đọc mới');
  assert.deepEqual(s.$$('.ch-olist .ch-orow').map((r) => r.querySelector('.badge').textContent), ['MR'], 'việc đã xong ở workspace khác rời danh sách');
  let doi0 = null; S.shell.jigDoiWs = async (ma, o) => { doi0 = [ma, o]; return true; };
  bam(s.$$('.ch-olist [data-wsgo]')[0]); await ngat();
  assert.equal(S.shell.location.hash, '#cho/gitlab', 'hàng đang hiện là MR: tab GitLab'); assert.deepEqual(doi0, ['w2', { du_an: 'pay' }]);
  S.dap['/cho/doc'] = DOC({ ngoai: { ds, dem: 2, loi: [], dang_doc: [] } });
  t.mock.timers.tick(45000); await ngat(); await ngat();
  assert.equal(s.$$('.ch-olist .ch-orow').length, 2);
  let doi = null; S.shell.jigDoiWs = async (ma, o) => { doi = [ma, o]; return true; };
  bam(s.$$('.ch-olist [data-wsgo]')[0]); await ngat();
  assert.deepEqual(doi, ['w2', { du_an: 'pay' }], 'đổi workspace kèm Project của việc');
  assert.equal(S.shell.location.hash, '#cho/jenkins', 'ở lại Waiting, tab Jenkins');
  assert.equal(kho['jig-m-cho-env-w2'], '"PREPROD"', 'env của việc ở workspace đích');
  bam(s.$$('.ch-olist [data-wsgo]')[1]); await ngat();
  assert.equal(S.shell.location.hash, '#cho/gitlab', 'MR: tab GitLab'); assert.equal(kho['jig-m-cho-tab'], '"gitlab"');
  bam(s.$('.ch-other [data-other]'));
  assert.ok(!s.$('.ch-olist') && s.$('.ch-other [data-other]').getAttribute('aria-expanded') === 'false', 'bấm lần nữa thì đóng');
});

test('FR-175 (AC-268, AC-414 D-80) có nguồn PROD: tab PROD, card .ch-env.prod, viền PROD, gợi ý gõ PROD; PROD đã chọn trong cửa sổ thì giữ', async (t) => {
  const s = await mo(t, { phien: { 'jig-m-cho-env-w1': '"PROD"' }, dap: { '/cho/doc': DOC({ envs: ['UAT', 'PREPROD', 'PROD'], build: [B('cfm-api', 101, 'UAT'), B('cfm-web', 301, 'PROD')] }) } });
  assert.deepEqual(s.$$('.ch-envseg button').map((b) => b.getAttribute('data-env')), ['UAT', 'PREPROD', 'PROD']);
  assert.equal(s.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'PROD', 'PROD nhớ theo cửa sổ (sessionStorage)');
  assert.ok(s.$('section.card.ch-env').classList.contains('prod'));
  assert.equal(S.frame, 'PROD', 'viền PROD cả cửa sổ');
  assert.equal(s.txt('.ch-bar .ch-hint'), 'type PROD and your code to approve');
  bam(s.$('[data-apv]')); await ngat();
  const m = s.$('.modal');
  assert.match(m.textContent, /PRODUCTION · Jenkins PROD/); assert.ok(m.querySelector('[data-e]'), 'gõ PROD');
  bam(m.querySelector('.modal-foot .btn')); await ngat();
});

test('FR-175 (AC-268, AC-414) Jenkins PROD chưa đặt địa chỉ: env PROD vẫn có trên thanh, Not set, khuôn rỗng của PROD', async (t) => {
  const s2 = await mo(t, { phien: { 'jig-m-cho-env-w1': '"PROD"' }, dap: { '/cho/doc': DOC({ envs: ['UAT', 'PREPROD', 'PROD'], chua_dat: ['PREPROD', 'PROD'], build: [B('cfm-api', 101, 'UAT')] }) } });
  assert.equal(s2.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'PROD');
  assert.match(s2.txt('.ch-loi'), /Jenkins PROD: Not set\./);
  assert.equal(s2.txt('.ch-jempty b'), 'No builds waiting for approval on PROD');
});

// AC-376 (FR-236, gộp AC-361): Jenkins PROD chưa sẵn sàng (C-PROD-1 ở DATA.prod) thì dòng cụm PROD tắt, thanh lô tắt kèm lý do bằng chữ, một dòng lỗi mỗi Project
const PSRC = (tt, o = {}) => ({ nguon: 'jenkins', trang_thai: tt, ma: tt === 'thieu' ? 'thieu_token' : null, ly_do: tt === 'thieu' ? 'Add the Jenkins PROD token in Setup.' : tt === 'dang_kiem' ? 'Checking access…' : '', sua: 'setup:prod:jenkins', ...o });
const PDOC = (tt, o = {}) => DOC({ envs: ['UAT', 'PREPROD', 'PROD'], build: [B('cfm-api', 101, 'UAT', { cum: 'nonprod' }), B('cfm-web', 301, 'PROD', { cum: 'prod' }), B('cfm-pay', 302, 'PROD', { cum: 'prod' })],
  prod: PSRC(tt), prod_envs: ['PROD'], prod_loi: tt === 'thieu' ? [{ du_an: 'cfm', ten: 'ClassForMe', nguon: 'Jenkins', cum: 'prod', envs: ['PROD'], trang_thai: 'thieu', ly_do: 'Add the Jenkins PROD token in Setup.', sua: 'setup:prod:jenkins' }] : [], dem: 5, ...o });

test('AC-376 thiếu token Jenkins PROD: ô chọn dòng PROD và chọn tất cả tắt, Approve/Reject tắt kèm lý do bằng chữ, đúng một dòng «Jenkins PROD:» có Open Setup, rail không «?»', async (t) => {
  const s = await mo(t, { phien: { 'jig-m-cho-env-w1': '"PROD"' }, dap: { '/cho/doc': PDOC('thieu') } });
  assert.equal(s.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'PROD');
  const cs = s.$$('.ch-jrow [data-c]');
  assert.equal(cs.length, 2); assert.ok(cs.every((c) => c.hasAttribute('disabled') && !c.hasAttribute('checked')), 'dòng PROD không chọn được, không tích sẵn');
  assert.ok(cs.every((c) => { const id = c.getAttribute('aria-describedby'); return id && s.$('#' + id) && s.$('#' + id).textContent === 'Add the Jenkins PROD token in Setup.'; }), 'lý do của hàng bằng chữ');
  assert.ok(s.$('.ch-bar [data-all]').hasAttribute('disabled'), 'chọn tất cả tắt');
  for (const q of ['[data-apv]', '[data-rej]']) { const b = s.$(q); assert.ok(b.hasAttribute('disabled')); assert.equal(s.$('#' + b.getAttribute('aria-describedby')).textContent, 'Add the Jenkins PROD token in Setup.'); }
  assert.equal(s.txt('#ch-bar-why'), 'Add the Jenkins PROD token in Setup.', 'lý do trên thanh là chữ thấy được, không chỉ data-tip');
  assert.equal(s.$$('.ch-loi .callout').length, 1, 'đúng một dòng lỗi');
  assert.match(s.txt('.ch-loi'), /^Jenkins PROD: Add the Jenkins PROD token in Setup\.\s*Open Setup$/);
  assert.doesNotMatch(s.txt('.ch'), /GitLab token is missing/);
  assert.equal(S.rail.at(-1), '5', 'rail là số');
  bam(s.$('.ch-loi [data-setup=prod-jenkins]'));
  assert.equal(S.shell.location.hash, '#setup/prod-jenkins', 'Open Setup tới Setup › PROD access');
  bam(s.$('.ch-envseg [data-env=UAT]'));
  assert.equal(s.$$('.ch-loi .ch-ploi').length, 0, 'env nonprod không có dòng Jenkins PROD');
  const c = s.$('.ch-jrow [data-c]'); assert.ok(!c.hasAttribute('disabled') && c.hasAttribute('checked'), 'UAT vẫn chọn được, tích sẵn');
  assert.ok(!s.$('[data-apv]').hasAttribute('disabled'), 'Approve UAT bật');
});

test('AC-376 hai Project cùng cụm PROD: mỗi Project một dòng, tên Project in đậm', async (t) => {
  const l = (ma, ten) => ({ du_an: ma, ten, nguon: 'Jenkins', cum: 'prod', envs: ['PROD'], trang_thai: 'thieu', ly_do: 'Add the Jenkins PROD token in Setup.' });
  const s = await mo(t, { phien: { 'jig-m-cho-env-w1': '"PROD"' }, dap: { '/cho/doc': PDOC('thieu', { du_an: [{ ma: 'cfm', ten: 'ClassForMe' }, { ma: 'pay', ten: 'Pay Core' }], prod_loi: [l('cfm', 'ClassForMe'), { ...l('pay', 'Pay Core'), ly_do: 'Jenkins PROD: no token. Add it in Setup › Connections.' }] }) } });
  assert.match(s.$$('.ch-loi .ch-ploi')[1].textContent, /Pay Core: Jenkins PROD: no token\./, 'câu đã có «Jenkins PROD:» thì không lặp');
  assert.deepEqual(s.$$('.ch-loi .ch-ploi b').map((b) => b.textContent), ['ClassForMe:', 'Pay Core:']);
  assert.equal(s.$$('.ch-loi [data-setup=prod-jenkins]').length, 2);
});

test('AC-376 đang kiểm Jenkins PROD: Approve tắt kèm «Checking access…», không dòng lỗi; đọc lại sau 2 s, sẵn sàng thì dòng PROD bật, tích sẵn', async (t) => {
  let tra = PDOC('dang_kiem');
  const s = await mo(t, { phien: { 'jig-m-cho-env-w1': '"PROD"' }, dap: { '/cho/doc': () => tra } });
  assert.ok(s.$('[data-apv]').hasAttribute('disabled'));
  assert.equal(s.txt('#ch-bar-why'), 'Checking access…');
  assert.equal(s.$$('.ch-loi .ch-ploi').length, 0, 'đang kiểm không phải dòng lỗi');
  const n0 = posts('/cho/doc').length;
  t.mock.timers.tick(2000); await ngat(); await ngat();
  assert.ok(posts('/cho/doc').length > n0, 'đọc lại sau 2 s, không đợi chu kỳ 45 s');
  tra = PDOC('san_sang'); t.mock.timers.tick(2000); await ngat(); await ngat();
  const cs = s.$$('.ch-jrow [data-c]');
  assert.ok(cs.length === 2 && cs.every((c) => !c.hasAttribute('disabled') && c.hasAttribute('checked')), 'kiểm xong: dòng PROD bật và được tích sẵn như build mới');
  assert.equal(s.$('#ch-bar-why'), null);
});

test('AC-376 Jenkins PROD sẵn sàng: dòng PROD chọn được, tích sẵn, Approve bật, không lý do tắt', async (t) => {
  const s2 = await mo(t, { phien: { 'jig-m-cho-env-w1': '"PROD"' }, dap: { '/cho/doc': PDOC('san_sang') } });
  const cs = s2.$$('.ch-jrow [data-c]');
  assert.ok(cs.length === 2 && cs.every((c) => !c.hasAttribute('disabled') && c.hasAttribute('checked')), 'chọn được, tích sẵn');
  assert.ok(!s2.$('[data-apv]').hasAttribute('disabled')); assert.equal(s2.$('#ch-bar-why'), null);
});

// AC-377 (FR-236): quyen.submit theo build. X true chọn được; Y false tắt kèm lý do của build cạnh hàng; Z null chọn được, tích sẵn (Q-P1), chữ «Permission not checked»
test('AC-377 quyền theo build: X chọn được, Y không (lý do cạnh hàng, aria-describedby), Z «Permission not checked» vẫn tích sẵn; chọn tất cả và Reject không gồm Y; 403 thì đọc lại', async (t) => {
  const Y_WHY = 'Only release-approvers can approve this step.';
  let tra = PDOC('san_sang', { build: [B('cfm-x', 301, 'PROD', { cum: 'prod', quyen: { submit: true }, ly_do: { submit: '' } }),
    B('cfm-y', 302, 'PROD', { cum: 'prod', quyen: { submit: false }, ly_do: { submit: Y_WHY } }), B('cfm-z', 303, 'PROD', { cum: 'prod', quyen: { submit: null }, ly_do: { submit: 'Permission not checked: Jenkins PROD did not report who can approve.' } })] });
  const s = await mo(t, { phien: { 'jig-m-cho-env-w1': '"PROD"' }, dap: { '/cho/doc': () => tra, '/cho/xu-ly': { xu_ly: {} },
    '/cho/duyet/nhieu': (u, o) => ({ kq: JSON.parse(o.body).muc.map((x) => (x.url.includes('cfm-z') ? { ...x, ten: 'cfm-z #303', loi: 'Jenkins PROD refused this step for your account (403). Nothing was rejected.', kieu: 'quyen' } : { ...x, ten: 'x', ok: true })) }) } });
  const row = (n) => s.$$('.ch-jrow').find((r) => r.querySelector('.ch-title').textContent.startsWith(n));
  const [x, y, z] = ['cfm-x', 'cfm-y', 'cfm-z'].map((n) => row(n).querySelector('[data-c]'));
  assert.ok(!x.hasAttribute('disabled') && x.hasAttribute('checked'), 'X chọn được, tích sẵn');
  assert.ok(y.hasAttribute('disabled') && !y.hasAttribute('checked'), 'Y không chọn được, không tích sẵn');
  assert.equal(s.$('#' + y.getAttribute('aria-describedby')).textContent, Y_WHY, 'lý do của Y bằng chữ cạnh hàng');
  assert.ok(row('cfm-y').querySelector('.ch-pnote').textContent.includes(Y_WHY));
  assert.ok(!z.hasAttribute('disabled') && z.hasAttribute('checked'), 'Z (null) chọn được và tích sẵn (Q-P1)');
  assert.equal(s.$('#' + z.getAttribute('aria-describedby')).textContent, 'Permission not checked');
  assert.ok(!row('cfm-x').querySelector('.ch-pnote').textContent.includes('Permission'), 'X không có chữ quyền');
  assert.equal(s.txt('.ch-bar>span'), '2 of 2 selected on PROD', 'Y không tính vào số chọn được');
  assert.ok(!s.$('[data-apv]').hasAttribute('disabled'), 'Approve bật: Y chỉ tắt hàng của nó');
  s.$('.ch-bar [data-all]').checked = false; s.$('.ch-bar [data-all]').onchange();
  assert.equal(s.txt('.ch-bar>span'), '0 of 2 selected on PROD');
  s.$('.ch-bar [data-all]').checked = true; s.$('.ch-bar [data-all]').onchange();
  assert.equal(s.txt('.ch-bar>span'), '2 of 2 selected on PROD', 'chọn tất cả chỉ chọn X, Z');
  bam(s.$('[data-rej]')); await ngat();
  const m = s.$('.modal'); const ok = m.querySelectorAll('.modal-foot .btn').at(-1);
  go(m.querySelector('[data-e]'), 'PROD'); go(m.querySelector('[data-c]'), 'ma'); go(m.querySelector('[data-r]'), 'wrong tag');
  const n0 = posts('/cho/doc').length;
  tra = PDOC('san_sang', { build: [B('cfm-y', 302, 'PROD', { cum: 'prod', quyen: { submit: false }, ly_do: { submit: Y_WHY } }),
    B('cfm-z', 303, 'PROD', { cum: 'prod', quyen: { submit: false }, ly_do: { submit: 'Jenkins PROD refused this step for your account (403).' } })] });
  bam(ok); await ngat(); t.mock.timers.tick(420); await ngat(); await ngat();
  const b = posts('/cho/duyet/nhieu')[0].body;
  assert.deepEqual(b.muc.map((q) => q.id).sort(), ['in301', 'in303'], 'Reject không gồm Y');
  assert.ok(posts('/cho/doc').length > n0, '403 (kieu quyen): đọc lại ngay một lần');
  const z2 = row('cfm-z').querySelector('[data-c]');
  assert.ok(z2.hasAttribute('disabled'), 'Z tắt sau khi cầu học 403');
  assert.equal(s.$('#' + z2.getAttribute('aria-describedby')).textContent, 'Jenkins PROD refused this step for your account (403).');
});

// AC-414 (FR-243, D-80, D-71): tab PROD theo nguồn (board.view quyết envs, chua_dat, prod_co); PROD chỉ nhớ theo cửa sổ, không tự chọn PROD
const ADOC = (o = {}) => DOC({ envs: ['UAT', 'PREPROD', 'PROD'], chua_dat: ['PROD'], prod_co: { co: true, jenkins: false, argo: true },
  prod: { nguon: 'jenkins', trang_thai: 'khong_dung', ly_do: '', co: false }, prod_envs: ['PROD'], prod_loi: [], build: [B('cfm-api', 101, 'UAT')], dem: 3, ...o });
test('AC-414 chỉ Argo PROD: tab PROD cuối thanh, bấm PROD thì rỗng kèm «Jenkins PROD: Not set» và Open Setup', async (t) => {
  const s = await mo(t, { dap: { '/cho/doc': ADOC() } });
  assert.deepEqual(s.$$('.ch-envseg button').map((b) => b.getAttribute('data-env')), ['UAT', 'PREPROD', 'PROD']);
  assert.equal(s.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'UAT', 'không tự chọn PROD');
  bam(s.$('.ch-envseg [data-env=PROD]'));
  assert.match(s.txt('.ch-loi'), /Jenkins PROD: Not set\. Add its address in Setup › General\./);
  assert.ok(s.$('.ch-loi [data-setup=general]'), 'Open Setup');
  assert.equal(s.txt('.ch-jempty b'), 'No builds waiting for approval on PROD');
});

test('AC-414 PROD chỉ nhớ theo cửa sổ: localStorage «PROD» cũ bị bỏ; bấm PROD ghi sessionStorage, localStorage giữ env thấp; cửa sổ mới không chọn PROD', async (t) => {
  const D = DOC({ envs: ['UAT', 'PREPROD', 'PROD'], prod_co: { co: true, jenkins: true, argo: false }, build: [B('cfm-api', 101, 'UAT'), B('cfm-web', 301, 'PROD')] });
  let s = await mo(t, { store: { 'jig-m-cho-env-w1': '"PROD"' }, dap: { '/cho/doc': D } });
  assert.equal(s.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'UAT', 'PROD trong localStorage (bản cũ) không được dùng');
  bam(s.$('.ch-envseg [data-env=PREPROD]'));
  assert.equal(kho['jig-m-cho-env-w1'], '"PREPROD"', 'env thấp vẫn nhớ lâu dài');
  bam(s.$('.ch-envseg [data-env=PROD]'));
  assert.equal(phienKho['jig-m-cho-env-w1'], '"PROD"', 'PROD nhớ trong sessionStorage');
  assert.equal(kho['jig-m-cho-env-w1'], '"PREPROD"', 'localStorage không bao giờ giữ PROD');
  assert.ok(!Object.values(kho).includes('"PROD"'));
  const cung = { ...phienKho }, lau = { ...kho };
  t.mock.timers.reset(); // mở lại màn: mo() bật lại đồng hồ giả
  s = await mo(t, { store: lau, phien: cung, dap: { '/cho/doc': D } });
  assert.equal(s.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'PROD', 'mở lại màn trong cùng cửa sổ: PROD vẫn chọn');
  t.mock.timers.reset(); // mở lại màn: mo() bật lại đồng hồ giả
  s = await mo(t, { store: lau, dap: { '/cho/doc': D } });
  assert.equal(s.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'PREPROD', 'cửa sổ mới (chỉ còn localStorage): không chọn PROD');
});

test('AC-414 không tự chọn PROD: chỉ PROD có build thì chọn env thấp đầu; chỉ có env PROD thì không tab nào được chọn, «Pick an environment» (Q-414-4)', async (t) => {
  let s = await mo(t, { dap: { '/cho/doc': DOC({ envs: ['UAT', 'PROD'], prod_co: { co: true, jenkins: true, argo: false }, build: [B('cfm-web', 301, 'PROD')], mr: [], dem: 1 }) } });
  assert.equal(s.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'UAT', 'UAT rỗng vẫn được chọn thay vì PROD');
  assert.notEqual(S.frame, 'PROD', 'không viền PROD');
  t.mock.timers.reset(); // mở lại màn: mo() bật lại đồng hồ giả
  s = await mo(t, { dap: { '/cho/doc': DOC({ envs: ['PROD'], prod_co: { co: true, jenkins: true, argo: false }, build: [B('cfm-web', 301, 'PROD')], mr: [], dem: 1 }) } });
  assert.equal(s.$('.ch-envseg [aria-selected=true]'), null, 'không tab nào được chọn');
  assert.equal(s.txt('.ch-jpick b'), 'Pick an environment');
  assert.notEqual(S.frame, 'PROD', 'không viền PROD');
  bam(s.$('.ch-envseg [data-env=PROD]'));
  assert.equal(s.$('.ch-envseg [aria-selected=true]').getAttribute('data-env'), 'PROD', 'người dùng bấm thì chọn');
});

test('AC-414 Open in <WS> một build PROD: env đích nhớ trong sessionStorage, localStorage của workspace đích không thành PROD', async (t) => {
  globalThis.WS_DS = [{ ma: 'w1', ten: 'CFM', du_an: ['cfm'] }, { ma: 'w2', ten: 'Pay', du_an: ['pay'] }];
  t.after(() => { globalThis.WS_DS = undefined; });
  const ds = [{ loai: 'build', du_an: 'pay', ten: 'Pay Core', url: 'https://jk/p/2/', id: 'i', env: 'PROD', repo: 'pay-api', so: 10, ai: 'An Vo', cua_toi: true, luc: NOW - 5 * 6e4, rc_tag: 'v2.0.0', image_tag: '' }];
  const s = await mo(t, { store: { 'jig-m-cho-env-w2': '"UAT"' }, dap: { '/cho/doc': DOC({ ngoai: { ds, dem: 1, loi: [], dang_doc: [] } }) } });
  S.shell.jigDoiWs = async () => true;
  bam(s.$('.ch-other [data-other]'));
  bam(s.$$('.ch-olist [data-wsgo]')[0]); await ngat();
  assert.equal(S.shell.location.hash, '#cho/jenkins');
  assert.equal(phienKho['jig-m-cho-env-w2'], '"PROD"', 'PROD của việc vừa bấm nhớ theo cửa sổ');
  assert.equal(kho['jig-m-cho-env-w2'], '"UAT"', 'localStorage của workspace đích giữ env thấp');
});

test('Theme Frost (W-F1 đến W-F4, PRD theme Frost 2026-12-14): luật frost chỉ dưới html[data-theme="frost"], không đổi animation C1–C8, hàng chọn có vạch nhấn, không phần tử mới', () => {
  const css = fs.readFileSync(path.join(G, 'man/cho/trang/cho.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  // animation của màn giữ tên và thời lượng (W-F1); .ch-new.ch-leave: hàng mới rời ngay ở lượt sau vẫn trượt ra (chLeave thắng chNew)
  for (const k of ['.ch-bump{animation:chBump .45s', '.ch-leave{animation:chLeave .42s', '.ch-new{animation:chNew 1.4s', '.ch-new.ch-leave{animation:chLeave .42s']) assert.ok(css.includes(k), k);
  assert.match(SRC, /const LEAVE_MS = 420;/); assert.match(SRC, /const GONE_MS = 1500;/);
  const frost = css.split('\n').filter((l) => l.includes('data-theme'));
  assert.ok(frost.length >= 5, 'có khối frost');
  for (const l of frost) {
    const sel = l.slice(0, l.indexOf('{'));
    for (const s of sel.split(/,(?![^(]*\))/)) assert.match(s.trim(), /^html\[data-theme="frost"\] /, 'chỉ dưới frost: ' + s);
    assert.ok(!/animation|@keyframes|content:/.test(l), 'frost không đổi animation, không thêm pseudo-element: ' + l);
  }
  // W-F2: hàng chọn khác hàng rê chuột (vạch nhấn trái + nền đậm hơn), kể cả khi rê lên chính hàng chọn
  assert.ok(frost.some((l) => /\.row\.sel:is\(\.ch-jrow,\.ch-grow\)\{[^}]*box-shadow:inset 2px 0 0 var\(--accent\)/.test(l)));
  assert.ok(frost.some((l) => /\.row\.sel:is\(\.ch-jrow,\.ch-grow\):hover\{background:color-mix/.test(l)));
  // W-F4: thẻ env, thẻ rỗng kiểu nổi bật bằng token --fr-* (không mã màu, không SVG)
  assert.ok(frost.some((l) => l.includes('.ch-env,html[data-theme="frost"] .ch-jempty{') && l.includes('var(--fr-hi-grad)') && l.includes('var(--fr-hi-shadow)')));
  assert.ok(!/<svg|data:image\/svg/.test(css));
});

test('V2-CH (Frost giống zip, Authority 2026-12-15): thẻ nổi viền --fr-hi-border, vòng OK 48 không quầng, Approve build xanh lá đặc, Merge tím, icon theo theme (brandTheo)', () => {
  const css = fs.readFileSync(path.join(G, 'man/cho/trang/cho.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const frost = css.split('\n').filter((l) => l.includes('data-theme'));
  const co = (re, m) => assert.ok(frost.some((l) => re.test(l)), m);
  co(/\.ch-jempty\{border:1px solid var\(--fr-hi-border\)\}/, 'W1 thẻ rỗng viền tím đều 4 cạnh, không vạch đỉnh');
  co(/\.ch-env\{[^}]*border-top-color:var\(--fr-hi-border\)/, 'W8 thẻ env viền tím, giữ vạch trái env');
  assert.ok(!frost.some((l) => /\.ch-env\{[^}]*border-left/.test(l)), 'W8 vạch trái màu env giữ nguyên (màu mang nghĩa)');
  co(/\.ch-okring\{width:48px;height:48px;background:var\(--fr-ok-bg\);[^}]*box-shadow:none\}/, 'W2');
  co(/\.ch-bar:has\(\.ch-envtag\) \.btn\.ok\[data-apv\]\{background:var\(--ok\);border-color:var\(--ok\);color:var\(--ink-inv\)\}/, 'Approve build xanh lá đặc (người dùng chốt 2026-12-15)');
  co(/\.ch-grow \.btn\.primary\[data-act="merge"\],html\[data-theme="frost"\] \.ch-bar \.btn\.primary\[data-merge-sel\],html\[data-theme="frost"\] \.modal:has\(\.ch-mergebox\) \.modal-foot \.btn\.primary\{background:var\(--fr-merge\)/, 'Merge tím --fr-merge: nút hàng, nút Merge N của thanh chọn, nút trong hộp Merge');
  co(/\.ch-pips i\.on\{box-shadow:none\}/, 'bỏ quầng chấm duyệt');
  // W6: logo hãng qua brandTheo (Midnight ra đúng brand() cũ), vẽ lại khi đổi theme
  for (const k of ["brandTheo('gitlab', 16)", "brandTheo('jenkins', 16)", "brandTheo('gitlab', 15)", 'brandTheo(t, 36)']) assert.ok(SRC.includes(k), k);
  assert.ok(!/[^.\w]brand\(/.test(SRC.replace(/\/\/.*$/gm, '')), 'không gọi brand() trực tiếp');
  assert.match(SRC, /addEventListener\?\.\('jig-theme'/);
});

// ── Cỡ và nét icon ở Frost (AC-641): cascade thu nhỏ trên DOM giả (không có trình duyệt). Chỉ luật đặt lên chính svg (width, height, stroke-width) ở
// ui/ui.css (@layer ui) và man/cho/trang/cho.css (@layer man, thắng ui bất kể độ đặc hiệu, cau/pages.py): lớp → độ đặc hiệu → thứ tự. Tiền tố
// html[data-theme="frost"] chỉ áp khi theme là frost (cộng 0,1,1). Không có luật thì rơi về thuộc tính width/stroke-width của svg, không có nữa là
// 'auto' (trình duyệt vẽ 300×150).
const LUAT_SVG = (() => {
  const ra = [];
  [['ui/ui.css', 0], ['man/cho/trang/cho.css', 1]].forEach(([f, lop]) => {
    const css = fs.readFileSync(path.join(G, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const kb = {};
      for (const d of m[2].split(';')) { const [k, ...v] = d.split(':'); if (['width', 'height', 'stroke-width'].includes(k.trim())) kb[k.trim()] = v.join(':').trim(); }
      if (!Object.keys(kb).length) continue;
      for (let s of m[1].trim().split(/,(?![^(]*\))/)) {
        s = s.trim(); const frost = s.startsWith('html[data-theme="frost"] ');
        if (frost) s = s.slice(25);
        const cuoi = s.split(/[\s>]+/).pop();
        if (!/^(svg|circle)\b|^\.ico\b|^\.jk-ring\b/.test(cuoi)) continue;
        if (/:(hover|focus|active)/.test(s)) continue;
        const dh = [(s.match(/#[\w-]+/g) || []).length, (s.match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g) || []).length + (frost ? 1 : 0), (s.match(/(^|[\s>])[a-z][\w-]*/g) || []).length + (frost ? 1 : 0)];
        ra.push({ s, frost, lop, dh, thu: ra.length, kb });
      }
    }
  });
  return ra;
})();
const doSvg = (el, theme) => {
  const ap = LUAT_SVG.filter((r) => (!r.frost || theme === 'frost') && el.matches(r.s))
    .sort((a, b) => a.lop - b.lop || a.dh[0] - b.dh[0] || a.dh[1] - b.dh[1] || a.dh[2] - b.dh[2] || a.thu - b.thu);
  const lay = (k) => {
    const r = ap.filter((x) => k in x.kb).pop();
    if (r) return r.kb[k];
    const a = el.getAttribute(k);
    return k === 'stroke-width' ? a || '' : a ? a + 'px' : 'auto';
  };
  return { w: lay('width'), h: lay('height'), net: lay('stroke-width') };
};
// Chỗ của svg: lớp của tới 3 tổ tiên gần nhất có lớp, đủ để đọc bảng
const lopCua = (n) => '.' + n.getAttribute('class').trim().split(/\s+/).join('.');
const choSvg = (el) => {
  const ra = [];
  for (let p = el.parentNode; p && ra.length < 3 && p.tagName !== 'MAIN'; p = p.parentNode) if (p.getAttribute && p.getAttribute('class')) ra.unshift(lopCua(p));
  return ra.join(' > ') + ' > svg' + (el.getAttribute('class') ? lopCua(el) : '');
};
// Mọi cảnh có icon của màn: tab Jenkins có hàng (UAT), env rỗng có nút nhảy env (PT), Jenkins không env, tab GitLab có MR (Merge, Close),
// GitLab rỗng kèm dòng info của .ch-other, danh sách việc ở workspace khác mở (.ch-orow có .ch-age, .ch-act)
async function bangIcon(t, theme) {
  const bang = [];
  const thu = (s) => s.$$('#view svg').forEach((el) => bang.push({ cho: choSvg(el), el, ...doSvg(el, theme) }));
  let s = await mo(t, { theme, dap: { '/cho/doc': DOC() } }); thu(s);
  bam(s.$('.ch-envseg [data-env=PT]')); await ngat();
  assert.ok(s.$('.ch-okring svg') && s.$('[data-goenv] svg'), 'env rỗng: vòng OK, nút nhảy env'); thu(s); t.mock.timers.reset();
  s = await mo(t, { theme, dap: { '/cho/doc': DOC({ envs: [], build: [], dem: 2 }) } });
  assert.ok(s.$('.ch-empty svg'), 'Jenkins rỗng: icon thẻ rỗng'); thu(s); t.mock.timers.reset();
  s = await mo(t, { theme, hash: '#cho/gitlab', dap: { '/cho/doc': DOC() } });
  assert.ok(nutMr(s, 'cfm-api !1', 'close').querySelector('svg'), 'tab GitLab có MR: nút Merge, Close'); thu(s); t.mock.timers.reset();
  s = await mo(t, { theme, hash: '#cho/gitlab', dap: { '/cho/doc': DOC({ mr: [], dem: 3, ngoai: { ds: [], dem: 0, loi: ['Pay'], dang_doc: [] } }) } });
  assert.ok(s.$('.ch-other>svg') && s.$('.ch-empty svg'), 'info của .ch-other, icon thẻ rỗng GitLab'); thu(s); t.mock.timers.reset();
  globalThis.WS_DS = [{ ma: 'w1', ten: 'CFM', du_an: ['cfm'] }, { ma: 'w2', ten: 'Pay', du_an: ['pay'] }];
  try {
    const ds = [{ loai: 'build', du_an: 'pay', ten: 'Pay Core', url: 'https://jk/p/1/', id: 'i', env: 'PREPROD', repo: 'pay-api', so: 9, ai: 'An Vo', luc: NOW - 5 * 6e4, rc_tag: 'v2', image_tag: '' }];
    s = await mo(t, { theme, dap: { '/cho/doc': DOC({ ngoai: { ds, dem: 1, loi: [], dang_doc: [] } }) } });
    bam(s.$('.ch-other [data-other]'));
    assert.ok(s.$('.ch-orow .ch-age svg') && s.$('.ch-orow .ch-act svg'), 'hàng việc ở workspace khác'); thu(s); t.mock.timers.reset();
  } finally { globalThis.WS_DS = undefined; }
  return bang;
}

// Vai của svg trong màn (thứ tự kiểm quan trọng: vai cụ thể trước .btn chung)
const vaiSvg = (el) => {
  const c = (q) => el.closest(q);
  if (c('.page-head .brand-badge')) return 'huy-hieu';
  if (el.matches('.jk-ring')) return 'live-ring';
  for (const [q, v] of [['.jk-step', 'step'], ['.tabs', 'tab'], ['.ch-okring', 'okring'], ['.ch-empty', 'empty'], ['.ch-age', 'age'], ['.ch-act', 'act'], ['.ch-jempty .btn', 'jempty-btn']]) if (c(q)) return v;
  if (el.parentNode && el.parentNode.matches('.ch-other')) return 'info';
  const b = c('.btn');
  return b ? (b.classList.contains('sm') ? 'btn-sm' : 'btn') : 'khac';
};
// Bảng Midnight lấy từ cho.css trước khi thêm luật icon Frost (2026-12-15). «auto»: không luật nào ghim cỡ (info của .ch-other ở Midnight vẫn vậy, ngoài AC)
const MIDNIGHT_ICON = ['act 13px 1.8', 'age 13px 1.8', 'btn 15px 1.8', 'btn-sm 15px ', 'btn-sm 15px 1.8', 'empty 36px ', 'huy-hieu auto 1.8', 'info auto 1.8', 'jempty-btn 13px 1.8',
  'live-ring 16px ', 'okring 24px 2.4', 'step 11px ', 'step 11px 1.8', 'tab 12px ', 'tab 16px '];
const tomBang = (bang) => [...new Set(bang.map((x) => `${vaiSvg(x.el)} ${x.w} ${x.net}`))].sort();

test('AC-651 Icon Frost: mọi svg của màn có cỡ thuộc {12, 15, 16, 20} px, nét 1.8; miễn .btn thường và icon tab 18, huy hiệu đầu trang 24, vòng liveChip (phần chung); Midnight giữ nguyên', async (t) => {
  // Frost: cỡ theo vai (người dùng chốt 2026-12-15): clock 12, nút nhỏ 15, info 16, vòng OK và thẻ rỗng 20
  const MUON = { age: 12, step: 12, act: 15, 'jempty-btn': 15, 'btn-sm': 15, info: 16, okring: 20, empty: 20, btn: 18, tab: 18, 'huy-hieu': 24 };
  const fr = await bangIcon(t, 'frost');
  const vai = new Set(fr.map((x) => vaiSvg(x.el)));
  for (const v of ['age', 'act', 'jempty-btn', 'btn-sm', 'info', 'okring', 'empty']) assert.ok(vai.has(v), 'cảnh thử phủ vai ' + v);
  for (const x of fr) {
    const v = vaiSvg(x.el);
    if (v === 'live-ring') continue; // ui/jig.js liveChip, stroke 2.6 ở ui.css: phần chung, giữ
    assert.ok(v in MUON, 'svg chưa có vai: ' + x.cho);
    assert.equal(x.w, MUON[v] + 'px', `${x.cho}: rộng`); assert.equal(x.h, MUON[v] + 'px', `${x.cho}: cao`);
    if (!['btn', 'tab', 'huy-hieu'].includes(v)) assert.ok([12, 15, 16, 20].includes(MUON[v]));
    assert.equal(x.net, '1.8', `${x.cho}: nét`);
  }
  // Midnight: bảng (vai, cỡ, nét) như trước khi thêm luật Frost
  t.mock.timers.reset();
  assert.deepEqual(tomBang(await bangIcon(t, '')), MIDNIGHT_ICON);
});

// ── AC-738 (C-P1, tech-debt 2026-12-22): MR vừa Merge, Close từ Waiting không hiện lại do lượt /cho/doc cũ về sau lúc ghi ──
// Lượt đọc giữ ở promise (q.giu), nhả bằng q.nha(doc): dựng đúng khe «lượt bắt đầu trước lúc ghi, về sau lúc ghi», không trễ thật.
// Tầng: check (node --test, đồng hồ giả). Đảm bảo: danh sách, số tab GitLab, rail, Dock không đếm lại MR mình vừa xử lý; MR mở lại thì hiện lại.
const MR3 = (o = {}) => MR(3, { gop: 'mergeable', nguoi_duyet: ['a', 'b'], ...o });
const MR4 = (o = {}) => MR(4, { gop: 'mergeable', nguoi_duyet: ['a', 'b'], ...o });
const docMr = (mr, o = {}) => DOC({ mr, ...o });
async function moMr(t, dap = {}, mr = [MR(1), MR3()]) {
  const q = { tra: docMr(mr), giu: false, nha: null };
  const s = await mo(t, { hash: '#cho/gitlab', dap: { '/cho/doc': () => (q.giu ? (q.giu = false, new Promise((r) => { q.nha = (v) => r(JSON.parse(JSON.stringify(v))); })) : JSON.parse(JSON.stringify(q.tra))), ...dap } });
  // đọc lại ngay bằng nút Refresh (poller.now), có thể giữ lượt đó
  q.doc = async (giu = false) => { q.giu = giu; window.JIG.cho.refresh(); await ngat(); await ngat(); };
  q.hien = (iid) => !!hangMr(s, `cfm-api !${iid}`);
  q.so = () => [s.txt('[data-n=gitlab]'), S.rail.at(-1), S.dock.at(-1)];
  return { s, q };
}
// Bấm nút trên hàng rồi nút cuối của hộp xác nhận; chờ hàng trượt ra (LEAVE_MS)
async function lam(t, s, iid, act) {
  bam(nutMr(s, `cfm-api !${iid}`, act)); await ngat();
  bam(s.$$('.modal').at(-1).querySelectorAll('.modal-foot .btn').at(-1)); await ngat(); await ngat(); await ngat();
  t.mock.timers.tick(420); await ngat(); await ngat();
}

test('AC-738 Merge từ Waiting: lượt /cho/doc bắt đầu trước lúc merge, về sau lúc merge vẫn mang !3 → !3 không hiện lại, số tab, rail, Dock không tăng lại', async (t) => {
  const { s, q } = await moMr(t, { '/cho/mr/gop': { ok: true, ten: 'cfm-api !3', dich: 'main' } });
  assert.ok(q.hien(3)); assert.deepEqual(q.so(), ['2', '5', '5'], 'trước: 2 MR + 3 build');
  await q.doc(true); // lượt chậm đang bay, mang !3
  await lam(t, s, 3, 'merge');
  assert.ok(!q.hien(3), 'merge xong: hàng rời'); assert.equal(posts('/cho/mr/gop').length, 1);
  q.nha(docMr([MR(1), MR3()])); await ngat(); await ngat(); await ngat();
  assert.ok(!q.hien(3), 'lượt cũ về sau lúc merge: !3 không hiện lại');
  assert.ok(q.hien(1), 'MR khác vẫn hiện');
  assert.deepEqual(q.so(), ['1', '4', '4'], 'số tab GitLab, rail, Dock không đếm lại !3');
  // lượt kế (đệm cũ) vẫn còn !3, không lỗi: vẫn giấu
  await q.doc(); assert.ok(!q.hien(3)); assert.deepEqual(q.so(), ['1', '4', '4']);
});

test('AC-738 Close từ Waiting: lượt /cho/doc cũ về sau lúc đóng vẫn mang !3 → !3 không hiện lại', async (t) => {
  const { s, q } = await moMr(t, { '/cho/mr/dong': { ok: true } });
  await q.doc(true);
  await lam(t, s, 3, 'close');
  assert.ok(!q.hien(3)); assert.equal(posts('/cho/mr/dong').length, 1);
  q.nha(docMr([MR(1), MR3()])); await ngat(); await ngat(); await ngat();
  assert.ok(!q.hien(3), 'lượt cũ về sau lúc đóng: !3 không hiện lại');
  assert.deepEqual(q.so(), ['1', '4', '4']);
});

test('AC-738 không giấu mãi: lượt đọc không còn !3 rồi lượt sau có lại !3 (mở lại trên web) → !3 hiện lại, số tăng', async (t) => {
  const { s, q } = await moMr(t, { '/cho/mr/dong': { ok: true } });
  await q.doc(true); await lam(t, s, 3, 'close');
  q.nha(docMr([MR(1), MR3()])); await ngat(); await ngat(); await ngat();
  assert.ok(!q.hien(3));
  q.tra = docMr([MR(1)]); await q.doc();
  assert.ok(!q.hien(3)); assert.deepEqual(q.so(), ['1', '4', '4']);
  q.tra = docMr([MR(1), MR3()]); await q.doc();
  assert.ok(q.hien(3), 'MR mở lại: hiện lại'); assert.deepEqual(q.so(), ['2', '5', '5']);
});

test('AC-738 lượt cũ mang lỗi GitLab: !3 không hiện; lượt sau không lỗi mà còn !3 (đệm cũ) vẫn giấu — lỗi GitLab không xoá tập đã xong', async (t) => {
  const loi = [{ du_an: 'cfm', ten: 'ClassForMe', nguon: 'GitLab', kieu: 'mang', loi: 'GitLab cannot be reached.', doc_luc: '09:58' }];
  const { s, q } = await moMr(t, { '/cho/mr/gop': { ok: true, ten: 'cfm-api !3', dich: 'main' } });
  await q.doc(true); await lam(t, s, 3, 'merge');
  q.nha(docMr([MR(1), MR3()], { loi, dem: '?' })); await ngat(); await ngat(); await ngat();
  assert.ok(!q.hien(3), 'lượt lỗi GitLab: giữ phần MR cũ, không có !3');
  q.tra = docMr([MR(1), MR3()]); await q.doc();
  assert.ok(!q.hien(3), 'lượt không lỗi còn !3 (đệm cũ): vẫn giấu'); assert.deepEqual(q.so(), ['1', '4', '4']);
});

test('AC-738 Merge lỗi: hàng ở lại, toast lỗi; lượt đọc sau vẫn hiện !3 (MR lỗi không vào tập đã xong)', async (t) => {
  const { s, q } = await moMr(t, { '/cho/mr/gop': { ok: false, loi: 'GitLab refused. Nothing was merged.' } });
  await q.doc(true); await lam(t, s, 3, 'merge');
  assert.ok(q.hien(3), 'merge lỗi: hàng ở lại');
  assert.ok(toasts(s).some((x) => x.startsWith('cfm-api !3: GitLab refused')), toasts(s).join(' | '));
  q.nha(docMr([MR(1), MR3()])); await ngat(); await ngat(); await ngat();
  assert.ok(q.hien(3)); assert.deepEqual(q.so(), ['2', '5', '5']);
  await q.doc(); assert.ok(q.hien(3));
});

test('AC-738 lô hai MR, một Close lỗi: lượt cũ về sau chỉ giấu MR đóng được, MR lỗi vẫn hiện', async (t) => {
  const { s, q } = await moMr(t, { '/cho/mr/dong': (u, o) => (JSON.parse(o.body).iid === 4 ? { loi: 'GitLab refused. Nothing was closed.' } : { ok: true }) }, [MR(1), MR3(), MR4()]);
  [3, 4].forEach((i) => tich(hangMr(s, `cfm-api !${i}`).querySelector('[data-c]'), true)); await ngat();
  await q.doc(true);
  bam(s.$('[data-close-sel]')); await ngat();
  bam(s.$$('.modal').at(-1).querySelectorAll('.modal-foot .btn').at(-1)); await ngat(); await ngat(); await ngat();
  t.mock.timers.tick(420); await ngat(); await ngat();
  assert.deepEqual(posts('/cho/mr/dong').map((p) => p.body.iid).sort(), [3, 4]);
  q.nha(docMr([MR(1), MR3(), MR4()])); await ngat(); await ngat(); await ngat();
  assert.ok(!q.hien(3), 'MR đóng được: không hiện lại'); assert.ok(q.hien(4), 'MR lỗi: vẫn hiện');
  assert.deepEqual(q.so(), ['2', '5', '5']);
});

test('AC-738 đang gửi Merge (cầu chưa trả): chạm mốc 45 s mà poller không đọc /cho/doc; trả xong thì đọc lại theo chu kỳ', async (t) => {
  let xong = null;
  const { s, q } = await moMr(t, { '/cho/mr/gop': () => new Promise((r) => { xong = () => r({ ok: true, ten: 'cfm-api !3', dich: 'main' }); }) });
  const n0 = posts('/cho/doc').length;
  bam(nutMr(s, 'cfm-api !3', 'merge')); await ngat();
  bam(s.$$('.modal').at(-1).querySelectorAll('.modal-foot .btn').at(-1)); await ngat(); await ngat();
  assert.ok(xong, 'đang gửi /cho/mr/gop');
  for (let i = 0; i < 3; i++) { t.mock.timers.tick(45_000); await ngat(); }
  assert.equal(posts('/cho/doc').length, n0, 'đang gửi: poller không đọc');
  xong(); await ngat(); await ngat(); t.mock.timers.tick(420); await ngat(); await ngat();
  assert.ok(!q.hien(3));
  t.mock.timers.tick(45_000); await ngat(); await ngat();
  assert.ok(posts('/cho/doc').length > n0, 'gửi xong: đọc lại theo chu kỳ');
  assert.ok(!q.hien(3), 'lượt đọc sau (đệm cũ còn !3) vẫn không hiện lại');
});

test('AC-738 đọc nền ?nen=1 khi Waiting không hiện: lượt cũ về sau lúc merge không đẩy số rail, Dock lên lại', async (t) => {
  const { s, q } = await moMr(t, { '/cho/mr/gop': { ok: true, ten: 'cfm-api !3', dich: 'main' } });
  await lam(t, s, 3, 'merge');
  assert.deepEqual(q.so(), ['1', '4', '4']);
  const rects = Phan.prototype.getClientRects;
  Phan.prototype.getClientRects = function () { return []; };
  try {
    q.giu = true; const n0 = posts('/cho/doc').length;
    t.mock.timers.tick(45_000); await ngat(); await ngat();
    assert.deepEqual(posts('/cho/doc').slice(n0).map((c) => c.u), ['/cho/doc?nen=1']);
    q.nha(docMr([MR(1), MR3()])); await ngat(); await ngat(); await ngat();
    assert.equal(S.rail.at(-1), '4', 'rail không đếm lại !3'); assert.equal(S.dock.at(-1), '4', 'Dock không đếm lại !3');
  } finally { Phan.prototype.getClientRects = rects; }
});

// ── AC-773: mỗi thao tác trên một hàng MR là của đúng MR đó; hai MR cùng «repo !số» thì hàng, hộp, toast nêu cả đường repo ──
// Tầng: check (đồng hồ giả, dưới 1 giây). MR nhận ra bằng pid trong lời gửi và bằng tên trên màn, không bằng khoá trong mã.
const phut = (n) => new Date(NOW - n * 6e4).toISOString();
const nhomMr = (nhom, pid, o = {}) => MR3({ pid, repo: 'api', sha: 'sha-' + pid, url: `https://gl/${nhom}/api/-/merge_requests/3`, ...o });
const mrA = (o) => nhomMr('team-a', 101, { luc: phut(90), ...o }), mrB = (o) => nhomMr('team-b', 202, { luc: phut(60), ...o }), mrC = (o) => nhomMr('team-c', 303, { luc: phut(30), ...o });
const TEN_A = 'team-a/api !3', TEN_B = 'team-b/api !3', TEN_C = 'team-c/api !3', GUI_OK = { '/cho/mr/gop': { ok: true }, '/cho/mr/dong': { ok: true } };
const HAI_DU_AN = { du_an: [{ ma: 'cfm', ten: 'ClassForMe' }, { ma: 'pay', ten: 'Pay' }] };
const tenHang = (s) => s.$$('label.ch-grow').map(tenMr);
const daTich = (s) => s.$$('label.ch-grow').filter((r) => r.querySelector('[data-c]').checked).map(tenMr);
const tieuDe = (s) => s.$$('.modal h2').at(-1).textContent;
// Các lời gửi theo thứ tự. vd Merge MR pid 202 ở Project cfm → [['gop', 202, 'cfm']]
const daGui = () => S.calls.filter((c) => c.u.startsWith('/cho/mr/')).map((c) => [c.u.slice(8), c.body.pid, c.o.headers['X-Jig-Project']]);
const dongY = async (t, s) => { bam(s.$$('.modal').at(-1).querySelectorAll('.modal-foot .btn').at(-1)); await ngat(12); t.mock.timers.tick(420); await ngat(8); };
const luot45 = async (t) => { t.mock.timers.tick(45_000); await ngat(12); };

for (const [act, loi, chu] of [['merge', 'gop', 'Merge'], ['close', 'dong', 'Close']]) {
  test(`AC-773 ${chu} ở từng hàng của ba MR cùng nhãn: hộp nêu và gửi đúng MR của hàng đó, hai hàng kia ở lại, toast nêu đúng tên`, async (t) => {
    for (const [ten, pid] of [[TEN_A, 101], [TEN_B, 202], [TEN_C, 303]]) {
      const { s, q } = await moMr(t, GUI_OK, [mrA(), mrB(), mrC()]);
      assert.deepEqual(tenHang(s), [TEN_A, TEN_B, TEN_C]);
      bam(nutMr(s, ten, act)); await ngat(); assert.ok(tieuDe(s).startsWith(`${chu} ${ten}`), tieuDe(s));
      await dongY(t, s); assert.deepEqual(daGui(), [[loi, pid, 'cfm']]);
      assert.deepEqual(tenHang(s), [TEN_A, TEN_B, TEN_C].filter((x) => x !== ten)); assert.equal(q.so()[0], '2');
      assert.ok(toasts(s).some((x) => x.includes(ten)), toasts(s).join(' | ')); t.mock.timers.reset();
    }
  });
}

test('AC-773 lô: chỉ hàng được tích mới được chọn và gửi; hộp liệt kê từng tên; MR hỏng ở lại, còn tích, câu lỗi nêu đúng tên', async (t) => {
  const { s, q } = await moMr(t, { '/cho/mr/dong': (u, o) => (JSON.parse(o.body).pid === 303 ? { loi: 'GitLab refused.' } : { ok: true }) }, [mrA(), mrB(), mrC()]);
  for (const x of [TEN_B, TEN_C]) { tich(hangMr(s, x).querySelector('[data-c]'), true); await ngat(); }
  assert.deepEqual(daTich(s), [TEN_B, TEN_C]); assert.equal(s.txt('.ch-bar>span'), '2 of 3 selected');
  bam(s.$('[data-close-sel]')); await ngat(); assert.deepEqual(s.$$('.modal .ch-ul b').map((b) => b.textContent), [TEN_B, TEN_C]);
  await dongY(t, s); assert.deepEqual(daGui().map((x) => x[1]), [202, 303]);
  assert.deepEqual(tenHang(s), [TEN_A, TEN_C]); assert.deepEqual(daTich(s), [TEN_C]); assert.equal(q.so()[0], '2');
  assert.ok(toasts(s).some((x) => x.startsWith(TEN_C + ': GitLab refused')), toasts(s).join(' | '));
});

test('AC-773 xong một MR: MR cùng nhãn còn lại vẫn hiện, về tên ngắn, bấm tiếp được; lượt đọc cũ không đưa MR đã xong trở lại', async (t) => {
  const { s, q } = await moMr(t, GUI_OK, [mrA(), mrB()]);
  await q.doc(true); bam(nutMr(s, TEN_A, 'merge')); await ngat(); await dongY(t, s);
  q.nha(docMr([mrA(), mrB()])); await ngat(12); assert.deepEqual(tenHang(s), ['api !3']); assert.equal(q.so()[0], '1');
  bam(nutMr(s, 'api !3', 'close')); await ngat(); await dongY(t, s); assert.deepEqual(daGui(), [['gop', 101, 'cfm'], ['dong', 202, 'cfm']]);
});

test('AC-773 hộp đang mở mà bảng đọc lại (MR cùng nhãn vào, MR của hộp hay MR cùng nhãn rời danh sách): vẫn gửi MR của hàng đã bấm, toast nêu đúng tên', async (t) => {
  for (const [truoc, sau] of [[[mrB()], [mrA(), mrB()]], [[mrA(), mrB()], [mrA()]], [[mrA(), mrB()], [mrB()]]]) {
    const { s, q } = await moMr(t, GUI_OK, truoc);
    await q.doc(true); bam(s.$$('label.ch-grow').at(-1).querySelector('[data-act=merge]')); await ngat();
    q.nha(docMr(sau)); await ngat(12); await dongY(t, s);
    assert.deepEqual(daGui(), [['gop', 202, 'cfm']]); assert.ok(toasts(s).some((x) => x.includes(TEN_B)), toasts(s).join(' | ')); t.mock.timers.reset();
  }
});

test('AC-773 ô tích đi theo MR: MR cùng nhãn vào sau thì không được tích, MR đã tích vẫn tích và là MR được gửi', async (t) => {
  const { s, q } = await moMr(t, GUI_OK, [mrA()]);
  tich(s.$('label.ch-grow [data-c]'), true); await ngat();
  q.tra = docMr([mrB(), mrA()]); await luot45(t); assert.deepEqual(tenHang(s), [TEN_A, TEN_B]); assert.deepEqual(daTich(s), [TEN_A]);
  bam(s.$('[data-merge-sel]')); await ngat(); assert.equal(tieuDe(s), 'Merge ' + TEN_A); await dongY(t, s); assert.deepEqual(daGui(), [['gop', 101, 'cfm']]);
});

test('AC-773 MR trên màn được thay bằng MR khác cùng nhãn: lượt đọc 45 giây vẽ MR mới, không tích sẵn', async (t) => {
  const { s, q } = await moMr(t, GUI_OK, [mrA({ tieu_de: 'viec A' })]);
  tich(s.$('label.ch-grow [data-c]'), true); await ngat(); q.tra = docMr([mrB({ tieu_de: 'viec B' })]); await luot45(t);
  assert.equal(s.txt('label.ch-grow .ch-title'), 'viec B'); assert.deepEqual(daTich(s), []);
});

test('AC-773 ⌘A từ hàng thứ hai của hai MR cùng nhãn: chọn cả hai, focus về đúng hàng đó', async (t) => {
  const { s } = await moMr(t, {}, [mrA(), mrB()]);
  const c = hangMr(s, TEN_B).querySelector('[data-c]'); c.focus(); cmdA(s, c);
  assert.deepEqual(daTich(s), [TEN_A, TEN_B]); assert.equal(tenMr(s.doc.activeElement.closest('label.ch-grow')), TEN_B);
});

test('AC-773 tên trên màn: chỉ MR cùng nhãn mới thêm đường repo; không có link thì nêu số Project; ký tự lạ được escape', async (t) => {
  for (const [ds, muon] of [
    [[mrA({ repo: 'web' }), mrB(), mrC({ iid: 4 })], ['web !3', 'api !3', 'api !4']],
    [[mrA({ url: '' })], ['api !3']],
    [[mrA({ url: 'https://gl/x/core/api/-/merge_requests/3' }), mrB({ url: 'https://gl/y/core/api/-/merge_requests/3' })], ['x/core/api !3', 'y/core/api !3']],
    [[mrA({ url: '' }), mrB()], ['api (project 101) !3', TEN_B]],
    [[mrA({ iid: '3', pid: '101' }), mrB()], [TEN_A, TEN_B]],
    [[mrA({ url: 'https://gl/<i>x</i>/api/-/merge_requests/3' }), mrB()], ['<i>x</i>/api !3', TEN_B]],
  ]) {
    const { s } = await moMr(t, {}, ds); assert.deepEqual(tenHang(s), muon);
    assert.deepEqual(s.$$('label.ch-grow [data-c]').map((c) => c.getAttribute('aria-label')), muon.map((x) => 'Select ' + x)); t.mock.timers.reset();
  }
});

test('AC-773 một MR đọc từ hai Project: một hàng, dữ liệu của bản mới hơn, Project và tên repo của Project đứng trước; xong thì rời hẳn', async (t) => {
  const pay = { du_an: 'pay', ten: 'Pay' };
  for (const [cu, moi] of [[{ repo: 'api' }, { repo: 'pay-api', ...pay }], [{ repo: 'pay-api', ...pay }, { repo: 'api' }]]) {
    const { s, q } = await moMr(t, GUI_OK, []);
    q.tra = docMr([mrA({ ...cu, sha: 'sha-cu', pipeline: 'failed' }), mrA({ ...moi, sha: 'sha-moi', luc: phut(5) })], HAI_DU_AN); await q.doc();
    assert.deepEqual(tenHang(s), ['api !3']); assert.equal(q.so()[0], '1');
    bam(nutMr(s, 'api !3', 'merge')); await ngat(); await dongY(t, s);
    assert.deepEqual(daGui(), [['gop', 101, 'cfm']]); assert.equal(posts('/cho/mr/gop')[0].body.sha, 'sha-moi');
    q.tra = docMr([mrA(pay)], HAI_DU_AN); await q.doc(); assert.deepEqual(tenHang(s), []); assert.equal(q.so()[0], '0'); t.mock.timers.reset();
  }
});

test('AC-773 hai MR cùng nhãn ở hai Project: gửi kèm Project của đúng MR đó', async (t) => {
  const { s, q } = await moMr(t, GUI_OK, []);
  q.tra = docMr([mrA(), mrB({ du_an: 'pay', ten: 'Pay' })], HAI_DU_AN); await q.doc();
  bam(nutMr(s, TEN_B, 'close')); await ngat(); await dongY(t, s); assert.deepEqual(daGui(), [['dong', 202, 'pay']]);
});

// ── AC-786: Merge ở Waiting theo pipeline và commit đang hiện; bảng trạng thái dùng chung với cho_duyet.py (nút và cầu nói cùng một câu) ──
// Tầng: check (đồng hồ giả, dưới 1 giây).
const BANG_PIPELINE = JSON.parse(fs.readFileSync(path.join(__dirname, 'bang_pipeline.json'), 'utf8'));
const nutGop = (s, ten) => { const b = nutMr(s, ten, 'merge'); return b.hasAttribute('disabled') ? b.parentNode.getAttribute('data-tip') : ''; };
const tichMr = async (s, ...ds) => { for (const x of ds) { tich(hangMr(s, x).querySelector('[data-c]'), true); await ngat(); } };
const gocCommit = (s) => toasts(s).filter((x) => /new commits arrived/.test(x));

test('AC-786 bảng trạng thái pipeline: nút Merge khoá hay mở, câu ở nút, chữ ở cột Pipeline; Close luôn mở; MR không có pipeline merge được', async (t) => {
  for (const { trang_thai: tt, cau, cot } of BANG_PIPELINE) {
    const { s } = await moMr(t, GUI_OK, [mrA({ pipeline: tt })]);
    assert.equal(nutGop(s, 'api !3'), cau, String(tt)); assert.equal(s.txt('label.ch-grow .gl-pipe'), cot, String(tt)); assert.ok(!nutMr(s, 'api !3', 'close').hasAttribute('disabled'));
    if (!cau) { bam(nutMr(s, 'api !3', 'merge')); await ngat(); await dongY(t, s); assert.deepEqual(daGui(), [['gop', 101, 'cfm']], String(tt)); }
    t.mock.timers.reset();
  }
});

test('AC-786 lượt đọc 45 giây chỉ đổi pipeline: nút khoá rồi mở theo dữ liệu mới, ô tích giữ, nút lô đổi số, focus ở đúng nút; không đổi gì thì không vẽ lại', async (t) => {
  const { s, q } = await moMr(t, GUI_OK, [mrA(), mrB()]); await tichMr(s, TEN_A, TEN_B); assert.equal(s.txt('[data-merge-sel]'), 'Merge 2');
  nutMr(s, TEN_B, 'close').focus(); q.tra = docMr([mrA({ pipeline: 'failed' }), mrB()]); await luot45(t);
  assert.equal(nutGop(s, TEN_A), 'Pipeline failed'); assert.deepEqual(daTich(s), [TEN_A, TEN_B]); assert.equal(s.txt('[data-merge-sel]'), 'Merge 1');
  assert.ok(s.doc.activeElement === nutMr(s, TEN_B, 'close'), 'focus ở nút Close vừa vẽ lại của đúng hàng');
  const hang = hangMr(s, TEN_A); await luot45(t); assert.ok(hangMr(s, TEN_A) === hang, 'dữ liệu không đổi: giữ nguyên bảng');
  q.tra = docMr([mrA(), mrB()]); await luot45(t); assert.equal(nutGop(s, TEN_A), ''); assert.equal(s.txt('[data-merge-sel]'), 'Merge 2');
});

test('AC-786 đọc nền lúc màn ẩn: mở lại màn thì nút đã theo pipeline mới', async (t) => {
  const { s, q } = await moMr(t, GUI_OK, [mrA()]); const rects = Phan.prototype.getClientRects; Phan.prototype.getClientRects = function () { return []; };
  try { q.tra = docMr([mrA({ pipeline: 'running' })]); await luot45(t); } finally { Phan.prototype.getClientRects = rects; }
  window.JIG.screens.cho.show(); assert.equal(nutGop(s, 'api !3'), 'Pipeline must pass (running)', 'vẽ ngay lúc mở lại, không đợi lượt đọc kế');
});

test('AC-786 ô tích giữ đúng commit: commit đổi (lượt 45 giây, Refresh, hay rời danh sách rồi quay lại) thì bỏ tích MR đó và nói ra; lô chỉ gửi MR còn tích', async (t) => {
  const moi = docMr([mrA({ sha: 'moi' }), mrB()]);
  for (const cach of [async (q) => { q.tra = moi; await luot45(t); }, async (q) => { q.tra = moi; await q.doc(); }, async (q) => { q.tra = docMr([mrB()]); await luot45(t); q.tra = moi; await luot45(t); }]) {
    const { s, q } = await moMr(t, GUI_OK, [mrA(), mrB()]); const all = s.$('[data-all]'); all.checked = true; all.onchange(); await ngat(); await cach(q);
    assert.deepEqual(daTich(s), [TEN_B]); assert.equal(gocCommit(s).length, 1); assert.ok(gocCommit(s)[0].startsWith(TEN_A));
    bam(s.$('[data-merge-sel]')); await ngat(); await dongY(t, s); assert.deepEqual(posts('/cho/mr/gop').map((c) => c.body.sha), ['sha-202']); t.mock.timers.reset();
  }
});

test('AC-786 lượt đọc lỗi GitLab: ô tích giữ nguyên, không báo commit mới', async (t) => {
  const { s, q } = await moMr(t, GUI_OK, [mrA()]); await tichMr(s, 'api !3');
  q.tra = docMr([], { loi: [{ du_an: 'cfm', ten: 'ClassForMe', nguon: 'GitLab', kieu: 'mang', loi: 'GitLab cannot be reached.', doc_luc: '09:58' }] }); await luot45(t);
  assert.deepEqual(daTich(s), ['api !3']); assert.deepEqual(gocCommit(s), []);
});

test('AC-786 commit đổi trong lúc hộp Merge đang mở: không gửi MR đó, nêu tên kèm lý do; MR khác trong lô vẫn đi; bấm lại thì gửi commit đang hiện', async (t) => {
  for (const lo of [false, true]) {
    const { s, q } = await moMr(t, GUI_OK, [mrA(), mrB()]); if (lo) await tichMr(s, TEN_A, TEN_B);
    await q.doc(true); bam(lo ? s.$('[data-merge-sel]') : nutMr(s, TEN_A, 'merge')); await ngat();
    q.nha(docMr([mrA({ sha: 'moi' }), mrB()])); await ngat(12); await dongY(t, s);
    assert.deepEqual(daGui().map((x) => x[1]), lo ? [202] : []); assert.ok(toasts(s).some((x) => x.startsWith(TEN_A + ': New commits arrived')), toasts(s).join(' | '));
    const con = lo ? 'api !3' : TEN_A; bam(nutMr(s, con, 'merge')); await ngat(); await dongY(t, s); assert.equal(posts('/cho/mr/gop').at(-1).body.sha, 'moi'); t.mock.timers.reset();
  }
});

test('AC-786 lô có MR bị cầu từ chối vì pipeline: các MR khác vẫn đi, câu lỗi nêu đúng tên, MR đó ở lại', async (t) => {
  const { s } = await moMr(t, { '/cho/mr/gop': (u, o) => (JSON.parse(o.body).pid === 202 ? { loi: 'Pipeline failed' } : { ok: true }) }, [mrA(), mrB(), mrC()]);
  await tichMr(s, TEN_A, TEN_B, TEN_C); bam(s.$('[data-merge-sel]')); await ngat(); await dongY(t, s);
  assert.deepEqual(daGui().map((x) => x[1]), [101, 202, 303]); assert.deepEqual(tenHang(s), ['api !3']); assert.ok(toasts(s).includes(TEN_B + ': Pipeline failed'), toasts(s).join(' | '));
});

test('AC-786 bảng tự vẽ lại: focus ở link của hàng, nút của hàng, thanh lô vẫn đúng chỗ, kể cả khi thêm, bớt hàng; Merge vừa bị khoá thì về ô tích; ngoài bảng thì không bị kéo vào', async (t) => {
  const X = (iid, o = {}) => MR(iid, { gop: 'mergeable', nguoi_duyet: ['a', 'b'], luc: phut(100 - iid), ...o }), T2 = 'cfm-api !2', hang = (s) => hangMr(s, T2);
  const cho = [(s) => hang(s).querySelector('a'), (s) => hang(s).querySelector('[data-c]'), (s) => nutMr(s, T2, 'merge'), (s) => nutMr(s, T2, 'close'), (s) => s.$('.ch-bar [data-all]'), (s) => s.$('.ch-bar a'), (s) => s.$('[data-merge-sel]'), (s) => s.$('[data-close-sel]')];
  const luot = { 'hàng khác đổi pipeline': [X(1, { pipeline: 'failed' }), X(2), X(3)], 'thêm hàng đứng trước': [X(0), X(1), X(2), X(3)], 'hàng trước rời đi': [X(2), X(3)] };
  const chay = async (tim, ds) => { const { s, q } = await moMr(t, GUI_OK, [X(1), X(2), X(3)]); await tichMr(s, T2, 'cfm-api !3'); const cu = tim(s); cu.focus(); q.tra = docMr(ds); await luot45(t); t.mock.timers.reset(); return { s, cu, f: s.doc.activeElement }; };
  for (const [ten, ds] of Object.entries(luot)) for (const [i, tim] of cho.entries()) { const { s, cu, f } = await chay(tim, ds); assert.ok(tim(s) !== cu, 'bảng có vẽ lại'); assert.ok(f === tim(s), `${ten}, chỗ ${i}`); }
  const k = await chay(cho[2], [X(1), X(2, { pipeline: 'failed' }), X(3)]); assert.ok(k.f === cho[1](k.s), 'Merge bị khoá: về ô tích của hàng đó');
  const n = await chay((s) => s.$('[data-refresh]'), luot['hàng trước rời đi']); assert.ok(n.f === n.cu, 'focus ở Refresh thì ở nguyên');
});

test('AC-786 lô đang chờ GitLab: Close MR khác, đổi tab, mất một lời gọi đều không làm lô kẹt; mỗi MR gửi một lần, câu báo nêu đúng tên, xong thì tự đọc lại', async (t) => {
  const X = (iid) => MR(iid, { gop: 'mergeable', nguoi_duyet: ['a', 'b'], sha: 'sha-' + iid, luc: phut(100 - iid) }), T = (i) => `cfm-api !${i}`, giu = [];
  const { s, q } = await moMr(t, { '/cho/mr/gop': () => new Promise((ok, hong) => giu.push({ ok, hong })), '/cho/mr/dong': { ok: true } }, [1, 2, 3, 4, 5].map(X)); await tichMr(s, T(1), T(2), T(3));
  const nha = async (k) => { const g = giu.shift(); if (k) g.ok(k); else g.hong(new Error('mat')); await ngat(12); }; bam(s.$('[data-merge-sel]')); await ngat(); bam(s.$$('.modal').at(-1).querySelectorAll('.modal-foot .btn').at(-1)); await ngat(12);
  bam(nutMr(s, T(4), 'close')); await ngat(); assert.ok(tieuDe(s).startsWith('Close ' + T(4))); await dongY(t, s); assert.ok(toasts(s).includes('Closed ' + T(4))); assert.deepEqual(tenHang(s), [1, 2, 3, 5].map(T));
  bam(s.$('.tabs [data-id=jenkins]')); await ngat(); await nha({ ok: true }); await nha({ loi: 'GitLab is still checking it.' }); await nha(null); t.mock.timers.tick(420); await ngat(12);
  assert.ok(s.$('.ch-envseg'), 'vẫn ở tab đang xem'); assert.deepEqual(posts('/cho/mr/gop').map((c) => [c.body.iid, c.body.sha, c.body.nhanh]), [1, 2, 3].map((i) => [i, 'sha-' + i, 'main']));
  assert.ok(toasts(s).some((x) => x.includes(T(2) + ': GitLab is still checking it.') && x.includes(T(3) + ': Jig cannot be reached.')), toasts(s).join(' | ')); bam(s.$('.tabs [data-id=gitlab]')); await ngat(); assert.deepEqual(tenHang(s), [2, 3, 5].map(T));
  q.tra = docMr([X(2), X(5)]); await luot45(t); assert.deepEqual(tenHang(s), [2, 5].map(T), 'lượt đọc kế: MR đã merge rời danh sách');
});

test('AC-786 GitLab tính xong thì nút Merge tự mở lại trong 10 giây, không cần Refresh, không mở trước khi có dữ liệu mới; focus, ô tích ở nguyên; tính mãi thì không đọc dồn mãi', async (t) => {
  const dang = (o) => mrA({ gop: 'checking', ...o }), nhip = async (n) => { for (let i = 0; i < n; i++) { t.mock.timers.tick(1000); await ngat(6); } }, doc = () => posts('/cho/doc').length;
  const { s, q } = await moMr(t, GUI_OK, [dang(), mrB()]); await tichMr(s, TEN_A, TEN_B); nutMr(s, TEN_B, 'close').focus(); await nhip(6); assert.match(nutGop(s, TEN_A), /still checking/);
  q.tra = docMr([mrA(), mrB()]); await nhip(4); assert.equal(nutGop(s, TEN_A), ''); assert.ok(s.doc.activeElement === nutMr(s, TEN_B, 'close')); assert.deepEqual(daTich(s), [TEN_A, TEN_B]);
  t.mock.timers.reset(); const k = await moMr(t, GUI_OK, [dang(), mrB()]); await nhip(120); const n = doc(); await nhip(180); assert.ok(doc() - n <= 5, `${doc() - n} lượt trong 3 phút`); assert.match(nutGop(k.s, TEN_A), /still checking/);
});

test('AC-786 hộp Merge, Close đang mở mà lượt đọc về mang commit hay nhánh khác: hộp giữ nguyên chữ, chỉ gửi đúng điều hộp đã hiện; hộp mở hay đang gửi thì không đọc sớm', async (t) => {
  const dang = (o) => mrA({ gop: 'checking', ...o }), nhip = async (n) => { for (let i = 0; i < n; i++) { t.mock.timers.tick(1000); await ngat(6); } }, hop = (s) => s.$$('.modal').at(-1).textContent;
  for (const doi of [{ sha: 'moi' }, { dich: 'prod' }]) for (const act of ['merge', 'close']) {
    const { s, q } = await moMr(t, GUI_OK, [dang(), mrB()]); await q.doc(true); bam(nutMr(s, TEN_B, act)); await ngat(); const chu = hop(s); q.nha(docMr([mrA(), mrB(doi)])); await ngat(12); assert.equal(hop(s), chu);
    await dongY(t, s); assert.ok(!S.calls.some((c) => c.body && (c.body.sha === 'moi' || c.body.nhanh === 'prod')), JSON.stringify(doi)); if (act === 'close') assert.deepEqual(daGui(), [['dong', 202, 'cfm']]); t.mock.timers.reset();
  }
  const { s } = await moMr(t, GUI_OK, [dang(), mrB()]); bam(nutMr(s, TEN_B, 'merge')); await ngat(); const n = posts('/cho/doc').length; await nhip(40); assert.equal(posts('/cho/doc').length, n, 'hộp đang mở');
});

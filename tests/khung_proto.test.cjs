// Khung chung và Setup theo prototype persona 20/11 (docs/prds/prototype-persona-2026-11-20/index.html, P:n là dòng).
// Mã thật của ui/chung.js, shell.html, man/setup/trang/setup.html chạy trên DOM giả (tests/dom_gia.cjs), cầu giả: không trình duyệt, không Mac.
const test = require('./go_122.cjs')(require('node:test'), [
  "P:401, P:311, P:833 Activity: nút Activity ⌘⇧A cho hàng trên của màn, dòng có tên người khi nhật ký có, lọc theo người, câu rỗng",
  "P:371, P:375-388 Setup: n of m ready theo bước của vai, mỗi bước một trong năm trạng thái",
  "P:373-374 Setup bước cuối: Open Jig with n steps not ready; Skip for now ghi Skipped, not usable yet",
  "P:228-235, P:358, P:362 Setup: What do you mainly do?, danh sách gets của từng vai và dòng Setup asks for",
  "P:352 Organization: hàng AWS access portal ghi một portal, PROD dùng account và role khác",
  "PRD FR-96 3b: token đã dán còn nguyên khi kiểm lỗi, chỉ xoá khi lưu được",
  "FB:124 ⌘, vào phần tử đầu của Setup đang hiện, không về đầu trang",
], "trang Setup 1.22 (vai, Setup theo bước: gỡ theo FR-173) và nút Activity trên hàng của trang; Midnight: Activity ở topbar shell (M-K1), Setup ở man/setup/tests");
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, suKien } = require('./dom_gia.cjs');
const { trichMa: trich } = require('./nguon_cau.cjs');
const doc_ = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const shell = doc_('shell.html'), chung = doc_('ui/chung.js'), cd = doc_('man/setup/trang/setup.html');
const ngat = async (n = 4) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };

// ── Thanh env của trang Secrets, cầu giả trả vai ──
async function secret(vai = {}) {
  const html = doc_('man/secret/trang/secret.html');
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '').split('<script>')[0];
  const S = { prod: 0 }, kho = {};
  const tra = (u) => (u === '/vai' ? vai : u === '/ma/nho' ? { nho: false, den: 0, luc: '', gio: 4 } : u.startsWith('/sm/truong') ? { service: [], tep: 'x.json' } : u === '/sm/tep' ? { tep: [] } : u === '/sm/sso' ? { profile: [], phien: [] } : u === '/cai-dat/trang-thai' ? { thieu: { secret: [] } } : {});
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u) => ({ ok: true, status: 200, json: async () => tra(u) }),
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = v; } }, location: { hash: '', reload() {} }, confirm: () => true,
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, Option: class { constructor(t, v) { const o = doc.createElement('option'); o.textContent = t; o.value = v; return o; } }, requestAnimationFrame: () => 0, getComputedStyle: () => ({}),
    addEventListener: () => {},
  };
  ctx.window = ctx; ctx.self = ctx;
  const goc = doc.querySelector.bind(doc);
  doc.querySelector = (s) => { const n = goc(s); if (n && n.tagName === 'SELECT' && /^#(env|dc-env|dn-env|dy-env)$/.test(s) && !n.value && n.querySelectorAll('option').length) n.value = n.querySelectorAll('option')[0].value || n.querySelectorAll('option')[0].textContent; return n; };
  ctx.top = { veProd: () => S.prod++, document: { querySelectorAll: () => [] } };
  vm.createContext(ctx);
  vm.runInContext(doc_('man/secret/trang/secret.js').replace('__CHUNG__', chung).replace(/__ENV__/g, '["sit","uat","prod"]'), ctx);
  await ngat();
  const $ = (s) => doc.querySelector(s);
  const bam = async (e) => { $('#env-chung').querySelectorAll('button').find((b) => b.dataset.env === e).click(); await ngat(); };
  return { $, S, ctx, kho, bam, bao: () => $('#env-chung').querySelector('.j-env-bao').textContent };
}

// FR-173 (Midnight) gỡ vai và Copy request for DevOps (cau/role.py, cau/request.py, /yeu-cau): bỏ test «P:422-425 vai không ghi PROD: thanh PROD ghi Viewing PRODUCTION · read only; DevOps vẫn You are working on PRODUCTION»
test('FR-101 3b: anThanhEnv ẩn thanh (tab Overview), báo shell tô lại viền; envDs rỗng khi ẩn để Bảng lệnh không đưa Environment', async () => {
  const t = await secret();
  t.ctx.anThanhEnv(false);  // trang Secrets mở ở Overview có thể đã ẩn thanh
  assert.deepEqual([...t.ctx.envDs()], ['sit', 'uat', 'prod']);
  const truoc = t.S.prod;
  t.ctx.anThanhEnv(true);
  assert.equal(t.$('#env-chung').hidden, true); assert.ok(t.S.prod > truoc);
  assert.deepEqual([...t.ctx.envDs()], []);
  t.ctx.anThanhEnv(false);
  assert.equal(t.$('#env-chung').hidden, false);
  assert.equal(t.ctx.chonEnvTay('UAT'), true); await ngat();
  assert.equal(t.ctx.envDang(), 'uat'); assert.equal(t.kho['jig-env'], 'uat', 'chọn từ Bảng lệnh là chọn tay: nhớ cho Công cụ khác');
  assert.match(shell, /const b = f && f\.contentWindow\.document\.getElementById\('env-chung'\); if \(b && b\.hidden\) e = '';/);
});

// ── Hộp yêu cầu REQ ──
async function hopYeuCau(o) {
  const doc = taoDom({ tuTao: false });
  const goi = [];
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, HTMLElement: class {},
    fetch: async (u, x = {}) => { goi.push([u, x.body && JSON.parse(x.body)]); return { json: async () => (u === '/yeu-cau' ? { ma: 'REQ-7', tt: '' } : u === '/yeu-cau/danh-dau' ? { ma: 'REQ-7', tt: 'chep' } : {}) }; },
    setTimeout: () => 0, clearTimeout: () => {}, alert: () => {}, navigator: { clipboard: { writeText: async () => {} } }, addEventListener: () => {},
  };
  ctx.window = ctx; ctx.top = ctx;
  vm.createContext(ctx);
  vm.runInContext(chung, ctx);
  await ctx.hoiYeuCau(o, null); await ngat(1);
  const h = doc.querySelector('.yc');
  return { doc, ctx, h, goi };
}

// FR-173 (Midnight) gỡ vai và Copy request for DevOps (cau/role.py, cau/request.py, /yeu-cau): bỏ test «P:782-785 REQ ở PROD: dải PRODUCTION · applied by DevOps, Wanted by là danh sách (PROD mặc định Today), Preview đúng chữ sẽ chép»
// FR-173 (Midnight) gỡ vai và Copy request for DevOps (cau/role.py, cau/request.py, /yeu-cau): bỏ test «P:784 REQ không phải PROD: không có dải đỏ, Wanted by mặc định This week; tham số mới không bắt buộc»

// ── Bảng lệnh ──
const XEP = trich(shell, 'const boDau = (t) =>', '\n') + trich(shell, 'const xepLenh = (ds, q) => {', '  let kieu =');
const xep = new Function(XEP + ';return xepLenh;')();
const ten = (ds) => ds.map((x) => x[0]);
test('FB:15, FB:122 Bảng lệnh: gõ prod thì PROD đứng trên PREPROD; nhiều từ thì từ nào cũng phải khớp; khớp phím đứng sau', () => {
  const L = [['Environment: SIT', ''], ['Environment: PREPROD', ''], ['Environment: PROD', ''], ['Go to Jenkins', 'cmd+1'], ['Open Setup', 'cmd+comma'], ['Reproduce', ''], ['Activity', 'cmd+shift+a']];
  assert.deepEqual(ten(xep(L, 'prod')), ['Environment: PROD', 'Environment: PREPROD', 'Reproduce']);
  assert.deepEqual(ten(xep(L, 'env prod')), ['Environment: PROD', 'Environment: PREPROD']);
  assert.deepEqual(ten(xep(L, 'pro')), ['Environment: PROD', 'Environment: PREPROD', 'Reproduce'], 'đầu từ (prod) trước chuỗi con (preprod, reproduce), cùng mức giữ thứ tự gốc');
  assert.deepEqual(ten(xep(L, 'go jenk')), ['Go to Jenkins']);
  assert.deepEqual(ten(xep(L, 'shift')), ['Activity']);
  assert.equal(xep(L, '').length, L.length);
});
test('P:804-811, P:828-829 Bảng lệnh: placeholder, câu rỗng, lệnh mới và phím', () => {
  assert.match(shell, /lenh: 'Type a command…'/);  // Midnight FR-168: placeholder nguyên văn prototype app.js (P:804 1.22 bị thay)
  assert.match(shell, /lenh: 'No action matches\. Try a tool name like “config”\.'/);
  for (const l of ["['Go to Secrets', 'cmd+2'", "['Open Setup', 'cmd+comma', moSetup, true]", "['Refresh', 'cmd+r', lamMoi]", "['Reload Window', '', taiLai]", "['Show Keyboard Shortcuts', 'cmd+slash'", "['Show All Commands', 'cmd+shift+p', moLenh]"]) assert.ok(shell.includes(l), l);
  assert.match(shell, /ra\.push\(\['Switch project to ' \+ p\.ten/);
  assert.match(shell, /ra\.push\(\['Environment: ' \+ e\.toUpperCase\(\)/);
  assert.match(shell, /comma: ',', slash: '\/'/);
  assert.match(shell, /document\.querySelector\('#rail-tim'\)\.onclick = moLenh;/);
  const phim = doc_('app/phim.js'), sw = doc_('app/main.swift');
  assert.match(phim, /'cmd\+comma', 'cmd\+slash', 'cmd\+alt\+arrowright', 'cmd\+alt\+arrowleft'\]\);/);
  assert.match(sw, /\("Refresh", "r", \[\.command\], "cmd\+r"\), \("Open Setup", ",", \[\.command\], "cmd\+comma"\), \("Keyboard Shortcuts", "\/", \[\.command\], "cmd\+slash"\)/);
  assert.match(sw, /nhom\("View", \[\("Reload Window", #selector\(App\.taiLaiCuaSo\(_:\)\), ""\)\]\)/);
  assert.match(chung, /window\.jigDoiDuAn=ma=>doiDuAn\(ma,\$\('#du-an-tabs'\)\|\|document\.body\);/);
});

// ── Activity ──
test('P:401, P:311, P:833 Activity: nút Activity ⌘⇧A cho hàng trên của màn, dòng có tên người khi nhật ký có, lọc theo người, câu rỗng', async () => {
  const MA = shell.slice(shell.indexOf('// ── FR-106'), shell.indexOf('// ── FR-104'));
  const THAN = shell.slice(shell.indexOf('<aside class="hd"'), shell.indexOf('</aside>', shell.indexOf('<aside class="hd"')) + 8);
  const doc = taoDom({ tuTao: false }); doc.body.innerHTML = THAN;
  const d = new Date(), p2 = (n) => String(n).padStart(2, '0'), HOM = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const dong = [{ luc: HOM + ' 10:00:00', thao_tac: 'fetch', ket_qua: 'ok', env: 'uat', repo: '', doi_tuong: 'acc', ref: '', ghi_chu: '', nguoi: 'minh.tran' }, { luc: HOM + ' 09:00:00', thao_tac: 'push', ket_qua: 'ok', env: 'sit', repo: '', doi_tuong: 'acc', ref: '', ghi_chu: '' }];
  global.window = {};
  new Function('document', 'fetch', 'chuyen', MA)(doc, async () => ({ json: async () => ({ dong }) }), () => {});
  const trang = taoDom({ tuTao: false }), b = window.hoatDongNut(trang);
  assert.equal(b.textContent, 'Activity ⌘⇧A'); assert.equal(b.title, 'Activity (⌘⇧A)'); assert.ok(b.classList.contains('j-nut'));
  b.click(); await ngat(1);
  assert.equal(doc.querySelector('#hd').hidden, false);
  assert.equal(doc.querySelector('#hd-o').getAttribute('placeholder'), 'Filter: person, item (!482), env…');
  const r = doc.querySelector('#hd-ds').querySelectorAll('.hd-dong');
  assert.match(r[0].textContent, /^10:00minh\.tran:Fetch secrets/);
  assert.match(r[1].textContent, /^09:00Push secrets/, 'nhật ký chưa có người thì không bịa tên');
  const o = doc.querySelector('#hd-o'); o.value = 'minh'; o.oninput();
  assert.equal(doc.querySelector('#hd-ds').querySelectorAll('.hd-dong').length, 1);
  assert.match(chung, /const hd=window\.top&&window\.top!==window&&window\.top\.hoatDongNut\?\.\(document\);if\(hd\)nh\.append\(hd\)/);
  assert.match(cd, /window\.top\.hoatDongNut\?\.\(document\);if\(hd\)\$\('#lai'\)\.before\(hd\)/);
});

// ── Connections ──
test('P:411-421 Connections: nút Close đóng hộp, câu chu kỳ đúng với mã (5 phút, không gọi khi ẩn)', async () => {
  const MA = shell.slice(shell.indexOf('// ── FR-104'), shell.lastIndexOf('</script>'));
  const THAN = shell.slice(shell.indexOf('<div class="kn-hop"'), shell.indexOf('<aside class="hd"'));
  const d = taoDom({ tuTao: false }); d.body.innerHTML = THAN; d.visibilityState = 'visible';
  const trang = taoDom({ tuTao: false }); trang.defaultView = { frameElement: null };
  global.window = {};
  new Function('document', 'fetch', 'chuyen', 'innerWidth', 'setInterval', MA)(d, async () => ({ json: async () => ({ tieu_de: { tt: 'ok', chu: 'All connected' }, ds: [] }) }), () => {}, 1280, () => 0);
  assert.equal(d.querySelector('.kn-ghi').textContent, 'Checked at most every 5 minutes, never while Jig is hidden.');
  const b = window.ketNoiNut(trang); trang.body.append(b); await ngat(1);
  b.click(); assert.equal(d.querySelector('#kn-hop').hidden, false);
  d.querySelector('#kn-dong').click();
  assert.equal(d.querySelector('#kn-hop').hidden, true); assert.equal(trang.activeElement, b);
  assert.match(MA, /setInterval\(\(\) => window\.docKetNoi\(\), 300000\)/);
  assert.match(MA, /if \(dang \|\| document\.visibilityState === 'hidden'\) return;/);
});

// ── Setup ──
const THAN_CD = cd.slice(cd.indexOf('<body>') + 6, cd.indexOf('<script>'));
const MA_CD = cd.slice(cd.indexOf('<script>') + 8, cd.lastIndexOf('</script>')).replace('__CHUNG__', '').replace('__URL__', '{}');
async function setup({ vai = 'dev', trang = {}, token = {} } = {}) {
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = THAN_CD;
  const goi = [];
  const tt = () => ({ skill: true, ma: false, gitlab: false, jenkins: false, argo: { con_phut: 0, dang: false, bao: '', co: false }, aws_cli: true, boto3: true, brew: true, aws: { dang: false }, cai: { dang: false }, aws_profile: [],
    du_an: { ma: 'a', ten: 'A' }, du_an_ds: [{ ma: 'a', ten: 'A', so_repo: 1, co_san: true }], xuat: { co_noi: false, bat: false, du_an: [] }, cong_cu: [], to_chuc: [{ ten: 'aws', nhan: 'AWS access portal URL', url: 'https://x.awsapps.com/start', nguon: 'mac-dinh' }], ...trang });
  const V = { vai, ten: vai, xong: true, vai_ds: [{ ma: 'dev', ten: 'Developer' }, { ma: 'lead', ten: 'Release approver' }, { ma: 'ops', ten: 'DevOps' }], an: [], cong_cu: ['jenkins'] };
  const fetch = async (u, o = {}) => { const b = o.body ? JSON.parse(o.body) : undefined; if (o.method === 'POST') goi.push([u, b]);
    const r = u === '/cai-dat/trang-thai' ? tt() : u === '/vai' ? V : u === '/cai-dat/token' ? token : u === '/cai-dat/kiem' ? { ten: 'minh' } : {}; return { json: async () => r }; };
  const $ = (s) => doc.querySelector(s);
  const el = (t, x, c) => { const n = doc.createElement(t); if (x != null) n.textContent = x; if (c) n.className = c; return n; };
  const lay = async (d) => (await fetch(d)).json();
  const w = {};
  new Function('$', 'el', 'lay', 'document', 'parent', 'window', 'confirm', 'coGo', 'hoiBoDo', 'fetch', 'setTimeout', 'clearTimeout', MA_CD)($, el, lay, doc, { document: doc }, w, () => true, () => false, () => true, fetch, () => 0, () => {});
  await ngat();
  return { doc, $, w, goi, tt: (id) => $('#c-' + id).querySelector('.buoc-tt') };
}

test('P:371, P:375-388 Setup: n of m ready theo bước của vai, mỗi bước một trong năm trạng thái', async () => {
  const s = await setup({ vai: 'dev', trang: { ma: true, aws_profile: ['p'], aws: { dang: false, loi: '' } } });
  assert.equal(s.$('#tien').textContent, '2 of 4 ready');
  assert.equal(s.$('#tien-thanh').max, 4); assert.equal(s.$('#tien-thanh').value, 2);
  assert.equal(s.tt('ma').textContent, '✓ Ready'); assert.ok(s.tt('ma').classList.contains('ok'));
  assert.equal(s.tt('gitlab').textContent, 'Not started');
  assert.equal(s.tt('argo').hidden, true, 'Developer không có bước Argo');
  const o = await setup({ vai: 'ops', trang: { ma: true, argo: { con_phut: 0, dang: true, bao: '', co: false }, cong_cu: [{ ten: 'tmux', co: false }] } });
  assert.equal(o.$('#tien').textContent, '1 of 6 ready');
  assert.equal(o.tt('argo').textContent, 'Checking…');
  assert.equal(o.tt('cong-cu').textContent, '✗ Not working'); assert.ok(o.tt('cong-cu').classList.contains('nang'));
});

test('P:373-374 Setup bước cuối: Open Jig with n steps not ready; Skip for now ghi Skipped, not usable yet', async () => {
  assert.match(cd, /\$\('#buoc-tiep'\)\.textContent=BUOC===ds\.length-1\?nutMo\(\):'Next';/);
  assert.match(cd, /\$\('#buoc-bo'\)\.onclick=\(\)=>\{BUOC_DS\(\)\[BUOC\]\.khoi\.forEach\(id=>\{const m=id\.slice\(2\);if\(TEN_MUC\[m\]&&ttMuc\(m\)!=='ok'\)BO\.add\(m\)\}\);/);
  const nut = new Function('BUOC_MUC', 'TEN_MUC', 'ttMuc', 'V', trich(cd, 'const mucVai=', 'window.jigVeTien=') + ';return nutMo;');
  const tt = { gitlab: 'loi', jenkins: 'ok', aws: 'bo', ma: 'ok' };
  assert.equal(nut({ dev: ['gitlab', 'jenkins', 'aws', 'ma'] }, {}, (m) => tt[m], { vai: 'dev' })(), 'Open Jig with 2 steps not ready');
  assert.equal(nut({ dev: ['ma'] }, {}, (m) => tt[m], { vai: 'dev' })(), 'Open Jig');
  assert.match(cd, /bo:\['vua','Skipped, not usable yet'\]/);
});

test('P:228-235, P:358, P:362 Setup: What do you mainly do?, danh sách gets của từng vai và dòng Setup asks for', async () => {
  const s = await setup({ vai: 'dev' });
  assert.equal(s.$('#c-vai').querySelector('h2').textContent, 'What do you mainly do?');
  const the = s.$('#vai-ds').querySelectorAll('.vai');
  assert.deepEqual(the[1].querySelectorAll('li').map((l) => l.textContent), ['Waiting on me: everything you can approve, all projects', 'Read secrets: is the env ready for this build?', 'See the commits before you approve', 'SSH to your hosts, e.g. read logs before approving']);
  assert.match(the[0].textContent, /Setup asks for: GitLab, Jenkins, AWS, Confirmation code\. SSH asks for its Mac tool the first time you open a host\.$/);
  assert.match(the[2].textContent, /Setup asks for: GitLab, Jenkins, AWS, Argo CD, Mac tools for SSH, Confirmation code$/);
  assert.match(the[2].textContent, /Production writes on/);
});

test('P:352 Organization: hàng AWS access portal ghi một portal, PROD dùng account và role khác', async () => {
  const s = await setup();
  assert.match(s.$('#tc-ds').textContent, /One portal; PROD uses a different account and role at PROD sign-in\./);
});

test('PRD FR-96 3b: token đã dán còn nguyên khi kiểm lỗi, chỉ xoá khi lưu được', async () => {
  const s = await setup({ token: { loi: 'GitLab rejected the token (401).' } });
  s.$('#gl-t').value = 'glpat-sai'; s.$('#f-gitlab').dispatchEvent(suKien('submit')); await ngat();
  assert.equal(s.$('#gl-t').value, 'glpat-sai');
  assert.equal(s.tt('gitlab').textContent, '✗ Not working');
  const ok = await setup({ token: { ten: 'minh', pham_vi: ['api'] } });
  ok.$('#gl-t').value = 'glpat-dung'; ok.$('#f-gitlab').dispatchEvent(suKien('submit')); await ngat();
  assert.equal(ok.$('#gl-t').value, '');
  for (const id of ['jk-t', 'ag-t', 'jkp-t']) assert.ok(cd.includes("if(!k.loi)$('#" + id + "').value=''"), id);
});

test('FB:124 ⌘, vào phần tử đầu của Setup đang hiện, không về đầu trang', async () => {
  const s = await setup({ vai: 'dev' });
  s.w.moDau();
  assert.ok(s.doc.activeElement.classList.contains('vai'), 'phần tử đầu là thẻ vai đầu tiên');
  assert.match(shell, /const moSetup = \(\) => \{ denCongCu\('cai-dat'\); try \{ document\.querySelector\('#cd-khung iframe'\)\.contentWindow\.moDau\?\.\(\); \} catch \{\} \};/);
});

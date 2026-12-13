// FR-130, FR-131, FR-132 (AC-198, nửa Khung của AC-200): ô workspace, menu, đổi workspace, Công cụ hiện trên thanh, nhớ riêng, không tự vào PROD.
// Khung thử ở tests/ws_nap.cjs.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { mo, ngat, thuong, SHELL, THAN, DU_AN, CC, W1, W2, RONG, CHO, taoDom, suKien, Phan } = require('./ws_nap.cjs');
const BA = [W1, W2, RONG];

// ── SM-WC1 ──
test('SM-WC1 chưa tạo workspace: thanh bên đúng từng phần tử, không class, không khoá nào được ghi, không hỏi thêm Project hay Waiting', async () => {
  const kho = { 'jig-env': 'prod' }, t = await mo({ kho });
  const cu = taoDom({ tuTao: false }); cu.body.innerHTML = THAN;
  assert.ok(!t.$('#rail-ws')); assert.ok(!t.$('#ws-menu'));
  const ten = (d) => d.querySelector('.rail').children.filter((x) => x instanceof Phan).map((x) => x.tagName + (x.id || x.getAttribute('data-man') || x.className.split(' ')[0]));
  assert.deepEqual(ten(t.doc), ten(cu));
  assert.ok(!t.doc.documentElement.classList.contains('co-ws'));
  assert.deepEqual(t.hien(), [...CC, 'cai-dat']); assert.equal(t.man(), 'jenkins');
  t.$('aside a.muc[data-man=secret]').click(); t.$('aside a.muc[data-man=cho]').click(); await ngat();
  assert.deepEqual(Object.keys(t.phien), []); assert.deepEqual(Object.keys(t.kho), [], 'không khoá nào được ghi, PROD bị bỏ khỏi jig-env');
  assert.equal(t.kho['jig-env'], undefined, 'D-71 (M-K6): app mở lại khi chưa có workspace không tự vào PROD');
  assert.ok(!t.f('sm').goi.includes('env prod'), 'D-71: Công cụ vừa mở không theo PROD cũ');
  const u = await mo({ kho: { 'jig-env': 'uat' } }); assert.equal(u.kho['jig-env'], 'uat', 'env khác PROD vẫn nhớ như 1.17');
  assert.deepEqual(t.S.goi.filter((x) => ['/cai-dat/trang-thai', '/cho-toi', '/workspace'].includes(x[0])), [['/workspace']]);
  const l = await t.lenh('switch');
  assert.deepEqual(l.filter((x) => /Switch/.test(x)), ['Switch project to Pay Core', 'Switch project to Tooling']);
});
test('SM-WC1 cầu không trả /workspace (bản cũ, mất mạng): như All projects, Khung vẫn chạy', async () => {
  for (const [hong, la] of [[{ '/workspace': 'mat', '/cai-dat/trang-thai': 'mat' }], [{}, { loi: 'x' }], [{}, { ds: 'x', dang: null }], [{}, { ds: [{ ma: 5 }], dang: { ma: '' } }]]) {
    const s = await mo({ ds: BA, dang: W1.ma, hash: '#secret', hong, la }); assert.equal(s.ctx.WS, null);
    assert.equal((await s.ctx.jigWsLai()).ten, 'All projects'); assert.equal(s.man(), 'secret'); assert.ok(!s.$('#rail-ws')); assert.deepEqual(s.hien(), [...CC, 'cai-dat']); assert.deepEqual(Object.keys(s.phien), []);
  }
});
test('SM-WC1 xoá workspace cuối cùng: ô, class, khoá biến mất, thanh về đủ Công cụ', async () => {
  const t = await mo({ ds: [W1], dang: W1.ma }); assert.ok(t.$('#rail-ws')); assert.ok(t.phien['jig-ws-dang'] && t.kho['jig-ws-cuoi']);
  t.S.ds = []; t.S.dang = ''; await t.ctx.jigWsLai();
  assert.ok(!t.$('#rail-ws')); assert.ok(!t.doc.documentElement.classList.contains('co-ws'));
  assert.ok(!('jig-ws-dang' in t.phien) && !('jig-ws-cuoi' in t.kho)); assert.deepEqual(t.hien(), [...CC, 'cai-dat']);
});

// ── Ô và menu ──
// FR-168 (Midnight) thay hình của AC-198: ô màu 44 px MỘT chữ cái như prototype (app.js renderRail), màu --ws-<mau>, chú thích data-tip «<Tên> — switch workspace»
test('AC-198, FR-168 ô ở đầu thanh bên: ô màu một chữ cái, aria, data-tip, đứng trước Công cụ trong thứ tự Tab; đổi theo workspace', async () => {
  const t = await mo({ ds: BA, dang: W1.ma }), b = t.$('#rail-ws');
  assert.equal(b.tagName, 'BUTTON'); assert.ok(!b.title, 'không title: chú thích là data-tip'); assert.equal(b.getAttribute('aria-label'), 'Workspace CFM');
  assert.equal(b.getAttribute('aria-haspopup'), 'menu'); assert.equal(b.getAttribute('aria-expanded'), 'false');
  assert.ok(b.classList.contains('rail-ws')); assert.equal(b.textContent, 'C'); assert.equal(b.dataset.tip, 'CFM — switch workspace'); assert.equal(b.style['--ws'], 'var(--ws-1)');
  const l = t.$('.rail').children; assert.ok(l.indexOf(b) < l.indexOf(t.$('#rail-cho')));
  await t.ctx.jigDoiWs(W2.ma); assert.equal(b.textContent, 'P'); assert.equal(b.getAttribute('aria-label'), 'Workspace Pay and Tools');
  await t.ctx.jigDoiWs(''); assert.equal(b.textContent, 'A'); assert.equal(b.style['--ws'], 'var(--idle)');
});
test('AC-198 menu: All projects rồi từng workspace (ô màu, tên, tên Project, N waiting), New, Manage; app không có cuaSoWs thì không có Open in new window', async () => {
  const t = await mo({ ds: BA, dang: W1.ma }), m = await t.moMenu();
  assert.equal(m.getAttribute('role'), 'menu'); assert.equal(m.getAttribute('aria-label'), 'Workspaces'); assert.equal(t.$('#rail-ws').getAttribute('aria-expanded'), 'true');
  const l = t.muc().slice(0, 4).map((b) => [b.querySelector('.j-ws').textContent, b.querySelector('.ws-ten').textContent, b.querySelector('small').textContent, b.querySelector('.ws-so').textContent]);
  assert.deepEqual(l, [['∗', 'All projects', 'ClassForMe, Pay Core, Tooling', '4 waiting'], ['CF', 'CFM', 'ClassForMe', '3 waiting'], ['PT', 'Pay and Tools', 'Pay Core, Tooling', '1 waiting'], ['OT', 'Old team', 'No projects', '']]);
  assert.deepEqual(t.muc().slice(4).map((b) => b.textContent), ['New workspace…', 'Manage workspaces…']);
  assert.ok(t.muc().every((b) => b.getAttribute('role') === 'menuitem')); assert.ok(m.querySelector('hr'));
  assert.deepEqual(t.muc().map((b) => b.getAttribute('aria-current')), [null, 'true', null, null, null, null]);
  assert.equal(t.muc()[1].getAttribute('aria-label'), 'CFM, ClassForMe, 3 waiting');
});
test('AC-198 bàn phím: mở thì focus ở workspace đang dùng, mũi tên vòng, Home, End, Esc trả focus, Tab đóng; mũi tên xuống ở ô mở menu', async () => {
  const t = await mo({ ds: BA, dang: W1.ma }), b = t.$('#rail-ws'); await t.moMenu();
  const o = () => t.muc().indexOf(t.doc.activeElement);
  assert.equal(o(), 1); t.phim('ArrowDown'); assert.equal(o(), 2); t.phim('End'); assert.equal(o(), 5); t.phim('ArrowDown'); assert.equal(o(), 0); t.phim('ArrowUp'); assert.equal(o(), 5); t.phim('Home'); assert.equal(o(), 0);
  const e = t.phim('Escape'); assert.ok(e.defaultPrevented && e.dung); assert.ok(!t.$('#ws-menu')); assert.ok(t.doc.activeElement === b); assert.equal(b.getAttribute('aria-expanded'), 'false');
  b.onkeydown(suKien('keydown', { key: 'ArrowDown' })); await ngat(); assert.ok(t.$('#ws-menu')); t.phim('Tab'); assert.ok(!t.$('#ws-menu')); assert.ok(t.doc.activeElement === b);
  await t.moMenu(); t.ban('mousedown', { target: t.$('main') }); assert.ok(!t.$('#ws-menu')); await t.moMenu(); t.ban('blur'); assert.ok(!t.$('#ws-menu'));
  await t.moMenu(); b.click(); assert.ok(!t.$('#ws-menu'), 'bấm lại ô thì đóng');
});
test('AC-198 workspace No projects: aria-disabled, bấm thì nói lý do, không gọi cầu, không đổi gì', async () => {
  const t = await mo({ ds: BA, dang: W1.ma }); await t.moMenu();
  const b = t.muc()[3]; assert.equal(b.getAttribute('aria-disabled'), 'true'); assert.ok(!t.muc()[2].hasAttribute('aria-disabled'));
  b.click(); await ngat();
  assert.deepEqual(t.bao(), ['Old team has no projects. Add one in Setup › Workspaces.']); assert.deepEqual(t.post('/workspace/doi'), []); assert.equal(t.ctx.jigWs().ma, W1.ma);
});
test('AC-198 số chờ: Project đọc lỗi hay đang đọc thì workspace chứa nó hiện «?», workspace khác vẫn đúng; tên lạ thì «?» hết; đọc hỏng không thành 0', async () => {
  const so = async (cho) => { const t = await mo({ ds: [W1, W2], dang: W1.ma, cho }); await t.moMenu(); return t.muc().slice(0, 3).map((b) => b.querySelector('.ws-so').textContent); };
  const ng = (x) => ({ ...CHO, ngoai: { ...CHO.ngoai, ...x } });
  assert.deepEqual(await so(CHO), ['4 waiting', '3 waiting', '1 waiting']);
  assert.deepEqual(await so(ng({ loi: ['Tooling'] })), ['?', '3 waiting', '?']);
  assert.deepEqual(await so(ng({ dang_doc: ['Pay Core'] })), ['?', '3 waiting', '?']);
  assert.deepEqual(await so({ ...CHO, loi: [{ du_an: 'cfm', ten: 'ClassForMe', nguon: 'Jenkins' }] }), ['?', '?', '1 waiting']);
  assert.deepEqual(await so(ng({ loi: ['Unknown name'] })), ['?', '?', '?']);
  assert.deepEqual(await so({ loi: 'x' }), ['?', '?', '?']);
  assert.deepEqual(await so({ ...CHO, build: [], mr: [], ngoai: { ds: [], dem: 0, loi: [], dang_doc: [] } }), ['', '', '']);
  const t = await mo({ ds: [W1, W2], dang: W1.ma, cho: ng({ loi: ['Tooling'] }) }); await t.moMenu();
  assert.equal(t.muc()[2].getAttribute('aria-label'), 'Pay and Tools, Pay Core, Tooling, waiting count unknown, some sources could not be read');
});
test('AC-198 đang đọc Waiting thì mục ghi …, không phải trống (trống là 0); đọc xong điền tại chỗ, focus đứng yên', async () => {
  let tha; const t = await mo({ ds: [W1, W2], dang: W1.ma, cho_dap: { '/cho-toi': () => new Promise((r) => { tha = r; }) } });
  await t.moMenu(); assert.deepEqual(t.muc().slice(0, 3).map((b) => b.querySelector('.ws-so').textContent), ['…', '…', '…']);
  t.phim('ArrowDown'); const f = t.doc.activeElement; tha(); await t.ctx.jigDocTT(); await ngat();
  assert.ok(t.muc()[2] === f, 'ảnh không đổi thì mục không bị dựng lại');
  assert.ok(t.doc.activeElement === f); assert.equal(f.querySelector('.ws-so').textContent, '1 waiting');
});
test('AC-198 vị trí menu: thanh trái thì bên phải ô, thanh phải thì bên trái ô, không ra ngoài cửa sổ nhỏ', async () => {
  const t = await mo({ ds: BA, dang: W1.ma }), b = t.$('#rail-ws');
  b.getBoundingClientRect = () => ({ left: 2, right: 50, top: 8, bottom: 60 });
  let m = await t.moMenu(); assert.deepEqual([m.style.left, m.style.top], ['56px', '8px']); b.click();
  b.getBoundingClientRect = () => ({ left: 2, right: 50, top: 6, bottom: 59 });  // L-17 (1.21): ô cách mép trên 6 px thì menu ngang đỉnh ô
  m = await t.moMenu(); assert.equal(m.style.top, '6px'); b.click();
  t.doc.documentElement.classList.add('rail-phai'); b.getBoundingClientRect = () => ({ left: 1230, right: 1278, top: 8, bottom: 60 });
  m = await t.moMenu(); assert.equal(m.style.left, '884px'); b.click();
  t.ctx.innerWidth = 300; t.ctx.innerHeight = 250; b.getBoundingClientRect = () => ({ left: 250, right: 298, top: 200, bottom: 250 });
  m = await t.moMenu(); assert.deepEqual([m.style.left, m.style.top], ['8px', '8px']);
});
// FR-168, Q-M12 (Midnight): kích thước như prototype (ô 44 px, rail 72 px; Icons only 40 px trong rail 58 px như setup.css của prototype), thay sàn 44 điểm ở cỡ 90 % của AC-198
test('AC-198, FR-168 ô workspace và menu theo kích thước prototype; Icons only theo st-rail-icon; menu cuộn được khi cửa sổ thấp', () => {
  const ui = fs.readFileSync(path.join(__dirname, '..', 'ui', 'ui.css'), 'utf8');
  const luat = (s, src = SHELL) => { const i = src.indexOf(s + '{'); assert.ok(i >= 0, s); return src.slice(i + s.length + 1, src.indexOf('}', i)); };
  assert.match(luat('.rail-ws', ui), /^width:44px;height:44px;border-radius:var\(--r-4\)/);
  assert.match(luat('html.rail-icon .rail-ws'), /width:40px;height:40px/); assert.match(SHELL, /html\.rail-icon\{--rail-w:58px\}/);
  assert.match(luat('.ws-menu .ws-muc'), /min-height:44px;/);
  assert.match(luat('.ws-menu'), /max-height:calc\(100vh - 16px\);overflow-y:auto/);
});
test('L-17 menu theo prototype: mục workspace mang ws-muc, lệnh không; cỡ Small (90 %) thì menu co-nho; không vòng focus riêng', async () => {
  for (const [co, nho] of [[undefined, false], [90, true], [100, false], [125, false]]) {
    const kho = co ? { 'jig-giao-dien': JSON.stringify({ co }) } : {}, t = await mo({ ds: BA, dang: W1.ma, kho }), m = await t.moMenu();
    assert.equal(m.classList.contains('co-nho'), nho, String(co));
    assert.deepEqual(t.muc().map((b) => b.classList.contains('ws-muc')), [true, true, true, true, false, false]);
  }
  const t = await mo({ ds: BA, dang: W1.ma, kho: { 'jig-giao-dien': '{hỏng' } }); assert.ok(!(await t.moMenu()).classList.contains('co-nho'), 'kho hỏng thì như 100 %');
  assert.match(SHELL, /\.ws-menu>button:hover,\.ws-menu>button:focus-visible\{background:var\(--surface-3\);outline:none\}/, 'focus như mục menu popover của prototype (argo.css .ag-menu): nền, không vòng riêng');
  assert.ok((t.$('#ws-menu') || (await t.moMenu())).classList.contains('ag-pop'), 'M-K2: menu workspace của 1.22 vẽ bằng popover của prototype');
});
test('AC-198 New workspace… và Manage workspaces… sang Setup, gọi moWorkspaces; Setup chưa nạp xong thì chờ load', async () => {
  const t = await mo({ ds: BA, dang: W1.ma }), goi = []; t.f('cd').moWorkspaces = (k) => goi.push(k);
  await t.moMenu(); t.muc()[4].click(); assert.deepEqual([goi, t.man()], [['moi'], 'cai-dat']); assert.ok(!t.$('#ws-menu'));
  await t.moMenu(); t.muc()[5].click(); assert.deepEqual(goi, ['moi', '']);
  const s = await mo({ ds: BA, dang: W1.ma }); await s.moMenu(); s.muc()[4].click(); const fr = s.$('#cd-khung iframe');
  fr.contentWindow.moWorkspaces = (k) => goi.push('sau ' + k); fr.dispatchEvent(suKien('load')); assert.equal(goi.at(-1), 'sau moi');
});

// ── Bảng lệnh ──
test('AC-198 Bảng lệnh: Switch workspace to …, New workspace…; không có workspace đang dùng và workspace No projects', async () => {
  const t = await mo({ ds: BA, dang: W1.ma });
  assert.deepEqual((await t.lenh('workspace')).filter((x) => /orkspace/.test(x)), ['Switch workspace to All projects', 'Switch workspace to Pay and Tools', 'New workspace…']);
  t.ctx.document.querySelector('#bang').hidden = true; await t.chayLenh('Switch workspace to Pay and Tools');
  assert.deepEqual(t.post('/workspace/doi'), [{ ma: W2.ma, du_an: 'pay' }]); assert.equal(t.ctx.jigWs().ma, W2.ma);
  const s = await mo(); assert.ok((await s.lenh('new workspace')).includes('New workspace…'), 'chưa có workspace thì đây là lối tạo cái đầu tiên');
});
test('AC-198 Bảng lệnh: Switch project to … chỉ có Project của workspace đang dùng; All projects thì đủ', async () => {
  const t = await mo({ ds: [W1, W2], dang: W2.ma, du_an: 'pay' });
  assert.deepEqual((await t.lenh('switch project')).filter((x) => /project to/.test(x)), ['Switch project to Tooling']);
  await t.ctx.jigDoiWs(W1.ma); t.$('#bang').hidden = true; assert.deepEqual((await t.lenh('switch project')).filter((x) => /project to/.test(x)), []);
  await t.ctx.jigDoiWs(''); t.$('#bang').hidden = true; assert.deepEqual((await t.lenh('switch project')).filter((x) => /project to/.test(x)), ['Switch project to Pay Core', 'Switch project to Tooling']);
});

// ── Công cụ hiện trên thanh ──
// FR-173 (Midnight) thay «giao với vai» của AC-198: không còn vai; cầu cũ còn trả /vai thì shell cũng không đọc
test('AC-198, FR-173 Công cụ hiện = của workspace (không còn vai); Setup, Find luôn có', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, vai: { an: ['argo', 'git'], cong_cu: ['cho', 'jenkins', 'secret', 'ssh', 'api'] } });
  assert.deepEqual(t.hien(), ['cho', 'jenkins', 'git', 'ssh', 'cai-dat']); assert.ok(!t.$('#rail-tim').hidden);
  await t.ctx.jigDoiWs(W2.ma); assert.deepEqual(t.hien(), ['jenkins', 'secret', 'api', 'cai-dat']);
  await t.ctx.jigDoiWs(''); assert.deepEqual(t.hien(), ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api', 'cai-dat']);
  assert.ok(!t.S.goi.some((x) => x[0] === '/vai'), 'shell không hỏi /vai');
});
test('AC-198 đang đứng ở Công cụ bị ẩn thì về Công cụ đầu còn lại theo thứ tự trên thanh; không còn cái nào thì Setup', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, hash: '#git' }); assert.equal(t.man(), 'git');
  t.S.ds[0].cong_cu = ['secret', 'api']; await t.ctx.jigWsLai(); assert.equal(t.man(), 'secret'); assert.equal(t.ctx.location.hash, '#secret');
  const x = await mo({ ds: [W1], dang: W1.ma, hash: '#api', giao_dien: { thu_tu: ['ssh', 'git', 'cho', 'jenkins', 'argo', 'secret', 'api'] } });
  assert.equal(x.man(), 'ssh', 'thứ tự người dùng xếp ở FR-125');
  const y = await mo({ ds: [{ ...W1, cong_cu: ['argo'] }], dang: W1.ma, hash: '#git', vai: { an: ['argo'], cong_cu: ['git'] } });
  assert.equal(y.man(), 'argo', 'FR-173: vai không ẩn được Công cụ nào'); assert.deepEqual(y.hien(), ['argo', 'cai-dat']);
});
test('AC-198 mở Công cụ ngoài workspace (phím, Bảng lệnh, hash): ở lại màn đang xem, nói tên workspace; vai không đổi câu', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, vai: { an: ['argo'], cong_cu: CC.filter((m) => m !== 'argo') } });
  await t.chayLenh('Go to Secrets');
  assert.equal(t.man(), 'jenkins'); assert.equal(t.ctx.location.hash, '#jenkins'); assert.deepEqual(t.bao(), ['Secrets is not in CFM. Add it in Setup › Workspaces.']);
  await t.chayLenh('Go to Argo CD'); assert.equal(t.bao().at(-1), 'Argo CD is not in CFM. Add it in Setup › Workspaces.', 'FR-173: không còn câu theo vai');
  t.ctx.location.hash = '#api'; t.ban('hashchange'); assert.equal(t.man(), 'jenkins');
  await t.chayLenh('Open Setup'); assert.equal(t.man(), 'cai-dat');
});
test('AC-198 workspace ẩn SSH: Ask Claude và lệnh SSH không chạy trong màn bị ẩn; không ẩn thì chạy như cũ', async () => {
  const t = await mo({ ds: [W2], dang: W2.ma, du_an: 'pay' }), k = t.f('ssh'); k.hoiClaude = () => Promise.resolve('ok'); k.moHost = () => k.goi.push('moHost'); k.goi.length = 0;
  assert.equal(await t.ctx.hoiClaude('why'), 'loi'); assert.equal(t.man(), 'jenkins');
  for (const l of ['New Terminal', 'Open Claude in Folder', 'Focus Files', 'Forward a Port']) await t.chayLenh(l);
  assert.deepEqual(k.goi.filter((m) => m === 'moHost' || (m.jig === 'lenh' && m.k !== 'ben')), []); assert.ok(!t.$('#ssh-nav').classList.contains('mo'));
  const s = await mo({ ds: [W1], dang: W1.ma }), q = s.f('ssh'); q.hoiClaude = () => Promise.resolve('ok'); assert.equal(await s.ctx.hoiClaude('why'), 'ok'); await s.chayLenh('New Terminal'); assert.ok(q.goi.some((m) => m.k === 'term-moi'));
});
test('AC-198 Waiting bị ẩn: lý do của Review… hiện ở câu báo, không mất; Review… tới Công cụ ngoài workspace thì ở lại và nói', async () => {
  const t = await mo({ ds: [W2], dang: W2.ma, du_an: 'pay' }); t.ctx.baoCho('order #1 is no longer waiting.'); assert.deepEqual(t.bao(), ['order #1 is no longer waiting.']); assert.equal(t.man(), 'jenkins');
  assert.equal(await t.ctx.jigDenMuc({ loai: 'mr' }), 'GitLab is not in Pay and Tools. Add it in Setup › Workspaces.');
});

// ── AC-509 (FR-274, FR-126): mở app chỉ nạp Waiting, Jenkins, SSH; Git, Argo, Secrets, API, Setup nạp khi mở lần đầu ──
const KHUNG = ['ct', 'jk', 'gt', 'ar', 'sm', 'ap', 'cd', 'ssh'];
const coSrc = (t) => KHUNG.filter((k) => !/^(cho |blank$)/.test(t.url(k))).join(' ');  // khung có tài liệu: có src (thuộc tính hay gán lúc nạp), không còn data-src
test('AC-509 mở app ở #jenkins: chỉ ct, jk, ssh có src; gt ar sm ap cd còn data-src', async () => {
  for (const o of [{ hash: '#jenkins' }, { ds: [W1, W2], dang: W2.ma, du_an: 'pay', hash: '#jenkins' }]) {
    const t = await mo(o), ten = o.ds ? 'có workspace' : 'chưa có workspace';
    assert.equal(coSrc(t), 'ct jk ssh', ten);
    for (const k of ['gt', 'ar', 'sm', 'ap', 'cd']) assert.ok(t.$('#' + k + '-khung iframe').hasAttribute('data-src'), ten + ': ' + k + ' chưa nạp');
    // AC-372: GET /setup/nghi (đọc setup.json, cả Mac) là ngoại lệ duy nhất: shell giữ cấu hình về env thấp khi rảnh cho cả cửa sổ
    assert.deepEqual(t.S.goi.filter(([u]) => /^\/(setup|api|secret|sm)\b/.test(u) && u !== '/setup/nghi'), [], ten + ': shell không tự hỏi Setup, API, Secrets');
    t.$('aside a.muc[data-man=secret]').click(); await ngat();
    assert.equal(coSrc(t), 'ct jk sm ssh', ten + ': mở Secrets thì chỉ Secrets nạp thêm');
  }
});
test('AC-509 ⌘, khi Setup chưa nạp: moDau gọi sau load, đúng một lần; Setup đã nạp thì gọi ngay', async () => {
  const t = await mo({ hash: '#jenkins' }), cd = t.f('cd'); let n = 0;
  await t.chayLenh('Open Setup');
  assert.equal(t.man(), 'cai-dat'); assert.equal(t.url('cd'), '/cai-dat', 'mở Setup thì khung nạp'); assert.equal(n, 0);
  cd.moDau = () => { n++; }; t.taiXong('cd'); assert.equal(n, 1, 'trang Setup nạp xong thì vào phần tử đầu');
  t.taiXong('cd'); assert.equal(n, 1, 'lần nạp sau không gọi lại');
  await t.chayLenh('Open Setup'); assert.equal(n, 2, 'Setup đã nạp: gọi ngay, không chờ load');
});

// ── Đổi workspace ──
test('AC-198 đổi được: cầu nhận Project đã nhớ, ghi jig-ws-dang trước khi nạp lại, nạp lại đủ khung, SSH không bị nạp lại, về Công cụ đã nhớ', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, kho: { ['jig-ws-' + W2.ma]: JSON.stringify({ cong_cu: 'api', du_an: 'tool', env: 'uat', man: { jenkins: 'm-x' } }) } });
  let luc; t.f('jk').location.replace = () => { luc = t.dang().ma; t.f('jk').nap++; };
  t.f('gt').nap = 0; t.$('aside a.muc[data-man=git]').click();
  assert.equal(await t.ctx.jigDoiWs(W2.ma), true);
  assert.deepEqual(t.post('/workspace/doi'), [{ ma: W2.ma, du_an: 'tool' }]); assert.equal(luc, W2.ma); assert.deepEqual(t.dang().du_an, ['pay', 'tool']); assert.equal(t.ctx.jigWs().ten, 'Pay and Tools');
  assert.equal(t.nap(), 'ct jk', 'Argo, Secrets, API, Setup chưa mở lần nào thì chưa có trang để nạp lại (AC-509); Git ẩn không việc dở thì trả về, không nạp (AC-510)');
  assert.ok(t.url('gt').startsWith('cho /git?'), 'AC-510: Git về data-src'); assert.equal(t.f('ap').mo, 1, 'AC-510: API (màn đích) nạp đúng một lần');
  assert.equal(t.man(), 'api'); assert.equal(t.ctx.location.hash, '#api'); assert.equal(JSON.parse(t.kho['jig-ws-cuoi']).ma, W2.ma);
  assert.deepEqual(t.nho(W2.ma), { cong_cu: 'api', du_an: 'tool', env: 'uat', man: { jenkins: 'm-x' } }, 'chỉ sửa trường của Khung');
  assert.equal(t.nho(W1.ma).cong_cu, 'git');
  await t.ctx.jigDoiWs(W1.ma); assert.equal(t.man(), 'git'); assert.deepEqual(t.bao(), []);
});
test('AC-198 không có Công cụ đã nhớ, hay Công cụ đã nhớ bị ẩn, thì về cái đầu còn hiện; tài liệu cũ sắp mất không bị gọi vào', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, hash: '#git', kho: { ['jig-ws-' + W2.ma]: '{"cong_cu":"ssh"}' } }); t.f('jk').goi.length = 0;
  await t.ctx.jigDoiWs(W2.ma); assert.equal(t.man(), 'jenkins'); assert.deepEqual(t.f('jk').goi, []);
  t.S.du_an = 'pay'; await t.ctx.jigDoiWs(''); assert.equal(t.man(), 'cho', 'All projects chưa nhớ: Công cụ đầu của vai');
});
test('FR-130 có việc dở ở khung nào cũng hỏi trước, gồm API và Setup; Cancel thì nguyên trạng, không gọi cầu', async () => {
  for (const k of ['ct', 'jk', 'gt', 'ar', 'sm', 'ap', 'cd']) {
    let tra = false; const t = await mo({ ds: [W1, W2], dang: W1.ma, hash: '#git', confirm: () => tra }); t.moKhung(k); t.f(k).doi = 'a draft in ' + k; const phien = { ...t.phien }, kho = { ...t.kho };
    assert.equal(await t.ctx.jigDoiWs(W2.ma), false, k);
    assert.deepEqual(t.S.hoi, ['Switching workspace discards unsaved or running work: a draft in ' + k + '. Switch anyway?']);
    assert.deepEqual([t.post('/workspace/doi'), t.man(), t.nap(), t.phien, t.kho, t.bao()], [[], 'git', '', phien, kho, []]);
    tra = true; assert.equal(await t.ctx.jigDoiWs(W2.ma), true);
  }
});
test('FR-130 đổi không được: workspace, Project, màn, env, phần nhớ giữ nguyên, không khung nào nạp lại, câu báo nêu lý do và đang ở đâu', async () => {
  const kho = { ['jig-ws-' + W1.ma]: '{"env":"prod"}', ['jig-ws-' + W2.ma]: '{"env":"prod","cong_cu":"api"}', 'jig-env': 'prod' };
  const t = await mo({ ds: [W1, W2], dang: W1.ma, hash: '#git', phien: { 'jig-ws-dang': JSON.stringify(W1) }, kho }); t.S.job = true; const phien = { ...t.phien }, truoc = { ...t.kho };
  assert.equal(await t.ctx.jigDoiWs(W2.ma), false); await ngat();
  assert.deepEqual(t.bao(), ['A job is running. Wait for it to finish, then switch workspace. You are still in CFM.']);
  assert.deepEqual([t.ctx.jigWs().ma, t.S.du_an, t.man(), t.nap(), t.phien, t.kho, t.$('#rail-ws').getAttribute('aria-label')], [W1.ma, 'cfm', 'git', '', phien, truoc, 'Workspace CFM']);
  t.S.hong['/workspace/doi'] = 'mat'; assert.equal(await t.ctx.jigDoiWs(W2.ma), false);
  assert.equal(t.bao().at(-1), 'Jig cannot be reached. You are still in CFM.'); assert.deepEqual([t.phien, t.kho, t.nap()], [phien, truoc, '']);
  t.S.hong = {}; t.S.job = false; t.S.ds = t.S.ds.filter((w) => w.ma !== W2.ma); assert.equal(await t.ctx.jigDoiWs(W2.ma), false); await ngat();
  assert.equal(t.bao().at(-1), 'This workspace no longer exists. You are still in CFM.'); assert.equal(t.ctx.WS.ds.length, 1, 'danh sách được đọc lại');
});
test('FR-130 cầu đã đổi nhưng mất câu trả lời: hỏi lại cầu, không để Khung và cầu ở hai workspace', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma }); t.S.hong['/workspace/doi'] = 'mat-dap';
  assert.equal(await t.ctx.jigDoiWs(W2.ma), true); assert.equal(t.ctx.jigWs().ma, W2.ma); assert.deepEqual(t.bao(), []);
});
test('FR-130 bấm hai lần: một lời gọi cầu, cùng kết quả; chọn workspace khác lúc đang đổi thì bị từ chối và có câu nói', async () => {
  let tha; const t = await mo({ ds: [W1, W2], dang: W1.ma, cho_dap: { '/workspace/doi': () => new Promise((r) => { tha = r; }) } });
  const a = t.ctx.jigDoiWs(W2.ma), b = t.ctx.jigDoiWs(W2.ma), c = t.ctx.jigDoiWs(''); await ngat();
  assert.equal(await c, false); assert.deepEqual(t.bao(), ['Still switching workspace. Try again in a moment.']);
  tha(); assert.deepEqual(await Promise.all([a, b]), [true, true]); assert.equal(t.post('/workspace/doi').length, 1); assert.equal(t.f('jk').nap, 1);
  const d = t.ctx.jigDoiWs(''); await ngat(); tha(); assert.equal(await d, true, 'đổi xong thì đổi tiếp được');
});
test('FR-130 câu trả lời đọc /workspace về trễ, sau lần đổi, không kéo cửa sổ về workspace cũ; jigWsLai lúc đang đổi thì chờ', async () => {
  let cu; const t = await mo({ ds: [W1, W2], dang: W1.ma, cho_dap: { '/workspace': (n) => (n === 2 ? new Promise((r) => { cu = r; }) : undefined) } });
  const tre = t.ctx.jigWsLai(); await ngat();
  assert.equal(await t.ctx.jigDoiWs(W2.ma), true); t.S.hong['/cai-dat/trang-thai'] = 'mat'; cu(); await tre; await ngat();  // không để lần đọc trang-thai sau đó che lỗi
  assert.equal(t.ctx.jigWs().ma, W2.ma); assert.equal(t.dang().ma, W2.ma);
  let tha; const s = await mo({ ds: [W1, W2], dang: W1.ma, cho_dap: { '/workspace/doi': () => new Promise((r) => { tha = r; }) } });
  const d = s.ctx.jigDoiWs(W2.ma); await ngat(); const n = s.S.goi.filter((x) => x[0] === '/workspace').length; const l = s.ctx.jigWsLai(); await ngat();
  assert.equal(s.S.goi.filter((x) => x[0] === '/workspace').length, n, 'chưa đọc khi đang đổi'); tha(); await d; assert.equal((await l).ma, W2.ma);
});
test('FR-130 chọn workspace đang dùng thì không làm gì; All projects mở bằng mã rỗng hay bỏ trống', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma }); assert.equal(await t.ctx.jigDoiWs(W1.ma), true); assert.deepEqual([t.post('/workspace/doi'), t.nap()], [[], '']);
  assert.equal(await t.ctx.jigDoiWs(), true); assert.equal(t.ctx.jigWs().ma, ''); assert.deepEqual(t.hien(), [...CC, 'cai-dat']);
});
test('FR-131 đổi kèm muc của Waiting: ghi jig-mo-muc đúng khuôn, sang Jenkins hay Git, Project của mục được nhớ; hỏng thì không ghi', async () => {
  const x = { loai: 'build', du_an: 'tool', url: 'https://j/1', repo: 'runner' }, t = await mo({ ds: [W1, W2], dang: W1.ma, hash: '#cho', kho: { ['jig-ws-' + W2.ma]: '{"cong_cu":"api","du_an":"pay"}' } });
  assert.equal(await t.ctx.jigDoiWs(W2.ma, { du_an: 'tool', muc: x }), true);
  assert.equal(t.S.du_an, 'tool'); const m = JSON.parse(t.phien['jig-mo-muc']); assert.ok(Math.abs(Date.now() - m.t) < 5000); delete m.t; assert.deepEqual(m, x);
  assert.equal(t.man(), 'jenkins'); assert.equal(t.nho(W2.ma).du_an, 'tool');
  const s = await mo({ ds: [W1, W2], dang: W1.ma }); s.S.job = true; await s.ctx.jigDoiWs(W2.ma, { du_an: 'tool', muc: x }); assert.ok(!('jig-mo-muc' in s.phien)); assert.deepEqual(s.nho(W2.ma), {});
  const g = await mo({ ds: [W1, W2], dang: W1.ma, kho: { ['jig-ws-' + W2.ma]: '{"cong_cu":"api"}' } }); await g.ctx.jigDoiWs(W2.ma, { du_an: 'pay', muc: { loai: 'mr', du_an: 'pay' } }); assert.equal(g.man(), 'api', 'Git không có trong workspace: về Công cụ đã nhớ');
  assert.equal(await (async () => { const a = await mo({ ds: [W1], dang: '' }); await a.ctx.jigDoiWs('', { du_an: 'pay', muc: { loai: 'mr', du_an: 'pay' } }); return a.S.du_an + ' ' + a.man(); })(), 'pay git', 'cùng workspace, khác Project');
});
test('FR-131 số trên thanh bên: theo k.dem của Waiting, không cộng phần ngoai; đổi workspace thì số cũ không đứng lại', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma }), n = () => t.$('#n-cho').textContent; t.ctx.railCho('3');
  await t.moMenu(); assert.equal(n(), '3', 'mở menu không đụng số'); await t.ctx.jigDoiWs(W2.ma); assert.equal(n(), '1', 'số đã biết của workspace mới'); await t.ctx.jigDoiWs(''); assert.equal(n(), '4');
  const s = await mo({ ds: [W1, W2], dang: W1.ma }); s.ctx.railCho('3'); await s.ctx.jigDoiWs(W2.ma); assert.equal(s.$('#n-cho').textContent, '', 'chưa biết thì để trống chờ Waiting báo');
  // Waiting Midnight (FR-174): số rail và Dock là MR + build chờ, 0 thì trống, nguồn lỗi thì «?»; Dock chỉ cửa sổ chính (FR-137)
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'man', 'cho', 'trang', 'cho.js'), 'utf8'), /t = n === '0' \? '' : n;\s*shell\('railCho', t\);[\s\S]{0,200}soDock\(t\)/);
});
test('FR-131 đang ở SSH với Explorer mở: đổi sang Công cụ khác thì Explorer đóng, lần bấm SSH sau mở lại đúng', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, hash: '#ssh' }); t.$('aside a.muc[data-man=ssh]').click(); assert.ok(t.$('#ssh-nav').classList.contains('mo'));
  await t.ctx.jigDoiWs(W2.ma); assert.ok(!t.$('#ssh-nav').classList.contains('mo'));
});

// ── Nhớ riêng, không tự vào PROD ──
test('AC-200 Công cụ nhớ theo workspace: ghi ở mỗi lần chuyển màn; Setup không được nhớ; màn mặc định lúc mở app không đè phần nhớ', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, kho: { ['jig-ws-' + W1.ma]: '{"cong_cu":"ssh"}' } });
  assert.equal(t.man(), 'ssh', 'app mở lại ở Công cụ đã nhớ'); t.$('aside a.muc[data-man=git]').click(); assert.equal(t.nho(W1.ma).cong_cu, 'git');
  t.$('aside a.muc[data-man=cai-dat]').click(); assert.equal(t.nho(W1.ma).cong_cu, 'git'); await t.ctx.jigDoiWs(''); t.$('aside a.muc[data-man=api]').click(); assert.equal(t.nho('all').cong_cu, 'api'); assert.equal(t.nho(W1.ma).cong_cu, 'git');
  const r = await mo({ ds: [W1], dang: W1.ma, hash: '#cho', phien: { 'jig-ws-dang': JSON.stringify(W1) }, kho: { ['jig-ws-' + W1.ma]: '{"cong_cu":"ssh"}' } }); assert.equal(r.man(), 'cho', 'tải lại cửa sổ thì ở màn đang xem');
  const a = await mo({ ds: [W1], dang: '', kho: { 'jig-ws-all': '{"cong_cu":"api"}' } }); assert.equal(a.man(), 'jenkins', 'All projects mở app như 1.17');
  const h = await mo({ ds: [W1], dang: W1.ma, kho: { ['jig-ws-' + W1.ma]: '{"cong_cu":"argo"}' } }); assert.equal(h.man(), 'jenkins', 'Công cụ đã nhớ không còn trong workspace');
  const x = await mo({ ds: [W1], dang: W1.ma, vai: { xong: false }, kho: { ['jig-ws-' + W1.ma]: '{"cong_cu":"ssh"}' } }); assert.equal(x.man(), 'ssh', 'FR-173, Q-M8: không còn Setup theo bước, cờ xong của vai.json không chen vào');
});
test('AC-200 mở app: env PROD bị bỏ khỏi phần nhớ, và jig-ws-dang có trước khi khung nào nạp; env khác giữ nguyên', async () => {
  for (const e of ['prod', 'PROD']) {
    const t = await mo({ ds: [W1], dang: W1.ma, kho: { 'jig-ws-cuoi': JSON.stringify(W1), ['jig-ws-' + W1.ma]: JSON.stringify({ env: e, du_an: 'cfm' }), 'jig-env': 'prod' } });
    assert.equal(JSON.parse(t.S.lucTaoKhung.phien['jig-ws-dang']).ma, W1.ma, 'trang đầu tiên đã đọc đúng workspace'); assert.equal(JSON.parse(t.S.lucTaoKhung.kho['jig-ws-' + W1.ma]).env, undefined);
    assert.deepEqual(t.nho(W1.ma), { du_an: 'cfm' }); assert.equal(t.kho['jig-env'], 'prod', 'env của All projects không bị đụng khi đang ở workspace');
  }
  const u = await mo({ ds: [W1], dang: W1.ma, kho: { 'jig-ws-cuoi': JSON.stringify(W1), ['jig-ws-' + W1.ma]: '{"env":"uat"}' } }); assert.equal(u.nho(W1.ma).env, 'uat'); u.$('aside a.muc[data-man=git]').click(); assert.equal(u.f('gt').goi.at(-1), 'env uat');
  const p = await mo({ ds: [W1], dang: W1.ma, kho: { ['jig-ws-' + W1.ma]: '{"env":"preprod"}' } }); assert.equal(p.nho(W1.ma).env, 'preprod', 'PREPROD không phải PROD');
  const l = await mo({ ds: [W1], dang: W1.ma, kho: { ['jig-ws-' + W1.ma]: '{"env":"prod"}' } }); assert.equal(l.nho(W1.ma).env, undefined, 'thiếu jig-ws-cuoi vẫn bỏ khi đọc được /workspace');
  const a = await mo({ ds: [W1], dang: '', kho: { 'jig-ws-cuoi': JSON.stringify({ ...W1, ma: '', ten: 'All projects' }), 'jig-env': 'prod' } }); assert.ok(!('jig-env' in a.S.lucTaoKhung.kho), 'đã dùng workspace thì All projects cũng không tự vào PROD');
});
test('AC-200 tải lại cửa sổ (còn jig-ws-dang): env người dùng đang chọn giữ nguyên, kể cả PROD', async () => {
  const t = await mo({ ds: [W1], dang: W1.ma, phien: { 'jig-ws-dang': JSON.stringify(W1) }, kho: { ['jig-ws-' + W1.ma]: '{"env":"prod"}' } });
  assert.equal(t.nho(W1.ma).env, 'prod');
});
test('AC-200 đổi workspace: env PROD của workspace sắp vào bị bỏ, của workspace rời đi thì không đụng; vào All projects bỏ jig-env PROD', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, phien: { 'jig-ws-dang': JSON.stringify(W1) }, kho: { ['jig-ws-' + W1.ma]: '{"env":"prod"}', ['jig-ws-' + W2.ma]: '{"env":"prod","du_an":"pay"}', 'jig-env': 'prod' } });
  let luc; t.f('jk').location.replace = () => { luc = 'env ' + t.nho(W2.ma).env; };
  await t.ctx.jigDoiWs(W2.ma); assert.equal(luc, 'env undefined', 'bỏ trước khi trang nạp lại'); assert.equal(t.nho(W2.ma).du_an, 'pay'); assert.equal(t.nho(W1.ma).env, 'prod'); assert.equal(t.kho['jig-env'], 'prod');
  await t.ctx.jigDoiWs(W1.ma); assert.equal(t.nho(W1.ma).env, undefined); await t.ctx.jigDoiWs(''); assert.ok(!('jig-env' in t.kho));
});
test('AC-200 cầu tự về workspace khác (Project bị xoá ở Setup): jigWsLai cũng bỏ PROD của workspace sắp vào', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, kho: { 'jig-env': 'prod' } }); t.S.dang = ''; t.S.ds = [W2]; await t.ctx.jigWsLai(); assert.equal(t.ctx.jigWs().ma, ''); assert.ok(!('jig-env' in t.kho));
});
test('AC-200 chuyển Công cụ theo env của workspace, không theo jig-env; workspace chưa nhớ env thì không lấy jig-env', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, kho: { 'jig-env': 'prod', ['jig-ws-' + W1.ma]: '{"env":"sit"}' } });
  t.$('aside a.muc[data-man=git]').click(); assert.equal(t.f('gt').goi.at(-1), 'env sit');
  await t.ctx.jigDoiWs(W2.ma); t.$('aside a.muc[data-man=secret]').click(); assert.equal(t.f('sm').goi.at(-1), 'env null');
  t.kho['jig-env'] = 'uat'; await t.ctx.jigDoiWs(''); t.$('aside a.muc[data-man=jenkins]').click(); assert.equal(t.f('jk').goi.at(-1), 'env uat');
});
test('AC-200 phần nhớ hỏng, kho bị cấm: Khung vẫn chạy, coi như chưa nhớ gì', async () => {
  for (const x of ['{', '[]', '5', 'null']) { const t = await mo({ ds: [W1, W2], dang: W1.ma, phien: { 'jig-ws-dang': x }, kho: { 'jig-ws-cuoi': x, ['jig-ws-' + W2.ma]: x } }); assert.equal(await t.ctx.jigDoiWs(W2.ma), true, x); assert.equal(t.man(), 'jenkins'); assert.deepEqual(t.nho(W2.ma), { cong_cu: 'jenkins' }); }
  const c = await mo({ ds: [W1, W2], dang: W1.ma, phien: { __cam: 1 }, kho: { __cam: 1 } }); assert.equal(c.ctx.jigWs().ma, W1.ma); assert.equal(await c.ctx.jigDoiWs(W2.ma), true);
});
test('AC-200 jigWsLai sau khi Setup sửa: tên, màu, Project của W đang dùng được ghi lại, ô vẽ lại, menu đang mở dựng lại và giữ focus', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma }); await t.moMenu(); t.phim('ArrowDown'); t.S.ds[0].ten = 'Class For Me'; t.S.ds[0].mau = 2; t.S.ds.push(thuong(RONG));
  const w = await t.ctx.jigWsLai(); assert.equal(w.ten, 'Class For Me'); assert.equal(t.dang().mau, 2); assert.equal(t.$('#rail-ws').textContent, 'C'); assert.equal(t.$('#rail-ws').style['--ws'], 'var(--ws-2)');
  assert.deepEqual(t.muc().slice(0, 4).map((b) => b.querySelector('.ws-ten').textContent), ['All projects', 'Class For Me', 'Pay and Tools', 'Old team']); assert.equal(t.doc.activeElement.dataset.ws, W2.ma);
});
test('FR-129 hợp đồng với Setup: jigWsLai ghi jig-ws-dang trước khi xong, không bao giờ reject; phần nhớ của workspace đã xoá không sống lại', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma, hash: '#git' }); t.$('aside a.muc[data-man=jenkins]').click(); assert.equal(t.nho(W1.ma).cong_cu, 'jenkins');
  t.S.ds = [W2]; t.S.dang = ''; delete t.kho['jig-ws-' + W1.ma];  // Setup xoá workspace đang dùng và phần nhớ của nó
  let luc; await t.ctx.jigWsLai().then(() => { luc = t.dang().ma; }); assert.equal(luc, ''); await ngat();
  t.$('aside a.muc[data-man=api]').click(); assert.ok(!('jig-ws-' + W1.ma in t.kho));
  assert.equal(await t.ctx.jigDoiWs(W2.ma, {}), true, 'nút Use: không có du_an, muc'); assert.deepEqual(t.post('/workspace/doi'), [{ ma: W2.ma, du_an: 'pay' }]);
  for (const u of ['/workspace', '/cai-dat/trang-thai', '/workspace/doi']) t.S.hong[u] = 'mat';
  const d = t.ctx.jigDoiWs(''); assert.equal((await t.ctx.jigWsLai()).ma, W2.ma, 'đang đổi mà đổi hỏng: vẫn xong, trả W đang dùng'); assert.equal(await d, false);
});
test('AC-198 số chờ, hai Project trùng tên: có ma_loi, ma_doc thì chỉ workspace chứa đúng Project thành «?»; thiếu mã thì cả hai thành «?»', async () => {
  const ds_da = [DU_AN[0], { ma: 'pay', ten: 'Core' }, { ma: 'tool', ten: 'Core' }], P = { ...W2, ma: 'dddddddd', ten: 'P', du_an: ['pay'] }, T = { ...W2, ma: 'eeeeeeee', ten: 'T', du_an: ['tool'] };
  const so = async (x) => { const t = await mo({ ds: [W1, P, T], dang: W1.ma, ds_da, cho: { ...CHO, ngoai: { ...CHO.ngoai, ...x } } }); await t.moMenu(); return t.muc().slice(0, 4).map((b) => b.querySelector('.ws-so').textContent); };
  assert.deepEqual(await so({ loi: ['Core'], ma_loi: ['tool'], ma_doc: [] }), ['?', '3 waiting', '1 waiting', '?']);
  assert.deepEqual(await so({ dang_doc: ['Core'], ma_doc: ['pay'], ma_loi: [] }), ['?', '3 waiting', '?', '']);
  assert.deepEqual(await so({ loi: ['Core'], ma_loi: ['tool'], dang_doc: ['Core'] }), ['?', '3 waiting', '?', '?'], 'trường nào thiếu mã thì trường đó theo tên');
  assert.deepEqual(await so({ loi: ['Core'] }), ['?', '3 waiting', '?', '?']);
  assert.deepEqual(await so({ loi: ['Core'], ma_loi: [] }), ['?', '3 waiting', '?', '?'], 'mã thiếu so với tên thì không tin mã');
  assert.deepEqual(await so({ loi: ['Core'], ma_loi: ['moi'], ma_doc: [] }), ['?', '3 waiting', '1 waiting', ''], 'Project chưa có trong danh sách vẫn làm All projects thành «?»');
  assert.deepEqual(await so({ loi: [], ma_loi: [], dang_doc: [], ma_doc: [] }), ['4 waiting', '3 waiting', '1 waiting', '']);
});

// ── L-18, L-32 (W20-10): câu báo nổi theo prototype khi đã có workspace; chưa có thì y như 1.17 ──
test('L-18, L-32 baoNho: có workspace thì vào ô báo góc phải dưới, role=status, xếp chồng, mất sau 5,2 s, không lấy focus; chưa có workspace thì như 1.17', async () => {
  const t = await mo({ ds: [W1, W2], dang: W1.ma }), dau = t.doc.activeElement;
  t.ctx.baoNho('A saved.'); t.ctx.baoNho('B is in Jig.');
  const o = t.$('.bao-noi-ds');
  assert.ok(o, 'có ô báo'); assert.equal(o.parentNode, t.doc.body);
  assert.deepEqual(t.$$('.bao-nho').map((b) => [b.parentNode === o, b.getAttribute('role'), b.textContent]), [[true, 'status', 'A saved.'], [true, 'status', 'B is in Jig.']], 'câu mới ở dưới, không câu nào che câu nào');
  assert.equal(t.doc.activeElement, dau, 'không lấy focus');
  assert.equal(t.chuaHen(5200), 2); assert.equal(t.chuaHen(4000), 0);
  await t.chayHen(5200); assert.deepEqual(t.$$('.bao-nho'), []);
  const i = SHELL.indexOf('.bao-noi-ds{'), css = SHELL.slice(i, SHELL.indexOf('}', i));
  // FR-169 (Midnight): ô báo ở góc như .toasts của prototype (right, bottom --s-7, rộng tới 420)
  assert.match(css, /position:fixed/); assert.match(css, /right:var\(--s-7\)/); assert.match(css, /bottom:var\(--s-7\)/); assert.match(css, /max-width:420px/);
  const k = await mo();
  k.ctx.baoNho('Copied x');
  assert.equal(k.$('.bao-noi-ds'), null, 'SM-WC1: không có ô báo');
  assert.deepEqual(k.$$('.bao-nho').map((b) => [b.parentNode === k.doc.body, b.className, b.getAttribute('role')]), [[true, 'bao-nho', 'status']]);
  assert.equal(k.chuaHen(4000), 1); assert.equal(k.chuaHen(5200), 0);
  k.ctx.baoNho('Team saved.', true);
  assert.equal(k.$('.bao-noi-ds').children.length, 1, 'câu của mục Workspaces (moi) đi kiểu mới cả khi chưa có workspace nào: tạo workspace đầu tiên');
});

// ── FR-213 (Jig Midnight, bước Ghép): Setup › Tools › Tools on the rail là nguồn của rail (thay vai) ──
test('FR-213 công cụ tắt ở Setup › Tools: ẩn khỏi rail từ lúc mở app (jig-m-rail-an), bấm tới thì nói lý do; Setup lưu xong gọi jigRailAn là ẩn ngay', async () => {
  const t = await mo({ ds: [W1], dang: W1.ma, kho: { 'jig-m-rail-an': '["git"]' } });
  assert.ok(!t.hien().includes('git'), 'GitLab tắt: không có trên rail');
  assert.ok(t.hien().includes('jenkins') && t.hien().includes('cai-dat'), 'công cụ khác và Setup vẫn có');
  t.kho['jig-m-rail-an'] = '["git","ssh"]'; t.ctx.jigRailAn(['git', 'ssh']);
  assert.ok(!t.hien().includes('ssh'), 'lưu ở Setup: ẩn ngay, không nạp lại');
  t.kho['jig-m-rail-an'] = '[]'; t.ctx.jigRailAn([]);
  assert.ok(t.hien().includes('git') && t.hien().includes('ssh'), 'bật lại: hiện lại');
  const h = await mo({ ds: [W1], dang: W1.ma, kho: { 'jig-m-rail-an': '{hỏng' } });
  assert.ok(h.hien().includes('git'), 'kho hỏng: coi như không tắt gì');
});
test('AC-372 shell thật: jigThaoTac/keydown của shell đặt lại mốc rảnh của cửa sổ; jigBan gom jigDangDo của mọi khung (ném = không bận); /setup/nghi khuôn lạ thì mặc định bật 15', async () => {
  const t = await mo({ ds: [W1], dang: W1.ma, hash: '#jenkins' }), goc = Date.now;
  try {
    let gio = goc.call(Date) + 3600 * 1000; Date.now = () => gio;
    const m0 = t.ctx.jigNghiMoc(); (t.doc.nghe.keydown || []).forEach((f) => f({ type: 'keydown' })); assert.equal(t.ctx.jigNghiMoc(), gio); assert.ok(gio > m0);
    gio += 1000; t.ctx.jigThaoTac(); assert.equal(t.ctx.jigNghiMoc(), gio);
  } finally { Date.now = goc; }
  assert.equal(t.ctx.jigBan(), false);
  t.f('gt').doi = 'a draft MR comment'; assert.equal(t.ctx.jigBan(), true, 'khung ẩn, chưa hiện, vẫn tính');
  t.f('gt').doi = null; t.f('jk').jigDangDo = () => { throw new Error('x'); }; assert.equal(t.ctx.jigBan(), false);
  assert.ok(t.S.goi.some(([u]) => u === '/setup/nghi')); assert.deepEqual(t.ctx.jigNghiCfg(), { bat: true, phut: 15 });
});

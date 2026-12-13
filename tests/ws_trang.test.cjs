// FR-131, FR-132 (AC-197, AC-200) phần trang: hàng Project theo workspace, Waiting ngoài workspace, API nạp lại khi đổi Project, nhớ riêng từng workspace.
// Mã thật của chung.js, trang Waiting, Jenkins, Git, Argo, Secrets, API trên DOM giả; cầu giả; hàm top.* của Khung là đồ giả theo hop-dong.md.
// JIG_GOC trỏ tới cây 1.17 (git archive b99a7f1) thì các test «SM-WC1» vẫn phải xanh: chúng là ảnh chụp hành vi 1.17.
const test = require('./go_122.cjs')(require('./go_122.cjs')(require('node:test'), [
  "SM-WC1 AC-197 cho: chưa có workspace thì hàng Project như 1.17, hàng mục không thêm gì",
  "SM-WC1 AC-197 jenkins: chưa có workspace thì hàng Project như 1.17, hàng mục không thêm gì",
  "SM-WC1 AC-197 git: chưa có workspace thì hàng Project như 1.17, hàng mục không thêm gì",
  "SM-WC1 AC-197 argo: chưa có workspace thì hàng Project như 1.17, hàng mục không thêm gì",
  "SM-WC1 AC-197 api: chưa có workspace thì hàng Project như 1.17, hàng mục không thêm gì",
  "SM-WC1 AC-200: chưa có workspace, env chung là PROD: mở lại vẫn PROD như 1.17, dù Khung chưa kịp ghi jig-ws-dang",
  "SM-WC1 AC-200: chưa có workspace, API còn ap-env PROD mà chưa có env chung: như 1.17; có env chung thì theo env chung",
  "SM-WC1 AC-200: mục đang xem đọc lại từ sessionStorage theo tên trang",
  "AC-197, FR-135 All projects khi máy đã có workspace: từ hai Project thì gộp nên không hàng tab; chỉ một Project thì hàng như 1.17 và nút +",
  "AC-197 workspace một Project, jenkins: không hàng Project; Connections rồi Activity ở cuối hàng mục, đúng một lần dù vẽ lại",
  "AC-197 workspace một Project, git: không hàng Project; Connections rồi Activity ở cuối hàng mục, đúng một lần dù vẽ lại",
  "AC-197 workspace một Project: bấm mục khác không biến Connections, Activity thành tab (không aria-selected, không onclick của tab)",
  "AC-197 workspace một Project, cho: giữ một hàng ghi workspace · Project, có Connections và Activity, không tab, không nút +",
  "AC-197 workspace một Project, argo: giữ một hàng ghi workspace · Project, có Connections và Activity, không tab, không nút +",
  "L-01 AC-197 workspace một Project, api: một hàng: nhãn workspace · Project đầu hàng mục, rồi Requests, Settings, Connections, Activity; vẽ lại không nhân đôi",
  "FR-135 workspace nhiều Project: không hàng tab; Jenkins, Git, Secrets như workspace một Project; Waiting, Argo, API ghi tên workspace",
  "AC-197 workspace được sửa khi trang đang mở: một Project ⇄ nhiều Project ⇄ All, hàng vẽ lại đúng, không để sót nút",
  "AC-197 cho: mở lại màn sau khi Setup sửa hay xoá workspace, không nạp lại trang: 1 → nhiều, nhiều → 1, bị xoá → All",
  "AC-197 jenkins: mở lại màn sau khi Setup sửa hay xoá workspace, không nạp lại trang: 1 → nhiều, nhiều → 1, bị xoá → All",
  "AC-197 git: mở lại màn sau khi Setup sửa hay xoá workspace, không nạp lại trang: 1 → nhiều, nhiều → 1, bị xoá → All",
  "AC-197 argo: mở lại màn sau khi Setup sửa hay xoá workspace, không nạp lại trang: 1 → nhiều, nhiều → 1, bị xoá → All",
  "AC-197 api: mở lại màn sau khi Setup sửa hay xoá workspace, không nạp lại trang: 1 → nhiều, nhiều → 1, bị xoá → All",
  "AC-197 không đọc được trang-thai: giữ trang như đang có, không lỗi, lần sau đọc được thì vẽ",
  "AC-197 đổi Project ở trang nào cũng nạp lại cả sáu trang và Setup, đúng một lần, kể cả chưa có workspace và All projects",
  "AC-197 API có việc gõ dở thì đổi Project ở trang khác hỏi trước; Cancel là không gọi cầu, không nạp lại trang nào",
  "AC-197 API: việc dở gồm request đang sửa, Settings, hộp Import, request đang chạy; lưu hay mở request khác thì hết",
  "AC-197 đổi Project khi không có hàng Project (workspace một Project): không mở khoá nút nào, lỗi của cầu hiện ra",
  "AC-197 Waiting: dòng «N more in other workspaces» cuối danh sách, đóng sẵn; số trong workspace không đổi",
  "L-05, L-06 Waiting trong workspace: tên Project kèm chấm màu của chính Project; cầu cũ không có mau thì theo thứ tự; chưa có workspace thì chữ đậm như 1.17, không chấm",
  "AC-197 Waiting mở dòng ngoài: tên Project và nút Open in <workspace>; Project không ở workspace nào thì Open in All projects; không có nút duyệt",
  "AC-197 Open in <workspace> gọi top.jigDoiWs với mã workspace, Project và mục; Project ngoài mọi workspace thì mã rỗng; không gọi /du-an/doi",
  "AC-197 Open in <workspace>: đang đổi thì khoá nút; người dùng Cancel thì ở lại, mở khoá, con trỏ về nút; Khung ném lỗi thì báo",
  "AC-197 trang mở lẻ hay Khung chưa có jigDoiWs: báo mở trong app, không lỗi, không đổi Project",
  "AC-196 nguồn ngoài lỗi: ghi tên và could not be read, không số; số trong workspace không thành «?», không At least",
  "AC-196 nguồn ngoài đang đọc: nói đang đọc, không số, tự hỏi lại và cập nhật; không vẽ lại danh sách trong workspace, không khoá Refresh",
  "AC-196 đang đọc mà hỏi lại không được: thành could not be read, không treo; workspace đã đổi thì đọc lại cả trang",
  "AC-197 Waiting vẽ lại (60 giây, đọc lại) thì phần đang mở vẫn mở, con trỏ giữ đúng nút",
  "AC-197 Waiting trong workspace: câu đầu và câu rỗng nêu tên workspace; All projects giữ câu cũ và không có dòng ngoài",
  "AC-197 Waiting: mở lại màn sau khi Setup sửa hay xoá workspace thì đọc lại; câu đầu, số, dòng ngoài theo workspace mới",
  "AC-197 Waiting: lượt đọc gửi từ workspace cũ về muộn thì bỏ; lượt Refresh cùng workspace về muộn vẫn dùng",
  "AC-197 Waiting: tên workspace có ký tự đặc biệt của replace hiện đúng nguyên văn",
  "AC-200 env của workspace nhớ ở jig-ws-<mã>, không đụng jig-env và ap-env; chỉ sửa trường của mình",
  "AC-200 mục đang xem nhớ theo workspace và Công cụ, không qua sessionStorage; mục không còn thì mục đầu",
  "AC-200 đổi Project thành công thì nhớ Project của workspace và bỏ PROD đã nhớ; cầu từ chối hay người dùng Cancel thì không nhớ gì",
  "AC-200 PROD theo cửa sổ: đã có workspace thì chỉ ở sessionStorage jig-env-prod, localStorage không giữ PROD; chọn env khác thì xoá",
  "AC-200 All projects khi máy đã có workspace: Khung xoá jig-env PROD rồi thì ap-env PROD không kéo API vào PROD",
  "AC-200 mở app trong workspace khi Khung chưa kịp ghi jig-ws-dang: PROD của All và của workspace đều không tự mở; env về thấp nhất; mục về mục đã nhớ",
  "AC-200 mở mục theo ý người dùng trước khi biết workspace thì không bị kéo về mục đã nhớ",
  "AC-200 chỉ nhớ bốn trường; không nhớ kế hoạch, mã xác nhận, chữ ô bí mật, dù đã gõ",
], "hàng Project, Open in <workspace>, nhớ env theo trang của trang 1.22; Midnight: workspace ở shell, env qua JIG.envTabs và chung.js envNho, việc ở workspace khác ở cho_midnight"), [  // AC-392: trang Secrets 1.22 (secret.js) gỡ
  "SM-WC1 AC-197 secret: chưa có workspace thì hàng Project như 1.17, hàng mục không thêm gì",
  "SM-WC1 AC-200: chưa có workspace thì chỗ nhớ như 1.17 (jig-env, sessionStorage theo tên trang), không khoá jig-ws nào được ghi, kể cả khi đổi Project",
  "AC-197 workspace một Project, secret: không hàng Project; Connections rồi Activity ở cuối hàng mục, đúng một lần dù vẽ lại",
  "AC-197 secret: mở lại màn sau khi Setup sửa hay xoá workspace, không nạp lại trang: 1 → nhiều, nhiều → 1, bị xoá → All",
  "AC-200 env đã nhớ không còn: lấy env đầu tiên; nhớ hỏng (JSON lạ, mảng, số) thì coi như chưa nhớ",
  "AC-200 All projects khi máy đã có workspace: Project nhớ ở jig-ws-all, env vẫn ở jig-env, không mất",
  "AC-200 jig-env-prod của workspace khác, hỏng, hay không phải PROD thì bỏ qua",
  "AC-200 tạo workspace đầu tiên khi env chung đang là PROD: PROD rời localStorage, tải lại thì về env thấp nhất",
  "AC-200 workspace của cửa sổ đã đổi hay bị xoá mà trang chưa vẽ lại: không ghi nhầm chỗ, không dựng lại phần nhớ đã xoá; vẽ lại rồi thì ghi bình thường",
  "AC-200 đã có workspace mà localStorage còn PROD (bản cũ ghi): bỏ qua và dọn; workspace cuối bị xoá mà jig-env còn PROD thì không tự vào PROD",
  "AC-200 mở app trong workspace khi Khung chưa kịp ghi: env đã nhớ (không phải PROD) của workspace thay env của All",
  "AC-200 Khung ghi jig-ws-dang sau khi trang nạp, trước trang-thai: env bấm tay vào đúng workspace, không vào jig-env",
  "AC-200 jig-ws-dang hỏng thì coi là All rồi sửa theo trang-thai; không đọc được trang-thai thì không vào PROD",
], 'trang Secrets 1.22 gỡ ở AC-392');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom } = require('./dom_gia.cjs');

const doc_ = (f) => fs.readFileSync(path.join(process.env.JIG_GOC || path.join(__dirname, '..'), f), 'utf8');
const CHUNG = doc_('ui/chung.js');
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };
const sach = (x) => JSON.parse(JSON.stringify(x));
const NOW = Date.now();

const DA = [{ ma: 'cfm', ten: 'ClassForMe', so_repo: 3 }, { ma: 'pay', ten: 'Pay Core', so_repo: 2 }, { ma: 'tool', ten: 'Tooling', so_repo: 1 }];
const W1 = { ma: 'aaaaaaaa', ten: 'CFM', mau: 1, du_an: ['cfm'], cong_cu: ['cho', 'jenkins', 'git', 'argo', 'secret', 'api'] };
const W2 = { ma: 'bbbbbbbb', ten: 'CFM and Pay', mau: 5, du_an: ['cfm', 'pay'], cong_cu: ['cho', 'jenkins'] };
const ALL = { ma: '', ten: 'All projects', mau: 0, du_an: ['cfm', 'pay', 'tool'], cong_cu: [] };
const TT = (dang, ds = [W1, W2], them = {}) => ({ du_an: { ma: 'cfm', ten: 'ClassForMe', doi_chieu: true }, du_an_ds: DA, thieu: { jenkins: [], secret: [], api: [] }, ...(dang ? { ws: { ds, dang, toi_da: 20, ten_dai: 40, so_mau: 7, hong: false } } : {}), ...them });

const TRANG = { cho: 'jenkins', jenkins: 'jenkins', git: 'jenkins', argo: 'jenkins', secret: 'secret', api: 'api' };
// Một trang thật. tt: /cai-dat/trang-thai; phien: sessionStorage; kho: localStorage; dap: câu trả lời khác của cầu; jigDoiWs: hàm của Khung; le: mở lẻ (top là chính nó).
async function mo(cc, { tt = TT(ALL, []), phien = {}, kho = {}, dap = {}, jigDoiWs, le = false, env, xacNhan = true, khung = {}, choNap = true } = {}) {
  const html = cc === 'api' ? doc_('man/api/trang/api.html') : doc_(`man/${cc}/trang/${cc}.html`);
  const than = html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '');
  const doc = taoDom({ tuTao: false });
  doc.title = /<title>([^<]*)/.exec(html)[1];
  doc.body.innerHTML = than.split('<script>')[0];
  for (const n of doc.querySelectorAll('[data-man],[data-v]')) for (const [k, v] of n.attrs) if (k.startsWith('data-')) n.dataset[k.slice(5)] = v;
  doc.body.dataset.can = TRANG[cc];
  const goi = [], ghi = [], hen = [], hoi = [], TTR = { v: tt };
  const tra = (u) => {
    const k = u.split('?')[0];
    if (k in dap) return typeof dap[k] === 'function' ? dap[k](u) : dap[k];
    if (k === '/cai-dat/trang-thai') { if (TTR.v === null) throw new Error('mang'); return TTR.v; }
    if (k === '/ma/nho') return { nho: false, den: 0, luc: '', gio: 4 };
    if (k === '/nhat-ky') return { dong: [], tong: 0, du_an: [], env: [], repo: [] };
    if (k === '/lich-su') return [];
    if (k === '/sm/truong') return { service: [], tep: 'x.json' };
    if (k === '/sm/tep') return { tep: [] };
    if (k === '/sm/sso') return { profile: [], phien: [] };
    if (k === '/api/trang') return { goc: {}, bien: {}, kc: { realm: {} }, req: [], bo: {} };
    if (k === '/du-an/doi') return { ok: true };
    return {};
  };
  const luu = (ten, dau) => { const m = new Map(Object.entries(dau)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { ghi.push([ten, k, String(v)]); m.set(k, String(v)); }, removeItem: (k) => { if (m.has(k)) ghi.push([ten, k, null]); m.delete(k); } }; };
  const ss = luu('phien', phien), ls = luu('kho', kho);
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u, o = {}) => { goi.push([u, o.body ? JSON.parse(o.body) : undefined]); const k = await tra(u); return { ok: true, status: 200, json: async () => k, clone() { return this; } }; },
    setTimeout: (f, t) => { if (t <= 10) return setTimeout(f, 0); hen.push({ f, t }); return hen.length; }, clearTimeout: (i) => { if (typeof i === 'number' && hen[i - 1]) hen[i - 1].bo = true; }, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: ss, localStorage: ls, location: { pathname: '/' + cc, hash: '', reload() { ctx.taiLai = (ctx.taiLai || 0) + 1; } },
    confirm: (c) => { hoi.push(c); return xacNhan; }, alert() {},
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, Option: class { constructor(t, v) { const o = doc.createElement('option'); o.textContent = t; o.value = v; return o; } },
    requestAnimationFrame: () => 0, getComputedStyle: () => ({}), addEventListener: () => {}, navigator: {},
    webkit: { messageHandlers: { soDock: { postMessage: (t) => (ctx.dock = ctx.dock || []).push(t) }, baoMac: { postMessage() {} } } },
  };
  ctx.window = ctx; ctx.self = ctx;
  const goc = doc.querySelector.bind(doc);
  doc.querySelector = (s) => { const n = goc(s); if (n && n.tagName === 'SELECT' && !n.value && n.querySelectorAll('option').length) n.value = n.querySelectorAll('option')[0].value || n.querySelectorAll('option')[0].textContent; return n; };
  const nutKhung = (lop, chu) => (d) => { const b = d.createElement('button'); b.className = lop; b.append(chu); S.nut.push(b); return b; };
  const S = { nut: [], rail: [], hash: '' };
  const tenKhung = { 'ct-khung': 'cho', 'jk-khung': 'jenkins', 'gt-khung': 'git', 'ar-khung': 'argo', 'sm-khung': 'secret', 'ap-khung': 'api', 'cd-khung': 'cai-dat' };
  const cua = (c) => (c === cc ? vm.runInContext('globalThis', ctx) : khung[c] || (khung[c] = { location: { reload() { khung[c].taiLai = (khung[c].taiLai || 0) + 1; } } }));
  const top = { location: { set hash(v) { S.hash = v; } }, document: { querySelectorAll: (q) => q.split(',').map((x) => /#([\w-]+) iframe/.exec(x)).filter(Boolean).filter((m) => tenKhung[m[1]]).map((m) => ({ contentWindow: cua(tenKhung[m[1]]) })), querySelector: () => null },
    ketNoiNut: nutKhung('j-kn ok', 'Connected'), hoatDongNut: nutKhung('j-nut j-nut--phu hd-nut', 'Activity'), veProd() {}, railCho: (t) => S.rail.push(t), ...(jigDoiWs ? { jigDoiWs } : {}) };
  ctx.top = le ? ctx : top; ctx.parent = ctx.top;
  if (le) doc.querySelectorAll = ((f) => (q) => (q.includes('iframe') ? [] : f(q)))(doc.querySelectorAll.bind(doc));
  vm.createContext(ctx);
  const ENVS = env || (cc === 'secret' ? ['sit', 'uat', 'prod'] : ['SIT', 'UAT', 'PROD']);
  const ma = (cc === 'api' ? than.slice(than.indexOf('<script>') + 8, than.lastIndexOf('</script>')) : doc_(`man/${cc}/trang/${cc}.js`).replace('__CONG_CU__', () => doc_('ui/cong-cu.js')));
  vm.runInContext(ma.replace('__CHUNG__', () => CHUNG).replace(/__ENV__/g, JSON.stringify(ENVS)).replace(/__REPO__/g, '{}').replace(/__URL__/g, '{}'), ctx);
  if (choNap) await ngat();
  const $ = (q) => doc.querySelector(q);
  return { cc, ctx, doc, $, S, goi, ghi, hen, hoi, ss: ss.m, ls: ls.m, khung, TTR, top, x: (s) => vm.runInContext(s, ctx), nho: (ma) => JSON.parse(ls.m.get('jig-ws-' + ma) || 'null'),
    man: () => { const n = doc.querySelectorAll('.man').find((m) => m.classList.contains('dang')); return n && n.id.slice(2); },
    muc: async (m) => { doc.querySelectorAll('.nav button').find((b) => b.getAttribute('data-man') === m).click(); await ngat(2); },
    envBam: async (e) => { $('#env-chung').querySelectorAll('button').find((b) => b.dataset.env === e).click(); await ngat(2); },
    veThieu: async () => { await ctx.veThieu(); await ngat(2); } };
}
const DANG = (w) => ({ 'jig-ws-dang': JSON.stringify(w) });
const trongWs = (w, them = {}) => ({ tt: TT(w), phien: DANG(w), ...them });
const hang = (s) => s.$('#du-an-tabs');
// Không có hàng Project: «mục:<số nút Connections, Activity ở hàng mục>», API thêm «|<nhãn workspace ở đầu hàng mục>» (L-01).
const kieuHang = (s) => { const h = hang(s); if (h) return h.children.map((n) => n.textContent).join('|'); const nv = s.$('.nav'), n = nv.querySelector('.ws-nhan'); return 'mục:' + nv.querySelectorAll('.j-kn,.hd-nut').length + (n ? '|' + n.textContent : ''); };

// ── SM-WC1: chưa có workspace nào ──
const HANG_117 = '<nav class="j-tabs" id="du-an-tabs" aria-label="Projects"><span class="dem">Project</span><button class="j-tab j-tab--nho" aria-selected="true">ClassForMe</button><button class="j-tab j-tab--nho" aria-selected="false">Pay Core</button><button class="j-tab j-tab--nho" aria-selected="false">Tooling</button><button class="j-tab j-tab--nho" id="du-an-them" aria-label="Add a project">+</button><button class="j-kn ok">Connected</button><button class="j-nut j-nut--phu hd-nut">Activity</button></nav>';
for (const cc of Object.keys(TRANG)) {
  test('SM-WC1 AC-197 ' + cc + ': chưa có workspace thì hàng Project như 1.17, hàng mục không thêm gì', async () => {
    for (const tt of [TT(null), TT(ALL, [])]) {
      const s = await mo(cc, { tt });
      assert.equal(hang(s).outerHTML, HANG_117);
      assert.equal(s.$('.nav').previousElementSibling, hang(s), 'hàng Project đứng ngay trên hàng mục');
      assert.equal(s.$('.nav').getAttribute('class'), 'nav j-tabs');
      assert.ok(s.$('.nav').children.every((c) => c.textContent === undefined || !c.classList || c.classList.contains('j-tab') || !c.tagName), 'không nút lạ ở hàng mục');
      assert.ok(!s.$('#ct-ngoai'));
      hang(s).querySelector('#du-an-them').click();
      assert.equal(s.S.hash, 'cai-dat');
    }
  });
}

test('SM-WC1 AC-200: chưa có workspace thì chỗ nhớ như 1.17 (jig-env, sessionStorage theo tên trang), không khoá jig-ws nào được ghi, kể cả khi đổi Project', async () => {
  const s = await mo('secret', { kho: { 'jig-env': 'uat' }, phien: { 'Fetch Secrets': 'x' }, tt: TT(ALL, []) });
  s.ghi.length = 0;
  await s.muc('dien'); await s.envBam('sit'); await s.envBam('prod');
  hang(s).querySelectorAll('button').find((b) => b.dataset.ma === 'pay').click(); await ngat();
  assert.deepEqual(s.ghi.filter(([, k]) => !/^ss-/.test(k)), [['phien', s.doc.title, 'dien'], ['kho', 'jig-env', 'sit'], ['kho', 'jig-env', 'prod']]);
  assert.deepEqual(s.goi.filter(([u]) => u === '/du-an/doi').map(([, b]) => sach(b)), [{ ma: 'pay' }]);
  assert.equal(s.ls.get('jig-env'), 'prod', 'All projects giữ cách nhớ cũ');
});

test('SM-WC1 AC-200: chưa có workspace, env chung là PROD: mở lại vẫn PROD như 1.17, dù Khung chưa kịp ghi jig-ws-dang', async () => {
  for (const cc of ['secret', 'api']) {
    const s = await mo(cc, { kho: { 'jig-env': 'prod' }, tt: TT(ALL, []) });
    assert.equal(s.ctx.envDang().toLowerCase(), 'prod', cc);
    assert.ok(!s.ss.has('jig-env-prod')); assert.equal(s.ls.get('jig-env'), 'prod');
  }
});

test('SM-WC1 AC-200: chưa có workspace, API còn ap-env PROD mà chưa có env chung: như 1.17; có env chung thì theo env chung', async () => {
  let s = await mo('api', { kho: { 'ap-env': 'PROD' }, tt: TT(ALL, []) });
  assert.equal(s.ctx.envDang(), 'PROD');
  s = await mo('api', { kho: { 'ap-env': 'PROD', 'jig-env': 'uat' }, tt: TT(ALL, []) });
  assert.equal(s.ctx.envDang(), 'UAT');
  s = await mo('api', { kho: { 'ap-env': 'UAT' }, tt: TT(ALL, []) });
  assert.equal(s.ctx.envDang(), 'UAT');
});

test('SM-WC1 AC-200: mục đang xem đọc lại từ sessionStorage theo tên trang', async () => {
  const t = /<title>([^<]*)/.exec(doc_('man/jenkins/trang/jenkins.html'))[1];
  const s = await mo('jenkins', { phien: { [t]: 'lich-su' }, tt: TT(ALL, []) });
  assert.equal(s.man(), 'lich-su');
});

// ── AC-197: hàng tab ──
test('AC-197, FR-135 All projects khi máy đã có workspace: từ hai Project thì gộp nên không hàng tab; chỉ một Project thì hàng như 1.17 và nút +', async () => {
  const s = await mo('jenkins', { tt: TT(ALL), phien: DANG(ALL) });
  assert.equal(kieuHang(s), 'mục:2');
  assert.equal(kieuHang(await mo('cho', { tt: TT(ALL), phien: DANG(ALL) })), 'All projects|Connected|Activity');
  const mot = { ...ALL, du_an: ['cfm'] }, m = await mo('jenkins', { tt: { ...TT(mot), du_an_ds: DA.slice(0, 1) }, phien: DANG(mot) });
  assert.equal(kieuHang(m), 'Project|ClassForMe|+|Connected|Activity');
});

for (const cc of ['jenkins', 'git', 'secret']) {
  test('AC-197 workspace một Project, ' + cc + ': không hàng Project; Connections rồi Activity ở cuối hàng mục, đúng một lần dù vẽ lại', async () => {
    const s = await mo(cc, trongWs(W1));
    const tabs = s.doc.querySelectorAll('.nav button').filter((b) => b.hasAttribute('data-man')).length;
    for (let i = 0; i < 2; i++) {
      assert.equal(hang(s), null, 'không có hàng Project');
      const nut = s.$('.nav').querySelectorAll('button');
      assert.equal(nut.length, tabs + 2);
      assert.deepEqual(nut.slice(-2).map((b) => b.className), ['j-kn ok', 'j-nut j-nut--phu hd-nut']);
      assert.ok(nut.slice(-2).every((b) => b.parentNode === s.$('.nav')), 'con trực tiếp của .j-tabs để ăn kiểu .j-tabs>.hd-nut');
      assert.ok(s.$('.nav').classList.contains('ws-cum'));
      await s.veThieu();
    }
    assert.equal(s.S.nut.length, 2, 'không xin nút mới khi đã có');
  });
}

test('AC-197 workspace một Project: bấm mục khác không biến Connections, Activity thành tab (không aria-selected, không onclick của tab)', async () => {
  const s = await mo('jenkins', trongWs(W1));
  await s.muc('lich-su');
  assert.ok(s.S.nut.every((b) => !b.hasAttribute('aria-selected')));
  assert.equal(s.man(), 'lich-su');
  assert.ok(s.S.nut.every((b) => !b.onclick));
});

for (const cc of ['cho', 'argo']) {
  test('AC-197 workspace một Project, ' + cc + ': giữ một hàng ghi workspace · Project, có Connections và Activity, không tab, không nút +', async () => {
    const s = await mo(cc, trongWs(W1));
    const h = hang(s);
    assert.equal(h.querySelector('.ws-nhan').textContent, 'CFM · ClassForMe');
    assert.equal(h.querySelector('.ws-nhan').title, 'CFM · ClassForMe');
    assert.equal(h.getAttribute('aria-label'), 'Workspace');
    assert.deepEqual(h.querySelectorAll('button').map((b) => b.textContent), ['Connected', 'Activity']);
    assert.ok(!s.$('.nav').classList.contains('ws-cum'));
  });
}

test('L-01 AC-197 workspace một Project, api: một hàng: nhãn workspace · Project đầu hàng mục, rồi Requests, Settings, Connections, Activity; vẽ lại không nhân đôi', async () => {
  const s = await mo('api', trongWs(W1));
  for (let i = 0; i < 2; i++) {
    assert.equal(hang(s), null, 'không có hàng Project');
    const nv = s.$('.nav'), n = nv.children;
    assert.ok(nv.classList.contains('ws-cum'));
    assert.deepEqual(n.map((x) => x.textContent), ['CFM · ClassForMe', 'Requests', 'Settings', 'Connected', 'Activity']);
    assert.equal(n[0].className, 'ws-nhan'); assert.equal(n[0].title, 'CFM · ClassForMe'); assert.equal(n[0].tagName, 'SPAN');
    assert.deepEqual(n.slice(-2).map((b) => b.className), ['j-kn ok', 'j-nut j-nut--phu hd-nut']);
    await s.veThieu();
  }
});

test('FR-135 workspace nhiều Project: không hàng tab; Jenkins, Git, Secrets như workspace một Project; Waiting, Argo, API ghi tên workspace', async () => {
  for (const cc of Object.keys(TRANG)) {
    const s = await mo(cc, trongWs(W2));
    assert.equal(kieuHang(s), ['jenkins', 'git', 'secret'].includes(cc) ? 'mục:2' : cc === 'api' ? 'mục:2|CFM and Pay' : 'CFM and Pay|Connected|Activity', cc);
    if (hang(s)) assert.equal(hang(s).getAttribute('aria-label'), 'Workspace');
  }
});

test('AC-197 workspace được sửa khi trang đang mở: một Project ⇄ nhiều Project ⇄ All, hàng vẽ lại đúng, không để sót nút', async () => {
  const s = await mo('jenkins', trongWs(W1));
  s.TTR.v = TT({ ...W1, du_an: ['cfm', 'pay'] }); await s.veThieu();
  assert.equal(hang(s), null); assert.equal(s.$('.nav').querySelectorAll('.j-kn,.hd-nut').length, 2);
  s.TTR.v = TT(W1); await s.veThieu();
  assert.equal(hang(s), null); assert.equal(s.$('.nav').querySelectorAll('.j-kn,.hd-nut').length, 2);
  s.TTR.v = TT(ALL, []); await s.veThieu();
  assert.equal(hang(s).outerHTML, HANG_117); assert.equal(s.$('.nav').querySelectorAll('.j-kn,.hd-nut').length, 0);
  const c = await mo('cho', trongWs(W1)); c.TTR.v = TT(ALL, []); await c.veThieu();
  assert.equal(hang(c).outerHTML, HANG_117, 'nhãn Workspace đổi lại thành Projects');
});

// Setup sửa, xoá workspace đang dùng mà Project không đổi thì không nạp lại trang: Khung mở màn chỉ gọi veThieu rồi khiMo (chuyen).
const moMan = async (s, dang, ds = [W1, W2]) => { s.TTR.v = TT(dang, ds); if (ds.length) s.ss.set('jig-ws-dang', JSON.stringify(dang)); else s.ss.delete('jig-ws-dang'); s.ctx.veThieu(); if (s.ctx.khiMo) s.ctx.khiMo(); await ngat(); };
for (const cc of Object.keys(TRANG)) {
  const TRONG = ['jenkins', 'git', 'secret'].includes(cc), AP = cc === 'api', NHIEU = TRONG ? 'mục:2' : AP ? 'mục:2|CFM' : 'CFM|Connected|Activity', HET = TRONG ? 'mục:2' : AP ? 'mục:2|All projects' : 'All projects|Connected|Activity';
  test('AC-197 ' + cc + ': mở lại màn sau khi Setup sửa hay xoá workspace, không nạp lại trang: 1 → nhiều, nhiều → 1, bị xoá → All', async () => {
    const MOT = ['jenkins', 'git', 'secret'].includes(cc) ? 'mục:2' : cc === 'api' ? 'mục:2|CFM · ClassForMe' : 'CFM · ClassForMe|Connected|Activity', hai = { ...W1, du_an: ['cfm', 'pay'] };
    const s = await mo(cc, trongWs(W1)); assert.equal(kieuHang(s), MOT);
    await moMan(s, hai); assert.equal(kieuHang(s), NHIEU, '1 → nhiều');
    await moMan(s, W1); assert.equal(kieuHang(s), MOT, 'nhiều → 1');
    await moMan(s, { ...W1, ten: 'CFM 2' }); assert.equal(kieuHang(s), MOT.replace('CFM ', 'CFM 2 '), 'đổi tên');
    await moMan(s, ALL, [W2]); assert.equal(kieuHang(s), HET, 'bị xoá, còn workspace khác');
    const t = await mo(cc, trongWs(W1, { kho: { ['jig-ws-' + W1.ma]: JSON.stringify({ env: 'uat' }) }, phien: { ...DANG(W1), 'jig-env-prod': JSON.stringify({ ma: W1.ma, env: 'prod' }) } }));
    await moMan(t, ALL, []); assert.equal(hang(t).outerHTML, HANG_117, 'bị xoá, hết workspace: như 1.17');
    assert.ok(!t.$('.nav').classList.contains('ws-cum') && ['.ws-nhan', '.j-kn', '.hd-nut'].every((q) => !t.$('.nav').querySelector(q)), 'hàng mục về như 1.17');
    assert.equal(t.ctx.taiLai, undefined);
    if (t.ctx.envDang) assert.equal(t.ctx.envDang().toLowerCase(), 'sit', 'về All không tự giữ PROD của workspace đã xoá');
  });
}

// AC-368: bỏ test AC-197 «phiên PROD vẫn hiện chip … trước Connections» (trang Secrets 1.22 đã gỡ ở AC-392, không còn phiên PROD); ca âm ở tests/khung_prod.test.cjs
// Trang 1.22 không còn để mo(): chạy ui/chung.js thật trên một trang tối thiểu (hàng mục .nav), workspace một Project, trang secret (WS_MUC).
test('AC-368 workspace một Project ở hàng mục: không chip phiên PROD (#pp-chip), Connections rồi Activity ở cuối, đúng một lần; chung.js không hỏi /phien-prod', async () => {
  const doc = taoDom({ tuTao: false }); doc.title = 'Secrets';
  doc.body.innerHTML = '<nav class="nav"><button data-man="a">A</button><button data-man="b">B</button></nav><section class="man" id="m-a"></section><section class="man" id="m-b"></section>';
  for (const n of doc.querySelectorAll('[data-man]')) n.dataset.man = n.getAttribute('data-man');
  doc.body.dataset.can = 'secret';
  const goi = [], nut = [], ss = new Map(Object.entries(DANG(W1)));
  const tra = (u) => { const k = u.split('?')[0]; if (k === '/cai-dat/trang-thai') return TT(W1); if (k === '/phien-prod') return { co: true, den: Math.floor(Date.now() / 1000) + 3600, vai_ops: true, luc: '15:00' }; return {}; };
  const kn = (lop, chu) => (d) => { const b = d.createElement('button'); b.className = lop; b.append(chu); nut.push(b); return b; };
  const top = { location: {}, document: { querySelectorAll: () => [], querySelector: () => null }, ketNoiNut: kn('j-kn ok', 'Connected'), hoatDongNut: kn('j-nut j-nut--phu hd-nut', 'Activity'), veProd() {}, railCho() {} };
  const ctx = {
    document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u, o = {}) => { goi.push(u); const k = tra(u); return { ok: true, status: 200, json: async () => k, clone() { return this; } }; },
    setTimeout: (f, t) => (t <= 10 ? setTimeout(f, 0) : 0), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    sessionStorage: { getItem: (k) => (ss.has(k) ? ss.get(k) : null), setItem: (k, v) => ss.set(k, String(v)), removeItem: (k) => ss.delete(k) },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { pathname: '/secret', hash: '', reload() {} }, confirm: () => true, alert() {},
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, requestAnimationFrame: () => 0, getComputedStyle: () => ({}), addEventListener: () => {}, navigator: {}, top,
  };
  ctx.window = ctx; ctx.self = ctx; ctx.parent = top;
  vm.createContext(ctx); vm.runInContext(CHUNG, ctx); await ngat();
  await ctx.veThieu(); await ngat(2);
  const nv = doc.querySelector('.nav'), c = nv.children;
  assert.ok(nv.classList.contains('ws-cum'), 'hàng mục mang Connections, Activity');
  assert.equal(doc.querySelector('#pp-chip'), null, 'không chip phiên PROD');
  assert.equal(nv.querySelectorAll('.j-kn').length, 1); assert.equal(nv.querySelectorAll('.hd-nut').length, 1);
  assert.ok(c[c.length - 2].classList.contains('j-kn') && c[c.length - 1].classList.contains('hd-nut'), 'Connections rồi Activity ở cuối');
  assert.deepEqual(goi.filter((u) => String(u).startsWith('/phien-prod')), [], 'không gọi /phien-prod');
  assert.equal(ctx.ppLay, undefined); assert.equal(ctx.PP, undefined);
});

test('AC-197 không đọc được trang-thai: giữ trang như đang có, không lỗi, lần sau đọc được thì vẽ', async () => {
  const s = await mo('jenkins', { tt: null, phien: DANG(W1) });
  assert.equal(hang(s), null);
  s.TTR.v = TT(W1); await s.veThieu();
  assert.equal(s.$('.nav').querySelectorAll('.j-kn,.hd-nut').length, 2);
});

// ── AC-197: API nạp lại khi đổi Project ──
test('AC-197 đổi Project ở trang nào cũng nạp lại cả sáu trang và Setup, đúng một lần, kể cả chưa có workspace và All projects', async () => {
  for (const cc of Object.keys(TRANG)) for (const o of [{ tt: TT(ALL, []) }, { tt: TT(null) }, { tt: TT(ALL), phien: DANG(ALL) }, trongWs(W2)]) {
    const s = await mo(cc, o);
    s.ctx.jigDoiDuAn('pay'); await ngat();
    assert.equal(s.ctx.taiLai, 1, cc);
    for (const k of ['cho', 'jenkins', 'git', 'argo', 'secret', 'api', 'cai-dat'].filter((x) => x !== cc)) assert.equal(s.khung[k].taiLai, 1, cc + ' → ' + k);
  }
});

test('AC-197 API có việc gõ dở thì đổi Project ở trang khác hỏi trước; Cancel là không gọi cầu, không nạp lại trang nào', async () => {
  const a = await mo('api', { tt: TT(ALL), phien: DANG(ALL) });
  assert.equal(a.ctx.jigDangDo(), '', 'mới mở: không có việc dở');
  a.$('#ap-duong').value = '/orders';
  const j = await mo('jenkins', { tt: TT(ALL), phien: DANG(ALL), khung: { api: a.ctx }, xacNhan: false });
  j.ctx.jigDoiDuAn('pay'); await ngat();
  assert.deepEqual(j.hoi, ['Switching project discards unsaved or running work: changes to a request in API. Switch anyway?']);
  assert.equal(j.goi.filter(([u]) => u === '/du-an/doi').length, 0);
  assert.equal(j.ctx.taiLai, undefined); assert.equal(a.ctx.taiLai, undefined);
});

test('AC-197 API: việc dở gồm request đang sửa, Settings, hộp Import, request đang chạy; lưu hay mở request khác thì hết', async () => {
  const r = { id: 'r1', ten: 'A', pp: 'GET', duong: '/a', dau: [['Accept', 'json']], than: '', xac_thuc: 'khong', bo: 'B', thu_muc: 'T', lay: [], kiem: [], ghi_chu: '' };
  const T = { goc: {}, bien: {}, kc: { realm: {} }, req: [r], bo: {} };
  const a = await mo('api', { tt: TT(ALL), phien: DANG(ALL), dap: { '/api/trang': T, '/api/req/luu': () => ({ ...T, vua_luu: { id: 'r1' } }), '/api/cai': T } });
  a.x('moReq(CAI.req[0])'); assert.equal(a.ctx.jigDangDo(), '', 'mở một request đã lưu: chưa sửa gì');
  a.$('#ap-than').value = '{"a":1}'; assert.equal(a.ctx.jigDangDo(), 'changes to a request in API');
  a.$('#ap-luu').click(); await ngat(); assert.equal(a.ctx.jigDangDo(), '', 'lưu xong');
  a.$('#ap-dau').value = 'X: 1'; assert.ok(a.ctx.jigDangDo()); a.x('moReq(null)'); assert.equal(a.ctx.jigDangDo(), '');
  a.$('#kc-pass').value = 'hush'; assert.equal(a.ctx.jigDangDo(), 'API settings'); assert.ok(!a.ctx.jigDangDo().includes('hush'));
  await a.$('#cai-f').onsubmit({ preventDefault() {} }); await ngat(); assert.equal(a.ctx.jigDangDo(), '');
  a.$('#nh-o').value = '{}'; assert.equal(a.ctx.jigDangDo(), 'text in the Import box of API'); a.$('#nh-o').value = '';
  a.x('lgDang=true'); assert.equal(a.ctx.jigDangDo(), 'a request still running in API'); a.x('lgDang=false');
  a.$('#ap-gui').disabled = true; assert.equal(a.ctx.jigDangDo(), 'a request still running in API');
});

test('AC-197 đổi Project khi không có hàng Project (workspace một Project): không mở khoá nút nào, lỗi của cầu hiện ra', async () => {
  const s = await mo('jenkins', trongWs(W1, { dap: { '/du-an/doi': { loi: 'This project is not in the workspace you are using. Switch workspace first.' } } }));
  const khoa = s.doc.createElement('button'); khoa.disabled = true; s.doc.body.append(khoa);
  s.ctx.jigDoiDuAn('pay'); await ngat();
  assert.equal(khoa.disabled, true, 'nút khoá vẫn khoá');
  assert.equal(s.$('#du-an-loi').textContent, 'This project is not in the workspace you are using. Switch workspace first.');
  assert.equal(s.ctx.taiLai, undefined);
});

// ── AC-196, AC-197: Waiting ngoài workspace ──
const BU = (du_an, ten, repo, so, them = {}) => ({ loai: 'build', du_an, ten, url: 'https://j/' + du_an + '/' + repo + '/' + so + '/', id: 'i', env: 'UAT', repo, so, ai: 'Lan', cua_toi: false, luc: NOW - 125 * 60000, rc_tag: 'v1.3.0', ...them });
const MRx = (du_an, ten, iid) => ({ loai: 'mr', du_an, ten, pid: 1, iid, repo: 'ledger', tieu_de: 'Round to cents', tac_gia: 'An', luc: new Date(NOW - 30 * 60000).toISOString(), sha: 'abcdef123456' });
const NG = [{ nguon: 'Jenkins', loi: false, luc: '09:00' }, { nguon: 'GitLab', loi: false, luc: '08:58' }];
const CT = (ngoai, them = {}) => ({ build: [BU('cfm', 'ClassForMe', 'a', 1)], mr: [], loi: [], mot_phan: [], dem: 1, dang: 'cfm', ten_dang: 'ClassForMe', so_du_an: 1, chu_ky: 5, luc: '09:00', nguon: NG, ws: { ma: W1.ma, ten: W1.ten }, ngoai: { ds: [], dem: 0, loi: [], dang_doc: [], ...ngoai }, ...them });
const NGOAI = { ds: [BU('pay', 'Pay Core', 'order-svc', 12), MRx('pay', 'Pay Core', 7), BU('tool', 'Tooling', 'runner', 3)], dem: 3 };
const waiting = (ngoai, o = {}) => mo('cho', trongWs(W1, { ...o, dap: { '/cho-toi': typeof ngoai === 'function' ? ngoai : CT(ngoai), ...(o.dap || {}) } }));
const ngoai = (s) => s.$('#ct-ngoai');

test('AC-197 Waiting: dòng «N more in other workspaces» cuối danh sách, đóng sẵn; số trong workspace không đổi', async () => {
  const s = await waiting(NGOAI);
  const b = ngoai(s).querySelector('button');
  assert.equal(b.textContent, '▸ 3 more in other workspaces');
  assert.equal(b.getAttribute('aria-expanded'), 'false'); assert.equal(b.getAttribute('aria-controls'), 'ct-ngoai-ds');
  assert.equal(b.firstChild.getAttribute('aria-hidden'), 'true');
  assert.equal(s.$('#ct').children.at(-1), ngoai(s), 'ở cuối thẻ, sau danh sách');
  assert.equal(s.$('#ct-ngoai-ds').hidden, true);
  assert.deepEqual(s.ctx.dock, ['1']); assert.deepEqual(s.S.rail, ['1']);
  assert.equal(s.$('#ct-luc').textContent, '1 waiting, 1 yours to approve · ClassForMe · Jenkins read 09:00 · GitLab read 08:58 · every 5 min');
  assert.equal(s.$('#ct-ds').querySelectorAll('.ct-dong').length, 1);
});

// L-05, L-06 (W20-10): dòng Waiting có chấm màu Project như prototype; màu là mau của Project, không theo thứ tự trong du_an_ds.
test('L-05, L-06 Waiting trong workspace: tên Project kèm chấm màu của chính Project; cầu cũ không có mau thì theo thứ tự; chưa có workspace thì chữ đậm như 1.17, không chấm', async () => {
  // L-04 (1.21): chấm mang lớp da-cham (ui/trang.css: không viền, theme tối có vòng sáng), màu đặt ở style.background
  const mau = (x) => { const c = x.querySelector('.da span[aria-hidden]'); assert.equal(c.className, 'da-cham'); assert.doesNotMatch(String(c.style.cssText || ''), /border/); return c.style.background; };
  const DM = [{ ...DA[2], mau: 4 }, { ...DA[0], mau: 1 }, { ...DA[1], mau: 2 }];  // Tooling đứng đầu danh sách mà vẫn tím
  const s = await waiting(NGOAI, { tt: TT(W1, [W1, W2], { du_an_ds: DM }) });
  ngoai(s).querySelector('button').click();
  const d = [...s.$('#ct-ds').querySelectorAll('.ct-dong'), ...s.$('#ct-ngoai-ds').querySelectorAll('.ct-dong')];
  assert.deepEqual(d.map((x) => [x.querySelector('.da').textContent, mau(x), x.querySelector('b')]), [['ClassForMe', 'var(--ws-1)', null], ['Pay Core', 'var(--ws-2)', null], ['Pay Core', 'var(--ws-2)', null], ['Tooling', 'var(--ws-4)', null]]);
  assert.equal(d[0].children[1], d[0].querySelector('.da'), 'chấm và tên đứng sau nhãn Build, như prototype');
  assert.equal(d[0].querySelector('.da span[aria-hidden]').getAttribute('aria-hidden'), 'true', 'chấm chỉ để nhìn');
  const c = await waiting(NGOAI);
  assert.deepEqual(c.$('#ct-ds').querySelectorAll('.ct-dong').map(mau), ['var(--ws-1)'], 'cầu chưa gửi mau: theo thứ tự như trước');
  const k = await mo('cho', { tt: TT(null), dap: { '/cho-toi': CT({}, { ws: { ma: '', ten: 'All projects' }, ngoai: undefined }) } });
  const r = k.$('#ct-ds').querySelector('.ct-dong');
  assert.deepEqual([r.querySelector('b').textContent, r.querySelector('.da'), r.children[1].tagName], ['ClassForMe', null, 'B'], 'SM-WC1: chưa có workspace thì như 1.17');
});

test('AC-197 Waiting mở dòng ngoài: tên Project và nút Open in <workspace>; Project không ở workspace nào thì Open in All projects; không có nút duyệt', async () => {
  const s = await waiting(NGOAI);
  ngoai(s).querySelector('button').click();
  assert.equal(ngoai(s).querySelector('button').textContent, '▾ 3 more in other workspaces'); assert.equal(ngoai(s).querySelector('button').getAttribute('aria-expanded'), 'true');
  const d = s.$('#ct-ngoai-ds').querySelectorAll('.ct-dong');
  assert.equal(s.$('#ct-ngoai-ds').hidden, false);
  assert.deepEqual(d.map((x) => [x.querySelector('.da').textContent, x.querySelector('button').textContent]), [['Pay Core', 'Open in CFM and Pay'], ['Pay Core', 'Open in CFM and Pay'], ['Tooling', 'Open in All projects']]);
  assert.match(d[0].querySelector('button').getAttribute('aria-label'), /^Open in CFM and Pay: Pay Core, UAT, order-svc #12/);
  assert.ok(!/Approve|Review/.test(ngoai(s).textContent));
  ngoai(s).querySelector('button').click();
  assert.equal(s.$('#ct-ngoai-ds').hidden, true, 'bấm lần nữa thì đóng');
});

test('AC-197 Open in <workspace> gọi top.jigDoiWs với mã workspace, Project và mục; Project ngoài mọi workspace thì mã rỗng; không gọi /du-an/doi', async () => {
  const da = [];
  const s = await waiting(NGOAI, { jigDoiWs: async (...a) => { da.push(sach(a)); return true; } });
  ngoai(s).querySelector('button').click();
  const nut = () => s.$('#ct-ngoai-ds').querySelectorAll('button');
  nut()[0].click(); await ngat(2); nut()[2].click(); await ngat(2);
  assert.deepEqual(da, [[W2.ma, { du_an: 'pay', muc: sach(NGOAI.ds[0]) }], ['', { du_an: 'tool', muc: sach(NGOAI.ds[2]) }]]);
  assert.equal(s.goi.filter(([u]) => u === '/du-an/doi').length, 0);
});

test('AC-197 Open in <workspace>: đang đổi thì khoá nút; người dùng Cancel thì ở lại, mở khoá, con trỏ về nút; Khung ném lỗi thì báo', async () => {
  let tra; const s = await waiting(NGOAI, { jigDoiWs: () => new Promise((r, h) => { tra = { r, h }; }) });
  ngoai(s).querySelector('button').click();
  const b = s.$('#ct-ngoai-ds').querySelector('button');
  b.click(); assert.equal(b.disabled, true);
  tra.r(false); await ngat(2);
  assert.equal(b.disabled, false); assert.equal(s.doc.activeElement, b); assert.equal(s.$('#ct-bao').hidden, true, 'Khung đã báo rồi');
  b.click(); tra.h(new Error('x')); await ngat(2);
  assert.equal(b.disabled, false); assert.equal(s.$('#ct-bao').textContent, 'Could not switch workspace. Try again.');
});

test('AC-197 trang mở lẻ hay Khung chưa có jigDoiWs: báo mở trong app, không lỗi, không đổi Project', async () => {
  for (const le of [false, true]) {
    const s = await waiting(NGOAI, { le });
    ngoai(s).querySelector('button').click(); s.$('#ct-ngoai-ds').querySelector('button').click(); await ngat(2);
    assert.equal(s.$('#ct-bao').textContent, 'Open this in the Jig app.'); assert.equal(s.$('#ct-bao').hidden, false);
    assert.equal(s.$('#ct-ngoai-ds').querySelector('button').disabled, false);
    assert.equal(s.goi.filter(([u]) => u === '/du-an/doi').length, 0);
  }
});

test('AC-196 nguồn ngoài lỗi: ghi tên và could not be read, không số; số trong workspace không thành «?», không At least', async () => {
  let s = await waiting({ loi: ['Pay Core', 'Tooling'] });
  assert.equal(ngoai(s).textContent, 'Other workspaces: Pay Core and Tooling could not be read');
  assert.equal(ngoai(s).querySelector('button'), null, 'không có gì để mở'); assert.equal(ngoai(s).querySelector('p').getAttribute('role'), 'status');
  assert.deepEqual(s.ctx.dock, ['1']); assert.deepEqual(s.S.rail, ['1']);
  assert.ok(!/At least|\?/.test(s.$('#ct-luc').textContent)); assert.equal(s.$('#ct-loi').hidden, true);
  s = await waiting({ ds: NGOAI.ds.slice(2), dem: 1, loi: ['Pay Core'] });
  assert.equal(ngoai(s).querySelector('button').textContent, '▸ Other workspaces: Pay Core could not be read');
  assert.ok(!/\d/.test(ngoai(s).querySelector('button').textContent), 'không ghi số khi thiếu nguồn');
  ngoai(s).querySelector('button').click(); assert.equal(s.$('#ct-ngoai-ds').querySelectorAll('.ct-dong').length, 1, 'phần đọc được vẫn mở ra xem');
});

test('AC-196 nguồn ngoài đang đọc: nói đang đọc, không số, tự hỏi lại và cập nhật; không vẽ lại danh sách trong workspace, không khoá Refresh', async () => {
  let lan = 0;
  const s = await waiting(() => (++lan < 3 ? CT({ dang_doc: ['Pay Core'] }) : CT(NGOAI)));
  assert.equal(ngoai(s).textContent, 'Other workspaces: reading Pay Core…');
  const li = s.$('#ct-ds').children[0], hen = () => s.hen.filter((h) => h.t === 5000 && !h.bo && !h.xong);
  assert.equal(hen().length, 1);
  for (let i = 0; i < 2; i++) { const h = hen()[0]; h.xong = true; const cho = h.f(); assert.equal(s.$('#ct-moi').disabled, false); await cho; await ngat(1); }
  assert.equal(ngoai(s).querySelector('button').textContent, '▸ 3 more in other workspaces');
  assert.equal(s.$('#ct-ds').children[0], li, 'danh sách trong workspace giữ nguyên, không mất con trỏ');
  assert.equal(hen().length, 0, 'đọc xong thì thôi hỏi');
});

test('AC-196 đang đọc mà hỏi lại không được: thành could not be read, không treo; workspace đã đổi thì đọc lại cả trang', async () => {
  let k = CT({ dang_doc: ['Pay Core'], loi: ['Tooling'] });
  let s = await waiting(() => { if (!k) throw new Error('mang'); return k; });
  assert.equal(ngoai(s).textContent, 'Other workspaces: Tooling could not be read · reading Pay Core…');
  k = null; await s.hen.filter((h) => h.t === 5000)[0].f(); await ngat(1);
  assert.equal(ngoai(s).textContent, 'Other workspaces: Tooling and Pay Core could not be read'); assert.equal(s.hen.filter((h) => h.t === 5000).length, 1);
  assert.deepEqual(s.ctx.dock, ['1'], 'lỗi ngoài không đụng số');
  k = CT({ dang_doc: ['Pay Core'] }); s = await waiting(() => k);
  k = { loi: 'Unexpected.' }; await s.hen.filter((h) => h.t === 5000)[0].f(); await ngat(1);
  assert.equal(ngoai(s).textContent, 'Other workspaces: Pay Core could not be read', 'cầu trả lỗi cũng vậy');
  k = CT({ dang_doc: ['Pay Core'] }); s = await waiting(() => k);
  k = CT({ dang_doc: [] }, { ws: { ma: W2.ma, ten: W2.ten }, so_du_an: 2, dem: 5 }); await s.hen.filter((h) => h.t === 5000)[0].f(); await ngat(1);
  assert.deepEqual(s.ctx.dock, ['1', '5']); assert.match(s.$('#ct-luc').textContent, /· 2 projects ·/);
});

test('AC-197 Waiting vẽ lại (60 giây, đọc lại) thì phần đang mở vẫn mở, con trỏ giữ đúng nút', async () => {
  let k = CT(NGOAI); const s = await waiting(() => k);
  ngoai(s).querySelector('button').click();
  s.$('#ct-ngoai-ds').querySelectorAll('button')[1].focus();
  k = CT({ ...NGOAI, ds: [...NGOAI.ds].reverse() });
  await s.x('veCt()'); await ngat(1);
  assert.equal(s.$('#ct-ngoai-ds').hidden, false);
  assert.match(s.doc.activeElement.getAttribute('aria-label'), /ledger !7/);
  const e = { key: 'ArrowDown', preventDefault() { e.chan = 1; } }; s.$('#ct-ngoai-ds').onkeydown(e);
  assert.ok(e.chan); assert.equal(s.doc.activeElement, s.$('#ct-ngoai-ds').querySelectorAll('button')[2]);
  k = CT({}); await s.x('veCt()'); await ngat(1);
  assert.equal(ngoai(s), null, 'hết việc ngoài thì bỏ dòng');
});

test('AC-197 Waiting trong workspace: câu đầu và câu rỗng nêu tên workspace; All projects giữ câu cũ và không có dòng ngoài', async () => {
  let s = await waiting(() => CT({}, { build: [], dem: 0 }));
  assert.match(s.$('#ct-rong').textContent, /^Nothing is waiting on you in CFM\. Jenkins and GitLab were read at 09:00\./);
  assert.match(s.$('#ct-goi').textContent, /^Builds and merge requests you can approve now, in CFM\./);
  s = await mo('cho', { tt: TT(ALL, []), phien: DANG(ALL), dap: { '/cho-toi': CT({}, { build: [], dem: 0, so_du_an: 1, ws: { ma: '', ten: 'All projects' } }) } });
  assert.match(s.$('#ct-rong').textContent, /^Nothing is waiting for you in any project\./);
  assert.match(s.$('#ct-goi').textContent, /in every project/); assert.match(s.$('#ct-luc').textContent, /· 1 project ·/);
  assert.equal(ngoai(s), null);
});

test('AC-197 Waiting: mở lại màn sau khi Setup sửa hay xoá workspace thì đọc lại; câu đầu, số, dòng ngoài theo workspace mới', async () => {
  const hai = { ...W1, du_an: ['cfm', 'pay'] }, B = [BU('cfm', 'ClassForMe', 'a', 1), ...NGOAI.ds.slice(0, 2)];
  const cau = { mot: CT(NGOAI), hai: CT({ ds: NGOAI.ds.slice(2), dem: 1 }, { build: B.slice(0, 2), mr: B.slice(2), dem: 3, so_du_an: 2 }), all: CT({}, { build: [...B.slice(0, 2), NGOAI.ds[2]], mr: B.slice(2), dem: 4, so_du_an: 3, ws: { ma: '', ten: 'All projects' } }) };
  let k = cau.mot; const s = await waiting(() => k);
  const xem = () => [s.$('#ct-ds').children.length, s.ctx.dock.at(-1), ngoai(s) ? ngoai(s).querySelector('button').textContent : '', /now, in ([^.]*)\./.exec(s.$('#ct-goi').textContent)[1], / · ([^·]*) · Jenkins/.exec(s.$('#ct-luc').textContent)[1]];
  assert.deepEqual(xem(), [1, '1', '▸ 3 more in other workspaces', 'CFM', 'ClassForMe']);
  k = cau.hai; await moMan(s, hai); assert.deepEqual(xem(), [3, '3', '▸ 1 more in other workspaces', 'CFM', '2 projects'], '1 → nhiều');
  k = cau.mot; await moMan(s, W1); assert.deepEqual(xem(), [1, '1', '▸ 3 more in other workspaces', 'CFM', 'ClassForMe'], 'nhiều → 1');
  k = cau.all; await moMan(s, ALL, []); assert.deepEqual(xem(), [4, '4', '', 'every project', '3 projects'], 'bị xoá → All');
});

test('AC-197 Waiting: lượt đọc gửi từ workspace cũ về muộn thì bỏ; lượt Refresh cùng workspace về muộn vẫn dùng', async () => {
  let k = CT(NGOAI); const s = await waiting(() => k);
  let cuTra; k = new Promise((r) => { cuTra = r; }); s.x('veCt()'); await ngat(1);
  k = CT({}, { dem: 9, ws: { ma: '', ten: 'All projects' }, so_du_an: 3 }); await moMan(s, ALL, []);
  cuTra(CT(NGOAI)); await ngat(2);
  assert.equal(s.ctx.dock.at(-1), '9'); assert.equal(ngoai(s), null);
  let moiTra; k = new Promise((r) => { moiTra = r; }); s.x('veCt(true)'); await ngat(1);
  k = CT({}, { dem: 9, ws: { ma: '', ten: 'All projects' } }); await s.x('veCt()');
  moiTra(CT({}, { dem: 12, ws: { ma: '', ten: 'All projects' } })); await ngat(2);
  assert.equal(s.ctx.dock.at(-1), '12');
});

test('AC-197 Waiting: tên workspace có ký tự đặc biệt của replace hiện đúng nguyên văn', async () => {
  const s = await waiting(() => CT({}, { ws: { ma: W1.ma, ten: "A $& $' B" } }));
  assert.match(s.$('#ct-goi').textContent, /now, in A \$& \$' B\. Open one/);
});

// ── AC-200: nhớ riêng từng workspace ──
test('AC-200 env của workspace nhớ ở jig-ws-<mã>, không đụng jig-env và ap-env; chỉ sửa trường của mình', async () => {
  const cu = { cong_cu: 'secret', du_an: 'cfm', man: { jenkins: 'lich-su' }, la: 1 };
  const s = await mo('secret', trongWs(W1, { kho: { 'jig-env': 'prod', 'ap-env': 'PROD', ['jig-ws-' + W1.ma]: JSON.stringify(cu) } }));
  assert.equal(s.ctx.envDang(), 'sit', 'env của All không kéo theo');
  await s.envBam('uat');
  assert.deepEqual(s.nho(W1.ma), { ...cu, env: 'uat', man: { jenkins: 'lich-su', secret: 'tong' } });
  assert.equal(s.ls.get('jig-env'), 'prod', 'phần nhớ của All không do workspace này sửa');
  const a = await mo('api', trongWs(W1, { kho: Object.fromEntries(s.ls) }));
  assert.equal(a.ctx.envDang(), 'UAT', 'Công cụ khác trong workspace theo cùng env');
  await a.envBam('SIT');
  assert.equal(a.nho(W1.ma).env, 'SIT'); assert.equal(a.ls.get('ap-env'), 'PROD', 'đã có workspace thì không ghi ap-env');
  const b = await mo('secret', trongWs(W2, { kho: Object.fromEntries(a.ls) }));
  assert.equal(b.ctx.envDang(), 'sit', 'workspace khác nhớ riêng, chưa nhớ gì thì env đầu tiên');
});

test('AC-200 env đã nhớ không còn: lấy env đầu tiên; nhớ hỏng (JSON lạ, mảng, số) thì coi như chưa nhớ', async () => {
  for (const v of [JSON.stringify({ env: 'preprod' }), '{{', '[1]', '7', '"x"', JSON.stringify({ env: 5, man: 'x' }), JSON.stringify({ env: null, man: ['a'] })]) {
    const s = await mo('secret', trongWs(W1, { kho: { ['jig-ws-' + W1.ma]: v } }));
    assert.equal(s.ctx.envDang(), 'sit', v); assert.equal(s.man(), 'tong', v);
    await s.envBam('uat'); assert.equal(s.nho(W1.ma).env, 'uat');
  }
});

test('AC-200 mục đang xem nhớ theo workspace và Công cụ, không qua sessionStorage; mục không còn thì mục đầu', async () => {
  const s = await mo('jenkins', trongWs(W1));
  s.ghi.length = 0;
  await s.muc('lich-su');
  assert.deepEqual(s.nho(W1.ma).man, { jenkins: 'lich-su' });
  assert.deepEqual(s.ghi.filter(([k]) => k === 'phien'), []);
  const g = await mo('git', trongWs(W1, { kho: Object.fromEntries(s.ls) })); await g.muc('tag');
  assert.deepEqual(g.nho(W1.ma).man, { jenkins: 'lich-su', git: 'tag' });
  assert.equal((await mo('jenkins', trongWs(W1, { kho: Object.fromEntries(g.ls) }))).man(), 'lich-su');
  assert.equal((await mo('jenkins', trongWs(W2, { kho: Object.fromEntries(g.ls) }))).man(), 'trang-thai');
  assert.equal((await mo('jenkins', trongWs(W1, { kho: { ['jig-ws-' + W1.ma]: JSON.stringify({ man: { jenkins: 'khong-co' } }) } }))).man(), 'trang-thai');
});

test('AC-200 đổi Project thành công thì nhớ Project của workspace và bỏ PROD đã nhớ; cầu từ chối hay người dùng Cancel thì không nhớ gì', async () => {
  const kho = { ['jig-ws-' + W2.ma]: JSON.stringify({ env: 'uat' }) }, P = JSON.stringify({ ma: W2.ma, env: 'prod' }), tw = (o) => ({ ...trongWs(W2, { kho, ...o }), phien: { ...DANG(W2), 'jig-env-prod': P } });
  let s = await mo('jenkins', tw());
  s.ctx.jigDoiDuAn('pay'); await ngat();
  assert.equal(s.nho(W2.ma).du_an, 'pay'); assert.equal(s.ss.has('jig-env-prod'), false, 'Project mới không mở thẳng ở PROD'); assert.equal(s.ctx.taiLai, 1);
  s = await mo('jenkins', tw({ dap: { '/du-an/doi': { loi: 'A job is running. Wait for it to finish, then switch project.' } } }));
  s.ctx.jigDoiDuAn('pay'); await ngat();
  assert.equal('du_an' in s.nho(W2.ma), false); assert.equal(s.ss.get('jig-env-prod'), P); assert.equal(s.ctx.taiLai, undefined);
  s = await mo('jenkins', tw({ khung: { secret: { jigDangDo: () => '2 unsaved fields in Secrets' } }, xacNhan: false }));
  s.ctx.jigDoiDuAn('pay'); await ngat();
  assert.equal('du_an' in s.nho(W2.ma), false);
});

test('AC-200 All projects khi máy đã có workspace: Project nhớ ở jig-ws-all, env vẫn ở jig-env, không mất', async () => {
  const s = await mo('secret', { tt: TT(ALL), phien: DANG(ALL), kho: { 'jig-env': 'uat' } });
  s.ctx.jigDoiDuAn('pay'); await ngat();
  assert.deepEqual(s.nho('all'), { du_an: 'pay' });
  assert.equal(s.ls.get('jig-env'), 'uat');
});

test('AC-200 PROD theo cửa sổ: đã có workspace thì chỉ ở sessionStorage jig-env-prod, localStorage không giữ PROD; chọn env khác thì xoá', async () => {
  for (const w of [W1, ALL]) for (const cc of ['secret', 'api']) {
    const P = cc === 'api' ? 'PROD' : 'prod', U = cc === 'api' ? 'UAT' : 'uat';
    const s = await mo(cc, { tt: TT(w), phien: DANG(w) });
    await s.envBam(U); await s.envBam(P);
    assert.deepEqual(JSON.parse(s.ss.get('jig-env-prod')), { ma: w.ma, env: P });
    assert.ok(![...s.ls.values()].some((v) => /prod/i.test(v)), 'localStorage: ' + JSON.stringify([...s.ls]));
    assert.ok(!s.ls.has('jig-env') && !(s.nho(w.ma) || {}).env, 'lần mở sau về env thấp nhất, không về env trước PROD');
    const lai = await mo(cc === 'api' ? 'secret' : 'api', { tt: TT(w), phien: Object.fromEntries(s.ss), kho: Object.fromEntries(s.ls) });
    assert.equal(lai.ctx.envDang().toLowerCase(), 'prod', 'cùng cửa sổ: Công cụ khác theo PROD đang chọn');
    const moi = await mo(cc, { tt: TT(w), phien: DANG(w), kho: Object.fromEntries(s.ls) });
    assert.equal(moi.ctx.envDang().toLowerCase(), 'sit', 'cửa sổ mới hay mở lại app: env thấp nhất');
    await s.envBam(U);
    assert.equal(s.ss.has('jig-env-prod'), false); assert.equal(w.ma ? s.nho(w.ma).env : s.ls.get('jig-env'), U);
  }
});

test('AC-200 jig-env-prod của workspace khác, hỏng, hay không phải PROD thì bỏ qua', async () => {
  for (const x of [JSON.stringify({ ma: W2.ma, env: 'prod' }), JSON.stringify({ ma: '', env: 'prod' }), '{{', 'null', '7', JSON.stringify({ ma: W1.ma, env: 'uat' }), JSON.stringify({ ma: W1.ma, env: 5 }), JSON.stringify({ env: 'prod' })]) {
    const s = await mo('secret', { tt: TT(W1), phien: { ...DANG(W1), 'jig-env-prod': x } });
    assert.equal(s.ctx.envDang(), 'sit', x);
  }
});

test('AC-200 tạo workspace đầu tiên khi env chung đang là PROD: PROD rời localStorage, tải lại thì về env thấp nhất', async () => {
  const s = await mo('secret', { tt: TT(ALL, []), kho: { 'jig-env': 'prod' } });
  assert.equal(s.ctx.envDang(), 'prod');
  s.ss.set('jig-ws-dang', JSON.stringify(ALL)); s.TTR.v = TT(ALL, [W1]); await s.veThieu();
  assert.equal(s.ls.has('jig-env'), false);
  assert.equal((await mo('secret', { tt: TT(ALL, [W1]), phien: Object.fromEntries(s.ss), kho: Object.fromEntries(s.ls) })).ctx.envDang(), 'sit');
});

test('AC-200 workspace của cửa sổ đã đổi hay bị xoá mà trang chưa vẽ lại: không ghi nhầm chỗ, không dựng lại phần nhớ đã xoá; vẽ lại rồi thì ghi bình thường', async () => {
  for (const [tu, dang, ds, khoa] of [[W1, W2, [W1, W2], 'jig-ws-' + W2.ma], [W1, ALL, [W2], 'jig-env'], [W1, ALL, [], 'jig-env'], [ALL, W2, [W1, W2], 'jig-ws-' + W2.ma]]) {
    const s = await mo('secret', trongWs(tu));
    s.ls.clear(); if (ds.length) s.ss.set('jig-ws-dang', JSON.stringify(dang)); else s.ss.delete('jig-ws-dang');
    await s.muc('dien'); await s.envBam('uat'); await s.envBam('prod'); assert.ok(!s.ss.has('jig-env-prod')); await s.envBam('uat');
    assert.equal(s.ls.size, 0, JSON.stringify([...s.ls])); assert.ok(!s.ss.has('jig-env-prod')); assert.notEqual(s.ss.get(s.doc.title), 'dien');
    s.TTR.v = TT(dang, ds); await s.veThieu();
    assert.equal(s.ctx.envDang(), 'sit', 'theo env của nơi mới');
    await s.envBam('uat'); await s.muc('day');
    assert.match(s.ls.get(khoa), /uat/);
    assert.equal(dang.ma ? s.nho(dang.ma).man.secret : s.ss.get(s.doc.title), 'day');
  }
});

test('AC-200 All projects khi máy đã có workspace: Khung xoá jig-env PROD rồi thì ap-env PROD không kéo API vào PROD', async () => {
  for (const phien of [DANG(ALL), {}]) assert.equal((await mo('api', { tt: TT(ALL), phien, kho: { 'ap-env': 'PROD' } })).ctx.envDang(), 'SIT');
});

test('AC-200 đã có workspace mà localStorage còn PROD (bản cũ ghi): bỏ qua và dọn; workspace cuối bị xoá mà jig-env còn PROD thì không tự vào PROD', async () => {
  for (const w of [W1, ALL]) {
    const s = await mo('secret', { tt: TT(w), phien: DANG(w), kho: { [w.ma ? 'jig-ws-' + w.ma : 'jig-env']: w.ma ? JSON.stringify({ env: 'prod' }) : 'prod' }, choNap: false });
    assert.equal(s.ctx.envDang(), 'sit'); await ngat(); assert.equal(s.ctx.envDang(), 'sit');
    assert.ok(![...s.ls.values()].some((v) => /prod/i.test(v)));
  }
  const s = await mo('secret', trongWs(W1, { kho: { 'jig-env': 'prod' } }));
  s.ss.delete('jig-ws-dang'); s.TTR.v = TT(ALL, []); await s.veThieu();
  assert.equal(s.ctx.envDang(), 'sit'); assert.equal(s.ls.has('jig-env'), false);
});

test('AC-200 mở app trong workspace khi Khung chưa kịp ghi jig-ws-dang: PROD của All và của workspace đều không tự mở; env về thấp nhất; mục về mục đã nhớ', async () => {
  const kho = { 'jig-env': 'prod', 'ap-env': 'PROD', ['jig-ws-' + W1.ma]: JSON.stringify({ env: 'prod', man: { secret: 'dien', api: 'cai' }, cong_cu: 'secret' }) };
  for (const cc of ['secret', 'api']) {
    const s = await mo(cc, { tt: TT(W1), kho, choNap: false });
    assert.notEqual(s.ctx.envDang().toLowerCase(), 'prod', 'chưa biết workspace thì chưa vào PROD');
    await ngat();
    assert.equal(s.ctx.envDang().toLowerCase(), 'sit', cc);
    assert.equal(s.man(), cc === 'api' ? 'cai' : 'dien');
    const n = s.nho(W1.ma); assert.equal('env' in n, false, 'PROD đã nhớ bị bỏ'); assert.equal(n.cong_cu, 'secret'); assert.ok(!s.ss.has('jig-env-prod'));
    assert.equal(s.ls.get('jig-env'), 'prod', 'jig-env của All do Khung lo, không phải việc của trang trong workspace');
  }
});

test('AC-200 mở app trong workspace khi Khung chưa kịp ghi: env đã nhớ (không phải PROD) của workspace thay env của All', async () => {
  const s = await mo('secret', { tt: TT(W1), kho: { 'jig-env': 'uat', ['jig-ws-' + W1.ma]: JSON.stringify({ env: 'sit' }) } });
  assert.equal(s.ctx.envDang(), 'sit'); assert.equal(s.ls.get('jig-env'), 'uat');
  const t = await mo('secret', { tt: TT(W1), kho: { 'jig-env': 'sit', ['jig-ws-' + W1.ma]: JSON.stringify({ env: 'uat' }) } });
  assert.equal(t.ctx.envDang(), 'uat');
  for (const v of ['{}', JSON.stringify({ env: 'preprod' })]) {
    const u = await mo('secret', { tt: TT(W1), kho: { 'jig-env': 'uat', ['jig-ws-' + W1.ma]: v } });
    assert.equal(u.ctx.envDang(), 'sit', 'chưa nhớ hay env đã nhớ không còn: env đầu tiên, không giữ env của All');
  }
});

test('AC-200 Khung ghi jig-ws-dang sau khi trang nạp, trước trang-thai: env bấm tay vào đúng workspace, không vào jig-env', async () => {
  let mo_; const cho = new Promise((r) => { mo_ = r; });
  const s = await mo('secret', { dap: { '/cai-dat/trang-thai': () => cho } });
  s.ss.set('jig-ws-dang', JSON.stringify(W1));
  await s.envBam('uat');
  assert.equal(s.nho(W1.ma).env, 'uat'); assert.equal(s.ls.has('jig-env'), false);
  mo_(TT(W1)); await ngat();
  assert.equal(s.ctx.envDang(), 'uat');
});

test('AC-200 jig-ws-dang hỏng thì coi là All rồi sửa theo trang-thai; không đọc được trang-thai thì không vào PROD', async () => {
  for (const x of ['{{', 'null', '5', '{"ma":7}', '[]']) {
    const s = await mo('secret', { tt: TT(W1), phien: { 'jig-ws-dang': x }, kho: { 'jig-env': 'prod', ['jig-ws-' + W1.ma]: JSON.stringify({ env: 'uat' }) } });
    assert.equal(s.ctx.envDang(), 'uat', x); assert.equal(hang(s), null);
    const m = await mo('secret', { tt: null, phien: { 'jig-ws-dang': x }, kho: { 'jig-env': 'prod' } });
    assert.equal(m.ctx.envDang(), 'sit', x);
  }
});

test('AC-200 mở mục theo ý người dùng trước khi biết workspace thì không bị kéo về mục đã nhớ', async () => {
  let mo_; const cho = new Promise((r) => { mo_ = r; });
  const s = await mo('jenkins', { dap: { '/cai-dat/trang-thai': () => cho }, kho: { ['jig-ws-' + W1.ma]: JSON.stringify({ man: { jenkins: 'lich-su' } }) } });
  await s.muc('trigger'); mo_(TT(W1)); await ngat();
  assert.equal(s.man(), 'trigger');
});

test('AC-200 chỉ nhớ bốn trường; không nhớ kế hoạch, mã xác nhận, chữ ô bí mật, dù đã gõ', async () => {
  const s = await mo('secret', trongWs(W1));
  for (const n of s.doc.querySelectorAll('input')) if (!n.getAttribute('type') || n.getAttribute('type') === 'password') n.value = 'BIMAT-123';
  await s.muc('dien'); await s.envBam('uat');
  const j = await mo('jenkins', trongWs(W1, { kho: Object.fromEntries(s.ls) }));
  j.$('#dy-xn-ma').value = 'BIMAT-123'; await j.muc('trigger');
  const n = j.nho(W1.ma);
  assert.ok(Object.keys(n).every((k) => ['cong_cu', 'du_an', 'env', 'man'].includes(k)), Object.keys(n).join());
  assert.ok(![...j.ls.values(), ...s.ls.values(), ...j.ss.values(), ...s.ss.values()].some((v) => v.includes('BIMAT-123')));
});

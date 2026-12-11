// FR-133, FR-135, FR-136 (AC-202, AC-205, AC-206, AC-207) phần trang: header Project và workspace ở mọi yêu cầu, Khung đổi Project, Jenkins gộp nhiều Project, ghi từng Project,
// thanh chọn Project ở Trigger, Secrets, API, Waiting mở mục không đổi Project. Mã thật của các trang trên DOM giả; cầu giả trả theo X-Jig-Project.
// Hai Project trùng tên repo, trùng số build, cố ý trùng cả một URL Jenkins.
const test = require('./go_122.cjs')(require('./go_122.cjs')(require('node:test'), [
  "AC-202 mọi yêu cầu của mọi trang mang X-Jig-Project và X-Jig-Workspace của trang, ngay từ lượt đầu",
  "AC-202 All projects: header workspace rỗng nhưng có mặt; thiếu cả hai thì không gửi, yêu cầu như cũ",
  "AC-202 nơi gọi tự đặt header thì giữ, cả khi viết khác hoa thường hay dùng Headers; không đụng phần còn lại của yêu cầu",
  "AC-202 header chỉ đi tới cầu: địa chỉ khác origin, //máy, /\\máy, blob, đường tương đối thì không kèm",
  "AC-202 ở Setup lớp chung không thêm header nào (Setup tự gửi theo cửa sổ): có Khung, mở lẻ, đọc hay ghi; header Setup tự đặt đi nguyên",
  "AC-205 đổi Project gọi top.jigDoiDa và chờ; không POST, không tự hỏi, không location.reload khung nào; đang đổi thì nút khoá, nút vốn khoá vẫn khoá",
  "SM-WC1 AC-205 Khung báo không đổi được: dải báo trong trang như 1.17, một dải, gỡ ngay khi thử lại, Cancel thì không có; thanh chọn Project cũng vậy",
  "AC-205 Khung chưa có jigDoiDa: như cũ, nạp lại bằng top.jigNapLai nếu có; mở lẻ thì tải lại chính nó",
  "AC-203 kế hoạch của Project khác (409), thiếu header (400), job bận ở Project khác: câu của cầu hiện nguyên văn, nêu Project, không gửi lại",
  "AC-203 job của Project khác: theo dõi dừng và hiện câu của cầu, không báo xong, không kẹt nút",
  "AC-205 lượt đọc bị lượt mới vượt thì bỏ; đọc nền không vượt Refresh đang chạy",
  "SM-WC1 chưa có workspace: Jenkins, Waiting, Secrets, API không có thanh lọc, thanh chọn, cột hay dòng Project; mỗi đường đọc một lần, không header của dòng",
  "SM-WC1 chưa có workspace: bảng, hộp duyệt, khoá tick, thân yêu cầu ở Jenkins y như 1.17",
  "AC-206 Status gộp: mỗi Project một lượt đọc bằng header của nó; dòng có tên Project, env là hợp theo thứ tự, env không có thì nói",
  "AC-206 song song tối đa bốn Project",
  "AC-206 một Project lỗi: chỉ phần nó báo lỗi kèm tên, phần kia vẫn hiện, số là «?»; mọi Project lỗi thì nói không đọc được",
  "AC-206 không đọc được danh sách Project mà máy có workspace: báo lỗi, không hiện một Project như thể là tất cả; đọc lại được thì gộp",
  "AC-206 lọc theo Project: Status và Latest builds cùng theo, bỏ tick; All thì đủ; hết mục trong Project đang lọc thì có Show all",
  "AC-206 All projects đã có workspace thì gộp mọi Project; workspace một Project thì không gộp, không cột Project",
  "AC-206 Khung mở lại màn mà workspace đổi thành phần (1 → nhiều → 1): đọc lại, cột và thanh lọc theo; không đổi thì không đọc lại",
  "W20-10 L-20, L-21, L-22 màn gộp như prototype: thanh lọc trong thẻ ngay dưới tiêu đề; Approve selected dưới bảng, bên trái, luôn hiện, khoá khi chưa tick; câu Pick ngay sau nút; về một Project thì như 1.17",
  "AC-207 tick hai Project: nút khoá, nói rõ hai tên; bỏ bớt thì mở; ⌘↵ và hàm mở hộp cũng không mở",
  "AC-207 duyệt, từ chối, duyệt lô: header là Project của dòng, không phải của trang; hộp nêu Project ở dòng đầu; cùng URL ở hai Project không lẫn",
  "AC-207 workspace một Project: hộp duyệt và hộp Trigger vẫn nêu tên Project ở dòng đầu; gửi kèm Project",
  "AC-207 mở hộp của Project khác thì không giữ mã đã gõ; trả lời về khi hộp đã là của mục khác thì không đóng, không xoá mã hộp mới",
  "AC-207 mất câu trả lời khi duyệt: nói không rõ đã gửi chưa, có lối mở build, nút mở lại",
  "AC-207 Select all you can approve: nhiều Project có mục duyệt được thì ẩn và lệnh ⌘ bảo lọc một Project; lọc rồi thì chọn đủ",
  "AC-207 thay đổi sắp duyệt đọc bằng Project của dòng; câu của hộp trước về muộn không đè hộp sau",
  "AC-207 secret thiếu tính theo Project của dòng (trùng tên repo); View in Secrets của Project khác đổi Project trước, Cancel thì ở lại và không để lại ý định",
  "AC-206 Why?, log build, Ask Claude: đúng Project của dòng; hộp và câu hỏi nêu tên Project; lượt đọc của hộp trước về muộn thì bỏ",
  "AC-206 History › Trigger batches gộp theo giờ, có tên Project, lọc được; log lô đọc bằng Project của dòng; một Project lỗi thì nói tên",
  "AC-206 lô đang chạy của Project khác không kéo trang sang Trigger; của Project của trang thì theo như cũ",
  "AC-206 mở History thì đọc lại lô trigger (cửa sổ khác có thể vừa chạy), không giật sang Trigger; chưa có workspace thì không đọc thêm (SM-WC1)",
  "AC-206 History › Activity log trong workspace: chỉ Project của nó, ghép theo giờ, lọc một Project; một Project thì cũng chỉ nó; All và chưa có workspace thì như cũ",
  "AC-206 theo dõi build: đọc bằng Project, jigBuildDo trả build chưa xong, báo Mac kèm tên Project; Khung đã sang Project khác thì trang thôi báo",
  "AC-207 Review… từ Waiting: mở đúng build của đúng Project, kể cả hai Project trùng URL; build hết chờ thì trả lý do",
  "AC-207 PROD ở màn gộp: dải đỏ nêu Project của dòng, đứng dưới dòng Project; Select all không chọn PROD",
  "AC-207 Trigger, Secrets, API: màn gộp có thanh chọn Project ở đầu; bấm thì Khung đổi; một Project hay chưa có workspace thì không có",
  "AC-207 Secrets, API: mọi hộp ghi nêu Project ở dòng đầu, cả workspace một Project; đổi tên workspace hay Project thì vẽ lại, không nhân đôi",
  "AC-205 Jenkins có việc dở (kế hoạch Trigger chưa gửi, chữ đang gõ, lý do từ chối) thì khai để Khung hỏi; gửi xong thì hết",
  "AC-207 Waiting: mục của Project khác trong danh sách gộp mở thẳng ở Jenkins, không đổi Project, không để lại ý định; dòng nào cũng có gate của Project nó",
  "AC-207 Waiting chưa có workspace: mục của Project khác đổi Project qua Khung như cũ; không đổi được thì bỏ ý định",
  "AC-208 cửa sổ phụ không đặt số Dock, số trên thanh bên vẫn báo; cửa sổ chính thì cả hai",
  "SM-WC1 Export CSV của Activity log: chưa có workspace thì nút không có thuộc tính title; workspace nhiều Project thì nói xuất mọi Project, chọn một Project thì bỏ",
], "trang Waiting, Jenkins, GitLab, Argo, API 1.22; xem gộp nhiều Project nay ở test Midnight của từng màn (jenkins_midnight M-J11, git_midnight, argo_midnight, cho_midnight, api_trang)"), [  // AC-392: trang Secrets 1.22 (secret.js) gỡ
  "AC-202 workspace của trang theo JIG_WS: nhớ env đúng chỗ dù jig-ws-dang chưa có; trang-thai báo workspace khác (đã xoá) thì trang không tự sang",
  "AC-207 Secrets mở ô từ Jenkins: ô của Project khác thì để nguyên cho trang sắp nạp; đúng Project thì mở và xoá khoá",
], 'trang Secrets 1.22 gỡ ở AC-392');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom } = require('./dom_gia.cjs');

const doc_ = (f) => fs.readFileSync(path.join(process.env.JIG_GOC || path.join(__dirname, '..'), f), 'utf8');
const CHUNG = doc_('ui/chung.js'), CONG_CU = doc_('ui/cong-cu.js');
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) { for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); } };
const sach = (x) => JSON.parse(JSON.stringify(x));
const hua = () => { const h = {}; h.p = new Promise((r) => { h.mo = r; }); return h; };

const DA = [{ ma: 'cfm', ten: 'ClassForMe', so_repo: 2, envs: ['SIT', 'PT', 'UAT'] }, { ma: 'pay', ten: 'Pay Core', so_repo: 2, envs: ['DEV', 'SIT', 'UAT'] }, { ma: 'tool', ten: 'Tooling', so_repo: 1, envs: ['SIT'] }];
const W = (du_an, ma = 'bbbbbbbb', ten = 'Hai') => ({ ma, ten, mau: 1, du_an, cong_cu: [] });
const ALL = { ma: '', ten: 'All projects', mau: 0, du_an: ['cfm', 'pay', 'tool'], cong_cu: [] };
const TT = (dang = W(['cfm', 'pay']), them = {}) => ({ thieu: { jenkins: [], secret: [], api: [] }, du_an: { ma: 'cfm', ten: 'ClassForMe', doi_chieu: true }, du_an_ds: DA, ws: { ds: dang.ma ? [dang] : [W(['cfm'], 'aaaaaaaa', 'Mot')], dang }, ...them });
const KHONG_WS = { thieu: { jenkins: [], secret: [], api: [] }, du_an: { ma: 'cfm', ten: 'ClassForMe', doi_chieu: true }, du_an_ds: DA, ws: { ds: [], dang: ALL } };
const OK = { ok: true, ly_do: '' };
const B = (da, repo, so, them = {}) => ({ url: `https://j/${da}/${repo}/${so}/`, id: 'i-' + da + so, repo, env: 'UAT', so, ai: 'Lan', duoc: true, gate: OK, so_input: 1, rc_tag: 'v' + so, ...them });
const CHUNG_URL = 'https://j/shared/order-svc/7/';
const CHO = { cfm: { build: [B('cfm', 'order-svc', 1), B('cfm', 'web', 2), B('cfm', 'order-svc', 7, { url: CHUNG_URL, id: 'x-cfm' })], luc: '10:00:05' }, pay: { build: [B('pay', 'order-svc', 1), B('pay', 'order-svc', 7, { url: CHUNG_URL, id: 'x-pay' })], luc: '09:59:00' }, tool: { build: [], luc: '10:01:00' } };
const O = (kq, so, them = {}) => ({ kq, so, url: 'https://j/b/' + so, sha: 's' + so, ...them });
const BANG = { cfm: { bang: { 'order-svc': { SIT: O('SUCCESS', 11), PT: O('SUCCESS', 12) }, web: { SIT: O('FAILURE', 13) } }, luc: '10:00:05', cum: [{ cum: 'nonprod', url: 'https://j1', env: ['SIT'] }] }, pay: { bang: { 'order-svc': { DEV: O('SUCCESS', 21, { sha: 'a' }), SIT: O('UNSTABLE', 22, { sha: 'b' }) } }, luc: '09:58:00', cum: [] }, tool: { bang: { runner: { SIT: O('SUCCESS', 31) } }, luc: '10:02:00' } };
const LS = { cfm: [{ id: 'c1', luc: '2026-11-25 09:00', env: 'SIT', repo: ['order-svc'], trang_thai: 'xong', build: ['https://j/cfm/order-svc/1/'] }], pay: [{ id: 'p1', luc: '2026-11-25 10:00', env: 'UAT', repo: ['order-svc'], trang_thai: 'xong', build: ['https://j/pay/order-svc/1/'] }, { id: 'p0', luc: '2026-11-24 10:00', env: 'DEV', repo: ['ledger'], trang_thai: 'loi', build: [] }], tool: [] };
const NK = (du_an, luc, ref) => ({ luc, du_an, thao_tac: 'approve', env: 'UAT', repo: 'order-svc', doi_tuong: '', ref, gate: '', ket_qua: 'ok', ghi_chu: '' });
const NHAT_KY = { cfm: { dong: [NK('cfm', '2026-11-25 10:00:00', 'c')], tong: 1 }, pay: { dong: [NK('pay', '2026-11-25 11:00:00', 'p2'), NK('pay', '2026-11-24 11:00:00', 'p1')], tong: 2 }, '': { dong: [NK('', '2026-11-25 12:00:00', 'mac'), NK('tool', '2026-11-25 11:30:00', 't')], tong: 2 } };
const MT = { cfm: { hang: [{ service: 'order-svc', o: { uat: { loi: 0, ds: [] } } }] }, pay: { hang: [{ service: 'order-svc', o: { uat: { loi: 1, ds: [{ nhom: 'bat_buoc_thieu', bien: 'PAY_KEY' }] } } }] } };

async function mo(cc, { tt = TT(), jig = 'cfm', jigWs, dap = {}, phien = {}, kho = {}, top = {}, le = false, loiMang = [], khung = {}, xacNhan = true, choNap = true, REPO = { 'order-svc': 'x', web: 'x' }, path_ = '/' + cc } = {}) {
  const html = cc === 'api' ? doc_('man/api/trang/api.html') : doc_(`man/${cc}/trang/${cc}.html`), than = html.slice(html.indexOf('<body')).replace(/^<body[^>]*>/, '');
  const doc = taoDom({ tuTao: false }); doc.title = /<title>([^<]*)/.exec(html)[1]; doc.body.innerHTML = than.split('<script>')[0];
  for (const n of doc.querySelectorAll('[data-man],[data-v],[data-can]')) for (const [k, v] of n.attrs) if (k.startsWith('data-')) n.dataset[k.slice(5)] = v;
  doc.body.dataset.can = { secret: 'secret', api: 'api' }[cc] || 'jenkins';
  const goi = [], hen = [], bao = [], hoi = [], ghi = [], nghe = [], dongHo = [], S = { tt, dang: 0, dinh: 0, hash: '', doiDa: [], napLai: 0, hoiClaude: [], soNut: 0 };
  const tra = async (u, b, ma) => {
    const d = u.split('?')[0]; if (loiMang.includes(d) || loiMang.includes(d + '@' + ma)) throw new TypeError('Load failed');
    if (d in dap) return typeof dap[d] === 'function' ? dap[d](ma, b, u) : dap[d];
    if (d === '/cai-dat/trang-thai') { if (S.tt instanceof Error) throw S.tt; return S.tt; }
    if (d === '/ma/nho') return { nho: false, den: 0, luc: '', gio: 4 };
    if (d === '/cho-duyet') return CHO[ma || 'cfm']; if (d === '/bang') return BANG[ma || 'cfm']; if (d === '/lich-su') return LS[ma || 'cfm'];
    if (d === '/nhat-ky') { const m = /du_an=(\w+)/.exec(u); return { du_an: DA.map(({ ma: x, ten }) => ({ ma: x, ten })), env: ['UAT'], repo: ['order-svc'], ...(m ? NHAT_KY[m[1]] || { dong: [], tong: 0 } : NHAT_KY['']) }; }
    if (d === '/sm/ma-tran') return cc === 'secret' ? {} : MT[ma || 'cfm'] || {}; if (d === '/yeu-cau') return { ds: [] };
    if (d === '/thay-doi') return { env: 'UAT', repo: 'order-svc', tu: 'v0', den: 'v1', so_commit: 1, commit: [{ sha: ma || 'khong', tieu_de: 't', tac_gia: 'An' }], link: '' };
    if (d === '/build') return { url: decodeURIComponent(u.split('url=')[1]), dang: false, kq: 'FAILURE', repo: 'order-svc', so: 1, env: 'UAT', ms: 1000, vi_sao: { stage: 'Test', dong: [{ chu: 'x' }] } };
    if (d.startsWith('/viec/')) return { trang_thai: 'xong', log: 'log của ' + ma, build: [] };
    if (d === '/phien-prod') return { co: false, vai_ops: false }; if (d === '/sm/truong') return { service: [], tep: 'x.json' }; if (d === '/sm/tep') return { tep: [] }; if (d === '/sm/sso') return { profile: [], phien: [] };
    if (d === '/api/trang') return { goc: {}, bien: {}, kc: { realm: {} }, req: [], bo: {} }; if (d === '/du-an/doi') return { ok: true };
    return {};
  };
  const luu = (ten, dau) => { const m = new Map(Object.entries(dau)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { ghi.push([ten, k, String(v)]); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; };
  const ss = luu('phien', phien), ls = luu('kho', kho);
  const ctx = { document: doc, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, RegExp, Error, TypeError, encodeURIComponent, decodeURIComponent, URLSearchParams,
    fetch: async (u, o = {}) => { const h = o.headers || {}, dau = typeof h.has === 'function' ? Object.fromEntries(h.entries()) : h, lay = (k) => { const x = Object.keys(dau).find((y) => y.toLowerCase() === k); return x === undefined ? null : dau[x]; };
      const ma = lay('x-jig-project'), ws = lay('x-jig-workspace'); goi.push({ u, ma, ws, post: o.method === 'POST', b: o.body ? JSON.parse(o.body) : undefined }); S.dang++; S.dinh = Math.max(S.dinh, S.dang);
      try { const k = sach((await tra(u, o.body ? JSON.parse(o.body) : undefined, ma || '')) ?? null); return { ok: true, status: k && k.sai_du_an ? 409 : 200, json: async () => k, clone() { return this; } }; } finally { S.dang--; } },
    setTimeout: (f, t) => { if (t <= 10) return setTimeout(f, 0); hen.push({ f, t }); return hen.length; }, clearTimeout: () => {}, setInterval: (f, t) => { dongHo.push({ f, t }); return dongHo.length; }, clearInterval: (i) => { if (dongHo[i - 1]) dongHo[i - 1].bo = true; },
    Headers: class { constructor(o) { this.m = new Map((o && o.entries ? [...o.entries()] : Object.entries(o || {})).map(([k, v]) => [k.toLowerCase(), v])); } has(k) { return this.m.has(k.toLowerCase()); } set(k, v) { this.m.set(k.toLowerCase(), v); } entries() { return this.m.entries(); } },
    sessionStorage: ss, localStorage: ls, location: { pathname: path_, hash: '', reload() { S.taiLai = (S.taiLai || 0) + 1; } }, confirm: (c) => { hoi.push(c); return xacNhan; }, alert() {},
    Event: class { constructor(t) { this.type = t; } }, MutationObserver: class { observe() {} }, Option: class { constructor(t, v) { const o = doc.createElement('option'); o.textContent = t; o.value = v; return o; } },
    requestAnimationFrame: () => 0, getComputedStyle: () => ({}), addEventListener: () => {}, navigator: {}, webkit: { messageHandlers: { soDock: { postMessage: (t) => (S.dock = S.dock || []).push(t) }, baoMac: { postMessage: (m) => bao.push(sach(m)) } } } };
  ctx.window = ctx; ctx.self = ctx; if (jig !== null) ctx.JIG_DU_AN = jig; if (jigWs !== undefined) ctx.JIG_WS = jigWs;
  const q0 = doc.querySelector.bind(doc);
  doc.querySelector = (s) => { const n = q0(s); if (n && n.tagName === 'SELECT' && !n.value && n.querySelectorAll('option').length) n.value = n.querySelectorAll('option')[0].value || n.querySelectorAll('option')[0].textContent; return n; };
  const bx = doc.querySelector('#bx'); if (bx) { bx.showModal = () => { bx.open = true; }; bx.close = () => { bx.open = false; }; }
  const nut = (c) => (d) => { const b = d.createElement('button'); b.className = c; b.append(c); return b; };
  const topK = { location: { set hash(v) { S.hash = v; } }, document: { querySelectorAll: () => Object.values(khung).map((w) => ({ contentWindow: w })), querySelector: () => null }, ketNoiNut: nut('j-kn ok'), hoatDongNut: nut('hd-nut'), veProd() {}, railCho: (t) => (S.rail = S.rail || []).push(t),
    hoiClaude: async (c) => S.hoiClaude.push(c), jigDenMuc: async (x) => { S.denMuc = sach(x); return ''; }, jigDoiDa: async (m) => { S.doiDa.push(m); return true; }, jigNapLai: () => { S.napLai++; }, jigDuAn: () => jig, jigWs: () => ({ ma: jigWs || '' }), ...top };
  for (const k of Object.keys(topK)) if (topK[k] === undefined) delete topK[k];
  ctx.top = le ? ctx : topK; ctx.parent = ctx.top; if (le) doc.querySelectorAll = ((f) => (q) => (q.includes('iframe') ? [] : f(q)))(doc.querySelectorAll.bind(doc));
  const da = doc.addEventListener.bind(doc); doc.addEventListener = (t, f, c) => { nghe.push([t, f]); da(t, f, c); };
  vm.createContext(ctx);
  const ma = cc === 'api' ? than.slice(than.indexOf('<script>') + 8, than.lastIndexOf('</script>')) : doc_(`man/${cc}/trang/${cc}.js`).replace('__CONG_CU__', () => CONG_CU);
  vm.runInContext(ma.replace('__CHUNG__', () => CHUNG).replace(/__ENV__/g, cc === 'secret' ? '["sit","uat","prod"]' : '["SIT","PT","UAT"]').replace(/__REPO__/g, JSON.stringify(REPO)).replace(/__URL__/g, '{}'), ctx);
  if (choNap) await ngat();
  const $ = (q) => doc.querySelector(q), $$ = (q) => doc.querySelectorAll(q);
  return { ctx, doc, $, $$, S, goi, hen, dongHo, bao, hoi, ss: ss.m, ls: ls.m, top: topK, x: (c) => vm.runInContext(c, ctx), chay: async (c) => { const r = await vm.runInContext(c, ctx); await ngat(2); return r; }, bam: async (b) => { assert.ok(b, 'có nút'); b.click(); await ngat(2); },
    hop: (q) => { const d = $(q).querySelectorAll('.hop-da'); assert.ok(d.length <= 1, 'một dòng Project'); return d[0] ? d[0].textContent : null; }, gui: (u) => goi.filter((g) => g.post && g.u === u), doc1: (u) => goi.filter((g) => !g.post && g.u.split('?')[0] === u), phim: (e) => nghe.filter(([t]) => t === 'keydown').forEach(([, f]) => f({ preventDefault() {}, ...e })) };
}
const dong = (s) => s.$$('#cho-ds tr').map((t) => [...t.children].slice(1, 4).map((c) => c.textContent));
const tick = (s, khoa, bat = true) => { const c = s.$$('#cho-ds input').find((x) => x.dataset.khoa === khoa); assert.ok(c, 'có dòng ' + khoa); c.checked = bat; c.onchange(); };
const loc = (s, ma, q = '#tt-loc-da') => s.$$(q + ' button').find((b) => b.dataset.da === ma);
const nutDuyet = (s, k, chu = 'Approve') => s.$$('#cho-ds tr').find((t) => t.dataset.khoa === k).querySelectorAll('button').find((b) => b.textContent === chu);
const go = (s, q, v) => { s.$(q).value = v; };
const nop = async (s, q) => { s.$(q).onsubmit({ preventDefault() {} }); await ngat(3); };
const K = (da, so, repo = 'order-svc') => da + '|https://j/' + da + '/' + repo + '/' + so + '/';

// ── W19-3: header ──
test('AC-202 mọi yêu cầu của mọi trang mang X-Jig-Project và X-Jig-Workspace của trang, ngay từ lượt đầu', async () => {
  for (const cc of ['cho', 'jenkins', 'git', 'argo', 'secret', 'api']) {
    const s = await mo(cc, { tt: TT(W(['cfm'])), jigWs: 'bbbbbbbb' });
    assert.ok(s.goi.length > 3, cc); assert.deepEqual(s.goi.filter((g) => g.ma !== 'cfm' || g.ws !== 'bbbbbbbb'), [], cc);
  }
});
test('AC-202 All projects: header workspace rỗng nhưng có mặt; thiếu cả hai thì không gửi, yêu cầu như cũ', async () => {
  const a = await mo('jenkins', { tt: TT(ALL), jigWs: '' }); assert.ok(a.goi.every((g) => g.ws === '' && g.ma));
  const b = await mo('jenkins', { tt: KHONG_WS, jig: null }); assert.ok(b.goi.length > 3 && b.goi.every((g) => g.ws === null && g.ma === null));
  const c = await mo('jenkins', { tt: KHONG_WS, jig: 'cfm' }); assert.ok(c.goi.every((g) => g.ws === null && g.ma === 'cfm'));
});
test('AC-202 nơi gọi tự đặt header thì giữ, cả khi viết khác hoa thường hay dùng Headers; không đụng phần còn lại của yêu cầu', async () => {
  const s = await mo('jenkins', { tt: TT(W(['cfm'])), jigWs: 'bbbbbbbb' }); s.goi.length = 0;
  await s.x("fetch('/a',{method:'POST',headers:{'x-jig-project':'pay','Content-Type':'application/json'},body:'{\"a\":1}'})");
  await s.x("fetch('/b',{headers:new Headers({'x-jig-project':'pay'})})"); await s.x("fetch('/c')");
  assert.deepEqual(sach(s.goi.filter((g) => ['/a', '/b', '/c'].includes(g.u))), [{ u: '/a', ma: 'pay', ws: 'bbbbbbbb', post: true, b: { a: 1 } }, { u: '/b', ma: 'pay', ws: 'bbbbbbbb', post: false }, { u: '/c', ma: 'cfm', ws: 'bbbbbbbb', post: false }]);
});
test('AC-202 header chỉ đi tới cầu: địa chỉ khác origin, //máy, /\\máy, blob, đường tương đối thì không kèm', async () => {
  const s = await mo('jenkins', { tt: TT(W(['cfm'])), jigWs: 'bbbbbbbb' }); s.goi.length = 0;
  for (const u of ['https://x.y/z', '//x.y/z', '/\\x.y/z', 'blob:abc', 'a/b', '']) await s.chay('fetch(' + JSON.stringify(u) + ')');
  assert.equal(s.goi.length, 6); assert.ok(s.goi.every((g) => g.ma === null && g.ws === null), JSON.stringify(s.goi));
});
test('AC-202 ở Setup lớp chung không thêm header nào (Setup tự gửi theo cửa sổ): có Khung, mở lẻ, đọc hay ghi; header Setup tự đặt đi nguyên', async () => {
  for (const o of [{ top: { jigDuAn: () => 'pay', jigWs: () => ({ ma: 'cccccccc' }) } }, { le: true }]) {
    const s = await mo('jenkins', { tt: TT(W(['cfm'])), jigWs: 'bbbbbbbb', path_: '/cai-dat', ...o });
    const xem = async (c) => { s.goi.length = 0; await s.chay(c); return [s.goi[0].ma, s.goi[0].ws]; };
    assert.deepEqual(await xem("fetch('/cai-dat/trang-thai')"), [null, null]); assert.deepEqual(await xem("fetch('/z',{method:'POST',body:'{}'})"), [null, null]);
    assert.deepEqual(await xem("fetch('/z',{method:'POST',headers:{'X-Jig-Project':'tool','X-Jig-Workspace':''},body:'{}'})"), ['tool', '']);
  }
});
test('AC-202 workspace của trang theo JIG_WS: nhớ env đúng chỗ dù jig-ws-dang chưa có; trang-thai báo workspace khác (đã xoá) thì trang không tự sang', async () => {
  const s = await mo('secret', { tt: TT(W(['cfm'])), jigWs: 'bbbbbbbb', kho: { 'jig-env': 'uat', 'jig-ws-bbbbbbbb': JSON.stringify({ env: 'uat' }) }, choNap: false });
  assert.equal(s.ctx.envDang(), 'uat', 'theo workspace ngay lúc nạp'); await ngat();
  s.$('#env-chung').querySelectorAll('button')[0].click(); assert.equal(JSON.parse(s.ls.get('jig-ws-bbbbbbbb')).env, 'sit'); assert.equal(s.ls.get('jig-env'), 'uat');
  s.S.tt = TT(ALL); await s.chay('veThieu()'); assert.equal(s.x('WS.ma'), 'bbbbbbbb'); assert.equal(s.ctx.envDang(), 'sit');
  const p = await mo('secret', { tt: TT(ALL), jigWs: '', kho: { 'jig-env': 'prod' } }); assert.equal(p.ctx.envDang(), 'sit', 'All đã có workspace: PROD cũ không tự mở');
  const n = await mo('secret', { tt: KHONG_WS, jigWs: '', kho: { 'jig-env': 'prod' } }); assert.equal(n.ctx.envDang(), 'prod', 'SM-WC1 chưa có workspace: như 1.17');
});

// ── W19-6: đổi Project qua Khung ──
test('AC-205 đổi Project gọi top.jigDoiDa và chờ; không POST, không tự hỏi, không location.reload khung nào; đang đổi thì nút khoá, nút vốn khoá vẫn khoá', async () => {
  const h = hua(), w = { location: { reload() { throw new Error('tải lại khung khác'); } }, jigDangDo: () => 'x' };
  const s = await mo('jenkins', { tt: KHONG_WS, top: { jigDoiDa: (m) => { s.S.doiDa.push(m); return h.p; } }, khung: { secret: w } });
  const ns = s.$('#du-an-tabs').querySelectorAll('button'), khoa = ns.find((b) => b.textContent === 'Tooling'); khoa.disabled = true;
  ns.find((b) => b.dataset.ma === 'pay').click(); await ngat(1);
  assert.ok(ns.every((b) => b.disabled)); h.mo(false); await ngat(1);
  assert.deepEqual(ns.filter((b) => b.disabled), [khoa]); assert.deepEqual(s.S.doiDa, ['pay']); assert.equal(s.gui('/du-an/doi').length, 0); assert.equal(s.S.taiLai, undefined); assert.deepEqual(s.hoi, []);
  const r = await mo('jenkins', { tt: KHONG_WS, top: { jigDoiDa: async () => { throw new Error('x'); } } }); assert.equal(await r.chay("doiDuAn('pay',document.body)"), false, 'Khung ném lỗi: không vỡ'); assert.equal(r.$('#du-an-loi').textContent, 'Could not switch project. Try again.');
});
test('SM-WC1 AC-205 Khung báo không đổi được: dải báo trong trang như 1.17, một dải, gỡ ngay khi thử lại, Cancel thì không có; thanh chọn Project cũng vậy', async () => {
  const CAU = 'A job is running. Wait for it to finish, then switch project.'; let lam = (m, o) => { o.bao(CAU); return false; };
  const s = await mo('jenkins', { tt: KHONG_WS, top: { jigDoiDa: async (m, o) => { s.S.doiDa.push(m); return lam(m, o); } } }), bam = () => s.bam(s.$('#du-an-tabs').querySelectorAll('button').find((b) => b.dataset.ma === 'pay')), dai = () => s.$$('#du-an-loi');
  await bam(); assert.deepEqual(dai().map((n) => n.textContent), [CAU]); assert.equal(s.doc.body.children[0], dai()[0], 'đầu trang'); assert.equal(dai()[0].className, 'j-bao j-bao--vua'); assert.equal(dai()[0].getAttribute('role'), 'status');
  await bam(); assert.equal(dai().length, 1, 'không chồng dải'); assert.equal(s.S.taiLai, undefined);
  const h = hua(); lam = () => h.p; await bam(); assert.equal(dai().length, 0, 'gỡ ngay khi thử lại, không đợi kết quả'); h.mo(true); await ngat(1); assert.equal(dai().length, 0);
  lam = () => false; await bam(); assert.equal(dai().length, 0, 'Cancel: không báo gì');
  const g = await mo('secret', { top: { jigDoiDa: async (m, o) => { o.bao(CAU); return false; } } }), nut = g.$$('#chon-da button'); await g.bam(nut[1]); assert.equal(g.$('#du-an-loi').textContent, CAU); assert.ok(nut.every((b) => !b.disabled)); assert.equal(g.gui('/du-an/doi').length, 0);
});
test('AC-205 Khung chưa có jigDoiDa: như cũ, nạp lại bằng top.jigNapLai nếu có; mở lẻ thì tải lại chính nó', async () => {
  const s = await mo('jenkins', { tt: KHONG_WS, top: { jigDoiDa: undefined }, khung: { secret: { location: { reload() { throw new Error('không được'); } } } } });
  assert.equal(await s.chay("doiDuAn('pay',document.body)"), true); assert.deepEqual(sach(s.gui('/du-an/doi').map((g) => g.b)), [{ ma: 'pay' }]); assert.equal(s.S.napLai, 1); assert.equal(s.S.taiLai, undefined);
  const l = await mo('jenkins', { tt: KHONG_WS, le: true }); await l.chay("doiDuAn('pay',document.body)"); assert.equal(l.S.taiLai, 1);
});
test('AC-203 kế hoạch của Project khác (409), thiếu header (400), job bận ở Project khác: câu của cầu hiện nguyên văn, nêu Project, không gửi lại', async () => {
  const CAU = { loi: 'This was prepared in Pay Core, but you are in ClassForMe. Nothing was sent. Go back to Pay Core, or prepare it again here.', sai_du_an: true };
  const s = await mo('jenkins', { tt: TT(W(['cfm'])), dap: { '/ke-hoach': { ma: 'k1', env: 'UAT', muc: [{ ten: 'a', params: [] }], co_ma: true, log: '' }, '/chay': CAU } });
  await nop(s, '#f'); assert.equal(s.$('#xn').hidden, false); await nop(s, '#xn');
  assert.equal(s.$('#bao').textContent, CAU.loi); assert.equal(s.$('#lap').disabled, false); assert.equal(s.x('ma'), null, 'kế hoạch không gửi lại được');
  const b = await mo('jenkins', { tt: TT(W(['cfm'])), dap: { '/ke-hoach': { loi: 'Another job is running in Pay Core. Wait for it to finish.' } } }); await nop(b, '#f'); assert.equal(b.$('#bao').textContent, 'Another job is running in Pay Core. Wait for it to finish.');
  const d = await mo('jenkins', { tt: TT(W(['cfm'])), dap: { '/duyet': CAU } }); await d.bam(nutDuyet(d, K('cfm', 1))); await nop(d, '#dy-xn'); assert.equal(d.$('#dy-xn-loi').textContent, CAU.loi);
  const t = await mo('secret', { tt: TT(W(['cfm'])), dap: { '/sm/day': CAU, '/sm/fetch': CAU } }); t.x("dyMa='m'"); await t.bam(Object.assign(t.$('#dy-nut'), { disabled: false })); assert.match(t.$('#dy-bao').textContent, /prepared in Pay Core/);
  t.x("ma='m'"); await nop(t, '#f3'); assert.match(t.$('#bao3').textContent, /prepared in Pay Core/);
  const a = await mo('api', { tt: TT(W(['cfm'])), dap: { '/api/gui': { loi: 'ClassForMe is not in the workspace you are using, so nothing was sent. Switch workspace first.', sai_du_an: true } } }); await nop(a, '#ap-f'); assert.match(a.$('#ap-loi').textContent, /^ClassForMe is not in the workspace/);
});
test('AC-203 job của Project khác: theo dõi dừng và hiện câu của cầu, không báo xong, không kẹt nút', async () => {
  const s = await mo('jenkins', { tt: TT(W(['cfm'])), dap: { '/viec/j1': { loi: 'This job belongs to Pay Core.', sai_du_an: true } } });
  s.x("theo('j1')"); const h = s.dongHo.find((x) => x.t === 4000); await h.f(); await ngat(1);
  assert.equal(s.$('#bao').textContent, 'This job belongs to Pay Core.'); assert.ok(h.bo); assert.equal(s.$('#lap').disabled, false); assert.deepEqual(s.bao, []);
});
test('AC-205 lượt đọc bị lượt mới vượt thì bỏ; đọc nền không vượt Refresh đang chạy', async () => {
  let k = () => CHO.cfm; const s = await mo('jenkins', { tt: TT(W(['cfm'])), dap: { '/cho-duyet': (ma, b, u) => k(u) } });
  const cu = hua(), moi = hua(); k = () => cu.p; const p1 = s.x('veCho()'); await ngat(1); k = () => moi.p; const p2 = s.x('veCho(true)'); await ngat(1);
  moi.mo({ build: [B('cfm', 'web', 9)], luc: '11:00' }); await p2; cu.mo({ build: [], luc: '08:00' }); await p1; await ngat(1);
  assert.deepEqual(dong(s).map((d) => d[0]), ['web #9']); assert.equal(s.$('#cho-moi').disabled, false);
  const ref = hua(); k = (u) => (u.includes('moi') ? ref.p : CHO.cfm); const p3 = s.x('veCho(true)'); await ngat(1); const n = s.doc1('/cho-duyet').length; const p4 = s.x('veCho()'); await ngat(1); assert.equal(s.doc1('/cho-duyet').length, n, 'đọc nền chờ Refresh');
  ref.mo({ build: [B('cfm', 'web', 10)], luc: '12:00' }); await p3; await p4; assert.deepEqual(dong(s).map((d) => d[0]), ['web #10']);
});

// ── SM-WC1 ──
test('SM-WC1 chưa có workspace: Jenkins, Waiting, Secrets, API không có thanh lọc, thanh chọn, cột hay dòng Project; mỗi đường đọc một lần, không header của dòng', async () => {
  for (const cc of ['jenkins', 'cho', 'secret', 'api']) {
    const s = await mo(cc, { tt: KHONG_WS, jig: null, dap: { '/cho-toi': { build: [], mr: [], loi: [], mot_phan: [], dem: 0, dang: 'cfm', so_du_an: 3, luc: '09:00', nguon: [], chu_ky: 5, ws: { ma: '' }, ngoai: { ds: [], loi: [], dang_doc: [] } } } });
    await s.chay('veThieu()');
    assert.equal(s.$$('.hop-da,.cot-da,#tt-loc-da,#ls-loc-da,#tg-da,#chon-da,#cho-mot-da,#ls-loi,.da').length, 0, cc);
    assert.ok(s.goi.every((g) => g.ma === null)); if (cc === 'jenkins') { for (const u of ['/bang', '/cho-duyet', '/lich-su', '/nhat-ky']) assert.ok(s.doc1(u).length >= 1, u); const d = () => (s.ctx.jigDangDo ? s.ctx.jigDangDo() : ''); assert.equal(d(), ''); s.x("ma='k'"); assert.equal(d(), ''); }
  }
});
test('SM-WC1 chưa có workspace: bảng, hộp duyệt, khoá tick, thân yêu cầu ở Jenkins y như 1.17', async () => {
  const s = await mo('jenkins', { tt: KHONG_WS, jig: null, dap: { '/duyet': { ok: true }, '/duyet/nhieu': { kq: [] } } });
  assert.deepEqual(dong(s), [['order-svc #1', 'UAT', 'v1'], ['web #2', 'UAT', 'v2'], ['order-svc #7', 'UAT', 'v7']]);
  assert.deepEqual(s.$$('#bang-tt thead th').map((t) => t.textContent), ['Repo', 'SIT', 'PT', 'UAT']); assert.deepEqual(s.$$('#bang-tt tbody tr').map((t) => t.children[0].textContent), ['order-svc', 'web']);
  assert.deepEqual(s.$$('#tt-o .o').map((o) => o.textContent), ['1SIT SUCCESS', '0SIT UNSTABLE', '1SIT failed', '1PT differs from SIT', '3Awaiting approval']);
  assert.equal(s.$('#cho-luc').textContent, 'at 10:00:05'); assert.equal(s.$('#bang-luc').textContent, 'at 10:00:05'); assert.equal(s.$('#bang-chon').textContent, 'Trigger repos where PT differs from SIT');
  const u1 = 'https://j/cfm/order-svc/1/'; tick(s, u1); assert.equal(s.$('#cho-chon').disabled, false); await s.bam(s.$('#cho-chon')); go(s, '#dy-xn-ma', 'm'); await nop(s, '#dy-xn');
  assert.deepEqual(sach(s.gui('/duyet/nhieu')[0]), { u: '/duyet/nhieu', ma: null, ws: null, post: true, b: { muc: [{ url: u1, id: 'i-cfm1' }], ma_xn: 'm' } });
  await s.bam(s.$$('#cho-ds button').find((b) => b.dataset.duyet === 'web')); assert.equal(s.hop('#dy-xn'), null); go(s, '#dy-xn-ma', 'm'); await nop(s, '#dy-xn'); assert.equal(s.$('#cho-bao').textContent, 'Approved web v2 to UAT. Jenkins continues the pipeline.');
});

// ── W20-1: Jenkins gộp ──
test('AC-206 Status gộp: mỗi Project một lượt đọc bằng header của nó; dòng có tên Project, env là hợp theo thứ tự, env không có thì nói', async () => {
  const s = await mo('jenkins');
  for (const u of ['/cho-duyet', '/bang', '/lich-su']) assert.deepEqual([...new Set(s.doc1(u).map((g) => g.ma))].sort(), ['cfm', 'pay'], u);
  assert.deepEqual(s.$$('#cho-hop thead th').map((t) => t.textContent).slice(1, 3), ['Project', 'Repo']);
  assert.deepEqual(dong(s), [['ClassForMe', 'order-svc #1', 'UAT'], ['ClassForMe', 'web #2', 'UAT'], ['ClassForMe', 'order-svc #7', 'UAT'], ['Pay Core', 'order-svc #1', 'UAT'], ['Pay Core', 'order-svc #7', 'UAT']]);
  assert.deepEqual(s.$$('#bang-tt thead th').map((t) => t.textContent), ['Project', 'Repo', 'DEV', 'SIT', 'PT', 'UAT']);
  const h = s.$$('#bang-tt tbody tr'); assert.deepEqual(h.map((t) => [t.children[0].textContent, t.children[1].textContent]), [['ClassForMe', 'order-svc'], ['ClassForMe', 'web'], ['Pay Core', 'order-svc']]);
  assert.equal(h[0].children[2].textContent, '—'); assert.equal(h[0].children[2].title, 'ClassForMe has no DEV'); assert.equal(h[2].children[4].title, 'Pay Core has no PT'); assert.equal(h[0].children[5].title || '', '', 'env có mà chưa build thì chỉ là —');
  assert.deepEqual([h[0].className, h[1].className || '', h[2].className], ['lech', '', 'lech'], 'env đầu, env hai là của từng Project (SIT-PT, DEV-SIT)');
  assert.deepEqual(s.$$('#tt-o .o').map((o) => o.textContent), ['2First env SUCCESS', '0First env UNSTABLE', '1First env failed', '2second env differs from First env', '5Awaiting approval']);
  assert.equal(s.$('#cho-luc').textContent, '5 waiting · ClassForMe, Pay Core · at 09:59:00'); assert.equal(s.$('#bang-luc').textContent, 'ClassForMe, Pay Core · at 09:58:00'); assert.match(s.$('#bang-cum').textContent, /^ClassForMe: Reading from Jenkins nonprod j1 \(SIT\)$/);
  assert.equal(s.$('#bang-chon').textContent, 'Trigger repos where PT differs from SIT in ClassForMe');
});
test('AC-206 song song tối đa bốn Project', async () => {
  const ds = Array.from({ length: 9 }, (_, i) => ({ ma: 'p' + i, ten: 'P' + i, so_repo: 1, envs: ['SIT'] })), tt = { ...TT(W(ds.map((p) => p.ma))), du_an_ds: ds };
  let dang = 0, dinh = 0; await mo('jenkins', { tt, jig: 'p0', dap: { '/bang': async () => { dang++; dinh = Math.max(dinh, dang); await ngat(1); dang--; return { bang: {}, luc: '1' }; } } }).then(() => ngat(30));
  assert.equal(dinh, 4);
});
test('AC-206 một Project lỗi: chỉ phần nó báo lỗi kèm tên, phần kia vẫn hiện, số là «?»; mọi Project lỗi thì nói không đọc được', async () => {
  const s = await mo('jenkins', { dap: { '/cho-duyet': (ma) => (ma === 'pay' ? { loi: 'Jenkins token was rejected.', doc_luc: '08:00' } : CHO[ma]), '/bang': (ma) => (ma === 'pay' ? { loi: 'Cannot reach Jenkins.' } : BANG[ma]) } });
  assert.equal(s.$('#cho-loi').textContent, 'Pay Core: Could not read builds awaiting approval, so this list may be incomplete. Jenkins token was rejected. Last successful read at 08:00.'); assert.equal(s.$('#cho-loi').hidden, false);
  assert.equal(dong(s).length, 3); assert.equal(s.$('#cho-luc').textContent, '? waiting · ClassForMe, Pay Core · at 10:00:05'); assert.equal(s.$('#bang-loi').textContent, 'Pay Core: Could not read the latest builds. Cannot reach Jenkins. No successful read yet.');
  assert.deepEqual(s.$$('#tt-o .o').map((o) => o.querySelector('b').textContent), ['?', '?', '?', '?', '?']); assert.equal(s.$$('#bang-tt tbody tr').length, 2);
  await s.bam(loc(s, 'cfm')); assert.equal(s.$('#cho-loi').hidden, true); assert.deepEqual(s.$$('#tt-o .o').map((o) => o.querySelector('b').textContent), ['1', '0', '1', '1', '3'], 'lọc Project đọc được thì có số');
  const x = await mo('jenkins', { loiMang: ['/cho-duyet', '/bang'] }); assert.match(x.$('#cho-rong').textContent, /^Could not read builds awaiting approval from: ClassForMe, Pay Core\. Retry$/); assert.equal(x.$('#bang-luc').textContent, 'not read');
  const t = await mo('jenkins', { dap: { '/cho-duyet': (ma) => (ma === 'pay' ? { loi: 'x' } : { build: [], luc: '1' }) } }); assert.match(t.$('#cho-rong').textContent, /^Could not read builds awaiting approval from: Pay Core\./, 'thiếu nguồn thì không nói là không còn gì');
});
test('AC-206 không đọc được danh sách Project mà máy có workspace: báo lỗi, không hiện một Project như thể là tất cả; đọc lại được thì gộp', async () => {
  const s = await mo('jenkins', { tt: new TypeError('mang'), jigWs: 'bbbbbbbb' }); assert.equal(dong(s).length, 0); assert.match(s.$('#cho-rong').textContent, /Jig could not read which projects are in this workspace\./); assert.equal(s.doc1('/cho-duyet').length, 0);
  s.S.tt = TT(); await s.bam(s.$('#cho-moi')); assert.equal(dong(s).length, 5);
});
test('AC-206 lọc theo Project: Status và Latest builds cùng theo, bỏ tick; All thì đủ; hết mục trong Project đang lọc thì có Show all', async () => {
  const s = await mo('jenkins', { dap: { '/cho-duyet': (ma) => (ma === 'pay' ? { build: [], luc: '1' } : CHO[ma]) } }); tick(s, K('cfm', 1));
  await s.bam(loc(s, 'pay')); assert.equal(dong(s).length, 0); assert.equal(s.$('#cho-duoi').hidden, true, 'danh sách rỗng thì ẩn hàng nút'); assert.deepEqual(s.$$('#bang-tt tbody tr').map((t) => t.children[0].textContent), ['Pay Core']);
  assert.match(s.$('#cho-rong').textContent, /^Nothing is waiting for your approval in Pay Core\. Show all$/); assert.deepEqual(s.$$('#tt-o .o').map((o) => o.textContent)[0], '1DEV SUCCESS');
  await s.bam(s.$('#cho-rong').querySelector('button')); assert.equal(dong(s).length, 3); assert.equal(loc(s, '').getAttribute('aria-pressed'), 'true');
  await s.bam(loc(s, 'cfm')); tick(s, K('cfm', 1)); await s.bam(loc(s, '')); assert.deepEqual([s.$('#cho-chon').hidden, s.$('#cho-chon').disabled, s.$('#cho-chon').textContent], [false, true, 'Approve selected'], 'đổi lọc thì bỏ tick');
});
test('AC-206 All projects đã có workspace thì gộp mọi Project; workspace một Project thì không gộp, không cột Project', async () => {
  assert.deepEqual([...new Set((await mo('jenkins', { tt: TT(ALL), jigWs: '' })).doc1('/bang').map((g) => g.ma))].sort(), ['cfm', 'pay', 'tool']);
  const m = await mo('jenkins', { tt: TT(W(['cfm'])) }); assert.equal(m.$$('.cot-da,#tt-loc-da').length, 0); assert.deepEqual([...new Set(m.doc1('/bang').map((g) => g.ma))], ['cfm']);
});
test('AC-206 Khung mở lại màn mà workspace đổi thành phần (1 → nhiều → 1): đọc lại, cột và thanh lọc theo; không đổi thì không đọc lại', async () => {
  const s = await mo('jenkins', { tt: TT(W(['cfm'])), jigWs: 'bbbbbbbb' }); await s.chay('veThieu()'); const n = s.doc1('/bang').length; await s.chay('veThieu()'); assert.equal(s.doc1('/bang').length, n);
  s.S.tt = TT(W(['cfm', 'pay'])); await s.chay('veThieu()'); await ngat(); assert.equal(dong(s).length, 5); assert.equal(s.$$('#bang-tt thead th').length, 6); assert.equal(s.$('#tt-loc-da').hidden, false); assert.equal(s.$('#tg-da').hidden, false);
  s.S.tt = TT(W(['cfm'])); await s.chay('veThieu()'); await ngat(); assert.equal(dong(s).length, 3); assert.deepEqual(s.$$('#bang-tt thead th').map((t) => t.textContent), ['Repo', 'SIT', 'PT', 'UAT']); assert.equal(s.$('#tt-loc-da').hidden, true); assert.equal(s.$('#tg-da').hidden, true); assert.equal(s.$$('#cho-hop .cot-da').length, 0);
});

// ── W20-4: duyệt một Project mỗi lần ──
test('W20-10 L-20, L-21, L-22 màn gộp như prototype: thanh lọc trong thẻ ngay dưới tiêu đề; Approve selected dưới bảng, bên trái, luôn hiện, khoá khi chưa tick; câu Pick ngay sau nút; về một Project thì như 1.17', async () => {
  const s = await mo('jenkins', { tt: TT(W(['cfm'])), jigWs: 'bbbbbbbb' }); await s.chay('veThieu()'); await ngat();
  const dau = () => s.$('#cho').children[0], nut = s.$('#cho-chon');
  assert.equal(nut.parentNode, dau(), 'một Project: nút ở hàng tiêu đề như 1.17'); assert.equal(nut.nextElementSibling, s.$('#cho-moi')); assert.equal(nut.hidden, true); assert.equal(s.$('#cho-duoi'), null);
  s.S.tt = TT(W(['cfm', 'pay'])); await s.chay('veThieu()'); await ngat();
  assert.equal(dau().nextElementSibling, s.$('#tt-loc-da'), 'thanh lọc là hàng thứ hai của thẻ'); assert.equal(s.$('#tt-loc-da').parentNode, s.$('#cho'));
  assert.equal(s.$('#cho-hop').nextElementSibling, s.$('#cho-duoi'), 'hàng nút ngay dưới bảng'); assert.equal(s.$('#cho-duoi').children[0], nut, 'nút đầu hàng, bên trái');
  assert.deepEqual([nut.hidden, nut.disabled, nut.textContent, s.$('#cho-duoi').hidden], [false, true, 'Approve selected', false], 'chưa tick: hiện, khoá');
  tick(s, K('cfm', 1)); assert.deepEqual([nut.disabled, nut.textContent], [false, 'Approve selected (1)']);
  tick(s, K('pay', 1)); assert.equal(nut.nextElementSibling, s.$('#cho-mot-da'), 'câu Pick ngay sau nút'); assert.equal(s.$('#cho-mot-da').hidden, false); assert.equal(nut.disabled, true);
  s.S.tt = TT(W(['cfm'])); await s.chay('veThieu()'); await ngat();
  assert.equal(nut.parentNode, dau(), 'về một Project: nút về hàng tiêu đề'); assert.equal(nut.nextElementSibling, s.$('#cho-moi')); assert.deepEqual([nut.hidden, nut.textContent], [false, 'Approve selected (1)'], 'tick của ClassForMe còn, nút như 1.17'); assert.equal(s.$('#cho-duoi'), null); assert.equal(s.$('#cho-mot-da').hidden, true);
});
test('AC-207 tick hai Project: nút khoá, nói rõ hai tên; bỏ bớt thì mở; ⌘↵ và hàm mở hộp cũng không mở', async () => {
  const s = await mo('jenkins'); tick(s, K('cfm', 1)); tick(s, K('pay', 1));
  assert.equal(s.$('#cho-chon').disabled, true); assert.equal(s.$('#cho-mot-da').textContent, 'Pick items from one project. You ticked ClassForMe and Pay Core.'); assert.equal(s.$('#cho-mot-da').getAttribute('role'), 'status');
  s.phim({ metaKey: true, key: 'Enter' }); s.x('dyMoNhieu(choTickDs())'); assert.equal(s.$('#dy-xn').hidden, true);
  tick(s, K('cfm', 1), false); assert.equal(s.$('#cho-chon').disabled, false); assert.equal(s.$('#cho-mot-da').hidden, true);
  await s.bam(s.$('#cho-chon')); assert.equal(s.hop('#dy-xn'), 'Project: Pay Core · UAT'); assert.match(s.$('#dy-xn-nhan').textContent, /^Approve 1 build/);
});
test('AC-207 duyệt, từ chối, duyệt lô: header là Project của dòng, không phải của trang; hộp nêu Project ở dòng đầu; cùng URL ở hai Project không lẫn', async () => {
  const s = await mo('jenkins', { dap: { '/duyet': { ok: true }, '/duyet/tu-choi': { ok: true }, '/duyet/nhieu': { kq: [{ ten: 'order-svc #7' }] }, '/sm/ma-tran': {} } });
  await s.bam(nutDuyet(s, 'pay|' + CHUNG_URL)); assert.equal(s.hop('#dy-xn'), 'Project: Pay Core · UAT'); assert.equal(s.$('#dy-xn').children[0].className, 'goi hop-da', 'dòng đầu');
  go(s, '#dy-xn-ma', 'm'); await nop(s, '#dy-xn'); assert.deepEqual(sach(s.gui('/duyet')[0]), { u: '/duyet', ma: 'pay', ws: null, post: true, b: { url: CHUNG_URL, id: 'x-pay', hanh_dong: 'proceed', ma_xn: 'm' } });
  assert.equal(s.$('#cho-bao').textContent, 'Approved order-svc v7 to UAT in Pay Core. Jenkins continues the pipeline.');
  await s.bam(nutDuyet(s, K('pay', 1), 'Reject')); go(s, '#dy-xn-ly', 'wrong tag'); go(s, '#dy-xn-ma', 'm'); await nop(s, '#dy-xn'); assert.equal(s.gui('/duyet/tu-choi')[0].ma, 'pay'); assert.match(s.$('#cho-bao').textContent, / in Pay Core\. The reason/);
  await s.bam(loc(s, 'cfm')); tick(s, 'cfm|' + CHUNG_URL); await s.bam(s.$('#cho-chon')); go(s, '#dy-xn-ma', 'm'); await nop(s, '#dy-xn'); const r = s.gui('/duyet/nhieu')[0]; assert.equal(r.ma, 'cfm'); assert.deepEqual(sach(r.b.muc), [{ url: CHUNG_URL, id: 'x-cfm' }]); assert.equal(s.hop('#dy-kq'), 'Project: ClassForMe');
  await s.bam(loc(s, 'pay')); tick(s, K('pay', 1)); await s.bam(s.$('#cho-chon')); go(s, '#dy-xn-ma', 'm'); await nop(s, '#dy-xn'); assert.equal(s.gui('/duyet/nhieu')[1].ma, 'pay'); assert.equal(s.hop('#dy-kq'), 'Project: Pay Core');
});
test('AC-207 workspace một Project: hộp duyệt và hộp Trigger vẫn nêu tên Project ở dòng đầu; gửi kèm Project', async () => {
  const s = await mo('jenkins', { tt: TT(W(['cfm'])), dap: { '/duyet': { ok: true }, '/ke-hoach': { ma: 'k1', env: 'UAT', muc: [{ ten: 'a', params: [] }], co_ma: true, log: '' } } });
  await s.bam(nutDuyet(s, K('cfm', 1))); assert.equal(s.hop('#dy-xn'), 'Project: ClassForMe · UAT'); go(s, '#dy-xn-ma', 'm'); await nop(s, '#dy-xn'); assert.equal(s.gui('/duyet')[0].ma, 'cfm');
  await nop(s, '#f'); assert.equal(s.hop('#xn'), 'Project: ClassForMe · UAT'); assert.equal(s.gui('/ke-hoach')[0].ma, 'cfm');
});
test('AC-207 mở hộp của Project khác thì không giữ mã đã gõ; trả lời về khi hộp đã là của mục khác thì không đóng, không xoá mã hộp mới', async () => {
  const h = hua(), s = await mo('jenkins', { dap: { '/duyet': () => h.p } });
  await s.bam(nutDuyet(s, K('cfm', 1))); go(s, '#dy-xn-ma', 'ma-cua-cfm'); await s.bam(nutDuyet(s, K('pay', 1))); assert.equal(s.$('#dy-xn-ma').value, ''); assert.equal(s.hop('#dy-xn'), 'Project: Pay Core · UAT');
  go(s, '#dy-xn-ma', 'm'); s.$('#dy-xn').onsubmit({ preventDefault() {} }); await ngat(1); await s.bam(nutDuyet(s, K('cfm', 2, 'web'))); go(s, '#dy-xn-ma', 'dang-go');
  h.mo({ ok: true }); await ngat(); assert.equal(s.$('#dy-xn').hidden, false); assert.equal(s.$('#dy-xn-ma').value, 'dang-go'); assert.equal(s.hop('#dy-xn'), 'Project: ClassForMe · UAT'); assert.match(s.$('#cho-bao').textContent, /^Approved order-svc v1 to UAT in Pay Core\./);
});
test('AC-207 mất câu trả lời khi duyệt: nói không rõ đã gửi chưa, có lối mở build, nút mở lại', async () => {
  const s = await mo('jenkins', { loiMang: ['/duyet'] }); await s.bam(nutDuyet(s, K('pay', 1))); go(s, '#dy-xn-ma', 'm'); await nop(s, '#dy-xn');
  assert.match(s.$('#dy-xn-loi').textContent, /^Jig did not answer, so it is not known if this was sent\./); assert.equal(s.$('#dy-xn-loi').querySelector('a').href, 'https://j/pay/order-svc/1/'); assert.equal(s.$('#dy-xn-nut').disabled, false);
});
test('AC-207 Select all you can approve: nhiều Project có mục duyệt được thì ẩn và lệnh ⌘ bảo lọc một Project; lọc rồi thì chọn đủ', async () => {
  const s = await mo('jenkins', { dap: { '/sm/ma-tran': {} } }); assert.equal(s.$('#cho-het-hang').hidden, true); s.ctx.chonHetDuyet(); assert.equal(s.$('#cho-mot-da').textContent, 'Show one project to select all of its builds.'); assert.equal(s.doc.activeElement, s.$('#tt-loc-da').querySelector('button'));
  await s.bam(loc(s, 'cfm')); assert.equal(s.$('#cho-het-hang').hidden, false); s.ctx.chonHetDuyet(); assert.equal(s.$('#cho-chon').textContent, 'Approve selected (3)'); assert.equal(s.$('#cho-chon').disabled, false);
});
test('AC-207 thay đổi sắp duyệt đọc bằng Project của dòng; câu của hộp trước về muộn không đè hộp sau', async () => {
  const h = hua(); const s = await mo('jenkins', { dap: { '/thay-doi': (ma) => (ma === 'pay' ? h.p : { env: 'UAT', tu: 'v0', den: 'v1', so_commit: 1, commit: [{ sha: ma, tieu_de: 't', tac_gia: 'A' }] }) } });
  await s.bam(nutDuyet(s, K('pay', 1))); await s.bam(nutDuyet(s, K('cfm', 1))); h.mo({ env: 'UAT', tu: 'v0', den: 'v9', so_commit: 9, commit: [{ sha: 'pay', tieu_de: 't', tac_gia: 'A' }] }); await ngat(2);
  assert.deepEqual(s.doc1('/thay-doi').map((g) => g.ma), ['pay', 'cfm']); assert.match(s.$('#dy-xn-td').textContent, /cfm t — A/); assert.doesNotMatch(s.$('#dy-xn-td').textContent, /pay/);
});
test('AC-207 secret thiếu tính theo Project của dòng (trùng tên repo); View in Secrets của Project khác đổi Project trước, Cancel thì ở lại và không để lại ý định', async () => {
  let tra = true; const s = await mo('jenkins', { top: { jigDoiDa: async (m) => { s.S.doiDa.push(m); return tra; } } });
  await s.bam(nutDuyet(s, K('cfm', 1))); assert.match(s.$('#dy-xn-sec').textContent, /every key the code reads is set/); assert.equal(s.$('#dy-xn-nut').textContent, 'Approve 1 build on UAT');
  await s.bam(nutDuyet(s, K('pay', 1))); assert.match(s.$('#dy-xn-sec').textContent, /must fix \(PAY_KEY\)/); assert.equal(s.$('#dy-xn-nut').textContent, 'Approve anyway (secret missing on UAT)');
  const xem = () => s.$('#dy-xn-sec').querySelectorAll('button').find((b) => b.textContent === 'View in Secrets');
  tra = false; await s.bam(xem()); assert.deepEqual(s.S.doiDa, ['pay']); assert.equal(s.S.hash, ''); assert.equal(s.ss.has('jig-secret-o'), false);
  tra = true; await s.bam(xem()); assert.equal(s.S.hash, 'secret'); assert.deepEqual(JSON.parse(s.ss.get('jig-secret-o')), { tab: 'tong', service: 'order-svc', env: 'uat', du_an: 'pay' });
  const c = await mo('jenkins', { dap: { '/sm/ma-tran': (ma) => (ma === 'cfm' ? MT.pay : {}) } }); await c.bam(nutDuyet(c, K('cfm', 1))); await c.bam(c.$('#dy-xn-sec').querySelector('button')); assert.deepEqual(c.S.doiDa, [], 'cùng Project thì không đổi'); assert.equal(c.S.hash, 'secret');
  await c.bam(nutDuyet(c, K('pay', 1))); assert.match(c.$('#dy-xn-sec').textContent, /Pay Core has not been compared with code yet/);
});
// FR-173 (Midnight) gỡ vai và Copy request for DevOps (cau/role.py, cau/request.py, /yeu-cau): bỏ test «AC-207 yêu cầu DevOps: đọc theo từng Project, gửi bằng Project của dòng, REQ của Project kia không hiện ở dòng này»
test('AC-206 Why?, log build, Ask Claude: đúng Project của dòng; hộp và câu hỏi nêu tên Project; lượt đọc của hộp trước về muộn thì bỏ', async () => {
  const s = await mo('jenkins'); const h = s.$$('#bang-tt tbody tr'); await s.bam(h[2].querySelectorAll('button').find((b) => b.textContent === 'Why?'));
  assert.equal(s.doc1('/build').at(-1).ma, 'pay'); assert.equal(s.$('#bx-tua').textContent, 'Pay Core: order-svc #1 on UAT failed'); assert.match(h[2].querySelector('button').getAttribute('aria-label'), /in Pay Core did not succeed/);
  await s.bam(s.$('#bx-ds').querySelectorAll('button').find((b) => b.textContent === 'Ask Claude about this failure')); assert.match(s.S.hoiClaude[0], /^Why did this Jenkins build fail\?\nProject: Pay Core\nJob: order-svc on UAT/);
  const p = hua(); const t = await mo('jenkins', { dap: { '/build': (ma, b, u) => (ma === 'cfm' ? p.p : { url: u, dang: false, kq: 'SUCCESS', repo: 'r-' + ma, so: 2, env: 'UAT' }) } });
  t.x("xemBuild('https://j/cfm/a/1/','cfm')"); await ngat(1); t.x("xemBuild('https://j/pay/a/2/','pay')"); await ngat(2); p.mo({ url: 'x', dang: false, kq: 'FAILURE', repo: 'r-cfm', so: 1, env: 'SIT' }); await ngat(2); assert.equal(t.$('#bx-tua').textContent, 'Pay Core: r-pay #2 on UAT');
});
test('AC-206 History › Trigger batches gộp theo giờ, có tên Project, lọc được; log lô đọc bằng Project của dòng; một Project lỗi thì nói tên', async () => {
  const s = await mo('jenkins'), h = () => s.$$('#ls-bang tbody tr').map((t) => [...t.children].slice(0, 3).map((c) => c.textContent));
  assert.deepEqual(s.$$('#ls-bang thead th').map((t) => t.textContent).slice(0, 3), ['Time', 'Project', 'Env']); assert.deepEqual(h(), [['2026-11-25 10:00', 'Pay Core', 'UAT'], ['2026-11-25 09:00', 'ClassForMe', 'SIT'], ['2026-11-24 10:00', 'Pay Core', 'DEV']]);
  const nut = (i, c) => s.$$('#ls-bang tbody tr')[i].querySelectorAll('button').find((b) => b.textContent === c); await s.bam(nut(0, 'Batch log')); assert.equal(s.$('#xl-log').textContent, 'log của pay'); assert.equal(s.$('#xl-url').textContent, 'Batch 2026-11-25 10:00 in Pay Core'); await s.bam(nut(0, 'order-svc #1')); assert.equal(s.doc1('/build').at(-1).ma, 'pay');
  await s.bam(loc(s, 'cfm', '#ls-loc-da')); assert.equal(h().length, 1);
  const x = await mo('jenkins', { dap: { '/lich-su': (ma) => (ma === 'pay' ? { loi: 'This project is no longer in Jig. Refresh this page.' } : LS[ma]) } }); assert.equal(x.$('#ls-loi').textContent, 'Pay Core: Could not read trigger batches. This project is no longer in Jig. Refresh this page.'); assert.equal(x.$$('#ls-bang tbody tr').length, 1);
  const m = await mo('jenkins', { tt: KHONG_WS, dap: { '/lich-su': { loi: 'GONE' } } }); assert.match(m.$('#ls-rong').textContent, /^Could not read trigger batches: GONE/, 'cầu trả {loi} không bị hiểu là rỗng');
});
test('AC-206 lô đang chạy của Project khác không kéo trang sang Trigger; của Project của trang thì theo như cũ', async () => {
  const chay = (da) => ({ '/lich-su': (ma) => (ma === da ? [{ id: 'z', luc: '1', env: 'SIT', repo: [], trang_thai: 'dang_chay', build: [] }] : []) });
  const a = await mo('jenkins', { dap: chay('pay') }); assert.equal(a.$('#m-trigger').classList.contains('dang'), false); const b = await mo('jenkins', { dap: chay('cfm') }); assert.equal(b.$('#m-trigger').classList.contains('dang'), true);
});
test('AC-206 mở History thì đọc lại lô trigger (cửa sổ khác có thể vừa chạy), không giật sang Trigger; chưa có workspace thì không đọc thêm (SM-WC1)', async () => {
  let co = [];
  const s = await mo('jenkins', { dap: { '/lich-su': () => co } }), nut = (x) => x.$$('.nav button').find((b) => b.dataset.man === 'lich-su'), n = s.doc1('/lich-su').length;
  assert.match(s.$('#ls-rong').textContent, /No trigger batches yet/);
  co = [{ id: 'm', luc: '2026-11-25 12:00', env: 'UAT', repo: ['order-svc'], trang_thai: 'dang_chay', build: [] }]; await s.bam(nut(s)); await ngat();
  assert.equal(s.doc1('/lich-su').length, n + 2, 'mỗi Project đọc lại một lần'); assert.equal(s.$$('#ls-bang tbody tr').length, 2);
  assert.ok(s.$('#m-lich-su').classList.contains('dang') && !s.$('#m-trigger').classList.contains('dang'), 'vẫn ở History');
  const k = await mo('jenkins', { tt: KHONG_WS, dap: { '/lich-su': () => [] } }), m = k.doc1('/lich-su').length; await k.bam(nut(k)); await ngat(); assert.equal(k.doc1('/lich-su').length, m);
});
test('AC-206 History › Activity log trong workspace: chỉ Project của nó, ghép theo giờ, lọc một Project; một Project thì cũng chỉ nó; All và chưa có workspace thì như cũ', async () => {
  const ref = (s) => s.$$('#nk-ds tr').map((t) => t.children[6].textContent), s = await mo('jenkins'); assert.deepEqual(ref(s), ['p2', 'c', 'p1']); assert.equal(s.$('#nk-dem').textContent, '3 entries');
  assert.deepEqual(s.$('#nk-du-an').querySelectorAll('option').map((o) => o.textContent), ['All projects in Hai', 'ClassForMe', 'Pay Core']); s.$('#nk-du-an').value = 'cfm'; await s.chay('veNk()'); assert.deepEqual(ref(s), ['c']);
  const m = await mo('jenkins', { tt: TT(W(['pay'])), jig: 'pay' }); assert.deepEqual(ref(m), ['p2', 'p1']); let href = ''; m.doc.body.append = (n) => { href = n.href; n.click = () => {}; }; m.$('#nk-xuat').onclick(); assert.match(href, /du_an=pay/);
  assert.deepEqual(ref(await mo('jenkins', { tt: TT(ALL), jigWs: '' })), ['mac', 't']); assert.deepEqual(ref(await mo('jenkins', { tt: KHONG_WS })), ['mac', 't']);
  const l = await mo('jenkins', { dap: { '/nhat-ky': (ma, b, u) => (/du_an=pay/.test(u) ? { loi: 'x' } : { du_an: [], env: [], repo: [], ...NHAT_KY.cfm }) } }); assert.equal(l.$('#nk-dem').textContent, 'Not read: Pay Core · at least 1 entry');
});
test('AC-206 theo dõi build: đọc bằng Project, jigBuildDo trả build chưa xong, báo Mac kèm tên Project; Khung đã sang Project khác thì trang thôi báo', async () => {
  let xong = false, da = 'cfm'; const s = await mo('jenkins', { dap: { '/build': (ma, b, u) => ({ url: 'u', dang: !xong, kq: xong ? 'SUCCESS' : '', repo: 'web', so: 5, env: 'SIT', ms: 1000 }) }, top: { jigDuAn: () => da } });
  s.x("tbTheo(['https://j/cfm/web/5/','https://j/cfm/web/6/'],'cfm')"); await ngat(2); assert.deepEqual(sach(s.ctx.jigBuildDo()), ['https://j/cfm/web/5/', 'https://j/cfm/web/6/']); assert.ok(s.doc1('/build').every((g) => g.ma === 'cfm'));
  xong = true; await s.chay("tbDoc('https://j/cfm/web/5/')"); assert.deepEqual(sach(s.ctx.jigBuildDo()), ['https://j/cfm/web/6/']); assert.equal(s.bao.length, 1); assert.equal(s.bao[0].t, 'ClassForMe: web #5 on SIT: SUCCESS');
  da = 'pay'; await s.chay("tbDoc('https://j/cfm/web/6/')"); assert.equal(s.bao.length, 1, 'Khung theo tiếp và báo');
  const n = await mo('jenkins', { tt: KHONG_WS, dap: { '/build': () => ({ url: 'u', dang: false, kq: 'SUCCESS', repo: 'web', so: 5, env: 'SIT', ms: 1000 }) } }); await n.chay("tbTheo(['u'],daDong())"); await ngat(2); assert.equal(n.bao[0].t, 'web #5 on SIT: SUCCESS');
});
test('AC-207 Review… từ Waiting: mở đúng build của đúng Project, kể cả hai Project trùng URL; build hết chờ thì trả lý do', async () => {
  const s = await mo('jenkins'); assert.equal(await s.chay('moMuc(' + JSON.stringify({ loai: 'build', du_an: 'pay', url: CHUNG_URL, repo: 'order-svc', so: 7, env: 'UAT' }) + ')'), ''); assert.equal(s.hop('#dy-xn'), 'Project: Pay Core · UAT'); assert.equal(s.x('dyChon.id'), 'x-pay');
  assert.equal(await s.chay('moMuc(' + JSON.stringify({ loai: 'build', du_an: 'tool', url: CHUNG_URL, repo: 'r', so: 1, env: 'SIT' }) + ')'), 'r #1 on SIT is no longer waiting for approval.');
});
test('AC-207 PROD ở màn gộp: dải đỏ nêu Project của dòng, đứng dưới dòng Project; Select all không chọn PROD', async () => {
  const s = await mo('jenkins', { dap: { '/cho-duyet': (ma) => ({ build: ma === 'pay' ? [B('pay', 'order-svc', 1, { env: 'PROD' })] : [B('cfm', 'web', 2)], luc: '1' }) } });
  await s.bam(nutDuyet(s, K('pay', 1))); assert.equal(s.$('#dy-xn-prod').textContent, 'PRODUCTION · Pay Core'); assert.equal(s.hop('#dy-xn'), 'Project: Pay Core · PROD'); assert.equal(s.$('#cho-het-chu').textContent, 'Select all you can approve (1)');
});

// ── W20-5: thanh chọn Project ──
test('AC-207 Trigger, Secrets, API: màn gộp có thanh chọn Project ở đầu; bấm thì Khung đổi; một Project hay chưa có workspace thì không có', async () => {
  for (const [cc, q] of [['jenkins', '#tg-da'], ['secret', '#chon-da'], ['api', '#chon-da']]) {
    const s = await mo(cc), ds = s.$$(q + ' button'); assert.deepEqual(ds.map((b) => [b.textContent, b.getAttribute('aria-pressed')]), [['ClassForMe', 'true'], ['Pay Core', 'false']], cc); assert.match(s.$(q).textContent, /^Project.*Writes go to one project at a time\.$/);
    await s.bam(ds[0]); assert.deepEqual(s.S.doiDa, []); await s.bam(ds[1]); assert.deepEqual(s.S.doiDa, ['pay']); assert.equal(s.gui('/du-an/doi').length, 0);
    if (cc !== 'jenkins') { assert.equal(s.$('.nav').nextElementSibling, s.$(q), 'ở đầu màn, trên thanh env'); assert.ok(s.$('#env-chung')); } else assert.equal(s.$('#m-trigger').children[0], s.$(q));
    assert.ok(s.$(q).classList.contains('thanh-da'), cc + ' L-24: một kiểu thanh chung'); assert.ok(!s.$(q).style.padding, cc + ' L-24: không đệm riêng');
    assert.equal((await mo(cc, { tt: TT(W(['cfm'])) })).$(q), null, cc + ' một Project');
  }
});
test('AC-207 Secrets, API: mọi hộp ghi nêu Project ở dòng đầu, cả workspace một Project; đổi tên workspace hay Project thì vẽ lại, không nhân đôi', async () => {
  for (const tt of [TT(W(['cfm'])), TT()]) {
    const s = await mo('secret', { tt }); await s.chay('veThieu()'); for (const q of ['#f3', '#se-form', '#m-dien .chan-luu', '#sk', '#dy-xn', '#m-tep .j-the']) { assert.equal(s.hop(q), 'Project: ClassForMe', q); assert.ok(s.$(q).children[0].classList.contains('hop-da'), q); }
    const a = await mo('api', { tt }); await a.chay('veThieu()'); for (const q of ['#ap-xn', '#lg-xn']) assert.equal(a.hop(q), 'Project: ClassForMe', q);
  }
});
test('AC-207 Secrets mở ô từ Jenkins: ô của Project khác thì để nguyên cho trang sắp nạp; đúng Project thì mở và xoá khoá', async () => {
  const o = (du_an) => ({ 'jig-secret-o': JSON.stringify({ tab: 'tong', service: 'order-svc', env: 'uat', du_an }) });
  const s = await mo('secret', { phien: o('pay') }); assert.ok(s.ss.has('jig-secret-o')); const t = await mo('secret', { jig: 'pay', phien: o('pay') }); assert.equal(t.ss.has('jig-secret-o'), false); assert.equal(t.x('mtChon'), 'order-svc|uat');
});
test('AC-205 Jenkins có việc dở (kế hoạch Trigger chưa gửi, chữ đang gõ, lý do từ chối) thì khai để Khung hỏi; gửi xong thì hết', async () => {
  const s = await mo('jenkins', { tt: TT(W(['cfm'])), dap: { '/ke-hoach': { ma: 'k1', env: 'UAT', muc: [{ ten: 'a', params: [] }], co_ma: true, log: '' }, '/chay': { viec: 'v1' }, '/viec/v1': { trang_thai: 'dang_chay', log: '', build: [] } } });
  assert.equal(s.ctx.jigDangDo(), ''); s.$('#f').dispatchEvent({ type: 'input' }); assert.equal(s.ctx.jigDangDo(), 'a Trigger that was not sent'); await nop(s, '#f'); await nop(s, '#xn'); assert.equal(s.ctx.jigDangDo(), '');
  await s.bam(nutDuyet(s, K('cfm', 1), 'Reject')); go(s, '#dy-xn-ly', 'wrong'); assert.equal(s.ctx.jigDangDo(), 'a reject reason'); await s.bam(s.$('#dy-xn-huy')); assert.equal(s.ctx.jigDangDo(), '');
});

// ── Waiting ──
const X = (da, so) => ({ ...B(da, 'order-svc', so), loai: 'build', du_an: da, ten: DA.find((p) => p.ma === da).ten, luc: 1 });
const CT = (them = {}) => ({ build: [X('pay', 1), X('cfm', 1)], mr: [], loi: [], mot_phan: [], dem: 2, dang: 'cfm', ten_dang: 'ClassForMe', so_du_an: 2, chu_ky: 5, luc: '09:00', nguon: [], ws: { ma: 'bbbbbbbb', ten: 'Hai' }, ngoai: { ds: [], dem: 0, loi: [], dang_doc: [] }, ...them });
test('AC-207 Waiting: mục của Project khác trong danh sách gộp mở thẳng ở Jenkins, không đổi Project, không để lại ý định; dòng nào cũng có gate của Project nó', async () => {
  // L-13: cầu gửi Pay Core trước; workspace nhiều Project thì xếp theo Project (ClassForMe, Pay Core như du_an_ds), nên dòng Pay Core là dòng thứ hai
  const s = await mo('cho', { dap: { '/cho-toi': CT() } }); const m = s.$$('#ct-ds .ct-muc'); assert.deepEqual(s.$$('#ct-ds .ct-dong').map((d) => d.querySelector('.da').dataset.da), ['cfm', 'pay']); await s.bam(m[1]); assert.equal(s.S.denMuc.du_an, 'pay'); assert.deepEqual(s.S.doiDa, []); assert.equal(s.ss.has('jig-mo-muc'), false);
  assert.deepEqual([...new Set(s.doc1('/cho-duyet').map((g) => g.ma))].sort(), ['cfm', 'pay']); assert.ok(s.$$('#ct-ds .ct-dong').every((d) => /gate passed/.test(d.textContent))); assert.match(s.$$('#ct-ds .ct-dong')[1].textContent, /secret missing on UAT/); assert.doesNotMatch(s.$$('#ct-ds .ct-dong')[0].textContent, /secret missing/);
});
test('AC-207 Waiting chưa có workspace: mục của Project khác đổi Project qua Khung như cũ; không đổi được thì bỏ ý định', async () => {
  let tra = true; const s = await mo('cho', { tt: KHONG_WS, dap: { '/cho-toi': CT({ ws: { ma: '' } }) }, top: { jigDoiDa: async (m) => { s.S.doiDa.push(m); return tra; } } });
  await s.bam(s.$$('#ct-ds .ct-muc')[0]); assert.deepEqual(s.S.doiDa, ['pay']); assert.equal(JSON.parse(s.ss.get('jig-mo-muc')).du_an, 'pay'); tra = false; await s.bam(s.$$('#ct-ds .ct-muc')[0]); assert.equal(s.ss.has('jig-mo-muc'), false);
});
test('AC-208 cửa sổ phụ không đặt số Dock, số trên thanh bên vẫn báo; cửa sổ chính thì cả hai', async () => {
  const p = await mo('cho', { dap: { '/cho-toi': CT() }, top: { jigCuaPhu: true } }); assert.equal(p.S.dock, undefined); assert.deepEqual(p.S.rail, ['2']); const c = await mo('cho', { dap: { '/cho-toi': CT() }, top: { jigCuaPhu: false } }); assert.deepEqual(c.S.dock, ['2']);
});
test('SM-WC1 Export CSV của Activity log: chưa có workspace thì nút không có thuộc tính title; workspace nhiều Project thì nói xuất mọi Project, chọn một Project thì bỏ', async () => {
  for (const tt of [KHONG_WS, TT(W(['pay']))]) assert.equal((await mo('jenkins', { tt, ...(tt === KHONG_WS ? {} : { jig: 'pay' }) })).$('#nk-xuat').hasAttribute('title'), false);
  const s = await mo('jenkins'), x = s.$('#nk-xuat'); let v = ''; Object.defineProperty(s.$('#nk-du-an'), 'value', { get: () => v, set: (y) => { v = ['cfm', 'pay'].includes(y) ? y : ''; } });  // khung thử lấy chữ của option rỗng làm value, trình duyệt thì rỗng
  await s.chay('veNk()'); assert.equal(x.getAttribute('title'), 'Exports every project on this Mac. Pick a project to export only that one.'); s.$('#nk-du-an').value = 'cfm'; await s.chay('veNk()'); assert.equal(x.hasAttribute('title'), false);
});

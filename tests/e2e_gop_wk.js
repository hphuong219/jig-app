// Kịch bản của tests/e2e_gop_wk.sh (W20-7: AC-202, AC-206, SM-WC1; Jig Midnight D-57: phần DOM 1.22 dời sang test của màn). KHÔNG chạy riêng: e2e_gop_wk.sh ghép phần hàm chung ở đầu tests/e2e_ws_wk.js lên trước,
// cùng một hàm bao, nên dùng thẳng KB, buoc, kiem, cho, ngu, bam, go, hien, cw, cd, sangMan, xong. Nhật ký của kho giả đọc qua GET /__e2e/nk (xem e2e_gop_cau.sh).
// Selector của Jenkins gộp theo tên B đã chốt ở tests/gop_jenkins.test.cjs: [data-da] (nhanDa), .hop-da (hopDa), [role=group][aria-label=Project] (chonDa), ô tick trong dòng.
const MA_XN = 'ma-thu-e2e-gop', TEN_DA = { pay: 'Pay Core', tool: 'Tooling' };
let WS_MA = '', MOC_WS = 0, MOC_DOI = 0;
const nk = async () => (await fetch('/__e2e/nk', { cache: 'no-store' })).json();
const moc = async () => { const k = await nk(); return [k.yc.length, k.sk.length]; };
const tu = async (m) => { const k = await nk(); return { yc: k.yc.slice(m[0]), sk: k.sk.slice(m[1]), ghi: k.yc.slice(m[0]).filter((y) => y.m === 'POST' && y.gan) }; };
const post = async (duong, than, da) => (await fetch(duong, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(da ? { 'X-Jig-Project': da } : {}) }, body: JSON.stringify(than) })).json();
const q = (k, s) => cd(k).querySelector(s), qq = (k, s) => [...cd(k).querySelectorAll(s)];
const muc_ = async (k, m) => { const b = q(k, '.nav [data-man="' + m + '"]'); if (b && !b.hidden) b.click(); await ngu(400); };
const daHang = (tr) => { const n = tr.querySelector('[data-da]'); if (n) return n.dataset.da; const c = [...tr.children].map((x) => x.textContent.trim()); return Object.keys(TEN_DA).find((m) => c.includes(TEN_DA[m])) || ''; };
const nhanDung = (tr) => { const m = daHang(tr); return !!m && tr.textContent.includes(TEN_DA[m]) && !tr.textContent.includes(TEN_DA[m === 'pay' ? 'tool' : 'pay']); };
const hopTen = (k, s) => { const n = cd(k).querySelectorAll(s + ' .hop-da'); return n.length === 1 ? n[0].textContent.trim() : n.length + ' dòng .hop-da'; };
const nutDong = (tr, chu) => [...tr.querySelectorAll('button')].find((b) => b.textContent.trim() === chu);
const oTick = (tr) => tr.querySelector('input[type=checkbox]');
const chuHien = (k, re) => qq(k, '.j-bao,[role=status],[role=alert],.goi,td,p').some((n) => hien(n) && re.test(n.textContent));
const ghiDung = (ghi, ds) => JSON.stringify(ghi.map((y) => [y.p, y.da, y.ws, y.ma])) === JSON.stringify(ds.map(([p, da]) => [p, da, WS_MA, 200]));
const trongTrang = async (k, ma) => { const d = cd(k), s = d.createElement('script'); s.textContent = 'window.__e2eKq=(async()=>(' + ma + '))()'; d.body.append(s); s.remove(); return cw(k).__e2eKq; };  // chạy bằng đúng gui, fetch của trang
const MAN = [['ct', 'cho'], ['jk', 'jenkins'], ['gt', 'git'], ['ar', 'argo'], ['sm', 'secret'], ['ap', 'api'], ['cd', 'cai-dat']];
const LA_TRANG = /^\/(cho|jenkins|git|argo|secret|api)$/;  // nạp trang bằng địa chỉ ?du_an=&ws= nên không có header
const NHAN = '.hop-da,.cot-da,span.da[data-da],[aria-label="Show projects"],[role=group][aria-label="Project"]';

// ── 6. SM-WC1 ──
KB.datMa = buoc('SM-WC1', async () => { const r = await post('/cai-dat/ma', { moi: MA_XN }); kiem('SM-WC1', 'đặt mã xác nhận thử', !r.loi, r); });
KB.khongWs = buoc('SM-WC1', async () => {
  // Jig Midnight (D-57): nhãn, cột Project của từng màn thử ở test node của màn; ở đây đo phía cầu: đi qua bảy màn khi chưa có workspace
  const m = await moc();
  for (const [k, man_] of MAN) { await sangMan(man_); await xong(k); await ngu(900); }
  const t = await tu(m);
  // Midnight: chưa có workspace là All projects, đọc gộp mọi Project đã khai (cau/workspaces.py view, M-J11) nên đường ĐỌC được mang header Project khác;
  // đường GHI vẫn chỉ Project đang dùng. Project lạ (ngoài kho giả) hay header workspace thì vẫn hỏng.
  const DA = ['pay', 'tool', 'classforme'], sai = (y) => y.ws !== null || y.ma >= 400 || (y.da !== null && (!DA.includes(y.da) || (y.m !== 'GET' && y.da !== 'pay')));
  kiem('SM-WC1', 'chưa có workspace (All projects): bảy màn nạp, không header workspace ở yêu cầu nào; header Project chỉ là Project đã khai, đường ghi chỉ Project đang dùng; không yêu cầu nào bị 4xx', t.yc.length > 7 && !t.yc.filter((y) => !y.p.startsWith('/ssh')).some(sai), t.yc.filter((y) => !y.p.startsWith('/ssh')).filter(sai).slice(0, 5));
});

// ── 1. Đọc gộp ──
KB.taoWs = buoc('AC-206', async () => {
  const r = await post('/workspace/luu', { ten: 'Pay and Tool', mau: 2, du_an: ['pay', 'tool'], cong_cu: ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'] }); await window.jigWsLai(); MOC_DOI = (await moc())[0]; const ok = await window.jigDoiWs(r.ma, { du_an: 'pay' });
  WS_MA = r.ma; await cho(() => window.jigWs().ma === r.ma && window.jigDuAn() === 'pay'); await ngu(1500); MOC_WS = (await moc())[0];
  kiem('AC-206', 'tạo và vào workspace Pay and Tool', !!ok && window.jigWs().ma === r.ma && window.jigDuAn() === 'pay', [r.loi, ok, window.jigWs(), window.jigDuAn()]);
});
KB.taoLo = buoc('AC-206', async () => {
  const v = {};
  for (const m of ['pay', 'tool']) {
    const k = await post('/ke-hoach', { env: 'UAT', repo: ['order-svc:v1.3.0-rc-1'] }, m), r = await post('/chay', { ma: k.ma, xac_nhan: 'UAT', ma_xn: MA_XN }, m);
    await cho(async () => { const x = await (await fetch('/viec/' + r.viec, { headers: { 'X-Jig-Project': m } })).json(); v[m] = x.trang_thai; return x.trang_thai === 'xong'; }, 20);
  }
  kiem('AC-206', 'kho giả: mỗi Project có một lô trigger đã xong', v.pay === 'xong' && v.tool === 'xong', v);
});
// Đọc gộp (Jenkins, Git, Argo), một Project lỗi nguồn, ghi tách (duyệt, merge, Sync, Trigger), Secrets hai Project: DOM 1.22 đã dựng lại theo Midnight,
// nay thử ở test node của màn (git_midnight FR-135, FR-136; cho_midnight; jenkins_midnight; argo_midnight) và phía cầu ở KHO=1 (e2e_gop_kho.py). D-57.

// ── 4. Header ở đường ghi của mọi trang ──
KB.moiTrang = buoc('AC-202', async () => {
  await window.jigDoiDa('pay'); await cho(() => window.jigDuAn() === 'pay'); await ngu(1500);
  // Waiting: /yeu-cau đã gỡ (FR-173), đường ghi MR là /cho/mr/dong; MR không có thì cầu trả loi (200), không gọi GitLab
  const VIEC = { jk: ['/ke-hoach', { env: 'UAT', repo: ['order-svc:v1.3.0-rc-1'], param: [] }], gt: ['/tag/ke-hoach', { phien_ban: '', dong: [{ repo: 'order-svc', ref: '' }] }], ar: ['/argo/sync/mo', { app: 'uat-order-svc' }], sm: ['/sm/so-env', { env_a: 'sit', env_b: 'uat' }], ap: ['/api/req/luu', { req: { ten: 'e2e', pp: 'GET', duong: '/x' } }], ct: ['/cho/mr/dong', { pid: 0, iid: 0 }], cd: ['/du-an/tim', { link: 'https://gitlab.invalid/aeh/x' }] };
  for (const [k, man_] of MAN) {
    await sangMan(man_); await xong(k); await ngu(900); const m = await moc(), [duong, than] = VIEC[k]; let loi = '';
    try { await trongTrang(k, 'typeof gui==="function"?gui(' + JSON.stringify(duong) + ',' + JSON.stringify(than) + '):fetch(' + JSON.stringify(duong) + ',{method:"POST",headers:{"Content-Type":"application/json"},body:' + JSON.stringify(JSON.stringify(than)) + '})'); } catch (e) { loi = String(e); }
    const g = (await tu(m)).yc.filter((y) => y.m === 'POST' && y.p === duong); kiem('AC-202', man_ + ': đường ghi của trang gửi Project pay và workspace của cửa sổ, cầu nhận (không 400)', !loi && g.length === 1 && g[0].da === 'pay' && g[0].ws === WS_MA && g[0].ma === 200, [loi, g]);
  }
});
KB.nhatKy = buoc('AC-202', async () => {
  const yc = (await nk()).yc, ghi = yc.filter((y) => y.m === 'POST'), sai = ghi.filter((y) => y.ma >= 400 && !(y.p === '/sm/day' && y.ma === 409)), sau = yc.slice(MOC_WS).filter((y) => y.m === 'POST' && y.gan);
  kiem('AC-202', 'cả lượt: ' + ghi.length + ' lệnh POST, không lệnh nào bị 400, 403 hay 409', sai.length === 0 && ghi.length >= 10, sai.slice(0, 5));
  kiem('AC-202', 'từ khi có workspace: ' + sau.length + ' lệnh ghi gắn Project, lệnh nào cũng có đủ hai header', sau.length >= 7 && sau.every((y) => y.da && y.ws === WS_MA), sau.filter((y) => !y.da || y.ws !== WS_MA).slice(0, 5));
  const thieu = yc.slice(MOC_WS).filter((y) => y.gan && !y.da && !LA_TRANG.test(y.p)); kiem('AC-202', 'đường đọc gắn Project cũng không yêu cầu nào thiếu header Project', thieu.length === 0, thieu.slice(0, 5));
});

// Phép đo thêm của lát C (trinh-duyet) chạy sau luồng tests/e2e_cai_dat.cjs (bản đổi cổng), lúc cầu thử và dịch vụ giả còn sống.
// In "OK  C:AC-n …" / "SAI C:AC-n …"; C/cd_cham.py gom theo UNIT. Chỉ token giả, HOME giả; không gọi Jenkins, GitLab, Argo, AWS thật.
const fs = require('fs'), path = require('path');
const { chromium } = require(require('os').homedir() + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const CAU = process.env.CAU_URL, GIA = process.env.GIA_URL, CDP = process.env.CDP_C, H = process.env.HOME_THU, MA = 'JigCode-1234';
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (u, ten, d, them) => console.log((d ? 'OK  ' : 'SAI ') + 'C:' + u + ' ' + ten + (d || them === undefined ? '' : ' | ' + String(them).slice(0, 500)));
const doi = async (f, han = 15000, b = 200) => { const t = Date.now(); for (;;) { let v; try { v = await f(); } catch { v = null; } if (v) return v; if (Date.now() - t > han) return null; await ngu(b); } };
const lay = async (u) => (await fetch(u)).json();
setTimeout(() => { console.log('SAI C:het-gio cd_them quá 900 s'); process.exit(0); }, 900000).unref();
(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:' + CDP);
  // Giả app Mac: cầu nối webkit.messageHandlers.argoDangNhap như main.swift, nhắn trạng thái lên /argo/app như app.
  const c = await b.newContext({ viewport: { width: 1180, height: 860 } });
  await c.addInitScript(() => { window.__ag = []; window.webkit = { messageHandlers: { argoDangNhap: { postMessage: (m) => { window.__ag.push(m); try { (window.top.__agApp || (() => {}))(m); } catch {} } } } }; });
  let p = await c.newPage(); const loi = []; p.on('pageerror', (e) => loi.push(String(e)));
  await p.goto(CAU + '/'); await ngu(1500);
  let jk = p.frameLocator('#jk-khung iframe'), cd = p.frameLocator('#cd-khung iframe');
  const gui = (d, t) => p.evaluate(async ([d, t]) => (await fetch(d, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(t) })).json(), [d, t]);
  const ghi = async () => lay(GIA + '/e2e/C/ghi'), bat = (k) => lay(GIA + '/e2e/C/bat/' + k);
  const goMa = async (sel) => { const o = jk.locator(sel); if (await o.isVisible()) await o.fill(MA); };

  // ── AC-86: máy mới sau cả luồng Fetch, Save, duyệt: không tạo ~/cfm-bmv, bản xuất tắt
  const tt0 = await lay(CAU + '/cai-dat/trang-thai');
  ok('AC-86', 'máy mới sau Fetch, Save, duyệt không có ~/cfm-bmv', !fs.existsSync(path.join(H, 'cfm-bmv')));
  ok('AC-86', 'bản xuất tắt mặc định, không có Project nào được chọn', tt0.xuat && tt0.xuat.bat === false && (tt0.xuat.du_an || []).length === 0, JSON.stringify(tt0.xuat));
  await p.locator('aside a[data-man=cai-dat]').click(); await ngu(800);
  ok('AC-86', 'máy không có màn DevOps thì Setup không hiện mục chia sẻ', await cd.locator('#c-xuat').isHidden());

  // ── AC-72: link lạ trong phản hồi không thành link bấm được; nguồn lỗi được nêu riêng, không coi là không có MR
  await lay(GIA + '/e2e/C/them-mr'); await bat('mr_la');
  await p.locator('aside a[data-man=jenkins]').click(); await ngu(600);
  await jk.locator('.nav [data-man=mr]').click(); await ngu(300); await jk.locator('#mr-moi').click();
  await doi(async () => /tool-x !20/.test(await jk.locator('#mr-ds').textContent()), 20000);
  const la = await jk.locator('#mr-ds').evaluate((t) => ({ js: [...t.querySelectorAll('a')].filter((a) => /^\s*javascript:/i.test(a.getAttribute('href') || '')).length, img: t.querySelectorAll('img').length, xss: !!window.__xss, chu: /<img src=x/.test(t.textContent), href: [...t.querySelectorAll('a')].map((a) => a.getAttribute('href')).filter((h) => !/^https?:\/\//.test(h || '')) }));
  ok('AC-72', 'web_url javascript: từ GitLab không thành link bấm được, tiêu đề có thẻ HTML hiện như chữ', la.js === 0 && la.img === 0 && !la.xss && la.chu, JSON.stringify(la));
  await bat('mr_la');
  await bat('gl_hong'); await jk.locator('#mr-moi').click(); await ngu(3000);
  const hong = await jk.locator('#mr-bao').textContent(), rong = await jk.locator('#mr-rong').isVisible();
  ok('AC-72', 'GitLab đọc lỗi thì nói không đọc được, không hiện màn không có MR', /Could not read/.test(hong) && !rong, JSON.stringify([hong.slice(0, 300), 'mr-rong hiện: ' + rong]));
  await bat('gl_hong'); await jk.locator('#mr-moi').click(); await ngu(2500);

  // ── AC-89: lệnh ghi (approve) hết giờ là Không rõ kết quả, không tự gửi lại, không traceback
  await bat('gl_cham');
  const truoc = (await ghi()).filter((x) => x[0] === 'POST' && /\/merge_requests\/20\/approve$/.test(x[1])).length;
  const nut = jk.locator('[data-mr="tool-x!20"]');
  if (await nut.count()) {
    await nut.click(); await goMa('#mr-xn-ma'); await jk.locator('#mr-xn-nut').click();
    const bao = await doi(async () => { const t = await jk.locator('#mr-bao').textContent(); return /unknown|did not answer|No answer|error|Nothing was approved|refused/i.test(t) ? t : null; }, 100000, 500);
    ok('AC-89', 'approve hết giờ báo Không rõ kết quả (có thể đã tới, kiểm trên GitLab), không báo như chưa làm', !!bao && /result is unknown/.test(bao) && /may have gone through/.test(bao), bao || await jk.locator('#mr-bao').textContent());
    const cuoi = bao || await jk.locator('#mr-bao').textContent();
    ok('AC-89', 'thông báo không có traceback hay chuỗi thô', !/Traceback|JIG_LOI|File "|urllib|socket/.test(cuoi), cuoi);
    const daToi = (await (await fetch(GIA + '/e2e/mr')).json()).some((x) => x.startsWith('tool-x !20'));
    console.log('     AC-89: GitLab giả đã nhận và thực hiện approve !20 sau 40 s: ' + daToi + ' · trang báo: ' + JSON.stringify(cuoi));
    await ngu(20000);
    const sau = (await ghi()).filter((x) => x[0] === 'POST' && /\/merge_requests\/20\/approve$/.test(x[1])).length;
    ok('AC-89', 'Jig không tự gửi lại lệnh ghi đã hết giờ (đúng một POST approve)', sau - truoc === 1, `${truoc} -> ${sau}`);
  } else ok('AC-89', 'có MR tool-x !20 để thử approve hết giờ', false, await jk.locator('#mr-ds').textContent());
  await bat('gl_cham');
  // token Jenkins hết hạn: thẻ chờ duyệt báo token, không báo build hết chờ
  await lay(GIA + '/e2e/jenkins-hong');
  await jk.locator('.nav [data-man=trang-thai]').click(); await ngu(300); await jk.locator('#bang-moi').click().catch(() => {});
  await doi(async () => (await jk.locator('#cho-loi').count()) && /token/i.test(await jk.locator('#cho-loi').textContent()), 25000);
  const tk = await jk.locator('#cho-loi').textContent().catch(() => '');
  ok('AC-89', 'Jenkins trả 401 thì báo token Jenkins hết hạn hay bị từ chối, không báo không còn build chờ', /Jenkins token is missing, expired or rejected/.test(tk) && !/no builds|not waiting/i.test(tk), tk);
  await lay(GIA + '/e2e/jenkins-lanh');

  // ── AC-73, AC-74: mọi lệnh ghi Jig gửi ra GitLab chỉ là approve (và merge do người bấm ở AC-110); không lệnh nào khác GET tới Argo
  const g = await ghi();
  const gl = g.filter((x) => x[1].startsWith('/api/v4/')), lach = gl.filter((x) => !((x[0] === 'POST' && /\/merge_requests\/\d+\/approve$/.test(x[1])) || (x[0] === 'PUT' && /\/merge_requests\/\d+\/merge$/.test(x[1]))));
  ok('AC-73', 'GitLab chỉ nhận POST …/approve (và PUT …/merge của nút Merge), không lệnh ghi nào khác', gl.length > 0 && lach.length === 0, JSON.stringify(lach.length ? lach : gl.slice(0, 3)));
  ok('AC-73', 'không có unapprove, xoá hay sửa MR trên GitLab', !gl.some((x) => /unapprove|DELETE/.test(x[0] + x[1])), JSON.stringify(gl.filter((x) => /unapprove|DELETE/.test(x[0] + x[1]))));
  const ag = g.filter((x) => x[1].startsWith('/api/v1/'));
  ok('AC-74', 'Jig không gửi lệnh nào khác GET tới Argo trong cả luồng', ag.length === 0, JSON.stringify(ag));
  // chưa đăng nhập Argo: tab Argo báo cần đăng nhập, không trống
  for (const f of fs.readdirSync(path.join(H, '.config/fa-cau'))) if (/^argo.*\.token$/.test(f)) fs.unlinkSync(path.join(H, '.config/fa-cau', f));
  await jk.locator('.nav [data-man=argo]').click(); await ngu(300); await jk.locator('#ar-moi').click().catch(() => {});
  await doi(async () => /Sign in to Argo/.test(await jk.locator('#ar-bao').textContent()), 15000);
  const ab = await jk.locator('#ar-bao').textContent();
  ok('AC-74', 'chưa đăng nhập Argo thì tab Argo báo Sign in to Argo, không bảng trống im lặng', /Sign in to Argo/.test(ab) && await jk.locator('#ar-dn').isVisible(), ab);

  // ── AC-107: gate nhận SUCCESS hoặc UNSTABLE của build SIT để duyệt lên UAT; FAILURE, ABORTED, build đang chạy thì chặn. Gate do skill thật chạy, Jenkins giả.
  await lay(GIA + '/e2e/cho-lai');
  await p.locator('aside a[data-man=jenkins]').click(); await ngu(500); await jk.locator('.nav [data-man=trang-thai]').click(); await ngu(500);
  const gate = async (kq) => { await lay(GIA + '/e2e/C/kq/' + kq); if (await jk.locator('#cho-moi').isVisible()) await jk.locator('#cho-moi').click(); else { await jk.locator('#bang-moi').click(); await jk.locator('#cho').waitFor({ state: 'visible', timeout: 30000 }).catch(() => {}); if (await jk.locator('#cho-moi').isVisible()) await jk.locator('#cho-moi').click(); } const h = jk.locator('#cho-ds tr', { hasText: 'api-one' });
    await doi(async () => (await h.count()) > 0 && (await jk.locator('#cho-moi').isEnabled()), 60000, 300); await ngu(800);
    return (await h.count()) ? { mo: await h.locator('[data-duyet=api-one]').isEnabled(), chu: (await h.first().textContent()).replace(/\s+/g, ' ') } : { mo: null, chu: await jk.locator('#cho').textContent().catch(() => '') }; };
  for (const [kq, qua] of [['UNSTABLE', true], ['SUCCESS', true], ['FAILURE', false], ['ABORTED', false], ['RUNNING', false]]) {
    const r = await gate(kq);
    ok('AC-107', `build SIT ${kq}: gate ${qua ? 'qua, Approve mở' : 'chặn, Approve khoá và nói Gate not passed'}`, qua ? r.mo === true && !/Gate not passed|could not run/.test(r.chu) : r.mo === false && /Gate not passed/.test(r.chu), JSON.stringify(r));
  }
  await lay(GIA + '/e2e/C/kq/');

  // ── AC-99: đọc trạng thái và stage một build qua skill (chỉ đọc): có Stage View kèm stage rác, không có Stage View, lỗi đọc
  const B99 = GIA + '/job/AEH/job/line/job/UAT/job/team/job/', bx = async (u) => lay(CAU + '/build?url=' + encodeURIComponent(u));
  const n0 = (await ghi()).length;
  const x1 = await bx(B99 + 'api-one/99/'), x2 = await bx(B99 + 'api-one/97/'), x3 = await bx(B99 + 'api-one/98/');
  ok('AC-99', 'có Stage View: đúng số, đang chạy, ước lượng, stage hợp lệ, stage rác bị bỏ', x1.so === 99 && x1.dang === true && x1.uoc === 7000 && JSON.stringify(x1.stage) === JSON.stringify([{ ten: 'Build', tt: 'SUCCESS', ms: 1200 }, { ten: 'Deploy', tt: 'PAUSED_PENDING_INPUT', ms: 0 }]), JSON.stringify(x1));
  ok('AC-99', 'Jenkins không có Stage View: stage rỗng, không lỗi', x2.so === 97 && Array.isArray(x2.stage) && x2.stage.length === 0 && !x2.loi, JSON.stringify(x2));
  ok('AC-99', 'đọc lỗi (401): trả kiểu lỗi và câu dễ đọc, không traceback', !!x3.loi && !!x3.kieu && !/Traceback|JIG_LOI|File "/.test(x3.loi), JSON.stringify(x3));
  ok('AC-99', 'đọc build không gửi lệnh ghi nào tới Jenkins', (await ghi()).length === n0, JSON.stringify((await ghi()).slice(n0)));

  // ── AC-92: lời gọi GitLab không tìm theo tên; đường project GitLab là id hoặc đường đầy đủ; job Jenkins của Team nằm đúng thư mục team
  const tat = await lay(GIA + '/e2e/C/moi');
  const gls = tat.filter((x) => x[1].startsWith('/api/v4/'));
  ok('AC-92', 'không lời gọi GitLab nào tìm project theo tên (search=)', gls.length > 0 && !gls.some((x) => /[?&]search=/.test(x[1])), JSON.stringify(gls.filter((x) => /search=/.test(x[1])).slice(0, 3)));
  const pj = gls.filter((x) => /^\/api\/v4\/projects\//.test(x[1])), pjSai = pj.filter((x) => !/^\/api\/v4\/projects\/(\d+|[^/?]*%2F[^/?]*)(\/|$|\?)/.test(x[1]));
  ok('AC-92', 'mọi lời gọi /projects/ của GitLab dùng id hoặc đường đầy đủ (nhóm%2Frepo), không tên ngắn', pj.length > 0 && pjSai.length === 0, JSON.stringify(pjSai.slice(0, 4)) + ' / ' + pj.length);
  const jkTeam = tat.filter((x) => /\/job\/AEH\/job\/line\/job\/(SIT|UAT)\/job\/[^/]+\/job\/(api-one|web-two)\//.test(x[1]));
  ok('AC-92', 'mọi lời gọi job api-one, web-two đi đúng thư mục team của Project', jkTeam.length > 0 && jkTeam.every((x) => /\/job\/(SIT|UAT)\/job\/team\/job\//.test(x[1])), JSON.stringify(jkTeam.filter((x) => !/\/job\/team\//.test(x[1])).slice(0, 3)) + ' / ' + jkTeam.length);

  // ── AC-70: lựa chọn repo còn sau khi mở lại (tải lại trang, đọc lại từ đĩa)
  const tt1 = await lay(CAU + '/cai-dat/trang-thai');
  const team = (tt1.du_an_ds || []).find((x) => x.ma === 'team');
  ok('AC-70', 'repo đã pick của Team còn sau khi mở lại (cầu đọc lại từ đĩa: Team còn 1 repo)', !!team && team.so_repo === 1, JSON.stringify(team).slice(0, 300));
  // ── AC-127: Sign in to Argo trong app luôn có phản hồi (app giả nhắn /argo/app như main.swift)
  await p.evaluate(() => { window.__agApp = async (m) => { if (m === 'mo') { const dang = (await (await fetch('/argo/trang-thai')).json()).dang; await fetch('/argo/app', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trang: 'dang', kieu: 'chrome', ...(dang ? { lai: true } : {}) }) }); } }; });
  await p.locator('aside a[data-man=cai-dat]').click(); await ngu(600);
  const t0 = Date.now(); await cd.locator('#n-argo').click();
  const cho = await doi(async () => (await cd.locator('#b-argo').textContent()) === 'waiting for sign-in' && (await cd.locator('#n-argo').textContent()) === 'Cancel', 4000, 100);
  const huong = await cd.locator('#m-argo').textContent();
  ok('AC-127', 'bấm Sign in: Setup hiện waiting for sign-in, nút thành Cancel, có câu hướng dẫn', !!cho && huong.trim().length > 10, `${Date.now() - t0} ms · ${await cd.locator('#b-argo').textContent()} · ${await cd.locator('#n-argo').textContent()} · ${huong}`);
  await p.locator('aside a[data-man=jenkins]').click(); await ngu(300); await jk.locator('.nav [data-man=argo]').click(); await ngu(2500);
  ok('AC-127', 'tab Argo cùng lúc hiện đang chờ, nút Cancel', /Cancel/.test(await jk.locator('#ag-nut').textContent()), await jk.locator('#ag-nut').textContent());
  // app nhắc lại mỗi 60 s: sau 65 s câu hướng dẫn vẫn còn
  const nhac = setInterval(() => { gui('/argo/app', { trang: 'dang', kieu: 'chrome' }).catch(() => {}); }, 30000);
  await p.locator('aside a[data-man=cai-dat]').click(); await ngu(65000);
  ok('AC-127', 'sau hơn 60 s đang chờ, câu hướng dẫn và Cancel vẫn còn', (await cd.locator('#m-argo').textContent()).trim() === huong.trim() && (await cd.locator('#n-argo').textContent()) === 'Cancel', await cd.locator('#m-argo').textContent());
  // bấm lại khi đang chờ (app báo lai): trang ghi Still waiting for sign-in.
  await gui('/argo/app', { trang: 'dang', kieu: 'chrome', lai: true });
  const lai = await doi(async () => /Still waiting for sign-in\./.test(await cd.locator('#m-argo').textContent()), 4000, 100);
  ok('AC-127', 'bấm lại khi đang chờ thì trang báo Still waiting for sign-in.', !!lai, await cd.locator('#m-argo').textContent());
  // Cancel: app nhận huy, cầu thôi chờ
  const ag0 = (await p.frames().find((f) => new URL(f.url()).pathname === '/cai-dat').evaluate(() => window.__ag.slice())).length;
  await cd.locator('#n-argo').click(); await ngu(1500);
  const agm = await p.frames().find((f) => new URL(f.url()).pathname === '/cai-dat').evaluate(() => window.__ag.slice());
  ok('AC-127', 'Cancel gửi huy cho app và cầu thôi chờ', agm.slice(ag0).includes('huy') && (await lay(CAU + '/argo/trang-thai')).dang === false, JSON.stringify(agm) + ' ' + JSON.stringify(await lay(CAU + '/argo/trang-thai')));
  clearInterval(nhac);
  // lỗi hiện ngay màu nguy hiểm; xong đổi trong 2 s
  await cd.locator('#n-argo').click(); await doi(async () => (await cd.locator('#n-argo').textContent()) === 'Cancel', 3000, 100);
  const t1 = Date.now(); await gui('/argo/app', { trang: 'loi', loi: 'Chrome could not open the sign-in page.' });
  const l = await doi(async () => { const m = cd.locator('#m-argo'); return /Chrome could not open/.test(await m.textContent()) && /nang/.test((await m.getAttribute('class')) || '') ? Date.now() - t1 : null; }, 4000, 100);
  ok('AC-127', 'lỗi của app hiện ngay trên trang màu nguy hiểm (≤ 2 s), nút về Sign in to Argo', l !== null && l <= 2000 && (await cd.locator('#n-argo').textContent()) === 'Sign in to Argo', `${l} ms · ${await cd.locator('#m-argo').getAttribute('class')} · ${await cd.locator('#m-argo').textContent()}`);
  await cd.locator('#n-argo').click(); await doi(async () => (await cd.locator('#n-argo').textContent()) === 'Cancel', 3000, 100);
  const t2 = Date.now(); await gui('/argo/app', { trang: 'xong' });
  const x = await doi(async () => ((await cd.locator('#n-argo').textContent()) === 'Sign in to Argo' && (await cd.locator('#b-argo').textContent()) !== 'waiting for sign-in') ? Date.now() - t2 : null, 4000, 100);
  ok('AC-127', 'app báo xong thì trang đổi trong ≤ 2 s', x !== null && x <= 2000, `${x} ms · ${await cd.locator('#b-argo').textContent()}`);
  // nhật ký: bước của app ghi ARGO-APP, chuỗi dạng token bị bỏ
  await gui('/argo/app', { trang: 'buoc', ten: 'khung-la', chi: 'argocd.token=eyJhbGciOiJub25lIn0.eyJleHAiOjk5OTk5OTk5OTl9.chukyC127 tại khung lạ' });
  const nk = (() => { try { return fs.readdirSync(path.join(H, 'Library/Logs')).map((f) => fs.readFileSync(path.join(H, 'Library/Logs', f), 'utf8')).join('\n'); } catch { return ''; } })();
  ok('AC-127', 'bước dừng của app để lại dòng ARGO-APP trong nhật ký cầu', /ARGO-APP khung-la/.test(nk), (nk.match(/.*ARGO.*/g) || []).slice(-3).join(' / '));
  ok('AC-127', 'nhật ký không có cookie hay token', !/eyJhbGciOiJub25lIn0|chukyC127/.test(nk), (nk.match(/.*eyJhbGci.*/) || [''])[0]);
  ok('AC-127', 'nhánh trình duyệt thường giữ /argo/dang-nhap và /argo/huy', (await gui('/argo/huy', {})).ok === true && 'loi' in (await gui('/argo/dang-nhap', { rieng: false })) === false);
  await gui('/argo/huy', {}); await ngu(1500);
  // app im quá 330 s thì cầu thôi chờ
  await gui('/argo/app', { trang: 'dang', kieu: 'cua-so' });
  ok('AC-127', 'app báo đang chờ cửa sổ riêng thì cầu đang chờ', (await lay(CAU + '/argo/trang-thai')).dang === true);
  await ngu(336000);
  const im = await lay(CAU + '/argo/trang-thai');
  let nutIm = await cd.locator('#n-argo').textContent().catch(() => null);
  if (nutIm === null) { console.log('     trang Chrome bị đóng trong lúc chờ 336 s: mở lại trang'); p = await (await b.newContext({ viewport: { width: 1180, height: 860 } })).newPage(); await p.goto(CAU + '/'); await ngu(1500); await p.locator('aside a[data-man=cai-dat]').click(); await ngu(1500); jk = p.frameLocator('#jk-khung iframe'); cd = p.frameLocator('#cd-khung iframe'); nutIm = await cd.locator('#n-argo').textContent(); }
  ok('AC-127', 'app im quá 330 s thì cầu thôi chờ, trang không chờ mãi', im.dang === false && nutIm === 'Sign in to Argo', JSON.stringify(im) + ' ' + nutIm);

  // ── AC-86: Mac có màn DevOps (thư mục web-client của factory-agent): bật cho đúng Project đã chọn, không value, tắt là gỡ tệp
  fs.mkdirSync(path.join(H, 'cfm-bmv/web-client'), { recursive: true });
  await p.reload(); await ngu(1500); await p.locator('aside a[data-man=cai-dat]').click(); await ngu(1200);
  const xv = await cd.locator('#c-xuat').isVisible();
  ok('AC-86', 'Mac có màn DevOps thì Setup hiện mục chia sẻ, đang tắt', xv && /off/.test(await cd.locator('#b-xuat').textContent()), await cd.locator('#b-xuat').textContent());
  if (xv) {
    const ds = await cd.locator('#xuat-ds input[type=checkbox]').evaluateAll((x) => x.map((c) => c.value + ':' + c.checked));
    ok('AC-86', 'chưa có Project nào được tick sẵn', ds.length >= 2 && ds.every((x) => x.endsWith(':false')), JSON.stringify(ds));
    await cd.locator('#xuat-ds input[value=team]').check(); await cd.locator('#n-xuat').click(); await ngu(2500);
    const f = path.join(H, 'cfm-bmv/web-client/devops/devops.json'), co = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    ok('AC-86', 'bật cho Team thì có tệp xuất và tệp không mang Project chưa chọn (ClassForMe)', !!co && !/classforme/i.test(co), co.slice(0, 300));
    ok('AC-86', 'tệp xuất không có value secret của e2e (GIA-SIT, GIA-UAT, CHUNG-GIA, token giả)', !!co && !/GIA-SIT|GIA-UAT|CHUNG-GIA|glpat-jig|11aabbcc|gia\.test/.test(co), (co.match(/.{0,40}(GIA-|glpat|11aabbcc).{0,40}/) || [''])[0]);
    await cd.locator('#n-xuat-tat').click(); await ngu(2000);
    ok('AC-86', 'tắt thì tệp cũ không còn trên trang (đã gỡ)', !fs.existsSync(f), fs.existsSync(f) ? 'còn ' + f : '');
  }
  fs.rmSync(path.join(H, 'cfm-bmv'), { recursive: true, force: true });

  ok('C', 'không có lỗi JS ở các bước thêm', loi.length === 0, loi.join(' / '));
  await c.close();
  process.exit(0);
})().catch((e) => { console.log('SAI C:ngat cd_them dừng giữa chừng: ' + String(e && e.message || e).slice(0, 400)); process.exit(0); });

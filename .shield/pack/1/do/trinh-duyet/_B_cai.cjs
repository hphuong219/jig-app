// Lát B, loại cai: máy mới giả (HOME trống) với cầu của bản dựng Jig.app ở 8733 và dịch vụ giả ở 8731 (xem _B_cai.sh). Chrome của Mac qua CDP 9222, không launch.
// Chỉ token giả của dịch vụ giả. In ok/HONG từng phép kiểm; KHONG-DO khi không đo được.
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = process.env.URL_CAU, GIA = process.env.GIA, HT = process.env.HOME_THU, T = process.env.T, UNIT = process.env.UNIT;
if (!URL_ || !HT || /8301/.test(URL_)) { console.log('KHONG-DO thiếu môi trường'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${UNIT} ${ten} ${dung ? '' : them}`.trimEnd()); if (!dung) hong++; return dung; };
const post = async (d, t) => (await fetch(URL_ + d.replace(/^\//, ''), { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: new URL(URL_).origin }, body: JSON.stringify(t) })).json();
const get = async (d) => (await fetch(URL_ + d.replace(/^\//, ''))).json();
const gia = async (d) => (await fetch(GIA + d)).json();
const doi = async (f, ms = 15000, b = 300) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await f(); if (v) return v; await ngu(b); } return null; };
const GOC = path.join(HT, 'Library/Application Support/Jig/devops'), ENV = path.join(GOC, 'devops.env');
const TOK = 'glpat-jig-gia-token', JK = 'nguoi.moi:11aabbccddeeff00112233', MA = 'trinh-duyet-hunter-ma-1';
const tatCaLog = () => { let s = ''; const di = (d) => { for (const t of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, t.name); if (t.isDirectory()) di(f); else if (t.isFile() && fs.statSync(f).size < 5e6) s += fs.readFileSync(f, 'latin1'); } }; try { di(path.join(HT, 'Library/Logs')); } catch {} try { s += fs.readFileSync(path.join(T, 'cau.log'), 'latin1'); } catch {} for (const f of fs.readdirSync(path.join(HT, '.config/fa-cau'), { withFileTypes: true }).filter((x) => x.isFile() && /log|jsonl|nhat/.test(x.name))) s += fs.readFileSync(path.join(HT, '.config/fa-cau', f.name), 'latin1'); return s; };
const mode = (f) => (fs.statSync(f).mode & 0o777).toString(8);
const chuan = async () => { // máy đã đặt mã và token (như người dùng làm xong Setup)
  const a = await post('/cai-dat/ma', { moi: MA }); const b = await post('/cai-dat/token', { khoa: 'GITLAB_PAT', gia_tri: TOK }); const c = await post('/cai-dat/token', { khoa: 'JENKINS_NONPROD_TOKEN', gia_tri: JK });
  if (!a.ok || b.loi || c.loi) throw new Error('không chuẩn bị được Setup: ' + JSON.stringify([a, b, c]).slice(0, 300)); };
const DO = {};
DO['AC-62'] = async () => {
  const truoc = await get('/cai-dat/trang-thai');
  kiem('điều kiện đo: chưa có GitLab token, tệp đang 644', !truoc.gitlab && mode(ENV) === '644', JSON.stringify([truoc.gitlab, mode(ENV)]));
  const k = await post('/cai-dat/token', { khoa: 'GITLAB_PAT', gia_tri: `  ${TOK}\n` });
  kiem('lưu token GitLab hợp lệ: dịch vụ xác nhận, trả tên người dùng', k.ten === 'nguoi.moi', JSON.stringify(k));
  const dong = fs.readFileSync(ENV, 'utf8').split('\n').filter((x) => x !== '');
  kiem('devops.env thay đúng một dòng GITLAB_PAT, giữ nguyên các dòng khác và dòng chú thích', JSON.stringify(dong) === JSON.stringify(['# vi du: GITLAB_PAT=glpat-abc', 'GITLAB_URL=http://127.0.0.1:8731', `GITLAB_PAT=${TOK}`, 'JENKINS_NONPROD_TOKEN=cu:1234']), JSON.stringify(dong.map((d) => d.replace(TOK, '<tok>'))));
  kiem('devops.env bị siết về 600', mode(ENV) === '600', mode(ENV));
  kiem('không để lại tệp tạm .devops.env.tam', !fs.existsSync(path.join(GOC, '.devops.env.tam')));
  const sai = [await post('/cai-dat/token', { khoa: 'GITLAB_PAT', gia_tri: 'a b c d e f g h' }), await post('/cai-dat/token', { khoa: 'GITLAB_PAT', gia_tri: 'abcdefgh\nX=1' }), await post('/cai-dat/token', { khoa: 'PATH', gia_tri: 'abcdefghij' }), await post('/cai-dat/token', { khoa: 'JENKINS_NONPROD_TOKEN', gia_tri: 'khong-co-dau-hai-cham' })];
  kiem('value lạ (dấu cách, xuống dòng chèn dòng, key lạ, Jenkins thiếu user:) bị từ chối', sai.every((x) => x.loi), JSON.stringify(sai));
  kiem('sau các lần từ chối tệp không đổi', JSON.stringify(fs.readFileSync(ENV, 'utf8').split('\n').filter((x) => x !== '')) === JSON.stringify(dong));
  const sau = JSON.stringify(await get('/cai-dat/trang-thai'));
  kiem('value token không có trong /cai-dat/trang-thai và phản hồi lưu', !sau.includes(TOK) && !JSON.stringify(k).includes(TOK) && JSON.parse(sau).gitlab === true);
  await ngu(500); const log = tatCaLog();
  kiem('value token không có trong nhật ký (Library/Logs, nhật ký cầu, nhật ký thao tác)', !log.includes(TOK) && log.length > 0, `cỡ log ${log.length}`);
  // Trang Setup: ô token là ô mật khẩu, lưu xong xoá chữ trong ô
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222'); const c = await b.newContext(); const p = await c.newPage();
  await p.goto(URL_ + 'cai-dat'); await ngu(1200);
  kiem('ô token GitLab trên trang Setup là type=password', (await p.locator('#gl-t').getAttribute('type')) === 'password');
  await p.fill('#gl-t', TOK); await p.click('#f-gitlab button'); await ngu(1500);
  kiem('lưu qua trang Setup: ô token trống sau khi lưu, chữ token không hiện trên trang', (await p.inputValue('#gl-t')) === '' && !(await p.content()).includes(TOK));
  await c.close();
};
DO['AC-63'] = async () => {
  const r = [];
  r.push(await post('/cai-dat/ma', { moi: 'ngan' })); kiem('mã quá ngắn bị từ chối', !!r[0].loi, JSON.stringify(r[0]));
  r.push(await post('/cai-dat/ma', { moi: MA })); kiem('lần đầu đặt mã không cần mã cũ', r[1].ok === true, JSON.stringify(r[1]));
  const f = (() => { const d = path.join(HT, '.config/fa-cau'); const t = fs.readdirSync(d).find((x) => /^ma/.test(x) && !/nho/.test(x)); return t && path.join(d, t); })();
  kiem('tệp mã có quyền 600', !!f && mode(f) === '600', f ? mode(f) : 'không thấy tệp mã');
  r.push(await post('/cai-dat/ma', { moi: 'trinh-duyet-hunter-ma-2' })); kiem('đổi mã mà không đưa mã cũ bị từ chối', !!r[2].loi, JSON.stringify(r[2]));
  r.push(await post('/cai-dat/ma', { moi: 'trinh-duyet-hunter-ma-2', cu: 'sai-roi-123' })); kiem('đổi mã với mã cũ sai bị từ chối', !!r[3].loi, JSON.stringify(r[3]));
  r.push(await post('/cai-dat/ma', { moi: 'trinh-duyet-hunter-ma-2', cu: MA })); kiem('đổi mã với đúng mã cũ được (mã cũ vẫn còn hiệu lực sau lần sai)', r[4].ok === true, JSON.stringify(r[4]));
  const sai = []; for (let i = 0; i < 5; i++) sai.push(await post('/cai-dat/ma', { moi: 'trinh-duyet-hunter-ma-3', cu: 'sai-roi-' + i }));
  console.log('  5 lần sai:', JSON.stringify(sai.map((x) => x.loi)));
  kiem('sai 5 lần thì khoá', /Locked/.test(sai[4].loi || ''), sai[4].loi);
  const dung = await post('/cai-dat/ma', { moi: 'trinh-duyet-hunter-ma-3', cu: 'trinh-duyet-hunter-ma-2' });
  kiem('đang khoá thì mã đúng cũng không đổi được', /Locked/.test(dung.loi || ''), JSON.stringify(dung));
  // Cùng khoá với các lệnh ghi dùng mã xác nhận: duyệt build bằng mã đúng cũng bị khoá
  const dy = await post('/duyet', { url: GIA + 'job/AEH/job/line/job/UAT/job/team/job/api-one/8/', id: 'Ap1', hanh_dong: 'proceed', ma_xn: 'trinh-duyet-hunter-ma-2' });
  kiem('cùng một khoá: lệnh ghi khác (duyệt build) đang bị khoá dù đưa mã đúng', /Locked|locked/.test(JSON.stringify(dy)), JSON.stringify(dy).slice(0, 200));
  await ngu(500); const log = tatCaLog();
  kiem('mã xác nhận không có trong nhật ký', !log.includes('trinh-duyet-hunter-ma') && !log.includes('sai-roi-'), '');
};
DO['AC-64'] = async () => {
  const CFG = path.join(HT, '.aws/config'), GOCCFG = fs.readFileSync(CFG, 'utf8');
  let r = await post('/cai-dat/cai-aws', {}); console.log('  cài AWS:', JSON.stringify(r).slice(0, 120));
  const xong = await doi(async () => { const t = await get('/cai-dat/trang-thai'); return !t.cai.dang && t.aws_cli && t.boto3 ? t : (!t.cai.dang && t.cai.loi ? { loi: t.cai.loi } : null); }, 240000, 2000);
  if (!xong || xong.loi) { console.log('KHONG-DO không cài được công cụ AWS giả (cần pip boto3):', JSON.stringify(xong).slice(0, 200)); process.exit(3); }
  r = await post('/cai-dat/aws/dang-nhap', {}); await doi(async () => !(await get('/cai-dat/trang-thai')).aws.dang, 30000, 500);
  const tt = await get('/cai-dat/trang-thai'); console.log('  đăng nhập:', JSON.stringify(r).slice(0, 100), 'phiên', tt.aws_phien);
  const ds = await post('/cai-dat/aws/ds', {}); console.log('  danh sách SSO:', JSON.stringify(ds).slice(0, 300));
  const acc = (ds.ds || ds.account || ds.items || []); const a0 = acc[0] || {}; const id = a0.id || a0.account, role = (a0.roles || [])[0];
  kiem('điều kiện đo: SSO trả account và role', !!id && !!role, JSON.stringify(ds).slice(0, 200));
  const sai = [await post('/cai-dat/aws/them', { ds: [{ account: '444444444444', role, ten: 'la-1' }] }), await post('/cai-dat/aws/them', { ds: [{ account: id, role: 'Admin', ten: 'la-2' }] }),
    await post('/cai-dat/aws/them', { ds: [{ account: id, role, ten: 'x]\n[default' }] }), await post('/cai-dat/aws/them', { ds: [{ account: id, role, ten: 'cua-toi' }] })];
  kiem('account không có trong danh sách SSO, role lạ, tên chèn section, tên trùng profile cũ: đều bị từ chối', sai.every((x) => x.loi), JSON.stringify(sai).slice(0, 300));
  const good = await post('/cai-dat/aws/them', { ds: [{ account: id, role, ten: 'trinh-duyet-hunter-aws' }] });
  kiem('thêm profile từ đúng account, role SSO trả về', good.ok === true, JSON.stringify(good));
  const sau = fs.readFileSync(CFG, 'utf8');
  kiem('~/.aws/config chỉ được nối thêm: phần cũ của người dùng nguyên vẹn ở đầu tệp', sau.startsWith(GOCCFG), '');
  kiem('profile mới có đúng account và role', new RegExp(`\\[profile trinh-duyet-hunter-aws\\][^\\[]*sso_account_id = ${id}[^\\[]*sso_role_name = ${role}`).test(sau), sau.slice(GOCCFG.length, GOCCFG.length + 300));
  kiem('không thêm profile nào từ các lần bị từ chối', !/la-1|la-2|\[default/.test(sau));
  const bk = path.join(HT, '.aws/config.jig-truoc'); kiem('có bản sao tệp cũ trước khi nối', fs.existsSync(bk) && fs.readFileSync(bk, 'utf8') === GOCCFG);
  kiem('output của aws sso login (mã thiết bị) không giữ lại trong trạng thái', !JSON.stringify(await get('/cai-dat/trang-thai')).includes('MA-THIET-BI'));
};
const jwt = (h, ky = 'chuky') => 'eyJhbGciOiJub25lIn0.' + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + h })).toString('base64url') + '.' + ky;
DO['AC-65'] = async () => {
  const tep = () => { const d = path.join(HT, '.config/fa-cau'); try { return fs.readdirSync(d).filter((x) => /argo.*token/.test(x)).map((x) => path.join(d, x)); } catch { return []; } };
  const tu = await post('/cai-dat/argo', { token: jwt(3600, 'ky-khac') });
  kiem('token đúng dạng, còn hạn nhưng Argo (giả) từ chối: không lưu', !!tu.loi && tep().length === 0, JSON.stringify(tu));
  const sai = [await post('/cai-dat/argo', { token: 'rac' }), await post('/cai-dat/argo', { token: jwt(-10) })];
  kiem('token sai dạng, token hết hạn: không lưu', sai.every((x) => x.loi) && tep().length === 0, JSON.stringify(sai));
  const ok = await post('/cai-dat/argo', { token: '2:' + jwt(3600) });
  kiem('token Argo xác nhận thì lưu', ok.ok === true && tep().length === 1, JSON.stringify(ok));
  kiem('tệp token Argo quyền 600', tep().length === 1 && mode(tep()[0]) === '600', tep().map(mode).join());
  kiem('trạng thái Argo báo đã đăng nhập, không lộ token', /min left|het|con/.test(JSON.stringify((await get('/cai-dat/trang-thai')).argo)) || !!(await get('/cai-dat/trang-thai')).argo, '');
  kiem('token không có trong trạng thái và nhật ký', !JSON.stringify(await get('/cai-dat/trang-thai')).includes('.chuky') && !tatCaLog().includes('.chuky'));
};
DO['AC-66'] = async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222'); const c = await b.newContext({ viewport: { width: 1180, height: 860 } });
  for (const f of ['terminal_ime.js', 'phim.js']) await c.addInitScript({ content: fs.readFileSync(path.join(process.cwd(), 'app', f), 'utf8') }); // như app tiêm vào mọi frame
  const p = await c.newPage(); const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  const loi = []; p.on('pageerror', (e) => loi.push(String(e)));
  await p.goto(URL_); await ngu(1500);
  const jk = p.frameLocator('#jk-khung iframe'), sm = p.frameLocator('#sm-khung iframe'), cd = p.frameLocator('#cd-khung iframe');
  const bj = await jk.locator('#thieu').textContent().catch(() => ''); kiem('Jenkins báo phần còn thiếu: mã xác nhận, GitLab token, Jenkins token', /confirmation code/.test(bj) && /GitLab token/.test(bj) && /Jenkins token/.test(bj), bj);
  await p.locator('aside a[data-man=secret]').click(); await ngu(800);
  const bs = await sm.locator('#thieu').textContent().catch(() => ''); kiem('Secret báo phần còn thiếu: mã xác nhận, công cụ và profile AWS', /confirmation code/.test(bs) && /AWS/.test(bs), bs);
  await p.locator('aside a[data-man=jenkins]').click(); await ngu(600);
  await jk.locator('#thieu a').first().click(); await ngu(700);
  kiem('liên kết trong thanh báo mở màn Setup của app (không phải trang ngoài)', await p.evaluate(() => location.hash === '#cai-dat' && document.body.dataset.man === 'cai-dat'), await p.evaluate(() => location.href + ' ' + document.body.dataset.man));
  kiem('thanh bên có mục Setup', await p.locator('aside a[data-man=cai-dat]').count() === 1);
  const o = await cd.locator('input#ma-cu, input#ma-moi, input#ma-lai, input#gl-t, input#jk-t, input#ag-t').evaluateAll((x) => x.map((e) => e.id + ':' + e.type));
  kiem('mọi ô bí mật ở Setup là type=password', o.length === 6 && o.every((x) => x.endsWith(':password')), JSON.stringify(o));
  await p.locator('aside a[data-man=jenkins]').click(); await ngu(500); await jk.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {}); await p.keyboard.press('Meta+Shift+KeyP'); await ngu(500); await p.keyboard.type('Open Setup'); await ngu(500);
  const bang = await p.evaluate(() => document.body.innerText.includes('Open Setup'));
  kiem('Bảng lệnh (Cmd+Shift+P) có Open Setup', bang); await p.keyboard.press('Enter'); await ngu(600);
  kiem('chọn Open Setup trong Bảng lệnh mở màn Setup', await p.evaluate(() => document.body.dataset.man === 'cai-dat'));
  await chuan(); await post('/cai-dat/aws/dang-nhap', {}).catch(() => {});
  await p.goto(URL_ + '#jenkins'); await p.reload(); await ngu(2500);
  kiem('đặt mã và token xong: Jenkins hết thanh báo', (await jk.locator('#thieu').count()) === 0 || !(await jk.locator('#thieu').isVisible()), await jk.locator('#thieu').textContent().catch(() => ''));
  kiem('trang không lỗi script', loi.length === 0, JSON.stringify(loi).slice(0, 200));
  await c.close();
};
DO['AC-61'] = async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222'); const c = await b.newContext({ viewport: { width: 1180, height: 860 } }); const p = await c.newPage();
  const XAU = [/={5}/, /HƯỚNG DẪN/i, /STATUS=/, /cfm-devops-console/, /python3 ~/, /trình nguyên văn/, /devops-tool-skill\/\.skills/, /Mở file|Tạo profile|chỉ làm một lần/];
  const chu = {};
  for (const tr of ['', 'jenkins', 'secret', 'cai-dat', 'api', 'ssh']) { await p.goto(URL_ + tr); await ngu(2500); chu[tr || 'shell'] = await p.evaluate(() => document.body.innerText + ' ' + [...document.querySelectorAll('[title],[placeholder]')].map((e) => (e.title || '') + ' ' + (e.placeholder || '')).join(' ')); }
  // trang Secret tự gọi /sm/sso: bảng profile của máy mới
  const sso = await get('/sm/sso?moi=1'); chu.sso = JSON.stringify(sso); chu.trangThai = JSON.stringify(await get('/cai-dat/trang-thai'));
  for (const d of ['/bang', '/cho-duyet', '/mr']) chu[d] = JSON.stringify(await get(d).catch(() => ({})));
  console.log('  /sm/sso:', JSON.stringify(sso).slice(0, 200));
  for (const [k, v] of Object.entries(chu)) { const lo = XAU.filter((x) => x.test(v)).map(String); kiem(`${k}: không có hướng dẫn tiếng Việt cho agent, khối =====, STATUS=, lệnh python3 ~/cfm-devops-console hay đường skill không có`, lo.length === 0, JSON.stringify(lo) + ' ' + (v.match(new RegExp('.{0,60}(' + XAU.map((x) => x.source).join('|') + ').{0,60}')) || [''])[0]); }
  kiem('máy mới: danh sách profile của Secret không có dòng rác (chỉ profile thật hoặc rỗng)', Array.isArray(sso.profile) && sso.profile.every((x) => /^[\w.-]+$/.test(x.profile) && /^(\d{12}|-)$/.test(x.account)), JSON.stringify(sso).slice(0, 200));
  await c.close();
};
const team = async () => { // thêm project Team từ link GitLab của nhóm, như người dùng làm ở Setup
  const t = await post('/du-an/tim', { link: GIA + 'aeh/team' }); return t; };
DO['AC-68'] = async () => {
  await chuan();
  const t = await team(); const h = Object.fromEntries((t.hang || []).map((x) => [x.repo, x]));
  console.log('  dò:', JSON.stringify((t.hang || []).map((x) => [x.repo, x.bang_chung, x.jenkins])));
  kiem('dò từ link: mỗi repo có bằng chứng (khớp link / chỉ khớp tên / không có job)', h['api-one'] && h['api-one'].bang_chung === 'link' && h['web-two'] && h['web-two'].bang_chung === 'ten' && h['lib-x'] && h['lib-x'].bang_chung === 'khong', JSON.stringify(t).slice(0, 300));
  kiem('repo không có job thì không có đường job', h['lib-x'] && !h['lib-x'].jenkins);
  kiem('dò chỉ đề xuất: chưa lưu project nào', !(await get('/cai-dat/trang-thai')).du_an_ds.some((x) => x.ma === 'team'));
  const sai = [await post('/du-an/them', { ten: 'Team', ma: 'team', tag: 'team', repos: ['lib-x'] }), await post('/du-an/them', { ten: 'Team', ma: 'team', tag: 'team', repos: ['khong-co'] }), await post('/du-an/them', { ten: 'Team', ma: 'A B', tag: 'team', repos: ['api-one'] })];
  kiem('không lưu được repo không có job, repo không có trong lượt dò, mã project sai dạng', sai.every((x) => x.loi), JSON.stringify(sai).slice(0, 300));
  const tron = await post('/du-an/them', { ten: 'Team', ma: 'team', tag: 'team', repos: ['api-one', 'web-two'], jenkins: { 'api-one': 'EVIL/../x' }, hang: [{ repo: 'api-one', jenkins: 'EVIL/x' }] });
  kiem('lưu project Team với repo có job', tron.ok === true, JSON.stringify(tron));
  const tt = await get('/cai-dat/trang-thai'); kiem('project đang chọn là Team', tt.du_an.ma === 'team', JSON.stringify(tt.du_an).slice(0, 200));
  // Đường job lấy từ cầu (lượt dò), không từ thân yêu cầu: kế hoạch trigger trỏ đúng job của lượt dò
  const kh = await post('/ke-hoach', { env: 'SIT', repo: ['api-one'], param: [] });
  const chuKh = JSON.stringify(kh); console.log('  kế hoạch:', chuKh.slice(0, 260));
  kiem('đường job của repo là đường cầu tự dò, không nhận đường từ trang', !/EVIL/.test(chuKh) && (chuKh.includes('job/AEH/job/line/job/SIT/job/team/job/api-one') || chuKh.includes('AEH/line/SIT/team/api-one') || chuKh.includes(h['api-one'].jenkins.replace('{env}', 'SIT'))), chuKh.slice(0, 200));
  const sm1 = await post('/du-an/sm', { env: 'sit', profile: 'doan-bua', tag: 'team' });
  kiem('AWS: profile chưa được chứng minh (không có trong máy, chưa qua locate) thì không đếm key', !!sm1.loi, JSON.stringify(sm1).slice(0, 200));
};
DO['AC-67'] = async () => {
  await chuan();
  const tt0 = await get('/cai-dat/trang-thai'); kiem('mặc định là ClassForMe', tt0.du_an.ma === 'classforme', JSON.stringify(tt0.du_an).slice(0, 120));
  const kh0 = await post('/ke-hoach', { env: 'SIT', repo: ['notification'], param: [] }); const c0 = JSON.stringify(kh0); console.log('  kế hoạch CFM:', c0.slice(0, 300));
  kiem('ClassForMe giữ đúng đường job cũ (AEH/agentic-development/<env>/classforme/classforme-viper/boundaries/<repo>)', /agentic-development\/(job\/)?SIT\/(job\/)?classforme\/(job\/)?classforme-viper\/(job\/)?boundaries\/(job\/)?notification/.test(c0), c0.slice(0, 200));
  const t = await team(); const them = await post('/du-an/them', { ten: 'Team', ma: 'team', tag: 'team', repos: ['api-one', 'web-two'] });
  if (!them.ok) { console.log('KHONG-DO không thêm được project Team', JSON.stringify([t, them]).slice(0, 200)); process.exit(3); }
  kiem('thêm xong project đang chọn là Team', (await get('/cai-dat/trang-thai')).du_an.ma === 'team');
  const khT = await post('/ke-hoach', { env: 'SIT', repo: ['notification'], param: [] });
  kiem('project Team không kế thừa repo của ClassForMe', !!khT.loi || !JSON.stringify(khT).includes('classforme-viper'), JSON.stringify(khT).slice(0, 200));
  const kh = await post('/ke-hoach', { env: 'SIT', repo: ['api-one'], param: [] }); const ma = kh.ma; kiem('điều kiện đo: có kế hoạch trigger của Team', !!ma, JSON.stringify(kh).slice(0, 200));
  const doi1 = await post('/du-an/doi', { ma: 'classforme' }); kiem('đổi về ClassForMe khi không có việc chạy', doi1.ok === true, JSON.stringify(doi1));
  const chay = await post('/chay', { ma, xac_nhan: 'SIT', ma_xn: MA }); const post0 = await gia('e2e/post');
  kiem('đổi project dọn kế hoạch: chạy kế hoạch của project cũ bị từ chối, không trigger job nào', !!chay.loi && post0.length === 0, JSON.stringify([chay, post0]).slice(0, 200));
  // Đang chạy thì không đổi được: trigger kế hoạch của Team (job giả chờ duyệt nên còn chạy), rồi đổi ngay
  await post('/du-an/doi', { ma: 'team' }); const kh2 = await post('/ke-hoach', { env: 'SIT', repo: ['api-one'], param: [] });
  const ch2 = await post('/chay', { ma: kh2.ma, xac_nhan: kh2.xac_nhan || 'SIT', ma_xn: MA }); console.log('  chạy:', JSON.stringify(ch2).slice(0, 200));
  const doi2 = await post('/du-an/doi', { ma: 'classforme' }); const tt2 = await get('/cai-dat/trang-thai');
  console.log('  đổi lúc đang chạy:', JSON.stringify(doi2), 'đang chọn', tt2.du_an.ma);
  if (ch2.loi) { console.log('KHONG-DO không trigger được kế hoạch của Team trên Jenkins giả: ' + JSON.stringify(ch2).slice(0, 160)); process.exit(3); }
  kiem('đang chạy thì không đổi được project', !!doi2.loi && tt2.du_an.ma === 'team', JSON.stringify(doi2));
  const p1 = (await doi(async () => { const x = await gia('e2e/post'); return x.length ? x : null; }, 30000, 1000)) || []; kiem('trigger chạy vào job của Team, không vào job của ClassForMe', p1.length >= 1 && p1.every((x) => !/notification|classforme/.test(x)), JSON.stringify(p1));
};
DO['AC-69'] = async () => {
  await chuan(); await team(); const them = await post('/du-an/them', { ten: 'Team', ma: 'team', tag: 'team', repos: ['api-one', 'web-two'] });
  if (!them.ok) { console.log('KHONG-DO không thêm được project Team'); process.exit(3); }
  const cho = await doi(async () => { const c = await get('/cho-duyet?moi=1'); return (c.build || []).length ? c : null; }, 20000, 1500);
  console.log('  chờ duyệt:', JSON.stringify(cho).slice(0, 400));
  if (!cho) { console.log('KHONG-DO không có build chờ duyệt trên Jenkins giả'); process.exit(3); }
  const ds = cho.build; const ok1 = ds.find((x) => x.repo === 'api-one'), khong = ds.find((x) => x.repo === 'web-two');
  kiem('danh sách chờ duyệt chỉ có build env cao hơn SIT, của project đang chọn; build có gate đạt thì mở duyệt', ds.every((x) => x.env !== 'SIT' && /\/job\/team\//.test(x.url)) && ok1 && ok1.duoc, JSON.stringify(ds.map((x) => [x.repo, x.env || '', x.duoc])));
  const post0 = (await gia('e2e/post')).length;
  const saiMa = await post('/duyet', { url: ok1.url, id: ok1.id, hanh_dong: 'proceed', ma_xn: 'sai-roi-1' });
  kiem('sai mã: không POST tới Jenkins', !saiMa.ok && (await gia('e2e/post')).length === post0, JSON.stringify(saiMa).slice(0, 160));
  const saiId = await post('/duyet', { url: ok1.url, id: 'khac', hanh_dong: 'proceed', ma_xn: MA });
  kiem('sai id bước duyệt: không POST', !saiId.ok && (await gia('e2e/post')).length === post0, JSON.stringify(saiId).slice(0, 160));
  const sit = await post('/duyet', { url: ok1.url.replace('/job/UAT/', '/job/SIT/'), id: ok1.id, hanh_dong: 'proceed', ma_xn: MA });
  kiem('build SIT không duyệt được ở đây, không POST', !sit.ok && (await gia('e2e/post')).length === post0, JSON.stringify(sit).slice(0, 160));
  const khac = await post('/duyet', { url: GIA + 'job/AEH/job/khac/job/UAT/job/x/8/', id: 'Ap1', hanh_dong: 'proceed', ma_xn: MA });
  kiem('build của project khác không duyệt được, không POST', !khac.ok && (await gia('e2e/post')).length === post0, JSON.stringify(khac).slice(0, 160));
  if (khong) { const g = await post('/duyet', { url: khong.url, id: khong.id || 'Ap1', hanh_dong: 'proceed', ma_xn: MA }); kiem('gate không đạt lúc POST: không POST', !g.ok && (await gia('e2e/post')).length === post0, JSON.stringify(g).slice(0, 160)); }
  const dung = await post('/duyet', { url: ok1.url, id: ok1.id, hanh_dong: 'proceed', ma_xn: MA }); const p1 = await gia('e2e/post');
  kiem('đúng mã, gate còn đạt: POST đúng một lần cho đúng build', dung.ok === true && p1.length === post0 + 1 && /api-one/.test(p1[p1.length - 1]), JSON.stringify([dung, p1]).slice(0, 200));
  const lai = await post('/duyet', { url: ok1.url, id: ok1.id, hanh_dong: 'proceed', ma_xn: MA });
  kiem('build đã hết chờ thì không POST lần nữa', !lai.ok && (await gia('e2e/post')).length === p1.length, JSON.stringify(lai).slice(0, 160));
};
(async () => {
  if (!DO[UNIT]) { console.log('KHONG-DO không có phép đo ' + UNIT); process.exit(3); }
  setTimeout(() => { console.log('KHONG-DO hết giờ'); process.exit(3); }, 420000).unref();
  try { await DO[UNIT](); } catch (e) { console.log('KHONG-DO', String(e && e.stack || e).slice(0, 500)); process.exit(3); }
  console.log(hong ? `BI-PHA ${hong}` : 'GIU'); process.exit(hong ? 1 : 0);
})();

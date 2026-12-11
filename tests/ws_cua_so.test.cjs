// FR-133, FR-134, FR-137 (AC-202, AC-204, AC-205, AC-208, phần Khung): header, địa chỉ khung, đổi Project, dấu running, báo Mac, cửa sổ phụ.
// Khung thử ở tests/ws_nap.cjs: chạy trọn script của shell.html, cầu giả theo hợp đồng mục 8.
const test = require('node:test');
const assert = require('node:assert');
const { mo, ngat, SHELL, CC, W1, W2, RONG, suKien } = require('./ws_nap.cjs');
const P1 = { 'jig-ws-dang': JSON.stringify(W1), 'jig-du-an': 'cfm' };
const A = W1.ma, B = W2.ma, U = (d, da, ws) => `${d}?du_an=${da}&ws=${ws}`, APP = ['cuaSoWs', 'baoMac'];
const VIEC = (du_an, ten, viec = 'Trigger') => ({ du_an, ten, viec });
const chinh = (o = {}) => mo({ ds: [W1, W2], dang: A, app: APP, ...o });
// cửa sổ phụ của cùng app với cửa sổ c: chung cầu, chung localStorage, riêng sessionStorage
const phu = (c, ws, o = {}) => mo({ chung: c, search: '?cua=phu&ws=' + ws, app: APP, ...o });
const muc = (t, chu) => t.muc().find((b) => b.textContent === chu);
const mac = (t) => t.S.app.filter((x) => x[0] === 'baoMac').map((x) => x[1]);
const gui = (t) => t.S.app.filter((x) => x[0] === 'cuaSoWs').map((x) => x[1]);

// ── Header và địa chỉ khung ──
test('SM-WC1 chưa có workspace: không header, không ?du_an, không hẹn giờ hỏi cầu; đổi Project nạp lại đúng địa chỉ cũ, không ghi kho', async () => {
  const t = await mo({ app: APP });
  assert.deepEqual(['ct', 'jk', 'gt', 'ar', 'sm', 'ap', 'cd', 'ssh'].map(t.url), ['/cho', '/jenkins', 'cho /git', 'cho /argo', 'cho /secret', 'cho /api', 'cho /cai-dat', '/ssh']);  // AC-509
  assert.ok(t.S.dau.every(([, h]) => !Object.keys(h).length)); assert.equal(t.chuaHen(15000) + t.chuaHen(5000), 0);
  assert.equal(await t.ctx.jigDoiDa('pay'), true); await ngat();
  assert.deepEqual(t.post('/du-an/doi'), [{ ma: 'pay' }]); assert.equal(t.cau.du_an, 'pay'); assert.equal(t.nap(), 'ct jk'); assert.equal(t.url('jk'), '/jenkins'); assert.equal(t.url('sm'), 'cho /secret');
  assert.deepEqual([Object.keys(t.phien), Object.keys(t.kho), t.ctx.jigDuAn()], [[], [], '']); assert.equal(t.chuaHen(15000) + t.chuaHen(5000), 0);
  t.$('#rail-tim').click(); await ngat(); assert.ok(!(await t.lenh('window')).includes('Open in new window'));
});
test('AC-202 mở app: lần đọc đầu không header (sự thật ở cầu), sau đó mọi yêu cầu mang Project và workspace; khung không bị nạp lại lần hai', async () => {
  const t = await chinh({ kho: { 'jig-ws-cuoi': JSON.stringify(W1) } });
  assert.deepEqual(t.dauCua('/workspace')[0], {}); assert.deepEqual(t.dauCua('/cai-dat/trang-thai')[0], { ws: A });
  assert.equal(t.nap(), ''); assert.equal(t.ctx.jigDuAn(), 'cfm'); assert.equal(t.phien['jig-du-an'], 'cfm');
  await t.ctx.fetch('/nhat-ky'); assert.deepEqual(t.dauCua('/nhat-ky'), [{ ws: A, da: 'cfm' }]);
  assert.equal(t.url('gt'), 'cho ' + U('/git', 'cfm', A), 'khung chưa nạp thì địa chỉ đã đúng');
});
test('AC-202 bọc fetch: nơi gọi đặt header thì giữ; All projects gửi ws rỗng; chỉ đường tương đối của cầu', async () => {
  const t = await chinh({ phien: { ...P1 } });
  await t.ctx.fetch('/build?url=x', { headers: { 'X-Jig-Project': 'pay' } }); assert.deepEqual(t.dauCua('/build?url=x'), [{ ws: A, da: 'pay' }]);
  for (const u of ['//evil.example/x', '/\\evil.example', 'https://evil.example/x', 'x']) { await t.ctx.fetch(u); assert.deepEqual(t.dauCua(u), [{}], u); }
  await t.ctx.jigDoiWs(''); await t.ctx.fetch('/log'); assert.deepEqual(t.dauCua('/log'), [{ ws: '', da: 'cfm' }]);
  const g = t.S.dau.length; await t.ctx.fetch('/ma/quen', { method: 'POST', body: '{"a":1}', headers: { 'Content-Type': 'application/json' } }); assert.equal(t.S.dau.length, g + 1); assert.deepEqual(t.S.goi.at(-1), ['/ma/quen', { a: 1 }]);
});
test('AC-202 tải lại cửa sổ: khung nạp thẳng địa chỉ của cửa sổ; /ssh không mang tham số; thiếu Project thì học xong không nạp lại', async () => {
  const t = await chinh({ phien: { ...P1 }, hash: '#git' });
  assert.deepEqual(['ct', 'jk', 'gt', 'ar', 'cd', 'ssh'].map(t.url), [U('/cho', 'cfm', A), U('/jenkins', 'cfm', A), U('/git', 'cfm', A), 'cho ' + U('/argo', 'cfm', A), 'cho ' + U('/cai-dat', 'cfm', A), '/ssh']); assert.equal(t.nap(), '');
  const s = await chinh({ phien: { 'jig-ws-dang': JSON.stringify(W1) } }); assert.equal(s.url('jk'), '/jenkins?ws=' + A); assert.equal(s.ctx.jigDuAn(), 'cfm'); assert.equal(s.nap(), '');
});
test('AC-205 đổi workspace: khung đã nạp sang địa chỉ mới, khung chưa nạp chỉ đổi data-src, SSH đứng yên; đổi về nơi không lệch thì không nạp', async () => {
  const t = await chinh({ phien: { ...P1 }, kho: { ['jig-ws-' + B]: '{"du_an":"tool"}' } });
  assert.equal(await t.ctx.jigDoiWs(B), true);
  assert.deepEqual(['ct', 'jk', 'gt', 'cd', 'ssh'].map(t.url), [U('/cho', 'tool', B), U('/jenkins', 'tool', B), 'cho ' + U('/git', 'tool', B), 'cho ' + U('/cai-dat', 'tool', B), '/ssh']);
  assert.equal(t.nap(), 'ct jk'); assert.equal(t.cau.du_an, 'tool'); assert.equal(t.phien['jig-du-an'], 'tool');
  const n = t.f('jk').nap; assert.equal(await t.ctx.jigDoiWs(B), true); assert.equal(await t.ctx.jigDoiDa('tool'), true); await t.ctx.jigWsLai(); await ngat(); assert.equal(t.f('jk').nap, n);
  t.$('aside a.muc[data-man=argo]').click(); t.ctx.apDungVai({ xong: true, an: [], cong_cu: CC }); await t.ctx.jigDoiWs(''); t.$('aside a.muc[data-man=argo]').click(); assert.equal(t.url('ar'), U('/argo', 'tool', ''));
});
test('AC-205 header của lần đổi workspace không mang workspace cũ (có thể vừa bị xoá)', async () => {
  const t = await chinh({ phien: { ...P1 } }); await t.ctx.jigDoiWs(B); assert.deepEqual(t.dauCua('/workspace/doi'), [{}]);
});
test('AC-205 trang khác cho khung nạp lại địa chỉ cũ, hay cầu trả trang của Project khác: Khung đưa về đúng, một lần, không lặp', async () => {
  const t = await chinh({ phien: { ...P1 } }); await t.ctx.jigDoiWs(B); t.f('jk').den = U('/jenkins', 'cfm', A); t.f('jk').nap = 0;
  t.taiXong('jk'); assert.equal(t.url('jk'), U('/jenkins', 'pay', B)); assert.equal(t.f('jk').nap, 1); t.taiXong('jk'); assert.equal(t.f('jk').nap, 1);
  t.f('jk').JIG_DU_AN = 'cfm'; t.taiXong('jk'); assert.equal(t.f('jk').nap, 2); t.taiXong('jk'); t.taiXong('jk'); assert.equal(t.f('jk').nap, 2, 'cầu vẫn trả sai thì thôi');
  t.f('jk').JIG_DU_AN = 'pay'; t.f('jk').JIG_WS = B; t.taiXong('jk'); t.f('jk').JIG_WS = A; t.taiXong('jk'); assert.equal(t.f('jk').nap, 3);
});
test('AC-205 jigNapLai: nạp lại đúng khung được nêu, kể cả địa chỉ không đổi; mặc định sáu trang, không Setup', async () => {
  const t = await chinh({ phien: { ...P1 } }); t.moKhung('sm', 'ap', 'cd'); t.ctx.jigNapLai(['jk', 'sm']); assert.equal(t.nap(), 'jk sm'); t.ctx.jigNapLai(); assert.deepEqual(['ct', 'jk', 'sm', 'ap', 'cd'].map((k) => t.f(k).nap), [1, 2, 2, 1, 0]);
});

test('AC-509 đổi Project khi Secrets chưa mở: data-src mang Project mới, mở Secrets nạp đúng một lần, đúng Project mới', async () => {
  const t = await chinh({ dang: B, du_an: 'pay', hash: '#jenkins', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'pay' } });
  assert.equal(t.url('sm'), 'cho ' + U('/secret', 'pay', B));
  assert.equal(await t.ctx.jigDoiDa('tool'), true); await ngat();
  assert.deepEqual([t.url('sm'), t.url('ap'), t.url('cd')], ['/secret', '/api', '/cai-dat'].map((d) => 'cho ' + U(d, 'tool', B)), 'khung chưa nạp chỉ đổi data-src');
  assert.equal(t.nap(), 'ct jk');
  t.$('aside a.muc[data-man=secret]').click(); await ngat();
  assert.equal(t.url('sm'), U('/secret', 'tool', B)); t.f('sm').JIG_DU_AN = 'tool'; t.f('sm').JIG_WS = B; t.taiXong('sm');
  assert.equal(t.f('sm').nap, 0, 'nạp đúng một lần: không reload, không replace sau load');
  assert.deepEqual(t.dauCua('/secret'), [], 'shell không tự hỏi Secrets');
});

// ── AC-510 (FR-274, FR-133): đổi Project, Workspace chỉ nạp lại màn đang hiện (màn đích), Waiting, Jenkins; khung ẩn khác trả về chưa nạp ──
const KS = ['ct', 'jk', 'gt', 'ar', 'sm', 'ap', 'cd', 'ssh'];
const chup = (t) => Object.fromEntries(KS.map((k) => [k, t.f(k).nap + t.f(k).mo]));  // nạp = reload, replace, hay gán src từ data-src
const napTu = (t, s) => KS.filter((k) => t.f(k).nap + t.f(k).mo > s[k]).join(' ');
const WA = { ...W2, ma: 'dddddddd', cong_cu: CC }, WC = { ...W1, ma: 'eeeeeeee', cong_cu: CC }, P2 = { 'jig-ws-dang': JSON.stringify(WA), 'jig-du-an': 'pay' };
const moHet = (t, ...ms) => ms.forEach((m) => { t.$('aside a.muc[data-man=' + m + ']').click(); assert.equal(t.man(), m); });
test('AC-510 đứng ở Secrets (đã mở Git, API, Setup) đổi Project: nạp lại đúng ct jk sm; gt ap cd về data-src mang Project mới; mở API nạp một lần với Project mới', async () => {
  const t = await chinh({ ds: [WA, WC], dang: WA.ma, du_an: 'pay', hash: '#jenkins', phien: { ...P2 } }), B = WA.ma;
  moHet(t, 'git', 'api', 'cai-dat', 'secret'); assert.equal(['gt', 'ap', 'cd', 'sm'].map(t.url).join(' '), ['/git', '/api', '/cai-dat', '/secret'].map((d) => U(d, 'pay', B)).join(' ')); const s = chup(t);
  assert.equal(await t.ctx.jigDoiDa('tool'), true); await ngat();
  assert.equal(napTu(t, s), 'ct jk sm'); assert.equal(t.url('sm'), U('/secret', 'tool', B));
  assert.deepEqual(['gt', 'ap', 'cd'].map(t.url), ['/git', '/api', '/cai-dat'].map((d) => 'cho ' + U(d, 'tool', B)), 'khung ẩn không còn tài liệu của pay');
  assert.equal(t.url('ar'), 'cho ' + U('/argo', 'tool', B), 'Argo chưa mở: chỉ đổi data-src');
  assert.deepEqual(['gt', 'ap', 'cd'].map((k) => t.f(k).location.pathname), ['about:blank', 'about:blank', 'about:blank'], 'tài liệu cũ bị gỡ thật: không còn trang nào gửi được X-Jig-Project: pay');
  const s2 = chup(t); t.$('aside a.muc[data-man=api]').click(); await ngat();
  assert.equal(napTu(t, s2), 'ap'); assert.equal(t.f('ap').mo - s.ap, 1); assert.equal(t.url('ap'), U('/api', 'tool', B), 'mở API: Project mới');
  t.f('ap').JIG_DU_AN = 'tool'; t.f('ap').JIG_WS = B; t.taiXong('ap'); assert.equal(napTu(t, s2), 'ap'); assert.equal(t.f('ap').nap, 0, 'nạp xong không replace lần hai');
  t.taiXong('gt'); assert.equal(t.url('gt'), 'cho ' + U('/git', 'tool', B), 'load của about:blank không nạp lại Git');
});
test('AC-510 chưa có workspace, đổi Project rồi mở API: không còn tài liệu cũ, data-src mang địa chỉ mới', async () => {
  const t = await mo({ app: APP, hash: '#jenkins' }); t.$('aside a.muc[data-man=api]').click(); t.$('aside a.muc[data-man=jenkins]').click(); assert.equal(t.url('ap'), '/api');
  const s = chup(t); assert.equal(await t.ctx.jigDoiDa('pay'), true); await ngat();
  assert.equal(napTu(t, s), 'ct jk', 'chưa có workspace: lech() không thấy đổi Project, Waiting, Jenkins vẫn nạp (buoc)');
  assert.equal(t.url('ap'), 'cho /api', 'API ẩn bỏ tài liệu của cfm'); assert.equal(t.f('ap').location.pathname, 'about:blank');
  t.$('aside a.muc[data-man=api]').click(); assert.equal(napTu(t, s), 'ct jk ap'); assert.equal(t.f('ap').mo, 2); assert.equal(t.url('ap'), '/api');
});
test('AC-510 đổi Workspace từ Secrets sang màn nhớ Git: ≤ 3 khung nạp, Git nạp đúng một lần', async () => {
  const t = await chinh({ ds: [WA, WC], dang: WA.ma, du_an: 'pay', hash: '#jenkins', phien: { ...P2 }, kho: { ['jig-ws-' + WC.ma]: '{"cong_cu":"git"}' } }), A = WC.ma;
  moHet(t, 'git', 'api', 'secret'); assert.ok(!t.url('gt').startsWith('cho ')); const s = chup(t);
  assert.equal(await t.ctx.jigDoiWs(A), true); await ngat();
  assert.equal(t.man(), 'git'); assert.equal(napTu(t, s), 'ct jk gt'); assert.equal(t.f('gt').nap + t.f('gt').mo - s.gt, 1, 'Git nạp một lần, không trả về rồi nạp lại');
  assert.equal(t.url('gt'), U('/git', 'cfm', A)); assert.deepEqual(['sm', 'ap'].map(t.url), ['/secret', '/api'].map((d) => 'cho ' + U(d, 'cfm', A)));
});
test('AC-510 khung ẩn có việc dở (doi khác rỗng) được giữ và báo như nay; khung ẩn không việc dở trả về', async () => {
  const t = await chinh({ dang: B, du_an: 'tool', hash: '#jenkins', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'tool' } });
  for (const m of ['api', 'secret', 'jenkins']) t.$('aside a.muc[data-man=' + m + ']').click();
  t.f('sm').doi = 'a secret draft'; const s = chup(t);
  t.cau.ds[1].du_an = ['pay']; await t.chayHen(15000);  // Project đang dùng bị bỏ ra ở nơi khác: capKhung
  assert.deepEqual(t.bao(), ['Tooling is no longer in Pay and Tools. This window is now on Pay Core.', 'Your unsaved work is kept on screen. It belongs to the workspace or project you were in and cannot be sent from here.']);
  assert.equal(t.url('sm'), U('/secret', 'tool', B), 'Secrets có việc dở: giữ tài liệu cũ'); assert.equal(t.f('sm').doi, 'a secret draft');
  assert.equal(t.url('ap'), 'cho ' + U('/api', 'pay', B), 'API không việc dở: trả về'); assert.equal(napTu(t, s), 'ct jk');
  t.$('aside a.muc[data-man=secret]').click(); assert.equal(t.url('sm'), U('/secret', 'tool', B), 'mở lại vẫn giữ'); t.f('sm').doi = null; t.$('aside a.muc[data-man=jenkins]').click(); t.$('aside a.muc[data-man=secret]').click(); assert.equal(t.url('sm'), U('/secret', 'pay', B), 'hết dở thì theo lúc mở');
});
test('AC-510 hai lần đổi Project: SSH nạp 0 lần', async () => {
  for (const o of [{ app: APP, hash: '#secret' }, { ds: [WA, WC], dang: WA.ma, du_an: 'pay', hash: '#secret', phien: { ...P2 } }]) {
    const t = o.dang ? await chinh(o) : await mo(o), s = chup(t), ssh = t.url('ssh');
    assert.equal(await t.ctx.jigDoiDa('tool'), true); await ngat(); assert.equal(await t.ctx.jigDoiDa(o.dang ? 'pay' : 'cfm'), true); await ngat();
    assert.equal(t.f('ssh').nap + t.f('ssh').mo, s.ssh); assert.equal(t.url('ssh'), ssh);
    assert.ok(!napTu(t, s).split(' ').some((k) => !['ct', 'jk', 'sm'].includes(k)), napTu(t, s));
  }
});

// ── Đổi Project ──
test('AC-205 jigDoiDa ở cửa sổ chính: POST, nhớ du_an của workspace, bỏ env PROD, khung sang địa chỉ mới, không đổi màn', async () => {
  const t = await chinh({ dang: B, du_an: 'pay', hash: '#secret', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'pay' }, kho: { ['jig-ws-' + B]: '{"env":"prod","man":{"a":"b"}}' } });
  assert.equal(await t.ctx.jigDoiDa('tool'), true); assert.deepEqual(t.post('/du-an/doi'), [{ ma: 'tool' }]); assert.deepEqual(t.nho(B), { man: { a: 'b' }, du_an: 'tool' });
  assert.equal(t.url('sm'), U('/secret', 'tool', B)); assert.equal(t.nap(), 'ct jk sm'); assert.equal(t.url('ap'), 'cho ' + U('/api', 'tool', B)); assert.equal(t.man(), 'secret'); assert.equal(t.phien['jig-du-an'], 'tool'); assert.deepEqual(t.S.hoi, []);
});
test('AC-205 jigDoiDa bị từ chối: ngoài workspace, cầu báo lỗi, mất mạng, người dùng Cancel: nguyên trạng và có lý do', async () => {
  let tra = true; const t = await chinh({ dang: B, du_an: 'pay', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'pay' }, confirm: () => tra }); t.moKhung('ap'); const phien = { ...t.phien }, kho = { ...t.kho };
  const nguyen = () => assert.deepEqual([t.phien, t.kho, t.nap(), t.ctx.jigDuAn(), t.cau.du_an], [phien, kho, '', 'pay', 'pay']);
  assert.equal(await t.ctx.jigDoiDa('cfm'), false); assert.match(t.bao().at(-1), /^This project is not in the workspace you are using\. Switch workspace first\. You are still in Pay Core\.$/); assert.deepEqual(t.post('/du-an/doi'), []); nguyen();
  t.cau.job = true; assert.equal(await t.ctx.jigDoiDa('tool'), false); assert.equal(t.bao().at(-1), 'Busy. You are still in Pay Core.'); nguyen(); t.cau.job = false;
  t.S.hong['/du-an/doi'] = 'mat'; assert.equal(await t.ctx.jigDoiDa('tool'), false); assert.equal(t.bao().at(-1), 'Jig cannot be reached. You are still in Pay Core.'); nguyen(); t.S.hong = {};
  t.f('ap').doi = 'a request in API'; tra = false; assert.equal(await t.ctx.jigDoiDa('tool'), false); assert.deepEqual(t.S.hoi, ['Switching project discards unsaved or running work: a request in API. Switch anyway?']); nguyen();
  assert.equal(await t.ctx.jigDoiDa(''), false); assert.equal(await t.ctx.jigDoiDa('pay'), true); nguyen();
});
test('AC-205 jigDoiDa: cầu đã đổi mà mất câu trả lời thì hỏi lại; bấm hai lần một lời gọi; đang đổi workspace thì từ chối', async () => {
  const o = { dang: B, du_an: 'pay', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'pay' } };
  const m = await chinh(o); m.S.hong['/du-an/doi'] = 'mat-dap'; assert.equal(await m.ctx.jigDoiDa('tool'), true); assert.equal(m.ctx.jigDuAn(), 'tool');
  let tha; const t = await chinh({ ...o, phien: { ...o.phien, 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'pay' }, cho_dap: { '/du-an/doi': () => new Promise((r) => { tha = r; }) } });
  const a = t.ctx.jigDoiDa('tool'), b = t.ctx.jigDoiDa('tool'), c = t.ctx.jigDoiWs(A); await ngat(); assert.equal(await c, false); assert.equal(t.bao().at(-1), 'Still switching project. Try again in a moment.');
  tha(); assert.deepEqual(await Promise.all([a, b]), [true, true]); assert.equal(t.post('/du-an/doi').length, 1);
});
test('AC-205 Bảng lệnh Switch project to … đi đường jigDoiDa, kể cả khi màn đang xem không có trang Jenkins', async () => {
  const t = await chinh({ dang: B, du_an: 'pay', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'pay' } }); await t.chayLenh('Switch project to Tooling');
  assert.equal(t.ctx.jigDuAn(), 'tool'); assert.equal(t.url('jk'), U('/jenkins', 'tool', B)); t.$('#bang').hidden = true; assert.deepEqual((await t.lenh('switch project')).filter((x) => /project to/.test(x)), ['Switch project to Pay Core']);
});
test('SM-WC1 Bảng lệnh Switch project to …: đi qua trang đang xem để lỗi hiện trong trang như 1.17; màn không có hàm đó thì Khung tự đổi', async () => {
  const t = await mo({ app: APP, hash: '#jenkins' }), g = []; t.f('jk').jigDoiDuAn = (m) => g.push(m); await t.chayLenh('Switch project to Pay Core'); assert.deepEqual([g, t.post('/du-an/doi')], [['pay'], []]);
  t.$('aside a.muc[data-man=cai-dat]').click(); t.$('#bang').hidden = true; await t.chayLenh('Switch project to Pay Core'); assert.deepEqual([g, t.post('/du-an/doi')], [['pay'], [{ ma: 'pay' }]], 'trang Jenkins đang khuất không được gọi: lỗi của nó không ai thấy');
});
test('AC-205 workspace sửa ở nơi khác, Project đang dùng bị bỏ ra: cửa sổ sang Project đầu còn lại, có câu báo; khung có việc dở giữ nguyên, hết dở thì theo lúc mở', async () => {
  const t = await chinh({ dang: B, du_an: 'tool', hash: '#secret', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'tool' } }); t.f('jk').doi = 'a plan in Jenkins';
  t.cau.ds[1].du_an = ['pay']; await t.chayHen(15000);
  assert.equal(t.ctx.jigDuAn(), 'pay'); assert.deepEqual(t.bao(), ['Tooling is no longer in Pay and Tools. This window is now on Pay Core.', 'Your unsaved work is kept on screen. It belongs to the workspace or project you were in and cannot be sent from here.']);
  assert.equal(t.url('sm'), U('/secret', 'pay', B)); assert.equal(t.url('jk'), U('/jenkins', 'tool', B)); assert.equal(t.f('cd').nap, 0, 'Setup có thể là nơi vừa sửa');
  await t.chayHen(15000); assert.equal(t.bao().length, 2, 'báo một lần, không lặp mỗi nhịp');
  t.$('aside a.muc[data-man=jenkins]').click(); assert.equal(t.url('jk'), U('/jenkins', 'tool', B)); t.f('jk').doi = null; t.$('aside a.muc[data-man=cai-dat]').click(); assert.equal(t.url('cd'), U('/cai-dat', 'pay', B));
  t.f('jk').goi.length = 0; t.$('aside a.muc[data-man=jenkins]').click(); assert.equal(t.url('jk'), U('/jenkins', 'pay', B)); assert.deepEqual(t.f('jk').goi, [], 'tài liệu sắp mất không bị gọi vào');
});

// ── Dấu running, báo Mac ──
test('AC-204 dấu running: ở ô và mục menu chứa Project đó, đọc được bằng trình đọc màn hình, tự tắt khi hết việc, focus và mục menu đứng yên', async () => {
  const t = await chinh(), b = t.$('#rail-ws'); assert.ok(!b.querySelector('.ws-chay')); t.cau.chay = [VIEC('pay', 'Pay Core')]; await t.chayHen(15000);
  assert.ok(b.querySelector('.ws-chay')); assert.equal(b.querySelector('.ws-chay').getAttribute('aria-hidden'), 'true'); assert.equal(b.getAttribute('aria-label'), 'Workspace CFM, running: Trigger in Pay Core'); assert.equal(b.dataset.tip, 'CFM — switch workspace · running: Trigger in Pay Core', 'FR-168: chú thích data-tip như prototype, kèm việc đang chạy');
  await t.moMenu(); const chay = () => t.muc().slice(0, 3).map((x) => x.querySelector('.ws-dang').textContent); assert.deepEqual(chay(), ['running', '', 'running']);
  assert.match(t.muc()[2].getAttribute('aria-label'), /^Pay and Tools, Pay Core, Tooling, running: Trigger in Pay Core, 1 waiting$/); t.phim('ArrowDown'); const f = t.doc.activeElement;
  assert.equal(t.chuaHen(5000), 1, 'đang có việc thì hỏi dày hơn'); t.cau.chay = []; await t.chayHen(5000);
  assert.ok(!b.querySelector('.ws-chay')); assert.deepEqual(chay(), ['', '', '']); assert.equal(b.getAttribute('aria-label'), 'Workspace CFM'); assert.ok(t.doc.activeElement === f && t.muc()[2] === f); const o = b.querySelector('.j-ws'); await t.chayHen(15000); assert.ok(b.querySelector('.j-ws') === o, 'không đổi thì ô không bị vẽ lại giữa cú bấm'); assert.deepEqual([t.chuaHen(5000), t.chuaHen(15000)], [0, 1]); assert.deepEqual(mac(t), []);
});
test('AC-204 job ở Project vừa rời xong: báo Mac một lần kèm tên Project, không chuyển màn; quay lại trước đó thì trang của Project tự theo', async () => {
  const t = await chinh({ phien: { ...P1 }, hash: '#git' }); t.cau.chay = [VIEC('cfm', 'ClassForMe'), VIEC('tool', 'Tooling', 'Tags')]; await t.chayHen(15000); assert.equal(await t.ctx.jigDoiWs(B), true); await ngat();
  await t.chayHen(5000); assert.deepEqual(mac(t), []); const man = t.man();
  t.cau.chay = []; await t.chayHen(5000); assert.deepEqual(mac(t), [{ t: 'ClassForMe: Trigger finished', b: 'Switch to ClassForMe to see the result.' }], 'việc của Project khác mà cửa sổ này không rời thì không báo');
  await t.chayHen(15000); assert.equal(mac(t).length, 1); assert.equal(t.man(), man); assert.equal(t.ctx.jigWs().ma, B);
  const s = await chinh({ phien: { ...P1 } }); s.cau.chay = [VIEC('cfm', 'ClassForMe')]; await s.ctx.jigDoiWs(B); await ngat(); await s.ctx.jigDoiWs(A); await ngat(); s.cau.chay = []; await s.chayHen(5000); assert.deepEqual(mac(s), []);
});
test('AC-204 chưa có workspace: job chạy mà đổi Project thì vẫn báo Mac khi xong, rồi thôi hỏi cầu', async () => {
  const t = await mo({ app: APP }); t.cau.chay = [VIEC('cfm', 'ClassForMe')]; await t.ctx.jigDoiDa('pay'); await ngat(); assert.equal(t.chuaHen(5000), 1);
  t.cau.chay = []; await t.chayHen(5000); assert.deepEqual(mac(t).map((x) => x.t), ['ClassForMe: Trigger finished']); await ngat(); assert.equal(t.chuaHen(5000) + t.chuaHen(15000), 0); assert.ok(!t.$('#rail-ws'));
});
test('AC-204 build đang theo của Project vừa rời: hỏi bằng header Project đó, xong báo kèm tên Project và stage hỏng; tắt báo thì im', async () => {
  const t = await chinh({ phien: { ...P1 } }); t.f('jk').jigBuildDo = () => ['https://j/1/']; t.cau.build = { 'https://j/1/': { url: 'https://j/1/', dang: true } }; await t.ctx.jigDoiWs(B); await ngat(); t.f('jk').jigBuildDo = () => [];
  await t.chayHen(8000); assert.deepEqual(t.dauCua('/build?url=https%3A%2F%2Fj%2F1%2F'), [{ ws: B, da: 'cfm' }]); assert.deepEqual(mac(t), []);
  t.cau.build['https://j/1/'] = { url: 'https://j/1/', dang: false, kq: 'FAILURE', repo: 'order', so: 7, env: 'UAT', vi_sao: { stage: 'Deploy' } }; await t.chayHen(8000);
  assert.deepEqual(mac(t), [{ t: 'ClassForMe: order #7 on UAT: FAILURE', b: 'Failed at stage Deploy. Open Jig to see why.' }]); assert.equal(t.chuaHen(8000), 0);
  const s = await chinh({ phien: { ...P1 }, kho: { 'tb-bao': '0' } }); s.f('jk').jigBuildDo = () => ['u']; s.cau.build = { u: { dang: false, kq: 'SUCCESS' } }; await s.ctx.jigDoiWs(B); await s.chayHen(8000); assert.deepEqual(mac(s), []);
});

// ── Cửa sổ phụ ──
test('AC-208 cửa sổ phụ: không nạp /ssh, khung chỉ nạp khi đã biết workspace và Project, không đụng mặc định của app, tên và địa chỉ theo workspace', async () => {
  const c = await chinh({ phien: { ...P1 }, kho: { 'jig-ws-cuoi': JSON.stringify(W1) } }), cuoi = c.kho['jig-ws-cuoi'];
  let tha; const p = await phu(c, B, { hash: '#secret', cho_dap: { '/workspace': () => new Promise((r) => { tha = r; }) } });
  assert.ok(['ct', 'jk', 'sm', 'cd'].every((k) => p.url(k).startsWith('cho '))); assert.equal(p.url('ssh'), 'blank'); assert.ok(!p.$('#ssh-khung iframe').hasAttribute('data-src')); tha(); await ngat();
  assert.deepEqual(['ct', 'sm', 'jk', 'cd'].map(p.url), [U('/cho', 'pay', B), U('/secret', 'pay', B), 'cho ' + U('/jenkins', 'pay', B), 'cho ' + U('/cai-dat', 'pay', B)]);
  assert.deepEqual(p.S.dau.filter((x) => x[0] === '/workspace')[0][1], { ws: B }); assert.equal(p.doc.title, 'Jig · Pay and Tools'); assert.equal(p.ctx.jigCuaPhu, true); assert.equal(p.dang().ma, B); assert.equal(p.phien['jig-du-an'], 'pay');
  assert.deepEqual([p.post('/workspace/doi'), p.post('/du-an/doi'), p.kho['jig-ws-cuoi'], c.cau.dang, c.cau.du_an], [[], [], cuoi, A, 'cfm']); assert.ok(!('jig-ws-' + B in p.kho)); assert.ok(p.$('#rail-ws')); assert.ok(p.S.goi.every(([u]) => !u.startsWith('/ssh')));
  assert.equal(c.ctx.jigWs().ma, A); assert.equal(c.nap(), '');
});
test('AC-208 cửa sổ phụ đổi workspace, đổi Project: không POST, chỉ kho của nó; địa chỉ và tên cửa sổ theo; hỏi việc dở; tải lại thì ở nguyên', async () => {
  const c = await chinh({ phien: { ...P1 } }), kho = { ...c.kho }; let tra = false; const p = await phu(c, B, { hash: '#jenkins', confirm: () => tra });
  p.f('jk').doi = 'a plan'; assert.equal(await p.ctx.jigDoiDa('tool'), false); assert.equal(await p.ctx.jigDoiWs(A), false); p.f('jk').doi = null;
  assert.equal(await p.ctx.jigDoiDa('tool'), true); assert.equal(p.url('jk'), U('/jenkins', 'tool', B)); assert.equal(await p.ctx.jigDoiDa('cfm'), false); assert.equal(await p.ctx.jigDoiDa('la'), false); assert.equal(p.bao().at(-1), 'Unknown project. You are still in Tooling.');
  assert.equal(await p.ctx.jigDoiWs(A), true); assert.equal(p.url('jk'), U('/jenkins', 'cfm', A)); assert.equal(p.ctx.location.search, '?cua=phu&ws=' + A); assert.equal(p.ctx.location.hash, '#' + p.man()); assert.equal(p.doc.title, 'Jig · CFM');
  assert.equal(await p.ctx.jigDoiWs(''), true); assert.equal(p.ctx.location.search, '?cua=phu&ws='); assert.equal(p.ctx.jigWs().ten, 'All projects'); assert.deepEqual(p.ctx.jigWs().du_an.length, 3); assert.equal(await p.ctx.jigDoiWs(B), true); assert.equal(p.ctx.jigDuAn(), 'tool', 'Project đã nhớ của cửa sổ');
  assert.equal(await p.ctx.jigDoiWs('dddddddd'), false); assert.match(p.bao().at(-1), /^This workspace no longer exists\./);
  assert.deepEqual([p.post('/workspace/doi'), p.post('/du-an/doi'), c.cau.dang, c.cau.du_an, p.kho], [[], [], A, 'cfm', kho]);
  const l = await phu(c, A, { phien: p.phien, hash: '#jenkins' }); assert.equal(l.ctx.jigWs().ma, B); assert.equal(l.url('jk'), U('/jenkins', 'tool', B), 'kho của cửa sổ đi trước tham số trong địa chỉ');
  const s = await phu(c, A, { phien: { ...P1, 'jig-ws-dang': JSON.stringify(W2) } }); assert.equal(s.ctx.jigWs().ma, A, 'kho chép từ cửa sổ khác thì không tin');
});
test('AC-208 All projects ở cửa sổ phụ: ws rỗng là All, không phải thiếu', async () => {
  const c = await chinh({ phien: { ...P1 } }), p = await phu(c, '', { hash: '#git' }); assert.equal(p.ctx.jigWs().ma, ''); assert.equal(p.doc.title, 'Jig · All projects'); assert.equal(p.url('gt'), U('/git', 'cfm', '')); assert.equal(p.dauCua('/workspace')[0].ws, '');
  c.cau.ds = []; await p.chayHen(15000); assert.ok(p.$('#rail-ws')); assert.equal(p.ctx.jigWs().ma, ''); assert.equal(p.url('gt'), U('/git', 'cfm', ''));
});
test('AC-208 SSH ở cửa sổ phụ: bấm, phím, lệnh SSH, Open Host đều đưa cửa sổ chính ra trước, một tin; màn đứng yên; Ask Claude gửi câu hỏi theo', async () => {
  const c = await chinh({ phien: { ...P1 } }), p = await phu(c, A, { hash: '#jenkins' });
  p.$('aside a.muc[data-man=ssh]').click(); assert.deepEqual(gui(p), [{ chinh: 'ssh' }]); assert.equal(p.man(), 'jenkins'); assert.equal(p.ctx.location.hash, '#jenkins');
  for (const l of ['Go to SSH', 'New Terminal', 'Toggle Terminal Panel', 'Open Host', 'Focus Files', 'Set Session Timeout', 'Insert Saved Command']) { p.S.app.length = 0; await p.chayLenh(l); assert.deepEqual(gui(p), [{ chinh: 'ssh' }], l); assert.equal(p.man(), 'jenkins', l); }
  p.S.app.length = 0; assert.equal(await p.ctx.hoiClaude('why'), 'cho'); assert.deepEqual(gui(p), [{ chinh: 'ssh', claude: 'why' }]); assert.equal(p.man(), 'jenkins'); assert.deepEqual(p.bao(), []); assert.equal(p.f('ssh').goi.filter((m) => m.k !== 'ben').length, 0);
  const h = await phu(c, A, { hash: '#ssh' }); assert.notEqual(h.man(), 'ssh'); assert.deepEqual(gui(h), [], 'mở cửa sổ không kéo cửa sổ chính ra'); const b = await phu(c, B, { hash: '#jenkins' }); b.$('aside a.muc[data-man=ssh]').click(); assert.deepEqual(gui(b), [], 'workspace không có SSH thì nói, không gửi');
  const w = await phu(c, A, { app: [] }); w.$('aside a.muc[data-man=ssh]').click(); assert.equal(w.bao().at(-1), 'SSH opens in the main Jig window.');
  const n = await phu(c, A, { kho: {}, phien: { 'jig-cua': '{"phu":1}', 'jig-ws-dang': JSON.stringify(W1), ['jig-ws-cua-' + A]: '{"cong_cu":"ssh"}' } }); assert.notEqual(n.man(), 'ssh');
});
test('AC-208 denTu ở cửa sổ chính: mở đúng Công cụ; mã lạ thì Jenkins; Công cụ workspace ẩn thì nói', async () => {
  const c = await chinh({ phien: { ...P1 }, hash: '#git' }); c.ctx.denTu('ssh'); assert.equal(c.man(), 'ssh'); c.ctx.denTu('cho'); assert.equal(c.man(), 'cho'); c.ctx.denTu('<x>'); assert.equal(c.man(), 'jenkins'); c.ctx.denTu('api'); assert.equal(c.man(), 'jenkins'); assert.match(c.bao().at(-1), /^API is not in CFM/);
});
test('AC-208 jigCuaSoDo: việc dở của mọi khung đã nạp, rỗng là không', async () => {
  const c = await chinh({ phien: { ...P1 } }), p = await phu(c, A, { hash: '#jenkins' }); assert.equal(p.ctx.jigCuaSoDo(), ''); p.f('jk').doi = 'a plan in Jenkins'; p.f('ct').doi = 'x'; assert.equal(p.ctx.jigCuaSoDo(), 'x; a plan in Jenkins');
});
test('AC-208 Open in new window: mục menu và lệnh, chỉ khi app có cuaSoWs; gửi mã và tên workspace đang dùng', async () => {
  const c = await chinh({ phien: { ...P1 } }); await c.moMenu(); assert.deepEqual(c.muc().slice(3).map((b) => b.textContent), ['Open in new window', 'New workspace…', 'Manage workspaces…']); muc(c, 'Open in new window').click();
  assert.deepEqual(gui(c), [{ ma: A, ten: 'CFM' }]); await c.chayLenh('Open in new window'); assert.equal(gui(c).length, 2); await c.ctx.jigDoiWs(''); c.ctx.jigMoCua(); assert.deepEqual(gui(c).at(-1), { ma: '', ten: 'All projects' });
  const k = await chinh({ app: ['baoMac'] }); await k.moMenu(); assert.ok(!muc(k, 'Open in new window')); assert.ok(!(await k.lenh('window')).includes('Open in new window'));
});
test('AC-208 workspace của cửa sổ phụ bị xoá ở cửa sổ kia: báo ngay, che màn, không sang All, header vẫn là workspace cũ; chọn workspace khác thì hết che', async () => {
  const c = await chinh({ phien: { ...P1 } }), p = await phu(c, B, { hash: '#jenkins' }); const url = p.url('jk');
  c.cau.ds = [W1]; await c.ctx.jigWsLai(); await ngat();  // Setup ở cửa sổ chính xoá rồi gọi jigWsLai: sự kiện storage tới cửa sổ phụ
  assert.ok(p.doc.body.classList.contains('ws-mat')); const h = p.$('#ws-mat'); assert.equal(h.getAttribute('role'), 'alertdialog'); assert.match(h.textContent, /^Pay and Tools was deleted in another window\.Nothing is sent from this window\. Close it, or choose another workspace\.Choose a workspace$/);
  assert.equal(p.ctx.jigWs().ma, B); assert.equal(p.url('jk'), url); await p.ctx.fetch('/x'); assert.deepEqual(p.dauCua('/x'), [{ ws: B, da: 'pay' }]); assert.equal(p.dang().ma, B); assert.equal(await p.ctx.jigDoiDa('tool'), false); assert.ok(!('jig-ws-tin' in p.kho)); assert.match(SHELL, /body\.ws-mat \.man\.dang\{display:none\}/);
  h.querySelector('button').click(); await ngat(); assert.ok(p.$('#ws-menu')); p.muc().find((b) => b.dataset.ws === A).click(); await ngat(); assert.ok(!p.doc.body.classList.contains('ws-mat')); assert.ok(!p.$('#ws-mat')); assert.equal(p.url('jk'), U('/jenkins', 'cfm', A));
  for (const ma of ['dddddddd', '<b>']) { const x = await phu(c, encodeURIComponent(ma)); assert.match(x.$('#ws-mat').textContent, /^This workspace no longer exists\./); assert.ok(x.S.dau.every(([, h]) => /^([0-9a-f]{8})?$/.test(h.ws))); }
  const x = await phu(c, 'dddddddd'); assert.match(x.$('#ws-mat').textContent, /^This workspace no longer exists\./); assert.ok(['ct', 'jk'].every((k) => x.url(k).startsWith('cho ')));
});
test('AC-208 workspace của cửa sổ phụ hết Project: che màn và nói; có Project lại thì tự dùng tiếp', async () => {
  const c = await chinh({ phien: { ...P1 } }), p = await phu(c, B, { hash: '#jenkins' }); c.cau.ds[1].du_an = []; await p.chayHen(15000); assert.match(p.$('#ws-mat').textContent, /^Pay and Tools has no projects left\./);
  c.cau.ds[1].du_an = ['tool']; await p.chayHen(15000); assert.ok(!p.$('#ws-mat')); assert.equal(p.ctx.jigDuAn(), 'tool'); assert.equal(p.url('jk'), U('/jenkins', 'tool', B));
});
test('AC-208 cửa sổ phụ không đọc được cầu lúc mở: nói và có Try again, không nạp khung nào', async () => {
  const c = await chinh({ phien: { ...P1 } }), p = await phu(c, B, { hong: { '/workspace': 'mat', '/cai-dat/trang-thai': 'mat' } }); assert.match(p.$('#ws-mat').textContent, /^Jig cannot be reached\./); assert.ok(p.url('ct').startsWith('cho '));
  p.S.hong['/workspace'] = ''; p.$('#ws-mat').querySelector('button').click(); await ngat(); assert.ok(!p.$('#ws-mat')); assert.equal(p.url('ct'), U('/cho', 'pay', B));
});
test('AC-208 cửa sổ chính: workspace đang dùng bị xoá ở cửa sổ phụ thì về All projects, có câu báo, khung và Setup theo', async () => {
  const c = await chinh({ phien: { ...P1 }, hash: '#jenkins' }), p = await phu(c, B); c.moKhung('cd'); c.cau.ds = [W2]; c.cau.dang = ''; await p.ctx.jigWsLai(); await ngat();
  assert.equal(c.ctx.jigWs().ma, ''); assert.deepEqual(c.bao(), ['CFM was deleted. You are in All projects now.']); assert.equal(c.url('jk'), U('/jenkins', 'cfm', '')); assert.equal(c.url('cd'), 'cho ' + U('/cai-dat', 'cfm', ''), 'Setup cũng theo: header cũ thì cầu từ chối (AC-510: Setup ẩn, không việc dở, trả về chưa nạp với địa chỉ mới)');
  const d = await chinh({ phien: { ...P1 } }); d.moKhung('cd'); d.cau.ds = [W2]; d.cau.dang = ''; await d.ctx.jigWsLai(); assert.deepEqual(d.bao(), ['CFM was deleted. You are in All projects now.']); assert.equal(d.url('jk'), U('/jenkins', 'cfm', '')); assert.equal(d.url('cd'), 'cho ' + U('/cai-dat', 'cfm', ''));
  const e = await chinh({ phien: { ...P1 } }); e.moKhung('cd'); e.f('cd').doi = 'a token in Setup'; e.cau.ds = [W2]; e.cau.dang = ''; await e.ctx.jigWsLai(); assert.equal(e.f('cd').nap, 0, 'Setup có việc dở thì giữ'); assert.equal(e.dang().ma, '');
});
test('AC-208 hai cửa sổ cùng workspace: phần nhớ của cửa sổ phụ không đè của cửa sổ chính, trường của trang còn nguyên', async () => {
  const c = await chinh({ phien: { ...P1 }, hash: '#git', kho: { ['jig-ws-' + A]: '{"man":{"jenkins":"x"},"env":"uat","du_an":"cfm"}' } }), p = await phu(c, A); p.$('aside a.muc[data-man=cho]').click();
  assert.deepEqual(c.nho(A), { man: { jenkins: 'x' }, env: 'uat', du_an: 'cfm' }); assert.equal(JSON.parse(p.phien['jig-ws-cua-' + A]).cong_cu, 'cho');
  c.kho['jig-ws-' + A] = JSON.stringify({ ...c.nho(A), env: 'sit' }); c.$('aside a.muc[data-man=jenkins]').click(); assert.deepEqual(c.nho(A), { man: { jenkins: 'x' }, env: 'sit', du_an: 'cfm', cong_cu: 'jenkins' }, 'đọc lại rồi chỉ sửa trường của mình');
  await p.ctx.jigDoiWs(B); await p.ctx.jigDoiDa('tool'); assert.ok(!('jig-ws-' + B in c.kho)); await p.ctx.jigDoiWs(A); assert.equal(p.man(), 'cho');
});
test('AC-208 PROD theo từng cửa sổ: cửa sổ kia chọn PROD thì chuyển Công cụ ở cửa sổ này không tự vào PROD; chính nó đang ở PROD thì theo', async () => {
  const c = await chinh({ phien: { ...P1 }, hash: '#jenkins' }); c.kho['jig-ws-' + A] = '{"env":"prod"}';  // trang của cửa sổ khác ghi
  c.$('aside a.muc[data-man=git]').click(); assert.equal(c.f('gt').goi.at(-1), 'env null'); c.f('jk').envDang = () => 'prod'; c.$('aside a.muc[data-man=jenkins]').click(); assert.ok(c.doc.body.classList.contains('prod')); c.$('aside a.muc[data-man=git]').click(); assert.equal(c.f('gt').goi.at(-1), 'env prod');
  const s = await chinh({ phien: { ...P1, 'jig-env-prod': JSON.stringify({ ma: A, env: 'prod' }) }, hash: '#jenkins', kho: { ['jig-ws-' + A]: '{"env":"sit"}' } }); s.$('aside a.muc[data-man=git]').click(); assert.equal(s.f('gt').goi.at(-1), 'env prod'); await s.ctx.jigDoiWs(B); assert.ok(!('jig-env-prod' in s.phien)); await s.ctx.jigDoiWs(A); s.$('aside a.muc[data-man=git]').click(); assert.equal(s.f('gt').goi.at(-1), 'env sit');
  const p = await phu(s, A, { hash: '#jenkins', phien: { 'jig-env-prod': JSON.stringify({ ma: B, env: 'prod' }) } }); p.$('aside a.muc[data-man=git]').click(); assert.equal(p.f('gt').goi.at(-1), 'env sit');
});
test('AC-208 cửa sổ phụ mở app lần đầu: về Công cụ đã nhớ của workspace, không ghi đè; màn Công cụ bị ẩn thì cái đầu còn hiện', async () => {
  const c = await chinh({ phien: { ...P1 }, kho: { ['jig-ws-' + B]: '{"cong_cu":"api"}' } }), p = await phu(c, B); assert.equal(p.man(), 'api'); assert.equal(p.url('ap'), U('/api', 'pay', B)); assert.deepEqual(c.nho(B), { cong_cu: 'api' });
  const x = await phu(c, RONG.ma); assert.ok(x.$('#ws-mat'));
});
test('AC-205 jigDoiWs cùng workspace, khác Project (mở mục ở Waiting): khung sang Project mới, bỏ env PROD; cùng Project thì mở thẳng hộp, không nạp lại', async () => {
  const t = await chinh({ dang: B, du_an: 'pay', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'pay' }, kho: { ['jig-ws-' + B]: '{"env":"prod"}' } }), x = { loai: 'build', du_an: 'tool' };
  assert.equal(await t.ctx.jigDoiWs(B, { du_an: 'tool', muc: x }), true); assert.equal(t.url('jk'), U('/jenkins', 'tool', B)); assert.equal(t.nho(B).env, undefined); assert.equal(JSON.parse(t.phien['jig-mo-muc']).du_an, 'tool');
  const n = t.f('jk').nap, mo2 = []; t.f('jk').moMuc = async (m) => { mo2.push(m); return ''; }; assert.equal(await t.ctx.jigDoiWs(B, { du_an: 'tool', muc: x }), true); await ngat(); assert.deepEqual([mo2, t.f('jk').nap], [[x], n]);
});
test('AC-208 tên và địa chỉ cửa sổ phụ theo workspace, kể cả khi đổi tên ở cửa sổ kia; app lấy từ web.title, web.url nên Khung không gửi tin nào', async () => {
  const c = await chinh({ phien: { ...P1 } }), p = await phu(c, B, { hash: '#jenkins' }); c.cau.ds[1].ten = 'Pay'; await p.chayHen(15000); assert.equal(p.doc.title, 'Jig · Pay');
  await p.ctx.jigDoiWs(A); assert.equal(p.doc.title, 'Jig · CFM'); assert.equal(p.ctx.location.search, '?cua=phu&ws=' + A); assert.deepEqual([p.S.app, c.S.app], [[], []]); assert.equal(c.doc.title, undefined, 'cửa sổ chính giữ tên Jig');
});
test('AC-205 jigDuAn khi chưa có workspace: Project của trang Jenkins đã nạp xong; đang nạp lại thì rỗng, không trả Project cũ', async () => {
  const t = await mo({ app: APP }); t.f('jk').JIG_DU_AN = 'cfm'; assert.equal(t.ctx.jigDuAn(), ''); t.taiXong('jk'); assert.equal(t.ctx.jigDuAn(), 'cfm');
  await t.ctx.jigDoiDa('pay'); assert.equal(t.ctx.jigDuAn(), ''); t.f('jk').JIG_DU_AN = 'pay'; t.taiXong('jk'); assert.equal(t.ctx.jigDuAn(), 'pay');
});
test('AC-205 jigDoiDa, jigDoiWs với hoi:false: không hỏi lần hai, theo workspace vừa ghi ở cầu, Setup không bị nạp lại, khung có việc dở cũng theo', async () => {
  const o = () => ({ dang: B, du_an: 'tool', hash: '#cai-dat', confirm: () => false, phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'tool' } });
  const t = await chinh(o()); t.f('jk').doi = 'a plan'; t.cau.ds[1].du_an = ['cfm', 'pay']; t.cau.du_an = 'cfm';  // Setup vừa sửa workspace: cầu đã đổi Project
  assert.equal(await t.ctx.jigDoiDa('cfm', { hoi: false }), true); assert.deepEqual([t.S.hoi, t.bao()], [[], []]); assert.deepEqual([t.url('jk'), t.f('cd').nap, t.ctx.jigDuAn()], [U('/jenkins', 'cfm', B), 0, 'cfm']);
  const g = await chinh(o()); g.f('jk').doi = 'a plan'; g.cau.ds[1].du_an = ['pay']; g.cau.du_an = 'pay'; await g.ctx.jigWsLai(); assert.equal(g.url('jk'), U('/jenkins', 'tool', B), 'jigWsLai giữ khung có việc dở'); assert.equal(await g.ctx.jigDoiDa('pay', { hoi: false }), true); assert.equal(g.url('jk'), U('/jenkins', 'pay', B)); assert.equal(g.f('cd').nap, 0);
  const w = await chinh(o()); w.moKhung('ap'); w.f('ap').doi = 'x'; assert.equal(await w.ctx.jigDoiWs('', { du_an: 'cfm', hoi: false }), true); assert.deepEqual([w.S.hoi, w.url('ap'), w.f('cd').nap], [[], 'cho ' + U('/api', 'cfm', ''), 0], 'AC-510: API ẩn bỏ tài liệu cũ (đã đồng ý bỏ việc dở), mở lại theo địa chỉ mới');
  const n = await chinh(o()); n.f('jk').doi = 'x'; assert.equal(await n.ctx.jigDoiDa('pay', {}), false); assert.equal(n.S.hoi.length, 1, 'không nêu hoi thì vẫn hỏi');
  const p = await phu(await chinh({ phien: { ...P1 } }), B); p.cau.ds = p.cau.ds.filter((x) => x.ma !== B); assert.equal(await p.ctx.jigDoiDa('cfm', { hoi: false }), false); assert.ok(p.$('#ws-mat')); assert.equal(p.ctx.jigWs().ma, B);
  const k = await mo({ app: APP }); assert.equal(await k.ctx.jigDoiDa('pay', { hoi: false }), true); assert.equal(k.f('jk').nap, 1); assert.deepEqual(Object.keys(k.phien), []);
});
test('AC-208 Ask Claude ở cửa sổ phụ: câu hỏi đi qua app, không vào kho; quá 20 000 ký tự thì cắt và nói; workspace không có SSH hay app cũ thì nói, không gửi', async () => {
  const c = await chinh({ phien: { ...P1 } }), p = await phu(c, A, { hash: '#jenkins' }), kho = { ...c.kho }, phien = { ...p.phien };
  assert.equal(await p.ctx.hoiClaude('a'.repeat(19999) + '\u{1F600}log'), 'cho'); const g = gui(p)[0]; assert.equal(g.claude, 'a'.repeat(19999), 'không cắt đôi một ký tự'); assert.deepEqual(p.bao(), ['The question was too long. Claude gets the first 20,000 characters.']);
  await p.ctx.hoiClaude('b'.repeat(20000)); assert.equal(gui(p)[1].claude.length, 20000); assert.equal(p.bao().length, 1, 'vừa đủ thì không báo'); assert.deepEqual([c.kho, p.phien], [kho, phien]);
  const b = await phu(c, B, { hash: '#jenkins' }); assert.equal(await b.ctx.hoiClaude('x'), 'loi'); assert.deepEqual([gui(b), b.bao()], [[], ['SSH is not in Pay and Tools. Add it in Setup › Workspaces.']]);
  const w = await phu(c, A, { app: [] }); assert.equal(await w.ctx.hoiClaude('x'), 'loi'); assert.deepEqual(w.bao(), ['SSH opens in the main Jig window.']); assert.ok(!SHELL.includes('Ask again from there'));
  c.f('ssh').hoiClaude = (t) => Promise.resolve('main ' + t); assert.equal(await c.ctx.hoiClaude('why'), 'main why', 'cửa sổ chính như cũ');
});
test('AC-196 jigWsLai cho Waiting đọc lại ngay; khung chưa nạp, đang nạp, lệch, hay cửa sổ bị che thì không gọi vào; lần đầu lúc mở app thì không', async () => {
  const c = await chinh({ phien: { ...P1 } }), k = () => c.f('ct').goi.filter((x) => x === 'khiMo').length; assert.equal(k(), 0); await c.ctx.jigWsLai(); assert.equal(k(), 0, 'khung còn đang nạp lần đầu');
  c.taiXong('ct'); await c.ctx.jigWsLai(); assert.equal(k(), 1); await c.ctx.jigDoiWs(B); await c.ctx.jigWsLai(); assert.equal(k(), 1, 'khung đang nạp lại'); c.taiXong('ct'); await c.ctx.jigWsLai(); assert.equal(k(), 2);
  c.f('ct').doi = 'x'; c.cau.ds[1].du_an = ['tool']; await c.ctx.jigWsLai(); assert.equal(k(), 2, 'khung giữ việc dở của Project cũ thì lệch'); c.f('ct').doi = null;
  const d = await chinh({ phien: { ...P1 } }); d.taiXong('ct'); d.cau.ds[1].ten = 'Pay'; await d.chayHen(15000); assert.equal(d.f('ct').goi.filter((x) => x === 'khiMo').length, 1, 'workspace sửa ở cửa sổ khác'); await d.chayHen(15000); assert.equal(d.f('ct').goi.filter((x) => x === 'khiMo').length, 1, 'không đổi thì không gọi mỗi nhịp');
  const p = await phu(d, B); p.taiXong('ct'); d.cau.ds = d.cau.ds.filter((w) => w.ma !== B); await p.ctx.jigWsLai(); assert.ok(p.$('#ws-mat')); assert.equal(p.f('ct').goi.filter((x) => x === 'khiMo').length, 0);
  const n = await mo({ app: APP }); n.taiXong('ct'); await n.ctx.jigWsLai(); assert.equal(n.f('ct').goi.filter((x) => x === 'khiMo').length, 0, 'SM-WC1: chưa có workspace');
});
test('AC-208 Ask Claude ở cửa sổ phụ khi workspace của cửa sổ chính ẩn SSH: báo ở cửa sổ gọi, nói vì sao và chưa gửi; cửa sổ chính không bị kéo ra, đổi workspace rồi thì gửi được', async () => {
  const c = await chinh({ dang: B, du_an: 'pay', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'pay' } }), p = await phu(c, A, { hash: '#jenkins' });
  assert.equal(await p.ctx.hoiClaude('why'), 'loi'); assert.deepEqual([gui(p), c.bao(), c.man()], [[], [], 'jenkins']);
  assert.deepEqual(p.bao(), ['Your question was not sent. SSH is not in Pay and Tools, the workspace of the main window. Add it in Setup › Workspaces, or switch the main window.']);
  await c.ctx.jigDoiWs(''); assert.equal(await p.ctx.hoiClaude('why'), 'cho'); await c.ctx.jigDoiWs(A); assert.equal(await p.ctx.hoiClaude('why'), 'cho'); assert.equal(gui(p).length, 2);
  assert.equal(await p.ctx.hoiClaude(''), 'loi'); assert.equal(gui(p).length, 2);
});
test('SM-WC1 jigDoiDa(ma, {bao}): lỗi nào cũng đi qua hàm báo của trang, không báo nhỏ; hàm báo hỏng hay không có thì báo nhỏ; không câu nào trống tên', async () => {
  const thu = async (t, ma, lam) => { const c = []; const r = t.ctx.jigDoiDa(ma, { bao: (x) => c.push(x), ...lam }); assert.equal(await r, false); assert.deepEqual(t.bao(), []); return c; };
  const k = await mo({ app: APP }); k.cau.job = true; assert.deepEqual(await thu(k, 'pay'), ['Busy.'], 'chưa có workspace: đúng câu của cầu như 1.17'); k.S.hong['/du-an/doi'] = 'mat'; assert.deepEqual(await thu(k, 'pay'), ['Jig cannot be reached.']);
  const o = () => ({ dang: B, du_an: 'pay', phien: { 'jig-ws-dang': JSON.stringify(W2), 'jig-du-an': 'pay' } }), t = await chinh(o()); t.cau.job = true;
  assert.deepEqual(await thu(t, 'tool'), ['Busy. You are still in Pay Core.']); assert.deepEqual(await thu(t, 'cfm'), ['This project is not in the workspace you are using. Switch workspace first. You are still in Pay Core.']);
  const p = await phu(t, B); assert.deepEqual(await thu(p, 'la'), ['Unknown project. You are still in Pay Core.']);
  let tha; const d = await chinh({ ...o(), cho_dap: { '/workspace/doi': () => new Promise((r) => { tha = r; }) } }), x = d.ctx.jigDoiWs(A); await ngat(); assert.deepEqual(await thu(d, 'tool'), ['Still switching workspace. Try again in a moment.']); tha(); await x;
  const h = await chinh(o()); h.f('jk').jigDangDo = () => { throw new Error('x'); }; h.ctx.confirm = () => { throw new Error('y'); }; h.moKhung('ap'); h.f('ap').doi = 'z'; assert.deepEqual(await thu(h, 'tool'), ['Could not switch project.']);
  t.ctx.jigDoiDa('tool'); await ngat(); assert.deepEqual(t.bao(), ['Busy. You are still in Pay Core.']); assert.equal(await t.ctx.jigDoiDa('tool', { bao: () => { throw new Error('trang đã mất'); } }), false); assert.equal(t.bao().length, 2); assert.ok(!SHELL.includes('the same project'));
  t.cau.job = false; const c = []; assert.equal(await t.ctx.jigDoiDa('tool', { bao: (y) => c.push(y) }), true); assert.deepEqual(c, [], 'đổi được thì không báo');
});

// ── AC-460 (PV-6): nhịp GET /workspace dừng khi app ẩn, hiện lại thì hỏi ngay một lần ──
const an = async (t, h) => { t.doc.hidden = h; t.doc.visibilityState = h ? 'hidden' : 'visible'; (t.doc.nghe.visibilitychange || []).forEach((f) => f(suKien('visibilitychange'))); await ngat(); };
test('AC-460 app ẩn 60 s: 0 GET /workspace; hiện lại: 1 GET ngay rồi nhịp 15 s chạy lại', async () => {
  const t = await chinh(), so = () => t.dauCua('/workspace').length; assert.equal(t.chuaHen(15000), 1, 'đang hiện thì có nhịp 15 s');
  const dau = so(); await an(t, true); assert.equal(t.chuaHen(15000) + t.chuaHen(5000), 0, 'ẩn thì huỷ hẹn');
  for (let i = 0; i < 4; i++) await t.chayHen(15000);
  assert.equal(so(), dau, 'ẩn 60 s: không GET nào');
  await an(t, false); assert.equal(so(), dau + 1, 'hiện lại: một GET ngay'); assert.equal(t.chuaHen(15000), 1, 'nhịp chạy lại');
  await t.chayHen(15000); assert.equal(so(), dau + 2);
});
test('AC-460 còn việc phải báo Mac lúc xong (theoViec): ẩn vẫn hỏi mỗi 5 s, xong thì báo và thôi hỏi', async () => {
  const t = await mo({ app: APP }); t.cau.chay = [VIEC('cfm', 'ClassForMe')]; await t.ctx.jigDoiDa('pay'); await ngat(); assert.equal(t.chuaHen(5000), 1);
  await an(t, true); assert.equal(t.chuaHen(5000), 1, 'ẩn không huỷ nhịp theo việc');
  const dau = t.dauCua('/workspace').length; t.cau.chay = []; await t.chayHen(5000);
  assert.equal(t.dauCua('/workspace').length, dau + 1); assert.deepEqual(mac(t).map((x) => x.t), ['ClassForMe: Trigger finished']); assert.equal(t.chuaHen(5000) + t.chuaHen(15000), 0);
});

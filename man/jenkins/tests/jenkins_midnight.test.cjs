// Màn Jenkins Midnight (PRD Jig Midnight §4.3, FR-179 đến FR-185; AC-272, AC-273 phần trang, AC-274 phần trang, AC-275 đến AC-278 phần trang).
// Mã thật man/jenkins/trang/jenkins.js + ui/jig.js (ES module) trên DOM giả (tests/dom_gia.cjs), cầu giả (fetch ghi lại mọi lời gọi). Không trình duyệt, không cầu.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const G = path.resolve(__dirname, '..', '..', '..');
const { taoDom, suKien, Phan } = require(path.join(G, 'tests/dom_gia.cjs'));

Phan.prototype.getClientRects = function () { return this.isConnected ? [1] : []; };
Object.defineProperty(Phan.prototype, 'offsetLeft', { get() { return 0; } });
Object.defineProperty(Phan.prototype, 'offsetWidth', { get() { return 10; } });
// Hẹn giờ của mã đang thử (poller, đồng hồ, drawer log, lô) không giữ tiến trình sống: unref, để node --test tự thoát sau test cuối.
// Test tự chờ bằng wait() (hẹn giờ thật, có ref).
const realTimeout = setTimeout, realInterval = setInterval;
const wait = (ms) => new Promise((r) => realTimeout(r, ms));
globalThis.setTimeout = (...a) => { const t = realTimeout(...a); t.unref?.(); return t; };
globalThis.setInterval = (...a) => { const t = realInterval(...a); t.unref?.(); return t; };
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete'; doc.hidden = false;
const view = doc.createElement('main'); view.id = 'view'; view.className = 'view'; doc.body.append(view);
const kho = {}, nghe = {}, top = { location: { hash: '' }, hoiClaude: async (q) => { top.hoi = q; } };
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1180, innerHeight: 760, location: { hash: '#jenkins', reload() {} },
  history: { replaceState() {} }, navigator: {}, console: { error() {} }, top, JIG_DU_AN: 'pay', JIG_ENVS: ['SIT', 'PT', 'UAT', 'PREPROD'],
};
// ── Cầu giả ──
const NOW = Date.now(), MIN = 60000;
const ST = ['Checkout', 'Build', 'Unit Test', 'SonarQube', 'Security Scans', 'Docker Push', 'Approval', 'Helm Deploy'];
const steps = (env, upto, st) => ST.map((n, k) => ({ n, st: n === 'Approval' && env === 'SIT' ? 'na' : upto == null || k < ST.indexOf(upto) ? 'done' : k === ST.indexOf(upto) ? st : 'todo', ms: 1000 }));
const R = (repo, env, tt, o = {}) => ({ repo, nhom: /web/.test(repo) ? 'web' : 'api', so: o.so || 10, url: `https://jk/job/${env}/job/${repo}/${o.so || 10}/`, tt, kq: { running: 'BUILDING', waiting: 'BUILDING', failed: 'FAILURE', rejected: 'ABORTED' }[tt] || 'SUCCESS',
  tag: o.tag || 'v1-' + repo, luc: o.luc ?? NOW - 10 * MIN, ms: o.ms ?? 312000, uoc: o.uoc ?? null, ai: o.ai ?? 'Phuong L', ai_id: o.ai_id ?? 'phuong', buoc: o.buoc || steps(env, null), cur: o.cur ?? 7,
  dau: o.dau || null, bo: o.bo || [/web/.test(repo) ? 'SonarQube' : 'Security Scans'], hong: o.hong || null, cho_tu: o.cho_tu || null, tu_choi: o.tu_choi || '' });
const HANG = {
  SIT: () => [
    R('order-svc', 'SIT', 'failed', { so: 41, buoc: steps('SIT', 'Security Scans', 'fail'), cur: 4, hong: { n: 'Security Scans', loai: 'sonar', sua: 'replay' }, luc: NOW - 30 * MIN }),
    R('web', 'SIT', 'failed', { so: 9, buoc: steps('SIT', 'SonarQube', 'fail'), cur: 3, hong: { n: 'SonarQube', loai: 'lcov', sua: 'replay' }, luc: NOW - 40 * MIN }),
    R('ledger', 'SIT', 'failed', { so: 17, buoc: steps('SIT', 'Helm Deploy', 'fail'), cur: 7, hong: { n: 'Helm Deploy', loai: 'helm', sua: 'helm' }, luc: NOW - 50 * MIN }),
    R('pay', 'SIT', 'running', { so: 5, buoc: steps('SIT', 'Build', 'run'), cur: 1, luc: NOW - 125000, ms: null, uoc: 600000, ai: 'Lan Nguyen', ai_id: 'lan' }),
    R('api-gw', 'SIT', 'success', { so: 3, luc: NOW - 5 * MIN, ai: 'timer', ai_id: '' }),
    R('replayed', 'SIT', 'running', { so: 42, buoc: steps('SIT', 'Docker Push', 'run').map((s) => (s.n === 'SonarQube' || s.n === 'Security Scans' ? { ...s, st: 'skip' } : s)), cur: 5, dau: { kieu: 'replay', truoc: 41 }, luc: NOW - 60000 }),
  ],
  UAT: () => [
    R('order-svc', 'UAT', 'waiting', { so: 22, buoc: steps('UAT', 'Approval', 'wait'), cur: 6, cho_tu: NOW - 7 * MIN }),
    R('web', 'UAT', 'rejected', { so: 8, buoc: steps('UAT', 'Approval', 'rej'), cur: 6, tu_choi: 'Lan Nguyen' }),
    R('pay', 'UAT', 'failed', { so: 3, buoc: steps('UAT', 'Unit Test', 'fail'), cur: 2, hong: { n: 'Unit Test', loai: 'test', sua: 'rebuild' } }),
    R('ledger', 'UAT', 'success', { so: 16, dau: { kieu: 'helm', truoc: 15 }, buoc: steps('UAT', null).map((s) => (s.n !== 'Helm Deploy' ? { ...s, st: 'reuse' } : s)) }),
  ],
  PT: () => [], PREPROD: () => [R('order-svc', 'PREPROD', 'failed', { so: 4, buoc: steps('PREPROD', 'Build', 'fail'), cur: 1, hong: { n: 'Build', loai: 'build', sua: 'rebuild' } })],
};
const BANG = { 'order-svc': { SIT: { so: 41, kq: 'FAILURE', sha: 'aaa', rc: '' }, PT: { so: 30, kq: 'SUCCESS', sha: 'aaa', rc: '' }, UAT: { so: 22, kq: 'BUILDING', sha: 'bbb', rc: '' } },
  web: { SIT: { so: 9, kq: 'FAILURE', sha: 'w1', rc: '' }, PT: { so: 5, kq: 'SUCCESS', sha: 'w1', rc: '' }, UAT: { so: 8, kq: 'ABORTED', sha: 'w1', rc: '' } } };
let calls = [], answers = {};
const reply = (u, o) => {
  const p = u.split('?')[0], q = new URLSearchParams(u.split('?')[1] || '');
  if (answers[p]) return answers[p](o, q);
  if (p === '/jenkins/hang') { const e = q.get('env'); return { hang: (HANG[e] || (() => []))(), env: e, luc: '09:00', cum: [{ cum: 'nonprod', url: 'https://jk', env: ['SIT', 'PT', 'UAT', 'PREPROD'], not_set: false }], thieu: e === 'SIT' ? ['lonely'] : [] }; }
  if (p === '/jenkins/so-sanh') return { bang: BANG, tt: {} };
  if (p === '/toi') return { toi: { nonprod: { id: 'phuong', ten: 'Phuong L' } } };
  if (p === '/cai-dat/trang-thai') return { du_an_ds: [{ ma: 'pay', ten: 'Pay Core' }] };
  if (p === '/ma/nho') return { nho: false };
  if (p === '/jenkins/vi-sao') return { stage: 'Security Scans', loai: 'sonar', kq: 'FAILURE', nguyen_nhan: 'SonarQube Quality Gate failed', gach: ['new_coverage 61.4 < 80'], dong: [{ chu: '[sonar] wait', loi: false }, { chu: 'ERROR: QUALITY GATE STATUS: FAILED', loi: true }] };
  if (p === '/jenkins/replay/ke-hoach') { const b = JSON.parse(o.body); return { ma: 'P1', env: 'SIT', kieu: 'replay', muc: b.url.map((x) => ({ url: x, repo: x.split('/job/')[2].split('/')[0], so: +x.split('/').slice(-2)[0], web: /web/.test(x), bo: [/web/.test(x) ? 'SonarQube' : 'Security Scans'], tiep: 99, moi_hon: /order/.test(x) ? 43 : null, diff: [[' ', "stage('Security Scans') {"], ['+', '      when { expression { false } }']] })) }; }
  if (p === '/jenkins/replay') return { env: 'SIT', kieu: 'replay', ket_qua: [{ repo: 'order-svc', so: 41, moi: 43 }] };
  if (p === '/jenkins/helm/ke-hoach') return { ma: 'H1', env: 'SIT', kieu: 'helm', muc: [{ repo: 'ledger', so: 17, bo: ['Checkout', 'Build'], tiep: 18, diff: [] }] };
  if (p === '/jenkins/helm') return { ket_qua: [{ repo: 'ledger', so: 17, moi: 18 }] };
  if (p === '/jenkins/rebuild') return { viec: 'V1', env: 'UAT', repo: 'pay' };
  if (p === '/jenkins/rebuild/tham-so') return { params: ['IMAGE_TAG=', 'RC_TAG=v1-order-svc', 'GIT_TAG=v1.2'], khac: [], giong: true, env: 'PREPROD', repo: 'order-svc' };
  if (p === '/ke-hoach') { const b = JSON.parse(o.body); return { ma: 'K1', env: b.env, co_ma: true, muc: b.repo.map((s) => ({ ten: s.split(':')[0], params: ['IMAGE_TAG=' + (s.split(':')[1] || 'HEAD')], trung: s.includes('bbb') })) }; }
  if (p === '/chay') return { viec: 'V2' };
  if (p.startsWith('/viec/')) return { trang_thai: 'dang_chay', log: 'Rechecking the gate…\n', build: [], env: 'UAT', repo: ['order-svc'] };
  if (p === '/nhat-ky') return { dong: [{ luc: '2026-11-30 09:00:00', du_an: 'pay', thao_tac: 'trigger', ket_qua: 'ok', env: 'SIT', repo: 'web', doi_tuong: 'https://jk/x', ref: '#9', gate: '', ghi_chu: '' }], tong: 1, du_an: [{ ma: 'pay', ten: 'Pay Core' }], env: ['SIT'], repo: ['web'] };
  if (p === '/lich-su') return [{ id: 'V9', luc: '2026-11-30 08:00:00', env: 'UAT', repo: ['web'], trang_thai: 'xong', build: [] }];
  if (p === '/jenkins/log-tu') return { chu: '[Pipeline] stage\nERROR: boom\n', tiep: 30, con: false };
  return { loi: 'not in fake: ' + p };
};
window.fetch = async (u, o = {}) => { calls.push({ u, o, body: o.body ? JSON.parse(o.body) : null }); return { json: async () => reply(u, o) }; };

const ngat = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
let M, host;
const tmp = path.join(os.tmpdir(), `jig-jk-midnight-${process.pid}.mjs`);
test.before(async () => {
  M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
  const src = fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.js'), 'utf8').replace("from '/ui/jig.js'", `from '${pathToFileURL(path.join(G, 'ui/jig.js')).href}'`);
  fs.writeFileSync(tmp, src);
  await import(pathToFileURL(tmp).href);
  fs.rmSync(tmp, { force: true });
});
test.after(() => { fs.rmSync(tmp, { force: true }); }); // không process.exit: thoát sớm làm mất kết quả của các test cuối (trình chạy chưa kịp nhận)

async function open(env = 'SIT', store = {}) {
  for (const k of Object.keys(kho)) delete kho[k];
  Object.assign(kho, store);
  doc.body.children.filter((x) => x !== view).forEach((x) => x.remove());
  calls = []; answers = {};
  M.JIG.env = env;
  host = doc.createElement('div'); view.replaceChildren(host);
  M.JIG.screens.jenkins.render(host, { ws: { du_an: [] }, project: 'pay', envs: ['SIT', 'PT', 'UAT', 'PREPROD'], sub: '' });
  await ngat(); return host;
}
const $ = (s, r = host) => r.querySelector(s);
const $$ = (s, r = host) => r.querySelectorAll(s);
const txt = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
const click = async (n) => { assert.ok(n, 'không có phần tử để bấm'); n.click(); let p = n.parentNode; while (p) { (p.nghe.click || []).forEach((f) => f(suKien('click', { target: n }))); p = p.parentNode; } await ngat(); };
const type = async (n, v) => { n.value = v; for (const t of ['input', 'change']) { let p = n; while (p) { if (p === n && n['on' + t]) n['on' + t](suKien(t, { target: n })); (p.nghe[t] || []).forEach((f) => f(suKien(t, { target: n }))); p = p.parentNode; } } await ngat(); };
const modal = () => { const bs = doc.querySelectorAll('.backdrop').filter((b) => !b.classList.contains('out')); return bs.length ? bs[bs.length - 1].querySelector('.modal') : null; };
const drawer = () => doc.querySelector('.drawer');
const posts = (p) => calls.filter((c) => c.u === p && c.o.method === 'POST');

test('FR-179 (AC-272) đầu trang, chip đọc 45 giây (AC-684), thanh env, seg ba chế độ (M-J10), SIT 4 ô đếm không có Waiting approval; Failed gồm Rejected', async () => {
  await open('SIT');
  assert.equal(txt($('.page-head h1')), 'Jenkins');
  assert.equal(txt($('.page-head p')), 'Pay Core · builds of the environment you pick');
  assert.equal($('.jk-live').getAttribute('data-tip'), 'Jig reads build status from Jenkins every 45 s'); // D-F1 (AC-684)
  assert.equal(M.JIG.jenkins.POLL, 45);
  assert.deepEqual($$('.page-head .actions .btn').map(txt), ['Refresh', 'Trigger builds']);
  assert.equal($('.seg#env-chung').getAttribute('aria-label'), 'Environment');
  assert.deepEqual($$('[data-mode] .seg button').map(txt), ['Latest builds', 'Compare environments', 'History']);
  assert.deepEqual($$('.jk-stat').map((b) => b.getAttribute('data-f')), ['all', 'running', 'failed', 'success']);
  assert.deepEqual($$('.jk-stat b').map(txt), ['6', '2', '3', '1']);
  await open('UAT');
  assert.deepEqual($$('.jk-stat').map((b) => b.getAttribute('data-f')), ['all', 'running', 'waiting', 'failed', 'success'], 'UAT có Waiting approval');
  assert.equal($('.jk-stat[data-f=waiting]').getAttribute('data-tip'), 'Approve these in Waiting');
  assert.equal(txt($('.jk-stat[data-f=failed] b')), '2', 'Failed gồm cả Rejected');
  await click($('.jk-stat[data-f=waiting]'));
  assert.equal(top.location.hash, 'cho/jenkins', 'ô Waiting approval dẫn sang Waiting, không lọc');
  await open('PT');
  assert.ok($('.jk-stat[data-f=waiting]'), 'PT có Approval (Q-M14, M-W7)');
});

test('FR-179 (AC-272) card Latest builds: badge env, câu phụ, Triggered by me, Filter services; 5 cột; lọc ô đếm, tìm, rỗng có Clear filters; dòng repo không có build (M-J11)', async () => {
  await open('SIT');
  assert.equal(txt($('.jk-list .card-head h3')), 'Latest builds');
  assert.equal(txt($('.jk-list .card-head .badge')), 'SIT');
  assert.equal(txt($('.jk-sub')), 'one row per service · latest trigger first');
  assert.equal(txt($('.jk-mine')), 'Triggered by me');
  assert.equal($('[data-q]').getAttribute('placeholder'), 'Filter services');
  assert.deepEqual($('.row.head.jk-grid').children.map(txt), ['', 'Service', 'Pipeline', 'Argo', 'Triggered ↓', 'Actions']);
  assert.equal(txt($('.jk-thieu')), '1 repo has no build on SIT: lonely');
  await click($('.jk-stat[data-f=failed]'));
  assert.equal($$('.jk-row').length, 3);
  assert.equal($('.jk-stat[data-f=failed]').getAttribute('aria-pressed'), 'true');
  await click($('.jk-stat[data-f=all]'));
  await type($('[data-q]'), 'zzz');
  assert.equal(txt($('.empty > div')), 'No builds match.'); assert.equal(txt($('.empty [data-clear]')), 'Clear filters');
  await click($('[data-clear]'));
  assert.equal($$('.jk-row').length, 6);
  const mine = $('[data-mine]'); mine.checked = true; mine.onchange({ target: mine }); await ngat();
  assert.deepEqual($$('.jk-row').map((r) => r.getAttribute('data-k')), ['|replayed', '|order-svc', '|web', '|ledger'], 'Triggered by me: so ai_id với /toi');
  await type($('[data-q]'), 'zzz');
  assert.equal(txt($('.empty > div')), 'No builds match — you have not triggered any here.');
});

test('FR-179 (AC-272, M-J8) xếp: mặc định lần trigger mới nhất, build đang chạy trên cùng; Service A→Z rồi đảo; Triggered; Pipeline theo thời gian chạy', async () => {
  await open('SIT');
  const order = () => $$('.jk-row').map((r) => r.getAttribute('data-k').slice(1));
  assert.deepEqual(order(), ['replayed', 'pay', 'api-gw', 'order-svc', 'web', 'ledger']);
  await click($('[data-s=svc]'));
  assert.deepEqual(order(), ['api-gw', 'ledger', 'order-svc', 'pay', 'replayed', 'web']);
  assert.equal(txt($('[data-s=svc]')), 'Service ↑');
  await click($('[data-s=svc]'));
  assert.equal(order()[0], 'web');
  await click($('[data-s=at]'));
  assert.equal(txt($('[data-s=at]')), 'Triggered ↓');
  await click($('[data-s=dur]'));
  assert.equal(order()[0], 'order-svc', 'thời gian chạy dài nhất trước (312 s)');
  assert.deepEqual(JSON.parse(kho['jig-m-jk-sort']), { k: 'dur', dir: -1 }, 'nhớ cách xếp');
});

test('FR-180 (AC-273) stepper từ wfapi: bước na ẩn, data-tip «Tên · trạng thái»; câu dưới stepper theo trạng thái; ~N min left (M-J8); dấu Replayed / helm only', async () => {
  await open('SIT');
  const row = (k) => $(`.jk-row[data-k="|${k}"]`);
  assert.equal($$('.jk-step', row('order-svc')).length, 7, 'SIT: Approval là na, ẩn');
  assert.equal($('.jk-step.s-fail', row('order-svc')).getAttribute('data-tip'), 'Security Scans · failed');
  assert.equal(txt($('.jk-note', row('order-svc'))), 'Failed at Security Scans · 5:12');
  assert.match(txt($('.jk-note', row('pay'))), /^Step 2\/7 · Build · 2:0\d · ~8 min left$/);
  assert.equal($('.spin', row('pay')).getAttribute('aria-label'), 'Running');
  assert.equal(txt($('.jk-note', row('api-gw'))), 'Deployed · 5:12');
  assert.equal(txt($('.jk-mark', row('replayed'))), 'Replayed #41');
  assert.equal($('.jk-mark', row('replayed')).getAttribute('data-tip'), 'Cause: Replayed #41 · Security Scans disabled');
  assert.equal($$('.jk-step.s-skip', row('replayed')).length, 2);
  assert.equal(txt($('.jk-by', row('api-gw'))), 'timer', 'người trigger là máy: ghi nguyên');
  assert.equal(txt($('.jk-by', row('order-svc'))), 'You');
  assert.equal(txt($('.jk-ago', row('order-svc'))), '30 min ago');
  assert.equal($('.tag', row('order-svc')).getAttribute('data-tip'), 'Image tag being built');
  assert.equal($('.jk-id', row('order-svc')).getAttribute('data-tip'), 'Build id — open log');
  await open('UAT');
  assert.equal(txt($('.jk-note', $('.jk-row[data-k="|order-svc"]'))), 'Waiting approval 7 min ago');
  assert.equal(txt($('.jk-note', $('.jk-row[data-k="|web"]'))), 'Rejected by Lan Nguyen');
  assert.equal(txt($('.jk-mark', $('.jk-row[data-k="|ledger"]'))), 'helm only');
  assert.equal($$('.jk-step.s-reuse', $('.jk-row[data-k="|ledger"]')).length, 7);
});

test('FR-185 (AC-278) nút trên hàng theo trạng thái; trang Jenkins không còn duyệt: chờ duyệt chỉ có Review in Waiting', async () => {
  await open('SIT');
  const acts = (k) => $('.jk-act', $(`.jk-row[data-k="|${k}"]`)).children.filter((b) => b.tagName).map((b) => txt(b) || b.getAttribute('aria-label'));
  assert.deepEqual(acts('order-svc'), ['Why failed?', 'Replay, skip Security Scans', 'Open in Jenkins']);
  assert.deepEqual(acts('web'), ['Why failed?', 'Replay, skip SonarQube', 'Open in Jenkins']);
  assert.deepEqual(acts('ledger'), ['Why failed?', 'Retrigger Helm', 'Open in Jenkins']);
  assert.equal($('[data-a=helm]').getAttribute('data-tip'), 'Run only the Helm deploy job again, same image');
  assert.equal($('[data-a=replay]').getAttribute('data-tip'), 'Jenkins Replay: same parameters, Security Scans stage disabled');
  assert.deepEqual(acts('pay'), ['Log', 'Open in Jenkins']);
  assert.equal($('.jk-row[data-k="|pay"] .jk-act [data-a=log]').getAttribute('data-tip'), 'Live log');
  await open('UAT');
  assert.deepEqual(acts('order-svc'), ['Review in Waiting', 'Log', 'Open in Jenkins']);
  assert.deepEqual(acts('web'), ['Rebuild', 'Log', 'Open in Jenkins']);
  assert.deepEqual(acts('pay'), ['Why failed?', 'Rebuild', 'Open in Jenkins']);
  await click($('.jk-row[data-k="|order-svc"] .jk-fix'));
  assert.equal(top.location.hash, 'cho/jenkins');
  assert.ok(!calls.some((c) => /\/duyet|\/cho-duyet/.test(c.u)), 'không gọi đường duyệt');
});

test('FR-181 (AC-274 phần trang) Why failed? mở khung dưới hàng (nhiều khung cùng lúc), nguyên nhân, gạch đầu dòng, log trích có dòng lỗi đỏ, gợi ý theo loại; Copy error, Full log, Ask Claude (M-J9)', async () => {
  await open('SIT');
  await click($('.jk-row[data-k="|order-svc"] [data-a=why]'));
  await ngat();
  const w = $('.jk-why[data-k="|order-svc"]');
  assert.ok(w, 'khung mở');
  assert.equal($('.jk-row[data-k="|order-svc"] [data-a=why]').getAttribute('aria-expanded'), 'true');
  assert.equal(txt($('.jk-why-h', w)), 'Failed at Security Scans');
  assert.equal(txt($('.jk-cause', w)), 'SonarQube Quality Gate failed');
  assert.deepEqual($$('li', w).map(txt), ['new_coverage 61.4 < 80']);
  assert.equal($$('.jk-why-log .l-err', w).length, 1);
  assert.equal(txt($('.jk-hint', w)), 'Rebuilding fails the same way: the code has not changed. Replay reruns #41 with its parameters and the Security Scans stage disabled — the commit then skips the Quality Gate.');
  assert.deepEqual($$('.btn-group .btn', w).map(txt), ['Copy error', 'Full log', 'Ask Claude about this failure']);
  assert.ok(calls.some((c) => c.u.startsWith('/jenkins/vi-sao?url=' + encodeURIComponent('https://jk/job/SIT/job/order-svc/41/'))));
  await click($('.jk-row[data-k="|ledger"] [data-a=why]'));
  assert.equal($$('.jk-why').length, 2, 'nhiều khung mở cùng lúc');
  await click($('[data-a=ask]', $('.jk-why[data-k="|order-svc"]')));
  assert.match(top.hoi, /^Why did this Jenkins build fail\?\nJob: order-svc on SIT, build #41/);
  await click($('[data-a=log]', $('.jk-why[data-k="|order-svc"]')));
  assert.ok(drawer(), 'Full log mở drawer log');
  assert.equal(drawer().style.getPropertyValue ? drawer().getAttribute('style') : drawer().getAttribute('style'), '--w:720px');
  assert.equal(txt($('.drawer-head h2', doc.body)), 'order-svc #41');
  await ngat();
  assert.match(txt($('.jk-log', doc.body)), /ERROR: boom.*— FAILED —/);
});

test('FR-182 (AC-275 phần trang) Replay: ô tích thay icon, thanh Sonar, Select all; kế hoạch (chưa gửi gì) rồi guard có mã; gửi {ma, xac_nhan, ma_xn}', async () => {
  await open('SIT');
  assert.equal($$('.jk-rck').length, 2, 'hai build hỏng ở Sonar có ô tích');
  assert.equal($('.jk-rck').getAttribute('aria-label'), 'Select order-svc #41 for replay');
  assert.equal(txt($('.jk-sonarbar b')), '2 builds failed at SonarQube');
  assert.equal($('[data-rgo]').disabled, true);
  await click($('[data-rall]'));
  assert.equal(txt($('[data-rgo]')), 'Replay 2 selected…');
  assert.equal(txt($('[data-rall]')), 'Clear');
  await click($('[data-rgo]'));
  assert.deepEqual(posts('/jenkins/replay/ke-hoach')[0].body, { url: ['https://jk/job/SIT/job/order-svc/41/', 'https://jk/job/SIT/job/web/9/'] });
  const m = modal();
  assert.equal(txt($('.modal-head h2', m)), 'Replay plan · 2 builds on SIT');
  assert.match(txt($('.jk-rp-lead', m)), /Nothing is sent yet\.$/);
  assert.deepEqual($$('.jk-chip', m).map(txt), ['Security Scans', 'SonarQube']);
  assert.equal(txt($('.jk-rp-next', m)), 'expected #99');
  assert.match(txt($('.jk-rp-newer', m)), /^Job already has a newer build #43\./);
  assert.match(txt($('.jk-rp-warn', m)), /Static web: a SUCCESS build caches the artifact/);
  assert.equal($$('.jk-diff .jk-add', m).length, 2);
  assert.ok(!posts('/jenkins/replay').length, 'kế hoạch chưa gửi gì');
  await click($$('.modal-foot .btn', m)[1]);
  await ngat();
  const g = modal();
  assert.equal(txt($('.modal-head h2', g)), 'Replay 2 builds on SIT');
  assert.ok(!$('[data-e]', g), 'SIT: không gõ env');
  const code = $('[data-c]', g); code.value = '1234'; (g.nghe.input || []).forEach((f) => f(suKien('input', { target: code })));
  await click($$('.modal-foot .btn', g)[1]);
  await ngat();
  assert.deepEqual(posts('/jenkins/replay')[0].body, { ma: 'P1', xac_nhan: 'SIT', ma_xn: '1234' });
});

const toasts = () => doc.querySelectorAll('.toasts .toast').map(txt);
const typeIn = (g, n, v) => { n.value = v; (g.nghe.input || []).forEach((f) => f(suKien('input', { target: n }))); };

test('FR-183 (AC-276 phần trang, D-02) Retrigger Helm: kế hoạch dựng ngầm trước khi mở hộp, rồi đúng hộp guard của prototype (không hộp kế hoạch riêng); gửi {ma, xac_nhan, ma_xn}; toast có #n', async () => {
  await open('SIT');
  await click($('[data-a=helm]')); await ngat();
  assert.deepEqual(posts('/jenkins/helm/ke-hoach')[0].body, { url: 'https://jk/job/SIT/job/ledger/17/' }, 'kế hoạch dựng ở cầu trước khi mở hộp');
  const g = modal();
  assert.equal(txt($('.modal-head h2', g)), 'Retrigger Helm ledger #17 on SIT', 'hộp đầu tiên là guard, không có «Retrigger Helm plan»');
  assert.ok(!$('.jk-rp-warn', g) && !$('.jk-diff', g), 'không có khối kế hoạch trong hộp');
  assert.equal(txt($('.modal-body p', g)), 'Starts a new build of ledger v1-ledger running only the Helm Deploy job with the same image. Earlier stages are reused.');
  assert.equal(txt($$('.modal-foot .btn', g)[1]), 'Retrigger Helm');
  assert.ok(!posts('/jenkins/helm').length, 'chưa duyệt thì chưa gửi');
  typeIn(g, $('[data-c]', g), '1234');
  await click($$('.modal-foot .btn', g)[1]); await ngat();
  assert.deepEqual(posts('/jenkins/helm')[0].body, { ma: 'H1', xac_nhan: 'SIT', ma_xn: '1234' });
  assert.ok(toasts().includes('Retrigger Helm started · ledger #18'), toasts());
});

test('FR-183 (D-02) Retrigger Helm: cầu dựng kế hoạch hỏng thì toast lỗi của prototype và không mở hộp', async () => {
  await open('SIT');
  answers['/jenkins/helm/ke-hoach'] = () => ({ loi: 'ledger #17 did not fail at Helm Deploy, so Retrigger Helm is not offered.' });
  await click($('[data-a=helm]')); await ngat();
  assert.equal(modal(), null, 'không mở hộp');
  assert.ok(toasts().includes('ledger #17 did not fail at Helm Deploy, so Retrigger Helm is not offered.'), toasts());
  assert.ok(!posts('/jenkins/helm').length);
});

test('FR-184 (AC-277 phần trang, D-03) Rebuild: guard, PREPROD gõ tên env; gửi url, xac_nhan, ma_xn; chờ Jenkins cấp số build rồi toast «Rebuild started · <svc> #n»', async () => {
  await open('PREPROD');
  let hoi = 0;
  answers['/viec/V1'] = () => (++hoi < 2 ? { trang_thai: 'dang_chay', log: '', build: [], env: 'PREPROD', repo: ['order-svc'] } : { trang_thai: 'dang_chay', log: '', build: ['https://jk/job/PREPROD/job/order-svc/5/'], env: 'PREPROD', repo: ['order-svc'] });
  await click($('[data-a=rebuild]'));
  const g = modal();
  assert.equal(txt($('.modal-head h2', g)), 'Rebuild order-svc #4 on PREPROD');
  assert.equal(txt($('.modal-body p', g)), 'Starts a new build of order-svc v1-order-svc from Checkout with the same parameters:');
  // FR-224 (AC-343): hộp liệt kê từng param của build gốc = giá trị (falsifier: GIT_TAG=v1.2 không hiện)
  const dl = $('[data-rb-params]', g);
  assert.deepEqual($$('dt', dl).map(txt), ['IMAGE_TAG', 'RC_TAG', 'GIT_TAG']);
  assert.deepEqual($$('dd input', dl).map((i) => i.value), ['', 'v1-order-svc', 'v1.2']);
  assert.equal($('dd input', dl).getAttribute('placeholder'), '(empty)');
  assert.ok(calls.some((c) => c.u === '/jenkins/rebuild/tham-so?url=' + encodeURIComponent('https://jk/job/PREPROD/job/order-svc/4/')), 'đọc param của đúng build');
  assert.equal($('.jk-hint', g), null, 'job không còn param khác: không có dòng job defaults');
  const b = $$('.modal-foot .btn', g)[1], e = $('[data-e]', g), c = $('[data-c]', g);
  assert.ok(e, 'PREPROD: gõ tên env');
  typeIn(g, c, 'abc');
  assert.equal(b.disabled, true, 'chưa gõ PREPROD thì khoá');
  typeIn(g, e, 'PREPROD');
  assert.equal(b.disabled, false);
  await click(b);
  for (let i = 0; i < 30 && !toasts().some((t) => /^Rebuild started/.test(t)); i++) await wait(100);
  assert.deepEqual(posts('/jenkins/rebuild')[0].body, { url: 'https://jk/job/PREPROD/job/order-svc/4/', xac_nhan: 'PREPROD', ma_xn: 'abc' });
  assert.ok(toasts().includes('Rebuild started · order-svc #5'), toasts());
  assert.ok(!toasts().some((t) => t === 'Rebuild started · order-svc'), 'không có toast thiếu #n');
  await ngat();
  assert.ok($('.jk-batch'), 'khối theo dõi lô của Rebuild (M-J10)');
  assert.equal(txt($('.jk-batch .jk-mine')), 'Notify me when a build finishes');
});

test('FR-224 (AC-343) Rebuild: job còn param khác thì KHÔNG ghi «with the same parameters», nêu param dùng mặc định; đọc param lỗi thì toast, không mở hộp, không POST', async () => {
  await open('PREPROD');
  answers['/jenkins/rebuild/tham-so'] = () => ({ params: ['GIT_TAG=v1.2', 'SHORT_COMMIT=abc1234'], khac: ['APP_REPO_URL'], giong: false });
  await click($('[data-a=rebuild]'));
  const g = modal();
  assert.equal(txt($('.modal-body p', g)), 'Starts a new build of order-svc v1-order-svc from Checkout with these parameters of the original build:');
  assert.ok(!/same parameters/.test(txt($('.modal-body', g))));
  assert.deepEqual($$('[data-rb-params] dd input', g).map((i) => i.value), ['v1.2', 'abc1234']);
  assert.equal(txt($('.jk-hint', g)), 'Other parameters use the job defaults: APP_REPO_URL.');
  await click($$('.modal-foot .btn', g)[0]); await ngat();
  answers['/jenkins/rebuild/tham-so'] = () => ({ loi: 'Jig could not read the parameters of this build. Nothing was sent.' });
  await click($('[data-a=rebuild]')); await ngat();
  assert.equal(modal(), null, 'không mở hộp');
  assert.ok(toasts().includes('Jig could not read the parameters of this build. Nothing was sent.'), toasts());
  assert.ok(!posts('/jenkins/rebuild').length);
});

test('FR-224 (AC-344) Rebuild: sửa GIT_TAG trong hộp thì POST params đã sửa; giá trị có khoảng trắng báo lỗi, khoá nút, không gửi', async () => {
  await open('PREPROD');
  await click($('[data-a=rebuild]'));
  const g = modal();
  const b = $$('.modal-foot .btn', g)[1], gt = $('[data-rb-k=GIT_TAG]', g), err = $('[data-rb-err]', g);
  typeIn(g, $('[data-c]', g), 'abc'); typeIn(g, $('[data-e]', g), 'PREPROD');
  assert.equal(b.disabled, false);
  typeIn(g, gt, 'v1.3 beta');
  assert.equal(b.disabled, true, 'khoảng trắng: khoá nút');
  assert.equal(err.hidden, false);
  assert.match(txt(err), /^GIT_TAG: use letters, digits/);
  assert.equal(gt.getAttribute('aria-invalid'), 'true');
  typeIn(g, $('[data-c]', g), 'abcd');
  assert.equal(b.disabled, true, 'gõ ô mã sau đó (guard mở nút) vẫn khoá vì param sai');
  typeIn(g, gt, 'v1.3');
  assert.equal(b.disabled, false); assert.equal(err.hidden, true);
  assert.equal(txt($('.modal-body p', g)), 'Starts a new build of order-svc v1-order-svc from Checkout with these parameters:', 'đã sửa thì không còn «same parameters»');
  typeIn(g, gt, 'v1.2');
  assert.equal(txt($('.modal-body p', g)), 'Starts a new build of order-svc v1-order-svc from Checkout with the same parameters:', 'trả về y gốc thì câu cũ');
  typeIn(g, gt, 'v1.3');
  await click(b);
  for (let i = 0; i < 30 && !posts('/jenkins/rebuild').length; i++) await wait(20);
  assert.deepEqual(posts('/jenkins/rebuild')[0].body, { url: 'https://jk/job/PREPROD/job/order-svc/4/', xac_nhan: 'PREPROD', ma_xn: 'abcd', params: ['IMAGE_TAG=', 'RC_TAG=v1-order-svc', 'GIT_TAG=v1.3'] });
  await ngat();
});

test('FR-224 (AC-344) Rebuild ở env có gate: đổi RC_TAG sang tag chưa qua gate thì báo lỗi, khoá nút, không POST; để trống thì được; cầu chặn thì toast', async () => {
  await open('PREPROD');
  const n0 = posts('/jenkins/rebuild').length;
  await click($('[data-a=rebuild]'));
  let g = modal();
  const b = $$('.modal-foot .btn', g)[1], rc = $('[data-rb-k=RC_TAG]', g);
  typeIn(g, $('[data-c]', g), 'abc'); typeIn(g, $('[data-e]', g), 'PREPROD');
  typeIn(g, rc, 'v9-unchecked');
  assert.equal(b.disabled, true);
  assert.equal(txt($('[data-rb-err]', g)), 'RC_TAG=v9-unchecked is not a value the gate checked. On PREPROD, RC_TAG can only keep v1-order-svc or be empty.');
  await click(b); await ngat();
  assert.equal(posts('/jenkins/rebuild').length, n0, 'không POST');
  typeIn(g, rc, 'v1-order-svc');
  assert.equal(b.disabled, false, 'trả lại giá trị gốc thì mở');
  await click($$('.modal-foot .btn', g)[0]); await ngat();
  // cầu vẫn là chốt cuối: lỗi gate từ cầu thành toast
  answers['/jenkins/rebuild'] = () => ({ loi: 'order-svc: IMAGE_TAG=zzz is not a value the gate checked. Params can change the name, not the tag.' });
  await click($('[data-a=rebuild]'));
  g = modal();
  typeIn(g, $('[data-c]', g), 'abc'); typeIn(g, $('[data-e]', g), 'PREPROD');
  typeIn(g, $('[data-rb-k=RC_TAG]', g), '');
  assert.equal($$('.modal-foot .btn', g)[1].disabled, false, 'để trống RC_TAG: được (cầu bỏ qua giá trị rỗng)');
  await click($$('.modal-foot .btn', g)[1]);
  for (let i = 0; i < 30 && !toasts().some((t) => /gate checked/.test(t)); i++) await wait(20);
  assert.deepEqual(posts('/jenkins/rebuild').at(-1).body.params, ['IMAGE_TAG=', 'RC_TAG=', 'GIT_TAG=v1.2']);
  assert.ok(toasts().some((t) => /is not a value the gate checked/.test(t)), toasts());
});

test('FR-184 (D-03) Rebuild: hàng đợi chưa cấp số build (lô dừng sớm) thì toast «Rebuild started · <svc> #n» ở lần đọc bảng kế tiếp thấy build mới', async () => {
  await open('PREPROD');
  answers['/viec/V1'] = () => ({ trang_thai: 'loi', log: '', build: [], env: 'PREPROD', repo: ['order-svc'] });
  let moi = false;
  answers['/jenkins/hang'] = (o, q) => ({ hang: moi ? [R('order-svc', 'PREPROD', 'running', { so: 6, buoc: steps('PREPROD', 'Build', 'run'), cur: 1, ms: null })] : HANG.PREPROD(), env: q.get('env'), cum: [], thieu: [] });
  await click($('[data-a=rebuild]'));
  const g = modal();
  typeIn(g, $('[data-c]', g), 'abc'); typeIn(g, $('[data-e]', g), 'PREPROD');
  moi = true;
  await click($$('.modal-foot .btn', g)[1]);
  for (let i = 0; i < 30 && !toasts().some((t) => /^Rebuild started/.test(t)); i++) await wait(50);
  assert.ok(toasts().includes('Rebuild started · order-svc #6'), toasts());
  assert.ok(calls.some((c) => /^\/jenkins\/hang\?env=PREPROD&moi=1/.test(c.u)), 'đọc lại bỏ đệm để thấy build mới');
});

test('FR-182 (D-33) Replay: cầu chưa thấy build mới thì toast «Replayed <svc> #n» ở lần đọc bảng kế tiếp', async () => {
  await open('SIT');
  answers['/jenkins/replay'] = () => ({ env: 'SIT', kieu: 'replay', ket_qua: [{ repo: 'order-svc', so: 41 }] });
  let moi = false;
  answers['/jenkins/hang'] = (o, q) => ({ hang: moi ? [R('order-svc', 'SIT', 'running', { so: 44, dau: { kieu: 'replay', truoc: 41 }, buoc: steps('SIT', 'Build', 'run'), cur: 1, ms: null })] : HANG.SIT(), env: q.get('env'), cum: [], thieu: [] });
  await click($('.jk-row[data-k="|order-svc"] [data-a=replay]')); await ngat();
  await click($$('.modal-foot .btn', modal())[1]); await ngat();
  const g = modal(); typeIn(g, $('[data-c]', g), '1234');
  moi = true;
  await click($$('.modal-foot .btn', g)[1]); await ngat(20);
  assert.ok(toasts().includes('Replayed order-svc #44 · Security Scans skipped'), toasts());
  assert.ok(!toasts().some((t) => /#…|#undefined/.test(t)));
});

test('FR-185 (AC-278) Compare: ma trận Service × env, tô khi khác env bên trái, Only differences, env đầu khoá có lý do, promote mở drawer Trigger dựng sẵn', async () => {
  await open('SIT', { 'jig-m-jk-mode': '"compare"' });
  await ngat();
  assert.equal(txt($('.jk-cmp .card-head h3')), 'Compare environments');
  assert.equal(txt($('.jk-cmp .jk-sub')), 'latest build tag per env · highlighted when it differs from the env on its left');
  assert.deepEqual($$('.jk-mx-r.head > span').map(txt), ['Service', 'SIT', 'PT', 'UAT', 'PREPROD']);
  const pr = $('[data-promote]');
  assert.equal(pr.disabled, true);
  assert.equal(pr.getAttribute('data-tip'), 'SIT is the first env — nothing to promote from');
  assert.equal(txt(pr), 'Pick a later env to promote');
  assert.equal($$('.jk-mx-c.dif').length, 3, 'order-svc UAT bbb khác PT aaa; PREPROD chưa có build (—) khác UAT');
  const mine = $('[data-diff]'); mine.checked = true; mine.onchange({ target: mine }); await ngat();
  assert.equal($$('.jk-mx-r').length, 3, 'đầu cột + hai hàng có ô lệch (web chỉ lệch ở PREPROD chưa có build)');
  await open('UAT', { 'jig-m-jk-mode': '"compare"' });
  await ngat();
  assert.equal(txt($('[data-promote]')), 'Trigger 1 where UAT differs from PT');
  await click($('[data-promote]'));
  assert.equal(txt($('.drawer-head h2', doc.body)), 'Trigger builds on UAT');
  assert.equal(txt($('.drawer-head .muted', doc.body)), 'Promote the tags running on PT');
  assert.deepEqual($$('.jk-trow.sel', doc.body).map((r) => r.getAttribute('data-svc')), ['order-svc']);
});

test('FR-185 (AC-278) drawer Trigger hai bước: chọn service và tag → /ke-hoach → bảng kế hoạch → gõ env + mã → /chay; SIT không gate, HEAD main (M-J4); Advanced params, Notify me (M-J11)', async () => {
  await open('UAT');
  await click($('[data-trigger]'));
  await ngat();
  const dr = drawer();
  assert.equal(dr.getAttribute('style'), '--w:760px');
  assert.equal(txt($('.drawer-head h2', doc.body)), 'Trigger builds on UAT');
  assert.equal(txt($('.drawer-head .muted', doc.body)), 'Pick services and tags. Nothing is sent to Jenkins until you confirm.');
  assert.equal($('[data-tq]', dr).getAttribute('placeholder'), 'Filter services');
  assert.equal(txt($('.jk-adv summary', dr)), 'Advanced: set params instead of the gate');
  assert.equal($('[data-plan]', dr).disabled, true);
  const row = $('.jk-trow[data-svc="order-svc"]', dr);
  assert.match(txt(row), /now v1-order-svc/);
  assert.deepEqual($$('option', row).map(txt), ['aaa · on SIT', 'bbb', 'Other ref…']);
  row.querySelector('.check').checked = true; dr.querySelector('.drawer-body').onchange({ target: row.querySelector('.check') }); await ngat();
  assert.equal(txt($('[data-tn]', dr)), '1 selected');
  await click($('[data-plan]', dr)); await ngat();
  assert.deepEqual(posts('/ke-hoach')[0].body, { env: 'UAT', repo: ['order-svc:aaa'], param: [] });
  assert.match(txt($('.callout.info', dr)), /^Gate passed for 1\. Review the plan, then type the env name and your code\.$/);
  assert.deepEqual($$('.jk-plan .row.head span', dr).map(txt), ['Repo', 'Param', 'Warnings']);
  const go = $('[data-go]', dr), e = $('[data-e]', dr), c = $('[data-c]', dr);
  assert.equal(e.getAttribute('placeholder'), 'UAT');
  assert.equal(txt(go), 'Trigger 1');
  e.value = 'UAT'; e.oninput(); c.value = '9'; c.oninput();
  assert.equal(go.disabled, false);
  await click(go); await ngat();
  assert.deepEqual(posts('/chay')[0].body, { ma: 'K1', xac_nhan: 'UAT', ma_xn: '9' });
  assert.ok($('.jk-batch'), 'khối theo dõi lô dưới bảng');
  await open('SIT');
  await click($('[data-trigger]')); await ngat();
  const s = $('.jk-trow .jk-tsel', drawer());
  assert.equal(s.disabled, true); assert.equal(txt(s), 'HEAD main');
});

test('FR-223 (AC-342) ô tag drawer Trigger: tag GitLab qua /tags?repo=, chọn sẵn tag mới nhất; tag các env kèm ghi chú env; gõ tay ref; GitLab lỗi vẫn còn tag env và câu báo; SIT HEAD main', async () => {
  await open('UAT');
  answers['/tags'] = (o, q) => (q.get('repo') === 'order-svc' ? { tag: [{ ten: 'rc-1.4.0-1', sha: 'f1' }, { ten: 'aaa', sha: 'aaa' }] } : { tag: [] });
  await click($('[data-trigger]')); await ngat(12);
  const dr = drawer();
  assert.ok(calls.some((c) => c.u === '/tags?repo=order-svc'), 'gọi /tags?repo=order-svc');
  const row = $('.jk-trow[data-svc="order-svc"]', dr), sel = row.querySelector('.jk-tsel');
  assert.deepEqual($$('option', row).map(txt), ['rc-1.4.0-1', 'aaa · on SIT', 'bbb', 'Other ref…']);
  assert.equal(sel.value, 'rc-1.4.0-1', 'chọn sẵn tag GitLab mới nhất dù chưa env nào build');
  assert.equal($('[data-tgl]', dr).children.length, 0, 'GitLab đọc được: không có câu báo');
  sel.value = '__ref'; dr.querySelector('.drawer-body').onchange({ target: sel }); await ngat();
  const inp = row.querySelector('input.jk-tsel');
  assert.ok(inp, 'Other ref… đổi ô thành input gõ tay');
  inp.value = 'feature/x'; dr.querySelector('.drawer-body').oninput({ target: inp });
  row.querySelector('.check').checked = true; dr.querySelector('.drawer-body').onchange({ target: row.querySelector('.check') }); await ngat();
  await click($('[data-plan]', dr)); await ngat();
  assert.deepEqual(posts('/ke-hoach')[0].body, { env: 'UAT', repo: ['order-svc:feature/x'], param: [] });
  await open('UAT');
  answers['/tags'] = () => ({ loi: 'GitLab timed out.' });
  await click($('[data-trigger]')); await ngat(12);
  const r2 = $('.jk-trow[data-svc="order-svc"]', drawer());
  assert.deepEqual($$('option', r2).map(txt), ['aaa · on SIT', 'bbb', 'Other ref…']);
  assert.equal(r2.querySelector('.jk-tsel').value, 'aaa');
  assert.match(txt($('[data-tgl] .callout', drawer())), /^Could not read tags from GitLab \(GitLab timed out\.\)\. Showing the tags running on the envs\.$/);
  await open('SIT');
  await click($('[data-trigger]')); await ngat(12);
  assert.equal(calls.filter((c) => c.u.startsWith('/tags?')).length, 0, 'SIT không đọc tag');
  assert.equal(txt($('.jk-trow .jk-tsel', drawer())), 'HEAD main');
});

test('Trigger chọn sẵn tag của env nguồn gate: PREPROD lấy tag trên UAT (không phải tag GitLab mới nhất hay sha của SIT, PT), PT lấy sha trên SIT', async () => {
  await open('PREPROD');
  answers['/tags'] = (o, q) => (q.get('repo') === 'order-svc' ? { tag: [{ ten: 'rc-1.4.0-1', sha: 'f1' }] } : { tag: [] });
  await click($('[data-trigger]')); await ngat(12);
  const row = (s) => $(`.jk-trow[data-svc="${s}"]`, drawer());
  assert.equal(row('order-svc').querySelector('.jk-tsel').value, 'bbb', 'PREPROD: tag đang chạy trên UAT');
  assert.deepEqual($$('option', row('order-svc')).map(txt), ['rc-1.4.0-1', 'aaa', 'bbb · on UAT', 'Other ref…'], 'chỉ ghi env nguồn của PREPROD (UAT), không ghi SIT, PT');
  row('order-svc').querySelector('.check').checked = true; drawer().querySelector('.drawer-body').onchange({ target: row('order-svc').querySelector('.check') }); await ngat();
  await click($('[data-plan]', drawer())); await ngat();
  assert.deepEqual(posts('/ke-hoach')[0].body, { env: 'PREPROD', repo: ['order-svc:bbb'], param: [] });
  await open('PREPROD');
  answers['/tags'] = () => ({ loi: 'GitLab timed out.' });
  await click($('[data-trigger]')); await ngat(12);
  assert.equal(row('order-svc').querySelector('.jk-tsel').value, 'bbb', 'GitLab lỗi: vẫn tag trên UAT, không rơi về sha của SIT');
  await open('PT', { 'jig-m-jk-mode': '"compare"' }); await ngat();
  await click($('[data-trigger]')); await ngat(12);
  assert.equal(row('order-svc').querySelector('.jk-tsel').value, 'aaa', 'PT: sha đang chạy trên SIT');
});

test('FR-185 (M-J10) History: Activity log (bộ lọc, Export CSV) và Trigger batches của 1.22 trong khung prototype', async () => {
  await open('SIT', { 'jig-m-jk-mode': '"history"' });
  await ngat();
  assert.deepEqual($$('.jk-hist .card-head h3').map(txt), ['Activity log', 'Trigger batches']);
  assert.deepEqual($$('.jk-hist-g.head span').map(txt), ['Time', 'Project', 'Action', 'Env', 'Repo', 'Target', 'Tag or sha', 'Gate', 'Result']);
  assert.equal(txt($$('.jk-hist-g')[1].children[2]), 'Trigger');
  assert.equal(txt($$('.jk-hist-g')[1].children[1]), 'Pay Core');
  assert.equal(txt($$('.jk-lot-g')[1].children[3]), 'done');
});

test('FR-180 (AC-273) đọc lại: hàng đổi trạng thái nháy và toast; chuột trong vùng hàng thì thay tại chỗ giữ thứ tự, rời mới xếp lại', async () => {
  await open('SIT');
  const box = $('[data-rows]');
  (box.nghe.mouseenter || []).forEach((f) => f({}));
  const before = $$('.jk-row').map((r) => r.getAttribute('data-k'));
  // pay xong (đổi trạng thái); order-svc có build mới đang chạy (#43, mới nhất): rời bảng thì lên đầu (M-J8 ghim build đang chạy)
  answers['/jenkins/hang'] = () => ({ hang: HANG.SIT().map((r) => (r.repo === 'pay' ? { ...r, tt: 'success', kq: 'SUCCESS', luc: NOW - 1000 }
    : r.repo === 'order-svc' ? R('order-svc', 'SIT', 'running', { so: 43, buoc: steps('SIT', 'Build', 'run'), cur: 1, luc: Date.now() - 500, ms: null }) : r)), env: 'SIT', cum: [], thieu: [] });
  await host.querySelector('[data-refresh]').onclick(); await ngat(12);
  assert.deepEqual($$('.jk-row').map((r) => r.getAttribute('data-k')), before, 'giữ thứ tự khi chuột trong bảng');
  assert.ok($('.jk-row[data-k="|pay"]').classList.contains('jk-flash'));
  assert.match(txt(doc.querySelector('.toasts')), /pay #5 deployed to SIT/);
  (box.nghe.mouseleave || []).forEach((f) => f({})); await ngat();
  assert.notDeepEqual($$('.jk-row').map((r) => r.getAttribute('data-k')), before, 'rời bảng thì xếp lại');
  assert.equal($$('.jk-row')[0].getAttribute('data-k'), '|order-svc', 'build mới đang chạy lên đầu');
});

test('FR-180 (AC-273) chip đọc lại chỉ «paused» khi có hộp (prototype), ngăn kéo Trigger mở vẫn đọc; drawer log in «— STATUS —» theo kết quả cầu trả khi log hết', async () => {
  await open('SIT');
  await click($('[data-trigger]')); await ngat();
  await wait(1100);
  assert.match(txt($('.jk-live [data-t]')), /next in \d+s$/, 'ngăn kéo mở: không paused');
  drawer().closest('.drawer-wrap').remove();
  await click($('.jk-row[data-k="|order-svc"] [data-a=replay]')); await ngat();
  await wait(1100);
  assert.match(txt($('.jk-live [data-t]')), /· paused$/, 'hộp mở: paused');
  modal().closest('.backdrop').remove();
  answers['/jenkins/log-tu'] = () => ({ chu: 'Helm Deploy running\n', tiep: 20, con: false, kq: 'SUCCESS' });
  await click($('.jk-row[data-k="|pay"] [data-a=log]')); await ngat(12);
  assert.match(txt($('.jk-log', drawer())), /— SUCCESS —$/, 'hàng vẫn running (chưa đọc lại) nhưng log đã hết: theo kết quả Jenkins');
});

test('FR-179 mở ở History rồi sang Latest builds: đọc env ngay (không chờ lượt đọc lại 45 giây); drawer Trigger gõ đúng tên env như prototype', async () => {
  await open('UAT', { 'jig-m-jk-mode': '"history"' });
  assert.equal(calls.filter((c) => c.u.startsWith('/jenkins/hang')).length, 0);
  const b = $('.seg [data-m=builds]'); b.parentNode.onclick(suKien('click', { target: b })); await ngat();
  assert.ok(calls.some((c) => c.u.startsWith('/jenkins/hang?env=UAT')), 'đọc env khi sang Latest builds');
  assert.equal($$('.jk-row').length, 4);
  await click($('[data-trigger]')); await ngat();
  const dr = drawer(), row = $('.jk-trow[data-svc="order-svc"]', dr);
  row.querySelector('.check').checked = true; dr.querySelector('.drawer-body').onchange({ target: row.querySelector('.check') }); await ngat();
  await click($('[data-plan]', dr)); await ngat();
  const go = $('[data-go]', dr), e = $('[data-e]', dr), c = $('[data-c]', dr);
  e.value = 'uat'; e.oninput(); c.value = '9'; c.oninput();
  assert.equal(go.disabled, true, 'chữ thường: chưa bật');
  e.value = 'UAT'; e.oninput();
  assert.equal(go.disabled, false);
});

test('FR-168, FR-169 bộ icon: màn chỉ dùng icon(), brand() của ui/jig.js; không <svg viết tay, không emoji; CSS mọi selector có tiền tố .jk-', () => {
  const js = fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.js'), 'utf8'), css = fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.css'), 'utf8');
  assert.ok(!/<svg/i.test(js) && !/data:image\/svg/.test(js + css));
  assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(js));
  // ô đếm gọi icon(ic) với tên trong mảng tiles như prototype: ['all', 'All builds', 'activity', ''] …
  const tiles = (js.match(/const tiles = \[(.*?)\]\.filter/) || [])[1] || '';
  for (const n of ['activity', 'play', 'hourglass', 'alert', 'check']) assert.ok(tiles.includes(`'${n}'`), 'ô đếm ' + n);
  for (const n of ['play', 'hourglass', 'check', 'refresh', 'external', 'log', 'info', 'skip', 'replay', 'x', 'close', 'search', 'filter', 'copy', 'right', 'shield', 'sparkle', 'alert']) assert.ok(js.includes(`icon('${n}')`), n);
  const used = [...js.matchAll(/icon\('([a-z]+)'\)/g)].map((m) => m[1]);
  assert.deepEqual(used.filter((n) => !(n in M.LINE)), [], 'mọi tên icon có trong bộ LINE của prototype');
  // V2-JK J7 (2026-12-15): logo Helm, Sonar qua brandTheo (Midnight vẫn ra đúng brand() cũ: cùng tham số; Frost: icon nét đơn sắc như zip)
  for (const b of ["brandTheo('helm', 10, { tile: true })", "brandTheo('sonarqube', 16)", "brandName: 'jenkins'"]) assert.ok(js.includes(b), b);
  assert.ok(!/[^.\w]brand\(/.test(js.replace(/\/\/.*$/gm, '')), 'không gọi brand() trực tiếp (logo màu lọt sang Frost)');
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, ''); // chú thích đầu tệp nêu tên các lớp chung: chỉ xét luật CSS
  // AC-652 (FR-302): ngoại lệ hẹp, có chủ ý — chỉ trong hàng Latest builds: stepper gói dòng, basis của nối (Midnight 6, Frost 12) để gói đúng lúc; không đổi hình ô/nối
  const ngoaiLe = ['.jk-row .jk-steps{flex-wrap:wrap;row-gap:4px}', '.jk-row .jk-bar{flex-basis:6px}', 'html[data-theme="frost"] .jk-row .jk-bar{flex-basis:12px}'];
  for (const l of ngoaiLe) assert.equal(rules.split(l).length, 2, 'ngoại lệ AC-652 có đúng một lần: ' + l);
  const rulesKhac = ngoaiLe.reduce((r, l) => r.replace(l, ''), rules);
  for (const k of ['.jk-live', '.jk-ring', '.jk-steps', '.jk-step{', '.jk-bar{', '.jk-note{', '.jk-pipe', '.jk-prod', '.jk-f{', '.jk-bar-top']) assert.ok(!rulesKhac.includes(k), 'không khai lại lớp chung ' + k);
});

// ── AC-373 (FR-235): nút ghi của env ở cụm prod theo C-PROD-1 của Jenkins PROD (/jenkins/quyen), thành phần AC-369 (prodNote, data-pg-tat) ──
const CUM2 = [{ cum: 'nonprod', url: 'https://jk', env: ['SIT', 'UAT'], not_set: false }, { cum: 'prod', url: 'https://jk-prod', env: ['PREPROD', 'PROD'], not_set: false }];
const C1 = (tt, ma, ly_do) => ({ nguon: 'jenkins', trang_thai: tt, ma, ly_do, danh_tinh: tt === 'san_sang' ? 'tester (Tester)' : null, sua: 'setup:prod:jenkins', luc: 1 });
const PROD_ROWS = (env) => [
  R('order-svc', env, 'failed', { so: 41, buoc: steps(env, 'Security Scans', 'fail'), cur: 4, hong: { n: 'Security Scans', loai: 'sonar', sua: 'replay' } }),
  R('ledger', env, 'failed', { so: 17, buoc: steps(env, 'Helm Deploy', 'fail'), cur: 7, hong: { n: 'Helm Deploy', loai: 'helm', sua: 'helm' } }),
  R('pay', env, 'failed', { so: 3, buoc: steps(env, 'Unit Test', 'fail'), cur: 2, hong: { n: 'Unit Test', loai: 'test', sua: 'rebuild' } }),
  R('web', env, 'rejected', { so: 8, buoc: steps(env, 'Approval', 'rej'), cur: 6, tu_choi: 'Lan Nguyen' }),
];
let paSrc = null, paJob = null; // AC-605: paJob → khoá thêm của /jenkins/quyen (job, kiem_quyen) khi san_sang
async function openProd(src, env = 'PROD', mode = 'builds', job = null) {
  paJob = job;
  for (const k of Object.keys(kho)) delete kho[k];
  kho['jig-m-jk-mode'] = JSON.stringify(mode);
  doc.body.children.filter((x) => x !== view).forEach((x) => x.remove());
  calls = []; paSrc = src;
  answers = {
    '/jenkins/hang': (o, q) => ({ hang: q.get('env') === 'SIT' ? HANG.SIT() : PROD_ROWS(q.get('env')), env: q.get('env'), cum: CUM2, thieu: [] }),
    // AC-412: không env → {co} (Jenkins PROD đã cấu hình); Project (ctx.envs) có PROD hay không không còn quyết tab PROD
    '/jenkins/quyen': (o, q) => (!q.has('env') ? { co: true } : ['PREPROD', 'PROD'].includes(q.get('env')) ? { san_sang: typeof paSrc === 'function' ? paSrc(q) : paSrc, ap_dung: true, co: true, ...(typeof paJob === 'function' ? paJob(q) : paJob || {}) } : { san_sang: null, ap_dung: false, co: true }),
    '/jenkins/so-sanh': () => ({ bang: { 'order-svc': { PREPROD: { so: 4, kq: 'SUCCESS', sha: 'p1', rc: 'rc-1' }, PROD: { so: 2, kq: 'SUCCESS', sha: 'p0', rc: 'rc-0' } } }, tt: {} }),
  };
  M.JIG.env = env;
  host = doc.createElement('div'); view.replaceChildren(host);
  M.JIG.screens.jenkins.render(host, { ws: { du_an: [] }, project: 'pay', envs: ['SIT', 'UAT', 'PREPROD'], sub: '' }); // AC-412: Project không khai PROD, tab PROD theo co
  await ngat(12); return host;
}
const writeBtns = () => [$('[data-trigger]'), ...['replay', 'helm', 'rebuild'].flatMap((a) => $$(`.jk-act [data-a=${a}]`))];

test('AC-373 Jenkins PROD chưa sẵn sàng (thieu, het_phien, tu_choi, loi): mọi nút ghi tắt, lý do là chữ trong callout pg-jenkins, Open Setup trỏ setup:prod:jenkins', async () => {
  for (const [tt, ma, why] of [['thieu', 'thieu_token', 'Jenkins PROD: no token. Add it in Setup › Connections.'], ['thieu', 'sai_dang', 'Jenkins PROD: the token must be userId:apiToken.'],
    ['het_phien', '401', 'Jenkins PROD: the token was rejected or has expired (401).'], ['tu_choi', '403', 'Jenkins PROD: this user has no access (403).'], ['loi', 'qua_gio', 'Jenkins PROD did not answer in time.']]) {
    await openProd(C1(tt, ma, why));
    const bs = writeBtns();
    assert.equal(bs.length, 5, 'Trigger, Replay, Retrigger Helm, Rebuild ×2');
    for (const b of bs) {
      assert.ok(b.hasAttribute('data-pg-tat') && b.disabled && b.getAttribute('aria-disabled') === 'true', `${tt}/${ma}: ${txt(b)} phải tắt`);
      assert.equal(b.getAttribute('aria-describedby'), 'pg-jenkins');
    }
    const note = $('#pg-jenkins');
    assert.ok(note && note.classList.contains('callout'), 'callout lý do trong DOM, không chỉ title');
    assert.ok(txt(note).includes(why), `${ma}: lý do ${why} — có ${txt(note)}`);
    assert.equal($('[data-pg-fix]', note).getAttribute('data-pg-fix'), 'setup:prod:jenkins');
    assert.equal(txt($('[data-pg-fix]', note)), 'Open Setup');
  }
  // gỡ disabled bằng tay rồi bấm: không gọi cầu, không mở hộp
  const rb = $('.jk-act [data-a=rebuild]'); rb.disabled = false;
  await click(rb);
  assert.equal(calls.filter((c) => c.u.startsWith('/jenkins/rebuild')).length, 0, 'Rebuild tắt: không đọc tham số, không gửi');
  assert.equal(modal(), null);
  const tg = $('[data-trigger]'); tg.disabled = false; tg.onclick(suKien('click', { target: tg })); await ngat();
  assert.equal(drawer(), null, 'Trigger tắt: không mở ngăn kéo');
});

test('AC-373 dang_kiem: nút tắt kèm «Checking access…», hỏi lại 1,5 giây; san_sang: nút bật; Refresh gửi moi=1; đọc lại 10 giây không bật lại nút đã tắt', async () => {
  let n = 0;
  await openProd(() => (++n < 2 ? C1('dang_kiem', null, 'Checking access…') : C1('san_sang', null, '')));
  assert.ok(writeBtns().every((b) => b.hasAttribute('data-pg-tat') && b.disabled), 'đang kiểm: tắt');
  assert.match(txt($('#pg-jenkins')), /Checking access to Jenkins PROD…/);
  await wait(1700); await ngat(12);
  assert.ok(n >= 2, 'hỏi lại /jenkins/quyen khi còn dang_kiem');
  assert.ok(writeBtns().every((b) => !b.hasAttribute('data-pg-tat') && !b.disabled), 'sẵn sàng: bật (200 thì không tắt vì token)');
  assert.equal($('#pg-jenkins'), null, 'sẵn sàng: không callout lý do');

  await openProd(C1('het_phien', '401', 'Jenkins PROD: the token was rejected or has expired (401).'));
  await host.querySelector('[data-refresh]').onclick(); await ngat(12);
  assert.ok(calls.some((c) => c.u === '/jenkins/quyen?env=PROD&moi=1'), 'Refresh: moi=1');
  assert.ok(writeBtns().every((b) => b.hasAttribute('data-pg-tat') && b.disabled), 'vẽ lại sau Refresh: vẫn tắt');
  answers['/jenkins/hang'] = (o, q) => ({ hang: PROD_ROWS(q.get('env')).map((r) => (r.repo === 'pay' ? { ...r, so: 4 } : r)), env: 'PROD', cum: CUM2, thieu: [] });
  await host.querySelector('[data-refresh]').onclick(); await ngat(12);
  assert.ok(writeBtns().every((b) => b.hasAttribute('data-pg-tat') && b.disabled), 'đọc lại có hàng đổi: nút đã tắt không bật lại');
});

test('AC-373 env nonprod không đọc /jenkins/quyen, không gate; PREPROD ở cụm prod gate như PROD; ngăn kéo Trigger tắt Check gate khi Jenkins PROD hỏng giữa chừng; Compare tắt promote', async () => {
  await openProd(C1('thieu', 'thieu_token', 'Jenkins PROD: no token.'), 'SIT');
  assert.equal(calls.filter((c) => c.u.startsWith('/jenkins/quyen?env=')).length, 0, 'SIT: không gọi C-PROD-1 (AC-412: chỉ /jenkins/quyen không env lấy co)');
  assert.ok(writeBtns().every((b) => !b.hasAttribute('data-pg-tat')), 'SIT: không gate');
  assert.equal($('#pg-jenkins'), null);
  await openProd(C1('thieu', 'thieu_token', 'Jenkins PROD: no token.'), 'PREPROD');
  assert.ok(writeBtns().every((b) => b.hasAttribute('data-pg-tat')), 'PREPROD uses PROD: gate');

  await openProd(C1('san_sang', null, ''));
  await click($('[data-trigger]')); await ngat(12);
  const dr = drawer(), row = $('.jk-trow[data-svc="order-svc"]', dr);
  row.querySelector('.check').checked = true; dr.querySelector('.drawer-body').onchange({ target: row.querySelector('.check') }); await ngat();
  assert.equal($('[data-plan]', dr).disabled, false);
  paSrc = C1('loi', 'khong_toi', 'Jenkins PROD cannot be reached. Check VPN or the network.');
  await host.querySelector('[data-refresh]').onclick(); await ngat(12);
  const plan = $('[data-plan]', dr);
  assert.ok(plan.disabled && plan.hasAttribute('data-pg-tat') && plan.getAttribute('aria-describedby') === 'jk-pg-dr', 'Check gate tắt');
  assert.match(txt($('#jk-pg-dr', dr)), /cannot be reached/);
  plan.disabled = false; plan.onclick(); await ngat();
  assert.equal(posts('/ke-hoach').length, 0, 'không dựng kế hoạch');

  await openProd(C1('tu_choi', '403', 'Jenkins PROD: this user has no access (403).'), 'PROD', 'compare'); await ngat(12);
  const pr = $('[data-promote]');
  assert.ok(pr && pr.hasAttribute('data-pg-tat') && pr.disabled, 'promote sang PROD tắt');
  assert.ok($('#pg-jenkins'), 'Compare cũng có callout lý do');
});

// ── AC-412 (D-80, FR-243, FR-246): tab PROD của màn Jenkins theo URL Jenkins PROD (/jenkins/quyen không env → co), không theo Project ──
async function openCo(co, { env = 'SIT', envs = ['SIT', 'PT', 'UAT', 'PREPROD'], store = {}, mode = 'builds', src = null } = {}) {
  for (const k of Object.keys(kho)) delete kho[k];
  Object.assign(kho, store);
  kho['jig-m-jk-mode'] = JSON.stringify(mode);
  doc.body.children.filter((x) => x !== view).forEach((x) => x.remove());
  calls = []; paSrc = src;
  answers = {
    '/jenkins/hang': (o, q) => ({ hang: q.get('env') === 'SIT' ? HANG.SIT() : PROD_ROWS(q.get('env')), env: q.get('env'), cum: q.get('env') === 'PROD' ? CUM2 : [{ cum: 'nonprod', url: 'https://jk', env: envs, not_set: false }], thieu: [] }),
    '/jenkins/quyen': (o, q) => (!q.has('env') ? (co === 'loi' ? { loi: 'Jig cannot be reached.' } : { co }) : q.get('env') === 'PROD' ? { san_sang: paSrc, ap_dung: true, co } : { san_sang: null, ap_dung: false, co }),
    '/jenkins/so-sanh': () => ({ bang: { 'order-svc': { SIT: { so: 4, kq: 'SUCCESS', sha: 's1', rc: '' }, PROD: { so: 2, kq: 'SUCCESS', sha: 'p0', rc: 'rc-0' } } }, tt: {} }),
  };
  M.JIG.env = env;
  host = doc.createElement('div'); view.replaceChildren(host);
  M.JIG.screens.jenkins.render(host, { ws: { du_an: [] }, project: 'pay', envs, sub: '' });
  await ngat(14); return host;
}
const tabs = () => $$('[data-env] button[data-env]').map((b) => b.getAttribute('data-env'));
const chon = () => ($('[data-env] button[aria-selected=true]') || { getAttribute: () => '' }).getAttribute('data-env');
const cot = () => $('.jk-mx-r.head').children.map(txt);
const hangGoi = (e) => calls.filter((c) => c.u.startsWith(`/jenkins/hang?env=${e}`)).length;

test('AC-412 không URL Jenkins PROD (co false): không tab PROD dù Project (ctx.envs) còn PROD hay cửa sổ nhớ PROD; không đọc PROD, không C-PROD-1; Compare không cột PROD', async () => {
  await openCo(false, { env: 'PROD', envs: ['SIT', 'PT', 'UAT', 'PREPROD', 'PROD'] });
  assert.ok(calls.some((c) => c.u === '/jenkins/quyen'), 'đọc cờ co lúc mở');
  assert.deepEqual(tabs(), ['SIT', 'PT', 'UAT', 'PREPROD'], 'không [data-env="PROD"]');
  assert.equal(chon(), 'SIT', 'về env thấp');
  assert.equal(hangGoi('PROD'), 0, 'không /jenkins/hang?env=PROD');
  assert.equal(calls.filter((c) => c.u.startsWith('/jenkins/quyen?env=')).length, 0, 'không C-PROD-1');
  await openCo(false, { mode: 'compare' }); await ngat(12);
  const head = cot();
  assert.deepEqual(head, ['Service', 'SIT', 'PT', 'UAT', 'PREPROD'], 'Compare không cột PROD');
  await openCo('loi');
  assert.ok(!tabs().includes('PROD'), 'đọc cờ lỗi: coi như chưa cấu hình');
});

test('AC-412 có URL (co true), Project không khai PROD: tab PROD cuối, mở màn không tự chọn PROD (D-71); bấm PROD đọc /jenkins/hang?env=PROD; Compare có cột PROD', async () => {
  await openCo(true, { store: { 'jig-env': JSON.stringify('PROD'), 'jig-m-env': JSON.stringify('PROD') } });
  assert.deepEqual(tabs(), ['SIT', 'PT', 'UAT', 'PREPROD', 'PROD'], 'tab PROD sau khi /jenkins/quyen về');
  assert.equal(chon(), 'SIT', 'env nhớ lâu dài là PROD: màn vẫn mở ở env thấp');
  assert.equal(hangGoi('PROD'), 0, 'chưa đọc PROD khi chưa bấm');
  await click($('[data-env] button[data-env="PROD"]')); await ngat(12);
  assert.equal(chon(), 'PROD');
  assert.ok(hangGoi('PROD') >= 1, 'bấm PROD: đọc bảng PROD');
  assert.ok(calls.some((c) => c.u.startsWith('/jenkins/quyen?env=PROD')), 'tab PROD: C-PROD-1 cho nút ghi');
  await openCo(true, { mode: 'compare' }); await ngat(12);
  assert.deepEqual(cot(), ['Service', 'SIT', 'PT', 'UAT', 'PREPROD', 'PROD'], 'Compare có cột PROD');
});

test('AC-412 có URL, cửa sổ đã chọn PROD: giữ PROD (một lần đọc, không đọc thừa env thấp); token 401: tab PROD có, mọi nút ghi tắt kèm callout pg-jenkins', async () => {
  await openCo(true, { env: 'PROD', src: C1('het_phien', '401', 'Jenkins PROD: the token was rejected or has expired (401).') });
  assert.equal(chon(), 'PROD', 'PROD đã chọn trong cửa sổ được khôi phục khi cờ về');
  assert.equal(calls.filter((c) => c.u.startsWith('/jenkins/hang?')).length, 1, 'chỉ một lượt đọc bảng (PROD), setProd không gọi load thêm');
  assert.equal(hangGoi('SIT'), 0);
  const bs = writeBtns();
  assert.equal(bs.length, 5);
  for (const b of bs) assert.ok(b.disabled && b.hasAttribute('data-pg-tat') && b.getAttribute('aria-describedby') === 'pg-jenkins', `${txt(b)} phải tắt`);
  assert.match(txt($('#pg-jenkins')), /rejected or has expired \(401\)/);
});

// ── AC-375 (FR-235, D-77): không còn phiên PROD ở màn Jenkins. Nút bật (C-PROD-1 san_sang) thì bấm, gõ PROD và mã là gửi; nhãn Activity cũ ──
test('AC-375 PROD sẵn sàng: Rebuild bấm được, gõ PROD và mã là POST /jenkins/rebuild; không có «Sign in to PROD» ở đâu trên màn', async () => {
  await openProd(C1('san_sang', null, ''));
  answers['/jenkins/rebuild/tham-so'] = () => ({ params: ['IMAGE_TAG=', 'RC_TAG=v1-pay', 'GIT_TAG='], khac: [], giong: true, env: 'PROD', repo: 'pay' });
  answers['/jenkins/rebuild'] = () => ({ viec: 'V7', env: 'PROD', repo: 'pay' });
  answers['/viec/V7'] = () => ({ trang_thai: 'cho_duyet', log: '', build: ['https://jk/job/PROD/job/pay/4/'], env: 'PROD', repo: ['pay'] });
  const rb = $('.jk-row[data-k="|pay"] [data-a=rebuild]') || $$('.jk-act [data-a=rebuild]').find((b) => /pay/.test(b.closest('.jk-row')?.getAttribute('data-k') || ''));
  assert.ok(rb && !rb.disabled && !rb.hasAttribute('data-pg-tat'), 'Rebuild ở PROD bật khi Jenkins PROD sẵn sàng');
  await click(rb); await ngat(12);
  const g = modal();
  assert.ok(g, 'mở hộp guard, không hộp đăng nhập PROD');
  const b = $$('.modal-foot .btn', g)[1], e = $('[data-e]', g), c = $('[data-c]', g);
  assert.ok(e && c, 'PROD: gõ tên env và mã');
  typeIn(g, c, 'abc');
  assert.equal(b.disabled, true, 'chưa gõ PROD thì khoá');
  typeIn(g, e, 'PROD');
  assert.equal(b.disabled, false);
  await click(b); await ngat(12);
  assert.deepEqual(posts('/jenkins/rebuild')[0]?.body, { url: 'https://jk/job/PROD/job/pay/3/', xac_nhan: 'PROD', ma_xn: 'abc' });
  assert.ok(!calls.some((c) => /phien-prod/.test(c.u)), 'không gọi đường phiên PROD');
  assert.ok(!/Sign in to PROD/.test(txt(doc.body)), 'không còn chữ Sign in to PROD');
});

test('AC-375 (AC-389 phần Jenkins) Activity: dòng cũ prod-sign-in, prod-sign-out ghi «PROD sign-in (old)», «PROD sign-out (old)»; bộ lọc Action cùng nhãn', async () => {
  await open('SIT', { 'jig-m-jk-mode': '"history"' });
  answers['/nhat-ky'] = () => ({ dong: [{ luc: '2026-12-01 09:00:00', du_an: 'pay', thao_tac: 'prod-sign-in', ket_qua: 'ok', env: 'PROD', repo: '', doi_tuong: '', ref: '', gate: '' },
    { luc: '2026-12-01 10:00:00', du_an: 'pay', thao_tac: 'prod-sign-out', ket_qua: 'ok', env: 'PROD', repo: '', doi_tuong: '', ref: '', gate: '' }], tong: 2, du_an: [{ ma: 'pay', ten: 'Pay Core' }], env: ['PROD'], repo: [] });
  await $('[data-nk-moi]').onclick(); await ngat(12);
  const rows = $$('.jk-hist-g').filter((r) => !r.classList.contains('head'));
  assert.deepEqual(rows.slice(0, 2).map((r) => txt(r.children[2])), ['PROD sign-in (old)', 'PROD sign-out (old)']);
  const opts = $$('[data-h="thao_tac"] option').map(txt);
  assert.ok(opts.includes('PROD sign-in (old)') && !opts.some((t) => /Sign in to PROD|Sign out of PROD/.test(t)), opts);
});

// ── AC-605 (C-PROD-2, D-112, FR-235): nút ghi, ô Replay, drawer Trigger theo quyền từng job (/jenkins/quyen → job, đệm ở cầu, kiểm nền) ──
const NO_BUILD = 'Your Jenkins PROD user cannot build this job.', NO_REPLAY = 'Jenkins PROD refused to replay this job for your account (403).';
const JOB3 = {
  'order-svc': { quyen: { build: true, replay: false }, ly_do: { build: '', replay: NO_REPLAY } }, // A: có Build, Replay đã học 403
  ledger: { quyen: { build: false, replay: false }, ly_do: { build: NO_BUILD, replay: NO_BUILD } }, // B: không Build
  pay: { quyen: { build: true, replay: true }, ly_do: { build: '', replay: '' } },
  // web: không có trong job (C: chưa đọc được) → null
};
const actBtn = (repo, a) => $(`.jk-row[data-k="|${repo}"] [data-a=${a}]`);
const whyOf = (b) => { const id = b && b.getAttribute('aria-describedby'); return id ? $('#' + id, doc.body) : null; };

test('AC-605 quyền theo job: false tắt nút kèm lý do là chữ cạnh nút (không chỉ title); null bật kèm «Permission not checked»; ô Replay của job không có quyền tắt', async () => {
  await openProd(C1('san_sang', null, ''), 'PROD', 'builds', { job: JOB3, duong: 'A', quyen_luc: 1, kiem_quyen: false });
  const rp = actBtn('order-svc', 'replay');
  assert.ok(rp.disabled && rp.hasAttribute('data-pg-tat') && rp.getAttribute('aria-disabled') === 'true', 'order-svc replay=false: Replay tắt');
  const w = whyOf(rp);
  assert.ok(w && w.classList.contains('pg-why') && txt(w) === NO_REPLAY, 'lý do 403 là chữ .pg-why trỏ bằng aria-describedby: ' + txt(w));
  assert.ok(w.parentNode === rp.parentNode && rp.parentNode.classList.contains('jk-pgw'), 'lý do nằm ngay cạnh nút');
  assert.ok(!(rp.getAttribute('title') || '').includes('refused') && !(rp.getAttribute('data-tip') || '').includes('refused'), 'lý do không nằm trong title');
  const hm = actBtn('ledger', 'helm');
  assert.ok(hm.disabled && hm.hasAttribute('data-pg-tat'), 'ledger build=false: Retrigger Helm tắt');
  assert.equal(txt(whyOf(hm)), NO_BUILD);
  const ok = actBtn('pay', 'rebuild');
  assert.ok(!ok.disabled && !ok.hasAttribute('data-pg-tat') && !ok.hasAttribute('aria-describedby'), 'pay build=true: Rebuild bật, không lý do');
  const c = actBtn('web', 'rebuild');
  assert.ok(!c.disabled && !c.hasAttribute('data-pg-tat'), 'web null: Rebuild BẬT');
  assert.equal(txt(whyOf(c)), 'Permission not checked');
  assert.ok(whyOf(c).classList.contains('pg-chua'));
  assert.equal($('#pg-jenkins'), null, 'nguồn sẵn sàng: không callout nguồn');
  const ck = $('.jk-row[data-k="|order-svc"] [data-rsel]');
  assert.ok(ck && ck.disabled && ck.hasAttribute('data-pg-tat') && !ck.checked, 'ô chọn Replay của order-svc tắt');
  assert.equal(ck.getAttribute('aria-describedby'), rp.getAttribute('aria-describedby'));
  await click($('[data-rall]'));
  assert.equal(txt($('[data-rgo]')), 'Replay selected…', 'Select all không chọn job không có quyền Replay');
  rp.disabled = false;
  await click(rp);
  assert.equal(posts('/jenkins/replay/ke-hoach').length, 0, 'gỡ disabled cũng không tới handler (data-pg-tat)');
});

test('AC-605 drawer Trigger: ô service build=false tắt kèm lý do dưới tên, Select all bỏ qua; null bật kèm «Permission not checked»', async () => {
  await openProd(C1('san_sang', null, ''), 'PROD', 'builds', { job: JOB3, kiem_quyen: false });
  await click($('[data-trigger]')); await ngat(12);
  const dr = drawer(), row = (s) => $(`.jk-trow[data-svc="${s}"]`, dr), ck = (s) => row(s).querySelector('.check');
  assert.ok(ck('ledger').disabled && ck('ledger').hasAttribute('data-pg-tat'), 'ledger không Build: ô tắt');
  const w = $('#' + ck('ledger').getAttribute('aria-describedby'), dr);
  assert.ok(w && w.classList.contains('pg-why') && txt(w) === NO_BUILD && txt(row('ledger')).includes(NO_BUILD), 'lý do là chữ trong dòng');
  assert.ok(!ck('web').disabled, 'web null: ô bật');
  assert.equal(txt($('#' + ck('web').getAttribute('aria-describedby'), dr)), 'Permission not checked');
  assert.ok(!ck('order-svc').disabled && !ck('order-svc').hasAttribute('aria-describedby'), 'order-svc có Build: bật, không lý do');
  $('[data-tall]', dr).onclick(); await ngat();
  assert.ok(!ck('ledger').checked && ck('order-svc').checked && ck('web').checked, 'Select all bỏ ledger');
  assert.equal(txt($('[data-tn]', dr)), `${$$('.jk-trow', dr).length - 1} selected`);
});

test('AC-605 lần đầu mở PROD: cầu chưa có quyền (kiem_quyen) → nút bật kèm «not checked», hỏi lại 1,5 giây; quyền về (B học 403) → nút B tắt', async () => {
  let n = 0;
  await openProd(C1('san_sang', null, ''), 'PROD', 'builds', () => (++n < 2 ? { job: {}, kiem_quyen: true }
    : { job: { ledger: { quyen: { build: false, replay: null }, ly_do: { build: 'Jenkins PROD refused to build this job for your account (403).' } } }, kiem_quyen: false }));
  const hm = actBtn('ledger', 'helm');
  assert.ok(!hm.disabled && txt(whyOf(hm)) === 'Permission not checked', 'chưa có quyền: bật kèm «Permission not checked»');
  await wait(1700); await ngat(12);
  assert.ok(n >= 2, 'kiem_quyen: hỏi lại /jenkins/quyen');
  const b = actBtn('ledger', 'helm');
  assert.ok(b.disabled && b.hasAttribute('data-pg-tat'), 'quyền về: ledger tắt');
  assert.match(txt(whyOf(b)), /refused to build this job .*403/);
  const k = n; await wait(1700); await ngat(4);
  assert.equal(n, k, 'kiem_quyen false: thôi hỏi lại');
});

test('Theme Frost (J-F1 đến J-F6, PRD theme Frost 2026-12-14): luật frost chỉ dưới html[data-theme="frost"]; jkPop giữ lớp và .45s, thêm jkPopFr; ô đếm frost bỏ qua khung xương; .jk-list không overflow:hidden', () => {
  const css = fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const frost = css.split('\n').filter((l) => l.includes('data-theme'));
  assert.ok(frost.length >= 4, 'có khối frost');
  for (const l of frost) for (const s of l.slice(0, l.indexOf('{')).split(/,(?![^(]*\))/)) assert.match(s.trim(), /^html\[data-theme="frost"\] \.jk-/, 'chỉ dưới frost, tiền tố .jk-: ' + s);
  // J-F1: jkPop giữ nguyên (Midnight), Frost chạy thêm jkPopFr cùng thời lượng (màu của ô + quầng); keyframe của prototype không bị khai lại
  assert.ok(css.includes('.jk-pop{animation:jkPop .45s var(--ease-spring)}'));
  assert.ok(frost.some((l) => l.includes('.jk-pop{animation:jkPop .45s var(--ease-spring),jkPopFr .45s var(--ease-spring)}')));
  assert.equal((css.match(/@keyframes jkPop\{/g) || []).length, 1);
  assert.match(css, /@keyframes jkPopFr\{40%\{color:var\(--c,var\(--accent\)\);text-shadow:/);
  // J-F4: gradient, bóng KPI không áp lên ô khung xương (shimmer tách khỏi nền)
  for (const l of frost.filter((x) => /\.jk-stat[^{]*\{[^}]*(background|box-shadow)/.test(x))) assert.ok(l.includes(':not(:has(.skel))'), l);
  // J-F3: thẻ danh sách không cắt popover pod; J-F2: không khai lại lớp chung (stepper, chip đọc) dưới frost
  assert.ok(!/\.jk-list[^{]*\{[^}]*overflow:\s*hidden/.test(css));
  for (const k of ['.jk-live', '.jk-step', '.jk-steps', '.jk-ring']) assert.ok(!frost.some((l) => l.includes(k)), k);
  // J-F6: hàng mới (Replay/Helm) cũng đổi trạng thái ở lượt đọc kế: jkNew thắng jkFlash
  assert.ok(css.includes('.jk-new.jk-flash{animation:jkNew 1.4s var(--ease) both}'));
  assert.ok(css.indexOf('.jk-new.jk-flash{') > css.indexOf('.jk-flash{animation:jkFlash'));
});

test('V2-JK (Frost giống zip, Authority 2026-12-15): KPI viền trạng thái, bảng vừa cột 1088, pod tròn 20, không quầng thừa, logo Sonar/Helm theo theme', () => {
  const css = fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const frost = css.split('\n').filter((l) => l.includes('data-theme'));
  const co = (re, m) => assert.ok(frost.some((l) => re.test(l)), m);
  // J2: Running viền trung tính (zip), Failed/Success/Waiting 25 %, All tím --fr-hi-border
  assert.ok(!frost.some((l) => /\.jk-stat:is\([^)]*\.run/.test(l)), 'J2 .run không trong luật viền màu');
  co(/\.jk-stat:is\(\.warn,\.err,\.ok\)\{border-color:color-mix\(in srgb,var\(--c\) 25%,transparent\)\}/, 'J2');
  co(/\.jk-stat:where\(:not\(\.run,\.warn,\.err,\.ok\)\)\{border-color:var\(--fr-hi-border\)\}/, 'J2 All');
  co(/\.jk-stat-ic\{width:40px;height:40px/, 'J1 ô icon 40');
  // bảng vừa cột nội dung 1088 (thẻ 1086 trong viền, hàng đệm 16×2, khoảng cột 12): cột cố định + 1fr tối thiểu 0
  for (const sel of ['.jk-grid{', '.jk-grid.jk-multi{']) {
    const l = frost.find((x) => x.includes(sel)); assert.ok(l, sel);
    const cols = /grid-template-columns:([^;}]*)/.exec(l)[1].trim().split(/\s+(?![^(]*\))/);
    const px = cols.reduce((n, c) => n + (/^\d+px$/.test(c) ? parseInt(c, 10) : /^minmax\((\d+)px/.test(c) ? parseInt(/^minmax\((\d+)px/.exec(c)[1], 10) : 0), 0);
    assert.ok(px + (cols.length - 1) * 12 <= 1086 - 32, `${sel} ${px} + khoảng cột vượt 1054`);
  }
  co(/\.jk-si\.err\{[^}]*box-shadow:none\}/, 'J10 icon lỗi không quầng (bộ icon trạng thái = ô stepper Frost, jenkins_frost_icon.test.cjs)');
  co(/\.jk-fix:hover\{box-shadow:none/, 'nút sửa không quầng khi rê');
  co(/\.jk-ab\{width:20px;height:20px;border-radius:50%/, 'J13 pod tròn 20');
  co(/\.jk-agpop\{[^}]*border-radius:24px/, 'J14');
  // J7: Midnight giữ DOM (brandTheo ra brand() cũ), đổi theme thay tại chỗ
  const js = fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.js'), 'utf8');
  assert.match(js, /addEventListener\?\.\('jig-theme'/);
});

// AC-684 (D-F1, D-F5): đồng hồ giả (mock.timers: setInterval, setTimeout, Date). Đọc lại bảng đúng ở 45 s; tip dựng từ POLL;
// màn Jenkins ẩn (đang ở màn SSH: host còn trong DOM, getClientRects rỗng) thì 30 s không /jenkins/argo, không /jenkins/hang; hiện lại thì đọc Argo trong ≤ 30 s (ARGO_MS).
// Màn hiện, có build vừa success chờ Argo: /jenkins/argo kế tiếp không trước 30 s, có ở 31 s.
test('AC-684 Jenkins đọc lại bảng mỗi 45 s (không trước 45 s, có ở 46 s); tip «every 45 s»; Argo mỗi 30 s; màn ẩn thì argoTick không đọc /jenkins/argo', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.now() });
  await open('SIT');
  const tip = $('.jk-live').getAttribute('data-tip');
  assert.equal(tip, 'Jig reads build status from Jenkins every 45 s');
  assert.ok(!/\b10 s\b/.test(tip), tip);
  const hang = () => calls.filter((c) => c.u.startsWith('/jenkins/hang?env=SIT')).length;
  const argo = () => calls.filter((c) => c.u.startsWith('/jenkins/argo?')).length;
  const tick = async (s) => { for (let i = 0; i < s; i++) { t.mock.timers.tick(1000); await ngat(); } };
  assert.equal(hang(), 1, 'mở màn: một lượt đọc');
  const ag0 = argo();
  assert.ok(ag0 >= 1, 'api-gw vừa success: đang theo Argo (đọc ngay khi mở)');
  await tick(29);
  assert.equal(argo(), ag0, 'màn hiện: không /jenkins/argo trước 30 s');
  await tick(2);
  assert.equal(argo(), ag0 + 1, 'màn hiện: tới 31 s có đúng một /jenkins/argo');
  await tick(13);
  assert.equal(hang(), 1, 'trước 45 s không đọc lại bảng');
  await tick(2);
  assert.equal(hang(), 2, 'tới 46 s đã đọc lại đúng một lần');
  // sang màn SSH: màn Jenkins ẩn (còn trong DOM)
  const a0 = argo(), h0 = hang();
  host.getClientRects = () => [];
  await tick(30);
  assert.equal(argo(), a0, 'màn ẩn 30 s: không /jenkins/argo');
  assert.equal(hang(), h0, 'màn ẩn: poller không đọc bảng');
  delete host.getClientRects;
  await tick(30);
  assert.ok(argo() > a0, 'quay lại Jenkins: đọc Argo trong ≤ 30 s');
  view.replaceChildren(); await ngat();
});

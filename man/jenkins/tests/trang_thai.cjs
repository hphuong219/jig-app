// man/jenkins/tests/trang_thai.cjs — trạng thái P4 của màn Jenkins cho tests/proto/chay.cjs (make do-1-1 MAN=jenkins TRANG_THAI=<tên>), PRD Midnight §8:
// Latest builds ở SIT và UAT (chạy, chờ, hỏng Sonar, hỏng Helm), Why failed mở, kế hoạch Replay, guard, Compare, drawer Trigger hai bước, drawer log, rỗng do lọc.
// Bên prototype: bấm như người dùng (workspace EduAI mặc định, dữ liệu giả của prototype). Bên app: cầu thử của do_1_1.sh chỉ có đồ giả tối thiểu (không wfapi),
// nên hook chặn các đường đọc của màn (page.route) và trả dữ liệu cùng loại với prototype: 18 repo của EduAI, env SIT PT UAT PREPROD, cùng tập trạng thái
// (dữ liệu, không phải chữ tĩnh: so.py chỉ so chữ có nguyên văn trong mã nguồn). Đường ghi (/jenkins/replay, /chay…) không bao giờ được gọi ở đây.
const NOW = Date.now(), MIN = 60000;
const SVC = [['ai-store', 'api'], ['assignment-practice', 'api'], ['bff-master-workshop', 'api'], ['bff-platform-console', 'api'], ['bff-workshop', 'api'], ['classroom-session', 'api'],
  ['eaw-conversation', 'api'], ['eaw-notification', 'api'], ['eaw-payment', 'api'], ['file-management', 'api'], ['identity-workspace', 'api'], ['learning-insights', 'api'],
  ['lesson-authoring', 'api'], ['organization-seats', 'api'], ['platform-operations', 'api'], ['master-workshop-web', 'web'], ['platform-console', 'web'], ['workshop-web', 'web']];
const ENVS = ['SIT', 'PT', 'UAT', 'PREPROD'];
const API_ST = ['Checkout', 'Build', 'Unit Test', 'SonarQube', 'Security Scans', 'Docker Push', 'Approval', 'Helm Deploy'];
const tag = (i, e) => `v1.${8 + (i % 5)}.${({ SIT: 3, PT: 2, UAT: 1, PREPROD: 0 }[e] ?? 0) + (i % 3)}-${(0x7a3f1 + i * 977).toString(16).slice(0, 7)}`;
const URL0 = 'http://jenkins.gia.invalid/job/AEH/job/eduai/job/';
function steps(e, upto, st) {
  const appr = e !== 'SIT';
  const i = upto ? API_ST.indexOf(upto) : API_ST.length;
  return API_ST.map((n, k) => ({ n, st: n === 'Approval' && !appr ? 'na' : k < i ? 'done' : k === i ? st : 'todo', ms: 20000 }));
}
// Kịch bản theo env như seedData của prototype: chạy, chờ (env có Approval), hỏng sonar, helm, sonar, test, rejected; còn lại success
function rows(e) {
  const appr = e !== 'SIT';
  const plan = ['run', 'run', 'run', ...(appr ? ['wait', 'wait', 'wait'] : []), 'f:SonarQube', 'f:Helm Deploy', 'f:SonarQube', 'f:Unit Test', ...(appr ? ['rej'] : [])];
  return SVC.map(([repo, nhom], i) => {
    const kind = plan[i] || 'ok', so = 120 + ((i * 37) % 880), base = { repo, nhom, so, url: `${URL0}${e}/job/${repo}/${so}/`, tag: tag(i, e), luc: NOW - (i + 2) * 7 * MIN, ms: 312000, uoc: 480000, ai: i % 3 ? 'Cong Nguyen' : 'Khoa Le Van', ai_id: i % 3 ? 'congnt' : 'khoalv', dau: null, hong: null, cho_tu: null, tu_choi: '', bo: nhom === 'web' ? ['SonarQube'] : ['Security Scans'] };
    if (kind === 'run') { const at = ['Build', 'SonarQube', 'Docker Push'][i % 3]; return { ...base, tt: 'running', kq: 'BUILDING', buoc: steps(e, at, 'run'), cur: API_ST.indexOf(at), ms: null, luc: NOW - (90 + i * 20) * 1000 }; }
    if (kind === 'wait') return { ...base, tt: 'waiting', kq: 'BUILDING', buoc: steps(e, 'Approval', 'wait'), cur: 6, cho_tu: NOW - (5 + i) * MIN };
    if (kind === 'rej') return { ...base, tt: 'rejected', kq: 'ABORTED', buoc: steps(e, 'Approval', 'rej'), cur: 6, tu_choi: 'Thu Tran' };
    if (kind.startsWith('f:')) { const at = kind.slice(2); const sonar = at === 'SonarQube'; return { ...base, tt: 'failed', kq: 'FAILURE', buoc: steps(e, at, 'fail'), cur: API_ST.indexOf(at), hong: { n: at, loai: sonar ? 'sonar' : at === 'Helm Deploy' ? 'helm' : 'test', sua: sonar ? 'replay' : at === 'Helm Deploy' ? 'helm' : 'rebuild' } }; }
    return { ...base, tt: 'success', kq: 'SUCCESS', buoc: steps(e, null), cur: 7, luc: NOW - (i + 2) * 2 * 60 * MIN }; // build xong lâu: N h ago, N d ago như prototype
  });
}
// AC-652 (FR-302): hàng dài như CFM thật (14 stage có skip, 9 stage) cạnh hàng 8 stage của prototype. KHÔNG dùng cho phép so 1:1 (prototype không có hàng này):
// man/jenkins/tests/jenkins_cot_pipeline.test.cjs dùng trên DOM giả; đo thật trên Mac thì trả dai(env) cho /jenkins/hang (xem đầu tệp test đó).
const ST14 = ['Checkout', 'Prepare', 'Build', 'Unit Test', 'SonarQube', 'Quality Gate', 'Trivy FS', 'Docker Build', 'Trivy Image', 'Docker Push', 'Approval', 'Helm Lint', 'Helm Deploy', 'Smoke Test'];
const ST9 = ['Checkout', 'Install', 'Lint', 'Build', 'SonarQube', 'Docker Build', 'Docker Push', 'Approval', 'Helm Deploy'];
function dai(e) {
  const base = (repo, nhom, so) => ({ repo, nhom, so, url: `${URL0}${e}/job/${repo}/${so}/`, tag: tag(so, e), ms: 312000, uoc: 480000, ai: 'Khoa Le Van', ai_id: 'khoalv', dau: null, hong: null, cho_tu: null, tu_choi: '', bo: [nhom === 'web' ? 'SonarQube' : 'Security Scans'] });
  const b14 = ST14.map((n, k) => ({ n, st: n === 'Approval' && e === 'SIT' ? 'na' : ['Trivy FS', 'Trivy Image'].includes(n) ? 'skip' : k < 9 ? 'done' : k === 9 ? 'run' : 'todo', ms: 20000 }));
  const b9 = ST9.map((n, k) => ({ n, st: n === 'Approval' && e === 'SIT' ? 'na' : k < 4 ? 'done' : k === 4 ? 'fail' : 'todo', ms: 20000 }));
  return [
    { ...base('cfm-core-api', 'api', 301), tt: 'running', kq: 'BUILDING', buoc: b14, cur: 9, ms: null, luc: NOW - 120000 },
    { ...base('marketplace-web', 'web', 77), tt: 'failed', kq: 'FAILURE', buoc: b9, cur: 4, luc: NOW - 9 * MIN, hong: { n: 'SonarQube', loai: 'sonar', sua: 'replay' } },
    { ...rows(e)[17], luc: NOW - 30 * MIN },
  ];
}
const bang = () => Object.fromEntries(SVC.map(([repo], i) => [repo, Object.fromEntries(ENVS.map((e) => { const r = rows(e)[i]; return [e, { so: r.so, kq: r.kq, sha: r.tag, rc: '', url: r.url }]; }))]));
// cùng giá trị với WHY.lcov của prototype (dữ liệu mẫu, L3) để phép so chỉ còn khác ở khuôn
const tt = () => Object.fromEntries(SVC.map(([repo], i) => [repo, Object.fromEntries(ENVS.map((e) => [e, rows(e)[i].tt]))]));
const WHY = { url: '', env: 'SIT', repo: 'x', so: 1, kq: 'FAILURE', stage: 'SonarQube', loai: 'lcov', nguyen_nhan: 'sonarScan: expected a non-empty readable LCOV report',
  gach: ['coverage/lcov.info is missing or empty — the test step wrote no coverage', 'SonarQube cannot compute the Quality Gate without coverage'],
  dong: [{ chu: '[sonar] Sensor JavaScript/TypeScript LCOV Coverage', loi: false }, { chu: 'ERROR: sonarScan: expected a non-empty readable LCOV report at coverage/lcov.info', loi: true }, { chu: 'ERROR: script returned exit code 1', loi: false }, { chu: 'Finished: FAILURE', loi: false }] };
const NHOM = Object.fromEntries(SVC);
const DIFF = (repo, web) => (web ? [[' ', "stage('Build') { … }"], [' ', "stage('SonarQube') {"], ['+', '    when { expression { false } }'], [' ', '     steps {'], [' ', `      sonarScan(projectKey: '${repo}')`]]
  : [[' ', "stage('Unit Test') { … }"], [' ', "stage('Security Scans') {"], ['+', '    when { expression { false } }'], [' ', '     parallel {'], [' ', `      stage('SonarQube') { sonarScan(projectKey: '${repo}') }`], [' ', `      stage('Trivy') { trivyScan(image: "${repo}:\${IMAGE_TAG}") }`]]);
const PLAN = (urls) => ({ ma: 'plan-probe', env: 'SIT', kieu: 'replay', co_ma: true, muc: urls.map((u) => { const m = /job\/([^/]+)\/(\d+)\/$/.exec(u) || []; const web = NHOM[m[1]] === 'web'; return { url: u, repo: m[1], so: +m[2], web, bo: [web ? 'SonarQube' : 'Security Scans'], tiep: +m[2] + 2, moi_hon: web ? null : +m[2] + 1, diff: DIFF(m[1], web) }; }) });

const LOG = '[Pipeline] stage { (Checkout) }\n09:00:04 Checkout finished in 4s\n[Pipeline] stage { (Build) }\n09:00:13 Build finished in 9s\n';
// ── Dữ liệu mẫu của prototype cho bên app (như man/cho/tests/trang_thai.cjs) ──
// Mở prototype ở một trang phụ cùng trình duyệt đo (URL prototype là tham số đầu của chay.cjs) và chạy seedData của prototype/screens/jenkins.js trong
// chính engine đó (rng, hash, plan, sort theo r() chép nguyên văn; sort với hàm so ngẫu nhiên phụ thuộc engine nên phải chạy trong WebKit, không chạy ở Node).
// Mỗi env có đúng repo, số build, tag, người trigger, trạng thái, stage hỏng, build mới hơn như bên prototype thấy. Đây là dữ liệu (L3), không phải chữ tĩnh.
// Không có URL prototype (vd so_dom.cjs): dùng rows(), bang(), tt() tĩnh ở trên.
const PROTO = /^https?:\/\//.test(String(process.argv[2] || '')) ? String(process.argv[2]).replace(/\/$/, '') : '';
const P_STEPS = [['checkout', 'Checkout', 4], ['build', 'Build', 9], ['test', 'Unit Test', 7], ['sonar', 'SonarQube', 7], ['scan', 'Security Scans', 6], ['push', 'Docker Push', 5], ['approval', 'Approval', 0], ['helm', 'Helm Deploy', 9]];
function seedInPage(steps) {
  /* eslint-disable */
  const STEPS = steps.map(([k, n, dur]) => ({ k, n, dur }));
  const IX = Object.fromEntries(STEPS.map((s, i) => [s.k, i]));
  const APPR = new Set(['UAT', 'PREPROD', 'PROD']);
  const DATA = {};
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const svcOf = ws => window.MOCK.services;
  const mkSteps = env => STEPS.map(s => ({ st: s.k === 'approval' && !APPR.has(env) ? 'na' : 'todo' }));
  function seedData(ws, env) {
    const key = ws.id + '/' + env; if (DATA[key]) return DATA[key];
    const r = rng(hash(key)), now = Date.now(), ppl = window.MOCK.people, svcs = svcOf(ws);
    const order = svcs.map((_, i) => i).sort(() => r() - .5);
    const big = svcs.length >= 12, pe = ws.envs[ws.envs.indexOf(env) - 1];
    const plan = [...Array(big ? 3 : 2).fill('run'), ...Array(big ? 3 : 2).fill('wait'), 'f:sonar', 'f:helm', 'f:sonar', ...(big ? ['f:test', 'rej'] : [])];
    const jobs = svcs.map((s, i) => {
      let kind = plan[order.indexOf(i)] || 'ok';
      if (!APPR.has(env) && (kind === 'wait' || kind === 'rej')) kind = 'ok';
      const j = { env, wsId: ws.id, id: 120 + Math.floor(r() * 880), svc: s.name, group: s.group, tag: pe && r() < .65 ? seedData(ws, pe).jobs[i].tag : window.MOCK.tag(i, env), by: ppl[Math.floor(r() * ppl.length)], steps: mkSteps(env), cur: 0, left: 0, el: 0, failAt: -1, note: '' };
      if (order.indexOf(i) % 3 === 0) j.by = ppl[0];
      const done = n => { for (let k = 0; k < n; k++) if (j.steps[k].st !== 'na') j.steps[k].st = 'done'; };
      if (kind === 'run') {
        const c = [1, 3, 5][order.indexOf(i)];
        done(c); j.cur = c; j.steps[c].st = 'run'; j.left = Math.ceil(STEPS[c].dur * (.4 + r() * .5)); j.el = 60 + Math.floor(r() * 200); j.status = 'running';
        if (c === 1) j.failAt = IX.sonar;
        j.at = now - j.el * 1000;
      } else if (kind === 'wait') {
        done(IX.approval); j.cur = IX.approval; j.steps[IX.approval].st = 'wait'; j.status = 'waiting'; j.el = 300 + Math.floor(r() * 240);
        j.since = now - (3 + r() * 40) * 60000; j.at = j.since - j.el * 1000;
      } else if (kind.startsWith('f:')) {
        const at = IX[kind.slice(2)]; done(at); if (kind === 'f:sonar' && r() < .5) j.newer = j.id + 1 + Math.floor(r() * 2);
        j.steps[at].st = 'fail'; j.cur = at; j.status = 'failed'; j.el = 200 + Math.floor(r() * 400);
        j.at = now - (8 + r() * 150) * 60000;
      } else if (kind === 'rej') {
        done(IX.approval); j.steps[IX.approval].st = 'rej'; j.cur = IX.approval; j.status = 'rejected'; j.el = 420; j.note = ppl[2].name; j.at = now - (90 + r() * 200) * 60000;
      } else {
        done(STEPS.length); j.status = 'success'; j.el = 480 + Math.floor(r() * 300); j.at = now - (60 + r() * 4000) * 60000;
      }
      return j;
    });
    return (DATA[key] = { ws, env, jobs });
  }
  /* eslint-enable */
  const ws = window.MOCK.workspaces.find((w) => w.id === 'eduai') || window.MOCK.workspaces[0];
  const out = {};
  for (const e of ws.envs) out[e] = seedData(ws, e).jobs.map((j) => ({ id: j.id, svc: j.svc, group: j.group, tag: j.tag, by: { name: j.by.name, handle: j.by.handle }, st: j.steps.map((x) => x.st), cur: j.cur, el: j.el, at: j.at, since: j.since || null, status: j.status, note: j.note, newer: j.newer || null }));
  return { envs: ws.envs, ns: ws.smTag, jobs: out };
}
async function protoSeed(page) {
  if (!PROTO) return null;
  const p = await page.context().newPage();
  try {
    await p.goto(PROTO + '/index.html#cho', { waitUntil: 'load', timeout: 30000 });
    await p.waitForFunction(() => !!(window.MOCK && window.MOCK.services), null, { timeout: 10000 });
    return await p.evaluate(seedInPage, P_STEPS);
  } finally {
    await p.close();
  }
}
// Lỗi mẫu theo stage hỏng (WHY của prototype, dữ liệu mẫu L3): {svc} {tag} {ns} điền như fill() của prototype
const P_WHY = {
  lcov: ['sonarScan: expected a non-empty readable LCOV report', ['coverage/lcov.info is missing or empty — the test step wrote no coverage', 'SonarQube cannot compute the Quality Gate without coverage'],
    ['[sonar] Sensor JavaScript/TypeScript LCOV Coverage', '!ERROR: sonarScan: expected a non-empty readable LCOV report at coverage/lcov.info', 'ERROR: script returned exit code 1', 'Finished: FAILURE']],
  sonar: ['SonarQube Quality Gate failed', ['Coverage on new code 61.4% (required ≥ 80%)', '2 new critical code smells in src/session/session.service.ts'],
    ['[sonar] ANALYSIS SUCCESSFUL, you can find the results at https://sonar.internal/dashboard?id={svc}', '[sonar] Waiting for Quality Gate…', '!ERROR: QUALITY GATE STATUS: FAILED — new_coverage 61.4 < 80', '!Quality Gate failed: ERROR', '!ERROR: new_critical_violations 2 > 0', 'ERROR: script returned exit code 1', 'Finished: FAILURE']],
  helm: ['helm upgrade timed out: pods not ready', ['Deployment {svc} has 0/2 ready replicas after 300s', 'Pod {svc}-6c9f7d-x2kq8: ImagePullBackOff on {tag}'],
    ['+ helm upgrade --install {svc} charts/{svc} -n {ns} --set image.tag={tag} --wait --timeout 5m', 'Release "{svc}" has been upgraded. Waiting for resources…', '!Error: UPGRADE FAILED: timed out waiting for the condition', '!  Warning  Failed  kubelet  Failed to pull image "{svc}:{tag}": not found', 'ERROR: script returned exit code 1', 'Finished: FAILURE']],
  test: ['3 unit tests failed', ['SessionController › rejects expired token', 'SessionService › closes room after 30 min idle (+1 more)'],
    ['> jest --ci --coverage', ' PASS  src/room/room.service.spec.ts', '! FAIL  src/session/session.controller.spec.ts', '!  ● SessionController › rejects expired token — expected 401, received 200', 'Tests: 3 failed, 214 passed, 217 total', 'ERROR: script returned exit code 1']],
  scan: ['Trivy found 2 HIGH vulnerabilities', ['CVE-2026-31337 in openssl 3.0.13 (fixed in 3.0.15)', 'CVE-2026-2290 in node:20-alpine base image'],
    ['+ trivy image --severity HIGH,CRITICAL {svc}:{tag}', '!Total: 2 (HIGH: 2, CRITICAL: 0)', '!│ openssl │ CVE-2026-31337 │ HIGH │ 3.0.13 │ 3.0.15 │', 'ERROR: script returned exit code 1']],
  build: ['TypeScript compile error', ["src/app.module.ts:42 — Cannot find module '@eduai/contracts'"],
    ['> nest build', "!src/app.module.ts:42:24 - error TS2307: Cannot find module '@eduai/contracts'", 'Found 1 error.', 'ERROR: script returned exit code 2']],
};
const KQ_OF = { running: 'BUILDING', waiting: 'BUILDING', failed: 'FAILURE', rejected: 'ABORTED', success: 'SUCCESS' };
// Bản ghi của prototype → hàng của /jenkins/hang (man/jenkins/cau/jenkins.py), /jenkins/so-sanh, /jenkins/vi-sao, /jenkins/log-tu, /jenkins/replay/ke-hoach
function fromProto(seed) {
  const urlOf = (e, j) => `${URL0}${e}/job/${j.svc}/${j.id}/`;
  const failIx = (j) => { const i = j.st.indexOf('fail'); return i >= 0 ? i : j.cur; };
  const rowOf = (e, j) => {
    const web = j.group === 'experiences', f = P_STEPS[failIx(j)][0];
    const base = { repo: j.svc, nhom: web ? 'web' : 'api', so: j.id, url: urlOf(e, j), tag: j.tag, luc: j.at, ms: j.status === 'running' ? null : j.el * 1000, uoc: 480000,
      ai: j.by.name, ai_id: j.by.handle, dau: null, hong: null, cho_tu: j.since, tu_choi: j.note || '', bo: web ? ['SonarQube'] : ['Security Scans'],
      tt: j.status, kq: KQ_OF[j.status], buoc: P_STEPS.map(([, n, dur], i) => ({ n, st: j.st[i], ms: dur * 1000 })), cur: j.cur };
    if (j.status === 'failed') base.hong = { n: P_STEPS[failIx(j)][1], loai: f === 'sonar' ? 'sonar' : f === 'helm' ? 'helm' : 'test', sua: f === 'sonar' ? 'replay' : f === 'helm' ? 'helm' : 'rebuild' };
    return base;
  };
  const byUrl = new Map();
  const hang = Object.fromEntries(seed.envs.map((e) => [e, seed.jobs[e].map((j) => { byUrl.set(urlOf(e, j), { e, j }); return rowOf(e, j); })]));
  const svcs = seed.jobs[seed.envs[0]].map((j) => j.svc);
  const cell = (e, s) => seed.jobs[e].find((j) => j.svc === s);
  const bangP = () => Object.fromEntries(svcs.map((s) => [s, Object.fromEntries(seed.envs.map((e) => { const j = cell(e, s); return [e, { so: j.id, kq: KQ_OF[j.status], sha: j.tag, rc: '', url: urlOf(e, j) }]; }))]));
  const ttP = () => Object.fromEntries(svcs.map((s) => [s, Object.fromEntries(seed.envs.map((e) => [e, cell(e, s).status]))]));
  const fill = (x, e, j) => x.replace(/\{svc\}/g, j.svc).replace(/\{tag\}/g, j.tag).replace(/\{ns\}/g, `${seed.ns}-${e.toLowerCase()}`);
  const why = (u) => {
    const { e, j } = byUrl.get(u) || {}; if (!j) return { loi: 'probe: unknown build' };
    const k = P_STEPS[failIx(j)][0], kind = k === 'sonar' && j.id % 2 ? 'lcov' : P_WHY[k] ? k : 'build', [cause, bullets, log] = P_WHY[kind];
    return { url: u, env: e, repo: j.svc, so: j.id, kq: 'FAILURE', stage: P_STEPS[failIx(j)][1], loai: kind, nguyen_nhan: fill(cause, e, j), gach: bullets.map((b) => fill(b, e, j)),
      dong: log.map((x) => ({ chu: fill(x[0] === '!' ? x.slice(1) : x, e, j), loi: x[0] === '!' })) };
  };
  // log của drawer: như logDrawer() của prototype, mỗi stage đã qua một dòng [Pipeline] và một dòng có dấu giờ (Timestamper)
  const log = (u) => {
    const { j } = byUrl.get(u) || {}; if (!j) return LOG;
    let t = 0;
    return P_STEPS.flatMap(([, n, dur], i) => { const st = j.st[i]; if (st === 'todo' || st === 'na') return []; t += dur; const ts = `09:00:${String(t % 60).padStart(2, '0')}`;
      return [`[Pipeline] stage { (${n}) }`, st === 'done' ? `${ts} ${n} finished in ${dur}s` : `${ts} ${n} running…`]; }).join('\n') + '\n';
  };
  const plan = (urls) => {
    const env = (byUrl.get(urls[0]) || {}).e || 'SIT';
    return { ma: 'plan-probe', env, kieu: 'replay', co_ma: true, muc: urls.map((u) => { const { j } = byUrl.get(u) || { j: { svc: '?', id: 0, group: '' } }; const web = j.group === 'experiences';
      return { url: u, repo: j.svc, so: j.id, web, bo: [web ? 'SonarQube' : 'Security Scans'], tiep: (j.newer || j.id) + 1, moi_hon: j.newer || null, diff: DIFF(j.svc, web) }; }) };
  };
  return { envs: seed.envs, hang: (e) => hang[e] || [], bang: bangP, tt: ttP, why, log, plan };
}
// iframe của màn Jenkins: so pathname, bỏ frame chính (JIG.setSub đổi URL frame chính thành /#jenkins/jenkins, regex trên cả URL bắt nhầm nó)
const jkFrame = (page) => page.frames().find((x) => { if (x === page.mainFrame()) return false; try { return new URL(x.url()).pathname === '/jenkins'; } catch { return false; } });
// Bên app: chặn các đường đọc của màn rồi nạp lại iframe Jenkins với env của EduAI
async function appData(page) {
  const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  const at = (...paths) => (u) => paths.includes(u.pathname);
  const P = await protoSeed(page).then(fromProto, () => null);
  const D = P || { envs: ENVS, hang: rows, bang, tt, why: () => WHY, log: () => LOG, plan: PLAN };
  const qs = (route, k) => new URL(route.request().url()).searchParams.get(k);
  const qsEnv = (u) => (/\/job\/(SIT|PT|UAT|PREPROD|PROD)\//.exec(u) || [])[1] || 'SIT';
  await page.route(at('/jenkins'), async (route) => { const r = await route.fetch(); const html = (await r.text()).replace(/window\.JIG_ENVS=[^;]*;/, `window.JIG_ENVS=${JSON.stringify(D.envs)};`); route.fulfill({ response: r, body: html }); });
  await page.route(at('/jenkins/hang'), (route) => { const e = qs(route, 'env') || 'SIT'; json(route, { hang: D.hang(e), env: e, luc: '09:00:00', cum: [{ cum: 'nonprod', url: 'http://jenkins.gia.invalid', env: D.envs, not_set: false }], thieu: [] }); });
  await page.route(at('/jenkins/bang', '/bang'), (route) => json(route, { bang: D.bang(), luc: '09:00:00', cum: [] }));
  await page.route(at('/jenkins/so-sanh'), (route) => json(route, { bang: D.bang(), tt: D.tt(), luc: '09:00:00', cum: [] }));
  await page.route(at('/toi', '/jenkins/toi'), (route) => json(route, { toi: { nonprod: { id: 'khoalv', ten: 'Khoa Le Van' } } }));
  await page.route(at('/jenkins/vi-sao'), (route) => json(route, D.why(qs(route, 'url'))));
  await page.route(at('/jenkins/log-tu'), (route) => json(route, { chu: D.log(qs(route, 'url')), tiep: 60, con: false }));
  await page.route(at('/jenkins/replay/ke-hoach'), (route) => json(route, D.plan(JSON.parse(route.request().postData() || '{}').url || [])));
  // kế hoạch Trigger: trung như prototype step2 (tag chọn đã là tag hiện tại của env đó → «Tag already on <env> — rebuilds the same image»)
  const curTag = (e, repo) => (D.hang(e).find((r) => r.repo === repo) || {}).tag;
  await page.route(at('/ke-hoach', '/jenkins/ke-hoach'), (route) => { const d = JSON.parse(route.request().postData() || '{}'); json(route, { ma: 'p', env: d.env, co_ma: true, muc: (d.repo || []).map((s) => { const [ten, t] = s.split(':'); return { ten, params: ['IMAGE_TAG=' + (t || 'abcdef01')], trung: !!t && curTag(d.env, ten) === t }; }) }); });
  await page.route(at('/ma/nho'), (route) => json(route, { nho: false }));
  await page.route(at('/jenkins/quyen'), (route) => json(route, { co: false, san_sang: null, ap_dung: false })); // AC-412: không tab PROD, giữ 1:1 với prototype
  await page.route(at('/jenkins/rebuild/tham-so'), (route) => json(route, { params: [], khac: [], giong: true })); // FR-224: hộp Rebuild đọc param gốc trước khi mở; rỗng → câu y prototype
  // D-02: Retrigger Helm dựng kế hoạch ngầm (chỉ đọc ở cầu) rồi mở guard của prototype; ở đây trả kế hoạch dựng từ dữ liệu mẫu
  await page.route(at('/jenkins/helm/ke-hoach'), (route) => { const u = JSON.parse(route.request().postData() || '{}').url || ''; const m = /job\/([^/]+)\/(\d+)\/$/.exec(u) || []; json(route, { ma: 'plan-probe-helm', env: qsEnv(u), kieu: 'helm', co_ma: true, muc: [{ url: u, repo: m[1], so: +m[2], bo: ['Checkout', 'Build', 'Unit Test', 'Security Scans', 'Docker Push', 'Approval'], tiep: +m[2] + 1, diff: [] }] }); });
  // đường ghi: không bao giờ tới cầu thử từ phép đo
  await page.route(at('/chay', '/jenkins/chay', '/jenkins/replay', '/jenkins/helm', '/jenkins/rebuild'), (route) => json(route, { loi: 'probe: write blocked' }));
  const f = jkFrame(page);
  if (f) await f.goto(f.url(), { waitUntil: 'load' });
  await page.waitForTimeout(1200);
}
const scope = (page, ben) => (ben === 'app' ? jkFrame(page) || page : page);
async function sit(page, ben) { if (ben === 'app') await appData(page); else await page.waitForTimeout(300); }
async function env(page, ben, e) { await sit(page, ben); const s = scope(page, ben); await s.click(`.seg [data-env="${e}"]`).catch(() => s.click(`.seg button:has-text("${e}")`)); await page.waitForTimeout(1100); }
async function firstFailed(page, ben) { const s = scope(page, ben); return s.locator('.jk-row.st-failed').first(); }

module.exports = {
  // Trạng thái mặc định (chay.cjs gọi _mac_dinh, D-27): bên app cùng dữ liệu mẫu của prototype như trạng thái sit
  _mac_dinh: sit,
  sit,
  uat: (page, ben) => env(page, ben, 'UAT'),
  // chip đọc 10 giây ghi «Updated just now» chỉ khi lần đọc cách < 2 giây: hai bên đọc lại (Refresh) ngay trước khi mở Why, để chip so cùng một khuôn
  // (trước đây bên app đọc xong lâu hơn bên prototype nên lúc chụp đã là «Updated 2s ago»: lệch do nhịp của phép đo, không phải của trang)
  async why(page, ben) { await sit(page, ben); const s = scope(page, ben); await s.locator('[data-refresh]').click(); await page.waitForTimeout(500); await s.locator('.jk-row.st-failed [data-a=why]').first().click(); await page.waitForTimeout(700); },
  async replay(page, ben) { await sit(page, ben); const s = scope(page, ben); await s.locator('.jk-row [data-a=replay]').first().click(); await page.waitForTimeout(700); },
  async guard(page, ben) { await module.exports.replay(page, ben); const s = scope(page, ben); await s.locator('.modal-foot .btn.primary').first().click(); await page.waitForTimeout(700); },
  async helm(page, ben) { await sit(page, ben); const s = scope(page, ben); await s.locator('.jk-row [data-a=helm]').first().click(); await page.waitForTimeout(700); },
  async rebuild(page, ben) { await sit(page, ben); const s = scope(page, ben); await s.locator('.jk-row [data-a=rebuild]').first().click(); await page.waitForTimeout(700); },
  async compare(page, ben) { await sit(page, ben); const s = scope(page, ben); await s.locator('.seg [data-m=compare]').click(); await page.waitForTimeout(900); },
  async compare_uat(page, ben) { await env(page, ben, 'UAT'); const s = scope(page, ben); await s.locator('.seg [data-m=compare]').click(); await page.waitForTimeout(900); },
  async trigger1(page, ben) { await env(page, ben, 'UAT'); const s = scope(page, ben); await s.locator('[data-trigger]').click(); await page.waitForTimeout(600); },
  async trigger2(page, ben) { await module.exports.trigger1(page, ben); const s = scope(page, ben); await s.locator('.jk-trow .check').first().check(); await s.locator('[data-plan]').click(); await page.waitForTimeout(1500); },
  async log(page, ben) { await sit(page, ben); const s = scope(page, ben); await s.locator('.jk-row.st-success .jk-id').first().click(); await page.waitForTimeout(800); },
  async rong(page, ben) { await sit(page, ben); const s = scope(page, ben); await s.locator('[data-q]').fill('zzzz'); await page.waitForTimeout(500); },
  async rong_toi(page, ben) { await sit(page, ben); const s = scope(page, ben); await s.locator('[data-q]').fill('zzzz'); await s.locator('[data-mine]').check(); await page.waitForTimeout(600); },
};
// Dữ liệu dùng chung với man/jenkins/tests/jenkins_1_1_dom.test.cjs (so 1:1 trên DOM giả khi không bật được trình duyệt). Không phải trạng thái.
Object.defineProperty(module.exports, '_data', { value: { rows, dai, ST14, ST9, bang, tt, ENVS, SVC, WHY, PLAN, LOG, seedInPage, fromProto, P_STEPS }, enumerable: false });

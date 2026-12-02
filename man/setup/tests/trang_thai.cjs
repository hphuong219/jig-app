// man/setup/tests/trang_thai.cjs — trạng thái P4 của màn Setup cho `make do-1-1 MAN=setup TRANG_THAI=<tên>` (tests/proto/chay.cjs, PRD §8):
// 7 tab, có thay đổi chưa lưu, Test ok và lỗi, Not set, hộp token. Mỗi hàm đưa hai bên về cùng dữ liệu rồi về cùng trạng thái; ben là 'proto' hay 'app'.
// Prototype giữ nguyên dữ liệu mẫu (workspace EduAI: SIT, PT, UAT, PREPROD; GitLab, Jenkins NON-PROD nối; Argo NON-PROD hết hạn; Argo PROD trống; AWS SSO).
// Bên app: cầu thử của do_1_1.sh không có GitLab, Jenkins, AWS thật và khoá mọi địa chỉ bằng biến môi trường (GITLAB_URL, ARGO_PROD_URL…), nên như
// man/cho/tests/trang_thai.cjs: chặn GET /setup/m và POST /setup/kiem-het của trang (page.route, chỉ trong trình duyệt đo), lấy ảnh THẬT của cầu rồi
// thay phần dữ liệu bằng đúng dữ liệu mẫu của prototype (screens/setup.js SAVED_DEF, conns, TOOLS; data.js MOCK) theo khuôn của man/setup/cau/midnight.view.
// Phần không phải dữ liệu mẫu (code.places, themes, prod, lien_ket, giới hạn workspace) giữ của cầu. Rồi nạp lại khung Setup để màn dựng từ ảnh đó như lần mở đầu.
// Trạng thái mặc định: chay.cjs gọi _mac_dinh (D-27), cùng dữ liệu mẫu như mọi trạng thái khác. Không tự mở trình duyệt: chay.cjs đưa page vào.
const frameOf = (page) => page.frames().find((f) => /\/cai-dat|\/setup/.test(f.url())) || page.mainFrame();
const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) });

// ── Dữ liệu mẫu của prototype theo khuôn /setup/m ──
const RAIL = ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'];
const ME = { name: 'Khoa Le Van', handle: 'khoalv' }; // data.js MOCK.me
const WS = [ // data.js MOCK.workspaces; workspace đang dùng là eduai (app.js: store ws mặc định)
  { id: 'eduai', name: 'EduAI', mau: 1, project: 'eduai-workshop-adlc', smTag: 'eduai', group: 'aehtechx/agentic-development/eduai/eduai-workshop-adlc', repos: 18, envs: ['SIT', 'PT', 'UAT', 'PREPROD'] },
  { id: 'cfm', name: 'CFM', mau: 2, project: 'classforme', smTag: 'cfm', group: 'classforme', repos: 9, envs: ['SIT', 'UAT', 'PREPROD', 'PROD'] },
];
const ADDR = { // screens/setup.js SAVED_DEF
  'general.gitlab': 'https://gitlab.corp.example', 'general.sso': 'https://aeh.awsapps.com/start',
  'general.ep.jenkins.np': 'https://jenkins.corp.example', 'general.ep.jenkins.prod': 'https://jenkins-prod.corp.example', 'general.ep.argo.np': 'https://argocd.corp.example', 'general.ep.argo.prod': '',
};
const TOOLS = [ // screens/setup.js TOOLS: tên, đường, phiên bản
  ['python3', '/opt/homebrew/bin/python3', 'Python 3.12.7'], ['git', '/usr/bin/git', 'git version 2.45.1'], ['ssh', '/usr/bin/ssh', 'OpenSSH_9.8p1'], ['tmux', '/opt/homebrew/bin/tmux', 'tmux 3.5a'],
  ['aws', '', ''], ['kubectl', '/opt/homebrew/bin/kubectl', 'Client v1.31.2'], ['node', '/opt/homebrew/bin/node', 'v22.11.0'], ['brew', '/opt/homebrew/bin/brew', 'Homebrew 4.4.6'], ['claude', '', ''], ['ttyd', '', ''],
];
function protoM(real) {
  const cur = WS[0];
  const tools = TOOLS.map(([n, p, v]) => { const r = ((real.tools && real.tools.ds) || []).find((x) => x.n === n) || {}; return { ...r, n, path: p, src: p ? 'path' : '', env: '', v, optional: n === 'ttyd' }; });
  const ws = (w) => ({ ma: w.id, ten: w.name, mau: w.mau, du_an: [w.project], cong_cu: [...RAIL] });
  const m = {
    ...real,
    ten: ME.name, to_chuc: 'AEH TechX', preprod: 'np', preprod_env: false,
    addr: Object.fromEntries(Object.entries(ADDR).map(([k, url]) => [k, { url, src: url ? 'tep' : 'mac-dinh', var: '', fallback: '' }])),
    conn: { // screens/setup.js conns(): GitLab nối; Jenkins NON-PROD nối, PROD chưa có token; Argo NON-PROD hết hạn 2 h, PROD trống; AWS SSO
      gitlab: { url: ADDR['general.gitlab'], token: true, ok: true, err: '', who: '@' + ME.handle, scope: 'api, read_repository', last: 4, label: 'Personal access token' },
      jenkins: { np: { url: ADDR['general.ep.jenkins.np'], token: true, ok: true, err: '', who: ME.handle, last: 4 }, prod: { url: ADDR['general.ep.jenkins.prod'], token: false, ok: null, err: '', who: '', last: null } },
      argo: { np: { url: ADDR['general.ep.argo.np'], token: true, ok: false, err: 'Token expired 2 h ago. Sign in again.', who: 'SSO · ' + ME.handle, exp: '2 h ago', last: 4, dang: false, bao: '', nhac: '', kieu: '', cach: '' },
        prod: { url: '', kept: true, token: false, ok: null, err: '', who: '', exp: '', last: null, dang: false, bao: '' } }, // D-18: Argo PROD bền trong Keychain
      aws: { url: ADDR['general.sso'], ok: true, err: '', tools: true, brew: true, who: 'SSO · AdministratorAccess', exp: 'Session ends 18:40', profiles: 4, dang: false, cai_dang: false, loi: '', chu: '' },
    },
    code: { ...real.code, set: true, changed: 12 * 1440, remember: '15' }, // Code is set, Last changed 12 d ago
    idle: { on: true, min: '15' },
    tools: { ds: tools, v_cho: false }, term_ttyd: false, rail_an: [],
    ws: { ...real.ws, ds: WS.map(ws), dang: ws(cur) },
    du_an: { ma: cur.project, ten: cur.project },
    du_an_ds: WS.map((w) => ({ ma: w.project, ten: w.project, mau: w.mau, so_repo: w.repos, envs: w.envs, co_san: false, nhom: w.group, tag: w.smTag, doi_chieu: false })),
    aws_profiles: WS.flatMap((w) => w.envs.map((e) => `${w.smTag}-${e.toLowerCase()}`)),
    aws_env: Object.fromEntries(WS.map((w) => [w.id, Object.fromEntries(w.envs.map((e) => [e, `${w.smTag}-${e.toLowerCase()}`]))])),
    xuat: { ...real.xuat, co_noi: true, bat: false, du_an: [cur.project], luc: null }, // sharing.on false, sharing.p.eduai-workshop-adlc true
    skill: true, keychain: '',
  };
  delete m.chuyen;
  return m;
}

async function same(page, ben, extra) {
  if (ben !== 'app') return page.mainFrame();
  const f = frameOf(page);
  const over = async (route) => { const r = await route.fetch(); const real = await r.json(); await json(route, real && real.conn ? protoM(real) : real); };
  await page.route(/\/setup\/m(\?|$)/, over);
  await page.route(/\/setup\/kiem-het(\?|$)/, over);
  if (extra) await extra(page);
  await f.goto(f.url(), { waitUntil: 'load', timeout: 30000 }); // khung Setup đọc tab từ hash của cửa sổ trên (#setup)
  await f.waitForFunction(() => window.JIG && window.JIG.setup && window.JIG.setup.ready, null, { timeout: 15000 });
  await page.waitForTimeout(600);
  return f;
}
async function tab(page, ben, id, extra) {
  const f = await same(page, ben, extra);
  await f.click(`[data-tab="${id}"]`);
  await page.waitForTimeout(500);
  return f;
}
const tabs = Object.fromEntries(['general', 'workspaces', 'connections', 'security', 'appearance', 'tools', 'sharing'].map((id) => [id, (page, ben) => tab(page, ben, id)]));

module.exports = {
  // Trạng thái mặc định (chay.cjs gọi _mac_dinh, D-27): bên app cùng dữ liệu mẫu của prototype, tab mở đầu
  _mac_dinh: async (page, ben) => { await same(page, ben); },
  ...tabs,
  // Có thay đổi chưa lưu: sửa Display name (viền vàng, EDITED, chấm vàng trên tab, thanh lưu)
  dirty: async (page, ben) => { const f = await tab(page, ben, 'general'); await f.fill('[data-k="general.name"]', 'Someone else'); await page.waitForTimeout(400); },
  // Test ô Jenkins NON-PROD: prototype trả ok với địa chỉ thường (screens/setup.js WIRE.general). App: máy đo không gọi https://jenkins.corp.example thật,
  // nên /setup/ep/thu trả khuôn ok của cầu (midnight.ep_test: ok, ms, msg) với thời gian trong khoảng của prototype (80–200 ms)
  'test-ok': async (page, ben) => {
    const f = await tab(page, ben, 'general', (p) => p.route(/\/setup\/ep\/thu$/, (r) => json(r, { ok: true, ms: 142, msg: 'Jenkins' })));
    await f.click('[data-ep="general.ep.jenkins.np"] [data-ep-test]'); await page.waitForTimeout(1600);
  },
  // Test lỗi: prototype lỗi khi địa chỉ có «invalid»; app: cầu thử thử thật, tên máy .invalid.example không phân giải được
  'test-loi': async (page, ben) => {
    const f = await tab(page, ben, 'general');
    await f.fill('[data-ep="general.ep.argo.prod"] input', 'https://argocd.invalid.example');
    await f.click('[data-ep="general.ep.argo.prod"] [data-ep-test]'); await page.waitForTimeout(5600);
  },
  // Not set: ô Argo PROD trống (General) và phần PROD của thẻ Argo CD (Connections)
  'not-set': async (page, ben) => { await tab(page, ben, 'connections'); },
  // Hộp token: Replace Jenkins NON-PROD token (prototype: Jenkins NON-PROD đã có token)
  token: async (page, ben) => { const f = await tab(page, ben, 'connections'); await f.click('[data-u="jenkins:np"] [data-token-edit]'); await page.waitForTimeout(500); },
};

// Trạng thái P4 của màn Argo CD cho tests/proto/chay.cjs (PRD Midnight §8: có app, lọc ra rỗng, chi tiết dòng, khung tiến độ, menu ⋯, popover link,
// ba hộp ghi, Why?, Pod logs Live, tìm, lọc mức). Mỗi hàm đưa hai bên về cùng trạng thái; ben là 'proto' hay 'app'.
// Jig: màn nằm trong iframe của shell (section.man.dang iframe); prototype: màn ở chính trang. Hai bên cùng tên lớp, data-a, data-l, nên cùng bộ chọn.
//
// CÙNG DỮ LIỆU HAI BÊN (P4 «ép cùng trạng thái ở hai bên»). Cầu thử của do_1_1.sh dùng Argo giả của tests/e2e_jk_argo_cau.sh (Project pay: 2 app ở SIT,
// một repo không có app, env SIT PT UAT PROD), còn prototype vẽ 18 app mẫu của workspace EduAI (env SIT PT UAT PREPROD). So hai bộ dữ liệu khác nhau thì
// probe.js (chỉ đi vào dòng .ag-item ĐẦU TIÊN, gộp anh em cùng khoá) và so.py (tên app mẫu nằm trong screens/argo.js nên được tính là chữ tĩnh) báo lệch
// theo dữ liệu, không theo trang. Nên ở bên app, trước mỗi trạng thái, phép đo:
//   1. dựng ĐÚNG dữ liệu mẫu của prototype: chạy makeApps của prototype/screens/argo.js (cắt nguyên văn, cùng data.js) cho workspace EduAI, env SIT;
//   2. trả dữ liệu đó qua các đường của cầu bằng page.route, đúng khuôn JSON cầu trả (man/argo/cau/argo.py table, why, links; argo_xoa.open_plan,
//      run, progress; argo.sync_plan): /argo/bang, /argo/vi-sao, /argo/links, /argo/commit, /argo/ban, /argo/log, /argo/xoa/mo, /argo/xoa,
//      /argo/xoa/tien-do, /argo/sync/mo; env của Project (window.JIG_ENVS trong trang /argo của cầu) thành env của workspace mẫu; sau POST /argo/xoa,
//      /argo/bang (cả bảng hay ?repo= một dòng) trả Argo giữa việc (giuaViec: pod bị xoá đã có pod thay ContainerCreating, app Progressing);
//   3. luồng Live (/argo/log/song) là ReadableStream giữ mở trong trang (page.route không giữ được câu trả lời mở; Argo giả đóng luồng ngay):
//      124 dòng đầu rồi 1–3 dòng mỗi 900 ms như tick của prototype, chữ theo mẫu TPL của prototype, mức để trang đoán (FR-198);
//   4. nạp lại iframe của màn và chờ bảng vẽ xong (hết lớp stagger 700 ms).
// Mã của trang (argo.js) chạy thật trên dữ liệu đó: chỉ dữ liệu được ép, không có gì của trang bị thay. Hành vi thật với cầu và Argo giả ở
// man/argo/tests/argo_cau_midnight.py và tests/argo_*.py. Trạng thái mặc định (không hàm) vẫn là dữ liệu của cầu thử: chay.cjs không gọi hàm nào ở đó.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PROTO = path.resolve(__dirname, '..', '..', '..', 'docs', 'prds', 'prd-jig-midnight-prototype-2026-11-30', 'prototype');
const root = (page, ben) => (ben === 'app' ? page.frameLocator('section.man.dang iframe') : page);
const nghi = (page, ms = 500) => page.waitForTimeout(ms);
// Hạt chung của log giả hai bên (Pod logs): 240 cho 1 dòng Error trong 124 dòng đầu và không dòng Error nào ở 40 tick sau (healthy, gen của prototype)
const LOG_SEED = 240;
// Dòng đầu tiên có health cho trước (Degraded có Why?; Healthy cho Pod logs Live)
const row = (r, h) => r.locator(`.ag-item:has(.ag-health.h-${h})`).first();

// ── Dữ liệu mẫu của prototype (workspace EduAI, env SIT): makeApps cắt nguyên văn từ screens/argo.js ──
function mauProto() {
  const src = fs.readFileSync(path.join(PROTO, 'screens', 'argo.js'), 'utf8');
  const a = src.indexOf('  const CFM_SERVICES'), b = src.indexOf('  // Trạng thái giữ theo');
  if (a < 0 || b < a) throw new Error('trang_thai.cjs: không cắt được makeApps của prototype/screens/argo.js');
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(PROTO, 'data.js'), 'utf8'), ctx);
  const ws = vm.runInContext('window.MOCK.workspaces[0]', ctx);
  const apps = vm.runInContext(`${src.slice(a, b)}\n;makeApps(window.MOCK.workspaces[0], 'SIT')`, ctx);
  return { ws: JSON.parse(JSON.stringify(ws)), apps: JSON.parse(JSON.stringify(apps)) };
}

// Khuôn JSON của cầu (man/argo/cau/argo.py table): phút trước → giờ ISO
function bang(M, now) {
  const iso = (min) => new Date(now - min * 60000).toISOString();
  return {
    env: 'SIT', cum: 'nonprod', url: 'https://argocd.example.invalid', not_set: false, token: { cum: 'nonprod', co: true, con_phut: 6 * 1440, not_set: false },
    apps: M.apps.map((a) => ({
      ten: a.name, repo: a.name, nhom: a.group, ns: a.ns, tag: a.tag, ban: a.target, health: a.health, sync: a.sync, luc: iso(a.lastSync), ai: a.syncedBy,
      rs: a.rs, deploy: a.name, secret: a.secret, es: a.es, so_secret: 1, chu: '', dang: false, cay_loi: '',
      pods: a.pods.map((p) => ({ ten: p.name, tt: p.status, ready: p.ready, khoi_dong: p.restarts, luc: iso(p.age), rs: a.rs })),
    })),
    trung: {}, khong: [], luc: new Date(now).toTimeString().slice(0, 5), tag: M.ws.smTag,
  };
}
// Why? (argo.py why): sự kiện Warning như prototype vẽ cho app Degraded; pod crash có CrashLoopBackOff, restart; Last sync Succeeded
function viSao(a, now) {
  const iso = (min) => new Date(now - min * 60000).toISOString();
  const crash = a.pods.find((p) => p.status === 'CrashLoopBackOff');
  return {
    ten: a.name, env: 'SIT', health: a.health, sync: a.sync, ban: a.target, url: 'https://argocd.example.invalid', chu: '',
    op: { pha: 'Succeeded', bat_dau: iso(a.lastSync + 1), xong: iso(a.lastSync), ai: a.syncedBy, ban: a.target, chu: 'successfully synced (all tasks run)', hong: [] },
    hong: a.health === 'Healthy' ? [] : a.pods.filter((p) => !p.ready).map((p) => ({ kind: 'Pod', ten: p.name, health: p.status === 'CrashLoopBackOff' ? 'Degraded' : 'Progressing', chu: p.status })),
    loi_hong: '',
    // Ba event prototype vẽ cho app Degraded (screens/argo.js:370-373), cả dòng Pulled 41 phút; Missing một event (dòng 374). Cầu chỉ trả event Warning nên
    // dòng Pulled đi qua đúng khuôn canh của cầu (dữ liệu tương đương, D-27)
    canh: a.health === 'Degraded' ? [
      { ly_do: 'BackOff', chu: `Back-off restarting failed container ${a.name} in pod ${crash ? crash.name : ''}`, so: 1, luc: iso(2) },
      { ly_do: 'Unhealthy', chu: 'Readiness probe failed: HTTP probe failed with statuscode: 503', so: 1, luc: iso(6) },
      { ly_do: 'Pulled', chu: `Container image "…/${a.name}:${a.tag}" already present on machine`, so: 1, luc: iso(41) },
    ] : a.health === 'Missing' ? [{ ly_do: 'Missing', chu: `Deployment ${a.name} does not exist in ${a.ns}`, so: 1, luc: iso(12) }] : [],
    loi_canh: '', lech: [],
    pods: a.pods.map((p) => ({ ten: p.name, ns: a.ns, health: p.ready ? 'Healthy' : 'Degraded', luc: iso(p.age), chu: p.status === 'Running' ? '' : p.status, khoi_dong: p.restarts, containers: [a.name, 'istio-proxy'], hong: !p.ready })),
    loi_pods: '', secrets: [{ ten: a.secret, ns: a.ns, es: a.es, aws: a.aws }], quyen_xoa: true, quyen_xoa_cau: '', day_luc: null,
  };
}
// Kế hoạch ghi (argo_xoa.open_plan)
function keHoach(a, viec, pod) {
  const pods = viec === 'pod' ? [pod || a.pods[0].name] : viec === 'nap' ? a.pods.map((p) => p.name) : [];
  return { ma: 'mau-' + viec, env: 'SIT', app: a.name, repo: a.name, viec, secret: viec === 'rs' || viec === 'pod' ? null : { ten: a.secret, ns: a.ns, es: a.es, aws: a.aws },
    pods, rs: a.rs, so_pod: a.pods.length, canh: [], co_ma: true, day_luc: null };
}
// Argo lúc đang chạy Delete pod (argo_xoa.run đã xoá pod, Deployment đang dựng pod thay): app Progressing, pod cũ mất, pod mới ContainerCreating
// chưa Ready, 0 restart, vừa tạo. Trang đọc lại dòng giữa các bước (GET /argo/bang?repo=…&moi=1) thì thấy đúng trạng thái prototype vẽ ở bước 2.
function giuaViec(M, job) {
  if (!job) return M;
  const apps = M.apps.map((a) => {
    if (a.name !== job.app) return a;
    const pods = a.pods.map((p) => (job.viec === 'pod' && p.name === job.pod ? { ...p, name: p.name.replace(/[^-]+$/, 'n3wpd'), status: 'ContainerCreating', ready: false, restarts: 0, age: 0.1 } : p));
    return { ...a, health: 'Progressing', pods };
  });
  return { ...M, apps };
}
const LOG_CUOI = (a) => `Error: connect ECONNREFUSED 10.20.4.18:5432 — database ${a.name.replace(/-/g, '_')} refused the connection`;

async function dung(page) {
  const M = mauProto(), now = Date.now();
  const byName = new Map(M.apps.map((a) => [a.name, a]));
  const json = (rt, body) => rt.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  let plan = null, job = null; // kế hoạch vừa mở (POST /argo/xoa/mo), việc đã chạy (POST /argo/xoa)
  await page.route((u) => u.pathname === '/argo' || u.pathname.startsWith('/argo/'), async (rt) => {
    const req = rt.request(), u = new URL(req.url()), p = u.pathname;
    const b = req.method() === 'POST' ? JSON.parse(req.postData() || '{}') : {}, a = byName.get(b.app || u.searchParams.get('app') || '');
    if (p === '/argo' && req.resourceType() === 'document') {
      const r = await rt.fetch();
      const html = (await r.text()).replace(/window\.JIG_ENVS=[^;]*;/, `window.JIG_ENVS=${JSON.stringify(M.ws.envs)};`);
      return rt.fulfill({ response: r, body: html });
    }
    if (p === '/argo/bang') {
      const k = bang(giuaViec(M, job), now), only = u.searchParams.get('repo'), ten = u.searchParams.get('app'); // AC-706: app= đọc một dòng theo tên
      return json(rt, only ? { ...k, apps: k.apps.filter((x) => x.repo === only && (!ten || x.ten === ten)) } : k);
    }
    if (p === '/argo/vi-sao' && a && u.searchParams.get('phan') === 'aws') return json(rt, { ten: a.ten, env: a.env, aws: a.aws || '' }); // AC-707: mở rộng dòng chỉ đọc khoá AWS
    if (p === '/argo/vi-sao' && a) return json(rt, viSao(a, now));
    if (p === '/argo/log/c' && a) { // AC-512: container của pod (cầu: argo_log.containers)
      const x = (viSao(a, now).pods || []).find((y) => y.ten === u.searchParams.get('pod'));
      return json(rt, x ? { ns: x.ns, containers: x.containers } : { loi: 'khong-pod', cau: 'This pod is no longer in this app. Refresh Why?.' });
    }
    if (p === '/argo/ban' && a) return json(rt, { chu: `Release ${a.tag}`, ai: a.syncedBy });
    if (p === '/argo/commit') {
      const c = Object.fromEntries(u.searchParams.getAll('c').map((x) => { const [r, t] = x.split('='); return [`${r}|${t}`, { id: (t.split('-').pop() + '000').slice(0, 8), tieu_de: `Release ${t}`, tac_gia: 'khoalv' }]; }));
      return json(rt, { commit: c });
    }
    if (p === '/argo/log' && a) return json(rt, { dong: [LOG_CUOI(a)], gio: [new Date(now).toISOString()], tong: 1, cat: false });
    if (p === '/argo/links' && a) {
      const svc = [{ ten: a.name, ns: a.ns, kieu: 'ClusterIP', port: a.port, url: `http://${a.name}.${a.ns}.svc.cluster.local:${a.port}` }];
      const route = a.route ? [{ ten: a.route.name, host: a.route.host, path: a.route.path, url: `https://${a.route.host}${a.route.path}` }] : [];
      return json(rt, { env: 'SIT', app: a.name, svc, route });
    }
    if (p === '/argo/xoa/mo' && a) { plan = { app: a.name, viec: b.viec, pod: b.pod || '' }; return json(rt, keHoach(a, b.viec, b.pod)); }
    if (p === '/argo/xoa') { job = plan; return json(rt, { ok: true, id: 'mau' }); }
    if (p === '/argo/xoa/tien-do') return json(rt, { app: '', xong: false, ket_qua: '', cau: '', nguyen_nhan: null, buoc: [{ ten: 'Delete pod', tt: 'xong', giay: 1, chu: '' }, { ten: 'New pod is Ready', tt: 'dang', giay: null, chu: '' }] });
    if (p === '/argo/sync/mo' && a) return json(rt, { ten: a.name, health: a.health, sync: a.sync, ban: a.target, dang: false, tu_dong: false, lech: [], op: {}, ma: 'mau-sync', env: 'SIT', repo: a.name, co_ma: true, url: 'https://argocd.example.invalid' });
    return rt.continue();
  });
  // Live tail: luồng NDJSON giữ mở như cầu (argo_log.follow): {"l": chữ, "t": giờ}. Chữ theo TPL của prototype (screens/argo.js logs), mức để trang đoán (FR-198)
  await page.addInitScript(({ info, LOG_SEED }) => {
    if (location.pathname !== '/argo') return;
    const f0 = window.fetch.bind(window);
    window.fetch = (url, opt) => {
      const s = String(url);
      if (!s.includes('/argo/log/song')) return f0(url, opt);
      const a = info[new URL(s, location.href).searchParams.get('app')] || { name: 'app', tag: 'v1', secret: 'app-env', port: 3000, bad: false };
      let seed = LOG_SEED;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      const tail = a.name.split('-').pop(), db = a.name.replace(/-/g, '_');
      const TPL = [
        () => `[HttpRequest] GET /api/v1/${tail}/${100 + Math.floor(rnd() * 900)} 200 ${3 + Math.floor(rnd() * 60)}ms`,
        () => `[HttpRequest] POST /api/v1/${tail} 201 ${20 + Math.floor(rnd() * 120)}ms`,
        () => `[Prisma] query took ${1 + Math.floor(rnd() * 30)}ms SELECT "id","status" FROM "${db}" WHERE …`,
        () => `[Health] liveness ok · heap ${80 + Math.floor(rnd() * 60)}MB`,
        () => `[Cache] redis latency ${180 + Math.floor(rnd() * 300)}ms over 150ms budget`,
        () => `[Auth] token verified sub=user_${Math.floor(rnd() * 9000)} password=[hidden by Jig]`,
        () => (a.bad ? '[Database] Error: connect ECONNREFUSED 10.20.4.18:5432' : `[HttpRequest] GET /api/v1/${tail}/0 404 Not Found`),
      ];
      const line = (l, back) => JSON.stringify({ l, t: new Date(Date.now() - back).toISOString() }) + '\n';
      const boot = [`Starting ${a.name}@${a.tag} (node 20.18.1, NODE_ENV=sit)`, `[Config] loaded 23 keys from Secret ${a.secret}, DATABASE_URL=[hidden by Jig]`, '[NestFactory] Nest application successfully started', `Listening on :${a.port}`];
      // Đúng gen của prototype (screens/argo.js logs), cùng thứ tự rút số ngẫu nhiên: cùng hạt thì hai bên ra cùng dòng
      const gen = () => { const r = rnd(), t = a.bad && r < 0.22 ? 6 : r < 0.03 ? 6 : r < 0.1 ? 4 : Math.floor(rnd() * 6); return TPL[t === 4 && rnd() < 0.5 ? 0 : t](); };
      const enc = new TextEncoder();
      const body = new ReadableStream({
        start(c) {
          let first = boot.map((l, k) => line(l, 175000 - k * 40)).join('');
          for (let k = 0; k < 120; k++) first += line(gen(), (120 - k) * 1350 + Math.floor(rnd() * 900));
          c.enqueue(enc.encode(first));
          const t = setInterval(() => { try { let x = ''; for (let i = 0, n = 1 + Math.floor(rnd() * 3); i < n; i++) x += line(gen(), 0); c.enqueue(enc.encode(x)); } catch { clearInterval(t); } }, 900);
          if (opt && opt.signal) opt.signal.addEventListener('abort', () => { clearInterval(t); try { c.error(new DOMException('aborted', 'AbortError')); } catch { /* đã đóng */ } });
        },
      });
      return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8' } }));
    };
  }, { info: Object.fromEntries(M.apps.map((a) => [a.name, { name: a.name, tag: a.tag, secret: a.secret, port: a.port, bad: a.health === 'Degraded' }])), LOG_SEED });
  // Nạp lại iframe của màn với dữ liệu mẫu, chờ đủ dòng và hết lớp stagger (prototype bỏ sau 700 ms)
  const h = await page.$('section.man.dang iframe');
  const f = h && (await h.contentFrame());
  if (!f) throw new Error('trang_thai.cjs: không thấy iframe của màn Argo');
  await f.goto(f.url(), { waitUntil: 'load', timeout: 30000 });
  await f.waitForFunction((n) => document.querySelectorAll('.ag-item').length >= n, M.apps.length, { timeout: 20000 });
  await f.waitForFunction(() => !document.querySelector('[data-list].stagger'), null, { timeout: 5000 }).catch(() => {});
  await nghi(page, 400);
  return M;
}
async function dat(page, ben) { if (ben === 'app') await dung(page); return root(page, ben); }
async function moHop(page, ben, act) {
  const r = await dat(page, ben);
  await row(r, 'Degraded').locator(`[data-a=${act}]`).click();
  await nghi(page, 900);
}

module.exports = {
  // Có app (PRD §8 «có app»): bảng của env đầu như lúc mở màn, cùng dữ liệu mẫu hai bên. Trạng thái mặc định (không hàm) của chay.cjs vẫn so dữ liệu
  // của cầu thử (Project pay, 2 app, env có PROD) với dữ liệu mẫu (EduAI, 18 app, env có PREPROD) nên lệch theo dữ liệu, không theo trang.
  async 'co-app'(page, ben) { await dat(page, ben); },
  // Trạng thái mặc định (chay.cjs gọi _mac_dinh, D-27): bên app cùng app mẫu của prototype
  async _mac_dinh(page, ben) { await dat(page, ben); },
  // Lọc ra rỗng: No app matches these filters. + Clear filters
  async rong(page, ben) { const r = await dat(page, ben); await r.locator('[data-q]').fill('khong-co-app-nao'); await nghi(page, 1000); },
  // FR-216 (AC-319, M-A12): prototype không có ô chọn, thanh chọn nhiều; bên proto chỉ dựng bảng. Phần còn lại (đầu trang, tóm tắt, dòng) phải 0 lệch
  async chon(page, ben) { const r = await dat(page, ben); if (ben === 'app') { const c = r.locator('[data-list] [data-pick]'); await c.nth(0).click(); await c.nth(1).click(); await nghi(page); } },
  async 'chon-het'(page, ben) { const r = await dat(page, ben); if (ben === 'app') { await r.locator('[data-pick-all]').click(); await nghi(page); } },
  // Chi tiết dòng: Pods · ReplicaSet, Resources
  async 'chi-tiet'(page, ben) { const r = await dat(page, ben); await row(r, 'Degraded').locator('.ag-exp').click(); await nghi(page, 700); },
  // Menu ⋯ (popover 230)
  async menu(page, ben) { const r = await dat(page, ben); await row(r, 'Healthy').locator('[data-a=more]').click(); await nghi(page); },
  // Popover Service links (420)
  async links(page, ben) { const r = await dat(page, ben); await row(r, 'Degraded').locator('[data-a=links]').click(); await nghi(page, 700); },
  // Ba hộp ghi (không bấm xác nhận)
  async 'hop-reload'(page, ben) { await moHop(page, ben, 'secret'); },
  async 'hop-restart'(page, ben) { await moHop(page, ben, 'restart'); },
  // FR-217 (AC-322, M-A12): hộp xác nhận lô. Prototype không có lô nên bên proto chỉ dựng bảng, không mở hộp nào (so với hộp Restart một app thì phải miễn
  // chữ của hộp đó, che hồi quy của hop-restart); bên app chọn 2 dòng đầu rồi Restart pods trên thanh chọn. Lệch thuộc M-A12: cả lớp phủ hộp lô chỉ app có.
  async 'hop-lo'(page, ben) {
    if (ben === 'proto') { await dat(page, ben); return; }
    const r = await dat(page, ben), c = r.locator('[data-list] [data-pick]');
    await c.nth(0).click(); await c.nth(1).click(); await nghi(page);
    await r.locator('[data-selbar] [data-lo=rs]').click(); await nghi(page, 900);
  },
  async 'hop-delete-pod'(page, ben) { const r = await dat(page, ben); await row(r, 'Degraded').locator('.ag-exp').click(); await nghi(page, 400); await r.locator('.ag-detail [data-a=delpod]').first().click(); await nghi(page, 900); },
  async 'hop-sync'(page, ben) { const r = await dat(page, ben); await r.locator('.ag-sync').first().click(); await nghi(page, 1200); },
  // Khung tiến độ của Delete pod (prototype mô phỏng 0,9–1,6 giây mỗi bước; Jig hỏi /argo/xoa/tien-do mỗi 1,5 giây)
  async 'tien-do'(page, ben) {
    const r = await dat(page, ben);
    await row(r, 'Degraded').locator('.ag-exp').click(); await nghi(page, 400);
    await r.locator('.ag-detail [data-a=delpod]').first().click(); await nghi(page, 900);
    await r.locator('.backdrop [data-gate]').fill('SIT'); await r.locator('.backdrop .modal-foot .btn').last().click();
    await nghi(page, 1800);
  },
  // Why? (drawer 640): prototype dựng ngay, Jig đọc khi mở (M-A5) nên chờ đọc xong
  async why(page, ben) { const r = await dat(page, ben); await row(r, 'Degraded').locator('.ag-why').click(); await nghi(page, 1500); },
  // Pod logs (drawer 980): pod khoẻ, Live mặc định
  // Prototype rút dòng log giả bằng Math.random: bên prototype gieo cùng hạt LOG_SEED ngay trước khi mở drawer (chỉ Pod logs dùng Math.random lúc này),
  // bên app luồng Live của hook chạy đúng gen đó với cùng hạt, nên hai bên cùng số dòng mỗi mức (log-muc: 1 dòng Error, tick không thêm dòng Error)
  async log(page, ben) {
    const r = await dat(page, ben);
    if (ben !== 'app') await page.evaluate((S) => { let s = S; Math.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }, LOG_SEED);
    await row(r, 'Healthy').locator('[data-a=logs]').click(); await nghi(page, 1500);
  },
  async 'log-tim'(page, ben) { await module.exports.log(page, ben); const r = root(page, ben); await r.locator('[data-l=q]').fill('GET'); await nghi(page); },
  // Bấm mức thì cả hai bên vẽ lại không .new; tick kế (900 ms, lệch pha giữa hai bên) mới gắn .new cho k dòng cuối đang hiện. Chờ tick đó ở cả hai bên
  // để ảnh chụp không tuỳ pha của đồng hồ (lệch do công cụ đo, không phải trang)
  async 'log-muc'(page, ben) {
    await module.exports.log(page, ben); const r = root(page, ben); await r.locator('[data-lv=error]').click();
    await r.locator('.ag-lg .ag-ln.new').first().waitFor({ state: 'attached', timeout: 3000 }).catch(() => {}); await nghi(page);
  },
};

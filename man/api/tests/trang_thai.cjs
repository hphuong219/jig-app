// man/api/tests/trang_thai.cjs — trạng thái P4 của màn API cho `make do-1-1 MAN=api TRANG_THAI=<tên>` (PRD Jig Midnight §8: chưa gửi, đang gửi,
// có response, lỗi, hộp xác nhận ghi). Mỗi hàm nhận (page, ben), ben là 'proto' hay 'app'; tests/proto/chay.cjs probe sau khi hàm xong 500 ms.
// Bên app: nạp vào cầu thử một collection CHÉP TÊN, method, đường của bộ EduAI workshop trong prototype/screens/api.js (đồ thử, không phải mock của trang),
// đặt địa chỉ gốc SIT, PT, UAT về một server giả trên 127.0.0.1 trong tiến trình này (unref: không giữ tiến trình). Không mạng ngoài loopback.
// Bên prototype: giữ nguyên prototype; «đang gửi» chỉ kéo dài JIG.sleep để ép cùng trạng thái ở hai bên (P4 «ép cùng trạng thái»).
const http = require('node:http');

let srv = null, slow = false;
const DATA = {
  '/bff-workshop/health': { status: 'ok', version: 'v1.12.2-7a3f1', uptimeSec: 86213, deps: { postgres: 'ok', redis: 'ok', 'classroom-session': 'ok' } },
  '/bff-workshop/v1/sessions/active?limit=2': { items: [{ id: 'ss_51', title: 'Prompting 101', learners: 28 }], next: null },
  '/bff-workshop/v1/sessions': { id: 'ss_501', status: 'DRAFT' },
};
function server() {
  if (srv) return srv;
  srv = new Promise((ok) => {
    const s = http.createServer((q, r) => {
      const seg = q.url.split('/')[1], env = seg.split('.')[0], p = q.url.slice(seg.length + 1); // /sit.eduai.corp.example/… như base URL của prototype
      const tra = () => {
        const unauth = env === 'uat' && p.startsWith('/bff-workshop/v1/sessions/active');
        const b = JSON.stringify(unauth ? { errors: [{ message: 'Token expired', extensions: { code: 'UNAUTHENTICATED' } }] } : DATA[p] || { ok: true });
        r.writeHead(unauth ? 401 : q.method === 'POST' ? 201 : 200, { 'Content-Type': 'application/json' }); r.end(b);
      };
      q.resume(); q.on('end', () => (slow ? setTimeout(tra, 60000).unref() : tra()));
    });
    s.listen(0, '127.0.0.1', () => { s.unref(); ok(`http://127.0.0.1:${s.address().port}`); });
  });
  return srv;
}

const COLL = {
  info: { name: 'EduAI workshop', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
  variable: [{ key: 'baseUrl', value: 'https://sit.eduai.example' }],
  item: [
    { name: 'bff-workshop', item: [
      { name: 'Health', request: { method: 'GET', url: '{{baseUrl}}/bff-workshop/health' } },
      { name: 'Active sessions', request: { method: 'GET', url: '{{baseUrl}}/bff-workshop/v1/sessions/active?limit=2' } },
      { name: 'Create session', request: { method: 'POST', url: '{{baseUrl}}/bff-workshop/v1/sessions', body: { mode: 'raw', raw: '{\n  "title": "Smoke test {{$timestamp}}",\n  "lessonId": "ls_204"\n}' } } }] },
    { name: 'lesson-authoring', item: [
      { name: 'Drafts of a lesson', request: { method: 'GET', url: '{{baseUrl}}/lesson-authoring/v1/lessons/ls_204/drafts' } },
      { name: 'Publish lesson', request: { method: 'PUT', url: '{{baseUrl}}/lesson-authoring/v1/lessons/ls_204/publish', body: { mode: 'raw', raw: '{\n  "rev": 12\n}' } } }] },
    { name: 'identity-workspace', item: [
      { name: 'Me', request: { method: 'GET', url: '{{baseUrl}}/identity/v1/me' } },
      { name: 'Remove member', request: { method: 'DELETE', url: '{{baseUrl}}/identity/v1/workspaces/eduai/members/u_test' } }] },
  ],
};

// Env của workspace EduAI trong prototype (data.js: SIT, PT, UAT, PREPROD); Project pay của cầu thử đo (tests/proto/do_1_1.sh) chỉ có SIT, PT, UAT.
// Danh sách env là dữ liệu (L3, D-29): đồ giả của phép đo (D-27) sửa window.JIG_ENVS trong trang /api cầu thử trả về, không sửa cầu hay trang.
async function envMau(page) {
  await page.route((u) => { try { return new URL(u).pathname === '/api'; } catch { return false; } }, async (r) => {
    const res = await r.fetch(), b = await res.text();
    await r.fulfill({ response: res, body: b.replace(/window\.JIG_ENVS=\[[^\]]*\]/, 'window.JIG_ENVS=["SIT","PT","UAT","PREPROD"]') });
  });
}
const frameApi = (page) => page.frames().find((f) => { try { return new URL(f.url()).pathname === '/api'; } catch { return false; } });

/** Bên app: nạp collection và Settings vào cầu thử (qua trang API, cùng origin), mở lại màn, chờ cây có request. Trả frame của màn API. */
async function seed(page) {
  const base = await server();
  let f = frameApi(page);
  if (!f) throw new Error('không thấy iframe /api của shell');
  const post = (u, b) => f.evaluate(async ([u2, b2]) => (await fetch(u2, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b2) })).json(), [u, b]);
  const envs = ((await f.evaluate(async () => (await (await fetch('/api/trang')).json()).envs)) || []);
  await post('/api/nhap', { du_lieu: JSON.stringify(COLL), env: envs[0] || 'SIT' });
  // base URL «<server giả>/<env>.eduai.corp.example»: tooltip của {{baseUrl}} là dữ liệu như https://<env>.eduai.corp.example của prototype, không có mảnh chữ nào
  // trùng mã trang (so.py chỉ so nhãn tĩnh; «http://127.0.0.1:<cổng>/sit» bị tính là tĩnh vì mảnh «http»)
  const k = await post('/api/cai', { goc: Object.fromEntries(envs.map((e) => [e, `${base}/${String(e).toLowerCase()}.eduai.corp.example`])), bien: {}, kc: { realm: {} } });
  if (k.loi) throw new Error('cầu thử từ chối Settings: ' + k.loi);
  await envMau(page);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelectorAll('#rail svg').length > 0, null, { timeout: 15000 }).catch(() => {});
  for (let i = 0; i < 60 && !(f = frameApi(page)); i++) await page.waitForTimeout(250);
  await f.waitForSelector('.ap-r', { timeout: 15000 });
  await page.waitForTimeout(400);
  return f;
}
const proto = (page) => page.mainFrame();
const send = async (f) => { await f.click('[data-send]'); };

module.exports = {
  // Mở màn, request đầu (Health) được chọn, chưa gửi: Response rỗng
  'chua-gui': async (page, ben) => { if (ben === 'app') await seed(page); },
  // Trạng thái mặc định (chay.cjs gọi _mac_dinh, D-27): bên app cùng collection mẫu của prototype
  _mac_dinh: async (page, ben) => { if (ben === 'app') await seed(page); },
  // Đang gửi: nút Sending…, thanh tiến độ, skeleton
  'dang-gui': async (page, ben) => {
    if (ben === 'app') { slow = true; const f = await seed(page); await send(f); await page.waitForTimeout(300); return; }
    await page.evaluate(() => { window.JIG.sleep = () => new Promise((r) => setTimeout(r, 60000)); });
    await send(proto(page));
  },
  // Có response: 200 OK, JSON tô màu, Pretty · Raw · Headers
  'co-response': async (page, ben) => {
    slow = false;
    const f = ben === 'app' ? await seed(page) : proto(page);
    await send(f); await page.waitForTimeout(1500);
  },
  // Lỗi: UAT, Active sessions trả 401 (prototype: callout token expired; Jig: M-P6)
  'loi': async (page, ben) => {
    slow = false;
    const f = ben === 'app' ? await seed(page) : proto(page);
    await f.click('#env-chung [data-env="UAT"], [data-envbar] [data-env="UAT"]');
    await page.waitForTimeout(300);
    await f.click('.ap-r:has-text("Active sessions")');
    await send(f); await page.waitForTimeout(1500);
  },
  // Hộp xác nhận ghi ở SIT: Create session → hộp Confirmation code (AC-307)
  'hop-ghi': async (page, ben) => {
    slow = false;
    const f = ben === 'app' ? await seed(page) : proto(page);
    await f.click('.ap-r:has-text("Create session")');
    await send(f); await page.waitForTimeout(600);
  },
};

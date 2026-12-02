// man/ssh/tests/trang_thai.cjs — trạng thái P4 của màn SSH cho `make do-1-1 MAN=ssh TRANG_THAI=<tên>` (tests/proto/chay.cjs), PRD Jig Midnight §8:
// chưa có host (mặc định, không cần hàm), có host, Explorer ẩn, menu host, menu chuột phải, Go to Folder, hàng đợi upload, tab tệp Unsaved, dải changed,
// cộng hộp Add host. ben: 'proto' (prototype/index.html#ssh) hay 'app' (shell Jig, màn trong iframe section.man.dang).
// Cầu thử của do_1_1.sh không có Host thật (CAU_SSH_BIN=/usr/bin/false, không tmux): phía app giả phản hồi của cầu cho /ssh/* bằng page.route
// (đồ giả của phép đo, như Jenkins, Argo giả; mã của màn không đổi), rồi nạp lại trang. Terminal không nối được (WebSocket không có) là đúng M-S1.
// Đồ giả chép dữ liệu mẫu của prototype (screens/ssh.js: hostsOf, makeFs, logText; workspace đầu EduAI, env đầu SIT, người dùng khoalv) để hai bên
// cùng dữ liệu: cùng host, cùng cây (thư mục con mang số mục như cầu đếm, nguon/ssh/ls.py), cùng chữ tệp. Hai bên cùng thư mục mở (~/app, ~/app/logs)
// và cùng tuổi lượt đọc ở chân Explorer lúc đo (`Updated just now` hay `Updated <n>s ago`, theo bên prototype).
const ME = 'khoalv';
const H = '/home/' + ME;
const SVCS = ['bff-workshop', 'classroom-session', 'eaw-payment', 'lesson-authoring'];
const ENVS = { SIT: 21, PT: 31, UAT: 41, PREPROD: 51 };
const HOSTS = Object.entries(ENVS).flatMap(([e, b]) => [['app-01', 11], ['app-02', 12], ['worker-01', 21], ['bastion', 5]].map(([n, ip]) => ({ ten: `eaw-${e.toLowerCase()}-${n}`, dia_chi: `10.20.${b}.${ip}` })));
const HOST = HOSTS[0].ten; // eaw-sit-app-01: host đầu của prototype
const LUC = 1764460000;
const logText = (svc, n = 14) => Array.from({ length: n }, (_, k) => {
  const ts = new Date((LUC - (n - k) * 7) * 1000).toISOString().replace('T', ' ').slice(0, 19), lv = k % 9 === 5 ? 'WARN ' : svc.includes('payment') && k % 9 === 7 ? 'ERROR' : 'INFO ';
  const msg = lv === 'WARN ' ? 'slow query 812ms on lesson_drafts' : lv === 'ERROR' ? 'VNPAY callback rejected: hash mismatch' : ['GET /health 200 3ms', 'POST /graphql 200 41ms', 'consumer: 12 messages acked', 'GET /v1/sessions/active 200 18ms'][k % 4];
  return `${ts} ${lv} ${svc}  ${msg}`;
}).join('\n') + '\n';
const CHU = {
  [H + '/app/README.md']: `# ${SVCS[0]} on ${HOST}\n\nThis host runs the **EduAI** services in Docker.\n\n## Useful commands\n\n- \`docker compose ps\` — what is running\n- \`docker compose logs -f ${SVCS[0]}\` — follow the log\n- \`./scripts/deploy.sh <tag>\` — deploy a tag\n\n> Logs rotate every night at 00:00.\n`,
  [H + '/notes.md']: '# Notes\n\n- Check disk before deploy\n- Ping **Cong** after rollback\n',
  ...Object.fromEntries(SVCS.map((s) => [`${H}/app/logs/${s}.log`, logText(s)])),
  [`${H}/app/logs/${SVCS[0]}.log.1`]: logText(SVCS[0], 6),
};
// Cây như makeFs của prototype; «tên/» là thư mục
const TREE = {
  [H]: ['app/', 'scripts/', 'tmp/', '.ssh/', '.bash_history', 'notes.md'],
  [H + '/app']: ['config/', 'logs/', 'public/', '.env', 'README.md', 'docker-compose.yml'],
  [H + '/app/config']: ['app.yaml'],
  [H + '/app/logs']: [...SVCS.map((s) => s + '.log'), SVCS[0] + '.log.1'],
  [H + '/app/public']: ['index.html'],
  [H + '/scripts']: ['deploy.sh', 'rollback.sh'],
  [H + '/tmp']: [],
  [H + '/.ssh']: ['authorized_keys', 'config'],
};
// một mục như /ssh/thu-muc-nhieu trả: thư mục con mang số mục (cầu đếm cùng lệnh ls)
const muc = (dir, x) => (x.endsWith('/')
  ? { ten: x.slice(0, -1), thu_muc: true, co: 4096, luc: LUC, so: (TREE[dir + '/' + x.slice(0, -1)] || []).length }
  : { ten: x, thu_muc: false, co: (CHU[dir + '/' + x] || '').length || 64, luc: LUC });
const STATUS = (phien) => ({ may: HOSTS, phien: phien ? { [HOST]: { tabs: [{ id: '@1', dang: true, ten: '', host: 'tmux' }], ket_noi: 'xong', con_phut: 230, han_phut: 240, tach: [], dut: false } } : {}, giu: [], giu_so: {}, giu_host: true, toi_da: 6, han_phut: 240 });
const frame = (page) => page.frames().find((f) => /\/ssh(\?|$)/.test(f.url())) || page.mainFrame();
const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) });
const dirsRoute = (sua = (ds) => ds) => (r) => {
  const t = JSON.parse(r.request().postData() || '{}');
  json(r, { nha: H, ds: (t.ds || []).map((d) => { const p = d === '~' ? H : d; return TREE[p] ? { duong: d, that: p, ds: sua(TREE[p].map((x) => muc(p, x))), cat: false, tran: 2000 } : { duong: d, mat: true }; }) });
};

// Đồ giả của cầu: danh sách host như prototype; phien: host đầu đã có Phiên (một terminal), Explorer đọc ~
async function appRoutes(page, phien) {
  await page.route(/\/ssh\/su-kien/, (r) => r.fulfill({ status: 404, body: '' })); // trang về hỏi định kỳ /ssh/trang-thai
  await page.route(/\/ssh\/trang-thai/, (r) => json(r, STATUS(phien)));
  await page.route(/\/ssh\/them-host/, (r) => json(r, r.request().method() === 'GET' ? { env: {}, bastion: { SIT: 'bastion-sit' }, include: true } : { ok: true, ten: 'x' }));
  await page.route(/\/ssh\/thu-muc-nhieu/, dirsRoute());
  await page.route(/\/ssh\/tep$/, (r) => { const t = JSON.parse(r.request().postData() || '{}'), chu = CHU[t.duong] || ''; json(r, { kieu: 'chu', co: chu.length, chu, ban: '1 ' + chu.length, sua: true, ly_do: '', crlf: false }); });
  await page.route(/\/ssh\/(tab|mo)$/, (r) => json(r, { ok: true }));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1500);
  return frame(page);
}
// Có host: như prototype, ~/app và ~/app/logs đang mở (hostState: open, loaded)
async function appHost(page) {
  const f = await appRoutes(page, true);
  await f.waitForSelector('.sh-row', { timeout: 10000 }).catch(() => {});
  for (const d of ['/app', '/app/logs']) { await f.locator(`.sh-row[data-p="${H}${d}"]`).click().catch(() => {}); await page.waitForTimeout(400); }
  return f;
}
async function protoHost(page) {
  await page.click('[data-hp]');
  await page.waitForTimeout(150);
  await page.locator('[data-h]').first().click();
  await page.waitForTimeout(1200); // Connecting 500 ms + Attached 350 ms của prototype
  return page.mainFrame();
}
const host = (page, ben) => (ben === 'proto' ? protoHost(page) : appHost(page));
const fr = (page, ben) => (ben === 'proto' ? page.mainFrame() : frame(page));
// Tuổi lượt đọc ở chân Explorer lúc đo như bên prototype: app đọc lại tự động (không bấm Refresh now nên không có toast `Explorer refreshed`),
// rồi chờ hai nhịp đồng hồ khi prototype đang ở `Updated <n>s ago`
async function tuoi(page, ben, ago) {
  if (ben !== 'app') return;
  await frame(page).evaluate(() => window.JIG.ssh.refresh());
  if (ago) await page.waitForTimeout(2200);
}

module.exports = {
  // Trạng thái mặc định (chay.cjs gọi _mac_dinh, D-27): bên app có danh sách host mẫu của prototype, chưa mở host
  _mac_dinh: async (page, ben) => { if (ben === 'app') await appRoutes(page, false); },
  'menu-host': async (page, ben) => { if (ben === 'app') await appRoutes(page, false); await fr(page, ben).click('[data-hp]'); await page.waitForTimeout(400); },
  'add-host': async (page, ben) => { if (ben === 'app') await appRoutes(page, false); const f = fr(page, ben); await f.click('[data-hp]'); await page.waitForTimeout(200); await f.click('[data-add-host]'); await page.waitForTimeout(400); },
  'explorer-an': async (page, ben) => { await fr(page, ben).click('[data-side]'); await page.waitForTimeout(500); },
  // Chuột: prototype bấm host trong menu rồi menu đóng, chuột nằm trên một hàng thư mục của cây (nút hàng hiện). Hai bên đặt chuột lên cùng một hàng
  // Tuổi lượt đọc: hai bên chờ quá 2 giây (`Updated <n>s ago`), không để rơi vào ranh giới `just now` theo thời gian bấm của từng bên
  'co-host': async (page, ben) => { const f = await host(page, ben); await f.hover(`.sh-row[data-p="${H}/scripts"]`); if (ben === 'proto') await page.waitForTimeout(2200); await tuoi(page, ben, true); },
  'menu-phai': async (page, ben) => { const f = await host(page, ben); await tuoi(page, ben, true); await f.locator('.sh-row').nth(1).click({ button: 'right' }); await page.waitForTimeout(300); },
  'go-to-folder': async (page, ben) => { const f = await host(page, ben); await tuoi(page, ben, true); await f.click('[data-go]'); await page.waitForTimeout(300); },
  'upload': async (page, ben) => {
    const f = await host(page, ben);
    if (ben === 'app') await page.route(/\/ssh\/len$/, () => {}); // không trả lời: hàng đợi đứng ở % và Cancel
    await f.hover(`.sh-row[data-p="${H}/scripts"]`); // chuột đặt trước khi tải lên: hàng đợi đo lúc còn ở % như nhau hai bên
    await f.setInputFiles('[data-file-in]', [{ name: 'notes.md', mimeType: 'text/plain', buffer: Buffer.from('x') }, { name: 'build.log', mimeType: 'text/plain', buffer: Buffer.from('y'.repeat(4000)) }]);
    await page.waitForTimeout(300);
  },
  'tep-unsaved': async (page, ben) => {
    const f = await host(page, ben);
    await f.locator('.sh-row[data-p$="/app/README.md"]').click();
    await page.waitForTimeout(700);
    // gõ một ký tự ở cuối tệp như ở textarea của prototype (focus đặt con trỏ ở cuối)
    if (ben === 'proto') await f.locator('.sh-ed-ta').type('x');
    else { const cm = f.locator('.cm-content'); if (await cm.count()) { await cm.click(); await page.keyboard.press('Meta+ArrowDown'); await page.keyboard.type('x'); } else await f.locator('.sh-ed-ta').type('x'); }
    await page.waitForTimeout(300);
    await tuoi(page, ben, true);
    // chuột về hàng README như prototype (textarea nhận chữ mà chuột không rời hàng vừa bấm; bên app bấm vào CodeMirror nên chuột đã rời)
    await f.hover(`.sh-row[data-p="${H}/app/README.md"]`); await page.waitForTimeout(250);
  },
  'changed': async (page, ben) => {
    // prototype: lượt đọc lại thứ hai làm hai tệp log lớn lên (mtime mới), nên mở log đầu rồi chờ hai lượt (20 s). App: một lượt đọc tự động thấy log lớn lên.
    // Cuối cùng hai bên đặt chuột lên cùng một hàng tệp khác (lượt đọc đầu của prototype chèn một log mới phía trên, hàng dưới chuột đã đổi)
    if (ben === 'proto') {
      const f = await host(page, ben);
      await f.locator('.sh-row[data-p*="/app/logs/"][data-p$=".log"]').first().click();
      await page.waitForTimeout(20800);
      await f.hover(`.sh-row[data-p$="/app/logs/${SVCS[1]}.log"]`);
      return;
    }
    const f = await appHost(page);
    await f.locator(`.sh-row[data-p$="/app/logs/${SVCS[0]}.log"]`).click();
    await page.waitForTimeout(700);
    await page.unroute(/\/ssh\/thu-muc-nhieu/);
    await page.route(/\/ssh\/thu-muc-nhieu/, dirsRoute((ds) => ds.map((x) => (x.ten === SVCS[0] + '.log' ? { ...x, co: x.co + 900, luc: x.luc + 60 } : x))));
    await tuoi(page, ben, true);
    await f.hover(`.sh-row[data-p$="/app/logs/${SVCS[1]}.log"]`);
  },
};

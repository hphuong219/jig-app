// Trạng thái P4 của màn Waiting cho tests/proto/chay.cjs (make do-1-1 MAN=cho TRANG_THAI=<tên>), PRD §8: tab Jenkins có build (UAT, PROD), rỗng,
// hộp Approve, hộp Reject; tab GitLab có MR, rỗng, hộp Merge (D-16). Mỗi hàm đưa hai bên về cùng trạng thái; ben là 'proto' hay 'app'.
// Bên app: cầu thử của do_1_1.sh có Jenkins, GitLab giả rỗng, nên trước mỗi trạng thái chặn lời gọi cầu của màn (page.route, chỉ trong trình duyệt đo)
// và trả ĐÚNG dữ liệu mẫu của prototype: mở prototype ở một trang phụ cùng trình duyệt (URL prototype là tham số đầu của chay.cjs), đọc JIG.jk, JIG.gl,
// MOCK rồi đổi sang khuôn của GET /cho/doc. Sau đó JIG.cho.reload() dựng lại như lần mở đầu (không toast, không đánh dấu build mới).
const PROTO = String(process.argv[2] || '').replace(/\/$/, '');
const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) });
const scr = (page, ben) => (ben === 'app' ? page.frames().find((x) => /\/cho(\?|$)/.test(x.url())) || page.mainFrame() : page.mainFrame());
const wait = (page, ms = 450) => page.waitForTimeout(ms);

// Dữ liệu mẫu của prototype ở workspace ws, đổi sang khuôn /cho/doc (man/cho/cau/board.py)
async function protoData(page, ws, mut) {
  const p = await page.context().newPage();
  try {
    await p.addInitScript((w) => { try { localStorage.setItem('jigp-ws', JSON.stringify(w)); } catch { /* bỏ qua */ } }, ws);
    await p.goto(PROTO + '/index.html#cho', { waitUntil: 'load', timeout: 30000 });
    await p.waitForTimeout(900);
    return await p.evaluate((m) => {
      const J = window.JIG, G = J.gl, ws = window.MOCK.workspaces.find((w) => w.id === J.workspace) || window.MOCK.workspaces[0], now = Date.now();
      const envs = J.jk.approvalEnvs(ws);
      const build = envs.flatMap((e) => J.jk.pending(ws, e).map((j) => ({
        url: `http://jenkins.gia.invalid/job/${e}/job/${j.svc}/${j.id}/`, id: 'in' + j.id, env: e, repo: j.svc, so: j.id, ai: j.by.name, ai_id: j.by.handle, cua_toi: false,
        luc: j.at || j.since, cho_tu: j.since, tag: j.tag, rc_tag: j.tag, image_tag: '', so_input: 1, co_tham_so: false, duoc: true, cum: e === 'PROD' ? 'prod' : 'nonprod', du_an: 'pay', ten: 'Pay Core',
        stage: J.jk.STEPS.map((s, i) => ({ ten: s.n, tt: j.steps[i].st })).filter((x) => x.tt !== 'na'),
      })));
      const open = m === 'gl-rong' ? [] : G.mrs(ws).filter((x) => x.state === 'opened');
      // 'gl-duyet' (hộp Merge): MR cập nhật lâu nhất chỉ còn thiếu lượt duyệt của tôi thì coi như tôi đã duyệt, và vẫn nằm trong danh sách
      const cho = m === 'gl-duyet' ? open.filter(G.needsMe).sort((a, b) => b.upd - a.upd).find((x) => !x.threads && G.mergeBlock(x) === 'Needs 1 more approval') : null;
      if (cho) cho.by.push(G.ME());
      const row = (x) => ({ pid: 1, iid: x.iid, repo: x.repo, tieu_de: x.title, url: '', sha: 's' + x.iid, nguon: x.src, dich: x.tgt, tac_gia: G.person(x.author).name,
        luc: new Date(now - x.upd * 6e4).toISOString(), nhap: x.draft, xung_dot: x.conflicts, pipeline: x.pipe, nguoi_duyet: x.by.map((h) => G.person(h).name), can: x.need,
        da_duyet: G.approvedByMe(x), duoc: !x.draft && x.author !== G.ME(), gop: G.mergeable(x) ? 'mergeable' : x.threads ? 'discussions_not_resolved' : 'not_approved', quyen_gop: true,
        threads: x.threads || 0, du_an: 'pay', ten: 'Pay Core' });
      // AC-376: Jenkins PROD sẵn sàng (C-PROD-1) để hàng PROD của jk-prod chọn được như prototype
      return { hop: cho ? `${cho.repo} !${cho.iid}` : '', ws: { ma: '', ten: ws.name }, du_an: [{ ma: 'pay', ten: 'Pay Core' }], dang: 'pay', envs, chua_dat: [], build, mr: open.filter((x) => x === cho || G.needsMe(x)).map(row), mr_da: open.filter((x) => x !== cho && G.approvedByMe(x)).map(row),
        nhom: [ws.gitlabGroup], loi: [], mot_phan: [], prod: { nguon: 'jenkins', trang_thai: 'san_sang', ma: null, ly_do: '', sua: 'setup:prod:jenkins' }, prod_envs: envs.filter((e) => e === 'PROD'), prod_loi: [], prod_co: { co: envs.includes('PROD'), jenkins: envs.includes('PROD'), argo: false }, dem: build.length + open.filter(G.needsMe).length, luc: '', doc: [], ngoai: { ds: [], dem: 0, loi: [], dang_doc: [] } };
    }, mut || '');
  } finally {
    await p.close();
  }
}

async function prep(page, ben, { ws = 'eduai', mut = '' } = {}) {
  if (ben === 'proto') {
    if (ws !== 'eduai') { await page.evaluate((w) => localStorage.setItem('jigp-ws', JSON.stringify(w)), ws); await page.reload({ waitUntil: 'load' }); await wait(page, 900); }
    if (mut === 'gl-rong') await page.evaluate(() => { const ws = window.MOCK.workspaces.find((w) => w.id === window.JIG.workspace); window.JIG.gl.mrs(ws).forEach((m) => { m.state = 'merged'; }); });
    return;
  }
  const d = await protoData(page, ws, mut);
  await page.route(/\/cho\/doc(\?|$)/, (r) => json(r, d));
  await page.route(/\/ma\/nho$/, (r) => json(r, { nho: false, den: 0, luc: '', gio: 4 }));
  await page.route(/\/cho\/duyet\/nhieu$/, (r) => { const b = JSON.parse(r.request().postData() || '{}'); json(r, { kq: (b.muc || []).map((x) => ({ ...x, ten: x.url, ok: true })) }); });
  await page.route(/\/cho\/mr\/duyet$/, (r) => { const b = JSON.parse(r.request().postData() || '{}'); json(r, { kq: (b.muc || []).map((x) => ({ ...x, ten: '', ok: true })) }); });
  const f = scr(page, ben);
  await f.waitForFunction(() => window.JIG && window.JIG.cho && window.JIG.cho.reload, null, { timeout: 10000 });
  await f.evaluate(() => window.JIG.cho.reload());
  await wait(page, 900);
  return d;
}
// Chip đọc tự động (poller 30 s, ui/jig.js ‖ prototype jenkins.js, cùng một công thức): chữ là tuổi của lần đọc gần nhất, dữ liệu thời gian chứ không
// phải nhãn. Bên app lần đọc gần nhất là JIG.cho.reload() trong prep, bên prototype là lúc dựng màn, nên lúc probe hai bên lệch nhau dưới 1 giây quanh
// ngưỡng 2 s («Updated just now» ‖ «Updated 2s ago»). Mọi trạng thái tab Jenkins chờ tới khi chip của bên đó đã qua ngưỡng (≥ 2 s, không đang đọc)
// rồi mới probe; so.py đổi số thành «#», còn «· next in #s» ‖ «· paused» vẫn được so.
const settle = (page, ben) => scr(page, ben).waitForFunction(() => {
  const t = document.querySelector('[data-live] [data-t]');
  return !t || /^Updated \d+s ago · /.test(t.textContent);
}, null, { timeout: 5000 }).catch(() => {});
const click = async (page, ben, sel, ms) => { const f = scr(page, ben); if (await f.locator(sel).count()) await f.click(sel); await wait(page, ms); };
const env = (page, ben, e) => click(page, ben, `.ch-envseg [data-env="${e}"]`, 500);
const tab = (page, ben, t) => click(page, ben, `.tabs [data-id="${t}"]`, 600);

module.exports = {
  // Trạng thái mặc định (mở màn, không bấm gì): bên app nhận dữ liệu mẫu của prototype như mọi trạng thái khác; không có thì cầu thử của
  // do_1_1.sh (Jenkins giả không có build chờ input, Project pay có PT) vẽ khuôn rỗng của PT, so với danh sách build của prototype: lệch dữ liệu,
  // không phải lệch trang. Tên bắt đầu bằng «_» nên do_1_1_mac_chay.sh không liệt kê nó thành trạng thái riêng; chay.cjs gọi nó khi TRANG_THAI rỗng
  // (đề xuất cho tests/proto, xem báo cáo đợt sửa của màn cho).
  async _mac_dinh(page, ben) { await prep(page, ben); await settle(page, ben); },
  // Tab Jenkins, env UAT, có build chờ duyệt (mặc định tích hết)
  async 'jk-uat'(page, ben) { await prep(page, ben); await tab(page, ben, 'jenkins'); await env(page, ben, 'UAT'); await settle(page, ben); },
  // Workspace có PROD (CFM của prototype), env PROD: card .ch-env.prod, gợi ý gõ env
  async 'jk-prod'(page, ben) { await prep(page, ben, { ws: 'cfm' }); await tab(page, ben, 'jenkins'); await env(page, ben, 'PROD'); await settle(page, ben); },
  // Duyệt hết UAT: khuôn rỗng của env kèm nút nhảy env khác
  async 'jk-rong'(page, ben) {
    await prep(page, ben); await tab(page, ben, 'jenkins'); await env(page, ben, 'UAT');
    await click(page, ben, '[data-apv]', 300);
    const f = page.mainFrame() === scr(page, ben) ? page.mainFrame() : scr(page, ben);
    await f.fill('.modal [data-c]', '1234'); await f.click('.modal-foot .btn:last-child'); await wait(page, 1200); await settle(page, ben);
  },
  async 'hop-approve'(page, ben) { await prep(page, ben); await tab(page, ben, 'jenkins'); await env(page, ben, 'UAT'); await click(page, ben, '[data-apv]', 400); await settle(page, ben); },
  async 'hop-reject'(page, ben) { await prep(page, ben); await tab(page, ben, 'jenkins'); await env(page, ben, 'UAT'); await click(page, ben, '[data-rej]', 400); await settle(page, ben); },
  async 'gl-mr'(page, ben) { await prep(page, ben); await tab(page, ben, 'gitlab'); },
  // Hộp Merge (D-16: đúng prototype screens/cho.js:196, chỉ xác nhận), cùng một MR ở hai bên. Prototype còn nút Approve: bấm duyệt rồi bấm Merge.
  // App không có Approve ở Waiting (duyệt MR làm trên GitLab): dữ liệu 'gl-duyet' đã đủ duyệt đúng MR đó, bấm Merge ngay.
  async 'hop-merge'(page, ben) {
    const d = await prep(page, ben, { mut: 'gl-duyet' }); await tab(page, ben, 'gitlab');
    const f = scr(page, ben);
    if (ben === 'app') {
      if (!d.hop) throw new Error('không có MR merge được');
      await f.locator('label.ch-grow', { hasText: d.hop }).locator('[data-act=merge]').click(); await wait(page, 500); return;
    }
    const k = await f.evaluate(() => {
      // Hàng đầu (cùng thứ tự ở hai bên: cập nhật lâu nhất trên cùng) còn thiếu đúng một lượt duyệt và không còn thread: duyệt xong là merge được
      const r = [...document.querySelectorAll('label.ch-grow[data-k]')].find((x) => x.querySelector('[data-act=approve]') && !/thread/.test(x.querySelector('.ch-meta').textContent)
        && x.querySelector('[data-act=merge]').parentNode.getAttribute('data-tip') === 'Needs 1 more approval');
      return r ? r.getAttribute('data-k') : '';
    });
    if (!k) throw new Error('không có MR merge được sau một lần duyệt');
    await f.click(`label.ch-grow[data-k="${k}"] [data-act=approve]`); await wait(page, 500);
    await f.click(`label.ch-grow[data-k="${k}"] [data-act=merge]`); await wait(page, 500);
  },
  async 'gl-rong'(page, ben) { await prep(page, ben, { mut: 'gl-rong' }); await tab(page, ben, 'jenkins'); await tab(page, ben, 'gitlab'); },
};

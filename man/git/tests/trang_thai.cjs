// Trạng thái P4 của màn GitLab cho tests/proto/chay.cjs (make do-1-1 MAN=git TRANG_THAI=<tên>), PRD §8: năm bộ lọc, rỗng, chọn nhiều, ngăn kéo,
// hộp Merge (một, nhiều), hộp Close, tab Tags trước và sau kế hoạch. Mỗi hàm đưa hai bên về cùng trạng thái; ben là 'proto' hay 'app'.
// Bên app: cầu thử của do_1_1.sh có GitLab giả rỗng, nên trước mỗi trạng thái chặn lời gọi cầu của màn (page.route, chỉ trong trình duyệt đo)
// và trả MR mẫu của prototype (man/git/tests/mau_mr.cjs đọc SEED của prototype/screens/git.js), rồi đọc lại bằng JIG.git.reload() (không toast).
const MAU = require('./mau_mr.cjs');

const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) });
async function prep(page, ben, rong = false) {
  if (ben !== 'app') return;
  await page.route(/\/git\/mr\/ds\?/, (r) => { const d = MAU.ds(new URL(r.request().url()).searchParams.get('state')); return json(r, rong ? { ...d, mr: [] } : d); });
  await page.route(/\/git\/mr\/xem\?/, (r) => json(r, MAU.xem(new URL(r.request().url()).searchParams.get('iid'))));
  await page.route(/\/git\/repos$/, (r) => json(r, { repo: MAU.REPOS }));
  await page.route(/\/tag\/ke-hoach$/, (r) => json(r, MAU.keHoach(JSON.parse(r.request().postData() || '{}').dong || [])));
  const f = scr(page, ben);
  await f.waitForFunction(() => window.JIG && window.JIG.git && window.JIG.git.reload, null, { timeout: 10000 });
  await f.evaluate(() => window.JIG.git.reload());
  await page.waitForTimeout(500);
}
// Khung màn: prototype vẽ thẳng trong trang; Jig vẽ trong iframe của section.man.dang
const scr = (page, ben) => (ben === 'app' ? page.frames().find((x) => /\/git(\?|$)/.test(x.url())) || page.mainFrame() : page.mainFrame());
const click = async (page, ben, sel) => { await scr(page, ben).click(sel); await page.waitForTimeout(450); };
const tick = async (page, ben, keys) => { for (const k of keys) await scr(page, ben).check(`[data-k="${k}"] [data-pick]`); await page.waitForTimeout(400); };

const H = {
  // Mặc định có dữ liệu (lọc Open)
  async 'co-mr'(page, ben) { await prep(page, ben); },
  // Trạng thái mặc định (chay.cjs gọi _mac_dinh, D-27): bên app cùng MR mẫu của prototype
  async _mac_dinh(page, ben) { await prep(page, ben); },
  // P4 rỗng: nhóm không có MR nào (khuôn mà trạng thái mặc định của app vẽ với GitLab giả rỗng của cầu thử). Prototype: xoá mảng MR của
  // workspace (JIG.gl.mrs trả mảng trong bộ nhớ) rồi vẽ lại bằng cách đổi tab; app: cầu trả danh sách rỗng cùng nhóm.
  async rong(page, ben) {
    if (ben === 'app') { await prep(page, ben, true); return; }
    await page.evaluate(() => { window.JIG.gl.mrs({ id: 'eduai' }).length = 0; });
    await click(page, ben, '.tabs [data-id=tag]'); await click(page, ben, '.tabs [data-id=mr]');
  },
  async 'loc-me'(page, ben) { await prep(page, ben); await click(page, ben, '.gl-filter [data-f=me]'); },
  async 'loc-mine'(page, ben) { await prep(page, ben); await click(page, ben, '.gl-filter [data-f=mine]'); },
  async 'loc-merged'(page, ben) { await prep(page, ben); await click(page, ben, '.gl-filter [data-f=merged]'); },
  async 'loc-closed'(page, ben) { await prep(page, ben); await click(page, ben, '.gl-filter [data-f=closed]'); },
  async 'tim-rong'(page, ben) { await prep(page, ben); await scr(page, ben).fill('[data-q]', 'khong-co-gi'); await page.waitForTimeout(300); },
  async 'chon-nhieu'(page, ben) { await prep(page, ben); await tick(page, ben, ['ai-store !142', 'bff-workshop !388']); },
  async drawer(page, ben) { await prep(page, ben); await click(page, ben, '[data-k="eaw-payment !66"] .gl-title'); await page.waitForTimeout(400); },
  async 'merge-mot'(page, ben) { await prep(page, ben); await click(page, ben, '[data-k="bff-workshop !388"] [data-act=merge]'); },
  async 'merge-nhieu'(page, ben) { await prep(page, ben); await tick(page, ben, ['bff-workshop !388', 'file-management !77']); await click(page, ben, '[data-bulk] [data-b=merge]'); },
  // Hộp Approve nhiều MR (prototype git.js:191; bên app cùng hộp, M-G1 chỉ thêm hộp cho một MR)
  async 'duyet-nhieu'(page, ben) { await prep(page, ben); await tick(page, ben, ['ai-store !142', 'bff-workshop !388']); await click(page, ben, '[data-bulk] [data-b=approve]'); },
  // Hộp Create tags (gõ TAG, prototype git.js:313) sau kế hoạch
  async 'tags-tao'(page, ben) { await H['tags-ke-hoach'](page, ben); await click(page, ben, '[data-out] [data-go]'); },
  async close(page, ben) { await prep(page, ben); await click(page, ben, '[data-k="ai-store !142"] [data-act=close]'); },
  async tags(page, ben) { await prep(page, ben); await click(page, ben, '.tabs [data-id=tag]'); await page.waitForTimeout(300); },
  async 'tags-ke-hoach'(page, ben) {
    await prep(page, ben); await click(page, ben, '.tabs [data-id=tag]'); await page.waitForTimeout(300);
    for (const r of ['ai-store', 'assignment-practice', 'bff-master-workshop']) await scr(page, ben).check(`.gl-repos input[value="${r}"]`);
    await click(page, ben, '[data-plan]'); await page.waitForTimeout(900);
  },
};
module.exports = H;

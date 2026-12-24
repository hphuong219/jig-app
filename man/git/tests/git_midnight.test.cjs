// AC-279 đến AC-284 phần trang (FR-186 đến FR-191): man/git/trang/git.js THẬT (ES module, import ui/jig.js thật) chạy trên DOM giả (tests/dom_gia.cjs),
// cầu giả trả theo đường (/git/mr/ds, /git/mr/xem, /mr/gop, /mr/gop-nhieu, /git/mr/dong, /git/repos, /tag/…), dữ liệu là MR mẫu
// của prototype (man/git/tests/mau_mr.cjs đọc SEED của prototype/screens/git.js). Không trình duyệt; 1:1 bố cục, pixel đo bằng make do-1-1 MAN=git.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { taoDom, suKien } = require('../../../tests/dom_gia.cjs');
const MAU = require('./mau_mr.cjs');

const G = path.join(__dirname, '..', '..', '..');
const SRC = fs.readFileSync(path.join(G, 'man/git/trang/git.js'), 'utf8');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-git-test-'));
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));
const realSet = setTimeout;
const ngat = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const cho = (ms) => new Promise((r) => realSet(r, ms));

// window giả dùng chung (ui/jig.js giữ window lúc nạp); mỗi kịch bản một document và một bản git.js mới
const nghe = {};
const kho = {};
globalThis.window = {
  addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1440, innerHeight: 900, location: { hash: '#git', reload() {} },
  history: { replaceState() {} }, navigator: {}, console: { error() {} },
};
window.top = window;
let JIG; let n = 0;
test.before(async () => { ({ JIG } = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href)); JIG.TOAST_MS = 5; });

/** Mở màn với cầu giả. cau: { '<đường không query>': (url, thân) => JSON }. Trả các hàm thao tác. */
async function mo(cau = {}, { truoc } = {}) {
  const doc = taoDom({ tuTao: false }); doc.readyState = 'complete'; doc.hidden = false;
  const view = doc.createElement('main'); view.className = 'view'; view.id = 'view'; doc.body.append(view);
  window.document = doc; globalThis.document = doc;
  const goi = [];
  const mac = {
    '/git/mr/ds': (u) => MAU.ds(new URL('http://x' + u).searchParams.get('state')),
    '/git/mr/xem': (u) => MAU.xem(new URL('http://x' + u).searchParams.get('iid')),
    '/git/repos': () => ({ repo: MAU.REPOS }),
  };
  window.fetch = async (u, o = {}) => {
    const p = String(u).split('?')[0], b = o.body ? JSON.parse(o.body) : null;
    goi.push({ u: String(u), p, b, m: o.method || 'GET' });
    const f = cau[p] || mac[p];
    const r = f ? await f(String(u), b) : { loi: 'không có ' + p };
    return { json: async () => JSON.parse(JSON.stringify(r)) };
  };
  if (truoc) truoc();
  const f = path.join(TMP, `git-${++n}.mjs`);
  fs.writeFileSync(f, SRC.replace("from '/ui/jig.js'", `from ${JSON.stringify(pathToFileURL(path.join(G, 'ui/jig.js')).href)}`));
  await import(pathToFileURL(f).href);
  await ngat(10);
  const $ = (s) => doc.querySelector(s), $$ = (s) => doc.querySelectorAll(s);
  const list = () => $('[data-list]');
  const hang = () => $$('[data-list] [data-k]');
  const k = (repo, iid) => `${repo} !${iid}`;
  const row = (repo, iid) => $(`[data-k="${k(repo, iid)}"]`);
  const bam = (el) => list().onclick(suKien('click', { target: el }));
  const modal = () => [...$$('.backdrop')].filter((b) => !b.classList.contains('out')).pop();
  const nut = (chu) => [...modal().querySelectorAll('.modal-foot .btn')].find((b) => b.textContent.trim() === chu);
  const chon = async (chu) => { const md = modal(), b = nut(chu); assert.ok(b, 'không có nút ' + chu); b.click(); md.dispatchEvent(suKien('click', { target: b })); await ngat(10); };
  const loc = async (id) => { const b = $(`.gl-filter [data-f=${id}]`); $('.gl-filter').onclick(suKien('click', { target: b })); await ngat(); };
  const toast = () => [...$$('.toast')].map((t) => t.textContent.trim());
  return { doc, $, $$, goi, list, hang, row, bam, modal, nut, chon, loc, toast, k };
}
const chu = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null);

test('FR-186 (AC-279) đầu trang, hai tab, bốn bộ lọc có số (không có Needs my approval), bảy cột, sắp cập nhật gần nhất trước, nhãn nguyên văn', async () => {
  const s = await mo();
  assert.equal(chu(s.$('.page-head h1')), 'GitLab');
  assert.equal(chu(s.$('.page-head code[data-group]')), MAU.GROUP.eduai, 'dòng phụ là nhóm GitLab của workspace');
  assert.deepEqual([...s.$$('.page-head .actions .btn')].map(chu), ['Open in GitLab', 'Refresh']);
  assert.deepEqual([...s.$$('.tabs button')].map(chu), ['Merge requests', 'Tags']);
  assert.equal(s.$('.gl-filter').getAttribute('aria-label'), 'Filter merge requests');
  // Đếm: Open 11, Mine theo khoalv, Merged 2, Closed 1
  const dem = Object.fromEntries([...s.$$('.gl-filter [data-f]')].map((b) => [b.getAttribute('data-f'), chu(b.querySelector('.gl-count'))]));
  const seed = MAU.SEED.eduai, open = seed.filter((m) => !m.state);
  assert.deepEqual(dem, { open: String(open.length), mine: String(open.filter((m) => m.author === 'khoalv').length), merged: '2', closed: '1' });
  assert.deepEqual([...s.$$('.gl-filter [data-f]')].map((b) => b.childNodes[0].textContent), ['Open', 'Mine', 'Merged', 'Closed']);
  assert.equal(s.$('[data-q]').getAttribute('placeholder'), 'Search repo, title, author, branch');
  assert.equal(s.$('[data-q]').getAttribute('aria-label'), 'Search merge requests');
  assert.deepEqual([...s.$('.row.head').children].slice(1).map(chu), ['Merge request', 'Author', 'Pipeline', 'Approvals', 'Updated', 'Actions']);
  assert.equal(s.$('.row.head [data-all]').getAttribute('aria-label'), 'Select all you can act on');
  const upd = open.slice().sort((a, b) => a.upd - b.upd).map((m) => s.k(m.repo, m.iid));
  assert.deepEqual(s.hang().map((r) => r.getAttribute('data-k')), upd, 'cập nhật gần nhất trên cùng');
  assert.equal(chu(s.row('workshop-web', 1204).querySelector('.gl-upd')), '6 min ago');
});

test('FR-186 (AC-279) cờ, badge pipeline, vạch approval, Merged/Closed đọc được, tìm và Clear search, câu rỗng B4', async () => {
  const s = await mo();
  const r = s.row('identity-workspace', 215);
  assert.match(chu(r.querySelector('.gl-line1')), /identity-workspace!215Conflicts/);
  assert.equal(chu(s.row('master-workshop-web', 431).querySelector('.badge.warn')), '2 threads');
  const env = s.row('eaw-payment', 66).querySelector('.badge.warn');
  assert.equal(chu(env), 'env'); assert.equal(env.getAttribute('data-tip'), 'Jig check: new env variables missing in UAT, PREPROD');
  assert.deepEqual(['ai-store', 'classroom-session', 'workshop-web', 'eaw-notification'].map((x) => chu([...s.hang()].find((h) => h.getAttribute('data-k').startsWith(x + ' ')).querySelector('.gl-pipe'))), ['passed', 'failed', 'running', 'pending']);
  const ap = s.row('bff-workshop', 388).querySelector('[data-appr]');
  assert.ok(ap.classList.contains('ok')); assert.equal(chu(ap.querySelector('.gl-num')), '2/2'); assert.equal(ap.querySelectorAll('.gl-bars i.on').length, 2);
  assert.equal(chu(s.row('lesson-authoring', 310).querySelector('.gl-acts')), 'MergeClose', 'MR nháp: cờ Draft ở dòng đầu, Actions chỉ Merge, Close');
  await s.loc('merged');
  assert.deepEqual(s.hang().map((h) => h.getAttribute('data-k')), ['bff-platform-console !120', 'learning-insights !203']);
  assert.equal(chu(s.hang()[0].querySelector('.badge.run')), 'Merged');
  await s.loc('closed');
  assert.equal(chu(s.hang()[0].querySelector('.badge.err')), 'Closed');
  await s.loc('open');
  const q = s.$('[data-q]'); q.value = 'PAY-52'; q.oninput(); await ngat();
  assert.deepEqual(s.hang().map((h) => h.getAttribute('data-k')), ['eaw-payment !66'], 'tìm theo nhánh');
  q.value = 'Thu Tran'; q.oninput(); assert.ok(s.hang().every((h) => /Thu Tran/.test(chu(h.querySelector('.gl-author')))), 'tìm theo tên tác giả');
  q.value = '!431'; q.oninput(); assert.deepEqual(s.hang().map((h) => h.getAttribute('data-k')), ['master-workshop-web !431'], 'tìm theo !iid');
  q.value = 'khong-co-gi'; q.oninput();
  assert.deepEqual([chu(s.$('.empty b')), chu(s.$('.empty span')), chu(s.$('[data-clear]'))], ['No merge request matches', 'Try another word.', 'Clear search']);
  s.$('[data-clear]').onclick(); assert.equal(s.$('[data-q]').value, ''); assert.equal(s.hang().length, 11);
});

test('FR-186 (AC-279) câu rỗng theo bộ lọc (kiểm kê B4); lỗi đọc giữ câu 1.22 (L2); nhóm hơn 100 MR', async () => {
  const empty = { mr: [], nhom: 'g/pay', toi: { user: 'khoalv', ten: 'Khoa' }, loi_repo: {}, khong_link: [], day: [] };
  const s = await mo({ '/git/mr/ds': () => empty });
  assert.deepEqual([chu(s.$('.empty b')), chu(s.$('.empty span'))], ['No open merge requests', 'in g/pay']);
  for (const [f, b, sp] of [['mine', 'You have no open merge requests', ''], ['merged', 'No merged merge requests yet', ''], ['closed', 'No closed merge requests', '']]) {
    await s.loc(f); assert.deepEqual([chu(s.$('.empty b')), chu(s.$('.empty span'))], [b, sp], f);
  }
  const e = await mo({ '/git/mr/ds': (u) => (u.includes('opened') ? { mr: [], loi: 'Cannot reach GitLab. Check your VPN or network.', kieu: 'khong_toi', doc_luc: '09:58:00' } : empty) });
  assert.equal(chu(e.$('.empty b')), 'Could not read merge requests.');
  assert.equal(chu(e.$('.empty [data-retry]')), 'Retry');
  assert.equal(chu(e.$('[data-notes] .callout.err')), 'Could not read merge requests. Cannot reach GitLab. Check your VPN or network. Last successful read at 09:58:00.');
  const d = await mo({ '/git/mr/ds': (u) => (u.includes('opened') ? { ...MAU.ds('opened'), day: ['g/pay'], loi_repo: { 'x-svc': 403 }, khong_link: ['web'] } : MAU.ds(new URL('http://x' + u).searchParams.get('state'))) });
  assert.deepEqual([...d.$$('[data-notes] .callout')].map(chu), ['Could not read: x-svc.', 'No GitLab link: web.', 'Showing only the latest 100 for: g/pay.']);
  assert.equal(d.hang().length, 11, 'danh sách vẫn hiện khi chỉ một phần đọc lỗi');
});

test('AC-686 FR-187 bỏ Approve: hàng, ngăn kéo không có Approve, bỏ approve hay Yours; mỗi MR mở chỉ có Merge và Close (nút chữ, kiểu danger)', async () => {
  const s = await mo();
  assert.equal(s.list().querySelectorAll('[data-act=approve],[data-act=unapprove]').length, 0, 'không còn nút Approve, Approved');
  assert.ok(!/Yours/.test(chu(s.list())), 'không còn badge Yours');
  for (const h of s.hang()) assert.equal(chu(h.querySelector('.gl-acts')), 'MergeClose', h.getAttribute('data-k'));
  const x = s.row('ai-store', 142).querySelector('[data-act=close]');
  assert.equal(chu(x), 'Close'); assert.ok(x.classList.contains('btn') && x.classList.contains('sm') && x.classList.contains('danger'));
  assert.equal(x.getAttribute('aria-label'), 'Close ai-store !142');
  s.bam(s.row('ai-store', 142).querySelector('.gl-title')); await ngat(10);
  assert.deepEqual([...s.$$('.drawer-head .btn')].map(chu), ['Open in GitLab', 'Merge', 'Close', '']);
  assert.equal(s.$('.drawer [data-d=approve]'), null);
});

test('FR-187, FR-189 chọn nhiều: thanh nổi Merge N và Close N; ⌘↵ mở hộp Merge; chọn hết mọi MR mở; Close N một hộp, đóng lần lượt, MR hỏng ở lại', async () => {
  const s = await mo({ '/git/mr/dong': (u, b) => (b.iid === 388 ? { loi: 'GitLab refused: your account does not have permission for this. Nothing was closed.' } : { ok: true }) });
  const pick = (repo, iid) => { const c = s.row(repo, iid).querySelector('[data-pick]'); c.checked = true; s.bam(c); };
  pick('ai-store', 142); pick('bff-workshop', 388);
  const bar = s.$('[data-bulk]');
  assert.equal(bar.hidden, false);
  assert.equal(chu(bar).replace(' ⌘↵', ''), '2selected·1 ready to merge · 2 to close Clear Merge 1 Close 2');
  window.dispatchEvent(suKien('keydown', { key: 'Enter', metaKey: true })); await ngat();
  assert.equal(chu(s.modal().querySelector('h2')), 'Merge bff-workshop !388', '⌘↵ mở hộp Merge của MR merge được');
  await s.chon('Cancel');
  s.$('[data-bulk] [data-b=close]').onclick(); await ngat();
  const m = s.modal();
  assert.ok(m.querySelector('.modal').classList.contains('danger'));
  assert.equal(chu(m.querySelector('h2')), 'Close 2 merge requests?');
  assert.match(chu(m.querySelector('.modal-body')), /They are closed on GitLab, not merged\. Source branches stay\. Anyone can reopen them on GitLab\.$/);
  await s.chon('Close 2');
  assert.deepEqual(s.goi.filter((g) => g.p === '/git/mr/dong').map((g) => g.b), [{ pid: 100, iid: 142 }, { pid: 101, iid: 388 }], 'đóng lần lượt theo thứ tự trên trang');
  assert.ok(s.toast().some((t) => t.startsWith('bff-workshop !388: GitLab refused')), 'lỗi báo ngay khi cầu trả: ' + s.toast().join('|'));
  await cho(520);
  assert.equal(s.row('ai-store', 142), null, 'MR đóng được rời danh sách');
  assert.ok(s.row('bff-workshop', 388) && !s.row('bff-workshop', 388).classList.contains('gl-busy'), 'MR hỏng ở lại');
  assert.ok(s.toast().includes('Closed ai-store !142'), s.toast().join('|'));
  assert.equal(chu(s.$('[data-count=closed]')), '2');
  s.$('[data-all]').checked = true; s.$('[data-all]').onchange({ target: s.$('[data-all]') }); await ngat();
  assert.ok(s.hang().every((h) => h.querySelector('[data-pick]') && h.classList.contains('sel')), 'chọn hết mọi MR đang mở');
  s.$('[data-bulk] [data-b=clear]').onclick(); // window giả dùng chung: không để lựa chọn cho ⌘↵ của kịch bản sau
});

test('FR-188 (AC-281) Merge khoá kèm năm lý do theo thứ tự prototype; L2: lý do GitLab khác của 1.22', async () => {
  const s = await mo();
  const tip = (repo, iid) => s.row(repo, iid).querySelector('[data-act=merge]').parentNode.getAttribute('data-tip');
  assert.equal(tip('lesson-authoring', 310), 'Draft — mark as ready first');
  assert.equal(tip('identity-workspace', 215), 'Has conflicts — rebase on develop');
  assert.equal(tip('classroom-session', 97), 'Pipeline failed');
  assert.equal(tip('workshop-web', 1204), 'Pipeline must pass (running)');
  assert.equal(tip('eaw-notification', 58), 'Pipeline must pass (pending)');
  assert.equal(tip('ai-store', 142), 'Needs 1 more approval');
  assert.equal(tip('eaw-payment', 66), 'Needs 2 more approvals');
  assert.equal(tip('master-workshop-web', 431), 'Needs 1 more approval');
  assert.equal(tip('bff-workshop', 388), null, 'mergeable: không khoá');
  assert.ok(s.row('lesson-authoring', 310).querySelector('[data-act=merge]').disabled);
  const { mergeBlock } = JIG.git;
  const base = { draft: false, conflicts: false, pipe: 'success', need: 1, by: ['a'], threads: 0, gop: '', canMerge: true, tgt: 'main' };
  assert.equal(mergeBlock({ ...base, threads: 2, gop: 'discussions_not_resolved' }), '2 unresolved threads');
  assert.equal(mergeBlock({ ...base, threads: 1, gop: 'discussions_not_resolved' }), '1 unresolved thread');
  assert.equal(mergeBlock({ ...base, gop: 'need_rebase' }), 'It needs a rebase.');
  assert.equal(mergeBlock({ ...base, gop: 'checking' }), 'GitLab is still checking it. Refresh in a moment.');
  assert.equal(mergeBlock({ ...base, gop: 'mergeable', canMerge: false }), 'Merge is not allowed for your account.');
  assert.equal(mergeBlock({ ...base, gop: 'mergeable', pipe: 'failed' }), '', 'GitLab cho merge (pipeline không bắt buộc): không khoá');
});

test('FR-188 (AC-281) hộp Merge một MR: chữ nguyên văn, công tắc theo MR, gõ nhánh đích, gửi squash và xoá nhánh; hàng rời danh sách, toast', async () => {
  const s = await mo({ '/mr/gop': () => ({ ok: true, ten: 'bff-workshop !388', dich: 'develop' }) });
  s.bam(s.row('bff-workshop', 388).querySelector('[data-act=merge]')); await ngat();
  const m = s.modal();
  assert.equal(chu(m.querySelector('h2')), 'Merge bff-workshop !388');
  assert.deepEqual([...m.querySelectorAll('.gl-opt b')].map(chu), ['Squash commits', 'Delete source branch']);
  assert.deepEqual([...m.querySelectorAll('.gl-opt small')].map(chu), ['One commit on develop', 'After the merge succeeds']);
  assert.equal(chu(m.querySelector('.field label')), 'Type develop to confirm');
  assert.equal(chu(m.querySelector('p.faint')), 'Jig reads each merge request again before sending. A merge cannot be undone.');
  const sw = m.querySelectorAll('.switch');
  assert.deepEqual([sw[0].checked, sw[1].checked], [false, true], 'mặc định theo squash, force_remove_source_branch của MR (bff-workshop: squash tắt)');
  const go = s.nut('Merge');
  assert.ok(go.disabled, 'khoá tới khi gõ đúng nhánh đích');
  const g = m.querySelector('[data-gate]'); g.value = 'develop'; g.oninput();
  assert.equal(go.disabled, false);
  sw[0].checked = true; sw[0].dispatchEvent(suKien('change'));
  await s.chon('Merge');
  const gui = s.goi.filter((x) => x.p === '/mr/gop');
  assert.deepEqual(gui.map((x) => x.b), [{ pid: 101, iid: 388, sha: gui[0].b.sha, squash: true, xoa_nhanh: true, pipeline: 'success', dich: 'develop' }]);
  await cho(520);
  assert.equal(s.row('bff-workshop', 388), null, 'hàng rời danh sách');
  assert.ok(s.toast().includes('Merged bff-workshop !388 into develop · squashed · source branch deleted'), s.toast().join('|'));
  assert.equal(chu(s.$('[data-count=merged]')), '3');
});

test('Theme Frost G-F5: Close một MR: hàng rời bằng glLeave (gl-leave gl-leave-closed, không style animation inline), gỡ sau 460 ms', async () => {
  const s = await mo({ '/git/mr/dong': () => ({ ok: true }) });
  s.bam(s.row('bff-workshop', 388).querySelector('[data-act=close]')); await ngat();
  const p = s.chon('Close merge request');
  await ngat(4);
  const lv = s.row('bff-workshop', 388);
  assert.ok(lv && lv.classList.contains('gl-leave') && lv.classList.contains('gl-leave-closed'), 'đang rời: gl-leave gl-leave-closed');
  assert.equal(lv.style.animation, '', 'style inline không chặn animation glLeave của .gl-leave');
  await p; await cho(520);
  assert.equal(s.row('bff-workshop', 388), null, 'gỡ sau 460 ms');
});

test('FR-188 (AC-281, D-04) Merge nhiều MR khác nhánh đích: danh sách đánh số, câu dừng ở MR hỏng; không Mixed, mặc định của prototype áp cho cả lô; MR hỏng báo lỗi', async () => {
  const ds = (u) => { const k = MAU.ds(new URL('http://x' + u).searchParams.get('state')); k.mr.forEach((m) => { if (m.iid === 77) m.dich = 'main'; }); return k; };
  const s = await mo({ '/git/mr/ds': ds, '/mr/gop-nhieu': (u, b) => ({ kq: [{ ok: true, pid: b.muc[0].pid, iid: b.muc[0].iid }, { pid: b.muc[1].pid, iid: b.muc[1].iid, loi: 'New commits arrived, so nothing was merged. Review it again.' }] }) });
  for (const [r, i] of [['bff-workshop', 388], ['file-management', 77]]) { const c = s.row(r, i).querySelector('[data-pick]'); c.checked = true; s.bam(c); }
  s.$('[data-bulk] [data-b=merge]').onclick(); await ngat();
  const m = s.modal();
  assert.equal(chu(m.querySelector('h2')), 'Merge 2 merge requests');
  assert.match(chu(m.querySelector('.modal-body')), /Merged one at a time in this order\. Jig stops at the first one that fails\./);
  assert.equal(chu(m.querySelector('.field label')), 'Type develop, main to confirm');
  // D-04: hai MR khác squash (388 tắt, 77 bật) vẫn không có Mixed; công tắc theo mặc định của prototype cho lô: Squash tắt, Delete source branch bật
  assert.deepEqual([...m.querySelectorAll('.gl-opt b')].map(chu), ['Squash commits', 'Delete source branch'], 'không có badge Mixed');
  assert.equal(m.querySelector('.gl-mixed'), null);
  const sw = m.querySelectorAll('.switch');
  assert.deepEqual([sw[0].checked, sw[1].checked, !!sw[0].indeterminate, !!sw[1].indeterminate], [false, true, false, false]);
  const g = m.querySelector('[data-gate]'); g.value = 'develop, main'; g.oninput();
  await s.chon('Merge 2');
  const b = s.goi.find((x) => x.p === '/mr/gop-nhieu').b;
  assert.equal(b.dich, 'develop, main');
  assert.deepEqual(b.muc.map((x) => [x.iid, x.squash, x.xoa_nhanh]), [[388, false, true], [77, false, true]], 'một bộ công tắc áp cho mọi MR trong lô (MR 77 có squash bật vẫn gửi false)');
  // AC-455: câu lỗi của MR hỏng báo ngay khi cầu trả, không chờ hàng merge xong trượt ra
  assert.ok(s.toast().some((t) => t === 'file-management !77: New commits arrived, so nothing was merged. Review it again.'), s.toast().join('|'));
  await cho(520);
  assert.ok(s.row('file-management', 77), 'MR hỏng ở lại');
  assert.equal(s.row('bff-workshop', 388), null, 'MR merge được rời danh sách');
  s.$('[data-bulk] [data-b=clear]').onclick(); // window giả dùng chung: không để MR hỏng còn chọn cho ⌘↵ của kịch bản sau
});

test('FR-188 (AC-281, D-04) Merge nhiều MR: bấm công tắc thì giá trị đó gửi cho mọi MR trong lô', async () => {
  const s = await mo({ '/mr/gop-nhieu': (u, b) => ({ kq: b.muc.map((x) => ({ ok: true, pid: x.pid, iid: x.iid })) }) });
  for (const [r, i] of [['bff-workshop', 388], ['file-management', 77]]) { const c = s.row(r, i).querySelector('[data-pick]'); c.checked = true; s.bam(c); }
  s.$('[data-bulk] [data-b=merge]').onclick(); await ngat();
  const m = s.modal(), sw = m.querySelectorAll('.switch');
  sw[0].checked = true; sw[0].dispatchEvent(suKien('change')); sw[1].checked = false; sw[1].dispatchEvent(suKien('change'));
  const g = m.querySelector('[data-gate]'); g.value = 'develop'; g.oninput();
  await s.chon('Merge 2');
  assert.deepEqual(s.goi.find((x) => x.p === '/mr/gop-nhieu').b.muc.map((x) => [x.iid, x.squash, x.xoa_nhanh]), [[388, true, false], [77, true, false]]);
  await cho(520); // AC-455: hai hàng rời cùng lúc (460 ms), toast Merged báo ngay sau đó
  assert.ok(s.toast().some((t) => /^Merged (bff-workshop !388|file-management !77) into develop · squashed$/.test(t)), s.toast().join('|'));
});

test('FR-186 (AC-279, D-06) badge pipeline chỉ dùng tập nhãn của prototype: giá trị lạ hiện «none»', async () => {
  const ds = (u) => { const k = MAU.ds(new URL('http://x' + u).searchParams.get('state')); k.mr.forEach((m) => { if (m.iid === 142) m.pipeline = 'weird_state'; if (m.iid === 388) m.pipeline = ''; }); return k; };
  const s = await mo({ '/git/mr/ds': ds });
  assert.equal(chu(s.row('ai-store', 142).querySelector('.gl-pipe')), 'none');
  assert.equal(chu(s.row('bff-workshop', 388).querySelector('.gl-pipe')), 'none');
  const nhan = new Set(s.hang().map((h) => chu(h.querySelector('.gl-pipe'))));
  assert.ok([...nhan].every((x) => ['passed', 'failed', 'running', 'pending', 'none'].includes(x)), [...nhan].join(','));
});

test('FR-189 (AC-282) Close: hộp danger nguyên văn, gửi /git/mr/dong, hàng rời, toast «Closed …»; 403 báo câu của cầu', async () => {
  let tra = { ok: true };
  const s = await mo({ '/git/mr/dong': () => tra });
  const x = s.row('ai-store', 142).querySelector('[data-act=close]');
  assert.equal(chu(x), 'Close'); assert.equal(x.getAttribute('aria-label'), 'Close ai-store !142');
  s.bam(x); await ngat();
  const m = s.modal();
  assert.ok(m.querySelector('.modal').classList.contains('danger'));
  assert.equal(chu(m.querySelector('h2')), 'Close ai-store !142?');
  assert.match(chu(m.querySelector('.modal-body')), /The merge request is closed on GitLab, not merged\. The branch feature\/AIS-311-token-usage stays\. Anyone can reopen it on GitLab\.$/);
  await s.chon('Close merge request');
  assert.deepEqual(s.goi.filter((g) => g.p === '/git/mr/dong').map((g) => g.b), [{ pid: 100, iid: 142 }]);
  await cho(520);
  assert.equal(s.row('ai-store', 142), null); assert.ok(s.toast().includes('Closed ai-store !142')); assert.equal(chu(s.$('[data-count=closed]')), '2');
  tra = { loi: 'GitLab refused: your account does not have permission for this. Ask a Maintainer of the project to give you the right role. Nothing was closed.' };
  s.bam(s.row('bff-workshop', 388).querySelector('[data-act=close]')); await ngat(); await s.chon('Close merge request');
  assert.ok(s.row('bff-workshop', 388) && !s.row('bff-workshop', 388).classList.contains('gl-busy'));
  assert.ok(s.toast().some((t) => t.startsWith('bff-workshop !388: GitLab refused')));
});

test('FR-190 (AC-283) ngăn kéo: 720, tiêu đề, dòng phụ, nút, thân đủ phần theo thứ tự, chặng thật (M-G5), note MARK, link GitLab (M-G4)', async () => {
  const s = await mo();
  s.bam(s.row('eaw-payment', 66).querySelector('.gl-title')); await ngat(10);
  const d = s.$('.drawer');
  assert.equal(d.getAttribute('style'), '--w:720px');
  assert.equal(chu(d.querySelector('.drawer-head h2')), 'eaw-payment !66');
  assert.match(chu(d.querySelector('.drawer-head .muted')), /^fix\/PAY-52-idempotency → develop · opened by Thu Tran · updated 25 min ago$/);
  assert.deepEqual([...d.querySelectorAll('.drawer-head .btn')].map(chu), ['Open in GitLab', 'Merge', 'Close', '']);
  const b = d.querySelector('.drawer-body');
  assert.equal(chu(b.querySelector('.gl-dtitle')), 'fix: idempotency key on webhook retries');
  assert.match(chu(b.querySelector('.gl-dmeta')), /^passed0 of 2 approvals· Merge blocked: Needs 2 more approvals$/);
  assert.deepEqual([...b.querySelectorAll('.gl-stage')].map(chu), ['build', 'test', 'sonar', 'image']);
  assert.equal(chu(b.querySelector('.callout b')), 'Jig check · new env variables');
  assert.equal(chu(b.querySelector('.callout > div > div')), 'This merge request reads PAYMENT_WEBHOOK_SECRET that develop does not. Missing in UAT, PREPROD — add it in Secrets before deploying.');
  assert.deepEqual([...b.querySelectorAll('.gl-h')].map((h) => h.childNodes[0].textContent.trim()), ['Description', 'Approved by', 'Changes']);
  assert.equal(chu(b.querySelectorAll('.gl-sec')[2].querySelector('p')), 'Stops double charges when the gateway retries a webhook.');
  assert.equal(chu(b.querySelectorAll('.gl-sec')[3].querySelector('.faint')), 'Nobody yet');
  assert.equal(chu([...b.querySelectorAll('.gl-h')].pop()), 'Changes 2 files+92−6');
  assert.equal(b.querySelectorAll('.gl-file').length, 2);
  assert.ok(s.goi.some((g) => g.u.startsWith('/git/mr/xem?pid=105&iid=66')));
  d.querySelector('[data-close]').click(); window.dispatchEvent(suKien('keydown', { key: 'Escape' })); await cho(230);
});

test('FR-190 (AC-283) ca biên: MR không pipeline, không note; ngăn kéo đọc lỗi; MR đã merge không có nút ghi', async () => {
  const s = await mo({ '/git/mr/xem': (u) => ({ ...MAU.xem(new URL('http://x' + u).searchParams.get('iid')), chang: [] }) });
  s.bam(s.row('bff-workshop', 388).querySelector('.gl-title')); await ngat(10);
  const b = s.$('.drawer-body');
  assert.equal(chu(b.querySelector('.gl-stages')), 'No jobs in this pipeline.');
  assert.equal(b.querySelector('.callout'), null, 'không note MARK: không callout');
  [...s.$$('.drawer-wrap')].forEach((w) => w.remove());
  const e = await mo({ '/git/mr/xem': () => ({ loi: 'This merge request is not in this project.' }) });
  await e.loc('merged');
  e.bam(e.hang()[0].querySelector('.gl-title')); await ngat(10);
  assert.equal(chu(e.$('.drawer-body .callout.err')), 'This merge request is not in this project.');
  assert.deepEqual([...e.$$('.drawer-head .btn')].map(chu), ['Open in GitLab', ''], 'MR đã merge: không Merge, Close');
});

test('AC-695 (FR-314) ngăn kéo gửi pl= khi hàng có pipeline_id, không gửi khi null', async () => {
  const s = await mo();
  s.bam(s.row('eaw-payment', 66).querySelector('.gl-title')); await ngat(10);
  const u66 = s.goi.filter((g) => g.u.startsWith('/git/mr/xem?')).map((g) => g.u);
  assert.deepEqual(u66, ['/git/mr/xem?pid=105&iid=66&pl=660']);
  [...s.$$('.drawer-wrap')].forEach((w) => w.remove());
  s.bam(s.row('bff-workshop', 388).querySelector('.gl-title')); await ngat(10);
  const u388 = s.goi.filter((g) => g.u.startsWith('/git/mr/xem?') && g.u.includes('iid=388')).map((g) => g.u);
  assert.deepEqual(u388, ['/git/mr/xem?pid=101&iid=388']);
  assert.deepEqual([...s.$$('.drawer-body .gl-stage')].map(chu), ['build', 'test', 'sonar', 'image'], 'không pl: ngăn kéo vẫn có chặng');
});

test('FR-191 (AC-284) Tags: bố cục và chữ của prototype, ô ref (M-G6), kế hoạch, cảnh báo và lỗi 1.22, hộp gõ TAG, Created', async () => {
  const s = await mo({
    '/tag/ke-hoach': (u, b) => (b.phien_ban === 'bad' ? { loi: 'Version must look like v1.2.3.' } : { ma: 'k1', dong: [{ repo: 'ai-store', ref: 'x', ten: 'v1.9.1-rc-1', sha: '7a3f1aa', canh_bao: [] }, { repo: 'bff-workshop', ref: 'x', ten: 'v1.9.2-rc-1', sha: '7a7c9bb', canh_bao: ['Not the latest SIT build, the UAT gate may block it'] }, { repo: 'eaw-payment', ref: 'x', loi: 'Commit not found.', canh_bao: [] }] }),
    '/tag/chay': () => ({ dong: [{ repo: 'ai-store', ten: 'v1.9.1-rc-1', sha: '7a3f1aa', ok: true, loi: '' }, { repo: 'bff-workshop', ten: 'v1.9.2-rc-1', sha: '7a7c9bb', ok: true, loi: '' }] }),
  });
  s.$('.tabs').dispatchEvent(suKien('click', { target: s.$('.tabs [data-id=tag]') })); await ngat(10);
  const f = s.$('.gl-tagform');
  assert.equal(chu(f.querySelector('.field label')), 'Version'); assert.equal(f.querySelector('[data-ver]').getAttribute('placeholder'), 'auto');
  assert.equal(chu(f.querySelector('.field small')), 'Leave empty to compute per repo from the latest release tag.');
  assert.equal(chu(f.querySelector('.gl-h')), `Repos 0 of ${MAU.REPOS.length}Select all`);
  assert.equal(chu(f.querySelector('small.faint')), 'Uses the commit of the latest SIT build.');
  assert.equal(chu(f.querySelector('[data-plan]')), 'Build tag list');
  assert.deepEqual([chu(s.$('[data-out] .empty b')), chu(s.$('[data-out] .empty span'))], ['The tag list appears here', 'Nothing is created on GitLab until you confirm.']);
  s.$('[data-plan]').onclick(); assert.ok(s.toast().includes('Select at least one repo'));
  s.$('[data-allr]').onclick(); assert.equal(chu(f.querySelector('[data-n]')), `${MAU.REPOS.length} of ${MAU.REPOS.length}`);
  s.$('[data-allr]').onclick(); assert.equal(chu(f.querySelector('[data-n]')), `0 of ${MAU.REPOS.length}`);
  for (const r of ['ai-store', 'bff-workshop', 'eaw-payment']) s.$(`.gl-repos input[value=${r}]`).checked = true;
  s.$('[data-ref=ai-store]').value = 'feature/x';
  s.$('[data-ver]').value = 'bad'; await s.$('[data-plan]').onclick();
  assert.equal(chu(s.$('[data-out] .callout.err')), 'Version must look like v1.2.3.');
  s.$('[data-ver]').value = ''; await s.$('[data-plan]').onclick();
  const kh = s.goi.filter((g) => g.p === '/tag/ke-hoach').pop().b;
  assert.deepEqual(kh.dong, [{ repo: 'ai-store', ref: 'feature/x' }, { repo: 'bff-workshop', ref: '' }, { repo: 'eaw-payment', ref: '' }], 'M-G6: ref từng repo');
  const out = s.$('[data-out]');
  assert.equal(chu(out.querySelector('.card-head')), 'Tags to create21 warnings');
  assert.deepEqual([...out.querySelectorAll('.gl-tagrow')].map(chu), ['ai-storev1.9.1-rc-17a3f1aa—', 'bff-workshopv1.9.2-rc-17a7c9bbNot the latest SIT build, the UAT gate may block it', 'eaw-payment——Commit not found.']);
  assert.equal(chu(out.querySelector('.gl-tagfoot')), 'Tags cannot be changed once created, and Jig does not delete tags.Create 2 tags');
  out.querySelector('[data-go]').onclick(); await ngat();
  const m = s.modal();
  assert.equal(chu(m.querySelector('h2')), 'Create 2 tags on GitLab');
  assert.equal(chu(m.querySelector('.modal-body p')), 'Tags cannot be changed or deleted from Jig.');
  assert.equal(chu(m.querySelector('.field label')), 'Type TAG to confirm');
  assert.ok(s.nut('Create tags').disabled);
  const g = m.querySelector('[data-gate]'); g.value = 'TAG'; g.dispatchEvent(suKien('input'));
  await s.chon('Create tags'); await ngat(10);
  assert.deepEqual(s.goi.filter((x) => x.p === '/tag/chay').map((x) => x.b), [{ ma: 'k1', xac_nhan: 'TAG' }], 'gõ TAG, không gửi mã (Q-M2)');
  assert.deepEqual([...out.querySelectorAll('.gl-tagrow .badge.ok')].map(chu), ['Created', 'Created']);
  assert.equal(out.querySelector('[data-go]'), null); assert.ok(s.toast().includes('Created 2 tags'));
});

test('FR-191 (AC-284, D-19, D-35) Tags chọn theo nhóm repo của Project (1.22): nút .btn.ghost.sm mỗi nhóm sau Select all; chọn đúng nhóm; một nhóm thì không có nút', async () => {
  const nhom = Object.fromEntries(MAU.REPOS.map((r) => [r, ['master-workshop-web', 'platform-console', 'workshop-web'].includes(r) ? 'experiences' : 'boundaries']));
  const s = await mo({ '/git/repos': () => ({ repo: MAU.REPOS, nhom }), '/tag/ke-hoach': (u, b) => ({ ma: 'k', dong: b.dong.map((d) => ({ repo: d.repo, ref: '', ten: 'v1.0.1-rc-1', sha: 'abcdef1', canh_bao: [] })) }) });
  s.$('.tabs').dispatchEvent(suKien('click', { target: s.$('.tabs [data-id=tag]') })); await ngat(10);
  const f = s.$('.gl-tagform'), h = f.querySelector('.gl-h');
  assert.deepEqual([...h.querySelectorAll('.btn')].map((b) => [b.className, chu(b)]), [['btn ghost sm', 'Select all'], ['btn ghost sm', 'Boundary'], ['btn ghost sm', 'Web']], 'Select all giữ chỗ của prototype; nhóm theo tên 1.22');
  const n = MAU.REPOS.length, web = Object.values(nhom).filter((x) => x === 'experiences').length;
  h.querySelector('[data-grp=experiences]').onclick();
  assert.equal(chu(f.querySelector('[data-n]')), `${web} of ${n}`);
  assert.deepEqual([...f.querySelectorAll('.gl-repos input[type=checkbox]')].filter((b) => b.checked).map((b) => b.value), ['master-workshop-web', 'platform-console', 'workshop-web']);
  h.querySelector('[data-grp=boundaries]').onclick();
  assert.equal(chu(f.querySelector('[data-n]')), `${n - web} of ${n}`, 'bấm nhóm khác: chỉ còn nhóm đó');
  await s.$('[data-plan]').onclick();
  assert.equal(s.goi.filter((g) => g.p === '/tag/ke-hoach').pop().b.dong.length, n - web, 'Build tag list gửi đúng các repo của nhóm');
  // Project một nhóm (hay cầu cũ không trả nhom): không có nút nhóm, đúng anatomy của prototype
  const m1 = await mo({ '/git/repos': () => ({ repo: MAU.REPOS, nhom: Object.fromEntries(MAU.REPOS.map((r) => [r, 'boundaries'])) }) });
  m1.$('.tabs').dispatchEvent(suKien('click', { target: m1.$('.tabs [data-id=tag]') })); await ngat(10);
  assert.deepEqual([...m1.$('.gl-tagform .gl-h').querySelectorAll('.btn')].map(chu), ['Select all']);
});

test('FR-169, FR-215: chỉ bộ icon prototype qua icon(); không MOCK, không JIG.sleep; chỉ thêm JIG.git (và moMuc của 1.22 trong nợ)', () => {
  const code = SRC.replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(code, /<svg|MOCK|JIG\.sleep|setTimeout\(draw/);
  const names = [...SRC.matchAll(/icon\('([a-z]+)'\)/g)].map((m) => m[1]);
  const proto = fs.readFileSync(path.join(G, 'docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype/screens/git.js'), 'utf8');
  const protoNames = new Set([...proto.matchAll(/icon\('([a-z]+)'\)/g)].map((m) => m[1]));
  assert.deepEqual([...new Set(names)].filter((x) => !protoNames.has(x)), [], 'không icon nào ngoài các icon prototype dùng ở màn này');
  assert.deepEqual([...SRC.matchAll(/window\.([A-Za-z]+)\s*=(?!=)/g)].map((m) => m[1]).sort(), ['chonHetDuyet', 'khiWs', 'moMuc']);
});

// Hàm nền 1.22 (ui/chung.js) mà trang gọi qua typeof: đặt trên globalThis cho một kịch bản rồi bỏ đi
const NEN = ['gopTai', 'gopDs', 'daTen', 'daTrang', 'layDa', 'guiDa', 'GOP_TT', 'wsCo'];
const boNen = () => { for (const k of NEN) Reflect.deleteProperty(globalThis, k); };

test('FR-135, FR-136 (AC-206, AC-207, L2, thay phần Git của tests/gop_git_argo.test.cjs) workspace nhiều Project: đọc từng Project kèm header, nhãn Project, lọc Project, ghi theo Project của dòng, một Project mỗi lần', async () => {
  const P = { pay: 'Pay', tool: 'Tool' };
  const hd = [];
  const tool = (u) => { const k = MAU.ds(new URL('http://x' + u).searchParams.get('state')); k.nhom = 'g/tool'; k.mr = k.mr.filter((m) => [142, 388, 1204].includes(m.iid)); return k; };
  let dang = '';
  const s = await mo({
    '/git/mr/ds': (u) => (dang === 'tool' ? tool(u) : MAU.ds(new URL('http://x' + u).searchParams.get('state'))),
    '/git/mr/dong': () => ({ ok: true }),
    '/tag/ke-hoach': () => ({ dong: [], loi: 'Select repos of the current project.' }),
  }, {
    truoc: () => {
      globalThis.gopTai = async () => ({}); globalThis.gopDs = () => [{ ma: 'pay', ten: 'Pay' }, { ma: 'tool', ten: 'Tool' }]; globalThis.daTen = (m) => P[m] || m; globalThis.daTrang = () => 'tool';
      globalThis.layDa = async (ma, p) => { hd.push(ma); dang = ma; return (await window.fetch(p, { headers: { 'X-Jig-Project': ma } })).json(); };
      globalThis.guiDa = async (ma, p, b) => { hd.push(ma); return (await window.fetch(p, { method: 'POST', body: JSON.stringify({ ...b, _da: ma }) })).json(); };
    },
  });
  try {
    assert.deepEqual([...new Set(hd)], ['pay', 'tool'], 'mỗi Project một lượt đọc, kèm header của nó');
    assert.equal(s.goi.filter((g) => g.p === '/git/mr/ds').length, 6, 'ba trạng thái × hai Project');
    const pay = s.$('[data-k="pay|ai-store !142"]'), tl = s.$('[data-k="tool|ai-store !142"]');
    assert.ok(pay && tl, 'trùng repo và số MR ở hai Project không lẫn (khoá có Project)');
    assert.deepEqual([chu(pay.querySelector('.gl-proj')), chu(tl.querySelector('.gl-proj'))], ['Pay', 'Tool']);
    assert.deepEqual([...s.$$('.gl-projs button')].map(chu), ['All projects', 'Pay', 'Tool']);
    for (const r of [pay, tl]) { const c = r.querySelector('[data-pick]'); c.checked = true; s.bam(c); }
    const bar = s.$('[data-bulk]');
    assert.match(chu(bar), /Pick items from one project\. You ticked (Pay, Tool|Tool, Pay)\./);
    assert.ok(bar.querySelector('[data-b=close]').disabled && bar.querySelector('[data-b=merge]').disabled, 'hai Project: cả hai nút khoá');
    window.dispatchEvent(suKien('keydown', { key: 'Enter', metaKey: true })); await ngat();
    assert.equal(s.modal(), undefined, '⌘↵ không mở hộp khi hai Project');
    bar.querySelector('[data-b=clear]').onclick();
    s.bam(s.$('[data-k="tool|ai-store !142"] [data-act=close]')); await ngat(); await s.chon('Close merge request'); await cho(520);
    assert.equal(s.goi.filter((g) => g.p === '/git/mr/dong').pop().b._da, 'tool', 'ghi theo Project của dòng');
    const seg = s.$('.gl-projs'); seg.onclick(suKien('click', { target: seg.querySelector('[data-p=tool]') })); await ngat();
    assert.ok(s.hang().every((h) => h.getAttribute('data-k').startsWith('tool|')) && s.hang().length >= 1, 'lọc theo Project');
    s.$('[data-all]').checked = true; s.$('[data-all]').onchange({ target: s.$('[data-all]') });
    assert.ok(s.hang().filter((h) => h.querySelector('[data-pick]')).every((h) => h.classList.contains('sel')), 'lọc còn một Project thì chọn hết được');
    seg.onclick(suKien('click', { target: seg.querySelector('[data-p=""]') })); await ngat();
    s.$('[data-all]').checked = true; s.$('[data-all]').onchange({ target: s.$('[data-all]') });
    assert.ok(s.toast().includes('Show one project to select all of its merge requests.'), 'nhiều Project đang hiện: chọn hết nói lọc trước ');
    s.$('.tabs').dispatchEvent(suKien('click', { target: s.$('.tabs [data-id=tag]') })); await ngat(10);
    assert.deepEqual([...s.$$('.gl-tagproj button')].map((b) => [chu(b), b.getAttribute('aria-pressed')]), [['Pay', 'false'], ['Tool', 'true']], 'Tags không gộp: chọn một Project, mặc định Project của cửa sổ');
    s.$('.gl-repos input[type=checkbox]').checked = true; await s.$('[data-plan]').onclick();
    assert.equal(s.goi.filter((g) => g.p === '/tag/ke-hoach').pop().b._da, 'tool', 'kế hoạch tag mang Project đã chọn');
    assert.equal(chu(s.$('[data-out] .callout.err')), 'Select repos of the current project.');
  } finally { boNen(); }
});

test('FR-135 (AC-206, L2) workspace có mà không đọc được danh sách Project: báo lỗi, không đọc, không hiện một Project như thể là tất cả', async () => {
  const s = await mo({}, { truoc: () => { globalThis.gopTai = async () => null; globalThis.GOP_TT = null; globalThis.wsCo = () => true; } });
  try {
    assert.equal(s.goi.filter((g) => g.p === '/git/mr/ds').length, 0);
    assert.equal(chu(s.$('.empty b')), 'Could not read merge requests.');
    assert.equal(chu(s.$('.empty span')), 'Jig could not read which projects are in this workspace.');
  } finally { boNen(); }
});

test('FR-121 (Q-M4) Bảng lệnh «Select all you can approve»: chonHetDuyet chọn hết MR chọn được, tối đa 20', async () => {
  const s = await mo();
  window.chonHetDuyet(); await ngat();
  const sel = s.hang().filter((h) => h.querySelector('[data-pick]'));
  assert.ok(sel.length >= 5 && sel.every((h) => h.classList.contains('sel')));
  assert.equal(s.$('[data-bulk]').hidden, false);
});

test('FR-50 (L2) Review… từ Waiting: moMuc mở ngăn kéo của đúng MR; MR không còn mở thì trả lý do', async () => {
  const s = await mo();
  assert.equal(await window.moMuc({ pid: 100, iid: 142, repo: 'ai-store' }), '');
  await ngat(10);
  assert.equal(chu(s.$('.drawer-head h2')), 'ai-store !142');
  assert.equal(await window.moMuc({ pid: 999, iid: 1, repo: 'x' }), 'x !1 is no longer open.');
});

test('FR-131 (AC-197, L2, 1.22 moMucCho) đổi workspace từ Waiting: ý định mở MR trong sessionStorage mở ngăn kéo của MR một lần; ý định cũ hơn 30 giây hay của build thì bỏ', async () => {
  const ss = {};
  window.sessionStorage = { getItem: (k) => ss[k] ?? null, setItem: (k, v) => { ss[k] = String(v); }, removeItem: (k) => { delete ss[k]; } };
  try {
    ss['jig-mo-muc'] = JSON.stringify({ loai: 'build', repo: 'x', t: Date.now() });
    let s = await mo(); await ngat(10);
    assert.equal(s.modal(), undefined, 'ý định của build: không mở gì ở GitLab');
    assert.ok(ss['jig-mo-muc'], 'ý định của build giữ lại cho Jenkins');
    ss['jig-mo-muc'] = JSON.stringify({ loai: 'mr', pid: 100, iid: 142, repo: 'ai-store', t: Date.now() });
    s = await mo(); await ngat(20);
    assert.equal(chu(s.$('.drawer-head h2')), 'ai-store !142');
    assert.equal(ss['jig-mo-muc'], undefined, 'ý định dùng một lần');
    [...s.$$('.drawer-wrap')].forEach((w) => w.remove());
    ss['jig-mo-muc'] = JSON.stringify({ loai: 'mr', pid: 100, iid: 142, repo: 'ai-store', t: Date.now() - 31000 });
    s = await mo(); await ngat(20);
    assert.equal(s.$('.drawer'), null, 'ý định quá 30 giây: bỏ');
    assert.equal(ss['jig-mo-muc'], undefined);
  } finally { delete window.sessionStorage; }
});

test('L2 (1.22 veMr) đọc nền khi quay lại màn không đè kết quả của Refresh đang chạy; lượt đọc cũ về sau không vẽ đè lượt mới', async () => {
  const giu = []; let lan = 0;
  const s = await mo({
    '/git/mr/ds': async (u) => {
      const st = new URL('http://x' + u).searchParams.get('state'), moi = u.includes('moi=1'); lan++;
      const d = MAU.ds(st);
      if (lan > 3 && st === 'opened') {
        if (!moi) d.mr = d.mr.slice(0, 1); // bản đệm cũ: chỉ một MR
        await new Promise((r) => giu.push({ moi, r }));
      }
      return d;
    },
  });
  const truoc = s.hang().length;
  s.$('[data-act=refresh]').onclick(); await ngat(4);
  window.khiMo(); await ngat(4); // shell mở lại màn trong lúc Refresh chạy
  giu.filter((g) => g.moi).forEach((g) => g.r()); await ngat(20); // Refresh về trước
  giu.filter((g) => !g.moi).forEach((g) => g.r()); await ngat(20); // bản đệm (nếu đã gọi) về sau
  assert.equal(giu.filter((g) => !g.moi).length, 0, 'đọc nền chờ Refresh, không gọi cầu riêng');
  assert.equal(s.hang().length, truoc, 'danh sách là kết quả của Refresh, không phải bản đệm một MR');
});

test('FR-188, FR-189 (L2, 1.22 moLink) GitLab không trả lời rõ: câu kèm link mở MR ở khối ghi chú tới lần Refresh sau', async () => {
  const s = await mo({ '/git/mr/dong': () => ({ loi: 'GitLab did not answer in time. It may have closed it.', kieu: 'khong_ro', url: 'https://gitlab.example/g/ai-store/-/merge_requests/142' }) });
  s.bam(s.row('ai-store', 142).querySelector('[data-act=close]')); await ngat();
  await s.chon('Close merge request'); await ngat(10);
  const notes = s.$('[data-notes]');
  assert.equal(notes.hidden, false);
  assert.match(chu(notes), /ai-store !142: GitLab did not answer in time\. It may have closed it\. Open ai-store !142/);
  assert.equal(notes.querySelector('a').getAttribute('href'), 'https://gitlab.example/g/ai-store/-/merge_requests/142');
  assert.ok(s.row('ai-store', 142), 'hàng còn đó, không giả là đã đóng');
});

test('FR-133 (AC-205, L2, 1.22 khiWs) workspace đổi thành phần: đọc và vẽ lại; không đổi thì không đọc', async () => {
  const s = await mo();
  const dem = () => s.goi.filter((g) => g.p === '/git/mr/ds').length;
  const n0 = dem();
  window.khiWs(); await ngat(10);
  assert.equal(dem(), n0, 'cùng danh sách Project: không đọc lại');
  globalThis.gopDs = () => [{ ma: 'cfm', ten: 'CFM' }, { ma: 'pay', ten: 'Pay' }];
  globalThis.layDa = async (ma, p) => (await window.fetch(p)).json();
  try { window.khiWs(); await ngat(20); assert.ok(dem() > n0, 'danh sách Project đổi: đọc lại'); assert.ok(s.$('.gl-projs'), 'vẽ lại có lọc Project'); }
  finally { delete globalThis.gopDs; delete globalThis.layDa; }
});

test('FR-186 (L2) vẽ lại bảng MR (Refresh, quay lại màn) ngắt ResizeObserver cũ của thanh lọc: một observer sống cho cả màn', async () => {
  const song = new Set();
  const s = await mo({}, { truoc: () => { window.ResizeObserver = class { constructor(f) { this.f = f; } observe(el) { if (el.classList && el.classList.contains('gl-filter')) song.add(this); } disconnect() { song.delete(this); } }; } });
  try {
    assert.equal(song.size, 1, 'lần vẽ đầu: một observer');
    for (let i = 0; i < 3; i++) { s.$('[data-act=refresh]').onclick(); await ngat(10); }
    assert.equal(song.size, 1, 'sau ba lần Refresh vẫn chỉ một observer sống');
  } finally { delete window.ResizeObserver; }
});

test('AC-345 (FR-225) mở màn vẽ bảng Open khi opened về, không chờ Merged/Closed treo; chúng về sau thì đếm và danh sách cập nhật', async () => {
  const treo = [];
  const s = await mo({ '/git/mr/ds': async (u) => { const st = new URL('http://x' + u).searchParams.get('state'); if (st !== 'opened') await new Promise((r) => treo.push(r)); return MAU.ds(st); } });
  await ngat(10);
  assert.equal(treo.length, 2, 'Merged và Closed đang treo');
  assert.equal(s.$$('.skel').length, 0, 'bảng Open không còn skeleton khi Merged/Closed chưa về');
  assert.equal(s.hang().length, MAU.SEED.eduai.filter((m) => !m.state).length);
  assert.equal(chu(s.$('[data-count=merged]')), '', 'Merged chưa về: chưa có số');
  await s.loc('merged');
  assert.ok(s.$$('[data-list] .skel').length > 0, 'bộ lọc Merged chưa về: skeleton, không phải câu rỗng');
  const q = s.$('[data-q]');
  treo.forEach((r) => r()); await ngat(20);
  assert.equal(s.$('[data-q]'), q, 'state về sau không vẽ lại cả trang (ô tìm giữ nguyên)');
  assert.equal(chu(s.$('[data-count=merged]')), '2');
  assert.deepEqual(s.hang().map((h) => h.getAttribute('data-k')), ['bff-platform-console !120', 'learning-insights !203']);
});

test('AC-345 (FR-225) mở màn và Review… từ Waiting không gửi moi=1; chỉ nút Refresh gửi', async () => {
  const s = await mo();
  const moi = () => s.goi.filter((g) => g.p === '/git/mr/ds' && g.u.includes('moi=1')).length;
  assert.equal(moi(), 0, 'mở màn đọc đệm');
  assert.equal(await window.moMuc({ pid: 100, iid: 142, repo: 'ai-store' }), ''); await ngat(10);
  [...s.$$('.drawer-wrap')].forEach((w) => w.remove());
  assert.equal(moi(), 0, 'Review… từ Waiting không bỏ đệm');
  s.$('[data-act=refresh]').onclick(); await ngat(10);
  assert.equal(moi(), 3, 'Refresh bỏ đệm cả ba state');
});

// AC-455: 20 MR đang mở — khi cầu trả, các hàng rời danh sách trượt ra CÙNG LÚC (không 460 ms nối tiếp từng hàng)
// và bảng vẽ lại (list) đúng một lần. Đồng hồ giả bật đúng lúc cầu trả lời ghi; đếm list() qua innerHTML của [data-list].
async function haiMuoi(duongGhi, traLoi) {
  const ds = (u) => {
    const st = new URL('http://x' + u).searchParams.get('state'), k = MAU.ds(st);
    if (st === 'opened') k.mr = Array.from({ length: 20 }, (_, i) => ({ ...k.mr[0], pid: 900 + i, repo: `svc-${String(i).padStart(2, '0')}`, iid: 500 + i, tac_gia_user: 'congnt', tac_gia: 'Cong Nguyen', nguoi_duyet: [], nguoi_duyet_user: [], can: 0, da_duyet: false, duoc: true, nhap: false, xung_dot: false, thread: 0, pipeline: 'success', gop: 'mergeable', quyen_gop: true, dich: 'develop', luc: new Date(Date.now() - i * 60000).toISOString() }));
    return k;
  };
  const dong = { t: 0, q: [], on: false };
  const that = { set: globalThis.setTimeout, clear: globalThis.clearTimeout };
  const s = await mo({ '/git/mr/ds': ds, [duongGhi]: (u, b) => {
    dong.on = true;
    globalThis.setTimeout = (f, ms = 0) => { const id = Symbol('t'); dong.q.push({ id, at: dong.t + (ms || 0), f }); return id; };
    globalThis.clearTimeout = (id) => { dong.q = dong.q.filter((x) => x.id !== id); };
    return traLoi(b);
  } });
  const tra = () => { globalThis.setTimeout = that.set; globalThis.clearTimeout = that.clear; };
  await s.loc('open');
  assert.equal(s.hang().length, 20);
  s.$('[data-all]').checked = true; s.$('[data-all]').onchange({ target: s.$('[data-all]') }); await ngat();
  // gián điệp list(): mọi nhánh của list() gán innerHTML của bảng
  const el = s.list(), goc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'innerHTML') || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Object.getPrototypeOf(el)), 'innerHTML');
  const ve = [];
  Object.defineProperty(el, 'innerHTML', { configurable: true, get() { return goc.get.call(this); }, set(v) { ve.push(dong.t); goc.set.call(this, v); } });
  return { s, dong, ve, tra };
}
async function chay(dong, ve, xong) {
  // chạy đồng hồ giả tới khi list() đã gọi và hàng đợi hết (trần 30 s ảo để test không treo khi mã chậm)
  for (let vong = 0; vong < 2000; vong++) {
    await ngat(4);
    if (!dong.q.length) { if (xong()) break; continue; }
    dong.q.sort((a, b) => a.at - b.at);
    const t = dong.q.shift(); dong.t = Math.max(dong.t, t.at);
    if (dong.t > 30000) break;
    t.f();
  }
}

test('AC-455 Close 20 MR: hàng rời cùng lúc, xong ≤ 600 ms sau khi cầu trả, list() một lần', async () => {
  const { s, dong, ve, tra } = await haiMuoi('/git/mr/dong', () => ({ ok: true }));
  try {
    s.$('[data-bulk] [data-b=close]').onclick(); await ngat();
    await s.chon('Close 20');
    assert.ok(dong.on, 'đã gửi /git/mr/dong');
    await chay(dong, ve, () => ve.length > 0);
    assert.equal(ve.length, 1, `list() gọi ${ve.length} lần (lúc ${ve.join(', ')} ms)`);
    assert.ok(ve[0] <= 600, `bảng vẽ lại lúc ${ve[0]} ms sau khi cầu trả (ngưỡng 600)`);
    assert.equal(s.hang().length, 0, 'cả 20 hàng đã rời');
    assert.equal(chu(s.$('[data-count=closed]')), '21');
  } finally { tra(); }
});

test('AC-455 Merge 20 MR: hàng rời cùng lúc, xong ≤ 600 ms sau khi cầu trả, list() một lần', async () => {
  const { s, dong, ve, tra } = await haiMuoi('/mr/gop-nhieu', (b) => ({ kq: b.muc.map((x) => ({ ok: true, pid: x.pid, iid: x.iid })) }));
  try {
    s.$('[data-bulk] [data-b=merge]').onclick(); await ngat();
    const g = s.modal().querySelector('[data-gate]'); g.value = 'develop'; g.oninput();
    await s.chon('Merge 20');
    assert.ok(dong.on, 'đã gửi /mr/gop-nhieu');
    await chay(dong, ve, () => ve.length > 0);
    assert.equal(ve.length, 1, `list() gọi ${ve.length} lần (lúc ${ve.join(', ')} ms)`);
    assert.ok(ve[0] <= 600, `bảng vẽ lại lúc ${ve[0]} ms sau khi cầu trả (ngưỡng 600)`);
    assert.equal(s.hang().length, 0, 'cả 20 hàng đã rời');
    assert.equal(chu(s.$('[data-count=merged]')), '22');
  } finally { tra(); }
});

// ── AC-748 (P2): quay lại màn Git khi ngăn kéo MR còn mở. Trước AC-748 show() bỏ qua mọi lượt đọc khi có .drawer-wrap,
// nên MR đã merge hay đóng ở chỗ khác (Waiting, GitLab) vẫn hiện Open và ngăn kéo vẫn có Merge, Close.
const sauGop = (iid) => { // cầu giả: MR iid đã merge ở chỗ khác khi cờ bật
  const co = { on: false };
  const ds = (u) => {
    const st = new URL('http://x' + u).searchParams.get('state'), d = MAU.ds(st);
    if (!co.on) return d;
    const x = MAU.ds('opened').mr.find((m) => m.iid === iid);
    if (st === 'opened') d.mr = d.mr.filter((m) => m.iid !== iid);
    if (st === 'merged') d.mr = [{ ...x, trang_thai: 'merged', gop: 'not_open' }, ...d.mr];
    return d;
  };
  const xem = (u) => {
    const i = Number(new URL('http://x' + u).searchParams.get('iid')), k = MAU.xem(i);
    if (co.on && i === iid) k.mr = { ...k.mr, trang_thai: 'merged', gop: 'not_open' };
    return k;
  };
  return { co, cau: { '/git/mr/ds': ds, '/git/mr/xem': xem } };
};

test('AC-748 (P2) quay lại màn khi ngăn kéo còn mở: bảng và ngăn kéo đọc lại; MR đã merge ở chỗ khác rời Open, ngăn kéo mất Merge, Close', async () => {
  const g = sauGop(512);
  const s = await mo(g.cau);
  s.bam(s.row('platform-console', 512).querySelector('.gl-title')); await ngat(10);
  assert.ok(s.$('.drawer [data-d=merge]') && s.$('.drawer [data-d=close]'), 'MR mở: ngăn kéo có Merge, Close');
  const n = s.goi.length; g.co.on = true;
  window.khiMo(); await ngat(20);
  const moi = s.goi.slice(n).filter((x) => x.m === 'GET').map((x) => x.u);
  assert.ok(moi.some((u) => u.startsWith('/git/mr/ds?') && u.includes('state=opened') && !u.includes('moi=1')), 'bảng đọc lại (đệm, không moi=1): ' + moi);
  assert.ok(moi.some((u) => u.startsWith('/git/mr/xem?pid=107&iid=512')), 'ngăn kéo đọc lại MR của nó: ' + moi);
  assert.equal(s.row('platform-console', 512), null, 'MR đã merge rời bảng Open');
  assert.equal(chu(s.$('.drawer-head h2')), 'platform-console !512', 'ngăn kéo vẫn mở');
  assert.equal(s.$('.drawer [data-d=merge]'), null, 'ngăn kéo không còn Merge');
  assert.equal(s.$('.drawer [data-d=close]'), null, 'ngăn kéo không còn Close');
  [...s.$$('.drawer-wrap')].forEach((w) => w.remove());
});

test('AC-748 (P2) ca biên: có hộp đang mở hay lệnh ghi đang chờ GitLab thì quay lại màn không đọc gì', async () => {
  let tra; const giu = new Promise((r) => { tra = r; });
  const s = await mo({ '/mr/gop': async () => { await giu; return { ok: true }; } });
  s.bam(s.row('platform-console', 512).querySelector('.gl-title')); await ngat(10);
  s.bam(s.row('bff-workshop', 388).querySelector('[data-act=merge]')); await ngat();
  assert.ok(s.modal(), 'hộp Merge mở');
  let n = s.goi.length;
  window.khiMo(); await ngat(20);
  assert.deepEqual(s.goi.slice(n).map((x) => x.u), [], 'có hộp: không đọc');
  const g = s.modal().querySelector('[data-gate]'); g.value = 'develop'; g.oninput();
  await s.chon('Merge'); // POST /mr/gop treo: lệnh ghi đang chờ
  assert.equal(s.modal(), undefined, 'hộp đã đóng, lệnh ghi đang chạy');
  n = s.goi.length;
  window.khiMo(); await ngat(20);
  assert.deepEqual(s.goi.slice(n).map((x) => x.u), [], 'lệnh ghi đang chờ: không đọc');
  tra(); await cho(520);
  [...s.$$('.drawer-wrap')].forEach((w) => w.remove());
});

test('AC-748 (P2) sau khi bảng vẽ lại dưới ngăn kéo, Merge trong ngăn kéo tác động lên bảng đang hiện', async () => {
  const s = await mo({ '/mr/gop': () => ({ ok: true }) });
  s.bam(s.row('bff-workshop', 388).querySelector('.gl-title')); await ngat(10);
  window.khiMo(); await ngat(20); // MR vẫn mở: bảng vẽ lại, ngăn kéo còn Merge
  const b = s.$('.drawer [data-d=merge]');
  assert.ok(b && !b.disabled, 'MR còn mở, merge được: nút Merge còn');
  b.click(); await ngat(10);
  const g = s.modal().querySelector('[data-gate]'); g.value = 'develop'; g.oninput();
  await s.chon('Merge'); await cho(520);
  assert.deepEqual(s.goi.filter((x) => x.p === '/mr/gop').map((x) => x.b.iid), [388]);
  assert.equal(s.row('bff-workshop', 388), null, 'hàng rời bảng đang hiện');
  assert.ok(s.toast().some((t) => t.startsWith('Merged bff-workshop !388')), s.toast());
});

test('AC-748 (P2) lượt đọc ngăn kéo cũ về sau lượt đọc lại thì không vẽ đè bản mới', async () => {
  let lan = 0, tra;
  const s = await mo({
    '/git/mr/xem': async (u) => {
      const k = MAU.xem(new URL('http://x' + u).searchParams.get('iid'));
      if (++lan === 1) { await new Promise((r) => { tra = r; }); return { ...k, mo_ta: 'BAN-CU' }; }
      return { ...k, mo_ta: 'BAN-MOI' };
    },
  });
  s.bam(s.row('platform-console', 512).querySelector('.gl-title')); await ngat(10); // lượt đầu treo
  window.khiMo(); await ngat(20); // lượt đọc lại về trước
  assert.equal(lan, 2, 'quay lại màn: ngăn kéo đọc lại');
  assert.match(chu(s.$('.drawer-body')), /BAN-MOI/);
  tra(); await ngat(20); // lượt đầu về muộn
  assert.match(chu(s.$('.drawer-body')), /BAN-MOI/, 'bản mới còn đó');
  assert.doesNotMatch(chu(s.$('.drawer-body')), /BAN-CU/, 'lượt cũ không vẽ đè');
  [...s.$$('.drawer-wrap')].forEach((w) => w.remove());
});

// ── AC-774: mỗi thao tác trên một hàng MR là của đúng MR đó; hai MR cùng «repo !số» thì hàng, hộp, ngăn kéo, toast nêu cả đường repo ──
// Tầng: check. Hàng tìm theo tên trên màn, MR nhận ra bằng pid trong lời gửi; không dựa vào khoá trong mã.
const mrNhom = (nhom, pid, o = {}) => ({ pid, repo: 'api', iid: 3, tieu_de: 'release', url: `https://gl/${nhom}/api/-/merge_requests/3`, sha: 'sha-' + pid, nguon: 'develop', dich: 'main', tac_gia: 'x', tac_gia_user: 'x', luc: new Date(Date.now() - pid * 6e4).toISOString(),
  nhap: false, xung_dot: false, trang_thai: 'opened', squash: false, xoa_nhanh: false, thread: 0, env: null, pipeline: 'success', pipeline_id: null, nguoi_duyet: [], nguoi_duyet_user: [], can: 0, duoc: true, gop: 'mergeable', quyen_gop: true, ...o });
const mrA = (o) => mrNhom('team-a', 101, o), mrB = (o) => mrNhom('team-b', 202, o), mrC = (o) => mrNhom('team-c', 303, o);
const [REPO_A, REPO_B, REPO_C] = ['team-a/api', 'team-b/api', 'team-c/api'], BA_MR = () => ({ opened: [mrA(), mrB(), mrC()] });
/** Mở màn với bảng MR theo state; đổi s.bang rồi s.quayLai() là một lượt đọc mới. vd moBang({ opened: [mrA()] }) */
async function moBang(bang, cau = {}) {
  const giu = { bang }; nghe.keydown = [];
  const s = await mo({ '/git/mr/ds': (u) => ({ mr: giu.bang[new URL('http://x' + u).searchParams.get('state')] || [], nhom: 'g', toi: { user: 'khoalv', ten: 'Khoa' }, loi_repo: {}, khong_link: [], day: [] }), '/mr/gop': () => ({ ok: true }), '/git/mr/dong': () => ({ ok: true }), ...cau });
  s.quayLai = async (moi) => { giu.bang = moi; JIG.screens.git.show(); await ngat(20); };
  s.hang = () => [...s.$$('[data-list] .gl-row')].filter((r) => r.querySelector('.gl-repo'));
  s.repo = () => s.hang().map((r) => chu(r.querySelector('.gl-repo')));
  s.cua = (repo) => [...s.hang()].find((r) => chu(r.querySelector('.gl-repo')) === repo);
  s.bamNut = async (repo, act) => { s.bam(s.cua(repo).querySelector(`[data-act=${act}]`)); await ngat(); };
  s.tich = async (...ds) => { for (const x of ds) { const c = s.cua(x).querySelector('[data-pick]'); c.checked = true; s.bam(c); await ngat(); } };
  s.daTich = () => [...s.hang()].filter((r) => r.classList.contains('sel')).map((r) => chu(r.querySelector('.gl-repo')));
  s.dongY = async (nutChu) => { const g = s.modal().querySelector('[data-gate]'); if (g) { g.value = 'main'; g.oninput(); } await s.chon(nutChu); };
  s.gui = () => s.goi.filter((x) => x.m === 'POST').flatMap((x) => x.b.muc || [x.b]).map((x) => x.pid);
  s.xem = () => s.goi.filter((x) => x.p === '/git/mr/xem').map((x) => Number(/pid=(\d+)/.exec(x.u)[1]));
  s.keo = () => [...s.$$('.drawer-wrap')].pop();
  return s;
}

for (const [act, nut, dau] of [['merge', 'Merge', 'Merge'], ['close', 'Close merge request', 'Close']]) {
  test(`AC-774 ${dau} ở từng hàng của ba MR cùng nhãn: hộp nêu và gửi đúng MR của hàng đó; chỉ hàng đó quay rồi rời`, async () => {
    for (const [repo, pid] of [[REPO_A, 101], [REPO_C, 303], [REPO_B, 202]]) {
      let xong; const treo = () => new Promise((r) => { xong = () => r({ ok: true }); });
      const s = await moBang(BA_MR(), { '/mr/gop': treo, '/git/mr/dong': treo });
      assert.deepEqual(s.repo(), [REPO_A, REPO_B, REPO_C]); await s.bamNut(repo, act);
      assert.ok(chu(s.modal().querySelector('h2')).startsWith(`${dau} ${repo} !3`), chu(s.modal()));
      await s.dongY(nut); assert.deepEqual(s.gui(), [pid]);
      assert.deepEqual([...s.hang()].filter((r) => r.classList.contains('gl-busy')).map((r) => chu(r.querySelector('.gl-repo'))), [repo]);
      if (pid !== 202) continue;
      xong(); await cho(520); assert.deepEqual(s.repo(), [REPO_A, REPO_C]);
    }
  });
}

test('AC-774 lô: chỉ MR được tích mới gửi, hộp nêu từng tên; MR hỏng ở lại và còn tích, toast nêu đúng tên', async () => {
  const s = await moBang(BA_MR(), { '/mr/gop-nhieu': () => ({ kq: [{ ok: true, pid: 202, iid: 3 }, { ok: false, pid: 303, iid: 3, loi: 'GitLab refused.' }] }) });
  const noi = [], goc = JIG.toast; JIG.toast = (...a) => { noi.push(String(a[0]).replace(/<[^>]*>/g, '')); return goc(...a); };
  try {
    await s.tich(REPO_B, REPO_C); assert.deepEqual(s.daTich(), [REPO_B, REPO_C]); assert.equal(chu(s.$('.gl-bulk-n')), '2');
    s.$('[data-bulk] [data-b=merge]').onclick(); await ngat(); assert.deepEqual([...s.modal().querySelectorAll('.gl-ul b')].map(chu), [`${REPO_B} !3`, `${REPO_C} !3`]);
    await s.dongY('Merge 2'); await cho(520);
    assert.deepEqual(s.gui(), [202, 303]); assert.deepEqual(s.repo(), [REPO_A, REPO_C]); assert.deepEqual(s.daTich(), [REPO_C]);
    assert.ok(noi.includes(`${REPO_C} !3: GitLab refused.`), noi.join(' | ')); assert.ok(noi.some((x) => x.startsWith(`Merged ${REPO_B} !3 into main`)), noi.join(' | '));
  } finally { JIG.toast = goc; }
});

test('AC-774 phím: Enter trên hàng mở ngăn kéo của MR đó; ⌘↵ chỉ gửi MR đã tích', async () => {
  const a = await moBang(BA_MR()), r = a.cua(REPO_B); r.click = () => a.bam(r);
  a.list().onkeydown(suKien('keydown', { key: 'Enter', target: r })); await ngat(); assert.deepEqual(a.xem(), [202]);
  const s = await moBang(BA_MR()); await s.tich(REPO_B);
  window.dispatchEvent(Object.assign(suKien('keydown', { key: 'Enter', metaKey: true }), { type: 'keydown' })); await ngat(); await s.dongY('Merge'); assert.deepEqual(s.gui(), [202]);
});

test('AC-774 ngăn kéo giữ đúng MR khi rời màn rồi quay lại, kể cả lúc MR đó đã rời bảng; Merge, Close trong ngăn kéo gửi MR đó', async () => {
  for (const [sau, act, nut] of [[BA_MR(), 'merge', 'Merge'], [{ opened: [mrA()] }, 'close', 'Close merge request']]) {
    const s = await moBang(BA_MR()); s.bam(s.cua(REPO_B).querySelector('.gl-title')); await ngat();
    assert.ok(chu(s.keo()).startsWith(`${REPO_B} !3`), chu(s.keo())); await s.quayLai(sau); assert.deepEqual(s.xem(), [202, 202]);
    s.keo().querySelector(`[data-d=${act}]`).click(); await ngat(); assert.match(chu(s.modal().querySelector('h2')), /team-b\/api !3/); await s.dongY(nut); assert.deepEqual(s.gui(), [202]);
  }
});

test('AC-774 MR đã merge và MR cùng nhãn còn mở: bấm hàng ở lọc Merged mở đúng MR đã merge, không có nút Merge', async () => {
  const s = await moBang({ opened: [mrB()], merged: [mrA({ trang_thai: 'merged' })] }); await s.loc('merged');
  s.bam(s.cua(REPO_A).querySelector('.gl-title')); await ngat(); assert.deepEqual(s.xem(), [101]); assert.ok(!s.keo().querySelector('[data-d=merge]'));
  await s.loc('open'); assert.deepEqual(s.repo(), [REPO_B], 'hàng còn mở cũng nêu đường repo');
});

test('AC-774 ô tích đi theo MR: MR cùng nhãn vào thay hay ở lại thì không được tích theo', async () => {
  for (const [dau, tich, sau, con] of [[[mrA()], 'api', [mrB()], []], [[mrA(), mrB()], REPO_B, [mrA()], []], [[mrB()], 'api', [mrA(), mrB()], [REPO_B]]]) {
    const s = await moBang({ opened: dau }); await s.tich(tich); await s.quayLai({ opened: sau }); assert.equal(s.hang().length, sau.length); assert.deepEqual(s.daTich(), con);
  }
});

test('AC-774 tên trên màn: chỉ MR cùng nhãn mới thêm đường repo; không có link thì nêu số Project và vẫn merge được; ký tự lạ được escape', async () => {
  for (const [ds, muon] of [
    [[mrA({ repo: 'web' }), mrB(), mrC({ iid: 4 })], ['web', 'api', 'api']],
    [[mrA({ url: '' })], ['api']],
    [[mrA({ url: 'https://gl/x/core/api/-/merge_requests/3' }), mrB({ url: 'https://gl/y/core/api/-/merge_requests/3' })], ['x/core/api', 'y/core/api']],
    [[mrA({ url: '' }), mrB({ url: '' })], ['api (project 101)', 'api (project 202)']],
    [[mrA({ url: 'https://gl/<i>x</i>/api/-/merge_requests/3' }), mrB()], ['<i>x</i>/api', REPO_B]],
  ]) {
    const s = await moBang({ opened: ds }); assert.deepEqual(s.repo(), muon); assert.ok([...s.$$('[data-list] [data-act=merge]')].every((b) => !b.disabled));
    assert.deepEqual([...s.$$('[data-pick]')].map((c) => c.getAttribute('aria-label')), muon.map((x, i) => `Select ${x} !${ds[i].iid}`));
  }
});

test('AC-774 hai MR khác số trong cùng một repo: mỗi hàng gửi đúng số của nó, tên giữ ngắn', async () => {
  const s = await moBang({ opened: [mrA(), mrA({ iid: 4 })] }); assert.deepEqual(s.repo(), ['api', 'api']);
  const r = s.hang().find((x) => chu(x.querySelector('.gl-iid')) === '!4'); s.bam(r.querySelector('[data-act=close]')); await ngat(); await s.dongY('Close merge request');
  assert.deepEqual(s.goi.filter((x) => x.m === 'POST').map((x) => [x.b.pid, x.b.iid]), [[101, 4]]);
});

test('AC-774 mở MR từ màn khác (jig-mo-muc) khi có MR cùng nhãn: mở đúng MR; MR đó không còn mở thì không mở MR kia', async () => {
  const muc = (m) => { const st = { 'jig-mo-muc': JSON.stringify({ ...m, du_an: 'cfm', loai: 'mr', t: Date.now() }) }; window.sessionStorage = { getItem: (k) => st[k] ?? null, removeItem: (k) => { delete st[k]; } }; };
  const bao = []; window.baoCho = (l) => bao.push(l);
  try {
    muc(mrB()); assert.deepEqual((await moBang(BA_MR())).xem(), [202]);
    muc(mrB()); assert.deepEqual((await moBang({ opened: [mrA()] })).xem(), []); assert.equal(bao.length, 1); assert.match(bao[0], /is no longer open/);
  } finally { delete window.sessionStorage; delete window.baoCho; }
});

test('AC-774 workspace nhiều Project: MR cùng nhãn gửi kèm Project của nó; một MR ở hai Project là hai hàng, không thêm đường repo', async () => {
  const TEN = { cfm: 'CFM', pay: 'Pay' }, ham = ['gopTai', 'gopDs', 'daTen', 'daTrang', 'layDa', 'guiDa'];
  let dang = ''; const gui = [], bang = { cfm: [mrA()], pay: [mrB()] };
  Object.assign(globalThis, { gopTai: async () => ({}), gopDs: () => Object.entries(TEN).map(([ma, ten]) => ({ ma, ten })), daTen: (m) => TEN[m] || m, daTrang: () => 'cfm',
    layDa: async (ma, p) => { dang = ma; return (await window.fetch(p)).json(); }, guiDa: async (ma, p, b) => { gui.push([ma, p, b.pid]); return { ok: true }; } });
  const cau = { '/git/mr/ds': (u) => ({ mr: u.includes('opened') ? bang[dang] : [], nhom: 'g', toi: { user: 'khoalv', ten: 'Khoa' }, loi_repo: {}, khong_link: [], day: [] }) };
  try {
    const s = await moBang({}, cau); assert.deepEqual(s.repo(), [REPO_A, REPO_B]); await s.bamNut(REPO_B, 'close'); await s.dongY('Close merge request'); assert.deepEqual(gui, [['pay', '/git/mr/dong', 202]]);
    bang.pay = [mrA()]; const h = await moBang({}, cau); assert.deepEqual(h.repo(), ['api', 'api']); const cuaPay = [...h.hang()].filter((r) => chu(r.querySelector('.gl-proj')) === 'Pay'); assert.equal(cuaPay.length, 1);
    h.bam(cuaPay[0].querySelector('[data-act=close]')); await ngat(); await h.dongY('Close merge request'); assert.deepEqual(gui[1], ['pay', '/git/mr/dong', 101]);
  } finally { ham.forEach((k) => delete globalThis[k]); }
});

// ── AC-787: lệnh Merge mang chữ pipeline đang hiện; cầu báo MR đã khác thì hàng cập nhật, bấm lại gửi cái đang hiện; ô tích giữ đúng commit ──
// Tầng: check. Luật khoá nút không đổi (ca mergeBlock ở trên).
const noiToast = async (f) => { const noi = [], goc = JIG.toast; JIG.toast = (...a) => { noi.push(String(a[0]).replace(/<[^>]*>/g, '')); return goc(...a); }; try { await f(noi); } finally { JIG.toast = goc; } };
const pipeCua = (s, repo) => chu(s.cua(repo).querySelector('.gl-pipe'));

test('AC-787 Merge bị từ chối vì MR đã khác lúc xem: hàng của đúng MR đó mang pipeline, commit mới; bấm lại gửi đúng cái đang hiện', async () => {
  for (const [moi, sau] of [[{ pipeline: 'failed' }, ['sha-202', 'failed']], [{ sha: 'moi' }, ['moi', 'success']]]) {
    let n = 0; const s = await moBang(BA_MR(), { '/mr/gop': () => (n++ ? { ok: true } : { loi: 'It changed, so nothing was merged. Review it again.', mr: mrB(moi) }) });
    for (let i = 0; i < 2; i++) { await s.bamNut(REPO_B, 'merge'); await s.dongY('Merge'); await ngat(20); if (!i) assert.deepEqual([REPO_A, REPO_B, REPO_C].map((x) => pipeCua(s, x)), ['passed', moi.pipeline || 'passed', 'passed']); }
    assert.deepEqual(s.goi.filter((x) => x.p === '/mr/gop').map((x) => [x.b.pid, x.b.sha, x.b.pipeline]), [[202, 'sha-202', 'success'], [202, ...sau]]);
  }
});

test('AC-787 lô dừng giữa chừng: nói MR nào đã merge, MR nào bị từ chối kèm lý do, MR nào chưa gửi; MR đổi commit thì bỏ tích', async () => {
  const s = await moBang(BA_MR(), { '/mr/gop-nhieu': () => ({ kq: [{ ok: true, pid: 101, iid: 3 }, { pid: 202, iid: 3, loi: 'New commits arrived.', mr: mrB({ sha: 'moi' }) }, { bo: true, pid: 303, iid: 3, loi: 'Not sent.' }] }) });
  await noiToast(async (noi) => {
    await s.tich(REPO_A, REPO_B, REPO_C); s.$('[data-bulk] [data-b=merge]').onclick(); await ngat(); await s.dongY('Merge 3'); await cho(520);
    assert.ok(noi.some((x) => x.startsWith(`Merged ${REPO_A} !3`)) && noi.includes(`${REPO_B} !3: New commits arrived.`) && noi.includes(`Not sent: ${REPO_C} !3.`), noi.join(' | '));
  });
  assert.deepEqual(s.repo(), [REPO_B, REPO_C]); assert.deepEqual(s.daTich(), [REPO_C]);
});

test('AC-787 ô tích giữ đúng commit: lượt đọc mang commit khác thì bỏ tích MR đó và nói ra; chỉ pipeline đổi thì còn tích', async () => {
  const s = await moBang(BA_MR()), a = s.$('[data-all]'); a.checked = true; a.onchange({ target: a }); await ngat();
  await noiToast(async (noi) => {
    await s.quayLai({ opened: [mrA({ pipeline: 'failed' }), mrB({ sha: 'moi' }), mrC()] });
    assert.deepEqual(s.daTich(), [REPO_A, REPO_C]); assert.deepEqual(noi.filter((x) => /new commits arrived/.test(x)).map((x) => x.split(':')[0]), [`${REPO_B} !3`]);
  });
});

test('AC-787 ngăn kéo đang đọc lại MR có commit mới: Merge vẫn gửi commit đang nhìn; đọc xong thì gửi commit mới', async () => {
  for (const [doi, sha] of [[false, 'sha-202'], [true, 'moi']]) {
    let nha = null, lan = 0; const s = await moBang(BA_MR(), { '/git/mr/xem': () => (lan++ ? new Promise((r) => { nha = () => r(MAU.xem('388')); }) : MAU.xem('388')) });
    s.bam(s.cua(REPO_B).querySelector('.gl-title')); await ngat(); await s.quayLai({ opened: [mrA(), mrB({ sha: 'moi' }), mrC()] }); assert.ok(nha, 'ngăn kéo đang đọc lại'); if (doi) { nha(); await ngat(20); }
    s.keo().querySelector('[data-d=merge]').click(); await ngat(); await s.dongY('Merge'); assert.deepEqual(s.goi.filter((x) => x.p === '/mr/gop').map((x) => [x.b.pid, x.b.sha]), [[202, sha]]);
  }
});

test('AC-787 không xem được pipeline: cột ghi none, Merge vẫn mở và gửi như MR không có pipeline', async () => {
  const s = await moBang({ opened: [mrA({ pipeline: null })] }); assert.equal(pipeCua(s, 'api'), 'none'); await s.bamNut('api', 'merge'); await s.dongY('Merge'); assert.deepEqual(s.gui(), [101]);
});

// ── AC-790 (D-132, Authority 24/12/2026: vẫn cho merge nhưng ghi rõ tình trạng pipeline): câu trong hộp Merge. Tầng: check ──
const VAN_CHO = ' GitLab still allows this merge.';
const CAU_HOP = { failed: 'Pipeline failed.', running: 'Pipeline running.', pending: 'Pipeline pending.', skipped: 'Pipeline skipped.', unknown: 'Pipeline status not recognized.', unread: 'Jig cannot read this pipeline.' };
const cauHop = (s) => [...s.modal().querySelectorAll('[data-pipe]')].map(chu);

const ghiChu = (s) => chu(s.$('[data-notes]')) || '';
const bamLo = async (s, nut = 'merge') => { s.$(`[data-bulk] [data-b=${nut}]`).onclick(); await ngat(); };
const ngheToast = async (f) => { const noi = [], goc = JIG.toast; JIG.toast = (...a) => { noi.push([String(a[0]).replace(/<[^>]*>/g, ''), a[1]]); return goc(...a); }; try { await f(noi); } finally { JIG.toast = goc; } };

test('AC-787 lô hết giờ: không phải lỗi, nói MR chưa gửi; MR đó còn tích, bấm lại chỉ gửi phần còn lại; MR đổi nhánh thì hộp hiện và đòi gõ nhánh mới', () => ngheToast(async (noi) => {
  const s = await moBang(BA_MR(), { '/mr/gop-nhieu': () => ({ het_gio: true, kq: [{ ok: true, pid: 101, iid: 3 }, { pid: 202, iid: 3, bo: true, loi: 'x' }, { pid: 303, iid: 3, bo: true, loi: 'x' }] }) });
  await s.tich(REPO_A, REPO_B, REPO_C); await bamLo(s); await s.dongY('Merge 3'); await cho(520); await ngat(10);
  const h = noi.find((x) => /Not sent yet/.test(x[0])); assert.ok(h && h[0].includes(REPO_B) && h[0].includes(REPO_C) && !h[0].includes(REPO_A)); assert.ok(!noi.some((x) => x[1] === 'err')); assert.deepEqual(s.daTich(), [REPO_B, REPO_C]);
  await bamLo(s); await s.dongY('Merge 2'); await ngat(20); assert.deepEqual(s.goi.filter((x) => x.p === '/mr/gop-nhieu').at(-1).b.muc.map((x) => [x.pid, x.sha, x.dich]), [[202, 'sha-202', 'main'], [303, 'sha-303', 'main']]);
  await cho(300); await s.quayLai({ opened: [mrB({ dich: 'develop' }), mrC()] }); await bamLo(s); const g = s.modal().querySelector('[data-gate]'); g.value = 'main'; g.oninput(); assert.ok(s.nut('Merge 2').disabled); assert.match(chu(s.modal()), /develop, main/);
}));

test('AC-787 mất câu trả lời của lệnh Merge, một MR hay cả lô: không nói hỏng, đọc lại GitLab rồi nói MR nào đã merge, MR nào còn mở', async () => {
  for (const lo of [false, true]) await ngheToast(async (noi) => {
    const giu = {}, dut = () => { giu.s.quayLai({ opened: [mrB(), mrC()], merged: [mrA({ trang_thai: 'merged' })] }); return Promise.reject(new TypeError('Load failed')); };
    const s = giu.s = await moBang(BA_MR(), { '/mr/gop': dut, '/mr/gop-nhieu': dut });
    if (lo) { await s.tich(REPO_A, REPO_B); await bamLo(s); await s.dongY('Merge 2'); } else { await s.bamNut(REPO_A, 'merge'); await s.dongY('Merge'); } await ngat(40);
    assert.ok(!noi.some((x) => x[1] === 'err'), JSON.stringify(noi)); assert.match(ghiChu(s), /Merged: team-a\/api !3\./); if (lo) assert.match(ghiChu(s), /Still open: team-b\/api !3\./);
    assert.deepEqual(s.daTich(), lo ? [REPO_B] : []); await s.bamNut(REPO_B, 'merge'); assert.ok(s.modal(), 'đọc lại xong thì Merge được');
  });
});

test('AC-787 mất câu trả lời mà chưa đọc lại được: chặn Merge, Close ở hàng và thanh lô, nói phải Refresh; quay lại màn không mở khoá; Refresh đọc được thì mở', async () => {
  let hong = false; const bang = { opened: BA_MR().opened }, ds = (u) => (hong ? { mr: [], loi: 'Cannot reach GitLab.', kieu: 'mang' } : { mr: bang[new URL('http://x' + u).searchParams.get('state')] || [], nhom: 'g', toi: { user: 'k', ten: 'K' }, loi_repo: {}, khong_link: [], day: [] });
  const s = await moBang({}, { '/git/mr/ds': ds, '/mr/gop-nhieu': () => { hong = true; return Promise.reject(new TypeError('Load failed')); } });
  await s.tich(REPO_A, REPO_B); await bamLo(s); await s.dongY('Merge 2'); await ngat(40); assert.match(ghiChu(s), /Not clear whether these were merged: team-a\/api !3, team-b\/api !3/); await cho(300);
  const khoa = async () => { for (const act of ['merge', 'close']) { await s.bamNut(REPO_B, act); assert.ok(!s.modal(), act + ' ở hàng'); await bamLo(s, act); assert.ok(!s.modal(), act + ' ở thanh lô'); } };
  hong = false; await s.quayLai({}); await ngat(20); await khoa(); await s.$('[data-act=refresh]').onclick(); await ngat(20); assert.doesNotMatch(ghiChu(s), /Not clear/); await s.bamNut(REPO_B, 'merge'); assert.ok(s.modal(), 'Refresh đọc được thì mở');
});

// Bảng ba MR cùng repo; mọi lệnh Merge, và lượt đọc bảng khi g.giu, chờ test trả lời. vd g.cho[0].ok({ kq: […] }) là câu trả lời của lệnh Merge đầu tiên
const mrSo = (iid, o = {}) => mrA({ luc: new Date(Date.now() - iid * 6e4).toISOString(), iid, sha: 'sha-' + iid, url: `https://gl/team-a/api/-/merge_requests/${iid}`, ...o });
async function moCho(ds = [mrSo(1), mrSo(2), mrSo(3)]) {
  const g = { cho: [], doc: [], giu: false, bang: { opened: ds } }, treo = () => new Promise((ok, hong) => g.cho.push({ ok, hong }));
  const s = await moBang({}, { '/mr/gop': treo, '/mr/gop-nhieu': treo, '/git/mr/ds': (u) => { const k = { mr: g.bang[new URL('http://x' + u).searchParams.get('state')] || [], nhom: 'g', toi: { user: 'k', ten: 'K' }, loi_repo: {}, khong_link: [], day: [] }; return g.giu ? new Promise((r) => g.doc.push(() => r(k))) : k; } });
  s.so = (i) => [...s.hang()].find((r) => chu(r.querySelector('.gl-iid')) === '!' + i);
  s.lo = async (ds2, go, nut) => { for (const i of [1, 2, 3]) { const c = s.so(i)?.querySelector('[data-pick]'); if (c && c.checked !== ds2.includes(i)) { c.checked = !c.checked; s.bam(c); } } await cho(300); await bamLo(s); if (!s.modal()) return; const o = s.modal().querySelector('[data-gate]'); o.value = go; o.oninput(); await ngat(); if (nut) await s.chon(nut); };
  s.daGui = () => s.goi.filter((x) => x.m === 'POST').map((x) => (x.b.muc || [x.b]).map((y) => [y.iid, y.sha, y.dich]));
  return Object.assign(s, { g });
}

test('AC-787 hộp chỉ gửi đúng commit và nhánh hộp đã hiện, dù trong lúc hộp mở lệnh trước trả về hay bảng đọc lại mang giá trị khác', async () => {
  for (const [doi, go] of [[{ sha: 'moi' }, 'main'], [{ dich: 'develop' }, 'develop, main']]) for (const cach of ['lệnh trước trả về', 'bảng đọc lại']) {
    const s = await moCho([mrSo(1), mrSo(2), mrSo(3, go === 'main' ? {} : { dich: 'develop' })]); await s.lo([1], 'main', 'Merge'); await s.lo([2, 3], go);
    if (cach === 'bảng đọc lại') { s.g.bang.opened = [mrSo(1), mrSo(2, doi), mrSo(3)]; JIG.git.reload(); await ngat(20); } else { s.g.cho[0].ok({ ok: true }); await cho(500); await JIG.git.reload.call(); }
    await s.chon('Merge 2'); assert.deepEqual(s.daGui()[1], [[2, 'sha-2', 'main'], [3, 'sha-3', go === 'main' ? 'main' : 'develop']], cach + JSON.stringify(doi));
  }
  const s = await moCho(); await s.lo([1, 2], 'main', 'Merge 2'); await s.lo([1, 2, 3].slice(0, 2), 'main');
  s.g.cho[0].ok({ kq: [{ pid: 101, iid: 1, loi: 'New commits arrived.', mr: mrSo(1, { sha: 'moi', dich: 'develop' }) }, { pid: 101, iid: 2, bo: true, loi: 'x' }] }); await ngat(20); await cho(500);
  await s.chon('Merge 2'); assert.deepEqual(s.daGui()[1], [[1, 'sha-1', 'main'], [2, 'sha-2', 'main']], 'commit, nhánh mới của câu trả lời không vào hộp đang mở');
});

test('AC-787 hộp Close đang mở mà bảng đọc lại mang commit hay nhánh khác của MR đó: không đóng, nói rõ; MR không đổi trong cùng hộp vẫn đóng', async () => {
  for (const doi of [{ sha: 'moi' }, { dich: 'develop' }]) await ngheToast(async (noi) => {
    const s = await moCho(); for (const i of [1, 2]) { const c = s.so(i).querySelector('[data-pick]'); c.checked = true; s.bam(c); } await bamLo(s, 'close'); s.g.bang.opened = [mrSo(1, doi), mrSo(2), mrSo(3)]; JIG.git.reload(); await ngat(20);
    await s.chon('Close 2'); await cho(520); assert.deepEqual(s.goi.filter((x) => x.p === '/git/mr/dong').map((x) => x.b.iid), [2]); assert.ok(noi.some((x) => /^api !1: .*not closed/.test(x[0])), JSON.stringify(noi)); assert.ok(s.so(1) && !s.so(2));
  });
});

test('AC-787 MR đang chờ GitLab thì không gửi Merge hay Close lần nữa, nói MR nào; MR khác vẫn gửi được; kết quả hai lô về ngược thứ tự vẫn đúng hàng', () => ngheToast(async (noi) => {
  const s = await moCho(); await s.lo([1, 2], 'main', 'Merge 2'); await s.lo([2, 3], 'main', 'Merge 2'); assert.equal(s.daGui().length, 1); assert.ok(noi.some((x) => /^api !2: /.test(x[0]) && !/!3/.test(x[0])), JSON.stringify(noi)); await cho(300);
  s.bam(s.so(1).querySelector('[data-act=close]')); await ngat(); if (s.modal()) await s.chon('Close merge request'); assert.equal(s.daGui().length, 1); await s.lo([3], 'main', 'Merge'); assert.deepEqual(s.daGui()[1].map((x) => x[0]), [3]);
  s.g.cho[1].ok({ ok: true }); await ngat(20); await cho(500); assert.ok(!s.so(3) && s.so(1) && s.so(2)); s.g.cho[0].ok({ kq: [{ ok: true, pid: 101, iid: 1 }, { pid: 101, iid: 2, loi: 'x' }] }); await ngat(20); await cho(500); assert.ok(!s.so(1) && s.so(2));
}));

test('AC-787 mất câu trả lời khi Refresh đang chạy hay khi hộp khác đang mở: vẫn nói chưa rõ, đọc lại sau lúc mất; số liệu đọc trước đó không mở khoá; hộp mở sẵn không gửi', async () => {
  for (const refresh of [true, false]) await ngheToast(async (noi) => {
    const s = await moCho(); await s.lo([1, 2], 'main', 'Merge 2'); if (!refresh) await s.lo([3], 'main'); s.g.giu = true; if (refresh) { s.$('[data-act=refresh]').onclick(); await ngat(10); } const cu = s.g.doc.splice(0);
    s.g.cho[0].hong(new TypeError('Load failed')); await ngat(20); const sau = s.g.doc.splice(0); assert.equal(sau.length, 3, 'đọc lại sau lúc mất'); assert.ok(noi.some((x) => /lost the answer/.test(x[0])));
    if (refresh) { cu.forEach((f) => f()); await ngat(20); const h = s.so(3); if (h) { s.bam(h.querySelector('[data-act=merge]')); await ngat(); } assert.ok(!s.modal(), 'lượt đọc cũ không mở khoá'); } else await s.chon('Merge');
    assert.equal(s.daGui().length, 1); s.g.bang = { opened: [mrSo(2), mrSo(3)], merged: [mrSo(1)] }; s.g.giu = false; sau.forEach((f) => f()); await ngat(40); await cho(300); assert.match(ghiChu(s), /api !1/); assert.match(ghiChu(s), /api !2/); s.bam(s.so(3).querySelector('[data-act=merge]')); await ngat(); assert.ok(s.modal(), 'đọc lại xong thì mở khoá');
  });
});

test('AC-790 hộp Merge ghi tình trạng khi pipeline chưa qua, nút vẫn mở và vẫn gửi; passed thì không ghi gì; GitLab không cho thì nút khoá như cũ', async () => {
  for (const [them, cau] of [[{ pipeline: 'success' }, ''], ...['failed', 'running', 'pending'].map((p) => [{ pipeline: p }, CAU_HOP[p] + VAN_CHO]), ...['skipped', 'unknown', 'unread'].map((v) => [{ pipeline: '', pipeline_vi: v }, CAU_HOP[v] + VAN_CHO])]) {
    const s = await moBang({ opened: [mrA(them)] }); await s.bamNut('api', 'merge'); assert.deepEqual(cauHop(s), [cau]); await s.dongY('Merge'); assert.deepEqual(s.gui(), [101]);
    const k = await moBang({ opened: [mrA({ ...them, gop: 'ci_must_pass' })] }); assert.ok(k.hang()[0].querySelector('[data-act=merge]').disabled);
  }
});

test('AC-790 hàng ghi none: hộp hỏi lại đúng MR đó; không có pipeline thì im, không đọc được hay đọc lỗi thì nói; Merge không khoá lúc đang hỏi', async () => {
  const hang = (them) => ({ mr: [{ pid: 101, iid: 3, sha: 'sha-101', ...them }] });
  for (const [tra, cau] of [[hang({ pipeline: '' }), ''], [hang({ pipeline: '', pipeline_vi: 'unread' }), CAU_HOP.unread + VAN_CHO], [hang({ pipeline: 'failed' }), CAU_HOP.failed + VAN_CHO], [hang({ loi: 500 }), CAU_HOP.unread + VAN_CHO], [{ mr: [], loi: 'Cannot reach GitLab.' }, CAU_HOP.unread + VAN_CHO]]) {
    let nha; const s = await moBang({ opened: [mrA({ pipeline: '' }), mrB({ repo: 'web' })] }, { '/git/mr/pipeline': () => new Promise((r) => { nha = () => r(tra); }) });
    s.bam(s.hang()[0].querySelector('[data-act=merge]')); await ngat(); assert.deepEqual(cauHop(s), ['Checking the pipeline…']);
    const g = s.modal().querySelector('[data-gate]'); g.value = 'main'; g.oninput(); assert.ok(!s.nut('Merge').disabled); nha(); await ngat(20); assert.deepEqual(cauHop(s), [cau]);
    assert.deepEqual(s.goi.filter((x) => x.p === '/git/mr/pipeline').map((x) => x.u), ['/git/mr/pipeline?mr=101:3']);
  }
});

test('AC-790 chữ gửi kèm lệnh Merge là chữ người dùng đã thấy: bấm trước khi có trả lời thì gửi none, sau khi hộp ghi failed thì gửi failed', async () => {
  for (const [cho1, gui] of [[false, ''], [true, 'failed']]) {
    let nha; const s = await moBang({ opened: [mrA({ pipeline: '' })] }, { '/git/mr/pipeline': () => new Promise((r) => { nha = () => r({ mr: [{ pid: 101, iid: 3, sha: 'sha-101', pipeline: 'failed' }] }); }) });
    await s.bamNut('api', 'merge'); if (cho1) { nha(); await ngat(20); } await s.dongY('Merge'); assert.deepEqual(s.goi.filter((x) => x.p === '/mr/gop').map((x) => x.b.pipeline), [gui]);
  }
});

test('AC-790 lô: mỗi câu ở đúng dòng của MR đó, kể cả MR cùng nhãn; các hàng none hỏi chung một lời gọi', async () => {
  const s = await moBang({ opened: [mrA({ pipeline: 'failed' }), mrB({ pipeline: '' }), mrC({ pipeline: '' })] }, { '/git/mr/pipeline': () => ({ mr: [{ pid: 303, iid: 3, sha: 'sha-303', pipeline: 'running' }, { pid: 202, iid: 3, sha: 'sha-202', pipeline: '' }] }) });
  await s.tich(REPO_A, REPO_B, REPO_C); s.$('[data-bulk] [data-b=merge]').onclick(); await ngat(20);
  assert.deepEqual([...s.modal().querySelectorAll('.gl-ul li')].map((x) => [chu(x.querySelector('b')), chu(x.querySelector('[data-pipe]'))]), [[`${REPO_A} !3`, CAU_HOP.failed + VAN_CHO], [`${REPO_B} !3`, ''], [`${REPO_C} !3`, CAU_HOP.running + VAN_CHO]]);
  assert.deepEqual(s.goi.filter((x) => x.p === '/git/mr/pipeline').map((x) => x.u), ['/git/mr/pipeline?mr=202:3,303:3']);
});

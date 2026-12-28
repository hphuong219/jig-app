// FR-209 đến FR-213 (AC-302, AC-303, AC-304, AC-305, AC-306): màn Setup Midnight (man/setup/trang/setup.js) trên DOM giả, cầu giả trả ảnh /setup/m.
// Không trình duyệt, không cầu thật. Phần cầu (Save theo tab, địa chỉ, token, Forget, nhớ mã, công cụ) ở man/setup/tests/setup_cau.py.
const test = require('node:test');
const assert = require('node:assert');
const { fx, paFx, fire, click, ngat, mountJig, suKien } = require('./setup_dom.cjs');

const $ = (r, s) => r.querySelector(s);
const $$ = (r, s) => r.querySelectorAll(s);
const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const type = async (el, v) => { el.value = v; fire(el, 'input'); await ngat(); };
const pick = async (el, v) => { el.value = v; fire(el, 'input'); fire(el, 'change'); await ngat(); }; // như trình duyệt: input rồi change
// D-L7: ô chọn theme của Setup › Appearance và những gì nó đang hiện
const chonTheme = (r, id) => pick($(r, '[data-theme-select]'), id);
const dsTheme = (r) => [...$$(r, '[data-theme-select] option')].map((o) => [o.getAttribute('value'), txt(o), o.hasAttribute('disabled')]);
const hangTheme = (r) => { const o = $(r, '[data-theme-opts]'); return o.hidden ? [] : [...$$(o, '.st-opt b')].map(txt); };
const xemTruoc = (r) => { const p = $$(r, '[data-theme-prev]'); assert.equal(p.length, 1, 'đúng một khung xem trước'); return [p[0].dataset.themePrev, p[0].getAttribute('data-off')]; };
const tabTo = async (root, id) => { click($(root, `[data-tab="${id}"]`)); await ngat(); };
const modal = (doc) => [...$$(doc.body, '.backdrop')].filter((b) => !b.classList.contains('out')).pop();
const toasts = (doc) => [...$$(doc.body, '.toast')].map(txt);
const posts = (w, m) => w.calls.filter((c) => c.m === 'POST ' + m);
const PA_NONE = 'No PROD source is set up. Add a Jenkins or Argo PROD address in General, or an AWS PROD profile in Workspaces.'; // AC-419
const CFM = { ma: 'w2', ten: 'CFM', mau: 2, du_an: ['classforme'], cong_cu: ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'] };

// ── AC-302 (FR-209) ──
test('AC-302 FR-209: page-head, x/y ready, 7 tab dọc đúng thứ tự, nhãn, mô tả, icon; Sharing ẩn khi máy không có trang DevOps (M-ST11)', async () => {
  const { root, doc } = await mountJig();
  assert.equal(txt($(root, '.page-head h1')), 'Setup');
  assert.equal(txt($(root, '.page-head p')), 'Everything Jig needs on this Mac. Tokens stay in the macOS Keychain.');
  assert.equal(txt($(root, '[data-checkall]')), 'Check everything');
  const tabs = [...$$(root, '.st-nav [data-tab]')];
  assert.deepEqual(tabs.map((b) => b.dataset.tab), ['general', 'workspaces', 'connections', 'security', 'appearance', 'tools', 'sharing']);
  assert.deepEqual(tabs.map((b) => txt($(b, 'b'))), ['General', 'Workspaces', 'Connections', 'Security', 'Appearance', 'Tools', 'Sharing']);
  assert.deepEqual(tabs.map((b) => txt($(b, 'small'))), ['Profile and organization', 'Projects and AWS envs', 'GitLab, Jenkins, Argo, AWS', 'Code and PROD idle', 'Theme, size, layout', 'Programs on this Mac', 'DevOps page']);
  assert.equal($(root, '.st-nav').getAttribute('aria-orientation'), 'vertical'); assert.equal($(root, '.st-nav').getAttribute('aria-label'), 'Setup sections');
  // x/y ready (prototype S:181): GitLab ok, Jenkins NON-PROD ok, Argo NON-PROD hết hạn, AWS ok; 9 công cụ bắt buộc, thiếu aws, claude.
  // AC-419 (D-80): phần PROD tính khi có URL PROD ở General: Jenkins PROD có URL (chưa token) tính, Argo PROD không URL không tính
  assert.equal(txt($(root, '[data-health]')), '10/14 ready');
  assert.match($(root, '.st-ring').getAttribute('style'), /--p:71/);
  assert.equal(txt($(root, '[data-badge="connections"]')), '2'); assert.equal($(root, '[data-badge="connections"]').title, '2 need attention');
  assert.equal(txt($(root, '[data-badge="tools"]')), '2');
  const m2 = await mountJig(fx({ xuat: { co_noi: false, bat: false, du_an: [], tep: '/x/devops.json', luc: null } }));
  assert.ok(!$(m2.root, '[data-tab="sharing"]'), 'Sharing ẩn khi không có trang DevOps');
  void doc;
});

test('AC-302 FR-209, AC-419: PROD tính theo URL, không theo workspace (CFM như EduAI: Jenkins PROD có URL, Argo PROD không)', async () => {
  const { root } = await mountJig(fx({ ws: { ...fx().ws, dang: CFM } }));
  assert.equal(txt($(root, '[data-health]')), '10/14 ready');
});

test('AC-302 FR-209: hash #setup/<tab>, nhớ tab, mở thẳng theo hash; ↑ ↓ Home End đổi tab và quay vòng', async () => {
  const { root, w } = await mountJig();
  await tabTo(root, 'tools');
  assert.equal(w.location.hash, '#setup/tools'); assert.equal(w.kho['jig-m-setup-tab'], '"tools"');
  assert.equal($(root, '[data-tab="tools"]').getAttribute('aria-selected'), 'true'); assert.ok($(root, '.st-tools'));
  const nav = $(root, '.st-nav'), key = async (k) => { fire(nav, 'keydown', { key: k }); await ngat(); return $(root, '.st-nav [aria-selected=true]').dataset.tab; };
  assert.equal(await key('ArrowDown'), 'sharing'); assert.equal(await key('ArrowDown'), 'general'); assert.equal(await key('ArrowUp'), 'sharing');
  assert.equal(await key('Home'), 'general'); assert.equal(await key('End'), 'sharing');
  const m2 = await mountJig(fx(), { hash: '#setup/security' });
  assert.equal($(m2.root, '.st-nav [aria-selected=true]').dataset.tab, 'security'); assert.ok($(m2.root, '.st-code'));
});

test('AC-302 FR-209: dirty → viền và EDITED, chấm vàng trên tab, thanh lưu đếm; rời tab không hỏi, nháp còn; Revert chỉ tab đang mở', async () => {
  const { root, doc, JIG } = await mountJig();
  const name = $(root, '[data-k="general.name"]');
  assert.equal(name.value, 'Lan Tran'); assert.ok($(root, '[data-savebar]').hidden);
  await type(name, 'Lan T.');
  assert.ok(!$(root, '[data-savebar]').hidden); assert.equal(txt($(root, '[data-dcount]')), '1 unsaved change');
  assert.ok(name.closest('.st-field').classList.contains('st-dirty'));
  assert.ok($(root, '[data-badge="general"]').classList.contains('dirty')); assert.equal($(root, '[data-badge="general"]').title, 'Unsaved changes');
  await type($(root, '[data-k="general.org"]'), 'AEH TechX');
  assert.equal(txt($(root, '[data-dcount]')), '2 unsaved changes');
  assert.match(JIG.screens.setup.busy(), /2 unsaved changes in Setup/);
  await tabTo(root, 'security');
  assert.ok($(root, '[data-savebar]').hidden, 'tab Security chưa có gì đổi'); assert.ok($(root, '[data-badge="general"]').classList.contains('dirty'));
  await pick($(root, '[data-k="security.remember"]'), '0');
  assert.equal(txt($(root, '[data-dcount]')), '1 unsaved change');
  click($(root, '[data-revert]')); await ngat();
  assert.ok(toasts(doc).includes('Changes reverted'));
  assert.ok($(root, '[data-savebar]').hidden); assert.ok($(root, '[data-badge="general"]').classList.contains('dirty'), 'Revert chỉ bỏ nháp của Security');
  await tabTo(root, 'general');
  assert.equal($(root, '[data-k="general.name"]').value, 'Lan T.'); assert.equal(txt($(root, '[data-dcount]')), '2 unsaved changes');
});

test('AC-302 FR-209: Save chỉ lưu khoá của tab đang mở, Saving…, toast Saved n changes, thẻ flash', async () => {
  const sent = [];
  const { root, doc, w } = await mountJig(fx(), { routes: { 'POST /setup/luu': (b) => { sent.push(b); return { ok: true, so: 2, ...fx({ ten: 'Lan T.', to_chuc: 'AEH TechX' }) }; } } });
  await type($(root, '[data-k="general.name"]'), 'Lan T.');
  await tabTo(root, 'security'); await pick($(root, '[data-k="security.remember"]'), '5');
  await tabTo(root, 'general'); await type($(root, '[data-k="general.org"]'), 'AEH TechX');
  click($(root, '[data-save]')); await ngat(10);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0], { tab: 'general', gia_tri: { 'general.name': 'Lan T.', 'general.org': 'AEH TechX' } });
  assert.ok(toasts(doc).includes('Saved 2 changes'));
  assert.ok($(root, '[data-savebar]').hidden); assert.ok(!$(root, '[data-badge="general"]').classList.contains('dirty'));
  assert.ok($(root, '[data-badge="security"]').classList.contains('dirty'), 'nháp Security còn, chưa lưu');
  assert.ok([...$$(root, '.st-pane .card')].every((c) => c.classList.contains('flash')));
  void w;
});

test('AC-302 FR-209: Check everything gọi kiểm thật (/setup/kiem-het, không nhe), toast số mục cần chú ý, sang Connections khi kết nối lỗi', async () => {
  const { root, doc, w } = await mountJig();
  assert.deepEqual(posts(w, '/setup/kiem-het').map((c) => c.body), [{ nhe: true }], 'mở Setup: chỉ kiểm đơn vị đã quá 5 phút');
  click($(root, '[data-checkall]')); await ngat(10);
  assert.deepEqual(posts(w, '/setup/kiem-het').map((c) => c.body), [{ nhe: true }, {}]);
  assert.ok(toasts(doc).includes('4 items need attention'));
  assert.equal($(root, '.st-nav [aria-selected=true]').dataset.tab, 'connections');
  assert.equal(txt($(root, '[data-checkall]')), 'Check everything');
});

// ── AC-303 (FR-210) ──
test('AC-303 AC-171 FR-210: thẻ You và Organization; bảng endpoint 2×2 NON-PROD | PROD × Jenkins | Argo CD; ô rỗng Not set', async () => {
  const { root } = await mountJig();
  assert.deepEqual([...$$(root, '.st-card-head h3')].map(txt), ['You', 'Organization']);
  assert.deepEqual([...$(root, '.st-ro').children].map(txt), ['@lantt', 'from GitLab']);
  assert.equal(txt($(root, '[data-import]')), 'Import from file…');
  assert.deepEqual([...$$(root, '.st-ep-head .st-ep-col')].map(txt), ['NON-PROD SIT, PT, UAT…', 'PROD']);
  assert.deepEqual([...$$(root, '.st-ep-tool b')].map(txt), ['Jenkins', 'Argo CD']);
  assert.deepEqual([...$$(root, '[data-ep]')].map((c) => c.dataset.ep), ['general.ep.jenkins.np', 'general.ep.jenkins.prod', 'general.ep.argo.np', 'general.ep.argo.prod']);
  const ap = $(root, '[data-ep="general.ep.argo.prod"]');
  assert.equal($(ap, 'input').value, ''); assert.equal(txt($(ap, '[data-ep-st]')), 'Not set'); assert.ok($(ap, '[data-ep-test]').disabled);
  assert.equal($(ap, 'input').getAttribute('placeholder'), 'https://argocd.prod.example.com');
});

test('AC-303 FR-210, M-ST2: kiểm URL khi gõ (khoảng trắng, https, tên máy có dấu chấm); Test, mở link khoá khi sai; Save bị chặn', async () => {
  const { root, doc, w } = await mountJig();
  const cell = $(root, '[data-ep="general.ep.jenkins.np"]'), i = $(cell, 'input'), err = () => ($(cell, '[data-ep-err]').hidden ? '' : txt($(cell, '[data-ep-err]')));
  await type(i, 'https://a b.com'); assert.equal(err(), 'No spaces in an address.');
  await type(i, 'http://jenkins.corp.example'); assert.equal(err(), 'Use https:// at the start.');
  await type(i, 'https://jenkins'); assert.equal(err(), 'Add a host name, like https://jenkins.example.com');
  assert.ok($(cell, '[data-ep-test]').disabled && $(cell, '[data-ep-open]').disabled); assert.equal(i.getAttribute('aria-invalid'), 'true');
  click($(root, '[data-save]')); await ngat();
  assert.ok(toasts(doc).includes('Fix the address marked in red first.')); assert.equal(posts(w, '/setup/luu').length, 0);
  await type(i, 'https://jenkins2.corp.example'); assert.equal(err(), ''); assert.ok(!$(cell, '[data-ep-test]').disabled);
});

test('AC-303 FR-210: Test gửi đúng ô và chữ đang gõ: Testing…, ✓ Reachable · N ms, câu lỗi; gõ lại thì bỏ kết quả', async () => {
  let r = { ok: true, ms: 123 };
  const { root, w } = await mountJig(fx(), { routes: { 'POST /setup/ep/thu': () => r } });
  const cell = $(root, '[data-ep="general.ep.argo.np"]');
  click($(cell, '[data-ep-test]')); await ngat(10);
  assert.deepEqual(posts(w, '/setup/ep/thu').pop().body, { khoa: 'general.ep.argo.np', url: 'https://argocd.nonprod.corp.example' });
  assert.equal(txt($(cell, '[data-ep-st]')), 'Reachable · 123 ms'); assert.ok($(cell, '[data-ep-st]').classList.contains('ok'));
  r = { ok: false, msg: 'Cannot find argocd.nonprod.corp.example. Check the address, or your VPN.' };
  click($(cell, '[data-ep-test]')); await ngat(10);
  assert.equal(txt($(cell, '[data-ep-st]')), 'Cannot find argocd.nonprod.corp.example. Check the address, or your VPN.'); assert.ok($(cell, '[data-ep-st]').classList.contains('err'));
  await type($(cell, 'input'), 'https://argocd2.corp.example'); assert.equal(txt($(cell, '[data-ep-st]')), '');
});

test('AC-303 FR-210, L2: lỗi của cầu (luật 1.22: có path) hiện dưới đúng ô, ô khác không báo, chữ còn nguyên', async () => {
  const { root, doc } = await mountJig(fx(), { routes: { 'POST /setup/luu': () => ({ loi: 'Fix the marked address. Nothing was saved.', hang: { 'general.ep.jenkins.np': 'Leave out the path after the host name: https://jenkins.corp.example' } }) } });
  const cell = $(root, '[data-ep="general.ep.jenkins.np"]');
  await type($(cell, 'input'), 'https://jenkins.corp.example/job');
  click($(root, '[data-save]')); await ngat(10);
  assert.equal(txt($(cell, '[data-ep-err]')), 'Leave out the path after the host name: https://jenkins.corp.example');
  assert.ok($(root, '[data-ep="general.ep.argo.np"] [data-ep-err]').hidden);
  assert.equal($(cell, 'input').value, 'https://jenkins.corp.example/job'); assert.ok(toasts(doc).includes('Fix the marked address. Nothing was saved.'));
});

test('AC-303 FR-210, FR-172: chip env dùng mỗi địa chỉ; PREPROD uses đổi chip ngay và đi qua Save; không có PREPROD thì không có select', async () => {
  const { root } = await mountJig();
  const use = () => [...$$(root, '.st-ep-use')].map((u) => [...u.children].map(txt).join(' '));
  assert.deepEqual(use(), ['NON-PROD address is used by SIT PT UAT PREPROD', 'PROD address is used by PROD']);
  await pick($(root, '[data-k="general.ep.preprod"]'), 'prod');
  assert.deepEqual(use(), ['NON-PROD address is used by SIT PT UAT', 'PROD address is used by PREPROD PROD']);
  assert.equal(txt($(root, '[data-dcount]')), '1 unsaved change');
  const m2 = await mountJig(fx({ du_an_ds: [{ ...fx().du_an_ds[0], envs: ['SIT', 'PT', 'UAT'] }] }));
  assert.ok(!$(m2.root, '[data-k="general.ep.preprod"]'));
});

test('AC-303 FR-210, L2: ô đặt bằng biến môi trường bị khoá, ghi Set by <BIẾN>, Test thử địa chỉ đang dùng', async () => {
  const a = fx().addr;
  const { root, w } = await mountJig(fx({ addr: { ...a, 'general.ep.jenkins.np': { url: 'http://127.0.0.1:9', src: 'env', var: 'JENKINS_NONPROD_URL', fallback: '' } } }), { routes: { 'POST /setup/ep/thu': { ok: true, ms: 5 } } });
  const cell = $(root, '[data-ep="general.ep.jenkins.np"]');
  assert.ok($(cell, 'input').disabled); assert.equal(txt($(cell, '[data-ep-st]')), 'Set by JENKINS_NONPROD_URL'); assert.ok($(cell, '[data-ep-err]').hidden);
  click($(cell, '[data-ep-test]')); await ngat(10);
  assert.deepEqual(posts(w, '/setup/ep/thu').pop().body, { khoa: 'general.ep.jenkins.np', url: '' });
});

test('AC-303 FR-210 (FR-43): Import from file… đọc jig-org.json, chỉ thành nháp, người dùng Save', async () => {
  const { root, doc, w } = await mountJig();
  click($(root, '[data-import]')); await ngat();
  const m = modal(doc);
  assert.equal(txt($(m, '.modal-head h2')), 'Import organization addresses'); assert.ok($(m, '[data-drop]'));
  const file = { text: async () => JSON.stringify({ name: 'AEH TechX', urls: { ARGO_PROD_URL: 'https://argocd.prod.corp.example' }, preprod_uses: 'prod' }) };
  const make = doc.createElement.bind(doc);
  doc.createElement = (t) => { const e = make(t); if (t === 'input') e.click = () => { e.files = [file]; e.onchange(); }; return e; };
  click($(m, '[data-drop]')); await ngat(10); doc.createElement = make;
  assert.ok(toasts(doc).includes('1 address changed. Review, then Save.'));
  assert.equal($(root, '[data-k="general.ep.argo.prod"]').value, 'https://argocd.prod.corp.example'); assert.equal($(root, '[data-k="general.org"]').value, 'AEH TechX');
  assert.equal(txt($(root, '[data-dcount]')), '3 unsaved changes'); assert.equal(posts(w, '/setup/luu').length, 0);
});

// ── AC-304 (FR-211) ──
test('AC-304 FR-211: lưới GitLab, Jenkins, Argo CD, AWS; Jenkins, Argo tách NON-PROD và PROD, trạng thái theo stOf', async () => {
  const { root } = await mountJig(fx(), { hash: '#setup/connections' });
  assert.deepEqual([...$$(root, '[data-conn]')].map((c) => c.dataset.conn), ['gitlab', 'jenkins', 'argo', 'aws']);
  for (const id of ['jenkins', 'argo']) assert.deepEqual([...$$(root, `[data-conn="${id}"] .st-part-tag`)].map(txt), ['NON-PROD', 'PROD']);
  const badge = (u) => txt($(root, `[data-u="${u}"] .st-part-h .badge`));
  assert.equal(badge('jenkins:np'), 'Connected'); assert.equal(badge('jenkins:prod'), 'Not set up'); assert.equal(badge('argo:np'), 'Needs attention'); assert.equal(badge('argo:prod'), 'Not set');
  assert.equal(txt($(root, '[data-u="argo:np"] .callout')), 'Token expired. Sign in again.');
  assert.equal(txt($(root, '[data-u="jenkins:prod"] .st-part-envs')), 'PROD', 'AC-419: địa chỉ PROD luôn dùng cho PROD');
  assert.equal(txt($(root, '[data-u="jenkins:np"] .st-token label')), 'API token'); assert.equal(txt($(root, '[data-u="jenkins:prod"] .st-token label')), 'API token (PROD, kept apart)');
  assert.ok($(root, '[data-u="jenkins:prod"] [data-test]').disabled, 'chưa có token thì Test khoá');
  assert.ok(!$(root, '[data-u="jenkins:prod"] [data-forget]'));
  assert.ok($(root, '[data-conn="argo"]').classList.contains('st-c-err')); assert.ok($(root, '[data-conn="gitlab"]').classList.contains('st-c-ok'));
  assert.ok($(root, '[data-u="argo:np"] .st-token-row [data-argo-sso]'), 'M-ST4, D-68: Sign in to Argo bằng trình duyệt cạnh ô token (trong hàng token)');
  assert.ok(!$(root, '[data-u="argo:np"] .st-part-foot [data-argo-sso]'), 'D-68: chân phần không còn nút Sign in to Argo');
  assert.equal(txt($(root, '[data-conn="aws"] .st-conn-meta')), 'Signed in asSSO · aehSessionSession ends 18:40Profiles4 env profiles');
});

test('AC-304 FR-211, M-ST5: phần PROD hiện chip PROD khi workspace có PROD; PREPROD theo PREPROD uses', async () => {
  const { root } = await mountJig(fx({ ws: { ...fx().ws, dang: CFM }, preprod: 'prod' }), { hash: '#setup/connections' });
  const chips = (u) => [...$$(root, `[data-u="${u}"] .st-part-envs .st-env`)].map(txt);
  assert.deepEqual(chips('jenkins:prod'), ['PREPROD', 'PROD']);
  assert.deepEqual(chips('jenkins:np'), ['SIT', 'UAT']);
});

test('AC-304 FR-211: URL rỗng → No PROD address for Argo CD yet. + Set in General → về General, focus đúng ô', async () => {
  const { root, doc } = await mountJig(fx(), { hash: '#setup/connections' });
  const p = $(root, '[data-u="argo:prod"]');
  assert.equal(txt($(p, '.st-part-empty span')), 'No PROD address for Argo CD yet.'); assert.equal(txt($(p, '[data-goto-ep]')), 'Set in General');
  click($(p, '[data-goto-ep]')); await new Promise((r) => setTimeout(r, 120));
  assert.equal($(root, '.st-nav [aria-selected=true]').dataset.tab, 'general');
  assert.equal(doc.activeElement, $(root, '[data-k="general.ep.argo.prod"]'));
});

// Hộp Profiles… chỉ hiển thị; nút Choose per env mở form của workspace đang dùng (M-ST15)
test('AC-304 FR-211: Profiles… có câu dẫn và Choose per env (cả khi chưa đăng nhập SSO): đóng hộp, mở form của workspace đang dùng, focus ô profile đầu', async () => {
  const base = fx(), m0 = fx({ conn: { ...base.conn, aws: { ...base.conn.aws, ok: false } } });
  const { root, doc, w } = await mountJig(m0, { hash: '#setup/connections' });
  click($(root, '[data-conn="aws"] [data-profiles]')); await ngat();
  let md = modal(doc);
  assert.equal(txt($(md, '[data-env-hint]')), 'Each workspace chooses its own profile per env.');
  const go = $(md, '[data-env-go]'); assert.equal(txt(go), 'Choose per env'); assert.ok(!go.disabled, 'hiện và bấm được khi chưa đăng nhập SSO');
  assert.ok($(md, '[data-acc-ds]').disabled);
  const n0 = w.calls.filter((c) => c.m.startsWith('POST')).length;
  click(go); await new Promise((r) => setTimeout(r, 120));
  md = modal(doc);
  assert.equal($(root, '.st-nav [aria-selected=true]').dataset.tab, 'workspaces');
  assert.equal(txt($(md, '.modal-head h2')), 'Edit workspace'); assert.equal($(md, '[data-nw]').value, 'EduAI', 'đúng workspace đang dùng');
  assert.equal(doc.activeElement, $(md, '[data-aws]'), 'focus ô profile đầu');
  assert.equal(w.calls.filter((c) => c.m.startsWith('POST')).length, n0, 'không gọi cầu, không đổi workspace');
});

test('AC-304 FR-211: List accounts — account đã có profile: checkbox disabled checked có tooltip Profile already added', async () => {
  const { root, doc } = await mountJig(fx(), { hash: '#setup/connections', routes: { 'POST /cai-dat/aws/ds': () => ({ ds: [
    { ten: 'EduAI', id: '111', roles: ['Dev'], da_co: ['eduai-sit'], goi_y: 'eduai-sit' }, { ten: 'Pay', id: '222', roles: ['Dev'], da_co: [], goi_y: 'pay-sit' }] }) } });
  click($(root, '[data-conn="aws"] [data-profiles]')); await ngat();
  const md = modal(doc); click($(md, '[data-acc-ds]')); await ngat(10);
  const c0 = $(md, '[data-a="0"]'), c1 = $(md, '[data-a="1"]');
  assert.ok(c0.disabled && c0.checked); assert.equal($(md, '[data-tip="Profile already added"] [data-a="0"]'), c0); assert.equal(c0.getAttribute('title'), 'Profile already added');
  assert.ok(!c1.disabled); assert.ok(!$(md, '[data-tip] [data-a="1"]')); assert.equal($$(md, '[data-tip="Profile already added"]').length, 1);
  click($(md, '.modal-foot .btn')); await ngat(10);
});

test('AC-304 FR-211: Forget hỏi Forget <name> token?, nút danger, gửi /setup/ket-noi/quen theo đơn vị', async () => {
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/connections', routes: { 'POST /setup/ket-noi/quen': () => ({ ok: true, ...fx() }) } });
  click($(root, '[data-u="jenkins:np"] [data-forget]')); await ngat();
  const m = modal(doc);
  assert.equal(txt($(m, '.modal-head h2')), 'Forget Jenkins NON-PROD token?'); assert.ok(m.querySelector('.modal').classList.contains('danger'));
  assert.equal(txt([...$$(m, '.modal-foot .btn')].pop()), 'Forget token');
  click([...$$(m, '.modal-foot .btn')].pop()); await ngat(10);
  assert.deepEqual(posts(w, '/setup/ket-noi/quen').map((c) => c.body), [{ u: 'jenkins:np' }]);
  assert.ok(toasts(doc).includes('Jenkins NON-PROD token removed'));
});

test('AC-304 FR-211, M-ST16: gõ token thẳng trên thẻ, Test and save gửi đúng đơn vị PROD (không lẫn NON-PROD), không mở hộp; User ID và ≥ 12 ký tự mới mở nút', async () => {
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/connections', routes: { 'POST /setup/ket-noi/token': () => ({ ok: true, m: fx() }) } });
  const part = () => $(root, '[data-u="jenkins:prod"]'), go = () => $(part(), '[data-token-save]');
  assert.ok(!$(root, '[data-token-edit]'), 'không còn nút Add token, Replace'); assert.ok(!$(part(), '[data-t]').disabled && !$(part(), '[data-t]').hasAttribute('readonly'));
  assert.equal(txt(go()), 'Test and save'); assert.ok(go().disabled); assert.equal(go().parentNode.getAttribute('data-tip'), 'Paste a token first');
  await type($(part(), '[data-uid]'), 'lantt'); await type($(part(), '[data-t]'), 'short');
  assert.ok(go().disabled); assert.equal(txt($(part(), '[data-terr]')), 'This does not look like a token. Check for missing characters.');
  await type($(part(), '[data-uid]'), ''); await type($(part(), '[data-t]'), '11a8c0ffee11a8c0ffee4e02'); assert.equal(go().parentNode.getAttribute('data-tip'), 'Enter your Jenkins user ID');
  await type($(part(), '[data-uid]'), 'lantt'); assert.ok(!go().disabled && go().classList.contains('danger')); click(go()); await ngat(10);
  assert.deepEqual(posts(w, '/setup/ket-noi/token').map((c) => c.body), [{ u: 'jenkins:prod', gia_tri: '11a8c0ffee11a8c0ffee4e02', user: 'lantt' }]);
  assert.ok(toasts(doc).includes('Jenkins PROD: connected')); assert.equal($(part(), '[data-t]').value, '', 'lưu được thì ô trống lại');
});

test('M-ST16: Test and save hỏng: báo ngay trên thẻ là chưa lưu, giữ chữ đang gõ để sửa; token không nằm trong HTML; thẻ vẽ lại vì đơn vị khác thì chữ còn', async () => {
  const { root, w } = await mountJig(fx(), { hash: '#setup/connections', routes: { 'POST /setup/ket-noi/token': () => ({ loi: 'Token was rejected (HTTP 401). Create a new one.', m: fx() }), 'POST /setup/ket-noi/thu': () => ({ ok: true, m: fx() }) } });
  const gl = () => $(root, '[data-u="gitlab:"]'), T = 'glpat-sai-0123456789';
  await type($(gl(), '[data-t]'), T);
  click($(root, '[data-u="jenkins:np"] [data-test]')); await ngat(10);
  assert.equal($(gl(), '[data-t]').value, T, 'Test ở thẻ khác không xoá chữ đang gõ');
  click($(gl(), '[data-token-save]')); await ngat(10);
  assert.equal(posts(w, '/setup/ket-noi/token').length, 1);
  assert.equal(txt($(gl(), '[data-terr]')), 'Token was rejected (HTTP 401). Create a new one. The token was not saved.');
  assert.equal($(gl(), '[data-t]').value, T); assert.ok(!$(gl(), '[data-token-save]').disabled); assert.ok(!root.innerHTML.includes(T));
  await type($(gl(), '[data-t]'), T + '1'); assert.equal(txt($(gl(), '[data-terr]')), '', 'sửa thì câu lỗi cũ mất');
});

test('AC-304 FR-211: Test connection gửi đơn vị, badge Testing… rồi theo kết quả; lỗi của cầu (sai_cum) thành toast', async () => {
  let release;
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/connections', routes: { 'POST /setup/ket-noi/thu': () => new Promise((r) => { release = r; }) } });
  click($(root, '[data-u="jenkins:np"] [data-test]')); await ngat();
  assert.equal(txt($(root, '[data-u="jenkins:np"] .st-part-h .badge')), 'Testing…');
  release({ loi: 'Jig stopped before sending the PROD token: the Jenkins tool pointed at https://x, not the Jenkins PROD address in Setup.', m: fx() }); await ngat(10);
  assert.deepEqual(posts(w, '/setup/ket-noi/thu').map((c) => c.body), [{ u: 'jenkins:np' }]);
  assert.ok(toasts(doc).some((t) => t.startsWith('Jenkins NON-PROD: Jig stopped before sending the PROD token')));
});

// ── AC-305 (FR-212) ──
test('AC-305 FR-212, M-ST12: Security: câu mã từ confirm.CODE_PLACES; Remember the code for có Ask every time, đi qua Save', async () => {
  const sent = [];
  const { root } = await mountJig(fx(), { hash: '#setup/security', routes: { 'POST /setup/luu': (b) => { sent.push(b); return { ok: true, ...fx({ code: { ...fx().code, remember: '0' } }) }; } } });
  assert.equal(txt($(root, '.st-card-head p')), 'You type this code in Jenkins (Replay, Retrigger Helm, Rebuild, Trigger builds), Waiting (Approve, Reject) and API write requests outside PREPROD. Jig stores only a hash.');
  assert.equal(txt($(root, '.st-code b')), 'Code is set'); assert.equal(txt($(root, '.st-code .faint')), 'Last changed 12 d ago · remembered for 15 min after you type it');
  assert.deepEqual([...$$(root, '[data-k="security.remember"] option')].map(txt), ['Ask every time', '5 min', '15 min', '1 hour']);
  assert.deepEqual([...$$(root, '[data-k="security.idleMin"] option')].map(txt), ['5 min', '15 min', '30 min']);
  await pick($(root, '[data-k="security.remember"]'), '0');
  click($(root, '[data-save]')); await ngat(10);
  assert.deepEqual(sent, [{ tab: 'security', gia_tri: { 'security.remember': '0' } }]);
  assert.equal(txt($(root, '.st-code .faint')), 'Last changed 12 d ago · asked every time');
});

test('AC-305 AC-184 FR-212 (L2, Q-M4 FR-88): mã đang nhớ: ui/chung.js veMaNho điền «Code confirmed until» và nút Forget code (ẩn khi không nhớ)', async () => {
  const { root, w } = await mountJig(fx(), { hash: '#setup/security' });
  const q = $(root, '#ma-nho-quen'), cd = $(root, '#ma-nho-cd');
  assert.ok(q && q.hidden && cd && !txt(cd), 'không nhớ mã: không có chữ, nút ẩn');
  let n = 0; w.veMaNho = () => { n++; root.querySelector('#ma-nho-cd').textContent = 'Code confirmed until 21:40.'; root.querySelector('#ma-nho-quen').hidden = false; };
  await tabTo(root, 'general'); await tabTo(root, 'security');
  assert.equal(n, 1); assert.equal(txt($(root, '#ma-nho-cd')), 'Code confirmed until 21:40.'); assert.ok(!$(root, '#ma-nho-quen').hidden);
  assert.equal(txt($(root, '#ma-nho-quen')), 'Forget code');
  delete w.veMaNho;
});

test('M-K3 (FR-169): nút bị khoá có lý do bằng chữ: Test và mở link của ô rỗng hay sai dạng, Test connection khi chưa có token, Remove Project có sẵn', async () => {
  const m = fx();
  m.du_an_ds = m.du_an_ds.map((x) => ({ ...x, co_san: true }));
  const { root } = await mountJig(m, { hash: '#setup/general' });
  const cell = (k) => $(root, `[data-ep="general.ep.${k}"]`);
  assert.ok($(cell('argo.prod'), '[data-ep-test]').disabled);
  assert.equal($(cell('argo.prod'), '[data-ep-test]').parentNode.getAttribute('data-tip'), 'Type an address first', 'D-68: lý do ở span bọc nút khoá');
  assert.ok(!$(cell('argo.prod'), '[data-ep-test]').hasAttribute('data-tip'), 'D-68: nút không mang data-tip (icon gọi theo nút như prototype)');
  assert.ok($(cell('argo.prod'), '[data-ep-open]').disabled); assert.equal($(cell('argo.prod'), '[data-ep-open]').getAttribute('data-tip'), 'Open in browser');
  assert.ok(!$(cell('jenkins.np'), '[data-ep-test]').parentNode.hasAttribute('data-tip'));
  assert.equal($(cell('jenkins.np'), '[data-ep-open]').getAttribute('data-tip'), 'Open in browser');
  await type($(cell('jenkins.np'), 'input'), 'https://jenkins');
  assert.equal($(cell('jenkins.np'), '[data-ep-test]').parentNode.getAttribute('data-tip'), 'Add a host name, like https://jenkins.example.com');
  await tabTo(root, 'connections');
  const t = $(root, '[data-u="jenkins:prod"] [data-test]');
  assert.ok(t.disabled); assert.equal(t.parentNode.getAttribute('data-tip'), 'Add a token first'); assert.ok(!t.hasAttribute('data-tip'));
});

test('AC-304 FR-211, FR-199 (D-18, D-43): Argo PROD bền trong Keychain: dán token, Test, Forget như NON-PROD; Sign in to Argo của phần PROD gọi cầu, chờ, huỷ, báo lỗi', async () => {
  const m = fx({ ws: { ...fx().ws, dang: CFM } });
  m.addr['general.ep.argo.prod'] = { url: 'https://argocd.prod.corp.example', src: 'nguoi-dung', var: '', fallback: '' };
  m.conn.argo.prod = { url: 'https://argocd.prod.corp.example', kept: true, token: false, ok: null, err: '', who: '', exp: '', last: null, dang: false, bao: '' };
  const { root, w } = await mountJig(m, { hash: '#setup/connections', routes: { 'POST /setup/argo-prod/dang-nhap': () => { m.conn.argo.prod = { ...m.conn.argo.prod, dang: true }; return { ok: true }; }, 'POST /setup/argo-prod/huy': () => { m.conn.argo.prod = { ...m.conn.argo.prod, dang: false, bao: '' }; return { ok: true }; } } });
  const part = () => $(root, '[data-u="argo:prod"]');
  assert.ok(!$(part(), '[data-t]').disabled, 'Keychain: dán token được, không đẩy sang phiên PROD');
  assert.ok(!$(part(), '[data-argo-prod]'), 'không còn nút đưa sang Security');
  assert.equal(txt($(part(), '.st-token label')), 'argocd.token (PROD, kept apart)');
  const sso = $(part(), '.st-token-row [data-argo-sso-prod]'); assert.equal(txt(sso), 'Sign in to Argo'); // D-68: cùng chỗ với NON-PROD
  click(sso); await ngat(12);
  assert.equal(posts(w, '/setup/argo-prod/dang-nhap').length, 1);
  assert.equal(txt($(part(), '[data-argo-sso-prod]')), 'Cancel sign-in'); assert.match(txt($(part(), '.st-part-foot')), /Sign in on the tab just opened in your browser\./);
  click($(part(), '[data-argo-sso-prod]')); await ngat(12);
  assert.equal(posts(w, '/setup/argo-prod/huy').length, 1); assert.equal(txt($(part(), '[data-argo-sso-prod]')), 'Sign in to Argo');
  m.conn.argo.prod = { ...m.conn.argo.prod, bao: 'Port 8085 is in use, cannot receive the sign-in result.' };
  const r2 = (await mountJig(m, { hash: '#setup/connections' })).root;
  assert.match(txt($(r2, '[data-u="argo:prod"] [data-argo-bao]')), /Port 8085 is in use/);
  m.conn.argo.prod = { ...m.conn.argo.prod, bao: '', token: true, ok: true, who: 'lan', exp: 'in 11 h' };
  const r3 = (await mountJig(m, { hash: '#setup/connections' })).root;
  const p3 = $(r3, '[data-u="argo:prod"]');
  assert.equal($(p3, '[data-t]').getAttribute('placeholder'), 'Saved. Paste a new one to replace it'); assert.ok($(p3, '[data-forget]')); assert.ok(!$(p3, '[data-test]').disabled);
  assert.ok($(p3, '[data-argo-sso-prod]').classList.contains('ghost'), 'đã nối: nút phụ như NON-PROD');
});

test('FR-210 (D-19, D-42): thêm Project từ link GitLab giữ Find AWS profiles… và Count keys của 1.22 (/du-an/sm): profile có secret của env, đếm tên key theo repo', async () => {
  const tim = { goi_y: 'payments', hang: [{ repo: 'pay-api', jenkins: 'job/pay-api', envs: ['SIT', 'UAT'], bang_chung: 'link', argo: [] }, { repo: 'pay-web', jenkins: 'job/pay-web', envs: ['SIT'], bang_chung: 'ten', argo: [] }] };
  const sm = [];
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/workspaces', routes: { 'POST /du-an/tim': tim, 'POST /du-an/sm': (b) => { sm.push(b); return b.profile ? { so: { 'pay-api': 4, 'pay-web': 1 }, account: '111122223333', khac: 2 } : { profile: ['pay-sit', 'eduai-sit'] }; } } });
  click($(root, '[data-ws-add]')); await ngat(); const md = modal(doc);
  await type($(md, '#st-gl'), 'https://gitlab.corp.example/pay/payments'); click($(md, '[data-proj-find]')); await ngat(12);
  const res = $(md, '[data-proj-res]');
  assert.deepEqual([...$$(res, '#st-np-env option')].map((o) => [o.getAttribute('value'), txt(o)]), [['sit', 'SIT'], ['uat', 'UAT']]);
  const fa = $(res, '[data-find-aws]'); assert.equal(txt(fa), 'Find AWS profiles…'); assert.ok(fa.classList.contains('ghost') && fa.classList.contains('sm'));
  assert.ok($(res, '[data-aws-prof]').hidden && $(res, '[data-count-keys]').hidden);
  click(fa); await ngat(12);
  assert.deepEqual(sm[0], { env: 'sit', tag: 'payments' });
  assert.deepEqual([...$$(res, '[data-aws-prof] option')].map(txt), ['pay-sit', 'eduai-sit']); assert.ok(!$(res, '[data-count-keys]').hidden);
  assert.equal(txt($(res, '[data-aws-msg]')), 'Confirm the profile, then count keys. Only key names are read.');
  click($(res, '[data-count-keys]')); await ngat(12);
  assert.deepEqual(sm[1], { env: 'sit', tag: 'payments', profile: 'pay-sit' });
  assert.deepEqual([...$$(res, '[data-keys]')].map(txt), ['· 4 keys', '· 1 key']);
  assert.equal(txt($(res, '[data-aws-msg]')), 'Account 111122223333. 2 more keys carry this project tag but match no repo.');
  const tag = $(res, '#st-np-tag'); tag.value = 'pay'; fire(tag, 'input'); await ngat();
  assert.ok($(res, '[data-aws-prof]').hidden, 'đổi tag thì phải tìm lại'); assert.deepEqual([...$$(res, '[data-keys]')].map(txt), ['', '']);
  w.routes['POST /du-an/sm'] = { loi: 'No signed-in AWS profile has secrets for this environment. Sign in to AWS below.' };
  click(fa); await ngat(12);
  assert.equal(txt($(res, '[data-aws-msg]')), 'No signed-in AWS profile has secrets for this environment. Sign in to AWS below.');
});

test('AC-212 (FR-141, D-74, D-19): Find hiện mức Code check từng repo (badge, tip lý do) và dòng tóm tắt như 1.22', async () => {
  const kn = (muc, extra = {}) => ({ muc, ly_do: 'lý do ' + muc, ...extra });
  const tim = { goi_y: 'eduai', kha_nang: { doi_chieu_goi_y: true }, hang: [
    { repo: 'ai-store', jenkins: 'job/a', envs: ['SIT'], bang_chung: 'link', argo: [], kha_nang: kn('co_the') },
    { repo: 'workshop-web', jenkins: 'job/w', envs: ['SIT'], bang_chung: 'link', argo: [], kha_nang: kn('mot_phan') },
    { repo: 'eaw-payment', jenkins: 'job/e', envs: ['SIT'], bang_chung: 'link', argo: [], kha_nang: kn('chua_danh_gia', { trong: true }) },
    { repo: 'py-svc', jenkins: 'job/p', envs: ['SIT'], bang_chung: 'link', argo: [], kha_nang: kn('chua_ho_tro') },
    { repo: 'old-svc', jenkins: 'job/o', envs: ['SIT'], bang_chung: 'link', argo: [] }] };
  const { root, doc } = await mountJig(fx(), { hash: '#setup/workspaces', routes: { 'POST /du-an/tim': tim } });
  click($(root, '[data-ws-add]')); await ngat(); const md = modal(doc);
  await type($(md, '#st-gl'), 'https://gitlab.corp.example/edu/eduai'); click($(md, '[data-proj-find]')); await ngat(12);
  const res = $(md, '[data-proj-res]');
  const b = [...$$(res, '.st-found-repos .row [data-kn-muc]')];
  assert.deepEqual(b.map(txt), ['can compare', 'partial', 'empty repo', 'not supported', 'not checked']);
  assert.deepEqual(b.map((x) => x.className), ['badge ok', 'badge warn', 'badge', 'badge', 'badge']);
  assert.equal(b[0].getAttribute('title'), 'lý do co_the'); assert.equal(b[4].getAttribute('title'), null);
  assert.equal(txt($(res, '[data-kn]')), 'Code check: 1 can compare, 1 partial, 1 empty repo, 2 not compared. Compare with code turns on for a new project when you save.');
  tim.kha_nang = {}; tim.hang = tim.hang.slice(3);
  click($(md, '[data-proj-find]')); await ngat(12);
  assert.equal(txt($(md, '[data-proj-res] [data-kn]')), 'Code check: 0 can compare, 0 partial, 2 not compared. No repo Jig can compare yet.');
});

test('AC-127 (FR-211, M-ST4): Sign in to Argo luôn có phản hồi: có app thì nhắn app «mo», câu chờ hiện ngay; Cancel nhắn «huy» và báo cầu; không có app thì cầu mở trình duyệt; lỗi app báo lên trang', async () => {
  const m = fx(); m.conn.argo.np = { ...m.conn.argo.np, token: false, ok: null, err: '' };
  const { w, doc, root } = await mountJig(m, { hash: '#setup/connections', routes: { 'POST /argo/app': { ok: true }, 'POST /setup/argo/dang-nhap': { ok: true }, 'POST /setup/argo/huy': { ok: true } } });
  const tin = []; w.webkit = { messageHandlers: { argoDangNhap: { postMessage: (x) => tin.push(x) } } };
  const part = () => $(root, '[data-u="argo:np"]');
  assert.equal(txt($(part(), '[data-argo-sso]')), 'Sign in to Argo');
  click($(part(), '[data-argo-sso]')); await ngat(10);
  assert.deepEqual(tin, ['mo'], 'có app: nhắn app mở tab Chrome');
  assert.match(txt(part()), /Sign in on the Chrome tab Jig opened\./, 'câu chờ hiện ngay, trước khi app báo cầu');
  m.conn.argo.np = { ...m.conn.argo.np, dang: true, kieu: 'app', cach: 'chrome' }; // app đã báo cầu: đang chờ
  const r2 = (await mountJig(m, { hash: '#setup/connections', routes: { 'POST /argo/app': { ok: true }, 'POST /setup/argo/dang-nhap': { ok: true } } })).root;
  const part2 = () => $(r2, '[data-u="argo:np"]');
  assert.equal(txt($(part2(), '[data-argo-sso]')), 'Cancel sign-in');
  assert.match(txt(part2()), /Sign in on the Chrome tab Jig opened\./);
  click($(part2(), '[data-argo-sso]')); await ngat(10);
  assert.deepEqual(tin, ['mo', 'huy']); assert.deepEqual(posts(w, '/argo/app').at(-1).body, { trang: 'huy' }, 'Cancel nhắn app huỷ và báo cầu');
  w.jigArgoBao('Jig could not read the Argo address.'); await ngat();
  assert.ok(toasts(doc).includes('Jig could not read the Argo address.'), 'lỗi của app hiện trên trang');
  w.webkit = undefined; m.conn.argo.np = { ...m.conn.argo.np, dang: false, kieu: '', cach: '' };
  const r3 = (await mountJig(m, { hash: '#setup/connections', routes: { 'POST /setup/argo/dang-nhap': { ok: true } } })).root;
  click($($(r3, '[data-u="argo:np"]'), '[data-argo-sso]')); await ngat(10);
  assert.equal(posts(w, '/setup/argo/dang-nhap').length, 1, 'không có app: cầu mở trình duyệt');
});

test('AC-304 FR-211 (L2, Q-M4), M-ST16: ô token trên thẻ giữ link của 1.22 (tạo token GitLab, API token và User ID của đúng cụm Jenkins)', async () => {
  const m = fx({ lien_ket: { gitlab: 'https://gitlab.corp.example/-/user_settings/personal_access_tokens?name=Jig&scopes=api' } });
  const { root } = await mountJig(m, { hash: '#setup/connections' }), p = $(root, '[data-u="jenkins:prod"]');
  assert.deepEqual([...$$(p, '.st-uid label, .st-token label')].map(txt), ['User ID', 'API token (PROD, kept apart)']);
  assert.deepEqual([...$$(p, '.st-uid label a, .st-token label a')].map((a) => a.getAttribute('href')), ['https://jenkins.prod.corp.example/me/api/json?pretty=true', 'https://jenkins.prod.corp.example/me/configure']);
  const small = $(root, '[data-u="gitlab:"] .st-token small');
  assert.equal(txt(small), 'Needs api scope. Create one in GitLab → Preferences → Access tokens.'); assert.equal($(small, 'a').getAttribute('href'), m.lien_ket.gitlab);
});

test('AC-305 AC-263 FR-212, FR-170: Appearance áp ngay (không qua Save): Motion Calm, cỡ chữ 4 mức (M-ST13), rail; Reset chỉ Terminal (M-ST6)', async () => {
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/appearance' });
  const gd = () => JSON.parse(w.kho['jig-giao-dien'] || '{}');
  assert.ok($(root, 'input[name=size]').disabled, 'ngoài app Mac: cỡ chữ khoá kèm lý do');
  assert.equal($(root, '.st-seg[title]').getAttribute('title'), 'Works in the Jig app');
  const posted = []; w.webkit = { messageHandlers: { giaoDien: { postMessage: (x) => posted.push(x) } } };
  await (await mountJig(fx(), { hash: '#setup/appearance' }));
  const r2 = doc.querySelector('#view');
  assert.deepEqual([...$$(r2, 'input[name=size]')].map((x) => x.value), ['sm', 'md', 'lg', 'xl']);
  assert.deepEqual([...$$(r2, 'input[name=size]')].map((x) => txt(x.parentNode)), ['Small', 'Default', 'Large', 'Extra large']);
  const set = async (n, v) => { const i = [...$$(r2, `input[name=${n}]`)].find((x) => x.value === v); i.checked = true; i.onchange(); await ngat(); };
  await set('motion', 'calm'); assert.equal(gd().motion, 'calm'); assert.ok(doc.body.classList.contains('st-calm'));
  await set('size', 'lg'); assert.equal(gd().co, 110); assert.deepEqual(posted.pop(), { theme: 'auto', co: 110 });
  assert.equal($$(r2, 'input[name=railIcon]').length, 0, 'rail luôn chỉ biểu tượng: không còn lựa chọn Rail labels');
  await set('railSide', 'right'); assert.equal(gd().rail_ben, 'phai');
  await set('sideSide', 'right'); assert.equal(gd().ben, 'phai');
  assert.equal(w.calls.filter((c) => c.m === 'POST /setup/luu').length, 0);
  const f = $(r2, '[data-look="termFont"]'); f.value = 'Fira Code'; f.onchange(); await ngat();
  const s = $(doc.querySelector('#view'), '[data-look="termSize"]');
  assert.deepEqual([...$$(s, 'option')].map((o) => o.getAttribute('value')), ['11', '12', '13', '14', '16'], 'D-13: tập cỡ chữ terminal của prototype');
  s.value = '16'; s.onchange(); await ngat();
  assert.equal(gd().font, 'Fira Code'); assert.equal(gd().tco, 16);
  click($(doc.querySelector('#view'), '[data-look-reset]')); await ngat();
  assert.equal(gd().font, 'Menlo'); assert.equal(gd().tco, 13);
  assert.equal(gd().motion, 'calm'); assert.equal(gd().co, 110);
  assert.ok(toasts(doc).includes('Appearance reset'), 'D-13: câu toast của prototype');
  delete w.webkit; w.kho['jig-giao-dien'] = '{}'; doc.body.classList.remove('st-calm');
});

test('AC-305 FR-212, D-13: cỡ terminal đang dùng ngoài tập của prototype (1.22 cho 11–20) vẫn hiện và được chọn, không đổi ngầm', async () => {
  const { w } = await mountJig(fx(), { hash: '#setup/appearance' });
  w.kho['jig-giao-dien'] = JSON.stringify({ tco: 18 });
  const r = (await mountJig(fx(), { hash: '#setup/appearance' })).root;
  const s = $(r, '[data-look="termSize"]');
  assert.deepEqual([...$$(s, 'option')].map((o) => o.getAttribute('value')), ['11', '12', '13', '14', '16', '18']);
  assert.equal([...$$(s, 'option')].find((o) => o.hasAttribute('selected')).getAttribute('value'), '18');
  w.kho['jig-giao-dien'] = '{}';
});

test('AC-305 FR-167 (D-41), F-ST1 (D-F6), D-L7: lõi có JIG.setTheme và ui/theme/ có tệp thì Frost chọn được ở ô chọn, áp ngay cho mọi khung và nhớ; sửa tại chỗ, không vẽ lại pane, focus ở lại ô chọn', async () => {
  const m = fx({ themes: [{ id: 'midnight', name: 'Midnight', sub: 'Pure black, indigo glow' }, { id: 'frost', name: 'Frost', sub: 'Obsidian winter, snowfall' }] });
  const { doc, w, JIG } = await mountJig(m, { hash: '#setup/appearance' });
  const set = []; JIG.setTheme = (id) => { set.push(id); return true; };
  const r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  const s = $(r, 'select.select[data-theme-select]');
  assert.equal(txt($(r, `label[for="${s.id}"]`)), 'Active theme', 'ô chọn có label');
  assert.deepEqual(dsTheme(r), [['midnight', 'Midnight', false], ['frost', 'Frost', false]], 'có tệp và lõi áp được: chọn được');
  assert.equal(s.value, 'midnight'); assert.deepEqual(xemTruoc(r), ['midnight', '']);
  const pane = $(r, '.st-pane'); s.focus();
  await chonTheme(r, 'frost');
  assert.deepEqual(set, ['frost']); assert.equal(JSON.parse(w.kho['jig-giao-dien']).ten_theme, 'frost');
  assert.ok(toasts(doc).includes('Theme applied')); assert.equal(posts(w, '/setup/luu').length, 0, 'không qua Save');
  assert.equal($(r, '.st-pane'), pane, 'không vẽ lại pane (stIn, stagger không chạy lại khi đổi theme)');
  assert.equal($(r, '[data-theme-select]'), s, 'ô chọn không bị dựng lại'); assert.equal(doc.activeElement, s, 'focus ở lại ô chọn');
  assert.equal(s.value, 'frost'); assert.equal(txt($(r, '[data-theme-sub]')), 'Obsidian winter, snowfall'); assert.equal(xemTruoc(r)[0], 'frost');
  await chonTheme(r, 'midnight');
  assert.deepEqual(set, ['frost', 'midnight']); assert.equal(txt($(r, '[data-theme-sub]')), 'Pure black, indigo glow'); assert.equal(xemTruoc(r)[0], 'midnight');
  JIG.setTheme = undefined; w.kho['jig-giao-dien'] = '{}';
});

test('AC-305 FR-212, F-ST5 (D-F6, M-ST19), D-L7: luôn có Midnight «Pure black, indigo glow» và Frost; thiếu frost.css hay lõi chưa có JIG.setTheme thì Frost là option khoá «(Coming soon)», không đổi gì', async () => {
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/appearance' });
  assert.deepEqual(dsTheme(root), [['midnight', 'Midnight', false], ['frost', 'Frost (Coming soon)', true]]);
  assert.equal(txt($(root, '[data-theme-sub]')), 'Pure black, indigo glow', 'cầu cũ không có sub: câu dự phòng của trang');
  assert.ok(!/navy/i.test(txt(root)), 'Midnight không còn «navy» (M-K12)');
  // trình duyệt không cho chọn option khoá; giá trị lạ lọt vào thì ô trả về theme đang dùng, không ghi
  const applied = () => toasts(doc).filter((x) => x === 'Theme applied').length, n0 = applied();
  await chonTheme(root, 'frost');
  assert.equal(JSON.parse(w.kho['jig-giao-dien'] || '{}').ten_theme, undefined, 'Coming soon không ghi gì');
  assert.equal($(root, '[data-theme-select]').value, 'midnight'); assert.equal(applied(), n0);
  // FR-167, D-41: theme khác có trong ui/theme/ cũng được liệt kê sau; lõi chưa có JIG.setTheme thì chưa áp được: Coming soon, không báo «Theme applied»
  const m2 = await mountJig(fx({ themes: [{ id: 'midnight', name: 'Midnight' }, { id: 'frost', name: 'Frost' }, { id: 'ocean', name: 'Ocean' }] }), { hash: '#setup/appearance' });
  assert.deepEqual(dsTheme(m2.root), [['midnight', 'Midnight', false], ['frost', 'Frost (Coming soon)', true], ['ocean', 'Ocean (Coming soon)', true]], 'có tệp vẫn chưa áp được');
  await chonTheme(m2.root, 'ocean');
  assert.equal(applied(), n0, 'không báo Theme applied khi không áp được'); assert.equal($(m2.root, '[data-theme-select]').value, 'midnight');
  // theme lạ áp được: câu mô tả là đường tệp, không có khối tuỳ chọn, bố cục như theme khác
  m2.JIG.setTheme = () => true;
  const m3 = await mountJig(fx({ themes: [{ id: 'midnight' }, { id: 'frost' }, { id: 'ocean', name: 'Ocean' }] }), { hash: '#setup/appearance' });
  await chonTheme(m3.root, 'ocean');
  assert.equal(txt($(m3.root, '[data-theme-sub]')), 'ui/theme/ocean.css'); assert.deepEqual(hangTheme(m3.root), []); assert.deepEqual(xemTruoc(m3.root), ['ocean', '']);
  m2.JIG.setTheme = undefined; w.kho['jig-giao-dien'] = '{}';
});

test('F-ST3 (D-F2): công tắc Snowfall ghi snow (bool) vào jig-giao-dien qua lookSet, giữ khoá khác, không gửi app; hàng chỉ có khi đang dùng Frost (D-L7), giá trị giữ khi đổi qua lại', async () => {
  const m = fx({ themes: [{ id: 'midnight', name: 'Midnight' }, { id: 'frost', name: 'Frost' }] });
  const { doc, w, JIG } = await mountJig(m, { hash: '#setup/appearance' });
  JIG.setTheme = (id) => { const g = JSON.parse(w.kho['jig-giao-dien'] || '{}'); g.ten_theme = id; w.kho['jig-giao-dien'] = JSON.stringify(g); return true; };
  w.kho['jig-giao-dien'] = JSON.stringify({ co: 110, motion: 'full' });
  const posted = []; w.webkit = { messageHandlers: { giaoDien: { postMessage: (x) => posted.push(x) } } };
  const r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  const gd = () => JSON.parse(w.kho['jig-giao-dien'] || '{}'), sw = () => $(r, '[data-snow]');
  assert.equal(sw(), null, 'Midnight: không có hàng Snowfall'); assert.ok($(r, '[data-theme-opts]').hidden, 'Midnight: ẩn cả khối tuỳ chọn');
  await chonTheme(r, 'frost');
  assert.equal(txt($(r, '[data-snow-row] b')), 'Snowfall'); assert.ok(sw().checked, 'mặc định bật');
  assert.equal(sw().disabled, false, 'Frost: dùng được ngay'); assert.equal($(r, '[data-snow-row] [data-tip]'), null);
  const n0 = posted.length;
  sw().checked = false; sw().onchange(); await ngat();
  assert.equal(gd().snow, false); assert.equal(gd().co, 110); assert.equal(gd().ten_theme, 'frost'); assert.ok(toasts(doc).includes('Snowfall off'));
  sw().checked = true; sw().onchange(); await ngat();
  assert.equal(gd().snow, true); assert.ok(toasts(doc).includes('Snowfall on'));
  assert.equal(posted.length, n0, 'snow không gửi app (app chỉ nhận theme, co)');
  assert.equal(w.calls.filter((c) => c.m === 'POST /setup/luu').length, 0, 'không qua Save');
  sw().checked = false; sw().onchange(); await ngat();
  assert.deepEqual(xemTruoc(r), ['frost', 'snow dong'], 'xem trước đổi theo công tắc');
  await chonTheme(r, 'midnight');
  assert.equal(sw(), null, 'về Midnight: hàng biến mất'); assert.equal(gd().snow, false, 'giá trị đã chọn còn trong kho');
  await chonTheme(r, 'frost'); assert.equal(sw().checked, false, 'quay lại Frost: giữ giá trị đã chọn');
  // mở lại ở Frost với snow=false: công tắc tắt
  w.kho['jig-giao-dien'] = JSON.stringify({ ten_theme: 'frost', snow: false });
  const r2 = (await mountJig(m, { hash: '#setup/appearance' })).root;
  assert.equal($(r2, '[data-snow]').checked, false); assert.equal($(r2, '[data-snow]').disabled, false);
  JIG.setTheme = undefined; delete w.webkit; w.kho['jig-giao-dien'] = '{}';
});

// ── AC-655 (PRD theme Storm 2026-12-15, D-S2, C-ST2, M-ST20) ──
test('AC-655 D-S2, D-L7: Storm đứng sau Frost, Lunar New Year sau Storm (cầu cũ: tên và câu dự phòng của trang); thiếu tệp thì không liệt kê; theme lạ xếp cuối', async () => {
  // cầu có tệp nhưng không gửi name/sub (cầu cũ): THEME_CARD phải không làm theme biến mất (bẫy bộ lọc !(id in THEME_CARD) khi quên mảng ids)
  const m = fx({ themes: [{ id: 'midnight' }, { id: 'frost' }, { id: 'lunar' }, { id: 'storm' }] });
  const { w, JIG } = await mountJig(m, { hash: '#setup/appearance' });
  w.kho['jig-giao-dien'] = JSON.stringify({ co: 110, snow: false });
  const set = []; JIG.setTheme = (id) => { set.push(id); const g = JSON.parse(w.kho['jig-giao-dien'] || '{}'); g.ten_theme = id; w.kho['jig-giao-dien'] = JSON.stringify(g); return true; };
  const r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  assert.deepEqual(dsTheme(r), [['midnight', 'Midnight', false], ['frost', 'Frost', false], ['storm', 'Storm', false], ['lunar', 'Lunar New Year', false]], 'thứ tự cố định, mỗi theme một lần');
  const pane = $(r, '.st-pane'), cau = {};
  for (const id of ['midnight', 'frost', 'storm', 'lunar']) {
    await chonTheme(r, id); cau[id] = txt($(r, '[data-theme-sub]'));
    assert.ok($(r, `.st-th-prev.st-th-${id}`), `lớp trang trí .st-th-${id} của setup.css`);
  }
  assert.deepEqual(cau, { midnight: 'Pure black, indigo glow', frost: 'Obsidian winter, snowfall', storm: 'Obsidian rain, distant lightning', lunar: 'Obsidian Tết, peach blossom and fireworks' });
  assert.deepEqual(set, ['midnight', 'frost', 'storm', 'lunar']); assert.equal($(r, '.st-pane'), pane, 'không vẽ lại pane');
  await chonTheme(r, 'storm');
  const gd = JSON.parse(w.kho['jig-giao-dien']);
  assert.equal(gd.ten_theme, 'storm'); assert.equal(gd.co, 110); assert.equal(gd.snow, false, 'lookSet giữ khoá khác');
  // mở lại: Storm vẫn là theme đang dùng
  const r2 = (await mountJig(m, { hash: '#setup/appearance' })).root;
  assert.equal($(r2, '[data-theme-select]').value, 'storm');
  // thiếu storm.css, lunar.css (cầu không liệt kê): không có trong ô chọn, cũng không Coming soon (phái sinh của frost; hai theme của F-ST5 giữ nguyên)
  w.kho['jig-giao-dien'] = '{}';
  const m3 = await mountJig(fx({ themes: [{ id: 'midnight' }, { id: 'frost' }] }), { hash: '#setup/appearance' });
  assert.deepEqual(dsTheme(m3.root).map((x) => x[0]), ['midnight', 'frost']);
  // ten_theme còn trong kho mà tệp đã mất: Midnight đang dùng, không có theme đó
  for (const id of ['storm', 'lunar']) {
    w.kho['jig-giao-dien'] = JSON.stringify({ ten_theme: id });
    const m4 = await mountJig(fx({ themes: [{ id: 'midnight' }, { id: 'frost' }] }), { hash: '#setup/appearance' });
    assert.equal($(m4.root, '[data-theme-select]').value, 'midnight', id); assert.deepEqual(hangTheme(m4.root), []);
  }
  // theme lạ xếp sau lunar
  const m5 = await mountJig(fx({ themes: [{ id: 'midnight' }, { id: 'aqua' }, { id: 'frost' }, { id: 'lunar' }, { id: 'storm' }] }), { hash: '#setup/appearance' });
  assert.deepEqual(dsTheme(m5.root).map((x) => x[0]), ['midnight', 'frost', 'storm', 'lunar', 'aqua']);
  JIG.setTheme = undefined; w.kho['jig-giao-dien'] = '{}';
});

test('AC-655 C-ST2: preview thẻ Storm gộp biến của gốc JIG_THEME.goc(storm)=frost rồi của storm (--st-rain), không lấy màu theme đang áp', async () => {
  const m = fx({ themes: [{ id: 'midnight' }, { id: 'frost' }, { id: 'storm' }] });
  const { w } = await mountJig(m, { hash: '#setup/appearance' });
  const rule = (sel, vars) => { const k = Object.keys(vars); return { selectorText: sel, style: Object.assign([...k], { getPropertyValue: (p) => vars[p] }) }; };
  w.document.styleSheets = [{ cssRules: [
    rule('html[data-theme="midnight"]', { '--bg': '#000000', '--surface': '#0B0B12' }),
    { cssRules: [rule('html[data-theme="frost"]', { '--bg': '#05060A', '--surface': '#10131C', '--fr-rim': 'linear-gradient(#fff,#fff0)' })] },
    rule('html[data-theme="frost"][data-troi="storm"], html[data-theme="storm"]', { '--st-rain': '#C7D2FE40', '--surface': '#121620' }),
  ] }];
  w.JIG_THEME = { goc: (id) => (id === 'storm' ? 'frost' : id) };
  w.kho['jig-giao-dien'] = '{}'; // đang ở Midnight
  const JIG = w.JIG; JIG.setTheme = () => true;
  try {
    const r = (await mountJig(m, { hash: '#setup/appearance' })).root;
    const st = () => $(r, '.st-th-prev').style;
    assert.equal(st()['--bg'], '#000000');
    await chonTheme(r, 'storm');
    assert.equal(st()['--bg'], '#05060A', 'nền của gốc frost, không phải #000000 của Midnight vừa rời');
    assert.equal(st()['--fr-rim'], 'linear-gradient(#fff,#fff0)', 'rim Frost cho vân thẻ');
    assert.equal(st()['--st-rain'], '#C7D2FE40', 'vạch mưa từ storm.css');
    assert.equal(st()['--surface'], '#121620', 'biến của id ghi đè biến của gốc');
    await chonTheme(r, 'frost');
    assert.equal(st()['--st-rain'], undefined, 'Frost không nhận token storm, kể cả khi vừa rời Storm'); assert.equal(st()['--surface'], '#10131C');
    await chonTheme(r, 'midnight');
    assert.equal(st()['--bg'], '#000000'); assert.equal(st()['--fr-rim'], undefined, 'Midnight không giữ rim của Frost');
    // không có JIG_THEME (khung cũ): chỉ biến của chính id, không văng
    delete w.JIG_THEME; w.kho['jig-giao-dien'] = JSON.stringify({ ten_theme: 'storm' });
    const r2 = (await mountJig(m, { hash: '#setup/appearance' })).root;
    assert.equal($(r2, '.st-th-prev').style['--st-rain'], '#C7D2FE40');
  } finally { delete w.JIG_THEME; delete w.document.styleSheets; JIG.setTheme = undefined; w.kho['jig-giao-dien'] = '{}'; }
});

// ── AC-306 (FR-213) ──
test('AC-306 AC-170 FR-213: Tools on this Mac đủ 10 công cụ theo thứ tự, phiên bản, Found / Missing / Not needed, Install có lệnh để copy, Scan again dò lại', async () => {
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/tools', routes: { 'POST /setup/cong-cu/quet': () => fx().tools } });
  const rows = [...$$(root, '[data-tool]')];
  assert.deepEqual(rows.map((r) => r.dataset.tool), ['python3', 'git', 'ssh', 'tmux', 'aws', 'kubectl', 'node', 'brew', 'claude', 'ttyd']);
  assert.deepEqual([...$$(root, '.st-tools .row.head span')].map(txt).filter(Boolean), ['Program', 'Path', 'Used for']);
  const st = (n) => txt($(root, `[data-tool="${n}"] .st-tool-act .badge`));
  assert.equal(st('git'), 'Found'); assert.equal(st('aws'), 'Missing'); assert.equal(st('ttyd'), 'Not needed');
  assert.equal(txt($(root, '[data-tool="git"] .faint')), 'git version 2.45.1'); assert.equal(txt($(root, '[data-tool="aws"] .st-path')), 'not found on PATH');
  click($(root, '[data-tool="claude"] [data-tool-install]')); await ngat();
  const m = modal(doc);
  assert.equal(txt($(m, '.modal-head h2')), 'Install claude'); assert.equal(txt($(m, '.st-cmd')), 'npm install -g @anthropic-ai/claude-code');
  click([...$$(m, '.modal-foot .btn')].pop()); await ngat();
  assert.ok(toasts(doc).includes('Command copied: npm install -g @anthropic-ai/claude-code'));
  click($(root, '[data-tool-scan]')); await ngat(10);
  assert.equal(posts(w, '/setup/cong-cu/quet').length, 1); assert.ok(toasts(doc).includes('2 tools still missing'));
});

test('AC-306 FR-213: Tools on the rail: 7 công tắc, tắt hết trừ Setup được; Save báo shell (jigRailAn) và ghi jig-m-rail-an', async () => {
  const sent = [];
  const all = ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'];
  const { root, w } = await mountJig(fx(), { hash: '#setup/tools', routes: { 'POST /setup/luu': (b) => { sent.push(b); return { ok: true, ...fx({ rail_an: all }) }; } } });
  let an = null; w.jigRailAn = (x) => { an = x; };
  assert.deepEqual([...$$(root, '.st-railtool span')].map(txt).filter(Boolean), ['Waiting', 'Jenkins', 'GitLab', 'Argo CD', 'Secrets', 'SSH', 'API']);
  for (const i of $$(root, '.st-railtool input')) { i.checked = false; fire(i, 'input'); }
  await ngat();
  assert.equal(txt($(root, '[data-dcount]')), '7 unsaved changes'); assert.ok($(root, '.st-railtool').classList.contains('st-dirty'));
  click($(root, '[data-save]')); await ngat(10);
  assert.deepEqual(sent[0], { tab: 'tools', gia_tri: Object.fromEntries(all.map((t) => ['tools.rail.' + t, false])) });
  assert.deepEqual(an, all); assert.equal(w.kho['jig-m-rail-an'], JSON.stringify(all));
  delete w.jigRailAn;
});

test('AC-306 FR-213, M-ST14: kéo thả ô trên rail đổi thứ tự (jig-giao-dien.thu_tu như FR-125), áp ngay', async () => {
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/tools' });
  const api = $(root, '[data-rail="api"]'), cho = $(root, '[data-rail="cho"]');
  api.ondragstart(suKien('dragstart', { dataTransfer: { setData() {} } })); cho.ondragover(suKien('dragover')); cho.ondrop(suKien('drop')); await ngat();
  assert.deepEqual(JSON.parse(w.kho['jig-giao-dien']).thu_tu, ['api', 'cho', 'jenkins', 'git', 'argo', 'secret', 'ssh']);
  assert.deepEqual([...$$(doc.querySelector('#view'), '[data-rail]')].map((x) => x.dataset.rail)[0], 'api');
  assert.ok(toasts(doc).includes('API is now number 1.'));
  w.kho['jig-giao-dien'] = '{}';
});

test('AC-306 FR-213, M-ST14 (D-58): bàn phím đổi thứ tự rail như kéo thả: Option+↑ lên trước, Option+↓ ra sau, focus ở lại công tắc; phím thường không đổi gì', async () => {
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/tools' });
  const sw = (id) => $(doc.querySelector('#view'), `[data-rail="${id}"] input`);
  fire(sw('ssh'), 'keydown', { key: 'ArrowUp', altKey: true }); await ngat();
  assert.deepEqual(JSON.parse(w.kho['jig-giao-dien']).thu_tu, ['cho', 'jenkins', 'git', 'argo', 'ssh', 'secret', 'api']);
  assert.equal(doc.activeElement, sw('ssh'), 'focus ở lại công tắc SSH sau khi vẽ lại');
  assert.ok(toasts(doc).includes('SSH is now number 5.'));
  fire(sw('cho'), 'keydown', { key: 'ArrowUp', altKey: true }); await ngat();
  assert.deepEqual(JSON.parse(w.kho['jig-giao-dien']).thu_tu, ['cho', 'jenkins', 'git', 'argo', 'ssh', 'secret', 'api'], 'đầu danh sách: không đổi');
  fire(sw('cho'), 'keydown', { key: 'ArrowRight', altKey: true }); await ngat();
  assert.deepEqual(JSON.parse(w.kho['jig-giao-dien']).thu_tu, ['jenkins', 'cho', 'git', 'argo', 'ssh', 'secret', 'api']);
  fire(sw('api'), 'keydown', { key: 'ArrowUp' }); await ngat();
  assert.deepEqual(JSON.parse(w.kho['jig-giao-dien']).thu_tu, ['jenkins', 'cho', 'git', 'argo', 'ssh', 'secret', 'api'], 'không có Option: không đổi');
  w.kho['jig-giao-dien'] = '{}'; void root;
});

test('AC-302 FR-209, FR-104, AC-365: lối vào của shell: moO mở đúng tab (Connections, Appearance; c-prod tới hộp PROD access), moWorkspaces mở hộp New workspace', async () => {
  const { root, doc, JIG } = await mountJig(fx({ ws: { ...fx().ws, dang: CFM }, prod_access: paFx({ jenkins: 'san_sang', argo: 'het_phien', aws: 'san_sang', keycloak: 'chua_kiem' }) }));
  JIG.setup.moO('c-prod'); await ngat(); assert.equal($(root, '.st-nav [aria-selected=true]').dataset.tab, 'connections');
  assert.equal(doc.activeElement, $(root, '[data-prod-row="argo"] [data-prod-fix]'), 'c-prod (chip cũ, tới AC-368): dòng chưa sẵn sàng đầu tiên (dau)');
  JIG.setup.moO('c-gd'); await ngat(); assert.equal($(root, '.st-nav [aria-selected=true]').dataset.tab, 'appearance');
  JIG.setup.moO('c-jenkins'); await ngat(); assert.equal($(root, '.st-nav [aria-selected=true]').dataset.tab, 'connections');
  JIG.setup.moWorkspaces('moi'); await ngat();
  assert.equal($(root, '.st-nav [aria-selected=true]').dataset.tab, 'workspaces');
  assert.equal(txt($(modal(doc), '.modal-head h2')), 'New workspace');
  fire(modal(doc), 'click'); await ngat();
});

test('FR-129 AC-199 (L5) Workspaces: danh sách workspace thật, Current, chip env; hộp New workspace đòi tên, link Project đã quét, công cụ; Create thêm Project rồi gửi /workspace/luu', async () => {
  const m0 = fx(), { root, doc, w } = await mountJig(m0, { hash: '#setup/workspaces', routes: { 'POST /workspace/luu': () => ({ ok: true, ma: 'w3' }), 'POST /du-an/tim': { goi_y: 'pay', hang: [{ repo: 'a', jenkins: 'j/a', envs: ['SIT', 'PROD'], bang_chung: 'duong' }, { repo: 'b', jenkins: 'j/b', envs: ['SIT'], bang_chung: 'link' }, { repo: 'lib', jenkins: '', envs: [], bang_chung: 'khong' }] }, 'POST /du-an/them': (b) => { m0.du_an_ds.push({ ma: b.ma, ten: b.ten, mau: 3, so_repo: 2, envs: ['SIT'], co_san: false, nhom: 'pay/pay', tag: b.tag, doi_chieu: false }); return { ok: true, ma: b.ma }; } } });
  assert.deepEqual([...$$(root, '.st-ws-row b')].map(txt), ['EduAI', 'CFM']);
  assert.equal(txt($(root, '.st-ws-row.on .badge')), 'Current');
  assert.deepEqual([...$$(root, '.st-ws-row')[1].querySelectorAll('.st-env')].map(txt), ['SIT', 'UAT', 'PREPROD', 'PROD']);
  click($(root, '[data-ws-add]')); await ngat();
  const m = modal(doc), ok = [...$$(m, '.modal-foot .btn')].pop();
  assert.ok(ok.disabled); assert.equal(txt($(m, '[data-wsf-msg]')), 'Name the workspace.');
  await type($(m, '[data-nw]'), 'Payments'); assert.equal(txt($(m, '[data-wsf-msg]')), 'Paste the GitLab link of the project, then press Find.'); assert.ok(!$(m, '[data-p]'), 'không còn danh sách chọn Project');
  await type($(m, '#st-gl'), 'https://gitlab.corp.example/pay/pay/-/tree/main'); click($(m, '[data-proj-find]')); await ngat(12);
  assert.ok($(m, '[data-aws="PROD"]') && !/tick PROD/.test(txt($(m, '[data-wsf-env]'))), 'AC-417: hàng profile PROD có sẵn, không còn câu mời tick PROD');
  assert.ok(!ok.disabled); click(ok); await ngat(12);
  assert.deepEqual(posts(w, '/workspace/luu').map((c) => c.body), [{ ten: 'Payments', mau: 3, du_an: ['pay'], cong_cu: ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'] }]);
  assert.deepEqual(posts(w, '/du-an/them').map((c) => c.body), [{ ten: 'Payments', ma: 'pay', tag: 'pay', repos: ['a', 'b'], chon: false }]);
});

test('M-ST15: tab chỉ còn danh sách; form Edit có env, profile AWS của workspace (M-ST10), hàng PROD luôn có (AC-417); Save một lần, chỉ gửi phần đã chạm', async () => {
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/workspaces', routes: { 'POST /workspace/luu': { ok: true, ma: 'w1' }, 'POST /setup/luu': { ok: true } } });
  assert.ok(!$(root, '#st-gl') && !$(root, '.st-envmap') && !$(root, '[data-proj]'));
  click($(root, '[data-ws-edit="w1"]')); await ngat(); const m = modal(doc);
  const uat = $(m, '[data-aws="UAT"]');
  assert.deepEqual([...$$(uat, 'option')].map((o) => o.getAttribute('value')), ['', 'eduai-sit', 'eduai-pt', 'eduai-uat', 'eduai-preprod']);
  assert.equal(uat.value, 'eduai-uat', 'đoán theo tag của Project khi chưa chọn');
  assert.ok($(m, '[data-aws="PROD"]') && !$(m, '[data-ws-prod]'), 'hàng profile PROD luôn có, không còn ô tick PROD');
  uat.value = 'eduai-pt'; fire(uat, 'change');
  click([...$$(m, '.modal-foot .btn')].pop()); await ngat(20);
  assert.deepEqual(posts(w, '/du-an/prod'), []);
  assert.deepEqual(posts(w, '/setup/luu').map((c) => c.body), [{ tab: 'workspaces', gia_tri: { 'workspaces.w1.UAT': 'eduai-pt' } }]);
});

test('M-ST15: bước sau hỏng thì form ở lại, nói rõ; Save lại sửa đúng workspace vừa tạo, không tạo thêm', async () => {
  const m0 = fx(), { root, doc, w } = await mountJig(m0, { hash: '#setup/workspaces', routes: { 'POST /workspace/luu': { ok: true, ma: 'w3' }, 'POST /setup/luu': { loi: 'Busy.' }, 'POST /du-an/tim': { goi_y: 'pay', hang: [{ repo: 'a', jenkins: 'j/a', envs: ['SIT', 'PROD'], bang_chung: 'duong' }, { repo: 'b', jenkins: 'j/b', envs: ['SIT'], bang_chung: 'link' }, { repo: 'lib', jenkins: '', envs: [], bang_chung: 'khong' }] }, 'POST /du-an/them': (b) => { m0.du_an_ds.push({ ma: b.ma, ten: b.ten, mau: 3, so_repo: 2, envs: ['SIT'], co_san: false, nhom: 'pay/pay', tag: b.tag, doi_chieu: false }); return { ok: true, ma: b.ma }; } } });
  click($(root, '[data-ws-add]')); await ngat(); const m = modal(doc), ok = [...$$(m, '.modal-foot .btn')].pop();
  await type($(m, '[data-nw]'), 'Pay'); await type($(m, '#st-gl'), 'https://gitlab.corp.example/pay/pay'); click($(m, '[data-proj-find]')); await ngat(12);
  await pick($(m, '[data-aws="PROD"]'), 'cfm-prod');
  click(ok); await ngat(20);
  assert.equal(modal(doc), m); assert.match(txt($(m, '[data-wsf-msg]')), /AWS profiles were not saved: Busy\./); assert.ok(!ok.disabled);
  click(ok); await ngat(20);
  assert.deepEqual(posts(w, '/workspace/luu').map((c) => c.body.ma), [undefined, 'w3']); assert.equal(posts(w, '/du-an/them').length, 1, 'không thêm Project lần hai');
});

test('M-ST15: Find hiện số thật theo env; bảng về khi Jenkins xong dù Code check còn chạy; Create lưu ngay, không huỷ quét mã', async () => {
  const t = { repos: 2, env: { SIT: { thay: 2, thieu: [], loi: '' }, UAT: { thay: 1, thieu: ['b'], loi: '' }, QA: { thay: 0, thieu: ['a', 'b'], loi: '' }, PROD: { thay: 0, thieu: ['a', 'b'], loi: 'token' } }, rong: {}, ma: { xong: 1, tong: 2, het: false } };
  const m0 = fx(); let tra;
  const { root, doc, w } = await mountJig(m0, { hash: '#setup/workspaces', routes: { 'GET /du-an/tim/tien-do': () => t, 'POST /du-an/tim': () => new Promise((r) => { tra = r; }), 'POST /du-an/tim/huy': { ok: true }, 'POST /workspace/luu': { ok: true, ma: 'w3' },
    'POST /du-an/them': (b) => { m0.du_an_ds.push({ ma: b.ma, ten: b.ten, mau: 3, so_repo: 2, envs: ['SIT'], co_san: false, nhom: '', tag: 'pay', doi_chieu: false }); return { ok: true, ma: b.ma }; } } });
  click($(root, '[data-ws-add]')); await ngat(); const m = modal(doc);
  await type($(m, '[data-nw]'), 'Payments');
  await type($(m, '#st-gl'), 'https://gitlab.corp.example/pay/pay'); click($(m, '[data-proj-find]')); await ngat(12);
  assert.deepEqual([...$$(m, '.st-scan-env')].map(txt), ['SIT 2/2', 'UAT 1/2', 'PROD no token, or it was rejected'], 'env không có thư mục thì không hiện');
  assert.equal($$(m, '.st-scan-env')[1].getAttribute('title'), 'No job: b');
  tra({ goi_y: 'pay', dang_quet: true, kha_nang: {}, hang: [{ repo: 'a', jenkins: 'j/a', envs: ['SIT', 'PROD'], bang_chung: 'duong' }, { repo: 'b', jenkins: 'j/b', envs: ['SIT'], bang_chung: 'link' }] });
  await ngat(12);
  assert.equal($$(m, '[data-r]').length, 2); assert.ok(!$(m, '.st-scan'), 'Code check chạy nền, không còn khối chờ'); assert.match(txt($(m, '[data-kn]')), /runs in the background/);
  click([...$$(m, '.modal-foot .btn')].pop()); await ngat(20);
  assert.equal(posts(w, '/workspace/luu')[0].body.ten, 'Payments');
  assert.equal(posts(w, '/du-an/them')[0].body.chon, false); assert.equal(posts(w, '/du-an/tim/huy').length, 0, 'đã lưu thì không huỷ quét mã');
});

test('M-ST15: Edit điền sẵn link, Rescan cập nhật repo của đúng Project; link của Project khác thì đổi Project và ghi lại profile AWS; sửa link mà chưa Find thì không lưu được', async () => {
  const L = 'https://gitlab.corp.example/', tim = (b) => ({ goi_y: 'x', hang: [{ repo: 'a', jenkins: 'j/a', envs: ['SIT', 'UAT'], bang_chung: 'link', trong: true }, { repo: 'moi', jenkins: 'j/m', envs: ['SIT'], bang_chung: 'link', trong: false }] });
  const m0 = fx(); m0.addr['general.gitlab'].url = L;
  const { root, doc, w } = await mountJig(m0, { hash: '#setup/workspaces', routes: { 'POST /du-an/tim': tim, 'POST /du-an/cap-nhat': { ok: true, so: 2 }, 'POST /workspace/luu': { ok: true, ma: 'w1' }, 'POST /setup/luu': { ok: true } } });
  const open = async () => { click($(root, '[data-ws-edit="w1"]')); await ngat(); const m = modal(doc); return [m, [...$$(m, '.modal-foot .btn')].pop(), $(m, '#st-gl'), $(m, '[data-proj-find]')]; };
  let [m, ok, link, btn] = await open();
  assert.equal(link.value, L + m0.du_an_ds[0].nhom); assert.equal(txt(btn), 'Rescan'); assert.ok(!ok.disabled);
  click(btn); await ngat(12);
  assert.deepEqual([...$$(m, '[data-r]')].map((x) => x.checked), [true, false], 'repo mới không tự tick'); assert.ok($(m, '#st-np-tag').disabled);
  const r1 = $(m, '[data-r="1"]'); r1.checked = true; fire(r1, 'change'); click(ok); await ngat(20);
  assert.deepEqual(posts(w, '/du-an/cap-nhat').map((c) => c.body), [{ repos: ['a', 'moi'], ma: 'eduai' }]); assert.equal(posts(w, '/du-an/them').length, 0);
  assert.equal(posts(w, '/setup/luu').length, 0, 'không đổi Project thì không đụng profile');
  [m, ok, link, btn] = await open();
  await type(link, L + m0.du_an_ds[1].nhom); assert.ok(ok.disabled); assert.equal(txt($(m, '[data-wsf-msg]')), 'The link changed. Press Find to read it.'); assert.equal(txt(btn), 'Find');
  click(btn); await ngat(12); click(ok); await ngat(20);
  assert.deepEqual(posts(w, '/workspace/luu').map((c) => c.body.du_an), [['eduai'], [m0.du_an_ds[1].ma]]);
  assert.ok(Object.keys(posts(w, '/setup/luu')[0].body.gia_tri).includes('workspaces.w1.SIT'));
});

test('M-ST15: Cancel và đóng form đều huỷ đúng lượt; câu trả về muộn bị bỏ', async () => {
  let tra;
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/workspaces', routes: { 'GET /du-an/tim/tien-do': { repos: 0, env: {}, rong: {}, ma: {} }, 'POST /du-an/tim': () => new Promise((r) => { tra = r; }), 'POST /du-an/tim/huy': { ok: true } } });
  click($(root, '[data-ws-add]')); await ngat(); const m = modal(doc);
  await type($(m, '[data-nw]'), 'Keep me');
  await type($(m, '#st-gl'), 'https://gitlab.corp.example/pay/pay'); click($(m, '[data-proj-find]')); await ngat(12);
  click($(m, '[data-scan-x]')); await ngat(12);
  const luot = () => posts(w, '/du-an/tim').map((c) => c.body.luot), huy = () => posts(w, '/du-an/tim/huy').map((c) => c.body.luot);
  assert.deepEqual(huy(), luot()); assert.match(luot()[0], /^[a-z0-9]{8,40}$/);
  tra({ goi_y: 'x', hang: [{ repo: 'a', jenkins: 'j', envs: ['SIT'], bang_chung: 'link' }] }); await ngat(12);
  assert.equal(txt($(m, '[data-proj-res]')), 'Cancelled. Nothing was saved.'); assert.equal($(m, '[data-nw]').value, 'Keep me');
  click($(m, '[data-proj-find]')); await ngat(12);
  click([...$$(m, '.modal-foot .btn')][0]); await ngat(20);
  assert.deepEqual(huy(), luot(), 'đóng form giữa chừng cũng huỷ');
});

test('FR-213 Sharing: toggle tắt thì danh sách Project khoá ngay theo nháp (chưa Save); đường tệp thật; Last written theo tệp', async () => {
  const { root } = await mountJig(fx({ xuat: { ...fx().xuat, bat: true, luc: 90 } }), { hash: '#setup/sharing' });
  const on = $(root, '[data-k="sharing.on"]'), list = $(root, '[data-share-list]');
  assert.ok(on.checked); assert.ok(!list.classList.contains('off'));
  assert.equal(txt($(root, '.st-toggle small')), 'Writes to /Users/lan/cfm-bmv/web-client/devops/devops.json');
  assert.equal(txt($(root, '.st-share-last')), 'Last written: 2 h ago');
  assert.ok($(root, '[data-share-off]'), 'L2: Turn off and remove the file khi đang bật');
  on.checked = false; fire(on, 'input'); await ngat();
  assert.ok(list.classList.contains('off')); assert.equal(txt($(root, '[data-dcount]')), '1 unsaved change');
});

// AC-777: câu báo và dấu ở Sharing theo thứ còn lại ở nơi chia sẻ (cầu trả `sot`), không theo việc vừa bấm.
test('AC-777: tắt mà cầu báo còn tệp thì toast lỗi, công tắc và dấu theo ảnh đọc lại, nút thành «Remove the file»; gỡ được thì hết dấu', async () => {
  const F = '/x/<i>a</i>/devops.json', anh = (o) => fx({ xuat: { ...fx().xuat, luc: 1, ...o } });
  let m = anh({ bat: true, sot: [] }), tra = { loi: 'Sharing is off, but <b>the file</b> is still there.' };
  const { root, doc, w } = await mountJig(anh({ bat: true, sot: [] }), { hash: '#setup/sharing', routes: { 'GET /setup/m': () => m, 'POST /setup/chia-se/tat': () => tra } });
  const go = async () => { click($(root, '[data-share-off]')); await ngat(5); const b = modal(doc); assert.ok(b, 'hỏi trước khi gỡ'); click($(b, '.modal-foot .btn.danger')); await ngat(10); };
  assert.ok(!$(root, '[data-share-left]'), 'mọi thứ khớp lựa chọn thì không có dấu'); assert.equal(txt($(root, '[data-share-off]')), 'Turn off and remove the file');
  m = anh({ bat: false, sot: [F] }); await go();
  assert.equal(posts(w, '/setup/chia-se/tat').length, 1);
  assert.ok(toasts(doc).some((t) => t.includes('Sharing is off, but <b>the file</b> is still there.')), 'toast nguyên câu của cầu, đã thoát HTML');
  assert.ok(!toasts(doc).some((t) => /was removed/.test(t)), 'chưa gỡ được thì không nói đã gỡ');
  assert.ok(!$(root, '[data-k="sharing.on"]').checked, 'công tắc theo cài đặt đã lưu');
  assert.ok(txt($(root, '[data-share-left]')).includes(F), 'dấu nêu đường tệp, đã thoát HTML'); assert.ok(!$(root, '[data-share-left] i'));
  assert.equal(txt($(root, '[data-share-off]')), 'Remove the file');
  m = anh({ bat: false, luc: null, sot: [] }); tra = { ...m, ok: true, da_xoa: true }; await go();
  assert.equal(posts(w, '/setup/chia-se/tat').length, 2);
  assert.ok(toasts(doc).some((t) => t.includes('Sharing is off. The shared file was removed.')));
  assert.ok(!$(root, '[data-share-left]') && !$(root, '[data-share-off]'), 'đã gỡ thì hết dấu và hết nút');
});

test('FR-209 L2: cầu không trả lời thì pane nói không đọc được và có Try again; đọc lại được thì dựng tab', async () => {
  let ok = false;
  const { root, w } = await mountJig(fx(), { routes: { 'GET /setup/m': () => (ok ? fx() : { loi: 'Jig cannot be reached.' }) } });
  assert.match(txt($(root, '.st-body .callout.err')), /Setup could not read this Mac\. Jig cannot be reached\./);
  ok = true; click($(root, '[data-reload]')); await ngat(10);
  assert.ok($(root, '[data-k="general.name"]')); assert.equal(w.calls.filter((c) => c.m === 'GET /setup/m').length, 2);
});

// ── AC-334 (FR-219) trên form workspace (M-ST15): Project không khai PROD vẫn gán được profile PROD; profile PROD đã lưu cũng là có PROD ──
// AC-417 (FR-245, D-80): không còn ô PROD; hàng profile PROD luôn có, Save không gửi /du-an/prod
test('AC-334 FR-219: ClassForMe không khai PROD: hàng PROD có sẵn, không đoán profile, liệt kê mọi profile; Save chỉ ghi khoá PROD', async () => {
  const base = fx(), du_an_ds = base.du_an_ds.map((p) => (p.ma === 'classforme' ? { ...p, envs: ['SIT', 'PT', 'UAT', 'PREPROD'] } : p));
  const m0 = fx({ du_an_ds, ws: { ...base.ws, dang: CFM }, aws_profiles: [...base.aws_profiles, 'aeh-prod-saas'] });
  const { root, doc, w } = await mountJig(m0, { hash: '#setup/connections', routes: { 'POST /workspace/luu': { ok: true, ma: 'w2' }, 'POST /setup/luu': { ok: true } } });
  assert.ok(!$(root, '[data-u="jenkins:prod"]').classList.contains('off') && $(root, '[data-u="argo:prod"]').classList.contains('off'), 'AC-419: phần PROD theo URL, không theo profile PROD');
  assert.equal(txt($(root, '[data-pa-none]')), PA_NONE, 'AC-365, AC-419: hộp PROD access khi không nguồn nào cấu hình (co false)');
  await tabTo(root, 'workspaces');
  click($(root, '[data-ws-edit="w2"]')); await ngat(); const m = modal(doc);
  const sel = $(m, '[data-aws="PROD"]');
  assert.equal(sel.value, '', 'không đoán cfm-prod theo tag cho env Project không khai');
  assert.ok([...sel.options].some((o) => o.value === 'aeh-prod-saas'), 'hàng PROD: mọi profile, kể cả không mang tag cfm');
  assert.ok(![...$(m, '[data-aws="SIT"]').options].some((o) => o.value === 'aeh-prod-saas'), 'env Project khai vẫn lọc theo tag (M-ST10)');
  await pick(sel, 'aeh-prod-saas');
  click([...$$(m, '.modal-foot .btn')].pop()); await ngat(20);
  assert.deepEqual(posts(w, '/du-an/prod'), []);
  assert.deepEqual(posts(w, '/setup/luu').map((c) => c.body), [{ tab: 'workspaces', gia_tri: { 'workspaces.w2.PROD': 'aeh-prod-saas' } }]);
});

test('AC-334 FR-219: Project không khai PROD mà workspace đã có profile PROD: phần PROD của thẻ dùng, hàng PROD giữ profile; chọn «—» thì xoá khoá PROD', async () => {
  const base = fx(), du_an_ds = base.du_an_ds.map((p) => (p.ma === 'classforme' ? { ...p, envs: ['SIT', 'PT', 'UAT', 'PREPROD'] } : p));
  const m0 = fx({ du_an_ds, ws: { ...base.ws, dang: CFM }, aws_profiles: [...base.aws_profiles, 'aeh-prod-saas'], aws_env: { w2: { PROD: 'aeh-prod-saas' } } });
  m0.prod_access = paFx({ jenkins: 'thieu', argo: 'thieu', aws: 'san_sang', keycloak: 'chua_kiem' });
  const { root, doc, w } = await mountJig(m0, { hash: '#setup/connections', routes: { 'POST /workspace/luu': { ok: true, ma: 'w2' }, 'POST /setup/luu': { ok: true } } });
  assert.ok(!$(root, '[data-u="jenkins:prod"]').classList.contains('off'), 'profile PROD đã lưu: phần PROD của thẻ dùng (cùng luật _has_prod của Secrets)');
  assert.equal($$(root, '[data-prod-row]').length, 4); assert.equal(txt($(root, '[data-prod-row="aws"] b')), 'AWS profile aeh-prod-saas', 'AC-365: dòng AWS ghi profile PROD của workspace');
  await tabTo(root, 'workspaces');
  click($(root, '[data-ws-edit="w2"]')); await ngat(); const m = modal(doc);
  assert.equal($(m, '[data-aws="PROD"]').value, 'aeh-prod-saas');
  await pick($(m, '[data-aws="PROD"]'), '');
  click([...$$(m, '.modal-foot .btn')].pop()); await ngat(20);
  assert.deepEqual(posts(w, '/du-an/prod'), []);
  assert.deepEqual(posts(w, '/setup/luu').map((c) => c.body), [{ tab: 'workspaces', gia_tri: { 'workspaces.w2.PROD': '' } }]);
});

// ── AC-417 (FR-245, D-80, M-ST18): form Workspace và All projects không còn ô PROD (gỡ AC-461, AC-465); PROD theo nguồn ──
const R417 = { 'POST /workspace/luu': { ok: true, ma: 'w2' }, 'POST /setup/luu': { ok: true }, 'POST /du-an/prod': { ok: true } };
const NOP = ['SIT', 'PT', 'UAT', 'PREPROD'];
// mở form: 'w2' Edit CFM (ClassForMe không khai PROD), '' All projects; nap: các lần nạp lại màn (reloadTools → jigNapLai)
const form417 = async (ma, over = {}) => {
  const base = fx(), du_an_ds = base.du_an_ds.map((p) => (p.ma === 'classforme' ? { ...p, envs: NOP } : p));
  const dang = ma ? CFM : { ma: '', ten: 'All projects', mau: 0, du_an: du_an_ds.map((p) => p.ma), cong_cu: [] };
  const m0 = fx({ du_an_ds, ws: { ...base.ws, dang }, aws_profiles: [...base.aws_profiles, 'aeh-prod-saas'], ...over });
  const j = await mountJig(m0, { hash: '#setup/workspaces', routes: R417 });
  click($(j.root, `[data-ws-edit="${ma}"]`)); await ngat(); const m = modal(j.doc), nap = []; j.w.jigNapLai = (ds) => nap.push(ds);
  const save = async () => { click([...$$(m, '.modal-foot .btn')].pop()); await ngat(20); };
  return { ...j, m, nap, save };
};

test('AC-417 G1: New (cả sau Find có job PROD), Edit, All projects không có ô [data-ws-prod], [data-proj-prod] và câu «tick PROD»', async () => {
  const m0 = fx(), { root, doc } = await mountJig(m0, { hash: '#setup/workspaces', routes: { 'POST /du-an/tim': { goi_y: 'pay', hang: [{ repo: 'a', jenkins: 'j/a', envs: ['SIT', 'PROD'], bang_chung: 'duong' }] } } });
  click($(root, '[data-ws-add]')); await ngat(); let m = modal(doc);
  await type($(m, '[data-nw]'), 'Pay'); await type($(m, '#st-gl'), 'https://gitlab.corp.example/pay/pay'); click($(m, '[data-proj-find]')); await ngat(12);
  assert.ok($(m, '[data-aws="PROD"]'), 'New sau Find: có hàng profile PROD');
  assert.ok(!$(m, '[data-ws-prod]') && !$(m, '[data-proj-prod]') && !/tick PROD/.test(txt(m)), 'New: không ô PROD');
  click([...$$(m, '.modal-foot .btn')][0]); await ngat(20);
  for (const ma of ['w2', '']) {
    const t = await form417(ma);
    assert.ok(!$(t.m, '[data-ws-prod]') && !$(t.m, '[data-proj-prod]') && !/tick PROD/.test(txt(t.m)), `${ma || 'All projects'}: không ô PROD`);
    assert.ok(!$$(t.m, '.st-wsf-envs .st-env').length || ![...$$(t.m, '.st-wsf-envs .st-env')].some((x) => txt(x) === 'PROD'), 'chip Environments không có PROD');
  }
});

test('AC-417 G2, G4: Save không chạm gì, chọn profile PROD, chọn «—» đều không gửi /du-an/prod; «—» gửi workspaces.<id>.PROD rỗng; profile PROD đổi (đặt hay xoá) thì nạp lại các màn, không đổi thì không', async () => {
  const kho = { w2: { PROD: 'aeh-prod-saas' }, all: { PROD: 'aeh-prod-saas' } };
  for (const ma of ['w2', '']) {
    const k = `workspaces.${ma || 'all'}.PROD`;
    const t0 = await form417(ma, { aws_env: kho }); await t0.save();
    assert.deepEqual(posts(t0.w, '/du-an/prod'), [], 'không chạm gì (profile PROD đã lưu, Project chưa có PROD: AC-461 cũ gửi bật)');
    assert.deepEqual(posts(t0.w, '/setup/luu'), [], 'không chạm gì: không ghi gì');
    assert.deepEqual(t0.nap, [], 'không đổi profile PROD: không nạp lại');
    const t1 = await form417(ma); await pick($(t1.m, '[data-aws="PROD"]'), 'aeh-prod-saas'); await t1.save();
    assert.deepEqual(posts(t1.w, '/du-an/prod'), []);
    assert.deepEqual(posts(t1.w, '/setup/luu').map((c) => c.body), [{ tab: 'workspaces', gia_tri: { [k]: 'aeh-prod-saas' } }]);
    assert.ok(t1.nap.length, 'đặt profile PROD: nạp lại các màn');
    const t2 = await form417(ma, { aws_env: kho }); await pick($(t2.m, '[data-aws="PROD"]'), ''); await t2.save();
    assert.deepEqual(posts(t2.w, '/du-an/prod'), []);
    assert.deepEqual(posts(t2.w, '/setup/luu').map((c) => c.body), [{ tab: 'workspaces', gia_tri: { [k]: '' } }], 'chọn «—»: PROD rỗng');
    assert.ok(t2.nap.length, 'xoá profile PROD: nạp lại các màn');
  }
});

test('AC-417 G3: Project không khai PROD vẫn có hàng [data-aws=PROD] (form và hộp Profiles…), liệt kê mọi profile, không đoán', async () => {
  for (const ma of ['w2', '']) {
    const t = await form417(ma), sel = $(t.m, '[data-aws="PROD"]');
    assert.ok(sel, `${ma || 'All projects'}: có hàng PROD dù không Project nào khai PROD`);
    assert.equal(sel.value, '', 'không đoán theo tag');
    assert.deepEqual([...sel.options].map((o) => o.value), ['', ...fx().aws_profiles, 'aeh-prod-saas'], 'mọi profile');
  }
  const base = fx(), du_an_ds = base.du_an_ds.map((p) => (p.ma === 'classforme' ? { ...p, envs: NOP } : p));
  const { root, doc } = await mountJig(fx({ du_an_ds, ws: { ...base.ws, dang: CFM } }), { hash: '#setup/connections' });
  click($(root, '[data-conn="aws"] [data-profiles]')); await ngat();
  assert.ok([...$$(modal(doc), '.list .row')].some((r) => /Separate profile/.test(txt(r)) && /PROD/.test(txt(r))), 'hộp Profiles…: hàng PROD luôn có');
});

// ── AC-456: vòng chờ đọc /setup/cho (cầu không đọc Keychain); hết chờ thì /setup/m đúng một lần, trang hiện trạng thái mới ──
const fastTimers = async (f) => { const st = globalThis.setTimeout; globalThis.setTimeout = (fn, ms, ...a) => st(fn, Math.min(ms || 0, 1), ...a); try { return await f(); } finally { globalThis.setTimeout = st; } };
const until = async (ok, n = 400) => { for (let i = 0; i < n && !ok(); i++) { await new Promise((r) => setImmediate(r)); await new Promise((r) => globalThis.setTimeout(r, 1)); } };
// fastTimers + until hỏi theo đồng hồ thật: chỉ dùng để chờ trạng thái CUỐI (đã tới thì đứng yên). Trạng thái chỉ sống một nhịp (câu chờ, toast) thì máy chậm nhảy qua (CI đỏ, 2026-12-23):
// dùng đồng hồ giả của Node như tests/khung_tac_vu.test.cjs: thời gian chỉ đi khi test bước, mỗi bước nhả hết Promise (setImmediate không bị giả) rồi mới nhìn trang.
const dongHo = (t) => t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.now() });
const buoc = async (t, ms, moi = 100) => { for (let d = 0; d < ms; d += moi) { t.mock.timers.tick(Math.min(moi, ms - d)); await ngat(); } };
const denKhi = async (t, ok, han = 60000) => { for (let d = 0; d < han && !ok(); d += 100) await buoc(t, 100); }; // han là giờ giả
const toastMoi = (doc) => { const cu = new Set($$(doc.body, '.toast')); return () => [...$$(doc.body, '.toast')].filter((x) => !cu.has(x)).map(txt); }; // theo phần tử, không theo số thứ tự: toast của ca trước tự tắt giữa chừng
const choOf = (m, aws = {}, extra = {}) => ({ aws: { dang: m.conn.aws.dang, cai_dang: m.conn.aws.cai_dang, loi: m.conn.aws.loi, ...aws }, argo: { np: { dang: false, bao: '', nhac: '', kieu: '', cach: '' }, prod: { dang: false, bao: '' } }, v_cho: false, ...extra });

test('AC-456: Sign in with SSO chờ 10 nhịp qua /setup/cho, /setup/m chỉ một lần khi xong; thẻ AWS hiện Signed in', async (t) => {
  const base = fx(), out = fx({ conn: { ...base.conn, aws: { ...base.conn.aws, ok: null, who: '', exp: '', chu: 'Not signed in' } } });
  let nhip = 0, after = null;
  const { root, w, doc } = await mountJig(out, { hash: '#setup/connections', routes: {
    'POST /cai-dat/aws/dang-nhap': () => { after = 'dang'; return { ok: true }; },
    'GET /setup/cho': () => { if (after === 'dang' && ++nhip > 10) after = 'xong'; return choOf(out, { dang: after === 'dang' }); },
    'GET /setup/m': () => (after === 'xong' ? base : out),
  } });
  assert.ok(!$(root, '[data-conn="aws"]').classList.contains('st-c-ok'));
  const m0 = w.calls.filter((c) => c.m === 'GET /setup/m').length;
  dongHo(t); const moi = toastMoi(doc);
  click($(root, '[data-sso]'));
  await denKhi(t, () => moi().some((x) => /signed in/.test(x)));
  const ms = w.calls.filter((c) => c.m === 'GET /setup/m').length - m0, chos = w.calls.filter((c) => c.m === 'GET /setup/cho').length;
  assert.equal(ms, 1, 'falsifier: mỗi nhịp chờ là một /setup/m (đọc Keychain) thì số này là 11');
  assert.ok(chos >= 11, `nhịp chờ đi qua /setup/cho (${chos})`);
  assert.ok($(root, '[data-conn="aws"]').classList.contains('st-c-ok'), 'xong: thẻ AWS Connected');
  assert.equal(txt($(root, '[data-conn="aws"] .st-conn-meta')), 'Signed in asSSO · aehSessionSession ends 18:40Profiles4 env profiles');
  assert.ok(moi().includes('AWS SSO: signed in'));
});

test('AC-456: đăng nhập AWS lỗi: lỗi của cầu vẫn hiện như cũ (toast err), /setup/m một lần', async (t) => {
  const base = fx(), out = fx({ conn: { ...base.conn, aws: { ...base.conn.aws, ok: null, who: '', exp: '', chu: 'Not signed in' } } });
  const fail = fx({ conn: { ...out.conn, aws: { ...out.conn.aws, loi: 'AWS sign-in did not finish. Try again.' } } });
  let nhip = 0, after = null;
  const { root, w, doc } = await mountJig(out, { hash: '#setup/connections', routes: {
    'POST /cai-dat/aws/dang-nhap': () => { after = 'dang'; return { ok: true }; },
    'GET /setup/cho': () => { if (after === 'dang' && ++nhip > 3) after = 'loi'; return choOf(out, { dang: after === 'dang', loi: after === 'loi' ? 'AWS sign-in did not finish. Try again.' : '' }); },
    'GET /setup/m': () => (after === 'loi' ? fail : out),
  } });
  const m0 = w.calls.filter((c) => c.m === 'GET /setup/m').length;
  dongHo(t); const moi = toastMoi(doc);
  click($(root, '[data-sso]'));
  await denKhi(t, () => moi().some((x) => /did not finish/.test(x)));
  assert.equal(w.calls.filter((c) => c.m === 'GET /setup/m').length - m0, 1);
  const neu = moi();
  assert.ok(!neu.includes('AWS SSO: signed in') && neu.some((x) => x.includes('AWS sign-in did not finish. Try again.')), JSON.stringify(neu));
});

test('AC-456: chờ Argo (tick) đọc /setup/cho, vẽ lại câu chờ mỗi nhịp; hết chờ /setup/m một lần', async (t) => {
  const base = fx(), wait = fx({ conn: { ...base.conn, argo: { ...base.conn.argo, np: { ...base.conn.argo.np, dang: true, kieu: 'cau' } } } });
  const done = fx({ conn: { ...base.conn, argo: { ...base.conn.argo, np: { ...base.conn.argo.np, token: true, ok: true, err: '', exp: 'in 11 h', dang: false } } } });
  let nhip = 0;
  dongHo(t);
  const { root, w } = await mountJig(wait, { hash: '#setup/connections', routes: {
    'GET /setup/cho': () => { nhip++; return choOf(wait, {}, { argo: { np: { dang: nhip < 5, bao: '', nhac: nhip === 3 ? 'Still waiting for sign-in.' : '', kieu: nhip < 5 ? 'cau' : '', cach: '' }, prod: { dang: false, bao: '' } } }); },
    'GET /setup/m': () => (nhip >= 5 ? done : wait),
  } });
  const argo = () => txt($(root, '[data-u="argo:np"]')), cau = () => txt($(root, '[data-u="argo:np"] .st-part-foot')), ms = () => w.calls.filter((c) => c.m === 'GET /setup/m').length;
  // Bước tới đúng nhịp n rồi nhìn trang: câu chờ của nhịp đó đã vẽ, nhịp sau chưa tới (không neo vào 1500 ms của mã)
  const toi = async (n) => { await denKhi(t, () => nhip >= n); assert.equal(nhip, n, `dừng ở nhịp ${n}`); };
  assert.equal(nhip, 0, 'chưa bước đồng hồ thì chưa có nhịp nào');
  for (const n of [1, 2, 3, 4]) {
    await toi(n);
    assert.match(cau(), /Sign in on the tab just opened in your browser\./, `nhịp ${n}: còn câu chờ`);
    if (n === 3) assert.match(cau(), /Still waiting for sign-in\. Sign in on the tab just opened in your browser\./, 'câu chờ của nhịp /setup/cho hiện ngay');
    else assert.doesNotMatch(cau(), /Still waiting/, `nhịp ${n}: câu nhắc chỉ của nhịp 3`);
    assert.equal(ms(), 1, `nhịp ${n}: còn chờ thì không đọc /setup/m`);
  }
  await toi(5);
  assert.match(argo(), /Connected/, 'xong: phần NON-PROD Connected');
  await buoc(t, 20000); // 20 s giờ giả: không còn nhịp nào sau khi xong
  assert.equal(ms(), 2, 'một lần khi mở trang, một lần khi hết chờ');
  assert.equal(nhip, 5, 'hết chờ thì thôi poll');
  assert.match(argo(), /Connected/, 'vẫn Connected');
  assert.doesNotMatch(cau(), /Still waiting|Sign in on the tab/, 'hết câu chờ');
});

test('AC-456: phiên bản công cụ đang hỏi (v_cho): nhịp qua /setup/cho, xong thì /setup/m một lần và bảng Tools có phiên bản', async () => {
  const base = fx(), ds = base.tools.ds.map((r) => (r.n === 'git' ? { ...r, v: '' } : r));
  const cho = fx({ tools: { ds, v_cho: true } });
  let nhip = 0;
  const { root, w } = await fastTimers(async () => {
    const r = await mountJig(cho, { hash: '#setup/tools', routes: {
      'GET /setup/cho': () => { nhip++; return choOf(base, {}, { v_cho: nhip < 2 }); },
      'GET /setup/m': () => (nhip >= 2 ? base : cho),
    } });
    await until(() => txt($(r.root, '[data-tool="git"] .faint')) === 'git version 2.45.1');
    await until(() => false, 20);
    return r;
  });
  assert.equal(txt($(root, '[data-tool="git"] .faint')), 'git version 2.45.1');
  assert.equal(w.calls.filter((c) => c.m === 'GET /setup/m').length, 2, 'một lần khi mở trang, một lần khi hỏi xong');
  assert.equal(nhip, 2);
});

// ── AC-365 (FR-233): hộp «PROD access» đầu tab Connections đọc prod_access (C-PROD-1); khối Production và phiên PROD của Security đã gỡ ──
const PA_CFM = (tt, them) => fx({ ws: { ...fx().ws, dang: CFM }, prod_access: paFx(tt, them) });
// cửa sổ giả dùng chung: màn của test trước vẫn nghe hashchange trên cùng #view, chỉ giữ người nghe của màn vừa dựng
// hẹn giờ của test trước (wsForm focus ô tên sau 40 ms) chạy xong trước khi đo focus
const settle = () => new Promise((r) => setTimeout(r, 80));
const hashTo = async (w, h) => { w.nghe.hashchange = (w.nghe.hashchange || []).slice(-1); w.location.hash = h; w.dispatchEvent({ type: 'hashchange' }); await ngat(); };

test('AC-365 #setup/prod-jenkins mở Connections, cuộn tới [data-prod-row=jenkins], nhấn và focus nút sửa; đang ở Connections đổi hash cũng tới đúng dòng', async () => {
  await settle();
  const m = PA_CFM({ jenkins: 'het_phien', argo: 'san_sang', aws: 'san_sang', keycloak: 'chua_kiem' });
  const { root, doc, w } = await mountJig(m, { hash: '#setup/prod-jenkins' });
  assert.equal($(root, '.st-nav [aria-selected=true]').dataset.tab, 'connections');
  const box = $(root, '.st-pane > [data-prod-box]'); assert.ok(box, 'hộp ở đầu tab'); assert.equal($(root, '.st-pane').children[0], box, 'hộp đứng trước các thẻ');
  const jr = $(root, '[data-prod-row="jenkins"]');
  assert.ok(jr.cuon >= 1, 'scrollIntoView trên dòng jenkins'); assert.deepEqual(jr.cuonKieu, { block: 'center' });
  assert.ok(jr.classList.contains('st-pulse-ok')); assert.equal(doc.activeElement, $(jr, '[data-prod-fix]'));
  // đang ở Connections: go() bỏ qua tab đang mở, đích vẫn tới dòng
  await hashTo(w, '#setup/prod-aws');
  const ar = $(root, '[data-prod-row="aws"]');
  assert.ok(ar.cuon >= 1, 'đang ở Connections: vẫn cuộn tới dòng aws'); assert.equal(doc.activeElement, $(ar, '[data-prod-check]'), 'dòng tốt: focus nút Check');
  // lối của shell (jigMoSetup → moO('prod-<nguon>')) và dạng setup:prod:<nguon>
  const { JIG, root: r2 } = await mountJig(m, { hash: '#setup/general' });
  JIG.setup.moO('prod-keycloak'); await ngat();
  assert.equal($(r2, '.st-nav [aria-selected=true]').dataset.tab, 'connections');
  assert.ok($(r2, '[data-prod-row="keycloak"]').cuon >= 1); assert.equal(doc.activeElement, $(r2, '[data-prod-row="keycloak"] [data-prod-check]'));
  JIG.setup.moO('setup:prod:jenkins'); await ngat();
  assert.equal(doc.activeElement, $(r2, '[data-prod-row="jenkins"] [data-prod-fix]'));
});

test('AC-365 dòng lỗi: ! + ly_do bằng chữ (không chỉ tooltip), nút sửa đúng nguồn: Edit token, Sign in AWS, Edit login; Edit token focus ô của phần PROD', async () => {
  await settle();
  const m = PA_CFM({ jenkins: 'het_phien', argo: 'thieu', aws: 'het_phien', keycloak: 'loi' }, { aws: { ly_do: 'AWS SSO session for aeh-prod-saas expired.' }, keycloak: { ly_do: 'Keycloak PROD login failed.' } });
  const { root, doc, w } = await mountJig(m, { hash: '#setup/connections' });
  const row = (n) => $(root, `[data-prod-row="${n}"]`);
  assert.equal(txt($(row('jenkins'), '[data-pa-msg]')), 'Token rejected (HTTP 401). Paste a new one.');
  assert.ok(!$(row('jenkins'), '[data-pa-msg]').getAttribute('title') && !$(row('jenkins'), '[data-pa-msg]').getAttribute('data-tip'), 'lý do là chữ trên dòng');
  assert.equal(txt($(row('aws'), '[data-pa-msg]')), 'AWS SSO session for aeh-prod-saas expired.');
  assert.deepEqual(['jenkins', 'argo', 'aws', 'keycloak'].map((n) => txt($(row(n), '[data-prod-fix]'))), ['Edit token', 'Edit token', 'Sign in AWS', 'Edit login']);
  assert.ok(row('jenkins').classList.contains('bad'));
  assert.equal(txt($(row('jenkins'), 'b')), 'Jenkins PROD token');
  assert.match(txt($(root, '[data-prod-box] .st-pa-head')), /PROD access.*Status only\. Jig does not hold a PROD session\..*0\/4 ready/);
  click($(row('jenkins'), '[data-prod-fix]')); await ngat();
  assert.equal(doc.activeElement, $(root, '[data-u="jenkins:prod"] [data-uid]'), 'Jenkins chưa có User ID: focus ô User ID');
  click($(row('keycloak'), '[data-prod-fix]')); await ngat();
  assert.equal(w.location.hash, 'api/keycloak', 'Keycloak: mở ngăn kéo Keycloak của màn API (AC-387)');
  // khong_dung: chữ mờ ly_do theo nguồn (AC-419), không nút
  const { root: r2 } = await mountJig(PA_CFM({ jenkins: 'san_sang', argo: 'san_sang', aws: 'san_sang' }), { hash: '#setup/connections' });
  assert.equal(txt($(r2, '[data-prod-row="keycloak"] [data-pa-msg]')), 'No Keycloak PROD settings in API.'); assert.ok(!$(r2, '[data-prod-row="keycloak"] button'));
  assert.equal(txt($(r2, '[data-prod-row="jenkins"] [data-pa-msg]')), 'jenkins-ops', 'dòng tốt: ✓ + danh tính');
});

// AC-417 (FR-245): G5 đặt sau khối AC-365 (dùng PA_CFM, settle); hộp PROD access dựng ở đây không chen vào nhịp giả của AC-456
test('AC-417 G5: mã trang Setup không còn gọi du-an/prod; nút sửa Keycloak «Edit login» mở #api/keycloak', async () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../trang/setup.js'), 'utf8');
  assert.ok(!src.includes('du-an/prod'), 'setup.js còn chuỗi du-an/prod');
  await settle();
  const { root, w } = await mountJig(PA_CFM({ jenkins: 'san_sang', argo: 'san_sang', aws: 'san_sang', keycloak: 'loi' }, { keycloak: { ly_do: 'Keycloak PROD login failed.' } }), { hash: '#setup/connections' });
  const fix = $(root, '[data-prod-row="keycloak"] [data-prod-fix]');
  assert.equal(txt(fix), 'Edit login');
  click(fix); await ngat();
  assert.equal(w.location.hash, 'api/keycloak');
});

test('AC-365 Test and save token Jenkins PROD: dòng jenkins chuyển «Checking access…» ngay; chữ đang gõ ở ô token NON-PROD còn nguyên', async () => {
  const m = PA_CFM({ jenkins: 'het_phien', argo: 'san_sang', aws: 'san_sang', keycloak: 'chua_kiem' });
  let release; const after = PA_CFM({ jenkins: 'dang_kiem', argo: 'san_sang', aws: 'san_sang', keycloak: 'chua_kiem' });
  const { root, w } = await mountJig(m, { hash: '#setup/connections', routes: { 'POST /setup/ket-noi/token': () => new Promise((r) => { release = r; }), 'GET /setup/prod': () => after.prod_access } });
  const np = $(root, '[data-u="jenkins:np"] [data-t]'); await type(np, 'np-token-dang-go-1234');
  const part = $(root, '[data-u="jenkins:prod"]');
  await type($(part, '[data-uid]'), 'lantt'); await type($(part, '[data-t]'), '11a8c0ffee11a8c0ffee4e02');
  click($(part, '[data-token-save]')); await ngat();
  assert.equal($(root, '[data-prod-row="jenkins"]').dataset.tt, 'dang_kiem', 'đang lưu: dòng kiểm lại ngay');
  assert.equal(txt($(root, '[data-prod-row="jenkins"] [data-pa-msg]')), 'Checking access…');
  release({ ok: true, m: after }); await ngat(12);
  assert.deepEqual(posts(w, '/setup/ket-noi/token').map((c) => c.body.u), ['jenkins:prod']);
  assert.equal($(root, '[data-prod-row="jenkins"]').dataset.tt, 'dang_kiem', 'ảnh của cầu sau khi lưu');
  assert.equal($(root, '[data-u="jenkins:np"] [data-t]').value, 'np-token-dang-go-1234', 'ô NON-PROD giữ chữ');
});

test('AC-365 còn dòng dang_kiem: trang hỏi lại GET /setup/prod mỗi nhịp, thôi khi hết dang_kiem; mãi dang_kiem thì dừng sau 30 s', async () => {
  const m = PA_CFM({ jenkins: 'dang_kiem', argo: 'san_sang', aws: 'san_sang', keycloak: 'chua_kiem' });
  let n = 0;
  const { root, w } = await fastTimers(async () => {
    const r = await mountJig(m, { hash: '#setup/connections', routes: { 'GET /setup/prod': () => { n++; return paFx({ jenkins: n < 3 ? 'dang_kiem' : 'san_sang', argo: 'san_sang', aws: 'san_sang', keycloak: 'chua_kiem' }); } } });
    await until(() => $(r.root, '[data-prod-row="jenkins"]').dataset.tt === 'san_sang');
    await until(() => false, 30);
    return r;
  });
  assert.equal(n, 3, 'hết dang_kiem thì thôi hỏi'); assert.equal(txt($(root, '[data-prod-row="jenkins"] [data-pa-msg]')), 'jenkins-ops'); void w;
  // mãi dang_kiem: dừng khi quá 30 s
  let k = 0; const now = Date.now; let t = now();
  Date.now = () => t;
  try {
    await fastTimers(async () => {
      const r = await mountJig(m, { hash: '#setup/connections', routes: { 'GET /setup/prod': () => { k++; t += 2000; return m.prod_access; } } });
      await until(() => false, 200); void r;
    });
  } finally { Date.now = now; }
  assert.ok(k >= 14 && k <= 16, `30 s / 2 s ≈ 15 lần, được ${k}`);
});

test('AC-365 mã trang không còn phiên PROD: không câu nút đăng nhập PROD cũ trong man/setup/, không ppDangNhap, argoSess, vePhien, khối .st-prod ở trang', () => {
  const fs = require('node:fs'), path = require('node:path'), G = path.resolve(__dirname, '..');
  const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === '__pycache__' ? [] : e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]));
  const bad = 'Sign in to ' + 'PROD';
  assert.deepEqual(files(G).filter((f) => fs.readFileSync(f, 'utf8').includes(bad)).map((f) => path.relative(G, f)), []);
  const trang = fs.readdirSync(path.join(G, 'trang')).filter((f) => /\.(js|html)$/.test(f)).map((f) => fs.readFileSync(path.join(G, 'trang', f), 'utf8')).join('\n');
  for (const s of ['ppDangNhap', 'argoSess', 'vePhien', 'st-prod', 'data-argo-prod', 'Separate sign-in', 'still need a PROD sign-in']) assert.ok(!trang.includes(s), s);
});

test('AC-463: Change code nhận mã 1..200 ký tự: không ngưỡng 10, không thước, Save mở khi hai ô khớp và có mã cũ; rỗng, lệch, >200, thiếu mã cũ thì khoá', async () => {
  const { root, doc, w } = await mountJig(fx(), { hash: '#setup/security', routes: { 'POST /cai-dat/ma': () => ({ ok: true }) } });
  click($(root, '[data-code-change]')); await ngat();
  const md = modal(doc), save = [...$$(md, '.modal-foot .btn')].pop();
  const [c0, c1, c2] = ['[data-c0]', '[data-c1]', '[data-c2]'].map((s) => $(md, s));
  assert.equal(txt(save), 'Save code');
  assert.deepEqual([...$$(md, '.st-field label')].map(txt), ['Current code', 'New code', 'Repeat']);
  assert.ok(!$(md, '.st-meter'), 'không còn thước độ mạnh');
  assert.ok(!/10 or more|more characters/.test(md.innerHTML));
  assert.ok(save.disabled, 'ô rỗng: khoá');
  await type(c1, '1'); await type(c2, '1');
  assert.ok(save.disabled, 'thiếu mã cũ: khoá');
  await type(c0, 'old');
  assert.ok(!save.disabled, 'mã 1 ký tự, hai ô khớp, có mã cũ: mở');
  assert.equal(txt($(md, '[data-cmsg]')), '');
  await type(c2, '2');
  assert.ok(save.disabled); assert.equal(txt($(md, '[data-cmsg]')), 'Codes do not match.');
  const big = 'x'.repeat(201); await type(c1, big); await type(c2, big);
  assert.ok(save.disabled, '201 ký tự: khoá'); assert.equal(txt($(md, '[data-cmsg]')), 'Use 1 to 200 characters.');
  const top = 'x'.repeat(200); await type(c1, top); await type(c2, top);
  assert.ok(!save.disabled, '200 ký tự: mở');
  await type(c1, '1'); await type(c2, '1');
  click(save); await ngat(10);
  assert.deepEqual(posts(w, '/cai-dat/ma').map((c) => c.body), [{ moi: '1', cu: 'old' }]);
});

// ── AC-419 (FR-243, FR-246, D-80): Connections và General theo URL PROD, không theo «workspace có PROD» ──
// EduAI (fx mặc định): Project không khai PROD, aws_env không có PROD; Jenkins PROD có URL, Argo PROD không
test('AC-419 H1–H4: phần PROD theo URL (không mờ, ô token bật, tính vào x/y); hộp PROD access câu none mới; chip PROD ở General; khong_dung hiện ly_do', async () => {
  const base = fx(), noUrl = (m) => ({ ...m, addr: { ...m.addr, 'general.ep.jenkins.prod': { ...m.addr['general.ep.jenkins.prod'], url: '' } } });
  // H1
  const { root } = await mountJig(fx({ prod_access: paFx({ jenkins: 'thieu' }) }), { hash: '#setup/connections' });
  assert.deepEqual(base.du_an_ds.filter((p) => base.ws.dang.du_an.includes(p.ma)).flatMap((p) => p.envs).filter((e) => e === 'PROD'), [], 'tiền đề: Project của workspace không khai PROD');
  const jp = $(root, '[data-u="jenkins:prod"]');
  assert.ok(!jp.classList.contains('off'), 'H1: có URL Jenkins PROD thì phần PROD không mờ');
  assert.ok(!$(jp, '[data-t]').disabled, 'H1: ô token PROD bật');
  assert.ok($(root, '[data-u="argo:prod"]').classList.contains('off'), 'H1: Argo PROD không URL thì mờ');
  assert.equal(txt($(root, '[data-health]')), '10/14 ready', 'H1: Jenkins PROD có URL được tính');
  // H4: dòng khong_dung hiện ly_do theo nguồn
  assert.equal(txt($(root, '[data-prod-row="argo"] [data-pa-msg]')), 'No Argo CD PROD address. Add it in Setup › General.');
  assert.ok(!/Not used in/.test(txt($(root, '[data-prod-box]'))), 'H4: không còn «Not used in <ws>»');
  assert.ok(!$(root, '[data-pa-none]'));
  // mỗi lần mountJig dựng lại cùng #view: đo xong root cũ rồi mới dựng tiếp
  const m0 = await mountJig(noUrl(fx()));
  assert.equal(txt($(m0.root, '[data-health]')), '10/13 ready', 'H1: không URL PROD thì không tính');
  // H2: không URL, không profile: cả bốn co false
  const m2 = await mountJig(noUrl(fx({ prod_access: paFx() })), { hash: '#setup/connections' });
  assert.equal(txt($(m2.root, '[data-pa-none]')), PA_NONE, 'H2');
  // H3: chip PROD ở «PROD address is used by» (General)
  const g = await mountJig(fx());
  assert.deepEqual([...$$(g.root, '.st-ep-use')].map((u) => [...u.children].map(txt).join(' ')).pop(), 'PROD address is used by PROD', 'H3');
});

// ── AC-661 (PRD theme Storm 2026-12-15, D-S12, M-ST20): công tắc Rain, Lightning ──
test('AC-661 D-S12: hàng Rain (mặc định bật) và Lightning (mặc định tắt) chỉ có khi đang dùng Storm (D-L7); ghi rain/lightning qua lookSet, giữ khoá khác, không gửi app, không qua Save', async () => {
  const m = fx({ themes: [{ id: 'midnight' }, { id: 'frost' }, { id: 'storm' }] });
  const { doc, w, JIG } = await mountJig(m, { hash: '#setup/appearance' });
  JIG.setTheme = (id) => { const g = JSON.parse(w.kho['jig-giao-dien'] || '{}'); g.ten_theme = id; w.kho['jig-giao-dien'] = JSON.stringify(g); return true; };
  w.kho['jig-giao-dien'] = '{}';
  const posted = []; w.webkit = { messageHandlers: { giaoDien: { postMessage: (x) => posted.push(x) } } };
  let r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  const gd = () => JSON.parse(w.kho['jig-giao-dien'] || '{}'), rain = () => $(r, '[data-rain]'), set = () => $(r, '[data-set]'), snow = () => $(r, '[data-snow]');
  // Midnight, Frost: không có hàng nào của Storm
  assert.equal(rain(), null, 'Midnight: không có hàng Rain'); assert.equal(set(), null);
  await chonTheme(r, 'frost');
  assert.deepEqual(hangTheme(r), ['Snowfall', 'Settled snow'], 'Frost: chỉ hàng của Frost');
  // Storm: ba hàng của mình, tại chỗ (không vẽ lại pane), không khoá; lớp và câu khớp M-ST20
  const pane = $(r, '.st-pane');
  await chonTheme(r, 'storm');
  assert.equal($(r, '.st-pane'), pane, 'không vẽ lại pane');
  assert.deepEqual(hangTheme(r), ['Rain', 'Lightning', 'Time between strikes']); assert.equal(snow(), null, 'hàng của Frost không hiện ở Storm');
  assert.ok($(r, 'label.st-opt.st-rain[data-rain-row] input.switch[data-rain]')); assert.ok($(r, 'label.st-opt.st-lightning[data-set-row] input.switch[data-set]'));
  assert.equal(txt($(r, '[data-rain-row] small')), 'Rain falls behind the cards. Stops when Motion is Calm.');
  assert.equal(txt($(r, '[data-set-row] small')), 'Lightning flickers behind the cards now and then. Stops when Motion is Calm.');
  assert.equal(rain().checked, true, 'rain mặc định bật'); assert.equal(set().checked, false, 'lightning mặc định tắt'); assert.deepEqual(xemTruoc(r), ['storm', 'set']);
  assert.equal(rain().disabled, false); assert.equal(set().disabled, false, 'Storm: mở');
  assert.equal($(r, '[data-rain-row] [data-tip]'), null); assert.equal($(r, '[data-set-row] [data-tip]'), null);
  // Calm không khoá
  const calm = $(r, 'input[name="motion"][value="calm"]'); calm.checked = true; calm.onchange(); await ngat();
  assert.equal(rain().disabled, false); assert.equal(set().disabled, false, 'Calm không khoá');
  // falsifier: bật Lightning → đổi Text size → tắt Rain → mount lại
  const n0 = posted.length, s0 = gd().snow;
  set().checked = true; set().onchange(); await ngat();
  assert.equal(gd().lightning, true); assert.ok(toasts(doc).includes('Lightning on'));
  const lg = $(r, 'input[name="size"][value="lg"]'); lg.checked = true; lg.onchange(); await ngat();
  const nSize = posted.length - n0; // Text size gửi app (co); rain/lightning thì không
  rain().checked = false; rain().onchange(); await ngat();
  assert.equal(gd().rain, false); assert.ok(toasts(doc).includes('Rain off'));
  assert.equal(gd().lightning, true, 'đổi khoá khác giữ lightning'); assert.equal(gd().snow, s0, 'snow không đổi theo'); assert.equal(gd().ten_theme, 'storm'); assert.equal(gd().motion, 'calm');
  rain().checked = true; rain().onchange(); set().checked = false; set().onchange(); set().checked = true; set().onchange(); await ngat();
  assert.equal(posted.length - n0, nSize, 'rain/lightning không gửi app');
  assert.ok(toasts(doc).includes('Rain on') && toasts(doc).includes('Lightning off'));
  assert.equal(w.calls.filter((c) => c.m === 'POST /setup/luu').length, 0, 'không qua Save');
  w.kho['jig-giao-dien'] = JSON.stringify({ ...gd(), rain: false });
  r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  assert.equal(set().checked, true, 'mount lại: Lightning giữ bật'); assert.equal(rain().checked, false, 'mount lại: Rain giữ tắt'); assert.equal(set().disabled, false);
  // cửa sổ khác: jig-theme với rain/lightning không liệt kê được → cập nhật tại chỗ
  const det = { theme: 'storm', snow: true, motion: 'full', doi: false };
  Object.defineProperties(det, { rain: { value: true }, lightning: { value: false } });
  const ev = new w.CustomEvent('jig-theme', { detail: det }); // listener của các lần mount trước (ca khác) có thể ném trong DOM giả: gọi từng cái
  (w.nghe['jig-theme'] || []).slice().forEach((f) => { try { f(ev); } catch { /* mount cũ */ } }); await ngat();
  assert.equal(rain().checked, true); assert.equal(set().checked, false, 'đọc thẳng e.detail.lightning');
  assert.deepEqual(xemTruoc(r), ['storm', 'set'], 'xem trước đổi theo');
  // về Midnight rồi trở lại: hàng biến mất, giá trị trong kho không mất
  const k0 = gd(); await chonTheme(r, 'midnight');
  assert.equal(rain(), null); assert.deepEqual({ ...gd(), ten_theme: 'storm' }, { ...k0, theme: 'dark' }, 'chỉ theme đổi');
  await chonTheme(r, 'storm'); assert.equal(rain().checked, false); assert.equal(set().checked, true, 'quay lại Storm: đúng giá trị đã lưu');
  JIG.setTheme = undefined; w.webkit = undefined; w.kho['jig-giao-dien'] = '{}';
});

// AC-661 (D-S17): ui/theme/*.css ghép vào mọi trang ở @layer theme, thắng @layer man của Setup. Lớp hàng Setup trùng lớp trang trí của theme
// (vd .st-set là lớp sét của shell, storm.css ẩn khi Lightning tắt / Calm / theme khác) thì hàng biến mất. Kiểm tĩnh vì DOM giả không chạy CSS.
test('AC-661 D-S17: lớp hàng .st-opt và khung xem trước của Setup không trùng lớp nào ui/theme/*.css nhắm tới; hàng Lightning mang .st-lightning, không .st-set', async () => {
  const fs = require('node:fs'), path = require('node:path'), G = path.resolve(__dirname, '..'), R = path.resolve(G, '../..');
  const js = fs.readFileSync(path.join(G, 'trang/setup.js'), 'utf8');
  const lop = new Set();
  for (const m of js.matchAll(/class="st-opt ([^"$]+)"/g)) m[1].split(/\s+/).forEach((c) => c && lop.add(c));
  for (const m of js.matchAll(/optRow\('([^']+)'/g)) lop.add(m[1]);
  for (const m of js.matchAll(/\bst-(?:pv|look|nghi|th)-[a-z]+/g)) lop.add(m[0]); // D-L7: khung xem trước, khối nhắc nghỉ
  for (const c of ['st-snow', 'st-dong', 'st-rain', 'st-lightning', 'st-set-gap', 'st-tuy', 'st-pv-rain', 'st-pv-hoa']) assert.ok(lop.has(c), `thu được lớp hàng ${c}`);
  assert.ok(!lop.has('st-set'), 'falsifier: hàng Lightning còn lớp st-set (lớp sét của shell)');
  const T = path.join(R, 'ui/theme'), css = fs.readdirSync(T).filter((f) => f.endsWith('.css'));
  assert.ok(css.includes('storm.css'), 'có ui/theme/storm.css');
  const trung = [];
  for (const f of css) {
    const src = fs.readFileSync(path.join(T, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const c of lop) if (new RegExp(`\\.${c}(?![\\w-])`).test(src)) trung.push(`${f}: .${c}`);
  }
  assert.deepEqual(trung, [], 'falsifier: theme CSS nhắm lớp hàng Setup (vd storm.css .st-set display:none làm hàng Lightning cao 0)');
  // hàng Lightning ở Storm mang lớp mới
  const m = fx({ themes: [{ id: 'midnight' }, { id: 'frost' }, { id: 'storm' }] });
  const { w } = await mountJig(m, { hash: '#setup/appearance' });
  w.kho['jig-giao-dien'] = JSON.stringify({ ten_theme: 'storm', lightning: false });
  const row = $((await mountJig(m, { hash: '#setup/appearance' })).root, '[data-set-row]');
  assert.ok(row && /\bst-lightning\b/.test(row.className) && !/\bst-set\b/.test(row.className), 'hàng Lightning .st-lightning');
  w.kho['jig-giao-dien'] = '{}';
});

// ── AC-671 (PRD Frost tuyết đọng 2026-12-15, D-T12, FR-309, M-ST21): công tắc Settled snow ──
test('AC-671 D-T12: hàng «Settled snow» ngay sau Snowfall (mặc định tắt, chỉ true mới bật); chỉ có khi đang dùng Frost (D-L7); Snowfall tắt thì khoá tại chỗ «Turn on Snowfall first»; ghi snow_dong qua lookSet, giữ khoá khác, không gửi app, không qua Save; cập nhật qua jig-theme; giá trị giữ khi đổi theme', async () => {
  const m = fx({ themes: [{ id: 'midnight' }, { id: 'frost' }, { id: 'storm' }] });
  const { doc, w, JIG } = await mountJig(m, { hash: '#setup/appearance' });
  JIG.setTheme = (id) => { const g = JSON.parse(w.kho['jig-giao-dien'] || '{}'); g.ten_theme = id; w.kho['jig-giao-dien'] = JSON.stringify(g); return true; };
  const posted = []; w.webkit = { messageHandlers: { giaoDien: { postMessage: (x) => posted.push(x) } } };
  w.kho['jig-giao-dien'] = '{}';
  let r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  const gd = () => JSON.parse(w.kho['jig-giao-dien'] || '{}'), dong = () => $(r, '[data-dong]'), snow = () => $(r, '[data-snow]');
  const tip = () => { const t = $(r, '[data-dong-row] [data-tipw]'); return t ? t.getAttribute('data-tip') : 'không có data-tipw'; };
  // Midnight, Storm: không có hàng
  assert.equal(dong(), null, 'Midnight: không có hàng'); await chonTheme(r, 'storm'); assert.equal(dong(), null, 'Storm: không có hàng');
  // Frost: ngay sau Snowfall; anatomy và câu khớp M-ST21; kho {}: tắt (trùng gdSua của AC-670), mở vì Snowfall mặc định bật
  const pane = $(r, '.st-pane');
  await chonTheme(r, 'frost');
  assert.equal($(r, '.st-pane'), pane, 'không vẽ lại pane'); assert.deepEqual(hangTheme(r), ['Snowfall', 'Settled snow'], 'ngay sau Snowfall');
  assert.ok($(r, 'label.st-opt.st-dong[data-dong-row] input.switch[data-dong]'));
  assert.equal(dong().getAttribute('aria-label'), 'Settled snow');
  assert.equal(txt($(r, '[data-dong-row] small')), 'Snow builds up along the bottom edge over 15 minutes. Stops when Motion is Calm.');
  assert.equal(dong().checked, false, 'mặc định tắt'); assert.equal(dong().disabled, false, 'Frost + Snowfall: mở'); assert.equal(tip(), null);
  // tắt Snowfall ngay trong Setup: khoá tại chỗ, «Turn on Snowfall first»; bật lại thì mở
  snow().checked = false; snow().onchange(); await ngat();
  assert.equal($(r, '.st-pane'), pane); assert.ok(dong().disabled, 'Snowfall tắt: khoá tại chỗ'); assert.equal(tip(), 'Turn on Snowfall first');
  snow().checked = true; snow().onchange(); await ngat();
  assert.equal(dong().disabled, false); assert.equal(tip(), null);
  // Calm không khoá
  const calm = $(r, 'input[name="motion"][value="calm"]'); calm.checked = true; calm.onchange(); await ngat();
  assert.equal(dong().disabled, false, 'Calm không khoá');
  // bấm: ghi snow_dong bool, giữ khoá khác, không gửi app, không qua Save
  const lg = $(r, 'input[name="size"][value="lg"]'); lg.checked = true; lg.onchange(); await ngat();
  const n0 = posted.length, k0 = gd();
  dong().checked = true; dong().onchange(); await ngat();
  assert.equal(gd().snow_dong, true); assert.ok(toasts(doc).includes('Settled snow on'));
  assert.deepEqual({ ...gd(), snow_dong: undefined }, { ...k0, snow_dong: undefined }, 'giữ khoá khác (co, snow, ten_theme, motion)');
  assert.equal(gd().ten_theme, 'frost'); assert.equal(gd().snow, true); assert.equal(gd().motion, 'calm'); assert.ok(gd().co);
  dong().checked = false; dong().onchange(); await ngat();
  assert.equal(gd().snow_dong, false); assert.ok(toasts(doc).includes('Settled snow off'));
  assert.equal(posted.length, n0, 'snow_dong không gửi app');
  assert.equal(w.calls.filter((c) => c.m === 'POST /setup/luu').length, 0, 'không qua Save');
  // đổi theme: hàng biến mất, giá trị giữ
  dong().checked = true; dong().onchange(); await ngat();
  await chonTheme(r, 'midnight'); assert.equal(dong(), null); assert.equal(gd().snow_dong, true, 'giữ giá trị đã chọn');
  await chonTheme(r, 'frost'); assert.equal(dong().checked, true, 'quay lại Frost: đúng giá trị');
  // mount lại: giá trị không phải true thì tắt; Snowfall tắt thì khoá
  w.kho['jig-giao-dien'] = JSON.stringify({ ten_theme: 'frost', snow_dong: 1 });
  r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  assert.equal(dong().checked, false, 'snow_dong 1 không phải true'); assert.equal(dong().disabled, false);
  w.kho['jig-giao-dien'] = JSON.stringify({ ten_theme: 'frost', snow: false, snow_dong: true });
  r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  assert.equal(dong().checked, true); assert.ok(dong().disabled); assert.equal(tip(), 'Turn on Snowfall first');
  // cửa sổ khác: jig-theme cập nhật tại chỗ (listener của mount cũ có thể ném trong DOM giả: gọi từng cái)
  const phat = async (det) => { const ev = new w.CustomEvent('jig-theme', { detail: det }); (w.nghe['jig-theme'] || []).slice().forEach((f) => { try { f(ev); } catch { /* mount cũ */ } }); await ngat(); };
  w.kho['jig-giao-dien'] = JSON.stringify({ ten_theme: 'frost', snow: true });
  r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  assert.equal(dong().checked, false); assert.equal(dong().disabled, false);
  await phat({ theme: 'frost', snow: true, snow_dong: true, motion: 'full', doi: false });
  assert.equal(dong().checked, true, 'đọc e.detail.snow_dong'); assert.equal(dong().disabled, false);
  await phat({ theme: 'frost', snow: false, snow_dong: true, motion: 'full', doi: false });
  assert.ok(dong().disabled, 'detail snow:false: khoá tại chỗ'); assert.equal(tip(), 'Turn on Snowfall first');
  JIG.setTheme = undefined; w.webkit = undefined; w.kho['jig-giao-dien'] = '{}';
});

// ── AC-662 (PRD theme Storm 2026-12-15, D-S5, D-S16, M-ST20): giây giữa hai cú sét ──
test('AC-662 D-S5: hàng «Time between strikes» dưới Lightning, ô «Every [25] to [60] seconds»; ghi khi change, làm tròn, kẹp 5–600, min > max đổi chỗ, rỗng/«abc» không ghi; chỉ có khi đang dùng Storm (D-L7), khoá khi Lightning tắt; cập nhật tại chỗ qua jig-theme', async () => {
  const m = fx({ themes: [{ id: 'midnight' }, { id: 'frost' }, { id: 'storm' }] });
  const { doc, w, JIG } = await mountJig(m, { hash: '#setup/appearance' });
  JIG.setTheme = (id) => { const g = JSON.parse(w.kho['jig-giao-dien'] || '{}'); g.ten_theme = id; w.kho['jig-giao-dien'] = JSON.stringify(g); return true; };
  const posted = []; w.webkit = { messageHandlers: { giaoDien: { postMessage: (x) => posted.push(x) } } };
  w.kho['jig-giao-dien'] = '{}';
  let r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  const gd = () => JSON.parse(w.kho['jig-giao-dien'] || '{}'), lo = () => $(r, '[data-gap="set_min"]'), hi = () => $(r, '[data-gap="set_max"]'), set = () => $(r, '[data-set]');
  const tip = () => { const t = $(r, '[data-set-gap] [data-tipw]'); return t ? t.getAttribute('data-tip') : 'không có data-tipw'; };
  const put = async (i, v) => { i.value = v; i.onchange(); await ngat(); };
  // Midnight: không có hàng. Storm: anatomy và câu chữ khớp M-ST20; hàng nằm ngay sau Lightning
  assert.equal(lo(), null, 'Midnight: không có hàng'); await chonTheme(r, 'storm');
  const row = $(r, 'div.st-opt.st-set-gap[data-set-gap]'); assert.ok(row, 'có div.st-opt.st-set-gap[data-set-gap]');
  assert.equal(row.previousElementSibling && row.previousElementSibling.getAttribute('data-set-row') !== null, true, 'ngay dưới Lightning');
  assert.equal(txt($(row, 'b')), 'Time between strikes');
  assert.equal(txt($(row, 'small')), 'A random gap between the two values, 5 to 600 seconds.');
  assert.deepEqual([...$$(row, '.st-gap>span')].map(txt), ['Every', 'to', 'seconds']);
  for (const i of [lo(), hi()]) {
    assert.ok(i.matches ? i.matches('input.input') : i.classList.contains('input'));
    assert.deepEqual(['type', 'min', 'max', 'step'].map((a) => i.getAttribute(a)), ['number', '5', '600', '1']);
  }
  // kho {}: 25/60; Storm nhưng Lightning tắt: khoá
  assert.equal(lo().value, '25'); assert.equal(hi().value, '60');
  assert.ok(lo().disabled && hi().disabled, 'Lightning tắt: khoá'); assert.equal(tip(), 'Turn on Lightning first');
  // bật Lightning: mở tại chỗ
  const pane = $(r, '.st-pane');
  set().checked = true; set().onchange(); await ngat();
  assert.equal($(r, '.st-pane'), pane, 'không vẽ lại pane');
  assert.equal(lo().disabled, false); assert.equal(hi().disabled, false, 'Lightning bật + Storm: mở'); assert.equal(tip(), null);
  const n0 = posted.length, nLuu = w.calls.filter((c) => c.m === 'POST /setup/luu').length;
  // falsifier: nhập 3 → lưu 5; nhập 700 → lưu 600; số lẻ làm tròn
  await put(lo(), '3'); assert.equal(gd().set_min, 5, 'kẹp dưới'); assert.equal(lo().value, '5');
  await put(hi(), '700'); assert.equal(gd().set_max, 600, 'kẹp trên'); assert.equal(hi().value, '600');
  await put(lo(), '30.4'); assert.equal(gd().set_min, 30, 'làm tròn');
  await put(hi(), '89.6'); assert.equal(gd().set_max, 90);
  assert.ok(toasts(doc).includes('Lightning every 30–90 s'), 'toast mang giá trị đã lưu');
  // rỗng, «abc»: không ghi, ô trả giá trị cũ
  const k0 = w.kho['jig-giao-dien'];
  await put(lo(), ''); assert.equal(w.kho['jig-giao-dien'], k0, 'rỗng không ghi'); assert.equal(lo().value, '30');
  await put(hi(), 'abc'); assert.equal(w.kho['jig-giao-dien'], k0, '«abc» không ghi'); assert.equal(hi().value, '90');
  assert.ok(Number.isInteger(gd().set_min) && Number.isInteger(gd().set_max), 'không NaN/null');
  // min > max: ghi đổi chỗ, cả hai ô hiện giá trị đã đổi
  await put(lo(), '120');
  assert.equal(gd().set_min, 90); assert.equal(gd().set_max, 120, 'đổi chỗ');
  assert.equal(lo().value, '90'); assert.equal(hi().value, '120', 'cả hai ô đổi theo');
  assert.ok(toasts(doc).includes('Lightning every 90–120 s'));
  await put(hi(), '40');
  assert.deepEqual([gd().set_min, gd().set_max, lo().value, hi().value], [40, 90, '40', '90']);
  // ghi qua lookSet: giữ khoá khác, không gửi app, không qua Save
  assert.equal(gd().lightning, true, 'giữ lightning'); assert.equal(gd().ten_theme, 'storm');
  assert.equal(posted.length, n0, 'set_* không gửi app');
  assert.equal(w.calls.filter((c) => c.m === 'POST /setup/luu').length, nLuu, 'không qua Save');
  // tắt Lightning: khoá lại tại chỗ
  set().checked = false; set().onchange(); await ngat();
  assert.ok(lo().disabled && hi().disabled); assert.equal(tip(), 'Turn on Lightning first');
  assert.deepEqual([gd().set_min, gd().set_max], [40, 90], 'tắt Lightning giữ set_*');
  // kho tay ngoài khoảng: ô hiện giá trị kẹp (và đổi chỗ), không ghi lại
  w.kho['jig-giao-dien'] = JSON.stringify({ ...gd(), lightning: true, set_min: 1, set_max: 9999 });
  const k1 = w.kho['jig-giao-dien'];
  r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  assert.equal(lo().value, '5'); assert.equal(hi().value, '600'); assert.equal(w.kho['jig-giao-dien'], k1, 'chỉ đọc thì không ghi');
  w.kho['jig-giao-dien'] = JSON.stringify({ ...gd(), set_min: 200, set_max: 50 });
  r = (await mountJig(m, { hash: '#setup/appearance' })).root;
  assert.equal(lo().value, '50'); assert.equal(hi().value, '200');
  // cửa sổ khác: jig-theme mang set_min/set_max không liệt kê → cập nhật tại chỗ
  const det = { theme: 'storm', snow: true, motion: 'full', doi: false };
  Object.defineProperties(det, { rain: { value: true }, lightning: { value: true }, set_min: { value: 15 }, set_max: { value: 45 } });
  const ev = new w.CustomEvent('jig-theme', { detail: det });
  (w.nghe['jig-theme'] || []).slice().forEach((f) => { try { f(ev); } catch { /* mount cũ */ } }); await ngat();
  assert.equal(lo().value, '15'); assert.equal(hi().value, '45', 'đọc thẳng e.detail.set_min/set_max');
  // về Midnight rồi trở lại: hàng biến mất, giây đã lưu còn
  const k2 = gd(); await chonTheme(r, 'midnight'); assert.equal(lo(), null);
  assert.deepEqual([gd().set_min, gd().set_max], [k2.set_min, k2.set_max]); await chonTheme(r, 'storm'); assert.deepEqual([lo().value, hi().value], ['50', '200']);
  JIG.setTheme = undefined; w.webkit = undefined; w.kho['jig-giao-dien'] = '{}';
});

// ── D-L7, D-L6, C-L1..C-L5 (PRD theme Lunar 2026-12-23): một ô chọn theme, xem trước, tuỳ chọn riêng từng theme; Lunar có sáu công tắc trang trí và nhắc nghỉ ──
const BON = [{ id: 'midnight' }, { id: 'frost' }, { id: 'storm' }, { id: 'lunar' }];
const TET_HANG = ['Fairy lights', 'Kumquat and pine trees', 'Bánh chưng, gifts and lì xì', 'Background fireworks', 'Falling peach petals', 'Button shimmer'];
// JIG_THEME thật của ui/theme-dau.js (chỗ duy nhất biết mặc định, C-L2), đọc kho của w
function themeDau(w) {
  const vm = require('node:vm'), src = require('node:fs').readFileSync(require('node:path').resolve(__dirname, '../../../ui/theme-dau.js'), 'utf8').replaceAll('__THEMES__', JSON.stringify(BON.map((t) => t.id)));
  const W = { localStorage: w.localStorage, addEventListener() {}, dispatchEvent() {}, matchMedia: () => ({ matches: false }) }, d = w.document.createElement('html');
  vm.runInNewContext(src, { window: W, document: { documentElement: d, hidden: false }, CustomEvent: class {}, setTimeout, clearTimeout });
  return W.JIG_THEME;
}
async function mountTheme(gd = {}, { dau = true } = {}) {
  const m = fx({ themes: BON }), { w, doc, JIG } = await mountJig(m, { hash: '#setup/appearance' });
  JIG.setTheme = (id) => { const g = JSON.parse(w.kho['jig-giao-dien'] || '{}'); g.ten_theme = id; w.kho['jig-giao-dien'] = JSON.stringify(g); return true; };
  w.kho['jig-giao-dien'] = JSON.stringify(gd); w.nghe['jig-theme'] = [];
  if (dau) w.JIG_THEME = themeDau(w); else delete w.JIG_THEME;
  const { root } = await mountJig(m, { hash: '#setup/appearance' });
  return { r: root, w, doc, gd: () => JSON.parse(w.kho['jig-giao-dien'] || '{}'), don: () => { JIG.setTheme = undefined; delete w.JIG_THEME; delete w.jigNghiThu; w.kho['jig-giao-dien'] = '{}'; },
    phat: async (detail) => { const e = new w.CustomEvent('jig-theme', { detail }); w.nghe['jig-theme'].slice().forEach((f) => { try { f(e); } catch (x) { if (!/outerHTML/.test(x.message)) throw x; } }); await ngat(); } }; // DOM giả không gán được outerHTML (logoLai, chạy sau themeMark)
}
const gat = async (i, v) => { i.checked = v; i.onchange(); await ngat(); };
const nhap = async (i, v) => { i.value = v; i.onchange(); await ngat(); };

test('D-L7: tuỳ chọn chỉ hiện khi dùng theme đó (Midnight ẩn cả khối), tiêu đề khối theo theme; hàng chung ở lại «Text and motion»; đổi qua lại không mất giá trị theme khác', async () => {
  const luu = { co: 110, snow: false, snow_dong: true, rain: false, lightning: true, set_min: 7, set_max: 9, tet: { den: false, phut: 45, loi: 'Uống nước đi' } };
  const { r, gd, don } = await mountTheme(luu);
  const can = { midnight: [], frost: ['Snowfall', 'Settled snow'], storm: ['Rain', 'Lightning', 'Time between strikes'], lunar: [...TET_HANG, 'Break reminder', 'Time between breaks'] };
  const ten = { frost: 'Frost options', storm: 'Storm options', lunar: 'Lunar New Year options' };
  for (const id of ['frost', 'storm', 'lunar', 'midnight', 'lunar', 'storm', 'frost', 'midnight']) {
    await chonTheme(r, id);
    assert.deepEqual(hangTheme(r), can[id], id); assert.equal($(r, '[data-theme-opts]').hidden, id === 'midnight', id);
    assert.equal(txt($(r, '[data-theme-opts] .st-mini-h')), ten[id] || '', id); assert.equal(xemTruoc(r)[0], id);
    assert.ok(!/theme only/i.test($(r, '.st-body').innerHTML), 'không còn hàng khoá vì theme khác');
    const { theme, ten_theme, ...con } = gd(); assert.deepEqual(con, luu, `${id}: chỉ theme đổi`);
  }
  const chung = [...$$(r, '.st-card')].find((c) => txt($(c, 'h3')) === 'Text and motion');
  assert.deepEqual([...$$(chung, '.st-opt b')].map(txt), ['Text size', 'Motion']); assert.ok($(chung, '.st-preview'), 'dòng mẫu ở lại');
  don();
});

test('D-L7, C-L1: sáu công tắc Lunar mặc định bật, ghi lồng trong tet, giữ khoá khác của tet và của jig-giao-dien; xem trước đổi theo từng công tắc; Text size không xoá tet', async () => {
  const { r, w, doc, gd, don } = await mountTheme({ ten_theme: 'lunar', co: 100, snow: false });
  const sw = (k) => $(r, `[data-tet="${k}"]`), khoa = ['den', 'cay', 'qua', 'phao', 'hoa', 'nut'];
  assert.deepEqual([...$$(r, '[data-tet-row]')].map((x) => x.dataset.tetRow), [...khoa, 'nghi']);
  for (const [i, k] of khoa.entries()) {
    assert.ok(sw(k).checked && !sw(k).disabled, `${k} mặc định bật`); assert.equal(sw(k).getAttribute('aria-label'), TET_HANG[i]);
    assert.ok(txt($(r, `[data-tet-row="${k}"] small`)).length > 10, `${k} có câu mô tả`);
  }
  assert.deepEqual(xemTruoc(r), ['lunar', '']);
  const pv = $(r, '[data-theme-prev]'), nut = sw('den');
  await gat(sw('den'), false); assert.deepEqual(gd().tet, { den: false }); assert.deepEqual(xemTruoc(r), ['lunar', 'den']); assert.ok(toasts(doc).includes('Fairy lights off'));
  await gat(sw('hoa'), false); assert.deepEqual(gd().tet, { den: false, hoa: false }, 'falsifier: ghi hoa làm mất den'); assert.deepEqual(xemTruoc(r), ['lunar', 'den hoa']);
  await gat(sw('den'), true); assert.deepEqual(gd().tet, { den: true, hoa: false }); assert.deepEqual(xemTruoc(r), ['lunar', 'hoa']);
  assert.equal($(r, '[data-theme-prev]'), pv, 'cùng theme: không dựng lại khung xem trước'); assert.equal(sw('den'), nut, 'công tắc không bị dựng lại, phím Space giữ focus');
  const lg = $(r, 'input[name="size"][value="lg"]'); lg.checked = true; lg.onchange(); await ngat();
  assert.equal(gd().co, 110); assert.deepEqual(gd().tet, { den: true, hoa: false }, 'falsifier: đổi Text size xoá tet'); assert.equal(gd().snow, false);
  assert.equal(posts(w, '/setup/luu').length, 0, 'không qua Save');
  don();
});

test('D-L6, C-L5: Break reminder: phút 1–240 và lời ghi khi change, giá trị sai trả về số cũ, lời rỗng về mặc định; tắt thì khoá hai ô và nút; Preview gọi top.jigNghiThu', async () => {
  const { r, w, doc, gd, don } = await mountTheme({ ten_theme: 'lunar' });
  const phut = () => $(r, '[data-nghi="phut"]'), loi = () => $(r, '[data-nghi="loi"]'), thu = () => $(r, '[data-nghi-thu]'), mac = w.JIG_THEME.tetMac;
  assert.equal(phut().value, String(mac.phut)); assert.equal(loi().value, mac.loi); assert.equal(loi().getAttribute('maxlength'), '120');
  assert.deepEqual(['type', 'min', 'max'].map((a) => phut().getAttribute(a)), ['number', '1', '240']); assert.ok($(r, `label[for="${loi().id}"]`));
  loi().value = 'Đang gõ'; fire(loi(), 'input'); phut().value = '4'; fire(phut(), 'input'); await ngat(); assert.equal(gd().tet, undefined, 'không ghi theo từng phím');
  await nhap(phut(), '45'); assert.equal(gd().tet.phut, 45); assert.ok(toasts(doc).includes('Break reminder every 45 min'));
  await nhap(phut(), '12.6'); assert.equal(gd().tet.phut, 13, 'làm tròn'); assert.equal(phut().value, '13');
  for (const v of ['', 'abc', '0', '-5', '241', '999']) { const k = w.kho['jig-giao-dien']; await nhap(phut(), v); assert.equal(w.kho['jig-giao-dien'], k, `«${v}» không ghi`); assert.equal(phut().value, '13', `«${v}» trả về số cũ`); }
  await nhap(loi(), '  Nghỉ tay,  uống trà nhé  '); assert.equal(gd().tet.loi, 'Nghỉ tay, uống trà nhé'); assert.equal(gd().tet.phut, 13, 'giữ phút'); assert.equal(loi().value, 'Nghỉ tay, uống trà nhé');
  await nhap(loi(), 'ă'.repeat(130)); assert.equal(gd().tet.loi.length, 120);
  await nhap(loi(), '   '); assert.equal(w.JIG_THEME.tet().loi, mac.loi, 'rỗng: về lời mặc định'); assert.equal(loi().value, mac.loi, 'ô hiện lại lời mặc định');
  // Enter là lưu, không xuống dòng; bộ gõ tiếng Việt đang ghép chữ thì để yên
  loi().value = 'Đi dạo đi'; loi().onkeydown(suKien('keydown', { key: 'Enter', isComposing: true })); assert.notEqual(gd().tet.loi, 'Đi dạo đi');
  const e = suKien('keydown', { key: 'Enter' }); loi().onkeydown(e); assert.ok(e.defaultPrevented); assert.equal(gd().tet.loi, 'Đi dạo đi');
  // Preview: cửa sổ trên có hàm thì gọi, không có hay trả false thì nói rõ
  click(thu()); await ngat(); assert.ok(toasts(doc).includes('The preview plays in the main Jig window.'));
  let n = 0; w.jigNghiThu = () => { n++; return true; }; const bao = () => toasts(doc).filter((x) => x.startsWith('The preview plays')).length, t0 = bao(); click(thu()); await ngat(); assert.equal(n, 1); assert.ok(bao() <= t0, 'gọi được thì không báo gì (toast cũ có thể tự tắt giữa chừng)');
  // tắt nhắc: khoá kèm lý do, giá trị giữ
  await gat($(r, '[data-tet="nghi"]'), false);
  assert.ok(phut().disabled && loi().disabled && thu().disabled); assert.equal($$(r, '[data-nghi-box] [data-tip="Turn on Break reminder first"]').length, 2); assert.equal(phut().value, '13');
  click(thu()); assert.equal(n, 1, 'nút khoá không gọi'); assert.deepEqual([gd().tet.nghi, gd().tet.phut], [false, 13]);
  await gat($(r, '[data-tet="nghi"]'), true); assert.ok(!phut().disabled && !loi().disabled && !thu().disabled); assert.equal($(r, '[data-nghi-box] [data-tip]'), null);
  don();
});

test('D-L7: đổi từ cửa sổ khác hay Bảng lệnh (jig-theme): ô chọn, câu, xem trước, tuỳ chọn cập nhật tại chỗ; chữ đang gõ không bị đè; focus ở hàng vừa mất thì về ô chọn', async () => {
  const { r, w, doc, phat, don } = await mountTheme({ ten_theme: 'frost' }), pane = $(r, '.st-pane'), s = $(r, '[data-theme-select]');
  const ghi = (g) => { w.kho['jig-giao-dien'] = JSON.stringify(g); };
  $(r, '[data-snow]').focus();
  ghi({ ten_theme: 'lunar', tet: { cay: false } }); await phat({ theme: 'lunar', goc: 'frost', doi: true, tet: w.JIG_THEME.tet() });
  assert.equal(s.value, 'lunar'); assert.equal(txt($(r, '[data-theme-sub]')), 'Obsidian Tết, peach blossom and fireworks'); assert.deepEqual(xemTruoc(r), ['lunar', 'cay']);
  assert.equal($(r, '[data-tet="cay"]').checked, false); assert.equal(doc.activeElement, s, 'hàng Snowfall mất: focus về ô chọn'); assert.equal($(r, '.st-pane'), pane, 'không vẽ lại pane');
  // chữ đang gõ (ô đang focus) giữ nguyên, ô khác cập nhật
  const loi = $(r, '[data-nghi="loi"]'); loi.focus(); loi.value = 'Đang gõ dở';
  ghi({ ten_theme: 'lunar', tet: { cay: true, qua: false, phut: 90, loi: 'Từ cửa sổ khác' } }); await phat({ theme: 'lunar', goc: 'frost', doi: false, tet: w.JIG_THEME.tet() });
  assert.equal(loi.value, 'Đang gõ dở'); assert.equal($(r, '[data-nghi="phut"]').value, '90'); assert.deepEqual(xemTruoc(r), ['lunar', 'qua']); assert.equal($(r, '[data-tet="cay"]').checked, true);
  ghi({ ten_theme: 'midnight' }); await phat({ theme: 'midnight', goc: 'midnight', doi: true });
  assert.equal(s.value, 'midnight'); assert.deepEqual(hangTheme(r), []); assert.deepEqual(xemTruoc(r), ['midnight', '']);
  don();
});

test('C-L2: ui/theme-dau.js cũ chưa có JIG_THEME.tet: trang vẫn chạy, công tắc thiếu khoá tính là bật, ghi được', async () => {
  const { r, gd, don } = await mountTheme({ ten_theme: 'lunar', tet: { phao: false } }, { dau: false });
  assert.deepEqual(hangTheme(r).slice(0, 6), TET_HANG); assert.equal($(r, '[data-tet="phao"]').checked, false); assert.ok($(r, '[data-tet="den"]').checked); assert.deepEqual(xemTruoc(r), ['lunar', 'phao']);
  await gat($(r, '[data-tet="den"]'), false); assert.deepEqual(gd().tet, { phao: false, den: false });
  await nhap($(r, '[data-nghi="phut"]'), '20'); assert.equal(gd().tet.phut, 20);
  don();
});

test('D-L5, D-L7: khung xem trước dừng khi Calm và reduced-motion; mỗi tuỳ chọn trang trí có luật ẩn lớp của mình; chuyển động chỉ transform, opacity', () => {
  const css = require('node:fs').readFileSync(require('node:path').resolve(__dirname, '../trang/setup.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /html\.jig-calm \.st-th-prev \*[^{]*\{animation:none!important\}/); assert.match(css, /prefers-reduced-motion:reduce\)\{\.st-th-prev \*[^{]*\{animation:none!important\}/);
  for (const k of ['snow', 'dong', 'rain', 'set', 'den', 'cay', 'qua', 'phao', 'hoa', 'nut']) assert.match(css, new RegExp(`\\.st-th-prev\\[data-off~=${k}\\] \\.st-pv-`), k);
  const kf = [...css.matchAll(/@keyframes (stPv\w+)\{((?:[^{}]*\{[^{}]*\})*)\}/g)]; assert.ok(kf.length >= 8, 'có keyframe của xem trước');
  for (const [, ten, than] of kf) for (const [, p] of than.matchAll(/[{;]\s*([a-z-]+)\s*:/g)) assert.ok(['transform', 'opacity'].includes(p), `${ten}: ${p}`);
});

// PRD Jig Midnight §4.6 (FR-200 đến FR-204), AC-293 đến AC-297 phần trang, và mặt tĩnh của AC-311 (1:1 với prototype/screens/secret.{js,css}).
// Không trình duyệt: đọc mã nguồn trang và chạy các hàm thuần của man/secret/trang/sm.js trong vm với JIG giả (icon trả tên).
// Phép đo P1/P2/P4 thật trên trình duyệt là make do-1-1 MAN=secret TRANG_THAI=<trạng thái của man/secret/tests/trang_thai.cjs>.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const G = path.resolve(__dirname, '..', '..', '..');
const P = path.join(G, 'docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype');
const JS = fs.readFileSync(path.join(G, 'man/secret/trang/sm.js'), 'utf8');
const CU = { chu: 'Sign in to ' + 'PROD', mo: 'ppDang' + 'Nhap', co: 'can_phien_' + 'prod' }; // AC-386: chữ của phiên PROD cũ ghép từ mảnh để rg của falsifier không vớ test
const CSS = fs.readFileSync(path.join(G, 'man/secret/trang/sm.css'), 'utf8');
const PJS = fs.readFileSync(path.join(P, 'screens/secret.js'), 'utf8');
const PCSS = fs.readFileSync(path.join(P, 'screens/secret.css'), 'utf8');
const LINE = fs.readFileSync(path.join(G, 'ui/jig.js'), 'utf8').match(/export const LINE = \{([\s\S]*?)\n\};/)[1].match(/^\s+(\w+):/gm).map((x) => x.trim().slice(0, -1));

function load() {
  const src = JS.replace(/^import \{[^}]*\} from '\/ui\/jig\.js';/m, '')
    .replace(/^JIG\.screen\('secret', \{[\s\S]*?\n\}\);\n/m, '');
  const JIG = { ENV_C: {}, HIGH: new Set(['PREPROD', 'PROD']), ago: (m) => `${m}m`, store: { get: () => null, set() {} } };
  const ctx = { JIG, html: (s, ...v) => s.reduce((a, x, i) => a + x + (i < v.length ? v[i] : ''), ''), icon: (n) => `icon:${n}`, brand: (n) => `brand:${n}`, esc: (s) => String(s), console };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const S = ctx.JIG.secret, plain = (f) => (...a) => JSON.parse(JSON.stringify(f(...a))); // mảng của vm khác realm: so qua JSON
  return { ...S, sess: plain(S.sess), findings: plain(S.findings), cellOf: plain(S.cellOf) };
}

test('FR-200 (AC-293): nhãn phiên và thời gian còn lại đúng khuôn prototype', () => {
  const S = load();
  assert.deepStrictEqual(S.sess({ status: 'ok', left: 340 }), ['ok', 'Signed in', '5h 40m left']);
  assert.deepStrictEqual(S.sess({ status: 'ok', left: 59 }), ['ok', 'Signed in', '59m left']);
  assert.deepStrictEqual(S.sess({ status: 'expired' }), ['warn', 'Session expired', 'Sign in again']);
  assert.deepStrictEqual(S.sess({ status: 'none' }), ['err', 'Not signed in', 'Sign in to read secrets']);
  assert.match(JS, /setInterval\(\(\) => \{[\s\S]*?p\.left -= 1[\s\S]*?p\.status = 'expired'[\s\S]*?\}, 60000\)/, 'đếm lùi mỗi phút, hết thì Session expired');
  assert.match(JS, /JIG\.store\.set\('sm-prof-' \+ wsKey\(\), id\)/, 'nhớ profile theo workspace');
});

test('FR-201 (AC-294): Sign in hai pha, mã thiết bị, Cancel gọi cầu huỷ', () => {
  for (const s of ['Opening browser…', 'Waiting for approval in the browser', 'Opening the AWS sign-in page…', 'Approve the request in your browser', 'Sign-in cancelled', '/sm/dang-nhap/huy', "s.pha === 'wait'"]) assert.ok(JS.includes(s), s);
  assert.ok(JS.includes('Signed in to <b>${esc(cur.id)}</b>${cur.status === \'ok\' && cur.left != null ? ` · session valid for ${validFor(cur.left)}` : \'\'}'), 'toast với thời gian thật của phiên (M-SM1)');
});

test('FR-228 (AC-355): left null (sts rc=0, CLI tự làm mới token) thì «Signed in» không kèm số, không đếm lùi, toast không «valid for»', () => {
  const S = load();
  assert.strictEqual(S.leftLabel(null), '');
  assert.strictEqual(S.leftLabel(undefined), '');
  assert.strictEqual(S.leftLabel(0), '0m left', 'số 0 vẫn là số, không lẫn với null');
  assert.deepStrictEqual(S.sess({ status: 'ok', left: null }), ['ok', 'Signed in', '']);
  assert.match(JS, /if \(p\.status === 'ok' && p\.left != null\) \{ p\.left -= 1;/, 'đếm lùi bỏ qua left null: không tự chuyển Session expired');
  assert.ok(JS.includes("${cur.status === 'ok' && cur.left != null ? ` · session valid for ${validFor(cur.left)}` : ''}"), 'toast Sign in xong không ghi valid for khi không biết hạn');
  assert.ok(JS.includes("is signed in${cur.left == null ? '' : ` · ${leftLabel(cur.left)}`}"), 'toast Check the session again không kèm « · » rỗng');
});

test('FR-202 (AC-295): bảng, nhóm env, câu thẻ khoá M-SM6, không value trong danh sách', () => {
  assert.ok(JS.includes('It reads key names only.'), 'M-SM6, M-SM12');
  assert.ok(!JS.includes('It reads names only, never values'), 'câu cũ của prototype đã thay (M-SM6)');
  assert.ok(JS.includes('<div class="row head sm-row"><span>Secret</span><span>Keys</span><span>Updated</span><span class="sm-r">Actions</span></div>'));
  assert.ok(/\.sm-row\{position:relative;grid-template-columns:minmax\(0,1fr\) 64px 84px 232px\}/.test(CSS) && /\.sm-row\{grid-template-columns:minmax\(0,1fr\) 58px 76px 222px\}/.test(CSS), 'cột 1440 và 1180 như prototype');
  assert.ok(!/secret_value|\.gt\b/.test(JS.slice(JS.indexOf('function drawList'), JS.indexOf('function keysDrawer'))), 'tab Secrets không đọc value');
});

// AC-384, AC-394 (FR-238, D-79) thay một phần D-GH-4: value PROD che mặc định, Show từng field («••••» ở Keys, data-fshow ở Fill); env khác vẫn hiện ngay.
// Hold to reveal, ô che bằng CSS (text-security, sm-fl-mask) và nút Show ở Paste, Set value (data-pshow, data-sshow) vẫn không quay lại.
test('FR-203 (AC-296), M-SM12: drawer Keys hiện value ngay, một chỗ gọi cầu; không Hold to reveal, không che bằng CSS (PROD che theo AC-384, AC-394)', () => {
  const k = JS.slice(JS.indexOf('function keysDrawer'), JS.indexOf('// ══ Tab Compare envs'));
  assert.strictEqual((k.match(/\/sm\/gia-tri/g) || []).length, 1, 'một chỗ gọi cho cả secret (PROD: cùng chỗ, thêm field)');
  assert.ok(!/data-hold|Hold to reveal|sm-fl-mask|data-pshow|data-sshow/.test(JS) && !/text-security/.test(CSS));
});

test('M-SM13, AC-385: Add missing fields: để nguyên value nguồn thì chép ở cầu, sửa thì gửi chữ; PROD chưa Show vẫn chép được, cả field bí mật (Q2-4 b2)', () => {
  const S = load(), x = (goc, gt, bi_mat = false) => ({ goc, gt, h: { bi_mat } });
  assert.deepStrictEqual([S.addHow(x('a', 'a')), S.addHow(x('sit-db', 'uat-db')), S.addHow(x('', '')), S.addHow(x(null, '')), S.addHow(x(null, 'v'))], ['chep', 'moi', 'chep', 'chep', 'moi']);
  assert.deepStrictEqual([S.addReady(x('a', 'a', true)), S.addReady(x('a', ' ')), S.addReady(x(null, '')), S.addReady(x(null, '', true)), S.addReady(x(null, 'v', true))], [true, false, true, true, true], 'AC-385: field bí mật PROD chưa Show (goc null, ô trống) vẫn Add được');
});

test('M-SM12 (A1, 03/12): bỏ Hold to reveal; Keys PROD bị từ chối chỉ báo lỗi (AC-382: không còn nút đăng nhập phiên PROD trong ngăn kéo)', () => {
  const k = JS.slice(JS.indexOf('function keysDrawer'), JS.indexOf('// ══ Tab Compare envs'));
  assert.ok(!/holdReveal|pointerdown|MASK|AM_SONG/.test(JS), 'không còn Hold to reveal, hàng đợi đọc field');
  assert.ok(k.includes("d.el.querySelector('[data-verr]').innerHTML = errCard(res.loi, false)") && !k.includes(CU.mo), 'lời từ chối hiện trong ngăn kéo, không gọi hàm mở phiên PROD cũ');
});

test('FR-204 (AC-297): Compare giữ đủ loại kết luận của 1.22; ma trận; Push env riêng; Files', () => {
  const S = load();
  const f = (ket, extra = {}) => S.findings({ ket, ...extra }, 'SIT', 'UAT');
  assert.deepStrictEqual(f(['chi_a']), [['err', 'missing in UAT']]);
  assert.deepStrictEqual(f(['chi_b']), [['warn', 'only in UAT']]);
  assert.deepStrictEqual(f(['nhac_env'], { nhac_b: ['sit'], nhac_a: [] }), [['err', 'UAT value points to SIT']]);
  assert.deepStrictEqual(f(['kieu']), [['warn', 'kind differs']]);
  assert.deepStrictEqual(f(['khac']), [['ok', 'differs as expected']]);
  assert.deepStrictEqual(f(['rong']), [['err', 'empty on one side']]);
  assert.deepStrictEqual(f(['trung_bi_mat']), [['err', 'same secret value']]);
  assert.deepStrictEqual(f(['trung']), [['warn', 'same value']]);
  assert.deepStrictEqual(S.cellOf(undefined), ['', '—', 'not compared yet']);
  assert.deepStrictEqual(S.cellOf({ tt: 'loi' }), ['err', 'icon:x', 'missing']);
  assert.deepStrictEqual(S.cellOf({ tt: 'luat' }), ['err', 'icon:shield', 'breaks a rule']);
  assert.deepStrictEqual(S.cellOf({ tt: 'vua' }), ['warn', 'icon:alert', 'review']);
  assert.deepStrictEqual(S.cellOf({ tt: 'ok', day: { so: 1 } }), ['run', 'icon:clock', 'pushed, deploy to load']);
  assert.deepStrictEqual(S.cellOf({ tt: 'ok', chua_day: ['A'] }), ['run', 'icon:upload', 'saved, not pushed to AWS']); // AC-779
  assert.deepStrictEqual(S.cellOf({ tt: 'ok' }), ['ok', 'icon:check', 'OK']);
  const push = JS.slice(JS.indexOf('function drawPush'), JS.indexOf('// ══ Tab Files'));
  assert.ok(!push.includes('envTabs') && !push.includes('setEnv'), 'M-SM9');
  assert.ok(push.includes("c.chon ? 'checked' : ''"), 'M-SM8: hàng cầu không tích sẵn thì không tích');
  assert.ok(JS.includes("JIG.post('/sm/fetch-mot'") && JS.includes('typeToConfirm: env'), 'Fetch gõ env ở mọi env');
});

test('AC-311 (tĩnh): nhãn mục B của kiểm kê có trong trang, trừ chỗ §9 và phần mô phỏng (L3)', () => {
  const B = fs.readFileSync(path.join(G, 'docs/prds/prd-jig-midnight-prototype-2026-11-30/kiem-ke/secret.md'), 'utf8').split('## B.')[1].split('## C.')[0];
  const skip = [/^XXXX-XXXX$/, /^1 key is on AWS/, /^It reads names only/, /^Would /, /^Signed in to <id> · session valid for 8h$/, /^aws sso login --profile/, /^ARN copied: |^Key name copied: /,
    /^Group by env$/, /^(Hold to reveal|Hold to reveal .*|Press and hold .*|Fetch first — .*|Not in local file — .*|Fetch first to reveal them\.|Copy key name|Values go straight to the file.*|.*never shown.*)$/]; // M-SM12, M-SM14
  const labels = [...B.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((s) => /[A-Za-z]{3}/.test(s) && !/[<>]/.test(s) && !skip.some((r) => r.test(s)));
  const text = JS.replace(/<\/?(b|code)( [^>]*)?>/g, '');
  const miss = labels.filter((s) => !text.includes(s));
  assert.deepStrictEqual(miss.filter((s) => !['AWS profiles in ~/.aws/config for', '~/devops-tool/resources/'].some((x) => s.startsWith(x))), []);
});

test('AC-311 (tĩnh): CSS của màn là CSS prototype (mọi selector của prototype còn, trừ hai selector đổi tiền tố)', () => {
  const sel = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((x) => x.split('{')[0].trim()).filter((x) => x && !x.startsWith('@') && !/^(from|to|\d)/.test(x));
  const mine = new Set(sel(CSS));
  const miss = sel(PCSS).filter((s) => !mine.has(s) && !['.sm .tabs .ico', '.sm .toolbar .search .input', '.sm-val', '.sm-val.on', '.sm-hold', '.sm-hold.on'].includes(s));
  assert.deepStrictEqual(miss, []);
});

test('AC-311 (tĩnh): bộ icon của prototype, đúng tên ở từng chỗ; không MOCK, không JIG.sleep giả', () => {
  const used = [...JS.matchAll(/icon\('(\w+)'/g)].map((m) => m[1]);
  assert.deepStrictEqual(used.filter((n) => !LINE.includes(n)), []);
  const proto = new Set([...PJS.matchAll(/icon\('(\w+)'/g)].map((m) => m[1]));
  const extra = [...new Set(used)].filter((n) => !proto.has(n));
  assert.deepStrictEqual(extra.sort(), ['file', 'gear', 'pencil', 'plus', 'sparkle', 'upload'].sort(), 'icon ngoài các chỗ prototype dùng: gear (Open Setup, L2), plus (Add missing fields, Add field, Q-M6); ngăn kéo Fill (D-23, prototype không vẽ): pencil (tab Fill secrets), sparkle (Generate, Ask Claude), upload (Paste JSON, Set value and push), file (Choose file…)');
  assert.ok(!/MOCK|hash\(/.test(JS.replace(/^\s*\/\/.*$/gm, '')), 'không dữ liệu giả của prototype');
  assert.strictEqual((JS.match(/JIG\.sleep\(/g) || []).length, 3, 'chỉ chờ thật: nhịp đọc lại đăng nhập, Compare with code, trượt hàng khi xoá');
});

test('Soát chéo FR-171, Q-M4: Ignore gõ env ở PREPROD/PROD, không bỏ qua phát hiện phải sửa ở PROD như 1.22; ←→↑↓ giữa các ô ma trận', () => {
  const ig = JS.slice(JS.indexOf('async function ignoreFlow'), JS.indexOf('// ══ Fill secrets, Compare with code'));
  assert.ok(ig.includes('JIG.HIGH.has(env) ? `<div class="field" style="margin-top:14px"><label>Type <code>${esc(env)}</code> to confirm</label>'), 'hộp Ignore có ô gõ env ở PREPROD, PROD');
  assert.ok(ig.includes("b.disabled = why.length < 3 || typed !== env") && ig.includes('xac_nhan: typed'), 'nút Ignore khoá tới khi gõ đúng; cầu nhận đúng chữ đã gõ, không tự điền');
  assert.ok(JS.includes("ds.filter((x) => x.bien && x.nhom !== 'nguon_ngoai' && !(E === 'PROD' && FIX.has(x.nhom)))"), 'PROD: phát hiện phải sửa không có Ignore (1.22)');
  assert.ok(/rowsEl\.onkeydown = \(ev\) => \{[\s\S]*?ArrowLeft[\s\S]*?n\.focus\(\)/.test(JS), 'phím mũi tên giữa các ô (1.22)');
});

test('AC-339 (FR-222): bộ chọn env chung — env đã nhớ không còn thì All; lọc chỉ ẩn/hiện; đặt sau ô search; nhớ theo Project', () => {
  const S = load();
  assert.strictEqual(S.pickEnv('PT', ['SIT', 'PT', 'UAT']), 'PT');
  assert.strictEqual(S.pickEnv('PROD', ['SIT', 'PT', 'UAT']), '', 'env đã nhớ không còn trong Project → All');
  assert.strictEqual(S.pickEnv(null, ['SIT']), '', 'chưa nhớ → All');
  assert.ok(S.envOn('', 'SIT') && S.envOn('PT', 'PT') && !S.envOn('PT', 'SIT'));
  assert.ok(JS.includes("const envKey = () => 'sm-env-' + (W.du_an || wsKey());"), 'khoá JIG.store theo Project');
  const bar = JS.slice(JS.indexOf('function drawSecrets'), JS.indexOf('function rowHtml'));
  assert.ok(/aria-label="Search secrets"><\/label>\s*\$\{envOpts\(\)\.length > 1 \? '<span data-envslot><\/span>' : ''\}/.test(bar), 'bộ chọn ngay sau ô search (M-SM14 bỏ «Group by env»)');
  assert.ok(!/data-group\b|Group by env|data-envs\b/.test(bar), 'không còn công tắc Group by env, không còn thanh env riêng của PR #7');
  assert.ok(bar.includes('envOn(sel, s.env) && (') && bar.includes('foundEnvs().filter((e) => envOn(sel, e))'), 'lọc cả danh sách (số data-n) lẫn nhóm env (chỉ env có secret, M-SM14)');
  assert.ok(!/fetch-mot|typeToConfirm/.test(JS.slice(JS.indexOf('function envFilter'), JS.indexOf('// ══ Tab Secrets'))), 'bộ chọn không đụng luật Fetch/PROD');
});

test('AC-339 (DOM): chạy các test AC-339 của sm_do.test.cjs (trang thật trên DOM giả, cầu giả)', () => {
  const r = require('node:child_process').spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=AC-339', path.join(__dirname, 'sm_do.test.cjs')], { encoding: 'utf8', timeout: 120000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')) }); // tiến trình con chạy như bộ test độc lập
  const ok = (r.stdout.match(/^ok \d+ - AC-339/gm) || []).length, bad = (r.stdout.match(/^not ok \d+ /gm) || []).length;
  assert.ok(r.status === 0 && ok === 2 && bad === 0, `sm_do AC-339: ${ok} ok, ${bad} hỏng\n${r.stdout.slice(-2000)}${r.stderr.slice(-500)}`);
});

test('AC-340 (FR-222): Config matrix dùng chung bộ chọn env — cột, Errors only, Compare with code chỉ trên env đang hiện', () => {
  const mx = JS.slice(JS.indexOf('const mxEnvs = '), JS.indexOf('// Ignore with a reason'));
  assert.ok(mx.includes('const mxEnvs = () => { const sel = envSel(); return ENVS.filter((e) => envOn(sel, e)); };'), 'cột theo envSel() của bộ chọn chung');
  assert.ok(mx.includes('envFilter(() => { envs = mxEnvs(); head();'), 'cùng envFilter của AC-339 (khoá JIG.store chung với tab Secrets)');
  assert.ok(mx.includes("!errOnly || envs.some((e) => cell(s, e)[0] === 'err')"), 'Errors only xét cột đang hiện');
  assert.ok(mx.includes('const run = envs.slice();') && mx.includes('for (const e of run)'), 'Compare with code chỉ chạy env đang hiện');
});

test('AC-340 (DOM): chạy các test AC-340 của sm_do.test.cjs (trang thật trên DOM giả, cầu giả)', () => {
  const r = require('node:child_process').spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=AC-340', path.join(__dirname, 'sm_do.test.cjs')], { encoding: 'utf8', timeout: 120000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')) });
  const ok = (r.stdout.match(/^ok \d+ - AC-340/gm) || []).length, bad = (r.stdout.match(/^not ok \d+ /gm) || []).length;
  assert.ok(r.status === 0 && ok === 2 && bad === 0, `sm_do AC-340: ${ok} ok, ${bad} hỏng\n${r.stdout.slice(-2000)}${r.stderr.slice(-500)}`);
});

test('AC-341 (FR-222): tab Files dùng chung bộ chọn env — chỉ tệp env đang chọn, không đổi luật Delete/PROD', () => {
  const fl = JS.slice(JS.indexOf('async function drawFiles'), JS.indexOf('// Hàm của màn cho shell và test'));
  assert.ok(fl.includes('filter(([f]) => envOn(sel, f.env.toUpperCase()))'), 'lọc tệp theo envSel() của bộ chọn chung');
  assert.ok(fl.includes("envFilter(() => { body.querySelector('.list').innerHTML = rowsHtml(); wire(); })"), 'cùng envFilter của AC-339 (khoá JIG.store chung); đổi env không đọc lại /sm/tep2');
  assert.ok(fl.includes('typeToConfirm: JIG.HIGH.has(E) ? E : undefined') && fl.includes('xac_nhan: E'), 'Delete backup vẫn gõ env ở PREPROD/PROD như cũ');
});

test('AC-341 (DOM): chạy các test AC-341 của sm_do.test.cjs (trang thật trên DOM giả, cầu giả)', () => {
  const r = require('node:child_process').spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=AC-341', path.join(__dirname, 'sm_do.test.cjs')], { encoding: 'utf8', timeout: 120000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')) });
  const ok = (r.stdout.match(/^ok \d+ - AC-341/gm) || []).length, bad = (r.stdout.match(/^not ok \d+ /gm) || []).length;
  assert.ok(r.status === 0 && ok === 2 && bad === 0, `sm_do AC-341: ${ok} ok, ${bad} hỏng\n${r.stdout.slice(-2000)}${r.stderr.slice(-500)}`);
});

test('AC-351 (FR-227): hộp Add missing fields — hàng mang data-r, không data-i (JIG.modal bắt closest([data-i]) = nút chân hộp)', () => {
  const am = JS.slice(JS.indexOf('async function addMissing'), JS.indexOf('// ══ Tab Config matrix'));
  assert.ok(am.includes('<div class="row sm-arow" data-r="${i}">') && am.includes("m.querySelectorAll('.sm-arow[data-r]')") && am.includes('rows[+r.dataset.r]'), 'hàng và onMount dùng data-r');
  assert.ok(!/data-i\b|\[data-i\]|dataset\.i\b/.test(am.replace(/\/\/.*$/gm, '')), 'không còn data-i trong thân hộp');
  assert.ok(am.includes('rows.filter((x) => x.on)') && am.includes('xac_nhan: D') && am.includes("JIG.HIGH.has(D) ? `<div class=\"field\""), 'Add to file chỉ gửi hàng còn tích; env cao vẫn phải gõ tên env');
});

test('AC-351 (DOM): chạy các test AC-351 của sm_do.test.cjs (JIG.modal thật trên DOM giả, cầu giả)', () => {
  const r = require('node:child_process').spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=AC-351', path.join(__dirname, 'sm_do.test.cjs')], { encoding: 'utf8', timeout: 120000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')) });
  const ok = (r.stdout.match(/^ok \d+ - AC-351/gm) || []).length, bad = (r.stdout.match(/^not ok \d+ /gm) || []).length;
  assert.ok(r.status === 0 && ok === 2 && bad === 0, `sm_do AC-351: ${ok} ok, ${bad} hỏng\n${r.stdout.slice(-2000)}${r.stderr.slice(-500)}`);
});

test('AC-350 → M-SM13 (A1, 03/12): Add missing fields — value nguồn và goi_y về cùng /sm/so-env, chỉ nguồn PROD đọc /sm/gia-tri từng field (AC-384); để nguyên → chep', () => {
  const am = JS.slice(JS.indexOf('async function addMissing'), JS.indexOf('// ══ Tab Config matrix'));
  assert.ok((am.match(/\/sm\/gia-tri\?[^`]*&field=/g) || []).length === (am.match(/\/sm\/gia-tri/g) || []).length, 'chỉ đọc từng field (nút Show của nguồn PROD), không đọc cả secret');
  assert.ok(am.includes("typeof h['v' + side] === 'string'") && am.includes('gt: h.goi_y'), 'value nguồn va/vb, ô đích điền goi_y');
  assert.ok(!/data-v[^>]*hidden/.test(am) && !/type="password"/.test(am), 'ô value không che, không ẩn');
  assert.ok(am.includes('cach: addHow(x)'), 'để nguyên → chep; khác → moi');
});

test('AC-350 (DOM): chạy các test AC-350 của sm_do.test.cjs (JIG.modal thật trên DOM giả, cầu giả /sm/gia-tri)', () => {
  const r = require('node:child_process').spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=AC-350', path.join(__dirname, 'sm_do.test.cjs')], { encoding: 'utf8', timeout: 120000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')) });
  const ok = (r.stdout.match(/^ok \d+ - AC-350/gm) || []).length, bad = (r.stdout.match(/^not ok \d+ /gm) || []).length;
  assert.ok(r.status === 0 && ok === 2 && bad === 0, `sm_do AC-350: ${ok} ok, ${bad} hỏng\n${r.stdout.slice(-2000)}${r.stderr.slice(-500)}`);
});

// AC-392 (FR-238): trang Secrets 1.22 gỡ. Lối vào cũ (tham số «cu» của /secret) ra màn Midnight; không còn tệp secret.{js,html,css}; man/secret không còn
// chữ của trang đó (câu khoá PROD, tham số «cu» bằng 1). Phần quét ui/ và shell.html chờ jig-svc-vo AC-368 nên test này chỉ quét man/secret.
// Mẫu quét ghép từ mảnh để chính tệp này không khớp falsifier của AC-392 (rg trên man/secret).
const quet = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (['node_modules', '__pycache__'].includes(e.name) ? [] : quet(path.join(d, e.name))) : [path.join(d, e.name)]));
test('AC-392 (FR-238): /secret với tham số cũ của trang 1.22 trả màn Midnight, giống /secret; secret.js không còn; man/secret không còn chữ của trang 1.22', () => {
  const py = `import json, sys
sys.path.insert(0, sys.argv[1])
from man.secret.cau import page
class H:
    def shared_js(self): return "/*CHUNG*/"
    def _send(self, b, t): self.b, self.t = b, t
a, b = H(), H()
page(a, {"cu": ["1"]}); page(b, {})
s = a.b.decode("utf-8")
print(json.dumps({"giong": a.b == b.b, "kieu": a.t, "module": '<script type="module">' in s, "man": "JIG.screen('secret'" in s, "cu": "__ENV__" in s or "dn-nut" in s}))`;
  const r = require('node:child_process').spawnSync('python3', ['-c', py, G], { encoding: 'utf8', timeout: 60000, cwd: G, env: { ...process.env, HOME: fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'jig-ac392-')) } });
  assert.strictEqual(r.status, 0, r.stderr.slice(-1500));
  assert.deepStrictEqual(JSON.parse(r.stdout.trim().split('\n').pop()), { giong: true, kieu: 'text/html; charset=utf-8', module: true, man: true, cu: false }, 'page(q={"cu":["1"]}) là màn Midnight');
  for (const f of ['secret.js', 'secret.html', 'secret.css']) assert.ok(!fs.existsSync(path.join(G, 'man/secret/trang', f)), `man/secret/trang/${f} phải gỡ`);
  const mau = new RegExp(['PROD', 'KHOA'].join('_') + '|' + ['c', 'u=1'].join(''));
  const ca = quet(path.join(G, 'man/secret')).flatMap((f) => (mau.test(fs.readFileSync(f, 'latin1')) ? [path.relative(G, f)] : []));
  assert.deepStrictEqual(ca, [], `rg '${mau.source}' man/secret`);
});

test('AC-392 (DOM): chạy các test AC-392 của sm_do.test.cjs (ca của trang 1.22 chép sang màn Midnight)', () => {
  const r = require('node:child_process').spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=AC-392', path.join(__dirname, 'sm_do.test.cjs')], { encoding: 'utf8', timeout: 120000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')) });
  const ok = (r.stdout.match(/^ok \d+ - AC-392/gm) || []).length, bad = (r.stdout.match(/^not ok \d+ /gm) || []).length;
  assert.ok(r.status === 0 && ok === 6 && bad === 0, `sm_do AC-392: ${ok} ok, ${bad} hỏng\n${r.stdout.slice(-2000)}${r.stderr.slice(-500)}`);
});

test('AC-382 (FR-238): sm.js không còn chữ, hàm, cờ của phiên PROD cũ; nút ghi/Fetch PROD qua JIG.prodBtn, vẽ JIG.prodNote; Retry gọi /sm/prod?moi=1', () => {
  assert.ok(!JS.includes(CU.chu) && !JS.includes(CU.mo) && !JS.includes(CU.co), 'không còn nút/đường phiên PROD');
  assert.ok(JS.includes('JIG.prodBtn(') && JS.includes('JIG.prodNote(') && JS.includes('JIG.prodGate('), 'dùng thành phần chung AC-369');
  assert.ok(JS.includes("'/sm/prod' + (fresh ? '?moi=1' : '')") && JS.includes('retry: () => readProd(true)'), 'đọc /sm/prod, Retry kiểm lại');
  const fill = JS.slice(JS.indexOf('async function setPush'), JS.indexOf('// ── Compare with code'));
  assert.ok(fill.includes('!prodOk(E)') && fill.includes('prodNote()'), 'Save and push của Fill theo prodGate ở PROD, có lý do');
});

test('AC-382 (DOM): chạy các test AC-382 của sm_do.test.cjs (cầu giả /sm/prod)', () => {
  const r = require('node:child_process').spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=AC-382', path.join(__dirname, 'sm_do.test.cjs')], { encoding: 'utf8', timeout: 120000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')) });
  const ok = (r.stdout.match(/^ok \d+ - AC-382/gm) || []).length, bad = (r.stdout.match(/^not ok \d+ /gm) || []).length;
  assert.ok(r.status === 0 && ok === 3 && bad === 0, `sm_do AC-382: ${ok} ok, ${bad} hỏng\n${r.stdout.slice(-2000)}${r.stderr.slice(-500)}`);
});

test('F-SM1 (PRD theme Frost 2026-12-14, tĩnh): Frost chỉ THÊM luật dưới html[data-theme="frost"], rim tuyết của .sm-prof ở ::before, không cắt menu, giữ keyframe', () => {
  const i = CSS.indexOf('/* ── Theme Frost');
  assert.ok(i > 0, 'có khối Frost ở cuối sm.css');
  const fr = CSS.slice(i).replace(/\/\*[\s\S]*?\*\//g, '');
  const luat = fr.split('}').map((x) => x.trim()).filter(Boolean);
  for (const l of luat) assert.match(l, /^html\[data-theme="frost"\] /, 'mọi luật Frost mang html[data-theme="frost"]: ' + l.slice(0, 60));
  assert.match(fr, /html\[data-theme="frost"\] \.sm-prof::before\{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background:var\(--fr-rim\),var\(--fr-veins\);pointer-events:none\}/);
  assert.doesNotMatch(fr, /overflow\s*:\s*hidden/, 'không overflow:hidden (menu .sm-menu thả ra ngoài .sm-prof)');
  assert.doesNotMatch(fr, /@keyframes|animation/, 'không định nghĩa lại keyframe, không đổi animation');
  assert.doesNotMatch(fr, /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsl\(/, 'chỉ token, không mã màu thô');
  assert.match(fr, /\.sm-stat\{background-image:var\(--fr-kpi-grad\);box-shadow:var\(--fr-kpi-shadow\)\}/, 'ô số KPI theo .stitch-kpi');
  assert.match(CSS.slice(0, i), /\.sm-prof\{position:relative;[^}]*z-index:6\}/, '.sm-prof là ngữ cảnh xếp lớp (z-index:-1 của ::before nằm trong thẻ)');
  for (const k of ['smSwap{0%{box-shadow:var(--glow)}100%{box-shadow:var(--shadow-1)}}', 'smBar{from{transform:translateX(-100%)}to{transform:translateX(250%)}}', '.sm-busy .sm-prog i{animation:smBar .9s var(--ease) infinite}', '.sm-scan{animation:smScan .7s var(--ease) 2}', '.sm-menu.out{animation:smMenu 150ms var(--ease) reverse forwards}', '.sm-sess-done{animation:smDone 900ms var(--ease)}'])
    assert.ok(CSS.includes(k), 'animation giữ nguyên: ' + k);
});

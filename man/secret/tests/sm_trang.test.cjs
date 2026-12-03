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
  assert.ok(JS.includes('Signed in to <b>${esc(cur.id)}</b> · session valid for ${validFor(cur.left)}'), 'toast với thời gian thật của phiên (M-SM1)');
});

test('FR-202 (AC-295): bảng, nhóm env, câu thẻ khoá M-SM6, không value trong danh sách', () => {
  assert.ok(JS.includes('It reads key names only, never shows values.'), 'M-SM6');
  assert.ok(!JS.includes('It reads names only, never values'), 'câu cũ của prototype đã thay (M-SM6)');
  assert.ok(JS.includes('<div class="row head sm-row"><span>Secret</span><span>Keys</span><span>Updated</span><span class="sm-r">Actions</span></div>'));
  assert.ok(/\.sm-row\{position:relative;grid-template-columns:minmax\(0,1fr\) 64px 84px 232px\}/.test(CSS) && /\.sm-row\{grid-template-columns:minmax\(0,1fr\) 58px 76px 222px\}/.test(CSS), 'cột 1440 và 1180 như prototype');
  assert.ok(!/secret_value|\.gt\b/.test(JS.slice(JS.indexOf('function drawList'), JS.indexOf('function keysDrawer'))), 'tab Secrets không đọc value');
});

test('FR-203 (AC-296): Hold to reveal gọi cầu khi giữ, xoá khi thả, bỏ value về muộn; drawer 660', () => {
  const k = JS.slice(JS.indexOf('function keysDrawer'), JS.indexOf('// ══ Tab Compare envs'));
  assert.ok(k.includes('width: 660'));
  assert.ok(k.includes("b.addEventListener('pointerdown', show)") && k.includes("['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach((ev) => b.addEventListener(ev, hide))") && k.includes("b.addEventListener('keyup', hide)"));
  assert.ok(k.includes('if (held !== me) return;'), 'value về sau khi đã thả thì bỏ');
  assert.ok(k.includes("v.textContent = MASK; v.title = ''"), 'thả là xoá value khỏi DOM');
  assert.ok(k.includes('Fetch first — values are read from the local file') && k.includes('Not in local file — fetch again'));
  assert.strictEqual((k.match(/\/sm\/gia-tri/g) || []).length, 1, 'chỉ một chỗ gọi cầu, trong show()');
});

// AC-333 (FR-219): chạy holdReveal thật (vm) với cầu giả trả lúc test muốn, toast giả ghi lại; isConnected của toast điều khiển chặn lặp.
function holdRig(S) {
  const log = { toasts: [], val: null, on: false, sign: 0, asks: 0 }, waits = [];
  const h = S.holdReveal({
    ask: () => { log.asks++; return new Promise((r) => waits.push(r)); },
    put: (g) => { log.val = g; }, clear: () => { log.val = null; }, on: (x) => { log.on = x; },
    toast: (m, t, o) => { const x = { m, t, o, isConnected: true }; log.toasts.push(x); return x; }, signIn: () => { log.sign++; },
  });
  const tick = () => new Promise((r) => setImmediate(r));
  return { h, log, reply: async (x) => { waits.shift()(x); await tick(); }, ev: { preventDefault() {} } };
}
const PROD_NO = { loi: 'PROD needs its own sign-in. Sign in to PROD first.', can_phien_prod: true };

test('AC-333 (a)(b): PROD chưa có phiên, bấm rồi thả ngay: đúng một toast lỗi có nút Sign in to PROD… gọi ppDangNhap; bấm lại khi toast còn thì không thêm', async () => {
  const S = load(); const { h, log, reply, ev } = holdRig(S);
  h.show(ev); h.hide(); await reply(PROD_NO);
  assert.strictEqual(log.toasts.length, 1, 'đúng một toast, không thêm toast hướng dẫn');
  const [t] = log.toasts;
  assert.strictEqual(t.t, 'err'); assert.strictEqual(t.m, PROD_NO.loi); assert.strictEqual(t.o.action.label, 'Sign in to PROD…');
  t.o.action.onClick(); assert.strictEqual(log.sign, 1, 'nút gọi ppDangNhap');
  h.show(ev); await reply(PROD_NO); h.hide();
  assert.strictEqual(log.toasts.length, 1, 'toast PROD còn trên màn: không lặp');
  t.isConnected = false; h.show(ev); await reply(PROD_NO); h.hide();
  assert.strictEqual(log.toasts.length, 2, 'toast cũ đã tắt: bấm lại có toast mới');
  assert.strictEqual(log.val, null); assert.strictEqual(log.on, false);
});

test('AC-333 (a): lỗi thường của cầu vẫn toast khi đã thả nút; cầu không với tới cũng toast', async () => {
  const S = load(); const { h, log, reply, ev } = holdRig(S);
  h.show(ev); h.hide(); await reply({ loi: 'Not in local file — fetch again' });
  assert.deepStrictEqual(log.toasts.map((x) => [x.t, x.m]), [['warn', 'Not in local file — fetch again']]);
  h.show(ev); await reply(null);
  assert.deepStrictEqual(log.toasts.map((x) => x.m).slice(1), ['Jig cannot be reached.']);
  assert.strictEqual(log.on, false, 'lỗi khi còn giữ: trả nút về');
});

test('AC-333 (c)(d): có phiên — bấm nhanh thì toast «Press and hold to reveal», không hiện value; giữ thì hiện value, thả thì xoá', async () => {
  const S = load(); const { h, log, reply, ev } = holdRig(S);
  h.show(ev); h.hide(); await reply({ gt: 'v1' });
  assert.strictEqual(log.val, null, 'value về sau khi thả thì bỏ');
  assert.deepStrictEqual(log.toasts.map((x) => [x.t, x.m]), [['info', 'Press and hold to reveal']]);
  log.toasts[0].isConnected = false;
  h.show(ev); assert.strictEqual(log.on, true); await reply({ gt: 'v2' });
  assert.strictEqual(log.val, 'v2', 'giữ: hiện value');
  assert.strictEqual(log.toasts.length, 1, 'giữ đủ lâu: không toast hướng dẫn');
  h.show(ev); assert.strictEqual(log.asks, 2, 'giữ phím (keydown lặp) không gọi cầu lần nữa');
  h.hide(); assert.strictEqual(log.val, null); assert.strictEqual(log.on, false);
  h.hide(); assert.strictEqual(log.toasts.length, 1, 'rời chuột khi không giữ: không toast');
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
  assert.deepStrictEqual(S.cellOf({ tt: 'ok', chua_day: ['A'] }), ['run', 'icon:clock', 'pushed, deploy to load']);
  assert.deepStrictEqual(S.cellOf({ tt: 'ok' }), ['ok', 'icon:check', 'OK']);
  const push = JS.slice(JS.indexOf('function drawPush'), JS.indexOf('// ══ Tab Files'));
  assert.ok(!push.includes('envTabs') && !push.includes('setEnv'), 'M-SM9');
  assert.ok(push.includes("c.chon ? 'checked' : ''"), 'M-SM8: hàng cầu không tích sẵn thì không tích');
  assert.ok(JS.includes("JIG.post('/sm/fetch-mot'") && JS.includes('typeToConfirm: env'), 'Fetch gõ env ở mọi env');
});

test('AC-311 (tĩnh): nhãn mục B của kiểm kê có trong trang, trừ chỗ §9 và phần mô phỏng (L3)', () => {
  const B = fs.readFileSync(path.join(G, 'docs/prds/prd-jig-midnight-prototype-2026-11-30/kiem-ke/secret.md'), 'utf8').split('## B.')[1].split('## C.')[0];
  const skip = [/^XXXX-XXXX$/, /^1 key is on AWS/, /^It reads names only/, /^Would /, /^Signed in to <id> · session valid for 8h$/, /^aws sso login --profile/, /^ARN copied: |^Key name copied: /];
  const labels = [...B.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((s) => /[A-Za-z]{3}/.test(s) && !/[<>]/.test(s) && !skip.some((r) => r.test(s)));
  const text = JS.replace(/<\/?(b|code)( [^>]*)?>/g, '');
  const miss = labels.filter((s) => !text.includes(s));
  assert.deepStrictEqual(miss.filter((s) => !['AWS profiles in ~/.aws/config for', '~/devops-tool/resources/'].some((x) => s.startsWith(x))), []);
});

test('AC-311 (tĩnh): CSS của màn là CSS prototype (mọi selector của prototype còn, trừ hai selector đổi tiền tố)', () => {
  const sel = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((x) => x.split('{')[0].trim()).filter((x) => x && !x.startsWith('@') && !/^(from|to|\d)/.test(x));
  const mine = new Set(sel(CSS));
  const miss = sel(PCSS).filter((s) => !mine.has(s) && !['.sm .tabs .ico', '.sm .toolbar .search .input'].includes(s));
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

test('AC-339 (FR-222): bộ chọn env chung — env đã nhớ không còn thì All; lọc chỉ ẩn/hiện; đặt cạnh Group by env; nhớ theo Project', () => {
  const S = load();
  assert.strictEqual(S.pickEnv('PT', ['SIT', 'PT', 'UAT']), 'PT');
  assert.strictEqual(S.pickEnv('PROD', ['SIT', 'PT', 'UAT']), '', 'env đã nhớ không còn trong Project → All');
  assert.strictEqual(S.pickEnv(null, ['SIT']), '', 'chưa nhớ → All');
  assert.ok(S.envOn('', 'SIT') && S.envOn('PT', 'PT') && !S.envOn('PT', 'SIT'));
  assert.ok(JS.includes("const envKey = () => 'sm-env-' + (W.du_an || wsKey());"), 'khoá JIG.store theo Project');
  const bar = JS.slice(JS.indexOf('function drawSecrets'), JS.indexOf('function rowHtml'));
  assert.ok(/Group by env<\/label>\s*\$\{envOpts\(\)\.length > 1 \? '<span data-envslot><\/span>' : ''\}/.test(bar), 'bộ chọn ngay sau «Group by env»');
  assert.ok(bar.includes('envOn(sel, s.env) && (') && bar.includes('envsOf().filter((e) => envOn(sel, e))'), 'lọc cả danh sách (số data-n) lẫn nhóm env');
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
  assert.ok(am.includes('<div class="row sm-arow" data-r="${i}">') && am.includes("m.querySelectorAll('[data-r]')") && am.includes('rows[+r.dataset.r]'), 'hàng và onMount dùng data-r');
  assert.ok(!/data-i\b|\[data-i\]|dataset\.i\b/.test(am.replace(/\/\/.*$/gm, '')), 'không còn data-i trong thân hộp');
  assert.ok(am.includes('rows.filter((x) => x.on)') && am.includes('xac_nhan: D') && am.includes("JIG.HIGH.has(D) ? `<div class=\"field\""), 'Add to file chỉ gửi hàng còn tích; env cao vẫn phải gõ tên env');
});

test('AC-351 (DOM): chạy các test AC-351 của sm_do.test.cjs (JIG.modal thật trên DOM giả, cầu giả)', () => {
  const r = require('node:child_process').spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=AC-351', path.join(__dirname, 'sm_do.test.cjs')], { encoding: 'utf8', timeout: 120000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')) });
  const ok = (r.stdout.match(/^ok \d+ - AC-351/gm) || []).length, bad = (r.stdout.match(/^not ok \d+ /gm) || []).length;
  assert.ok(r.status === 0 && ok === 2 && bad === 0, `sm_do AC-351: ${ok} ok, ${bad} hỏng\n${r.stdout.slice(-2000)}${r.stderr.slice(-500)}`);
});

test('AC-350 (FR-227): Add missing fields — Copy from S đọc /sm/gia-tri khi mở hộp (≤ 4 song song), ô value luôn hiện, gửi chep khi không sửa', () => {
  const am = JS.slice(JS.indexOf('async function addMissing'), JS.indexOf('// ══ Tab Config matrix'));
  assert.ok(!/never shows it/.test(am), 'bỏ câu «never shows it»');
  assert.ok(am.includes('/sm/gia-tri?env=${encodeURIComponent(src)}') && /const AM_SONG = 4;/.test(JS), 'đọc value của S qua /sm/gia-tri, giới hạn 4 lượt');
  assert.ok(!/data-v[^>]*hidden/.test(am) && !/type="password"/.test(am), 'ô value không che, không ẩn');
  assert.ok(am.includes("x.cach === 'chep' && x.goc !== null && x.gt === x.goc ? 'chep' : 'moi'") && am.includes('cach: eff(x)'), 'không sửa → chep; sửa → moi');
  assert.ok(am.includes('can_phien_prod') && am.includes('window.ppDangNhap'), 'PROD chưa phiên: nút Sign in to PROD… (ppDangNhap)');
});

test('AC-350 (DOM): chạy các test AC-350 của sm_do.test.cjs (JIG.modal thật trên DOM giả, cầu giả /sm/gia-tri)', () => {
  const r = require('node:child_process').spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=AC-350', path.join(__dirname, 'sm_do.test.cjs')], { encoding: 'utf8', timeout: 120000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')) });
  const ok = (r.stdout.match(/^ok \d+ - AC-350/gm) || []).length, bad = (r.stdout.match(/^not ok \d+ /gm) || []).length;
  assert.ok(r.status === 0 && ok === 3 && bad === 0, `sm_do AC-350: ${ok} ok, ${bad} hỏng\n${r.stdout.slice(-2000)}${r.stderr.slice(-500)}`);
});

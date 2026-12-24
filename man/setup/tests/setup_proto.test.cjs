// AC-308 (phần Setup, không trình duyệt): so màn Setup Jig với prototype/screens/setup.js trên DOM giả, cùng phép dò P1 (anatomy: phần tử có lớp,
// data-id, thứ tự, anh em cùng khoá gộp một), P2 (nhãn tĩnh: chữ, placeholder, data-tip, aria-label, title) và icon như tests/proto/probe.js, ở 7 tab
// và các trạng thái P4 của §8 (có thay đổi chưa lưu, Test ok và lỗi, Not set, hộp token). Mỗi lệch còn lại phải khớp một dòng §9 (M-…) của PRD.
// Không có layout, font, bề rộng cột (Chrome hay WebKit đo phần đó theo §8: make do-1-1 MAN=setup, trên Mac).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const D = require('./setup_dom.cjs');

const { G, PROTO } = D;
// Chữ tĩnh (như tests/proto/so.py): có nguyên văn trong mã nguồn của bên đó. Prototype: bỏ khối dữ liệu giả (TOOLS, conns, SAVED_DEF) và data.js (L3)
const protoJs = fs.readFileSync(path.join(PROTO, 'screens/setup.js'), 'utf8').split('\n').filter((_, i) => !((i >= 22 && i <= 45) || (i >= 59 && i <= 68))).join('\n');
const SRC_P = [fs.readFileSync(path.join(PROTO, 'app.js'), 'utf8'), fs.readFileSync(path.join(PROTO, 'index.html'), 'utf8'), protoJs].join('\n');
const SRC_A = [path.join(G, 'shell.html'), ...fs.readdirSync(path.join(G, 'ui')).filter((f) => /\.(js|html)$/.test(f)).map((f) => path.join(G, 'ui', f)),
  ...fs.readdirSync(path.join(G, 'man/setup/trang')).filter((f) => /\.(js|html)$/.test(f)).map((f) => path.join(G, 'man/setup/trang', f))].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const isStatic = (t, src) => { t = t.trim(); if (t.length < 2 || !/[A-Za-z]/.test(t)) return false; if (src.includes(t)) return true; const p = t.split(/[\d:#/·•,()]+/).filter((x) => x.trim().length >= 4); return p.length > 0 && p.every((x) => src.includes(x.trim())); };

// Miễn trừ: mã §9 → regex trên dòng «nhóm | khoá | giá trị». Mã phải có trong bảng §9 của PRD.
const MIEN = {
  'M-ST12': [/^nhan \| You type this code (to trigger|in Jenkins)/],
  'M-ST4': [/^nhan \| Sign in to Argo$/, /^icon \| .*M15 3h4a2 2 0 0 1 2 2v14a2 2 0.*@button\.btn\.sm$/],
  'M-ST16': [/^anatomy \| .*>section\.(np|prod)\.st-part>div\.st-uid(>input\.input)?$/,
    /^nhan \| (Replace|Add token|Saved\. Paste a new one to replace it|Paste a token first|Enter your Jenkins user ID|Test and save|Paste token|User ID|\(PROD, kept apart\)|Needs|api|scope\. Create one in GitLab → Preferences → Access tokens\.)$/],
  'M-ST13': [/^nhan \| Extra large$/],
  'M-ST11': [/^nhan \| ~\/factory-agent\/devops\/jig\.json$/],
  'M-K3': [/^nhan \| (Works in the Jig app|Reset works in the Jig app|No code to reset|.+ is built in|No PROD env in .*|Type an address first|Add a token first|Install AWS tools first|No Jenkins job for this repo|Set by [A-Z][A-Z0-9_]*)$/],
  // Dữ liệu giả của prototype (tên người khoalv, ms ngẫu nhiên, «4 env profiles», «Checked 4 min ago», câu lỗi giả) thay bằng dữ liệu thật của cầu
  'M-ST1': [/^nhan \| (Checked \d+ min ago|Could not reach the host \(DNS lookup failed\)\.|Last changed .* · remembered for .*|Reachable · \d+ ms|4 env profiles|.*khoalv.*)$/],
  // D-F6, D-F2 (PRD theme Frost 2026-12-14): hai thẻ Midnight, Frost thay ba thẻ của prototype; câu Midnight không còn navy; hàng Snowfall
  'M-ST19': [/^anatomy \| .*>div\.st-themes>button\.st-th-(daylight|terminal|frost)\.st-theme(>.*)?$/, /^anatomy \| .*>label\.st-opt\.st-snow(>.*)?$/,
    /^nhan \| (Deep navy, indigo glow|Daylight|Light, high contrast|Phosphor|Green-on-black, mono first|Pure black, indigo glow|Frost|Obsidian winter, snowfall|Snowfall|Snow drifts over every screen\. Stops when Motion is Calm\.|Frost theme only)$/],
  // AC-655, AC-661, AC-662 (PRD theme Storm 2026-12-15, D-S2..S5, D-S17): thẻ Storm thứ ba, hàng Rain, Lightning, «Time between strikes» (phủ trước cho 661/662)
  'M-ST20': [/^anatomy \| .*>div\.st-themes>button\.st-th-storm\.st-theme(>.*)?$/, /^anatomy \| .*>label\.(st-opt\.st-rain|st-lightning\.st-opt)(>.*)?$/, /^anatomy \| .*>div\.st-opt\.st-set-gap(>.*)?$/,
    /^nhan \| (Storm|Obsidian rain, distant lightning|Rain|Rain falls behind the cards\. Stops when Motion is Calm\.|Lightning|Lightning flickers behind the cards now and then\. Stops when Motion is Calm\.|Storm theme only|Turn on Lightning first|Time between strikes|A random gap between the two values, 5 to 600 seconds\.|Every|to|seconds|Rain on|Rain off|Lightning on|Lightning off|Lightning every \d+–\d+ s)$/],
  // AC-671 (PRD Frost tuyết đọng 2026-12-15, D-T12): hàng «Settled snow» dưới Snowfall
  'M-ST21': [/^anatomy \| .*>label\.st-opt\.st-dong(>.*)?$/,
    /^nhan \| (Settled snow|Snow builds up along the bottom edge over 15 minutes\. Stops when Motion is Calm\.|Turn on Snowfall first|Settled snow on|Settled snow off)$/],
  // Rail luôn chỉ icon: không còn hàng «Rail labels» ở Layout
  'M-ST22': [/^nhan \| (Rail labels|Icon-only gives the screen more room\.|Icon and label|Icon only)$/],
  'M-ST5': [/^anatomy \| .*>section\.prod\.st-part>div\.st-part-h>span\.st-part-envs>span\.st-env$/, /^nhan \| PROD$/],
};
// AC-365 (FR-233, PRD bỏ phiên PROD): prototype Midnight còn khối Production (phiên PROD), Jig thay bằng hộp PROD access đầu Connections (theo
// docs/prds/prototype-bo-phien-prod-2026-12-08, #prod-access) và mục PROD idle ở Security. Mã phải có trong bảng AC của PRD bỏ phiên PROD.
MIEN['AC-365'] = [/^anatomy \| .*>section\.card\.st-pa(>|$)/,
  /^nhan \| (Code and production|Code and PROD idle|Production|Production uses a separate sign-in: .*|Not signed in to PROD|Sign in to \x50ROD…|Reads still work\. Writes ask for a PROD sign-in\.|Leaves PROD and signs out after the time below without activity\.|PROD idle|PROD writes use your own PROD tokens\. See PROD access in Connections\.|Leaves PROD after the time below without activity\.|PROD access|Status only\. Jig does not hold a PROD session\.|\d+\/\d+ ready|Check|Edit token|Sign in AWS|Open API settings|Checking access…|Not checked yet\.|Not used in .+|No PROD env in .+\.|(Jenkins|Argo) PROD token|Keycloak PROD \(API\)|AWS (PROD profile|profile \S+))$/,
  /^icon \| .*@section\.card\.st-pa$/, /^icon \| brand:M6\.763 10\.036c0 \.296@$/, /^icon \| <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 @button\.btn\.danger$/]; // icon của hộp; bỏ icon AWS của khối Production và icon nút Sign in của nó
// AC-419 (FR-243, D-80): PROD theo nguồn, không theo «workspace có PROD». Phần PROD của thẻ Jenkins/Argo theo URL (prototype mờ «Not used in <ws>»
// và hiện chip theo env của workspace), x/y ready đếm phần PROD có URL (prototype đếm theo workspace), câu none mới của hộp PROD access.
MIEN['AC-419'] = [/^nhan \| \/\d+ ready$/, /^anatomy \| .*div\.st-part-h>span\.st-part-envs>span\.(faint\.st-small|st-env)$/,
  /^nhan \| No PROD source is set up\. Add a Jenkins or Argo PROD address in General, or an AWS PROD profile in Workspaces\.$/];
// Bảng AC của PRD bỏ phiên PROD: prd.md và phần bổ sung prod-theo-nguon.md (AC-410..AC-429)
const prdBp = ['prd.md', 'prod-theo-nguon.md'].map((f) => fs.readFileSync(path.join(G, 'docs/prds/prd-jig-bo-phien-prod-2026-12-08', f), 'utf8')).join('\n');
const prd = fs.readFileSync(path.join(G, 'docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md'), 'utf8');
const sec9 = prd.slice(prd.indexOf('## 9. Miễn trừ'), prd.indexOf('## 10.'));

function diff(p, a) {
  const out = [];
  const ap = new Set(D.anatomy(p).map((r) => r.p)), aa = new Set(D.anatomy(a).map((r) => r.p));
  for (const x of ap) if (!aa.has(x)) out.push(`chi_proto anatomy | ${x}`);
  for (const x of aa) if (!ap.has(x)) out.push(`chi_app anatomy | ${x}`);
  const lp = D.labels(p), la = D.labels(a);
  for (const x of lp) if (isStatic(x, SRC_P) && !la.includes(x)) out.push(`nhan | ${x}`);
  for (const x of la) if (isStatic(x, SRC_A) && !lp.includes(x)) out.push(`nhan | ${x}`);
  const ip = D.iconsOf(p), ia = D.iconsOf(a);
  for (const x of new Set(ip)) if (!ia.includes(x)) out.push(`icon | ${x}`);
  for (const x of new Set(ia)) if (!ip.includes(x)) out.push(`icon | ${x}`);
  return out;
}
const outside = (rows) => rows.filter((r) => !Object.values(MIEN).some((ps) => ps.some((re) => re.test(r.replace(/^chi_(proto|app) /, '')))));
// Dữ liệu cầu giả cùng trạng thái với dữ liệu giả của prototype (EduAI, SIT PT UAT PREPROD; Argo NON-PROD hết hạn; thiếu aws, claude)
const fxProto = (over = {}) => D.fx({ conn: { ...D.fx().conn, argo: { ...D.fx().conn.argo, np: { ...D.fx().conn.argo.np, exp: '2 h ago', last: 4 } } }, ...over });
const protoState = async (tab, ws = 'eduai') => D.mountProto({ tab, ws });
const jigState = async (tab, m = fxProto()) => D.mountJig(m, { hash: '#setup/' + tab });
const CFM = { ma: 'w2', ten: 'CFM', mau: 2, du_an: ['classforme'], cong_cu: ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'] };

test('AC-308 mã miễn trừ dùng ở đây đều có trong §9 của PRD', () => {
  for (const k of Object.keys(MIEN)) assert.ok(k.startsWith('AC-') ? prdBp.includes(`| ${k} |`) : sec9.includes(`| ${k} |`), k);
});

// M-ST15: tab workspaces không so nữa (hai thẻ của prototype đã vào form workspace; đo ở setup_midnight.test.cjs)
for (const tab of ['general', 'connections', 'security', 'appearance', 'tools', 'sharing']) {
  test(`AC-308 P1, P2, icon: tab ${tab} khớp prototype ngoài §9 (EduAI, không có PROD)`, async () => {
    const p = await protoState(tab), a = await jigState(tab);
    const rows = diff(p.root, a.root);
    assert.deepEqual(outside(rows), [], `lệch ngoài §9 ở tab ${tab}`);
  });
}

for (const tab of ['general', 'connections', 'security']) {
  test(`AC-308 P1, P2: tab ${tab} khớp prototype ngoài §9 khi workspace có PROD (CFM)`, async () => {
    const p = await protoState(tab, 'cfm');
    const m = fxProto({ ws: { ...D.fx().ws, dang: CFM }, du_an: { ma: 'classforme', ten: 'classforme' } });
    m.conn.argo.prod = { ...m.conn.argo.prod }; // Argo PROD chưa có địa chỉ như prototype
    const a = await jigState(tab, m);
    // M-ST5: phần PROD của thẻ tách hiện chip PROD (prototype không bao giờ hiện)
    const rows = outside(diff(p.root, a.root)).filter((r) => !/^nhan \| PROD$/.test(r));
    assert.deepEqual(rows, []);
  });
}

// P2 tập giá trị của select: phép dò nhãn bỏ <option> (select đóng không có rect), nên so riêng ở đây (L1 «tập giá trị»)
const opts = (r, sel) => [...r.querySelectorAll(sel + ' option')].map((o) => [o.getAttribute('value') ?? o.textContent.trim(), o.textContent.trim()]);
test('AC-308 P2: tập giá trị của select khớp prototype (Remember, Idle time, PREPROD uses; Font: bốn font prototype đứng đầu theo FR-212)', async () => {
  const [ps, as] = [await protoState('security'), await jigState('security')];
  for (const k of ['security.remember', 'security.idleMin']) { assert.ok(opts(ps.root, `[data-k="${k}"]`).length >= 3, k); assert.deepEqual(opts(as.root, `[data-k="${k}"]`), opts(ps.root, `[data-k="${k}"]`), k); }
  const [pg, ag] = [await protoState('general'), await jigState('general')];
  assert.deepEqual(opts(ag.root, '[data-k="general.ep.preprod"]'), opts(pg.root, '[data-k="general.ep.preprod"]'));
  const [pa, aa] = [await protoState('appearance'), await jigState('appearance')];
  assert.deepEqual(opts(aa.root, '#st-tf').slice(0, 4).map((o) => o[1]), opts(pa.root, '#st-tf').map((o) => o[1]), 'FR-212: bốn font của prototype đứng đầu');
  // Size (D-13): đúng tập của prototype 11, 12, 13, 14, 16 px (cỡ 1.22 ngoài tập chỉ thêm khi người dùng đang dùng nó)
  assert.equal(opts(pa.root, '#st-ts').length, 5); assert.deepEqual(opts(aa.root, '#st-ts'), opts(pa.root, '#st-ts'));
});

test('AC-308 P4: có thay đổi chưa lưu (thanh lưu, chấm dirty, EDITED) khớp prototype', async () => {
  const p = await protoState('general'), a = await jigState('general');
  for (const r of [p.root, a.root]) { const i = r.querySelector('[data-k="general.name"]'); i.value = 'Someone'; D.fire(i, 'input'); }
  await D.ngat();
  assert.ok(!a.root.querySelector('[data-savebar]').hidden && !p.root.querySelector('[data-savebar]').hidden);
  assert.deepEqual(outside(diff(p.root, a.root)), []);
});

test('AC-308 P4: Test ô endpoint ok và lỗi khớp prototype (✓ Reachable · N ms, ✗ câu lỗi)', async () => {
  const p = await protoState('general');
  const a = await D.mountJig(fxProto(), { hash: '#setup/general', routes: { 'POST /setup/ep/thu': (b) => (/invalid/.test(b.url) ? { ok: false, msg: 'Cannot find jenkins.invalid.com. Check the address, or your VPN.' } : { ok: true, ms: 142 }) } });
  for (const r of [p.root, a.root]) {
    const bad = r.querySelector('[data-ep="general.ep.jenkins.prod"] input'); bad.value = 'https://jenkins.invalid.com'; D.fire(bad, 'input');
    D.click(r.querySelector('[data-ep="general.ep.jenkins.np"] [data-ep-test]')); D.click(r.querySelector('[data-ep="general.ep.jenkins.prod"] [data-ep-test]'));
  }
  await new Promise((r) => setTimeout(r, 1300)); await D.ngat();
  for (const r of [p.root, a.root]) {
    assert.ok(r.querySelector('[data-ep="general.ep.jenkins.np"] [data-ep-st]').classList.contains('ok'));
    assert.ok(r.querySelector('[data-ep="general.ep.jenkins.prod"] [data-ep-st]').classList.contains('err'));
  }
  assert.deepEqual(outside(diff(p.root, a.root)), []);
});

test('AC-308 P4: Not set (ô Argo PROD trống ở General, phần PROD của thẻ Argo ở Connections) khớp prototype', async () => {
  for (const tab of ['general', 'connections']) {
    const p = await protoState(tab), a = await jigState(tab);
    const pick = (r) => (tab === 'general' ? r.querySelector('[data-ep="general.ep.argo.prod"]') : r.querySelector('[data-u="argo:prod"]'));
    assert.ok(/Not set/.test(pick(a.root).textContent) && /Not set/.test(pick(p.root).textContent), tab);
    assert.deepEqual(outside(diff(pick(p.root), pick(a.root))), [], tab);
  }
});


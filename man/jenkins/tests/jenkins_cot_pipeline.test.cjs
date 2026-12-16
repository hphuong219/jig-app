// AC-652 (FR-302): cột Pipeline của Latest builds không để stepper 14 stage, 9 stage đè cột Argo, Triggered; cột Argo thẳng mọi hàng; ≤ 6 stage lưới như prototype/zip.
// Không có trình duyệt nên KHÔNG có getBoundingClientRect thật. Đo thay bằng hai nửa:
//   1. Mã thật jenkins.js + ui/jig.js trên DOM giả (tests/dom_gia.cjs), hàng dài của trang_thai.cjs dai(): --jk-nst đặt MỘT lần trên .jk-list = số stage lớn nhất
//      của các hàng đang hiện, không hàng nào mang biến riêng (nên mọi hàng cùng một grid-template-columns: mép trái .jk-ag thẳng cột), đổi theo lọc.
//   2. Mô hình bố cục trên CSS thật (jenkins.css, số đo stepper đọc từ ui/ui.css): giải lưới (track cố định, minmax, fr, clamp/calc với 100% và --jk-nst) theo
//      thuật toán CSS Grid §12, rồi xếp stepper theo flex-wrap (gói dòng theo basis), tính mép phải phần chữ của stepper (hộp các ô, không phải hộp .jk-steps:
//      .jk-steps giãn bằng cột nên hộp của nó không bao giờ tràn, phần tràn là các ô con) so với mép trái .jk-ag, .jk-who; cửa sổ 1280 và 1640, hai theme, đơn và multi.
// Kiểm tay trên Mac (WebKit thật): bản sao chạy cầu, trả dai('UAT') cho /jenkins/hang, cửa sổ 1280 và 1640, đổi theme, xem cột Argo và chữ Triggered.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const G = path.resolve(__dirname, '..', '..', '..');
const { taoDom, suKien, Phan } = require(path.join(G, 'tests/dom_gia.cjs'));
Phan.prototype.getClientRects = function () { return this.isConnected ? [1] : []; }; // AC-684: argoTick hỏi màn có hiện không (như poller)
const { dai } = require('./trang_thai.cjs')._data;

const CSS = fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const UI = fs.readFileSync(path.join(G, 'ui/ui.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// ── 2. Mô hình bố cục ──
const media = [...CSS.matchAll(/@media \(max-width:1300px\)\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)].map((m) => m[1]).join('\n');
const top = CSS.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
const tpl = (src, sel) => { const m = new RegExp(sel.replace(/[.[\]"()]/g, '\\$&') + '\\{grid-template-columns:([^}]*)\\}').exec(src); assert.ok(m, 'không thấy ' + sel); return m[1]; };
const TPL = {
  midnight: { one: tpl(top, '.jk-grid'), multi: tpl(top, '.jk-grid.jk-multi'), oneN: tpl(media, '.jk-grid'), multiN: tpl(media, '.jk-grid.jk-multi') },
  frost: { one: tpl(top, 'html[data-theme="frost"] .jk-grid'), multi: tpl(top, 'html[data-theme="frost"] .jk-grid.jk-multi') },
};
// Lưới trước AC-652 (prototype, zip): ≤ 6 stage phải ra đúng các track này
const CU = {
  midnight: { one: '20px minmax(170px,1fr) minmax(230px,1.1fr) 190px 112px 336px', multi: '20px 110px minmax(150px,1fr) minmax(210px,1.1fr) 190px 112px 336px',
    oneN: '20px minmax(150px,1fr) 220px 170px 100px 330px', multiN: '20px 96px minmax(130px,1fr) 200px 170px 100px 330px' },
  frost: { one: '20px minmax(0,1fr) 224px 150px 104px 292px', multi: '20px 72px minmax(0,1fr) 224px 150px 96px 292px' },
};
const tach = (s) => { const r = []; let d = 0, cur = ''; for (const ch of s.trim()) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ' ' && !d) { if (cur) r.push(cur); cur = ''; } else cur += ch; } if (cur) r.push(cur); return r; };
// biểu thức độ dài: px, %, calc, clamp, min, max, var(--jk-nst,6) → số px (bên trong chỉ có số và + - * /, do mình viết)
function len(e, C, N) {
  const js = e.replace(/var\(--jk-nst,(\d+)\)/g, (_, d) => String(N ?? d)).replace(/(\d+(?:\.\d+)?)%/g, (_, p) => `(${(C * p) / 100})`).replace(/(\d+(?:\.\d+)?)px/g, '$1')
    .replace(/calc\(/g, '(').replace(/clamp\(/g, 'K(').replace(/\bmax\(/g, 'Math.max(').replace(/\bmin\(/g, 'Math.min(');
  assert.match(js, /^[\d\s.+\-*/(),KMathminax]*$/, 'biểu thức lạ: ' + e);
  return Function('K', `return ${js}`)((a, b, c) => Math.max(a, Math.min(b, c)));
}
function track(t, C, N) {
  const m = /^minmax\((.*)\)$/.exec(t);
  if (!m) return { min: len(t, C, N), max: len(t, C, N) };
  const [a, b] = (() => { let d = 0; for (let k = 0; k < m[1].length; k++) { const ch = m[1][k]; if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) return [m[1].slice(0, k), m[1].slice(k + 1)]; } })();
  const fr = /^([\d.]+)fr$/.exec(b.trim());
  return { min: len(a, C, N), max: fr ? null : len(b, C, N), fr: fr ? +fr[1] : 0 };
}
// CSS Grid §12 cho track cố định/minmax/fr, container rộng xác định, mọi ô có min-width 0 (không có cỡ nội tại)
function luoi(s, C, N, gap = 12) {
  const T = tach(s).map((t) => track(t, C, N)), G2 = gap * (T.length - 1);
  const w = T.map((t) => t.min);
  let free = C - G2 - w.reduce((a, b) => a + b, 0);
  for (let grow = T.filter((t, i) => !t.fr && t.max > w[i]); free > 1e-9 && grow.length;) { // maximize: chia đều tới growth limit
    const each = free / grow.length; let used = 0;
    for (const t of grow) { const i = T.indexOf(t), add = Math.min(each, t.max - w[i]); w[i] += add; used += add; }
    free -= used; grow = grow.filter((t) => t.max > w[T.indexOf(t)] + 1e-9);
  }
  let flex = T.filter((t) => t.fr);
  if (flex.length && free > 0) {
    for (;;) { // hypothetical fr size: track có base > fr × flex thì coi là không co giãn
      const rest = C - G2 - T.reduce((a, t, i) => a + (flex.includes(t) ? 0 : w[i]), 0), sum = flex.reduce((a, t) => a + t.fr, 0), h = rest / Math.max(sum, 1);
      const out = flex.filter((t) => t.min > h * t.fr);
      if (!out.length) { flex.forEach((t) => { w[T.indexOf(t)] = Math.max(t.min, h * t.fr); }); break; }
      flex = flex.filter((t) => !out.includes(t)); if (!flex.length) break;
    }
  }
  const x = []; w.reduce((a, b, i) => { x[i] = a; return a + b + gap; }, 0);
  return { w, x };
}
// Số đo stepper từ ui/ui.css (lớp chung, không sửa ở đây) và jenkins.css: ô, khe, basis của nối; gói dòng theo basis (flex-wrap)
const num = (src, re) => { const m = re.exec(src); assert.ok(m, 'không thấy ' + re); return +m[1]; };
const STEP = {
  midnight: { o: num(UI, /\n\.jk-step\{[^}]*width:(\d+)px/), gap: 0, bar: /\n\.jk-row \.jk-bar\{flex-basis:\d+px\}/.test(CSS) ? num(CSS, /\n\.jk-row \.jk-bar\{flex-basis:(\d+)px\}/) : num(UI, /\n\.jk-bar\{flex:1 1 (\d+)px/) }, // gói dòng theo basis
  frost: { o: num(UI, /html\[data-theme="frost"\] \.jk-step\{width:(\d+)px/), gap: num(UI, /html\[data-theme="frost"\] \.jk-steps\{gap:(\d+)px\}/), bar: num(CSS, /html\[data-theme="frost"\] \.jk-row \.jk-bar\{flex-basis:(\d+)px\}/) },
};
const wrap = /\n\.jk-row \.jk-steps\{[^}]*flex-wrap:wrap/.test(CSS);
function stepper(theme, n, P) {
  const s = STEP[theme], items = Array.from({ length: 2 * n - 1 }, (_, k) => (k % 2 ? s.bar : s.o));
  const lines = [[]];
  for (const w of items) {
    const L = lines[lines.length - 1], used = L.reduce((a, b) => a + b, 0) + s.gap * L.length;
    if (wrap && L.length && used + w > P) lines.push([w]); else L.push(w);
  }
  const width = (L) => L.reduce((a, b) => a + b, 0) + s.gap * (L.length - 1);
  return { lines: lines.length, right: Math.max(...lines.map(width)), steps: lines.flat().filter((_, k) => k % 2 === 0).length };
}
// Cửa sổ → bề rộng nội dung của hàng: thanh rail (--rail-w), padding .view, viền thẻ, padding .row (ui/ui.css, theme/*.css); thanh cuộn macOS nổi = 0
const KHUNG = { midnight: { rail: 72, view: 48 }, frost: { rail: 80, view: 64 } };
const hang = (theme, W) => { const f = W - KHUNG[theme].rail; return { C: f - KHUNG[theme].view - 2 - 32, hep: f <= 1300 }; };
const kieu = (theme, multi, hep) => (theme === 'frost' ? (multi ? 'multi' : 'one') : (multi ? 'multi' : 'one') + (hep ? 'N' : ''));

function kiemHang(theme, W, multi, nMax, nHang) {
  const { C, hep } = hang(theme, W), k = kieu(theme, multi, hep), L = luoi(TPL[theme][k], C, nMax), ip = multi ? 3 : 2;
  const pipe = { x: L.x[ip], w: L.w[ip] }, ag = L.x[ip + 1], who = L.x[ip + 2];
  const s = stepper(theme, nHang, pipe.w), ten = `${theme} ${W}px ${multi ? 'multi' : 'một Project'} hàng ${nHang} stage (cột theo ${nMax})`;
  assert.equal(s.steps, nHang, ten + ': mọi ô đều hiện (không cắt)');
  assert.ok(pipe.x + s.right <= ag, `${ten}: mép phải stepper ${pipe.x + s.right} > mép trái .jk-ag ${ag}`);
  assert.ok(pipe.x + s.right <= who, `${ten}: đè .jk-who`);
  const is = multi ? 2 : 1, cu = luoi(CU[theme][k], C).w[is]; // nới Pipeline chỉ lấy phần Service vượt tối thiểu; Service đã hẹp hơn từ trước thì không lấy thêm
  assert.ok(L.w[is] >= Math.min(theme === 'frost' ? 180 : multi ? (hep ? 130 : 150) : hep ? 150 : 170, cu) - 1e-6, `${ten}: Service còn tối thiểu (${L.w[is]}, trước ${cu})`);
  return { ag, lines: s.lines, pipe: pipe.w };
}

test('AC-652 mô hình bố cục: hàng 14 và 9 stage, Frost và Midnight, cửa sổ 1280 và 1640: stepper không giao cắt .jk-ag, .jk-who; .jk-ag cùng mép trái mọi hàng; quá hẹp thì gói dòng', () => {
  assert.ok(wrap, '.jk-row .jk-steps phải gói dòng (flex-wrap:wrap)');
  assert.ok(!/\.jk-(pipe|steps)[^{]*\{[^}]*overflow:hidden/.test(CSS), 'không cắt stepper (stage đang chạy, hỏng phải thấy)');
  for (const theme of ['frost', 'midnight']) for (const W of [1280, 1640]) for (const multi of [false, true]) {
    const a = kiemHang(theme, W, multi, 14, 14), b = kiemHang(theme, W, multi, 14, 9), c = kiemHang(theme, W, multi, 14, 8);
    assert.ok(a.ag === b.ag && b.ag === c.ag, `${theme} ${W}: .jk-ag thẳng cột`);
    if (theme === 'frost' && W === 1640 && !multi) assert.equal(a.lines, 1, 'Frost 1640: đủ chỗ thì 14 stage một dòng');
    if (theme === 'frost' && W === 1280) assert.ok(a.lines > 1, 'Frost 1280: 14 stage gói dòng (không đè)');
    kiemHang(theme, W, multi, 9, 9); // bảng chỉ có hàng 9 stage
  }
  // quét mọi bề rộng hàng từ vừa đủ cột tối thiểu tới 1700: không chỗ nào đè
  for (const theme of ['frost', 'midnight']) for (const multi of [false, true]) for (let C = multi ? 1000 : 960; C <= 1700; C += 7) for (const hep of theme === 'frost' ? [false] : [false, true]) {
    const L = luoi(TPL[theme][kieu(theme, multi, hep)], C, 14), ip = multi ? 3 : 2;
    if (L.x[L.x.length - 1] + L.w[L.w.length - 1] > C + 1e-6) continue; // lưới đã tràn thẻ (như trước AC-652): ngoài phạm vi
    const s = stepper(theme, 14, L.w[ip]), ten = `${theme} C=${C} ${multi ? 'multi' : ''}${hep ? ' ≤1300' : ''}`;
    assert.ok(L.x[ip] + s.right <= L.x[ip + 1], ten + ': đè Argo');
    // còn chỗ (Service giữ tối thiểu: Frost 180, Midnight min của minmax) thì 14 stage phải một dòng, không gói dòng vô cớ
    const T = tach(TPL[theme][kieu(theme, multi, hep)]).map((t) => track(t, C, 14)), is = ip - 1;
    const room = C - 12 * (T.length - 1) - T.reduce((a, t, i) => a + (i === ip ? 0 : i === is ? Math.max(t.min, theme === 'frost' ? 180 : 0) : t.min), 0);
    if (room >= stepper(theme, 14, 1e9).right) assert.equal(s.lines, 1, ten + ': đủ chỗ mà vẫn gói dòng');
  }
});

test('AC-652 ≤ 6 stage (Frost) và ≤ 8 stage (Midnight, như prototype): lưới y như trước ở mọi bề rộng; Frost Pipeline 224 như zip', () => {
  for (const [theme, ks] of Object.entries(CU)) for (const [k, cu] of Object.entries(ks)) for (let C = 700; C <= 1800; C += 13) {
    const nmax = theme === 'frost' ? 6 : k.startsWith('multi') ? 7 : 8;
    for (const n of [undefined, 1, 3, nmax]) assert.deepEqual(luoi(TPL[theme][k], C, n).w.map((v) => +v.toFixed(3)), luoi(cu, C).w.map((v) => +v.toFixed(3)), `${theme} ${k} C=${C} N=${n}`);
  }
  assert.equal(luoi(TPL.frost.one, 1102, 6).w[2], 224);
  assert.equal(luoi(TPL.frost.one, 1460, 14).w[2], 14 * 40 - 20, 'Frost 14 stage đủ chỗ: 40 px/stage');
});

// ── 1. Mã thật trên DOM giả ──
const realTimeout = setTimeout, realInterval = setInterval;
globalThis.setTimeout = (...a) => { const t = realTimeout(...a); t.unref?.(); return t; };
globalThis.setInterval = (...a) => { const t = realInterval(...a); t.unref?.(); return t; };
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete'; doc.hidden = false;
const view = doc.createElement('main'); view.id = 'view'; view.className = 'view'; doc.body.append(view);
const nghe = {};
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: () => null, setItem() {} }, innerWidth: 1280, innerHeight: 800, location: { hash: '#jenkins', reload() {} },
  history: { replaceState() {} }, navigator: {}, console: { error() {} }, top: { location: { hash: '' } }, JIG_DU_AN: 'pay', JIG_ENVS: ['SIT', 'PT', 'UAT', 'PREPROD'],
};
globalThis.document = doc;
let hangs = dai;
window.fetch = async (u) => {
  const p = u.split('?')[0], q = new URLSearchParams(u.split('?')[1] || '');
  const body = p === '/jenkins/hang' ? { hang: hangs(q.get('env')), env: q.get('env'), luc: '09:00', cum: [{ cum: 'nonprod', url: 'https://jk', env: ['SIT', 'PT', 'UAT', 'PREPROD'], not_set: false }], thieu: [] }
    : p === '/toi' ? { toi: { nonprod: { id: 'khoalv', ten: 'Khoa Le Van' } } } : p === '/cai-dat/trang-thai' ? { du_an_ds: [{ ma: 'pay', ten: 'Pay Core' }] } : p === '/ma/nho' ? { nho: false } : { loi: 'not in fake: ' + p };
  return { json: async () => body };
};
const ngat = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
let M, host;
const tmp = path.join(os.tmpdir(), `jig-jk-cot-pipeline-${process.pid}.mjs`);
test.before(async () => {
  M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
  fs.writeFileSync(tmp, fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.js'), 'utf8').replace("from '/ui/jig.js'", `from '${pathToFileURL(path.join(G, 'ui/jig.js')).href}'`));
  await import(pathToFileURL(tmp).href);
  fs.rmSync(tmp, { force: true });
});
test.after(() => fs.rmSync(tmp, { force: true }));
async function open(env) {
  M.JIG.env = env;
  host = doc.createElement('div'); view.replaceChildren(host);
  M.JIG.screens.jenkins.render(host, { ws: { du_an: [] }, project: 'pay', envs: ['SIT', 'PT', 'UAT', 'PREPROD'], sub: '' });
  await ngat();
}
const type = async (n, v) => { n.value = v; n.oninput?.(suKien('input', { target: n })); await ngat(); };
const nst = () => host.querySelector('.jk-list').style['--jk-nst'];

for (const theme of ['midnight', 'frost']) {
  test(`AC-652 ${theme}: --jk-nst trên .jk-list = số stage lớn nhất của các hàng đang hiện, không đặt theo hàng; đổi theo lọc`, async () => {
    if (theme === 'frost') doc.documentElement.dataset.theme = 'frost'; else delete doc.documentElement.dataset.theme;
    await open('UAT');
    const rows = host.querySelectorAll('.jk-row');
    assert.deepEqual(rows.map((r) => r.querySelectorAll('.jk-step').length).sort((a, b) => a - b), [8, 9, 14], 'dữ liệu dai(): 14, 9, 8 stage hiện');
    assert.equal(nst(), '14');
    for (const r of [...rows, host.querySelector('.row.head')]) assert.ok(!('--jk-nst' in r.style) && !/--jk-nst/.test(r.getAttribute('style') || ''), 'hàng không mang biến riêng (Argo lệch giữa các hàng)');
    await type(host.querySelector('[data-q]'), 'marketplace');
    assert.equal(nst(), '9', 'lọc còn hàng 9 stage');
    await type(host.querySelector('[data-q]'), 'workshop');
    assert.equal(nst(), '8');
    await type(host.querySelector('[data-q]'), 'zzzz');
    assert.equal(nst(), undefined, 'không hàng nào: bỏ biến (CSS dùng mặc định 6)');
    await open('SIT');
    assert.equal(nst(), '13', 'SIT không có Approval: 13 stage hiện');
    delete doc.documentElement.dataset.theme;
  });
}

test('Thẻ Builds theo dõi lô: dòng link build có cột icon và URL, icon external 14 px (không giãn theo chiều ngang thẻ)', () => {
  assert.ok(CSS.includes('.jk-batch-b .row{grid-template-columns:auto minmax(0,1fr);'), 'dòng link khai cột: icon, URL');
  assert.ok(CSS.includes('.jk-batch-b .row>svg{width:14px;height:14px;'), 'icon external có cỡ cố định');
  const js = fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.js'), 'utf8');
  assert.match(js, /<a class="row" href="\$\{esc\(u\)\}" target="_blank" rel="noopener">\$\{icon\('external'\)\}<span class="mono">/, 'khuôn dòng link của thẻ Builds');
});

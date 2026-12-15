// AC-650 (FR-302). // Bộ icon trạng thái màn Jenkins ở Frost = ô stepper Frost (JIG.stepper, STEP_FR ui/jig.js, kiểu ui/ui.css .jk-step s-*), người dùng gật 2026-12-15 (phương án a).
// Không có trình duyệt: «computed style» lấy bằng bộ giải cascade nhỏ trên CSS thật (ui/ui.css trong @layer ui, jenkins.css trong @layer man như jenkins.html),
// đủ cho các bộ chọn đang dùng (lớp, thuộc tính, :is, :not, :where, ' ', '>', ::before; :hover, :has… coi như không khớp). Glyph: mã thật trên DOM giả.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const G = path.resolve(__dirname, '..', '..', '..');
const { taoDom } = require(path.join(G, 'tests/dom_gia.cjs'));

// ── Bộ giải cascade ──
function napLuat(src, layer, out) {
  src = src.replace(/\/\*[\s\S]*?\*\//g, '');
  const block = (from) => { let d = 0; for (let k = from; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return k; } return src.length; };
  const walk = (a, b, lay) => {
    let k = a;
    while (k < b) {
      const ob = src.indexOf('{', k), sc = src.indexOf(';', k);
      if (ob < 0 || ob >= b) break;
      if (sc >= 0 && sc < ob && /^\s*@/.test(src.slice(k, sc))) { k = sc + 1; continue; } // @layer ui, man;
      const pre = src.slice(k, ob).trim(), end = block(ob);
      if (/^@layer\s+(\w+)/.test(pre)) walk(ob + 1, end, { ui: 0, man: 1 }[/^@layer\s+(\w+)/.exec(pre)[1]]);
      else if (!pre.startsWith('@')) {
        const decl = {};
        for (const d of src.slice(ob + 1, end).split(/;(?![^(]*\))/)) {
          const c = d.indexOf(':'); if (c < 0) continue;
          const p = d.slice(0, c).trim(), v = d.slice(c + 1).trim().replace(/\s*!important$/, '');
          if (p === 'border') { const [w, s, ...col] = v.split(/\s+(?![^(]*\))/); Object.assign(decl, { 'border-width': w, 'border-style': s, 'border-color': col.join(' ') }); delete decl['border-top-color']; }
          else decl[p] = v;
        }
        for (const s of tachDanhSach(pre.replace(/"[^"]*"/g, (q) => q.replace(/[()[\],>+~ ]/g, '_')))) out.push({ sel: s, layer: lay, order: out.length, decl });
      }
      k = end + 1;
    }
  };
  walk(0, src.length, layer);
}
const tachDanhSach = (s) => { const r = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(' || ch === '[') d++; if (ch === ')' || ch === ']') d--; if (ch === ',' && !d) { r.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) r.push(cur.trim()); return r; };
// Một compound: tag?, .lớp, [thuộc tính], :is/:not/:where(...), :pseudo khác (không khớp)
function compound(s) {
  const c = { tag: null, cls: [], attr: [], fn: [], bad: false, spec: [0, 0, 0] };
  let i = 0, m;
  while (i < s.length) {
    const r = s.slice(i);
    if ((m = /^[a-z][\w-]*|^\*/.exec(r))) { if (m[0] !== '*') { c.tag = m[0]; c.spec[2]++; } }
    else if ((m = /^\.([\w-]+)/.exec(r))) { c.cls.push(m[1]); c.spec[1]++; }
    else if ((m = /^\[([\w-]+)(?:([~^$*|]?)=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]/.exec(r))) { if (m[2]) c.bad = true; c.attr.push([m[1], m[3] ?? m[4] ?? m[5]]); c.spec[1]++; }
    else if ((m = /^:(is|not|where|has)\(/.exec(r))) {
      let d = 1, k = m[0].length; while (d) { if (r[k] === '(') d++; if (r[k] === ')') d--; k++; }
      const arg = r.slice(m[0].length, k - 1); m = [r.slice(0, k), m[1]];
      if (m[1] === 'has') c.fn.push(['has', []]);
      else { const alts = tachDanhSach(arg).map(chuoi); c.fn.push([m[1], alts]); if (m[1] !== 'where') { const sp = alts.map((a) => a.spec).sort(cmpSpec).pop(); c.spec = c.spec.map((x, j) => x + sp[j]); } }
    } else if ((m = /^::?[\w-]+(\([^)]*\))?/.exec(r))) { c.bad = true; c.spec[1]++; } // :hover, :focus-visible, :empty, ::-webkit-…: không khớp ở đây
    else throw new Error('không hiểu bộ chọn: ' + s);
    i += m[0].length;
  }
  return c;
}
const cmpSpec = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
function chuoi(sel) {
  let pseudo = null; const pm = /::([\w-]+)$/.exec(sel); if (pm) { pseudo = pm[1]; sel = sel.slice(0, pm.index); }
  const parts = []; let d = 0, cur = '', comb = null;
  if (/[+~](?![^(\[]*[)\]])/.test(sel.replace(/\([^()]*\)/g, '()'))) return { parts: [[{ bad: true, spec: [0, 0, 0] }, null]], pseudo, spec: [0, 0, 0] }; // tổ hợp anh em: không khớp phần tử nào ở đây
  for (let k = 0; k < sel.length; k++) {
    const ch = sel[k]; if (ch === '(' || ch === '[') d++; if (ch === ')' || ch === ']') d--;
    if (!d && (ch === ' ' || ch === '>')) { if (cur) { parts.push([compound(cur), comb]); cur = ''; comb = ' '; } if (ch === '>') comb = '>'; continue; }
    cur += ch;
  }
  if (cur) parts.push([compound(cur), comb]);
  const spec = parts.reduce((s, [c]) => s.map((x, j) => x + c.spec[j]), [0, 0, 0]);
  return { parts, pseudo, spec };
}
const khop1 = (el, c) => !c.bad && (!c.tag || el.tag === c.tag) && c.cls.every((x) => el.cls.includes(x)) && c.attr.every(([k, v]) => k in el.attr && (v === undefined || el.attr[k] === v))
  && c.fn.every(([f, alts]) => (f === 'has' ? false : f === 'not' ? !alts.some((a) => khopChuoi(a, [el])) : alts.some((a) => khopChuoi(a, [el]))));
function khopChuoi(ch, path) { // path: tổ tiên → phần tử
  const di = (pi, ei) => {
    if (ei < 0 || !khop1(path[ei], ch.parts[pi][0])) return false;
    if (pi === 0) return true;
    if (ch.parts[pi][1] === '>') return di(pi - 1, ei - 1);
    for (let e = ei - 1; e >= 0; e--) if (di(pi - 1, e)) return true;
    return false;
  };
  return di(ch.parts.length - 1, path.length - 1);
}
const LUAT = [];
napLuat(fs.readFileSync(path.join(G, 'ui/ui.css'), 'utf8'), 0, LUAT);
napLuat(fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.css'), 'utf8'), 1, LUAT);
for (const l of LUAT) l.ch = chuoi(l.sel);
const el = (s) => { const m = /^([a-z]+)?((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/.exec(s); const attr = {}; for (const a of (m[3] || '').matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) attr[a[1]] = a[2] ?? ''; return { tag: m[1] || 'span', cls: (m[2] || '').split('.').filter(Boolean), attr }; };
/** Kiểu đã giải của phần tử cuối trong chuỗi (cách bằng ' '), theme frost hay midnight, pseudo (before) nếu có. Trả các khai báo thắng. */
function tinh(chuoiEl, theme, pseudo = null) {
  const path = [el(`html[data-theme="${theme}"]`), el('body'), ...chuoiEl.split(' ').map(el)];
  const win = {};
  for (const l of LUAT) {
    if (l.ch.pseudo !== pseudo || !khopChuoi(l.ch, path)) continue;
    for (const [p, v] of Object.entries(l.decl)) {
      const cu = win[p], moi = { v, layer: l.layer, spec: l.ch.spec, order: l.order };
      if (!cu || moi.layer > cu.layer || (moi.layer === cu.layer && (cmpSpec(moi.spec, cu.spec) > 0 || (cmpSpec(moi.spec, cu.spec) === 0 && moi.order > cu.order)))) win[p] = moi;
    }
  }
  return Object.fromEntries(Object.entries(win).map(([k, o]) => [k, o.v]));
}
const MAC_DINH = { 'box-shadow': 'none', transform: 'none', animation: 'none', 'stroke-width': '1.8' /* thuộc tính của icon() */, position: 'static', background: 'none' };
const lay = (o, p) => o[p] ?? MAC_DINH[p];

const PROPS = ['width', 'height', 'border-radius', 'display', 'border-width', 'border-style', 'border-color', 'background', 'color', 'box-shadow', 'transform', 'animation', 'opacity'];
const SVG = ['width', 'height', 'stroke-width'];
const BEFORE = ['content', 'position', 'inset', 'border-radius', 'border-width', 'border-style', 'border-color', 'border-top-color', 'animation'];
const CAP = [['jk-si.ok', 's-done'], ['jk-si.err', 's-fail'], ['jk-si.warn', 's-wait'], ['jk-si.idle', 's-rej'], ['jk-si.run', 's-run']];

test('AC-650 Frost: .jk-si mỗi trạng thái có kiểu đã giải bằng ô stepper cùng trạng thái (vòng 20, viền 1 px, màu s-*; svg 12, nét 1.8; Running có cung xoay như s-run)', () => {
  for (const [si, st] of CAP) {
    const a = tinh(`div.jk-stc span.${si}`, 'frost'), b = tinh(`div.jk-steps span.jk-step.${st}`, 'frost');
    for (const p of PROPS) assert.equal(lay(a, p), lay(b, p), `${si} ~ ${st}: ${p}`);
    const as = tinh(`div.jk-stc span.${si} svg.ico`, 'frost'), bs = tinh(`div.jk-steps span.jk-step.${st} svg.ico`, 'frost');
    for (const p of SVG) assert.equal(lay(as, p), lay(bs, p), `${si} svg ~ ${st}: ${p}`);
    assert.equal(lay(as, 'width'), '12px'); assert.equal(lay(as, 'stroke-width'), '1.8');
  }
  assert.equal(tinh('div.jk-steps span.jk-step.s-done', 'frost').width, '20px', 'ô stepper Frost vẫn 20 (không đổi ở việc này)');
  assert.equal(tinh('div.jk-steps span.jk-step.s-done', 'frost')['border-width'], '1px');
  const a = tinh('div.jk-stc span.jk-si.run', 'frost', 'before'), b = tinh('div.jk-steps span.jk-step.s-run', 'frost', 'before');
  for (const p of BEFORE) assert.equal(a[p], b[p], 'Running ::before ~ s-run::before: ' + p);
  assert.equal(lay(tinh('div.jk-stc span.jk-si.run', 'frost'), 'position'), 'relative');
});

test('AC-650 Frost: không còn nét 2.6 ở icon trạng thái; svg của màn thuộc thang {12,15,16,20} (nút, nhãn hàng 15; chip 12; khối, callout 16; KPI 20; pod khởi động 12)', () => {
  for (const s of ['ok', 'err', 'warn', 'idle', 'run']) assert.notEqual(lay(tinh(`div.jk-stc span.jk-si.${s} svg.ico`, 'frost'), 'stroke-width'), '2.6', s);
  const CHO = {
    'div.jk-stat-ic svg.ico': '20px',
    'div.jk-act button.btn.ghost.icon.sm svg.ico': '15px', // Open, Log
    'div.jk-act button.btn.sm.jk-fix svg.ico': '15px', 'div.jk-act a.btn.sm.jk-fix svg.ico': '15px',
    'span.jk-ag-l svg.ico': '15px', 'span.jk-ag-e svg.ico': '15px', 'span.jk-w svg.ico': '15px', 'span.jk-rp-next svg.ico': '15px', 'div.jk-why-h svg.ico': '15px',
    'span.jk-mark svg.ico': '12px', 'span.badge.warn.jk-wb svg.ico': '12px',
    'button.jk-ab.r-run svg.ico': '12px', 'button.jk-ab.r-start svg.ico': '12px', 'button.jk-ab.r-stop svg.ico': '12px', 'button.jk-ab.r-ready svg.ico': '12px',
    'div.jk-sonarbar svg.ico': '16px', 'div.callout.jk-rp-warn svg.ico': '16px', 'div.callout.err.jk-err svg.ico': '16px', 'div.jk-list label.search svg.ico': '16px',
  };
  for (const [k, w] of Object.entries(CHO)) {
    const t = tinh(k, 'frost');
    assert.equal(t.width, w, k); assert.equal(t.height, w, k);
    assert.ok(['12px', '15px', '16px', '20px'].includes(t.width), k);
  }
});

test('AC-650 Midnight không đổi: .jk-si như prototype (18, nét 2.6, Rejected 16 không vòng), chip 11, nút hàng 13', () => {
  assert.equal(tinh('div.jk-stc span.jk-si.ok', 'midnight').width, '18px');
  assert.equal(tinh('div.jk-stc span.jk-si.ok svg.ico', 'midnight')['stroke-width'], '2.6');
  assert.equal(tinh('div.jk-stc span.jk-si.idle svg.ico', 'midnight').width, '16px');
  assert.equal(tinh('div.jk-stc span.jk-si.idle', 'midnight')['border-width'], undefined);
  assert.equal(tinh('span.badge.warn.jk-wb svg.ico', 'midnight').width, '11px');
  assert.equal(tinh('div.jk-act button.btn.ghost.icon.sm svg.ico', 'midnight').width, '13px');
  assert.equal(tinh('button.jk-ab.r-start svg.ico', 'midnight').width, '11px');
});

// ── Glyph: mã thật jenkins.js + ui/jig.js trên DOM giả ──
const realTimeout = setTimeout, realInterval = setInterval; // hẹn giờ của mã đang thử không giữ tiến trình sống
globalThis.setTimeout = (...a) => { const t = realTimeout(...a); t.unref?.(); return t; };
globalThis.setInterval = (...a) => { const t = realInterval(...a); t.unref?.(); return t; };
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete'; doc.hidden = false;
const view = doc.createElement('main'); view.id = 'view'; doc.body.append(view);
const nghe = {};
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener() {}, dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; },
  CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } }, localStorage: { getItem: () => null, setItem() {} }, innerWidth: 1180, innerHeight: 760,
  location: { hash: '#jenkins', reload() {} }, history: { replaceState() {} }, navigator: {}, console: { error() {} }, top: { location: { hash: '' } }, JIG_DU_AN: 'pay', JIG_ENVS: ['SIT', 'PT', 'UAT', 'PREPROD'],
};
globalThis.document = doc;
let M;
const tmp = path.join(os.tmpdir(), `jig-jk-frost-icon-${process.pid}.mjs`);
test.before(async () => {
  M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href);
  fs.writeFileSync(tmp, fs.readFileSync(path.join(G, 'man/jenkins/trang/jenkins.js'), 'utf8').replace("from '/ui/jig.js'", `from '${pathToFileURL(path.join(G, 'ui/jig.js')).href}'`));
  await import(pathToFileURL(tmp).href);
  fs.rmSync(tmp, { force: true });
});
test.after(() => fs.rmSync(tmp, { force: true }));
const theme = (t) => { if (t) doc.documentElement.dataset.theme = t; else delete doc.documentElement.dataset.theme; };
const norm = (h) => { const t = doc.createElement('div'); t.innerHTML = String(h); return t.innerHTML; }; // cùng cách viết lại của DOM giả
const ic = (n) => norm(M.icon(n)), icr = (n) => String(M.icon(n));
const FR = { running: ['run', 'upload'], waiting: ['warn', 'clock'], failed: ['err', 'x'], rejected: ['idle', 'x'], success: ['ok', 'check'] };

test('AC-650 Frost: glyph theo bộ STEP_FR (check, x, clock, upload; Rejected là x có vòng); chip Waiting approval là clock; Midnight giữ chuỗi cũ', () => {
  const J = M.JIG.jenkins;
  theme(null);
  const mid = Object.fromEntries(Object.keys(FR).map((s) => [s, J.stIcon({ status: s })]));
  assert.equal(mid.running, '<span class="spin" aria-label="Running"></span>');
  assert.equal(mid.waiting, `<span class="jk-si warn" aria-label="Waiting">${icr('hourglass')}</span>`);
  assert.equal(mid.rejected, `<span class="jk-si idle" aria-label="Rejected">${icr('close')}</span>`);
  const w = { status: 'waiting', steps: [], since: Date.now() };
  assert.ok(J.note(w).includes(icr('hourglass')));
  theme('frost');
  for (const [s, [c, n]] of Object.entries(FR)) {
    const h = J.stIcon({ status: s });
    assert.ok(h.startsWith(`<span class="jk-si ${c}"`), s + ': ' + h);
    assert.ok(h.includes(icr(n)), s + ' glyph ' + n);
    assert.ok(!h.includes(icr('hourglass')) && !h.includes(icr('close')) && !h.includes('class="spin"'), s);
  }
  assert.ok(J.note(w).includes(icr('clock')) && !J.note(w).includes(icr('hourglass')));
  theme(null);
});

test('AC-650 Đổi theme lúc chạy: icon trạng thái và chip Waiting approval vẽ lại tại chỗ (Midnight → Frost → Midnight), ô chọn Replay không bị đụng', () => {
  const J = M.JIG.jenkins;
  theme(null);
  view.innerHTML = Object.keys(FR).map((s) => `<span class="jk-stc">${J.stIcon({ status: s })}</span>`).join('')
    + '<span class="jk-stc"><input type="checkbox" class="check jk-rck" data-rsel aria-label="Select web #9 for replay"></span>'
    + `<span class="badge warn jk-wb">${ic('hourglass')}Waiting approval</span>`;
  const truoc = view.innerHTML;
  theme('frost'); window.dispatchEvent(new window.CustomEvent('jig-theme'));
  const cells = view.querySelectorAll('.jk-stc');
  Object.entries(FR).forEach(([s, [c, n]], k) => { assert.equal(cells[k].innerHTML, norm(J.stIcon({ status: s }))); assert.ok(cells[k].innerHTML.includes(ic(n)) && cells[k].innerHTML.includes(`jk-si ${c}`), s); });
  assert.ok(cells[5].querySelector('[data-rsel]'), 'ô chọn Replay giữ nguyên');
  assert.ok(view.querySelector('.jk-wb').innerHTML.includes(ic('clock')));
  assert.ok(!view.innerHTML.includes(ic('hourglass')));
  theme(null); window.dispatchEvent(new window.CustomEvent('jig-theme'));
  assert.equal(view.innerHTML, truoc, 'về Midnight ra đúng DOM cũ');
});

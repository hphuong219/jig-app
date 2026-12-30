// FR-133, AC-202: mọi lời gọi ghi của các trang và của app đối chiếu với bảng đường ở cau/routes.py khi REQUIRE_PROJECT_HEADER = True.
// Nguồn là trang cầu thật phục vụ (đã ghép chung.js, module SSH, window.JIG_DU_AN), tách thành token nên chú thích, chuỗi và regex không gây nhầm. Đường không có
// trong cầu, đường không đọc được từ mã, hay đường gắn Project đi bằng lối không qua lớp gắn header thì đỏ. Lớp gắn header thật của từng trang chạy trong vm, header
// nó ra được gửi thật tới cầu (tests/duong_ghi_cau.py: cầu thật ở thư mục tạm, không cho mở tiến trình con hay nối mạng).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const vm = require('node:vm');
const { spawn } = require('node:child_process');
const G = process.env.JIG_GOC || path.join(__dirname, '..');
const THIEU = 'did not say which project', NGOAI = 'could not tell which project';

// ── Tách token ──
// k: 'ten' (tên, số), 'chu' (chuỗi; v là giá trị), 'mau' (template), 'rx', 'dau' (dấu câu). i, j là vị trí trong mã.
const TRUOC_RX = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'await', 'yield', 'instanceof']);
const TEN = /[\p{ID_Start}$_][\p{ID_Continue}$]*/uy, SO = /\d[\w.]*/y;
function tach(s) {
  const ds = [];
  let i = 0;
  const them = (k, v, j) => { ds.push({ k, v, i, j }); i = j; };
  while (i < s.length) {
    const c = s[i], t = ds.at(-1);
    if (/\s/.test(c)) { i++; continue; }
    if (s.startsWith('//', i)) { const n = s.indexOf('\n', i); i = n < 0 ? s.length : n; continue; }
    if (s.startsWith('/*', i)) { const e = s.indexOf('*/', i + 2); if (e < 0) throw new Error('chú thích không đóng ở ' + s.slice(i, i + 60)); i = e + 2; continue; }
    if (c === "'" || c === '"') { let j = i + 1; while (s[j] !== c) { if (j >= s.length || s[j] === '\n') throw new Error('chuỗi không đóng ở ' + s.slice(Math.max(0, i - 60), i + 60)); j += s[j] === '\\' ? 2 : 1; } const tho = s.slice(i, j + 1); them('chu', tho.includes('\\') ? vm.runInThisContext(tho) : tho.slice(1, -1), j + 1); continue; }
    if (c === '`') {
      // template: nhảy qua, mã trong ${…} tách riêng rồi nối vào để không lọt lời gọi nào
      let j = i + 1; const trong = [];
      while (s[j] !== '`') {
        if (j >= s.length) throw new Error('template không đóng ở ' + s.slice(i, i + 80));
        if (s[j] === '\\') j += 2;
        else if (s[j] === '$' && s[j + 1] === '{') { const a = j + 2; let sau = 1; j = a; while (sau) { if (j >= s.length) throw new Error('${ không đóng ở ' + s.slice(a - 2, a + 80)); const x = s[j]; if (x === '`' || x === "'" || x === '"') { j = quaChu(s, j); continue; } if (x === '{') sau++; if (x === '}') sau--; j++; } trong.push([a, j - 1]); } else j++;
      }
      them('mau', s.slice(i, j + 1), j + 1);
      for (const [a, b] of trong) { ds.push({ k: 'dau', v: '${', i: a, j: a }); for (const x of tach(s.slice(a, b))) ds.push({ ...x, i: x.i + a, j: x.j + a }); ds.push({ k: 'dau', v: '}$', i: b, j: b }); }
      continue;
    }
    if (c === '/' && (!t || (t.k === 'dau' && ![')', ']', '}', '}$'].includes(t.v)) || (t.k === 'ten' && TRUOC_RX.has(t.v)) || (t.v === ')' && sauIf(ds)) || (t.v === '}' && s[i - 1] === '\n'))) {
      let j = i + 1, lop = false;
      while (s[j] !== '/' || lop) { if (s[j] === '\\') j++; else if (s[j] === '[') lop = true; else if (s[j] === ']') lop = false; else if (s[j] === '\n') throw new Error('regex hỏng ở ' + s.slice(i, i + 60)); j++; }
      j++; while (/[a-z]/.test(s[j] || '')) j++;
      them('rx', s.slice(i, j), j); continue;
    }
    TEN.lastIndex = SO.lastIndex = i;
    const m = TEN.exec(s) || SO.exec(s);
    if (m) { them('ten', m[0], i + m[0].length); continue; }
    const d = ['=>', '===', '!==', '...', '?.', '==', '!=', '&&', '||', '??', '++', '--', '>=', '<='].find((x) => s.startsWith(x, i)) || c;
    them('dau', d, i + d.length);
  }
  return ds;
}
function quaChu(s, j) { const c = s[j++], dau = j; while (s[j] !== c) { if (j >= s.length) throw new Error('chuỗi không đóng ở ' + s.slice(dau - 1, dau + 80)); if (s[j] === '\\') j += 2; else if (c === '`' && s[j] === '$' && s[j + 1] === '{') { let sau = 1; j += 2; while (sau) { if (j >= s.length) throw new Error('${ không đóng'); const x = s[j]; if (x === '`' || x === "'" || x === '"') { j = quaChu(s, j); continue; } if (x === '{') sau++; if (x === '}') sau--; j++; } } else j++; } return j + 1; }
// `if (…) /rx/`: dấu ) đóng điều kiện thì sau nó là regex
function sauIf(ds) { let sau = 0; for (let n = ds.length - 1; n >= 0; n--) { if (ds[n].v === ')' && ds[n].k === 'dau') sau++; if (ds[n].v === '(' && ds[n].k === 'dau' && !--sau) return ['if', 'while', 'for'].includes(ds[n - 1] && ds[n - 1].v); } return false; }
const MO = new Set(['(', '[', '{', '${']), DONG = new Set([')', ']', '}', '}$']);
const la = (t, v) => t && t.k === 'dau' && t.v === v;
// Đối số của lời gọi có dấu ( ở vị trí n: mảng các đoạn token; cuoi là vị trí dấu )
function doiSo(ds, n) {
  const ra = [[]]; let sau = 0;
  for (let i = n + 1; ; i++) {
    const t = ds[i]; if (!t) throw new Error('ngoặc không đóng');
    if (t.k === 'dau') { if (!sau && t.v === ')') return { ra: ra.length === 1 && !ra[0].length ? [] : ra, cuoi: i }; if (MO.has(t.v)) sau++; if (DONG.has(t.v)) sau--; if (!sau && t.v === ',') { ra.push([]); continue; } }
    ra.at(-1).push(t);
  }
}
// Các giá trị chuỗi có thể có của một biểu thức: chuỗi, a ? 's' : 't', nối bằng +, ngoặc. Không đọc được thì null.
function giaTri(ts) {
  if (!ts.length) return null;
  if (ts.length === 1) return ts[0].k === 'chu' ? [ts[0].v] : null;
  const cat = (v) => { let sau = 0; for (let i = 0; i < ts.length; i++) { const t = ts[i]; if (t.k !== 'dau') continue; if (MO.has(t.v)) sau++; else if (DONG.has(t.v)) sau--; else if (!sau && t.v === v) return i; } return -1; };
  const h = cat('?');
  if (h > 0) { let sau = 0, q = 0; for (let i = h + 1; i < ts.length; i++) { const t = ts[i]; if (t.k !== 'dau') continue; if (MO.has(t.v)) sau++; else if (DONG.has(t.v)) sau--; else if (!sau && t.v === '?') q++; else if (!sau && t.v === ':') { if (q--) continue; const a = giaTri(ts.slice(h + 1, i)), b = giaTri(ts.slice(i + 1)); return a && b ? [...a, ...b] : null; } } return null; }
  const c = cat('+');
  if (c > 0) { const a = giaTri(ts.slice(0, c)), b = giaTri(ts.slice(c + 1)); return a && b ? a.flatMap((x) => b.map((y) => x + y)) : null; }
  if (la(ts[0], '(') && la(ts.at(-1), ')')) return giaTri(ts.slice(1, -1));
  return null;
}
const chuCua = (s, t, n = 70) => s.slice(Math.max(0, t.i - 30), t.i + n).replace(/\s+/g, ' ');

// ── Đọc một trang ──
// TRAN: fetch chưa bọc, không gắn header. Hàm gửi (gui, guiDa, post, postTim) tự tìm theo định nghĩa: const X = (…đường…) => fetch(đường, {method:'POST'}).
const TRAN = ['fetchGoc', 'goc'];
const laTen = (t, ds) => t && t.k === 'ten' && ds.includes(t.v);
function docTrang(s) {
  const ds = tach(s), goi = [], loi = [], ham = {}, daNhan = new Set();
  // 1. lời gọi fetch có method: 'POST'
  ds.forEach((t, n) => {
    if (!laTen(t, ['fetch', ...TRAN]) || !la(ds[n + 1], '(')) return;
    const cha = la(ds[n - 1], '.') || la(ds[n - 1], '?.') ? ds[n - 2].v : '';
    const { ra, cuoi } = doiSo(ds, n + 1), o = ra[1] || [];
    const mi = []; let sau = 0;
    o.forEach((x, i) => { if (x.k === 'dau' && MO.has(x.v)) sau++; else if (x.k === 'dau' && DONG.has(x.v)) sau--; else if (sau === 1 && laTen(x, ['method']) && !la(o[i - 1], '.')) mi.push(i); });
    if (!mi.length) return;
    mi.forEach((i) => daNhan.add(o[i]));
    const gt = la(o[mi[0] + 1], ':') ? giaTri([o[mi[0] + 2]]) : null;
    if (mi.length > 1 || !gt || !['POST', 'GET'].includes(gt[0])) return loi.push('method lạ: ' + chuCua(s, t, 120));
    if (gt[0] === 'GET') return;
    if (cha && cha !== 'window') return loi.push(`fetch của cửa sổ khác (${cha}.fetch): ` + chuCua(s, t));
    const p = giaTri(ra[0]), tran = TRAN.includes(t.v), tuDat = o.some((x) => x.k === 'chu' && /^x-jig-project$/i.test(x.v)) || o.some((x, i) => la(x, '...') && laTen(o[i + 1], ['daDau'])) || o.some((x) => laTen(x, ['dauYc']));
    if (p) return goi.push(...p.map((duong) => ({ duong, qua: t.v, tran, tuDat, chu: chuCua(s, t) })));
    // hàm gửi: đối số đầu là một tham số
    if (ra[0].length !== 1 || ra[0][0].k !== 'ten') return loi.push('không đọc được đường của ' + t.v + ': ' + chuCua(s, t, 110));
    let d = n, ten = null, ts = null;
    for (d = n; d > n - 40 && d > 0 && !ten; d--) {
      if (!la(ds[d], '=>')) continue;
      // tham số: (a, b) => hay a =>; trước nó là async (nếu có), = và tên hàm
      let b = d - 1; ts = [ds[b].v];
      if (la(ds[b], ')')) { let z = 0; for (; b >= 0; b--) { if (la(ds[b], ')')) z++; if (la(ds[b], '(') && !--z) break; } ts = doiSo(ds, b).ra.map((x) => x[0].v); }
      let e = b - 1; if (laTen(ds[e], ['async'])) e--;
      if (!la(ds[e], '=') || ds[e - 1].k !== 'ten') break;
      ten = ds[e - 1].v; d = e + 2;
    }
    if (!ten || !ts.includes(ra[0][0].v)) return loi.push('POST tới đường trong biến, không phải hàm gửi: ' + chuCua(s, t, 110));
    if (ham[ten]) return loi.push('hai hàm gửi cùng tên ' + ten);
    // thân định nghĩa: tới ; hay , ở mức ngoài cùng
    let muc = 0, het = d; for (; het < ds.length; het++) { const x = ds[het]; if (x.k !== 'dau') continue; if (MO.has(x.v)) muc++; else if (DONG.has(x.v)) { if (!muc) break; muc--; } else if (!muc && (x.v === ';' || x.v === ',')) break; }
    ham[ten] = { i: ts.indexOf(ra[0][0].v), tran, tuDat, ma: s.slice(ds[d].i, ds[het - 1].j), cho: ds[d - 2] };
  });
  // 2. mọi `method:` còn lại, XMLHttpRequest, sendBeacon, Request, form
  ds.forEach((t, n) => {
    if (laTen(t, ['method']) && la(ds[n + 1], ':') && !la(ds[n - 1], '.') && !daNhan.has(t) && !la(ds[n - 1], '?')) loi.push('method ngoài lời gọi fetch: ' + chuCua(s, t));
    if (laTen(t, ['sendBeacon', 'Request']) && la(ds[n + 1], '(')) loi.push(t.v + ' không qua lớp gắn header: ' + chuCua(s, t));
    if (laTen(t, ['open']) && la(ds[n - 1], '.') && la(ds[n + 1], '(') && ds[n + 2].k === 'chu' && /^[A-Z]+$/.test(ds[n + 2].v)) { const p = giaTri(doiSo(ds, n + 1).ra[1] || []); if (!p) loi.push('XHR không đọc được đường: ' + chuCua(s, t)); else if (ds[n + 2].v !== 'GET') goi.push(...p.map((duong) => ({ duong, qua: 'XHR', tran: true, chu: chuCua(s, t) }))); }
    if (laTen(t, ['fetch']) && !la(ds[n + 1], '(') && !la(ds[n + 1], ':')) {
      if ((la(ds[n - 1], '.') || la(ds[n - 1], '?.')) && !laTen(ds[n - 2], ['window', 'top', 'parent', 'self', 'globalThis', 'contentWindow'])) return;  // trường dữ liệu tên fetch
      const w = la(ds[n - 1], '.') && laTen(ds[n - 2], ['window']), truoc = ds[n - 3], sau = ds[n + 1];
      const lop = w && (la(sau, '=') || la(sau, ')') || (la(truoc, '=') && (la(sau, ';') || la(sau, '.') || la(sau, ','))));
      if (!lop) loi.push('fetch dùng như giá trị: ' + chuCua(s, t));
      else if (la(truoc, '=') && !TRAN.includes(ds[n - 4].v)) loi.push('tên lạ giữ fetch gốc: ' + chuCua(s, t));
    }
  });
  // 3. lời gọi các hàm gửi; hàm gửi dùng như giá trị thì không biết nó gửi gì
  const boBien = new Set(ds.filter((t, n) => t.k === 'ten' && laTen(ds[n - 1], ['const', 'let']) && la(ds[n + 1], '=')).map((t) => t));
  ds.forEach((t, n) => {
    if (t.k !== 'ten' || !ham[t.v] || t === ham[t.v].cho || la(ds[n - 1], '.') || la(ds[n - 1], '?.')) return;
    if (la(ds[n + 1], '(')) {
      const a = doiSo(ds, n + 1).ra, p = giaTri(a[ham[t.v].i] || []);
      if (!p) return loi.push(`không đọc được đường của ${t.v}: ` + chuCua(s, t, 110));
      return goi.push(...p.map((duong) => ({ duong, qua: t.v, tran: ham[t.v].tran, tuDat: ham[t.v].tuDat, chu: chuCua(s, t) })));
    }
    if (la(ds[n + 1], ':') && !la(ds[n - 1], '?')) return;  // khoá của object
    if (boBien.has(t) || BIEN_TRUNG.some((r) => r.test(chuCua(s, t, 60)))) return;  // biến cục bộ trùng tên, kể đích danh
    loi.push(`${t.v} dùng như giá trị: ` + chuCua(s, t));
  });
  return { ds, goi, loi, ham };
}
// Biến cục bộ tên `gui` không phải hàm gửi: số thứ tự lượt đọc ở cho.js, nút «I sent it» ở chung.js.
const BIEN_TRUNG = [/ctGui|if\(gui<ctCuoi|max\(ctCuoi,gui\)/, /,gui=el\('button','I sent it'|\[chep,gui,huy\]|,gui,chep,huy\)|gui\.(hidden|focus|onclick)/];

// ── Cầu thật ──
let cau, dap = null;
const gui1 = (p, dau = {}, { that = false, method = 'POST' } = {}) => new Promise((ok, sai) => {
  const b = method === 'POST' ? '{}' : '';
  const r = http.request({ host: '127.0.0.1', port: dap.cong, path: p, method, headers: { ...(method === 'POST' ? { Origin: `http://127.0.0.1:${dap.cong}`, 'Content-Type': 'application/json', 'Content-Length': b.length } : {}), ...(that ? { 'X-Thu': 'that' } : {}), ...dau } }, (x) => {
    let s = ''; x.setEncoding('utf8'); x.on('data', (d) => { s += d; }); x.on('end', () => { let j = null; try { j = JSON.parse(s); } catch {} ok({ ma: x.statusCode, j, s }); });
  });
  r.setTimeout(8000, () => r.destroy(new Error('cầu không trả lời ' + p))); r.on('error', sai); r.end(b);
});
const TRANG = {}, MA = {}, KQ = {};
// FR-169 (Midnight): trang và shell có thể có <script type="module"> nội tuyến (import từ /ui/jig.js); mã của nó cũng được đọc, bỏ dòng import
const script = (h) => [...h.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g)].map((m) => m[1].replace(/^import [^;]*;$/gm, '')).join('\n;\n');
// Jig Midnight: trang của màn dựng lại có mã màn là <script type="module"> (cú pháp ES hiện đại mà bộ tách token ở trên không nhằm đọc). Phần script thường
// (JIG_DU_AN, chung.js với lớp bọc fetch) vẫn đọc như cũ; lời gọi ghi của module đọc theo khuôn của màn: JIG.post('/x') (fetch đã bọc của trang),
// C.post(<Project>, '/x'), postP('/x', …, <Project>) (gắn X-Jig-Project của dòng), busyCall('<câu>', '/x', …), sendReplay('/x', …), call('/x', { … }).
const MOD = new Set();
const thuong = (h) => [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n;\n');
const goiModule = (h) => { const m = [...h.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map((x) => x[1]).join('\n'), ra = [];
  const goc = (x) => x.replace(/^\/cho\/(?=duyet)/, '/').replace(/^\/setup\/(?=ma|cai-aws|aws\/)/, '/cai-dat/'); // bí danh NEW của màn về đường trong bảng
  for (const r of [/\b(?:post|postP|projPost|sendReplay)\(\s*(?:[^,()'"`]*(?:\([^()]*\)[^,()'"`]*)*,\s*)?["'`](\/[a-z][a-z0-9/-]*)["'`]/g, /\bbusyCall\(\s*["'`][^"'`]*["'`],\s*["'`](\/[a-z][a-z0-9/-]*)["'`]/g,
    /\bcall\(\s*["'`](\/[a-z][a-z0-9/-]*)["'`],\s*\{/g, /\bpost\(\s*[\w.]+\s*\?\s*["'`](\/[a-z][a-z0-9/-]*)["'`]\s*:\s*["'`](\/[a-z][a-z0-9/-]*)["'`]/g])
    for (const x of m.matchAll(r)) for (const d of x.slice(1).filter(Boolean)) ra.push({ duong: goc(d), qua: 'JIG.post', tran: false, tuDat: false, chu: m.slice(Math.max(0, x.index - 30), x.index + 70).replace(/\s+/g, ' ') });
  return ra; };
test.before(async () => {
  cau = spawn('python3', [path.join(__dirname, 'duong_ghi_cau.py')], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, JIG_GOC: G } });
  let loi = ''; cau.stderr.on('data', (d) => { loi += d; });
  dap = await new Promise((ok, sai) => { let s = ''; cau.stdout.on('data', (d) => { s += d; if (s.includes('\n')) ok(JSON.parse(s.split('\n')[0])); }); cau.on('exit', () => sai(new Error('cầu không mở được: ' + loi.slice(-800)))); });
  for (const p of [...dap.trang, '/', '/cai-dat', '/ssh', '/ssh/tach']) {  // AC-392: trang Secrets 1.22 (lối vào cũ của /secret) đã gỡ
    const r = await gui1(dap.trang.includes(p) ? p + '?du_an=pay&ws=' : p, {}, { method: 'GET' });
    assert.equal(r.ma, 200, p); TRANG[p] = r.s;
    if (/<script type="module">/.test(r.s)) { MOD.add(p); MA[p] = thuong(r.s); KQ[p] = docTrang(MA[p]); KQ[p].goi.push(...goiModule(r.s)); } else { MA[p] = script(r.s); KQ[p] = docTrang(MA[p]); }
  }
});
// Đóng stdin để cầu tự tắt và dọn thư mục tạm; quá 3 giây mới giết.
test.after(async () => {
  if (!cau || cau.exitCode !== null) return;
  cau.removeAllListeners('exit');
  const het = new Promise((r) => cau.once('exit', r)), h = setTimeout(() => cau.kill('SIGKILL'), 3000);
  cau.stdin.end(); await het; clearTimeout(h);
});

// SSH và Khung: trang không có Project của riêng nó, chỉ được gửi đường của cả Mac. chung.js ở /ssh là mã dùng chung: hàm gửi gắn Project trong đó không được màn SSH gọi.
const CHUNG = fs.readFileSync(path.join(G, 'ui/chung.js'), 'utf8');
const ssh = (p) => p === '/ssh' || p === '/ssh/tach';
const chungGanProject = () => { const s = new Set(dap.du_an); const ten = []; for (const dong of CHUNG.split('\n')) { const m = /^(?:window\.|const |let )([\w$]+)\s*=/.exec(dong); if (m && docTrang(dong).goi.some((g) => s.has(g.duong))) ten.push(m[1]); } return ten; };

test('AC-202 bảng đường: hai bảng không chồng nhau, cầu thật đang bắt buộc header', () => {
  assert.equal(dap.bat_buoc, true);
  assert.ok(dap.du_an.length > 35 && dap.mac.length > 60 && !dap.du_an.some((x) => dap.mac.includes(x)));
});
test('AC-202 đọc được mọi lời gọi ghi của mọi trang: không đường nào nằm trong biến, không lối gửi lạ', () => {
  for (const [p, k] of Object.entries(KQ)) assert.deepEqual(k.loi, [], 'trang ' + p);
  // Midnight: trang module chỉ còn hàm gửi của chung.js (guiDa); lời gọi của màn đi qua fetch đã bọc (JIG.post) hay gắn header của dòng
  assert.deepEqual(Object.fromEntries(Object.entries(KQ).map(([p, k]) => [p, Object.keys(k.ham).sort().join()])), { '/cho': 'guiDa', '/jenkins': 'guiDa', '/git': 'guiDa', '/argo': 'guiDa', '/secret': 'guiDa', '/api': 'guiDa', '/': 'post,postTim', '/cai-dat': 'guiDa', '/ssh': 'guiDa', '/ssh/tach': 'gui,guiDa' });
  const so = Object.values(KQ).reduce((a, k) => a + k.goi.length, 0);
  assert.ok(so > 150 && KQ['/cai-dat'].goi.length > 25 && KQ['/secret'].goi.length > 8 && KQ['/ssh'].goi.length > 25, 'số lời gọi đọc được: ' + JSON.stringify(Object.fromEntries(Object.entries(KQ).map(([p, k]) => [p, k.goi.length]))));
});
test('AC-202 ngoài thẻ script không có lối gửi nào: không form tự gửi, không onclick gọi cầu, không script kèm thuộc tính mà có mã', () => {
  for (const [p, h] of Object.entries(TRANG)) {
    const ngoai = h.replace(/<script(?: type="module")?>[\s\S]*?<\/script>/g, '').replace(/<style>[\s\S]*?<\/style>/g, '');
    assert.deepEqual(ngoai.match(/<form[^>]*(action=|method=(?!"dialog"))|\son\w+=|formaction=|<script(?![^>]*\ssrc=)[^>]*>/gi) || [], [], p);
  }
});
// FR-173 (Midnight): cầu đã gỡ /vai, /vai/cong-cu, /vai/xong; trang Setup 1.22 còn khối What do you mainly do? là mã chết (GET /vai trả 404 nên khối tự ẩn,
// không tới được các POST này). Nợ của màn Setup: dựng lại theo FR-209 thì gỡ khối và bỏ tập này. Chỉ được bớt.
const NO_VAI = new Set();  // FR-209: màn Setup dựng lại không còn khối vai, tập này đã rỗng
// Đường gắn Project mà sau khi dựng lại theo Midnight không trang nào gọi nữa (nợ, chỉ được bớt; báo cáo đợt 1):
//  /duyet, /duyet/tu-choi: duyệt, từ chối một build của trang Jenkins 1.22 (FR-185 dời duyệt sang Waiting, Waiting dùng /duyet/nhieu kèm hanh_dong);
//  (/du-an/sm: Setup Midnight đã gọi lại khi thêm Project, D-19, D-42, nên không còn ở đây.)
//  /sm/do, /sm/day-lap: chỉ trang Secrets 1.22 gọi (gỡ ở AC-392); route giữ vì tests/pham_vi.py, tests/e2e_prod_kho.py còn dùng, chờ Q-3.
//  /sm/so, /sm/xoa (so hai tệp, xoá backup): không còn trang gọi; route giữ vì cau/confirm.py và test lõi còn khai.
//  (AC-620: /sm/lap, /sm/fetch đã gỡ khỏi cầu ở AC-619, Fetch là /sm/fetch-mot; không còn ở đây.)
const CHUA_GOI = new Set(['/duyet', '/duyet/tu-choi', '/sm/do', '/sm/day-lap', '/sm/so', '/sm/xoa']);
test('AC-620 cầu không còn POST /sm/lap, /sm/fetch (Fetch cũ của trang 1.22), CHUA_GOI không giữ chúng', () => {
  const co = new Set([...dap.du_an, ...dap.mac]);
  assert.deepEqual(['/sm/lap', '/sm/fetch'].filter((x) => co.has(x) || CHUA_GOI.has(x)), []);
});
test('AC-202 mọi đường trang gửi đều có trong cầu, không kèm ?… (cầu so nguyên đường POST)', () => {
  const co = new Set([...dap.du_an, ...dap.mac]), thieu = [];
  for (const [p, k] of Object.entries(KQ)) for (const g of k.goi) if (!co.has(g.duong) && !(p === '/cai-dat' && NO_VAI.has(g.duong))) thieu.push(`${p}: ${g.duong} · ${g.chu}`);
  assert.deepEqual(thieu, []);
});
test('AC-202 mọi đường ghi gắn Project ở cầu đều có trang gửi (bảng không còn đường chết)', () => {
  const gui = new Set(Object.values(KQ).flatMap((k) => k.goi.map((g) => g.duong)));
  assert.deepEqual(dap.du_an.filter((x) => !gui.has(x) && !CHUA_GOI.has(x)), []);
  assert.deepEqual([...CHUA_GOI].filter((x) => gui.has(x)), [], 'đường đã có trang gọi lại thì bỏ khỏi CHUA_GOI');
});
test('AC-202 fetch chưa bọc, XHR chỉ gửi đường của cả Mac', () => {
  const s = new Set(dap.du_an), xau = [];
  for (const [p, k] of Object.entries(KQ)) for (const g of k.goi) if (g.tran && s.has(g.duong)) xau.push(`${p}: ${g.qua} ${g.duong}`);
  assert.deepEqual(xau, []);
});
test('AC-202 Khung, màn SSH, cửa sổ tách SSH không có Project của trang: chỉ gửi đường của cả Mac', () => {
  const s = new Set(dap.du_an);
  assert.deepEqual(KQ['/'].goi.filter((g) => s.has(g.duong)), []);
  const cam = chungGanProject();
  assert.deepEqual(cam, [], 'FR-173: chung.js không còn hoiYeuCau gửi /yeu-cau (đường gắn Project)');
  for (const p of ['/ssh', '/ssh/tach']) {
    assert.ok(MA[p].includes(CHUNG), p + ' nhúng nguyên chung.js');
    const k = docTrang(MA[p].replace(CHUNG, ''));
    assert.deepEqual(k.loi, []);
    assert.deepEqual(k.goi.filter((g) => s.has(g.duong)), [], p);
    assert.deepEqual(k.ds.filter((t) => t.k === 'ten' && [...cam, 'guiDa'].includes(t.v)).map((t) => t.v), [], p);
  }
});
test('AC-202 app (main.swift): mọi POST tới cầu là đường của cả Mac', () => {
  const s = fs.readFileSync(path.join(G, 'app/main.swift'), 'utf8'), dong = s.split('\n'), ra = [];
  dong.forEach((d, i) => { if (/httpMethod = /.test(d)) { const m = /httpMethod = "(\w+)"/.exec(d); assert.ok(m, d); if (m[1] === 'GET') return; const u = /appendingPathComponent\("([^"]+)"\)/.exec(dong.slice(Math.max(0, i - 2), i).join('\n')); assert.ok(u, 'không đọc được đường: ' + dong[i - 1]); ra.push('/' + u[1]); } });
  assert.ok(ra.length >= 5, ra.join());
  assert.deepEqual(ra.filter((x) => !dap.mac.includes(x)), []);
});

// ── Lớp gắn header thật của trang ──
// Hố đen: mọi thuộc tính, lời gọi đều trả chính nó, để phần vẽ của chung.js chạy qua mà không cần DOM.
const hoDen = () => { const f = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : f), apply: () => f, construct: () => f, set: () => true, has: () => true, deleteProperty: () => true }); return f; };
function lop(p, { da = 'pay', ws = '', t = { du_an: { ma: 'pay' } }, coWs = true } = {}) {
  const gap = [], den = hoDen(), s = MA[p];
  const ctx = { document: den, navigator: den, matchMedia: () => den, MutationObserver: class { observe() {} }, Headers, URLSearchParams, console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, addEventListener() {}, requestAnimationFrame: () => 0, Event: class {},
    location: { pathname: p, origin: 'http://127.0.0.1', hash: '', search: '' }, sessionStorage: { getItem: (k) => (coWs && (k === 'jig-ws-dang') ? '{}' : null), setItem() {}, removeItem() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    fetch: async (u, o = {}) => { gap.push({ u, h: Object.fromEntries(new Headers(o.headers || {}).entries()), method: o.method }); return { ok: true, json: async () => den, clone() { return this; } }; } };
  ctx.window = ctx; ctx.self = ctx; ctx.top = p === '/cai-dat' ? { jigDuAn: () => da, jigWs: () => ({ ma: ws }) } : ctx;
  vm.createContext(ctx);
  if (p === '/') {
    const a = s.indexOf('const fetchGoc = window.fetch'), b = s.indexOf('\n};', a) + 3;
    assert.ok(a > 0 && b > a && s.slice(a, b).includes('window.fetch = (u, o) =>'), 'lớp của Khung');
    vm.runInContext(`let daCua=${JSON.stringify(da)},wsCua=${JSON.stringify(ws)};` + s.slice(a, b), ctx);
  } else {
    // phần đầu trang: window.JIG_DU_AN cầu chèn, rồi cả chung.js; Setup thêm lớp của nó
    const b = s.indexOf(CHUNG); assert.ok(b >= 0, p + ' có chung.js');
    const dau = /window\.JIG_DU_AN=.*\n/.exec(s.slice(0, b)); if (!ssh(p)) assert.ok(dau, p + ' có JIG_DU_AN'); else assert.equal(dau, null, p + ' không có JIG_DU_AN');
    vm.runInContext((dau ? dau[0] : '') + CHUNG, ctx);
    // Setup Midnight: lớp gắn Project, workspace của Khung nằm trong chung.js (dauSetup)
    if (p === '/cai-dat' && !MOD.has(p)) { const x = s.indexOf('const wsKhung='), y = s.indexOf('const U='); assert.ok(x > 0 && y > x); ctx.t = t; vm.runInContext(s.slice(x, y), ctx); }
  }
  for (const [ten, h] of Object.entries(KQ[p].ham)) vm.runInContext(`globalThis.__${ten}=${h.ma}`, ctx);
  // gửi như trang: qua hàm gửi thật, hay fetch đã bọc của trang với header của lời gọi
  return async (g, ma = '') => {
    const n = gap.filter((x) => x.method === 'POST').length;
    if (KQ[p].ham[g.qua]) await ctx['__' + g.qua](...(KQ[p].ham[g.qua].i === 1 ? [ma, g.duong, {}] : [g.duong, {}]));
    else await ctx.fetch(g.duong, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const post = gap.filter((y) => y.method === 'POST'), x = post.at(-1);
    assert.equal(post.length, n + 1, 'gửi đúng một yêu cầu: ' + g.duong); assert.equal(x.u, g.duong);
    const { 'x-jig-project': da1, 'x-jig-workspace': ws1 } = x.h;
    return { ...(da1 === undefined ? {} : { 'X-Jig-Project': da1 }), ...(ws1 === undefined ? {} : { 'X-Jig-Workspace': ws1 }) };
  };
}
const motLan = (ds) => [...new Map(ds.map((g) => [g.qua + ' ' + g.duong, g])).values()];
const deu = async (ds, f, n = 8) => { const c = [...ds]; await Promise.all(Array.from({ length: n }, async () => { while (c.length) await f(c.shift()); })); };

test('AC-202 từng trang: header mà lớp thật của trang gắn vào từng đường ghi được cầu thật nhận, đúng Project', async () => {
  const s = new Set(dap.du_an), xau = []; let so = 0;
  const ca = dap.trang.map((p) => [p, {}, 'pay']);
  ca.push(['/cai-dat', { coWs: false }, 'pay'], ['/', { da: 'pay', ws: '' }, ''], ['/', { da: '', ws: null }, ''], ['/ssh', {}, ''], ['/ssh/tach', {}, '']);
  ca.push(['/cai-dat', { da: 'tool', ws: '' }, 'tool']);  // Setup gửi theo Project của Khung (1.22 wsDau; Midnight: dauSetup của chung.js)
  for (const [p, o, da] of ca) {
    const g1 = lop(p, o), bo = ssh(p) ? new Set(docTrang(CHUNG).goi.map((g) => g.duong)) : new Set();
    await deu(motLan(KQ[p].goi.filter((g) => !g.tran || !s.has(g.duong))), async (g) => {
      if (bo.has(g.duong) && s.has(g.duong)) return;  // chung.js ở màn SSH: phép thử trên đã canh là không ai gọi
      const h = await g1(g); const r = await gui1(g.duong, h); so++;
      if (r.ma !== 200 || r.j.toi !== g.duong || (s.has(g.duong) && r.j.da !== da)) xau.push([p, JSON.stringify(o), g.qua, g.duong, JSON.stringify(h), r.ma, r.s.slice(0, 120)].join(' · '));
      if (KQ[p].ham[g.qua] && KQ[p].ham[g.qua].i === 1 && s.has(g.duong)) {  // ghi một dòng ở màn gộp: Project của dòng, không phải của trang
        const h2 = await g1(g, 'tool'), r2 = await gui1(g.duong, h2); so++;
        if (r2.ma !== 200 || r2.j.da !== 'tool') xau.push(['dòng', p, g.duong, JSON.stringify(h2), r2.s.slice(0, 120)].join(' · '));
      }
    }, 1);
  }
  assert.deepEqual(xau, []);
  assert.ok(so > 150, 'số yêu cầu gửi thật: ' + so);
});
test('AC-202 cầu thật: đường gắn Project thiếu header là 400 kèm câu nói rõ; đủ header thì qua chốt, đúng phạm vi', async () => {
  const xau = [];
  await deu(dap.du_an, async (p) => {
    const a = await gui1(p), b = await gui1(p, { 'X-Jig-Project': 'tool' }), c = await gui1(p, { 'X-Jig-Project': '' });
    if (a.ma !== 400 || !a.j.loi.includes(THIEU) || a.j.sai_du_an !== true) xau.push(['thiếu', p, a.ma, a.s.slice(0, 90)].join(' '));
    if (b.ma !== 200 || b.j.da !== 'tool' || b.j.toi !== p) xau.push(['đủ', p, b.ma, b.s.slice(0, 90)].join(' '));
    if (c.ma !== 400) xau.push(['rỗng', p, c.ma].join(' '));
  });
  assert.deepEqual(xau, []);
});
test('AC-202 cầu thật, chạy cả hàm xử lý: đủ header thì không đường gắn Project nào trả câu thiếu Project, và đường nào cũng có câu trả lời', async () => {
  const xau = [];
  for (const p of dap.du_an) {
    const r = await gui1(p, { 'X-Jig-Project': 'tool' }, { that: true }).catch((e) => ({ ma: 0, s: String(e) }));
    if (!r.ma || !r.j || r.s.includes(THIEU) || r.s.includes(NGOAI) || (r.j && r.j.sai_du_an)) xau.push([p, r.ma, r.s.slice(0, 140)].join(' · '));
  }
  assert.deepEqual(xau, []);
});
test('AC-202 cầu thật: đường của cả Mac không cần header', async () => {
  const xau = [];
  await deu(dap.mac, async (p) => { const r = await gui1(p); if (r.ma !== 200 || r.j.toi !== p) xau.push([p, r.ma, r.s.slice(0, 100)].join(' ')); });
  assert.deepEqual(xau, []);
});

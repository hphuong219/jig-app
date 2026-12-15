// AC-666 (nền theo khung sở hữu): khối nền + chuyen() + denTu + hoiClaude THẬT của shell.html, và ui/jig.js THẬT nạp riêng cho từng khung
// (mỗi khung một bản module, W là window của khung đó), trên DOM giả. Không trình duyệt, không cầu.
// Lỗi gốc (Jig 2.4.0): nền .jig-nen chỉ một, không biết khung nào bật; đổi màn lúc hộp mở thì nền ở lại phủ rail và Explorer SSH, bấm rail trúng nền,
// focus rơi về shell, phím Telex lạc ô.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { taoDom, suKien } = require('./dom_gia.cjs');

const G = path.join(__dirname, '..');
const SH = fs.readFileSync(path.join(G, 'shell.html'), 'utf8');
const cat = (a, b) => { const i = SH.indexOf(a), j = SH.indexOf(b, i + 1); assert.ok(i >= 0 && j > i, `mốc ${JSON.stringify(a)} … ${JSON.stringify(b)} trong shell.html — sửa mốc ở tests/khung_nen.test.cjs`); return SH.slice(i, j); };
const KHOI_NEN = cat('// AC-666 (nền theo khung', '// AC-666 hết');
const CHUYEN = cat('function chuyen(man, vua) {', '\nwindow.veProd = ');
const dong = (a) => cat(a, '\n');
const HOI_CLAUDE = dong('window.hoiClaude = '), DEN_TU = dong('  window.denTu = ');
const MAN = ['jenkins', 'ssh', 'secret'];
const ngat = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
// hộp không đóng (falsifier) thì trả 'CHUA_XONG' thay vì treo cả tệp test
const xong = (p) => Promise.race([p, new Promise((r) => setTimeout(() => r('CHUA_XONG'), 300))]);

// Shell giả: section#man-<m> > div > iframe; iframe chỉ có hộp chữ nhật (getClientRects) khi section đang hiện, như display:none của shell.html:46.
// Mỗi khung có document, window riêng và một bản ui/jig.js riêng (import kèm ?k=<màn> để module không dùng chung).
async function dung(dau = 'ssh') {
  const doc = taoDom({ tuTao: false }); doc.readyState = 'complete';
  const ctx = { document: doc, console, Map, Set, Array, Object, String, Promise, JSON, RAIL_MA: ['cho', ...MAN, 'api', 'git', 'argo'], PHU: false, history: { replaceState() {} } };
  ctx.globalThis = ctx; ctx.window = ctx;
  Object.assign(ctx, { lyAn: () => '', dauHien: () => 'jenkins', wsGhi() {}, envNho: () => '', veChinh() {}, sang: (m) => ctx.chuyen(m), baoNho() {} });
  const khung = {};
  for (const m of MAN) {
    const s = doc.createElement('section'); s.id = 'man-' + m; s.className = 'man'; const d = doc.createElement('div'); const f = doc.createElement('iframe');
    d.append(f); s.append(d); doc.body.append(s);
    f.getClientRects = () => (s.classList.contains('dang') ? [{ width: 1 }] : []);
    const fd = taoDom({ tuTao: false }); fd.readyState = 'complete'; fd.hidden = false;
    const nghe = {};
    const w = {
      document: fd, top: ctx, frameElement: f, addEventListener: (t, h) => { (nghe[t] ||= []).push(h); }, removeEventListener: (t, h) => { nghe[t] = (nghe[t] || []).filter((x) => x !== h); },
      dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((h) => h(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
      localStorage: { getItem: () => null, setItem() {} }, location: { hash: '#' + m, reload() {} }, history: { replaceState() {} }, navigator: {}, console: { error() {} }, innerWidth: 1180, innerHeight: 760,
    };
    f.contentWindow = w; f.contentDocument = fd; f.focus = () => { doc.activeElement = f; };
    // ô nhập của terminal (xterm) ở khung SSH đang giữ focus
    if (m === 'ssh') { const ta = fd.createElement('textarea'); ta.className = 'xterm-helper-textarea'; fd.body.append(ta); ta.focus(); }
    const goc = globalThis.window; globalThis.window = w;
    try { w.M = await import(pathToFileURL(path.join(G, 'ui/jig.js')).href + '?k=' + m + '-' + Math.random()); } finally { globalThis.window = goc; }
    khung[m] = { s, f, w, doc: fd, nghe, M: w.M, phim: (key) => (nghe.keydown || []).slice().forEach((h) => h(suKien('keydown', { key }))) };
  }
  vm.createContext(ctx);
  vm.runInContext(CHUYEN + '\nglobalThis.chuyen = chuyen;\n' + KHOI_NEN + '\n' + HOI_CLAUDE + '\n' + DEN_TU, ctx);
  ctx.chuyen(dau);
  const nen = () => doc.querySelectorAll('.jig-nen');
  const coNen = () => doc.body.classList.contains('co-nen');
  const escShell = () => { const e = suKien('keydown', { key: 'Escape', target: doc.body }); (doc.nghe.keydown || []).slice().forEach((h) => h(e)); return e; };
  return { ctx, doc, khung, nen, coNen, escShell };
}
const hop = (k) => k.doc.querySelectorAll('.backdrop').filter((b) => !b.classList.contains('out'));
const ngan = (k) => k.doc.querySelectorAll('.drawer-wrap').filter((b) => !b.classList.contains('out'));

test('AC-666 (a) đứng ở SSH, khung Jenkins ẩn mở JIG.modal: không .jig-nen, không body.co-nen, focus khung SSH không đổi, nút hộp Jenkins không được focus', async () => {
  const t = await dung('ssh'), J = t.khung.jenkins, S = t.khung.ssh, ta = S.doc.activeElement;
  assert.equal(ta.className, 'xterm-helper-textarea');
  const p = J.M.JIG.modal({ title: 'Trigger build?', actions: [{ label: 'Cancel', value: false }, { label: 'Trigger', kind: 'primary', value: true }] });
  const c = J.M.JIG.confirm({ title: 'Delete?', typeToConfirm: 'PROD' }), g = J.M.JIG.guard({ title: 'Approve', confirm: 'Approve', env: 'PROD', code: false });
  await new Promise((r) => setTimeout(r, 80));  // confirm focus sau 50 ms, guard sau 60 ms
  assert.equal(hop(J).length, 3, 'hộp vẫn mở trong khung Jenkins');
  assert.equal(t.nen().length, 0, 'falsifier: hộp của khung ẩn bật nền phủ rail'); assert.ok(!t.coNen());
  assert.equal(S.doc.activeElement, ta, 'ô terminal SSH vẫn giữ focus');
  assert.equal(J.doc.activeElement, J.doc.body, 'falsifier: nút/ô của hộp Jenkins (khung ẩn) được focus');
  t.ctx.chuyen('jenkins'); assert.equal(t.nen().length, 1, 'về Jenkins: nền hiện');
  J.phim('Escape'); J.phim('Escape'); J.phim('Escape'); await ngat();
  assert.deepEqual([await xong(p), await xong(c), await xong(g)], [null, false, null]); assert.equal(t.nen().length, 0);
  // khung đang hiện thì vẫn focus như cũ (FR-169)
  const q = J.M.JIG.modal({ title: 'x', actions: [{ label: 'OK', kind: 'primary', value: 1 }] });
  assert.equal(J.doc.activeElement && J.doc.activeElement.textContent, 'OK', 'khung đang hiện: nút chính được focus');
  J.phim('Escape'); await xong(q);
});

for (const [ten, di] of [['denTu', (t) => t.ctx.denTu('ssh')], ['hoiClaude', (t) => t.ctx.hoiClaude('why?')]]) {
  test(`AC-666 (b) hộp mở ở Jenkins rồi ${ten}('ssh'): nền mất, focus trong hộp bị blur; quay về Jenkins nền hiện lại; bấm nền đóng đúng hộp Jenkins`, async () => {
    const t = await dung('jenkins'), J = t.khung.jenkins;
    const p = J.M.JIG.confirm({ title: 'Rebuild?' });
    assert.equal(t.nen().length, 1); assert.ok(t.coNen());
    assert.ok(J.doc.activeElement.closest('.backdrop'), 'nút hộp đang focus');
    di(t);
    assert.equal(t.ctx.document.body.dataset.man, 'ssh');
    assert.equal(t.nen().length, 0, 'falsifier: rời Jenkins mà nền còn phủ rail, Explorer SSH'); assert.ok(!t.coNen());
    assert.equal(J.doc.activeElement, J.doc.body, 'falsifier: nút của hộp ẩn còn giữ focus (Enter/Space bấm hộp không thấy)');
    assert.equal(hop(J).length, 1, 'hộp Jenkins vẫn còn');
    t.ctx.chuyen('jenkins'); assert.equal(t.nen().length, 1, 'quay về: nền hiện lại'); assert.ok(t.coNen());
    t.nen()[0].onclick(); await ngat();
    assert.equal(await xong(p), false, 'bấm nền: hộp Jenkins đóng'); assert.equal(t.nen().length, 0); assert.ok(!t.coNen());
  });
}

test('AC-666 (c) Secrets mở ngăn kéo → SSH mở rồi đóng confirm → về Secrets: nền vẫn còn; bấm nền đóng ngăn kéo Secrets', async () => {
  const t = await dung('secret'), X = t.khung.secret, S = t.khung.ssh;
  let dongNgan = 0; X.M.JIG.drawer({ title: 'Compare with code', onClose: () => { dongNgan++; } });
  assert.equal(t.nen().length, 1);
  t.ctx.hoiClaude('env thiếu?');
  assert.equal(t.nen().length, 0, 'ở SSH: nền của Secrets ẩn');
  const c = S.M.JIG.confirm({ title: 'Ask Claude' }); assert.equal(t.nen().length, 1, 'SSH mở confirm: nền của SSH');
  S.phim('Escape'); assert.equal(await xong(c), false); assert.equal(t.nen().length, 0, 'đóng confirm SSH: hết nền ở SSH');
  t.ctx.chuyen('secret');
  assert.equal(t.nen().length, 1, 'falsifier: đóng hộp SSH tắt luôn nền của ngăn kéo Secrets'); assert.equal(ngan(X).length, 1);
  t.nen()[0].onclick(); assert.equal(dongNgan, 1, 'bấm nền đóng ngăn kéo Secrets'); assert.equal(t.nen().length, 0);
});

test('AC-666 hộp chồng hộp trong một khung: đóng hộp trên thì bấm nền đóng hộp dưới (không trỏ vào hộp đã đóng)', async () => {
  const t = await dung('jenkins'), J = t.khung.jenkins;
  let dongNgan = 0; J.M.JIG.drawer({ title: 'Build #12', onClose: () => { dongNgan++; } });
  const c = J.M.JIG.confirm({ title: 'Abort?' });
  J.phim('Escape'); assert.equal(await xong(c), false); assert.equal(t.nen().length, 1, 'ngăn kéo còn: nền còn');
  t.nen()[0].onclick(); assert.equal(dongNgan, 1); assert.equal(t.nen().length, 0);
});

test('AC-666 (d) Esc ở document shell khi có nền: hộp của màn đang hiện đóng, nền tắt; hộp riêng của shell đã preventDefault thì không đụng', async () => {
  const t = await dung('jenkins'), J = t.khung.jenkins;
  const p = J.M.JIG.confirm({ title: 'Rebuild?' });
  const e0 = suKien('keydown', { key: 'Escape', target: t.doc.body }); e0.preventDefault(); (t.doc.nghe.keydown || []).forEach((h) => h(e0));
  assert.equal(t.nen().length, 1, 'Esc đã được Bảng lệnh/Activity xử lý: nền giữ');
  const e = t.escShell(); await ngat();
  assert.equal(await xong(p), false, 'falsifier: Esc ở shell không gỡ được nền'); assert.equal(t.nen().length, 0); assert.ok(!t.coNen()); assert.ok(e.defaultPrevented);
  assert.ok(!t.escShell().defaultPrevented, 'không có nền: Esc của shell không bị nuốt');
});

test('AC-666 pagehide của khung đang có hộp: nền của khung đó tắt, nền của khung khác giữ', async () => {
  const t = await dung('jenkins'), J = t.khung.jenkins, X = t.khung.secret;
  X.M.JIG.drawer({ title: 'd' }); J.M.JIG.confirm({ title: 'c' });
  (J.nghe.pagehide || []).forEach((h) => h(suKien('pagehide')));
  assert.equal(t.nen().length, 0, 'Jenkins nạp lại: hết nền ở Jenkins');
  t.ctx.chuyen('secret'); assert.equal(t.nen().length, 1, 'Secrets còn ngăn kéo: nền còn');
});

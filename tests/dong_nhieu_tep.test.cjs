// FR-138: Close All to the Left, to the Right, Close All Files. Mã thật của trang SSH (mọi module theo THU_TU, trang.html thật) trong DOM giả,
// trình soạn giả có chữ gốc và chữ đang sửa, cầu giả trả lời /ssh/luu theo từng tệp. WebKit thật, Host thật: tests/e2e_dong_tep_wk.sh.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { napTrang, ngat, thuong } = require('./nap_ssh.cjs');
const { taoDom, suKien } = require('./dom_gia.cjs');

const GOC = 'http://127.0.0.1:8301';
const doc = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const P = () => ({ url: 'u', tabs: [{ id: 1, ten: 'zsh', dang: true }, { id: 2, ten: 'log', dang: false }], con_phut: 200, han_phut: 240, cong: 0 });

// Trang SSH với Host a (và b), trong Khung giả. luu(b) trả lời của cầu cho một lần lưu; có thể là lời hứa treo.
async function trang({ luu = () => ({ ban: 'moi' }), phien = { a: P(), b: P() } } = {}) {
  const html = doc('man/ssh/trang/ssh.html');
  const dom = taoDom();
  dom.body.innerHTML = html.slice(html.indexOf('<section class="vung">'), html.indexOf('<script'));
  const S = { gio: 1e6, hen: [], tin: [], nho: [], ed: {}, dangLuu: 0, dongThoi: 0, vaoTerm: 0, tt: { may: [{ ten: 'a' }, { ten: 'b' }], phien, giu: [], toi_da: 6, han_phut: 240, giu_host: true } };
  const khungDom = { body: {}, activeElement: null };
  khungDom.activeElement = S.khung = { ten: 'iframe của màn SSH', isConnected: true, focus() { khungDom.activeElement = S.khung; } };
  S.khungDom = khungDom;
  const parent = { postMessage: (m) => S.tin.push(m), baoNho: (t) => S.nho.push(t), document: khungDom };
  class Gio extends Date { static now() { return S.gio; } }
  const CM = { md: (t) => t, tao: (o) => {
    const e = { chu: o.chu, goc: o.chu, chiDoc: o.chiDoc, o, n: 0, doi: () => e.chu !== e.goc, lay: () => e.chu, moc: () => e.chu, datGoc: (m) => { e.goc = m; },
      soDong: () => 1, huy() {}, ngat() {}, datChiDoc(v) { e.chiDoc = v; }, focus() { e.n++; dom.activeElement = e.nut; if (S.khungDom) S.khung.focus(); },
      go(t) { e.chu += t; o.onDoi(); }, view: { requestMeasure() {} } };
    e.nut = dom.createElement('div'); e.nut.className = 'cm-editor'; o.cha.append(e.nut);
    return e;
  } };
  const s = napTrang({
    document: dom, parent, frameElement: S.khung, Date: Gio, CM, confirm: undefined,
    location: { origin: GOC, href: GOC + '/ssh', hash: '', ancestorOrigins: [GOC] },
    setTimeout: (f, ms) => { S.hen.push([ms, f]); return S.hen.length; }, clearTimeout() {},
    dap: async (u, b) => {
      if (u.startsWith('/ssh/trang-thai')) return S.tt;
      if (u === '/ssh/tep') return { kieu: 'chu', chu: 'x', co: 1, sua: true, ban: 'cu' };
      if (u === '/ssh/luu') {
        S.dongThoi = Math.max(S.dongThoi, ++S.dangLuu);
        try { return await luu(b, S); } finally { S.dangLuu--; }
      }
      return {};
    },
  });
  await ngat(20);
  Object.assign(S, s);
  S.ban = s.ban;
  S.mo = async (...ds) => { for (const d of ds) { await s.h.moDuong(d); await ngat(); } };
  S.t = (h = 'a') => s.x(`ft('${h}')`);
  S.tep = (h = 'a') => thuong(S.t(h).tabs.map((b) => b.duong));
  S.b = (d, h = 'a') => S.t(h).tabs.find((b) => b.duong === d);
  S.sua = (...ds) => ds.forEach((d) => S.b(d).ed.go('!'));
  S.d = (i) => dom.querySelectorAll('#tabs .tab')[i];
  S.dang = () => { const n = dom.querySelector('#tabs .tab[aria-selected="true"] .tab-ten'); return n ? n.title : ''; };
  S.menu = (i, e = suKien('contextmenu', { clientX: 40, clientY: 30 })) => { S.d(i).oncontextmenu(e); return dom.querySelector('.menu-tab'); };
  S.muc = (m, chu) => m.querySelectorAll('[role=menuitem]').find((n) => n.querySelector('.muc-chu').textContent === chu);
  S.chonMuc = (i, chu) => S.muc(S.menu(i), chu).click();
  S.hop = () => (dom.querySelector('#hop').hidden ? null : { tua: dom.querySelector('#hop-tua').textContent, ds: dom.querySelectorAll('#hop-noi li').map((n) => n.textContent), nut: dom.querySelectorAll('#hop-nut button') });
  S.bam = async (chu, doiMs = 700) => { S.gio += doiMs; S.hop().nut.find((n) => n.textContent === chu).click(); await ngat(20); };
  S.phimHop = async (key) => { dom.querySelector('#hop').dispatchEvent(suKien('keydown', { key })); await ngat(20); };
  S.lenh = async (v) => { s.ban('message', { source: parent, origin: GOC, data: { jig: 'lenh', k: 'dong-nhieu', v } }); await ngat(10); };
  S.daLuu = () => thuong(s.goi.filter(([u]) => u === '/ssh/luu').map(([, b]) => b));
  S.bao = () => { const b = dom.querySelector('#bao'); return b.hidden ? '' : b.textContent; };
  S.terminalGoi = () => s.goi.filter(([u]) => u === '/ssh/tab').length;
  // Khung terminal đang hiện (đường ttyd: iframe); vaoKhung focus vào nó.
  S.term = () => dom.querySelector('#khung>iframe.hien');
  s.goi.length = 0;
  return S;
}
const NAM = ['/x/1', '/x/2', '/x/3', '/x/4', '/x/5'];
async function nam(o) { const s = await trang(o); await s.mo(...NAM); return s; }
const treo = () => { let xong; const p = new Promise((r) => { xong = r; }); return { p, xong }; };
const gioiThieu = (s) => thuong(s.hop().nut.map((n) => [n.textContent, n.classList.contains('chinh'), n.classList.contains('j-nut--nguy')]));

// ── Menu ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('AC-209 FR-138 chuột phải trên Tab tệp: menu bốn mục, con trỏ ở mục đầu, không chọn tab đó', async () => {
  const s = await nam();
  const e = suKien('contextmenu', { clientX: 40, clientY: 30 });
  const m = s.menu(1, e);
  assert.ok(e.defaultPrevented, 'không hiện menu của WebKit');
  assert.equal(m.getAttribute('role'), 'menu');
  assert.equal(m.getAttribute('aria-label'), 'File 2');
  assert.deepStrictEqual(m.querySelectorAll('[role=menuitem]').map((n) => n.textContent), ['Close⌘W', 'Close All to the Left', 'Close All to the Right', 'Close All Files']);
  assert.ok(m.querySelectorAll('[role=menuitem]').every((n) => n.getAttribute('aria-disabled') === null));
  assert.equal(s.doc.activeElement, s.muc(m, 'Close'));
  assert.equal(s.dang(), '/x/5');
});
test('AC-209 FR-138 bên đó không còn tab: mục mờ kèm lý do, bấm không làm gì, menu còn mở', async () => {
  const s = await nam();
  for (const [i, chu, ly] of [[0, 'Close All to the Left', 'No files to the left.'], [4, 'Close All to the Right', 'No files to the right.']]) {
    const m = s.menu(i), n = s.muc(m, chu);
    assert.equal(n.getAttribute('aria-disabled'), 'true');
    assert.equal(n.title, ly);
    n.click(); await ngat();
    assert.ok(m.isConnected);
    assert.equal(m.querySelectorAll('[aria-disabled]').length, 1, 'chỉ mục đó mờ');
    s.h.dongMenuTab(false);
  }
  assert.deepStrictEqual(s.tep(), NAM);
});
test('AC-209 FR-138 Shift+F10 và phím Menu trên tab mở cùng menu ở ngay tab; F10 trần thì không', async () => {
  const s = await nam();
  for (const k of [{ key: 'F10', shiftKey: true }, { key: 'ContextMenu' }]) {
    const e = suKien('keydown', k);
    s.d(2).onkeydown(e);
    assert.ok(e.defaultPrevented, 'chặn để không mở menu lần hai');
    assert.equal(s.doc.querySelectorAll('.menu-tab').length, 1);
    assert.equal(s.doc.querySelector('.menu-tab').getAttribute('aria-label'), 'File 3');
    s.h.dongMenuTab(false);
  }
  s.d(2).onkeydown(suKien('keydown', { key: 'F10' }));
  s.d(2).onkeydown(suKien('keydown', { key: 'Enter' }));
  assert.equal(s.doc.querySelector('.menu-tab'), null);
});
test('AC-209 FR-138 trong menu: mũi tên đi vòng, Esc đóng và trả con trỏ về đúng tab, kể cả khi hàng tab vừa dựng lại', async () => {
  const s = await nam();
  const m = s.menu(1), phim = (key) => m.dispatchEvent(suKien('keydown', { key })), chu = () => s.doc.activeElement.querySelector('.muc-chu').textContent;
  phim('ArrowUp'); assert.equal(chu(), 'Close All Files');
  phim('ArrowDown'); phim('ArrowDown'); assert.equal(chu(), 'Close All to the Left');
  s.sua('/x/5');  // tệp khác thành chưa lưu: veTabs dựng lại hàng tab
  const e = suKien('keydown', { key: 'Escape' }); m.dispatchEvent(e);
  assert.ok(e.defaultPrevented && e.dung);
  assert.equal(s.doc.querySelector('.menu-tab'), null);
  assert.equal(s.doc.activeElement, s.d(1).querySelector('.tab-ten'));
  assert.equal(s.dang(), '/x/5', 'Esc không chọn tab đó');
});
test('AC-209 FR-138 tab terminal: menu không có ba lệnh này, Esc vẫn về terminal; sau menu tab tệp cũng vậy', async () => {
  const s = await nam();
  s.menu(1).dispatchEvent(suKien('keydown', { key: 'Escape' }));
  const tt = s.doc.querySelectorAll('#ttabs .ttab').filter((d) => !d.classList.contains('ttab-cong'))[0];
  tt.oncontextmenu(suKien('contextmenu', { clientX: 5, clientY: 5, target: tt }));
  const m = s.doc.querySelector('.menu-tab');
  assert.ok(!/Close All/.test(m.textContent) && /Rename/.test(m.textContent));
  m.dispatchEvent(suKien('keydown', { key: 'Escape' }));
  assert.equal(s.doc.activeElement, s.term());
});
test('AC-209 FR-138 menu mở rồi Host đổi, hay tab đã đóng: mọi mục không làm gì', async () => {
  const s = await nam();
  let m = s.menu(1);
  s.h.chuyen('b'); await s.mo('/y/1', '/y/2'); await ngat();
  for (const n of m.querySelectorAll('[role=menuitem]')) n.onclick();
  await ngat();
  assert.deepStrictEqual([s.tep('a'), s.tep('b')], [NAM, ['/y/1', '/y/2']]);
  s.h.chuyen('a'); await ngat();
  m = s.menu(1); s.h.dongTab(s.b('/x/2')); await ngat();
  for (const n of m.querySelectorAll('[role=menuitem]')) n.onclick();
  await ngat();
  assert.deepStrictEqual(s.tep(), ['/x/1', '/x/3', '/x/4', '/x/5']);
});
test('AC-209 FR-138 Close ở menu như ×: tệp sạch đóng ngay, tệp chưa lưu hỏi đúng hộp của FR-69; tab đang xem không đổi thì con trỏ về chỗ soạn', async () => {
  const s = await nam();
  s.chonMuc(1, 'Close'); await ngat();
  assert.deepStrictEqual(s.tep(), ['/x/1', '/x/3', '/x/4', '/x/5']);
  assert.equal(s.doc.activeElement, s.b('/x/5').ed.nut);
  s.sua('/x/3'); s.chonMuc(1, 'Close'); await ngat();
  assert.equal(s.hop().tua, 'Save changes to 3?');
  assert.deepStrictEqual(gioiThieu(s).map((x) => x[0]), ['Discard', 'Cancel', 'Save']);
  assert.equal(s.doc.activeElement.textContent, 'Save', 'con trỏ ở lại hộp');
});

// ── Đóng khi không có gì chưa lưu ───────────────────────────────────────────────────────────────────────────────────────
test('AC-209 FR-138 Left, Right, All đóng đúng nhóm, gỡ cả trang và hàng công cụ, không hỏi, không chạm terminal', async () => {
  for (const [i, chu, con] of [[2, 'Close All to the Left', ['/x/3', '/x/4', '/x/5']], [2, 'Close All to the Right', ['/x/1', '/x/2', '/x/3']], [2, 'Close All Files', []]]) {
    const s = await nam(), cu = [...s.t().tabs];
    s.chonMuc(i, chu); await ngat();
    assert.deepStrictEqual(s.tep(), con, chu);
    assert.equal(s.hop(), null);
    for (const b of cu) assert.deepStrictEqual([b.el.isConnected, b.bar.isConnected], [con.includes(b.duong), con.includes(b.duong)], chu + ' ' + b.duong);
    assert.equal(s.terminalGoi(), 0);
    assert.equal(s.doc.querySelectorAll('#ttabs .ttab').filter((d) => !d.classList.contains('ttab-cong')).length, 2);
    assert.deepStrictEqual(s.daLuu(), []);
    assert.deepStrictEqual(thuong(s.tin.filter((m) => m.ssh === 'tep').at(-1).tabs), con, 'Khung biết tab nào còn');
  }
});
test('AC-209 FR-138 tab đang xem bị đóng: tab được bấm chuột phải thành tab đang xem, không phải tab kề', async () => {
  let s = await nam(); s.h.hienTab('/x/1'); await ngat();
  s.chonMuc(3, 'Close All to the Left'); await ngat();
  assert.equal(s.dang(), '/x/4'); assert.equal(s.t().hien, '/x/4'); assert.equal(s.doc.activeElement, s.b('/x/4').ed.nut);
  assert.equal(s.doc.querySelector('#ed-dau>.trang-dau'), s.b('/x/4').bar, 'hàng công cụ là của tệp đó');
  s = await nam();
  s.chonMuc(1, 'Close All to the Right'); await ngat();
  assert.equal(s.dang(), '/x/2'); assert.equal(s.doc.activeElement, s.b('/x/2').ed.nut);
});
test('AC-209 FR-138 tab đang xem không bị đóng: không đổi, không hiện tab nào khác lúc đóng, chỗ cuộn và khung tệp giữ nguyên', async () => {
  const s = await nam(); s.h.hienTab('/x/3'); await ngat();
  const b = s.b('/x/3'), el = b.el; b.hop.scrollTop = 420;
  const khac = NAM.filter((d) => d !== '/x/3').map((d) => s.b(d).ed), n = khac.map((e) => e.n);
  let thao = 0; const go = el.remove; el.remove = () => { thao++; go.call(el); };
  s.chonMuc(1, 'Close All to the Left'); await ngat();
  s.chonMuc(2, 'Close All to the Right'); await ngat();
  assert.deepStrictEqual(s.tep(), ['/x/2', '/x/3', '/x/4']);
  assert.equal(s.dang(), '/x/3');
  assert.deepStrictEqual(khac.map((e) => e.n), n, 'không tệp nào khác được đưa con trỏ vào');
  assert.ok(el.isConnected && el.classList.contains('hien') && !thao);
  assert.equal(b.hop.scrollTop, 420);
  assert.equal(s.doc.activeElement, b.ed.nut, 'con trỏ về tệp đang xem');
});
test('AC-209 FR-138 đóng hết thì về terminal như đóng tab tệp cuối; panel đang ẩn thì hiện lại', async () => {
  const s = await nam(), m = await trang(); await m.mo('/x/1');
  s.x('PN_AN=true;ve()'); m.x('PN_AN=true;ve()');
  s.chonMuc(1, 'Close All Files'); await ngat();
  m.h.dongTab(m.b('/x/1')); await ngat();
  const anh = (k) => [k.t().hien, k.t().truoc, k.t().o, k.x('PN_AN'), k.doc.querySelector('#ed').hidden, k.doc.querySelector('#pn').hidden, k.doc.activeElement === k.term() && !!k.term()];
  assert.deepStrictEqual(anh(s), anh(m));
  assert.deepStrictEqual(anh(s), ['', 'term', 'term', false, true, false, true]);
});
test('AC-209 FR-138 bố cục editor, terminal đang đứng trước: đóng nhóm có tab tệp đang chọn thì terminal vẫn đứng trước', async () => {
  const s = await nam(); s.h.doiBo('editor'); await ngat();
  assert.equal(s.x('tabHien()'), null);
  s.chonMuc(1, 'Close All to the Right'); await ngat();
  assert.deepStrictEqual(s.tep(), ['/x/1', '/x/2']);
  assert.equal(s.t().hien, '/x/2'); assert.equal(s.t().truoc, 'term'); assert.equal(s.dang(), '');
  assert.equal(s.doc.activeElement, s.term());
  s.chonMuc(0, 'Close All Files'); await ngat();
  assert.deepStrictEqual(s.tep(), []); assert.equal(s.terminalGoi(), 0);
  assert.equal(s.doc.querySelectorAll('#ttabs .ttab').length, 2, 'hai terminal còn nguyên trên hàng');
});
test('AC-209 FR-138 không gian SSH lưu đúng các tab còn lại', async () => {
  const s = await nam();
  s.chonMuc(3, 'Close All to the Left'); await ngat();
  s.goi.length = 0;
  s.hen.filter(([ms]) => ms === 1500).at(-1)[1](); await ngat();
  assert.deepStrictEqual(thuong(s.goi.filter(([u]) => u === '/ssh/khong-gian').at(-1)[1].tep), ['/x/4', '/x/5']);
});

// ── Hộp hỏi ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('AC-209 FR-138 có tệp chưa lưu: hỏi một lần cho cả nhóm, kể tên, Save All chọn sẵn, Discard All vai nguy hiểm', async () => {
  const s = await nam(); s.sua('/x/2', '/x/4', '/x/5');
  s.chonMuc(4, 'Close All to the Left'); await ngat();
  assert.equal(s.hop().tua, 'Save changes to 2 files?', 'chỉ đếm tệp trong nhóm');
  assert.deepStrictEqual(s.hop().ds, ['2', '4']);
  assert.match(s.doc.querySelector('#hop-noi').textContent, /your changes are lost/);
  assert.deepStrictEqual(gioiThieu(s), [['Discard All', false, true], ['Cancel', false, false], ['Save All', true, false]]);
  assert.equal(s.doc.activeElement.textContent, 'Save All');
  assert.deepStrictEqual(s.tep(), NAM, 'chưa đóng gì, kể cả tệp đã lưu');
  assert.equal(s.x('HOP.h'), 'a');
});
test('AC-209 FR-138 nhiều hơn 5 tệp thì kể 5 rồi and N more; 5 thì kể đủ; một tệp thì 1 file; trùng tên thì ghi đường dẫn', async () => {
  const ds = [...NAM, '/x/6', '/x/7'], s = await trang(); await s.mo(...ds); s.sua(...ds);
  s.chonMuc(0, 'Close All Files'); await ngat();
  assert.equal(s.hop().tua, 'Save changes to 7 files?'); assert.deepStrictEqual(s.hop().ds, ['1', '2', '3', '4', '5', 'and 2 more']);
  await s.phimHop('Escape');
  s.chonMuc(5, 'Close All to the Left'); await ngat();
  assert.deepStrictEqual(s.hop().ds, ['1', '2', '3', '4', '5']); await s.phimHop('Escape');
  s.chonMuc(1, 'Close All to the Left'); await ngat();
  assert.equal(s.hop().tua, 'Save changes to 1 file?'); assert.deepStrictEqual(s.hop().ds, ['1']);
  const k = await trang(); await k.mo('/p/a.conf', '/q/a.conf', '/q/b'); k.sua('/p/a.conf', '/q/a.conf', '/q/b');
  k.chonMuc(0, 'Close All Files'); await ngat();
  assert.deepStrictEqual(k.hop().ds, ['/p/a.conf', '/q/a.conf', 'b']);
});
test('AC-209 FR-138 Cancel hay Esc: không đóng tab nào, kể cả tab đã lưu; không lưu gì, chữ còn, con trỏ về chỗ soạn', async () => {
  for (const thoi of [(s) => s.bam('Cancel'), (s) => s.phimHop('Escape')]) {
    const s = await nam(); s.sua('/x/2');
    s.chonMuc(0, 'Close All Files'); await ngat(); await thoi(s);
    assert.equal(s.hop(), null); assert.deepStrictEqual(s.tep(), NAM); assert.deepStrictEqual(s.daLuu(), []);
    assert.equal(s.b('/x/2').ed.chu, 'x!'); assert.equal(s.doc.activeElement, s.b('/x/5').ed.nut);
  }
});
test('FR-138, FR-21 bấm vội hay Enter trong 600 ms đầu không lọt: không lưu, không bỏ chữ, không đóng', async () => {
  const s = await nam(); s.sua('/x/2');
  s.chonMuc(0, 'Close All Files'); await ngat();
  await s.bam('Discard All', 200); await s.phimHop('Enter'); await s.bam('Save All', 100);
  assert.ok(s.hop()); assert.deepStrictEqual(s.tep(), NAM); assert.deepStrictEqual(s.daLuu(), []);
});
test('AC-209 FR-138 Discard All: đóng cả nhóm, không ghi gì lên Host', async () => {
  const s = await nam(); s.sua('/x/1', '/x/3');
  s.chonMuc(3, 'Close All to the Left'); await ngat(); await s.bam('Discard All');
  assert.deepStrictEqual(s.tep(), ['/x/4', '/x/5']); assert.deepStrictEqual(s.daLuu(), []); assert.equal(s.bao(), '');
});

// ── Save All ────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('AC-209 FR-138 Enter là Save All: lưu lần lượt theo thứ tự tab, đúng bản và chữ, rồi đóng', async () => {
  const s = await nam({ luu: async () => { await ngat(3); return { ban: 'moi' }; } }); s.sua('/x/2', '/x/4');
  s.chonMuc(0, 'Close All Files'); await ngat(); s.gio += 700; await s.phimHop('Enter'); await ngat(20);
  assert.deepStrictEqual(s.daLuu().map((b) => [b.host, b.duong, b.chu, b.ban, b.de, b.tao]), [['a', '/x/2', 'x!', 'cu', false, false], ['a', '/x/4', 'x!', 'cu', false, false]]);
  assert.equal(s.dongThoi, 1, 'không lưu hai tệp cùng lúc');
  assert.deepStrictEqual(s.tep(), []); assert.equal(s.bao(), '');
});
test('AC-209 FR-138 xung đột, mất trên Host, lưu lỗi: ở lại, tệp đầu tiên ra trước, câu báo đếm đúng, không lần nào ghi đè hay tạo lại', async () => {
  const s = await nam({ luu: (b) => ({ '/x/2': { doi: true }, '/x/3': { mat: true }, '/x/4': { loi: 'Permission denied' } })[b.duong] || { ban: 'moi' } });
  s.sua('/x/1', '/x/2', '/x/3', '/x/4');
  s.chonMuc(4, 'Close All Files'); await ngat(); await s.bam('Save All');
  assert.deepStrictEqual(s.tep(), ['/x/2', '/x/3', '/x/4'], 'tệp lưu được (1) và tệp không đổi (5) đóng');
  assert.equal(s.dang(), '/x/2'); assert.equal(s.doc.activeElement, s.b('/x/2').ed.nut);
  assert.equal(s.bao(), '3 files stayed open because they are not saved.');
  assert.ok(s.doc.querySelector('#bao').classList.contains('nang'));
  assert.ok(s.daLuu().length === 4 && s.daLuu().every((b) => !b.de && !b.tao), 'mỗi tệp lưu một lần, không ghi đè');
  assert.deepStrictEqual(['/x/2', '/x/3', '/x/4'].map((d) => s.b(d).ed.chu), ['x!', 'x!', 'x!']);
  assert.ok(s.b('/x/2').xung && s.b('/x/3').mat && s.b('/x/4').loi === 'Permission denied');
  // đóng tiếp, bỏ chữ: câu báo cũ được gỡ
  s.chonMuc(0, 'Close All Files'); await ngat(); await s.bam('Discard All');
  assert.deepStrictEqual(s.tep(), []); assert.equal(s.bao(), '');
});
test('AC-209 FR-138 xong hết thì chỉ gỡ câu báo của chính lệnh này, không gỡ câu của việc khác', async () => {
  const s = await nam(); s.x("bao('The Session on z ended with 1 unsaved file.', true)");
  s.chonMuc(2, 'Close All to the Left'); await ngat();
  assert.equal(s.bao(), 'The Session on z ended with 1 unsaved file.');
});
test('AC-209 FR-138 cầu không trả lời lúc lưu: tab ở lại, ghi lỗi, không treo Saving…, lưu lại được', async () => {
  let hong = true;
  const s = await nam({ luu: () => { if (hong) throw new Error('cầu tắt'); return { ban: 'moi' }; } }); s.sua('/x/2');
  s.chonMuc(0, 'Close All Files'); await ngat(); await s.bam('Save All');
  assert.deepStrictEqual(s.tep(), ['/x/2']); assert.equal(s.b('/x/2').dangLuu, false);
  assert.equal(s.b('/x/2').tt.textContent, 'Could not save. Jig cannot be reached.');
  assert.equal(s.bao(), '1 file stayed open because it is not saved.');
  hong = false; await s.h.luu(s.b('/x/2')); assert.ok(!s.h.coDoi(s.b('/x/2')));
});
test('AC-209 FR-138 tệp đổi thêm chữ trong lúc đang lưu thì ở lại, dù lần lưu đó xong', async () => {
  const c = treo(), s = await nam({ luu: () => c.p.then(() => ({ ban: 'moi' })) }); s.sua('/x/2');
  s.chonMuc(0, 'Close All Files'); await ngat(); await s.bam('Save All');
  assert.deepStrictEqual(s.tep(), NAM, 'chưa lưu xong thì chưa đóng gì');
  s.b('/x/2').ed.go('thêm'); s.b('/x/4').ed.go('mới'); c.xong(); await ngat(30);
  assert.deepStrictEqual(s.tep(), ['/x/2', '/x/4'], 'tệp sạch lúc hỏi mà có chữ mới cũng ở lại');
  assert.equal(s.b('/x/2').ed.chu, 'x!thêm'); assert.equal(s.daLuu().length, 1, 'tệp không kể trong hộp thì không tự lưu');
  assert.equal(s.bao(), '2 files stayed open because they are not saved.');
});
test('AC-209 FR-138 Discard All không bỏ chữ của tệp sạch lúc hỏi mà sau đó có chữ mới', async () => {
  const s = await nam(); s.sua('/x/2');
  s.chonMuc(0, 'Close All Files'); await ngat(); s.b('/x/4').ed.go('mới'); await s.bam('Discard All');
  assert.deepStrictEqual(s.tep(), ['/x/4']); assert.equal(s.b('/x/4').ed.chu, 'xmới'); assert.equal(s.dang(), '/x/4');
});
test('AC-209 FR-138 tab mở thêm lúc hộp đang hỏi không bị đóng; tab đã đóng thì không lưu lên Host', async () => {
  for (const chu of ['Save All', 'Discard All']) {
    const s = await nam(); s.sua('/x/2', '/x/3');
    s.chonMuc(0, 'Close All Files'); await ngat();
    const bo = s.b('/x/2'); s.h.boTab('a', [bo]); await s.mo('/x/moi'); await s.bam(chu);
    assert.deepStrictEqual(s.tep(), ['/x/moi'], chu); assert.equal(s.dang(), '/x/moi');
    assert.deepStrictEqual(s.daLuu().map((b) => b.duong), chu === 'Save All' ? ['/x/3'] : []);
  }
});
test('AC-209 FR-138 đổi Host giữa chừng: đóng đúng nhóm của Host cũ, Host mới không đổi, con trỏ không bị kéo; câu báo nêu tên Host', async () => {
  const c = treo(), s = await nam({ luu: (b) => c.p.then(() => (b.duong === '/x/2' ? { doi: true } : { ban: 'moi' })) }); s.sua('/x/2', '/x/3'); s.h.hienTab('/x/1'); await ngat();
  s.chonMuc(0, 'Close All to the Right'); await ngat(); await s.bam('Save All');
  s.h.chuyen('b'); await s.mo('/x/3', '/y/2'); await ngat();
  const truoc = s.doc.activeElement = s.doc.body, n = s.b('/x/2').ed.n;
  c.xong(); await ngat(30);
  assert.deepStrictEqual(s.tep('a'), ['/x/1', '/x/2']); assert.deepStrictEqual(s.tep('b'), ['/x/3', '/y/2'], 'cùng đường dẫn ở Host khác vẫn mở');
  assert.equal(s.x('chon'), 'b'); assert.equal(s.dang(), '/y/2'); assert.equal(s.doc.activeElement, truoc); assert.equal(s.b('/x/2').ed.n, n);
  assert.ok(s.daLuu().every((b) => b.host === 'a'));
  assert.equal(s.bao(), '1 file on a stayed open because it is not saved.');
  s.h.chuyen('a'); await ngat(); assert.equal(s.dang(), '/x/2');
});
test('AC-209 FR-138 Phiên thôi lúc hộp đang hỏi thì hộp đóng, không làm gì; Phiên thôi giữa lúc lưu thì giữ mọi tab còn lại và không lưu tiếp', async () => {
  let s = await nam(); s.sua('/x/2');
  s.chonMuc(0, 'Close All Files'); await ngat();
  s.tt = { ...s.tt, phien: { b: P() } }; await s.h.nap(); await ngat();
  assert.equal(s.hop(), null); assert.deepStrictEqual(s.tep('a'), NAM);
  const c = treo(); s = await nam({ luu: () => c.p.then(() => ({ ban: 'moi' })) }); s.sua('/x/2', '/x/3');
  s.chonMuc(0, 'Close All Files'); await ngat(); await s.bam('Save All');
  s.tt = { ...s.tt, phien: { b: P() } }; await s.h.nap(); await ngat();
  c.xong(); await ngat(30);
  assert.deepStrictEqual(s.tep('a'), NAM); assert.deepStrictEqual(s.daLuu().map((b) => b.duong), ['/x/2']);
  assert.match(s.bao(), /^The Session on a ended with 2 unsaved files\./);
});
test('AC-209 FR-138 ⌘S của một tệp đang chạy dở: Save All chờ nó xong rồi đóng, không lưu hai lần', async () => {
  const c = treo(), s = await nam({ luu: () => c.p.then(() => ({ ban: 'moi' })) }); s.sua('/x/2');
  s.h.luu(s.b('/x/2')); s.chonMuc(0, 'Close All Files'); await ngat(); await s.bam('Save All');
  assert.deepStrictEqual(s.tep(), NAM);
  c.xong(); await ngat(); s.hen.filter(([ms]) => ms === 100).at(-1)[1](); await ngat(20);
  assert.deepStrictEqual(s.tep(), []); assert.equal(s.daLuu().length, 1);
});
test('AC-209 FR-138 lưu treo quá hạn chờ thì tệp ở lại, không bị đóng', async () => {
  const s = await nam({ luu: () => new Promise(() => {}) }); s.sua('/x/2');
  s.h.luu(s.b('/x/2')); s.chonMuc(0, 'Close All Files'); await ngat(); await s.bam('Save All');
  for (let i = 0; i < 105; i++) { const h = s.hen.filter(([ms]) => ms === 100); if (h.length) { s.hen = []; h.at(-1)[1](); } await ngat(2); }
  assert.deepStrictEqual(s.tep(), ['/x/2']); assert.equal(s.daLuu().length, 1);
});
test('AC-209 FR-138 tệp sạch nhưng đã mất trên Host: Save All để lại (bản duy nhất ở tab); không có gì chưa lưu thì đóng như ×', async () => {
  let s = await nam(); s.h.daXoa('a', '/x/3'); s.sua('/x/2');
  s.chonMuc(0, 'Close All Files'); await ngat(); await s.bam('Save All');
  assert.deepStrictEqual(s.tep(), ['/x/3']); assert.ok(s.daLuu().every((b) => b.duong === '/x/2'));
  s = await nam(); s.h.daXoa('a', '/x/3');
  s.chonMuc(0, 'Close All Files'); await ngat(); assert.deepStrictEqual(s.tep(), []);
});
test('AC-209 FR-138 tệp đổi tên lúc hộp đang hỏi: lưu vào tên mới rồi đóng', async () => {
  const s = await nam(); s.sua('/x/2');
  s.chonMuc(0, 'Close All Files'); await ngat(); s.h.daDoiTen('a', '/x/2', '/x/ten-moi'); await s.bam('Save All');
  assert.deepStrictEqual(s.daLuu().map((b) => b.duong), ['/x/ten-moi']); assert.deepStrictEqual(s.tep(), []);
});

test('AC-209 FR-138 tab đang xem ngoài nhóm: tệp ở lại vẫn ra trước; tệp sửa về như cũ giữa lúc lưu mà Host báo đổi cũng ở lại', async () => {
  const c = treo(), s = await nam({ luu: (b) => (b.duong === '/x/3' ? c.p.then(() => ({ doi: true })) : { ban: 'moi' }) }); s.sua('/x/3', '/x/4'); s.h.hienTab('/x/1'); await ngat();
  s.chonMuc(0, 'Close All to the Right'); await ngat(); await s.bam('Save All');
  const e = s.b('/x/3').ed; e.chu = e.goc; e.o.onDoi(); c.xong(); await ngat(30);
  assert.ok(!s.h.coDoi(s.b('/x/3')) && s.b('/x/3').xung);
  assert.deepStrictEqual(s.tep(), ['/x/1', '/x/3']); assert.equal(s.dang(), '/x/3');
});

// ── Con trỏ ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('AC-209 FR-138 trong lúc lưu người dùng sang terminal, hộp thoại khác hay chỗ khác của Khung: con trỏ ở yên đó, chữ gõ không rơi vào tệp', async () => {
  const chay = async (dat) => {
    const c = treo(), s = await nam({ luu: () => c.p.then(() => ({ doi: true })) }); s.sua('/x/2');
    s.chonMuc(0, 'Close All Files'); await ngat(); await s.bam('Save All');
    const o = dat(s); c.xong(); await ngat(30);
    assert.equal(s.dang(), '/x/2', 'tệp ở lại vẫn ra trước');
    return [s, o];
  };
  let [s, o] = await chay((k) => { k.term().focus(); return k.term(); });
  assert.equal(s.doc.activeElement, o);
  [s, o] = await chay((k) => { k.h.hoiPhien('ngat', () => {}); return k.doc.activeElement; });
  assert.ok(s.hop() && o.textContent === 'Disconnect'); assert.equal(s.doc.activeElement, o);
  [s, o] = await chay((k) => { const b = { ten: 'ô Bảng lệnh', isConnected: true, focus() { k.khungDom.activeElement = b; } }; b.focus(); return b; });
  assert.equal(s.khungDom.activeElement, o);
  [s] = await chay(() => null);
  assert.equal(s.doc.activeElement, s.b('/x/2').ed.nut, 'không đi đâu thì con trỏ vào tệp ở lại');
});

// ── Cầu tắt lúc lưu, và Close Tab ở Bảng lệnh (hai lỗi có sẵn trên đường đóng tab) ─────────────────────────────────────────
const CAU_TAT = 'Could not save. Jig cannot be reached.';
const khung = (s, k, v) => s.ban('message', { source: s.ctx.parent, origin: GOC, data: { jig: 'lenh', k, v } });
async function cauTat(them) {
  const s = await nam({ luu: () => { if (s.tat) throw new Error('cầu tắt'); return s.kq || { ban: 'moi' }; } });
  s.tat = true; s.sua('/x/5'); if (them) them(s.b('/x/5'));
  return s;
}
const conChu = (s, b) => { assert.deepStrictEqual([b.dangLuu, b.ed.chu, s.h.coDoi(b), b.ban], [false, 'x!', true, 'cu']); assert.ok(b.tt.classList.contains('hong')); };
test('FR-69 ⌘S, nút Save lúc cầu tắt: hết Saving…, giữ chữ, báo lỗi; cầu sống lại thì lưu lại được', async () => {
  for (const bam of [(s) => khung(s, 'luu'), (s, b) => b.nutLuu.click(), (s, b) => b.ed.o.onLuu()]) {
    const s = await cauTat(), b = s.b('/x/5');
    bam(s, b); assert.equal(b.tt.textContent, 'Saving…'); await ngat(10);
    conChu(s, b); assert.equal(b.tt.textContent, CAU_TAT);
    assert.deepStrictEqual([b.nutLuu.disabled, b.nutLuu.style.display], [false, '']);
    s.tat = false; bam(s, b); await ngat(10);
    assert.deepStrictEqual([s.h.coDoi(b), b.ban, b.loi], [false, 'moi', '']); assert.match(b.tt.textContent, /^Saved /);
  }
});
test('FR-69 cầu trả lời hỏng (không phải JSON) cũng như cầu tắt', async () => {
  const s = await cauTat(), b = s.b('/x/5'), f = s.ctx.fetch;
  s.ctx.fetch = async (u, o) => (u === '/ssh/luu' ? { ok: false, json: async () => JSON.parse('<html>') } : f(u, o));
  await s.h.luu(b); conChu(s, b); assert.equal(b.tt.textContent, CAU_TAT);
});
test('FR-69 × rồi Save lúc cầu tắt: tab ở lại, ra trước, báo lỗi; làm lại khi cầu sống thì lưu và đóng', async () => {
  const s = await cauTat(), b = s.b('/x/5');
  s.h.hienTab('/x/1'); await ngat();
  const dong = async () => { s.d(4).querySelector('.tab-x').click(); await ngat(); await s.bam('Save'); };
  await dong();
  assert.deepStrictEqual(s.tep(), NAM); assert.equal(s.dang(), '/x/5'); conChu(s, b); assert.equal(b.tt.textContent, CAU_TAT);
  s.tat = false; await dong();
  assert.deepStrictEqual(s.tep(), NAM.slice(0, 4)); assert.equal(s.daLuu().length, 2);
});
test('FR-69 Overwrite, Recreate lúc cầu tắt: dấu xung đột hay mất còn nguyên, nút còn đó, lỗi không bị che', async () => {
  let s = await cauTat((b) => { b.xung = true; }), b = s.b('/x/5');
  b.nutDe.click(); await ngat(); await s.bam('Overwrite');
  conChu(s, b); assert.ok(b.xung && b.nutDe.style.display === ''); assert.equal(b.tt.textContent, CAU_TAT + ' · Changed on the Host');
  s = await cauTat((x) => { x.mat = true; }); b = s.b('/x/5');
  b.nutTao.click(); await ngat(10);
  conChu(s, b); assert.ok(b.mat && b.nutTao.style.display === ''); assert.equal(b.tt.textContent, CAU_TAT + ' · File no longer on the Host');
  s.tat = false; b.nutTao.click(); await ngat(10);
  assert.deepStrictEqual([b.mat, s.h.coDoi(b), s.daLuu().at(-1).tao], [false, false, true]);
});
test('FR-69 lỗi cầu trả về, xung đột, mất tệp: dòng trạng thái như cũ', async () => {
  for (const [kq, chu] of [[{ loi: 'Permission denied' }, 'Permission denied'], [{ doi: true }, 'Changed on the Host'], [{ mat: true }, 'File no longer on the Host']]) {
    const s = await cauTat(), b = s.b('/x/5'); s.tat = false; s.kq = kq;
    await s.h.luu(b); assert.equal(b.tt.textContent, chu); conChu(s, b);
  }
});
test('FR-69 Close Tab ở Bảng lệnh, tệp chưa lưu: con trỏ ở lại hộp hỏi, Enter là Save, Esc là thôi', async () => {
  const s = await nam(); s.sua('/x/5');
  khung(s, 'dong'); khung(s, 'focus'); await ngat();
  assert.equal(s.hop().tua, 'Save changes to 5?'); assert.equal(s.doc.activeElement.textContent, 'Save');
  s.doc.activeElement = s.hop().nut[1]; khung(s, 'focus'); assert.equal(s.doc.activeElement.textContent, 'Cancel', 'đang ở nút khác trong hộp thì không kéo về Save');
  s.doc.activeElement = s.doc.body; khung(s, 'focus'); assert.equal(s.doc.activeElement.textContent, 'Save');
  await s.phimHop('Escape'); assert.deepStrictEqual(s.tep(), NAM); assert.equal(s.doc.activeElement, s.b('/x/5').ed.nut);
  khung(s, 'dong'); khung(s, 'focus'); s.gio += 700; await s.phimHop('Enter');
  assert.deepStrictEqual(s.tep(), NAM.slice(0, 4)); assert.equal(s.daLuu().length, 1);
  s.doc.activeElement = s.doc.body; khung(s, 'focus'); assert.equal(s.doc.activeElement, s.b('/x/4').ed.nut, 'không có hộp thì focus như cũ');
});
test('FR-69 chayBang thật: Close Tab gửi dong trước focus, và hàng của nó vẫn ghi ⌘W', () => {
  const shell = doc('shell.html'), cat = (a, b) => shell.slice(shell.indexOf(a), shell.indexOf(b, shell.indexOf(a)));
  const S = { gui: [], kbd: [] };
  const f = new Function('S', `let kieu='lenh',dsBang=[],chonBang=0,nhap=null,ketTim=null;const bang={hidden:false},hoi={hidden:true},bangO={value:''},manDang=()=>'ssh',lenhSsh=(k,v)=>S.gui.push(k),khung={focus(){S.gui.push('vao khung')}},document={},dongBang=()=>{bang.hidden=true},trongSsh=(k,v)=>()=>lenhSsh(k,v);
    ${cat('  const vaoCongCu =', '\n')}
    ${cat('  const KY = {', '\n')}
    ${cat('  const hienPhim =', '\n')}
    ${cat('  const chayBang =', '  bangO.oninput')}
    dsBang=[${cat("    ['Close Tab', 'cmd+w'", '\n')}];
    const [t,p,,tho]=dsBang[0];S.kbd=tho?p:hienPhim(p);chayBang()`);
  f(S);
  assert.deepStrictEqual(S.gui, ['dong', 'vao khung', 'focus']); assert.equal(S.kbd, '⌘W');
});

// ── Bảng lệnh ───────────────────────────────────────────────────────────────────────────────────────────────────────────
test('AC-209 FR-138 lệnh từ Khung tính theo tệp đang xem', async () => {
  for (const [v, con] of [['trai', ['/x/3', '/x/4', '/x/5']], ['phai', ['/x/1', '/x/2', '/x/3']], ['het', []]]) {
    const s = await nam(); s.h.hienTab('/x/3'); await ngat();
    await s.lenh(v);
    assert.deepStrictEqual(s.tep(), con, v); assert.deepStrictEqual(s.nho, []);
    if (con.length) assert.equal(s.dang(), '/x/3');
  }
});
test('AC-209 FR-138 lệnh từ Khung hỏi chữ chưa lưu như menu; con trỏ ở Save All', async () => {
  const s = await nam(); s.sua('/x/5'); await s.lenh('het');
  assert.equal(s.hop().tua, 'Save changes to 1 file?'); assert.equal(s.doc.activeElement.textContent, 'Save All');
  await s.bam('Save All'); assert.deepStrictEqual(s.tep(), []);
});
test('AC-209 FR-138 không có tệp, không có tệp bên đó, hay terminal đang đứng trước: báo một câu, không làm gì', async () => {
  let s = await trang();
  for (const v of ['trai', 'phai', 'het']) await s.lenh(v);
  assert.deepStrictEqual(s.nho, ['No files are open.', 'No files are open.', 'No files are open.']);
  assert.equal(s.hop(), null); assert.equal(s.terminalGoi(), 0);
  s = await trang(); await s.mo('/x/1');
  await s.lenh('trai'); await s.lenh('phai');
  assert.deepStrictEqual(s.nho, ['No files to the left.', 'No files to the right.']); assert.deepStrictEqual(s.tep(), ['/x/1']);
  s = await nam(); s.h.doiBo('editor'); await ngat();
  s.nho.length = 0; await s.lenh('trai'); await s.lenh('phai');
  assert.deepStrictEqual(s.nho, ['Select a file tab first.', 'Select a file tab first.']); assert.deepStrictEqual(s.tep(), NAM);
  await s.lenh('het'); assert.deepStrictEqual(s.tep(), [], 'Close All Files không cần tệp đang xem');
  s = await trang({ phien: {} }); await s.lenh('het'); assert.deepStrictEqual(s.nho, ['No files are open.'], 'chưa mở Host nào');
});
test('AC-209 FR-138 đang có hộp thoại khác thì lệnh không chen vào; lệnh lạ thì bỏ qua', async () => {
  const s = await nam(); s.h.hoiPhien('ngat', () => {}); const h = s.x('HOP');
  await s.lenh('het');
  assert.equal(s.x('HOP'), h); assert.equal(s.hop().tua, 'Disconnect a?'); assert.deepStrictEqual(s.tep(), NAM);
  await s.phimHop('Escape'); await s.lenh('la'); assert.deepStrictEqual(s.tep(), NAM);
});
test('AC-209 FR-138 Bảng lệnh ⌘⇧P có ba lệnh cạnh Close Tab: ở màn SSH thì vào khung rồi gửi lệnh và giữ con trỏ ở đó (hộp hỏi nhận Enter, Esc); ở màn khác thì không gửi', () => {
  const shell = doc('shell.html'), dau = shell.indexOf("    ['Close Tab', 'cmd+w'"), cuoi = shell.indexOf("    ['Next File Tab'", dau);
  const ds = (S) => new Function('S', `const manDang=()=>S.man,khung={focus(){S.lam.push('khung')}},lenhSsh=(k,v)=>S.lam.push([k,v]),vaoCongCu=()=>S.lam.push('cong-cu'),trongSsh=()=>()=>{};return [${shell.slice(dau, cuoi)}]`)(S);
  const S = { man: 'ssh', lam: [] }, l = ds(S);
  assert.deepStrictEqual(l.map((x) => x[0]), ['Close Tab', 'Close All Files', 'Close Files to the Left', 'Close Files to the Right']);
  for (const [i, v] of [[1, 'het'], [2, 'trai'], [3, 'phai']]) {
    S.man = 'ssh'; S.lam = []; l[i][2](); assert.deepStrictEqual(S.lam, ['khung', ['dong-nhieu', v]]);
    S.man = 'jenkins'; S.lam = []; l[i][2](); assert.deepStrictEqual(S.lam, ['cong-cu']);
    assert.deepStrictEqual([l[i][1], l[i][3]], ['', true], 'không phím; chayBang không kéo con trỏ ra khỏi hộp hỏi');
  }
});

// ── Đóng từng tab không đổi ─────────────────────────────────────────────────────────────────────────────────────────────
test('AC-209 FR-138 đóng từng tab bằng × cho kết quả như trước khi tách boTab: mọi vị trí, mọi tab đang xem, hai bố cục', async () => {
  for (const bo of ['panel', 'editor', 'editor-term']) for (let n = 1; n <= 4; n++) for (let dang = 0; dang < n; dang++) for (let i = 0; i < n; i++) {
    const ds = NAM.slice(0, n), s = await trang(); await s.mo(...ds);
    if (bo !== 'panel') s.h.doiBo('editor');
    s.h.hienTab(ds[dang]); if (bo === 'editor-term') s.h.hienTerm();
    await ngat(2);
    // luật cũ: tab đang xem bị đóng thì tab kề bên trái, không có thì tab kề bên phải, hết thì ''
    const con = ds.filter((_, k) => k !== i), hien = i === dang ? con[i - 1] || con[i] || '' : ds[dang];
    const truoc = bo === 'editor-term' ? 'term' : i === dang && n === 1 ? 'term' : 'tep';
    s.d(i).querySelector('.tab-x').click(); await ngat(2);
    const t = s.t();
    assert.deepStrictEqual([s.tep(), t.hien, t.truoc], [con, hien, truoc], JSON.stringify([bo, n, dang, i]));
  }
});
test('AC-209 FR-138 chuột giữa và ⌘W vẫn đóng đúng một tab', async () => {
  const s = await nam(); s.h.hienTab('/x/3'); await ngat();
  s.doc.querySelector('#tabs').dispatchEvent(suKien('auxclick', { button: 1, target: s.d(0).querySelector('.tab-ten') })); await ngat();
  assert.deepStrictEqual(s.tep(), ['/x/2', '/x/3', '/x/4', '/x/5']);
  s.ban('message', { source: s.ctx.parent, origin: GOC, data: { jig: 'lenh', k: 'dong' } }); await ngat();
  assert.deepStrictEqual(s.tep(), ['/x/2', '/x/4', '/x/5']); assert.equal(s.dang(), '/x/2');
});

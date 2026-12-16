// FR-312 (PRD SSH mất focus 2026-12-16): khung của màn đang ẩn không giành phím của terminal SSH.
// WKWebView: trang đã được bấm một lần thì focus() trong khung ẨN vẫn kéo phím (app/main.swift:359), nên lớp chung không được gọi focus() khi khungAn().
// DOM giả (tests/dom_gia.cjs): khung ẩn = window.frameElement.getClientRects() rỗng. AC-682, AC-683 dùng tiếp tệp này.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { taoDom, suKien } = require('./dom_gia.cjs');

const G = path.join(__dirname, '..');
const nghe = {};
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete'; doc.hidden = false;
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: () => null, setItem() {} }, innerWidth: 1180, innerHeight: 760, location: { hash: '#jenkins', reload() {} },
  history: { replaceState() {} }, navigator: {}, console: { error() {} },
};
window.top = window;
const AN = { getClientRects: () => [] }, HIEN = { getClientRects: () => [{ width: 800, height: 600 }] };
let M;
test.before(async () => { M = await import(path.join(G, 'ui/jig.js')); });

// Đếm focus() thật sự được gọi trên mọi phần tử của một document giả
const demFocus = (d) => { const goi = []; const goc = d.createElement('i').constructor.prototype.focus;
  d.createElement('i').constructor.prototype.focus = function (...a) { goi.push(this); return goc.apply(this, a); };
  return { goi, tra: () => { d.createElement('i').constructor.prototype.focus = goc; } }; };

const dungKhung = () => {
  const d = taoDom({ tuTao: false }); let mo = null;
  class MO { constructor(f) { mo = f; } observe() {} }
  M.keepFocus(d, MO);
  const box = d.createElement('div'); d.body.append(box);
  const ve = () => { box.innerHTML = '<label class="ch-jrow" data-id="41"><input type="checkbox" data-c aria-label="Select api-one #41"><button>Log</button></label>'; };
  const vao = (el) => { el.focus(); (d.nghe.focusin || []).forEach((f) => f(suKien('focusin', { target: el }))); };
  ve(); vao(box.querySelector('[data-c]'));
  const veLai = () => { ve(); d.activeElement = d.body; mo([]); };
  return { d, veLai, mo: () => mo([]) };
};

test('AC-681 keepFocus: khung ẩn (getClientRects rỗng) vẽ lại gỡ phần tử có focus thì KHÔNG gọi focus(); dấu giữ, màn hiện lại thì trả như FR-58', () => {
  const k = dungKhung(), dem = demFocus(k.d);
  try {
    window.frameElement = AN;
    k.veLai(); k.mo(); k.mo();
    assert.equal(dem.goi.length, 0, 'khung ẩn: không một lần focus() nào (nhịp poller 1 s gọi lại check vẫn không)');
    assert.equal(k.d.activeElement, k.d.body);
    window.frameElement = HIEN; k.mo();
    assert.equal(dem.goi.length, 1, 'màn hiện lại: lần vẽ kế tiếp trả focus một lần');
    assert.equal(k.d.activeElement.getAttribute('aria-label'), 'Select api-one #41', 'dấu cũ giữ qua lúc ẩn');
  } finally { dem.tra(); delete window.frameElement; }
});

test('AC-681 keepFocus: khung ẩn rồi hiện lại và nhận focus của window (không có lần vẽ nào) cũng trả con trỏ', () => {
  const k = dungKhung(), dem = demFocus(k.d);
  try {
    window.frameElement = AN; k.veLai();
    (nghe.focus || []).slice().forEach((f) => f(suKien('focus')));
    assert.equal(dem.goi.length, 0, 'focus của window lúc vẫn ẩn: không giành');
    window.frameElement = HIEN; (nghe.focus || []).slice().forEach((f) => f(suKien('focus')));
    assert.equal(k.d.activeElement.getAttribute('aria-label'), 'Select api-one #41');
  } finally { dem.tra(); delete window.frameElement; }
});

test('AC-681 keepFocus: khung hiện (và trang mở riêng, không frameElement) giữ hành vi FR-58: trả focus ngay lần vẽ lại', () => {
  for (const fe of [HIEN, undefined]) {
    const k = dungKhung();
    if (fe) window.frameElement = fe; else delete window.frameElement;
    try { k.veLai(); assert.equal(k.d.activeElement.getAttribute('aria-label'), 'Select api-one #41', fe ? 'khung hiện' : 'không khung'); }
    finally { delete window.frameElement; }
  }
});

// phimBang của ui/chung.js (script thường, ghép vào mọi trang): chạy đúng mã nguồn trên document giả
const nguonChung = fs.readFileSync(path.join(G, 'ui/chung.js'), 'utf8');
const phimBangTu = (d, w) => {
  const a = nguonChung.indexOf('const khungAn='), b = nguonChung.indexOf('\n', nguonChung.indexOf('sau:x=>', a));
  assert.ok(a > 0 && b > a, 'chung.js có khungAn và phimBang');
  return new Function('document', 'window', nguonChung.slice(a, b) + '\nreturn phimBang;')(d, w);
};
const dungBang = (fe) => {
  const d = taoDom({ tuTao: false }), w = { frameElement: fe };
  const bang = d.createElement('table'); d.body.append(bang);
  const ve = () => { bang.innerHTML = '<tbody><tr data-khoa="a" tabindex="0"><td>a</td></tr><tr data-khoa="b" tabindex="-1"><td>b</td></tr></tbody>';
    bang.querySelectorAll('tr').forEach((t) => { t.dataset.khoa = t.getAttribute('data-khoa'); }); };
  ve();
  const pb = phimBangTu(d, w)({ bang, an: () => false, xep() {}, mo() {} });
  return { d, w, bang, ve, pb };
};

test('AC-681 phimBang.sau: khung ẩn vẽ lại bảng lúc con trỏ ở bảng thì KHÔNG gọi focus(); hàng vẫn được đánh dấu (tabindex 0)', () => {
  const b = dungBang(AN), dem = demFocus(b.d);
  try {
    b.bang.querySelectorAll('tr')[1].focus(); const x = b.pb.truoc(); assert.deepStrictEqual(x, { khoa: 'b', trong: true });
    b.ve(); b.d.activeElement = b.d.body; dem.goi.length = 0; b.pb.sau(x);
    assert.equal(dem.goi.length, 0, 'khung ẩn: không focus()');
    const hb = b.bang.querySelectorAll('tr').find((t) => t.dataset.khoa === 'b');
    assert.equal(hb.tabIndex, 0, 'dấu hàng giữ (roving tabindex)');
    b.w.frameElement = HIEN; b.ve(); b.pb.sau(x);
    assert.equal(b.d.activeElement.dataset.khoa, 'b', 'màn hiện lại: lần vẽ kế tiếp trả con trỏ về hàng cùng khoá');
  } finally { dem.tra(); }
});

test('AC-681 phimBang.sau: khung hiện giữ hành vi cũ, con trỏ về hàng cùng khoá', () => {
  const b = dungBang(HIEN);
  b.bang.querySelectorAll('tr')[1].focus(); const x = b.pb.truoc();
  b.ve(); b.d.activeElement = b.d.body; b.pb.sau(x);
  assert.equal(b.d.activeElement.dataset.khoa, 'b');
});

// ── AC-682: Cây tệp SSH của shell.html (veTepNav, doiFocus, loiNhap) không kéo phím khỏi terminal ──
// Chạy đúng mã nguồn của shell từ «let chonCay» tới moiTrongCay, cộng toiHang; F tới như tin ssh:'tep' của khung SSH.
const { Phan } = require('./dom_gia.cjs');
const SHELL = process.env.KHUNG_SHELL || path.join(G, 'shell.html');
const dungCay = () => {
  const s = fs.readFileSync(SHELL, 'utf8');
  const a = s.indexOf("let chonCay = ''"), b = s.indexOf('  const moiTrongCay =');
  const t0 = s.indexOf('  const toiHang = '), t1 = s.indexOf('\n', t0);
  assert.ok(a > 0 && b > a && t0 > b, 'shell.html có khối cây và toiHang');
  const d = taoDom({ tuTao: true }), khung = d.createElement('iframe'); d.body.append(khung);
  const st = d.querySelector('#st'), nav = d.querySelector('#ssh-nav'), stDs = d.querySelector('#st-ds'), stQ = d.querySelector('#st-q'), stDuong = d.createElement('input'), stAn = d.createElement('input');
  d.body.append(stDuong, stAn); d.querySelector('#st-dem');
  const goi = []; let traTim = null;
  const tao = (t, x, c) => { const n = d.createElement(t); if (x != null) n.textContent = x; if (c) n.className = c; return n; };
  const code = `let F = null, nhoTep = null; const veVet = () => {};\n${s.slice(a, b)}\n${s.slice(t0, t1)}
    return { nhanTep: (x) => { F = x; veTepNav(); }, batNhap, boNhap, xongNhap, toiHang, nhap: () => nhap, chon: (x) => { chonCay = x; } };`;
  const fn = new Function('document', 'window', 'khung', 'st', 'nav', 'stDs', 'stQ', 'stDuong', 'stAn', 'tao', 'noiDuong', 'chaCua', 'coTep', 'guiTep', 'menuThu', 'moNav', 'postTim', code);
  const c = fn(d, { baoNho() {} }, khung, st, nav, stDs, stQ, stDuong, stAn, tao, (x, y) => x.replace(/\/$/, '') + '/' + y, (x) => x.replace(/\/[^/]*$/, '') || '/',
    () => '', (m) => goi.push(m), () => false, () => {}, () => new Promise((r) => { traTim = r; }));
  const F = (ds) => ({ ssh: 'tep', host: 'h', duong: '/r', ds, mo: {}, tran: 2000, cat: false, loi: '', hien: '', doi: [], doc: false, tabs: [], len: [] });
  const ds0 = [{ ten: 'a', thu_muc: true }, { ten: 'x.txt', thu_muc: false }];
  c.nhanTep(F(ds0));
  const goc = Phan.prototype.focus, dem = [];
  Phan.prototype.focus = function (...x) { dem.push(this); return goc.apply(this, x); };
  Phan.prototype.setSelectionRange = function () {};
  return { ...c, d, khung, F, ds0, dem, tra: (r) => traTim(r), xong: () => { Phan.prototype.focus = goc; delete Phan.prototype.setSelectionRange; } };
};
const hangFocus = (k) => k.dem.filter((n) => n.classList.contains('st-hang'));
const veTerm = (k) => { k.khung.focus(); k.dem.length = 0; };  // người dùng bấm vào terminal: activeElement của shell là khung SSH

test('AC-682 tạo thư mục, về terminal lúc đang lưu: doiFocus còn hạn, tin ssh:tep tới thì KHÔNG focus hàng cây; về lại cây sau đó cũng không bị kéo', async () => {
  const k = dungCay();
  try {
    k.batNhap({ kieu: 'thu_muc', cha: '/r' }); const o = k.nhap().o; o.value = 'moi';
    const p = k.xongNhap(); veTerm(k);
    k.tra({ duong: '/r/moi' }); await p;
    k.nhanTep(k.F([{ ten: 'moi', thu_muc: true }, ...k.ds0]));
    assert.equal(hangFocus(k).length, 0, 'không focus hàng cây');
    assert.equal(k.d.activeElement, k.khung, 'phím ở terminal');
    k.d.activeElement = k.d.body; k.nhanTep(k.F([{ ten: 'moi', thu_muc: true }, { ten: 'b', thu_muc: true }, ...k.ds0]));
    assert.equal(hangFocus(k).length, 0, 'hạn đã bỏ khi gặp terminal');
  } finally { k.xong(); }
});

test('AC-682 Esc ô tên (hạn 1 s) rồi về terminal: hàng chưa có, tin ssh:tep tới sau KHÔNG focus hàng cây', () => {
  const k = dungCay();
  try {
    k.batNhap({ duong: '/r/zz', cu: 'zz' }); k.chon('/r/zz'); k.boNhap(true); veTerm(k);
    k.nhanTep(k.F([...k.ds0, { ten: 'zz', thu_muc: false }]));
    assert.equal(hangFocus(k).length, 0); assert.equal(k.d.activeElement, k.khung);
  } finally { k.xong(); }
});

test('AC-682 đổi tên lỗi trả về sau khi người dùng đã về terminal: báo lỗi tại ô, ô KHÔNG lấy focus', async () => {
  const k = dungCay();
  try {
    k.batNhap({ duong: '/r/x.txt', cu: 'x.txt' }); const o = k.nhap().o; o.value = 'y.txt';
    const p = k.xongNhap(); veTerm(k);
    k.tra({ loi: 'You do not have permission to do this on the Host.' }); await p;
    assert.equal(k.dem.length, 0, 'không focus() nào'); assert.equal(k.d.activeElement, k.khung);
    assert.match(o.parentNode.querySelector('.st-loi').textContent, /permission/, 'lỗi vẫn hiện ở ô');
    assert.ok(k.nhap(), 'ô tên còn mở để người dùng quay lại sửa');
  } finally { k.xong(); }
});

test('AC-682 ca thường giữ: đang ở cây thì Esc, tạo thư mục, lưu tên lỗi đều trả focus đúng chỗ', async () => {
  const k = dungCay();
  try {
    k.chon('/r/x.txt'); k.batNhap({ duong: '/r/x.txt', cu: 'x.txt' });
    assert.equal(k.d.activeElement, k.nhap().o, 'ô tên lấy focus');
    k.boNhap(true);
    assert.equal(k.d.activeElement.dataset.duong, '/r/x.txt', 'Esc: về đúng hàng');
    k.batNhap({ kieu: 'thu_muc', cha: '/r' }); k.nhap().o.value = 'moi'; const p = k.xongNhap();
    k.tra({ duong: '/r/moi' }); await p;
    k.nhanTep(k.F([{ ten: 'moi', thu_muc: true }, ...k.ds0]));
    assert.equal(k.d.activeElement.dataset.duong, '/r/moi', 'tạo thư mục: focus hàng mới khi tin tep tới');
    k.batNhap({ duong: '/r/x.txt', cu: 'x.txt' }); const o = k.nhap().o; o.value = 'y.txt'; const q = k.xongNhap();
    k.tra({ ton_tai: true }); await q;
    assert.equal(k.d.activeElement, o, 'lưu lỗi lúc còn ở ô: ô lấy lại focus');
  } finally { k.xong(); }
});

test('AC-682 thao tác chủ đích từ terminal vẫn được: Reveal (hien-cay) và mở ô tên lúc activeElement là khung SSH', () => {
  const k = dungCay();
  try {
    veTerm(k); k.toiHang('/r/x.txt');
    assert.equal(k.d.activeElement.dataset.duong, '/r/x.txt', 'Reveal từ terminal: focus hàng');
    veTerm(k); k.toiHang('/r/a/sau');  // hàng chưa có: chờ tin tep
    k.nhanTep({ ...k.F(k.ds0), mo: { '/r/a': { ds: [{ ten: 'sau', thu_muc: false }] } } });
    assert.equal(hangFocus(k).length, 0, 'tin tep tới sau, người dùng vẫn ở terminal: không kéo');
    veTerm(k); k.batNhap({ duong: '/r/x.txt', cu: 'x.txt' });
    assert.equal(k.d.activeElement, k.nhap().o, 'F2/Rename gọi lúc ở terminal: ô tên lấy focus');
  } finally { k.xong(); }
});

// ── AC-683: vết focus. ui/jig.js vetFocus(win) bọc focus() của khung và gửi shell; shell.html (khối «AC-683 vết focus») giữ vòng 300, chép JSON ──
const dungVet = (man = 'ssh') => {
  const s = fs.readFileSync(SHELL, 'utf8');
  const a = s.indexOf('// AC-683 vết focus'), b = s.indexOf('// AC-683 hết', a);
  assert.ok(a > 0 && b > a, 'shell.html có khối AC-683');
  const sd = taoDom({ tuTao: false }); sd.body.dataset.man = man; sd.hasFocus = () => true;
  const chep = [], T = { navigator: { userAgent: 'test', clipboard: { writeText: async (t) => { chep.push(t); } } }, baoNho() {}, addEventListener() {} };
  T.document = sd;
  new Function('document', 'globalThis', s.slice(a, b))(sd, T);
  return { T, sd, chep };
};
const khungCua = (T, man, an) => {
  const d = taoDom({ tuTao: false }); const sec = d.createElement('section'); sec.id = 'man-' + man;
  const fe = { getClientRects: () => (an ? [] : [{ width: 800, height: 600 }]), closest: (q) => (q === 'section.man' ? sec : null) };
  const nghe2 = {};
  const w = { document: d, top: T, frameElement: fe, HTMLElement: Phan, addEventListener: (t, f) => { (nghe2[t] ||= []).push(f); }, removeEventListener() {} };
  d.hasFocus = () => false;
  return { w, d, nghe2 };
};

test('AC-683 khung Jenkins ẩn gọi el.focus() khi màn là SSH: bản ghi man=jenkins, khung_an, nghi, nguon có tên hàm; khung hiện thì không nghi', () => {
  const v = dungVet('ssh'), k = khungCua(v.T, 'jenkins', true);
  const bo = M.vetFocus(k.w);
  try {
    assert.ok(bo && Phan.prototype.focus.name === 'jigVetFocusBoc', 'đã bọc HTMLElement.prototype.focus');
    const o = k.d.createElement('button'); o.setAttribute('aria-label', 'Approve 2'); o.setAttribute('data-act', 'duyet'); k.d.body.append(o);
    (function jenkinsVeLaiGianhPhim() { o.focus(); })();
    const r = v.T.jigVetLay().filter((x) => x.kieu === 'focus()');
    assert.equal(r.length, 1, 'đúng một bản ghi focus()');
    assert.equal(r[0].man, 'jenkins'); assert.equal(r[0].khung_an, true); assert.equal(r[0].nghi, true); assert.equal(r[0].data_man, 'ssh');
    assert.equal(r[0].has_focus, false); assert.equal(r[0].duoc, true); assert.equal(r[0].nguon_vet, 'khung');
    assert.ok(r[0].nguon.length >= 1 && r[0].nguon.length <= 3, '≤ 3 dòng stack');
    assert.match(r[0].nguon[0], /jenkinsVeLaiGianhPhim/, 'dòng stack đầu là kẻ gọi focus(), không phải bản bọc');
    assert.match(r[0].the, /BUTTON/); assert.match(r[0].the, /Approve 2/);
    assert.ok(typeof r[0].t === 'number');
    // khung hiện (màn đang là jenkins), hay khung ẩn khi màn không phải SSH: không nghi
    v.sd.body.dataset.man = 'git'; o.focus();
    assert.equal(v.T.jigVetLay().at(-1).nghi, false, 'màn không phải SSH: không nghi');
  } finally { bo && bo.tra(); }
  assert.notEqual(Phan.prototype.focus.name, 'jigVetFocusBoc', 'tra() gỡ bọc');
});

test('AC-683 trang không có shell ở top, hay không có HTMLElement: không bọc', () => {
  const v = dungVet(), k = khungCua(v.T, 'jenkins', true);
  const rieng = { ...k.w }; rieng.top = rieng;
  assert.equal(M.vetFocus(rieng), undefined);
  assert.equal(M.vetFocus({ ...k.w, HTMLElement: undefined }), undefined);
  assert.notEqual(Phan.prototype.focus.name, 'jigVetFocusBoc');
});

test('AC-683 focusin, blur của khung và focusin/focusout/blur/focus của shell vào vết; vòng giữ đúng 300 bản ghi mới nhất', () => {
  const v = dungVet('jenkins'), k = khungCua(v.T, 'jenkins', false);
  const bo = M.vetFocus(k.w);
  try {
    const o = k.d.createElement('input'); o.id = 'jk-q'; k.d.body.append(o);
    (k.d.nghe.focusin || []).forEach((f) => f(suKien('focusin', { target: o })));
    k.d.activeElement = o; (k.nghe2.blur || []).forEach((f) => f(suKien('blur')));
    const ds = v.T.jigVetLay().filter((x) => x.nguon_vet === 'khung');
    assert.deepEqual(ds.map((x) => x.kieu), ['focusin', 'blur']);
    assert.ok(ds.every((x) => x.the === '#jk-q' && x.khung_an === false && x.nghi === false && x.nguon.length === 0));
  } finally { bo && bo.tra(); }
  const f = v.sd.createElement('iframe'); f.setAttribute('title', 'SSH'); v.sd.body.append(f);
  for (const t of ['focusin', 'focusout']) (v.sd.nghe[t] || []).forEach((h) => h(suKien(t, { target: f })));
  const sh = v.T.jigVetLay().filter((x) => x.nguon_vet === 'shell');
  assert.deepEqual(sh.map((x) => x.kieu), ['focusin', 'focusout']); assert.equal(sh[0].the, 'IFRAME|SSH');
  const s = fs.readFileSync(SHELL, 'utf8'), khoi = s.slice(s.indexOf('// AC-683 vết focus'), s.indexOf('// AC-683 hết'));
  assert.match(khoi, /G\.addEventListener\('blur'/); assert.match(khoi, /G\.addEventListener\('focus'/);
  for (let i = 0; i < 350; i++) v.T.jigVetFocus({ t: i, kieu: 'focusin', man: 'git', the: 'x' + i, nguon: [] });
  const vet = v.T.jigVetLay();
  assert.equal(vet.length, 300, 'vòng 300');
  assert.equal(vet[0].the, 'x50'); assert.equal(vet.at(-1).the, 'x349');
});

test('AC-683 «Copy Focus Trace» chép JSON; gõ vào input và vùng contenteditable, JSON không chứa chữ đã gõ', async () => {
  const v = dungVet('ssh'), k = khungCua(v.T, 'secret', true);
  const bo = M.vetFocus(k.w);
  const GO = 'mat-khau-bi-mat-683', GO2 = 'noi-dung-soan-683';
  try {
    const o = k.d.createElement('input'); o.setAttribute('name', 'val'); k.d.body.append(o);
    o.focus(); (k.d.nghe.focusin || []).forEach((f) => f(suKien('focusin', { target: o })));
    for (const ch of GO) { o.value += ch; for (const t of ['keydown', 'input', 'keyup']) (k.d.nghe[t] || []).forEach((f) => f(suKien(t, { target: o, key: ch }))); }
    const ed = k.d.createElement('div'); ed.setAttribute('contenteditable', 'true'); ed.setAttribute('tabindex', '0'); ed.textContent = GO2; k.d.body.append(ed);
    ed.focus(); (k.d.nghe.focusin || []).forEach((f) => f(suKien('focusin', { target: ed })));
    o.focus();
  } finally { bo && bo.tra(); }
  const json = await v.T.jigVetChep();
  assert.equal(v.chep.length, 1); assert.equal(v.chep[0], json);
  const x = JSON.parse(json);
  assert.equal(x.vet.length, 5, 'focus() + focusin + focus() + focusin + focus(): gõ phím không tạo bản ghi');
  assert.ok(!json.includes(GO) && !json.includes(GO2), 'không ghi giá trị ô hay nội dung gõ');
  assert.ok(x.vet.filter((r) => r.kieu === 'focus()').every((r) => r.nghi === true && r.man === 'secret'));
  const s = fs.readFileSync(SHELL, 'utf8');
  assert.ok(s.includes("['Copy Focus Trace', '', () => { window.jigVetChep(); }]"), 'lệnh trong Bảng lệnh (LENH)');
});

test('AC-683 ui/jig.js không nghe keydown/input/keyup cho vết, và tự bọc lúc nạp qua vetFocus()', () => {
  const s = fs.readFileSync(path.join(G, 'ui/jig.js'), 'utf8');
  const a = s.indexOf('export function vetFocus'), b = s.indexOf('try { vetFocus(); }', a);
  assert.ok(a > 0 && b > a, 'vetFocus được gọi lúc nạp module');
  assert.ok(!/keydown|keyup|'input'|\.value/.test(s.slice(a, b)), 'không nghe phím, không đọc value');
});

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

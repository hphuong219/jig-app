// F-SH1, F-SH3 (PRD theme Frost 2026-12-14, W6): đổi theme lúc chạy thì terminal đang mở lấy lại bảng màu --tm-* tại chỗ,
// không nối lại, không reset, không tạo lại Terminal. Màn Midnight /ssh (sh.js + sh-term.js, DOM giả sh_nap.cjs) và đường 1.22 / cửa sổ tách
// (js/pty.js, vm của tests/nap_ssh.cjs). Đổi màu thật trong Chromium, cửa sổ tách, CodeMirror (F-SH5): mock W6 (báo cáo W6), WKWebView: Mac (G1).
const test = require('node:test');
const assert = require('node:assert');
const { napSsh } = require('./sh_nap.cjs');
const nap122 = require('../../../tests/nap_ssh.cjs');

const MID = { '--tm-background': '#08080A', '--tm-foreground': '#ECECEE', '--tm-red': '#FF8A7A' };
const FROST = { '--tm-background': '#0B0B0D', '--tm-foreground': '#F4F4F5', '--tm-red': '#FF8A7A' };

// xterm, FitAddon, WebSocket, ResizeObserver, getComputedStyle (token theo theme đang áp), MutationObserver giả trên window
function giaXterm(W) {
  const T = [], ws = [], mo = [], bien = { v: MID };
  class Terminal {
    constructor(o) { this.options = { ...o }; this.cols = 80; this.rows = 24; this.textarea = null; this.reset_ = 0; T.push(this); }
    loadAddon(a) { if (a.activate) a.activate(this); }
    attachCustomKeyEventHandler() {} open() {} onData() {} onBinary() {} onResize() {} focus() {} write() {} dispose() {}
    reset() { this.reset_++; }
  }
  const cu = {};
  const gia = {
    Terminal, FitAddon: { FitAddon: class { activate(t) { this.t = t; } fit() {} } },
    WebSocket: class { constructor(u) { this.url = u; this.readyState = 0; ws.push(this); } send() {} close() { this.readyState = 3; } mo() { this.readyState = 1; this.onopen(); } },
    ResizeObserver: class { observe() {} disconnect() {} },
    getComputedStyle: () => ({ getPropertyValue: (k) => bien.v[k] || '' }),
    MutationObserver: class { constructor(f) { this.f = f; mo.push(this); } observe(n, o) { this.n = n; this.o = o; } disconnect() {} },
  };
  for (const k of Object.keys(gia)) cu[k] = W[k];
  Object.assign(W, gia);
  return { T, ws, mo, bien, tra: () => { for (const k of Object.keys(cu)) if (cu[k] === undefined) delete W[k]; else W[k] = cu[k]; } };
}

const MAY = [{ ten: 'uat-app-01', dia_chi: 'deploy@10.20.41.11' }];
const st = (phien = {}) => ({ may: MAY, phien, giu: [], giu_so: {}, giu_host: true });
const mo1 = () => st({ 'uat-app-01': { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] } });

test('F-SH1 /ssh: terminal đang mở đổi màu ngay khi đổi theme (sự kiện jig-theme và data-theme của <html>), không nối lại, không reset, không Terminal mới', async () => {
  const W = globalThis.window;
  const G = giaXterm(W);
  try {
    const S = await napSsh({ status: st() });
    S.W.JIG_TERM = 'pty';
    await S.bam('[data-hp]');
    await S.bam('[data-h="uat-app-01"]');
    await S.trangThai(mo1());
    assert.equal(G.T.length, 1, 'mở Host thì có một Terminal');
    assert.equal(G.ws.length, 1);
    G.ws[0].mo();
    const t = G.T[0];
    assert.equal(t.options.theme.background, '#08080A', 'dựng bằng --tm-* của theme đang áp');
    // JIG.setTheme ở khung khác: ui/theme-dau.js đổi data-theme rồi phát jig-theme
    G.bien.v = FROST;
    S.W.dispatchEvent(new S.W.CustomEvent('jig-theme', { detail: { theme: 'frost', snow: true, motion: 'full', doi: true } }));
    assert.equal(t.options.theme.background, '#0B0B0D', 'nền terminal theo --tm-background mới');
    assert.equal(t.options.theme.foreground, '#F4F4F5');
    assert.deepEqual([G.T.length, G.ws.length, t.reset_], [1, 1, 0], 'không Terminal mới, không nối lại, không reset');
    // đường thứ hai: data-theme của <html> đổi (MutationObserver có thể không có ở DOM giả nên sh.js kiểm trước)
    const o = G.mo.find((m) => m.o && (m.o.attributeFilter || []).includes('data-theme'));
    assert.ok(o, 'sh.js theo dõi data-theme của <html>');
    assert.equal(o.n, S.doc.documentElement);
    const gan = t.options.theme;
    o.f([]);
    assert.equal(t.options.theme, gan, 'bảng màu không đổi thì không gán lại (jig-theme và MutationObserver cùng kích chỉ đổi một lần)');
    G.bien.v = MID;
    o.f([]);
    assert.equal(t.options.theme.background, '#08080A', 'về Midnight');
    assert.deepEqual([G.T.length, G.ws.length, t.reset_], [1, 1, 0]);
  } finally { G.tra(); }
});

test('F-SH1 /ssh: DOM không có MutationObserver thì màn vẫn nạp, jig-theme vẫn đổi màu', async () => {
  const W = globalThis.window;
  const G = giaXterm(W);
  delete W.MutationObserver;
  try {
    const S = await napSsh({ status: st() });
    S.W.JIG_TERM = 'pty';
    await S.bam('[data-hp]');
    await S.bam('[data-h="uat-app-01"]');
    await S.trangThai(mo1());
    G.bien.v = FROST;
    S.W.dispatchEvent(new S.W.CustomEvent('jig-theme', { detail: { theme: 'frost', doi: true } }));
    assert.equal(G.T[0].options.theme.background, '#0B0B0D');
  } finally { G.tra(); }
});

test('F-SH1, F-SH3 js/pty.js (/ssh/cu, cửa sổ tách /ssh/tach): jig-theme hay data-theme đổi thì mọi Terminal đổi bảng màu tại chỗ', () => {
  const bien = { v: MID }, mo = [];
  const s = nap122.napSsh(['pty'], {
    JIG_TERM: 'pty', Terminal: class {}, TextEncoder,
    getComputedStyle: () => ({ getPropertyValue: (k) => bien.v[k] || '' }),
    MutationObserver: class { constructor(f) { this.f = f; mo.push(this); } observe(n, o) { this.n = n; this.o = o; } },
  });
  // hai terminal đang mở (cửa sổ chính 1.22 có một Terminal mỗi Host), dựng bằng bảng Midnight
  s.x(`XT.a = { term: { options: { theme: mauTerm() } }, mau: JSON.stringify(mauTerm()) }; XT.b = { term: { options: { theme: mauTerm() } }, mau: JSON.stringify(mauTerm()) };`);
  const nen = () => [s.x('XT.a.term.options.theme.background'), s.x('XT.b.term.options.theme.background')];
  assert.deepEqual(nen(), ['#08080A', '#08080A']);
  bien.v = FROST;
  s.ban('jig-theme', { detail: { theme: 'frost', doi: true } });
  assert.deepEqual(nen(), ['#0B0B0D', '#0B0B0D'], 'storage từ cửa sổ chính → theme-dau.js → jig-theme: cửa sổ tách đổi màu');
  const o = mo.find((m) => m.o && (m.o.attributeFilter || []).includes('data-theme'));
  assert.ok(o && o.n === s.doc.documentElement, 'pty.js theo dõi data-theme của <html>');
  const gan = s.x('XT.a.term.options.theme');
  o.f([]);
  assert.equal(s.x('XT.a.term.options.theme'), gan, 'bảng màu không đổi thì không gán lại');
  bien.v = MID;
  o.f([]);
  assert.deepEqual(nen(), ['#08080A', '#08080A']);
});

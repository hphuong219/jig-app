// FR-62 (sửa 25/11): quản lý Phiên SSH ở cột bên, cùng chỗ với Explorer. Phần trang /ssh nạp cả trang thật (tests/nap_ssh.cjs);
// phần shell chạy đúng đoạn «Hàng Host ở cột bên» của shell.html trên DOM giả với khung /ssh giả.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { napTrang, ngat } = require('./nap_ssh.cjs');
const { taoDom } = require('./dom_gia.cjs');

const GOC = path.join(__dirname, '..');
const doc = (p) => fs.readFileSync(path.join(GOC, p), 'utf8');
const SHELL = doc('shell.html');
const thuong = (x) => JSON.parse(JSON.stringify(x));
const P = (them = {}) => ({ tabs: [{ id: 1, ten: 'zsh', dang: true }], con_phut: 200, han_phut: 240, cong: 0, url: 'http://127.0.0.1:7681/x', giu_tren_host: true, ...them });
const TT = (phien) => ({ may: [{ ten: 'a' }, { ten: 'b' }, { ten: 'c' }], phien, giu: [], toi_da: 6, han_phut: 240, giu_host: true });
async function trang(phien = { a: P(), b: P({ tabs: [{ id: 1, ten: 'zsh' }, { id: 2, ten: 'logs' }] }) }, gia = {}) {
  let tt = TT(phien);
  const s = napTrang({ dap: (u) => (u.startsWith('/ssh/trang-thai') ? tt : {}), setTimeout: () => 0, clearTimeout() {}, ...gia });
  s.doiTT = (p) => { tt = { ...TT(p), phien_ban: 0 }; };
  await ngat(20);
  return s;
}
const trongShell = (gui = []) => ({ parent: { postMessage: (m, o) => gui.push([m, o]) }, location: { origin: 'http://127.0.0.1:8301', href: '', hash: '', ancestorOrigins: ['http://127.0.0.1:8301'] } });

// ── Trang /ssh ──
test('FR-62 màn SSH không còn hàng tab Host: vùng terminal và tệp bắt đầu từ đỉnh màn', () => {
  const h = doc('man/ssh/trang/ssh.html'), css = doc('man/ssh/trang/ssh.css');
  assert.ok(!/hang-host|htabs|h-them/.test(h) && !/hang-host|\.htab/.test(css) && !fs.existsSync(path.join(GOC, 'man/ssh/trang/js/tab-host.js')));
  assert.match(h, /<section class="vung">\s*<div class="bao" id="bao"/);
});

test('FR-62 trang gửi sang shell mỗi Phiên: Host, màu chấm, số terminal, chữ trạng thái đầy đủ (FR-63), và Host đang chọn', async () => {
  const gui = [], s = await trang(undefined, trongShell(gui));
  const m = thuong(gui.map(([x]) => x).filter((x) => x.ssh === 'trang-thai').pop());
  assert.equal(m.sel, 'a');
  assert.deepStrictEqual(m.phien, [
    { h: 'a', kieu: 'ok', n: 1, du: 'Connected · Keeps running on Host · 3 h 20 m left · 1 terminal', ngan: 'Connected · 3 h 20 m left' },
    { h: 'b', kieu: 'ok', n: 2, du: 'Connected · Keeps running on Host · 3 h 20 m left · 2 terminals', ngan: 'Connected · 3 h 20 m left' },
  ]);
  assert.ok(!JSON.stringify(m).includes('7681'), 'đường dẫn terminal không ra khỏi trang');
  assert.equal(s.x('chon'), 'a');
});

test('FR-62 Phiên đứt là chấm đỏ, đang nối lại là chấm vàng; Host đang nối chưa có Phiên ghi connecting…', async () => {
  const s = await trang({ a: P({ dut: true }), b: P({ dut: true, tu_noi: true, lan_noi: 2 }) });
  s.x("doi='c'");
  const ds = thuong(s.h.dsPhien());
  assert.deepStrictEqual(ds.map((x) => x.kieu || x.chu), ['nang', 'vua', 'connecting…']);
  assert.match(ds[0].du, /^Disconnected/);
  assert.match(ds[1].du, /^Reconnecting \(2 of 8\)/);
  assert.equal(s.h.hostChon(), 'c');
});

test('FR-62 ngắt Host đang chọn thì tự chuyển sang Phiên còn lại; hết Phiên thì màn Open a Host hiện', async () => {
  const s = await trang();
  s.doiTT({ b: P() });
  await s.h.nap(); await ngat(20);
  assert.equal(s.x('chon'), 'b');
  s.doiTT({});
  await s.h.nap(); await ngat(20);
  assert.equal(s.doc.querySelector('#rong').hidden, false);
  assert.deepStrictEqual(thuong(s.h.dsPhien()), []);
});

test('FR-62 ⋯ của hàng Host dùng cùng các mục với menu Session; lamPhienHost mở đúng hộp thoại FR-64', async () => {
  const s = await trang();
  const k = thuong(s.ctx.mucPhienHost());
  assert.equal(k.h, 'a');
  assert.match(k.du, /^Connected · /);
  assert.deepStrictEqual(k.muc.map((x) => x.id), ['them', 'lenh', 'ngat', 'het']);
  s.ctx.lamPhienHost('ngat');
  assert.equal(s.doc.querySelector('#hop').hidden, false);
  assert.equal(s.doc.querySelector('#hop-tua').textContent, 'Disconnect a?');
});

test('FR-62 cột bên đang hiện thì Session ▾ ẩn trong cụm; ẩn Explorer (⌘B) thì hiện lại; mở ngoài Jig thì luôn có', async () => {
  const s = await trang(undefined, trongShell());
  const n = () => s.doc.querySelector('#t-menu').hidden;
  s.h.ve(); assert.equal(n(), true);
  s.x('LENH_KHUNG').ben({ an: true }); assert.equal(n(), false, 'ẩn Explorer vẫn có lối chuột tới Session');
  s.x('LENH_KHUNG').ben({ an: false }); assert.equal(n(), true);
  const r = await trang(); r.h.ve();
  assert.equal(r.doc.querySelector('#t-menu').hidden, false);
});

// ── Shell ──
const DOAN = SHELL.slice(SHELL.indexOf('  // ── Hàng Host ở cột bên'), SHELL.indexOf('  // ── Thư mục của phiên đang chọn:'));
const HP = SHELL.match(/<div class="hp" id="hp">.*<\/div>/)[0];
const PH = [{ h: 'srv', kieu: 'ok', n: 2, du: 'Connected · Keeps running on Host · 3 h 57 m left · 2 terminals', ngan: 'Connected · 3 h 57 m left' }, { h: 'srv2', kieu: 'vua', n: 1, du: 'Reconnecting (2 of 8) · 3 h 1 m left · 1 terminal', ngan: 'Reconnecting (2 of 8) · 3 h 1 m left' }];
function shell(S0 = {}) {
  const d = taoDom({ tuTao: false }), goi = [];
  d.body.innerHTML = HP + '<span id="n-ssh"></span><div id="ssh-nav"></div>';
  const S = { mo: { srv: 237, srv2: 100 }, may: [{ ten: 'srv', dia_chi: 'an@10.0.0.1' }, { ten: 'srv2', dia_chi: 'an@10.0.0.2' }], phien: PH, sel: 'srv', giu: [], giu_so: {}, ...S0 };
  const khung = { blur() {}, focus: () => goi.push('khung'), contentWindow: { ngatHost: (h) => goi.push('ngat ' + h), mucPhienHost: () => ({ h: 'srv', du: PH[0].du, muc: [{ id: 'them', chu: 'Extend…', ta: 'x' }, { id: 'het', chu: 'End on Host…', ta: 'y', nguy: true }] }), lamPhienHost: (i) => goi.push('lam ' + i) } };
  const tao = (t, x, c) => { const n = d.createElement(t); if (x != null) n.textContent = x; if (c) n.className = c; return n; };
  const f = new Function('document', 'S', 'khung', 'tao', 'nav', 'moHost', 'moBang', 'addEventListener', DOAN + ';return { veSsh, moHp, moHpLam, dongHp };');
  const r = f(d, S, khung, tao, d.querySelector('#ssh-nav'), (h) => goi.push('mo ' + h), (k) => goi.push('bang ' + k), () => {});
  const $ = (q) => d.querySelector(q), phim = (m, key) => { const e = { key, preventDefault() { e.chan = 1; }, stopPropagation() {} }; $(m).onkeydown(e); return e; };
  r.veSsh();
  return { ...r, d, $, goi, phim, ten: () => d.activeElement && (d.activeElement.dataset.h || d.activeElement.dataset.ngat && 'x ' + d.activeElement.dataset.ngat || d.activeElement.id) };
}

test('FR-62 hàng Host nằm trên Explorer trong cùng cột bên: chấm, tên, số terminal, ▾, ⋯', () => {
  const a = SHELL.indexOf('id="ssh-nav"'), b = SHELL.indexOf('id="hp-nut"'), c = SHELL.indexOf('<h2 class="st-tua">Explorer</h2>');
  assert.ok(a < b && b < c, 'trong ssh-nav, trước Explorer');
  const s = shell();
  assert.equal(s.$('#hp-ten').textContent, 'srv');
  assert.equal(s.$('#hp-so').textContent, '2');
  assert.equal(s.$('#hp-cham').className, 'cham mo');
  assert.match(s.$('#hp-nut').title, /^srv · an@10\.0\.0\.1 · Connected · Keeps running on Host · 3 h 57 m left · 2 terminals\./);
  assert.match(s.$('#hp-nut').getAttribute('aria-label'), /^srv, Connected/);
  assert.equal(s.$('#n-ssh').textContent, '2');
  assert.match(SHELL, /\.hp-nut\{[^}]*height:var\(--cao-ic\)/, 'một hàng 28 px');
});

test('FR-62 Phiên đang nối: ghi connecting…, chấm trống, ⋯ khoá', () => {
  const s = shell({ phien: [...PH, { h: 'c', cho: true, chu: 'connecting…' }], sel: 'c' });
  assert.equal(s.$('#hp-ten').textContent + '|' + s.$('#hp-so').textContent, 'c|connecting…');
  assert.equal(s.$('#hp-cham').className.trim(), 'cham');
  assert.equal(s.$('#hp-lam-nut').disabled, true);
  s.moHp();
  assert.equal(s.d.querySelectorAll('#hp-menu .hp-x').length, 2, 'Host đang nối không có ✕');
});

test('FR-62 ▾ mở danh sách Phiên: trạng thái từng Phiên, chọn là chuyển trong một lần bấm, Open Host… ⌘O', () => {
  const s = shell();
  s.$('#hp-nut').click();
  assert.equal(s.$('#hp-menu').hidden, false);
  assert.equal(s.$('#hp-nut').getAttribute('aria-expanded'), 'true');
  const m = s.d.querySelectorAll('#hp-menu .hp-may');
  assert.deepStrictEqual(m.map((b) => b.dataset.h + ':' + b.getAttribute('aria-current')), ['srv:true', 'srv2:false']);
  assert.deepStrictEqual(m[1].querySelectorAll('.muc-ta').map((n) => n.textContent), ['an@10.0.0.2', 'Reconnecting (2 of 8) · 3 h 1 m left']);
  assert.equal(m[1].title, 'srv2 · an@10.0.0.2 · Reconnecting (2 of 8) · 3 h 1 m left · 1 terminal', 'chữ đầy đủ ở chú thích');
  assert.ok(m[1].querySelector('.cham.vua'));
  assert.equal(s.ten(), 'srv', 'focus ở Phiên đang chọn');
  m[1].click();
  assert.deepStrictEqual(s.goi, ['mo srv2']);
  assert.equal(s.$('#hp-menu').hidden, true);
  s.moHp(); s.$('#hp-them').click();
  assert.deepStrictEqual(s.goi.slice(1), ['bang host']);
  assert.match(s.$('#hp-them').textContent, /Open Host….*⌘O/);
});

test('FR-62, AC-180 ✕ và Delete mở hộp Disconnect cho đúng Host đó, không chuyển Host; ✕ ≥ 28 px', () => {
  const s = shell();
  s.moHp();
  const x = s.d.querySelectorAll('#hp-menu .hp-x');
  assert.deepStrictEqual(x.map((n) => n.getAttribute('aria-label')), ['Disconnect srv', 'Disconnect srv2']);
  x[1].click();
  assert.deepStrictEqual(s.goi, ['khung', 'ngat srv2']);
  s.moHp(); s.d.querySelectorAll('#hp-menu .hp-may')[0].onkeydown({ key: 'Delete', preventDefault() {} });
  assert.deepStrictEqual(s.goi.slice(2), ['khung', 'ngat srv']);
  assert.match(SHELL, /\.hp-menu \.hp-x\{[^}]*width:28px;min-height:28px/);
});

test('FR-62 bàn phím trong menu: ↑ ↓ Home End, → sang ✕ và ← về tên, Esc đóng trả focus về hàng Host', () => {
  const s = shell();
  s.phim('#hp-nut', 'ArrowDown');
  assert.equal(s.ten(), 'srv');
  s.phim('#hp-menu', 'ArrowDown'); assert.equal(s.ten(), 'srv2');
  s.phim('#hp-menu', 'ArrowRight'); assert.equal(s.ten(), 'x srv2');
  s.phim('#hp-menu', 'ArrowLeft'); assert.equal(s.ten(), 'srv2');
  s.phim('#hp-menu', 'End'); assert.equal(s.ten(), 'hp-them');
  s.phim('#hp-menu', 'ArrowDown'); assert.equal(s.ten(), 'srv', 'vòng về đầu');
  s.phim('#hp-menu', 'Escape');
  assert.equal(s.$('#hp-menu').hidden, true); assert.equal(s.ten(), 'hp-nut');
});

test('FR-62 Host đã ngắt còn terminal chạy trên Host có trong danh sách, bấm là mở lại, không có ✕', () => {
  const s = shell({ giu: ['gx', 'srv'], giu_so: { gx: 3 } });
  s.moHp();
  const b = s.d.querySelectorAll('#hp-menu .hp-may').find((n) => n.dataset.h === 'gx');
  assert.equal(b.querySelector('.muc-ta').textContent, 'Disconnected · 3 terminals still running on Host');
  assert.equal(s.d.querySelectorAll('#hp-menu .hp-may').length, 3, 'srv đang mở không lặp lại');
  b.click(); assert.deepStrictEqual(s.goi, ['mo gx']);
});

test('FR-62 ⋯ mở việc của Phiên, mục nguy hiểm có màu riêng; chọn là giao cho trang /ssh; một menu mở một lúc; hết Phiên thì đóng', () => {
  const s = shell();
  s.moHp(); s.$('#hp-lam-nut').click();
  assert.equal(s.$('#hp-menu').hidden, true); assert.equal(s.$('#hp-lam').hidden, false);
  const b = s.d.querySelectorAll('#hp-lam button');
  assert.deepStrictEqual(b.map((x) => x.dataset.lam), ['them', 'het']);
  assert.ok(b[1].classList.contains('muc-nguy'));
  b[0].click();
  assert.deepStrictEqual(s.goi, ['khung', 'lam them']);
  s.moHpLam(); s.dongHp(false); assert.equal(s.$('#hp-lam').hidden, true);
});

// ── Rail theo prototype persona 20/11 ──
// FR-168 (Midnight) thay nhãn: GitLab, Argo CD như NAV của prototype app.js
test('FR-104, FR-168 rail theo prototype: Waiting, Jenkins, GitLab, Argo CD, Secrets, SSH, API, Find, Setup có biểu tượng và chữ; Explorer có Find, Hide bằng biểu tượng', () => {
  const rail = SHELL.slice(SHELL.indexOf('<aside>'), SHELL.indexOf('id="ssh-nav"'));
  assert.deepStrictEqual([...rail.matchAll(/<span class="chu">([^<]+)</g)].map((m) => m[1]), ['Waiting', 'Jenkins', 'GitLab', 'Argo CD', 'Secrets', 'SSH', 'API', 'Find', 'Setup']);
  assert.deepStrictEqual([...rail.matchAll(/data-(ico|brand)="([a-z]+)"/g)].map((m) => m[2]), ['hourglass', 'jenkins', 'gitlab', 'argo', 'amazonaws', 'terminal', 'postman', 'search', 'gear'], 'icon như NAV của prototype');
  assert.ok(!/aside \.chu[^{]*\{display:none/.test(SHELL), 'chữ hiện dưới biểu tượng');
  const t = doc('ui/token.css');
  for (const i of ['--ic-tim:', '--ic-ben-an:', '--ic-ben-hien:', '--ic-tep:']) assert.equal(t.split(i).length, 2, i);
  assert.ok(!t.includes('--ic-may'), 'bỏ biểu tượng không còn dùng');
  assert.match(SHELL, /j-ic--ben-an st-an-ben" id="st-an-ben"/);
  assert.match(doc('ui/chung.js'), /window\.moMan=moMan/, 'shell gọi moMan qua contentWindow: const của script không nằm trên window');
});

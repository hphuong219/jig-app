// FR-125: Setup › Appearance. Mã thật của chung.js, man/setup/trang/setup.html, shell.html, pty.js, theo-term.js trên DOM giả.
const test = require('./go_122.cjs')(require('node:test'), [
  "FR-125 Setup: mỗi lựa chọn áp ngay, nút đang chọn được đánh dấu, có câu xác nhận; Reset về mặc định",
  "FR-125 Setup: đổi thứ tự bằng nút (giữ focus), bằng kéo; đầu và cuối thì nút tương ứng khoá",
  "FR-125 Setup: Công cụ vai đang ẩn vẫn xếp được, có ghi; mở ngoài app thì Theme và Size khoá kèm lý do",
  "FR-125 Bảng lệnh có Appearance; lúc Setup theo bước thì Appearance ẩn",
], "trang Setup 1.22 (Setup theo bước đã gỡ, FR-173); Appearance nay ở man/setup/tests/setup_midnight.test.cjs (AC-305, AC-306)");
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom } = require('./dom_gia.cjs');
const { napSsh, napTrang, ngat } = require('./nap_ssh.cjs');
const doc_ = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const thuong = (x) => JSON.parse(JSON.stringify(x));
// Khối GD của chung.js: từ khai báo GD_KHOA tới chú thích ngay sau gdFont. Mốc mất thì báo rõ, không để vm ném ReferenceError.
const CHUNG = doc_('ui/chung.js');
const moc = (chu, tu = 0) => { const i = CHUNG.indexOf(chu, tu); assert.ok(i >= 0, `không tìm thấy mốc ${JSON.stringify(chu)} trong ui/chung.js — sửa mốc ở tests/giao_dien.test.cjs`); return i; };
const GD_DAU = moc('const GD_KHOA='), GD = CHUNG.slice(GD_DAU, moc('// FR-55, PRD §6', GD_DAU));
const CD = doc_('man/setup/trang/setup.html'), SHELL = doc_('shell.html'), SWIFT = doc_('app/main.swift');

// Trang giả: localStorage, sự kiện storage và jig-gd, app nhận giaoDien
function nen(kho = {}, coApp = true, them = {}) {
  const gui = [], nghe = [], doc = taoDom({ tuTao: false });
  const ctx = { document: doc, JSON, Object, Array, Number, String, console, Event: class { constructor(t) { this.type = t; } }, $: (q) => doc.querySelector(q), el: (t, c, l) => { const n = doc.createElement(t); if (c != null) n.textContent = c; if (l) n.className = l; return n; },
    localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { if (kho.__cam) throw new Error('cấm'); kho[k] = v; } },
    addEventListener: (t, f) => nghe.push([t, f]), dispatchEvent: (e) => nghe.filter(([t]) => t === e.type).forEach(([, f]) => f(e)), ...them };
  ctx.window = ctx; ctx.top = ctx;
  if (coApp) ctx.webkit = { messageHandlers: { giaoDien: { postMessage: (m) => gui.push(thuong(m)) } } };
  vm.createContext(ctx); vm.runInContext(GD, ctx);
  const x = (s) => vm.runInContext(s, ctx);
  return { ctx, doc, gui, kho, x, $: (q) => doc.querySelector(q), $$: (q) => doc.querySelectorAll(q), ban: (e) => nghe.filter(([t]) => t === e.type).forEach(([, f]) => f(e)) };
}
function setup(kho, coApp, them) {
  const s = nen(kho, coApp, { noi: (id, l, c) => { s0.noi.push([l, c]); s0.s.$(id).textContent = c || ''; }, ...them }), s0 = { noi: [], s };
  const html = CD.slice(CD.indexOf('<section class="j-the" id="c-gd">')); s.doc.body.innerHTML = html.slice(0, html.indexOf('</section>') + 10);
  const ma = CD.slice(CD.indexOf("if(typeof gdDoc==='function'){"), CD.indexOf('// ⌘, (FB:124)'));
  vm.runInContext(ma, s.ctx); s.noi = s0.noi;
  s.nhan = (id) => s.$$(id + ' button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);
  s.thuTu = () => s.$$('#gd-tt li').map((l) => l.dataset.m);
  return s;
}

test('F-V3 (theme Frost): gdSua giữ ten_theme hợp lệ (danh sách window.JIG_THEME.ds), snow, motion; gdLuu đổi khoá khác không xoá chúng', () => {
  const s = nen({}, true, { JIG_THEME: { ds: ['midnight', 'frost'] } });
  s.kho['jig-giao-dien'] = '{"ten_theme":"frost","snow":false,"motion":"calm"}';
  assert.deepStrictEqual([s.x('gdDoc().ten_theme'), s.x('gdDoc().snow'), s.x('gdDoc().motion')], ['frost', false, 'calm']);
  s.x('gdLuu({co:110})');
  assert.deepStrictEqual((({ ten_theme, snow, motion, co }) => ({ ten_theme, snow, motion, co }))(JSON.parse(s.kho['jig-giao-dien'])), { ten_theme: 'frost', snow: false, motion: 'calm', co: 110 });
  s.kho['jig-giao-dien'] = '{"ten_theme":"daylight","snow":"x","motion":"wild"}';
  assert.deepStrictEqual([s.x('gdDoc().ten_theme'), s.x('gdDoc().snow'), s.x('gdDoc().motion')], ['midnight', true, 'full'], 'id không có tệp, giá trị lạ: về mặc định');
  const t = nen(); t.kho['jig-giao-dien'] = '{"ten_theme":"frost"}';
  assert.equal(t.x('gdDoc().ten_theme'), 'midnight', 'trang không có script đầu head: chỉ biết midnight');
});

test('FR-125 giá trị lạ, hỏng, thiếu thì về mặc định; thứ tự luôn đủ bảy mục, không trùng', () => {
  const s = nen();
  const MAC = { theme: 'auto', co: 100, font: 'Menlo', tco: 13, rail: 'chu', rail_ben: 'trai', ben: 'trai', thu_tu: ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'], ten_theme: 'midnight', snow: true, snow_dong: false, motion: 'full', rain: true, lightning: false, set_min: 25, set_max: 60 };  // AC-653: khoá Storm; AC-670: snow_dong
  for (const v of [undefined, 'null', '{', '[]', '5', '{"theme":"x","co":99,"font":"url(x)","tco":40,"rail":1,"thu_tu":"a"}', '{"tco":13.5}']) { if (v === undefined) delete s.kho['jig-giao-dien']; else s.kho['jig-giao-dien'] = v; assert.deepStrictEqual(thuong(s.x('gdDoc()')), MAC, String(v)); }
  s.kho['jig-giao-dien'] = '{"thu_tu":["ssh","x","ssh","api"]}';
  assert.deepStrictEqual(thuong(s.x('gdDoc().thu_tu')), ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api']);
  assert.deepStrictEqual(thuong(s.x("gdSua({thu_tu:['ssh','secret','jenkins','api','cho']}).thu_tu")), ['ssh', 'secret', 'jenkins', 'git', 'argo', 'api', 'cho'], 'FR-126: thứ tự lưu từ bản năm mục giữ nguyên, Git và Argo vào ngay sau Jenkins');
});

test('FR-125 lưu là ghi đủ, báo app theme và cỡ, và các nơi nghe nhận ngay (cùng trang và qua storage)', () => {
  const s = nen(); s.ctx.da = [];
  s.x('gdNghe(k=>da.push(k.theme+k.tco))');
  s.x("gdLuu({theme:'dark'})"); s.x('gdLuu({tco:16})');
  assert.deepStrictEqual(s.gui, [{ theme: 'dark', co: 100 }, { theme: 'dark', co: 100 }]);
  assert.deepStrictEqual(thuong(s.ctx.da), ['dark13', 'dark16']);
  s.kho['jig-giao-dien'] = '{"theme":"light"}'; s.ban({ type: 'storage', key: 'jig-giao-dien' }); s.ban({ type: 'storage', key: 'khac' });
  assert.deepStrictEqual(thuong(s.ctx.da).slice(2), ['light13']);
  s.kho.__cam = 1; assert.equal(s.x('gdLuu({co:110})'), null, 'không ghi được thì nói, không báo app');
  assert.equal(s.gui.length, 2);
});

test('FR-125 font terminal: luôn có Menlo làm dự phòng, tên có dấu cách nằm trong nháy', () => {
  const s = nen();
  assert.deepStrictEqual(['Menlo', 'System', 'JetBrains Mono'].map((f) => s.x(`gdFont({font:'${f}'})`)), ['Menlo, monospace', 'ui-monospace, Menlo, monospace', '"JetBrains Mono", Menlo, monospace']);
});

test('FR-125 Setup: mỗi lựa chọn áp ngay, nút đang chọn được đánh dấu, có câu xác nhận; Reset về mặc định', () => {
  const s = setup();
  assert.deepStrictEqual([s.nhan('#gd-theme'), s.nhan('#gd-co'), s.nhan('#gd-rail')], [['Same as macOS'], ['Default'], ['Icons and names']]);
  assert.equal(s.$('#gd-lai').disabled, true, 'đang mặc định thì không có gì để đặt lại');
  s.$$('#gd-theme button')[2].click(); s.$$('#gd-co button')[3].click(); s.$$('#gd-rail button')[1].click(); s.$$('#gd-ben button')[1].click(); s.$$('#gd-rail-ben button')[1].click(); assert.equal(s.$('#m-gd').textContent, 'Tool bar position: Right.'); assert.deepStrictEqual([s.x('gdDoc().ben'), s.x('gdDoc().rail_ben')], ['phai', 'phai']); s.$$('#gd-rail button')[0].click(); s.$$('#gd-rail button')[1].click();
  assert.deepStrictEqual([s.nhan('#gd-theme'), s.nhan('#gd-co'), s.nhan('#gd-rail')], [['Dark'], ['Extra large'], ['Icons only']]);
  assert.deepStrictEqual(s.gui.at(-1), { theme: 'dark', co: 125 });
  assert.equal(s.$('#m-gd').textContent, 'Tool bar: Icons only.');
  s.$('#gd-tco').value = '18'; s.$('#gd-tco').onchange({ target: { value: '18' } });
  assert.equal(s.$('#gd-mau').style.fontSize, '18px');
  s.$('#gd-lai').click();
  assert.deepStrictEqual(thuong(s.x('gdDoc()')), thuong(s.x('gdSua(GD_MAC)')));
  assert.deepStrictEqual(s.gui.at(-1), { theme: 'auto', co: 100 });
});

test('FR-125 Setup: đổi thứ tự bằng nút (giữ focus), bằng kéo; đầu và cuối thì nút tương ứng khoá', () => {
  const s = setup();
  const nut = (m, h) => s.$$('#gd-tt li').find((l) => l.dataset.m === m).querySelectorAll('button').find((b) => b.dataset.huong === h);
  assert.ok(nut('cho', 'len').disabled && nut('api', 'xuong').disabled);
  assert.equal(nut('ssh', 'len').getAttribute('aria-label'), 'Move SSH up');
  nut('ssh', 'len').focus(); nut('ssh', 'len').click();
  assert.deepStrictEqual(s.thuTu(), ['cho', 'jenkins', 'git', 'argo', 'ssh', 'secret', 'api']);
  assert.equal(s.doc.activeElement.getAttribute('aria-label'), 'Move SSH up', 'focus ở lại cùng nút');
  assert.equal(s.$('#m-gd').textContent, 'SSH is now number 5.');
  const li = (m) => s.$$('#gd-tt li').find((l) => l.dataset.m === m), e = { preventDefault() {}, dataTransfer: { setData() {} } };
  li('api').ondragstart(e); li('cho').ondragover(e); li('cho').ondrop(e);
  assert.deepStrictEqual(s.thuTu(), ['api', 'cho', 'jenkins', 'git', 'argo', 'ssh', 'secret']);
});

test('FR-125 Setup: Công cụ vai đang ẩn vẫn xếp được, có ghi; mở ngoài app thì Theme và Size khoá kèm lý do', () => {
  const s = setup({}, true, { top: { VAI: { an: ['api'] } } });
  s.ctx.top = { VAI: { an: ['api'] } }; s.x('veGd()');
  assert.match(s.$$('#gd-tt li').find((l) => l.dataset.m === 'api').textContent, /off for your role/);
  const w = setup({}, false);
  assert.ok(w.$$('#gd-theme button').every((b) => b.disabled && b.title === 'Works in the Jig app') && w.$$('#gd-rail button').every((b) => !b.disabled));
  assert.equal(w.$('#m-gd').textContent, 'Theme and size work in the Jig app.');
});

// FR-168 (Midnight): nhãn GitLab, Argo CD; Find là liên kết .rail-item sau vạch ngăn .rail-sep như prototype, không phải .muc
test('FR-125 thanh trái: thứ tự trong DOM theo lựa chọn (cũng là thứ tự Tab), rail luôn chỉ biểu tượng (lớp rail-icon), kể cả khi dữ liệu cũ ghi rail chu; Find, Setup giữ chỗ', () => {
  const kho = { 'jig-giao-dien': '{"rail":"icon","thu_tu":["ssh","api","cho","jenkins","secret"],"theme":"dark","co":110}' }, d = taoDom({ tuTao: false }), gui = [], nghe = [];
  const rail = SHELL.slice(SHELL.indexOf('<aside>'), SHELL.indexOf('<div class="ssh-nav"')); d.body.innerHTML = rail + '</aside>';
  const ma = SHELL.slice(SHELL.indexOf("const RAIL_MA = ["), SHELL.indexOf('const hashMan = '));
  const f = new Function('document', 'localStorage', 'dispatchEvent', 'Event', 'webkit', 'addEventListener', ma + ';return gdRail;');
  const gdRail = f(d, { getItem: (k) => kho[k] ?? null }, () => {}, class {}, { messageHandlers: { giaoDien: { postMessage: (m) => gui.push(m) } } }, (t, g) => nghe.push(g));
  const ten = () => d.querySelectorAll('.rail-item, .rail-sep').map((n) => (n.classList.contains('rail-sep') ? '|' : n.querySelector('.chu').textContent));
  assert.deepStrictEqual(ten(), ['SSH', 'API', 'Waiting', 'Jenkins', 'GitLab', 'Argo CD', 'Secrets', '|', 'Find', 'Setup']);
  assert.ok(d.documentElement.classList.contains('rail-icon'));
  assert.deepStrictEqual(gui, [{ theme: 'dark', co: 110 }], 'lúc mở báo app');
  kho['jig-giao-dien'] = '{"rail":"chu"}'; nghe[0]({ key: 'jig-giao-dien' });
  assert.deepStrictEqual(ten(), ['Waiting', 'Jenkins', 'GitLab', 'Argo CD', 'Secrets', 'SSH', 'API', '|', 'Find', 'Setup']);
  assert.ok(d.documentElement.classList.contains('rail-icon'));
  kho['jig-giao-dien'] = '{"rail_ben":"phai","ben":"phai"}'; gdRail(); assert.ok(['rail-phai', 'ben-phai'].every((c) => d.documentElement.classList.contains(c)), 'vị trí trái, phải là lớp trên html');
  kho['jig-giao-dien'] = '{{'; gdRail(); assert.ok(!d.documentElement.classList.contains('ben-phai')); assert.equal(ten().length, 10, 'dữ liệu hỏng thì về mặc định');
  assert.match(SHELL, /html\.rail-icon \.rail-item>span\.chu\{position:absolute;width:1px/, 'chữ vẫn có cho trình đọc màn hình');
});

test('FR-125 terminal đang mở đổi font và cỡ tại chỗ rồi fit lại, không dựng lại; terminal mới theo lựa chọn', async () => {
  const s = await (async () => { const t = napTrang({ dap: (u) => (u.startsWith('/ssh/trang-thai') ? { may: [], phien: {}, giu: [], toi_da: 6, han_phut: 240 } : {}), setTimeout: () => 0, clearTimeout() {} }); await ngat(5); return t; })();
  s.ctx.localStorage.setItem('jig-giao-dien', '{"font":"Monaco","tco":15}');
  assert.deepStrictEqual(thuong(s.h.chuTerm()), { fontFamily: '"Monaco", Menlo, monospace', fontSize: 15 });
  const u = s.h.urlTerm({ url: 'http://x/' });
  assert.match(u, /&fontSize=15&fontFamily=%22Monaco%22/);
  s.ctx.localStorage.setItem('jig-giao-dien', '{}'); assert.ok(!s.h.urlTerm({ url: 'http://x/' }).includes('fontSize'));
  const p = napSsh(['nen'], { JIG_TERM: 'pty', Terminal: function () {}, TextEncoder, TextDecoder, matchMedia: () => ({ addEventListener() {} }) });
  let fit = 0; p.ctx.gia = { term: { options: { fontFamily: 'Menlo, monospace', fontSize: 13 } }, fit: { fit() { fit++; } } };
  p.x('XT.h=gia'); p.ctx.localStorage.setItem('jig-giao-dien', '{"tco":17}'); p.ban('storage', { key: 'jig-giao-dien' });
  assert.equal(p.ctx.gia.term.options.fontSize, 17); assert.equal(fit, 1);
  p.ctx.localStorage.setItem('jig-giao-dien', '{"tco":17,"rail":"icon"}'); p.ban('storage', { key: 'jig-giao-dien' });
  assert.equal(fit, 1, 'đổi mục khác thì terminal không bị chạm');
});

test('FR-125, D-26 app: luôn tối; chỉ nhận theme và cỡ trong danh sách, kiểm nguồn, nhớ để áp lúc mở, áp cho cả cửa sổ phụ; toạ độ bấm chia theo cỡ', () => {
  const g = SWIFT.slice(SWIFT.indexOf('// MARK: giao-dien'), SWIFT.indexOf('// MARK: het-giao-dien'));
  assert.ok(g.includes('["auto", "light", "dark"].contains(t), CO.contains(c)') && g.includes('static let CO = [90, 100, 110, 125]') && g.includes('kho.set(theme, forKey: "JigTheme")'));
  assert.match(SWIFT, /if m\.name == "giaoDien" \{\s+guard m\.frameInfo\.securityOrigin\.host == GOC\.host/);
  assert.ok(SWIFT.includes('q.sauMo = { [weak self] w in self?.giaoDien.ap(w) }') && SWIFT.includes('sauMo(c.web)') && SWIFT.includes('cfg.userContentController.add(self, name: "giaoDien")'));
  assert.ok(SWIFT.includes('(p.x / z)'));
  // D-26 (Q-M9): Midnight chỉ tối: app luôn darkAqua, không còn nhánh aqua (sáng) hay theo hệ thống (nil)
  assert.ok(g.includes('var beNgoai: NSAppearance? { NSAppearance(named: .darkAqua) }') && !/\.aqua\b/.test(g) && !/theme == "auto" \? nil/.test(g), 'app luôn tối (D-26)');
  assert.deepStrictEqual(thuong(nen().x('GD_CO')), [90, 100, 110, 125], 'trang và app cùng danh sách cỡ');
});

test('FR-125 Bảng lệnh có Appearance; lúc Setup theo bước thì Appearance ẩn', () => {
  assert.match(SHELL, /\['Appearance', '', \(\) => \{ denCongCu\('cai-dat'\);[^\n]*moO\('c-gd'\)/);
  assert.match(CD, /const KHOI=\['c-vai','c-gd'/);
});

// FR-168 (Midnight): khung là lưới .app hai cột như prototype (rail, main); rail phải đổi cột như st-rail-right; Explorer SSH là cột cố định cạnh rail, vùng màn nhường chỗ
test('FR-125 vị trí: bốn cách đặt thanh công cụ và Explorer, kéo rộng Explorer bên phải đi ngược chiều', () => {
  for (const a of ['html.rail-phai .app{grid-template-columns:minmax(0,1fr) var(--rail-w)}', 'html.rail-phai .rail{order:2;', 'html.rail-phai .ssh-nav{left:0}', 'html.ben-phai .ssh-nav{left:auto;right:0}',
    'html.rail-phai.ben-phai .ssh-nav{right:var(--rail-w)}', 'body[data-man=ssh]:has(#ssh-nav.san.mo.co-phien) #view{margin-left:var(--rong-nav)}', '#view{margin-left:0;margin-right:var(--rong-nav)}']) assert.ok(SHELL.includes(a), a);
  assert.ok(SHELL.includes("goc0.classList.contains('ben-phai') ? x0 - v.clientX : v.clientX - x0") && SHELL.includes('html.ben-phai .ssh-keo{right:auto;left:-3px}'));
});

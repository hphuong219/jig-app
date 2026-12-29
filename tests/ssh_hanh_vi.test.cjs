// Test hành vi màn SSH (ADR-5, FR-72): nạp module thật ở man/ssh/trang/js/ vào DOM giả (tests/nap_ssh.cjs), gọi hàm, xem kết quả.
// Thay các kiểm dò chuỗi "…" in C.PAGE_SSH của tests/ssh_luu.py và tests/ssh_giu.py; mỗi test giữ mã đơn vị của kiểm cũ.
// Cái phụ thuộc layout thật (cuộn tới đâu, kích thước) không đo ở đây.
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { napSsh, napTrang, ngat, thuong } = require('./nap_ssh.cjs');
const { taoDom, suKien } = require('./dom_gia.cjs');

// DOMParser giả: phân tích bằng dom_gia, giữ tài liệu vừa dựng để test soi.
function domParser() {
  const ds = [];
  return { ds, DOMParser: class { parseFromString(s) { const d = taoDom({ tuTao: false }); d.body.innerHTML = s.replace(/^﻿?\s*<!doctype[^>]*>/i, ''); ds.push(d); return d; } } };
}
// Xem trước: nen, tep (CAI, datCai), xem. veTrang của soan.js thay bằng đồ giả.
function napXem({ js = false, gui = () => ({}), them = {} } = {}) {
  const p = domParser(); const goi = [];
  const s = napSsh(['nen', 'tep', 'xem'], { veTrang() {}, CM: { md: (t) => t }, DOMParser: p.DOMParser, ...them,
    fetch: async (u, o = {}) => { const b = o.body ? JSON.parse(o.body) : undefined; goi.push([u, b]); return { ok: true, json: async () => JSON.parse(JSON.stringify(gui(u, b) ?? {})) }; } });
  s.x(`CAI.js=${js}`);
  s.goi = goi; s.dom = p.ds;
  return s;
}
function tabTep(s, ten, chu) {
  const x = s.x('el');
  const b = { host: 'h', duong: '/p/' + ten, ten, cat: false, than: x('div'), hop: x('div'), ed: { lay: () => chu, focus() {} } };
  return b;
}
const moXem = async (s, b) => { await s.h.xemMd(b, true); await ngat(); return b.mdf; };

// ── AC-34, AC-35: khung xem trước ──────────────────────────────────────────────────────────────────────────────────────
test('AC-34 xem trước Markdown nằm trong iframe sandbox rỗng, link #x thành about:srcdoc#x, link khác bị gỡ', async () => {
  const s = napXem();
  const f = await moXem(s, tabTep(s, 'a.md', '<p><a href="#muc">m</a> <a href="khac.html">k</a> <a href="https://x.example">x</a></p>'));
  assert.equal(f.tagName, 'IFRAME');
  assert.equal(f.getAttribute('sandbox'), '');
  assert.match(f.srcdoc, /^<!doctype html><meta charset="utf-8"><style>/);
  assert.ok(f.srcdoc.includes('href="about:srcdoc#muc"'));
  assert.equal((f.srcdoc.match(/href=/g) || []).length, 1, 'link sang tệp khác, sang mạng bị gỡ href');
});

test('AC-793 cửa sổ tách, dựng Markdown hỏng: ở lại trình soạn kèm câu báo, không khung, không chữ null; bấm Preview là thử lại', async () => {
  const CM = { md() { throw new Error('thu'); } };
  const s = napXem({ them: { CM } });
  const b = tabTep(s, 'a.md', '# chữ đang sửa');
  let focus = 0; b.ed.focus = () => { focus++; };
  b.than.append(b.hop);
  const bao = () => b.than.children.filter((n) => n.textContent === 'This file is too complex to preview. Showing the code instead.');
  for (const lan of ['lần đầu', 'bấm lại vẫn hỏng']) {
    assert.ok(!(await moXem(s, b)), `${lan}: không có khung`);
    assert.equal(b.than.querySelectorAll('iframe').length, 0, lan);
    assert.equal(b.md, false, `${lan}: nút về lại Preview`);
    assert.equal(b.hop.style.display, 'flex', `${lan}: trình soạn hiện`);
    assert.equal(bao().length, 1, `${lan}: đúng một câu báo`);
    assert.ok(b.than.children.indexOf(bao()[0]) < b.than.children.indexOf(b.hop), 'câu báo đứng trên trình soạn');
    assert.ok(!/null/.test(b.than.textContent), 'không chữ null');
  }
  assert.equal(focus, 0, 'tự về Code thì không giành phím của terminal');
  CM.md = () => '<p>xong</p>';
  const f = await moXem(s, b);
  assert.ok(f && /<p>xong<\/p>/.test(f.srcdoc), 'dựng được thì hiện khung');
  assert.equal(bao().length, 0, 'câu báo mất');
  assert.equal(b.hop.style.display, 'none');
  await s.h.xemMd(b, false);
  assert.equal(b.hop.style.display, 'flex');
  assert.equal(focus, 1, 'người dùng tự về Code thì trình soạn nhận phím');
});

for (const ten of ['a.html', 'b.htm', 'C.HTML']) {
  test(`AC-34 tệp ${ten} có nút Preview khi đang mở trình soạn`, () => {
    const s = napSsh(['nen', 'cay', 'tep', 'xem', 'soan'], { CM: {} });
    const x = s.x('el'); const nut = () => ({ style: {}, setAttribute() {} });
    const b = { ten, ed: { chiDoc: false, soDong: () => 1, doi: () => false }, cong: { style: {} }, chiCm: [], nutLuu: nut(), nutDe: nut(), nutKhac: nut(), nutTao: nut(), nutNgat: nut(), nutMd: nut(), nutJs: nut(), nutDoan: nut(), tt: x('span') };
    s.h.veTrang(b);
    assert.equal(b.nutMd.style.display, '', 'nút Preview hiện');
    assert.equal(b.nutMd.textContent, 'Preview');
    b.ten = 'a.txt'; s.h.veTrang(b);
    assert.equal(b.nutMd.style.display, 'none', 'tệp thường không có Preview');
    b.ten = ten; b.ed = null; s.h.veTrang(b);
    assert.equal(b.nutMd.style.display, 'none', 'chưa có trình soạn (ảnh, lỗi đọc) thì không có Preview');
  });
}

test('AC-35 Run JS tắt mặc định: chưa lưu gì thì CAI.js là false, đã lưu bật thì nhớ', () => {
  assert.equal(napSsh(['nen', 'tep'], { CM: {} }).x('CAI.js'), false);
  const s = napSsh(['nen'], { CM: {} });
  s.ctx.localStorage.setItem('ssh-doc', JSON.stringify({ js: true }));
  vm.runInContext(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'man', 'ssh', 'trang', 'js', 'tep.js'), 'utf8'), s.ctx);
  assert.equal(s.x('CAI.js'), true);
  assert.equal(s.x('CAI.co'), 13, 'giữ mặc định cho khoá chưa lưu');
});

test('AC-35 HTML khi JS tắt: sandbox rỗng; JS bật: chỉ allow-scripts', async () => {
  for (const [js, mong] of [[false, ''], [true, 'allow-scripts']]) {
    const s = napXem({ js });
    const f = await moXem(s, tabTep(s, 'a.html', '<!doctype html><p>x</p>'));
    assert.equal(f.getAttribute('sandbox'), mong, `JS ${js ? 'bật' : 'tắt'}`);
  }
});

test('AC-35 sandbox không mở quyền nào khác ở mọi nhánh xem trước', async () => {
  const thay = new Set();
  for (const [ten, js] of [['a.md', false], ['a.md', true], ['a.html', false], ['a.html', true], ['a.htm', true]]) {
    const s = napXem({ js });
    const f = await moXem(s, tabTep(s, ten, '<p>x</p><script>1</script>'));
    thay.add(f.getAttribute('sandbox'));
  }
  assert.deepStrictEqual([...thay].sort(), ['', 'allow-scripts']);
  for (const v of thay) assert.ok(!/allow-(same-origin|top-navigation|popups|forms|modals|downloads)/.test(v));
});

test('AC-35 CSP riêng của xem trước ngay sau doctype: không connect, không frame, chỉ script nội tuyến', async () => {
  const s = napXem();
  const f = await moXem(s, tabTep(s, 'a.html', '<!doctype html><html><body><p>x</p></body></html>'));
  const m = /^<!doctype html><meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(f.srcdoc);
  assert.ok(m, 'CSP đứng ngay sau doctype');
  assert.equal(m[1], "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:");
  assert.equal(s.h.moHtml('<p>a</p>').indexOf('<meta http-equiv="Content-Security-Policy"'), 0, 'không doctype thì CSP đứng đầu');
});

test('AC-34 JS tắt: link trong HTML được sửa ngay trong tài liệu xem trước', async () => {
  const s = napXem({ js: false });
  const f = await moXem(s, tabTep(s, 'a.html', '<p><a href="#tren">t</a><a href="b.html">b</a><area href="#c"></p>'));
  const d = s.dom[0];
  assert.deepStrictEqual(d.querySelectorAll('a,area').map((e) => e.getAttribute('href')), ['about:srcdoc#tren', null, 'about:srcdoc#c']);
  assert.ok(f.srcdoc.includes('about:srcdoc#tren'));
});

test('AC-35 JS bật: không sửa HTML mà nạp bộ bắt cú bấm, kể cả link do script tạo', async () => {
  const s = napXem({ js: true });
  const f = await moXem(s, tabTep(s, 'a.html', '<p><a href="b.html">b</a></p>'));
  assert.equal(s.dom[0].querySelector('a').getAttribute('href'), 'b.html', 'JS bật thì để KHO_XEM xử lý');
  const sc = /<script>([\s\S]*?)<\/script>/.exec(f.srcdoc);
  assert.ok(sc, 'srcdoc có script của Jig');
  // chạy script đó như trong khung: link do script tạo lúc sau vẫn bị bắt
  const nghe = {}; const loc = { hash: '' }; const loi = () => { throw new Error('SecurityError'); };
  const w = { history: { pushState: loi, replaceState: loi }, location: loc, addEventListener: (t, fn) => { nghe[t] = fn; } };
  Object.defineProperty(w, 'localStorage', { get: loi, configurable: true });
  Object.defineProperty(w, 'sessionStorage', { get: loi, configurable: true });
  w.window = w;
  vm.runInNewContext(sc[1].replace('<\\/script>', ''), w);
  const bam = (href) => { const a = { getAttribute: () => href }; const e = { target: { closest: (q) => (q === 'a[href],area[href]' ? a : null) }, defaultPrevented: false, preventDefault() { e.defaultPrevented = true; } }; nghe.click(e); return e; };
  let e = bam('#muc');
  assert.ok(e.defaultPrevented); assert.equal(loc.hash, '#muc');
  loc.hash = ''; e = bam('trang-khac.html');
  assert.ok(e.defaultPrevented, 'link sang trang khác bị chặn'); assert.equal(loc.hash, '');
  w.localStorage.setItem('k', 1);
  assert.equal(w.localStorage.getItem('k'), '1', 'kho tạm thay localStorage bị cấm');
  assert.doesNotThrow(() => w.history.pushState({}, '', '#x'));
});

test('AC-36 JS bật: ảnh trỏ trong chuỗi của script được nhúng bằng tệp trên Host', async () => {
  const s = napXem({ js: true, gui: (u, b) => (u === '/ssh/xem-phu' && b.ds.includes('anh/a.png') ? { tep: { 'anh/a.png': 'data:image/png;base64,QQ==' } } : { tep: {} }) });
  await moXem(s, tabTep(s, 'a.html', '<script>i.src="anh/a.png";j.src="khong-co.png"</script>'));
  const sc = s.dom[0].querySelector('script');
  assert.equal(sc.textContent, 'i.src="data:image/png;base64,QQ==";j.src="khong-co.png"');
  assert.ok(s.goi.some(([u, b]) => u === '/ssh/xem-phu' && b.ds.includes('anh/a.png')));
});
test('AC-36 JS tắt: không hỏi cầu ảnh trong script', async () => {
  const s = napXem({ js: false });
  await moXem(s, tabTep(s, 'a.html', '<script>i.src="anh/a.png"</script>'));
  assert.equal(s.goi.filter(([u]) => u === '/ssh/xem-phu').length, 0);
  assert.equal(s.dom[0].querySelector('script').textContent, 'i.src="anh/a.png"');
});

test('AC-35 JS tắt mà trang có script: nhắc ngay trên trang, nút Run JS bật lại', async () => {
  const s = napXem({ js: false });
  const b = tabTep(s, 'a.html', '<p>x</p><script>1</script>');
  await moXem(s, b);
  const nhac = b.than.querySelector('.xem-nhac');
  assert.ok(nhac, 'có dải nhắc trong thân tab');
  assert.ok(nhac.classList.contains('cong'));
  assert.match(nhac.textContent, /This page has scripts, and they are off\./);
  const n = nhac.querySelector('button');
  assert.equal(n.textContent, 'Run JS');
  n.click();
  assert.equal(s.x('CAI.js'), true);
  const s2 = napXem({ js: false }); const b2 = tabTep(s2, 'a.html', '<p>không script</p>');
  await moXem(s2, b2);
  assert.equal(b2.than.querySelector('.xem-nhac'), null, 'không có script thì không nhắc');
});

// ── AC-53: xem trước giành phím ────────────────────────────────────────────────────────────────────────────────────────
function napGianh() {
  const gui = [];
  const s = napXem({ js: true, them: { parent: { postMessage: (m, o) => gui.push([m, o]) }, frameElement: { getBoundingClientRect: () => ({ left: 0, top: 0 }) } } });
  return { s, gui };
}
test('AC-53 xem trước giành phím khi không có cú bấm thật vào nó: tắt Run JS rồi trả phím', () => {
  const { s, gui } = napGianh();
  s.h.jigGianh(Date.now() + 1000);
  assert.equal(s.x('CAI.js'), false);
  assert.deepStrictEqual(thuong(gui), [[{ jig: 'tra-phim' }, 'http://127.0.0.1:8301']]);
  assert.match(s.doc.querySelector('#bao').textContent, /Scripts are off/);
});
test('AC-53 cú bấm thật vào xem trước thì không tính là giành', () => {
  const { s, gui } = napGianh();
  const f = s.x("el('iframe',null,'md')"); s.doc.diemBam = f;
  s.h.jigBam(10, 10);
  s.h.jigGianh(Date.now());
  assert.equal(s.x('CAI.js'), true); assert.equal(gui.length, 0);
});
test('AC-53 bấm vào terminal rồi xem trước giành thì vẫn là giành', () => {
  const { s, gui } = napGianh();
  s.doc.diemBam = s.x("el('iframe',null,'term')");
  s.h.jigBam(10, 10);
  s.h.jigGianh(Date.now());
  assert.equal(s.x('CAI.js'), false); assert.equal(gui.length, 1);
});
// D-ac53-tab-an: trang ở Tab tệp ẩn lấy focus của trình soạn. Dựng Tab tệp HTML thật (b.mdf có trong moiTab) để doiJs gỡ khung như trên app.
async function gianhAn({ hien = false } = {}) {
  const { s, gui } = napGianh();
  const b = tabTep(s, 'cuop.html', '<script>x</script>');
  b.ed.view = { requestMeasure() {} };
  const trang = s.x("el('div',null,'trang')"); if (hien) trang.classList.add('hien');
  trang.append(b.than); s.doc.body.append(trang);
  s.x('FT').h = { tabs: [b], hien: '', mo: {}, o: 'term', truoc: 'term', congTren: false };
  const f = await moXem(s, b);
  const soan = s.x("el('div',null,'cm-content')"); s.doc.body.append(soan);
  const lan = []; soan.focus = () => { lan.push({ khungCon: f.isConnected, js: s.x('CAI.js') }); s.doc.activeElement = soan; };
  // Như WebKit: focusout ở phần tử đang giữ, rồi blur của trang khi focus đã sang khung xem trước.
  s.ban('focusout', { target: soan }); s.doc.activeElement = f; s.ban('blur', { target: s.x('window') });
  return { s, gui, b, f, soan, lan };
}
test('AC-53 xem trước ở Tab tệp ẩn giành focus của trình soạn: tin app tới thì trả focus trước rồi mới gỡ khung', async () => {
  const { s, f, lan } = await gianhAn();
  s.h.jigGianh(Date.now() + 1000);
  assert.equal(s.x('CAI.js'), false);
  assert.deepStrictEqual(thuong(lan), [{ khungCon: true, js: true }], 'focus về trình soạn lúc khung giành còn đó, trước khi tắt Run JS');
  assert.equal(f.isConnected, false, 'khung giành bị dựng lại');
});
test('AC-53 xem trước ở Tab tệp ẩn giành ngay sau cú bấm vào nó vẫn là giành: tab ẩn không bấm được', async () => {
  const { s, lan } = await gianhAn();
  s.doc.diemBam = s.x("el('iframe',null,'md')"); s.h.jigBam(10, 10);
  s.h.jigGianh(Date.now());
  assert.equal(s.x('CAI.js'), false); assert.equal(lan.length, 1);
});
test('AC-53 phím tới trang lúc xem trước ẩn còn giữ focus thì trả phím ngay, không chờ tin của app', async () => {
  const { s, gui, lan } = await gianhAn();
  s.ban('keydown', { key: 'a' });
  assert.equal(s.x('CAI.js'), false); assert.equal(lan.length, 1);
  assert.equal(gui.length, 0, 'đã trả ngay, không cần vòng tra-phim');
  s.h.jigGianh(Date.now() + 1000);
  assert.equal(lan.length, 1, 'tin app tới sau không làm lại');
});
test('AC-53 xem trước đang hiện nhận focus thì không phải giành ở tab ẩn: phím, cú bấm như cũ', async () => {
  const { s, lan } = await gianhAn({ hien: true });
  s.ban('keydown', { key: 'a' });
  s.doc.diemBam = s.x("el('iframe',null,'md')"); s.h.jigBam(10, 10); s.h.jigGianh(Date.now());
  assert.equal(s.x('CAI.js'), true); assert.equal(lan.length, 0);
});
test('AC-53 trang lấy lại focus rồi thì dấu giành của tab ẩn hết hiệu lực', async () => {
  const { s, lan } = await gianhAn();
  s.ban('focus', { target: s.x('window') });
  s.ban('keydown', { key: 'a' });
  assert.equal(s.x('CAI.js'), true); assert.equal(lan.length, 0);
});
test('AC-53 cửa sổ vừa quay lại (kích) thì chưa tính là giành', () => {
  const { s, gui } = napGianh();
  s.h.jigBam();
  s.h.jigGianh(Date.now());
  assert.equal(s.x('CAI.js'), true); assert.equal(gui.length, 0);
});

// ── AC-33: thanh cuộn của xem trước Markdown ───────────────────────────────────────────────────────────────────────────
test('AC-33 xem Markdown: thanh cuộn trong suốt, chỉ hiện màu token --sb khi rê', () => {
  const s = napXem({ them: { getComputedStyle: () => ({ getPropertyValue: (n) => ({ '--sb': 'rgb(1,2,3)', '--sb-dam': 'rgb(4,5,6)' }[n] || '') }) } });
  const css = s.h.moCss();
  const luat = Object.fromEntries([...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => [m[1].trim(), m[2]]));
  assert.match(luat['::-webkit-scrollbar-thumb'], /background-color:transparent/);
  assert.equal(luat[':hover::-webkit-scrollbar-thumb'], 'background-color:rgb(1,2,3)');
  assert.equal(luat['::-webkit-scrollbar-thumb:hover'], 'background-color:rgb(4,5,6)');
  assert.match(luat['::-webkit-scrollbar'], /width:9px/);
});

// ── AC-188: xem Markdown giãn hết bề ngang vùng xem (FR-91, Phương yêu cầu 18/11) ─────────────────────────────────────────
test('AC-188 xem Markdown: body không giới hạn bề ngang, không căn giữa thành một cột', () => {
  const s = napXem({ them: { getComputedStyle: () => ({ getPropertyValue: () => '' }) } });
  const css = s.h.moCss();
  const luat = Object.fromEntries([...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => [m[1].trim(), m[2]]));
  assert.ok(luat.body, 'có luật body');
  assert.doesNotMatch(luat.body, /max-width/);
  assert.doesNotMatch(luat.body, /margin:0 auto/);
  assert.match(luat.body, /padding:24px 32px/);
});

// ── Trang đầy đủ: AC-11, AC-31, AC-93, AC-94, AC-95, AC-96, AC-113, AC-114 ─────────────────────────────────────────────
const TT = (phien = { a: { tabs: [{ id: 1, ten: 'zsh', dang: true }], con_phut: 200, han_phut: 240, cong: 0, url: 'http://127.0.0.1:7681/x' } }, them = {}) => ({ may: [{ ten: 'a', dia_chi: '10.0.0.1' }, { ten: 'b' }], phien, giu: [], toi_da: 6, han_phut: 240, giu_host: true, ...them });
function trang({ tt = TT(), dap = {}, gia = {} } = {}) {
  const hen = [];
  const s = napTrang({
    dap: (u, b) => (u.startsWith('/ssh/trang-thai') ? (typeof tt === 'function' ? tt() : tt) : typeof dap === 'function' ? dap(u, b) : dap[u.split('?')[0]] ?? {}),
    setTimeout: (f, ms) => { hen.push([ms, f]); return hen.length; }, clearTimeout() {},
    ...gia,
  });
  s.hen = hen;
  return s;
}

test('AC-11 nhịp hỏi trạng thái 2 s khi có Phiên (dưới mốc báo đứt 5 s, dải ≤ 3 s), 30 s khi không có', async () => {
  let s = trang(); await ngat(20);
  const nhip = (s) => s.hen.filter(([, f]) => f === s.h.nap).map(([ms]) => ms);
  assert.ok(nhip(s).length > 0 && nhip(s).every((ms) => ms === 2000), JSON.stringify(nhip(s)));
  s = trang({ tt: TT({}) }); await ngat(20);
  assert.ok(nhip(s).length > 0 && nhip(s).every((ms) => ms === 30000), JSON.stringify(nhip(s)));
});

test('AC-31 tab tệp đang chọn được cuộn vào tầm nhìn khi vẽ hàng tab', async () => {
  const s = trang(); await ngat(20);
  s.x("ft('a').tabs=[{duong:'/x/1',ten:'1'},{duong:'/x/2',ten:'2'}];ft('a').hien='/x/2';kyTab=''");
  s.h.veTabs();
  const ds = s.doc.querySelectorAll('#tabs .tab');
  assert.equal(ds.length, 2);
  assert.deepStrictEqual(ds.map((d) => d.getAttribute('aria-selected')), ['false', 'true']);
  assert.equal(ds[1].cuon, 1); assert.equal(ds[0].cuon, undefined);
  assert.deepStrictEqual(thuong(ds[1].cuonKieu), { block: 'nearest', inline: 'nearest' });
});
test('AC-31 đổi bề ngang dải tab thì cuộn lại tab đang chọn', async () => {
  const s = trang(); await ngat(20);
  s.x("ft('a').tabs=[{duong:'/x/1',ten:'1'}];ft('a').hien='/x/1';kyTab=''"); s.h.veTabs();
  const theo = s.ctx.dangTheo.find((o) => o.n === s.doc.querySelector('#tabs'));
  assert.ok(theo, 'có ResizeObserver theo #tabs');
  const d = s.doc.querySelector('#tabs .tab[aria-selected="true"]'); const truoc = d.cuon;
  theo.f();
  assert.equal(d.cuon, truoc + 1);
});

test('AC-93 mở trang thì hỏi Reopen your last workspace?, không tự khôi phục; bấm Reopen mới gửi /ssh/khoi-phuc', async () => {
  const s = trang({ tt: TT({}), dap: { '/ssh/khong-gian': { host: [{ host: 'a', so_tab: 2, so_tep: 1, so_cong: 0 }] }, '/ssh/khoi-phuc': { mo: {} } } });
  await ngat(20);
  const kg = s.doc.querySelector('#kg');
  assert.equal(kg.hidden, false);
  assert.equal(kg.querySelector('h3').textContent, 'Reopen your last workspace?');
  assert.match(kg.textContent, /2 terminals, 1 file/);
  assert.equal(s.goi.filter(([u]) => u === '/ssh/khoi-phuc' || u === '/ssh/mo').length, 0, 'chưa bấm thì không nối gì');
  kg.querySelector('#kg-mo').click(); await ngat(20);
  assert.deepStrictEqual(thuong(s.goi.filter(([u]) => u === '/ssh/khoi-phuc').map(([, b]) => b)), [{ hosts: ['a'] }]);
});
test('AC-93 đang có Phiên thì không hỏi mở lại', async () => {
  const s = trang({ dap: { '/ssh/khong-gian': { host: [{ host: 'a', so_tab: 1 }] } } });
  await ngat(20);
  assert.equal(s.doc.querySelector('#kg').querySelector('h3'), null);
});

const moPorts = async (s) => { s.h.moCong(); await ngat(20); return s.doc.querySelector('#pt'); };
test('AC-94 bảng Ports: tunnel có ô Open every time this Host connects, bấm thì gửi /ssh/cong/luu', async () => {
  const cong = { cong: [{ id: 7, kieu: 'L', mac: 15432, xa: 5432, dich: 'localhost', luu: false }], luu: [] };
  const s = trang({ dap: (u, b) => (u.startsWith('/ssh/cong?') ? cong : u.startsWith('/ssh/cong/nghe') ? { nghe: [] } : u === '/ssh/cong/luu' ? { cong: [{ ...cong.cong[0], luu: true }], luu: [] } : {}) });
  await ngat(20);
  const pt = await moPorts(s);
  assert.ok(pt, 'có bảng Ports');
  const o = pt.querySelector('.pt-ds button[aria-pressed]');
  assert.ok(o, 'có nút giữ tunnel');
  assert.equal(o.title, 'Open every time this Host connects');
  assert.equal(o.getAttribute('aria-pressed'), 'false');
  o.click(); await ngat(20);
  assert.deepStrictEqual(thuong(s.goi.filter(([u]) => u === '/ssh/cong/luu').map(([, b]) => b)), [{ host: 'a', id: 7, luu: true }]);
  assert.equal(pt.querySelector('.pt-ds button[aria-pressed]').getAttribute('aria-pressed'), 'true');
});

test('AC-96 Ports: mục Listening on the Host hỏi /ssh/cong/nghe của Host đang chọn, Forward một lần bấm', async () => {
  const s = trang({ dap: (u, b) => (u.startsWith('/ssh/cong/nghe') ? { nghe: [{ xa: 3000, mac: 3000, dich: 'localhost', ten: 'node' }] } : u === '/ssh/cong' && b ? { cong: [], luu: [] } : u.startsWith('/ssh/cong?') ? { cong: [], luu: [] } : {}) });
  await ngat(20);
  const pt = await moPorts(s);
  assert.ok(pt.textContent.includes('Listening on the Host'));
  assert.ok(s.goi.some(([u]) => u === '/ssh/cong/nghe?host=a'));
  const b = pt.querySelector('.pt-nghe button');
  assert.equal(b.textContent, 'Forward');
  b.click(); await ngat(20);
  assert.deepStrictEqual(thuong(s.goi.filter(([u, x]) => u === '/ssh/cong' && x).map(([, x]) => x)), [{ host: 'a', kieu: 'L', mac: 3000, xa: 3000, dich: 'localhost' }]);
});
test('AC-96 Ports: cổng Mac bận thì điền cổng gợi ý vào biểu mẫu', async () => {
  const s = trang({ dap: (u, b) => (u.startsWith('/ssh/cong/nghe') ? { nghe: [] } : u === '/ssh/cong' && b ? { loi: 'Port 8080 on this Mac is busy. Try 8081.', goi_y: 8081 } : u.startsWith('/ssh/cong?') ? { cong: [], luu: [] } : {}) });
  await ngat(20);
  const pt = await moPorts(s);
  const f = pt.querySelector('form');
  f.hidden = false; f.mac.value = '8080'; f.xa.value = '80';
  await f.onsubmit(suKien('submit')); await ngat(20);
  assert.equal(f.mac.value, '8081');
  assert.match(pt.querySelector('[data-bao]').textContent, /busy/);
});

test('AC-95 Bảng lệnh: lenh-go gõ lệnh đã lưu theo id dạng chuỗi; bảng Saved commands dặn không Enter, không lưu mật khẩu', async () => {
  const s = trang({ dap: { '/ssh/lenh-luu': { lenh: [{ id: 'k1', ten: 'log', lenh: 'tail -f x' }] } } });
  await ngat(20);
  s.h.LENH_KHUNG['lenh-go'](42); await ngat(20);
  assert.deepStrictEqual(thuong(s.goi.filter(([u]) => u === '/ssh/lenh-luu/go').map(([, b]) => b)), [{ host: 'a', id: '42' }]);
  await s.h.moLenh(); await ngat(20);
  const lc = s.doc.querySelector('#lc');
  assert.match(lc.textContent, /without pressing Enter/);
  assert.match(lc.textContent, /Do not save passwords/);
  const ins = [...lc.querySelectorAll('.pt-ds button')].find((b) => b.textContent === 'Insert');
  ins.click(); await ngat(20);
  assert.deepStrictEqual(thuong(s.goi.filter(([u]) => u === '/ssh/lenh-luu/go').map(([, b]) => b))[1], { host: 'a', id: 'k1' });
});

test('AC-113 Phiên đang tự nối lại: thanh Phiên ghi Reconnecting (n of m), báo thanh bên Host đang nối lại', async () => {
  const gui = [];
  const s = trang({ tt: TT({ a: { tabs: [{ id: 1, ten: 'zsh', dang: true }], con_phut: 200, dut: true, tu_noi: true, lan_noi: 2, toi_da_noi: 8 } }),
    gia: { parent: { postMessage: (m) => gui.push(m) }, location: { origin: 'http://127.0.0.1:8301', href: '', hash: '', ancestorOrigins: ['http://127.0.0.1:8301'] } } });
  await ngat(20);
  assert.equal(s.doc.querySelector('#t-tt-chu').textContent, 'Reconnecting (2 of 8)');
  assert.equal(s.doc.querySelector('#t-tt').dataset.tt, 'lai');
  const tt = gui.filter((m) => m.ssh === 'trang-thai').pop();
  assert.deepStrictEqual(thuong(tt.noi), ['a']);
  assert.equal(thuong(s.h.ttPhien({ ket_noi: 'lai', lan_noi: 0 })).chu, 'Reconnecting (1 of 8)');
});

test('AC-114 menu Session có End on Host… khi Host có tmux; bấm xác nhận thì gửi tren_host:true, lỗi thì báo', async () => {
  const s = trang({ tt: TT({ a: { tabs: [{ id: 1, ten: 'zsh', dang: true }], con_phut: 200, giu_tren_host: true } }), dap: { '/ssh/tat': { loi: 'The Host did not answer.' } } });
  await ngat(20);
  const muc = thuong(s.h.mucPhien(s.x('PHIEN.a')));
  assert.ok(muc.some((m) => m.id === 'het' && m.chu === 'End on Host…' && m.nguy));
  assert.ok(!s.h.mucPhien({ ...s.x('PHIEN.a'), giu_tren_host: false }).some((m) => m.id === 'het'), 'Host không có tmux thì không có');
  s.x('GIU_HOST=false');
  assert.ok(!s.h.mucPhien(s.x('PHIEN.a')).some((m) => m.id === 'het'), 'cầu tắt giữ trên Host thì không có');
  s.x('GIU_HOST=true');
  await s.h.lamHop('het', 'a'); await ngat(10);
  assert.deepStrictEqual(thuong(s.goi.filter(([u]) => u === '/ssh/tat').map(([, b]) => b)), [{ host: 'a', tren_host: true }]);
  const bao = s.doc.querySelector('#bao');
  assert.equal(bao.textContent, 'The Host did not answer.'); assert.equal(bao.hidden, false);
  assert.ok(s.x('PHIEN.a'), 'lỗi thì không bỏ Phiên');
  await s.h.lamHop('ngat', 'a');
  assert.deepStrictEqual(thuong(s.goi.filter(([u]) => u === '/ssh/tat').map(([, b]) => b))[1], { host: 'a' }, 'Disconnect không gửi tren_host');
});

// ── AC-12: khung khác biệt nằm trên trình soạn ────────────────────────────────────────────────────────────────────────
// Phần đặt chỗ là hành vi (khung .khac là con trực tiếp, đứng trước trình soạn); phần xếp dọc là luật CSS của trang.css,
// đọc theo luật (bộ chọn → khai báo) chứ không dò chuỗi. Bố cục thật đo ở e2e trên Mac.
const luatCss = (css) => Object.fromEntries([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim().replace(/\s+/g, ' '), Object.fromEntries(m[2].split(';').filter((x) => x.includes(':')).map((x) => [x.slice(0, x.indexOf(':')).trim(), x.slice(x.indexOf(':') + 1).trim()]))]));
test('AC-12 Compare đặt khung khác biệt làm con đầu của thân tab, trước trình soạn; trang.css xếp thân tab dọc khi có nó', async () => {
  const s = napSsh(['nen', 'cay', 'tep', 'xem', 'soan'], { CM: {}, fetch: async () => ({ json: async () => ({ kieu: 'chu', chu: 'a\nb\n' }) }) });
  const x = s.x('el'); const b = { host: 'h', duong: '/a', than: x('div'), ed: { lay: () => 'a\nc\n' } };
  const hop = x('div', null, 'cm-hop'); b.than.append(hop); b.hop = hop;
  await s.h.xemKhac(b);
  assert.equal(b.than.firstElementChild, b.khac);
  assert.ok(b.khac.classList.contains('khac'));
  assert.equal(b.khac.nextElementSibling, hop);
  const css = luatCss(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.css'), 'utf8'));
  assert.equal(css['.trang-than:has(>.khac)']?.['flex-direction'], 'column');
  assert.equal(css['.trang-than']?.display, 'flex');
});

// ── AC-140 (FR-75, ADR-4): trạng thái đẩy bằng SSE, lùi về hỏi định kỳ; AC-7: sự kiện muộn không giật Host đang chọn ─────────
// EventSource giả: test tự phát sự kiện (ảnh đủ, id là phiên bản) và tự gây lỗi.
function esGia() {
  const ds = [];
  class EventSource { constructor(u) { this.url = u; this.nghe = {}; this.dong = false; ds.push(this); } addEventListener(t, f) { (this.nghe[t] ||= []).push(f); } close() { this.dong = true; }
    phat(k, id = k.phien_ban) { (this.nghe['trang-thai'] || []).forEach((f) => f({ data: JSON.stringify(k), lastEventId: String(id) })); }
    loi() { if (this.onerror) this.onerror({}); } }
  return { ds, EventSource };
}
const PH = (ten = 'zsh', them = {}) => ({ tabs: [{ id: '@1', ten, dang: true }], con_phut: 200, han_phut: 240, cong: 0, url: 'http://127.0.0.1:7681/x', ...them });
const nhipHoi = (s) => s.hen.filter(([, f]) => f === s.h.nap).map(([ms]) => ms);

test('AC-140 mở trang thì nối EventSource /ssh/su-kien; sự kiện vẽ ngay không chờ nhịp hỏi; SSE sống thì hỏi thưa 30 s', async () => {
  const es = esGia();
  const s = trang({ tt: TT({ a: PH() }, { phien_ban: 5 }), gia: { EventSource: es.EventSource } });
  await ngat(20);
  assert.equal(es.ds.length, 1, 'một luồng cho trang');
  assert.equal(es.ds[0].url, '/ssh/su-kien');
  assert.equal(s.doc.querySelector('#t-tt-chu').textContent, 'Connected');
  s.hen.length = 0;
  es.ds[0].phat(TT({ a: PH('zsh', { dut: true, tu_noi: true, lan_noi: 1, toi_da_noi: 8 }) }, { phien_ban: 6 }));
  assert.equal(s.doc.querySelector('#t-tt-chu').textContent, 'Reconnecting (1 of 8)', 'đứt hiện ngay khi sự kiện tới');
  assert.match(s.doc.querySelector('#dai').textContent, /Connection lost/);
  assert.deepStrictEqual(nhipHoi(s), [30000], 'sự kiện đầu đổi nhịp hỏi sang 30 s');
  s.hen.length = 0; await s.h.nap(); await ngat(5);
  assert.deepStrictEqual(nhipHoi(s), [30000]);
});

test('AC-140 SSE lỗi 3 lần liên tiếp thì thôi SSE, hỏi định kỳ 2 s như cũ, không báo gì; lỗi xen sự kiện thì đếm lại', async () => {
  const es = esGia();
  const s = trang({ tt: TT({ a: PH() }, { phien_ban: 5 }), gia: { EventSource: es.EventSource } });
  await ngat(20);
  const noiLai = () => { const h = s.hen.filter(([, f]) => f === s.h.noiSuKien); s.hen.length = 0; h.forEach(([, f]) => f()); return h.map(([ms]) => ms); };
  es.ds[0].phat(TT({ a: PH() }, { phien_ban: 6 }));
  s.hen.length = 0;
  es.ds[0].loi();
  assert.ok(es.ds[0].dong, 'đóng luồng lỗi, tự nối lại có kiểm soát');
  assert.deepStrictEqual(nhipHoi(s), [2000], 'trong lúc SSE chết thì hỏi 2 s');
  assert.deepStrictEqual(noiLai(), [1000]);
  es.ds[1].loi(); assert.deepStrictEqual(noiLai(), [2000]);
  es.ds[2].phat(TT({ a: PH() }, { phien_ban: 7 }));
  assert.equal(s.x('skLoi'), 0, 'sự kiện tới thì đếm lại từ đầu');
  for (let i = 0; i < 3; i++) { es.ds[es.ds.length - 1].loi(); noiLai(); }
  assert.equal(es.ds.length, 5, 'lỗi thứ ba liên tiếp thì không nối nữa');
  s.hen.length = 0; await s.h.nap(); await ngat(5);
  assert.deepStrictEqual(nhipHoi(s), [2000], 'hỏi định kỳ như trước FR-75');
  const bao = s.doc.querySelector('#bao');
  assert.ok(bao.hidden || !bao.textContent, 'không báo lỗi nào');
  assert.equal(s.doc.querySelector('#dai').textContent, '', 'không có dải đứt');
  assert.equal(s.doc.querySelector('#t-tt-chu').textContent, 'Connected', 'trạng thái vẫn đúng');
});

test('AC-140 không có EventSource (hay cầu cũ) thì chỉ hỏi định kỳ; cầu không trả lời thì vẫn giữ nhịp hỏi, không báo', async () => {
  let hong = false;
  const s = trang({ tt: () => { if (hong) throw new Error('cầu đang khởi động lại'); return TT({ a: PH() }); } });
  await ngat(20);
  assert.equal(s.x('SK'), null);
  hong = true; s.hen.length = 0;
  await s.h.nap(); await ngat(5);
  assert.deepStrictEqual(nhipHoi(s), [2000], 'lỗi hỏi không làm chết nhịp');
  assert.equal(s.doc.querySelector('#t-tt-chu').textContent, 'Connected', 'giữ ảnh cũ, không báo sai');
});

test('AC-7 sự kiện cũ tới sau khi người dùng vừa mở Host khác thì Host được chọn không đổi', async () => {
  const es = esGia();
  let tt = TT({ a: PH() }, { phien_ban: 5 }), xongMo;
  const s = trang({ tt: () => tt, dap: (u) => (u === '/ssh/mo' ? new Promise((r) => { xongMo = r; }) : {}), gia: { EventSource: es.EventSource } });
  await ngat(20);
  es.ds[0].phat(tt);
  assert.equal(s.x('chon'), 'a');
  const mo = s.h.mo('b'); await ngat(5);
  es.ds[0].phat(TT({ a: PH('dang-mo-b') }, { phien_ban: 6 }));  // sự kiện trong lúc /ssh/mo đang chạy: b chưa có
  assert.equal(s.x('chon'), 'a', 'chưa mở xong thì chưa chuyển, và sự kiện không làm gì lựa chọn');
  assert.equal(s.x('doi'), 'b', 'vẫn đang chờ b');
  tt = TT({ a: PH(), b: PH() }, { phien_ban: 8 });
  xongMo({ ok: true }); await mo; await ngat(20);
  assert.equal(s.x('chon'), 'b');
  es.ds[0].phat(TT({ a: PH() }, { phien_ban: 7 }));  // tính trước lúc b mở, tới sau
  assert.equal(s.x('chon'), 'b', 'sự kiện cũ hơn ảnh đã vẽ bị bỏ');
  assert.ok(s.x('PHIEN.b'), 'Phiên b không bị xoá bởi ảnh cũ');
  es.ds[0].phat(TT({ a: PH(), b: PH('moi') }, { phien_ban: 9 }));
  assert.equal(s.x('chon'), 'b', 'sự kiện mới có cả hai Host: giữ Host đang chọn');
  assert.equal(s.x('PHIEN.b.tabs[0].ten'), 'moi');
});

test('AC-7 đang có hai Phiên, bấm Host kia rồi sự kiện tới: Host bấm sau cùng vẫn được chọn; ảnh hỏi cũ hơn sự kiện thì bỏ', async () => {
  const es = esGia();
  let tt = TT({ a: PH(), b: PH() }, { phien_ban: 5 });
  const s = trang({ tt: () => tt, gia: { EventSource: es.EventSource } });
  await ngat(20);
  s.h.chuyen('b');
  es.ds[0].phat(TT({ a: PH(), b: PH() }, { phien_ban: 6 }));
  assert.equal(s.x('chon'), 'b');
  es.ds[0].phat(TT({ a: PH() }, { phien_ban: 10 }));  // b đã đóng thật: chọn Host còn lại
  assert.equal(s.x('chon'), 'a');
  tt = TT({ a: PH(), b: PH() }, { phien_ban: 9 });  // lượt hỏi tính trước sự kiện 10, tới sau
  await s.h.nap(); await ngat(5);
  assert.ok(!s.x('PHIEN.b'), 'ảnh hỏi cũ hơn không vẽ lại Phiên đã đóng');
  assert.equal(s.x('PB'), 10);
});

// ── AC-180 (FR-62): Open Sessions của shell có × Disconnect cho từng Phiên; trang SSH mở hộp thoại cho đúng Host của hàng ─────
test('AC-180 ngatHost(h) mở hộp thoại Disconnect cho Host h, không đổi Host đang chọn; Host không có Phiên thì không mở gì', async () => {
  const p = { tabs: [{ id: 1, ten: 'zsh', dang: true }], con_phut: 200, han_phut: 240, cong: 0, url: 'http://127.0.0.1:7681/x' };
  const s = trang({ tt: TT({ a: p, b: { ...p, tabs: [{ id: 2, ten: 'zsh', dang: true }, { id: 3, ten: 'log', dang: true }] } }) });
  await ngat(20);
  s.x("chon='a'");
  assert.equal(typeof s.x('ngatHost'), 'function', 'trang SSH có window.ngatHost cho shell gọi');
  s.x("ngatHost('b')");
  assert.equal(s.doc.querySelector('#hop').hidden, false, 'hộp thoại mở');
  assert.equal(s.doc.querySelector('#hop-tua').textContent, 'Disconnect b?');
  assert.ok(/2 terminals/.test(s.doc.querySelector('#hop-noi').textContent), 'câu hậu quả đếm terminal của b, không của a');
  assert.equal(s.x('HOP.h'), 'b');
  assert.equal(s.x('chon'), 'a', 'không chuyển Host đang chọn');
  s.x('dongHop(false)');
  s.x("ngatHost('khong-co')");
  assert.equal(s.doc.querySelector('#hop').hidden, true, 'Host không có Phiên thì không mở hộp thoại');
});

// ── AC-150: bỏ hàng thanh Phiên, cụm Phiên lên mép phải hàng tab trên cùng ─────────────────────────────────────────────
// Dựng trang.html thật (phần thân) trong DOM giả rồi nạp mọi module: kiểm cây DOM sau từng bước đổi bố cục.
function trangThat(opts = {}) {
  const fs = require('node:fs'), path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.html'), 'utf8');
  const doc = taoDom();
  doc.body.innerHTML = html.slice(html.indexOf('<section class="vung">'), html.indexOf('<script'));
  return trang({ ...opts, gia: { document: doc, ...(opts.gia || {}) } });
}
const conCua = (s, q) => s.doc.querySelector(q).children.filter((c) => c.id).map((c) => c.id);
const moTep = (s, ...ds) => { s.x(`ft('a').tabs=${JSON.stringify(ds.map((d) => ({ duong: d, ten: d.split('/').pop() })))};ft('a').hien=${JSON.stringify(ds[0] || '')};kyTab=''`); s.h.ve(); };

test('AC-150 không còn hàng thanh Phiên #dau và nút Ports #t-cong; dải #dai đứng ngay trên vùng làm việc', async () => {
  const s = trangThat(); await ngat(20);
  assert.equal(s.doc.documentElement.querySelector('#dau'), null);
  assert.equal(s.doc.documentElement.querySelector('#t-cong'), null);
  assert.equal(s.doc.querySelector('#dai').nextElementSibling.id, 'than');
});
test('AC-150 chỉ có terminal: cụm Phiên nằm cuối hàng tab terminal của panel, sau #ttabs', async () => {
  const s = trangThat(); await ngat(20);
  assert.ok(!s.doc.querySelector('#cum').hidden);
  assert.equal(s.doc.querySelector('#cum').parentNode.id, 'pn-dau');
  assert.deepStrictEqual(conCua(s, '#pn-dau'), ['ttabs', 'cum']);
  assert.deepStrictEqual(conCua(s, '#pn'), ['pn-dau', 'pn-than']);
});
test('AC-150 có tệp mở: cụm Phiên lên cuối hàng Tab tệp, hàng tab terminal ở panel chỉ còn tab', async () => {
  const s = trangThat(); await ngat(20);
  moTep(s, '/x/a.txt', '/x/b.txt');
  assert.ok(!s.doc.querySelector('#ed').hidden && !s.doc.querySelector('#pn').hidden);
  assert.deepStrictEqual(conCua(s, '#ed-dau'), ['tabs', 'pn-mo', 'cum']);
  assert.deepStrictEqual(conCua(s, '#pn-dau'), ['ttabs']);
  moTep(s);
  assert.deepStrictEqual(conCua(s, '#pn-dau'), ['ttabs', 'cum'], 'đóng hết tệp: cụm về hàng tab terminal');
});
test('AC-150 bố cục editor: hàng tab terminal nối sau Tab tệp, cụm Phiên vẫn ở cuối; về panel thì #ttabs đứng trước cụm', async () => {
  const s = trangThat(); await ngat(20);
  moTep(s, '/x/a.txt');
  s.h.doiBo('editor'); await ngat(20);
  assert.deepStrictEqual(conCua(s, '#ed-dau'), ['tabs', 'pn-mo', 'ttabs', 'cum']);
  s.h.doiBo('panel'); await ngat(20);
  assert.deepStrictEqual(conCua(s, '#ed-dau'), ['tabs', 'pn-mo', 'cum']);
  assert.deepStrictEqual(conCua(s, '#pn-dau'), ['ttabs']);
  moTep(s);
  assert.deepStrictEqual(conCua(s, '#pn-dau'), ['ttabs', 'cum']);
});
test('AC-150 ẩn panel khi có tệp: cụm Phiên ở hàng Tab tệp, sau nút Show terminals', async () => {
  const s = trangThat(); await ngat(20);
  moTep(s, '/x/a.txt'); s.x('PN_AN=true'); s.h.ve();
  assert.ok(s.doc.querySelector('#pn').hidden && !s.doc.querySelector('#pn-mo').hidden);
  assert.deepStrictEqual(conCua(s, '#ed-dau'), ['tabs', 'pn-mo', 'cum']);
});
test('AC-150 cụm Phiên đổi hàng thì con trỏ vẫn ở nút đang có focus (Session ▾)', async () => {
  const s = trangThat(); await ngat(20);
  s.doc.querySelector('#t-menu').focus();
  moTep(s, '/x/a.txt');
  assert.equal(s.doc.querySelector('#cum').parentNode.id, 'ed-dau');
  assert.equal(s.doc.activeElement.id, 't-menu');
});
test('AC-150 chưa có Phiên: cụm Phiên ẩn', async () => {
  const s = trangThat({ tt: TT({}) }); await ngat(20);
  assert.ok(s.doc.querySelector('#cum').hidden);
});
// Connected: trên hàng tab không có phần tử trạng thái nào hiện (falsifier của AC-150)
const duoi = (n) => (n.children || []).filter((c) => c.tagName).flatMap((c) => [c, ...duoi(c)]);
const hienTrongCum = (s) => duoi(s.doc.querySelector('#cum')).filter((n) => { for (let p = n; p && p.id !== 'cum'; p = p.parentNode) if (p.hidden || p.classList.contains('an-chu') || /display:\s*none/.test(p.getAttribute('style') || '')) return false; return true; });
test('AC-150 Connected: cụm chỉ còn Commands và Session ▾, không chấm, không chữ Connected hay Keeps running, không giờ; chữ đầy đủ ở vùng status ẩn', async () => {
  const s = trangThat({ tt: TT({ a: { tabs: [{ id: 1, ten: 'zsh', dang: true }], con_phut: 239, han_phut: 240, giu_tren_host: true, url: 'u' } }) }); await ngat(20);
  const ids = hienTrongCum(s).map((n) => n.id).filter(Boolean);
  assert.deepStrictEqual(thuong(ids), ['t-claude', 't-menu']);
  assert.ok(!/Connected|Keeps running|left/.test(hienTrongCum(s).map((n) => n.children.filter((c) => !c.tagName).map((c) => c.textContent).join('')).join('')));
  assert.equal(s.doc.querySelector('#t-phien').textContent, '●Connected Keeps running on Host 3 h 59 m left');
});
test('AC-150 đứt: một chấm đỏ, bấm là Reconnect; đang nối lại: chấm vàng; chữ đầy đủ ở title, aria-label; dải vẫn báo', async () => {
  const s = trangThat({ tt: TT({ a: { tabs: [{ id: 1, ten: 'zsh', dang: true, dut: true }], con_phut: 239, han_phut: 240, giu_tren_host: true, dut: true, tu_noi: true, ket_noi: 'lai', lan_noi: 2, toi_da_noi: 8, url: 'u' } }) });
  await ngat(20);
  const n = s.doc.querySelector('#t-noi');
  assert.deepStrictEqual(thuong(hienTrongCum(s).map((x) => x.id).filter(Boolean)), ['t-noi', 't-claude', 't-menu']);
  assert.ok(n.classList.contains('cham-noi--vua'));
  assert.equal(n.getAttribute('aria-label'), 'Reconnect. Reconnecting (2 of 8) · Keeps running on Host · 3 h 59 m left');
  assert.match(s.doc.querySelector('#dai').textContent, /Reconnecting \(2 of 8\)/);
  n.click(); await ngat(20);
  assert.ok(s.goi.some(([u]) => u === '/ssh/noi-lai'), 'bấm chấm là Reconnect');
  const s2 = trangThat({ tt: TT({ a: { tabs: [{ id: 1, ten: 'zsh', dang: true, dut: true }], con_phut: 239, han_phut: 240, dut: true, ket_noi: 'dut', url: 'u' } }) }); await ngat(20);
  assert.ok(s2.doc.querySelector('#t-noi').classList.contains('cham-noi--nang') && !s2.doc.querySelector('#t-noi').hidden);
});
test('AC-150 giờ còn lại chỉ hiện dưới 15 phút, kèm Extend', async () => {
  const s = trangThat({ tt: TT({ a: { tabs: [{ id: 1, ten: 'zsh', dang: true }], con_phut: 12, han_phut: 240, giu_tren_host: true, url: 'u' } }) }); await ngat(20);
  assert.deepStrictEqual(thuong(hienTrongCum(s).map((x) => x.id).filter(Boolean)), ['t-han', 't-them', 't-claude', 't-menu']);
  assert.equal(s.doc.querySelector('#t-han').textContent, '12 m left');
});
test('AC-150 mở Ports từ Bảng lệnh (Forward a Port) mở tab Ports ở panel; bố cục editor luôn có tab Ports để bấm', async () => {
  const s = trangThat(); await ngat(20);
  s.h.LENH_KHUNG.cong(); await ngat(20);
  assert.ok(s.doc.querySelector('#cum .ttab-cong').getAttribute('aria-selected') === 'true');
  assert.equal(s.doc.querySelector('#pt').parentNode.id, 'pn-than');
  s.h.hienTerm(); moTep(s, '/x/a.txt'); s.h.doiBo('editor'); await ngat(20);
  const cg = s.doc.querySelector('#ed-dau #cum .ttab-cong');
  assert.ok(cg && cg.getAttribute('aria-selected') === 'false');
  cg.querySelector('.tab-ten').click(); await ngat(20);
  assert.ok(s.doc.querySelector('#pn').hidden && s.doc.querySelector('#pt').parentNode.id === 'ed-than' && !s.doc.querySelector('#pt').hidden);
});

// ── AC-151, AC-152 (FR-65b): bớt hàng cho vùng làm việc ──────────────────────────────────────────────────────────────────
// Mở tệp thật qua moDuong (soan.js) với trình soạn giả: hàng công cụ của tệp phải nằm trên hàng Tab tệp, không còn hàng đường dẫn.
const CM_GIA = { tao: () => ({ soDong: () => 40, chiDoc: false, doi: () => false, focus() {}, huy() {}, lay: () => 'x', ngat() {}, moc: () => 0, datGoc() {} }), md: (t) => t };
const TEP_GIA = { kieu: 'chu', chu: 'x', co: 5734, sua: true, ban: 'b1' };
const trangTep = (opts = {}) => trangThat({ ...opts, dap: { '/ssh/tep': TEP_GIA, ...(opts.dap || {}) }, gia: { CM: CM_GIA, DOMParser: domParser().DOMParser, ...(opts.gia || {}) } });
const hang = (s, q) => s.doc.querySelector(q).children.filter((c) => c.tagName).map((c) => c.id || c.className);
const tepMo = (s, d) => s.x('ft(chon)').tabs.find((b) => b.duong === d);

test('AC-151 mở tệp: không còn hàng đường dẫn trong trang tệp; hàng công cụ (cỡ, số dòng, Preview, …) đứng trên hàng Tab tệp, ngay trước cụm Phiên', async () => {
  const s = trangTep(); await ngat(20);
  await s.h.moDuong('/x/thu/README.md'); await ngat(20);
  const b = tepMo(s, '/x/thu/README.md');
  assert.ok(b && b.bar, 'tab có hàng công cụ');
  assert.equal(b.bar.parentNode.id, 'ed-dau', 'hàng công cụ nằm trên hàng Tab tệp');
  assert.deepStrictEqual(hang(s, '#ed-dau'), ['tabs', 'pn-mo', 'trang-dau', 'cum']);
  assert.equal(b.el.querySelector('.trang-dau'), null, 'trang tệp không còn hàng riêng nào');
  assert.equal(b.el.children.filter((c) => c.tagName)[0].className, 'trang-than', 'thân tệp là con đầu của trang');
  assert.equal(b.bar.querySelector('.tt').textContent, '5.6 KB · 40 lines');
  assert.ok(b.bar.contains(b.nutMd) && b.nutMd.style.display === '', 'Source/Preview trên hàng');
  assert.ok(b.nutMd.textContent === 'Edit' && b.nutMd.getAttribute('data-md') === '1' && b.nutMd.classList.contains('j-ic'), 'Markdown mở ở xem trước: nút Edit (FR-115, trước là Source) có biểu tượng mã');
  assert.ok(b.bar.contains(b.nutThem), 'nút … trên hàng');
  assert.equal(b.bar.querySelector('.dg').parentNode, b.them, 'đường dẫn không đứng trên hàng mà ở menu …');
});

test('AC-151 đường đầy đủ ở tooltip của tab và ở dòng đầu menu …; mở menu thì con trỏ ở mục bấm đầu tiên, phím mũi tên bỏ qua dòng đường dẫn', async () => {
  const s = trangTep(); await ngat(20);
  await s.h.moDuong('/x/thu/a.txt'); await ngat(20);
  const b = tepMo(s, '/x/thu/a.txt');
  assert.equal(s.doc.querySelector('#tabs .tab[aria-selected="true"] .tab-ten').title, '/x/thu/a.txt');
  const dau = b.them.children.filter((c) => c.tagName)[0];
  assert.ok(dau.classList.contains('dg') && dau.textContent === '/x/thu/a.txt' && dau.title === '/x/thu/a.txt');
  b.nutThem.click();
  assert.ok(!b.them.hidden);
  assert.equal(s.doc.activeElement.textContent, 'Find');
  const muc = b.them.children.filter((c) => c.tagName === 'BUTTON' && c.style.display !== 'none');
  b.them.onkeydown({ key: 'ArrowUp', preventDefault() {} });
  assert.equal(s.doc.activeElement, muc.at(-1), 'lùi từ mục đầu thì vòng về mục cuối, không dừng ở dòng đường dẫn');
  s.h.daDoiTen('a', '/x/thu/a.txt', '/x/thu/b.txt');
  assert.equal(dau.textContent, '/x/thu/b.txt', 'đổi tên tệp thì dòng đầu menu theo');
});

test('AC-151 đổi tab tệp: chỉ hàng của tệp đang xem lên hàng Tab tệp; bố cục editor với terminal đứng trước, hay đóng hết tệp, thì không có hàng công cụ', async () => {
  const s = trangTep(); await ngat(20);
  await s.h.moDuong('/x/a.txt'); await ngat(20);
  await s.h.moDuong('/x/b.txt'); await ngat(20);
  const a = tepMo(s, '/x/a.txt'), b = tepMo(s, '/x/b.txt');
  assert.equal(b.bar.parentNode.id, 'ed-dau'); assert.equal(a.bar.parentNode, a.el);
  s.h.hienTab('/x/a.txt'); await ngat(5);
  assert.equal(a.bar.parentNode.id, 'ed-dau'); assert.equal(b.bar.parentNode, b.el);
  assert.equal(s.doc.querySelectorAll('#ed-dau>.trang-dau').length, 1);
  s.h.dongTab(a); await ngat(5);
  assert.ok(a.bar.parentNode !== s.doc.querySelector('#ed-dau') && b.bar.parentNode.id === 'ed-dau', 'đóng tab đang xem: hàng của nó rời hàng Tab tệp, hàng của tab còn lại lên');
  s.x("ft('a').tabs.push({duong:'/x/c',ten:'c',el:el('div',null,'trang'),bar:el('div',null,'trang-dau')})");
  const c = tepMo(s, '/x/c'); s.doc.querySelector('#ed-dau').insertBefore(c.bar, s.doc.querySelector('#cum'));
  s.h.dongTab(c); await ngat(5);
  assert.ok(!s.doc.querySelector('#ed-dau').contains(c.bar), 'đóng tab mà hàng của nó đang trên hàng Tab tệp: hàng đi theo tab');
  await s.h.moDuong('/x/a.txt'); await ngat(20);
  s.h.hienTab('/x/a.txt'); await ngat(5);
  s.h.doiBo('editor'); await ngat(20);
  assert.deepStrictEqual(hang(s, '#ed-dau'), ['tabs', 'pn-mo', 'ttabs', 'cum'], 'terminal đứng trước: hàng tệp không chen vào');
  s.h.hienTab('/x/a.txt'); await ngat(5);
  assert.deepStrictEqual(hang(s, '#ed-dau'), ['tabs', 'pn-mo', 'ttabs', 'trang-dau', 'cum'], 'bố cục editor, tệp đứng trước: hàng công cụ sau tab terminal, trước cụm');
  s.h.doiBo('panel'); await ngat(20);
  s.x("ft('a').tabs=[];ft('a').hien='';kyTab=''"); s.h.ve();
  assert.equal(s.doc.querySelectorAll('#ed-dau>.trang-dau').length, 0);
});

test('AC-151 hàng công cụ đổi chỗ trên hàng Tab tệp thì nút đang có focus vẫn giữ focus (như trình duyệt: phần tử rời DOM thì mất focus)', async () => {
  const s = trangTep(); await ngat(20);
  await s.h.moDuong('/x/a.txt'); await ngat(20);
  const b = tepMo(s, '/x/a.txt');
  const P = Object.getPrototypeOf(b.bar), cu = P.removeChild;
  P.removeChild = function (c) { const d = this.ownerDocument, f = d && d.activeElement; if (f && c.contains && c.contains(f)) d.activeElement = d.body; return cu.call(this, c); };
  try {
    b.nutThem.focus();
    // Sang bố cục editor mà tệp vẫn đứng trước: #ttabs chen vào trước cụm, hàng công cụ phải dời ra sau nó.
    s.x("BO.a='editor';ft('a').truoc='tep'"); s.h.ve(); await ngat(5);
    assert.deepStrictEqual(hang(s, '#ed-dau'), ['tabs', 'pn-mo', 'ttabs', 'trang-dau', 'cum']);
    assert.equal(s.doc.activeElement, b.nutThem);
  } finally { P.removeChild = cu; }
});

test('AC-151 hàng tab tràn: trước hết ẩn cỡ và số dòng (.gon-1), còn tràn mới ẩn chữ Source/Preview (.gon-2); không tràn thì giữ đủ', async () => {
  const s = trangTep(); await ngat(20);
  await s.h.moDuong('/x/a.md'); await ngat(20);
  const o = s.doc.querySelector('#ed-dau'), t = s.doc.querySelector('#tabs');
  let can = 0;  // bề ngang còn thiếu của hàng tab, theo lớp gọn đang đặt
  Object.defineProperty(t, 'clientWidth', { get: () => 500, configurable: true });
  Object.defineProperty(t, 'scrollWidth', { get: () => 500 + Math.max(0, can - (o.classList.contains('gon-1') ? 90 : 0) - (o.classList.contains('gon-2') ? 60 : 0)), configurable: true });
  const lop = () => ['gon-1', 'gon-2'].filter((c) => o.classList.contains(c));
  can = 0; s.h.gonHang(); assert.deepStrictEqual(lop(), []);
  can = 80; s.h.gonHang(); assert.deepStrictEqual(lop(), ['gon-1'], 'thiếu ít: chỉ ẩn cỡ, số dòng');
  can = 120; s.h.gonHang(); assert.deepStrictEqual(lop(), ['gon-1', 'gon-2'], 'còn thiếu: ẩn cả chữ Source/Preview');
  can = 0; s.h.gonHang(); assert.deepStrictEqual(lop(), [], 'hết tràn thì hiện lại');
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.css'), 'utf8');
  assert.ok(css.includes('.ed-dau.gon-1 .trang-dau .tt:not(.hong){display:none}'), 'gon-1 ẩn cỡ, số dòng, không ẩn lời báo lỗi');
  assert.ok(css.includes('.ed-dau.gon-2 .nut-md{width:var(--cao-ic);padding:0;gap:0;font-size:0}'), 'gon-2 còn biểu tượng');
  assert.ok(css.includes('.ed-dau>.trang-dau{flex:0 1000 auto;'), 'hàng công cụ co trước tab');
});

// AC-152: bố cục panel, một terminal, Ports không mở → #pn.noi: không có hàng tab của panel, các nút nổi ở góc trên phải.
const hai = { tabs: [{ id: 1, ten: 'zsh', dang: true }, { id: 2, ten: 'log' }], con_phut: 200, han_phut: 240, cong: 0, url: 'http://127.0.0.1:7681/x' };
test('AC-152 một terminal, Ports không mở: panel không có hàng tab (#pn.noi), tab terminal ẩn; +, Ports và cụm Phiên vẫn có trong cụm nổi', async () => {
  const s = trangThat(); await ngat(20);
  const pn = s.doc.querySelector('#pn');
  assert.ok(pn.classList.contains('noi'));
  assert.ok(s.doc.querySelector('#pn-dau .nut-moi') && s.doc.querySelector('#pn-dau .ttab-cong'), '+ và Ports còn');
  assert.equal(s.doc.querySelector('#cum').parentNode.id, 'pn-dau', 'không có tệp: cụm Phiên ở cụm nổi');
  moTep(s, '/x/a.txt');
  assert.ok(pn.classList.contains('noi'), 'có tệp vẫn ẩn hàng');
  assert.ok(s.doc.querySelector('#pn-dau .nut-len') && s.doc.querySelector('#pn-dau .nut-an'), 'đưa lên, ẩn panel còn');
  assert.ok(!s.doc.querySelector('#chia-ke').hidden, 'đường kẻ vẫn kéo được');
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.css'), 'utf8');
  assert.ok(css.includes('#pn.noi>.pn-dau{position:absolute;top:var(--k-2);right:var(--k-3);'), 'hàng thành cụm nổi góc trên phải');
  assert.ok(css.includes('#pn.noi .ttab:not(.ttab-cong):not(:has(.ttab-sua)),#pn.noi .ttabs>.day{display:none}'), 'tab terminal duy nhất không chiếm chỗ, trừ lúc đang đổi tên (Rename Terminal)');
  assert.ok(css.includes('#pn.noi>.pn-dau:hover,#pn.noi>.pn-dau:focus-within'), 'rê hay focus thì rõ');
});
test('AC-152 thêm terminal thứ hai hay mở Ports: hàng tab hiện lại ngay; về một terminal, đóng Ports: ẩn lại; iframe không đổi chỗ trong DOM', async () => {
  let tt = TT();
  const s = trangThat({ tt: () => tt }); await ngat(20);
  const pn = s.doc.querySelector('#pn'), f = s.doc.querySelector('#khung>iframe'), cha = f.parentNode;
  assert.ok(pn.classList.contains('noi'));
  tt = TT({ a: hai }); await s.h.nap(); await ngat(20);
  assert.ok(!pn.classList.contains('noi'), 'hai terminal: có hàng tab');
  tt = TT(); await s.h.nap(); await ngat(20);
  assert.ok(pn.classList.contains('noi'), 'về một terminal: ẩn lại');
  s.h.LENH_KHUNG.cong(); await ngat(20);
  assert.ok(!pn.classList.contains('noi'), 'mở Ports: có hàng tab');
  s.h.hienTerm(); await ngat(20);
  assert.ok(pn.classList.contains('noi'), 'về terminal: ẩn lại');
  assert.equal(s.doc.querySelector('#khung>iframe'), f); assert.equal(f.parentNode, cha);
});
test('AC-152 bố cục editor hay chưa có Phiên: không có #pn.noi', async () => {
  const s = trangThat(); await ngat(20);
  moTep(s, '/x/a.txt'); s.h.doiBo('editor'); await ngat(20);
  assert.ok(!s.doc.querySelector('#pn').classList.contains('noi'));
  const r = trangThat({ tt: TT({}) }); await ngat(20);
  assert.ok(!r.doc.querySelector('#pn').classList.contains('noi'));
});

// ── AC-182 (FR-86): nút Claude thay nút Commands trên hàng tab ──────────────────────────────────────────────────────────
test('AC-182 hàng tab có nút Claude (✻) ở chỗ Commands cũ; title và aria-label ghi thư mục Explorer đang trỏ, chưa có thì home', async () => {
  let duong = '';
  const s = trangThat({ dap: (u) => (u === '/ssh/thu-muc' ? (duong ? { duong, ds: [] } : { loi: 'chưa' }) : {}) }); await ngat(20);
  const n = s.doc.querySelector('#t-claude');
  assert.ok(n && !s.doc.documentElement.querySelector('#t-lenh'), 'không còn nút Commands');
  assert.equal(n.parentNode.id, 'cum');
  assert.equal(n.textContent, '✻ Claude', 'FR-118: có chữ Claude cạnh ✻');
  assert.equal(n.title, 'New Claude session in your home folder');
  duong = '/home/u/du-an'; await s.h.napTep('/home/u/du-an'); await ngat(10);
  assert.equal(n.title, 'New Claude session in /home/u/du-an');
  assert.equal(n.getAttribute('aria-label'), 'New Claude session in /home/u/du-an');
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.css'), 'utf8');
  const k = css.slice(css.indexOf('/* AC-182'));
  assert.ok(k.includes('.cum .nut-claude{padding:0 8px;') && !/#[0-9a-fA-F]{3,8}\b/.test(k), 'nút có chữ (FR-118), màu chỉ từ token (hai theme)');
});
test('AC-182 bấm nút Claude: mở một tab Claude mới ở thư mục Explorer đang trỏ; chưa có đường thì gửi rỗng (cầu dùng home)', async () => {
  let duong = '/srv/app';
  const s = trangThat({ dap: (u) => (u === '/ssh/thu-muc' ? (duong ? { duong, ds: [] } : { loi: 'chưa' }) : {}) }); await ngat(20);
  await s.h.napTep('/srv/app'); await ngat(10);
  s.doc.querySelector('#t-claude').click(); await ngat(20);
  assert.deepStrictEqual(thuong(s.goi.filter(([u]) => u === '/ssh/tab').map(([, b]) => b)), [{ host: 'a', lam: 'claude', id: '', thu_muc: '/srv/app' }]);
  s.x("delete FT.a.duong");
  s.doc.querySelector('#t-claude').click(); await ngat(20);
  assert.deepStrictEqual(thuong(s.goi.filter(([u]) => u === '/ssh/tab').map(([, b]) => b))[1], { host: 'a', lam: 'claude', id: '', thu_muc: '' });
});
test('AC-182 lệnh lưu sẵn không mất đường vào: Bảng lệnh có Insert Saved Command và Manage Saved Commands, menu Session có Saved Commands…', async () => {
  const fs = require('node:fs'), path = require('node:path');
  const shell = fs.readFileSync(path.join(__dirname, '..', 'shell.html'), 'utf8');
  assert.ok(shell.includes("['Insert Saved Command',") && shell.includes("['Manage Saved Commands',"));
  const s = trangThat(); await ngat(20);
  s.doc.querySelector('#t-menu').click();
  const m = s.doc.querySelectorAll('#m-phien button').find((b) => b.dataset.lam === 'lenh');
  assert.ok(m && m.textContent.startsWith('Saved Commands…'));
  m.click(); await ngat(20);
  assert.ok(s.doc.querySelector('#lc') && !s.doc.querySelector('#lc').hidden, 'bảng Saved commands mở');
  assert.ok(s.goi.some(([u]) => u.startsWith('/ssh/lenh-luu?host=a')));
});

// ── AC-183 (FR-87): nhớ thư mục Explorer theo từng Host ─────────────────────────────────────────────────────────────────
const khoNho = (dau = {}, nem = false) => { const m = new Map(Object.entries(dau)); return { getItem: (k) => { if (nem) throw new Error('chặn'); return m.has(k) ? m.get(k) : null; }, setItem: (k, v) => { if (nem) throw new Error('chặn'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k), m }; };
// Host giả: '' là home, đường trong ds thì đọc được, đường khác thì không còn trên Host
const dapCay = (ds = ['/srv/app', '/srv/khac']) => (u, b) => (u !== '/ssh/thu-muc' ? {} : !b.duong ? { duong: '/home/u', ds: [] } : ds.includes(b.duong) ? { duong: b.duong, ds: [] } : { loi: 'cd: ' + b.duong + ': No such file or directory' });
const hoiCay = (s) => s.goi.filter(([u]) => u === '/ssh/thu-muc').map(([, b]) => b.duong);

test('AC-183 đi tới thư mục nào thì nhớ thư mục đó theo Host (localStorage jig-cay)', async () => {
  const kho = khoNho();
  const s = trangThat({ dap: dapCay(), gia: { localStorage: kho } }); await ngat(20);
  await s.h.napTep('/srv/app'); await ngat(10);
  assert.deepStrictEqual(JSON.parse(kho.m.get('jig-cay')), { a: '/srv/app' });
  await s.h.napTep('/khong/co'); await ngat(10);
  assert.deepStrictEqual(JSON.parse(kho.m.get('jig-cay')), { a: '/srv/app' }, 'đường lỗi không ghi đè');
});
test('AC-183 End session rồi mở lại Host: Explorer vào lại đúng thư mục cũ, không về home', async () => {
  let tt = TT();
  const s = trangThat({ tt: () => tt, dap: dapCay(), gia: { localStorage: khoNho() } }); await ngat(20);
  await s.h.napTep('/srv/app'); await ngat(10);
  tt = TT({}); await s.h.nap(); await ngat(20);
  assert.equal(s.x('FT.a'), undefined, 'Phiên hết: trạng thái cây của Host đã bỏ');
  s.goi.length = 0;
  tt = TT(); await s.h.nap(); await ngat(20); s.h.chuyen('a'); await ngat(20);
  assert.equal(hoiCay(s)[0], '/srv/app', 'lần đọc đầu sau khi mở lại là thư mục đã nhớ');
  assert.equal(s.x("ft('a').duong"), '/srv/app');
});
test('AC-183 thoát mở lại app (trang mới, cùng localStorage) hay cầu khởi động lại: Explorer vào thư mục đã nhớ của từng Host', async () => {
  const kho = khoNho({ 'jig-cay': JSON.stringify({ a: '/srv/khac', b: '/srv/app' }) });
  const s = trangThat({ dap: dapCay(), gia: { localStorage: kho } }); await ngat(20);
  assert.equal(hoiCay(s)[0], '/srv/khac');
  assert.equal(s.x("ft('a').duong"), '/srv/khac');
});
test('AC-183 thư mục đã nhớ không còn hay không đọc được: về home, báo một câu ngắn, không văng; nhớ lại home', async () => {
  const kho = khoNho({ 'jig-cay': JSON.stringify({ a: '/da/xoa' }) });
  const s = trangThat({ dap: dapCay(), gia: { localStorage: kho } }); await ngat(30);
  assert.deepStrictEqual(hoiCay(s).slice(0, 2), ['/da/xoa', '']);
  assert.equal(s.x("ft('a').duong"), '/home/u'); assert.equal(s.x("ft('a').loi"), '');
  assert.equal(s.doc.querySelector('#bao').textContent, 'Could not open /da/xoa on a, so Explorer shows your home folder.');
  assert.deepStrictEqual(JSON.parse(kho.m.get('jig-cay')), { a: '/home/u' });
});
test('AC-183 localStorage bị chặn (ném lỗi) hay giá trị hỏng: trang vẫn chạy, Explorer ở home', async () => {
  for (const kho of [khoNho({}, true), khoNho({ 'jig-cay': '["/x"]' }), khoNho({ 'jig-cay': '{"a":"tuong-doi"}' }), khoNho({ 'jig-cay': '{hỏng' })]) {
    const s = trangThat({ dap: dapCay(), gia: { localStorage: kho } }); await ngat(20);
    assert.equal(hoiCay(s)[0], '', 'không có đường hợp lệ thì đọc home');
    assert.equal(s.x("ft('a').duong"), '/home/u');
    await s.h.napTep('/srv/app'); await ngat(10);
    assert.equal(s.x("ft('a').duong"), '/srv/app');
  }
});
test('AC-183 Reopen không gian lần trước (cây của khong-gian.json) vẫn thắng thư mục đã nhớ', async () => {
  const s = trangThat({ dap: dapCay(), gia: { localStorage: khoNho({ 'jig-cay': JSON.stringify({ c: '/srv/app' }) }) } }); await ngat(20);
  s.x("ft('c').duong='/srv/khac'"); s.x("PHIEN.c=PHIEN.a;chon='c'"); s.goi.length = 0; s.h.veTep(); await ngat(10);
  assert.equal(hoiCay(s)[0], '/srv/khac');
});

test('FR-113 câu báo sau khi Phiên thôi nói đúng chuyện: Disconnect còn chạy kèm nút Open, End on Host ghi Ended everything, chỉ tự hết mới ghi ended', async () => {
  const s = trang({ tt: TT({}) }); await ngat(20);
  s.x("chon='srv'");
  const b = s.doc.querySelector('#bao');
  s.x("ketThuc('srv', { kieu: 'giu', n: 2 })");
  assert.match(b.textContent, /^Disconnected from srv\. 2 terminals still running\./);
  assert.doesNotMatch(b.textContent, /ended/i);
  const n = b.querySelector('button');
  assert.equal(n && n.textContent, 'Open');
  s.x("chon='srv'"); s.x("ketThuc('srv', { kieu: 'het', n: 2 })");
  assert.equal(b.textContent, 'Ended everything on srv.'); assert.equal(b.querySelector('button'), null);
  s.x("chon='srv'"); s.x("ketThuc('srv', { kieu: 'ngat', n: 1 })");
  assert.equal(b.textContent, 'Disconnected from srv.');
  s.x("chon='srv'"); s.x("ketThuc('srv')");
  assert.equal(b.textContent, 'The Session on srv ended.');
});

test('FR-116 terminal mới (+, ⌘T) mở ở thư mục của Explorer, chú thích của + ghi đường đầy đủ; New Terminal at Home mở ở Home', async () => {
  const goi = [];
  const s = trang({ dap: (u, b) => { if (u === '/ssh/tab') goi.push(b); return {}; } }); await ngat(20);
  s.x("ft('a').duong = '/srv/proj'"); s.x('ve()');
  const cong = s.doc.querySelector('.nut-moi');
  assert.ok(cong, 'có nút +');
  assert.match(cong.title, /^New terminal in \/srv\/proj \(⌘T\)/);
  cong.onclick(); await ngat(5);
  assert.equal(goi.at(-1).lam, 'moi'); assert.equal(goi.at(-1).thu_muc, '/srv/proj');
  s.x("LENH_KHUNG['term-moi']()"); await ngat(5);
  assert.equal(goi.at(-1).thu_muc, '/srv/proj', '⌘T cùng thư mục với +');
  s.x("LENH_KHUNG['term-nha']()"); await ngat(5);
  assert.equal(goi.at(-1).lam, 'moi'); assert.equal(goi.at(-1).thu_muc, '', 'Home');
  // menu chuột phải của + có hai mục
  cong.oncontextmenu({ preventDefault() {}, currentTarget: cong, clientX: 1, clientY: 1 });
  const muc = s.doc.querySelectorAll('.menu-tab [role=menuitem]').map((n) => n.textContent);
  assert.deepStrictEqual(muc, ['New Terminal⌘T', 'New Terminal at Home']);
});

test('FR-119 dừng tunnel: dòng của nó ở Listening đổi ngay (hỏi lại Host), focus về hàng kế tiếp; hết hàng thì về Add port…', async () => {
  const T1 = { id: 7, kieu: 'L', mac: 8080, xa: 8080, dich: 'localhost', luu: false }, T2 = { id: 8, kieu: 'L', mac: 9090, xa: 9090, dich: 'localhost', luu: false };
  let con = [T1, T2];
  const nghe = () => ({ nghe: [8080, 9090].map((p) => ({ xa: p, mac: p, dich: 'localhost', ten: 'node', da: con.some((t) => t.xa === p) })) });
  const s = trang({ dap: (u, b) => {
    if (u === '/ssh/cong/dong') { con = con.filter((t) => t.id !== b.id); return { cong: con, luu: [] }; }
    return u.startsWith('/ssh/cong?') ? { cong: con, luu: [] } : u.startsWith('/ssh/cong/nghe') ? nghe() : {};
  } });
  await ngat(20);
  const pt = await moPorts(s);
  const dangChuyen = () => pt.querySelectorAll('.pt-nghe .pt-tt').map((x) => x.textContent);
  assert.deepStrictEqual(dangChuyen(), ['Mac 8080', 'Mac 9090']);
  const dung = (i) => pt.querySelectorAll('.pt-ds tr')[i].querySelectorAll('button').find((n) => n.textContent === 'Stop');
  const d1 = dung(0); d1.focus(); d1.click(); await ngat(20);
  assert.deepStrictEqual(dangChuyen(), ['Mac 9090'], 'Listening bỏ dòng Mac 8080');
  assert.ok(pt.querySelectorAll('.pt-nghe button').some((n) => n.textContent === 'Forward'), '8080 thành Forward');
  assert.ok(s.goi.filter(([u]) => u.startsWith('/ssh/cong/nghe')).length >= 2, 'hỏi lại Host');
  assert.equal(s.doc.activeElement, dung(0), 'focus ở Stop của hàng kế tiếp (9090)');
  dung(0).click(); await ngat(20);
  assert.equal(s.doc.activeElement, pt.querySelector('[data-them]'), 'không còn hàng: về Add port…');
});

test('FR-115 tệp log (.log, thư mục logs/) mở chỉ đọc, có nút Edit; bấm Edit mới sửa được. Host không cho sửa thì không có Edit; tệp thường không khoá', async () => {
  const tao = [];
  const CM = { ...CM_GIA, tao: (o) => { const e = { ...CM_GIA.tao(), chiDoc: !!o.chiDoc, datChiDoc(v) { e.chiDoc = !!v; e.mo = (e.mo || 0) + 1; } }; tao.push([o, e]); return e; } };
  const s = trangTep({ gia: { CM } }); await ngat(20);
  await s.h.moDuong('/srv/app/app.log'); await ngat(20);
  const b = tepMo(s, '/srv/app/app.log');
  assert.equal(tao.at(-1)[0].chiDoc, true, '.log mở chỉ đọc');
  assert.equal(b.nutSua.style.display, '', 'có nút Edit');
  assert.equal(b.nutSua.textContent, 'Edit');
  assert.match(b.bar.querySelector('.tt').textContent, /read-only log/);
  b.nutSua.click(); await ngat(5);
  assert.equal(b.ed.chiDoc, false, 'Edit mở khoá'); assert.equal(b.ed.mo, 1);
  assert.equal(b.nutSua.style.display, 'none');
  await s.h.moDuong('/srv/app/logs/today'); await ngat(20);
  assert.equal(tao.at(-1)[0].chiDoc, true, 'tệp trong thư mục logs/ cũng khoá');
  await s.h.moDuong('/srv/app/main.py'); await ngat(20);
  assert.equal(tao.at(-1)[0].chiDoc, false, 'tệp thường không khoá');
  assert.equal(tepMo(s, '/srv/app/main.py').nutSua.style.display, 'none');
  const k = trangTep({ gia: { CM }, dap: { '/ssh/tep': { ...TEP_GIA, sua: false, ly_do: 'no write permission' } } }); await ngat(20);
  await k.h.moDuong('/var/log/syslog.log'); await ngat(20);
  const c = tepMo(k, '/var/log/syslog.log');
  assert.equal(c.nutSua.style.display, 'none', 'Host không cho sửa: không có Edit');
  assert.match(c.bar.querySelector('.tt').textContent, /read-only: no write permission/);
});

test('FR-114 mở lại Host còn phiên trên Host: tới khi đủ terminal, vùng terminal ghi Restoring 2 terminals… và ẩn terminal; đủ rồi thì thôi', async () => {
  const tab = (id) => ({ id, ten: '', dang: id === '@1', dut: false });
  let tt = TT({}, { giu: ['a'], giu_so: { a: 2 } });
  const s = trang({ tt: () => tt, dap: { '/ssh/mo': {} } }); await ngat(20);
  const p = s.doc.querySelector('#khoi-phuc'), k = s.doc.querySelector('#khung');
  const mo = s.h.mo('a');
  // P:666-667: lúc đang nối, chưa có Phiên nào, vùng giữa đã ghi đang nhận lại, thay cho màn Open a Host
  assert.equal(p.hidden, false, 'đang nối');
  assert.equal(s.doc.querySelector('#kp-tua').textContent, 'Restoring 2 terminals on a…');
  assert.equal(s.doc.querySelector('#rong').hidden, true);
  tt = TT({ a: { tabs: [tab('@1')], con_phut: 200, han_phut: 240, cong: 0, url: 'u' } }, { giu: [] });
  await mo; await ngat(20);
  assert.equal(p.hidden, false, 'mới về 1 trên 2');
  assert.equal(s.doc.querySelector('#kp-tua').textContent, 'Restoring 2 terminals on a…');
  assert.equal(s.doc.querySelector('#kp-chu').textContent, 'Your terminals kept running on the Host. Bringing back their tabs, names and the files you had open.');
  assert.ok(k.classList.contains('dang-khoi'), 'terminal ẩn trong lúc khôi phục');
  tt = TT({ a: { tabs: [tab('@1'), tab('@2')], con_phut: 200, han_phut: 240, cong: 0, url: 'u' } }, { giu: [] });
  await s.h.nap(); await ngat(20);
  assert.equal(p.hidden, true); assert.ok(!k.classList.contains('dang-khoi'));
});

test('FR-114 đóng một tab terminal thì các tab khác giữ số; tên đã đặt giữ nguyên', async () => {
  const tab = (id, ten = '') => ({ id, ten, dang: id === '@1', dut: false });
  const P3 = (ds) => TT({ a: { tabs: ds, con_phut: 200, han_phut: 240, cong: 0, url: 'u' } });
  let tt = P3([tab('@1'), tab('@2'), tab('@3', 'claude · srv-proj')]);
  const s = trang({ tt: () => tt }); await ngat(20);
  const ten = () => s.doc.querySelectorAll('#ttabs .tab-ten').map((b) => b.textContent).filter((t) => t !== 'Ports');
  assert.deepStrictEqual(ten(), ['Terminal 1', 'Terminal 2', 'claude · srv-proj']);
  tt = P3([tab('@1'), tab('@3', 'claude · srv-proj'), tab('@4')]);
  await s.h.nap(); await ngat(20);
  assert.deepStrictEqual(ten(), ['Terminal 1', 'claude · srv-proj', 'Terminal 4'], 'không đánh số lại, tab mới lấy số kế tiếp');
});

test('FR-114 lúc Phiên thôi có Tab tệp đang mở: mở lại Host thì các Tab tệp đó mở lại đúng thứ tự (đưa vào MO_TEP cho khoiTep)', async () => {
  let tt = TT();
  const s = trangThat({ tt: () => tt, dap: { '/ssh/mo': {}, '/ssh/tep': TEP_GIA }, gia: { CM: CM_GIA, DOMParser: domParser().DOMParser } }); await ngat(20);
  s.x("ft('a').tabs.push({ duong: '/x/b.md', el: { remove() {} } }, { duong: '/x/a.py', el: { remove() {} } })");
  s.x("ketThuc('a', { kieu: 'giu', n: 1 })");
  assert.equal(s.x("localStorage.getItem('jig-tep-cu:a')"), '["/x/b.md","/x/a.py"]');
  tt = TT({});
  await s.h.nap(); await ngat(20);
  const truoc = s.goi.length;
  const mo = s.h.mo('a');
  tt = TT();
  await mo; await ngat(40);
  const doc = s.goi.slice(truoc).filter(([u]) => u.startsWith('/ssh/tep')).map(([u, b]) => (b && b.duong) || new URL(u, 'http://x').searchParams.get('duong'));
  assert.deepStrictEqual(doc, ['/x/b.md', '/x/a.py'], 'đọc lại từ Host đúng thứ tự');
  assert.equal(s.x("localStorage.getItem('jig-tep-cu:a')"), null, 'mở lại một lần rồi bỏ');
});

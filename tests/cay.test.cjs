// Trích hàm thật của Cây tệp từ TRANG_SSH và shell.html rồi chạy với đồ giả: không cần trình duyệt.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const nguon = require('./nguon_cau.cjs').nguonCau() + require('./nguon_cau.cjs').jsSsh();
const shell = fs.readFileSync(path.join(__dirname, '..', 'shell.html'), 'utf8');
const { trichMa: trich, coMa } = require('./nguon_cau.cjs');  // khớp không phụ thuộc định dạng (FR-72)
const CAY = trich(nguon, 'const napTep=async(d,tuNho)=>', 'const hienTab=');
const LEN = trich(nguon, 'const boLen=', 'datCai();nap();');
const ngat = () => new Promise((r) => setImmediate(r));

// Host giả: thư mục -> danh sách, hoặc {loi}. dang đếm lệnh đang chạy cùng lúc, cho từng lần trả tay nếu cần
function dung(host = {}, tuy = {}) {
  const s = { doc: [], dang: 0, dinh: 0, hien: [], mo: [], lan: 0 };
  const gui = async (d, t) => {
    s.doc.push(t.duong); s.dang++; s.dinh = Math.max(s.dinh, s.dang);
    if (tuy.cho) await tuy.cho(t.duong); else await ngat();
    s.dang--; const x = host[t.duong];
    if (x === undefined) return { loi: 'This path does not exist on the Host.' };
    return x.loi ? x : { duong: t.duong, ds: x.ds || x, cat: !!x.cat, tran: 2000 };
  };
  const code = `const FT={};let chon='a',luot=0,dangDoc=false;const noi=(d,t)=>d.replace(/\\/$/,'')+'/'+t;
    const ft=h=>FT[h]||(FT[h]={tabs:[],hien:'',mo:{}});const baoTep=()=>{S.lan++};const ve=()=>{};const ghiCay=()=>{},bao=()=>{};const veTrang=b=>{S.hien.push(b.duong)};const moDuong=d=>{S.mo.push(d)};
    ${CAY};return {FT,ft,napTep,moCay,gapCay,lamMoi,daTao,daDoiTen,daXoa,boMat,napNhieu,napCon,dsCua,doiChon:h=>{chon=h}}`;
  return Object.assign(s, new Function('S', 'gui', code)(s, gui));
}
const tm = (...t) => t.map((ten) => ({ ten, thu_muc: true }));
const tep = (...t) => t.map((ten) => ({ ten, thu_muc: false }));

test('AC-43 mở thư mục chỉ đọc đúng cấp đó, gốc không đổi', async () => {
  const s = dung({ '/r': tm('a'), '/r/a': [...tm('b'), ...tep('x')], '/r/a/b': tep('y') });
  await s.napTep('/r'); s.doc.length = 0;
  await s.moCay('a', '/r/a');
  assert.deepEqual(s.doc, ['/r/a']);
  assert.equal(s.ft('a').duong, '/r');
  assert.deepEqual(s.ft('a').mo['/r/a'].ds.map((x) => x.ten), ['b', 'x']);
});
test('AC-43 đang đọc thì có dấu chờ, mở lần hai không đọc lại', async () => {
  const s = dung({ '/r': tm('a'), '/r/a': tep('x') });
  await s.napTep('/r'); s.doc.length = 0;
  const p = s.moCay('a', '/r/a');
  assert.strictEqual(s.ft('a').mo['/r/a'].ds, null);
  await s.moCay('a', '/r/a'); await p;
  assert.deepEqual(s.doc, ['/r/a']);
});
test('AC-43 thư mục không đọc được thì báo ở chính nó, cây còn nguyên', async () => {
  const s = dung({ '/r': tm('a', 'b'), '/r/a': { loi: 'You do not have permission to do this on the Host.' }, '/r/b': tep('y') });
  await s.napTep('/r'); await s.moCay('a', '/r/a'); await s.moCay('a', '/r/b');
  assert.match(s.ft('a').mo['/r/a'].loi, /permission/); assert.equal(s.ft('a').loi, ''); assert.equal(s.ft('a').mo['/r/b'].ds.length, 1);
});
test('AC-43 gập giữ cấp trong, mở lại đọc cả cấp trong', async () => {
  const s = dung({ '/r': tm('a'), '/r/a': tm('b'), '/r/a/b': tep('y') });
  await s.napTep('/r'); await s.moCay('a', '/r/a'); await s.moCay('a', '/r/a/b');
  s.gapCay('a', '/r/a');
  assert.deepEqual(Object.keys(s.ft('a').mo), ['/r/a/b']); s.doc.length = 0;
  await s.moCay('a', '/r/a');
  assert.deepEqual(s.doc.sort(), ['/r/a', '/r/a/b']);
});
test('AC-44 làm mới đọc lại mọi thư mục đang mở và giữ trạng thái mở', async () => {
  const host = { '/r': tm('a'), '/r/a': tep('x') }, s = dung(host);
  await s.napTep('/r'); await s.moCay('a', '/r/a');
  host['/r/a'] = tep('x', 'moi'); await s.napTep('/r');
  assert.deepEqual(s.ft('a').mo['/r/a'].ds.map((x) => x.ten), ['x', 'moi']);
});
test('AC-44 làm mới nhiều thư mục không quá 3 lệnh ssh cùng lúc', async () => {
  const host = { '/r': tm(...'abcdefgh') }; for (const c of 'abcdefgh') host['/r/' + c] = tep('x');
  const s = dung(host);
  await s.napTep('/r'); for (const c of 'abcdefgh') await s.moCay('a', '/r/' + c);
  s.dinh = 0; await s.napTep('/r');
  assert.ok(s.dinh <= 3, String(s.dinh)); assert.ok(s.dinh > 1, 'phải đọc song song');
});
test('AC-44 thư mục mất trên Host thì thôi giữ; danh sách cha bị cắt thì chưa kết luận', async () => {
  const host = { '/r': tm('a', 'b'), '/r/a': tep('x'), '/r/b': tep('y') }, s = dung(host);
  await s.napTep('/r'); await s.moCay('a', '/r/a'); await s.moCay('a', '/r/b');
  delete host['/r/a']; host['/r'] = tm('b'); await s.napTep('/r');
  assert.deepEqual(Object.keys(s.ft('a').mo), ['/r/b']);
  host['/r'] = { ds: tm('c'), cat: true }; await s.napTep('/r');
  assert.deepEqual(Object.keys(s.ft('a').mo), ['/r/b']);
});
test('AC-44 đổi gốc giữ thư mục đã mở, không đọc thư mục ngoài gốc', async () => {
  const s = dung({ '/r': tm('a', 'b'), '/r/a': tep('x'), '/r/b': tep('y') });
  await s.napTep('/r'); await s.moCay('a', '/r/a'); await s.moCay('a', '/r/b'); s.doc.length = 0;
  await s.napTep('/r/a');
  assert.deepEqual(s.doc, ['/r/a']); assert.deepEqual(Object.keys(s.ft('a').mo).sort(), ['/r/a', '/r/b']);
});
test('AC-44 phản hồi cũ không đè phản hồi mới của cùng thư mục', async () => {
  const tra = []; const host = { '/r': tm('a'), '/r/a': tep('cu') };
  const s = dung(host, { cho: (d) => (d === '/r/a' ? new Promise((r) => tra.push(r)) : ngat()) });
  await s.napTep('/r'); const a = s.moCay('a', '/r/a');
  await ngat(); const b = s.napCon('a', '/r/a');
  await ngat(); host['/r/a'] = tep('moi'); tra[1](); await b; host['/r/a'] = tep('cu'); tra[0](); await a;
  assert.deepEqual(s.ft('a').mo['/r/a'].ds.map((x) => x.ten), ['moi']);
});
test('AC-44 lamMoi chỉ đọc đúng thư mục con, Host khác thì để lúc quay lại', async () => {
  const s = dung({ '/r': tm('a'), '/r/a': tep('x') });
  await s.napTep('/r'); await s.moCay('a', '/r/a'); s.doc.length = 0;
  s.lamMoi('a', '/r/a'); await ngat(); await ngat();
  assert.deepEqual(s.doc, ['/r/a']);
  s.doiChon('b'); s.doc.length = 0; s.lamMoi('a', '/r');
  assert.strictEqual(s.ft('a').ds, null); assert.deepEqual(s.doc, []);
});
test('AC-39 tạo tệp thì mở tab, tạo thư mục thì không', async () => {
  const s = dung({ '/r': tep('x') });
  await s.napTep('/r');
  s.daTao('a', '/r', '/r/m', 'thu_muc'); s.daTao('a', '/r', '/r/n.txt', 'tep');
  assert.deepEqual(s.mo, ['/r/n.txt']);
});

const tabGia = (duong, chu) => ({ duong, ten: duong.split('/').pop(), chu, dg: {} });
test('AC-40 đổi tên: tab đi theo tên mới, giữ nguyên chữ và tab đang chọn', async () => {
  const s = dung({ '/r': tep('a.txt', 'a.txt.bak') });
  await s.napTep('/r'); const t = s.ft('a'), b = tabGia('/r/a.txt', 'dang sua'), c = tabGia('/r/a.txt.bak', 'khac'); t.tabs.push(b, c); t.hien = b.duong;
  s.daDoiTen('a', '/r/a.txt', '/r/b.txt');
  assert.equal(b.duong, '/r/b.txt'); assert.equal(b.ten, 'b.txt'); assert.equal(b.chu, 'dang sua'); assert.equal(b.dg.textContent, '/r/b.txt'); assert.equal(t.hien, '/r/b.txt');
  assert.equal(c.duong, '/r/a.txt.bak', 'tên chỉ trùng phần đầu thì không đổi');
});
test('AC-40 đổi tên thư mục: tab bên trong và thư mục mở đi theo, tên trùng phần đầu giữ nguyên', async () => {
  const s = dung({ '/r': tm('d', 'dd'), '/r/d': tm('e'), '/r/d/e': tep('f'), '/r/dd': tep('g'), '/r/z': tm('e'), '/r/z/e': tep('f') });
  await s.napTep('/r'); await s.moCay('a', '/r/d'); await s.moCay('a', '/r/d/e'); await s.moCay('a', '/r/dd');
  const t = s.ft('a'), b = tabGia('/r/d/e/f', 'x'), c = tabGia('/r/dd/g', 'y'); t.tabs.push(b, c);
  s.daDoiTen('a', '/r/d', '/r/z');
  assert.equal(b.duong, '/r/z/e/f'); assert.equal(c.duong, '/r/dd/g');
  assert.deepEqual(Object.keys(t.mo).sort(), ['/r/dd', '/r/z', '/r/z/e']);
  assert.ok(t.ds.some((x) => x.ten === 'z'), 'danh sách đổi ngay, không chờ đọc lại');
});
test('AC-41 xoá: tab của tệp đó báo mất và giữ chữ, tab khác không đổi', async () => {
  const s = dung({ '/r': tm('d', 'dd'), '/r/d': tep('f'), '/r/dd': tep('g') });
  await s.napTep('/r'); await s.moCay('a', '/r/d'); await s.moCay('a', '/r/dd');
  const t = s.ft('a'), b = tabGia('/r/d/f', 'dang sua'), c = tabGia('/r/dd/g', 'y'); t.tabs.push(b, c);
  s.daXoa('a', '/r/d');
  assert.equal(b.mat, true); assert.equal(b.chu, 'dang sua'); assert.equal(t.tabs.length, 2); assert.ok(!c.mat);
  assert.deepEqual(Object.keys(t.mo), ['/r/dd']); assert.deepEqual(t.ds.map((x) => x.ten), ['dd']);
});

function dungLen(ds) {
  const s = { goi: [], xhr: [], lan: 0, doc: [] };
  class File { constructor(name) { this.name = name; } }
  class XHR { constructor() { this.upload = {}; this.h = {}; s.xhr.push(this); } open() {} setRequestHeader(k, v) { this.h[k] = v; } send() {} abort() {} }
  const code = `class ResizeObserver{observe(){}};const $=()=>null;const LEN=[];let lenDang=null,lenId=0,chon='a';const noi=(d,t)=>d.replace(/\\/$/,'')+'/'+t;const T=${JSON.stringify(ds)},FT={a:T};const ft=h=>FT[h];
    const dsCua=(t,d)=>d===t.duong?t.ds:t.mo[d]&&t.mo[d].ds;const baoTep=()=>{};const moCay=(h,d)=>{S.goi.push(['moCay',d])};const lamMoi=(h,d)=>{S.goi.push(['lamMoi',d])};
    ${LEN};return {themLen,LEN,xongLen,File}`;
  return Object.assign(s, new Function('S', 'XMLHttpRequest', 'File', 'setTimeout', code)(s, XHR, File, () => 0), { File });
}
test('AC-44 tải lên vào đúng thư mục ở cấp sâu, thư mục đó tự mở', () => {
  const s = dungLen({ duong: '/r', ds: [], mo: {} });
  s.themLen([new s.File('a b.txt')], '/r/x/y');
  assert.equal(decodeURIComponent(s.xhr[0].h['X-Fa-Duong']), '/r/x/y/a b.txt');
  assert.deepEqual(s.goi, [['moCay', '/r/x/y']]);
  s.xongLen(s.LEN[0], { ok: true });
  assert.deepEqual(s.goi.at(-1), ['lamMoi', '/r/x/y']);
});
test('AC-44 không nói thư mục thì tải lên gốc như cũ', () => {
  const s = dungLen({ duong: '/r', ds: [], mo: {} });
  s.themLen([new s.File('a')]);
  assert.equal(decodeURIComponent(s.xhr[0].h['X-Fa-Duong']), '/r/a');
});
test('AC-44 trùng tên hỏi theo danh sách của đúng thư mục đích', () => {
  const s = dungLen({ duong: '/r', ds: tep('a'), mo: { '/r/x': { ds: tep('b') } } });
  s.themLen([new s.File('a')], '/r/x');
  assert.equal(s.LEN[0].tt, 'dang', 'gốc có a nhưng thư mục đích thì không');
  s.xongLen(s.LEN[0], { ok: true });
  s.themLen([new s.File('b')], '/r/x');
  assert.equal(s.LEN[1].tt, 'hoi');
});

// Xác nhận xoá nằm ở shell.html
const XAC = trich(shell, 'const xacXoa = async', 'nutXoa.onclick =');
function dungXoa() {
  let gio = 1000; const s = { gui: [], tep: [], dong: 0, nho: [] };
  const code = `const HAI_MS=600;let nhoTep={},chonCay='',xoaV=null;const nutXoa={},hoiChi={};const chaCua=d=>d;const guiTep=m=>S.tep.push(m);const dongHoi=()=>{S.dong++;xoaV=null};const window={baoNho:t=>S.nho.push(t)};
    const postTim=async(d,t)=>{S.gui.push(t);return S.tra||{ok:true}};${XAC};return {xacXoa,dat:v=>{xoaV=v}}`;
  return Object.assign(s, new Function('S', 'Date', code)(s, { now: () => gio }), { troi: (ms) => { gio += ms; } });
}
for (const ms of [0, 200, 599]) {
  test(`AC-41 xác nhận sau ${ms} ms bị bỏ qua, hộp còn mở`, async () => {
    const s = dungXoa(); s.dat({ ma: 'm', luc: 1000, host: 'h', duong: '/x', ten: 'x' });
    s.troi(ms); await s.xacXoa();
    assert.equal(s.gui.length, 0); assert.equal(s.dong, 0);
  });
}
test('AC-41 xác nhận sau 600 ms mới gọi cầu, chỉ một lần', async () => {
  const s = dungXoa(), v = { ma: 'm', luc: 1000, host: 'h', duong: '/x', ten: 'x' }; s.dat(v);
  s.troi(600); const a = s.xacXoa(), b = s.xacXoa(); await a; await b;
  assert.deepEqual(s.gui, [{ host: 'h', ma: 'm' }]); assert.equal(s.dong, 1);
  assert.deepEqual(s.tep, [{ lam: 'daXoa', host: 'h', duong: '/x' }]);
});
test('AC-41 chưa có mã từ Host thì chưa xoá được', async () => {
  const s = dungXoa(); s.dat({ ma: '', luc: 0, host: 'h', duong: '/x', ten: 'x' });
  s.troi(5000); await s.xacXoa();
  assert.equal(s.gui.length, 0);
});
test('AC-41 Host báo lỗi thì hộp còn, cây đọc lại vì có thể đã xoá một phần', async () => {
  const s = dungXoa(); s.tra = { loi: 'Some items could not be deleted.' }; s.dat({ ma: 'm', luc: 1000, host: 'h', duong: '/x', ten: 'x' });
  s.troi(700); await s.xacXoa();
  assert.equal(s.dong, 0); assert.equal(s.tep[0].lam, 'moi');
});

// Kéo thả nằm ở shell.html: thư mục đích tính từ hàng dưới con trỏ
const KEO = trich(shell, 'const coTepKeo =', "addEventListener('message', (e) => { if (e.origin !== NGUON");
const DICH = trich(shell, 'const dichCay =', 'const ghiCay =');
function dungKeo() {
  const lop = () => { const c = new Set(); return { add: (x) => c.add(x), remove: (x) => c.delete(x), has: (x) => c.has(x) }; };
  const hang = (d, tm) => { const b = { dataset: { duong: d, tm: tm ? '1' : undefined }, parentNode: { classList: lop(), querySelector: () => b, closest: () => b.parentNode } }; return b; };
  const s = { tep: [], nho: [], rows: [hang('/r/a', true), hang('/r/a/b', true), hang('/r/a/x.txt', false), hang('/r/y.txt', false)] };
  s.st = { classList: lop(), contains: () => false };
  const code = `const F={duong:'/r'},st=S.st;let keoHang=null;const chaCua=d=>d.replace(/\\/[^/]*$/,'')||'/';const hangCua=d=>S.rows.find(n=>n.dataset.duong===d);const guiTep=m=>S.tep.push(m);const window={baoNho:t=>S.nho.push(t)};
    ${DICH};${KEO};return {st}`;
  new Function('S', code)(s);
  s.tha = (duong, items) => { const r = duong && s.rows.find((n) => n.dataset.duong === duong); s.st.ondrop({ preventDefault() {}, target: { closest: () => (r ? r.parentNode : null) }, dataTransfer: { types: ['Files'], items } }); };
  s.qua = (duong, types = ['Files']) => { const r = duong && s.rows.find((n) => n.dataset.duong === duong), e = { chan: false, preventDefault() { e.chan = true; }, target: { closest: () => (r ? r.parentNode : null) }, dataTransfer: { types } }; s.st.ondragover(e); return e.chan; };
  return s;
}
const muc = (ten, thu) => ({ kind: 'file', webkitGetAsEntry: () => ({ isDirectory: !!thu }), getAsFile: () => ({ name: ten }) });
test('AC-46 thả lên thư mục vào thư mục đó, lên tệp vào thư mục chứa nó, ngoài hàng vào gốc', () => {
  const s = dungKeo();
  s.tha('/r/a/b', [muc('1')]); s.tha('/r/a/x.txt', [muc('2')]); s.tha('/r/y.txt', [muc('3')]); s.tha('', [muc('4')]);
  assert.deepEqual(s.tep.map((m) => m.thu_muc), ['/r/a/b', '/r/a', '/r', '/r']);
  assert.ok(s.tep.every((m) => m.lam === 'len'));
});
test('AC-46 thư mục bị bỏ qua và báo, tệp đi cùng vẫn tải lên', () => {
  const s = dungKeo();
  s.tha('', [muc('tm', true), muc('t')]);
  assert.deepEqual(s.tep[0].files.map((f) => f.name), ['t']); assert.match(s.nho[0], /folder was skipped/);
});
test('AC-46 mục không phải tệp đi kèm không làm lệch danh sách', () => {
  const s = dungKeo();
  s.tha('', [{ kind: 'string' }, muc('t')]);
  assert.deepEqual(s.tep[0].files.map((f) => f.name), ['t']);
});
test('AC-46 chỉ có thư mục thì không gửi lệnh tải lên', () => {
  const s = dungKeo();
  s.tha('', [muc('tm', true)]);
  assert.equal(s.tep.length, 0);
});
test('AC-46 đang kéo tô đúng thư mục đích, kéo chữ thì không nhận', () => {
  const s = dungKeo();
  assert.equal(s.qua('', ['text/plain']), false);
  assert.equal(s.qua('/r/a/x.txt'), true);
  assert.ok(s.rows[0].parentNode.classList.has('keo'));
  s.qua('/r/y.txt');
  assert.ok(!s.rows[0].parentNode.classList.has('keo')); assert.ok(s.st.classList.has('keo'));
});

// AC-119: Open Claude here. Chạy đúng hàm thật của hàng cây (hangTep), menu chuột phải và Bảng lệnh trong shell.html, và tabLam của trang SSH.
const HANG = trich(shell, '  const moTermTai =', '  const veCay =');
function dungHang() {
  const S = { tep: [], vao: 0 };
  const tao = (the, chu, lop) => {
    const n = { the, chu, lop: lop || '', con: [], dataset: {}, style: {}, attr: {}, classList: { add: (c) => { n.lop += ' ' + c; } },
      setAttribute(k, v) { n.attr[k] = String(v); }, append(...x) { n.con.push(...x); }, focus() {} };
    return n;
  };
  const code = `let chonCay='';const F={hien:'',mo:{}},khung={focus:()=>{S.vao++}},menuThu=()=>false,moNav=()=>{},chonHang=()=>{},coTep=()=>'',guiTep=(m)=>S.tep.push(m);
    const tao=S.tao;${HANG};return {hangTep,moClaudeTai}`;
  S.tao = tao;
  return Object.assign(S, new Function('S', code)(S));
}
const nutCua = (d, lop) => d.con.find((n) => n.lop === lop);
test('AC-119 hàng thư mục có nút Open Claude here ngay sau nút terminal, tệp thì không', () => {
  const s = dungHang();
  const d = s.hangTep({ ten: 'thư mục', thu_muc: true }, '/r/thư mục', 0, false), f = s.hangTep({ ten: 'x.txt', thu_muc: false }, '/r/x.txt', 0, false);
  const c = nutCua(d, 'st-claude');
  assert.ok(c); assert.equal(c.the, 'button'); assert.equal(c.type, 'button'); assert.equal(c.title, 'Open Claude here'); assert.equal(c.attr['aria-label'], 'Open Claude here: thư mục');
  assert.deepEqual(d.con.map((n) => n.lop), ['st-hang tm', 'st-term', 'st-claude', 'st-tai']);
  assert.ok(!nutCua(f, 'st-claude') && !nutCua(f, 'st-term'));
});
test("AC-119 bấm nút gửi lam claude với đúng đường thư mục (dấu cách, nháy, tiếng Việt), con trỏ vào khung SSH", () => {
  const s = dungHang(), p = "/r/thư mục 'a\" b";
  nutCua(s.hangTep({ ten: "thư mục 'a\" b", thu_muc: true }, p, 0, false), 'st-claude').onclick();
  assert.deepEqual(s.tep, [{ lam: 'claude', duong: p }]); assert.equal(s.vao, 1);
  nutCua(s.hangTep({ ten: 'k', thu_muc: true }, '/r/k', 0, false), 'st-term').onclick();
  assert.deepEqual(s.tep[1], { lam: 'term', duong: '/r/k' });
});
test('AC-119 nút Claude cùng kiểu nút terminal: vùng bấm --cao-ic, chỉ hiện khi rê hay focus, cột lưới đủ cho ba nút', () => {
  assert.ok(/\.st-tai,\.st-term,\.st-claude\{width:var\(--cao-ic\);height:var\(--cao-ic\);[^}]*opacity:0\}/.test(shell));
  assert.ok(shell.includes('.st-dong:hover .st-claude,') && shell.includes(',.st-claude:focus-visible{opacity:1}'));
  assert.ok(shell.includes('.st-dong.co-term{grid-template-columns:minmax(0,1fr) var(--cao-ic) var(--cao-ic) var(--cao-ic)}'));
});
test('AC-119 menu chuột phải có Open Claude in Folder, mở ở thư mục được bấm, tệp thì thư mục chứa nó', () => {
  assert.ok(/<button type="button" role="menuitem" id="menu-claude">Open Claude in Folder<\/button>/.test(shell));
  const lam = trich(shell, "menu('#menu-claude',", ';');
  const ra = [];
  new Function('ra', `const menu=(id,f)=>ra.push([id,f]),moClaudeTai=(d)=>ra.push(d),dichCay=(d)=>d.endsWith('.txt')?'/r':d||'/goc';let duongMenu='/r/a.txt';${lam};ra[0][1]();duongMenu='';ra[0][1]();`)(ra);
  assert.deepEqual(ra.slice(1), ['/r', '/goc']);
});
test('AC-119 Bảng lệnh có Open Claude in Folder, mở ở mục đang chọn trên cây', () => {
  const dong = trich(shell, "['Open Claude in Folder'", '\n').trim().replace(/,$/, '');
  const ra = [];
  const [ten, phim, chay] = new Function('ra', `const trenCay=(f)=>f,moClaudeTai=(d)=>ra.push(d),dichCay=(d)=>d||'/goc',hangChon=()=>'/r/b';return ${dong}`)(ra);
  assert.equal(ten, 'Open Claude in Folder'); assert.equal(phim, ''); chay();
  assert.deepEqual(ra, ['/r/b']);
});
test('AC-119 trang SSH nhận lam claude thì gọi /ssh/tab với lam claude và thư mục, không mang chữ nào khác', async () => {
  const js = require('./nguon_cau.cjs').jsSsh();
  assert.ok(coMa(js, "else if(m.lam==='claude')tabLam('claude','',false,String(m.duong));"));
  const TAB = trich(js, 'const tabLam=', '// Hàng tab terminal (FR-65)');
  const gui = [];
  const tabLam = new Function('gui', `const chon='h',suaTen=false,bao=()=>{},nap=async()=>{},vaoNoi=()=>{},hienTerm=()=>{};${TAB};return tabLam`)(async (d, t) => { gui.push([d, t]); return {}; });
  await tabLam('claude', '', false, "/r/thư mục 'a'");
  assert.deepEqual(gui, [['/ssh/tab', { host: 'h', lam: 'claude', id: '', thu_muc: "/r/thư mục 'a'" }]]);
});

// FR-118: cả cây là một điểm dừng Tab; nút của từng hàng không nhận Tab, lối bàn phím là menu chuột phải; Explorer có Hide.
test('FR-118 hàng cây: nút hàng, >_, ✻, tải về đều tabIndex -1; datLuot chỉ để một hàng tabIndex 0 (hàng đang chọn, chưa chọn thì hàng đầu)', () => {
  const s = dungHang();
  const d = s.hangTep({ ten: 'k', thu_muc: true }, '/r/k', 0, false);
  assert.deepEqual(d.con.map((n) => n.tabIndex), [-1, -1, -1, -1]);
  const LUOT = trich(shell, '  const datLuot =', '\n');
  const l = ['/r/a', '/r/b', '/r/c'].map((p) => ({ dataset: { duong: p }, tabIndex: 0 }));
  const chay = (chon) => new Function('l', `let chonCay=${JSON.stringify(chon)};const hangs=()=>l,hangCua=(d)=>l.find((n)=>n.dataset.duong===d);${LUOT};datLuot();`)(l);
  chay(''); assert.deepEqual(l.map((n) => n.tabIndex), [0, -1, -1]);
  chay('/r/b'); assert.deepEqual(l.map((n) => n.tabIndex), [-1, 0, -1]);
  assert.ok(coMa(shell, 'stDs.scrollTop=y;datLuot();'), 'vẽ lại cây thì đặt lại điểm dừng');
  assert.ok(/const chonHang = [^\n]*datLuot\(\); \};/.test(shell), 'chọn hàng (mũi tên, bấm) thì điểm dừng đi theo');
});
test('FR-118 menu chuột phải có Open Terminal in Folder và Download; đầu Explorer có nút Hide (⌘B)', () => {
  assert.ok(/<button type="button" role="menuitem" id="menu-term">Open Terminal in Folder<\/button><button type="button" role="menuitem" id="menu-claude">/.test(shell));
  assert.ok(shell.includes('<button type="button" role="menuitem" id="menu-tai">Download</button>'));
  const ra = [];
  const lam = trich(shell, "menu('#menu-term',", "\n  menu('#menu-goc'");
  new Function('ra', `const menu=(id,f)=>ra.push([id,f]),moTermTai=(d)=>ra.push(['term',d]),guiTep=(m)=>ra.push(m),hangCua=()=>({dataset:{tm:'1'}}),dichCay=(d)=>d,anHienBen=()=>ra.push('an'),document={querySelector:()=>({set onclick(f){ra.push(['nut',f])}})};let duongMenu='/r/k';${lam}`)(ra);
  const f = Object.fromEntries(ra.filter((x) => Array.isArray(x) && x[0].startsWith('#')));
  f['#menu-term'](); f['#menu-tai']();
  assert.deepEqual(ra.slice(-2), [['term', '/r/k'], { lam: 'tai', duong: '/r/k', thu_muc: true }]);
  assert.ok(shell.includes('<button type="button" class="j-nut j-nut--lang j-ic j-ic--ben-an st-an-ben" id="st-an-ben" title="Hide Explorer (⌘B)" aria-label="Hide Explorer">Hide</button>'));
  // FR-118: Hide, ⌘B chỉ đóng mở Explorer (moNav), không ẩn rail; trạng thái ẩn cả rail của bản cũ bị xoá khi mở
  // Ẩn thì con trỏ về chỗ làm việc (nút ⇥ Explorer đã bỏ, Phương 25/11), hiện thì về Hide
  assert.ok(shell.includes("const anHienBen = () => { if (manDang() !== 'ssh') { denCongCu('ssh'); moNav(true); return; } const mo = !nav.classList.contains('mo'); moNav(mo); if (mo && nav.classList.contains('co-phien')) document.querySelector('#st-an-ben').focus(); else if (!mo) vaoCongCu(); };"));
  assert.ok(!/html\.an-ben aside/.test(shell) && /localStorage\.removeItem\('an-ben'\)/.test(shell));
  const nut = ra.find((x) => Array.isArray(x) && x[0] === 'nut'); nut[1](); assert.equal(ra.at(-1), 'an');
});

// FR-112: lệnh nào có phím cũng có lối chuột. Bảng lệnh chứa mọi lệnh của LENH và mở được bằng chuột (menu Go của app, nút All commands ở màn rỗng);
// Go to File và Find in Folder còn có nút Find ở đầu Explorer, mục trong menu … và menu chuột phải.
test('FR-112 mọi lệnh có phím trong LENH đều có lối chuột: Bảng lệnh mở được bằng chuột, và lệnh nằm trong Bảng lệnh', () => {
  const dau = shell.indexOf('const LENH = ['), cuoi = shell.indexOf('\n  ];', dau);
  const coPhim = [...shell.slice(dau, cuoi).matchAll(/\n\s+\['([^']+)', '([^']+)'/g)].map((m) => [m[1], m[2]]);
  assert.ok(coPhim.length >= 25, 'đọc được danh sách lệnh có phím: ' + coPhim.length);
  const swift = fs.readFileSync(path.join(__dirname, '..', 'app', 'main.swift'), 'utf8');
  assert.ok(/\("Show All Commands…", "P", \[\.command, \.shift\], "cmd\+shift\+p"\)/.test(swift), 'menu Go của app có Show All Commands…');
  const html = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.html'), 'utf8'), js = require('./nguon_cau.cjs').jsSsh();
  assert.ok(html.includes('id="r-lenh">All commands</button>') && coMa(js, "$('#r-lenh').onclick=()=>{if(CHA)parent.postMessage({jig:'phim',k:'cmd+shift+p'},CHA);};"), 'màn rỗng có nút All commands mở Bảng lệnh');
  assert.ok(coPhim.some(([t, p]) => t === 'Show All Commands' && p === 'cmd+shift+p'));
  const thieu = coPhim.filter(([t]) => !/^[A-Z]/.test(t));
  assert.deepEqual(thieu, [], 'mọi lệnh có tên hiện trong Bảng lệnh');
});
test('FR-112 Go to File… và Find in Folder…: nút Find ở đầu Explorer, menu …, menu chuột phải; Find in Folder từ menu chuột phải tìm trong đúng thư mục đó', () => {
  assert.ok(shell.includes('id="st-tim" title="Go to File (⌘P) or Find in Folder (⌘⇧F)"') && shell.includes('>Find</button>'), 'nút Find có chữ và biểu tượng (j-ic--tim)');
  for (const id of ['st-tim-tep', 'st-tim-chu', 'st-p-muc', 'st-f-muc', 'menu-tep-nhanh', 'menu-tim']) assert.ok(shell.includes(`id="${id}"`), id);
  assert.ok(/id="st-tim-chu">Find in Folder…<kbd class="j-phim">⌘⇧F<\/kbd>/.test(shell) && /id="menu-tep-nhanh">Go to File…<kbd class="j-phim">⌘P<\/kbd>/.test(shell), 'mục ghi kèm phím');
  const ra = [];
  const TIM = trich(shell, '  const goiTim =', '\n  const moNhanh');
  const MO = trich(shell, '  const moTimChu =', '\n  const diem');
  const f = new Function('ra', `let timSo=0,timDang,timHost,ketTim,nhoTep,timGoc='';const F={host:'h',duong:'/r'},veBang=()=>{},manDang=()=>'ssh',window={},moBang=(k)=>ra.push(['bang',k]),postTim=async(u,b)=>{ra.push(b);return {ds:[]}};${TIM}${MO};return {goiTim,moTimChu,moTimTai,goc:()=>timGoc}`)(ra);
  f.moTimTai('/r/src'); assert.equal(f.goc(), '/r/src'); f.goiTim({ kieu: 'chu', q: 'x' });
  f.moTimChu(); assert.equal(f.goc(), ''); f.goiTim({ kieu: 'chu', q: 'y' });
  assert.deepEqual(ra.filter((x) => x.host).map((x) => x.duong), ['/r/src', '/r']);
});

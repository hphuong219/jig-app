// Trích hàm thật của Bảng lệnh từ shell.html và lệnh ngắt từ TRANG_SSH rồi chạy với đồ giả: không cần trình duyệt.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const goc = path.join(__dirname, '..');
const shell = fs.readFileSync(process.env.SHELL_HTML || path.join(goc, 'shell.html'), 'utf8');
const cau = require('./nguon_cau.cjs').nguonCau() + require('./nguon_cau.cjs').jsSsh();
const { trichMa: trich, coMa } = require('./nguon_cau.cjs');  // khớp không phụ thuộc định dạng (FR-72)
const ngat = () => new Promise((r) => setImmediate(r));

const VE = trich(shell, 'const HET_TIM =', '\n') + trich(shell, 'const veBang = () =>', 'const dongBang =');
function ve(kieu, ketTim, ds = []) {
  const ra = [];
  const code = `let kieu=${JSON.stringify(kieu)},ketTim=S.ketTim,timDang=false,dsBang=[],chonBang=0;
    const F={duong:'/x'},bangO={value:'q'},dsTheo=()=>S.ds,hienPhim=(p)=>p,chayBang=()=>{};
    const tao=(the,t,c)=>({chu:t,lop:c,append(){},setAttribute(){}});
    const bangDs={textContent:'',append:(n)=>S.ra.push(n.chu),querySelector:()=>null};
    ${VE};veBang()`;
  new Function('S', code)({ ketTim, ds, ra });
  return ra.filter(Boolean);
}
// FR-60: cột bên phải là phím thì hiện ký hiệu, kể cả lệnh giữ con trỏ (cờ true); ở bảng Host, tệp, lệnh lưu sẵn thì là chữ mô tả, giữ nguyên.
function cotPhai(kieu, ds) {
  const ra = [], S = { ds, ra };
  new Function('S', `let kieu=${JSON.stringify(kieu)},ketTim={ds:[1],cat:false,het:false},timDang=false,dsBang=[],chonBang=0;const F={duong:'/x'},bangO={value:'q'},dsTheo=()=>S.ds,chayBang=()=>{};
    ${trich(shell, 'const KY = {', '\n')}${trich(shell, 'const hienPhim =', '\n')}
    const tao=(the,t)=>{if(the==='kbd')S.ra.push(t);return {append(){},setAttribute(){}}};
    const bangDs={textContent:'',append(){},querySelector:()=>null};${VE};veBang()`)(S);
  return ra;
}
test('FR-60 Bảng lệnh và Keyboard Shortcuts hiện ký hiệu phím cho cả lệnh có cờ giữ con trỏ; bảng khác giữ chữ mô tả', () => {
  const dau = shell.indexOf('const LENH = ['), cuoi = shell.indexOf('\n  ];', dau);
  const co = [...shell.slice(dau, cuoi).matchAll(/\n\s+\['([^']+)', '([^']+)',.*\btrue\],/g)].map((m) => [m[1], m[2], () => {}, true]);
  assert.deepEqual(co.map((x) => x[0]), ['Hide Explorer', 'Copy from Terminal', 'Open Setup', 'Activity']);
  for (const k of ['lenh', 'phim']) assert.deepEqual(cotPhai(k, [...co, ['Close Tab', 'cmd+w', () => {}]]), ['⌘B', '⌘C', '⌘,', '⌘⇧A', '⌘W']);
  for (const k of ['host', 'tep', 'tm', 'tim', 'luu']) assert.deepEqual(cotPhai(k, [['srv', 'user@cmd+b', () => {}, true]]), ['user@cmd+b']);
});
test('AC-24 danh sách bị cắt, lọc không ra: không nói là không có tệp', () => {
  assert.deepEqual(ve('tep', { ds: Array(20000), cat: true, het: false }), ['Too many results. Nothing matches in the first 20000.']);
});
test('AC-24 hết giờ, chưa có tệp nào: báo đã dừng', () => {
  assert.deepEqual(ve('tep', { ds: [], cat: false, het: true }), ['Stopped after 30 seconds. Results are partial.']);
});
test('AC-25 tìm chữ hết giờ, chưa có dòng nào: báo đã dừng, không nói là không có', () => {
  assert.deepEqual(ve('tim', { ds: [], cat: false, het: true }), ['Stopped after 30 seconds. Results are partial.']);
});
test('AC-24 hết giờ có phần đã tìm: vẫn hiện danh sách kèm lời báo', () => {
  assert.deepEqual(ve('tep', { ds: ['a'], cat: false, het: true }, [['a', '', () => {}, true]]), ['Stopped after 30 seconds. Results are partial.']);
});
test('AC-24 tìm đủ mà không có thì mới nói không có', () => {
  assert.deepEqual(ve('tep', { ds: [], cat: false, het: false }), ['No matching files.']);
  assert.deepEqual(ve('tim', { ds: [], cat: false, het: false }), ['No matches.']);
});

const BANG = trich(shell, "let hangTruocBang = ''", '// ── Mở nhanh') + trich(shell, 'const dongBang =', 'const chayBang =');
function dungChep() {
  const s = { chep: [], a: null, F: { host: 'h', hien: '', duong: '/thu-muc' } };
  const code = `let kieu='',ketTim=null,timQ='',chonBang=0;
    const document={get activeElement(){return S.a}},F=S.F,manDang=()=>'ssh',chep=(t)=>S.chep.push(t),huyTim=()=>{},vaoCongCu=()=>{},veBang=()=>{};
    const bang={hidden:true},bangO={value:'',placeholder:'',setAttribute(){},focus(){}},hoi={hidden:true},xoaV=null,dongHoi=()=>{};
    ${BANG};return {chepDangChon,moBang,dongBang}`;
  return Object.assign(s, new Function('S', code)(s));
}
const hang = (d) => ({ classList: { contains: (c) => c === 'st-hang' }, dataset: { duong: d } });
const khac = { classList: { contains: () => false }, dataset: {} };
test('AC-26 Copy Path từ Bảng lệnh chép mục đang chọn trong Cây tệp', () => {
  const s = dungChep();
  s.a = hang('/thu-muc/a.conf'); s.moBang('lenh'); s.a = khac; s.dongBang(false); s.chepDangChon();
  assert.deepEqual(s.chep, ['/thu-muc/a.conf']);
});
test('AC-26 mục đã nhớ không dính sang lần chép sau khi Bảng đã đóng', async () => {
  const s = dungChep();
  s.a = hang('/thu-muc/a.conf'); s.moBang('lenh'); s.a = khac; s.dongBang(true); await ngat(); s.chepDangChon();
  assert.deepEqual(s.chep, ['/thu-muc']);
});
test('AC-26 mở Bảng lệnh ngoài Cây tệp thì chép tệp đang mở như cũ', () => {
  const s = dungChep(); s.F.hien = '/thu-muc/dang-mo.conf';
  s.a = khac; s.moBang('lenh'); s.dongBang(false); s.chepDangChon();
  assert.deepEqual(s.chep, ['/thu-muc/dang-mo.conf']);
});

const CHAY = trich(shell, 'const chayBang =', 'bangO.oninput');
const NGAT_BANG = trich(shell, "['Disconnect Session'", '\n').trim().replace(/,$/, '');
function dungNgatBang(man) {
  const s = { lam: [] };
  const code = `let kieu='lenh',timQ='',chonBang=0;
    const bang={hidden:false},bangO={value:''},manDang=()=>${JSON.stringify(man)},khung={focus:()=>S.lam.push('khung')},lenhSsh=(k)=>S.lam.push(k),vaoCongCu=()=>S.lam.push('vaoCongCu'),dongBang=()=>{bang.hidden=true};
    const dsBang=[${NGAT_BANG}];
    ${CHAY};return chayBang`;
  s.chay = new Function('S', code)(s);
  return s;
}
test('AC-6 Ngắt từ Bảng lệnh: con trỏ vào khung SSH rồi mới hỏi, không bị trả về terminal', () => {
  const s = dungNgatBang('ssh'); s.chay();
  assert.deepEqual(s.lam, ['khung', 'ngat']);
});
test('AC-6 Ngắt từ Bảng lệnh ở màn khác: không gửi lệnh, con trỏ về màn đang dùng', () => {
  const s = dungNgatBang('jenkins'); s.chay();
  assert.deepEqual(s.lam, ['vaoCongCu']);
});

const NGAT = trich(cau, 'ngat(){if(!PHIEN[chon])', ',rieng()');
function dungNgat(coPhien = true) {
  const s = { vao: 0, hoi: [] };
  const code = `const PHIEN=${coPhien ? '{a:{}}' : '{}'},chon='a',GIU_HOST=true,vaoNoi=()=>{S.vao++},hoiPhien=(l,ve)=>S.hoi.push([l,ve]);
    return {${NGAT}}`;
  return Object.assign(s, new Function('S', code)(s));
}
test('AC-6 Ngắt từ Bảng lệnh mở hộp thoại Disconnect; thôi thì con trỏ về chỗ làm việc', () => {
  const s = dungNgat(); s.ngat();
  assert.equal(s.hoi.length, 1); assert.equal(s.hoi[0][0], 'ngat');
  s.hoi[0][1](); assert.equal(s.vao, 1);
});
test('AC-118 End on Host từ Bảng lệnh mở hộp thoại End on Host; thôi thì con trỏ về chỗ làm việc', () => {
  const s = dungNgat(); s.het();
  assert.equal(s.hoi[0][0], 'het'); s.hoi[0][1](); assert.equal(s.vao, 1);
});
test('AC-6 không có Phiên thì không hỏi, con trỏ về chỗ làm việc', () => {
  const s = dungNgat(false); s.ngat(); s.het();
  assert.equal(s.vao, 2); assert.deepEqual(s.hoi, []);
});
test('P:674 Find in Folder ghi số kết quả trên danh sách', () => {
  const k = { ds: [{ tep: 'a', dong: 1, chu: 'x' }, { tep: 'b', dong: 2, chu: 'y' }], cat: false, het: false };
  assert.deepEqual(ve('tim', k, [['x', 'a:1', () => {}, true], ['y', 'b:2', () => {}, true]]), ['2 results']);
  assert.deepEqual(ve('tim', { ...k, ds: [k.ds[0]] }, [['x', 'a:1', () => {}, true]]), ['1 result']);
});
test('P:823 Bảng ⌘O: Host đang mở ghi · open, Host còn terminal trên Host ghi số và Enter to resume', () => {
  const ma = trich(shell, 'const nhanHost = ', '\n');
  const nhan = (S) => new Function('S', `${ma}; return nhanHost`)(S);
  const S = { mo: { a: 200 }, giu: ['b', 'c'], giu_so: { b: 2 } };
  assert.deepEqual(['a', 'b', 'c', 'd'].map(nhan(S)), [' · open', ' · 2 running · Enter to resume', ' · still running · Enter to resume', '']);
  assert.ok(shell.includes("m.ten + nhanHost(m.ten), S && S.chon === m.ten && m.ten in (S.mo || {}) ? 'current' : m.dia_chi || ''"), 'Host đang chọn ghi current');
});
test('P:820, P:948, D-25 Bảng lệnh: Disconnect <Host> cho từng Host đang mở; ⌘B ghi Hide Explorer hay Show Explorer theo Explorer của màn SSH', () => {
  const ma = trich(shell, 'const exAn = ', '\n') + trich(shell, 'const lenhSshThem = ', '\n') + trich(shell, 'const lenhNgat = ', '\n');
  const ra = [];
  const f = new Function('S', 'LENH', 'khung', 'manDang', 'denCongCu', `${ma}; return { lenhSshThem, lenhNgat }`);
  const LENH = [['Hide Explorer', 'cmd+b', () => {}, true]];
  // D-25: Explorer nằm trong màn SSH (man/ssh/trang: .sh-grid.hide là đang ẩn), không ở cột của shell
  const grid = (an) => ({ querySelector: (q) => (q === '.sh-grid' ? { classList: { contains: (c) => c === 'hide' && an } } : null) });
  const khung = { focus() { ra.push('focus'); }, contentWindow: { ngatHost: (h) => ra.push('ngat ' + h) }, contentDocument: grid(true) };
  let x = f({ mo: { a: 1, b: null } }, LENH, khung, () => 'ssh', () => {});
  x.lenhSshThem(); assert.equal(LENH[0][0], 'Show Explorer');
  khung.contentDocument = grid(false);
  x.lenhSshThem(); assert.equal(LENH[0][0], 'Hide Explorer');
  x = f({ mo: {} }, LENH, khung, () => 'jenkins', () => {});
  x.lenhSshThem(); assert.equal(LENH[0][0], 'Show Explorer', 'đứng ở màn khác: ⌘B mở SSH và hiện Explorer');
  x = f({ mo: { a: 1, b: null } }, LENH, khung, () => 'ssh', () => {});
  const l = x.lenhNgat();
  assert.deepEqual(l.map((y) => y[0]), ['Disconnect a', 'Disconnect b']);
  l[1][2]();
  assert.deepEqual(ra, ['focus', 'ngat b']);
});

test('D-25 shell chỉ chuyển ⌘B, ⌘P, ⌘⇧R, ⌘⇧F, ⌘S cho màn SSH (lệnh của man/ssh/trang/sh.js), không mở cột Explorer 1.22 của shell', () => {
  const ma = trich(shell, 'const choSsh = ', '\n');
  const ra = [];
  let man = 'jenkins';
  const choSsh = new Function('manDang', 'denCongCu', 'khung', 'lenhSsh', `${ma}; return choSsh`)(() => man, (m) => { ra.push('den ' + m); man = m; }, { focus() { ra.push('focus'); } }, (k) => ra.push('lenh ' + k));
  const phim = Object.fromEntries([...shell.matchAll(/\['[^']+', '(cmd\+(?:shift\+)?[bprfs])', ([^\]]+)\]/g)].map((m) => [m[1], m[2].trim()]));
  assert.deepEqual([phim['cmd+b'], phim['cmd+p'], phim['cmd+shift+r'], phim['cmd+shift+f'], phim['cmd+s']].map((x) => x.replace(/, true$/, '')),
    ["choSsh('ben-doi')", "choSsh('di-tep')", "choSsh('toi-thu-muc')", "choSsh('tim-thu-muc')", "trongSsh('luu')"]);
  choSsh('di-tep')(); assert.deepEqual(ra, ['den ssh', 'focus', 'lenh di-tep'], 'đứng ở màn khác: sang SSH rồi chuyển phím');
  const sh = fs.readFileSync(path.join(goc, 'man/ssh/trang/sh.js'), 'utf8');
  for (const k of ['ben-doi', 'di-tep', 'toi-thu-muc', 'tim-thu-muc', 'luu']) assert.match(sh, new RegExp(`'?${k}'?: `), `màn SSH có lệnh ${k}`);
});

// 1.21.4, PRD §6: phím của bảng một env (Jenkins Status, Argo) khai ở PHIM_BANG, chỉ ở màn Keyboard Shortcuts; LENH (phím toàn app, khớp Phụ lục A) không đổi.
test('1.21.4 Keyboard Shortcuts liệt kê ↑ ↓ Enter S của bảng một env; chọn một dòng thì chạy phím ở trang đang xem; Bảng lệnh không có chúng', () => {
  const cat = (dau, cuoi) => { const i = shell.indexOf(dau); assert.ok(i >= 0, dau); return shell.slice(i, shell.indexOf(cuoi, i) + cuoi.length); };
  const src = cat('const phimBang = (k) =>', '\n') + cat('const PHIM_BANG = [', '\n  ];');
  const S = { k: [], f: 0 }, f = { focus: () => { S.f++; }, contentWindow: { jigPhimBang: (k) => S.k.push(k) } };
  const ds = new Function('document', src + ';return PHIM_BANG')({ querySelector: (q) => (q === 'section.man.dang iframe' ? f : null) });
  assert.deepEqual(ds.map((x) => x[0]), ['Next Row (Jenkins Status, Argo apps)', 'Previous Row (Jenkins Status, Argo apps)', 'Open the Row: Why? or the Build (Jenkins Status, Argo apps)', 'Sort by Started or Last Deploy (Jenkins Status, Argo apps)']);
  assert.deepEqual(cotPhai('phim', ds), ['↓', '↑', 'Enter', 'S']);
  ds.forEach((x) => x[2]()); assert.deepEqual(S.k, ['xuong', 'len', 'mo', 'xep']); assert.equal(S.f, 4, 'trao phím cho khung trước khi chạy');
  assert.ok(coMa(shell, "kieu === 'phim' ? LENH.concat(PHIM_BANG) : LENH"), 'chỉ màn phím có PHIM_BANG');
  const dau = shell.indexOf('const LENH = ['), cuoi = shell.indexOf('\n  ];', dau);
  assert.ok(!/arrowdown|'enter'|, 's',/.test(shell.slice(dau, cuoi)), 'LENH không có phím trơn');
});

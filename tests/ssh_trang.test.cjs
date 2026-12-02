// Trích hàm thật từ TRANG_SSH trong devops_cau.py rồi chạy với đồ giả: không cần trình duyệt.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const nguon = require('./nguon_cau.cjs').nguonCau() + [require('./nguon_cau.cjs').jsSsh(), ...['ssh.css', 'ssh.html'].map((f) => fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', f), 'utf8'))].join('\n');  // màn SSH ở man/ssh/trang/ (FR-70, FR-215), không gỡ \\ vì đã là mã thật
const { trichMa, coMa } = require('./nguon_cau.cjs');  // khớp không phụ thuộc định dạng (FR-72)
const trich = (dau, cuoi) => trichMa(nguon, dau, cuoi);
const HAI = trich('const HAI_MS=', 'const baoCha=');
const MO = trich('const san=h=>', "addEventListener('message'");
const PHIM = trich("addEventListener('keydown',e=>{if(!doi", 'window.soChuaLuu=');
const KHAC = trich('const khacDong=', 'const dongKhac=');

function nutGia() {
  const n = { dataset: {}, textContent: 'Ghi đè', classList: { add() {}, remove() {} }, focus() { n.focused = true; } };
  return n;
}
function dungHai() {
  let gio = 1000;
  const f = new Function('Date', 'setTimeout', 'clearTimeout', HAI + ';return {haiLan,huyHai}');
  const api = f({ now: () => gio }, () => 7, () => {});
  return { ...api, troi: (ms) => { gio += ms; } };
}

for (const ms of [0, 120, 250, 400]) {
  test(`AC-6 bấm lần hai sau ${ms} ms không xác nhận`, () => {
    const { haiLan, troi } = dungHai(); const n = nutGia(); let lam = 0;
    haiLan(n, 'Bấm lần nữa', () => lam++);
    troi(ms); haiLan(n, 'Bấm lần nữa', () => lam++);
    assert.equal(lam, 0);
    assert.equal(n.textContent, 'Bấm lần nữa');
  });
}
test('AC-6 bấm lần hai sau 700 ms thì xác nhận', () => {
  const { haiLan, troi } = dungHai(); const n = nutGia(); let lam = 0;
  haiLan(n, 'Hỏi', () => lam++); troi(700); haiLan(n, 'Hỏi', () => lam++);
  assert.equal(lam, 1); assert.equal(n.textContent, 'Ghi đè');
});
test('AC-6 hỏi xong con trỏ ở nút, Esc huỷ', () => {
  const { haiLan, troi } = dungHai(); const n = nutGia(); let lam = 0;
  haiLan(n, 'Hỏi', () => lam++);
  assert.ok(n.focused);
  n.onkeydown({ key: 'Escape', stopPropagation() {} });
  assert.equal(n.textContent, 'Ghi đè');
  troi(700); haiLan(n, 'Hỏi', () => lam++);
  assert.equal(lam, 0);
});

// Trợ giúp khung terminal của pty.js (ADR-1), mã thật ở đường ttyd: khung là iframe.
const PTY_TRO = 'const PTY=false,XT={};' + trich('// Khung terminal theo kiểu nào cũng vậy', '// Đổi theme hệ thống');
function dungMo(dangCo = []) {
  const s = { chon: 'a', gui: [], tra: [], go: [], vao: [] };
  const code = `let PHIEN=${JSON.stringify(Object.fromEntries(dangCo.map((h) => [h, { tabs: [1] }])))},chon='a',dangMo='',muon='',doi='',goCho='',dangGiao='';
    const window={},document={get activeElement(){return S.dangGiu||null}},bao=t=>{S.bao=t},baoCha=()=>{},veTep=()=>{},ve=()=>{},tabHien=()=>null;
    const chuyen=h=>{chon=h;if(!doi)S.vao.push(h)};
    const $=()=>({dataset:{xong:1},blur(){},focus(){S.vao.push(chon)}});
    let setTimeout=globalThis.setTimeout;S.datGio=f=>{setTimeout=f};
    const nap=async()=>{if(S.napHong)throw new Error('cầu tắt');Object.assign(PHIEN,S.moThem);if(S.khongSan)Object.values(PHIEN).forEach(k=>{k.tabs=[]})};
    const gui=(d,t)=>d==='/ssh/go'?(S.go.push([t.host,t.chu]),Promise.resolve(S.loiGo?{loi:S.loiGo}:{})):new Promise(r=>{S.gui.push(t.host);S.tra.push(x=>{if(!x)S.moThem[t.host]={tabs:[1]};r(x||{})})});
    const GIU=[],GIU_SO={},KHOI_PHUC={},KHOI_PHUC_MS=20000,TEP_CU='jig-tep-cu:',MO_TEP={},FT={};${PTY_TRO};${MO};${PHIM};return {mo,chon:()=>chon,cho:()=>doi,chu:()=>goCho}`;
  s.moThem = {};
  return Object.assign(s, new Function('S', 'addEventListener', code)(s, (t, f) => { s.nghe = f; }));
}
const ngat = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
const phim = (s, key, them = {}) => { const e = { key, target: { tagName: 'BODY' }, preventDefault() { e.chan = true; }, stopImmediatePropagation() {}, ...them }; s.nghe(e); return e; };

test('AC-7 Host bấm sau cùng thắng khi Host trước chưa mở xong', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); s.mo('a'); assert.equal(s.chon(), 'a');
  s.tra.shift()(); await ngat();
  assert.equal(s.chon(), 'a');
});
test('AC-7 bấm Host thứ ba khi Host thứ hai đang mở thì mở đúng Host thứ ba', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); s.mo('c');
  s.tra.shift()(); await ngat();
  assert.deepEqual(s.gui, ['b', 'c']);
  s.tra.shift()(); await ngat();
  assert.equal(s.chon(), 'c');
});
test('AC-7 mở bình thường vẫn chọn đúng Host', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); s.tra.shift()(); await ngat();
  assert.equal(s.chon(), 'b');
});
test('AC-7 bấm hai lần Host đang mở vẫn chọn Host đó', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); s.mo('b'); s.tra.shift()(); await ngat();
  assert.equal(s.chon(), 'b'); assert.deepEqual(s.gui, ['b']);
});
test('AC-7 bấm b, a, b lúc b đang mở thì chọn b', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); s.mo('a'); s.mo('b'); s.tra.shift()(); await ngat();
  assert.equal(s.chon(), 'b'); assert.deepEqual(s.gui, ['b']);
});
test('AC-7 mở lỗi thì báo và trả phím về Host đang hiện', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); s.tra.shift()({ loi: 'hỏng' }); await ngat();
  assert.equal(s.chon(), 'a'); assert.equal(s.bao, 'hỏng'); assert.equal(s.cho(), ''); assert.deepEqual(s.vao, ['a']);
});
test('AC-7 Host trước mở lỗi không làm rơi Host bấm sau', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); s.mo('c'); s.tra.shift()({ loi: 'hỏng' }); await ngat();
  assert.deepEqual(s.gui, ['b', 'c']); s.tra.shift()(); await ngat();
  assert.equal(s.chon(), 'c');
});
test('AC-50 bấm lại Host đang chọn thì đưa phím về terminal', () => {
  const s = dungMo(['a']); s.mo('a'); assert.deepEqual(s.vao, ['a']);
});
test('AC-50 vào terminal phải blur trước focus: iframe đang là activeElement thì focus() không làm gì', () => {
  assert.ok(coMa(nguon, "else if(!b&&!doi)vaoTerm()};"));
  assert.ok(coMa(nguon, "const vaoTerm=()=>vaoKhung(khungHien());"));
  assert.ok(coMa(nguon, "if(!giu)f.blur();f.focus();"));  // khung ttyd: blur rồi mới focus; xterm của đường pty thì term.focus()
});
test('AC-50 Host chọn thẳng từ thanh bên, không chờ một lượt postMessage', () => {
  const v = fs.readFileSync(path.join(__dirname, '..', 'shell.html'), 'utf8');
  assert.ok(/const moHost = [^\n]*khung\.contentWindow\.moHost\?\.\(h\)/.test(v)); assert.ok(!v.includes("ssh: 'mo'"));
});
test('AC-50 khung ngoài phải blur trước focus: WebKit bỏ qua focus() ở phần tử đang là activeElement, hỏng luân phiên từng lần bấm', () => {
  const v = fs.readFileSync(path.join(__dirname, '..', 'shell.html'), 'utf8');
  assert.ok(/const moHost = [^\n]*khung\.blur\(\); khung\.focus\(\);/.test(v));
});
test('AC-51 chữ gõ lúc Host đang mở tới đúng Host đó, đủ từ ký tự đầu', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); for (const k of ['l', 's', 'Enter']) assert.ok(phim(s, k).chan);
  s.tra.shift()(); await ngat();
  assert.deepEqual(s.go, [['b', 'ls\r']]); assert.equal(s.cho(), ''); assert.deepEqual(s.vao, ['b']);
});
test('AC-51 đổi ý sang Host khác thì chữ đã gõ bị bỏ, không chạy ở đâu', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); phim(s, 'r'); phim(s, 'm'); s.mo('a'); s.tra.shift()(); await ngat();
  assert.deepEqual(s.go, []); assert.equal(s.chu(), ''); assert.equal(s.chon(), 'a');
});
test('AC-51 bấm lại đúng Host đang đợi thì giữ chữ đã gõ', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); phim(s, 'x'); s.mo('b'); s.tra.shift()(); await ngat();
  assert.deepEqual(s.go, [['b', 'x']]);
});
test('AC-51 Host mở lỗi thì chữ đã gõ bị bỏ, không rơi về Host cũ', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); phim(s, 'x'); s.tra.shift()({ loi: 'hỏng' }); await ngat();
  assert.deepEqual(s.go, []); assert.equal(s.chu(), '');
});
test('AC-51 chỉ giữ phím lúc đang đợi, không đụng phím tắt hay ô nhập', async () => {
  const s = dungMo(['a']);
  assert.ok(!phim(s, 'x').chan);
  s.mo('b'); await ngat();
  assert.ok(!phim(s, 'p', { metaKey: true }).chan); assert.ok(!phim(s, 'c', { ctrlKey: true }).chan); assert.ok(!phim(s, 'x', { isComposing: true }).chan);
  assert.ok(!phim(s, 'x', { target: { tagName: 'INPUT' } }).chan); assert.ok(!phim(s, 'ArrowUp').chan);
  assert.equal(s.chu(), '');
});
test('AC-51 Backspace sửa chữ đang giữ, hết chữ thì gửi đi', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); phim(s, 'é'); phim(s, 'x'); phim(s, 'Backspace'); assert.equal(s.chu(), 'é');
  phim(s, 'Backspace'); phim(s, 'Backspace'); assert.equal(s.chu(), '\x7f');
});
test('AC-51 terminal không kịp sẵn sàng thì báo rõ chữ chưa được gửi, không mất âm thầm', async () => {
  const s = dungMo(['a']); s.khongSan = true;
  const goc = global.setTimeout; const f = (x) => goc(x, 0);
  s.mo('b'); await ngat(); phim(s, 'x'); s.datGio(f); s.tra.shift()(); for (let i = 0; i < 1000 && s.cho(); i++) await new Promise((r) => goc(r, 2));
  assert.match(s.bao, /not sent/); assert.equal(s.cho(), ''); assert.deepEqual(s.go, []);
});
test('AC-51 cầu tắt giữa chừng thì không kẹt ở trạng thái đợi', async () => {
  const s = dungMo(['a']);
  s.mo('b'); await ngat(); phim(s, 'x'); s.napHong = true; s.tra.shift()({ loi: 'hỏng' }); await ngat();
  assert.equal(s.cho(), ''); assert.equal(s.chu(), ''); assert.deepEqual(s.vao, ['a']);
});
test('AC-51 lúc đợi Host mới, terminal cũ nhả focus nên phím không thể rơi vào đó', async () => {
  const s = dungMo(['a']); let nha = 0; s.dangGiu = { tagName: 'IFRAME', blur() { nha++; } };
  s.mo('b'); await ngat(); assert.equal(nha, 1);
});
test('AC-51 lúc đợi, focus ở ô nhập thì để yên', async () => {
  const s = dungMo(['a']); let nha = 0; s.dangGiu = { tagName: 'INPUT', blur() { nha++; } };
  s.mo('b'); await ngat(); assert.equal(nha, 0);
});

const khacDong = new Function(KHAC + ';return khacDong')();
test('AC-12 khác biệt chỉ ra dòng bên nào', () => {
  const k = khacDong(['a', 'xa', 'c'], ['a', 'gan', 'c']);
  assert.equal(k.dau, 1);
  assert.deepEqual(k.ra, [['+', 'gan'], ['-', 'xa']]);
});
test('AC-12 hai bản giống nhau thì rỗng', () => assert.equal(khacDong(['a'], ['a']).ra.length, 0));
test('AC-12 giữ dòng chung giữa hai chỗ đổi', () => {
  const k = khacDong(['1', 'x', '3', 'y'], ['1', 'p', '3', 'q']);
  assert.ok(k.ra.some(([d, t]) => d === ' ' && t === '3'));
});

// AC-122 (FR-65): bố cục panel và editor chạy đúng hàm thật (veKhung, veTerm, doiBo, kéo thả, tabLam, hienTab) trên DOM giả.
// Thay khối AC-57 cũ chốt tab Host và tab terminal chung thanh: FR-65 bỏ tab Host, terminal ở panel dưới hoặc cả nhóm lên hàng Tab tệp.
const TERM = trich('const vaoTerm=', '// Dải này hiện cả lúc xem tệp');
const KHUNG = trich('const veKhung=', 'const ve=()=>');
const HIENTAB = trich('const hienTab=', 'const dongTab=');
const BOCUC = trich('const nhoDoc=', 'let MAY=') + trich('// tabHien là Tab tệp đang thấy', 'const HAI_MS=');
function dungTab({ tep = ['/r/x'], tabs = [{ id: 1, dang: true }], bo = {} } = {}) {
  const S = { gui: [], focus: [], nho: {} };
  const lopCua = (n) => n.lop.split(' ').filter(Boolean);
  const the = (ten = '', lop = '') => {
    const n = { ten, lop, con: [], dataset: {}, style: { setProperty(k, v) { n.style[k] = v; } }, attr: {}, nghe: {}, hidden: false, parentNode: null,
      classList: { toggle(c, v) { const co = lopCua(n).filter((x) => x !== c); if (v === undefined) v = !lopCua(n).includes(c); n.lop = (v ? [...co, c] : co).join(' '); }, add(c) { n.classList.toggle(c, true); }, remove(...c) { c.forEach((x) => n.classList.toggle(x, false)); }, contains: (c) => lopCua(n).includes(c) },
      setAttribute(k, v) { n.attr[k] = String(v); },
      append(...x) { x.forEach((c) => { if (c.parentNode) c.parentNode.con = c.parentNode.con.filter((y) => y !== c); c.parentNode = n; n.con.push(c); }); },
      insertBefore(c, r) { n.append(c); const i = n.con.indexOf(r); if (i >= 0) { n.con.pop(); n.con.splice(i, 0, c); } },
      tat() { return n.con.flatMap((c) => [c, ...c.tat()]); },
      querySelectorAll: (s) => (s === ':scope>iframe' ? n.con.filter((c) => c.ten === 'iframe') : n.tat().filter((c) => lopCua(c).includes(s.slice(1)))),
      contains(c) { while (c && c !== n) c = c.parentNode; return !!c; },
      addEventListener(t, f) { (n.nghe[t] = n.nghe[t] || []).push(f); },
      remove() { n.parentNode.con = n.parentNode.con.filter((y) => y !== n); },
      querySelector(q) { n.qs = n.qs || {}; return n.qs[q] || (n.qs[q] = the(q)); }, get children() { return n.con; }, replaceChildren(...x) { n.con = []; n.append(...x); },
      scrollIntoView() {}, blur() {}, focus() { S.focus.push(n.ten); } };
    Object.defineProperty(n, 'textContent', { get: () => n.chu, set: (v) => { n.chu = v; n.con = []; } });
    return n;
  };
  const moc = {}; for (const id of ['#khung', '#ed', '#ed-dau', '#tabs', '#ed-than', '#chia-ke', '#pn', '#pn-dau', '#ttabs', '#cum', '#pn-than', '#pn-mo', '#tha', '#t-phien', '#rong', '#r-tua', '#r-phim', '#r-goi', '#t-tab', '#khoi-phuc']) moc[id] = the(id);
  moc['#ed-dau'].append(moc['#tabs'], moc['#pn-mo']); moc['#ed'].append(moc['#ed-dau'], moc['#ed-than']); moc['#pn-dau'].append(moc['#ttabs'], moc['#cum']); moc['#pn'].append(moc['#pn-dau'], moc['#pn-than']); moc['#khung'].append(moc['#rong'], moc['#ed'], moc['#chia-ke'], moc['#pn'], moc['#tha']);
  const trang = tep.map((d) => ({ duong: d, ten: d.split('/').pop(), el: the('div', 'trang') })); trang.forEach((b) => moc['#ed-than'].append(b.el));
  S.$ = (s) => (s === '#khung>iframe.hien' ? moc['#khung'].con.find((c) => c.ten === 'iframe' && c.lop.includes('hien')) || null : moc[s]);
  S.el = (ten, chu, lop) => { const n = the(ten, lop || ''); n.chu = chu; return n; };
  S.trang = trang; S.phien = { a: { url: 'u', con_phut: 200, han_phut: 240, tabs }, b: { url: 'v', con_phut: 200, han_phut: 240, tabs: [{ id: 9, dang: true }] } };
  const localStorage = { getItem: (k) => (k === 'jig-bo-cuc' ? JSON.stringify(bo) : null), setItem: (k, v) => { S.nho[k] = JSON.parse(v); } };
  const code = `let chon='a',PHIEN=S.phien,MAY=[],kyTerm='',kyTab='',TOI_DA=6,HAN_PHUT=240,doi='',dangMo='',vungCuoi='';const CHA='',FT={a:{tabs:S.trang,hien:S.trang.length?S.trang[0].duong:'',mo:{},o:'term',truoc:'tep'}},document={body:S.$('#khung')};
    const veRong=()=>{S.rong=(S.rong||0)+1},$=S.$,el=S.el,ft=h=>FT[h]||(FT[h]={tabs:[],hien:'',mo:{},o:'term',truoc:'term'}),bao=()=>{},han=m=>m+'',gio=m=>m+'',urlTerm=()=>'u',veTabs=()=>{},veTep=()=>{},huyHai=()=>{},theoTerm=()=>{},haiLan=(n,h,lam)=>lam(),veThanh=()=>{},veDai=()=>{},dongMenu=()=>{},vaoNoi=()=>{S.focus.push('noi')},setTimeout=()=>{};
    const gui=async(d,t)=>{S.gui.push([t.lam,t.id]);return {}},nap=async()=>{ve()},ve=()=>veKhung(),lay=async(d)=>{S.lay=(S.lay||[]).concat(d);return d.includes('/nghe')?{nghe:[]}:{cong:S.cong||[],luu:[]}};
    const KHOI_PHUC={},soTerm=n=>n+(n===1?' terminal':' terminals');${PTY_TRO};${BOCUC};${TERM};${KHUNG};${HIENTAB};thaVao($('#ed-dau'),'editor');thaVao($('#tha'),'panel');return {veKhung,tabLam,doiBo,hienTab,moCong,dongCong,pt:()=>PT,bo:()=>boCuc(),boCua:(h)=>boCuc(h),an:(v)=>{PN_AN=v;veKhung()},chon:(h)=>{chon=h;veKhung()},ft:()=>FT.a,termHien}`;
  Object.assign(S, new Function('S', 'localStorage', code)(S, localStorage));
  S.moc = moc; S.dai = moc['#ttabs']; S.khung = moc['#khung'];
  S.tabs = () => S.dai.con.filter((c) => c.lop.split(' ').includes('ttab') && !c.lop.includes('ttab-cong'));
  S.nut = (lop) => S.dai.con.find((c) => c.lop.split(' ').includes(lop));
  S.term = () => S.khung.con.find((c) => c.ten === 'iframe' && c.dataset.h === 'a');
  S.thay = (n) => !n.hidden;
  S.phat = (n, t, e = {}) => (n.nghe[t] || []).forEach((f) => f({ preventDefault() { e.chan = true; }, dataTransfer: { setData() {} }, relatedTarget: null, ...e }));
  S.veKhung();
  return S;
}
test('AC-122 bố cục panel có tệp: Tab tệp ở trên, panel terminal ở dưới, cùng lúc thấy cả hai; không còn tab mang tên Host', () => {
  const s = dungTab();
  assert.equal(s.bo(), 'panel'); assert.ok(s.thay(s.moc['#ed']) && s.thay(s.moc['#pn']) && s.thay(s.moc['#chia-ke']));
  assert.equal(s.dai.parentNode, s.moc['#pn-dau']); assert.ok(s.term().lop.includes('hien')); assert.ok(s.trang[0].el.lop.includes('hien'));
  assert.ok(!coMa(nguon, "nut(chon,((MAY.find(m=>m.ten===chon)"), 'veTabs không còn vẽ tab Host');
});
test('AC-122 không có tệp nào mở: panel terminal chiếm cả vùng, không có đường kẻ', () => {
  const s = dungTab({ tep: [] });
  assert.ok(s.moc['#ed'].hidden && s.thay(s.moc['#pn']) && s.moc['#chia-ke'].hidden); assert.ok(s.khung.lop.includes('pn-day')); assert.ok(s.term().lop.includes('hien'));
});
test('AC-122 panel luôn thấy mọi terminal và +: thêm terminal là một lần bấm, tệp vẫn ở trên', async () => {
  const s = dungTab({ tabs: [{ id: 1, dang: true }, { id: 2, dang: false }] });
  assert.equal(s.tabs().length, 2); assert.ok(s.nut('nut-moi'));
  s.nut('nut-moi').onclick(); await ngat();
  assert.deepEqual(s.gui, [['moi', undefined]]); assert.ok(s.thay(s.moc['#pn']) && s.trang[0].el.lop.includes('hien'));
});
test('AC-122 bấm terminal khác ở panel thì chọn đúng terminal, không đổi bố cục, tệp vẫn ở trên', async () => {
  const s = dungTab({ tabs: [{ id: 1, dang: true }, { id: 2, dang: false }] });
  s.tabs()[1].con[1].onclick(); await ngat();
  assert.deepEqual(s.gui, [['chon', 2]]); assert.equal(s.bo(), 'panel'); assert.ok(s.trang[0].el.lop.includes('hien'));
});
test('AC-122 nút Move terminals next to your files: cả nhóm terminal lên hàng Tab tệp, panel biến mất, terminal ra trước, iframe giữ nguyên (không nạp lại)', () => {
  const s = dungTab({ tabs: [{ id: 1, dang: true }, { id: 2, dang: false }] }); const f = s.term(), src = f.src;
  s.nut('nut-len').onclick();
  assert.equal(s.bo(), 'editor'); assert.equal(s.dai.parentNode, s.moc['#ed-dau']); assert.ok(s.moc['#pn'].hidden && s.moc['#chia-ke'].hidden && s.thay(s.moc['#ed']));
  assert.equal(s.term(), f); assert.equal(f.src, src); assert.equal(s.khung.con.filter((c) => c.ten === 'iframe' && c.dataset.h === 'a').length, 1);
  assert.ok(f.lop.includes('hien') && !s.trang[0].el.lop.includes('hien')); assert.equal(s.tabs()[0].attr['aria-selected'], 'true');
  assert.deepEqual(s.nho['jig-bo-cuc'], { a: 'editor' }); assert.ok(s.nut('nut-xuong') && !s.nut('nut-len'));
});
test('AC-122 bố cục editor: bấm Tab tệp thì tệp ra trước, terminal ẩn; Terminals to panel đưa về panel, terminal vẫn là terminal đang hiện', () => {
  const s = dungTab({ bo: { a: 'editor' } }); const f = s.term();
  s.tabs()[0].con[1].onclick(); assert.ok(f.lop.includes('hien') && !s.trang[0].el.lop.includes('hien'));
  s.hienTab('/r/x');
  assert.ok(!f.lop.includes('hien') && s.trang[0].el.lop.includes('hien')); assert.equal(s.tabs()[0].attr['aria-selected'], 'false');
  s.nut('nut-xuong').onclick();
  assert.equal(s.bo(), 'panel'); assert.equal(s.dai.parentNode, s.moc['#pn-dau']); assert.equal(s.term(), f); assert.ok(f.lop.includes('hien') && s.trang[0].el.lop.includes('hien'));
  assert.deepEqual(s.nho['jig-bo-cuc'], {});
});
test('AC-122 kéo tab terminal lên hàng Tab tệp: lúc kéo hàng tệp tô viền, thả là bố cục editor và terminal vừa kéo được chọn', async () => {
  const s = dungTab({ tabs: [{ id: 1, dang: true }, { id: 2, dang: false }] }); const hang = s.moc['#ed-dau'];
  s.phat(s.tabs()[1], 'dragstart');
  assert.ok(s.khung.lop.includes('keo-panel') && s.khung.lop.includes('dang-keo')); assert.ok(s.moc['#tha'].hidden);
  const e = {}; s.phat(hang, 'dragover', e); assert.ok(e.chan, 'hàng Tab tệp nhận thả');
  s.phat(hang, 'drop'); await ngat();
  assert.equal(s.bo(), 'editor'); assert.deepEqual(s.gui, [['chon', 2]]); assert.ok(!s.khung.lop.includes('dang-keo'));
});
test('AC-122 bố cục editor: kéo tab terminal hiện vùng thả ở nửa dưới, thả là về panel; thả lên chính hàng tab thì không đổi', () => {
  const s = dungTab({ bo: { a: 'editor' } });
  s.phat(s.tabs()[0], 'dragstart'); assert.ok(!s.moc['#tha'].hidden);
  const e = {}; s.phat(s.moc['#ed-dau'], 'dragover', e); assert.ok(!e.chan);
  s.phat(s.moc['#tha'], 'drop');
  assert.equal(s.bo(), 'panel'); assert.ok(s.moc['#tha'].hidden); assert.deepEqual(s.gui, []);
});
test('AC-122 ẩn panel: nút Hide panel ẩn panel và đường kẻ, Show terminals hiện ở hàng Tab tệp; không có tệp thì không có nút ẩn', () => {
  const s = dungTab(); s.nut('nut-an').onclick();
  assert.ok(s.moc['#pn'].hidden && s.moc['#chia-ke'].hidden && s.thay(s.moc['#pn-mo'])); assert.ok(!s.term().lop.includes('hien')); assert.equal(s.termHien(), false);
  assert.ok(!dungTab({ tep: [] }).nut('nut-an'));
});
test('AC-122 bố cục nhớ theo từng Host: Host này editor, Host kia vẫn panel', () => {
  const s = dungTab({ bo: { a: 'editor' } });
  assert.equal(s.boCua('a'), 'editor'); assert.equal(s.boCua('b'), 'panel');
  s.chon('b'); assert.equal(s.dai.parentNode, s.moc['#pn-dau']);
});
test('AC-122 Cmd+T ở bố cục editor mở terminal trên chính hàng đó, không bật lại panel', async () => {
  const s = dungTab({ bo: { a: 'editor' } }); s.hienTab('/r/x');
  await s.tabLam('moi'); await ngat();
  assert.equal(s.bo(), 'editor'); assert.ok(s.moc['#pn'].hidden); assert.ok(s.term().lop.includes('hien'));
});
test('AC-122 chưa có Phiên thì không hiện tab terminal, không hiện vùng làm việc', () => {
  const s = dungTab(); delete s.phien.a; delete s.phien.b; s.veKhung();
  assert.equal(s.dai.hidden, true); assert.ok(s.moc['#ed'].hidden && s.moc['#pn'].hidden && !s.moc['#rong'].hidden);
});
test('AC-122 phím Cmd+J, lệnh Move Terminals to Editor Area và Move Terminals to Panel đi qua cùng đường đổi bố cục', () => {
  assert.ok(coMa(nguon, "panel(){if(!PHIEN[chon])return;if(boCuc()==='editor')return doiBo('panel');"));
  assert.ok(coMa(nguon, "'bo-editor'(){if(PHIEN[chon])doiBo('editor')},'bo-panel'(){if(PHIEN[chon])doiBo('panel')}"));
  const v = fs.readFileSync(path.join(__dirname, '..', 'shell.html'), 'utf8');
  assert.ok(v.includes("['Move Terminals to Editor Area', '', trongSsh('bo-editor')]") && v.includes("['Move Terminals to Panel', '', trongSsh('bo-panel')]"));
});
test('AC-122 iframe ttyd không bao giờ đổi cha: chỉ hàng tab đổi chỗ, toạ độ đặt qua biến CSS', () => {
  assert.ok(!/(appendChild|append|insertBefore)\([^)]*iframe/.test(KHUNG.replace('h.append(f)', '')), 'veKhung chỉ thêm iframe mới vào #khung');
  assert.ok(/#khung>iframe\{position:absolute;left:var\(--tm-x/.test(nguon));
});

// AC-123 (FR-67): Ports là tab trong panel, không còn bảng nổi.
test('AC-123 panel có tab Ports kèm số cổng đang chuyển (25/11: ở cụm góc phải); AC-150: thanh Phiên không còn nút Ports, số chỉ ở tab', () => {
  const s = dungTab(); s.phien.a.cong = 2; s.veKhung();
  const cg = s.dai.con.find((c) => c.lop.includes('ttab-cong'));
  assert.ok(cg && !s.dai.con.some((c) => c.lop.includes('vr')));
  assert.equal(cg.con[0].con.find((c) => c.lop === 'dem').chu, '2');
  s.phien.a.cong = 0; s.veKhung(); assert.ok(!s.dai.con.find((c) => c.lop.includes('ttab-cong')).con[0].con.some((c) => c.lop === 'dem'));
  assert.ok(!/t-cong/.test(nguon), 'không còn nút Ports #t-cong hay số #t-cong-so');
});
test('AC-123 bấm tab Ports: bảng Ports chiếm chỗ terminal trong panel, tệp vẫn ở trên; bấm terminal là về terminal', async () => {
  const s = dungTab(); s.dai.con.find((c) => c.lop.includes('ttab-cong')).con[0].onclick(); await ngat();
  const pt = s.pt(); assert.ok(pt && !pt.hidden && pt.parentNode === s.moc['#pn-than'] && pt.lop.includes('pt-o')); assert.equal(pt.id, 'pt');
  assert.ok(!s.term().lop.includes('hien') && s.trang[0].el.lop.includes('hien')); assert.ok(s.lay.some((d) => d.includes('/ssh/cong?host=a')) && s.lay.some((d) => d.includes('/ssh/cong/nghe')));
  s.tabs()[0].con[1].onclick(); assert.ok(pt.hidden && s.term().lop.includes('hien'));
});
test('AC-123 bố cục editor: Ports mở thành tab trên hàng tệp, đóng được, không bật lại panel; AC-150: đóng rồi vẫn còn tab Ports để bấm mở lại', () => {
  const s = dungTab({ bo: { a: 'editor' } });
  const cg0 = s.dai.con.find((c) => c.lop.includes('ttab-cong'));
  assert.ok(cg0 && cg0.attr['aria-selected'] === 'false' && cg0.con.length === 1, 'chưa mở: có tab Ports, không có ×');
  s.moCong();
  const cg = s.dai.con.find((c) => c.lop.includes('ttab-cong'));
  assert.ok(cg && cg.attr['aria-selected'] === 'true' && s.pt().parentNode === s.moc['#ed-than'] && !s.pt().hidden); assert.ok(s.moc['#pn'].hidden);
  cg.con[1].onclick(); const cg2 = s.dai.con.find((c) => c.lop.includes('ttab-cong'));
  assert.ok(cg2.attr['aria-selected'] === 'false' && cg2.con.length === 1 && s.pt().hidden && s.term().lop.includes('hien'));
  cg2.con[0].onclick(); assert.ok(!s.pt().hidden && s.moc['#pn'].hidden && s.bo() === 'editor');
});
test('AC-123 kéo terminal lên khi đang xem Ports ở panel: Ports đi theo lên hàng tệp; về panel thì Ports vẫn được chọn', () => {
  const s = dungTab(); s.moCong(); s.doiBo('editor');
  assert.ok(s.dai.con.some((c) => c.lop.includes('ttab-cong') && c.attr['aria-selected'] === 'true'));
  s.doiBo('panel'); assert.ok(!s.pt().hidden && s.pt().parentNode === s.moc['#pn-than']);
});
test('AC-123 không còn bảng Ports nổi: không định vị theo nút, biểu mẫu Add port mở tại chỗ, mặc định Local forward, ô cổng Host theo cổng Mac', () => {
  const js = require('./nguon_cau.cjs').jsSsh();
  assert.ok(!/PT\.style\.(top|right)/.test(js) && coMa(js, "const p=el('div',null,'pt-o');p.id='pt';p.setAttribute('role','region')"));
  assert.ok(coMa(js, "if(v){f.kieu.value='L';congGoi();f.mac.focus()") && coMa(js, "else if(e.target===f.mac&&!f.xa.dataset.tay)f.xa.value=f.mac.value"));
  assert.ok(/<th>Mac<\/th><th>Host<\/th><th>Direction<\/th><th>Every time<\/th>/.test(js) && coMa(js, "'Stop'") && coMa(js, "Listening on the Host"));
});

const REVEAL = trich('let vungCuoi=', 'const theoTerm=') + trich('const theoTerm=', '// ttyd đọc tuỳ chọn');
const dungReveal = (o) => new Function('o', `const termHien=()=>o.panel;let chon='h';const CHA='x',PHIEN={h:{}},ve=[],mo=[],nap=[],dau=[];
  const document={activeElement:o.a||null},addEventListener=()=>{},parent={postMessage:(m)=>ve.push(m.duong)},bao=()=>{},ft=()=>o.t,tabHien=()=>o.b||null,moCay=async(h,d)=>{mo.push(d)},napTep=async(d)=>{nap.push(d)},gui=async()=>{dau.push(1);return{duong:'/term'}};
  ${PTY_TRO};${REVEAL}
  return theoTerm().then(()=>({ve,mo,nap,dau}));`)(o);
const CAY = { duong: '/srv' }, TEP = { duong: '/srv/app/src/a.txt' };
test('AC-79 đang xem tệp: reveal về đúng tệp, mở từng cấp, không hỏi terminal', async () => {
  const k = await dungReveal({ b: TEP, t: CAY, panel: false });
  assert.deepEqual([k.ve, k.mo, k.dau, k.nap], [['/srv/app/src/a.txt'], ['/srv/app', '/srv/app/src'], [], []]);
});
test('AC-79 tệp ngoài gốc của cây: đổi gốc về thư mục chứa tệp', async () => {
  const k = await dungReveal({ b: { duong: '/etc/nginx/a.conf' }, t: CAY, panel: false });
  assert.deepEqual([k.ve, k.nap, k.mo], [['/etc/nginx/a.conf'], ['/etc/nginx'], []]);
});
test('AC-79 chia đôi, con trỏ ở terminal: reveal theo terminal', async () => {
  const k = await dungReveal({ b: TEP, t: CAY, panel: true, a: { tagName: 'IFRAME' } });
  assert.deepEqual([k.ve, k.dau.length, k.nap], [[], 1, ['/term']]);
});
test('AC-79 chia đôi, con trỏ ở tệp: reveal theo tệp', async () => {
  const k = await dungReveal({ b: TEP, t: CAY, panel: true, a: { tagName: 'DIV', closest: () => true } });
  assert.deepEqual([k.ve, k.dau], [['/srv/app/src/a.txt'], []]);
});
test('AC-79 không có tệp đang xem: reveal theo terminal như cũ', async () => {
  const k = await dungReveal({ t: CAY, panel: false });
  assert.deepEqual([k.ve, k.dau.length, k.nap], [[], 1, ['/term']]);
});

// ── FR-63, FR-64: thanh Phiên, menu Session, hộp thoại. Chạy đúng khối mã của trang với một DOM giả nhỏ.
const PHIEN_KHOI = trich('// ── Phiên (FR-63', '// ── hết Phiên');
const GIO = trich('const han=m=>', 'const ft=');
function domGia() {
  const D = { active: null };
  const khop = (c, s) => (s === 'button' ? c.tag === 'button' : s === '[role=menuitem]' ? c.attr.role === 'menuitem' : s === '.chinh' ? c.lop.split(' ').includes('chinh') : false);
  const nut = (tag, chu, lop) => {
    const n = { tag, lop: lop || '', con: [], dataset: {}, attr: {}, hidden: false, title: '', chu: chu == null ? '' : String(chu),
      get className() { return n.lop; }, set className(v) { n.lop = v; },
      get textContent() { return n.chu + n.con.map((c) => c.textContent).join(''); }, set textContent(v) { n.chu = String(v); n.con = []; },
      setAttribute(k, v) { n.attr[k] = String(v); },
      append(...x) { n.con.push(...x); },
      tat() { return n.con.flatMap((c) => [c, ...c.tat()]); },
      querySelectorAll(s) { return n.tat().filter((c) => khop(c, s)); }, querySelector(s) { return n.querySelectorAll(s)[0] || null; },
      focus() { D.active = n; }, click() { if (n.onclick) n.onclick(); } };
    return n;
  };
  const ids = {};
  for (const id of ['#t-phien', '#t-tt', '#t-tt-ic', '#t-tt-chu', '#t-giu', '#t-gio', '#t-han', '#t-them', '#t-noi', '#t-menu', '#m-phien', '#hop', '#hop-the', '#hop-tua', '#hop-noi', '#hop-nut']) ids[id] = nut(id === '#t-menu' || id === '#t-noi' ? 'button' : 'div');
  ids['#m-phien'].hidden = true; ids['#hop'].hidden = true;
  ids['#hop-the'].append(ids['#hop-tua'], ids['#hop-noi'], ids['#hop-nut']);
  ids['#t-noi'].onclick = () => { D.noi = (D.noi || 0) + 1; };
  D.$ = (s) => (s === '#hop-nut .chinh' ? ids['#hop-nut'].querySelector('.chinh') : ids[s]);
  D.el = nut; D.ids = ids;
  return D;
}
const PHIEN_MAU = (them = {}) => ({ con_phut: 237, han_phut: 240, dut: false, tu_noi: false, ket_noi: 'xong', giu_tren_host: true, lan_noi: 0, toi_da_noi: 8,
  tabs: [{ id: '@0', ten: '' }, { id: '@1', ten: 'claude' }], ...them });
function dungPhien({ k = PHIEN_MAU(), giuHost = true, luu = 0, tra = {} } = {}) {
  const D = domGia(); Object.assign(D, { gui: [], vao: 0, gio: 1000, nap: 0, ketThuc: [], luu, tra, phien: { 'lab-cfm-remote': k } });
  const code = `let chon='lab-cfm-remote';const PHIEN=D.phien,HAI_MS=600,$=D.$,el=D.el,document={get activeElement(){return D.active}},Date={now:()=>D.gio};
    ${GIO};const soDoi=()=>D.luu,moLenh=()=>{D.lenh=(D.lenh||0)+1},nhaTerm=()=>{},vaoNoi=()=>{D.vao++},bao=t=>{D.bao=t},ketThuc=(h,ly)=>{D.ketThuc.push(h);D.ly=ly},nap=async()=>{D.nap++};
    const gui=async(d,t)=>{D.gui.push([d,t]);return D.tra};
    ${PHIEN_KHOI};GIU_HOST=D.giuHost;return {ttPhien,veThanh,mucPhien,noiHop,moMenu,dongMenu,phimMenu,hoiPhien,phimHop,hop:()=>HOP}`;
  D.giuHost = giuHost;
  Object.assign(D, new Function('D', code)(D));
  D.phim = (key, them = {}) => { const e = { key, preventDefault() { e.chan = true; }, stopPropagation() {}, ...them }; return e; };
  D.nutHop = () => D.ids['#hop-nut'].con; D.muc = () => D.ids['#m-phien'].con.filter((x) => x.attr.role === 'menuitem');
  return D;
}

test('AC-117 thanh Phiên ghi bằng chữ từng trạng thái, kèm màu và biểu tượng khác nhau', () => {
  const D = dungPhien();
  const ra = [['dang', {}], ['xong', {}], ['lai', { dut: true, tu_noi: true, lan_noi: 3 }], ['dut', { dut: true }]].map(([tt, x]) => D.ttPhien(PHIEN_MAU({ ket_noi: tt, ...x })));
  assert.deepEqual(ra.map((t) => t.chu), ['Connecting', 'Connected', 'Reconnecting (3 of 8)', 'Disconnected']);
  assert.deepEqual(ra.map((t) => t.kieu), ['tin', 'ok', 'vua', 'nang']);
  assert.equal(new Set(ra.map((t) => t.ic)).size, 4);
});
test('AC-117 cầu cũ chưa trả ket_noi thì suy từ dut và tu_noi; lượt tự nối chưa chạy vẫn ghi 1 of 8', () => {
  const D = dungPhien();
  assert.equal(D.ttPhien(PHIEN_MAU({ ket_noi: undefined, dut: true, tu_noi: true, lan_noi: 0 })).chu, 'Reconnecting (1 of 8)');
  assert.equal(D.ttPhien(PHIEN_MAU({ ket_noi: undefined, dut: true })).chu, 'Disconnected');
  assert.equal(D.ttPhien(PHIEN_MAU({ ket_noi: undefined })).chu, 'Connected');
});
test('AC-117 Host có tmux ghi Keeps running on Host; không có ghi Stops when disconnected; chưa biết thì không ghi (AC-150: chữ nằm ở vùng status ẩn, chấm và menu, không hiện trên hàng tab)', () => {
  const D = dungPhien(), n = D.ids['#t-noi'];
  D.veThanh(PHIEN_MAU());
  assert.equal(D.ids['#t-giu'].textContent, 'Keeps running on Host'); assert.ok(n.hidden, 'Connected: không có chấm');
  D.veThanh(PHIEN_MAU({ giu_tren_host: false, ket_noi: 'dut', dut: true }));
  assert.equal(D.ids['#t-giu'].textContent, 'Stops when disconnected'); assert.equal(n.title, 'Disconnected · Stops when disconnected · 3 h 57 m left. Click to reconnect.');
  D.veThanh(PHIEN_MAU({ giu_tren_host: null }));
  assert.equal(D.ids['#t-giu'].textContent, '');
});
test('AC-117 tắt giữ chạy ở cầu (giu_host false) thì luôn Stops when disconnected', () => {
  const D = dungPhien({ giuHost: false });
  assert.equal(D.ttPhien(PHIEN_MAU()).giu[0], 'Stops when disconnected');
});
test('AC-117 AC-150 còn từ 15 phút trở lên: không hiện giờ, không Extend; dưới 15 phút: giờ màu cảnh báo và Extend ngay cạnh', () => {
  const D = dungPhien();
  D.veThanh(PHIEN_MAU());
  assert.ok(D.ids['#t-han'].hidden && D.ids['#t-them'].hidden); assert.equal(D.ids['#t-gio'].textContent, '3 h 57 m left', 'giờ vẫn có trong vùng status ẩn');
  D.veThanh(PHIEN_MAU({ con_phut: 15 }));
  assert.ok(D.ids['#t-han'].hidden && D.ids['#t-them'].hidden);
  D.veThanh(PHIEN_MAU({ con_phut: 14 }));
  assert.ok(!D.ids['#t-han'].hidden); assert.equal(D.ids['#t-han'].textContent, '14 m left'); assert.ok(!D.ids['#t-them'].hidden);
  assert.equal(D.ids['#t-tt-chu'].textContent, 'Connected'); assert.ok(D.ids['#t-tt'].lop.includes('phien-tt--ok')); assert.ok(D.ids['#t-noi'].hidden);
});
test('AC-117 AC-150 đứt: chấm đỏ #t-noi hiện (bấm là Reconnect), chữ đầy đủ ở title và aria-label; Extend không hiện dù dưới 15 phút; đang nối lại thì chấm vàng', () => {
  const D = dungPhien(), n = D.ids['#t-noi'];
  D.veThanh(PHIEN_MAU({ ket_noi: 'dut', dut: true, con_phut: 10 }));
  assert.ok(!n.hidden); assert.ok(n.lop.includes('cham-noi--nang')); assert.ok(D.ids['#t-them'].hidden); assert.ok(D.ids['#t-tt'].lop.includes('phien-tt--nang')); assert.equal(D.ids['#t-tt-ic'].textContent, '✕');
  assert.equal(n.attr['aria-label'], 'Reconnect. Disconnected · Keeps running on Host · 10 m left');
  D.veThanh(PHIEN_MAU({ ket_noi: 'lai', dut: true, tu_noi: true, lan_noi: 3 }));
  assert.ok(!n.hidden && n.lop.includes('cham-noi--vua')); assert.match(n.title, /^Reconnecting \(3 of 8\) · Keeps running on Host · 3 h 57 m left\. Click to reconnect\.$/);
});
test('AC-117 AC-150 không ẩn sau rê chuột; chữ trạng thái ở vùng status ẩn khỏi mắt nhưng còn cho trình đọc màn hình; chấm đỏ, vàng chỉ từ token', () => {
  assert.ok(/\.cum\{flex:none/.test(nguon));
  assert.ok(!/\.(cum|cham-noi)[^{]*:hover\{[^}]*(display|visibility|opacity)/.test(nguon));
  assert.ok(/\.an-chu\{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset\(50%\)/.test(nguon) && /class="an-chu" id="t-phien" role="status"/.test(nguon));
  assert.ok(/\.cham-noi::before\{[^}]*background:var\(--nang\)\}\.cham-noi--vua::before\{background:var\(--vua\)\}/.test(nguon));
  assert.ok(/\.phien-gio\.it\{color:var\(--vua\)/.test(nguon));
});

test('AC-150 dòng đầu menu Session là chữ đầy đủ của Phiên (Connected · Keeps running on Host · giờ), không phải mục chọn; con trỏ vào mục chọn đầu', () => {
  const D = dungPhien(); D.moMenu();
  const dau = D.ids['#m-phien'].con[0];
  assert.equal(dau.lop, 'muc-tt'); assert.equal(dau.attr.role, 'presentation'); assert.equal(dau.textContent, 'Connected · Keeps running on Host · 3 h 57 m left');
  assert.equal(D.active, D.muc()[0]); assert.equal(D.muc()[0].dataset.lam, 'them');
});
test('AC-118 menu Session: Extend, Disconnect, End on Host, mỗi mục có dòng hậu quả; Reconnect chỉ khi đứt', () => {
  const D = dungPhien();
  assert.deepEqual(D.mucPhien(PHIEN_MAU()).map((x) => x.chu), ['Extend…', 'Saved Commands…', 'Disconnect', 'End on Host…']);
  assert.ok(D.mucPhien(PHIEN_MAU()).every((x) => x.ta.length > 10));
  assert.match(D.mucPhien(PHIEN_MAU()).find((x) => x.id === 'ngat').ta, /keep running on the Host/);
  assert.deepEqual(D.mucPhien(PHIEN_MAU({ ket_noi: 'lai', dut: true, tu_noi: true })).map((x) => x.id), ['noi', 'them', 'lenh', 'ngat', 'het']);
  assert.ok(D.mucPhien(PHIEN_MAU()).find((x) => x.id === 'het').nguy);
});
test('AC-118 Host không có tmux: không có End on Host, Disconnect báo terminal sẽ dừng', () => {
  const D = dungPhien();
  const ds = D.mucPhien(PHIEN_MAU({ giu_tren_host: false }));
  assert.deepEqual(ds.map((x) => x.id), ['them', 'lenh', 'ngat']); assert.match(ds[2].ta, /terminals stop/);
});
test('AC-118 menu dùng role menuitem, mở là con trỏ ở mục đầu, mũi tên đi vòng, Esc đóng và trả con trỏ về nút', () => {
  const D = dungPhien(); const m = D.ids['#m-phien'], b = D.ids['#t-menu'];
  D.moMenu();
  assert.equal(m.hidden, false); assert.equal(b.attr['aria-expanded'], 'true');
  assert.ok(D.muc().every((x) => x.attr.role === 'menuitem' && x.tabIndex === -1));
  assert.equal(D.active, D.muc()[0]);
  D.phimMenu(D.phim('ArrowUp')); assert.equal(D.active, D.muc()[3]);
  D.phimMenu(D.phim('ArrowDown')); assert.equal(D.active, D.muc()[0]);
  D.phimMenu(D.phim('ArrowDown')); assert.equal(D.active, D.muc()[1]);
  D.phimMenu(D.phim('End')); assert.equal(D.active, D.muc()[3]);
  const e = D.phim('Escape'); D.phimMenu(e);
  assert.ok(e.chan); assert.equal(m.hidden, true); assert.equal(b.attr['aria-expanded'], 'false'); assert.equal(D.active, b);
});
test('AC-182 menu Session có Saved Commands… (thay nút Commands trên hàng tab): chọn là mở bảng lệnh lưu sẵn, không mở hộp thoại', () => {
  const D = dungPhien();
  D.moMenu(); const m = D.muc()[1];
  assert.equal(m.dataset.lam, 'lenh'); m.click();
  assert.equal(D.lenh, 1); assert.equal(D.ids['#hop'].hidden, true); assert.equal(D.ids['#m-phien'].hidden, true);
});
test('AC-118 chọn Reconnect trong menu là bấm đúng nút Reconnect, không mở hộp thoại', () => {
  const D = dungPhien({ k: PHIEN_MAU({ ket_noi: 'dut', dut: true }) });
  D.moMenu(); D.muc()[0].click();
  assert.equal(D.noi, 1); assert.equal(D.ids['#hop'].hidden, true); assert.equal(D.ids['#m-phien'].hidden, true);
});
test('AC-118 Disconnect mở hộp thoại: tiêu đề, câu hậu quả có số, nút ghi đúng động từ và được chọn sẵn', () => {
  const D = dungPhien();
  D.moMenu(); D.muc()[2].click();
  assert.equal(D.ids['#hop'].hidden, false); assert.equal(D.ids['#m-phien'].hidden, true);
  assert.equal(D.ids['#hop-tua'].textContent, 'Disconnect lab-cfm-remote?');
  assert.match(D.ids['#hop-noi'].textContent, /^2 terminals will keep running on lab-cfm-remote \(Claude Code too\)\./, 'P:775: có tab claude thì nói Claude Code cũng chạy tiếp');
  assert.deepEqual(D.nutHop().map((x) => x.textContent), ['Cancel', 'Disconnect']);
  assert.equal(D.active, D.nutHop()[1]); assert.ok(D.nutHop()[1].lop.includes('j-nut--chinh'));
});
test('AC-118 Disconnect: Enter là đồng ý (sau HAI_MS, không nhận Enter giữ lặp), gửi /ssh/tat không có tren_host', async () => {
  const D = dungPhien();
  D.hoiPhien('ngat', () => { D.thoi = 1; });
  D.phimHop(D.phim('Enter')); assert.deepEqual(D.gui, []);
  D.gio += 700; D.phimHop(D.phim('Enter', { repeat: true })); assert.deepEqual(D.gui, []);
  D.phimHop(D.phim('Enter')); await ngat();
  assert.deepEqual(D.gui, [['/ssh/tat', { host: 'lab-cfm-remote' }]]); assert.equal(D.ids['#hop'].hidden, true);
  assert.deepEqual(D.ketThuc, ['lab-cfm-remote']); assert.equal(D.thoi, undefined);
});
test('AC-118 Esc là thôi: không gửi gì, con trỏ về chỗ đã mở hộp thoại', async () => {
  const D = dungPhien();
  D.hoiPhien('ngat', () => { D.thoi = 1; }); D.gio += 700;
  const e = D.phim('Escape'); D.phimHop(e); await ngat();
  assert.ok(e.chan); assert.deepEqual(D.gui, []); assert.equal(D.ids['#hop'].hidden, true); assert.equal(D.thoi, 1);
});
test('AC-118 bấm nút hành động ngay khi hộp thoại vừa mở (bấm đúp ở menu) không tính', async () => {
  const D = dungPhien();
  D.hoiPhien('ngat'); D.nutHop()[1].click(); await ngat();
  assert.deepEqual(D.gui, []); assert.equal(D.ids['#hop'].hidden, false);
  D.gio += 700; D.nutHop()[1].click(); await ngat();
  assert.equal(D.gui.length, 1);
});
test('AC-118 End on Host: nút vai nguy hiểm, không chọn sẵn; Enter không kích hoạt nó', async () => {
  const D = dungPhien();
  D.moMenu(); D.muc()[3].click(); D.gio += 700;
  assert.equal(D.ids['#hop-tua'].textContent, 'End everything on lab-cfm-remote?');
  assert.match(D.ids['#hop-noi'].textContent, /2 terminals on lab-cfm-remote, then disconnects/); assert.match(D.ids['#hop-noi'].textContent, /Terminal 1claude$/);
  const end = D.nutHop()[1];
  assert.equal(end.textContent, 'End 2 terminals'); assert.ok(end.lop.includes('j-nut--nguy')); assert.ok(!end.lop.includes('chinh'));
  assert.notEqual(D.active, end);
  D.active = null; D.phimHop(D.phim('Enter')); await ngat();
  assert.deepEqual(D.gui, []); assert.equal(D.ids['#hop'].hidden, false);
  D.phimHop(D.phim('Enter')); assert.equal(D.ids['#hop'].hidden, false);
  D.nutHop()[0].focus(); D.phimHop(D.phim('Enter')); await ngat();
  assert.deepEqual(D.gui, []); assert.equal(D.ids['#hop'].hidden, true);
});
test('AC-118 End on Host: Tab tới nút rồi Enter mới tắt trên Host, gửi tren_host true', async () => {
  const D = dungPhien();
  D.hoiPhien('het'); D.gio += 700;
  D.phimHop(D.phim('Tab')); assert.equal(D.active, D.nutHop()[1]);
  D.phimHop(D.phim('Enter')); await ngat();
  assert.deepEqual(D.gui, [['/ssh/tat', { host: 'lab-cfm-remote', tren_host: true }]]);
});
test('AC-118 hộp thoại bẫy con trỏ: Tab và Shift+Tab đi vòng trong các nút', () => {
  const D = dungPhien();
  D.hoiPhien('ngat'); const [huy, ngatN] = D.nutHop();
  const e = D.phim('Tab'); D.phimHop(e); assert.ok(e.chan); assert.equal(D.active, huy);
  D.phimHop(D.phim('Tab', { shiftKey: true })); assert.equal(D.active, ngatN);
});
test('AC-118 Host không tmux: hộp thoại Disconnect nói rõ terminal sẽ dừng, nút vai nguy hiểm; có tệp chưa lưu thì báo', () => {
  const D = dungPhien({ k: PHIEN_MAU({ giu_tren_host: false }), luu: 1 });
  D.hoiPhien('ngat');
  assert.match(D.ids['#hop-noi'].textContent, /^Your terminals will stop\. This Host has no tmux, so what runs in 2 terminals ends when you disconnect\./);
  assert.match(D.ids['#hop-noi'].textContent, /1 unsaved file stays open in Jig/);
  assert.ok(D.nutHop()[1].lop.includes('j-nut--nguy'));
});
test('FR-113 lamHop báo ketThuc vì sao Phiên thôi: Host có tmux là giu kèm số terminal, không tmux là ngat, End on Host là het', async () => {
  const D = dungPhien();
  D.hoiPhien('ngat'); D.gio += 700; D.phimHop(D.phim('Enter')); await ngat();
  assert.deepEqual(D.ly, { kieu: 'giu', n: 2 });
  const K = dungPhien({ k: PHIEN_MAU({ giu_tren_host: false }) });
  K.hoiPhien('ngat'); K.gio += 700; K.phimHop(K.phim('Enter')); await ngat();
  assert.equal(K.ly.kieu, 'ngat');
  const E = dungPhien();
  E.hoiPhien('het'); E.gio += 700; E.phimHop(E.phim('Tab')); E.phimHop(E.phim('Enter')); await ngat();
  assert.equal(E.ly.kieu, 'het');
});
test('AC-118 Host trả lỗi khi tắt thì báo, không coi là đã ngắt', async () => {
  const D = dungPhien({ tra: { loi: 'The Host did not answer, so Jig did not disconnect.' } });
  D.hoiPhien('het'); D.gio += 700; D.nutHop()[1].click(); await ngat();
  assert.match(D.bao, /did not disconnect/); assert.deepEqual(D.ketThuc, []);
});
test('AC-118 Extend… mở hộp thoại, Enter gia hạn đúng Phiên', async () => {
  const D = dungPhien();
  D.moMenu(); D.muc()[0].click(); D.gio += 700;
  assert.equal(D.nutHop()[1].textContent, 'Extend to 4 hours');
  D.phimHop(D.phim('Enter')); await ngat();
  assert.deepEqual(D.gui, [['/ssh/gia-han', { host: 'lab-cfm-remote' }]]); assert.equal(D.nap, 1);
});
test('AC-118 thao tác Phiên không còn bấm hai lần: không haiLan, không nút icon Disconnect, không nút End on Host rời trên thanh', () => {
  const js = require('./nguon_cau.cjs').jsSsh(), html = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.html'), 'utf8');
  assert.ok(!/t-ngat|t-het/.test(js + html));
  assert.ok(!/haiLan\([^)]*(disconnect|end on Host)/i.test(js));
  const dau = html.slice(html.indexOf('id="cum"'), html.indexOf('<div class="pn-than"'));
  assert.ok(dau.length > 100 && !dau.includes('j-nut--icon'));
  assert.ok(/id="t-menu" aria-haspopup="menu" aria-expanded="false" aria-controls="m-phien">Session ▾</.test(dau) && /id="m-phien" role="menu"/.test(dau));
  assert.ok(/role="dialog" aria-modal="true" aria-labelledby="hop-tua"/.test(html));
});
test('AC-118 Bảng lệnh vẫn có Disconnect Session và End on Host, cả hai mở cùng hộp thoại', () => {
  const shell = fs.readFileSync(path.join(__dirname, '..', 'shell.html'), 'utf8'), js = require('./nguon_cau.cjs').jsSsh();
  assert.ok(/\['Disconnect Session', '', \(\) => \{[^\]]*lenhSsh\('ngat'\)/.test(shell)); assert.ok(/\['End on Host', '', \(\) => \{[^\]]*lenhSsh\('het'\)/.test(shell));
  assert.ok(coMa(js, "ngat(){if(!PHIEN[chon])return vaoNoi();hoiPhien('ngat',vaoNoi)}") && coMa(js, "het(){if(!PHIEN[chon]||!GIU_HOST)return vaoNoi();hoiPhien('het',vaoNoi)}"));
});

// AC-120: chuột giữa trên tab chạy đúng hàm thật (veTabs, veTerm, haiLan, hộp thoại FR-64, dongTab, chuotGiua) trên DOM giả.
const VETABS = trich('const veTabs=', '// Ảnh dán');
const HOP_KHOI = trich('const dongHop=', 'const lamHop=');
const DONG_TAB = trich('// Tab chưa lưu hỏi', 'const CAI=');
function dungGiua({ tep = [{ duong: '/r/sach' }, { duong: '/r/doi', sua: true }], terms = [{ id: 1, dang: true }, { id: 2, dang: false }], luuHong = false } = {}) {
  const S = { chay: { ok: true, ranh: true }, bao: [], gui: [], luu: [], de: [], napTep: [], them: [], vao: 0, gio: 1000, active: null, luuHong };
  const lop = (n) => n.lop.split(' ');
  const the = (ten = '', l = '') => {
    const n = { ten, lop: l, con: [], dataset: {}, style: {}, attr: {}, nghe: {}, hidden: false, parentNode: null, title: '', chu: '',
      classList: { add(c) { if (!lop(n).includes(c)) n.lop += ' ' + c; }, remove(c) { n.lop = lop(n).filter((x) => x !== c).join(' '); }, toggle() {} },
      setAttribute(k, v) { n.attr[k] = String(v); },
      append(...x) { x.forEach((c) => { c.parentNode = n; n.con.push(c); }); }, insertBefore(c) { n.append(c); },
      remove() { if (n.parentNode) n.parentNode.con = n.parentNode.con.filter((y) => y !== n); n.parentNode = null; },
      tat() { return n.con.flatMap((c) => [c, ...c.tat()]); },
      querySelectorAll(s) { return n.tat().filter((c) => (s === 'button' ? c.ten === 'button' : s.startsWith('.') && lop(c).includes(s.slice(1)))); },
      querySelector(s) { return n.querySelectorAll(s)[0] || null; },
      closest(s) { let c = n; while (c && !lop(c).includes(s.slice(1))) c = c.parentNode; return c; },
      contains(c) { while (c && c !== n) c = c.parentNode; return !!c; },
      addEventListener(t, f) { (n.nghe[t] = n.nghe[t] || []).push(f); },
      scrollIntoView() {}, blur() {}, focus() { S.active = n; }, click() { if (n.onclick) n.onclick({ currentTarget: n }); } };
    Object.defineProperty(n, 'textContent', { get: () => n.chu + n.con.map((c) => c.textContent).join(''), set: (v) => { n.chu = String(v); n.con = []; } });
    return n;
  };
  const ids = {}; for (const id of ['#tabs', '#ttabs', '#khung', '#hop', '#hop-the', '#hop-tua', '#hop-noi', '#hop-nut']) ids[id] = the(id);
  ids['#hop'].hidden = true; ids['#hop-the'].append(ids['#hop-tua'], ids['#hop-noi'], ids['#hop-nut']);
  S.$ = (s) => (s === '#hop-nut .chinh' ? ids['#hop-nut'].querySelector('.chinh') : ids[s] || null);
  S.el = (ten, chu, l) => { const n = the(ten, l || ''); if (chu != null) n.chu = String(chu); return n; };
  S.FT = { a: { tabs: tep.map((x) => { const b = { host: 'a', duong: x.duong, ten: x.duong.split('/').pop(), el: the('div', 'trang'), ed: { sua: !!x.sua, doi: () => b.ed.sua } }; return b; }), hien: '/r/sach', mo: {} } };
  S.PHIEN = { a: { url: 'u', con_phut: 200, han_phut: 240, tabs: terms } };
  const code = `let PANEL=false,chon='a',PHIEN=S.PHIEN,MAY=[],kyTab='',kyTerm='',TOI_DA=6,HAN_PHUT=240,doi='',HOP=null;const CHA='',FT=S.FT,document={get activeElement(){return S.active}},Date={now:()=>S.gio};
    const $=S.$,el=S.el,ft=h=>FT[h],baoTep=()=>{S.baoTep=(S.baoTep||0)+1},coDoi=b=>!!b.ed&&b.ed.doi(),tabHien=()=>FT[chon].tabs.find(b=>b.duong===FT[chon].hien)||null,bao=c=>{if(c)S.bao.push(c)},han=m=>m+'',gio=m=>m+'',urlTerm=()=>'u',veTep=()=>{},theoTerm=()=>{},veThanh=()=>{},veDai=()=>{},dongMenu=()=>{},nhaTerm=()=>{},setTimeout=()=>7,clearTimeout=()=>{};
    const boCuc=()=>'panel',termHien=()=>true,congHien=()=>false,hienTab=d=>{FT[chon].hien=d},vaoNoi=()=>{S.vao++},ve=()=>{},gui=async(d,t)=>{S.gui.push([t.lam,t.id]);return t.lam==='chay'?(S.cho&&await S.cho,S.chay):S.dongKq||{}},nap=async()=>{};
    const luu=async(b,de)=>{if(de){S.de.push(b.duong);b.xung=false;b.ed.sua=false;return}S.luu.push(b.duong);if(S.luuHong)b.xung=true;else b.ed.sua=false};
    const moThem=(b,v)=>{S.them.push(v)},napTrang=async(h,b)=>{S.napTep.push([h,b.duong]);b.ed.sua=false};
    ${PTY_TRO};${HAI};${VETABS};${TERM};${HOP_KHOI};${DONG_TAB};return {veTabs,veTerm,phimHop,hoiTep,hop:()=>HOP}`;
  Object.assign(S, new Function('S', code)(S));
  S.ids = ids;
  S.ve = () => { S.kyLai(); S.veTabs(); S.veTerm(S.PHIEN.a, true); };
  S.kyLai = () => {};
  S.tabTep = (duong) => ids['#tabs'].con.find((d) => d.con[0].title === duong);
  S.tabTerm = (i) => ids['#ttabs'].con.filter((d) => lop(d).includes('ttab') && !lop(d).includes('ttab-cong'))[i];
  // Bấm chuột thật: mousedown rồi auxclick trên một phần tử con của tab, đi qua bộ nghe của hàng tab như trình duyệt nổi bọt.
  S.bam = (dich, button = 1) => { const hang = [ids['#tabs'], ids['#ttabs']].find((h) => h.contains(dich)); const ra = {};
    for (const t of ['mousedown', 'auxclick']) { const e = { button, target: dich, preventDefault() { ra[t] = true; } }; (hang.nghe[t] || []).forEach((f) => f(e)); }
    return ra; };
  S.nutHop = () => ids['#hop-nut'].con;
  S.phim = (key) => ({ key, preventDefault() {}, stopPropagation() {} });
  S.veTabs(); S.veTerm(S.PHIEN.a, true);
  return S;
}
test('AC-120 chuột giữa lên tab tệp không có thay đổi chưa lưu thì đóng ngay, không hỏi', () => {
  const s = dungGiua();
  const ra = s.bam(s.tabTep('/r/sach').con[0]);
  assert.deepEqual(s.FT.a.tabs.map((b) => b.duong), ['/r/doi']); assert.equal(s.ids['#hop'].hidden, true);
  assert.ok(ra.mousedown && ra.auxclick, 'chặn tự cuộn và hành vi mặc định của chuột giữa');
});
test('AC-120 chuột giữa vào vùng nào của tab cũng tính, kể cả nút × và thân tab', () => {
  const s = dungGiua({ tep: [{ duong: '/r/a' }, { duong: '/r/b' }] });
  s.bam(s.tabTep('/r/a')); s.ve(); s.bam(s.tabTep('/r/b').con[1]);
  assert.deepEqual(s.FT.a.tabs, []);
});
test('AC-120 chuột giữa lên tab tệp chưa lưu không đóng: hộp thoại Save, Discard, Cancel; Save chọn sẵn, Discard vai nguy hiểm', () => {
  const s = dungGiua();
  s.bam(s.tabTep('/r/doi').con[0]);
  assert.equal(s.FT.a.tabs.length, 2); assert.equal(s.ids['#hop'].hidden, false);
  assert.equal(s.ids['#hop-tua'].textContent, 'Save changes to doi?'); assert.match(s.ids['#hop-noi'].textContent, /changes are lost/);
  assert.deepEqual(s.nutHop().map((x) => x.textContent), ['Discard', 'Cancel', 'Save']);
  assert.equal(s.active, s.nutHop()[2]); assert.ok(s.nutHop()[0].lop.includes('j-nut--nguy') && !s.nutHop()[0].lop.includes('chinh'));
});
test('AC-120 tab chưa lưu: chuột giữa hai lần hay bấm vội trong HAI_MS không làm mất chữ', () => {
  const s = dungGiua();
  s.bam(s.tabTep('/r/doi').con[0]); s.bam(s.tabTep('/r/doi').con[0]);
  s.nutHop()[0].click(); s.phimHop(s.phim('Enter'));
  assert.equal(s.FT.a.tabs.length, 2); assert.deepEqual(s.luu, []); assert.equal(s.ids['#hop'].hidden, false);
});
test('AC-120 tab chưa lưu: Enter là Save, lưu được mới đóng', async () => {
  const s = dungGiua();
  s.bam(s.tabTep('/r/doi').con[0]); s.gio += 700; s.phimHop(s.phim('Enter')); await ngat();
  assert.deepEqual(s.luu, ['/r/doi']); assert.deepEqual(s.FT.a.tabs.map((b) => b.duong), ['/r/sach']); assert.equal(s.ids['#hop'].hidden, true);
});
test('AC-120 tab chưa lưu: lưu không được (xung đột) thì không đóng, chuyển sang tab đó cho thấy lỗi', async () => {
  const s = dungGiua({ luuHong: true });
  s.bam(s.tabTep('/r/doi').con[0]); s.gio += 700; s.nutHop()[2].click(); await ngat();
  assert.equal(s.FT.a.tabs.length, 2); assert.equal(s.FT.a.hien, '/r/doi');
});
test('AC-120 tab chưa lưu: Esc hay Cancel giữ nguyên tab, trả con trỏ về chỗ soạn; Discard mới bỏ chữ', async () => {
  const s = dungGiua();
  s.bam(s.tabTep('/r/doi').con[0]); s.gio += 700; s.phimHop(s.phim('Escape'));
  assert.equal(s.FT.a.tabs.length, 2); assert.equal(s.ids['#hop'].hidden, true); assert.equal(s.vao, 1);
  s.bam(s.tabTep('/r/doi').con[0]); s.gio += 700; s.nutHop()[1].click();
  assert.equal(s.FT.a.tabs.length, 2); assert.equal(s.vao, 2);
  s.bam(s.tabTep('/r/doi').con[0]); s.gio += 700; s.nutHop()[0].click(); await ngat();
  assert.deepEqual(s.FT.a.tabs.map((b) => b.duong), ['/r/sach']); assert.deepEqual(s.luu, []);
});
test('AC-120 nút × của tab chưa lưu mở cùng hộp thoại, không còn bấm hai lần (FR-69)', () => {
  const s = dungGiua();
  s.tabTep('/r/doi').con[1].click();
  assert.equal(s.ids['#hop'].hidden, false); assert.equal(s.tabTep('/r/doi').con[1].textContent, '×');
  assert.ok(!/haiLan\([^)]*Discard\?/.test(require('./nguon_cau.cjs').jsSsh()));
});
test('AC-120, FR-80 sửa 25/11: × hay chuột giữa trên tab terminal, shell rảnh thì đóng ngay một lần bấm, không hỏi, × không đổi thành chữ', async () => {
  const s = dungGiua();
  s.bam(s.tabTerm(1).con[1]); await ngat();
  assert.deepEqual(s.gui, [['chay', 2], ['dong', 2]]); assert.equal(s.ids['#hop'].hidden, true); assert.equal(s.tabTerm(1).con[2].textContent, '×');
});
test('FR-80 sửa 25/11: đang chạy lệnh thì hỏi bằng hộp thoại nêu lệnh, Cancel chọn sẵn; Cancel, Esc giữ tab; Close Terminal mới đóng', async () => {
  const s = dungGiua(); s.chay = { ok: true, ranh: false, lenh: 'htop' };
  s.tabTerm(1).con[2].click(); await ngat();
  assert.equal(s.ids['#hop'].hidden, false); assert.equal(s.ids['#hop-tua'].textContent, 'Close Terminal 2?');
  assert.equal(s.ids['#hop-noi'].textContent, '“htop” is still running in Terminal 2. Closing the terminal stops it.');
  assert.deepEqual(s.nutHop().map((x) => x.textContent), ['Cancel', 'Close Terminal']); assert.equal(s.active, s.nutHop()[0]); assert.ok(s.nutHop()[1].lop.includes('j-nut--nguy'));
  s.phimHop(s.phim('Escape')); await ngat(); assert.deepEqual(s.gui, [['chay', 2]]); assert.equal(s.ids['#hop'].hidden, true);
  s.tabTerm(1).con[2].click(); await ngat(); s.nutHop()[1].click(); await ngat(); assert.deepEqual(s.gui.at(-1), ['chay', 2], 'bấm vội trong HAI_MS không lọt');
  s.gio += 700; s.nutHop()[1].click(); await ngat(); assert.deepEqual(s.gui.at(-1), ['dong', 2]);
});
test('FR-80 sửa 25/11: không biết có lệnh chạy hay không thì vẫn hỏi, không đóng mù; tab đã đứt thì đóng luôn; lỗi thì báo, giữ tab', async () => {
  let s = dungGiua(); s.chay = { ok: true, ranh: null };
  s.tabTerm(1).con[2].click(); await ngat(); assert.match(s.ids['#hop-noi'].textContent, /^Jig could not tell if a command is running\./); assert.deepEqual(s.gui, [['chay', 2]]);
  s = dungGiua({ terms: [{ id: 1, dang: true }, { id: 2, dang: false, dut: true }] });
  s.tabTerm(1).con[2].click(); await ngat(); assert.deepEqual(s.gui, [['dong', 2]]);
  s = dungGiua(); s.chay = { loi: 'The Session has closed.' };
  s.tabTerm(1).con[2].click(); await ngat(); assert.deepEqual(s.bao, ['The Session has closed.']); assert.equal(s.ids['#hop'].hidden, true);
});
test('FR-80 sửa 25/11: trong lúc hỏi Host tab mờ, × khoá: bấm liền tay không gửi hai lần', async () => {
  const s = dungGiua(); let xong; s.cho = new Promise((f) => { xong = f; });
  s.tabTerm(1).con[2].click(); await ngat();
  const t = s.tabTerm(1); assert.ok(t.lop.includes('dang-dong')); assert.equal(t.attr['aria-busy'], 'true'); assert.equal(t.con[2].disabled, true);
  t.con[2].onclick({ currentTarget: t.con[2] }); await ngat(); assert.deepEqual(s.gui, [['chay', 2]]);
  xong(); await ngat(); assert.deepEqual(s.gui, [['chay', 2], ['dong', 2]]);
});
test('AC-120 tab không có × thì chuột giữa không làm gì: terminal cuối cùng; hàng Tab tệp không còn tab Host (FR-65)', async () => {
  const s = dungGiua({ terms: [{ id: 1, dang: true }] });
  assert.equal(s.tabTerm(0).querySelector('.tab-x'), null);
  s.bam(s.tabTerm(0).con[1]); s.gio += 700; s.bam(s.tabTerm(0).con[1]); await ngat();
  assert.ok(s.ids['#tabs'].con.every((d) => d.con[0].title.startsWith('/r/')));
  assert.deepEqual(s.gui, []); assert.equal(s.FT.a.tabs.length, 2); assert.equal(s.ids['#hop'].hidden, true);
});
test('AC-120 nút chuột trái hay phải không đóng tab và không bị chặn', async () => {
  const s = dungGiua();
  for (const b of [0, 2]) {
    for (const d of [s.tabTep('/r/sach').con[0], s.tabTep('/r/doi').con[0], s.tabTerm(1).con[1]]) {
      const ra = s.bam(d, b); assert.deepEqual(ra, {});
    }
  }
  await ngat();
  assert.equal(s.FT.a.tabs.length, 2); assert.deepEqual(s.gui, []); assert.equal(s.ids['#hop'].hidden, true); assert.equal(s.tabTerm(1).con[2].textContent, '×');
});
test('AC-120 chuột giữa chỉ nghe ở hàng tab tệp và hàng tab terminal, không ở khung xem trước hay terminal', () => {
  const js = require('./nguon_cau.cjs').jsSsh();
  assert.ok(coMa(js, "chuotGiua($('#tabs'));chuotGiua($('#ttabs'));"));
  assert.equal((js.match(/auxclick/g) || []).length, 1); assert.equal((js.match(/button\s*[!=]==\s*1\b/g) || []).length, 2);
});

// AC-121 (FR-62): breadcrumb của Explorer chạy đúng hàm thật trong shell.html trên DOM giả; bề rộng chữ giả 8 px mỗi ký tự.
const SHELL = fs.readFileSync(path.join(__dirname, '..', 'shell.html'), 'utf8');
const VET = SHELL.slice(SHELL.indexOf('  const nhaCua = (h) =>'), SHELL.indexOf('  const suaDuong = () =>'));
function dungVet(rong, duong, diaChi = 'lab-cfm@bastion.example:22302') {
  const S0 = { di: [] };
  const tao = (t, x, c) => ({ t, chu: x == null ? '' : String(x), lop: c || '', title: '', onclick: null });
  const vet = { con: [], title: '', clientWidth: rong, get scrollWidth() { return vet.con.reduce((n, c) => n + c.chu.length * 8 + 6, 0); }, set textContent(v) { vet.con = []; }, append(c) { vet.con.push(c); } };
  const f = new Function('tao', 'vet', 'F', 'S', 'guiTep', `${VET};return veVet`);
  const veVet = f(tao, vet, { host: 'h', duong }, { may: [{ ten: 'h', dia_chi: diaChi }] }, (m) => S0.di.push(m.duong));
  veVet(); return { vet, nut: () => vet.con.filter((c) => c.t === 'button'), di: S0.di };
}
test('AC-121 breadcrumb đủ chỗ thì hiện mọi đoạn, thư mục nhà của tài khoản ssh thành ~, rê thấy đường đầy đủ', () => {
  const v = dungVet(600, '/home/lab-cfm/projects/app');
  assert.deepEqual(v.nut().map((b) => b.chu), ['~', 'projects', 'app']); assert.equal(v.vet.title, '/home/lab-cfm/projects/app');
});
test('AC-121 breadcrumb hẹp thì cắt ở giữa: giữ đoạn đầu và đoạn cuối, … mang phần bị gộp; bấm … hay một đoạn là đi tới đúng thư mục', () => {
  const v = dungVet(220, '/home/lab-cfm/projects/phuonglh/factory-agent/cfm-devops-console');
  const ten = v.nut().map((b) => b.chu);
  assert.equal(ten[0], '~'); assert.equal(ten[1], '…'); assert.equal(ten[ten.length - 1], 'cfm-devops-console'); assert.ok(v.vet.scrollWidth <= 221 || ten.length === 3);
  const ba = v.nut()[1]; assert.match(ba.title, /projects\/phuonglh/); ba.onclick({ stopPropagation() {} });
  v.nut()[v.nut().length - 1].onclick({ stopPropagation() {} });
  assert.equal(v.di[1], '/home/lab-cfm/projects/phuonglh/factory-agent/cfm-devops-console'); assert.ok(v.di[0].startsWith('/home/lab-cfm/projects'));
});
test('AC-121 đường ngoài thư mục nhà bắt đầu từ /', () => {
  assert.deepEqual(dungVet(600, '/etc/nginx').nut().map((b) => b.chu), ['/', 'etc', 'nginx']);
});
test('AC-121 thanh bên là hàng Host rồi Explorer (FR-62 sửa 25/11, tests/chon_host.test.cjs); Explorer có biểu tượng kèm tooltip và menu … bằng chữ', () => {
  assert.ok(!SHELL.includes('id="ssh-tim"') && !SHELL.includes('id="ssh-ds"') && SHELL.includes('id="hp-nut" aria-haspopup="menu"'));
  assert.ok(SHELL.includes("['Open Host', 'cmd+o', () => moBang('host')]"));
  for (const t of ['Upload files here', 'Refresh', 'More: Show hidden files']) assert.ok(SHELL.includes(`title="${t}`), t);
  for (const t of ['Show Hidden Files', 'Parent Folder', 'Refresh', 'Upload Files…', 'New File', 'New Folder']) assert.ok(SHELL.includes(`>${t}<`), t);
});

// AC-124 (FR-68): màn rỗng chạy đúng veRong của trang trên DOM giả.
const RONG = trich('// Màn rỗng (FR-68):', '$(\'#r-tim\').oninput=');
function dungRong({ may, gan = [], giu = [], q = '' }) {
  const S = { mo: [], nho: {} };
  const the = (ten, chu, lop) => { const n = { ten, chu: chu == null ? '' : String(chu), lop: lop || '', con: [], dataset: {}, hidden: false, attr: {}, setAttribute(k, v) { n.attr[k] = v; }, append(...x) { n.con.push(...x); }, replaceChildren(...x) { n.con = [...x]; },
    get textContent() { return n.chu + n.con.map((c) => c.textContent).join(''); } }; return n; };
  const ids = { '#r-tim': { value: q }, '#r-gan': the('div'), '#r-tat': the('div') };
  const code = `let MAY=S.may,GIU=S.giu,dangMo='';const $=s=>S.ids[s],el=S.el,mo=h=>S.mo.push(h),nhoDoc=(k,m)=>k==='ssh-gan'?S.gan:m,nhoGhi=(k,v)=>{S.nho[k]=v};${RONG};return veRong`;
  Object.assign(S, { may, giu, gan, ids, el: the });
  S.veRong = new Function('S', code)(S); S.veRong();
  S.dong = (id) => ids[id].con.filter((c) => c.lop === 'r-dong'); S.ten = (id) => S.dong(id).map((d) => d.dataset.h);
  return S;
}
const MAY_R = ['lab-cfm-remote', 'codex-backend', 'cfm-new-local', 'lab-acn', 'lab-factory', 'lab-knowledge', 'leader-cld'].map((t) => ({ ten: t, dia_chi: 'u@' + t + ':22' }));
test('AC-124 màn rỗng: tối đa 5 Host gần đây theo lần mở gần nhất, mỗi Host có nút Open, Host đầu là nút chính; rồi mọi Host', () => {
  const s = dungRong({ may: MAY_R, gan: ['codex-backend', 'lab-cfm-remote', 'da-xoa', 'lab-acn', 'lab-factory', 'lab-knowledge', 'leader-cld'] });
  assert.deepEqual(s.ten('#r-gan'), ['codex-backend', 'lab-cfm-remote', 'lab-acn', 'lab-factory', 'lab-knowledge']);
  const nut = s.dong('#r-gan').map((d) => d.con[d.con.length - 1]); assert.ok(nut.every((b) => b.ten === 'button' && b.chu === 'Open')); assert.ok(nut[0].lop.includes('j-nut--chinh') && nut[1].lop.includes('j-nut--phu'));
  assert.equal(s.ten('#r-tat').length, 7); assert.equal(s.ids['#r-tat'].con[0].chu, 'All Hosts (7)');
});
test('AC-124 chưa mở Host nào bao giờ thì không có nhóm Recent; bấm một Host là mở và ghi vào Host gần đây', () => {
  const s = dungRong({ may: MAY_R }); assert.equal(s.ids['#r-gan'].hidden, true);
  s.dong('#r-tat')[2].onclick(); assert.deepEqual(s.mo, ['cfm-new-local']); assert.deepEqual(s.nho['ssh-gan'], ['cfm-new-local']);
});
test('AC-124 ô tìm lọc theo tên và địa chỉ, không phân biệt dấu; Host còn chạy trên Host ghi rõ', () => {
  const s = dungRong({ may: MAY_R, q: 'KNOW', giu: ['lab-knowledge'] });
  assert.deepEqual(s.ten('#r-tat'), ['lab-knowledge']); assert.match(s.ids['#r-tat'].textContent, /Terminals still running/);
});
test('AC-124 câu giải thích đúng với AC-114 và phím tắt chỉ là chữ phụ', () => {
  const h = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.html'), 'utf8');
  // P:654 (đối chiếu 23/11): câu nói Jig đọc ~/.ssh/config, dùng khoá SSH của bạn, không cài gì lên Host; Host còn terminal chạy thì nút Resume và số terminal (AC-114)
  assert.ok(h.includes('Jig reads Hosts from <code>~/.ssh/config</code> on this Mac and connects with your own SSH keys. Nothing is installed on the Host.') && !h.includes('Sessions end after'));
  assert.ok(/<p class="r-phim" id="r-phim">Shortcuts: <span class="j-phim">⌘O<\/span> open Host/.test(h) && !/<dl class="r-phim"/.test(h));
  assert.ok(h.indexOf('id="r-tim"') < h.indexOf('id="r-gan"') && h.indexOf('id="r-gan"') < h.indexOf('id="r-tat"'));
});

// AC-125 (FR-66): dải kết nối chạy đúng khối thật (ttPhien của FR-63 và khối dải) trên DOM giả, đồng hồ giả.
const DAI_KHOI = trich('// ── Dải kết nối (FR-66)', 'const veKhung=');
function dungDai({ k = PHIEN_MAU(), giuHost = true } = {}) {
  const D = { gio: 1000, hen: [], gui: [], nap: 0, vao: 0, tra: {}, phien: { h: k }, giuHost };
  const the = (tag, chu, lop) => {
    const n = { tag, lop: lop || '', con: [], dataset: {}, attr: {}, disabled: false, innerHTML: '', chu: chu == null ? '' : String(chu),
      get className() { return n.lop; }, set className(v) { n.lop = v; },
      get textContent() { return n.chu + n.con.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }, set textContent(v) { n.chu = String(v); n.con = []; },
      setAttribute(k2, v) { n.attr[k2] = String(v); }, append(...x) { n.con.push(...x); },
      tat() { return n.con.filter((c) => typeof c !== 'string').flatMap((c) => [c, ...c.tat()]); },
      nut() { return n.tat().filter((c) => c.tag === 'button'); }, click() { if (n.onclick) n.onclick(); } };
    return n;
  };
  D.ids = { '#dai': the('div') };
  const code = `let chon='h';const PHIEN=D.phien,$=s=>D.ids[s],el=D.el,Date={now:()=>D.gio},setTimeout=(f,ms)=>{D.hen.push([f,ms]);return D.hen.length},clearTimeout=n=>{if(n)D.hen[n-1]=null};
    const ft=()=>({duong:'/r'}),bao=t=>{D.bao=t},vaoNoi=()=>{D.vao++},hienTerm=()=>{D.term=1},nap=async()=>{D.nap++},gui=async(d,t)=>{D.gui.push([d,t]);return D.tra};
    ${GIO};${PHIEN_KHOI};GIU_HOST=D.giuHost;${DAI_KHOI};return {theoDai,veDai,noiDai}`;
  D.el = the;
  Object.assign(D, new Function('D', code)(D));
  // Một nhịp nap: cầu trả trạng thái mới, trang ghi nhận rồi vẽ lại.
  D.nhip = (them) => { if (them) Object.assign(D.phien.h, them); D.theoDai(D.phien, D.gio); D.veDai(); };
  D.dai = () => D.ids['#dai'].con[0] || null;
  D.chu = () => (D.dai() ? D.dai().con.find((c) => c.lop === 'dai-chu').textContent : D.ids['#dai'].textContent);  // chữ của dải, không gồm nhãn nút
  D.chayHen = () => { const ds = D.hen.filter(Boolean); D.hen = []; ds.forEach(([f]) => f()); };
  return D;
}
const LAI = { dut: true, tu_noi: true, ket_noi: 'lai', lan_noi: 2 }, DUT = { dut: true, tu_noi: false, ket_noi: 'dut', lan_noi: 8 }, XONG = { dut: false, tu_noi: false, ket_noi: 'xong', lan_noi: 0 };
test('AC-125 đứt kết nối, đang tự nối lại: dải Connection lost, lần thứ mấy trên 8, câu giữ chạy, nút Reconnect now', () => {
  const D = dungDai(); D.nhip(); assert.equal(D.dai(), null);
  D.nhip(LAI);
  assert.equal(D.chu(), 'Connection lost. Reconnecting (2 of 8)… Programs keep running on the Host.');
  assert.equal(D.dai().dataset.tt, 'vua'); assert.equal(D.dai().lop, 'dai-the');
  const nut = D.dai().nut(); assert.deepEqual(nut.map((x) => x.textContent), ['Reconnect now']); assert.ok(nut[0].lop.includes('j-nut--phu'));
  assert.equal(D.ids['#dai'].attr['aria-live'], 'polite');
  D.nhip({ lan_noi: 0 }); assert.match(D.chu(), /Reconnecting \(1 of 8\)/, 'lượt tự nối chưa chạy vẫn ghi 1 of 8');
  D.nhip({ lan_noi: 5 }); assert.match(D.chu(), /Reconnecting \(5 of 8\)/);
});
test('AC-125 Host không có tmux ghi Programs in the terminals have stopped; chưa biết thì bỏ câu; cầu tắt giữ chạy cũng là đã dừng', () => {
  let D = dungDai({ k: PHIEN_MAU({ ...LAI, giu_tren_host: false }) }); D.nhip();
  assert.equal(D.chu(), 'Connection lost. Reconnecting (2 of 8)… Programs in the terminals have stopped.');
  D = dungDai({ k: PHIEN_MAU({ ...LAI, giu_tren_host: null }) }); D.nhip();
  assert.equal(D.chu().trim(), 'Connection lost. Reconnecting (2 of 8)…'); assert.ok(!/Programs/.test(D.chu()));
  D = dungDai({ k: PHIEN_MAU(LAI), giuHost: false }); D.nhip();
  assert.match(D.chu(), /Programs in the terminals have stopped\.$/);
});
test('AC-125 nối lại xong: dải đổi sang Reconnected màu ok, còn qua nhịp hỏi kế, tắt đúng sau 3 s', () => {
  const D = dungDai(); D.nhip(LAI); D.gio += 2000; D.nhip(XONG);
  assert.equal(D.dai().dataset.tt, 'ok'); assert.ok(D.dai().lop.includes('ok'));
  assert.equal(D.chu(), 'Reconnected. Both terminals are where you left them.'); assert.deepEqual(D.dai().nut(), []);
  const hen = D.hen.filter(Boolean); assert.equal(hen.length, 1); assert.ok(hen[0][1] >= 3000 && hen[0][1] <= 3100, String(hen[0][1]));
  D.gio += 2000; D.nhip(); assert.match(D.chu(), /^Reconnected\./, 'nhịp hỏi 2 s sau vẫn giữ dải');
  D.gio += 1100; D.chayHen(); assert.equal(D.dai(), null); assert.equal(D.chu(), '');
  D.gio += 5000; D.nhip(); assert.equal(D.dai(), null, 'không hiện lại khi vẫn nối');
});
test('AC-125 Reconnected nói đúng số terminal; Host không tmux không hứa terminal còn nguyên', () => {
  for (const [tabs, cau] of [[[{ id: '@0' }], 'The terminal is where you left it.'], [[1, 2, 3].map((i) => ({ id: '@' + i })), 'All 3 terminals are where you left them.']]) {
    const D = dungDai({ k: PHIEN_MAU({ ...LAI, tabs }) }); D.nhip(); D.nhip(XONG); assert.equal(D.chu(), 'Reconnected. ' + cau);
  }
  const D = dungDai({ k: PHIEN_MAU({ ...LAI, giu_tren_host: false }) }); D.nhip(); D.nhip(XONG); assert.equal(D.chu().trim(), 'Reconnected.');
});
test('AC-125 đứt qua trạng thái Connecting rồi mới về Connected vẫn báo Reconnected', () => {
  const D = dungDai(); D.nhip(LAI); D.nhip({ dut: false, ket_noi: 'dang' }); assert.equal(D.dai(), null);
  D.nhip(XONG); assert.match(D.chu(), /^Reconnected\./);
});
test('AC-125 hết 8 lần: Could not reconnect với nút Reconnect chính, aria-live assertive, không tự tắt', () => {
  const D = dungDai(); D.nhip(LAI); D.nhip(DUT);
  assert.equal(D.dai().dataset.tt, 'nang'); assert.ok(D.dai().lop.includes('nang'));
  assert.equal(D.chu(), 'Could not reconnect after 8 tries. Programs keep running on the Host. Check the network, then reconnect.');
  const nut = D.dai().nut(); assert.deepEqual(nut.map((x) => x.textContent), ['Reconnect']); assert.ok(nut[0].lop.includes('j-nut--chinh'));
  assert.equal(D.ids['#dai'].attr['aria-live'], 'assertive'); assert.equal(D.hen.filter(Boolean).length, 0, 'không hẹn tắt');
  D.gio += 600000; D.nhip(); assert.match(D.chu(), /^Could not reconnect/);
  const D2 = dungDai({ k: PHIEN_MAU({ ...DUT, giu_tren_host: false }) }); D2.nhip();
  assert.equal(D2.chu(), 'Could not reconnect after 8 tries. Programs in the terminals have stopped. Check the network, then reconnect.');
});
test('AC-125 Phiên mới mở hay đang nối lần đầu: không có dải', () => {
  const D = dungDai({ k: PHIEN_MAU({ ket_noi: 'dang', giu_tren_host: null }) }); D.nhip(); assert.equal(D.dai(), null);
  D.nhip(XONG); assert.equal(D.dai(), null, 'chưa từng đứt thì không báo Reconnected');
});
test('AC-125 nhịp hỏi không đổi trạng thái thì không dựng lại dải: nút đang focus không mất, trình đọc màn hình không đọc lại', () => {
  const D = dungDai(); D.nhip(LAI); const cu = D.dai(); D.gio += 2000; D.nhip(); assert.equal(D.dai(), cu);
  D.nhip({ lan_noi: 3 }); assert.notEqual(D.dai(), cu);
});
test('AC-125 Reconnect now gửi /ssh/noi-lai đúng Host, chặn bấm lặp, giữ chỗ đang xem (không bật terminal)', async () => {
  const D = dungDai(); D.nhip(LAI); const b = D.dai().nut()[0]; b.click();
  assert.ok(b.disabled); await ngat();
  assert.deepEqual(D.gui, [['/ssh/noi-lai', { host: 'h', cay: '/r' }]]); assert.equal(D.nap, 1); assert.equal(D.vao, 1); assert.equal(D.term, undefined);
  D.tra = { loi: 'No route to host.' }; D.nhip(DUT); D.dai().nut()[0].click(); await ngat(); assert.equal(D.bao, 'No route to host.');
});
test('AC-125 dải là anh em ngay sau thanh Phiên, vùng status luôn có trong DOM; veKhung và nap gọi dải; màu chỉ từ token', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.html'), 'utf8'), js = require('./nguon_cau.cjs').jsSsh(), css = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.css'), 'utf8');
  assert.match(html, /<\/div>\s*<div class="dai" id="dai" role="status" aria-live="polite"><\/div>\s*<div id="than">/);
  assert.ok(!html.includes('id="dau"'), 'AC-150: không còn hàng thanh Phiên riêng'); assert.ok(html.indexOf('id="t-phien"') > html.indexOf('id="than"'), 'cụm Phiên nằm trên hàng tab trong vùng làm việc');
  assert.ok(coMa(js, 'veThanh(k)}else dongMenu(false);datTerm();gonHang();veDai()};')); assert.ok(coMa(js, 'forEach(ketThuc);theoDai(PHIEN,Date.now());'));
  const khoi = css.slice(css.indexOf('/* Dải kết nối (FR-66)'));
  assert.ok(khoi.length > 100); assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(/i.test(khoi), 'không mã màu rời');
  for (const t of ['--vua-soft', '--ok-soft', '--nang-soft', 'var(--vua)', 'var(--ok)', 'var(--nang)']) assert.ok(khoi.includes(t), t);
  assert.ok(/\.dai:empty\{display:none\}/.test(khoi));
});
test('AC-125 nhịp hỏi trạng thái khi có Phiên là 2 s để dải hiện trong 3 s (SM-16); không có Phiên vẫn 30 s', () => {
  const js = require('./nguon_cau.cjs').jsSsh();
  const ms = +/const NHIP_MS\s*=\s*(\d+)[,;]/.exec(js)[1]; assert.ok(ms <= 2000, String(ms));
  assert.ok(coMa(js, 'nhip=setTimeout(nap,skSong?NHIP_SK_MS:Object.keys(PHIEN).length?NHIP_MS:30000)'), 'SSE sống (FR-75) thì hỏi thưa; không thì như cũ');
});

// AC-126 (FR-69): Reload from Host khi có thay đổi chưa lưu và Overwrite khi xung đột hỏi bằng hộp thoại của FR-64, chạy hoiTep thật trong khối dongTab.
test('AC-126 Reload from Host khi chưa lưu: hộp thoại hai nút, Discard Changes vai nguy hiểm không chọn sẵn, con trỏ ở Cancel, menu More đóng', () => {
  const s = dungGiua(); const b = s.FT.a.tabs[1]; s.hoiTep(b, 'lay');
  assert.equal(s.ids['#hop'].hidden, false); assert.deepEqual(s.them, [false]);
  assert.equal(s.ids['#hop-tua'].textContent, 'Discard your changes to doi?');
  assert.equal(s.ids['#hop-noi'].textContent, 'Reload from Host replaces this tab with the file on a. Your unsaved changes are lost.');
  assert.deepEqual(s.nutHop().map((x) => x.textContent), ['Cancel', 'Discard Changes']);
  assert.ok(s.nutHop()[1].lop.includes('j-nut--nguy') && !s.nutHop()[1].lop.includes('chinh')); assert.equal(s.active, s.nutHop()[0]);
  assert.equal(s.hop().h, 'a', 'Phiên mất thì nap đóng hộp thoại');
});
test('AC-126 Reload from Host: Enter là Cancel, Esc thôi; chữ còn nguyên, con trỏ về trình soạn', async () => {
  const s = dungGiua(); const b = s.FT.a.tabs[1];
  s.hoiTep(b, 'lay'); s.gio += 700; s.phimHop(s.phim('Enter')); await ngat();
  assert.deepEqual(s.napTep, []); assert.equal(s.ids['#hop'].hidden, true); assert.equal(s.vao, 1); assert.ok(b.ed.doi());
  s.hoiTep(b, 'lay'); s.gio += 700; s.phimHop(s.phim('Escape')); await ngat();
  assert.deepEqual(s.napTep, []); assert.equal(s.vao, 2);
});
test('AC-126 Reload from Host: bấm đúp hay Enter trong HAI_MS không lọt qua; bấm Discard Changes sau đó mới đọc lại từ Host', async () => {
  const s = dungGiua(); const b = s.FT.a.tabs[1];
  s.hoiTep(b, 'lay'); s.nutHop()[1].click(); s.phimHop(s.phim('Enter')); await ngat();
  assert.deepEqual(s.napTep, []); assert.equal(s.ids['#hop'].hidden, false);
  s.gio += 700; s.nutHop()[1].click(); await ngat();
  assert.deepEqual(s.napTep, [['a', '/r/doi']]); assert.equal(s.ids['#hop'].hidden, true);
});
test('AC-126 Overwrite khi xung đột: hộp thoại nói rõ mất bản trên Host, Enter là Cancel, bấm Overwrite sau HAI_MS mới ghi đè', async () => {
  const s = dungGiua(); const b = s.FT.a.tabs[1]; b.xung = true;
  s.hoiTep(b, 'de');
  assert.equal(s.ids['#hop-tua'].textContent, 'Overwrite doi on a?'); assert.match(s.ids['#hop-noi'].textContent, /changes made on the Host are lost\..*Show diff/);
  assert.deepEqual(s.nutHop().map((x) => x.textContent), ['Cancel', 'Overwrite']); assert.ok(s.nutHop()[1].lop.includes('j-nut--nguy') && !s.nutHop()[1].lop.includes('chinh'));
  assert.equal(s.active, s.nutHop()[0]);
  s.nutHop()[1].click(); await ngat(); assert.deepEqual(s.de, [], 'bấm đúp nút Overwrite trên thanh không lọt qua');
  s.gio += 700; s.phimHop(s.phim('Enter')); await ngat(); assert.deepEqual(s.de, []); assert.equal(s.ids['#hop'].hidden, true);
  s.hoiTep(b, 'de'); s.gio += 700; s.nutHop()[1].click(); await ngat();
  assert.deepEqual(s.de, ['/r/doi']); assert.equal(s.vao, 2, 'xong thì con trỏ về trình soạn');
});
test('AC-126 tab đóng trong lúc hộp thoại mở thì nút hành động không làm gì', async () => {
  const s = dungGiua(); const b = s.FT.a.tabs[1]; s.hoiTep(b, 'lay'); s.FT.a.tabs.splice(1, 1);
  s.gio += 700; s.nutHop()[1].click(); await ngat(); assert.deepEqual(s.napTep, []); assert.deepEqual(s.de, []);
});
test('AC-126 nút Reload from Host và Overwrite đi qua hộp thoại, không còn haiLan; Bảng lệnh bấm đúng nút trong menu, không mở menu để hỏi', () => {
  const js = require('./nguon_cau.cjs').jsSsh();
  assert.ok(coMa(js, "const nap2=muc('Reload from Host','Replace this tab with the file on the Host',roi(()=>(coDoi(b)?hoiTep(b,'lay'):napTrang(h,b))),);"));
  assert.ok(coMa(js, "b.nutDe=nut('Overwrite','Replace the file on the Host with your edits',()=>hoiTep(b,'de'),'j-nut--nguy');"));
  assert.ok(!/haiLan\([^;]*(Discard changes|overwrite)/i.test(js));
  assert.ok(coMa(js, "'tep-nut'(k){const b=tabHien(),n=b&&b.tepNut[k];if(!n||n.style.display==='none')return;n.click()}"));
});
test('AC-126 cú bấm thứ hai của bấm đúp rơi vào nền hộp thoại không kéo con trỏ khỏi nút: Enter vẫn là Cancel', () => {
  const js = require('./nguon_cau.cjs').jsSsh();
  const m = /\$\('#hop'\)\.addEventListener\('mousedown',\s*(e\s*=>\s*\{[\s\S]*?\n?\})\);/.exec(js); assert.ok(m, 'có bộ nghe mousedown ở #hop');
  const f = new Function('return ' + m[1])();
  const e = (nut) => { const x = { target: { closest: (s) => (s === 'button' && nut ? {} : null) }, preventDefault() { x.chan = true; } }; return x; };
  const nen = e(false); f(nen); assert.ok(nen.chan, 'bấm nền: giữ con trỏ');
  const nut = e(true); f(nut); assert.ok(!nut.chan, 'bấm nút: để trình duyệt xử lý như thường');
});

// AC-160: khớp prototype. Chạy hàm thật (veVet, hangTep, veRong, veTabs) trên DOM giả; phần chỉ là hình thức thì kiểm luật CSS và token.
test('AC-160 breadcrumb đủ chỗ cho thư mục đầu thì giữ nó: ~ / projects / … / cfm-devops-console như prototype; chật hơn thì mới gộp cả thư mục đầu', () => {
  const d = '/home/lab-cfm/projects/phuonglh/factory-agent/cfm-devops-console';
  assert.deepEqual(dungVet(300, d).nut().map((b) => b.chu), ['~', 'projects', '…', 'cfm-devops-console']);
  assert.deepEqual(dungVet(220, d).nut().map((b) => b.chu), ['~', '…', 'cfm-devops-console']);
  const v = dungVet(300, d); v.nut()[2].onclick({ stopPropagation() {} }); assert.equal(v.di[0], '/home/lab-cfm/projects/phuonglh/factory-agent');
});
test('AC-160 breadcrumb không để đoạn cuối co chữ khi còn gộp được: xét cả bề rộng chữ của nút cuối', () => {
  assert.ok(SHELL.includes('const chat = () => { const c = vet.lastElementChild; return vet.scrollWidth > vet.clientWidth + 1 || (!!c && c.scrollWidth > c.clientWidth + 1); };'));
});
test('AC-160 hàng Cây tệp như prototype: mũi, biểu tượng, tên không đuôi /; tệp chưa lưu có chấm và trình đọc màn hình nghe được', () => {
  const HANG = SHELL.slice(SHELL.indexOf('  const moTermTai ='), SHELL.indexOf('  const veCay ='));
  const tao = (the, chu, lop) => { const n = { the, chu: chu == null ? '' : String(chu), lop: lop || '', con: [], dataset: {}, style: {}, attr: {}, title: '', classList: { add: (c) => { n.lop += ' ' + c; } },
    setAttribute(k, v) { n.attr[k] = String(v); }, append(...x) { n.con.push(...x); }, focus() {} }; return n; };
  const { hangTep } = new Function('tao', `let chonCay='';const F={hien:'',mo:{},doi:['/r/b.txt']},khung={focus(){}},menuThu=()=>false,moNav=()=>{},chonHang=()=>{},coTep=()=>'',guiTep=()=>{};${HANG};return {hangTep}`)(tao);
  const tm = hangTep({ ten: 'app', thu_muc: true }, '/r/app', 1, false).con[0], a = hangTep({ ten: 'a.txt' }, '/r/a.txt', 0, false).con[0], b = hangTep({ ten: 'b.txt' }, '/r/b.txt', 0, false).con[0];
  assert.deepEqual(tm.con.map((n) => n.lop), ['st-mui', 'st-ic', 'st-ten']); assert.equal(tm.con[2].chu, 'app'); assert.equal(tm.chu, '');
  assert.deepEqual(a.con.map((n) => n.lop), ['st-mui', 'st-ic', 'st-ten']); assert.equal(a.attr['aria-label'], undefined);
  assert.deepEqual(b.con.map((n) => n.lop), ['st-mui', 'st-ic', 'st-ten', 'st-doi']); assert.equal(b.attr['aria-label'], 'b.txt, unsaved changes');
  assert.match(tm.style.paddingLeft, /var\(--k-4\) \+ 1 \* var\(--k-6\)/);
  assert.ok(SHELL.includes(', F.hien, F.doi, F.doc'), 'cây vẽ lại khi danh sách tệp chưa lưu đổi');
});
test('AC-160 trang SSH báo Khung danh sách tệp chưa lưu, chỉ khi trạng thái chưa lưu của tab đổi; đóng tab cũng báo', () => {
  const js = require('./nguon_cau.cjs').jsSsh();
  assert.ok(coMa(js, 'doi:t?t.tabs.filter(coDoi).map(b=>b.duong):[]'));
  assert.ok(coMa(js, 'const baoDoi=b=>{const c=coDoi(b);if(c===!!b.daBaoDoi)return;b.daBaoDoi=c;baoTep();};'));
  assert.equal((js.match(/baoDoi\(b\)/g) || []).length, 3);
  assert.ok(coMa(js, 'bo.forEach(b=>{t.tabs.splice(t.tabs.indexOf(b),1);b.el.remove();if(b.bar)b.bar.remove();});baoTep();'));  // boTab, chung cho đóng một tab và nhiều tab (FR-138)
});
test('AC-160 màn rỗng ghi số terminal còn chạy (2 terminals running) khi cầu đếm được, không thì ghi chung', () => {
  const code = `let MAY=S.may,GIU=S.giu,dangMo='';const $=s=>S.ids[s],el=S.el,mo=()=>{},nhoDoc=(k,m)=>m,nhoGhi=()=>{};${RONG};GIU_SO=S.so;return veRong`;
  const the = (ten, chu, lop) => { const n = { ten, chu: chu == null ? '' : String(chu), lop: lop || '', con: [], dataset: {}, hidden: false, attr: {}, setAttribute(k, v) { n.attr[k] = v; }, append(...x) { n.con.push(...x); }, replaceChildren(...x) { n.con = [...x]; },
    get textContent() { return n.chu + n.con.map((c) => c.textContent).join(''); } }; return n; };
  for (const [so, chu] of [[{ a: 2 }, '2 terminals running'], [{ a: 1 }, '1 terminal running'], [{}, 'Terminals still running']]) {
    const S = { may: [{ ten: 'a', dia_chi: 'u@a' }, { ten: 'b', dia_chi: 'u@b' }], giu: ['a'], so, el: the, ids: { '#r-tim': { value: '' }, '#r-gan': the('div'), '#r-tat': the('div') } };
    new Function('S', code)(S)();
    const d = S.ids['#r-tat'].con.filter((c) => c.lop === 'r-dong');
    assert.equal(d[0].con.find((c) => c.lop === 'r-meta').chu, chu); assert.ok(!d[1].con.some((c) => c.lop === 'r-meta'));
  }
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'cau', 'mac_tmux.py'), 'utf8').includes('"giu_so": keep_count'));
});
test('AC-160 tab tệp chưa lưu mang lớp doi và nhãn đọc được, tên không còn tiền tố ●; tab đã lưu thì không', () => {
  const s = dungGiua();
  const doi = s.tabTep('/r/doi'), sach = s.tabTep('/r/sach');
  assert.ok(doi.lop.split(' ').includes('doi') && !sach.lop.split(' ').includes('doi'));
  assert.equal(doi.con[0].chu, 'doi'); assert.equal(doi.con[0].attr['aria-label'], 'doi, unsaved changes'); assert.equal(sach.con[0].attr['aria-label'], undefined);
});
test('AC-160 hình thức theo prototype đi qua token và component: thanh hoạt động, huy hiệu, tab tệp, hàng đường dẫn, lề terminal, màn rỗng', () => {
  const tok = fs.readFileSync(path.join(__dirname, '..', 'ui', 'token.css'), 'utf8'), css = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.css'), 'utf8');
  // FR-167 (Midnight, Q-M9): một theme; token 1.22 còn là bí danh một lần của token Midnight. Mục rail đang chọn là .rail-item.on của prototype (ui/ui.css)
  for (const t of ['--faint:', '--select:', '--on-ok:', '--ic-mui:']) assert.equal(tok.split(t).length, 2, t + ' khai một lần');
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'ui', 'ui.css'), 'utf8').includes('.rail-item.on{background:var(--surface-3);color:var(--ink)}') && SHELL.includes("a.classList.toggle('on', a.dataset.man === man)") && SHELL.includes('background:var(--ok);color:var(--on-ok)'));
  assert.ok(SHELL.includes('.st-dong.dang{background:var(--select)}') && SHELL.includes('.tm>.st-ic{background:var(--accent)'));
  assert.ok(css.includes('#tabs .j-tab.doi:not(:hover) .j-tab-x:not(:focus-visible)::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--ink)}'));
  assert.ok(css.includes('#tabs .j-tab:not([aria-selected=true]):not(:hover):not(.doi) .j-tab-x:not(:focus-visible){opacity:0}'));
  // Hàng đường dẫn tệp của AC-160 (dòng 26, 27 ở doi-chieu.md) đã bỏ theo AC-151: cỡ và số dòng lên hàng Tab tệp, co trước, đường dẫn ở menu ….
  assert.ok(css.includes('.trang>.trang-dau{display:none}') && css.includes('.trang-dau .tt{flex:0 1000 auto;') && !css.includes('.trang-dau .dg{'));
  // AC-185 gom luật lề cho cả khung xterm.js (.xt): iframe vẫn phải nằm trong bộ chọn của luật 12/16
  assert.match(css, /(^|[,}\n])#khung>iframe(,[^{]*)?\{box-sizing:border-box;padding:var\(--k-5\) var\(--k-6\)\}/);
  assert.ok(css.includes('.r-hop>.goi{font-size:var(--co-than)}') && css.includes('.r-dong .cham{background:var(--faint)}'));
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css.slice(css.indexOf('Khớp prototype (AC-160)'))), 'khối AC-160 không có mã màu rời');
});

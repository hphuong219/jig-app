// FR-319 Upload Folder, phía trang (man/ssh/trang/sh.js, sh-lib.js): AC-751 menu và input webkitdirectory, AC-752 giữ cấu trúc,
// AC-753 kéo thả (Entries API giả trả lô 100 như WebKit), AC-754 một hộp gộp, AC-755/756 chặn ở trang trước mọi lời gọi cầu,
// AC-757 một hàng mỗi thư mục và Cancel, AC-758 đếm lời gọi (không đo giây), AC-761 bỏ rác Finder, AC-763 câu báo tệp ẩn, symlink không lên.
// WebKit thật không đưa tệp ẩn, symlink cho trang (tests/e2e_ssh_len_thu_muc_wk.sh); .env trong đồ giả ở AC-761 chỉ kiểm bộ lọc rác không ăn nhầm.
// Cầu giả: /ssh/len-thu-muc trả theo hợp đồng đợt 1 (ban-giao/dot1-cau.md); /ssh/len là XHR giả (tự trả hay do test trả).
// Không trễ thật: «đang chờ» là Promise chưa trả; đồng hồ là Date.now giả. Tầng: check.
const test = require('node:test');
const assert = require('node:assert');
const { napSsh } = require('./sh_nap.cjs');

const HOME = '/home/u';
const APP = HOME + '/app';
const H = 'uat-app-01';
const P = 'cfm-prod-db';
const FS = {
  [HOME]: () => [{ ten: 'app', thu_muc: true, co: 4096, luc: 100 }, { ten: 'notes.md', thu_muc: false, co: 30, luc: 100 }],
  [APP]: () => [{ ten: 'a.log', thu_muc: false, co: 10, luc: 100 }],
};
const MAY = [{ ten: H, dia_chi: '10.20.41.11' }, { ten: P, dia_chi: '10.20.61.5' }];
const phien = (h) => ({ may: MAY, phien: { [h]: { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] } }, giu: [], giu_so: {}, giu_host: true });
const info = { env: {}, env_host: { [H]: 'UAT', [P]: 'PROD' }, bastion: {}, include: true };

// XHR giả cho /ssh/len. tu: tự trả (traLen(xhr) → thân JSON) ở lượt sự kiện sau; không tu thì test gọi S.traXhr(i, thân).
function lapXhr(S, { tu = true, traLen = () => ({ ok: true }), luc } = {}) {
  const ds = (S.xhr = []);
  S.xhrCu = globalThis.XMLHttpRequest;
  globalThis.XMLHttpRequest = class {
    constructor() { this.upload = {}; this.h = {}; this.huy = false; ds.push(this); }
    open(m, u) { this.u = u; }
    setRequestHeader(k, v) { this.h[k] = v; }
    send(f) { this.f = f; this.gui = true; if (luc) luc(this); if (tu) setImmediate(() => { if (this.huy) return; this.responseText = JSON.stringify(traLen(this)); this.onload(); }); }
    abort() { this.huy = true; this.onabort && this.onabort(); }
  };
  S.traXhr = async (i, r = { ok: true }) => { const q = ds[i]; q.responseText = JSON.stringify(r); q.onload(); await S.ngat(12); };
}

// Mở màn trên Host h, Explorer ở ~. kiem/tao/xong(b, S) → phản hồi riêng (undefined thì mặc định theo hợp đồng).
// S.van(f): lời gọi f(u, b) true thì treo tới S.tha(...).
async function mo({ h = H, kiem, tao, xong, xhr = {} } = {}) {
  const cho = [];
  let giu = () => false, so = 0;
  let S;
  const lo = {}; // mã lô → duong (như cầu giữ)
  const tra = (u, b) => {
    if (giu(u, b)) return new Promise((res) => cho.push({ u, b, res }));
    if (u !== '/ssh/len-thu-muc') return undefined;
    if (b.buoc === 'kiem') {
      let r = kiem && kiem(b, S);
      if (r === undefined) { so++; r = { ma: 'm' + so, duong: b.dich + '/' + b.ten, co: false, trung: [], so_trung: 0, so_tep: b.files.length, so_thu_muc: b.dirs.length, byte: 0 }; }
      if (r.ma) lo[r.ma] = r.duong;
      return r;
    }
    if (b.buoc === 'tao') { const r = tao && tao(b, S); if (r !== undefined) return r; return { ok: true, duong: lo[b.ma], goc: lo[b.ma], de: b.de }; }
    if (b.buoc === 'xong') { const r = xong && xong(b, S); if (r !== undefined) return r; return { ok: true, so: S.xhr.filter((q) => q.h['X-Fa-Lo'] === b.ma && /"ok"/.test(q.responseText || '')).length }; }
    return { ok: true };
  };
  S = await napSsh({ status: phien(h), info, host: FS, tra });
  await S.ngat(10);
  S.tm = (buoc) => S.post('/ssh/len-thu-muc').map(([, b]) => b).filter((b) => !buoc || b.buoc === buoc);
  S.van = (f) => { giu = f; };
  S.cho = cho;
  S.tha = async (f, r) => { for (let i = cho.length - 1; i >= 0; i--) if (f(cho[i].u, cho[i].b)) { const c = cho.splice(i, 1)[0]; c.res(typeof r === 'function' ? r(c.b) : r); } await S.ngat(12); };
  // chờ tới khi đk đúng (mỗi vòng một lượt setImmediate); không có đồng hồ thật
  S.doi = async (dk, ly = 'điều kiện', max = 40000) => { for (let i = 0; i < max; i++) { if (dk()) return; await new Promise((r) => setImmediate(r)); } assert.fail('không tới: ' + ly); };
  S.xong = () => S.doi(() => S.tm('xong').length > 0 && !S.dangChay(), 'lô xong');
  S.dangChay = () => S.$$('.sh-qi[data-tm]').some((n) => n.classList.contains('up'));
  S.toast = () => S.chu('.toasts') || '';
  S.doc = () => S.goi.filter(([u]) => u === '/ssh/thu-muc-nhieu').length;
  lapXhr(S, xhr);
  return S;
}
const dong = (S) => { if (S.xhrCu !== undefined) globalThis.XMLHttpRequest = S.xhrCu; };
const tep = (rel, size = 3) => ({ name: rel.split('/').pop(), size, webkitRelativePath: rel });
const duongXhr = (S) => S.xhr.map((q) => decodeURIComponent(q.h['X-Fa-Duong']));
const nhapThuMuc = async (S, files) => { const i = S.$('[data-dir-in]'); i.onchange({ target: { files, value: 'x' } }); await S.ngat(12); };
const nutTen = (S) => S.hop().querySelectorAll('.modal-foot .btn').map((b) => b.textContent.trim());

// Entries API giả như WebKit: readEntries trả tối đa `lo` mục mỗi lần, rồi mảng rỗng; file(cb) trả File giả (bất đồng bộ).
function eTep(name, size = 3) { return { name, isFile: true, isDirectory: false, file(ok) { setImmediate(() => ok({ name, size })); } }; }
function eThuMuc(name, con = [], { lo = 100, loi = false, dem } = {}) {
  const d = { name, isFile: false, isDirectory: true, con, lanDoc: 0 };
  d.createReader = () => { let i = 0; return { readEntries(ok, no) { d.lanDoc++; if (dem) dem.n++; if (loi) return setImmediate(() => no(new Error('NotReadableError'))); const b = (typeof con === 'function' ? con(i) : con.slice(i, i + lo)); i += lo; setImmediate(() => ok(b)); } }; };
  return d;
}
const mucTha = (en) => ({ kind: 'file', webkitGetAsEntry: () => en, getAsFile: () => (en.isFile ? { name: en.name, size: 3 } : null) });
async function tha(S, entries, den = APP) {
  const tree = S.$('[data-tree]'), row = den && S.$(`.sh-row[data-p="${den}"]`);
  tree.ondrop({ preventDefault() {}, target: row || tree, dataTransfer: { types: ['Files'], items: entries.map(mucTha), files: [] } });
  await S.ngat(12);
}

// ───────────── AC-751 ─────────────
test('AC-751: menu chuột phải (hàng thư mục, nền cây) và ⋯ có «Upload Folder…» ngay sau «Upload Files», cùng trạng thái mờ', async () => {
  const S = await mo();
  const nhan = () => S.$('.sh-menu').children.filter((n) => n.tagName !== 'HR').map((n) => n.querySelectorAll('span')[1].textContent);
  const kiem = (cho) => {
    const ds = nhan(), i = ds.indexOf('Upload Files');
    assert.ok(i >= 0, cho + ': có Upload Files');
    assert.equal(ds[i + 1], 'Upload Folder…', cho + ': Upload Folder… ngay sau Upload Files');
    const b = S.$$('.sh-menu button'), a = b.find((n) => n.textContent.includes('Upload Files')), c = b.find((n) => n.textContent.includes('Upload Folder'));
    assert.equal(!!c.disabled, !!a.disabled, cho + ': mờ như Upload Files');
  };
  await S.bamPhai(S.$(`.sh-row[data-p="${APP}"]`)); kiem('hàng thư mục');
  await S.bamPhai(S.$('[data-tree]')); kiem('nền cây');
  await S.bam('[data-more]'); kiem('⋯');
  dong(S);
});

test('AC-751: bấm «Upload Folder…» → click() rơi trên input có webkitdirectory (không multiple, không phải input Upload Files); chọn xong thì đích là thư mục bấm', async () => {
  const S = await mo();
  const bam = [], goc = S.$('[data-dir-in]').constructor.prototype.click;
  S.$('[data-dir-in]').constructor.prototype.click = function () { bam.push(this); };
  try {
    await S.bamPhai(S.$(`.sh-row[data-p="${APP}"]`));
    await S.bam(S.$$('.sh-menu button').find((b) => b.textContent.includes('Upload Folder')));
  } finally { S.$('[data-dir-in]').constructor.prototype.click = goc; }
  assert.equal(bam.length, 1, 'đúng một input được bấm');
  const inp = bam[0];
  assert.equal(inp.getAttribute('type'), 'file');
  assert.ok(inp.hasAttribute('webkitdirectory'), 'input có webkitdirectory → bảng chọn thư mục (AC-762)');
  assert.ok(!inp.hasAttribute('multiple'), 'một thư mục mỗi lần chọn');
  assert.ok(!inp.hasAttribute('data-file-in'), 'không phải input của Upload Files');
  // chọn thư mục trên đúng input đã bấm → đích là thư mục của hàng đã bấm chuột phải
  inp.onchange({ target: { files: [tep('A/x', 4)], value: 'x' } }); await S.ngat(12);
  await S.xong();
  const k = S.tm('kiem');
  assert.equal(k.length, 1);
  assert.deepEqual([k[0].dich, k[0].ten], [APP, 'A']);
  assert.deepEqual(duongXhr(S), [APP + '/A/x']);
  dong(S);
});

test('AC-751: app cũ (bảng chọn chỉ trả tệp, webkitRelativePath rỗng hay không có thư mục) → toast cần cập nhật Jig, 0 lời gọi cầu, 0 XHR', async () => {
  for (const files of [[{ name: 'x', size: 1, webkitRelativePath: '' }], [{ name: 'x', size: 1 }], [{ name: 'x', size: 1, webkitRelativePath: 'x' }]]) {
    const S = await mo();
    await nhapThuMuc(S, files);
    assert.match(S.toast(), /Update Jig/);
    assert.equal(S.tm().length, 0, 'không gọi /ssh/len-thu-muc');
    assert.equal(S.xhr.length, 0, 'không tải tệp lẻ như thư mục');
    dong(S);
  }
});

// ───────────── AC-752 ─────────────
test('AC-752: bảng chọn A/{x, b/y, b/c/z} → kiem đúng tên và cỡ, rồi tao, rồi từng /ssh/len vào duong/rel với X-Fa-Lo; tệp 0 byte, dấu cách, NFD giữ nguyên', async () => {
  const S = await mo();
  const nfd = 'Ta\u0300i lie\u0323\u0302u.txt'; // Finder trả NFD
  const ds = [tep('A/x', 12), tep('A/b/y', 0), tep('A/b/c/z', 7), tep('A/b/c/b', 1), tep('A/có dấu cách/' + nfd, 2)];
  await nhapThuMuc(S, ds);
  await S.xong();
  const k = S.tm('kiem');
  assert.equal(k.length, 1);
  const rel = Object.fromEntries(k[0].files.map((v) => [v.rel, v.co]));
  assert.deepEqual(rel, { x: 12, 'b/y': 0, 'b/c/z': 7, 'b/c/b': 1, ['có dấu cách/' + nfd]: 2 });
  assert.equal(k[0].ten, 'A'); assert.equal(k[0].dich, HOME, 'Explorer ở gốc ~: đích là gốc');
  // thứ tự giữa các bước: kiem → tao → mọi /ssh/len → xong
  const thuTu = S.goi.filter(([u, b]) => u === '/ssh/len-thu-muc' && b).map(([, b]) => b.buoc);
  assert.deepEqual(thuTu, ['kiem', 'tao', 'xong']);
  const tao = S.tm('tao')[0];
  assert.equal(tao.ma, 'm1');
  // so tập, không so thứ tự (đổi thứ tự gửi vẫn xanh)
  const duong = HOME + '/A';
  assert.deepEqual(new Set(duongXhr(S)), new Set(Object.keys(rel).map((r) => duong + '/' + r)));
  assert.equal(S.xhr.length, ds.length, 'mỗi tệp đúng một /ssh/len');
  for (const q of S.xhr) {
    assert.equal(q.u, '/ssh/len');
    assert.equal(q.h['X-Fa-Lo'], 'm1');
    assert.equal(q.h['X-Fa-Host'], H);
    assert.equal(q.h['Content-Type'], 'application/json', 'AC-623');
    const r = decodeURIComponent(q.h['X-Fa-Duong']).slice(duong.length + 1);
    assert.equal(q.f, ds.find((f) => f.webkitRelativePath === 'A/' + r), 'thân XHR là đúng File của đường đó: ' + r);
  }
  dong(S);
});

// ───────────── AC-753 ─────────────
test('AC-753: kéo thả thư mục: readEntries lô 100 được lặp tới lô rỗng (250 tệp ngang hàng đủ 250), thư mục rỗng và lồng sâu vào dirs, không toast «skipped»', async () => {
  const S = await mo();
  const nhieu = eThuMuc('many', Array.from({ length: 250 }, (_, i) => eTep('f' + String(i).padStart(3, '0'))));
  const A = eThuMuc('A', [nhieu, eThuMuc('rong'), eThuMuc('d1', [eThuMuc('d2', [eThuMuc('d3', [eTep('sau.txt', 9)])])]), eTep('x', 4)]);
  await tha(S, [A]);
  await S.xong();
  assert.doesNotMatch(S.toast(), /skipped/, 'không còn toast «folder was skipped»');
  assert.ok(nhieu.lanDoc >= 4, 'readEntries gọi lặp: 100, 100, 50, rồi rỗng');
  const k = S.tm('kiem')[0];
  assert.equal(k.dich, APP, 'thả lên hàng thư mục app → đích là app');
  assert.equal(k.files.length, 252);
  for (const d of ['many', 'rong', 'd1', 'd1/d2', 'd1/d2/d3']) assert.ok(k.dirs.includes(d), 'dirs có ' + d);
  assert.equal(S.xhr.length, 252, 'đủ 252 /ssh/len');
  assert.ok(duongXhr(S).includes(APP + '/A/d1/d2/d3/sau.txt'));
  assert.equal(new Set(duongXhr(S).filter((p) => p.startsWith(APP + '/A/many/'))).size, 250);
  dong(S);
});

test('AC-753: thả lên hàng tệp → đích là thư mục chứa tệp (giữ AC-46)', async () => {
  const S = await mo();
  await tha(S, [eThuMuc('A', [eTep('x')])], HOME + '/notes.md');
  await S.xong();
  assert.equal(S.tm('kiem')[0].dich, HOME);
  dong(S);
});

test('AC-753: Host PROD, thả lẫn tệp t.txt và thư mục A → hỏi gõ PROD đúng một lần; tệp lẻ đi /ssh/len không X-Fa-Lo vào đích, thư mục thành A/...; mọi lời gọi mang PROD', async () => {
  const S = await mo({ h: P });
  await tha(S, [eTep('t.txt'), eThuMuc('A', [eTep('x'), eThuMuc('b', [eTep('y')])])]);
  assert.ok(S.hop(), 'hộp gõ env');
  assert.equal(S.tm().length + S.xhr.length, 0, 'chưa gõ thì chưa gọi gì');
  await S.goHop('PROD'); await S.nutHop('Upload'); await S.ngat(12);
  await S.xong();
  await S.doi(() => S.xhr.length === 3, '3 XHR');
  assert.equal(S.hop(), null, 'không hộp thứ hai (env hỏi một lần cho cả lượt)');
  const le = S.xhr.filter((q) => !q.h['X-Fa-Lo']);
  assert.deepEqual(le.map((q) => decodeURIComponent(q.h['X-Fa-Duong'])), [APP + '/t.txt']);
  assert.deepEqual(new Set(S.xhr.filter((q) => q.h['X-Fa-Lo']).map((q) => decodeURIComponent(q.h['X-Fa-Duong']))), new Set([APP + '/A/x', APP + '/A/b/y']));
  assert.ok(S.xhr.every((q) => q.h['X-Fa-Xac-Nhan'] === 'PROD'), 'mọi /ssh/len mang PROD');
  assert.ok(S.tm().every((b) => b.xac_nhan === 'PROD'), 'kiem, tao, xong mang PROD');
  dong(S);
});

test('AC-753: hai thư mục thả cùng lúc → hai lô (hai kiem), cả hai lên đủ', async () => {
  const S = await mo();
  await tha(S, [eThuMuc('A', [eTep('x')]), eThuMuc('B', [eTep('y'), eTep('z')])]);
  await S.doi(() => S.tm('xong').length === 2 && !S.dangChay(), 'hai lô xong');
  assert.deepEqual(S.tm('kiem').map((b) => b.ten).sort(), ['A', 'B']);
  assert.deepEqual(new Set(duongXhr(S)), new Set([APP + '/A/x', APP + '/B/y', APP + '/B/z']));
  dong(S);
});

test('AC-753: readEntries gọi errorCallback ở thư mục con → báo, không gửi gì (cả tệp thả kèm), không nửa cây', async () => {
  const S = await mo();
  await tha(S, [eTep('t.txt'), eThuMuc('A', [eTep('x'), eThuMuc('hong', [], { loi: true })])]);
  await S.ngat(30);
  assert.match(S.toast(), /could not read this folder/i);
  assert.equal(S.tm().length, 0);
  assert.equal(S.xhr.length, 0);
  dong(S);
});

// ───────────── AC-754 (hộp) ─────────────
const banA = () => [tep('A/x', 4), tep('A/y', 5), tep('A/b/z', 6)];
test('AC-754: dich/A chưa có (co:false) → không hộp gộp, tao ngay, mọi tệp X-Fa-De 0', async () => {
  const S = await mo();
  await nhapThuMuc(S, banA());
  await S.xong();
  assert.equal(S.hop(), null);
  assert.equal(S.tm('tao').length, 1);
  assert.ok(S.xhr.every((q) => q.h['X-Fa-De'] === '0'));
  dong(S);
});

const coTrung = (trung) => (b) => ({ ma: 'm1', duong: b.dich + '/' + b.ten, co: true, trung, so_trung: trung.length, so_tep: b.files.length });
test('AC-754: dich/A đã có, 30 tệp trùng → đúng MỘT hộp ba nút (Cancel / Merge, skip existing / Merge and overwrite 30), không hàng Overwrite/Skip từng tệp', async () => {
  const files = Array.from({ length: 40 }, (_, i) => tep('A/f' + i, 1)), trung = files.slice(0, 30).map((f) => f.webkitRelativePath.slice(2));
  const S = await mo({ kiem: coTrung(trung) });
  await nhapThuMuc(S, files);
  assert.ok(S.hop(), 'có hộp');
  assert.equal(S.$$('.backdrop').filter((b) => !b.classList.contains('out')).length, 1, 'một hộp');
  assert.match(S.hop().querySelector('h2').textContent, /A already exists on uat-app-01/);
  assert.deepEqual(nutTen(S), ['Cancel', 'Merge, skip existing', 'Merge and overwrite 30']);
  assert.equal(S.$$('.sh-qi.ask').length, 0, 'không hàng hỏi từng tệp');
  assert.equal(S.tm('tao').length, 0, 'chưa chọn thì chưa tạo');
  await S.nutHop('Merge, skip existing'); await S.xong();
  assert.equal(S.hop(), null, 'không hộp thứ hai');
  dong(S);
});

test('AC-754: Merge and overwrite → tao de ghi_de; chỉ tệp trùng mang X-Fa-De 1, tệp khác 0', async () => {
  const S = await mo({ kiem: coTrung(['x']) });
  await nhapThuMuc(S, banA());
  await S.nutHop('Merge and overwrite 1'); await S.xong();
  assert.equal(S.tm('tao')[0].de, 'ghi_de');
  const de = Object.fromEntries(S.xhr.map((q) => [decodeURIComponent(q.h['X-Fa-Duong']).split('/A/')[1], q.h['X-Fa-De']]));
  assert.deepEqual(de, { x: '1', y: '0', 'b/z': '0' });
  dong(S);
});

test('AC-754: Merge, skip existing → tao de bo_qua; tệp trùng không gửi; toast nêu số bị bỏ qua', async () => {
  const S = await mo({ kiem: coTrung(['x', 'b/z']) });
  await nhapThuMuc(S, banA());
  await S.nutHop('Merge, skip existing'); await S.xong();
  assert.equal(S.tm('tao')[0].de, 'bo_qua');
  assert.deepEqual(duongXhr(S), [HOME + '/A/y']);
  assert.ok(S.xhr.every((q) => q.h['X-Fa-De'] === '0'));
  assert.match(S.toast(), /1 file uploaded\. 2 already on uat-app-01 were skipped/);
  dong(S);
});

test('AC-754: Cancel ở hộp gộp → không tao, không /ssh/len; xong huy:true để cầu quên lô', async () => {
  const S = await mo({ kiem: coTrung(['x']) });
  await nhapThuMuc(S, banA());
  await S.nutHop('Cancel'); await S.ngat(20);
  assert.equal(S.tm('tao').length, 0);
  assert.equal(S.xhr.length, 0);
  assert.deepEqual(S.tm('xong').map((b) => [b.ma, b.huy]), [['m1', true]]);
  assert.equal(S.$$('.sh-qi[data-tm]').length, 0, 'hàng gỡ');
  dong(S);
});

test('AC-754: dich/A đã có nhưng 0 tệp trùng → hộp vẫn hỏi, hai nút Cancel / Merge', async () => {
  const S = await mo({ kiem: coTrung([]) });
  await nhapThuMuc(S, banA());
  assert.deepEqual(nutTen(S), ['Cancel', 'Merge']);
  await S.nutHop('Merge'); await S.xong();
  assert.equal(S.xhr.length, 3);
  dong(S);
});

// ───────────── AC-755 (phần trang) ─────────────
test('AC-755: tên hỏng (.., ký tự điều khiển, đoạn 256 byte UTF-8) → toast liệt kê, 0 lời gọi cầu; 255 byte đúng thì qua', async () => {
  const v255 = 'ệ'.repeat(85); // 3 byte × 85 = 255
  for (const [rel, hong] of [['A/a\x01b', true], ['A/' + v255 + 'x', true], ['A/' + v255, false]]) {
    const S = await mo({ kiem: () => ({ loi: 'dừng ở kiem' }) });
    await nhapThuMuc(S, [tep(rel, 1), tep('A/ok', 1)]);
    if (hong) { assert.match(S.toast(), /cannot be used on the Host/); assert.equal(S.tm().length, 0, rel); }
    else assert.equal(S.tm('kiem').length, 1, '255 byte: gọi kiem');
    dong(S);
  }
  // '..' chỉ tới được qua kéo thả (tên do Finder/Entries đặt)
  const S = await mo();
  await tha(S, [eThuMuc('A', [eTep('..'), eTep('ok')])]);
  await S.ngat(20);
  assert.match(S.toast(), /cannot be used on the Host/);
  assert.equal(S.tm().length + S.xhr.length, 0);
  dong(S);
});

// ───────────── AC-756 (trang) ─────────────
const nTep = (n, ten = 'A', size = 1) => Array.from({ length: n }, (_, i) => tep(`${ten}/d${i % 7}/f${i}`, size));
test('AC-756: đúng 2000 tệp → gọi kiem; 2001 → báo trần, 0 lời gọi cầu, 0 XHR; trần đếm sau khi bỏ .DS_Store', async () => {
  const dung = (S) => S.tm('kiem').length;
  let S = await mo({ kiem: () => ({ loi: 'dừng' }) });
  await nhapThuMuc(S, nTep(2000)); assert.equal(dung(S), 1, '2000: nhận'); dong(S);
  S = await mo({ kiem: () => ({ loi: 'dừng' }) });
  await nhapThuMuc(S, nTep(2001));
  assert.match(S.toast(), /more than 2000 files/);
  assert.equal(S.tm().length + S.xhr.length, 0, '2001: không gọi cầu');
  assert.equal(S.$$('.sh-qi').length, 0, 'không hàng đợi');
  dong(S);
  S = await mo({ kiem: () => ({ loi: 'dừng' }) });
  await nhapThuMuc(S, [...nTep(2000), ...Array.from({ length: 5 }, (_, i) => tep(`A/d${i}/.DS_Store`, 1))]);
  assert.equal(dung(S), 1, '2000 + 5 .DS_Store: vẫn nhận'); dong(S);
});

test('AC-756: tổng đúng 4 GiB → gọi kiem; thêm 1 byte → báo trần byte, 0 lời gọi cầu (File giả chỉ mang size)', async () => {
  const G4 = 4 * 1024 ** 3;
  let S = await mo({ kiem: () => ({ loi: 'dừng' }) });
  await nhapThuMuc(S, [tep('A/a', G4 / 2), tep('A/b', G4 / 2)]);
  assert.equal(S.tm('kiem').length, 1); dong(S);
  S = await mo({ kiem: () => ({ loi: 'dừng' }) });
  await nhapThuMuc(S, [tep('A/a', G4 / 2), tep('A/b', G4 / 2 + 1)]);
  assert.match(S.toast(), /larger than 4 GB/);
  assert.equal(S.tm().length + S.xhr.length, 0); dong(S);
});

test('AC-756: kéo thả thư mục vô hạn (hay link vòng) → dừng giữa lúc duyệt ngay khi quá 2000 mục, báo trần, 0 lời gọi cầu', async () => {
  const S = await mo();
  const dem = { n: 0 };
  let k = 0;
  const vo = eThuMuc('A', () => Array.from({ length: 100 }, () => eTep('f' + k++)), { dem }); // không bao giờ trả lô rỗng
  await tha(S, [vo]);
  await S.doi(() => /more than 2000/.test(S.toast()), 'toast trần', 5000);
  assert.ok(dem.n <= 21, `readEntries ${dem.n} lần: dừng ngay sau mục thứ 2001`);
  assert.equal(S.tm().length + S.xhr.length, 0);
  // link vòng: thư mục chứa chính nó
  const S2 = await mo();
  const vong = eThuMuc('L', []); vong.con.push(vong, eTep('x'));
  await tha(S2, [vong]);
  await S2.doi(() => /more than 2000/.test(S2.toast()), 'toast trần (vòng)', 5000);
  assert.equal(S2.tm().length + S2.xhr.length, 0);
  dong(S); dong(S2);
});

// ───────────── AC-757 ─────────────
test('AC-757: một hàng cho cả thư mục 100 tệp («A/ — k/100 files · %»); Cancel giữa tệp thứ 3 → abort, không XHR nào gửi sau, xong huy, toast, rail rỗng', async () => {
  const S = await mo({ xhr: { tu: false }, xong: (b) => ({ ok: true, so: 3, tong: 100 }) }); // cầu đã ghi xong tệp 3 lúc bị abort
  await nhapThuMuc(S, nTep(100));
  await S.doi(() => S.xhr.length === 1, 'XHR đầu');
  assert.equal(S.$$('.sh-qi').length, 1, 'một hàng cho 100 tệp');
  await S.traXhr(0); await S.traXhr(1);
  await S.doi(() => S.xhr.length === 3, 'XHR 3');
  assert.match(S.chu('.sh-qi[data-tm]'), /^A\/ .*2\/100 files · \d+%/);
  assert.equal(S.W.jigTasks().length, 1, 'một tác vụ trên rail');
  await S.bam(S.$('.sh-qi[data-tm] [data-qa="cancel"]'));
  await S.ngat(30);
  assert.ok(S.xhr[2].huy, 'XHR đang gửi bị abort');
  assert.equal(S.xhr.length, 3, 'không XHR nào sau Cancel');
  assert.deepEqual(S.tm('xong').map((b) => b.huy), [true]);
  assert.match(S.toast(), /Cancelled after 3 of 100 files\. Uploaded files stay on the Host\./);
  assert.equal(S.$$('.sh-qi').length, 0, 'hàng gỡ');
  await S.ngat(20);
  assert.deepEqual(S.W.jigTasks(), [], 'tác vụ rời sổ');
  dong(S);
});

test('AC-757: Cancel lúc «Checking…» (kiem còn treo) → không tao, không /ssh/len', async () => {
  const S = await mo();
  S.van((u, b) => u === '/ssh/len-thu-muc' && b.buoc === 'kiem');
  await nhapThuMuc(S, banA());
  assert.match(S.chu('.sh-qi[data-tm]'), /Checking…/);
  await S.bam(S.$('.sh-qi[data-tm] [data-qa="cancel"]'));
  S.van(() => false);
  await S.tha(() => true, (b) => ({ ma: 'm1', duong: b.dich + '/' + b.ten, co: false, trung: [], so_trung: 0 }));
  await S.ngat(20);
  assert.equal(S.tm('tao').length, 0);
  assert.equal(S.xhr.length, 0);
  assert.equal(S.$$('.sh-qi').length, 0);
  dong(S);
});

test('AC-757: Cancel lúc tao còn treo (k = 0) → tao trả rồi cũng không tệp nào gửi; toast 0 of n', async () => {
  const S = await mo();
  S.van((u, b) => u === '/ssh/len-thu-muc' && b.buoc === 'tao');
  await nhapThuMuc(S, banA());
  await S.doi(() => S.cho.length === 1, 'tao treo');
  await S.bam(S.$('.sh-qi[data-tm] [data-qa="cancel"]'));
  S.van(() => false);
  await S.tha(() => true, { ok: true, duong: HOME + '/A', goc: HOME + '/A', de: 'bo_qua' });
  await S.ngat(30);
  assert.equal(S.xhr.length, 0);
  assert.deepEqual(S.tm('xong').map((b) => b.huy), [true]);
  assert.match(S.toast(), /Cancelled after 0 of 3 files/);
  dong(S);
});

test('AC-757: hai thư mục trong hàng đợi, Cancel cái đang chờ → cái đang chạy vẫn lên đủ; cái bị huỷ không gửi tệp nào', async () => {
  const S = await mo({ xhr: { tu: false } });
  await tha(S, [eThuMuc('A', [eTep('x'), eTep('y')]), eThuMuc('B', [eTep('z')])]);
  await S.doi(() => S.xhr.length === 1 && S.$$('.sh-qi[data-tm]').length === 2, 'A chạy, B chờ');
  const hangB = S.$$('.sh-qi[data-tm]').find((n) => /^B\//.test(n.textContent.trim()));
  await S.bam(hangB.querySelector('[data-qa="cancel"]'));
  await S.traXhr(0); await S.doi(() => S.xhr.length === 2, 'XHR 2 của A'); await S.traXhr(1);
  await S.doi(() => S.tm('xong').length === 2, 'hai xong');
  assert.deepEqual(new Set(duongXhr(S)), new Set([APP + '/A/x', APP + '/A/y']));
  const xong = Object.fromEntries(S.tm('xong').map((b) => [b.ma, b.huy]));
  assert.deepEqual(xong, { m1: false, m2: true });
  dong(S);
});

// ───────────── AC-758 ─────────────
test('AC-758: lô 500 tệp, đồng hồ đứng → 1 kiem + 1 tao + 500 /ssh/len + 1 xong; đọc lại cây đúng 1 lần (cuối lô), không sau mỗi tệp', async () => {
  const goc = Date.now, t0 = goc();
  Date.now = () => t0;
  try {
    const S = await mo();
    const truoc = S.doc();
    await nhapThuMuc(S, nTep(500));
    await S.xong();
    assert.deepEqual(['kiem', 'tao', 'xong'].map((b) => S.tm(b).length), [1, 1, 1]);
    assert.equal(S.xhr.length, 500);
    assert.equal(S.doc() - truoc, 1, 'một lần đọc lại cây cho cả lô');
    dong(S);
  } finally { Date.now = goc; }
});

test('AC-758: đồng hồ trôi 1 s mỗi tệp (500 tệp ≈ 500 s) → đọc lại ≤ ⌈500/5⌉ + 1 lần, và có đọc giữa lô', async () => {
  const goc = Date.now; let t = goc();
  Date.now = () => t;
  try {
    const S = await mo({ xhr: { luc: () => { t += 1000; } } });
    const truoc = S.doc();
    await nhapThuMuc(S, nTep(500));
    await S.xong();
    const n = S.doc() - truoc;
    assert.ok(n <= 101, `đọc lại ${n} lần`);
    assert.ok(n >= 50, `đọc lại ${n} lần: phải có đọc giữa lô (mỗi ~5 s)`);
    dong(S);
  } finally { Date.now = goc; }
});

// ───────────── AC-761 ─────────────
test('AC-761: bảng chọn: .DS_Store và ._* bị bỏ ở mọi cấp; ._ trơn, .DS_Store.bak, .env, .git/, node_modules/, thư mục ._x vẫn lên; thư mục chỉ có .DS_Store vẫn tạo', async () => {
  const S = await mo();
  const ds = ['A/.DS_Store', 'A/b/._y', 'A/b/y', 'A/._', 'A/.DS_Store.bak', 'A/.env', 'A/.git/config', 'A/node_modules/m/index.js', 'A/chi_rac/.DS_Store', 'A/._x/f'].map((r) => tep(r, 1));
  await nhapThuMuc(S, ds);
  await S.xong();
  const k = S.tm('kiem')[0];
  assert.deepEqual(k.files.map((v) => v.rel).sort(), ['._', '._x/f', '.DS_Store.bak', '.env', '.git/config', 'b/y', 'node_modules/m/index.js'].sort());
  assert.ok(k.dirs.includes('chi_rac'), 'thư mục chỉ có .DS_Store vẫn được tạo');
  assert.ok(!duongXhr(S).some((p) => /\/(\.DS_Store|\._y)$/.test(p)), 'rác không lên Host');
  dong(S);
});

test('AC-761: kéo thả: rác Finder bị bỏ ở mọi cấp, .env vẫn lên, thư mục chỉ có .DS_Store vẫn vào dirs', async () => {
  const S = await mo();
  await tha(S, [eThuMuc('A', [eTep('.DS_Store'), eTep('.env'), eTep('._a'), eThuMuc('b', [eTep('._y'), eTep('y')]), eThuMuc('chi_rac', [eTep('.DS_Store')])])]);
  await S.xong();
  const k = S.tm('kiem')[0];
  assert.deepEqual(k.files.map((v) => v.rel).sort(), ['.env', 'b/y']);
  assert.ok(k.dirs.includes('chi_rac'));
  dong(S);
});

// ───────────── AC-763 ─────────────
const CAU = 'Files and folders whose names start with a dot, and symlinks, are not uploaded.';
test('AC-763: bảng chọn và kéo thả, lượt xong không bỏ qua tệp nào: đều có toast mang nguyên câu', async () => {
  for (const len of [(S) => nhapThuMuc(S, banA()), (S) => tha(S, [eThuMuc('A', [eTep('x'), eTep('y'), eTep('z')])])]) {
    const S = await mo();
    await len(S); await S.xong();
    assert.ok(S.toast().includes('3 files uploaded') && S.toast().includes(CAU), S.toast());
    dong(S);
  }
});

test('AC-763: có cả tệp bị skip, Cancel giữa chừng, và lỗi giữa chừng: vẫn có câu', async () => {
  let S = await mo({ kiem: coTrung(['x']) });
  await nhapThuMuc(S, banA()); await S.nutHop('Merge, skip existing'); await S.xong();
  assert.match(S.toast(), /skipped/); assert.ok(S.toast().includes(CAU)); dong(S);
  S = await mo({ xhr: { tu: false } });
  await nhapThuMuc(S, banA()); await S.doi(() => S.xhr.length === 1, 'XHR đầu');
  await S.bam(S.$('.sh-qi[data-tm] [data-qa="cancel"]')); await S.ngat(30);
  assert.match(S.toast(), /Cancelled after/); assert.ok(S.toast().includes(CAU)); dong(S);
  S = await mo({ xhr: { traLen: () => ({ loi: 'No space left on the Host.' }) } });
  await nhapThuMuc(S, banA()); await S.xong();
  assert.match(S.chu('.sh-qi[data-tm]'), /No space left/); assert.ok(S.toast().includes(CAU)); dong(S);
});

test('AC-763: thư mục chỉ có tệp ẩn: WebKit đưa danh sách rỗng → có câu, không nói «no files», 0 lời gọi; kéo thả (thư mục không thấy gì bên trong) → có câu', async () => {
  let S = await mo();
  await nhapThuMuc(S, []); // WebKit hiện bắn cancel chứ không change cho ca này (e2e AC-763): đường này chỉ chạy khi trình duyệt bắn change
  assert.ok(S.toast().includes(CAU), S.toast()); assert.doesNotMatch(S.toast(), /no files/i);
  assert.equal(S.tm().length + S.xhr.length, 0); dong(S);
  S = await mo();
  await tha(S, [eThuMuc('chi_env', [])]); await S.xong();
  assert.ok(S.toast().includes(CAU), S.toast()); assert.doesNotMatch(S.toast(), /no files/i); dong(S);
});

// ───────────── AC-775 ─────────────
// Tệp lên đúng Host mà Explorer hiện lúc người dùng thả hay mở menu tải lên; bước gõ env và mọi câu báo theo Host đó, dù màn đang hiện Host nào.
// Tầng: check (không trễ thật, khoảng 1 giây). Đích đọc ở header của lời gọi cầu, câu báo đọc ở toast.
const B = 'uat-app-02';
const PH = (h) => phien(h).phien[h];
const HANG_APP = `.sh-row[data-p="${APP}"]`;
// Màn ở Host a, Host b cũng có Phiên. S.sang(h): chọn Host h; S.phien(...h): ảnh trạng thái mới chỉ còn Phiên của các Host h. vd (await haiHost()).hien() → 'uat-app-01'
async function haiHost(a = H, b = B, o = {}) {
  const cu = info.env_host; info.env_host = { [H]: 'UAT', [B]: 'UAT', [P]: 'PROD' };
  const S = await mo({ h: a, ...o }); info.env_host = cu;
  S.phien = (...hs) => S.trangThai({ ...phien(a), may: [...MAY, { ten: B, dia_chi: '10.20.41.12' }], phien: Object.fromEntries(hs.map((h) => [h, PH(h)])) });
  S.hien = () => S.chu('[data-hpname]');
  S.sang = async (h) => { await S.bam('[data-hp]'); await S.bam(`[data-h="${h}"]`); await S.ngat(10); };
  await S.phien(a, b); await S.sang(a); assert.equal(S.hien(), a);
  return S;
}
// Mọi lời gọi tải tệp theo thứ tự. vd một tệp x vào ~ của uat-app-01 → ['uat-app-01 /home/u/x']
const denHost = (S) => S.xhr.map((q) => `${q.h['X-Fa-Host']} ${decodeURIComponent(q.h['X-Fa-Duong'])}`);
const hostLo = (S) => [...new Set(S.tm().map((b) => b.host))];
const cauBao = (S) => S.$$('.toasts .toast').map((n) => n.textContent.replace(/\s+/g, ' ').trim());
const cauXong = (S) => cauBao(S).filter((c) => /uploaded/.test(c) && !/^Not/.test(c));
// Thư mục mà lượt đọc đầu chờ d.nha(). vd eCho('conf', [eTep('f0')]); d.nha() → trang đọc được conf/f0
function eCho(name, con) { let nha; const cho = new Promise((r) => { nha = r; }); return { name, isFile: false, isDirectory: true, nha, createReader() { let i = 0; return { readEntries(ok) { cho.then(() => ok(i++ ? [] : con)); } }; } }; }
const eConf = () => eCho('conf', [eTep('f0'), eTep('f1')]);
// Bấm một mục của menu đang mở, trả ô chọn tệp được mở. vd bamMuc(S, 'Upload Files') → <input data-file-in>
async function bamMuc(S, nhan) {
  const ds = [], K = S.$('[data-hp]').constructor.prototype, goc = K.click; K.click = function () { ds.push(this); };
  try { await S.bam(S.$$('.sh-menu button').find((b) => b.textContent.includes(nhan))); } finally { K.click = goc; }
  assert.equal(ds.length, 1, 'mở đúng một ô chọn'); return ds[0];
}
const chonXong = async (S, o, files) => { o.onchange({ target: { files, value: 'x' } }); await S.ngat(40); };
const TAI = [['Upload Files', () => [{ name: 'app.env', size: 3 }], ['/app.env'], 'app.env uploaded to'], ['Upload Folder', () => [tep('conf/f0'), tep('conf/f1')], ['/conf/f0', '/conf/f1'], 'conf/ on']];

test('AC-775: thả thư mục kèm tệp lẻ: mọi lời gọi và mọi câu báo xong là của Host lúc thả, dù màn hiện Host nào', async () => {
  for (const di of [[], [B], [B, H]]) {
    const S = await haiHost(), d = eConf();
    await tha(S, [d, eTep('app.env')]); for (const h of di) await S.sang(h);
    d.nha(); await S.ngat(60);
    assert.deepEqual(denHost(S).sort(), ['/app.env', '/conf/f0', '/conf/f1'].map((x) => `${H} ${APP}${x}`)); assert.deepEqual(hostLo(S), [H]);
    const c = cauXong(S).sort(); assert.equal(c.length, 2, c.join(' | ')); assert.equal(c[0], `app.env uploaded to ${H}.`); assert.ok(c[1].startsWith(`conf/ on ${H}: 2 files uploaded.`), c[1]);
    dong(S);
  }
});

test('AC-775: bước gõ env theo Host nhận tệp: PROD luôn hỏi và nêu tên Host PROD, env thấp không hỏi', async () => {
  for (const [nhan, files, duoi] of [['thả', null, ['/conf/f0', '/conf/f1']], ...TAI]) for (const [a, b] of [[P, B], [H, P]]) {
    const S = await haiHost(a, b);
    if (files) { await S.bamPhai(S.$(HANG_APP)); await S.sang(b); await chonXong(S, await bamMuc(S, nhan), files()); }
    else { const d = eConf(); await tha(S, [d]); await S.sang(b); d.nha(); await S.ngat(40); }
    if (a === P) {
      assert.ok(S.hop(), nhan + ': có hộp gõ env'); assert.ok(S.hop().textContent.includes(P)); assert.equal(S.xhr.length + S.tm().length, 0, 'chưa gõ thì chưa gọi cầu');
      await S.goHop('PROD'); await S.nutHop('Upload'); await S.ngat(40);
    } else assert.equal(S.hop(), null, nhan + ': env thấp không hỏi');
    assert.deepEqual(denHost(S), duoi.map((x) => `${a} ${APP}${x}`), nhan); assert.ok(S.xhr.every((q) => q.h['X-Fa-Xac-Nhan'] === (a === P ? 'PROD' : '')));
    dong(S);
  }
});

for (const [nhan, files, duoi, xong] of TAI) {
  test(`AC-775: ${nhan}: Host và thư mục là của menu đã mở; câu báo xong nêu Host đó`, async () => {
    for (const truoc of [true, false]) { // màn sang Host khác trước hay sau khi bấm mục menu
      const S = await haiHost(); await S.bamPhai(S.$(HANG_APP));
      if (truoc) await S.sang(B);
      const o = await bamMuc(S, nhan); if (!truoc) await S.sang(B);
      await chonXong(S, o, files());
      assert.deepEqual(denHost(S), duoi.map((x) => `${H} ${APP}${x}`)); const c = cauXong(S); assert.equal(c.length, 1, c.join(' | ')); assert.ok(c[0].startsWith(`${xong} ${H}`), c[0]);
      dong(S);
    }
  });
  test(`AC-775: ${nhan} ở hai Host: mỗi ô chọn giữ Host và thư mục riêng`, async () => {
    const S = await haiHost(); await S.bamPhai(S.$(HANG_APP)); const a = await bamMuc(S, nhan);
    await S.sang(B); await S.bamPhai(S.$('[data-tree]')); const b = await bamMuc(S, nhan);
    await chonXong(S, a, files()); await chonXong(S, b, files());
    assert.deepEqual(denHost(S), [...duoi.map((x) => `${H} ${APP}${x}`), ...duoi.map((x) => `${B} ${HOME}${x}`)]); dong(S);
  });
}

test('AC-775: hai Host cùng nhận tệp: mỗi lượt vào Host của nó, mỗi câu báo nêu Host của nó', async () => {
  let S = await haiHost(); const d = eConf(), e = eCho('web', [eTep('g0')]);
  await tha(S, [d]); await S.sang(B); await tha(S, [e]); d.nha(); e.nha(); await S.ngat(60);
  assert.deepEqual(denHost(S).sort(), [`${H} ${APP}/conf/f0`, `${H} ${APP}/conf/f1`, `${B} ${APP}/web/g0`]); dong(S);
  S = await haiHost(H, B, { xhr: { tu: false } }); await chonXong(S, S.$('[data-file-in]'), [{ name: 'a1', size: 1 }]); await S.sang(B); await chonXong(S, S.$('[data-file-in]'), [{ name: 'b1', size: 1 }]);
  await S.traXhr(1); await S.traXhr(0); await S.ngat(20);
  assert.deepEqual(cauXong(S).sort(), [`a1 uploaded to ${H}.`, `b1 uploaded to ${B}.`]); dong(S);
});

test('AC-775: Phiên của Host nhận tệp đã đóng: không gọi cầu, không hỏi env, một câu báo nêu tên tệp và Host', async () => {
  for (const [a, b] of [[H, B], [P, B]]) for (const cach of ['thả', 'Upload Files', 'Upload Folder']) {
    const S = await haiHost(a, b), d = eConf();
    if (cach === 'thả') { await tha(S, [d, eTep('app.env')]); await S.phien(b); d.nha(); await S.ngat(40); }
    else { await S.bamPhai(S.$(HANG_APP)); const o = await bamMuc(S, cach); await S.phien(b); await chonXong(S, o, TAI.find((t) => t[0] === cach)[1]()); }
    assert.equal(S.hop(), null, cach + ': không hỏi env'); assert.equal(S.xhr.length + S.tm().length, 0, cach);
    assert.deepEqual(cauBao(S), [`Not uploaded: ${{ thả: 'conf/, app.env', 'Upload Files': 'app.env', 'Upload Folder': 'conf/' }[cach]}. The Session on ${a} has closed.`]); dong(S);
  }
});

test('AC-775: Phiên đóng khi hộp đang mở: hộp gõ env thì không gửi gì; hộp gộp thì không bắt đầu thư mục kế', async () => {
  for (const con of [[eTep('a')], [eThuMuc('conf', [eTep('f0')]), eTep('a')]]) {
    const S = await haiHost(P, B); await tha(S, con); await S.ngat(20); assert.ok(S.hop());
    await S.phien(B); await S.goHop('PROD'); await S.nutHop('Upload'); await S.ngat(40);
    assert.equal(S.xhr.length + S.tm().length, 0); assert.deepEqual(cauBao(S), [`Not uploaded: ${con.length > 1 ? 'conf/, a' : 'a'}. The Session on ${P} has closed.`]); dong(S);
  }
  const S = await haiHost(H, B, { kiem: (b) => ({ ma: 'z', duong: `${b.dich}/${b.ten}`, co: true, trung: [], so_trung: 0 }), tao: () => ({ loi: 'The Session has closed.' }) });
  await tha(S, [eThuMuc('conf', [eTep('f0')]), eThuMuc('web', [eTep('g0')])]); await S.ngat(20); assert.ok(S.hop());
  await S.phien(B); await S.nutHop('Merge'); await S.ngat(60);
  assert.equal(S.xhr.length, 0); assert.deepEqual(S.tm('kiem').map((b) => b.ten), ['conf']); assert.ok(cauBao(S).includes(`Not uploaded: web/. The Session on ${H} has closed.`), cauBao(S).join(' | ')); dong(S);
});

test('AC-775: tệp chưa lên được mà màn hiện Host khác: báo một lần, nêu Host nhận; về Host đó thì Overwrite vào đúng chỗ. Màn vẫn ở Host nhận thì hàng đợi là đủ', async () => {
  let S = await haiHost(), o = S.$('[data-file-in]');
  await S.sang(B); await chonXong(S, o, [{ name: 'notes.md', size: 3 }]);
  assert.equal(S.xhr.length, 0); assert.equal(cauBao(S).length, 1); assert.ok(cauBao(S)[0].startsWith(`Not uploaded to ${H} yet: notes.md.`), cauBao(S)[0]);
  await S.sang(H); assert.match(S.chu('[data-q]'), /notes\.md.*Overwrite/); await S.bam('[data-qa="ow"]'); await S.ngat(40);
  assert.deepEqual(denHost(S), [`${H} ${HOME}/notes.md`]); assert.equal(S.xhr[0].h['X-Fa-De'], '1'); assert.deepEqual(cauXong(S), [`notes.md uploaded to ${H}.`]); dong(S);
  S = await haiHost(); await chonXong(S, S.$('[data-file-in]'), [{ name: 'notes.md', size: 3 }]);
  assert.match(S.chu('[data-q]'), /notes\.md.*Overwrite/); assert.deepEqual(cauBao(S), []); dong(S);
});

test('AC-775: câu báo lỗi của thư mục nêu Host nhận; tên tệp trong câu báo xong là chữ, nhiều tệp thì một câu', async () => {
  let S = await haiHost(H, B, { kiem: () => ({ loi: 'You do not have permission.' }) }), d = eConf();
  await tha(S, [d]); await S.sang(B); d.nha(); await S.ngat(40);
  assert.equal(S.xhr.length, 0); assert.ok(cauBao(S).some((c) => c.includes('conf/') && c.includes(H) && c.includes('You do not have permission.')), cauBao(S).join(' | ')); dong(S);
  S = await haiHost(H, B, { xhr: { tu: false } }); d = eConf(); await tha(S, [d]); d.nha(); await S.ngat(30); await S.sang(B); await S.traXhr(0); await S.traXhr(1, { loi: 'No space left on the Host.' }); await S.ngat(40);
  assert.ok(cauBao(S).some((c) => c.includes('conf/') && c.includes(H) && c.includes('No space left on the Host.')), cauBao(S).join(' | ')); dong(S);
  S = await haiHost(); await chonXong(S, S.$('[data-file-in]'), [{ name: '<i>x</i>', size: 1 }]); assert.equal(S.$$('.toasts i').length, 0); assert.deepEqual(cauXong(S), [`<i>x</i> uploaded to ${H}.`]);
  await chonXong(S, S.$('[data-file-in]'), ['a1', 'a2', 'a3'].map((name) => ({ name, size: 1 }))); assert.deepEqual(cauXong(S).slice(1), [`3 files uploaded to ${H}.`]); dong(S);
});

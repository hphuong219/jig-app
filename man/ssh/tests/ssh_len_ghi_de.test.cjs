// AC-776, phía trang (man/ssh/trang/sh.js): tệp trên Host xuất hiện giữa lúc tải thì người dùng được hỏi (Upload Files) hay được kể tên (Upload Folder), không thấy «Done».
// Cầu giả trả {ton_tai: true} ở /ssh/len như cầu thật; phần script Host ở ssh_len_ghi_de.py. Không trễ thật. Tầng: check.
const test = require('node:test');
const assert = require('node:assert');
const { napSsh } = require('./sh_nap.cjs');

const HOME = '/home/u', H = 'uat-app-01';
const status = { may: [{ ten: H, dia_chi: '10.20.41.11' }], phien: { [H]: { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] } }, giu: [], giu_so: {}, giu_host: true };
const info = { env: {}, env_host: { [H]: 'UAT' }, bastion: {}, include: true };

// Mở màn, Explorer ở ~. tra(tên, xhr) → thân cầu trả cho tệp đó; null thì treo tới S.traLoi(i, thân). vd mo((t) => (t === 'a' ? { ton_tai: true } : { ok: true }))
async function mo(tra = () => ({ ok: true })) {
  const cu = globalThis.XMLHttpRequest, ds = [];
  globalThis.XMLHttpRequest = class {
    constructor() { this.upload = {}; this.h = {}; ds.push(this); }
    open() {}
    setRequestHeader(k, v) { this.h[k] = v; }
    tra(r) { this.responseText = JSON.stringify(r); this.onload(); }
    send() { this.ten = decodeURIComponent(this.h['X-Fa-Duong']).split('/').pop(); const r = tra(this.ten, this); if (r) setImmediate(() => !this.huy && this.tra(r)); }
    abort() { this.huy = true; this.onabort(); }
  };
  const S = await napSsh({ status, info, host: { [HOME]: () => [] }, tra: (u, b) => {
    if (u !== '/ssh/len-thu-muc') return undefined;
    if (b.buoc === 'kiem') return { ma: 'm1', duong: `${b.dich}/${b.ten}`, co: false, trung: [], so_trung: 0, so_tep: b.files.length, so_thu_muc: 0, byte: 0 };
    return b.buoc === 'tao' ? { ok: true, duong: `${HOME}/conf`, goc: `${HOME}/conf`, de: b.de } : { ok: true, so: ds.filter((q) => /"ok"/.test(q.responseText || '')).length };
  } });
  await S.ngat(10);
  S.xhr = ds;
  S.dong = () => { globalThis.XMLHttpRequest = cu; };
  S.toast = () => S.chu('.toasts') || '';
  S.tep = async (...ten) => { S.$('[data-file-in]').onchange({ target: { files: ten.map((name) => ({ name, size: 3 })), value: 'x' } }); await S.ngat(40); };
  S.thuMuc = async (...ten) => { S.$('[data-dir-in]').onchange({ target: { files: ten.map((t) => ({ name: t, size: 3, webkitRelativePath: `conf/${t}` })), value: 'x' } }); await S.ngat(80); };
  return S;
}
const vuong = (...ds) => (t) => (ds.includes(t) ? { ton_tai: true } : { ok: true });

test('AC-776 Upload Files: tệp xuất hiện giữa lúc tải thì hàng đợi hỏi Overwrite/Skip, không báo đã lên; bấm Overwrite mới gửi lại kèm ghi đè', async () => {
  let co = true;
  const S = await mo((t) => (t === 'app.env' && co ? { ton_tai: true } : { ok: true }));
  try {
    await S.tep('app.env', 'khac.txt');
    assert.match(S.chu('[data-q]'), /app\.env.*Overwrite.*Skip/); assert.doesNotMatch(S.toast(), /app\.env/); assert.match(S.toast(), /khac\.txt uploaded/);
    assert.deepEqual(S.xhr.map((q) => q.h['X-Fa-De']), ['0', '0']);
    co = false; await S.bam('[data-q] [data-qa="ow"]'); await S.ngat(40);
    assert.equal(S.xhr.length, 3); assert.equal(S.xhr[2].ten, 'app.env'); assert.equal(S.xhr[2].h['X-Fa-De'], '1'); assert.match(S.toast(), /app\.env uploaded/);
  } finally { S.dong(); }
});

test('AC-776 Upload Folder: tệp vướng thì được kể tên (đã thoát HTML), hàng ở lại tới khi đóng, không ghi Done; tệp khác vẫn lên', async () => {
  const S = await mo(vuong('b', '<i>d'));
  try {
    await S.thuMuc('a', 'b', 'c', '<i>d');
    assert.equal(S.xhr.length, 4);
    for (const c of [S.chu('.sh-qi[data-tm]'), S.toast()]) { assert.match(c, /2 files uploaded/); assert.match(c, /Not uploaded.*: (b, <i>d|<i>d, b)\./); assert.doesNotMatch(c, /Done/); }
    await S.tick(3); assert.ok(S.$('.sh-qi[data-tm]'), 'hàng còn đó');
    await S.bam('.sh-qi[data-tm] [data-qa="skip"]'); await S.ngat(10); assert.ok(!S.$('.sh-qi[data-tm]'), 'đóng thì hết');
  } finally { S.dong(); }
});

test('AC-776 Upload Folder: Cancel hay lỗi sau khi có tệp vướng thì câu báo vẫn kể tên tệp đó', async () => {
  let S = await mo((t) => (t === 'a' ? { ton_tai: true } : null));
  try { await S.thuMuc('a', 'b'); await S.bam('.sh-qi[data-tm] [data-qa="cancel"]'); await S.ngat(40); assert.match(S.toast(), /Cancelled.*Not uploaded.*: a\./); } finally { S.dong(); }
  S = await mo((t) => (t === 'a' ? { ton_tai: true } : { loi: 'No space left on device' }));
  try { await S.thuMuc('a', 'b'); assert.match(S.chu('.sh-qi[data-tm]'), /b: No space left on device.*Not uploaded.*: a\./); } finally { S.dong(); }
});

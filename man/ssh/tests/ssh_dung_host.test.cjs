// AC-789 (man/ssh/trang/sh.js): mọi thao tác Explorer, mọi lần lưu tệp là của Host nơi thao tác bắt đầu, dù màn đang hiện Host nào.
// Hộp và bước gõ env nêu Host đó; Phiên của nó đã đóng thì không gửi gì và nói tên nó. Tải tệp lên: ssh_len_thu_muc.test.cjs (AC-775).
// Cầu giả trả theo Host; đồng hồ giả (t.mock.timers) cho cổng 600 ms của nút Delete. Tầng: check; các ca khoảng 1 giây, tiến trình thoát sau vài giây vì hẹn giờ của toast.
const test = require('node:test');
const assert = require('node:assert');
const { napSsh, suKien } = require('./sh_nap.cjs');

const HOME = '/home/u', APP = HOME + '/app', CONF = HOME + '/a.conf';
const A = 'uat-app-01', B = 'uat-app-02', P = 'cfm-prod-db';
const FS = {
  [HOME]: () => [{ ten: 'app', thu_muc: true, co: 4096, luc: 100 }, { ten: 'a.conf', thu_muc: false, co: 30, luc: 100 }],
  [APP]: () => [{ ten: 'a.log', thu_muc: false, co: 10, luc: 100 }],
};
const INFO = { env: {}, env_host: { [A]: 'UAT', [B]: 'UAT', [P]: 'PROD' }, bastion: {}, include: true };
const HANG = (p) => `.sh-row[data-p="${p}"]`;
const phien = (...hs) => ({ may: [A, B, P].map((ten) => ({ ten, dia_chi: '' })), phien: Object.fromEntries(hs.map((h) => [h, { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] }])), giu: [], giu_so: {}, giu_host: true });
const TEP = (h) => ({ kieu: 'chu', co: 3, chu: 'gốc ' + h, ban: 'ban ' + h, sua: true, ly_do: '', crlf: false });

// Màn ở Host a, Host b cũng có Phiên. S.sang(h): chọn Host h. S.giu(url, h): lời gọi đó chờ tới S.nha(thân). vd (await mo(A, B)).hien() → 'uat-app-01'
async function mo(a, b, rieng = () => undefined) {
  let giu = null, cho = null;
  const tra = (u, t) => {
    if (giu && t && giu[0] === u && giu[1] === t.host) { giu = null; return new Promise((r) => { cho = r; }); }
    const r = rieng(u, t); if (r !== undefined) return r;
    return { '/ssh/xoa-hoi': () => ({ ma: 'mã ' + t.host, so: 1 }), '/ssh/tai-ve': () => ({ ma: 't' }), '/ssh/tep': () => TEP(t.host), '/ssh/luu': () => ({ ban: 'mới' }) }[u]?.();
  };
  const S = await napSsh({ status: phien(a, b), info: INFO, host: FS, tra });
  S.giu = (u, h) => { giu = [u, h]; }; S.nha = async (r) => { assert.ok(cho, 'có lời gọi đang chờ'); cho(r); await S.ngat(30); };
  S.hien = () => S.chu('[data-hpname]');
  S.sang = async (h) => { await S.bam('[data-hp]'); await S.bam(`[data-h="${h}"]`); await S.ngat(30); assert.equal(S.hien(), h); };
  S.muc = async (nhan) => { const n = S.$$('.sh-menu button').find((x) => x.textContent.includes(nhan)); assert.ok(n, 'menu có ' + nhan); await S.bam(n); await S.ngat(20); };
  S.menu = async (p, nhan) => { await S.bamPhai(S.$(HANG(p))); await S.muc(nhan); };
  S.go = async (v) => { const i = S.$('[data-tree] input'); assert.ok(i, 'có ô nhập tên'); i.value = v; i.oninput(); i.onkeydown(suKien('keydown', { key: 'Enter', target: i })); await S.ngat(20); };
  S.lenh = async (k, v) => { S.W.dispatchEvent({ type: 'message', origin: S.W.location.origin, source: S.W.parent, data: { jig: 'lenh', k, v } }); await S.ngat(20); };
  S.goc = () => S.$('.sh-crumb.on').getAttribute('data-cr');
  // Lời gọi kể từ mốc n, bỏ /ssh/khong-gian: màn tự ghi nhớ tab của từng Host sau 1,5 giây thật, có thể rơi vào ca bất kỳ
  S.tu = (n) => S.goi.slice(n).filter(([u]) => u !== '/ssh/khong-gian');
  // Trong đó, lời gọi mang tên Host h. vd sau khi xoá ở A: S.cua(A, n) → ['/ssh/xoa', '/ssh/thu-muc-nhieu']
  S.cua = (h, n = 0) => S.tu(n).filter(([, t]) => t && JSON.stringify(t).includes(JSON.stringify(h))).map(([u]) => u);
  S.bao = () => S.$$('.toasts .toast').map((x) => x.textContent.replace(/\s+/g, ' ').trim());
  await S.sang(a); return S;
}
const CAP = [[A, B, ''], [P, B, 'PROD'], [A, P, '']];
const hopCua = (S, a, b) => { const h = S.hop(); assert.ok(h, 'có hộp'); assert.ok((h.textContent + h.innerHTML).includes(a), 'hộp nêu ' + a); assert.ok(!(h.textContent + h.innerHTML).includes(b), 'hộp không nêu ' + b); };

const MENU = { 'hàng thư mục': (S) => S.bamPhai(S.$(HANG(APP))), 'hàng tệp': (S) => S.bamPhai(S.$(HANG(CONF))), 'nền cây': (S) => S.bamPhai(S.$('[data-tree]')), 'nút ⋯': (S) => S.bam('[data-more]'), 'nút Find': (S) => S.bam('[data-find]') };
for (const [ten, moMenu] of Object.entries(MENU)) {
  // Danh sách mục đọc từ chính menu: mục thêm sau này tự được kiểm
  test(`AC-789: menu ${ten}: mục nào cũng là của Host nơi menu mở`, async () => {
    let S = await mo(A, B); await moMenu(S); const so = S.$$('.sh-menu button').length, sai = []; assert.ok(so >= 2);
    for (let k = 0; k < so; k++) for (const [a, b] of CAP) {
      S = await mo(a, b); await moMenu(S); await S.sang(b);
      const n = S.goi.length, nut = S.$$('.sh-menu button')[k], K = nut.constructor.prototype, goc = K.click; if (nut.disabled) continue;
      K.click = () => {}; try { await S.bam(nut); await S.ngat(30); } finally { K.click = goc; } // click(): ô chọn tệp, thẻ tải về
      const hop = S.hop(); if (S.cua(b, n).length || (hop && (hop.textContent + hop.innerHTML).includes(b))) sai.push(`${nut.textContent.trim()} ở ${a}, màn hiện ${b}: ${S.cua(b, n)}`);
    }
    assert.deepEqual(sai, []);
  });
}

test('AC-789: Delete: hộp, bước gõ env và lời xoá là của Host nơi hộp mở; Phiên đã đóng thì không xoá, nói tên Host', async (t) => {
  // truoc: màn đã hiện Host khác từ lúc menu còn mở; không thì đổi sau khi hộp mở
  for (const [a, b, env, dong, truoc] of [...CAP.map((c) => [...c, false, false]), ...CAP.map((c) => [...c, false, true]), [A, B, '', true, false]]) {
    const S = await mo(a, b); t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
    try {
      await S.bamPhai(S.$(HANG(APP))); if (truoc) await S.sang(b); await S.muc('Delete'); if (!truoc) await S.sang(b); if (dong) await S.trangThai(phien(b)); hopCua(S, a, b);
      t.mock.timers.tick(700); if (env) await S.goHop(env); const n = S.goi.length;
      await S.nutHop('Delete'); await S.ngat(10); t.mock.timers.tick(700); await S.ngat(20);
      assert.deepEqual(S.post('/ssh/xoa').map(([, x]) => x), dong ? [] : [{ host: a, ma: 'mã ' + a, xac_nhan: env }]); assert.deepEqual(S.cua(b, n), []);
      if (dong) assert.ok(S.bao().includes(`Not deleted: app. The Session on ${a} has closed.`), S.bao().join(' | '));
    } finally { t.mock.timers.reset(); }
  }
});

for (const [nhan, p, url, nut] of [['New File', APP, '/ssh/tao', 'Create'], ['New Folder', APP, '/ssh/tao', 'Create'], ['Rename', CONF, '/ssh/doi-ten', 'Rename']]) {
  test(`AC-789: ${nhan}: tên gõ ở Explorer nào thì ghi vào Host đó, kể cả khi chờ gõ env hay chờ cầu; Phiên đã đóng thì không ghi`, async () => {
    let S = await mo(P, B); await S.menu(p, nhan); await S.go('moi.txt'); await S.sang(B); hopCua(S, P, B);
    let n = S.goi.length; await S.goHop('PROD'); await S.nutHop(nut); await S.ngat(30);
    assert.deepEqual(S.post(url).map(([, x]) => [x.host, x.xac_nhan]), [[P, 'PROD']]); assert.deepEqual(S.cua(B, n), []); assert.equal(S.hien(), B, 'màn không tự đổi Host');
    S = await mo(A, B); await S.menu(p, nhan); S.giu(url, A); await S.go('moi.txt'); await S.sang(B); n = S.goi.length; await S.nha({ ok: true });
    assert.deepEqual(S.post(url).map(([, x]) => x.host), [A]); assert.deepEqual(S.cua(B, n), []); assert.equal(S.hien(), B);
    S = await mo(A, B); await S.bamPhai(S.$(HANG(p))); await S.sang(B); await S.muc(nhan); assert.equal(S.$('[data-tree] input'), null, 'Explorer đang hiện không mở ô nhập'); assert.equal(S.bao().length, 1); assert.match(S.bao()[0], new RegExp(`^Not .*${A}`));
    S = await mo(P, B); await S.menu(p, nhan); await S.go('moi.txt'); await S.trangThai(phien(B)); await S.goHop('PROD'); await S.nutHop(nut); await S.ngat(20);
    assert.equal(S.post(url).length, 0); assert.ok(S.bao().some((c) => c.startsWith('Not ') && c.endsWith(`The Session on ${P} has closed.`)), S.bao().join(' | '));
  });
}

test('AC-789: Phiên của Host nơi menu mở đã đóng: mọi mục cần Host không gửi gì, câu báo nêu tên Host', async () => {
  for (const [nhan, p, chu] of [['Go to File', APP, 'Not searched'], ['Find in Folder', APP, 'Not searched'], ['New File', APP, 'Not created'], ['New Folder', APP, 'Not created'], ['Set as Tree Root', APP, 'Not opened'], ['Rename', CONF, 'Not renamed'], ['Delete', APP, 'Not deleted'], ['Download', CONF, 'Not downloaded']]) {
    const S = await mo(A, B); await S.bamPhai(S.$(HANG(p))); await S.trangThai(phien(B)); await S.ngat(30); const n = S.goi.length;
    await S.muc(nhan); assert.deepEqual(S.tu(n), [], nhan); assert.equal(S.hop(), null, nhan + ': không mở hộp');
    const c = S.bao(); assert.equal(c.length, 1, nhan); assert.ok(c[0].startsWith(chu) && c[0].endsWith(`The Session on ${A} has closed.`), c[0]);
  }
});

test('AC-789: chọn một kết quả của Go to File, Find in Folder: mở tệp của Host đã tìm', async () => {
  for (const [nhan, nut] of [['Go to File', '[data-j]'], ['Find in Folder', '[data-k]']]) {
    const S = await mo(A, B, (u) => (u === '/ssh/tim' ? { ds: nhan === 'Go to File' ? ['a.conf'] : [{ tep: 'a.conf', dong: 1, chu: 'x' }] } : undefined));
    await S.bam('[data-find]'); await S.muc(nhan); hopCua(S, A, B);
    if (nhan === 'Find in Folder') { const q = S.hop().querySelector('[data-q]'); q.value = 'x'; q.onkeydown(suKien('keydown', { key: 'Enter', target: q })); await S.ngat(20); }
    await S.sang(B); const n = S.hop().querySelector(nut); assert.ok(n, nhan + ': có kết quả'); await S.bam(n); await S.ngat(30);
    assert.deepEqual(S.post('/ssh/tim').map(([, x]) => x.host), [A]); assert.deepEqual(S.post('/ssh/tep').map(([, x]) => [x.host, x.duong]), [[A, CONF]]);
  }
});

test('AC-789: câu trả lời về muộn (Go to Folder, Reveal in Files, Set as Tree Root, Refresh now) chỉ đổi Explorer của Host đã hỏi', async () => {
  const VIEC = {
    'Go to Folder': [async (S) => { await S.bam('[data-go]'); const i = S.$('[data-gi]'); i.value = '~/app'; i.onkeydown(suKien('keydown', { key: 'Enter', target: i })); await S.ngat(10); }, '/ssh/thu-muc-nhieu'],
    'Reveal in Files': [(S) => S.lenh('cwd'), '/ssh/cwd'],
    'Set as Tree Root': [(S) => S.menu(APP, 'Set as Tree Root'), '/ssh/thu-muc-nhieu'],
    'Refresh now': [(S) => S.bam('[data-refresh]'), '/ssh/thu-muc-nhieu'],
  };
  for (const [nhan, [lam, url]] of Object.entries(VIEC)) {
    const S = await mo(A, B); await S.sang(B); await S.sang(A); S.giu(url, A); await lam(S); await S.sang(B);
    const n = S.goi.length, cay = S.chu('[data-tree]'); assert.equal(S.goc(), HOME);
    await S.nha(url === '/ssh/cwd' ? { duong: APP } : { nha: HOME, ds: [{ duong: nhan === 'Refresh now' ? HOME : APP, that: APP, ds: FS[APP](), cat: false }] });
    assert.deepEqual(S.cua(B, n), [], nhan); assert.equal(S.hien(), B); assert.equal(S.goc(), HOME, nhan); assert.equal(S.chu('[data-tree]'), cay, nhan + ': cây đang hiện giữ nguyên');
    if (nhan !== 'Refresh now') { await S.sang(A); assert.equal(S.goc(), APP, nhan + ': Explorer của Host đã hỏi đổi gốc'); }
  }
});

test('AC-789: lưu tệp: Save, Overwrite, Recreate, Save All ghi đúng chữ, đúng bản của tab vào đúng Host của tab', async () => {
  const luu = (S) => S.post('/ssh/luu').map(([, x]) => [x.host, x.duong, x.chu, x.ban, x.xac_nhan]);
  const moTep = async (S, h) => { await S.sang(h); await S.bam(HANG(CONF)); await S.ngat(20); const ta = S.$('.sh-ed-ta'); assert.equal(ta.value, 'gốc ' + h); ta.value = 'sửa ' + h; ta.oninput(); };
  const dung = (h, xn = '') => [h, CONF, 'sửa ' + h, 'ban ' + h, xn];
  let S = await mo(P, B); await moTep(S, B); await moTep(S, P); await S.phim('s', { metaKey: true }); await S.sang(B); hopCua(S, P, B); await S.goHop('PROD'); await S.nutHop('Save'); await S.ngat(20);
  assert.deepEqual(luu(S), [dung(P, 'PROD')]);
  for (const [nut, dau] of [['Overwrite', { doi: true }], ['Recreate', { mat: true }]]) {
    let lan = 0; S = await mo(A, B, (u) => (u === '/ssh/luu' && !lan++ ? dau : undefined)); await moTep(S, B); await moTep(S, A); await S.phim('s', { metaKey: true }); await S.ngat(20); await S.sang(B); hopCua(S, A, B); await S.nutHop(nut); await S.ngat(20);
    assert.deepEqual(luu(S), [dung(A), dung(A)], nut);
  }
  S = await mo(A, B); await moTep(S, B); await moTep(S, A); await S.lenh('dong-nhieu', 'het'); await S.sang(B); await S.nutHop('Save All'); await S.ngat(40);
  assert.deepEqual(luu(S).sort(), [dung(A), dung(B)].sort());
  S = await mo(P, B); await moTep(S, P); await moTep(S, B); await S.lenh('dong-nhieu', 'het'); await S.nutHop('Save All'); await S.ngat(20); // tab đang hiện là tệp của B
  hopCua(S, P, B); await S.goHop('PROD'); await S.nutHop('Save'); await S.ngat(40); assert.deepEqual(luu(S).sort(), [dung(P, 'PROD'), dung(B)].sort());
});

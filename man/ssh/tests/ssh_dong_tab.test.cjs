// AC-791 (man/ssh/trang/sh.js): hộp hỏi khi đóng hay Detach một tab chỉ tác động đúng tab mà hộp nêu, dù danh sách tab đổi trong lúc hộp mở.
// Tab đó không còn thì không đóng gì và nói ngắn. Danh sách tab đổi qua ảnh trạng thái như thật (S.may). Cầu giả, không trễ thật. Tầng: check; các ca dưới 1 giây, tiến trình thoát sau vài giây vì hẹn giờ của toast.
const test = require('node:test');
const assert = require('node:assert');
const { napSsh } = require('./sh_nap.cjs');

const HOME = '/home/u', A = 'uat-app-01', B = 'uat-app-02';
const TEP = ['a.conf', 'b.conf', 'c.conf'];
const FS = { [HOME]: () => TEP.map((ten) => ({ ten, thu_muc: false, co: 5, luc: 100 })) };
const BA = { [A]: ['@1', '@2'], [B]: ['@1'] }; // hai terminal ở A, một ở B
// Ảnh trạng thái: terminal nào của Host nào còn chạy; giu: Host có tmux. vd anh({ [A]: ['@1'] }) → A còn một terminal
const anh = (o, giu = true) => ({ may: [A, B].map((ten) => ({ ten, dia_chi: '' })), giu: [], giu_so: {}, giu_host: giu,
  phien: Object.fromEntries(Object.entries(o).map(([h, ids]) => [h, { tabs: ids.map((id, i) => ({ id, dang: !i, ten: '' })), ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] }])) });

// Màn với các terminal trong o. S.sua(tệp, chữ): mở tệp và gõ, chưa lưu. S.gui(): lời gọi đóng, Detach, ngắt. vd đóng @2 của A → [['/ssh/tab', A, 'dong', '@2']]
async function mo(o = BA, giu = true) {
  const S = await napSsh({ status: anh(o, giu), info: { env: {}, env_host: {}, bastion: {}, include: true }, host: FS, tra: (u, t) => (u === '/ssh/tep' ? { kieu: 'chu', co: 3, chu: 'gốc', ban: 'b', sua: true, ly_do: '', crlf: false } : u === '/ssh/luu' ? { ban: 'm' } : undefined) });
  S.may = (o2) => S.trangThai(anh(o2, giu));
  S.tabs = () => S.$$('.sh-tab').filter((n) => n.dataset.t != null);
  S.tab = (ten, k = 0) => S.tabs().filter((n) => n.textContent.includes(ten))[k];
  S.xem = async (ten, k) => { await S.bam(S.tab(ten, k)); await S.ngat(10); };
  S.chuCua = async (ten) => { await S.xem(ten); return S.$('.sh-ed-ta').value; };
  S.sua = async (ten, chu) => { await S.bam(`.sh-row[data-p="${HOME}/${ten}"]`); await S.ngat(20); const ta = S.$('.sh-ed-ta'); ta.value = chu; ta.oninput(); };
  S.dong = async (ten, k) => { await S.bam(S.tab(ten, k).querySelector('[data-x]')); await S.ngat(10); };
  S.lenh = async (k, v) => { S.W.dispatchEvent({ type: 'message', origin: S.W.location.origin, source: S.W.parent, data: { jig: 'lenh', k, v } }); await S.ngat(20); };
  S.xacNhan = async (nut) => { await S.nutHop(nut); await S.ngat(30); };
  S.gui = () => S.goi.filter(([u, t]) => t && (u === '/ssh/tat' || (u === '/ssh/tab' && t.lam !== 'chon' && t.lam !== 'chay'))).map(([u, t]) => [u, t.host, t.lam || '', t.id || '']);
  S.bao = () => S.$$('.toasts .toast').map((n) => n.textContent.replace(/\s+/g, ' ').trim());
  await S.ngat(20); await S.xem(A); return S;
}

const DONG = {
  'nút ✕': (S) => S.dong('b.conf'),
  'phím tắt': async (S) => { await S.xem('b.conf'); await S.lenh('dong'); },
  'số thứ tự': (S) => S.lenh('dong-so', S.tabs().indexOf(S.tab('b.conf')) + 1),
  'menu của tab': async (S) => { await S.bamPhai(S.tab('b.conf')); await S.bam(S.$$('.sh-menu button').find((n) => n.querySelectorAll('span')[1].textContent === 'Close')); await S.ngat(10); },
};
for (const [cach, dong] of Object.entries(DONG)) {
  test(`AC-791: đóng tệp chưa lưu bằng ${cach}: Discard chỉ đóng tệp mà hộp nêu; tệp khác còn nguyên chữ chưa lưu`, async () => {
    for (const con of [BA, { [A]: ['@1'], [B]: ['@1'] }, { [B]: ['@1'] }, { [A]: ['@1', '@2', '@3'], [B]: ['@1'] }]) {
      const S = await mo(); await S.sua('b.conf', 'chữ b'); await S.sua('c.conf', 'chữ c'); await S.sua('a.conf', 'chữ a');
      await dong(S); assert.match(S.hop().textContent, /b\.conf/); await S.may(con); await S.xacNhan('Discard');
      assert.equal(S.tab('b.conf'), undefined); assert.equal(await S.chuCua('c.conf'), 'chữ c'); assert.equal(await S.chuCua('a.conf'), 'chữ a'); assert.deepEqual(S.gui(), []); assert.deepEqual(S.bao(), []);
    }
  });
}

test('AC-791: tệp mà hộp nêu đã đóng: không đóng tab nào khác, câu báo nêu tên tệp', async () => {
  const S = await mo(); await S.sua('b.conf', 'chữ b'); await S.sua('c.conf', 'chữ c'); const so = S.tabs().indexOf(S.tab('b.conf')) + 1;
  await S.lenh('dong-so', so); await S.lenh('dong-so', so); // hai hộp cho cùng một tệp
  await S.xacNhan('Discard'); assert.equal(S.tab('b.conf'), undefined); const n = S.tabs().length; await S.xacNhan('Discard');
  assert.equal(S.tabs().length, n); assert.equal(await S.chuCua('c.conf'), 'chữ c'); assert.deepEqual(S.bao(), ['b.conf is no longer open. Nothing else was closed.']);
});

test('AC-791: Close window chỉ đóng terminal mà hộp nêu; terminal đó đã thoát thì không gửi lệnh nào và nói tên Host', async () => {
  // [terminal lúc mở hộp, terminal lúc xác nhận, lời gọi mong đợi cho @2 của A]
  const DUNG = [['/ssh/tab', A, 'dong', '@2']];
  for (const [luc, con, gui] of [[BA, BA, DUNG], [BA, { [A]: ['@1', '@2'] }, DUNG], [{ [A]: ['@2'], [B]: ['@1'] }, { [A]: ['@2', '@3'], [B]: ['@1'] }, DUNG], [BA, { [A]: ['@1'], [B]: ['@1'] }, []], [BA, { [B]: ['@1'] }, []]]) {
    const S = await mo(luc); await S.dong(A, luc[A].indexOf('@2')); assert.ok(S.hop().textContent.includes(A)); await S.may(con); await S.may(con); await S.xacNhan('Close window');
    assert.deepEqual(S.gui(), gui); assert.deepEqual(S.bao(), gui.length ? [] : [`This terminal on ${A} is no longer open. Nothing else was closed.`]);
  }
});

test('AC-791: Detach ở Host không có tmux: hộp chỉ áp cho terminal đã hỏi; terminal đó đã thoát thì Phiên ở lại', async () => {
  for (const [con, gui] of [[BA, [['/ssh/tab', A, 'tach', '@2']]], [{ [A]: ['@1'], [B]: ['@1'] }, []]]) {
    const S = await mo(BA, false); await S.xem(A, 1); await S.lenh('detach'); assert.ok(S.hop().textContent.includes(A)); await S.may(con); await S.xacNhan('Disconnect');
    assert.deepEqual(S.gui(), gui); if (!gui.length) assert.deepEqual(S.bao(), [`This terminal on ${A} is no longer open. Nothing else was closed.`]);
  }
});

test('AC-791: Close All Files: chỉ các tệp trong hộp đóng, mỗi tệp lưu đúng chữ của nó, terminal còn; Cancel không đóng gì', async () => {
  for (const nut of ['Discard All', 'Save All', 'Cancel']) {
    const S = await mo(); await S.sua('b.conf', 'chữ b'); await S.sua('c.conf', 'chữ c'); await S.lenh('dong-nhieu', 'het'); await S.may({ [A]: ['@1'], [B]: ['@1'] }); await S.xacNhan(nut);
    assert.equal(S.tabs().filter((n) => /\.conf/.test(n.textContent)).length, nut === 'Cancel' ? 2 : 0); assert.equal(S.tabs().filter((n) => n.textContent.includes('uat-app')).length, 2); assert.deepEqual(S.gui(), []);
    assert.deepEqual(S.post('/ssh/luu').map(([, t]) => [t.duong, t.chu]).sort(), nut === 'Save All' ? [[HOME + '/b.conf', 'chữ b'], [HOME + '/c.conf', 'chữ c']] : []);
  }
});

// ── AC-791, chữ đang gõ và cửa sổ riêng ──
// sh-term.js thật với Terminal và WebSocket giả: S.go(chữ) đưa chữ cho phần tử đang giữ con trỏ như bàn phím; S.vao[h] là chữ đã tới Host h.
// vd: con trỏ ở terminal A, S.go('ls') → S.vao[A] === 'ls'; con trỏ không ở terminal nào → không Host nào nhận
async function moGo(o, giu = true) {
  const vao = {}, S0 = await mo(o, giu), { W, doc } = S0;
  W.WebSocket = class { constructor(u) { this.h = new URL(u).searchParams.get('host'); this.readyState = 0; setImmediate(() => { this.readyState = 1; this.onopen?.(); }); } send(b) { if (typeof b !== 'string') vao[this.h] = (vao[this.h] || '') + new TextDecoder().decode(b); } close() { this.readyState = 3; } };
  W.getComputedStyle = () => ({ getPropertyValue: () => '' });
  W.Terminal = class { constructor() { this.cols = 80; this.rows = 24; this.options = {}; } open(n) { this.textarea = doc.createElement('textarea'); this.textarea.className = 'xterm-helper-textarea'; this.textarea.gui = (s) => this.nhan(s); n.append(this.textarea); } attachCustomKeyEventHandler() {} onData(f) { this.nhan = f; } onBinary() {} onResize() {} focus() { this.textarea.focus(); } write(b, f) { f(); } reset() {} dispose() {} };
  W.JIG_TERM = 'pty';
  const S = Object.assign(S0, { vao });
  // Như trình duyệt: phần tử đã gỡ hay nằm trong vùng ẩn thì không giữ con trỏ
  S.con = () => { const a = doc.activeElement; for (let p = a; p; p = p.parentNode) if (p.hidden) return doc.body; return a && a.isConnected ? a : doc.body; };
  // Bấm Host h ở ô chọn Host. Ô chọn hẹn 20 ms rồi đặt con trỏ vào ô lọc; chọn xong thì ô đó đã ẩn, nên bỏ hẹn giờ kẻo nổ giữa ca. vd: S.chonHost(B) → màn chờ nối B
  S.chonHost = async (h) => { const g = globalThis.setTimeout; globalThis.setTimeout = () => 0; try { S.noi(S.$('[data-hp]'), { type: 'click', target: S.$('[data-hp]'), preventDefault() {}, stopPropagation() {} }); } finally { globalThis.setTimeout = g; } await S.bam(`[data-h="${h}"]`); await S.ngat(10); };
  S.go = async (s) => { S.con().gui?.(s); await S.ngat(4); };
  S.cau = () => S.$$('[data-hold]').map((n) => n.textContent.replace(/\s+/g, ' ').trim()).join('|');
  S.hien = () => S.$('.sh-tab.on').textContent.trim();
  S.cho = async (o2) => { await S.may(o2); await S.ngat(20); };
  await S.xem(A); await S.ngat(20); return S;
}
const CAU_B = `The tab you were using is no longer here. This is ${B}. Click the terminal to type.`;

test('AC-791: terminal khác của Host đang ở cửa sổ riêng: Close window và Detach chỉ áp cho terminal mà hộp nêu, Phiên ở lại', async () => {
  const tach = (giu) => { const a = anh(BA, giu); a.phien[A].tach = ['@1']; return a; };
  for (const truoc of [true, false]) for (const [giu, lam, nut] of [[true, 'dong', 'Close window'], [false, 'dong', 'Close window'], [false, 'tach', 'Disconnect']]) {
    const S = await mo(BA, giu); await S.xem(A, 1);
    if (truoc) await S.trangThai(tach(giu)); // @1 ra cửa sổ riêng trước, hay trong lúc hộp mở
    if (lam === 'dong') await S.dong(A, S.tabs().filter((n) => n.textContent.includes(A)).length - 1); else await S.lenh('detach');
    if (!truoc) await S.trangThai(tach(giu)); await S.xacNhan(nut);
    assert.deepEqual(S.gui(), [['/ssh/tab', A, lam, '@2']], `${lam}, ${truoc ? 'trước' : 'trong'} lúc hộp mở`);
  }
});

test('AC-791: tab đang gõ không còn, Host còn terminal: màn sang terminal cùng Host, gõ được ngay, không câu báo', async () => {
  const S = await moGo(); await S.xem(A, 1); await S.go('một '); await S.cho({ [A]: ['@1'], [B]: ['@1'] });
  assert.equal(S.hien(), A); await S.go('hai'); assert.deepEqual(S.vao, { [A]: 'một hai' }); assert.equal(S.cau(), '');
  // đóng chính tệp đang xem; tệp nằm sau mọi terminal
  await S.bam(`.sh-row[data-p="${HOME}/a.conf"]`); await S.ngat(20); await S.dong('a.conf'); await S.ngat(20); assert.equal(S.$('[data-hpname]').textContent.trim(), A);
});

test('AC-791: Host hết tab: màn hiện Host khác nhưng không terminal nào nhận chữ, câu báo nêu Host đang hiện; người dùng bấm thì gõ được và câu mất', async () => {
  for (const bam of [(S) => S.bam('[data-hold]'), (S) => S.bam('[data-body]'), (S) => S.xem(B), (S) => S.lenh('term-tab', 1)]) {
    const S = await moGo({ [A]: ['@1'], [B]: ['@1'] }); await S.go('một'); await S.cho({ [B]: ['@1'] });
    assert.equal(S.hien(), B); assert.equal(S.cau(), CAU_B); await S.go('hai'); await S.lenh('focus'); await S.go('ba'); await S.cho({ [B]: ['@1', '@2'] }); await S.go('bốn');
    assert.deepEqual(S.vao, { [A]: 'một' });
    await bam(S); await S.ngat(20); assert.equal(S.cau(), ''); await S.go('năm'); assert.deepEqual(S.vao, { [A]: 'một', [B]: 'năm' });
  }
});

test('AC-791: người dùng tự chuyển tab bằng chuột hay phím tắt thì gõ được ngay; Host khác đổi tab trong nền thì con trỏ ở yên', async () => {
  const S = await moGo(); await S.xem(B); await S.go('b1'); await S.xem(A, 1); await S.go('a1'); await S.lenh('host', 1); await S.ngat(10); await S.go('b2'); await S.lenh('term-tab', 1); await S.go('a2');
  assert.deepEqual(S.vao, { [B]: 'b1b2', [A]: 'a1a2' });
  for (const o of [{ [A]: ['@1', '@2'], [B]: ['@1', '@7'] }, { [A]: ['@1', '@2'], [B]: ['@7'] }, { [A]: ['@1', '@2'] }]) { const c = S.con(); await S.cho(o); assert.equal(S.con(), c); assert.equal(S.cau(), ''); await S.go('.'); }
  assert.equal(S.vao[A], 'a1a2...');
});

test('AC-791: đóng tệp đứng trước tab đang gõ: màn ở lại tab đó, chữ vẫn vào Host đó', async () => {
  const S = await moGo({ [A]: ['@1'] }); await S.bam(`.sh-row[data-p="${HOME}/a.conf"]`); await S.ngat(20); await S.cho(BA); await S.xem(A, 1); await S.go('một '); await S.dong('a.conf'); await S.ngat(20); await S.go('hai');
  assert.deepEqual(S.vao, { [A]: 'một hai' }); assert.equal(S.tab('a.conf'), undefined);
});

test('AC-791: nối thêm một Host: đã sang tab khác thì màn và chữ ở lại đó; chờ tại chỗ thì vào Host mới, gõ được ngay', async () => {
  for (const cho of [false, true]) {
    const S = await moGo({ [A]: ['@1'] }), goc = S.W.fetch; let nha; const f = (u, o) => (u === '/ssh/mo' ? new Promise((r) => { nha = () => r({ ok: true, json: async () => ({ ok: true }) }); }) : goc(u, o)); S.W.fetch = f; globalThis.fetch = f;
    await S.chonHost(B); assert.ok(nha, 'đang nối'); if (!cho) { await S.xem(A); await S.go('một '); }
    await S.cho({ [A]: ['@1'] }); await S.cho({ [A]: ['@1'], [B]: ['@1'] }); nha(); await S.ngat(30); await S.go('hai');
    assert.equal(S.hien(), cho ? B : A); assert.deepEqual(S.vao, cho ? { [B]: 'hai' } : { [A]: 'một hai' }); assert.equal(S.cau(), ''); assert.ok(S.tab(B), 'tab của Host mới có ở hàng tab');
  }
});

test('AC-791: nối hai Host cùng lúc: chờ ở tab của Host nào thì ở lại tab đó, Host kia xong trước không kéo màn đi; Host đang chờ xong thì gõ được ngay', async () => {
  const S = await moGo({ [A]: ['@1'] }), C = 'uat-app-03', goc = S.W.fetch, nha = {}, may = (...hs) => S.trangThai({ ...anh(Object.fromEntries(hs.map((h) => [h, ['@1']]))), may: [A, B, C].map((ten) => ({ ten, dia_chi: '' })) });
  const f = (u, o) => (u === '/ssh/mo' ? new Promise((r) => { nha[JSON.parse(o.body).host] = () => r({ ok: true, json: async () => ({ ok: true }) }); }) : goc(u, o)); S.W.fetch = f; globalThis.fetch = f;
  await may(A); await S.chonHost(B); await S.chonHost(C);
  await S.xem(B); await may(A); await may(A, C); nha[C](); await S.ngat(30);
  assert.equal(S.hien(), B); assert.equal(S.cau(), ''); await S.go('một'); assert.deepEqual(S.vao, {}, 'chưa Host nào nhận chữ');
  await may(A, B, C); nha[B](); await S.ngat(30); await S.go('hai'); assert.equal(S.hien(), B); assert.equal(S.cau(), ''); assert.deepEqual(S.vao, { [B]: 'hai' });
});

test('AC-791: tab thay thế là một tệp: câu báo nêu tệp và Host, còn nguyên khi tệp được vẽ lại, mất khi bấm', async () => {
  const S = await moGo({ [A]: ['@1'], [B]: ['@1'] }); await S.xem(B); await S.bam(`.sh-row[data-p="${HOME}/a.conf"]`); await S.ngat(20);
  await S.cho({ [B]: ['@1'] }); await S.cho({ [A]: ['@1'], [B]: ['@1'] }); await S.xem(A); await S.go('một'); // tab của A nằm sau tệp của B
  await S.cho({ [B]: ['@1'] }); assert.match(S.hien(), /a\.conf/); const cau = `The tab you were using is no longer here. This is a.conf on ${B}. Click the file to type.`; assert.equal(S.cau(), cau);
  const cu = FS[HOME]; FS[HOME] = () => cu().map((n) => ({ ...n, luc: 200 })); // tệp đổi trên Host: Refresh vẽ thêm dải «changed»
  try { await S.bam('[data-refresh]'); await S.ngat(30); } finally { FS[HOME] = cu; } assert.ok(S.$('.sh-chg'), 'thân màn đã vẽ lại');
  assert.equal(S.cau(), cau); await S.go('hai'); assert.deepEqual(S.vao, { [A]: 'một' }); await S.bam('[data-hold]'); assert.equal(S.cau(), '');
});

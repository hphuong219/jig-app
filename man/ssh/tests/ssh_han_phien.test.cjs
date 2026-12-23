// FR-324 Hạn Phiên SSH, phía trang (man/ssh/trang/sh.js, sh-lib.js): AC-764 cảnh báo dưới 15 phút, AC-765 dải vì sao Phiên đóng, AC-766 hộp Extend.
// Cầu giả đi theo hợp đồng ảnh trạng thái (het, con_phut, dong_vi); /ssh/gia-han đổi het như cầu thật. Đồng hồ là Date.now giả, nhịp do test đẩy: không trễ thật.
// Phần cầu (bộ hẹn tmux thật, nhật ký): ssh_han_phien.py. Cửa sổ tách: tests/cua_so_tach.test.cjs. Tầng: check.
const test = require('node:test');
const assert = require('node:assert');
const { napSsh, suKien } = require('./sh_nap.cjs');

const A = 'uat-app-01', B = 'sit-app-02';
const T0 = new Date(2026, 11, 22, 14, 0, 0).getTime(); // 14:00 giờ máy
const PHUT = 60000;
const gio = (ms) => { const d = new Date(ms), p = (v) => String(v).padStart(2, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}`; };
const goc = Date.now;
let luc = T0;
test.beforeEach(() => { luc = T0; Date.now = () => luc; });
test.afterEach(() => { Date.now = goc; });

// ph(phút còn lại) → một Phiên trong ảnh. cu: cầu cũ, không có het
const ph = (phut, them = {}) => ({ tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', con_phut: Math.floor(phut), het: Math.round((luc + phut * PHUT) / 1000), han_phut: 240, tach: [], ...them });
const cu = (phut) => { const k = ph(phut); delete k.het; return k; };
const anh = (phien, them = {}) => ({ may: [{ ten: A, dia_chi: '10.0.0.1' }, { ten: B, dia_chi: '10.0.0.2' }], phien, giu: [], giu_so: {}, giu_host: true, dong_vi: [], ...them });

async function mo(status, { hong } = {}) {
  let S, st = status;
  const tra = (u, b) => {
    if (u === '/ssh/trang-thai') return st;
    if (u === '/ssh/gia-han') {
      if (hong) return { loi: hong };
      const k = st.phien[b.host], phut = b.gio == null ? k.han_phut : b.gio * 60;
      st = { ...st, phien: { ...st.phien, [b.host]: { ...k, con_phut: phut, ...(k.het ? { het: Math.floor(luc / 1000) + phut * 60 } : {}), han_phut: phut } } };
      return { ok: true };
    }
    return undefined;
  };
  S = await napSsh({ status, info: { env: {}, env_host: { [A]: 'UAT', [B]: 'SIT' }, bastion: {}, include: true }, tra });
  S.anh = async (v) => { st = v; await S.trangThai(v); };
  S.han = () => S.chu('[data-han]') || '';
  S.dai = () => (S.$('[data-notes]') && !S.$('[data-notes]').hidden ? S.chu('[data-notes]') : '');
  S.toast = () => S.chu('.toasts') || '';
  S.hopChu = () => (S.hop() ? S.hop().textContent.replace(/\s+/g, ' ').trim() : '');
  S.nut = (chu) => S.hop().querySelectorAll('.modal-foot .btn').find((b) => b.textContent.trim() === chu);
  S.go = async (v) => { const i = S.hop().querySelector('[data-g]'); i.value = v; S.noi(i, suKien('input', { target: i })); await S.ngat(); };
  S.lenh = async (k, v) => { S.W.dispatchEvent({ type: 'message', origin: S.W.location.origin, source: S.W.parent, data: { jig: 'lenh', k, v } }); await S.ngat(10); };
  // Extend từ menu chuột phải của tab thường (có cả khi còn nhiều giờ)
  S.moExtend = async () => { await S.bamPhai('.sh-tab[data-t="0"]'); await S.bam(S.$$('.sh-menu button').find((b) => /Extend/.test(b.textContent))); };
  return S;
}

// ───────────── AC-764 ─────────────
test('AC-764: 16 phút và đúng 15 phút: không cảnh báo; 14:59 và 14 phút: có giờ còn lại kèm nút Extend', async () => {
  for (const [phut, co] of [[16, null], [15, null], [15 - 1 / 60, '14 min left'], [14, '14 min left'], [0.5, 'less than 1 min left']]) {
    const S = await mo(anh({ [A]: ph(phut) }));
    if (co) { assert.ok(S.han().includes(co) && S.han().includes(A), `${phut} phút: «${S.han()}»`); assert.ok(S.$(`[data-extend="${A}"]`), 'có nút Extend'); }
    else assert.equal(S.$('[data-han]'), null, `${phut} phút: không cảnh báo`);
  }
});

test('AC-764: Host không đang chọn còn 14 phút vẫn báo, ghi tên Host; Host còn nhiều giờ thì không', async () => {
  const S = await mo(anh({ [A]: ph(200), [B]: ph(14) }));
  assert.match(S.han(), new RegExp(`${B}: 14 min left`));
  assert.ok(!S.han().includes(A));
  assert.equal(S.$$('[data-extend]').length, 1);
});

test('AC-764: mọi tab đã ra cửa sổ tách: cửa sổ chính vẫn báo', async () => {
  const S = await mo(anh({ [A]: ph(14, { tach: ['@1'] }) }));
  assert.match(S.han(), /14 min left/);
});

test('AC-764: không có ảnh mới, chỉ đồng hồ trôi qua mốc 15 phút: nhịp vẽ làm hiện, rồi đếm xuống', async () => {
  const S = await mo(anh({ [A]: ph(16) }));
  assert.equal(S.$('[data-han]'), null);
  luc += 2 * PHUT; await S.tick();
  assert.match(S.han(), /14 min left/);
  luc += 5 * PHUT; await S.tick();
  assert.match(S.han(), /9 min left/);
});

test('AC-764: bấm Extend trên hàng tab, gia hạn 4 giờ: gửi đúng Host, cảnh báo mất, qua mốc cũ không hiện lại', async () => {
  const S = await mo(anh({ [A]: ph(200), [B]: ph(14) }));
  await S.bam(`[data-extend="${B}"]`);
  await S.go('4'); await S.nutHop('Extend'); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/gia-han').map(([, b]) => b), [{ host: B, gio: 4 }]);
  assert.equal(S.$('[data-han]'), null, 'gia hạn xong không còn cảnh báo');
  luc += 20 * PHUT; await S.tick();
  assert.equal(S.$('[data-han]'), null);
});

test('AC-764: cầu cũ không gửi het: suy từ con_phut (14 → có, 16 → không); không có cả hai thì im, không lỗi', async () => {
  assert.match((await mo(anh({ [A]: cu(14) }))).han(), /14 min left/);
  assert.equal((await mo(anh({ [A]: cu(16) }))).$('[data-han]'), null);
  const k = cu(14); delete k.con_phut;
  assert.equal((await mo(anh({ [A]: k }))).$('[data-han]'), null);
});

// ───────────── AC-765 ─────────────
const dong = (ly, giu, l = luc) => anh({}, { dong_vi: [{ host: A, ly, luc: l, giu }] });

test('AC-765: hết hạn: nói reached its time limit kèm giờ đóng; chỉ nói chương trình còn chạy khi giu true', async () => {
  for (const [giu, co, khong] of [[true, /Programs keep running in tmux on the Host/, /have stopped/], [false, /not in tmux on the Host have stopped/, /keep running/], [null, /./, /Programs/]]) {
    const S = await mo(anh({ [A]: ph(1) }));
    assert.equal(S.dai(), '', 'Phiên còn mở: không dải');
    luc += PHUT; await S.anh(dong('het_han', giu));
    assert.match(S.dai(), new RegExp(`Session on ${A} reached its time limit`));
    assert.ok(S.dai().includes(gio(luc)), S.dai());
    assert.match(S.dai(), co); assert.doesNotMatch(S.dai(), khong);
  }
});

test('AC-765: thoát shell: chữ khác, không nói time limit; tự ngắt (cầu không gửi dong_vi) hay cầu cũ thiếu dong_vi: không dải, không lỗi', async () => {
  const S = await mo(anh({ [A]: ph(100) }));
  await S.anh(dong('thoat', true));
  assert.match(S.dai(), /last terminal exited/); assert.doesNotMatch(S.dai(), /time limit/);
  const D = await mo(anh({ [A]: ph(100) }));
  await D.anh(anh({})); assert.equal(D.dai(), '');
  const C = await mo(anh({ [A]: cu(100) }));
  const v = anh({}); delete v.dong_vi;
  await C.anh(v); assert.equal(C.dai(), '');
});

test('AC-765: Reopen mở lại đúng Host và dải mất', async () => {
  const S = await mo(anh({ [A]: ph(1) }));
  await S.anh(dong('het_han', true));
  await S.bam('[data-end-open]');
  assert.deepEqual(S.post('/ssh/mo').map(([, b]) => b.host), [A]);
  await S.anh(anh({ [A]: ph(240) }));
  assert.equal(S.dai(), '');
});

test('AC-765: Dismiss: cùng lần đóng không hiện lại ở ảnh sau; lần đóng mới (luc khác) thì hiện', async () => {
  const S = await mo(anh({ [A]: ph(1) }));
  const v = dong('het_han', true);
  await S.anh(v); await S.bam('[data-end-x]');
  assert.equal(S.dai(), '');
  await S.anh({ ...v }); assert.equal(S.dai(), '');
  await S.anh(dong('het_han', true, luc + 1000));
  assert.match(S.dai(), /reached its time limit/);
});

// ───────────── AC-766 ─────────────
test('AC-766: hộp Extend hiện giờ kết thúc hiện tại và giờ mới, đổi theo số gõ và theo đồng hồ; khác ngày thì kèm ngày', async () => {
  const S = await mo(anh({ [A]: ph(180) }));
  await S.moExtend();
  assert.ok(S.hopChu().includes(gio(T0 + 180 * PHUT)), 'giờ hiện tại: ' + S.hopChu());
  await S.go('5'); assert.ok(S.hopChu().includes('New end: ' + gio(T0 + 300 * PHUT)), S.hopChu());
  await S.go('6'); assert.ok(S.hopChu().includes('New end: ' + gio(T0 + 360 * PHUT)));
  luc += 3 * PHUT; await S.tick();
  assert.ok(S.hopChu().includes('New end: ' + gio(T0 + 363 * PHUT)), 'trôi theo đồng hồ');
  await S.go('12'); assert.match(S.hopChu(), /New end: Dec 23, 02:03/);
});

test('AC-766: còn 3 giờ, nhập 1: hộp nói sớm hơn, bấm Extend thì hỏi thêm; Cancel → 0 yêu cầu; xác nhận → gửi 1, báo shortened kèm giờ', async () => {
  const S = await mo(anh({ [A]: ph(180) }));
  await S.moExtend(); await S.go('1');
  assert.match(S.hopChu(), /earlier than the current end/);
  await S.nutHop('Extend');
  assert.match(S.hopChu(), new RegExp(`Shorten session on ${A}`));
  assert.ok(S.hopChu().includes(gio(T0 + 180 * PHUT)) && S.hopChu().includes(gio(T0 + 60 * PHUT)), 'nêu cả hai mốc');
  await S.nutHop('Cancel');
  assert.equal(S.post('/ssh/gia-han').length, 0);
  await S.moExtend(); await S.go('1'); await S.nutHop('Extend'); await S.nutHop('Shorten session'); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/gia-han').map(([, b]) => b), [{ host: A, gio: 1 }]);
  assert.match(S.toast(), new RegExp(`shortened\\. It now ends at ${gio(T0 + 60 * PHUT)}`));
});

test('AC-766: nhập 4 khi còn 3 giờ: một hộp, không cảnh báo, báo extended kèm giờ mới', async () => {
  const S = await mo(anh({ [A]: ph(180) }));
  await S.moExtend(); await S.go('4');
  assert.doesNotMatch(S.hopChu(), /earlier/);
  await S.nutHop('Extend'); await S.ngat(10);
  assert.equal(S.hop(), null, 'không hộp thứ hai');
  assert.equal(S.post('/ssh/gia-han').length, 1);
  assert.match(S.toast(), new RegExp(`extended\\. It now ends at ${gio(T0 + 240 * PHUT)}`));
});

test('AC-766: Set Session Timeout của Bảng lệnh cũng hỏi khi rút ngắn; dài hơn thì gửi luôn', async () => {
  const S = await mo(anh({ [A]: ph(180) }));
  await S.lenh('han', 1);
  assert.match(S.hopChu(), /Shorten session/);
  await S.nutHop('Cancel'); assert.equal(S.post('/ssh/gia-han').length, 0);
  await S.lenh('han', 8);
  assert.equal(S.hop(), null);
  assert.deepEqual(S.post('/ssh/gia-han').map(([, b]) => b), [{ host: A, gio: 8 }]);
});

test('AC-766: ô trống hay ngoài 0,25–24: nút Extend mờ, không gửi', async () => {
  const S = await mo(anh({ [A]: ph(180) }));
  await S.moExtend();
  for (const v of ['', '0', '25', 'x']) { await S.go(v); assert.ok(S.nut('Extend').disabled, `«${v}»`); await S.nutHop('Extend'); }
  assert.equal(S.post('/ssh/gia-han').length, 0);
  await S.go('4'); assert.ok(!S.nut('Extend').disabled);
});

test('AC-766: cầu cũ (không het): còn 180 phút, nhập 1 vẫn cảnh báo và hỏi', async () => {
  const S = await mo(anh({ [A]: cu(180) }));
  await S.moExtend(); await S.go('1');
  assert.match(S.hopChu(), /earlier/);
  await S.nutHop('Extend'); assert.match(S.hopChu(), /Shorten session/);
});

test('AC-766: cầu từ chối: báo lỗi, không báo extended', async () => {
  const S = await mo(anh({ [A]: ph(180) }), { hong: 'The terminal is still opening. Try again.' });
  await S.moExtend(); await S.go('4'); await S.nutHop('Extend'); await S.ngat(10);
  assert.match(S.toast(), /still opening/); assert.doesNotMatch(S.toast(), /extended/);
});

test('AC-766: Phiên đóng trong lúc hộp mở: không gửi, nói không gia hạn được', async () => {
  const S = await mo(anh({ [A]: ph(180) }));
  await S.moExtend(); await S.go('4');
  await S.anh(dong('thoat', true));
  await S.nutHop('Extend'); await S.ngat(10);
  assert.equal(S.post('/ssh/gia-han').length, 0);
  assert.match(S.toast(), /not extended/);
});

// ───────────── AC-768 ───────────── cầu chưa đọc được mốc: het null, không có con_phut
const chuaBiet = () => { const k = ph(0, { het: null }); delete k.con_phut; return k; };
const LA = /NaN|undefined|null|Invalid/;

test('AC-768: chưa biết mốc: không cảnh báo, không con số nào về hạn; mốc về dưới 15 phút thì cảnh báo hiện', async () => {
  const S = await mo(anh({ [A]: chuaBiet() }));
  assert.equal(S.$('[data-han]'), null);
  luc += 5 * PHUT; await S.tick();
  assert.equal(S.$('[data-han]'), null);
  await S.anh(anh({ [A]: ph(9) }));
  assert.match(S.han(), /9 min left/);
});

test('AC-768: hộp Extend lúc chưa biết: nói chưa biết, có giờ mới, không nói sớm hơn; gửi được, không báo extended hay shortened', async () => {
  const S = await mo(anh({ [A]: chuaBiet() }));
  await S.moExtend();
  assert.match(S.hopChu(), /does not know yet when this Session ends/);
  assert.doesNotMatch(S.hopChu(), LA); assert.doesNotMatch(S.hopChu(), /Session ends in|earlier/);
  await S.go('1');
  assert.ok(S.hopChu().includes('New end: ' + gio(T0 + 60 * PHUT)), S.hopChu());
  await S.nutHop('Extend'); await S.ngat(10);
  assert.equal(S.hop(), null, 'không hộp hỏi rút ngắn: chưa có gì để so');
  assert.deepEqual(S.post('/ssh/gia-han').map(([, b]) => b), [{ host: A, gio: 1 }]);
  assert.match(S.toast(), new RegExp(`now ends at ${gio(T0 + 60 * PHUT)}`));
  assert.doesNotMatch(S.toast(), LA); assert.doesNotMatch(S.toast(), /extended|shortened/);
});

test('AC-768: mốc về lúc hộp đang mở: câu đổi sang giờ thật, nhập 1 khi còn 3 giờ thì cảnh báo và hỏi như thường', async () => {
  const S = await mo(anh({ [A]: chuaBiet() }));
  await S.moExtend(); await S.go('1');
  await S.anh(anh({ [A]: ph(180) })); await S.tick();
  assert.ok(S.hopChu().includes('Session ends in 3 h 0 m, at ' + gio(T0 + 180 * PHUT)), S.hopChu());
  assert.doesNotMatch(S.hopChu(), /does not know/); assert.match(S.hopChu(), /earlier than the current end/);
  await S.nutHop('Extend');
  assert.match(S.hopChu(), /Shorten session/);
});

test('AC-768: Set Session Timeout lúc chưa biết: gửi luôn, không hỏi, báo giờ mới', async () => {
  const S = await mo(anh({ [A]: chuaBiet() }));
  await S.lenh('han', 1);
  assert.equal(S.hop(), null);
  assert.deepEqual(S.post('/ssh/gia-han').map(([, b]) => b), [{ host: A, gio: 1 }]);
  assert.match(S.toast(), new RegExp(`now ends at ${gio(T0 + 60 * PHUT)}`)); assert.doesNotMatch(S.toast(), LA);
});

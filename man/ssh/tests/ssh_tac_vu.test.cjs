// AC-484 (FR-265, Q-V1, Q1-b): thao tác dài của màn SSH Midnight khai JIG.task (rail của shell) với huyDuoc:false, chan:false, nguon là Host.
// Poll /ssh/trang-thai, SSE, đọc lại cây (/ssh/thu-muc-nhieu), saveWs (/ssh/khong-gian) không khai. Hộp xác nhận không tính.
// Đóng hộp ⌘P / ⌘⇧F khi /ssh/tim còn chờ: rail tắt ngay và trang gửi POST /ssh/huy-tim {host}.
// Cầu giả (sh_nap.cjs) giữ lời gọi bằng Promise do test trả về: «đang chờ» là chưa trả, không cần đồng hồ thật.
const test = require('node:test');
const assert = require('node:assert');
const { napSsh, suKien } = require('./sh_nap.cjs');

const HOME = '/home/u';
const H = 'uat-app-01';
const FS = {
  [HOME]: () => [{ ten: 'app', thu_muc: true, co: 4096, luc: 100 }, { ten: 'notes.md', thu_muc: false, co: 30, luc: 100 }],
  [HOME + '/app']: () => [{ ten: 'a.log', thu_muc: false, co: 10, luc: 100 }],
};
const MAY = [{ ten: H, dia_chi: '10.20.41.11' }, { ten: 'cfm-prod-db', dia_chi: '10.20.61.5' }];
const phien = (h = H) => ({ may: MAY, phien: { [h]: { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] } }, giu: [], giu_so: {}, giu_host: true });
const info = { env: {}, env_host: { [H]: 'UAT', 'cfm-prod-db': 'PROD' }, bastion: {}, include: true };
const CONG = [{ id: 't1', kieu: 'L', mac: 6379, xa: 6379, dich: 'localhost', dut: false, luu: false }];

// Cầu có van: giu(u, b) → true thì lời gọi treo tới khi test gọi tha(); khác thì đáp như cầu thường.
async function mo({ h = H, status, dap } = {}) {
  const cho = [];
  let giu = () => false;
  const tra = (u, b) => {
    if (giu(u, b)) return new Promise((res) => cho.push({ u, b, res }));
    if (dap) { const r = dap(u, b); if (r !== undefined) return r; }
    if (u === '/ssh/xoa-hoi') return { ma: 'm1', so: 0 };
    if (u.startsWith('/ssh/cong/nghe')) return { nghe: [{ xa: 5432, dich: 'localhost', mac: 5433, da: false, ten: 'postgres' }] };
    if (u.startsWith('/ssh/cong?')) return { cong: CONG, luu: [], bao: '' };
    if (u.startsWith('/ssh/cong')) return { ok: true, cong: CONG, luu: [] };
    return undefined;
  };
  const S = await napSsh({ status: status || phien(h), info, host: FS, tra });
  await S.ngat(10);
  S.van = (f) => { giu = f; };
  S.cho = cho;
  // trả mọi lời gọi đang treo khớp u (hay mọi lời gọi), rồi chờ trang xử lý
  S.tha = async (u, r = { ok: true }) => { for (let i = cho.length - 1; i >= 0; i--) if (!u || cho[i].u === u || cho[i].u.startsWith(u)) { cho[i].res(typeof r === 'function' ? r(cho[i]) : r); cho.splice(i, 1); } await S.ngat(10); };
  S.lenh = async (k, v) => { S.W.dispatchEvent({ type: 'message', origin: S.W.location.origin, source: S.W.parent, data: { jig: 'lenh', k, v } }); await S.ngat(10); };
  S.tv = () => S.W.jigTasks();
  return S;
}
// Đúng một tác vụ của SSH: nhãn khớp, nguon là Host, không Cancel, không chặn đổi Project
function motTacVu(S, nhan, h = H) {
  const ds = S.tv();
  assert.equal(ds.length, 1, `đúng một tác vụ, có ${JSON.stringify(ds)}`);
  const t = ds[0];
  assert.match(t.nhan, nhan);
  assert.equal(t.nguon, h);
  assert.strictEqual(t.huyDuoc, false, 'SSH không có Cancel trên rail (Q-V1)');
  assert.strictEqual(t.chan, false, 'Q1-b: không vào jigDangDo');
  assert.ok(t.han > 0);
  return t;
}
const rong = (S, ly) => assert.deepEqual(S.tv(), [], ly || 'sổ tác vụ rỗng');
const moTep = async (S) => {
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  await S.bam('[data-mode="code"]'); await S.ngat(10);
};
const goTep = async (S, v = 'abcd') => { const ta = S.$('.sh-ed-ta'); ta.value = v; ta.oninput(); await S.ngat(); };

test('AC-484: /ssh/luu đang chờ → một tác vụ «Saving notes.md», nguon Host, huyDuoc false; cầu trả xong → sổ rỗng', async () => {
  const S = await mo();
  await moTep(S); await goTep(S);
  rong(S, 'trước khi lưu');
  S.van((u) => u === '/ssh/luu');
  await S.phim('s', { metaKey: true }); await S.ngat(10);
  assert.equal(S.cho.length, 1, '/ssh/luu đang treo');
  const t = motTacVu(S, /^Saving notes\.md$/);
  assert.equal(t.han, 30);
  await S.tha('/ssh/luu', { ok: true, ban: '2 4' });
  rong(S, 'lưu xong thì rời rail');
});

test('AC-484: cầu trả {loi} → tác vụ vẫn rời sổ, trang báo lỗi như cũ (JIG.task không nuốt kết quả)', async () => {
  const S = await mo();
  await moTep(S); await goTep(S);
  S.van((u) => u === '/ssh/luu');
  await S.phim('s', { metaKey: true }); await S.ngat(10);
  motTacVu(S, /Saving notes\.md/);
  await S.tha('/ssh/luu', { loi: 'Disk full.' });
  rong(S);
  assert.match(S.chu('.toasts'), /Disk full\./);
});

test('AC-484: Host PROD: hộp gõ PROD đang mở thì không có tác vụ; gõ xong, /ssh/luu treo thì có', async () => {
  const S = await mo({ h: 'cfm-prod-db' });
  await moTep(S); await goTep(S);
  S.van((u) => u === '/ssh/luu');
  await S.phim('s', { metaKey: true });
  assert.ok(S.hop(), 'hộp gõ env');
  rong(S, 'hộp xác nhận không tính là tác vụ (D-105)');
  await S.goHop('PROD'); await S.nutHop('Save'); await S.ngat(10);
  motTacVu(S, /Saving notes\.md/, 'cfm-prod-db');
  await S.tha('/ssh/luu', { ok: true, ban: '2 4' });
  rong(S);
});

test('AC-484: mở tệp (/ssh/tep) và Show diff khai «Opening notes.md»', async () => {
  const S = await mo();
  S.van((u) => u === '/ssh/tep');
  await S.bam(`.sh-row[data-p="${HOME}/notes.md"]`); await S.ngat(10);
  motTacVu(S, /^Opening notes\.md$/);
  await S.tha('/ssh/tep', { kieu: 'chu', co: 3, chu: 'abc', ban: '1 3', sua: true, ly_do: '', crlf: false });
  rong(S);
  await S.lenh('tep-nut', 'khac');
  motTacVu(S, /^Opening notes\.md$/);
  await S.tha('/ssh/tep', { kieu: 'chu', co: 3, chu: 'abc', ban: '1 3', sua: true, ly_do: '', crlf: false });
  rong(S);
  await S.nutHop('Close');
});

test('AC-484: xoá (/ssh/xoa) khai «Deleting app» sau hộp Delete; hộp không tính', async () => {
  const S = await mo();
  const tree = S.$('[data-tree]');
  await S.bam(`.sh-row[data-p="${HOME}/app"]`); await S.ngat(6);
  tree.onkeydown(suKien('keydown', { key: 'Backspace', metaKey: true, target: tree })); await S.ngat(10);
  assert.equal(S.hop().querySelector('h2').textContent, 'Delete app?');
  rong(S, 'hộp Delete (cả /ssh/xoa-hoi) không lên rail');
  await new Promise((r) => setTimeout(r, 650)); await S.ngat();
  S.van((u) => u === '/ssh/xoa');
  await S.nutHop('Delete'); await S.ngat(10);
  const t = motTacVu(S, /^Deleting app$/);
  assert.equal(t.han, 120);
  await S.tha('/ssh/xoa', { ok: true });
  await new Promise((r) => setTimeout(r, 420)); await S.ngat(10);
  rong(S);
});

test('AC-484: Upload 3 tệp → một tác vụ «Uploading 3 files to uat-app-01», tiến độ tăng theo tệp, xong hết thì rời sổ', async () => {
  const S = await mo();
  const xhr = [], cu = globalThis.XMLHttpRequest;
  globalThis.XMLHttpRequest = class { constructor() { this.upload = {}; this.h = {}; xhr.push(this); } open(m, u) { this.u = u; } setRequestHeader(k, v) { this.h[k] = v; } send(f) { this.f = f; } abort() { this.onabort && this.onabort(); } };
  try {
    const files = ['a.txt', 'b.txt', 'c.txt'].map((name) => ({ name, size: 3 }));
    S.$('[data-file-in]').onchange({ target: { files, value: '' } }); await S.ngat(10);
    const t = motTacVu(S, /^Uploading 3 files to uat-app-01$/);
    assert.equal(t.han, 3600);
    assert.deepEqual([t.n, t.tong], [0, 3]);
    for (let i = 0; i < 3; i++) {
      assert.equal(xhr.length, i + 1, 'một XHR mỗi lần');
      assert.equal(xhr[i].u, '/ssh/len');
      assert.equal(xhr[i].h['Content-Type'], 'application/json', 'AC-623: thiếu Content-Type application/json thì cầu trả 403');
      xhr[i].responseText = '{"ok":true}'; xhr[i].onload(); await S.ngat(12);
      if (i < 2) { const k = motTacVu(S, /Uploading 3 files/); assert.deepEqual([k.n, k.tong], [i + 1, 3], 'tiến độ sau tệp ' + (i + 1)); }
    }
    rong(S, 'tải xong cả lô');
  } finally { globalThis.XMLHttpRequest = cu; }
});

test('AC-484: ⌘P: /ssh/tim treo → «Listing files in ~»; đóng hộp (Escape) → sổ rỗng ngay, POST /ssh/huy-tim {host}', async () => {
  const S = await mo();
  S.van((u) => u === '/ssh/tim');
  await S.phim('p', { metaKey: true }); await S.ngat(10);
  assert.equal(S.hop().querySelector('h2').textContent, 'Go to File');
  const t = motTacVu(S, /^Listing files in ~$/);
  assert.equal(t.han, 40);
  assert.equal(S.post('/ssh/huy-tim').length, 0);
  await S.phim('Escape'); await S.ngat(10);
  assert.equal(S.hop(), null, 'hộp đóng');
  rong(S, 'rail tắt khi hộp đóng, không chờ cầu');
  assert.deepEqual(S.post('/ssh/huy-tim').map(([, b]) => b), [{ host: H }]);
  await S.tha('/ssh/tim', { huy: true }); // cầu trả muộn: không lỗi, không vẽ
  rong(S);
});

test('AC-484: ⌘P tìm xong rồi chọn kết quả → không gọi /ssh/huy-tim; Find Folder khai «Listing folders in ~»', async () => {
  const S = await mo();
  S.van((u) => u === '/ssh/tim');
  await S.lenh('tim-thu-muc-ten');
  motTacVu(S, /^Listing folders in ~$/);
  await S.tha('/ssh/tim', { ds: ['.', './app'] });
  rong(S);
  await S.bam(S.hop().querySelectorAll('[data-j]')[0]); await S.ngat(10);
  assert.equal(S.hop(), null);
  assert.equal(S.post('/ssh/huy-tim').length, 0, 'tìm đã xong: đóng hộp không huỷ gì');
});

test('AC-484: ⌘⇧F: «Searching “ERROR” in ~»; Enter lần hai huỷ lần một ({huy:true} không vẽ «No match.»); đóng khi còn chờ → /ssh/huy-tim', async () => {
  const S = await mo();
  S.van((u) => u === '/ssh/tim');
  await S.phim('f', { metaKey: true, shiftKey: true }); await S.ngat(10);
  const h = S.hop(), q = h.querySelector('[data-q]'), l = h.querySelector('[data-l]');
  q.value = 'ERROR'; q.onkeydown(suKien('keydown', { key: 'Enter', target: q })); await S.ngat(10);
  motTacVu(S, /^Searching “ERROR” in ~$/);
  q.value = 'WARN'; q.onkeydown(suKien('keydown', { key: 'Enter', target: q })); await S.ngat(10);
  assert.equal(S.cho.length, 2);
  // cầu huỷ lượt một khi lượt hai tới
  const c1 = S.cho.shift(); c1.res({ huy: true }); await S.ngat(10);
  assert.doesNotMatch(l.textContent, /No match/, '{huy:true} không phải «No match.»');
  motTacVu(S, /^Searching “WARN” in ~$/);
  await S.phim('Escape'); await S.ngat(10);
  rong(S);
  assert.deepEqual(S.post('/ssh/huy-tim').map(([, b]) => b), [{ host: H }]);
  await S.tha('/ssh/tim', { huy: true });
});

test('AC-484: Reopen workspace, Ask Claude, End on Host, Copy from terminal, Ports khai tác vụ; hộp xác nhận không tính', async () => {
  // Reopen workspace (màn rỗng)
  const WS = { host: [{ host: H, so_tab: 1, so_tep: 0, so_cong: 0, con: true, luc: 2 }] };
  const S0 = await mo({ status: { may: MAY, phien: {}, giu: [], giu_so: {}, giu_host: true }, dap: (u) => (u === '/ssh/khong-gian' ? WS : undefined) });
  S0.van((u) => u === '/ssh/khoi-phuc');
  await S0.bam('[data-reopen]');
  rong(S0, 'hộp Reopen không tính');
  await S0.nutHop('Reopen'); await S0.ngat(10);
  motTacVu(S0, /^Reopening workspace$/);
  await S0.tha('/ssh/khoi-phuc', { ok: true, mo: {}, loi_host: {} });
  rong(S0);

  const S = await mo();
  // Ask Claude
  S.van((u) => u === '/ssh/hoi-claude');
  const p = S.W.hoiClaude('why is it slow'); await S.ngat(10);
  rong(S, 'hộp Ask Claude không tính');
  await S.nutHop('Open Claude tab'); await S.ngat(10);
  motTacVu(S, /^Asking Claude on uat-app-01$/);
  await S.tha('/ssh/hoi-claude', { ok: true });
  assert.equal(await p, 'ok');
  rong(S);
  // Copy from terminal
  S.van((u) => u === '/ssh/chep-term');
  await S.lenh('chep-term');
  motTacVu(S, /^Copying terminal text$/);
  await S.tha('/ssh/chep-term', { ok: true });
  rong(S);
  // Ports: Look again, Forward, Stop
  S.van((u) => u.startsWith('/ssh/cong/nghe'));
  await S.lenh('cong');
  motTacVu(S, /^Looking for ports on uat-app-01$/);
  await S.tha('/ssh/cong/nghe', { nghe: [{ xa: 5432, dich: 'localhost', mac: 5433, da: false, ten: 'postgres' }] });
  rong(S);
  S.van((u) => u === '/ssh/cong');
  await S.bam(S.hop().querySelector('[data-fw]'));
  motTacVu(S, /^Opening port 5433$/);
  await S.tha('/ssh/cong', { ok: true, cong: CONG, luu: [] });
  rong(S);
  S.van((u) => u === '/ssh/cong/dong');
  await S.bam(S.hop().querySelector('[data-id="t1"] [data-close]'));
  motTacVu(S, /^Closing port 6379$/);
  await S.tha('/ssh/cong/dong', { ok: true, cong: [], luu: [] });
  rong(S);
  await S.nutHop('Close'); await S.ngat(10);
  // End on Host
  S.van((u) => u === '/ssh/tat');
  await S.lenh('het');
  rong(S, 'hộp End on Host không tính');
  await S.nutHop('End on Host'); await S.ngat(10);
  motTacVu(S, /^Ending session on uat-app-01$/);
  await S.tha('/ssh/tat', { ok: true });
  rong(S);
});

test('AC-484: 3 lượt đọc lại cây, ảnh SSE, saveWs đang treo → sổ tác vụ rỗng suốt', async () => {
  const S = await mo();
  S.van((u) => u === '/ssh/thu-muc-nhieu' || u === '/ssh/trang-thai' || u === '/ssh/khong-gian' || u.startsWith('/ssh/cong?'));
  // đọc lại cây mỗi 10 nhịp 1 s (tick của sh.js): 3 lượt đọc lại = 30 nhịp
  for (let i = 0; i < 3; i++) { for (let k = 0; k < 10; k++) { await S.tick(1); rong(S, `lượt đọc lại ${i + 1}, nhịp ${k + 1}`); } await S.tha('/ssh/thu-muc-nhieu', (c) => ({ nha: HOME, ds: c.b.ds.map((d) => ({ duong: d, that: d === '~' ? HOME : d, ds: (FS[d === '~' ? HOME : d] || (() => []))(), cat: false })) })); }
  assert.ok(S.post('/ssh/thu-muc-nhieu').length >= 3, 'đọc lại cây chạy thật');
  await S.trangThai(phien()); rong(S, 'ảnh SSE');
  // saveWs: mở tệp rồi chờ hẹn 1,5 s
  S.van((u) => u === '/ssh/thu-muc-nhieu' || u === '/ssh/khong-gian');
  await moTep(S);
  await new Promise((r) => setTimeout(r, 1600)); await S.ngat(10);
  assert.ok(S.cho.some((c) => c.u === '/ssh/khong-gian'), 'saveWs đang treo thật');
  rong(S, 'saveWs không khai');
  await S.tha();
});

// AC-170 (FR-83), AC-185 (FR-89): hàng Tools on this Mac ở Setup và câu báo thiếu công cụ ở màn SSH. Mã thật của man/setup/trang/setup.html và man/ssh/trang/js
// chạy trên DOM giả (tests/dom_gia.cjs), cầu giả: không cần trình duyệt, không cần Mac.
const test = require('./go_122.cjs')(require('node:test'), [
  "AC-170 Setup: công cụ thấy rồi hiện đường, công cụ thiếu hiện Not found, cách cài, ô đường dẫn và nút Check",
  "AC-170 Setup: đường sai báo ngay trong hàng và không đổi gì; đường đúng thì hàng thành found và báo đã đặt",
  "AC-170 Setup: vẽ lại khi hỏi trạng thái định kỳ không xoá chữ đang gõ",
  "AC-170 Setup: biến CAU_* trỏ tệp chết thì nói rõ, không có ô nhập vô tác dụng; đủ công cụ thì không dò sâu khi mở",
  "AC-185 Setup ở đường pty: ttyd thiếu ghi not needed, không tính vào số thiếu, không kéo dò sâu khi mở",
], "trang Setup 1.22; Tools on this Mac nay ở man/setup/tests/setup_midnight.test.cjs (AC-306)");
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { taoDom, suKien } = require('./dom_gia.cjs');
const { napTrang, ngat } = require('./nap_ssh.cjs');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'man/setup/trang/setup.html'), 'utf8');
const THAN = HTML.slice(HTML.indexOf('<body>') + 6, HTML.indexOf('<script>'));
const MA = HTML.slice(HTML.indexOf('<script>') + 8, HTML.lastIndexOf('</script>')).replace('__CHUNG__', '').replace('__URL__', '{}');

const HANG = (ten, co, them = {}) => ({ ten, duong: co ? '/opt/homebrew/bin/' + ten : '', nguon: co ? 'thu-muc' : '', co, cai: 'brew install ' + ten, dung: 'SSH terminals', bien: 'CAU_' + ten.toUpperCase(), ...them });

// Màn Setup với cầu giả. cc: danh sách hàng công cụ cầu đang trả; dung: đường mà Check nhận cho từng công cụ.
async function setup({ cc, dung = {} } = {}) {
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = THAN;
  const goi = [];
  let ds = cc;
  const trang = () => ({ skill: true, ma: true, gitlab: false, jenkins: false, argo: { con_phut: 0, dang: false, bao: '', co: false }, aws_cli: true, boto3: true, brew: true,
    aws: { dang: false }, cai: { dang: false }, aws_profile: ['p'], du_an: { ma: 'a', ten: 'A' }, du_an_ds: [{ ma: 'a', ten: 'A', so_repo: 1, co_san: true }],
    xuat: { co_noi: false, bat: false, du_an: [] }, cong_cu: JSON.parse(JSON.stringify(ds)) });
  const fetch = async (u, o = {}) => {
    const b = o.body ? JSON.parse(o.body) : undefined;
    if (o.method === 'POST') goi.push([u, b]);
    let r = {};
    if (u === '/cai-dat/trang-thai') r = trang();
    else if (u === '/cai-dat/cong-cu/do') r = { ds };
    else if (u === '/cai-dat/cong-cu') {
      if (dung[b.ten] === b.duong) { ds = ds.map((c) => (c.ten === b.ten ? { ...c, co: true, duong: b.duong, nguon: 'nguoi-dung' } : c)); r = { ok: true, ...ds.find((c) => c.ten === b.ten) }; }
      else r = { loi: b.duong + ' does not look like ' + b.ten + '.' };
    }
    return { json: async () => r };
  };
  const $ = (s) => doc.querySelector(s);
  const el = (t, x, c) => { const n = doc.createElement(t); if (x != null) n.textContent = x; if (c) n.className = c; return n; };
  const lay = async (d) => (await fetch(d)).json();
  const f = new Function('$', 'el', 'lay', 'document', 'parent', 'window', 'confirm', 'coGo', 'hoiBoDo', 'fetch', 'setTimeout', 'clearTimeout', MA + ';return {ve}');
  const api = f($, el, lay, doc, { document: doc }, {}, () => true, () => false, () => true, fetch, () => 0, () => {});
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  const hang = (ten) => doc.querySelector('#cc-ds').children.find((h) => h.dataset.ten === ten);
  const go = async (ten, chu) => { const h = hang(ten); h.querySelector('input').value = chu; h.querySelector('form').dispatchEvent(suKien('submit')); for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  return { ...api, doc, $, goi, hang, go, dat: (x) => { ds = x; } };
}

test('AC-170 Setup: công cụ thấy rồi hiện đường, công cụ thiếu hiện Not found, cách cài, ô đường dẫn và nút Check', async () => {
  const s = await setup({ cc: [HANG('tmux', false), HANG('ssh', true, { duong: '/usr/bin/ssh' })] });
  assert.equal(s.$('#b-cong-cu').textContent, '1 not found');
  const tm = s.hang('tmux');
  assert.match(tm.textContent, /Not found/);
  assert.match(tm.textContent, /Install: brew install tmux/);
  assert.equal(tm.querySelector('form').hidden, false, 'thiếu thì ô nhập mở sẵn');
  assert.equal(tm.querySelector('button').textContent, 'Check');
  assert.equal(tm.querySelector('input').getAttribute('aria-label'), 'Path to tmux');
  const sh = s.hang('ssh');
  assert.match(sh.textContent, /\/usr\/bin\/ssh · found/);
  assert.equal(sh.querySelector('form').hidden, true, 'đã thấy thì ô nhập ẩn');
  const doi = sh.querySelectorAll('button').find((b) => b.textContent === 'Change');
  doi.click();
  assert.equal(sh.querySelector('form').hidden, false, 'Change mở ô nhập');
  assert.deepEqual(s.goi.filter(([u]) => u === '/cai-dat/cong-cu/do').length, 1, 'mở Setup khi còn thiếu thì dò sâu một lần');
});

test('AC-170 Setup: đường sai báo ngay trong hàng và không đổi gì; đường đúng thì hàng thành found và báo đã đặt', async () => {
  const s = await setup({ cc: [HANG('tmux', false), HANG('ttyd', false)], dung: { tmux: '/usr/local/bin/tmux' } });
  await s.go('tmux', '/usr/local/bin/sai');
  let tm = s.hang('tmux');
  assert.match(tm.querySelector('p').textContent, /does not look like tmux/);
  assert.match(tm.querySelector('p').className, /j-bao--nang/);
  assert.equal(tm.querySelector('input').value, '/usr/local/bin/sai', 'chữ đã gõ còn nguyên để sửa');
  assert.match(tm.textContent, /Not found/);
  await s.go('tmux', '/usr/local/bin/tmux');
  assert.deepEqual(s.goi.filter(([u]) => u === '/cai-dat/cong-cu').map(([, b]) => b), [{ ten: 'tmux', duong: '/usr/local/bin/sai' }, { ten: 'tmux', duong: '/usr/local/bin/tmux' }]);
  tm = s.hang('tmux');
  assert.match(tm.textContent, /\/usr\/local\/bin\/tmux · set by you/);
  assert.equal(s.$('#m-cong-cu').textContent, 'tmux is set: /usr/local/bin/tmux.');
  assert.equal(s.$('#b-cong-cu').textContent, '1 not found');
});

test('AC-170 Setup: vẽ lại khi hỏi trạng thái định kỳ không xoá chữ đang gõ', async () => {
  const s = await setup({ cc: [HANG('tmux', false), HANG('ttyd', false)] });
  s.hang('ttyd').querySelector('input').value = '/opt/local/bin/ttyd';
  await s.ve();
  assert.equal(s.hang('ttyd').querySelector('input').value, '/opt/local/bin/ttyd');
  s.dat([HANG('tmux', true), HANG('ttyd', false)]);
  await s.ve();
  assert.match(s.hang('tmux').textContent, /found/);
  assert.equal(s.hang('ttyd').querySelector('input').value, '/opt/local/bin/ttyd', 'dữ liệu đổi, vẽ lại vẫn giữ chữ');
});

test('AC-170 Setup: biến CAU_* trỏ tệp chết thì nói rõ, không có ô nhập vô tác dụng; đủ công cụ thì không dò sâu khi mở', async () => {
  const s = await setup({ cc: [HANG('tmux', false, { nguon: 'env' }), HANG('ttyd', true, { nguon: 'env', duong: '/x/ttyd' })] });
  assert.match(s.hang('tmux').textContent, /CAU_TMUX points to a file Jig cannot run/);
  assert.equal(s.hang('tmux').querySelector('form'), null);
  assert.match(s.hang('ttyd').textContent, /\/x\/ttyd · set by CAU_TTYD/);
  const du = await setup({ cc: [HANG('tmux', true), HANG('ttyd', true)] });
  assert.equal(du.$('#b-cong-cu').textContent, 'all found');
  assert.equal(du.goi.filter(([u]) => u === '/cai-dat/cong-cu/do').length, 0);
  du.$('#n-cc-do').click();
  for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
  assert.equal(du.goi.filter(([u]) => u === '/cai-dat/cong-cu/do').length, 1, 'Look again dò lại');
});

test('AC-170 màn SSH: thiếu tmux hay ttyd thì câu báo của cầu kèm link Open Setup, bấm là sang Setup', async () => {
  const tt = { may: [{ ten: 'a', dia_chi: '10.0.0.1' }], phien: {}, giu: [], toi_da: 6, han_phut: 240, giu_host: true };
  const loi = 'Jig cannot find tmux and ttyd on this Mac. Install with: brew install tmux; brew install ttyd.';
  const s = napTrang({ dap: (u) => (u.startsWith('/ssh/trang-thai') ? tt : u === '/ssh/mo' ? { loi, cai_dat: ['tmux', 'ttyd'] } : {}), setTimeout: () => 0, clearTimeout() {} });
  await ngat(20);
  s.ctx.moHost('a');
  await ngat(20);
  const b = s.doc.querySelector('#bao');
  assert.equal(b.hidden, false);
  assert.match(b.textContent, /^Jig cannot find tmux and ttyd on this Mac\./);
  const a = b.querySelector('a');
  assert.equal(a.textContent, 'Open Setup');
  a.dispatchEvent(suKien('click'));
  assert.equal(s.ctx.location.hash, 'cai-dat');
  const r = napTrang({ dap: (u) => (u.startsWith('/ssh/trang-thai') ? tt : u === '/ssh/mo' ? { loi: 'Could not start the terminal: all ports are busy.' } : {}), setTimeout: () => 0, clearTimeout() {} });
  await ngat(20);
  r.ctx.moHost('a');
  await ngat(20);
  assert.equal(r.doc.querySelector('#bao a'), null, 'lỗi khác không có link Setup');
});

test('AC-185 Setup ở đường pty: ttyd thiếu ghi not needed, không tính vào số thiếu, không kéo dò sâu khi mở', async () => {
  const KC = { khong_can: true, dung: "Only with CAU_TERM=ttyd. Terminals use Jig's built-in PTY" };
  const s = await setup({ cc: [HANG('tmux', true), HANG('ttyd', false, KC)] });
  assert.equal(s.$('#b-cong-cu').textContent, 'all found', 'chỉ thiếu ttyd không cần thì vẫn đủ');
  const td = s.hang('ttyd');
  assert.match(td.textContent, /not needed/);
  assert.doesNotMatch(td.textContent, /Not found/);
  assert.match(td.textContent, /Only with CAU_TERM=ttyd/);
  assert.equal(td.querySelector('.kq').className, 'kq j-hieu', 'không tô đỏ');
  assert.equal(s.goi.filter(([u]) => u === '/cai-dat/cong-cu/do').length, 0, 'không dò sâu chỉ vì ttyd không cần');
  const t2 = await setup({ cc: [HANG('tmux', false), HANG('ttyd', false, KC)] });
  assert.equal(t2.$('#b-cong-cu').textContent, '1 not found', 'tmux thiếu vẫn là thiếu');
  const ty = await setup({ cc: [HANG('tmux', true), HANG('ttyd', false)] });
  assert.equal(ty.$('#b-cong-cu').textContent, '1 not found', 'cờ ttyd: thiếu ttyd là thiếu thật');
  assert.match(ty.hang('ttyd').textContent, /Not found/);
});

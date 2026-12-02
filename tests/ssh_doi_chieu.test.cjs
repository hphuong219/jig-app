// Màn SSH theo prototype persona 20/11 (đối chiếu 23/11): Mac thiếu tmux, Open a Host, đang nối, ⇥ Explorer, ⌘⌥←/→, + Terminal,
// Disconnect có Claude Code, tệp chỉ đọc. Mã thật của man/ssh/trang/js/ và man/ssh/trang/ssh.html trên DOM giả (tests/dom_gia.cjs), cầu giả.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { napTrang, ngat } = require('./nap_ssh.cjs');
const { taoDom, suKien } = require('./dom_gia.cjs');

const P = (ds = [{ id: '@1', ten: '', dang: true }]) => ({ tabs: ds, con_phut: 200, han_phut: 240, cong: 0, url: 'u', giu_tren_host: true });
const TT = (phien = {}, them = {}) => ({ may: [{ ten: 'a', dia_chi: 'u@10.0.0.1' }, { ten: 'b' }], phien, giu: [], toi_da: 6, han_phut: 240, giu_host: true, ...them });
const THIEU = { loi: 'Jig cannot find tmux on this Mac. Install it with brew install tmux, or set its path in Setup.', cai_dat: ['tmux'] };
function trang({ tt = TT(), dap = {}, gia = {} } = {}) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'ssh.html'), 'utf8');
  const doc = taoDom();
  doc.body.innerHTML = html.slice(html.indexOf('<section class="vung">'), html.indexOf('<script'));
  const s = napTrang({
    dap: (u, b) => (u.startsWith('/ssh/trang-thai') ? (typeof tt === 'function' ? tt() : tt) : typeof dap === 'function' ? dap(u, b) : dap[u.split('?')[0]] ?? {}),
    setTimeout: () => 0, clearTimeout() {}, document: doc, ...gia,
  });
  s.$ = (q) => s.doc.querySelector(q);
  return s;
}

test('FR-109 (P:658-664) Mac thiếu tmux: màn One thing before <Host> thay dải lỗi; Check again còn thiếu thì tmux was not found…, có rồi thì mở Host', async () => {
  let mo = THIEU, tt = TT();
  const s = trang({ tt: () => tt, dap: (u) => (u === '/ssh/mo' ? mo : {}) }); await ngat(20);
  s.ctx.moHost('a'); await ngat(20);
  assert.equal(s.$('#can-tmux').hidden, false);
  assert.equal(s.$('#ct-tua').textContent, 'One thing before a');
  assert.equal(s.$('#rong').hidden, true, 'màn Open a Host nhường chỗ');
  assert.equal(s.$('#bao').hidden, true, 'không còn dải lỗi');
  assert.equal(s.$('#ct-loi').hidden, true, 'lần đầu chưa có lỗi');
  assert.match(s.$('#can-tmux').textContent, /tmux on this Mac.*brew install tmux.*Asked only once\./s);
  assert.ok(!/Continue without tmux/.test(s.$('#can-tmux').textContent), 'Q-S3 chưa chốt: không có Continue without tmux');
  s.$('#ct-lai').click();
  assert.equal(s.$('#ct-lai').textContent, 'Checking…');
  await ngat(20);
  assert.equal(s.$('#ct-loi').hidden, false);
  assert.equal(s.$('#ct-loi').textContent, 'tmux was not found in /opt/homebrew/bin, /usr/local/bin or your PATH. If brew is still installing, wait for it to finish and check again.');
  assert.equal(s.$('#ct-lai').textContent, 'I installed it, check again');
  mo = {}; tt = { ...TT({ a: P() }), phien_ban: 1 };
  s.$('#ct-lai').click(); await ngat(20);
  assert.equal(s.$('#can-tmux').hidden, true, 'có tmux rồi: Host mở');
  assert.equal(s.x('chon'), 'a');
  assert.equal(s.x('CAN_TMUX'), null);
});

test('FR-109 Back về màn Open a Host; Copy và Ask DevOps chép đúng chữ; thiếu cả ttyd thì giữ dải lỗi cũ', async () => {
  const chep = [];
  const s = trang({ dap: { '/ssh/mo': THIEU }, gia: { navigator: { clipboard: { writeText: async (t) => { chep.push(t); } } } } }); await ngat(20);
  s.ctx.moHost('a'); await ngat(20);
  s.$('#ct-chep').click(); await ngat(5);
  s.$('#ct-nho').click(); await ngat(5);
  assert.deepStrictEqual(chep, ['brew install tmux', 'Can you install tmux on my Mac for Jig? brew install tmux']);
  s.$('#ct-lui').click();
  assert.equal(s.$('#can-tmux').hidden, true);
  assert.equal(s.$('#rong').hidden, false);
  const r = trang({ dap: { '/ssh/mo': { loi: 'Jig cannot find tmux and ttyd on this Mac.', cai_dat: ['tmux', 'ttyd'] } } }); await ngat(20);
  r.ctx.moHost('a'); await ngat(20);
  assert.equal(r.$('#can-tmux').hidden, true);
  assert.equal(r.$('#bao').hidden, false);
});

test('P:654-657 Open a Host: câu giải thích, Resume cho Host còn terminal chạy, Open ~/.ssh/config gọi cầu', async () => {
  const s = trang({ tt: TT({}, { giu: ['b'], giu_so: { b: 2 } }), dap: { '/ssh/mo-config': { ok: true, duong: '~/.ssh/config' } } }); await ngat(20);
  assert.equal(s.$('#r-goi').textContent, 'Jig reads Hosts from ~/.ssh/config on this Mac and connects with your own SSH keys. Nothing is installed on the Host.');
  const nut = (h) => s.$('#r-tat').querySelectorAll('.r-dong').find((d) => d.dataset.h === h).querySelector('button');
  assert.equal(nut('a').textContent, 'Open');
  assert.equal(nut('b').textContent, 'Resume');
  assert.equal(nut('b').getAttribute('aria-label'), 'Resume b');
  assert.match(s.$('#r-thieu').textContent, /^Host missing\? Add it to ~\/\.ssh\/config, then it shows here\./);
  s.$('#r-config').click(); await ngat(10);
  assert.equal(s.goi.filter(([u]) => u === '/ssh/mo-config').length, 1);
  assert.match(s.$('#bao').textContent, /^Opened ~\/\.ssh\/config in your text editor\./);
});

test('P:666 đang nối Host đầu tiên: Connecting to <h>… và Using your SSH key from ~/.ssh/config.', async () => {
  let xong;
  const s = trang({ dap: (u) => (u === '/ssh/mo' ? new Promise((r) => { xong = r; }) : {}) }); await ngat(20);
  s.ctx.moHost('a'); await ngat(5);
  assert.equal(s.$('#khoi-phuc').hidden, false);
  assert.equal(s.$('#kp-tua').textContent, 'Connecting to a…');
  assert.equal(s.$('#kp-chu').textContent, 'Using your SSH key from ~/.ssh/config.');
  assert.equal(s.$('#rong').hidden, true);
  xong({ loi: 'Could not connect.' }); await ngat(20);
  assert.equal(s.$('#khoi-phuc').hidden, true, 'nối hỏng: về màn Open a Host');
  assert.equal(s.$('#rong').hidden, false);
});

test('FR-118 (sửa 25/11): hàng tab terminal không còn nút Explorer, kể cả khi Explorer ẩn; Ports ở cụm góc phải cùng Claude và Session; + Terminal có chữ', async () => {
  const gui = [];
  const s = trang({ tt: TT({ a: P() }), gia: { parent: { postMessage: (m) => gui.push(m) }, location: { origin: 'http://127.0.0.1:8301', href: '', hash: '', ancestorOrigins: ['http://127.0.0.1:8301'] } } }); await ngat(20);
  const m = s.$('#ttabs .nut-moi');
  assert.equal(m.textContent, '+ Terminal');
  assert.equal(m.getAttribute('aria-label'), 'New terminal');
  for (const an of [true, false]) {
    s.x(`LENH_KHUNG.ben({ an: ${an}, focus: true })`);
    assert.equal(s.$('#ttabs').querySelectorAll('.ben-hien').length, 0);
    assert.equal(s.doc.querySelectorAll('#ttabs .ttab-cong').length, 0, 'Ports không còn trong hàng tab');
    const c = s.doc.querySelectorAll('#cum .cum-cong .ttab-cong');
    assert.equal(c.length, 1);
    assert.equal(c[0].querySelector('.tab-ten').textContent.trim().startsWith('Ports'), true);
  }
  const con = s.$('#cum').children.filter((n) => n.className && (n.className.includes('cum-cong') || n.id === 't-claude' || n.className.includes('phien-mo')));
  assert.deepStrictEqual(con.map((n) => n.id || n.className), ['cum-cong', 't-claude', 'phien-mo'], 'thứ tự Ports, Claude, Session');
});

test('P:1057 lệnh host của Bảng lệnh (⌘⌥→, ⌘⌥←) sang Host đang mở kế bên, vòng lại', async () => {
  const s = trang({ tt: TT({ a: P(), b: P() }) }); await ngat(20);
  assert.equal(s.x('chon'), 'a');
  s.x('LENH_KHUNG.host(1)'); await ngat(10);
  assert.equal(s.x('chon'), 'b');
  s.x('LENH_KHUNG.host(1)'); await ngat(10);
  assert.equal(s.x('chon'), 'a');
  s.x('LENH_KHUNG.host(-1)'); await ngat(10);
  assert.equal(s.x('chon'), 'b');
});

test('P:775 Disconnect: có tab Claude thì câu ghi (Claude Code too)', async () => {
  const s = trang({ tt: TT({ a: P([{ id: '@1', ten: '', dang: true }, { id: '@2', ten: 'claude · app', dang: false }]) }) }); await ngat(20);
  s.ctx.ngatHost('a');
  assert.match(s.$('#hop-noi').textContent, /^2 terminals will keep running on a \(Claude Code too\)\./);
  const r = trang({ tt: TT({ a: P() }) }); await ngat(20);
  r.ctx.ngatHost('a');
  assert.ok(!/Claude Code too/.test(r.$('#hop-noi').textContent));
});

test('P:1050 gõ phím chữ vào tệp chỉ đọc thì báo Read only. Press Edit…; phím có ⌘ hay tệp sửa được thì không', () => {
  const s = trang();
  const b = { khoa: true, ed: { chiDoc: true } }, chu = () => s.$('#bao').textContent;
  const phim = (k, them = {}) => { s.x("bao('')"); b.chiDocLuc = 0; s.h.phimChiDoc(b, { key: k, ...them }); return chu(); };
  assert.equal(phim('a'), 'Read only. Press Edit to change this file.');
  assert.equal(phim('c', { metaKey: true }), '', '⌘C không báo');
  assert.equal(phim('ArrowDown'), '', 'mũi tên không báo');
  b.ed.chiDoc = false;
  assert.equal(phim('x'), '', 'tệp sửa được không báo');
  b.ed.chiDoc = true; b.khoa = false; b.lyDo = 'no write permission';
  assert.equal(phim('x'), 'Read only: no write permission');
  s.x("bao('')"); b.chiDocLuc = 0; s.h.phimChiDoc(b, { key: 'y' }); s.x("bao('')"); s.h.phimChiDoc(b, { key: 'z' });
  assert.equal(chu(), '', 'gõ liền trong 2 s: chỉ báo lần đầu');
});

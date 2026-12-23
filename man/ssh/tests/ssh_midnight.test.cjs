// AC-298 (FR-205), AC-299 (FR-206): màn SSH Midnight (man/ssh/trang/sh.js) trong DOM giả với cầu giả (man/ssh/tests/sh_nap.cjs).
// Tràn màn hình; Explorer 300 px, kéo 200–520, bấm đúp về 300, ⌘B ẩn hiện; hàng host và menu host; một hàng tab chung cho terminal và tệp;
// Detach giữ tmux; đóng tab; Add host; việc Session ở menu chuột phải của tab terminal (M-S11); menu chuột phải của cây đúng thứ tự (B4);
// chỉ bắt ⌘, Ctrl+B tới được tmux (M-S3); .env không mở, không tải (Q-M13); host PROD gõ PROD, không câu «logged» (M-S12).
// Phần cầu của Add host (~/.ssh/jig_hosts, Include, host trùng) ở tests/ssh_doc_lai.py. Bố cục thật (1180 với Explorer 520) đo trên Mac (§8).
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { napSsh, suKien } = require('./sh_nap.cjs');

const HOME = '/home/u';
const fs1 = () => ({
  [HOME]: () => [{ ten: 'app', thu_muc: true, co: 4096, luc: 100 }, { ten: '.env', thu_muc: false, co: 20, luc: 100 }, { ten: 'notes.md', thu_muc: false, co: 30, luc: 100 }],
  [HOME + '/app']: () => [{ ten: 'logs', thu_muc: true, co: 4096, luc: 100 }, { ten: 'app.yaml', thu_muc: false, co: 12, luc: 100 }],
});
const MAY = [{ ten: 'uat-app-01', dia_chi: 'deploy@10.20.41.11' }, { ten: 'prod-db-01', dia_chi: '10.20.61.5' }, { ten: 'sit-worker', dia_chi: '' }];
const st = (phien = {}) => ({ may: MAY, phien, giu: [], giu_so: {}, giu_host: true });
const open1 = (tabs = [{ id: '@1', dang: true, ten: '' }]) => st({ 'uat-app-01': { tabs, ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] } });

async function moHost() {
  const S = await napSsh({ status: st(), host: fs1() });
  await S.bam('[data-hp]');
  await S.bam('[data-h="uat-app-01"]');
  await S.trangThai(open1());
  return S;
}

test('FR-205 (AC-298): tràn màn hình, lưới hai cột, Explorer 300 px; kéo trong 200–520, bấm đúp về 300; ⌘B ẩn hiện và nhớ', async () => {
  const S = await napSsh({ status: st() });
  assert.ok(S.$('#view').classList.contains('full'), '#view.full');
  assert.ok(S.doc.body.classList.contains('full-view'), 'body.full-view: không topbar, không page-head');
  assert.equal(S.$('.page-head'), null);
  const g = S.$('.sh-grid');
  assert.equal(g.getAttribute('style'), '--sh-w:300px');
  assert.ok(S.$('.sh-grid > .sh-side > .sh-hp') && S.$('.sh-grid > .sh-side > .sh-ex') && S.$('.sh-grid > .sh-main > .sh-tabs') && S.$('.sh-grid > .sh-main > .sh-body'));
  const drag = S.$('[data-drag]');
  assert.equal(drag.getAttribute('title'), 'Drag to resize · double-click to reset');
  S.$('.sh-side').offsetWidth = 300;
  drag.onpointerdown(suKien('pointerdown', { clientX: 500, pointerId: 1 }));
  drag.onpointermove({ clientX: 2000 }); assert.equal(g.style['--sh-w'], '520px', 'max 520');
  drag.onpointermove({ clientX: -900 }); assert.equal(g.style['--sh-w'], '200px', 'min 200');
  S.$('.sh-side').offsetWidth = 200; drag.onpointerup(); assert.equal(S.kho['jig-m-sh-w'], '200');
  drag.ondblclick(); assert.equal(g.style['--sh-w'], '300px'); assert.equal(S.kho['jig-m-sh-w'], '300');
  await S.phim('b', { metaKey: true });
  assert.ok(g.classList.contains('hide')); assert.equal(S.kho['jig-m-sh-hide'], 'true');
  assert.equal(S.$('[data-side]').getAttribute('data-tip'), 'Show Explorer ⌘B');
  await S.bam('[data-side]');
  assert.ok(!g.classList.contains('hide')); assert.equal(S.$('[data-side]').getAttribute('data-tip'), 'Hide Explorer ⌘B');
  // nhớ qua lần mở sau
  S.kho['jig-m-sh-w'] = '480'; S.kho['jig-m-sh-hide'] = 'true';
});

test('FR-206 (AC-299, M-S3): chỉ ⌘; Ctrl+B, Ctrl+P, Ctrl+S không bị màn bắt (Ctrl+B là prefix tmux)', async () => {
  const S = await napSsh({ status: st() });
  const g = S.$('.sh-grid');
  await S.phim('b', { ctrlKey: true }); assert.ok(!g.classList.contains('hide'), 'Ctrl+B tới tmux');
  const term = await import(pathToFileURL(path.join(__dirname, '..', 'trang', 'sh-term.js')).href);
  assert.equal(term.appKey({ type: 'keydown', ctrlKey: true, key: 'b' }), false, 'xterm gửi Ctrl+B tới Host');
  assert.equal(term.appKey({ type: 'keydown', ctrlKey: true, key: 's' }), false);
  assert.equal(term.appKey({ type: 'keydown', metaKey: true, key: 'b' }), true, '⌘ là phím của app');
  assert.equal(term.appKey({ type: 'keydown', ctrlKey: true, key: 'Tab' }), true);
});

test('FR-205 (AC-298): chưa có host thì Choose a host, «N hosts», Explorer và vùng chính rỗng theo prototype', async () => {
  const S = await napSsh({ status: st() });
  assert.equal(S.chu('[data-hpname]'), 'Choose a host');
  assert.equal(S.chu('[data-hpn]'), '3 hosts');
  assert.ok(!S.$('[data-hpn]').classList.contains('n'));
  assert.equal(S.chu('.sh-ex-empty b'), 'Explorer');
  assert.equal(S.chu('.sh-ex-empty span'), 'Files of the host show here once a terminal is open.');
  assert.equal(S.chu('.sh-empty b'), 'No terminal open');
  assert.match(S.chu('.sh-empty'), /Choose a host from the menu above Explorer to open a terminal\.Sessions run in tmux on the host, so closing Jig does not stop them\./);
  assert.ok(S.$('[data-new]').disabled, '+ khoá khi chưa có phiên');
  assert.equal(S.$('[data-new]').getAttribute('data-tip'), 'New terminal on this host');
  assert.equal(S.$('[data-claude]'), null, 'Ask Claude · Clear · Detach chỉ khi tab terminal');
});

test('FR-205 (AC-298): menu ▾ liệt kê mọi host, lọc, «x of y hosts», rỗng No host matches, Add host', async () => {
  const S = await napSsh({ status: st() });
  assert.ok(S.$('[data-hpmenu]').hidden);
  await S.bam('[data-hp]');
  assert.equal(S.$('[data-hp]').getAttribute('aria-expanded'), 'true');
  assert.equal(S.$('[data-hq]').getAttribute('placeholder'), 'Filter hosts');
  assert.equal(S.$$('.sh-host').length, 3);
  assert.equal(S.chu('[data-hcount]'), '3 of 3 hosts');
  assert.match(S.chu('[data-h="uat-app-01"] small'), /deploy@10\.20\.41\.11 · UAT/);
  assert.match(S.chu('[data-h="prod-db-01"] small'), /10\.20\.61\.5 · PROD/);
  assert.ok(S.$('[data-h="uat-app-01"] .sh-go'), 'mũi tên › khi chưa có phiên');
  const q = S.$('[data-hq]'); q.value = 'zzz'; q.oninput(); await S.ngat();
  assert.equal(S.chu('[data-hosts] .empty'), 'No host matches');
  assert.equal(S.chu('[data-hcount]'), '0 of 3 hosts');
  q.value = 'prod'; q.oninput(); await S.ngat();
  assert.equal(S.chu('[data-hcount]'), '1 of 3 hosts');
  assert.equal(S.chu('[data-add-host]'), 'Add host');
});

test('FR-205 (AC-298, Q-M13, M-S12): host PROD hỏi «Open a terminal on <host>?», gõ PROD, không có câu «logged»; huỷ thì không mở', async () => {
  const S = await napSsh({ status: st() });
  await S.bam('[data-hp]');
  await S.bam('[data-h="prod-db-01"]');
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Open a terminal on prod-db-01?');
  assert.match(h.textContent, /This is a production host\./);
  assert.doesNotMatch(h.textContent, /logged/);
  assert.match(h.textContent, /Type PROD to confirm/);
  const nut = h.querySelectorAll('.modal-foot .btn').pop();
  assert.equal(nut.textContent, 'Connect'); assert.ok(nut.disabled);
  await S.goHop('prod'); assert.ok(nut.disabled, 'phân biệt hoa thường');
  await S.nutHop('Cancel');
  assert.equal(S.post('/ssh/mo').length, 0);
});

test('FR-205 (AC-298): mở host thì một hàng tab chung; số terminal trên hàng host; Ask Claude · Clear · Detach; + mở terminal mới', async () => {
  const S = await moHost();
  assert.deepEqual(S.post('/ssh/mo').map((x) => x[1]), [{ host: 'uat-app-01' }]);
  assert.equal(S.kho['ssh-gan'], '["uat-app-01"]');
  assert.equal(S.chu('[data-hpname]'), 'uat-app-01');
  assert.equal(S.chu('[data-hpn]'), '1'); assert.ok(S.$('[data-hpn]').classList.contains('n'));
  assert.equal(S.$('[data-hpn]').title, '1 terminal on this host');
  const tabs = S.$('.sh-tabs').children.map((n) => n.className.split(' ').filter(Boolean).filter((c) => c !== 'on').join('.'));
  assert.deepEqual(tabs, ['btn.sm.ghost.icon.sh-side-btn', 'sh-tab', 'sh-tab.sh-new', 'grow', 'btn.sm.ghost', 'btn.sm.ghost.icon', 'btn.sm.ghost']);
  assert.equal(S.chu('.sh-tab.on .mono'), 'uat-app-01');
  assert.equal(S.$('.sh-tab.on .sh-x').getAttribute('aria-label'), 'Close session');
  assert.equal(S.chu('[data-claude]'), 'Ask Claude'); assert.equal(S.$('[data-clear]').getAttribute('data-tip'), 'Clear'); assert.equal(S.chu('[data-detach]'), 'Detach');
  await S.bam('[data-new]');
  assert.deepEqual(S.post('/ssh/tab').pop()[1], { host: 'uat-app-01', lam: 'moi', thu_muc: HOME });
  await S.trangThai(open1([{ id: '@1', dang: false, ten: '' }, { id: '@4', dang: true, ten: 'claude · app' }]));
  assert.equal(S.$$('.sh-tab').filter((t) => !t.classList.contains('sh-new')).length, 2);
  assert.equal(S.$('.sh-tab.on').getAttribute('title'), 'uat-app-01:2', 'tab mới được chọn, là :2');
  assert.equal(S.chu('.sh-tab.on .mono'), 'claude · app', 'AC-354: tab có ten thì nhãn là ten (như 1.22)');
  assert.ok(S.$('.sh-tab.on .sh-claude'), 'tab Claude có ✻');
  assert.equal(S.$('[data-hpn]').title, '2 terminals on this host');
  const [t1, t2] = S.$$('.sh-tab').filter((t) => !t.classList.contains('sh-new'));
  assert.ok(t1.hasAttribute('data-seen') && !t1.classList.contains('sh-seen'), 'M-S7: tab cũ không chạy lại rowIn khi vẽ lại hàng');
  assert.ok(!t2.hasAttribute('data-seen'), 'tab mới vẫn trượt vào');
});

test('FR-205 (AC-298, D-10): Detach theo tab: đóng một tab, tmux trên Host chạy tiếp; tab cuối ngắt Phiên mà giữ tmux; toast «Detached. tmux keeps <host> running.»', async () => {
  const S = await moHost();
  await S.trangThai(open1([{ id: '@1', dang: false, ten: '' }, { id: '@2', dang: true, ten: '' }]));
  await S.bam(S.$$('.sh-tab').filter((t) => !t.classList.contains('sh-new'))[1]);
  await S.bam('[data-detach]');
  assert.deepEqual(S.post('/ssh/tab').pop()[1], { host: 'uat-app-01', lam: 'tach', id: '@2' }, 'chỉ tab đang chọn');
  assert.equal(S.post('/ssh/tat').length, 0, 'không ngắt cả Phiên khi còn tab khác');
  assert.match(S.chu('.toasts'), /Detached\. tmux keeps uat-app-01 running\./);
  await S.trangThai(open1([{ id: '@1', dang: true, ten: '' }]));
  await S.bam('[data-detach]');
  assert.deepEqual(S.post('/ssh/tat').pop()[1], { host: 'uat-app-01' }, 'tab cuối: ngắt, không tren_host');
});

test('FR-205 (AC-298): đóng tab terminal hỏi «Close <host>?», Close window; tab cuối là kết thúc trên Host, tab khác là đóng cửa sổ tmux', async () => {
  const S = await moHost();
  await S.trangThai(open1([{ id: '@1', dang: true, ten: '' }, { id: '@2', dang: false, ten: '' }]));
  await S.bam('.sh-tab.on [data-x]');
  const h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Close uat-app-01?');
  assert.match(h.textContent, /Closing ends the tmux window\. Use Detach to keep it running\./);
  await S.nutHop('Close window');
  assert.deepEqual(S.post('/ssh/tab').pop()[1], { host: 'uat-app-01', lam: 'dong', id: '@1' });
  await S.trangThai(open1([{ id: '@2', dang: true, ten: '' }]));
  await S.bam('.sh-tab.on [data-x]');
  await S.nutHop('Close window');
  assert.deepEqual(S.post('/ssh/tat').pop()[1], { host: 'uat-app-01', tren_host: true });
});

test('FR-205 (AC-298, M-S11): chuột phải tab terminal: Extend session…, Saved commands…, Ports…, Disconnect (việc ⋯ Session 1.22)', async () => {
  const S = await moHost();
  await S.bamPhai('.sh-tab.on');
  const items = S.$$('.sh-menu button').map((b) => b.textContent.trim());
  assert.deepEqual(items.slice(0, 4), ['Extend session…', 'Saved commands…', 'Ports…', 'Disconnect']);
  assert.ok(items.includes('Rename terminal…') && items.includes('End on Host'));
  await S.bam(S.$$('.sh-menu button')[3]);
  assert.deepEqual(S.post('/ssh/tat').pop()[1], { host: 'uat-app-01' });
});

test('FR-221 (AC-336, M-S11): Ports: bảng Forwarded Mac | Host | Direction | Every time, câu đầy đủ khi rê; Open in browser; closed kèm Reopen; đã lưu có Open, Forget', async () => {
  const cong = [
    { id: 'a', kieu: 'L', mac: 8080, xa: 80, dich: 'localhost', dut: false, luu: false },
    { id: 'b', kieu: 'R', mac: 3000, xa: 9000, dich: 'localhost', dut: false, luu: true },
    { id: 'c', kieu: 'L', mac: 5433, xa: 5432, dich: 'db.internal', dut: true, luu: false },
  ];
  const luu = [{ kieu: 'L', mac: 6379, xa: 6379, dich: 'localhost' }];
  const S = await napSsh({ status: open1(), host: fs1(), tra: (u) => (u.startsWith('/ssh/cong/nghe') ? { nghe: [] } : u.startsWith('/ssh/cong?') ? { cong, luu, bao: '' } : u.startsWith('/ssh/cong') ? { ok: true, cong, luu } : undefined) });
  await S.ngat(10);
  await S.bamPhai('.sh-tab.on'); await S.bam(S.$$('.sh-menu button').find((b) => b.textContent.trim() === 'Ports…')); await S.ngat(10);
  // mở hộp là hỏi master: GET kèm kiem để cầu tính lại cờ dut
  assert.ok(S.goi.some(([u]) => u === '/ssh/cong?host=uat-app-01&kiem=1'), 'GET /ssh/cong phải kèm &kiem=1');
  const h = S.hop();
  assert.deepEqual(h.querySelectorAll('.sh-pt thead th').map((x) => x.textContent), ['Mac', 'Host', 'Direction', 'Every time', '']);
  const o = (tr) => tr.querySelectorAll('td').map((x) => x.textContent.replace(/\s+/g, ' ').trim());
  // L sống: cột, câu giải nghĩa khi rê, Open in browser tới localhost:<mac>, Every time No kèm lời giải nghĩa
  const a = h.querySelector('[data-id="a"]');
  assert.deepEqual(o(a).slice(0, 4), ['localhost:8080', 'localhost:80', 'Mac → Host', 'No']);
  assert.equal(a.getAttribute('title'), 'localhost:8080 on this Mac reaches localhost:80 from the Host');
  const link = a.querySelector('a[data-open]');
  assert.equal(link.getAttribute('href'), 'http://localhost:8080/');
  assert.equal(link.textContent, 'Open in browser');
  assert.equal(a.querySelector('[data-keep]').getAttribute('title'), 'Open every time this Host connects');
  assert.ok(!/closed/.test(a.textContent) && !a.querySelector('[data-again]'));
  // R sống: không có Open in browser; Every time Yes
  const b = h.querySelector('[data-id="b"]');
  assert.deepEqual(o(b).slice(0, 4), ['localhost:3000', 'localhost:9000', 'Host → Mac', 'Yes']);
  assert.equal(b.getAttribute('title'), 'Port 9000 on the Host reaches localhost:3000 from this Mac');
  assert.ok(!b.querySelector('a[data-open]'));
  assert.match(b.querySelector('[data-keep]').getAttribute('title'), /^Saved: opens every time this Host connects/);
  // đứt: closed, Reopen, không Open in browser; Reopen gọi /ssh/cong/lai
  const c = h.querySelector('[data-id="c"]');
  assert.match(c.textContent, /closed/);
  assert.ok(!c.querySelector('a[data-open]'));
  await S.bam(c.querySelector('[data-again]')); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/cong/lai').pop()[1], { host: 'uat-app-01', id: 'c' });
  // đã lưu chưa mở: Open mở lại đúng spec, Forget bỏ lưu theo khoá
  const sv = S.hop().querySelector('[data-luu="0"]');
  assert.match(sv.getAttribute('title'), /^Saved, not open now\. localhost:6379 on this Mac reaches localhost:6379/);
  assert.match(sv.textContent, /saved, not open/);
  await S.bam(sv.querySelector('[data-mo]')); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/cong').pop()[1], { host: 'uat-app-01', kieu: 'L', mac: 6379, xa: 6379, dich: 'localhost' });
  await S.bam(S.hop().querySelector('[data-luu="0"] [data-quen]')); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/cong/luu').pop()[1], { host: 'uat-app-01', spec: 'L:6379:6379:localhost', luu: false });
  // Every time bật tắt theo id; Stop đóng theo id
  await S.bam(S.hop().querySelector('[data-id="a"] [data-keep]')); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/cong/luu').pop()[1], { host: 'uat-app-01', id: 'a', luu: true });
  await S.bam(S.hop().querySelector('[data-id="b"] [data-close]')); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/cong/dong').pop()[1], { host: 'uat-app-01', id: 'b' });
});

test('FR-221 (AC-336): Ports không có tunnel nào: một hàng nói rõ', async () => {
  const S = await napSsh({ status: open1(), host: fs1(), tra: (u) => (u.startsWith('/ssh/cong/nghe') ? { nghe: [] } : u.startsWith('/ssh/cong?') ? { cong: [], luu: [] } : undefined) });
  await S.ngat(10);
  await S.bamPhai('.sh-tab.on'); await S.bam(S.$$('.sh-menu button').find((b) => b.textContent.trim() === 'Ports…')); await S.ngat(10);
  assert.match(S.hop().querySelector('.sh-pt tbody').textContent, /No forwarded ports/);
});

test('FR-221 (AC-337, M-S11): Ports: Listening là bảng Port | Program kèm Look again; ô thêm cổng có nhãn, câu giải thích đổi theo chiều, Open every time lưu tunnel vừa mở', async () => {
  let lanNghe = 0, cong = [];
  const S = await napSsh({ status: open1(), host: fs1(), tra: (u, b) => {
    if (u.startsWith('/ssh/cong/nghe')) { lanNghe++; return { nghe: [{ xa: 5432, dich: 'localhost', mac: 5433, da: false, ten: 'postgres' }, { xa: 8080, dich: 'localhost', mac: 8080, da: true, ten: 'node' }] }; }
    if (u.startsWith('/ssh/cong?')) return { cong: [], luu: [] };
    if (u === '/ssh/cong') { cong = [{ id: 'n1', kieu: b.kieu, mac: b.mac, xa: b.xa, dich: b.dich, dut: false, luu: false }]; return { ok: true, cong, luu: [] }; }
    if (u === '/ssh/cong/luu') { cong = cong.map((c) => ({ ...c, luu: b.luu })); return { ok: true, cong, luu: [] }; }
    return undefined;
  } });
  await S.ngat(10);
  await S.bamPhai('.sh-tab.on'); await S.bam(S.$$('.sh-menu button').find((x) => x.textContent.trim() === 'Ports…')); await S.ngat(10);
  const h = S.hop();
  // Listening: bảng có cột Port | Program, mỗi cổng một hàng; Look again hỏi lại Host
  assert.deepEqual(h.querySelectorAll('.sh-pn thead th').map((x) => x.textContent), ['Port', 'Program', '']);
  const o = (tr) => tr.querySelectorAll('td').map((x) => x.textContent.replace(/\s+/g, ' ').trim());
  const hang = h.querySelectorAll('.sh-pn tbody tr');
  assert.deepEqual(o(hang[0]), ['5432', 'postgres', 'Forward to Mac 5433']);
  assert.deepEqual(o(hang[1]), ['8080', 'node', 'Mac 8080']);
  const n0 = lanNghe;
  await S.bam(h.querySelector('[data-nghe-moi]')); await S.ngat(10);
  assert.equal(h.querySelector('[data-nghe-moi]').textContent, 'Look again');
  assert.equal(lanNghe, n0 + 1, 'Look again hỏi lại /ssh/cong/nghe');
  // ô thêm cổng có nhãn thật (không chỉ placeholder)
  const f = h.querySelector('[data-f]');
  const nhan = (sel) => f.querySelector(sel).closest('label').textContent.replace(/\s+/g, ' ').trim();
  assert.equal(nhan('[data-m]'), 'Port on this Mac');
  assert.equal(nhan('[data-x]'), 'Port on Host');
  assert.equal(nhan('[data-d]'), 'Target on Host');
  assert.match(nhan('[data-k]'), /^Direction/);
  assert.equal(nhan('[data-tu]'), 'Open every time this Host connects');
  assert.equal(f.querySelector('[data-tu]').getAttribute('type'), 'checkbox');
  // câu giải thích đổi theo chiều và theo số đã gõ
  const goi = () => f.querySelector('[data-goi]').textContent;
  const go = async (sel, v) => { const i = f.querySelector(sel); i.value = v; S.noi(i, suKien(sel === '[data-k]' ? 'change' : 'input', { target: i })); await S.ngat(); };
  assert.equal(goi(), 'localhost:… on this Mac reaches localhost:… from the Host. Only this Mac can use it.');
  await go('[data-m]', '3000'); await go('[data-x]', '80');
  assert.equal(goi(), 'localhost:3000 on this Mac reaches localhost:80 from the Host. Only this Mac can use it.');
  await go('[data-k]', 'R');
  assert.equal(goi(), 'Port 80 on the Host reaches localhost:3000 from this Mac. Only the Host itself can use it.');
  assert.equal(nhan('[data-d]'), 'Target on Mac');
  await go('[data-k]', 'L');
  // Forward kèm Open every time: mở rồi lưu đúng tunnel vừa mở; bảng Forwarded hiện Yes; ô xoá trắng
  f.querySelector('[data-tu]').checked = true;
  await S.bam(f.querySelector('[data-add]')); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/cong').pop()[1], { host: 'uat-app-01', kieu: 'L', mac: 3000, xa: 80, dich: 'localhost' });
  assert.deepEqual(S.post('/ssh/cong/luu').pop()[1], { host: 'uat-app-01', id: 'n1', luu: true });
  assert.equal(S.hop().querySelector('[data-id="n1"] [data-keep]').textContent, 'Yes');
  assert.equal(f.querySelector('[data-m]').value, '');
  assert.equal(f.querySelector('[data-tu]').checked, false);
  // không đánh dấu thì không lưu
  const nLuu = S.post('/ssh/cong/luu').length;
  await go('[data-m]', '4000');
  await S.bam(f.querySelector('[data-add]')); await S.ngat(10);
  assert.deepEqual(S.post('/ssh/cong').pop()[1], { host: 'uat-app-01', kieu: 'L', mac: 4000, xa: 4000, dich: 'localhost' });
  assert.equal(S.post('/ssh/cong/luu').length, nLuu);
});

test('FR-221 (AC-338, M-S14): hàng tab hiện số tunnel đang sống của Host, bấm mở Ports; không tunnel không hiện, không hỏi; đóng, đứt thì số đổi', async () => {
  const L1 = { id: 'a', kieu: 'L', mac: 8080, xa: 80, dich: 'localhost', dut: false, luu: false };
  const R1 = { id: 'b', kieu: 'R', mac: 3000, xa: 9000, dich: 'localhost', dut: false, luu: false };
  let cong = [];
  const S = await napSsh({ status: st(), host: fs1(), tra: (u, b) => {
    if (u.startsWith('/ssh/cong/nghe')) return { nghe: [] };
    if (u.startsWith('/ssh/cong?')) return { cong, luu: [], bao: '' };
    if (u === '/ssh/cong/dong') { cong = cong.filter((c) => c.id !== b.id); return { ok: true, cong, luu: [] }; }
    return undefined;
  } });
  await S.bam('[data-hp]'); await S.bam('[data-h="uat-app-01"]');
  const anh = (n, them = {}) => st({ 'uat-app-01': { tabs: [{ id: '@1', dang: true, ten: '' }], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [], cong: n, ...them } });
  const hoi = () => S.goi.filter(([u]) => u.startsWith('/ssh/cong?')).length;
  const so = () => S.$('.sh-tabs [data-ports] .badge')?.textContent ?? null;
  // không tunnel: không nút, không hỏi cầu (kể cả qua nhịp định kỳ)
  await S.trangThai(anh(0)); await S.tick(16);
  assert.equal(S.$('[data-ports]'), null, 'không tunnel thì không hiện gì');
  assert.equal(hoi(), 0, 'không tunnel thì không hỏi /ssh/cong');
  // mở 1 tunnel: ảnh trạng thái đổi số → hỏi kèm kiem=1 → «1»
  cong = [L1];
  await S.trangThai(anh(1)); await S.ngat(10);
  assert.ok(S.goi.some(([u]) => u === '/ssh/cong?host=uat-app-01&kiem=1'));
  assert.equal(so(), '1', 'mở 1 tunnel phải thấy 1');
  const nut = S.$('[data-ports]');
  assert.equal(nut.getAttribute('aria-label'), '1 forwarded port on uat-app-01. Open Ports');
  // ảnh lặp lại cùng số: không hỏi lại
  const h0 = hoi(); await S.trangThai(anh(1)); await S.ngat(10); assert.equal(hoi(), h0);
  // bấm số mở hộp Ports của đúng Host
  await S.bam('[data-ports]'); await S.ngat(10);
  assert.ok(S.hop() && S.hop().querySelector('.sh-pt'), 'bấm số phải mở Ports');
  assert.match(S.hop().textContent, /Ports on uat-app-01/);
  // đóng tunnel trong hộp: số mất ngay, không chờ ảnh trạng thái
  await S.bam(S.hop().querySelector('[data-id="a"] [data-close]')); await S.ngat(10);
  assert.equal(S.$('[data-ports]'), null, 'đóng hết mà số còn');
  await S.nutHop('Close'); await S.ngat(10);
  // hai tunnel, một đã đứt (cầu còn giữ, ảnh đếm 2): chỉ đếm tunnel sống
  cong = [L1, { ...R1, dut: true }];
  await S.trangThai(anh(2)); await S.ngat(10);
  assert.equal(so(), '1', 'tunnel đứt không được đếm');
  cong = [L1, R1];
  await S.trangThai(anh(2, { ket_noi: 'lai' })); await S.ngat(10);
  assert.equal(so(), '2');
  assert.equal(S.$('[data-ports]').getAttribute('aria-label'), '2 forwarded ports on uat-app-01. Open Ports');
  // master chết mà ảnh không đổi: nhịp định kỳ hỏi lại (kiem=1) và bỏ số; trước nhịp thì không hỏi thêm
  cong = [{ ...L1, dut: true }, { ...R1, dut: true }];
  const h1 = hoi(); await S.tick(5); assert.equal(hoi(), h1, 'không hỏi mỗi giây');
  await S.tick(15); await S.ngat(10);
  assert.ok(hoi() > h1, 'có nhịp hỏi lại khi Host có tunnel');
  assert.equal(S.$('[data-ports]'), null, 'đứt hết thì không còn số');
  // ảnh về 0 thì bỏ, không hỏi
  cong = [L1]; await S.trangThai(anh(1, { ket_noi: 'xong', dut: false })); await S.ngat(10); assert.equal(so(), '1');
  const h2 = hoi(); cong = [];
  await S.trangThai(anh(0)); await S.ngat(10);
  assert.equal(S.$('[data-ports]'), null); assert.equal(hoi(), h2);
});

test('FR-205 (AC-298): Add host: Host or IP, Environment theo env, câu bastion; env chưa có bastion thì hỏi; ~/.ssh/config chưa Include thì hỏi', async () => {
  let lan = 0;
  const S = await napSsh({ status: st(), info: { env: {}, bastion: {}, include: false }, tra: (u, t) => {
    if (u !== '/ssh/them-host' || !t) return undefined;
    lan++;
    if (!t.bastion) return { can_bastion: true };
    if (!t.include) return { can_include: true, tep: '~/.ssh/jig_hosts' };
    return { ok: true, ten: t.host };
  } });
  await S.bam('[data-hp]');
  await S.bam('[data-add-host]');
  let h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Add host');
  assert.deepEqual(h.querySelectorAll('label').map((l) => l.textContent), ['Host or IP', 'Environment']);
  assert.equal(h.querySelector('[data-ah]').getAttribute('placeholder'), '10.20.21.30');
  assert.deepEqual(h.querySelectorAll('option').map((o) => o.textContent), ['SIT', 'PT', 'UAT', 'PREPROD', 'PROD']);
  assert.match(h.textContent, /Jig connects through the bastion of the environment with your SSH key\./);
  const a = h.querySelector('[data-ah]'); a.value = '10.20.41.30'; a.oninput(); const s = h.querySelector('[data-env]'); s.value = 'UAT'; s.onchange();
  await S.nutHop('Add host'); await S.ngat(10);
  h = S.hop();
  assert.ok(h.querySelector('[data-bastion]'), 'env chưa có bastion: hỏi bastion');
  const b = h.querySelector('[data-bastion]'); b.value = 'bastion-uat'; b.oninput();
  await S.nutHop('Add host'); await S.ngat(10);
  h = S.hop();
  assert.equal(h.querySelector('h2').textContent, 'Add Include to ~/.ssh/config?');
  await S.nutHop('Add Include'); await S.ngat(10);
  const last = S.post('/ssh/them-host').pop()[1];
  assert.deepEqual(last, { host: '10.20.41.30', env: 'UAT', bastion: 'bastion-uat', include: true });
  assert.match(S.chu('.toasts'), /Host added/);
  assert.ok(lan >= 3);
});

test('FR-206 (AC-299): menu chuột phải đúng 12 mục (cộng Upload Folder… của AC-751) và vạch ngăn theo thứ tự prototype; chỗ trống, ⋯: Show Hidden Files, Refresh now; Set as Tree Root ẩn khi đã là gốc (M-S5)', async () => {
  const S = await moHost();
  await S.bamPhai(S.$('.sh-row[data-p="/home/u/app"]'));
  const cot = () => S.$('.sh-menu').children.map((n) => (n.tagName === 'HR' ? '—' : n.querySelectorAll('span')[1].textContent + (n.querySelector('kbd') ? ' ' + n.querySelector('kbd').textContent : '')));
  assert.deepEqual(cot(), ['Go to File… ⌘P', 'Find in Folder… ⌘⇧F', '—', 'New File', 'New Folder', 'Upload Files', 'Upload Folder…', '—', 'Open Terminal in Folder', 'Open Claude in Folder', 'Open Claude in Folder (Skip Permissions)…', 'Set as Tree Root', '—', 'Rename F2', 'Delete ⌘⌫', 'Copy Path ⌘⌥C', 'Download']);
  assert.ok(S.$$('.sh-menu button').find((b) => b.textContent.includes('Delete')).classList.contains('danger'));
  await S.bam('[data-more]');
  assert.deepEqual(cot(), ['Go to File… ⌘P', 'Find in Folder… ⌘⇧F', '—', 'New File', 'New Folder', 'Upload Files', 'Upload Folder…', '—', 'Open Terminal in Folder', 'Open Claude in Folder', 'Open Claude in Folder (Skip Permissions)…', '—', 'Show Hidden Files', 'Refresh now']);
  assert.equal(S.$$('.sh-menu button').find((b) => b.textContent.includes('Show Hidden')).getAttribute('role'), 'menuitemcheckbox');
  await S.bam('[data-find]');
  assert.deepEqual(cot(), ['Go to File… ⌘P', 'Find in Folder… ⌘⇧F']);
});

test('FR-206 (AC-299): đầu Explorer, nút tệp ẩn, số item luôn hiện; hàng thư mục có Jump, >_, ✻, Download as .tar.gz; Enter mở, F2 đổi tên', async () => {
  const S = await moHost();
  assert.equal(S.chu('.sh-ex-h b'), 'Explorer');
  assert.equal(S.chu('[data-count]'), '2 items', 'tệp ẩn không tính');
  assert.equal(S.$('[data-find]').getAttribute('data-tip'), 'Go to File ⌘P · Find in Folder ⌘⇧F');
  assert.equal(S.$('[data-hidden]').getAttribute('data-tip'), 'Show hidden files');
  await S.bam('[data-hidden]');
  assert.equal(S.chu('[data-count]'), '3 items');
  assert.match(S.chu('.toasts'), /Showing hidden files/);
  const dir = S.$('.sh-row[data-p="/home/u/app"]');
  assert.deepEqual(dir.querySelectorAll('.sh-acts button').map((b) => b.getAttribute('data-tip')), ['Jump into folder', 'Open terminal here', 'Open Claude here', 'Download as .tar.gz']);
  assert.deepEqual(dir.querySelectorAll('.sh-acts button').map((b) => b.getAttribute('aria-label')), ['Jump into app', 'Open terminal in app', 'Open Claude in app', 'Download app']);
  assert.deepEqual(S.$('.sh-row[data-p="/home/u/notes.md"]').querySelectorAll('.sh-acts button').map((b) => b.getAttribute('data-tip')), ['Download']);
  const tree = S.$('[data-tree]');
  await S.bam('.sh-row[data-p="/home/u/notes.md"]');
  assert.ok(S.post('/ssh/tep').length, 'bấm tệp mở tab tệp');
  tree.onkeydown(suKien('keydown', { key: 'F2', target: tree }));
  await S.ngat();
  assert.equal(S.$('[data-name]').getAttribute('aria-label'), 'New name');
});

test('FR-206 (AC-299, Q-M13): .env trên host không mở, không tải; hàng có icon khoá', async () => {
  const S = await moHost();
  await S.bam('[data-hidden]');
  const r = S.$('.sh-row[data-p="/home/u/.env"]');
  assert.ok(r.classList.contains('lock') && r.classList.contains('dotf'));
  await S.bam(r);
  assert.match(S.chu('.toasts'), /Jig hides \.env on hosts\. Use Secrets to read config\./);
  assert.equal(S.post('/ssh/tep').length, 0);
  await S.bam(r.querySelector('[data-a="dl"]'));
  assert.match(S.chu('.toasts'), /Jig does not download \.env files\. Use Secrets\./);
  assert.equal(S.post('/ssh/tai-ve').length, 0);
});

test('FR-205, FR-206 (AC-298): tab tệp cùng hàng với terminal; Unsaved changes ở tab, cây, đầu tệp; đóng hỏi Discard; ⌘S lưu', async () => {
  const S = await moHost();
  await S.bam('.sh-row[data-p="/home/u/notes.md"]'); await S.ngat(10);
  assert.ok(S.$('.sh-tab.file.on'));
  assert.equal(S.$('.sh-tab.file.on').getAttribute('title'), 'uat-app-01:/home/u/notes.md');
  assert.equal(S.chu('[data-fstate]'), 'Saved on host');
  assert.deepEqual(S.$$('[data-mode]').map((b) => b.textContent.trim()), ['Code', 'Preview']);
  assert.ok(S.$('[data-save]').disabled);
  assert.equal(S.$('[data-claude]'), null, 'cụm terminal chỉ hiện khi tab terminal');
  await S.bam('[data-mode="code"]'); await S.ngat(10); // AC-462: .md mở ở Preview, chuyển Code để gõ
  const ta = S.$('.sh-ed-ta'); ta.value = 'abcd'; ta.oninput(); await S.ngat();
  assert.equal(S.chu('[data-fstate]'), 'Unsaved changes');
  assert.ok(S.$('.sh-tab.file .sh-dirty') && S.$('.sh-row[data-p="/home/u/notes.md"] .sh-dirty'));
  assert.ok(!S.$('[data-save]').disabled && S.$('[data-save]').classList.contains('primary'));
  await S.phim('s', { metaKey: true }); await S.ngat(10);
  assert.equal(S.hop(), null, 'D-09: lưu ở env thấp không hỏi');
  assert.deepEqual(S.post('/ssh/luu').pop()[1], { host: 'uat-app-01', duong: '/home/u/notes.md', chu: 'abcd', ban: '1 3', crlf: false, de: false, tao: false, xac_nhan: '' });
  assert.match(S.chu('.toasts'), /Saved notes\.md on uat-app-01/);
  const ta2 = S.$('.sh-ed-ta'); ta2.value = 'xyz'; ta2.oninput(); await S.ngat();
  await S.bam('.sh-tab.file [data-x]');
  assert.equal(S.hop().querySelector('h2').textContent, 'Discard changes to notes.md?');
  assert.match(S.hop().textContent, /Your edits are not saved on the host\./);
  await S.nutHop('Discard');
  assert.equal(S.$('.sh-tab.file'), null);
});

test('FR-125, FR-212 (e2e_gd_wk): Setup › Appearance đổi bên Explorer thì lưới đổi ngay, không chờ vẽ lại màn', async () => {
  let nghe = null;
  globalThis.gdDoc = () => ({ ben: 'trai' }); globalThis.gdNghe = (f) => { nghe = f; };
  try {
    const S = await napSsh({ status: st() });
    assert.equal(typeof nghe, 'function', 'màn nghe Setup › Appearance');
    assert.ok(!S.$('.sh-grid').classList.contains('flip'));
    nghe({ ben: 'phai' }); assert.ok(S.$('.sh-grid').classList.contains('flip'), 'Side panels phải: Explorer sang phải ngay');
    nghe({ ben: 'trai' }); assert.ok(!S.$('.sh-grid').classList.contains('flip'));
  } finally { delete globalThis.gdDoc; delete globalThis.gdNghe; }
});

// AC-353: Move to New Window (menu chuột phải tab, ⌘⇧N, Bảng lệnh) gửi app đúng tin main.swift nhận: {lam:'tach', host, tab, ten, keo}; tab ẩn ở đây tới khi cửa sổ phụ đóng.
const winMenu = (S) => S.$$('.sh-menu button').find((b) => b.textContent.trim() === 'Move to New Window');
test('AC-353: ngoài app hay CAU_TERM=ttyd thì Move to New Window mờ kèm lý do, không gửi gì', async () => {
  const S = await moHost();
  await S.bamPhai('.sh-tab.on');
  let b = winMenu(S);
  assert.ok(b, 'có mục Move to New Window (không còn «Open in window»)');
  assert.ok(!S.$$('.sh-menu button').some((x) => x.textContent.trim() === 'Open in window'));
  assert.ok(b.disabled); assert.match(b.getAttribute('title'), /CAU_TERM=ttyd/);
  S.W.JIG_TERM = 'pty';
  await S.bamPhai('.sh-tab.on');
  b = winMenu(S);
  assert.ok(b.disabled); assert.equal(b.getAttribute('title'), 'Separate windows work only in the Jig app.');
  S.W.dispatchEvent({ type: 'message', origin: S.W.location.origin, source: S.W.parent, data: { jig: 'lenh', k: 'tach' } });
  await S.ngat();
  assert.match(S.chu('.toasts'), /Separate windows work only in the Jig app\./, '⌘⇧N ngoài app báo lý do');
  assert.equal(S.$$('.sh-tab').filter((t) => !t.classList.contains('sh-new')).length, 1);
});

test('AC-353: trong app: menu, ⌘⇧N gửi {lam:\'tach\', host, tab, ten, keo}; tab ẩn ở cửa sổ chính, chọn tab còn lại; cửa sổ phụ đóng thì tab hiện lại', async () => {
  const S = await moHost(), tin = [], realNow = Date.now;
  S.W.JIG_TERM = 'pty';
  S.W.webkit = { messageHandlers: { jigCuaSo: { postMessage: (m) => tin.push(JSON.parse(JSON.stringify(m))) } } };
  try {
    const two = (tach = []) => st({ 'uat-app-01': { tabs: [{ id: '@1', dang: false, ten: '' }, { id: '@2', dang: true, ten: 'db' }], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach } });
    await S.trangThai(two());
    assert.ok(tin.some((m) => m.lam === 'trang-thai' && m.k && m.k.phien), 'ảnh trạng thái đi tới cửa sổ phụ qua app');
    const termTabs = () => S.$$('.sh-tab').filter((t) => !t.classList.contains('sh-new'));
    assert.equal(termTabs().length, 2);
    await S.bamPhai(termTabs()[1]);
    const b = winMenu(S);
    assert.ok(!b.disabled && !b.getAttribute('title'));
    await S.bam(b);
    const gui = tin.filter((m) => m.lam !== 'trang-thai');
    assert.deepEqual(gui, [{ lam: 'tach', host: 'uat-app-01', tab: '@2', ten: 'db', keo: false }], 'không còn lam:\'mo\'');
    assert.equal(termTabs().length, 1, 'tab đã tách thôi hiện ngay, trước khi cầu ghi dấu');
    assert.equal(S.chu('.sh-tab.on .mono'), 'uat-app-01'); assert.equal(S.$('.sh-tab.on .faint'), null, 'tab còn lại là @1');
    assert.deepEqual(S.post('/ssh/tab').pop()[1], { host: 'uat-app-01', lam: 'chon', id: '@1' });
    await S.trangThai(two(['@2']));
    assert.equal(termTabs().length, 1, 'cầu ghi tach: vẫn ẩn');
    // cửa sổ phụ đóng ({"t":"ve"}): cầu bỏ dấu; quá thời gian chờ thì tab hiện lại
    Date.now = () => realNow() + 5000;
    await S.trangThai(two());
    assert.equal(termTabs().length, 2, 'đóng cửa sổ phụ thì tab hiện lại');
    // ⌘⇧N (Bảng lệnh, lệnh tach của shell) với tab chưa đặt tên: ten là nhãn tab
    await S.bam(termTabs()[0]);
    S.W.dispatchEvent({ type: 'message', origin: S.W.location.origin, source: S.W.parent, data: { jig: 'lenh', k: 'tach' } });
    await S.ngat();
    assert.deepEqual(tin.filter((m) => m.lam !== 'trang-thai').pop(), { lam: 'tach', host: 'uat-app-01', tab: '@1', ten: 'uat-app-01', keo: false });
    assert.equal(termTabs().length, 1);
  } finally { Date.now = realNow; delete S.W.webkit; S.W.JIG_TERM = ''; }
});

// AC-354: Rename terminal đổi nhãn tab ngay (nhãn = ten, rỗng thì host:win); nhấp đúp tab terminal mở ô đổi tên như 1.22.
test('AC-354: nhãn tab là tên đã đặt, rỗng thì host:win; nhấp đúp tab mở Rename terminal, Rename gửi doi-ten và nhãn đổi', async () => {
  const S = await moHost();
  const two = (ten2 = 'db', ten1 = '') => st({ 'uat-app-01': { tabs: [{ id: '@1', dang: true, ten: ten1 }, { id: '@2', dang: false, ten: ten2 }], ket_noi: 'xong', con_phut: 200, han_phut: 240, tach: [] } });
  await S.trangThai(two());
  const termTabs = () => S.$$('.sh-tab').filter((t) => !t.classList.contains('sh-new'));
  const mo = () => S.doc.querySelectorAll('.backdrop').filter((b) => !b.classList.contains('out')).length;
  assert.equal(termTabs().length, 2);
  assert.equal(termTabs()[0].querySelector('.mono').textContent, 'uat-app-01'); assert.equal(termTabs()[0].querySelector('.faint'), null);
  assert.equal(termTabs()[1].querySelector('.mono').textContent, 'db', 'tab có ten hiện ten');
  assert.ok(!termTabs()[1].textContent.includes('uat-app-01'), 'có ten thì không vẽ host');
  assert.equal(termTabs()[1].getAttribute('title'), 'uat-app-01:2', 'title giữ host:win');
  await S.trangThai(two(''));
  assert.equal(termTabs()[1].querySelector('.mono').textContent, 'uat-app-01'); assert.equal(termTabs()[1].querySelector('.faint').textContent, ':2', 'ten rỗng thì host:win');
  // nhấp đúp nút đóng không mở hộp
  const x = termTabs()[0].querySelector('[data-x]');
  S.noi(x, suKien('dblclick', { target: x })); await S.ngat();
  assert.equal(mo(), 0, 'nhấp đúp nút x không mở Rename');
  // nhấp đúp tab @2 (cú nhấp đầu chọn tab, vẽ lại hàng tab): hộp Rename terminal, ô tên có tên cũ
  await S.trangThai(two('db'));
  await S.bam(termTabs()[1]);
  const tab2 = termTabs()[1];
  S.noi(tab2, suKien('dblclick', { target: tab2 })); await S.ngat();
  const h = S.hop();
  assert.ok(h, 'nhấp đúp mở hộp'); assert.match(h.textContent, /Rename terminal/);
  const i = h.querySelector('[data-n]'); assert.equal(i.getAttribute('value'), 'db');
  i.value = 'api'; i.oninput(suKien('input', { target: i }));
  await S.nutHop('Rename');
  assert.deepEqual(S.post('/ssh/tab').pop()[1], { host: 'uat-app-01', lam: 'doi-ten', id: '@2', ten: 'api' });
  await S.trangThai(two('api'));
  assert.equal(termTabs()[1].querySelector('.mono').textContent, 'api', 'nhãn đổi ngay theo tên mới');
});

// AC-318: terminal bé khi mở lần đầu / sau reconnect. createTerm lúc .sh-xt chưa .on (display:none) nên fit bỏ qua, term còn 80x24;
// show() phải fit TRƯỚC khi nối (URL /ssh/pty mang cỡ thật), và WS mở thì gửi {t:'r'} cỡ thật (fit lúc CONNECTING thì onResize bị bỏ).
async function napTerm() {
  const { taoDom } = require('../../../tests/dom_gia.cjs');
  const W = globalThis.window;
  const doc = taoDom({ tuTao: false });
  const co = { c: 132, r: 40 }; // cỡ khung sau fit
  const ws = [], ro = [];
  class Term {
    constructor() { this.cols = 80; this.rows = 24; this.l = []; this.options = {}; this.textarea = null; }
    loadAddon(a) { if (a.activate) a.activate(this); }
    attachCustomKeyEventHandler() {} open() {} onData() {} onBinary() {} focus() {} reset() {} write() {} dispose() {}
    onResize(f) { this.l.push(f); }
    resize(c, r) { if (c === this.cols && r === this.rows) return; this.cols = c; this.rows = r; this.l.forEach((f) => f({ cols: c, rows: r })); }
  }
  const cu = { Terminal: W.Terminal, FitAddon: W.FitAddon, WebSocket: W.WebSocket, ResizeObserver: W.ResizeObserver, getComputedStyle: W.getComputedStyle, document: W.document };
  Object.assign(W, {
    document: doc, Terminal: Term, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    FitAddon: { FitAddon: class { activate(t) { this.t = t; } fit() { this.t.resize(co.c, co.r); } } },
    WebSocket: class { constructor(u) { this.url = u; this.readyState = 0; this.sent = []; ws.push(this); } send(d) { this.sent.push(d); } close() { this.readyState = 3; } mo() { this.readyState = 1; this.onopen(); } },
    ResizeObserver: class { constructor(f) { this.f = f; ro.push(this); } observe() {} disconnect() {} },
  });
  const m = await import(pathToFileURL(path.join(__dirname, '..', 'trang', 'sh-term.js')).href);
  const cha = doc.createElement('div'); // chưa gắn vào trang: như .sh-xt chưa .on (display:none)
  const x = m.createTerm('uat-app-01', cha, {});
  const tra = () => Object.assign(W, cu);
  return { x, doc, cha, co, ws, ro, tra, khung: (w) => w.sent.filter((d) => typeof d === 'string').map((d) => JSON.parse(d)) };
}

test('AC-318: mở terminal lần đầu: show() fit trước khi nối, /ssh/pty?c=&r= là cỡ khung thật, không 80x24', async () => {
  const T = await napTerm();
  try {
    assert.deepEqual([T.x.term.cols, T.x.term.rows], [80, 24], 'lúc dựng còn ẩn: chưa fit');
    T.doc.body.append(T.cha); // sh.js bật .on rồi mới gọi show()
    T.x.show('@1');
    assert.equal(T.ws.length, 1);
    const q = new URL(T.ws[0].url).searchParams;
    assert.deepEqual([q.get('c'), q.get('r')], ['132', '40'], 'cầu spawn PTY theo cỡ ở URL: phải là cỡ đã fit');
    T.ws[0].mo();
    assert.deepEqual(T.khung(T.ws[0]).filter((k) => k.t === 'r').pop(), { t: 'r', c: 132, r: 40 });
    T.x.dispose();
  } finally { T.tra(); }
});

test('AC-318: fit lúc WS còn CONNECTING (onResize bị bỏ) thì WS mở gửi {t:\'r\'} cỡ thật; nối lại sau reconnect cũng gửi', async () => {
  const T = await napTerm();
  try {
    T.doc.body.append(T.cha);
    T.x.show('@1');
    T.co.c = 150; T.co.r = 45; T.ro[0].f(); // khung đổi cỡ khi WS chưa mở
    assert.deepEqual(T.khung(T.ws[0]), [], 'readyState 0: lệnh đổi cỡ không gửi được');
    T.ws[0].mo();
    assert.deepEqual(T.khung(T.ws[0]).filter((k) => k.t === 'r'), [{ t: 'r', c: 150, r: 45 }], 'WS mở: gửi cỡ thật, không chờ đổi bố cục');
    assert.notDeepEqual([T.x.term.cols, T.x.term.rows], [80, 24]);
    // WS đứt rồi nối lại (cầu khởi động lại): WS mới mở cũng gửi cỡ hiện tại, không để PTY mới ở cỡ khác
    const f0 = globalThis.window.fetch; globalThis.window.fetch = async () => ({});
    try {
      T.ws[0].readyState = 3; T.ws[0].onclose();
      await new Promise((r) => setTimeout(r, 260));
      assert.equal(T.ws.length, 2, 'nối lại sau RETRY_MS[0]');
      assert.equal(new URL(T.ws[1].url).searchParams.get('lai'), '1');
      T.ws[1].mo();
      assert.deepEqual(T.khung(T.ws[1]).filter((k) => k.t === 'r'), [{ t: 'r', c: 150, r: 45 }]);
    } finally { globalThis.window.fetch = f0; T.x.dispose(); }
  } finally { T.tra(); }
});

// AC-640 (D-122): «Open Claude in Folder (Skip Permissions)…» ở menu cây (kể cả ✻) và menu chuột phải của nút [data-claude]; hộp danger trước khi gửi
const NGUY = 'Open Claude in Folder (Skip Permissions)…';
const mucMenu = (S, chu) => S.$$('.sh-menu button').find((b) => b.querySelectorAll('span')[1].textContent === chu);
const tabGui = (S) => S.post('/ssh/tab').map(([, b]) => b);

test('AC-640 menu cây: mục Skip Permissions ngay sau Open Claude, không đỏ; hộp danger nói rõ Host, thư mục, chạy/sửa/xoá không hỏi; Huỷ không gửi; đồng ý gửi lam claude-nguy', async () => {
  const S = await moHost();
  await S.bamPhai(S.$('.sh-row[data-p="/home/u/app"]'));
  const b = mucMenu(S, NGUY);
  assert.ok(b, 'có mục'); assert.ok(!b.classList.contains('danger'));
  const n0 = tabGui(S).length;
  await S.bam(b); await S.ngat(6);
  let h = S.hop(); assert.ok(h, 'phải hỏi trước');
  assert.equal(tabGui(S).length, n0, 'chưa đồng ý thì chưa POST');
  assert.match(h.textContent, /uat-app-01/); assert.match(h.textContent, /\/home\/u\/app/); assert.match(h.textContent, /without asking/); assert.match(h.textContent, /run commands, edit and delete files/);
  assert.ok(!h.querySelector('[data-gate]'), 'không bắt gõ chữ');
  assert.ok(h.querySelectorAll('.modal-foot .btn').pop().classList.contains('danger'), 'nút xác nhận kiểu danger');
  await S.nutHop('Cancel'); await S.ngat(10);
  assert.equal(tabGui(S).length, n0, 'Huỷ không gửi gì');
  await S.bamPhai(S.$('.sh-row[data-p="/home/u/app"]'));
  await S.bam(mucMenu(S, NGUY)); await S.ngat(6);
  await S.nutHop('Open with Skip Permissions'); await S.ngat(10);
  assert.deepEqual(tabGui(S).slice(n0), [{ host: 'uat-app-01', lam: 'claude-nguy', thu_muc: '/home/u/app' }]);
  assert.equal(S.post('/ssh/mo').length, 1, 'không mở Phiên mới');
});

test('AC-640 chuột phải nút ✻ của hàng thư mục mở menu cây có Skip Permissions; bấm trái ✻ vẫn gửi claude thường, không hỏi', async () => {
  const S = await moHost();
  await S.bamPhai(S.$('.sh-row[data-p="/home/u/app"] [data-a="claude"]'));
  assert.ok(mucMenu(S, NGUY));
  S.$('.sh-menu').remove();
  const n0 = tabGui(S).length;
  await S.bam('.sh-row[data-p="/home/u/app"] [data-a="claude"]'); await S.ngat(6);
  assert.equal(S.hop(), null);
  assert.deepEqual(tabGui(S).slice(n0).map((x) => x.lam), ['claude']);
});

test('AC-640 nút [data-claude] giữ nhãn; bấm trái gửi claude thường; chuột phải và Shift+F10 mở menu hai mục; Skip Permissions hỏi rồi gửi claude-nguy ở gốc cây', async () => {
  const S = await moHost();
  assert.equal(S.chu('[data-claude]'), 'Ask Claude');
  const n0 = tabGui(S).length;
  await S.bam('[data-claude]'); await S.ngat(6);
  assert.equal(S.hop(), null, 'bấm trái không hỏi');
  assert.deepEqual(tabGui(S).slice(n0).map((x) => x.lam), ['claude']);
  await S.bamPhai('[data-claude]');
  const cot = () => S.$$('.sh-menu button').map((b) => b.querySelectorAll('span')[1].textContent);
  assert.deepEqual(cot(), ['Open Claude in Folder', NGUY]);
  S.$('.sh-menu').remove();
  const cl = S.$('[data-claude]');
  cl.onkeydown(suKien('keydown', { key: 'F10', shiftKey: true, target: cl })); await S.ngat();
  assert.deepEqual(cot(), ['Open Claude in Folder', NGUY]);
  const n1 = tabGui(S).length;
  await S.bam(mucMenu(S, NGUY)); await S.ngat(6);
  assert.equal(tabGui(S).length, n1);
  await S.nutHop('Open with Skip Permissions'); await S.ngat(10);
  assert.deepEqual(tabGui(S).slice(n1), [{ host: 'uat-app-01', lam: 'claude-nguy', thu_muc: '/home/u' }]);
});

test('AC-640 Phiên đóng trong lúc hộp mở: đồng ý không gửi /ssh/tab, không rơi sang /ssh/mo, báo lỗi', async () => {
  const S = await moHost();
  await S.bamPhai(S.$('.sh-row[data-p="/home/u/app"]'));
  await S.bam(mucMenu(S, NGUY)); await S.ngat(6);
  const n0 = tabGui(S).length, m0 = S.post('/ssh/mo').length;
  await S.trangThai(st());
  await S.nutHop('Open with Skip Permissions'); await S.ngat(10);
  assert.equal(tabGui(S).length, n0); assert.equal(S.post('/ssh/mo').length, m0);
  assert.match(S.chu('.toasts'), /not connected/);
});

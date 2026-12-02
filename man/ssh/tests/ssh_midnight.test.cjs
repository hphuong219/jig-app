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
  assert.equal(S.chu('.sh-tab.on .faint'), ':2', 'tab mới được chọn, ghi :2');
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

test('FR-206 (AC-299): menu chuột phải đúng 12 mục và vạch ngăn theo thứ tự prototype; chỗ trống, ⋯: Show Hidden Files, Refresh now; Set as Tree Root ẩn khi đã là gốc (M-S5)', async () => {
  const S = await moHost();
  await S.bamPhai(S.$('.sh-row[data-p="/home/u/app"]'));
  const cot = () => S.$('.sh-menu').children.map((n) => (n.tagName === 'HR' ? '—' : n.querySelectorAll('span')[1].textContent + (n.querySelector('kbd') ? ' ' + n.querySelector('kbd').textContent : '')));
  assert.deepEqual(cot(), ['Go to File… ⌘P', 'Find in Folder… ⌘⇧F', '—', 'New File', 'New Folder', 'Upload Files', '—', 'Open Terminal in Folder', 'Open Claude in Folder', 'Set as Tree Root', '—', 'Rename F2', 'Delete ⌘⌫', 'Copy Path ⌘⌥C', 'Download']);
  assert.ok(S.$$('.sh-menu button').find((b) => b.textContent.includes('Delete')).classList.contains('danger'));
  await S.bam('[data-more]');
  assert.deepEqual(cot(), ['Go to File… ⌘P', 'Find in Folder… ⌘⇧F', '—', 'New File', 'New Folder', 'Upload Files', '—', 'Open Terminal in Folder', 'Open Claude in Folder', '—', 'Show Hidden Files', 'Refresh now']);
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

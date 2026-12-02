// FR-133, AC-202: cầu bắt buộc X-Jig-Project ở đường ghi gắn Project. Chỉ sáu trang Công cụ (có JIG_DU_AN do cầu chèn) và Setup (tự đặt lúc gọi) gửi được header đó,
// nên màn SSH, cửa sổ terminal tách, Khung và app chỉ được gọi đường của cả Mac: gọi nhầm đường gắn Project là người dùng bị chặn vô cớ.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const G = path.join(__dirname, '..');
const doc = (f) => fs.readFileSync(path.join(G, f), 'utf8');
const bang = require('./nguon_cau.cjs').bangDuong;  // FR-215: bảng gom từ các màn, hỏi chính cau.routes
const PROJECT = bang('PROJECT_POST'), MAC = bang('MAC_POST');
const tep = (d, duoi) => fs.readdirSync(path.join(G, d)).filter((f) => f.endsWith(duoi)).map((f) => d + '/' + f);
const SSH = [...tep('man/ssh/trang/js', '.js'), ...tep('man/ssh/trang/tach', '.js'), 'man/ssh/trang/ssh.html', 'man/ssh/trang/sh.js', 'man/ssh/trang/sh-lib.js', 'man/ssh/trang/sh-term.js', 'man/ssh/trang/sh.html'],
  // Jig Midnight: trang của màn là ES module (man/<màn>/trang/<màn>.js, sm.js, api.js); secret.js là trang Secrets 1.22 trong ngăn kéo Fill secrets
  TRANG = ['cho', 'jenkins', 'git', 'argo', 'secret'].map((t) => `man/${t}/trang/${t}.js`).concat('man/secret/trang/sm.js', 'man/api/trang/api.js', 'ui/chung.js', 'ui/cong-cu.js');
// Mọi đường viết thẳng trong mã (kể cả truyền qua biến), ở app là appendingPathComponent("ma/quen")
const chu = (f) => [...doc(f).matchAll(f.endsWith('.swift') ? /appendingPathComponent\("\/?([^"]+)"\)/g : /["'`]\/([a-z][a-z0-9-]*(?:\/[a-z0-9-]+)*)(?=["'`?])/g)].map((m) => '/' + m[1]);
// Lời gọi POST: gui, guiDa(ma, …), post, postTim và fetch có method POST ngay sau đường
// Midnight: JIG.post('/x'), C.post(<Project>, '/x'), postP(<Project>, '/x'), busyCall('<câu>', '/x', …), sendReplay('/x', …), call('/x', { … }) (thân là object: POST)
const post = (f) => { const s = doc(f); return [...s.matchAll(/\b(?:gui|post|postP|postTim|sendReplay)\(\s*(?:[^,()'"`]*(?:\([^()]*\)[^,()'"`]*)*,\s*)?["'`](\/[a-z][a-z0-9/-]*)/g),
  ...s.matchAll(/\bbusyCall\(\s*["'`][^"'`]*["'`],\s*["'`](\/[a-z][a-z0-9/-]*)/g), ...s.matchAll(/\bcall\(\s*["'`](\/[a-z][a-z0-9/-]*)["'`],\s*\{/g), ...s.matchAll(/\bguiDa\([^,()]*(?:\([^()]*\)[^,()]*)*,\s*["'`](\/[a-z][a-z0-9/-]*)/g), ...s.matchAll(/\bfetch\(\s*["'`](\/[a-z][a-z0-9/-]*)["'`],\s*\{\s*method:\s*["']POST/g)].map((m) => m[1]); };

test('AC-202 hai bảng ở routes.py đọc được, không trùng đường', () => {
  assert.ok(PROJECT.size > 30 && MAC.size > 50);
  assert.deepEqual([...PROJECT].filter((x) => MAC.has(x)), []);
});
test('AC-202 SSH, cửa sổ terminal tách, Khung, app không gọi đường ghi gắn Project', () => {
  for (const f of [...SSH, 'shell.html', 'app/main.swift', 'app/phim.js', 'app/terminal_ime.js']) assert.deepEqual([...new Set(chu(f).filter((x) => PROJECT.has(x)))], [], f);
});
test('AC-202 SSH gọi POST nào cũng có trong bảng của cả Mac', () => {
  const ds = [...new Set(SSH.flatMap(post))]; assert.ok(ds.length > 20, String(ds.length));
  assert.deepEqual(ds.filter((x) => !MAC.has(x)), []);
});
test('AC-202 sáu trang và Setup: đường POST nào cũng được xếp loại', () => {
  // FR-173: tập NO_VAI (mã chết của khối vai ở trang Setup 1.22) đã gỡ: màn Setup dựng lại (FR-209) không còn gọi /vai*.
  // Bí danh của màn (NEW ở man/<màn>/cau: /cho/<đường 1.22>, /setup/<đường /cai-dat/>) đi về đường gốc trong bảng
  const goc = (x) => x.replace(/^\/cho\/(?=duyet)/, '/').replace(/^\/setup\/(?=ma|cai-aws|aws\/)/, '/cai-dat/');
  for (const f of [...TRANG, 'man/setup/trang/setup.js']) { const ds = [...new Set(post(f))]; if (!/chung\.js|cong-cu\.js/.test(f)) assert.ok(ds.length, f); assert.deepEqual(ds.filter((x) => !MAC.has(goc(x)) && !PROJECT.has(goc(x))), [], f); }
  assert.ok(post('man/cho/trang/cho.js').includes('/cho/duyet/nhieu') && post('man/jenkins/trang/jenkins.js').includes('/chay') && post('man/git/trang/git.js').includes('/mr/gop') && post('man/secret/trang/secret.js').includes('/sm/day'), 'bắt được postP, busyCall, C.post và gui');
});
test('AC-202 mọi trang gọi đường gắn Project đều nối chung.js (lớp bọc fetch) vào trước mã của mình, và không trang nào bỏ lớp bọc', () => {
  // Midnight: trang nạp chung.js (lớp bọc fetch gắn X-Jig-Project) bằng <script> thường trước <script type="module"> của màn; trang Secrets 1.22 giữ khuôn cũ
  for (const f of ['cho', 'jenkins', 'git', 'argo', 'secret/sm', 'api', 'setup'].map((t) => `man/${t.includes('/') ? t.split('/')[0] : t}/trang/${t.split('/').pop()}.html`)) assert.match(doc(f), /<script>__CHUNG__<\/script>[\s\S]*<script type="module">__PAGE_JS__/, f);
  assert.match(doc('man/secret/trang/secret.js'), /^__CHUNG__\n/);
  for (const f of [...TRANG, 'man/setup/trang/setup.js', 'ui/jig.js']) assert.doesNotMatch(doc(f), /XMLHttpRequest|sendBeacon|new Request\(/, f);
  assert.match(doc('cau/routes.py'), /window\.JIG_DU_AN=/); assert.match(doc('cau/server.py'), /routes\.page_head\(\) \+ pages\.JS_SHARED/);
});
test('AC-202 ClassForMe có sẵn và không xoá được, nên lúc nào cũng có Project để cầu chèn JIG_DU_AN', () => {
  assert.match(doc('du_an.py'), /return \[\{\*\*CFM, [^\n]*\}, \*d\["ds"\]\]/);
});

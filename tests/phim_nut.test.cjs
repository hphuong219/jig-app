// FR-60 tiêu chí 3: nút hay mục menu ứng với một lệnh có phím thì ghi phím ở chú thích (title) hay cạnh mục (kbd).
// Lấy lệnh có phím từ LENH của shell.html; lệnh nào có nút trên màn thì phải có trong bảng dưới, và nguồn của nút phải mang đúng ký hiệu phím.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const doc = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const shell = doc('shell.html'), ssh = doc('man/ssh/trang/ssh.html'), js = fs.readdirSync(path.join(__dirname, '..', 'man', 'ssh', 'trang', 'js')).filter((f) => f.endsWith('.js')).map((f) => doc('man/ssh/trang/js/' + f)).join('\n');
// lệnh → chỗ nút mang phím trong nguồn
const NUT = {
  'Go to File': [shell, 'title="Go to File (⌘P) or Find in Folder (⌘⇧F)"', 'id="st-tim-tep">Go to File…<kbd class="j-phim">⌘P</kbd>'],
  'Search in Folder': [shell, 'id="st-tim-chu">Find in Folder…<kbd class="j-phim">⌘⇧F</kbd>'],
  'Hide Explorer': [shell, 'title="Hide Explorer (⌘B)"'],
  'Toggle Terminal Panel': [ssh, 'title="Show the terminal panel (⌘J)"'],
  'Copy Path': [shell, 'Copy Path<kbd class="j-phim">⌘⌥C</kbd>'],
  'Rename': [shell, 'Rename<kbd class="j-phim">F2</kbd>'],
  'Delete': [shell, 'Delete<kbd class="j-phim">⌘⌫</kbd>'],
  'New Terminal': [js, "' (⌘T). Right-click for New Terminal at Home.'", "['New Terminal', '⌘T',"],
  'Save File': [js, "nut('Save', 'Save (⌘S)',"],
  'Find in File': [js, "'Find in file (⌘F)'"],
  'Toggle Preview': [js, "'Edit the source (⌘⇧V)' : 'Show the preview (⌘⇧V)'"],
  'Close Tab': [js, "x.title = 'Close (⌘W)';", "n.title = 'Close (⌘W)';"],
  'Move Terminal to New Window': [js, "['Move to New Window', '⌘⇧N',"],
  // FR-168 (Midnight) thay prototype P:236-237, P:393: rail ghi phím ở data-tip «Nhãn ⌘n» như NAV của prototype; Find là mục rail «Find any action ⌘⇧P»
  'Go to Jenkins': [shell, 'data-tip="Jenkins ⌘1"'],
  'Go to GitLab': [shell, 'data-tip="GitLab ⌘4"'],
  'Go to Argo CD': [shell, 'data-tip="Argo CD ⌘6"'],
  'Go to Secrets': [shell, 'data-tip="Secrets ⌘2"'],
  'Go to SSH': [shell, 'data-tip="SSH ⌘3"'],
  'Go to API': [shell, 'data-tip="API ⌘5"'],
  'Open Setup': [shell, 'data-tip="Setup ⌘,"'],
  'Show All Commands': [shell, 'data-tip="Find any action ⌘⇧P"'],
};
// rail không ghi đè chú thích có phím bằng tên trần
// FR-168 (Midnight) thay P:236: chú thích rail là data-tip «Nhãn ⌘n» như NAV của prototype, không title
test('FR-168 rail ghi phím ở chú thích data-tip «Nhãn ⌘n»', () => {
  for (const t of ['Waiting', 'Jenkins ⌘1', 'GitLab ⌘4', 'Argo CD ⌘6', 'Secrets ⌘2', 'SSH ⌘3', 'API ⌘5', 'Find any action ⌘⇧P', 'Setup ⌘,']) assert.ok(shell.includes(`data-tip="${t}"`), t);
});
test('FR-60 nút của lệnh có phím ghi phím ở chú thích hay cạnh mục menu', () => {
  const dau = shell.indexOf('const LENH = ['), cuoi = shell.indexOf('\n  ];', dau);
  const coPhim = new Set([...shell.slice(dau, cuoi).matchAll(/\n\s+\['([^']+)', '([^']+)'/g)].map((m) => m[1]));
  for (const ten of Object.keys(NUT)) assert.ok(coPhim.has(ten), 'bảng nhắc lệnh không có phím: ' + ten);
  const thieu = Object.entries(NUT).flatMap(([ten, [nguon, ...cho]]) => cho.filter((c) => !nguon.includes(c)).map((c) => ten + ': ' + c));
  assert.deepEqual(thieu, []);
});

// FR-60 tiêu chí 1: phím trong mã (LENH, cũng là nguồn của màn Keyboard Shortcuts) và Phụ lục A của PRD gốc khớp nhau hai chiều.
// Phím chỉ có nghĩa trong một vùng (Shift+Enter của terminal, Space và mũi tên của Cây tệp, Cmd+V) không phải lệnh của Bảng lệnh nên không đòi có trong LENH.
test('FR-60 phím trong LENH và Phụ lục A khớp nhau hai chiều', () => {
  const dau = shell.indexOf('const LENH = ['), cuoi = shell.indexOf('\n  ];', dau);
  const TEN = { cmd: 'Cmd', shift: 'Shift', ctrl: 'Ctrl', alt: 'Option', bracketleft: '[', bracketright: ']', backspace: 'Backspace', tab: 'Tab', arrowleft: '←', arrowright: '→', comma: ',', slash: '/' };
  const THU = ['Cmd', 'Ctrl', 'Option', 'Shift'];
  const chuan = (k) => k.split(' ').map((c) => { const p = c.split('+'); return [...p.slice(0, -1).sort((x, y) => THU.indexOf(x) - THU.indexOf(y)), p.at(-1)].join('+'); }).join(' ');
  const doi = (p) => chuan(p.split(' ').map((c) => c.split('+').map((x) => TEN[x] || x.toUpperCase()).join('+')).join(' '));
  const ma = new Set([...shell.slice(dau, cuoi).matchAll(/\n\s+\['[^']+', '([^']+)'/g)].map((m) => doi(m[1])));
  const prd = doc('docs/prds/prd-cfm-devops-console-2026-11-06/prd.md');
  const a = prd.slice(prd.indexOf('## Phụ lục A'));
  const bang = a.slice(0, a.indexOf('\n## ') > 0 ? a.indexOf('\n## ') : undefined);
  const pl = new Set([...bang.matchAll(/(?:Cmd|Ctrl|Option|Shift)(?:\+(?:Cmd|Ctrl|Option|Shift|Backspace|Tab|Enter|[A-Z0-9\[\]↓←→,/]))+(?: Cmd\+[A-Z])?|\bF2\b/g)].map((m) => chuan(m[0])));
  const CHI_VUNG = new Set(['Shift+Enter', 'Cmd+↓', 'Cmd+V']);
  const thieuPl = [...ma].filter((k) => !pl.has(k));
  const thieuMa = [...pl].filter((k) => !ma.has(k) && !CHI_VUNG.has(k));
  assert.deepEqual(thieuPl, [], 'phím trong mã mà Phụ lục A không có');
  assert.deepEqual(thieuMa, [], 'phím trong Phụ lục A mà mã không có');
});

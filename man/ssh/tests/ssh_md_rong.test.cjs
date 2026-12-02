// AC-188 (FR-91, M-S13) ở màn Midnight: Preview Markdown (article.sh-md trong .sh-body) giãn hết bề ngang vùng tệp, không cột 820 px của prototype.
// Phần tĩnh: đọc luật của sh.css theo thứ tự nguồn, giá trị max-width cuối cùng của .sh-md (kể cả trong @media) phải là none, lề trong trái/phải còn.
// Bề ngang đo thật trên Chrome của Mac: man/ssh/tests/e2e_md_rong.sh (1280, 1920 px, ẩn Explorer).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const CSS = fs.readFileSync(path.join(__dirname, '..', 'trang', 'sh.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
// mọi khối trong cùng «selector{khai báo}» theo thứ tự nguồn; đầu @media nằm ngoài selector của luật con đầu tiên
const luat = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].split(',').map((x) => x.trim()), kb: m[2] }));
const khaiBao = (sel, prop) => luat.filter((l) => l.sel.includes(sel)).flatMap((l) => [...l.kb.matchAll(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'g'))].map((m) => m[1].trim()));

test('AC-188 Midnight: .sh-md không còn giới hạn bề ngang (max-width cuối cùng là none)', () => {
  const mw = khaiBao('.sh-md', 'max-width');
  assert.ok(mw.length, 'có khai báo max-width của .sh-md để đọc');
  assert.equal(mw[mw.length - 1], 'none', `max-width của .sh-md theo thứ tự nguồn: ${mw.join(' → ')}`);
  assert.deepEqual(khaiBao('.sh-md', 'width').filter((v) => !/^(auto|100%)$/.test(v)), [], 'không đặt width cố định thay cho max-width');
  assert.deepEqual(khaiBao('.sh-md', 'margin').filter((v) => /auto/.test(v)), [], 'không căn giữa một cột hẹp');
});

test('AC-188 Midnight: Preview giữ lề trong để dễ đọc', () => {
  const pad = khaiBao('.sh-md', 'padding');
  assert.ok(pad.length && /var\(--s-\d\)\s+var\(--s-\d\)/.test(pad[pad.length - 1]), `padding của .sh-md: ${pad.join(' → ')}`);
});

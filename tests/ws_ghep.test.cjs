// FR-131: mọi trang nối chung.js vào trước mã của mình trong cùng một <script>, nên trùng tên const, let là cả trang chết. Kiểm bằng cách biên dịch bản đã ghép.
const test = require('./go_122.cjs')(require('node:test'), [
  "trang cho: ghép với chung.js thì biên dịch được, không trùng tên",
  "trang jenkins: ghép với chung.js thì biên dịch được, không trùng tên",
  "trang git: ghép với chung.js thì biên dịch được, không trùng tên",
  "trang argo: ghép với chung.js thì biên dịch được, không trùng tên",
], "trang Midnight là ES module (phạm vi riêng), không thể trùng tên với chung.js; trang chỉ nạp chung.js bằng script thường");
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const G = path.join(__dirname, '..');
const doc = (t) => fs.readFileSync(path.join(G, t), 'utf8');
const CHUNG = doc('ui/chung.js'), CONG_CU = doc('ui/cong-cu.js');
const trang = (ten) => doc(`man/${ten}/trang/${ten}.html`).replace('__PAGE_JS__', () => doc(`man/${ten}/trang/${ten}.js`)).replace('__CONG_CU__', () => CONG_CU);
const NGUON = { ...Object.fromEntries(['cho', 'jenkins', 'git', 'argo'].map((t) => [t, trang(t)])), api: doc('man/api/trang/api.html'), 'cai-dat': doc('man/setup/trang/setup.html') };  // AC-392: trang Secrets 1.22 (secret.html, secret.js) gỡ; màn Midnight sm.js là ES module như bốn trang trên
for (const [ten, html] of Object.entries(NGUON))
  test(`trang ${ten}: ghép với chung.js thì biên dịch được, không trùng tên`, () => {
    assert.ok(html.includes('__CHUNG__'), 'trang nối chung.js');
    const cac = [...html.replace('__CHUNG__', () => CHUNG).matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1].replace(/__[A-Z_]+__/g, 'null'));
    assert.ok(cac.length);
    assert.doesNotThrow(() => new vm.Script(cac.join('\n;\n'), { filename: ten }));
  });

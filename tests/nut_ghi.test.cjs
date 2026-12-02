// FR-105: mọi nút chạy Đường ghi (đẩy secret, ghi tệp secret, trigger, duyệt build, duyệt và merge MR, gửi API cần xác nhận) ghi động từ, số lượng và đích lúc hộp xác nhận mở;
// không còn nút chỉ ghi Save, OK, Merge, Approve, Run trơn. Hộp của thao tác không hoàn tác được nói điều đó trước khi bấm.
// Rà nguồn thật: mỗi nút phải có một chỗ đặt textContent ghép số và đích. Ca chạy thật của Save N fields to file ở secret_trang.test.cjs.
const test = require('./go_122.cjs')(require('node:test'), [
  "FR-105 mọi nút Đường ghi đặt nhãn có động từ, số lượng và đích khi hộp xác nhận mở",
  "FR-105 thao tác không hoàn tác được nói điều đó trong hộp, trước khi bấm",
], "nhãn nút ghi của trang 1.22; Midnight: hộp JIG.guard, JIG.confirm, JIG.modal của từng màn, nhãn theo kiểm kê mục B");
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const doc = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const NUT = [
  ['man/jenkins/trang/jenkins.js', 'xn-nut', /\$\('#xn-nut'\)\.textContent='Trigger '\+k\.muc\.length\+\(k\.muc\.length===1\?' build':' builds'\)\+' on '\+k\.env/],
  ['man/jenkins/trang/jenkins.js', 'dy-xn-nut (một build)', /\$\('#dy-xn-nut'\)\.textContent=h==='proceed'\?\(gap\?'Approve anyway \(secret missing on '\+b\.env\+'\)':'Approve 1 build on '\+b\.env\):'Reject build '\+b\.repo\+' #'\+b\.so\+' on '\+b\.env/],
  ['man/jenkins/trang/jenkins.js', 'dy-xn-nut (nhiều build)', /\$\('#dy-xn-nut'\)\.textContent='Approve '\+\(ds\.length>1\?ds\.length\+' builds':'1 build'\)/],
  ['man/git/trang/git.js', 'mr-gop-nut', /\$\('#mr-gop-nut'\)\.textContent=ds\.length>1\?'Merge '\+ds\.length\+' MRs':'Merge 1 MR'/],
  ['man/git/trang/git.js', 'mr-xn-nut', /\$\('#mr-xn-nut'\)\.textContent='Approve '\+\(ds\.length>1\?ds\.length\+' MRs':'1 MR'\)/],
  ['man/secret/trang/secret.js', 'dn-nut', /\$\('#dn-nut'\)\.textContent=n\?'Save '\+n\+/],
  ['man/secret/trang/secret.js', 'dy-nut', /\$\('#dy-nut'\)\.textContent=n&&dyEnv\?'Push '\+n\+\(n===1\?' key':' keys'\)\+' to '\+dyEnv/],
  ['man/api/trang/api.html', 'ap-gui', /\$\('#ap-gui'\)\.textContent='Send '\+\$\('#ap-pp'\)\.value\+' to '\+env/],
  ['man/api/trang/api.html', 'lg-xn-nut', /\$\('#lg-xn-nut'\)\.textContent='Run '\+ids\.length\+/],
];
test('FR-105 mọi nút Đường ghi đặt nhãn có động từ, số lượng và đích khi hộp xác nhận mở', () => {
  const thieu = NUT.filter(([f, , m]) => !m.test(doc(f))).map(([f, id]) => f + ' ' + id);
  assert.deepEqual(thieu, []);
});
test('FR-105 thao tác không hoàn tác được nói điều đó trong hộp, trước khi bấm', () => {
  const j = doc('man/jenkins/trang/jenkins.js'), g = doc('man/git/trang/git.js'), s = doc('man/secret/trang/secret.js'), sh = doc('shell.html');
  assert.ok(j.includes('This cannot be undone. The plan expires in 10 minutes.'), 'Trigger');
  assert.equal((j.match(/Jenkins cannot undo this/g) || []).length, 2, 'Approve/Reject build');
  assert.equal((g.match(/A merge cannot be undone\./g) || []).length, 2, 'Merge một và nhiều MR');
  assert.ok(s.includes('Values on AWS are replaced by the values in the file. Jig cannot undo this.'), 'Push to AWS');
  assert.ok(sh.includes('This cannot be undone'), 'xoá tệp trên Host');
});

// Bước Ghép đợt Jig Midnight (30/11): test của trang 1.22 mà trang đó đã dựng lại theo prototype (man/<màn>/trang là ES module mới).
// Phép thử nhắm DOM, tên hàm, chuỗi mã của trang 1.22 không còn đối tượng để thử; hành vi tương ứng của màn Midnight nằm ở man/<màn>/tests.
// Thay vì xoá, test được đánh dấu skip có lý do để ai đọc cũng thấy (node --test in «# SKIP …»); danh sách chỉ được bớt.
// Dùng: const test = require('./go_122.cjs')(require('node:test'), [/^tên test/, …], 'lý do, test thay thế');
module.exports = (goc, ds, lyDo) => {
  const go = (ten) => ds.some((r) => (r instanceof RegExp ? r.test(ten) : ten === r));
  const f = (ten, ...a) => (go(String(ten)) ? goc.skip(`${ten} [gỡ ở bước Ghép: ${lyDo}]`, ...a) : goc(ten, ...a));
  for (const k of ['before', 'after', 'beforeEach', 'afterEach', 'describe', 'it', 'mock', 'skip', 'todo', 'only']) if (goc[k]) f[k] = goc[k];
  return f;
};

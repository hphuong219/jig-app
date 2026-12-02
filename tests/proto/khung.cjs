// Trạng thái của khung cho tests/proto/chay.cjs (PRD §8: rail, topbar, palette, toast, PROD, Switch workspace).
// Mỗi hàm đưa trang về cùng trạng thái ở hai bên; ben là 'proto' hay 'app'.
module.exports = {
  // Bảng lệnh: ⌘⇧P như người dùng (cả hai bên bắt metaKey + shiftKey + P)
  async palette(page) { await page.keyboard.press('Meta+Shift+KeyP'); await page.waitForTimeout(400); },
  // Ô workspace: prototype mở hộp Switch workspace, Jig mở menu workspace trong popover (M-K2). Jig chỉ có ô khi đã có workspace (SM-WC1)
  async ws(page) { const b = page.locator('.rail-ws'); if (await b.count()) await b.first().click(); await page.waitForTimeout(400); },
  // Toast: cùng một câu qua JIG.toast (prototype app.js; Jig: shell nạp ui/jig.js nên có window.JIG)
  async toast(page) { await page.evaluate(() => window.JIG && window.JIG.toast('Copied: <code>probe</code>', 'ok')); await page.waitForTimeout(450); },
  // PROD (PRD §8 Khung): viền PROD của khung khi màn đang ở env PROD. Mượn trạng thái jk-prod của Waiting (workspace CFM có PROD; bên app
  // man/cho/tests/trang_thai.cjs trả dữ liệu mẫu của prototype qua page.route), rồi probe so khung (viền PROD, topbar, rail) như mọi trạng thái khung
  async prod(page, ben) {
    if (ben === 'proto') await page.evaluate(() => { location.hash = 'cho'; }); else await page.click('.rail-item[data-id=cho]');
    await page.waitForTimeout(900);
    await require(require('node:path').join(__dirname, '..', '..', 'man', 'cho', 'tests', 'trang_thai.cjs'))['jk-prod'](page, ben);
  },
  // Rail: rê chuột lên Jenkins (tooltip data-tip, icon nhấc)
  async rail(page) { await page.hover('.rail-item[data-id=jenkins]'); await page.waitForTimeout(300); },
};

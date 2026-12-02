// Giữ theme cho kịch bản e2e nối Chrome 9222 của Mac. Chrome này dùng chung giữa các agent: một kết nối CDP khác đóng lại là page mất
// giả lập colorScheme của context và theo theme của Mac (đo 26/11, Mac đang Dark), nên phép so màu lấy giá trị theme sáng sẽ đỏ thất thường.
//   const th = giuTheme(p, 'light');  await th.dam();  // ngay trước mỗi phép so màu hay ảnh chụp: kiểm matchMedia, sai thì đặt lại rồi kiểm lại
//   await th.doi('dark');  // cố ý đổi theme (ảnh tối): không tính là đặt lại
//   th.lan, th.lanFocus    // số lần phải đặt lại theme, và giả lập focus, vì page đã mất chúng
// Kết nối khác đóng còn làm page mất giả lập focus (document.hasFocus() thành false, ô nhập mất focus và đóng theo blur): dam() đặt lại cả cái đó.
//   await th.quay(cdp)     // E2E_QUAY=1: mở rồi đóng một kết nối CDP thứ hai, như agent khác chạy xong; trả true nếu page đã mất giả lập, null nếu không bật
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
function giuTheme(p, mau) {
  const th = {
    mau,
    lan: 0,
    lanFocus: 0,
    cdp: null,
    dung: () => p.evaluate((m) => matchMedia(`(prefers-color-scheme: ${m})`).matches, th.mau).catch(() => false),
    async dam() {
      if (!(await p.evaluate(() => document.hasFocus()).catch(() => true))) {
        th.lanFocus++;
        th.cdp = th.cdp || (await p.context().newCDPSession(p));
        await th.cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
        await ngu(50);
      }
      for (let i = 0; i < 5; i++) {
        if (await th.dung()) return true;
        th.lan++;
        await p.emulateMedia({ colorScheme: th.mau });
        await ngu(50);
      }
      return th.dung();
    },
    async doi(moi) {
      th.mau = moi;
      await p.emulateMedia({ colorScheme: moi });
      return th.dam();
    },
    async quay(cdp = 'http://127.0.0.1:9222') {
      if (process.env.E2E_QUAY !== '1') return null;
      const b2 = await chromium.connectOverCDP(cdp);
      await b2.close();
      await ngu(300);
      return !(await th.dung());
    },
  };
  return th;
}
module.exports = { giuTheme };

// Đăng nhập Argo trên WKWebView thật: bấm nút ở Setup, tin nhắn tới app, cửa sổ đi qua /auth/login của Argo giả, cookie HttpOnly chia mảnh về cầu thử.
// Chạy qua tests/e2e_cai_dat.sh, không bao giờ trỏ cầu thật. wk-argo <cầu thử> <Argo giả>. Mọi cửa sổ nằm ngoài màn hình, không cướp phím.
import Cocoa
import WebKit
let CAU = URL(string: CommandLine.arguments[1])!, ARGO = URL(string: CommandLine.arguments[2])!, GIA = CommandLine.arguments[3], PY = CommandLine.arguments[4], TOKEN = CommandLine.arguments[5], KHOA = CommandLine.arguments[6]
final class D: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
  var win: NSWindow!, web: WKWebView!, argo: DangNhapArgo?, chrome: ArgoChrome?, nhan = 0
  func ket(_ dung: Bool, _ s: String) { print((dung ? "ok   " : "HONG ") + "AC-76 " + s); if !dung { exit(1) } }
  func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
    nhan += 1
    ket(m.frameInfo.securityOrigin.host == CAU.host, "nút Setup gửi tin nhắn từ đúng nguồn")
    argo = DangNhapArgo(goc: ARGO, cau: CAU, an: true) { [weak self] loi in
      guard let s = self else { return }
      s.ket(loi == nil, "cửa sổ đóng sau khi cầu nhận token \(loi ?? "")")
      var r = URLRequest(url: CAU.appendingPathComponent("argo/trang-thai")); r.cachePolicy = .reloadIgnoringLocalCacheData
      URLSession.shared.dataTask(with: r) { d, _, _ in
        let k = d.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
        DispatchQueue.main.async { s.ket(((k?["con_phut"] as? Int) ?? 0) > 0, "cầu báo đã đăng nhập sau khi ghép đủ mảnh cookie"); s.chromeBiTuChoi() }
      }.resume()
    }
    argo?.mo()
  }
  func py(_ pha: String) { let p = Process(); p.executableURL = URL(fileURLWithPath: "/opt/homebrew/bin/python3"); p.arguments = [PY, GIA, pha]; try? p.run(); p.waitUntilExit() }
  func ket2(_ dung: Bool, _ s: String) { print((dung ? "ok   " : "HONG ") + "AC-80 " + s); if !dung { exit(1) } }
  // Hồ sơ Chrome giả: chỉ thư mục thử, Keychain giả. Không bao giờ chạm Chrome và Keychain thật.
  func chromeBiTuChoi() {
    py("dau")
    chrome = ArgoChrome(goc: ARGO, cau: CAU, thuMuc: GIA, han: 20, matKhau: { nil }, moTab: { _ in true }) { [weak self] loi in
      self?.ket2(loi?.contains("Chrome Safe Storage") == true, "từ chối Keychain thì báo rõ, không lưu gì")
      self?.chromeDung()
    }
    chrome?.mo()
  }
  func chromeDung() {
    try? FileManager.default.removeItem(atPath: TOKEN)
    py("dau")
    var xin = 0, url = ""
    chrome = ArgoChrome(goc: ARGO, cau: CAU, thuMuc: GIA, han: 25, matKhau: { xin += 1; return "gia-safe-storage" }, moTab: { u in
      url = u.absoluteString
      DispatchQueue.main.asyncAfter(deadline: .now() + 3) { self.py("xong") }  // người dùng đăng nhập xong trong Chrome
      return true
    }) { [weak self] loi in
      guard let s = self else { return }
      let mong = (try? String(contentsOfFile: GIA + "/mong.txt", encoding: .utf8)) ?? "?", co = FileManager.default.contents(atPath: TOKEN).flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] }?["ARGO_NONPROD_TOKEN"] as? String ?? ""  // FR-100: token ở kho Keychain thử
      s.ket2(loi == nil, "cầu nhận token từ hồ sơ Chrome \(loi ?? "")")
      s.ket2(url.contains("/auth/login"), "mở tab qua /auth/login của Argo, không qua localhost:8085")
      s.ket2(co == mong, "đúng token của hồ sơ máy đang chọn: bỏ qua hồ sơ khác, cookie hết hạn và host khác, ghép đủ mảnh")
      s.ket2(xin == 1, "chỉ xin Keychain một lần")
      s.datLai()
    }
    chrome?.mo()
  }
  func coMa(_ xong: @escaping (Bool) -> Void) {
    URLSession.shared.dataTask(with: URLRequest(url: CAU.appendingPathComponent("cai-dat/trang-thai"), cachePolicy: .reloadIgnoringLocalCacheData)) { d, _, _ in
      let k = d.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
      DispatchQueue.main.async { xong(k?["ma"] as? Bool == true) }
    }.resume()
  }
  func ket3(_ dung: Bool, _ s: String) { print((dung ? "ok   " : "HONG ") + "AC-82 " + s); if !dung { exit(1) } }
  // Đặt lại mã: Touch ID giả. Trang không có khoá thì cầu từ chối.
  func datLai() {
    coMa { co in
      self.ket3(co, "trước khi đặt lại, mã đang đặt")
      var r = URLRequest(url: CAU.appendingPathComponent("cai-dat/ma/dat-lai")); r.httpMethod = "POST"
      r.setValue("application/json", forHTTPHeaderField: "Content-Type"); r.setValue("http://\(CAU.host!):\(CAU.port!)", forHTTPHeaderField: "Origin"); r.httpBody = Data("{}".utf8)
      URLSession.shared.dataTask(with: r) { _, _, _ in DispatchQueue.main.async {
        self.coMa { con in
          self.ket3(con, "gọi thẳng không kèm khoá của app thì không đặt lại được")
          datLaiMa(cau: CAU, tepKhoa: KHOA, xacThuc: { $0(false) }) { loi in
            self.coMa { con2 in
              self.ket3(loi == "" && con2, "huỷ Touch ID thì mã giữ nguyên, không báo lỗi")
              datLaiMa(cau: CAU, tepKhoa: KHOA, xacThuc: { $0(true) }) { loi2 in
                self.coMa { con3 in self.ket3(loi2 == nil && !con3, "xác nhận xong thì mã được xoá, Setup cho đặt mã mới \(loi2 ?? "")"); exit(0) }
              }
            }
          }
        }
      } }.resume()
    }
  }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 1) { w.evaluateJavaScript("document.querySelector('#n-argo').click()") }
  }
  func applicationDidFinishLaunching(_ n: Notification) {
    let cfg = WKWebViewConfiguration(); cfg.websiteDataStore = .nonPersistent()
    cfg.userContentController.add(self, name: "argoDangNhap")
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: 900, height: 700), configuration: cfg); web.navigationDelegate = self
    win = NSWindow(contentRect: NSRect(x: -4000, y: -4000, width: 900, height: 700), styleMask: [.borderless], backing: .buffered, defer: false)
    win.contentView = web; win.setFrameOrigin(NSPoint(x: -4000, y: -4000)); win.orderBack(nil)
    web.load(URLRequest(url: CAU.appendingPathComponent("cai-dat")))
    DispatchQueue.main.asyncAfter(deadline: .now() + 90) { print("HONG AC-76 het gio, tin nhan=\(self.nhan)"); exit(1) }
  }
}
@main
struct Chay {
  static func main() {
    if CAU.port == 8301 { print("HONG dang tro cau that"); exit(2) }
    let app = NSApplication.shared
    app.setActivationPolicy(.prohibited)
    let d = D(); app.delegate = d; app.run()
  }
}

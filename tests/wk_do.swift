// Đo trên WebKit thật: WKWebView ẩn ngoài màn hình, nạp đúng hai script của app ở atDocumentEnd như main.swift.
// Dựng: swiftc -swift-version 5 -framework Cocoa -framework WebKit tests/wk_do.swift -o wk. Đổi theme lúc đang chạy: ./wk <cầu thử> <mã> 1280 800 dark < tests/wk_theme.txt.
// Cửa sổ khuất thì WebKit ngừng requestAnimationFrame, terminal và lề số dòng của trình soạn không vẽ: phải tắt phát hiện che khuất mới chụp đúng.
// wk <url> <src> <rộng> <cao> <light|dark>, kịch bản từ stdin theo dòng:
//   js <biểu thức, trang chính> | tjs <biểu thức, khung ttyd cuối cùng> | ngu <ms> | chup <tệp png> | theme <light|dark> | co <rộng> <cao> | het
import Cocoa
import WebKit
let A = CommandLine.arguments
let URL_ = A[1], SRC = A[2], W = Double(A[3])!, H = Double(A[4])!, CHE = A[5]
final class D: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
  var win: NSWindow!, web: WKWebView!, buoc: [String] = [], i = 0, ttyd: WKFrameInfo?
  func dat(_ t: String) { let a = NSAppearance(named: t == "dark" ? .darkAqua : .aqua); web.appearance = a; win.appearance = a }
  func applicationDidFinishLaunching(_ n: Notification) {
    let cfg = WKWebViewConfiguration(); cfg.websiteDataStore = .nonPersistent()
    for f in ["terminal_ime", "phim"] { let js = try! String(contentsOfFile: "\(SRC)/app/\(f).js", encoding: .utf8)
      cfg.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: false)) }
    cfg.preferences.setValue(false, forKey: "hiddenPageDOMTimerThrottlingEnabled"); cfg.preferences.setValue(false, forKey: "pageVisibilityBasedProcessSuppressionEnabled")
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: W, height: H), configuration: cfg); web.navigationDelegate = self; web.uiDelegate = self
    web.setValue(false, forKey: "windowOcclusionDetectionEnabled")
    win = NSWindow(contentRect: NSRect(x: -4000, y: -4000, width: W, height: H), styleMask: [.borderless], backing: .buffered, defer: false)
    win.contentView = web; win.setFrameOrigin(NSPoint(x: -4000, y: -4000)); win.orderBack(nil); dat(CHE)
    buoc = String(data: FileHandle.standardInput.readDataToEndOfFile(), encoding: .utf8)!.split(separator: "\n").map(String.init)
    web.load(URLRequest(url: URL(string: URL_ + "#ssh")!))
    DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { self.tiep() }
    DispatchQueue.main.asyncAfter(deadline: .now() + 120) { print("HET GIO"); exit(3) }
  }
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void) {
    if let f = a.targetFrame, !f.isMainFrame, let p = a.request.url?.port, p != Int(URL(string: URL_)!.port ?? 0) { ttyd = f }
    h(.allow)
  }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {}
  func tiep() {
    guard i < buoc.count else { exit(0) }
    let d = buoc[i]; i += 1
    let p = d.split(separator: " ", maxSplits: 1).map(String.init), lenh = p[0], x = p.count > 1 ? p[1] : ""
    switch lenh {
    case "ngu": DispatchQueue.main.asyncAfter(deadline: .now() + Double(x)! / 1000) { self.tiep() }
    case "js": web.evaluateJavaScript(x) { v, e in print("js =", v ?? "nil", e.map { "\($0)" } ?? ""); fflush(stdout); self.tiep() }
    case "tjs":
      guard let f = ttyd else { print("tjs = chua co khung ttyd"); return tiep() }
      web.evaluateJavaScript(x, in: f, in: .page) { r in
        switch r { case .success(let v): print("tjs =", v ?? "nil"); case .failure(let e): print("tjs loi", e) }
        fflush(stdout); self.tiep() }
    case "theme": dat(x); tiep()
    case "co":
      let q = x.split(separator: " ").map { Double($0)! }
      win.setContentSize(NSSize(width: q[0], height: q[1])); win.setFrameOrigin(NSPoint(x: -4000, y: -4000)); web.frame = NSRect(x: 0, y: 0, width: q[0], height: q[1]); tiep()
    case "chup":
      web.takeSnapshot(with: nil) { im, e in
        if let im = im, let t = im.tiffRepresentation, let b = NSBitmapImageRep(data: t), let png = b.representation(using: .png, properties: [:]) {
          try? png.write(to: URL(fileURLWithPath: x)); print("chup", x, b.pixelsWide, b.pixelsHigh)
        } else { print("chup loi", e ?? "") }
        fflush(stdout); self.tiep() }
    default: exit(0)
    }
  }
}
let a = NSApplication.shared; a.setActivationPolicy(.prohibited); let d = D(); a.delegate = d; a.run()

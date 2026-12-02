// Bộ lái WKWebView của tests/e2e_ws_wk.sh (W18-9, W19-8). Cửa sổ key ngoài màn hình, kho dữ liệu không bền: «mo» dựng WKWebView mới trên cùng kho,
// tức là mở lại app (sessionStorage mới, localStorage còn). Nạp app/phim.js ở atDocumentEnd như main.swift, <kb.js> ở atDocumentStart của khung chính.
// Dựng (e2e_ws_wk.sh): chép thành main.swift, ghép đoạn tab-moi-nut của app/main.swift, swiftc -framework Cocoa -framework WebKit main.swift app.swift
// Chạy: ./wk <url> <src> <kb.js> <thư mục cờ> < kịch bản. Kịch bản theo dòng:
//   mo <url> | tai | cho <biểu thức, chờ tới khi đúng, 25 s> | chay <biểu thức Promise trả mảng dòng ok/HONG> | js <biểu thức> | ghi <tệp> <biểu thức trả chuỗi>
//   bam <biểu thức trả [x, y] theo px CSS> | phim <xuong|len|esc|enter|tab> | hoi <co|khong> (trả lời confirm) | co <cờ> | bo <cờ> | kiemmac <AC> <chữ đầu báo Mac>
//   zoom <số> | kich <rộng> <cao> | theme <light|dark> | chup <png> | ngu <ms> | het
import Cocoa
import WebKit
let A = CommandLine.arguments
let SRC = A[2], KB = A[3], CO = A[4]
final class Win: NSWindow { override var canBecomeKey: Bool { true }; override var canBecomeMain: Bool { true }; override var isKeyWindow: Bool { true }; override var isMainWindow: Bool { true } }
func ra(_ s: String) { print(s); fflush(stdout) }
final class D: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
  var win: Win!, web: WKWebView?, cfg: WKWebViewConfiguration!, buoc: [String] = [], i = 0, dongY = true, mac: [String] = [], choNap = false, rong = 1280.0, cao = 800.0, theme = "light", luot = 0
  func applicationDidFinishLaunching(_ n: Notification) {
    cfg = WKWebViewConfiguration(); cfg.websiteDataStore = .nonPersistent()
    let kb = try! String(contentsOfFile: KB, encoding: .utf8), phim = try! String(contentsOfFile: "\(SRC)/app/phim.js", encoding: .utf8)
    cfg.userContentController.addUserScript(WKUserScript(source: kb, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    cfg.userContentController.addUserScript(WKUserScript(source: phim, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
    cfg.userContentController.add(self, name: "baoMac"); cfg.userContentController.add(self, name: "soDock")
    cfg.preferences.setValue(false, forKey: "hiddenPageDOMTimerThrottlingEnabled"); cfg.preferences.setValue(false, forKey: "pageVisibilityBasedProcessSuppressionEnabled")
    win = Win(contentRect: NSRect(x: -4000, y: -4000, width: rong, height: cao), styleMask: [.borderless], backing: .buffered, defer: false)
    win.setFrameOrigin(NSPoint(x: -4000, y: -4000)); win.makeKeyAndOrderFront(nil)
    buoc = String(data: FileHandle.standardInput.readDataToEndOfFile(), encoding: .utf8)!.split(separator: "\n").map(String.init)
    DispatchQueue.main.asyncAfter(deadline: .now() + 900) { ra("HET GIO"); exit(3) }
    tiep()
  }
  func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
    if m.name == "baoMac", let d = m.body as? [String: Any] { let t = "\(d["t"] ?? "")"; mac.append(t); ra("MAC \(t) | \(d["b"] ?? "")") } else if m.name == "soDock" { ra("DOCK \(m.body)") }
  }
  func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping (Bool) -> Void) { ra("HOI \(m)"); h(dongY) }
  func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping () -> Void) { ra("ALERT \(m)"); h() }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { if choNap { choNap = false; DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { self.tiep() } } }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { ra("HONG AC-198 không nạp được: \(e.localizedDescription)"); exit(4) }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { ra("HONG AC-198 tiến trình trang chết"); exit(5) }
  func moMoi(_ u: String) {
    if let w = web { w.navigationDelegate = nil; w.uiDelegate = nil; w.stopLoading(); w.removeFromSuperview() }
    let w = WKWebView(frame: NSRect(x: 0, y: 0, width: rong, height: cao), configuration: cfg); web = w
    w.navigationDelegate = self; w.uiDelegate = self; w.autoresizingMask = [.width, .height]; w.setValue(false, forKey: "windowOcclusionDetectionEnabled")
    win.contentView = w; win.makeFirstResponder(w); dat(theme); choNap = true; hanNap()
    w.load(URLRequest(url: URL(string: u)!))
  }
  func hanNap() { luot += 1; let l = luot; DispatchQueue.main.asyncAfter(deadline: .now() + 30) { if self.choNap && self.luot == l { ra("HONG AC-198 trang không nạp xong trong 30 s"); exit(4) } } }
  func dat(_ t: String) { theme = t; let a = NSAppearance(named: t == "dark" ? .darkAqua : .aqua); web?.appearance = a; win.appearance = a }
  func kich(_ w: Double, _ h: Double) { rong = w; cao = h; win.setContentSize(NSSize(width: w, height: h)); win.setFrameOrigin(NSPoint(x: -4000, y: -4000)); web?.frame = NSRect(x: 0, y: 0, width: w, height: h) }
  func sau(_ giay: Double) { DispatchQueue.main.asyncAfter(deadline: .now() + giay) { self.tiep() } }
  // Biểu thức (có thể là Promise) chạy trong trang, trả về chuỗi JSON để không phụ thuộc cách WebKit đổi kiểu
  func goi(_ x: String, _ xong: @escaping (Any?, String?) -> Void) {
    web!.callAsyncJavaScript("const r = await (\(x)); return JSON.stringify(r === undefined ? null : r)", arguments: [:], in: nil, in: .page) { k in
      switch k {
      case .success(let v):
        let s = (v as? String) ?? "null"
        xong(try? JSONSerialization.jsonObject(with: s.data(using: .utf8)!, options: [.fragmentsAllowed]), nil)
      case .failure(let e): xong(nil, String(describing: (e as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? e))
      }
    }
  }
  func cho(_ x: String, _ con: Int) {
    goi(x) { v, e in
      if let b = v as? Bool, b { return self.tiep() }
      if con <= 0 { ra("HONG AC-198 chờ mãi không đúng: \(x) \(e ?? "\(v ?? "nil")")"); return self.tiep() }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { self.cho(x, con - 1) }
    }
  }
  func bam(_ p: NSPoint) {
    for t in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
      if let e = NSEvent.mouseEvent(with: t, location: p, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: t == .leftMouseDown ? 1 : 0) {
        if t == .leftMouseDown { web!.mouseDown(with: e) } else { web!.mouseUp(with: e) }
      }
    }
  }
  func phim(_ s: String, _ kc: UInt16, _ f: NSEvent.ModifierFlags) {
    for t in [NSEvent.EventType.keyDown, .keyUp] {
      if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, characters: s, charactersIgnoringModifiers: s, isARepeat: false, keyCode: kc) { win.sendEvent(e) }
    }
  }
  func tiep() {
    guard i < buoc.count else { exit(0) }
    let d = buoc[i]; i += 1
    let p = d.split(separator: " ", maxSplits: 1).map(String.init), lenh = p[0], x = p.count > 1 ? p[1] : ""
    switch lenh {
    case "mo": moMoi(x)
    case "tai": choNap = true; hanNap(); web!.reload()
    case "cho": cho(x, 100)
    case "chay":
      goi(x) { v, e in
        if let l = v as? [Any] { for s in l { ra("\(s)") } } else { ra("HONG AC-198 kịch bản \(x) hỏng: \(e ?? "\(v ?? "nil")")") }
        self.tiep()
      }
    case "js": goi(x) { v, e in ra("js = \(v ?? "nil") \(e ?? "")"); self.tiep() }
    case "ghi":
      let q = x.split(separator: " ", maxSplits: 1).map(String.init)
      goi(q[1]) { v, e in
        if let s = v as? String { try? s.write(toFile: q[0], atomically: true, encoding: .utf8); ra("ghi \(q[0]) \(s.count)") } else { ra("HONG SM-WC1 không chụp được DOM: \(e ?? "\(v ?? "nil")")") }
        self.tiep()
      }
    case "bam":
      goi(x) { v, e in
        guard let q = v as? [Any], q.count == 2, let a = (q[0] as? NSNumber)?.doubleValue, let b = (q[1] as? NSNumber)?.doubleValue else { ra("HONG AC-198 không có chỗ bấm: \(x) \(e ?? "")"); return self.tiep() }
        let z = Double(self.web!.pageZoom); self.bam(NSPoint(x: a * z, y: self.cao - b * z)); self.sau(0.2)
      }
    case "phim":
      let bang: [String: (String, UInt16, NSEvent.ModifierFlags)] = ["xuong": (String(UnicodeScalar(0xF701)!), 125, [.numericPad, .function]), "len": (String(UnicodeScalar(0xF700)!), 126, [.numericPad, .function]), "esc": ("\u{1b}", 53, []), "enter": ("\r", 36, []), "tab": ("\t", 48, [])]
      if let k = bang[x] { phim(k.0, k.1, k.2) }
      sau(0.25)
    case "hoi": dongY = x == "co"; tiep()
    case "co": FileManager.default.createFile(atPath: "\(CO)/\(x)", contents: nil); tiep()
    case "bo": try? FileManager.default.removeItem(atPath: "\(CO)/\(x)"); tiep()
    case "kiemmac":
      let q = x.split(separator: " ", maxSplits: 1).map(String.init), n = mac.filter { $0 == q[1] }.count
      ra("\(n == 1 ? "ok  " : "HONG") \(q[0]) báo Mac «\(q[1])» đúng một lần\(n == 1 ? "" : "  (\(n) lần; đã nhận \(mac))")"); tiep()
    case "zoom": web!.pageZoom = CGFloat(Double(x)!); sau(0.3)
    case "kich": let q = x.split(separator: " ").map { Double($0)! }; kich(q[0], q[1]); sau(0.3)
    case "theme": dat(x); sau(0.4)
    case "chup":
      web!.takeSnapshot(with: nil) { im, _ in
        if let im = im, let t = im.tiffRepresentation, let b = NSBitmapImageRep(data: t), let png = b.representation(using: .png, properties: [:]) { try? png.write(to: URL(fileURLWithPath: x)); ra("chup \(x)") }
        self.tiep()
      }
    case "ngu": sau(Double(x)! / 1000)
    default: exit(0)
    }
  }
}
batTabMoiNut()
let a = NSApplication.shared; a.setActivationPolicy(.prohibited); let d = D(); a.delegate = d; a.run()

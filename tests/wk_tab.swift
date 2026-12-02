// FR-58: đo phím Tab trên WebKit thật. Cửa sổ key ngoài màn hình, phím là NSEvent gửi vào cửa sổ như phím thật (JS không giả được Tab làm đổi focus).
// Nạp app/phim.js ở atDocumentEnd như main.swift; tệp <gia.js> (dữ liệu giả cho trang) chạy ở atDocumentStart, trước script của trang.
// Dựng (tests/e2e_tab_wk.sh): chép thành main.swift, ghép đoạn tab-moi-nut của app/main.swift, swiftc -framework Cocoa -framework WebKit main.swift app.swift
// Chạy: ./wk-tab <url> <src> <gia.js> [-AppleKeyboardUIMode 0] < kịch bản. Kịch bản theo dòng:
//   js <biểu thức> | tab [n] | stab | space | cmd <chữ> <keyCode> [shift] | mui <trai|phai> | ngu <ms> | theme <light|dark> | chup <png> | het
//   tab/stab/space in một dòng "focus = <mô tả phần tử đang focus>" sau mỗi phím.
import Cocoa
import WebKit
let A = CommandLine.arguments
let URL_ = A[1], SRC = A[2], GIA = A[3]
// App bị cấm kích hoạt (.prohibited, không giành bàn phím của Mac) nên cửa sổ không thật là key: WebKit coi trang không active, :focus và :focus-visible
// không khớp. WK_KEY=1 thì giả key như wk_ws.swift (e2e_tab_wk đo viền focus); không đặt thì như cũ cho các e2e khác.
let KEY_GIA = ProcessInfo.processInfo.environment["WK_KEY"] == "1"
final class Win: NSWindow { override var canBecomeKey: Bool { true }; override var canBecomeMain: Bool { true }; override var isKeyWindow: Bool { KEY_GIA || super.isKeyWindow }; override var isMainWindow: Bool { KEY_GIA || super.isMainWindow } }
let MO_TA = "(()=>{const a=document.activeElement;if(!a||a===document.body)return 'body';const t=a.tagName.toLowerCase();return t+(a.id?'#'+a.id:'')+(a.type&&t==='input'?'['+a.type+']':'')+'|'+(a.getAttribute('aria-label')||a.textContent||a.value||'').trim().slice(0,40)})()"
final class D: NSObject, NSApplicationDelegate, WKNavigationDelegate {
  var win: Win!, web: WKWebView!, buoc: [String] = [], i = 0
  func applicationDidFinishLaunching(_ n: Notification) {
    let cfg = WKWebViewConfiguration(); cfg.websiteDataStore = .nonPersistent()
    let gia = try! String(contentsOfFile: GIA, encoding: .utf8)
    cfg.userContentController.addUserScript(WKUserScript(source: gia, injectionTime: .atDocumentStart, forMainFrameOnly: ProcessInfo.processInfo.environment["WK_GIA_KHUNG"] != "1"))  // FR-126: e2e qua shell thì giả ở mọi khung
    let phim = try! String(contentsOfFile: "\(SRC)/app/phim.js", encoding: .utf8)
    cfg.userContentController.addUserScript(WKUserScript(source: phim, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
    cfg.preferences.setValue(false, forKey: "hiddenPageDOMTimerThrottlingEnabled")
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: cfg); web.navigationDelegate = self
    web.setValue(false, forKey: "windowOcclusionDetectionEnabled")
    win = Win(contentRect: NSRect(x: -4000, y: -4000, width: 1280, height: 800), styleMask: [.titled], backing: .buffered, defer: false)
    win.contentView = web; win.setFrameOrigin(NSPoint(x: -4000, y: -4000)); win.makeKeyAndOrderFront(nil); win.makeFirstResponder(web)
    print("keyboardUI full =", NSApp.isFullKeyboardAccessEnabled); fflush(stdout)
    buoc = String(data: FileHandle.standardInput.readDataToEndOfFile(), encoding: .utf8)!.split(separator: "\n").map(String.init)
    web.load(URLRequest(url: URL(string: URL_)!))
    DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { self.tiep() }
    DispatchQueue.main.asyncAfter(deadline: .now() + 120) { print("HET GIO"); exit(3) }
  }
  func phim(_ s: String, _ kc: UInt16, _ f: NSEvent.ModifierFlags = []) {
    for t in [NSEvent.EventType.keyDown, .keyUp] {
      if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, characters: s, charactersIgnoringModifiers: s, isARepeat: false, keyCode: kc) { win.sendEvent(e) }
    }
  }
  func baoFocus(_ con: Int, _ lam: @escaping () -> Void) {
    guard con > 0 else { return tiep() }
    lam()
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) {
      self.web.evaluateJavaScript(MO_TA) { v, _ in print("focus =", v ?? "nil"); fflush(stdout); self.baoFocus(con - 1, lam) }
    }
  }
  func tiep() {
    guard i < buoc.count else { exit(0) }
    let d = buoc[i]; i += 1
    let p = d.split(separator: " ", maxSplits: 1).map(String.init), lenh = p[0], x = p.count > 1 ? p[1] : ""
    switch lenh {
    case "ngu": DispatchQueue.main.asyncAfter(deadline: .now() + Double(x)! / 1000) { self.tiep() }
    case "js": web.evaluateJavaScript(x) { v, e in print("js =", v ?? "nil", e.map { "\($0)" } ?? ""); fflush(stdout); self.tiep() }
    case "tab": baoFocus(Int(x) ?? 1) { self.phim("\t", 48) }
    case "stab": baoFocus(1) { self.phim("\u{19}", 48, .shift) }
    case "space": baoFocus(1) { self.phim(" ", 49) }
    case "mui": let p = x == "trai"; baoFocus(1) { self.phim(String(UnicodeScalar(p ? 0xF702 : 0xF703)!), p ? 123 : 124, [.numericPad, .function]) }
    case "cmd": let q = x.split(separator: " ").map(String.init); baoFocus(1) { self.phim(q[0], UInt16(q[1])!, q.count > 2 ? [.command, .shift] : [.command]) }
    case "theme": let a = NSAppearance(named: x == "dark" ? .darkAqua : .aqua); web.appearance = a; win.appearance = a; DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { self.tiep() }
    case "chup":
      web.takeSnapshot(with: nil) { im, _ in
        if let im = im, let t = im.tiffRepresentation, let b = NSBitmapImageRep(data: t), let png = b.representation(using: .png, properties: [:]) { try? png.write(to: URL(fileURLWithPath: x)); print("chup", x) }
        fflush(stdout); self.tiep() }
    default: exit(0)
    }
  }
}
// WK_FKA=app: chạy đúng dòng main.swift dùng để bật Tab tới mọi phần tử (FR-58), để đo cách sửa trên cùng bộ lái.
if ProcessInfo.processInfo.environment["WK_FKA"] == "app" { batTabMoiNut() }
let a = NSApplication.shared; a.setActivationPolicy(.prohibited); let d = D(); a.delegate = d; a.run()

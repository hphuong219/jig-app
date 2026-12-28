// FR-58: đo phím Tab trên WebKit thật. Cửa sổ key ngoài màn hình, phím là NSEvent gửi vào cửa sổ như phím thật (JS không giả được Tab làm đổi focus).
// Nạp app/phim.js ở atDocumentEnd như main.swift; tệp <gia.js> (dữ liệu giả cho trang) chạy ở atDocumentStart, trước script của trang.
// Dựng (tests/e2e_tab_wk.sh): chép thành main.swift, ghép đoạn tab-moi-nut của app/main.swift, swiftc -framework Cocoa -framework WebKit main.swift app.swift
// Chạy: ./wk-tab <url> <src> <gia.js> [-AppleKeyboardUIMode 0] < kịch bản. Kịch bản theo dòng:
//   js <biểu thức> | tab [n] | stab | space | cmd <chữ> <keyCode> [shift] | mui <trai|phai> | ngu <ms> | theme <light|dark> | chup <png> | het
//   cho <ms> <biểu thức>: hỏi trang mỗi 20 ms tới khi biểu thức đúng (in "cho = true <ms>") hay hết giờ (in "cho = HET").
//   chay <lệnh sh>: chạy một lệnh trên Mac, chờ xong rồi mới sang dòng sau (in "chay = <mã thoát>").
//   chon <đường tuyệt đối>: câu trả lời của bảng chọn tệp kế tiếp (cần dựng với -D CHON và hàm cauHinhBangChon ghép từ khối bang-chon của main.swift).
//   tha <đường tuyệt đối> <biểu thức ra "x,y" trong trang>: thả tệp hay thư mục vào điểm đó qua NSDraggingDestination của WKWebView (cũng cần -D CHON),
//     pasteboard riêng, không đụng pasteboard kéo thả của máy; WebKit tự dựng dataTransfer và Entries như khi kéo từ Finder.
//   ime <chữ>|<chữ>|…: gõ bằng bộ gõ có vùng soạn (NSTextInputClient): mỗi chữ trước là setMarkedText, chữ cuối là insertText (AC-792).
//   chen <chữ>: insertText không vùng soạn. xoa <n>: phím Backspace n lần. Bộ gõ kiểu xoá rồi chèn lại (EVKey) là xoa rồi chen. Cần WK_KEY=1.
//   WK_HET=<giây>: trần cả kịch bản (mặc định 120). WK_CHA=1: tự thoát khi tiến trình gọi nó đã chết (test bị giết giữa chừng không để sót cửa sổ).
//   tab/stab/space in một dòng "focus = <mô tả phần tử đang focus>" sau mỗi phím.
import Cocoa
import WebKit
let A = CommandLine.arguments
let URL_ = A[1], SRC = A[2], GIA = A[3]
// App bị cấm kích hoạt (.prohibited, không giành bàn phím của Mac) nên cửa sổ không thật là key: WebKit coi trang không active, :focus và :focus-visible
// không khớp. WK_KEY=1 thì giả key như wk_ws.swift (e2e_tab_wk đo viền focus); không đặt thì như cũ cho các e2e khác.
let KEY_GIA = ProcessInfo.processInfo.environment["WK_KEY"] == "1"
final class Win: NSWindow { override var canBecomeKey: Bool { true }; override var canBecomeMain: Bool { true }; override var isKeyWindow: Bool { KEY_GIA || super.isKeyWindow }; override var isMainWindow: Bool { KEY_GIA || super.isMainWindow }
  override func constrainFrameRect(_ r: NSRect, to s: NSScreen?) -> NSRect { r } }  // không thì AppKit kéo cửa sổ có thanh tiêu đề về màn hình gần nhất
/// Góc dưới trái nằm ngoài mọi màn hình: bên trái hợp của các màn, kể cả màn phụ ở toạ độ âm, cách 2.000 điểm.
@MainActor func ngoaiManHinh(_ w: CGFloat) -> NSPoint { let u = NSScreen.screens.reduce(NSRect.zero) { $0.union($1.frame) }; return NSPoint(x: u.minX - w - 2000, y: u.minY) }
let MO_TA = "(()=>{const a=document.activeElement;if(!a||a===document.body)return 'body';const t=a.tagName.toLowerCase();return t+(a.id?'#'+a.id:'')+(a.type&&t==='input'?'['+a.type+']':'')+'|'+(a.getAttribute('aria-label')||a.textContent||a.value||'').trim().slice(0,40)})()"
final class D: NSObject, NSApplicationDelegate, WKNavigationDelegate {
  var win: Win!, web: WKWebView!, buoc: [String] = [], i = 0, chonURL: URL?
  func applicationDidFinishLaunching(_ n: Notification) {
    let cfg = WKWebViewConfiguration(); cfg.websiteDataStore = .nonPersistent()
    let gia = try! String(contentsOfFile: GIA, encoding: .utf8)
    cfg.userContentController.addUserScript(WKUserScript(source: gia, injectionTime: .atDocumentStart, forMainFrameOnly: ProcessInfo.processInfo.environment["WK_GIA_KHUNG"] != "1"))  // FR-126: e2e qua shell thì giả ở mọi khung
    let phim = try! String(contentsOfFile: "\(SRC)/app/phim.js", encoding: .utf8)
    cfg.userContentController.addUserScript(WKUserScript(source: phim, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
    cfg.preferences.setValue(false, forKey: "hiddenPageDOMTimerThrottlingEnabled")
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: cfg); web.navigationDelegate = self
    #if CHON
    web.uiDelegate = self
    #endif
    web.setValue(false, forKey: "windowOcclusionDetectionEnabled")
    let goc = ngoaiManHinh(1280)
    win = Win(contentRect: NSRect(origin: goc, size: NSSize(width: 1280, height: 800)), styleMask: [.titled], backing: .buffered, defer: false)
    win.animationBehavior = .none  // hoạt ảnh mở cửa sổ lướt ngang qua màn hình thật
    win.contentView = web; win.setFrameOrigin(goc); win.makeKeyAndOrderFront(nil); win.makeFirstResponder(web)
    print("keyboardUI full =", NSApp.isFullKeyboardAccessEnabled); fflush(stdout)
    buoc = String(data: FileHandle.standardInput.readDataToEndOfFile(), encoding: .utf8)!.split(separator: "\n").map(String.init)
    web.load(URLRequest(url: URL(string: URL_)!))
    DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { self.tiep() }
    DispatchQueue.main.asyncAfter(deadline: .now() + (Double(ProcessInfo.processInfo.environment["WK_HET"] ?? "") ?? 120)) { print("HET GIO"); exit(3) }
    if ProcessInfo.processInfo.environment["WK_CHA"] == "1" { Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in if getppid() == 1 { exit(4) } } }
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
  func ime(_ c: ArraySlice<String>) {  // 50 ms một bước: trang kịp nhận composition rồi mới tới bước sau
    let khong = NSRange(location: NSNotFound, length: 0), o = web as! NSTextInputClient
    guard let s = c.first else { return tiep() }
    if c.count > 1 { o.setMarkedText(s, selectedRange: NSRange(location: (s as NSString).length, length: 0), replacementRange: khong) } else { o.insertText(s, replacementRange: khong) }
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { self.ime(c.dropFirst()) }
  }
  func xoa(_ con: Int) {
    guard con > 0 else { return tiep() }
    phim("\u{7f}", 51)
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.04) { self.xoa(con - 1) }
  }
  func cho(_ x: String, _ tu: Date, _ han: Double) {
    web.evaluateJavaScript("!!(\(x))") { v, _ in
      let ms = Date().timeIntervalSince(tu) * 1000
      if (v as? Bool) == true { print("cho = true", Int(ms)); fflush(stdout); return self.tiep() }
      if ms > han { print("cho = HET", x.prefix(160)); fflush(stdout); return self.tiep() }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.02) { self.cho(x, tu, han) }
    }
  }
  func tiep() {
    guard i < buoc.count else { exit(0) }
    let d = buoc[i]; i += 1
    let p = d.split(separator: " ", maxSplits: 1).map(String.init), lenh = p[0], x = p.count > 1 ? p[1] : ""
    switch lenh {
    case "ngu": DispatchQueue.main.asyncAfter(deadline: .now() + Double(x)! / 1000) { self.tiep() }
    case "js": web.evaluateJavaScript(x) { v, e in print("js =", v ?? "nil", e.map { "\($0)" } ?? ""); fflush(stdout); self.tiep() }
    case "cho": let q = x.split(separator: " ", maxSplits: 1).map(String.init); cho(q[1], Date(), Double(q[0])!)
    case "chay":
      DispatchQueue.global().async {
        let c = Process(); c.executableURL = URL(fileURLWithPath: "/bin/sh"); c.arguments = ["-c", x]; try? c.run(); c.waitUntilExit()
        DispatchQueue.main.async { print("chay =", c.terminationStatus); fflush(stdout); self.tiep() }
      }
    #if CHON
    case "tha": let q = x.split(separator: " ", maxSplits: 1).map(String.init); tha(URL(fileURLWithPath: q[0]), q[1])
    #endif
    case "chon": chonURL = URL(fileURLWithPath: x, isDirectory: true); print("chon", x); fflush(stdout); tiep()
    case "ime": ime(x.split(separator: "|").map(String.init)[...])
    case "chen": ime([x])
    case "xoa": xoa(Int(x) ?? 1)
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
#if CHON
// FR-319: bảng chọn không hiện; đúng cấu hình của app áp lên NSOpenPanel thật từ tham số thật của WebKit, rồi trả URL của lệnh `chon`.
// WebKit tự duyệt thư mục như khi người dùng bấm Open. Bảng mà cấu hình không chọn được loại của URL đó thì trả nil như bấm Cancel.
extension D: WKUIDelegate {
  // Link target=_blank (AC-769): app giao URL cho trình duyệt mặc định; bộ lái chỉ in, không mở gì.
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
    print("cuaSo =", a.request.url?.absoluteString ?? "nil"); fflush(stdout)
    return nil
  }
  func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping ([URL]?) -> Void) {
    let o = NSOpenPanel(); cauHinhBangChon(o, p)
    let u = chonURL; chonURL = nil
    var thuMuc: ObjCBool = false
    let co = u.map { FileManager.default.fileExists(atPath: $0.path, isDirectory: &thuMuc) } ?? false
    let duoc = co && (thuMuc.boolValue ? o.canChooseDirectories : o.canChooseFiles)
    print("bang = thu-muc:\(o.canChooseDirectories) tep:\(o.canChooseFiles) nhieu:\(o.allowsMultipleSelection) tra:\(duoc)"); fflush(stdout)
    h(duoc ? [u!] : nil)
  }
  func tha(_ u: URL, _ x: String) {
    web.evaluateJavaScript(x) { v, _ in
      let q = ((v as? String) ?? "").split(separator: ",").compactMap { Double($0) }
      guard q.count == 2 else { print("tha = không có điểm thả"); fflush(stdout); return self.tiep() }
      let k = Keo(self.win, self.web.convert(NSPoint(x: q[0], y: self.web.isFlipped ? q[1] : self.web.bounds.height - q[1]), to: nil), u)
      _ = self.web.draggingEntered(k)
      // Tiến trình trang trả lời bất đồng bộ: hỏi lại như con trỏ còn đứng đó rồi mới thả
      func hoi(_ n: Int) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) {
          let op = self.web.draggingUpdated(k)
          if n > 0 { return hoi(n - 1) }
          let nhan = !op.isEmpty && self.web.prepareForDragOperation(k) && self.web.performDragOperation(k)
          if !nhan { self.web.draggingExited(k) }
          print("tha = \(nhan) op:\(op.rawValue)"); fflush(stdout); self.tiep()
        }
      }
      hoi(5)
    }
  }
}
final class Keo: NSObject, NSDraggingInfo {
  let cua: NSWindow, cho: NSPoint, pb = NSPasteboard.withUniqueName()
  init(_ w: NSWindow, _ p: NSPoint, _ u: URL) {
    cua = w; cho = p; super.init()
    let ten = NSPasteboard.PasteboardType("NSFilenamesPboardType")
    pb.declareTypes([ten, .fileURL], owner: nil); pb.setPropertyList([u.path], forType: ten); pb.setString(u.absoluteString, forType: .fileURL)
  }
  var draggingDestinationWindow: NSWindow? { cua }
  var draggingSourceOperationMask: NSDragOperation { [.copy, .generic, .link] }
  var draggingLocation: NSPoint { cho }
  var draggedImageLocation: NSPoint { cho }
  var draggedImage: NSImage? { nil }
  var draggingPasteboard: NSPasteboard { pb }
  var draggingSource: Any? { nil }
  var draggingSequenceNumber: Int { 319 }
  func slideDraggedImage(to p: NSPoint) {}
  var draggingFormation: NSDraggingFormation = .default
  var animatesToDestination = false
  var numberOfValidItemsForDrop = 1
  func enumerateDraggingItems(options: NSDraggingItemEnumerationOptions, for v: NSView?, classes: [AnyClass], searchOptions: [NSPasteboard.ReadingOptionKey: Any], using b: @escaping (NSDraggingItem, Int, UnsafeMutablePointer<ObjCBool>) -> Void) {}
  var springLoadingHighlight: NSSpringLoadingHighlight { .none }
  func resetSpringLoading() {}
}
#endif
// WK_FKA=app: chạy đúng dòng main.swift dùng để bật Tab tới mọi phần tử (FR-58), để đo cách sửa trên cùng bộ lái.
if ProcessInfo.processInfo.environment["WK_FKA"] == "app" { batTabMoiNut() }
let a = NSApplication.shared; a.setActivationPolicy(.prohibited); let d = D(); a.delegate = d; a.run()

// Bộ lái hai cửa sổ cho e2e FR-90 (AC-186, AC-187): cửa sổ chính như app/main.swift, cửa sổ phụ do chính QuanLyTach của app dựng.
// Dựng bằng tests/e2e_tach.sh: ghép đoạn "MARK: xem-truoc" và "MARK: cua-so-tach" cắt ra từ app/main.swift, nên đo đúng mã của app.
// Lệnh JSON từng dòng ở stdin, kết quả JSON ở stdout. App bị cấm kích hoạt: không giành focus của Mac; cửa sổ khai là key để WebKit nhận phím.
// "w" trong lệnh: "" là cửa sổ chính, "<host>\n<@tab>" là cửa sổ phụ của tab đó.
import Cocoa
import WebKit

// Sự kiện chuột tự dựng không làm NSEvent.pressedMouseButtons đổi, mà WebKit lấy event.buttons từ đó: không có thì kéo chuột là kéo không nhấn nút.
var NUT_CHUOT = 0
extension NSEvent { @objc class func jigNutChuot() -> Int { NUT_CHUOT } }
func batNutChuot() { method_exchangeImplementations(class_getClassMethod(NSEvent.self, #selector(getter: NSEvent.pressedMouseButtons))!, class_getClassMethod(NSEvent.self, #selector(NSEvent.jigNutChuot))!) }
final class CuaSo: NSWindow {
    var laKey = false
    override var canBecomeKey: Bool { true }
    override var isKeyWindow: Bool { laKey }
    override var isMainWindow: Bool { laKey }
}
// Cửa sổ phụ của e2e: mã app đặt khung theo toạ độ màn hình thật (ảo ở đây), cửa sổ thật nằm lệch LECH điểm, ngoài mọi màn hình, để người đang
// dùng Mac không thấy, không bấm nhầm được. frame và chuỗi khung macOS ghi (autosave) đều theo toạ độ ảo, nên đo được khung nhớ.
let LECH: CGFloat = -40000
final class CuaSoAo: NSWindow {
    var laKey = false
    override var canBecomeKey: Bool { true }
    override var isKeyWindow: Bool { laKey }
    override var isMainWindow: Bool { laKey }
    override var frame: NSRect { super.frame.offsetBy(dx: -LECH, dy: 0) }
    // Cửa sổ có thanh tiêu đề bị AppKit kéo về trong màn hình; ở đây không kéo, khung ảo do mã app quyết định.
    override func constrainFrameRect(_ r: NSRect, to s: NSScreen?) -> NSRect { r }
    override func setFrame(_ r: NSRect, display: Bool) { super.setFrame(r.offsetBy(dx: LECH, dy: 0), display: display); ghiKhung() }
    override func setFrameOrigin(_ p: NSPoint) { super.setFrameOrigin(NSPoint(x: p.x + LECH, y: p.y)); ghiKhung() }
    override func saveFrame(usingName name: NSWindow.FrameAutosaveName) { ghiKhung() }
    override func close() { ghiKhung(); super.close() }
    func ghiKhung() {
        guard !frameAutosaveName.isEmpty else { return }
        let f = frame
        UserDefaults.standard.set("\(Int(f.minX)) \(Int(f.minY)) \(Int(f.width)) \(Int(f.height)) 0 0 1728 1079 ", forKey: "NSWindow Frame " + frameAutosaveName)
    }
}
func ra(_ d: [String: Any]) {
    if let j = try? JSONSerialization.data(withJSONObject: d), let s = String(data: j, encoding: .utf8) { print(s); fflush(stdout) }
}
func chuKhung(_ r: NSRect) -> [Double] { [Double(r.minX), Double(r.minY), Double(r.width), Double(r.height)] }

@main
final class LaiTach: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    var web: WKWebView!, win: CuaSo!, tach: QuanLyTach!
    static func main() {
        let app = NSApplication.shared
        app.setActivationPolicy(.prohibited)
        let lai = LaiTach()
        app.delegate = lai
        app.run()
    }
    func applicationDidFinishLaunching(_ n: Notification) {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = true
        tatKetNoiTruoc(cfg.preferences)
        for t in CommandLine.arguments.dropFirst() {
            if let js = try? String(contentsOfFile: t, encoding: .utf8) {
                cfg.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
            }
        }
        cfg.userContentController.add(self, name: "jigCuaSo")
        let mm = NSMenu(); mm.addItem(menuPhim(self, #selector(LaiTach.phimMenu(_:)))); NSApp.mainMenu = mm
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: cfg)
        web.setValue(false, forKey: "windowOcclusionDetectionEnabled")  // cửa sổ ngoài màn hình: WebKit vẫn vẽ, rAF vẫn chạy
        web.uiDelegate = self; web.navigationDelegate = self
        win = CuaSo(contentRect: NSRect(x: -4000, y: -4000, width: 1280, height: 800), styleMask: [.borderless], backing: .buffered, defer: false)
        win.contentView = web
        win.laKey = true
        win.orderBack(nil); win.makeFirstResponder(web)
        NotificationCenter.default.post(name: NSWindow.didBecomeKeyNotification, object: win)
        tach = QuanLyTach(goc: URL(string: ProcessInfo.processInfo.environment["E2E_GOC"] ?? "http://127.0.0.1:8461/")!, cauHinh: { [unowned self] in
            let c = self.web.configuration
            c.processPool = self.web.configuration.processPool
            c.websiteDataStore = self.web.configuration.websiteDataStore
            return c
        }, uy: self, chinh: { [weak self] in self?.win })
        tach.taoCuaSo = { CuaSoAo(contentRect: NSRect(x: LECH, y: 0, width: 900, height: 560), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false) }
        tach.vao = { [weak self] k in
            ra(["vao": k])
            self?.chonKey(nil)
            if let j = baoPhimMenu(k) { self?.web.evaluateJavaScript(j) }
        }
        Thread.detachNewThread {
            while let l = readLine() { DispatchQueue.main.async { self.lenh(l) } }
            DispatchQueue.main.async { NSApp.terminate(nil) }
        }
        batNutChuot()
        ra(["san": true])
    }
    // Như App.userContentController của app: kiểm origin, tin từ cửa sổ chính hay từ đúng cửa sổ phụ.
    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.name == "jigCuaSo", let d = m.body as? [String: Any] else { return }
        if (d["lam"] as? String) == "dong" { ra(["dong_vi": d["ly"] as? String ?? "", "tab": d["tab"] as? String ?? ""]) }
        ra(["tin": d["lam"] as? String ?? "", "chinh": m.webView === web, "goc": "\(m.frameInfo.securityOrigin.host):\(m.frameInfo.securityOrigin.port)"])
        tach.nhan(d, tu: m.webView, tuChinh: m.webView === web)
        for c in tach.ds.values { c.web.setValue(false, forKey: "windowOcclusionDetectionEnabled") }
    }
    func cuaSo(_ k: String) -> (NSWindow, WKWebView)? {
        if k.isEmpty { return (win, web) }
        guard let c = tach.ds[k] else { return nil }
        return (c.win, c.web)
    }
    // Cửa sổ đang có phím: một cửa sổ là key, các cửa sổ khác không (như macOS).
    func chonKey(_ k: String?) {
        win.laKey = k == nil || k == ""
        for (kk, c) in tach.ds { (c.win as? CuaSoAo)?.laKey = kk == k }
        guard let (w, v) = cuaSo(k ?? "") else { return }
        w.makeFirstResponder(v)
        NotificationCenter.default.post(name: NSWindow.didBecomeKeyNotification, object: w)
    }
    func cuaSoKey() -> (String, WKWebView) {
        for (k, c) in tach.ds where (c.win as? CuaSoAo)?.laKey == true { return (k, c.web) }
        return ("", web)
    }
    // Như App.phimMenu: menu đi theo cửa sổ đang là key.
    @objc func phimMenu(_ s: NSMenuItem) {
        let (k, v) = cuaSoKey()
        ra(["menu": s.representedObject as? String ?? "", "w": k])
        if let j = baoPhimMenu(s.representedObject as Any) { v.evaluateJavaScript(j) }
    }
    func lenh(_ l: String) {
        guard let d = l.data(using: .utf8), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], let id = o["id"] else { return }
        let k = o["w"] as? String ?? ""
        if let u = o["di"] as? String { web.load(URLRequest(url: URL(string: u)!)); return ra(["id": id, "kq": true]) }
        if o["ds"] != nil {
            let ds = tach.ds.map { (kk, c) in ["w": kk, "tua": c.win.title, "khung": chuKhung(c.win.frame), "hien": c.win.isVisible, "url": c.web.url?.absoluteString ?? ""] as [String: Any] }
            return ra(["id": id, "kq": ["ds": ds, "chinh": chuKhung(win.frame), "man": NSScreen.screens.map { chuKhung($0.visibleFrame) }]])
        }
        guard let (w, v) = cuaSo(k) else { return ra(["id": id, "loi": "không có cửa sổ " + k]) }
        if let js = o["js"] as? String {
            v.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in
                switch r {
                case .success(let x): ra(["id": id, "kq": x])
                case .failure(let e): ra(["id": id, "loi": String(describing: e)])
                }
            }
            return
        }
        if o["key"] != nil { chonKey(k); return ra(["id": id, "kq": true]) }
        if let c = o["phim"] as? String {
            for ch in c { for t in [NSEvent.EventType.keyDown, .keyUp] {
                let s = ch == "\n" ? "\r" : String(ch)
                if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: w.windowNumber, context: nil, characters: s, charactersIgnoringModifiers: s, isARepeat: false, keyCode: ch == "\n" ? 36 : 0) { w.sendEvent(e) }
            } }
            return ra(["id": id, "kq": true])
        }
        // Bộ gõ ngoài (như tests/wk_lai.swift): {"ngoai":[{"k":"t"},{"x":1},{"c":"ê","kc":14}]}, phát liền trong một lượt.
        if let ds = o["ngoai"] as? [[String: Any]] {
            var su: [NSEvent] = []
            let cap = { (s: String, kc: UInt16) in
                for t in [NSEvent.EventType.keyDown, .keyUp] {
                    if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: w.windowNumber, context: nil, characters: s, charactersIgnoringModifiers: s, isARepeat: false, keyCode: kc) { su.append(e) }
                }
            }
            for b in ds {
                if let n = b["x"] as? Int { for _ in 0..<n { cap("\u{7f}", 51) } }
                if let c = b["c"] as? String { cap(c, UInt16(b["kc"] as? Int ?? 0)) }
                if let c = b["k"] as? String { for ch in c { cap(ch == "\n" ? "\r" : String(ch), ch == "\n" ? 36 : 0) } }
            }
            for e in su { w.sendEvent(e) }
            return ra(["id": id, "kq": su.count])
        }
        // Phím kèm bổ trợ, vd ⌘W: {"to":"w","mod":["cmd"]}. Qua NSApp như phím thật: menu bắt trước, không thì tới cửa sổ key.
        if let c = o["to"] as? String, let m = o["mod"] as? [String] {
            var f: NSEvent.ModifierFlags = []
            for x in m { f.insert(["cmd": .command, "shift": .shift, "alt": .option, "ctrl": .control][x] ?? []) }
            let ch = f.contains(.shift) ? c.uppercased() : c
            let ma: [String: UInt16] = ["p": 35, "o": 31, "j": 38, "b": 11, "s": 1, "f": 3, "w": 13, "t": 17, "v": 9, "n": 45, "c": 8, "a": 0]
            for t in [NSEvent.EventType.keyDown, .keyUp] {
                if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: w.windowNumber, context: nil, characters: ch, charactersIgnoringModifiers: ch, isARepeat: false, keyCode: ma[c] ?? 0) {
                    if t == .keyDown, NSApp.mainMenu?.performKeyEquivalent(with: e) == true { continue }
                    w.sendEvent(e)
                }
            }
            return ra(["id": id, "kq": true])
        }
        if let b = o["bam"] as? [Double] {
            let p = NSPoint(x: b[0], y: v.bounds.height - b[1])
            for t in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
                if let e = NSEvent.mouseEvent(with: t, location: p, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: w.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1) {
                    if t == .leftMouseDown { v.mouseDown(with: e) } else { v.mouseUp(with: e) }
                }
            }
            return ra(["id": id, "kq": true])
        }
        // Kéo chọn bằng chuột: {"keo":[x1,y1,x2,y2], "mod":["alt"]}; bấm nhiều lần: {"nhieu":[x,y,n]}. Qua WebKit như chuột thật, có điểm trung gian.
        if let b = o["keo"] as? [Double] {
            var f: NSEvent.ModifierFlags = []
            for x in (o["mod"] as? [String]) ?? [] { f.insert(["cmd": .command, "shift": .shift, "alt": .option, "ctrl": .control][x] ?? []) }
            let e = { (t: NSEvent.EventType, x: Double, y: Double) in NSEvent.mouseEvent(with: t, location: NSPoint(x: x, y: v.bounds.height - y), modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: w.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1)! }
            NUT_CHUOT = 1
            v.mouseDown(with: e(.leftMouseDown, b[0], b[1]))
            let n = 12, cho = (o["cham"] as? Double) ?? 0
            for i in 1...n { DispatchQueue.main.asyncAfter(deadline: .now() + 0.03 * Double(i)) { v.mouseDragged(with: e(.leftMouseDragged, b[0] + (b[2] - b[0]) * Double(i) / Double(n), b[1] + (b[3] - b[1]) * Double(i) / Double(n))) } }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.03 * Double(n + 2) + cho) { NUT_CHUOT = 0; v.mouseUp(with: e(.leftMouseUp, b[2], b[3])); ra(["id": id, "kq": true]) }
            return
        }
        if let b = o["nhieu"] as? [Double] {
            for i in 1...Int(b[2]) { for t in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
                if let e = NSEvent.mouseEvent(with: t, location: NSPoint(x: b[0], y: v.bounds.height - b[1]), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: w.windowNumber, context: nil, eventNumber: 0, clickCount: i, pressure: 1) { if t == .leftMouseDown { v.mouseDown(with: e) } else { v.mouseUp(with: e) } }
            } }
            return ra(["id": id, "kq": true])
        }
        // Nút đỏ của cửa sổ phụ (performClose đi qua windowShouldClose như người bấm).
        if o["dong"] != nil { w.performClose(nil); return ra(["id": id, "kq": true]) }
        // Đổi khung cửa sổ phụ như người kéo: macOS ghi khung theo tên autosave.
        if let r = o["dat_khung"] as? [Double] { w.setFrame(NSRect(x: r[0], y: r[1], width: r[2], height: r[3]), display: true); return ra(["id": id, "kq": chuKhung(w.frame)]) }
        // Thả tab ở điểm màn hình (AC-187): chính QuanLyTach.mo của app, con trỏ ở điểm đó. NSEvent.mouseLocation thật không đổi được khi không giành chuột.
        if let p = o["tha"] as? [Double], let t = o["tin"] as? [String: Any] { tach.mo(t, chuot: NSPoint(x: p[0], y: p[1])); return ra(["id": id, "kq": tach.ds.count]) }
        // Màn hình đang có: [[x,y,w,h]…] và màn hình chính; rỗng là màn hình thật.
        if let ds = o["man"] as? [[Double]] {
            if ds.isEmpty { tach.manHinh = { let s = NSScreen.screens.map(\.visibleFrame); return (s, s[0]) } } else {
                let r = ds.map { NSRect(x: $0[0], y: $0[1], width: $0[2], height: $0[3]) }
                tach.manHinh = { (r, r[0]) }
            }
            return ra(["id": id, "kq": true])
        }
        if let x = o["nho"] as? [String] { UserDefaults.standard.set(x[1], forKey: "NSWindow Frame " + x[0]); return ra(["id": id, "kq": true]) }
        if let t = o["chup"] as? String {
            v.takeSnapshot(with: nil) { im, e in
                if let im = im, let tiff = im.tiffRepresentation, let b = NSBitmapImageRep(data: tiff), let png = b.representation(using: .png, properties: [:]) {
                    try? png.write(to: URL(fileURLWithPath: t)); ra(["id": id, "kq": [b.pixelsWide, b.pixelsHigh]])
                } else { ra(["id": id, "loi": "chup \(String(describing: e))"]) }
            }
            return
        }
        ra(["id": id, "loi": "lệnh lạ"])
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        ra(["cuaso": a.request.url?.absoluteString ?? ""]); return nil
    }
    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping () -> Void) { ra(["hop": m]); h() }
}

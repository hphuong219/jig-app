// Bộ lái WKWebView cho e2e: cấu hình như app/main.swift, nhận lệnh JSON từng dòng ở stdin, trả JSON ở stdout. Không chiếm focus Mac.
// Dựng bằng tests/e2e_xem_wk.sh: ghép cùng đoạn "MARK: xem-truoc" cắt ra từ app/main.swift, nên đo đúng mã của app.
import Cocoa
import WebKit

// App bị cấm kích hoạt nên cửa sổ không bao giờ thành key thật; WebKit lại chỉ giao focus khi cửa sổ là key, nên khai key để đo được phím mà không chiếm focus Mac.
final class CuaSo: NSWindow {
    var laKey = true
    override var canBecomeKey: Bool { true }
    override var isKeyWindow: Bool { laKey }
    override var isMainWindow: Bool { true }
}
func ra(_ d: [String: Any]) {
    if let j = try? JSONSerialization.data(withJSONObject: d), let s = String(data: j, encoding: .utf8) { print(s); fflush(stdout) }
}

@main
final class Lai: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    var web: WKWebView!, win: CuaSo!
    // Như monitor phím của app: phím đi qua GiuPhim trước khi tới cửa sổ.
    let giu = GiuPhim()
    static func main() {
        let app = NSApplication.shared
        app.setActivationPolicy(.prohibited)
        let lai = Lai()
        app.delegate = lai
        app.run()
    }
    func applicationDidFinishLaunching(_ n: Notification) {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = true
        tatKetNoiTruoc(cfg.preferences)
        cfg.userContentController.addUserScript(WKUserScript(source: TAT_WEBRTC, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        cfg.userContentController.addUserScript(WKUserScript(source: NGHE_FOCUS, injectionTime: .atDocumentStart, forMainFrameOnly: false, in: THE_GIOI_XEM))
        cfg.userContentController.add(self, contentWorld: THE_GIOI_XEM, name: "xemFocus")
        for t in CommandLine.arguments.dropFirst() {
            if let js = try? String(contentsOfFile: t, encoding: .utf8) {
                cfg.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
            }
        }
        let mm = NSMenu(); mm.addItem(menuPhim(self, #selector(Lai.phimMenu(_:)))); NSApp.mainMenu = mm
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: cfg)
        web.uiDelegate = self; web.navigationDelegate = self
        win = CuaSo(contentRect: NSRect(x: -4000, y: -4000, width: 1280, height: 800), styleMask: [.borderless], backing: .buffered, defer: false)
        win.contentView = web
        win.orderBack(nil); win.makeFirstResponder(web)
        NotificationCenter.default.post(name: NSWindow.didBecomeKeyNotification, object: win)
        Thread.detachNewThread {
            while let l = readLine() { DispatchQueue.main.async { self.lenh(l) } }
            DispatchQueue.main.async { NSApp.terminate(nil) }
        }
        ra(["san": true])
    }
    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
        if let gio = m.body as? Double { baoGianh(web, gio, giu) { self.win.sendEvent($0) } }
    }
    @objc func phimMenu(_ s: NSMenuItem) { ra(["menu": s.representedObject as? String ?? ""]); if let j = baoPhimMenu(s.representedObject as Any) { web.evaluateJavaScript(j) } }
    func lenh(_ l: String) {
        guard let d = l.data(using: .utf8), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], let id = o["id"] else { return }
        if let u = o["di"] as? String { web.load(URLRequest(url: URL(string: u)!)); return ra(["id": id, "kq": true]) }
        if let js = o["js"] as? String {
            web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in
                switch r {
                case .success(let v): ra(["id": id, "kq": v])
                case .failure(let e): ra(["id": id, "loi": String(describing: e)])
                }
            }
            return
        }
        if let t = o["chup"] as? String {
            // Cửa sổ lái nằm ngoài màn hình nên WebKit không vẽ lại: đưa vào màn hình, chờ vẽ, chụp, rồi trả về chỗ cũ.
            win.setFrameOrigin(NSPoint(x: 100, y: 100)); win.orderFrontRegardless()
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { self.web.takeSnapshot(with: nil) { im, e in
                self.win.setFrameOrigin(NSPoint(x: -4000, y: -4000)); self.win.orderBack(nil)
                if let im = im, let tiff = im.tiffRepresentation, let b = NSBitmapImageRep(data: tiff), let png = b.representation(using: .png, properties: [:]) {
                    try? png.write(to: URL(fileURLWithPath: t)); ra(["id": id, "kq": [b.pixelsWide, b.pixelsHigh]])
                } else { ra(["id": id, "loi": "chup \(String(describing: e))"]) }
            }
            }
            return
        }
        if let c = o["phim"] as? String {
            for k in c { for t in [NSEvent.EventType.keyDown, .keyUp] {
                let s = k == "\n" ? "\r" : String(k)
                if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, characters: s, charactersIgnoringModifiers: s, isARepeat: false, keyCode: k == "\n" ? 36 : 0), !giu.nhan(e) { win.sendEvent(e) }
            } }
            return ra(["id": id, "kq": true])
        }
        // Bộ gõ ngoài (EVKey, OpenKey, GoTiengViet…) chặn phím thật rồi tự phát: Backspace keyCode 51 × n, rồi một phím keyCode 0 mang chuỗi Unicode.
        // {"ngoai":[{"k":"t"},{"x":1},{"c":"ê","kc":14}],"nghi":0,"kieu":"don"|"luot"}: k là phím thật, x là số Backspace, c là chuỗi tổng hợp (kc: keyCode, mặc định 0).
        // "don": phát liền trong một lượt; "luot": mỗi sự kiện một lượt runloop, không nghỉ; nghi > 0: cách nhau bấy nhiêu ms mỗi phím.
        if let ds = o["ngoai"] as? [[String: Any]] {
            let ma: [Character: UInt16] = ["a": 0, "s": 1, "d": 2, "f": 3, "h": 4, "g": 5, "z": 6, "x": 7, "c": 8, "v": 9, "b": 11, "q": 12, "w": 13, "e": 14, "r": 15, "y": 16, "t": 17, "o": 31, "u": 32, "i": 34, "p": 35, "l": 37, "j": 38, "k": 40, "n": 45, "m": 46, " ": 49, "'": 39, ">": 47, "/": 44, ".": 47]
            var su: [NSEvent] = []
            let cap = { (s: String, kc: UInt16, f: NSEvent.ModifierFlags) in
                for t in [NSEvent.EventType.keyDown, .keyUp] {
                    if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: self.win.windowNumber, context: nil, characters: s, charactersIgnoringModifiers: s, isARepeat: false, keyCode: kc) { su.append(e) }
                }
            }
            for b in ds {
                if let n = b["x"] as? Int { for _ in 0..<n { cap("\u{7f}", 51, []) } }
                if let c = b["c"] as? String { cap(c, UInt16(b["kc"] as? Int ?? 0), []) }
                if let c = b["k"] as? String { for k in c { let th = k.lowercased().first ?? k; cap(k == "\n" ? "\r" : String(k), k == "\n" ? 36 : ma[th] ?? 0, k.isUppercase ? .shift : []) } }
            }
            let nghi = o["nghi"] as? Double ?? 0, kieu = o["kieu"] as? String ?? "don"
            if nghi > 0 {
                for (i, e) in su.enumerated() { DispatchQueue.main.asyncAfter(deadline: .now() + nghi / 1000 * Double(i / 2)) { self.win.sendEvent(e) } }
                DispatchQueue.main.asyncAfter(deadline: .now() + nghi / 1000 * Double(su.count / 2) + 0.05) { ra(["id": id, "kq": su.count]) }
                return
            }
            if kieu == "luot" {
                var i = 0
                func tiep() { if i >= su.count { return ra(["id": id, "kq": su.count]) }; self.win.sendEvent(su[i]); i += 1; DispatchQueue.main.async { tiep() } }
                return tiep()
            }
            for e in su { win.sendEvent(e) }
            return ra(["id": id, "kq": su.count])
        }
        // Một phím kèm phím bổ trợ, vd Cmd+P: {"to":"p","mod":["cmd","shift"]}.
        if let c = o["to"] as? String, let m = o["mod"] as? [String] {
            var f: NSEvent.ModifierFlags = []
            for x in m { f.insert(["cmd": .command, "shift": .shift, "alt": .option, "ctrl": .control][x] ?? []) }
            let ch = f.contains(.shift) ? c.uppercased() : c
            let ma: [String: UInt16] = ["p": 35, "o": 31, "j": 38, "b": 11, "s": 1, "f": 3, "w": 13, "t": 17, "v": 9]
            for t in [NSEvent.EventType.keyDown, .keyUp] {
                if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, characters: ch, charactersIgnoringModifiers: ch, isARepeat: false, keyCode: ma[c] ?? 0) {
                    NSApp.sendEvent(e)
                }
            }
            return ra(["id": id, "kq": true])
        }
        // WebKit bỏ qua mouseMoved gửi tay khi app chưa kích hoạt; mouseUp cũng cập nhật :hover mà không phải cú bấm.
        if let b = o["chuot"] as? [Double] {
            if let e = NSEvent.mouseEvent(with: .leftMouseUp, location: NSPoint(x: b[0], y: 800 - b[1]), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, eventNumber: 0, clickCount: 0, pressure: 0) { web.mouseUp(with: e) }
            return ra(["id": id, "kq": true])
        }
        // Người dùng sang app khác rồi quay lại.
        if let k = o["key"] as? Bool {
            win.laKey = k
            if k { web.evaluateJavaScript(BAO_KICH_HOAT) }
            NotificationCenter.default.post(name: k ? NSWindow.didBecomeKeyNotification : NSWindow.didResignKeyNotification, object: win)
            return ra(["id": id, "kq": true])
        }
        if let b = o["bam"] as? [Double] {
            let p = NSPoint(x: b[0], y: 800 - b[1])
            // Đi thẳng vào view: qua win.sendEvent thì cú bấm đầu của app chưa kích hoạt bị nuốt. App báo cú bấm từ monitor, ở đây báo tay theo đúng thứ tự.
            for t in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
                if let e = NSEvent.mouseEvent(with: t, location: p, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1) {
                    if t == .leftMouseDown { web.evaluateJavaScript(baoBam(web, e)); web.mouseDown(with: e) } else { web.mouseUp(with: e) }
                }
            }
            return ra(["id": id, "kq": true])
        }
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        ra(["cuaso": a.request.url?.absoluteString ?? ""]); return nil
    }
    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping () -> Void) { ra(["hop": m]); h() }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void) {
        let c = chanXemTruoc(a), s = a.sourceFrame.securityOrigin, t = a.targetFrame
        ra(["nav": a.request.url?.absoluteString ?? "", "chan": c, "chinh": t?.isMainFrame ?? false, "nguon": "\(s.protocol)|\(s.host)|\(s.port)", "dang": t?.request.url?.absoluteString ?? "", "kieu": a.navigationType.rawValue])
        h(c ? .cancel : .allow)
    }
}

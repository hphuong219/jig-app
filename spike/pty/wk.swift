// Bộ lái WKWebView tối thiểu cho spike (theo khuôn tests/wk_lai.swift, không ghép mã app).
// Lệnh JSON từng dòng ở stdin: {"id":1,"di":"http://…"} · {"id":2,"js":"return 1"} (callAsyncJavaScript)
// · {"id":3,"phim":"abc"} gõ phím thật qua NSEvent · {"id":4,"to":"t","mod":["cmd"]}. Trả JSON ở stdout.
// Dựng trên Mac: swiftc -swift-version 5 -framework Cocoa -framework WebKit wk.swift -o wk
import Cocoa
import WebKit

final class CuaSo: NSWindow {
    override var canBecomeKey: Bool { true }
    override var isKeyWindow: Bool { true }
    override var isMainWindow: Bool { true }
}
func ra(_ d: [String: Any]) {
    if let j = try? JSONSerialization.data(withJSONObject: d), let s = String(data: j, encoding: .utf8) { print(s); fflush(stdout) }
}

@main
final class Lai: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var web: WKWebView!, win: CuaSo!
    static func main() {
        let app = NSApplication.shared
        app.setActivationPolicy(.prohibited)  // không chiếm focus Mac
        let lai = Lai()
        app.delegate = lai
        app.run()
    }
    func applicationDidFinishLaunching(_ n: Notification) {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        // Cửa sổ khuất thì WebKit ngừng requestAnimationFrame (khuôn tests/wk_do.swift): không tắt thì D.echo chờ khung vẽ mãi.
        cfg.preferences.setValue(false, forKey: "hiddenPageDOMTimerThrottlingEnabled"); cfg.preferences.setValue(false, forKey: "pageVisibilityBasedProcessSuppressionEnabled")
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: cfg)
        web.navigationDelegate = self
        web.setValue(false, forKey: "windowOcclusionDetectionEnabled")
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
        if let c = o["phim"] as? String {
            for k in c { for t in [NSEvent.EventType.keyDown, .keyUp] {
                let s = k == "\n" ? "\r" : String(k)
                if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, characters: s, charactersIgnoringModifiers: s, isARepeat: false, keyCode: k == "\n" ? 36 : 7) { win.sendEvent(e) }
            } }
            return ra(["id": id, "kq": true])
        }
        if let c = o["to"] as? String, let m = o["mod"] as? [String] {
            var f: NSEvent.ModifierFlags = []
            for x in m { f.insert(["cmd": .command, "shift": .shift, "alt": .option, "ctrl": .control][x] ?? []) }
            let ma: [String: UInt16] = ["t": 17, "p": 35, "j": 38]
            for t in [NSEvent.EventType.keyDown, .keyUp] {
                if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, characters: c, charactersIgnoringModifiers: c, isARepeat: false, keyCode: ma[c] ?? 0) { win.sendEvent(e) }
            }
            return ra(["id": id, "kq": true])
        }
    }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { ra(["xong": w.url?.absoluteString ?? ""]) }
}

// Bộ lái cho FR-137 (AC-208): chạy đúng lớp App của app/main.swift với cầu giả và trang giả. tests/e2e_cua_so_ws_mac.sh cắt phần khởi động cuối tệp và thay
// các thứ chạm máy người dùng bằng lớp giả ở đây: hộp thoại, chọn tệp, NSWorkspace, clipboard, Touch ID, Keychain, thông báo, Sparkle, cửa sổ. Không có lớp nào
// của Jig bị giả: handler, QuanLyWs, CuaSoWs, điều hướng, tải tệp, Quit là mã thật. App bị cấm kích hoạt; mọi cửa sổ trong suốt và nằm ngoài màn hình.
// Lệnh JSON từng dòng ở stdin, kết quả JSON ở stdout. "w": "" là cửa sổ chính, "tach" là cửa sổ tách SSH, còn lại là mã workspace ("all" là mã rỗng).
import Cocoa
import LocalAuthentication
import Security
import WebKit

func ra(_ d: [String: Any]) { if let j = try? JSONSerialization.data(withJSONObject: d), let s = String(data: j, encoding: .utf8) { print(s); fflush(stdout) } }

// ── Lớp giả ──────────────────────────────────────────────
// Mã app đặt khung theo toạ độ màn hình thật (ảo ở đây); cửa sổ thật nằm lệch LECH điểm và trong suốt, người đang dùng Mac không thấy, không bấm nhầm được.
let LECH: CGFloat = -40000
class CuaSoThu: NSWindow {
    static weak var key: NSWindow?
    override init(contentRect r: NSRect, styleMask s: NSWindow.StyleMask, backing b: NSWindow.BackingStoreType, defer d: Bool) {
        super.init(contentRect: r.offsetBy(dx: LECH, dy: 0), styleMask: s, backing: b, defer: d)
        alphaValue = 0; ignoresMouseEvents = true
    }
    override var canBecomeKey: Bool { true }
    override var isKeyWindow: Bool { CuaSoThu.key === self }
    override var isMainWindow: Bool { CuaSoThu.key === self }
    override var frame: NSRect { super.frame.offsetBy(dx: -LECH, dy: 0) }
    override func constrainFrameRect(_ r: NSRect, to s: NSScreen?) -> NSRect { r }
    override func setFrame(_ r: NSRect, display f: Bool) { super.setFrame(r.offsetBy(dx: LECH, dy: 0), display: f) }
    override func setFrame(_ r: NSRect, display f: Bool, animate a: Bool) { super.setFrame(r.offsetBy(dx: LECH, dy: 0), display: f) }
    override func setFrameOrigin(_ p: NSPoint) { super.setFrameOrigin(NSPoint(x: p.x + LECH, y: p.y)) }
    override func center() { setFrameOrigin(NSPoint(x: 100, y: 60)) }
    override func setFrameAutosaveName(_ n: NSWindow.FrameAutosaveName) -> Bool { true }
    override func makeKeyAndOrderFront(_ s: Any?) {
        // Cửa sổ ngoài màn hình: WebKit không coi là bị che, hẹn giờ của trang không bị bóp. Đặt trước khi cửa sổ hiện, đặt sau thì WebKit đã coi là ẩn.
        contentView?.setValue(false, forKey: "windowOcclusionDetectionEnabled")
        CuaSoThu.key = self; orderBack(nil); ra(["truoc": title])
    }
    override func performClose(_ s: Any?) { if delegate?.windowShouldClose?(self) ?? true { close() } }
}
var HOP_TRA = 1, SHEET_CHO: ((NSApplication.ModalResponse) -> Void)?, SHEET_GIU = false
final class AlertGia {
    var messageText = "", informativeText = "", nut: [String] = []
    func addButton(withTitle t: String) { nut.append(t) }
    var tra: NSApplication.ModalResponse { NSApplication.ModalResponse(rawValue: NSApplication.ModalResponse.alertFirstButtonReturn.rawValue + HOP_TRA - 1) }
    func ghi(_ gan: String?) { ra(["hop": messageText, "info": informativeText, "nut": nut, "gan": gan ?? "(app)"]) }
    @discardableResult func runModal() -> NSApplication.ModalResponse { ghi(nil); return tra }
    func beginSheetModal(for w: NSWindow, completionHandler h: ((NSApplication.ModalResponse) -> Void)? = nil) {
        ghi(w.title)
        let t = tra
        if SHEET_GIU { SHEET_CHO = h } else { DispatchQueue.main.async { h?(t) } }
    }
}
final class PanelGia {
    var allowedContentTypes: [Any] = [], message = "", url: URL?, urls: [URL] = [], canChooseFiles = true, canChooseDirectories = false, allowsMultipleSelection = false
    var showsHiddenFiles = false, treatsFilePackagesAsDirectories = false, directoryURL: URL?
    func runModal() -> NSApplication.ModalResponse { .cancel }
    func beginSheetModal(for w: NSWindow, completionHandler h: @escaping (NSApplication.ModalResponse) -> Void) { ra(["chonTep": w.title]); DispatchQueue.main.async { h(.cancel) } }
}
final class WorkspaceGia {
    static let shared = WorkspaceGia()
    @discardableResult func open(_ u: URL) -> Bool { ra(["ngoai": u.absoluteString]); return true }
    func open(_ u: [URL], withApplicationAt a: URL, configuration c: NSWorkspace.OpenConfiguration, completionHandler h: ((NSRunningApplication?, Error?) -> Void)? = nil) { ra(["ngoai": "chrome"]) }
    func urlForApplication(withBundleIdentifier b: String) -> URL? { nil }
    let notificationCenter = NotificationCenter()  // không nghe didWake thật của máy
}
final class LaGia {
    func canEvaluatePolicy(_ p: LAPolicy, error: NSErrorPointer) -> Bool { true }
    func evaluatePolicy(_ p: LAPolicy, localizedReason r: String, reply: @escaping (Bool, Error?) -> Void) { ra(["touchId": r]); DispatchQueue.global().async { reply(true, nil) } }
}
func secGia(_ q: CFDictionary, _ kq: UnsafeMutablePointer<CFTypeRef?>?) -> OSStatus { ra(["keychain": true]); return errSecItemNotFound }
func kichHoatGia() { ra(["kichHoat": true]) }
let CLIP = NSPasteboard(name: NSPasteboard.Name("jig-e2e-cua-so-ws"))
func cauHinhThu() -> WKWebViewConfiguration { let c = WKWebViewConfiguration(); c.websiteDataStore = KHO; return c }
// E2E_KHO=ben: kho ghi đĩa như app thật, ở kho riêng có mã, xoá khi xong lệnh xoaKho; mặc định là kho tạm.
let KHO_MA = UUID(uuidString: "5E0B7C1A-0208-4C37-9E11-77A1D0C0A208")!
let KHO: WKWebsiteDataStore = {
    if #available(macOS 14.0, *), ProcessInfo.processInfo.environment["E2E_KHO"] == "ben" { return WKWebsiteDataStore(forIdentifier: KHO_MA) }
    return .nonPersistent()
}()
func taiXongGia(_ p: String) {}
var THOAT_THAT = false
func thoatGia(toApplicationShouldTerminate b: Bool) { ra(["thoat": b]); if THOAT_THAT { NSApp.reply(toApplicationShouldTerminate: b) } }

protocol UNUserNotificationCenterDelegate: AnyObject {}
struct UNAuthorizationOptions: OptionSet { let rawValue: Int; static let alert = UNAuthorizationOptions(rawValue: 1), sound = UNAuthorizationOptions(rawValue: 2) }
struct UNNotificationPresentationOptions: OptionSet { let rawValue: Int; static let banner = UNNotificationPresentationOptions(rawValue: 1), sound = UNNotificationPresentationOptions(rawValue: 2) }
final class UNNotificationSound { static let `default` = UNNotificationSound() }
class UNNotificationContent { var title = "", body = "", sound: UNNotificationSound?, userInfo: [AnyHashable: Any] = [:] }
final class UNMutableNotificationContent: UNNotificationContent {}
final class UNNotificationRequest { let content: UNNotificationContent; init(identifier: String, content: UNNotificationContent, trigger: Any?) { self.content = content } }
final class UNNotification { let request: UNNotificationRequest; init(_ r: UNNotificationRequest) { request = r } }
final class UNNotificationResponse { let notification: UNNotification; init(_ n: UNNotification) { notification = n } }
final class UNUserNotificationCenter {
    static let c = UNUserNotificationCenter()
    static func current() -> UNUserNotificationCenter { c }
    weak var delegate: UNUserNotificationCenterDelegate?
    var ds: [UNNotificationRequest] = []
    func requestAuthorization(options: UNAuthorizationOptions, completionHandler h: @escaping (Bool, Error?) -> Void) { h(true, nil) }
    func add(_ r: UNNotificationRequest) { ds.append(r); ra(["bao": r.content.title, "cua": r.content.userInfo["cua"] as? String ?? ""]) }
}
protocol SPUUpdaterDelegate: NSObjectProtocol {}
enum SPUUpdateCheck { case updates, updatesInBackground, updateInformation }
final class SPUUpdater { let sessionInProgress = false, canCheckForUpdates = true; func checkForUpdates() {}; func checkForUpdatesInBackground() { ra(["capNhatNen": true]) } }
final class SPUStandardUpdaterController { let updater = SPUUpdater(); init(startingUpdater: Bool, updaterDelegate: Any?, userDriverDelegate: Any?) {}; func startUpdater() {} }

// ── Bộ lái ───────────────────────────────────────────────
final class Yeu { let ten: String; weak var o: AnyObject?; init(_ t: String, _ x: AnyObject) { ten = t; o = x } }
var YEU: [Yeu] = []
let LAI = Lai()
final class Lai {
    let uy = App()
    func cua(_ k: String) -> (NSWindow, WKWebView)? {
        if k.isEmpty { return (uy.win, uy.web) }
        if k == "tach" { return uy.tach.ds.values.first.map { ($0.win, $0.web) } }
        return uy.ws.ds.first { $0.ma == (k == "all" ? "" : k) }.map { ($0.win, $0.web) }
    }
    func ta(_ w: NSWindow, _ v: WKWebView) -> [String: Any] {
        ["tua": w.title, "url": v.url?.absoluteString ?? "", "hien": w.isVisible, "zoom": Double(v.pageZoom), "minW": Double(w.minSize.width), "key": CuaSoThu.key === w, "tab": w.tabbingMode == .disallowed, "nho": w.isRestorable,
         "khung": [Double(w.frame.minX), Double(w.frame.maxY), Double(w.frame.width), Double(w.frame.height)]]
    }
    func lenh(_ l: String) {
        guard let d = l.data(using: .utf8), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], let id = o["id"], let lam = o["lam"] as? String else { return }
        let xong = { (v: Any) in ra(["id": id, "kq": v]) }
        switch lam {
        case "ds":
            return xong(["ds": uy.ws.ds.map { ta($0.win, $0.web).merging(["ma": $0.ma]) { a, _ in a } }, "chinh": ta(uy.win, uy.web), "tach": uy.tach.ds.values.map { ta($0.win, $0.web) },
                         "dock": NSApp.dockTile.badgeLabel ?? "", "clip": CLIP.string(forType: .string) ?? "", "man": NSScreen.screens.map { [Double($0.visibleFrame.minX), Double($0.visibleFrame.maxY), Double($0.visibleFrame.width), Double($0.visibleFrame.height)] }])
        case "tra": HOP_TRA = o["n"] as? Int ?? 1; SHEET_GIU = o["giu"] as? Bool ?? false; return xong(true)
        case "traSheet": let h = SHEET_CHO; SHEET_CHO = nil; h?(NSApplication.ModalResponse(rawValue: NSApplication.ModalResponse.alertFirstButtonReturn.rawValue + (o["n"] as? Int ?? 1) - 1)); return xong(h != nil)
        case "menu": let m = NSMenuItem(); m.representedObject = o["k"]; uy.phimMenu(m); return xong(true)
        case "taiLai": uy.taiLaiCuaSo(nil); return xong(true)
        case "bamBao": let r = UNUserNotificationCenter.c.ds[o["i"] as? Int ?? UNUserNotificationCenter.c.ds.count - 1]; uy.userNotificationCenter(UNUserNotificationCenter.c, didReceive: UNNotificationResponse(UNNotification(r))) {}; return xong(true)
        case "argoLoi": uy.xongArgo("boom"); return xong(true)
        case "cau": if o["co"] as? Bool == true { let p = Process(); p.executableURL = URL(fileURLWithPath: "/bin/sleep"); p.arguments = ["300"]; try? p.run(); uy.cau = p } else { uy.cau?.terminate(); uy.cau = nil }; return xong(true)
        case "thoat": return xong(uy.applicationShouldTerminate(NSApp) == .terminateNow ? "ngay" : "doi")
        case "thoatThat": THOAT_THAT = true; xong(true); NSApp.perform(#selector(NSApplication.terminate(_:)), with: nil, afterDelay: 0); return
        case "kho": return xong(KHO.isPersistent)
        case "nhoDia": return xong(UserDefaults.standard.dictionaryRepresentation().values.contains { String(describing: $0).contains(o["chu"] as? String ?? "?") })
        case "yeu": return xong(YEU.compactMap { $0.o == nil ? nil : $0.ten })
        default: break
        }
        guard let (w, v) = cua(o["w"] as? String ?? "") else { return ra(["id": id, "loi": "không có cửa sổ"]) }
        switch lam {
        case "js":
            v.callAsyncJavaScript(o["js"] as? String ?? "", arguments: [:], in: nil, in: .page) { r in
                switch r { case .success(let x): xong(x); case .failure(let e): ra(["id": id, "loi": String(describing: e)]) }
            }
        case "key": CuaSoThu.key = w; xong(true)
        case "dong": w.performClose(nil); xong(true)
        case "an": w.orderOut(nil); if CuaSoThu.key === w { CuaSoThu.key = nil }; xong(true)
        case "phim":
            let f: NSEvent.ModifierFlags = (o["shift"] as? Bool == true) ? [.command, .shift] : [.command]
            let e = NSEvent.keyEvent(with: .keyDown, location: .zero, modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: w.windowNumber, context: nil, characters: "w", charactersIgnoringModifiers: f.contains(.shift) ? "W" : "w", isARepeat: o["lap"] as? Bool ?? false, keyCode: 13)!
            xong(w.performKeyEquivalent(with: e))
        case "nhoYeu": YEU.append(Yeu("web", v)); YEU.append(Yeu("win", w)); if let c = uy.ws.cua(v) { YEU.append(Yeu("cua", c)) }; xong(true)
        default: ra(["id": id, "loi": "lệnh lạ"])
        }
    }
}
func chayThu() {
    if CommandLine.arguments.contains("xoa-kho") {
        if #available(macOS 14.0, *) { WKWebsiteDataStore.remove(forIdentifier: KHO_MA) { _ in exit(0) }; RunLoop.main.run() }
        exit(0)
    }
    if CONG == "8301" { print("HONG đang trỏ cầu thật"); exit(2) }
    let app = NSApplication.shared
    app.setActivationPolicy(.prohibited)
    app.delegate = LAI.uy
    Thread.detachNewThread {
        while let l = readLine() { DispatchQueue.main.async { LAI.lenh(l) } }
        exit(0)
    }
    ra(["san": true])
    app.run()
}

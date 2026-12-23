// Jig: cửa sổ WKWebView cho cầu devops_cau.py. App chạy cầu khi mở và tắt cầu khi thoát, nên không cần LaunchAgent.
import Cocoa
import CommonCrypto
import LocalAuthentication
import Security
import Sparkle
import SQLite3
import UniformTypeIdentifiers
import UserNotifications
import WebKit

#if KIEM
// Bản test: Sparkle mở lại app không kèm biến môi trường, nên cấu hình nằm trong tệp cạnh bundle.
let KIEM_GOC = (Bundle.main.bundlePath as NSString).deletingLastPathComponent
// JIG_HIEN=1 trong kiem-env.txt: bản thử tay (tests/thu_tay.sh) hiện cửa sổ và hộp thoại như app thật; tệp cấu hình và nhật ký thử vẫn dùng.
let KIEM_TEP = FileManager.default.fileExists(atPath: KIEM_GOC + "/kiem-env.txt")
let KIEM_AN = KIEM_TEP && !((try? String(contentsOfFile: KIEM_GOC + "/kiem-env.txt", encoding: .utf8)) ?? "").split(separator: "\n").contains("JIG_HIEN=1")
func ghiKiem(_ s: String) { if KIEM_TEP, let h = FileHandle(forWritingAtPath: KIEM_GOC + "/kiem-log.txt") { h.seekToEndOfFile(); h.write((s + "\n").data(using: .utf8)!); h.closeFile() } }
for d in ((try? String(contentsOfFile: KIEM_GOC + "/kiem-env.txt", encoding: .utf8)) ?? "").split(separator: "\n") {
    let p = d.split(separator: "=", maxSplits: 1).map(String.init)
    if p.count == 2 { setenv(p[0], p[1], 1) }
}
ghiKiem("CHAY so=\(Bundle.main.infoDictionary?["CFBundleVersion"] ?? "?") ban=\(Bundle.main.infoDictionary?["CFBundleShortVersionString"] ?? "?")")
#endif

// MARK: tab-moi-nut (tests/wk_tab.swift ghép cùng đoạn này)
// FR-58: macOS để «Keyboard navigation» tắt thì WebKit cho Tab bỏ qua nút và ô tick, chỉ dừng ở ô nhập. Jig dùng bàn phím là chính, nên đăng ký
// AppleKeyboardUIMode = 2 cho riêng tiến trình này ở registration domain: người dùng chưa đặt gì thì Tab tới mọi phần tử; đã đặt ở System Settings thì vẫn theo họ.
func batTabMoiNut() { UserDefaults.standard.register(defaults: ["AppleKeyboardUIMode": 2]) }
// MARK: het-tab-moi-nut
batTabMoiNut()

let CONG = ProcessInfo.processInfo.environment["CAU_PORT"] ?? "8301"
let GOC = URL(string: "http://127.0.0.1:\(CONG)/")!
let DICH_VU_CU = "fa.cau-jenkins"

// FR-251, AC-406: số bản của app này; app đưa cho cầu qua JIG_SO, cầu trả lại ở /phien-ban.
let SO_APP = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? ""

func hoi(_ duong: String, _ xong: @escaping (Int, Data?) -> Void) {
    var r = URLRequest(url: GOC.appendingPathComponent(duong), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 2)
    r.httpMethod = "GET"
    URLSession.shared.dataTask(with: r) { d, res, _ in
        let ma = (res as? HTTPURLResponse)?.statusCode ?? 0
        DispatchQueue.main.async { xong(ma, d) }
    }.resume()
}

// MARK: tim-python (FR-83, AC-170): cùng thứ tự với bộ dò của cầu (do_may.py), cùng tệp cache. Không văng khi máy không có python3.
let TEP_CONG_CU = ProcessInfo.processInfo.environment["CAU_CONG_CU_TEP"] ?? NSHomeDirectory() + "/.config/fa-cau/cong-cu.json"
func chayDuoc(_ p: String) -> Bool { p.hasPrefix("/") && FileManager.default.isExecutableFile(atPath: p) }
func docCongCu() -> [String: Any] { (FileManager.default.contents(atPath: TEP_CONG_CU).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? [:] }

// Chạy một lệnh, quá hạn thì giết: login shell của người dùng có thể treo vì .zshrc.
func hoiLenh(_ lenh: [String], han: Double = 3) -> String? {
    let p = Process(), ra = Pipe()
    p.executableURL = URL(fileURLWithPath: lenh[0])
    p.arguments = Array(lenh.dropFirst())
    p.standardInput = FileHandle.nullDevice
    p.standardOutput = ra
    p.standardError = FileHandle.nullDevice
    do { try p.run() } catch { return nil }
    let het = Date().addingTimeInterval(han)
    while p.isRunning && Date() < het { usleep(50_000) }
    if p.isRunning { kill(p.processIdentifier, SIGKILL); p.waitUntilExit(); return nil }
    return String(decoding: ra.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
}

// FR-251, AC-406: tiến trình cầu đang nghe cổng (lsof, ps có sẵn trên macOS). Chỉ nhận tiến trình có devops_cau.py trong dòng lệnh.
func cauNgheCong() -> (pid: pid_t, lenh: String)? {
    guard let ra = hoiLenh(["/usr/sbin/lsof", "-nP", "-iTCP:\(CONG)", "-sTCP:LISTEN", "-t"]) else { return nil }
    for d in ra.split(separator: "\n") {
        guard let pid = pid_t(d.trimmingCharacters(in: .whitespaces)), pid > 1, let l = hoiLenh(["/bin/ps", "-o", "args=", "-p", String(pid)]) else { continue }
        let lenh = l.trimmingCharacters(in: .whitespacesAndNewlines)
        if lenh.contains("devops_cau.py") { return (pid, lenh) }
    }
    return nil
}

func timPython() -> String? {
    let env = ProcessInfo.processInfo.environment
    if let p = env["CAU_PYTHON"], !p.isEmpty { return chayDuoc(p) ? p : nil }
    if let m = docCongCu()["python3"] as? [String: Any], let p = m["duong"] as? String, chayDuoc(p), p != "/usr/bin/python3" { return p }
    if let p = ["/opt/homebrew/bin/python3", "/usr/local/bin/python3", "/opt/local/bin/python3"].first(where: chayDuoc) { return p }
    // /usr/bin/python3 chỉ là vỏ khi chưa có Command Line Tools: gọi nó sẽ bật hộp cài Xcode.
    if chayDuoc("/usr/bin/python3"), let d = hoiLenh(["/usr/bin/xcode-select", "-p"]), !d.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return "/usr/bin/python3" }
    let sh = env["CAU_CONG_CU_SHELL"] ?? env["SHELL"] ?? "/bin/zsh"
    guard chayDuoc(sh), let ra = hoiLenh([sh, "-ilc", "command -v python3"]) else { return nil }
    return ra.split(separator: "\n").map(String.init).last { chayDuoc($0) && $0 != "/usr/bin/python3" }
}

func luuPython(_ p: String) {
    var d = docCongCu()
    d["python3"] = ["duong": p, "luc": Int(Date().timeIntervalSince1970), "nguon": "nguoi-dung"]
    let u = URL(fileURLWithPath: TEP_CONG_CU)
    try? FileManager.default.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    if let b = try? JSONSerialization.data(withJSONObject: d, options: [.prettyPrinted, .sortedKeys]) { try? b.write(to: u, options: .atomic) }
}

// Không tìm thấy thì hỏi người dùng chọn tệp python3; đường đã chọn phải trả lời "Python 3.", rồi mới lưu vào cache chung với cầu.
func python() -> String? {
    if let p = timPython() { return p }
    #if KIEM
    if KIEM_AN { ghiKiem("KHONG-PYTHON"); return nil }
    #endif
    var loi = ""
    while true {
        let a = NSAlert()
        a.messageText = "Jig needs Python 3"
        a.informativeText = loi + "Jig could not find python3 on this Mac. Install it with: brew install python, or xcode-select --install, then open Jig again. If it is already installed, choose the python3 file."
        a.addButton(withTitle: "Choose python3…")
        a.addButton(withTitle: "Quit")
        guard a.runModal() == .alertFirstButtonReturn else { return nil }
        let o = NSOpenPanel()
        o.canChooseFiles = true
        o.canChooseDirectories = false
        o.allowsMultipleSelection = false
        o.showsHiddenFiles = true
        o.treatsFilePackagesAsDirectories = true
        o.directoryURL = URL(fileURLWithPath: FileManager.default.fileExists(atPath: "/opt/homebrew/bin") ? "/opt/homebrew/bin" : "/usr/local/bin")
        guard o.runModal() == .OK, let u = o.url else { continue }
        if chayDuoc(u.path), let v = hoiLenh([u.path, "--version"]), v.hasPrefix("Python 3.") { luuPython(u.path); return u.path }
        loi = "\(u.path) is not Python 3. "
    }
}

func thongBao(_ s: String) {
    #if KIEM
    if KIEM_AN { return ghiKiem("BAO " + s) }
    #endif
    let a = NSAlert()
    a.messageText = "Jig"
    a.informativeText = s
    a.runModal()
}

#if KIEM
// Đi hết đường cập nhật của Sparkle mà không mở cửa sổ nào.
final class DriverThu: NSObject, SPUUserDriver {
    func show(_ r: SPUUpdatePermissionRequest, reply: @escaping (SUUpdatePermissionResponse) -> Void) { reply(SUUpdatePermissionResponse(automaticUpdateChecks: false, sendSystemProfile: false)) }
    func showUserInitiatedUpdateCheck(cancellation: @escaping () -> Void) {}
    // AC-635: lượt nền có bản mới chỉ báo (hộp chuẩn chờ người dùng bấm Install), không tải, không cài; lượt bấm tay đi tiếp tới cài như cũ.
    // AC-638: JIG_GIU_HOP=1 giữ hộp của lượt bấm tay mở (không trả lời) để e2e đo mốc rơi vào lúc người dùng còn đang ở hộp Sparkle.
    let giuHop = ProcessInfo.processInfo.environment["JIG_GIU_HOP"] == "1"
    var hopCho: ((SPUUserUpdateChoice) -> Void)?
    func showUpdateFound(with i: SUAppcastItem, state: SPUUserUpdateState, reply: @escaping (SPUUserUpdateChoice) -> Void) {
        if !state.userInitiated { ghiKiem("BAO \(i.versionString)"); return reply(.dismiss) }
        if giuHop { ghiKiem("HOP \(i.versionString)"); hopCho = reply; return }
        ghiKiem("THAY \(i.versionString)"); reply(.install)
    }
    func showUpdateReleaseNotes(with d: SPUDownloadData) {}
    func showUpdateReleaseNotesFailedToDownloadWithError(_ e: Error) {}
    func showUpdateNotFoundWithError(_ e: Error, acknowledgement: @escaping () -> Void) { ghiKiem("KHONG-CO-BAN-MOI"); acknowledgement() }
    func showUpdaterError(_ e: Error, acknowledgement: @escaping () -> Void) { ghiKiem("LOI \((e as NSError).code)"); acknowledgement() }
    func showDownloadInitiated(cancellation: @escaping () -> Void) {}
    func showDownloadDidReceiveExpectedContentLength(_ n: UInt64) {}
    func showDownloadDidReceiveData(ofLength n: UInt64) {}
    func showDownloadDidStartExtractingUpdate() {}
    func showExtractionReceivedProgress(_ p: Double) {}
    func showReady(toInstallAndRelaunch reply: @escaping (SPUUserUpdateChoice) -> Void) { ghiKiem("SAN-SANG"); reply(.install) }
    func showInstallingUpdate(withApplicationTerminated t: Bool, retryTerminatingApplication r: @escaping () -> Void) {}
    func showUpdateInstalledAndRelaunched(_ r: Bool, acknowledgement: @escaping () -> Void) { acknowledgement() }
    func dismissUpdateInstallation() {}
}
#endif

// Cập nhật từ tệp nhận tay, không có server. Sparkle không tải được file://, nên mở server 127.0.0.1 tạm cho đúng một lần cài.
// Server không cần tin: Sparkle kiểm chữ ký EdDSA của gói với khoá công khai trong app, gói bị sửa thì không cài.
final class CapNhat: NSObject, SPUUpdaterDelegate {
    var feed: String?
    var phucVu: Process?
    var thu: URL?
    var daChay = false
    #if KIEM
    let driver = DriverThu()
    lazy var updater = SPUUpdater(hostBundle: .main, applicationBundle: .main, userDriver: driver, delegate: self)
    func batDau() { do { try updater.start() } catch { ghiKiem("LOI-KHOI-DONG \(error)") } }
    // AC-633, AC-636: bản thử chỉ kiểm nền khi kiem-env.txt có JIG_KIEM_NEN=1; JIG_MOC=HH:MM:SS,… thay ba mốc để e2e không phải chờ giờ thật.
    let nenThu = ProcessInfo.processInfo.environment["JIG_KIEM_NEN"] == "1"
    let moc = ProcessInfo.processInfo.environment["JIG_MOC"].map(CapNhat.docMoc) ?? CapNhat.MOC
    #else
    lazy var ctl = SPUStandardUpdaterController(startingUpdater: false, updaterDelegate: self, userDriverDelegate: nil)
    var updater: SPUUpdater { ctl.updater }
    func batDau() { ctl.startUpdater() }
    let nenThu = true
    let moc = CapNhat.MOC
    #endif

    func feedURLString(for u: SPUUpdater) -> String? { feed }
    func updater(_ u: SPUUpdater, didFinishUpdateCycleFor c: SPUUpdateCheck, error e: Error?) {
        if c == .updatesInBackground { xongNen(e) }
        else if c == .updates, feed == nil, !CapNhat.laLoiMang(e) { luu.set(bayGio(), forKey: CapNhat.KHOA_CUOI) }  // Q-3: bấm tay qua mạng tính là đã kiểm; cài từ tệp (feed cục bộ) không tính
        don()
    }

    // FR-299, D-121, AC-636: kiểm nền chỉ khi Info.plist khai feed mạng (bản --fork bỏ khoá này) và không phải bản thử mặc định. Cổng nằm trước lúc khởi động updater:
    // updater của fork không được khởi động, không thì hộp chuẩn có thể báo cấu hình sai.
    func batDauNen() {
        guard Bundle.main.object(forInfoDictionaryKey: "SUFeedURL") != nil, nenThu else { return }
        kiemNen = true
        if !daChay { batDau(); daChay = true }
        henMoc()
        DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in self?.kiemMoc("mo") }  // bù mốc đã lỡ khi app tắt, không chen lúc khởi động
        // Máy ngủ thì Timer không nổ; thức thì chờ mạng lên rồi mới bù, gọi ngay lúc thức thì Wi-Fi chưa có và lượt hỏng im lặng.
        NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didWakeNotification, object: nil, queue: .main) { [weak self] _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 60) { self?.kiemMoc("thuc"); self?.henMoc() }
        }
        // Lưới an toàn rẻ: chưa tới mốc thì kiemMoc không gửi gì. Cũng là lúc thử lại mốc bị lỗi mạng (Q-1).
        NotificationCenter.default.addObserver(forName: NSApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in self?.kiemMoc("kich-hoat") }
        for n in [Notification.Name.NSSystemClockDidChange, .NSSystemTimeZoneDidChange, .NSCalendarDayChanged] {
            NotificationCenter.default.addObserver(forName: n, object: nil, queue: .main) { [weak self] _ in self?.henMoc() }
        }
    }

    // MARK: moc-kiem (tests/moc_kiem.swift ghép đoạn này vào một lớp giả có updater, phucVu, daChay, moc)
    // FR-299, D-121: kiểm appcast nền ở 08:00, 12:00, 17:30 giờ máy. Bộ hẹn của Sparkle vẫn tắt; Jig hẹn một Timer tới mốc kế rồi gọi checkForUpdatesInBackground:
    // có bản mới thì hộp chuẩn (Skip và hộp đang mở do Sparkle lo), không có hay lỗi thì im. Lỡ nhiều mốc (app tắt, máy ngủ) thì bù một lần cho mốc gần nhất.
    static let MOC = [(8, 0, 0), (12, 0, 0), (17, 30, 0)]
    static let KHOA_CUOI = "JigKiemNenCuoi"  // lần kiểm cuối (Date), domain theo bundle id: fork và bản thử tự tách
    static let THU_TOI_DA = 3  // Q-1: lỗi mạng thì thử lại ở lần thức hay kích hoạt kế, tối đa 3 lần cho một mốc
    enum Viec { case kiem, bo, lui }
    var kiemNen = false
    var luu = UserDefaults.standard
    var lich = Calendar.autoupdatingCurrent  // theo múi giờ máy, kể cả khi người dùng đổi lúc app đang chạy
    var bayGio: () -> Date = { Date() }
    var hen: Timer?
    var thuMoc: Date?, soLanThu = 0, dangNenTu: Date?

    static func docMoc(_ s: String) -> [(Int, Int, Int)] {
        s.split(separator: ",").compactMap { m in
            let p = m.split(separator: ":").compactMap { Int($0.trimmingCharacters(in: .whitespaces)) }
            return p.count >= 2 && p.count <= 3 ? (p[0], p[1], p.count == 3 ? p[2] : 0) : nil
        }
    }

    static func cacMoc(_ now: Date, _ moc: [(Int, Int, Int)], _ lich: Calendar, ngay: [Int]) -> [Date] {
        let dau = lich.startOfDay(for: now)
        return ngay.flatMap { d in
            moc.compactMap { h, m, g in lich.date(byAdding: .day, value: d, to: dau).flatMap { lich.date(bySettingHour: h, minute: m, second: g, of: $0) } }
        }
    }

    // Mốc gần nhất đã qua (≤ now), tìm trong hôm qua và hôm nay.
    static func mocGanNhat(_ now: Date, _ moc: [(Int, Int, Int)], _ lich: Calendar) -> Date? { cacMoc(now, moc, lich, ngay: [-1, 0]).filter { $0 <= now }.max() }

    // Mốc kế tiếp (> now), tìm trong hôm nay và ngày mai.
    static func mocKe(_ now: Date, _ moc: [(Int, Int, Int)], _ lich: Calendar) -> Date? { cacMoc(now, moc, lich, ngay: [0, 1]).filter { $0 > now }.min() }

    // Chỉ kiểm khi lần cuối cũ hơn mốc gần nhất: lỡ bao nhiêu mốc cũng chỉ một mốc gần nhất, nên bù đúng một lần. Đồng hồ lùi (cuoi ở tương lai) thì không kiểm.
    static func kiemNeuDen(now: Date, cuoi: Date?, moc: [(Int, Int, Int)], lich: Calendar) -> Viec {
        guard let m = mocGanNhat(now, moc, lich) else { return .bo }
        guard let c = cuoi else { return .kiem }
        if c > now { return .lui }
        return c < m ? .kiem : .bo
    }

    // Lỗi đáng thử lại: không đọc được appcast (SUAppcastError) hay lỗi URL. Không có bản mới (SUNoUpdateError), Skip, đóng hộp thì mốc đó xong.
    static func laLoiMang(_ e: Error?) -> Bool {
        guard let n = e as NSError? else { return false }
        return n.domain == NSURLErrorDomain || n.code == 1002 || (n.userInfo[NSUnderlyingErrorKey] as? NSError)?.domain == NSURLErrorDomain
    }

    func kiemMoc(_ vi: String) {
        let now = bayGio()
        guard kiemNen else { return }
        if let t = dangNenTu, now.timeIntervalSince(t) < 600, now >= t { return }  // lượt nền của Jig còn chạy: chờ nó xong, không ghi gì
        dangNenTu = nil
        switch CapNhat.kiemNeuDen(now: now, cuoi: luu.object(forKey: CapNhat.KHOA_CUOI) as? Date, moc: moc, lich: lich) {
        case .bo: return
        case .lui: luu.set(now, forKey: CapNhat.KHOA_CUOI)
        case .kiem:
            // Đang cài từ tệp, hộp cũ chưa trả lời hay lượt bấm tay đang chạy: người dùng đang ở trong lượt cập nhật rồi, mốc này coi như xong.
            if phucVu != nil || (daChay && updater.sessionInProgress) {
                #if KIEM
                ghiKiem("NEN-BAN \(vi)")
                #endif
                return luu.set(now, forKey: CapNhat.KHOA_CUOI)
            }
            let m = CapNhat.mocGanNhat(now, moc, lich)
            if m != thuMoc { thuMoc = m; soLanThu = 0 }
            soLanThu += 1
            dangNenTu = now
            #if KIEM
            ghiKiem("NEN \(vi) lan=\(soLanThu)")
            #endif
            updater.checkForUpdatesInBackground()
        }
    }

    func xongNen(_ e: Error?) {
        dangNenTu = nil
        #if KIEM
        ghiKiem("NEN-XONG \((e as NSError?)?.code ?? 0)")
        #endif
        if !CapNhat.laLoiMang(e) || soLanThu >= CapNhat.THU_TOI_DA { luu.set(bayGio(), forKey: CapNhat.KHOA_CUOI) }
    }

    // Timer một lần tới mốc kế, ở mode .common để vẫn nổ khi đang mở NSOpenPanel hay kéo menu. Nổ xong thì hẹn mốc sau.
    func henMoc() {
        hen?.invalidate()
        hen = nil
        guard kiemNen, let t = CapNhat.mocKe(bayGio(), moc, lich) else { return }
        let h = Timer(fire: t, interval: 0, repeats: false) { [weak self] _ in self?.kiemMoc("moc"); self?.henMoc() }
        RunLoop.main.add(h, forMode: .common)
        hen = h
    }
    // MARK: het-moc-kiem

    func don() {
        phucVu?.terminate()
        phucVu = nil
        if let t = thu { try? FileManager.default.removeItem(at: t) }
        thu = nil
        feed = nil  // FR-250: lượt sau không dùng lại cổng server tạm đã đóng
    }

    // FR-250, D-121 (thay D-91): lượt bấm Check for Updates… Kiểm nền theo mốc ở khối moc-kiem. feed = nil thì Sparkle đọc feed khai trong Info.plist (D-90), mã không tự đặt feed mạng.
    func kiemMang() {
        guard phucVu == nil else { return thongBao("An update is already being installed.") }
        feed = nil
        if !daChay { batDau(); daChay = true }
        updater.checkForUpdates()
    }

    func mo(_ tep: URL) {
        guard phucVu == nil, !(daChay && updater.sessionInProgress) else { return thongBao("An update is already being installed.") }
        let t = FileManager.default.temporaryDirectory.appendingPathComponent("jig-update-" + UUID().uuidString)
        thu = t
        let g = Process()
        g.executableURL = URL(fileURLWithPath: "/usr/bin/ditto")
        g.arguments = ["-x", "-k", tep.path, t.path]
        g.standardError = FileHandle.nullDevice
        do { try g.run() } catch { don(); return thongBao("Could not open this update file.") }
        g.waitUntilExit()
        guard g.terminationStatus == 0, FileManager.default.fileExists(atPath: t.appendingPathComponent("appcast.xml").path) else { don(); return thongBao("This is not a Jig update file.") }
        let p = Process(), ra = Pipe()
        guard let py = python() else { don(); return thongBao("Jig needs Python 3 to install this update.") }
        p.executableURL = URL(fileURLWithPath: py)
        p.arguments = ["-I", "-c", "import functools,http.server as h,sys;c=functools.partial(h.SimpleHTTPRequestHandler,directory=sys.argv[1]);s=h.ThreadingHTTPServer(('127.0.0.1',0),c);print(s.server_port,flush=True);s.serve_forever()", t.path]
        p.standardOutput = ra
        p.standardError = FileHandle.nullDevice
        do { try p.run() } catch { don(); return thongBao("Could not start the update.") }
        phucVu = p
        guard let cong = Int(String(decoding: ra.fileHandleForReading.availableData, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)) else { don(); return thongBao("Could not start the update.") }
        feed = "http://127.0.0.1:\(cong)/appcast.xml"
        if !daChay { batDau(); daChay = true }
        updater.checkForUpdates()
    }
}

// MARK: xem-truoc (tests/wk_lai.swift dựng cùng đoạn này)
// Script trong xem trước HTML không đáng tin. WebKit bỏ qua CSP `webrtc 'block'`, nên xoá API trước khi script của trang chạy, ở mọi khung vì khung con có window riêng. Jig không dùng WebRTC.
let TAT_WEBRTC = "delete window.RTCPeerConnection;delete window.webkitRTCPeerConnection"
// frame-src của trang /ssh phải có cầu và dải ttyd vì terminal cần, nên CSP không ngăn được khung xem trước tự chuyển sang đó. Jig không bao giờ đổi URL của khung này, nó dựng khung mới.
func chanXemTruoc(_ a: WKNavigationAction) -> Bool {
    guard let f = a.targetFrame, !f.isMainFrame, f.request.url?.absoluteString.hasPrefix("about:srcdoc") == true else { return false }
    return a.request.url?.scheme != "about"
}
// Trang đã được bấm một lần thì gọi focus() giành được phím của mọi khung, kể cả khi đang ẩn. Chỉ khung bị giành mới biết, nên nghe ngay trong khung xem trước, ở world riêng để script của trang không gỡ hay giả được.
let THE_GIOI_XEM = WKContentWorld.world(name: "jig-xem")
// Ghi giờ ngay lúc nhận focus: trang lớn có thể chặn luồng chính lâu sau cú bấm, giờ lúc xử lý tin không còn nói gì.
let NGHE_FOCUS = "if(location.protocol==='about:')addEventListener('focus',()=>webkit.messageHandlers.xemFocus.postMessage(Date.now()))"
func baoGianh(_ gio: Double) -> String { "document.querySelector('#ssh-khung iframe')?.contentWindow.jigGianh?.(\(gio))" }
// WKWebView gửi phím vào khung có focus mà tiến trình app biết sau cùng. Trang giành rồi trang SSH trả focus thì tiến trình web đã đổi, nhưng app chỉ biết
// khi nghe tin về, nên phím gõ trong khe đó vẫn đi vào khung xem trước, mà khung đó vừa bị gỡ: phím mất (D-ac53-tab-an). Từ lúc nghe trang giành tới lúc
// jigGianh chạy xong, giữ phím lại rồi gửi theo đúng thứ tự: tin focus của trang đi trước câu trả lời của evaluateJavaScript nên lúc đó app đã biết khung mới.
final class GiuPhim {
    private var het: TimeInterval = 0, luot = 0
    private var cho: [NSEvent] = []
    private var gui: (NSEvent) -> Void = { _ in }
    // Trả true là đã giữ, nơi gọi không gửi phím này nữa.
    func nhan(_ e: NSEvent) -> Bool {
        guard e.type == .keyDown || e.type == .keyUp, het > 0 else { return false }
        if ProcessInfo.processInfo.systemUptime > het { tha(); return false }
        cho.append(e)
        return true
    }
    func giu(_ gui: @escaping (NSEvent) -> Void) {
        self.gui = gui
        het = ProcessInfo.processInfo.systemUptime + 0.3
        luot += 1
        let l = luot
        // Trang SSH treo thì cũng không giữ phím quá 0,3 s.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in if self?.luot == l { self?.tha() } }
    }
    func tha() {
        het = 0
        let c = cho
        cho = []
        c.forEach(gui)
    }
}
func baoGianh(_ w: WKWebView, _ gio: Double, _ g: GiuPhim, _ gui: @escaping (NSEvent) -> Void) {
    g.giu(gui)
    w.evaluateJavaScript(baoGianh(gio)) { _, _ in g.tha() }
}
// Cú bấm vào xem trước cũng làm khung nhận focus, và sự kiện chuột trong khung không tới trang cha, nên app báo chỗ bấm. Cửa sổ quay lại cũng trả focus về khung cũ.
func baoBam(_ w: WKWebView, _ e: NSEvent) -> String {
    let p = w.convert(e.locationInWindow, from: nil)
    let z = w.pageZoom  // FR-125: điểm của cửa sổ sang px của trang
    return "document.querySelector('#ssh-khung iframe')?.contentWindow.jigBam?.(\(p.x / z),\((w.isFlipped ? p.y : w.bounds.height - p.y) / z))"
}
let BAO_KICH_HOAT = "document.querySelector('#ssh-khung iframe')?.contentWindow.jigBam?.()"
// CSP không xét <link rel=preconnect> hay dns-prefetch, kể cả thẻ do script chèn, nên trang mở được TCP và tra DNS tới đích tuỳ ý, kể cả khi JS tắt. Không có API công khai để tắt, nên đi qua danh sách tính năng; tên đổi thì không làm gì, tests/e2e_xem_wk.cjs sẽ đỏ.
func tatKetNoiTruoc(_ p: WKPreferences) {
    let ds = NSSelectorFromString("_features"), dat = NSSelectorFromString("_setEnabled:forFeature:")
    guard WKPreferences.responds(to: ds), p.responds(to: dat), let l = WKPreferences.perform(ds)?.takeUnretainedValue() as? [NSObject] else { return }
    typealias Dat = @convention(c) (AnyObject, Selector, Bool, AnyObject) -> Void
    let goi = unsafeBitCast(p.method(for: dat), to: Dat.self)
    for f in l where ["LinkPreconnect", "DNSPrefetchingEnabled"].contains(f.value(forKey: "key") as? String ?? "") { goi(p, dat, false, f) }
}
// Chỉ nhận tên phím dạng cmd+shift+p, để chuỗi lạ không lọt vào JS của khung chính.
func baoPhimMenu(_ k: Any) -> String? {
    guard let s = k as? String, !s.isEmpty, s.count <= 40, s.range(of: "^[a-z0-9+ ]+$", options: .regularExpression) != nil else { return nil }
    return "postMessage({jig:'phim',k:'\(s)'},location.origin)"
}
// Khung xem trước Markdown, HTML khi Run JS tắt: sandbox rỗng nên không script nào chạy được, kể cả world riêng. Phím Jig gõ ở đó do menu của app bắt.
// Phím tắt của menu đi trước trang (đo trên WebKit thật ở tests/e2e_xem_wk.cjs), nên ở mọi khung menu là đường của các phím này; lệnh giống hệt lệnh phim.js báo.
let PHIM_MENU: [(String, String, NSEvent.ModifierFlags, String)] = [
    ("Go to File…", "p", [.command], "cmd+p"), ("Show All Commands…", "P", [.command, .shift], "cmd+shift+p"), ("Open Host…", "o", [.command], "cmd+o"),
    ("Search in Folder…", "F", [.command, .shift], "cmd+shift+f"), ("Toggle Sidebar", "b", [.command], "cmd+b"), ("Toggle Terminal Panel", "j", [.command], "cmd+j"),
    ("Toggle Preview", "V", [.command, .shift], "cmd+shift+v"), ("Move Terminal to New Window", "N", [.command, .shift], "cmd+shift+n"),
    ("Activity", "A", [.command, .shift], "cmd+shift+a"),
    // ⌘R làm mới dữ liệu màn đang xem (lệnh Refresh); tải lại cả cửa sổ còn ở View › Reload Window, không phím. ⌘, mở Setup, ⌘/ mở bảng phím.
    ("Refresh", "r", [.command], "cmd+r"), ("Open Setup", ",", [.command], "cmd+comma"), ("Keyboard Shortcuts", "/", [.command], "cmd+slash"),
]
func menuPhim(_ dich: AnyObject, _ hanh: Selector) -> NSMenuItem {
    let i = NSMenuItem(), c = NSMenu(title: "Go")
    for (t, k, m, ten) in PHIM_MENU { let x = NSMenuItem(title: t, action: hanh, keyEquivalent: k); x.keyEquivalentModifierMask = m; x.target = dich; x.representedObject = ten; c.addItem(x) }
    i.submenu = c
    return i
}
// MARK: het-xem-truoc

// MARK: giao-dien (tests/e2e_gd_wk.sh dựng cùng đoạn này)
// FR-125: cỡ người dùng chọn ở Setup › Appearance. Trang báo qua webkit.messageHandlers.giaoDien {theme, co}; app nhớ ở UserDefaults để áp
// ngay lúc mở, trước khi trang nạp. NSApp.appearance luôn tối (D-26) cho thanh tiêu đề, menu và prefers-color-scheme của mọi trang; cỡ là pageZoom.
final class GiaoDien {
    static let CO = [90, 100, 110, 125]
    private let kho: UserDefaults
    private(set) var theme = "auto", co = 100
    init(kho: UserDefaults = .standard) {
        self.kho = kho
        if let x = GiaoDien.hopLe(["theme": kho.string(forKey: "JigTheme") ?? "auto", "co": kho.object(forKey: "JigCo") as? Int ?? 100]) { (theme, co) = x }
    }
    static func hopLe(_ b: Any) -> (String, Int)? {
        guard let d = b as? [String: Any], let t = d["theme"] as? String, let c = d["co"] as? Int, ["auto", "light", "dark"].contains(t), CO.contains(c) else { return nil }
        return (t, c)
    }
    func nhan(_ b: Any) -> Bool {
        guard let x = GiaoDien.hopLe(b) else { return false }
        (theme, co) = x
        kho.set(theme, forKey: "JigTheme"); kho.set(co, forKey: "JigCo")
        return true
    }
    // D-26 (Q-M9): Jig Midnight chỉ có theme tối, nên app luôn darkAqua (thanh tiêu đề, menu, prefers-color-scheme của mọi trang), bỏ chọn sáng/tối của 1.22.
    // theme của trang vẫn nhận và nhớ (trang cũ còn gửi) nhưng không đổi bề ngoài; cỡ (pageZoom) vẫn theo Setup › Appearance.
    var beNgoai: NSAppearance? { NSAppearance(named: .darkAqua) }
    var tiLe: CGFloat { CGFloat(co) / 100 }
    func ap(_ w: WKWebView) { if w.pageZoom != tiLe { w.pageZoom = tiLe } }
}
// MARK: het-giao-dien

// MARK: cua-so-tach (tests/wk_tach.swift dựng cùng đoạn này)
// FR-90: tab terminal ra cửa sổ riêng. Trang SSH báo {lam:'tach', host, tab, ten, keo}; app mở NSWindow chứa /ssh/tach?host=&tab=@id, cùng
// processPool, websiteDataStore và script tiêm (terminal_ime.js, phim.js) như cửa sổ chính. Mỗi tab một cửa sổ, macOS nhớ khung theo tab.
// Trạng thái Phiên không mở SSE riêng: mọi WKWebView chung network process, một host chỉ có 6 kết nối HTTP/1.1, mỗi SSE giữ một. Cửa sổ chính
// chuyển từng ảnh mới qua đây ({lam:'trang-thai', k}) tới mọi cửa sổ phụ.
func hopLeTach(_ s: String, _ mau: String) -> Bool { s.range(of: mau, options: .regularExpression) != nil }
let HOST_TACH = "^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$", TAB_TACH = "^@[0-9]{1,9}$"
// Chỗ đặt cửa sổ phụ, toạ độ màn hình của AppKit (gốc dưới trái). tha: điểm thả (AC-187), góc trên trái ở đó, kẹp trong màn hình chứa điểm.
// Không có điểm thả: khung đã nhớ nếu còn chạm một màn hình (màn hình phụ đã rút thì không), không thì giữa màn hình chính.
func khungTach(cu: NSRect?, tha: NSPoint?, co: NSSize, manHinh: [NSRect], chinh: NSRect) -> NSRect {
    let kep = { (m: NSRect, s: NSSize) in NSSize(width: min(s.width, m.width), height: min(s.height, m.height)) }
    if let p = tha {
        let m = manHinh.first(where: { $0.contains(p) }) ?? chinh, s = kep(m, cu?.size ?? co)
        let x = max(m.minX, min(p.x - 40, m.maxX - s.width)), y = max(m.minY, min(p.y + 12 - s.height, m.maxY - s.height))
        return NSRect(x: x, y: y, width: s.width, height: s.height)
    }
    if let c = cu, manHinh.contains(where: { $0.intersects(c) }) { return c }
    let s = kep(chinh, cu?.size ?? co)
    return NSRect(x: chinh.midX - s.width / 2, y: chinh.midY - s.height / 2, width: s.width, height: s.height)
}
final class CuaSoTach: NSObject, NSWindowDelegate {
    let host: String, tab: String, win: NSWindow, web: WKWebView
    private var theoTen: NSKeyValueObservation?
    private var dangDong = false
    private let xong: (CuaSoTach) -> Void
    // win: cửa sổ trống do QuanLyTach.taoCuaSo dựng; man: khung dùng được của mọi màn hình và của màn hình chính (có thanh menu) lúc mở.
    init(host: String, tab: String, ten: String, cfg: WKWebViewConfiguration, goc: URL, tha: NSPoint?, uy: (WKUIDelegate & WKNavigationDelegate)?, win c: NSWindow, man: ([NSRect], NSRect), xong: @escaping (CuaSoTach) -> Void) {
        self.host = host; self.tab = tab; self.xong = xong
        let w = WKWebView(frame: .zero, configuration: cfg)
        web = w; win = c
        super.init()
        web.uiDelegate = uy; web.navigationDelegate = uy
        if #available(macOS 13.3, *) { web.isInspectable = true }
        win.isReleasedWhenClosed = false
        win.title = "\(host) · \(ten)"
        win.minSize = NSSize(width: 360, height: 200)
        win.contentView = web
        win.delegate = self
        // Khung đã nhớ đọc thẳng từ chuỗi macOS ghi ("x y w h …"): AppKit tự kéo khung lạc vào màn hình nó chọn (màn hình đang dùng),
        // không phải màn hình chính; khungTach quyết định thay.
        let nho = "JigTach \(host) \(tab)", so = (UserDefaults.standard.string(forKey: "NSWindow Frame \(nho)") ?? "").split(separator: " ").compactMap { Double($0) }
        let cu = so.count >= 4 ? NSRect(x: so[0], y: so[1], width: so[2], height: so[3]) : nil
        win.setFrameAutosaveName(nho)
        win.setFrame(khungTach(cu: cu, tha: tha, co: win.frame.size, manHinh: man.0, chinh: man.1), display: false)
        theoTen = web.observe(\.title, options: [.new]) { [weak self] w, _ in if let t = w.title, !t.isEmpty { self?.win.title = t } }
        var u = URLComponents(url: goc.appendingPathComponent("ssh/tach"), resolvingAgainstBaseURL: false)!
        u.queryItems = [URLQueryItem(name: "host", value: host), URLQueryItem(name: "tab", value: tab)]
        web.load(URLRequest(url: u.url!))
    }
    // Đóng cửa sổ. ve true (Move to Main Window, Bring back, trang không trả lời): trang báo cầu {"t":"ve"} trước, tab về cửa sổ chính ngay;
    // trang treo thì 0,5 s sau vẫn đóng. ve false: tab đã tắt (AC-189) hay Phiên đã hết, không có gì để trả.
    func dong(ve: Bool) {
        if dangDong { return }
        dangDong = true
        var roi = false
        let xongDong = { [weak self] in
            guard let self = self, !roi else { return }
            roi = true
            self.win.close()
        }
        guard ve else { return xongDong() }
        web.evaluateJavaScript("window.jigVe ? jigVe() : 0") { _, _ in xongDong() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { xongDong() }
    }
    // Nút đỏ (AC-189, Phương 18/11): đóng tab terminal như ⌘W, không trả tab về. Trang phụ hỏi Host, hỏi người dùng nếu cần, rồi tự báo
    // {lam:'dong'}. Trang không có jigDong hay không trả lời trong 1 s thì trả tab về như trước (dong ve), không tắt mù.
    func windowShouldClose(_ s: NSWindow) -> Bool {
        if dangDong { return true }
        var traLoi = false
        web.evaluateJavaScript("window.jigDong ? jigDong() : false") { [weak self] kq, _ in
            traLoi = true
            if (kq as? Bool) != true { self?.dong(ve: true) }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in if !traLoi { self?.dong(ve: true) } }
        return false
    }
    func windowWillClose(_ n: Notification) {
        theoTen = nil
        xong(self)
    }
}
final class QuanLyTach {
    private(set) var ds: [String: CuaSoTach] = [:]
    let goc: URL
    private let cauHinh: () -> WKWebViewConfiguration
    private weak var uy: (AnyObject & WKUIDelegate & WKNavigationDelegate)?
    private let chinh: () -> NSWindow?
    // vao: phím của app gõ ở cửa sổ phụ mà thuộc cửa sổ chính (⌘O, ⌘⇧P…); nơi dùng đưa cửa sổ chính lên rồi chạy phím đó.
    var vao: (String) -> Void = { _ in }
    // sauMo: áp cỡ giao diện (FR-125) cho cửa sổ phụ vừa mở
    var sauMo: (WKWebView) -> Void = { _ in }
    // Chỗ test thay được (tests/wk_tach.swift): cửa sổ trống, và màn hình đang có (màn hình phụ đã rút).
    var taoCuaSo: () -> NSWindow = { NSWindow(contentRect: NSRect(x: 0, y: 0, width: 900, height: 560), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false) }
    var manHinh: () -> ([NSRect], NSRect) = {
        let ds = NSScreen.screens.map(\.visibleFrame)
        return (ds, ds.first ?? NSRect(x: 0, y: 0, width: 1440, height: 900))  // màn hình chính là màn hình có thanh menu (screens[0]), không phải NSScreen.main
    }
    init(goc: URL, cauHinh: @escaping () -> WKWebViewConfiguration, uy: (AnyObject & WKUIDelegate & WKNavigationDelegate)?, chinh: @escaping () -> NSWindow?) {
        self.goc = goc; self.cauHinh = cauHinh; self.uy = uy; self.chinh = chinh
    }
    func cua(_ w: WKWebView?) -> CuaSoTach? { ds.values.first { $0.web === w } }
    func cua(_ w: NSWindow?) -> CuaSoTach? { ds.values.first { $0.win === w } }
    // Tin của handler jigCuaSo, đã qua kiểm origin. tuChinh: tin từ cửa sổ chính (tach, trang-thai); tin khác chỉ nhận từ đúng cửa sổ phụ.
    func nhan(_ d: [String: Any], tu w: WKWebView?, tuChinh: Bool) {
        guard let lam = d["lam"] as? String else { return }
        if tuChinh {
            if lam == "trang-thai", let k = d["k"] { tiep(k) }
            if lam == "tach" { mo(d) }
            // Bring back ở cửa sổ chính (mọi tab đã tách): đóng cửa sổ phụ của tab đó theo đúng đường của ⌘W
            if lam == "ve", let h = d["host"] as? String, let t = d["tab"] as? String { ds[h + "\n" + t]?.dong(ve: true) }
            return
        }
        guard let c = cua(w) else { return }
        if lam == "ve" { c.dong(ve: true) } else if lam == "dong" { c.dong(ve: false) } else if lam == "phim", let k = d["k"] as? String { vao(k) }
    }
    // keo (AC-187): con trỏ còn trong cửa sổ chính là kéo hỏng hay thả lại chỗ cũ, không mở gì.
    func mo(_ d: [String: Any], chuot: NSPoint = NSEvent.mouseLocation) {
        guard let h = d["host"] as? String, let t = d["tab"] as? String, hopLeTach(h, HOST_TACH), hopLeTach(t, TAB_TACH) else { return }
        let ten = String(((d["ten"] as? String) ?? "Terminal").prefix(80)), keo = (d["keo"] as? Bool) ?? false
        if keo, let w = chinh(), w.isVisible, w.frame.contains(chuot) { return }
        if let c = ds[h + "\n" + t] { return c.win.makeKeyAndOrderFront(nil) }
        let c = CuaSoTach(host: h, tab: t, ten: ten, cfg: cauHinh(), goc: goc, tha: keo ? chuot : nil, uy: uy, win: taoCuaSo(), man: manHinh()) { [weak self] c in _ = self?.ds.removeValue(forKey: c.host + "\n" + c.tab) }
        ds[h + "\n" + t] = c
        sauMo(c.web)
        c.win.makeKeyAndOrderFront(nil)
    }
    func tiep(_ k: Any) {
        for c in ds.values { c.web.callAsyncJavaScript("window.jigTrangThai && jigTrangThai(k)", arguments: ["k": k], in: nil, in: .page, completionHandler: nil) }
    }
}
// MARK: het-cua-so-tach

// MARK: cua-so-ws (tests/wk_cua_so_ws.swift chạy cùng cả tệp này)
// FR-137, AC-208: workspace ở cửa sổ riêng. Khung báo webkit.messageHandlers.cuaSoWs {ma, ten}; app mở NSWindow chứa GOC/?cua=phu&ws=<ma>, cùng kho,
// script tiêm và handler với cửa sổ chính (như cửa sổ tách SSH). Không nhớ qua lần mở app: mở lại chỉ có cửa sổ chính. Mọi chuỗi từ trang là dữ liệu không tin được.
let TOI_DA_WS = 4, DAI_HOI_WS = 20000
// Mã workspace: rỗng (All projects) hay đúng tám chữ số hex thường, so từng byte.
func maWs(_ v: Any?) -> String? {
    guard let s = v as? String, s.isEmpty || (s.utf8.count == 8 && s.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) }) else { return nil }
    return s
}
func congCuWs(_ v: Any?) -> String? {
    guard let s = v as? String, (1...20).contains(s.utf8.count), s.utf8.first != 45, s.utf8.allSatisfy({ (97...122).contains($0) || $0 == 45 }) else { return nil }
    return s
}
// Chữ của trang hiện ở thanh tiêu đề và hộp hỏi: bỏ ký tự điều khiển, xuống dòng, ký tự vô hình và đảo chiều chữ, rồi cắt. prefix theo scalar trước để một chữ mang cả nghìn dấu không lọt.
func chuSachWs(_ v: Any?, _ dai: Int) -> String {
    let bo: Set<Unicode.GeneralCategory> = [.control, .format, .lineSeparator, .paragraphSeparator, .privateUse, .surrogate, .unassigned]
    var u = String.UnicodeScalarView()
    u.append(contentsOf: ((v as? String) ?? "").unicodeScalars.lazy.filter { !bo.contains($0.properties.generalCategory) }.prefix(dai * 4))
    return String(String(u).prefix(dai)).trimmingCharacters(in: .whitespaces)
}
func tenWs(_ v: Any?, _ ma: String) -> String { let t = chuSachWs(v, 40); return t.isEmpty ? (ma.isEmpty ? "All projects" : "Workspace") : t }
func cungGoc(_ u: URL, _ goc: URL) -> Bool { u.scheme == goc.scheme && u.host == goc.host && u.port == goc.port }
func tuGoc(_ m: WKScriptMessage, _ goc: URL) -> Bool { m.frameInfo.securityOrigin.host == goc.host && m.frameInfo.securityOrigin.port == goc.port }
// Cửa sổ phụ không ra ngoài GOC: khung chính chỉ ở /?cua=phu&ws=<mã>, mất tham số là thành cửa sổ chính thứ hai (ghi mặc định của app, nạp /ssh). Khung con cùng
// nguồn, trừ /ssh: SSH chỉ ở cửa sổ chính. Link ngoài sang trình duyệt như cửa sổ chính. chinh nil là link mở tab mới, createWebViewWith xử lý.
// Mã workspace ở địa chỉ của cửa sổ phụ; nil khi địa chỉ không phải /?cua=phu&ws=<mã> của GOC.
func maUrlWs(_ u: URL, _ goc: URL) -> String? {
    let q = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems ?? []
    guard cungGoc(u, goc), u.path == "/", q.filter({ $0.name == "cua" }).map(\.value) == ["phu"] else { return nil }
    let w = q.filter { $0.name == "ws" }
    return w.count == 1 ? maWs(w[0].value) : nil
}
enum DiWs { case tiep, chan, ngoai }
func diWs(_ u: URL?, chinh: Bool?, tai: Bool, goc: URL) -> DiWs {
    guard let u = u else { return .chan }
    if tai { return cungGoc(u, goc) || u.scheme == "data" || u.absoluteString.hasPrefix("blob:http://\(goc.host ?? ""):\(goc.port ?? 0)/") ? .tiep : .chan }
    guard let chinh = chinh else { return .tiep }
    if chinh {
        if maUrlWs(u, goc) != nil { return .tiep }
        return ["http", "https"].contains(u.scheme ?? "") && !["127.0.0.1", "localhost", goc.host ?? ""].contains(u.host ?? "") ? .ngoai : .chan
    }
    return u.scheme == "about" || (cungGoc(u, goc) && u.path != "/ssh" && !u.path.hasPrefix("/ssh/")) ? .tiep : .chan
}
func raTruocWs(_ w: NSWindow) {
    if w.isMiniaturized { w.deminiaturize(nil) }
    w.makeKeyAndOrderFront(nil)
}
// Việc dở của một cửa sổ: "" là không có, nil là trang không trả lời (treo, văng, hàm lỗi) nên không biết, phải hỏi người dùng.
func viecDoWs(_ w: WKWebView, _ xong: @escaping (String?) -> Void) {
    var roi = false
    let tra = { (v: String?) in if !roi { roi = true; xong(v) } }
    w.evaluateJavaScript("window.jigCuaSoDo ? String(jigCuaSoDo() || '') : ''") { kq, loi in tra(loi == nil ? (kq as? String).map { chuSachWs($0, 300) } : nil) }
    DispatchQueue.main.asyncAfter(deadline: .now() + 1) { tra(nil) }
}
// ⌘W đóng cửa sổ như macOS, bắt trước trang: phim.js báo ⌘W lên Khung, ở cửa sổ chính phím đó đóng tab terminal. Giữ phím thì chỉ lần bấm đầu có tác dụng.
final class NSWindowWs: NSWindow {
    override func performKeyEquivalent(with e: NSEvent) -> Bool {
        guard e.type == .keyDown, e.modifierFlags.intersection([.command, .shift, .option, .control]) == .command, e.charactersIgnoringModifiers?.lowercased() == "w" else { return super.performKeyEquivalent(with: e) }
        if !e.isARepeat { performClose(nil) }
        return true
    }
}
final class CuaSoWs: NSObject, NSWindowDelegate {
    let id = UUID().uuidString, win: NSWindow, web: WKWebView
    private(set) var ma = "", ten = ""
    private let dau: URL
    private var dangDong = false, dangHoi = false, theo: [NSKeyValueObservation] = []
    private let xong: (CuaSoWs) -> Void
    init(ma: String, ten: String, cfg: WKWebViewConfiguration, goc: URL, uy: (WKUIDelegate & WKNavigationDelegate)?, win: NSWindow, xong: @escaping (CuaSoWs) -> Void) {
        var u = URLComponents(url: goc, resolvingAgainstBaseURL: false)!
        u.queryItems = [URLQueryItem(name: "cua", value: "phu"), URLQueryItem(name: "ws", value: ma)]
        dau = u.url!
        self.win = win; self.xong = xong
        let w = WKWebView(frame: .zero, configuration: cfg)
        web = w
        super.init()
        doi(ma, ten)
        web.uiDelegate = uy; web.navigationDelegate = uy
        if #available(macOS 13.3, *) { web.isInspectable = true }
        win.isReleasedWhenClosed = false
        win.isRestorable = false  // thoát rồi mở lại: chỉ cửa sổ chính
        win.tabbingMode = .disallowed  // «Prefer tabs» của macOS không gộp cửa sổ phụ vào cửa sổ chính
        win.contentView = web
        win.delegate = self
        // Đổi workspace ngay trong cửa sổ: trang giữ địa chỉ (replaceState) và document.title «Jig · <tên>» đúng workspace đang dùng. Giá trị khác khuôn thì giữ cái đang có.
        theo = [
            web.observe(\.url, options: [.new]) { [weak self] w, _ in if let self = self, let m = w.url.flatMap({ maUrlWs($0, goc) }) { self.doi(m, self.ten) } },
            web.observe(\.title, options: [.new]) { [weak self] w, _ in
                guard let self = self, let t = w.title, t.hasPrefix("Jig · ") else { return }
                let s = chuSachWs(String(t.dropFirst(6)), 40)
                if !s.isEmpty { self.doi(self.ma, s) }
            },
        ]
        web.load(URLRequest(url: dau))
    }
    private func doi(_ m: String, _ t: String) { ma = m; ten = t; win.title = "Jig · \(t)" }
    // Có việc dở thì hỏi bằng hộp gắn vào đúng cửa sổ này; các cửa sổ khác vẫn dùng được.
    private func hoiRoi(_ tua: String, _ bo: String, _ nut: String, _ lam: @escaping () -> Void) {
        if dangHoi || dangDong { return }
        dangHoi = true
        viecDoWs(web) { [weak self] v in
            guard let self = self, !self.dangDong else { return }
            if v == "" { self.dangHoi = false; return lam() }
            let a = NSAlert()
            a.messageText = tua
            a.informativeText = v.map { "\(bo) discards \($0)." } ?? "This window is not responding. Anything unsaved in it will be lost."
            a.addButton(withTitle: "Stay")
            a.addButton(withTitle: nut)
            if self.win.isMiniaturized { self.win.deminiaturize(nil) }
            a.beginSheetModal(for: self.win) { [weak self] k in
                self?.dangHoi = false
                if k == .alertSecondButtonReturn { lam() }
            }
        }
    }
    func taiLai() {
        hoiRoi("Reload the window?", "Reload", "Reload") { [weak self] in
            guard let self = self else { return }
            if self.web.url == nil { self.web.load(URLRequest(url: self.dau)) } else { self.web.reload() }
        }
    }
    func windowShouldClose(_ s: NSWindow) -> Bool {
        if dangDong { return true }
        hoiRoi("Close this window?", "Closing", "Close") { [weak self] in
            self?.dangDong = true
            self?.win.close()
        }
        return false
    }
    // Đóng là bỏ hẳn: trang dừng ngay (nạp trang rỗng, kể cả khi macOS còn giữ WKWebView một lúc), không còn delegate, không còn ai giữ cửa sổ. Không đụng
    // userContentController: nó là của chung với cửa sổ chính.
    func windowWillClose(_ n: Notification) {
        dangDong = true
        theo = []
        web.uiDelegate = nil; web.navigationDelegate = nil
        web.stopLoading()
        web.loadHTMLString("", baseURL: nil)
        win.delegate = nil
        win.contentView = nil
        xong(self)
    }
}
final class QuanLyWs {
    private(set) var ds: [CuaSoWs] = []
    let goc: URL
    private let cauHinh: () -> WKWebViewConfiguration
    private weak var uy: (AnyObject & WKUIDelegate & WKNavigationDelegate)?
    private let chinh: () -> WKWebView?
    // hoiClaude: câu hỏi sang hoiClaude của cửa sổ chính, trả false khi ở đó trả 'loi' hay không trả lời được.
    var hoiClaude: (String, @escaping (Bool) -> Void) -> Void = { _, xong in xong(false) }
    // vao: mở công cụ ở cửa sổ chính (SSH). sauMo: áp cỡ giao diện (FR-125) cho cửa sổ vừa mở.
    var vao: (String) -> Void = { _ in }
    var sauMo: (CuaSoWs) -> Void = { _ in }
    init(goc: URL, cauHinh: @escaping () -> WKWebViewConfiguration, uy: (AnyObject & WKUIDelegate & WKNavigationDelegate)?, chinh: @escaping () -> WKWebView?) {
        self.goc = goc; self.cauHinh = cauHinh; self.uy = uy; self.chinh = chinh
    }
    func cua(_ w: WKWebView?) -> CuaSoWs? { ds.first { $0.web === w } }
    // Hộp hỏi đang gắn vào cửa sổ phụ thì cửa sổ key là hộp đó.
    func cua(_ w: NSWindow?) -> CuaSoWs? { ds.first { $0.win === (w?.sheetParent ?? w) } }
    func cua(id: String?) -> CuaSoWs? { ds.first { $0.id == id } }
    // Tin của handler cuaSoWs, đã qua kiểm origin. Chỉ nhận từ cửa sổ chính và cửa sổ phụ của workspace; cửa sổ tách SSH không mở được gì.
    func nhan(_ d: [String: Any], tu w: WKWebView?) {
        guard let w = w, cua(w) != nil || w === chinh() else { return }
        if let t = d["chinh"] {
            guard let c = cua(w), let t = congCuWs(t) else { return }
            guard let q = d["claude"] else { return vao(t) }
            // Ask Claude từ cửa sổ phụ (FR-107): câu hỏi đi thẳng sang cửa sổ chính, không ghi log, không lưu đĩa, app không giữ lại. Không tới nơi thì cửa sổ đã hỏi được báo.
            guard t == "ssh", let q = q as? String, !q.isEmpty else { return }
            guard q.utf16.count <= DAI_HOI_WS else { return noi("That question is too long for Claude. Ask about less text.", w) }
            let id = c.id
            return hoiClaude(q) { [weak self] duoc in
                if !duoc, let c = self?.cua(id: id) { self?.noi("Claude may not have your question. Check the main Jig window.", c.web) }
            }
        }
        guard let m = maWs(d["ma"]) else { return }
        if let c = ds.first(where: { $0.ma == m }) { return raTruocWs(c.win) }
        guard ds.count < TOI_DA_WS else { return noi("Jig keeps up to \(TOI_DA_WS) workspace windows. Close one first.", w) }
        mo(m, tenWs(d["ten"], m), w.window)
    }
    func noi(_ s: String, _ w: WKWebView) { w.callAsyncJavaScript("window.baoNho && window.baoNho(t)", arguments: ["t": s], in: nil, in: .page, completionHandler: nil) }
    private func mo(_ ma: String, _ ten: String, _ tu: NSWindow?) {
        let k = tu?.frame ?? NSRect(x: 0, y: 0, width: 1360, height: 860), b = CGFloat(28 * (ds.count + 1)), man = NSScreen.screens.map(\.visibleFrame)
        let win = NSWindowWs(contentRect: NSRect(origin: .zero, size: k.size), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        let c = CuaSoWs(ma: ma, ten: ten, cfg: cauHinh(), goc: goc, uy: uy, win: win) { [weak self] c in self?.ds.removeAll { $0 === c } }
        // Lệch dần từ cửa sổ đã gọi; khungTach kẹp vào màn hình chứa điểm đó (điểm thả là góc trên trái cộng 40, trừ 12).
        win.setFrame(khungTach(cu: k, tha: NSPoint(x: k.minX + b + 40, y: k.maxY - b - 12), co: k.size, manHinh: man, chinh: man.first ?? k), display: false)
        ds.append(c)
        sauMo(c)
        win.makeKeyAndOrderFront(nil)
    }
    // Việc dở của cửa sổ chính và mọi cửa sổ phụ, hỏi cùng lúc: câu cho hộp Quit, cửa sổ chính trước, rồi theo thứ tự mở. Chưa có cửa sổ phụ thì không hỏi gì thêm (SM-WC1).
    func viecDo(_ xong: @escaping ([String]) -> Void) {
        if ds.isEmpty { return xong([]) }
        let cac = (chinh().map { [("The main window", $0)] } ?? []) + ds.map { ($0.ten, $0.web) }
        var tra = [String](repeating: "", count: cac.count), con = cac.count
        for (i, c) in cac.enumerated() {
            viecDoWs(c.1) { v in
                tra[i] = v.map { $0.isEmpty ? "" : "\(c.0): \($0) will be lost" } ?? "\(c.0) is not responding. Anything unsaved in it will be lost"
                con -= 1
                if con == 0 { xong(tra.filter { !$0.isEmpty }) }
            }
        }
    }
}
// MARK: het-cua-so-ws

// MARK: argo-dang-nhap (tests/wk_argo.swift dựng cùng đoạn này)
// Đi qua /auth/login của chính Argo: Microsoft trả về callback web của Argo, địa chỉ app Azure đã đăng ký. Kiểu `argocd login --sso` cần localhost:8085, app Azure không có (AADSTS50011).
// Cookie argocd.token là HttpOnly, chỉ app đọc được. Token đi thẳng tới cầu, không qua JS của trang nào. Không nhập hộ tài khoản, không in token.
func ghepArgo(_ ds: [HTTPCookie], _ host: String) -> [HTTPCookie] {
    func so(_ c: HTTPCookie) -> Int { Int(c.name.split(separator: "-").last ?? "") ?? 0 }
    return ds.filter { c in
        let d = c.domain.hasPrefix(".") ? String(c.domain.dropFirst()) : c.domain
        return (host == d || host.hasSuffix("." + d)) && c.name.range(of: #"^argocd\.token(-\d+)?$"#, options: .regularExpression) != nil
    }.sorted { so($0) < so($1) }
}

// Chrome đang dùng: mở tab ở hồ sơ máy đang chọn, người dùng đăng nhập như thường. Cookie HttpOnly và Chrome chặn cổng debug trên hồ sơ mặc định, nên chỉ còn đọc kho cookie của hồ sơ đó.
// Chỉ đọc hàng argocd.token của đúng host Argo. Khoá Chrome Safe Storage mở được mọi cookie, nên chỉ xin khi đã thấy hàng cần đọc, chỉ giữ trong bộ nhớ và bỏ ngay khi xong.
func urlArgo(_ goc: URL) -> URL {
    var c = URLComponents(url: goc.appendingPathComponent("auth/login"), resolvingAgainstBaseURL: false)!
    c.queryItems = [URLQueryItem(name: "return_url", value: goc.appendingPathComponent("applications").absoluteString)]
    return c.url!
}

func conHanArgo(_ t: String) -> Bool {
    let p = t.replacingOccurrences(of: #"^\d+:"#, with: "", options: .regularExpression).split(separator: ".")
    guard p.count == 3 else { return false }
    var s = p[1].replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    s += String(repeating: "=", count: (4 - s.count % 4) % 4)
    guard let d = Data(base64Encoded: s), let k = try? JSONSerialization.jsonObject(with: d) as? [String: Any], let het = k["exp"] as? Double else { return false }
    return het > Date().timeIntervalSince1970 + 60
}

func hoSoChrome(_ thuMuc: String) -> [String] {
    let d = FileManager.default.contents(atPath: thuMuc + "/Local State")
    let p = (d.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any])?["profile"] as? [String: Any]
    if let t = p?["last_used"] as? String, !t.isEmpty { return [t] }
    return ((p?["last_active_profiles"] as? [String]) ?? []).prefix(1) + (p?["last_active_profiles"] == nil ? ["Default"] : [])
}

// macOS chặn app đọc dữ liệu của app khác (TCC): open trả EPERM, trước đây bị coi như chưa có cookie nên Jig chờ hết giờ. Chỉ mở rồi đóng, không đọc gì.
func chromeBiChan(_ thuMuc: String) -> Bool {
    let f = open(thuMuc + "/Local State", O_RDONLY)
    if f >= 0 { close(f); return false }
    return errno == EPERM || errno == EACCES
}

// Cầu cắt câu báo ở 200 ký tự (argo_app_report).
func cauChromeBiChan(_ app: String) -> String {
    "macOS blocks \(app) from reading Chrome. Turn on \(app) in System Settings › Privacy & Security › Full Disk Access, quit and reopen it, then sign in again. Or paste the cookie."
}

func docCookieChrome(_ tep: String, _ host: String) -> [(ten: String, host: String, ma: Data)] {
    guard FileManager.default.fileExists(atPath: tep), let duong = tep.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) else { return [] }
    var db: OpaquePointer?, cau: OpaquePointer?
    defer { sqlite3_finalize(cau); sqlite3_close(db) }
    // immutable: Chrome giữ khoá tệp. Đọc trúng lúc đang ghi thì lượt sau đọc lại, không chép cookie ra đĩa.
    guard sqlite3_open_v2("file:\(duong)?mode=ro&immutable=1", &db, SQLITE_OPEN_READONLY | SQLITE_OPEN_URI, nil) == SQLITE_OK,
          sqlite3_prepare_v2(db, "SELECT name,host_key,encrypted_value FROM cookies WHERE host_key IN (?1,?2) AND (name='argocd.token' OR name LIKE 'argocd.token-%')", -1, &cau, nil) == SQLITE_OK else { return [] }
    let chep = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
    sqlite3_bind_text(cau, 1, host, -1, chep)
    sqlite3_bind_text(cau, 2, "." + host, -1, chep)
    var ra: [(ten: String, host: String, ma: Data)] = []
    while sqlite3_step(cau) == SQLITE_ROW {
        guard let a = sqlite3_column_text(cau, 0), let b = sqlite3_column_text(cau, 1), let c = sqlite3_column_blob(cau, 2) else { continue }
        ra.append((String(cString: a), String(cString: b), Data(bytes: c, count: Int(sqlite3_column_bytes(cau, 2)))))
    }
    return ra.filter { $0.ten.range(of: #"^argocd\.token(-\d+)?$"#, options: .regularExpression) != nil }.sorted { (Int($0.ten.split(separator: "-").last ?? "") ?? 0) < (Int($1.ten.split(separator: "-").last ?? "") ?? 0) }
}

func khoaChrome(_ mk: String) -> Data? {
    var k = [UInt8](repeating: 0, count: 16)
    let m = Array(mk.utf8).map { Int8(bitPattern: $0) }, muoi = Array("saltysalt".utf8)
    return CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2), m, m.count, muoi, muoi.count, CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA1), 1003, &k, 16) == 0 ? Data(k) : nil
}

func giaiChrome(_ d: Data, _ khoa: Data, _ host: String) -> String? {
    guard d.count > 3, d.prefix(3) == Data("v10".utf8) else { return nil }
    let vao = [UInt8](d.dropFirst(3)), iv = [UInt8](repeating: 0x20, count: 16), k = [UInt8](khoa)
    var ra = [UInt8](repeating: 0, count: vao.count + 16), n = 0
    guard CCCrypt(CCOperation(kCCDecrypt), CCAlgorithm(kCCAlgorithmAES), CCOptions(kCCOptionPKCS7Padding), k, k.count, iv, vao, vao.count, &ra, ra.count, &n) == 0 else { return nil }
    var bam = [UInt8](repeating: 0, count: 32)
    let h = Array(host.utf8)
    CC_SHA256(h, CC_LONG(h.count), &bam)
    var t = Array(ra.prefix(n))
    if t.count >= 32, Array(t.prefix(32)) == bam { t.removeFirst(32) }  // Chrome mới gắn băm của host trước giá trị
    return String(bytes: t, encoding: .utf8)
}

func matKhauChrome() -> String? {
    let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "Chrome Safe Storage", kSecAttrAccount as String: "Chrome", kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
    var kq: CFTypeRef?
    guard SecItemCopyMatching(q as CFDictionary, &kq) == errSecSuccess, let d = kq as? Data else { return nil }
    return String(data: d, encoding: .utf8)
}

func guiTokenArgo(_ cau: URL, _ t: String, _ xong: @escaping (String?) -> Void) {
    var r = URLRequest(url: cau.appendingPathComponent("cai-dat/argo"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 40)
    r.httpMethod = "POST"
    r.setValue("application/json", forHTTPHeaderField: "Content-Type")
    r.setValue("http://\(cau.host ?? "127.0.0.1"):\(cau.port ?? 0)", forHTTPHeaderField: "Origin")
    r.httpBody = try? JSONSerialization.data(withJSONObject: ["token": t])
    URLSession.shared.dataTask(with: r) { d, _, _ in
        let k = d.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
        DispatchQueue.main.async { xong(k?["ok"] as? Bool == true ? nil : (k?["loi"] as? String) ?? "Jig could not save the Argo sign-in.") }
    }.resume()
}

final class ArgoChrome {
    let goc: URL, cau: URL, thuMuc: String, matKhau: () -> String?, moTab: (URL) -> Bool, xong: (String?) -> Void, han: Double
    var hen: Timer?, khoa: Data?, daThu = "", dangDoc = false, het = Date(), daHuy = false
    var biChan: () -> Void = {}  // macOS chặn đọc Chrome: app mở System Settings
    // Nhật ký từng bước cho cầu: mỗi bước một lần mỗi lượt, chỉ tên bước và số đếm, không có cookie hay token.
    var buoc: (String, String) -> Void = { _, _ in }, daGhi: Set<String> = []
    func ghi(_ t: String, _ c: String = "") { if daGhi.insert(t).inserted { buoc(t, c) } }

    init(goc: URL, cau: URL, thuMuc: String, han: Double = 300, matKhau: @escaping () -> String?, moTab: @escaping (URL) -> Bool, xong: @escaping (String?) -> Void) {
        self.goc = goc; self.cau = cau; self.thuMuc = thuMuc; self.han = han; self.matKhau = matKhau; self.moTab = moTab; self.xong = xong
    }

    // Thử quyền trước khi mở tab, ngoài luồng chính: macOS có thể hỏi và chờ người dùng ở lần đọc đầu. Bị chặn thì báo ngay, không để người dùng đăng nhập rồi chờ.
    func mo() {
        DispatchQueue.global().async { [weak self] in
            guard let chan = self.map({ chromeBiChan($0.thuMuc) }) else { return }
            DispatchQueue.main.async {
                guard let s = self, !s.daHuy else { return }
                if chan { s.ghi("chrome-bi-chan"); s.biChan(); return s.dong(cauChromeBiChan(Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String ?? "Jig")) }
                s.moTabVaCho()
            }
        }
    }

    func moTabVaCho() {
        if !moTab(urlArgo(goc)) { ghi("mo-chrome-loi"); return dong("Chrome could not be opened.") }
        het = Date().addingTimeInterval(han)
        ghi("cho-cookie", "han=\(Int(han))s")
        hen = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in self?.xem() }
    }

    func dong(_ loi: String?) { hen?.invalidate(); hen = nil; khoa = nil; xong(loi) }

    // Người dùng bấm Cancel: thôi hỏi cookie, bỏ khoá, không gọi xong. Lượt đọc đang chạy thấy hen == nil thì bỏ.
    func huy() { hen?.invalidate(); hen = nil; khoa = nil; daHuy = true }

    func xem() {
        // Hết giờ xét trước dangDoc: hộp hỏi Keychain nằm sau cửa sổ khác làm luồng đọc kẹt, mốc hết giờ vẫn phải tới.
        if Date() > het {
            ghi(dangDoc ? "het-han-cho-keychain" : "het-han")
            return dong(dangDoc ? "macOS is still asking to let Jig read Chrome Safe Storage. Look for the dialog behind other windows, allow it, then sign in again." : "Jig did not see an Argo sign-in in Chrome. Chrome can take 30 seconds to save it, so try again, or paste the cookie in Setup.")
        }
        if dangDoc { return }
        dangDoc = true
        DispatchQueue.global().async { [weak self] in
            guard let s = self else { return }
            let host = s.goc.host ?? ""
            let hoSo = hoSoChrome(s.thuMuc)
            let manh = hoSo.lazy.map { h -> [(ten: String, host: String, ma: Data)] in
                let g = s.thuMuc + "/" + h
                return docCookieChrome(g + "/Network/Cookies", host) + docCookieChrome(g + "/Cookies", host)
            }.first { !$0.isEmpty } ?? []
            // immutable bỏ qua tệp -wal: Chrome mà ghi kiểu WAL thì cookie mới nằm ở đó. Ghi số byte để nhật ký nói được, không đọc nội dung.
            let wal = hoSo.flatMap { h in ["/Network/Cookies-wal", "/Cookies-wal"].map { s.thuMuc + "/" + h + $0 } }.compactMap { (try? FileManager.default.attributesOfItem(atPath: $0))?[.size] as? Int }.reduce(0, +)
            var loi: String?, token = ""
            if !manh.isEmpty {
                if s.khoa == nil { DispatchQueue.main.async { s.ghi("xin-keychain") }; s.khoa = s.matKhau().flatMap(khoaChrome) }  // macOS có thể hỏi và chờ người dùng ở đây
                if let k = s.khoa {
                    token = manh.compactMap { giaiChrome($0.ma, k, $0.host) }.joined()
                } else { loi = "macOS did not let Jig read Chrome Safe Storage. Allow it and try again, or paste the cookie in Setup." }
            }
            DispatchQueue.main.async {
                if s.hen == nil { return }
                s.ghi("ho-so", "ho_so=\(hoSo.joined(separator: ",")) wal=\(wal)")
                if manh.isEmpty { s.ghi("chua-thay-cookie") } else { s.ghi("thay-cookie", "manh=\(manh.count)") }
                if let l = loi { s.ghi("keychain-tu-choi"); s.dangDoc = false; return s.dong(l) }
                if !manh.isEmpty, token.isEmpty { s.ghi("giai-cookie-loi") }
                if !token.isEmpty, !conHanArgo(token) { s.ghi("cookie-het-han") }
                if token.isEmpty || token == s.daThu || !conHanArgo(token) { s.dangDoc = false; return }
                s.daThu = token
                s.ghi("gui-token")
                guiTokenArgo(s.cau, token) { l in s.dangDoc = false; s.ghi(l == nil ? "cau-nhan-token" : "cau-tu-choi-token"); s.dong(l) }
            }
        }
    }
}

// Máy không có Chrome: đăng nhập trong cửa sổ của Jig.
final class DangNhapArgo: NSObject, WKNavigationDelegate, WKUIDelegate, NSWindowDelegate {
    let goc: URL, cau: URL, an: Bool, xong: (String?) -> Void
    var win: NSWindow!, web: WKWebView!, hen: Timer?, daThu = "", dangGui = false

    init(goc: URL, cau: URL, an: Bool = false, xong: @escaping (String?) -> Void) { self.goc = goc; self.cau = cau; self.an = an; self.xong = xong }

    func mo() {
        let cfg = WKWebViewConfiguration()
        // Kho riêng: phiên Microsoft ở lại cho lần sau nhưng các trang của Jig không chạm tới. Bản macOS cũ không có kho riêng, cookie Argo vẫn bị xoá ngay sau khi lấy.
        if #available(macOS 14.0, *) { cfg.websiteDataStore = WKWebsiteDataStore(forIdentifier: UUID(uuidString: "6A1F0C52-3B7E-4E0B-9C55-2D1E8A4F7B10")!) }
        cfg.applicationNameForUserAgent = "Version/18.0 Safari/605.1.15"
        web = WKWebView.init(frame: .zero, configuration: cfg)
        web.navigationDelegate = self
        web.uiDelegate = self
        win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 960, height: 760), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        win.title = "Sign in to Argo"
        win.isReleasedWhenClosed = false
        win.contentView = web
        win.delegate = self
        if an { win.setFrameOrigin(NSPoint(x: -4000, y: -4000)); win.orderBack(nil) } else { win.center(); win.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true) }
        // Cookie cũ không được tính là lần đăng nhập mới.
        xoaCookie { [weak self] in
            guard let s = self else { return }
            s.web.load(URLRequest(url: urlArgo(s.goc)))
            s.hen = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak s] _ in s?.xem() }
        }
    }

    func xoaCookie(_ sau: @escaping () -> Void) {
        let kho = web.configuration.websiteDataStore.httpCookieStore
        kho.getAllCookies { ds in
            let nhom = DispatchGroup()
            for c in ghepArgo(ds, self.goc.host ?? "") { nhom.enter(); kho.delete(c) { nhom.leave() } }
            nhom.notify(queue: .main, execute: sau)
        }
    }

    func xem() {
        if dangGui { return }
        web.configuration.websiteDataStore.httpCookieStore.getAllCookies { [weak self] ds in
            guard let s = self else { return }
            let t = ghepArgo(ds, s.goc.host ?? "").map(\.value).joined()
            if t.isEmpty || t == s.daThu || s.dangGui { return }
            s.daThu = t
            s.gui(t)
        }
    }

    func gui(_ t: String) {
        dangGui = true
        guiTokenArgo(cau, t) { loi in
            self.dangGui = false
            if let l = loi { self.bao(l) } else { self.xoaCookie { self.dong(nil) } }
        }
    }

    func bao(_ s: String) {
        if an { return dong(s) }
        let a = NSAlert()
        a.messageText = "Argo sign-in failed"
        a.informativeText = s
        a.beginSheetModal(for: win)
    }

    func dong(_ loi: String?) {
        hen?.invalidate()
        hen = nil
        win.delegate = nil
        win.close()
        xong(loi)
    }

    func windowWillClose(_ n: Notification) { hen?.invalidate(); hen = nil; xong("closed") }

    // Trang đăng nhập có thể mở cửa sổ con: giữ trong cùng cửa sổ, không rơi ra trình duyệt vì cookie phải về kho này.
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        w.load(a.request)
        return nil
    }

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void) {
        let u = a.request.url
        let duoc = u?.scheme == "https" || u?.scheme == "about" || (u?.scheme == "http" && u?.host == goc.host)
        h(duoc && !a.shouldPerformDownload ? .allow : .cancel)
    }
}
// MARK: het-argo-dang-nhap

// Báo cầu app đang làm gì với đăng nhập Argo, để trang hiện đang chờ, lỗi, huỷ. Chỉ có trạng thái và câu lỗi, không bao giờ có token.
func guiTrangArgo(_ cau: URL, _ d: [String: Any], _ xong: @escaping (Bool) -> Void) {
    var r = URLRequest(url: cau.appendingPathComponent("argo/app"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 5)
    r.httpMethod = "POST"
    r.setValue("application/json", forHTTPHeaderField: "Content-Type")
    r.setValue("http://\(cau.host ?? "127.0.0.1"):\(cau.port ?? 0)", forHTTPHeaderField: "Origin")
    r.httpBody = try? JSONSerialization.data(withJSONObject: d)
    URLSession.shared.dataTask(with: r) { d, _, _ in
        let k = d.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
        DispatchQueue.main.async { xong(k?["ok"] as? Bool == true) }
    }.resume()
}

// MARK: dat-lai-ma (tests/wk_argo.swift dựng cùng đoạn này)
// Quên mã xác nhận: macOS hỏi Touch ID hoặc mật khẩu máy. Cầu chỉ nhận lệnh kèm khoá trong tệp mà trang không đọc được, nên JS của trang không tự đặt lại được.
let TEP_KHOA_APP = ProcessInfo.processInfo.environment["CAU_KHOA_APP_TEP"] ?? NSHomeDirectory() + "/.config/fa-cau/cau-app.khoa"

func xacThucMac(_ xong: @escaping (Bool) -> Void) {
    let c = LAContext()
    var e: NSError?
    guard c.canEvaluatePolicy(.deviceOwnerAuthentication, error: &e) else { return DispatchQueue.main.async { xong(false) } }
    c.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "reset the Jig confirmation code") { ok, _ in DispatchQueue.main.async { xong(ok) } }
}

func datLaiMa(cau: URL, tepKhoa: String, xacThuc: (@escaping (Bool) -> Void) -> Void, xong: @escaping (String?) -> Void) {
    xacThuc { ok in
        guard ok else { return xong("") }  // người dùng huỷ: không báo lỗi
        guard let k = try? String(contentsOfFile: tepKhoa, encoding: .utf8), !k.isEmpty else { return xong("Quit and reopen Jig, then try again.") }
        var r = URLRequest(url: cau.appendingPathComponent("cai-dat/ma/dat-lai"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.setValue("http://\(cau.host ?? "127.0.0.1"):\(cau.port ?? 0)", forHTTPHeaderField: "Origin")
        r.setValue(k.trimmingCharacters(in: .whitespacesAndNewlines), forHTTPHeaderField: "X-Jig-App")
        r.httpBody = Data("{}".utf8)
        URLSession.shared.dataTask(with: r) { d, _, _ in
            let j = d.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
            DispatchQueue.main.async { xong(j?["ok"] as? Bool == true ? nil : (j?["loi"] as? String) ?? "Jig could not reset the code.") }
        }.resume()
    }
}
// MARK: het-dat-lai-ma

// MARK: touch-id (FR-102)
// Touch ID thay mã xác nhận. Trang hỏi qua webkit.messageHandlers.touchId và nhận câu trả lời: {hoi:"co"} là Mac có Touch ID dùng được không;
// {hoi:"xac-nhan"} là hỏi Touch ID (chỉ sinh trắc, không lui về mật khẩu máy: không có Touch ID thì trang hỏi mã như cũ). Xác nhận xong app
// báo cầu kèm khoá chỉ app đọc, cầu nhớ mã như lần gõ đúng (FR-88). Trang không tự báo được: JS không đọc được tệp khoá.
final class TouchIdNhan: NSObject, WKScriptMessageHandlerWithReply {
    let cau: URL, tepKhoa: String
    init(cau: URL, tepKhoa: String) { self.cau = cau; self.tepKhoa = tepKhoa }
    static func co() -> Bool { var e: NSError?; return LAContext().canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &e) }
    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard m.frameInfo.securityOrigin.host == cau.host, m.frameInfo.securityOrigin.port == cau.port, let d = m.body as? [String: Any], let hoi = d["hoi"] as? String else { return replyHandler(["co": false], nil) }
        if hoi == "co" { return replyHandler(["co": TouchIdNhan.co()], nil) }
        guard hoi == "xac-nhan", TouchIdNhan.co() else { return replyHandler(["loi": "Touch ID is not available on this Mac."], nil) }
        let viec = String(((d["viec"] as? String) ?? "confirm this action").prefix(120))
        LAContext().evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: viec) { ok, _ in
            guard ok else { return DispatchQueue.main.async { replyHandler(["huy": true], nil) } }
            guard let k = try? String(contentsOfFile: self.tepKhoa, encoding: .utf8), !k.isEmpty else { return DispatchQueue.main.async { replyHandler(["loi": "Quit and reopen Jig, then try again."], nil) } }
            var r = URLRequest(url: self.cau.appendingPathComponent("ma/touch-id"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
            r.httpMethod = "POST"
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            r.setValue("http://\(self.cau.host ?? "127.0.0.1"):\(self.cau.port ?? 0)", forHTTPHeaderField: "Origin")
            r.setValue(k.trimmingCharacters(in: .whitespacesAndNewlines), forHTTPHeaderField: "X-Jig-App")
            r.httpBody = Data("{}".utf8)
            URLSession.shared.dataTask(with: r) { b, _, _ in
                let j = (b.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? ["loi": "Jig did not answer."]
                DispatchQueue.main.async { replyHandler(j, nil) }
            }.resume()
        }
    }
}
// MARK: het-touch-id

// MARK: quen-ma (FR-88, AC-184; tests/wk_quen_ma.swift dựng cùng đoạn này)
// Mã xác nhận được nhớ 4 giờ, chỉ trong bộ nhớ của cầu. Thoát app bình thường thì cầu (con của app) bị tắt nên quên theo. Nhưng cầu sống
// lâu hơn app khi app văng hay bị buộc thoát, và lần mở sau app nối vào cầu cũ: nên app tự báo cầu quên lúc mở mà gặp cầu đang chạy,
// và lúc thoát (kể cả khi cầu không phải con của app).
func baoQuenMa(cau: URL, vi: String, cho: Bool = false, xong: (() -> Void)? = nil) {
    var r = URLRequest(url: cau.appendingPathComponent("ma/quen"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 2)
    r.httpMethod = "POST"
    r.setValue("application/json", forHTTPHeaderField: "Content-Type")
    r.setValue("http://\(cau.host ?? "127.0.0.1"):\(cau.port ?? 0)", forHTTPHeaderField: "Origin")
    r.httpBody = try? JSONSerialization.data(withJSONObject: ["vi": vi])
    let s = DispatchSemaphore(value: 0)
    URLSession.shared.dataTask(with: r) { _, _, _ in
        s.signal()
        if let x = xong { DispatchQueue.main.async(execute: x) }
    }.resume()
    if cho { _ = s.wait(timeout: .now() + 2) }  // lúc thoát: chờ cầu trả lời (tối đa 2 s) rồi mới tắt cầu
}

// MARK: het-quen-ma

final class App: NSObject, NSApplicationDelegate, NSMenuItemValidation, NSWindowDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate, WKScriptMessageHandler, UNUserNotificationCenterDelegate {
    var win: NSWindow!
    var web: WKWebView!
    var cau: Process?
    var taiVe: [ObjectIdentifier: URL] = [:]
    let capNhat = CapNhat()
    let giuPhim = GiuPhim()
    let giaoDien = GiaoDien()
    var argo: DangNhapArgo?
    var argoChrome: ArgoChrome?
    // argoLuot đổi mỗi lần bắt đầu hay huỷ: tin xong của lượt cũ không chạm lượt mới. Tin tới cầu đi lần lượt để "dang" không tới sau "loi".
    var argoLuot = 0, argoHoi = false, nhipArgo: Timer?, hangBaoArgo: [[String: Any]] = [], dangBaoArgo = false
    // FR-90: cửa sổ phụ của tab terminal, cùng processPool, websiteDataStore, script tiêm và handler với cửa sổ chính.
    lazy var tach: QuanLyTach = {
        let q = QuanLyTach(goc: GOC, cauHinh: { [unowned self] in
            let c = self.web.configuration
            c.processPool = self.web.configuration.processPool
            c.websiteDataStore = self.web.configuration.websiteDataStore
            return c
        }, uy: self, chinh: { [weak self] in self?.win })
        q.vao = { [weak self] k in
            guard let self = self, let j = baoPhimMenu(k) else { return }
            self.win.makeKeyAndOrderFront(nil)
            self.web.evaluateJavaScript(j)
        }
        q.sauMo = { [weak self] w in self?.giaoDien.ap(w) }
        return q
    }()
    // FR-137: workspace ở cửa sổ riêng. taiCua: tệp đang tải do cửa sổ phụ nào xin; argoCua: cửa sổ bấm đăng nhập Argo sau cùng; rỗng là cửa sổ chính.
    var taiCua: [ObjectIdentifier: String] = [:], argoCua = ""
    lazy var ws: QuanLyWs = {
        let q = QuanLyWs(goc: GOC, cauHinh: { [unowned self] in
            let c = self.web.configuration
            c.processPool = self.web.configuration.processPool
            c.websiteDataStore = self.web.configuration.websiteDataStore
            return c
        }, uy: self, chinh: { [weak self] in self?.web })
        q.vao = { [weak self] t in
            guard let self = self else { return }
            raTruocWs(self.win)
            self.web.callAsyncJavaScript("window.denTu && window.denTu(t)", arguments: ["t": t], in: nil, in: .page, completionHandler: nil)
        }
        q.hoiClaude = { [weak self] t, xong in
            guard let self = self else { return }
            raTruocWs(self.win)
            self.web.callAsyncJavaScript("return window.hoiClaude ? String(await window.hoiClaude(t)) : 'loi'", arguments: ["t": t], in: nil, in: .page) { r in
                if case .success(let v) = r, (v as? String) != "loi" { xong(true) } else { xong(false) }
            }
        }
        q.sauMo = { [weak self] c in
            guard let self = self else { return }
            self.giaoDien.ap(c.web)
            c.win.minSize = self.win.minSize
        }
        return q
    }()

    func application(_ s: NSApplication, open ds: [URL]) {
        if let u = ds.first(where: { $0.pathExtension.lowercased() == "jigupdate" }) { capNhat.mo(u) }
    }

    @objc func chonCapNhat(_ s: Any?) {
        let o = NSOpenPanel()
        o.allowedContentTypes = [UTType(filenameExtension: "jigupdate") ?? .data]
        o.message = "Choose a .jigupdate file"
        if o.runModal() == .OK, let u = o.url { capNhat.mo(u) }
    }

    @objc func kiemCapNhat(_ s: Any?) { capNhat.kiemMang() }

    // Check for Updates… tắt khi đang cài từ tệp hoặc Sparkle đang có lượt khác. Mục khác giữ như cũ.
    func validateMenuItem(_ m: NSMenuItem) -> Bool {
        guard m.action == #selector(App.kiemCapNhat(_:)) else { return true }
        return capNhat.phucVu == nil && !(capNhat.daChay && !capNhat.updater.canCheckForUpdates)
    }

    // FR-125: theme cho cả app, cỡ cho cửa sổ chính và mọi cửa sổ phụ. Cỡ lớn thì cửa sổ tối thiểu cũng lớn theo, để trang không hẹp hơn 820 px.
    func apGiaoDien() {
        NSApp.appearance = giaoDien.beNgoai
        giaoDien.ap(web)
        tach.ds.values.forEach { giaoDien.ap($0.web) }
        let z = max(1, giaoDien.tiLe)
        win.minSize = NSSize(width: 820 * z, height: 520 * z)
        for c in ws.ds { giaoDien.ap(c.web); c.win.minSize = win.minSize }
    }

    // Lấy đường dẫn tệp. Chỉ nhận từ khung chính: terminal là khung khác và chữ trong đó do máy xa quyết định.
    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
        if m.name == "jigCuaSo" {
            guard m.frameInfo.securityOrigin.host == GOC.host, m.frameInfo.securityOrigin.port == GOC.port, let d = m.body as? [String: Any] else { return }
            return tach.nhan(d, tu: m.webView, tuChinh: m.webView === web)
        }
        if m.name == "cuaSoWs" {
            guard tuGoc(m, GOC), let d = m.body as? [String: Any] else { return }
            return ws.nhan(d, tu: m.webView)
        }
        if m.name == "giaoDien" {
            guard m.frameInfo.securityOrigin.host == GOC.host, m.frameInfo.securityOrigin.port == GOC.port else { return }
            if giaoDien.nhan(m.body) { apGiaoDien() }
            return
        }
        if m.name == "xemFocus", ws.cua(m.webView) != nil { return }  // xem trước HTML chỉ có ở SSH của cửa sổ chính
        if m.name == "xemFocus" { if let gio = m.body as? Double { baoGianh(web, gio, giuPhim) { NSApp.sendEvent($0) } }; return }
        if m.name == "datLaiMa" {
            guard m.frameInfo.securityOrigin.host == GOC.host, m.frameInfo.securityOrigin.port == GOC.port else { return }
            let goi = ws.cua(m.webView)?.id
            return datLaiMa(cau: GOC, tepKhoa: TEP_KHOA_APP, xacThuc: xacThucMac) { [weak self] loi in
                guard let l = loi, !l.isEmpty else { return }
                let a = NSAlert()
                a.messageText = "Code not reset"
                a.informativeText = l
                if let c = self?.ws.cua(id: goi) { a.beginSheetModal(for: c.win) } else { a.runModal() }
            }
        }
        if m.name == "baoMac" {
            guard m.frameInfo.securityOrigin.host == GOC.host, m.frameInfo.securityOrigin.port == GOC.port, let d = m.body as? [String: Any], let t = d["t"] as? String else { return }
            return baoMac(String(t.prefix(120)), String(((d["b"] as? String) ?? "").prefix(240)), tu: ws.cua(m.webView)?.id ?? "")
        }
        if m.name == "soDock" {
            // FR-50: số mục Waiting on me trên Dock; "?" khi có nguồn đọc lỗi, rỗng thì bỏ số. FR-137: cửa sổ phụ ở workspace khác, số của nó không lên Dock.
            if ws.cua(m.webView) != nil { return }
            guard m.frameInfo.securityOrigin.host == GOC.host, m.frameInfo.securityOrigin.port == GOC.port, let t = m.body as? String else { return }
            NSApp.dockTile.badgeLabel = t.isEmpty || t == "0" ? nil : String(t.prefix(4))
            return
        }
        if m.name == "argoDangNhap" {
            // Khung lạ (terminal, trang ngoài) không được mở đăng nhập; vẫn ghi lại để biết vì sao nút im.
            guard m.frameInfo.securityOrigin.host == GOC.host, m.frameInfo.securityOrigin.port == GOC.port else { return buocArgo("nguon-sai", "\(m.frameInfo.securityOrigin.host):\(m.frameInfo.securityOrigin.port)") }
            return (m.body as? String) == "huy" ? huyArgo() : moArgo(m.frameInfo)
        }
        guard m.name == "chep", m.frameInfo.isMainFrame, tuGoc(m, GOC), let t = m.body as? String else { return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(t, forType: .string)
    }

    // Thông báo Mac khi build xong. Lần đầu macOS hỏi quyền; người dùng từ chối thì im lặng, trang vẫn hiện kết quả.
    // tu: mã cửa sổ phụ đã gửi (FR-137), bấm vào báo thì về đúng cửa sổ đó; rỗng là cửa sổ chính.
    func baoMac(_ tua: String, _ than: String, tu: String = "") {
        let c = UNUserNotificationCenter.current()
        c.requestAuthorization(options: [.alert, .sound]) { duoc, _ in
            guard duoc else { return }
            let n = UNMutableNotificationContent()
            n.title = tua
            n.body = than
            n.sound = .default
            if !tu.isEmpty { n.userInfo = ["cua": tu] }
            c.add(UNNotificationRequest(identifier: UUID().uuidString, content: n, trigger: nil))
        }
    }

    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler xong: @escaping (UNNotificationPresentationOptions) -> Void) {
        xong([.banner, .sound])
    }

    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler xong: @escaping () -> Void) {
        NSApp.activate(ignoringOtherApps: true)
        if let c = ws.cua(id: r.notification.request.content.userInfo["cua"] as? String) { raTruocWs(c.win) } else { win?.makeKeyAndOrderFront(nil) }
        xong()
    }

    func baoArgo(_ d: [String: Any]) { hangBaoArgo.append(d); guiBaoArgo() }

    func guiBaoArgo() {
        guard !dangBaoArgo, !hangBaoArgo.isEmpty else { return }
        dangBaoArgo = true
        guiTrangArgo(GOC, hangBaoArgo.removeFirst()) { [weak self] _ in self?.dangBaoArgo = false; self?.guiBaoArgo() }
    }

    // Nhật ký từng bước ở cầu (~/Library/Logs/fa-cau-jenkins.log, dòng ARGO-APP). Chỉ tên bước và chi tiết do app viết, không cookie, không token.
    func buocArgo(_ ten: String, _ chi: String = "") { baoArgo(["trang": "buoc", "ten": ten, "chi": chi]) }

    // Lỗi trước khi cầu kịp biết (cầu không trả lời): đưa thẳng vào khung đã bấm. Chỉ là câu lỗi do app viết, chuyển qua JSON nên không chạy được gì.
    func baoKhungArgo(_ khung: WKFrameInfo?, _ loi: String) {
        guard let j = try? JSONSerialization.data(withJSONObject: [loi]), let t = String(data: j, encoding: .utf8) else { return }
        // Khung thuộc cửa sổ nào thì báo ở cửa sổ đó; cửa sổ đã đóng thì thôi.
        (khung == nil ? web : khung?.webView)?.evaluateJavaScript("window.jigArgoBao&&window.jigArgoBao(\(t)[0])", in: khung, in: .page, completionHandler: nil)
    }

    func batDauArgo(_ kieu: String) {
        baoArgo(["trang": "dang", "kieu": kieu])
        nhipArgo?.invalidate()
        nhipArgo = Timer.scheduledTimer(withTimeInterval: 60, repeats: true) { [weak self] _ in self?.baoArgo(["trang": "dang", "kieu": kieu]) }
    }

    // Lỗi hiện trên trang (màu nguy hiểm). Không hiện NSAlert: hộp thoại chặn cả app và nói lại đúng câu trang đã có.
    // Jig không ở trước (người dùng đang ở Chrome) thì báo thêm bằng thông báo Mac, không cướp phím.
    func xongArgo(_ loi: String?) {
        nhipArgo?.invalidate(); nhipArgo = nil
        guard let l = loi else { return baoArgo(["trang": "xong"]) }
        if l == "closed" { return baoArgo(["trang": "huy"]) }
        baoArgo(["trang": "loi", "loi": l])
        if !NSApp.isActive { baoMac("Argo sign-in failed", String(l.prefix(240)), tu: argoCua) }
    }

    func huyArgo() {
        argoLuot += 1
        if let c = argoChrome { argoChrome = nil; c.huy() }
        if let a = argo { argo = nil; a.dong("closed") }  // lượt đã đổi nên tin xong của cửa sổ này bị bỏ qua
        nhipArgo?.invalidate(); nhipArgo = nil
        baoArgo(["trang": "huy"])
    }

    // Chrome tìm theo bundle id trước (cài ở đâu cũng thấy), rồi mới tới hai chỗ quen.
    func chromeURL() -> URL? {
        if let u = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.google.Chrome") { return u }
        return ["/Applications/Google Chrome.app", NSHomeDirectory() + "/Applications/Google Chrome.app"].first { FileManager.default.fileExists(atPath: $0) }.map { URL(fileURLWithPath: $0) }
    }

    // Mở tab Argo trong Chrome và đưa Chrome lên trước. Không chặn luồng chính; lỗi thì báo đúng câu của macOS.
    func moChrome(_ chrome: URL, _ url: URL, _ luot: Int) {
        let c = NSWorkspace.OpenConfiguration()
        c.activates = true
        buocArgo("mo-chrome", chrome.path)
        NSWorkspace.shared.open([url], withApplicationAt: chrome, configuration: c) { [weak self] app, e in
            DispatchQueue.main.async {
                guard let s = self else { return }
                if let e = e {
                    s.buocArgo("mo-chrome-loi", (e as NSError).domain + " \((e as NSError).code) " + e.localizedDescription)
                    guard s.argoLuot == luot, let ac = s.argoChrome else { return }
                    return ac.dong("Chrome could not be opened: " + e.localizedDescription)
                }
                s.buocArgo("mo-chrome-xong", "pid=\(app?.processIdentifier ?? 0) truoc=\(app?.isActive ?? false)")
            }
        }
    }

    // Địa chỉ Argo lấy từ cầu, không từ trang: tin nhắn chỉ là lời yêu cầu đăng nhập.
    // Mọi đường ra đều để lại dấu: báo cầu (trang thấy) hoặc ghi vào khung đã bấm, kèm một dòng nhật ký.
    func moArgo(_ khung: WKFrameInfo? = nil) {
        buocArgo("nhan-mo")
        argoCua = ws.cua(khung?.webView)?.id ?? ""
        // Đang chờ: đưa chỗ đăng nhập lên trước và báo trang, không im lặng.
        if let a = argo { buocArgo("bam-lai", "cua-so"); a.win.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true); return baoArgo(["trang": "dang", "kieu": "cua-so", "lai": true]) }
        if let c = argoChrome { buocArgo("bam-lai", "chrome"); _ = c.moTab(urlArgo(c.goc)); return baoArgo(["trang": "dang", "kieu": "chrome", "lai": true]) }
        if argoHoi { return buocArgo("bam-lai", "dang-hoi-cau") }  // lượt trước còn đang hỏi cầu (tối đa 2 s), trang đang hiện waiting
        argoHoi = true
        argoLuot += 1
        let luot = argoLuot
        hoi("argo/trang-thai") { [weak self] ma, d in
            guard let s = self else { return }
            s.argoHoi = false
            guard s.argoLuot == luot, s.argo == nil, s.argoChrome == nil else { return s.buocArgo("bo-luot-cu", "ma=\(ma)") }
            guard ma == 200, let k = d.flatMap({ try? JSONSerialization.jsonObject(with: $0) }) as? [String: Any], let t = k["url"] as? String, let u = URL(string: t) else {
                let l = ma == 0 ? "Jig could not reach its helper to start Argo sign-in. Quit and reopen Jig, then try again." : "Jig could not read the Argo address. Quit and reopen Jig, then try again."
                s.baoKhungArgo(khung, l)
                if ma != 0 { s.buocArgo("hoi-cau-loi", "ma=\(ma)"); s.baoArgo(["trang": "loi", "loi": l]) }
                return
            }
            s.buocArgo("hoi-cau-xong", u.host ?? "")
            guard let chrome = s.chromeURL() else {
                s.buocArgo("khong-co-chrome")
                s.batDauArgo("cua-so")
                s.argo = DangNhapArgo(goc: u, cau: GOC) { [weak s] loi in
                    guard let s = s, s.argoLuot == luot else { return }
                    s.argo = nil
                    s.buocArgo("cua-so-dong", loi == nil ? "xong" : loi == "closed" ? "huy" : "loi")
                    s.xongArgo(loi)
                }
                s.argo?.mo()
                return
            }
            s.batDauArgo("chrome")
            let c = ArgoChrome(goc: u, cau: GOC, thuMuc: NSHomeDirectory() + "/Library/Application Support/Google/Chrome", matKhau: matKhauChrome, moTab: { [weak s] url in
                s?.moChrome(chrome, url, luot)
                return true  // lỗi mở tới sau, qua completion của NSWorkspace
            }) { [weak s] loi in
                guard let s = s, s.argoLuot == luot else { return }
                s.argoChrome = nil
                s.xongArgo(loi)
            }
            c.buoc = { [weak s] t, chi in s?.buocArgo(t, chi) }
            // macOS 27.3 bỏ đường Privacy_AllFiles: khi đó mở ở Privacy & Security, câu báo vẫn chỉ đúng mục.
            c.biChan = { _ = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles").map { NSWorkspace.shared.open($0) } }
            s.argoChrome = c
            c.mo()
        }
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        taoMenu()
        let cfg = WKWebViewConfiguration()
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = true
        if let u = Bundle.main.url(forResource: "terminal_ime", withExtension: "js"), let js = try? String(contentsOf: u, encoding: .utf8) {
            cfg.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
        }
        if let u = Bundle.main.url(forResource: "phim", withExtension: "js"), let js = try? String(contentsOf: u, encoding: .utf8) {
            cfg.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
        }
        tatKetNoiTruoc(cfg.preferences)
        cfg.userContentController.addUserScript(WKUserScript(source: TAT_WEBRTC, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        cfg.userContentController.addUserScript(WKUserScript(source: NGHE_FOCUS, injectionTime: .atDocumentStart, forMainFrameOnly: false, in: THE_GIOI_XEM))
        cfg.userContentController.add(self, contentWorld: THE_GIOI_XEM, name: "xemFocus")
        cfg.userContentController.add(self, name: "chep")
        cfg.userContentController.add(self, name: "argoDangNhap")
        cfg.userContentController.add(self, name: "datLaiMa")
        cfg.userContentController.add(self, name: "baoMac")
        cfg.userContentController.add(self, name: "soDock")
        cfg.userContentController.addScriptMessageHandler(TouchIdNhan(cau: GOC, tepKhoa: TEP_KHOA_APP), contentWorld: .page, name: "touchId")
        cfg.userContentController.add(self, name: "jigCuaSo")
        cfg.userContentController.add(self, name: "cuaSoWs")
        cfg.userContentController.add(self, name: "giaoDien")
        UNUserNotificationCenter.current().delegate = self
        web = WKWebView(frame: .zero, configuration: cfg)
        web.uiDelegate = self
        web.navigationDelegate = self
        // Chỉ cú bấm trong cửa sổ chính: toạ độ đổi theo web của cửa sổ này, cú bấm ở cửa sổ phụ (FR-90) không được báo nhầm chỗ.
        NSEvent.addLocalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown, .otherMouseDown]) { [weak self] e in if let w = self?.web, e.window === self?.win { w.evaluateJavaScript(baoBam(w, e)) }; return e }
        NSEvent.addLocalMonitorForEvents(matching: [.keyDown, .keyUp]) { [weak self] e in self?.giuPhim.nhan(e) == true ? nil : e }
        if #available(macOS 13.3, *) { web.isInspectable = true }
        win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1360, height: 860), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        win.title = "Jig"
        win.minSize = NSSize(width: 820, height: 520)
        win.contentView = web
        win.delegate = self
        win.center()
        win.setFrameAutosaveName("CFMDevOpsMain")
        apGiaoDien()
        #if KIEM
        if KIEM_AN { win.setFrameOrigin(NSPoint(x: -4000, y: -4000)); win.orderBack(nil) } else { win.makeKeyAndOrderFront(nil) }
        #else
        win.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        #endif
        web.loadHTMLString("<!doctype html><meta charset=utf-8><style>:root{color-scheme:light dark}body{font:15px system-ui;display:grid;place-items:center;height:100vh;margin:0;color:#888}</style>Starting…", baseURL: nil)
        kiemCau()
        capNhat.batDauNen()  // FR-299: kiểm nền theo mốc giờ, chỉ bản có feed mạng
    }

    // Cầu đã chạy thì nối vào. Cổng bị bản cũ giữ thì hỏi người dùng, vì gỡ sẽ làm đứt terminal đang mở.
    func kiemCau() {
        hoi("phien-ban") { ma, d in
            // Cầu cũ còn sống (app trước văng hay bị buộc thoát): mã nhớ của lần mở trước không được dùng tiếp (FR-88).
            if ma == 200, let d = d, String(decoding: d, as: UTF8.self).contains("cfm-devops") {
                // FR-251, AC-406: cầu của bản khác (app cũ văng, cầu mồ côi) thì hỏi gỡ. so rỗng: cầu của bản ≤ 2.1.2 hay cầu chạy từ repo;
                // chỉ hỏi khi tiến trình nằm trong *.app/Contents/Resources/cau/, cầu chạy từ repo (e2e AC-184) vẫn nối vào như cũ.
                let so = ((try? JSONSerialization.jsonObject(with: d)) as? [String: Any])?["so"] as? String ?? ""
                if so != SO_APP, !so.isEmpty || cauNgheCong()?.lenh.contains(".app/Contents/Resources/cau/devops_cau.py") == true { return self.hoiGoCauCu(so) }
                return baoQuenMa(cau: GOC, vi: "mo-app") { self.moTrang() }
            }
            if ma != 0 { return self.hoiGoCu() }
            self.chayCau()
        }
    }

    func hoiGoCu() {
        let a = NSAlert()
        a.messageText = "An old service is using port \(CONG)"
        a.informativeText = "Remove the \(DICH_VU_CU) service to use the app. Open terminals will disconnect. tmux sessions stay, click a host to reconnect. Unsaved edits in the old page will be lost."
        a.addButton(withTitle: "Remove and continue")
        a.addButton(withTitle: "Quit")
        guard a.runModal() == .alertFirstButtonReturn else { return NSApp.terminate(nil) }
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/bin/launchctl")
        p.arguments = ["bootout", "gui/\(getuid())/\(DICH_VU_CU)"]
        try? p.run()
        p.waitUntilExit()
        try? FileManager.default.removeItem(at: FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/LaunchAgents/\(DICH_VU_CU).plist"))
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { self.chayCau() }
    }

    // FR-251, AC-406: cầu mồ côi không phải LaunchAgent nên không gỡ bằng launchctl. SIGTERM đúng tiến trình devops_cau.py đang nghe cổng:
    // cầu tự dọn SSH và quên mã (cau/main.py stop_bridge). Chờ cổng nhả tối đa 5 s rồi chạy cầu của bản này.
    func hoiGoCauCu(_ so: String) {
        #if KIEM
        if KIEM_AN { ghiKiem("HOI-GO-CAU so=\(so)"); return goCauCu() }  // khuôn thongBao: bản thử ẩn tự chọn Remove
        #endif
        let a = NSAlert()
        a.messageText = "An older Jig bridge is still running on port \(CONG)"
        a.informativeText = "It was started by another Jig build\(so.isEmpty ? "" : " (\(so))"). Remove it to continue. Open terminals will disconnect. tmux sessions stay, click a host to reconnect. Unsaved edits in the old page will be lost."
        a.addButton(withTitle: "Remove and continue")
        a.addButton(withTitle: "Quit")
        guard a.runModal() == .alertFirstButtonReturn else { return NSApp.terminate(nil) }
        goCauCu()
    }

    // Kiểm lại ngay trước khi gửi: tiến trình nghe cổng lúc này phải là devops_cau.py, không bắn nhầm tiến trình khác.
    func goCauCu() {
        if let c = cauNgheCong(), c.lenh.contains("devops_cau.py") { kill(c.pid, SIGTERM) }
        choNhaCong(Date().addingTimeInterval(5))
    }

    func choNhaCong(_ han: Date) {
        hoi("phien-ban") { ma, _ in
            if ma == 0 { return self.chayCau() }
            if Date() > han { return self.baoLoi("The older Jig bridge on port \(CONG) did not stop. Quit devops_cau.py in Activity Monitor, then open Jig again.") }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { self.choNhaCong(han) }
        }
    }

    // FR-270, AC-501: đường tuyệt đối từ NSHomeDirectory() (Python không khai triển dấu ngã, con chạy với cwd trong bundle).
    // Tách theo tên app (bản fork riêng) và số bản; dọn thư mục của các bản khác, lỗi thì bỏ qua.
    func thuMucPyc() -> String {
        let ten = Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String ?? "Jig"
        let goc = NSHomeDirectory() + "/Library/Caches/" + ten + "/pyc"
        let ban = SO_APP.isEmpty ? "0" : SO_APP
        let fm = FileManager.default
        for d in (try? fm.contentsOfDirectory(atPath: goc)) ?? [] where d != ban {
            try? fm.removeItem(atPath: goc + "/" + d)
        }
        return goc + "/" + ban
    }

    func chayCau() {
        let tn = Bundle.main.resourceURL!
        guard let py = python() else { return NSApp.terminate(nil) }
        let p = Process()
        p.executableURL = URL(fileURLWithPath: py)
        p.arguments = [tn.appendingPathComponent("cau/devops_cau.py").path]
        var env = ProcessInfo.processInfo.environment
        // FR-270, AC-501: .pyc ghi vào cache ngoài bundle (ghi trong bundle phá chữ ký); biến tắt cache kế thừa thì gỡ
        env.removeValue(forKey: "PYTHONDONTWRITEBYTECODE")
        env["PYTHONPYCACHEPREFIX"] = thuMucPyc()
        env["JIG_SO"] = SO_APP  // FR-251, AC-406: cầu báo lại số này ở /phien-ban, bản sau nhận ra cầu mồ côi khác bản
        p.environment = env
        p.standardOutput = FileHandle.nullDevice
        let log = env["CAU_LOI_TEP"].map { URL(fileURLWithPath: $0) } ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Logs/fa-devops-console.err")
        FileManager.default.createFile(atPath: log.path, contents: nil)
        if let h = try? FileHandle(forWritingTo: log) { p.standardError = h }
        do { try p.run() } catch { return baoLoi("Could not start the bridge: \(error.localizedDescription)") }
        cau = p
        choCau(0)
    }

    func choCau(_ lan: Int) {
        hoi("phien-ban") { ma, _ in
            if ma == 200 { return self.moTrang() }
            if lan > 60 || self.cau?.isRunning == false { return self.baoLoi("The bridge did not start. See ~/Library/Logs/fa-devops-console.err") }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { self.choCau(lan + 1) }
        }
    }

    func moTrang() { web.load(URLRequest(url: GOC)) }

    func baoLoi(_ s: String) {
        let a = NSAlert()
        a.messageText = "Jig"
        a.informativeText = s
        a.runModal()
        NSApp.terminate(nil)
    }

    // Đóng cửa sổ chỉ ẩn: cầu và việc Jenkins vẫn chạy. Thoát hẳn thì cảnh báo nếu còn việc.
    func windowShouldClose(_ s: NSWindow) -> Bool { s.orderOut(nil); return false }
    func windowDidBecomeKey(_ n: Notification) { web?.evaluateJavaScript(BAO_KICH_HOAT) }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { false }
    func applicationShouldHandleReopen(_ s: NSApplication, hasVisibleWindows v: Bool) -> Bool { win.makeKeyAndOrderFront(nil); return true }

    // WKWebView không hiện hộp beforeunload, nên Cmd+R phải tự hỏi trước khi bỏ chữ chưa lưu.
    @objc func taiLaiCuaSo(_ s: Any?) {
        if let c = tach.cua(NSApp.keyWindow) { c.web.reload(); return }  // cửa sổ phụ không có tệp chưa lưu
        if let c = ws.cua(NSApp.keyWindow) { return c.taiLai() }
        web.evaluateJavaScript("window.soChuaLuu ? window.soChuaLuu() : 0") { kq, _ in
            let chuaLuu = (kq as? Int) ?? 0
            if chuaLuu == 0 { self.web.reload(); return }
            let a = NSAlert()
            a.messageText = "Reload the window?"
            a.informativeText = "Unsaved files will be lost: \(chuaLuu)."
            a.addButton(withTitle: "Stay")
            a.addButton(withTitle: "Reload")
            if a.runModal() == .alertSecondButtonReturn { self.web.reload() }
        }
    }

    func applicationShouldTerminate(_ s: NSApplication) -> NSApplication.TerminateReply {
        // FR-137: có cửa sổ workspace thì luôn hỏi việc dở của mọi cửa sổ, kể cả khi cầu không phải con của app. Không có thì như trước.
        let con = cau?.isRunning == true, phu = !ws.ds.isEmpty
        guard con || phu else { return .terminateNow }
        web.evaluateJavaScript("window.soChuaLuu ? window.soChuaLuu() : 0") { kq, _ in
            let chuaLuu = (kq as? Int) ?? 0
            hoi("ssh/trang-thai") { _, d in
                let pd = (d.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any])?["phien"] as? [String: Any]
                let phien = pd?.count ?? 0, cong = pd?.values.reduce(0) { $0 + ((($1 as? [String: Any])?["cong"] as? Int) ?? 0) } ?? 0
                hoi("lich-su") { _, d2 in
                    let viec = ((d2.flatMap { try? JSONSerialization.jsonObject(with: $0) }) as? [Any])?.count ?? 0
                    var m: [String] = []
                    if chuaLuu > 0 { m.append("Unsaved files will be lost: \(chuaLuu)") }
                    if con, phien > 0 { m.append("Terminals that will disconnect: \(phien). tmux sessions stay") }
                    if con, cong > 0 { m.append("Forwarded ports that will close: \(cong)") }
                    if con, viec > 0 { m.append("Jenkins jobs no longer watched: \(viec)") }
                    self.ws.viecDo { do_ in
                        m += do_
                        if m.isEmpty { return s.reply(toApplicationShouldTerminate: true) }
                        let a = NSAlert()
                        a.messageText = "Quit Jig?"
                        a.informativeText = m.joined(separator: "\n")
                        a.addButton(withTitle: "Quit")
                        a.addButton(withTitle: "Stay")
                        s.reply(toApplicationShouldTerminate: a.runModal() == .alertFirstButtonReturn)
                    }
                }
            }
        }
        return .terminateLater
    }

    func applicationWillTerminate(_ n: Notification) {
        capNhat.don()
        baoQuenMa(cau: GOC, vi: "thoat", cho: true)  // FR-88: cầu không phải con của app (nối vào cầu cũ) thì không bị tắt dưới đây, vẫn phải quên
        guard let p = cau, p.isRunning else { return }
        p.terminate()
        p.waitUntilExit()
    }

    // Trang ngoài và link mở tab mới đi sang trình duyệt mặc định.
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url, ws.cua(w) == nil || ["http", "https"].contains(u.scheme ?? "") { NSWorkspace.shared.open(u) }
        return nil
    }

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void) {
        if chanXemTruoc(a) { return h(.cancel) }
        if ws.cua(w) != nil {
            switch diWs(a.request.url, chinh: a.targetFrame?.isMainFrame, tai: a.shouldPerformDownload, goc: GOC) {
            case .chan: return h(.cancel)
            case .ngoai: if let u = a.request.url { NSWorkspace.shared.open(u) }; return h(.cancel)
            case .tiep: break
            }
        }
        if a.shouldPerformDownload { return h(.download) }
        if let u = a.request.url, a.targetFrame?.isMainFrame == true, let host = u.host, !["127.0.0.1", "localhost"].contains(host) { NSWorkspace.shared.open(u); return h(.cancel) }
        h(.allow)
    }

    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler h: @escaping (WKNavigationResponsePolicy) -> Void) {
        h(r.canShowMIMEType ? .allow : .download)
    }

    func webView(_ w: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { nhanTai(d, w) }
    func webView(_ w: WKWebView, navigationResponse r: WKNavigationResponse, didBecome d: WKDownload) { nhanTai(d, w) }

    func nhanTai(_ d: WKDownload, _ w: WKWebView) {
        d.delegate = self
        taiCua[ObjectIdentifier(d)] = ws.cua(w)?.id
    }

    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename ten: String, completionHandler h: @escaping (URL?) -> Void) {
        var thu = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        #if KIEM
        if let t = ProcessInfo.processInfo.environment["CFM_TAI_VE"] { thu = URL(fileURLWithPath: t) }
        #endif
        var u = thu.appendingPathComponent(ten)
        let goc = u.deletingPathExtension().lastPathComponent, duoi = u.pathExtension
        var i = 1
        while FileManager.default.fileExists(atPath: u.path) {
            u = thu.appendingPathComponent(duoi.isEmpty ? "\(goc) \(i)" : "\(goc) \(i).\(duoi)")
            i += 1
        }
        taiVe[ObjectIdentifier(d)] = u
        h(u)
    }

    func downloadDidFinish(_ d: WKDownload) {
        let goi = taiCua.removeValue(forKey: ObjectIdentifier(d))
        guard let u = taiVe.removeValue(forKey: ObjectIdentifier(d)) else { return }
        DistributedNotificationCenter.default().post(name: .init("com.apple.DownloadFileFinished"), object: u.path)
        baoTrang("Saved to Downloads: " + u.lastPathComponent, goi)
    }

    func download(_ d: WKDownload, didFailWithError e: Error, resumeData r: Data?) {
        taiVe.removeValue(forKey: ObjectIdentifier(d))
        baoTrang("Download failed: " + e.localizedDescription, taiCua.removeValue(forKey: ObjectIdentifier(d)))
    }

    // Kết quả tải về đúng cửa sổ đã xin; cửa sổ đó đóng rồi thì báo ở cửa sổ chính.
    func baoTrang(_ s: String, _ goi: String?) {
        (ws.cua(id: goi)?.web ?? web).callAsyncJavaScript("window.baoNho && window.baoNho(t)", arguments: ["t": s], in: nil, in: .page, completionHandler: nil)
    }

    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping ([URL]?) -> Void) {
        let o = NSOpenPanel()
        // MARK: bang-chon (tests/bang_chon_mac.sh kiểm đoạn này)
        // input webkitdirectory chỉ chọn thư mục; input tệp thường giữ như cũ (chọn tệp, thư mục mờ).
        o.allowsMultipleSelection = p.allowsMultipleSelection
        o.canChooseDirectories = p.allowsDirectories
        o.canChooseFiles = !p.allowsDirectories
        // MARK: het-bang-chon
        o.beginSheetModal(for: ws.cua(w)?.win ?? win) { h($0 == .OK ? o.urls : nil) }
    }

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping () -> Void) {
        let a = NSAlert()
        a.messageText = m
        a.runModal()
        h()
    }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping (Bool) -> Void) {
        let a = NSAlert()
        a.messageText = m
        a.addButton(withTitle: "OK")
        a.addButton(withTitle: "Cancel")
        h(a.runModal() == .alertFirstButtonReturn)
    }

    // Menu đi theo cửa sổ đang là key: ở cửa sổ phụ, trang phụ giữ ⌘W và chuyển phím khác về cửa sổ chính (QuanLyTach.vao).
    @objc func phimMenu(_ s: NSMenuItem) {
        guard let j = baoPhimMenu(s.representedObject as Any) else { return }
        let c = ws.cua(NSApp.keyWindow)
        if c != nil, NSApp.keyWindow?.sheetParent != nil { return }  // hộp hỏi của cửa sổ workspace đang mở
        (tach.cua(NSApp.keyWindow)?.web ?? c?.web ?? web).evaluateJavaScript(j)
    }

    func taoMenu() {
        let m = NSMenu()
        func nhom(_ ten: String, _ ds: [(String, Selector?, String)]) -> NSMenu {
            let i = NSMenuItem()
            m.addItem(i)
            let c = NSMenu(title: ten)
            i.submenu = c
            for (t, s, k) in ds { if t == "-" { c.addItem(.separator()) } else { c.addItem(NSMenuItem(title: t, action: s, keyEquivalent: k)) } }
            return c
        }
        _ = nhom("Jig", [("About Jig", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), ("Install Update from File…", #selector(App.chonCapNhat(_:)), ""), ("Check for Updates…", #selector(App.kiemCapNhat(_:)), ""), ("-", nil, ""), ("Hide Jig", #selector(NSApplication.hide(_:)), "h"), ("-", nil, ""), ("Quit Jig", #selector(NSApplication.terminate(_:)), "q")])
        // Thiếu menu Sửa thì Cmd+C, Cmd+V không tới được WKWebView. Không gán Cmd+F, Cmd+S để phím đi thẳng vào trình soạn thảo.
        _ = nhom("Edit", [("Undo", Selector(("undo:")), "z"), ("Redo", Selector(("redo:")), "Z"), ("-", nil, ""), ("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"), ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a")])
        _ = nhom("View", [("Reload Window", #selector(App.taiLaiCuaSo(_:)), "")])
        m.addItem(menuPhim(self, #selector(App.phimMenu(_:))))
        let w = nhom("Window", [("Minimize", #selector(NSWindow.miniaturize(_:)), "m"), ("Close", #selector(NSWindow.performClose(_:)), "")])
        NSApp.windowsMenu = w
        NSApp.mainMenu = m
    }

    #if KIEM
    // Bản test: chạy đoạn JS trong WebKit thật, ghi kết quả ra tệp rồi thoát. Không có trong bản phát hành.
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        guard w.url == GOC, let js = ProcessInfo.processInfo.environment["CFM_KIEM_JS"], let ra = ProcessInfo.processInfo.environment["CFM_KIEM_RA"], let ma = try? String(contentsOfFile: js, encoding: .utf8) else { return }
        w.callAsyncJavaScript(ma, arguments: [:], in: nil, in: .page) { kq in
            var s = ""
            switch kq { case .success(let v): s = "\(v)"; case .failure(let e): s = "LOI \(e)" }
            try? s.write(toFile: ra, atomically: true, encoding: .utf8)
            self.cau?.terminate()
            self.cau?.waitUntilExit()
            exit(0)
        }
    }
    #endif
}

let app = NSApplication.shared
let uy = App()
app.delegate = uy
#if KIEM
// Bản test: SIGUSR1 thoát như Quit Jig (applicationShouldTerminate → applicationWillTerminate), để e2e đo được việc báo quên mã lúc thoát mà không cần Apple Events.
signal(SIGUSR1, SIG_IGN)
let kiemThoat = DispatchSource.makeSignalSource(signal: SIGUSR1, queue: .main)
// Gọi terminate từ hẹn giờ của run loop, không từ khối của hàng đợi main: terminateLater chờ câu trả lời của cầu qua DispatchQueue.main, đang ở trong khối main thì kẹt.
kiemThoat.setEventHandler { NSApp.perform(#selector(NSApplication.terminate(_:)), with: nil, afterDelay: 0) }
kiemThoat.resume()
// FR-250: SIGUSR2 bấm Check for Updates… (đúng hàm của mục menu), để e2e kích lượt kiểm mạng mà không cần Apple Events. Gọi từ hẹn giờ run loop như SIGUSR1.
signal(SIGUSR2, SIG_IGN)
let kiemBam = DispatchSource.makeSignalSource(signal: SIGUSR2, queue: .main)
kiemBam.setEventHandler { uy.perform(#selector(App.kiemCapNhat(_:)), with: nil, afterDelay: 0) }
kiemBam.resume()
app.setActivationPolicy(KIEM_AN ? .prohibited : .regular)
#else
app.setActivationPolicy(.regular)
#endif
app.run()

// AC-634 (FR-299, D-121, Q-1): logic kiểm nền theo mốc của app/main.swift, chạy với ngày giả. Khối // MARK: moc-kiem … het-moc-kiem được cắt từ
// app/main.swift ghép vào lớp giả CapNhat dưới đây (dòng GHEP), nên đo đúng mã của app. Updater giả đếm lượt checkForUpdatesInBackground thay cho request appcast.
// Chạy trên Mac (cần swiftc): python3 tools/bien_lai.py AC-634 tests/moc_kiem.swift
import Foundation

final class UpdaterGia {
    var sessionInProgress = false
    var goi = 0
    func checkForUpdatesInBackground() { goi += 1 }
}

final class CapNhat {
    let updater = UpdaterGia()
    var phucVu: Process?
    var daChay = true
    var moc = CapNhat.MOC
    // GHEP: app/main.swift moc-kiem
}

var hong = 0
func kiem(_ ten: String, _ ok: Bool, _ chi: String = "") {
    print((ok ? "ok   AC-634 " : "HONG AC-634 ") + ten + (chi.isEmpty ? "" : " | " + chi))
    if !ok { hong += 1 }
}
func lich(_ tz: String) -> Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: tz)!; return c }
func ngay(_ s: String, _ tz: String = "Asia/Ho_Chi_Minh") -> Date {
    let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = TimeZone(identifier: tz); f.dateFormat = "yyyy-MM-dd HH:mm:ss"
    return f.date(from: s)!
}
let SUITE = "moc-kiem-thu-" + UUID().uuidString
// Một lần mở app giả: múi giờ, giờ hiện tại, lần kiểm cuối đã lưu.
func moi(_ tz: String = "Asia/Ho_Chi_Minh", cuoi: Date?) -> CapNhat {
    let c = CapNhat()
    c.luu = UserDefaults(suiteName: SUITE)!
    c.luu.removeObject(forKey: CapNhat.KHOA_CUOI)
    if let x = cuoi { c.luu.set(x, forKey: CapNhat.KHOA_CUOI) }
    c.lich = lich(tz)
    c.kiemNen = true
    return c
}
func cuoiCua(_ c: CapNhat) -> Date? { c.luu.object(forKey: CapNhat.KHOA_CUOI) as? Date }
let LOI_MANG = NSError(domain: "SUSparkleErrorDomain", code: 1002, userInfo: [NSUnderlyingErrorKey: NSError(domain: NSURLErrorDomain, code: -1009)])
let KHONG_CO_BAN = NSError(domain: "SUSparkleErrorDomain", code: 1001)

// Ba mốc của bản phát hành và JIG_MOC của e2e.
kiem("ba mốc 08:00, 12:00, 17:30", CapNhat.MOC.map { "\($0.0):\($0.1):\($0.2)" } == ["8:0:0", "12:0:0", "17:30:0"])
kiem("docMoc đọc HH:MM:SS và HH:MM, bỏ mục hỏng", CapNhat.docMoc("08:00:05, 17:30,x,1:2:3:4").map { "\($0.0):\($0.1):\($0.2)" } == ["8:0:5", "17:30:0"])

// Mở app 09:00 sau lần kiểm cuối hôm qua 17:31: đúng một lần kiểm bù, các lần gọi sau (thức, kích hoạt) không gửi thêm.
do {
    let c = moi(cuoi: ngay("2026-12-14 17:31:00")); c.bayGio = { ngay("2026-12-15 09:00:00") }
    kiem("09:00 sau 17:31 hôm qua: kiemNeuDen = kiem", CapNhat.kiemNeuDen(now: c.bayGio(), cuoi: cuoiCua(c), moc: c.moc, lich: c.lich) == .kiem)
    c.kiemMoc("mo"); c.xongNen(KHONG_CO_BAN); c.kiemMoc("thuc"); c.kiemMoc("kich-hoat")
    kiem("09:00 sau 17:31 hôm qua: mở app rồi thức, kích hoạt → đúng 1 request", c.updater.goi == 1, "goi=\(c.updater.goi)")
    kiem("lượt xong (không có bản mới) ghi JigKiemNenCuoi = lúc xong", cuoiCua(c) == ngay("2026-12-15 09:00:00"))
}

// Lỡ ba mốc (cuối lần kiểm hôm kia 07:00, mở lúc 18:00): vẫn chỉ một lần.
do {
    let c = moi(cuoi: ngay("2026-12-13 07:00:00")); c.bayGio = { ngay("2026-12-15 18:00:00") }
    kiem("mocGanNhat lúc 18:00 là 17:30 hôm nay", CapNhat.mocGanNhat(c.bayGio(), c.moc, c.lich) == ngay("2026-12-15 17:30:00"))
    c.kiemMoc("mo"); c.xongNen(nil); c.kiemMoc("thuc"); c.kiemMoc("kich-hoat"); c.kiemMoc("moc")
    kiem("lỡ ≥ 3 mốc: 4 lần gọi kiemMoc → đúng 1 request", c.updater.goi == 1, "goi=\(c.updater.goi)")
}

// Chưa lỡ mốc: 10:00 sau lần kiểm 08:05 cùng ngày → không kiểm.
do {
    let c = moi(cuoi: ngay("2026-12-15 08:05:00")); c.bayGio = { ngay("2026-12-15 10:00:00") }
    c.kiemMoc("mo"); c.kiemMoc("kich-hoat")
    kiem("10:00 sau 08:05 cùng ngày: 0 request", c.updater.goi == 0, "goi=\(c.updater.goi)")
    c.bayGio = { ngay("2026-12-15 12:00:00") }; c.kiemMoc("moc")
    kiem("qua 12:00: đúng 1 request", c.updater.goi == 1, "goi=\(c.updater.goi)")
}

// Lần đầu (chưa có JigKiemNenCuoi): kiểm một lần.
do {
    let c = moi(cuoi: nil); c.bayGio = { ngay("2026-12-15 07:00:00") }
    c.kiemMoc("mo"); c.xongNen(KHONG_CO_BAN); c.kiemMoc("kich-hoat")
    kiem("chưa từng kiểm: đúng 1 request", c.updater.goi == 1, "goi=\(c.updater.goi)")
}

// Đồng hồ lùi: lần cuối nằm ở tương lai → không kiểm, ghi lần cuối = bây giờ; mốc sau theo giờ mới vẫn kiểm.
do {
    let c = moi(cuoi: ngay("2026-12-20 09:00:00")); c.bayGio = { ngay("2026-12-15 09:00:00") }
    kiem("đồng hồ lùi: kiemNeuDen = lui", CapNhat.kiemNeuDen(now: c.bayGio(), cuoi: cuoiCua(c), moc: c.moc, lich: c.lich) == .lui)
    c.kiemMoc("mo"); c.kiemMoc("kich-hoat")
    kiem("đồng hồ lùi: 0 request, lần cuối = bây giờ", c.updater.goi == 0 && cuoiCua(c) == ngay("2026-12-15 09:00:00"), "goi=\(c.updater.goi)")
    c.bayGio = { ngay("2026-12-15 12:00:01") }; c.kiemMoc("moc")
    kiem("đồng hồ lùi rồi qua 12:00: 1 request", c.updater.goi == 1, "goi=\(c.updater.goi)")
}

// Múi có giờ mùa hè (America/New_York): ngày đổi giờ mốc vẫn là 08:00 giờ máy.
do {
    let tz = "America/New_York", l = lich(tz)
    kiem("DST bắt đầu (8/3/2026): mốc kế sau 01:00 là 08:00 EDT = 12:00 UTC", CapNhat.mocKe(ngay("2026-03-08 01:00:00", tz), CapNhat.MOC, l) == ngay("2026-03-08 12:00:00", "UTC"))
    kiem("DST bắt đầu: mốc gần nhất lúc 07:00 là 17:30 EST hôm trước = 22:30 UTC", CapNhat.mocGanNhat(ngay("2026-03-08 07:00:00", tz), CapNhat.MOC, l) == ngay("2026-03-07 22:30:00", "UTC"))
    kiem("DST kết thúc (1/11/2026): mốc kế sau 18:00 hôm trước là 08:00 EST = 13:00 UTC", CapNhat.mocKe(ngay("2026-10-31 18:00:00", tz), CapNhat.MOC, l) == ngay("2026-11-01 13:00:00", "UTC"))
    let c = moi(tz, cuoi: ngay("2026-03-07 17:31:00", tz)); c.bayGio = { ngay("2026-03-08 09:00:00", tz) }
    c.kiemMoc("mo"); c.xongNen(nil); c.kiemMoc("kich-hoat")
    kiem("DST: 09:00 sau 17:31 hôm trước → 1 request", c.updater.goi == 1, "goi=\(c.updater.goi)")
}
kiem("mốc kế lúc 17:30:00 đúng là 08:00 hôm sau (mốc vừa tới không hẹn lại)", CapNhat.mocKe(ngay("2026-12-15 17:30:00"), CapNhat.MOC, lich("Asia/Ho_Chi_Minh")) == ngay("2026-12-16 08:00:00"))

// Q-1: lỗi mạng thì không ghi lần cuối, thử lại ở lần kích hoạt kế, tối đa 3 lần cho một mốc; mốc mới đếm lại.
do {
    let c = moi(cuoi: ngay("2026-12-14 17:31:00")); c.bayGio = { ngay("2026-12-15 09:00:00") }
    for _ in 1...5 { c.kiemMoc("kich-hoat"); if c.dangNenTu != nil { c.xongNen(LOI_MANG) } }
    kiem("lỗi mạng: 5 lần kích hoạt → đúng 3 request", c.updater.goi == 3, "goi=\(c.updater.goi)")
    kiem("lỗi mạng lần 3: ghi lần cuối, mốc đó xong", cuoiCua(c) == ngay("2026-12-15 09:00:00"))
    c.bayGio = { ngay("2026-12-15 12:00:00") }; c.kiemMoc("moc"); c.xongNen(LOI_MANG)
    kiem("mốc mới sau 3 lần lỗi: thử lại (request thứ 4), chưa ghi lần cuối", c.updater.goi == 4 && cuoiCua(c) == ngay("2026-12-15 09:00:00"), "goi=\(c.updater.goi)")
    c.kiemMoc("kich-hoat"); c.xongNen(KHONG_CO_BAN)
    kiem("lỗi một lần rồi được: ghi lần cuối", c.updater.goi == 5 && cuoiCua(c) == ngay("2026-12-15 12:00:00"), "goi=\(c.updater.goi)")
    kiem("laLoiMang: 1002 và NSURLErrorDomain có, 1001 và nil không", CapNhat.laLoiMang(LOI_MANG) && CapNhat.laLoiMang(NSError(domain: NSURLErrorDomain, code: -1001)) && !CapNhat.laLoiMang(KHONG_CO_BAN) && !CapNhat.laLoiMang(nil))
}

// Lượt nền đang chạy: lần gọi khác (kích hoạt) không gửi thêm, không ghi gì.
do {
    let c = moi(cuoi: ngay("2026-12-14 17:31:00")); c.bayGio = { ngay("2026-12-15 09:00:00") }
    c.kiemMoc("mo"); c.updater.sessionInProgress = true; c.kiemMoc("kich-hoat")
    kiem("lượt nền còn chạy: lần gọi sau không gửi, không ghi lần cuối", c.updater.goi == 1 && cuoiCua(c) == ngay("2026-12-14 17:31:00"), "goi=\(c.updater.goi)")
}

// Đang bận (AC-638 dùng chung): hộp hay lượt Sparkle khác đang mở, hoặc đang cài từ tệp → không gửi, mốc coi như xong.
do {
    let c = moi(cuoi: ngay("2026-12-14 17:31:00")); c.bayGio = { ngay("2026-12-15 09:00:00") }
    c.updater.sessionInProgress = true; c.kiemMoc("moc")
    kiem("Sparkle đang có lượt: 0 request, ghi lần cuối", c.updater.goi == 0 && cuoiCua(c) == ngay("2026-12-15 09:00:00"), "goi=\(c.updater.goi)")
    let d = moi(cuoi: ngay("2026-12-14 17:31:00")); d.bayGio = { ngay("2026-12-15 09:00:00") }
    d.phucVu = Process(); d.kiemMoc("moc")
    kiem("đang cài từ tệp: 0 request", d.updater.goi == 0, "goi=\(d.updater.goi)")
}

// Không bật kiểm nền (fork, bản thử mặc định): không bao giờ gửi, không hẹn Timer.
do {
    let c = moi(cuoi: nil); c.kiemNen = false; c.bayGio = { ngay("2026-12-15 09:00:00") }
    c.kiemMoc("mo"); c.henMoc()
    kiem("kiemNen tắt: 0 request, không Timer", c.updater.goi == 0 && c.hen == nil, "goi=\(c.updater.goi)")
}

UserDefaults.standard.removePersistentDomain(forName: SUITE)
print(hong == 0 ? "XANH" : "HONG \(hong)")
exit(hong == 0 ? 0 : 1)

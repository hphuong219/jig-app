// AC-184 (FR-88): đoạn quen-ma của app/main.swift (baoQuenMa) chạy thật trên Mac, nói với cầu thử. Dựng qua tests/e2e_ma_nho.sh:
// tệp này làm main.swift, đoạn giữa hai dấu MARK quen-ma của app/main.swift làm tệp thứ hai. wk-quen-ma <cầu thử> <nho.sh>.
import Cocoa

let CAU = URL(string: CommandLine.arguments[1])!, NHO = CommandLine.arguments[2]
var hong = 0
func ket(_ dung: Bool, _ s: String) { print((dung ? "ok   " : "HONG ") + "AC-184 " + s); if !dung { hong += 1 } }
func nho() { let p = Process(); p.executableURL = URL(fileURLWithPath: "/bin/bash"); p.arguments = [NHO]; try? p.run(); p.waitUntilExit() }
func dangNho() -> Bool {
    let s = DispatchSemaphore(value: 0)
    var on = false
    URLSession.shared.dataTask(with: URLRequest(url: CAU.appendingPathComponent("ma/nho"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 5)) { d, _, _ in
        on = ((d.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any])?["nho"] as? Bool) == true
        s.signal()
    }.resume()
    _ = s.wait(timeout: .now() + 6)
    return on
}
func choQuen(_ giay: Double = 5) -> Bool {
    let het = Date() + giay
    while Date() < het { if !dangNho() { return true }; RunLoop.main.run(until: Date() + 0.1) }
    return false
}

nho()
ket(dangNho(), "chuẩn bị: cầu thử đang nhớ")
baoQuenMa(cau: CAU, vi: "thoat", cho: true)
ket(!dangNho(), "baoQuenMa(cho: true), đường applicationWillTerminate: trả về khi cầu đã quên")

nho()
var xong = false
baoQuenMa(cau: CAU, vi: "mo-app") { xong = true }
let het = Date() + 5
while !xong && Date() < het { RunLoop.main.run(until: Date() + 0.05) }
ket(xong && !dangNho(), "baoQuenMa(xong:), đường kiemCau → moTrang: mở trang sau khi cầu đã quên")

baoQuenMa(cau: CAU, vi: "thoat", cho: true)
exit(hong == 0 ? 0 : 1)

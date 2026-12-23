// AC-762 (FR-319): cấu hình NSOpenPanel cho <input type=file> của mọi WKWebView. Khối // MARK: bang-chon … het-bang-chon được cắt từ
// app/main.swift ghép vào hàm cauHinh dưới đây (dòng GHEP), nên đo đúng mã của app. WKOpenPanelParameters giả (lớp con ghi đè
// allowsDirectories/allowsMultipleSelection); NSOpenPanel thật nhưng không hiện (không runModal/beginSheet).
// Đảm bảo: input webkitdirectory → chọn thư mục, tệp mờ; input thường (Secrets, API, Explorer Upload Files) → chọn tệp, thư mục mờ;
// multiple chuyển tiếp ở cả hai. Chạy trên Mac (cần swiftc): python3 tools/bien_lai.py AC-762 tests/bang_chon.swift
import Cocoa
import WebKit

final class ThamSoGia: WKOpenPanelParameters {
    let thuMuc: Bool, nhieu: Bool
    init(thuMuc: Bool, nhieu: Bool) { self.thuMuc = thuMuc; self.nhieu = nhieu; super.init() }
    override var allowsDirectories: Bool { thuMuc }
    override var allowsMultipleSelection: Bool { nhieu }
}

func cauHinh(_ o: NSOpenPanel, _ p: WKOpenPanelParameters) {
    // GHEP: app/main.swift bang-chon
}

var hong = 0
func kiem(_ ten: String, _ ok: Bool, _ chi: String = "") {
    print((ok ? "ok   AC-762 " : "HONG AC-762 ") + ten + (chi.isEmpty ? "" : " | " + chi))
    if !ok { hong += 1 }
}

_ = NSApplication.shared
for (thuMuc, nhieu) in [(true, false), (true, true), (false, false), (false, true)] {
    let o = NSOpenPanel()
    cauHinh(o, ThamSoGia(thuMuc: thuMuc, nhieu: nhieu))
    let ten = (thuMuc ? "webkitdirectory" : "input thường") + (nhieu ? " + multiple" : "")
    let doc = "canChooseDirectories=\(o.canChooseDirectories) canChooseFiles=\(o.canChooseFiles) allowsMultipleSelection=\(o.allowsMultipleSelection)"
    if thuMuc {
        kiem(ten + ": chọn được thư mục, tệp lẻ mờ", o.canChooseDirectories && !o.canChooseFiles, doc)
    } else {
        kiem(ten + ": chọn được tệp, thư mục mờ (như trước AC)", o.canChooseFiles && !o.canChooseDirectories, doc)
    }
    kiem(ten + ": allowsMultipleSelection chuyển tiếp", o.allowsMultipleSelection == nhieu, doc)
}
exit(hong == 0 ? 0 : 1)

# XÉT jig-svc-loi 2026-12-16: «đang gõ ở màn SSH vẫn mất focus», phía app Mac
Đọc origin/main dafe8d2 (v2.4.2), tệp app/main.swift. Chưa sửa gì.

## 0. Hai loại mất focus mà AppKit phân biệt được
- (A) Cửa sổ chính mất key, hoặc app mất active: thanh tiêu đề mờ, phím đi sang cửa sổ hay app khác. Chỉ loại này app thấy được.
- (B) Cửa sổ vẫn key, first responder vẫn là WKWebView, nhưng focus DOM rời terminal: phím vào phần tử khác trong trang. AppKit KHÔNG thấy loại này, vì first responder không đổi khi focus DOM đổi. Loại B là việc của vo/ssh.
Hỏi Authority một câu là phân được: lúc mất focus, thanh tiêu đề Jig có mờ đi không.

## 1. Chỗ trong app có thể lấy key hay focus (tệp:dòng, origin/main)
Tự chạy, không cần người bấm:
- Sparkle kiểm nền. main.swift:182 dùng SPUStandardUpdaterController. Hẹn mốc 08:00/12:00/17:30 ở :303. Mốc bị lỡ thì bù khi app mở (:200), khi máy thức (:205-207), và ở MỖI lần app được kích hoạt (:209 didBecomeActive → kiemMoc("kich-hoat")). Không có bản mới thì Sparkle im. Có bản mới thì hộp chuẩn của Sparkle mở ra và thành key window. Nếu thủ phạm là loại này thì việc mất focus sẽ dồn quanh các mốc giờ, và trên máy đang chạy bản mới nhất thì không xảy ra.
- windowDidBecomeKey (:1592) chạy BAO_KICH_HOAT (:405) = jigBam() trong iframe SSH. Mỗi lần cửa sổ lấy lại key, trang SSH tự quyết đặt focus vào đâu (phía ssh).
- Bộ nghe chuột cục bộ (:1470): mỗi cú bấm trong cửa sổ chính chạy jigBam(x,y) (:400-404) trong SSH.
- xemFocus (:1266): khi một khung about:srcdoc (xem trước) nhận focus, app gọi jigGianh của SSH (:370, :393-396). GiuPhim (:374-391) giữ phím tối đa 0,3 s rồi gửi lại bằng NSApp.sendEvent. Nếu khung xem trước tự nhận focus lặp lại (dựng lại srcdoc chẳng hạn) thì sẽ có giật focus hoặc trễ phím. Đây là ứng viên mạnh nhất cho loại B có phần app dính vào.
- Thông báo hệ thống (:1301-1320). Banner không lấy key. Chỉ khi bấm vào thông báo thì có activate (:1319). Lần đầu app xin quyền thông báo (:1303), hộp xin quyền của hệ thống có thể lấy active một lần.
- Cầu sống lại: choCau (:1574) → moTrang (:1580) gọi web.load, trang nạp lại toàn bộ nên mất focus. App KHÔNG có webViewWebContentProcessDidTerminate, nên nếu tiến trình web văng thì không có dấu vết nào.
Do người dùng hay trang gây ra (đáng ngờ nếu trang tự gọi mà không có thao tác):
- Touch ID / LAContext (:1089-1092 đặt lại mã, :1117-1130 TouchIdNhan): hộp của hệ thống lấy key. Chỉ chạy khi trang gọi webkit.messageHandlers.touchId hay datLaiMa. Cần setup xác nhận không có lời gọi tự động, ví dụ khi phiên PROD hết hạn.
- Cửa sổ tách SSH: :584/:588 gọi makeKeyAndOrderFront khi nhận tin jigCuaSo "tach". QuanLyTach.vao (:1185-1187) kéo cửa sổ chính lên trước.
- Cửa sổ workspace: ws.vao và hoiClaude gọi raTruocWs (:639-642, :1203, :1208).
- Đăng nhập Argo: :1002 (an=false) và :1396 gọi makeKey + activate. :1377 mở Chrome. :1436 mở System Settings.
- Link ra ngoài: :1654, :1663, :1668 gọi NSWorkspace.open, trình duyệt lên trước.
- NSAlert runModal hay sheet: :1272-1275, :1603-1608 (⌘R khi còn tệp chưa lưu), :1725-1736 (alert/confirm của trang).
Không có: panel ẩn hay cửa sổ nền tự lên (DangNhapArgo an=true dùng orderBack, không lấy key), NSStatusItem, và không có reload theo Timer.

## 2. Log hiện có: chưa có log nào cho việc này
- Không có windowDidResignKey, applicationDidResignActive, hay theo dõi firstResponder (rg trên main.swift không ra).
- ghiKiem (:18) chỉ ghi ở bản thử KIEM, vào <KIEM_GOC>/kiem-log.txt. Bản phát hành không ghi.
- ~/Library/Logs/fa-devops-console.err là stderr của cầu (:1566). Tệp này bị cắt trắng mỗi lần mở app (:1565) và không có giờ.
- Các bước Argo (buocArgo :1333) đi qua cầu, không liên quan.
- Kế hoạch vết focus phía trang (POST /khung/vet, XÉT 15/12, nay ở /tmp/jig-svc-loi-xet-2026-12-15.md) CHƯA làm. Mã AC-667 đã bị dùng cho việc khác (cf5605b). Cả main lẫn nhánh hiện tại đều không có route này.

## 3. AC đề xuất (mã do lead cấp): nhật ký focus của app Mac
Ghi một dòng mỗi sự kiện vào ~/Library/Logs/Jig/focus.log. Mỗi dòng có giờ ISO kèm ms. Tệp không bị cắt khi mở app. Quá 1 MB thì xoay sang .1. Tệp nằm riêng với log của cầu, vì cầu có thể chết đúng lúc cần ghi.
Sự kiện ghi:
- win-resign-key / win-become-key của cửa sổ chính, kèm: lớp và tiêu đề của NSApp.keyWindow mới (tiêu đề cắt 60), NSApp.isActive, bundle id của NSWorkspace.frontmostApplication;
- app-resign-active / app-become-active;
- frontmost đổi (NSWorkspace.didActivateApplicationNotification), kèm bundle id;
- first responder lệch: trong bộ nghe keyDown có sẵn (:1471), nếu e.window === win mà win.firstResponder không phải web hay con của web thì ghi lớp của firstResponder, mỗi lần đổi chỉ ghi một dòng;
- sparkle-kiem (vi=moc|mo|thuc|kich-hoat) và sparkle-hop-mo, lấy từ delegate hay userDriverDelegate;
- touchid-bat-dau / touchid-xong;
- alert / sheet mở và đóng;
- xemFocus kèm số phím GiuPhim đã giữ;
- web-load / web-reload, kèm lý do (moTrang, ⌘R, ws);
- webcontent-terminate (thêm webViewWebContentProcessDidTerminate, chỉ ghi, không đổi hành vi);
- thông báo được bấm.
KHÔNG ghi ký tự, keyCode, chữ của trang hay URL có query.
Falsifier (đỏ khi):
1. Trên Mac, focus vào terminal SSH, chạy `osascript -e 'tell app "Finder" to activate'`. Trong 2 s, focus.log không có cặp app-resign-active và win-resign-key frontmost=com.apple.finder.
2. Gõ `abc` + Enter vào terminal. focus.log chứa abc, hay có dòng mới nào không phải sự kiện liệt kê ở trên.
3. Mở lại app. Dòng cũ của focus.log biến mất (bị cắt).
4. Ghi giả 1,2 MB. Tệp vượt 1 MB mà không có .1.
5. Ở bản KIEM, gọi kiemMoc giả có bản mới. Thiếu dòng sparkle-hop-mo trước win-resign-key.
6. Đổi giao diện hay chuyển màn trong trang mà không có dòng nào (loại B), nhưng test lại cho là app đã thấy. Mục này nhắc rằng app không thấy được loại B.
Test: tests/*.swift ghép đoạn MARK như tests/moc_kiem.swift để thử hàm ghi, xoay tệp và khuôn dòng (chạy trên Mac). Thêm một e2e Mac tests/e2e_focus_log.sh cho falsifier 1–3.

## 4. Cỡ, lõi, dựng lại
- Cỡ M: khoảng 60–80 dòng Swift, test swift, e2e Mac.
- CHẠM LÕI: main.swift nằm trong mã dựng, mọi màn mất bằng chứng e2e.
- PHẢI dựng lại app và phát hành 2.4.3 (hay bản dựng chẩn đoán) thì Authority mới có log. Không đổi stack.
- Bắt loại B cần thêm phía trang (vo hay ssh): nghe focusout/focusin ở shell và iframe SSH. Có hai cách:
  (a) gửi qua một message handler mới "vetFocus" vào CÙNG focus.log, không cần route cầu, nhưng phải dựng lại app;
  (b) dùng route /khung/vet như kế hoạch 15/12, thì dòng nằm ở fa-cau-jenkins.log, khác tệp.
  Khuyên (a): hai nguồn chung một dòng thời gian, khỏi phải ghép giờ giữa hai tệp. Nhận tin chỉ từ origin GOC (theo mẫu tuGoc). Thân ≤ 512, chỉ khoá trắng {loai, tag, lop, khung, man}.
- Không làm ở làn nhanh. Đề nghị đi đường jig-lead: lõi + vo + ssh.

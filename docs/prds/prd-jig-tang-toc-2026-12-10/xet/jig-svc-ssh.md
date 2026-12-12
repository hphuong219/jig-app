# XÉT jig-svc-ssh: AC-509, AC-510 (2026-12-10, chỉ đọc)

## AC-509 (nạp muộn) — SSH: PHẢN ĐỐI, giữ nạp ngay. Nếu vẫn muốn thì cỡ M và chạm vỏ (jig-svc-vo).
- Khung SSH không phải một màn rời: thanh bên SSH (#ssh-nav, shell.html:711) nối thẳng vào iframe lúc khởi động: `khung.contentWindow.moHost` (:718), postMessage `ben`/`lenh` (:1002, :1023), nhận `trang-thai`/`tep` (:997) để vẽ danh sách Host, cây tệp, chấm phiên. Nạp muộn thì thanh bên trống tới lúc mở SSH; mọi lối gọi (moHost, hoiClaude :182, soChuaLuu :183, Bảng lệnh '/' :1008, phím tắt :1029-1033) phải chờ khung nạp. Đó là việc của vỏ, không phải của trang SSH.
- Phiên terminal không mất vì nạp muộn (PTY/tmux nằm ở cầu, nối lại qua WS), nhưng chưa nạp thì chưa có WS, không có tiếng chuông/trạng thái tab. SSE `/ssh/su-kien` (sh.js:99, man/ssh/trang/js/su-kien.js:23) chỉ mở khi trang nạp: chậm nạp thì trễ trạng thái, không hỏng.
- Lợi ít: SSH không gọi `/setup/*`, không đọc Keychain khi nạp (xét gốc P1-P9). Falsifier PV-1 «7 -> 4 tài liệu» chỉ đúng nếu SSH lùi; nếu SSH ở lại thì mục tiêu là 5 tài liệu. Sửa chữ AC: bỏ «(và SSH nếu chủ SSH đồng ý)», ghi «SSH nạp ngay vì thanh bên SSH nối vào khung».
- Nếu Authority vẫn muốn lùi SSH: AC riêng, M, chủ vỏ + SSH; falsifier: mở app ở Jenkins, thanh bên không có /ssh/*; bấm Host trên thanh bên vẫn mở đúng tab trong vòng 1 giây; tab terminal đang chạy trước đó còn nguyên sau nạp muộn.

## AC-510 (đổi Project) — ĐỒNG Ý, SSH đã đúng, không cần sửa (S, chỉ thêm test).
- SSH không có trong `TRANG` (shell.html:460: ct, jk, gt, ar, sm, ap, cd), nên `nap()`/`capKhung()` (:463-:495) và `jigNapLai` không bao giờ nạp lại khung SSH khi đổi Project. Dữ liệu SSH là theo Host/máy, không theo Project, và trang SSH không đọc JIG_DU_AN. Đổi Project không làm mất terminal.
- AC nên viết rõ: «SSH nằm ngoài danh sách khung nạp lại khi đổi Project» + falsifier: đổi Project hai lần, tài liệu `/ssh` không được tải lại (không có request `/ssh` mới, bộ đếm `performance.timeOrigin` của iframe không đổi) và tab terminal đang mở còn nguyên. Cần giữ điều này khi thêm lười: đừng thêm 'ssh' vào TRANG.
- Đổi workspace (khác đổi Project) làm lệnh SSH ẩn nếu SSH không thuộc workspace (lyAn, :1023): khung đó đã có luật riêng FR-131, AC không đụng.

## Chung
- Chồng Nhóm 1 / PRD bỏ phiên PROD: không thấy chồng ở sh.js hay su-kien.js; chỉ shell.html (jig-svc-vo) bị chạm. Không chạm lõi, không cần stack, không cần khai pham-vi.md ngoài dòng shell.html đã có.
- Q1 liên quan: không có câu nào hỏi SSH; đề nghị thêm Q1-7: «SSH có ở lại nạp ngay không?» với ý kiến của tôi là có.

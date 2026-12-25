# Thư viện màn Git (không tự nạp)

- 2026-12-15 [AC-677] mở khi thanh chọn nhiều hở hay bị che ở đáy: .gl-bulk sticky bottom:0, .view đệm đáy 32 px nên hở 32 px trên Chromium; WKWebView chưa đo ⟨đọc git.css, ui.css⟩
- 2026-12-15 [AC-677] mở khi cần chứng minh «lớp phủ che nút»: elementFromPoint bỏ qua pointer-events:none, đo bằng rect
- 2026-12-02 [AC-345] mở khi e2e Git trên Mac hỏng lạ (e2e là việc của QC): mac.py rsync vào thư mục chung, kiểm `ps` xem phiên khác có chạy e2e không
- 2026-12-02 [AC-346] mở khi bảng MR chậm hay thiếu trên máy thật: nhờ Authority gọi /git/mr/ds?moi=1 qua cầu kèm X-Jig-Project, X-Jig-Workspace, xem doc_gop
- 2026-12-02 [XÉT perf] mở khi cần mã Project cho lệnh trên: GET /workspace của cầu, khoá `dang.ma`, `dang.du_an`; GET chỉ cần đúng Host
- 2026-12-02 [AC-346] mở khi định lấy token GitLab qua ssh: không được, Keychain khoá; chẩn đoán qua cầu
- 2026-12-02 [AC-346] mở khi QC hay Authority thử nóng một tệp trong Jig.app: gl_cmd chạy lại mỗi lượt, không cần mở lại app; osascript quit qua ssh có thể quá giờ [?]

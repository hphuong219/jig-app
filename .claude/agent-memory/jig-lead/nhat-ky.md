# Nhật ký thô (chưa xếp)
- 2026-12-15 [tuyet-dong] PRD tuyết đọng Frost ở docs/prds/prd-jig-frost-tuyet-dong-2026-12-15 (AC-668/669, FR-307/308, một chủ vo, cỡ M), nhánh feat/frost-tuyet-set; chờ Q1. «Frost 0 px so mốc» là AC-660/D-S12 của Storm, không phải FR-305. AC-663..667 đã dùng ở feat/ssh-gitlab-login-2.4.1.
- 2026-12-15 [tuyet-dong] Bẫy: khung_storm:525-527 (AC-660) chỉ cho khung_midnight.test.cjs khác mốc 09a9a18 đúng dòng :451 → test mới phải ở tệp riêng. Thêm khoá giao diện phải sửa giao_dien:58, khung_storm:71/:102/:516, khung_midnight:451.
- 2026-12-15 [tuyet-dong] Q1 DUYỆT «duyệt, theo đề xuất» Q-T1..T6: AC-660 0 px chỉ ràng đợt Storm; icon sparkle; nút hiện ngay; snow_dong mặc định TẮT; không lệnh bật/tắt. Lead ghi M-ST21 §9 PRD midnight. Plan+Stack (không đổi) chờ Q2.
- 2026-12-15 Hook guard_commit bắt chữ «commit -a» trong lệnh Bash (kể cả trong heredoc) → viết tệp có chữ đó bằng Write.
- 2026-12-15 [tuyet-dong] Q2 DUYỆT «duyệt, làm đi».
- 2026-12-15 [tuyet-dong] Authority hỏi vì sao ẩn ở SSH; sau khi nghe 3 hướng (ẩn / đè mỏng / đệm đáy cùng ssh) chọn «giữ ẩn ở SSH». Authority «xong AC-669 thì commit để rồi push».
- 2026-12-15 [tuyet-dong][đóng] AC-668..671 xong (8c41b38, 1405d7d, 441b18b, dc8cc61). QA Chromium trang tĩnh; chưa thử app Mac/⌘⇧P. Nút dùng icon('sparkle') trong module (chon_host.test.cjs:195 ghim data-ico rail), data-tip thay title. CSS không có đơn vị min (15min bị bỏ → 900s).
- 2026-12-15 [tuyet-dong v2] AC-676..678 xong trên feat/frost-tuyet-dong-2.4.1 (22aa389, f4fafb2, 5023925): canvas heightmap, ẩn khi co-nen, bồi theo bông. QA Chromium tĩnh; chưa thử WKWebView (boxShadow/getAnimations có lùi ngẫu nhiên), Git .gl-bulk trên Mac (Q-T12). Chưa mang về feat/frost-tuyet-set. gh chưa đăng nhập → Authority «push lên là đc», không PR.

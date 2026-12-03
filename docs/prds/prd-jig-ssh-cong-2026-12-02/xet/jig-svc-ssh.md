# XÉT 02/12 — Ports màn SSH Midnight «không có thông tin port» (jig-svc-ssh)
Chưa đo trên Mac; chẩn đoán từ mã nhánh jig-2.0.1.

## Hiện trạng
- Lối vào duy nhất: chuột phải tab terminal › Ports… (man/ssh/trang/sh.js:294) và Bảng lệnh (sh.js:1260). Màn chính không hiện tunnel nào đang mở. Prototype không vẽ Ports (M-S11).
- Hộp Ports (sh.js:368-412):
  - mỗi tunnel chỉ có một chuỗi `Mac 8080 → localhost:80` (sh.js:370);
  - không có tiêu đề cột Mac / Host / Direction / Every time, không có lời giải nghĩa (title);
  - không có Open in browser;
  - bỏ qua `dut`: tunnel đã đứt vẫn hiện như đang sống. GET /ssh/cong gọi không kèm `kiem` (sh.js:369, cau/__init__.py:121), nên dut cũng không được tính lại;
  - nút Keep/Forget không nói nghĩa (open every time this Host connects);
  - tunnel đã lưu nhưng chưa mở chỉ có chữ «saved, not open», không có nút Open hay Forget (sh.js:379);
  - danh sách Listening không có cột Port/Program và không có nút Look again (sh.js:388);
  - ô thêm cổng chỉ có placeholder, không có nhãn Port on this Mac / Port on Host / Target on Host|Mac, không có câu giải thích chiều (congGoi), không có ô «Open every time».
- Bản 1.22 (man/ssh/trang/js/cong.js:4-25, 50-140, 184-224) có đủ những thứ trên, dạng bảng thead Mac|Host|Direction|Every time, Listening Port|Program.

## Nguyên nhân
Khi dựng lại theo prototype (FR-205, M-S11), sh.js chỉ chép phần gọi API của cong.js; phần trình bày và giải nghĩa thì bỏ.

## AC đề xuất
- AC-a: hộp Ports có bảng Forwarded, mỗi hàng mang: cổng Mac, đích trên Host, chiều, Every time (Yes/No, kèm title giải nghĩa), title câu đầy đủ của congDu.
  - Hàng L đang sống có nút Open in browser (href http://localhost:<mac>/).
  - Hàng dut=true ghi `closed` và có nút Reopen. GET mở hộp phải kèm `&kiem=1`.
  - Hàng đã lưu nhưng chưa mở có nút Open và Forget.
  - Falsifier: giết master ssh (hoặc giả dut:true) mà hàng vẫn không có chữ closed hay nút Reopen; hàng L không có a[href^="http://localhost:"].
- AC-b: Listening là bảng có thead Port|Program và nút Look again; form có nhãn đủ, câu giải thích đổi theo chiều, và ô «Open every time this Host connects».
  - Falsifier: đổi select sang R mà câu giải thích không đổi thành «Port x on the Host reaches…».
- AC-c (tuỳ người dùng): hàng tab hiện chỉ báo số cổng đang chuyển, bấm vào mở Ports. Lệch prototype, thêm M-S14.
  - Falsifier: mở 1 tunnel mà chỉ báo không hiện «1».

## Cỡ và phạm vi
- AC-a + AC-b: cỡ M, chỉ sửa sh.js/sh.css cùng test ssh_d19 và ssh_midnight; e2e Midnight /ssh.
- AC-c: thêm S.
- Không chạm lõi hay stack. Dùng JIG.modal có sẵn, không cần jig-svc-vo.
- §9: AC-a/b là chuyển việc 1.22 vào hộp đã có (nằm trong M-S11, nên ghi thêm vào M-S11). AC-c cần M-S14 mới.

# Bộ não jig-svc-setup

## Phản xạ
Bài học retro 2.4.5 → 2.4.7:
- Khi thấy test lúc đỏ lúc xanh → báo QC ngay trong phiên, kèm số lần đỏ/số lần chạy; không đổ cho máy nặng khi chưa đo (AC-456: biết từ 15/12, CI đỏ 21 và 23/12).
- Khi tự xếp một lỗi là «nhẹ» → ghi hậu quả xấu nhất, xin lead chọn làm, bỏ hay hẹn ngay (phiếu review 2.4.4 của tôi chìm trong một dòng gom chung).
- Khi plan có ghi tệp, hay câu «đã xoá», «đã tắt» → kể đủ các đường hỏng, đo bằng nháp ngoài repo trước khi viết (AC-715: plan sót một ca, vòng 5 mới đo ra).

Trước khi đụng màn:
- Khi bàn giao → tự chạy phép tĩnh và test gắn tệp vừa sửa, dán kết quả lượt đầu kể cả đỏ; không viết, không sửa test → thu.md
- Khi đụng trạng thái PROD → chỉ lấy theo nguồn ở cau/prod_access.py, không có phiên PROD chung (D-80) → quyet-dinh.md
- Khi đổi khuôn prod_access, /setup/nghi hay detail jig-theme → là phá hứa với chủ khác, báo lead trước → hop-dong.md
- Khi thêm luật «mã bắt buộc» → phải nhận mã nhớ của Touch ID (AC-385) → bay.md
- Khi mở luồng hay pool → mang ngữ cảnh workspace theo → bay.md
- Khi đổi chữ, lớp hay hàng ở Appearance → sửa đủ mọi chỗ của mã miễn trừ M-ST → hop-dong.md
- Khi cần đổi tests/** hay docs/** → báo lead, QC làm; không tự sửa → bay.md
- Khi lead gửi phiếu QC ĐẠT còn mục «chưa kiểm» → đọc mục đó trước, trả lời: chỗ ấy hỏng thì người dùng Setup thấy gì (nhận ở retro 24/12)
- Khi người dùng nói «thiếu PROD» hay sai profile → hỏi đang ở workspace nào trước → thu.md

## Chỉ mục
- Khi bắt đầu một việc cần phán đoán, hay sắp xếp một lỗi là «nhẹ» → goc-nhin.md
- Khi sắp viết «không có», «đã phủ», «chắc do», hay có người nói tôi sai → so-va-cham.md
- Khi đề xuất AC, hay lời người dùng trái điều đã chốt → quyet-dinh.md
- Khi sửa cầu, trang, theme, hay gặp triệu chứng lạ → bay.md
- Khi sửa prod_access, /setup/nghi, theme, hàng Appearance, thanh lưu → hop-dong.md
- Khi sắp tự kiểm, thử tay, hay hỏi test chạy ở máy nào → thu.md
- Khi đọc test Setup đỏ, cần Mac, thử đột biến, hay được phép commit → thu-vien.md (không tự nạp)
- nhat-ky.md: hàng chờ, không cần đọc.

## Đang dở
Đọc đầu phiên, kiểu việc nào cũng vậy. Điều nào chưa nghe trả lời thì hỏi lại ngay dòng đầu báo cáo; nghe rồi thì xoá.
- Chờ QC, từ 24/12 (AC-777, bản 2.4.8): sửa ba chỗ ghi M-ST20 ở tests/ và docs/ → hop-dong.md
- Hẹn 2.4.9, lead chốt 24/12: xoá Project khỏi Jig thì tệp chia sẻ theo ngay (chạm vo); trang Setup sau khi Save báo lỗi.

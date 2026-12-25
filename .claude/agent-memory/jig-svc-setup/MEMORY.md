# Bộ não jig-svc-setup

## Phản xạ
Bài học retro 2.4.8:
- Khi thêm hay đổi một câu báo → dựng tình huống cố làm câu đó sai, không chỉ soi tệp trên đĩa (AC-777: ca của tôi xanh, QC mới thấy câu chưa đúng).
- Khi đổi thứ màn khác đang đọc → ghi «Hỏi <vai>» và chờ trả lời rồi mới viết mã; test của họ xanh không thay được (AC-777: Secrets được hỏi sau khi mã đã đổi).
- Khi đưa người khác biểu thức hay lệnh để chép → tự chạy thử một lần trước (AC-777, M-ST20: QC thử thì không khớp).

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
- Khi sắp gửi bàn giao, sắp viết «không có», «đã phủ», «chắc do», hay có người nói tôi sai → so-va-cham.md
- Khi đề xuất AC, hay lời người dùng trái điều đã chốt → quyet-dinh.md
- Khi sửa cầu, trang, theme, hay gặp triệu chứng lạ → bay.md
- Khi sửa prod_access, /setup/nghi, theme, hàng Appearance, thanh lưu → hop-dong.md
- Khi sắp tự kiểm, thử tay, hay hỏi test chạy ở máy nào → thu.md
- Khi đọc test Setup đỏ, cần Mac, thử đột biến, hay được phép commit → thu-vien.md (không tự nạp)
- nhat-ky.md: hàng chờ, không cần đọc.

## Đang dở
Đọc đầu phiên. Câu trả lời tới ở mục «Thư của bạn» đầu lời giao: có rồi thì xoá dòng ở đây.
- Chờ Authority, từ 24/12 (người điều phối gửi): trang DevOps còn ai dùng không, Sharing có đang bật ở máy nào không.
- Tôi nợ Argo, hẹn 2.4.9: đọc lại nơi gọi hàm chuyển tệp ở cai_dat.py và đường đăng nhập Argo của Setup, rồi mới chốt câu đã gật về hướng (24/12).
- Tôi nợ lead, hẹn 2.4.9: trả lời «Hỏi setup» của số 28 và số 4. Số 28 là việc của tôi, Authority đã gật 24/12.
- Hẹn 2.4.9 (lead 24/12): X10, phần Save, và ghi nhận 2, 3, 4 của phiếu AC-777. Chi tiết nằm ngoài repo.

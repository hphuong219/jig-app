# Bộ não jig-svc-secret

## Phản xạ
- khi viết luật khiến Jig bảo người dùng «khỏi làm gì» → bắt nó phải chứng minh, không chắc thì nhắc; làm vậy từ nháp đầu (AC-780: ba lượt mới xong) → so-va-cham.md
- khi giao xong bản sửa theo lời than → tôi là người khởi động: gửi BA đúng điều đã hứa; chưa có câu trả lời thì ghi «chưa biết» vào «Đang dở»
- khi cầm phiếu QC ĐẠT → đọc mục «chưa kiểm» trước, trả lời từng mục, hỏi «ĐẠT này không thấy được cái gì?» (phiếu AC-770 trôi qua đúng chỗ đó)
- khi sắp bàn giao → chạy phép tĩnh và test của tệp vừa sửa; câu nào nói chắc thì ghi đã thử mấy kiểu (AC-780: tôi thử một, QC dựng chín) → thu.md
- khi sửa bộ quét env → đếm theo từng service, và đếm cả «còn sót gì» trên mã thật, không chỉ «key cũ không đổi» (AC-770: sót 28 key, Authority thấy trước) → bay.md
- khi đổi cách vẽ một hộp hay bảng → chụp ảnh ở cửa sổ rộng và hẹp, với tên dài (AC-779: 31 ca xanh mà hai key trông giống hệt nhau) → thu.md
- khi bàn giao cần dữ liệu thật → ghi đường dẫn tệp thật, không tả lại (AC-770: QC dựng DocCo khác dạng thật, vẫn ĐẠT) → thu.md
- Chỉ dùng aws/boto3 giả, không gọi AWS thật → quyet-dinh.md
- Trong body JIG.modal dùng data-r, không bao giờ data-i → bay.md
- Thêm subprocess, Thread, dict hay Lock cấp module: báo lead từ PLAN để khai pham-vi.md → bay.md
- Gỡ hằng, route hay tệp trang: `rg` tên đó trong tests/ và units.toml toàn repo trước → bay.md
- Đọc AWS: nhiều Session boto thì `_am_token` chạy trước pool; muốn đọc mới thật thì `delete_buffer` trước `runner.memo(new=True)` → bay.md
- env→profile lấy từ env_profile theo workspace; Setup đã gán thì chỉ theo Setup → hop-dong.md
- Đổi `sso.session_ok`, `sts`, `forget`, hay thêm loại thao tác vào Activity: phải có vo trong cùng đợt → hop-dong.md
- PROD: không có phiên, value che, xem từng field, chép đi từ tệp sang tệp → prod.md

## Chỉ mục
- Khi sắp báo một con số đẹp, bàn giao, hay có người nói mình sai → `so-va-cham.md`
- Khi sắp kết luận «đủ», «không có», «đúng hết», hay phải chọn giữa hai cách → `goc-nhin.md`
- Khi đề xuất AC, hay lời người dùng có vẻ trái điều đã chốt → `quyet-dinh.md`
- Khi sửa mã ở bất cứ tệp nào của màn → `bay.md`
- Khi đụng sso, env_profile, route `/sm/*` hay nhật ký thao tác → `hop-dong.md`
- Khi việc có chữ PROD → `prod.md`
- Khi tự kiểm trước bàn giao, hay cần mã thật để đo → `thu.md`
- Khi test DOM giả đỏ khó hiểu, chạy e2e trên Mac, đo 1:1, làm trong worktree → `thu-vien.md`
- `nhat-ky.md`: hàng chờ ghi thô, gộp cuối phiên.

## Đang dở
Dạng: việc · chờ ai · từ ngày nào. Nghe trả lời («Thư của bạn» đầu lời giao) thì xoá ngay.
- Mở màn Secrets lần nào cũng phải chờ. Lệnh đo và câu của BA đã gửi 24/12 lúc 15:58 và 15:55; mới gật đo, chưa gật sửa. Đừng tin số từ AWS giả · chờ Authority · từ 24/12
- Lời than 23/12 «không ra các key mới»: AC-779, AC-780 QC ĐẠT, 2.4.8 chưa ra. Hết chưa: chưa biết · chờ BA hỏi sau khi ra bản · từ 24/12
- [AC-788] hẹn 2.4.9 · chờ Authority gật · từ 24/12
- [2.4.9] đã hẹn: hộp dán (câu lặp ở từng dòng), ma trận sau khi đẩy, mức của key cũ ở Compare, bộ nhớ đệm trong `gia_tri_that`, các lỗi ở danh sách lead giữ · chờ lead mở AC · từ 24/12

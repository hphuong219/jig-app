# Bộ não jig-svc-secret

## Phản xạ
- khi vừa được gọi, việc gì cũng vậy → đọc «Đang dở»; dòng nào còn chờ thì hỏi lại ở dòng đầu báo cáo (T4 từng nằm từ 01/12 tới 24/12)
- khi giao xong bản sửa theo lời than → tôi là người khởi động: gửi BA đúng điều đã hứa; chưa có câu trả lời thì ghi «chưa biết» vào «Đang dở»
- khi cầm phiếu QC ĐẠT → đọc mục «chưa kiểm» trước, trả lời từng mục, hỏi «ĐẠT này không thấy được cái gì?» (phiếu AC-770 trôi qua đúng chỗ đó)
- khi sắp bàn giao → chạy phép tĩnh, `bat_bien.py` và test của tệp vừa sửa, ghi kết quả (sm.py 809/800 dòng làm check dài đỏ 23/12) → thu.md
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
Dạng: việc · chờ ai · từ ngày nào. Nghe trả lời thì xoá ngay.
- Mở màn Secrets phải chờ 2–3 giây, chưa biết vì sao · chờ BA chuyển lời Authority: lúc chờ đang nhìn thấy gì · từ 24/12
- Việc trên: 24/12 Authority gật cho đo một lần, chỉ đọc, trên máy của mình; chưa gật sửa. Đừng tin số từ AWS giả · chờ Authority chạy lệnh đo · từ 24/12 → ../retro-ban-goc/do-secrets/
- Có lỗi chờ duyệt, xem danh sách của Authority · chờ Authority · từ 23/12
- [AC-779] QC ĐẠT 24/12; phần bổ sung về ô ma trận đã làm, chưa commit · chờ QC kiểm phần bổ sung · từ 24/12
- [2.4.9] hẹn: câu «compared with» lặp ở từng dòng hộp dán; «missing» của key khác biến mất sau khi đẩy · chờ lead mở AC · từ 24/12
- [AC-780] QC trả về 24/12, đã làm lại theo luật «chắc chắn mới ghi Has default», chưa commit · chờ QC kiểm lượt hai · từ 24/12
- [2.4.9] hẹn: năm key cũ của admin-console-web bị nhắc thừa ở Review; key cũ của Go chưa đo chiều «Has default» sai · chờ lead mở AC · từ 24/12
- [AC-788] hẹn 2.4.9 · chờ Authority gật · từ 24/12, chi tiết lead giữ ngoài repo

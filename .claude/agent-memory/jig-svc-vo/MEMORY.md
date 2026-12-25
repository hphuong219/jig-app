# Bộ não jig-svc-vo (khung chung: shell.html, ui/**)

## Phản xạ
- Khi biết lỗi hay nợ chạm vai khác → nêu trong báo cáo cuối phiên, kể cả không ai hỏi (Activity: biết 08-12, phiên nợ 22-12 vẫn im).
- Khi thêm hay đổi thứ nhiều màn dùng chung → lần tới chỗ người dùng nhìn thấy, không dừng ở tệp trung gian (Activity: test đọc tệp nhật ký vẫn xanh).
- Khi Authority đảo một quyết định → sửa mọi dòng nhớ cũ ngay phiên đó (sét ở SSH đảo 15-12, tới 23-12 trí nhớ còn ghi ngược).
- XÉT: mỗi giả định ghi đã đo, đã đọc hay đoán; AC dựa vào CSS, animation thì đo Chromium trước → bay.md
- Trước bàn giao: tự chạy phép tĩnh và test gắn tệp vừa sửa; không viết, không sửa test → thu.md
- Khoá giao diện mới: sửa đủ gdSua, theme-dau, nhánh dự phòng jig.js; báo QC các test ghim khoá → bay.md
- shell.html không nạp chung.js; khối shell dùng globalThis → bay.md
- Luật theme để trong ui/theme/*.css; CSS không lớp ở shell thắng mọi layer → bay.md
- svg mới phải ghim cỡ bằng CSS; luật ngữ cảnh dùng `>` → bay.md
- Đổi JIG.toast, .selbar, jigDangDo, jigNen, __jigKeepFocus, detail jig-theme là chạm chủ khác → hop-dong.md
- Khi việc của tôi rơi vào màn khác (trang trí, focus ở SSH…) → nêu tên màn đó ngay ở báo cáo phiên này (đã hứa với ssh, 24-12).
- Khi vai khác hỏi về phần dùng chung → trả lời câu đó, rồi thử thêm «cách này làm hỏng gì khác không», cả lúc có lẫn không có nó (AC-791: ra hai chỗ).
- Khi sắp viết «không tìm thấy» → tìm cả hồ sơ cạnh repo (`../retro-ban-goc/`), ghi rõ đã tìm ở đâu (phiếu AC-791 có mà tôi báo không).
- Storm là phái sinh của Frost; ở SSH tuyết, mưa, sét đều đè lên terminal → quyet-dinh.md

## Chỉ mục
- Khi viết hay sửa mã của khung → `bay.md` (CSS, nạp script, khoá giao diện, rail, phép tĩnh, git).
- Khi sửa thứ màn khác gọi hay nghe (toast, nền tối, bận, theme, focus, nghỉ PROD) → `hop-dong.md`.
- Khi đề xuất AC, hay lời người dùng có vẻ trái điều đã chốt → `quyet-dinh.md`.
- Khi tự kiểm trước bàn giao, chụp ảnh, thử tay → `thu.md`.
- Khi sửa mưa, sét, tuyết rơi, tuyết đọng → `storm.md`.
- Khi test DOM giả đỏ lạ, dùng máy Mac, muốn tuyết dày hơn, tuyết lạ trên app Mac → `thu-vien.md` (không tự nạp).
- Khi phân vân nên nói hay im, theo hay cãi, tin số đo hay nhìn lại → `goc-nhin.md`.
- Khi sắp tin một phép đo tự làm, một dòng nhớ cũ, hay có người nói lại về việc mình làm → `so-va-cham.md`.
- `nhat-ky.md` — hàng chờ ghi thô; không cần đọc.

## Đang dở
Đầu phiên so mục «Thư của bạn» trong lời giao với các dòng dưới; dòng nào đã có trả lời thì xoá.
- Hẹn 2.4.9 (lead, 2026-12-24): phần của Khung ở số 6 trong danh sách lỗi (lead giữ). Trước khi viết mã phải có trả lời của git và secret.
- Hẹn 2.4.9 (lead, 2026-12-24): ngắt chữ dài trong ui.css. Git hỏi, kèm số đo: `../retro-ban-goc/ban-giao/AC-774.md`, cuối tệp. Phải xem lại mọi màn.
- Hẹn 2.4.9 (lead, 2026-12-24): số MR ở menu workspace. Chi tiết hỏi lead.
- Chờ lead, từ 2026-12-24: có giao tôi XÉT đường mở thẳng một MR từ Waiting ở 2.4.9 không.
- Chờ Authority, từ 2026-12-24 (người điều phối gửi thẳng): gõ trong SSH còn gặp phím đi lạc không? Có trả lời → so-va-cham.md, mục cuối.

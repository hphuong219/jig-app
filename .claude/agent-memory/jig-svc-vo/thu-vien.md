# Thư viện của jig-svc-vo (không tự nạp)
Mỗi dòng: mở khi nào → điều cần biết.

- Mở khi tuyết đọng hay chổi quét lạ trên app Mac → bản làm chỉ đo bằng Chromium, chưa đo WebKit (AC-676..680); không đọc được pha bông thì bồi ngẫu nhiên. [?]
- Mở khi người dùng báo mất phím ở SSH → xin họ «Copy Focus Trace» ngay sau lúc bị; hướng để dành: lưu vết ra đĩa, log phía app (PRD ssh-mat-focus).
- Mở khi người dùng muốn tuyết rơi dày hơn → đề xuất cũ: khoá mức nhẹ/vừa/dày, thêm lớp <i> dùng lại box-shadow; hàng công tắc của Setup.
- Mở khi test DOM giả đỏ mà app đúng → DOM giả không nổi bọt, setAttribute không cập nhật dataset, jig.js bắt window lúc import.
- Mở khi test vết focus đỏ lây → Phan.prototype dùng chung cả tệp, phải tra() trong finally.
- Mở khi test có đồng hồ giả treo hay không chạy hẹn → mock timers phải tua từng nhịp 500 ms; vòng lái tay phải có trần.
- Mở khi so 1:1 với prototype không thấy lệch độ mờ → tests/proto/probe.js không đo opacity (chỉ coi 0 là ẩn).
- Mở khi sha git biến mất khỏi nhật ký → bộ lọc chỉ bỏ chuỗi hex 32–36 ký tự; sha 40 ký tự không bị lọc (AC-371).
- Mở khi được giao chạy shield check (thường là QC) → chạy nền, chỉ tin dòng cuối; bỏ biến GITLAB_LOGIN_* khỏi env, không thì AC-644 đỏ giả.
- Mở khi phải thử trên Mac → tests/e2e_thu.sh nhận CONG riêng; do_1_1_mac dùng cổng từ 8571; ssh nền cần `</dev/null`. [?]

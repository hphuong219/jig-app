# Quyết định còn hiệu lực về màn Secrets

- 2026-12-24 [AC-780] Lead: key thừa theo gói Go dùng chung thì chấp nhận, miễn chỉ ở Has default, không thành Must fix, không đổi màu ô ma trận.
- 2026-12-24 [AC-779] BA: key vừa lưu thấy ngay là đủ, mở lại Jig nằm ở All fields cũng được; nhưng lưu mà chưa đẩy thì phải còn trong phần sẽ đẩy.
- 2026-12-24 [D-76 T4] Giữ: Setup đã gán một phần env thì chỉ theo Setup (lead trả lời).
- 2026-12-24 [S-6] Giữ như đang chạy, không thêm che. [S-5] và phép đo (b) của AC-732: bỏ.
- 2026-12-24 [2.4.8] Authority: key lạ lúc dán thì hỏi, không bỏ; bỏ hẳn nhóm «có thể là env, chưa nhận ra» → yeu-cau.md của prd-jig-secret-dan-key-la.
- 2026-12-23 [retro] Authority: chủ màn chạy phép tĩnh và test có sẵn trước bàn giao, không viết hay sửa test (thay luật cũ «không chạy test»).
- 2026-12-23 [retro] Authority: giả định còn «đoán» thì chưa viết mã; bàn giao tối đa 20 dòng.
- 2026-12-23 [AC-770..772] Authority gật: nhận env theo thân hàm bọc, bí danh web, hiện tên key mới (cả key có mặc định) ngay trên bảng Compare.
- 2026-12-08 [PLAN] Authority: phiên LÀM không chạy AWS thật, chỉ aws/boto3 giả.
- 2026-12-03 [D-GH-4] Bỏ Hold to reveal; đừng dựng lại. Route GET /sm/gia-tri vẫn sống, dùng cho xem value. ⟨đọc man/secret/cau/__init__.py⟩
- 2026-12-03 [D-GH-4] Value env thấp hiện thẳng (M-SM12); riêng PROD che → prod.md. ⟨đọc midnight.py::reveal⟩
- 2026-12-03 [D-GH-4] Add missing: addHow/addReady, value và goi_y từ /sm/so-env, hàng mang data-r. ⟨đọc sm.js::addReady, goi_y.py::show⟩
- 2026-12-03 [D-GH-4] Bộ chọn env chung (M-SM15, có All) giữ; nhóm luôn theo foundEnvs(). ⟨đọc sm.js::foundEnvs⟩
- 2026-12-03 [D-GH-4] /sm/so-env ghi một dòng nhật ký thao tác. ⟨đọc sm.py::sm_compare_env⟩
- 2026-12-08 [AC-392] Lead: giữ route /sm/do, /sm/day-lap dù trang không gọi → hop-dong.md.

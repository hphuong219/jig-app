# Quyết định Authority về màn Setup (còn hiệu lực)

- 2026-12-23 [retro] Chủ màn chạy phép tĩnh và test gắn tệp vừa sửa; không viết, không sửa test; không e2e. Luật: CLAUDE.md «Cách làm từ bản sau 2.4.7». (thay luật cấm chạy test)
- 2026-12-23 [retro] Gộp vo, api vào setup: Authority CHƯA đồng ý, còn bàn vì lo trí nhớ phình. Giữ vai riêng, giữ não gọn.
- 2026-12-24 [số 13] Viết mã, phép tĩnh, test đơn vị ở Linux; ký, WebKit, e2e chỉ ở Mac. (thay bản 21-12)
- 2026-12-24 [số 20] Setup gán tài khoản AWS cho env nào thì Secrets chỉ theo phần đó, không tự dò env còn lại: giữ như đang chạy.
- 2026-12-11 [D-80 FR-242..246] PROD theo nguồn: cau/prod_access.py thay hẳn phiên đăng nhập PROD chung. ⟨đọc cau/prod_access.py::cau_hinh⟩
- 2026-12-11 [AC-463] Mã xác nhận tối thiểu 1 ký tự, bỏ ngưỡng 10. ⟨đọc cau/codes.py::setup_set_code⟩
- 2026-12-11 [AC-393] Về env thấp khi nghỉ: setup.json là nguồn duy nhất; tệp idle cũ chỉ đọc một lần để chuyển. ⟨đọc man/setup/cau/midnight.py::idle_on⟩
- 2026-12-09 [AC-364] Lệch plan đã chấp nhận: kiểm lại một nguồn PROD thì chỉ nguồn đó, không kiểm cả bốn → hop-dong.md.
- 2026-12-01 [AC-304] Hộp Profiles… ở Connections chỉ hiển thị; gán profile ở form Workspace. Người dùng hay nhầm chỗ này. ⟨đọc setup.js::awsProfiles⟩
- 2026-12-01 [AC-304] Checkbox account mờ mà vẫn tick = account đã có profile, không phải lỗi. ⟨đọc setup_midnight.test.cjs⟩
- 2026-12-15 [AC-655] Storm chỉ hiện khi cầu có storm.css; không Coming soon. Midnight, Frost luôn hiện. ⟨đọc setup.js::themeCards⟩
- 2026-12-15 [AC-671 D-T12] Settled snow mặc định TẮT; khoá vì theme khác Frost nói trước, rồi mới tới Snowfall tắt. ⟨đọc setup.js::dongTip⟩

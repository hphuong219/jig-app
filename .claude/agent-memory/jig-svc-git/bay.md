# Bẫy màn Git

## Trang
- 2026-12-02 [AC-345] JIG.screen gọi render ngay lúc nạp git.js: helper khai `const` ở sau là TDZ, trắng trang, mọi test DOM đỏ. Dùng `function` ⟨đọc git.js::skelRows⟩
- 2026-12-22 [AC-748] Ngăn kéo sống qua lần vẽ lại bảng: lấy lại hành động qua STATE.acts, closure cũ trỏ tới bảng đã rời DOM ⟨đọc git.js::openDrawer⟩
- 2026-12-24 [AC-787] Hộp, ngăn kéo giữ bản chụp MR; DATA chỉ sửa theo khoá (freshen, settle). Đừng truyền đối tượng của DATA qua await ⟨đọc git.js::settle⟩
- 2026-12-24 [AC-787] Hàng đang hiện lấy ở `drawn`, không ở DATA: DATA mới hơn trong lúc đợi Merged, Closed về ⟨đọc git.js::drawn⟩
- 2026-12-24 [AC-787] Refresh thay thân màn: hàm của bảng cũ còn sống. list() tự chuyển sang STATE.list, drawNotes có thể không thấy khối ghi chú

## Cầu
- 2026-12-02 [AC-347] mr_page, mr_detail phải CHÉP bản đệm trước khi sửa (loi_phan, label_row), không thì lượt sau classify chồng câu lỗi ⟨đọc mr.py::mr_detail⟩
- 2026-12-22 [AC-748] man/git không được nạp man.cho dù lười hay importlib: ranh_gioi.py quét cả chuỗi. Báo màn khác qua nguon/gitlab hay móc lõi ⟨đọc qc/AC-748.md⟩

## nguon/gitlab
- 2026-12-02 [AC-346] GitLab thật chặn GraphQL quá complexity 250 (~35 mỗi project): GQL_PROJ=6, quá thì chia đôi ⟨đọc gl_cmd.py::_gql_part⟩
- 2026-12-02 [AC-346] Đừng chỉnh GQL_PROJ để tăng tốc: 2/4/6 đo như nhau, 1,4–2,1 s của Merged là phía GitLab [?]
- 2026-12-02 [AC-346] phien.giu(J) chỉ thay J.http khi skill có _OPENER; skill giả của test không có nên vẫn đi J.http giả ⟨đọc phien.py::giu⟩
- 2026-12-02 [AC-346] Lỗi connect, gửi là HttpError(0); lỗi lúc getresponse để nguyên như urllib. Đừng «sửa» cho đồng nhất ⟨đọc phien.py::Phien.http⟩
- 2026-12-21 [AC-693] user_notes_count có thể không đếm note gắn vào commit, còn discussions có: đo thread và env, đừng đo «count 0 thì không có note» [?] ⟨đoán⟩

## Cây chung
- 2026-12-02 [AC-347] Thử biến thể mã trên bản chép ngoài repo (chỗ để: thu.md): sửa tạm trên cây chung từng bị phiên khác commit nhầm (9febbb88)
- 2026-12-23 [AC-748] pham_vi.py có thể đỏ vì mã dở của chủ khác: tìm đúng tệp gây đỏ rồi ghi vào bàn giao, đừng quen bỏ qua màu đỏ ⟨đọc qc/AC-748.md⟩
- 2026-12-24 [AC-201] Bộ nhớ cấp module ở cầu: viết thường, có gạch dưới, và phải có một dòng ở pham-vi.md (tệp của vai khác): hỏi lead trước khi thêm

# Bẫy màn Git

- 2026-12-02 [AC-345] TDZ: JIG.screen gọi render ngay lúc nạp git.js; helper render dùng (skeleton, skelRows…) khai `const` sau là cả 27 test DOM trắng trang. Dùng `function`.
- 2026-12-02 [AC-347] mr.mr_detail phải CHÉP bản đệm trước khi sửa (loi_phan, label_row); sửa tại chỗ thì câu lỗi bị classify chồng ở lần đọc sau.
- 2026-12-02 [AC-347] Đừng thử falsifier bằng sed lên tệp chung (client.py) khi phiên khác đang commit: phiên loi từng commit nhầm dòng `pass` tạm (9febbb88).
- 2026-12-02 [AC-347] Thử falsifier trên bản chép (mac-check thư mục riêng), hoặc sửa-thử-trả thật nhanh.
- 2026-12-02 [AC-346] GraphQL: GitLab thật chặn complexity 250 (~35/project) → GQL_PROJ=6 + chia đôi khi lỗi; đừng chỉnh GQL_PROJ (2/4/6 đo như nhau, merged 1,4-2,1 s là phía GitLab).
- 2026-12-02 [AC-346] phien.giu(J) chỉ thay J.http khi skill có _OPENER (skill thật); skill giả của test không có nên vẫn đi GitLab.get giả.
- 2026-12-02 [AC-346] urllib để nguyên lỗi lúc getresponse (TimeoutError), chỉ lỗi connect/gửi mới thành HttpError(0); phien bắt chước đúng vậy, đừng "sửa" cho đồng nhất.
- 2026-12-21 [AC-693] user_notes_count (nghi) không đếm note trên commit, mà discussions của MR có → phép đo "count 0 thì không note user" đỏ giả; đo thread/env.
- 2026-12-22 [AC-748] Ngăn kéo MR giữ closure act của bảng cũ; vẽ lại bảng dưới ngăn kéo thì phải đổi act qua STATE.acts, không thì Merge trong ngăn kéo cập nhật listEl đã rời DOM.
- 2026-12-22 [AC-748] man/git không được nạp man.cho dù nạp lười hay importlib (tests/ranh_gioi.py quét cả chuỗi). Báo màn khác qua nguon/gitlab (vd drop_gen) hay móc lõi.

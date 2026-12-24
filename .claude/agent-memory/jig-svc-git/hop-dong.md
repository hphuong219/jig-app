# Hợp đồng màn Git với chủ khác

## Đệm
- 2026-12-02 [AC-347] /git/mr/xem đệm 60 s, khoá `mr-xem-<pid>-<iid>`; drop_pages và Refresh của bảng (moi=1) bỏ cả đệm ngăn kéo ⟨đọc client.py::mr_detail⟩
- 2026-12-21 [AC-716] drop_details = delete_buffer("mr-xem-", starts=True): lượt đang bay không ghi lại bản cũ, nhờ thế hệ của lõi (AC-730) ⟨đọc runner.py::delete_buffer⟩

## Với Waiting (jig-svc-cho)
- 2026-12-22 [AC-748] drop_gen(code)->int tăng ở CUỐI drop_pages(), sau khi bỏ đệm; chỉ tăng, không reset. Đừng dời chỗ tăng ⟨đọc client.py::drop_pages⟩
- 2026-12-22 [AC-750] Waiting chụp drop_gen TRƯỚC lượt đọc, khác thì đọc lại GitLab. Git KHÔNG gọi board.forget (thay bản 22-12) ⟨đọc board.py::DROP_GEN⟩
- 2026-12-23 Waiting đọc GitLab bằng tiến trình riêng, đệm ở board.cache, không chung đệm Git: GitLab bị đọc 2 lần (thay bản 02-12) ⟨đọc waiting_read.py::read_gitlab⟩
- 2026-12-24 Hai bên đồng ý giữ hai đường đọc MR riêng; đừng đề nghị gộp lại nếu không có số đo mới
- 2026-12-24 [AC-774] Chữ tên repo của MR theo cùng luật với Waiting; đổi một bên thì báo bên kia ⟨đọc git.js::repoPath, cho.js::mrPath⟩
- 2026-12-24 [AC-787] Hàng MR: pipeline None là không đọc được (không cho xem, hay thiếu trạng thái), "" là không có. Cùng luật với mr_one của Jenkins ⟨đọc gl_cmd.py::pipe_status, jenkins_cfm.py::mr_one⟩
- 2026-12-24 [AC-787] Danh sách REST không có head_pipeline, GraphQL trả null cho cả hai ca: đừng suy None từ đó (docs.gitlab.com, API merge_requests)
- 2026-12-23 Waiting gọi gl.mr_rows, mr_close_row, close, drop_pages: đổi chữ ký hay khuôn trả về phải báo chủ cho ⟨đọc man/cho/cau/mr.py⟩

## Với Jenkins (jig-svc-jenkins)
- 2026-12-23 [AC-342] Ngăn kéo Trigger đọc GET /tags?repo= của Git: khuôn {tag: [{ten, sha}]}, lỗi thêm {loi, kieu}; đổi phải báo ⟨đọc mr.py::suggest_tag⟩

## Trong màn, giữa trang và cầu
- 2026-12-24 [AC-787] Trang gửi sha, pipeline, và dich của từng MR trong lô: đó là «cái người dùng đã thấy». Cầu so với lượt đọc mới, thiếu thì từ chối ⟨đọc mr.py::merge_one⟩

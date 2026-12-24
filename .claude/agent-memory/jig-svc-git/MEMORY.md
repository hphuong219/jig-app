# jig-svc-git — trí nhớ màn Git

## Phản xạ
- 2026-12-23 [retro] khi sắp nới một câu luật (docstring, README) → dừng, ghi ngoại lệ ở dòng đầu bàn giao, chờ lead quyết rồi mới viết mã (AC-748 vòng 1 trượt)
- 2026-12-23 [retro] khi chủ khác đưa sẵn cách sửa → đối chiếu luật ranh giới FR-215 trước khi làm theo, xong chạy tests/ranh_gioi.py (AC-748, phải thêm AC-750)
- 2026-12-23 [retro] khi thêm cơ chế mới → thử bản tái dùng cái có sẵn trước, bàn giao ghi số dòng thêm và vì sao không chọn bản ngắn (AC-748: 45 dòng, bản nháp 10 dòng)
- 2026-12-24 [retro] khi sắp viết mã → tự hỏi màn nào khác cũng hiện hay cũng dùng thứ này; có thì hỏi chủ màn đó trước, kể cả khi tưởng không cần (AC-748)
- 2026-12-24 [retro] khi nói về mình, khen hay nhận lỗi → dẫn được hồ sơ mới nói; sổ của tôi chép từ giấy tờ, không phải nhớ ra (đã nhận nhầm một lỗi)
- 2026-12-23 [luật mới] Trước bàn giao tự CHẠY test có sẵn, không viết, không sửa test; không e2e, shield check, app → thu.md
- 2026-12-02 [AC-345] Helper mà render dùng lúc nạp git.js phải là `function`, không `const` khai sau (TDZ) → bay.md
- 2026-12-02 [AC-347] Sửa dữ liệu lấy từ đệm thì CHÉP trước, không sửa tại chỗ → bay.md
- 2026-12-22 [AC-748] Mọi lệnh ghi MR, mọi rc, phải gọi gl.drop_pages(): nó bỏ đệm và báo Waiting → hop-dong.md
- 2026-12-24 [AC-787] khi viết một phép so trước khi ghi → thiếu dữ liệu thì phải TỪ CHỐI, không được bỏ qua; viết ca thiếu từng trường (QC trả về một lần)
- 2026-12-24 [AC-787] khi có await, hộp hay ngăn kéo giữa lúc lấy MR và lúc dùng → chụp bản riêng, ghi kết quả theo khoá, hỏi khoá lại trước khi gửi → bay.md

## Chỉ mục
- khi phải chọn giữa hai cách làm, hay thấy đề bài chưa ổn → goc-nhin.md (tôi hay sai và hay nghĩ khác ở đâu)
- khi sắp viết «hiếm», «ổn», «đủ» mà chưa thử, hay vừa bị ai nói là sai → so-va-cham.md (đọc kiểu đã lặp, rồi ghi thêm)
- khi LÀM bất kỳ AC nào của màn → bay.md (trang, cầu, nguon/gitlab, cây chung)
- khi sửa đệm, route, chữ ký hàm của nguon/gitlab/client.py hay /tags → hop-dong.md (Waiting, Jenkins dựa vào)
- khi sắp bàn giao, cần biết chạy test nào hay đo thời gian đọc → thu.md
- khi đề xuất AC đụng hành vi đã chốt (Approve đã gỡ, squash một bộ cho cả lô, nhãn pipeline) → quyet-dinh.md, man/git/README.md, rồi quyet-dinh.md của PRD midnight-prototype
- khi thanh chọn nhiều hở hay bị che, e2e Mac trục trặc, cần chẩn đoán GitLab qua cầu → thu-vien.md

## Đang dở
Đọc mục này đầu mỗi phiên. Dòng nào chưa có trả lời thì hỏi lại ở dòng đầu báo cáo; có rồi thì xoá.
- Phần Git trong danh sách chờ duyệt: hẹn 2.4.9 (lead trả lời 24/12)
- [AC-748] Tiêu điểm và vị trí cuộn của bảng sau ngăn kéo MR: hẹn 2.4.8, Authority thử trên Mac (lead trả lời 24/12)
- Kỹ năng thử thứ tự chen nhau (kiểu 1 trong sổ đã lặp): lead xét sau khi 2.4.8 ra (24/12)
- [AC-774] Ô tìm nhận đường repo, tiêu đề ngăn kéo cập nhật khi quay lại màn: hẹn 2.4.9 (24/12)
- [AC-787] Bàn giao lần 4, 24/12: retro-ban-goc/ban-giao/AC-787.md ngoài repo. Chờ QC, từ 24/12
- [AC-787] Hai đề nghị cho 2.4.9 nằm trong bàn giao ngoài repo. Chờ lead, từ 24/12
- [AC-790] QC ĐẠT 24/12; câu chữ của skipped và năm câu khác: chờ lead, từ 24/12. Ngăn kéo ghi «No pipeline» khi không đọc được: đề nghị 2.4.9
- «MR 3 of 20» và trang gửi từng MR một: hẹn 2.4.9 (lead, 24/12). Làm xong thì bỏ được trần 40 giây

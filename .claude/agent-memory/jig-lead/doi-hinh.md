# Đội hình: ai hay đụng ai

## Cặp màn hay đổi cùng nhau
- 2026-12-02 [argo-lo] vo + cho: test AC-332 (.selbar) bám token .ch-bar của Waiting; Waiting đổi .ch-bar thì test khung đỏ.
- 2026-12-02 [argo-lo] Argo + vo: action PROD của Argo dựa ui/chung.js (ppTuChoi, ppKiemNghi) và JIG.toast; lỗi ở đó sửa bên vo.
- 2026-12-15 [storm] Theme (data-theme/data-troi) chỉ vo + setup sửa; frost có 507 chỗ/12 tệp CSS/9 chủ, đừng đụng rộng.

## Thói quen của chủ
- 2026-12-08 [plan] Chủ hay đoán tên khoá của chủ khác (cho đoán loi["jenkins_prod"]); lúc gộp Plan đối chiếu bên phát.
- 2026-12-08 [AC-392] Gỡ trang/tệp: trước khi giao, rg tên tệp/hằng bị gỡ trong units.toml và tests/ để đưa sẵn vào scope (AC-392 mở scope 3 lần).

## Chia việc khi nhiều chủ chung worktree
- 2026-12-23 [retro P4] Mỗi nhóm AC phụ thuộc nhau một worktree (10/11 phiếu): chung cây thì đỏ của chủ này lẫn vào phiếu của chủ kia (thay bản 02-12).
- 2026-12-02 [hieu-nang] `git commit -- <tệp>` lấy cả tệp → gói nhầm hunk chủ khác (9febbb88); hai chủ chung tệp thì xếp tuần tự hoặc dặn `git add -p`.
- 2026-12-15 [storm] mien_tru.json không thuộc lead; giao chủ đang làm AC chạm nó (setup ở AC-655, argo ở AC-319).

## Làm mịn yêu cầu
- 2026-12-15 [storm] «Thêm hiệu ứng vào theme» có thể nở thành theme mới: hỏi «gắn vào theme cũ hay tách» ngay ở Q1.
- 2026-12-21 Agent isolation=worktree tạo từ main, không từ nhánh hiện tại: kiểm `git log -1` trước khi giao LÀM.

## Review và lời giao
- 2026-12-21 [review-2.4.4] Trước khi xếp mức, hỏi chủ: hồi quy so với origin/main không, tái hiện được không; «nghi» đã từng là hồi quy thật.
- 2026-12-22 Ba luật hay trượt nhất: luong_cau (ghi thẳng runner.memory), ranh_gioi (màn nạp màn), pham_vi (biến module chưa khai).

## Chạy retro và việc nhiều agent cùng lúc
- 2026-12-23 [retro] Lead nộp bài sau cùng: vòng 4 có 9/11 người đọc bài lead trước khi viết, phiếu mất độc lập.
- 2026-12-23 [retro] Mỗi agent một thư mục nháp riêng, ghi sẵn trong lời giao (Jenkins từng đè bản nháp của SSH).
- 2026-12-23 [retro] Đề retro hỏi về thói quen và phối hợp; không giao ai soi mã, kể cả lúc dựng thư viện nhớ.

# Trí nhớ jig-lead

## Phản xạ
- Trước khi hỏi Authority, mở quyet-dinh.md: câu đã trả lời thì không hỏi lại.
- Duyệt LÀM hỏi bằng lời thường, không qua AskUserQuestion (quyet-dinh.md).
- Gọi chủ chỉ với nhãn XÉT hoặc LÀM MỘT AC; Plan tự gộp từ báo cáo XÉT (van-hanh.md).
- Khai đơn vị vào units.toml lúc giao LÀM, không lúc lập Plan (van-hanh.md).
- Cấp mã AC/FR: kiểm `git log --all` + origin/main trước (van-hanh.md).
- Commit jig-app bằng danh tính hphuong219 noreply, không dùng global (van-hanh.md).
- Lead commit, không push; Authority tự chạy shield check (quyet-dinh.md).
- Test lẻ/e2e chạy trên Mac; phiên LÀM chỉ test đơn vị cục bộ (quyet-dinh.md).
- Hai chủ chung tệp: xếp tuần tự hoặc `git add -p` (doi-hinh.md).
- Gỡ trang/tệp: rg tên bị gỡ trong units.toml, tests/ để đưa vào scope (doi-hinh.md).
- Gộp Plan: đối chiếu tên khoá với chủ phát, chủ hay đoán (doi-hinh.md).
- Yêu cầu «thêm hiệu ứng» có thể thành tính năng mới: hỏi gắn hay tách ở Q1 (doi-hinh.md).
- Yêu cầu nghe quen: xem tu-choi.md trước.
- Trước khi đẩy vào PR, kiểm PR còn mở (van-hanh.md).

## Chỉ mục
- quyet-dinh.md: câu Authority còn hiệu lực (PROD, phát hành, cách làm việc).
- doi-hinh.md: cặp màn đổi cùng, thói quen chủ, chia việc chung worktree.
- tu-choi.md: yêu cầu đã từ chối hoặc bỏ.
- van-hanh.md: cổng/test/shield, git/PR, Mac.
- nhat-ky.md: hàng chờ ghi thô; gộp khi quá 30 dòng.

## Đang dở
- 2026-12-15 [storm] AC-653..662 xong trên feat/frost-tuyet-set (a106232), chưa push; chưa kiểm WKWebView, xterm phiên thật, preview Setup trên Mac.
- 2026-12-15 [storm] Nợ nhỏ của setup: chú thích cũ setup.js:386 (detail «không liệt kê»).
- 2026-12-14 [ky-chung-chi] Chờ Authority: tạo chứng chỉ thật (CONTRIBUTING §5), ghim app/ky-chung-chi.sha1, kiểm tay FDA bằng GIU=1.
- 2026-12-15 [?] feat/bao-ban-moi-ssh-claude-nguy (AC-633..640) đã gộp vào release/2.3.0 và build jig-fork chưa.
- 2026-12-15 chu kiem trên main: mồ côi app/ky-chung-chi.sha1, mẫu rỗng nguon/api/**, LỆCH AGENT loi/vo/setup (cần chu.py sinh, hỏi Authority).
- 2026-12-02 Tệp mồ côi chờ Authority giao chủ (đề xuất loi): .sas-jig/shield/mac.py, bo_do.py, tests/do_may.py (vẫn mồ côi 15-12).
- 2026-12-02 [hieu-nang] Lỗ của cho, chưa mở AC: approve từ Waiting (man/cho/cau/mr.py:65) không gl.drop_pages() → ngăn kéo Git cũ tới 60 s.
- 2026-12-02 [argo-lo] Lỗ của vo, chưa mở AC: toast đã đóng còn trong DOM 220 ms, ppToast coi như còn hiện → lần từ chối kế không có toast.
- 2026-12-08 [AC-392] Nợ test Midnight: AC-197/200/202 env nhớ theo workspace, AC-207 khác Project, FR-107 Ask Claude DOM, FR-110 tab Files.
- 2026-12-02 [?] Route chết sau Midnight: /phien-prod/ve-thap (loi), /thay-doi + bí danh /cho-duyet,/duyet* (cho); /thay-doi còn trong man/cho/cau.
- 2026-12-03 [?] Test Rebuild UAT chờ duyệt (jenkins) để sau.

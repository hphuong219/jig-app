# Trí nhớ jig-svc-loi (Lõi cầu và app Mac)

## Phản xạ
- Phát hành theo CONTRIBUTING §5; tiêu đề PR release phải có `phát hành Jig X.Y.Z` (squash giữ mốc) → phat-hanh.md
- Xoá rồi đẩy lại tag ra Release nháp mới: sửa/publish theo id → phat-hanh.md
- Commit: nhiều `-m`, luôn có mã AC, kể cả commit trí nhớ; không heredoc chứa chữ "commit" → bay.md
- Sửa CapNhat trong main.swift: đọc tests/bat_bien.py trước, chú thích tránh chữ bị khoá → bay.md
- Thêm test hay biến module ở lõi: khai tests/LOI, TESTS, pham-vi.md cùng commit → bay.md
- Bản phát hành ký chứng chỉ tự ký, feed GitHub, kiểm nền theo mốc → quyet-dinh.md
- Không đọc/dump Keychain khi XÉT → quyet-dinh.md
- «Mất dữ liệu sau cài»: kiểm stat birth trước, cài dmg không xoá → bay.md
- e2e cập nhật không chạy song song, không chạy fork trong e2e → thu.md
- Sửa dở phải lên nhánh, worktree scratchpad bị dọn → bay.md
- Dựng lại fork: diff tìm đường cứng mới trước khi thay → fork.md

## Chỉ mục
- phat-hanh.md — quy trình, chữ mốc cổng, khoá ký, gói ra, bẫy tag/squash. Mở khi phát hành hay bump.
- bay.md — bẫy hook/cổng/bat_bien, Sparkle, codesign, «mất dữ liệu», git/zsh. Mở mọi phiên LÀM.
- hop-dong.md — route Swift gọi, khoá đệm chung, việc của chủ khác. Mở khi sửa route hay cau/runner.
- thu.md — máy Mac, log cầu, lệnh kiểm ký/typecheck, e2e cập nhật. Mở trước khi chạy test.
- quyet-dinh.md — quyết định Authority còn hiệu lực. Mở trước khi đề xuất AC.
- fork.md — jig-fork.app: dữ liệu tách, dựng lại. Mở khi đụng --fork.
- nhat-ky.md — hàng chờ ghi thô.

## Đang dở
- 2026-12-03 [D-GH-4] [?] 45 tên test `'FR-n (AC-n)'` + 16 chỗ không nhắc mã bị kiểm «nhắc mã» báo — chờ lead quyết; chưa rõ đã xử lý chưa.
- 2026-12-15 [AC-634] [?] bo_do TEP_DO (.sas-jig) không nhận `.swift` → P-FIT-J-DO đỏ cho AC-634; đã báo lead, chưa rõ đã sửa.
- 2026-12-22 [R-7] Chờ Authority chọn A (ghi SECURITY.md) / B (pyc ký trong bundle, M) / C cho .pyc ngoài bundle → docs/prds/tech-debt/xet/jig-svc-loi.md
- 2026-12-22 [AC-405] 2.4.6: VERSION + CHANGELOG sửa trên release/2.4.4, chưa commit; chờ lead commit, Authority chạy phat-hanh.sh, rồi tag v2.4.6 + upload + publish.

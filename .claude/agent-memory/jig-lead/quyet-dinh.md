# Quyết định của Authority còn hiệu lực
Chi tiết từng tính năng nằm trong `docs/prds/<prd>/prd.md` và `plan.md` (mục Q); ở đây chỉ giữ điều cắt ngang nhiều tính năng.

## PROD và quyền
- 2026-12-08 [bo-phien-prod] Trần 5 app/lô chỉ ở env PROD; PREPROD trên cụm PROD không trần, dù gõ «PROD» (Q-E; thay bản 02-12).
- 2026-12-08 [bo-phien-prod] Phiên PROD đã bỏ; Q-A..Q-G, Q2-1..Q2-5 chốt trong prd-jig-bo-phien-prod-2026-12-08 (prd.md, plan.md).
- 2026-12-08 [bo-phien-prod] Q2-4 b2: Secrets không chặn chép/gợi ý value PROD; chỉ che mặc định + Show (bỏ chốt D-79).
- 2026-12-08 [bo-phien-prod] Q-B: không spike trên PROD; Authority tự chạy thử ở TEST; Plan phải có mục «việc Authority cần thử thật».
- 2026-12-03 [jig-app] Form workspace: hàng PROD liệt kê mọi profile; Hold to reveal (AC-333) bỏ theo PR #7.
- 2026-12-03 [jig-app] /sm/so-env ghi một dòng Activity mỗi lần so.
- 2026-12-15 [ssh-claude-nguy] D-122: màn SSH không chặn PROD, không gõ env, không Ask Claude, không 1.22.

## Phát hành và cập nhật
- 2026-12-15 [bao-ban-moi] D-121 thay D-91: kiểm appcast theo mốc 08:00/12:00/17:30, hộp Sparkle chuẩn, không tự tải/cài.
- 2026-12-03 [2.1.0] Bản 2.0.2/2.0.3/2.1.0: Authority cho vượt cổng giao/ky (tự test), không PR, không gửi .jigupdate.
- 2026-12-14 [ky-chung-chi] Ký bằng chứng chỉ tự ký «Jig Release Signing» (không OU), keychain jig-ky; chi tiết prd-jig-ky-chung-chi-2026-12-14.
- 2026-12-15 Gộp vào release/2.3.0 rồi build jig-fork; báo jig-app-ad «sẵn sàng gộp» kèm commit cuối.

## Cách làm việc
- 2026-12-02 Test lẻ và e2e chạy trên Mac, không trên .203.
- 2026-12-08 [Q2-1] Phiên LÀM được chạy test đơn vị cục bộ (make check, node --test, Python giả); không chạy app/e2e/hệ thật.
- 2026-12-15 [storm] Authority tự chạy shield check; lead commit, không push; PR chỉ khi Authority bảo (thay bản 12-08).
- 2026-12-15 Duyệt LÀM phải hỏi bằng lời thường: hook guard_chu không tính câu trả lời qua AskUserQuestion.

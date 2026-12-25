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

## Cách Jig cư xử
- 2026-12-24 [D-132] Pipeline chưa qua mà GitLab cho merge: màn Git «vẫn cho merge nhưng ghi rõ tình trạng pipeline»; Waiting khoá.
- 2026-12-24 [D-76 T4] Setup gán vài env thì Secrets chỉ theo phần đó, không tự dò. [S-6] Log chạy thử Push giữ account và email.
- 2026-12-24 [Compare] Không làm phần đoán env theo tên. Dán key lạ thì hỏi, ô tick tắt sẵn, từng key.
- 2026-12-22 [AC-742, 2.4.5] Một job 403 mà token còn tốt thì không ngừng cả cụm Jenkins. 24/12: skill Jenkins tự tạo devops.env mẫu: để nguyên.

## Phát hành và cập nhật
- 2026-12-15 [bao-ban-moi] D-121 thay D-91: kiểm appcast theo mốc 08:00/12:00/17:30, hộp Sparkle chuẩn, không tự tải/cài.
- 2026-12-03 [2.1.0] Bản 2.0.2/2.0.3/2.1.0: Authority cho vượt cổng giao/ky (tự test), không PR, không gửi .jigupdate.
- 2026-12-14 [ky-chung-chi] Ký bằng chứng chỉ tự ký «Jig Release Signing» (không OU), keychain jig-ky; chi tiết prd-jig-ky-chung-chi-2026-12-14.
- 2026-12-24 Làn hot-fix duyệt như docs/retro/2026-12-23-…; việc gấp không bị chặn bởi CI hay check dài.
- 2026-12-24 Authority nói «hot-fix» thì hook commit cho qua và ghi nợ; điều vẫn phải chặn: mục H của tờ 25 điều.
- 2026-12-24 [25 điều] Trực phát hành: jig-svc-loi, từ 2.4.8. Sẽ có một người ký dự phòng, chưa có tên.
- 2026-12-21 sm_sso_mot_lan_that.py (botocore thật) nằm trong test phát hành.

## Cách làm việc
- 2026-12-24 [retro 2.4.8] Authority «ok» cả sáu điều: Thư của bạn, bảng cảnh khi AC bị trả về, câu hỏi bản vá, BA soạn câu hỏi, `nao.py` thôi bắt buộc, phiếu ĐẠT gửi mọi vai → CLAUDE.md mục 6.
- 2026-12-24 Authority: không lưu gì của Jig ngoài thư mục chung của dự án; nháp ở `../../jig-nhap/<vai>/`.
- 2026-12-24 AC-482 (màn API): bỏ hẳn, không chờ câu trả lời nào. Ai nói còn dùng thì mở lại.
- 2026-12-24 [2.4.8] «bạn cứ làm thôi không cần commit», «xong hết thì tổng kết cho tôi»: làm tới, không hỏi từng bước, không commit. Đẩy và phát hành vẫn phải hỏi.
- 2026-12-24 Authority «theo đề nghị hết» cho 25 điều lead đưa. Các dòng ghi [25 điều] dưới đây là phần cắt ngang; còn lại xem Đang dở.
- 2026-12-24 [25 điều] Viết mã, phép tĩnh, test đơn vị ở máy Linux; ký, WebKit, e2e ở Mac.
- 2026-12-24 [25 điều] Chưa gộp vai; xem lại sau ba bản kể từ 2.4.8.
- 2026-12-24 [retro] Authority «duyệt, cho cả 13 agent ghi vào trí nhớ đi»: 8 điều đội chốt và «Đang dở» giữ cả điều chờ trả lời → CLAUDE.md mục 3, mục 6.
- 2026-12-21 Không còn máy .203 cũ (chỗ chạy test: xem dòng 24-12).
- 2026-12-23 [retro] Chủ màn chạy phép tĩnh và test gắn tệp vừa sửa, không viết hay sửa test, không e2e → CLAUDE.md «Cách làm từ bản sau 2.4.7» (thay bản 08-12, 15-12).
- 2026-12-23 [retro] Đội có thêm senior BA (jig-svc-ba) → CLAUDE.md phần 0. Authority chốt chưa cần PO.
- 2026-12-23 [retro] Sau mỗi retro, từng agent dựng lại thư viện trí nhớ → CLAUDE.md phần 4.
- 2026-12-22 QC làm chủ công cụ cổng mồ côi (mac.py, sj_dau.py, bo_do.py); nợ gom ở docs/prds/tech-debt.md.
- 2026-12-23 [AC-770] Không dùng .env.example của ClassForMe làm nguồn env (repo đó không được commit tệp này).
- 2026-12-15 Duyệt LÀM phải hỏi bằng lời thường: hook guard_chu không tính câu trả lời qua AskUserQuestion.

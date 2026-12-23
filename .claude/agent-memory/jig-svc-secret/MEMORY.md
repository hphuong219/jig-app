# Bộ não jig-svc-secret

## Phản xạ
- Shield check chạy trên .203; test lẻ và e2e chạy trên Mac qua mac-check.sh → thu.md
- Không `git commit` tạm trong lệnh ssh sang Mac (guard_commit chặn) → bay.md
- Phiên LÀM chỉ dùng aws/boto3 giả, không gọi AWS thật → quyet-dinh.md, thu.md
- Trong body JIG.modal dùng data-r, không bao giờ data-i → bay.md
- dom_gia: click không nổi bọt, setTimeout cần await cho(30), disabled null → bay.md
- Test có đồng hồ: dừng vòng dò trong t.after → bay.md
- Thêm subprocess/Thread/dict module ở nguon/aws: báo trước ở PLAN (pham_vi.py) → bay.md
- Gỡ hằng hay tệp trang: rg tests/ toàn repo, chạy từng lệnh target check → bay.md
- Nguồn gán env→profile là env_profile theo workspace, không phải Project → hop-dong.md
- Đổi sso.session_ok/sts/forget là phá hợp đồng với vo → hop-dong.md
- Activity view chỉ hiện kiểu trong STATUS_KIND của vo → hop-dong.md
- PROD: không còn phiên; value che, chép tệp sang tệp → prod.md
- Hold to reveal đã bỏ (D-GH-4); đừng dựng lại → quyet-dinh.md
- Song song boto theo profile cùng sso-session: làm mới token một lần trước pool → bay.md
- Đổi kiem_env: đo trước/sau trên 12 repo đã kéo, key cũ không được đổi → bay.md

## Chỉ mục
- `quyet-dinh.md` — quyết định Authority/lead còn hiệu lực; mở trước khi đề xuất AC.
- `bay.md` — bẫy dom_gia, trang, test toàn repo, môi trường; mở mọi phiên LÀM.
- `hop-dong.md` — hợp đồng với Setup, vo, loi (env_profile, sso, STATUS_KIND, CHUA_GOI); mở khi sửa chỗ chủ khác dựa vào.
- `thu.md` — chạy test ở đâu, lệnh e2e/đo 1:1, aws giả, dữ liệu thật; mở trước khi chạy test.
- `prod.md` — PROD hiện ở Secrets khi nào, che value, chép, quyền; mở khi việc chạm PROD.
- `nhat-ky.md` — hàng chờ ghi thô; gộp khi quá 30 dòng.

## Đang dở
- [?] 2026-12-21 [S-1] Chờ Authority đo AWS có xoay vòng refresh token SSO không (bước trong /tmp/jig-svc-secret-xet.md); quyết AC-S1.
- [?] 2026-12-01 [D-76 T4] Setup gán một phần env thì chỉ theo Setup (AC-293) — Authority chưa quyết; có thể còn áp vào Midnight.
- [?] 2026-12-01 [D-76 PROD] locate PROD chạy nền khi Project khai PROD mà Setup chưa gán — chưa quyết; có thể còn áp vào Midnight.
- [?] 2026-12-08 Q-S1..Q-S4 chờ Authority; mã 15-12 cho thấy đã chốt (null khi iam từ chối, AC-385, AC-394, AC-392) → hỏi lead rồi xoá.
- [?] 2026-12-03 [D-GH-4 A4] gate PROD cho chép field thường và /sm/truong ĐỂ SAU; AC-385/AC-394 có vẻ đã thay → hỏi lead rồi xoá.
- [?] 2026-12-23 [AC-771] marketplace-web còn sót MKT_TEMP_STORE_ROUTE, MARKETPLACE_S9_GALLERY_MAX_* (tham số `env = process.env`, hàm bọc web); đã báo lead, chờ quyết.

---
title: "Jig: không báo hết phiên AWS SSO khi phiên còn làm mới được"
status: Authority duyệt 2026-12-08 («các việc đề xuất đều oke»)
created: 2026-12-08
---
# PRD: không báo hết phiên AWS SSO khi phiên còn làm mới được

**Cho ai:** Persona 1, 2. **Mã:** FR-228, AC-355 (jig-svc-secret), AC-356 (jig-svc-vo). Cỡ M. Chạm hai chủ, không chạm lõi, không đổi stack (vẫn AWS CLI). **Làm trước** FR-229 và FR-230 vì hai FR đó dùng lại phép kiểm `sts`.

## Hiện trạng
- Cache SSO: access token sống **1 giờ** (expiresAt, AWS cố định), có refreshToken; phiên SSO làm mới được thường 8 giờ (IAM Identity Center chỉnh được từ 15 phút đến 90 ngày).
- Jig chỉ nhìn expiresAt để coi là còn đăng nhập: `nguon/aws/sso.py:32-55`, `cau/connections.py:39-47`. Sau 1 giờ Secrets báo «Session expired» và chặn danh sách/Fetch (`man/secret/cau/midnight.py:212`, `:326`), dù AWS CLI vẫn tự làm mới được.
- Hệ quả: tổ chức có kéo dài phiên SSO thì Jig vẫn bắt đăng nhập lại mỗi giờ. FR này là điều kiện để việc kéo dài phiên có tác dụng.

## FR-228
Access token SSO đã hết hạn nhưng phiên SSO còn làm mới được thì Jig coi là còn đăng nhập. Jig kiểm bằng `aws sts get-caller-identity --profile <p>` chạy một lần, có memo ngắn: botocore tự làm mới và ghi lại cache, rc=0 thì đọc lại expiresAt. Chỉ khi rc≠0 mới báo hết phiên. Jig không đọc giá trị token.

| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-355 | jig-svc-secret | Status expired thì chạy `sts` một lần (memo); rc=0 thì Secrets không hiện «Session expired», danh sách và Fetch chạy được, không mở trình duyệt. Nút Sign in thử `sts` trước, rc=0 thì không chạy `aws sso login`. Thời gian «còn đăng nhập» hiện cho người dùng (nếu có) không lấy mốc 1 giờ của access token; không biết hạn phiên SSO thì không hiện số. Không giá trị accessToken/refreshToken nào lọt ra log, nhật ký thao tác hay phản hồi của cầu | aws giả: cache đã quá hạn, `sts` rc=0 và ghi lại cache expiresAt +60 phút. Nếu /sm/ds không trả danh sách, hoặc aws.log có «sso login» thì sai. Ca ngược: `sts` rc≠0 mà không hiện «Session expired», hoặc Sign in không chạy `sso login` thì sai. Grep log/phản hồi thấy chuỗi token thì sai |
| AC-356 | jig-svc-vo | Chỉ báo Connections (`cau/connections.py:39`) dùng cùng phép kiểm với AC-355 (gọi chung hàm, không chép lại) | Cùng cache quá hạn, `sts` rc=0 mà chỉ báo AWS đỏ hoặc expired thì sai |

## Plan
AC-355 rồi AC-356 (AC-356 gọi hàm kiểm do AC-355 đặt ở `nguon/aws/sso.py`). Hai phiên LÀM riêng, mỗi chủ một phiên.

## Ngoài phạm vi
- Kéo dài phiên SSO hay phiên permission set ở IAM Identity Center là việc của quản trị AWS, không phải mã Jig. Account PROD nên giữ phiên ngắn.
- Bỏ device code (FR-229) và Sign in to PROD (FR-230) có PRD riêng.
- Gõ tên env ở PREPROD/PROD và phiên PROD (FR-171, FR-173) giữ nguyên.

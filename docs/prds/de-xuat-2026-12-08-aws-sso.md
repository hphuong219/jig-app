# Đề xuất 2026-12-08: bớt đăng nhập lại AWS SSO trong Jig (đầu vào cho jig-lead)

Trạng thái: **chưa duyệt**. Ghi lại để `claude --agent jig-lead` đi đường PRD → Plan → Stack. Không phải PRD.

## Lời người dùng
- «Tại sao khi tôi login aws bằng command thì không cần bật lên website. bỏ confirm code của aws được không. mất nhiều thao tác quá»
- «hiện tại token này có tăng thời gian lên được không»
- «thêm vào AC-A để chuẩn bị làm»

## Nguồn
XÉT của jig-svc-setup ngày 2026-12-08 (bản gốc ở /tmp/jig-svc-setup-xet.md, chép tóm tắt dưới đây vì /tmp không bền).

## Hiện trạng (đo trên Mac của người dùng, chỉ tên tệp và hạn, không đọc token)
- aws-cli 2.43.3. `~/.aws/config` có `[sso-session aeh]` và các profile aeh-nonprod, aeh-preprod, aeh-prod-saas.
- Cache SSO: access token sống **1 giờ** (expiresAt), có **refreshToken**. Client đã đăng ký PKCE (authorization_code, refresh_token).
- Jig coi «còn đăng nhập» chỉ theo expiresAt của access token: `nguon/aws/sso.py:32-55`, `cau/connections.py:39-47`.
  Sau 1 giờ, Secrets báo «Session expired» và chặn danh sách/Fetch (`man/secret/cau/midnight.py:212`, `:326`), dù AWS CLI vẫn tự làm mới được.
- Ba đường đăng nhập:
  1. Secrets › Sign in: `nguon/aws/sso.py:80-131`, `--use-device-code` (mã XXXX-XXXX hiện ở `man/secret/trang/sm.js:203-240`). Chốt ở FR-201 / AC-294.
  2. Setup › AWS: `cai_dat.py:325-341`, PKCE (không có mã).
  3. Sign in to PROD: `cau/prod_session.py:209`, luôn chạy `aws sso login --profile`, kể cả khi phiên còn làm mới được.

## Thời hạn token AWS (bối cảnh cho AC-A)
| Thời hạn | Mặc định | Chỉnh được | Ở đâu |
|---|---|---|---|
| Access token SSO (cache) | 1 giờ | Không | AWS cố định |
| Phiên đăng nhập SSO (refresh token làm mới được) | thường 8 giờ | 15 phút – 90 ngày | IAM Identity Center › Settings › Authentication › Session duration (quản trị AWS của tổ chức) |
| Phiên role của permission set (khoá tạm) | thường 1 giờ | 1 – 12 giờ | IAM Identity Center › Permission sets › Session duration |

Hệ quả: kéo dài phiên SSO ở phía AWS **không** giúp gì cho Jig chừng nào Jig còn chỉ nhìn expiresAt 1 giờ. AC-A là điều kiện để
việc kéo dài phiên (nếu tổ chức đồng ý) có tác dụng. Với account PROD nên giữ phiên ngắn.

## AC-A (chủ: jig-svc-secret; cỡ M) — ưu tiên làm trước
Cho access token SSO đã hết hạn nhưng phiên SSO còn làm mới được, thì:
1. Secrets không hiện «Session expired»; danh sách và Fetch chạy được; không mở trình duyệt.
2. Cách làm (không đọc token): khi status=expired, chạy `aws sts get-caller-identity --profile <p>` một lần (memo ngắn); botocore tự làm mới
   và ghi lại cache; rc=0 thì đọc lại expiresAt và coi là còn đăng nhập. Chỉ khi rc≠0 mới báo hết phiên.
3. Nút Sign in của Secrets cũng thử bước sts này trước khi chạy `aws sso login`.
4. Chỉ báo Connections (`cau/connections.py:39`) dùng cùng phép kiểm, không báo expired sai — tệp này của jig-svc-vo, cần hỏi chủ.
5. Thời gian «còn đăng nhập» Jig hiện cho người dùng (nếu có) phản ánh phiên SSO làm mới được, không phải 1 giờ của access token;
   không đoán: nếu không biết hạn phiên SSO thì không hiện con số.

Falsifier:
- aws giả: cache ban đầu đã quá hạn; `sts` rc=0 và ghi lại cache expiresAt +60 phút. Phải thấy /sm/ds trả danh sách và aws.log **không** có «sso login».
- Ca ngược: `sts` rc≠0 thì vẫn «Session expired», Sign in vẫn chạy `sso login`.
- Connections: cùng cache quá hạn + sts rc=0 mà chỉ báo AWS đỏ/expired thì sai.
- Không có giá trị accessToken/refreshToken nào trong log, nhật ký thao tác hay phản hồi của cầu.

Chạm chủ khác: jig-svc-vo (`cau/connections.py`). Không đổi stack (vẫn AWS CLI).

## AC-B (jig-svc-secret; mã cỡ S, phải sửa FR-201/AC-294, cần Authority)
Secrets › Sign in chạy `aws sso login --sso-session <s>` không có `--use-device-code` (PKCE); trang bỏ thẻ mã, chỉ còn «Finish sign-in in your browser».
AWS CLI < 2.22 (chưa có PKCE) thì giữ device code (đo bằng `aws --version`). PKCE an toàn hơn device code (device code là đường phishing đã biết).
Falsifier: aws giả ghi argv; argv có `--use-device-code` với CLI ≥ 2.22 thì đỏ.

## AC-C (jig-svc-setup; cỡ S, cần Authority gật)
Sign in to PROD chạy `sts --profile` trước; rc=0 thì bỏ `aws sso login` và đi tiếp export-credentials/Jenkins/Argo; rc≠0 mới chạy `sso login`.
Phiên PROD vẫn chỉ mở khi người dùng bấm, vẫn chỉ nằm trong bộ nhớ, vẫn có hạn theo export-credentials.
Falsifier: tests/prod_session.py với aws giả sts rc=0 thì aws.log không có «sso login»; sts rc=1 thì có.
Cần Authority: PROD không còn mở trình duyệt mỗi lần (trước đây coi đó là thêm một lớp an toàn).

## Không bỏ
Gõ tên env ở PREPROD/PROD và phiên PROD (FR-171, FR-173) là cổng an toàn đã chốt.

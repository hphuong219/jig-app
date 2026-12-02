# Cấu hình AWS SSO cho aws-sm

User phải **tự chạy** các lệnh dưới đây trong terminal của mình, vì lệnh sẽ mở trình duyệt để đăng nhập.
Agent chỉ hướng dẫn, sau đó chạy `check-auth` để kiểm tra.

## 1. Cài AWS CLI v2

```bash
aws --version          # cần aws-cli/2.x
# macOS: brew install awscli   | Linux: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html
```

## 2. Tạo profile SSO (chỉ làm một lần)

```bash
aws configure sso
```

CLI sẽ hỏi lần lượt các thông tin sau:

| Câu hỏi | Nhập gì |
|---|---|
| `SSO session name` | Tên tuỳ ý, vd `aeh` |
| `SSO start URL` | URL IAM Identity Center của tổ chức. AEH dùng `https://identitycenter.amazonaws.com/ssoins-722335c2fecafee3`. Nếu không chắc, hỏi DevOps. |
| `SSO region` | `us-east-1` (region của Identity Center, khác với region chứa secret) |
| `SSO registration scopes` | Enter để giữ mặc định `sso:account:access` |
| (trình duyệt mở) | Đăng nhập, rồi bấm **Allow** |
| Chọn account | Account chứa secret của môi trường cần thao tác (dev/sit/uat thường nằm chung account **nonprod**, prod tách riêng). Không chắc thì hỏi lead/DevOps. |
| Chọn role | Role có quyền Secrets Manager, vd `Developer` |
| `Default client Region` | `ap-southeast-1` (region chứa secret) |
| `Default output format` | `json` |
| `Profile name` | Tên dễ nhớ, vd `aeh-nonprod`. Đây là giá trị truyền vào `--profile`. |

Nếu làm việc với nhiều account (nonprod, prod, ...), chạy `aws configure sso` thêm một lần cho mỗi account. Có thể dùng
lại cùng một SSO session.

## 3. Login (mỗi khi token hết hạn, thường sau 8–12 giờ)

Chạy trong Terminal trên chính máy của bạn:

```bash
aws sso login --profile <profile-name>
```

Trình duyệt sẽ mở ra. Đăng nhập rồi bấm **Allow**, thấy "Request approved" là xong.

Đang SSH vào máy, hoặc máy không có trình duyệt:

```bash
aws sso login --profile <profile-name> --use-device-code
```

CLI in ra một URL và một mã. Mở URL trên trình duyệt của bất kỳ máy nào, nhập mã, rồi bấm **Allow**.

Login xong thì báo lại để agent kiểm tra và làm tiếp.

## 4. Kiểm tra

```bash
python3 <skill>/scripts/aws_sm.py check-auth --profile <profile-name>
# STATUS=OK profile=... account=...
```

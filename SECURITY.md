# Bảo mật

## Báo lỗ hổng

Không mở issue công khai. Báo riêng qua **[GitHub Security Advisories](https://github.com/hphuong219/jig-app/security/advisories/new)**.

Nên có: phiên bản Jig, màn, cách tái hiện, ảnh hưởng (lộ secret, chạy lệnh, vượt mã xác nhận…). Không gửi token hay secret thật.

Người giữ repo phản hồi trong 3 ngày làm việc, sửa trên branch riêng và phát hành bản vá trước khi công bố chi tiết.

## Phạm vi

- Cầu HTTP ở `127.0.0.1:8301`: kiểm Origin, Content-Type, cookie phiên, WebSocket `/ssh/pty`.
- Lưu và hiển thị secret, token, mã xác nhận, Touch ID, Keychain.
- Cập nhật (Sparkle): Check for Updates… qua GitHub Releases (appcast và zip ký EdDSA/ed25519) và tệp `.jigupdate`. Jig tự hỏi appcast lúc 08:00, 12:00, 17:30 (giờ máy) và khi người dùng bấm; có bản mới thì chỉ báo, không tự tải hay cài.
- Lệnh chạy trên Host qua SSH và tmux.

## Phiên bản được hỗ trợ

Chỉ bản phát hành mới nhất nhận bản vá bảo mật.

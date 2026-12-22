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

## Rủi ro đã biết và chấp nhận

### Cache `.pyc` ngoài bundle không được ký (AC-501, FR-270; chốt AC-746, 2026-12-22)

- **Nằm đâu:** cầu chạy với `PYTHONPYCACHEPREFIX=~/Library/Caches/<tên app>/pyc/<số bản>` (`app/main.swift`, hàm `thuMucPyc`), để khởi động nhanh. Mã byte nằm ngoài `Jig.app`, không dưới chữ ký `codesign`.
- **Ai ghi được:** mọi tiến trình chạy cùng user macOS. Tiến trình đó cài được `.pyc` mang mã khác, và mã ấy chạy trong cầu, nơi giữ token.
- **Vì sao `checked-hash` không chặn:** Python chỉ so `.pyc` với hash (hay mtime và cỡ) của nguồn, không kiểm chữ ký. Kẻ ghi được cache tạo `.pyc` mang đúng hash nguồn nhưng chứa mã khác.
- **Mức:** thấp. Kẻ có quyền cùng user vốn đã sửa được `~/.zshrc`, LaunchAgents và cả `python3` Homebrew mà app chạy. Mô hình đe doạ của Jig coi tiến trình cùng user là tin cậy.
- **Phương án đã cân, chưa làm:**
  - B: `compileall --invalidation-mode unchecked-hash` vào bundle trước `codesign`, và chỉ dùng cache ngoài khi bản Python lệch. Chưa làm vì cỡ M, chỉ có tác dụng khi máy dùng cùng bản Python với máy dựng, bundle to thêm, và đổi `build-app.sh`, `app/main.swift`.
  - C: quay về `PYTHONDONTWRITEBYTECODE=1`. Chưa làm vì đảo AC-501 và mất tăng tốc khởi động.
- **Khi nào xét lại:** nếu Authority coi tiến trình cùng user là mối đe doạ không chấp nhận được thì làm B. Chi tiết: `docs/prds/tech-debt/xet/jig-svc-loi.md`, mục R-7.

## Phiên bản được hỗ trợ

Chỉ bản phát hành mới nhất nhận bản vá bảo mật.

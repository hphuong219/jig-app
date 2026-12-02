# Changelog

Mọi thay đổi người dùng thấy được ghi ở đây. Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), phiên bản theo [SemVer](https://semver.org/lang/vi/).

Từ 2.0.1 trở về trước, chi tiết nằm trong lịch sử commit (mã AC/FR) và `docs/retro/`.

## [Unreleased]

### Thêm
- Quy trình GitHub: mẫu issue và PR, CI chạy `make check`, workflow tạo bản nháp Release khi đẩy tag, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`.
- Một workspace là một project: form có link project (Find, Rescan), môi trường có PROD, profile AWS theo env. Tab Workspaces chỉ còn danh sách; quét lại mã và xoá project ở All projects › Edit.
- Find hiện tiến độ thật (số repo, số job theo từng env) và Cancel dừng hết tiến trình con.
- `build-app.sh --fork`: dựng jig-fork.app để nghiệm thu song song, dữ liệu và mục Keychain riêng.

### Đổi
- Secrets: value hiện thẳng ở Keys, Fill secrets, Paste JSON, Set value và Compare envs, không còn Hold to reveal hay Show. PROD vẫn cần Sign in to PROD.
- Secrets: danh sách chỉ ghi tên repo, nút copy chép đường dẫn đầy đủ. Thanh env chỉ có env mà AWS profile đang chọn có secret, chọn sẵn env đầu.
- Compare envs › Add missing fields: hộp rộng, thấy đủ key và value. Value đích điền sẵn, tên env nguồn đổi sang env đích, kể cả field bí mật.
- Find dò job theo quy ước đường trước, đọc cả Jenkins PROD, chạy song song với Code check; bỏ bước Argo vì tab Argo tự đọc.
- Code check chạy nền: chỉ đợi GitLab và Jenkins là lưu được workspace. Quét hỏng hay chưa xong thì Compare with code tự quét lại rồi so.
- Trigger UAT, PREPROD, PROD không còn tự approve: leader có tài khoản Jenkins duyệt. PT, QA, STAGING giữ như cũ.
- Setup › Connections: gõ token thẳng vào ô trên thẻ rồi bấm **Test and save**. Thử được mới lưu, hỏng thì giữ token cũ.

### Sửa
- Sign in to Argo: macOS chặn Jig đọc dữ liệu của Chrome thì Jig báo ngay và mở System Settings để cấp quyền, thay vì chờ 5 phút rồi báo chưa thấy đăng nhập.

## [2.0.1] - 2026-12-01

### Sửa
- Bản vá cho 2.0.0, đồng bộ từ `factory-agent` v2 (`f36aa80`).

## [2.0.0] - 2026-12-01

### Thêm
- Giao diện Midnight. Phát hành cùng commit với 2.0.1, không có tag riêng.

[Unreleased]: https://github.com/hphuong219/jig-app/compare/v2.0.1...HEAD
[2.0.1]: https://github.com/hphuong219/jig-app/releases/tag/v2.0.1

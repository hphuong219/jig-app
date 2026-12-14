# Changelog

Mọi thay đổi người dùng thấy được ghi ở đây. Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), phiên bản theo [SemVer](https://semver.org/lang/vi/).

Từ 2.0.1 trở về trước, chi tiết nằm trong lịch sử commit (mã AC/FR) và `docs/retro/`.

## [Unreleased]

### Thêm
- Jig > Check for Updates…: hỏi GitHub Releases (appcast và zip ký EdDSA) và cài bản mới, giữ dữ liệu. Chỉ hỏi mạng khi bấm; `.jigupdate` vẫn cài được.
- Chuyển tiếp: máy chạy 2.1.1 trở về trước cài `Jig-2.1.2.dmg` một lần, máy 2.1.2 cài một lần (`.jigupdate` hay DMG) bản đầu tiên có nút; từ đó trở đi bấm Check for Updates….

### Đổi
- `build-app.sh --fork`: jig-fork.app đổi bundle id và dịch vụ Keychain từ `vn.classforme.jig.fork` sang `vn.jig.fork`. Token KHÔNG chuyển: người dùng bản fork dán lại token trong Setup của jig-fork (mục Keychain cũ vẫn nằm lại, xoá tay nếu muốn). Cỡ chữ, giao diện, khung cửa sổ, dữ liệu trang (WebKit) của fork về mặc định; macOS hỏi lại quyền Thông báo, Downloads một lần. Dữ liệu ở `~/.config/jig-fork` giữ nguyên. Bản Jig thường giữ `vn.classforme.jig`, không đổi gì.

## [2.1.2] - 2026-12-07

### Đổi
- Khoá ký cập nhật (Sparkle) đã đổi. Máy đang chạy Jig 2.1.1 trở về trước KHÔNG cài được `Jig-2.1.2.jigupdate` (Sparkle từ chối chữ ký): cài `Jig-2.1.2.dmg` bằng tay một lần. Từ 2.1.3, `.jigupdate` cài lại bình thường theo khoá mới.

### Sửa
- Jenkins: tab Status chỉ đọc env đang xem. Jenkins PROD từ chối token (ngoài đợt golive) thì chỉ tab PROD báo lỗi, SIT, PT, UAT, PREPROD vẫn hiện bảng.
- Jenkins, Waiting on me: Jenkins từ chối token (401, 403) thì Jig tạm ngừng hỏi cụm đó 15 phút, giữ nguyên câu lỗi; Refresh kiểm tra lại ngay. Approve, Reject, Trigger không bị chặn.
- Jenkins › Trigger builds: tag chọn sẵn là tag đang chạy trên env nguồn của gate (PT lấy của SIT, PREPROD lấy của UAT, PROD lấy của PREPROD), không còn lúc lấy tag GitLab mới nhất hay sha của SIT, PT. Ghi chú «on …» chỉ nêu env nguồn đó.
- Jenkins › Retrigger Helm: chạy lại bằng Restart from Stage «Helm Deploy» như nút của Jenkins (cùng tham số, cùng script của build gốc), không còn Replay với script tắt các stage trước nên Helm hay hỏng lại.
- Jenkins › Trigger PROD: gate đọc build PREPROD ở Jenkins mà PREPROD dùng (Setup › PREPROD uses), không đọc nhầm ở Jenkins PROD (404); tìm đúng job ở thư mục PROD của Jenkins PROD.
- Sign in to PROD: dùng profile AWS PROD gán cho workspace đang dùng; phiên mở ngay khi AWS và Jenkins PROD xong, Argo PROD đăng nhập tiếp ở nền (trước đây phải chờ tới 5 phút).
- Argo: đọc đủ app (Argo CD 3.4 lọc `fields` làm mất tag, health, revision); tag lấy từ image `repo:tag@sha256:…` là tag, không phải digest.
- Jenkins › Trigger PROD: gate nhận build UNSTABLE trên PREPROD như các env khác (trước đây PROD chỉ nhận SUCCESS).
- Secrets (Project thêm ở Setup): chỉ secret của repo trong Project, không còn secret khác có tag ProvisionedBy của Project (grounding, model-gateway…) ở Keys, Fetch, Compare envs. ClassForMe như cũ.
- Secrets › Compare envs: Add missing fields thêm được vào secret đang rỗng ở env đích; popup không còn đè các hàng lên nhau khi danh sách dài.
- Secrets › Files on Mac: nút Show in Finder ở mỗi tệp.

### Thêm
- Setup › Workspaces › Edit: «Repos in use», bỏ tick repo thì Secrets không đọc repo đó (repo vẫn thuộc Project; Jenkins, Argo, Git như cũ).

## [2.1.1] - 2026-12-03

### Sửa
- SSH: Move to New Window (menu chuột phải tab, ⌘⇧N, Bảng lệnh) mở lại được tab trong cửa sổ riêng; tab đã tách ẩn ở cửa sổ chính tới khi đóng cửa sổ phụ. Ngoài app thì mục mờ kèm lý do.
- SSH: Rename terminal hiện tên trên tab; nhấp đúp tab để đổi tên.
- Test lô Argo không còn chập chờn trên máy chậm (đếm toast mới theo phần tử).

## [2.1.0] - 2026-12-03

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

## [2.0.3] - 2026-12-02

### Đổi
- Git mở nhanh hơn: vẽ danh sách Open trước, dùng bản đệm cũ rồi làm mới nền, gộp các lượt đọc trùng, chi tiết MR có đệm, Merged/Closed đọc qua GraphQL.
- Jenkins Rebuild giữ parameter của build gốc và cho sửa ngay trong hộp.
- Secrets: hộp Add missing fields hiện thẳng giá trị nguồn để sửa tay.

### Sửa
- Secrets: bấm hàng đầu tiên của hộp Add missing fields không ăn.

## [2.0.2] - 2026-12-02

### Thêm
- Argo chọn nhiều app và chạy theo lô (Sync, Restart pods, Reload secrets); Hard refresh từng app.
- Secrets lọc theo một env, áp cho Secrets, Matrix và Files.
- SSH Ports đủ thông tin; số cổng chuyển tiếp hiện trên tab.

### Đổi
- Jenkins ô tag lấy tag GitLab mới nhất, có mục gõ tay ref khác.
- Setup › Workspaces luôn có hàng PROD ở AWS environment per env.
- Hold to reveal luôn có phản hồi khi đọc secret lỗi.

### Sửa
- Terminal SSH đúng cỡ ngay khi mở.

## [2.0.1] - 2026-12-01

### Sửa
- Bản vá cho 2.0.0, đồng bộ từ `factory-agent` v2 (`f36aa80`).

## [2.0.0] - 2026-12-01

### Thêm
- Giao diện Midnight. Phát hành cùng commit với 2.0.1, không có tag riêng.

[Unreleased]: https://github.com/hphuong219/jig-app/compare/v2.1.1...HEAD
[2.1.1]: https://github.com/hphuong219/jig-app/compare/v2.1.0...v2.1.1
[2.1.0]: https://github.com/hphuong219/jig-app/compare/v2.0.3...v2.1.0
[2.0.3]: https://github.com/hphuong219/jig-app/compare/v2.0.1...v2.0.3
[2.0.2]: https://github.com/hphuong219/jig-app/compare/v2.0.1...v2.0.2
[2.0.1]: https://github.com/hphuong219/jig-app/releases/tag/v2.0.1

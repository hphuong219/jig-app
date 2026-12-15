---
name: quyet-dinh
description: Quyết định Authority về lõi và app Mac còn hiệu lực
metadata:
  type: project
---
- 2026-12-07 [AC-37] Đổi khoá ký Sparkle ở 2.1.2; 2.1.1 không nhận .jigupdate 2.1.2, phải cài dmg.
- 2026-12-14 [AC-626] Bản phát hành ký chứng chỉ tự ký (JIG_KY hoặc ~/.config/jig/ky-ten), không bao giờ ad-hoc; không notarize (thay bản 08-12: «chưa duyệt»).
- 2026-12-14 [FR-108] Feed cập nhật = GitHub Releases (SUFeedURL trong Info.plist từ 2.2.0) (thay bản 08-12: «chưa duyệt»; bản 02-12: gửi tay .jigupdate).
- 2026-12-15 [D-121,FR-299] Kiểm nền Sparkle theo mốc 8:00/12:00/17:30, hộp chuẩn, không đụng shell (thay bản 15-12: D-91 không báo).
- 2026-12-15 [AC-636] Fork không kiểm nền (không SUFeedURL).
- 2026-12-02 [AC-349] memo cu_toi_da chỉ bật ở nguon/gitlab mr_page (300 s); khoá "mr" của Waiting KHÔNG bật; mở rộng màn khác cần Authority.
- 2026-12-08 Lead cấm đọc/dump Keychain (kể cả ACL, Chrome Safe Storage) khi XÉT — bị gắn cờ. Chỉ đọc mã và metadata tệp.

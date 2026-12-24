---
name: quyet-dinh
description: Quyết định Authority về lõi và app Mac còn hiệu lực
metadata:
  type: project
---
- 2026-12-14 [AC-626] Bản phát hành ký chứng chỉ tự ký (JIG_KY hoặc ~/.config/jig/ky-ten), không bao giờ ad-hoc; không notarize (thay bản 08-12: «chưa duyệt»). ⟨đọc build-app.sh⟩
- 2026-12-14 [FR-108] Feed cập nhật = GitHub Releases (SUFeedURL trong Info.plist từ 2.2.0) (thay bản 08-12: «chưa duyệt»; bản 02-12: gửi tay .jigupdate). ⟨đọc build-app.sh⟩
- 2026-12-15 [D-121,FR-299] Kiểm nền Sparkle theo mốc 8:00/12:00/17:30, hộp chuẩn, không đụng shell (thay bản 15-12: D-91 không báo).
- 2026-12-15 [AC-636] Fork không kiểm nền (không SUFeedURL). ⟨đọc build-app.sh⟩
- 2026-12-02 [AC-349] memo cu_toi_da chỉ bật ở MR của Git (300 s) và danh sách secret (600 s, AC-451); khoá "mr" KHÔNG bật; mở rộng cần Authority (thay bản cũ). ⟨đọc client.py, midnight.py⟩
- 2026-12-22 [AC-746] .pyc ngoài bundle: chấp nhận rủi ro, ghi ở SECURITY.md; phương án ký trong bundle chưa làm. ⟨đọc SECURITY.md⟩
- 2026-12-23 Authority bác «chặn ký khi check chưa xanh» với việc gấp. Làn hot-fix: người dùng duyệt 24-12, làm ở AC-783, áp sau 2.4.8. ⟨đọc docs/retro/2026-12-23⟩
- 2026-12-23 Chủ màn chạy test có sẵn trước bàn giao, không viết hay sửa test (CLAUDE.md §2, thay luật «không chạy test»).
- 2026-12-24 Trực phát hành từ 2.4.8 là tôi; QC giữ quyền ĐẠT, lead điều phối (lead chuyển lời Authority).
- 2026-12-08 Lead cấm đọc/dump Keychain (kể cả ACL, Chrome Safe Storage) khi XÉT — bị gắn cờ. Chỉ đọc mã và metadata tệp.

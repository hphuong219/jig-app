---
name: phat-hanh
description: Quy trình phát hành, chữ mốc cổng, khoá ký, gói ra, bẫy tag/squash
metadata:
  type: project
---
## Quy trình
- 2026-12-07 Theo CONTRIBUTING.md §5: PR chore/release-X.Y.Z (VERSION + CHANGELOG), merge, tag vX.Y.Z, phat-hanh.sh, gh release upload (thay bản 01-12).
- 2026-12-14 [AC-405] Tiêu đề PR release PHẢI có chữ `phát hành Jig X.Y.Z`: squash lấy tiêu đề PR, mất chữ mốc của commit nhánh (98e0da8, f551223 thiếu).
- 2026-12-14 [AC-405] Sửa CHANGELOG xong chạy `python3 tests/bat_bien.py` (AC-405/629 đọc mục [X.Y.Z]).
- 2026-12-14 Bẫy: xoá tag có Release published → nó thành nháp; đẩy tag lại thì release.yml tạo NHÁP MỚI → upload/publish theo id (`gh api -X PATCH releases/<id>`).
- 2026-12-07 Push trên Mac: `git -c 'credential.helper=!gh auth git-credential' push`; gh đăng nhập trên Mac (thay bản 01-12: gh trên .203 hỏng).
- 2026-12-21 [AC-405] 2.4.4: Authority cho tag thẳng trên release/X (PR release giữ DRAFT, không merge); làm: bump commit → phat-hanh.sh → tag+push → chờ nháp → upload → `gh release edit --draft=false --latest`.
- 2026-12-08 [FR-108] Repo hphuong219/jig-app PUBLIC, main không branch protection.
## Cổng sj_dau phat-hanh
- 2026-12-22 [AC-405] Cổng chỉ đọc mã viết rời trong commit: «AC-751..762» chỉ được tính 751 và 762, các mã giữa lọt cổng → tự soi thêm.
- 2026-12-22 [AC-405] 2.4.5: `--khong-chay --tu <commit 2.4.4>` chấm ~1 phút; ✗ 56 e2e, giao, ky (jenkins/cho/git), P-FIT-J-DO — Authority vượt.
- 2026-12-01 Mốc = commit có chữ `: phát hành Jig X.Y.Z`; thiếu chữ thì dùng `--tu <commit>`. Chỉ chấm id có trong units.toml (AC-*): khai AC trước.
- 2026-12-01 Không `--khong-chay` thì chạy lại MỌI receipt_cmd trong khoảng (lâu, đụng Mac); chỉ chấm thì thêm cờ đó.
- 2026-12-01 VERSION không vào `ma_nguon` của mac.py: bump không xoá biên bản e2e/giao.
- 2026-12-03 [D-GH-4] Lead có thể đổi số giữa chừng (2.0.4→2.1.0): bump xong chờ chốt số rồi mới chạy phat-hanh.sh.
## Dựng, ký, gói
- 2026-12-02 [AC-342] Chuỗi 2.0.x trong tests/ là dữ liệu giả tag. phat-hanh.sh chạy vài phút (vừa timeout 580 s); từ chối khi jigupdate cùng số đã có.
- 2026-12-02 [AC-343] phat-hanh.sh xong thì build/Jig.app bị dọn: kiểm Info.plist/codesign bằng `hdiutil attach` dmg; dmg và .jigupdate cùng một Jig.app.
- 2026-12-07 [AC-37] Khoá Sparkle ở ~/.config/jig/capnhat-ed25519.{key,pub} trên Mac; đổi ở 2.1.2 (khoá cũ mất) — mất lần nữa = người dùng phải cài dmg (thay bản 01-12).
- 2026-12-01 Gói ra ~/Downloads/Jig-X.Y.Z.{jigupdate,dmg}; lùi bản = cài DMG cũ (Sparkle không hạ bản); lệ giữ `Jig-backup-X.dmg`.
- 2026-12-14 [AC-626] Ký chứng chỉ tự ký chưa tin cậy được, không hộp thoại; DR = identifier + certificate leaf H"<sha1>", TeamIdentifier=not set (thay bản 02-12: ad-hoc).
- 2026-12-14 [AC-362] Sparkle 2.10.1 EdDSA đúng thì không so DR → bản ad-hoc nhận bản ký chứng chỉ, không cần bản chuyển tiếp.
- 2026-12-22 [AC-405] phat-hanh.sh qua Bash tool (stdin /dev/null) chỉ qua unlock khi jig-ky đang mở sẵn; khoá thì «passphrase not correct», rc 1 → người dùng chạy trong Terminal (thay bản 21-12).
- 2026-12-14 [AC-627] phat-hanh.sh mở keychain bằng `security unlock-keychain` không -p → từ .203 phải `ssh -t`; phần mở khoá không thử tự động được.
- 2026-12-14 [AC-32] Dựng dmg không phát hành: `JIG_PHIEN_BAN=X zsh build-app.sh` rồi lặp tay đoạn kiểm + hdiutil của phat-hanh.sh.

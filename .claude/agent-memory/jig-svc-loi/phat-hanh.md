---
name: phat-hanh
description: Quy trình phát hành, chữ mốc cổng, khoá ký, gói ra, bẫy tag/squash
metadata:
  type: project
---
## Quy trình
- 2026-12-07 Đường chuẩn theo CONTRIBUTING.md §5: PR chore/release-X.Y.Z, merge, tag, phat-hanh.sh, gh release upload. ⟨đọc CONTRIBUTING.md⟩
- 2026-12-14 [AC-405] Tiêu đề PR release PHẢI có chữ `phát hành Jig X.Y.Z`: squash lấy tiêu đề PR, mất chữ mốc của commit nhánh (98e0da8, f551223 thiếu).
- 2026-12-14 [AC-405] Sửa CHANGELOG xong chạy `python3 tests/bat_bien.py` (AC-405/629 đọc mục [X.Y.Z]).
- 2026-12-24 Dòng CHANGELOG chỉ viết khi phiếu QC đã chốt, chép hành vi từ phiếu, không từ danh sách soạn sẵn (AC-786, 787, 791 đều phải viết lại).
- 2026-12-24 Bước cuối sau khi công bố: trong báo cáo ghi `Hỏi jig-svc-ba:` kèm từng lời than mà CHANGELOG bản đó nói đã sửa, mỗi điều một dòng.
- 2026-12-14 Bẫy: xoá tag có Release published → nó thành nháp; đẩy tag lại thì release.yml tạo NHÁP MỚI → upload/publish theo id (`gh api -X PATCH releases/<id>`).
- 2026-12-07 Push trên Mac: `git -c 'credential.helper=!gh auth git-credential' push`; gh đăng nhập trên Mac (thay bản 01-12: gh trên .203 hỏng).
- 2026-12-21 [AC-405] 2.4.4: Authority cho tag thẳng trên release/X, PR release giữ DRAFT, không merge.
- 2026-12-21 Thứ tự khi tag thẳng: bump → phat-hanh.sh → tag+push → chờ nháp → upload → `gh release edit --draft=false --latest`.
- 2026-12-08 [FR-108] Repo hphuong219/jig-app PUBLIC, main không branch protection.
## Cổng sj_dau phat-hanh
- 2026-12-22 [AC-405] Cổng mở dải «AC-751 đến AC-762», không hiểu «AC-751..762»: viết bằng chữ «đến» để mã giữa không lọt. ⟨đọc sj_dau.py::DAI⟩
- 2026-12-23 Mốc = commit có chữ `: phát hành Jig X.Y.Z`. 2.4.4–2.4.7 thiếu chữ đó nên mốc tự dò rơi về 2.4.3: bản sau dùng `--tu v2.4.7`. ⟨đã đo bằng git log⟩
- 2026-12-01 Không `--khong-chay` thì chạy lại MỌI receipt_cmd trong khoảng (lâu, đụng Mac); chỉ chấm thì thêm cờ đó.
- 2026-12-01 VERSION không vào `ma_nguon` của mac.py: bump không xoá biên bản e2e/giao.
- 2026-12-03 [D-GH-4] Lead có thể đổi số giữa chừng (2.0.4→2.1.0): bump xong chờ chốt số rồi mới chạy phat-hanh.sh.
## Dựng, ký, gói
- 2026-12-02 [AC-343] phat-hanh.sh xong thì build/Jig.app bị dọn: kiểm Info.plist/codesign bằng `hdiutil attach` dmg; dmg và .jigupdate cùng một Jig.app. ⟨đọc phat-hanh.sh⟩
- 2026-12-23 Script báo «Raise VERSION first» khi Downloads đã có gói cùng số. Bản đó chưa công bố thì dời gói cũ rồi chạy lại, không tăng số. ⟨đọc phat-hanh.sh⟩
- 2026-12-23 phat-hanh.sh không xem check: trước khi nhờ Authority ký, so .shield/pack/1/CHECK.json với cây và nói rõ điều kiện. ⟨đọc phat-hanh.sh⟩
- 2026-12-23 CI chỉ chạy ở PR và push main; đẩy nhánh release không có PR thì không có CI. Xem CI đúng bản trước khi công bố. ⟨đọc ci.yml⟩
- 2026-12-07 [AC-37] Khoá Sparkle ở ~/.config/jig/capnhat-ed25519.{key,pub} trên Mac; đổi ở 2.1.2 (khoá cũ mất) — mất lần nữa = người dùng phải cài dmg (thay bản 01-12).
- 2026-12-01 Gói ra ~/Downloads/Jig-X.Y.Z.{jigupdate,dmg}; lùi bản = cài DMG cũ (Sparkle không hạ bản); lệ giữ `Jig-backup-X.dmg`. ⟨đọc phat-hanh.sh⟩
- 2026-12-14 [AC-626] Ký chứng chỉ tự ký chưa tin cậy được, không hộp thoại; DR = identifier + certificate leaf H"<sha1>", TeamIdentifier=not set (thay bản 02-12: ad-hoc).
- 2026-12-22 [AC-405] phat-hanh.sh qua Bash tool (stdin /dev/null) chỉ qua unlock khi jig-ky đang mở sẵn; khoá thì «passphrase not correct», rc 1 → người dùng chạy trong Terminal (thay bản 21-12).
- 2026-12-14 [AC-627] phat-hanh.sh mở keychain bằng `security unlock-keychain` không -p → từ .203 phải `ssh -t`; phần mở khoá không thử tự động được. ⟨đọc phat-hanh.sh⟩
- 2026-12-14 [AC-32] Dựng dmg không phát hành: `JIG_PHIEN_BAN=X zsh build-app.sh` rồi lặp tay đoạn kiểm + hdiutil của phat-hanh.sh.

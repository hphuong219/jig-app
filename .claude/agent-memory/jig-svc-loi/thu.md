---
name: thu
description: Cách thử tay nhanh, e2e cập nhật, log cầu, máy Mac, test chập chờn
metadata:
  type: project
---
## Máy
- 2026-12-22 Check chạy trên Mac, make 3.81 nên luôn -j1: 721–794 s. Thiếu biome thì `sh tools/cong-cu.sh` (thay bản 07-12). ⟨đọc CHECK.json, Makefile⟩
- 2026-12-24 Nháp và `TMPDIR` khi chạy test: ../../jig-nhap/loi/ (tính từ gốc repo). Không để gì của Jig ở ~/.cache hay /tmp.
- 2026-12-24 e2e chỉ chạy trên Mac; ở máy Linux dùng chung không chạy, kể cả trên bản chép. Test có tmux: đọc phần dọn trước khi chạy.
- 2026-12-14 macOS không có `timeout`: đừng bọc test bằng nó.
## Log, đo
- 2026-12-16 [AC-687] Check trên .203: CHECK_J 6, ~3,3 phút (tuần tự ~10); dài nhất là ssh_gitlab_login.py ~200 s. Tệp đo để ở ../../jig-nhap/loi/.
- 2026-12-23 Mẫu thử check song song trên make 3.81 (log riêng từng test, không `-O`): 8 việc 1 giây mất 1,05 s thay 8,57. Chưa thử test thật. ⟨đã đo⟩
- 2026-12-02 Log request cầu: ~/Library/Logs/fa-devops-console.err (mỗi dòng "GET /đường"); bị cắt trắng mỗi lần mở app, không có giờ.
- 2026-12-02 Mốc đo: trang màn 130–230 KB, 2–4 ms; RSS cầu ~65 MB; GitLab lạnh 2–4 s không chặn route khác. Chậm thường ở nguồn, không ở lõi.
## Sparkle, ký
- 2026-12-07 Kiểm .jigupdate bằng khoá công khai: SPKI 302a300506032b6570032100 + 32 byte pub, `openssl pkeyutl -verify -pubin -rawin`.
- 2026-12-08 Mount dmg: `hdiutil attach -readonly -nobrowse -mountpoint <scratch>`.
- 2026-12-14 [AC-627] Kiểm ký nhanh: `./phat-hanh.sh --kiem-ky <app> [sha1]` (không dựng, không mở keychain). ⟨đọc phat-hanh.sh⟩
- 2026-12-15 [AC-634] Typecheck app: `swiftc -typecheck -swift-version 5 -target arm64-apple-macos13.0 [-DKIEM] -F ~/.cache/jig/sparkle-2.10.1 app/main.swift`.
- 2026-12-15 [AC-633] Header Sparkle ở ~/.cache/jig/sparkle-2.10.1/Sparkle.framework/Headers.
- 2026-12-28 Thử nâng Sparkle không đụng Jig: app mồi ~50 dòng (SPUUserDriver tự bấm Install), bundle id riêng, khoá openssl dùng một lần, gói bằng `phat-hanh.sh --goi`, `open -g -n`. Sáu ca dưới 2 phút.
- 2026-12-28 App mồi để lại ~/Library/Preferences/<id>.plist dù đã `defaults delete`: xoá tay đúng id mình tạo.
- 2026-12-28 Đổi bản Sparkle: phiên bản còn viết cứng ở phat-hanh.sh và bốn tệp e2e; ba e2e bỏ qua typecheck khi thiếu thư mục đệm. ⟨đọc git grep sparkle-2⟩
## e2e cập nhật (tests/e2e_capnhat_mang.sh)
- 2026-12-14 [AC-628] bien_lai chạy `.sh` bằng /bin/bash với CA=<số>; `.swift` thì ghép `// GHEP: <tệp> <khối>` rồi swiftc (AC-634). ⟨đọc bien_lai.py⟩
- 2026-12-14 [AC-626] Ca dựng bản phát hành (vd 400) cần identity JIG_KY/ky-ten; keychain thử chỉ tạo cho ca 400, 625, 628 và GIU=1. ⟨đọc e2e_capnhat_mang.sh::can_ky⟩
- 2026-12-14 [AC-628] Không chạy hai lượt cùng lúc (chung $X, rm -rf, keychain thử). Ca 628 ~45 s, ca 636 ~2 phút.
- 2026-12-15 [AC-638] Thử falsifier không đụng repo: rsync repo (bỏ .git, build) vào ../../jig-nhap/loi/, sửa, chạy script của bản chép.
- 2026-12-14 [AC-629] GIU=1 giữ bản thử ở ~/.cache/pt-promote/capnhat-giu (có don.sh); lượt không GIU để nguyên, chỉ nhắc. ⟨đọc e2e_capnhat_mang.sh⟩
- 2026-12-15 [AC-633] Gieo mốc: `defaults write <id> JigKiemNenCuoi -date "<Y-m-d H:M:S %z>"`; log `NEN <vì> lan=n`, `NEN-XONG <mã>` (1001 = không có bản).
- 2026-12-15 [AC-635] Lượt nền ghi `BAO <số>` + .dismiss; trùng tiền tố thongBao → so `^BAO 200$`.
- 2026-12-15 [AC-638] JIG_GIU_HOP=1 giữ hộp bấm tay (`HOP <số>`); mốc rơi lúc đó ghi `NEN-BAN`, không request. ⟨đọc main.swift::DriverThu⟩
- 2026-12-15 [AC-636] Không chạy fork trong e2e (cổng 8311, ~/.config/jig-fork, Keychain thật); fork thử tay.
## Quét CVE
- 2026-12-22 Quét CVE bằng OSV querybatch là đủ (không có osv-scanner/pip-audit). Thử một bản lỗi đã biết trước khi tin «sạch».
- 2026-12-22 Sparkle trong OSV: ecosystem SwiftURL, tên `github.com/sparkle-project/Sparkle`, không `https://` (có https ra rỗng).

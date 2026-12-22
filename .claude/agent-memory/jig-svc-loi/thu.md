---
name: thu
description: Cách thử tay nhanh, e2e cập nhật, log cầu, máy Mac, test chập chờn
metadata:
  type: project
---
## Máy
- 2026-12-07 Làm thẳng trên Mac: repo /Users/phuonglh/jig-app (MacBook-Pro-cua-Le). Thiếu biome/esbuild → make check đỏ, dựa CI của PR.
- 2026-12-01 Từ .203: deploy.sh, phat-hanh.sh, mac.py e2e cùng rsync vào ~/cfm-devops-console trên Mac → phiên song song giẫm nhau, chạy tuần tự.
- 2026-12-01 ~/cfm-devops-console có rác của phiên trước → `shield.py check` trong bản sao sạch (rsync --delete vào thư mục tạm).
- 2026-12-14 macOS không có `timeout`: đừng bọc test bằng nó.
## Log, đo
- 2026-12-16 [AC-687] make check trên .203: CHECK_J mặc định 6 (nproc 12/2), ~3,3 phút (tuần tự ~10); găng là man/ssh/tests/ssh_gitlab_login.py ~200 s. `make -k check CHECK_J=1` = tuần tự cũ. Scratchpad chung giữa phiên: đặt tên tệp đo riêng.
- 2026-12-02 Log request cầu: ~/Library/Logs/fa-devops-console.err (mỗi dòng "GET /đường"); bị cắt trắng mỗi lần mở app, không có giờ.
- 2026-12-02 Mốc đo: trang màn 130–230 KB, 2–4 ms; RSS cầu ~65 MB; GitLab lạnh 2–4 s không chặn route khác. Chậm thường ở nguồn, không ở lõi.
## Sparkle, ký
- 2026-12-07 Kiểm .jigupdate bằng khoá công khai: SPKI 302a300506032b6570032100 + 32 byte pub, `openssl pkeyutl -verify -pubin -rawin`.
- 2026-12-08 Mount dmg: `hdiutil attach -readonly -nobrowse -mountpoint <scratch>`.
- 2026-12-14 [AC-627] Kiểm ký nhanh: `./phat-hanh.sh --kiem-ky <app> [sha1]` (không dựng, không mở keychain).
- 2026-12-15 [AC-634] Typecheck app: `swiftc -typecheck -swift-version 5 -target arm64-apple-macos13.0 [-DKIEM] -F ~/.cache/jig/sparkle-2.10.1 app/main.swift`.
- 2026-12-15 [AC-633] Header Sparkle ở ~/.cache/jig/sparkle-2.10.1/Sparkle.framework/Headers.
## e2e cập nhật (tests/e2e_capnhat_mang.sh)
- 2026-12-14 [AC-628] bien_lai chạy `.sh` bằng /bin/bash với CA=<số>; `.swift` thì ghép `// GHEP: <tệp> <khối>` rồi swiftc (AC-634).
- 2026-12-14 [AC-626] Ca dựng bản phát hành (vd 400) cần identity JIG_KY/ky-ten; keychain thử tạo đầu tệp cho mọi ca.
- 2026-12-14 [AC-628] Không chạy hai lượt cùng lúc (chung $X, rm -rf, keychain thử). Ca 628 ~45 s, ca 636 ~2 phút.
- 2026-12-15 [AC-638] Thử falsifier không đụng repo: rsync repo (bỏ .git, build) vào scratchpad, sửa, chạy script của bản chép.
- 2026-12-14 [AC-629] GIU=1 giữ bản thử ở ~/.cache/pt-promote/capnhat-giu (có don.sh); lượt không GIU để nguyên, chỉ nhắc.
- 2026-12-15 [AC-633] Gieo mốc: `defaults write <id> JigKiemNenCuoi -date "<Y-m-d H:M:S %z>"`; log `NEN <vì> lan=n`, `NEN-XONG <mã>` (1001 = không có bản).
- 2026-12-15 [AC-635] Lượt nền ghi `BAO <số>` + .dismiss; trùng tiền tố thongBao → so `^BAO 200$`.
- 2026-12-15 [AC-638] JIG_GIU_HOP=1 giữ hộp bấm tay (`HOP <số>`); mốc rơi lúc đó ghi `NEN-BAN`, không request.
- 2026-12-15 [AC-636] Không chạy fork trong e2e (cổng 8311, ~/.config/jig-fork, Keychain thật); fork thử tay.
## Cổng sas-jig
- 2026-12-03 Thử bo_do nhanh: goc scratch có `.shield/units.toml` + tệp test, gọi `bo_do.do_phep_do(Path(goc))`.
## Quét CVE
- 2026-12-22 OSV querybatch đủ (không có osv-scanner/pip-audit); Sparkle: ecosystem SwiftURL, tên `github.com/sparkle-project/Sparkle` không `https://` (có https ra rỗng). Thử bản lỗi trước khi tin «sạch».

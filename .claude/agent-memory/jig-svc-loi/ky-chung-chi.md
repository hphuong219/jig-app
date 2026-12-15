---
name: ky-chung-chi
description: Ký chứng chỉ tự ký, Sparkle, e2e cập nhật, phát hành 2.2.x
metadata:
  type: project
---

- 2026-12-14 [AC-362] Có cả nhánh lẫn tag tên v2.2.0 → dùng `refs/tags/v2.2.0`. main (7f9388d) CŨ hơn tag v2.2.0; v2.2.1 không đổi build-app/phat-hanh/app so với tag.
- 2026-12-14 [AC-362] Sparkle 2.10.1 + SUVerifyUpdateBeforeExtraction: EdDSA đúng thì không so DR/chứng chỉ (SUUpdateValidator.m:60-69,170-235) → ad-hoc nhận bản ký chứng chỉ tự ký, không cần bản chuyển tiếp. Nguồn Sparkle đọc trên GitHub tag 2.10.1 (không vendored).
- 2026-12-14 [AC-363] Bẫy: chứng chỉ có Team ID (OU) → SUCodeSigningVerifier validateConnection đòi anchor apple → B→B2 hỏng (A→B vẫn chạy). Không hardened runtime (library validation không Team ID).
- 2026-12-14 [AC-365] Nghi: Keychain partition của app không Team ID là cdhash → Chrome Safe Storage vẫn hỏi lại mỗi bản dù DR ổn định; TCC thì giữ. Chưa đo.
- 2026-12-14 [AC-405] Phát hành 2.2.1: PR #25 squash → main f551223 (tag v2.2.1), Release id 481058473 Latest, build 20261214101518. Release commit nhánh 83e644b.
- 2026-12-14 Bẫy: squash PR lấy message = tiêu đề + body PR, MẤT chữ mốc `: phát hành Jig X.Y.Z` của commit release nhánh (98e0da8, f551223 đều thiếu). Mốc cổng bản sau = 83e644b (không nằm trên main) → dùng `--tu f551223`, hoặc ghi chữ mốc vào tiêu đề PR trước khi squash.
- 2026-12-14 Lúc 2.2.1, main cục bộ ở repo gốc đứng ở 7f9388d (sau origin/main nhiều commit); làm việc từ origin/main hay worktree, đừng tin main cục bộ.
- 2026-12-14 [AC-626] Đo: codesign KÝ ĐƯỢC bằng chứng chỉ tự ký CHƯA tin cậy (CSSMERR_TP_NOT_TRUSTED), không hộp thoại, không cần add-trusted-cert. DR = `identifier "<id>" and certificate leaf = H"<sha1>"`; app + Sparkle.framework, Autoupdate, Updater.app, Downloader/Installer.xpc cùng Authority, TeamIdentifier=not set, flags=0x0 (--force --deep bỏ runtime/Team ID của Sparkle tải về).
- 2026-12-14 [AC-626] Bẫy: `codesign --keychain K` KHÔNG tìm được identity nếu K không nằm trong `security list-keychains -d user` ("The specified item could not be found"). build-app.sh tự thêm JIG_KY_KEYCHAIN vào danh sách và trả lại bằng trap EXIT. Kịch bản đo: keychain tạm + p12 -legacy + import -T /usr/bin/codesign + set-key-partition-list.
- 2026-12-14 [AC-626] Từ AC-626, `zsh build-app.sh` (không --kiem/--fork) exit 1 nếu thiếu JIG_KY và ~/.config/jig/ky-ten → tests/e2e_capnhat_mang.sh:69,73 (dựng bản phát hành) và phat-hanh.sh phải có identity; máy này chưa có ky-ten.
- 2026-12-14 [AC-626] sj_dau báo `prd ✗ FR không có mục trong PRD: FR-293, FR-297` dù prd.md có dòng `- FR-293 …` (định dạng PRD của lead). make check đỏ vì thiếu biome (đã biết).
- 2026-12-14 [AC-628] tools/bien_lai.py nay chạy tệp `.sh` bằng `/bin/bash` với CA=<số mã> (trước đó chạy python trên .sh → hỏng). e2e_capnhat_mang.sh: CA=628 hoặc 625 chạy khối ký chứng chỉ (A v2.2.0 → B → B2, ca k2); keychain thử tạo ở đầu tệp cho mọi ca (ca 400 dựng bản phát hành cần JIG_KY).
- 2026-12-14 [AC-628] Đo: A (v2.2.0 ad-hoc) → B (chứng chỉ thử) và B→B2 đều qua Sparkle; k2 ra `LOI 4005`. `codesign -d -r-` ad-hoc in `# designated => cdhash …` (có `# `); DR in sha1 chữ thường, openssl fingerprint chữ hoa. `security find-certificate -a -c X` trả 0 cả khi không thấy → so chuỗi rỗng.
- 2026-12-14 [AC-628] Đừng chạy hai lượt e2e_capnhat_mang.sh cùng lúc (chung $X, rm -rf đầu tệp, xoá keychain của nhau). Ca 628 chạy ~45 s.
- 2026-12-14 [AC-627] `codesign -d -r-` của app ad-hoc in `# designated => cdhash …` (có `# ` đầu dòng) → grep 'designated =>' không neo ^. Chứng chỉ tự ký có OU vẫn ra TeamIdentifier=not set (đo trên máy này).
- 2026-12-14 [AC-627] Thử bước kiểm ký nhanh: `./phat-hanh.sh --kiem-ky <app> [sha1]` (không dựng, không mở keychain). Bẫy: `tr A-F a-f` chỉ hạ A–F (CHUA_CO thành cHUa_cO, H" giữ nguyên).
- 2026-12-14 [AC-627] phat-hanh.sh mở keychain bằng `security unlock-keychain` không -p (hỏi trên tty) → nhánh .203 dùng `ssh -t`; không thử được tự động phần mở khoá. Không có biến môi trường nào thay vân tay ghim (bat_bien chặn `JIG_*SHA`).
- 2026-12-14 [AC-629] `security find-identity -v -p codesigning` in «0 valid identities» với chứng chỉ tự ký (lọc tin cậy) → tài liệu dùng không -v (thấy dòng kèm CSSMERR_TP_NOT_TRUSTED). Đừng add-trusted-cert.
- 2026-12-14 [AC-629] e2e_capnhat_mang.sh GIU=1 giữ bản thử ở ~/.cache/pt-promote/capnhat-giu (B ở run/ có kiem-env JIG_HIEN=1, B2, feed B2, keychain thử + mat-khau-thu, don.sh có tccutil reset). Lượt không GIU để nguyên bản giữ cũ, chỉ nhắc. pkill trong don.sh không được khớp chính nó.
- 2026-12-14 [AC-629] bat_bien AC-405 trước lấy mục ĐẦU có «Check for Updates» trong [Unreleased]/[2.2.0] → đỏ khi [Unreleased] mới nhắc Check for Updates; đã đổi sang any().
- 2026-12-14 [AC-390] P-FIT-J-DO (bo_do.do_phep_do) chỉ cần mã đơn vị xuất hiện ở bất kỳ đâu trong mỗi tệp test của receipt (chú thích cũng được, không cần dấu nháy); khác kiểm «nhắc mã» của bien_lai.
- 2026-12-14 [AC-405] PR #29 release/2.2.2 (74de3df, tiêu đề có «phát hành Jig 2.2.2» để squash giữ mốc). bat_bien AC-629 đã nhận [2.2.2] sẵn → chỉ sửa VERSION+CHANGELOG. f551223..02a6dd1 không có đổi người dùng thấy ngoài ký chứng chỉ.

# PRD — Ký app Jig bằng chứng chỉ tự ký cố định (Q1 duyệt 2026-12-14)

Ngày: 2026-12-14 · Chủ chính: `jig-svc-loi` · Yêu cầu: `yeu-cau.md`

## 1. Mục tiêu và người dùng
Người dùng Jig (mọi persona trong `docs/prds/personas-jig-2026-11-20.md`: Developer, Release approver, DevOps)
cập nhật Jig qua **Jig > Check for Updates**. Hiện mỗi bản ký ad-hoc → designated requirement (DR) là cdhash →
macOS coi mỗi bản là app khác: mất Full Disk Access, Documents, Downloads (TCC) và Keychain «Always Allow»
(Chrome Safe Storage) → lỗi `chrome-bi-chan`, phải cấp lại sau mỗi bản.

Mục tiêu: ký bằng một chứng chỉ tự ký cố định để DR ổn định (`identifier "vn.jig…" and certificate leaf = H"…"`),
quyền giữ nguyên qua các bản; chuyển từ 2.2.x ad-hoc sang bản ký chứng chỉ **bằng Check for Updates**, không cài dmg lại.

Không thuộc phạm vi: notarize, Developer ID của Apple; đổi khoá EdDSA Sparkle; bản 2.2.1.

## 2. FR
### FR-293
build-app.sh ký bằng identity có tên cố định (lấy từ biến/cấu hình), không còn `-s -` cho bản phát hành; thiếu identity thì dừng với thông báo rõ (không lặng lẽ rơi về ad-hoc).

### FR-294
Đường cập nhật từ bản ad-hoc (2.2.0/2.2.1) sang bản ký chứng chỉ phải đi qua được mọi lớp kiểm của Jig (Sparkle EdDSA, .jigupdate, kiểm chữ ký riêng trong app/main.swift).

### FR-295
Từ bản ký chứng chỉ, các bản sau cùng chứng chỉ giữ nguyên quyền TCC và Keychain ACL.

### FR-296
Phép kiểm tự động: app dựng ra có DR chứa `certificate leaf` khớp chứng chỉ đã khai (không phải cdhash); phat-hanh.sh từ chối bản ad-hoc.

### FR-297
Bản fork (`--fork`, vn.jig.fork): theo quyết định Authority (Q-4 (fork ad-hoc trừ khi đặt JIG_KY)).

### FR-298
Tài liệu: docs/stack.md, CONTRIBUTING (Phát hành: tạo, sao lưu, khôi phục chứng chỉ), CHANGELOG (lưu ý cấp quyền một lần cuối, Gatekeeper).


## 3. AC (theo xet/jig-svc-loi.md, bảng AC dòng 103-108)
- AC-625 (S, loi) Kết luận: bản ad-hoc 2.2.0/2.2.1 nhận bản ký chứng chỉ qua Check for Updates, không cần bản chuyển tiếp, miễn giữ khoá EdDSA. main.swift v2.2.0 không có lớp kiểm chữ ký riêng (main.swift:187-217 giao hết cho Sparkle); Sparkle 2.10.1 + SUVerifyUpdateBeforeExtraction chỉ kiểm EdDSA (AppInstaller.m:271-291, SUUpdateValidator.m:60-69, :194; SUCodeSigningVerifier.m:144-168). Falsifier: ca A→B của AC-628 thất bại.
- AC-626 (M, loi) build-app.sh ký identity cố định; bản phát hành thiếu identity thì dừng; không hardened runtime; mã lồng cùng leaf; TeamIdentifier=not set; --kiem/--fork mặc định ad-hoc. Falsifier: DR ra cdhash; build qua khi thiếu identity; có Team ID/runtime; mã lồng khác Authority.
- AC-627 (S, loi) phat-hanh.sh chặn app không mang `certificate leaf = H"<sha1 ghim trong repo>"`, mang cdhash hay có Team ID; ca trong tests/bat_bien.py. Falsifier: phat-hanh.sh qua với app `-s -` hay chứng chỉ lạ.
- AC-628 (M, gần L; loi) e2e mở rộng tests/e2e_capnhat_mang.sh: A ad-hoc (tag v2.2.0) → B chứng chỉ thử → B2; zip EdDSA khác bị từ chối; keychain/chứng chỉ thử tạm, dọn khi thoát. Phần tay: FDA còn sau B→B2; đo Keychain Chrome Safe Storage. (Không chạy trên jig-fork thật: fork xoá SUFeedURL, build-app.sh:71.)
- AC-629 (S, chủ tài liệu — lead giao) docs/stack.md, CONTRIBUTING §5, CHANGELOG, app/Read-first.txt.
- (Không mở, theo Q-7) Chrome Safe Storage vẫn hỏi lại mỗi bản thì chấp nhận, ghi CHANGELOG.

Bẫy phải chặn: chứng chỉ có OU/Team ID làm B→B2 hỏng vĩnh viễn (SUCodeSigningVerifier.m:445-458); hardened runtime.
Rủi ro mở: Keychain partition list với chứng chỉ không do Apple cấp có thể là cdhash → «Always Allow» vẫn mất mỗi bản (chưa đo). FDA/TCC thì giữ.

Thứ tự: đo nhanh đầu AC-628 → AC-626 → AC-628 → AC-627 → AC-629 → Authority tạo chứng chỉ thật → phát hành.
Nhánh: đặt từ tag v2.2.1 (hoặc v2.2.0), không từ main (main cũ hơn tag). Lưu ý: `v2.2.0` vừa là tag vừa là tên khác (git báo ambiguous) — dùng refs/tags/v2.2.0.

## 4. Màn bị chạm
- Lõi (`jig-svc-loi`): build-app.sh, phat-hanh.sh, tests, app/Read-first.txt. Chạm lõi → biên bản e2e mọi màn phải chạy lại.
- Tài liệu chung (stack.md, CONTRIBUTING, CHANGELOG): stack.md của lead; còn lại chưa tra được chủ (máy không có ../shield/chu.py).
- Stack: không đổi (codesign, security, openssl có sẵn).

## 5. Quyết định Authority (Q1, 2026-12-14: «đồng ý cả 7»)
- Q-1 Chứng chỉ tạo trên Mac phát hành (máy giữ ~/.config/jig/capnhat-ed25519.key); sao lưu .p12 có mật khẩu cùng chỗ khoá Sparkle.
- Q-2 CN «Jig Release Signing», không OU/Team ID, hạn 20 năm, EKU Code Signing.
- Q-3 Keychain riêng jig-ky.keychain-db có mật khẩu, partition list chỉ codesign; phat-hanh.sh hỏi mật khẩu mỗi lần.
- Q-4 Fork vẫn ad-hoc trừ khi đặt JIG_KY.
- Q-5 CI không ký.
- Q-6 Bản chuyển tiếp 2.2.2, nhánh v2.2.2 từ refs/tags/v2.2.1 (f551223).
- Q-7 Chrome Safe Storage vẫn hỏi mỗi bản thì chấp nhận, ghi CHANGELOG; không mở AC riêng.
- Mã AC: AC-625..629 (AC-362..367 trùng mã cũ, đã đổi).

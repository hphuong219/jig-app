# XÉT — jig-svc-loi — Ký Jig bằng chứng chỉ tự ký cố định

Ngày 2026-12-14. Chỉ đọc mã, không sửa, không đụng Keychain/chứng chỉ/nhánh v2.2.1.
Nguồn: `git show refs/tags/v2.2.0:<tệp>` (tag 98e0da8). Lưu ý `refname 'v2.2.0' is ambiguous`: có cả nhánh `v2.2.0` (febb164) lẫn tag → luôn gọi `refs/tags/v2.2.0`.
Nhánh `v2.2.1` không đổi `build-app.sh`, `phat-hanh.sh`, `app/` so với tag v2.2.0 (git diff --stat rỗng), nên mọi kết luận cho 2.2.0 đúng cả cho 2.2.1.
`main` (7f9388d) là tổ tiên của v2.2.0, tức main CŨ HƠN bản đã phát hành. Việc này phải đặt nhánh từ tag v2.2.0 hoặc v2.2.1, không đặt từ main.

## 1. Kết luận câu 1: bản ad-hoc 2.2.0 NHẬN được bản ký chứng chỉ tự ký, không cần bản chuyển tiếp

Có ba điều kiện. Khoá EdDSA giữ nguyên (`app/capnhat.pub`). Bản mới vẫn có `SUPublicEDKey`. Chứng chỉ KHÔNG mang Team ID (xem bẫy B1).

### Lớp Jig (v2.2.0)
- `app/main.swift` KHÔNG có lớp kiểm chữ ký riêng. Grep toàn tag (`codesign|SecStaticCode|SecCode|csreq|cdhash|TeamIdentifier|spctl`) chỉ ra test và `build-app.sh:80`, `phat-hanh.sh:53`. API Security duy nhất trong app là `SecItemCopyMatching` cho Chrome Safe Storage (`main.swift:757-759`).
- Cả Check for Updates (`main.swift:187-192`, `kiemMang`) lẫn .jigupdate (`main.swift:195-217`, `mo`: ditto giải nén, mở server 127.0.0.1 tạm, đặt `feed`) đều giao hết cho `SPUUpdater.checkForUpdates()`. Lớp .jigupdate chỉ kiểm có `appcast.xml` (`main.swift:206`), không kiểm chữ ký.
- `phat-hanh.sh:28-38` (`goi`) chỉ nén zip rồi ký EdDSA bằng `sign_update`, không gắn danh tính code signing nào vào gói.
- Info.plist do `build-app.sh:59` (v2.2.0) dựng có `SUPublicEDKey`, `SUVerifyUpdateBeforeExtraction=true`, và không có khoá nào ghim danh tính code signing.

### Lớp Sparkle (2.10.1)
Sparkle không nằm trong repo. `build-app.sh:12-21` (v2.10.1) tải về và ghim SHA-256, rồi `ditto` vào `Contents/Frameworks`. Trình kiểm chạy trong `Autoupdate` của framework thuộc BẢN CŨ (A), nên mã quyết định là Sparkle 2.10.1. Nguồn đã đọc (tag 2.10.1 trên GitHub): `Autoupdate/AppInstaller.m`, `Sparkle/SUUpdateValidator.m`, `Autoupdate/SUCodeSigningVerifier.m`.

1. `AppInstaller.m:271-291`. Vì `SUVerifyUpdateBeforeExtraction=YES`, Sparkle bắt buộc kiểm trước khi giải nén. `validateDownloadPathWithFallbackOnCodeSigning:` kiểm EdDSA của zip bằng khoá công khai của BẢN CŨ.
2. `SUUpdateValidator.m:60-69`. EdDSA hợp lệ (cùng khoá) thì đặt `_prevalidatedSignature = YES` và không xét code signing ở bước này. Nhánh dự phòng Developer ID (`:76-94` → `SUCodeSigningVerifier.m:323-363`, đòi `anchor apple generic` cộng Team ID của bản cũ) chỉ chạy khi EdDSA SAI. Bản cũ ad-hoc không có Team ID, nên nhánh này luôn trượt. Hệ quả tốt: chứng chỉ tự ký KHÔNG BAO GIỜ thay được khoá EdDSA. Mất khoá EdDSA thì vẫn phải cài dmg như trước.
3. Sau khi giải nén, nhánh đã kiểm trước (`SUUpdateValidator.m:170-235`):
   - `passesBasicUpdatePolicy` (`:271-294`) chỉ cấm hai việc: bỏ khoá EdDSA, và bản cũ có ký mà bản mới không ký. Bản ad-hoc vẫn tính là «có ký»: `bundleAtURLIsCodeSigned` (`SUCodeSigningVerifier.m:248-268`) gọi `SecCodeCopyDesignatedRequirement`, ad-hoc trả DR cdhash, kết quả 0. Bản mới ký chứng chỉ cũng «có ký». Qua.
   - `:194` `codeSignatureIsValidAtBundleURL:` (`SUCodeSigningVerifier.m:144-168`) gọi `SecStaticCodeCheckValidityWithErrors(code, kSecCSCheckAllArchitectures, NULL)`. Requirement là NULL nên chỉ kiểm toàn vẹn chữ ký, KHÔNG đòi neo Apple và không so với bản cũ. Chứng chỉ tự ký qua được (tương đương `codesign --verify`).
   - `:210` `_validatedDownloadUsingCodeSigning = NO` (EdDSA đã qua), trả YES.
   - KHÔNG có bước nào so DR, cdhash hay chứng chỉ của bản mới với bản cũ. Bước so `andMatchesSignatureAtBundleURL` (`:344-345`) chỉ nằm ở nhánh không kiểm trước (`validateUpdateForHost`). Kể cả ở nhánh đó, `:373` vẫn chấp nhận khi `passedDSACheck || passedCodeSigning`. Chú thích ở `:296-301` nói đúng ý này: «old and new Ed(DSA) public keys are the same and valid (it allows change of Code Signing identity)».

### Bẫy phải chặn ở bản mới (không chặn ở bản cũ)
- **B1. Team ID.** `SUCodeSigningVerifier.m:445-458` (`validateConnection`, gọi ở `AppInstaller.m:151`): nếu chính `Autoupdate` có Team ID thì kết nối XPC phải thoả `anchor apple generic and certificate leaf[subject.OU] = "<team>"`. Chứng chỉ tự ký không bao giờ có neo Apple. Khi đó B→B2 hỏng mãi mãi, lỗi chỉ lộ ở lần cập nhật THỨ HAI (A→B vẫn chạy, vì lượt đó dùng Autoupdate ad-hoc của A). Hệ quả: chứng chỉ không được có OU dạng team, và phép kiểm phải xác nhận `codesign -dv` cho `TeamIdentifier=not set` trên app và trên `Sparkle.framework/Versions/B/Autoupdate`.
- **B2. Hardened runtime.** Không được bật `--options runtime`. Không có Team ID mà bật library validation thì app không nạp được `Sparkle.framework`. Bản phát hành không notarize nên cũng không cần hardened runtime.

### Kiểm chứng còn thiếu
Kết luận trên rút từ mã Sparkle. Chưa chạy thật trên Mac. AC-628 là phép đo.

## 2. Bản chuyển tiếp: KHÔNG cần

2.2.0 và 2.2.1 ad-hoc nhận thẳng bản ký chứng chỉ, qua cả Check for Updates lẫn .jigupdate. Lần cập nhật đó mọi máy mất TCC lần cuối, vì DR đổi từ cdhash sang `certificate leaf`. Từ đó, quyền TCC giữ được qua các bản sau, miễn là cùng chứng chỉ và cùng bundle id.

Mất chứng chỉ thì cập nhật VẪN chạy (EdDSA vẫn đúng), chỉ mất TCC thêm một lần. Rủi ro này nhẹ hơn mất khoá EdDSA.

### Phát hiện phụ quan trọng: Keychain «Always Allow» cho Chrome Safe Storage có thể VẪN mất (cần đo)
- Jig đọc khoá này TRONG binary (`main.swift:757-759`).
- Với keychain tệp (login), từ macOS 10.12 mỗi mục còn có partition list. Theo hiểu biết của tôi về `ClientIdentification` của Security.framework, partition id của app là `apple:` nếu Apple ký, `teamid:<X>` nếu Developer ID hay Mac Development, còn lại là `cdhash:<…>`.
- Chứng chỉ tự ký rơi vào nhóm `cdhash`. Vì vậy dù ACL theo DR giữ được, partition vẫn đổi theo từng bản, và người dùng có thể vẫn bị hỏi lại.
- TCC (Full Disk Access, là gốc của lỗi `chrome-bi-chan`) thì lưu csreq = DR, nên giữ được. Mẹo chứng chỉ tự ký để giữ quyền Accessibility hay FDA là cách nhiều dự án đã dùng.
- Đây là điểm CHƯA kiểm. AC-628 phải đo riêng. Nếu đúng, FR-3 phải tách: TCC thì đạt; Keychain thì cần Authority chọn (Q-7).

## 3. Chỗ cần đổi

| Chỗ | Đổi | Chủ |
|---|---|---|
| `build-app.sh:80` (v2.2.0) | Ký bằng identity từ `JIG_KY` hoặc tệp `~/.config/jig/ky-ten`. Bản phát hành (không `--kiem`, không `--fork`) thiếu identity thì `exit 1` kèm thông báo rõ. `--kiem` và `--fork` mặc định ad-hoc, trừ khi có `JIG_KY` (theo Q-4). Có thể giữ `--deep`, vì không có entitlements và không hardened runtime. Có thể thêm `--keychain "$JIG_KY_KEYCHAIN"` khi dùng keychain riêng. | loi |
| `build-app.sh` (entitlements, hardened) | KHÔNG thêm entitlements, KHÔNG `--options runtime` (B2). | loi |
| Ký lồng | `--deep` ký lại `Sparkle.framework`, `Autoupdate`, `Updater.app` và `XPCServices/*.xpc` bằng cùng identity. Phép kiểm phải xác nhận từng mục có cùng leaf và không có Team ID (B1). Muốn chặt hơn thì ký từ trong ra ngoài, nhưng không bắt buộc. | loi |
| `phat-hanh.sh:53` | Sau `codesign --verify --deep`, kiểm thêm: `codesign -d -r-` chứa `certificate leaf = H"<sha1 ghim>"` và không chứa `cdhash`; `TeamIdentifier=not set`. Bản ad-hoc hoặc ký bằng chứng chỉ lạ thì dừng. Ghim vân tay SHA-1 công khai trong repo (vd `app/ky-chung-chi.sha1`, giống `app/capnhat.pub`). Nếu chạy qua SSH (nhánh `uname != Darwin`, `:21-26`), login keychain có thể khoá và codesign báo `errSecInternalComponent`: cần thông báo rõ. | loi |
| `tests/bat_bien.py` | Thêm ca cố định ba điều: bản phát hành không dùng `-s -` khi thiếu identity, `phat-hanh.sh` kiểm leaf, không có `--options runtime`. | loi (test đơn vị) |
| `tests/e2e_capnhat_mang.sh` (hoặc e2e mới) | Ca A ad-hoc → B chứng chỉ → B2 (AC-628). | loi |
| `--fork` (`build-app.sh:69-79`) | Fork xoá `SUFeedURL` (`:71`), nên hiện KHÔNG Check for Updates được. Phép thử «trên jig-fork» không dùng fork thật được, phải dùng hạ tầng `--kiem` (mục 4). Ký fork: theo Q-4. | loi |
| `app/Read-first.txt` | Gatekeeper vẫn chặn lần đầu (không notarize). Có thể bỏ câu «not signed by Apple»; nội dung giữ nguyên ý. | loi |
| `docs/stack.md:10` | Thêm vào hàng App: «ký bằng chứng chỉ tự ký cố định (codesign, security), không notarize». | ngoài phần của tôi (Authority/lead) |
| `CONTRIBUTING.md` §5 (dòng 47-75 ở v2.2.0) | Thêm: tạo chứng chỉ, sao lưu .p12, khôi phục, kiểm `find-identity`, và câu «mất chứng chỉ = mất TCC một lần, không mất đường cập nhật». | ngoài phần của tôi |
| `CHANGELOG.md` | Lưu ý bản chuyển: cấp lại Full Disk Access / Documents / Downloads một lần cuối; Keychain có thể vẫn hỏi (tuỳ kết quả AC-628). | ngoài phần của tôi |

**Stack:** không thêm thư viện. Chỉ dùng `codesign` và `security` (có sẵn trên macOS) và `openssl` của brew (đã dùng trong `tests/e2e_capnhat*.sh`). `docs/stack.md` chỉ cần thêm một câu mô tả, không phải đổi stack.

## 4. Phép thử (AC-628): hạ tầng đã có

- **`tests/e2e_capnhat_mang.sh` (v2.2.0).** Đây là đúng đường Check for Updates qua mạng tới feed cục bộ:
  - khoá EdDSA thử dùng một lần (`k1`, openssl);
  - bản `--kiem` có `JIG_PUB`, `JIG_FEED=http://127.0.0.1:8387/appcast.xml`, `JIG_ID=vn.classforme.jig.thu-mang`;
  - server `feed.py`; `SIGUSR2` bấm Check for Updates (`main.swift:1662-1666`, có ở mọi bản dựng);
  - cổng riêng 8386/8387/8388; giữ rồi trả lại `build/jig-fork.app`;
  - `trap don` dọn sạch.

  Không đụng Jig thật, /Applications hay khoá thật.
- **`tests/e2e_capnhat.sh`** đi đường .jigupdate, có `phat-hanh.sh --goi` để đóng gói bằng khoá thử.
- `mac.py` và appcast cho fork: KHÔNG có trong repo này (không có `tests/mac.py`, `.sas-jig/sword` không có gì về mac). Fork không có feed.
- **Đề xuất ca mới**, tên tạm `CA=410`, trong `e2e_capnhat_mang.sh`:
  1. Tạo keychain tạm có mật khẩu ngẫu nhiên trong `$X` (`security create-keychain`).
  2. Sinh chứng chỉ thử bằng openssl: CN `Jig Test Signing <ngẫu nhiên>`, KHÔNG có OU, `keyUsage=digitalSignature`, `extendedKeyUsage=codeSigning`. Xuất p12 kèm `-legacy` (security của macOS không đọc được p12 mặc định của OpenSSL 3).
  3. `security import -T /usr/bin/codesign`, rồi `set-key-partition-list -S apple-tool:,apple:,codesign:`.
  4. Dựng ba bản:
     - A: `--kiem`, ad-hoc, dựng từ worktree của `refs/tags/v2.2.0` (đúng mã đã phát hành, có SUVerifyUpdateBeforeExtraction và Sparkle 2.10.1);
     - B (so 200): `--kiem`, `JIG_KY=<CN thử>`, `JIG_KY_KEYCHAIN=<keychain tạm>`;
     - B2 (so 300): như B.
  5. Chạy A rồi đưa feed B và gửi SIGUSR2. Đạt khi `so=200`, DR chứa `certificate leaf`, `TeamIdentifier=not set`.
  6. Chạy B rồi đưa feed B2 và gửi SIGUSR2. Đạt khi `so=300` (đúng chỗ B1 làm hỏng). Thêm `codesign -v -R="<DR của B>" B2` qua. Đây là điều kiện để TCC giữ quyền.
  7. Ca âm: B2 ký đúng chứng chỉ nhưng zip ký khoá EdDSA `k2` → `^LOI`, so vẫn 200.
  8. `trap` xoá keychain tạm (`security delete-keychain`) và chứng chỉ.
  - Bẫy: codesign có ký được với chứng chỉ chưa tin cậy không? Tôi tin là được. Nếu không, phải `add-trusted-cert` vào keychain tạm, và việc đó có thể mở hộp thoại mật khẩu. Đo ở bước đầu.
- **Phần tay** (`tests/thu_tay.sh` với `JIG_HIEN=1`). FDA không cấp được bằng script, và `tccutil` chỉ reset được. Các bước:
  1. Cấp FDA cho B (bundle id thử).
  2. Lên B2 rồi đọc cookie Chrome (FDA còn thì không ra `chrome-bi-chan`).
  3. Đo Keychain: B bấm Always Allow cho Chrome Safe Storage; lên B2; xem có hỏi lại không. Đây là câu partition ở mục 2.
  4. Xong thì gỡ mục FDA thử, và xoá B/B2 khỏi ACL của Chrome Safe Storage (cho người dùng tự làm).
- Gợi ý: muốn chạy trên jig-fork thật thì phải thêm `SUFeedURL` thử cho fork. Không nên làm: hạ tầng `--kiem` đã tách bundle id, cổng và dữ liệu như fork.

## 5. AC đề xuất (sửa lại)

| AC | Nội dung | Falsifier | Cỡ |
|---|---|---|---|
| AC-625 | Bản ad-hoc (mã v2.2.0, Sparkle 2.10.1, SUVerifyUpdateBeforeExtraction) nhận bản ký chứng chỉ tự ký cùng khoá EdDSA, qua Check for Updates. KHÔNG sửa lớp kiểm, KHÔNG cần bản chuyển tiếp. Bằng chứng: mục 1 + ca AC-628 bước 5. | Ca A→B ra `^LOI`, hoặc `so` còn 100 sau 45 s; hoặc tìm thấy kiểm DR/cdhash/Team ID trong main.swift hay Sparkle ở nhánh đã kiểm trước. | S (chỉ XÉT, đã xong; chốt bằng AC-628) |
| AC-626 | `build-app.sh` ký bằng identity cố định (`JIG_KY`/`~/.config/jig/ky-ten`, tuỳ chọn `JIG_KY_KEYCHAIN`). Bản phát hành thiếu identity thì `exit≠0`, thông báo rõ, không rơi về ad-hoc. Không hardened runtime, không entitlements. App và mọi mã lồng (Sparkle.framework, Autoupdate, Updater.app, XPCServices) cùng leaf, `TeamIdentifier=not set`. `--kiem`/`--fork` mặc định ad-hoc. | `codesign -d -r-` cho `cdhash H"…"` khi đặt identity; bản phát hành dựng xong khi thiếu identity; `codesign -dv` của app hay Autoupdate có `TeamIdentifier=<X>` hoặc `flags=…runtime`; một mã lồng có Authority khác. | M |
| AC-627 | `phat-hanh.sh` dừng nếu `build/Jig.app` không mang `certificate leaf = H"<sha1 ghim trong repo>"`, mang `cdhash`, hay có Team ID. Kèm ca trong `tests/bat_bien.py`. | `phat-hanh.sh` đi qua với app ký `-s -` hoặc ký bằng chứng chỉ khác vân tay ghim. | S |
| AC-628 | e2e: (a) A ad-hoc từ tag v2.2.0 → B chứng chỉ thử qua feed cục bộ + SIGUSR2; (b) B → B2 cùng chứng chỉ; (c) zip ký EdDSA khác bị từ chối. Keychain và chứng chỉ thử tạm, dọn khi thoát. Phần tay: FDA còn sau B→B2; ghi kết quả Keychain Chrome Safe Storage. | (a) so≠200; (b) so≠300 hoặc `codesign -v -R=<DR B> B2` hỏng; (c) app cài bản k2; sau khi chạy còn keychain hay chứng chỉ thử; phần tay: FDA mất sau B→B2. | M (gần L nếu codesign đòi tin cậy chứng chỉ) |
| AC-629 | Tài liệu: `docs/stack.md`, CONTRIBUTING §5 (tạo, sao lưu .p12, khôi phục, kiểm), CHANGELOG (cấp quyền một lần cuối, Gatekeeper, Keychain theo kết quả AC-628), `app/Read-first.txt`. | Thiếu mục tạo/sao lưu/khôi phục; thiếu câu «mất chứng chỉ = mất quyền một lần, không mất cập nhật»; thiếu lưu ý cấp quyền lần cuối. | S |
| AC-367-bo (mới, chờ Q-7) | Chrome Safe Storage không hỏi lại sau mỗi bản. Chỉ mở nếu AC-628 đo được là vẫn hỏi. | Sau B→B2 vẫn có hộp thoại Keychain cho Chrome Safe Storage. | S–M, tuỳ cách chọn |

**Thứ tự đề xuất:** đo nhanh ngay đầu AC-628 bằng chứng chỉ thử (codesign với chứng chỉ chưa tin cậy; Team ID; partition Keychain) → AC-626 → AC-628 đủ → AC-627 → AC-629 → Authority tạo chứng chỉ thật → phát hành 2.2.2/2.3.0.

**Chạm lõi:** có. Mọi tệp chính (`build-app.sh`, `phat-hanh.sh`, `app/main.swift` nếu làm AC-367-bo, `app/Read-first.txt`) thuộc phần của tôi. Bản dựng đổi chữ ký thì mọi biên bản e2e của các màn phải dựng lại (`build-app.sh` vào `ma_nguon`).
**Chủ khác:** `docs/stack.md`, `CONTRIBUTING.md`, `CHANGELOG.md` không nằm trong danh sách của tôi. Không tra được chủ vì máy này không có `../shield/chu.py`; lead giao.
**Stack:** không đổi (codesign, security có sẵn; openssl đã dùng trong test).

## 6. Câu hỏi cho Authority (kèm đề xuất mặc định)

- **Q-1. Mac nào tạo và giữ chứng chỉ?** Mặc định: Mac phát hành hiện tại (nơi có `~/.config/jig/capnhat-ed25519.key`). Sao lưu `.p12` có mật khẩu cùng chỗ với khoá EdDSA.
- **Q-2. CN và hạn?** Mặc định: CN `Jig Self-Signed Code Signing`, KHÔNG có OU, O hay C (tránh Team ID, B1). RSA 2048 hoặc EC P-256. Hạn 20 năm. EKU codeSigning. Vân tay SHA-1 ghim trong repo.
- **Q-3. Keychain dùng khi dựng?** Mặc định: keychain riêng `~/Library/Keychains/jig-ky.keychain-db` có mật khẩu (không phải login), `set-key-partition-list` chỉ cho codesign. phat-hanh.sh mở khoá keychain này bằng mật khẩu nhập tay mỗi lần. Như vậy chạy qua SSH được và login keychain không dính.
- **Q-4. Fork?** Mặc định: ad-hoc như hiện tại. Có `JIG_KY` thì ký bằng cùng chứng chỉ (bundle id `vn.jig.fork` khác nên DR khác, TCC tách riêng). Không bắt máy dev nào cũng phải có chứng chỉ.
- **Q-5. CI?** Mặc định: CI KHÔNG ký (`release.yml` chỉ tạo nháp). Khoá riêng không lên GitHub.
- **Q-6. Số bản?** 2.2.2 (bản vá, chỉ đổi ký) hay 2.3.0? Mặc định: 2.2.2, vì người dùng chỉ thấy khác ở chỗ cấp quyền lần cuối.
- **Q-7. Nếu AC-628 cho thấy Chrome Safe Storage vẫn hỏi sau mỗi bản (partition `cdhash`)?** Chọn một:
  - (a) chấp nhận: mỗi bản người dùng bấm Allow một lần (mặc định đề xuất);
  - (b) đọc khoá qua `/usr/bin/security` giống token. Khi đó người dùng Always Allow cho `security`, nhưng mọi tiến trình gọi `security` cũng đọc được khoá Chrome. Đây là nới an ninh, không khuyên;
  - (c) mua Apple Developer ID. Ngoài phạm vi PRD.

# XÉT PRD: Check for Updates… qua GitHub Releases (jig-svc-loi, 2026-12-09)

Đối chiếu trên worktree `jig-app-cap-nhat`, nhánh `feat/cap-nhat-github`, 7f9388d. Chỉ đọc mã, không sửa gì.

## 0. Kết luận ngắn
- PRD đi đúng hướng. D-90 và D-91 làm được bằng Sparkle 2.10.1 đã có (`build-app.sh:11`), không đổi stack.
- Có **4 lỗ phải vá trước khi lập Plan**:
  1. `.jigupdate` phải giữ appcast URL tương đối. Phải có **hai appcast**: xem §3.1.
  2. `feed` của delegate không được xoá sau khi cài từ tệp. Nút mới sẽ gọi vào cổng 127.0.0.1 đã chết: xem §3.2.
  3. Falsifier của AC-401 (sha256 cả cây `~/.config/fa-cau`) luôn đỏ, vì cầu tạo lại `cau-app.khoa` mỗi lần khởi động: xem §1, AC-401.
  4. Không có e2e nào chạm được GitHub thật trước khi có **hai** Release mang tính năng này. Mọi bằng chứng Mac phải dùng feed giả cục bộ: xem §4.
- **Một chủ: gần đúng.** `CONTRIBUTING.md`, `CHANGELOG.md`, `SECURITY.md` và `.github/workflows/release.yml` đang **MỒ CÔI** (`chu.py ai` báo vậy), không thuộc ai. Lead cần gán các tệp này trước AC-405: xem §5.

## 1. Đối chiếu từng AC

### AC-400 (FR-250, D-91): menu, Info.plist, không kiểm nền

**Hiện trạng**
- `build-app.sh:54` đã có `SUPublicEDKey`, `SUEnableAutomaticChecks=false` và `SUVerifyUpdateBeforeExtraction=true`. Chưa có `SUFeedURL`.
- Menu chỉ có «Install Update from File…» (`app/main.swift:1559`).
- Updater chỉ được khởi lúc người dùng cài từ tệp:
  - `SPUStandardUpdaterController(startingUpdater: false…)` ở `main.swift:156`;
  - `batDau()` ở `:158`, chỉ được gọi từ `mo()` ở `:193`.

  Đây là bảo đảm cấu trúc mạnh nhất cho D-91: Sparkle chưa khởi thì không thể gọi mạng. Bất biến mới phải giữ nó.
- Bất biến ac37 cấm `SUFeedURL` (`tests/bat_bien.py:44`) và đòi `('127.0.0.1',0)` (`:46`). Đổi ac37 là bắt buộc. Nên tách phần mới thành `ac400` và để ac37 chỉ còn phần cài từ tệp.

**Falsifier tĩnh: đo được trên .203 và CI** (`make check` chạy `bat_bien.py`, `Makefile:24`). Đỏ khi:
- thiếu `SUFeedURL` hoặc URL khác D-90;
- thiếu `SUEnableAutomaticChecks=false`;
- mất `startingUpdater: false`;
- có `checkForUpdatesInBackground`, `automaticallyChecksForUpdates = true` hay `automaticallyDownloadsUpdates`;
- menu không có «Check for Updates…» nằm ngay cạnh mục «Install Update from File…» (cùng danh sách ở `main.swift:1559`).

**Cần thêm vào D-91 và falsifier**
- `<key>SUAllowsAutomaticUpdates</key><false/>`.
  - Lý do: hộp «có bản mới» chuẩn của Sparkle có ô «Automatically download and install updates in the future». Người dùng tick ô này thì Sparkle ghi UserDefaults và có thể bật kiểm nền, đi vòng qua Info.plist.
  - Hành vi chính xác của ô này với 2.10.1 cần kiểm trên Mac.
- URL feed ở bản phát hành phải **viết cứng**. Chỉ nhánh `--kiem` mới được đổi feed, giống cách `PUB` và `ID` chỉ đổi trong `--kiem` (`build-app.sh:8`).
  - Falsifier: một biến môi trường đổi được feed của bản không `--kiem` thì sai.
- Bản `--fork` (`build-app.sh:70-79`) phải xoá `SUFeedURL`, như đã xoá `CFBundleDocumentTypes` ở `:72`. Nếu không, jig-fork sẽ đọc appcast của Jig thật.

**Falsifier «chờ 5 phút, log mạng có github.com thì sai»: yếu, khó đo**
- Mac dùng chung không có sẵn bộ bắt gói theo tiến trình.
- Sparkle có bật kiểm nền thì lần kiểm đầu cũng thường không rơi vào 5 phút đầu, nên test vẫn có thể xanh dù đã sai.

Đề xuất thay bằng hai thứ:
- bản `--kiem` có feed trỏ server cục bộ ghi lại mọi request. Trước khi kích, server phải nhận 0 request; sau khi kích, đúng 1 lượt;
- `ghiKiem("KHOI-DONG")` trong `batDau()`. Dòng này xuất hiện trước khi kích thì sai.

Cả hai **chỉ đo trên Mac**.

### AC-401 (FR-250, FR-251): cài bản mới, giữ dữ liệu

**Luồng dừng cầu khi cài: đúng như PRD nói, kèm hai lưu ý**
1. Sparkle gọi `NSApp.terminate`, nên đi qua `applicationShouldTerminate` (`main.swift:1414-1444`). Còn terminal, cổng chuyển tiếp hay tệp chưa lưu thì Jig hỏi «Quit Jig?».
   - Người dùng chọn Stay thì Sparkle hoãn cài tới lần thoát sau. Đây là hành vi đúng nhưng PRD chưa ghi.
   - Đồng ý thì `applicationWillTerminate` (`:1446-1451`) gọi `capNhat.don()`, báo quên mã, `terminate()` cầu con rồi `waitUntilExit()`, nên cổng 8301 được nhả trước khi bản mới mở.
2. Có trường hợp cầu **không phải con** của app: app trước văng, còn sót cầu mồ côi.
   - `kiemCau` (`main.swift:1331-1338`) sẽ nối bản app mới vào **cầu cũ chạy mã cũ**.
   - `/phien-ban` chỉ trả `{"ung_dung":"cfm-devops"}` (`cau/core.py:57`), không có số bản nên app không phát hiện được.
   - Lỗi này đã có sẵn với `.jigupdate`, không phải lỗi mới. Có thể đưa vào AC tuỳ chọn (§4, AC-406). Authority quyết.

**Falsifier hiện tại sai**
- Cầu tạo lại `~/.config/fa-cau/cau-app.khoa` mỗi lần khởi động (`cau/codes.py:18-33`). `ssh/` chứa socket ControlMaster (`cau/config.py:80`). Vì vậy sha256 cả cây luôn khác sau khi mở lại.
- Sửa thành:
  - gieo tệp mẫu vào các tệp dữ liệu của bản `--kiem`: `ma.json`, `to-chuc.json`, `setup.json`, `api.json`, `DEVOPS_TOOL_HOME/…` (các biến `CAU_*_TEP`, cùng cách `tests/e2e_capnhat.sh:23` đặt `kiem-env.txt`);
  - gieo một mục Keychain thử ở service riêng (`JIG_KEYCHAIN_SERVICE`);
  - so sha256 **từng tệp đã gieo** và tên mục Keychain trước và sau. Loại trừ có tên: `cau-app.khoa`, `ssh/`.
  - Hoặc làm đối chứng: thoát rồi mở lại thường, ghi tập tệp đổi; tập tệp đổi sau khi cập nhật không được lớn hơn tập đó.
- Danh sách dữ liệu ở §2 PRD thiếu `~/Library/WebKit/vn.classforme.jig` (localStorage của trang) và `~/Library/HTTPStorages/vn.classforme.jig`. Cả hai giữ nguyên vì bundle id không đổi, nên chỉ cần ghi vào §2.

**Đo ở đâu:** chỉ đo được trên Mac.
- Dùng khuôn của `tests/e2e_capnhat.sh`: bundle id riêng, cổng 8361, khoá dùng một lần, `DriverThu` ghi `THAY`, `SAN-SANG`, `CHAY so=`.
- **Không đo được với GitHub thật** cho tới khi có hai Release cùng mang tính năng: bản đầu chỉ chứng minh được «up to date».

### AC-402 (FR-250): zip sửa hay chữ ký sai thì từ chối
- Kiểm chữ ký là cùng một mã của Sparkle, dù feed là 127.0.0.1 hay https. `SUVerifyUpdateBeforeExtraction` đã bật (`build-app.sh:54`).
- `tests/e2e_capnhat.sh:39-42` đã chứng minh hai ca KHAC (khoá khác) và SUA (sửa mã trong zip) cho đường tệp.
- Với đường mạng, chỉ cần chạy lại hai ca đó qua feed `--kiem` có enclosure URL **tuyệt đối** (http://127.0.0.1:cổng/Jig-X.zip). Gộp vào cùng script với AC-401 và AC-403.
- **Chỉ đo trên Mac.** Falsifier đo được.

### AC-403 (FR-252): lỗi mạng
- `SPUStandardUpdaterController` (`main.swift:156`) có sẵn hộp «Update Error!», một câu, nút OK. Kiểm appcast chạy bất đồng bộ nên app không treo. Bản `--kiem` thì `DriverThu.showUpdaterError` ghi `LOI <mã>` (`main.swift:134`).
- **«Tắt mạng» không làm được** trên Mac dùng chung. Thay bằng feed `--kiem` trỏ vào ba chỗ:
  - (a) cổng đóng;
  - (b) server trả 404;
  - (c) server nhận kết nối nhưng không trả lời.
- **Mốc 30 s chưa chắc đúng cho ca (c).** Hạn chờ của Sparkle khi tải appcast chưa được đo, và Jig không có API công khai để chỉnh. Đề xuất:
  - (a) và (b): có `LOI` trong 30 s;
  - (c): trong lúc chờ, `/` và `/phien-ban` vẫn trả 200, và `LOI` tới trong thời gian đo được (ghi số đo vào biên nhận).
- **Chỉ đo trên Mac.**

### AC-404 (FR-253): phat-hanh.sh ra appcast GitHub
- Hiện trạng:
  - `goi()` (`phat-hanh.sh:13-25`) ghi `enclosure url="Jig-$PB.zip"` tương đối (`:20`), `sparkle:version=$SO` lấy từ `CFBundleVersion` (`:16,19`);
  - nhét appcast và zip vào `.jigupdate` (`:24`);
  - zip, `.jigupdate` và DMG nằm ở `~/Downloads`, chặn trùng `.jigupdate` (`:29`). Zip **không** ra ngoài.
- **«Khô trên .203» hiện không làm được:**
  - `goi()` dùng `PlistBuddy`, `ditto`, `stat -f` và `sign_update`, đều chỉ có trên Mac;
  - trên Linux, `phat-hanh.sh:7-11` rsync rồi chạy qua ssh lên Mac.
- Muốn có phần đo trên .203 thì tách phần sinh XML thành một chế độ thuần, ví dụ `phat-hanh.sh --appcast <bản> <số> <độ dài> <chữ ký> <url>`, chỉ dùng bash. Khi đó:
  - **.203 và CI** đo được: XML hợp lệ, URL đúng khuôn `https://github.com/hphuong219/jig-app/releases/download/vX.Y.Z/Jig-X.Y.Z.zip`, tag khớp bản, có `sparkle:edSignature` và `length`;
  - **Mac** đo được: `sparkle:version` bằng `CFBundleVersion` trong zip thật, và `sign_update --verify` qua với `app/capnhat.pub`.
- Falsifier trong PRD đo được nếu chia hai phần như trên.

### AC-405 (FR-253): tài liệu
- Đo tĩnh được trên .203: grep `CONTRIBUTING.md` §5 (`:47-67`, lệnh upload cũ ở `:63`).
- **Thiếu** trong AC:
  - `app/Read-first.txt:23-26` đang ghi «Jig does not check for updates by itself and does not use the network for this». Câu này sẽ sai, mà tệp nằm trong DMG;
  - `SECURITY.md:15` chỉ nhắc `.jigupdate`.

  Cả hai phải vào AC-405.
- **Câu «≤ 2.1.1 cài DMG một lần» chưa đủ.**
  - 2.1.2 có khoá mới nhưng **không có mục menu và không có SUFeedURL**. Máy 2.1.2 cũng phải cài một lần bản đầu tiên có nút, bằng `.jigupdate` (cùng khoá, cài được) hoặc DMG.
  - ≤ 2.1.1 thì phải dùng DMG.
  - Từ bản đó trở đi mới bấm nút được.

## 2. Ba câu hỏi mở (§7)

**1. Hộp «up to date» và hộp lỗi: dùng UI chuẩn của Sparkle.**
- Bản phát hành đã dùng `SPUStandardUpdaterController` (`main.swift:155-158`), và đường cài từ tệp đang dùng chính bộ UI này.
- Hộp chuẩn:
  - không có bản mới: «You're up-to-date!», kèm «Jig X.Y.Z is currently the newest version available.»;
  - lỗi: «Update Error!», một câu, nút OK.
- Hệ quả: chuỗi «Jig X.Y.Z is up to date.» ở FR-250 **không khớp nguyên văn**. Sửa FR-250 thành «hộp báo nói đang ở bản mới nhất, có số X.Y.Z».
- Viết hộp riêng thì phải dựng một `SPUUserDriver` đầy đủ, tức là thêm khoảng 18 hàm như `DriverThu` (`:125-142`), cho bản thật. Cỡ tăng lên M+ mà không có lợi gì.

**2. `SUPublicEDKey`: không cần khoá mới.**
- `build-app.sh:7` đọc `PUB=$(<app/capnhat.pub)` rồi ghi vào `SUPublicEDKey` (`:54`).
- Khoá đã đổi ở 7d4e160 (2.1.2).
- `phat-hanh.sh:28` từ chối dựng nếu `~/.config/jig/capnhat-ed25519.pub` trên Mac khác `app/capnhat.pub`. Vì vậy chuyện khoá khớp được kiểm tự động mỗi lần phát hành.
- Từ .203 không đọc được tệp khoá trên Mac. Kiểm chứng duy nhất là `phat-hanh.sh` chạy qua dòng 28.
- ac37 vẫn giữ kiểm «32 byte base64» (`bat_bien.py:42`).

**3. Feed 127.0.0.1 tạm: vẫn cần, giữ nguyên.**
- Sparkle không đọc appcast qua `file://` (ghi chú ở `main.swift:145`). Đường tệp chạy được và đã có e2e (`tests/e2e_capnhat.sh`).
- Hai đường cùng một updater: delegate `feedURLString` (`:161`) trả `feed`.
  - Bấm Check thì `feed = nil`, Sparkle tự dùng `SUFeedURL` trong Info.plist.
  - Cài từ tệp thì trả URL 127.0.0.1.
- Sửa bắt buộc: `don()` (`:165-170`) phải đặt `feed = nil`. Hiện `feed` gán ở `:193` và không bao giờ được xoá. Sau một lần cài tệp bị từ chối hay «không có bản mới», bấm Check sẽ gọi vào cổng đã đóng.
- Thêm chặn chéo:
  - Check khi đang cài tệp (`phucVu != nil`), hoặc mở tệp khi Sparkle đang có phiên (`updater.sessionInProgress`), thì báo và không chạy;
  - mục menu tắt theo `updater.canCheckForUpdates`.

## 3. PRD còn thiếu hoặc sai

1. **Hai appcast (FR-253).**
   - Appcast trong `.jigupdate` phải giữ URL **tương đối**. Nếu dùng URL GitHub tuyệt đối thì:
     - cài từ tệp sẽ đi tải từ GitHub;
     - trước khi Publish thì hỏng;
     - phá «không gọi mạng» của đường tệp;
     - `tests/e2e_capnhat.sh` (gọi `phat-hanh.sh --goi`, `:14`) sẽ đỏ.
   - Appcast tuyệt đối chỉ dành cho GitHub. Cả hai ký **cùng một** zip.
   - Ghi ra thư mục riêng, ví dụ `~/Downloads/Jig-X.Y.Z-github/{appcast.xml,Jig-X.Y.Z.zip}`, vì tên `appcast.xml` cố định và lần sau sẽ đè.
   - Sửa lệnh in sẵn cho khớp đường đó.
2. **Xoá `feed` trong `don()`.** Đã nêu ở §2, câu 3. PRD chưa có.
3. **Thứ tự `sparkle:version`.** `CFBundleVersion` là dấu thời gian lúc dựng (`build-app.sh:9`), không phải SemVer.
   - Bản vá `hotfix/X.Y.Z+1` dựng **sau** một bản MINOR mới hơn sẽ có số lớn hơn.
   - Nếu Release đó được đặt «Latest», máy đang chạy bản mới hơn sẽ bị «cập nhật» xuống.
   - CONTRIBUTING phải ghi: chỉ bản SemVer cao nhất được «Set as latest». Hotfix dòng cũ thì bỏ tick, hoặc không đính `appcast.xml`.
4. **Ghi chú phát hành trong hộp Sparkle.**
   - FR-250 hứa hộp có «ghi chú», nhưng appcast hiện không có `<description>` (`phat-hanh.sh:18-20`), nên hộp sẽ không có ghi chú.
   - Cần sinh `<description>` từ mục CHANGELOG tương ứng, dùng cùng awk như `release.yml:24-29` và thoát ký tự HTML.
   - Không dùng `releaseNotesLink` tới trang GitHub: nó sẽ hiện cả trang web.
5. **Bản `--fork`** phải xoá `SUFeedURL`. Đã nêu ở AC-400.
6. **Quyền ghi /Applications.**
   - Jig.app do người dùng kéo vào nên thuộc người dùng. Sparkle 2 không sandbox thay được trực tiếp. Thư mục không ghi được thì Sparkle hỏi mật khẩu quản trị.
   - Chạy thẳng từ DMG (ổ chỉ đọc) hay bị App Translocation thì Sparkle báo lỗi.
   - Ghi hai hành vi này vào FR-252, không cần AC riêng. `Read-first.txt` đã bảo kéo vào Applications.
7. **Tên tệp zip.** Không cần đổi: `Jig-$PB.zip` (`phat-hanh.sh:16`) đã đúng khuôn `Jig-X.Y.Z.zip` của D-90. DMG giữ tên cũ.
8. **«Latest» của GitHub.**
   - `releases/latest/download/appcast.xml` bỏ qua bản nháp và pre-release. Như vậy là đúng.
   - Nhưng nếu ai Publish một Release thiếu `appcast.xml`, mọi máy sẽ nhận 404, rơi vào FR-252 và kẹt ở đó cho tới khi có Release sau.
   - CONTRIBUTING bước «kiểm đủ tệp trước Publish» phải liệt kê 4 tệp.
   - `release.yml` **không bắt buộc sửa**: nó chỉ tạo nháp, khớp D-90. Có thể thêm một dòng ghi chú ở đầu tệp.
9. **Bẫy kiểm nền qua UserDefaults.** Thêm `SUAllowsAutomaticUpdates=false`, như đã nêu ở AC-400.
10. **AC-37 đang có** (`.shield/units.toml:345-351`, falsifier «app tự gọi mạng tìm bản mới») phải đổi chữ: «tự gọi mạng **khi chưa bấm**». Không thì nó mâu thuẫn với D-91.

## 4. Đề xuất chia AC (thứ tự)

| Thứ tự | AC | Nội dung | Cỡ | Chứng minh |
|---|---|---|---|---|
| 1 | AC-400 | Info.plist: `SUFeedURL` cứng, chỉ `--kiem` đổi được; `SUAllowsAutomaticUpdates=false`; `--fork` xoá feed. Mục menu «Check for Updates…». `don()` xoá `feed`, chặn chéo hai đường. `bat_bien.py`: ac37 bỏ cấm SUFeedURL, thêm ac400 | S | .203 và CI (tĩnh) |
| 2 | AC-404 | `phat-hanh.sh`: thêm chế độ `--appcast` thuần; ra thư mục `-github` gồm appcast tuyệt đối có `<description>` và zip; `.jigupdate` giữ appcast tương đối; in lệnh `gh release upload` | S | .203 (XML, URL, tag). Mac (version khớp, `sign_update --verify`) |
| 3 | AC-401, AC-402, AC-403 | Một script e2e Mac mới, ví dụ `tests/e2e_capnhat_mang.sh`, theo khuôn `e2e_capnhat.sh`. Bản `--kiem` có `JIG_FEED`, kích Check bằng SIGUSR2 trong `#if KIEM` (như SIGUSR1 ở `main.swift:1589-1594`), server feed cục bộ đếm request. Các ca: 0 request trước khi kích; cài bản mới và giữ dữ liệu đã gieo; zip sửa hay khoá khác bị từ chối; cổng đóng, 404, treo | M | **Chỉ Mac** |
| 4 | AC-405 | CONTRIBUTING §5, Read-first.txt UPDATING, SECURITY.md:15, mục CHANGELOG có câu về ≤ 2.1.1 và 2.1.2 | S | .203 (tĩnh) |
| 5 (tuỳ chọn) | AC-406 | `/phien-ban` trả số bản; app mới gặp cầu mồ côi khác bản thì hỏi gỡ, như `hoiGoCu` | S | .203 (route) và Mac |

- Ba AC 401–403 có thể giữ là ba đơn vị riêng, cùng một `receipt_cmd` chạy một script với tham số chọn ca. Không cần tách thành ba script.
- Bằng chứng với GitHub thật chỉ có sau khi phát hành bản thứ hai mang tính năng. Ghi nó thành bước nghiệm thu tay sau phát hành, không đặt làm cổng của AC.

## 5. Xác nhận ba điều
- **Chỉ một chủ: đúng với mã, chưa đúng với tài liệu.**
  - Mã của tôi: `app/main.swift`, `build-app.sh`, `phat-hanh.sh`, `app/Read-first.txt`, `cau/core.py` (AC-406). `tests/**` không cần chủ.
  - Mồ côi theo `chu.py ai`: `CONTRIBUTING.md`, `CHANGELOG.md`, `SECURITY.md`, `.github/workflows/release.yml`.
  - Lead cần gán các tệp này cho jig-svc-loi trong `.shield/chu.toml` (chạy `chu.py sinh` sau khi gán), hoặc tự sửa trong AC-405. Đây không phải tệp của chủ khác.
- **Không chạm chủ khác: đúng.**
  - `cau/codes.py` (setup) chỉ được đọc để hiểu `cau-app.khoa`, không sửa.
  - Không đổi route của màn nào. AC-406 đổi `/phien-ban`, route thuộc lõi.
- **Không đổi stack: đúng.**
  - Sparkle 2.10.1 đã có trong `docs/stack.md:10`.
  - `gh` là công cụ của người giữ repo, đã có trong CONTRIBUTING, không vào app.
  - Test chỉ dùng bash, python3, openssl và PlistBuddy, như `e2e_capnhat.sh`.

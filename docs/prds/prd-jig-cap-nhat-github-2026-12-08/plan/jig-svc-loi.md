# Plan của jig-svc-loi: Check for Updates… qua GitHub Releases (AC-400..AC-406)

Lập ngày 2026-12-10 trên worktree `jig-app-cap-nhat`, nhánh `feat/cap-nhat-github`, HEAD 7f9388d. Chỉ đọc mã, chưa sửa gì.
Số dòng dưới đây là số dòng ở 7f9388d. AC làm trước có thể đẩy lệch số dòng của AC sau.

## 0. Tóm tắt

| AC | Tệp chính | Test receipt (.203) | e2e Mac | Phụ thuộc | Cỡ |
|---|---|---|---|---|---|
| AC-400 | `build-app.sh:7,57,68`; `app/main.swift:147-196,1072,1559,1589-1595` | `tests/bat_bien.py` (ac400 mới, sửa ac37) | ca «không gọi mạng khi chưa bấm» và Info.plist bản phát hành, `--fork` trong `tests/e2e_capnhat_mang.sh` | không | S |
| AC-404 | `phat-hanh.sh:4-36` | `tests/capnhat_appcast.py` (mới) | ca «hai appcast cùng chữ ký, version khớp zip» trong `tests/e2e_capnhat_mang.sh` | không (làm song song được với AC-400, khác tệp) | S |
| AC-406 | `cau/core.py:57`; `app/main.swift:1331-1371` | `tests/phien_ban.py` (mới) + `tests/bat_bien.py` (ac406) | ca «cầu mồ côi khác bản» trong `tests/e2e_capnhat_mang.sh` | sau AC-400 (cùng `main.swift`, tránh xung đột) | S |
| AC-401 | `tests/e2e_capnhat_mang.sh` (mới) | `tests/bat_bien.py` (ac401: móc KIEM, kịch bản có đủ ca) | **có**: cài bản mới, giữ dữ liệu | AC-400, AC-404, AC-406 | M |
| AC-402 | như AC-401 | `tests/bat_bien.py` (ac402) | **có**: zip sửa, khoá khác | AC-401 (cùng kịch bản) | S |
| AC-403 | như AC-401 | `tests/bat_bien.py` (ac403) | **có**: cổng đóng, 404, treo | AC-401 (cùng kịch bản) | S |
| AC-405 | `CONTRIBUTING.md:47-67`, `app/Read-first.txt:23-26`, `SECURITY.md:15`, `CHANGELOG.md:7`, `.github/workflows/release.yml:1-3` | `tests/bat_bien.py` (ac405) | không | AC-404 (tài liệu ghi đúng lệnh và đường ra cuối cùng) | S |

**Đổi stack: KHÔNG.**
- Sparkle 2.10.1 đã có: ghim ở `build-app.sh:11` (SHA-256), `docs/stack.md:10` ghi «Sparkle để cập nhật». Không nâng bản, không thêm framework.
- `SPUStandardUpdaterController` đã dùng ở `main.swift:156`.
- `gh` chỉ là công cụ của người giữ repo, đã có trong `CONTRIBUTING.md:63`. Không vào app.
- `lsof` (AC-406) là công cụ có sẵn của macOS (`/usr/sbin/lsof`), e2e đã dùng (`tests/e2e_ma_nho.sh:94,156`).
- Test chỉ dùng bash, python3 thư viện chuẩn, openssl, PlistBuddy, như `tests/e2e_capnhat.sh`.

**`docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`: KHÔNG cần khai thêm.**
- `/phien-ban` đã có trong `MAC_GET` (`tests/pham_vi.py:457`). AC-406 giữ nguyên đường, chỉ thêm trường vào JSON.
- AC-406 đọc số bản ở cầu bằng hằng viết hoa (`config.APP_SO = os.environ.get("JIG_SO", "")`) hoặc đọc env ngay trong hàm. Cả hai đều không phải «bộ nhớ sửa được ở cấp module» theo `tests/pham_vi.py:189` (hằng viết hoa được miễn). Không mở luồng, không mở tiến trình con nào ở `cau/`.
- Phần Swift không nằm trong quét của `pham_vi.py`.
- Phiên LÀM AC-406 vẫn chạy `python3 tests/pham_vi.py` một lần. Đỏ ở dòng AC-201 thì đã lỡ thêm biến module: sửa mã, đừng thêm dòng vào bảng.

**Thứ tự làm:** AC-400 → AC-404 → AC-406 → AC-401 (viết kịch bản, gồm cả ca của 402, 403) → AC-402, AC-403 (chỉ chốt receipt) → **một lượt e2e trên Mac** → AC-405.
- Lý do gom e2e vào cuối: biên bản e2e hết hiệu lực khi tệp trong scope đổi (`mac.py ly_do_e2e`). AC-401..403 có `app/main.swift` trong scope. Chạy e2e trước khi AC-406 xong thì AC-406 sửa `main.swift` sẽ làm mất biên bản.
- `sj_dau.py` tính e2e cho mọi `tests/e2e_*` có nhắc mã AC (`.sas-jig/sword/sj_dau.py:125-127`). `tests/e2e_capnhat_mang.sh` nhắc AC-400, AC-401, AC-402, AC-403, AC-404, AC-406, nên một biên bản xanh phủ sáu AC.
- **Phiên LÀM chỉ viết kịch bản e2e, không chạy.** Một phiên khác (do jig-lead gọi) chạy `python3 .sas-jig/shield/mac.py e2e tests/e2e_capnhat_mang.sh` ở nền. Không chạy song song với `deploy.sh`, `phat-hanh.sh` hay e2e khác, vì cùng rsync vào `~/cfm-devops-console` trên Mac.

---

## AC-400 (FR-250, D-91): menu, Info.plist, không kiểm nền. Cỡ S

### Sửa
- `build-app.sh:7`: thêm `FEED=https://github.com/hphuong219/jig-app/releases/latest/download/appcast.xml`, viết cứng.
  - Chỉ trong nhánh `--kiem` mới được `FEED=${JIG_FEED:-$FEED}`, giống `PUB` và `ID`. Bản phát hành không có đường nào đổi feed bằng biến môi trường.
- `build-app.sh:57`: thêm `<key>SUFeedURL</key><string>$FEED</string>` và `<key>SUAllowsAutomaticUpdates</key><false/>`. Giữ `SUEnableAutomaticChecks=false` và `SUVerifyUpdateBeforeExtraction=true`.
- `build-app.sh:68` (nhánh `--fork`): thêm `-c "Delete :SUFeedURL"` vào lệnh PlistBuddy. jig-fork không đọc appcast của Jig thật.
- `app/main.swift:147-196` (lớp `CapNhat`):
  - `don()` (`:165-170`) thêm `feed = nil`.
  - Thêm `func kiemMang()`:
    - `phucVu != nil` (đang cài từ tệp) thì báo «An update is already being installed.» và không chạy;
    - còn lại: `feed = nil`, `if !daChay { batDau(); daChay = true }`, rồi `updater.checkForUpdates()`.
    - `feed = nil` làm delegate `feedURLString` (`:161`) trả nil, nên Sparkle dùng `SUFeedURL` trong Info.plist.
  - `mo()` (`:172-174`): thêm chặn chéo. `daChay && updater.sessionInProgress` thì báo và không mở tệp.
- `app/main.swift:1072`: thêm `@objc func kiemCapNhat(_:)` gọi `capNhat.kiemMang()`.
  - Mục menu tắt khi `capNhat.phucVu != nil`, hoặc khi `capNhat.daChay && !capNhat.updater.canCheckForUpdates`.
  - Làm bằng `validateMenuItem` (`NSMenuItemValidation`) trên `App`. Hiện `App` chưa có `validateMenuItem` (rg không thấy), nên thêm mới không đụng mục nào khác: các mục khác trả `true`.
- `app/main.swift:1559`: thêm `("Check for Updates…", #selector(App.kiemCapNhat(_:)), "")` ngay sau «Install Update from File…».
- `app/main.swift:1589-1595` (`#if KIEM`): thêm SIGUSR2 → `NSApp.perform(#selector(App.kiemCapNhat(_:)))`. e2e kích **đúng hàm của mục menu**, không có đường riêng cho test.
  - Viết theo khuôn SIGUSR1 sẵn có: gọi từ hẹn giờ run loop, không gọi từ khối main.
  - Không đọc biến `CFM_*` ngoài `#if KIEM`, để AD-3 (`tests/bat_bien.py:26-36`) giữ xanh.

### Test receipt: `tests/bat_bien.py` (tệp test chung, mồ côi)
- **Thêm `ac400()`, khoá `"AC-400"` trong `CASES`** (`tests/bat_bien.py:86`). Đỏ khi một trong các điều sau xảy ra:
  - `build-app.sh` thiếu `SUFeedURL` đúng nguyên chuỗi URL ở D-90;
  - thiếu `<key>SUAllowsAutomaticUpdates</key><false/>`, hoặc thiếu `<key>SUEnableAutomaticChecks</key><false/>`;
  - `JIG_FEED` xuất hiện ngoài dòng có `--kiem`;
  - nhánh `FORK` không có `Delete :SUFeedURL`;
  - `main.swift` mất `startingUpdater: false`;
  - `main.swift` có `checkForUpdatesInBackground`, `automaticallyChecksForUpdates = true` hay `automaticallyDownloadsUpdates = true`;
  - `don()` không có `feed = nil`;
  - dòng menu không có «Check for Updates…» liền sau «Install Update from File…»;
  - SIGUSR2 không gọi `kiemCapNhat`.
- **Sửa `ac37()` (`:39-50`):**
  - bỏ `"SUFeedURL" not in b and "SUFeedURL" not in s`;
  - giữ `('127.0.0.1',0)`, chữ ký, ghim SHA, khoá không nằm trong repo;
  - thêm: `main.swift` không có chuỗi `SUFeedURL`. Feed chỉ nằm trong Info.plist, mã không tự đặt.
- Lệnh: `python3 tests/bat_bien.py AC-400 AC-37`. Chạy được trên .203, không chạy gì ngoài đọc mã.
- Hai test khác có đọc `build-app.sh`, phải giữ xanh: `python3 tests/cai_dat.py AC-60` (đọc `build-app.sh` và `phat-hanh.sh`, `tests/cai_dat.py:51`) và `python3 tests/bat_bien.py AD-3`.

### e2e (Mac, phiên khác chạy)
Trong `tests/e2e_capnhat_mang.sh`:
1. Mở bản `--kiem` (feed trỏ server cục bộ có đếm request). Chờ `CHO_NEN` giây, mặc định **300** cho đúng falsifier PRD; chạy tay nhanh thì cho đặt thấp hơn. Server đếm khác 0 request trước khi kích thì `HONG AC-400`.
2. Kích SIGUSR2: server nhận đúng một lượt appcast.
3. Dựng bản phát hành (không `--kiem`, không `--cai`) và bản `--fork`. Bằng PlistBuddy: bản thường có `SUFeedURL` đúng D-90, `SUAllowsAutomaticUpdates=false`; bản fork không có `SUFeedURL`.

### Scope để khai trong `.shield/units.toml`
`["app/main.swift", "build-app.sh", "tests/bat_bien.py", "tests/e2e_capnhat_mang.sh"]`. `fr = ["FR-250"]`, `chu = "jig-svc-loi"`, `needs = ["machine"]`.

**Kèm theo:** sửa chữ của đơn vị **AC-37** (`.shield/units.toml:344-351`).
- title: «… không tự gọi mạng **khi chưa bấm Check for Updates**»;
- falsifier: «app gọi mạng tìm bản mới khi người dùng chưa bấm».

Nếu không sửa, AC-37 mâu thuẫn với D-91.

---

## AC-404 (FR-253, D-92): hai appcast, một zip. Cỡ S

### Sửa: chỉ `phat-hanh.sh`
- **`phat-hanh.sh:4`** (dòng «Dùng»): ghi thêm hai chế độ `--appcast` và `--goi … [url gốc]`.
- **Chế độ thuần mới `--appcast <bản> <số> <độ dài> <chữ ký> <url zip> [<tệp ghi chú>]`:**
  - in XML ra stdout, chỉ dùng bash;
  - phải đặt **trước** khối `uname != Darwin` (`:7-12`), để chạy được trên .203 và CI.
  - Có tệp ghi chú thì thêm `<description><![CDATA[<pre>…</pre>]]></description>`. Nội dung ghi chú thoát `& < >`, và chặn chuỗi `]]>`.
- **`goi()` (`:14-26`):**
  - tách phần sinh XML (`:19-24`) thành `appcast()` dùng chung với `--appcast`;
  - zip và ký **một lần** (`:17-18`);
  - `.jigupdate` vẫn dùng appcast URL tương đối `Jig-$PB.zip`. `tests/e2e_capnhat.sh` (gọi `--goi`, `:14`) giữ nguyên hành vi.
  - **Thêm tham số thứ 4, tuỳ chọn: `url gốc`.** Có tham số này thì ghi thêm `$RA/Jig-$PB-github/{appcast.xml,Jig-$PB.zip}`, enclosure `"<url gốc>/Jig-$PB.zip"`, cùng `SIG` và `LEN`.
  - e2e dùng đúng đường này với `url gốc = http://127.0.0.1:<cổng feed>`: test và phát hành đi chung một mã.
- **Luồng phát hành (`:28-38`):**
  - lấy ghi chú bằng cùng awk như `.github/workflows/release.yml:25-28`. Thiếu mục `[X.Y.Z]` trong `CHANGELOG.md` thì dừng trước khi dựng, đặt cạnh các kiểm ở `:29-31`;
  - gọi `goi … "https://github.com/hphuong219/jig-app/releases/download/v$V"`;
  - chặn trùng thư mục `Jig-$V-github` như chặn `.jigupdate` ở `:31`;
  - cuối cùng in sẵn `gh release upload v$V ~/Downloads/Jig-$V-github/Jig-$V.zip ~/Downloads/Jig-$V-github/appcast.xml ~/Downloads/Jig-$V.dmg ~/Downloads/Jig-$V.jigupdate`.
- Giữ nguyên các chuỗi mà test khác đọc: `Build has no bundled skills`, `devops.env*` (`tests/cai_dat.py:56`), `$HOME/.config/jig/capnhat-ed25519.key` (`tests/bat_bien.py:49`), lời gọi `xoa-cu.sh` (`fr215_goi`).

### Test receipt: `tests/capnhat_appcast.py` (mới)
- Chạy `bash phat-hanh.sh --appcast 9.9.9 20990101000000 123 SIGxyz= https://github.com/hphuong219/jig-app/releases/download/v9.9.9/Jig-9.9.9.zip <ghi chú có & < ]]>>`. Parse bằng `xml.etree`. Tên mọi phép thử bắt đầu bằng `AC-404`. Đỏ khi:
  - XML không parse được;
  - URL tương đối, sai tag (`v9.9.9`) hay sai tên zip;
  - thiếu `sparkle:edSignature`, thiếu `length`;
  - `sparkle:version` khác số truyền vào;
  - có ghi chú mà thiếu `<description>`, hay ký tự đặc biệt làm vỡ XML.
- Chạy `--appcast` với url tương đối `Jig-9.9.9.zip`: enclosure phải giữ nguyên tương đối. Đây là phần XML của bản trong `.jigupdate`.
- Đọc tĩnh `phat-hanh.sh`. Đỏ khi:
  - luồng phát hành không truyền url `https://github.com/hphuong219/jig-app/releases/download/v$V`;
  - `goi` ký hai lần (đếm lời gọi `$SIGN`);
  - thiếu dòng in `gh release upload`.
- Thêm `tests/capnhat_appcast.py` vào `Makefile:14` (ast) và gọi ở khối `check`, cạnh `bat_bien.py` (`Makefile:24`). Thêm vào **`tests/LOI`** (mồ côi, xem §cuối), không thì `tests/ranh_gioi.py` đỏ.
- Lệnh: `python3 tools/bien_lai.py AC-404 tests/capnhat_appcast.py`.

### e2e (Mac, phiên khác chạy)
Trong `tests/e2e_capnhat_mang.sh`, sau khi `--goi … <url gốc>`. Đỏ khi:
- `sparkle:edSignature` của appcast trong `.jigupdate` khác của appcast `-github`;
- `sparkle:version` khác `CFBundleVersion` trong `Jig.app` giải từ zip;
- `sign_update --verify` với khoá thử không qua.

### Scope
`["phat-hanh.sh", "tests/capnhat_appcast.py", "tests/e2e_capnhat_mang.sh", "Makefile", "tests/LOI"]`. `fr = ["FR-253"]`, `needs = ["machine"]` (phần ký ở Mac).

---

## AC-406 (FR-251): cầu mồ côi khác bản. Cỡ S

### Thiết kế
- **App báo số bản cho cầu nó chạy.** `main.swift:1363` (`chayCau`): thêm `env["JIG_SO"] = <CFBundleVersion>`.
- **Cầu trả lại số đó.** `cau/core.py:57`: `/phien-ban` trả `{"ung_dung": "cfm-devops", "so": <JIG_SO hoặc "">}`.
  - Giữ khoá `ung_dung`. `main.swift:1334` và `tests/ma_nho.py:286` đọc khoá này.
- **`kiemCau` (`main.swift:1331-1338`):** gặp `200 + cfm-devops` thì đọc `so`.
  - `so` khác rỗng và khác `CFBundleVersion` của app: hỏi gỡ (hàm mới `hoiGoCauCu()`, đặt cạnh `hoiGoCu` `:1340`).
  - `so` rỗng: đây là cầu của bản ≤ 2.1.2, **hoặc** cầu chạy từ repo (e2e `tests/e2e_ma_nho.sh:137-141`, ca A của AC-184, dựa vào hành vi «nối vào cầu cũ và báo quên»). Phân biệt bằng đường tiến trình đang nghe cổng (`lsof -nP -iTCP:<CONG> -sTCP:LISTEN -t`, rồi `ps -o args=`):
    - đường nằm trong `*.app/Contents/Resources/cau/devops_cau.py`: cầu của app cũ, hỏi gỡ;
    - đường khác: giữ hành vi hiện tại, nối vào rồi `baoQuenMa`.

    Nếu không có nhánh này, AC-184 e2e đỏ.
  - `so` bằng `CFBundleVersion`: như hiện tại.
- **`hoiGoCauCu()`:** hộp hỏi cùng khuôn `hoiGoCu`.
  - Chữ: «An older Jig bridge is still running on port N», cùng câu cảnh báo về terminal.
  - Nút Remove and continue:
    - gửi SIGTERM tới đúng PID đó, sau khi kiểm lại `args` có `devops_cau.py`. `cau/main.py:21-26` đã bắt SIGTERM, dọn SSH, quên mã;
    - chờ cổng nhả, tối đa 5 s, rồi `chayCau()`;
    - quá 5 s thì `baoLoi`.
  - Nút Quit: thoát app.
  - `KIEM_AN`: không hiện hộp, ghi `ghiKiem("HOI-GO-CAU so=<x>")` rồi tự chọn Remove, theo khuôn `thongBao` (`:115`).
- Không gỡ bằng `launchctl` như `hoiGoCu`: cầu mồ côi không phải LaunchAgent.

### Test receipt
- **`tests/phien_ban.py` (mới).** Gọi `cau.core.ROUTES[("GET", "/phien-ban")]` với handler giả ghi lại `_json`. Tên phép thử bắt đầu bằng `AC-406`. Đỏ khi:
  - có `JIG_SO=123` mà không trả `so == "123"`;
  - không có `JIG_SO` mà `so` khác `""`;
  - mất khoá `ung_dung`.

  Thêm vào `Makefile` (ast + khối `check`) và `tests/LOI`.
- **`tests/bat_bien.py` `ac406()`** đọc `main.swift`. Đỏ khi:
  - `chayCau` không đặt `JIG_SO`;
  - `kiemCau` không so `so` với `CFBundleVersion`;
  - không có nhánh đường `/Contents/Resources/cau/devops_cau.py`;
  - `hoiGoCauCu` không gửi SIGTERM, hay không kiểm `devops_cau.py` trước khi gửi.
- Lệnh: `python3 tools/bien_lai.py AC-406 tests/phien_ban.py && python3 tests/bat_bien.py AC-406`.
- Chạy kèm để chắc không vỡ: `python3 tests/pham_vi.py` (bảng đường, quét biến module) và `python3 tests/ma_nho.py AC-184`.

### e2e (Mac, phiên khác chạy)
Ca trong `tests/e2e_capnhat_mang.sh`:
1. Mở b100, `kill -9` tiến trình app (không qua `applicationWillTerminate`). Cầu b100 còn sống, `/phien-ban` trả `so=100`.
2. Mở b200 cùng cổng. Đỏ khi:
   - log không có `HOI-GO-CAU so=100`;
   - sau 15 s `/phien-ban` không trả `so=200`;
   - PID cầu b100 còn sống.
3. Ca đối chứng «cầu chạy từ repo, `so` rỗng» đã có ở `tests/e2e_ma_nho.sh` ca A (AC-184). Phiên chạy e2e nên chạy kèm tệp đó.

### Scope
`["cau/core.py", "app/main.swift", "tests/phien_ban.py", "tests/bat_bien.py", "tests/e2e_capnhat_mang.sh", "Makefile", "tests/LOI"]`. `fr = ["FR-251"]`, `needs = ["machine"]`.

---

## AC-401 (FR-250, FR-251): cài bản mới, giữ dữ liệu. Cỡ M

### Viết `tests/e2e_capnhat_mang.sh` (mới, chỉ Mac)
Khuôn lấy từ `tests/e2e_capnhat.sh`:
- thư mục `~/.cache/pt-promote/capnhat-mang`;
- bundle id riêng `vn.classforme.jig.thu-mang`;
- khoá ed25519 thử dùng một lần (openssl);
- `DriverThu` ghi `THAY`, `SAN-SANG`, `CHAY so= ban=`, `LOI <mã>`, `KHONG-CO-BAN-MOI` (`main.swift:125-142`, không phải sửa).

**Cổng:** cầu 8386, SSH 8388, feed 8387. 8361 (e2e_capnhat), 8365 (e2e_html), 8372, 8374 đã có người dùng; 838x chưa có ai dùng (rg).

**Các bước:**
- Dựng b100 và b200 bằng `JIG_FEED=http://127.0.0.1:8387/appcast.xml zsh build-app.sh --kiem` (biến này chỉ có tác dụng ở `--kiem`, AC-400).
- Đóng gói b200 bằng `phat-hanh.sh --goi <b200> <ra> <khoá> http://127.0.0.1:8387`. Feed phục vụ thư mục `-github`, enclosure URL tuyệt đối: đúng đường mạng, không phải đường tệp.
- Server feed là python `http.server` có ghi từng request vào tệp và có chế độ trả 404 hoặc treo. Chạy nền, `trap` dọn khi thoát.

**Gieo dữ liệu.** Qua `kiem-env.txt`, đặt các biến `CAU_MA_TEP`, `CAU_TO_CHUC_TEP`, `CAU_SETUP_TEP`, `CAU_API_TEP`, `DEVOPS_TOOL_HOME`, và `JIG_KEYCHAIN_SERVICE=vn.classforme.jig.thu-mang`.
- Ghi nội dung mẫu vào từng tệp, cộng một tệp trong `DEVOPS_TOOL_HOME`. Một mục Keychain thử: `security add-generic-password -s vn.classforme.jig.thu-mang -a THU -w <ngẫu nhiên>`.
- Không gieo được Keychain (login keychain khoá qua SSH) thì **thoát 3 (môi trường)**, không in XANH.

**Kiểm:**
- Mở b100, SIGUSR2, chờ `CHAY so=200`. Đỏ khi:
  - `CFBundleShortVersionString` của `run/Jig.app` khác `2.0.0` (bản trong appcast);
  - `codesign --verify --deep` hỏng;
  - sha256 **từng tệp đã gieo** đổi;
  - mật khẩu mục Keychain đổi;
  - không còn server tạm hay thư mục `jig-update-*`.
- Không so cả cây: `cau-app.khoa` (`cau/codes.py:18-33`) và socket `ssh/` đổi mỗi lần khởi động.

**Dọn:** `pkill` theo đường `capnhat-mang/run`, `lsregister -u`, `defaults delete`, xoá `~/Library/{Caches,WebKit,HTTPStorages,Application Support}/<id thử>`, `security delete-generic-password` mục thử. In `XANH` hay `HONG n`.

**Mỗi dòng kết quả** mở đầu bằng `ok   AC-40x` hay `HONG AC-40x`, như `kiem()` ở `tests/e2e_capnhat.sh:7`. Kịch bản cũng chứa ca của AC-400, AC-402, AC-403, AC-404, AC-406. Cho phép chọn ca bằng tham số (`CA=401,402`), mặc định chạy hết.

**Ngoài phạm vi đo, ghi trong kịch bản:** cảnh «Quit Jig?» khi còn terminal (`main.swift:1414-1444`, người dùng chọn Stay thì Sparkle hoãn cài). e2e chạy không terminal nên không gặp.

### Test receipt (.203): `tests/bat_bien.py` `ac401()`
Đọc tĩnh. Đỏ khi:
- `tests/e2e_capnhat_mang.sh` không có;
- kịch bản không gọi `phat-hanh.sh --goi` kèm url gốc;
- kịch bản không kích bằng SIGUSR2;
- kịch bản thiếu một trong các biến gieo `CAU_MA_TEP`, `CAU_TO_CHUC_TEP`, `CAU_SETUP_TEP`, `CAU_API_TEP`, `JIG_KEYCHAIN_SERVICE`;
- kịch bản so cả cây `~/.config/fa-cau` (chống lại falsifier cũ).

Lệnh: `python3 tests/bat_bien.py AC-401`.

Bằng chứng thật là biên bản `mac.py e2e tests/e2e_capnhat_mang.sh`. **Phiên LÀM chỉ viết, phiên khác chạy.**

### Scope
`["app/main.swift", "build-app.sh", "phat-hanh.sh", "tests/e2e_capnhat_mang.sh", "tests/bat_bien.py"]`. `fr = ["FR-250", "FR-251"]`, `needs = ["machine"]`.

---

## AC-402 (FR-250): zip sửa hay chữ ký sai thì từ chối. Cỡ S

- **Không sửa mã app.** Kiểm chữ ký là của Sparkle, `SUVerifyUpdateBeforeExtraction` đã bật (`build-app.sh:57`).
- **Ca trong `tests/e2e_capnhat_mang.sh`:**
  - SUA: sửa một byte trong `Jig-2.0.0.zip` của thư mục `-github`, cập nhật lại `length` để lỗi là lỗi chữ ký, không phải lỗi độ dài;
  - KHAC: gói ký bằng khoá k2.

  Mỗi ca: mở b100, SIGUSR2, chờ `^LOI`. Đỏ khi không có `LOI` trong 25 s, khi `so` khác 100, hay khi `codesign --verify` hỏng.
- **Receipt:** `tests/bat_bien.py` `ac402()`. Đỏ khi kịch bản không có cả hai ca SUA và KHAC qua feed mạng, hoặc `build-app.sh` mất `SUVerifyUpdateBeforeExtraction` true.
- Lệnh: `python3 tests/bat_bien.py AC-402`.
- **Scope:** `["build-app.sh", "tests/e2e_capnhat_mang.sh", "tests/bat_bien.py"]`. `needs = ["machine"]`.

## AC-403 (FR-252): lỗi mạng. Cỡ S

- **Không sửa mã app.** Hộp «Update Error!» một câu, nút OK, là UI chuẩn của `SPUStandardUpdaterController`. Bản `--kiem` ghi `LOI <mã>` (`main.swift:132`).
- **Ca trong kịch bản**, trỏ feed `--kiem` vào ba chỗ:
  - (a) cổng đóng;
  - (b) server trả 404;
  - (c) server nhận kết nối mà không trả lời.

  Đỏ khi:
  - (a), (b) không có `LOI` trong 30 s;
  - trong lúc chờ, `/` hay `/phien-ban` của cầu không trả 200 (thăm mỗi giây);
  - (c) không có `LOI` trong 120 s.

  Ghi số giây đo được của ca (c) vào dòng `ok`. Hạn chờ mạng của Sparkle chưa đo, và PRD để 30 s chỉ cho (a), (b), theo XÉT §1 AC-403.
- **«Tắt mạng thật» không làm** trên Mac dùng chung. Ca (a) thay cho DNS lỗi hay mất mạng.
- **Receipt:** `tests/bat_bien.py` `ac403()`. Đỏ khi kịch bản thiếu một trong ba ca, không thăm `/phien-ban` trong lúc chờ, hay `main.swift` không dùng `SPUStandardUpdaterController` ở nhánh không `KIEM`.
- Lệnh: `python3 tests/bat_bien.py AC-403`.
- **Scope:** `["app/main.swift", "tests/e2e_capnhat_mang.sh", "tests/bat_bien.py"]`. `needs = ["machine"]`.

---

## AC-405 (FR-253, D-92): tài liệu. Cỡ S

### Sửa (tệp gán cho jig-svc-loi theo Q1-2)
- **`CONTRIBUTING.md:47-67` (§5):**
  - bước 3 in lệnh `gh release upload` mới, đủ 4 tệp: `Jig-X.Y.Z.zip` và `appcast.xml` ở `~/Downloads/Jig-X.Y.Z-github/`, `.dmg`, `.jigupdate`;
  - bước 4: «kiểm đủ 4 tệp trước Publish». Thiếu `appcast.xml` thì mọi máy nhận 404;
  - luật: chỉ bản SemVer cao nhất được «Set as latest release». Hotfix dòng cũ bỏ tick đó, hoặc không đính `appcast.xml`;
  - câu chuyển tiếp: máy ≤ 2.1.1 cài DMG một lần; máy 2.1.2 cài một lần (`.jigupdate` hay DMG); từ bản đầu có nút trở đi thì bấm Check for Updates.
- **`app/Read-first.txt:23-26`:** thay câu «does not check for updates by itself and does not use the network for this» bằng: Jig > Check for Updates… chỉ hỏi mạng khi bấm; `.jigupdate` vẫn cài được.
- **`SECURITY.md:15`:** thêm Check for Updates qua GitHub Releases, appcast và zip ký EdDSA.
- **`CHANGELOG.md:7` (`[Unreleased]`):** mục «Thêm» Check for Updates…, và câu chuyển tiếp 2.1.1 / 2.1.2 như trên. Đây là ghi chú phát hành đầu tiên. `release.yml` lấy mục này làm ghi chú Release, `phat-hanh.sh` lấy làm `<description>`.
- **`.github/workflows/release.yml:1-3`:** sửa chú thích đầu, ghi 4 tệp. Không đổi job, CI vẫn chỉ tạo nháp.

### Test receipt: `tests/bat_bien.py` `ac405()`
Đọc tĩnh. Đỏ khi:
- §5 của `CONTRIBUTING.md` không nhắc `Jig-X.Y.Z.zip`, `appcast.xml`, `-github`;
- §5 thiếu chữ «latest» kèm hotfix;
- §5 thiếu câu chứa cả `2.1.1` và `2.1.2`;
- `Read-first.txt` còn «does not check for updates by itself» hay thiếu «Check for Updates»;
- `SECURITY.md` không nhắc Check for Updates;
- `CHANGELOG.md` mục `[Unreleased]` thiếu câu 2.1.1 / 2.1.2.

Lệnh: `python3 tests/bat_bien.py AC-405`.

### Scope
`["CONTRIBUTING.md", "SECURITY.md", "CHANGELOG.md", "app/Read-first.txt", ".github/workflows/release.yml", "tests/bat_bien.py"]`. `fr = ["FR-253"]`.

---

## Việc ngoài phần của tôi (jig-lead quyết hoặc giao)
1. **`.shield/units.toml`:**
   - khai AC-400..AC-406 theo scope ở trên;
   - sửa chữ AC-37 (§AC-400);
   - receipt từng đơn vị như đã ghi.

   Hook `guard_commit` đòi mã đơn vị trong commit, nên khai trước khi commit mã.
2. **Tệp mồ côi bị chạm:**
   - `tests/bat_bien.py` (AC-400..403, 405, 406);
   - `tests/LOI` (thêm `tests/capnhat_appcast.py`, `tests/phien_ban.py`; tệp này **không** ghi chú cuối dòng);
   - `tests/e2e_capnhat_mang.sh`, `tests/capnhat_appcast.py`, `tests/phien_ban.py` (mới).

   Test thuộc đơn vị, nên đã đưa vào scope. Báo để lead biết.
3. **`docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`:** không cần đổi (xem §0).
4. **PRD §2 (nhỏ):** danh sách dữ liệu nên thêm `~/Library/WebKit/vn.classforme.jig` và `~/Library/HTTPStorages/vn.classforme.jig`. Cả hai giữ nguyên vì bundle id không đổi. Không thêm AC.
5. **Bằng chứng với GitHub thật** chỉ có sau Release thứ hai mang tính năng. Đó là bước nghiệm thu tay sau phát hành, không phải cổng của AC nào.
6. **Câu hỏi mở cho Authority (không chặn):**
   - Q-a. Quy tắc AC-406 cho cầu không có `so`: hỏi gỡ chỉ khi đường tiến trình nằm trong `*.app/Contents/Resources/cau/`, còn cầu chạy từ repo thì nối vào như cũ. Lý do: giữ ca A của AC-184 (`tests/e2e_ma_nho.sh:137-141`). Muốn luôn hỏi thì phải sửa e2e của AC-184.
   - Q-b. AC-400, mốc 5 phút trong e2e: mặc định 300 s, đúng PRD. Bảo đảm chính là cấu trúc: Sparkle chưa khởi khi chưa bấm (`startingUpdater: false`, ac400 đo tĩnh).

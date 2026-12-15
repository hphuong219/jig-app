# XÉT PRD — jig-svc-loi (2026-12-15)

PRD: `prd-jig-bao-ban-moi-2026-12-15/prd.md`, AC-633..637. Cả 5 AC đều thuộc màn lõi.
Sparkle đang ghim là 2.10.1 (`build-app.sh:22`). Mọi API dưới đây đã có trong header của bản này (`~/.cache/jig/sparkle-2.10.1/Sparkle.framework/Headers`). Không đổi stack.

## 1. Kiểm theo mốc giờ với Sparkle

### Gọi gì
- Gọi `updater.checkForUpdatesInBackground()` (`SPUUpdater.h:134`). Đây là lượt kiểm kiểu «scheduled»: chỉ hiện hộp chuẩn của `SPUStandardUserDriver` khi có bản mới, không có bản thì im lặng, lỗi mạng cũng im lặng.
- Không dùng `checkForUpdateInformation`. Hàm này chỉ dò, không bao giờ hiện hộp, nên muốn có hộp thì phải gọi thêm `checkForUpdates()`. Lượt thứ hai đó là lượt «user-initiated»: bỏ qua Skip và tự kéo cửa sổ lên trước. Lệch D-121.
- Giữ nguyên Info.plist: `SUEnableAutomaticChecks=false`, `SUAllowsAutomaticUpdates=false` (`build-app.sh:68-69`). `automaticallyChecksForUpdates` để false, không đặt `SUScheduledCheckInterval`. Như vậy bộ hẹn khoảng của Sparkle không bao giờ chạy, chỉ bộ hẹn mốc của Jig gọi mạng.
- Header nhắc gọi hàm này «ở thời điểm sau có thể nhiễu bộ hẹn của Sparkle». Điều đó không áp dụng ở đây vì bộ hẹn của Sparkle đang tắt.
- **Cần đo ở bước LÀM:** hàm có chạy khi `automaticallyChecksForUpdates=false` không. Theo đọc mã thì không có chốt chặn, và e2e ca 633 bắt được ngay nếu sai.

### Khởi động updater
- Bản phát hành hiện chỉ `startUpdater` khi người dùng bấm menu (`app/main.swift:171-173`, `:190-191`, cờ `daChay`). Bộ hẹn mốc cần updater đã chạy, nên gọi `batDau()` trong `applicationDidFinishLaunching` (`app/main.swift:1312`), chỉ khi cờ `kiemNen` (dưới đây) bật.
- **Bẫy ở fork:** fork không có `SUFeedURL` (`build-app.sh:80`). Nếu start updater lúc mở fork, `SPUStandardUpdaterController` có thể bật hộp «app cấu hình sai». Cổng phải nằm trước `batDau()`.
- Cờ `kiemNen = Bundle.main SUFeedURL != nil && !KIEM`. Riêng bản `--kiem` bật khi `kiem-env.txt` có `JIG_KIEM_NEN=1` (chỉ trong `#if KIEM`).

### Bộ hẹn
- **Không dùng `NSBackgroundActivityScheduler`**: nó chạy theo khoảng, hệ thống được tự dời, không giữ được giờ đúng.
- Dùng một `Timer(fire: <mốc kế tiếp>, interval: 0, repeats: false)` gắn vào `RunLoop.main` ở mode `.common`. Mode này gồm cả `modalPanel` và `eventTracking`, nên vẫn nổ khi `NSOpenPanel` đang mở hay đang kéo menu.
- Mỗi lần nổ: gọi `kiemNeuDen()`, rồi hẹn mốc kế tiếp.
- `kiemNeuDen()` là một hàm thuần, đặt riêng trong một khối `// MARK: moc-kiem` để test cắt ra được (cùng kiểu `tests/wk_lai.swift` ghép khối `MARK: xem-truoc`):
  - `mocGanNhat(now) = max{m ∈ {08:00, 12:00, 17:30} của hôm nay và hôm qua theo Calendar.current, m ≤ now}`;
  - `den = cuoi == nil || cuoi < mocGanNhat(now)`.
  - Lỡ 3 mốc thì vẫn chỉ có một mốc gần nhất → kiểm đúng một lần. Như vậy AC-634 đúng ngay từ định nghĩa, không phải đếm.
- Kiểm bù gọi cùng `kiemNeuDen()` ở bốn chỗ:
  - (a) mở app, trễ khoảng 10 s để không chen lúc khởi động;
  - (b) `NSWorkspace.didWakeNotification`, trễ khoảng 60 s để mạng kịp lên. Nếu gọi ngay khi thức, Wi-Fi chưa có, lượt bù hỏng im lặng;
  - (c) `NSApplication.didBecomeActiveNotification`, lưới an toàn rẻ: không đến mốc thì không có request;
  - (d) `.NSSystemClockDidChange`, `.NSSystemTimeZoneDidChange`, `.NSCalendarDayChanged`: hẹn lại Timer.
- Khi máy ngủ, Timer không nổ. Lúc thức, Timer quá hạn nổ một lần, và (b) cũng nổ. Hai đường cùng gọi `kiemNeuDen()`, lượt sau thấy `cuoi` đã mới nên không gửi gì. Không bao giờ ra hai request.
- **Đồng hồ lùi** (`cuoi > now`): coi là không đến mốc và gán `cuoi = now`. Không kiểm.
- Việt Nam không có giờ mùa hè. `Calendar.current` vẫn đúng nếu máy đặt múi giờ có DST: test phải gồm một múi DST.

### Bỏ qua khi bận
- Có `phucVu != nil` (đang cài từ tệp), hoặc `updater.sessionInProgress` (hộp cũ chưa trả lời, đang tải, hay lượt bấm tay đang chạy): không gọi và vẫn ghi `cuoi = now`. Người dùng đang thấy hộp hoặc đang cài rồi.
- Sparkle cũng tự bỏ qua trong trường hợp này (`SPUUpdater.h:130`), nhưng tự chặn trước thì ghi được `cuoi`. Không thì mỗi lần `didBecomeActive` lại thử.

### Lưu lần kiểm cuối
- Lưu ở khoá riêng `JigKiemNenCuoi` (kiểu Date) trong `UserDefaults.standard`, tức domain theo bundle id. Fork (`vn.jig.fork`) và `--kiem` (`JIG_ID`) tự tách. e2e gieo được bằng `defaults write $ID JigKiemNenCuoi -date …`, và `don()` của e2e đã có `defaults delete $ID` (`tests/e2e_capnhat_mang.sh:62`).
- Không dùng `SULastCheckTime` (`lastUpdateCheckDate`): lượt cài từ tệp (feed `127.0.0.1`) cũng đi qua updater, có thể ghi đè khoá này. Ngoài ra đó là khoá nội bộ của Sparkle.
- Ghi `cuoi` ở đâu:
  - lúc gửi lượt nền;
  - trong `updater(_:didFinishUpdateCycleFor:error:)` (`app/main.swift:177`) khi `c == .updates` và `feed == nil` trước `don()`, tức lượt bấm tay qua mạng. Lượt bấm tay cũng tính là đã kiểm. Nếu Authority không muốn, bỏ đúng điều này.
  - Lượt cài từ tệp không ghi.

### Lỗi mạng ở mốc (PRD chưa nói)
- Lượt nền hỏng im lặng. Nếu `cuoi` ghi lúc gửi, mốc đó mất luôn, tới mốc kế mới thử lại.
- Phương án khác: chỉ ghi `cuoi` khi chu kỳ xong không lỗi, hoặc lỗi là `SUNoUpdateError` (1001). Khi đó (b)/(c) thử lại ở lần thức hay kích hoạt kế tiếp.
- **Đề xuất cách thứ hai**, có giới hạn: một mốc thử tối đa 3 lần. Câu này cần Authority chốt (Q-1).

## 2. Skip, hộp đang mở, app không ở trước

| Tình huống | Sparkle 2.10.1 làm gì | Lệch AC? |
|---|---|---|
| Người dùng đã «Skip This Version» bản X | Lượt nền vẫn gửi request appcast, nhưng không «tìm thấy» X (`SPUUpdater.h:128`), không hộp. Bản X+1 thì hiện. Bấm tay vẫn thấy X. | **Lệch AC-633** («feed có bản cao hơn thì hộp hiện»). Thêm: «trừ bản người dùng đã Skip». Falsifier đo được ở `--kiem`: `defaults write $ID SUSkippedVersion <số>` rồi qua mốc, phải có request nhưng không có `BAO`. |
| Hộp của mốc trước còn mở, người dùng chưa bấm | `sessionInProgress` = true, `checkForUpdatesInBackground` không làm gì, 0 request. | **Lệch AC-633** («mỗi mốc đúng một request»). Sửa thành «≤ 1 request; đang có lượt Sparkle (hộp mở, đang tải, đang cài từ tệp) thì mốc bỏ qua». |
| «Remind Me Later» | Kết thúc lượt. Mốc sau hiện lại. | Không lệch. |
| Jig không ở trước lúc qua mốc | Hộp chuẩn dùng «gentle reminders» (`SPUStandardUserDriverDelegate.h:95-134`). Với app thường, nếu không «immediate focus» (app không vừa mở, người dùng không rảnh lâu), Sparkle **có thể hoãn hiện hộp tới khi người dùng quay lại Jig**. Jig không khai `supportsGentleScheduledUpdateReminders`. | **Mơ hồ ở AC-633.** Ghi rõ: «hộp hiện ngay nếu Jig đang ở trước, nếu không thì hiện khi Jig được kích hoạt». Hoặc Authority muốn báo cả khi Jig ở nền: thêm thông báo hệ thống (UserNotifications đã link sẵn, `build-app.sh:29`) qua delegate gentle reminder. Đó là thêm UI, cần quyết (Q-2). |
| Bấm «Check for Updates…» khi hộp nền đang mở | Sparkle đưa hộp đang có lên trước (`canCheckForUpdates` vẫn true với driver chuẩn, `SPUUpdater.h:157-161`). | Không lệch. Menu validate ở `app/main.swift:1105-1107` giữ nguyên. |

## 3. AC sai, thiếu, đo không được

**AC-633**
- Thêm hai ngoại lệ ở mục 2 (Skip, đang có lượt) và câu về hộp khi Jig ở nền.
- «Có request ngoài mốc (trừ bấm tay)»: phải trừ thêm các lượt bù của AC-634.
- Đo «hộp Sparkle hiện» tự động **không bắn được**. Bản `--kiem` dùng `DriverThu` (`app/main.swift:139-156`), không dùng driver chuẩn. Bản phát hành thì feed viết cứng GitHub (D-90), không trỏ được về server giả.
- Vì vậy chia đôi:
  - (i) e2e ở `--kiem`: qua mốc thì đúng 1 request appcast và `kiem-log` có `BAO <số>` từ `showUpdateFound` khi `state.userInitiated == false`;
  - (ii) bat_bien: lượt nền đi qua `ctl.updater` của `SPUStandardUpdaterController` ở nhánh `#else`;
  - (iii) hộp thật chỉ thử tay được, bằng một Release thật mới hơn trên GitHub, hoặc bản dựng tay có `SUFeedURL` cục bộ.
- Qua mốc thật 08:00 trong e2e thì không chờ được. Cần móc trong `--kiem`: `JIG_MOC=HH:MM:SS,…` trong `kiem-env.txt` thay ba mốc (chỉ `#if KIEM`, bat_bien chặn ngoài KIEM). Test đặt mốc +20 s, +40 s.

**AC-634**
- Phần «máy thức» **không bắn được tự động**: `pmset sleepnow` làm ngủ cả máy chạy test.
- Logic phủ bằng test thuần (cắt khối `MARK: moc-kiem`) với ngày giả:
  - 09:00 sau 17:30 hôm qua → 1;
  - lỡ 3 mốc → 1;
  - 10:00 sau 08:05 cùng ngày → 0;
  - đồng hồ lùi → 0;
  - múi giờ DST.
- e2e chỉ phủ «mở app»: gieo `JigKiemNenCuoi` = hôm qua 17:31, mở app, phải đúng 1 request trong 30 s và không thêm request nào trong 120 s.
- Đường thức: thử tay, hoặc móc KIEM gửi `didWakeNotification` giả. Đề xuất không làm móc, chỉ thử tay.
- Thiếu: hành vi khi mạng lỗi (Q-1).

**AC-635**
- Đo được nếu `DriverThu` trả `.dismiss` cho lượt nền. Hiện nó trả `.install` cho mọi lượt (`app/main.swift:142`), nên lượt nền ở `--kiem` sẽ tự tải và làm sai test.
- Falsifier: `feed-log` có `.zip` sau `BAO`, trong 60 s.
- «App tự thay sau khi thoát»: đo bằng `so_cau` sau khi SIGUSR1 rồi mở lại.

**AC-636**
- Hiện không có `--kiem` nào kiểm nền. Nhưng e2e của AC-633/634/635 **cần** `--kiem` kiểm nền.
- Sửa thành: «`--fork` không bao giờ kiểm nền. `--kiem` không kiểm nền trừ khi `kiem-env` có `JIG_KIEM_NEN=1`.» Ca 400 sẵn có («chờ 300 s không bấm thì không gọi feed», `tests/e2e_capnhat_mang.sh:97`) chính là falsifier của `--kiem` mặc định, giữ nguyên.
- Fork: e2e dựng `--fork` cần identity/Keychain thật và dùng `~/.config/jig-fork` thật. Đề xuất chấm bằng bat_bien: cổng `SUFeedURL` trước `batDau`, và nhánh fork xoá `SUFeedURL`. Thêm một lần thử tay qua mốc (log mạng).

**AC-637**
- Đúng. Cần viết lại `ac37` (`tests/bat_bien.py:48`, đang cấm `checkForUpdatesInBackground`) và `ac400` (`:90`, `:102`).
- Nội dung mới:
  - giữ cấm `automaticallyChecksForUpdates = true` / `automaticallyDownloadsUpdates = true`, `SUAllowsAutomaticUpdates=false`, `SUEnableAutomaticChecks=false`, không `SUScheduledCheckInterval`;
  - đòi khối `MARK: moc-kiem` có ba mốc `8,0` `12,0` `17,30`;
  - đòi cổng `SUFeedURL` trước `batDau` lúc mở app;
  - đòi `JIG_MOC` / `JIG_KIEM_NEN` chỉ nằm trong `#if KIEM`.
- Ngoài ra: falsifier của AC-37 và AC-400 trong `.shield/units.toml:351`, `:3077` («gọi mạng khi chưa bấm») phải sửa, và `prd-jig-cap-nhat-github-2026-12-08/prd.md:43,74` ghi «đã thay bởi D-121». Hai việc này của lead.

**Tách, gộp, cỡ**
- AC-633 và AC-634 dùng chung mã. Làm trong một commit nhưng giữ hai AC.
- Đề xuất **thêm AC-638**, hoặc gộp vào AC-633: Skip và đang có lượt thì không hộp hoặc không request.

| AC | Cỡ |
|---|---|
| AC-633 | M (bộ hẹn, `kiemNeuDen`, móc KIEM, ca e2e 633) |
| AC-634 | S (test thuần + ca e2e bù) |
| AC-635 | S (`DriverThu` + kiểm `feed-log`) |
| AC-636 | S |
| AC-637 | S |
| Cả đợt | M |

## 4. Chủ khác, stack
- Không chạm màn khác. Không chạm cầu Python, shell hay Setup.
- Stack: không đổi. Sparkle 2.10.1 đủ API. Timer, NSWorkspace và UserDefaults có sẵn trong Cocoa.
- Lead: sửa falsifier AC-37/AC-400 trong `units.toml`, ghi chú D-91 ở PRD cũ. Khai test mới vào `tests/LOI` (theo trí nhớ, `tests/ranh_gioi.py` đỏ nếu thiếu).

## 5. Tệp:dòng sẽ chạm, test theo AC

| AC | Tệp:dòng | Test / e2e |
|---|---|---|
| 633 | `app/main.swift:161-193` (CapNhat: `kiemNen`, `kiemNeuDen`, hẹn Timer, `kiemMoc()` gọi `checkForUpdatesInBackground`); khối mới `MARK: moc-kiem`; `:1312` `applicationDidFinishLaunching` (start + kiểm bù trễ + đăng ký notification); `:19-25` đọc `JIG_MOC` / `JIG_KIEM_NEN` trong KIEM; `:187` sửa chú thích D-91 → D-121 | `tests/e2e_capnhat_mang.sh` ca 633 mới: feed có bản 200, `THEM_ENV='JIG_KIEM_NEN=1\nJIG_MOC=<+20s>,<+40s>'`. Mỗi mốc đúng 1 `/appcast.xml` và 1 dòng `BAO 200` (`DriverThu` dismiss nên lượt đã đóng trước mốc 2), không request ngoài mốc. Thêm ca Skip (`SUSkippedVersion`). |
| 634 | như trên (`kiemNeuDen`, nhánh wake / active) | `tests/moc_kiem.swift` mới (cắt `MARK: moc-kiem`, ngày giả, múi DST), chạy trên Mac bằng `swiftc`. Ca e2e 634: gieo `JigKiemNenCuoi`, mở app, đếm 1 request / 120 s. Thức máy: thử tay. |
| 635 | `app/main.swift:142` (`DriverThu.showUpdateFound`: `!state.userInitiated` → `ghiKiem("BAO …")`, `reply(.dismiss)`); `build-app.sh:68-69` giữ nguyên | Ca 633: sau `BAO`, `feed-log` không có `.zip` trong 60 s; SIGUSR1 rồi mở lại thì `so_cau` vẫn 100. `bat_bien` ac400. |
| 636 | `app/main.swift` cổng `kiemNen` (`SUFeedURL` + KIEM); `build-app.sh:80` giữ `Delete :SUFeedURL` | Ca 400 hiện có (`--kiem` không `JIG_KIEM_NEN` thì không gọi feed trong `CHO_NEN`). `bat_bien` ac400 (cổng trước `batDau`). Fork: thử tay. |
| 637 | `tests/bat_bien.py:39-50` (ac37), `:89-107` (ac400) | `python3 tests/bat_bien.py AC-37 AC-400`. Phá thử: gỡ Timer hay khối mốc thì đỏ; đổi `SUAllowsAutomaticUpdates` thành true thì đỏ. |

e2e chạy nền trên Mac: `CA=633,634,400 bash tests/e2e_capnhat_mang.sh`. Ca 633 cần khoảng 2–3 phút. Không chạy song song với lượt khác của tệp này.

## Câu hỏi cho Authority
- Q-1: Mạng lỗi lúc qua mốc thì thử lại khi thức hoặc kích hoạt (tối đa 3 lần), hay bỏ luôn mốc đó?
- Q-2: Jig ở nền lúc qua mốc: chấp nhận hộp hiện khi quay lại Jig (gentle reminder mặc định), hay muốn thêm thông báo hệ thống?
- Q-3: Bấm tay «Check for Updates…» có tính là đã kiểm (không bù mốc vừa qua) không? Đề xuất: có.

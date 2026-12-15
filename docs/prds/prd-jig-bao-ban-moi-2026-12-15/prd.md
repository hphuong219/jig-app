# PRD — Báo bản Jig mới (2026-12-15)

## 1. Mục tiêu và người dùng
Người dùng Jig (mọi persona trong `docs/prds/personas-jig-2026-11-20.md`) hiện chỉ biết có bản mới khi tự bấm «Check for Updates…». Nhiều máy chạy bản cũ nhiều ngày sau khi phát hành (hotfix SSH 2.2.1, chứng chỉ ký 2.2.2).
Mục tiêu: Jig tự kiểm appcast GitHub ba lần mỗi ngày theo giờ máy và hiện hộp Sparkle khi có bản mới. Người dùng vẫn quyết có cài hay không.

## 2. Quyết định
- **D-121 Kiểm nền theo mốc giờ (lật D-91 ở `prd-jig-cap-nhat-github-2026-12-08/prd.md:43-50`).**
  - Bản phát hành kiểm appcast D-90 vào **08:00, 12:00, 17:30** giờ máy mỗi ngày.
  - Mốc trôi qua khi app không chạy hoặc máy ngủ: kiểm **một lần** khi app mở lại / máy thức (bù mốc gần nhất đã lỡ), không kiểm dồn nhiều lần.
  - Có bản mới → hộp chuẩn của Sparkle (`SPUStandardUpdaterController`). Không làm hộp riêng, không thêm nút trên shell.
  - Giữ `SUAllowsAutomaticUpdates=false`: không tự tải, không tự cài. Không thêm ô tắt trong Setup.
  - Không dùng chu kỳ của Sparkle (`SUScheduledCheckInterval`) vì nó đếm khoảng, không theo mốc giờ; chủ lõi xác nhận cách gọi ở XÉT.
  - Bản `--fork` (không `SUFeedURL`) và `--kiem` **không** gửi request kiểm nền.
  - Cài từ tệp (FR-25) và «Check for Updates…» (FR-250) giữ nguyên.
- Bất biến ac37 / ac400 (`tests/bat_bien.py`) viết lại theo D-121; D-91 ghi «đã thay bởi D-121».

## 3. Yêu cầu chức năng
#### FR-299: Kiểm nền theo mốc giờ
Như D-121; nghiệm thu AC-633..638.

## 4. Tiêu chí nghiệm thu
Cách làm (theo XÉT `xet/jig-svc-loi.md`): Jig tự hẹn `Timer` tới mốc kế tiếp rồi gọi `checkForUpdatesInBackground()`; bộ hẹn của Sparkle vẫn tắt (`automaticallyChecksForUpdates=false`, `SUEnableAutomaticChecks=false`). Lần kiểm cuối lưu ở UserDefaults khoá `JigKiemNenCuoi`. Hàm thuần `kiemNeuDen`: chỉ kiểm khi lần cuối cũ hơn mốc gần nhất đã qua.

| AC | Nội dung | Falsifier | Cỡ |
|---|---|---|---|
| AC-633 | Bản phát hành đang mở lúc qua 08:00 / 12:00 / 17:30 gửi đúng một request appcast mỗi mốc; feed có bản cao hơn thì hộp Sparkle hiện với số bản đó (Jig ở nền thì hộp hiện khi quay lại Jig). Ngoại lệ ở AC-638. | Feed giả có bản cao hơn, qua mốc mà không có hộp; có request ngoài mốc (trừ bấm tay); một mốc gửi > 1 request. Chấm: e2e `tests/e2e_capnhat_mang.sh` (móc `JIG_MOC`) + bất biến + thử tay hộp thật. | M |
| AC-634 | Mở app / máy thức / kích hoạt Jig sau khi lỡ ≥ 1 mốc: đúng một lần kiểm bù; chưa lỡ mốc từ lần kiểm trước thì không kiểm. Đổi giờ/múi giờ thì hẹn lại; đồng hồ lùi thì không kiểm. | Mở app 09:00 sau lần kiểm cuối hôm qua 17:30 mà không có request; lỡ 3 mốc mà gửi 3 request. Chấm: test thuần `tests/moc_kiem.swift` + e2e; nhánh «máy thức» thử tay. | S |
| AC-635 | Có hộp mà không bấm Install: không tải zip, không cài. `SUAllowsAutomaticUpdates=false` giữ nguyên. Bộ lái thử (`app/main.swift:142`) trả `.dismiss` cho lượt nền. | Có request tải `Jig-X.zip` khi chưa bấm Install; app tự thay sau khi thoát. | S |
| AC-636 | Bản `--fork` không khởi động lượt nền nào (chặn trước khi khởi động updater). Bản `--kiem` chỉ kiểm nền khi `kiem-env` có `JIG_KIEM_NEN=1`. | Bắt được request appcast từ `--fork`, hoặc từ `--kiem` không có `JIG_KIEM_NEN=1` (ca 400 sẵn có). | S |
| AC-637 | ac37/ac400 viết lại theo D-121: cấm tự tải/tự cài, cấm kiểm nền ở `--fork` và `--kiem` mặc định, đòi bộ hẹn mốc giờ ở bản phát hành. | Gỡ bộ hẹn mốc mà ac37/ac400 vẫn xanh; bật `SUAllowsAutomaticUpdates` mà vẫn xanh. | S |
| AC-638 | Ngoại lệ của Sparkle: bản người dùng đã Skip thì lượt nền vẫn gửi request nhưng không hiện hộp; đang có hộp/lượt Sparkle mở thì mốc đó không gửi request. | Hộp hiện lại cho bản đã Skip; hai hộp chồng nhau. | S |

## 5. Màn bị chạm
- Chỉ `jig-svc-loi`: `app/main.swift` (`:19-25`, `:142`, `:161-193`, `:1312`, khối mới `MARK: moc-kiem`), `tests/bat_bien.py:39-50`, `:89-107`, `tests/e2e_capnhat_mang.sh`, `tests/moc_kiem.swift` mới. `build-app.sh` giữ nguyên.
- Phần lead: falsifier AC-37/AC-400 ở `.shield/units.toml:351`, `:3077`; ghi «đã thay bởi D-121» ở `prd-jig-cap-nhat-github-2026-12-08/prd.md:43,74`; khai test mới vào `tests/LOI`.
- Không đổi stack (Sparkle 2.10.1 đủ API).

## 6. Quyết định Q1 (Authority 2026-12-15, theo đề xuất)
- Q-1: mạng lỗi lúc qua mốc → thử lại khi máy thức / kích hoạt Jig, tối đa 3 lần cho mốc đó (thuộc AC-634).
- Q-2: Jig ở nền → hộp hiện khi quay lại Jig; không dùng Notification Center (AC-633).
- Q-3: bấm tay «Check for Updates…» ghi `JigKiemNenCuoi` như một lần kiểm (AC-634).
- Rủi ro chưa đo: lượt nền có chạy khi kiểm tự động của Sparkle đang tắt không; e2e AC-633 bắt ngay nếu sai.

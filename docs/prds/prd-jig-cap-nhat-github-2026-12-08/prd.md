---
title: "Jig: Check for Updates… qua GitHub Releases"
status: Q2 duyệt 2026-12-10; đang LÀM
created: 2026-12-09
---
# PRD: Check for Updates… qua GitHub Releases

**Mã:** FR-250..FR-253, AC-400..AC-406, D-90..D-92. **Chủ:** jig-svc-loi (một chủ, chạm lõi). **Cỡ:** M. **Stack:** không đổi (Sparkle 2.10.1 đã có).
**Lời Authority và các quyết định đã chốt:** `yeu-cau.md`.

## 1. Mục tiêu và người dùng
- **Mọi người dùng Jig** (Persona 1 DevOps, Persona 2 backend dev, Persona 3 người duyệt release): bấm một mục menu là lấy được bản mới. Không phải đi tìm tệp `.jigupdate` hay DMG, và không mất token, cấu hình, Project hay Workspace đang dùng.
- **Người giữ repo** (Persona 1): phát hành bằng `phat-hanh.sh` trên Mac, đính kèm vào GitHub Release, Publish. Khoá ký không rời Mac.

Ngoài phạm vi:
- tự kiểm định kỳ, tự cài khi không hỏi;
- git pull hay dựng lại trên máy người dùng;
- nút trong màn Setup;
- kênh beta;
- delta update.

## 2. Hiện trạng (XÉT của jig-svc-loi trên 7f9388d)
- Sparkle 2.10.1 (`build-app.sh:11-14`). `Info.plist` không có SUFeedURL (`build-app.sh:57`).
- `phat-hanh.sh:13-25` gói `appcast.xml` và zip thành `.jigupdate`. Enclosure URL trong appcast là URL tương đối.
- `main.swift`:
  - cài từ tệp ở `:1559` và `:1072-1076`;
  - feed tạm trên 127.0.0.1 ở `:145-196`;
  - thoát app ở `:1414-1452`.
- Bất biến ac37 (`tests/bat_bien.py:39-50`): cấm SUFeedURL, và feed phải là 127.0.0.1.
- Repo public, chưa có tag hay Release nào.
- Dữ liệu người dùng nằm ngoài Jig.app, nên thay Jig.app không đụng tới:
  - Keychain service `vn.classforme.jig`;
  - `~/.config/fa-cau/`;
  - `~/Library/Application Support/Jig`;
  - `~/.cache/fa-cau`;
  - Logs;
  - UserDefaults.

## 3. Quyết định
- **D-90 Kênh cập nhật.** Sparkle đọc `https://github.com/hphuong219/jig-app/releases/latest/download/appcast.xml`, tải `Jig-X.zip` đã ký EdDSA và thay Jig.app. Không git pull, không dựng lại trên máy người dùng.
  - Khoá ký ở `~/.config/jig/capnhat-ed25519.key` trên Mac của người giữ repo, không đưa vào GitHub Secrets.
  - CI chỉ tạo Release nháp.
- **D-91 Chỉ gọi mạng khi người dùng bấm.** *(Đã thay bởi D-121, 2026-12-15 — `prd-jig-bao-ban-moi-2026-12-15/prd.md`.)* Sửa ac37 thành bất biến mới:
  - `SUFeedURL` trỏ đúng URL ở D-90;
  - `SUEnableAutomaticChecks=false` và `SUAllowsAutomaticUpdates=false` (không thì ô tick trong hộp Sparkle bật được kiểm nền);
  - mã không gọi `checkForUpdatesInBackground` hay bật `automaticallyChecksForUpdates`;
  - bản `--fork` không có `SUFeedURL`.

  Cài từ tệp («Install Update from File…») giữ nguyên, kể cả feed 127.0.0.1 tạm (`main.swift:145-196`). `don()` (`:165-170`) phải xoá cả `feed` (gán ở `:193`), nếu không thì sau một lần cài từ tệp, Check for Updates sẽ gọi vào cổng đã đóng.
- **D-92 Hai appcast, một zip.** `phat-hanh.sh` ký `Jig-X.Y.Z.zip` một lần rồi ra hai appcast:
  - appcast trong `.jigupdate` giữ URL tương đối, để cài từ tệp không gọi mạng (`tests/e2e_capnhat.sh` giữ xanh);
  - appcast cho GitHub dùng URL tuyệt đối, ghi vào `~/Downloads/Jig-X.Y.Z-github/`.

  `CFBundleVersion` là dấu thời gian lúc dựng, nên hotfix của dòng cũ **không bao giờ** được đặt «Latest» trên GitHub; nếu không, máy đang chạy bản mới hơn sẽ bị hạ cấp. Ghi luật này vào CONTRIBUTING.md.
  Không cần `SUPublicEDKey` mới: `phat-hanh.sh:28` đã kiểm khoá trên Mac khớp `app/capnhat.pub` mỗi lần phát hành.

## 4. Yêu cầu chức năng
- **FR-250 Mục menu.** Menu app có «Check for Updates…», nằm cạnh «Install Update from File…». Bấm thì Sparkle đọc appcast ở D-90.
  - Có bản mới: hiện hộp hỏi của Sparkle (phiên bản, ghi chú). Người dùng đồng ý thì tải, kiểm chữ ký, cài, rồi mở lại Jig.
  - Không có bản mới: hộp chuẩn của Sparkle báo đang ở bản mới nhất. Dùng UI chuẩn của Sparkle (`SPUStandardUpdaterController`), không làm hộp riêng.
  - Appcast có `<description>` lấy từ mục CHANGELOG của bản đó, để hộp hỏi có ghi chú.
- **FR-251 Giữ dữ liệu.** Cập nhật chỉ thay Jig.app. Không sửa, không xoá dữ liệu người dùng liệt kê ở §2. Cầu đang chạy được dừng như lúc thoát app thường (`main.swift:1414-1452`), rồi khởi lại cùng bản mới.
- **FR-252 Lỗi mạng.** Mất mạng, DNS lỗi, appcast 404 (chưa có Release), hay quá giờ: báo một câu dễ hiểu, có nút OK. App không treo, cầu vẫn chạy.
- **FR-253 Phát hành.**
  - `phat-hanh.sh` ra `appcast.xml` với enclosure URL tuyệt đối `https://github.com/hphuong219/jig-app/releases/download/vX.Y.Z/Jig-X.Y.Z.zip`, kèm chữ ký EdDSA và `sparkle:version` bằng `CFBundleVersion`.
  - In sẵn lệnh `gh release upload vX.Y.Z Jig-X.Y.Z.zip appcast.xml Jig-X.Y.Z.dmg`. Vẫn ra `.jigupdate` cho đường cài từ tệp.
  - CONTRIBUTING.md §5 ghi đường mới.
  - Ghi chú phát hành đầu tiên nói rõ: máy đang chạy ≤ 2.1.1 phải cài DMG bằng tay một lần, vì khoá ký đổi ở 2.1.2. Máy 2.1.2 cũng phải cài tay một lần (`.jigupdate` hay DMG), vì bản đó chưa có SUFeedURL.
  - Sửa `app/Read-first.txt:26` và `SECURITY.md:15` cho khớp đường mới.

## 5. Tiêu chí nghiệm thu
| AC | FR | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-400 | FR-250, D-91 → D-121 | Menu có «Check for Updates…» cạnh «Install Update from File…»; Info.plist có SUFeedURL đúng D-90, `SUEnableAutomaticChecks=false`, `SUAllowsAutomaticUpdates=false`; bản `--fork` không có SUFeedURL; mã không có `checkForUpdatesInBackground` hay `automaticallyChecksForUpdates = true`; `don()` xoá `feed` | `tests/bat_bien.py` (ac37 sửa): thiếu một khoá, URL khác D-90, `--fork` còn SUFeedURL, `don()` không gán `feed = nil`, hay grep thấy kiểm nền thì đỏ. Mở app, chờ 5 phút không bấm: log mạng có request tới github.com thì sai |
| AC-401 | FR-250, FR-251 | Bấm khi có bản mới: Sparkle hỏi, cài, mở lại đúng bản mới; dữ liệu người dùng không đổi | Trên Mac, bản `--kiem` với feed giả cục bộ: gieo tệp mẫu vào từng tệp dữ liệu (`ma.json`, `to-chuc.json`, `setup.json`, `api.json`, `DEVOPS_TOOL_HOME/…`) và một mục Keychain ở service thử (`JIG_KEYCHAIN_SERVICE`); sha256 từng tệp đã gieo hay mục Keychain trước và sau cài khác nhau thì sai (không so cả cây: `cau-app.khoa` và socket `ssh/` đổi mỗi lần khởi động). Sau khi mở lại, `CFBundleShortVersionString` khác bản trong appcast thì sai |
| AC-402 | FR-250 | Zip bị sửa hay chữ ký sai thì Sparkle từ chối, Jig.app cũ còn nguyên | Sửa một byte trong `Jig-X.zip` (feed thử) mà Sparkle vẫn cài thì sai |
| AC-403 | FR-252 | Mất mạng hay 404 thì báo một câu, không treo | Feed thử trả 404, hay tắt mạng: không có hộp báo trong 30 s, hoặc cầu ngừng trả `/` thì sai |
| AC-404 | FR-253, D-92 | `phat-hanh.sh` ra hai appcast cùng chữ ký một zip: bản GitHub URL tuyệt đối đúng khuôn, có `<description>`; bản trong `.jigupdate` URL tương đối; `sparkle:version` khớp `CFBundleVersion` trong zip | Phần XML (.203): appcast GitHub có URL tương đối, sai tag, thiếu `<description>`, hay appcast `.jigupdate` có URL tuyệt đối thì sai. Phần ký (Mac): hai chữ ký khác nhau, hay version khác Info.plist trong zip thì sai |
| AC-405 | FR-253, D-92 | CONTRIBUTING.md §5, `Read-first.txt`, `SECURITY.md` và ghi chú phát hành theo đường mới; có câu ≤ 2.1.1 và 2.1.2 cài tay một lần; có luật hotfix dòng cũ không đặt Latest | CONTRIBUTING.md không nhắc `Jig-X.zip` và appcast GitHub, thiếu câu cài tay một lần, thiếu luật Latest, hay `Read-first.txt:26`/`SECURITY.md:15` còn câu cũ thì sai |
| AC-406 | FR-251 | `/phien-ban` trả số bản; app mới gặp cầu mồ côi khác bản thì hỏi gỡ, như `hoiGoCu` | Cầu bản cũ còn chạy sau cập nhật mà app mới không hỏi gỡ thì sai |

## 6. Màn bị chạm
- Lõi cầu và app Mac (`jig-svc-loi`): `main.swift`, `build-app.sh`, `phat-hanh.sh`, `tests/bat_bien.py`, `CONTRIBUTING.md`, có thể cả `.github/workflows/release.yml`.
- Không chạm màn khác. Không đổi stack.

## 7. Thứ tự và nơi chứng minh (XÉT)
1. AC-400 (S): Info.plist, menu, `bat_bien.py`. Đo tĩnh trên .203 và CI.
2. AC-404 (S): `phat-hanh.sh`. Phần XML đo trên .203, phần ký trên Mac.
3. AC-401..403 (M): một script e2e trên Mac, feed giả cục bộ. Bằng chứng với GitHub thật chỉ có sau Release thứ hai mang tính năng; đó là bước nghiệm thu tay sau phát hành, không phải cổng của AC.
4. AC-405 (S): tài liệu, đo tĩnh.
5. AC-406 (S).

## 8. Câu hỏi cho Authority (Q1)
- Q1-1 **CHỐT 2026-12-10:** có, AC-406 vào đợt này.
- Q1-2 **CHỐT 2026-12-10:** gán `CONTRIBUTING.md`, `CHANGELOG.md`, `SECURITY.md`, `.github/**` cho jig-svc-loi (chu.toml đã sửa, `chu.py kiem` sạch).
- Q1-3: CHỐT 2026-12-10 — Authority: «duyệt PRD Check for Updates» (D-90..D-92, FR-250..FR-253, AC-400..AC-406).

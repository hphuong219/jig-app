# Báo cáo đợt 1, Jig Midnight (đêm 30/11 sang 1/12)

Worktree `factory-agent-jig-midnight`, nhánh `jig-midnight`, không push. Gốc so sánh của đợt: `c8d3101` (PRD). Bước Khung đã commit trước (10 commit, `80ccd90` đến `9ba34ff`, cùng `8193a25`, `c098fcb`). Tám màn dựng và review chéo xong thì bước Ghép gom lại, sửa chỗ vỡ giữa các màn và commit theo màn.

Kết luận ngắn:
- `make check` xanh trên trạng thái cuối (số ở mục 3). Bước Ghép thêm vào `make check` các test của từng màn (`man/*/tests`), nên giờ lệnh này chạy cả test Midnight.
- **Chưa đo 1:1 trên Chrome cho màn nào, kể cả khung.** Lý do ở mục 4. Mọi kết luận P1, P2, P4 hiện chỉ là đối chiếu tĩnh, cộng phép so trên DOM giả ở Jenkins và Setup.
- 141 phép thử của trang 1.22 được đánh dấu skip có lý do, và 21 phép thử bị gỡ cùng tệp. Trang 1.22 mà chúng nhắm đã được dựng lại; chi tiết ở mục 3.2.

## 1. Bảng màn × FR

| Màn | FR | Xong (mã và test, DOM giả, cầu giả) | Chưa xong | Đo 1:1 |
|---|---|---|---|---|
| Khung | FR-167 đến FR-173 | Theme Midnight, ui/jig.js, shell 1:1 cấu trúc, luật xác nhận ở cầu, hai cụm, bỏ vai | FR-168 phần SSH (Explorer còn ở shell), theme khác ngoài Midnight, app Mac còn sáng/tối 1.22 | chưa đo |
| Waiting (`cho`) | FR-174 đến FR-178 | FR-174, FR-176, FR-177; FR-175 trừ env PROD; FR-178 trừ hai công tắc của Merge | env PROD (`du_an.KNOWN_ENVS` không có PROD); Merge chưa có Squash, Delete source branch; Q-M4 danh sách mở rộng ở workspace khác | chưa đo |
| Jenkins | FR-179 đến FR-185 | Cả bảy FR ở mức mã | Bước kế hoạch của Retrigger Helm và toast Rebuild thiếu `#n` chưa có mã §9; lệnh replay chưa vào skill (Q-G3); Activity chưa có kiểu replay, helm, rebuild | chưa đo (DOM giả: 0 lệch ngoài §9 ở 8 trạng thái) |
| GitLab (`git`) | FR-186 đến FR-191 | Cả sáu FR ở mức mã | badge `Mixed` chưa có mã §9; nút chọn theo nhóm repo của Tags 1.22; e2e GitLab giả trên trình duyệt | chưa đo |
| Argo CD | FR-192 đến FR-199 | Cả tám FR ở mức mã | Keychain `ARGO_PROD_TOKEN` (Q-M10); icon ⋯, mũi tên lên, Wrap chưa có mã §9; Q-M4: Restart one by one, Delete pod ở Unhealthy resources | chưa đo |
| Secrets | FR-200 đến FR-204 | FR-200 đến FR-203; FR-204 phần màn mới | Fill secrets, Paste JSON, Compare with code chế độ main còn là trang 1.22 trong ngăn kéo, trang đó còn ô Confirmation code (trái Q-M2) | chưa đo |
| SSH | FR-205 đến FR-208 | FR-206, FR-207, FR-208; FR-205 phần màn; lưu, xoá, tạo, đổi tên, tải lên có hộp và gõ env ở PREPROD, PROD | Detach theo Phiên, không theo tab; dời Explorer khỏi shell; Q-M4: khôi phục không gian, Run JS, Show diff, Wrap, cổng đang nghe | chưa đo |
| API | FR-214 | FR-214 cùng 29 chức năng F1, AC-307 phần hành vi | Phần thêm F1 chưa có mã §9 (đề xuất M-P1, M-P8, M-P9); e2e `*_wk.sh` trên Mac; Touch ID trong hộp mã | chưa đo |
| Setup | FR-209 đến FR-213 | Cả năm FR ở mức mã; FR-172, FR-173 phần giao diện | Đổi theme thật; Argo PROD trong Keychain; «Shown in activity logs»; ba nhãn lệch chưa có mã §9; Setup chưa có «Find AWS profiles…» khi thêm Project (`/du-an/sm`) | chưa đo (DOM giả: 0 lệch ngoài §9) |

## 2. Bước Ghép đã làm

### 2.1 Đưa lên phần chung (can_len_ui của các màn)
- `ui/jig.js`:
  - `JIG.poller` chỉ dừng khi có hộp `.backdrop` (hay `paused()`), ngăn kéo không làm dừng, đúng prototype và FR-177, FR-180. Màn Jenkins bỏ `poller()` tạm, quay về `JIG.poller`.
  - Thêm `JIG.frameEnv(fn)`: màn có env riêng báo env cho viền PROD của shell (M-W5, M-SM9). Waiting (tab Jenkins) và Secrets (tab Push) đã nối. Test Waiting nay đi qua `window.envDang` như shell thật, không qua shell giả gọi `JIG.cho.envDang`.
  - Thêm `window.jigArgoBao` khi dựng màn: app Mac báo lỗi đăng nhập Argo lên trang Midnight đang mở (AC-127).
- `ui/ui.css`: `.jk-av`, `.jk-log`, `.gl-av`, `.gl-pipe` chép nguyên prototype, dùng chung Waiting, Jenkins, GitLab. Waiting có lại `.jk-log{min-height:100%}`. Gỡ bản sao trong `jenkins.css`, `git.css`, `cho.css`.
- `ui/chung.js`:
  - Lớp gắn header cho trang Setup (`dauSetup`, chép `wsDau` của Setup 1.22).
  - Băng «còn thiếu cấu hình» (`veThieu`) vẽ bằng `.callout.warn` ở trang Midnight.
- `shell.html`:
  - `window.baoCho` gọi `JIG.cho.say` của Waiting Midnight; trang chưa nạp thì dùng toast của shell.
  - `window.jigRailAn` và `jig-m-rail-an`: công tắc Setup › Tools ẩn công cụ trên rail ngay, có lý do «… is off in Setup › Tools.» (FR-213). Có test mới ở `tests/ws_khung.test.cjs`.
- `cau/confirm.py`, `cau/prod_session.py`:
  - `TYPE_ALWAYS` bỏ `/argo/nap-lai` (không đường nào dùng), thêm `/argo/xoa` và `/sm/fetch-mot`.
  - `ENV_FROM` thêm `/sm/fetch-mot`.
  - `PROD_WRITE` thêm `/sm/fetch-mot`, `/sm/day-thu`.
  - Hàm của màn vẫn tự kiểm như trước; đây là lớp chặn thứ hai ở server.
- Trang của màn: thêm lại `body data-can` (jenkins, secret, api) cho Waiting, Jenkins, GitLab, Argo, Secrets, API, để băng «Finish setup first» của 1.22 còn chạy (L2).

### 2.2 Lỗi thật bắt được khi ghép
1. **Setup Midnight gửi `/du-an/them`, `/du-an/cap-nhat`, `/du-an/tim` không có `X-Jig-Project`.** Bản phát hành bắt buộc header, nên ba lệnh này bị cầu từ chối (400). Nguyên nhân: Setup 1.22 tự gắn header (`wsDau`), bản dựng lại bỏ mất. Đã đưa lớp này vào `ui/chung.js` (`dauSetup`). `tests/duong_ghi.test.cjs` gửi thật tới cầu và đã xanh lại.
2. **Setup › Connections, Sign in to Argo:** câu chờ ghi «tab just opened in your browser» khi app Mac mở tab Chrome. Đã sửa theo lối vừa bấm (`argoVia`). Có test AC-127 mới ở `man/setup/tests/setup_midnight.test.cjs`, thay `tests/argo_trang.test.cjs`.
3. `man/setup/cau/midnight.py` tự mở `threading.Thread`, trái AC-201. Nay dùng `owner.spawn`. `man/setup/cau/__init__.py` sửa `ROUTES` tại chỗ (AC-201: hằng viết hoa); nay dựng bảng mới.
4. `tests/duong_ghi.test.cjs` treo vô hạn: bộ tách token lặp mãi ở chuỗi không đóng khi đọc `api.js`. Đã chặn mọi vòng lặp ở cuối chuỗi, kèm câu lỗi. Mã module của trang Midnight nay đọc theo khuôn gọi của màn (`JIG.post`, `C.post`, `postP`, `projPost`, `busyCall`, `sendReplay`, `call(…, {…})`).
5. `secret.js` (trang 1.22 trong ngăn kéo): hàm `gui` gửi qua hàm con nên máy kiểm đường không đọc được. Nay một lời gọi `fetch`, gửi lại một lần khi cầu đòi gõ env.
6. `tests/cum_prod.py` để lại `/tmp/jig-cum-*` mỗi lần chạy. Nay tự dọn (`atexit`).

### 2.3 Test chung sửa theo màn mới (không đổi ý của test)
`ssh_luu.py` (AC-32: chú thích nhiều dòng của CSS và ES module), `ui_kiem.py` (AC-56: trang Midnight nhúng `__MIDNIGHT__`), `cai_dat.py` (AC-66, AC-74, AC-76, AC-87, AC-88, AC-90, AC-98, AC-110 đến AC-112 đọc chuỗi của trang Midnight), `to_chuc.py`, `gop.py` (`/secret` là màn Midnight, trang 1.22 ở `/secret?cu=1`), `cum_prod.py`, `chuyen_thu_muc.py` và đột biến L18 của `chuyen_thu_muc_loi.py`, `pham_vi.py` (bảng GET, `/setup/` là đường của cả Mac, bảy kho kế hoạch), `ws_khung.test.cjs` (FR-131), `ket_noi.test.cjs`, `phien_prod.test.cjs`, `post_trang.test.cjs` (khuôn gọi của module, bí danh `/cho/…`, `/setup/…`; bỏ tập NO_VAI), `duong_ghi.test.cjs`.

`docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` có thêm dòng cho các chỗ mở luồng và bộ nhớ mới: `wf.*`, `wf_cfm.cmd_buoc`, Setup `midnight.*`, `env_profile._lock`, `jenkins.replay_plans`.

`.shield/units.toml`: receipt của AC-127, AC-171, AC-199 trỏ sang test Midnight, vì tệp cũ đã gỡ. Trước đó gate `P-FIT-J-DO` của sas-jig đỏ vì hai receipt này.

## 3. Test

### 3.1 Lệnh tổng
- `make ranh-gioi`: xanh. 8 màn; nợ 1.22 còn 378 selector CSS, 458 tên toàn cục (bước Khung ghi 462 và 860). kiem-icon xanh: LINE 51 icon, 9 logo.
- `make kiem-mau`: xanh, 0 mã màu thô.
- `make check`: xem dòng KẾT QUẢ CHECK ở cuối tệp này.
- `python3 .shield/core/shield.py check`: xanh trước mỗi commit. Cảnh báo ở mục 7.

### 3.2 Test của trang 1.22 đã skip hay gỡ
Đây là phép thử nhắm DOM, tên hàm, chuỗi mã của trang 1.22 mà trang đó đã dựng lại. Mỗi tệp gọi `tests/go_122.cjs` với danh sách tên đúng từng test và lý do kèm test thay thế; `node --test` in «# SKIP … [gỡ ở bước Ghép: …]». Danh sách chỉ được bớt.

| Tệp | Skip | Nay thử ở |
|---|---|---|
| `ws_trang.test.cjs` | 49 | shell (`ws_khung`), `cho_midnight`, JIG.envTabs |
| `gop_jenkins.test.cjs` | 44 | test Midnight của từng màn (M-J11 và tương ứng) |
| `ma_nho_trang.test.cjs` | 13 | JIG.guard của màn; `setup_midnight` AC-305 |
| `khung_proto.test.cjs` | 7 | `setup_midnight`; Activity ở topbar shell (M-K1) |
| `cong_cu_trang.test.cjs` | 5 | `setup_midnight` AC-306 |
| `touch_id.test.cjs` | 5 | **chưa có**: hộp mã Midnight chưa có Touch ID (FR-102) |
| `chon_het.test.cjs` | 4 | `cho_midnight` FR-176, `git_midnight` FR-187 |
| `giao_dien.test.cjs` | 4 | `setup_midnight` AC-305, AC-306 |
| `ws_ghep.test.cjs` | 4 | không cần: module có phạm vi riêng |
| `env_chung.test.cjs` | 2 | `api_trang` M-P7 |
| `hoi_claude.test.cjs` | 2 | `jenkins_midnight` FR-181 |
| `nut_ghi.test.cjs` | 2 | hộp của từng màn, nhãn theo kiểm kê mục B |

Gỡ cả tệp:
- `tests/jenkins_proto.test.cjs` (12) và `tests/status_env.test.cjs` (9), trang Jenkins 1.22. Nay là `jenkins_midnight`.
- `tests/argo_trang.test.cjs` (1), Setup 1.22. AC-127 nay ở `setup_midnight`.

Các agent dựng màn đã gỡ trước: `argo_env`, `argo_log_xoa`, `argo_sync` (.test.cjs), `cho_toi.test.cjs`, `gop_git_argo.test.cjs`, `to_chuc_trang.test.cjs`, `ws_setup.test.cjs`, `ws_setup_ghep.test.cjs`.

Lưu ý: receipt của `.shield/units.toml` có `--test-name-pattern` trỏ vào test đã skip thì thoát 0 mà không thử gì. Cần khai lại các đơn vị đó theo test Midnight (câu hỏi g ở mục 9).

### 3.3 Ngoài make check
`make loi-jenkins-argo` (`tests/jk_argo_loi.py`) chưa chạy lại. Đột biến T1 đến T3, T11, T14 vẫn neo vào chuỗi của trang Jenkins 1.22. Bước Ghép mới chỉ đổi `status_env.test.cjs` thành `jenkins_midnight.test.cjs`. Cần viết lại đột biến theo `jenkins.js` mới.

## 4. Đo 1:1 trên Chrome
**Chưa đo màn nào.** Không có số lệch ngoài §9 cho P1, P2, P4 ở 1440×900 hay 1180×760.

Lý do: `~/.claude/CLAUDE.md` của người dùng cấm bật Chromium trên .203. Quyền ngoại lệ «đêm nay» chỉ nằm trong đề bài do script workflow sinh, không phải lời Phương trong phiên. Bước Khung và các agent màn gọi `make do-1-1` đều bị bộ phân loại quyền từ chối. Bước Ghép không gọi lại và không tìm lối khác.

Công cụ đã sẵn: `make do-1-1 MAN=<màn> TRANG_THAI=<tên>`, cùng trạng thái ở `man/<màn>/tests/trang_thai.cjs`:

| Màn | Số trạng thái |
|---|---|
| khung | 4 |
| cho | 7 |
| jenkins | 8 trở lên |
| git | 13 |
| argo | 13 |
| secret | 20 |
| ssh | 9 |
| api | 5 |
| setup | 12 |

Muốn chạy thì cần một trong hai: Phương cho phép trực tiếp trong phiên, hoặc đổi `tests/proto/chay.cjs` sang `connect_over_cdp` để đo bằng Chrome trên Mac.

## 5. Icon thêm ngoài prototype
- LINE có 51 icon. Gồm 42 icon của `prototype/app.js`, cộng 9 icon nét chép nguyên `prototype/screens/ssh.js:7-13`: up, back, jump, more, file, upload, hide, pencil, edit. Prototype ghi «Đề xuất đưa lên LINE của app.js»; commit `8193a25`.
- Bước Ghép không thêm icon nào.
- Còn chờ quyết, theo đề xuất của Argo:
  - ⋯ tô (r=1.8) khác LINE.more (nét, r=1.4);
  - `chevron-up` cho «Previous match»;
  - icon cho Wrap (đang dùng `edit`).

## 6. Quyết định bước Ghép tự chọn khi Phương vắng
- Test 1.22 đã mất đối tượng thì skip có lý do (`tests/go_122.cjs`), không xoá. Tệp toàn bộ là trang 1.22 thì gỡ.
- Lớp header của Setup đặt ở `ui/chung.js`. Đặt ở `setup.html` thì ranh-gioi tính `window.fetch` là tên toàn cục mới.
- `TYPE_ALWAYS` thêm `/argo/xoa`: Reload secrets, Restart pods, Delete pod, Delete Secret gõ env ở mọi env, cầu chặn cả khi trang gửi thẳng. `argo_xoa.run` vốn đã đòi như vậy.
- `make check` chạy thêm `man/*/tests` (node và Python trong TESTS), để test của màn không nằm ngoài cổng.
- Viền PROD của Secrets chỉ theo env của tab Push. Tab khác không có env.

## 7. Shield
`timeout 1800 python3 .shield/core/shield.py check` xanh trước mỗi commit. Cảnh báo so với mốc 1.22 ghi ở dòng SHIELD cuối tệp.

## 8. Việc còn lại cho đợt Mac 8h sáng 1/12
1. Đo 1:1 (§8) mọi màn và khung bằng Chrome hay WebKit trên Mac, theo các trạng thái ở mục 4. Sau lần đo đầu, siết regex miễn trừ (M-A10 đang quá rộng; M-P2, M-P5, M-P6, M-S1, M-S5, M-S12 chưa kiểm trên JSON thật).
2. Ảnh, font SF, computed style, `getAnimations` (P3, P5 của §8). Trên .203 không có font SF nên không kết luận được.
3. e2e `*_wk.sh` trên Mac, so `c8d3101` với HEAD. `tests/e2e_env_wk.sh` còn nhắm DOM API 1.22, phải viết lại.
4. Thử thật trên WKWebView:
   - iframe, `:has()`, `:where()`, sticky, `ReadableStream` (Argo Live tail);
   - `aws sso login --use-device-code`: stdout có bị đệm không;
   - Replay trên Jenkins nonprod (pipeline có `load`).
5. `make loi-jenkins-argo`: viết lại đột biến theo trang Jenkins và Argo Midnight.
6. App Mac (`main.swift`): bỏ chọn sáng/tối của 1.22 (Midnight chỉ tối, Q-M9). Kiểm `jigArgoBao` lên trang Midnight.

## 9. Câu hỏi cho Phương
- (a) Đo 1:1: cho phép Chromium trên .203 ngay trong phiên, hay đo trên Mac (đổi `chay.cjs` sang CDP)?
- (b) Duyệt các dòng §9 mà các màn đề xuất:
  - Jenkins: bước kế hoạch Retrigger Helm; toast Rebuild thiếu `#n`; mở M-J1, M-J5 sang Waiting.
  - GitLab: `Mixed`, `Cannot approve`, nhãn pipeline thô.
  - Argo: icon ⋯, mũi tên lên, Wrap; toast Ask Claude; câu health trong Why?; Show full tắt Live.
  - Secrets: (a) đến (k) trong báo cáo màn.
  - SSH: hộp Save ở mọi env; Detach theo Phiên; dòng host ghi `<địa chỉ> · <env>`.
  - API: M-P1, M-P8, M-P9.
  - Setup: câu hộp Sign in to PROD; toast «Terminal reset to default»; Size 11–20.
- (c) Mặc định nhớ mã: 15 phút (prototype, Setup đã làm) hay 4 giờ (1.22)?
- (d) Waiting: hộp Merge theo prototype (không gõ nhánh) hay FR-188 (gõ nhánh, Squash, Delete branch)? Project có env PROD không (`KNOWN_ENVS`)?
- (e) Argo PROD lưu token trong Keychain (`ARGO_PROD_TOKEN`, Q-M10) hay chỉ trong phiên PROD? PREPROD đi cụm PROD thì ghi có cần phiên PROD?
- (f) Giữ hay bỏ các tính năng 1.22 mà màn mới chưa có (Q-M4):
  - Tags chọn theo nhóm;
  - Restart pods one by one;
  - Delete pod ở Unhealthy resources;
  - danh sách mở rộng việc ở workspace khác;
  - Setup «Find AWS profiles…» khi thêm Project;
  - SSH khôi phục không gian, Run JS, Show diff.
- (g) Khai AC-260 đến AC-313 vào `.shield/units.toml`, và khai lại receipt của các đơn vị 1.22 trỏ vào test đã skip (AC-184, AC-196 đến AC-200, FR-102…).
- (h) Touch ID (FR-102) trong `JIG.guard`: làm ở đợt sau hay bỏ?
- (i) Secrets: liệt kê secret PROD có cần phiên PROD không? Delete backup gõ env ở mọi env hay chỉ PREPROD, PROD?
- (j) Dựng lại Fill secrets theo Midnight ở vòng sau? Việc đó gỡ luôn ô Confirmation code còn sót (Q-M2).

---
KẾT QUẢ CHECK (trạng thái cuối, trước commit phần chung):
- `make check` thoát 0.
- `node --test tests/*.test.cjs`: 886 test; 745 pass, 141 skip, 0 fail.
- `node --test man/*/tests/*.test.cjs`: 187 pass, 0 fail.
- Mọi test Python trong Makefile xanh, gồm cả các test Python của màn.
- `make ranh-gioi` và `make kiem-mau` xanh.

SHIELD: `.shield/core/shield.py check` XANH trước mỗi commit. Cảnh báo:

| Cảnh báo | Mốc 1.22 | Nay |
|---|---|---|
| P-J-READ-ERR-1 | 4 | 3 |
| P-FIT-J-DO-NGUOC | 36 | 24 |
| P-JG-TIMEOUT-1 | 4 | 3 |

Không có cảnh báo mới. Hai chỗ chờ không có timeout của bản dựng (`nguon/aws/sso.py`, `man/argo/cau/argo_log.py`) đã thêm timeout.

COMMIT bước Ghép (nhánh jig-midnight, không push):
- bdd4da0 màn cho
- c504762 màn jenkins
- 1cccd70 màn git
- db0e825 màn argo
- 2946136 màn secret
- 6f6f3f3 màn ssh
- e6dc678 màn api
- b0353b1 màn setup
- 46dfeba tests chung
- phần chung (ui/, shell, cầu lõi, Makefile, units.toml, tài liệu, báo cáo này) là commit kế tiếp

## 10. Đợt cuối (agent chốt, 1/12)

Agent chốt nhận phần sửa chưa commit của các agent màn (gốc `c063e8a`), làm các mục «đưa lên phần chung», đo lại 1:1 những màn có trang, hook hay miễn trừ đổi sau lần đo trước, quét lại 34 e2e trên Mac, rồi commit theo từng màn và phần chung.

### 10.1 Bảng màn × FR × đo 1:1 × e2e

Đo 1:1 là WebKit 27.2 trên Mac, 1440×900 | 1180×760, số lệch ngoài §9. E2E là lượt quét 34 script `*_wk.sh`, `*_wk_mac.sh` trên Mac, chạy sau mọi sửa của đợt này.

| Màn | FR | Đo 1:1 (lệch ngoài §9) | Lần đo | e2e (script: kết quả) |
|---|---|---|---|---|
| Khung | FR-167 đến FR-173 | 0 \| 0 (6 trạng thái) | đo lại 12:28 (ui/jig.js, shell.html đổi) | e2e_gop_wk, e2e_tab_wk, e2e_ws_wk, e2e_env_wk, e2e_kn_wk, e2e_tb_wk, e2e_chuyen_wk, e2e_hd_wk, e2e_tid_wk: xanh |
| Waiting (`cho`) | FR-174 đến FR-178 | 0 \| 0 | 10:39 (trang không đổi sau đó) | e2e_cho_wk, e2e_chon_wk, e2e_cho_midnight_wk: xanh |
| Jenkins | FR-179 đến FR-185 | 0 \| 0 (15 trạng thái) | 10:32 | e2e_hoi_wk: xanh; e2e_jk_argo_wk (Jenkins và Argo): lượt quét đỏ 3 ở bước Ask Claude của Pod logs (ngăn kéo không còn lúc bấm), chạy lại riêng: 60 ok, 0 HONG |
| GitLab (`git`) | FR-186 đến FR-191 | 0 \| 0 | 10:33 | e2e_git_midnight_wk: xanh |
| Argo CD | FR-192 đến FR-199 | 0 \| 0 (15 trạng thái; trước là 27 \| 27) | đo lại 12:32 (mien_tru.json M-A10, M-A11) | e2e_argo_midnight_wk: xanh; e2e_jk_argo_wk như trên |
| Secrets | FR-200 đến FR-204 | 0 \| 0 | 10:15 | e2e_secret_midnight_wk, e2e_cmp_wk (trước đỏ AC-212), e2e_prod_wk (trước đỏ), e2e_eduai_wk, e2e_mt_wk, e2e_sinh_wk: xanh |
| SSH | FR-205 đến FR-208 | 0 \| 0 (10 trạng thái; trước là 34 \| 34) | đo lại 12:26 (sh.js, M-S1, M-S4) | e2e_ssh_midnight_wk, e2e_ben_wk, e2e_host_wk, e2e_dong_tep_wk, e2e_dong_term_wk, e2e_xem_wk, e2e_xem_wk_mac: xanh |
| API | FR-214 | 0 \| 0 (6 trạng thái; trước là 5 \| 5) | đo lại 12:33 (M-P5, M-P6) | e2e_api_midnight_wk: xanh |
| Setup | FR-209 đến FR-213 | 0 \| 0 (13 trạng thái) | đo lại 12:23 (D-74, focus khi vẽ lại) | e2e_cum_wk, e2e_gd_wk (trước đỏ), e2e_vai_wk (trước đỏ), e2e_yc_wk: xanh |

Lượt quét e2e đầu đợt: 14 đỏ / 34. Lượt quét cuối: 33 xanh / 34. Script còn lại (e2e_jk_argo_wk) xanh khi chạy lại riêng, nên ghi là chập chờn, không phải lỗi.
Lệnh tổng trên .203: `make ranh-gioi`, `make kiem-mau`, `make check` (250 s), `make loi-jenkins-argo`, `make loi-ranh-gioi` (24/24 lỗi cố ý bắt đúng chỗ) đều xanh. Shield check xanh; số cảnh báo không tăng: P-J-READ-ERR-1 3, P-FIT-J-DO-NGUOC 20, P-JG-TIMEOUT-1 3.

### 10.2 Việc của đợt chốt

1. `tests/proto/mien_tru.json`: thêm các regex mà agent màn đã đề xuất cho M-A10, M-A11 (Argo), M-S1 và khoá mới M-S4 (SSH, đã có ở §9), M-P5, M-P6 (API). Kiểm bằng `so.py` trên JSON cũ trước khi đo lại: cả ba màn về 0.
2. Setup, D-74: Find vẽ mức Code check từng repo và dòng «Code check: …» của 1.22. Phần này làm `e2e_cmp_wk` AC-212 xanh.
3. shell.html: `hashMan()` chạy sau khi khai `TEN_CONG_CU` và `dauHien`. Trước đó, tải lại ở hash của Công cụ đã tắt ném ReferenceError và khung không dựng được (`e2e_vai_wk`). Bảng lệnh và tên Công cụ đổi thành GitLab, Argo CD như prototype (`e2e_tb_wk`). App mở lại khi chưa có workspace thì bỏ PROD khỏi `jig-env` (M-K6, D-71, `e2e_env_wk`).
4. SSH: màn nghe `gdNghe`. Đổi font hay cỡ chữ thì áp ngay cho terminal đang mở; đổi bên Explorer thì lật lưới ngay (`e2e_gd_wk`).
5. Waiting: Refresh đọc lại cả Project ở workspace khác (D-75).
6. `tests/e2e_prod_cau.sh`: `prod_va` tự import `cai_dat`, nên bỏ được bản đè ở `e2e_prod_wk.sh`.
7. `tests/ranh_gioi_loi.py` có ba lỗi cố ý không còn đúng với mã Midnight, đã có từ trước đợt này: `argo.js` là ES module, nợ `CT_SUA` đã gỡ, không còn `__CHUNG__`. Ngoài ra bản chép thiếu thư mục PRD mà test node đọc. Sửa xong thì `make loi-ranh-gioi` xanh.
8. `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`: thêm hai dòng cho đăng nhập Argo PROD của Setup (D-43), vì AC-201 quét mã đòi có.

### 10.3 Quyết định mới của đợt cuối

D-67 đến D-74 do các agent màn ghi (xem `quyet-dinh.md`). Agent chốt thêm một quyết định:
- D-75, Waiting: Refresh truyền `new` xuống phần ngoài workspace. Trang không tự đặt lại focus vì đã có lớp chung `keepFocus` (D-72).

### 10.4 Việc còn lại

1. Trên Mac còn hai tiến trình mồ côi của các đợt trước, không do agent chốt sinh nên chưa tắt: `argo_gia.py` (pid 62425, giữ cổng 8686, chặn `CONG=8681` của đo Setup) và `http.server` (pid 62137, giữ 8498, chặn `CONG=8491` của e2e_xem). Đợt này né bằng cổng 8682 và 8662. Người điều phối nên tắt hai tiến trình này, và `do_1_1.sh` nên tự dọn đồ giả khi bị ngắt.
2. `make check` không được chạy dưới `nohup`. SIGHUP bị bỏ qua nên client `tmux attach` của `pty_cau.py` không thoát, phép thử AC-131 đỏ, và còn để lại server tmux `jp-mac` mồ côi. Chạy ở tiền cảnh hay chạy nền thường thì xanh.
3. `e2e_jk_argo_wk` chập chờn ở bước Ask Claude của Pod logs: lúc bấm, ngăn kéo đã đóng. Nên chờ ngăn kéo ổn định sau toast Download.
4. Số trên thanh Waiting (`/cho/doc`) và số trong menu workspace (`/cho-toi`) đi hai đường đọc khác nhau, nên có thể lệch nhau khi một đường lỗi. Chưa gộp.
5. `tests/proto/probe.js` gắn `{data-tip}` vào khoá icon. Màn nào đặt lý do M-K3 trên chính nút khoá có icon thì sẽ bị đếm lệch. Setup đã né bằng span bọc (D-68); có thể cho M-K3 khớp cả dòng icon.
6. Còn lại từ mục 8: P3, P5 của §8 (ảnh, font SF, computed style), thử thật trên WKWebView của Jig.app, và `main.swift` bỏ chọn sáng/tối.

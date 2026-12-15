# XÉT jig-svc-vo: AC-509, AC-510 (PV-1, PV-2), Q1-6 — 2026-12-10, chỉ đọc

Mã xét: worktree jig-app-tang-toc-2 (= origin/main 7f9388d). Số dòng `shell.html` ở đây; trên origin/perf/tang-toc-2026-12-08 và origin/feat/bo-phien-prod-2026-12-08 các dòng sau :529 lệch +2 (AC-460 thêm 2 dòng ở `nhip`), trước :529 giữ nguyên.
Test nền: `node --test tests/ws_khung.test.cjs tests/ws_cua_so.test.cjs` 83/83 xanh. Không chạy app, không e2e.

## Chồng nhánh
- **Nhóm 1 (AC-460):** chỉ sửa `shell.html:529` (`nhip` dừng khi app ẩn) và `cau/activity.py`, `cau/connections.py`. Không chạm vùng của AC-509/510 (:286-288, :460-500, :599, :649, :1037, :1341). Không xung đột.
- **Bỏ phiên PROD (origin/feat/bo-phien-prod):** chưa sửa `shell.html` ngoài AC-460. Theo plan của tôi ở PRD đó: AC-368 gỡ `pp.onclick` (:682, một lối mở Setup), AC-369 thêm `JIG.openSetup(dich)` → `shellCall('jigMoSetup', dich)` (lối mở Setup mới, chưa có mã). AC-365 (Setup) thêm lối `#api/keycloak` (API owner nêu). **Ràng buộc:** `jigMoSetup` của AC-369 phải đi qua `jigSetup` (chờ nạp) của AC-509; làm AC nào trước cũng được, AC sau phải giữ điều này.
- **Chỉ báo tác vụ (feat/chi-bao-tac-vu):** chưa có mã (nhánh = 7f9388d; chỉ có PRD chưa commit ở worktree jig-app-chi-bao). Các AC của nó (AC-470..473, 476) thêm khối mới ở `shell.html` (`#tb-tv` prepend, lớp `.chay` trên rail), `ui/jig.js` (`JIG.task`, `jigTasks`, `pagehide`) — khác hunk, xung đột chữ thấp. Tương tác nghĩa:
  - AC-510 gỡ hay nạp lại khung ẩn sẽ giết tác vụ đang chạy trong khung đó. Plan chi-bao cho `jigDangDo` tính cả tác vụ ⇒ `doCua()` (:462) thấy, khung được giữ (đường `giu` sẵn có). Nếu AC-510 vào trước AC-470: hôm nay `napMoi` đã nạp lại mọi khung (giết mọi việc), nên AC-510 không làm tệ hơn.
  - `pagehide` của chi-bao báo rỗng khi khung bị gỡ — khớp với cách gỡ đề xuất ở dưới.

## AC-509 (PV-1) — ĐỒNG Ý, sửa chữ. Cỡ M. Không chạm lõi, không stack.
Hiện hành:
- `shell.html:286` `LUOI = ['/git','/argo']`; `:705` dựng iframe: `src` cho cho, jenkins, secret, ssh, api, cai-dat ⇒ 7 tài liệu lúc mở app (shell + 6). `:288 napKhung` và `chuyen` (:268) đã nạp khung `data-src` khi vào màn; `nap()` (:467) với khung chưa nạp chỉ cập nhật `data-src` ⇒ đổi Project trước khi mở vẫn nạp đúng Project. Cơ chế đủ, chỉ cần thêm `/secret`, `/api`, `/cai-dat` vào `LUOI`.
- Setup nạp là gọi ngay `GET /setup/m` (setup.js:87, :121) và `POST /setup/kiem-het` (setup.js:131) — nguồn của `/setup/*` lúc mở app. Shell tự nó không gọi `/setup/*`.
- Lối gọi thẳng vào Setup, phải chờ khung nạp:
  - `:1037 moSetup` (⌘, — FB:124 vào phần tử đầu) gọi `contentWindow.moDau?.()` ngay ⇒ nạp muộn thì mất. Phải qua `jigSetup`.
  - `:1341 sua` (Connections › Fix in Setup) gọi `moO?.(r.sua)` ngay ⇒ nạp muộn thì mở Setup ở tab mặc định, không tới đúng ô. Phải qua `jigSetup`.
  - `:651 jigMoWs`, `:1160 Appearance` đã qua `jigSetup` (:649, chờ `load`) — đúng.
  - `:682 pp.onclick` — AC-368 gỡ. `ui/cong-cu.js:44 moSetupO` không còn ai gọi (mã chết; gỡ cùng AC này hoặc AC-369).
  - Hash `#setup/<tab>` (hashMan :336, sm.js:117 `top.location.hash='setup'`) đi qua `chuyen` → `napKhung`, Setup đọc `JIG.sub()` lúc render — đúng.
- Setup lúc nạp còn `applyRail()` (setup.js:90-94): đồng bộ «Tools on the rail» từ cầu vào `jig-m-rail-an`. Nạp muộn thì rail dùng bản `localStorage` lần trước (FR-213 ghi ngay khi Save, nên chỉ lệch khi dữ liệu WebKit bị xoá). Chấp nhận được; nêu để Setup owner biết.
- SSH: chủ SSH phản đối nạp muộn (xet/jig-svc-ssh.md: thanh bên `#ssh-nav` :711-1023 nối thẳng vào iframe). Tôi đồng ý: giữ SSH nạp ngay. ⇒ mục tiêu 4 tài liệu (shell, cho, jenkins, ssh) — falsifier «> 4» của PRD đã đúng với SSH ở lại.

Chữ đề xuất:
> **AC-509** (FR-274, M; PV-1): mở app chỉ nạp ngay Waiting, Jenkins và SSH (thanh bên SSH nối vào khung); Secrets, API, Setup nạp khi mở lần đầu. Mọi lối mở Setup tại một mục (⌘, Open Setup, Connections › Fix in Setup, Appearance, Workspaces, và `jigMoSetup` của AC-369) chờ khung nạp xong rồi mới gọi vào trang. Khung chưa nạp không chặn đổi Project và không tính vào việc dở.
> - Trước (ĐO byte, 7f9388d): 7 tài liệu, 1,34 MB HTML, có `GET /setup/m` và `POST /setup/kiem-het` lúc mở app.
> - Falsifier: (a) test DOM (`tests/ws_nap.cjs`): mở ở `#jenkins` mà khung nào ngoài ct, jk, ssh có `src` thì sai; (b) ⌘, khi Setup chưa nạp mà sau `load` không gọi `moDau`, hay Fix in Setup không gọi `moO(<mục>)`, thì sai; (c) e2e (WebKit Mac, hay Chromium trên .203 với cầu chỉ-đọc): mở app ở Jenkins, đếm `performance` mọi khung: > 4 tài liệu hay có request `/setup/*` trước khi bấm Setup thì sai. Gỡ sửa thì (a) quay về 6 khung.

**Nạp muộn có làm màn hiện khác lúc đang nạp không: CÓ — cần hỏi Authority.** Lần đầu mở Secrets, API, Setup trong phiên (và với AC-510: lần đầu mở mọi màn ẩn sau khi đổi Project) người dùng thấy trạng thái đang nạp của trang thay vì màn đã sẵn:
- Setup: khung xương (setup.js:103 `[0,1].map` placeholder) tới khi `/setup/m` về (Keychain 9 lần `security` + dò công cụ; trên Mac cỡ 0,3–1 s, chưa đo).
- Secrets: trạng thái đọc danh sách tới khi `sm-ds` về (AWS qua VPN, có thể vài giây; trước đây đã đọc nền lúc mở app). Đệm sm-ds 10 phút của AC-451 (Nhóm 1) làm lần mở sau nhanh.
- API: khung trống tới khi `/api/trang` về (cục bộ, nhanh).
- Git, Argo đã cư xử như vậy từ FR-126. Không đổi giao diện tĩnh; nếu Authority muốn một chỉ báo chung lúc khung đang nạp (vd `.empty`/skeleton của ui/ phủ lên iframe tới `load`) thì đó là thêm thành phần, cần prototype — đề xuất KHÔNG làm, giữ như Git/Argo.

## AC-510 (PV-2) — ĐỒNG Ý, sửa chữ và falsifier. Cỡ M. Không chạm lõi, không chủ khác, không stack.
Hiện hành:
- `:599 napMoi` nạp lại mọi khung đã nạp (trừ Setup khi `hoi:false`); dùng chung cho đổi **Workspace** (`doi` :622) và đổi **Project** (`doiDa` :640). ⇒ AC phải nói cả hai.
- Đổi Workspace: màn đích chọn SAU `napMoi` (`sang(...)` :623). ⇒ «màn đang hiện» phải hiểu là màn đích; `chuyen` → `capMan` (:490) / `napKhung` lo nạp nó.
- Jenkins phải nạp lại cùng Waiting: `jigDuAn` (:495) khi chưa có workspace lấy Project từ trang Jenkins; `roiDa` (:515) đọc `jigBuildDo` của Jenkins; FR-126 giữ Jenkins sống cho báo build xong và Dock. ⇒ tập nạp lại = {ct, jk, màn đích}: ≤ 3 khung (2 khi màn đích là Waiting hay Jenkins). Falsifier «> 2» của PRD sẽ đỏ oan.
- **Bẫy giữ tài liệu cũ sống:** nếu khung ẩn chỉ bị đánh dấu lệch mà vẫn sống, nó vẫn gửi request mang header Project cũ: `maKhap` (ui/chung.js:130) bắt MỌI khung GET `/ma/nho` sau mỗi POST, cộng handler focus. Ở chế độ chưa có workspace, `lech()` (:484) so `e.da` với `daCua` đều rỗng nên không thấy đổi Project (hôm nay phải ép `buoc=!coWs()`, :640). Chủ API cũng nêu: chỉ gọi `show()` khi mở lại thì hiện Project cũ (xet/jig-svc-api.md).
- ⇒ Cách làm đề xuất: khung ẩn không có việc dở (`doCua` rỗng; sau AC-470 gồm cả tác vụ) thì **trả về trạng thái chưa nạp** (`data-src` = địa chỉ mới, `src` = about:blank); `napKhung` sẵn có nạp nó khi mở. Khung có việc dở giữ đường `giu` hiện có (`capKhung` :485). Không cần dấu lệch mới, không request Project cũ, nhả bộ nhớ.
- SSH ngoài `TRANG` (:460) nên không bị nạp lại — giữ nguyên (chủ SSH đề nghị thêm vế khoá).
- Tuỳ chọn cùng AC: `jigNapLai` (:491, Setup gọi ở setup.js:519, 590, 906, 942, 1002) đang nạp lại tới 6 khung ẩn trong khi người dùng đang ở Setup — áp cùng luật (ct, jk nạp lại; khung khác về chưa nạp). Nếu lead muốn giữ AC nhỏ thì bỏ.

Chữ đề xuất:
> **AC-510** (FR-274, M; PV-2): đổi Project hay Workspace chỉ nạp lại Waiting, Jenkins và màn sẽ hiện; khung khác đã nạp mà không có việc dở thì trở về chưa nạp và nạp theo Project mới khi mở; khung có việc dở giữ như hiện nay. SSH không bị nạp lại.
> - Falsifier: (a) test DOM: đang ở Secrets (đã mở Git, API, Setup) đổi Project mà > 3 khung nạp lại, hay khung gt/ap/cd còn tài liệu cũ (không về `data-src`) thì sai; (b) chưa có workspace, đổi Project rồi mở API: `JIG_DU_AN` của API là Project cũ thì sai; (c) sau khi đổi, một POST bất kỳ mà có request mang `X-Jig-Project` cũ thì sai; (d) đổi Project hai lần mà khung SSH nạp lại thì sai; (e) Secrets có thay đổi chưa lưu thì vẫn giữ và báo như hiện nay (test `giu` sẵn có xanh).
> - Trước (SUY từ :599): 6 khung nạp lại khi đã mở đủ.

Test phải sửa (của tôi): `tests/ws_khung.test.cjs:194` (đòi `'ct jk gt sm ap cd'`), các ca AC-205 ở `tests/ws_cua_so.test.cjs:17, :62, :218, :231`. Đây là test biên nhận của AC-198, AC-205 ⇒ lead chạy lại biên nhận hai AC đó sau khi sửa.

## pham-vi.md
Không cần khai thêm: AC-509/510 chỉ đổi trạng thái JS của shell (map `KH` đã có), không thêm luồng, tiến trình hay bộ nhớ ở cầu. Nếu Q1-6 chọn xoay vòng thì khai dòng «tệp nhật ký xoay vòng» cho `cau/activity.py`.

## Q1-6 (xoay vòng `fa-cau-jenkins.log`) — ý kiến: KHÔNG xoay ở PRD này.
- Người viết và người đọc đều là `cau/activity.py` (của tôi): `log_event` (:27) ghi, `all_actions` đọc.
- Sau AC-460 (đã ở origin/perf), `all_actions` đọc `fa-cau-jenkins.log` theo dòng và **dừng ở dòng đầu có giờ ≥ dòng JSON đầu** ⇒ chỉ đọc phần trước 1.7.5, phần cố định. Phần lớn dần không còn được Activity đọc. ĐO ở AC-460: 500k dòng 143–187 ms. Lý do hiệu năng cho xoay vòng đã hết.
- Xoay vòng ngây thơ làm mất lịch sử thao tác trước 1.7.5 khỏi Activity (dòng cũ nằm ở đầu tệp, bị đẩy ra trước). Nếu Authority muốn giới hạn đĩa: trước tiên tách một lần các dòng thao tác cũ sang tệp đóng băng (vd `fa-cau-jenkins.cu.log`) mà Activity đọc, rồi mới xoay `fa-cau-jenkins.log` theo cỡ. Cỡ S–M, tách AC riêng.
- Đáng hỏi hơn: `jig-thao-tac.jsonl` (ACTIONS_FILE, :34) vẫn đọc trọn mỗi lần mở Activity và lớn dần (60k dòng ≈ 12 MB). Chưa đau (một lần `json.loads`), chưa cần AC; ghi lại để đo khi có máy thật.

## Câu hỏi cho Authority
- Q mới (gộp vào AC-509/510): chấp nhận lần đầu mở Secrets, API, Setup (và màn ẩn sau khi đổi Project) thấy trạng thái đang nạp của trang, như Git/Argo hiện nay? Đề xuất: có, không thêm chỉ báo mới.
- Đồng ý với chủ SSH: thêm Q1-7 «SSH ở lại nạp ngay» (ý tôi: có).

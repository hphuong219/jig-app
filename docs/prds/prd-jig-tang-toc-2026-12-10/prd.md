---
title: "Jig: tăng tốc Nhóm 2 — lõi, Keychain, Git, Jenkins/Waiting, Khung, Argo, Secrets"
status: Q1, Q2 duyệt (2026-12-10); chờ PR #16 vào main rồi LÀM
created: 2026-12-10
---
# PRD: tăng tốc Jig, Nhóm 2

Lời Authority, nguồn XÉT và dải số: xem `yeu-cau.md`. Nhóm 1 (AC-450..AC-460, PR #16) không làm lại ở đây. Báo cáo XÉT PRD của từng chủ: `xet/<chủ>.md` (tệp:dòng hiện hành, số đo lại ngày 2026-12-10).

## 1. Mục tiêu và người dùng
- Người dùng: Developer, Release approver, DevOps (`docs/prds/personas-*.md`). Cả ba mở app nhiều lần mỗi ngày, Approve/Merge theo lô, đọc Jenkins, Argo, Secrets qua VPN.
- Mục tiêu: bớt thời gian chờ ở các đường nóng đã đo, không đổi khuôn JSON, không đổi tên hàm (`connections._check`, `setup_check`, `board.forget`, `kc_card` giữ nguyên). Giao diện chỉ khác ở chỗ ghi rõ (AC-509, AC-510, AC-515).
- Ba nguyên nhân chính: gọi lần lượt khi gọi song song được; mỗi lệnh một tiến trình Python mới, biên dịch lại mã và đọc Keychain 4–6 lần; đọc lại cả danh sách khi chỉ cần vài mục.
- Số đo: trên .203 với dịch vụ giả trễ 100–200 ms mỗi lời gọi. Đo được trên Mac thì ghi thêm.

## 2. Quyết định
- D-110: mọi AC có số đo trước và sau trên dịch vụ giả ở .203, đo bằng test đơn vị hoặc script đo nằm trong repo; falsifier là ngưỡng số hoặc số đếm.
- D-111: cầu **không** giữ giá trị token trong bộ nhớ (FR-100 giữ nguyên). Chỉ đệm cờ có/không và exp, TTL 20 s, không đệm lỗi. (Q1-1.)
- D-112: kiểm quyền PROD không chạy trong lượt poll: lượt poll chỉ đọc đệm, kiểm nền khi đệm quá 60 s; kiểm theo build/job thì trong cùng pool song song của AC-506, khoá đệm là id user Jenkins (không phải token). (Q1-11 chốt: đệm ở cầu 10 phút, kiểm lại lúc POST; plan AC-374 của PRD bỏ phiên PROD sửa theo.)
- D-113: giữ kết nối TLS giữa các lần gọi (cỡ L) **không** làm ở PRD này; PRD riêng, đo TLS trên Mac qua VPN trước. (Q1-5.)
- D-114: nhiều AC ở đây sửa cùng chỗ với PRD bỏ phiên PROD (nhánh feat/bo-phien-prod-2026-12-08). Thứ tự ở §7 là ràng buộc, không phải gợi ý.

## 3. Yêu cầu chức năng
- FR-270 (Lõi): cầu không bỏ kết nối khi nhiều request đến cùng lúc; mã Python không biên dịch lại mỗi lần chạy.
- FR-271 (Keychain): mở Setup và mỗi tiến trình con không hỏi `security` lặp lại cho cùng một token.
- FR-272 (Git): Approve/Merge chỉ kiểm và đọc lại đúng các MR đã tick; danh sách Open gom lời gọi; tag có đệm ở cầu.
- FR-273 (Jenkins/Waiting): đọc build chờ song song; Approve chỉ đọc lại các build đã tick.
- FR-274 (Khung): mở app không nạp Secrets, API, Setup; đổi Project/Workspace chỉ nạp lại màn cần.
- FR-275 (Argo): thao tác một app không đọc lại cả danh sách app; log không kéo theo Why?; lô Restart không đọc lại bảng sau mỗi app; Restart không hỏi can-i lặp; ô tìm log không dựng lại toàn bộ.
- FR-276 (Secrets): dò profile trong một tiến trình.

## 4. Tiêu chí nghiệm thu

### Lõi (jig-svc-loi)
- **AC-500** (FR-270, S): `ThreadingHTTPServer.request_queue_size = 128` trước khi tạo server (`cau/main.py:35`), không đổi chuỗi bị `tests/bat_bien.py` khoá. Test trong `tests/LOI`.
  - Trước (ĐO 2026-12-10): 20 request đồng thời có request 1,02–1,06 s. Sau (ĐO thử): 2–6 ms.
  - Falsifier: 20 GET `/phien-ban` đồng thời × 5 vòng, có request > 500 ms là sai.
- **AC-501** (FR-270, S): `app/main.swift` bỏ `PYTHONDONTWRITEBYTECODE`, đặt `PYTHONPYCACHEPREFIX` = `NSHomeDirectory()` + `/Library/Caches/Jig/pyc` (không dùng `~`).
  - Trước (ĐO .203): mỗi lệnh `jenkins_cfm.py` 0,32 s; sau 0,087 s. Lần mở đầu sau khi cài chậm thêm ~1,1 s (biên dịch vào prefix).
  - Falsifier: test tĩnh thấy còn `PYTHONDONTWRITEBYTECODE` hoặc prefix có `~`; e2e Mac: bundle có `.pyc`, `codesign --verify` hỏng, hoặc thư mục cache không có pyc sau lần mở thứ hai. Thời gian chỉ ghi `do.md`, không làm falsifier.

### Keychain (jig-svc-setup; jig-svc-argo)
- **AC-502** (FR-271, M): `keychain.py` đệm cờ có/không và exp theo tên, TTL 20 s, không đệm lỗi, không chứa value; `put`/`delete`/Check everything xoá đệm; `cai_dat.migrate_argo_file` xoá đệm. `cai_dat.status`, `midnight.units` đọc đệm; bỏ lần `status` thừa trong `midnight.view`.
  - Phần Argo (S): `argo_token.status` đọc exp từ đệm; `nguon/argo/login.py` bỏ đệm khi đăng nhập xong (:78, :99), vì đăng nhập ghi Keychain từ tiến trình con.
  - Trước (ĐO, `security` giả): `/setup/m` = 9 lần, `/ket-noi` = 4.
  - Falsifier: `/setup/m` lạnh > 5 lần, ấm > 0; `/ket-noi` > 0; sau `forget('gitlab')` hay đăng nhập Argo xong mà `/setup/m`/chip chưa thấy trạng thái mới ngay; đệm chứa value.
- **AC-503** (FR-271, M): mỗi tiến trình con đọc mỗi token tối đa một lần. Bước 1 (chỉ `keychain.py`): `keychain._con` — tiến trình con không đọc Keychain lần hai. Phần Argo (S): 2 lần đọc ngoài `export_env` trong `argo_token.py` đi qua cùng đệm. Bước 2 (`security -i` gom một lần) chỉ làm khi đã đo định dạng trên Mac bằng keychain tạm (Q1-2).
  - Trước (ĐO): tiến trình con có `export_env` 4 lần `security`; tiến trình con Argo 6 lần.
  - Falsifier (bước 1): một tên token đọc > 1 lần trong một tiến trình con; tiến trình con Argo nonprod > 4 lần, prod > 5 lần (ARGO_PROD_TOKEN không nạp sẵn); Argo prod > 2 lần (bước 2); ca thử 16 tổ hợp có/không token cho kết quả khác bản cũ. `tests/fake_security.py` (mồ côi) học thêm `find` trong `-i`.

### Git (jig-svc-git)
- **AC-504** (FR-272, M): Approve, Merge, Merge nhiều chỉ kiểm trước và đọc lại đúng các MR đã tick, trong một tiến trình `gl_cmd`, đọc song song. Merge vẫn gửi lần lượt, dừng ở MR hỏng đầu. Câu lỗi giữ nguyên. Approve từ Waiting không nhanh hơn nhờ AC này (Waiting vẫn đọc `gl.mr_list`).
  - Trước (ĐO, 30 MR mở, trễ 0,15 s): approve 1 = 65 lời gọi, 3,3 s; approve 20 = 141 lời gọi.
  - Falsifier: approve 1 > 7 lời gọi hoặc > 1,2 s; approve 20 > 125 lời gọi hoặc > 12 s (> 5 s nếu Q1-4 gật); `mr_duyet.py`, `mr_gop.py` đỏ.
- **AC-505** (FR-272, S–M): Open lấy pipeline, approvals, quyền merge qua lô GraphQL (bỏ điều kiện ở `gl_cmd.py:223`); discussions REST chạy song song với GraphQL; MR mà danh sách báo `checking`/`unchecked`/`preparing`/`approvals_syncing` hay GraphQL không trả thì đọc chi tiết REST như cũ.
  - Trước (ĐO, n=60): 182 lời gọi, 3,9 s.
  - Falsifier: > 65 lời gọi hoặc > 1,8 s; `gl_lenh.py` đỏ; bảng khác bản cũ trên dữ liệu giả.
- **AC-508** (FR-272, S; tag tạo ngoài Jig hiện chậm tối đa 60 s — Q2): `/tags` (`man/git/cau/mr.py:189-193`) đệm 60 s theo (Project, repo) ở cầu; lỗi GitLab trả `loi`, không đệm; tạo tag thành công thì bỏ đệm repo đó. Trang Jenkins **không** đệm (tag mặc định UAT phải là tag mới nhất).
  - Falsifier: mở drawer Trigger lần hai trong 60 s mà đếm > 0 tiến trình con `tags`; GitLab lỗi mà trả `tag: []` không có `loi`; tạo RC tag rồi mở Trigger UAT mà thấy tag cũ.

### Jenkins và Waiting (jig-svc-jenkins; jig-svc-cho là bên dùng)
- **AC-506** (FR-273, M): `waiting_read` đọc build chờ song song (pool ≤ 6), hai cụm song song, Jenkins và GitLab trong `read('all')` song song. Lỗi một cụm (kể cả `SystemExit`) không làm mất cụm kia. `set_pause` (`jenkins_cfm.py:81`) chịu được nhiều luồng (ghi lại rồi phát theo thứ tự như AC-453). Phần Waiting không sửa mã.
  - Trước (ĐO 2026-12-10, 8 chờ + 6 chạy, trễ 0,15 s): 34 lời gọi, 5,26 s. Nguyên mẫu song song: 0,75 s.
  - Falsifier (script đo nằm trong repo): > 1,5 s; số lời gọi tăng; JSON khác thứ tự; cụm PROD lỗi 401 mà mất build nonprod; `cho_duyet.py` đỏ.
- **AC-507** (FR-273, S, jig-svc-jenkins): lệnh `waiting_read doc-url` và `waiting_src.read_urls(project, pairs)` chỉ đọc lại các build đã tick (2 lời gọi mỗi build), bỏ qua tạm ngừng 15 phút, build PROD luôn đọc mới quyền submit lúc POST (Q1-11). (Gate chỉ còn ở đường 1.22 không trang nào gọi; không sửa gate.)
- **AC-520** (FR-273, S, jig-svc-cho): `approve.py` `answer_waiting` dùng `read_urls` thay cho đọc toàn bộ Jenkins mỗi lần POST (`approve.py:144`).
  - Falsifier: Approve 1 build trong 8 build chờ mà số lời gọi Jenkins lúc POST > số của 1 build + 2 mỗi cụm.

### Khung (jig-svc-vo; Setup, Secrets, API xác nhận đã xét)
- **AC-509** (FR-274, M; PV-1): Secrets, API, Setup nạp khi mở lần đầu (thêm `/secret`, `/api`, `/cai-dat` vào LUOI, `shell.html:286`). Waiting, Jenkins, SSH nạp ngay (Q1-7). ⌘, (`shell.html:1037`) và Fix in Setup (`:1341`) đi qua `jigSetup` để chờ khung nạp xong. Khung chưa nạp không tính là việc dở, không chặn đổi Project.
  - Trước (ĐO byte): 7 tài liệu, 1,34 MB HTML, có `/setup/*` và `/api/*` lúc mở app.
  - Falsifier: mở app ở Jenkins mà > 4 tài liệu màn, hoặc có request `/setup/*` (trừ `/cai-dat/trang-thai` do shell gọi) hay `/api/*`; mở API lần đầu mà khác đúng 1 `/api/trang` + 1 `/api/bien`; ⌘, hay Fix in Setup lúc Setup chưa nạp mà không mở đúng mục.
- **AC-510** (FR-274, M; PV-2): đổi Project hoặc Workspace chỉ nạp lại màn đang hiện, Waiting và Jenkins (`jigDuAn`, `roiDa` đọc trang Jenkins); khung ẩn không có việc dở trở về trạng thái chưa nạp, khung có việc dở giữ như nay. SSH không nạp lại. Chạy lại biên nhận AC-198, AC-205 (sửa `ws_khung`, `ws_cua_so`).
  - Falsifier: > 3 khung nạp lại; mở Secrets hay API sau đó mà thấy Project cũ hoặc có request mang header Project cũ (kể cả qua `maKhap`); tài liệu `/ssh` tải lại hoặc tab terminal mất sau hai lần đổi Project.

### Argo (jig-svc-argo)
- **AC-511** (FR-275, S–M; P1): ánh xạ app → (repo, env) ở khoá đệm riêng, sống tới 10 phút (Q1-3), không bị xoá khi ghi; thao tác một app không gọi `app-ds` khi app đã có trong ánh xạ. Mọi lần ghi vẫn đọc lại app trước khi gửi; ánh xạ bỏ khi đổi Project hoặc Project đổi repo.
  - Falsifier: bấm Why?/Logs/Sync/Restart sau 20 s mà đếm `app-ds` > 0; lô 3 app mà app thứ hai gọi `app-ds`.
- **AC-512** (FR-275, M; P3): mở log không kéo Why? đầy đủ. Trước (ĐẾM) 12–26 request. Falsifier: > 2 request trước khi log mở; đệm nóng mà > 0 request; > 2 tiến trình con mỗi lần mở log. Test ở `tests/argo_log.py` (Q1-13).
- **AC-513** (FR-275, M; P4+P5): lô Restart/Reload không đọc lại cả bảng sau mỗi app; giữa các bước dùng cây resource cầu đã có. Falsifier: lô N app đọc bảng > 1 lần; giữa hai bước của một app trang gọi bảng khi cầu đã trả cây resource.
- **AC-514** (FR-275, M; P6): mở hộp Restart không bắt đọc Why? mới; một Restart hỏi can-i ≤ 1 lần, dùng chung đệm can-i với AC-380 (Q1-9). Trước (ĐẾM) 4 lần. Falsifier: > 1 can-i cho một Restart; Argo trả 403 mà Restart báo thành công.
- **AC-515** (FR-275, M; P8): ô tìm log ở Show full có debounce và không dựng lại toàn bộ; số khớp vẫn đếm trên mọi dòng; dùng cuộn ảo (Q1-10): chỉ dựng phần đang hiện, vẫn cuộn được từ dòng đầu tới dòng cuối (AC-259), chữ không đổi. Trước (ĐO) 13–17 MB HTML mỗi phím. Falsifier: một phím dựng > 2 000 dòng DOM; số khớp khác bản cũ.

### Secrets (jig-svc-secret)
- **AC-516** (FR-276, M; P3): dò profile cho mọi env trong một tiến trình `sm_boto` (lệnh `probe`); dò xong ghi vào đệm `sso.sts` bằng `sso.remember` (chỉ khi rc=0), để AC-382 vẫn gọi `sso.sts()`. Tiến trình dò hỏng thì mọi env nhận cùng câu lỗi (viết lại test D-76 S3). Chỉ có lợi khi workspace chưa gán profile ở Setup; thời gian chờ giảm ít vì `_locate` đã song song (Q1-12).
  - Trước (ĐO): 4 env × 3 profile = 4 tiến trình, 12 `sts`, 12 `list_secrets`.
  - Falsifier: > 1 tiến trình hoặc > 3 lời gọi `sts`; e2e giả `e2e_secret_midnight_gia.py` đỏ.

### Đo tổng
- **AC-517** (lead + các chủ): bảng số đo trước/sau của mọi AC ở trên ghi vào `do.md` trong thư mục này. Falsifier: một AC không có cặp số đo.

### Chỉ làm nếu Q1-4a gật
- **AC-518** (S, jig-svc-cho): Approve/Reject lô ở Waiting gửi song song, pool 4; mọi bước kiểm (mã, gõ env, `duoc`, quyền) xong trước khi gửi; kết quả trả theo thứ tự tick; mỗi luồng mở phạm vi Project riêng (`copy_context` + `du_an.scope`); ghi Activity ở luồng chính. Falsifier: lô 8 build trễ 0,15 s > 0,45 s (trước 1,20 s); kết quả khác thứ tự tick.
- **AC-519** (S, jig-svc-git): Approve lô ở Git gửi song song tối đa 4, trong tiến trình `gl_cmd`, không qua `jenkins_cfm`. Merge vẫn lần lượt. Falsifier: approve 20 > 5 s; Merge gửi song song.

## 5. Màn bị chạm
Lõi (500, 501), Setup (502, 503), Argo (502, 503 phần Argo, 511–515), Git (504, 505, 508, 519), Jenkins (506, 507), Waiting (507, 518; bên dùng 506), Khung (509, 510), Secrets (516). API, SSH, Setup, Secrets đã xác nhận chịu được AC-509/510.

## 6. Để sau (không làm ở PRD này)
- PV-3 `maKhap` và bỏ đọc JSON hai lần ở `ui/chung.js` — đụng tệp mà phiên PROD và Chỉ báo tác vụ đang sửa.
- Giữ kết nối TLS (D-113).
- Cache tệp tĩnh có ETag (`cau/server.py` no-store) — chỉ làm nếu đo trên Mac thấy đáng.
- SSH P4–P6 (Explorer trước master, WebGL renderer, cm.js chặn) — cần đo hoặc đổi stack.
- Waiting: đệm `api/json` và `describe` theo (url, id input) (AC-b của XÉT gốc); đọc MR nhóm cho Project ngoài workspace mỗi 5 phút và gộp `/cho-toi` của menu vào đệm `board` (phát hiện 5, chạm vo); dựng lại danh sách mỗi tick (phát hiện 8).
- Gỡ các đường 1.22 của Waiting (`/duyet*`, `/thay-doi`, `/cho-duyet`) — chạm `tests/xac_nhan.py`, `tests/e2e_gop_kho.py`, `tests/tu_choi.py`.
- Xoay vòng `fa-cau-jenkins.log` (Q1-6, đề xuất không làm).

## 7. Thứ tự (ràng buộc)
- LÀM chỉ bắt đầu sau khi PR #16 merge vào main và nhánh này rebase. AC-501 thêm điều kiện: Check for Updates (PR #18) đã vào nhánh gốc (cùng chỗ `JIG_SO` trong `main.swift`).
- AC-500 không làm mất e2e của các màn (`cau/main.py` không thuộc LOI của `mac.py`); AC-501 thì có — làm AC-501 trước các AC có e2e Mac.
- Theo PRD bỏ phiên PROD:
  - AC-502 sau AC-365 (`midnight.units`, `view`); phần Argo của AC-502 sau AC-381.
  - AC-506 sau AC-359, AC-360 và trước AC-374 (cùng `waiting_read.py:62-94`).
  - AC-507 sau AC-377, AC-378 (`approve.py`).
  - AC-514 sau AC-380 (đệm can-i).
  - AC-516 sau AC-355 (đã có), AC-382.
  - AC-509: `jigMoSetup` của AC-369 đi qua `jigSetup`; làm trước hay sau đều được.
- AC-502 trước AC-503 (cùng `keychain.py`).
- Các chủ không chung tệp chạy song song: Git, Jenkins+Waiting, Argo, Secrets, Khung.

## 8. Câu hỏi cho Authority (Q1)
Đề xuất của các chủ ghi trong ngoặc.
- Q1-1 **CHỐT 2026-12-10 (đồng ý đề xuất):** Cầu có được giữ giá trị token trong bộ nhớ không? (Không — giữ FR-100; mọi chủ đồng ý.)
- Q1-2 **CHỐT 2026-12-10 (đồng ý đề xuất):** Keychain: làm `keychain._con` trước (chỉ `keychain.py`, Argo 6 → 4 lần); `security -i` chỉ làm sau khi đo trên Mac; bỏ cách `export_env(names=…)` (Jenkins đo thấy không đạt, đổi chữ ký làm đỏ `tests/to_chuc.py`). (Đồng ý.)
- Q1-3 **CHỐT 2026-12-10 (đồng ý đề xuất):** Argo dùng ánh xạ app → Project cũ tới 10 phút, mọi lần ghi vẫn đọc lại app? (Đồng ý.)
- Q1-4a **CHỐT 2026-12-10 (đồng ý đề xuất):** Approve/Reject lô (Waiting, Git) gửi song song tối đa 4? (Đồng ý — AC-518, AC-519.) Q1-4b **CHỐT:** Merge vẫn lần lượt? (Đồng ý.)
- Q1-5 **CHỐT 2026-12-10 (đồng ý đề xuất):** Giữ kết nối TLS tách PRD riêng? (Đồng ý.)
- Q1-6 **CHỐT 2026-12-10 (đồng ý đề xuất):** Xoay vòng `fa-cau-jenkins.log`? (Không — sau AC-460 không còn lợi về tốc độ, xoay sẽ mất lịch sử cũ.)
- Q1-7 **CHỐT 2026-12-10 (đồng ý đề xuất):** SSH vẫn nạp ngay khi mở app? (Có — thanh bên nối thẳng vào khung SSH.)
- Q1-8 **CHỐT 2026-12-10 (đồng ý đề xuất):** Chấp nhận màn hiện trạng thái đang nạp ở lần mở đầu Secrets, API, Setup (Setup ~100–300 ms khung xương; Secrets chưa gán profile thấy «đang dò» lâu hơn) và ở màn ẩn sau khi đổi Project, như Git và Argo hiện nay, không thêm chỉ báo mới? (Chấp nhận.)
- Q1-9 **CHỐT 2026-12-10:** Authority «đồng ý, dùng đệm 60 s» (FR-166 đổi theo: Restart dùng can-i đệm ≤ 60 s). Câu gốc: Restart dùng kết quả can-i đệm 60 s thay cho hỏi ngay trước khi ghi (đổi FR-166; Argo vẫn chặn bằng 403)?
- Q1-10 **CHỐT 2026-12-10 (a):** Authority «a, cuộn ảo». Câu gốc: Show full của log Argo: cuộn ảo giữ nguyên chữ, hay cửa sổ 2 000 dòng kèm «Showing lines a–b of N»?
- Q1-11 **CHỐT 2026-12-10 (b):** Authority «b, lưu ở cầu 10 phút» — quyền submit PROD đệm ở cầu 10 phút, khoá id user Jenkins, kiểm lại lúc POST; plan AC-374 (PRD bỏ phiên PROD) sửa theo. Câu gốc: Plan AC-374 (PRD bỏ phiên PROD) đọc quyền submit PROD ngay trong lượt đọc 25 s của Waiting, trái D-112. Giữ như plan đó, hay tách ra đệm ở cầu 10 phút (khoá id user Jenkins) và kiểm lại lúc POST? (Jenkins đề nghị tách.)
- Q1-12 **CHỐT 2026-12-10:** Authority «làm luôn» — AC-516 giữ trong đợt này. Câu gốc: AC-516 có còn đáng làm (cỡ M, chỉ lợi khi workspace chưa gán profile)?
- Q1-13 **CHỐT 2026-12-10 (đồng ý đề xuất):** Giao `tests/argo_*.py` và `tests/cum_prod.py` (đang mồ côi) cho jig-svc-argo trong `chu.toml`? (Đồng ý — AC-512 đặt test ở đó.)

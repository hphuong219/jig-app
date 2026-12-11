# XÉT PRD chỉ báo tác vụ: phần Setup (jig-svc-setup), 2026-12-10

Worktree `jig-app-chi-bao`, nhánh `feat/chi-bao-tac-vu` (7f9388d). Chỉ đọc mã, không sửa, không chạy app. AC của màn: **AC-483**.
Đọc kèm: `xet/jig-svc-loi.md` §5.1 (hợp đồng cầu), `xet/jig-svc-vo.md` §2 (hợp đồng `JIG.task`).

## 0. Tóm tắt
- Setup **không có lô ghi ra hệ ngoài**. Vế «lô báo phần đã xong» của AC-477..484 không áp cho Setup. Chuỗi Save của form workspace
  (setup.js:963-981: `/du-an/them|cap-nhat` → `/workspace/luu` → `/du-an/prod` → `/setup/luu`) chỉ ghi tệp local, dưới 1 s, và đã tự báo phần đã lưu.
- Có khoảng 12 thao tác dài. Chia ba nhóm: (A) một request đọc hoặc thử, huỷ được thật sau AC-474; (B) chờ trình duyệt hay cài đặt, chạy ở luồng nền và trang poll; (C) dưới 5 s, chỉ cần rail.
- **Ba bẫy ở cầu làm Cancel hỏng âm thầm**, xem §2:
  1. `check_all` dùng `ThreadPoolExecutor`, nên `ContextVar` mang `id` không vào luồng con. Đã thử trên .203: Python 3.14.4 trả `['', '']`.
  2. Luồng nền làm đệm dùng chung thừa hưởng `id` qua `owner.spawn`: `prod_access._bat_dau` (PR #17) và `_versions_bg` (midnight.py:483). Huỷ một tác vụ sẽ giết luôn phép kiểm dùng chung.
  3. `connections.setup_check` (của vo) ghi `note(item, False, …)` với kết quả bị huỷ. Chỉ báo Connections sẽ báo đỏ «Cancelled». Trên PR #16, người chờ ké (`busy`) cũng nhận kết quả huỷ của người khác.
- Cỡ: **M**, không phải S như §6 của PRD. Đề nghị tách AC-483 thành AC-483a (nhóm A và C, S+) và AC-483b (nhóm B, S). Không đụng stack. Có chạm chủ khác: vo, argo, secret (§4).

## 1. Thao tác dài của màn Setup

Cột «Huỷ»: **thật** nghĩa là tiến trình con bị `killpg` hoặc socket bị đóng. **Ngừng chờ** nghĩa là trang thôi chờ, còn cầu chạy nốt tới hạn.
Mọi dòng đều là đọc, hoặc ghi local sau khi bước đọc đã xong. Không dòng nào rơi vào ca Q-L2 «đã gửi lệnh ghi ra ngoài, chưa rõ kết quả».

| # | Nút (trang) | Route → mã cầu | Hệ ngoài, hạn hôm nay | Nhãn đề xuất · `nguon` · `han` | Huỷ |
|---|---|---|---|---|---|
| A1 | Check everything (setup.js:241) | `POST /setup/kiem-het` → `midnight.check_all` (midnight.py:255-271) | Jenkins, GitLab: `runner.run("kiem", limit=30)` (connections.py:153), 5 luồng song song. Argo: `argo_sso.fetch_json`, urllib **trong cầu**, 30 s (argo_sso.py:54). Công cụ: `do_may.scan`, mỗi lệnh 3 s | «Checking every connection» · «Jenkins, GitLab and Argo» · 40 | Jenkins, GitLab huỷ **thật**, với điều kiện sửa bẫy 1. Argo chỉ **ngừng chờ**, trừ khi chủ Argo chuyển `fetch_json` sang `runner.open_url` |
| A2 | Test (từng thẻ, setup.js:491) | `POST /setup/ket-noi/thu` → `midnight.check` (:235) | như A1, một đơn vị | «Testing Jenkins NONPROD» (tên đơn vị `u.name`) · tên dịch vụ · 35 | như A1 |
| A3 | Test and save token (setup.js:513) | `POST /setup/ket-noi/token` → `save_token` (:274) → `setup.setup_token` (setup.py:29) → `connections.try_token` (`runner.run kiem`, 30 s), **rồi** mới `keychain` | Jenkins, GitLab 30 s; Argo urllib | «Testing the Jenkins NONPROD token» · tên dịch vụ · 35 | **Thật** trong bước thử. Ghi Keychain là local, chỉ chạy sau khi thử qua. Phải kiểm `runner.cancelled()` ngay trước `cai_dat.save_token` (setup.py:38), để huỷ xong thì «Nothing was saved» là đúng |
| A4 | List accounts… (setup.js:703) | `POST /cai-dat/aws/ds` → `cai_dat.aws_list` (cai_dat.py:362) | `wait_install(60)` rồi `subprocess.run(… aws-ds, timeout=60)` (cai_dat.py:370) | «Listing AWS accounts» · «AWS» · 125 | **Thật**, nếu đổi cai_dat.py:370 sang `runner.child_run`. Lúc đang ở `wait_install` thì chỉ ngừng chờ |
| A5 | Find (form workspace, setup.js:829-856) | `POST /du-an/tim` + poll `/du-an/tim/tien-do` (vo, cau/project.py) | GitLab, Jenkins. Đã có sổ Find riêng | «Finding repos» · «GitLab and Jenkins» · `SCAN_TTL` | **Thật**, nhờ đường sẵn có. `t.signal` bị abort thì gọi `cancel()` (setup.js:829 → `/du-an/tim/huy`). Không cần AC-474 |
| A6 | Find AWS profiles…, Count keys (setup.js:753, :761) | `POST /du-an/sm` → `project.sm_done` (vo) → `aws.run_sm` (secret, `nguon/aws/client.py:29`, 120 s) | AWS | «Finding AWS profiles for SIT» / «Counting secret keys» · «AWS» · 125 | **Thật** sau khi secret đổi client.py:29 sang `child_run`. `projPost` (setup.js:435) gọi fetch thô, nên phải đi qua `t.fetch` |
| A7 | Rescan code (setup.js:939) | `POST /du-an/quet-ma` → `project.rescan` (vo) → `runner.live` quét GitLab, rồi `store_khuon` | GitLab | «Rescanning code of <Project>» · «GitLab» · theo `SCAN_TTL` | **Thật** sau AC-474 (`runner.live`). vo phải kiểm `cancelled()` trước `store_khuon`, kẻo huỷ mà khuôn vẫn bị ghi |
| A8 | PROD access › Check (UI của AC-365, PR #17) | `POST /setup/prod/kiem` → `prod_access.one(fresh)`, rồi trang poll `GET /setup/prod` | 4 nguồn, mỗi nguồn ≤ 10 s (`TIMEOUT`) | «Checking PROD access» · «AWS, Jenkins, Argo and Keycloak» · 12 | **Ngừng chờ**, có chủ ý: phép kiểm là đệm dùng chung, nên phải bỏ `id` (bẫy 2) |
| B1 | Sign in with SSO (setup.js:682-690) | `POST /cai-dat/aws/dang-nhap` → luồng `_run_login`: `aws sso login`, chờ 300 s (cai_dat.py:336-351) | trình duyệt của người dùng | «Waiting for AWS sign-in» · «your browser» · 300 | **Thật**, đường sẵn có: `t.signal` abort → `POST /cai-dat/aws/huy` (cai_dat.py:354, `terminate`) |
| B2 | Sign in to Argo (np) (setup.js:666-671) | `/setup/argo/dang-nhap`, hoặc app `argoDangNhap`; trang chờ bằng `tick()` | trình duyệt | «Waiting for Argo sign-in» · «your browser» · 300 | Thật, đường sẵn có: `/setup/argo/huy` hoặc `postMessage('huy')` |
| B3 | Sign in to Argo PROD (setup.js:673-678) | `/setup/argo-prod/dang-nhap` → `_run_argo_prod`: Popen, 330 s (midnight.py:334-371) | trình duyệt | «Waiting for Argo PROD sign-in» · «your browser» · 330 | Thật, đường sẵn có: `/setup/argo-prod/huy` |
| B4 | Install AWS tools (setup.js:535) | `POST /cai-dat/cai-aws` → luồng `_run_install`: `brew install awscli`, rồi venv và pip; mỗi lệnh tới 900 s (cai_dat.py:215-268) | Homebrew, PyPI | «Installing AWS tools» · «Homebrew» · 900 | **Chưa có đường huỷ.** Đây là ghi local đang dở (brew, pip). Đề nghị `huyDuoc:false` (Q-S1) |
| C1 | Test (ô địa chỉ, setup.js:455) | `/setup/ep/thu` → `to_chuc.check`: luồng riêng, cắt cứng 5 s (to_chuc.py:374-401) | một GET không token | «Testing jenkins.example.com» · host · 5 | Ngừng chờ. Không bao giờ tới mốc 8 s, nên không có dải, chỉ có rail |
| C2 | Scan again (setup.js:597), Check and use (:586) | `/setup/cong-cu/quet`, `/setup/cong-cu/duong` → `do_may.scan`, `_ask_version` (3 s mỗi lệnh) | máy local | «Scanning tools on this Mac» / «Checking <tool>» · «this Mac» · 15 | Ngừng chờ là đủ |

**Không khai:**
- `kiem-het {nhe:true}` lúc mở màn (setup.js:131), `tick()` và `peek()` của PR #16: đây là đọc nền hoặc poll.
- Save changes, Forget token, Add profiles, Delete: ghi local, dưới 1 s.
- Forgot code (setup.js:1032): chờ Touch ID của macOS, không có đường huỷ, và hộp hệ thống đã che màn hình.
- **Sign in to PROD (setup.js:551):** PR #17 gỡ phiên PROD (`ppDangNhap`). Làm sau PR #17 thì nút này không còn.

## 2. Phải sửa ở cầu để Cancel không hỏng âm thầm

1. **`check_all` (midnight.py:266-267).** `ThreadPoolExecutor.map` không mang `contextvars`. Đã thử: `v.set('abc')` rồi trong pool đọc ra `''`.
   Hệ quả: `runner.run("kiem")` không được đăng ký theo `id`. Cancel không giết gì, tiến trình con chạy đủ 30 s.
   Sửa (của mình): `ex.map(lambda u, c=contextvars.copy_context: c().run(check, u), todo)`. Mỗi lời gọi một bản sao, vì một `Context` không vào được hai luồng cùng lúc.
2. **Đệm dùng chung không được mang `id`.**
   - `prod_access._bat_dau`/`_giam` (PR #17, prod_access.py:105, :122): `owner.spawn` chép ngữ cảnh. Phép kiểm PROD được gọi từ một request có `X-Jig-Task` sẽ chết khi người đó huỷ, rồi kết quả hỏng vào `_cache` như trạng thái thật của nguồn.
   - `_versions_bg` (midnight.py:483) cũng vậy.
   - Sửa (của mình): đầu `go`, `_giam`, `_goi` thì bỏ `id`, như lõi làm ở `_refresh` (xet/jig-svc-loi.md §1.2). Cần lõi cho một API công khai (ví dụ `with runner.task(""):`), không chạm `runner._task`.
3. **`connections.setup_check` (vo).** Hôm nay `_check` (connections.py:152-166) gặp rc 131 thì đọc JSON hỏng và trả «Token is missing or was rejected.». Sau đó `note(item, False, …)` ghi trạng thái chung, nên Connections báo đỏ. Trên PR #16, người chờ ké (`busy[item]`) nhận luôn kết quả đó.
   Cần vo:
   - rc `HUY_DO`/`HUY_TRUOC` → trả `{huy, loi:"Cancelled."}`;
   - không `note`;
   - người chờ ké tự kiểm lại.
4. **Bắt `runner.Cancelled`.** Nếu chủ Argo chuyển `argo_sso.fetch_json` sang `runner.open_url`, thì `_check_argo` (midnight.py:226-229) và `setup.setup_argo` (setup.py:52-56) chỉ bắt `(OSError, ValueError)`. `Cancelled` lọt ra thành lỗi 500. Phải bắt `Cancelled` → `{huy:true}`, không ghi `_memo`.
5. **`check`, `save_token`:** sau lời gọi, hỏi `runner.cancelled()` trước khi ghi `_memo` (midnight.py:243, :280, :288). Huỷ thì trả nguyên dạng `{huy, kieu:"huy", loi:"Cancelled."}`, không ghi đệm.

## 3. AC-483: nhận xét và chữ đề xuất

Chữ chung của AC-477..484 có ba chỗ chưa đo được ở Setup:
- «rail không có nhãn đúng»: test của màn chạy trang trong DOM giả (setup_dom.cjs:94-102, `ui/jig.js` thật, fetch giả), không có shell và rail. Chỉ đo được `window.jigTasks()` cùng header `X-Jig-Task` ở fetch giả.
- «lô báo phần đã xong»: Setup không có lô ra ngoài.
- «Cancel dừng»: nhóm A dừng thật ở cầu, nhóm C chỉ ngừng chờ. AC phải nói rõ cái nào là cái nào.

**AC-483a (setup, FR-265, FR-263) — Setup khai thao tác chờ hệ ngoài; Cancel dừng ở cầu.** Điều phải đúng:
- (a) A1–A8 và C1–C2 chạy trong `JIG.task`, với nhãn, `nguon` và `han` như bảng §1. Mọi fetch của tác vụ, kể cả `projPost` và fetch thô, mang `X-Jig-Task`.
- (b) Huỷ A1, A2, A3 hay A4 giữa chừng: tiến trình con của nhóm chết trong ≤ 2 s; route trả `huy:true`; `_memo` và `connections.state` không đổi; A3 không ghi Keychain.
- (c) Huỷ A5 gọi `/du-an/tim/huy {luot}`. Huỷ A8 không làm hỏng `prod_access._cache`.
- (d) Trang nhận `huy` thì hiện «Cancelled» (toast info), không hiện lỗi đỏ, không lắc thẻ (`st-shake`).

Falsifier (unit và DOM, .203, không E2E). Mỗi dòng dưới đây xảy ra thì AC sai:
1. DOM (setup_midnight.test.cjs, cầu giả trễ 5 s, đồng hồ giả): bấm Check everything mà `jigTasks()` không có phần tử `nhan:'Checking every connection'`, hoặc POST `/setup/kiem-het` thiếu header `X-Jig-Task`. Lặp lại cho Test, Test and save, List accounts, Find, Find AWS profiles, Rescan.
2. DOM: gọi `jigTaskHuy(id)` khi Test and save đang chờ mà có toast lớp `err`, có thẻ mang `st-shake`, hoặc ô token mất chữ đã gõ.
3. Python (setup_cau.py, `CAU_JENKINS_PY` giả `sleep 60` có con): `check_all()` chạy trong `runner.task(id)`, huỷ sau 0,3 s. Sau 2 s mà còn tiến trình của nhóm (`os.killpg(pgid,0)` không ném), hoặc `check_all` chưa trả, thì sai. **Bỏ sửa bẫy 1 thì test này phải đỏ.**
4. Python: `save_token("jenkins:np", …)` bị huỷ mà `keychain` giả có khoá `JENKINS_NONPROD_TOKEN` mới, hoặc `connections.state["jenkins"]` đổi.
5. Python: `prod_access.one(ws, n, fresh=True)` gọi trong `runner.task(id)` rồi huỷ `id`. Phép kiểm giả (đếm số lần, ngủ 1 s) bị dừng giữa chừng, hoặc `_cache` nhận dòng mang `huy`.
6. Python: `aws_list()` trong tác vụ, script `aws-ds` giả ngủ 60 s, huỷ sau 0,3 s, mà lời gọi chưa trả sau 2 s.

**AC-483b (setup, FR-265) — chờ trình duyệt và cài đặt hiện ở rail** (chỉ làm nếu Authority gật Q-S1, Q-S2). Điều phải đúng:
- B1–B3 khai `JIG.task`, tác vụ sống tới khi cầu hết `dang`. Cancel ở dải gọi đúng đường huỷ sẵn có.
- B4 khai với `huyDuoc:false`.

Falsifier, mỗi dòng xảy ra thì AC sai:
1. DOM: bấm Sign in with SSO, `/setup/cho` giả trả `dang:true` 10 s, mà `jigTasks()` rỗng.
2. DOM: `jigTaskHuy` mà không có POST `/cai-dat/aws/huy`.
3. DOM: Install AWS tools có nút Cancel.

**Cỡ:**
- AC-483a: **M nhỏ**. Trang ≈ 12 chỗ bọc. Cầu: midnight.py ≈ 15 dòng, setup.py 3 dòng, cai_dat.py 3 dòng, prod_access.py 3 dòng. Test ≈ 150 dòng.
- AC-483b: **S**.

**Thứ tự:** sau AC-470 (`JIG.task`) và AC-474 (`child_run`, `cancelled()`, `runner.task`). A8 sau AC-365 của PR #17. Phần A6 dừng thật chỉ khi AC-481 (secret) đã đổi client.py:29.

## 4. Chạm lõi, chủ khác, stack, nhánh khác
- **Stack:** không đổi. Chỉ dùng `contextvars` và thư viện chuẩn.
- **Lõi (jig-svc-loi):** cần API công khai để bỏ `id` trong luồng đệm dùng chung, ví dụ `runner.task("")`. Đề nghị ghi vào hợp đồng §5.1 của xet/jig-svc-loi.md. Không sửa tệp lõi trong AC-483.
- **jig-svc-vo:**
  - `cau/connections.py`: `_check` và `setup_check` xử lý kiểu `huy` (§2.3). Không ghi `note`; người chờ ké kiểm lại.
  - `cau/project.py`: `rescan` và `sm_done` kiểm `cancelled()` trước khi ghi `store_khuon` hay `aws.measured`.
  - `JIG.task` cần có `t.fetch` (đã có trong xet/jig-svc-vo.md §2), vì `projPost` gửi header `X-Jig-Project` riêng.
- **jig-svc-argo:** `argo_sso.fetch_json` (argo_sso.py:54) chạy urllib trong cầu, không có trong bảng §2 của xet lõi. Nếu muốn A1 và A2 dừng thật phần Argo thì phải đổi sang `runner.open_url`. Không đổi thì Setup chấp nhận «ngừng chờ» (đọc, ≤ 30 s).
- **jig-svc-secret:** `nguon/aws/client.py:29` sang `child_run` (đã có trong AC-481) thì A6 mới dừng thật.
- **Mồ côi (lead):** `tests/pham_vi.py` có quét «luồng chỉ qua `owner.spawn`»? `copy_context().run` trong executor có sẵn không mở luồng mới. Cần lõi xác nhận phép quét AC-201 không đỏ.
- **PR #16 (perf):**
  - setup.js:659-700: `tick()` thành `peek()`, chạm cùng khối với B1–B3;
  - connections.py `check_due` và `busy`: bẫy 2.3 nặng hơn trên nhánh này;
  - midnight.py thêm `waiting()`. AC-483b dựa vào `/setup/cho` để biết khi nào hết chờ.
- **PR #17 (bỏ phiên PROD):**
  - thêm `cau/prod_access.py` và `/setup/prod/kiem` (A8, bẫy 2);
  - gỡ Sign in to PROD (setup.js:551) và `prod_session`.
  LÀM AC-483 sau khi cả hai PR vào main.

## 5. Câu hỏi mới cho Authority
- **Q-S1:** Install AWS tools (brew, pip; tới 900 s mỗi lệnh) có cho Cancel không? Đề xuất **không** (`huyDuoc:false`). Giết `brew` hay `pip` giữa chừng để lại `.venv` dở, rồi Fetch của Secrets hỏng theo cách khó hiểu. Rail vẫn báo «Installing AWS tools · N s».
- **Q-S2:** chờ trình duyệt (AWS SSO, Argo, Argo PROD) có tính là tác vụ không? Theo Q-V2, tác vụ đang chạy làm đổi Project phải hỏi lại. Nhưng đăng nhập là của cả Mac và vẫn sống qua lần đổi Project, nên hỏi lại là thừa.
  Đề xuất: khai với cờ mới `{chan:false}` (không tính vào `jigDangDo`), hoặc không khai mà giữ nút tự huỷ như hôm nay. Nếu chọn cờ thì vo phải thêm vào hợp đồng `JIG.task`.
- **Q-S3 (lead):** sửa chữ dòng AC-477..484 ở §5. Ba vế «rail có nhãn», «lô báo phần đã xong», «Cancel dừng thật» nên đổi thành «`jigTasks()` có nhãn, header `X-Jig-Task`», «(nếu màn có lô)» và «dừng ở cầu hay chỉ ngừng chờ, theo bảng của màn».

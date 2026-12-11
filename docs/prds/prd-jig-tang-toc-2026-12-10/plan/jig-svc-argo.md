# Plan phần Argo — PRD tăng tốc Nhóm 2 (jig-svc-argo, 2026-12-10)

**Mã đối chiếu:** origin/perf/tang-toc-2026-12-08 (Nhóm 1, PR #16). So với 7b71290, phần Argo của Nhóm 1 chỉ đổi `argo_token.py` (AC-454: `why_view` đọc song song, +5 dòng từ `:453`) và `tests/argo_why.py`. Số dòng dưới đây là của Nhóm 1.

**Chưa có trên nhánh nào:** AC-379, AC-380, AC-381 (PRD bỏ phiên PROD). Chúng sửa cùng các tệp (`argo.py`, `argo_xoa.py`, `cum.py`, `argo_token.py`). Sau khi rebase, số dòng sẽ lệch, nhưng tên hàm giữ nguyên.

**AC của plan:** phần Argo của AC-502 và AC-503, cùng AC-511 đến AC-515. Q1-3, Q1-9, Q1-10 và Q1-13 đã chốt.

**Bản XÉT:** `xet/jig-svc-argo.md`. Số «trước» lấy từ đó (ĐẾM trên Argo giả, ĐO trên .203).

**Baseline test (2026-12-10, worktree 7b71290):** `tests/argo_log.py` xanh (5 s), `tests/argo_xoa.py` xanh (16 s).

## 0. Chung cho mọi AC

**Thứ tự đề nghị:**
- **AC-511** làm trước. `find_app` là nền cho AC-512 và AC-514.
- Sau đó **AC-512**, **AC-513** và **AC-515**. Ba AC này độc lập với nhau.
- **AC-514** làm sau AC-380 và AC-511.
- **Phần Argo của AC-503** không cần chờ Setup (xem mục AC-503).
- **Phần Argo của AC-502** làm sau AC-381 và sau phần `keychain.py` của AC-502 (jig-svc-setup).

**Script đo (D-110):** tệp mới `man/argo/tests/do_tang_toc.py`.
- Dùng Argo giả có đếm, theo khuôn của `argo_cau_midnight.py`: trễ 0,15 s mỗi request.
- Dùng `security` giả có đếm (`JIG_SECURITY_BIN`).
- Đếm tiến trình con bằng cách bọc `subprocess.run` và `subprocess.Popen` trong test.
- In bảng một dòng mỗi AC: request Argo, tiến trình con, lời gọi `security`, can-i.
- Lệnh: `python3 man/argo/tests/do_tang_toc.py [AC-5xx]`.

**Script đo AC-515:** tệp mới `man/argo/tests/do_log_tim.cjs`. Dùng DOM giả của `argo_midnight.test.cjs`, 50 000 dòng, in số byte HTML và ms mỗi phím.

**Kết quả đo:** phiên LÀM dán số trước và sau vào thông điệp commit. Lead chép sang `do.md` (tệp MỒ CÔI).

**Đổi stack:** không. Python stdlib, JS thuần, không thư viện mới.

**Lõi:** không chạm. `cau/runner.py` chỉ được đọc và dùng API có sẵn: `memory`, `counter_lock`, `memo`, `delete_buffer`, `drop_memory` qua `owner.on_change`.

**pham-vi.md:**
- Mọi đệm mới nằm trong `runner.memory` hoặc `runner.memo` (khoá có mã Project), không có biến module mới, không có chỗ mở luồng hay tiến trình con mới. `child()` dòng 52 và `argo_log.lines()` đã được khai.
- Vì vậy `tests/pham_vi.py` không đòi dòng nào.
- Đề nghị lead thêm, để người đọc biết, hai dòng ở §3. Hai dòng này không bắt buộc:
  - `argo` khoá `argo-tv` (runner.memory): ánh xạ app → (repo, env) theo Project, mỗi mục sống 10 phút (Q1-3), không bị `delete_buffer` của việc ghi xoá, `drop_memory` bỏ khi Project đổi. Test: `man/argo/tests/argo_cau_midnight.py`.
  - `argo` khoá `argo-cani` (runner.memory): kết quả can-i theo (ENV, app, hành động, danh tính), không token. Việc ghi dùng mục ≤ 60 s (Q1-9), màn dùng mục ≤ 300 s (AC-380). Bỏ khi đăng nhập Argo và khi gặp 403. Test: `tests/argo_xoa.py`.

**units.toml:** mọi AC có `chu = "jig-svc-argo"`, `fr = ["FR-275"]`, riêng AC-502 và AC-503 có `fr = ["FR-271"]`. `receipt_cmd` theo khuôn `python3 tools/bien_lai.py AC-n <tệp test>`.

**TESTS:** thêm `man/argo/tests/argo_token_dem.py` vào `man/argo/tests/TESTS`. Tệp này phục vụ AC-502 và AC-503.

---

## AC-511 — ánh xạ app → (repo, env) sống 10 phút; thao tác một app không gọi app-ds (S–M)

**Sửa `man/argo/cau/argo.py`:**
- **Hằng và hàm mới (sau `:46`):**
  - `MEMBER_TTL = 600`.
  - `_remember(rows)`: ghi `{app: (repo, ENV, luc)}` vào `runner.memory[runner.counter_lock("argo-tv")]` dưới `du_an.guard`. Chỉ ghi khi kết quả không có `loi` và không có `doi_du_an`. Gọi trong phạm vi của request, sau khi `memo` trả.
  - `_member(app)`: trả mục còn ≤ 600 s và repo còn trong `config.SERVICES`. Nếu không thì None.
- **Nạp ánh xạ:**
  - `argo_list()` (`:41-42`): sau `runner.memo` thì gọi `_remember` từ `k["bang"]`.
  - `table()` (`:376`): sau `runner.memo` thì gọi `_remember` từ `apps`, kể cả khi có `only`.
- **`find_app` (`:98-112`):** thứ tự mới là `_member(app)` → đệm `argo-bang:<E>` còn hạn (giữ `:106-111`) → `argo_list()` (đường cũ, một app-ds). Sửa docstring, bỏ chữ «phiên PROD» (AC-381 cũng sửa chỗ này).
- **Không đụng các lệnh xoá đệm:**
  - `delete_buffer("argo-app")` và `delete_buffer("argo-bang:…")` ở `:156-158`, `:185-186` và `argo_xoa.py:327-328` giữ nguyên. Khoá `argo-tv` khác tên nên không bị xoá.
  - Đổi Project hoặc Project đổi repo: `after_project_switch` → `owner.forget` → `runner.drop_memory` bỏ mọi khoá `code|…`, trong đó có `argo-tv`.
- **Không đổi:** mọi việc ghi vẫn đọc lại app ngay trước khi gửi (`sync_run` → `app-xem moi` ở `:124`, `sync` ở `argo_token.py:700`; `xoa-kiem` ở `argo_xoa.py:146`).
- **App đã bị xoá khỏi Argo trong 10 phút:** tiến trình con trả `khong-app` (HTTP 404, `argo_token.py:372`). Câu lỗi giữ nguyên.

**Test receipt (chứa chuỗi `AC-511`):**
- `man/argo/tests/argo_cau_midnight.py`. Đếm `GET /api/v1/applications` (danh sách) trong `GOI`.
  - (a) `table("SIT")` một lần, rồi `runner.delete_buffer("argo-app")` và `delete_buffer("argo-bang:SIT")`. Giả đồng hồ qua 20 s (đặt lại hạn của khoá trong `runner.memory`). Gọi `why`, `links`, `sync_plan`, `hard_refresh` và `argo_xoa.open_plan(…, "rs")`. Có lời gọi nào có > 0 GET danh sách là sai.
  - (b) Lùi `luc` của mục quá 600 s: phải có đúng 1 GET danh sách.
  - (c) `runner.after_project_switch()`, hoặc đổi sang Project B: `why(app của A)` phải trả `khong-app`.
  - (d) Repo của app bị bỏ khỏi `SERVICES`: không dùng mục đó.
- `tests/argo_sync.py`, sau khối AC-322 `:205-220`: lô 3 app (`sync_plan` ×3, `sync_run` app 1 xoá đệm) sau khi có bảng. App 2 và app 3 có > 0 GET danh sách là sai.
- **Lệnh:** `python3 man/argo/tests/argo_cau_midnight.py && python3 tests/argo_sync.py`

**Số đo trước (ĐẾM):** mỗi thao tác một app khi `argo-app` nguội gọi 1 app-ds, tức 1 tiến trình con cộng 1–2 request danh sách. Lô Restart 3 app gọi tối đa 3 app-ds. Script: `do_tang_toc.py AC-511`.

**e2e (chỉ viết, phiên khác chạy):** khối `KB.tv511` trong `tests/e2e_argo_midnight_wk.js`. Mở màn, chờ 21 s, bấm Why? rồi Logs. `argo.jsonl` của `e2e_argo_midnight_gia.py` không có GET `/api/v1/applications` mới.

**Phụ thuộc:**
- Không cần AC nào trong PRD này.
- Bỏ phiên PROD: AC-381 xoá `gate_cluster` cạnh `find_app`. Chỉ là xung đột chữ, rebase là xong.

**Cỡ:** S–M.

**Scope:** `man/argo/cau/argo.py`, `man/argo/tests/argo_cau_midnight.py`, `tests/argo_sync.py`, `man/argo/tests/do_tang_toc.py`, `tests/e2e_argo_midnight_wk.js`, `tests/e2e_argo_midnight_wk.sh`.

**Falsifier:** sau khi bảng đã đọc và qua 20 s, Why?, Links, Sync mở, Hard refresh hay Restart mở có GET danh sách app > 0; lô 3 app mà app thứ 2 gọi app-ds; đổi Project mà ánh xạ cũ vẫn dùng; mục quá 10 phút vẫn dùng.

---

## AC-512 — mở log không kéo Why? đầy đủ (M)

**Phát hiện thêm khi lập plan:** trang cũng kéo Why?.
- `containers()` (`man/argo/trang/argo.js:1142-1150`) gọi `GET /argo/vi-sao` để lấy danh sách container. Lần mở log từ menu dòng chạy Why? đầy đủ **ở trang trước**, rồi `/argo/log` trúng đệm.
- Vì vậy chỉ sửa `argo_log.target` thì không đủ. Trang phải đổi luôn.

**Sửa `argo_token.py`:**
- Lệnh con mới `log-dich <env> <app> <pod>`, đặt sau `log_stream` (`:545`) và đăng ký trong `__main__` (`:727+`).
- Lệnh đọc `resource-tree` của app, tìm node Pod đúng tên (lấy `ns`), rồi gọi `manifest_of(A, env, app, n, "Pod")` (`:484`) để lấy tên container. Tổng 2 request.
- In `{"ns", "containers", "pod"}`. Pod không có trong cây thì in `{"loi": "khong-pod"}`.
- Không in manifest (giữ luật ở `:485`).

**Sửa `man/argo/cau/argo_log.py`:**
- `target()` (`:51-61`):
  1. `env` lấy qua `argo.read_target(app)` (AC-511, không app-ds).
  2. Nếu đệm `argo-why:<app>` còn hạn (đọc `runner.memory`, không gọi `why`), dùng `pods` của nó.
  3. Nếu không: `runner.memo("argo-logdich:" + app, 60, …)` giữ `{pod: (luc, ns, containers)}`. Pod chưa có trong đệm thì chạy `argo.child("log-dich", env.lower(), app, pod)` rồi gộp vào. Mỗi mục pod cũng sống 60 s.
  4. `clean()` tên trước khi đệm. Kiểm container thuộc pod như cũ.
  5. Câu lỗi `khong-pod`, `khong-app`, `quyen` giữ nguyên.
- Hàm mới `containers(app, pod)`: dùng cùng đường, trả `{ns, containers}` hoặc `refusal`.
- `download()` (`:226`): `find_app` giờ đi qua ánh xạ của AC-511.

**Sửa `man/argo/cau/argo_xoa.py`:** `work()` `finally` (`:329`) thêm `runner.delete_buffer("argo-logdich:" + app)` cạnh `argo-why`.

**Sửa `man/argo/cau/__init__.py`:**
- Thêm route `("GET", "/argo/log/c"): argo_log.containers(q1(q,"app"), q1(q,"pod"))`.
- Thêm `/argo/log/c` vào danh sách `project_get` (`:45`).

**Sửa `man/argo/trang/argo.js`:** `containers()` (`:1143`) gọi `/argo/log/c?app=&pod=` thay cho `/argo/vi-sao`. Câu lỗi giữ nguyên.

**Không đổi:** `argo_hoi.ask` (`argo_hoi.py:154-159`) vẫn gọi `why` trước, rồi `target` trúng đệm Why?.

**Test receipt (`AC-512`):**
- `tests/argo_log.py`, dùng `GOI` có sẵn.
  - (a) Đệm `argo-why` trống. `argo_log.view(app, pod, c, …)` có > 2 request Argo trước request `/logs?` đầu tiên là sai.
  - (b) Trong 60 s, gọi lại với container khác hoặc `prev=1`: có > 0 request ngoài `/logs?` là sai.
  - (c) Đếm tiến trình con, kể cả `/argo/log/c` cộng `/argo/log`: > 2 là sai.
  - (d) Các ca FR-165 có sẵn (`:85-100`, `:242-252`) vẫn xanh: pod lạ, container lạ, app ngoài Project không có `/logs?`.
  - (e) Sau `argo_xoa.work`, đệm `argo-logdich` của app đã bị bỏ.
- `man/argo/tests/argo_midnight.test.cjs`:
  - Thêm `p === '/argo/log/c'` vào cầu giả (`:83` hiện là `/argo/vi-sao`).
  - Mở Logs từ menu dòng: có GET `/argo/vi-sao` là sai.
  - Sửa test `:393` và `:435` theo.
- **Lệnh:** `python3 tests/argo_log.py && node --test --test-force-exit --test-timeout=30000 man/argo/tests/argo_midnight.test.cjs`

**Số đo trước (ĐẾM, XÉT):**
- 12–26 request trước log. Why? 20 pod mất 0,8 s sau AC-454.
- 2 tiến trình con: why và log.
- Script: `do_tang_toc.py AC-512`.

**e2e (chỉ viết):** khối `KB.log512`. Mở Logs từ menu dòng. Trong `argo.jsonl`, từ lúc bấm tới GET `/logs` có > 2 request là sai.

**Phụ thuộc:**
- AC-511, để `read_target` không gọi app-ds.
- Không phụ thuộc PRD bỏ phiên PROD.

**Cỡ:** M.

**Scope:** `argo_token.py`, `man/argo/cau/argo_log.py`, `man/argo/cau/argo_xoa.py`, `man/argo/cau/__init__.py`, `man/argo/trang/argo.js`, `tests/argo_log.py`, `man/argo/tests/argo_midnight.test.cjs`, `man/argo/tests/do_tang_toc.py`, `tests/e2e_argo_midnight_wk.js`, `tests/e2e_argo_midnight_wk.sh`, `tests/e2e_argo_midnight_gia.py`.

**Falsifier:** > 2 request Argo trước log; đệm nóng mà > 0 request; > 2 tiến trình con mỗi lần mở log; pod hay container lạ vẫn có `/logs?`; trang mở log mà gọi `/argo/vi-sao`.

---

## AC-513 — lô Restart/Reload không đọc lại bảng sau mỗi app; giữa các bước dùng cây của cầu (M)

**P4, sửa `man/argo/trang/argo.js`:**
- `follow()` `:550`: thay bằng `if (el.isConnected && !opt.quiet) await load(true)`.
- `runBatch` nhánh không phải Sync (`:821-836`): trước `batchDone` (`:836`) thêm `if (el.isConnected) await load(true)`. Làm giống Sync ở `:817`.
- Một app vẫn đọc bảng 1 lần khi xong.

**P5, sửa `man/argo/cau/argo_xoa.py`:**
- `work.look()` (`:212-216`) ghi `j["cay"]` dưới `jobs_lock`. Giá trị là `cay` của `xoa-xem` sau khi `argo.clean()`, theo cùng khuôn trường với `table()` `:369-374` (`pods`, `rs`, `deploy`, `secret`, `es`, `so_secret`). Thay cả object, không sửa tại chỗ, để `progress()` (`:183`) sao nông là đủ.
- **Health của app giữa các bước (FR-193, chú thích `argo.js:515-516`):** cây không có health của app. Cách xử lý:
  - `step()` (`:198`) đặt cờ `need_app`. Lần `look()` kế gọi `xoa-xem … app` thêm 1 GET `/applications/<app>` và ghi `j["app"] = {health, sync}`.
  - Như vậy mỗi lần đổi bước có 1 request, thay cho app-bang (danh sách mọi app cộng một cây cộng một tiến trình con) như hiện nay.
- `argo_token.py` `delete_job` `xoa-xem` (`:634-643`): thêm tham số tuỳ chọn `app`. Có tham số thì in thêm `"app": {health, sync}` lấy từ `read_app`.

**P5, sửa `argo.js`:**
- `follow()` `:546-547`: nếu `x.cay` có thì gộp vào `D.rows[i]` cùng `x.app`, rồi `redrawRow`. Không gọi `readRow`.
- Giữ `readRow` (`:517-525`) chỉ làm đường lùi khi `!('cay' in x)`: cầu cũ, hoặc trang mở trước khi cầu cập nhật.

**Test receipt (`AC-513`):**
- `man/argo/tests/argo_lo.test.cjs`: lô Restart 3 app (cầu giả `:607-650`). Đếm GET `/argo/bang` có `moi=1` mà không có `repo=`: khác 1 là sai. Hiện là 3.
- `man/argo/tests/argo_midnight.test.cjs`: test FR-193 `:285` viết lại. Cầu giả `/argo/xoa/tien-do` trả `cay` và `app`.
  - Có GET `/argo/bang?…repo=` trong lúc job chạy là sai.
  - Dòng không vẽ pod hay health của `cay` là sai.
  - Xong việc một app thì đúng 1 lần `load(true)`.
- `man/argo/tests/argo_cau_midnight.py`, khối AC-288: `progress()` giữa job có `cay.pods` đã che. Mỗi lần đổi bước có đúng 1 GET `/applications/<app>`. Không có GET danh sách trong lúc job chạy.
- **Lệnh:** `node --test --test-force-exit --test-timeout=30000 man/argo/tests/argo_lo.test.cjs man/argo/tests/argo_midnight.test.cjs && python3 man/argo/tests/argo_cau_midnight.py`

**Số đo trước (ĐẾM):**
- Lô N app đọc cả bảng N lần.
- Mỗi lần đổi bước có 1 app-bang, tức danh sách cộng 1 cây cộng 1 tiến trình con.
- Script: `do_tang_toc.py AC-513` (phần cầu). Phần trang đếm trong test.

**e2e (chỉ viết):** khối `KB.lo513`, sau `KB.lo326`. Lô Restart 2 app. Trong `argo.jsonl`, từ POST `/argo/xoa` đầu tới toast tổng có > 1 GET `/api/v1/applications` (danh sách) là sai.

**Phụ thuộc:**
- Không cần AC nào trong PRD này. Làm sau AC-511 thì dễ rebase hơn.
- Bỏ phiên PROD: AC-380 sửa `runBatch` (bỏ app thiếu quyền), nên có xung đột chữ. Làm sau AC-380 nếu nó đã merge.

**Cỡ:** M (P4 cỡ S, P5 cỡ M).

**Scope:** `man/argo/trang/argo.js`, `man/argo/cau/argo_xoa.py`, `argo_token.py`, `man/argo/tests/argo_lo.test.cjs`, `man/argo/tests/argo_midnight.test.cjs`, `man/argo/tests/argo_cau_midnight.py`, `man/argo/tests/do_tang_toc.py`, `tests/e2e_argo_midnight_wk.js`, `tests/e2e_argo_midnight_wk.sh`, `tests/e2e_argo_midnight_gia.py`.

**Falsifier:** lô N app đọc bảng > 1 lần; trong job có GET `/argo/bang?repo=` khi cầu đã trả `cay`; có GET danh sách app ở Argo trong lúc job chạy.

**Câu hỏi cho lead:** health và sync của dòng giữa các bước nay đọc 1 GET app mỗi lần đổi bước (đã tính ở trên). Nếu muốn bỏ hẳn, health chỉ cập nhật khi xong việc. Plan chọn giữ health, vì FR-193 vẽ «Progressing».

---

## AC-514 — mở hộp Restart không đọc Why? mới; một Restart hỏi can-i ≤ 1 lần, dùng chung đệm với AC-380 (M)

**Đệm can-i chung, ở `man/argo/cau/argo.py`.** Ba hàm mới, AC-380 dùng lại:
- `can_i_get(env, app, act, toi_da=60) -> True | False | None`;
- `can_i_put(env, app, act, val)`;
- `can_i_forget()`.

Nơi lưu và khoá:
- Một khoá `runner.memory[runner.counter_lock("argo-cani")]` chứa `{(ENV, app, act, ai): (luc, val)}`.
- `ai` là `danh_tinh` của C-PROD-1 (`prod_access.view()["argo"]`) khi cụm là prod, `""` khi nonprod. Token đổi người thì khoá đổi.
- Không có token nào trong khoá hay giá trị.

Ai đọc, ai ghi:
- **AC-380** (`quyen()`, plan bỏ phiên PROD §AC-380 bước 5): ghi từng mục vào đệm này, thay cho `runner.memo("argo-quyen:…", 300)` riêng. Màn đọc mục ≤ 300 s. 403 lúc ghi thì `can_i_put(…, False)`.
- **Đường ghi của AC-514** chỉ dùng mục ≤ 60 s (Q1-9).
- **`why()`** (`argo.py:333`): ghi `quyen_xoa` vào đệm khi giá trị là True hoặc False. Mở Restart ngay sau Why? thì 0 can-i.

Khi nào xoá đệm:
- `nguon/argo/login.py:78` và `:99` gọi `runner.delete_buffer("argo-cani", every=True)`. Đăng nhập lại thì có thể là người khác.

**Sửa `argo_token.py`:**
- `delete_job` (`:626-670`) nhận cờ cuối `biet`. Có cờ thì bỏ `can_delete` (`:644`), coi `yes = True`. Cờ này chỉ cầu truyền, tiến trình con tin cha.
- `xoa-ke-hoach` (`:645-646`) in thêm `cay` (một GET `resource-tree`, `tree_summary`). Nhờ vậy kiểu `rs` không cần `xoa-xem` riêng.
- `xoa-kiem` và `xoa` nhận cờ `biet` như trên.

**Sửa `man/argo/cau/argo_xoa.py`:**
- `open_plan` (`:47-117`):
  - Kiểu `rs`, `restart` và `pod` không gọi `argo.why`.
  - `day_luc = argo.last_push(env)`.
  - Thứ tự pod lấy từ `pods` của Why? **chỉ khi** đệm `argo-why` còn hạn (đọc, không gọi). Nếu không thì theo `k["pod"]`.
  - Kiểu `rs` đọc `rs` từ `k["cay"]`, bỏ `xoa-xem` (`:86`).
  - Kiểu `nap` và `secret` vẫn cần `es` và `aws` từ Why?, nên gọi `argo.why(app)` không ép (đệm ≤ 10 s) thay cho `why(app, True)` (`:58`).
  - Trước `xoa-ke-hoach`: `can_i_get(env, app, "delete")` có True thì truyền `biet`. Sau đó `can_i_put` theo `co_xoa`.
- `run()` (`:146`): `xoa-kiem` truyền `biet` khi `can_i_get(…, 60)` là True. Nếu không thì hỏi rồi `can_i_put`.
- `work.delete()` (`:220`): truyền `biet` khi `can_i_get(…, 60)` là True. Nếu không thì tiến trình con hỏi, và cầu ghi kết quả.
  - Gặp `quyen` (403 ở DELETE hoặc can-i no) thì `can_i_put(…, False)` và `Stop("dung", …)`, như cũ.
  - Restart theo pod chạy quá 60 s thì lần xoá sau hỏi lại. Số can-i tăng theo thời gian chạy, không theo số pod. Đây là đúng Q1-9.
- Docstring `:3` và `:121`: «can-i đệm ≤ 60 s (Q1-9, FR-166 đổi)».

**Test receipt (`AC-514`).** `tests/argo_xoa.py`: Argo giả `:86` đếm `/api/v1/account/can-i/`, đếm thêm tiến trình con và GET manifest pod.
- (a) Mở Restart (`rs`) rồi gửi trong 60 s, cho tới khi job xong: can-i > 1 là sai. Hiện là 4.
- (b) Gửi sau 61 s (lùi `luc` của mục): can-i > 2 là sai.
- (c) Mở hộp `rs`: > 1 tiến trình con, hoặc > 0 GET manifest pod, là sai.
- (d) can-i trả yes, nhưng Argo giả trả 403 ở DELETE ReplicaSet: job `ket_qua` khác `dung`, hoặc mở lại hộp vẫn hỏi can-i yes (đệm phải là False), là sai.
- (e) Ca can-i no hoặc 500 có sẵn (`:280-293`) vẫn đúng.

`man/argo/tests/argo_cau_midnight.py`, khối AC-288 (`:387-418`): chạy lại, sửa số lời gọi nếu test đang đếm.

**Lệnh:** `python3 tests/argo_xoa.py && python3 man/argo/tests/argo_cau_midnight.py`. AC-380 đã có thì thêm `&& python3 man/argo/tests/argo_prod.py`.

**Số đo trước (ĐẾM):**
- Restart `rs`: 4 can-i, 3 tiến trình con lúc mở, 2 lúc chạy.
- Restart theo pod: 3 + N can-i.
- Script: `do_tang_toc.py AC-514`.

**e2e (chỉ viết):** khối `KB.rs514`. Restart pods một app trên Argo giả. Trong `argo.jsonl` có > 1 GET can-i là sai.

**Phụ thuộc:**
- **AC-380 phải xong trước** (PRD §7).
- AC-511, để không còn app-ds trong `open_plan`.
- Nếu AC-380 đã merge với `argo-quyen` riêng, AC-514 chuyển nó sang `argo-cani` và giữ test `argo_prod.py` «hai lời gọi trong 5 phút chỉ một lần can-i».

**Cỡ:** M.

**Scope:** `argo_token.py`, `man/argo/cau/argo.py`, `man/argo/cau/argo_xoa.py`, `nguon/argo/login.py`, `tests/argo_xoa.py`, `man/argo/tests/argo_cau_midnight.py`, `man/argo/tests/argo_prod.py`, `man/argo/tests/do_tang_toc.py`, `tests/e2e_argo_midnight_wk.js`, `tests/e2e_argo_midnight_wk.sh`, `tests/e2e_argo_midnight_gia.py`.

**Falsifier:** > 1 can-i cho một Restart gửi trong 60 s sau khi mở; Argo trả 403 mà Restart báo thành công; mở hộp Restart đọc manifest pod (tức Why? đầy đủ).

---

## AC-515 — Show full: tìm có debounce, cuộn ảo, chữ không đổi (M, Q1-10 chọn a)

**Sửa `man/argo/trang/argo.js`**, khối log `:1048-1200`:
- **Ngưỡng:** hằng `VWIN = 2000`.
  - `shown().length ≤ VWIN` thì `paint` giữ y đường cũ. Live CAP là 600 và chế độ 200 dòng, nên prototype và đo 1:1 không đổi.
  - `shown().length > VWIN` thì đi đường ảo.
- **Đếm khớp, một lượt trên mọi dòng của `shown()`:**
  - Dựng `RegExp` một lần cho `test` và một lần cho `mark`, thay cho mỗi dòng một `RegExp` (`:1063`).
  - Ra mảng `HIT` gồm chỉ số các dòng khớp. `L.hits = HIT.length`. Chuỗi «x of N lines» và «No line matches» giữ nguyên (`:1069`).
- **Cửa sổ dựng:**
  - Khoảng `[s, e)` bao `box.scrollTop / h` cộng phần thừa trên dưới, `e - s ≤ VWIN`.
  - `h` là chiều cao dòng đo từ dòng đầu đã dựng. Khi Wrap bật, `h` là trung bình của các dòng đã dựng.
  - Hai phần đệm `<span class="ag-pad" style="display:block;height:…px">` ở trên và dưới giữ tổng chiều cao. Style inline đã có tiền lệ ở `skel()` `:1086`, nên CSP không chặn và không sửa `argo.css`.
  - Dòng khớp mang `data-hit` theo chỉ số toàn cục trong `HIT`, để `markCur` vẫn đúng.
  - Sự kiện `scroll` của `box` (rAF, không dựng lại khi vẫn trong cửa sổ) dời cửa sổ.
- **Nhảy tới dòng khớp:** `markCur` và `jumpTo` (`:1075-1080`). Nếu dòng khớp hiện tại nằm ngoài cửa sổ thì đặt `scrollTop = idx * h`, dựng lại, rồi `scrollIntoView`. ↑/↓ tới được cả dòng 1.
- **Debounce:** ô tìm `:1191` debounce 120 ms. Enter, ↑ và ↓ chạy ngay phần còn chờ (flush) trước khi nhảy.
- **Lần mở Show full đầu:** `readOnce` (`:1136-1138`) đi đường ảo, cuộn về cuối như cũ.
- **Không đổi:**
  - Copy (`:1173-1176`) vẫn lấy `shown()`, tức mọi dòng.
  - Download do cầu làm.
  - `footer` (`:1087-1091`) và mọi chữ.
  - Live (≤ 600 dòng) và cờ `.new` (`:1109`) chỉ chạy ở đường cũ.

**Test receipt (`AC-515`).** `man/argo/tests/argo_midnight.test.cjs`: cầu giả `/argo/log` trả 50 000 dòng với `full=1`. Các ca sau là sai:
- Mở Show full mà `.ag-ln` > 2 000.
- Một phím mà `.ag-ln` > 2 000.
- 5 phím trong 100 ms mà `paint` chạy > 1 lần. Đếm bằng số lần gán `innerHTML` của `box` qua spy.
- Từ khoá chỉ khớp dòng 10 và dòng 49 990: «2 lines» sai, hoặc ↑ không làm dòng 10 có `.cur`.
- Copy trả < 50 000 dòng.
- Số khớp khác với cách tính cũ, tức `filter(test).length` trên cùng dữ liệu.
- Log 300 dòng mà HTML khác bản cũ. Kiểm bằng ảnh chụp chuỗi.

**Lệnh:** `node --test --test-force-exit --test-timeout=30000 man/argo/tests/argo_midnight.test.cjs`

**Số đo trước (ĐO, XÉT):** 13–17 MB HTML và 30–92 ms dựng chuỗi mỗi phím, với 50 000 dòng. Script: `node man/argo/tests/do_log_tim.cjs`. Script này in byte HTML, số `.ag-ln` và ms mỗi phím. Mục tiêu: ≤ 2 000 dòng mỗi lần dựng.

**e2e (chỉ viết):** khối `KB.log515` trong `tests/e2e_argo_midnight_wk.js` (WKWebView thật).
- Argo giả trả log 20 000 dòng khi có cờ `$W/co/log-dai-<app>`, thêm vào `e2e_argo_midnight_gia.py`.
- Show full rồi gõ một chữ. `.ag-ln` > 2 000 là sai. Cuộn `scrollTop = 0` mà không thấy dòng 1 là sai.

**Đo 1:1:** chạy lại `MAN=argo TRANG_THAI=<trạng thái log> … do_1_1_mac.sh` (phiên khác). Dưới ngưỡng thì phải không đổi.

**Phụ thuộc:** không có, kể cả với PRD bỏ phiên PROD.

**Cỡ:** M.

**Scope:** `man/argo/trang/argo.js`, `man/argo/tests/argo_midnight.test.cjs`, `man/argo/tests/do_log_tim.cjs`, `tests/e2e_argo_midnight_wk.js`, `tests/e2e_argo_midnight_wk.sh`, `tests/e2e_argo_midnight_gia.py`.

**Falsifier:** một phím hoặc lần mở Show full dựng > 2 000 dòng DOM; số khớp khác bản cũ; không cuộn hay ↑/↓ tới được dòng đầu; Copy thiếu dòng.

---

## AC-502, phần Argo — `argo_token.status` đọc exp từ đệm của `keychain.py`; bỏ đệm khi đăng nhập Argo xong (S)

**Hợp đồng với jig-svc-setup.** Plan Setup chưa có trong `plan/`, nên plan này dựa vào `xet/jig-svc-setup.md:25`:
- `keychain.info(name) -> {"co": bool, "exp": float | None}`. Có đệm 20 s, không đệm lỗi, không giữ value.
- `keychain.forget(name=None)`.

**Giả định:**
- `info` ném `KeychainError` khi Keychain từ chối (Deny), như `get`.
- Trong tiến trình con, `info` dùng `_con` nếu có (AC-503 bước 1).

Nếu Setup đặt tên khác thì chỉ đổi tên gọi. Nếu Setup không có `info` thì phần này dừng lại; Argo không tự giải JWT trên giá trị lấy từ đệm (D-111).

**Sửa `argo_token.py`:**
- `status(which)` (`:70-80`):
  - **Cụm prod:** biến `ARGO_PROD_TOKEN` của tiến trình (giữ thứ tự `:40-41`) thì giải exp từ biến như cũ. Nếu không thì `keychain.info("ARGO_PROD_TOKEN")`.
  - **Nonprod:** `keychain.info("ARGO_NONPROD_TOKEN")`. Nếu không có, hoặc ra `KeychainError`, thì rơi về tệp `FILE` (`:51-55`, đọc tệp không gọi `security`) và giải exp như cũ.
  - Trả `{co, con_phut}` cùng khuôn, `con_phut` tính từ exp như `:79`.
- Tách `_exp(t) -> float | None` để dùng chung.

**Sửa `nguon/argo/login.py`:**
- `:78` (`trang == "xong"`) và `:99` (sau `migrate_argo_file`): thêm `keychain.forget("ARGO_NONPROD_TOKEN")`.
- Ở `:99`, `cai_dat.migrate_argo_file` của Setup cũng `forget`. Lần gọi thứ hai vô hại, nhưng giữ được hành vi kể cả khi Setup đổi chỗ.

**Sửa `nguon/argo/cum.py`:** `token_state` (`:28-39`) không đổi chữ. Sau AC-381 hàm này chỉ còn gọi `argo_status(which)`, nên tự hưởng đệm.

**Test receipt (`AC-502`).** Tệp mới `man/argo/tests/argo_token_dem.py`, dùng `security` giả có đếm qua `JIG_SECURITY_BIN`, khuôn của `tests/argo_sync.py:93`. Các ca sau là sai:
- `GET /argo/bang?env=SIT` hai lần trong 20 s (gọi `argo.table`, `cum.token_state`): lần hai > 0 `security`. Hiện là 1.
- Sau `argo_app_report({"trang": "xong"})` hoặc `run_argo_login` rc=0 với tiến trình giả ghi Keychain giả, gọi `argo_view()` ngay mà vẫn `co: false`.
- `status()` trả `con_phut` khác cách tính cũ, trên cùng JWT.
- Deny (`security` thoát mã lỗi khác 44): không rơi về tệp. Ca có sẵn ở `tests/keychain.py:134`, chạy lại, không sửa.

**Chạy lại, không sửa** (tệp của chủ khác hoặc MỒ CÔI): `tests/keychain.py`, `tests/ket_noi.py`, `tests/cai_dat.py`.

**Lệnh:** `python3 man/argo/tests/argo_token_dem.py && python3 tests/keychain.py && python3 tests/ket_noi.py`

**Số đo trước (ĐO, Setup):** `/ket-noi` 4 lần `security`. Phần Argo: mỗi `/argo/bang` gọi 1 lần, kể cả khi trúng đệm, và mỗi lượt poll `argo_view` gọi 1 lần. Script: `do_tang_toc.py AC-502`.

**e2e:** không. Keychain thật chỉ có trên Mac; tầng cầu đã phủ.

**Phụ thuộc:**
- AC-502 phần `keychain.py` của jig-svc-setup xong trước.
- **AC-381 xong trước** (`token_state` bỏ `prod_session`, PRD §7).
- Cũng sau AC-365, qua Setup.

**Cỡ:** S.

**Scope:** `argo_token.py`, `nguon/argo/login.py`, `nguon/argo/cum.py`, `man/argo/tests/argo_token_dem.py`, `man/argo/tests/TESTS`, `man/argo/tests/do_tang_toc.py`.

**Falsifier:** `/argo/bang` ấm > 0 `security`; đăng nhập Argo xong mà chip hoặc `argo_view` chưa thấy token mới ngay; trong cầu có biến hay đệm chứa value token.

---

## AC-503, phần Argo — tiến trình con `argo_token.py` đọc mỗi token tối đa một lần (S)

**Hiện trạng:**
- Tiến trình con nonprod gọi `security` 6 lần: 4 ở `export_env` (`:727`), 1 ở `status()` (`:84`, `:155`, `:339`), 1 ở `scope()` (`:88`, `:158`, `:341`).
- Hai lần sau là hai `read_token` riêng rẽ.

**Sửa `argo_token.py`.** Không cần chờ `_con` của Setup:
- `read_token("nonprod")`, chỉ trong tiến trình con: dùng biến `ARGO_NONPROD_TOKEN` trước nếu có.
  - Biến này đáng tin. Cầu bỏ mọi `ARGO_*_TOKEN` khỏi môi trường con (`man/argo/cau/argo.py:64`), nên biến chỉ có thể đến từ `export_env` vừa chạy hoặc từ người dùng tự đặt.
  - Người dùng tự đặt thì skill vốn đọc biến trước, nên kết quả không đổi.
- `run` (`:82-94`), `app_list` (`:155-158`) và `sync_client` (`:339-341`) đọc token **một lần**: `t = read_token(which)`.
  - Kiểm `_exp(t)` thay cho `status(which)`.
  - Gọi `scope(which, t)`. `scope` nhận `t` tuỳ chọn, không đọc lại.
  - Câu lỗi và mã thoát giữ nguyên.
- Không thêm biến module để giữ token. `argo_token` cũng được cầu nhập (`cum.py:12`, `login.py:18`), nên giữ token ở module là trái D-111.

**Kết quả:**

| Ca | Trước | Bước 1 |
|---|---|---|
| Tiến trình con nonprod | 6 | 4 (chỉ `export_env`) |
| Tiến trình con prod | 6 | 5 (4 ở `export_env` cộng 1 `ARGO_PROD_TOKEN`) |

Prod còn 5 vì `NO_EXPORT` loại token prod khỏi `export_env` (`keychain.py:29`, D-18).

**Báo lead:** falsifier PRD «tiến trình con Argo > 4 (bước 1)» chỉ đúng với nonprod. Prod ở bước 1 là 5. Đề nghị sửa chữ thành «nonprod > 4, prod > 5 (bước 1); prod > 2 (bước 2)».

**Test receipt (`AC-503`).** `man/argo/tests/argo_token_dem.py`: chạy tiến trình con thật `argo_token.py app-xem sit <app>` và `why sit <app>` với `security` giả có đếm và Argo giả. Các ca sau là sai:
- nonprod > 4 lần;
- prod (PROD hoặc PREPROD-cụm-PROD) > 5 lần;
- 16 tổ hợp có/không cho 4 token, kết quả JSON khác bản cũ (bảng kỳ vọng chụp từ mã trước khi sửa);
- token trong biến `ARGO_NONPROD_TOKEN` của cầu lọt vào tiến trình con. `child_env` vẫn bỏ.

**Lệnh:** `python3 man/argo/tests/argo_token_dem.py && python3 tests/argo_sync.py && python3 man/argo/tests/argo_cau_midnight.py`

**Số đo trước:** 6 lần, cả nonprod lẫn prod. Script: `do_tang_toc.py AC-503`.

**Phụ thuộc:**
- Làm sau phần Argo của AC-502, cùng hàm `status` và `read_token`.
- Không cần `_con` của Setup.
- Bước 2 (`security -i`) là việc của Setup. Argo không sửa gì thêm.

**Cỡ:** S.

**Scope:** `argo_token.py`, `man/argo/tests/argo_token_dem.py`, `man/argo/tests/do_tang_toc.py`, `man/argo/tests/TESTS`.

**Falsifier:** nonprod > 4 hoặc prod > 5 lời gọi `security` mỗi tiến trình con (bước 1); 16 tổ hợp cho kết quả khác bản cũ.

---

## Bảng tóm tắt

| AC | Tệp chính | Test receipt | Phụ thuộc | Cỡ |
|---|---|---|---|---|
| AC-511 | `man/argo/cau/argo.py` (`find_app`, `table`, `argo_list`) | `argo_cau_midnight.py`, `tests/argo_sync.py` | không | S–M |
| AC-512 | `argo_token.py` (`log-dich`), `argo_log.py` (`target`, `containers`), `__init__.py` (`/argo/log/c`), `argo.js:1143` | `tests/argo_log.py`, `argo_midnight.test.cjs` | AC-511 | M |
| AC-513 | `argo.js` (`follow`, `runBatch`), `argo_xoa.py` (`look`, `cay`) | `argo_lo.test.cjs`, `argo_midnight.test.cjs`, `argo_cau_midnight.py` | (AC-380, chữ) | M |
| AC-514 | `argo.py` (đệm `argo-cani`), `argo_xoa.py` (`open_plan`, `run`, `work`), `argo_token.py` (`delete_job`) | `tests/argo_xoa.py`, `argo_cau_midnight.py` | AC-380, AC-511 | M |
| AC-515 | `argo.js` (`paint`, `markCur`, ô tìm) | `argo_midnight.test.cjs`, `do_log_tim.cjs` | không | M |
| AC-502 (Argo) | `argo_token.status`, `nguon/argo/login.py:78`, `:99` | `argo_token_dem.py` (mới) | AC-502 Setup, AC-381 | S |
| AC-503 (Argo) | `argo_token.py` (`read_token`, `run`, `app_list`, `sync_client`, `scope`) | `argo_token_dem.py` | AC-502 (Argo) | S |

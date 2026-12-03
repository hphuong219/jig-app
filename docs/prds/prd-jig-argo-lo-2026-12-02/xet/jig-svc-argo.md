# XÉT PRD — Argo theo lô (FR-216, FR-217, AC-319 đến AC-328) — jig-svc-argo, 2026-12-02
Mã đọc ở worktree factory-agent-jig-sua/cfm-devops-console (jig-2.0.1, 11f3c64). Không sửa mã, không gọi Argo.
Bổ sung cho `xet/jig-svc-argo-lan-nhanh.md` (một số số dòng ở bản đó đã lệch: SYNC_TTL nay ở argo.py:67, sync_plan argo.py:106, sync_run argo.py:132).

## 0. Kết luận ngắn
- Cả 10 AC làm được trong phần của Argo: `man/argo/**` cùng `argo_token.py` (Hard refresh). **Không chạm lõi, không cần đổi `cau/confirm.py`, không đổi stack.**
- Hard refresh cần **một đường cầu mới**, khai trong `man/argo/cau/__init__.py` (ROUTES + SCOPE). `cau/routes.py` tự gom đường này, nên không phải sửa `cau/server.py` hay `cau/routes.py`.
- Có ba chỗ PRD cần sửa trước Q1:
  - (a) AC-325: khi mở lại kế hoạch Sync, phải so cả revision chứ không chỉ tên env;
  - (b) AC-324, AC-325: falsifier phải chỉ rõ đo ở tầng nào;
  - (c) Q-3: trên cụm PROD vẫn cần phiên PROD, vì token PROD chỉ có trong phiên.
- Còn một rủi ro hiệu năng: mở 4 kế hoạch song song khi đệm `argo-app` còn lạnh (xem mục 5).

## 1. Từng AC: đo được không, falsifier chạy bằng test nào, sửa gì

Hạ tầng test đang có:
- `man/argo/tests/argo_midnight.test.cjs`: DOM giả cùng cầu giả viết trong `fetch`. Đếm được số POST và số yêu cầu đang chờ, vì promise có thể giữ treo.
- `man/argo/tests/trang_thai.cjs`: các trạng thái dùng để đo 1:1.
- `man/argo/tests/argo_cau_midnight.py`: cầu thật cùng Argo giả. `GOI` hiện chỉ ghi method và path, cắt mất query ở dòng 134 (`self.path.split("?")[0]`).
- `tests/argo_sync.py`, `tests/argo_xoa.py`: test cầu cho Sync và xoá. Đã có chiêu lùi `luc` của kế hoạch để làm nó hết hạn (argo_sync.py:196, argo_xoa.py:353).
- `tests/e2e_argo_midnight_wk.js` (chạy qua `.sh`) với `tests/e2e_argo_midnight_gia.py`: Argo giả ghi `$W/argo.jsonl` {m, p, ma, q}, có cả query. Hai tệp này đang MỒ CÔI chủ; được coi là test của đơn vị.

| AC | Đo được? | Falsifier chạy ở | Sửa gì | Cỡ |
|---|---|---|---|---|
| AC-319 | Có | argo_midnight.test.cjs: lọc ô Degraded rồi chọn tất cả → «2 selected»; đổi env (`#env-chung [data-env]`) → không còn thanh. Thêm: Refresh mà app biến mất thì app đó rời lựa chọn; phím `x`. Chế độ nhiều Project đo ở test L2 có sẵn (dòng 483). | argo.js: `rowHtml` (166) thêm ô `.check`. Đầu bảng ở dòng 120 thêm ô chọn tất cả. Đổi env ở dòng 112 thì xoá lựa chọn. `draw()` lọc lại lựa chọn. Phím ở 937-951. Khoá chọn theo `keyOf(a)`, vì đã gồm Project. argo.css: cột và thanh. | S |
| AC-320 | Có | argo_midnight.test.cjs: 6 dòng, tích lần lượt → ô thứ 6 `disabled` kèm title «Up to 5 apps per batch», thanh vẫn 5. Thêm: «chọn tất cả» trên 8 dòng đang hiện chỉ lấy 5 đầu, hay tắt? PRD chưa nói (xem mục 4). | argo.js, cùng chỗ với AC-319 | S |
| AC-321 | Có | argo_midnight.test.cjs: 3 app, 1 Synced → «Sync 2»; app có `JOBS` chưa xong không được đếm; app `so_secret`=2 không được đếm ở Reload, title đúng câu PRD. Dữ liệu đã có trên dòng: `so_secret` (argo.py:340), `es`/`secret`/`cay_loi` dùng trong `noReload` (argo.js:28), `pods`. | argo.js: hàm đủ điều kiện dùng lại `noReload` và `busy` (167). Thêm nhánh `so_secret > 1`. | S |
| AC-322 | Có | argo_midnight.test.cjs: chọn 3, Cancel → 0 POST `/argo/sync` và `/argo/xoa` (được phép có `/argo/sync/mo` và `/argo/xoa/mo`, vì chỉ đọc); gõ sai env → nút `disabled`. Không cần đổi `ui/jig.js`: `JIG.confirm` đã nhận `body` HTML, `danger` và `typeToConfirm` (ui/jig.js:242). | argo.js: hàm `batch()` mở kế hoạch (song song ≤4), dựng body liệt kê app và app bị loại. Khung đỏ PROD làm bằng lớp trong argo.css. | M |
| AC-323 | Có, nhưng **thực chất là test hồi quy** | tests/argo_sync.py, tests/argo_xoa.py: 3 kế hoạch → 3 POST, mỗi POST một `ma`. Gửi lại một mã thì bị từ chối (đã có cho một app: sync_run argo.py:150 `pop`). Đếm 3 dòng `argo-sync` hay `argo-delete` trong jig-thao-tac.jsonl. Cầu không đổi, nên test này chỉ chứng minh lô không bỏ qua chốt từng app. Muốn chứng minh trang thật gửi mã riêng cho từng app thì đo ở e2e_argo_midnight_wk.js (argo.jsonl có `ma`). | Không sửa cầu. Chỉ mở rộng test. | S |
| AC-324 | Có. **Falsifier cần nói rõ tầng đo** | Tầng trang (argo_midnight.test.cjs): `/argo/xoa/tien-do` của app 2 trả `xong`, `ket_qua:'dung'` (quá POD_WAIT, argo_xoa.py:24) → không có POST `/argo/xoa` mang `ma` của app 3, và dòng app 3 báo «not started». Lưu ý: PRD mở kế hoạch của mọi app ngay từ đầu, nên POST `/argo/xoa/mo` của app 3 là đúng. Falsifier phải nói «không có POST `/argo/xoa` (ghi)», không phải «không có lệnh nào». Muốn đo «không có lệnh DELETE tới Argo» thì đo ở e2e (argo.jsonl, m=DELETE, app 3). Argo giả cần thêm một kiểu pod không bao giờ Ready. | argo.js: hàng đợi tuần tự đọc `progress` như việc một app (argo.js:428-430). | M |
| AC-325 | Có, **sau khi tách tầng** | TTL là hằng của cầu (argo.py:67, argo_xoa.py:23), không có biến môi trường, nên e2e không đặt được «TTL 1 giây» mà không phải thêm móc test vào mã chạy thật. Đề xuất đo hai tầng: (1) test cầu: phản hồi `mo` mang `han` (giây) bằng SYNC_TTL hay PLAN_TTL; (2) argo_midnight.test.cjs: cầu giả trả `han:1` cùng đồng hồ giả → tới lượt app 2 thì trang POST `.../mo` lần nữa trước khi gửi, và không gửi `ma` cũ. **Thiếu trong PRD**: Sync mở lại thì phải so cả `ban` (revision) với bản đã hiện trong hộp. Lệch thì skipped với lý do «Git revision changed». Restart/Reload thì so số pod và tên RS. Nếu chỉ so tên env, người dùng sẽ duyệt tag→revision A mà cụm nhận B. Cầu chỉ chặn `doi-ban` của kế hoạch mới (sync_run, argo_token sync_app), không biết bản mà người dùng đã thấy. | argo.py `sync_plan` (106-123) và argo_xoa.py `open_plan` (47-116) trả thêm `han`. argo.js: lưu `luc` lúc nhận, mở lại khi `now - luc > han - 30s`. | M |
| AC-326 | Có | argo_midnight.test.cjs: 5 app, cầu giả giữ treo POST `/argo/sync` → đếm số đang chờ tối đa ≤3; xả lần lượt, 1 lỗi → toast «4 ok, 1 failed, 0 skipped, 0 not started». `baoMac` giả đếm được, vì `macNote` ở argo.js:14 bọc `typeof`. | argo.js: hàm `pool(n)` dùng chung cho Sync (3), Hard refresh (3), mở kế hoạch (4). Theo dõi sau Sync dùng lại vòng `/argo/sync?app=` (argo.js:557-575). | M |
| AC-327 | Có | argo_midnight.test.cjs: POST ghi của app 2 trả `{loi, can_phien_prod:true}` (khuôn của prod_session.py:80) → không còn POST ghi nào sau đó, app còn lại báo «not started». Lô Sync song song: app đã gửi thì để chạy, chỉ không gửi thêm. PRD nên nói rõ điều này. Test cầu không cần thêm, vì `gate_cluster` đã có ở sync_run argo.py:144 và argo_xoa.run 130. | argo.js | S |
| AC-328 | Có | (1) Test cầu argo_cau_midnight.py: POST đường mới → Argo giả chỉ thấy `GET /api/v1/applications/<app>?refresh=hard`, 0 POST/PUT/PATCH/DELETE. Phải sửa `GOI` (dòng 134) để giữ query. (2) argo_midnight.test.cjs: 4 app, giữ treo → ≤3 đang chờ; không có ô `[data-gate]`. (3) e2e: argo.jsonl chỉ có q `refresh=hard`. | Xem mục 2 | M |

## 2. Hard refresh (FR-217, AC-328): đường cầu, chủ, quyền
- **Đường mới**: `POST /argo/lam-moi {app}`.
  - Thêm vào `man/argo/cau/__init__.py` ROUTES (dòng 20-41), và SCOPE `project_post` (dòng 45).
  - Dùng POST chứ không dùng GET. Lý do: nó đổi trạng thái của Argo (annotation `argocd.argoproj.io/refresh` trên Application) và bắt repo-server dựng lại manifest. Đi POST thì được chốt Origin và Content-Type (server.py:97).
- **Hàm** `argo.hard_refresh(app)` trong argo.py:
  - `find_app` → `child("app-xem", env, app, "cung", limit=90)`. Không mở kế hoạch, không có `ma`.
  - Xoá đệm `argo-bang:<env>`.
  - Ghi `activity.log_event("ARGO-REFRESH", …)`.
- **argo_token.py**:
  - `read_app` (372-373) nhận `refresh` là `"normal"` hay `"hard"`.
  - `app_view` (679) và nhánh CLI `app-xem` (743-744) nhận thêm tham số `cung`.
  - Argo server giữ GET có `refresh=` tới khi refresh xong, nên với Helm phải để hạn chờ dài (90 giây).
- **`cau/confirm.py`: KHÔNG cần khai.** Lý do:
  - Đường này không nằm trong TYPE_ALWAYS hay ENV_FROM, và không có PLAN_ENV. Vì vậy `confirm.env_of` (confirm.py:41) trả None và `refusal` cho qua, đúng ý Q-3: không gõ env ở mọi env, kể cả PREPROD và PROD.
  - `prod_session.refuse_write` (prod_session.py ~313) không có đường này trong PROD_WRITE, nên cũng cho qua.
  - `codes.check_code` không áp cho Argo.
- **Lõi (`cau/server.py`, `cau/routes.py`): không chạm.** `routes.py` gom ROUTES và SCOPE của màn (routes.py:33-52).
- **Chỉ một ngoại lệ chạm chủ khác:** nếu muốn Hard refresh hiện trong Activity (`log_action`). Khi đó phải:
  - thêm `"argo-refresh"` vào `STATUS_KIND` ở `cau/activity.py:36` (jig-svc-vo);
  - thêm nhãn vào `shell.html:1267` HD_TT (jig-svc-vo);
  - thêm nhãn vào `man/jenkins/trang/jenkins.js:24` TT (jig-svc-jenkins).

  Đề xuất **không** ghi Activity, chỉ ghi `log_event` vào log cầu, vì Hard refresh không ghi gì vào cụm. Cần Authority chốt (câu hỏi mới Q-5).
- **Quyền Argo (RBAC)**:
  - Theo mã server của Argo CD, `ApplicationService.Get` chỉ enforce `applications, get`, cả khi có `refresh=hard`. Jig đã dùng `refresh=normal` cùng token đó ở `sync_plan`, nên không cần quyền mới và không cần can-i.
  - Chưa thử trên Argo thật của CFM. Bước LÀM phải thử một lần trên SIT. Token bị 403 thì trả câu `quyen` có sẵn (READ_TEXT).
  - Không dùng `POST …/sync` hay `PUT`. Không dùng `argocd app get --hard-refresh` qua CLI.

## 3. Ý kiến về Q-1 đến Q-4
- **Q-1 (trần 5 cho mọi env): đồng ý.**
  - Đơn giản, test được bằng một hằng.
  - Trần này cũng giữ tải của cầu ở mức nhỏ: mở kế hoạch nghĩa là mỗi app một tiến trình con `app-xem` có refresh, cộng `find_app`.
  - Cần chốt thêm: «chọn tất cả» khi có hơn 5 dòng đang hiện thì làm gì. Đề xuất: chọn 5 dòng đầu theo thứ tự đang xếp, kèm lời «Up to 5 apps per batch».
- **Q-2 (gõ env một lần cho lô): đồng ý.**
  - Mọi app trong lô cùng env (bảng một env), và cầu vẫn so `xac_nhan` của từng POST (sync_run argo.py:140, argo_xoa.run ~127). Trang gửi cùng chuỗi đã gõ cho từng app.
  - Không cần đổi cầu.
- **Q-3 (Hard refresh không gõ env, không cần phiên PROD): đồng ý không gõ env, nhưng câu «không cần phiên PROD» sai trên thực tế.**
  - Token Argo PROD chỉ được đưa cho tiến trình con khi phiên PROD còn hạn (prod_session.py:121-125, argo.py:53-59). Ngoài phiên thì ngay cả bảng của cụm PROD cũng không đọc được.
  - Vì vậy Hard refresh trên cụm PROD cũng chỉ chạy được trong phiên PROD. Jig không cần thêm `gate_cluster`; khi không có token thì trả câu đăng nhập hay phiên như lúc đọc bảng.
  - PRD nên viết: «không có chốt ghi PROD riêng; cần token PROD như mọi lần đọc PROD».
- **Q-4 (lệch prototype M-A12): chấp nhận.**
  - Ghi M-A12 ở đầu argo.js (dòng 3-5), cùng chỗ với M-A1 đến M-A11.
  - Thêm trạng thái «có chọn» vào `trang_thai.cjs` để đo 1:1 phần không lệch.
  - Hard refresh trong menu More đổi danh sách 7 mục mà test argo_midnight.test.cjs:444 đang khoá («7 mục đúng thứ tự»). Lệch này phải nằm trong M-A12, và test đó phải sửa thành 8 mục.

## 4. AC thiếu hay mơ hồ
- AC-320: chưa nói «chọn tất cả» làm gì khi có hơn 5 dòng đang hiện (xem Q-1).
- AC-324: «không có lệnh xoá nào» phải tách hai tầng: trang (POST `/argo/xoa`) và e2e (DELETE tới Argo). Việc mở kế hoạch của app 3 là hợp lệ.
- AC-325: thêm điều kiện so revision (Sync) và số pod hay RS (Restart/Reload) khi mở lại. Đổi falsifier «TTL 1 giây» thành «cầu giả trả `han`=1» ở tầng trang, cộng test cầu kiểm `han`.
- AC-327: với Sync song song, nói rõ app đã gửi trước khi hết phiên vẫn chạy tiếp, chỉ các app chưa gửi mới «not started».
- AC-321: lý do title của «Hard refresh 0» chưa có câu. Đề xuất dùng câu BUSY có sẵn (argo.js:24).
- Thiếu AC cho việc đang chạy một lô mà người dùng bấm action trên một dòng trong lô. Đề xuất: dòng của lô có `JOBS` busy, nên nút một app tự tắt như nay. Thêm một dòng vào falsifier của AC-321.
- Thiếu điều kiện cho việc rời trang hay đổi env giữa lô. Đề xuất: lô vẫn chạy (JOBS là của `JIG.argo`, argo.js:55-75), đổi env chỉ ẩn dòng, toast cuối vẫn hiện. Cần một câu trong FR-217.

## 5. Rủi ro kỹ thuật (trong phần Argo, không chạm ai)
- **Đệm lạnh khi mở 4 kế hoạch song song.** `find_app` gọi `argo_list` (argo.py:89, 21-40). `runner.memo` không gộp các lần gọi cùng lúc (cau/runner.py:90-106), nên 4 lần mở song song lúc đệm lạnh sẽ chạy 4 tiến trình `app-ds`, mỗi tiến trình đọc mọi env, hạn 90 giây. Ngoài ra `sync_run` xoá đệm `argo-app` sau mỗi Sync (argo.py:160), nên mở lại kế hoạch giữa lô cũng đọc lại cả danh sách.
  - Cách sửa trong phần Argo: trang chờ kế hoạch đầu xong rồi mới mở song song các kế hoạch còn lại; hoặc đặt khoá quanh `argo_list` trong argo.py.
  - Không sửa `cau/runner.py`.
- Restart tuần tự 5 app, mỗi app tới POD_WAIT 180 giây mỗi pod, có thể quá 10 phút. Đây đúng là trường hợp AC-325, nên hợp lệ.
- `argo_xoa.running` chặn hai việc trên cùng một app (argo_xoa.py:139). Trong lô thì không đụng, vì mỗi app chỉ có một việc.

## 6. Cỡ, chạm lõi, chạm chủ khác, stack
- **Cả gói: M–L.**
  - argo.js khoảng +250 dòng (chọn, thanh, `batch`, `pool`, hàng đợi, toast tổng, Hard refresh một app);
  - argo.css khoảng +30 dòng;
  - argo.py và argo_xoa.py khoảng +20 dòng (`han`, `hard_refresh`);
  - argo_token.py khoảng +5 dòng;
  - `__init__.py` +2 dòng;
  - test: argo_midnight.test.cjs khoảng +200 dòng, trang_thai.cjs, argo_cau_midnight.py, tests/argo_sync.py, tests/argo_xoa.py, e2e_argo_midnight_wk.js cùng gia.py.

  Đề xuất chia commit theo thứ tự: AC-328 trước (cầu, độc lập), rồi AC-319 đến AC-321 (chọn, thanh), rồi AC-322 đến AC-327 (chạy lô).
- **Lõi: không chạm.** Không sửa `cau/server.py`, `cau/routes.py`, `cau/runner.py`, `cau/prod_session.py`.
- **Chủ khác: không bắt buộc.**
  - `cau/confirm.py` (jig-svc-setup): không cần.
  - `ui/jig.js` (jig-svc-vo): không cần.
  - Chỉ chạm khi Authority muốn Hard refresh vào Activity: jig-svc-vo (`cau/activity.py:36`, `shell.html:1267`) và jig-svc-jenkins (`man/jenkins/trang/jenkins.js:24`).
- **Stack: không đổi.** Chỉ dùng JS ES module, Python stdlib và các test runner đang có.
- **Câu hỏi mới cho Authority:** Q-5. Hard refresh có ghi vào Activity không? Đề xuất: không.

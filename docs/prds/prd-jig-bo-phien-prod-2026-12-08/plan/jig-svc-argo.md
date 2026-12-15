# Plan phần Argo — PRD bỏ phiên PROD (jig-svc-argo, 2026-12-08)

Đọc mã trên nhánh `docs/bo-phien-prod-2026-12-08` (e5c279c). Chỉ đọc mã, không chạy gì. Số AC theo PRD hiện tại. Mã AC trong `xet/jig-svc-argo.md` là số CŨ (AC-376/377/378 cũ = AC-379/380/381 mới).

Đã chốt và áp vào plan này:
- **Q-A:** `quyen` null nghĩa là nút **bật**, kèm «Permission not checked». Khác đề xuất trong bản XÉT (null = tắt), bản XÉT bỏ.
- **Q-B:** không spike. Rủi ro RBAC chi tiết của Argo 3.x (can-i thô nói «yes» mà xoá resource con vẫn 403) được bù bằng học từ 403. Phần «Authority thử ở TEST» nằm ở §5.
- **Q-E:** trần 5 app chỉ áp cho `JIG.env === 'PROD'`. `capped()` ở `argo.js:30` giữ nguyên, test `argo_lo.test.cjs:329` giữ nguyên.
- **D-78:** Argo dùng hai quyền `sync` và `delete`. Restart, Reload, Delete pod và Delete Secret đều dùng `delete`. Prototype còn ghi `action/restart`, nhưng PRD đã sửa, nên theo PRD.

Thứ tự làm: **AC-381 → AC-379 → AC-380**. Phần AC-389 và AC-390 làm trong từng AC đó. AC-381 làm trước vì nó gỡ mọi chỗ dùng `prod_session`, để Setup làm được AC-367 (xoá tệp). AC-381 cũng không cần thành phần nút của vo.

---

## AC-381 — bỏ `gate_cluster`; PREPROD trên cụm PROD gõ «PROD» kèm callout (cỡ M)

**Cầu**
- `man/argo/cau/argo.py`:
  - `:17` bỏ `prod_session` khỏi dòng import.
  - `:62-68` `child_env`: bỏ `env.update(prod_session.argo_env())` và sửa docstring. Tiến trình con vẫn bị lọc `ARGO_*_TOKEN` từ cầu. `argo_token.read_token("prod")` tự đọc Keychain (`argo_token.py:40-46`).
  - `:71-73` sửa chú thích.
  - `:120-123` `sync_plan` bỏ `gate_cluster`. `:131-133` kế hoạch và phản hồi thêm `go` (env phải gõ: `"PROD"` khi `to_chuc.cluster(env)=="prod"`, ngược lại là `env`) và `cum`.
  - `:143-144` sửa docstring. `:151-153` `hard_refresh` bỏ chặn.
  - `:172` so `confirm_text` với `p["go"]` (câu lỗi «Type {go} to confirm.»). `:174-176` bỏ chặn.
  - Hàm nhỏ mới `type_env(env)`, đặt cạnh `read_target`. Hàm này là nguồn duy nhất của `go`, dùng cho cả `argo_xoa`.
- `man/argo/cau/argo_xoa.py`:
  - `:18` bỏ import.
  - `:54-56` và `:130-132` bỏ chặn.
  - `:113` lưu `go` vào kế hoạch, `:115` trả `go` và `cum`.
  - `:128-129` so với `p["go"]`.
- `man/argo/cau/__init__.py:51`: `PLAN_ENV` thành một lớp bọc. `PLAN_ENV[path]().get(ma)` trả `{"env": plan["go"]}`. `PLANS` giữ nguyên cho kiểm 409. Nhờ vậy `confirm.refusal` của lõi đòi gõ «PROD» cho PREPROD trên cụm PROD mà không phải sửa lõi.
- `nguon/argo/cum.py`:
  - `:14` bỏ import.
  - `:28-37` bỏ nhánh token của phiên. Cụm prod gọi `argo_status("prod")`, hàm này tự đọc Keychain.
  - `:2` sửa docstring.
- `argo_token.py`:
  - `:38-39` sửa docstring.
  - `:85` câu cụm prod đổi thành «Argo PROD token expired or missing. Sign in to Argo PROD in Setup.»
- `argo_sso.py`: `:31` và `:86-92` sửa chú thích, bỏ chữ `prod_session` và «chỉ sống trong phiên». Chế độ prod vẫn in token ra ống, vì Setup `_keep_argo_prod` đọc từ đó.
- **AC-389 (phần Argo):**
  - `argo.py:184` và `argo_xoa.py:~325` (`log_action("argo-delete", …)`) truyền `nguon="argo"` khi `to_chuc.cluster(env)=="prod"`.
  - Lỗi `quyen` hoặc `dang-nhap` lúc ghi được ghi một dòng có `ket_qua` theo `activity.write_res` của AC-371 (`tu_choi`).
  - Việc xoá chạy nền dừng vì 403 (`argo_xoa.py`, `Stop("dung", …403…)`, khoảng `:214`, `:222`) cũng ghi `tu_choi`.

**Trang** — `man/argo/trang/argo.js`
- `typeToConfirm`: thay `JIG.env` bằng `k.go || JIG.env` ở `:603`, `:618`, `:628`, `:639`, `:651`, `:683`. Hộp lô `:783` dùng `go` của kế hoạch đầu, và tiêu đề vẫn ghi env thật.
- Mọi POST ghi của lô gửi `xac_nhan: go` thay `E`: `runJob` và `syncOne`, khoảng `:803-860`. **Bẫy AC-324 vẫn đúng:** chụp `go` một lần lúc bấm, không đọc lại `JIG.env`.
- Callout PROD đổi theo cụm (`k.cum === 'prod'`), không theo `JIG.env === 'PROD'`:
  - `prodWarn` `:566` thành `prodWarn(k)`;
  - `danger` của Sync `:683`.
  - Thêm callout «This PREPROD writes to the PROD cluster. Same checks as PROD.» (chữ của prototype) khi `k.cum==='prod' && JIG.env!=='PROD'`. Thêm ở các hộp một app và ở hộp lô `:790`.
- Bỏ mọi nhánh `can_phien_prod`: `:581`, `:590`, `:674`, `:688`, `:703`, `:716`, `:726`, `:731`, `:746`, `:777`, `:801`, `:854`, `:864`.
  - Thay bằng hàm `signedOut(r) = r && (r.loi === 'dang-nhap' || r.kieu === 'dang_nhap')`.
  - Khuôn AC-327 giữ nguyên, chỉ đổi điều kiện: app chưa gửi thành Not started, app đã gửi theo tới xong.
  - Toast «Your Argo sign-in has ended…» kèm action Open Setup (`setup:prod:argo` ở cụm prod) do trang tự bật, **một lần mỗi lô**. Không dựa vào bọc fetch của `ui/chung.js`, vì vo gỡ bọc này ở AC-368.
- Hard refresh: không đổi trang. Menu `:918` đã bật khi app không bận.
- Badge đầu bảng `:424` hiện cả khi PREPROD chạy trên cụm PROD, chữ «PROD cluster · every write needs PROD».
- Trần lô (`capped`, `:28-31`): **không đổi** (Q-E).

**Test đơn vị (AC-390, phần Argo)**
- `man/argo/tests/argo_cau_midnight.py`:
  - viết lại `:455-508` (AC-292, D-18, AC-328): bỏ `prod_session._session/_secret`, token PROD lấy từ `security` giả (`J_KC`);
  - ca mới:
    - có token Keychain: PROD và PREPROD-cụm-PROD mở được kế hoạch Restart, Sync, Hard refresh, và có lời gọi tới cổng `pr`;
    - kế hoạch PREPROD-cụm-PROD có `go=="PROD"`;
    - `sync_run(ma,"PREPROD")` bị từ chối kèm `giu`;
    - `confirm.refusal("/argo/sync", {ma, xac_nhan:"PREPROD"}, PLAN_ENV env)` từ chối;
    - `routes.PLANS` vẫn trả kế hoạch gốc cho 409;
  - `:255` bỏ import `prod_session`, sửa câu ở `:421`.
- `man/argo/tests/argo_lo.test.cjs`:
  - `:150-152`, `:566-569`, `:803`, `:912-995` đổi `can_phien_prod` thành `{loi:'dang-nhap', kieu:'dang_nhap'}`. `signIn()` đếm toast «Argo sign-in has ended» do trang bật: đúng 1 mỗi lô, đếm bằng Set hoặc lọc `!out` (bẫy CI AC-327).
  - `:1028-1036` đổi thành gõ «PROD» và có callout PREPROD.
  - Thêm: lô PREPROD-cụm-PROD, mọi POST `/argo/sync` mang `xac_nhan:'PROD'`.
  - Giữ `:329` (PREPROD không bị trần) và thêm falsifier «PROD 6 app → chặn ở 5».
- `tests/argo_xoa.py`: `:168` bỏ import; `:224` thành «không còn `prod_session`; PROD gõ PROD và can-i yes thì mở được kế hoạch».
- `tests/argo_sync.py`: `:101` bỏ import; `:204` thành «env PROD có token Keychain: `sync_plan` không trả `can_phien_prod`».
- `tests/jk_argo_loi.py:64` C27 đổi sang đột biến trên lớp bọc `PLAN_ENV` hoặc `type_env` (trả `env` thay vì `"PROD"`). Test của PREPROD-cụm-PROD phải bắt được đột biến này.
- `man/argo/tests/TESTS`: cả 5 tệp trên đã có trong danh sách. Cần thêm `tests/e2e_argo_midnight_wk.sh` (§5 PRD không liệt kê, nhưng sửa ở dưới).

**e2e (Authority chạy ở TEST):** xem §5, mục T1, T2, T6, T7.

**receipt_cmd đề xuất:**
`python3 man/argo/tests/argo_cau_midnight.py && python3 tests/argo_xoa.py && python3 tests/argo_sync.py && python3 tests/jk_argo_loi.py && node --test --test-force-exit --test-timeout=30000 man/argo/tests/argo_lo.test.cjs man/argo/tests/argo_midnight.test.cjs && ! rg -n 'can_phien_prod|prod_session|gate_cluster|Sign in to PROD' man/argo nguon/argo argo_token.py argo_sso.py`

**scope:** `man/argo/**`, `nguon/argo/cum.py`, `argo_token.py`, `argo_sso.py`, `tests/argo_xoa.py`, `tests/argo_sync.py`, `tests/jk_argo_loi.py`, `tests/e2e_argo_midnight_wk.sh`, `tests/e2e_argo_midnight_gia.py`, `tests/proto/mien_tru.json` (chỉ khi đo 1:1 vướng chữ callout mới, xem bẫy M-A12).

**Phụ thuộc:**
- **AC-362 (lõi) phải xong trước**, nếu không thì «nút bật là chạy» ở PROD chưa đúng. `cau/server.py:118` `refuse_write` vẫn chặn `/argo/sync` và `/argo/xoa` theo env của kế hoạch. Sau AC-381, `PLAN_ENV` trả «PROD» cho PREPROD-cụm-PROD, nên PREPROD-cụm-PROD cũng bị chặn ở đó. Hôm nay `gate_cluster` đã chặn ca này, nên không phải hồi quy, nhưng e2e ghi thật chỉ có nghĩa sau AC-362.
- AC-371 (vo) cho `log_action(nguon=)`. Nếu chưa có thì `nguon` bị bỏ qua: `STATUS_FIELDS` lọc trường lạ (`activity.py:45`), nên không lỗi.

---

## AC-379 — C-PROD-1 cho Argo PROD: `prod_ready()` (cỡ M)

**Cầu**
- `argo_token.py`: lệnh con mới `san-sang <env>`, nhánh `__main__` khoảng `:716-745`.
  - Đọc `read_token(cluster)`. Không có token thì `thieu`/`thieu_token`. Không tách được JWT thì `thieu`/`sai_dang`. `exp` đã qua thì `het_phien` và **không gọi mạng**.
  - Có token còn hạn thì GET `/api/v1/session/userinfo`, `urllib` timeout 7 s, header Bearer.
  - Ánh xạ: 200 + `loggedIn` thì `san_sang`, `danh_tinh=username` (rỗng thì lấy `email`, rồi `sub`). 200 + `!loggedIn` hoặc 401 thì `het_phien`/`401`. 403 thì `tu_choi`/`403`. 5xx thì `loi`/`"<http>"`. Timeout thì `loi`/`qua_gio`. URLError, DNS, refused thì `loi`/`khong_toi`.
  - In một dòng JSON, không bao giờ có token.
  - Token chỉ ở tiến trình con, nên cầu không cầm token (FR-122, docstring `cum.py:2`).
- `nguon/argo/cum.py`: `prod_ready(ws: str) -> dict` theo C-PROD-1, đặt sau `token_state`.
  - Chạy trong `du_an.scope(ws)`.
  - Project không có env nào thuộc cụm prod (`to_chuc.cluster(e)=="prod"`, tính cả «PREPROD uses PROD») thì `khong_dung`, không gọi gì.
  - `to_chuc.cluster_url("argo","prod")` rỗng thì `thieu`/`chua_dat` kèm `NOT_SET_TEXT`.
  - Ngược lại chạy `argo_token.py san-sang prod` với `subprocess timeout=8` (≤ 8 s). Hết giờ thì `loi`/`qua_gio`.
  - `ly_do` theo bảng §4 của bản XÉT, `sua:"setup:prod:argo"`, `luc`.
  - Cuối tệp đăng ký `prod_access.register("argo", prod_ready)`. Đặt ở `nguon` để ai nạp `cum` cũng có đăng ký. `man/argo/cau/argo.py` nạp `cum` lúc mở cầu (`routes.owners()`).
  - `token_state` (`:28`) giữ cho chip token.
  - Không đệm riêng ở đây: dùng đệm 60 s / 15 s của `prod_access.view()`.
- `man/argo/cau/argo.py`:
  - Có `dang-nhap` ở **bất kỳ** lời gọi `child` nào của cụm prod (`child` `:84-95`, `table` `:361-363`) thì gọi `prod_access.forget("argo")` để C-PROD-1 kiểm lại và thành `het_phien`.
  - `table` (`:356`) trả thêm `src`, lấy từ `prod_access.view(ws)` phần `argo`, khi `st["cum"]=="prod"`.
- `man/argo/cau/__init__.py`: không thêm route `/argo/san-sang`. Trang đọc `src` qua `/argo/bang` và `/argo/quyen` (AC-380), nên chỉ có một đường đọc (C-PROD-1: «đọc qua `prod_access.view()`»).

**Trang** — `argo.js`
- Khi `src` có và `src.trang_thai !== 'san_sang'`: callout `JIG.prodNote(src)` ở đầu bảng (vị trí `[data-read]`/`notes` `:424-430`) kèm Open Setup (`JIG.openSetup('setup:prod:argo')`).
- Sync, Restart, Reload, Delete pod, Delete Secret và Restart one by one tắt kèm lý do:
  - menu `more()` `:912-922` (vẽ bằng `JIG.prodBtn`);
  - Why `:960-964` (`noWrite` thêm lý do của `src`);
  - thanh chọn `[data-lo]` (biến thể thanh lô của AC-369);
  - phím tắt `:1221+`: `disabled` không chặn phím, nên `eligible()` `:38-44` phải trả lý do khi `JIG.prodGate(src, …)` tắt.
- `dang_kiem` thì «Checking access…» và nút tắt. Trang đọc lại `/argo/quyen` sau 1,5 s, tối đa 6 lần.
- Chip token `:378-386`: ở cụm prod, `data-go` thành `JIG.openSetup('setup:prod:argo')`. `openSetup` `:386` (hash `#setup/<tab>`) thay bằng `JIG.openSetup`.
- Hard refresh, Why?, Pod logs, Ask Claude không đổi (chỉ đọc).

**Test đơn vị:** tệp mới `man/argo/tests/argo_prod.py`.
- Argo giả trên loopback, dựng theo `argo_cau_midnight.py:143`, có `/api/v1/session/userinfo` điều khiển được. `security` giả cho Keychain.
- Ca:
  - thiếu địa chỉ;
  - thiếu token;
  - token sai dạng;
  - JWT `exp` đã qua: `het_phien` và **0 lời gọi** userinfo;
  - 401;
  - 200 + `loggedIn:false`;
  - 403;
  - 503;
  - treo 15 s: `loi`/`qua_gio` trong ≤ 9 s;
  - 200: `san_sang` + `danh_tinh`.
- Kèm:
  - Project chỉ có SIT/UAT và PREPROD không dùng cụm prod: `khong_dung`, 0 tiến trình con;
  - token không có trong JSON trả về hay stdout;
  - `prod_access` có `argo` sau khi nạp `nguon.argo.cum`.

Test trang: tệp mới `man/argo/tests/argo_quyen.test.cjs` (DOM giả như `argo_lo`). Với `src` lần lượt `thieu`, `het_phien`, `tu_choi`, `loi`, `dang_kiem`:
- mọi nút ghi (menu, Why, thanh lô) có `disabled`;
- phím tắt không mở hộp;
- có callout kèm Open Setup tới `setup:prod:argo`;
- Hard refresh vẫn bật.

Thêm cả hai tệp vào `man/argo/tests/TESTS`.

**e2e (Authority chạy ở TEST):** §5, mục T3, T4, T5.

**receipt_cmd:** `python3 man/argo/tests/argo_prod.py && node --test --test-force-exit --test-timeout=30000 man/argo/tests/argo_quyen.test.cjs man/argo/tests/argo_midnight.test.cjs`

**scope:** `nguon/argo/cum.py`, `argo_token.py`, `man/argo/**`, `tests/e2e_argo_midnight_gia.py`, `tests/e2e_argo_midnight_wk.sh`, `tests/e2e_argo_midnight_wk.js`, `tests/proto/mien_tru.json`.

**Phụ thuộc:**
- **AC-364 (Setup):** `cau/prod_access.py` có `register`, `view(ws)`, `forget`. Hợp đồng là `fn(ws) -> dict`, như `xet/jig-svc-setup.md:76`.
- **AC-369 (vo):** `JIG.prodGate`, `prodNote`, `prodBtn`, `openSetup`, biến thể thanh lô.
- AC-381 xong trước.
- PRD đầu tệp ghi «AC-355 phải xong trước AC-379». Có vẻ đây là nhầm số AC-382 (`sts` của AWS). Argo không dùng `sts`. Lead xem lại.
- AC-365 (Setup) là bên bỏ `_check_argo` (`man/setup/cau/midnight.py:211-232`) và dùng `prod_ready` qua `prod_access`. Argo không sửa tệp Setup.

---

## AC-380 — C-PROD-2 theo app: `GET /argo/quyen` (cỡ M)

**Cầu**
- `argo_token.py`:
  - `one_app` `:97-108` thêm `"du_an_argo": spec.project` (đã có trong `items` của `GET /applications`, không tốn thêm lời gọi).
  - Lệnh con mới `quyen <env> <proj>/<app>…`: với mỗi app, GET `account/can-i/applications/sync/<proj>/<app>` và `…/delete/…`, chạy trong `ThreadPoolExecutor(TREE_PAR)` (pool 6, `:181`). Viết theo khuôn `can_delete` `:521-531` và tách hàm chung `can_i(A, env, action, proj, app)`.
  - Giá trị: «yes» là true, «no» là false, lỗi hay lạ là null.
  - can-i trả 401 thì in `{"loi":"dang-nhap"}` cho cả lệnh.
  - In `{"quyen": {app: {sync, delete}}}`.
- `man/argo/cau/argo.py`:
  - `table` `:369` chép `du_an_argo` (`clean(…,253)`) vào dòng.
  - Hàm mới `quyen(env, new=False)`:
    1. `e` phải có trong `ENV_ORDER`.
    2. Cụm không phải prod thì `{cum:'nonprod', src:None}`. Màn giữ hành vi cũ: can-i delete hỏi lúc mở Why hay hộp.
    3. Lấy `src` từ `prod_access.view(du_an.code())["argo"]`. Khác `san_sang` thì mọi `quyen` là null và `ly_do` lấy từ `src`.
    4. `san_sang` thì danh sách app lấy từ **đệm `argo-bang:<ENV>` của cầu** (không tin trang; chưa có đệm thì gọi `table(e)`). Chạy `child("quyen", e.lower(), *pairs, limit=30)`.
    5. Kết quả vào `runner.memo("argo-quyen:" + e + ":" + src["danh_tinh"], 300, …)`. Đệm 5 phút theo Project, env và danh tính: token đổi người thì khoá đổi.
    6. Đè kết quả bằng điều đã học từ 403 (`hoc`).
    7. `ly_do`: false thì «Your Argo account cannot sync this app.» hoặc `DELETE_NO` (`:297`). null thì «Permission not checked».
  - Học từ 403: `hoc = owner.PerProject()` lưu `(env, app, act) → (False, luc)`, giữ 5 phút.
    - `sync_run` (`:187`) gặp `kind=="quyen"` hoặc `tu-choi` có 403 thì ghi `hoc` `sync`.
    - `argo_xoa` gặp 403 lúc kiểm (`co_xoa is False`, `:153-154`) hoặc lúc chạy (`Stop` 403) thì ghi `hoc` `delete`.
    - Cả hai đều `runner.delete_buffer("argo-quyen:" + env + …)` cho đúng env đó, như PRD §3: «gặp 403 (đúng mục đó)».
  - `sync_plan` (`:115`): nếu `hoc` hoặc đệm có `sync is False` thì trả `{"loi": …, "kieu":"quyen"}`. Cầu kiểm lại chứ không chỉ trang: POST thẳng không đi qua. `open_plan` đã kiểm can-i delete trực tiếp (`argo_xoa.py:61-67`).
  - Bấm Refresh (`moi`) xoá đệm quyền của env đó.
- `man/argo/cau/__init__.py`: route `("GET","/argo/quyen"): argo.quyen(q1(q,"env"), "moi" in q)`, SCOPE `project_get`.

**Trang** — `argo.js`
- Sau `load()` (`:412-424`), mỗi phần Project có `k.cum==='prod'` thì gọi `get(p.ma, '/argo/quyen?env=E')` **song song, không chặn vẽ bảng**. Kết quả vào `Q` (khoá `keyOf(a)`). Trong lúc chờ thì `dang_kiem`.
- `eligible(kind,a,job)` `:38`: thêm `JIG.prodGate(src, Q[key], act)`, với `act = kind==='sync' ? 'sync' : 'delete'`. Tắt thì trả lý do. null + `san_sang` thì không chặn, chỉ thêm dòng «Permission not checked» cạnh nút (`prodBtn`).
- Lô: `batch` `:769-790` gom app thiếu quyền vào `bo` («Not included» kèm lý do, đã có `:789`). Thanh lô đếm app đủ điều kiện như AC-321.
- Gặp `quyen` hoặc 403 lúc ghi thì trang đặt `Q[key][act]=false`, vẽ lại dòng (`redrawRow`) và toast lý do.
- Không thêm cột quyền vào bảng. Prototype có `thQ(3)`, nhưng lưới Midnight 8 cột phải giữ cho đo 1:1 (`argo_midnight.test.cjs:145`). Lý do đặt cạnh nút trong menu, Why và thanh lô. **Lead xác nhận với Authority** nếu muốn có cột.

**Test đơn vị**
- `man/argo/tests/argo_prod.py` thêm, Argo giả can-i theo app:
  - A: sync yes, delete no. B: cả hai yes. C: can-i 500.
  - `quyen("PROD")`: A `{sync:true, delete:false}`, C `{null,null}`.
  - Hai lời gọi trong 5 phút chỉ một lần can-i.
  - Gọi song song: đo số kết nối đồng thời ≤ 6 và > 1.
  - `sync_run` A bị 403 thì lần sau `quyen` A `sync:false` và `sync_plan(A)` từ chối.
  - Không có lời gọi can-i ở env nonprod.
  - App mà trang gửi không có trong bảng thì không hỏi.
- `argo_quyen.test.cjs` thêm:
  - A sync được, delete không: Restart, Reload, Delete pod, Delete Secret của A tắt, Sync bật.
  - Lô Restart {A, B} chỉ POST `/argo/xoa/mo` cho B, A nằm trong «Not included».
  - null: nút bật kèm «Permission not checked».
  - 403 khi ghi: nút thành tắt mà không cần đọc lại.
- `tests/argo_xoa.py`: giữ các ca can-i delete `:280-293`. Chúng vẫn đúng với nonprod.

**e2e (Authority chạy ở TEST):** §5, mục T8 đến T11.

**receipt_cmd:** `python3 man/argo/tests/argo_prod.py && python3 tests/argo_xoa.py && node --test --test-force-exit --test-timeout=30000 man/argo/tests/argo_quyen.test.cjs man/argo/tests/argo_lo.test.cjs`

**scope:** như AC-379.

**Phụ thuộc:** AC-379 (lấy `src`), AC-369 (`prodGate` nhận `quyen[act]` với khoá `sync`/`delete`, biến thể thanh lô). Nếu `prodGate` của vo chỉ nhận một khoá cố định thì cần vo sửa.

---

## AC-389 (phần Argo, làm trong AC-381) — cỡ S
Phần mã đã ghi ở AC-381 (mục **AC-389**).
- **Test:** `argo_cau_midnight.py`, Argo giả trả 403 cho POST sync ở cụm PROD. Activity phải có một dòng `argo-sync` với `ket_qua` `tu_choi` và `danh_tinh` (do AC-371 tự điền từ đệm C-PROD-1).
- Ca tương tự cho `argo-delete` khi xoá ReplicaSet bị 403.
- **Phụ thuộc:** AC-371.

## AC-390 (phần Argo) — cỡ S
- Sửa 5 tệp theo §5 của PRD, xem phần test của AC-381.
- Thêm tệp mới `man/argo/tests/argo_prod.py` và `man/argo/tests/argo_quyen.test.cjs` vào `man/argo/tests/TESTS`.
- Đề nghị lead thêm `tests/e2e_argo_midnight_wk.sh`, `tests/e2e_argo_midnight_gia.py` và `tests/e2e_argo_midnight_wk.js` vào `TESTS` của Argo. Ba tệp này đang mồ côi, và phần e2e ở dưới phải sửa chúng.
- **receipt_cmd:** `! rg -n 'can_phien_prod|prod_session|phien-prod|PROD_WRITE|gate_cluster|Sign in to PROD' man/argo nguon/argo argo_token.py argo_sso.py tests/argo_xoa.py tests/argo_sync.py tests/jk_argo_loi.py tests/e2e_argo_midnight*`

---

## 5. Authority thử ở TEST (Argo thật)

Chuẩn bị:
- có token Argo PROD trong Keychain (Setup › Connections › Sign in to Argo PROD);
- một Project có env PROD;
- một lần chọn «PREPROD uses PROD».

| # | Việc | Phải thấy |
|---|---|---|
| T1 | PROD, Sync một app OutOfSync | Hộp đỏ. Gõ «PROD» thì chạy, không còn «Sign in to PROD». Activity có dòng `argo-sync` kèm danh tính Argo |
| T2 | PREPROD (uses PROD), Sync và Restart pods | Hộp có callout «This PREPROD writes to the PROD cluster». Gõ «PREPROD» bị từ chối, gõ «PROD» thì chạy |
| T3 | Xoá token Argo PROD (Setup Forget), mở PROD | Callout kèm Open Setup tới dòng Argo của hộp PROD access. Sync, Restart, Reload tắt kèm lý do. Hard refresh vẫn bật |
| T4 | Để token hết hạn (~1 h sau đăng nhập) rồi mở PROD | Trạng thái «sign-in has ended» (`het_phien`), nút ghi tắt. Đăng nhập lại ở Setup thì nút bật lại trong ≤ 60 s hoặc sau Refresh |
| T5 | Tắt VPN, mở PROD | Sau ≤ 10 s thì `loi` «Cannot reach Argo PROD», nút tắt, trang không treo |
| T6 | Hard refresh một app PROD | Chạy, không có hộp |
| T7 | Lô PROD: chọn 6 app | Bị chặn ở 5. Lô PREPROD (uses PROD) 6 app không bị chặn, gõ «PROD» |
| T8 | **RBAC thật:** ghi lại `can-i` sync và delete cho vài app của tài khoản Authority | Nút khớp `argocd account can-i …`. Ghi lại app nào `null` (Permission not checked) |
| T9 | **Rủi ro Q-B:** Restart pods (xoá ReplicaSet) một app mà can-i delete = yes | Nếu bị 403 (fine-grained RBAC 3.x): Activity có dòng 403 kèm danh tính, nút Restart/Reload/Delete của app đó tắt ngay, lần sau vẫn tắt (5 phút) |
| T10 | Màn PROD 20–30 app: so thời gian bảng hiện ra trước và sau | Bảng không chậm hơn. Quyền tới sau, có «Checking access…» trong lúc chờ |
| T11 | Tài khoản không có quyền sync một app (nếu có) | Sync của app đó tắt. Lô Sync có app đó thì app nằm trong «Not included» và không bị gửi |

e2e WK có sẵn (`tests/e2e_argo_midnight_wk.sh` qua `mac.py e2e`, Argo giả) cần bổ sung:
- userinfo và can-i ở `e2e_argo_midnight_gia.py`, dùng cờ `$W/co/khong-sync-<app>`, `$W/co/khong-xoa-<app>`, `$W/co/userinfo-401`;
- khối kiểm PREPROD gõ PROD.

Ba tệp e2e này ngoài scope của Argo trong `units.toml` (bẫy cũ AC-328), nên lead thêm vào scope.

## 6. Cần chủ khác
- **Setup (AC-364):** `register(nguon, fn)` với `fn(ws)`, `view(ws)` trả theo nguồn, `forget("argo")`. AC-365 bỏ `_check_argo` và `_memo["argo:prod"]`, lấy `danh_tinh` từ `view()`.
- **vo (AC-369):** `prodGate(src, quyen, act)` nhận `act` `'sync'|'delete'`, có biến thể thanh lô, và `JIG.openSetup('setup:prod:argo')`. **AC-371:** trường `nguon`, `danh_tinh`, `tu_choi`.
- **Lõi (AC-362):** bỏ `refuse_write`, xem phụ thuộc của AC-381. Argo không đề nghị sửa gì khác ở lõi: PREPROD gõ PROD đi qua `PLAN_ENV` của màn.
- **Lead:**
  - thêm 3 tệp e2e mồ côi vào scope và `TESTS` của Argo;
  - thêm dòng ở `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` cho biến cấp module mới `argo.hoc` (bẫy `tests/pham_vi.py` AC-201);
  - thêm regex M-A12 trong `tests/proto/mien_tru.json` nếu đo 1:1 vướng chữ «Checking access…» hay «Permission not checked».

## Stack
**Không đổi stack.** Chỉ dùng Python stdlib (`urllib`, `concurrent.futures`, `subprocess`) và JS thuần đã có.

# XÉT PRD bỏ phiên PROD: màn API (jig-svc-api)

Đọc trên nhánh `docs/bo-phien-prod-2026-12-08` (d80cf54), chỉ đọc mã. Chốt của Authority (bỏ phiên, gửi PROD gõ «PROD» + mã/Touch ID, Run flow xác nhận một lần) giữ nguyên, không bàn lại.

## 0. Màn đang chạy thế nào (để đối chiếu)
- Cấu hình Keycloak **một bộ cho cả Project**: `server`, `client`, `client_secret`, `user`, `pass`; chỉ `realm` theo env (`man/api/cau/goi_api.py:75`, `:83-84`). `user`, `pass`, `client_secret` có thể là `{{dich-vu.TRUONG}}` lấy từ tệp secret đã Fetch của env (`goi_api.py:303-305`, `man/api/cau/api.py:25-35`). Nghĩa là «Keycloak PROD» = server/client/user chung + `realm["PROD"]` + giá trị từ tệp secret PROD đã Fetch (nếu dùng `{{…}}`).
- Lấy token: `get_kc_card` (`goi_api.py:293-322`), memo `kc_card[(project, env)]` tới `expires_in - 30 s` (`:297`, `:321`); xoá memo khi lưu Settings (`:197-198`) và khi endpoint trả 401 (`:449-451`).
- Chặn phiên hiện có: `api.py:94-96` (`/api/doc`), `:103-105` (`/api/luong/doc`), import `:18`; ghi `/api/gui`, `/api/luong` chặn ở lõi `cau/prod_session.py:291` (`PROD_WRITE`) qua `cau/server.py:119`.
- Xác nhận ghi: `cau/confirm.py:23` `"/api/gui": "low", "/api/luong": "low"` → PREPROD/PROD chỉ gõ env, không mã. Chốt thứ hai ở màn: `goi_api.need_confirm` (`goi_api.py:487-498`) trả None ở PREPROD/PROD khi gõ đúng env, không xét mã. Trang: `guard()` (`man/api/trang/api.js:446-451`) dùng `JIG.confirm` chỉ có ô gõ env ở PREPROD/PROD.
- Luồng: `/api/luong/doc` trả `can_xn`, `ghi`, `ids` (kể cả bước Jig tự thêm), `them` (`goi_api.py:516-517`); trang hỏi một lần (`api.js:551-552`, nhãn chỉ có tên luồng + số request ghi), rồi `/api/luong` chạy; mỗi bước `send(..., confirmed=True)` (`goi_api.py:529`) nên **không hỏi lại từng bước** (đã đúng phần «một lần»).

## 1. Trả lời 6 câu bắt buộc

### 1.1 Kiểm Keycloak PROD: grant, tác dụng phụ
- Grant: **Resource Owner Password Credentials** (`grant_type=password`, `client_id`, `username`, `password`, thêm `client_secret` nếu có), POST `{server}/realms/{realm}/protocol/openid-connect/token` (`goi_api.py:303-311`). Phép kiểm nên **dùng lại đúng hàm này** (tách lõi gọi ra hàm trả `(token, danh_tinh, kieu_loi, ly_do)`), cùng memo `kc_card`, để token kiểm lấy được dùng luôn cho Send, không đăng nhập hai lần.
- Tác dụng phụ (phía Keycloak, ngoài mã Jig):
  - Mỗi lần cấp token thành công tạo **một phiên người dùng mới** trên realm (thấy ở Admin › Sessions, sự kiện `LOGIN` nếu bật event). Không tự hết khi Jig thoát; hết theo SSO Session Idle của realm. Memo làm số phiên ≤ 1 mỗi vòng đời token khi dùng liên tục.
  - Mỗi lần sai mật khẩu là một `LOGIN_ERROR`; nếu realm bật **Brute Force Detection** thì sai nhiều lần sẽ **khoá tạm, hoặc vô hiệu tài khoản** nếu bật permanent lockout. Vì vậy phép kiểm **không được tự thử lại** khi lỗi xác thực (xem 1.2: memo cả lỗi). Đây là rủi ro thật nếu Connections/Setup gọi định kỳ.
  - Client phải bật Direct Access Grants; tắt thì Keycloak trả `unauthorized_client`.
  - Tài khoản có Required Action (đổi mật khẩu, OTP) thì grant thất bại (`invalid_grant`, «Account is not fully set up»).
- Không gọi `logout`: Jig không giữ refresh token. Không đề xuất thêm.

### 1.2 Chi phí, memo, làm mới
- Chi phí: một HTTPS POST tới Keycloak (thường 100-400 ms), không gọi endpoint của Project. Kiểm hiện dùng `TIMEOUT = 30` (`goi_api.py:28`): phép kiểm cần **hạn riêng ngắn** (đề xuất 8 s) để `dang_kiem` không treo 30 s.
- Hai memo tách nhau:
  - **Token** (đã có, `kc_card`): tới `expires_in - 30 s` (Keycloak mặc định 300 s → ~270 s). Send/Run flow tự cấp lại khi hết, như hôm nay.
  - **Kết quả C-PROD-1** (mới, theo Project): `san_sang` giữ 10 phút kể cả khi token đã hết (token hết không làm mất quyền; Send sẽ cấp lại). Lỗi xác thực (`tu_choi`, `thieu`) giữ **tới khi lưu API settings hoặc bấm Check again** (không tự thử lại: tránh khoá tài khoản). Lỗi mạng (`loi`) giữ 60 s.
- Kiểm lại khi: mở env PROD ở màn API mà memo kết quả đã hết; lưu API settings (`goi_api.py:197` xoá cả memo kết quả); bấm Check again ở hộp PROD access hoặc màn API (`force=True`); Send nhận 401 từ endpoint với request Keycloak (`:449`) thì xoá token, giữ kết quả. Setup và Connections chỉ đọc memo, không ép kiểm lại (trừ Check again).

### 1.3 Ca thất bại → C-PROD-1 (`nguon: "keycloak"`, `sua: "setup:prod:keycloak"`)
| Ca | trang_thai | ly_do (EN, cho người dùng) |
|---|---|---|
| Project không có env PROD (`config.ENV_ORDER`) | `khong_dung` | — |
| Không request nào của Project dùng sign-in Keycloak **và** `realm.PROD` rỗng | `khong_dung` | — (đề xuất, xem Q-API-1) |
| Thiếu `~/.config/fa-cau/api.json`, hoặc Project chưa có mục, hoặc thiếu server/client/realm PROD | `thieu` | Set the Keycloak server, client and PROD realm in API settings. |
| Thiếu user/pass, hoặc `{{dich-vu.TRUONG}}` không thay được (tệp secret PROD chưa Fetch) | `thieu` | Missing values for the Keycloak sign-in: … Fetch the PROD secret file in Secrets. (chỉ tên biến, không giá trị) |
| 400/401 `invalid_grant` (sai user/pass, tài khoản khoá, Required Action) | `tu_choi` | Keycloak PROD refused the sign-in: check the user and password. |
| 400/401 `invalid_client`, `unauthorized_client` (client sai, client_secret sai, tắt Direct Access Grants) | `tu_choi` | Keycloak PROD refused the client: check the client and client secret. |
| 404 (realm không có) | `thieu` | Realm «…» not found on Keycloak. |
| 5xx, thân không phải JSON, không có `access_token` | `loi` | Keycloak answered HTTP n. / returned no token. |
| Timeout, DNS, từ chối kết nối, lỗi TLS | `loi` | Could not reach Keycloak (timed out / TLS certificate problem). |
| Cấp được token | `san_sang` | rỗng; `danh_tinh` = user Keycloak (1.6) |
| Đang chờ | `dang_kiem` | (trang tự vẽ trong lúc gọi) |
- `het_phien` **không dùng** ở nguồn này: password grant không có phiên dài; token hết thì cấp lại.
- Cần đọc thân lỗi JSON (`error`, `error_description`) để tách `invalid_grant` với `invalid_client`: hiện `goi_api.py:313-314` bỏ qua thân. `error_description` không chứa secret, nhưng chỉ dùng để chọn câu, không đưa nguyên văn ra trang.
- **C-PROD-2 không áp ở API**: quyền theo endpoint do role Keycloak, không đọc được trước khi gọi. PRD đúng là không đòi (D-78 chỉ kể Jenkins, Argo, Secrets, Waiting; FR-239 không có AC C-PROD-2). Hệ quả cho AC-366 (jig-svc-vo): màn API gọi thành phần **không có** `quyen`; thành phần phải coi «không có `quyen`» là không áp dụng, **khác** `quyen.x = null` («Permission not checked yet», tắt). Nếu không, nút API ở PROD luôn tắt.

### 1.4 «Sửa tại chỗ» ở hộp PROD access cho dòng Keycloak
- Cấu hình Keycloak nằm trong ngăn kéo **API settings** của màn API (`api.js:604-632`, mục Keycloak `:610-612`), lưu qua `POST /api/cai` (`man/api/cau/__init__.py:140`). `/api/cai` lưu **cả** `goc`, `bien`, `kc` một lượt (`goi_api.py:150-196`): form khác gửi thiếu `goc`/`bien` sẽ xoá base URL và biến. Không nên làm form thứ hai ở Setup.
- Đề xuất: nút «Edit login» của dòng Keycloak (đúng chữ prototype) **mở màn API, mở API settings và cuộn tới mục Keycloak, nhấn ô Realm PROD** (thêm cờ mở ở màn API, ví dụ `JIG.go('api', {set: 'keycloak'})` hoặc hash `#set=keycloak`). Không mở tệp `api.json` bằng trình sửa (lộ mật khẩu, sai khuôn dễ hỏng). Kèm nút «Check again» gọi phép kiểm với `force`.
- Ca `thieu` vì chưa Fetch tệp secret PROD: đường sửa đúng là Secrets › Fetch PROD, không phải Setup. `sua` của C-PROD-1 chỉ có `setup:prod:<nguon>` → Q-API-3.

### 1.5 Run flow: xác nhận một lần, liệt kê đủ bước
- Hiện tại `goi_api.py:529` gửi từng bước với `confirmed=True` sau **một** lần kiểm `need_confirm` (`:518-523`). Không hỏi từng bước (đã đạt). Thiếu: (a) ở PROD chỉ đòi gõ env, không mã; (b) hộp chỉ ghi `Flow: tên (n write requests)` (`api.js:552`), không liệt kê bước; (c) bước Jig tự thêm (`extra`, `goi_api.py:548-573`) không hiện trong hộp; (d) cầu tính lại `extra()` lúc `/api/luong` (`:512`), nên danh sách chạy có thể khác danh sách người dùng đã thấy nếu Settings hay request đổi giữa hai lần gọi.
- Cần đổi:
  1. Cầu: `/api/luong/doc` đã trả `ids` (đủ bước, kể cả bước thêm) và `them`; thêm `buoc_ke: [{id, ten, pp, mau}]` (mẫu, không giá trị đã thay) để trang khỏi tự ghép. Ở PROD, trả `can_xn` cho **cả luồng chỉ đọc**? Không: đọc ở PROD không hỏi (giữ như chốt «bỏ chặn đọc»). Chỉ luồng có request ghi mới hỏi (Q-API-2).
  2. Cầu: `/api/luong` nhận `ids` đúng như đã liệt kê; ở PROD, nếu danh sách tính lại khác `ids` gửi lên thì từ chối «The flow changed. Confirm again.», không gửi gì.
  3. Cầu: `need_confirm` (`goi_api.py:487-498`) ở PROD đòi cả gõ env **và** `correct_code()`; PREPROD giữ như cũ.
  4. Trang: `guard()` (`api.js:446-451`) ở PROD dùng `JIG.guard({env:'PROD', code: nho ? 'optional' : true, ...})` (`ui/jig.js:278`, đã có ô env + ô mã + Touch ID + callout PRODUCTION; không cần đổi `ui/jig.js`). Hộp luồng có `<ol>` liệt kê đủ bước (phương thức + đường mẫu, đánh dấu bước «added»), nút «Run n steps» như prototype.
  5. Trang: badge `Writes data · asks you to type PROD` (`api.js:262`) đổi thành có mã ở PROD.

### 1.6 Danh tính cho Activity
- Lấy từ **claim `preferred_username`** của access token (JWT; Keycloak đưa vào qua scope `profile`, mapper «username», mặc định có). Giải base64url phần payload ngay khi nhận token trong `get_kc_card`, không cần xác minh chữ ký (token vừa nhận thẳng từ Keycloak qua TLS, chỉ dùng để hiện). Lọc `[\w.@-]{1,64}`. Lưu cạnh token trong memo: `kc_card[(project, env)] = (token, het_han, danh_tinh)`.
- Không có claim (token không phải JWT, mapper bị bỏ): `danh_tinh = null`, Activity ghi `Keycloak user unknown`. **Không** lấy chuỗi `user` đã thay từ `{{dich-vu.TRUONG}}` (đến từ tệp secret).
- Không ghi token: chỉ chuỗi `danh_tinh` đi vào `write_api` (`api.py:71-76`) → `activity.log_action`. Cần jig-svc-vo thêm trường danh tính vào `STATUS_FIELDS` (`cau/activity.py:35`) (AC-368).
- Request không dùng sign-in Keycloak (khoá API trong header): không có danh tính token; ghi `no Keycloak sign-in` (Q-API-4).

## 2. AC chạm màn API: tệp:dòng, cỡ, phụ thuộc

### AC-384 (jig-svc-api), cỡ **M**
- `man/api/cau/goi_api.py:293-322`: tách lõi cấp token, trả kiểu lỗi + danh tính; đọc thân lỗi JSON; hạn riêng cho phép kiểm. `:197-198` xoá cả memo kết quả. Thêm `prod_status(code, force=False) -> C-PROD-1`.
- `man/api/cau/api.py:18`, `:94-96`, `:103-105`: bỏ `prod_session`; docstring `:7`, `:92`.
- `man/api/cau/__init__.py:135-155`: route mới `GET /api/prod` (scope `project_get`), `POST /api/prod/kiem` (force) nếu cần.
- `man/api/trang/api.js`: khi env PROD, gọi `/api/prod`, đưa C-PROD-1 vào thành phần nút ghi của AC-366 cho **mọi** nút gửi/chạy: Send (`:267`, `:284`, `:473-476`), Run collection (`:179`, `:191`), Run folder (`:231`, `:245`), Run flow to here (`:517`, `:522`), Run again (`:580`, `:583`). Ngăn kéo API settings mở được theo cờ (1.4).
- `man/api/README.md:43` (bảng route).
- Phụ thuộc: AC-366 (jig-svc-vo, thành phần nút, ca không có `quyen`); AC-362 (jig-svc-loi bỏ `PROD_WRITE` có `/api/gui`, `/api/luong`). Setup (AC-364) và Connections (AC-367) gọi `man.api.cau.api.prod_status`. Chưa có tiền lệ `cau/` import `man.*` (rg `from man.` ở `cau/*.py` rỗng): jig-svc-loi/vo chọn cách nối (import thẳng hay sổ đăng ký phép kiểm).

### AC-386 (jig-svc-api), cỡ **M**
- `man/api/cau/goi_api.py:487-498` (`need_confirm` PROD đòi mã), `:516-523` (`buoc_ke`, so `ids`), `:529` (không đổi cơ chế `confirmed=True`).
- `man/api/cau/api.py:79-88` (truyền `ids` đã xác nhận).
- `man/api/trang/api.js:262`, `:446-470` (`guard` PROD qua `JIG.guard`), `:482-491`, `:550-555` (hộp liệt kê bước).
- Phụ thuộc: **AC-385 trước** (jig-svc-setup, `cau/confirm.py`).

### AC-385 (jig-svc-setup): điều API cần
- `cau/confirm.py:23`: `/api/gui`, `/api/luong` đổi luật từ `"low"` sang luật mới «mọi env trừ PREPROD» (ví dụ `"not_preprod"`), xử ở `needs_code` (`:49-56`). Kết quả: SIT/PT/UAT mã như cũ; PREPROD chỉ gõ env như cũ; PROD gõ env (`refusal`, `:69-74`, đã có) **và** mã (server kiểm ở `cau/server.py:125-129`).
- `CODE_PLACES` (`:30`) và docstring `:3-4` cập nhật chữ.
- `/api/doc`, `/api/luong/doc` không khai (đọc không hỏi).
- Mã nhớ 15 phút (D-15) và Touch ID: với luật này, mã rỗng qua khi cầu đang nhớ mã (`cau/codes.py:115-119`), giống Jenkins PROD. Q-API-5.

### C-PROD-1 (§3)
- Khuôn đủ cho Keycloak. Bổ sung đề xuất: `het_phien` không dùng ở nguồn này; cần thêm khả năng `sua` trỏ màn khác (Secrets Fetch PROD) hoặc chấp nhận chỉ `setup:prod:keycloak` rồi ghi đường sửa trong `ly_do`.

### AC-364 (jig-svc-setup)
- Dòng Keycloak PROD gọi `man.api.cau.api.prod_status(du_an.code())`; nút «Edit login» mở API settings mục Keycloak (1.4), «Check again» gọi `force=True`. Falsifier «Keycloak thiếu cấu hình → lý do» khớp ca `thieu`. Thêm falsifier: hộp PROD access mở 10 lần liên tiếp với mật khẩu sai mà Keycloak giả nhận quá 1 lần grant thì sai (chống khoá tài khoản).

### AC-366 (jig-svc-vo)
- Thành phần phải nhận C-PROD-1 mà không có C-PROD-2 (API). Falsifier thêm: `san_sang` và không có `quyen` mà nút tắt thì sai.

### AC-368 (jig-svc-vo + API)
- Phần vo: thêm trường danh tính ở `cau/activity.py:35`, `:41-45`. Phần API (S, sau vo): `api.py:71-76` truyền danh tính từ memo token. Hôm nay request **đọc** không vào Activity (`api.py:73`), kể cả khi 401/403 ở PROD (Q-API-4).

### AC-387: test đỏ / mồ côi chạm API
- `man/api/tests/api_cau.py:121-122` khẳng định `can_phien_prod` ở `/api/doc` PROD → viết lại: đọc PROD đi qua. Cần Project thử có env PROD (hiện `ENV_ORDER` của test là SIT, PT, UAT, PREPROD, `:105`).
- `man/api/tests/api_cau.py:153-154`: `need_confirm("PROD","prod", sai mã)` là None → **đỏ sau AC-386**, viết lại: PROD cần mã. Docstring `:8`, `:10`.
- `tests/cong_cu_moi.py:179-183` (AC-101 «PROD gõ tên env, không hỏi mã») → **đỏ sau AC-386**. Tệp `MỒ CÔI` theo chu.py nhưng nằm trong `man/api/tests/TESTS:2`: jig-svc-api nhận sửa trong AC-386.
- `tests/prod_session.py:109` liệt kê `/api/gui`, `/api/luong` trong `PROD_WRITE` → xoá cùng `prod_session` (chủ chia ở Plan; không phải API).
- `man/api/tests/api_trang.test.cjs:275`: tên test nói «PREPROD, PROD gõ tên env, không hỏi mã» nhưng chỉ thử PREPROD; đổi tên, thêm test PROD (ô env + ô mã + Touch ID, hộp luồng liệt kê bước).
- E2E: `tests/e2e_api_midnight_wk.sh` chỉ thử PREPROD; thêm ca PROD, server giả `tests/e2e_api_midnight_srv.py` thêm token endpoint Keycloak giả (200, 401 `invalid_grant`, treo).

## 3. Falsifier cần sửa hay thêm
- AC-384: «Keycloak giả trả 401: Send bật thì sai» → thêm: mọi nút chạy luồng (Run collection, Run folder, Run flow to here, Run again) bật thì sai; phản hồi `/api/prod` hay Activity chứa `access_token`, `client_secret`, `pass` thì sai; Keycloak giả 401 mà mở PROD 5 lần trong 1 phút làm Keycloak nhận > 1 grant thì sai; Keycloak treo mà trạng thái `dang_kiem` quá 10 s thì sai.
- AC-384 falsifier «đọc request lưu sẵn ở PROD bị chặn thì sai» mơ hồ với «Send tắt khi chưa san_sang» (Send cũng gửi request đọc). Ghi rõ: «bị cầu từ chối vì phiên» là sai; Send tắt vì Keycloak chưa sẵn sàng là đúng.
- AC-386: «chạy khi chưa nhập mã thì sai» → ghi rõ mã nhớ 15 phút / Touch ID có tính là đã nhập không (Q-API-5). Thêm: danh sách tính lại khác danh sách đã liệt kê mà vẫn chạy thì sai; hộp luồng thiếu bước Jig tự thêm thì sai; ghi ở PREPROD bị đòi mã thì sai (giữ hành vi).

## 4. Câu hỏi mở (Q-3.. của PRD)
- **Q-API-1** Send/Run flow ở PROD tắt khi Keycloak chưa sẵn sàng: áp cho **mọi** request, hay chỉ request (và luồng có bước) dùng sign-in Keycloak? Đề xuất: chỉ khi có dùng Keycloak; request dùng khoá API trong header không cần Keycloak. Nếu Project không request nào dùng Keycloak và realm PROD rỗng thì nguồn là `khong_dung`.
- **Q-API-2** Luồng chỉ đọc ở PROD: giữ không hỏi (như request đọc), đề xuất giữ.
- **Q-API-3** `sua` của C-PROD-1 cho ca chưa Fetch tệp secret PROD: chỉ `setup:prod:keycloak`, hay cho `secrets:fetch:PROD`?
- **Q-API-4** Activity cho request **đọc** ở PROD bị 401/403: hôm nay không ghi. AC-368 nói «thao tác ghi»; giữ vậy? Và request không dùng Keycloak ghi danh tính gì?
- **Q-API-5** Gửi ghi ở PROD: mã nhớ 15 phút (D-15) và Touch ID có thay được việc gõ mã không? Đề xuất có (cùng Jenkins PROD, `JIG.guard` `code:'optional'`).

## 5. Không cần thứ ngoài `docs/stack.md`
Chỉ dùng `urllib`, `json`, `base64` của Python chuẩn và `JIG.guard` có sẵn.

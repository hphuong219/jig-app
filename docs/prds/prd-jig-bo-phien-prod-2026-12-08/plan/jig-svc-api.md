# Plan màn API (jig-svc-api): bỏ phiên PROD

Đọc mã trên nhánh `docs/bo-phien-prod-2026-12-08` (e5c279c). Chỉ đọc, không chạy gì (Authority: phiên này chỉ implement và review; Authority tự thử ở TEST).
Báo cáo XÉT (số AC cũ): `../xet/jig-svc-api.md`. Ở đây dùng số AC hiện tại của PRD: AC-387, AC-388, phần API của AC-389 (làm trong AC-388), phần API của AC-390.

## 0. Chốt cách làm (dùng cho cả hai AC)

**Đăng ký C-PROD-1 ở đâu.** Đăng ký từ `man/api/cau/__init__.py`. **Không** tạo `nguon/api/`.
- Cấu hình Keycloak (`~/.config/fa-cau/api.json`), memo token `kc_card` và hàm grant đều nằm ở `man/api/cau/goi_api.py`. Chuyển sang `nguon/api/` không có bên dùng thứ hai, lại phải mở thêm danh sách `nguon/api/TESTS`.
- `man.api.cau` được nạp lúc cầu dựng bảng đường (`cau/routes.py:29`), nên sổ đăng ký đã có Keycloak trước lời gọi `view()` đầu tiên. `man/` được nạp `cau/` (ranh giới chỉ cấm chiều ngược, `tests/ranh_gioi.py:5`).
- Đề nghị lead: bỏ `nguon/api/**` khỏi `chu.toml`, hoặc để đó (chu.py sẽ báo «MẪU RỖNG»).

**Tệp mới.** `man/api/cau/kc_prod.py` là phép kiểm C-PROD-1 của Keycloak. Nó nạp `du_an`, `cau.workspaces`, `cau.config`, `goi_api` và `api.env_secrets`. `goi_api.py` giữ nguyên chỉ nạp stdlib.

**Đích của nút «Edit login» (Setup AC-365): hash `#api/keycloak`.**
- Setup chỉ cần gán `top.location.hash = 'api/keycloak'`, giống cách `ui/chung.js:88` mở `cai-dat`.
- Màn API đọc `JIG.sub() === 'keycloak'` khi `render` hoặc `show`, và khi `hashchange` của top lúc màn đang mở (theo khuôn `setup.js:152`; shell không dựng lại màn khi chỉ đổi đoạn sau `/`, xem `shell.html:340`). Khi khớp, màn:
  1. mở ngăn kéo API settings;
  2. `scrollIntoView` mục Keycloak;
  3. focus ô Realm PROD, hoặc ô Server nếu Server còn rỗng;
  4. `JIG.setSub('')` để mở lại màn không bật ngăn kéo lần nữa.
- Màn API không đổi env khi mở theo hash này.

**Cần chủ khác (ghi lại ở từng AC):**
- **AC-364 (setup):**
  - Kiểu hàm đăng ký là `fn(ws, fresh=False)`. Với Keycloak, `fresh=False` chỉ đọc memo, không gọi mạng, và trả `chua_kiem` khi chưa kiểm lần nào. Đây là điều kiện để giữ falsifier «mở app mà có lời gọi Keycloak thì sai» của AC-370.
  - `POST /setup/prod/kiem` truyền `fresh=True`.
  - Có `forget("keycloak")` để màn API gọi sau mỗi lần kiểm, mỗi lần lưu Settings.
- **AC-369 (vo):**
  - `JIG.prodGate(src, undefined, act)` trả bật khi `san_sang`.
  - Có `JIG.prodNote(src)` để vẽ callout kèm Open Setup.
  - `JIG.prodBtn` (hoặc thuộc tính `aria-describedby` trỏ vào lý do) dùng được cho nút Send.
- **AC-371 (vo):** `log_action(..., nguon="keycloak", danh_tinh=...)`, trong đó `danh_tinh` truyền tường minh thì được ưu tiên hơn cache C-PROD-1. Cache C-PROD-1 gộp theo workspace, nên với workspace nhiều Project, danh tính lấy từ cache có thể là của Project khác.
- **AC-366 (setup):** mức `"low+prod"` cho `/api/gui` và `/api/luong`.
- **AC-362 (lõi):** bỏ `refuse_write`. Trước khi AC này xong, gửi ghi ở PROD vẫn bị cầu chặn bởi `PROD_WRITE`, nên e2e PROD của AC-388 phải chạy sau AC-362.

---

## AC-387: phép kiểm C-PROD-1 Keycloak PROD; Send và Run flow của request dùng Keycloak tắt; bỏ chặn đọc

### Cầu: `man/api/cau/goi_api.py`
- **`:28`:** thêm `KC_TIMEOUT = 8` cho mọi lần gọi grant. Lời gọi endpoint của Project giữ `TIMEOUT = 30`.
- **`:53`:** `kc_card[(code, env)]` đổi thành `(token, het_han, danh_tinh)`. Thêm hai thứ:
  - `kc_state[(code, env)] = (c_prod_1, het, dau_van_tay)`: kết quả kiểm, chỉ dùng cho env PROD;
  - `KC_SALT = secrets.token_bytes(16)`.
- **`:293-322`: tách `get_kc_card`.**
  - Hàm mới `kc_grant(code, env, c, var, secret_env) -> (tok, loi, kieu, danh_tinh)`, với `kieu` thuộc `thieu | tu_choi | loi | ""`.
    - Đọc thân JSON lỗi (`error`) để tách các ca:

      | Trường hợp | `kieu` | Ghi chú |
      |---|---|---|
      | `invalid_grant` | `tu_choi` | câu «check the user and password» |
      | `invalid_client`, `unauthorized_client` | `tu_choi` | câu «check the client and client secret» |
      | 404 | `thieu` | realm không có |
      | 5xx, thân không phải JSON, không có token | `loi` | |
      | timeout, URLError, lỗi TLS | `loi` | |

    - Không đưa `error_description` nguyên văn ra trang.
    - Lấy danh tính bằng cách giải base64url phần payload của JWT và đọc `preferred_username`, lọc `[\w.@-]{1,64}`, không có thì `None`. Không lấy chuỗi `user` đã thay.
  - `get_kc_card` giữ nguyên kiểu trả `(token, lỗi)` cho `send` (`:423`).
  - **Chốt chống khoá tài khoản, chỉ ở env PROD:**
    - Trước khi grant, tính `dau_van_tay = sha256(KC_SALT + server|realm|client|user|pass|client_secret đã thay)`.
    - Nếu `kc_state` đang giữ `tu_choi` với cùng dấu vân tay thì trả lỗi đã memo, **không gọi mạng**.
    - Nếu đang giữ `loi` và chưa quá 60 s thì cũng trả lỗi đã memo.
    - Grant xong thì ghi `kc_state`:
      - `san_sang`: giữ 10 phút;
      - `tu_choi`: giữ vô hạn, tới khi lưu Settings hoặc Check again;
      - `loi`: giữ 60 s.
  - Đổi thông tin đăng nhập, kể cả Fetch lại tệp secret PROD làm đổi `{{dich-vu.TRUONG}}`, sẽ đổi dấu vân tay. Lead xem đây có phải là «lưu lại» theo bảng cache §3 không (Q-API-P1).
- **`:197-198` (`save_settings`):** xoá cả `kc_state` của Project.
- **`:449-451` (401 từ endpoint):** giữ việc xoá token, không xoá `kc_state`. 401 của endpoint không phải lỗi đăng nhập Keycloak.
- **Thêm `kc_uses(c, ids=None) -> bool`:** có request nào (trong `ids` nếu có, kể cả bước `extra()` tự thêm) mang `xac_thuc == "kc"`.

### Cầu: `man/api/cau/kc_prod.py` (mới)

**`project_status(code, fresh=False, check=True) -> C-PROD-1`** cho một Project (trong `du_an.scope(code)`):
- `khong_dung` khi rơi vào một trong hai ca:
  - Project không có env PROD (`config.ENV_ORDER`, so chữ hoa);
  - Project không có request nào dùng Keycloak **và** `kc.server`, `realm.PROD` đều rỗng. Theo Q-C(1): Project không dùng Keycloak thì dòng này không đỏ.
- `thieu`:
  - mã `chua_dat` khi thiếu server, client hoặc realm PROD;
  - mã `thieu_token` khi thiếu user/pass, hoặc `{{…}}` không thay được. Khi đó `ly_do` chỉ nêu tên biến và câu «Fetch the PROD secret file in Secrets.». Ca này không gọi mạng.
- Khi có memo: trả memo.
- Khi không có memo:
  - `fresh=False`: trả `chua_kiem`;
  - `fresh=True` hoặc `check=True` (mở PROD ở API): gọi `kc_grant`.
- `sua = "setup:prod:keycloak"`, `luc = time.time()`.

**`status(ws, fresh=False)`: hàm đăng ký với `prod_access`.**
- Lấy danh sách Project: `cau.workspaces.find(ws)["du_an"]`.
- Gọi `project_status(code, fresh, check=False)` cho từng Project.
- Gộp lại:
  - lấy ca xấu nhất theo thứ tự `tu_choi > thieu > loi > chua_kiem > san_sang`;
  - bỏ qua Project `khong_dung`, và trả `khong_dung` khi mọi Project đều vậy;
  - `ly_do` thêm «Project X:» khi có hơn một Project áp dụng;
  - `danh_tinh` là danh sách danh tính khác nhau, tối đa 3.
- Truyền `ws` tường minh, không dựa vào contextvar (§3).

### Cầu: `man/api/cau/__init__.py`
- **`:13-14`:** thêm `from cau import prod_access` và `kc_prod`.
- **Cuối tệp:** gọi `prod_access.register("keycloak", kc_prod.status)`.
- **Bảng đường (`:29-45`):**
  - `GET /api/prod`: C-PROD-1 của Project đang xem, chỉ đọc memo, không gọi mạng;
  - `POST /api/prod/kiem {lai: bool}`: mở PROD ở API thì `lai=false`, chỉ kiểm khi chưa có memo; Check again thì `lai=true`, xoá `kc_state` rồi kiểm. Sau khi kiểm, gọi `prod_access.forget("keycloak")`.
- **`SCOPE` (`:46-49`):** `GET /api/prod` là `project_get`. `POST` tự là `project_post`.
- **`/api/cai` (`:34`):** sau khi lưu thì `prod_access.forget("keycloak")`.

### Cầu: `man/api/cau/api.py`
- **`:7`, `:18`, `:92`, `:94-96`, `:103-105`:** bỏ `prod_session` và hai lời gọi `gate`. Đọc ở PROD đi qua.
- **`api_send` (`:83`) và `api_flow` (`:79`):** ở PROD, nếu request (hoặc luồng, kể cả bước thêm) dùng Keycloak mà `project_status(check=False)` khác `san_sang`, trả `{loi, kc: C-PROD-1}` và không gửi gì. Đây là chốt thứ hai sau nút tắt trên trang. Ca `chua_kiem` thì để `get_kc_card` kiểm như thường.

### Trang: `man/api/trang/api.js`
- **`S` (`:34-38`):** thêm `kc: null` (C-PROD-1 của Project, chỉ dùng ở PROD).
- **Nạp trạng thái:**
  - `render` (`:118`, `onChange` của env) và `show` (`:701`): khi `E() === 'PROD'` thì gọi `POST /api/prod/kiem {lai:false}`, đặt `S.kc` là `{trang_thai:'dang_kiem'}` trong lúc chờ, rồi vẽ lại.
  - `load` (`:142-153`) cũng làm việc này khi đang ở PROD.
- **Hàm cổng `kcGate(ids|work)`:** trả `{on:true}` khi env không phải PROD hoặc không request nào dùng `xac_thuc === 'kc'`. Ngược lại trả `JIG.prodGate(S.kc, undefined, 'send')`.
- **Gắn cổng vào các nút:**
  - Send (`:267`, `:284`, `:287` ⌘↵, `:477-482`): nút tắt kèm lý do bằng chữ cạnh nút, nối bằng `aria-describedby` qua `JIG.prodBtn`. `send()` tự thoát khi cổng tắt.
  - Run collection, Run flow to here (`:179-180`, `item(on=false)`): thêm dòng lý do trong mục, không chỉ `data-tip`.
  - Run folder (`:231`, `:245-249`), nút 401 «Run flow to here» (`:517`, `:522`), Run again (`:580`, `:583`): tắt, `aria-describedby` trỏ tới callout.
- **Callout ở PROD khi `S.kc` không `san_sang`:** đặt ở đầu card request (`drawReq` `:264-270`), vẽ bằng `JIG.prodNote(S.kc)` và thêm hai nút tại chỗ: «Edit login» (mở `openSettings({to:'keycloak'})`) và «Check again» (`lai:true`).
- **`openSettings` (`:604-634`):** thêm tham số `{to}` để cuộn và focus như §0. Sau «Save settings» (`:626-632`), nếu đang ở PROD thì kiểm lại (`lai:false`, vì memo đã bị xoá).
- **Hash `#api/keycloak`:** xử lý như §0 ở `render` và `show`, kèm listener `hashchange` của top (gỡ khi màn rời).

### Docs
- `man/api/README.md:43`: cập nhật bảng đường (bỏ «PROD cần phiên PROD», thêm `/api/prod`, `/api/prod/kiem`).
- Docstring `__init__.py:1-4` và `api.py:7` sửa theo.

### Test đơn vị (Keycloak giả)
- **Mới: `man/api/tests/api_kc_prod.py`.** Server token giả ở 127.0.0.1, có bộ đếm grant. Dùng `KC_TIMEOUT` vá còn 0,5 s để ca treo không chờ 8 s. Project thử có env PROD.
  - Ca 200 với JWT `preferred_username=alice`: ra `san_sang`, `danh_tinh == "alice"`.
  - Ca 401 `invalid_grant`: ra `tu_choi` và câu về user/password.
    - Gọi `project_status(check=True)` 5 lần, rồi `api_send` request kc 3 lần ở PROD: **đếm grant == 1**.
    - Lưu Settings, hoặc `lai:true`: lên 2.
    - Đổi `pass` mà không lưu Settings (chỉ đổi giá trị `{{…}}` trong tệp secret giả): lên 2 (Q-API-P1).
  - Ca 401 `invalid_client`: câu về client.
  - Ca 404: `thieu`.
  - Ca 500: `loi`, memo 60 s (vá đồng hồ).
  - Ca treo: `loi` trong ≤ 1 s khi vá timeout. Kiểm thêm hằng `KC_TIMEOUT <= 8`.
  - Thiếu server hoặc realm PROD: `thieu`/`chua_dat`, đếm grant == 0.
  - `{{svc.PASS}}` chưa Fetch: `thieu_token`, `ly_do` nêu tên biến, không có giá trị.
  - Project không có PROD, hoặc không dùng Keycloak: `khong_dung`, đếm grant == 0.
  - `status(ws, fresh=False)` khi chưa kiểm lần nào: `chua_kiem`, đếm grant == 0 (cho falsifier AC-370).
  - Workspace hai Project, một tốt một `tu_choi`: gộp ra `tu_choi`, `ly_do` có tên Project.
  - Không lọt bí mật: phản hồi `/api/prod`, `/api/prod/kiem`, `/api/gui` và `tt.jsonl` (Activity) không chứa `client_secret`, mật khẩu hay `access_token` giả.
  - Sổ đăng ký: sau khi nạp `man.api.cau`, có `prod_access` mang `"keycloak"`.
- **`man/api/tests/api_cau.py`:**
  - `:10`, `:120-121`: đổi thành «đọc PROD đi qua» (AC-387). Cần Project thử có PROD: thêm Project thứ hai, hoặc thêm PROD vào env của Project thử. Hiện test dùng SIT…PREPROD (`:105`), nên kiểm lại khẳng định `envs` ở `:105`.
  - Thêm: ở PROD, Keycloak giả trả 401 thì `/api/gui` của request kc trả `kc.trang_thai == "tu_choi"` và không có gì tới server giả. Request không đăng nhập ở PROD vẫn tới.
- **`man/api/tests/api_trang.test.cjs`** (tên test mang `AC-387`):
  - ở PROD, `S.kc = tu_choi`:
    - request kc: `[data-send]` tắt, có chữ lý do trong DOM (không chỉ `title` hay `data-tip`), có `aria-describedby`;
    - request không đăng nhập: Send bật;
    - Run collection, Run folder, Run again: tắt;
  - `dang_kiem`: Send của request kc tắt, có chữ «Checking access…»;
  - `#api/keycloak`: ngăn kéo mở, `scrollIntoView` được gọi trên mục Keycloak, focus ở `[data-realm="PROD"]`;
  - «Check again» gửi `lai:true`.

### E2E (Authority chạy trên Mac, ở TEST)
- `tests/e2e_api_midnight_srv.py`: thêm đường token Keycloak giả (`/realms/<r>/protocol/openid-connect/token`) với ba chế độ: 200 JWT, 401 `invalid_grant`, treo. Đếm grant và ghi vào `srv.log`.
- `tests/e2e_api_midnight_wk.sh`: thêm ca PROD. Project thử thêm env PROD và một request kc.
  1. Mở PROD ở chế độ 401: nút Send của request kc tắt và có lý do, request thường gửi được.
  2. Đổi env đi rồi về PROD 3 lần: `srv.log` có đúng 1 grant.
  3. «Edit login» mở ngăn kéo tại Keycloak.
  4. Chuyển chế độ 200, bấm Check again: Send bật.
  5. Mở `#api/keycloak` từ màn khác: tới đúng ô.

### Authority thử ở TEST (Keycloak thật)
- User và mật khẩu đúng ở realm PROD, hoặc realm thử đóng vai PROD: Setup › PROD access hiện ✓ + `preferred_username`. Trong Keycloak Admin › Sessions có đúng 1 phiên mới.
- Sai mật khẩu, rồi mở PROD ở API 5 lần và mở Setup 5 lần: Admin › Events có **đúng 1** `LOGIN_ERROR`, tài khoản không bị khoá.
- Sai `client_secret`: lý do nói về client, không nói về mật khẩu.
- Client tắt Direct Access Grants: ra `tu_choi` kèm câu về client (`unauthorized_client`).
- Mở app, để 5 phút, không vào API: Keycloak Events không có sự kiện nào từ Jig.

### Phạm vi, biên lai, phụ thuộc, cỡ
- `scope = ["man/api/", "tests/e2e_api_midnight_wk.sh", "tests/e2e_api_midnight_srv.py"]`
- `receipt_cmd = "python3 tools/bien_lai.py AC-387 man/api/tests/api_kc_prod.py man/api/tests/api_cau.py man/api/tests/api_trang.test.cjs"`
- Phụ thuộc:
  - **cứng:** AC-364 (`cau/prod_access.py`: `register`, `forget`, `fn(ws, fresh)`), AC-369 (`JIG.prodGate`, `prodNote`, `prodBtn`);
  - **mềm:** AC-365 (Setup dùng `#api/keycloak`, có thể làm song song). AC-362 không cần, vì `/api/doc` không nằm trong `PROD_WRITE`.
- Cỡ: **M**.

---

## AC-388: gửi PROD với mức low+prod; Run flow liệt kê bước, xác nhận một lần; Activity kèm danh tính (phần API của AC-389)

### Cầu: `man/api/cau/goi_api.py`
- **`:44`:** giữ `HIGH`, thêm `CODE_TOO = ("PROD",)`.
- **`need_confirm` (`:487-498`):**
  - PROD: gõ đúng «PROD» **và** `correct_code()` trả `None`. Thiếu `correct_code` thì từ chối.
  - PREPROD giữ như cũ.
  - Ở cầu, `codes.check_code` trả `None` khi server đã kiểm mã (`request.verified`) hoặc đang nhớ mã (D-15, Touch ID). Vì vậy mã nhớ và Touch ID thay được việc gõ mã, còn gõ «PROD» vẫn bắt buộc (Q-C(2)).
  - Trả `can_xn`, `can_go_env`, `can_ma` theo ô còn thiếu.
- **`run_flow` (`:501-539`):**
  - Thêm `buoc_ke(items, add)`, trả `[{id, ten, pp, mau, kc, ghi, them}]`: chỉ có mẫu, không có giá trị đã thay.
  - Thêm `ke_ma = sha256` của `[(id, pp, duong, xac_thuc)]`.
  - Ở PROD, mọi luồng, kể cả luồng toàn GET (Q-C(3)):
    - đường đọc (`read_only`, `:516`) trả `{can_xn, ghi:n, ids, them, buoc_ke, ke_ma}` và không gửi gì;
    - đường ghi (`:518`) đòi `need_confirm` **và** `ke_ma` gửi lên bằng `ke_ma` tính lại. Khác thì trả `{loi:"The flow changed. Confirm again.", can_xn, buoc_ke, ke_ma}` và không gửi gì.
  - Env khác giữ như cũ (chỉ hỏi khi có ghi). `/api/luong/doc` vẫn trả thêm `buoc_ke` ở mọi env cho trang (Q-API-P3).
  - `:529`: giữ `confirmed=True`, tức không hỏi từng bước.

### Cầu: `man/api/cau/__init__.py` và `man/api/cau/api.py`
- `__init__.py:39`: `/api/luong` nhận thêm `ke_ma`.
- `api.py:79-80` (`api_flow`): truyền `ke_ma`.
- **`api.py:71-76` (`write_api`), phần API của AC-389:**
  - ghi kèm `nguon="keycloak"` và `danh_tinh` (lấy từ `kc_card[(code, env)][2]`) khi request dùng Keycloak và env là PROD;
  - `ket_qua = "tu_choi"` khi `ma_http` là 401 hoặc 403;
  - thêm một dòng khi grant Keycloak bị từ chối ở PROD cho request ghi: `api-call`, `tu_choi`, `nguon="keycloak"`, ghi chú «Keycloak refused the sign-in». Hiện đường này không ghi gì, vì `send` trả lỗi trước `da_gui`.
  - request không đăng nhập: không có `nguon`, không có danh tính;
  - request đọc ở PROD vẫn không vào Activity, như hôm nay (AC-389 nói «thao tác ghi»).

### Trang: `man/api/trang/api.js`
- **`guard(name, opts)` (`:446-470`):**
  - Nhánh PROD dùng `JIG.guard({title, env:'PROD', code: nho ? 'optional' : true, prod:'API PROD', confirm, body})`, với `nho` lấy từ `GET /ma/nho` như `:452`. Hộp có ô env, ô mã, Touch ID (`ui/jig.js:278-300`) và callout PRODUCTION.
  - Nhánh PREPROD giữ `JIG.confirm typeToConfirm` (`:448-451`).
  - Trả `{env: out.env, code: out.code}`.
- **`resolvedHtml` (`:262`):** ở PROD đổi thành «Writes data · asks you to type PROD and your code».
- **`runFlow` (`:544-565`):**
  - `:551`: đổi `k.can_xn && k.ghi` thành `k.can_xn`, vì luồng toàn GET ở PROD có `ghi:0`.
  - Ở PROD, thân hộp liệt kê đủ `k.buoc_ke`: một `<ol class="ap-flow-ke">` gồm phương thức, đường mẫu, dấu `W` nếu ghi, «added by Jig» cho bước thêm. Nút là «Run n steps».
  - `:554`: gửi `ke_ma`.
  - Gặp «The flow changed» thì mở lại hộp với `buoc_ke` mới, một lần.

### Test
- **`man/api/tests/api_cau.py`** (tên phép thử mang `AC-388`):
  - `:8`, `:135-138`: PROD gõ «PROD» mà không có mã, cầu không nhớ mã → `can_ma`, không gửi. Có mã → gửi. Cầu đang nhớ mã (gọi `codes` nhớ) với mã rỗng → gửi. PREPROD vẫn không đòi mã.
  - `:155-156`: `need_confirm("PROD","prod", sai mã)` → `can_ma`.
  - Luồng 5 bước (4 bước + 1 bước Jig thêm) ở PROD:
    - `/api/luong/doc` trả `len(buoc_ke) == 5` và `ke_ma`;
    - `/api/luong` với `ke_ma` cũ sau khi sửa một request: từ chối, không gửi gì;
    - đúng `ke_ma` và mã: chạy cả 5 bước, server giả không nhận yêu cầu xác nhận thứ hai (đếm lời gọi `check_code` == 1).
  - Luồng toàn GET ở PROD: `/api/luong/doc` → `can_xn`, không gửi gì.
  - Activity: request kc ghi ở PROD, endpoint giả trả 403 → dòng `tu_choi` có `danh_tinh == "alice"`. Grant bị từ chối → có dòng `tu_choi`, `nguon=keycloak`.
- **`tests/cong_cu_moi.py:179-183`:** viết lại. PROD phải gõ tên env và có mã: thiếu mã → `can_ma`, đủ → gửi. Đổi nhãn AC-101 thành AC-388 cho ca này.
- **`man/api/tests/api_trang.test.cjs`:**
  - `:275`: đổi tên thành «PREPROD gõ tên env, không hỏi mã», bỏ chữ PROD.
  - Thêm test `AC-388`:
    - PROD: hộp có `[data-e]`, `[data-c]` và callout PRODUCTION; Touch ID có khi app có handler; `/ma/nho` đang nhớ thì ô mã không bắt buộc; gửi `xac_nhan:'PROD'` cùng `ma_xn`;
    - hộp luồng PROD có 5 `<li>` (kể cả bước «added by Jig») và chỉ mở một hộp;
    - luồng toàn GET ở PROD vẫn mở hộp;
    - badge ở PROD.

### E2E (Authority, Mac/TEST)
`tests/e2e_api_midnight_wk.sh`, ca PROD, chạy sau AC-362 và AC-366:
- gửi ghi ở PROD: hộp có ô PROD và ô mã; mã sai thì không tới server giả, mã đúng thì tới;
- lần hai trong 15 phút: ô mã không bắt buộc;
- Run folder 5 bước ở PROD: hộp liệt kê 5 bước, chạy đủ 5, chỉ một hộp;
- luồng toàn GET ở PROD: có hộp;
- Activity có dòng PROD kèm danh tính Keycloak giả.

### Authority thử ở TEST
- Touch ID trên Mac thật: qua Touch ID xong, gửi ghi PROD chỉ cần gõ «PROD».
- Luồng thật có bước Jig tự thêm (request login): hộp hiện bước đó.
- Activity của một lần ghi PROD bị endpoint trả 403: dòng có user Keycloak.

### Phạm vi, biên lai, phụ thuộc, cỡ
- `scope = ["man/api/", "tests/cong_cu_moi.py", "tests/e2e_api_midnight_wk.sh", "tests/e2e_api_midnight_srv.py"]`
- `receipt_cmd = "python3 tools/bien_lai.py AC-388 man/api/tests/api_cau.py tests/cong_cu_moi.py man/api/tests/api_trang.test.cjs"`
- Phụ thuộc:
  - **cứng:** AC-366 (`confirm.py` `"low+prod"`; thiếu nó thì server không đòi mã ở PROD, chốt duy nhất là `need_confirm`), AC-387 (memo danh tính, `kc_state`), AC-371 (`log_action(nguon=, danh_tinh=)`, ket_qua `tu_choi`);
  - **cho e2e:** AC-362.
- Cỡ: **M**.

---

## AC-390: phần của API (§5)
- `man/api/tests/api_cau.py:121`, `:135-137`, `:153`: viết lại trong AC-387 và AC-388 như trên. Sau đó `rg 'can_phien_prod|prod_session' man/api` phải rỗng.
- `tests/cong_cu_moi.py:183`: viết lại trong AC-388.
- `man/api/tests/TESTS`:
  - thêm `man/api/tests/api_kc_prod.py`;
  - thêm `tests/e2e_api_midnight_wk.sh` và `tests/e2e_api_midnight_srv.py`, hiện chưa có trong danh sách nào;
  - giữ `tests/cong_cu_moi.py`.
- `scope = ["man/api/tests/TESTS"]`. Không có biên lai riêng: biên lai là `rg` của AC-390 (lead chạy chung). Cỡ: **S**. Làm cùng commit của AC-388, hoặc ngay sau đó.

## Câu hỏi cho lead (không chặn Plan)
- **Q-API-P1.** Lỗi đăng nhập Keycloak được memo theo dấu vân tay của thông tin đã thay. Đổi giá trị (Fetch lại tệp secret PROD) thì được thử lại một lần, không cần bấm Save. Có tính là «lưu lại» theo §3 không? Nếu không, chỉ Save hoặc Check again mới xoá memo.
- **Q-API-P2.** Request **đọc** đơn lẻ (Send GET) ở PROD vẫn gửi không hỏi, như hôm nay và theo falsifier «đọc… ở PROD bị chặn thì sai». Còn luồng toàn GET thì hỏi (Q-C(3)). Xin xác nhận sự lệch này là đúng ý.
- **Q-API-P3.** Hộp luồng ở SIT, UAT và PREPROD có liệt kê bước không? Plan chỉ làm cho PROD, để không lệch e2e của AC-307.

## Stack
Không đổi stack. Chỉ dùng `urllib`, `json`, `base64`, `hashlib`, `secrets` của Python chuẩn, cùng `JIG.guard`, `JIG.touchIdNut` có sẵn và thành phần của AC-369.

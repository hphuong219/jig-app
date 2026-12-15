# PLAN — jig-svc-setup (Setup) — PRD bỏ phiên PROD — 2026-12-08

PRD: `../prd.md` (Q1 đã chốt Q-A..Q-G). XÉT trước: `../xet/jig-svc-setup.md` (lúc XÉT dùng số AC cũ; plan này theo số AC hiện tại).
Chỉ đọc mã, chưa sửa gì. Theo lời Authority, phiên làm chỉ implement và review: test đơn vị chạy trong vòng sửa và qua `shield.py check`; e2e và thử thật
thì Authority chạy ở TEST, theo mục «Authority thử ở TEST» của từng AC.

AC của Setup: **AC-364**, **AC-365**, **AC-366**, **AC-367a** (đề xuất tách khỏi AC-367, lead đánh số), **AC-367**, và phần Setup trong **AC-390**.

## Thứ tự đề xuất
1. **AC-366** (`confirm.py`): độc lập, làm lúc nào cũng được, nhưng phải trước AC-388 (API).
2. **AC-364** (`cau/prod_access.py` + route): đi sớm, vì AC-370 (vo), AC-373 (Jenkins), AC-379 (Argo), AC-382 (AWS) và AC-387 (Keycloak) đều import `cau.prod_access` để đăng ký.
3. **AC-367a** (cờ về env thấp sang `setup.json`, thêm `GET /setup/nghi`): đi sớm, vì AC-372 (vo) đọc route này.
4. **AC-365** (hộp PROD access): sau AC-364, AC-379 và AC-373. Lý do: thẻ PROD của Jenkins và Argo chuyển sang đọc `prod_access`. Nếu AC-379 và AC-373 chưa có thì hai thẻ này tụt về «Not checked».
5. **AC-367** (xoá `prod_session.py`): bước cuối của cả PRD.

---

## AC-364 — `cau/prod_access.py`, `GET /setup/prod`, `POST /setup/prod/kiem` — cỡ M

### Tệp:dòng
- **`cau/prod_access.py` (tệp mới, khoảng 180 dòng, chỉ dùng stdlib):**
  - Hằng:
    - `NGUON = ("jenkins", "argo", "aws", "keycloak")`;
    - tập `TRANG_THAI` và tập `MA` theo C-PROD-1;
    - `TIMEOUT = 10`;
    - `TTL_TOT = 60`, `TTL_LOI = 15`.
  - `register(nguon, fn, nen=True)`, trong đó `fn(ws: str) -> dict` (C-PROD-1).
    - `nen=False` dành cho Keycloak (§2: không kiểm ở nền). Nguồn này chỉ chạy khi có `fresh`, hoặc khi `one(..., fresh=True)` được gọi từ màn API hay từ nút Check. Còn lại nó trả `chua_kiem`.
    - `nguon` lạ thì ném `ValueError`.
  - `dung(ws, nguon) -> bool` quyết định nguồn có áp dụng cho workspace hay không. Phép kiểm của chủ không bị gọi khi `dung` là False (falsifier «không có PROD mà có phép kiểm được gọi»).
    - **jenkins, argo** (theo cụm): workspace có env PROD, hoặc có PREPROD và `to_chuc.preprod_uses() == "prod"`.
    - **aws, keycloak** (theo env): workspace có env PROD.
    - «Có env PROD» dùng cùng luật với `hasProd` của Setup và `_has_prod` của Secrets: một Project trong `workspaces.find(ws)["du_an"]` khai PROD (`du_an.find(c)["envs"]`), hoặc `nguon.aws.env_profile.read()[ws or ""]` có khoá PROD. Đọc qua `cau.workspaces`, `du_an`, `nguon.aws.env_profile`; không nạp `man/`.
  - `view(ws, fresh=False) -> {"ds": [4 C-PROD-1 theo NGUON], "san_sang": n, "tong": m, "dau": <nguồn đầu tiên chưa sẵn sàng | None>}`.
    - `m` là số dòng khác `khong_dung`.
    - `dau` dùng cho Connections (AC-370): bấm vào thì mở `#setup/prod-<dau>`.
    - Không chặn:
      - Cache còn hạn thì trả cache.
      - Chưa có cache, hoặc vừa `forget`, thì trả `dang_kiem` và chạy nền.
      - Cache quá TTL thì trả bản cũ kèm `kiem_lai: true` và kiểm lại ở nền (Q-S2). Nhờ vậy nút không nháy «Checking access…» mỗi 60 s.
  - `one(ws, nguon, fresh=False, wait=False) -> C-PROD-1`. `wait=True` chờ tối đa `TIMEOUT`. Hàm này cho các lối như nút Test connection của thẻ PROD, hay chỗ chủ nguồn cần kiểm lại trước một lần POST.
  - `put(ws, nguon, row)`: chủ nguồn ghi trạng thái đã học được, không phải chạy lại phép kiểm. Ví dụ: gặp 401 thì `het_phien`, gặp 403 ở `/me` thì `tu_choi`.
  - `forget(nguon=None, ws=None)`: xoá cache và tăng số thế hệ, để kết quả của luồng cũ về muộn không ghi đè lên.
  - Chạy nền:
    - Mỗi nguồn đến hạn chạy một luồng qua `owner.spawn`. Lý do: AC-201, và contextvars đi theo (`ws` vẫn truyền tường minh).
    - Luồng giám sát chờ `join(TIMEOUT)`. Quá hạn thì ghi `{trang_thai:"loi", ma:"qua_gio", ly_do:"Check timed out after 10 s."}`, và bỏ kết quả về muộn (khác thế hệ).
    - Tập `_dang` theo khoá `(nguon, ws)` chặn chạy trùng (falsifier «hai GET liền nhau chạy hai lần `sts`»).
  - Chuẩn hoá kết quả:
    - Ép `nguon`, `sua = "setup:prod:<nguon>"` và `luc`.
    - `trang_thai` lạ, hoặc `fn` ném lỗi, thì thành `loi` với `ly_do` «Jig could not check <Name>.». Không lộ thông điệp thô.
    - `ly_do` rỗng khi `san_sang`. Cắt `ly_do` còn 200 ký tự, `danh_tinh` còn 120.
    - Nguồn chưa đăng ký thì thành `chua_kiem`, `ly_do` «Not checked yet.». Trạng thái này chỉ có trong giai đoạn chuyển, trước khi chủ nguồn đăng ký.
- **`man/setup/cau/__init__.py:51-66`:**
  - thêm `("GET", "/setup/prod")` → `prod_access.view(_ws())`;
  - thêm `("POST", "/setup/prod/kiem")` với thân `{nguon?}`: gọi `forget(nguon, ws)` rồi `view(ws, fresh=True)`;
  - `SCOPE:65` thêm `("GET", "/setup/prod"): "mac_get"`. `_ws()` lấy `workspaces.active()["ma"]`, vì `routes.open_scope` đã đặt ngữ cảnh theo header `X-Jig-Workspace`.
- **`man/setup/cau/midnight.py`:**
  - `view():678-693` thêm khoá `"prod_access": prod_access.view(ws)`. Khoá `prod` (phiên) vẫn giữ tới AC-365.
  - `save_token:276-296` và `forget:382-405`: sau khi lưu hay quên token PROD thì gọi `prod_access.forget("jenkins"|"argo")`.
  - `_run_argo_prod:328-343`: Sign in Argo PROD xong thì gọi `forget("argo")`.
  - `check_all:255-270` (Check everything) gọi `forget()`.

### Test đơn vị
- **`man/setup/tests/prod_access.py` (mới, thêm vào `man/setup/tests/TESTS`).** Workspace và Project giả qua biến môi trường tệp (`CAU_*`, khuôn như `setup_cau.py`), không mạng. Các ca:
  1. 4 phép kiểm giả: Jenkins trả `het_phien` (ma 401), Argo trả `san_sang` (danh tính «lan»), AWS trả `het_phien` vì `sts` rc≠0, Keycloak trả `thieu` (`chua_dat`). Gọi `view(fresh)` rồi chờ. Kỳ vọng `san_sang == 1`, `tong == 4`, đúng `ly_do` từng dòng, `sua == "setup:prod:<n>"`, `dau == "jenkins"`.
  2. Workspace không có PROD: 4 dòng `khong_dung`, bộ đếm lời gọi của 4 fn bằng 0.
  3. Workspace chỉ có PREPROD, PREPROD uses PROD: jenkins và argo được gọi, aws và keycloak là `khong_dung`.
  4. Hai `view()` liền nhau, trong đó fn AWS ngủ 0,3 s: fn chỉ chạy 1 lần. Gọi thêm trong TTL cũng vẫn 1 lần.
  5. Treo: `TIMEOUT` đặt 0,3 s cho test, fn ngủ 2 s. Sau 0,5 s dòng là `loi` với `ma == "qua_gio"`. Kết quả về muộn không ghi đè. Thêm một lần kiểm `prod_access.TIMEOUT == 10` ở mặc định.
  6. `forget("jenkins")`: dòng jenkins thành `dang_kiem`, các dòng khác giữ nguyên.
  7. TTL quá hạn (đồng hồ giả): trả bản cũ kèm `kiem_lai`, không thành `dang_kiem`.
  8. Keycloak `nen=False`: `view()` không gọi fn, trả `chua_kiem`. `one(fresh=True, wait=True)` thì gọi.
  9. fn ném lỗi, hoặc trả `trang_thai` lạ: thành `loi`, `ly_do` không chứa chuỗi của ngoại lệ.
  10. Không có token hay value trong kết quả: fn giả cố trả thêm khoá `token`, `view()` lọc đi (chỉ giữ khoá C-PROD-1).
- **`man/setup/tests/setup_cau.py`:**
  - `:70` thêm `prod_access` vào tập khoá của `/setup/m`.
  - Thêm ca `routes.ROUTES[("GET","/setup/prod")]` có header workspace: trả đúng workspace.
  - Thêm ca `save_token("jenkins:prod", …)` thành công: dòng jenkins của `prod_access.view()` thành `dang_kiem`.

### e2e cho Authority ở TEST
Không có e2e riêng. Hộp trên trang đo ở AC-365. Phần chạy thật nằm ở mục TEST của AC-365.

### receipt_cmd
`python3 tools/bien_lai.py AC-364 man/setup/tests/prod_access.py man/setup/tests/setup_cau.py`

### scope
`["cau/prod_access.py", "man/setup/cau/__init__.py", "man/setup/cau/midnight.py", "man/setup/tests/prod_access.py", "man/setup/tests/setup_cau.py", "man/setup/tests/TESTS"]`

### Phụ thuộc
- Không chờ ai. `chu.toml` đã có `cau/prod_access.py`.
- Hợp đồng gửi chủ nguồn (AC-373, AC-379, AC-382, AC-387) và vo (AC-370):
  - đăng ký trong `man/<màn>/cau/__init__.py` lúc nạp, bằng `prod_access.register("<nguon>", fn)`; Keycloak thêm `nen=False`;
  - `fn(ws)` tự đặt timeout của mình ≤ 8 s, không tự bắt giữ workspace qua contextvars;
  - gặp 401 hay 403 thì gọi `put()` hoặc `forget()`;
  - vo đọc `view(ws)["san_sang"/"tong"/"dau"]`, không tự đếm.

---

## AC-365 — hộp «PROD access» đầu tab Connections; gỡ khối Production; bỏ `_check_argo` prod — cỡ M

### Tệp:dòng
- **`man/setup/trang/setup.js`:**
  - **`:303` (`connections:`).** Thêm `prodBox()` trước các thẻ: `<section class="card st-pa" data-prod-box>`, 4 dòng `<div class="st-pa-row" data-prod-row="<nguon>">`.
    - `san_sang`: ✓ + `danh_tinh`.
    - `dang_kiem`: spinner + «Checking access…».
    - Dòng lỗi: `!` + `ly_do` bằng chữ (không dùng tooltip) + nút sửa `data-prod-fix`:
      - «Edit token» (jenkins, argo): mở phần PROD của thẻ, focus `[data-u="<id>:prod"] [data-t]`, hoặc `[data-uid]` nếu Jenkins chưa có User ID;
      - «Sign in AWS»: gọi `awsSignIn()` sẵn có (`:680`, `/cai-dat/aws/dang-nhap`). Đăng nhập xong thì `POST /setup/prod/kiem {nguon:"aws"}`;
      - «Edit login» (keycloak): đặt `top.location.hash` tới đích API settings mục Keycloak mà jig-svc-api cho (AC-387).
    - Mỗi dòng có thêm nút «Check» → `/setup/prod/kiem {nguon}`.
    - `khong_dung`: chữ mờ «Not used in <ws>». Cả 4 dòng đều `khong_dung` thì hộp ghi «No PROD env in <ws>.».
    - Hộp chỉ vẽ lại phần `[data-prod-box]`, không vẽ cả pane, để chữ đang gõ trong ô token không mất (bẫy của AC-170).
  - **`:657` (`poll` chờ).** Thêm điều kiện: còn dòng `dang_kiem` hay `kiem_lai` thì `GET /setup/prod` mỗi 2 s, tối đa 30 s.
  - **Đích:**
    - `render:98-99` và `onHash:152`: `JIG.sub()` khớp `/^prod-(jenkins|argo|aws|keycloak)$/` thì chuyển sang connections. `go()` ở `:144` bỏ qua khi `id === tab`, nên thêm `focusProd(n)` gọi độc lập với `go`.
    - `focusProd(n)`: `scrollIntoView({block:'center'})` trên `[data-prod-row=n]`, thêm lớp `st-pulse-ok`, rồi focus nút sửa (dòng tốt thì nút Check).
    - `MO_O:1039`: `'c-prod': 'connections'`.
    - `moO:1042-1047` nhận cả `'c-prod'` (dòng `dau`), `'prod:<n>'` và `'setup:prod:<n>'` để shell, Connections và `cong-cu.js:44` gọi được. Bỏ nhánh `.st-prod` ở `:1046`.
  - **Gỡ:**
    - khối Production ở `:307`, `:312-313` (giữ toggle và Idle time ở `:314-315` dưới mục mới «PROD idle», câu đổi thành «Leaves PROD after the time below without activity.»);
    - handler `data-prod` ở `:544-555`;
    - `argoSess` ở `:386`, `:393-394` (mã chết, vì `kept` luôn True);
    - `data-argo-prod` ở `:533`;
    - `vePhien` ở `:1050` (rg không thấy chỗ gọi ngoài Setup);
    - `TABS:43` đổi sub «Code and production» thành «Code and PROD idle».
  - **Chữ còn nói «PROD sign-in» (Q-S3):**
    - `:912` «Writes to PROD still need a PROD sign-in.»: bỏ, hoặc đổi thành «PROD writes use your PROD tokens. See PROD access in Connections.»;
    - badge «Separate sign-in» ở `:697`, `:913`: đổi thành «Separate profile», sửa miễn trừ M-ST15 theo.
- **`man/setup/trang/setup.css`:** lớp `st-pa*` theo token của prototype. Không có màu đỏ mới ngoài `--err` sẵn có.
- **`man/setup/cau/midnight.py`:**
  - **`_check_argo:209-231`** chỉ còn nhánh NON-PROD (đổi tên `_check_argo_np`). Argo PROD gọi hàm của AC-379 qua `prod_access.one(ws, "argo", fresh=True, wait=True)`. Setup không gọi thẳng `nguon.argo.cum`, để chỉ có một đường.
  - **`units():158-200`:**
    - `jenkins.prod` và `argo.prod` lấy `ok`, `err` và `who` từ dòng `prod_access` trong cache (không gọi mạng trong `view`);
    - bỏ `pp = prod_session.view()` (`:159`) và nhánh phiên `:195-198`;
    - bỏ khoá `kept` và `session`.
  - **`check():234-252`:** `jenkins:prod` và `argo:prod` gọi `prod_access.one(..., fresh=True, wait=True)`. Bỏ thông báo «Argo PROD signs in with the PROD session» ở `:249`, `:291`, `:346`.
  - **`argo_prod_kept():123-126`:** xoá, cùng các chỗ dùng ở `:261`, `:290`, `:345`, `:384`.
  - **`view():688-693`:** bỏ khoá `prod`. Ảnh `/setup/m` chỉ còn `prod_access`.
- **`man/setup/README.md:24-25`:** cập nhật bảng (Connections đọc `prod_access`, Security bỏ `prod_session.view`).

### Test đơn vị
- **`man/setup/tests/setup_midnight.test.cjs`:**
  - **Xoá:** `:340` (argoSess); `:460-487` (hai test Sign in to PROD).
  - **Viết lại:**
    - `:620`: `moO('c-prod')` mở connections và focus nút của dòng `dau`;
    - `:750`, `:765-770`: thay `[data-prod]` bằng hộp. Chưa gán PROD thì «No PROD env»; có profile PROD thì 4 dòng.
  - **Thêm, tên mở bằng `AC-365 `:**
    - (a) `#setup/prod-jenkins` gọi `scrollIntoView` trên `[data-prod-row=jenkins]`, dòng có `st-pulse-ok`, `activeElement` là nút sửa. Thêm ca đang đứng ở connections sẵn.
    - (b) Dòng lỗi có `ly_do` nằm trong text node, không chỉ ở `title` hay `data-tip`. Nút đúng chữ theo nguồn (Edit token, Sign in AWS, Edit login).
    - (c) Bấm Test and save token Jenkins PROD: `/setup/m` giả trả dòng jenkins `dang_kiem`, hộp hiện «Checking access…». Chữ đang gõ ở ô token NON-PROD còn nguyên.
    - (d) `dang_kiem` thì trang hỏi lại `/setup/prod` và dừng sau khi hết `dang_kiem`.
    - (e) `rg`-trong-test: đọc `man/setup/trang/*.js` và `*.html`, không còn chuỗi «Sign in to PROD», `ppDangNhap`, `argoSess`, `vePhien`.
- **`man/setup/tests/setup_dom.cjs:46-52` và `trang_thai.cjs:37-43`:** dữ liệu giả đổi `prod` (phiên) thành `prod_access`. `conn.argo.prod` bỏ `kept` và `session`.
- **`man/setup/tests/setup_proto.test.cjs:27`:** bỏ mẫu «Argo PROD signs in with the PROD session». Thêm miễn trừ M-ST mới cho hộp PROD access, vì prototype chính không có hộp này (nếu prototype `../prototype-bo-phien-prod-2026-12-08/` không được gộp vào prototype chính). Cập nhật `tests/proto/mien_tru.json`.
- **`man/setup/tests/setup_cau.py`:**
  - `:132-133` (nhánh `not argo_prod_kept`): xoá.
  - `:180`: đổi thành khẳng định `keychain.NAMES` có `ARGO_PROD_TOKEN`.
  - Thêm ca: `check("argo:prod")` gọi đúng fn đã đăng ký (giả) qua `prod_access`, không gọi `userinfo` riêng. `units()["argo"]["prod"]` không có khoá `session`.

### e2e WK (Authority chạy trên Mac)
- **`tests/e2e_setup_prod_wk.sh` (mới), theo khuôn `e2e_kn_wk.sh`.**
  - Chạy: `CHUP=<thư mục> /bin/bash tests/e2e_thu.sh tests/e2e_setup_prod_wk.sh`.
  - Dữ liệu giả `/setup/prod` ở `tests/wk_prod_gia.js`: jenkins `het_phien`, argo `san_sang`, aws `thieu`, keycloak `chua_kiem`.
  - Kiểm:
    - mở `#setup/prod-keycloak` khi cửa sổ nhỏ (800×600): `getBoundingClientRect` của dòng nằm trong khung nhìn, nút Edit login có focus;
    - đang ở Connections, đổi hash sang `#setup/prod-jenkins`: dòng jenkins vào khung nhìn.
- **Đo 1:1:** `make do-1-1-mac MAN=setup TRANG_THAI=connections CONG=8577`.

### Authority thử ở TEST (thật)
1. Máy có đủ token PROD: Setup › Connections hiện hộp đầu tiên. Jenkins, Argo và AWS hiện ✓ kèm danh tính thật. Keycloak «Not checked» tới khi bấm Check.
2. Sửa hỏng token Jenkins PROD (Forget rồi dán token sai): dòng Jenkins hiện `!` + lý do + Edit token. Bấm thì focus ô token PROD. Dán token đúng, Test and save: dòng thành «Checking access…» rồi ✓.
3. Chạy `aws sso logout`, bấm Check ở dòng AWS: dòng hiện `het_phien`. Sign in AWS xong thì ✓.
4. Token Argo PROD hết hạn (để quá giờ, hoặc Forget): dòng Argo hiện `het_phien` hay `thieu`. Sign in to Argo ở thẻ PROD xong thì ✓.
5. Tắt VPN, bấm Check: mọi dòng ra `loi` trong ≤ 10 s, trang không treo.
6. Từ màn Jenkins PROD, bấm «Open Setup» (khi AC-369 đã có): tới đúng dòng, có focus. Làm lại khi đang ở Setup › Connections.
7. Workspace không có PROD (EDU): hộp «No PROD env in EDU». Nhật ký cầu không có dòng kiểm Jenkins PROD hay `sts` cho workspace này.

### receipt_cmd
`python3 tools/bien_lai.py AC-365 man/setup/tests/setup_midnight.test.cjs man/setup/tests/setup_cau.py`, `needs = ["machine"]`

### scope
`["man/setup/trang/setup.js", "man/setup/trang/setup.css", "man/setup/cau/midnight.py", "man/setup/cau/__init__.py", "man/setup/README.md", "man/setup/tests/*", "tests/proto/mien_tru.json", "tests/e2e_setup_prod_wk.sh", "tests/wk_prod_gia.js"]`

### Phụ thuộc
- AC-364.
- AC-379 (Argo `prod_ready` đã đăng ký); thiếu thì thẻ Argo PROD tụt về «Not checked».
- AC-373 (Jenkins đã đăng ký), cùng lý do.
- AC-387 cho đích «Edit login». Chưa có thì nút mở màn API (`#api`) và ghi «Open API settings».
- AWS dùng đường đăng nhập sẵn có của Setup. Không chờ AC-355, nhưng AC-382 phải dùng `sts` của AC-355.
- AC-368 (vo) đi cùng hoặc sau, vì chip `#tb-prod` còn gọi `moO('c-prod')`. Lối này vẫn chạy, chỉ mở hộp.

---

## AC-366 — `cau/confirm.py` mức `"low+prod"` cho `/api/gui`, `/api/luong` — cỡ S

### Tệp:dòng
- **`cau/confirm.py`:**
  - `:23`: `"/api/gui": "low+prod", "/api/luong": "low+prod"`.
  - `:50-56` `needs_code`: thêm nhánh `if rule == "low+prod": e = env_of(...); return not (e and e in HIGH) or e == "PROD"`.
  - `:30` `CODE_PLACES`: «… and API write requests outside PREPROD». Câu chỉ đổi phần cuối, vẫn chứa «Jenkins», «Waiting», «API» (`tests/xac_nhan.py:127` xanh).
  - Docstring `:3-4`, `:17` cập nhật theo (PROD của API gõ env kèm mã; mã nhớ hay Touch ID thay việc gõ mã, theo D-15 và Q-C).
- `typed`, `refusal`, `TYPE_ALWAYS` và `ENV_FROM` không đổi. `codes.py` không đổi: mã nhớ và Touch ID đi qua `codes.check_code` với `ma_xn` rỗng như hiện nay.

### Test đơn vị
- **`man/setup/tests/confirm_muc.py` (mới, thêm vào TESTS, không mạng):**
  1. Bảng `needs_code` cho mọi đường trong `confirm.CODE` × `("SIT","PT","UAT","PREPROD","PROD","")`, so với luật cũ viết lại trong test (bảng chụp trước): chỉ hai ô `/api/gui`×PROD và `/api/luong`×PROD khác. Có thêm ca `plan_env`.
  2. PREPROD của `/api/*` không đòi mã. PROD đòi mã. Env viết thường (`prod`) cũng đòi.
  3. Qua server: cầu thử, theo khuôn `tests/xac_nhan.py`.
     - POST `/api/gui {env:"PROD", xac_nhan:"PROD"}` không `ma_xn`, cầu chưa nhớ mã: trả `can_ma`.
     - Sau `codes` nhớ mã (giả lập như `tests/ma_nho.py`): không còn `can_ma` (lỗi khác của API, nếu có, không tính).
     - PREPROD gõ đúng env: không `can_ma`.
  4. `CODE_PLACES` không còn «and PROD».
- **`man/setup/tests/setup_dom.cjs:51` và `setup_midnight.test.cjs:301`:** chữ `places` của dữ liệu giả theo câu mới.

### e2e / TEST
Thuộc AC-388 (API). Authority thử ở TEST:
- gửi một request ghi ở PROD: hỏi gõ PROD + mã;
- Touch ID qua thì không phải gõ mã;
- PREPROD chỉ gõ env.

### receipt_cmd
`python3 tools/bien_lai.py AC-366 man/setup/tests/confirm_muc.py && python3 tests/xac_nhan.py`

### scope
`["cau/confirm.py", "man/setup/tests/confirm_muc.py", "man/setup/tests/TESTS", "man/setup/tests/setup_dom.cjs", "man/setup/tests/setup_midnight.test.cjs"]`

### Phụ thuộc
- Không chờ ai.
- AC-388 chờ AC-366. Từ lúc AC-366 vào mà AC-388 chưa vào, trang API ở PROD chưa có ô mã: Send PROD bị cầu trả `can_ma`. Hai AC nên vào cùng đợt. Nếu lead muốn tránh khoảng lệch thì cho AC-366 và AC-388 chung một lần merge.
- Đã rà: `man/api/tests/api_cau.py` không gửi `/api/gui` PROD qua server (`:153` gọi thẳng `goi_api.need_confirm`), nên không đỏ.

---

## AC-367a (đề xuất tách khỏi AC-367) — cờ về env thấp sang `setup.json`, `GET /setup/nghi` — cỡ S

### Tệp:dòng
- **`man/setup/cau/midnight.py`:**
  - **`idle_on()` mới, cạnh `idle_min():94-96`:**
    - `setup.json` có `ve_thap` kiểu bool thì dùng giá trị đó;
    - nếu không, đọc `ve_thap` cũ của tệp phiên. Tệp này chỉ được ghi khi người dùng đã bấm công tắc, nên có nghĩa là lựa chọn đã lưu, và «ai đã tắt thì giữ tắt» (Q-G);
    - không có cả hai thì **True** (Q-G: mặc định bật).
  - **`idle_min()`:** bỏ đọc `prod_session.IDLE_MIN`. Chưa chọn thì `"15"`.
  - **`save` security `:606-620`:** ghi `d["ve_thap"]` vào `setup.json`. Tạm vẫn gọi `prod_session.set_idle_return(...)` và đặt `prod_session.IDLE_MIN` ở `apply()` (ghi kép), để `ui/chung.js` còn đọc `/phien-prod` tới khi AC-372 vào. Ghi kép bỏ ở AC-367.
  - **`nghi()` mới:** trả `{"ve_thap": idle_on(), "nghi_phut": int(idle_min()), "da_luu": "ve_thap" in read()}`.
  - **`view()` `:684`:** `"idle": {"on": idle_on(), "min": idle_min()}`.
- **`man/setup/cau/__init__.py`:** `("GET", "/setup/nghi"): lambda h, q: h._json(midnight.nghi())`, SCOPE `"mac_get"`.

### Test đơn vị (`man/setup/tests/setup_cau.py`, tên ca mở bằng mã do lead đánh)
1. Máy mới (không `setup.json`, không tệp phiên): `/setup/nghi` trả `{ve_thap: True, nghi_phut: 15}`.
2. Tệp phiên cũ `{"ve_thap": false}`, `setup.json` chưa có khoá: `ve_thap` False (người đã tắt thì giữ tắt).
3. Save `security.idle=False`, `idleMin=5`: `/setup/nghi` trả `{False, 5}`. Mở lại cầu (`apply()`) vẫn thế. `setup.json` có `ve_thap: false`.
4. Ghi kép: sau Save, `prod_session.idle_return()` và `IDLE_MIN` khớp. Ca này xoá ở AC-367.
5. Viết lại `:217-231`: thay khẳng định qua `prod_session.view()["nghi_phut"]` bằng `/setup/nghi`.

### e2e / TEST
- Thuộc AC-372 (vo).
- Authority thử ở TEST: máy chưa từng bấm công tắc, sau khi cập nhật thì Security › PROD idle hiện **bật**, 15 phút. Máy đã tắt trước đó vẫn tắt.

### receipt_cmd
`python3 tools/bien_lai.py AC-367a man/setup/tests/setup_cau.py`. Đổi theo mã lead đặt.

### scope
`["man/setup/cau/midnight.py", "man/setup/cau/__init__.py", "man/setup/tests/setup_cau.py"]`

### Phụ thuộc
- Không chờ ai.
- AC-372 (vo) đọc `GET /setup/nghi`. Hợp đồng: `{ve_thap: bool, nghi_phut: int, da_luu: bool}`, phạm vi cả Mac, không theo workspace.
- Q-S1 (tên tệp phiên cũ so với falsifier `rg phien-prod`) cần chốt trước khi viết.

---

## AC-367 — bước cuối: xoá `cau/prod_session.py` — cỡ S (sau 7 chủ)

### Tệp:dòng
- **Xoá:** `cau/prod_session.py` (319 dòng) và `tests/prod_session.py` (279 dòng; không nằm trong danh sách TESTS nào).
- **`man/setup/cau/midnight.py`:**
  - bỏ import `prod_session` `:32`;
  - bỏ ghi kép ở `apply():99-104` và trong `save` security;
  - docstring `:6`.
- **`man/setup/tests/setup_cau.py`:**
  - `:31` bỏ import;
  - `:26` bỏ `CAU_PHIEN_PROD_TEP` (Q-S1);
  - bỏ ca ghi kép.
- **`tests/bo_vai.py:56-71`** (§5 giao Setup; tệp nằm trong `tests/LOI`):
  - bỏ các khẳng định dùng `prod_session` (SETTINGS_FILE, gate, refuse_write, `_session`, view, sign_in);
  - giữ khẳng định FR-173 không còn vai;
  - ca Jenkins ở `:61` thì jig-svc-jenkins đã chuyển sang `man/jenkins/tests/jenkins_quyen.py` trước đó;
  - thêm khẳng định `cau/prod_session.py` không còn, và `routes.ROUTES` không có `/phien-prod`.
- **`man/setup/README.md`:** bỏ dấu vết cuối.
- **Đề nghị lead:** bỏ `cau/prod_session.py` khỏi `chu.toml`.

### Test
- `python3 tests/bo_vai.py`, `python3 tests/xac_nhan.py`, `man/setup/tests/setup_cau.py`.
- Falsifier của PRD dưới dạng lệnh: không còn `prod_session` ngoài `docs/` và `CHANGELOG.md` (rg mặc định bỏ thư mục ẩn như `.shield/` và `.claude/`).
- Kiểm hai mặt giữ nguyên:
  - `confirm.needs_code("/chay", {}, "PREPROD")` vẫn True (Jenkins PREPROD hỏi mã);
  - `confirm.refusal("/sm/luu", {"env":"preprod"})` vẫn đòi gõ PREPROD.

### e2e / TEST
- `make check` trên Mac (`mac-check.sh`) xanh toàn bộ.
- Authority mở app ở TEST:
  - không còn chip PROD;
  - `curl /phien-prod` trả 404;
  - ghi PREPROD vẫn bắt gõ PREPROD.

### receipt_cmd
`sh -c 'python3 tools/bien_lai.py AC-367 man/setup/tests/setup_cau.py && python3 tests/bo_vai.py && python3 tests/xac_nhan.py && ! git grep -q -e prod_session -- . ":!docs" ":!CHANGELOG.md" ":!.*"'`

### scope
`["cau/prod_session.py", "tests/prod_session.py", "tests/bo_vai.py", "man/setup/cau/midnight.py", "man/setup/tests/setup_cau.py", "man/setup/README.md"]`

### Phụ thuộc
Mọi chỗ khác đã thôi dùng `prod_session`:
- AC-362 và AC-363 (lõi: `server.py`, `core.py`, `build-app.sh`);
- AC-368, AC-370, AC-371, AC-372 (vo: `chung.js`, `shell.html`, `connections.py`, `activity.py`);
- AC-375 (Jenkins);
- AC-378 (Waiting);
- AC-381 (Argo: `gate_cluster`, `argo_env`, `nguon/argo/cum.py:14`, `:34`);
- AC-382 và AC-386 (Secrets: `_who` chuyển sang `nguon/aws/prod.py`, các `gate`);
- AC-387 (API `api.py:94`, `:103`);
- AC-392.

---

## Phần Setup trong AC-390 (§5)
| Tệp | Làm gì | Ở AC nào |
|---|---|---|
| `tests/prod_session.py` | xoá | AC-367 |
| `tests/bo_vai.py:50-71` | bỏ phần phiên, giữ FR-173. Tệp ở lại `tests/LOI` | AC-367 |
| `man/setup/tests/setup_cau.py` | `:31`, `:70`, `:132-133`, `:180`, `:217-231` | AC-364, AC-365, AC-367a, AC-367 |
| `man/setup/tests/setup_midnight.test.cjs` | `:340`, `:460-487` xoá; `:620`, `:750`, `:765-770` viết lại; ca AC-365 mới | AC-365 |
| `man/setup/tests/setup_dom.cjs`, `trang_thai.cjs` | dữ liệu giả `prod` → `prod_access`, `places` mới | AC-365, AC-366 |
| `man/setup/tests/setup_proto.test.cjs` | bỏ mẫu «PROD session», miễn trừ cho hộp | AC-365 |
| `man/setup/tests/prod_access.py`, `confirm_muc.py` (mới) | thêm vào `man/setup/tests/TESTS` | AC-364, AC-366 |
| `tests/cai_dat.py:1296` | `assert rp.get("can_phien_prod")` sẽ đỏ đúng ở commit Secrets bỏ chốt trong `sm_add_missing` (AC-385 hay AC-386). **Đề nghị:** lead thêm `tests/cai_dat.py` vào scope của AC Secrets đó; Secrets đổi dòng này trong cùng commit thành khẳng định mới: «chép field bí mật từ PROD bị từ chối (`loi`), PROD_TOKEN không vào tệp UAT». Setup duyệt lại câu khẳng định. Nếu không làm vậy thì commit của Secrets không qua được `shield check` | AC-385/386 (Secrets) |

Falsifier của AC-390 về `rg` (cả `phien-prod`): phần Setup sạch sau AC-365 và AC-367, nếu Q-S1 chốt theo cách (a).

---

## Câu hỏi (lead hoặc Authority)
- **Q-S1.** Có hai việc vướng nhau:
  - Để giữ «ai đã tắt thì giữ tắt» (Q-G), Setup phải đọc tệp cũ `phien-prod.json` ít nhất trong bản phát hành đầu tiên.
  - Falsifier của AC-363 và AC-390 lại có `rg 'phien-prod'` trên `man/`.

  Hai cách:
  - (a) Chuyển một lần ở `apply()` lúc cầu mở. Tên tệp cũ lấy qua `config.CODE_FILE.parent` cộng một hằng `LEGACY_IDLE`, và falsifier miễn đúng dòng đó (`--glob '!man/setup/cau/midnight.py'` hay so `phien-prod\.json` riêng).
  - (b) Bỏ chuyển: mọi người về «bật 15 phút» một lần. Hiện tại mặc định là tắt, và tệp chỉ có khi người dùng đã bấm.

  Đề xuất **(a)**.
- **Q-S2 (vo).** Khi cache của `view()` quá TTL thì trả bản cũ kèm `kiem_lai: true`, không về `dang_kiem`. `JIG.prodGate` (AC-369) nên coi `kiem_lai` như trạng thái cũ, để nút không nháy «Checking access…» mỗi 60 s. `dang_kiem` chỉ có khi chưa từng kiểm, hoặc ngay sau `forget` (lưu token, Check, 401).
- **Q-S3.** Chữ «Writes to PROD still need a PROD sign-in.» (`setup.js:912`) và badge «Separate sign-in» (`:697`, `:913`, đang được M-ST15 miễn) đã sai sau D-77. Đề xuất đổi thành «Separate profile» và bỏ câu ở `:912`, trong AC-365.
- **Q-S4 (api).** Đích hash của «Edit login» (API settings › Keycloak) do jig-svc-api cho trong AC-387, ví dụ `#api/settings-keycloak`.

## Stack
**Không đổi stack.** Chỉ dùng Python stdlib (`threading`, `time`, `contextvars` qua `owner.spawn`) và JS, CSS sẵn có. Không thêm thư viện.

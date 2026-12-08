# XÉT PRD — jig-svc-setup (Setup) — 2026-12-08

PRD: `../prd.md` (nhánh `docs/bo-phien-prod-2026-12-08`, sau d80cf54). Chỉ đọc mã, chưa sửa gì. Chốt của Authority (bỏ phiên, hộp PROD access, huỷ FR-230) không bàn lại.

## 0. Tóm tắt
- AC chạm Setup: **AC-363** (xoá `cau/prod_session.py`, khối Production), **AC-364** (hộp PROD access), **AC-385** (`cau/confirm.py`), C-PROD-1 (§3), cộng phần Setup của AC-362, AC-367, AC-369, AC-387.
- Cỡ phần Setup: AC-385 **S**. AC-363 **M** (mã Setup S, nhưng là bước CUỐI, sau 7 chủ khác). AC-364 **M–L** (cần thêm tệp tổng hợp mới, đổi `chu.toml`, phụ thuộc 4 phép kiểm của 4 chủ).
- `cau/prod_session.py` hầu như không có gì phải giữ. Ba thứ phải chuyển đi: (a) ô «về env thấp» cùng `IDLE_MIN` (sang `setup.json` của Setup); (b) phép kiểm Jenkins PROD, vốn đã nằm ở `cau/connections.setup_check("jenkins_prod")`; (c) `_who()` đọc ARN để lấy danh tính AWS (sang phép kiểm AWS của Secrets). Token Argo PROD trong bộ nhớ và `export-credentials` thì bỏ hẳn.
- Hai chỗ PRD cần sửa: falsifier của AC-385 xung đột với D-15 và Touch ID (Q-3); danh sách test của AC-387 thiếu khoảng 15 tệp, và falsifier `rg can_phien_prod` quá hẹp (§6).

## 1. Mọi chỗ dùng `prod_session` (rg toàn repo, trừ node_modules, docs, .shield)

### Mã chạy
| Chủ | Tệp:dòng | Dùng gì |
|---|---|---|
| jig-svc-loi | `cau/server.py:13`, `:119` | `refuse_write` (+ `PROD_WRITE` ở `prod_session.py:291`) |
| jig-svc-loi | `cau/core.py:11`, `:58`, `:80-82` | route `GET /phien-prod`, `POST /phien-prod/{dang-nhap,dang-xuat,ve-thap}` |
| jig-svc-vo | `cau/connections.py:77-94` (`prod_rows`), `:122-127` | `view()` |
| jig-svc-vo | `ui/chung.js:184-236` (PP, ppLay, ppDangNhap, ppDangXuat, ppToast, ppTuChoi, bọc fetch `can_phien_prod`, ppKiemNghi), `:150` | gọi `/phien-prod*`, đọc `PP.ve_thap`, `PP.nghi_phut`, `PP.vai_ops` |
| jig-svc-vo | `shell.html:680-689` (chip `#tb-prod`, `:682` moO('c-prod')), `:1052` (bảng lệnh) | qua chung.js |
| jig-svc-vo | `cau/activity.py:36` | kiểu `prod-sign-in/out` |
| jig-svc-jenkins | `man/jenkins/cau/jenkins.py:448`, `:455` | `gate` |
| jig-svc-cho | `man/cho/cau/approve.py:10`, `:48`, `:141` | `gate` |
| jig-svc-argo | `man/argo/cau/argo.py:17`, `:66-67` (`argo_env`), `:121`, `:151`, `:174` | `gate_cluster`, `argo_env` |
| jig-svc-argo | `man/argo/cau/argo_xoa.py:18`, `:54`, `:130` | `gate_cluster` |
| jig-svc-argo | `nguon/argo/cum.py:14`, `:34` | `argo_env` (token Argo PROD của phiên) |
| jig-svc-argo | `argo_token.py:39-41` (docstring + biến `ARGO_PROD_TOKEN` của phiên), `argo_sso.py:31` (chú thích) | gián tiếp |
| jig-svc-secret | `man/secret/cau/goi_y.py:9`, `:39` | `gate` |
| jig-svc-secret | `man/secret/cau/midnight.py:25`, `:233`, `:262`, `:328` | `gate` |
| jig-svc-secret | `man/secret/cau/sm.py:20`, `:317`, `:594` | `gate` |
| jig-svc-secret | `man/secret/trang/sm.js:370`, `secret.js:366` (chú thích) | `can_phien_prod`, `ppDangNhap` |
| jig-svc-api | `man/api/cau/api.py:18`, `:94`, `:103` | `gate` |
| **jig-svc-setup** | `man/setup/cau/midnight.py:6`, `:32`, `:96`, `:104` (`IDLE_MIN`), `:159` + `:195-198` (`view()`, nhánh Argo PROD «PROD session»), `:620` (`set_idle_return`), `:688-693` (`view()` cho `idle`, `prod`) | |
| **jig-svc-setup** | `man/setup/trang/setup.js:307-315` (khối Production), `:386`, `:393-394` (`argoSess`), `:533` (`data-argo-prod` → `moO('c-prod')`), `:544-555` (nút `data-prod`, `ppDangNhap`), `:1039` (`MO_O['c-prod']`), `:1046`, `:1050` (`vePhien`) | |
| **jig-svc-setup** | `man/setup/cau/midnight.py:123-126`, `:366` (`argo_prod_kept()`: luôn True vì `keychain.NAMES` có `ARGO_PROD_TOKEN`; nhánh «signs in with the PROD session» là mã chết) | |
| **jig-svc-setup** | `man/setup/README.md:24-25` | tài liệu |
| jig-svc-jenkins | `man/jenkins/trang/jenkins.js` (rg có kết quả `phien-prod`/`Sign in to PROD`) | trang |
| jig-svc-argo | `man/argo/trang/argo.js` (như trên) | trang |
| jig-svc-loi | `build-app.sh`, `CHANGELOG.md` (rg có kết quả, chỉ chữ) | — |

### Test (xem §6)

### Thứ tự gỡ đề xuất (mỗi bước xanh `make check`, không bước nào làm đỏ test của chủ khác)
Không nên cho `refusal()` trả None ở một chỗ ngay từ đầu. Làm vậy thì ở cùng một commit đỏ khoảng 12 tệp test của 6 chủ (`argo_cau_midnight.py`, `argo_lo.test.cjs`, `argo_xoa.py:224`, `argo_sync.py:204`, `cho_duyet.py:230-234`, `api_cau.py:121`, `tests/cai_dat.py:1296`, `bo_vai.py`, `prod_session.py`…), và không chủ nào qua được `shield.py check`. Thứ tự đề xuất:
1. **Setup, AC-385** (`confirm.py`): độc lập, làm bất cứ lúc nào, nhưng phải trước AC-386.
2. **Lõi, AC-362 phần 1**: bỏ `prod_session.refuse_write(...)` ở `server.py:119` và import `:13`, sửa test của lõi. `PROD_WRITE` cứ để trong `prod_session.py`, xoá ở bước 7. Từ đây các đường `/ke-hoach`, `/chay`, `/api/gui`, `/api/luong`, `/sm/*` không còn bị từ chối ở server. Chốt còn lại chỉ là lời gọi `gate` trong từng màn.
3. **Các màn, làm song song** (mỗi chủ bỏ lời gọi của mình và sửa test của mình): Jenkins AC-372, Waiting AC-375, Argo AC-378 (kể cả `argo_env` ở `argo.py:67`, `nguon/argo/cum.py:34`), Secrets AC-383, API AC-384. Trong bước này `gate`/`gate_cluster` vẫn còn, chỉ không ai gọi nữa.
4. **Phép kiểm C-PROD-1 của 4 chủ** (AC-370, AC-376, AC-379, AC-384), rồi **Setup AC-364** (tệp tổng hợp + route + hộp). Hộp mới vào được Setup trước khi khối Production cũ bị gỡ.
5. **Khung (vo)**: AC-365 (chung.js, shell.html), AC-367 (Connections đọc tệp tổng hợp, bỏ `prod_rows`), AC-369 (về env thấp đọc nguồn mới của Setup, xem §5). Sau bước này không trang nào còn gọi `/phien-prod*`.
6. **Lõi, AC-362 phần 2**: bỏ route `/phien-prod*` và import ở `core.py:11`, `:58`, `:80-82`, sửa `tests/pham_vi.py:453-457` (MAC_GET có `/phien-prod`).
7. **Setup, AC-363**: gỡ khối Production (`setup.js`), nhánh `argoSess`, `MO_O['c-prod']`, `vePhien`, phần `midnight.py`; xoá `cau/prod_session.py`, `tests/prod_session.py` và đoạn phiên trong `tests/bo_vai.py:50-71`. Sau đó `rg 'prod_session|phien-prod|can_phien_prod|PROD_WRITE|gate_cluster|refuse_write'` (trừ docs, CHANGELOG) phải rỗng.

Bước 2 và 3 có thể gộp theo từng màn nếu lead muốn. Bước 7 bắt buộc đi cuối.

## 2. Trong `prod_session.py`, thứ gì đang được dùng ngoài phiên
| Thứ | Ai dùng | Đề xuất |
|---|---|---|
| Token Argo PROD trong bộ nhớ (`_secret`, `argo_env()` `:121-125`, `_argo_part` `:181-203`) | `nguon/argo/cum.py:34`, `man/argo/cau/argo.py:67` | **Bỏ.** Token Argo PROD đã nằm bền trong Keychain (`keychain.py:27` có `ARGO_PROD_TOKEN`, D-18/Q-M10). `argo_token.read_token("prod")` (`argo_token.py:40-45`) tự đọc Keychain khi biến rỗng, và Setup đăng nhập Argo PROD bằng `/setup/argo-prod/dang-nhap` (`midnight.py:362-372`). Nhánh `argo_prod_kept()==False` ở Setup và `argoSess` ở `setup.js` là mã chết: gỡ ở AC-363. Còn `argo.py:63-67` (child_env lọc `ARGO_PROD_TOKEN`) thì phía Argo vẫn phải đảm bảo tiến trình con của cụm prod đọc Keychain (jig-svc-argo XÉT) |
| `aws configure export-credentials` (`:215-217`, `_expiry`) | chỉ để tính hạn phiên | **Bỏ.** Hạn phiên AWS do `sts` của FR-228/AC-355 đảm nhận |
| `aws sso login` + `sts` (`:209-214`) | chỉ cho Sign in to PROD | **Bỏ.** «Sign in AWS» của hộp gọi đường đăng nhập AWS của FR-228 (jig-svc-secret, chưa có mã: rg không thấy AC-355 trong mã) |
| `_who()` (`:154-165`, ARN → «user (role)») | chỉ phiên | **Chuyển** sang phép kiểm AWS PROD của Secrets (AC-379), dùng làm `danh_tinh` của C-PROD-1 và cho Activity (AC-368) |
| `_jenkins_part()` (`:173-178`) | phiên | Đã có sẵn ở `cau/connections.setup_check("jenkins_prod")` (vo), Setup cũng giữ `who` ở `_memo["jenkins_prod"]` (`midnight.py:167-171`). Phép kiểm của AC-370 nên bọc lại hàm này, không viết thêm |
| `profiles()` (regex `PROD_NAME` `:38`, `:53-55`) | `view()["profiles"]` → `midnight.py:693` (đếm), `sign_in` | **Bỏ.** Profile PROD lấy theo workspace từ `nguon/aws/env_profile.profile_for(ws, "PROD")` (AC-334). Không đoán theo tên |
| `idle_return()`, `set_idle_return()`, `SETTINGS_FILE` (`phien-prod.json`), `IDLE_MIN` (`:31`, `:83-103`) | Setup `midnight.py:96`, `:104`, `:620`; chung.js qua `/phien-prod` | **Chuyển** vào Setup (`man/setup/cau/midnight.py`, `setup.json`), xem §5 |
| `vai_ops` (`:113`, luôn True) | chỉ `ui/chung.js` (chip, khoá, nhịp 30 s) | **Bỏ** cùng AC-365. Nhịp đếm nghỉ (`ppNhip`) phải đổi điều kiện sang chỉ `ve_thap` |
| `view()` | `core.py:58`, `connections.py:81`, Setup `midnight.py:159`, `:688`, chung.js `ppLay` | **Bỏ.** Connections và Setup đọc tệp tổng hợp C-PROD-1 (§3) |
| `is_prod()`, `PROD_WRITE`, `gate`, `gate_cluster`, `refuse_write`, `refusal` | §1 | Bỏ theo thứ tự §1 |
| Activity `PROD-PHIEN`, `prod-sign-in/out` (`:71-72`, `:102`, `:236-242`, `:283-284`) | Activity (vo, AC-368) | Bỏ. Việc bật hay tắt ô về env thấp vẫn nên ghi một dòng sự kiện (Setup ghi `SETUP` thay cho `PROD-PHIEN ve-thap`) |

## 3. Hộp PROD access (AC-364) và C-PROD-1

### Ai làm, đặt ở đâu
- **Tệp tổng hợp mới `cau/prod_access.py`, chủ là jig-svc-setup**, thay đúng chỗ của `cau/prod_session.py`. Cần lead sửa `.shield/chu.toml`: thêm `cau/prod_access.py` vào phần của Setup, bỏ `cau/prod_session.py`. Lý do đặt ở `cau/` chứ không ở `man/setup/`: Connections (`cau/connections.py`, vo) phải đọc cùng nguồn (AC-367), mà mã `cau/` và `nguon/` không được nạp `man/` (`tests/ranh_gioi.py` mục 2).
- Tệp gồm:
  - `NGUON = ("jenkins","argo","aws","keycloak")`;
  - sổ đăng ký `register(nguon, fn)`, trong đó `fn(ws: str) -> dict C-PROD-1`;
  - `view(ws, fresh=False) -> {"ds": [4 C-PROD-1], "san_sang": n, "tong": m}`;
  - `forget(nguon=None)`.

  Hàm `n/m` dùng chung cho Connections, để vo không tự đếm lại.
- **Mỗi chủ nguồn viết và đăng ký phép kiểm của mình**, Setup không kiểm riêng:
  - Jenkins (AC-370): `nguon/jenkins/prod.py`, bọc `connections.setup_check("jenkins_prod")`.
  - Argo (AC-376): `nguon/argo/prod.py`.
  - AWS (AC-379): `nguon/aws/prod.py`, gọi hàm `sts` của AC-355 và `_who()` chuyển từ prod_session.
  - Keycloak (AC-384): chưa có `nguon/api/`. Hoặc jig-svc-api đăng ký từ `man/api/cau/__init__.py` lúc nạp, hoặc lead thêm `nguon/api/**` vào `chu.toml` cho jig-svc-api (rg cho thấy `nguon/api` hiện MỒ CÔI).

  Dùng sổ đăng ký thay vì import thẳng để `cau/prod_access.py` không phải nạp `man/api`. Test của Setup thì đăng ký phép kiểm giả.
- Route: `GET /setup/prod` (khai ở `man/setup/cau/__init__.py:51` cạnh `/setup/m`, phạm vi `mac_get`, có header workspace), và `POST /setup/prod/kiem {nguon?}` để kiểm lại ngay. Ảnh `/setup/m` (`midnight.py:688-693`) bỏ khoá `prod` (phiên), thêm `prod_access`.

### Chạy song song, timeout, cache
- `view()` không chặn. Nếu có cache còn hạn thì trả cache. Nếu chưa có thì trả `dang_kiem` và cho chạy nền qua `owner.spawn` (luật AC-201: luồng nền chỉ qua owner.spawn). Trong luồng nền, một `ThreadPoolExecutor(4)` chạy 4 phép kiểm song song, mỗi phép qua `contextvars.copy_context().run`.
  - **Bẫy:** `check_all` hiện dùng `ex.map` trần (`midnight.py:266`), mà ThreadPoolExecutor không mang contextvars theo. Phép kiểm AWS và Keycloak lại cần workspace để chọn profile và Project, nên phải truyền `ws` tường minh.
- Mỗi nguồn có khoá riêng để hai lần GET không cùng chạy hai `aws sts`.
- Timeout mỗi nguồn 10 s. Quá hạn thì trả `{"trang_thai":"loi","ly_do":"Check timed out after 10 s."}`. Chủ nguồn đặt timeout HTTP hay tiến trình con của mình ≤ 8 s.
- Cache theo khoá `(nguon, ws)`:
  - 60 s khi `san_sang`; 15 s khi `loi`, `tu_choi`, `het_phien`; `thieu` và `khong_dung` giữ tới khi có sự kiện.
  - Xoá cache khi: lưu hay quên token ở Setup (`save_token`, `forget`), Sign in Argo PROD xong, Sign in AWS xong, đổi workspace, hay bấm «Check all» (`check_all`).
- `trang_thai` lấy theo C-PROD-1. Tệp tổng hợp không tự đổi `trang_thai`, chỉ bọc lỗi ngoại lệ thành `loi` (không để lộ output thô, giống `setup_check`).

### Hộp trên trang và đích `setup:prod:<nguon>`
- **Chỗ đặt:** đầu tab **Connections** (`setup.js:303`, `connections:`), không đặt ở Security. Lý do là ba trên bốn nút sửa tại chỗ (token Jenkins PROD, Argo PROD, Sign in AWS) đã nằm trên các thẻ của Connections. Khối «Production» ở Security (`setup.js:312-313`) bị gỡ. Ô về env thấp và Idle time vẫn ở Security, dưới tên mục «PROD idle» (Q-5).
- Mỗi dòng mang `data-prod-row="<nguon>"`, gồm ✓ + `danh_tinh`, hoặc `!` + `ly_do` + nút sửa:
  - Jenkins và Argo: «Edit token» mở phần PROD của thẻ (`[data-u="jenkins:prod"]`), focus ô token có sẵn. Không dựng ô token thứ hai.
  - AWS: «Sign in AWS» gọi đường của FR-228.
  - Keycloak: «Edit login» (xem Q-4).

  `dang_kiem` vẽ «Checking…». Trang hỏi lại `/setup/prod` mỗi 2 s khi còn dòng `dang_kiem`, tối đa 30 s.
- Workspace không có PROD (`hasProd()` false, `setup.js:72`): hộp ghi «No PROD env in <ws>», cả 4 dòng `khong_dung`.
- **Đích:** `sua: "setup:prod:<nguon>"` dịch ra hash shell **`#setup/prod-<nguon>`**. Dùng một đoạn để `JIG.sub()` (`ui/jig.js:416`) trả được `prod-jenkins` mà không phải sửa shell.
  - Setup sửa `onHash` (`setup.js:152`) và bước vẽ đầu (`:99`): sub `prod-*` thì `go('connections')`, rồi `scrollIntoView({block:'center'})`, thêm lớp `st-pulse-ok`, focus nút sửa của dòng. Lưu ý `go()` hiện bỏ qua khi `id === tab` (`:144`), nên đang ở Connections vẫn phải cuộn.
  - Thêm lối `JIG.setup.moO('prod:<nguon>')`, và `MO_O['c-prod']` cũ trỏ về hộp, để `cong-cu.js:44` và shell gọi được.
  - Thành phần nút ghi của vo (AC-366) và Connections (AC-367) chỉ cần đặt `top.location.hash = '#setup/prod-' + nguon`.
- Falsifier «dòng không nằm trong khung nhìn» không đo được trên DOM giả (không có layout). Đề xuất: test DOM khẳng định `scrollIntoView` được gọi trên đúng `[data-prod-row=jenkins]` và dòng có `st-pulse-ok`. Đo thật bằng e2e WK trên Mac (`make do-1-1-mac MAN=setup`).

## 4. AC-385 — `cau/confirm.py`
- Hiện trạng: `CODE` (`confirm.py:19-24`) có ba mức:
  - `"always"`: mã ở mọi env (Jenkins, Waiting).
  - `"low"`: mã chỉ ở env không phải PREPROD hay PROD (API `/api/gui`, `/api/luong`).
  - Không có trong bảng: không hỏi mã.

  Phần gõ tên env do `typed()` (`:59-66`) và `refusal()` (`:69-74`) lo: chỉ đòi ở `HIGH = ("PREPROD","PROD")`, riêng `TYPE_ALWAYS` (`:26`) thì đòi ở mọi env. Server gọi `confirm.refusal` (`server.py:119`) trước, rồi `needs_code` (`:125`), rồi `codes.check_code`. Touch ID không có trong `confirm.py`: Touch ID thành công thì cầu nhớ mã (`/ma/touch-id`), nên lần gửi sau mang `ma_xn` rỗng vẫn qua `check_code` nhờ mã nhớ (D-15).
- Đổi đề xuất: thêm mức `"low+prod"`, nghĩa là cần mã khi env không phải PREPROD hay PROD, **và cả khi env là PROD**. PREPROD giữ như cũ, chỉ gõ tên env. `needs_code` thêm một nhánh: `e is None or e not in HIGH or e == "PROD"`. Hai dòng `/api/gui` và `/api/luong` đổi từ `"low"` sang `"low+prod"`. `CODE_PLACES` (`:30`) đổi thành «… and API write requests outside PREPROD», câu này hiện ở Setup › Security (M-ST12).
- Không đổi hành vi màn khác: chỉ hai dòng của API đổi mức. `typed`, `refusal`, `TYPE_ALWAYS`, `ENV_FROM` giữ nguyên. Falsifier «thao tác Jenkins đổi yêu cầu xác nhận» được giữ bằng một test bảng: chụp `{path: needs_code(path, {env: E})}` cho mọi đường trong `CODE` × 6 env trước và sau khi đổi, chỉ hai ô `/api/*` × PROD được phép khác.
- Cỡ: **S** (≈5 dòng mã + test). Test để ở `man/setup/tests/setup_cau.py` (thuộc Setup). `tests/xac_nhan.py` thuộc `tests/LOI`, `:122`, `:127` vẫn xanh.
- Ảnh hưởng chủ khác (thuộc AC-386, jig-svc-api):
  - `man/api/cau/goi_api.py:487-495` (`need_confirm`): ở HIGH hiện chỉ so tên env và bỏ qua mã. Phải gọi `correct_code` khi env là PROD, vì đây là chốt thứ hai.
  - `man/api/trang/api.js:446-450` (`guard`): ở PROD phải dùng hộp có cả ô gõ env, ô mã và Touch ID (`JIG.guard` của `ui/jig.js:275`, cùng khuôn Jenkins PROD).
  - `man/api/tests/api_cau.py:8`, `:135-137` ghi «PROD gõ tên env không cần mã»: cần thêm ca PROD.

## 5. Q-1 — về env thấp sau 15 phút
- **Hiện tại:**
  - Ô bật/tắt nằm ở `phien-prod.json` cạnh tệp mã (`prod_session.py:36`, có thể thay bằng `CAU_PHIEN_PROD_TEP`), khoá `ve_thap`, **mặc định tắt** (`:91-94`).
  - Số phút nằm ở `setup.json` của Setup, khoá `idle_min` (5/15/30). Mặc định 15 (`midnight.py:94-96`), áp vào `prod_session.IDLE_MIN` lúc cầu mở (`:99-104`).
  - Trang đọc cả hai qua `GET /phien-prod` (`PP.ve_thap`, `PP.nghi_phut`), rồi `ppKiemNghi` (`ui/chung.js:231-234`) đếm thời gian không bấm phím hay chuột trong khung đang hiện. Thời gian «đang bận» (`jigDangDo`) tính như có thao tác.

  Nghĩa là nguồn đếm *đã là* thời gian rảnh. Thứ đọc từ phiên chỉ là cờ bật và số phút, nên AC-369 thực chất là đổi chỗ đọc cờ, không phải đổi cách đếm.
- **Đề xuất sau khi đổi nguồn:**
  - Setup giữ cả hai trong `setup.json` (`ve_thap`, `idle_min`). Lần đầu đọc thì lấy `ve_thap` cũ từ `phien-prod.json` nếu có, rồi không đọc tệp đó nữa.
  - Setup khai `GET /setup/nghi` → `{"ve_thap": bool, "nghi_phut": int}` (tiền tố của Setup, phạm vi `mac_get`). `ui/chung.js` (vo, AC-369) đọc route này thay cho `/phien-prod`.
  - Sửa câu của công tắc (`setup.js:314`) từ «Leaves PROD and signs out…» thành «Leaves PROD after the time below without activity.» Câu cũ đã lệch từ trước, vì không có đăng xuất.
- **Mặc định:** Authority chốt «giữ». Prototype (`prototype.html` phần Khung) viết như một hành vi luôn có. Đề xuất: **bật khi người dùng chưa từng lưu**, giữ nguyên lựa chọn đã lưu. Lý do: phiên PROD 1 giờ vốn là lưới an toàn khi bỏ máy ở PROD, nay bị bỏ. Cần Authority chốt (Q-1).
- Lệch nhỏ: prototype ghi «switches back to UAT», mã thì về env đầu tiên không phải PROD trong `envDs()`, thường là env thấp nhất (SIT). Giữ «lowest env» như chữ hiện tại.

## 6. Test đỏ hay mồ côi (AC-387), falsifier cần sửa
### Test của Setup sẽ đỏ hay phải viết lại
- `man/setup/tests/setup_cau.py`:
  - `:31` (import prod_session), `:217-231` (`prod_session.IDLE_MIN`, `idle_return`, `view()["nghi_phut"]`): chuyển sang khoá `setup.json` và `/setup/nghi`.
  - `:70` (khoá của `/setup/m`): thêm `prod_access`.
  - Thêm test AC-364 (4 nguồn giả: Jenkins 401, Argo 200, sts rc≠0, Keycloak thiếu cấu hình → đúng 1 ✓, đúng `ly_do`, timeout 10 s, cache 60 s và xoá cache khi lưu token) và test AC-385.
- `man/setup/tests/setup_midnight.test.cjs`:
  - Xoá: `:340` (argoSess), `:460-487` (Sign in to PROD).
  - Viết lại: `:620` (`moO('c-prod')` → hộp PROD access); `:750`, `:765-770` (nút `data-prod` theo `hasProd`: chuyển sang hộp ghi «No PROD env»).
  - Thêm test cuộn tới `#setup/prod-jenkins`.
- `man/setup/tests/setup_dom.cjs:52`, `trang_thai.cjs:43`: dữ liệu giả `prod` (phiên) đổi sang `prod_access`.
- `man/setup/tests/setup_proto.test.cjs`: đo 1:1 với prototype chính. Hộp PROD access không có trong prototype chính, nên phải thêm miễn trừ (M-ST mới trong `tests/proto/mien_tru.json`) hoặc cập nhật prototype.
- `tests/cai_dat.py:1296` nằm trong `man/setup/tests/TESTS` nhưng kiểm `sm_add_missing` của Secrets. Hành vi do AC-382 (jig-svc-secret) quyết: field bí mật PROD không chép, thay cho «cần phiên». Đề xuất: Secrets đưa nội dung khẳng định mới, Setup sửa dòng, hoặc tách đoạn này sang test của Secrets.
### Mồ côi (chu.py báo MỒ CÔI), đề xuất giao
- `tests/prod_session.py`: xoá ở AC-363 (Setup).
- `tests/bo_vai.py:50-71` (danh sách `tests/LOI`): đoạn phiên xoá ở AC-363 (Setup sửa), phần còn lại của FR-173 giữ.
- `tests/xac_nhan.py` (`tests/LOI`): giữ, không đỏ.
- `tests/pham_vi.py:453-457`: lõi (bước 6).
- Còn lại theo màn mà test kiểm (đề xuất cho Q-2): `tests/phien_prod.test.cjs`, `ws_nap.cjs`, `ws_trang.test.cjs:91`, `:289`, `e2e_pp_toast_wk.sh`, `e2e_prod_wk.*`, `e2e_dong_phien*`, `gop_jenkins.test.cjs:95` thuộc vo. `argo_xoa.py:224`, `argo_sync.py:204`, `jk_argo_loi.py:64` thuộc Argo. `sm_prod.py`, `e2e_secret.sh`, `e2e_vai_wk.sh:61` thuộc Secrets. `e2e_cho_midnight_wk.sh` thuộc Waiting. `e2e_yc_wk.sh`, `wk_yc_gia.js`, `e2e_prod_kho.py`, `e2e_prod_cau.sh` thuộc lõi hoặc vo.
### PRD liệt kê thiếu (AC-387)
Các tệp sau có `prod_session`, `phien-prod` hay `can_phien_prod` nhưng PRD không nêu:
- `man/argo/tests/argo_cau_midnight.py` (16 chỗ), `man/argo/tests/argo_lo.test.cjs` (12), `tests/argo_xoa.py`, `tests/argo_sync.py`, `tests/jk_argo_loi.py`;
- `man/secret/tests/sm_do.test.cjs` (9), `e2e_sm_hold_wk.sh` (6), `sm_trang.test.cjs:67`;
- `man/cho/tests/cho_duyet.py:230-234`, `man/api/tests/api_cau.py:121`;
- `man/setup/tests/*` (8 chỗ);
- `tests/e2e_yc_wk.sh` (12), `tests/pham_vi.py`, `tests/e2e_vai_wk.sh`, `tests/e2e_cho_midnight_wk.sh`, `tests/e2e_secret.sh`, `tests/gop_jenkins.test.cjs`, `tests/wk_yc_gia.js`.
### Falsifier cần sửa
- **AC-387:** `rg can_phien_prod tests/ man/*/tests/` quá hẹp, vì phần lớn chỗ dùng là `prod_session.` hay `/phien-prod`. Đổi thành `rg 'can_phien_prod|prod_session|phien-prod|PROD_WRITE|gate_cluster|Sign in to PROD' cau/ man/ ui/ nguon/ tests/ shell.html argo_token.py argo_sso.py` phải rỗng.
- **AC-363:** thêm `rg 'prod_session' --glob '!docs/**' --glob '!CHANGELOG.md'` rỗng. Câu «ghi PREPROD không còn hỏi mã thì sai» sai với hiện trạng: PREPROD chỉ đòi gõ env, không hỏi mã (`confirm.py:49-56`), trừ đường `"always"` (Jenkins, Waiting). Đổi thành «Jenkins hay Waiting ở PREPROD không còn hỏi mã, hoặc ghi PREPROD không còn đòi gõ PREPROD, thì sai».
- **AC-385:** «Gửi API PROD chỉ gõ PROD không mã mà đi qua thì sai» xung đột với D-15 (mã nhớ 15 phút) và Touch ID (Touch ID qua = cầu nhớ mã, rồi gửi `ma_xn` rỗng). Đổi thành «… không mã **và cầu không đang nhớ mã** mà đi qua thì sai; PREPROD đòi mã thì sai; ô `needs_code` nào khác `/api/*`×PROD đổi giá trị thì sai».
- **AC-364:** thêm ca «workspace không có PROD → 4 dòng `khong_dung`, không gọi phép kiểm nào», «hai GET liền nhau chỉ chạy một `sts`», «lưu token Jenkins PROD → dòng Jenkins kiểm lại ngay».
- **AC-367 (vo):** «cùng nguồn» nghĩa là gọi `cau/prod_access.view()`. Falsifier: Connections tự gọi `setup_check("jenkins_prod")` hay `sts` riêng thì sai.

## 7. Câu hỏi
- **Q-1:** Về env thấp mặc định **bật** (đề xuất) hay tắt, khi người dùng chưa lưu lần nào? Lựa chọn đã lưu thì giữ.
- **Q-3:** API PROD có chấp nhận mã nhớ 15 phút và Touch ID không? Đề xuất có, giống Jenkins PROD; nếu không thì Touch ID không dùng được ở API PROD. PREPROD của API giữ chỉ gõ env?
- **Q-4:** Dòng Keycloak PROD sửa ở đâu? Setup hiện không có giao diện cho `~/.config/fa-cau/api.json`. Đề xuất: «Edit login» mở màn API ở chỗ sửa đăng nhập (jig-svc-api cho đích), không dựng form ở Setup.
- **Q-5:** Hộp đặt ở đầu tab Connections (đề xuất) hay ở Security, chỗ khối Production cũ?
- **Q-6:** `khong_dung` hay `thieu` khi Setup › General chưa có địa chỉ Jenkins hay Argo PROD mà Project có PROD? Đề xuất: `thieu`, lý do «No Jenkins PROD address. Set it in General.», nút sửa trỏ General. `khong_dung` chỉ dùng khi workspace không có PROD.
- **Q-7 (lead):** Sửa `.shield/chu.toml`: thêm `cau/prod_access.py` cho jig-svc-setup, bỏ `cau/prod_session.py` khi xoá; thêm `nguon/api/**` cho jig-svc-api nếu chọn đường đó.

## 8. Phụ thuộc chủ khác (phần Setup chờ)
- AC-364 chờ: AC-370 (Jenkins), AC-376 (Argo), AC-379 + AC-355 (Secrets: `sts`, Sign in AWS), AC-384 (API: Keycloak), và lead sửa `chu.toml`.
- AC-363 chờ: AC-362 phần 1 và 2 (lõi), AC-365, AC-367, AC-369 (vo), AC-372, AC-375, AC-378, AC-383, AC-384 (bỏ mọi lời gọi `gate`).
- AC-385 không chờ ai. AC-386 (API) chờ AC-385.
- Không cần thứ gì ngoài `docs/stack.md`: chỉ dùng Python stdlib (`concurrent.futures`, `contextvars`) và JS sẵn có.

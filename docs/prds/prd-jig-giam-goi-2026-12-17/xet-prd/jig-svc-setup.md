# XÉT PRD giảm gọi — jig-svc-setup (Setup / Keychain) — 2026-12-17

PRD: `../prd.md` §4.6, §5.6, §6 B-9, D-126, D-127. AC gốc: `../../prd-jig-tang-toc-2026-12-10/prd.md:43,47` (D-111 ở `:18`), plan: `../../prd-jig-tang-toc-2026-12-10/plan/jig-svc-setup.md`.
Chỉ đọc mã, không sửa. Nhánh `release/2.4.4` (02c6c6e). Số «ĐO» lấy trên .203: `security` giả có log (`tests/fake_security.py`), đủ 5 token, harness như `man/setup/tests/setup_cho.py`.

## 1. Đối chiếu AC-502/503 với mã hiện tại

### 1.1 Trạng thái: chưa có dòng nào vào mã, falsifier còn đỏ
- `keychain.py` (177 dòng) chưa có `TTL`, `info`, `forget`, `_con`. `get` (`keychain.py:107-118`) luôn gọi `security`; `has` (`:121-126`) gọi `get`.
- ĐO hôm nay (trước = giống bảng của plan 12-10):

| Đường | lần `security` |
|---|---|
| `GET /setup/m` (ấm, lần 2) | 9 |
| `midnight.units()` | 6 |
| `cai_dat.status()` | 3 |
| `login.argo_view()` | 1 |
| con chỉ `to_chuc.export_env()` | 4 |
| con Argo nonprod (`export_env` + `status` + `scope`) | 6 |
| con Argo prod | 6 |

  Falsifier AC-502 («/setup/m lạnh > 5 hoặc ấm > 0») và AC-503 («Argo nonprod > 4, prod > 5») đều đỏ trên mã hiện tại.

### 1.2 AC-365 đã vào: phụ thuộc thoả
`midnight.py` đã mang khối AC-365: `_pa_row` (`man/setup/cau/midnight.py:159-164`), `_pa_check` (`:167-173`), `check` qua prod_access (`:300-303`), `view` trả `prod_access` (`:776`). Không còn phiên PROD. AC-502 làm được ngay.

### 1.3 Tệp:dòng của plan 12-10: lệch, phải dò lại theo tên hàm
| Plan 12-10 ghi | Hiện tại |
|---|---|
| `keychain.py:107-118` get, `:121-126` has, `:129-146` put, `:149-160` delete, `:163-177` export_env | Đúng y. |
| `cai_dat.py:70-72` has_token | Đúng. |
| `cai_dat.py:159-167` migrate_argo_file | `cai_dat.py:159-166` (lõi ở `_move_argo_file` `:169-189`). |
| `cai_dat.py:412` khoá `chuyen` | `cai_dat.py:412` (trong `status` `:406-412`). Đúng. |
| `midnight.py:128-150` `_argo_left`, `_expired` | `:176-182`, `:189-198`. |
| `midnight.py:172-179` Argo np trong `units` | `:222-231`. |
| `midnight.py:184-194` Argo prod trong `units` | `:232-246`. Có thêm nhánh `_pa_row("argo", …)` `:243-245` dùng `left`. |
| `midnight.py:267-283` check_all | `:319-337`. |
| `midnight.py:714` view gọi `cai_dat.status()` lần hai | `:781`. |
| `midnight.py:223-244` `_check_argo` | `:273-294`. |

### 1.4 Lỗ trong plan 12-10: falsifier «/setup/m ấm = 0» sẽ đỏ dù Setup làm đủ phần mình
`units()` gọi `login.argo_view()` (`midnight.py:223`). Hàm này gọi `argo_status()` (`nguon/argo/login.py:48`), tức `argo_token.read_token` → `keychain.get` thật (`argo_token.py:49`). Theo §0 của plan, `get` luôn đọc `security`. ĐO: `argo_view` = 1 lần mỗi `/setup/m`.
- Hệ quả: chỉ làm phần Setup thì `/setup/m` lạnh = 6 (> 5), ấm = 1 (> 0). Receipt `keychain_dem.py` ca 1, 2 đỏ cho tới khi Argo làm phần của nó.
- Cách gỡ, trong phần Setup, không chạm `login.py`: `units()` chỉ dùng `dang`, `bao`, `nhac`, `kieu`, `cach` của `argo_view` (`midnight.py:229`). `waiting()` (`midnight.py:266-268`) đã dựng đúng năm khoá đó từ `login.argo_app_state()`, `login.argo_lock`, `login.argo_reports`, không đọc Keychain. Tách một hàm `_argo_np_wait()` dùng chung cho `units` và `waiting`. Kết quả: lạnh 5, ấm 0.
- Đây phải là một dòng «Tệp:dòng» bổ sung cho AC-502 (plan 12-10 không có).

### 1.5 D-126: AC-503 bước 1 không đem lại gì cho Secrets S8
`_con` chỉ bỏ lần đọc **thứ hai** của cùng một tên trong một con. `doi_chieu_env.py:27` gọi `export_env` một lần, đọc 4 tên, chỉ dùng `GITLAB_PAT`; không đọc lại tên nào. Vậy sau AC-503 bước 1: con Compare with code vẫn 4 lần (ĐO «con chỉ export_env» = 4, plan 12-10 «Kết quả mong đợi» cũng ghi 4 → 4).
- Argo A6 thì được: con nonprod 6 → 4, prod 6 → 5.
- Ghi đúng vào D-126: «S8 phần Keychain không có lợi ở đợt này. Lợi chỉ đến từ AC-503 bước 2 (`security -i` gom một lần, chờ đo trên Mac, Q1-2 12-10)». Không thì AC-711 (đo) sẽ thiếu cặp số cho S8, hoặc báo lợi không có thật.

## 2. Mọi bên gọi `keychain` / `export_env`, và đệm 20 s / `_con` có làm vỡ không

### 2.1 Trong cầu (chịu đệm 20 s của AC-502)
| Bên gọi | tệp:dòng | Đọc gì | Sau AC-502 | Rủi ro |
|---|---|---|---|---|
| `cai_dat.has_token` | `cai_dat.py:70-72` | `keychain.has` | đệm | Không, ngoài B-9. |
| `cai_dat.status` → Setup cũ, Connections, midnight | `cai_dat.py:409`; `cau/connections.py:134`; `man/setup/cau/setup.py:21`; `midnight.py:207,315,321,781` | 3× `has` | đệm | Không. |
| `cai_dat.migrate_tokens` (lúc cầu mở) | `cai_dat.py:143`; `cau/main.py:38` | `has` rồi **xoá dòng devops.env** | đệm | **Có (E-K4 mới)**: quyết định phá huỷ dựa trên cờ đệm. Lúc mở cầu đệm rỗng nên hôm nay an toàn; `tests/keychain.py:113-119` gọi lại sau khi xoá DB từ ngoài thì `has` trả True cũ → bỏ dòng devops.env mà không chuyển. Phải đọc thật (`get`), không qua đệm. |
| `midnight.units` Argo np | `midnight.py:222-231` | `argo_token.status` + `read_token` khi hết hạn | `info` | Giữ nghĩa cũ: `token` = có value **và** giải được exp (`argo_token.py:66-70`). `info` trả `co: True, exp: None` (value không phải JWT) phải ra `token: False`. |
| `midnight.units` Argo prod | `midnight.py:233-246` | `keychain.get` | `info` | `co: True, exp: None` phải ra `token: True, ok: False, err «Token expired. Sign in again.»`, giống `_argo_left` = 0 và `_expired` = "" hiện nay. Nhánh `_pa_row` `:243` dùng `left` lấy từ exp đệm. |
| `midnight.units` qua `login.argo_view` | `midnight.py:223` | `argo_token.status` (get thật) | xem §1.4 | Đổi sang `_argo_np_wait()`. |
| `midnight._check_argo` | `midnight.py:277,280` | value (gọi userinfo) | giữ `get`/`read_token` | Không; chỉ khi bấm Check / check_all. |
| `midnight.check_all` | `midnight.py:321,326` | `status`, `argo_token.status` | `forget()` đầu hàm khi `not stale_only` | Mở Setup (`stale_only`) dùng đệm. Đúng FR-209. |
| `midnight.save_token` → `setup.setup_token` → `cai_dat.save_token` → `keychain.put` | `midnight.py:344,353`; `setup.py:39`; `cai_dat.py:128` | ghi | `put` tự `forget` | Không. |
| `midnight._keep_argo_prod` (dán token, Sign in Argo PROD) | `midnight.py:381` | `put` trong cầu | `put` tự `forget` | Không: `argo_sso.py` chế độ prod chỉ in token ra ống (`argo_sso.py:90-93`), cầu tự ghi. |
| `midnight.forget` (Forget) | `midnight.py:461` | `delete` | `delete` tự `forget` | Không. |
| `setup.setup_argo` (dán token; app Mac gửi token qua `POST /cai-dat/argo`) | `setup.py:48-62`; `app/main.swift:892`; route `man/setup/cau/__init__.py:51` | `argo_sso.save` → `put` **trong cầu** | `put` tự `forget` | Không. Vì vậy `login.py:77-78` («xong» của app) **không** cần `forget`: token đã vào bằng `put` trong cầu trước đó. |
| Đăng nhập Argo nonprod qua `argo_sso.py` (con) | `nguon/argo/login.py:87,96`; `argo_sso.py:94-97` | con `put` Keychain, xoá tệp | cầu không biết | **Có (E-K1)**: tệp đã xoá nên `_move_argo_file` không `put`, không `forget`. Phải `forget("ARGO_NONPROD_TOKEN")` **vô điều kiện** đầu `cai_dat.migrate_argo_file` (`cai_dat.py:159`), như plan. Chỉ chạy khi `rc == 0` (`login.py:95`): con bị huỷ hay hết giờ sau khi đã `put` thì đệm cũ ≤ 20 s (E-K1b). |
| Đăng nhập Argo nonprod qua `argo_login.cjs` (con, ghi tệp) | `login.py:87,96` | cầu `put` trong `_move_argo_file` | `put` tự `forget` | Không. |
| Màn Argo, Connections dòng Argo, prod_access Argo | `cau/connections.py:90`; `nguon/argo/cum.py:28`; `login.py:48` | `argo_token.status` → `get` thật | **Không đổi** tới khi Argo làm phần Argo (dùng `info`) | Không vỡ; chỉ chưa nhanh. |
| Touch ID, mã xác nhận | `cau/codes.py`, `cau/confirm.py`, `app/main.swift` (LAContext) | không dùng `keychain.py` | — | Không chạm. |
| AWS (SSO, công cụ) | `cai_dat.status` phần aws | không qua Keychain | — | Không chạm; đệm chỉ bọc `has`. |
| prod_access Jenkins | `nguon/jenkins/client.py:128` (con GET /me) | con đọc qua `export_env` | xem 2.2 | Đệm prod_access 60 s/15 s riêng, không đổi. |

### 2.2 Trong tiến trình con (chịu `_con` của AC-503)
| Con | tệp:dòng | Sau AC-503 b1 | Rủi ro |
|---|---|---|---|
| `jenkins_cfm.py` | `jenkins_cfm.py:21` | 4 → 4 | Có, nếu AC-690/691 thêm luồng trong con: xem E-K6. |
| `argo_token.py` (mọi lệnh trừ `san-sang`) | `argo_token.py:926`; `read_token` `:37-56`; `scope` `:59-66` | np 6 → 4, prod 6 → 5 | `ARGO_PROD_TOKEN` vẫn không vào `os.environ` sau `export_env` (D-18); chỉ vào khi `scope("prod")` tự đặt, như cũ. |
| `argo_token.py san-sang` (C-PROD-1 Argo) | `argo_token.py:923-925` | không đổi (chạy trước `export_env`, `_con` tắt) | Không. |
| `doi_chieu_env.py` | `doi_chieu_env.py:27` | 4 → 4 | Xem §1.5. |
| `quet_kha_nang.py` | `quet_kha_nang.py:271` | 4 → 4 | Không. |
| `connections.setup_check` (M-ST16: thử token chưa lưu bằng biến đặt sẵn) | `cau/connections.py:198` | tên có biến đặt sẵn bị `export_env` bỏ qua, không vào `_con` | Không, với điều kiện giữ luật plan: tên bỏ qua **không** ghi `_con`. Nếu ghi value Keychain vào `_con` cho tên đó thì `get` trong con trả token cũ, khác biến đang thử. |
| `argo_sso.py` nonprod (con, `put`) | `argo_sso.py:96` | `put` phải `_con.pop` | Không gọi `export_env` nên `_con` tắt; vô hại. |

### 2.3 Test của chủ khác chạm `keychain`
- `man/ssh/tests/ssh_gitlab_login.py:1689-1699` (jig-svc-ssh) gài gián điệp lên `_run, get, has, put, delete, export_env, available, binary, test_store` để khẳng định SSH **không** gọi Keychain. Sau AC-502, đường `has` → `info` → đọc thật vẫn qua `_run` (bị bắt), **nhưng** trúng đệm thì không qua `_run` → test xanh giả. Đề nghị chủ SSH thêm `info`, `forget` vào danh sách và gọi `keychain.forget()` trước ca. Không chặn AC-502.
- `man/cho/tests/cho_duyet.py:27`, `man/git/tests/gia_gitlab.py:111`, `man/jenkins/tests/{moi_truong,waiting_cum,jenkins_prod_tu_choi,jenkins_bang_song_song}.py`: chỉ đặt `security` giả, ghi token qua API (`put`) hoặc trước lần đọc đầu. Quét `add-generic-password|delete-generic-password|keychain.put|keychain.delete` trong `tests/`, `man/`: chỉ `tests/keychain.py:113` xoá DB từ ngoài. `tests/cai_dat.py:421`, `tests/cum_prod.py:143` đi qua `delete` (tự `forget`).
- e2e ghi `keychain-thu.json` từ ngoài cầu: `tests/e2e_argo_midnight_wk.sh:34`, `tests/e2e_chuyen_wk.sh:52`, `tests/e2e_cai_dat.sh:36`, `tests/e2e_capnhat_mang.sh:138`. An toàn **chỉ khi** kho thử (`keychain.test_store()`, `keychain.py:39-44`) không đệm, như plan §0. Phải thành một ca test (plan ca 10), vì nếu ai đó «tối ưu» đệm luôn kho thử thì bốn e2e trên đỏ trên Mac, không đỏ ở .203.

## 3. Edge case còn thiếu (đề nghị thêm vào §5.6)

- **E-K1 sửa chữ:** tham chiếu đúng là `nguon/argo/login.py:96` (`cai_dat.migrate_argo_file`, con `argo_sso.py` đã ghi Keychain ở `argo_sso.py:96`). `login.py:78` là «xong» của app: token đến qua `POST /cai-dat/argo` → `put` trong cầu, đã tự bỏ đệm. `login.py:99` là `runner.delete_buffer`, không liên quan Keychain. Không cần sửa `login.py` (chủ Argo); `forget` đặt ở `cai_dat.migrate_argo_file` (Setup).
  - Falsifier: con giả `put` jwt mới rồi thoát 0, `/setup/m` ngay sau còn `exp` cũ.
- **E-K1b (mới):** con `argo_sso.py` đã `put` rồi bị huỷ hay hết giờ (`rc ≠ 0`, `login.py:91-95`): đệm cũ tối đa 20 s. Chấp nhận như B-9, ghi vào B-9.
- **E-K3 làm rõ:** «không đệm lỗi» có hai nửa:
  - (a) đọc lỗi không ghi đệm (plan đã có);
  - (b) đọc lỗi sau khi quá TTL thì **bỏ** mục cũ và trả `co: False`, không trả cờ cũ. Hôm nay `tests/keychain.py:133-134` (DENY=all) khẳng định `has_token` vẫn True nhờ đường tệp `_env_tokens`, nên không vỡ, nhưng phải có ca riêng.
  - Trong TTL, Keychain vừa khoá mà cờ còn «có» thì vẫn hiện «có» tới 20 s. Đây là cùng loại B-9, ghi vào B-9.
- **E-K3b (mới), đồng hồ khi máy ngủ:** đệm tính bằng `time.monotonic()`. Trên macOS đồng hồ này có thể **không chạy** lúc máy ngủ, nên mục ghi 5 s trước khi ngủ còn «tươi» 15 s sau khi dậy, đúng lúc Keychain đang khoá. Phải kiểm trên Mac. Nếu đúng vậy thì dùng `time.time()` kèm chặn lùi (`luc > now` thì coi như hết hạn).
  - Falsifier: giả lập đồng hồ đứng (gán `keychain._now`), mục cũ quá 20 s đồng hồ tường mà vẫn trúng.
- **E-K4 (mới), quyết định phá huỷ không dùng đệm:** `cai_dat.migrate_tokens` (`cai_dat.py:143`) quyết định xoá dòng token trong devops.env theo `keychain.has`. Phải đọc thật (`keychain.get`, hoặc `info(name, fresh=True)`).
  - Falsifier: đệm «có», DB rỗng, `migrate_tokens` mà dòng devops.env bị xoá khi chưa `put`.
- **E-K5 (mới), đọc chen giữa ghi:** cầu nhiều luồng (`check_all` pool 5 luồng `midnight.py:330`, HTTP đa luồng). Luồng A đọc `security` (giá trị cũ), luồng B `put` + `forget`, A ghi đệm **sau** B: cờ hoặc exp cũ sống 20 s. Plan chỉ chặn ở `delete` (forget trước và sau). Cần bộ đếm thế hệ: `forget` tăng thế hệ của tên; `_nho` chỉ ghi khi thế hệ lúc bắt đầu đọc còn khớp.
  - Falsifier: `security` giả chậm 0,3 s, luồng A `info` lạnh; giữa chừng B `put` jwt mới; sau khi cả hai xong `info` trả exp cũ.
- **E-K6 (mới), `_con` khi con có nhiều luồng:** AC-690/691 (Jenkins) và AC-708/710 (Argo) đưa luồng vào trong một con. Hai luồng cùng `get` một tên lần đầu thì đều đọc `security` (vỡ E-K2 «tối đa một lần»).
  - Cách: `_con` đọc dưới khoá theo tên.
  - Hoặc dễ hơn: mọi tên cần dùng đã vào `_con` từ `export_env` (chạy trước khi mở pool). Chỉ `ARGO_PROD_TOKEN` (NO_EXPORT) đọc muộn, nên phải đọc trước khi mở pool hoặc qua khoá.
  - Falsifier: con mở 6 luồng cùng `read_token("prod")`, log `security` có > 1 dòng `-a ARGO_PROD_TOKEN`.
- **E-K7 (mới), `info` khi value không phải JWT:** xem bảng 2.1. Argo np `co ∧ exp=None` → `token: False`; Argo prod → `token: True, ok: False`, câu «Token expired. Sign in again.». Hai nghĩa khác nhau, đều là hành vi hiện nay.
  - Falsifier: ghi `ARGO_*` = chuỗi không JWT, `/setup/m` khác bản cũ ở `conn.argo.np` hay `conn.argo.prod`.
- **E-K8 (mới), kho thử không đệm:** xem 2.3. Ca test: ghi `keychain-thu.json` từ ngoài, `has` thấy ngay.
- **E-K2 giữ**, thêm: tên có biến đặt sẵn (M-ST16) không vào `_con`, và `get` trong con cho tên đó vẫn đọc Keychain như cũ (xem 2.2).
- **E-0.12 (bên dùng chung):** PRD ghi `keychain.export_env` đổi hành vi với «mọi màn». Thực tế AC-503 bước 1 **không đổi** đầu ra của `export_env` (cùng biến, cùng thứ tự, cùng luật thắng). Bên cần chạy lại test: Argo (`argo_token`), Jenkins (`jenkins_cfm`), Secrets (`doi_chieu_env`), SSH (2.3). Gồm `tests/to_chuc.py:169-173`, `tests/keychain.py:90-92`.

## 4. Thay đổi hành vi chưa ghi ở §6
B-9 hiện chỉ nói «token xoá ngoài Jig hiện "có" tới 20 s». Thiếu các ý sau (cùng gốc D-111, đề nghị gộp vào B-9 hoặc thêm B-9b):
1. **Token thêm hay thay ngoài Jig** (Keychain Access, `security` tay, jig-fork cùng dịch vụ) hiện «không có» hoặc exp cũ tới 20 s. Đây là chiều ngược của B-9.
2. **Keychain vừa khoá** (ngủ dậy, khoá màn hình) mà cờ còn trong TTL: Setup và Connections hiện «có/Connected» tới 20 s, trong khi con skill sẽ báo Keychain khoá. Hôm nay hiện «không có» ngay. Máy ngủ có thể kéo dài hơn 20 s đồng hồ tường (E-K3b).
3. **Đăng nhập Argo bị huỷ hay hết giờ sau khi con đã ghi** (E-K1b): Setup thấy token mới chậm tới 20 s.
4. **Không đổi** (ghi rõ để khỏi hỏi): Forget, Test and save, dán token Argo, Sign in Argo (nonprod qua `argo_sso` và `argo_login.cjs`, PROD, app Mac), Check everything đều thấy trạng thái mới **ngay**. Màn Argo, dòng Argo ở Connections, prod_access Argo chưa đổi gì cho tới phần Argo của AC-502.
5. AC-503 bước 1: không đổi gì người dùng thấy.

## 5. Chủ khác, lõi, stack
- **Lõi (jig-svc-loi):** không. `cau/main.py:38` (`migrate_tokens`) chỉ gọi, không sửa. `jig_cfg.move_line` chỉ nhập (thay `cai_dat.status()` ở `midnight.py:781`).
- **jig-svc-argo:** phần Argo của AC-502 (`argo_token.status` dùng `keychain.info`, xem plan 12-10 §0) để màn Argo, Connections và prod_access Argo hưởng đệm. Không còn là điều kiện cho receipt Setup nếu nhận cách gỡ §1.4. `login.py` không cần sửa (E-K1 sửa chữ).
- **jig-svc-ssh:** ca gián điệp `man/ssh/tests/ssh_gitlab_login.py:1690` thêm `info`, `forget` và `keychain.forget()` trước ca (2.3). Không chặn.
- **jig-svc-jenkins, jig-svc-argo** (AC-690/691/708/710): nếu thêm luồng trong con thì đọc `ARGO_PROD_TOKEN` trước khi mở pool, hoặc chờ khoá theo tên của `_con` (E-K6).
- **Lead:**
  - sửa D-126 (§1.5);
  - sửa E-K1 (tham chiếu dòng);
  - thêm E-K1b, E-K3b, E-K4 … E-K8;
  - mở rộng B-9 (§4);
  - falsifier AC-503 b1 prod là ≤ 5, không phải ≤ 4 (giữ từ plan 12-10);
  - `tests/keychain.py:113` (không chủ) cần thêm `keychain.forget()` sau `KC.unlink()`. Nếu làm E-K4 thì không cần.
- **Stack:** không đổi. Chỉ dùng stdlib (`threading`, `time`, `base64`).

## 6. Cỡ (cập nhật)
- AC-502 phần Setup: M. Thêm so với plan 12-10:
  - `_argo_np_wait` (§1.4);
  - bộ đếm thế hệ (E-K5);
  - `migrate_tokens` đọc thật (E-K4);
  - nhánh hết TTL + lỗi bỏ mục (E-K3b).
- AC-503 b1: S. Thêm khoá theo tên (E-K6).

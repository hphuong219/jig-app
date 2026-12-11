# Plan màn API (jig-svc-api): tab PROD theo nguồn (D-80) — AC-415

Đọc mã ở `feat/bo-phien-prod-2026-12-08` @ 00a0a44. Chỉ đọc. XÉT: `../xet/prod-theo-nguon-jig-svc-api.md`.
AC-387, AC-388 chưa làm lúc lập Plan; chúng sửa cùng `api.py`, `__init__.py`, `api.js` nên **số dòng dưới đây sẽ lệch** — lúc làm, dò theo tên hàm/đường ghi kèm.

Q1-gate đã chốt cho API: Keycloak «đã cấu hình» = có `kc.server` + `kc.realm.PROD` (Q-415-1); API giữ PROD đã chọn trong cùng cửa sổ (Q-415-2); Import Postman environment cho chọn đích PROD (Q-415-3).
Lead chốt: hàm chung ở `du_an` (`envs_man(co)`, AC-411) + `JIG.withProd(envs, co)` ở trang; `co` của keycloak đăng ký qua `prod_access.register(..., co=)` (AC-410).

## AC-415 — API luôn có PROD, không theo cờ Project (FR-243)

### Cầu

`man/api/cau/api.py`
- **Mới, đầu tệp (sau `env_secrets` `:25-34`): `def envs() -> list[str]: return [str(e) for e in du_an.envs_man(True)]`.** Một nguồn duy nhất cho mọi chỗ dưới. Không tự ghép `+ ["PROD"]` (để hàm của vo khử trùng khi du-an.json cũ còn `"PROD"` trong envs).
- `:41` `env_name`: `config.ENV_ORDER` → `envs()`. (Kéo theo `/api/chay/xoa` qua `env_of`.)
- `:57` `view`: `k["envs"] = envs()`.
- `:64` `api_vars`: `if env not in envs()` — hôm nay `/api/bien?env=PROD` trả rỗng khi Project không cờ.
- `:80` `api_flow`, `:86` `api_send`, `:97` `api_read`, `:106` `api_flow_read`: `list(config.ENV_ORDER)` → `envs()`.
- `:18` bỏ `config` khỏi import nếu không còn dùng (`env_secrets` dùng `config.SM_ENV` → còn dùng, giữ). `prod_session` đã bỏ ở AC-387.
- `env_secrets` `:25-34` giữ nguyên: `config.SM_ENV` luôn có `prod` (`du_an.py:91`), không theo cờ Project.

`man/api/cau/__init__.py`
- `:34` `/api/cai`, `:37` `/api/nhap`, `:38` `/api/nhap-mau`: `list(config.ENV_ORDER)` → `api.envs()`. Bỏ `config` khỏi import `:13` nếu hết dùng.
- Cuối tệp (chỗ AC-387 gọi `prod_access.register("keycloak", kc_prod.status, nen=False, quen=...)`): thêm `co=kc_prod.co` theo chữ ký AC-410.

`man/api/cau/kc_prod.py` (tạo ở AC-387)
- **Mới `co(ws: str) -> bool`:** True khi có một Project của workspace (`cau.workspaces.find(ws)["du_an"]`) mà `goi_api.config(code)["kc"]` có `server` khác rỗng **và** `realm["PROD"]` khác rỗng. Chỉ đọc `api.json` (`goi_api.read_file`), không mạng, không thread, không subprocess, không đọc tệp secret.
- `project_status` (AC-387 Plan `plan/jig-svc-api.md` mục AC-387, vế khong_dung 1): **bỏ** vế «Project không có env PROD». Giữ vế 2: `khong_dung` khi Project không có request dùng Keycloak và `kc.server`, `realm.PROD` đều rỗng. Request dùng kc mà thiếu server/realm PROD: không `khong_dung` (giữ lý do của AC-387 «Set the Keycloak realm for PROD in API settings.»), Send của request đó tắt.

`man/api/cau/goi_api.py`: **không sửa** (thuần, nhận `envs` làm tham số: `save_settings :151`, `send :384`, `run_flow :501`, `import_postman :752`, `import_env :870`, `import_sample :924`).

### Trang `man/api/trang/api.js`
- `:115` `ctxEnvs = JIG.withProd(ctx.envs || [], true)`.
- `:120` `JIG.envTabs({ envs: ctxEnvs, ... })` (thay `ctx.envs`).
- `:139` `noEnvNote` dùng `ctxEnvs` mới → không còn toast «No PROD here» khi người dùng đã chọn PROD trong cửa sổ.
- `:611` ngăn kéo Settings, `:644` hộp Import: giữ `S.C.envs.length ? S.C.envs : ctxEnvs` (cả hai nguồn đã có PROD) → ô Base URL/Variables/Realm PROD và đích Import PROD luôn có (Q-415-3).
- Không đụng `JIG_ENVS`/`JIG.env` chung ngoài lời gọi `JIG.withProd`.

### Test (receipt)
- **`man/api/tests/api_cau.py`** (tên phép thử mang `AC-415`). Project thử ClassForMe không cờ PROD (envs SIT, PT, UAT, PREPROD):
  - `:105`, `:107` sửa khẳng định `envs` thành `[..., "PREPROD", "PROD"]`; thêm phép `AC-415` «/api/trang envs có PROD ở cuối, đúng một lần».
  - `/api/cai` với `goc.PROD`, `bien.PROD`, `kc.realm.PROD` → `ok`. Rồi Save lần hai như trang gửi (đủ ô, chỉ đổi `goc.SIT`) → `bien.PROD`, `realm.PROD` còn nguyên (đọc `goi_api.config`).
  - `/api/bien?env=PROD` trả `ten` khác rỗng.
  - `/api/doc {env:"PROD"}` request đọc tới server giả (đếm `NHAN` +1), không trả «Choose an environment of this project.».
  - Project thứ hai có `"PROD"` cũ trong envs/du-an.json `"prod": true` (Project cũ): `/api/trang` envs có PROD đúng một lần.
  - `kc_prod.co(ws)`: chỉ `server` → False; `server`+`realm.PROD` → True; đặt `socket.socket` thành hàm ném lỗi trong lúc gọi → vẫn trả bình thường (không mạng).
  - `kc_prod.project_status` Project không cờ PROD, có request kc, Keycloak giả `san_sang` → không `khong_dung`.
- **`man/api/tests/api_trang.test.cjs`** (tên test mang `AC-415`):
  - `JIG_ENVS: ['SIT','UAT','PREPROD']` (không PROD): `#env-chung button` = `['SIT','UAT','PREPROD','PROD']`; ngăn kéo có `[data-realm="PROD"]`, `[data-goc="PROD"]`; hộp Import có `<option>PROD`.
  - `JIG_ENVS` cũ còn `'PROD'`: PROD xuất hiện đúng một lần.
  - sessionStorage trống, env nhớ lâu dài là PROD/không có: sau mount `JIG.env !== 'PROD'`.
  - Đã chọn PROD trong cửa sổ (`prodNho` = PROD) rồi mở API: `JIG.env === 'PROD'`, không toast «No PROD here».
  - Giữ test cũ `:39`, `:66`, `:97` (JIG_ENVS có PROD) để bắt khử trùng.
- Lệnh: `python3 tools/bien_lai.py AC-415 man/api/tests/api_cau.py man/api/tests/api_trang.test.cjs`
- Test hẹp trong vòng sửa: `python3 man/api/tests/api_cau.py`, `node --test man/api/tests/api_trang.test.cjs`, `python3 tests/cong_cu_moi.py` (không đổi; `:147` save_settings PROD ngoài envs vẫn lỗi vì goi_api nhận envs tường minh — đúng, giữ).

### Falsifier
- Project không cờ PROD: `#env-chung` màn API không có `[data-env="PROD"]`, hoặc `/api/trang` `envs` thiếu `"PROD"` thì sai.
- Project đó: `POST /api/cai` có `goc.PROD` trả lỗi, `/api/doc {env:"PROD"}` trả «Choose an environment of this project.», `/api/bien?env=PROD` trả `ten` rỗng khi `bien.PROD` có biến thì sai.
- `bien.PROD`, `kc.realm.PROD` đã lưu; Save Settings từ ngăn kéo không sửa PROD mà mất một trong hai thì sai.
- PROD hiện hai lần (Project cũ còn `"PROD"`/`"prod": true`) thì sai.
- Mở app mới (sessionStorage trống): API mở với `JIG.env === 'PROD'` thì sai. Đã chọn PROD trong cùng cửa sổ rồi chuyển sang API mà API về env khác thì sai.
- `kc_prod.co` gọi mạng/subprocess/thread, hoặc xoá `realm.PROD` mà `co` còn True thì sai.
- Jenkins/Argo/Secrets cùng Project không nguồn PROD mà có tab PROD vì API (rò vào `JIG_ENVS`/`ENV_ORDER`) thì sai.
- Request dùng Keycloak ở PROD, `project_status` khác `san_sang`: Send bật thì sai; request không đăng nhập ở PROD có base URL mà Send tắt thì sai.

### e2e (chỉ nêu, không chạy ở đây; chạy nền trên Mac lúc LÀM)
- `tests/e2e_api_midnight_wk.sh` + `tests/e2e_api_midnight_srv.py`: Project thử **bỏ** PROD khỏi env (AC-387 đã thêm PROD vào Project thử — đổi lại thành không cờ) mà ca PROD vẫn chạy: thấy tab PROD, đặt base URL PROD trong Settings, Send request đọc ở PROD tới server giả, ghi ở PROD qua hộp low+prod.
- Bộ chung sau AC-418: mở Jenkins/Argo/Secrets của cùng Project không nguồn PROD → không có tab PROD.

### Scope (units.toml)
- `scope = ["man/api/", "tests/e2e_api_midnight_wk.sh", "tests/e2e_api_midnight_srv.py"]`
- `receipt_cmd = "python3 tools/bien_lai.py AC-415 man/api/tests/api_cau.py man/api/tests/api_trang.test.cjs"`
- `after = ["AC-411", "AC-410", "AC-362", "AC-387", "AC-388"]`; AC-418 phải có `after` chứa `AC-415` (đã có ở PRD).
- `needs = ["machine"]` (e2e trên Mac).

### Dòng phạm vi lead phải thêm
- Không cần tệp ngoài phần API: `goi_api.py` không đổi, `du_an.py`/`ui/jig.js`/`cau/prod_access.py` do vo/setup đổi trong AC-411/AC-410.
- `tests/e2e_api_midnight_*` (MỒ CÔI theo chu.py) — giữ trong `scope` của AC-415 như AC-387.
- Nếu `tests/pham_vi.py` (lõi) có danh sách hàm đăng ký C-PROD-1 được phép gọi lúc `GET /setup/prod`: thêm `man.api.cau.kc_prod.co` là «chỉ đọc tệp» (không mạng). Nếu AC-410 tự kiểm `co` không mạng bằng chung một phép thì không cần.

### Cần chủ khác làm trước (cứng)
- **AC-411 (vo):**
  - `du_an.envs_man(co: bool) -> list[str]`: env thấp của Project (đã lọc `"PROD"` cũ) + `"PROD"` cuối khi `co`; không ghi vào `ENV_ORDER`/`JIG_ENVS`.
  - `JIG.withProd(envs, co)`: thêm `'PROD'` cuối, khử trùng.
  - **`ui/jig.js:607-608` (mount):** hôm nay `if (!envs.includes(JIG.env)) JIG.env = <env đầu không PROD>` chạy với `JIG_ENVS` — khi `JIG_ENVS` hết PROD, dòng này xoá PROD đã chọn trong cửa sổ trước khi màn API kịp gọi `withProd` → vỡ Q-415-2. AC-411 phải để `envTabs` (với danh sách của màn) quyết, hoặc giữ `prodNho` ở mount. Đây là điều kiện để test «giữ PROD trong cùng cửa sổ» qua được.
- **AC-410 (setup):** `prod_access.register(nguon, fn, nen=, quen=, co=)`; `dung(ws, "keycloak")` tính theo `co`, không theo Project PROD (`cau/prod_access.py:56-66`).
- **AC-362 (lõi), AC-387, AC-388 (API):** xong trước — nếu không, tab PROD luôn hiện mà mọi gọi PROD bị chặn.
- **AC-418 (vo)** không được vào trước AC-415: `save_settings` lọc theo `envs` → xoá im lặng `bien.PROD`, `realm.PROD`.

### Cỡ: M
Cầu: 1 hàm + 10 chỗ thay + `co` (~8 dòng) + bỏ một vế `khong_dung`; trang: 2 dòng; test: ~8 phép cầu, ~4 test trang; e2e đổi Project thử.
Stack: không cần gì ngoài `docs/stack.md`. Lõi: không.

# XÉT — prod-theo-nguon.md, màn API (jig-svc-api), 2026-12-11

Nền: nhánh feat/bo-phien-prod-2026-12-08 @ 00a0a44. AC-387, AC-388 (API) **chưa làm**: API hôm nay vẫn gọi `prod_session.gate`.

## 1. Hôm nay API lấy env/PROD từ đâu

Hai nơi, cả hai đều theo env của Project (cờ `"prod"` du-an.json):

- **Trang.** `ui/jig.js:606` dựng `ctx.envs` từ `window.JIG_ENVS` (env của Project); `man/api/trang/api.js:115` giữ `ctxEnvs`, `:120` đưa `ctx.envs` cho `JIG.envTabs`. Ngăn kéo Settings (`:611`) và hộp Import (`:644`) dùng `S.C.envs` (từ cầu), rỗng thì `ctxEnvs`.
- **Cầu.** `man/api/cau/api.py:57` `view()` trả `envs = config.ENV_ORDER` (env của Project, `du_an.py:199`, PROD có khi `"prod": true`, `du_an.py:260`, `:287`). Cũng `config.ENV_ORDER` ở `api.py:44` (`env_name`), `:65` (`api_vars`), `:79`, `:85`, `:98`, `:106` (gửi, luồng), và `man/api/cau/__init__.py:35` (`/api/cai`), `:38` (`/api/nhap`), `:39` (`/api/nhap-mau`).
- `goi_api.py` thuần, nhận `envs` làm tham số: `send` `:391`, `run_flow` `:510` từ chối env ngoài danh sách («Choose an environment of this project.»); `import_env` `:872`; `import_sample` `:959`.
- Tệp secret PROD cho `{{dich-vu.TRUONG}}`: `api.py:25-34` đọc `resources/<tag>/prod/aws_secrets_prod.json`, điều kiện `config.SM_ENV` — `du_an.py:91` luôn có `"prod"`, nên phần này **không** phụ thuộc cờ Project.
- Chặn PROD hôm nay: `api.py:94`, `:103` `prod_session.gate` (đọc ở PROD đòi phiên PROD). AC-387 bỏ hai chỗ này.

**Hệ quả nếu chỉ AC-411/AC-418 bỏ PROD khỏi env Project mà API không đổi:** tab PROD biến mất; và nguy hiểm hơn, `goi_api.save_settings` (`goi_api.py:159-179`, ghi đè `:195`) **xoá im lặng** `bien.PROD` và `kc.realm.PROD` đã lưu ở lần Save Settings kế tiếp (lọc theo `envs`), còn `goc.PROD` thì làm Save trả lỗi «PROD is not an environment of this project.». Nên AC-415 phải thay toàn bộ `config.ENV_ORDER` ở màn API bằng một danh sách riêng của API, cùng lượt với (hoặc trước) AC-418.

## 2. Luôn hiện PROD thì gọi PROD cần gì, thiếu thì hiện gì

| Cần | Thiếu thì hôm nay | Đề xuất |
|---|---|---|
| Base URL PROD (`goc.PROD`, Settings) | Dòng resolved «No base URL for PROD. Set it in Settings.» (`api.js:262-263`, chữ Settings mở ngăn kéo); bấm Send thì cầu trả «Set the base URL for PROD in API settings.» (`goi_api.py:395-396`), không gửi gì | Giữ nguyên — là luật chung mọi env, không phải `prodGate`. Không tắt Send (đồng nhất với SIT/UAT thiếu URL) |
| Keycloak PROD (server/client một bộ/Project + `realm.PROD`, user/pass thường là `{{svc.FIELD}}` từ tệp secret PROD đã Fetch) | — (sau AC-387) | Theo Q-C đã chốt: chỉ request/luồng **dùng Keycloak** tắt Send/Run flow kèm lý do C-PROD-1 + Open Setup; request không đăng nhập gửi được |
| Token/secret PROD (tệp secret Fetch ở Secrets) | `{{…}}` không thay được → lỗi của cầu ở callout Response | AC-387 đã có mã `thieu_token`, lý do «Fetch the PROD secret file in Secrets.» |
| Xác nhận ghi | — (sau AC-388) | `low+prod`: gõ «PROD» + mã/Touch ID; luồng liệt kê bước |

**Send có khoá theo `prodGate` không:** không khoá toàn màn. API không có nút ghi «của nguồn» như Jenkins/Argo; `prodGate` chỉ áp cho request/luồng dùng Keycloak (đã hứa với jig-svc-vo ở AC-369: API không có `quyen`). Đây đúng Q-C (AC-387), AC-415 không đổi.

**Mở màn không tự chọn PROD (D-71):** `ui/jig.js:607-608` lấy `envNho()` (`ui/chung.js:41`): env lưu lâu dài không bao giờ là PROD (`laProdEnv → null`), PROD chỉ nhớ trong `sessionStorage` của cửa sổ (`prodNho`, `chung.js:39`) khi người dùng đã chọn PROD trong cửa sổ đó. `JIG.envTabs` (`ui/jig.js:212`) env lạ thì lấy env đầu không phải PROD. Nên: mở app/cửa sổ mới → API không ở PROD; chuyển màn trong cùng cửa sổ đã chọn PROD → API giữ PROD (như hôm nay với Project có PROD). Xem Q-415-2.

## 3. AC-415 đề xuất (thay bản nháp)

**AC-415 (jig-svc-api, FR-243).** API có PROD cuối thanh env với mọi Project, không phụ thuộc cờ PROD của Project:
- trang: thêm PROD qua hàm chung của AC-411 (cờ «luôn»), không tự ghép mảng;
- cầu: một hàm `api.envs()` = env của Project bỏ PROD + `["PROD"]`; thay mọi `config.ENV_ORDER` của `man/api/cau/api.py` và `man/api/cau/__init__.py` (view, bien, cai, nhap, nhap-mau, gui, doc, luong, luong/doc, chay/xoa);
- dữ liệu PROD đã lưu (goc/bien/realm PROD) giữ nguyên qua Save Settings;
- phép kiểm Keycloak PROD (AC-387 `project_status`) không còn trả `khong_dung` vì «Project không có PROD»; chỉ `khong_dung` khi Project không dùng Keycloak và `kc.server`, `realm.PROD` rỗng;
- mở app không chọn PROD (D-71).

Falsifier:
- Project không có cờ PROD (du-an.json không `"prod"`): không có `[data-env="PROD"]` ở `#env-chung` màn API thì sai; `/api/trang` `envs` thiếu `"PROD"` thì sai.
- Project đó: `POST /api/cai` với `goc.PROD` trả lỗi, hoặc `/api/doc {env:"PROD"}` trả «Choose an environment of this project.» thì sai.
- Project có `bien.PROD`, `kc.realm.PROD` đã lưu; Save Settings từ ngăn kéo (không sửa PROD) làm mất một trong hai thì sai.
- `/api/bien?env=PROD` trả `ten` rỗng khi `bien.PROD` có biến thì sai.
- Thanh env của API có PROD hai lần (Project cũ còn `"prod": true` mà AC-418 chưa vào) thì sai.
- Mở app mới (sessionStorage trống), env nhớ là PROD hoặc không nhớ gì: API mở với `JIG.env === 'PROD'` thì sai.
- Request dùng Keycloak ở PROD, Keycloak chưa `san_sang`: Send bật thì sai; request không đăng nhập ở PROD, chưa có base URL: Send gửi đi (cầu gọi mạng) thì sai; có base URL mà Send bị tắt thì sai.
- Jenkins/Argo/Secrets của cùng Project không có nguồn PROD mà xuất hiện tab PROD vì API thêm PROD vào env chung (rò sang `JIG_ENVS`/`ENV_ORDER`) thì sai.

**Cỡ: M** (cầu: một hàm + ~10 chỗ thay; trang: 1 dòng nếu AC-411 có hàm; điều kiện `khong_dung` trong `kc_prod.py` của AC-387; test `api_cau.py` thêm ca Project không PROD + giữ dữ liệu PROD khi Save; `api_trang.test.cjs` đổi `JIG_ENVS` không PROD mà vẫn thấy PROD; đổi `api_cau.py:105`, `:120-121`, `tests/cong_cu_moi.py` chỗ PROD cần phiên).

## 4. Thứ tự và chạm chủ khác

- **Phụ thuộc trong màn:** AC-415 làm **sau AC-387 và AC-388** (và AC-362 của lõi bỏ `PROD_WRITE`). Nếu AC-415 vào trước, PROD luôn hiện nhưng mọi gọi PROD trả `can_phien_prod` / bị chặn ghi — tab vô dụng với mọi Project.
- **jig-svc-vo (AC-411):** hàm chung thêm PROD cuối danh sách, nhận cờ màn; API gọi với «luôn». Hàm phải không ghi PROD vào `JIG_ENVS`/env chung, và khử trùng khi `JIG_ENVS` cũ còn PROD. `ui/jig.js:608` giữ luật «env lạ → env đầu không phải PROD».
- **jig-svc-vo (AC-418):** phải vào **cùng đợt hoặc sau** AC-415 (xem bẫy xoá im lặng ở §1).
- **jig-svc-setup (AC-410):** `prod_access.dung(ws, "keycloak")` (`cau/prod_access.py:56-66`) hôm nay = workspace có Project PROD hoặc profile PROD. Bỏ cờ Project thì Keycloak PROD thành `khong_dung` ở Setup dù API đang gọi PROD. Đề nghị AC-410 thêm nguồn `keycloak`: «đã cấu hình» = một Project của workspace có `kc.server` và `kc.realm.PROD` (đọc `goi_api.config`, không gọi mạng). API sẵn sàng cung cấp hàm `man.api.cau.kc_prod.co(ws) -> bool` để Setup gọi (đăng ký cùng chỗ AC-387, `man/api/cau/__init__.py`).
- **Lõi:** không. **Stack:** không.

## 5. Câu hỏi cho Authority

- **Q-415-1.** Keycloak PROD ở Setup (dòng sẵn sàng): hiện khi API đã đặt Keycloak server + Realm PROD (theo nguồn, như D-80), hay luôn hiện vì API luôn có PROD? Đề xuất: theo cấu hình (không đặt thì không đỏ, khớp Q-C(1)).
- **Q-415-2.** Đã chọn PROD ở màn khác trong cùng cửa sổ, rồi mở API: API giữ PROD (hành vi hôm nay) hay về env đầu không phải PROD? Đề xuất giữ — D-71 nói về mở app; người dùng đã tự chọn PROD trong cửa sổ.
- **Q-415-3.** Project không có PROD trong `envs` của Jenkins (vd ClassForMe): Import Postman environment có cho chọn PROD làm đích không? Đề xuất có (API luôn có PROD).

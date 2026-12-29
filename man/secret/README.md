# Màn Secrets (`man/secret/`)

Màn Secrets (FR-215): fetch, so env, Fill secrets, push, ma trận. Gọi AWS qua nguon/aws, bảng build qua nguon/jenkins. Đường đã có tiền tố /sm/.

- **Trang** (`trang/`): `sm.html`, `sm.js` (ES module, `import { JIG } from '/ui/jig.js'`), `sm.css` — màn Midnight dựng theo `prototype/screens/secret.{js,css}` (PRD Jig Midnight §4.6), phục vụ ở `/secret`.
  Fill secrets, Paste JSON, Compare with code (build, main), Set value and push dựng lại bằng component Midnight trong ngăn kéo của `sm.js` (D-23, D-46, D-47, D-48): nút `Fill in Secrets` ở chi tiết ô ma trận mở ngăn kéo đúng env, service, field; không còn ô Confirmation code (Q-M2).
  Trang 1.22 (`secret.html`, `secret.js`, `secret.css`) đã gỡ (AC-392, FR-238); lối vào cũ của nó ra màn Midnight. Fetch cũ của trang đó (`/sm/lap`, `/sm/fetch`, `sm_plan`, `sm_fetch`, `sm_plans`, `matrix.note_fetched`) đã gỡ (AC-619, FR-238); Fetch là `/sm/fetch-mot` (`midnight.fetch`). Các đường còn lại chỉ trang đó gọi (`/sm/sso`, `/sm/tep`, `/sm/do`, `/sm/day-lap`) còn giữ vì test lõi còn dùng; gỡ ở một AC sau cùng jig-svc-loi.
  Ba tab: Secrets, Compare envs, Config matrix. Tab Secrets gộp Fetch, sửa value (ngăn kéo Keys, chung bản nháp với Fill secrets), so với AWS (cột Changes, `/sm/day-thu` từng env) và push các hàng đã tích (`/sm/day`); nút Show in Finder ở đầu nhóm env mở tệp trên Mac (`/sm/finder`).
- **Cầu** (`cau/`): `__init__.py`, `matrix.py`, `sm.py`, `tep_tay.py`, `midnight.py` (FR-200 đến FR-204: profile, danh sách SM, reveal, Fetch gộp, dry-run Push theo profile của Setup). `cau/__init__.py` khai `ROUTES`, `SCOPE`, `NEW`, `PREFIX` = `/sm`, `/secret`.
- **Nguồn**: `nguon/aws`, `nguon/jenkins`.
- **Test**: `make test-man MAN=secret` chạy `tests/TESTS` (tệp cầu ở `tests/` gốc, cùng `man/secret/tests/sm_midnight.py`, `sm_trang.test.cjs`, `sm_dung.test.cjs`, `sm_dien.test.cjs`, `sm_do.test.cjs`) và `TESTS` của các nguồn trên.
- **E2E trên Mac** (WebKit thật, `CONG=<cổng> CHUP=<ảnh> /bin/bash tests/e2e_thu.sh tests/<script>.sh`; `e2e_prod_wk.sh` chạy thẳng): `e2e_secret_midnight_wk` (luồng chính: profile, danh sách, Keys, Hold to reveal, Fill, Compare with code), `e2e_mt_wk` (Config matrix, Ignore), `e2e_sinh_wk` (Generate), `e2e_eduai_wk` (Project không Compare, Fetch rồi Fill), `e2e_cmp_wk` (Compare with code của Project khác, Lượt A là Setup), `e2e_prod_wk` (PROD). AWS giả: `tests/e2e_secret_midnight_gia.py` (AWS_CONFIG_FILE, CAU_AWS_SSO_CACHE, CAU_AWS_BOTO_PY trỏ thư mục thử; không đọc ~/.aws của Mac, không gọi AWS).
- **Đo 1:1**: `make do-1-1 MAN=secret TRANG_THAI=<ok|flat|search|menu|expired|none|signin-open|signin-wait|keys-ok|keys-miss|keys-none|hold|fetch|cmp|cmp-bar|matrix|matrix-cell>` (`tests/trang_thai.cjs`: bên app trả `/sm/*` bằng dữ liệu sao của prototype).
- **Nợ ranh giới** (`tests/ranh_gioi_no.json`): 0 selector CSS, 0 tên toàn cục (nợ của trang 1.22 gỡ cùng trang ở AC-392). Chỉ được giảm.

## Đường

Đường 1.22 là khoá của bảng phạm vi; tên mới (cột 3) là bí danh trỏ về cùng hàm (`cau/routes.canonical`). Phạm vi: `project_get`, `project_post` gắn một Project; `mac_get`, `mac_post` của cả Mac; `page`, `mac_page` là trang.

| Phương thức | Đường | Tên mới | Phạm vi |
|---|---|---|---|
| GET | `/secret` | – | page (màn Midnight, mọi tham số) |
| GET | `/sm/sso` | – | mac_get |
| GET | `/sm/tep` | – | project_get |
| GET | `/sm/doi-chieu` | – | project_get |
| GET | `/sm/ma-tran` | – | project_get |
| GET | `/sm/vi-tri` | – | project_get |
| GET | `/sm/truong` | – | project_get |
| POST | `/sm/so` | – | project_post |
| POST | `/sm/so-env` | – | project_post |
| POST | `/sm/xoa` | – | project_post |
| POST | `/sm/do` | – | project_post |
| POST | `/sm/day-lap` | – | project_post |
| POST | `/sm/day` | – | project_post |
| POST | `/sm/them-thieu` | – | project_post |
| POST | `/sm/dan` | – | project_post |
| POST | `/sm/luu` | – | project_post |
| POST | `/sm/bo-qua` | – | project_post |
| POST | `/sm/doi-chieu` | – | project_post |
| GET | `/sm/profile` | – | project_get (FR-200) |
| GET, POST | `/sm/dang-nhap` | – | project_get, project_post (FR-201) |
| POST | `/sm/dang-nhap/huy` | – | project_post |
| GET | `/sm/ds` | – | project_get (FR-202) |
| GET | `/sm/gia-tri` | – | project_get (FR-203, no-store) |
| GET | `/sm/khac` | – | project_get (value cũ trên AWS, mới trong tệp của các field khác nhau; PROD từng field) |
| POST | `/sm/fetch-mot` | – | project_post (FR-204 Fetch gộp) |
| POST | `/sm/day-thu` | – | project_post (FR-204 Push dry-run; `profile`: profile đang chọn, `keys`: một secret) |

# Màn API (`man/api/`)

Màn API (FR-215, FR-214): request đã lưu, collection Postman, gửi theo env. Dựng 1:1 theo prototype Midnight (`docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype/screens/api.{js,css}`), giữ đủ chức năng 1.22 (`kiem-ke/api.md` F1). Đường có tiền tố `/api/`.

- **Trang** (`trang/`): `api.html` (khuôn Midnight: `__MIDNIGHT__`, `@layer man{__PAGE_CSS__}`, `__CHUNG__`, module `__PAGE_JS__`), `api.js` (ES module, `import { JIG, … } from '/ui/jig.js'`, chỉ thêm `JIG.api`), `api.css` (tiền tố `.ap-`).
- **Cầu** (`cau/`): `__init__.py` khai `ROUTES`, `SCOPE`, `NEW`, `PREFIX` = `/api`, `BODY_MAX`; `api.py` (cờ ghi/gql, đường đọc, biến, nhật ký); `goi_api.py` (gửi, luồng, nhập Postman, bộ có sẵn).
- **Nguồn**: `nguon/aws` (`key_of` cho tệp secret đã Fetch).
- **Test**: `make test-man MAN=api` chạy `tests/TESTS`: `tests/cong_cu_moi.py` (AC-101 đến AC-103), `man/api/tests/api_cau.py` (FR-214, AC-307 phần cầu), `man/api/tests/api_trang.test.cjs` (FR-214, AC-307 trang trên DOM giả). Đo 1:1: `make do-1-1-mac MAN=api TRANG_THAI=<tat-ca|chua-gui|dang-gui|co-response|loi|hop-ghi> CONG=8671` (`tests/trang_thai.cjs`: collection mẫu EduAI, base URL `<server giả>/<env>.eduai.corp.example`, env SIT, PT, UAT, PREPROD như prototype qua page.route, D-27). E2E trên Mac (WebKit, cầu thử): `tests/e2e_api_midnight_wk.sh` (gửi đọc, ghi ở SIT có mã, PREPROD gõ env, 401, đang gửi, Run folder; server giả `tests/e2e_api_midnight_srv.py` ở CONG+5), `tests/e2e_env_wk.sh` (thanh env của API và Secrets, viền PROD).
- **Nợ ranh giới**: 0 (đã gỡ 15 selector, 35 tên toàn cục của trang 1.22).

## Bố cục (prototype) và chỗ đặt chức năng 1.22 (F1)

| Vùng prototype | Thêm của Jig (F1) |
|---|---|
| page-head Postman `API`, dòng phụ, `Import collection` | nút `Settings` mở ngăn kéo `API settings` (Environments: base URL, biến `NAME=value`; Keycloak) (#1–#3) |
| thanh env `.seg` | khoá đổi env khi đang gửi, chạy luồng (#22, M-P7); thanh chọn Project khi workspace gộp (#23) |
| cột collection: đầu cột, `Filter requests`, cây thư mục | nút chọn collection (menu: đổi collection, `Run collection`, `New request`, `Import collection`, `Delete collection…`), nút `New request` (#4, #17); lọc theo tên, method, đường, collection, thư mục; rỗng do lọc có nút `Clear search`, Esc xoá ô lọc (#26); nhớ thư mục đóng (#18) |
| (hàng trên thanh URL) | hàng tên: `Request name`, `Collection`, `Folder, for example Login/Admin`, `Save`, `Delete` (#4, cột «Đặt ở đâu») |
| thanh URL: method, `{{baseUrl}}/path`, `Send ⌘↵` | method chọn được, đường dẫn sửa được (#5); `Run flow to here`, câu hướng dẫn 1.22 rút gọn ở data-tip của nó (#15, #28) |
| dòng resolved | `No base URL for ENV. Set it in Settings.` (#13) |
| tab `Body/Query · Headers · Variables` | thân, header sửa được (#7, #8), `Sign-in` ở tab Headers (#6); Variables chỉ tên (#12, #27, M-P3); tab `Tests` (Checks, Save from response) (#9, #10), `Notes` (#11); thân rỗng hiện câu của prototype, bấm vào để viết thân (#8) |
| card Response | 3 bậc mã, chữ HTTP (M-P2), kết quả kiểm, `cut at 2 MB`, nhị phân, rỗng (#20); lỗi của cầu trong callout (#21); 401 gợi ý `Run flow to here` (M-P6); cURL từ mẫu (M-P5); card Flow khi chạy luồng (#16) |
| hộp `Import collection` | bộ có sẵn `Built into Jig`, chọn tệp (≤ 8 MB, nhiều tệp), dán JSON, `Environment files go to`, báo cáo (#19) |

Touch ID (D-21): app Mac có Touch ID thì hộp `Confirmation code` có nút `Use Touch ID` (`.btn.ghost.sm`, icon key) dưới ô mã; qua thì Send gửi mã rỗng, cầu dùng mã đã nhớ. Env chung không có ở Project (D-61): giữ env đang xem, toast `No PROD here. Showing UAT.` khi mở màn.

Luật xác nhận ghi (FR-171, Q-M2): request đọc đi `/api/doc` không hỏi; request ghi ở env không phải PREPROD, PROD: hộp `Confirmation code` (cả SIT, AC-307); PREPROD, PROD: `Send a write request to ENV?` gõ tên env. Cầu là nơi quyết request nào là ghi (`goi_api.is_read`).

## Đường

Đường 1.22 là khoá của bảng phạm vi. Phạm vi: `project_get`, `project_post` gắn một Project; `mac_get` của cả Mac; `page` là trang.

| Phương thức | Đường | Phạm vi | Ghi chú |
|---|---|---|---|
| GET | `/api` | page | trang Midnight ghép mỗi lần mở |
| GET | `/api/trang` | project_get | request có cờ `ghi`, `gql`; `envs` |
| GET | `/api/mau` | mac_get | bộ có sẵn |
| GET | `/api/bien` | project_get | chỉ tên biến |
| POST | `/api/cai` | project_post | Settings |
| GET | `/api/prod` | project_get | AC-387: C-PROD-1 Keycloak PROD của Project, chỉ đọc kết quả (không gọi Keycloak) |
| POST | `/api/prod/kiem` | project_post | AC-387: `{lai}`; mở PROD ở API (`lai=false`) kiểm khi chưa có kết quả; Check again (`lai=true`) bỏ kết quả rồi kiểm |
| POST | `/api/req/luu`, `/api/req/xoa` | project_post | |
| POST | `/api/nhap`, `/api/nhap-mau` | project_post | |
| POST | `/api/doc` | project_post | FR-214: gửi request ĐỌC, không mã; request ghi → `can_xn`, `ghi` |
| POST | `/api/gui` | project_post | gửi request ghi (server: mã ở env thấp, gõ env ở PREPROD, PROD). AC-387: ở PROD, request dùng Keycloak mà Keycloak PROD chưa sẵn sàng → `{loi, kc}`, không gửi |
| POST | `/api/luong/doc` | project_post | FR-214: luồng chỉ đọc; có ghi → `can_xn`, `ghi` = số |
| POST | `/api/luong` | project_post | luồng có ghi, một lần xác nhận (M-P4) |
| POST | `/api/bo/xoa`, `/api/chay/xoa` | project_post | |

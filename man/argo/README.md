# Màn Argo CD (`man/argo/`)

Màn Argo CD, Jig Midnight (FR-192 đến FR-199; FR-215): bảng service của một env (ô tóm tắt lọc, tìm `/`, Backend/Web, cột Pods), chi tiết dòng
(pod, ReplicaSet, Resources), Reload secrets, Restart pods (xoá ReplicaSet), Delete pod, Sync, Service links (Service, HTTPRoute), Why?, Pod logs (Live tail, tìm, lọc mức),
Ask Claude, Open in Argo; giữ tính năng 1.22 (Commit, câu health, xếp cột, Compare environments, phím bảng, nhiều Project). Argo PROD đọc và ghi theo cụm (FR-199).

- **Trang** (`trang/`): `argo.html` (khuôn Midnight của `ui/README.md`), `argo.js` (ES module, khung render chép `prototype/screens/argo.js`, chỉ thêm `JIG.argo`),
  `argo.css` (chép `prototype/screens/argo.css`, tiền tố `.ag-`, trang bọc `@layer man`). Helper, icon, popover lấy từ `ui/jig.js`; phần nền 1.22 từ `ui/chung.js`.
  Lệch prototype chỉ ở dòng §9 M-A1 đến M-A11 (ghi trong đầu `argo.js`).
- **Cầu** (`cau/`): `__init__.py` (`ROUTES`, `SCOPE`, `PLANS`, `PLAN_ENV`, `NEW`, `PREFIX` = `/argo`), `argo.py` (bảng một env `table`, bảng mọi env, Sync, Why?, links,
  commit), `argo_log.py` (log, Live tail `follow`, Download), `argo_xoa.py` (Reload secrets, Restart pods = xoá ReplicaSet, Delete pod, Delete Secret only), `argo_hoi.py`.
  Gõ đúng tên env ở mọi lệnh ghi (FR-171), không hỏi mã (Q-M2); ghi PROD cần phiên PROD.
- **Nguồn**: `nguon/argo` (`login.py` đăng nhập, `cum.py` token theo cụm); tiến trình con `argo_token.py` ở gốc giữ token của đúng một cụm (`client(env)`:
  NON-PROD hay PROD theo `to_chuc.cluster`, PREPROD theo PREPROD uses; PROD chưa có địa chỉ là Not set).
- **Test**: `make test-man MAN=argo` chạy `tests/TESTS`: `man/argo/tests/argo_midnight.test.cjs` (trang trên DOM giả), `man/argo/tests/argo_cau_midnight.py`
  (cầu, hai Argo giả NON-PROD và PROD), các test cầu 1.22 ở `tests/argo_*.py`, `tests/jk_argo_loi.py` (cài lỗi cố ý). Trạng thái đo 1:1: `tests/trang_thai.cjs`
  (`make do-1-1 MAN=argo TRANG_THAI=<rong|chi-tiet|menu|links|hop-reload|hop-restart|hop-delete-pod|hop-sync|tien-do|why|log|log-tim|log-muc>`).
- **D-37** (D-19, Q-M4): `Delete pod…` ở hàng Pod của Why? › Unhealthy resources (hộp `Delete pod?` của prototype) và `Restart one by one…` ở Why? › Actions
  (kind `restart` của `argo_xoa`, bước `Restart pod i/n` → `Ready`). **D-63**: mức log đoán thêm request HTTP 4xx, 5xx là Error như prototype.
- **E2E trên Mac**: `CONG=8642 RA=<thư mục ảnh> /bin/bash tests/e2e_argo_midnight_wk.sh` (Argo giả `tests/e2e_argo_midnight_gia.py`: ReplicaSet, log follow giữ mở;
  kịch bản trang `tests/e2e_argo_midnight_wk.js`; `KHO=1` chạy khô phần cầu trên Linux).
- **Nợ ranh giới của 1.22** (`tests/ranh_gioi_no.json`): 0 selector CSS, còn 1 tên toàn cục (`khiWs`, móc của shell khi đổi workspace).

## Đường

Đường 1.22 là khoá của bảng phạm vi; tên mới (cột 3) là bí danh trỏ về cùng hàm (`cau/routes.canonical`). Phạm vi: `project_get`, `project_post` gắn một Project; `mac_get`, `mac_post` của cả Mac; `page`, `mac_page` là trang.

| Phương thức | Đường | Tên mới | Phạm vi |
|---|---|---|---|
| GET | `/argo` | – | page |
| GET | `/argo/app` | – | project_get |
| GET | `/argo/sync` | – | project_get |
| GET | `/argo/commit` | – | project_get |
| GET | `/argo/ban` | – | project_get |
| GET | `/argo/vi-sao` | – | project_get |
| GET | `/argo/log` | – | project_get |
| GET | `/argo/xoa/tien-do` | – | project_get |
| GET | `/argo/trang-thai` | – | mac_get |
| GET | `/argo/bang` | – | project_get (FR-192: `?env=`, pod theo resource-tree, đệm 20 giây) |
| GET | `/argo/links` | – | project_get (FR-196: `?app=`, managed-resources) |
| GET | `/argo/log/song` | – | project_get (FR-198: Live tail NDJSON giữ mở, `?app&pod&c&w`) |
| POST | `/argo/sync/mo` | – | project_post |
| POST | `/argo/sync` | – | project_post |
| POST | `/argo/log/tai` | – | project_post |
| POST | `/argo/log/finder` | – | project_post |
| POST | `/argo/hoi` | – | project_post |
| POST | `/argo/xoa/mo` | – | project_post |
| POST | `/argo/xoa` | – | project_post |
| POST | `/argo/dang-nhap` | – | mac_post |
| POST | `/argo/huy` | – | mac_post |
| POST | `/argo/app` | – | mac_post |

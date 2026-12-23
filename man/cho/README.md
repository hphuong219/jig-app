# Màn Waiting (`man/cho/`)

Màn Waiting on me theo PRD Jig Midnight §4.2 (FR-174 đến FR-178, AC-267 đến AC-271), dựng 1:1 từ `prototype/screens/cho.js`, `cho.css`:
hai tab **GitLab** · **Jenkins** có số; tab Jenkins chọn một env có Approval (PT, UAT, PREPROD; PROD khi Jenkins hoặc Argo PROD đã cấu hình, D-80, AC-414; PROD chỉ nhớ theo cửa sổ, không tự chọn; M-W7), Approve, Reject theo lô ngay trên Waiting;
đọc lại 45 giây, cả khi ở màn khác (?nen=1; D-F2, AC-685); tab GitLab Merge (khoá kèm lý do; hộp Merge như prototype, không gõ nhánh: D-16, D-32) và Close (hộp danger); Waiting không còn Approve MR (duyệt MR ở màn Git).
⌘A trong danh sách như ô chọn tất cả (FR-121 của 1.22, D-30); việc ở workspace khác là dòng cuối mở ra danh sách, `Open in <WS>` đổi workspace (D-19, D-31). Đường 1.22 (/cho-toi, /duyet…) là khoá; tên mới có tiền tố /cho/.

- **Trang** (`trang/`): `cho.html` (khuôn Midnight của `ui/README.md`), `cho.js` (ES module, `import … from '/ui/jig.js'`, chỉ thêm `JIG.cho`), `cho.css` (tiền tố `.ch-`, trang bọc trong `@layer man`).
  Icon chỉ qua `icon()`, `brand()` của `ui/jig.js`, đúng tên prototype dùng ở từng chỗ.
- **Cầu** (`cau/`):
  - `board.py` — GET `/cho/doc`: workspace đang dùng, mỗi Project một tiến trình con `nguon/jenkins/waiting_read.py`; đệm theo nguồn (Jenkins 25 giây, GitLab theo chu kỳ nền, Refresh đọc lại cả hai); lỗi nguồn thành «?» kèm lần đọc được; Project ngoài workspace lấy từ `waiting.py` (FR-131).
  - `approve.py` — `answer_waiting` (POST `/duyet/nhieu` có `hanh_dong`; server kiểm mã vì đường nằm trong `cau/confirm.CODE`): 1 đến 20 mục một Project, cùng env, lý do Reject ≥ 3 ký tự (M-W2), gõ env ở PREPROD, PROD (`confirm.typed`), không còn phiên PROD (AC-378, D-77), không chặn theo gate (Q-M3); build cụm PROD ghi Activity kèm `nguon="jenkins"` (danh tính, AC-389). `handled` (GET `/cho/xu-ly`), `view_log` (GET `/cho/log`). Hàm 1.22 (`approved`, `rejected`, `approved_many`, `changes`) giữ cho đường cũ nonprod; build env PROD qua đường cũ bị từ chối «Approve PROD builds on Waiting on me» (AC-378, Q-F).
  - `mr.py` — POST `/cho/mr/gop`, `/cho/mr/dong`, không mã (FR-171): Merge không gõ nhánh (D-16), cầu so nhánh đích trang đã hiện với nhánh đích lúc gửi (D-32), đọc lại MR bằng `mr_rows --kiem` (AC-697); Close đọc lại bằng `mr_close_row`, một GET (AC-739). Không còn Approve MR.
  - `waiting.py` — GET `/cho-toi` của 1.22: shell dùng cho số theo workspace trong menu.
- **Nguồn**: `nguon/jenkins` (`client.py`; tệp mới của màn: `waiting_read.py` chạy trong tiến trình con, `waiting_src.py` gọi nó), `nguon/gitlab` (`client.mr_list`). Ghi qua `cau/runner` (`answer`, `mr-gop` của `jenkins_cfm.py`); Close qua `nguon/gitlab` (`mr-dong` của `gl_cmd.py`).
- **Test**: `make test-man MAN=cho` chạy `tests/TESTS`: `man/cho/tests/cho_midnight.test.cjs` (trang trên DOM giả, đồng hồ giả), `man/cho/tests/cho_duyet.py` (cầu với skill, runner giả), `tests/cho_toi.py`, `tests/thay_doi.py`.
- **Đo 1:1**: `make do-1-1-mac MAN=cho TRANG_THAI=<jk-uat|jk-prod|jk-rong|hop-approve|hop-reject|gl-mr|gl-rong|hop-merge> CONG=8611` (`tests/trang_thai.cjs` lấy dữ liệu mẫu của chính prototype; trạng thái mặc định qua `_mac_dinh`).
- **E2E trên Mac** (WebKit thật, qua shell): `tests/e2e_cho_wk.sh` (luồng chính: duyệt build, lô, MR, Merge, Project khác, workspace khác), `tests/e2e_chon_wk.sh` (chọn tất cả, ⌘A phím thật); dữ liệu giả `tests/wk_cho_midnight_gia.js`. Chạy: `env CONG=8612 CHUP=<ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_cho_wk.sh`. Qua cầu thật với Jenkins giả hai cụm (AC-268, FR-172, Approve PROD không phiên AC-378): `tests/e2e_cho_midnight_wk.sh` (skill giả `tests/e2e_cho_midnight_gia.py`), chạy cùng cách: `env CONG=8612 RA=<ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_cho_midnight_wk.sh`.
- **Nợ ranh giới**: 0 selector CSS, 0 tên toàn cục (đã gỡ hết nợ 1.22).

## Đường

Đường 1.22 là khoá của bảng phạm vi; tên mới (cột 3) là bí danh trỏ về cùng hàm (`cau/routes.canonical`).

| Phương thức | Đường | Tên mới | Phạm vi |
|---|---|---|---|
| GET | `/cho` | – | page |
| GET | `/cho/doc` | – | project_get |
| GET | `/cho/xu-ly` | – | project_get |
| GET | `/cho/log` | – | project_get |
| POST | `/cho/mr/gop` | – | project_post |
| POST | `/cho/mr/dong` | – | project_post |
| GET | `/cho-toi` | `/cho/cho-toi` | mac_get |
| GET | `/cho-duyet` | `/cho/cho-duyet` | project_get |
| GET | `/thay-doi` | `/cho/thay-doi` | project_get |
| POST | `/duyet/nhieu` | `/cho/duyet/nhieu` | project_post |
| POST | `/duyet/tu-choi` | `/cho/duyet/tu-choi` | project_post |
| POST | `/duyet` | `/cho/duyet` | project_post |

# Màn GitLab (`man/git/`)

Màn GitLab (FR-215; PRD Jig Midnight §4.4, FR-186 đến FR-191): merge request của nhóm GitLab theo Project (lọc `Open`, `Mine`, `Merged`, `Closed`; tìm; Merge có squash và xoá nhánh nguồn; Close; ngăn kéo chi tiết; duyệt MR làm trên GitLab: Approve gỡ ở 2.4.2, AC-686) và rc-tag. Dựng 1:1 theo `prototype/screens/git.{js,css}`, chỉ lệch ở §9 M-G1 đến M-G6.

- **Trang** (`trang/`): `git.html` (khuôn Midnight của `ui/README.md`), `git.js` (ES module, `import { JIG } from '/ui/jig.js'`, chỉ thêm `JIG.git`), `git.css` (tiền tố `.gl-`, `#gl-`, trong `@layer man`). Icon chỉ qua `icon()`: folder, external, refresh, merge, box, search, check, user, close, alert, key, right.
- **Cầu** (`cau/`): `__init__.py` khai `ROUTES`, `SCOPE`, `NEW`, `PREFIX` = `/git`; `mr.py` luật và câu chữ: close, merge (squash, xoá nhánh: một bộ cho cả lô, D-04), tag (1.22); nhãn pipeline theo tập của prototype (`PIPE_LABEL`, D-06); `/git/repos` kèm nhóm repo cho nút chọn theo nhóm của Tags (D-19).
- **Nguồn** `nguon/gitlab` (màn này làm chủ): `client.py` (`mr_list` 1.22 qua `jenkins_cfm.py`; `run`, `mr_page`, `mr_row`, `mr_rows`, `mr_detail`, `close`, `accept_mr` qua `gl_cmd.py`), `gl_cmd.py` (tiến trình con giữ token: `mr-ds`, `mr-mot`, `mr-xem`, `mr-dong`, `mr-gop`; `mr-duyet`, `mr-bo-duyet` bị từ chối). `nguon/jenkins` cho bảng build SIT của Tags.
- **Test** (`tests/TESTS`, `make test-man MAN=git`): `git_midnight.test.cjs` (trang trên DOM giả, MR mẫu của prototype qua `mau_mr.cjs`), `gl_lenh.py` (hợp đồng `gl_cmd.py`, GitLab giả), `mr_gop.py`, `mr_dong.py`, `tag.py`, `mr_nhan.py` (D-06 nhãn pipeline, D-19 nhóm repo), `mr_ngoai_nhom.py` (cầu thật trên loopback), cùng `tests/gop.py` của 1.22 (phần Git của `tests/gop_git_argo.test.cjs` đã thay bằng `git_midnight.test.cjs`). Đồ giả chung: `gia_gitlab.py`.
- **E2E trên Mac** (WebKit thật, cầu thử, `jenkins_cfm.py` và `gl_cmd.py` thật, GitLab giả có trạng thái): `env CONG=8632 RA=<ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_git_midnight_wk.sh` — bốn lượt: đọc và bốn bộ lọc, mỗi hàng chỉ Merge và Close, không phần tử approve (AC-717), D-06, ngăn kéo; merge một, thanh chọn nhiều, merge nhiều (D-04); close, Refresh; Tags theo nhóm (D-19) tới khi tạo tag. Không có lượt Approve (gỡ ở 2.4.2); GitLab giả trả 400 cho POST …/approve và ghi lại, nên lượt đọc đỏ nếu trang còn gửi. Tệp đi kèm: `tests/e2e_git_midnight_wk.js` (hàm kiểm trong trang), `tests/e2e_git_midnight_gia.py` (skill giả).
- **Đo 1:1** (`make do-1-1 MAN=git TRANG_THAI=<tên>`): `tests/trang_thai.cjs` khai `co-mr`, `loc-mine`, `loc-merged`, `loc-closed`, `tim-rong`, `chon-nhieu`, `drawer`, `merge-mot`, `merge-nhieu`, `close`, `tags`, `tags-ke-hoach`, `tags-tao` (hộp gõ TAG), `rong`; bên app chặn lời gọi cầu của màn và trả MR mẫu của prototype. Miễn trừ M-G… ở `tests/proto/mien_tru.json`.
- **Nợ ranh giới 1.22** (`tests/ranh_gioi_no.json`, 32 tên → 3): 0 selector CSS; `window.moMuc` (shell `jigDenMuc` mở ngăn kéo MR từ Waiting, FR-50), `window.chonHetDuyet` (lệnh «Select all you can approve» của Bảng lệnh, FR-121: nay chọn hết MR chọn được) và `window.khiWs` (ui/chung.js báo workspace đổi thành phần: đọc và vẽ lại, như 1.22).
- **Hành vi 1.22 giữ ở trang** (Q-M4, L2): ý định mở MR của Waiting qua đổi workspace (`sessionStorage` `jig-mo-muc`, `loai: 'mr'`, ≤ 30 giây, dùng một lần) mở ngăn kéo của MR đó sau lần vẽ đầu; đọc nền khi quay lại màn chờ Refresh đang chạy, lượt đọc cũ không vẽ đè lượt mới, không vẽ lại khi lệnh ghi đang chờ GitLab; kết quả ghi không rõ (`kieu: khong_ro`) giữ ở khối ghi chú kèm link MR tới lần Refresh sau.

## Đường

Đường 1.22 là khoá của bảng phạm vi; tên mới (cột 3) là bí danh trỏ về cùng hàm (`cau/routes.canonical`). Đường chỉ có từ Midnight khai thẳng dưới `/git/`. Không đường nào của màn hỏi mã xác nhận (Q-M2, `cau/confirm.py`).

| Phương thức | Đường | Tên mới | Phạm vi | Việc |
|---|---|---|---|---|
| GET | `/git` | – | page | trang |
| GET | `/mr` | `/git/mr` | project_get | MR mở, khuôn 1.22 |
| GET | `/git/mr/ds?state=opened\|merged\|closed[&moi=1]` | – | project_get | bảng MR (FR-186): Merged, Closed 20 MR mới nhất trong 30 ngày |
| GET | `/git/mr/xem?pid=&iid=` | – | project_get | ngăn kéo (FR-190): mô tả, người duyệt, tệp, chặng pipeline thật, note `MARK` |
| GET | `/git/mr/pipeline?mr=pid:iid,…` | – | project_get | pipeline của tối đa 20 MR đọc từ chi tiết, cho hộp Merge (AC-790) |
| GET | `/git/repos` | – | project_get | repo của Project cho Tags |
| GET | `/tags` | `/git/tags` | project_get | tag của một repo (1.22) |
| POST | `/mr/gop` | `/git/mr/gop` | project_post | merge một MR; `squash`, `xoa_nhanh` (FR-188) |
| POST | `/mr/gop-nhieu` | `/git/mr/gop-nhieu` | project_post | merge lần lượt, dừng ở MR hỏng |
| POST | `/git/mr/dong` | – | project_post | close (FR-189) |
| POST | `/tag/ke-hoach` | `/git/tag/ke-hoach` | project_post | kế hoạch tag (ref từng repo, M-G6) |
| POST | `/tag/chay` | `/git/tag/chay` | project_post | tạo tag sau khi gõ `TAG` |

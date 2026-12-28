# Tự kiểm màn Secrets trước bàn giao

## Luôn chạy (từ gốc repo)
- `make check-tinh`, `python3 tests/bat_bien.py`, `tests/ranh_gioi.py`, `tests/luong_cau.py`; chạm cầu thì thêm `tests/pham_vi.py` (khoảng 15 giây).
- Không chạy e2e, `shield.py check`, app, AWS thật. Danh sách test của màn: man/secret/tests/TESTS.

## Test theo tệp vừa sửa (giây do QC đo trên Mac 22–23/12)
- kiem_env, doc_env_node, khuon_env, key_moi → man/secret/tests/sm_env_boc.py (0,2), tests/cmp_khuon.py (2), tests/doc_env_node.py, tests/ma_tran.py, tests/jig_check.py (2)
- doi_chieu_env → man/secret/tests/doi_chieu_song_song.py (4), tests/cmp_khuon.py; tests/cmp_loi.py (50) khi đổi cách so
- sso, sm_boto, sm_ds, midnight → sm_midnight.py (45), sm_mo_man.py (13), sm_sso_mot_lan.py (1), sm_ds_nho.py, sm_boto_song_song.py (17)
- Đường Push, quyền ghi → sm_so_golden.py (7), sm_day_thu.py, sm_quyen_song_song.py (26); PROD → tests/sm_prod.py
- trang/ → `node --test man/secret/tests/*.test.cjs`

## Dữ liệu thật
- 2026-12-23 [AC-770] Mã Compare đã kéo (chỗ của app, không phải chỗ nháp): ~/.cache/fa-cau/nguon/<repo>@<sha>, đổi bằng CAU_NGUON, 14 ngày không dùng thì xoá. ⟨đọc doi_chieu_env.py::SOURCE⟩
- 2026-12-23 Máy Linux chưa có thư mục đó, nhưng có mã thật: `../../classforme-viper` tính từ gốc repo, nhánh loop-28 (có DocCo). Chỉ đọc. ⟨đã đo⟩
- 2026-12-23 Giới hạn: bản đó là nhánh gộp, không cùng commit với main của từng repo. Số key khớp bàn giao AC-770; ghi rõ commit khi báo số. ⟨đã đo⟩
- 2026-12-23 [AC-770] Repo giả phải chép shared/env.go thật (có DocCo); thiếu định nghĩa thì `co.Co("X")` cố ý không được nhận.

## Khác
- 2026-12-24 Nháp và bản chép để ở `../../jig-nhap/secret/` (tính từ gốc repo), chạy test thì đặt `TMPDIR` vào đó; người dùng dặn không lưu gì của Jig ngoài thư mục chung. Xong thì xoá bằng đường dẫn đầy đủ.
- Tra chủ của một tệp: ../shield/chu.py có thể vắng; đọc thẳng .shield/chu.toml. ⟨đã đo 23/12: không có ../shield⟩
- 2026-12-24 Test trên bản chép: thiếu docs/ thì tests/jig_check.py và sm_trang.test.cjs đỏ vì thiếu tệp, không phải vì mã; chạy bản gốc cạnh bản sửa để phân biệt.
- 2026-12-24 Đo lại từ cửa đọc env: công cụ ở ../retro-ban-goc/hoc/secret/cong-cu (ngoài repo); cua-web.py không lọc chú thích, tên lạ thì mở dòng đó ra xem.
- 2026-12-24 Chụp hộp dán trên cầu thật, AWS giả: ../retro-ban-goc/ban-giao/AC-779-anh.cjs cùng khung QC ở nhap-qc-secret/ (Chromium headless có sẵn trên máy Linux).
- 2026-12-28 Đo «mở màn»: đo lần đầu sau khi mở app. Quay lại màn trong cùng phiên không nạp lại khung, nên đo lần hai là đo thứ người dùng không gặp.
- 2026-12-28 Đo thời gian: boto3 thật trong venv của Jig, AWS_ENDPOINT_URL trỏ cầu giả 127.0.0.1, HTTPS_PROXY trỏ cổng chết để không lọt ra AWS. Chạy trễ 0 rồi trễ cố định để tách phần máy và phần mạng.
- 2026-12-28 Chạy pin thì máy tự ngủ giữa lượt đo: bọc `caffeinate -i`, tổng thời gian lạ thì xem `pmset -g log`.

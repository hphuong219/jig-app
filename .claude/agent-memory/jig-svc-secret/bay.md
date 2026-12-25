# Bẫy đã dính ở màn Secrets — dấu hiệu, cách tránh

## Cỡ tệp và phép tĩnh
- 2026-12-23 [AC-128] Module trong cau/, man/*/cau/, nguon/ tối đa 800 dòng; sm.py đang 792: tách trước khi thêm. ⟨đã đo wc -l; đọc tests/bat_bien.py::ac128⟩
- 2026-12-09 [AC-201] pham_vi.py quét chỗ mở luồng, tiến trình con, bộ nhớ cấp module: thiếu dòng ở pham-vi.md (của lead) là đỏ. ⟨đọc tests/pham_vi.py::BANG⟩
- 2026-12-22 [AC-740] ranh_gioi.py và pham_vi.py quét cả cây: đỏ có thể do diff chưa commit của chủ khác. Xem tệp nêu trong lỗi trước. ⟨đọc tech-debt/qc/AC-740.md⟩

## Trang
- 2026-12-02 [AC-351] JIG.modal bắt click nền theo closest('[data-i]') là chỉ số nút chân hộp: data-i trong body thành Cancel/Add. ⟨đọc ui/jig.js:524⟩

## Cầu
- 2026-12-08 [Q-D] sm.py không nạp được midnight.py (vòng import): thứ dùng chung đặt ở goi_y.py, hoặc nạp lúc gọi như key_moi.py. ⟨đọc sm.py, midnight.py, key_moi.py⟩
- 2026-12-21 [AC-733] `runner.memo(new=True)` vẫn gộp lượt đang bay. Refresh phải `delete_buffer` khoá trước. ⟨đọc cau/runner.py::memo, midnight.py::secrets⟩
- 2026-12-22 [AC-740] Viết single-flight: gỡ bản ghi trong `finally`, có so `is b`, không thì lượt ném lỗi để lại bản ghi treo. ⟨đọc sso.py::sts⟩
- 2026-12-08 [AC-392] Gỡ tệp trang, hằng hay route chạm test của chủ khác và receipt_cmd trong units.toml: dò đủ một lần, đừng dừng ở lỗi đầu.
- 2026-12-08 [AC-392] Falsifier kiểu `rg <mẫu> man/secret` quét cả test của màn: chuỗi mẫu trong mã hay docstring cũng tính là dính.

## AWS SSO
- 2026-12-21 [AC-732] Nhiều Session boto cùng sso-session lúc token hết hạn là đua refreshToken. Lệnh mới có pool phải gọi `_am_token` trước. ⟨đọc sm_boto.py::_am_token⟩

## Bộ quét env (kiem_env)
- 2026-12-23 [AC-770] Đổi bộ quét thì đo trước/sau trên mã đã kéo (→ thu.md): key mất, mặc định và kiểu của key cũ phải y nguyên.
- 2026-12-23 [AC-770] Phép đo trên không thấy key sót: quét thêm mọi lời gọi có tên VIẾT_HOA rồi trừ kết quả; phần dư phải giải thích được từng tên.
- 2026-12-23 [AC-770] Hàm bọc tổng quát nhận cả `number`, `boolEnv`…: chỉ gán kiểu cho key mới nhận, không thì REDIS_* đổi kiểu theo.
- 2026-12-23 [AC-772] Service Go nào cũng có GOMAXPROCS/GOGC/GOMEMLIMIT và nguon_ngoai: danh sách «thiếu» phải loại chúng. ⟨đọc kiem_env.py::GO_RUNTIME⟩
- 2026-12-23 [AC-772] Service Go có hơn 40 key có mặc định: danh sách rút gọn phải xếp theo moi_thay, xếp ABC là giấu key mới. ⟨đọc key_moi.py::mark_new⟩
- 2026-12-23 [AC-772] Nhóm «thiếu» khai ở hai nơi, MISSING_GROUPS và MISSING: sửa một thì sửa cả hai. ⟨đọc key_moi.py, sm.js::MISSING⟩
- 2026-12-24 [AC-771] Đừng lấy trọn kết quả doc_env_node cho web ClassForMe: nó hiểu bí danh, zod, config.get lỏng hơn AC-771. Lọc theo `cach`. ⟨đã đo: sm_env_boc đỏ 2 ca⟩
- 2026-12-24 [AC-770] Gói Go dùng chung tính theo import, không theo hàm được gọi: service có thể hiện thừa key của gói. Đếm theo tên thì không thấy. ⟨đã đo⟩
- 2026-12-24 [AC-190] Fetch, Save, Add missing tự so với build; Fill lấy lượt mới nhất của hai chế độ, nên vừa so main xong có thể quay về build. ⟨đọc sm.py::fill_compare, sm_save⟩
- 2026-12-24 [AC-780] Gán kiểu cho key đọc qua gói dùng chung thì service chỉ nhập gói cũng bị báo Must fix khi value sai kiểu. Đo đủ bốn ca: vắng, trống, đúng, sai. ⟨đã đo⟩
- 2026-12-24 Quét chậm thì đo từng service trước: một tệp Go sinh tự động gần 5 MB từng chiếm hơn nửa thời gian. ⟨đo bằng cProfile⟩
- 2026-12-24 [AC-779] Ma trận: `chua_day` là đã lưu chưa đẩy, `day` không có `nap` là đã đẩy chưa deploy. Hai trạng thái khác nhau, đừng gộp. ⟨đọc matrix.py::push_mark, sm.js::cellBase⟩
- 2026-12-24 [AC-779] `.sm-pj-row code` cắt tên dài bằng dấu ba chấm; chỗ nào người dùng phải soi chính tả thì cho tên xuống dòng. ⟨đã đo bằng ảnh⟩
- 2026-12-24 [AC-780] Bộ quét có luật «chỉ thêm key chưa ai nhận» thì xét sau khi đọc hết tệp và gói shared, không xét giữa chừng: thứ tự tệp do ổ đĩa quyết. ⟨đo ở ca_them C6⟩
- 2026-12-24 [AC-780] Hạ một key từ Review xuống Has default là thôi nhắc người dùng. Có một chỗ đọc không lùi được thì giữ ở Review. ⟨đọc kiem_env.py::go, web⟩
- 2026-12-24 [AC-779] `luc` của lượt so chỉ tới phút và là giờ kết thúc, nên không dùng để biết nó đọc tệp trước hay sau một lần Save. Hỏi thẳng tệp. ⟨đọc doi_chieu_env.py::main, matrix.py::in_file⟩
- 2026-12-24 [AC-780] «Has default» nghĩa là Jig bảo người dùng khỏi đặt, nên mặc định là không chắc; thêm dạng mới ở `lui_chac`, `so_chac` thì thêm cả ca nhắc lẫn ca lùi thật. ⟨đọc doc_env_node.py::lui_chac⟩
- 2026-12-24 Lệnh chép và xoá: viết đường dẫn đầy đủ, đừng đặt `BIẾN=…;` ở đầu lệnh; hook rtk có thể làm biến rỗng (lead báo, một phiên QC chép nhầm từ `/`).

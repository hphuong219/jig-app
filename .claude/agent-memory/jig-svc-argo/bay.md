# Bẫy — màn Argo

## Cầu
- Mỗi ghi là một kế hoạch (mở → gửi), sống 10 phút; cầu không có endpoint lô. ⟨đọc argo.py::sync_plan⟩
- runner.memo có gộp lời gọi đồng thời cùng khoá (FR-226). (thay bản 02-12 ghi ngược lại) ⟨đọc runner.py::memo⟩
- sync_run xoá đệm argo-app, bảng của env và argo-aws của app; đừng giả định đệm còn sau Sync. ⟨đọc argo.py::sync_run⟩
- [AC-328] hard_refresh gọi find_app TRƯỚC khi xoá đệm bảng; giữ thứ tự này. ⟨đọc argo.py::hard_refresh⟩
- [AC-322] Bộ nhớ sửa được cấp module, chỗ mở luồng hay tiến trình con mới phải có dòng ở pham-vi.md (lead sửa). ⟨đọc tests/pham_vi.py⟩
- [AC-741] Muốn tránh dòng pham-vi.md: để trạng thái trong runner.memory qua runner.memo(new=True). ⟨đọc argo.py::_why_stamp⟩
- [AC-741] Luật L3 cấm ghi thẳng runner.memory ngoài runner.py; đọc bảng MIEN trước, không xin miễn trừ mới. ⟨đọc tests/luong_cau.py::MIEN⟩

## Token và quyền
- [AC-377] Restart pods = DELETE ReplicaSet, quyền cần là can-i delete. ⟨đọc argo_xoa.py⟩
- [AC-377] Argo 3.x: can-i «yes» vẫn có thể 403 khi xoá resource con; bù bằng học từ 403. ⟨đọc plan bỏ phiên PROD, T9⟩
- [AC-734] Đường ghi can-i mới: chụp đệm rồi danh tính TRƯỚC tiến trình con, ghi kèm dem. ⟨đọc argo.py::can_i_put⟩
- [AC-735] Đệm Why? sống qua đổi token: không nạp can-i từ kết quả Why? đã đệm. ⟨đọc argo_xoa.py::open_plan⟩
- Sign in PROD và Forget đều xoá hết đệm (memory.clear). Tôi từng đọc nhầm Forget thành Sign in. ⟨đọc midnight.py::_keep_argo_prod, forget⟩
- [AC-778] migrate_argo_file còn bỏ đệm Keychain cho đăng nhập thường (AC-502); gỡ cửa sổ riêng thì giữ lại lời gọi keychain.forget. ⟨đọc cai_dat.py::migrate_argo_file⟩

## Trang
- [AC-324] Shell đổi được JIG.env giữa lô (nhanEnv bỏ qua busy) → lô dùng E chụp lúc bấm. ⟨đọc ui/jig.js::nhanEnv⟩
- [AC-381] xac_nhan gửi `go`, không phải E: PREPROD trên cụm PROD phải gõ «PROD». (thay bản 02-12) ⟨đọc argo.js::batch⟩
- [AC-325] Mở lại kế hoạch giữa lô phải so với bản đã duyệt trong hộp, không chỉ tên env. ⟨đọc argo.js::planSame⟩
- [AC-319] Phím bảng bỏ qua khi focus ở ô nhập, trừ ô .check. ⟨đọc argo.js⟩
- [AC-327] Toast đóng còn trong DOM 220 ms (lớp out); bấm Details cũng đóng toast tổng. ⟨đọc ui/jig.js::toast⟩

## Cây làm việc
- 2026-12-21 Worktree lead tạo có thể sai gốc: kiểm `git log -1` so với đề bài trước khi sửa.
- 2026-12-22 Mã dở của tôi từng làm đỏ phiếu AC-745 của người khác: chung cây thì báo lead tệp nào đang dở.

# Bẫy đã dính — màn Jenkins

## Token và devops.env
- 2026-12-22 [AC-743] `J.tokens()` tạo devops.env mẫu khi chưa có tệp, Jenkins PROD thành «đã cấu hình». Gọi nó thì kiểm `os.path.exists(J.ENV_FILE)` trước. ⟨đọc skill::tokens⟩
- 2026-12-23 [AC-743] `J.token(key)` gọi `tokens()` khi biến môi trường trống, nên cũng có tác dụng phụ trên. ⟨đọc skill::token⟩
- 2026-12-23 [AC-743] (thay bản 21-12) Pool mới: nạp token hay dựng client ở luồng chính trước pool, kèm điều kiện ở dòng đầu. ⟨đọc waiting_read.py::load_tokens⟩
- 2026-12-08 [AC-359] Không gọi `need()` để kiểm token: nó in hướng dẫn rồi thoát 2. Dùng `K.token_state()`. ⟨đọc jenkins_cfm.py::token_state⟩

## Tạm ngừng cụm 401/403
- 2026-12-22 [AC-742] Lượt nền: 401 tạm ngừng ngay; 403 chỉ khi GET /me cũng hỏng (một lần mỗi tiến trình mỗi cụm). Test đếm GET phải tính thêm /me. ⟨đọc jenkins_cfm.py::Guarded⟩
- 2026-12-21 [AC-506, AC-731] Pool Waiting chỉ cắt build sau ở lượt nền. Refresh (`JIG_KIEM_LAI`) không cắt: 200 ở build sau phải xoá được tạm ngừng. ⟨đọc waiting_read.py::read_cum⟩

## Quyền
- 2026-12-08 [AC-374] Jenkins core không lộ quyền theo job (`buildable` = job bật/tắt). Đừng dò bằng GET `{job}/build`: Jenkins cũ GET là chạy build. ⟨đọc quyen_doc.py⟩

## Đệm và sau khi ghi
- 2026-12-22 [AC-744] `rebuild()`, `begin()` chỉ mở `run_batch`: việc sau POST (bỏ đệm, ghi log) đặt trong `run_batch`. ⟨đọc jenkins.py::run_batch⟩
- 2026-12-22 [AC-744] Bỏ đệm bảng bằng `delete_buffer("bang", starts=True)`; bỏ cả khi không rõ kết quả, giữ đệm khi lỗi rõ. ⟨đọc jenkins.py::drop_table⟩
- 2026-12-08 [AC-373] `runner.memo` không đệm lỗi: cần đệm lỗi thì tự giữ (C-PROD-1: tốt 5 phút, lỗi 30 s ở `client.py`). ⟨đọc runner.py::_settle⟩
- 2026-12-23 [AC-742] Biến cấp module sửa được phải viết thường và có một dòng trong `pham-vi.md` (PRD workspace); viết hoa thì `pham_vi.py` đỏ. ⟨đọc qc/AC-742.md⟩

## Drawer Trigger và hộp Rebuild
- 2026-12-02 [AC-342] Ô tag dùng `<select>`, không datalist: Safari lọc datalist theo giá trị đang có nên chỉ hiện một gợi ý. ⟨đọc jenkins.js::optsOf⟩
- 2026-12-02 [AC-342] `replaceWith` xong phần tử cũ mất cha: lấy `closest('.jk-trow')` trước khi thay. ⟨đọc jenkins.js⟩
- 2026-12-02 [AC-344] `JIG.guard` không có hook kiểm ô thêm: gọi guard không await, lấy `.backdrop` cuối, gắn trình nghe `input` trên `.modal`. ⟨đọc jig.js::guard⟩
- 2026-12-02 [AC-344] Trình nghe gắn sau guard nên khoá lại nút được; Touch ID mở lại nút, nên kiểm lần cuối sau khi guard trả. ⟨đọc jenkins.js::rerun⟩
- 2026-12-02 [AC-344] Câu trong `<p>` hộp guard phải là một nút chữ như prototype; đổi câu thì thay `innerHTML` cả `<p>`. ⟨đọc jenkins.js::rebuildBody⟩
- 2026-12-02 [AC-343] Thêm lời gọi trước guard thì cần đáp giả ở so_dom.cjs và trang_thai.cjs. Tệp test: nhờ QC. ⟨đọc hai tệp đó⟩

## Cây làm việc
- 2026-12-21 [AC-731] Worktree lead mở có thể sai gốc: so `git log -1` với sha đề bài trước khi sửa; lệch và cây sạch thì `git reset --hard <sha đề bài>`.
- 2026-12-22 [AC-742, 743] Nhiều AC chung một cây: bàn giao ghi rõ tệp của AC mình; test đỏ thì xem có do AC khác không. ⟨đọc qc/AC-743.md⟩

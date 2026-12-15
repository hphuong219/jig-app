# Bẫy đã dính — màn Jenkins
- 2026-12-02 [AC-342] Ô ref drawer Trigger: dùng <select>, KHÔNG datalist — Safari lọc datalist theo giá trị đang có nên ô điền sẵn chỉ hiện 1 gợi ý.
- 2026-12-02 DOM giả: replaceWith xong phần tử cũ mất cha → lấy closest('.jk-trow') TRƯỚC khi thay.
- 2026-12-02 [AC-344] JIG.guard (ui/jig.js, chủ vo) không có hook kiểm ô thêm: gọi guard KHÔNG await (await codeMode() trước), lấy .backdrop cuối, addEventListener('input') trên .modal.
- 2026-12-02 [AC-344] Trình nghe thêm chạy sau trình nghe của guard nên khoá lại nút được; Touch ID mở lại nút → kiểm lần cuối sau khi guard trả.
- 2026-12-02 [AC-344] Đo 1:1: câu trong <p> hộp guard phải là MỘT nút chữ như prototype (chèn <span> = lệch nhãn); đổi câu thì thay innerHTML cả <p>.
- 2026-12-02 [AC-343] Thêm đường đọc trước guard → PHẢI thêm đáp giả vào so_dom.cjs VÀ trang_thai.cjs, không thì jenkins_1_1_dom treo. Đáp params rỗng + giong=true → câu y prototype.
- 2026-12-08 [AC-374] Jenkins core không lộ quyền theo job (/me, /whoAmI chỉ id, authorities; `buildable` = job bật/tắt). ĐỪNG dò quyền bằng GET {job}/build: Jenkins cũ GET là chạy build.
- 2026-12-08 [AC-359] Kiểm token bằng J.token() trước, không gọi need() (sys.exit 2 + in guide).
- 2026-12-08 [AC-373] runner.memo KHÔNG đệm lỗi → đệm C-PROD-1 (5 phút tốt/30 s lỗi) tự giữ trong client.py.

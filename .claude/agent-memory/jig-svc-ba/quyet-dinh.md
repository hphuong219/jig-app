# Điều Authority đã chốt về người dùng và phạm vi
- 2026-11-17 Chương trình trên Host chạy tiếp khi ssh đứt, bằng tmux có sẵn trên Host: do Authority yêu cầu (memlog PRD gốc, AC-114). Cùng ngày chốt chưa bỏ tmux trên Mac, xét lại sau khi gỡ ttyd (Q20, prd-jig-terminal-pty).
- 2026-11-20 Chỉ người dùng trong tổ chức; bỏ khách ngoài và mục đích bán (personas §0).
- 2026-11-20 SSH cho mọi vai; công cụ trên Mac chỉ hỏi khi mở Host lần đầu (personas §2).
- 2026-11-23 Chỉ P-OPS quyết và áp dụng thay đổi lên PROD (personas, P-OPS). [?] phiên PROD riêng đã bỏ từ 08/12, tài liệu chân dung chưa sửa theo.
- 2026-12-17 Tăng tốc phải giảm thời gian chờ thật; không che bằng dữ liệu cũ.
- 2026-12-23 Việc gấp cần đường nhanh, không chờ đủ quy trình: BA không chen vào hot-fix.
- 2026-12-24 Bỏ nhóm «có thể là env, chưa nhận ra» ở Compare, vì đo ra toàn báo sai; thay bằng hỏi từng key lúc dán và nhận nốt key còn sót.
- 2026-12-28 Làm một màn SSH song song để thử cách giữ phiên khác tmux; màn SSH đang dùng tmux không được bị ảnh hưởng (prd-jig-ssh-song-song-2026-12-28). «bỏ tmux trên Mac trước, Host vẫn giữ tmux» (Authority, 09:50). Bộ giữ phiên của Jig trên Host: chưa duyệt.
- 2026-12-23 Authority duyệt tạo vai BA, mức senior. Authority chốt: chưa cần vai PO, Authority tự quyết sản phẩm.

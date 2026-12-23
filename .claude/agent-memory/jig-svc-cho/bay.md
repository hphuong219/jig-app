# Bẫy ở Waiting
- 2026-12-08 [AC-373] Waiting không có nút Approve theo dòng: dòng có checkbox, Approve/Reject nằm trên thanh lô. PRD viết «Approve của dòng» thì dịch sang checkbox.
- 2026-12-08 [AC-376] PRD bỏ phiên PROD đánh số lại sau Q1: cho là AC-376 (gộp 361), 377, 378, phần 389/390; xet/jig-svc-cho.md còn số CŨ 373–375.
- 2026-12-08 [AC-376] trang_thai.cjs (đo 1:1 jk-prod) phải có prod san_sang + quyen.submit, không thì hàng PROD tắt và lệch prototype.
- 2026-12-22 [Q-F] Chặn PROD ở route cũ so env=='PROD' (approve.py:55), lệch «PROD = cum prod» của Waiting: nghi PREPROD cụm prod lọt qua /duyet. Gỡ route thì hết.

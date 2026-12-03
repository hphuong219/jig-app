# Plan: hiệu năng Git (2026-12-02)
Hai chuỗi chạy song song (khác tệp):
| Thứ tự | AC | Chủ | Cỡ | Phụ thuộc | Kiểm |
|---|---|---|---|---|---|
| L1 | AC-348 gộp lượt đọc trùng | jig-svc-loi | S–M | — | test runner (2 request song song → 1 tiến trình); `make check` Mac; e2e các màn |
| L2 | AC-349 bản cũ + làm mới nền (khoá tự khai) | jig-svc-loi | M | AC-348 | test runner; e2e Git |
| G1 | AC-345 vẽ Open trước, mở màn không `moi=1` | jig-svc-git | S | — | test DOM giả + e2e Git, đo ms trên Mac |
| G2 | AC-347 ngăn kéo MR song song + đệm + xoá đệm khi ghi | jig-svc-git | S–M | G1 (cùng git.js/mr.py) | test cầu + đo ms |
| G3 | AC-346 bớt N+1 + giữ kết nối trong một lượt | jig-svc-git | M | G2 (cùng gl_cmd) | test gl_cmd giả + đo curl Mac |
| G4 | bật `cu_toi_da` cho khoá MR | jig-svc-git | S | L2, G3 | gộp vào AC-349 phía git nếu cần |
Đường găng: G1 → G2 → G3 (git). Đo ngưỡng trên Mac với classforme.

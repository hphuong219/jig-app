# Plan: Ports SSH (2026-12-02)
Một chủ (`jig-svc-ssh`), cả ba AC sửa `man/ssh/trang/sh.js` nên tuần tự. Tệp:dòng lấy từ `xet/jig-svc-ssh.md`; phiên LÀM tự lập chi tiết trong AC đầu, ghi `plan/jig-svc-ssh.md` nếu cần.
| Thứ tự | AC | Cỡ | Phụ thuộc | Test / e2e |
|---|---|---|---|---|
| 1 | AC-336 bảng Forwarded | M | — | `man/ssh/tests/ssh_d19.test.cjs`, `ssh_midnight.test.cjs`; e2e `tests/e2e_ssh_midnight_wk.sh` trên Mac |
| 2 | AC-337 Listening, ô thêm cổng | M | AC-336 | như trên |
| 3 | AC-338 số cổng trên hàng tab | S | AC-336 | như trên; mã §9 M-S14 (lead thêm) |
Đường găng: 336 → 337 → 338. Chạy song song với chuỗi Argo (không chung tệp).

# MIG-3 — migration chạm bảng đã có không đặt `lock_timeout`

**Mức**: vừa · **mode**: warn · **ngôn ngữ**: SQL (goose) · **luật**: [`M3`](../../luat/GO-KHOA-NHAT-QUAN.md#m3)

**Luật**: migration có DDL trên bảng đã có thì đặt `SET lock_timeout = '5s'` và `SET statement_timeout = '60s'` ở đầu nửa Up. Câu `CONCURRENTLY`/`VALIDATE` thì để `statement_timeout = 0`. Hỏng ⇒ chạy lại có backoff.

**Vì sao**: DDL cần ACCESS EXCLUSIVE sẽ xếp hàng sau query đang chạy, và **mọi** query tới sau (kể cả SELECT) xếp hàng sau nó. Một ALTER chờ 30 giây là 30 giây đứng cả bảng.

**⚠ Với file `NO TRANSACTION`**: nếu goose chạy từng câu qua pool, câu `SET` có thể rơi vào connection khác và không có tác dụng (chưa thử thật trên goose). Chắc nhất là đặt ở role hoặc DSN của migrator: `ALTER ROLE cfm_migrator SET lock_timeout = '5s'`, hoặc `options=-c lock_timeout=5s` trong DSN. Khi đã đặt ở role/DSN thì mục này được phép tắt.

**Bộ dò**: file migration có DDL (ALTER TABLE, CREATE/DROP INDEX không CONCURRENTLY, CREATE TRIGGER) trên bảng không tạo trong cùng file mà không có `lock_timeout`. Báo một lần mỗi file.

**Đối chiếu**:
- squawk `require-lock-timeout` + `require-statement-timeout` ra 85 file trên nửa Up, còn bộ dò này ra 62.
- 23 file chênh là file chỉ chạm bảng vừa tạo, ở đó không có traffic nào để nghẽn.
- Nguồn: squawkhq.com/docs/require-timeout-settings, gocardless.com/blog/zero-downtime-postgres-migrations-the-hard-parts/.

**Sinh từ**: review kiến trúc 12/10/2026. Đo trên main `e4887f46`: 62 file. Trong cả `srcroot/` không có chỗ nào đặt `lock_timeout`.

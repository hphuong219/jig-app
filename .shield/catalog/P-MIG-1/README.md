# MIG-1 — `CREATE INDEX` trên bảng đã có không `CONCURRENTLY`

**Mức**: nặng · **mode**: warn · **ngôn ngữ**: SQL (goose) · **luật**: [`M1`](../../luat/GO-KHOA-NHAT-QUAN.md#m1)

**Luật**: index trên bảng đã có dữ liệu dùng `CREATE INDEX CONCURRENTLY`. Lệnh này đặt ở **file riêng** có `-- +goose NO TRANSACTION`, mỗi file một câu.

**Vì sao**:
- `CREATE INDEX` thường giữ khoá SHARE, chặn mọi lượt ghi suốt lúc dựng index.
- `CONCURRENTLY` không chạy được trong transaction block. goose bọc mỗi file trong một tx, nên thiếu `NO TRANSACTION` là migration chết.
- Dựng index hỏng giữa chừng để lại index **INVALID**, và `IF NOT EXISTS` sẽ bỏ qua nó. Vì vậy cần kiểm `pg_index.indisvalid`, rồi `DROP INDEX CONCURRENTLY` và tạo lại.

**Mẫu sai** (nguyên văn `governance-trust/migrations/00003_public_store_ratings.sql:3`):
```sql
CREATE INDEX ratings_cong_khai_cua_hang_theo_sao ON ratings (channel_id, source_store_id, score DESC, rated_at DESC, id DESC)
```

**Mẫu đúng**:
```sql
-- +goose NO TRANSACTION
-- +goose Up
CREATE INDEX CONCURRENTLY IF NOT EXISTS ratings_cong_khai_cua_hang_theo_sao ON ratings (…);
```

**Bộ dò**:
- Chỉ đọc nửa `-- +goose Up`, bỏ thân `$$`.
- Báo `CREATE [UNIQUE] INDEX` không CONCURRENTLY trên bảng **không** tạo trong cùng file.
- Báo `CONCURRENTLY` khi file thiếu `NO TRANSACTION`.

**Đối chiếu**:
- squawk `require-concurrent-index-creation` + `ban-concurrent-index-creation-in-transaction`. Khi chạy với `assume_in_transaction = true` (`shield/luat/squawk.toml`), squawk ra 22 chỗ, gồm 21 chỗ của bộ dò này và 1 chỗ ở nửa Down.
- Chạy không có cờ đó, squawk báo thêm 118 chỗ trên bảng vừa tạo; tất cả đều oan.
- Nguồn: postgresql.org/docs/current/sql-createindex.html, pressly.github.io/goose/documentation/annotations/.

**Sinh từ**: review kiến trúc 12/10/2026. Đo trên main `e4887f46`: 21 chỗ.

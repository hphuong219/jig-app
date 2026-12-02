# MIG-2 — thêm ràng buộc trên bảng đã có mà kiểm cả bảng dưới khoá

**Mức**: nặng · **mode**: warn · **ngôn ngữ**: SQL (goose) · **luật**: [`M2`](../../luat/GO-KHOA-NHAT-QUAN.md#m2)

**Luật** (chỉ áp cho bảng đã có, tức không tạo trong cùng file):

| Thêm gì | Làm thế nào |
|---|---|
| FK / CHECK | `ADD CONSTRAINT … NOT VALID`, rồi `VALIDATE CONSTRAINT` ở **migration sau** |
| UNIQUE / PK | `CREATE UNIQUE INDEX CONCURRENTLY`, rồi `ADD CONSTRAINT … USING INDEX` |
| NOT NULL | `CHECK (c IS NOT NULL) NOT VALID` → `VALIDATE` → `SET NOT NULL` (từ PG18 có `NOT NULL … NOT VALID`) |

**Vì sao**:
- Kiểm FK/CHECK quét cả bảng trong lúc giữ khoá. FK khoá thêm bảng được tham chiếu (SHARE ROW EXCLUSIVE trên cả hai bảng).
- `VALIDATE` chỉ cần SHARE UPDATE EXCLUSIVE, nên đọc/ghi vẫn chạy.
- `ADD … NOT VALID` vẫn lấy khoá mạnh trong một khoảnh khắc, nên vẫn cần `lock_timeout` (MIG-3).

**Mẫu sai** (nguyên văn `storefront-catalog/migrations/00021_moderation_round.sql:25`):
```sql
ALTER TABLE store_approval_requests ADD CONSTRAINT ck_store_approval_requests_moderation_round CHECK (moderation_round >= 1)
```

**Bộ dò**: `ALTER TABLE <bảng đã có>` gặp một trong các trường hợp sau:
- `ADD` có `FOREIGN KEY|REFERENCES|CHECK(` mà không `NOT VALID`;
- `ADD UNIQUE|PRIMARY KEY` không `USING INDEX`;
- `SET NOT NULL`.

**Đối chiếu**:
- squawk `constraint-missing-not-valid`, `adding-foreign-key-constraint`, `adding-not-nullable-field`, `disallowed-unique-constraint`: trên nửa Up có 44/59 chỗ trùng đúng câu.
- Phần còn lại là cùng câu nhưng squawk báo ở dòng chứa từ khoá. Riêng `ADD COLUMN … CHECK (…)` thì squawk **không** bắt, dù tài liệu ALTER TABLE ghi «thêm CHECK phải quét bảng để kiểm».
- Nguồn: postgresql.org/docs/current/sql-altertable.html, github.com/ankane/strong_migrations.

**Sinh từ**: review kiến trúc 12/10/2026. Đo trên main `e4887f46`: 59 chỗ.

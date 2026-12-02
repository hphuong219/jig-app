# MIG-4 — backfill dữ liệu trên bảng đã có ngay trong migration

**Mức**: vừa · **mode**: warn · **ngôn ngữ**: SQL (goose) · **luật**: [`M4`](../../luat/GO-KHOA-NHAT-QUAN.md#m4)

**Luật**: migration chỉ đổi schema. Backfill chạy ở **job theo lô** với các điều kiện sau:
- lô theo keyset (`WHERE id > $last ORDER BY id LIMIT 1000`);
- mỗi lô commit riêng;
- chạy lại được (idempotent);
- có nghỉ giữa các lô.

**Vì sao**: goose chạy mỗi file trong **một** transaction lúc pod khởi động (`shared/db.DiCu`). Câu `UPDATE` cả bảng giữ khoá dòng trên toàn bộ dữ liệu suốt tx đó và chặn traffic thật. Nó cũng sinh dead tuple hàng loạt.

**Mẫu sai** (nguyên văn `order-fulfilment/migrations/00013_waiting_enrollment.sql:9`):
```sql
UPDATE orders SET status = 'WAITING_ENROLLMENT' WHERE status = 'SENT_TO_STORE'
```

**Bộ dò**: nửa Up có `UPDATE … SET`, `DELETE FROM` hoặc `INSERT … SELECT` trên bảng không tạo trong cùng file. Không tính thân `$$` của trigger, và không tính seed `INSERT … VALUES`.

**Ngoại lệ chấp nhận được**: bảng cấu hình nhỏ (vài chục dòng). Ghi chú `-- MIG-4: bảng nhỏ, <số dòng>` để người đọc biết đã cân nhắc. Bộ dò vẫn báo; cảnh báo kiểu warn là đủ.

**Đối chiếu**: không công cụ nào phát hiện tốt việc này; strong_migrations cũng chỉ khuyên, không chặn. Nguồn: github.com/ankane/strong_migrations («Backfilling data»).

**Sinh từ**: review kiến trúc 12/10/2026. Đo trên main `e4887f46`: 36 chỗ.

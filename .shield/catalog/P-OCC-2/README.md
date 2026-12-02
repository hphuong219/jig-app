# OCC-2 — tăng `version` nhưng không so (version trang trí)

**Mức**: vừa · **mode**: warn · **ngôn ngữ**: Go · **luật**: [`K1`, `K5`](../../luat/GO-KHOA-NHAT-QUAN.md#k1)

**Luật**: lượt ghi **một dòng** có tăng `version` phải có một trong ba thứ:
- `version = ?` trong WHERE (lạc quan);
- khoá dòng `FOR UPDATE`/advisory trong cùng tx (bi quan);
- so phiên bản nguồn **trong SQL** (`… WHERE t.source_version < EXCLUDED.source_version`).

**Vì sao**: đọc bản đang có, so `source_version` trong Go, rồi `UPDATE … WHERE id = ?` là TOCTOU. Hai consumer (hoặc hai replica) cùng đọc bản cũ, cùng qua phép so, và bản đến sau ghi đè bản đến trước (lost update). Còn lượt ghi theo `id` không so version thì làm cột `version` chỉ còn tác dụng trang trí.

**Mẫu sai** (nguyên văn `file-asset/adapter/postgres/repos.go:156-162`):
```go
Where("id = ?", id).Updates(map[string]any{"status": string(st), "version": gorm.Expr("version + 1")})
```

**Mẫu đúng**: `Where("id = ? AND version = ?", id, expected)` + RowsAffected; hoặc upsert có điều kiện:
```sql
INSERT … ON CONFLICT (channel_id, source_id) DO UPDATE SET … , version = t.version + 1
WHERE t.source_version < EXCLUDED.source_version
```

**Bộ dò**:
- Hàm Go có tăng version và có lượt ghi một dòng (`id = ?`, `dkID`, `Save`, `ON CONFLICT`).
- Trong hàm không có `version = ?`, `FOR UPDATE`, `clause.Locking`, advisory, hay so `source_*version` trong SQL.
- Miễn: cập nhật hàng loạt theo tập (`path LIKE`, `teacher_page_id = ?`). Đó là bump có chủ ý để mọi bản cũ nhận 409.

**Đối chiếu best practice**: Postgres READ COMMITTED đánh giá lại WHERE khi gặp dòng vừa bị sửa. Chỉ điều kiện nằm **trong** câu UPDATE mới an toàn; phép so trong Go thì không. Nguồn: postgresql.org/docs/current/transaction-iso.html. Stripe webhooks khuyên xếp thứ tự event theo version của aggregate, không theo timestamp.

**Sinh từ**: review kiến trúc 12/10/2026 (STF #3, FIL #3). Đo trên main `e4887f46`: 17 chỗ, gồm FIL 1 và STF 16. Nhóm (a) là upsert từ nguồn so trong Go: `catalog_repos.go:74`, `catalog_public_repos.go:63`, `repos.go:232,1102`, `teacher_competency_repo.go:156`, `teacher_review_repo.go:159,181`… Nhóm (b) là ghi quản trị theo id: `pricing_repos.go:132,158`, `taxonomy_repos.go:260,314`, `contract_store_repo.go:140,202,265`…

**Giới hạn**: không biết bên gọi đã khoá dòng ở hàm khác trong cùng tx hay chưa. Gặp ca đó thì chuyển phép khoá vào cùng hàm repo, hoặc ghi chú `// OCC-2: khoá ở <hàm>` và chấp nhận cảnh báo.

# PAGE-1 — ORDER BY thiếu tie-breaker khi có LIMIT/OFFSET

**Mức**: nặng · **mode**: block · **ngôn ngữ**: Go (GORM và SQL thô)

**Luật**: mọi truy vấn có `Limit`/`Offset` phải kết chuỗi sắp xếp bằng một cột unique, thường là `id`. Chuẩn `deterministic-pagination`.

**Vì sao**: SA đo trên hệ sống: cùng một trang, hai plan, 0/20 dòng trùng nhau, mất trọn 20 hồ sơ trên hàng đợi kiểm duyệt. Điều kiện kích hoạt là nhiều dòng chung `created_at`, tức hành vi bình thường của đồng bộ theo lô. 13/16 site trong repo đã đúng, đội biết luật, ba site thủng.

**Mẫu sai** (`repos.go:240`, `teacher_review_repo.go:261`):
```go
Order("updated_at DESC").Limit(limit).Offset(offset)
q.Order(`CASE ... END`).Order("r.received_at ASC"); q = q.Limit(f.Limit).Offset(f.Offset)
```

**Mẫu đúng** (`repos.go:881`, `integration .../repos.go:260`): `Order("created_at DESC, id DESC").Limit(...)`.

**Cách sửa một câu**: thêm `, id DESC` vào cuối mọi Order có Limit/Offset.

**Bộ dò**: theo từng hàm top-level; hàm có `Limit(`/`Offset(`/`LIMIT` và có `Order(...)` hoặc `ORDER BY` mà không biểu thức sắp xếp nào chứa cột `id` → phát hiện tại dòng Order cuối. Hàm không phân trang thì bỏ qua dù thiếu id.

**Giới hạn**: `Order(biến)` như `statusPriority` không đọc được nội dung; tie-breaker nằm trong biến sẽ báo oan. Ghi allowlist có tên nếu gặp.

**Sinh từ**: review-techlead §4.1, §4.2; p2-sa-db dòng 496; D-09 trong sổ nợ vòng 5.

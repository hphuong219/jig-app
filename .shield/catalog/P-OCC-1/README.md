# OCC-1 — sentinel `version = 0` tắt khoá lạc quan

**Mức**: nặng · **mode**: warn · **ngôn ngữ**: Go · **luật**: [`K1`](../../luat/GO-KHOA-NHAT-QUAN.md#k1)

**Luật**: đường ghi có màn hình phải mang version **bắt buộc**. Thiếu version thì trả 400. Đường nội bộ không cần khoá thì tách method riêng.

**Vì sao**: `WHERE version = ?` chỉ được thêm «khi version ≠ 0». Trường `version` trong JSON lại không bắt buộc. Vì vậy client bỏ trống là ghi đè vô điều kiện: chính lỗi lost-update mà khoá sinh ra để chặn. Plugin `gorm.io/plugin/optimisticlock` cũng có hành vi này (version 0 thì bỏ kiểm), nên **không dùng plugin trần**.

**Mẫu sai** (nguyên văn `identity-account/adapter/postgres/repo_vong6.go:81`):
```go
if expectedVersion != 0 {
    q = q.Where("version = ?", expectedVersion)
}
```

**Mẫu đúng**: `Where("id = ? AND version = ?", id, expected)` vô điều kiện; `RowsAffected == 0` ⇒ `ErrVersionConflict` (409).

**Bộ dò**: `if …Version != 0 {` / `> 0 {`, và trong 4 dòng sau có `version = ?`.

**Đối chiếu best practice**: github.com/go-gorm/optimisticlock (README: version 0 bỏ kiểm, không báo lỗi khi RowsAffected = 0). RFC 9110 §13.1.1 / RFC 6585 §3: thiếu điều kiện thì trả 428, nếu đi theo ETag/If-Match.

**Sinh từ**: review kiến trúc 12/10/2026. Đo trên main `e4887f46`: 3 chỗ (IDN `repo_vong6.go:81`, `repo_ho_so.go:128,223`).

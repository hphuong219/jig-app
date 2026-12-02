# IB-1 — OnConflict DoNothing trên bảng inbox

**Mức**: nặng · **mode**: block · **ngôn ngữ**: Go (GORM)

**Luật**: dedup inbox phải là insert-first. Ghi `inbox(event_id)` là việc đầu tiên trong transaction, trùng thì để UNIQUE nổ lỗi 23505 rồi rollback. Không được `OnConflict{DoNothing: true}`.

**Vì sao**: `DoNothing` biến ràng buộc UNIQUE từ "báo cho tôi biết ai đã xử rồi để rollback" thành "im lặng bỏ qua". Với isolation READ COMMITTED và hai consumer song song (rebalance, hai replica): cả hai đọc `Seen = false`, cả hai ghi projection và outbox, cả hai commit. Tác dụng phụ nhân đôi, không test fake nào bắt được vì fake là `map`.

**Mẫu sai** (nguyên văn `storefront-catalog/adapter/postgres/repos.go:953-956`):
```go
func (r *inboxRepo) Mark(ctx context.Context, m *domain.InboxMessage) error {
	return r.db.WithContext(ctx).Clauses(clause.OnConflict{DoNothing: true}).
		Create(&inboxRow{...}).Error
}
```

**Mẫu đúng**:
```go
err := r.db.WithContext(ctx).Create(&inboxRow{...}).Error
if isUniqueViolation(err) { return port.ErrAlreadySeen }
```

**Cách sửa một câu**: bỏ `DoNothing`, bắt SQLSTATE 23505 bằng một helper dùng chung cho mọi boundary, rollback và coi là đã xử.

**Bộ dò**: dòng có `OnConflict{...DoNothing: true}` và trong cửa sổ ±4 dòng có chữ `inbox`. Bỏ qua `_test.go` và `generated.go`.

**Sinh từ**: review-techlead §9.3b và QĐ-3; nghiệm thu D-07 trong sổ nợ vòng 5.

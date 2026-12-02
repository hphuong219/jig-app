// Mẫu âm: insert-first, để unique violation nổ; DoNothing hợp lệ ở bảng KHÔNG phải sổ nhận event.
package postgres

type inboxRepo struct{ db *gorm.DB }

// Mark — ghi trước, trùng thì trả lỗi 23505 cho tầng trên rollback.
func (r *inboxRepo) Mark(ctx context.Context, m *domain.InboxMessage) error {
	err := r.db.WithContext(ctx).
		Create(&inboxRow{EventID: m.EventID, EventType: m.EventType, ConsumedAt: time.Now().UTC()}).Error
	if isUniqueViolation(err) {
		return port.ErrAlreadySeen
	}
	return err
}

// ---------------------------------------------------------------------------
// Bảng tag: upsert bằng DoNothing là hợp lệ, không có ngữ nghĩa dedup event.
// ---------------------------------------------------------------------------

type tagRepo struct{ db *gorm.DB }

func (r *tagRepo) Ensure(ctx context.Context, name string) error {
	return r.db.WithContext(ctx).Clauses(clause.OnConflict{DoNothing: true}).
		Create(&tagRow{Name: name}).Error
}

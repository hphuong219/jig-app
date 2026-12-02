package postgres

// Hình dạng governance-trust/adapter/postgres/kho.go:349.
func (r *repo) ListUnpublished(ctx context.Context, limit int) ([]TinChoPhat, error) {
	var rows []outboxRow
	err := r.tx.WithContext(ctx).Raw(`SELECT * FROM outbox_messages WHERE published_at IS NULL
		ORDER BY id LIMIT ? FOR UPDATE SKIP LOCKED`, limit).Scan(&rows).Error
	return toTin(rows), err
}

func (r *outboxRepo) ClaimBatch(ctx context.Context, limit int) ([]outboxRow, error) {
	var rows []outboxRow
	err := r.db.WithContext(ctx).Clauses(clause.Locking{Strength: "UPDATE", Options: "SKIP LOCKED"}).
		Where("published_at IS NULL").Limit(limit).Find(&rows).Error
	return rows, err
}

// Không phải hàm quét hàng đợi: tên khác.
func (r *outboxRepo) MarkPublished(ctx context.Context, ids []int64) error {
	return r.db.WithContext(ctx).Model(&outboxRow{}).Where("id IN ?", ids).Update("published_at", time.Now()).Error
}

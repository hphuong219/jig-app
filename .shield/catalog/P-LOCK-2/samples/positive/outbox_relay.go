package postgres

// Nguyên văn hình dạng integration-data-sync/adapter/postgres/repos.go:587 (main e4887f46).
func (r *outboxRepo) ListUnpublished(ctx context.Context, limit int) ([]domain.OutboxMessage, error) {
	var rows []outboxRow
	if err := r.db.WithContext(ctx).Where("published_at IS NULL").Order("id").Limit(limit).Find(&rows).Error; err != nil {
		return nil, err
	}
	return toDomain(rows), nil
}

func (d *deliveryRepo) DenHan(ctx context.Context, moc time.Time, limit int) ([]domain.Delivery, error) {
	var rows []deliveryRow
	err := d.db.WithContext(ctx).Raw(`SELECT * FROM deliveries WHERE status = 'queued' AND next_at <= ? ORDER BY id LIMIT ? FOR UPDATE`, moc, limit).Scan(&rows).Error
	return toDeliveries(rows), err
}

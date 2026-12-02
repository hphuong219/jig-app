// Mẫu âm: có tie-breaker `id`, hoặc không phân trang. Nguồn hai hàm đầu:
// storefront-catalog/adapter/postgres/repos.go:877-884 và integration-data-sync/adapter/postgres/repos.go:257-264
package postgres

func (r *moderationRepo) ListByTarget(ctx context.Context, t domain.ModerationTargetType, targetID int64) ([]domain.ModerationCase, error) {
	var rows []moderationRow
	err := r.db.WithContext(ctx).
		Where("target_type = ? AND target_id = ?", string(t), targetID).
		Order("occurred_at DESC, id DESC").Find(&rows).Error
	if err != nil {
		return nil, err
	}
	return mapRows(rows, moderationRow.toDomain), nil
}

func (r *deliveryRepo) List(ctx context.Context, f port.DeliveryFilter) ([]domain.Delivery, error) {
	var rows []deliveryRow
	err := r.applyFilter(ctx, f).
		Order(statusPriority).Order("created_at DESC, id DESC").
		Limit(f.Limit).Offset(f.Offset).Find(&rows).Error
	if err != nil {
		return nil, err
	}
	return mapRows(rows, deliveryRow.toDomain), nil
}

func (r *outboxRepo) Pending(ctx context.Context, limit int) ([]domain.OutboxMessage, error) {
	var rows []outboxRow
	err := r.db.WithContext(ctx).Where("published_at IS NULL").
		Order("id").Limit(limit).Find(&rows).Error
	return mapRows(rows, outboxRow.toDomain), err
}

func (r *rawRepo) Page(ctx context.Context, limit, offset int) ([]row, error) {
	var rows []row
	err := r.db.Raw("SELECT * FROM t ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?", limit, offset).Scan(&rows).Error
	return rows, err
}

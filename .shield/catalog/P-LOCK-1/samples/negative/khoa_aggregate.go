package postgres

// Nguyên văn storefront-catalog/adapter/postgres/lop_hoc.go:17 và governance-trust kho.go:39.
func (r *contractStoreRepo) LockClassroom(ctx context.Context, channel, key string) error {
	return r.db.WithContext(ctx).Exec("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", "lh:"+channel+":"+key).Error
}

func (r *repo) Khoa(ctx context.Context, khoa string) error {
	return r.tx.WithContext(ctx).Exec("SELECT pg_advisory_xact_lock(hashtextextended(?, 17))", khoa).Error
}

// Khoá theo đơn, kèm kênh — có định danh aggregate.
func khoaDon(tx *gorm.DB, channel, orderID string) error {
	return tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", "order|"+channel+"|"+orderID).Error
}

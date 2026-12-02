package postgres

// Nguyên văn order-fulfilment/adapter/postgres/kho_hop_dong_don.go:20 và
// storefront-catalog/adapter/postgres/pricing_repos.go:79 (main e4887f46).
func (k KhoHopDongDon) GiaoDichHopDong(ctx context.Context, channel string, fn func(port.TxHopDongDon) error) error {
	return k.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", "order-contract|"+channel).Error; err != nil {
			return err
		}
		return fn(txHopDongDon{tx})
	})
}

func (r *pricingModelRepo) KhoaKiemChongLan(ctx context.Context) error {
	return r.db.WithContext(ctx).Exec("SELECT pg_advisory_xact_lock(hashtext('pricing_models.overlap'))").Error
}

package postgres

func (a *accountWriteRepo) DatTrangThai(ctx context.Context, id string, den domain.AccountStatus, expectedVersion int) error {
	if expectedVersion <= 0 {
		return domain.ErrThieuVersion
	}
	res := a.db.WithContext(ctx).Model(&accountRow{}).
		Where("id = ? AND version = ?", id, expectedVersion).
		Updates(map[string]any{"status": string(den), "version": gorm.Expr("version + 1")})
	if res.RowsAffected == 0 {
		return domain.ErrVersionConflict
	}
	return res.Error
}

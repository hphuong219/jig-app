package postgres

// Nguyên văn hình dạng file-asset/adapter/postgres/repos.go:156-162 (main e4887f46).
func (r *assetRepo) SetStatus(ctx context.Context, id string, st domain.Status) error {
	return r.db.WithContext(ctx).Model(&assetRow{}).Where("id = ?", id).
		Updates(map[string]any{
			"status": string(st), "version": gorm.Expr("version + 1"),
		}).Error
}

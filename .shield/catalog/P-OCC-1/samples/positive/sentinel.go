package postgres

// Nguyên văn identity-account/adapter/postgres/repo_vong6.go:81 và repo_ho_so.go:128 (main e4887f46).
func (a *accountWriteRepo) DatTrangThai(ctx context.Context, id string, den domain.AccountStatus, expectedVersion int) error {
	q := a.db.WithContext(ctx).Model(&accountRow{}).Where("id = ?", id)
	if expectedVersion != 0 {
		q = q.Where("version = ?", expectedVersion)
	}
	return q.Updates(map[string]any{"status": string(den), "version": gorm.Expr("version + 1")}).Error
}

func (h *hoSoRepo) CapNhat(ctx context.Context, in port.HoSoInput) error {
	q := h.db.WithContext(ctx).Model(&accountRow{}).Where("id = ?", in.AccountID)
	if in.Version > 0 {
		q = q.Where("version = ?", in.Version)
	}
	return q.Updates(map[string]any{"display_name": in.Ten}).Error
}

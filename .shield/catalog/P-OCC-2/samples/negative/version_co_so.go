package postgres

func (r *taxonomyRepo) UpdateWithVersion(ctx context.Context, n *domain.TaxonomyNode, expected int64) error {
	res := r.db.WithContext(ctx).Model(&taxonomyNodeRow{}).
		Where(dkIDVaVersion, n.ID, expected).
		Updates(map[string]any{"name": n.Name, "version": gorm.Expr(bieuThucTangVersion)})
	if res.RowsAffected == 0 {
		return domain.ErrVersionConflict
	}
	return res.Error
}

// Khoá dòng trong cùng tx — bi quan, hợp lệ.
func (t txDon) DoiTrangThai(id, den string) error {
	if err := t.tx.Exec("SELECT id FROM orders WHERE id = ? FOR UPDATE", id).Error; err != nil {
		return err
	}
	return t.tx.Exec("UPDATE orders SET status = ?, version = version + 1 WHERE id = ?", den, id).Error
}

// Nguồn ngoài: thứ tự theo phiên bản nguồn.
func (r *repo) UpsertTuNguon(ctx context.Context, row saleRow) error {
	return r.db.Exec(`INSERT INTO sale_models (id, body, source_version, version) VALUES (?, ?, ?, 1)
		ON CONFLICT (id) DO UPDATE SET body = EXCLUDED.body, version = sale_models.version + 1
		WHERE sale_models.source_version < EXCLUDED.source_version`, row.ID, row.Body, row.SourceVersion).Error
}

// Dựng giá trị, không ghi.
func toDomain(r row) domain.X { return domain.X{Version: r.Version + 1} }

// Dây chuyền theo tập: bump để mọi bản cũ của nhánh con nhận 409 — có chủ ý.
func (r *taxonomyRepo) SetStatusSubtree(ctx context.Context, node *domain.TaxonomyNode, st domain.NodeStatus) (int64, error) {
	res := r.db.WithContext(ctx).Model(&taxonomyNodeRow{}).
		Where("path LIKE ? AND status <> ?", node.Path+"%", string(st)).
		Updates(map[string]any{"status": string(st), "version": gorm.Expr(bieuThucTangVersion)})
	return res.RowsAffected, res.Error
}

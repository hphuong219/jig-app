// Mẫu dương TỔNG HỢP theo mô tả TONG-HOP §B.2 và §C1.1 về catalog_repos.go:94 của viper vòng 4:
// "So JSONB bằng chuỗi thô ⇒ changed luôn true". Snapshot cfm-clean chưa có file này.
package postgres

func (r *catalogRepo) UpsertProduct(ctx context.Context, p domain.Product) (bool, error) {
	var row productRow
	if err := r.db.WithContext(ctx).Where("source_id = ?", p.SourceID).First(&row).Error; err != nil {
		return false, err
	}
	changed := string(encodeJSON(p.Detail)) != string(row.Detail)
	if changed {
		row.ApprovalStatus = "pending"
	}
	return changed, r.db.WithContext(ctx).Save(&row).Error
}

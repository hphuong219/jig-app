// Mẫu âm: so cấu trúc qua sameContent; string(b) so với literal là hợp lệ.
package postgres

func sameContent(a, b []byte) bool {
	var x, y any
	if json.Unmarshal(a, &x) != nil || json.Unmarshal(b, &y) != nil {
		return false
	}
	return reflect.DeepEqual(x, y)
}

func (r *catalogRepo) UpsertProduct(ctx context.Context, p domain.Product) (bool, error) {
	var row productRow
	if err := r.db.WithContext(ctx).Where("source_id = ?", p.SourceID).First(&row).Error; err != nil {
		return false, err
	}
	changed := !sameContent(encodeJSON(p.Detail), row.Detail)
	if string(row.Kind) == "event" {
		row.Priority = 1
	}
	return changed, r.db.WithContext(ctx).Save(&row).Error
}

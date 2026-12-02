// Nguồn: _bmv-trial/cfm-clean/srcroot/boundaries/storefront-catalog/adapter/postgres/repos.go:236-244
// và teacher_review_repo.go:260-264
package postgres

func (r *storePageRepo) ListPublic(ctx context.Context, limit, offset int) ([]domain.StorePublicPage, error) {
	var rows []storePageRow
	err := r.db.WithContext(ctx).
		Where("publication_status = ?", string(domain.PublicationPublished)).
		Order("updated_at DESC").Limit(limit).Offset(offset).Find(&rows).Error
	if err != nil {
		return nil, err
	}
	return mapRows(rows, storePageRow.toDomain), nil
}

func (r *teacherReviewRepo) List(ctx context.Context, f port.TeacherReviewFilter) ([]domain.TeacherReview, error) {
	q := r.db.WithContext(ctx).Table("teacher_reviews r")
	q = q.Order(`CASE r.status WHEN 'content_approved' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END`).
		Order("r.received_at ASC")
	if f.Limit > 0 {
		q = q.Limit(f.Limit).Offset(f.Offset)
	}
	var rows []reviewJoinRow
	if err := q.Find(&rows).Error; err != nil {
		return nil, err
	}
	return mapRows(rows, reviewJoinRow.toDomain), nil
}

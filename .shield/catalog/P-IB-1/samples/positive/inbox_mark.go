// Nguồn: _bmv-trial/cfm-clean/srcroot/boundaries/storefront-catalog/adapter/postgres/repos.go:945-956
// (byte-identical với integration-data-sync/adapter/postgres/repos.go:524-535)
package postgres

type inboxRepo struct{ db *gorm.DB }

func (r *inboxRepo) Seen(ctx context.Context, eventID string) (bool, error) {
	var n int64
	err := r.db.WithContext(ctx).Model(&inboxRow{}).Where("event_id = ?", eventID).Count(&n).Error
	return n > 0, err
}

func (r *inboxRepo) Mark(ctx context.Context, m *domain.InboxMessage) error {
	return r.db.WithContext(ctx).Clauses(clause.OnConflict{DoNothing: true}).
		Create(&inboxRow{EventID: m.EventID, EventType: m.EventType, ConsumedAt: time.Now().UTC()}).Error
}

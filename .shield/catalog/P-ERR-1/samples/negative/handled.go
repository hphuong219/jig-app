// Mẫu âm: nhánh lỗi tường minh, `err == nil` có else, Bind lỗi trả 400.
package application

func (s *Service) storeDetail(ctx context.Context, r port.Repos, storePageID int64) (*port.StoreDetail, error) {
	d := &port.StoreDetail{}
	if pp, err := r.PrivateProfiles().Get(ctx, storePageID); err == nil {
		d.Private = pp
	} else if !errors.Is(err, port.ErrNotFound) {
		return nil, fmt.Errorf("đọc hồ sơ riêng %d: %w", storePageID, err)
	}
	pp, err := r.Licenses().List(ctx, storePageID)
	if err != nil {
		return nil, err
	}
	d.Licenses = pp
	return d, nil
}

func (h *Handler) issueGrant(c echo.Context) error {
	var body struct {
		IssuedToRef string `json:"issued_to_ref"`
	}
	if err := c.Bind(&body); err != nil {
		return jsonError(c, http.StatusBadRequest, "INVALID_INPUT", msgBodyUnreadable)
	}
	return c.JSON(http.StatusOK, body)
}

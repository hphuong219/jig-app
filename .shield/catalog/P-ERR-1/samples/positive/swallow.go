// Nguồn: _bmv-trial/cfm-clean/srcroot/boundaries/storefront-catalog/application/service.go:589-593
// và boundaries/file-asset/adapter/http/handler.go:163-167
package application

func (s *Service) storeDetail(ctx context.Context, r port.Repos, storePageID int64) (*port.StoreDetail, error) {
	d := &port.StoreDetail{}
	if pp, err := r.PrivateProfiles().Get(ctx, storePageID); err == nil {
		d.Private = pp
	}
	return d, nil
}

func (h *Handler) issueGrant(c echo.Context) error {
	var body struct {
		IssuedToRef string `json:"issued_to_ref"`
	}
	_ = c.Bind(&body)
	dto, err := h.svc.IssueGrant(c.Request().Context(), c.Param("id"),
		body.IssuedToRef, c.Request().Header.Get("X-Actor-Id"))
	if err != nil {
		return h.fail(c, err)
	}
	return c.JSON(http.StatusOK, dto)
}

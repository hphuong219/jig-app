// Nguồn: _bmv-trial/cfm-clean/srcroot/boundaries/storefront-catalog/adapter/http/teacher_review_handler.go:35-40
package http

func (h *Handler) teacherReviewDetail(c echo.Context) error {
	id, err := pathID(c)
	if err != nil {
		return jsonError(c, http.StatusBadRequest, "INVALID_INPUT", "id không hợp lệ")
	}
	d, err := h.teacherReviews.Detail(c.Request().Context(), id)
	if err != nil {
		return h.fail(c, err)
	}
	return c.JSON(http.StatusOK, d)
}

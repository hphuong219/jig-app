// Mẫu âm: câu chữ qua hằng; literal tiếng Việt chỉ ở log và comment.
package http

const msgInvalidID = "id không hợp lệ" // hằng dùng chung, một chỗ sửa

func (h *Handler) teacherReviewDetail(c echo.Context) error {
	id, err := pathID(c)
	if err != nil {
		h.log.Warn("id không hợp lệ", "raw", c.Param("id"))
		return jsonError(c, http.StatusBadRequest, "INVALID_INPUT", msgInvalidID)
	}
	return c.JSON(http.StatusOK, id)
}

# STR-1 — chuỗi tiếng Việt literal trong adapter/http vào response

**Mức**: nhẹ · **mode**: warn (ứng viên) · **ngôn ngữ**: Go (Echo)

**Luật**: câu chữ trả về client phải đến từ hằng hoặc taxonomy dùng chung của boundary. Handler chỉ trỏ mã lỗi và hằng.

**Vì sao**: cùng một câu lặp ở nhiều handler với nội dung lệch dần; và ở tầng nặng hơn, câu chữ từ bảng i18n giao diện đã được ghi vào cột append-only không sửa được (W25). Mục này là bước rẻ đầu tiên: mọi câu có một chỗ ở.

**Mẫu sai** (`teacher_review_handler.go:38`): `return jsonError(c, http.StatusBadRequest, "INVALID_INPUT", "id không hợp lệ")`.

**Mẫu đúng**: `const msgInvalidID = "id không hợp lệ"` rồi `jsonError(c, 400, "INVALID_INPUT", msgInvalidID)`.

**Cách sửa một câu**: gom câu vào một file hằng của boundary.

**Bộ dò**: chỉ file dưới `adapter/http/`; dòng có lời gọi phát response (`jsonError`, `c.JSON`, `c.String`, `NewHTTPError`, `fail`) và có literal chứa dấu tiếng Việt. Log và comment không tính.

**Vì sao còn warn**: hằng taxonomy hợp lệ có thể là literal ngay tại chỗ gọi trong boundary nhỏ; cần hai vòng dữ liệu bắt được BÁC thật trước khi lên block, theo BMV-PATTERN §6.

**Sinh từ**: review-architect W2, W25; I9b.

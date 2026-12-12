# XÉT jig-svc-api — AC-509, AC-510 (2026-12-10)

## AC-509 (nạp muộn): ĐỒNG Ý, API chịu được. Cỡ phía API: 0 (không đổi mã), chỉ cần test xác nhận.
- Màn API là iframe `#ap-khung`; `render` tự gọi `load()` (`man/api/trang/api.js:113-127`), `show()` mỗi lần mở gọi `load(true)` (`:701`). Nạp lần đầu lúc mở = đúng đường `render` + `show` hiện có, không phụ thuộc màn nào đã nạp trước.
- Không màn nào gọi `JIG.api` / `#ap-khung` từ ngoài ngoài `ui/chung.js:54,66` (viecDo, reload), cả hai đã dùng `querySelectorAll` + `jigDangDo` có `try`, nên iframe chưa nạp bị bỏ qua hợp lệ. Chưa nạp thì `busy()` (`:694`) không có nên không chặn đổi Project: đúng.
- Khi chưa nạp: không có thay đổi dở, không có request đang chạy. Hiện khác lúc đang nạp: chỉ khung trống tới khi `/api/trang` về (đã có `S.loaded`); không có trạng thái «đang nạp» riêng, vo cần giữ spinner/khung của khung.
- Rủi ro cho vo (không phải API): lối vào có tham số (`#api/keycloak` của AC-365 trên nhánh bỏ phiên PROD) phải đợi iframe nạp xong rồi mới `setSub`; tương tự lối gọi thẳng vào Setup đã nêu ở AC.
- Chồng: Nhóm 1 không đụng man/api (AC-450..460). PRD bỏ phiên PROD (AC-387/388, `man/api/cau/__init__.py`, api.js): khác tệp ở khung, không xung đột; AC-387 đăng ký C-PROD-1 từ `man/api/cau/__init__.py` do `cau/routes.py` nạp lúc khởi động cầu, không phụ thuộc iframe.
- Falsifier đề xuất thêm (đo được, jig-svc-vo viết): mở app ở Jenkins, đếm request `/api/*` = 0; mở API lần đầu → có đúng 1 `/api/trang` và 1 `/api/bien`, màn dựng được cây.
- Chữ sửa: «Secrets, API, Setup …» thêm «màn chưa nạp không chặn đổi Project và không tính vào việc dở».

## AC-510 (đổi Project): ĐỒNG Ý có điều kiện. Cỡ phía API: S–0 (chỉ test).
- Hiện đổi Project = reload mọi iframe (`ui/chung.js:66`), nên `render` chạy lại với `JIG_DU_AN` mới (`api.js:39`, `:114` đọc `api-bo-<Project>`). API không giữ cache cầu theo Project ngoài `store` khoá theo Project (`:114,:150,:158,:184,:209`), vì vậy nạp lại khi mở thì đúng Project mới; không có header Project cũ vì header lấy `JIG_DU_AN` lúc nạp (`ui/chung.js:12`).
- Điều kiện: nếu vo đổi từ «reload mọi khung» sang «chỉ reload màn đang hiện + Waiting», iframe API chưa reload phải bị huỷ hoặc đánh dấu cũ để lần mở sau reload hẳn, KHÔNG chỉ gọi `show()` (`:701` chỉ `load(true)`, giữ `S.C` + `S.work` cũ và `projectBar` cũ, sẽ hiện Project cũ). Đây là bẫy chính. Falsifier của PRD («vào Secrets sau đó thấy Project cũ») cần thêm bản cho API: đổi Project khi ở Jenkins, mở API → `JIG_DU_AN` của iframe và header `/api/trang` = Project mới, và `S.work` không còn request của Project cũ.
- `busy()` (`:694`) vẫn phải được hỏi cho iframe API đã nạp dù không phải màn đang hiện (dirty request, flow chạy): vo giữ `viecDo` quét cả khung ẩn.
- pham-vi.md: không cần khai thêm cho API (không thêm trạng thái, không thêm tiến trình). Chỉ nếu vo thêm bộ nhớ «đã nạp theo Project» thì vo khai.
- Không chạm lõi, chủ khác ngoài vo, stack.

## Q1 liên quan
Không câu nào ở mục 8 chạm API (Q1-5 giữ TLS là AC-P4 của XÉT gốc, đã hoãn). Không có câu hỏi mới cho Authority.

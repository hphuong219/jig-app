# Yêu cầu của Authority (2026-12-08)

Lời gốc:

> «Hiện tại tab prod đang khó control. tôi đề xuất không cần control trực tiếp bởi Jig. Vì các thứ liên quan đến prod đang bị chặn bởi các quyền liên quan đến token rồi.»

> «Tách từng màn để clear không gộp chung để phân tích nữa»

Chốt theo màn (Q&A 2026-12-08, nguyên văn trong `../de-xuat-2026-12-08-bo-phien-prod.md`, mục «Chốt theo màn»):
- Jenkins: «Khi mở tab prod của jenkins. nếu khi kiểm token chưa trả về 200 thì disabled các nút bấm đi. ấn được tức là có thể trigger.» và chọn (b): kiểm quyền Build/Replay theo từng job.
- Argo: «ok Argo»
- Secrets: «oke»
- Waiting on me: «b, kiểm quyền theo từng build»
- API: «oke, thêm mã xác nhận khi gửi ở PROD»
- Setup: «oke, huỷ FR-230 và thay bằng hộp PROD access»
- Khung app: «giữ, đổi nguồn sang thời gian rảnh ở PROD»

Bản Authority đã xem: `../prototype-bo-phien-prod-2026-12-08/prototype.html`.

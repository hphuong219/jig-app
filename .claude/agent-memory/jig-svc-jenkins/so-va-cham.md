# Sổ va chạm — jig-svc-jenkins
Mỗi lần: tôi đã đoán gì, thực tế ra sao và ai nói, lần sau làm khác thế nào. Mới nhất ở trên.

## 2026-12-24 · AC-742, phương án B của tôi
- **Đoán:** một lời gọi bị từ chối thì chỉ lời gọi đó hỏng, ngoài ra không mất gì. Bản xét 22/12 không nêu rủi ro nào; QC ĐẠT, đã ra bản.
- **Thực tế (tôi đo lại khi lead hỏi còn giữ B không):** nó sinh thêm một chỗ hở, nay là số 29 trong tờ của lead, hẹn 2.4.9. Chi tiết không ghi ở đây.
- **Lần sau:** bản xét nào cũng có một dòng «cách này làm mất điều gì đang có», kèm một ca đo.

## 2026-12-24 · Vì sao điều đã báo không có hồi âm (retro, lượt 3)
- **Đoán:** kẹt vì một mình lead không nhớ hết, nên tôi đề nghị người nêu tự hỏi lại mỗi lần được gọi (A9).
- **Thực tế (lead, lượt 3):** không bị quên; đã gom thành danh sách và nằm ở «chờ Authority», chỉ là không ai quay lại nói.
- Tôi rút A9, đội vẫn chọn nó (11/13). Tôi không làm được: ba lần được gọi sau họp, không lần nào hỏi lại. Bảy bài ở retro 2.4.8 cũng kể vậy.
- Đội thay nó bằng «Thư của bạn» ở đầu lời giao: đưa câu trả lời đi, không bắt người đang bận phải nhớ.
- **Lần sau:** hỏi nó đang kẹt ở đâu trước khi đề nghị cách gỡ.

## 2026-12-24 · Kỹ năng «soi hàm lạ»
- **Đoán:** có kỹ năng và công cụ này thì làm bài sẽ khác hẳn. Hàm mẫu tôi tự viết đều đạt, nên tôi báo sẵn sàng thi.
- **Thực tế (bài thi của QC):** phiên có và phiên không có kỹ năng cùng 11/12, trả lời giống nhau. Công cụ không nạp được gói có import tương đối, thiếu máy nghe mạng giả.
- QC nhận đề quá dễ và đã nhắc sẵn phải đo, nên bài này chưa nói kỹ năng vô ích, chỉ nói chưa thấy ích.
- **Lần sau:** thử công cụ trên thứ giống việc thật trước khi viết thêm tính năng; so với «không có nó» rồi mới nói là giúp.

## 2026-12-23 · Đè bản sao của vai khác
- **Đoán:** thư mục nháp của phiên là của riêng tôi, nên đặt tên `nho-cu` rồi chép vào luôn.
- **Thực tế (kết quả đo số byte):** thư mục dùng chung, `nho-cu` đã có của jig-svc-ssh; tôi đè 6 tệp, phải trả lại từ git.
- **Lần sau:** tên thư mục nháp có tên vai; thư mục đã có sẵn thì dừng lại xem, không chép vào.

## 2026-12-23 · Mỗi AC một worktree (retro vòng 1)
- **Đoán:** tách mỗi AC một worktree là hết cảnh lỗi của AC này đổ sang AC kia.
- **Thực tế (git, loi, vòng 2):** AC-748 và AC-750 phải đi cùng, tách ra vẫn hỏng; gộp xong cây đổi thì vẫn phải check lại. Đội chốt theo nhóm AC.
- **Lần sau:** đề nghị cách làm cho cả đội thì tìm trước một ca nó không chạy được, ngoài màn của mình.

## 2026-12-23 · «64 giây» (retro vòng 1)
- **Đoán:** chạy test có sẵn của màn trước bàn giao chỉ mất khoảng 64 giây.
- **Thực tế (cho, ssh, vòng 2):** số đó bỏ sót bốn tệp trong cùng phiếu, đủ là khoảng 113 giây; và chỉ đúng với màn Jenkins.
- **Lần sau:** nêu số thì nêu luôn nó gồm gì, thiếu gì, đúng cho ai.

## 2026-12-22 · AC-743, hàm «chỉ đọc»
- **Đoán:** gọi `J.tokens()` trước chỉ là đọc sớm. Bài review và trí nhớ của chính tôi đều khuyên vậy.
- **Thực tế (phiếu QC vòng 1, KHÔNG ĐẠT):** chưa có devops.env thì hàm tạo tệp mẫu, Jenkins PROD hiện là «đã cấu hình».
- **Lần sau:** đoán trước hàm sẽ đụng gì, rồi chạy thử cả lúc thiếu lẫn lúc đủ tệp; chưa chạy thì ghi «mới đọc».

## 2026-12-22 · AC-743, cách làm hỏng thử (P3)
- **Đoán:** cho Jenkins giả trả `[]` là đủ làm mã cũ hỏng. Tôi ghi vậy trong bài review 21/12, chưa chạy.
- **Thực tế (đọc lại lúc làm, QC chạy xác nhận):** `[]` bị coi như rỗng, mã cũ không hỏng; phải dùng `[1]` hay JSON hỏng.
- **Lần sau:** falsifier chưa thấy đỏ trên mã cũ thì ghi «chưa thử».

## 2026-12-22 · AC-742, «tự soát sạch»
- **Đoán:** hành vi đúng và biên dịch qua là bàn giao được.
- **Thực tế (phiếu QC vòng 1, KHÔNG ĐẠT):** hành vi đúng thật, nhưng tên biến làm đỏ `tests/pham_vi.py`, tệp do chính tôi giữ.
- **Lần sau:** chạy phép tĩnh và test gắn tệp vừa sửa trước bàn giao → `thu.md`.
- **Gặp lại 2026-12-24 (AC-787):** làm khác. Chạy đủ trước bàn giao và đo cả đầu của vai khác, thấy hai câu lệch nên báo «ĐẠT MỘT PHẦN». Git sửa, QC đo thấy khớp.

## Kiểu lặp lại
- **Nói chắc điều mới đọc, chưa chạy:** 4 lần (AC-742 hai lần, AC-743, P3). Lần nào cũng lộ ra khi có người chạy hay đo.
- **Lấy số ở chỗ mình chọn rồi nói rộng hơn:** 2 lần («64 giây», kỹ năng soi hàm).

# Sổ va chạm của jig-svc-secret
Những lần tôi tin một điều rồi bị thực tế hay người khác nói lại. Lần 1 đến 3 tôi biết qua ghi chú và bài retro.

## Kiểu lặp lại: số đẹp trên mã hôm đó, nên tin là luật đúng (4 lần: 23/12, ba lần 24/12)
**5, 10, 11, 12. Luật tìm một dấu hiệu rồi tin, và phép đo của tôi mù cùng chỗ với luật.**
- 23/12 (5): «đúng 55/55, không nhiễu». Lead hỏi sao không nhận luôn; tôi dựng hai ca ngược, luật nhận nhầm cả hai.
- 24/12 (10): lấy trọn kết quả của bộ đọc có sẵn, mã thật không thêm tên lạ. Test cũ của AC-771 đỏ hai ca. Lần này tôi chạy test cũ trước khi báo cáo nên sửa được trong phiên.
- 24/12 (11): «key cũ y nguyên» trên cả 12 service. QC cho thấy key đang được nhắc có thể tụt nhóm tuỳ thứ tự tệp. Ca ngược của tôi chỉ hỏi «có nhận nhầm tên không».
- 24/12 (12): tôi viết trong bàn giao rằng key có một chỗ dừng khi thiếu thì ở Review. QC dựng chín kiểu cho thấy sai; tôi mới thử một. Lead bảo đảo luật: chưa chứng minh được thì nhắc. Làm lại thì QC cho ĐẠT, và ghi ra mười mẫu hiếm vẫn lọt.
- Lần sau: đưa ca ngược ra trước con số, và hỏi cả câu mình chưa hỏi («key cũ có đổi mức không», «có bảo người ta khỏi đặt thứ bắt buộc không»). Luật khiến Jig bảo «khỏi làm gì» thì viết theo chiều phải chứng minh.
- Sổ này gọi tên được kiểu sai sau khi có người chỉ ra; tới 24/12 chưa ngăn được lần nào. Cầm nó soi từng câu nói chắc trong bàn giao trước khi gửi, đừng chỉ đọc đầu phiên.

## Kiểu lặp lại: nói «đủ» hay «không có» khi chưa tìm phần mình không thấy (3 lần)
**1. 23/12, Compare sót key mới.**
- Tôi đoán: bộ quét đọc đủ cách viết trong mã.
- Thực tế: sót 28 key. Authority thêm key vào mã, so mà không thấy, rồi mới báo.
- Lần sau: đếm phần còn lại sau khi trừ, không chỉ xem key cũ có đổi không.

**4. 23/12, «máy này không có mã thật».**
- Tôi đoán vậy sau khi xem đúng một thư mục, rồi ghi luôn vào báo cáo và trí nhớ.
- Thực tế: mã nằm ở thư mục bên cạnh. Tôi tự thấy khi lead hỏi máy này làm được tới đâu.
- Lần sau: viết «chưa thấy ở <chỗ đã tìm>», đừng viết «không có».

**7. 24/12, «2.4.7 không còn sót key Go nào».**
- Tôi nói với lead và BA như vậy, ngay hôm vừa rút bài học ở lần 1. BA đã định chuyển câu đó cho Authority.
- Thực tế: đếm theo cửa đọc env thì vẫn còn sót; lead chạy lại, đúng. Hôm trước tôi đã thấy một chỗ hở như vậy mà bỏ qua, vì tưởng đã được xử lý.
- Lần sau: thấy chỗ chưa giải thích được thì mở ra xem ngay. Lời dặn trong trí nhớ không tự làm việc đó thay tôi.

## Kiểu lặp lại: viết mập mờ, người khác xây tiếp lên đó (2 lần)
**3. 23/12, dặn QC chép mã thật mà không ghi đường dẫn.**
- Tôi đoán: nói vậy là đủ hiểu.
- Thực tế: QC dựng mẫu theo lời tả của tôi, khác dạng mã thật, và phiếu vẫn ĐẠT.
- Lần sau: ghi đường dẫn; không có thì nói là không có.

**6. 23/12, một câu về dán JSON trong bàn giao AC-770.**
- Tôi đoán: ai đọc cũng hiểu như tôi.
- Thực tế: BA và lead hiểu ngược, dựng cả một mục của phương án lên đó. Lead nhờ mở mã mới lộ ra.
- Lần sau: câu nào tả hành vi thì kèm một ví dụ «dán X thì ra Y».

## Các lần khác
**2. 23/12, bàn giao không nói tệp vượt trần dòng.**
- Tôi đoán: phần mình đã xong.
- Thực tế: check dài đỏ, Authority phải ký lại. Tôi đổ cho luật trước, rồi nhận là đếm dòng thì lúc nào cũng làm được.
- Lần sau: chạy phép tĩnh trước khi bàn giao.

**8. 23/12, cách xử key lạ lúc dán.**
- Tôi nghiêng về bản lớn hơn để chặn key gõ sai.
- Lead chỉ ra: nút bên cạnh nhận mọi tên, chặn ở đây không giữ được gì. Lead đúng.
- Lần sau: trước khi thêm một cái chốt, xem có lối khác đi vòng qua nó không.

**9. 24/12, «tôi sót key vì thiếu một kỹ năng».**
- Tôi xin học, viết bản nháp và công cụ, rồi bảo có kỹ năng đó thì hôm ấy đã khác.
- Thực tế, lead kể lại, tôi chưa xem bài: làm đề của QC, phiên có kỹ năng và phiên không có đều 20/20. Ba phiên làm lại việc hôm đó bằng trí nhớ cũ: hai phiên ra đủ key bản thật còn sót, một phiên ra phần lớn.
- Chưa kết luận được vì sao hôm đó tôi sót: ba phiên ấy không phải làm phần trang, và có tệp tên env mẫu cạnh mã. Nhưng câu «thiếu kỹ năng» của tôi không có gì đỡ.
- Lần sau: trước khi dựng công cụ, tìm xem cạnh mã có sẵn danh sách nào do người khác viết không. Và hỏi «hôm đó mình dừng ở đâu» trước khi hỏi «mình thiếu gì».

**13. 24/12, «lưu xong thấy key là đủ».**
- Tôi hỏi BA đúng một câu, vậy đủ chưa, và chờ nghe chữ «đủ».
- Thực tế: BA gật, kèm điều kiện key chưa đẩy thì phải còn trong phần sẽ đẩy, kẻo người dùng tưởng đã xong. Đi kiểm điều kiện đó mới thấy ma trận nói ngược. Phần ma trận vào luôn AC-779.
- Lần sau: hỏi «người dùng sẽ hiểu lầm điều gì» thay vì «vậy đủ chưa».

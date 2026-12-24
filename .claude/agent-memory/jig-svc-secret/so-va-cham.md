# Sổ va chạm của jig-svc-secret
Những lần tôi tin một điều rồi bị thực tế hay người khác nói lại. Lần 1 đến 3 xảy ra trước phiên này, tôi biết qua ghi chú và bài retro.

## Kiểu lặp lại: nói «đủ» hay «không có» khi chưa tìm phần mình không thấy (4 lần)
**1. 23/12, Compare sót key mới.**
- Tôi đoán: bộ quét đọc đủ cách viết trong mã.
- Thực tế: sót 28 key. Authority thêm key vào mã, so mà không thấy, rồi mới báo.
- Lần sau: đếm phần còn lại sau khi trừ, không chỉ xem key cũ có đổi không.

**4. 23/12, «máy này không có mã thật».**
- Tôi đoán vậy sau khi xem đúng một thư mục, rồi ghi luôn vào báo cáo và trí nhớ.
- Thực tế: mã nằm ở thư mục bên cạnh. Tôi tự thấy khi lead hỏi máy này làm được tới đâu.
- Lần sau: viết «chưa thấy ở <chỗ đã tìm>», đừng viết «không có».

**5. 23/12, luật đúng 55/55, không nhiễu.**
- Tôi đoán: luật tốt, vì số đẹp.
- Thực tế: lead hỏi «sao không nhận luôn?». Tôi dựng hai ca ngược, nó nhận nhầm cả hai. Phép đo dùng chung cách nhận với luật nên không thể chê nó.
- Lần sau: đưa ca ngược ra trước con số.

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

**10. 24/12, «lấy luôn kết quả của bộ đọc có sẵn là cách ngắn nhất».**
- Tôi đoán: bản nháp nhận đủ key, không thêm tên lạ trên mã thật, vậy là đúng.
- Thực tế: test có sẵn của AC-771 đỏ hai ca. Mã thật hôm đó không có ca ngược nên phép đo của tôi không chê được nó; giống lần 5.
- Gặp lại lần 5: lần này tôi đã dựng ca ngược và chạy test cũ trước khi báo cáo, nên sửa được trong cùng phiên.

**11. 24/12, «nháp hai: key cũ y nguyên».**
- Tôi đoán: đo cả 12 service trên mã thật thấy không key cũ nào đổi, vậy là an toàn.
- Thực tế, QC tìm ra: key đang được nhắc còn thiếu có thể tụt xuống nhóm không cần đặt, tuỳ thứ tự tệp trên ổ đĩa. Mã thật hôm đó chưa có ca nào nên số của tôi vẫn đẹp. Cùng kiểu với lần 5 và 10.
- Gặp lại: ca ngược tôi dựng toàn hỏi «có nhận nhầm tên không», chưa lần nào hỏi «key cũ có bị đổi mức không».
- Lần sau: với luật thêm key, dựng ca cho cả hai câu hỏi, và đọc tệp theo thứ tự ngược.

**12. 24/12, «key có một chỗ dừng khi thiếu thì ở Review».**
- Tôi viết câu đó trong bàn giao AC-780 và tin là luật đã giữ được.
- Thực tế, QC dựng chín kiểu viết thường gặp mà key bắt buộc vẫn bị ghi là không cần đặt. Tôi chỉ thử đúng một kiểu dừng. Cùng gốc với lần 5, 10, 11: luật tìm dấu hiệu rồi tin, tôi thì vá thêm dấu hiệu.
- Lần này lead bảo đảo luật: chưa chứng minh được thì nhắc. Tôi thấy đúng; nó hợp với điều tôi vẫn nói là sợ sự im lặng.
- Lần sau: luật nào khiến Jig bảo người dùng «khỏi làm gì» thì viết theo chiều phải chứng minh, ngay từ nháp đầu.

# Sổ va chạm của jig-lead
Chỉ giữ những lần làm tôi đổi cách làm. Các lần từ buổi bàn Compare 23/12 trở đi tôi trực tiếp trải qua; các lần trước tôi chép từ hồ sơ mình để lại.

## Tôi trả lời một câu hẹp hơn câu Authority hỏi
**17/12, «vẫn đang chậm».**
- Tôi đoán: hiện bản cũ trong lúc đọc lại thì màn hết cảm giác chậm, nên đưa vào đề xuất.
- Thực tế, Authority nói: «10 phút chung chỉ giảm số lượt gọi… chứ đâu giảm thời gian gọi đâu».
- Lần sau: trước khi đề xuất, tôi nói lại bằng lời thường người dùng sẽ bớt được gì. Chỉ che được cái khổ thì ghi là che.

**23/12, hai lần: có cần thêm người không, và đề retro.**
- Tôi đoán: không cần thêm người, vì chỗ trễ là chờ máy; và cho từng người soi lại mã là cách nâng chất lượng.
- Thực tế, Authority chỉ ra đội thiếu BA, rồi nói: «bạn đang retro . không phải đi tìm bug. tôi muốn cải thiện về chât lượng của team».
- Lần sau: xét từ lúc nhận yêu cầu tới lúc hỏi lại, không chỉ khúc đang đau. Viết đề xong, hỏi câu trả lời hay nhất cho đề này có phải thứ Authority cần không.

## Tôi tiết kiệm hay đặt rào thay Authority, và Authority trả giá
**23/12, nhờ ký 2.4.7 khi check chưa xanh.**
- Tôi đoán: ký song song với check thì đỡ được vài phút.
- Thực tế: check đỏ, Authority phải ký lại. Lần hai tôi vẫn làm vậy, may mà xanh.
- Lần sau: việc nào tốn tay Authority thì chỉ nhờ một lần; phải nhờ sớm thì nói trước có thể phải làm lại.

**23/12, rào «chưa xanh thì chưa ký».**
- Tôi đoán: 11 trên 11 phiếu thuận thì rào này đúng, nên đưa lên.
- Thực tế, Authority bác: «Tôi không muốn bị block». Không phiếu nào là của người phải ngồi chờ.
- Lần sau: đưa một luật lên thì ghi ai trả giá, và người đó đã được hỏi chưa.

## Tôi chốt khi chưa ai nhìn vào thứ đang bàn
**21/12 review 2.4.4, và 24/12 một điều «chưa chắc» của Waiting: xếp nhẹ khi chưa ai thử.**
- Tôi đoán: chữ «nghi» trong báo cáo, hay hậu quả bàn giao nêu, là hết mức nặng; nên cho qua hoặc hẹn bản sau.
- Thực tế: lần đầu có người tái hiện được, đội vá sáu AC rồi mới ra. Lần sau QC bấm thử chiều ngược lại, nặng hơn hẳn; tôi phải quyết lại.
- Lần sau: còn «nghi» hay «chưa chắc» thì hỏi tái hiện được không, bản trước có bị không, và chiều ngược lại thì sao. QC thử rồi mới xếp mức.
- **Gặp lại 24/12, một tiếng sau:** nút Merge ở Waiting có thể khoá lâu. Tôi không hẹn ngay mà nhờ QC đo cả hai bản: bản cũ 0 giây, bản vá 315 giây. Làm khác được, và tránh ra một bản tệ hơn.

**23/12, hook đòi check trước mỗi commit.**
- Tôi đoán: mỗi commit tốn một lượt check dài, và đổ chỗ trễ cho hook.
- Thực tế, chủ màn SSH và chủ lõi chỉ ra hook so cây, không đếm commit. Tốn giờ vì tôi sửa cây sau khi check.
- Lần sau: trước khi trách công cụ, hỏi người giữ nó xem nó thật sự kiểm gì.

**23/12, nhóm «nghi là env» ở Compare.**
- Tôi đoán: nhìn tên thì nhận ra được biến môi trường. Tôi và BA cùng tin, tôi xếp gần đầu phương án.
- Thực tế, chủ màn Secrets đo: 211 dòng, không dòng nào đúng.
- Lần sau: trước khi viết phương án, tìm điều mà nó đang tựa vào và nhờ người mở được mã đo điều đó trước.

**23/12, «sau 2.4.4 chưa có bằng chứng là chậm».**
- Tôi đoán: hồ sơ không còn lời than nào sau bản sửa, nên chuyện chậm chưa chắc còn. Tôi kéo BA theo.
- Thực tế, Authority trả lời: mở màn Secrets lần nào cũng phải chờ. Một câu hỏi là biết.
- Lần sau: hồ sơ im lặng thì nhờ BA hỏi, đừng suy ra là đã hết.

**24/12, lời giao AC-773.**
- Tôi đoán: cách QC dùng để thử phiếu là cách nên làm, nên chép thành lệnh và bảo đề nghị của chủ màn thiếu.
- Thực tế: phiếu ghi rõ đó không phải mã đề nghị. Chủ màn thử cách của mình, đậu hết ca và gọn hơn. Tôi đổi theo họ.
- Lần sau: lời giao nói điều phải đúng và khi nào là sai. Cách làm để chủ màn chọn; muốn khác thì hỏi, đừng ra lệnh.

**24/12, xin duyệt một việc đã làm xong.**
- Tôi đoán: dòng còn trong tech-debt.md là việc còn mở, nên đưa Authority chọn và hẹn vào bản sau.
- Thực tế, Jenkins nói: việc đó xong từ 2.4.5. CHANGELOG cũng ghi. Tôi đã hứa dọn danh sách ấy mà chưa dọn.
- Lần sau: trước khi đưa Authority một việc nợ, tra mã AC và CHANGELOG xem đã ra chưa.

## Tôi tưởng nói ra là đã tới nơi
**24/12, retro.**
- Tôi đoán: gom điều đội báo vào danh sách «chờ Authority» là xong phần mình, và bảo «cứ hỏi thẳng nhau» là đủ.
- Thực tế: tám, chín người nhắc là chưa nghe lại gì. Argo, Git, Khung app nói mỗi người một phiên riêng, không có đường nào để hỏi nhau.
- Lần sau: điều nào cũng ghi đã đưa ai, ngày nào, và ai mang câu trả lời về.
- **Gặp lại 24/12, cùng ngày, chưa làm khác:** tôi quyết đủ rồi cất vào hàng thư của mình. Git, Waiting, Jenkins, QC ghi «chờ» cho điều đã có trả lời; Argo đọc phiếu ĐẠT của mình lần đầu ở retro. Chốt «e2e chỉ chạy ở Mac» tôi cũng chỉ ghi vào tờ, không đưa vào lời giao.
- Lần sau: thứ gì không nằm trong lời giao thì coi như chưa nói.

## Một lần đoán đúng ở chỗ khó
**23/12, con số 55 trên 55.**
- Tôi đoán: luật mới của chủ màn đúng tuyệt đối vì nó cùng họ với bản vá đã có. Nên tôi hỏi: có ví dụ nào nó bắt được mà bản hiện tại chưa?
- Thực tế, chủ màn đo lại: không thêm key nào trên mã thật, còn nhận nhầm ở hai ca dựng thử. Chính họ đề nghị cắt.
- Giữ lại: số đẹp quá thì hỏi phép đo ấy có thể trượt ở đâu. Hỏi xin một ví dụ tốt hơn là cãi con số.

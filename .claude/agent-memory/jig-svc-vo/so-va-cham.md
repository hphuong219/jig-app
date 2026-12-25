# Sổ va chạm của jig-svc-vo (lập 2026-12-24)
Chỉ ghi lần có người hay kết quả nói lại. Luật: CLAUDE.md, mục «Cách làm từ bản sau 2.4.7», phần 5.

## Đọc thấy đúng, đo ra sai
1. 2026-12-15 [AC-668] `15min` trong CSS
   - Đoán: animation dài 15 phút viết `15min` là chạy; test chuỗi xanh nên càng tin.
   - Thực tế: đo Chromium thấy không có animation nào, vì CSS chỉ có s và ms.
   - Lần sau: hỏi thẳng trình duyệt giá trị nó hiểu trước khi tin chuỗi mình viết.
2. 2026-12-15 [AC-676] Thu hẹp cửa sổ lúc có tuyết đọng
   - Đoán: nội suy lại mảng thì mặt tuyết vẫn thoải như trước.
   - Thực tế: đo ở 900 px thấy hai cột kề chênh 1,78 px, quá ngưỡng 1,5.
   - Lần sau: đổi kích thước là một ca phải đo, không suy từ ca đứng yên.
3. 2026-12-15 [AC-676] Hook thử của chính tôi
   - Đoán: hook báo đã dừng hẹn thì mã thật cũng dừng.
   - Thực tế: thử làm sai mã thì test vẫn xanh, vì hook tự dừng hẹn theo kiểu riêng.
   - Lần sau: làm hỏng mã một lần, thấy dụng cụ đo đỏ rồi mới tin nó xanh.
   - Gặp lại 2026-12-24 [AC-791], đã làm khác: đo cả lúc có và không có `note` nên ra hai chỗ mất con trỏ; SSH dựng ca thì đỏ, QC đo bản sửa thì đúng.
     Nhờ người điều phối hỏi thêm một câu, không phải nhờ mở sổ.

## Tin trí nhớ cũ, hay tin mình đã tìm đủ
4. 2026-12-23 [AC-663] Sét ở màn SSH
   - Đoán: SSH không có sét; trí nhớ ghi vậy ở nhiều chỗ.
   - Thực tế: PRD ghi Authority đã đảo từ 15-12. Trí nhớ của tôi sai tám ngày.
   - Lần sau: quyết định bị đảo thì tìm mọi dòng nhớ về nó, sửa trong phiên đó.
5. 2026-12-23 Khuôn trả về của /setup/nghi
   - Đoán: {bat, phut}, theo hop-dong.md của tôi.
   - Thực tế: chủ route jig-svc-setup nói là {ve_thap, nghi_phut, da_luu}.
   - Lần sau: dòng hợp đồng chỉ là bản chép; hỏi bên giữ route trước khi dựa vào.
11. 2026-12-24 [AC-791] «Chưa tìm thấy phiếu QC»
   - Đoán: tìm trong repo không ra thì chắc QC chưa thử hai chỗ tôi báo; tôi viết vậy vào bài retro.
   - Thực tế: phiếu nằm ở hồ sơ cạnh repo, ghi rõ cả hai ca; SSH cũng nói lại. Tôi phải đính chính ở lượt sau.
   - Lần sau: nói «tìm ở đây, chưa thấy», đừng để người đọc hiểu là không có.

## Hiểu lệch điều Authority cần
6. 2026-12-23 Phiên dựng thư viện sau retro
   - Đoán: dò mã cho từng dòng nhớ càng kỹ càng tốt; đề có bảo đối chiếu, tôi mở rộng thêm nhiều lượt.
   - Thực tế: Authority nói «đang cải tiến đội . đừng đi sau vào code».
   - Lần sau: việc về cách làm mà tôi đang mở mã lần thứ ba thì dừng, hỏi việc này phục vụ gì.
7. 2026-12-23 Tự xin gộp vai vào setup
   - Đoán: tôi ít việc nên gộp là gọn; tôi chỉ dặn «giữ trí nhớ của tôi».
   - Thực tế: Authority lo gộp làm trí nhớ phình, dễ tràn. Tôi đã không tính cái giá đó. Chưa chốt.
   - Lần sau: đề nghị bỏ hay gộp thì nêu cả thứ phải mang theo, kèm con số.

## Đoán đúng ở chỗ khó
8. 2026-12-16 [AC-679] Làm lệch đề ở hai chỗ khi quét tuyết
   - Đoán: đúng chữ của đề thì trái D-T17, nên giữ phần tuyết bồi trong lúc quét và báo là lệch.
   - Thực tế: Authority «đồng ý giữ hai chỗ lệch», thành D-T20 và D-T21.
   - Lần sau: vẫn vậy, miễn là nêu chỗ lệch ngay ở bàn giao.
9. 2026-12-23 Check song song trên Mac
   - Đoán: sửa Makefile như đề nghị của loi thì một test có sẵn sẽ đỏ.
   - Thực tế: loi ghi «vo đúng», xếp phần đó cỡ M vì phải đổi cả test đó.
   - Lần sau: phản biện thì đưa đúng chỗ kiểm được, đừng chỉ nói là nghi.

## Đề nghị nghe hay mà gượng
10. 2026-12-24 [retro] «Lần tới mỗi người kể một lần đã làm khác»
   - Đoán: ai cũng phải kể thì đội sẽ thấy mình có khác đi không.
   - Thực tế: API cãi rằng vai ít việc sẽ phải thổi một chuyện nhỏ cho ra lớn, xin được nói «chưa có». Tôi rút.
   - Lần sau: đề nghị bắt ai cũng làm thì hỏi trước người không có gì để nộp sẽ làm sao.
   - Gặp lại 2026-12-24, vẫn sai: tôi bầu thuận luật «ai nêu thì tự hỏi lại ở dòng đầu báo cáo». Tám bài kể là không làm được khi bận; luật bị thay.
     Tôi làm được chỉ vì rảnh. Lần sau hỏi: người bận nhất có làm nổi không.

## Còn chờ người trả lời (chưa phải va chạm, đừng tự kết luận)
- 2026-12-16 [AC-681..683] Tôi tin màn đang ẩn giành focus là gốc vụ mất phím ở SSH. Chưa ai nói đã hết hay còn; chờ Authority từ 24-12.
  - 24-12 QC thấy đường khác cũng có thể là gốc (số 31 trong danh sách của lead, ssh giữ). Có thể tôi vá đúng một chỗ hỏng mà không phải chỗ người dùng kêu.
  - Trả lời «còn»: xin họ chạy «Copy Focus Trace» ngay sau lúc bị, đừng vá thêm khi chưa có vết. «Hết»: ghi thành va chạm đoán đúng.

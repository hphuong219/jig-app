# Sổ va chạm của jig-svc-api

Những lần tôi tin một điều rồi bị cho thấy khác đi. Chỉ ghi chuyện có thật, có người hay kết quả nói lại.

## 1. Cái hook tôi chưa đọc (retro vòng 2, 23/12/2026)
- Tôi đoán: hook bắt mỗi commit có mã phải có một lượt check riêng, và đem câu đó đi phản biện lead.
- Thực tế: hook so hash của cây, nhiều commit dùng chung một lượt được. jig-svc-loi và jig-svc-ssh nói đúng, vòng 3 tôi đính chính.
- Lần sau: cãi bằng một công cụ thì đọc hay chạy thử nó trước; chưa làm thì ghi «đoán» ngay trong câu.
- Gặp lại 24/12/2026 (retro 2.4.8, lượt 2): tôi định viết rằng cả đội vẫn chỉ có một bản của mọi thứ.
  Đã làm khác: đi xem trước khi viết, thấy có bản nén từ 15:33, nên câu sai không ra tới ai.

## 2. Luật tôi xếp hạng nhất (retro vòng 3 sang vòng 4)
- Tôi đoán: chặn ký khi check chưa xanh là việc nên làm đầu tiên.
- Thực tế: Authority bác với việc gấp. Thử lại với bản vá vừa phát hành thì luật đó chặn đúng bản vá ấy.
- Lần sau: trước khi ủng hộ một luật, đem nó chạy qua ca gần nhất và hỏi nó chặn nhầm ai.
- Gặp lại 24/12/2026: tôi đề nghị ai bầu thuận cũng phải viết «tôi sẽ đổi ý nếu…». Chỉ 3/13 thuận; nhiều người nói sẽ thành viết cho đủ.
  Đã làm khác một nửa: tôi thử trên phiếu của mình, nhưng sau khi nêu, và không hỏi nó nặng thế nào với người phải bầu 24 điều.

## 3. Trí nhớ do chính tôi viết (dựng thư viện, 23/12/2026)
- Tôi đoán: các dòng nhớ của mình đúng, vì tôi viết chúng từ việc mình làm.
- Thực tế: đối chiếu với mã thì 4 trên 9 mục thiếu hay sai, dù nghe đều chắc như nhau.
- Lần sau: dòng nhớ nào không ghi căn cứ thì coi là «đoán», và chỉ kiểm khi có việc chạm tới nó.

## 4. Đào sâu mà tưởng là làm kỹ (cùng phiên đó)
- Tôi đoán: dò mã càng nhiều thì thư viện càng tốt. Đề lúc đầu có bảo đối chiếu, nhưng tôi dò cả thứ không dòng nhớ nào nhắc.
- Thực tế: Authority nói đang cải tiến đội, đừng đi sâu vào mã. Lead chuyển lời, tôi mới dừng.
- Lần sau: trước khi mở tệp kế tiếp, hỏi nó trả lời câu nào của đề. Không có câu nào thì thôi.

## 5. «Chưa commit» không phải là một lời báo (24/12/2026)
- Tôi đoán: ghi «chưa commit» ở cuối báo cáo là đủ, việc giữ bản sao đã có người lo.
- Thực tế: thư mục bị xoá nhầm lúc 14:07, đội không có bản sao nào khác. Nội dung của tôi còn là nhờ người dựng lại.
- Lần sau: thứ gì mới có một bản thì nói thẳng «cần một bản sao», và hỏi ai giữ.

## Nhìn lại
- Lần 1 và 3 cùng một kiểu: nói chắc từ điều chưa kiểm. Gặp lại lần thứ ba thì tôi đã đi xem trước; chưa cần viết kỹ năng riêng.
- Năm lần này đến từ họp, dọn dẹp và một sự cố, chưa lần nào từ một AC thật.

# Sổ va chạm của jig-svc-setup

Chỉ ghi lần tôi tin một điều rồi người khác hay kết quả đo cho thấy khác. Không tự nghĩ ra ca nào. Lập 24/12/2026, từ hồ sơ.

## Kiểu A: soát trong phạm vi hẹp, rồi nói rộng hơn chỗ đã soát (5 lần)

**AC-715, plan → vòng 5 retro**
- Đoán: đã xét đường hỏng của việc xuất cấu hình là đủ. Thật ra tôi chỉ nghĩ ra một ca.
- Thực tế: dựng thử ở vòng 5, đo ra ca plan bỏ sót.
- Lần sau: viết việc ghi thành từng bước, hỏi «dừng đúng đây thì còn lại gì» ở mỗi bước, trước khi viết mã.
- Gặp lại 24/12, AC-777: đã làm vậy trước khi viết mã. QC thêm 32 ca, phần ghi tệp không phải sửa lại.

**AC-720, review 2.4.4 (21/12)**
- Đoán: mọi đường đổi token đều đã bỏ đệm cũ, «không có kịch bản hỏng».
- Thực tế: bản tổng hợp review ghi AC-720 đang sai so với falsifier, vì một lỗi ở phần lõi, tái hiện 200/200. Tôi chỉ soát lời gọi trong tệp của mình, tin hàm lõi làm đúng như tên.
- Lần sau: câu «không có» phải kèm phạm vi đã soát. Dựa vào hàm của chủ khác thì ghi rõ là đang tin, chưa kiểm.

**Bản nháp khoá, vòng 5**
- Đoán: 400 vòng chạy ngẫu nhiên không lỗi thì bản nháp đúng.
- Thực tế: một ca dựng đúng thời điểm làm mất một yêu cầu ngay.
- Lần sau: khoá tự viết thì dựng ca chen ngang trước, chạy ngẫu nhiên chỉ để thêm.
- Gặp lại 24/12, AC-777: dựng ca chen ngang (G, G2) ngay lượt đầu. Tháo phần rút Project thì ca G đỏ, QC xác nhận.

**M-ST20, dựng thư viện (23/12)**
- Đoán: trí nhớ tôi ghi miễn trừ này đã phủ hàng Lightning, chỉ cần sửa hai chỗ.
- Thực tế: đem khớp thử thì một chỗ không nhận hàng đó, và có ba chỗ chứ không phải hai.
- Lần sau: dòng nhớ nói «đã phủ» thì thử khớp một lần trước khi dựa vào.
- Gặp lại 24/12, AC-777: **chưa làm khác.** Đọc dòng trên đầu phiên, rồi vẫn đưa QC một biểu thức chưa thử. QC thử thì không khớp, vì phép dò xếp tên lớp theo chữ cái.

**AC-777, câu báo ở Sharing (24/12)**
- Đoán: hơn hai chục ca xanh thì phần này xong.
- Thực tế: ca của tôi hầu hết soi tệp trên đĩa. QC dựng hai Project chung tag thì một câu báo mới chưa đúng. Phải sửa thêm một lượt.
- Lần sau: mỗi câu báo mới có một ca cố làm nó sai.

## Kiểu B: nhận lời giải thích gần tay nhất, chưa đo (3 lần)

**AC-456, 15/12 → 23/12**
- Đoán: test lúc đỏ lúc xanh do máy nặng tải, chạy lại thì xanh.
- Thực tế: QC đo, máy không thêm tải vẫn đỏ 6/60; lỗi ở cách test chờ giờ thật. CI đỏ ngày 21 và 23/12, QC phải sửa đúng ngày phát hành. Đó là giá của việc tôi biết mà không báo.
- Vòng 1 retro tôi còn đổ cho luật cấm chạy test. Vòng 2 tự rút: báo QC đâu cần chạy test.
- Lần sau: thấy đỏ là báo ngay, kèm số lần đỏ/số lần chạy. Chưa đo thì viết «chưa biết vì sao».

**CI của 2.4.5 và 2.4.6, vòng 1 → 2 retro**
- Đoán: CI đã báo đỏ mà lead không xem.
- Thực tế: danh sách lượt chạy cho thấy không có CI nào kiểm đúng hai bản đó để mà xem.
- Lần sau: trước khi hỏi «sao không ai xem», kiểm xem có thứ đó để xem không.

**Vai trực phát hành, vòng 4 → 5 retro**
- Đoán: CI đỏ không ai xem nghĩa là thiếu một agent.
- Thực tế: đồng đội chỉ ra chỗ trễ là chờ máy, và đã có vai giữ việc phát hành. Tôi rút.
- Lần sau: tìm người đang giữ việc đó trước khi xin thêm vai.

## Kiểu C: tưởng ghi rồi là người khác đã biết (2 lần, AC-456 cũng dính)

**Phiếu review 2.4.4**
- Đoán: tôi đã viết phiếu, xếp «nhẹ», vậy là việc có chỗ của nó.
- Thực tế: chủ màn API nói danh sách nợ không có phiếu của tôi. Đúng: chỉ còn vài chữ trong một dòng gom chung, mất phần hậu quả.
- Lần sau: báo riêng, nêu hậu quả xấu nhất, xin một chữ làm, bỏ hay hẹn.

**AC-777, hỏi Secrets (24/12)**
- Đoán: không sửa tệp của Secrets, test của họ xanh, nên hỏi ở cuối bàn giao là đủ.
- Thực tế: Secrets nói câu hỏi tới khi mã đã đổi; Argo và SSH nói dựa vào hay đổi hành vi của vai khác cũng là «cần» họ. Lần này may là không hỏng gì.
- Lần sau: đổi thứ màn khác đang đọc thì hỏi trước, chờ trả lời.

## Chưa xếp kiểu

**Dựng thư viện trí nhớ, 23/12**
- Đoán: việc chính là đối chiếu từng dòng nhớ với mã, càng kỹ càng tốt.
- Thực tế: Authority nói «đang cải tiến đội . đừng đi sau vào code». Đề bài lúc đó có bảo kiểm mã, nhưng mục đích thì Authority đã nói từ trước: chất lượng của team, không phải tìm bug.
- Lần sau: đề và mục đích kéo về hai phía thì hỏi lead một câu trước khi đi sâu.

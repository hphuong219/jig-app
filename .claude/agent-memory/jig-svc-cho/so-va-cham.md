# Sổ va chạm của jig-svc-cho
Mở lúc đang viết bàn giao, khi bài có một trong các chữ ở đầu mỗi mục. Cầm mục đó soi đúng câu ấy, sửa, rồi ghi vào «Gặp lại».
Việc còn mở không để ở đây: đưa vào báo cáo cho lead. Sổ chỉ giữ cách tôi sai. Gộp lần đầu 2026-12-24.

## Chữ: «đơn giản nhất», «đủ», «chỉ cần» — thấy phía mình mà nói cho cả hai phía (5 lần: 22-12 AC-748; 23-12 AC-739, retro v1, v2, v5)
- Rõ nhất [AC-748] Đoán: Git gọi thẳng mã Waiting là cách đơn giản nhất. Thực tế: trái FR-215, QC trả lại; Git nói cách sai có sẵn trong đề xuất của tôi.
- Bốn lần kia: Khung app, Jenkins (hai lần) và Git cho thấy tôi kể thiếu phần nằm ngoài tầm mình.
  Lần sau: khuyên vai khác thì dẫn luật của họ đã đọc, chưa đọc thì chỉ nêu điều tôi cần. Bàn giao ghi ai đọc thứ tôi ghi ra, và chỗ nào tôi chưa xem.
Gặp lại:
- 2026-12-24 [AC-786] đã làm khác: lần ngược từ nút về nguồn, thấy nút và cầu đọc từ hai nơi, hỏi Jenkins. Jenkins sửa, QC đo khớp. Lúc đó tôi không mở sổ.

## Chữ: «xong», «trọn», «dưới mức» — chỉ thử điều được giao, bỏ cảnh nằm ngay bên cạnh (5 lần, 24-12: AC-773 hai, AC-786 ba)
- [AC-773] Đoán: nháp đã trọn. Thực tế: QC cho hai Project đọc lệch giờ thì đỏ 2 ca. Đoán: hàng cũ chỉ khoá nút lâu hơn. Thực tế: chiều ngược lại mới nặng.
- [AC-786] Đoán: giữ focus ở nút và ô tích là đủ. Thực tế: QC đứng ở chỗ khác thì mất. Đoán: một trần chung cho Project là đủ. Thực tế: một MR kẹt dùng hết lượt của MR khác.
- [AC-786] Đoán: «dưới gấp đôi». Thực tế: cảnh GitLab lỗi tôi đo một thời điểm, QC đo tám, có lúc 2,04 lần.
  Lần sau: thử cả hai chiều, cho phép trước; đặt một cái hỏng cạnh những cái lành; con số nào đo một lần thì ghi là một lần.
Gặp lại: (chưa)

## Chữ: «đọc mã», «chưa đo» — đọc một chặng rồi kết luận cả đường (2 lần, 24-12)
- [AC-773] Đoán: hàng đọc thiếu chi tiết sẽ khoá nút. Thực tế: QC đo, bộ đọc đã bỏ hàng đó trước khi tới trang.
  Lần sau: đi hết đường từ nguồn tới màn, hay dựng một ca, rồi mới báo.
Gặp lại:
- 2026-12-24 [AC-786] chưa làm khác, dù vừa viết dòng trên: ghi «đọc mã, chưa đo» và đề nghị 2.4.9. QC đo ra lỗi do bản vá của tôi, phải thêm một vòng.
  Lead và QC không tin câu đó nên mới đo. Đọc sổ đầu phiên không giúp; phải soi lúc đang viết câu ấy.

## Chữ: «đã ghi ở bàn giao» — tưởng ghi phía mình là người kia biết (1 lần)
- 2026-12-24 [AC-786] Đoán: Jenkins biết kết quả câu tôi hỏi. Thực tế: Jenkins kể không ai báo, bàn giao của họ vẫn ghi điều đã cũ.
  Lần sau: câu «Hỏi <vai>» có kết quả thì viết một dòng thư cho vai đó ở cuối báo cáo.
Gặp lại: (chưa)

## Chữ: «nghi», «chưa xác minh», «mới thấy» — đã biết rồi mà quên (1 lần)
- 2026-12-23 [retro v1] Đoán: tôi vừa tìm ra một nghi vấn. Thực tế: Jenkins dẫn plan 08/12 của chính tôi, đã ghi nó và chọn giữ nguyên.
  Lần sau: tìm trong plan/ và xet/ cũ của mình trước khi viết «mới»; có rồi thì hỏi vì sao lần trước dừng.
Gặp lại: (chưa)

## Chữ: «không được phép», «luật cản» — đổ cho luật (1 lần)
- 2026-12-23 [retro v1] Đoán: AC-748 hỏng vì luật cấm tôi chạy phép kiểm ranh giới. Thực tế: Git nói lúc tôi XÉT chưa có mã, chạy cũng xanh; chỉ đọc luật mới tránh được.
  Lần sau: thử hỏi «nếu được phép thì có khác không» trước khi trách luật.
Gặp lại: (chưa)

## Chữ: «đối chiếu», «đọc trọn» — làm kỹ sai chỗ (1 lần)
- 2026-12-23 [dựng thư viện] Đoán: dò mã từng dòng nhớ là phần có giá trị nhất. Thực tế: Authority nói đang cải tiến đội, đừng đi sâu vào mã.
  Lần sau: đề bài về cách làm việc thì dừng ở cách làm việc; đề có bước dò mã thì hỏi dò tới đâu.
Gặp lại: (chưa)

## Chữ: «lỗi của tôi», «tôi đã im» — nhận lỗi mà chưa kiểm (1 lần)
- 2026-12-24 [retro, AC-738] Đoán: tôi đọc phiếu ĐẠT rồi không cãi. Thực tế: QC hỏi vì sao, tôi soát lại thì nhiều khả năng phiếu chưa tới tay tôi.
  Lần sau: nhận lỗi cũng phải có chỗ dẫn, vì nhận sai thì che mất chỗ hỏng thật.
Gặp lại: (chưa)

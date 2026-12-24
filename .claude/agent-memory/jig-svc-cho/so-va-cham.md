# Sổ va chạm của jig-svc-cho
Mở trước khi gửi bài, lúc bài có một trong các chữ ở đầu mỗi mục. Tìm chữ đó trong bài mình, đọc mục ấy, sửa bài, rồi ghi ngày vào «Gặp lại».
Việc còn mở không để ở đây: đưa vào báo cáo cho lead. Sổ chỉ giữ cách tôi sai.

## Chữ: «đơn giản nhất», «đủ», «chỉ cần», «phần của tôi là…» — thấy phía mình mà nói cho cả hai phía (8 lần)
- 2026-12-22 [AC-748] Đoán: Git gọi thẳng mã Waiting là cách đơn giản nhất. Thực tế: trái FR-215, QC trả lại; Git nói cách sai có sẵn trong đề xuất của tôi.
  Lần sau: khuyên vai khác thì dẫn luật của họ đã đọc; chưa đọc thì chỉ nêu điều tôi cần, để họ chọn cách.
- 2026-12-23 [AC-739] Đoán: sửa Close vậy là trọn. Thực tế: Khung app nêu một chuyện ở Activity, tôi soi lại mới thấy nút Close của mình cũng dính.
  Lần sau: bàn giao ghi ai đọc thứ tôi ghi ra, không chỉ ghi tôi đã đổi gì.
- 2026-12-23 [retro v1] Đoán: ba loại kiểm tĩnh là đủ, đo «0 lần đỏ». Thực tế: Jenkins chỉ ra hai phép bị bỏ sót, hai AC vẫn trượt mà số đo của tôi báo 0.
  Lần sau: đề nghị phép đo nào thì thử nó trên các ca đã hỏng trước.
- 2026-12-23 [retro v2] Đoán: tôi đã nói hết phạm vi một nghi vấn. Thực tế: Jenkins cho thấy nó rộng hơn. Chi tiết ở danh sách của Authority.
  Lần sau: ghi cả chỗ chưa xem, không chỉ chỗ đã xem.
- 2026-12-23 [retro v5] Đoán: phần GitLab của tôi nhỏ nên nhập vào jenkins là gọn. Thực tế: Git nói tôi kể thiếu, ba AC gần đây nằm ở phía GitLab.
  Lần sau: đếm việc đã làm, không đếm dòng mã.
- 2026-12-24 [AC-773] Đoán: bản nháp XÉT của tôi trọn. Thực tế: QC thêm ca hai Project đọc lệch giờ, nháp đỏ 2 ca.
  Lần sau: nháp nào gộp dữ liệu từ nhiều nguồn thì thử lúc các nguồn lệch nhau (giờ đọc, tên gọi) trước khi đưa QC.
- 2026-12-24 [AC-773] Đoán: hàng không vẽ lại thì chỉ khoá nút lâu hơn. Thực tế: QC đo chiều ngược lại mới là chiều nặng.
  Lần sau: thấy màn giữ dữ liệu cũ thì thử cả hai chiều, chiều cho phép trước, và bấm tới lúc gửi.
- 2026-12-24 [AC-786] Đoán: vẽ lại thường hơn thì giữ focus ở nút và ô tích của hàng là xong. Thực tế: QC đứng ở link và thanh lô thì mất; đo ra do bản vá của tôi.
  Lần sau: đổi lúc nào bảng vẽ lại thì thử focus ở mọi thứ bấm được, trên cả bản trước lẫn bản sau.
Gặp lại: (chưa)

## Chữ: «nghi», «chưa xác minh», «mới thấy» — đã biết rồi mà quên (1 lần)
- 2026-12-23 [retro v1] Đoán: tôi vừa tìm ra một nghi vấn. Thực tế: Jenkins dẫn plan 08/12 của chính tôi, đã ghi nó và chọn giữ nguyên.
  Lần sau: tìm trong plan/ và xet/ cũ của mình trước khi viết «mới»; có rồi thì hỏi vì sao lần trước dừng.
Gặp lại: (chưa)

## Chữ: «đọc mã», «suy từ mã», «chưa đo» — đọc một chặng rồi kết luận cả đường (2 lần)
- 2026-12-24 [AC-773] Đoán: hàng đọc thiếu chi tiết sẽ khoá nút Merge. Thực tế: QC đo, bộ đọc của Waiting đã bỏ hẳn hàng đó trước khi tới trang.
  Lần sau: điều ghi «đọc mã» thì đi hết đường từ nguồn tới màn, hay dựng một ca, rồi mới báo.
- 2026-12-24 [AC-786] Đoán: nút khoá tới 5 phút sau lô là chuyện để 2.4.9. Thực tế: QC đo thấy nó do chính bản vá của tôi sinh ra, và gặp ở quá nửa số lượt.
  Lần sau: viết «chưa đo» trong bàn giao thì đo ngay trên cả bản cũ lẫn bản mới, rồi mới xếp nó vào bản nào.
- 2026-12-24 [AC-786] Đoán: trần 8 lượt đọc cho cả Project là đủ, vì tôi chỉ đo lúc mọi MR cùng kẹt. Thực tế: QC đo một MR kẹt dùng hết lượt của MR khác.
  Lần sau: đặt trần hay bộ đếm thì hỏi nó thuộc về ai, rồi thử cảnh một cái hỏng nằm cạnh những cái lành.
Gặp lại: (chưa)

## Chữ: «không được phép», «luật cản» — đổ cho luật (1 lần)
- 2026-12-23 [retro v1] Đoán: AC-748 hỏng vì luật cấm tôi chạy phép kiểm ranh giới. Thực tế: Git nói lúc tôi XÉT chưa có mã, chạy cũng xanh; chỉ đọc luật mới tránh được.
  Lần sau: thử hỏi «nếu được phép thì có khác không» trước khi trách luật.
Gặp lại: (chưa)

## Chữ: «đối chiếu», «đọc trọn» — làm kỹ sai chỗ (1 lần)
- 2026-12-23 [dựng thư viện] Đoán: dò mã từng dòng nhớ là phần có giá trị nhất, nên tôi đọc gần hết mã của màn. Thực tế: Authority nói đang cải tiến đội, đừng đi sâu vào mã.
  Lần sau: đề bài về cách làm việc thì dừng ở cách làm việc; đề có bước dò mã thì hỏi dò tới đâu.
Gặp lại: (chưa)

## Chữ: «lỗi của tôi», «tôi đã im» — nhận lỗi mà chưa kiểm (1 lần)
- 2026-12-24 [retro, AC-738] Đoán: tôi đọc phiếu ĐẠT rồi không cãi. Thực tế: QC hỏi vì sao, tôi soát lại thì nhật ký còn ghi «chờ QC»; nhiều khả năng phiếu chưa tới tay tôi.
  Lần sau: nhận lỗi cũng phải có chỗ dẫn, vì nhận sai thì che mất chỗ hỏng thật (lần này là phiếu ĐẠT không quay về chủ màn).
Gặp lại: (chưa)

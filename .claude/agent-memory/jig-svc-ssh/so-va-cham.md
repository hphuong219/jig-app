# Sổ va chạm
Những lần tôi tin một điều rồi có người hay kết quả nói khác. Nguyên nhân lỗi nằm ở mang.json; ở đây là cách tôi nghĩ.

## Kiểu A — viết điều chưa kiểm như điều đã biết (7 lần)
- 2026-12-22 [AC-752] Tôi đoán bảng chọn thư mục trả cả tệp ẩn. WebKit bỏ hết; e2e của QC lộ ra khi mã đã xong. Cùng ô đó tôi ghi symlink «phải đo», còn câu này thì viết như hiển nhiên.
- 2026-12-23 [AC-769] Tôi tin tệp 200.000 thẻ chỉ có rủi ro ném lỗi. QC đo: màn treo khoảng một phút. Đúng ca, sai câu hỏi.
- 2026-12-23 [retro] Tôi nói chạy test theo scope thì bắt được lỗi AC-760, để bênh một đề nghị. Tra units.toml thì không; phải rút.
- 2026-12-23 [AC-663] Tôi tin SSH không có mưa, sét vì trí nhớ ghi ở ba tệp. Quyết định đã đảo từ 15-12; Khung app cũng báo. Ba chỗ ghi giống nhau vẫn chỉ là một nguồn, là tôi.
- 2026-12-24 [AC-775] Gặp lại, kịp sửa: viết «app chặn /ssh/cu» từ một dòng grep; trước khi gửi mở cả hàm ra đọc thì thấy sai.
- 2026-12-24 [AC-791] Gặp lại, không kịp: viết đóng tệp đứng trước «không mất gì», mới đọc mã. QC đo rồi tôi đo: chữ đang gõ vào Host khác.
- 2026-12-24 [AC-791, retro] Gặp lại, tự thấy sau khi đã gửi: báo câu báo «đọc rõ ở cả ba theme» mà ảnh Storm trùng từng byte với Frost; viết nao.py «không dùng lần nào» trong khi đã chạy `bay`.
  Lần sau (cả bảy): mã thì tôi đo, câu chữ thì tôi tin. Soát câu trước khi gửi: «không sao» cũng là khẳng định; `tệp:dòng` thì đọc trọn hàm; quyết định thì mở PRD, units.toml; cỡ lớn thì hỏi cả «mất bao lâu».

## Kiểu B — tưởng mã chạy là xong, quên luật có sẵn của repo (3 lần)
- 2026-12-22 [AC-760] chữ nhật ký viết tiếng Việt; [AC-765] ba tên toàn cục ở cửa sổ tách; [AC-768] sai định dạng, 6 biên bản e2e hết hiệu lực. Cả ba bàn giao sau `node --check`, QC trả lại.
  Lần sau: chạy phép tĩnh của repo trước bàn giao → thu.md. 24/12, bốn AC đều chạy trước: không lần nào bị trả vì phép tĩnh.

## Kiểu C — đo đúng cảnh mình nghĩ tới, bỏ cảnh bên cạnh (3 lần)
- 2026-12-22 [AC-768] Vá lối thoát sớm cho Phiên cũ, không hỏi lại cho Phiên mới. QC dựng ca: Phiên mới không có mốc nào.
- 2026-12-24 [AC-791] 22 ca xterm thật xanh thì tin phần con trỏ đã kín. Khung app thử con trỏ ở nút trong hộp thoại và nút ngoài terminal: hai lỗi, đều do bản vá của tôi.
- 2026-12-24 [AC-791] Chụp câu báo trên terminal trống, thấy rõ. QC cho terminal đầy chữ: không đọc được.
  Lần sau: bảng mọi cảnh trước khi sửa. Con trỏ có thể đứng ở terminal, tệp, ô nhập, nút, cây, hộp, màn khác; Phiên có mới, nhận lại, bản cũ; terminal có trống và đầy.

## Hỏi muộn
- 2026-12-24 [AC-791] Tôi tin: không sửa tệp của Khung app thì khỏi hỏi trước, viết mã xong mới ghi «Hỏi». Khung app trả lời kèm hai lỗi, thành thêm một vòng.
  Lần sau: dựa vào hành vi của họ cũng là cần họ. Hỏi trước, và hỏi «có làm hỏng gì bên bạn không», đừng chỉ hỏi cái tên.

## Đoán đúng ở chỗ khó
- 2026-12-22 [AC-763] Tôi ghi «chưa chắc»: thư mục chỉ có tệp ẩn thì màn có thể im lặng. QC đo ba lượt, đúng vậy. Chỗ tôi ngờ thì thường ngờ trúng, nhưng vẫn viết mã trước khi đo nên tốn một phiếu trượt.
- 2026-12-23 [AC-769 vòng 2] QC viết dựng cây mới vẫn chậm. Tôi gom chữ, đo ở ba cỡ rồi mới giao; QC đo lại, ghi cách này đúng. Con số làm người kia đổi ý.

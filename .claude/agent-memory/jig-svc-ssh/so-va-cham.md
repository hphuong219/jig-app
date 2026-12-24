# Sổ va chạm
Những lần tôi tin một điều rồi có người hay kết quả nói khác. Nguyên nhân lỗi nằm ở mang.json; ở đây là cách tôi nghĩ.

## Kiểu A — viết điều chưa kiểm như điều đã biết (6 lần)
- 2026-12-22 [AC-752] Tôi đoán: bảng chọn thư mục trả cả tệp ẩn. Cùng ô đó tôi ghi symlink «chưa rõ, phải đo», còn câu này thì viết như hiển nhiên.
  Thực tế: WebKit bỏ hết tệp ẩn, không báo; e2e của QC lộ ra khi mã đã xong, PRD phải thu hẹp.
  Lần sau: soát cả những câu mình không thấy ngờ. Câu nào về nền tảng mà không có nguồn thì là «đoán».
- 2026-12-23 [AC-769] Tôi đoán: gỡ vỏ từng thẻ tại chỗ là rẻ; tệp 200.000 thẻ chỉ có rủi ro ném lỗi, và tôi dặn QC kiểm đúng điều đó.
  Thực tế: QC đo, màn treo khoảng một phút. Tôi nghĩ tới đúng ca nhưng hỏi sai câu.
  Lần sau: với ca cỡ lớn hỏi đủ hai câu, «có hỏng không» và «mất bao lâu», trước khi viết mã.
- 2026-12-23 [retro vòng 2–3] Tôi đoán: chạy test theo scope của tệp vừa sửa thì bắt được lỗi AC-760, và dùng câu đó để bênh một đề nghị.
  Thực tế: tra units.toml thì scope không ra test đã bắt lỗi ấy. Tôi phải rút câu này ở vòng 3.
  Lần sau: lý lẽ để thuyết phục người khác thì tra trước khi nói, không phải sau khi đã bỏ phiếu.
- 2026-12-23 [AC-663] Tôi tin: SSH không có mưa, sét, vì trí nhớ ghi thế ở ba tệp.
  Thực tế: đối chiếu nguồn thì quyết định đã đảo từ 15-12, có trong PRD và units.toml; chủ khung app cũng báo tôi ghi ngược. Ba chỗ ghi giống nhau vẫn chỉ là một nguồn, là tôi.
  Lần sau: viện một quyết định thì mở PRD hay units.toml, không viện trí nhớ.
- 2026-12-24 [AC-775] Gặp lại. Tôi viết vào bàn giao và trí nhớ: app chặn mở /ssh/cu, chỉ từ một dòng grep ở main.swift.
  Thực tế: đọc cả hàm thì luật đó chỉ cho cửa sổ phụ. Lần này tôi tự mở nguồn soát trước khi gửi nên kịp sửa.
  Lần sau: dẫn `tệp:dòng` thì đọc trọn hàm chứa dòng đó trước khi viết câu, không phải sau.
- 2026-12-24 [AC-791] Tôi viết trong bàn giao: đóng tệp đứng trước thì màn nhảy tab, «không mất gì», mới đọc mã.
  Thực tế: QC đo thấy màn nhảy sang Host khác; tôi đo tiếp bằng xterm thật thì chữ đang gõ vào terminal của Host đó.
  Lần sau: câu «không sao» cũng là một khẳng định. Chỗ nào đổi tab hay focus thì đo chữ gõ rơi vào đâu trước khi nói nhẹ.

## Kiểu B — tưởng mã chạy là xong, quên luật có sẵn của repo (3 lần)
- 2026-12-22 [AC-760] Tôi tin chữ nhật ký thì viết tiếng Việt được. Test AC-32 đỏ, QC trả lại.
- 2026-12-22 [AC-765] Tôi thêm ba tên toàn cục ở cửa sổ tách, bàn giao sau `node --check`. QC chạy ranh_gioi thì đỏ, trả lại.
- 2026-12-22 [AC-768] Tôi lại bàn giao sau `node --check`. Check dài đỏ vì sai định dạng, 6 biên bản e2e hết hiệu lực.
  Lần sau (cả ba): chạy phép tĩnh của repo trước bàn giao → thu.md. Biên dịch được không nói gì về luật.
- 2026-12-24 [AC-791] Tôi tin: 22 ca xterm thật xanh thì phần con trỏ đã kín.
  Thực tế: Khung app đo ra hai ca tôi không nghĩ tới, con trỏ ở nút trong hộp thoại và ở nút ngoài terminal. Ca của tôi toàn bắt đầu từ terminal hay tệp.
  Lần sau: đụng focus thì liệt kê mọi chỗ con trỏ có thể đang đứng (terminal, tệp, ô nhập, nút, cây, hộp, màn khác), mỗi chỗ một ca.

## Đi một mình
- 2026-12-22 [AC-768] Tôi tin: đọc mốc hỏng thì thoát là an toàn, vì không đè mốc đang có.
  Thực tế: QC dựng ca Phiên mới, thoát ở đó thì Phiên không có mốc nào. Tôi vá cho Phiên cũ mà không hỏi lại cho Phiên mới. Phải thêm vòng 3.
  Lần sau: thêm một lối thoát sớm thì đi hết từng loại Phiên (mới, nhận lại, bản cũ) và hỏi ai làm nốt phần bị bỏ.

## Đoán đúng ở chỗ khó
- 2026-12-22 [AC-763] Tôi ghi «chưa chắc»: chọn thư mục chỉ có tệp ẩn thì WebKit có thể bắn cancel và màn im lặng. QC đo ba lượt, đúng vậy; Authority chấp nhận giới hạn.
  Giữ lại: chỗ tôi ngờ thì tôi ngờ trúng. Nhưng đã ngờ mà vẫn viết mã trước khi đo, nên vẫn tốn một phiếu trượt.
- 2026-12-23 [AC-769 vòng 2] QC viết dựng cây mới vẫn chậm bậc hai. Tôi dựng cây mới có gom chữ, đo ở ba cỡ trước khi bàn giao. QC đo lại: khoảng 0,2 giây, và ghi cách này đúng.
  Giữ lại: đo ở ba cỡ thì cãi lại được, và người kia đổi ý vì con số.

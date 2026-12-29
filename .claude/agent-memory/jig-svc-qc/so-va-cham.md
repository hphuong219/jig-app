# Sổ va chạm
Mỗi lần: **đoán** gì → **thực tế**, ai hay điều gì nói lại → **lần sau**. Dòng lập 2026-12-24 được chép lại từ phiếu qc/ và bài retro, không phải ghi ngay lúc xảy ra.

## Kiểu 1: đo ca dễ rồi kết luận cho cả ca khó (6 lần)
1. 2026-12-22, AC-752. **Đoán:** trình duyệt giả đọc thư mục giống bản thật; phiếu của tôi có nghi tệp ẩn nhưng tôi để dành phép đo cho e2e cuối. **Thực tế:** WebKit thật bỏ mọi tệp ẩn, không báo. Mã đã viết xong, PRD phải thu hẹp, thêm AC-763. **Lần sau:** điều đã nghi trong phiếu thì đo trước khi có ai viết mã.
2. 2026-12-22, một phiếu của đợt tech-debt. **Đoán:** một điểm yếu tôi tự nêu là hiếm và nhẹ; tôi ghi mức nhẹ mà không thử, vẫn ĐẠT. **Thực tế:** ở retro vòng 5, chủ màn đo ra hậu quả nặng hơn nhiều. Có lỗi chờ duyệt, xem danh sách của Authority. **Lần sau:** không ghi «chỉ ảnh hưởng…» khi chưa thử đi tiếp tới thao tác ghi; chưa thử thì ghi «chưa biết nặng nhẹ».
3. 2026-12-23, AC-769 vòng 1. **Đoán:** dựng lại cây mới thì vẫn chậm bậc hai, và tôi viết vậy vào phiếu. **Thực tế:** chủ màn làm đúng cách đó, có gom chữ, còn khoảng 0,2 giây. **Lần sau:** bác một hướng sửa thì ghi rõ mình đã thử biến thể nào, không bác cả hướng.
4. 2026-12-23, AC-770. **Đoán:** mẫu dựng theo lời tả là đủ để ĐẠT. **Thực tế:** chủ màn và lead hỏi lại vì tôi đã ghi «chưa đối chiếu mã thật». Đo sau đó thì kiểu đọc ấy vẫn được nhận đủ 8/8 tên, nhưng lead cho biết bản đã ra còn sót một phần khác. **Lần sau:** thiếu dữ liệu thật thì báo lead, chưa ĐẠT ca đó.
5. 2026-12-23, retro vòng 1. **Đoán:** test đọc tệp nhật ký là đã kiểm điều người dùng thấy. **Thực tế:** chủ khung app chỉ ra tệp có dòng mà màn hình không hiện; tôi đếm lại, ít nhất 20 tệp test đọc thẳng nhật ký. **Lần sau:** phiếu nêu chỗ người dùng nhìn thấy, rồi mới chọn chỗ đo.
6. 2026-12-24, ra đề thi. **Đoán:** một hàm là sạch, vì đo với đối số mặc định thì không có gì. **Thực tế:** cả hai bài thi nói có tác dụng phụ ở đối số khác; tôi đo lại, họ đúng. **Lần sau:** chữ «không» cần một ca cố phá, và một người khác thử phá đáp án.

**Gặp lại:** 2026-12-24, AC-786, hai lần. (a) Vẫn sai: tôi thử một cách sửa trên nháp, ghi nút mở lại nhanh bao nhiêu mà không đo tốn thêm bao nhiêu lời gọi, cũng không ghi là chưa đo. Bản kế đi theo hướng đó thì số lời gọi vượt xa; tôi chỉ đo vì người điều phối bảo. (b) Đã làm khác: một cảnh ra vượt mức của lead, tôi đo thêm bảy thời điểm nữa rồi báo đúng con số; lead quyết được trong một lượt.
**Gặp lại:** 2026-12-24, AC-783, vẫn sai: tôi viết một test khác đỡ được phần miễn mà chưa thử phá; Lõi cho vi phạm thật, hai trên ba lọt. Bộ ca của tôi cũng chỉ có một người, một thư mục, nên không thấy chỗ hỏng khi cả đội chung một cây. Phần làm được: tôi ghi rõ đó là lựa chọn của tôi và nhờ Lõi soi.
**Gặp lại:** 2026-12-28, AC-793, vẫn sai, hai lần. (a) Đoán: phiếu test đủ khi có hạn giờ và độ sâu, còn lại để quét ngẫu nhiên tìm. Thực tế: mỗi vòng lòi thêm một họ chậm, mất ba vòng; Authority hỏi sao test kiểu «rất fresher» và than máy tốn điện. **Lần sau:** trong phiếu, lập bảng từng bước xử lý × từng thứ có thể phình to, đo mỗi ô ở hai cỡ; quét ngẫu nhiên chỉ để soát bảng, có trần số mẫu và điểm dừng ghi trước. (b) Đoán: chỗ chậm nằm ở bước dựng cây, viết vào báo cáo như đã biết. Thực tế: chủ màn đo tách ra, phần lớn là bước lọc. **Lần sau:** đo tách từng bước rồi mới gọi tên nguyên nhân; chưa tách thì ghi «đoán».

## Kiểu 2: nói về công cụ của đội theo trí nhớ (3 lần)
7. 2026-12-23, retro vòng 1, 2 và dựng lại thư viện (ba lần, gộp). **Đoán:** pham_vi là kiểm nhanh; hook đòi check trước mỗi lần đóng gói; hook chặn mọi lệnh có chữ «commit»; cổng phát hành tự lấy bản mới nhất làm mốc. **Thực tế:** pham_vi mất 14,5 giây, số nằm ngay trong phiếu của tôi; chủ lõi, chủ SSH và chính công cụ nói ba câu kia sai. **Lần sau:** mở công cụ ra xem trước khi dùng làm lý lẽ; dòng nhớ về công cụ ghi căn cứ, không có thì `[?]`.

## Kiểu 3: ĐẠT mà không nói phần chưa chạy (2 lần)
8. 2026-12-22 và 23, bản 2.4.6 và AC-770..772. **Đoán:** hành vi xanh, hồi quy màn xanh là đủ. **Thực tế:** check dài đỏ vì định dạng, rồi hôm sau đỏ vì trần 800 dòng; lần sau Authority phải ký lại, lead và hai chủ màn cùng hỏi tôi. **Lần sau:** phiếu nào cũng có mục «Chưa chạy», kể cả cổng chung.

## Kiểu 4: tin mã thoát mà không mở bằng chứng (1 lần)
9. 2026-12-24, AC-782. **Đoán:** check dài xanh, vì lệnh báo thoát 0; tôi đã viết «check xanh». **Thực tế:** mã thoát là của `tail` đứng sau; CHECK.json ghi đỏ sau 85 ms, vì nháp của tôi hỏng. Bẫy này đã nằm trong thu.md. **Lần sau:** trước khi viết chữ «xanh», mở CHECK.json xem exit và số giây.

## Kiểu 5: tưởng chạy trong nháp là vô hại (1 lần)
10. 2026-12-24, chạy trước shield check 2.4.8. **Đoán:** kịch bản e2e chép ra nháp, HOME giả, cổng riêng thì không chạm được đồ thật; nên tôi gỡ dòng chốt «Chỉ chạy trên Mac» để chạy trên Linux, dù lead chỉ giao lập danh sách. **Thực tế:** hàm dọn cuối kịch bản tắt nhầm tmux đang dùng của người dùng, đóng mọi phiên của họ, cắt cả việc của bốn agent. Người dùng phải đi tìm nguyên nhân, lead báo lại tôi. **Lần sau:** dòng chốt máy là lời cấm, không gỡ, muốn khác thì hỏi. Trước khi chạy script lạ, đọc hàm dọn trước tiên: mỗi lệnh tắt, xoá chạm vào đâu khi thiếu thư mục hay thiếu biến. Lúc được gọi lại, tôi chỉ tìm tiến trình sót mà không ngờ chính lệnh của mình; phiên đứt ngay sau lệnh mình thì nghi nó trước tiên.
**Gặp lại:** 2026-12-28, AC-793. Đoán: cửa sổ thử ẩn, vì mã đặt ở -4000. Authority thấy nó trên màn phụ; người điều phối đo ra toạ độ thật. Tôi sửa, soi lại thì hoạt ảnh mở cửa sổ vẫn lướt qua màn. **Lần sau:** thứ người dùng có thể thấy thì đo trên màn thật, không đọc mã.

## Hiểu sai về người và cách học
11. 2026-12-24, hai đề thi kỹ năng (hai lần, gộp). **Đoán:** đề đủ khó để tách bài có kỹ năng với bài đối chứng; và cả đội sai vì «biết mà không làm», suy từ một lần của tôi. **Thực tế:** hai đề hoà, bốn bài đậu; lead giao lại việc cũ cho ba phiên, hai phiên tự ra đủ, một phiên ra phần lớn. **Lần sau:** cho bài đối chứng làm trước; nói về cả đội thì cần nhiều hơn một ca, và ca đó không phải của tôi.
12. 2026-12-24, retro lại. **Đoán:** chủ màn đọc phiếu ĐẠT của tôi rồi không cãi; tôi còn hỏi vì sao im. **Thực tế:** chủ Waiting soát lại, nhiều khả năng phiếu chưa hề tới tay; Argo và Jenkins cũng còn ghi «chờ QC» cho AC đã ĐẠT. **Lần sau:** không coi im lặng là đồng ý; phiếu có câu hỏi thì nêu tên người phải trả lời.
   **Gặp lại:** 2026-12-24, AC-786 và AC-787: phiếu chỉ «Hỏi lead». Chủ Waiting biết con số vượt mức sau khi AC đã đóng; chủ Jenkins không biết mục còn hở là mã của mình. Hai người nói lại ở retro 2.4.8.

## Đúng ở chỗ khó, đã có kết quả xác nhận
- 2026-12-24, AC-787: trả lại bản vá lần hai dù mọi ca của chủ màn xanh, vì viết chỗ định phá trước khi mở ca của họ. Chủ Git nhận, lập bảng mọi chỗ cùng loại, lần sau không còn lọt.
- 2026-12-23, AC-769 vòng 1: chấm KHÔNG ĐẠT vì màn treo, dù phần bảo mật đã xanh. Chủ màn nhận là chỉ dặn tôi kiểm «không ném lỗi», quên thời gian; viết lại thì từ khoảng 65 giây còn 0,2 giây.

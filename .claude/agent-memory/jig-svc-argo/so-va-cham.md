# Sổ va chạm — jig-svc-argo

Các lần trước 24/12 chép lại từ phiếu QC, XÉT và bài retro của tôi, không phải nhớ ra.

## Câu trả lời đã nằm sẵn, tôi không mở
1. 2026-12-22, AC-741, luật ghi đệm
   - Đoán: hành vi đúng là bàn giao được; tôi ghi thẳng vào bộ nhớ đệm chung.
   - Thực tế: QC trả lại. 11/11 ca hành vi xanh nhưng phạm luật L3, và bảng miễn trừ của luật đó có sẵn ba hàm của tôi. Mã dở còn làm đỏ phiếu AC-745 của người khác.
   - Lần sau: diff có thêm hàm thì chạy phép tĩnh trước khi viết bàn giao.
2. 2026-12-22, AC-741, bác cách ngắn
   - Đoán: cách ba dòng bỏ sót đường Sign in PROD. XÉT ghi «Không khuyên».
   - Thực tế: retro vòng 5 đọc lại thì dòng tôi dẫn là Forget; script nháp cho thấy cách ngắn chạy được. bay.md đã ghi đúng từ hôm trước.
   - Lần sau: mỗi `tệp:dòng` làm căn cứ thì ghi kèm tên hàm chứa nó, và tìm tên hàm đó trong bay.md.
   - Gặp lại 2026-12-24, AC-778: lại có hai cách. Đã làm khác: khai tật của mình, đo trước, cách kia hẹn 2.4.9 chứ không bác. Lead nhận, QC ĐẠT lần đầu.
3. 2026-12-21, AC-735, sửa một nửa
   - Đoán: vá đường Reload và Delete là xong chuyện quyền của token cũ.
   - Thực tế: drawer Why? vẫn sai, hôm sau phải mở AC-741. Chính review của tôi ngày 21/12 đã nêu drawer đó.
   - Lần sau: trước khi viết «xong», mở lại phiếu đã sinh ra việc này và đánh dấu từng ý.

## Nói chắc về thứ chưa thử
4. 2026-12-22, AC-741, test cũ
   - Đoán: XÉT ghi các test đang có «vẫn chạy».
   - Thực tế: QC thấy 3 dòng AC-735 đỏ, phải tự tìm ra là do hành vi mới, đúng ý AC.
   - Lần sau: chạy rồi mới viết «vẫn chạy»; chưa chạy thì viết «chưa chạy».
5. 2026-12-23, retro, công cụ của đội
   - Đoán: hook đòi check trước mỗi commit; pham_vi.py là phép kiểm mã nhanh.
   - Thực tế: jig-svc-loi và jig-svc-ssh chỉ ra hook so hash cây; jig-svc-vo chỉ ra pham_vi.py dựng cầu giả, 14 giây.
   - Lần sau: dẫn công cụ làm lý lẽ thì đọc đầu tệp của nó trước.
6. 2026-12-23, trí nhớ của tôi
   - Đoán: bay.md ghi bộ đệm chung không gộp lời gọi đồng thời, tôi coi là đúng suốt ba tuần.
   - Thực tế: mở mã ra thì có gộp. Khoảng mười dòng khác cũng cũ. AC-741 đã ĐẠT mà «Đang dở» vẫn ghi chờ QC.
   - Lần sau: dòng nhớ không có căn cứ `⟨…⟩` thì coi là lời đoán.
   - Gặp lại 2026-12-24, AC-778: ĐẠT rồi mà «Đang dở» vẫn ghi chờ QC tới cuối ngày. Chưa làm khác. Đội đổi cách: thư tới ở đầu lời giao.
11. 2026-12-24, AC-778, phiếu xanh hết
   - Đoán: 11/11 ca của phiếu và mọi test cũ xanh là đủ; tôi không thử thêm cách làm sai nào.
   - Thực tế: QC dựng 11 bản cố ý sai, có hai bản phiếu bỏ lọt mà ca mới của QC bắt được. Mã của tôi không dính, nhưng tôi không biết điều đó.
   - Lần sau: phiếu xanh thì tự nghĩ thêm một cách làm sai ngoài phiếu.

## Hiểu sai người
7. 2026-12-23, retro vòng 1
   - Đoán: lead thấy ba phiếu trượt giống nhau mà không chịu sửa luật cấm chạy test.
   - Thực tế: lead đáp là xử từng phiếu nên không nhìn ra cả loạt; luật bắt nguồn từ lời Authority, lead không tự sửa được. Tôi rút câu trách.
   - Lần sau: hỏi luật từ đâu ra trước khi hỏi vì sao không ai sửa.
8. 2026-12-23, dựng thư viện
   - Đoán: việc chính là đối chiếu từng dòng nhớ với mã, vì đề bài có ghi.
   - Thực tế: Authority nói «đang cải tiến đội . đừng đi sau vào code».
   - Lần sau: việc về đội thì viết bài học trước, đối chiếu sau và chỉ phần cần.
10. 2026-12-24, retro, nhờ Setup một dòng
   - Đoán: chạm tệp của Setup là cái giá phải tránh. Ở AC-741 tôi viết «không khuyên» mà chưa hỏi họ.
   - Thực tế: Setup đáp nhiều khả năng là gật, một dòng không phải cái giá phải tránh. Họ cũng nhận là chưa từng nói với ai cứ hỏi họ.
   - Lần sau: viết «cần Setup gật một dòng» kèm dòng `Hỏi setup`, rồi mới so hai cách.
   - Gặp lại 2026-12-24, AC-778: có hỏi, nhưng một câu tôi để lẫn giữa đoạn dài, hai câu ở cuối tệp XÉT; cả ba không tới ai cho tới buổi retro. Hỏi được rồi Setup và Lõi đều gật.

## Đoán đúng ở chỗ khó
9. 2026-12-21, AC-734
   - Đoán: lượt hỏi quyền bắt đầu trước khi đổi token vẫn ghi câu cũ vào đệm mới. Tôi dựng lại được bằng script nháp trước khi vá.
   - Thực tế: QC chạy test mới trên mã cũ thì đỏ 12 ca, trên mã vá thì xanh.
   - Lần sau: giữ cách này. Lần đúng là lần tôi thử trước khi viết mã; lần sai (số 2) là lần thử sau.

# Nhu cầu của người dùng, xếp cho bản sau 2.4.7 (23/12/2026, cập nhật 24/12)

BA đề nghị thứ tự, Authority chọn. Tệp này chỉ ghi nhu cầu của người dùng; nợ kỹ thuật và lỗi nằm ở chỗ khác.
Lời trong «…» trích nguyên văn từ hồ sơ; câu hỏi BA soạn để trong "…". Điều chưa ai nói ghi `[giả định]`. Vai: P-OPS, P-DEV, P-LEAD (`personas-jig-2026-11-20.md`).
Cỡ công chưa có: chưa hỏi chủ màn cho các hướng dưới đây.

| # | Nhu cầu | Ai | Tình trạng | Đề nghị |
|---|---|---|---|---|
| 1 | Mở màn là dùng được, không phải chờ | P-OPS | Giao ba lần, màn Secrets vẫn phải chờ (24/12) | **Đo trên máy thật, rồi làm** |
| 2 | Tin được điều Jig nói | P-OPS, P-LEAD | Đã sửa từng chỗ; phần Compare đã duyệt | **Làm ở 2.4.8** |
| 3 | Người thứ hai tự dùng được Jig | P-DEV, P-LEAD | Chưa phục vụ | Một buổi cài thật, ngoài bản phát hành |
| 4 | Đang gõ ở SSH thì không bị cắt ngang | P-OPS | Giao ba lần, chưa hỏi lại | Hỏi lại |
| 5 | Đưa cả thư mục lên Host là đủ để chạy | P-OPS | Xong một nửa | Hỏi lại |
| 6 | Có chỗ chạy automation test | P-OPS | Chưa làm, treo từ 27/11 | Hỏi lại |
| 7 | Đăng nhập một lần, làm cả ngày | P-OPS | Đã giao, chưa hỏi lại | Hỏi lại |
| 8 | Ở PROD, biết ngay mình bấm được gì | P-OPS | Đã giao, chưa hỏi lại | Hỏi lại |
| 9 | Trước khi duyệt, thấy mình sắp đưa gì lên | P-LEAD | Từng có, đã bỏ 30/11 | Hẹn tới khi có P-LEAD thật |
| 10 | Giao diện có hiệu ứng đẹp | P-OPS | Đã giao | Bỏ, không thêm hiệu ứng mới |

## Chi tiết

**1. Tôi muốn mở màn là dùng được ngay, để không ngồi chờ giữa các việc.**
- Bằng chứng: 24/12 «tình trạng khi mở màn fetch secret ra đều phải chờ màn phản hồi 2,3s»; trước đó 02/12 «check thêm về performance của các màn như git .tôi thấy rất chậm»; 08/12 «tối ưu thêm về performance các màn»; 17/12 «hiện tại tôi thấy vẫn đang chậm» và «10 phút chung chỉ giảm số lượt gọi… chứ đâu giảm thời gian gọi đâu».
- Vì sao lặp: tới 24/12 mới hỏi chậm ở màn nào. Số đo của hai đợt sau phần lớn làm với dịch vụ giả, không phải trên máy và mạng Authority dùng.
- Tình trạng: đã giao ở 2.0.3, 2.2.0, 2.4.4. Màn Secrets thì theo lời Authority là lần nào mở cũng chờ. Các màn khác: chưa biết.
- Đang hỏi: "Lúc mở màn Secrets ra mà phải chờ, bạn đang nhìn thấy gì trên màn?"
- Hướng nhỏ nhất: đo một lần trên máy Authority, từ lúc mở tới lúc màn hiện ra (đã duyệt 24/12). Có số mới chọn cách sửa; sửa xong đo lại, rồi hỏi lại. Không che bằng khung chờ hay dữ liệu cũ.

**2. Tôi muốn tin được điều Jig nói, để không phải mở web hay mở mã kiểm lại.**
- Bằng chứng: 18/11 «phần key của prod tôi chọn compare với main không ra các điểm lệch với main»; 02/12 «Sao tôi có secret của prod nhưng không xem được?»; 02/12 «tab build jenkins sao k lấy được tag mới nhất để build»; 08/12 «tôi đã có token tại sao vẫn báo thiếu»; 23/12 «phần compare code lỗi rồi. không phát hiênj được các env mới».
- Các lời than không chung một gốc: hai lời ngày 02/12 là thiếu đường để xem hay chọn; Waiting (08/12) và Compare (23/12) là Jig trả lời sai; riêng 18/11 là key có hiện nhưng bị chìm. Các chỗ này đã sửa; Compare còn cách đọc biến chưa nhận ra.
- Để lâu thì sao: xoá nhầm một key đang dùng, hoặc đưa lên một bản thiếu cấu hình. Với P-LEAD, «màn này có đang nói thật không» là điều kiện để dùng Jig.
- Hướng nhỏ nhất, Authority duyệt 24/12 cho 2.4.8: dán key vào Fill secrets mà Jig không thấy mã đọc thì hỏi từng key, không tự bỏ; và nhận nốt các key còn sót. Chi tiết: `prd-jig-secret-dan-key-la-2026-12-24/yeu-cau.md`.
- Xong thì thấy: dán một key mới mà Jig chưa nhận ra thì được hỏi và điền được; key gõ sai không tự vào. Không hứa Compare từ nay không sót.

**3. Tôi là người mới, tôi muốn cài Jig và làm xong việc đầu tiên, để không phải nhờ người khác.**
- Bằng chứng có người thật: 27/11 một người dùng Jenkins và Argo xin lọc theo môi trường và xem giờ build «để a theo dõi các service a vừa trigger»; 30/11 một người khác góp ý cho toàn bộ giao diện 1.22. Cả hai được làm theo góp ý. Họ thuộc vai nào, còn dùng không: chưa ai hỏi.
- Đang thiếu: từ 30/11 (Authority chốt theo mẫu góp ý) không còn chọn vai, Setup theo từng bước và nút xin P-OPS làm hộ ở PROD. macOS vẫn chặn lần mở đầu tiên; người mới vẫn phải tự cài công cụ và lấy đủ token.
- Hướng nhỏ nhất: một người thật cài trên máy của họ, P-OPS ngồi cạnh chỉ ghi lại câu hỏi. Chưa viết mã. Đích: có kết quả đầu tiên trong 10 phút, không phải hỏi ai.

**4. Tôi muốn đang gõ ở SSH thì không bị cắt ngang, để không mất mạch và mất việc đang chạy.**
- Bằng chứng: 16/12 «khi đang gõ màn ssh vẫn đang mất focus vào màn»; 22/12 «nhiều lúc chưa đến h nhưng session vẫn tự close».
- Tình trạng: phím lạc đã sửa ở 2.4.1 và 2.4.3; phiên đóng nay nói lý do và cho gia hạn (2.4.6). Hạn vẫn 4 giờ tính từ lúc mở, Authority chọn giữ.
- Hỏi lại: "Từ 2.4.6, còn lần nào đang gõ mà mất phím, hay phiên đóng mà bạn không hiểu vì sao không?"

**5. Tôi muốn đưa cả thư mục từ Mac lên Host, để chạy được ngay mà không phải chép tay thêm.**
- Bằng chứng: 22/12 «làm tính năng cho upload folder từ local ở màn ssh đi».
- Tình trạng: 2.4.6 chưa tải tệp ẩn (`.env`, `.gitignore`…), và script tải lên phải cấp lại quyền chạy. Authority đã đồng ý thu hẹp; chưa ai hỏi có vướng không.
- Hướng nhỏ nhất: hỏi một ví dụ thư mục thật. Không vướng thì đóng.

**6. Tôi muốn có một nơi chạy automation test, để biết bản vừa lên có hỏng gì không.**
- Bằng chứng: 27/11 «yêu cầu của tôi nó sẽ là nơi có thể giúp tôi chạy được auto-mation test». Vế sau của câu nhu cầu là `[giả định]`.
- Tình trạng: có PRD nháp, chín câu chưa trả lời, chưa có trong Jig. Tháng 12 không thấy nhắc lại.
- Hướng nhỏ nhất: chỉ một loại, kiểm nhanh vài API sau khi deploy, dùng lại các request đã lưu ở màn API.

**7. Tôi muốn đăng nhập một lần rồi làm cả ngày, để không lặp lại thao tác.**
- Bằng chứng: 08/12 «bỏ confirm code của aws được không. mất nhiều thao tác quá»; 15/12 về GitLab trong SSH «để là nút login là được».
- Tình trạng: AWS bỏ mã xác nhận ở 2.2.0, sửa tiếp ở 2.4.1 và 2.4.2; GitLab có nút ở 2.4.1. Câu «token này có tăng thời gian lên được không» phụ thuộc quản trị AWS của tổ chức.
- Hỏi lại: "Một ngày làm việc bạn còn phải đăng nhập lại mấy lần, ở đâu?"

**8. Tôi muốn nhìn tab PROD là biết mình được bấm gì, để không thử rồi mới bị từ chối.**
- Bằng chứng: 08/12 «Hiện tại tab prod đang khó control».
- Tình trạng: 2.2.0 bỏ phiên PROD, nút tắt kèm lý do theo quyền của token.
- Hỏi lại: "Từ khi bỏ phiên PROD, tab PROD đã dễ dùng hơn chưa, có lần nào nút sáng mà bấm bị từ chối không?"

**9. Tôi là người duyệt, tôi muốn thấy bản đang chạy, bản sắp lên và thay đổi ở giữa, để dám bấm Approve.**
- Bằng chứng: chỉ có chân dung P-LEAD và các buổi thử bằng vai giả lập `[giả định]`.
- Tình trạng: làm xong 23/11, bỏ khỏi hộp duyệt 30/11 theo mẫu góp ý (Authority chốt).
- Hẹn: khi có một P-LEAD thật nói cần.

**10. Tôi muốn giao diện có hiệu ứng đẹp.**
- Bằng chứng: 14–16/12, nhiều vòng: theme mới, tuyết, mưa, sét, người quét tuyết; «hiệu ứng này hơi xấu», «không thấy hiệu ứng rõ ràng».
- Tình trạng: đã giao đủ từ 2.3.0 đến 2.4.3. Đề nghị không thêm hiệu ứng mới; có ý mới thì chốt bằng mẫu nhìn thấy trước khi làm.

## Đã giao trong tháng 12, không xếp vào bảng
Chưa thấy ghi lời xác nhận cho mục nào; hỏi gộp một câu là đủ.
- Bớt việc lặp tay: chạy nhiều service một lượt ở Argo, build lại giữ tham số, lọc secret theo môi trường, sửa giá trị khi thêm key còn thiếu, xem cổng ở SSH, mở Claude trong thư mục.
- Thấy app ngoài Project ở Argo (chỉ đọc).
- Biết Jig đang chạy việc gì và huỷ được.
- Tự biết có bản mới và cập nhật không mất quyền macOS.

## Đề nghị bỏ hẳn
- Hiệu ứng giao diện mới (mục 10).
- Bản Windows (để sẵn từ 17/11): chưa có tên người nào cần.
- Tải tệp ẩn (mục 5), nếu Authority trả lời là không vướng.

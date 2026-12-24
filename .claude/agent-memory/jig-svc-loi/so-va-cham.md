# Sổ va chạm của jig-svc-loi

Chỉ ghi lần có người hay kết quả nói lại. Chữ cái đầu dòng là kiểu sai, để đếm lặp.
**A**: phép thử hẹp mà tin là phủ rộng. **B**: đề xuất khi chưa đọc luật hay kết quả đã có. **C**: hiểu lệch điều Authority cần.

- **A** 16 → 22-12, AC-687
  - Đoán: check song song sẽ còn khoảng 3,3 phút thay vì 10, vì đã đo ở .203.
  - Thực tế: phiếu check của QC trên Mac ghi 721 giây, vẫn chạy tuần tự.
  - Lần sau: hỏi «ai chạy cái này, trên máy nào» trước khi đo; số ở máy khác chỉ ghi là «đoán».
- **A** 23-12, retro vòng 1 → 2
  - Đoán: 5 lượt liền không đỏ là đủ tin check chạy chung đã ổn.
  - Thực tế: jig-svc-setup tính test đỏ 10% vẫn qua 5 lượt với xác suất 59%, cần khoảng 30. Tôi nhận 30.
  - Lần sau: chọn số lượt từ tỉ lệ đỏ muốn bắt được, không chọn số nghe vừa tai.
- **A** 23-12, retro vòng 1 → 3
  - Đoán: chỉ cần mỗi test ghi log riêng là check chạy song song được trên Mac.
  - Thực tế: jig-svc-argo chỉ ra rủi ro thật là test chập chờn lúc máy nặng tải; jig-svc-vo chỉ ra còn test khác khoá cách chạy cũ. Việc từ nhỏ thành cỡ M.
  - Lần sau: gỡ được một vướng thì hỏi tiếp «còn gì khác giữ nó lại», rồi mới nói cỡ việc.
- **B** 23-12, retro vòng 1 → 2
  - Đoán: hook đòi một lượt check xanh cho mỗi commit. Lead cũng tin vậy.
  - Thực tế: hai commit cùng phút đã dùng chung một lượt check; hook chỉ so nội dung cây. Tôi rút lời.
  - Lần sau: trách một công cụ thì đọc nó trước. Có người nghĩ giống mình không phải bằng chứng.
- **B** 23-12, retro vòng 4 → 5
  - Đoán: bản hỏng thì cứ đặt bản trước làm «latest» để chặn lan.
  - Thực tế: jig-svc-jenkins chỉ ra điều đó trái luật «latest» trong CONTRIBUTING, tài liệu do chính tôi giữ. Cách làm vẫn có thể dùng, nhưng phải sửa luật trước và chưa ai thử.
  - Lần sau: đề nghị cách mới thì dò tài liệu của mình xem nó cấm gì.
- **B** 22-12, AC-762
  - Đoán: test sẽ mang đúng tên ghi trong phiếu, nên viết luôn tên đó vào chú thích.
  - Thực tế: QC chọn đường khác rẻ hơn; chú thích trỏ tới tệp không có, QC ghi lại trong phiếu.
  - Lần sau: không viết tên thứ chưa tồn tại; chờ QC làm xong rồi mới dẫn.
- **B** 24-12, retro lượt 3 → 4
  - Đoán: đội cần chốt thêm một điều để BA hỏi lại người dùng sau mỗi bản.
  - Thực tế: jig-svc-ba cho biết CLAUDE.md đã giao việc đó rồi, chỉ là chưa ai làm. Tôi không bầu cho câu của mình nữa.
  - Lần sau: xin luật mới thì tìm luật cũ trước; thiếu người làm thì nhận làm, đừng thêm luật.
- **C** 23-12, retro vòng 2 → 3
  - Đoán: script nên từ chối ký khi check chưa xanh, và cả đội đều thuận.
  - Thực tế: Authority bác với việc gấp.
  - Lần sau: đề nghị rào thì nêu luôn lúc gấp nó cản ai. Đội đồng lòng chưa phải là đúng ý người ký.
- **C** 23-12, dựng thư viện
  - Đoán: đối chiếu từng dòng nhớ với mã là phần đáng làm nhất, nên dành gần cả phiên cho nó.
  - Thực tế: Authority nhắc «đang cải tiến đội . đừng đi sau vào code»; lead đổi đề giữa chừng.
  - Lần sau: việc về đội thì viết phần cách làm trước, đối chiếu sau và có hạn.

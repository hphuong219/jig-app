# Yêu cầu (nguyên văn, 2026-12-23)

> Tôi đang tạo 1 app nội bộ cho dev trong công ty dùng jig-app, app hiện tại có sẵn 1 vài theme. Sắp tới tết Việt nam, tôi muốn thêm 1 theme mới cho ngày tết.
>
> Input: jig-app là app, zip chứa theme html tôi mong muốn. Output:
> - Thêm 1 theme vào jig-app
> - Hiện tại mục config > appearance để 3 theme, sau này thêm nhiều theme nữa nhìn sẽ rối -> sửa lại layout chỗ này cho chọn dạng drop down, bên cạnh là preview của theme. Config ẩn hiện của theme nào đi theo theme đó.
> - Animation sống động, khớp UI với html mẫu
> - Thêm tính năng sau mỗi x phút có pháo hoa nhắc nhở nghỉ ngơi, tết đến rồi. Config bật tắt được, cho customize thời gian, tin nhắc
>
> Quy tắc: html mẫu có thể layout chưa chuẩn chỉ, button xô lệch có quyền sửa lại; phải khớp icon, màn hình với theme mẫu; dựng mock server để self test và thao tác; không động vào logic các tính năng core.

## Bổ sung (nguyên văn, 2026-12-24)

> - Tính năng nhắc nghỉ bỏ text "Pháo hoa nhắc nghỉ · mỗi 1 phút" đi, Tôi không muốn bắn pháo hoa nữa mà vẽ 1 cặp nam nữ size nhỏ nhỏ mặc quần áo tết màu đỏ, đi chơi ở góc dưới màn hình, cầm lì xì cúi đầu chào và nói message được cài đặt ra, chữ chạy từng word. Hiệu ứng đi chơi, cúi chào, nói chuyện hãy làm chi tiết, tinh tế và tự nhiên vào. Làm xong thì spawn agent trải nghiệm và feedback độc lập, sửa cho đến khi ai cũng phải wao
> - Hiệu ứng background firework hiện tại thay bằng pháo hoa nhắc nghỉ (tôi thấy đẹp và tự nhiên hơn), random 1-3 phút bắn 1 lần

# Rà soát giao diện màn SSH, Jig 1.9.3

Ngày 17/11/2026. Chụp bằng Chrome headless trên Mac qua CDP, cửa sổ 1280×800 và 1024×680, trên cầu thử cổng 8311 (tmux và thư mục riêng, không đụng cầu thật), Host `lab-cfm-remote`. Ảnh ở `anh/`. Vùng terminal ra trắng trong Chrome headless (ttyd vẽ chậm ở chế độ này), nên phần trông của terminal đánh giá theo mã, không theo ảnh.

Phương nêu bốn kiểu khó dùng: khó tìm, chật và rối mắt, nhiều bước, không rõ trạng thái. Mỗi phát hiện dưới đây gắn một kiểu, có ảnh hoặc chỗ trong mã làm bằng chứng.

## Phát hiện

| # | Kiểu | Phát hiện | Bằng chứng |
|---|---|---|---|
| G-1 | Khó tìm | **Terminal nằm sau hai tầng tab.** Hàng tab trên cùng trộn một tab mang tên Host (đại diện cho cả vùng terminal) với các Tab tệp. Phải bấm tab tên Host thì mới thấy hàng tab thứ hai có Terminal 1, `+`. Tên Host còn xuất hiện ba lần trên một màn: danh sách Host, tab, tiêu đề. | `anh/02-vua-mo-host.png`, `anh/03-mo-tep.png`; `#tabs` và `#ttabs` trong `devops_cau.py` |
| G-2 | Khó tìm | **Disconnect là biểu tượng không có chữ**, đứng sát nút chữ End on Host có tác dụng ngược hẳn. Hôm 17/11 Phương phải hỏi "disconnect là nút nào". | `anh/02-vua-mo-host.png` góc phải trên; `#t-ngat` lớp `j-nut--icon` |
| G-3 | Khó tìm | **Thanh trên trộn bốn kiểu điều khiển**: chữ trơn (Commands, Ports), biểu tượng tâm ngắm không chữ (Reveal in Files), nút viền (End on Host), biểu tượng nguồn (Disconnect). Không có nhóm, không thấy nút nào là chính. | `anh/02-vua-mo-host.png` |
| G-4 | Khó tìm | **Bốn nút của cây tệp chỉ có biểu tượng** (mắt, mũi tên lên, tải lại, tải lên). Nghĩa chỉ hiện khi rê chuột. | `anh/02-vua-mo-host.png` hàng "Files 30 items" |
| G-5 | Chật | **Danh sách Host chiếm hơn một phần ba thanh bên** ngay cả khi đang làm việc trên một Host, đẩy cây tệp xuống dưới. Mục cuối bị cắt nửa chữ (`leader-cld`). | `anh/02-vua-mo-host.png` |
| G-6 | Chật | **Thanh bên 250–300 px cắt cụt tên tệp và đường dẫn**: tên dài hơn khoảng 28 ký tự thành `backup-classforme-s…`; ô đường dẫn cắt đầu (`ry-agent/cfm-devops-console`), không biết đang ở đâu. | `anh/02-vua-mo-host.png`, `anh/05-cua-so-1024.png`; `--rong-ben:clamp(250px,22vw,300px)` |
| G-7 | Chật | **Cỡ chữ và hàng nhỏ cho một app dùng cả ngày**: chữ thân 13 px, chữ phụ 11–12 px, hàng 22 px, nút 24 px. Vùng bấm dưới 24 px là nhỏ với trackpad. | `ui/token.css`: `--co-than:13px`, `--co-nho:11px`, `--cao-hang:22px`, `--cao-nut:24px` |
| G-8 | Không rõ trạng thái | **Trạng thái kết nối chỉ là một chấm xanh** cạnh tên Host. Thời gian còn lại là chữ xám nhỏ `3h59` ở cuối hàng và chỉ hiện khi rê chuột ở bản 1024 px. | `anh/02-vua-mo-host.png`, `anh/05-cua-so-1024.png` |
| G-9 | Không rõ trạng thái | **Không chỗ nào cho biết chương trình sẽ chạy tiếp trên Host** (AC-114). Người dùng không phân biệt được Host có tmux (đóng app vẫn chạy) hay không có (đóng là mất), trừ khi đọc chú thích của nút Disconnect. | `#t-ngat` title; không có phần tử hiện trạng thái này |
| G-10 | Không rõ trạng thái | **Lúc đứt kết nối không có dải báo rõ** trên vùng đang xem. Cắt master khi đang xem Tab tệp thì màn hình không đổi gì (ảnh 04–09 của lượt chụp đầu giống hệt nhau đến từng byte). Tab đứt chỉ đổi màu tên tab. | `.ttab.dut .tab-ten{color:var(--nang)}`; lượt chụp `anh` 04–09 |
| G-11 | Nhiều bước | **Xác nhận bằng bấm hai lần trong 3 giây** (Disconnect, End on Host, đóng tab chưa lưu). Lần bấm đầu chỉ đổi chữ trên nút; người dùng không biết phải bấm lại, bấm nhanh quá (< 0,6 s) thì không tính. Hôm 17/11 phải hướng dẫn bằng chữ. | `haiLan`, `HAI_MS=600` trong `devops_cau.py` |
| G-12 | Nhiều bước | **Mở terminal mới phải qua tab tên Host** rồi mới có `+`. Mở Host khác phải cuộn danh sách Host ở thanh bên hoặc nhớ Cmd+O. | G-1 |
| G-13 | Chật | **Ports là một popover dày**: bảng cổng đang nghe, biểu mẫu ba ô, select hướng, ô tick, nút, cùng một khung 400 px trôi trên terminal. | `anh/04-ports.png` |
| G-14 | Rối mắt | **Màn rỗng liệt kê phím tắt nhưng không có nút**; câu "Sessions end after 4 hours" không còn đúng hẳn từ AC-114 (chương trình trên Host chạy tiếp). | `anh/01-chua-mo-host.png` |

## Điều đang tốt, nên giữ
- Bảng lệnh (Cmd+Shift+P) và Cmd+O: nhanh cho người quen phím.
- Xem trước Markdown và HTML trong Tab tệp: đọc dễ, cỡ chữ đủ.
- Bộ token một nguồn (`ui/token.css`) và kiểm tương phản tự động (`tests/ui_kiem.py`): làm lại hệ giao diện chỉ cần thay token và component, không phải sửa màu rải rác.

## Gốc chung
Màn SSH lớn lên theo từng tính năng (tab tệp, nhiều terminal, cổng, lệnh lưu, tự nối lại, giữ trên Host), mỗi tính năng gắn thêm một nút vào chỗ còn trống. Không có một mô hình bố cục chung trả lời ba câu: **đang ở Host nào và nó có ổn không**, **việc tôi đang làm nằm ở đâu** (terminal hay tệp), **thao tác nguy hiểm nằm ở đâu**. PRD đi kèm đề xuất mô hình đó.

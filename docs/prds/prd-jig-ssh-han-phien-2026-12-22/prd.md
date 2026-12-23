# PRD — Hạn Phiên SSH: báo trước, nói lý do, gia hạn rõ ràng (2026-12-22)

Yêu cầu: `yeu-cau.md`. Vào bản 2.4.6. Không đổi stack (`docs/stack.md`), không chạm lõi.

## Hiện trạng (XÉT jig-svc-ssh 2026-12-22)
- Nhật ký từ 07/12: 33 lần hết hạn, không lần nào dưới 4 giờ kể từ lúc mở; 14 lần được mở lại trong 10 giây. Phiên đóng đúng mốc nhưng màn không báo trước, không nói lý do.
- Mốc thật là `@jig_het` trong tmux trên Mac (`man/ssh/cau/mac_tmux.py:17,190-218`); cầu giữ bản sao het/han (`sessions.py:66,75-88`).
- Extend đặt hạn mới tính từ bây giờ (`sh.js:479-492`): còn 4 giờ nhập 1 thì rút còn 1 giờ mà vẫn báo «extended».
- Gia hạn không ghi nhật ký, nên chưa loại trừ hẳn trường hợp đã gia hạn mà vẫn đóng theo mốc cũ. AC-767 để lần sau có bằng chứng.
- Có từ 2.0.1. Trang 1.22 có cảnh báo dưới 15 phút (FR-63), Midnight mất.

## FR
### FR-324 Hạn Phiên SSH nhìn thấy được
Người dùng biết Phiên sắp hết hạn, gia hạn được ngay, biết vì sao Phiên đóng. Hạn mặc định vẫn 4 giờ tính từ lúc mở.

## AC
| AC | Nội dung | Falsifier | Chủ |
|---|---|---|---|
| AC-764 | Còn dưới 15 phút thì hàng tab hiện giờ còn lại và nút Extend | 14 phút mà không hiện; 16 phút mà hiện; gia hạn xong vẫn còn | ssh |
| AC-765 | Hết hạn: màn ghi «Session on X reached its time limit», có nút mở lại, nói chương trình còn chạy khi Host có tmux. Đóng vì lý do khác thì chữ khác; tự bấm Disconnect hay End on Host thì không báo | hết hạn và thoát shell cùng một chữ; im lặng; tự Disconnect mà vẫn báo | ssh |
| AC-766 | Hộp Extend hiện giờ kết thúc mới; sớm hơn mốc đang có thì nói rõ và phải xác nhận | còn 3 giờ, nhập 1, mốc lùi mà không cảnh báo | ssh |
| AC-767 | Mỗi lần gia hạn ghi một dòng `SSH-GIA-HAN host mốc-cũ mốc-mới` | gia hạn xong mà log không có dòng; gia hạn hỏng mà ghi như thành công | ssh |
| AC-768 | Cầu nhận lại Phiên đang chạy: giờ còn lại trên màn đúng với mốc trong tmux; chưa đọc được mốc thì đọc lại, trong lúc đó không hiện 4 giờ như thật (Authority duyệt 2026-12-22 «oke») | ép lỗi đọc mốc một lần: màn ghi còn 4 giờ, Phiên đóng theo mốc cũ, cảnh báo 15 phút không hiện | ssh |

## Ngoài phạm vi
- Báo khi đang ở màn khác (cần vo). Tính hạn từ lúc ngừng dùng.

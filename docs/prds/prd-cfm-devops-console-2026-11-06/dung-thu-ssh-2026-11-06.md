# Kết quả dùng thử màn SSH, 2026-11-06

Vai người dùng vội, chạy bằng Chrome headless trên Mac qua CDP, trên bản thử cổng 8311. Chưa chạy trên app thật (WKWebView). Phiên chính đã đọc mã để đối chiếu nguyên nhân của 1-8 và 11, chưa tự chạy lại.

## Phát hiện
| # | Mức | Lỗi | Nguyên nhân | Tái hiện | PRD |
|---|---|---|---|---|---|
| 1 | Nặng | Bấm đúp × trên tab chưa lưu làm mất chữ | `haiLan` không có độ trễ tối thiểu, `devops_cau.py:1500`, `:1535` | Có | FR-21 |
| 2 | Nặng | Bấm đúp Tải lại làm mất chữ | Như 1, `:1558` | Có | FR-21 |
| 3 | Nặng | Bấm đúp Ghi đè làm mất thay đổi trên Host | Như 1 | Một lần | FR-21 |
| 4 | Nặng | Đang ở Host A, app tự nhảy sang B, chữ gõ rơi vào B | `mo()` gán `chon=h` sau `await`, `:1521` | Có | FR-22 |
| 5 | Vừa | Bấm đúp Ngắt cắt Phiên không qua xác nhận | Như 1, `:1527` | Một lần | FR-21 |
| 6 | Vừa | Ghi xong nhưng mất phản hồi, các lần lưu sau kẹt ở xung đột giả | Không nhận được `cksum` mới, `:691-695` | Một lần | FR-13 |
| 7 | Vừa | Tệp bị xoá trên Host báo "Không có quyền ghi", không cứu được chữ | Gộp `-f` và `-w`, `:691` | Một lần | FR-13 |
| 8 | Vừa | Mất kết nối mà menu vẫn xanh, vẫn đếm giờ | `read x` giữ tmux sống, `:545`; chỉ kiểm tmux, `:517` | Có | FR-23 |
| 9 | Vừa | Đổi Host xong gõ ngay thì mất ký tự | `chuyen()` chỉ focus iframe, `:1520` | Có, ở Chrome | FR-22 |
| 10 | Vừa | Xung đột không cho xem khác biệt | Chỉ có hai nút, `:1558` | Có | FR-13 |
| 11 | Vừa | Hai tên Host cùng đích dùng chung kết nối, Phiên kéo nhau chết | `ControlPath` dùng `%C`, `:103`, `:545` | Có | FR-20, FR-23 |
| 12 | Nhẹ | Danh sách tệp cũ sau khi đổi Host giữa lúc tải lên | `xongLen`, `:1564` | Có | Đưa vào đợt đầu hoặc Để sau, xem §6 của PRD |
| 13 | Nhẹ | Cmd+S lần hai khi đang lưu bị nuốt, không mất chữ | `:1551` | Một lần | Đưa vào đợt đầu hoặc Để sau, xem §6 của PRD |
| 14 | Nhẹ | Bấm hai lần ở tải lên, tải về không được gộp | `:1571` | Một lần | Đưa vào đợt đầu hoặc Để sau, xem §6 của PRD |
| 15 | Nhẹ | Lỗi thô của ssh và sh hiện thẳng, tải lên lỗi không có thử lại | `:605` | Có | Đưa vào đợt đầu hoặc Để sau, xem §6 của PRD |
| 16 | Nhẹ | Symlink gãy biến mất khỏi danh sách | `ls -L`, `:643` | Một lần | Đưa vào đợt đầu hoặc Để sau, xem §6 của PRD |
| 17 | Nhẹ | Nhiều tab thì tab đang chọn có thể khuất | `veTabs`, `:1502` | Một lần | Đưa vào đợt đầu hoặc Để sau, xem §6 của PRD |

## Chỗ vướng hằng ngày, theo tần suất
1. Panel Tệp không theo `cd` của terminal.
2. Chuyển Host xong phải bấm vào terminal mới gõ được (lỗi 9).
3. Tải lại trang mất hết tab và thư mục đang đứng, không có bản nháp.
4. Dán đường dẫn tệp vào ô đường dẫn không mở được tệp.
5. Tab log không tự cập nhật.
6. Tab sạch không báo khi tệp trên Host đã đổi.
7. Không có phím chuyển tab, chuyển Host (đã có FR-6).
8. Không đóng được nhiều tab một lần.

## Đã thử và chạy đúng
- Cmd+S hai lần chỉ gửi một POST. Bấm đúp Host chỉ tạo một Phiên, bấm đúp tệp chỉ mở một tab.
- Phản hồi về sai thứ tự vẫn hiện đúng thư mục. Mở tệp hoặc lưu chậm rồi đổi Host, kết quả về đúng Host.
- Giữ nguyên CRLF, symlink, quyền tệp, tệp không có dòng trống cuối. Tệp không phải UTF-8 và tệp không có quyền ghi mở chỉ đọc.
- Tắt sshd rồi bật lại: chữ còn, Cmd+S lưu được. `exit` rồi mở lại: tab chưa lưu trở lại, lưu được.
- Huỷ tải lên dọn sạch tệp tạm, bản cũ còn nguyên. Rời đi 150 giây quay lại vẫn sửa và lưu được.

## Chưa kiểm được
- App thật trên WKWebView. Rủi ro lớn nhất là Cmd+R: menu có lệnh Tải lại (`app/main.swift:232`), mã app không có bước hỏi trước khi rời trang. Suy luận từ mã, chưa chạy.
- Giới hạn 6 Phiên phía server, hết hạn 4 giờ thật.
- Tệp cụt khi đứt đúng lúc ghi: 14 lần cắt không có lần nào cụt, nhưng `cat "$t" > "$f"` không nguyên tử (`:694`), nên chưa chứng minh là an toàn.
- Host cần mật khẩu hoặc MFA. Hộp chọn tệp hệ thống và kéo thả.

## Đơn vị BMV đề xuất
AC-6 đến AC-17 cho `.bmv/units.toml`, mỗi đơn vị một phép đo bằng máy: bấm đúp, Host bấm sau cùng, gõ ngay sau khi chuyển, xung đột giả, tệp bị xoá, menu khi đứt, xem khác biệt, danh sách sau tải lên, Cmd+R, panel theo terminal, tab nhìn thấy, lỗi thô. Chưa thêm vào `units.toml`.

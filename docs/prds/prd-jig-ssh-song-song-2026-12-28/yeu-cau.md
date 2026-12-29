# Yêu cầu: màn SSH thử, chạy song song màn đang dùng (2026-12-28) — trạng thái: ĐÃ CHỐT (chỉ bước 1)

Phạm vi: màn thử không dùng tmux trên Mac, Host vẫn dùng tmux có sẵn. Đây là chốt yêu cầu, chưa phải duyệt viết mã: sau XÉT vẫn hỏi Authority.

Dấu dùng trong tệp: «…» là nguyên lời Authority; `[giả định]` là điều chưa ai nói; `[BA đặt]` là điều BA đề nghị, chưa chốt.
«Màn cũ» là màn SSH đang dùng. «Màn thử» là bản song song.

## Nguyên lời Authority
28/12/2026, theo thứ tự:
- «session mở bằng tmux có an toàn không.»
- «suy nghĩ nếu tôi muốn clone 1 lại tmux để dễ control hơn thì hết bao nhiêu effor»
- «nếu tôi muốn viết lại tmux bằng rust thì sao»
- «tmux khác gì với việc tôi ssh bằng lệnh terminal bình thường»
- «nếu tôi viết lại 1 thứ giống như tmux để Jig có thể hoàn toàn handover phần này thì sao»
- Sau khi BA hỏi đang vướng gì: «về phần của ba. bảo trong các phiên bản phát hành trước hãy tạo 1 bản clone song song màn ssh để tránh ảnh hưởng đến tính năng ssh đang dùng tmux.»
- Trả lời câu 1, lúc 09:50 (người điều phối đã đối chiếu nhật ký phiên): «bỏ tmux trên Mac trước, Host vẫn giữ tmux»

**Chốt theo các lời này:** có màn thử chạy song song; màn cũ, đang dùng tmux, không bị ảnh hưởng; màn thử bỏ tmux trên Mac trước, Host giữ tmux.

**Cách hiểu `[giả định]`,** đã nhắc Authority lúc 09:49, không thấy phản đối, chưa phải đã chốt: «trong các phiên bản phát hành trước» là các bản sắp ra, trước khi thay màn cũ, sẽ có màn thử nằm sẵn trong app. «Hoàn toàn handover» là Jig tự lo trọn việc giữ phiên, không cần tmux.

## Ai dùng, đang làm gì, vướng ở đâu
**P-OPS**, ở màn SSH cả ngày, chạy Claude Code trên Host. Cần thử cách giữ phiên mới mà không đánh cược việc đang chạy.
Vướng gì với tmux: **chưa nói**. Hồ sơ không có lời than nào còn mở mà gốc chắc chắn là tmux. Vì vậy đích của màn thử đang là giả định (câu 2): dùng như màn cũ, chỉ khác là không cần tmux.

## Vấn đề thật và các hướng
Điều cần trước tiên là một chỗ thử an toàn. Cách giữ phiên nào tốt hơn thì màn thử mới trả lời được.

| Hướng | Được | Mất |
|---|---|---|
| (i) Màn thử bỏ lớp tmux trên Mac, Host vẫn dùng tmux có sẵn | Không đặt gì lên Host. Màn thử hỏng thì chương trình trên Host vẫn còn | Chưa phải «hoàn toàn handover». Đóng Jig thì mất phần màn hình đang dở |
| (ii) Màn thử dùng bộ giữ phiên của Jig trên Host | Đúng «hoàn toàn handover». Về sau có thể phục vụ cả Host không có tmux `[giả định]` | Phải đặt chương trình lên Host. Bộ giữ phiên hỏng thì mất luôn việc đang chạy. Jig tự lo bảo trì và nâng cấp |
| Không làm | Không tốn gì | Authority đã chọn làm |

**Đã chốt: (i).** (ii) là bước 2, **chưa duyệt**: Authority mới nói «trước». Muốn làm (ii) thì mở vòng LÀM RÕ mới, gồm cả việc có được đặt chương trình lên Host không.
- Cả hai hướng đều cần màn thử tách được khỏi màn cũ và terminal không qua tmux trên Mac. Làm (i) là làm trước phần chung `[giả định, jig-svc-ssh xác nhận]`.
- Ở (i), lỗi của màn thử ít khả năng làm mất việc đang chạy nhất.
- Không được gọi (i) là đã thay tmux. Xong (i) mà Authority thấy đủ thì dừng ở đó.

## Xong thì người dùng thấy gì
- Không bật thì Jig trông và chạy như trước, không có gì mới. Bật ở Setup thì có thêm một màn riêng, tên ghi rõ là bản thử `[BA đặt]`.
- Trong màn thử: mở Host, gõ, cuộn, chép, mở nhiều tab, chạy Claude Code, xem và sửa tệp như ở màn cũ.
- Rớt mạng, Disconnect hay thoát Jig rồi mở lại: chương trình trên Host vẫn chạy và mở lại được từ màn thử.
- Host không có tmux: màn thử nói rõ là chưa hỗ trợ và chỉ sang màn cũ, không mở một terminal dễ mất `[BA đặt]`.
- Làm gì ở màn thử, kể cả để nó hỏng hay tắt nó đi, thì terminal ở màn cũ vẫn chạy tiếp, không mất chữ nào.

**Màn thử phải tách những gì**

| Thứ | Người dùng thấy |
|---|---|
| Phiên, terminal | Mỗi màn chỉ hiện, nhận lại và tắt phiên do chính nó mở. Disconnect, End on Host, hết hạn 4 giờ ở màn này không đụng màn kia |
| Kết nối | Mở cùng một Host ở hai màn được. Một bên đứt hay ngắt, bên kia vẫn gõ được |
| Số phiên | Phiên ở màn thử không chiếm chỗ trong giới hạn 6 phiên của màn cũ |
| Tab, không gian đã lưu, lệnh lưu, thư mục đã nhớ | Màn thử bắt đầu trống và lưu riêng. Không đọc, không ghi, không xoá của màn cũ `[BA đặt]` |
| Danh sách Host | Dùng chung, màn thử chỉ đọc. Thêm Host thì làm ở màn cũ `[BA đặt]` |
| Cài đặt | Theme và cỡ chữ theo Jig. Đổi riêng ở màn thử thì màn cũ không đổi `[BA đặt]` |
| Phím tắt, con trỏ, lệnh từ màn khác | Phím chỉ tác động màn đang nhìn; chữ không bao giờ rơi sang màn kia. Lệnh SSH gọi từ màn khác luôn mở màn cũ |
| Đăng nhập GitLab | Đăng nhập, đăng xuất ở màn nào chỉ có tác dụng ở màn đó |
| Tệp trên Host | Là cùng một tệp, không tách được. Hai màn cùng sửa một tệp thì vẫn hỏi trước khi ghi đè như nay |
| Thoát Jig, nhật ký | Cảnh báo khi thoát đếm cả hai màn; nhật ký ghi rõ việc xảy ra ở màn nào |

**Dấu hiệu đo:** qua mọi ca dưới đây, số terminal ở màn cũ bị mất, bị đổi hay bị tắt là 0. Test đang có của màn cũ vẫn đạt mà không phải sửa điều chúng mong đợi.

## Tình huống thật
1. **Hai màn, một Host.** Màn cũ mở Host A với 3 tab: một tab Claude Code đang làm dở, một tab đang in số tăng dần mỗi giây, một tab rảnh. Màn thử cũng mở Host A với 2 tab. Bấm End on Host ở màn thử: chỉ 2 tab của màn thử mất, dãy số ở màn cũ không đứt.
2. **Màn thử hỏng giữa chừng.** Màn thử treo, bị tắt đột ngột, hoặc bị tắt ở Setup khi còn 2 chương trình đang chạy. Màn cũ vẫn gõ được ngay. Tắt ở Setup thì được báo còn 2 chương trình và chọn tắt hay để chạy tiếp; bật lại thì thấy lại chúng.
3. **Rớt mạng, Mac ngủ, thoát Jig.** Claude Code đang chạy trong màn thử; gập máy qua đêm hoặc thoát Jig rồi mở lại. Việc vẫn chạy, mở lại đúng tab. Hai màn tự nối lại, không nhận nhầm phiên của nhau.
4. **Chữ ra nhiều và chép chữ.** In ra 5.000 dòng có tiếng Việt, emoji và bảng khung rồi cuộn lên đầu; kéo chọn vài dòng khi Claude Code đang chạy, chép, dán ra Mac. Không mất dòng, không lẫn chữ của màn cũ.

## Không làm lần này
- Không đổi màn cũ, không đổi cách nó dùng tmux, không chuyển phiên đang chạy từ màn cũ sang màn thử.
  - Ngoại lệ, **chờ Authority xác nhận:** AC-792 và AC-793 sửa trình soạn và Preview Markdown của màn cũ, vì Authority bảo «việc 3,4 làm luôn». Terminal, tab và tmux của màn cũ không đổi. Sau đó Authority hỏi «bạn đang làm đè lên màn ssh cũ à?» và chưa xác nhận lại ngoại lệ này.
- Không đặt chương trình nào lên Host, không làm bộ giữ phiên riêng của Jig (bước 2, chưa duyệt).
- Màn thử chưa có Ports và Add host `[BA đặt]`: hai việc này không liên quan tới giữ phiên, lại dễ đụng màn cũ.
- Không hứa màn thử an toàn hơn trước người dùng chung tài khoản trên Host. Việc đó phải tách tài khoản.

### Khi nào thay, khi nào bỏ `[BA đặt]`
Lý do phải có mục này: đường lui ttyd (từ 18/11) và trang SSH cũ 1.22 (hẹn giữ một bản) tới nay vẫn còn trong mã.
- **Thay màn cũ:** Authority đã dùng màn thử cho việc hằng ngày, thấy dùng được như màn cũ (giả định câu 2), không ca nào ở trên trượt, và nói «chuyển». Màn cũ ở lại làm đường lui đúng một bản rồi gỡ.
- **Chưa thay được chỉ với bước 1** nếu còn người cần mở Host không có tmux: màn cũ mở được, màn thử thì chưa. Phải gỡ chỗ này trước khi bỏ màn cũ.
- **Bỏ màn thử:** Authority nói bỏ, hoặc quay về màn cũ và không dùng lại màn thử.
- **Tạm dừng ngay:** một lần màn thử làm mất hay tắt terminal của màn cũ. Tắt màn thử ở bản kế cho tới khi sửa xong.
- **Hạn quyết:** có mặt trong hai bản phát hành mà chưa quyết thì lead đưa Authority chọn: thay, bỏ, hay thêm đúng một bản.
- Thay hay bỏ đều phải dọn hết: mục ở Setup, dữ liệu lưu riêng, và phiên của màn thử còn chạy trên Host (hỏi trước khi tắt).

## Đã hỏi và trả lời
- 28/12 09:42: «Về tmux, điều nào đúng với bạn nhất?» (a mất việc, b người khác vào phiên, c thấy và tắt phiên, d cuộn chép gõ, e chỉ cân nhắc). Authority không chọn chữ nào, trả lời bằng yêu cầu tạo bản song song ở trên.
- 28/12 09:49, câu 1: «Bản thử đầu tiên bỏ tmux ở đâu?» (a chỉ trên Mac, b cả trên Host). Authority trả lời 28/12 09:50: «bỏ tmux trên Mac trước, Host vẫn giữ tmux». Tức là a.
- 28/12 09:49, câu 2: «Màn thử hơn màn cũ ở điều gì thì bạn chuyển hẳn sang?» (a như màn cũ mà không cần tmux, b ít mất việc hơn, c dễ thấy và tắt phiên hơn, d cuộn chép gõ dễ chịu hơn). **Không có trả lời.** BA lấy a làm `[giả định]`; đây không phải lời Authority. Ở bước 1, «không cần tmux» chỉ đúng với Mac.

`[giả định]` BA đã chọn, không hỏi:
- Màn thử nằm trong app phát hành, mặc định tắt, ai cũng tự bật được. Lý do: người không thử thì không bị ảnh hưởng.
- Trước khi vào bản phát hành, thử trên bản `jig-fork` (app riêng, dữ liệu riêng). `jig-fork` không thay được màn thử, vì Authority nói tới các bản phát hành, và dùng nó phải nhập lại token.
- Màn thử không chen lên trước việc đang đứng đầu backlog (mở màn Secrets phải chờ) và việc gấp của bản kế.

## Đổi so với ban đầu
- 28/12: BA đề nghị chưa làm. Authority chọn làm, ở một màn song song.
- 28/12: phạm vi chỉ còn bước 1. Bộ giữ phiên riêng của Jig trên Host ra khỏi yêu cầu này.

## Hỏi lại sau khi ra bản
"Bạn đã dùng màn thử cho việc thật chưa? Có lần nào phải quay về màn cũ không, vì sao?"
Kết quả: chưa ra bản.

## Câu hỏi cho vai khác — chưa trả lời
Phiên jig-lead chuyển nguyên văn khi XÉT. Trong các câu này, (i) và (ii) là hai hướng ở bảng trên; (ii) chưa duyệt.
- `Hỏi jig-svc-ssh: (1) Làm (i) có đúng là làm trước phần chung của (ii) không? (2) Bảng «phải tách những gì» có dòng nào không tách được, nhất là hai màn cùng mở một Host? (3) Lỗi sửa ở màn cũ thì sang màn thử bằng cách nào? (4) Gỡ /ssh/cu trước khi thêm màn thử được không?`
- `Hỏi jig-svc-vo: Thêm một mục SSH thứ hai trên thanh điều hướng, chỉ hiện khi bật, thì phím tắt, Bảng lệnh và lệnh gọi từ màn khác có luôn về màn cũ được không? Cảnh báo khi thoát Jig đếm cả hai màn được không?`
- `Hỏi jig-svc-setup: Công tắc bật màn thử nên nằm ở đâu? Tắt khi còn chương trình đang chạy thì hỏi người dùng ở đó được không?`
- `Hỏi jig-svc-loi: jig-fork có dùng được để thử màn này trên máy thật mà không đụng phiên của Jig đang chạy không?`

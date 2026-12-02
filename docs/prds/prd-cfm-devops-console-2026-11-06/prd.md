---
title: Jig
status: final
created: 2026-11-06
updated: 2026-11-06
---

# PRD: Jig
*App đã mang tên Jig. Mã vẫn nằm ở `cfm-devops-console`. Tên Jig chưa tra trùng.*

## 0. Mục đích tài liệu
Tài liệu này chốt sản phẩm là gì, bản đầu có gì và không có gì, để làm đầu vào cho thiết kế và chia việc. Mục có dấu `[ASSUMPTION]` là suy luận, chưa được xác nhận. Cách làm kỹ thuật nằm ở `addendum.md`.

## 1. Tầm nhìn
Đây là ứng dụng Mac dùng để cá nhân hoá trải nghiệm làm việc: một chỗ duy nhất, gom các Công cụ tự dựng dần để xử lý việc hằng ngày. Nó không phải công cụ DevOps và cũng không chỉ là ứng dụng SSH. SSH, Jenkins và Secret chỉ là những Công cụ đầu tiên, vì đó là việc hằng ngày của người dùng lúc này.

Khung ứng dụng tối giản nhất có thể và dùng được hoàn toàn bằng bàn phím. Công cụ đầu tiên được đầu tư là SSH: trải nghiệm giống VS Code Remote-SSH nhưng không chiếm tài nguyên như nó.

## 2. Người dùng
Bản đầu chỉ có một người dùng là Phương, kỹ sư DevOps, làm việc trên Mac.

### 2.1 Việc cần hoàn thành
- Vào Host, xem và sửa tệp, chạy lệnh mà không phải mở một IDE nặng.
- Không để việc của mình chiếm tài nguyên của Host dùng chung.
- Làm các việc lặp lại hằng ngày ở một chỗ, không nhảy qua nhiều trang và nhiều cửa sổ.
- Khi có việc lặp lại mới, thêm được một Công cụ mới cho nó.

### 2.2 Không phục vụ ở bản đầu
Người dùng khác, nhóm, và người không quen bàn phím.

### 2.3 Hành trình chính
- **UJ-1. Phương sửa cấu hình trên Host giữa hai cuộc họp.** Mở app, Cmd+O chọn Host, Cmd+P tìm tệp, sửa, Cmd+S, Cmd+J xem log ở terminal, rồi đóng app. Quay lại trước mốc tự tắt thì Phiên còn nguyên. Quá mốc thì mở Phiên mới. `[ASSUMPTION]` Hành trình suy ra từ lời mô tả, cần Phương kể lại một phiên thật.
- **UJ-2. Phương thêm một Công cụ mới cho việc vừa lặp lại lần thứ ba.** Công cụ mới hiện trong app mà không phải viết lại Khung. Hành trình này cho giai đoạn sau, bản đầu chỉ chuẩn bị nền. `[ASSUMPTION]`

## 3. Thuật ngữ
- **Jig** (gọi tắt là app): toàn bộ ứng dụng, gồm Khung và các Công cụ.
- **Khung**: phần chung của ứng dụng: chuyển Công cụ, Bảng lệnh, phím tắt.
- **Công cụ**: một mảng việc độc lập trong Jig, ví dụ SSH, Jenkins, Secret.
- **Bảng lệnh**: ô tìm và chạy lệnh bằng bàn phím, dùng chung cho mọi Công cụ.
- **Host**: máy xa khai trong `~/.ssh/config`.
- **Phiên**: kết nối tới một Host, gồm một hoặc nhiều tab terminal, tồn tại độc lập với cửa sổ app.
- **Tab tệp**: một tệp của Host đang mở, nằm ở vùng trên của vùng làm việc.
- **Panel terminal**: vùng dưới của vùng làm việc, chứa các tab terminal, ẩn hiện bằng Cmd+J như VS Code. `[ASSUMPTION]`
- **Cây tệp**: cây thư mục và tệp của Host trong thanh bên, thư mục mở và gập ngay tại chỗ. Thư mục gốc của cây là thư mục đang hiện ở ô đường dẫn, và cũng là thư mục đang làm việc: mở một thư mục con trong cây không đổi thư mục đang làm việc.
- **Danh sách Host**: nơi chọn Host và xem trạng thái kết nối.
- **Lấy bản trên Host**: thao tác bỏ chữ đang sửa để nhận lại tệp từ Host, ở menu `⋯` của Tab tệp và ở Bảng lệnh. Khác với tải lại cửa sổ bằng Cmd+R.

## 4. Tính năng
Trạng thái: **có** là đã chạy được, **mới** là chưa có, **có + mới** là đã chạy được một phần và các ý đánh dấu *(mới)* chưa có.

### 4.1 Khung
Khung mở như một ứng dụng độc lập và không có gì thừa: mặc định chỉ hiện nội dung của Công cụ đang dùng. Realizes UJ-1, UJ-2.

#### FR-1: Mở như ứng dụng độc lập (có)
Người dùng mở app từ Applications và làm việc mà không cần trình duyệt hay dịch vụ chạy nền sẵn.
- Thoát app mà còn tệp chưa lưu hoặc truyền tệp đang chạy thì có cảnh báo. Lệnh đang chạy trong terminal không tính, vì Phiên vẫn sống sau khi đóng app.

#### FR-2: Giao diện tối giản (mới)
Người dùng thấy tối đa một thanh icon chuyển Công cụ, một thanh bên và một vùng làm việc. Vùng làm việc của Công cụ SSH gồm Tab tệp ở trên và Panel terminal ở dưới.
- Thanh icon và thanh bên ẩn hoàn toàn được, lúc đó vùng làm việc chiếm toàn bộ cửa sổ.
- Không có đầu trang, chân trang hay chữ trang trí cố định. Thông tin trạng thái chỉ hiện khi có việc cần chú ý, gồm cả đếm giờ của Phiên: còn dưới 30 phút mới hiện, rê chuột vào Host thì xem được. `[ASSUMPTION]`
- Khi chỉ xem terminal, tab Host, Tab tệp và tab terminal nằm chung một thanh. Khi chia, tab terminal là đầu của Panel terminal, và hai vùng chia đôi.
- Thanh công cụ của Tab tệp chỉ giữ thứ đang cần: đường dẫn, trạng thái, nút theo ngữ cảnh như Preview hay xung đột, và Save khi có sửa. Tìm, ngắt dòng, cỡ chữ, tải về, Lấy bản trên Host nằm ở menu `⋯` và ở Bảng lệnh.
- Ngắt Phiên là nút biểu tượng màu nhạt ở mép phải, không đặt cạnh thao tác hay bấm. Lúc hỏi xác nhận thì nút hiện rõ chữ và màu nguy hiểm.
- Terminal theo theme của app, đổi theme hệ thống thì đổi theo mà không mất Phiên.
- Khi chưa có Host, vùng làm việc gợi ý phím thay vì để trống.
Khi đang xem tệp, dải tab terminal vẫn hiện. Bấm tab terminal thì về terminal, không tự chia đôi.

#### FR-3: Chuyển Công cụ bằng bàn phím (mới)
Người dùng chuyển giữa các Công cụ không cần chuột.
- Mỗi Công cụ có một phím tắt riêng, và chuyển đi rồi quay lại vẫn giữ nguyên trạng thái.

#### FR-4: Bảng lệnh (mới)
Người dùng mở Bảng lệnh bằng Cmd+Shift+P và chạy được mọi việc trong Phụ lục A, cùng các lệnh do Công cụ đang dùng khai thêm.
- Mỗi lệnh có phím tắt thì Bảng lệnh hiện phím tắt đó bên cạnh.
- Mọi thao tác đã rời thanh công cụ của Tab tệp đều có lệnh trong Bảng lệnh. Lệnh Lấy bản trên Host vẫn hỏi theo FR-21.

#### FR-5: Công cụ tách biệt trong Khung (mới)
SSH, Jenkins và Secret chạy trong Khung như ba Công cụ tách biệt. Đây là nền cho UJ-2.
- Công cụ hỏng không làm hỏng Khung hay Công cụ khác.
- Thêm Công cụ thứ tư là việc sửa mã của Công cụ đó và một chỗ khai trong Khung, không đụng mã của Công cụ khác. `[ASSUMPTION]`
- Bản đầu chưa có cơ chế cài Công cụ qua giao diện.

**Ngoài phạm vi:** chợ tiện ích, cài Công cụ của người khác. `[ASSUMPTION]`

### 4.2 Phím tắt
#### FR-6: Bộ phím tắt theo VS Code trên Mac (có + mới)
Người dùng dùng được các phím quen tay. Bảng ở Phụ lục A, chỗ lệch VS Code có ghi rõ. `[ASSUMPTION]`
- Trong Khung và Công cụ SSH, không có thao tác hằng ngày nào bắt buộc dùng chuột. Jenkins và Secret chỉ có phím chuyển tới Công cụ.
- Phím của từng tính năng được làm cùng đợt với tính năng đó.

#### FR-7: Phân xử phím giữa app và terminal (mới)
Khi con trỏ ở terminal, người dùng vẫn dùng được phím tắt của app mà không mất phím của máy xa.
- Tổ hợp có Cmd thuộc về app. Tổ hợp có Ctrl đi xuống máy xa, trừ Ctrl+Tab vì terminal không dùng tổ hợp này. `[ASSUMPTION]`
- Ctrl+C, Ctrl+D, Ctrl+R, Ctrl+Z luôn tới máy xa.

#### FR-8: Xem phím tắt (mới)
Người dùng mở được bảng phím tắt bằng Cmd+K Cmd+S.

### 4.3 Công cụ SSH
Trải nghiệm giống VS Code Remote-SSH: Cây tệp, Tab tệp, terminal ở cùng một cửa sổ. Không cài gì lên Host. Realizes UJ-1.

#### FR-9: Chọn Host (có)
Người dùng bấm Cmd+O và chọn Host từ `~/.ssh/config` bằng tìm nhanh.
- Bản đầu chỉ kiểm với Host đăng nhập bằng khoá. Host cần mật khẩu hoặc MFA chưa kiểm.

#### FR-10: Phiên bền (có)
Người dùng đóng app mà Phiên vẫn còn, mở lại trước mốc tự tắt là vào đúng chỗ cũ.
- Rớt mạng dưới khoảng 2 phút mà IP không đổi thì shell và lệnh đang chạy vẫn còn. Lâu hơn, hoặc đổi Wi-Fi hay VPN, thì trên Host không có tmux shell có thể mất, vì `ssh` đã đứt. Chữ đang sửa trong Tab tệp vẫn còn, kết nối lại thì mở shell mới.
- Giữ chương trình chạy trên Host (từ 17/11/2026, AC-114). Host có `tmux` thì mỗi tab chạy trong một phiên tmux riêng của Jig trên Host. `ssh` đứt, Mac ngủ, bấm Disconnect hay hết mốc tự tắt thì chương trình đang chạy, ví dụ Claude Code, vẫn chạy tiếp. Reconnect nối lại đúng màn đó. Mở lại Host thì mỗi phiên còn chạy thành một tab, tối đa 6. Đóng một tab là tắt phiên của tab đó. Nút End on Host tắt mọi phiên của Mac này trên Host rồi mới ngắt, Host không trả lời thì không ngắt và báo. Jig không cài gì và không đọc `~/.tmux.conf`: dùng tmux có sẵn với socket riêng `-L jig`, Host không có tmux thì tab là shell thường như dòng trên. Nhiều người dùng chung một tài khoản trên Host thì Jig chỉ nhận và tắt phiên mang mã của Mac này. Lịch sử cuộn và vùng chọn nằm ở tmux trên Host, Cmd+C chép từ đó. Từ terminal thường trên Host xem được bằng `tmux -L jig ls`.
- Tự nối lại (từ 16/11/2026, AC-113). Kết nối đứt thì Jig tự chạy lại các tab đứt khi Mac đã có đường tới Host, người dùng không phải bấm Reconnect. Chưa có mạng thì chờ, không tính là một lần thử. Có mạng mà nối không được thì thử lại giãn dần, 8 lần trong khoảng 4 phút, rồi thôi và chờ người bấm Reconnect. Bấm Reconnect thì đếm lại từ đầu. Jig không gửi gì tới Host để dò mạng, chỉ hỏi bảng định tuyến của Mac.
- IP của Mac đổi, ví dụ Wi-Fi chuyển AP sang mạng con khác, thì kết nối cũ không sống lại được. Jig thấy địa chỉ nguồn của kết nối đã rời giao diện mạng và giao diện đó đã có IP mới, ở hai lần xem liền nhau cách 3 giây, thì tắt kết nối đó ngay rồi tự nối lại, không chờ kernel bỏ cuộc sau 20 đến 40 giây. Giao diện chưa có IP nào là mạng đang rớt, IP cũ có thể quay lại, nên Jig vẫn chờ như dòng trên. Host đi qua tailscale hay ProxyCommand thì không bị tắt theo cách này.
- Giới hạn là 6 Phiên. Tới giới hạn thì app báo, không mở thêm.
- Phiên tự tắt sau 4 giờ tính từ lúc mở. Còn dưới 30 phút thì app báo và cho gia hạn.
- Người dùng đổi được mốc này ngay lúc đang dùng, không phải khởi động lại app.
- Mốc mới chỉ áp dụng cho Phiên đang chạy mà người dùng đổi mốc. Phiên mở sau đó vẫn dùng mặc định 4 giờ.

#### FR-11: Cây tệp (có)
Người dùng duyệt thư mục của Host, kể cả tệp ẩn.
- Dán đường dẫn của một tệp vào ô đường dẫn thì tệp đó được mở.
- Ô đường dẫn hiện phần cuối của đường dẫn khi không gõ.
- Cây tệp tự làm mới sau khi tải lên xong, kể cả khi người dùng đã chuyển Host giữa chừng.

#### FR-12: Mở nhanh theo tên tệp (có)
Người dùng bấm Cmd+P, gõ một phần tên và mở được tệp trong thư mục đang làm việc. Cmd+Shift+R làm tương tự với thư mục: chọn một kết quả thì Cây tệp mở từng cấp tại chỗ và đưa con trỏ tới thư mục đó, gốc của cây giữ nguyên.
- Lệnh tìm huỷ được và tự dừng sau 30 giây, để không chiếm tài nguyên của Host. `[ASSUMPTION]`

#### FR-13: Sửa và lưu an toàn (có)
Người dùng mở tệp thành Tab tệp, sửa và lưu bằng Cmd+S.
- Tệp đã đổi trên Host từ lúc mở thì app báo xung đột, không tự ghi đè.
- Lưu giữ nguyên quyền, chủ sở hữu, symlink và kiểu xuống dòng.
- Tệp trên 1 MB, không phải UTF-8 hoặc không có quyền ghi thì mở ở chế độ chỉ đọc và nói rõ lý do.
- Khi có xung đột, người dùng xem được khác biệt giữa bản trên Host và bản đang sửa trước khi chọn.
- Nếu bản trên Host trùng bản vừa gửi thì coi như đã lưu, không báo xung đột.
- Tệp bị xoá trên Host thì báo đúng lý do và cho tạo lại, không mất chữ đang sửa.
- Đứt kết nối đúng lúc ghi không được làm mất nội dung tệp. Nếu không ghi được nguyên tử mà vẫn giữ quyền và chủ sở hữu thì ưu tiên giữ quyền, và phải có bản sao để khôi phục. `[ASSUMPTION]`
- Tải lại cửa sổ bằng Cmd+R không làm mất chữ chưa lưu mà không hỏi.
- Khi mở nhiều Tab tệp, tab đang chọn luôn nằm trong tầm nhìn.

#### FR-14: Tìm trong thư mục (có)
Người dùng bấm Cmd+Shift+F, tìm chữ trong toàn thư mục đang làm việc và mở thẳng tới dòng kết quả.
- Lệnh tìm chạy xong là kết thúc, không để lại tiến trình trên Host. Huỷ được và tự dừng sau 30 giây. `[ASSUMPTION]`

#### FR-15: Xem tệp (có)
Người dùng xem được Markdown, HTML, ảnh, và phần cuối của log lớn.
- Xem trước HTML mặc định chỉ hiện nội dung tĩnh, vì tệp trên Host không đáng tin. Trang có script mà JS đang tắt thì lời nhắc và nút Run JS hiện ngay trên trang, vì trang dựng bằng JS lúc đó gần như trắng. Người dùng bật Run JS thì script viết trong tệp chạy được, app nhớ lựa chọn này. Script không với tới Jig, cầu hay mạng. Tệp `.js`, `.mjs`, `.css`, ảnh gồm cả `.svg`, và font mà trang trỏ tới bằng đường dẫn tương đối được đọc qua SSH rồi nhúng vào bản xem trước, tối đa 200 tệp mỗi lượt; JS chỉ nhúng khi bật Run JS. Khi bật Run JS, ảnh ghi nguyên đường dẫn trong chuỗi của script cũng được nhúng. Đường dẫn ghép lúc chạy thì không nhúng được. Liên kết có scheme như CDN thì không tải. Bấm link trong bản xem trước, gồm cả Markdown, không rời khỏi trang: link `#...` chuyển trong trang, link tới tệp hay trang khác không mở. Tệp HTML lớn hơn 1 MB vẫn xem được cả tệp, tới 8 MB. `localStorage` trong bản xem trước là kho tạm, mất khi đóng.
- Trang xem trước giành phím mà người dùng không bấm vào nó thì Jig tắt Run JS cho mọi tab, trả phím về chỗ vừa mất và báo cho người dùng. Lúc giành có thể rơi một phím.
- Tệp phụ của xem trước phải là tệp thường, đúng đuôi, không đi qua symlink ra ngoài cây thư mục của trang.

#### FR-16: Truyền tệp (có)
Người dùng tải tệp hoặc thư mục về. Khi tải tệp lên, người dùng thấy tiến độ và huỷ được.

#### FR-17: Gõ tiếng Việt (có, chưa xác nhận hết)
Người dùng gõ tiếng Việt bằng Telex ở terminal và ở trình soạn.
- Đã đo terminal với bộ gõ thật. Trình soạn chưa đo.
- Giữ Shift trong lúc gõ không làm mất chữ ở terminal.

#### FR-19: Lấy đường dẫn tệp (có)
Người dùng bấm chuột phải vào tệp hoặc thư mục trong Cây tệp, chọn lấy đường dẫn, và đường dẫn đầy đủ trên Host được chép vào clipboard.
- Phím Option+Cmd+C làm việc này cho mục đang chọn trong Cây tệp.

#### FR-20: Nhiều terminal trong một Phiên (có)
Người dùng mở thêm terminal trên cùng Host dưới dạng tab, không phải sửa `~/.ssh/config`.
- Mỗi tab là một shell riêng trên Host.
- Tab bền như Phiên: đóng app rồi mở lại vẫn đủ tab. Mất mạng thì theo FR-10.
- Mốc tự tắt tính cho cả Phiên. Phiên tắt thì mọi tab tắt theo.
- Mỗi Phiên có tối đa 6 tab, tới giới hạn thì app báo. Giới hạn 6 Phiên giữ nguyên. `[ASSUMPTION]`
- Đóng tab cần xác nhận như FR-21, vì tab có thể đang chạy lệnh. Tab cuối không đóng theo đường này, muốn kết thúc thì Ngắt Phiên.
- Giữ Option rồi bấm trong terminal không gửi phím nào vào shell. Option+kéo vẫn chọn chữ.

#### FR-21: Xác nhận không vượt được bằng bấm đúp (mới, sửa lỗi)
Mọi thao tác cần xác nhận (đóng Tab tệp chưa lưu, Lấy bản trên Host, Ghi đè, Ngắt Phiên, xoá trong Cây tệp) không được vượt qua bằng bấm đúp.
- Lần bấm thứ hai trong vòng 600 ms sau lần đầu bị bỏ qua. `[ASSUMPTION]`
- Khi dùng bàn phím, Enter xác nhận và Esc huỷ.

#### FR-22: Luôn gõ vào đúng Host (mới, sửa lỗi)
Host bấm sau cùng là Host được chọn, kể cả khi Host trước đó chưa mở xong. Sau khi chuyển Host, ký tự đầu tiên người dùng gõ không bị mất và đi vào terminal của Host đó.

#### FR-23: Trạng thái kết nối đúng thực tế (mới, sửa lỗi)
Khi kết nối đứt, Danh sách Host báo đứt và có lối kết nối lại.
- Đứt rõ ràng thì báo trong vòng 5 giây, mạng im lặng thì trong vòng 2 phút 15 giây, để rớt mạng ngắn không làm mất shell trên Host. Vẫn thấy được khi thanh bên đang ẩn hoặc người dùng đang ở Tab tệp. `[ASSUMPTION]`
- Trong lúc Jig đang tự nối lại theo FR-10, chấm của Host màu vàng, nhãn là reconnecting… và nút Reconnect vẫn hiện. Jig thôi tự nối thì về chấm đỏ và nhãn disconnected như trước.
- Hai tên Host cùng trỏ một máy không được làm Phiên của nhau chết theo.

#### FR-24: Reveal in Files theo chỗ đang đứng (có)
Người dùng bấm một nút hoặc phím thì Cây tệp nhảy tới chỗ đang đứng: đang xem tệp thì tới đúng tệp đó, đang ở terminal thì tới thư mục của tab terminal đang chọn. Chia đôi tệp và terminal thì theo chỗ có con trỏ. Không có thao tác đó thì Cây tệp đứng yên, không tự đổi sau mỗi lần `cd`.
- Không được cài hay cấu hình gì thêm trên Host.
- Không đọc được thư mục, ví dụ trên Host không phải Linux, thì báo rõ và giữ nguyên Cây tệp.

Mỗi thư mục trong Cây tệp có nút mở tab terminal mới đứng sẵn ở thư mục đó, cạnh nút tải, và có lệnh Open Terminal in Folder trong Bảng lệnh. Tên thư mục lạ không được chạy thành lệnh. Thư mục đã mất thì terminal vẫn mở và báo rõ.

#### FR-34b: Reconnect giữ thư mục (có, chưa chạy trên Mac)
Bấm Reconnect, hoặc Jig tự nối lại theo FR-10, thì mỗi tab terminal mở lại ở thư mục đã làm việc. Trong lúc kết nối còn sống, Jig đọc thư mục của mọi tab mỗi phút bằng một lệnh đi nhờ kết nối sẵn có, không gõ gì vào terminal, không cài gì lên Host. Chưa ghi được thì tab mở ở thư mục của Cây tệp. Chỉ giữ thư mục: chương trình đang chạy vẫn mất vì shell trên Host chết theo kết nối. Chỉ có trên Host Linux.

#### FR-34a: Ports (có, chưa chạy trên Mac)
Người dùng mở Ports ở dải terminal hoặc lệnh Forward a Port, chọn local forward (cổng trên Mac tới Host) hay remote forward (cổng trên Host tới Mac), điền số cổng, tuỳ chọn đích, rồi bấm Forward. Tunnel đi nhờ kết nối chính của Phiên, không mở thêm kết nối. Chỉ nghe ở loopback của bên mở cổng. Phiên tắt hay app thoát thì tunnel tắt theo. Mất mạng rồi nối lại thì tunnel cũ báo đã đóng và mở lại được bằng một nút.

#### FR-25: Cập nhật từ tệp (mới)
Người đã có Jig nhận một tệp `.jigupdate`, bấm đúp hoặc chọn Install Update from File trong menu, app tự cài rồi tự mở lại, không phải kéo thả hay mở khoá Gatekeeper lần nữa. Phiên vẫn còn sau khi app mở lại.
- Không có server: bản cập nhật do Phương gửi tay. App không tự gọi mạng để tìm bản mới.
- Chỉ cài gói có chữ ký đúng khoá của Phương. Gói sai chữ ký, bị sửa hay cũ hơn bản đang dùng thì không cài, và app giữ nguyên.
- Còn chữ chưa lưu thì vẫn hỏi như khi thoát app.
- Lần cài đầu vẫn bằng DMG. Mất khoá ký thì mọi người phải cài lại bằng DMG.

#### FR-26: Tạo, đổi tên, xoá trong Cây tệp (mới)
Người dùng tạo tệp, tạo thư mục, đổi tên và xoá ngay trong Cây tệp, từ menu chuột phải hoặc từ Bảng lệnh. Lệnh áp cho mục đang chọn: đứng ở thư mục thì tạo trong thư mục đó, đứng ở tệp thì tạo cạnh tệp đó, không chọn gì thì tạo ở thư mục gốc của cây.
- Enter hoặc F2 đổi tên, Cmd+Backspace xoá, như thói quen Mac và VS Code. Vì Enter dành cho đổi tên, mở tệp bằng bàn phím là Space hoặc Cmd+↓.
- Tên gõ ngay trong cây. Enter ghi, Esc hoặc bấm ra ngoài thì bỏ. Tệp vừa tạo mở thành Tab tệp.
- Không ghi đè tên đã có khi tạo hoặc đổi tên, kể cả tên đó là thư mục hay symlink gãy. App báo ngay tại ô gõ, ô vẫn mở để sửa tên.
- Xoá không hoàn tác được trên Host nên bắt buộc xác nhận theo FR-21 và hiện đúng tên. Thư mục có nội dung phải nói rõ số mục, tới 1000 mục thì nói là nhiều hơn. Symlink thì nói rõ chỉ xoá link.
- Chỉ xoá đúng thứ người dùng vừa xác nhận. Xác nhận là thư mục rỗng mà đã có tệp mới, hay xác nhận là tệp mà đã thành thư mục, thì không xoá và báo rõ. Mở hộp xác nhận quá 60 giây thì phải làm lại.
- Không xoá và không đổi tên `/`, thư mục nhà, thư mục chứa thư mục nhà, và đường dẫn rỗng. Kiểm trên Host theo đường dẫn thật. Symlink trỏ tới những thư mục đó vẫn xoá được, vì chỉ mất cái link.
- Tab tệp đang mở mà bị đổi tên thì đi theo tên mới, gồm cả tab của tệp nằm trong thư mục vừa đổi tên, chữ đang sửa còn nguyên và lần lưu sau ghi vào tên mới. Tab của tệp vừa xoá theo luồng tệp bị xoá của FR-13: giữ chữ, báo rõ, cho tạo lại.
- Không đổi tên sang đúng tên của một Tab tệp đang mở, vì hai tab không được trùng đường dẫn. App báo tại ô gõ.
- Lỗi quyền báo câu dễ đọc. Xoá dở chừng vì thiếu quyền thì nói có mục chưa xoá được, và Cây tệp đọc lại để thấy phần còn lại.
- Tên có dấu cách, gạch đầu, chữ Việt, dấu nháy phải chạy đúng và không chèn lệnh được lên Host.
- Tên mới không được chứa `/`, xuống dòng hay ký tự điều khiển, tối đa 255 byte. Tệp có sẵn trên Host mang xuống dòng hiện thành một hàng đúng tên, đổi tên và xoá được, nhưng chưa mở được và chưa vào được thư mục mang tên đó.

#### FR-27: Cây tệp mở tại chỗ (mới)
Người dùng mở và gập thư mục ngay trong Cây tệp như VS Code, không phải vào từng thư mục rồi bấm ↑. Cấp sâu thụt lề theo cấp.
- Bấm thư mục là mở hoặc gập. Muốn đổi thư mục gốc của cây thì dùng Set as Tree Root trong menu chuột phải, ô đường dẫn, nút ↑, hoặc Reveal của FR-24.
- Tải lười: mở thư mục nào mới đọc thư mục đó, mỗi lần một cấp. Thư mục không đọc được thì báo ngay dưới nó, các nhánh khác không ảnh hưởng.
- Phím phải mở thư mục, bấm lần nữa vào mục con đầu. Phím trái gập thư mục, đang gập hoặc đứng ở tệp thì về thư mục cha. Phím lên xuống đi theo hàng đang hiện.
- Làm mới đọc lại mọi thư mục đang mở và giữ nguyên trạng thái mở, tối đa 3 lệnh cùng lúc để chừa chỗ cho terminal. Gập rồi mở lại thì các cấp bên trong vẫn như cũ. Thư mục đã mất trên Host thì tự rời khỏi cây, không báo lỗi. Trạng thái mở giữ theo từng Host, mất khi tải lại cửa sổ.
- Cmd+P và Cmd+Shift+F tìm trong thư mục gốc của cây, gồm mọi cấp con, không phụ thuộc thư mục con đang mở.
- Copy Path, tải về và tải lên trên từng hàng dùng đường dẫn đầy đủ của hàng đó, ở cấp nào cũng đúng. Nút tải lên và lệnh Upload Files lấy thư mục theo mục đang chọn, cùng luật với tạo tệp của FR-26. Hàng đợi tải lên ghi rõ thư mục đích khi đó không phải gốc của cây.
- Show hidden files áp cho mọi cấp.
- Mỗi thư mục đọc tối đa `SSH_TOI_DA_TEP` mục, và cả cây hiện tối đa từng ấy hàng. Vượt thì nói rõ danh sách bị cắt và gập thư mục lớn để thấy phần sau.

#### FR-28: Kéo tệp từ Finder vào Cây tệp (mới)
Người dùng kéo tệp từ Finder thả vào Cây tệp để tải lên đúng thư mục dưới con trỏ. Dùng lại luồng tải lên có tiến độ và huỷ của FR-16.
- Thả lên thư mục thì vào thư mục đó, thả lên tệp thì vào thư mục chứa tệp đó, thả vào chỗ trống thì vào gốc của cây. Thư mục đích được tô lúc đang kéo, và tự mở để thấy tệp mới.
- Tên đã có thì hỏi Overwrite hoặc Skip như FR-16, không tự ghi đè.
- Kéo thư mục chưa làm: app bỏ qua thư mục đó và báo. Tệp đi cùng vẫn tải lên.
- Thả ra ngoài Cây tệp thì không tải lên và app không rời trang. Thả vào Tab tệp thì trình soạn chèn chữ của tệp vào tab đó như sửa thường: chưa lưu, hoàn tác được.
- Đã đo trên WKWebView với đường nhận kéo thả thật của WebKit, nguồn kéo là giả: nhận được danh sách tệp, phân biệt được thư mục, tải lên đủ byte, có tiến độ, huỷ được. Chưa đo bằng tay kéo thật từ Finder, và chưa đo tệp kéo từ app khác mà chỉ hứa tệp, ví dụ Mail hay Ảnh.

### 4.4 Công cụ Jenkins và Secret
Cả ba Công cụ đều dùng nhiều. Từ 6/11/2026 hướng đổi: Jenkins, Argo, Secret phải dùng được trên máy người khác và cho project khác ClassForMe, xem FR-29, FR-30.

#### FR-18: Giữ nguyên chốt an toàn (có)
Mọi thao tác trigger, đẩy secret hay tác động tới prod vẫn cần xác nhận của người dùng. Giá trị secret không hiện trên giao diện ngoài luồng đã có.

#### FR-29: Setup trong app (có)
Người mới cài Jig rồi làm hết trong màn Setup, không cần Terminal và không cần sửa tệp tay: đặt mã xác nhận, dán token GitLab và Jenkins, đăng nhập Argo trong hồ sơ Chrome máy đang chọn, qua `/auth/login` của chính Argo, không mở hồ sơ mới (máy không có Chrome thì dùng cửa sổ của Jig), cài công cụ AWS, đăng nhập AWS SSO, chọn account và role để tạo profile. Skill đóng trong app. Jenkins và Secret báo phần còn thiếu và dẫn tới Setup. Token chỉ nằm trên máy, không hiện lại, không vào nhật ký.

Quên mã xác nhận thì bấm Forgot the code ở Setup. macOS hỏi Touch ID hoặc mật khẩu máy, xong thì mã cũ, khoá sai và mọi kế hoạch đang chờ mã bị xoá, người dùng đặt mã mới. Chỉ app gửi được lệnh này, trang web trong app không tự gọi được.

#### FR-30: Project không bó vào ClassForMe (có)
Repo, env, đường job, repo GitLab, tag AWS là dữ liệu của Project. ClassForMe là Project có sẵn. Người dùng dán link GitLab của repo hoặc nhóm, Jig dò job Jenkins, app Argo, key AWS, hiện bảng kèm bằng chứng của từng dòng, người dùng duyệt rồi mới lưu. AWS vẫn qua `locate` và người dùng xác nhận profile. Compare with code chỉ có ở ClassForMe.

> Từ 1.21, Compare with code có cả cho Project khác ClassForMe: xem `../prd-jig-compare-project-khac-2026-11-27/prd.md` (FR-141 đến FR-146).

Sau lượt quét, người dùng tick repo cần dùng và cập nhật project đang chọn, kể cả ClassForMe. Bỏ tick repo đã có thì repo ra khỏi project.

Jenkins và Secrets có một hàng tab project phía trên, mỗi project một tab, bấm một lần là đổi, nút + mở Setup để thêm project. Một project dùng chung cho cả app nên các tab đi theo. Đang chạy việc thì Jig từ chối đổi. Đăng nhập Argo nằm ở Status và dùng chung mọi project, tab Argo theo project đang chọn, xem FR-33.

#### FR-31: Duyệt build ở env cao hơn SIT (có)
Trang Status liệt kê build của project đang chờ duyệt, kèm kết quả gate của đúng tag đó. Approve chỉ mở khi gate đạt, Reject không cần gate. Tick nhiều build rồi gõ mã một lần, tối đa 20, mỗi build kiểm riêng và build trượt không kéo build khác. Không có nút chọn tất cả *(Sửa 23/11: Phương yêu cầu có Select all; xem FR-121 ở `prd-jig-de-xuat-2026-11-20`.)*, không có Reject hàng loạt, phải gõ mã xác nhận, và mọi điều kiện kiểm lại ngay trước khi gửi Jenkins. Build có ô tham số hoặc nhiều input thì trả lời trong Jenkins.

#### FR-32: Merge request (có)
Tab Merge requests của Jenkins liệt kê MR đang mở của cả nhóm GitLab của project đang chọn, gồm repo không có job Jenkins, kèm branch, tác giả, pipeline, số người đã duyệt. Nhóm lấy từ link lúc dò, link repo thì lấy nhóm chứa repo; project cũ chưa có nhóm thì đọc từng repo đến khi dò lại. Nguồn đọc lỗi được nêu riêng. Approve từng MR hoặc tick nhiều MR rồi gõ mã một lần, tối đa 20, gửi kèm commit người dùng đã xem nên MR có commit mới thì không duyệt. MR nháp, MR đã duyệt, MR GitLab không cho duyệt thì không có nút. Pipeline lỗi chỉ hiện để người dùng cân nhắc, không khoá Approve. Jig chỉ approve, không gộp MR vào nhánh, không có nút chọn tất cả *(Sửa 23/11: Phương yêu cầu có Select all; xem FR-121 ở `prd-jig-de-xuat-2026-11-20`.)*. Token cần scope `api`.

#### FR-33: Tab Argo chỉ đọc (có)
Tab Argo của Jenkins hiện app của từng repo theo env của project đang chọn: health, sync, tag đang chạy, và tổng theo trạng thái. Jig không sync, không xoá; bấm vào app để mở Argo. Tên app khớp theo luật của skill, app có tag của project thì chỉ giữ các app đó. Chỉ có Argo nonprod. Chưa đăng nhập thì tab báo và có nút đăng nhập.

#### FR-81: Đăng nhập Argo từ app luôn có phản hồi (thêm 17/11)
Phương báo lỗi ngày 17/11: bấm *Sign in* Argo không thấy gì, Chrome gần như không mở. Đã làm ở AC-127, Jig 1.11.1. Phương chưa ký.
- **Cho** app Mac, **khi** bấm *Sign in to Argo*, **thì** trong ≤ 1 s nút đổi sang trạng thái đang chờ và có câu nói Jig đang chờ gì (tab Chrome đã mở, hay hộp hỏi Keychain); Chrome được đưa lên trước.
- **Cho** đang chờ, **khi** quá 330 s hoặc hộp Keychain bị kẹt sau cửa sổ khác, **thì** nút về lại và câu báo nói đúng lý do, bấm lại được ngay; không có lần bấm nào bị nuốt im lặng.

#### FR-83: Cấu hình theo máy: tự dò, không ra thì nhập ở Setup (thêm 17/11)
Phương góp ý 17/11, chưa ký. Jig đang lấy đường công cụ từ máy Mac của Phương (`/opt/homebrew/bin/…`), máy khác (Mac Intel, Homebrew ở `/usr/local`, công cụ ở `~/.local/bin`, không có Chrome) không chạy được. Kiểm kê ở `cau-hinh-may.md`. Làm ở AC-170.
- **Cho** máy có tmux, ttyd, node, aws, brew ở `/opt/homebrew/bin`, `/usr/local/bin`, `/opt/local/bin`, `~/.local/bin` hay trong `PATH` của login shell, **khi** mở Jig từ Finder (`PATH` chỉ có thư mục hệ thống), **thì** cầu tìm được từng công cụ mà không cần biến môi trường, và Setup hiện đúng đường đã tìm thấy.
- **Cho** đã dò xong, **khi** mở lại cầu, **thì** đường lấy từ cache `~/.config/fa-cau/cong-cu.json` (có đường và lúc dò); đường trong cache đã mất hay không chạy được thì dò lại, không dùng đường chết. Login shell chỉ gọi khi các chỗ kia không có, hạn 3 s mỗi lần.
- **Cho** công cụ không tìm thấy, **khi** mở Setup, **thì** hàng của nó ghi *Not found* kèm cách cài, một ô đường dẫn và nút *Check*. Nhập đường chạy được rồi bấm *Check* thì hàng hiện đường đó, cầu dùng ngay không phải mở lại; đường sai (không có, không chạy được, không phải công cụ đó) thì báo rõ và không lưu.
- **Cho** thiếu tmux hay ttyd, **khi** bấm một Host ở màn SSH, **thì** màn báo thiếu công cụ nào và chỉ tới Setup, không văng lỗi thô. Thiếu aws, brew cũng vậy ở chỗ dùng chúng.
- **Cho** biến `CAU_TMUX`, `CAU_TTYD`, `CAU_NODE`, `CAU_AWS`, `CAU_BREW`, `CAU_SSH_BIN` được đặt, **thì** biến thắng mọi chỗ khác.
- **Cho** app Mac, **khi** mở Jig, **thì** app tìm python3 theo cùng cách (`CAU_PYTHON`, đường đã chọn, Homebrew, `/usr/bin/python3` khi có Command Line Tools, login shell hạn 3 s); không có thì hộp thoại cho chọn tệp python3 hoặc thoát, không văng.

#### FR-84: Địa chỉ của tổ chức nhập được ở Setup (thêm 18/11)
*(23/11: Jenkins và Argo có thêm địa chỉ PROD riêng, xem FR-122 ở `prd-jig-de-xuat-2026-11-20`.)*
Phương chốt 18/11 (trả lời câu hỏi của kiểm kê FR-83). Hôm nay URL Jenkins (`du_an.py` JENKINS_DEFAULT, `JENKINS_NONPROD_URL`), GitLab (`GITLAB_URL` trong cấu hình skill), Argo (`argo_sso.py` URL_ARGO, `ARGO_URL`) và AWS Identity Center (`cai_dat.py` AWS_URL, link cấu hình token Jenkins) cố định theo tổ chức của Phương hoặc chỉ đổi được bằng biến môi trường hay dòng trong `devops.env`. Làm ở AC-171. Thứ tự lấy mỗi địa chỉ (Phương chốt 18/11): biến môi trường của tiến trình > giá trị đặt ở Setup > dòng URL trong `devops.env` (`JENKINS_NONPROD_URL`, `GITLAB_URL`, `ARGO_NONPROD_URL`/`ARGO_URL`, `AWS_SSO_START_URL`, chỉ khi đúng dạng) > mặc định.
- **Cho** Setup, **khi** mở, **thì** có mục *Organization* với ô Jenkins URL, GitLab URL, Argo URL, AWS access portal URL; mỗi ô hiện giá trị đang dùng và nguồn: *set by <TÊN BIẾN>*, *set by you*, *from devops.env* hay *default*. Setup chỉ đọc các dòng URL của `devops.env`, không đọc hay hiện giá trị nào khác của tệp đó.
- **Cho** người dùng nhập URL, **khi** bấm Save, **thì** cầu kiểm dạng `https://` có tên máy, không có đường thừa hay khoảng trắng; sai thì báo trong hàng và không lưu; đúng thì lưu vào `~/.config/fa-cau/` và Jenkins, Argo, GitLab, AWS dùng ngay, không phải mở lại app.
- **Cho** biến môi trường đang đặt, **khi** nhìn Setup, **thì** ô đó ghi *set by <TÊN BIẾN>* và biến vẫn thắng giá trị lưu ở Setup lẫn dòng trong `devops.env` (giữ cách test đang dùng).
- **Cho** ô để trống rồi Save, **khi** lưu, **thì** bỏ giá trị đặt ở Setup: ô về dòng trong `devops.env` nếu có, không có thì về mặc định.
- **Cho** nút *Check* cạnh mỗi URL, **khi** bấm, **thì** cầu gọi một yêu cầu đọc nhẹ (không ghi gì) và báo được hay không trong ≤ 5 s; không gửi token sang máy khác URL đã nhập.

#### FR-88: Gõ mã xác nhận một lần trong phiên (thêm 18/11)
Phương yêu cầu 18/11: "thêm tính năng nhập confirm code 1 lần trong phiên". Phương chốt thời hạn: "mỗi khi hết session 4h thì reset. đóng app thì reset." và PROD: "PROD cũng nhớ"; ô gõ tên môi trường (*Environment name*) vẫn giữ mỗi lần, chỉ mã được nhớ. Làm ở AC-184. Vẫn giữ FR-18: mỗi thao tác ghi vẫn phải có người xác nhận (bấm nút, gõ tên env, gõ TAG); chỉ bước gõ mã được miễn trong thời hạn.

**Trạng thái:** mới — AC-184, chưa chạy trên Mac, Phương chưa ký.

Mã nhớ chỉ quên khi: hết 4 giờ, đóng app, đổi mã (cả đặt lại mã bằng Forgot the code), bấm *Forget code*. Jig không có tính năng khoá app; khoá màn hình hay máy ngủ không làm quên.

- **Cho** chưa nhớ, **khi** gõ đúng mã ở bất kỳ thao tác ghi nào (trigger, approve, reject, approve MR, merge, tag, đẩy secret, lưu field, thêm key thiếu, xoá tệp, gửi API ghi lên PROD), **thì** cầu nhớ "đã xác nhận" trong bộ nhớ tiến trình, không ghi xuống đĩa, không giữ mã (chỉ một mốc giờ), không ghi mã ra đâu.
- **Cho** đã nhớ, **khi** quá 4 giờ tính từ lúc gõ đúng (cố định, gõ lại hay dùng tiếp không gia hạn; 3:59 còn nhớ, 4:00 hỏi lại), **thì** thao tác kế tiếp hỏi lại mã; trang gửi mã rỗng thì cầu từ chối với câu *Type the confirmation code.* (không tính là một lần sai).
- **Cho** đang nhớ, **khi** mở một form cần mã, **thì** ô mã ẩn đi, thay bằng dòng *Code confirmed until 14:32* và nút nhỏ *Forget code*; bấm nút thì cầu quên ngay ở mọi trang. Nút ghi vẫn khoá cho tới khi đủ các điều kiện khác (tên env, TAG, nhánh đích).
- **Cho** PROD, **khi** đang nhớ, **thì** vẫn phải gõ tên môi trường mỗi lần như cũ; chỉ mã được miễn.
- **Cho** thao tác ghi qua bằng mã nhớ, **khi** ghi Nhật ký thao tác, **thì** dòng vẫn như cũ và có thêm cờ `ma_nho: true`; mã không bao giờ vào nhật ký.
- **Cho** đổi mã ở Setup, **khi** bấm Save code, **thì** vẫn phải gõ mã cũ mỗi lần, không dùng mã nhớ, và gõ đúng ở đây không bắt đầu nhớ; đổi xong thì quên trạng thái nhớ.
- **Cho** đã sai mã 5 lần (khoá 15 phút), **khi** đang khoá, **thì** mã nhớ cũng không qua; hết khoá mà còn trong 4 giờ thì mã nhớ lại dùng được (khoá không phải một cách quên).
- **Cho** đóng app (Quit), **khi** cầu là con của app, **thì** cầu tắt và quên theo. **Cho** cầu sống tiếp vì app văng hay bị buộc thoát, **khi** mở lại app (app nối vào cầu cũ) hay thoát app mà cầu không phải con của app, **thì** app báo cầu quên (`POST /ma/quen`) trước khi mở trang hay trước khi thoát.
- **Cho** đặt lại mã bằng Forgot the code, **khi** xong, **thì** quên như đổi mã.
- **Cho** Setup, **khi** mở, **thì** mục *Confirmation code* liệt kê đúng các thao tác cần mã (trigger, approve hay reject build, approve hay merge MR, tạo tag, đẩy, sửa hay xoá tệp secret, gửi request ghi lên production) và nói rõ: *Jig remembers it for 4 hours, or until you quit Jig*, đổi mã luôn cần mã cũ, bước gõ tên môi trường vẫn hỏi mỗi lần; đang nhớ thì ghi giờ hết hạn và có nút *Forget code*.
- **Cho** trang gửi mã rỗng (sửa tay, trang cũ), **khi** cầu chưa nhớ, **thì** bị từ chối như cũ. Kiểm ở cầu là nơi quyết; trang chỉ hiển thị (`GET /ma/nho`).

#### FR-92: Field mã đọc không có mặc định thì báo phải điền; kết quả Compare tách theo chế độ (thêm 18/11, sửa lỗi)
Phương báo 18/11: "phần key của prod tôi chọn compare với main không ra các điểm lệch với main" và "ví dụ các field ORD_PII_ tôi chuyển sang fill secret thì không biết để điền". Tra lúc 13:43: kết quả so prod với main có `ORD_PII_ENCRYPTION_KEY` của `order-fulfilment` ở nhóm *Not set, code has no default* (`khong_mac_dinh`), tệp secret prod chưa có field nào bắt đầu bằng `ORD_PII`. Nhóm này không nằm trong các nhóm Fill coi là cần điền, nên field chỉ hiện lẫn trong *Read by code, not in the file* cùng hàng chục field có mặc định; ở Compare nhóm nằm trong *Review*, ô tổng chỉ đếm số service nên nhìn qua tưởng không lệch. Phép so chế độ build tự chạy sau Fetch, Push, Save lại ghi đè kết quả main, nên mở lại trang có khi thấy kết quả build. Làm ở AC-190.

**Trạng thái:** mới — AC-190, chưa chạy trên Mac, Phương chưa ký.

- **Cho** kết quả Compare có field ở nhóm *Not set, code has no default* mà tệp secret chưa có, **khi** mở Fill secrets, **thì** field đó là field cần điền: chip đỏ *code needs, no default* (thay nhãn vừa *code reads it, no default*), nằm trong bộ lọc *Fields the code needs*, đứng đầu nhóm *Read by code, not in the file* ngay sau field bắt buộc (*required*), và được đếm vào *N need a value* ở đầu thẻ service.
- **Cho** field đó có trong tệp nhưng rỗng, **khi** mở Fill secrets, **thì** cũng như trên: chip *empty* và *code needs, no default*, đứng đầu nhóm *In the file*. **Cho** field đó đã có giá trị, **thì** không báo cần, giữ nhãn vừa như cũ.
- **Cho** field có mặc định trong mã (*Has a default in code*), **khi** mở Fill secrets, **thì** giữ nguyên như cũ, không tính là cần.
- **Cho** kết quả Compare, **khi** xem, **thì** ô tổng có thêm ô *Fields not set, code has no default* đếm số field của nhóm đó trên mọi service, bảng có cột *No default* đếm theo từng service. Nhóm vẫn nằm trong *Review*, không lên *Must fix*. Lý do: *Must fix* là chỗ máy chứng minh được là sai (bắt buộc mà thiếu, giá trị sai dạng, mặc định chỉ chạy ở local); field không có mặc định có thể được cấp từ chỗ khác (ConfigMap, biến của pod) mà bộ đối chiếu không thấy. Thêm ô đếm riêng là cách ít đổi nghĩa nhất: số *Services to fix* không đổi nghĩa, mà người xem vẫn thấy ngay có bao nhiêu field chưa đặt.
- **Cho** kết quả Compare, **khi** xem, **thì** dòng tiêu đề ghi rõ chế độ: *vs main* hay *vs latest build*, tên tệp, lúc so, và khoảng ngày commit của các repo (*commits 2026-11-10 to 2026-11-17*); cột *Commit* ghi sha kèm ngày commit của repo đó.
- **Cho** đã có kết quả so với main, **khi** Fetch, Push hay Save chạy lại phép so chế độ build, **thì** kết quả main không bị đè: cầu lưu riêng `<env>.main.json` và `<env>.build.json` ở `~/.config/fa-cau/doi-chieu/`. Trang hiện kết quả của chế độ đang chọn ở ô *Code*; đổi ô *Code* hay đổi env thì đọc lại đúng kết quả đó.
- **Cho** Fill secrets, **khi** gắn nhãn, **thì** dùng kết quả hợp lệ (không lỗi) mới hơn trong hai chế độ, theo lúc so; dòng đếm ở đầu màn ghi nhãn lấy từ kết quả nào (*tags from Compare vs main, 2026-11-18 13:43*). Lý do: kết quả mới hơn phản ánh tệp secret gần nhất; build tự chạy sau mỗi lần Save nên thường là mới nhất, còn khi người dùng vừa chủ động so với main thì Fill theo main. Phép so của env đang mở ở Fill chạy xong (kể cả phép so build tự chạy sau Save) thì Fill tự nạp lại nhãn; đang có ô sửa dở thì không nạp, để không mất chữ đang gõ.
- **Cho** máy đang có tệp cũ `<env>.json` (trước AC-190), **khi** mở trang, **thì** tệp đó vẫn đọc được cho đúng chế độ ghi trong nó (`che_do`); tệp lỗi cũ không ghi chế độ thì tính là build. Lần so kế tiếp của chế độ đó ghi tệp riêng và tệp riêng thắng tệp cũ; tệp cũ không bị xoá.
- **Cho** env là prod, **khi** mở Compare with code, **thì** lựa chọn *Latest build of the environment* ghi thêm *(uses preprod build)*, vì prod chưa có Jenkins và cầu lấy build của preprod; tiêu đề kết quả ghi *vs latest build (uses preprod build)*.

#### FR-139: PROD có tệp làm việc như env khác (thêm 26/11)
Phương quyết 26/11: «làm cho PROD cũng dùng được». Tới 1.17, Fetch PROD chỉ ghi bản có giờ `aws_secrets_prod.fetch-<time>.json`; Fill secrets, Push to AWS, Add missing fields chỉ làm trên `aws_secrets_prod.json`, nên ở PROD không dùng được trừ khi đặt tệp tay. Lý do của thiết kế cũ, ghi ở đầu `devops_cau.py` bản đầu (`2400f0d`): «prod ra tệp `.fetch-<lúc>` riêng vì `aws_secrets_prod.json` là bản dựng tay cho golive». Không tài liệu nào khác nêu lý do an toàn khác.

**Trạng thái:** mới — AC-210, test cầu `tests/sm_prod.py`, kịch bản `tests/e2e_prod_wk.sh` chưa chạy trên Mac.

- **Cho** env prod, **khi** Fetch, **thì** ghi tệp làm việc `aws_secrets_prod.json` (quyền 600) như env khác: tệp cũ thành `.backup-<time>`, AWS giống tệp đang có thì không xoay. Giữ nguyên các chốt: gõ tên env, mã xác nhận, vai *Developer* và *Release approver* không ghi PROD (FR-101, FR-120), DevOps cần phiên PROD riêng.
- **Cho** `aws_secrets_prod.json` không phải do Jig ghi lần cuối (bản dựng tay cho golive, hay sửa ngoài Jig), **khi** Fetch hay Save sắp thay nó, **thì** tệp đó được đổi tên thành `aws_secrets_prod.tay-<time>.json`: không thuộc luật dọn tự động, không bị đánh dấu thừa, không bao giờ tự xoá. Danh sách Fetch và câu báo nói trước điều đó. Jig nhận ra tệp của mình bằng dấu sha256 `.aws_secrets_prod.jig` cạnh tệp (`cau/tep_tay.py`).
- **Cho** máy có bản `.fetch-` của bản cũ, **khi** Fetch PROD lần đầu sau nâng cấp, **thì** tệp làm việc được tạo; bản `.fetch-` cũ theo đúng luật dọn đang có (bản 1.17 cũng dọn chúng mỗi lần Fetch PROD). Chưa Fetch lại thì Fill ở PROD nói *PROD has no working file on this Mac yet. Fetch PROD to write aws_secrets_prod.json…* kèm *Go to Fetch*.
- **Cho** PROD đã có tệp làm việc, **thì** Fill secrets, Push to AWS (dry-run rồi gõ *prod* và mã), Add missing fields, Compare environments dùng tệp đó; Compare with code ở env khác lấy nó làm tham chiếu như mọi env.

## 5. Không làm
- Không phải IDE: không có extension, gợi ý code, debug, Git tích hợp ở bản đầu. `[ASSUMPTION]`
- Không cài bất kỳ thành phần nào lên Host.
- Không đồng bộ đám mây, không tài khoản.
- Không mở app ra mạng LAN, không dùng chung nhiều người.
- Không tự chạy lại build lỗi, không gửi lệnh đồng loạt tới nhiều Host.

## 6. Phạm vi bản đầu
**Có:** FR-1 tới FR-28. Thứ tự đề xuất:
1. Sửa an toàn: FR-21, FR-22, FR-23, các ý mới của FR-13 trừ tab trong tầm nhìn, thông báo lỗi ở §8.
2. Khung và phím tắt: FR-2 đến FR-8. FR-6 xong khi nhóm 3 xong, vì phím đi cùng tính năng.
3. Bổ sung cho SSH: FR-12, FR-14, FR-19, FR-20, FR-24 (FR-20 và FR-24 thử sớm theo §9), các ý mới của FR-10 và FR-11, ý tab đang chọn trong tầm nhìn của FR-13.

**Để sau:** bản nháp tự động cho chữ chưa lưu, thử lại khi tải lên lỗi, Cây tệp tự theo terminal sau mỗi lần `cd`, mở lại Tab tệp và thư mục đang làm việc sau khi tải lại cửa sổ, Tab tệp xem log tự cập nhật, báo khi tệp đang mở đổi trên Host, đóng nhiều tab một lần, Cmd+S lần hai khi đang lưu, gộp lần tải trùng, hiện symlink gãy, port forwarding, lệnh lưu sẵn, các Công cụ mới ngoài ba Công cụ hiện có. Chỉ thêm khi đã lặp lại trong công việc thật.

## 7. Thước đo thành công
- **SM-1.** Phương dùng app thay VS Code Remote-SSH cho việc hằng ngày trong 2 tuần liên tiếp. `[ASSUMPTION]`
- **SM-2.** Không còn tiến trình nào của app trên Host sau khi Phiên kết thúc, và không có tệp nào được cài lên Host.
- **SM-3.** RAM toàn app trên Mac với 1 Phiên và 1 Tab tệp dưới 300 MB. `[ASSUMPTION]` Mốc tạm: đã đo cầu 49 MB và 26 MB mỗi Phiên, chưa đo tiến trình WebKit.
- **SM-5.** Trong 2 tuần của SM-1, Phương làm việc với cả SSH, Jenkins và Secret trong Jig mà không phải mở trang hay cửa sổ riêng cho chúng. `[ASSUMPTION]`

**Thước đo đối trọng:**
- **SM-4.** Không mất chữ đang sửa dở khi mất kết nối, đóng tab hay tải lại cửa sổ, trừ khi người dùng đã xác nhận bỏ. Không đánh đổi điều này để lấy nhẹ hay tối giản. App sập hoặc mất điện nằm ngoài cam kết bản đầu, vì chưa có bản nháp tự động.

## 8. Yêu cầu chung
- **An toàn dữ liệu:** không có đường nào âm thầm ghi đè tệp trên Host.
- **Bảo mật:** dịch vụ của app chỉ nghe trên loopback. Không ghi nội dung tệp hay secret vào nhật ký.
- **Thông báo lỗi:** câu dễ đọc, nói rõ việc gì hỏng. Không hiện chuỗi thô của `ssh` hay `sh`.
- **Nền tảng:** Mac Apple Silicon, không cần chứng chỉ Apple ở bản đầu.
- **Giao diện:** màu, chữ, khoảng cách và component nằm ở `ui/`, dùng chung cho Khung và mọi Công cụ, có cả theme sáng và tối. Công cụ mới lấy từ đó, không tự khai lại.
- **Ngôn ngữ giao diện:** tiếng Anh, gồm cả thông báo lỗi và menu của app. Người dùng vẫn gõ tiếng Việt được theo FR-17.

## 9. Câu hỏi mở
Không còn câu hỏi cần chốt. Hai việc phải thử sớm đã thử xong trên Host Linux thật, kết quả ở `addendum.md`:
- FR-20: tab terminal là cửa sổ tmux, kết nối chính tách khỏi tab. Đóng tab đầu không làm các tab khác chết.
- FR-24: đọc được thư mục của từng shell mà không cài gì và không gõ gì vào terminal.

## Phụ lục A: phím tắt `[ASSUMPTION]`
Cmd+O, Cmd+T, Cmd+1 đến Cmd+3 và Cmd+Shift+L lệch mặc định VS Code có chủ ý: Jig không có các lệnh VS Code gán cho chúng, và phím mở terminal của VS Code dùng Ctrl.

| Việc | Phím |
|---|---|
| Bảng lệnh | Cmd+Shift+P |
| Chọn Host | Cmd+O |
| Mở nhanh tệp | Cmd+P |
| Ẩn hiện thanh bên | Cmd+B |
| Ẩn hiện Panel terminal | Cmd+J |
| Đưa con trỏ vào Cây tệp | Cmd+Shift+E |
| Tìm trong thư mục | Cmd+Shift+F |
| Tìm thư mục theo tên | Cmd+Shift+R |
| Xuống dòng trong terminal, không gửi lệnh | Shift+Enter |
| Chép chữ vừa kéo chọn trong terminal | Cmd+C |
| Tìm trong tệp | Cmd+F |
| Lấy đường dẫn tệp | Option+Cmd+C |
| Tạo tệp, tạo thư mục, tải tệp lên | Không gán phím, chạy từ Bảng lệnh hoặc menu chuột phải |
| Đổi tên mục đang chọn (chỉ trong Cây tệp) | Enter, F2 |
| Xoá mục đang chọn (chỉ trong Cây tệp) | Cmd+Backspace |
| Mở tệp đang chọn (chỉ trong Cây tệp) | Space, Cmd+↓ |
| Mở, gập thư mục (chỉ trong Cây tệp, không có trong Bảng lệnh) | Phím phải, phím trái |
| Reveal in Files | Cmd+Shift+L |
| Mở tab terminal mới | Cmd+T |
| Chuyển tab terminal | Cmd+Shift+[, Cmd+Shift+] |
| Lưu | Cmd+S |
| Đóng Tab tệp hoặc tab terminal đang chọn | Cmd+W |
| Chuyển Tab tệp | Ctrl+Tab, Ctrl+Shift+Tab |
| Đi tới dòng (chỉ trong Tab tệp) | Ctrl+G |
| Làm mới dữ liệu màn đang xem (đổi 23/11 theo prototype persona; tải lại cả cửa sổ còn ở lệnh Reload Window, không gán phím) | Cmd+R |
| Chép, dán trong terminal | Cmd+C, Cmd+V |
| Xem phím tắt | Cmd+K Cmd+S |
| Đổi mốc tự tắt | Không gán phím, chạy từ Bảng lệnh |
| Chuyển Công cụ | Cmd+1 Jenkins, Cmd+2 Secret, Cmd+3 SSH, Cmd+4 Git, Cmd+5 API, Cmd+6 Argo (FR-126: giữ các số đang quen, Git và Argo lấy số còn trống) |
| Xem trước Markdown, HTML (thêm 23/11, FR-60) | Cmd+Shift+V |
| Đưa tab terminal ra cửa sổ riêng (thêm 23/11, FR-60) | Cmd+Shift+N |
| Bảng hoạt động hôm nay (thêm 23/11, FR-106) | Cmd+Shift+A |
| Mở Setup, con trỏ vào phần tử đầu (thêm 23/11, prototype persona) | Cmd+, |
| Xem phím tắt, phím thứ hai (thêm 23/11, prototype persona) | Cmd+/ |
| Sang Host đang mở kế bên (thêm 23/11, FR-62, prototype P:1057) | Option+Cmd+→, Option+Cmd+← |

# Rà biên tập PRD Jig

Tệp rà: `prd.md` (sha256 `9361d4bdd766`), `addendum.md` (sha256 `6d0554dda9a7`). Số dòng tính theo bản này, tệp đổi thì số dòng có thể lệch.

Cách rà: `bmad-editorial-review-structure` trước, `bmad-editorial-review-prose` sau. Có đọc thêm `.memlog.md`, `review-rubric.md`, `dung-thu-ssh-2026-11-06.md` để không đi ngược quyết định đã chốt. Đọc mã ở hai chỗ để kiểm nghĩa: FR-6 và FR-16.

Giữ nguyên: mã FR, SM, UJ, thứ tự FR-18 sau FR-24, yêu cầu, con số, phím tắt, phạm vi, thẻ `[ASSUMPTION]`, `(có + mới)`, `*(mới)*`. Mọi câu gốc dưới đây đã được máy so khớp nguyên văn với đúng dòng ghi. Máy cũng kiểm câu thay không làm mất mã, số, phím hay thẻ nào của câu gốc.

Tổng cộng 34 đề xuất: 4 về cấu trúc, 30 về câu chữ. Trong đó 6 đề xuất cần tác giả xác nhận nghĩa (S1, S4 và các dòng ghi "Hỏi tác giả").

## Phần 1. Cấu trúc

- **Mục đích:** chốt sản phẩm và phạm vi bản đầu, làm đầu vào cho thiết kế và chia việc.
- **Người đọc:** một người, Phương, sau đó là người thiết kế.
- **Kiểu người đọc:** humans.
- **Mô hình cấu trúc:** Strategic/Context (Pyramid).
- **Độ dài:** khoảng 3.050 từ ở `prd.md`, 280 từ ở `addendum.md`. §4 chiếm khoảng 1.670 từ.

Cấu trúc ổn, không cần cắt hay dời mục lớn. Chỉ có bốn chỉnh nhỏ.

### S1. CẦN TÁC GIẢ DUYỆT, prd.md dòng 189
- **Lý do:** §6 xếp FR-20 và FR-24 vào nhóm cuối, còn §9 nói hai việc này phải thử sớm. Đọc riêng §6 sẽ hiểu là để muộn. Câu thay chỉ nối hai mục, không đổi thứ tự. Câu thay cũng gộp sẵn sửa cụm "tab trong tầm nhìn", xem P23.
- **Tác động:** ~10 từ
- Câu gốc: 3. Bổ sung cho SSH: FR-12, FR-14, FR-19, FR-20, FR-24, các ý mới của FR-10 và FR-11, tab trong tầm nhìn của FR-13.
- Câu thay: 3. Bổ sung cho SSH: FR-12, FR-14, FR-19, FR-20, FR-24 (FR-20 và FR-24 thử sớm theo §9), các ý mới của FR-10 và FR-11, ý tab đang chọn trong tầm nhìn của FR-13.

### S2. CONDENSE (làm rõ), prd.md dòng 186
- **Lý do:** Ba nhóm không nhắc FR-1, FR-9, FR-15 đến FR-18 vì các FR đó đã có. Người đọc đếm sẽ tưởng bị sót. Đã đối chiếu: mọi FR nhãn mới hoặc có + mới đều nằm trong ba nhóm.
- **Tác động:** ~4 từ
- Câu gốc: **Có:** FR-1 tới FR-24. Thứ tự đề xuất:
- Câu thay: **Có:** FR-1 tới FR-24. Thứ tự đề xuất cho phần chưa có:

### S3. CUT, prd.md dòng 94
- **Lý do:** Ràng buộc này đã có ở §5 (dòng 180), FR-24 (dòng 169), SM-2 (dòng 195). Dòng 94 là chỗ duy nhất không thêm gì.
- **Tác động:** -5 từ
- Câu gốc: ở cùng một cửa sổ. Không cài gì lên Host. Realizes UJ-1.
- Câu thay: ở cùng một cửa sổ. Realizes UJ-1.

### S4. CẦN TÁC GIẢ DUYỆT, prd.md dòng 82 và 83
- **Lý do:** FR-6 nhãn `(có + mới)` nhưng không ý nào mang `*(mới)*`, nên theo định nghĩa ở dòng 49 không biết phần nào chưa có. Trong menu app và báo cáo dùng thử thấy có Cmd+S, Cmd+R, Cmd+C, Cmd+V; chưa thấy phần lớn phím còn lại của Phụ lục A. Đề xuất chỉ thêm thẻ, dòng 83 đã gộp sửa ở P9.
- **Tác động:** ~2 từ
- Câu gốc dòng 82: Trong Khung và Công cụ SSH, không có thao tác hằng ngày nào bắt buộc dùng chuột.
- Câu thay dòng 82: *(mới)* Trong Khung và Công cụ SSH, không có thao tác hằng ngày nào bắt buộc dùng chuột.
- Câu gốc dòng 83: Phím của từng tính năng làm cùng tính năng đó.
- Câu thay dòng 83: *(mới)* Phím của từng tính năng được làm cùng đợt với tính năng đó.

### PRESERVE: đã xét và nên giữ
- §3 đứng sau §1, §2 dù hai mục đó đã dùng thuật ngữ: tầm nhìn nên đứng trước, và chữ viết hoa đã báo đây là thuật ngữ.
- §6 đứng sau §4 dù Pyramid muốn phạm vi lên đầu: §6 nhắc FR chưa giới thiệu nếu dời lên, và `dung-thu-ssh-2026-11-06.md` đang trỏ tới §6.
- Dòng 88 lặp ý dòng 87, nhưng dòng 87 mang `[ASSUMPTION]` còn dòng 88 thì không. Cắt là đổi trạng thái của yêu cầu.
- "Huỷ được và tự dừng sau 30 giây" ở FR-12 và FR-14: mỗi FR cần đọc độc lập khi chia việc.
- Số đo ở SM-3 lặp addendum dòng 8: số nằm cạnh mốc 300 MB thì mới thấy mốc từ đâu ra.
- §9 dòng 210, 211 lặp addendum dòng 9, 10: đó là con trỏ ngắn tới hai việc rủi ro.
- "công cụ DevOps" viết thường ở dòng 15: nghĩa chung, không phải Công cụ ở §3. "Realizes" giữ nguyên, đây là chữ truy vết chứ không lỗi.

**Ước tính giảm:** không đáng kể, các đề xuất cấu trúc gần như không đổi độ dài. Giá trị của chúng nằm ở độ rõ, không ở độ dài.

## Phần 2. Câu chữ

Không tìm thấy lỗi chính tả. Cách viết hoá, khoá, huỷ, xoá và hằng ngày nhất quán trong cả hai tệp.

### prd.md

| # | Dòng | Câu gốc | Câu thay | Lý do |
|---|---|---|---|---|
| P1 | 17 | Khung ứng dụng tối giản nhất có thể | Khung tối giản nhất có thể | Thuật ngữ. §3 chỉ có Khung, và Khung đã là phần chung của ứng dụng. |
| P2 | 32 | cần Phương kể lại một phiên thật. | cần Phương kể lại một buổi làm việc thật. | Thuật ngữ. "phiên" ở đây là buổi làm việc, trùng chữ với Phiên ở §3. |
| P3 | 33 | Công cụ mới hiện trong app mà không phải dựng lại Khung. | Công cụ mới hiện trong app mà không phải viết lại Khung. | Hỏi tác giả. Trong dự án này "dựng" là build (`deploy.sh` dựng app). Đọc theo nghĩa đó, câu trái FR-5: thêm Công cụ phải sửa mã và khai trong Khung, không có cơ chế cài. Nếu ý là "không phải build lại" thì giữ câu gốc và FR-5 cần xem lại. |
| P4 | 42 | nằm ở vùng trên của vùng làm việc. | nằm ở phần trên của vùng làm việc. | Lặp "vùng" trong một cụm. |
| P5 | 43 | vùng dưới của vùng làm việc | phần dưới của vùng làm việc | Như dòng 42. |
| P6 | 56 | Thoát app mà còn tệp chưa lưu | Đóng app mà còn tệp chưa lưu | Thuật ngữ. Cùng một câu dùng cả thoát và đóng cho một việc. Các dòng 32, 101, 150 đều dùng đóng app. |
| P7 | 69 | Mỗi lệnh có phím tắt thì Bảng lệnh hiện phím tắt đó bên cạnh. | Lệnh nào có phím tắt thì Bảng lệnh hiện phím tắt đó bên cạnh. | Ngữ pháp. Mỗi ... thì đọc như mọi lệnh đều có phím tắt. |
| P8 | 74 | Thêm Công cụ thứ tư là việc sửa mã của Công cụ đó và một chỗ khai trong Khung, không đụng mã của Công cụ khác. | Thêm Công cụ thứ tư là viết mã của Công cụ đó và khai một chỗ trong Khung, không đụng mã của Công cụ khác. | Tối nghĩa. Công cụ thứ tư chưa có mã để sửa, và "việc sửa ... một chỗ khai" lệch vế. |
| P9 | 83 | Phím của từng tính năng làm cùng tính năng đó. | Phím của từng tính năng được làm cùng đợt với tính năng đó. | Hiểu sai. Câu gốc đọc được là phím thực hiện cùng một tính năng. Nghĩa đúng lấy từ §6 dòng 188: phím đi cùng tính năng trong kế hoạch. |
| P10 | 105 | Người dùng đổi được mốc này ngay lúc đang dùng | Người dùng đổi được mốc tự tắt ngay lúc đang dùng | Tối nghĩa. Dòng trước nói 30 phút và 4 giờ, nên "mốc này" không rõ chỉ cái nào. |
| P11 | 106 | Mốc mới chỉ áp dụng cho Phiên đang chạy mà người dùng đổi. | Mốc mới chỉ áp dụng cho Phiên đang chạy mà người dùng đổi mốc. | Hiểu sai. Câu gốc đọc được là người dùng đổi Phiên. |
| P12 | 111 | Danh sách tự làm mới sau khi tải lên xong | Cây tệp tự làm mới sau khi tải lên xong | Thuật ngữ, dễ hiểu sai. Viết hoa đầu câu nên giống Danh sách Host ở §3. Lỗi 12 trong báo cáo dùng thử nói về danh sách tệp. |
| P13 | 120 | Lưu giữ nguyên quyền, chủ sở hữu, symlink và kiểu xuống dòng. | Khi lưu, giữ nguyên quyền, chủ sở hữu, symlink và kiểu xuống dòng. | Tối nghĩa. "Lưu giữ" dính thành một từ, câu mất chủ ngữ. |
| P14 | 122 | giữa bản trên Host và bản đang sửa trước khi chọn. | giữa bản trên Host và bản đang sửa trước khi chọn Lấy bản trên Host hoặc Ghi đè. | Tối nghĩa. "chọn" thiếu tân ngữ. Hai lựa chọn lấy từ FR-21 và lỗi 10. |
| P15 | 123 | Nếu bản trên Host trùng bản vừa gửi thì coi như đã lưu, không báo xung đột. | Nếu bản trên Host trùng bản vừa gửi lưu, ví dụ ghi xong nhưng mất phản hồi, thì coi như đã lưu, không báo xung đột. | Tối nghĩa. Câu gốc không cho biết tình huống nào. Ví dụ lấy từ lỗi 6, chữ "ví dụ" giữ nguyên phạm vi của yêu cầu. |
| P16 | 125 | thì ưu tiên giữ quyền, và phải có bản sao để khôi phục. | thì ưu tiên giữ quyền và chủ sở hữu, và phải có bản sao để khôi phục. | Hỏi tác giả. Vế trước nêu hai thứ, vế sau chỉ còn một, nên không rõ chủ sở hữu có được ưu tiên không. Câu cũng chưa nói bản sao nằm ở đâu: nếu ở Host thì người đọc sẽ so với SM-2. Việc đó là yêu cầu nên không đề xuất câu. |
| P17 | 126 | Tải lại cửa sổ bằng Cmd+R không làm mất chữ chưa lưu mà không hỏi. | Tải lại cửa sổ bằng Cmd+R không được làm mất chữ chưa lưu nếu chưa hỏi người dùng. | Tối nghĩa. Hai lần phủ định trong một vế. |
| P18 | 137 | Người dùng tải tệp hoặc thư mục về, và tải tệp lên có tiến độ, huỷ được. | Người dùng tải tệp hoặc thư mục về. Khi tải tệp lên, người dùng thấy tiến độ và huỷ được. | Hiểu sai. Câu gốc đọc được là cả tải về cũng có tiến độ và huỷ được. Trong mã, chỉ tải lên có (`devops_cau.py:1567`), tải về đi qua liên kết (`:1560`). FR này nhãn có nên câu phải khớp mã. |
| P19 | 140 | ở terminal và ở trình soạn. | ở terminal và ở Tab tệp. | Thuật ngữ. Trình soạn không có ở §3 và chỉ dùng ở FR-17. |
| P20 | 141 | Trình soạn chưa đo. | Tab tệp chưa đo. | Như dòng 140. |
| P21 | 150 | Tab bền như Phiên: | Tab terminal bền như Phiên: | Thuật ngữ. Tab viết hoa đầu câu dễ đọc thành Tab tệp. |
| P22 | 155 | (đóng tab chưa lưu, Lấy bản trên Host, Ghi đè, Ngắt) | (đóng Tab tệp chưa lưu, Lấy bản trên Host, Ghi đè, Ngắt Phiên) | Thuật ngữ. Chỉ Tab tệp mới có chữ chưa lưu. Ngắt đứng một mình chưa nói ngắt gì, lỗi 5 cho biết đó là Phiên. |
| P23 | 187 | các ý mới của FR-13 trừ tab trong tầm nhìn, | các ý mới của FR-13 trừ ý tab đang chọn trong tầm nhìn, | Tối nghĩa. Cụm rút gọn quá, phải mở FR-13 mới hiểu. Dòng 189 sửa cùng cách, câu đủ ở S1. |
| P24 | 191 | mở lại tab và thư mục sau khi tải lại trang, tab log tự cập nhật, | mở lại Tab tệp và thư mục đang làm việc sau khi tải lại cửa sổ, Tab tệp xem log tự cập nhật, | Thuật ngữ. §3 dùng tải lại cửa sổ. "tab" không rõ loại nào, sau FR-20 có hai loại. Nguồn là vướng số 3 và 5 trong báo cáo dùng thử. |
| P25 | 191 | đóng nhiều tab một lần, Cmd+S lần hai khi đang lưu, | đóng nhiều Tab tệp một lần, xử lý Cmd+S lần hai khi đang lưu, | Thuật ngữ và tối nghĩa. Mục về Cmd+S không nói sẽ làm gì. Lỗi 13 là lần bấm thứ hai bị nuốt. |
| P26 | 196 | đã đo cầu 49 MB | đã đo cầu Python 49 MB | Tối nghĩa. "cầu" chỉ được giải thích ở addendum dòng 4. |
| P27 | 200 | Không mất chữ đang sửa dở khi mất kết nối, đóng tab hay tải lại cửa sổ | Không mất chữ đang sửa khi mất kết nối, đóng Tab tệp hay tải lại cửa sổ | Thuật ngữ. Thống nhất với chữ đang sửa ở dòng 46, 102, 124, và với Tab tệp ở §3. |
| P28 | 214 | Jig không có các lệnh VS Code gán cho chúng, và phím mở terminal của VS Code dùng Ctrl. | Jig không có các lệnh mà VS Code gán cho các phím đó, và phím mở terminal của VS Code dùng Ctrl, mà Ctrl đi xuống máy xa theo FR-7. | Hỏi tác giả. Vế sau không nói vì sao dùng Ctrl lại là lý do lệch. Lý do ghép FR-7 là suy luận của người rà. |

### addendum.md

| # | Dòng | Câu gốc | Câu thay | Lý do |
|---|---|---|---|---|
| P29 | 8 | console 16 MB. | tiến trình app Swift 16 MB. | Hỏi tác giả. "console" không được định nghĩa ở đâu trong hai tệp. Nghĩa "app Swift" là phỏng đoán từ tên `CFM DevOps Console`, cần xác nhận trước khi sửa. |
| P30 | 10 | chưa có cách đọc đã thử. | chưa thử cách đọc nào. | Tối nghĩa. |

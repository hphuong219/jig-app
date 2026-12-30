# Changelog

Mọi thay đổi người dùng thấy được ghi ở đây. Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), phiên bản theo [SemVer](https://semver.org/lang/vi/).

Từ 2.0.1 trở về trước, chi tiết nằm trong lịch sử commit (mã AC/FR) và `docs/retro/`.

## [Unreleased]

## [2.5.0] - 2026-12-30

### Cài đặt
- Máy chạy 2.3.0 trở lên: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Thêm
- Secrets: cột Changes ở danh sách secret cho biết tệp trên Mac khác AWS ở đâu (thêm, đổi, xoá field), ô tích để Fetch hay Push nhiều secret một lượt. Jig so lại với AWS ngay trước hộp xác nhận Push.
- Secrets: bấm nhãn ở cột Changes (added, changed, removed) mở hộp chỉ gồm các key thay đổi, value cũ trên AWS và value mới trong tệp. PROD che value, Show từng key.
- Secrets › Keys: value là ô nhập, sửa ngay rồi Save to file (Discard để bỏ); cột Changes và ô tích cập nhật theo. Tên key hiện đủ, nút chép nằm cạnh key và cạnh value.
- Secrets: nút Show in Finder ở đầu mỗi nhóm env mở thư mục chứa tệp secret.

### Đổi
- Secrets: gộp tab Push to AWS vào danh sách secret; Fetch, Push ở từng dòng là nút icon; nút Fetch cả env tên là Fetch all.
- Secrets: tìm theo tên key rồi mở Keys thì ô Filter keys điền sẵn chữ đang tìm.
- Secrets: bỏ nhãn «fetched … ago» ở từng dòng.
- Fetch lên secret đang khác AWS thì hộp xác nhận nêu tên các secret đó.

### Bỏ
- Secrets: tab Files on Mac. Xoá backup thì mở thư mục bằng Show in Finder; không còn so hai tệp trong app.

### Còn hạn chế
- Secrets: mở màn thì Jig tự so các env đang hiện với AWS; nút Push chờ so xong mới bấm được. Chưa đo thời gian chờ trên AWS thật.
- Secrets: hàng được tích sẵn dùng chung cho Fetch selected và Push selected. Trước khi Fetch, xem tên secret trong hộp xác nhận: Fetch ghi đè bản sửa chưa push.
- Các mục trên đã qua bộ kiểm tự động với AWS giả; chưa chạy trên AWS thật.

## [2.4.10] - 2026-12-28

### Cài đặt
- Máy chạy 2.3.0 trở lên: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Đổi
- SSH: Preview Markdown mở nhanh hơn nhiều với tệp có danh sách dài. Tệp .md 12.000 dòng danh sách trước mất khoảng 5 giây, nay khoảng 0,7 giây (AC-793).
- SSH: tệp .md quá phức tạp để Preview (dựng quá 2 giây, hay thẻ HTML lồng quá sâu) thì màn mở ở Code kèm câu báo. Chữ đang sửa giữ nguyên, Save như thường; bấm Preview để thử lại (AC-793).
- SSH: trình soạn tệp và Preview Markdown dùng bản mới của các thư viện đi kèm (AC-792).
- SSH: Preview Markdown theo chuẩn CommonMark hơn: danh sách đánh số bắt đầu khác 1, nằm ngay dưới dòng chữ của một mục gạch đầu dòng, nay hiện thành chữ thường. Thêm một dòng trống phía trên thì vẫn là danh sách (AC-792).

### Sửa
- SSH: Replace với «By word» trong trình soạn không còn thay nhầm phần chữ nằm giữa một từ khác (AC-792).

### Còn hạn chế
- SSH: tệp .md có danh sách rất dài (từ khoảng 17.000 dòng) vẫn có thể làm màn đứng từ một đến vài giây, dài hơn nữa thì lâu hơn. Sẽ xử lý ở bản sau (AC-793).
- Trang SSH cũ (đường lui) chưa áp dụng đủ phần chuyển về Code; sẽ xử lý ở bản sau (AC-793).
- Các mục trên đã qua bộ kiểm tự động với Host giả; chưa chạy hết các bài thử trên hệ thật.

## [2.4.9] - 2026-12-25

### Cài đặt
- Máy chạy 2.3.0 trở lên: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Thêm
- Theme Lunar New Year cho dịp Tết: nền đen ánh vàng và đỏ đào, icon Tết trên thanh điều hướng, đèn nháy, pháo hoa nền (cứ 1–3 phút một lượt), cành đào, cây quất, cây thông, bánh chưng và lì xì, cánh đào rơi. Từng lớp bật tắt được ở Setup › Appearance; Motion = Calm thì đứng yên.
- Nhắc nghỉ (theme Lunar New Year): sau mỗi 30 phút, một đôi bạn mặc áo dài đỏ dạo vào góc phải dưới, cầm lì xì cúi chào, nói lời nhắc nghỉ ngơi rồi vẫy tay đi, không cắt ngang việc đang gõ. Rê chuột vào lời nhắc thì họ ở lại, bấm × thì họ về; đang mở hộp thoại thì họ đợi. Đổi được số phút (1–240), lời nhắc, hoặc tắt hẳn; nút Preview để xem trước.

### Đổi
- Setup › Appearance: chọn theme bằng danh sách thả xuống, xem trước ở bên cạnh. Chỉ hiện tuỳ chọn của theme đang dùng; tuỳ chọn đã đặt cho theme khác vẫn được giữ.

### Sửa
- SSH: chọn và chép được chữ khi Claude Code đang chạy trong terminal (kể cả trong tmux). Kéo chuột để chọn, bấm đúp chọn từ, bấm ba lần chọn dòng, rồi ⌘C. Trước đó Claude Code giữ chuột nên không chọn được, giữ Option rồi kéo thì vùng chọn mất ngay khi chuột nhúc nhích. Bấm và cuộn vẫn tới Claude Code; shell, vim, htop như cũ.
- SSH: Ctrl+bấm hoặc ⌘+bấm vào link http, https trong terminal mở link ở trình duyệt, kể cả link dài bị cắt xuống dòng.

### Còn hạn chế
- Các mục trên đã qua bộ kiểm tự động với dịch vụ giả; chưa chạy hết các bài thử trên hệ thật.

## [2.4.8] - 2026-12-24

### Cài đặt
- Máy chạy 2.3.0 trở lên: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Sửa
- Waiting, Git: Merge và Close đi đúng MR của hàng vừa bấm. Hai MR cùng tên repo và cùng số thì màn hiện cả đường repo để phân biệt (AC-773, AC-774).
- Git: hộp Merge ghi rõ tình trạng pipeline khi chưa qua (hỏng, đang chạy, đang chờ, bị bỏ qua, không đọc được). Vẫn merge được nếu GitLab cho (AC-790).
- Git: Jig đọc lại từng MR ngay trước khi merge. Commit hay nhánh đích đã khác lúc bạn xem, hoặc pipeline xấu đi, thì Jig không gửi MR đó cùng các MR còn lại của lô, và nói lý do. Close cũng không đóng MR đã đổi so với hộp đang hiện (AC-787).
- Git: đóng tab hay mất kết nối giữa một lô merge thì các MR chưa gửi được dừng lại. Màn đọc lại GitLab trước khi cho Merge hay Close tiếp (AC-787).
- Waiting: nút Merge khoá thêm khi pipeline bị huỷ, đang chờ bấm tay, có trạng thái Jig không nhận ra, hay Jig không được xem; nút ghi rõ lý do. MR không có pipeline vẫn merge được. Ngay lúc gửi, Jig đọc lại MR: pipeline, commit hay nhánh đích đã khác thì không gửi MR đó, các MR khác trong lô vẫn đi (AC-786).
- Waiting: MR có commit mới thì Jig bỏ ô tích để bạn xem lại. GitLab đang tính lại một MR thì nút Merge khoá tạm và tự mở khi tính xong (AC-786).
- SSH: Upload Files và Upload Folder luôn đưa tệp lên Host đang nhìn lúc thả hay lúc mở bảng chọn; câu báo nêu tên Host (AC-775).
- SSH: không chọn Overwrite thì không tệp nào đang có trên Host bị đổi, kể cả tệp vừa xuất hiện trong lúc tải. Upload Folder bỏ qua tệp trùng và kể tên các tệp đó (AC-776).
- SSH: Delete, Rename, New File, New Folder, Download, Find và các lệnh khác của Explorer luôn chạy trên Host nơi mở menu. Phiên của Host đó đã đóng thì Jig không gửi và nói lý do (AC-789).
- SSH: hộp hỏi khi đóng hay Detach một tab chỉ tác động đúng tệp hay terminal mà nó nêu. Terminal khác của Host đó đang ở cửa sổ riêng thì vẫn chạy tiếp (AC-791).
- SSH: tab đang xem đóng lại thì màn ưu tiên tab cùng Host. Phải sang Host khác thì màn hiện câu báo đang ở Host nào, và cần bấm vào terminal rồi mới gõ được. Nối xong một Host, màn không tự nhảy sang nếu bạn đã chuyển sang tab khác (AC-791).
- Setup: tệp ở Sharing chỉ còn tên secret của các Project đang chọn. Bỏ chọn một Project hay tắt chia sẻ thì tên của nó rời tệp, kể cả khi lần xuất đó không đọc được dữ liệu mới. Còn tệp nào chưa gỡ được thì Setup nêu đường dẫn và có nút Remove the file (AC-777).
- Argo: cửa sổ đăng nhập riêng chỉ nạp công cụ đi kèm Jig, hoặc bản do biến CAU_PLAYWRIGHT chỉ định. Đăng nhập Argo thường không đổi (AC-778).
- Secrets: dán JSON có key mà Jig chưa thấy mã đọc thì Jig hỏi từng key, không tự bỏ. Ma trận env phân biệt «saved, not pushed to AWS» với key đã đẩy. Nhóm «In the secret, not read by code» đổi tên thành «In the secret, Jig does not see the code reading it» (AC-779).
- Secrets: Compare with code nhận thêm key đọc qua bảng tên biến trong Go và tên chọn bằng điều kiện ở web. Key mới nhận mà Jig không chắc có giá trị mặc định thì nằm ở Review (AC-780).

### Còn hạn chế
- Git: merge một lô lớn lâu hơn trước, vì Jig đọc lại từng MR. Quá 40 giây thì Jig không bắt đầu MR mới; các MR chưa gửi vẫn được chọn, bấm Merge lần nữa để đi tiếp (AC-787).
- Waiting: GitLab tính một MR lâu hơn khoảng một phút thì nút Merge có thể mở trễ tới 5 phút; bấm Refresh để đọc ngay. Trong lúc chờ, Jig hỏi GitLab thường hơn trước (AC-786).
- Secrets: Compare with code vẫn có thể sót một kiểu viết mới mà không báo. Trước khi xoá một key ở nhóm «In the secret, Jig does not see the code reading it», hãy tìm tên key đó trong mã (AC-780).
- Các mục trên đã qua bộ kiểm tự động trên Linux và Mac với dịch vụ giả; chưa chạy hết các bài thử trên hệ thật.

## [2.4.7] - 2026-12-23

### Cài đặt
- Máy chạy 2.3.0 trở lên: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Bảo mật
- SSH: Preview Markdown chỉ giữ thẻ, thuộc tính và link trong danh sách cho phép. Bản trước để lọt một số link chạy được mã khi bấm; nên cập nhật nếu hay mở tệp Markdown trên Host dùng chung (AC-769).
  - HTML viết tay trong Markdown mất màu, cỡ ảnh, class và hình SVG nhúng; chữ vẫn còn. Link tới tệp khác trên Host (./khac.md) không còn bấm được.
  - Tệp cố ý phá, hay lặp rất nhiều thẻ lạ, không làm hỏng hay treo Preview.

### Sửa
- Secrets: Compare with code nhận các key mã đọc qua hàm bọc như `co.Co("TÊN", false)`, và qua bí danh `const e = import.meta.env` ở web. Trước đây các key này không hiện, hoặc bị ghi nhầm là «In the secret, not read by code» dù mã đang đọc: hãy so lại trước khi xoá key theo nhóm đó (AC-770, AC-771).
- Secrets: bảng Compare hiện ngay tên các key mã có đọc mà secret chưa có, kể cả key đã có mặc định trong mã (AC-772).

## [2.4.6] - 2026-12-22

### Cài đặt
- Máy chạy 2.3.0 trở lên: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Thêm
- SSH: Upload Folder… trong Explorer (menu chuột phải và ⋯), hoặc kéo thả thư mục từ Finder, tải thư mục lên Host, giữ thư mục con. Thư mục rỗng chỉ lên khi kéo thả (AC-751, AC-752, AC-753, AC-762).
  - Đích đã có thư mục cùng tên: một hộp hỏi cho cả thư mục, chọn Merge and overwrite, Merge, skip existing hay Cancel (AC-754).
  - Mỗi thư mục một hàng tiến độ (số tệp và %) có Cancel. Cancel dừng các tệp còn lại; tệp đã lên vẫn ở trên Host (AC-757).
  - Trần mỗi thư mục: 2000 tệp, 2000 thư mục con, tổng 4 GB; quá trần thì báo ngay và không tải gì (AC-756).
  - Chưa tải được tệp và thư mục có tên bắt đầu bằng dấu chấm (.env, .git…) cùng symlink trên Mac; Jig báo câu này sau mỗi lượt. Chọn qua Upload Folder… một thư mục chỉ có tệp ẩn thì màn không báo gì (AC-761, AC-763).
  - Tên không dùng được, hay symlink trên Host nằm ở chỗ sẽ ghi: Jig từ chối cả thư mục, không ghi xuyên symlink (AC-755).
  - Host PREPROD, PROD: gõ tên env một lần cho cả lượt. Nhật ký ghi một dòng mỗi thư mục, không có nội dung tệp (AC-759, AC-760).
  - Không giữ bit thực thi của tệp trên Mac: script tải lên cần chmod +x lại trên Host.
- SSH: hạn Phiên nhìn thấy được. Hạn mặc định vẫn 4 giờ tính từ lúc mở.
  - Còn dưới 15 phút: hàng tab và cửa sổ tách hiện giờ còn lại kèm nút Extend (AC-764).
  - Phiên tự đóng: màn nói lý do (hết hạn, hay terminal cuối đã thoát) kèm nút Reopen. Khi hết hạn, cửa sổ tách ở lại để hiện lý do. Tự bấm Disconnect hay End on Host thì không báo (AC-765).
  - Hộp Extend hiện giờ kết thúc mới; sớm hơn giờ đang có thì nói rõ và hỏi lại (AC-766).
  - Nhật ký ghi mỗi lần gia hạn, kèm giờ kết thúc cũ và mới (AC-767).

### Sửa
- SSH: sau khi mở lại Jig, giờ còn lại của Phiên đang chạy đúng với hạn thật của Phiên (AC-768).

## [2.4.5] - 2026-12-22

### Cài đặt
- Máy chạy 2.3.0 trở lên: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Sửa
- Waiting: MR vừa merge hay đóng không hiện lại do lượt đọc cũ; Close đọc lại đúng MR đó; Merge hay Close ở màn Git làm Waiting đọc lại GitLab (AC-738, AC-739, AC-750).
- Git: ngăn kéo MR đọc lại khi mở, không hiện bản cũ (AC-748).
- Jenkins: Refresh ngay sau Trigger, Auto-approve, Replay, Restart hay trả lời gate đọc bảng Status mới, không gộp lượt đọc cũ (AC-739, AC-744).
- Jenkins: một job trả 403 không còn tạm ngừng cả cụm khi token vẫn hợp lệ; token nạp trước khi đọc song song; Replay plan lỗi lạ ở một build chỉ hỏng build đó (AC-742, AC-743).
- Argo: Why? đọc lại sau khi đổi token, không giữ kết quả của token cũ (AC-741).
- Secrets: dò profile lỗi lạ chỉ hỏng profile đó; kiểm phiên SSO lỗi không kẹt tới lượt sau; Compare with code báo lỗi đọc được thay «1» (AC-740).
- Nhiều màn chờ cùng một lượt đọc bị lỗi: mỗi màn nhận lỗi riêng, vết lỗi không lẫn nhau (AC-745).
- SSH: terminal (tmux, PTY, ttyd) và các lệnh ssh chạy ngầm (đọc tệp, cây thư mục, chạy lệnh từ xa) không còn mang biến môi trường của app Jig (PYTHONPYCACHEPREFIX, JIG_SO, DEVOPS_TOOL_HOME, JIG_SKILLS); tmux đã chạy từ bản cũ được dọn các biến đó trước khi mở phiên (AC-747).

### Bảo mật
- SECURITY.md ghi rủi ro bytecode Python để ngoài app không được ký (AC-746).

## [2.4.4] - 2026-12-21

### Cài đặt
- Máy chạy 2.3.0 trở lên: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Thay đổi
- Jig gọi Jenkins, GitLab, AWS, Argo CD và Keychain ít lần hơn, đọc song song ở chỗ được phép, nên các màn mở và làm mới nhanh hơn:
  - Jenkins: bảng không còn đọc riêng từng build; Check gate and build plan và Replay plan đọc song song trong một lượt (AC-690, AC-691, AC-692).
  - Waiting on me: Jenkins và GitLab, hai cụm Jenkins đọc song song (AC-506).
  - Git: bảng Open bỏ đọc thảo luận của MR chưa có bình luận; Close chỉ đọc MR đó; ngăn kéo MR đọc một vòng (AC-693, AC-694, AC-695).
  - Secrets: mở màn không hỏi nối tiếp; liệt kê chỉ đọc lại secret đã đổi; dò profile mọi env trong một lần; dry-run Push và kiểm quyền ghi PROD đọc song song; Save and push một field chỉ dry-run secret đó; Compare with code kéo mã song song; xuất DevOps chạy nền sau Fetch, Save, Add missing (AC-516, AC-698..AC-704, AC-715).
  - Argo: Why? đọc bốn phần song song; mở rộng một dòng chỉ đọc phần AWS; đọc lại một dòng chỉ đọc app đó; Compare đọc hai cụm song song; Restart hỏi quyền tối đa một lần (AC-513, AC-514, AC-706, AC-707, AC-708, AC-710).
  - Keychain: trạng thái có/không và hạn của token được nhớ 20 s (không nhớ giá trị token); mỗi tiến trình con đọc mỗi token một lần (AC-502, AC-503, AC-718, AC-719).
  - Sign in AWS nhớ phiên bản AWS CLI; bytecode Python để ngoài app (AC-501, AC-705).

### Sửa
- Dữ liệu đang đọc dở không ghi đè dữ liệu mới sau khi Jig bỏ đệm (đệm có thế hệ) (AC-712, AC-730).
- Git: ngăn kéo MR không hiện lại bản cũ sau khi ghi; Merge từ Waiting đọc đúng MR đó và làm mới màn Git (AC-697, AC-716).
- Waiting: Refresh không bỏ dở các build còn lại của cụm sau lỗi 401/403 (AC-731).
- Secrets: token SSO AWS chỉ làm mới một lần mỗi phiên SSO khi dò profile (AC-732); Refresh đọc lại danh sách thật thay vì gộp vào lượt đang chạy (AC-733).
- Argo: quyền (can-i) và Why? không giữ kết quả của token cũ sau khi đăng nhập lại hay dán token; dán token nonprod ở Setup bỏ đệm quyền (AC-720, AC-734, AC-735).

## [2.4.3] - 2026-12-16

### Cài đặt
- Máy chạy 2.3.0 trở lên: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Thêm
- Frost: bấm xoá tuyết (nút trên thanh điều hướng hay lệnh «Clear settled snow») thì một người lao công cầm chổi đi từ trái sang phải quét tuyết đọng; chỗ tuyết dày quét chậm hơn, cả lượt 3–20 s (AC-679, AC-680).
- SSH: ⌘F tìm chữ trong Preview Markdown của tab tệp — tô mọi chỗ khớp, đếm n/N, Enter/⇧Enter đi tới lui, Esc đóng.
- Bảng lệnh có «Copy Focus Trace»: chép vết focus của các màn để gửi kèm khi báo lỗi mất phím (AC-683).

### Thay đổi
- Jenkins tự đọc lại bảng mỗi 45 s; cột Argo mỗi 30 s và dừng khi màn Jenkins ẩn. Waiting on me tự đọc lại mỗi 45 s (AC-684, AC-685).

### Sửa
- SSH: phím gõ không còn lạc khỏi terminal khi một màn khác đang ẩn tự gọi focus, hay khi cây tệp giành phím (AC-681, AC-682).

## [2.4.2] - 2026-12-16

### Cài đặt
- Máy chạy 2.3.0 trở lên: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Thay đổi
- Waiting › GitLab: chỉ liệt kê MR mình merge được (không draft, có quyền merge); mỗi MR và thanh chọn nhiều chỉ còn Merge, Close.
- Git: bỏ Approve và bộ lọc «Needs my approval»; Close là nút chữ rõ ràng; chọn nhiều có Merge N, Close N; ô tìm ghi rõ lọc được theo branch. Jig không còn approve MR ở bất kỳ màn nào.
- Waiting › Jenkins: Approve đứng trước Reject và có màu xanh lá. Frost: mọi nút Merge màu tím.
- Thanh điều hướng luôn chỉ hiện icon ở mọi theme (bỏ «Rail labels» ở Setup › Appearance); tooltip hiện cạnh thanh, không bị cắt.

### Sửa
- Secrets không còn báo «Sign in again» khi trạng thái AWS vẫn ok: phiên SSO kiểm bằng boto3, đúng công cụ Secrets dùng; Sign in vẫn mở trình duyệt khi phiên SSO đã hết hạn như 2.4.1.
- Jenkins › Build tag: danh sách tag không còn hỏng khi Jenkins PROD trả 403 (chỉ đọc bảng Status của môi trường thấp đầu tiên).
- Jenkins: trigger UAT cho repo web không còn báo thiếu IMAGE_TAG; Jig chỉ gửi tham số mà job khai báo (repo web dùng RC_TAG).
- Jenkins: icon trong thẻ theo dõi lô dưới Latest builds không còn bị phóng to.

## [2.4.1] - 2026-12-15

### Cài đặt
- Máy chạy 2.3.0 hay 2.4.0: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp.

### Thêm
- SSH: đăng nhập GitLab ngay trên tab, không phải gõ `gitlab-login` bằng tay. Mở tab không tự đăng nhập; tab mới dùng lại im lặng đăng nhập còn hạn của tab cùng Host; tab chưa có token hay token đã hết hạn hiện nút «Sign in to GitLab» / «Sign in again». Nút «Open GitLab sign-in» mở trang đăng nhập đã điền sẵn mã, chỉ mở đúng địa chỉ GitLab công ty; tab Claude mở ngay, token vào khi đăng nhập xong; End on Host và đóng tab cuối thu hồi token. Token không ghi xuống đĩa, không lên dòng lệnh (FR-301, AC-641..649, AC-672..675).
- Frost: tuyết đọng ở đáy màn hình (Setup › Appearance › Settled snow, mặc định tắt), bồi dần đúng chỗ bông tuyết rơi chạm, tự ẩn khi có ngăn kéo hay hộp thoại; nút xoá tuyết ngay trên Find (AC-668..671, AC-676..678).

### Sửa
- Secrets › Sign in không còn báo «Signed in» mà không đăng nhập khi phiên SSO AWS đã hết hạn; giờ mở trình duyệt đăng nhập như ở Setup (AC-665).
- Thanh bên và cây Explorer của SSH không còn bị phủ mờ, không bấm được, và phím gõ không còn lạc khỏi terminal khi một màn khác đang ẩn có hộp thoại mở; Esc đóng hộp của màn đang hiện (AC-666).

## [2.4.0] - 2026-12-15

### Cài đặt
- Máy chạy 2.3.0: Jig tự báo bản mới ở mốc kiểm kế tiếp (08:00, 12:00, 17:30), hoặc bấm Jig > Check for Updates… để lên ngay. Máy chạy 2.2.x bấm Check for Updates… một lần. Token, cấu hình và dữ liệu trang giữ nguyên; macOS giữ các quyền đã cấp vì cùng chứng chỉ «Jig Release Signing».

### Thêm
- Theme Storm (Setup › Appearance, thẻ thứ ba «Obsidian rain, distant lightning»): dùng token của Frost, có mưa (mặc định bật) và sét (mặc định tắt), chỉnh «Time between strikes» từ 5 đến 600 giây. Sét giữ giới hạn an toàn WCAG 2.3.1: không quá 3 chớp mỗi giây (AC-653..662).

### Đổi
- Frost: tuyết rơi hiện cả trên terminal SSH, không chặn gõ hay bấm chuột (D-F3).
- Storm: mưa và sét cũng hiện trên terminal SSH như tuyết (AC-663).
- Sét Storm dài hơn và sáng lâu hơn: tia kéo gần hết chiều cao màn hình, mỗi cú sáng khoảng 1 giây (AC-664).

### Sửa
- Setup › Appearance: hàng công tắc Lightning bị ẩn ở mọi theme nên không bật được sét; nay luôn hiện, ở theme khác Storm thì mờ kèm «Storm theme only» (AC-661).

## [2.3.0] - 2026-12-15

### Cài đặt
- Máy chạy 2.2.x: bấm Jig > Check for Updates… một lần để lên 2.3.0 (2.2.x chưa tự kiểm bản mới). Token, cấu hình và dữ liệu trang giữ nguyên. Máy chạy bản cũ hơn 2.2.0 xem mục Cài đặt của [2.2.0].
- Đây là lần cập nhật đầu tiên giữa hai bản cùng chứng chỉ «Jig Release Signing», nên macOS giữ Full Disk Access, Documents và Downloads. Chrome Safe Storage có thể vẫn hỏi «Always Allow».

### Thêm
- Jig tự kiểm bản mới lúc 08:00, 12:00 và 17:30 theo giờ máy; lỡ mốc (máy ngủ, app tắt) thì bù một lần khi mở lại. Có bản mới thì chỉ báo bằng hộp cập nhật chuẩn, không tự tải, không tự cài, và tôn trọng Skip This Version. Bấm Check for Updates… vẫn kiểm ngay như trước. Bản `--fork` không tự kiểm (FR-299, AC-633..638).
- SSH: «Open Claude in Folder (Skip Permissions)…» ở menu cây thư mục và menu chuột phải nút Claude; có hộp cảnh báo trước khi mở tab (FR-300, AC-639, AC-640).
- Theme Frost (#31).
- Jenkins: cột Argo sau build success, cho biết bản đã lên Argo chưa (#30, M-J14).

### Đổi
- Argo và Secrets chỉ đọc các repo đang «Used» của Project (#30).
- Icon trạng thái ở Jenkins và Waiting on me theo Frost: vẽ như ô stepper, cỡ đều; Midnight giữ nguyên (AC-650, AC-651).
- Jenkins: cột Pipeline co theo số stage, không còn đè lên cột Argo và Triggered (AC-652).

## [2.2.2] - 2026-12-14

### Cài đặt
- Máy chạy 2.2.0 hay 2.2.1: bấm Jig > Check for Updates… như thường, cập nhật chạy bình thường; token, cấu hình và dữ liệu trang giữ nguyên. Máy chạy bản cũ hơn xem mục Cài đặt của [2.2.0].
- Từ bản này Jig ký bằng chứng chỉ cố định «Jig Release Signing» (tự ký) thay cho ký ad-hoc.
- Sau khi lên 2.2.2, macOS hỏi lại Full Disk Access (đọc đăng nhập Argo từ Chrome), Documents và Downloads một lần cuối. Cách cấp lại: System Settings › Privacy & Security › Full Disk Access, chọn Jig rồi bấm − để xoá, bấm + thêm lại /Applications/Jig.app, rồi Cmd+Q Jig và mở lại. Từ 2.2.3 trở đi, macOS giữ các quyền này qua mỗi lần cập nhật.
- Chrome Safe Storage có thể vẫn hỏi «Always Allow» sau mỗi bản cập nhật.
- Jig vẫn không notarize: cài dmg lần đầu Gatekeeper vẫn chặn khi mở (Open Anyway ở Privacy & Security, như trước).

### Sửa
- Secrets › Compare with code: Project thêm gồm repo ClassForMe (vd classforme-viper) so đủ các repo ClassForMe, kể cả khi trong Project có repo web; trước đây chỉ so 2 repo web. Không cần Rescan lại.
- Secrets › Fetch all ở SIT, PT, UAT, PREPROD không còn hỏng cả lô khi AWS từ chối đọc một secret: Jig bỏ qua secret đó, ghi các secret đọc được và báo «N skipped».

## [2.2.1] - 2026-12-14

### Cài đặt
- Máy chạy 2.2.0: bấm Jig > Check for Updates… để cập nhật; token, cấu hình và dữ liệu trang giữ nguyên. Máy chạy bản cũ hơn xem mục Cài đặt của [2.2.0].
- Jig vẫn ký ad-hoc, không notarize: sau khi cập nhật, macOS có thể hỏi lại quyền Full Disk Access (đọc đăng nhập Argo từ Chrome) và «Always Allow» cho Chrome Safe Storage. Nếu Argo không đọc được đăng nhập Chrome: mở System Settings › Privacy & Security › Full Disk Access, chọn Jig rồi bấm − để xoá, bấm + thêm lại /Applications/Jig.app, rồi Cmd+Q Jig và mở lại.

### Sửa
- SSH › Upload: tải tệp lên Host không còn bị cầu từ chối (403); Jig gửi đúng Content-Type như các thao tác SSH khác.

## [2.2.0] - 2026-12-14

### Cài đặt
- Máy chạy 2.1.2: bản 2.1.2 chưa có nút Check for Updates…, nên cài 2.2.0 bằng tay một lần (`Jig-2.2.0.jigupdate` qua Install Update from File…, hay `Jig-2.2.0.dmg`). Từ 2.2.0 trở đi bấm Jig > Check for Updates…. Máy chạy 2.1.1 trở về trước cài `Jig-2.2.0.dmg` (khoá ký đổi ở 2.1.2).
- Jig vẫn ký ad-hoc, không notarize: sau khi cài bản mới, macOS có thể hỏi lại quyền Full Disk Access (đọc đăng nhập Argo từ Chrome), Documents, Downloads và «Always Allow» cho Chrome Safe Storage. Token, cấu hình và dữ liệu trang giữ nguyên.

### Thêm
- Jig > Check for Updates…: hỏi GitHub Releases (appcast và zip ký EdDSA) và cài bản mới, giữ dữ liệu. Chỉ hỏi mạng khi bấm; `.jigupdate` vẫn cài được.
- Setup › Connections: hộp «PROD access» ở đầu, cho biết từng nguồn PROD (Jenkins, Argo, AWS, Keycloak) đã sẵn sàng chưa; chỉ báo Connections trên thanh trên ghi «PROD n/m ready», Fix in Setup tới nguồn đầu tiên chưa sẵn sàng.
- Tự về env thấp nhất sau 15 phút không thao tác ở PROD, theo từng cửa sổ; phút cuối có toast Stay on PROD. Bật sẵn; tắt hay đổi 5, 15, 30 phút ở Setup › Security.
- Argo: khối «Other apps» dưới bảng tìm app ngoài Project (gõ từ 3 ký tự), chỉ đọc (log, Why?); nút «Add this repo to Project…» thêm repo của app đó vào Project.
- Màn Git đọc được MR của repo thuộc nhóm GitLab khác khi repo đó đã thêm vào Project.
- Thao tác dài (Find, Rescan, lệnh SSH, gọi HTTP) có chỉ báo đang chạy và Cancel được.
- Sign in AWS dùng PKCE khi AWS CLI từ 2.22, không còn phải chép mã thiết bị; CLI cũ vẫn dùng device code.

### Đổi
- Bỏ phiên PROD («Sign in to PROD», chip PROD, Renew/Sign out of PROD). Ghi lên PROD nay theo quyền của chính token PROD của bạn ở từng nguồn: Jenkins (Trigger, Replay, Rebuild, Helm theo quyền từng job; Waiting on me chỉ chọn được build PROD bạn có quyền duyệt), Argo (Sync, Restart, Delete theo quyền từng app), AWS (Fetch, Push từng secret), Keycloak (API). Nút chưa đủ quyền tắt kèm lý do; chưa kiểm được quyền thì vẫn bấm được, ghi «Permission not checked». Ghi PROD vẫn phải gõ «PROD» (kèm mã ở API).
- Secrets ở PROD: value che mặc định ở Keys, Fill secrets, Compare envs, Add missing fields; Show từng field. Quyền đọc, ghi xét theo từng secret (đọc theo AccessDenied, ghi theo chính sách IAM), nhớ 10 phút.
- Secrets: gỡ đường Fetch cũ; Fetch dùng một lối mới, tệp env tạo lần đầu không còn bị đổi tên thành `.tay-` ở lần Fetch hay Save PROD sau.
- Activity: thao tác PROD bị nguồn từ chối (401, 403, AccessDenied) ghi «Refused» kèm danh tính (user Jenkins, Argo, AWS, Keycloak) và nguồn; CSV thêm cột Identity; token không lọt vào nhật ký.
- Project không còn ô PROD. Sửa Project thì PROD bỏ khỏi danh sách env của Project; tab PROD của từng màn hiện theo URL PROD đã khai ở Setup (Jenkins, Argo, AWS profile PROD), màn API luôn có PROD.
- Mã xác nhận ở Setup dài 1 đến 200 ký tự, bỏ ngưỡng 10 ký tự.
- Nhanh hơn: Secrets đọc song song và dùng bản đệm cũ khi mở; Jenkins đọc các env song song, chỉ tải log build hỏng khi cần; Argo Why? đọc pod song song, log mở không kéo Why?; Git đọc MR qua lô GraphQL, Approve lô song song; đổi Project chỉ nạp lại màn đang hiện; mở app không nạp Secrets, API, Setup tới khi mở; cầu chịu nhiều request đồng thời.
- `build-app.sh --fork`: jig-fork.app đổi bundle id và dịch vụ Keychain từ `vn.classforme.jig.fork` sang `vn.jig.fork`. Token KHÔNG chuyển: người dùng bản fork dán lại token trong Setup của jig-fork (mục Keychain cũ vẫn nằm lại, xoá tay nếu muốn). Cỡ chữ, giao diện, khung cửa sổ, dữ liệu trang (WebKit) của fork về mặc định; macOS hỏi lại quyền Thông báo, Downloads một lần. Dữ liệu ở `~/.config/jig-fork` giữ nguyên. Bản Jig thường giữ `vn.classforme.jig`, không đổi gì.

### Sửa
- Secrets › Compare with code: Project thêm ở Setup có repo Go-ClassForMe so được sau Rescan (trước đây Compare tắt).
- Secrets › Compare with code (chế độ build): chỉ đọc bảng Jenkins của env đang so; token Jenkins PROD trống hay bị từ chối không làm hỏng Compare SIT, UAT….
- Setup › Connections: AWS đã đăng nhập SSO (có refresh token) hiện xanh «Working · SSO signed in», không báo hết phiên khi cache SSO quá hạn mà vẫn dùng được; bỏ «Session ends HH:MM» khi không còn đúng.
- SSH: tệp `.md` mở ở Preview như trước; tab giữ chế độ xem đã chọn.

## [2.1.2] - 2026-12-07

### Đổi
- Khoá ký cập nhật (Sparkle) đã đổi. Máy đang chạy Jig 2.1.1 trở về trước KHÔNG cài được `Jig-2.1.2.jigupdate` (Sparkle từ chối chữ ký): cài `Jig-2.1.2.dmg` bằng tay một lần. Từ 2.1.3, `.jigupdate` cài lại bình thường theo khoá mới.

### Sửa
- Jenkins: tab Status chỉ đọc env đang xem. Jenkins PROD từ chối token (ngoài đợt golive) thì chỉ tab PROD báo lỗi, SIT, PT, UAT, PREPROD vẫn hiện bảng.
- Jenkins, Waiting on me: Jenkins từ chối token (401, 403) thì Jig tạm ngừng hỏi cụm đó 15 phút, giữ nguyên câu lỗi; Refresh kiểm tra lại ngay. Approve, Reject, Trigger không bị chặn.
- Jenkins › Trigger builds: tag chọn sẵn là tag đang chạy trên env nguồn của gate (PT lấy của SIT, PREPROD lấy của UAT, PROD lấy của PREPROD), không còn lúc lấy tag GitLab mới nhất hay sha của SIT, PT. Ghi chú «on …» chỉ nêu env nguồn đó.
- Jenkins › Retrigger Helm: chạy lại bằng Restart from Stage «Helm Deploy» như nút của Jenkins (cùng tham số, cùng script của build gốc), không còn Replay với script tắt các stage trước nên Helm hay hỏng lại.
- Jenkins › Trigger PROD: gate đọc build PREPROD ở Jenkins mà PREPROD dùng (Setup › PREPROD uses), không đọc nhầm ở Jenkins PROD (404); tìm đúng job ở thư mục PROD của Jenkins PROD.
- Sign in to PROD: dùng profile AWS PROD gán cho workspace đang dùng; phiên mở ngay khi AWS và Jenkins PROD xong, Argo PROD đăng nhập tiếp ở nền (trước đây phải chờ tới 5 phút).
- Argo: đọc đủ app (Argo CD 3.4 lọc `fields` làm mất tag, health, revision); tag lấy từ image `repo:tag@sha256:…` là tag, không phải digest.
- Jenkins › Trigger PROD: gate nhận build UNSTABLE trên PREPROD như các env khác (trước đây PROD chỉ nhận SUCCESS).
- Secrets (Project thêm ở Setup): chỉ secret của repo trong Project, không còn secret khác có tag ProvisionedBy của Project (grounding, model-gateway…) ở Keys, Fetch, Compare envs. ClassForMe như cũ.
- Secrets › Compare envs: Add missing fields thêm được vào secret đang rỗng ở env đích; popup không còn đè các hàng lên nhau khi danh sách dài.
- Secrets › Files on Mac: nút Show in Finder ở mỗi tệp.

### Thêm
- Setup › Workspaces › Edit: «Repos in use», bỏ tick repo thì Secrets không đọc repo đó (repo vẫn thuộc Project; Jenkins, Argo, Git như cũ).

## [2.1.1] - 2026-12-03

### Sửa
- SSH: Move to New Window (menu chuột phải tab, ⌘⇧N, Bảng lệnh) mở lại được tab trong cửa sổ riêng; tab đã tách ẩn ở cửa sổ chính tới khi đóng cửa sổ phụ. Ngoài app thì mục mờ kèm lý do.
- SSH: Rename terminal hiện tên trên tab; nhấp đúp tab để đổi tên.
- Test lô Argo không còn chập chờn trên máy chậm (đếm toast mới theo phần tử).

## [2.1.0] - 2026-12-03

### Thêm
- Quy trình GitHub: mẫu issue và PR, CI chạy `make check`, workflow tạo bản nháp Release khi đẩy tag, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`.
- Một workspace là một project: form có link project (Find, Rescan), môi trường có PROD, profile AWS theo env. Tab Workspaces chỉ còn danh sách; quét lại mã và xoá project ở All projects › Edit.
- Find hiện tiến độ thật (số repo, số job theo từng env) và Cancel dừng hết tiến trình con.
- `build-app.sh --fork`: dựng jig-fork.app để nghiệm thu song song, dữ liệu và mục Keychain riêng.

### Đổi
- Secrets: value hiện thẳng ở Keys, Fill secrets, Paste JSON, Set value và Compare envs, không còn Hold to reveal hay Show. PROD vẫn cần Sign in to PROD.
- Secrets: danh sách chỉ ghi tên repo, nút copy chép đường dẫn đầy đủ. Thanh env chỉ có env mà AWS profile đang chọn có secret, chọn sẵn env đầu.
- Compare envs › Add missing fields: hộp rộng, thấy đủ key và value. Value đích điền sẵn, tên env nguồn đổi sang env đích, kể cả field bí mật.
- Find dò job theo quy ước đường trước, đọc cả Jenkins PROD, chạy song song với Code check; bỏ bước Argo vì tab Argo tự đọc.
- Code check chạy nền: chỉ đợi GitLab và Jenkins là lưu được workspace. Quét hỏng hay chưa xong thì Compare with code tự quét lại rồi so.
- Trigger UAT, PREPROD, PROD không còn tự approve: leader có tài khoản Jenkins duyệt. PT, QA, STAGING giữ như cũ.
- Setup › Connections: gõ token thẳng vào ô trên thẻ rồi bấm **Test and save**. Thử được mới lưu, hỏng thì giữ token cũ.

### Sửa
- Sign in to Argo: macOS chặn Jig đọc dữ liệu của Chrome thì Jig báo ngay và mở System Settings để cấp quyền, thay vì chờ 5 phút rồi báo chưa thấy đăng nhập.

## [2.0.3] - 2026-12-02

### Đổi
- Git mở nhanh hơn: vẽ danh sách Open trước, dùng bản đệm cũ rồi làm mới nền, gộp các lượt đọc trùng, chi tiết MR có đệm, Merged/Closed đọc qua GraphQL.
- Jenkins Rebuild giữ parameter của build gốc và cho sửa ngay trong hộp.
- Secrets: hộp Add missing fields hiện thẳng giá trị nguồn để sửa tay.

### Sửa
- Secrets: bấm hàng đầu tiên của hộp Add missing fields không ăn.

## [2.0.2] - 2026-12-02

### Thêm
- Argo chọn nhiều app và chạy theo lô (Sync, Restart pods, Reload secrets); Hard refresh từng app.
- Secrets lọc theo một env, áp cho Secrets, Matrix và Files.
- SSH Ports đủ thông tin; số cổng chuyển tiếp hiện trên tab.

### Đổi
- Jenkins ô tag lấy tag GitLab mới nhất, có mục gõ tay ref khác.
- Setup › Workspaces luôn có hàng PROD ở AWS environment per env.
- Hold to reveal luôn có phản hồi khi đọc secret lỗi.

### Sửa
- Terminal SSH đúng cỡ ngay khi mở.

## [2.0.1] - 2026-12-01

### Sửa
- Bản vá cho 2.0.0, đồng bộ từ `factory-agent` v2 (`f36aa80`).

## [2.0.0] - 2026-12-01

### Thêm
- Giao diện Midnight. Phát hành cùng commit với 2.0.1, không có tag riêng.

[Unreleased]: https://github.com/hphuong219/jig-app/compare/v2.1.1...HEAD
[2.1.1]: https://github.com/hphuong219/jig-app/compare/v2.1.0...v2.1.1
[2.1.0]: https://github.com/hphuong219/jig-app/compare/v2.0.3...v2.1.0
[2.0.3]: https://github.com/hphuong219/jig-app/compare/v2.0.1...v2.0.3
[2.0.2]: https://github.com/hphuong219/jig-app/compare/v2.0.1...v2.0.2
[2.0.1]: https://github.com/hphuong219/jig-app/releases/tag/v2.0.1

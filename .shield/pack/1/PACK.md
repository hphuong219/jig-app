# PACK — vòng 1

> Gói context máy dựng. Chỉ con trỏ, ID, bảng máy sinh, giả thuyết SUY. Không chứa kết luận, không chứa biên lai.
> Biên lai đọc qua `python3 .shield/core/shield.py receipts --unit <ID>`; lệnh đó ghi vết, đọc là nhiễm.
> Đọc PACK này trước, không tự dò lại những gì đã có bảng.

## Con trỏ
- Đơn vị: `.shield/units.toml` · lăng kính: `.shield/lenses.toml` · luật pha: `.shield/rules.toml`
- Khẳng định của vòng: `.shield/claims/1/<lens>.jsonl` · biên lai: `.shield/receipts/1/<lens>.jsonl`
- Overview đầy đủ: `.shield/pack/1/overview.md` và `overview.json`

## Đơn vị trong phạm vi
| ID | Loại | Tiêu đề |
|---|---|---|
| AC-1 | AC | Telex thay chữ bằng insertReplacementText ra đúng dòng terminal |
| AC-2 | AC | insertText tới terminal đúng một lần |
| AC-3 | AC | Phím 229 không tới xterm |
| AC-4 | AC | Phím điều khiển xoá ngữ cảnh ô nhập, phím bổ trợ thì không |
| AC-5 | AC | Focus khung terminal chuyển xuống ô nhập |
| AD-1 | AD | Cầu và mọi ttyd chỉ nghe loopback |
| AD-2 | AD | App nạp script bộ gõ vào mọi frame và bản dựng có chép tệp |
| AD-3 | AD | Bản phát hành không có móc test |
| AC-6 | AC | Bấm đúp không vượt được bước xác nhận |
| AC-7 | AC | Host bấm sau cùng là Host được chọn |
| AC-9 | AC | Không báo xung đột với chính bản đã ghi |
| AC-10 | AC | Tệp bị xoá báo đúng lý do và cứu được chữ |
| AC-11 | AC | Terminal ghi dấu đứt khi mất kết nối |
| AC-12 | AC | Xung đột cho xem khác biệt |
| AC-17 | AC | Lỗi không hiện chuỗi thô của ssh hoặc sh |
| AC-18 | AC | Tín hiệu đứt ssh không cắt ngang lúc chép tệp |
| AC-19 | AC | Hai tên Host cùng máy không dùng chung kết nối |
| AC-20 | AC | Phím của app bắt được ở mọi frame, kể cả chuỗi Cmd+K Cmd+S |
| AC-21 | AC | Phím của máy xa không bị app giữ |
| AC-23 | AC | Giữ Shift gõ chữ qua bộ gõ: chữ đầu vẫn tới terminal, đúng một lần |
| AC-38 | AC | Chữ tạm của Telex ra terminal ngay từng chữ, đúng một lần, huỷ thì xoá sạch |
| AC-24 | AC | Mở nhanh tệp: danh sách có trần, hết giờ thì báo và giữ phần đã có |
| AC-25 | AC | Tìm trên Host dừng khi xong, khi hết giờ và khi huỷ, không để lại tiến trình |
| AC-27 | AC | Tab terminal: tối đa 6, đóng một tab không kéo tab khác, mỗi tab một dấu đứt |
| AC-28 | AC | Đọc thư mục của tab terminal không gõ gì vào terminal, không ghi gì lên Host |
| AC-29 | AC | Đổi mốc tự tắt chỉ áp dụng cho Phiên đang chạy |
| AC-30 | AC | Dán đường dẫn tệp vào ô đường dẫn thì mở tệp |
| AC-26 | AC | Lấy đường dẫn tệp bằng chuột phải và Option+Cmd+C |
| AC-31 | AC | Tab tệp đang chọn luôn nằm trong tầm nhìn |
| AC-32 | AC | Giao diện toàn tiếng Anh |
| AC-33 | AC | Cuộn terminal một dòng mỗi nhịp, thanh cuộn mảnh và chỉ hiện khi rê chuột |
| AC-34 | AC | Xem trước tệp HTML mặc định không chạy script và không tải gì từ ngoài |
| AC-35 | AC | Chạy JS trong xem trước HTML do người dùng bật, script không với tới Jig, cầu ha |
| AC-36 | AC | Xem trước HTML đọc cả tệp lớn, nhúng JS, CSS, ảnh, font trỏ từ trang, cả ảnh tro |
| AC-37 | AC | Cập nhật từ tệp .jigupdate nhận tay: đúng chữ ký thì cài và tự mở lại, sai thì g |
| AC-50 | AC | Bấm lại Host đang chọn rồi gõ ngay, chữ tới terminal của Host đó |
| AC-51 | AC | Chữ gõ ngay sau khi bấm Host tới đúng Host đó, đủ từ ký tự đầu, không rơi vào Ho |
| AC-52 | AC | Hai tên Host khác nhau không bao giờ chung Phiên tmux, Phiên mở từ bản cũ vẫn nố |
| AC-47 | AC | Cmd+S từ terminal lưu Tab tệp đang mở, trong Tab tệp vẫn do trình soạn lưu |
| AC-48 | AC | Đọc thư mục của tab terminal theo lúc ssh của tab đó mở, không theo số tab, nên  |
| AC-49 | AC | Mốc tự tắt nằm trong tmux server: tới mốc thì Phiên tắt dù Jig và cầu đã thoát,  |
| AC-39 | AC | Tạo tệp, tạo thư mục trên Host không ghi đè tên đã có, lỗi quyền báo câu dễ đọc |
| AC-40 | AC | Đổi tên không ghi đè trên cả GNU và BSD, Tab tệp đi theo tên mới mà không mất ch |
| AC-41 | AC | Xoá phải xác nhận theo FR-21, chỉ xoá đúng thứ đã xác nhận, từ chối gốc, thư mục |
| AC-42 | AC | Tên có dấu cách, gạch đầu, chữ Việt, dấu nháy, xuống dòng chạy đúng và không chè |
| AC-43 | AC | Cây tệp mở và gập tại chỗ, tải lười từng cấp, phím trái phải như VS Code |
| AC-44 | AC | Làm mới giữ trạng thái mở; Copy Path, tải về, tải lên ở cấp sâu đúng đường dẫn đ |
| AC-45 | AC | Cmd+P và Cmd+Shift+F tìm trong gốc của cây, cả cây không vượt SSH_TOI_DA_TEP hàn |
| AC-46 | AC | Kéo tệp từ Finder thả vào Cây tệp tải lên đúng thư mục dưới con trỏ, qua luồng c |
| AC-56 | AC | Token và component là một nguồn cho mọi trang: không có màu rời, đủ tương phản ở |
| AC-57 | AC | Khung gọn theo FR-2: thanh icon, tab terminal chung thanh, thanh công cụ tệp rút |
| AC-58 | AC | Terminal theo theme của app, đổi theme hệ thống thì đổi theo và không mất Phiên, |
| AC-53 | AC | Script trong xem trước HTML không giành được phím của khung khác, kể cả trang đa |
| AC-54 | AC | Xem trước HTML không nhúng tệp qua symlink ra ngoài cây thư mục của trang, chỉ đ |
| AC-55 | AC | Trên WKWebView, xem trước HTML không tạo được request tới cầu hay dải ttyd, khôn |
| AC-59 | AC | Giữ Option rồi bấm trong terminal không gửi phím mũi tên vào shell, Option+kéo v |
| AC-60 | AC | Máy mới dùng thư mục của app và skill đóng trong app, máy có folder cũ giữ nguyê |
| AC-61 | AC | Máy mới không gặp hướng dẫn tiếng Việt cho agent, profile rác, lệnh trỏ tới thư  |
| AC-62 | AC | Lưu token trong app thay đúng một dòng, siết 600, value không ra phản hồi và nhậ |
| AC-63 | AC | Đặt mã xác nhận trong app, đổi mã phải qua mã cũ và cùng khoá sai 5 lần |
| AC-64 | AC | ~/.aws/config chỉ nối thêm, profile chỉ từ account và role AWS trả về |
| AC-65 | AC | Dán token Argo phải được Argo xác nhận mới lưu, không có Chrome thì dùng trình d |
| AC-66 | AC | Setup là một màn của app, Jenkins và Secret báo phần còn thiếu |
| AC-67 | AC | Project là dữ liệu, ClassForMe giữ đúng đường cũ, đổi project dọn kế hoạch, đang |
| AC-68 | AC | Dò từ link GitLab chỉ đề xuất kèm bằng chứng, đường job lấy từ cầu, AWS phải có  |
| AC-69 | AC | Duyệt build env cao hơn SIT tại trang Status: từng build, đúng mã, gate còn đạt  |
| AC-70 | AC | Pick repo sau lượt quét cho project đang dùng, kể cả ClassForMe, repo mới không  |
| AC-71 | AC | Đổi project ngay ở tab Jenkins và Secrets, các tab khác đi theo, đang chạy việc  |
| AC-72 | AC | Danh sách MR đang mở của cả nhóm GitLab của project, gồm repo không có job Jenki |
| AC-73 | AC | Approve từng MR bằng mã xác nhận, đúng commit đã xem, chỉ approve |
| AC-74 | AC | Tab Argo chỉ đọc theo project: health, sync, tag đang chạy theo repo và env |
| AC-75 | AC | Duyệt nhiều build và MR: tick từng mục, gõ mã một lần, mỗi mục kiểm riêng |
| AC-76 | AC | Đăng nhập Argo qua /auth/login của Argo trong cửa sổ của Jig, không cần địa chỉ  |
| AC-77 | AC | Mở terminal tại thư mục từ Cây tệp |
| AC-78 | AC | Cmd+Shift+R tìm thư mục theo tên và mở tại chỗ trong Cây tệp |
| AC-79 | AC | Reveal in Files theo chỗ đang đứng: tệp đang xem hoặc thư mục của terminal |
| AC-80 | AC | Đăng nhập Argo bằng hồ sơ Chrome máy đang chọn, không mở hồ sơ mới |
| AC-81 | AC | Ports: local hoặc remote forward theo số cổng, đi nhờ kết nối chính của Phiên, c |
| AC-82 | AC | Đặt lại mã xác nhận khi quên, qua Touch ID hoặc mật khẩu máy |
| AC-83 | AC | Reconnect mở lại mỗi tab terminal ở thư mục đã làm việc |
| AC-84 | AC | Shift+Enter trong terminal xuống dòng, không gửi lệnh |
| AC-85 | AC | Cmd+C trong terminal chép chữ vừa kéo chọn |
| AC-86 | AC | Bản xuất cho trang DevOps tắt mặc định, bật trong Setup cho đúng Project đã chọn |
| AC-87 | AC | Dữ liệu chỉ của Project đang chọn; lỗi không đệm; đăng nhập Argo xong đọc mới |
| AC-88 | AC | Không đọc được thì nói không đọc được, không hiện 0 hay rỗng |
| AC-89 | AC | Thông báo nói đúng nguyên nhân; lệnh ghi hết giờ là Không rõ kết quả |
| AC-90 | AC | Tab History có Nhật ký thao tác của mọi Đường ghi, lọc và xuất được |
| AC-91 | AC | Hỏi trước khi đổi Project làm mất việc dở; Remove nói rõ phần xoá và phần giữ |
| AC-92 | AC | Mọi lời gọi Jenkins và GitLab dùng đúng repo của Project đang chọn |
| AC-93 | AC | Mở lại không gian lần trước: tab đúng thư mục, tệp, cây, tunnel |
| AC-94 | AC | Tunnel lưu sẵn tự mở mỗi lần Host kết nối |
| AC-95 | AC | Lệnh lưu sẵn của từng Host, chèn vào terminal mà không chạy |
| AC-96 | AC | Bảng Ports thấy cổng đang nghe trên Host, forward bằng một lần bấm, cổng Mac bận |
| AC-97 | AC | Secrets tìm được repo: bảng Fetch, Compare with code, Push to AWS và Fill secret |
| AC-98 | AC | Theo dõi build vừa trigger, xem vì sao build hỏng, thông báo Mac khi build xong |
| AC-99 | AC | Skill đọc trạng thái và stage của một build, chỉ đọc |
| AC-101 | AC | Công cụ API: request lưu sẵn theo env, biến và secret không ra trang, request gh |
| AC-102 | AC | API nhập collection và environment của Postman, mỗi request chạy được một luồng: |
| AC-103 | AC | Bộ collection CFM đóng gói cùng Jig: query đọc của bff-portal và bff-marketplace |
| AC-104 | AC | So secret giữa hai env theo từng field mà không hiện value: thiếu, rỗng một bên, |
| AC-105 | AC | Fill secrets liệt kê mọi field mã đọc (cả field có mặc định trong mã), gắn nhãn  |
| AC-106 | AC | Fill secrets đóng mở được từng thẻ repo, có Collapse all và Expand all, nhớ lựa  |
| AC-107 | AC | Gate Jenkins nhận build SUCCESS hoặc UNSTABLE ở env nguồn để trigger hay approve |
| AC-108 | AC | Dán ảnh trong terminal SSH: clipboard chỉ có ảnh thì Jig ghi ảnh lên Host (thư m |
| AC-109 | AC | Đổi tên tab terminal: bấm đúp tên tab hoặc lệnh Rename Terminal, Enter lưu, Esc  |
| AC-110 | AC | Nút Merge ở tab Merge requests: người dùng bấm, từng MR một, gõ tên nhánh đích v |
| AC-111 | AC | Compare environments: thêm vào env đích các field env kia có mà đích chưa có, từ |
| AC-112 | AC | Merge nhiều MR: người dùng tick các MR merge được rồi bấm Merge selected, gõ các |
| AC-113 | AC | Tự nối lại: tab đứt thì Jig tự chạy lại khi Mac có đường tới Host, thử giãn dần  |
| AC-114 | AC | Giữ chương trình chạy trên Host: Host có tmux thì mỗi tab chạy trong một phiên t |
| AC-115 | AC | FR-70: HTML, CSS, JS của màn SSH nằm ở ssh/trang.html, ssh/trang.css, ssh/trang. |
| AC-116 | AC | FR-61: hệ token và component mới theo prototype.html: chữ thân 14px, mọi chữ khá |
| AC-117 | AC | FR-63: thanh Phiên ghi bằng chữ Connecting, Connected, Reconnecting (n of 8) hay |
| AC-118 | AC | FR-64: nút Session ▾ mở menu (role menu, mũi tên lên xuống, Esc đóng và trả con  |
| AC-120 | AC | Chuột giữa (auxclick, button 1) lên tab tệp hay tab terminal, ở bất kỳ vùng nào  |
| AC-119 | AC | Open Claude here: hàng thư mục trong Cây tệp có nút ✻ (vùng bấm 28px, hiện khi r |
| AC-121 | AC | FR-62: thanh bên là bộ chọn Host trên cùng (tên, chấm trạng thái, địa chỉ, ▾; bấ |
| AC-122 | AC | FR-65 cách A: Tab tệp ở trên, panel terminal ở dưới, không còn tab mang tên Host |
| AC-123 | AC | FR-67: Ports là tab trong panel (sau + và một vạch) hay một tab trên hàng tệp ở  |
| AC-124 | AC | FR-68: màn rỗng của SSH có tiêu đề Open a Host, câu Terminals keep running on Ho |
| AC-125 | AC | FR-66: đứt kết nối khi đang xem Tab tệp hay terminal thì trong ≤ 3 s có dải ngay |
| AC-126 | AC | FR-69: Get from Host khi có thay đổi chưa lưu và Overwrite khi xung đột mở hộp t |
| AC-127 | AC | Bấm Sign in to Argo trong app Mac luôn có phản hồi: app báo cầu đang chờ (tab Ch |
| AC-128 | AC | Tách devops_cau.py thành gói cau/ không đổi hành vi (ADR-2): mọi định nghĩa của  |
| AC-130 | AC | Gõ tiếng Việt bằng bộ gõ ngoài (EVKey, OpenKey, GoTiengViet, UniKey Mac) trong t |
| AC-129 | AC | Frontend màn SSH tách module, định dạng tự động, test theo hành vi (ADR-5, FR-72 |
| AC-140 | AC | Trạng thái Phiên đẩy bằng SSE /ssh/su-kien (FR-75, ADR-4): mỗi sự kiện là ảnh đủ |
| AC-180 | AC | Open Sessions có nút × Disconnect cho từng Phiên đang kết nối (FR-62, góp ý 17/1 |
| AC-150 | AC | Màn SSH một hàng, dồn chỗ cho vùng làm việc: bỏ hàng thanh Phiên #dau; cụm Phiên |
| AC-160 | AC | Màn SSH khớp prototype.html (FR-61, FR-62, FR-65, FR-67, FR-68), đo trên DOM đã  |
| AC-170 | AC | Cấu hình theo máy (FR-83): một bộ dò chung do_may.py tìm tmux, ttyd, ssh, aws, b |
| AC-131 | AC | Cầu mở PTY và WebSocket /ssh/pty sau cờ CAU_TERM=pty, mặc định vẫn ttyd (ADR-1,  |
| AC-132 | AC | Trang SSH ở cờ CAU_TERM=pty: khung terminal là Terminal của xterm.js trong tài l |
| AC-133 | AC | Bộ gõ gắn theo từng Terminal (ADR-1, FR-74): app/terminal_ime.js có JigIme.gan(t |
| AC-171 | AC | Địa chỉ của tổ chức ở Setup (FR-84): mục Organization có Jenkins URL, GitLab URL |
| AC-181 | AC | Go to Folder của Explorer có Tab gợi ý thư mục (FR-85, Phương yêu cầu 18/11): Ta |
| AC-151 | AC | FR-65b: bỏ hàng đường dẫn 34 px của Tab tệp. Hàng công cụ của tệp đang xem (cỡ t |
| AC-152 | AC | FR-65b: bố cục panel chỉ có một terminal và tab Ports không mở thì panel không c |
| AC-182 | AC | FR-86: nút Claude (✻, j-nut 28 px, màu theo token) thay nút Commands #t-lenh tro |
| AC-183 | AC | FR-87: thư mục Explorer nhớ theo từng Host ở localStorage jig-cay ({Host: đường  |
| AC-188 | AC | Xem trước Markdown giãn hết bề ngang vùng xem (FR-91, Phương báo 18/11): moCss() |
| AC-185 | AC | Terminal PTY là mặc định (FR-89, Phương chốt 18/11): CAU_TERM không đặt, rỗng ha |
| AC-184 | AC | Gõ mã xác nhận một lần trong phiên (FR-88, Phương yêu cầu 18/11): gõ đúng mã ở m |
| AC-186 | AC | Tab terminal ra cửa sổ riêng (FR-90, Phương chốt 18/11, chỉ đường pty): chuột ph |
| AC-187 | AC | Kéo tab terminal thả ra ngoài cửa sổ thì tách như AC-186 (FR-90): dragend có dro |
| AC-189 | AC | Nút đỏ và ⌘W ở cửa sổ phụ đóng tab terminal (FR-90 sửa, Phương 18/11: «Tắt termi |
| AC-190 | AC | Field mã đọc không có mặc định mà tệp secret chưa có hay rỗng thì báo phải điền  |
| AC-191 | AC | Terminal pty không còn thanh đen dày ở đáy (FR-93, Phương 18/11 «sao lại có than |
| AC-192 | AC | Terminal pty tính độ rộng ô theo Unicode 11 (FR-94, Phương 18/11 «lỗi khi có bản |
| AC-193 | AC | Gõ khi đang cuộn và chỉ báo vị trí cuộn (FR-95, Phương 18/11 «có, sửa cả hai tro |
| P-J-RSYNC-1 | P | rsync -a sang Mac thiếu --force: thư mục đích đã thành symlink ở nguồn thì rsync |
| P-FIT-J-DO | P | đơn vị AC/AD phải có phép đo thật: receipt_cmd trỏ tệp test có thật và tệp đó ch |
| P-FIT-J-JS | P | JS trong chuỗi Python và trong trang HTML phải qua node --check: make check chỉ  |
| P-JG-HAI-1 | P | xác nhận bấm lần hai tự viết, không qua haiLan: bấm đúp lọt bước hỏi |
| P-JG-AWAIT-1 | P | gán Host đang chọn sau await mà không kiểm lượt: chữ gõ rơi vào Host khác |

## Chỉ mục catalog
| ID | Tên | Mức | Chế độ |
|---|---|---|---|
| IB-1 | OnConflict DoNothing trên bảng inbox — dedup check-then-act, nuốt xung đột | nang | block |
| QUERY-ERR-1 | useQuery bóc kết quả mà không lấy error: BFF lỗi thành màn trống hoặc số 0 | vua | warn |
| IB-3 | consumer Kafka `continue` sau lỗi HandleEvent — FetchMessage đọc thông điệp kế, commit sau nhảy qua | nang | block |
| ERR-1 | nuốt lỗi: `err == nil {` không nhánh else, `_ = c.Bind`, `_ = err` | vua | block |
| PAGE-1 | ORDER BY thiếu tie-breaker unique khi có LIMIT/OFFSET — lặp hoặc mất bản ghi | nang | block |
| STR-1 | chuỗi tiếng Việt literal trong adapter/http đi thẳng vào response | nhe | warn |
| JSONB-1 | so sánh JSONB bằng chuỗi thô — `string(a) != string(b)` để quyết 'đã đổi' | nang | warn |
| MUT-ERR-1 | useMutation gọi ngoài mọi đường lỗi — mutation hỏng thành «im lặng thành công» | vua | warn |
| CAP-1 | đếm trên danh sách đã bị limit hằng số cắt, trình bày như tổng | nang | warn |
| LOCK-1 | khoá rộng như khoá bảng: LOCK TABLE · advisory khoá hằng · advisory chỉ theo kênh | nang | warn |
| LOCK-2 | quét hàng đợi/relay outbox không claim (thiếu FOR UPDATE SKIP LOCKED hoặc lease) | nang | warn |
| OCC-1 | sentinel version=0 tắt khoá lạc quan — thiếu version là ghi đè vô điều kiện | nang | warn |
| OCC-2 | tăng version nhưng WHERE không so version / không khoá / không so phiên bản nguồn trong SQL | vua | warn |
| MIG-1 | CREATE INDEX trên bảng đã có không CONCURRENTLY (hoặc CONCURRENTLY thiếu +goose NO TRANSACTION) | nang | warn |
| MIG-2 | thêm FK/CHECK/UNIQUE/NOT NULL trên bảng đã có mà kiểm cả bảng dưới khoá (thiếu NOT VALID / USING INDEX) | nang | warn |
| MIG-3 | migration chạm bảng đã có không đặt lock_timeout | vua | warn |
| MIG-4 | backfill dữ liệu (UPDATE/DELETE/INSERT…SELECT) trên bảng đã có ngay trong migration | vua | warn |
| IB-4 | vòng thử lại lưu DLQ/inbox không lối thoát cho lỗi tất định — một thông điệp chặn cả partition | nang | warn |
| IB-5 | thân Kafka thô `msg.Value` vào bản ghi DB không chuẩn hoá nil — tombstone/value rỗng thành NULL (23502) | nang | warn |

## Giả thuyết chờ bắn (SUY)
_(chưa có)_

## Đang mở (OPEN.md, chụp trước compact)
_(trống)_

## File đã chạm trong vòng (TOUCHED.md)
_(trống)_

## Bảng máy sinh (overview.md)
# Overview máy sinh — vòng 1

> Sinh bởi `overview.py`, gốc `/home/lab-cfm/projects/phuonglh/factory-agent-jig-ui/cfm-devops-console`. Chỉ bảng dữ kiện, không kết luận. Đơn vị nháp ở `units.draft.toml` **chưa dùng được** cho tới khi điền `receipt_cmd` và `falsifier`.

## Module
| Tên | Nhóm | Ngôn ngữ | Đường dẫn |
|---|---|---|---|
| fa-ssh-cm | other | ts | ssh_cm |

## Đồ thị import Go
_(trống)_

Vi phạm boundary import boundary: **0**

## Route HTTP
_(trống)_

## Root field GraphQL
_(trống)_

## Event
_(trống)_

Event không có consumer: không

## Bảng và ràng buộc
_(trống)_

## Biến env code đọc
_(trống)_

## File song sinh (tỉ lệ dòng giống ≥ 0.9)
_(trống)_

## Mật độ test theo module
_(trống)_

## Đơn vị nháp
_(trống)_

# Brief lăng kính phủ `trinh-duyet` — vòng 1

Agent: `shield-hunter-acceptance` · nguồn thô khai: trinh-duyet · phủ loại: AC, AD

**Đọc `.shield/pack/1/PACK.md` trước, không tự dò lại** những gì đã có bảng ở đó. Biên lai của đơn vị khác đọc qua `python3 .shield/core/shield.py receipts --unit <ID>`; lệnh đó ghi vết và làm bạn không còn độc lập với biên lai đã đọc, chỉ dùng khi thật cần.

Bạn ở đợt GHI. Mọi dữ liệu tạo ra phải mang tiền tố namespace `trinh-duyet-hunter`. Không UPDATE/DELETE tay. Không chạy song song với lăng kính ghi khác.

## Đơn vị bạn PHẢI phủ 100%

Mỗi đơn vị dưới đây phải có ít nhất một dòng khẳng định trong `.shield/claims/1/trinh-duyet.jsonl`, kể cả khi sạch (verdict `GIU` kèm `loc` hoặc `reproduce`). Không chạy được vì hạ tầng thì `CHUA_RO` kèm `chuaro_reason` trỏ tới log máy, không viết văn xuôi.

| ID | Loại | Tiêu đề | Lệnh tạo biên lai đã khai |
|---|---|---|---|
| AC-1 | AC | Telex thay chữ bằng insertReplacementText ra đúng dòng terminal | node --test --test-name-pattern='^AC-1 ' tests/terminal_ime.test.cjs |
| AC-2 | AC | insertText tới terminal đúng một lần | node --test --test-name-pattern='^AC-2 ' tests/terminal_ime.test.cjs |
| AC-3 | AC | Phím 229 không tới xterm | node --test --test-name-pattern='^AC-3 ' tests/terminal_ime.test.cjs |
| AC-4 | AC | Phím điều khiển xoá ngữ cảnh ô nhập, phím bổ trợ thì không | node --test --test-name-pattern='^AC-4 ' tests/terminal_ime.test.cjs |
| AC-5 | AC | Focus khung terminal chuyển xuống ô nhập | node --test --test-name-pattern='^AC-5 ' tests/terminal_ime.test.cjs |
| AD-1 | AD | Cầu và mọi ttyd chỉ nghe loopback | python3 tests/bat_bien.py AD-1 |
| AD-2 | AD | App nạp script bộ gõ vào mọi frame và bản dựng có chép tệp | python3 tests/bat_bien.py AD-2 |
| AD-3 | AD | Bản phát hành không có móc test | python3 tests/bat_bien.py AD-3 |
| AC-6 | AC | Bấm đúp không vượt được bước xác nhận | node --test --test-name-pattern='^AC-6 ' tests/ssh_trang.test.cjs |
| AC-7 | AC | Host bấm sau cùng là Host được chọn | node --test --test-name-pattern='^AC-7 ' tests/ssh_trang.test.cjs |
| AC-9 | AC | Không báo xung đột với chính bản đã ghi | python3 tests/ssh_luu.py AC-9 |
| AC-10 | AC | Tệp bị xoá báo đúng lý do và cứu được chữ | python3 tests/ssh_luu.py AC-10 |
| AC-11 | AC | Terminal ghi dấu đứt khi mất kết nối | python3 tests/ssh_luu.py AC-11 && node --test --test-name-pattern='^AC-11 ' tests/ssh_hanh_vi.test.cjs |
| AC-12 | AC | Xung đột cho xem khác biệt | node --test --test-name-pattern='^AC-12 ' tests/ssh_trang.test.cjs && node --test --test-name-pattern='^AC-12 ' tests/ssh_hanh_vi.test.cjs |
| AC-17 | AC | Lỗi không hiện chuỗi thô của ssh hoặc sh | python3 tests/ssh_luu.py AC-17 |
| AC-18 | AC | Tín hiệu đứt ssh không cắt ngang lúc chép tệp | python3 tests/ssh_luu.py AC-18 |
| AC-19 | AC | Hai tên Host cùng máy không dùng chung kết nối | python3 tests/ssh_luu.py AC-19 |
| AC-20 | AC | Phím của app bắt được ở mọi frame, kể cả chuỗi Cmd+K Cmd+S | node --test --test-name-pattern='^AC-20 ' tests/phim.test.cjs |
| AC-21 | AC | Phím của máy xa không bị app giữ | node --test --test-name-pattern='^AC-21 ' tests/phim.test.cjs |
| AC-23 | AC | Giữ Shift gõ chữ qua bộ gõ: chữ đầu vẫn tới terminal, đúng một lần | node --test --test-name-pattern='^AC-23 ' tests/terminal_ime.test.cjs |
| AC-38 | AC | Chữ tạm của Telex ra terminal ngay từng chữ, đúng một lần, huỷ thì xoá | node --test --test-name-pattern='^AC-38 ' tests/terminal_ime.test.cjs |
| AC-24 | AC | Mở nhanh tệp: danh sách có trần, hết giờ thì báo và giữ phần đã có | python3 tests/ssh_luu.py AC-24 |
| AC-25 | AC | Tìm trên Host dừng khi xong, khi hết giờ và khi huỷ, không để lại tiến | python3 tests/ssh_luu.py AC-25 |
| AC-27 | AC | Tab terminal: tối đa 6, đóng một tab không kéo tab khác, mỗi tab một d | python3 tests/ssh_luu.py AC-27 |
| AC-28 | AC | Đọc thư mục của tab terminal không gõ gì vào terminal, không ghi gì lê | python3 tests/ssh_luu.py AC-28 |
| AC-29 | AC | Đổi mốc tự tắt chỉ áp dụng cho Phiên đang chạy | python3 tests/ssh_luu.py AC-29 |
| AC-30 | AC | Dán đường dẫn tệp vào ô đường dẫn thì mở tệp | python3 tests/ssh_luu.py AC-30 |
| AC-26 | AC | Lấy đường dẫn tệp bằng chuột phải và Option+Cmd+C | node --test --test-name-pattern='cmd\+alt\+c' tests/phim.test.cjs |
| AC-31 | AC | Tab tệp đang chọn luôn nằm trong tầm nhìn | node --test --test-name-pattern='^AC-31 ' tests/ssh_hanh_vi.test.cjs |
| AC-32 | AC | Giao diện toàn tiếng Anh | python3 tests/ssh_luu.py AC-32 |
| AC-33 | AC | Cuộn terminal một dòng mỗi nhịp, thanh cuộn mảnh và chỉ hiện khi rê ch | python3 tests/ssh_luu.py AC-33 && node --test --test-name-pattern='^AC-33 ' tests/ssh_hanh_vi.test.cjs |
| AC-34 | AC | Xem trước tệp HTML mặc định không chạy script và không tải gì từ ngoài | python3 tests/ssh_luu.py AC-34 && node --test --test-name-pattern='^AC-34 ' tests/ssh_hanh_vi.test.cjs |
| AC-35 | AC | Chạy JS trong xem trước HTML do người dùng bật, script không với tới J | python3 tests/ssh_luu.py AC-35 && node --test --test-name-pattern='^AC-35 ' tests/ssh_hanh_vi.test.cjs |
| AC-36 | AC | Xem trước HTML đọc cả tệp lớn, nhúng JS, CSS, ảnh, font trỏ từ trang,  | python3 tests/ssh_luu.py AC-36 && node --test --test-name-pattern='^AC-36 ' tests/ssh_hanh_vi.test.cjs |
| AC-37 | AC | Cập nhật từ tệp .jigupdate nhận tay: đúng chữ ký thì cài và tự mở lại, | python3 tests/bat_bien.py AC-37 |
| AC-50 | AC | Bấm lại Host đang chọn rồi gõ ngay, chữ tới terminal của Host đó | node --test --test-name-pattern='^AC-50 ' tests/ssh_trang.test.cjs |
| AC-51 | AC | Chữ gõ ngay sau khi bấm Host tới đúng Host đó, đủ từ ký tự đầu, không  | python3 tests/ssh_luu.py AC-51 && node --test --test-name-pattern='^AC-51 ' tests/ssh_trang.test.cjs tests/phim.test.cjs |
| AC-52 | AC | Hai tên Host khác nhau không bao giờ chung Phiên tmux, Phiên mở từ bản | python3 tests/ssh_luu.py AC-52 |
| AC-47 | AC | Cmd+S từ terminal lưu Tab tệp đang mở, trong Tab tệp vẫn do trình soạn | node --test --test-name-pattern='^AC-47 ' tests/phim.test.cjs |
| AC-48 | AC | Đọc thư mục của tab terminal theo lúc ssh của tab đó mở, không theo số | python3 tests/ssh_luu.py AC-48 |
| AC-49 | AC | Mốc tự tắt nằm trong tmux server: tới mốc thì Phiên tắt dù Jig và cầu  | python3 tests/ssh_luu.py AC-49 |
| AC-39 | AC | Tạo tệp, tạo thư mục trên Host không ghi đè tên đã có, lỗi quyền báo c | python3 tests/ssh_cay.py AC-39 |
| AC-40 | AC | Đổi tên không ghi đè trên cả GNU và BSD, Tab tệp đi theo tên mới mà kh | python3 tests/ssh_cay.py AC-40 |
| AC-41 | AC | Xoá phải xác nhận theo FR-21, chỉ xoá đúng thứ đã xác nhận, từ chối gố | python3 tests/ssh_cay.py AC-41 |
| AC-42 | AC | Tên có dấu cách, gạch đầu, chữ Việt, dấu nháy, xuống dòng chạy đúng và | python3 tests/ssh_cay.py AC-42 |
| AC-43 | AC | Cây tệp mở và gập tại chỗ, tải lười từng cấp, phím trái phải như VS Co | node --test --test-name-pattern='^AC-43 ' tests/cay.test.cjs |
| AC-44 | AC | Làm mới giữ trạng thái mở; Copy Path, tải về, tải lên ở cấp sâu đúng đ | node --test --test-name-pattern='^AC-44 ' tests/cay.test.cjs |
| AC-45 | AC | Cmd+P và Cmd+Shift+F tìm trong gốc của cây, cả cây không vượt SSH_TOI_ | python3 tests/ssh_cay.py AC-45 |
| AC-46 | AC | Kéo tệp từ Finder thả vào Cây tệp tải lên đúng thư mục dưới con trỏ, q | node --test --test-name-pattern='^AC-46 ' tests/cay.test.cjs |
| AC-56 | AC | Token và component là một nguồn cho mọi trang: không có màu rời, đủ tư | python3 tests/ui_kiem.py AC-56 |
| AC-57 | AC | Khung gọn theo FR-2: thanh icon, tab terminal chung thanh, thanh công  | python3 tests/ui_kiem.py AC-57 |
| AC-58 | AC | Terminal theo theme của app, đổi theme hệ thống thì đổi theo và không  | python3 tests/ui_kiem.py AC-58 |
| AC-53 | AC | Script trong xem trước HTML không giành được phím của khung khác, kể c | node --test --test-name-pattern='^AC-53 ' tests/phim.test.cjs && python3 tests/ssh_luu.py AC-53 && node --test --test-name-pattern='^AC-53 ' tests/ssh_hanh_vi.test.cjs |
| AC-54 | AC | Xem trước HTML không nhúng tệp qua symlink ra ngoài cây thư mục của tr | python3 tests/ssh_luu.py AC-54 |
| AC-55 | AC | Trên WKWebView, xem trước HTML không tạo được request tới cầu hay dải  | python3 tests/ssh_luu.py AC-55 |
| AC-59 | AC | Giữ Option rồi bấm trong terminal không gửi phím mũi tên vào shell, Op | python3 tests/ssh_luu.py AC-59 |
| AC-60 | AC | Máy mới dùng thư mục của app và skill đóng trong app, máy có folder cũ | python3 tests/cai_dat.py AC-60 |
| AC-61 | AC | Máy mới không gặp hướng dẫn tiếng Việt cho agent, profile rác, lệnh tr | python3 tests/cai_dat.py AC-61 |
| AC-62 | AC | Lưu token trong app thay đúng một dòng, siết 600, value không ra phản  | python3 tests/cai_dat.py AC-62 |
| AC-63 | AC | Đặt mã xác nhận trong app, đổi mã phải qua mã cũ và cùng khoá sai 5 lầ | python3 tests/cai_dat.py AC-63 |
| AC-64 | AC | ~/.aws/config chỉ nối thêm, profile chỉ từ account và role AWS trả về | python3 tests/cai_dat.py AC-64 |
| AC-65 | AC | Dán token Argo phải được Argo xác nhận mới lưu, không có Chrome thì dù | python3 tests/cai_dat.py AC-65 |
| AC-66 | AC | Setup là một màn của app, Jenkins và Secret báo phần còn thiếu | python3 tests/cai_dat.py AC-66 |
| AC-67 | AC | Project là dữ liệu, ClassForMe giữ đúng đường cũ, đổi project dọn kế h | python3 tests/cai_dat.py AC-67 |
| AC-68 | AC | Dò từ link GitLab chỉ đề xuất kèm bằng chứng, đường job lấy từ cầu, AW | python3 tests/cai_dat.py AC-68 |
| AC-69 | AC | Duyệt build env cao hơn SIT tại trang Status: từng build, đúng mã, gat | python3 tests/cai_dat.py AC-69 |
| AC-70 | AC | Pick repo sau lượt quét cho project đang dùng, kể cả ClassForMe, repo  | python3 tests/cai_dat.py AC-70 |
| AC-71 | AC | Đổi project ngay ở tab Jenkins và Secrets, các tab khác đi theo, đang  | python3 tests/cai_dat.py AC-71 |
| AC-72 | AC | Danh sách MR đang mở của cả nhóm GitLab của project, gồm repo không có | python3 tests/cai_dat.py AC-72 |
| AC-73 | AC | Approve từng MR bằng mã xác nhận, đúng commit đã xem, chỉ approve | python3 tests/cai_dat.py AC-73 |
| AC-74 | AC | Tab Argo chỉ đọc theo project: health, sync, tag đang chạy theo repo v | python3 tests/cai_dat.py AC-74 |
| AC-75 | AC | Duyệt nhiều build và MR: tick từng mục, gõ mã một lần, mỗi mục kiểm ri | python3 tests/cai_dat.py AC-75 |
| AC-76 | AC | Đăng nhập Argo qua /auth/login của Argo trong cửa sổ của Jig, không cầ | python3 tests/cai_dat.py AC-76 |
| AC-77 | AC | Mở terminal tại thư mục từ Cây tệp | python3 tests/ssh_luu.py AC-77 |
| AC-78 | AC | Cmd+Shift+R tìm thư mục theo tên và mở tại chỗ trong Cây tệp | python3 tests/ssh_luu.py AC-78 |
| AC-79 | AC | Reveal in Files theo chỗ đang đứng: tệp đang xem hoặc thư mục của term | node --test --test-name-pattern=AC-79 tests/ssh_trang.test.cjs |
| AC-80 | AC | Đăng nhập Argo bằng hồ sơ Chrome máy đang chọn, không mở hồ sơ mới | python3 tests/cai_dat.py AC-80 |
| AC-81 | AC | Ports: local hoặc remote forward theo số cổng, đi nhờ kết nối chính củ | python3 tests/ssh_luu.py AC-81 |
| AC-82 | AC | Đặt lại mã xác nhận khi quên, qua Touch ID hoặc mật khẩu máy | python3 tests/cai_dat.py AC-82 |
| AC-83 | AC | Reconnect mở lại mỗi tab terminal ở thư mục đã làm việc | python3 tests/ssh_luu.py AC-83 |
| AC-84 | AC | Shift+Enter trong terminal xuống dòng, không gửi lệnh | node --test --test-name-pattern=AC-84 tests/terminal_ime.test.cjs |
| AC-85 | AC | Cmd+C trong terminal chép chữ vừa kéo chọn | python3 tests/ssh_luu.py AC-85 |
| AC-86 | AC | Bản xuất cho trang DevOps tắt mặc định, bật trong Setup cho đúng Proje | python3 tests/cai_dat.py AC-86 |
| AC-87 | AC | Dữ liệu chỉ của Project đang chọn; lỗi không đệm; đăng nhập Argo xong  | python3 tests/cai_dat.py AC-87 |
| AC-88 | AC | Không đọc được thì nói không đọc được, không hiện 0 hay rỗng | python3 tests/cai_dat.py AC-88 |
| AC-89 | AC | Thông báo nói đúng nguyên nhân; lệnh ghi hết giờ là Không rõ kết quả | python3 tests/cai_dat.py AC-89 |
| AC-90 | AC | Tab History có Nhật ký thao tác của mọi Đường ghi, lọc và xuất được | python3 tests/cai_dat.py AC-90 |
| AC-91 | AC | Hỏi trước khi đổi Project làm mất việc dở; Remove nói rõ phần xoá và p | python3 tests/cai_dat.py AC-91 |
| AC-92 | AC | Mọi lời gọi Jenkins và GitLab dùng đúng repo của Project đang chọn | python3 tests/cai_dat.py AC-92 |
| AC-93 | AC | Mở lại không gian lần trước: tab đúng thư mục, tệp, cây, tunnel | python3 tests/ssh_luu.py AC-93 && node --test --test-name-pattern='^AC-93 ' tests/ssh_hanh_vi.test.cjs |
| AC-94 | AC | Tunnel lưu sẵn tự mở mỗi lần Host kết nối | python3 tests/ssh_luu.py AC-94 && node --test --test-name-pattern='^AC-94 ' tests/ssh_hanh_vi.test.cjs |
| AC-95 | AC | Lệnh lưu sẵn của từng Host, chèn vào terminal mà không chạy | python3 tests/ssh_luu.py AC-95 && node --test --test-name-pattern='^AC-95 ' tests/ssh_hanh_vi.test.cjs |
| AC-96 | AC | Bảng Ports thấy cổng đang nghe trên Host, forward bằng một lần bấm, cổ | python3 tests/ssh_luu.py AC-96 && node --test --test-name-pattern='^AC-96 ' tests/ssh_hanh_vi.test.cjs |
| AC-97 | AC | Secrets tìm được repo: bảng Fetch, Compare with code, Push to AWS và F | python3 -c "import devops_cau as C; t=C.TRANG_SM; assert all(i in t for i in ('id=\"bang-tim\"','id=\"dc-tim\"','id=\"dy-tim\"','Search repos or fields','Hidden rows keep their tick')); print('ok AC-97')" |
| AC-98 | AC | Theo dõi build vừa trigger, xem vì sao build hỏng, thông báo Mac khi b | python3 tests/cai_dat.py AC-98 |
| AC-99 | AC | Skill đọc trạng thái và stage của một build, chỉ đọc | python3 tests/cai_dat.py AC-99 |
| AC-101 | AC | Công cụ API: request lưu sẵn theo env, biến và secret không ra trang,  | python3 tests/cong_cu_moi.py AC-101 |
| AC-102 | AC | API nhập collection và environment của Postman, mỗi request chạy được  | python3 tests/cong_cu_moi.py AC-102 |
| AC-103 | AC | Bộ collection CFM đóng gói cùng Jig: query đọc của bff-portal và bff-m | python3 tests/cong_cu_moi.py AC-103 |
| AC-104 | AC | So secret giữa hai env theo từng field mà không hiện value: thiếu, rỗn | python3 tests/cai_dat.py AC-104 |
| AC-105 | AC | Fill secrets liệt kê mọi field mã đọc (cả field có mặc định trong mã), | python3 tests/cai_dat.py AC-105 |
| AC-106 | AC | Fill secrets đóng mở được từng thẻ repo, có Collapse all và Expand all | python3 tests/cai_dat.py AC-106 |
| AC-107 | AC | Gate Jenkins nhận build SUCCESS hoặc UNSTABLE ở env nguồn để trigger h | python3 tests/cai_dat.py AC-107 |
| AC-108 | AC | Dán ảnh trong terminal SSH: clipboard chỉ có ảnh thì Jig ghi ảnh lên H | node --test tests/phim.test.cjs |
| AC-109 | AC | Đổi tên tab terminal: bấm đúp tên tab hoặc lệnh Rename Terminal, Enter | python3 tests/ssh_luu.py |
| AC-110 | AC | Nút Merge ở tab Merge requests: người dùng bấm, từng MR một, gõ tên nh | python3 tests/cai_dat.py AC-110 |
| AC-111 | AC | Compare environments: thêm vào env đích các field env kia có mà đích c | python3 tests/cai_dat.py AC-111 |
| AC-112 | AC | Merge nhiều MR: người dùng tick các MR merge được rồi bấm Merge select | python3 tests/cai_dat.py AC-112 |
| AC-113 | AC | Tự nối lại: tab đứt thì Jig tự chạy lại khi Mac có đường tới Host, thử | python3 tests/ssh_luu.py AC-113 && node --test --test-name-pattern='^AC-113 ' tests/ssh_hanh_vi.test.cjs |
| AC-114 | AC | Giữ chương trình chạy trên Host: Host có tmux thì mỗi tab chạy trong m | python3 tests/ssh_giu.py AC-114 && node --test --test-name-pattern='^AC-114 ' tests/ssh_hanh_vi.test.cjs |
| AC-115 | AC | FR-70: HTML, CSS, JS của màn SSH nằm ở ssh/trang.html, ssh/trang.css,  | python3 tests/ui_kiem.py AC-115 |
| AC-116 | AC | FR-61: hệ token và component mới theo prototype.html: chữ thân 14px, m | python3 tests/ui_kiem.py AC-116 AC-56 |
| AC-117 | AC | FR-63: thanh Phiên ghi bằng chữ Connecting, Connected, Reconnecting (n | python3 tests/ssh_giu.py AC-117 && node --test --test-name-pattern='^AC-117 ' tests/ssh_trang.test.cjs |
| AC-118 | AC | FR-64: nút Session ▾ mở menu (role menu, mũi tên lên xuống, Esc đóng v | node --test --test-name-pattern='^AC-118 ' tests/ssh_trang.test.cjs tests/bang_lenh.test.cjs && python3 tests/ui_kiem.py AC-118 |
| AC-120 | AC | Chuột giữa (auxclick, button 1) lên tab tệp hay tab terminal, ở bất kỳ | node --test --test-name-pattern='^AC-120 ' tests/ssh_trang.test.cjs |
| AC-119 | AC | Open Claude here: hàng thư mục trong Cây tệp có nút ✻ (vùng bấm 28px,  | python3 tests/ssh_giu.py AC-119 && node --test --test-name-pattern='^AC-119 ' tests/cay.test.cjs |
| AC-121 | AC | FR-62: thanh bên là bộ chọn Host trên cùng (tên, chấm trạng thái, địa  | node --test --test-name-pattern='^AC-121 ' tests/ssh_trang.test.cjs && python3 tests/ui_kiem.py AC-121 |
| AC-122 | AC | FR-65 cách A: Tab tệp ở trên, panel terminal ở dưới, không còn tab man | node --test --test-name-pattern='^AC-122 ' tests/ssh_trang.test.cjs && python3 tests/ui_kiem.py AC-122 |
| AC-123 | AC | FR-67: Ports là tab trong panel (sau + và một vạch) hay một tab trên h | node --test --test-name-pattern='^AC-123 ' tests/ssh_trang.test.cjs |
| AC-124 | AC | FR-68: màn rỗng của SSH có tiêu đề Open a Host, câu Terminals keep run | node --test --test-name-pattern='^AC-124 ' tests/ssh_trang.test.cjs |
| AC-125 | AC | FR-66: đứt kết nối khi đang xem Tab tệp hay terminal thì trong ≤ 3 s c | node --test --test-name-pattern='^AC-125 ' tests/ssh_trang.test.cjs |
| AC-126 | AC | FR-69: Get from Host khi có thay đổi chưa lưu và Overwrite khi xung độ | node --test --test-name-pattern='^AC-126 ' tests/ssh_trang.test.cjs |
| AC-127 | AC | Bấm Sign in to Argo trong app Mac luôn có phản hồi: app báo cầu đang c | python3 tests/cai_dat.py AC-127 && node --test --test-name-pattern='^AC-127 ' tests/argo_trang.test.cjs |
| AC-128 | AC | Tách devops_cau.py thành gói cau/ không đổi hành vi (ADR-2): mọi định  | python3 tests/tai_moc.py AC-128 63b1244 sh -c 'python3 tests/tach_cau.py && python3 tests/bat_bien.py AC-128' |
| AC-130 | AC | Gõ tiếng Việt bằng bộ gõ ngoài (EVKey, OpenKey, GoTiengViet, UniKey Ma | node --test --test-name-pattern='^AC-130 ' tests/terminal_ime.test.cjs |
| AC-129 | AC | Frontend màn SSH tách module, định dạng tự động, test theo hành vi (AD | python3 tests/tai_moc.py AC-129 63b1244 python3 tests/tach_fe.py |
| AC-140 | AC | Trạng thái Phiên đẩy bằng SSE /ssh/su-kien (FR-75, ADR-4): mỗi sự kiện | python3 tests/ssh_su_kien.py AC-140 && node --test --test-name-pattern='^AC-(140|7) ' tests/ssh_hanh_vi.test.cjs |
| AC-180 | AC | Open Sessions có nút × Disconnect cho từng Phiên đang kết nối (FR-62,  | node --test --test-name-pattern='^AC-180 ' tests/ssh_hanh_vi.test.cjs |
| AC-150 | AC | Màn SSH một hàng, dồn chỗ cho vùng làm việc: bỏ hàng thanh Phiên #dau; | node --test --test-name-pattern='^AC-150 ' tests/ssh_hanh_vi.test.cjs tests/ssh_trang.test.cjs |
| AC-160 | AC | Màn SSH khớp prototype.html (FR-61, FR-62, FR-65, FR-67, FR-68), đo tr | node --test --test-name-pattern='^AC-160 ' tests/ssh_trang.test.cjs |
| AC-170 | AC | Cấu hình theo máy (FR-83): một bộ dò chung do_may.py tìm tmux, ttyd, s | python3 tests/do_may.py AC-170 && node --test --test-name-pattern='^AC-170 ' tests/cong_cu_trang.test.cjs |
| AC-131 | AC | Cầu mở PTY và WebSocket /ssh/pty sau cờ CAU_TERM=pty, mặc định vẫn tty | python3 tests/pty_cau.py |
| AC-132 | AC | Trang SSH ở cờ CAU_TERM=pty: khung terminal là Terminal của xterm.js t | node --test tests/pty_trang.test.cjs |
| AC-133 | AC | Bộ gõ gắn theo từng Terminal (ADR-1, FR-74): app/terminal_ime.js có Ji | node --test tests/terminal_ime.test.cjs |
| AC-171 | AC | Địa chỉ của tổ chức ở Setup (FR-84): mục Organization có Jenkins URL,  | python3 tests/to_chuc.py AC-171 && node --test --test-name-pattern='^AC-171 ' tests/to_chuc_trang.test.cjs |
| AC-181 | AC | Go to Folder của Explorer có Tab gợi ý thư mục (FR-85, Phương yêu cầu  | node --test --test-name-pattern='^AC-181 ' tests/tab_goi_y.test.cjs |
| AC-151 | AC | FR-65b: bỏ hàng đường dẫn 34 px của Tab tệp. Hàng công cụ của tệp đang | node --test --test-name-pattern='^AC-151 ' tests/ssh_hanh_vi.test.cjs |
| AC-152 | AC | FR-65b: bố cục panel chỉ có một terminal và tab Ports không mở thì pan | node --test --test-name-pattern='^AC-152 ' tests/ssh_hanh_vi.test.cjs |
| AC-182 | AC | FR-86: nút Claude (✻, j-nut 28 px, màu theo token) thay nút Commands # | node --test --test-name-pattern='^AC-182 ' tests/ssh_hanh_vi.test.cjs tests/ssh_trang.test.cjs && python3 tests/ssh_giu.py |
| AC-183 | AC | FR-87: thư mục Explorer nhớ theo từng Host ở localStorage jig-cay ({Ho | node --test --test-name-pattern='^AC-183 ' tests/ssh_hanh_vi.test.cjs |
| AC-188 | AC | Xem trước Markdown giãn hết bề ngang vùng xem (FR-91, Phương báo 18/11 | node --test --test-name-pattern='^AC-188 ' tests/ssh_hanh_vi.test.cjs |
| AC-185 | AC | Terminal PTY là mặc định (FR-89, Phương chốt 18/11): CAU_TERM không đặ | python3 tests/pty_mac_dinh.py AC-185 && node --test --test-name-pattern='^AC-185 ' tests/cong_cu_trang.test.cjs tests/pty_trang.test.cjs |
| AC-184 | AC | Gõ mã xác nhận một lần trong phiên (FR-88, Phương yêu cầu 18/11): gõ đ | python3 tests/ma_nho.py AC-184 && node --test --test-name-pattern='^AC-184 ' tests/ma_nho_trang.test.cjs |
| AC-186 | AC | Tab terminal ra cửa sổ riêng (FR-90, Phương chốt 18/11, chỉ đường pty) | node --test --test-name-pattern='^AC-186 ' tests/cua_so_tach.test.cjs tests/phim.test.cjs && python3 tests/pty_cau.py |
| AC-187 | AC | Kéo tab terminal thả ra ngoài cửa sổ thì tách như AC-186 (FR-90): drag | node --test --test-name-pattern='^AC-187 ' tests/cua_so_tach.test.cjs |
| AC-189 | AC | Nút đỏ và ⌘W ở cửa sổ phụ đóng tab terminal (FR-90 sửa, Phương 18/11:  | python3 tests/ssh_giu.py && node --test --test-name-pattern='^AC-189 ' tests/cua_so_tach.test.cjs |
| AC-190 | AC | Field mã đọc không có mặc định mà tệp secret chưa có hay rỗng thì báo  | python3 tests/sm_dien.py AC-190 && node --test --test-name-pattern='^AC-190 ' tests/secret_trang.test.cjs |
| AC-191 | AC | Terminal pty không còn thanh đen dày ở đáy (FR-93, Phương 18/11 «sao l | node --test --test-name-pattern='^AC-191 ' tests/xterm_cuon.test.cjs |
| AC-192 | AC | Terminal pty tính độ rộng ô theo Unicode 11 (FR-94, Phương 18/11 «lỗi  | node --test --test-name-pattern='^AC-192 ' tests/pty_trang.test.cjs |
| AC-193 | AC | Gõ khi đang cuộn và chỉ báo vị trí cuộn (FR-95, Phương 18/11 «có, sửa  | python3 tests/ssh_go_lai.py && node --test tests/cuon_nhan.test.cjs |


## Cách nộp

Bạn chỉ nộp **khẳng định**, không tự ghi biên lai. Mỗi khẳng định một dòng JSON:

```bash
python3 .shield/core/shield.py claim add --lens trinh-duyet --json '{"unit": "AD-7 | X-san.<tên-mới>", "claim": "một câu tả cái bạn THẤY", "kind": "DO|DOC|SUY", "invariant": "một câu tả cái PHẢI ĐÚNG — bắt buộc với đơn vị mới X-san; reproduce thoát 1 khi nó bị phá", "verdict": "CHỈ với DOC: GIU|BAC|CHUA_RO — DO KHÔNG có trường này, máy suy từ mã thoát", "lens": "trinh-duyet", "reproduce": "lệnh shell chạy từ gốc dự án (bắt buộc với DO, DOC): 0 = bất biến giữ · 1 = bị phá · 3 = không đo được", "loc": "path:line (DOC)", "quote": "chuỗi phải có trong đoạn (DOC)", "evidence": "đường dẫn ảnh/log (DO)", "pham_vi": {"da_soi": 1, "tong": 1, "cach": "lệnh đếm hoặc loc — BẮT BUỘC khi DOC kết luận GIU"}, "by": "agent:shield-hunter-acceptance@r1-<n>", "snapshot": "<sha>", "falsifier_tried": "một câu (AD, L)", "chuaro_reason": "đường dẫn log máy (chỉ DOC CHUA_RO; DO thì máy tự trỏ)"}'
```

Luật nhãn: **`DO` KHÔNG có trường `verdict` — bạn không đặt tên cho kết quả, máy đặt.** `reproduce` phải khẳng định BẤT BIẾN của đơn vị: exit 0 = bất biến giữ, exit 1 = bất biến bị phá, **exit 3 (hay bất kỳ mã nào khác 0/1) = KHÔNG ĐO ĐƯỢC**; `receipt mint` chạy lại lệnh rồi ghi GIU/BAC/CHUA_RO theo đúng mã ấy. Nộp kèm `verdict` cho `DO` là bị từ chối. Vòng 7 đo được nhãn ngược theo cả hai chiều — lỗi thật nộp «GIU» vì «tôi thấy đúng là nó hỏng», giả thuyết tấn công bị bác nộp «BAC» vì «giả thuyết tôi sai» — nên ô ấy bị bỏ. Tìm ra lỗi thì: đặt `unit` mới `X-san.<tên>`, viết `invariant` là câu PHẢI ĐÚNG, và viết `reproduce` thoát 1 khi câu ấy bị phá. Săn mà thấy sạch cũng thế: `reproduce` thoát 0 khi bất biến giữ. Dùng nó: lệnh `curl` mất kết nối, thiếu biến môi trường, thiếu gói — những thứ ấy thoát 1 theo mặc định, mà 1 nghĩa là «bất biến bị vi phạm». Kiểm tiền đề trước rồi `exit 3` nếu không đủ điều kiện đo. `DOC` là đọc mã hoặc schema, bắt buộc `loc` và `quote`. `SUY` là suy luận, không đếm vào trạng thái, panel chuyển sang giả thuyết chờ lăng kính động bắn. Không có bằng chứng thật thì không được `GIU`.

Luật `pham_vi` — **«sạch» phải đếm được**: mọi `GIU` mà `kind` KHÔNG phải `DO` bắt buộc kèm `"pham_vi": {"da_soi": N, "tong": M, "cach": "<lệnh hoặc loc>"}`. Soi một chỗ thì khai `1/1` kèm chính `loc`. **`N < M` là lấy mẫu ⇒ KHÔNG được `GIU`**, phải là `CHUA_RO`. `shield claim add` từ chối cả tệp nếu thiếu. Lý do: nộp một `loc` rồi viết câu phủ cả kho thì `1/1` tự tố cáo; và không đếm nổi `tong` nghĩa là chưa biết mình đang nói về cái gì.

**Không Write/Edit thẳng vào `.shield/claims/1/trinh-duyet.jsonl`.** Nhiều agent có thể cùng phủ một lăng kính; ghi thẳng là ĐÈ chứ không NỐI, và phần của agent khác mất im lặng. Vòng 7 mất 153 dòng của ba lát đã chạy xong vì đúng một lượt ghi thẳng. Viết tệp jsonl của bạn ở thư mục tạm rồi nộp bằng `claim add --file`. Hook chặn, và đó là cố ý.

## Kết thúc

Xong thì ghi `.shield/pack/1/briefs/trinh-duyet.run.json` với `{"tool_calls": <số>, "duration_ms": <số>}` nếu biết, rồi dừng. Không hỏi ai.

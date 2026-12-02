# Feedback thử theo persona, 20–23/11/2026

## Điểm «muốn dùng tiếp ngày mai»
| Vòng | Thử trên | P-DEV | P-LEAD | P-OPS |
|---|---|---|---|---|
| 1 | prototype v1 (cả app) | chưa hỏi điểm | chưa hỏi điểm | chưa hỏi điểm |
| 2 | prototype v3 (cả app, SSH nhiều Host) | 7 | 6 | 7 |
| 3 | prototype v5–v6 (chỉ Secrets) | 7 | 3 | 5 |
| SSH thật | Jig 1.14.4 trên cầu thử | 7 | 6 | 4 (phần phím ⌘ là do môi trường thử) |
| 4 | prototype v11 (SSH viết lại, ma trận 5 trạng thái, phiên PROD, yêu cầu PROD) | **8** | 6 | **7** |
| 5 | prototype v15 (Select all, địa chỉ PROD riêng, sửa v12–v14) | 7 | 5 | 7 |
| 6 | prototype v19, **một ngày trọn vẹn** | 7 | 7 | 7 |

Điểm thấp nhất (P-LEAD 3/10 ở vòng 3) đến từ hai lỗi của prototype đã sửa ở v7–v8: vai chỉ đọc vẫn ghi được, và hai tab nói ngược nhau.

# Vòng 1

Ba agent đóng ba vai và dùng prototype qua Chrome thật (Playwright), chỉ dựa vào giao diện, không đọc mã hay PRD. Thẻ vai và giao thức nằm ở `agents/`. Mỗi phát hiện ghi cách xử lý: **đã sửa ở prototype v2**, **vào PRD** (§3b của `../prd-jig-de-xuat-2026-11-20/prd.md`), hoặc **câu hỏi**.

## Một câu của từng vai
- **P-DEV (Minh):** «Tôi sẽ dùng hằng ngày. Chỉ 10 lần bấm là thấy key nào thiếu ở env nào, có file:dòng và MR của tôi. Nhưng tôi chưa chắc service đã nhận key, và không đọc được vì sao build đỏ.»
- **P-LEAD (Lan):** «Sẽ thử để duyệt buổi sáng. Màn chờ rõ, PROD chặn đúng chỗ. Nhưng Builds nói PROD chạy v1.14.0, còn hộp duyệt nói v2.3.0. Một lần số sai là tôi về Jenkins.»
- **P-OPS (Phương):** «Chưa dùng bằng phím được. Mở hộp thoại là focus rơi về đầu trang, một lần duyệt PROD tốn khoảng 60 phím thay vì khoảng 10.»

**Đo:** P-DEV mất 10 lần bấm và 4 ô gõ từ lúc mở app tới bảng Config đầu tiên. Thước đo của FR-109 đặt ra là ≤ 3 ô; con số 4 là vì phải gõ mã xác nhận hai lần, tức đã vượt.

## Phát hiện và cách xử lý

| # | Vai | Mức | Phát hiện | Xử lý |
|---|---|---|---|---|
| 1 | OPS | chặn | Hộp thoại không nhận focus; Tab chạy ra sau lớp phủ; Enter trúng rail làm đóng hộp mà không báo | **Đã sửa:** focus vào ô *Type PROD* hoặc nút chính, giữ Tab trong hộp, Esc trả focus về nút đã mở hộp. **Vào PRD:** FR-57 |
| 2 | OPS | chặn | Sau mỗi thao tác, focus rơi về đầu trang | **Đã sửa:** focus chuyển sang bước kế tiếp (ô → nút sửa, Push → Trigger). **Vào PRD:** FR-57 |
| 3 | LEAD | chặn | Builds và hộp duyệt báo hai bản đang chạy khác nhau | **Đã sửa:** thêm cột *Running now* cùng nguồn với hộp duyệt. **Vào PRD:** luật một nguồn cho tag đang chạy (FR-53) |
| 4 | LEAD | chặn | Waiting báo GitLab 401, Setup vẫn ghi «✓ Ready» | **Đã sửa:** Setup hiện lỗi thật; nút *Fix GitLab in Setup* mở đúng ô. **Vào PRD:** FR-104, FR-110 |
| 5 | DEV | chặn | Build đỏ không xem được lý do. Ask Claude «mở trên SSH» mà vai Developer không có SSH | **Đã sửa:** *FAILURE · see why* hiện stage và log cuối, có *Open in Jenkins* và *Ask Claude*. Ask Claude mở thật sang SSH (vì SSH đã có cho mọi vai). **Vào PRD:** FR-111 mới |
| 6 | LEAD | khó chịu | Mục mình không có quyền duyệt vẫn nằm trong «Everything you can approve» | **Đã sửa:** đánh dấu sẵn *Not yours to approve*, ô chọn bị khoá. Riêng DevOps (admin Jenkins) không bị chặn. **Vào PRD:** FR-50 |
| 7 | LEAD | khó chịu | Tự duyệt build do chính mình khởi chạy lên PROD mà không có cảnh báo | **Đã sửa:** cảnh báo *You started this build*, Activity ghi là tự duyệt. **Vào PRD:** FR-101. **Câu hỏi:** Q-P5 có chặn hẳn không |
| 8 | LEAD | khó chịu | Bật PROD phải sang Setup, rồi không có đường quay về hộp duyệt | **Đã sửa:** nút *Turn on PROD approvals for this Mac* ngay trong hộp, bấm xong vẫn ở lại hộp |
| 9 | LEAD | khó chịu | Activity không có tên người; hộp MR không ghi ai đã duyệt | **Đã sửa:** Activity có tên người, hộp MR có *Approved by…* và *Open in GitLab*. **Vào PRD:** FR-106 |
| 10 | DEV | khó chịu | Sau trigger không biết service đã nhận key chưa | **Đã sửa:** ô ghi *key added · deploy to load*, rồi đổi thành *loaded since #820*. Builds hiện #820 và giờ deploy. **Vào PRD:** FR-103 |
| 11 | DEV, OPS | khó chịu | Touch ID là một bước bấm riêng; DevOps phải xác nhận mỗi lần ghi | **Đã sửa:** Touch ID hỏi khi bấm nút chính; xác nhận được nhớ 4 giờ theo FR-88 (PROD vẫn gõ PROD). **Vào PRD:** FR-102 |
| 12 | DEV | khó chịu | PROD: «off in Setup» nghe như ai cũng tự bật được; Ignore vẫn bấm được trên lỗi must-fix ở PROD | **Đã sửa:** *Only DevOps writes to PROD from Jig* kèm *Copy request for DevOps*; ẩn Ignore ở chỗ đó. **Vào PRD:** FR-103 |
| 13 | DEV | nhỏ | Ignore áp cho env nào? Tên tệp `.jig/luat.json` là chữ Việt trong giao diện Anh | **Đã sửa:** *Ignore on SIT only…*, tệp đổi thành `.jig/ignore.json`, ô ghi *· 1 ignored*. **Vào PRD:** FR-98 |
| 14 | DEV | nhỏ | Thanh env ở màn Config gây rối, vì bảng đã hiện đủ env | **Đã sửa:** bỏ thanh env ở Config. **Vào PRD:** FR-101 |
| 15 | OPS | khó chịu | Bảng lệnh: gõ «prod» thì PREPROD đứng đầu; không tìm được theo tên service | **Đã sửa:** khớp nguyên từ xếp trước; có *Builds › identity*, *Config › …*. **Vào PRD:** FR-55 |
| 16 | OPS | khó chịu | Danh sách Waiting không đi được bằng phím; ⌘↵ không chạy; ⌘K ⌘S hỏng; không thấy phím ⌘⇧P ở đâu | **Đã sửa:** ↑/↓, Enter mở, Space chọn, ⌘↵ duyệt; ⌘/ và ⌘K ⌘S mở bảng phím; ⌘⇧P in dưới nút Find. **Vào PRD:** FR-55, FR-60 |
| 17 | OPS | khó chịu | Duyệt mục EduAI thì app đổi ngầm sang project EduAI | **Đã sửa:** không đổi project |
| 18 | OPS | nhỏ | Tự về env thấp sau 15 phút làm phiền DevOps | **Đã sửa:** thành ô tick, tắt sẵn cho DevOps. **Vào PRD:** FR-101 |
| 19 | OPS | nhỏ | Viền focus mờ trên dải PROD ở theme tối | **Đã sửa:** viền trắng, dày hơn trong hộp thoại |
| 20 | DEV | nhỏ | Ô token bị xoá sau lỗi 401; không rõ mã xác nhận là tự đặt; không có link tới trang token | **Đã sửa:** giữ chuỗi đã dán; câu *Choose your own code…*; link *Open … token page* |
| 21 | LEAD | nhỏ | «1 commits», «on on this Mac», hai mốc giờ đọc mâu thuẫn | **Đã sửa:** sửa chữ; mốc giờ ghi theo từng nguồn |
| 22 | Phương (người dùng) | — | Hai thanh trạng thái trên màn SSH (dịch vụ và Phiên) | **Đã sửa:** còn một thanh. Host và Phiên lên thanh trên; bốn chấm gộp thành một chỉ báo *Connections*; bỏ dải gợi ý. **Vào PRD:** FR-104, FR-63 |

## Điều đang tốt, giữ lại
- Lỗi config có What / Why / Fix kèm `file:dòng` và MR của chính người dùng (P-DEV).
- Hộp duyệt có *Running → Will go up* kèm danh sách commit; PROD có chữ ở mọi nơi, không chỉ màu (P-LEAD, P-OPS).
- Kết quả lô liệt kê từng mục kèm lý do; badge «?» thay cho số 0 khi đọc lỗi (P-LEAD).

## Kiểm lại sau khi sửa
`scratchpad/pw/v2.cjs` có 25 phép kiểm Playwright đi lại các phát hiện trên ở cả ba vai, cộng bẫy Tab và trả focus: **25/25 PASS, 0 lỗi JS**. Chưa chạy lại ba agent persona trên bản v2.

# Vòng 2 (prototype v3, 20/11)
Ba persona thử lại sau khi sửa 22 phát hiện của vòng 1, thêm SSH nhiều Host. Phát hiện chính và cách xử lý:

| Phát hiện | Ai | Xử lý |
|---|---|---|
| Dữ liệu giả không khớp: giờ (13:45 / 21:07), phiên bản trong log Host khác hộp duyệt, user trên Host khác terminal | LEAD, DEV, OPS | Sửa giờ theo đồng hồ thật (v7). Phần SSH bỏ khỏi prototype, đánh giá trên bản thật |
| Focus rơi về đầu trang sau mỗi thao tác; Enter không gửi; ma trận không đi bằng mũi tên | OPS | v7: focus theo bước, Enter gửi, mũi tên trong ma trận và hàng tab |
| «Confirmed until…» cạnh ô *Type PROD* còn trống, nghe mâu thuẫn | OPS, DEV | v7: câu chữ nói một giọng (FR-88) |
| Ma trận ✓ nhưng build đỏ vì khoá ngắn | DEV | v8: ✓ gồm cả luật giá trị (§3b, FR-103) |
| Activity không có việc của người khác | LEAD | v7: có dòng duyệt của người khác lấy từ GitLab |
| Màn tmux chặn người không dùng Terminal | LEAD | FR-109: *Continue without tmux*, *Ask DevOps* |

# Vòng 3 (chỉ Secrets, prototype v5–v6, 20/11)
Trước vòng này, prototype đã khôi phục đủ 6 tab Secrets của app thật. Ở v1–v4 tôi đã lấy Config matrix thay cả Công cụ Secrets; đó là lỗi phạm vi, không phải quyết định.

| Phát hiện | Ai | Xử lý |
|---|---|---|
| Vai chỉ đọc vẫn ghi được qua nút nhanh ở Overview | LEAD | v7: khoá mọi lối ghi, dòng *Read only* |
| Overview và Compare environments nói ngược nhau; push xong vẫn báo thiếu | LEAD, OPS | v7: một nguồn dữ liệu, tính lại sau mỗi lần ghi |
| Gợi ý chép khoá PII từ UAT sang PROD; Push ghi *add* cho một lần ghi đè | OPS | v7: field bí mật không bao giờ chép; ghi đúng *add*/*change* |
| Hai đường ghi khác nhau (SIT đẩy thẳng, UAT ghi file); thay đổi chưa push không thấy | DEV | v8: một đường ghi nhanh nói rõ *save and push*; badge *not pushed* |
| Build cũ bị tính thiếu key của MR sau nó; «Latest build» không ghi build nào | DEV, LEAD, OPS | v7–v8 |
| Hộp duyệt build không nhắc env đích thiếu secret | LEAD | v7: dòng *Secrets on UAT* + *View in Secrets* |
| *Save to file* chỉ ghi Mac mà vẫn hỏi mã | DEV | v8 bỏ; chờ Q-P6 |

Kiểm lại v8: 68 phép kiểm Playwright (`scratchpad/pw/v2,v4,v5,v6,v7.cjs`) đều PASS, 0 lỗi JS.

# Quyết định 23/11 về PROD
Phương chốt: PROD đăng nhập bằng phiên riêng và việc áp dụng lên production do Phương quyết định. Prototype v9: P-LEAD và P-DEV chỉ xem PROD và có *Copy request for Phuong*; P-OPS ghi PROD sau *Sign in to PROD…* (phiên 1 giờ), vẫn gõ *PROD*. Setup bỏ công tắc Production. Các mục #7, #8 ở vòng 1 (cảnh báo tự duyệt, bật PROD trong hộp) vì thế không còn áp dụng cho vai khác.

# Vòng SSH thật (Jig 1.14.4, cầu thử, 20–23/11)
Chi tiết, bảng GIỮ/ĐỔI và ý kiến về ba đề xuất ở mục 9 của `../prd-jig-giao-dien-ssh-2026-11-17/prd.md` (FR-112 đến FR-119).

# Vòng 4 (prototype v11, 23/11) và các sửa ở v12–v14
Sau nghiên cứu ngày 23/11 (`../nghien-cuu-persona-tiep-can-2026-11-20.md` §6) và quyết định PROD do Phương áp dụng.

| Phát hiện | Ai | Sửa ở |
|---|---|---|
| Giờ lệch nhau (13:43 trong khi mới 8 giờ; Activity lộn thứ tự) | DEV, LEAD, OPS | v12: mọi mốc giờ tính từ đồng hồ thật |
| Log trên Host chỉ đọc có *Edit* và lưu được | LEAD | v12: Host chỉ đọc không có *Edit*, ⌘S không lưu, gõ vào log thì báo *Read only* (v13) |
| Yêu cầu cho UAT mang dải PRODUCTION, bằng chứng là số SIT | LEAD | v12: dải và bằng chứng theo đúng env |
| Mã REQ đổi mỗi lần mở; gửi rồi không thấy dấu | LEAD, DEV | v12–v13: một mã cho mỗi việc, *request sent* trên dòng và trên nút |
| Yêu cầu thiếu luật giá trị | DEV | v13: dòng *Keys* có *at least 32 bytes* và *generate a new one* |
| Log bản cũ báo lỗi key của bản mới; log báo thiếu key mà vẫn chạy | LEAD, DEV | v12–v13: bản chưa đọc key thì không báo; bản đọc key mà thiếu thì FATAL |
| Bảng lệnh *Config › …* đặt focus vào nút ghi SIT | OPS | v12: focus vào ô, không vào nút ghi |
| Focus rơi về đầu trang sau khi mở Host, khi hộp mở từ bảng lệnh, sau khi duyệt | OPS | v12 |
| Gia hạn phiên PROD không được bằng một phím; cảnh báo không nổi; chỉ báo AWS bị che | OPS | v12: bấm chip là gia hạn, có toast một lần, lệnh *Renew PROD session*, chỉ báo AWS giữ nguyên |
| `grep` một tệp ra kết quả tệp khác; tmux trên Mac hay Host; không báo đã tìm thấy tmux | DEV | v13 |
| Nút Approve vẫn xanh khi env đích thiếu secret | LEAD | v12: nút ghi *Approve anyway (secret missing on UAT)* |
| Chưa có *Select all* | Phương | v14: FR-121, có chốt an toàn |

Kiểm lại: 9 bộ Playwright (v2, v4, v5, v6, v7, v11, v12, v14 và v13 qua v12) đều PASS, 0 lỗi JS. Chưa chạy vòng persona trên v12–v14.

# Vòng 5 (prototype v15, 23/11) và các sửa ở v17–v18
| Phát hiện | Ai | Sửa ở |
|---|---|---|
| **Select all chọn luôn build đang thiếu secret ở UAT; duyệt lô không cảnh báo**, trong khi duyệt lẻ thì có | LEAD | v18: Select all bỏ qua mục đó; lô có cảnh báo từng dòng; FR-121 |
| Ghi «request sent» khi mới chép | LEAD | v18: *copied, not sent yet* và nút *I sent it*; FR-120 |
| Hộp duyệt PROD không có dòng Secrets | LEAD | v18: luôn có, chưa so thì *not checked*; FR-53 |
| Kết quả duyệt MR không nói đã merge chưa | LEAD | v18: *Approved (2 of 2), not merged* |
| Bảng lệnh: «env prod» đưa PREPROD lên đầu | OPS | v17: khớp theo từng từ, nguyên từ đứng trên chuỗi con; lệnh env chỉ hiện ở màn có env |
| Setup › Connections không có dòng PROD | OPS | v17 |
| Focus rơi về đầu trang sau ⌘, , sau khi gia hạn, sau khi đẩy PROD | OPS | v17: vào phần tử đầu của Setup, về lại chip, vào dải *Next* (Tab kế tiếp là *Trigger*, không đặt sẵn trên nút) |
| Build nonprod và PROD trùng số | OPS | v17 |
| Thiếu cụm theo Project, account và region AWS | OPS | v17: thẻ Organization ghi cụm của EduAI, account, region, mẫu đường dẫn secret |
| Tên «Jenkins» không rõ cụm; nút Connections không có chữ | LEAD | v18 |
| Bấm kết quả Find không tô dòng | LEAD | v18 |

Kiểm lại: 13 bộ Playwright đều PASS, 0 lỗi JS. P-DEV vòng 5 chưa về.

# Vòng 6 (prototype v19, một ngày làm việc trọn vẹn, 23/11) và các sửa ở v20
Từ vòng này, mỗi vai đi hết một ngày làm việc và chấm điểm cho cả ngày. P-LEAD 7/10 (tăng từ 5), P-OPS 7/10 (0 lần chạm chuột cả ngày). P-DEV 7/10 (báo cáo về sau commit `d9a3fc95`, ghi ở mục cuối).

| Phát hiện | Ai | Sửa ở v20 |
|---|---|---|
| Giờ duyệt MR ở tương lai, lệch với Activity | LEAD | Mọi mốc giờ cố định từ lúc mở, một nguồn |
| Hộp duyệt MR không có commit | LEAD | Danh sách commit và tệp đổi |
| Build có rủi ro mà nút chính vẫn là *Approve anyway* | LEAD | Nút chính, nhận focus: *Ask DevOps for <KEY>*; Approve anyway thành nút phụ |
| Vòng yêu cầu không khép: Waiting không hiện yêu cầu secret, không có Done/Abort, hộp duyệt mời gửi trùng | LEAD | Dòng Waiting hiện mọi yêu cầu; hộp duyệt có *I sent it* → *Mark Done / Mark Abort*; không mời gửi trùng |
| Lô có mục thiếu secret vẫn duyệt được | LEAD | Nút duyệt khoá; *Remove <repo>* ngay trong cảnh báo |
| Không lọc được Activity, không tìm được mục | LEAD | Ô lọc Activity; bảng lệnh có *Review <repo> <tag>* |
| Hộp duyệt không có lối mở log | LEAD | *Check logs on uat-logs / prod-logs / lab-cfm-remote* |
| Focus rơi về đầu trang sau ⌘1–⌘4, Done, Trigger, Disconnect | OPS | Focus vào phần tử đầu của màn, hàng kế tiếp, nút vừa dùng |
| ⌘↵ bị giấu | OPS | Ghi trên thanh lô và trên nút duyệt |
| Không có phím chuyển Host, chuyển tab terminal, gia hạn PROD | OPS | ⌘⌥←/→ chuyển Host, ⌘⇧[ ] chuyển tab terminal, ⌘⌥R gia hạn PROD; Esc trong ô tìm về terminal |
| Hộp Trigger PROD thiếu khung PROD | OPS | Dải đỏ và nút đỏ như Approve PROD |
| Không có Host để xem log PROD sau deploy | OPS | Host `prod-logs` chỉ đọc, chỉ vai DevOps thấy |
| Giờ log trôi mỗi lần xem; ô nhập khó đọc ở theme tối; chip PROD xuống dòng | OPS | Giờ cố định; màu ô nhập theo token; chip gọn |

Kiểm lại: 14 bộ Playwright (`scratchpad/pw/v2…v20.cjs`) đều PASS, 0 lỗi JS. Vòng lặp dừng sau vòng 6 theo yêu cầu của Phương; chưa ai đạt 9/10. Những gì còn để lên 9: mục «Để lên 9–10 cần» trong báo cáo vòng 6 của từng vai, phần lớn đã làm ở v20 nhưng chưa có vòng thử xác nhận.

# P-DEV vòng 6 (về sau khi dừng vòng lặp): chưa sửa
Minh 7/10 cho cả ngày: tự lo key, sửa build đỏ, đọc log mà không phải nhắn Phương. Các điểm dưới **chưa sửa trong prototype**, ghi lại để làm tiếp.

| Phát hiện | Mức | Đề xuất |
|---|---|---|
| Yêu cầu PROD: chọn *Next release* nhưng khối Markdown ghi *Wanted by: Today* | chặn (lỗi prototype) | Xem trước và Markdown lấy đúng giá trị đang chọn |
| Builds: deploy `identity` xong hiện cùng `#820` và commit với `order-fulfilment`; giờ deploy nhảy theo lần deploy khác | khó chịu | Mỗi repo, mỗi env giữ số build, commit, giờ deploy riêng |
| Hộp lỗi build `identity #798` không có lối sửa dù log trỏ tới `IDN_OTP_HMAC_KEY` | khó chịu | Nút *Fix IDN_OTP_HMAC_KEY on SIT…* mở thẳng hộp Set value |
| Ô SIT vừa đẩy ghi *✓ key added · deploy to load*, panel ghi *✓ every key… is set* khi service chưa nạp | khó chịu | Một trạng thái ⏳ ở ô và panel; ✓ chỉ khi *loaded since #…* |
| Paste JSON ở UAT: sau Save dòng vẫn ghi *Read by code, not in the file*; đường đi dài hơn SIT | khó chịu | Nhãn *In the file · not pushed*; gộp *Fill → Save and push to UAT* trong một hộp |
| Ô PROD vẫn hiện nút *Set value and push to PROD…* cạnh dòng 🔒 với vai dev; preview ghi «1 bytes»; `grep` không kết quả thì im lặng | nhỏ | Ẩn nút; sửa số ít; in dòng trống như grep thật |

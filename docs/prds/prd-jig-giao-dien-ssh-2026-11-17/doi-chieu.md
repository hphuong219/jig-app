# Đối chiếu màn SSH với prototype (AC-160)

Ngày 17/11/2026. Đo trên DOM đã render của cả hai bên, không đọc mã nguồn để so: `prototype.html` (ẩn thanh điều khiển của prototype) và app chạy trên cầu thử của Mac, Host `lab-cfm-remote`, thư mục `~/projects/phuonglh/factory-agent/cfm-devops-console`, mở `README.md` và `Makefile` (Makefile có thay đổi chưa lưu). Chrome trên Mac nối qua CDP, cửa sổ 1280×800 và 1024×800 (prototype bật *1024 px window*). Mỗi phần tử đo vị trí, kích thước và computed style (padding, gap, cỡ chữ, màu, bo góc, viền).

**Ngoài phạm vi:** hàng thanh Phiên `#dau` (Connected…, Ports, Commands, Session) và bố cục hàng tab trên cùng. Phương đã chốt bỏ hàng `#dau`, đưa các điều khiển đó lên mép phải hàng tab (AC-150, việc của nhánh khác), khác với prototype, nên lệch ở đó không tính. Cũng ngoài phạm vi, theo FR-65b, FR-86 Phương chốt 18/11: `.filebar` 34 px của prototype đã bỏ, cỡ tệp, số dòng, Source và `…` nằm trên hàng Tab tệp (AC-151); `.ptabs` 38 px không hiện khi panel chỉ một terminal và Ports không mở, các nút nổi ở góc trên phải (AC-152); nút Commands thành nút Claude ✻ (AC-182).

Ảnh sau khi sửa, cùng trạng thái, `anh/proto-sau-<màn>-<proto|app>-<rộng>.png`:

| Màn | 1280 | 1024 |
|---|---|---|
| Tệp mở, panel terminal | `proto-sau-tep-proto-1280.png` ‖ `proto-sau-tep-app-1280.png` | `proto-sau-tep-proto-1024.png` ‖ `proto-sau-tep-app-1024.png` |
| Tab Ports | `proto-sau-ports-proto-1280.png` ‖ `proto-sau-ports-app-1280.png` | `proto-sau-ports-proto-1024.png` ‖ `proto-sau-ports-app-1024.png` |
| Màn rỗng *Open a Host* | `proto-sau-rong-proto-1280.png` ‖ `proto-sau-rong-app-1280.png` | `proto-sau-rong-proto-1024.png` ‖ `proto-sau-rong-app-1024.png` |

## Bảng lệch

Số đo ghi theo dạng prototype → app trước khi sửa. "Sau" là số đo app sau khi sửa, ở 1280 (1024 cùng số, trừ khi ghi riêng).

| # | Vùng | Lệch | Trước (proto → app) | Sau | Kết luận |
|---|---|---|---|---|---|
| 1 | Thanh hoạt động | Kích thước ô | 40×40 → 36×36, ô đầu y 12 → 4, bước 48 → 40 | 40×40, y 12, bước 48 | đã sửa |
| 2 | Thanh hoạt động | Mục đang chọn | nền `--select`, chữ `--accent-ink`, vạch 3 px → không nền, chữ `--ink`, vạch 2 px | như prototype; thêm token `--select` | đã sửa |
| 3 | Thanh hoạt động | Biểu tượng | 20 px → 18 px | 20 px | đã sửa |
| 4 | Thanh hoạt động | Huy hiệu số Host đang mở | ô tròn 16 px nền `--ok` chữ trắng → chữ xanh trơn | ô tròn 16 px nền `--ok`, chữ `--on-ok` (token mới, đạt 4.5:1 cả hai theme); Host đứt thì nền `--nang` | đã sửa |
| 5 | Thanh hoạt động | Cỡ chữ huy hiệu | 10.5 px | 12 px | cố ý giữ: sàn FR-61 mọi cỡ chữ ≥ 12 px (`tests/ui_kiem.py` AC-116) |
| 6 | Explorer | Đầu Explorer | cao 40, lề 8/8/4/16 → cao 28, lề 0 | cao 40, lề 8/0/4/8 trong khối lề 8 (chữ ở x 68 như prototype) | đã sửa |
| 7 | Explorer | Chữ EXPLORER | đậm 700 → 600 | 700 | đã sửa |
| 8 | Breadcrumb | Ô đường dẫn | ảnh cũ là ô chữ trơn `~` vì app đang đứng ở thư mục nhà; breadcrumb đã có từ AC-121. Cao 30 → 32, cách cây 8 → 4 | cao 30, cách cây 8, cây bắt đầu y 138 như prototype | đã sửa |
| 9 | Breadcrumb | Cách gộp | `~ / projects / … / cfm-devops-console` → `~ / … / phuonglh / factory-agent / c…` (đoạn cuối bị cắt chữ vì nút cuối co được, vòng gộp không thấy tràn) | xét cả bề rộng chữ của nút cuối; gộp từ đoạn thứ ba trước để giữ thư mục đầu, hết cách mới gộp cả nó | đã sửa |
| 10 | Breadcrumb | Ở thanh bên 300 px vẫn ra `~ / … / cfm-devops-console` | prototype tràn 4 px (scrollWidth 285 > 281) và cắt mép phải | app gộp thêm `projects` để không tràn; kéo thanh bên rộng hơn 8 px là thấy `projects` | cố ý giữ: không để chữ tràn khỏi ô |
| 11 | Cây tệp | Biểu tượng thư mục | viền nét 1.8 màu `--accent` → khối đặc màu `--accent-ink` | viền nét 1.8 màu `--accent`, 16 px | đã sửa |
| 12 | Cây tệp | Đuôi `/` sau tên thư mục | không có → có | bỏ; thư mục nhận biết bằng mũi, biểu tượng và `aria-expanded` | đã sửa |
| 13 | Cây tệp | Mũi (chevron) | 14 px nét mảnh màu `--faint` → 11 px nét đậm cùng màu biểu tượng | 14 px nét 1.8 màu `--faint` (token mới), xoay 90° khi mở | đã sửa |
| 14 | Cây tệp | Bố cục hàng | lề 8, mũi 14, khoảng 8, biểu tượng 16, khoảng 8, tên → lề 6, biểu tượng 13, tệp thụt thêm 2ch | như prototype; tệp có chỗ trống bằng mũi nên tên tệp và tên thư mục thẳng cột; mỗi cấp thụt 16 px | đã sửa |
| 15 | Cây tệp | Bo góc hàng | 6 → 4 | 6 | đã sửa |
| 16 | Cây tệp | Nền hàng tệp đang mở | `--select` #E4EBFC → `--accent-soft` #E6ECFB | `--select` | đã sửa |
| 17 | Cây tệp | Chấm "chưa lưu" | chấm 8 px `--vua` cạnh tệp → không có | có; trang SSH báo danh sách tệp chưa lưu cho Khung khi trạng thái chưa lưu của tab đổi (không báo mỗi phím gõ); trình đọc màn hình nghe "unsaved changes" | đã sửa |
| 18 | Cây tệp | Hàng rộng 283 → 273 | | cây dài hơn khung nên có thanh cuộn; prototype chỉ có 14 hàng | cố ý giữ: do dữ liệu, không phải do bố cục |
| 19 | Cây tệp | Nút tải về, terminal, Claude ở cuối hàng khi rê | prototype không có | giữ | cố ý giữ: tính năng AC-119 và tải về có sau prototype |
| 20 | Tab tệp | Biểu tượng tệp trước tên | có → không | có, 16 px, theo màu chữ của tab | đã sửa |
| 21 | Tab tệp | Chưa lưu | chấm 8 px ở chỗ × (rê tab thì là ×) → tiền tố `● ` trong tên, × vẫn hiện | lớp `doi`, chấm ở chỗ ×, rê tab thì lại là ×; tên không còn tiền tố; nhãn đọc màn hình "…, unsaved changes" | đã sửa |
| 22 | Tab tệp | × ở tab không chọn | chỉ hiện khi rê → luôn hiện | chỉ hiện ở tab đang chọn, khi rê, hay khi có focus bàn phím | đã sửa |
| 23 | Tab tệp | Khoảng đệm | 0 8 0 12, khoảng 8 → chữ cách mép 24 | 0 4 0 12, chữ cách biểu tượng 8; tab rộng 154 (prototype 156) | đã sửa |
| 24 | Tab tệp | Chữ | 400 → 500 | 400 | đã sửa |
| 25 | Tab tệp | Nút × 22 px | 22 → 28 | 28 | cố ý giữ: sàn FR-61 vùng bấm nút biểu tượng ≥ 28 px |
| 26 | Hàng đường dẫn tệp | "5.6 KB · 62 lines" | dạt phải sát nút Source, đường dẫn giãn → đứng ngay sau đường dẫn | đường dẫn giãn, cỡ tệp dạt phải; cỡ tệp không co (ở 1024 trước đây bị cắt "62 li…") | đã sửa; AC-151 (FR-65b) bỏ hàng này: cỡ, số dòng lên hàng Tab tệp, chữ phụ 12.5 px --muted giữ, đường dẫn ở tooltip tab và dòng đầu menu … |
| 27 | Hàng đường dẫn tệp | Chữ và lề | 12.5 px `--muted`, lề 16, khoảng 12 → 12 px, lề 8/4, khoảng 6 | 12.5 px `--muted`, lề 16/8, khoảng 12 | đã sửa; AC-151 (FR-65b) bỏ hàng này: cỡ, số dòng lên hàng Tab tệp, chữ phụ 12.5 px --muted giữ, đường dẫn ở tooltip tab và dòng đầu menu … |
| 28 | Hàng đường dẫn tệp (AC-151: nay trên hàng Tab tệp) | Nút Source 28 px chữ 12.5 | 28 → 32, chữ 14 | 32 | cố ý giữ: sàn FR-61 nút ≥ 32 px |
| 29 | Hàng đường dẫn tệp (AC-151: nay trên hàng Tab tệp) | Nút `…` (More) cuối hàng | prototype không có | giữ | cố ý giữ: AC-57 gom Find, Wrap, cỡ chữ, Download, Get from Host vào menu này |
| 30 | Xem trước Markdown | Lề trên | tiêu đề y 160 → 188 (lề body 22 và lề trên của h1) | lề 24/32 như `.doc`, phần tử đầu không lề trên; tiêu đề y 155 | đã sửa |
| 31 | Xem trước Markdown | Bề ngang chữ tối đa 860 px | prototype không giới hạn | giữ | cố ý giữ: dòng quá dài khó đọc ở cửa sổ rộng |
| 32 | Terminal | Lề trong | 12/16 → 0 (chữ sát mép) | 12/16, đặt ở CSS của khung iframe, nền lề là nền terminal | đã sửa |
| 33 | Terminal | Cỡ chữ 13.5 | xterm 13 | giữ | ngoài phạm vi việc này: cỡ chữ terminal là việc của nhánh terminal (pty) |
| 34 | Panel | Tab terminal | cao 30, chấm cách mép 12 → cao 28, chấm cách mép 8 | cao 30, chấm cách mép 12 (cả ở bố cục editor) | đã sửa |
| 35 | Panel | Nút +, đưa lên, ẩn panel | 28 → 32 | 28 | đã sửa |
| 36 | Panel | Huy hiệu số ở tab Ports | có "2" → không | app đã có từ AC-123, chỉ hiện khi có cổng đang chuyển (FR-67: số cổng > 0); ảnh cũ chụp lúc không có cổng nào | cố ý giữ: đúng FR-67 |
| 37 | Ports | Nút Forward, Stop 28 px | 28 → 32 | 32 | cố ý giữ: sàn FR-61 nút ≥ 32 px |
| 38 | Màn rỗng | Câu giải thích | 14 px, `~/.ssh/config` không nền → 12.5 px, mã có nền | 14 px, mã không nền, cùng cỡ | đã sửa |
| 39 | Màn rỗng | Ô tìm | lề 12, bo 8 → lề 8, bo 6 | lề 12, bo 8 | đã sửa |
| 40 | Màn rỗng | Viền ô tìm | `--line-strong` #C9CED4 → `--vien-dk` #7D8590 | giữ | cố ý giữ: viền điều khiển phải đạt 3:1 (WCAG 1.4.11, FR-61); #C9CED4 chỉ 1.5:1 |
| 41 | Màn rỗng | Chấm Host không chạy | `--faint` → `--muted` | `--faint` | đã sửa |
| 42 | Màn rỗng | "2 terminals running" | số terminal → chữ chung "Terminals still running" | cầu trả thêm `giu_so` (đếm cửa sổ tmux của Phiên còn chạy), màn rỗng ghi "1 terminal running", "2 terminals running"; không có số thì vẫn ghi chung | đã sửa |
| 43 | Màn rỗng | Chấm xanh cho Host còn chạy | | app đã có (`.cham.giu`); ảnh cũ chụp lúc không có Host nào còn chạy | không lệch |
| 44 | Màn rỗng | Dòng "Shortcuts: ⌘O open Host · ⌘⇧P all commands" | | app đã có (`#r-phim`), nằm sau danh sách All Hosts; prototype chỉ vẽ 3 trong 11 Host nên dòng đó lọt vào khung | không lệch |
| 45 | Màn rỗng | Nút Open 28 px chữ 12.5 | 28 → 32, chữ 14 | 32 | cố ý giữ: sàn FR-61 nút ≥ 32 px |
| 46 | Màn rỗng | Hàng Host đổi nền khi rê | prototype không | giữ | cố ý giữ: cả hàng bấm được (AC-124), cần dấu hiệu |
| 47 | Màn rỗng | Thẻ "Reopen your last workspace?" | prototype không có | giữ | cố ý giữ: tính năng khôi phục không gian làm việc có sau prototype |
| 48 | Thanh bên | Rộng 300 (1280) / 260 (1024) | khớp; prototype có thêm cột kéo 6 px riêng nên vùng chính lệch 6 px | giữ | không lệch: app đặt vùng kéo đè lên mép thanh bên |

**Tổng:** 48 dòng. Đã sửa 30, cố ý giữ 18: sàn kích thước và tương phản của FR-61 (#5, #25, #28, #37, #40, #45); tính năng có sau prototype (#19, #29, #46, #47); lựa chọn cho dễ đọc (#10, #31); do dữ liệu hay đúng FR-67 (#18, #36); việc của nhánh terminal (#33); không lệch thật, ảnh cũ chụp ở trạng thái khác (#43, #44, #48).

## Cách đo lại
Cầu thử trên Mac (cổng riêng, không trỏ 8301), Chrome mở CDP 9222. Script đo đi từng cặp selector prototype ‖ app, ghi JSON và chụp cặp ảnh ở ba màn, rồi tự đóng context, không lưu tệp nào lên Host. Test máy: `node --test --test-name-pattern='^AC-160 ' tests/ssh_trang.test.cjs`.

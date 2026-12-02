---
title: "Jig: Làm lại giao diện màn SSH"
status: approved
created: 2026-11-17
updated: 2026-11-23
---

# PRD: Jig làm lại giao diện màn SSH

> **Đọc nhanh (20/11).** **Cho ai:** P-OPS là chính. Từ 20/11, P-DEV và P-LEAD cũng có SSH (`../personas-jig-2026-11-20.md`). Với hai vai này, màn rỗng, màn thiếu công cụ trên Mac (FR-68, FR-109) và câu chữ trạng thái Phiên phải đọc hiểu được mà không cần biết tmux.
> **Giải quyết:** trên màn SSH luôn trả lời được ba câu: đang ở Host nào và Host có ổn không, việc của tôi nằm ở đâu, thao tác nguy hiểm nằm ở đâu.
> **Trạng thái:** *approved*. Phần lớn FR đã làm, nhiều mục chưa phát hành, chưa FR nào được ký. **Lưu ý từ persona:** cụm nút nổi của FR-65b không được che phần tử đang focus (FR-58, tiêu chí 5). **23/11:** ba persona dùng thử SSH thật (bản 1.14.4) trên cầu thử. Kết quả ở mục 9: giữ 9 điểm, đổi qua 8 FR mới (FR-112 đến FR-119).

## 0. Mục đích tài liệu
Phase giao diện sau Jig 1.9.3. Phương chốt ngày 17/11: tập trung màn SSH; xử lý cả bốn kiểu khó dùng (khó tìm, chật và rối mắt, nhiều bước, không rõ trạng thái); làm lại hệ giao diện, không chỉ sắp lại. Bằng chứng ở `ra-soat.md` (mã G-1 đến G-14), mẫu ở `prototype.html`. Mục có `[ASSUMPTION]` là suy luận của tôi, chưa được Phương xác nhận.

Số FR nối tiếp FR-60, số AC gán khi làm, nối tiếp AC-114. Thuật ngữ Host, Phiên, Tab tệp, Cây tệp, Bảng lệnh giữ như PRD gốc `prd-cfm-devops-console-2026-11-06`. FR viết theo luật vai sản phẩm của Sword: mỗi tiêu chí **Cho / Khi / Thì** chấm được bằng một phép thử; thước đo có số, đơn vị, cách đo, nguồn.

### Trạng thái FR (17/11/2026, cập nhật tối 17/11)
| FR | Trạng thái | Ghi chú |
|---|---|---|
| FR-70 | đã làm | AC-115: trang SSH ở `ssh/`, ghép ra giống hệt từng byte trang cũ (61 798 byte) |
| FR-61, FR-64 | đã làm | Jig 1.10.0: AC-116 (token, FR-61), AC-118 (menu Session, hộp thoại, FR-64) |
| FR-62, FR-65 đến FR-69 | đã làm phần hành vi | Jig 1.11.0: AC-121 (FR-62), AC-122 (FR-65 cách A), AC-125 (FR-66), AC-123 (FR-67), AC-124 (FR-68), AC-126 (FR-69). FR-62 thêm × Disconnect ở Open Sessions (AC-180, chưa phát hành) |
| FR-63 | sửa 17/11 tối | Bản đầu AC-117 (1.10.0); bản sửa một hàng, chỉ hiện khi có chuyện: AC-150, chưa phát hành |
| FR-61 đến FR-69, khớp mẫu | đã sửa, chưa phát hành | AC-160: đo màn đang chạy với `prototype.html` ở 1280 và 1024, sửa 30 lệch, giữ có lý do 18; bảng ở `doi-chieu.md` |
| FR-65b | đã làm, chưa phát hành | Thêm 18/11: AC-151 (bỏ hàng đường dẫn, công cụ tệp lên hàng Tab tệp), AC-152 (panel một terminal không có hàng tab, nút nổi góc trên phải) |
| FR-86 | đã làm, chưa phát hành | Thêm 18/11: AC-182 (nút Claude thay nút Commands; Saved Commands… vào menu Session) |
| FR-87 | đã làm, chưa phát hành | Thêm 18/11: AC-183 (nhớ thư mục Explorer theo Host ở localStorage, qua End session, mở lại app, cầu khởi động lại) |
| FR-91 | đã làm, chưa phát hành | Thêm 18/11: AC-188 (xem trước Markdown giãn hết bề ngang vùng xem, bỏ cột 860 px căn giữa) |
| FR-79, FR-80, FR-82 | đã làm | Thêm theo yêu cầu 17/11: AC-119, AC-120 (1.10.0), AC-130 (1.11.2) |
| FR-85 | đã làm, chưa phát hành | Thêm theo yêu cầu 18/11: Tab gợi ý thư mục ở Go to Folder, AC-181 |
| FR-90 | đang làm | Thêm theo yêu cầu 18/11: tách tab terminal ra cửa sổ riêng (AC-186, AC-187). Chỉ đường pty nên FR nằm ở `prd-jig-terminal-pty-2026-11-17/prd.md` |

| FR-112 đến FR-119 | chưa làm; FR-112 đến FR-119 đã làm 23/11, chưa phát hành | Thêm 23/11 từ đánh giá theo persona trên bản 1.14.4 (mục 9) |

Chưa FR nào ở đây qua panel Shield hay được Phương ký (bước *ky* của Sword-Jig).

## 1. Tầm nhìn
Màn SSH là nơi Phương ở lâu nhất trong ngày: terminal chạy Claude Code, sửa tệp, chuyển cổng. Nó lớn lên theo từng tính năng, mỗi tính năng gắn thêm một nút vào chỗ còn trống, nên hôm nay người dùng phải hỏi nút Disconnect nằm đâu (G-2) và không thấy terminal khi đang mở tệp (G-1).

Sau phase này, mọi lúc trên màn SSH đều trả lời được ba câu mà không phải rê chuột hay đoán:
1. **Tôi đang ở Host nào, nó có ổn không, đóng app thì việc có chạy tiếp không.**
2. **Việc tôi đang làm nằm ở đâu**: tệp ở trên, terminal ở dưới, luôn thấy cả hai lối vào.
3. **Thao tác làm mất việc nằm ở đâu**: gom một chỗ, ghi rõ hậu quả, xác nhận bằng hộp thoại.

## 2. Người dùng và việc
**P-OPS** (Phương) làm việc trên vài Host qua ssh. Chủ yếu là `lab-cfm-remote`. P-DEV và P-LEAD cũng có SSH (`../personas-jig-2026-11-20.md`), nhưng ít dùng hơn: xem log, chạy Claude Code ở repo. Việc hằng ngày, theo thứ tự tần suất `[ASSUMPTION]`, cần Phương xác nhận:
1. Mở Host, vào terminal, chạy hoặc nối lại Claude Code.
2. Thêm terminal, chuyển giữa các terminal.
3. Mở, sửa, lưu tệp; xem trước Markdown, HTML.
4. Chuyển cổng để xem app chạy trên Host.
5. Biết khi mất mạng, chờ tự nối lại; ngắt khi xong việc.

### Hành trình chính (UJ-5)
Phương mở Jig buổi sáng. Màn SSH hiện Host đang mở và Host gần đây, bấm `lab-cfm-remote`. Thanh Phiên ghi *Connected · Keeps running on Host · 3 h 59 m left*. Panel terminal ở dưới có Terminal 1 đang chạy Claude từ hôm qua. Phương mở `README.md` từ Cây tệp: tệp hiện ở trên, terminal vẫn ở dưới. Wi-Fi rớt: một dải vàng phủ ngang panel terminal ghi *Connection lost. Reconnecting… Programs keep running on the Host.* Mạng về, dải tự tắt. Cuối ngày Phương mở menu Session, chọn Disconnect; hộp thoại nói rõ hai terminal sẽ chạy tiếp trên Host.

## 3. Mô hình bố cục mới
Theo hình mẫu VS Code Remote-SSH mà PRD gốc đã chọn (mục 4.3), vì Phương đã quen. Chi tiết trong `prototype.html`.

```
┌──┬───────────────┬──────────────────────────────────────────────────┐
│  │ ● lab-cfm-rem ▾│ ● Connected · Keeps running on Host · 3h57m left │ Ports 2  Commands  Session ▾
│R │───────────────│──────────────────────────────────────────────────│
│a │ EXPLORER      │ README.md ×   nginx.conf ●                        │  ← Tab tệp (chỉ tệp)
│i │ ~/projects/…  │                                                  │
│l │ ▸ deployment  │   nội dung tệp                                   │
│  │ ▾ projects    │                                                  │
│  │   README.md   │══════════════ kéo ═══════════════════════════════│
│  │               │ TERMINAL 1 ●  TERMINAL 2   +   │  PORTS 2         │  ← Panel dưới
│  │               │ $ claude                                          │
└──┴───────────────┴──────────────────────────────────────────────────┘
```

- **Rail** trái giữ nguyên (Jenkins, Secret, SSH, API, Setup).
- **Thanh bên = Explorer của Host đang chọn.** Trên cùng là **bộ chọn Host**: tên, chấm trạng thái, mũi tên mở danh sách Host đang mở và *Open Host… ⌘O*. Danh sách mọi Host chỉ còn ở màn rỗng và Cmd+O, không chiếm thanh bên nữa (G-5). Cây tệp chiếm hết phần còn lại.
- **Thanh Phiên** trên vùng chính: trạng thái bằng chữ, giờ còn lại, và ba lối vào gom lại: Ports, Commands, menu Session (G-3).
- **Tab tệp ở trên, panel terminal ở dưới**, như VS Code. Không có tệp nào mở thì panel terminal chiếm cả vùng. Panel có tab riêng cho từng terminal, nút `+` luôn thấy, và tab Ports (G-1, G-12, G-13).
- **Gộp terminal lên chung hàng với tệp** (cách A): kéo một tab terminal lên hàng Tab tệp thì cả nhóm terminal lên theo, panel biến mất; kéo xuống vùng thả, bấm *Terminals to panel* hoặc Cmd+J là về lại. Jig nhớ theo từng Host (FR-65, ảnh `anh/mau-6`, `anh/mau-7`).
- **Hệ token mới**: chữ và hàng lớn hơn, một kiểu nút cho mỗi vai (G-7).

## 4. Tính năng

#### FR-61: Hệ token và component mới
Thay `ui/token.css` và `ui/thanh-phan.css` bằng hệ mới, áp cho màn SSH trước. Realizes G-7.
- **Cho** mọi trang dùng `ui/`, **khi** đo bằng `tests/ui_kiem.py`, **thì** chữ thân ≥ 14 px, chữ phụ ≥ 12 px, hàng danh sách ≥ 28 px, nút ≥ 32 px cao, vùng bấm của nút biểu tượng ≥ 28×28 px.
- **Cho** hai theme sáng và tối, **khi** chạy kiểm tương phản, **thì** mọi cặp chữ/nền đạt WCAG AA (4,5:1 chữ thường, 3:1 chữ ≥ 18 px và viền điều khiển).
- **Cho** mỗi vai nút (chính, phụ, lặng, nguy hiểm), **khi** liệt kê class đang dùng trên màn SSH, **thì** chỉ có đúng một class cho mỗi vai, không còn "chữ trơn bấm được" ngoài liên kết.
- Trang Jenkins, Secret, Setup chưa đổi bố cục ở phase này nhưng nhận token mới; không được vỡ (kiểm bằng ảnh chụp trước/sau, Q16).

#### FR-62: Bộ chọn Host và thanh bên chỉ còn Explorer
Realizes G-5, G-6, G-12.
*Sửa 25/11 (Phương chốt: «đưa việc quản lý session ssh vào chung tab với explorer, việc này tối ưu diện tích hơn. đổi bộ icon như trong prototype»):* thay hàng tab Host của bản 20/11.
- **Cho** có Phiên đang mở, **khi** nhìn cột bên của SSH, **thì** hàng đầu (28 px, ngay trên Explorer) là Host đang chọn: chấm trạng thái, tên, số terminal, ▾ và ⋯. Trang SSH không còn hàng tab Host: Tab tệp hay terminal bắt đầu từ đỉnh màn.
- **Cho** ▾, **khi** bấm, **thì** hiện *Open Sessions*: mỗi Phiên có chấm, tên, số terminal, địa chỉ, trạng thái và giờ còn lại, ✕ (≥ 28 px) mở hộp Disconnect của FR-64 cho đúng Host; Host đã ngắt còn terminal chạy trên Host; cuối là *Open Host… ⌘O*. Chọn một Phiên là chuyển trong một lần bấm. ↑ ↓ Home End, → sang ✕, Delete, Esc.
- **Cho** ⋯, **khi** bấm, **thì** hiện các mục của menu Session (Reconnect khi đứt, Extend…, Saved Commands…, Disconnect, End on Host…). *Session ▾* trong cụm chỉ hiện khi cột bên đang ẩn. Nút Connections về cụm đó, chỉ là chấm màu (có chuyện thì thêm dấu !; chữ ở title, aria-label và hộp khi bấm) vì chữ đầy đủ lấn hàng Tab tệp và làm cụm nổi luôn đậm.
- **Rail và biểu tượng** theo prototype persona 20/11, vẽ lại bằng SVG một màu: biểu tượng kèm chữ *Waiting* (⏳, mở Waiting on me của Jenkins, huy hiệu số việc; vai Developer không có), *Builds* (⚙), *Secrets* (▦), *SSH* (>_), *API*, *Find* (⌕ ⌘⇧P), *Setup* (⚙). Explorer: Find (🔍), Hide (⇤), tệp (📄). Chữ 12 px vì sàn FR-61 (prototype 10,5 px); API không có trong prototype, giữ biểu tượng cũ.
- **Đã làm 25/11, chưa phát hành:** `shell.html` (hàng Host, rail), `ssh/js/chon-host.js` (thay `tab-host.js`). Đo: `tests/chon_host.test.cjs`, `tests/e2e_host_wk.sh` trên WebKit thật với hai Host.

*Sửa 25/11 (Phương: «Bỏ nút explorer ở tabbar, đẩy port về góc cùng với claude và session»):* hàng tab terminal không còn nút *Explorer*; Explorer ẩn thì mở lại bằng biểu tượng SSH ở thanh công cụ, ⌘B hay Bảng lệnh, và con trỏ về chỗ làm việc. *Ports* (kèm số cổng) nằm trong cụm góc phải, thứ tự Ports, Claude, Session ▾, ở cả hai bố cục (sửa FR-67, AC-123, FR-118).
*Sửa 25/11 (Phương: «sắp xếp file cũng như folder … l1, l19, l2 đang bị không đúng»):* Explorer, gợi ý đường dẫn, Go to File, Go to Folder và Find in Folder xếp theo số trong tên (l1, l2, l19), thư mục vẫn trước, đường dẫn so từng cấp (l2/a trước l10/a). Cầu xếp (`cau/ssh/files.py` natural, natural_path; `cau/ssh/finder.py`). Đo: `tests/ssh_cay.py` AC-9, AC-24, AC-25, đỏ ở mã cũ.

*Chép chữ trong terminal (Phương: «Test kĩ phần coppy trong khi dùng ssh»), đo bằng chuột thật trên WebKit, `tests/e2e_chep.sh`, tmux trên Host 66 ca và tmux trên Mac 58 ca, cửa sổ chính và cửa sổ riêng. Lỗi thấy và đã sửa:*
- Kéo chọn mất ký tự cuối (từ 1.14.3: tmux ở mode-keys emacs bỏ ô góc dưới phải).
- Kéo ở dòng trên cùng của màn thì tmux cuộn lên, chép lẫn dòng khác.
- Cửa sổ terminal riêng: ⌘C chép chữ của tab đang chọn ở cửa sổ chính và đưa cửa sổ chính lên trước.
- Hai tab cùng Host lẫn chữ của nhau khi tmux chạy trên Mac.
- Chương trình giữ chuột (Claude Code, vim, htop): ⌘C chép lại chữ chọn từ trước. Nay lấy chữ chương trình vừa tự chép (tmux load-buffer, OSC 52), không có thì chỉ cách (giữ Option khi kéo).
- Bấm đúp vào đường dẫn hay URL chỉ được một mẩu.
- Giới hạn còn lại: kéo chọn từ dưới lên, dừng ở dòng trên cùng thì tmux vẫn cuộn (như kéo vượt mép); chương trình trên Host không tự ghi được clipboard của Mac, phải bấm ⌘C (chủ ý).

*Sửa 20/11 (Phương chốt: «đưa phần chọn ssh-server lên trên tab-bar»), đã thay bằng bản 25/11 ở trên:* bộ chọn Host rời thanh bên và lên hàng tab trên cùng. Thay cho hai tiêu chí đầu ở dưới:
- **Cho** có Phiên đang mở, **khi** nhìn hàng trên cùng của màn SSH, **thì** mỗi Phiên là một tab mang tên Host. Tab đang chọn được tô; tab đang nối ghi *connecting…*. Cuối hàng có *+ Host ⌘O*. Thanh bên chỉ còn Explorer.
- **Cho** một tab Host, **khi** bấm tab hoặc dùng ←/→ khi tab có focus, **thì** chuyển sang Phiên đó trong một thao tác; Phiên kia vẫn sống, giữ terminal và Tab tệp.
- **Cho** nút ✕ trên tab, **khi** bấm, **thì** mở hộp Disconnect của FR-64 cho đúng Host đó (vùng bấm ≥ 28 px, aria-label ghi tên Host). Ngắt Host đang chọn thì tự chuyển sang Phiên còn lại.
- **Cho** ⌘O hoặc *+ Host*, **thì** ô tìm Host mở đè lên màn hiện tại, không rời màn.
- Chú thích trên tab ghi trạng thái đầy đủ (*connected · programs keep running on the host · ends in …*); không có chip trạng thái khi *Connected* (FR-63).
Prototype: `../prototype-persona-2026-11-20/index.html?start=ops` → SSH.
- **Đã làm 23/11, chưa phát hành:** hàng tab Host ở trên cùng trang SSH (`ssh/js/tab-host.js`), bộ chọn Host và *Open Sessions* rời thanh bên của shell, thanh bên chỉ còn Explorer. Mỗi tab: biểu tượng máy, chấm trạng thái (xanh khi *Connected*, vàng khi nối lại, đỏ khi đứt — giữ chấm xanh theo kết luận persona và Q-S2), tên Host chữ mono, số terminal; title và aria-label ghi đủ *Connected · Keeps running on Host · 3 h 59 m left · 2 terminals*. Host đang nối chưa có Phiên là tab *connecting…* (hay *restoring…*) không có ✕. ✕ (28×28, aria-label *Disconnect <Host>*) và Delete trên tab mở hộp Disconnect của FR-64 cho đúng Host đó, không chuyển Host; AC-180 chuyển từ hàng Open Sessions sang ✕ này. ←/→, Home/End chuyển Phiên và giữ focus trên hàng tab; bấm chuột thì chuyển rồi vào terminal như cũ. *+ Host ⌘O* gửi ⌘O cho shell, ô tìm Host mở đè lên màn SSH. Nút Connections (FR-104) dời từ cụm Session sang cuối hàng tab Host. Đo: `tests/tab_host.test.cjs` (9), `tests/e2e_htab_wk.sh` trên WebKit thật với hai Host (phím ←/→ thật), `tests/e2e_dong_phien.sh` và `tests/e2e_b2_bam.sh` trên Chrome đã sửa theo hàng mới.
  Còn thiếu: hàng tab Host chiếm thêm một hàng 38 px (prototype thay tiêu đề trang bằng hàng này; trang SSH không có tiêu đề để thay). Host đã ngắt nhưng terminal còn chạy trên Host (tmux) không có tab, chỉ mở lại qua ⌘O hay màn rỗng. Kéo đổi thứ tự tab Host chưa có. Giờ còn lại < 30 phút chưa tự hiện trên tab (vẫn theo FR-63: < 15 phút ở cụm Session).

- **Cho** một Phiên đang mở, **khi** nhìn thanh bên, **thì** trên cùng là bộ chọn Host (tên, chấm trạng thái, ▾), ngay dưới là Explorer; danh sách "Other Hosts" không còn trên thanh bên.
- **Cho** bộ chọn Host, **khi** bấm, **thì** hiện danh sách Phiên đang mở (tên, trạng thái, giờ còn lại) và mục *Open Host… ⌘O*; chọn một Phiên là chuyển trong một lần bấm.
- **Cho** một Phiên đang kết nối trong danh sách *Open Sessions*, **khi** nhìn hàng đó, **thì** có nút × *Disconnect* (luôn thấy, vùng bấm ≥ 28 px, có aria-label ghi tên Host); bấm × hoặc Delete khi hàng đang focus mở hộp thoại Disconnect của FR-64 cho đúng Host đó, kể cả khi Host đó không phải Host đang chọn; bấm × không chuyển Host. Thêm theo góp ý của Phương 17/11 tối, chưa ký (AC-180).
- **Cho** thanh bên, **khi** kéo mép phải, **thì** rộng được từ 220 đến 520 px, Jig nhớ độ rộng qua lần mở sau.
- **Cho** đường dẫn dài hơn ô, **khi** hiện ở đầu Explorer, **thì** hiện dạng breadcrumb cắt ở giữa (`~/projects/…/cfm-devops-console`), giữ thư mục đầu và cuối; rê chuột thấy đường đầy đủ; bấm một đoạn là đi tới thư mục đó.
- **Cho** tên tệp bị cắt, **khi** rê chuột, **thì** thấy tên đầy đủ trong ≤ 500 ms.
- **Cho** các thao tác của Cây tệp (ẩn hiện tệp ẩn, lên thư mục cha, tải lại, tải lên), **khi** nhìn đầu Explorer, **thì** mỗi thao tác có biểu tượng kèm tooltip và có trong menu `…` bằng chữ (G-4).

#### FR-63: Trạng thái Phiên chỉ hiện khi có chuyện (sửa 17/11 tối)
*20/11:* chỉ báo kết nối dịch vụ (FR-104) cũng gộp thành một nút trên cùng thanh này, nên màn SSH chỉ còn một thanh trạng thái. Prototype: `../prototype-persona-2026-11-20/index.html?start=ops`, mục SSH.
Realizes G-8, G-9. Sửa theo quyết định của Phương ngày 17/11 tối, thay bản đầu (thanh Phiên luôn ghi chữ *Connected*, *Keeps running on Host*, giờ còn lại). Lý do: hàng thanh Phiên riêng tốn một hàng chiều cao mà không mang tin gì khi mọi thứ ổn; nút Ports trùng tab Ports của FR-67.
- **Cho** màn SSH có Phiên, **khi** nhìn vùng chính, **thì** không còn hàng thanh Phiên riêng: Commands và *Session ▾* nằm ở mép phải hàng tab trên cùng (hàng Tab tệp nếu có tệp mở, hàng tab của panel nếu không); không có nút Ports ngoài tab Ports.
- **Cho** Phiên đang *Connected*, **khi** nhìn hàng tab, **thì** không có phần tử trạng thái nào hiện ra (không chấm xanh, không chữ); trạng thái đầy đủ (*Connected*, *Keeps running on Host* hoặc *Stops when disconnected*, giờ còn lại) đọc được ở dòng đầu menu *Session ▾*.
- **Cho** Phiên *Reconnecting (n of 8)* hoặc *Disconnected*, **khi** nhìn hàng tab, **thì** có một chấm (đỏ khi đứt, màu cảnh báo khi đang nối lại) với tên trạng thái bằng chữ ở title và aria-label; bấm chấm là Reconnect hoặc mở menu Session; dải FR-66 vẫn hiện.
- **Cho** giờ còn lại của Phiên, **khi** dưới 15 phút, **thì** hiện giờ còn lại màu cảnh báo và nút Extend ở mép phải hàng tab; trên 15 phút thì không hiện.
- **Cho** cửa sổ 1024 px và hàng tab tràn, **khi** nhìn, **thì** phần điều khiển bên phải không bị đẩy ra ngoài; tab cuộn ngang (AC-31).

#### FR-64: Menu Session gom thao tác của Phiên, xác nhận bằng hộp thoại
Realizes G-2, G-3, G-11.
- **Cho** thanh Phiên, **khi** bấm *Session ▾*, **thì** menu có: Reconnect (chỉ khi đứt), Extend…, Disconnect, End on Host; mỗi mục một dòng mô tả hậu quả ngắn (vd *Terminals keep running on the Host*).
- **Cho** Disconnect hoặc End on Host, **khi** chọn, **thì** mở hộp thoại có tiêu đề, câu hậu quả có số (*2 terminals will keep running on lab-cfm-remote*), nút hành động ghi đúng động từ; Enter là đồng ý, Esc là thôi; không còn bấm hai lần trong 3 giây cho thao tác Phiên.
- **Cho** End on Host, **khi** hộp thoại mở, **thì** nút hành động dùng vai nguy hiểm và không được chọn sẵn; Enter không kích hoạt nút đó, phải bấm hoặc Tab tới `[ASSUMPTION]`.
- **Cho** người dùng gõ phím, **khi** Bảng lệnh mở, **thì** vẫn có *Disconnect Session* và *End on Host* như hiện nay.

#### FR-65: Panel terminal ở dưới, Tab tệp ở trên, gộp lên được (cách A)
Realizes G-1, G-12. Mỗi Host có một ttyd nên mỗi lúc chỉ hiện một terminal; vì vậy terminal đi theo **nhóm**: cả nhóm ở panel dưới, hoặc cả nhóm lên chung hàng tab với tệp. Không có lúc nào thấy hai terminal cùng lúc (đó là cách B, xem mục 6).
- **Cho** một Phiên có tệp đang mở và bố cục *panel*, **khi** nhìn vùng chính, **thì** thấy cùng lúc Tab tệp ở trên và panel terminal ở dưới; không có tab nào mang tên Host.
- **Cho** panel terminal, **khi** nhìn hàng tab của panel, **thì** thấy mọi terminal và nút `+` mà không phải bấm gì trước; thêm terminal là một lần bấm.
- **Cho** đường kẻ giữa hai vùng, **khi** kéo, **thì** panel cao từ 120 px đến hết vùng; bấm đúp đường kẻ hoặc Cmd+J là ẩn/hiện panel; Jig nhớ chiều cao.
- **Cho** không có tệp nào mở, **khi** mở Host, **thì** panel terminal chiếm cả vùng chính.
- **Cho** bố cục *panel*, **khi** kéo một tab terminal thả lên hàng Tab tệp, hoặc bấm nút *Move terminals next to your files* ở hàng tab của panel, hoặc chạy lệnh *Move Terminals to Editor Area* trong Bảng lệnh, **thì** bố cục thành *editor*: mọi tab terminal (và tab Ports nếu đang mở) nằm sau các Tab tệp trên cùng một hàng, panel biến mất, terminal vừa kéo được chọn. Lúc đang kéo, hàng Tab tệp tô viền để báo chỗ thả.
- **Cho** bố cục *editor*, **khi** kéo một tab terminal xuống vùng thả hiện ra ở nửa dưới (*Drop to move terminals back to the panel*), hoặc bấm *Terminals to panel* ở cuối hàng tab, hoặc Cmd+J, hoặc lệnh *Move Terminals to Panel*, **thì** bố cục về *panel*, terminal vừa chọn vẫn là terminal đang hiện.
- **Cho** bố cục *editor*, **khi** bấm `+` ở hàng tab, Cmd+T, hoặc Ports trên thanh Phiên, **thì** terminal mới hoặc tab Ports mở trên chính hàng đó, không bật lại panel.
- **Cho** một Host, **khi** đóng rồi mở lại Jig hoặc chuyển Host, **thì** Jig nhớ bố cục *panel* hay *editor* của từng Host.
- **Cho** chuyển bố cục, **khi** khung terminal đổi chỗ, **thì** terminal không mất chữ, không chạy lại lệnh; được phép chớp tối đa 1 s vì iframe ttyd nạp lại, tmux giữ nguyên cửa sổ và lịch sử.
- **Cho** các phím tắt hiện có (Cmd+T terminal mới, Cmd+W đóng, Cmd+Shift+[ và ] chuyển terminal, Ctrl+Tab chuyển Tab tệp, Cmd+J), **khi** dùng ở cả hai bố cục, **thì** vẫn chạy như phụ lục A của PRD gốc; ở bố cục *editor* Ctrl+Tab đi qua cả tab tệp lẫn tab terminal.
- Giữ một ttyd cho mỗi Phiên, mỗi terminal một cửa sổ tmux như AC-27; chỉ đổi chỗ hiện.

#### FR-65b: Bớt hàng cho vùng làm việc (thêm 18/11)
Phương chốt 18/11, theo đề xuất sau AC-150. Làm ở AC-151 (hàng đường dẫn) và AC-152 (hàng tab của panel).
- **Cho** một Tab tệp đang xem, **khi** nhìn vùng chính, **thì** không còn hàng đường dẫn riêng (34 px): đường đầy đủ ở tooltip của tab và ở dòng đầu menu `…`; cỡ tệp, số dòng, *Source*/*Preview* và `…` nằm trên hàng Tab tệp, trước cụm Commands, Session ▾; thân tệp cao thêm ≥ 30 px ở 1280 và 1024.
- **Cho** hàng Tab tệp tràn, **khi** nhìn ở 1024 với nhiều tệp, **thì** cỡ tệp, số dòng là thứ ẩn trước, rồi mới đến chữ của *Source* (còn biểu tượng); tab cuộn ngang (AC-31), các nút không bị đẩy ra ngoài.
- **Cho** bố cục *panel* chỉ có một terminal và tab Ports không mở, **khi** nhìn panel, **thì** không có hàng tab của panel (38 px); terminal chiếm cả panel; cách thêm terminal (Cmd+T, `+`), mở Ports, thu gọn panel vẫn có: `+` và các nút của panel nằm nổi ở góc trên phải panel, hiện rõ khi rê hoặc focus và luôn có vùng bấm ≥ 28 px.
- **Cho** thêm terminal thứ hai hoặc mở Ports, **khi** panel đổi, **thì** hàng tab của panel hiện lại ngay, không chớp terminal, iframe ttyd không đổi chỗ trong DOM; đóng về một terminal thì hàng ẩn lại.
- **Cho** đường kẻ giữa tệp và panel, **khi** hàng tab panel ẩn, **thì** vẫn kéo được, bấm đúp hay Cmd+J vẫn ẩn/hiện panel.

#### FR-66: Dải báo kết nối trên vùng đang xem
Realizes G-10.
- **Cho** kết nối đứt, **khi** đang xem Tab tệp hay terminal, **thì** trong ≤ 3 s xuất hiện dải ngang ngay dưới thanh Phiên: *Connection lost. Reconnecting (n of 8)… Programs keep running on the Host.* và nút *Reconnect now*.
- **Cho** Host không có tmux, **khi** đứt, **thì** dải ghi *Programs in the terminals have stopped* thay cho câu giữ chạy.
- **Cho** tự nối lại xong, **khi** mọi tab hết dấu đứt, **thì** dải đổi sang *Reconnected* màu ok trong 3 s rồi tắt.
- **Cho** đã thôi tự nối (hết 8 lần), **khi** nhìn dải, **thì** ghi *Could not reconnect* với nút Reconnect, không tự tắt.

#### FR-67: Ports thành tab trong panel dưới
Realizes G-13.
- **Cho** panel dưới, **khi** bấm tab *Ports*, **thì** thấy bảng: cổng đang chuyển (cổng Mac, cổng Host, kiểu, giữ mỗi lần mở, nút Stop), rồi cổng đang nghe trên Host với nút Forward; không còn popover trôi trên terminal.
- **Cho** số cổng đang chuyển > 0, **khi** nhìn thanh Phiên và tab Ports, **thì** có huy hiệu số cổng.
- **Cho** chuyển cổng tuỳ chỉnh, **khi** bấm *Add port*, **thì** biểu mẫu mở tại chỗ trong bảng, mặc định Local forward, ô cổng Host điền sẵn bằng cổng Mac.

#### FR-68: Màn rỗng có hành động
Realizes G-14.
- **Cho** chưa mở Host nào, **khi** vào màn SSH, **thì** thấy ô tìm Host, danh sách Host gần đây (tối đa 5, theo lần mở gần nhất) có nút Open, rồi mọi Host; phím tắt chỉ là chữ phụ.
- **Cho** câu giải thích dưới màn rỗng, **khi** đọc, **thì** đúng với AC-114: *Terminals keep running on Hosts that have tmux, even after you disconnect.*

#### FR-69: Đóng tab chưa lưu và thao tác tệp nguy hiểm dùng hộp thoại
Realizes G-11.
- **Cho** đóng Tab tệp chưa lưu, tải lại khi có thay đổi, ghi đè khi xung đột, **khi** thực hiện, **thì** dùng cùng hộp thoại của FR-64 với ba nút *Save*, *Discard*, *Cancel* (đóng) hoặc hai nút (các trường hợp còn lại); không còn bấm hai lần.
- Giữ lời hứa của FR-21 (PRD gốc): không có đường nào làm mất chữ chỉ bằng một lần bấm vội.

#### FR-70: Tách HTML, CSS, JS của màn SSH khỏi `devops_cau.py`
Việc nền, làm đầu tiên. Lộ trình 6/11 đã nêu; phase này sửa gần hết trang SSH nên không thể tiếp tục sửa chuỗi JS một dòng dài hàng nghìn ký tự.
- **Cho** trang `/ssh`, **khi** đọc mã, **thì** HTML, CSS, JS nằm ở tệp riêng trong `ssh/` (vd `ssh/trang.html`, `ssh/trang.js`, `ssh/trang.css`), cầu chỉ nhúng lúc khởi động như `ui/` hiện nay (CSP inline không đổi).
- **Cho** `make check`, **khi** chạy, **thì** có `node --check ssh/trang.js`.
- **Cho** mọi test hiện có của màn SSH, **khi** chạy sau khi tách, **thì** kết quả như trước khi tách (tách không đổi hành vi, commit riêng).

#### FR-79: Mở Claude ở thư mục trong Cây tệp (thêm 17/11)
Phương yêu cầu ngày 17/11. Đã làm ở AC-119, Jig 1.10.0.
- **Cho** một hàng thư mục trong Cây tệp, **khi** rê chuột hay focus, **thì** có nút ✻ (vùng bấm 28 px) *Open Claude here*; bấm mở một terminal mới chạy Claude với thư mục làm việc là thư mục đó. Bảng lệnh có *Open Claude in Folder*.

#### FR-80: Bấm chuột giữa để đóng tab (thêm 17/11)
Phương yêu cầu ngày 17/11. Đã làm ở AC-120, Jig 1.10.0.
- **Cho** một Tab tệp hay tab terminal, **khi** bấm chuột giữa vào bất kỳ chỗ nào của tab, **thì** tab đóng như bấm ×; Tab tệp chưa lưu thì mở hộp thoại của FR-69 thay vì đóng.
- **Sửa 25/11** (Phương: «Làm gọn lại action đóng terminal … việc hiện nút close sau khi ấn button x k phù hợp với trải nghiệm»): × của tab terminal không còn đổi thành *Close?* chờ bấm lần hai. ×, chuột giữa, ⌘W và *Close* ở menu chuột phải cùng một đường: cầu hỏi Host tab có đang chạy lệnh (như AC-189 của cửa sổ riêng, hạn 1,5 s). Shell rảnh, hay tab đã đứt, thì đóng luôn; đang chạy lệnh thì hộp *Close <tab>?* nêu lệnh, *Cancel* chọn sẵn, *Close Terminal* vai nguy hiểm; không dò được (Host không có tmux) thì vẫn hỏi, không đóng mù. Trong lúc hỏi Host tab mờ và × khoá, nên bấm đúp hay ⌘W liền tay không đóng nhầm tab khác. Đo: `tests/ssh_trang.test.cjs` (4 ca), WebKit thật `tests/e2e_dong_term_wk.sh` (tmux trên Host thật).

#### FR-138: Đóng nhiều Tab tệp một lần (thêm 25/11)
Phương yêu cầu ngày 25/11: «thêm tính năng close all file hoặc close all right hoặc close all left ở 1.20 luôn nhé». AC-209. Hàng Tab tệp chỉ có tệp (FR-65) nên ba lệnh này không bao giờ đóng terminal.
- **Cho** một Tab tệp, **khi** bấm chuột phải (hay Shift+F10, phím Menu), **thì** mở menu: *Close* ⌘W, *Close All to the Left*, *Close All to the Right*, *Close All Files*. Bên đó không còn tab thì mục mờ, kèm lý do. Esc trả con trỏ về tab.
- **Cho** Bảng lệnh ⌘⇧P, **thì** có *Close All Files*, *Close Files to the Left*, *Close Files to the Right*, tính theo tệp đang xem; không có tệp nào thì báo, không làm gì.
- **Cho** trong số sắp đóng có tệp chưa lưu, **thì** hỏi một lần cho cả nhóm, kể tên tệp (tối đa 5, còn lại là *and N more*): *Save All* (Enter), *Discard All* (vai nguy hiểm, không chọn sẵn), *Cancel* hay Esc: không đóng tab nào, kể cả tab đã lưu.
- **Cho** *Save All*, **thì** lưu lần lượt; tệp lưu được và tệp không đổi thì đóng; tệp xung đột, mất trên Host hay lưu lỗi thì **ở lại**, đưa tệp đầu tiên như vậy ra trước, và có câu báo còn mấy tệp. Không bao giờ ghi đè khi xung đột, không mất chữ.
- **Cho** tệp đổi thêm chữ trong lúc đang lưu, Host đổi, hay tab được mở thêm, đóng bớt lúc hộp đang hỏi, **thì** chỉ đóng đúng những tab trong nhóm lúc bấm và không còn chữ chưa lưu.
- **Cho** tab đang xem bị đóng, **thì** tab được bấm chuột phải thành tab đang xem (Left, Right); đóng hết thì về terminal như khi đóng tab tệp cuối. Tab đang xem không bị đóng thì không đổi, chỗ cuộn giữ nguyên.
- Đóng từng tab như cũ (×, chuột giữa, ⌘W) không đổi. Tab terminal không có ba lệnh này.

#### FR-82: Gõ tiếng Việt bằng bộ gõ ngoài trong terminal (thêm 17/11)
Phương báo lỗi ngày 17/11: GoTiengViet nuốt chữ. Đã làm ở AC-130, Jig 1.11.2.
- **Cho** bộ gõ ngoài không dùng chữ tạm (GoTiengViet, EVKey, OpenKey, UniKey Mac; Backspace × n rồi phím Unicode, một phím có thể mang nhiều chữ), **khi** gõ *tieengs Vieejt* vào terminal ở mọi nhịp từ 0 đến 40 ms, **thì** Host nhận đúng *tiếng Việt*, không mất, không gửi đôi chữ nào.
- **Cho** Telex của macOS (chữ tạm), **khi** gõ, **thì** các ca AC-1, AC-2, AC-3, AC-23, AC-38, AC-84 vẫn đúng.

#### FR-85: Tab gợi ý thư mục ở ô Go to Folder (thêm 18/11)
Phương yêu cầu ngày 18/11: «thêm tính năng ở ô url của explorer ghi nhấn tab có ra folder suggest». Ô là `#st-duong` (menu `…` → *Go to Folder…*, hay bấm vào vệt đường dẫn). Hành vi như Tab của shell và *Go to Folder* của Finder. Làm ở AC-181.
- **Cho** ô Go to Folder đang mở trên một Host, **khi** nhấn Tab, **thì** Jig đọc thư mục cha (phần tới dấu `/` cuối) trên Host đó và chỉ xét thư mục con, không xét tệp; tiền tố là phần sau dấu `/` cuối; khớp đúng hoa thường trước, không có mục nào thì khớp không phân biệt hoa thường; thư mục ẩn chỉ được xét khi tiền tố mở bằng dấu chấm; `~` và `~/…` tính từ thư mục nhà, đường không có `/` nào tính từ thư mục nhà (như `/ssh/thu-muc`).
- **Cho** đúng một thư mục khớp, **khi** nhấn Tab, **thì** ô thành `cha/ten/`, con trỏ ở cuối, không mở danh sách; nhấn Tab lần nữa là gợi ý cấp kế.
- **Cho** nhiều thư mục khớp, **khi** nhấn Tab, **thì** ô điền phần chung dài nhất của các tên và ngay dưới ô mở danh sách gợi ý (role `listbox`, ô là `combobox` có `aria-expanded`, `aria-activedescendant`); hiện tối đa 50 mục, nhiều hơn thì ghi *n more. Keep typing to narrow.*
- **Cho** danh sách đang mở, **khi** nhấn Tab hay ↓, **thì** chọn mục kế (vòng về đầu); Shift+Tab hay ↑ chọn mục trước; **khi** nhấn Enter lúc có mục đang chọn, **thì** ô thành `cha/ten/`, danh sách đóng, focus vẫn ở ô; Enter khi không có mục chọn đi tới thư mục như cũ; bấm chuột vào một mục cũng điền như Enter, ô không mất focus.
- **Cho** danh sách đang mở, **khi** nhấn Esc, **thì** chỉ danh sách đóng; Esc lần nữa mới rời ô. Tab không bao giờ đưa focus ra khỏi ô khi ô đang mở; Esc là đường ra, không bẫy bàn phím.
- **Cho** gõ tiếp khi danh sách đang mở, **khi** chữ đổi, **thì** danh sách lọc lại từ lần đọc trước nếu thư mục cha không đổi, không còn mục nào hay thư mục cha đổi thì đóng.
- **Cho** không thư mục nào khớp, thư mục cha không đọc được hay cầu không trả lời, **khi** nhấn Tab, **thì** chữ trong ô không đổi và dưới ô có một câu ngắn (*No folders match.* hay câu lỗi của cầu) ở vùng `role=status`; không văng.
- **Cho** gõ nhanh hay nhấn Tab liên tiếp, **khi** câu trả lời của lần hỏi trước tới sau, **thì** nó bị bỏ (mỗi lần hỏi có số thứ tự; gõ, Tab, rời ô đều tăng số).
- Danh sách dùng token sẵn có (`--surface`, `--line-strong`, `--accent-soft`, `--accent-ink`, `--hover`), lớp `j-menu`, đúng ở cả theme sáng và tối.

#### FR-86: Nút Claude thay nút Commands trên hàng tab (thêm 18/11)
Phương yêu cầu 18/11: *thêm biểu tượng claude thay cho nút command. nhấn vào đấy thì mở 1 session claude ở folder mà explorer đang trỏ đến.* Làm ở AC-182.
- **Cho** màn SSH có Phiên, **khi** nhìn cụm ở mép phải hàng tab trên cùng, **thì** ở chỗ nút *Commands* cũ là nút biểu tượng Claude (✻, như nút *Open Claude here* của Cây tệp, màu theo token nên đúng ở cả hai theme), vùng bấm ≥ 28 px; title và aria-label là *New Claude session in <thư mục>*, với thư mục là chỗ Explorer đang trỏ (chưa có thì *your home folder*), đổi theo khi Explorer đổi thư mục.
- **Cho** nút Claude, **khi** bấm, **thì** mở một tab terminal mới chạy Claude với thư mục làm việc là thư mục Explorer đang trỏ, như *Open Claude in Folder* (AC-119); Explorer chưa có đường thì ở home.
- **Cho** lệnh lưu sẵn (nút Commands cũ), **khi** cần dùng, **thì** vẫn có đường vào: menu *Session ▾* có mục *Saved Commands…* mở bảng lệnh lưu sẵn như trước; Bảng lệnh vẫn có *Insert Saved Command* và *Manage Saved Commands*.

#### FR-87: Nhớ thư mục Explorer theo từng Host (thêm 18/11)
Phương yêu cầu 18/11: *lưu phần đường dẫn explorer kể cả khi end session.* Làm ở AC-183.
- **Cho** Explorer đang trỏ một thư mục của Host, **khi** Disconnect, End on Host, Phiên hết hạn, rồi mở lại Host đó, **thì** Explorer vào lại đúng thư mục đó, không về home.
- **Cho** đã thoát rồi mở lại Jig, hay cầu khởi động lại, **khi** mở lại Host, **thì** Explorer vẫn vào thư mục đã nhớ của Host đó; mỗi Host nhớ thư mục riêng.
- **Cho** thư mục đã nhớ không còn hay không đọc được trên Host, **khi** mở lại Host, **thì** Explorer về home và báo một câu *Could not open <thư mục> on <Host>, so Explorer shows your home folder.*, trang không văng; thư mục nhớ thành home.
- **Cho** chọn *Reopen* không gian lần trước (AC-93), **khi** khong-gian.json có thư mục cây, **thì** thư mục đó thắng thư mục đã nhớ.
- Lưu ở đâu: localStorage của trang SSH (khoá `jig-cay`, `{Host: đường}`), đọc ghi qua `nhoDoc`/`nhoGhi` có try/catch, như bố cục *panel*/*editor* của từng Host (`jig-bo-cuc`). Không để ở cầu: `khong-gian.json` là "không gian lần trước" cho *Reopen*, bị xoá có chủ ý khi người dùng tự ngắt (`ws_drop`), đổi nghĩa tệp đó thì Reopen hiện cả Host đã ngắt; thêm tệp mới ở cầu thì phải thêm đường POST, biến CAU_* và test cầu chỉ để giữ một chuỗi mà trang đã giữ được. localStorage của WKWebView còn qua thoát mở lại app và cầu khởi động lại, vì gốc trang (`127.0.0.1:8301`) không đổi; cầu thử ở cổng khác có localStorage riêng nên không ghi đè của người dùng. Đổi lại: nhớ theo máy Mac và theo cổng cầu, không theo Host trên máy khác.

#### FR-91: Xem trước Markdown giãn hết bề ngang (thêm 18/11)
Phương báo 18/11: *nó chỉ có 1 khoảng màn hình được dựng căn giữa. tôi muốn khi mở phải full screen để hiển thị.* Trước đây `moCss()` ở `ssh/js/tep.js` đặt `body{margin:0 auto;max-width:860px}`, nên trên màn rộng nội dung dồn thành một cột giữa, hai bên trống. Làm ở AC-188.
- **Cho** mở một tệp `.md` ở chế độ Preview, **khi** vùng xem rộng hơn 860 px, **thì** chữ, bảng, khối mã giãn theo hết bề ngang vùng xem, chỉ chừa lề 32 px hai bên; không còn cột căn giữa.
- **Cho** vùng xem thay đổi bề ngang (kéo thanh bên, ẩn thanh bên, cửa sổ full screen macOS), **khi** đang xem Preview, **thì** nội dung giãn theo bề ngang mới.
- Ảnh vẫn giữ `max-width:100%` để không tràn ngang.

### Thêm 23/11 từ đánh giá theo persona (mục 9)

#### FR-112: Lệnh nào có phím cũng có lối bấm chuột
Ba persona đều tìm tệp và tìm chữ trong thư mục bằng `grep` ở terminal, vì không thấy lối vào trong giao diện. FR-12 và FR-14 có làm, nhưng chỉ qua ⌘P và ⌘⇧F.
- **Cho** đầu Explorer, **thì** có nút tìm (biểu tượng kèm chữ) mở *Go to File…* (FR-12) và *Find in Folder…* (FR-14); menu `…` của Explorer và menu chuột phải của thư mục có cả hai mục, ghi kèm phím.
- **Cho** *Find in Folder…* mở từ menu chuột phải của một thư mục, **thì** phạm vi tìm là thư mục đó; kết quả là danh sách bấm được, mở thẳng tới dòng.
- **Cho** mọi lệnh có phím trong Phụ lục A của PRD gốc, **thì** có ít nhất một lối chuột (nút, menu hay Bảng lệnh). Test liệt kê lệnh có phím và tìm lối chuột của từng lệnh; thiếu một lệnh là trượt.
- **Cho** màn rỗng ghi *⌘⇧P all commands*, **thì** cạnh đó có nút *All commands* bấm được.
- **Đã làm 23/11, chưa phát hành:** nút *Find* (biểu tượng kèm chữ) ở đầu Explorer mở menu *Go to File… ⌘P* và *Find in Folder… ⌘⇧F*. Menu `…` và menu chuột phải có hai mục đó. *Find in Folder…* từ menu chuột phải tìm trong đúng thư mục ấy (`timGoc`, `moTimTai` ở `shell.html`). Màn rỗng có nút *All commands*, gửi `{jig:'phim', k:'cmd+shift+p'}` lên khung. Mọi lệnh có phím khác tới được bằng chuột qua Bảng lệnh, vì Bảng lệnh mở được từ menu *Go* của app (`PHIM_MENU`) và từ nút ấy. Test ở `tests/cay.test.cjs` (ca FR-112).

#### FR-113: Câu báo sau Disconnect nói đúng chuyện đã xảy ra
Sau *Disconnect*, màn hiện *The Session on srv ended.*, ngay sau hộp hứa *2 terminals will keep running*. Hai persona đọc ra là mình vừa tắt hết.
- **Cho** Host có tmux, **khi** *Disconnect* xong, **thì** màn ghi *Disconnected from srv. 2 terminals still running.* kèm nút *Open*; hàng của Host trong *Recent* có nhãn *2 running*.
- **Cho** *End on Host* xong, **thì** màn ghi *Ended everything on srv.*; chữ *ended* chỉ dùng ở đây và khi hết mốc tự tắt.
- **Cho** Host không có tmux, hoặc Mac chạy *Continue without tmux* (FR-109), **thì** hộp *Disconnect* nói *Your terminals will stop*, không hứa chạy tiếp.
- **Đã làm 23/11, chưa phát hành:** `ketThuc(h, ly)` nhận lý do từ `lamHop` (`giu`, `ngat`, `het`); câu *Disconnected from srv. 2 terminals still running.* có nút *Open*. Nhãn ở *Recent* đã có từ AC-160, ghi *2 terminals running*. Test ở `tests/ssh_trang.test.cjs` và `tests/ssh_hanh_vi.test.cjs` (ca FR-113). **Còn thiếu:** nhánh *Continue without tmux* chờ FR-109; cửa sổ tách (`ssh/tach`) vẫn ghi *The Session on srv ended.* vì nó không biết lý do.

#### FR-114: Mở lại Host khôi phục đủ, và nói đang khôi phục
Mở lại thì 1–2 giây đầu chỉ có một terminal trống ở `~`, rồi các tab mới về. Tab Claude mất tên thành *Terminal 3*. Các Tab tệp đang mở mất.
- **Cho** mở lại Host còn phiên tmux, **thì** cho tới khi mọi tab về, vùng terminal ghi *Restoring 2 terminals…*; không hiện terminal trống nào trong lúc đó.
- **Cho** tab đã có tên (ví dụ *claude · srv-proj*), **thì** tên giữ nguyên sau khi mở lại.
- **Cho** đóng một tab terminal, **thì** các tab khác giữ nguyên số và tên, không đánh số lại.
- **Cho** lúc ngắt có Tab tệp đang mở, **thì** mở lại Host thì các Tab tệp đó mở lại đúng thứ tự (nội dung đọc lại từ Host; chữ chưa lưu vẫn theo FR-13).
- **Đã làm 23/11, chưa phát hành:** tên tab ghi vào tuỳ chọn `@jig_ten` của phiên tmux trên Host (`script_host_tmux_name`), đi theo phiên khi nhận lại. Lệnh Host báo tên về trong mốc tiêu đề dạng `tmux:<hex>`, cầu đặt lại tên ở Mac (`sync_tab_names` ở `cau/ssh/mac_tmux.py`). Số *Terminal N* gắn với tab từ lúc nó xuất hiện (`soTab`), đóng tab không đánh số lại. Mở Host còn phiên (GIU) thì vùng terminal ghi *Restoring N terminals…* và ẩn terminal tới khi đủ số, tối đa 20 giây. Tab tệp lúc Phiên thôi được nhớ và mở lại theo thứ tự khi mở lại Host. Test: `tests/ssh_giu.py` (tmux thật, 5 ca FR-114), `tests/ssh_hanh_vi.test.cjs` (3 ca FR-114).

#### FR-115: Tệp log mở để đọc, sửa phải chủ động
P-LEAD vào đọc log, lỡ gõ một từ và chữ đi thẳng vào `app.log`, hiện *Unsaved / Save*. Thanh Find còn có ô *Thay hết*.
- **Cho** tệp `.log`, tệp trong thư mục tên `log`/`logs`, hoặc tệp đang được ghi tiếp, **khi** mở, **thì** ở chế độ chỉ đọc với nút *Edit*; thanh Find không có ô Replace cho tới khi bấm *Edit*.
- **Cho** tệp Markdown mở ở *Preview*, **thì** nút sang chế độ sửa ghi *Edit*, không ghi *Source*.
- **Cho** thanh Find, **thì** chữ bằng tiếng Anh như phần còn lại của app (*Next*, *Previous*, *Match case*) và có đếm *1/3*.
- **Đã làm 23/11, chưa phát hành:** tệp `.log`, `.out`, `.log.N` và tệp nằm ngay trong thư mục `log/` hay `logs/` mở chỉ đọc, có nút *Edit* (`khoaLog`, `moKhoa` ở `ssh/js/soan.js`). Host không cho sửa thì vẫn là lý do cũ, không có *Edit*. Thanh Find của CodeMirror đổi sang tiếng Anh và có ô đếm *i/n* (`demTim` ở `ssh_cm/entry.js`, đã dựng lại `ssh_cm.js` trên Mac). Ô Replace ẩn khi chỉ đọc, bấm *Edit* thì Find mở lại có Replace. Markdown ở *Preview* ghi *Edit*. Test đơn vị ở `tests/ssh_hanh_vi.test.cjs` (ca FR-115). **Còn thiếu:** nhận ra «tệp đang được ghi tiếp» (cầu chưa báo); đếm và Replace mới chỉ đo bằng e2e.

#### FR-116: Terminal mới mở ở thư mục đang làm
Nút `+` mở terminal ở `~`, còn ✻ mở ở thư mục của Explorer; lệnh đầu tiên của P-DEV trượt vì sai thư mục.
- **Cho** Explorer đang ở một thư mục, **khi** bấm `+` hay ⌘T, **thì** terminal mới mở ở thư mục đó; chú thích của nút ghi đường đầy đủ.
- **Cho** muốn mở ở `~`, **thì** có mục *New Terminal at Home* trong menu của `+` và trong Bảng lệnh.
- **Đã làm 23/11, chưa phát hành:** `tabLam('moi')` không nói thư mục thì lấy thư mục của Explorer (`thuMucClaude`), nên `+`, ⌘T và nút *New Terminal* của khối cửa sổ phụ cùng một chỗ. Chú thích của `+` ghi đường đầy đủ. *New Terminal at Home* có ở menu chuột phải của `+` và Bảng lệnh. Test ở `tests/ssh_hanh_vi.test.cjs` (ca FR-116).

#### FR-117: Không tự đưa con trỏ vào terminal khi người dùng đang gõ ở chỗ khác
Trang tự nối lại Host và kéo focus vào terminal đúng lúc P-OPS gõ tìm Host; chữ `srv` chạy thành lệnh shell (*zsh: command not found: srv*). Đây là rủi ro an toàn: chữ gõ ở chỗ khác có thể thành lệnh trên Host.
- **Cho** người dùng đang gõ trong một ô khác (tìm Host, Bảng lệnh, ô đường dẫn, Tab tệp), **khi** terminal nối lại hay trang tải lại, **thì** focus không đổi; terminal chỉ nhận focus khi người dùng bấm vào nó, chọn tab của nó hay mở nó bằng phím.
- **Cho** e2e trên WKWebView, **khi** gõ liên tục vào ô tìm Host trong lúc ép nối lại, **thì** shell trên Host không nhận ký tự nào (đếm lịch sử shell thử).
- Phím chuyển vùng (⌘⇧E vào Cây tệp, ⌘J terminal, ⌘⇧[ ] chuyển tab theo Phụ lục A) phải đo lại từ lúc focus đang ở terminal, trong WKWebView thật; cầu thử trên Chrome không tiêm `app/phim.js` nên không đo được (mục 9).
- **Đã làm 23/11, chưa phát hành:** nối lại WebSocket không còn gọi `term.focus()`; lần mở đầu và iframe ttyd tải xong nhường focus khi đang gõ ở ô khác (`dangGoNoiKhac`, `ssh/js/pty.js`). Test đơn vị ở `tests/pty_trang.test.cjs` (3 ca FR-117). **Còn thiếu:** e2e WKWebView đếm lịch sử shell, và đo lại phím chuyển vùng.

#### FR-118: Lối vào rõ nghĩa
- **Cho** đầu Explorer, **thì** có nút *Hide* (⌘B) để ẩn thanh bên; bấm biểu tượng SSH ở rail không còn là cách duy nhất (P-DEV ẩn được cây chỉ nhờ tình cờ).
- **Cho** nút Claude (FR-86), **thì** có chữ *Claude* cạnh ✻, không chỉ biểu tượng.
- **Cho** Cây tệp, **thì** cả cây là một điểm dừng Tab, bên trong đi bằng mũi tên (FR-27); các nút của từng hàng (`>_`, ✻, tải về) vào menu chuột phải và hiện khi rê chuột, không thành 4 điểm dừng Tab mỗi hàng.
- **Cho** menu *More* của Tab tệp, **thì** *Get from Host* đổi thành *Reload from Host* (thuật ngữ «Lấy bản trên Host» của PRD gốc giữ nguyên nghĩa).
- **Cho** ô đường dẫn `~` đầu Explorer, **thì** trông như ô nhập (viền, con trỏ chữ khi rê chuột).
- **Đã làm 23/11, chưa phát hành:** nút *Hide* ở đầu Explorer (`#st-an-ben`, gọi `anHienBen` như ⌘B). Nút Claude ghi *✻ Claude*. Cây là một điểm dừng Tab (`datLuot` ở `shell.html`), các nút `>_`, ✻, tải về của từng hàng có `tabIndex -1` và chỉ hiện khi rê chuột. Menu chuột phải thêm *Open Terminal in Folder* và *Download*. *Get from Host* đổi thành *Reload from Host*, lệnh Bảng lệnh thành *Reload File from Host*. Ô đường dẫn đã có viền và con trỏ chữ từ trước (`.st-vet`). Test ở `tests/cay.test.cjs` (ca FR-118), `tests/ssh_hanh_vi.test.cjs` (AC-182). Bộ dò e2e và Shield đã đổi theo chữ mới.

#### FR-119: Ports cập nhật ngay sau khi dừng tunnel
- **Cho** dừng một tunnel, **thì** danh sách *Listening* bỏ dòng đó ngay, và focus về hàng kế tiếp trong Ports (không rơi về đầu trang).
- **Đã làm 23/11, chưa phát hành:** *Stop* gỡ ngay dòng *Mac 8080* của tunnel ở *Listening* (`boNghe`), rồi hỏi lại Host (`congNghe`). Focus về nút đầu của hàng kế tiếp; hết hàng thì về hàng trước, không còn hàng thì về *Add port…* (`veSauDung`). Test ở `tests/ssh_hanh_vi.test.cjs` (ca FR-119).


## 5. Thước đo thành công
| Mã | Thước đo | Hiện nay | Mục tiêu | Cách đo, nguồn |
|---|---|---|---|---|
| SM-14 | Số lần bấm để thêm terminal khi đang xem tệp | 2 (tab Host, `+`) | 1 | Đếm trên `prototype.html` và kịch bản e2e mới |
| SM-15 | Số kiểu điều khiển khác nhau trên thanh trên màn SSH | 4 (chữ trơn, icon không chữ, nút viền, icon nguồn) | ≤ 2 (nút chữ, menu) | Liệt kê phần tử bấm được trong `#dau`, script e2e |
| SM-16 | Thời gian từ lúc đứt đến lúc màn hình báo, khi đang xem Tab tệp | không báo (G-10) | ≤ 3 s | e2e cắt master bằng `ssh -O exit` như lượt rà soát |
| SM-17 | Chiều cao nhỏ nhất của phần tử bấm được trên màn SSH | 22 px (hàng), 24 px (nút) | ≥ 28 px | `tests/ui_kiem.py` đọc token và computed style qua CDP |
| SM-18 | Phương tìm được Disconnect và End on Host mà không cần hỏi | phải hỏi (17/11) | có | Phương thử bản 1.10 trên Mac, ghi vào `.memlog.md` |
| SM-19 | Số tệp tên dài bị cắt mà không có cách thấy tên đầy đủ | mọi tên > 28 ký tự | 0 | e2e rê chuột trên Cây tệp với tệp tên 60 ký tự |
| SM-20 | Số việc SSH thường ngày người mới phải làm bằng lệnh vì không thấy lối trong app (tìm tệp, tìm chữ, mở terminal đúng thư mục) | 3 (23/11, P-DEV, P-LEAD) | 0 | Chạy lại vòng persona trên cầu thử (`prototype-persona-2026-11-20/agents/ssh-that.md`) |
| SM-21 | Ký tự gõ ở chỗ khác lọt vào shell khi terminal nối lại | ≥ 1 (23/11, P-OPS) | 0 | e2e của FR-117 |

## 6. Không làm
- Đổi bố cục Jenkins, Secret, Setup. Các màn đó chỉ nhận token mới (FR-61); làm lại bố cục là phase sau nếu Phương muốn.
- Chia đôi editor, mở hai tệp cạnh nhau, minimap, Git trong Explorer.
- Đổi cách terminal chạy (ttyd, tmux trên Mac, tmux trên Host). Phase này chỉ đổi chỗ hiện và cách báo.
- Framework hay bước build cho trang (React, bundler). Giữ trang tĩnh, CSP inline.
- **Cách B: tách từng terminal đi chỗ khác nhau, thấy hai terminal hoặc terminal cạnh tệp cùng lúc.** Cần ttyd thứ hai và phiên tmux nhóm (`new-session -t`) cho mỗi Host, thêm cổng và test. Để sau, chỉ làm nếu Phương cần xem hai terminal cùng lúc.

## 7. Phạm vi và thứ tự
Mỗi bước là một bản Jig dùng được, Phương thử trên Mac trước bước sau.

| Bước | FR | Bản | Vì sao ở đây |
|---|---|---|---|
| 0 | FR-70 | 1.10.0 | Không đổi hành vi; mở đường cho mọi bước sau |
| 1 | FR-61, FR-63, FR-64 | 1.10.x | Giải quyết hai lời than cụ thể nhất (G-2 Disconnect, G-9 trạng thái giữ chạy) và đặt token mới |
| 2 | FR-62, FR-65 | 1.11.0 | Đổi bố cục lớn nhất; cần e2e mới cho tab và panel |
| 3 | FR-66, FR-67, FR-68, FR-69 | 1.11.x | Hoàn thiện trạng thái và thao tác phụ |

Ràng buộc chung: giữ `id`, `data-*` mà JS của Khung (`shell.html`) và test đang dùng, hoặc sửa test cùng commit; mỗi commit tối đa 30 tệp mã; `make check` và `shield check` xanh; e2e bấm thật trên Mac qua CDP cho mỗi bước, không trỏ cầu thật 8301.

## 8. Quyết định (17/11/2026)
Phương chốt theo đề xuất ngày 17/11.

| Mã | Câu hỏi | Quyết định |
|---|---|---|
| ~~Q14~~ | Terminal ở panel dưới hay chung hàng với tệp? | Cả hai, theo cách A: mặc định panel dưới, kéo cả nhóm terminal lên chung hàng tab với tệp và kéo xuống lại được (FR-65). Cách B để sau |
| ~~Q15~~ | Theme mặc định? | Theo macOS, như hiện nay |
| ~~Q16~~ | Áp token mới cho Jenkins, Secret, Setup ngay ở bước 1? | Có, chụp trước/sau để bắt chỗ vỡ |
| ~~Q17~~ | End on Host có cần gõ tên Host? | Không; hộp thoại có số terminal và nút không chọn sẵn |
| ~~Q18~~ | Thứ tự việc hằng ngày ở mục 2 | Giữ như mục 2 |

## 9. Đánh giá theo persona trên bản 1.14.4 (20–23/11/2026)

**Cách làm.** Ba persona (`../personas-jig-2026-11-20.md`) dùng màn SSH **thật**: mã 1.14.4, nhánh `jig-ui-ssh`. Mỗi persona chạy trên một cầu thử riêng do `tests/e2e_thu.sh` dựng (sshd thử loopback, Host `srv`, tmux và thư mục riêng, `claude` giả cho nút ✻), không đụng cầu thật 8301. Kịch bản giữ cầu: `../prototype-persona-2026-11-20/agents/giu-cau-thu.sh`; luật và khuôn báo cáo: `agents/ssh-that.md`. Điểm «muốn dùng tiếp ngày mai»: P-DEV 7/10, P-LEAD 6/10, P-OPS 4/10.

**Giới hạn của lượt đo.** Cầu thử chạy trên Chrome nên không có `app/phim.js` và menu macOS, vốn là nơi app bắt các phím ⌘ (`app/main.swift:255`). Vì vậy các lời than «⌘P, ⌘⇧P, ⌘O, ⌘J, ⌘B không chạy» và «vào terminal rồi không thoát ra bằng phím được» **không tính là lỗi**: phải đo lại trên WKWebView (FR-117). Riêng ý «lệnh nào cũng cần lối chuột» vẫn đúng (FR-112).

**Sự cố khi đo.** Gõ `claude` bằng tay trong terminal chạy Claude Code thật trên Host thử (chính máy Mac này, ở thư mục nhà), vì chỉ nút ✻ mới gọi bản giả. Persona đã thoát ở bước hỏi tin thư mục, không có gì chạy. Luật trong `ssh-that.md` đã sửa để cấm gõ `claude` bằng tay.

### GIỮ (cả ba hoặc hai persona cùng khen)
| # | Điểm | Ai nói |
|---|---|---|
| 1 | Hộp *Disconnect* nói rõ số terminal chạy tiếp; hộp *End on Host* liệt kê từng terminal, nút đỏ, focus mặc định ở Cancel (FR-64) | DEV, LEAD, OPS |
| 2 | Menu Session có một dòng mô tả dưới mỗi mục | DEV, LEAD |
| 3 | Terminal giữ nguyên lịch sử qua ngắt, mở lại và tải lại trang (tmux trên Host, AC-114) | DEV, OPS |
| 4 | Explorer nhớ thư mục theo Host (FR-87); ô đường dẫn dán được rồi Enter | DEV, LEAD |
| 5 | Trạng thái lưu rõ: chấm, *Unsaved*, *Save*, *Saved 21:37* | DEV |
| 6 | Nút ✻ mở Claude đúng thư mục, tab đặt tên theo thư mục (FR-79, FR-86) | DEV, OPS |
| 7 | Log tô màu ERROR/INFO, có số dòng; Markdown có Preview | DEV, LEAD |
| 8 | Ports: focus sẵn ở *Add port…*, forward xong ô tự xoá để forward tiếp | OPS |
| 9 | Đóng terminal xác nhận ngay tại tab, không bật hộp thoại | OPS |

### ĐỔI
Đã thành FR-112 đến FR-119 ở trên. Bảng nối:

| Phát hiện | Mức | Ai | FR |
|---|---|---|---|
| Không có lối tìm tệp, tìm chữ trong thư mục bằng chuột; phải dùng `grep` | chặn | DEV, LEAD | FR-112 |
| *Session ended* sau *Disconnect*, trái với lời hứa | khó chịu, mất lòng tin | DEV, LEAD | FR-113 |
| Mở lại: terminal trống 1–2 s, tab Claude mất tên, Tab tệp mất; đóng tab làm đánh số lại | khó chịu | DEV, LEAD, OPS | FR-114 |
| Tệp log sửa được ngay khi lỡ gõ; thanh Find tiếng Việt, không đếm | chặn (với người chỉ đọc) | LEAD | FR-115 |
| Terminal mới mở ở `~`, không theo Explorer | khó chịu | DEV, OPS | FR-116 |
| Tự nối lại kéo focus vào terminal, chữ gõ chạy thành lệnh shell | rủi ro an toàn | OPS | FR-117 |
| Ẩn cây chỉ nhờ tình cờ; ✻ không chữ; mỗi hàng cây 4 điểm dừng Tab; *Get from Host* khó hiểu; ô `~` không giống ô nhập | khó chịu, nhỏ | DEV, LEAD, OPS | FR-118 |
| Dừng tunnel mà danh sách *Listening* vẫn còn dòng cũ | nhỏ | OPS | FR-119 |

### Ba đề xuất đang bàn
| Đề xuất | Ý kiến persona | Kết luận |
|---|---|---|
| Host lên hàng tab, `+ Host ⌘O` (FR-62 sửa 20/11) | Cả ba: nên làm. Tab Host phải khác hẳn tab Terminal (màu hoặc biểu tượng), có chấm trạng thái và số terminal đang chạy; `+ Host` bấm được bằng chuột | Giữ quyết định 20/11, thêm hai điều kiện vào FR-62 khi làm |
| Gộp trạng thái vào một thanh, ẩn chip khi *Connected* (FR-63, FR-104) | Cả ba đồng ý gộp. DEV và LEAD muốn vẫn thấy một dấu hiệu khi ổn; cả ba muốn giờ còn lại tự hiện khi sắp hết | Chấm xanh trên tab Host là dấu hiệu khi ổn; giờ còn lại hiện khi < 30 phút như FR-2 PRD gốc. Xem Q-S2 |
| Chỉ hỏi tmux khi mở Host lần đầu, có *Continue without tmux* (FR-109) | Cả ba: nên làm. Phải nói thẳng hậu quả, và hộp Disconnect phải đổi câu theo (FR-113) | Đã ghi vào FR-109 và FR-113 |

### Câu hỏi cần Phương chốt
| Mã | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-S1 | Enter trên tệp trong Cây: giữ là đổi tên (FR-26, theo Finder và VS Code) hay đổi thành mở tệp, F2 đổi tên (P-OPS muốn)? | FR-26, Phụ lục A PRD gốc |
| Q-S2 | Khi *Connected*: chỉ chấm xanh trên tab Host (giữ FR-63), hay thêm chữ nhỏ *keeps running* (P-LEAD muốn)? | FR-63, FR-104 |
| Q-S3 | Hộp hỏi tmux: nút mặc định là *Continue without tmux* (P-OPS muốn đi nhanh) hay *Check again* (an toàn hơn, vì không tmux thì Disconnect làm mất terminal)? | FR-109 |

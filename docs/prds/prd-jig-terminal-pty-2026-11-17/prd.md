---
title: "Jig: Terminal chạy bằng PTY của cầu, tách cầu và trang"
status: draft
created: 2026-11-17
updated: 2026-11-18
---

# PRD: Jig đổi kiến trúc terminal (PTY + WebSocket + xterm.js) và tách cầu

> **Đọc nhanh (20/11).** **Cho ai:** P-OPS là chính (`../personas-jig-2026-11-20.md`). Từ 20/11 mọi persona đều có SSH, nên FR-77 (gỡ ttyd) quan trọng hơn: máy của P-DEV và P-LEAD chỉ còn phải cài tmux.
> **Giải quyết:** terminal không còn là iframe ttyd. Có thể chia đôi terminal, và cầu được tách thành gói nhỏ.
> **Trạng thái:** FR-89 đã làm. FR-73, FR-74, FR-90, FR-93, FR-94, FR-95 đang làm. FR-71, FR-72, FR-75 tới FR-78 chưa làm.

## 0. Mục đích tài liệu
Phase kiến trúc sau phase giao diện màn SSH (`prd-jig-giao-dien-ssh-2026-11-17`). Phương đồng ý làm ngày 17/11. Năm quyết định kỹ thuật nằm ở `adr.md` cùng thư mục (ADR-1 đến ADR-5); tài liệu này nói phase làm gì, đo bằng gì, và bằng chứng spike. Mục có `[ASSUMPTION]` là suy luận của tôi, chưa được Phương xác nhận.

Số FR nối tiếp FR-70, số SM nối tiếp SM-19, số câu hỏi nối tiếp Q18; số AC gán khi làm. Thuật ngữ Host, Phiên, Tab tệp, Cây tệp, Bảng lệnh giữ như PRD gốc `prd-cfm-devops-console-2026-11-06`. FR viết theo luật vai sản phẩm của Sword: mỗi tiêu chí **Cho / Khi / Thì** chấm được bằng một phép thử; thước đo có số, đơn vị, cách đo, nguồn.

### Trạng thái FR (17/11/2026)
| FR | Trạng thái | Ghi chú |
|---|---|---|
| FR-71 đến FR-78 | chưa làm | Spike `spike/pty/`: phần server, PTY, tmux đã đo trên .203 và đạt; phần trình duyệt (xterm.js vẽ, bộ gõ, WKWebView) đo trên Mac tối 17/11 và đạt (mục 9). Q19 đến Q22 đã chốt |
| FR-73, FR-74 | đang làm, sau cờ `CAU_TERM=pty` | Nhánh `jig-pty`, đơn vị AC-131 (cầu), AC-132 (trang), AC-133 (bộ gõ gắn theo từng Terminal). Mặc định vẫn `ttyd` |
| FR-95 | đang làm (18/11) | AC-193: đang cuộn (tmux copy-mode) mà gõ thì thoát về đáy và phím tới shell; chỉ báo vị trí cuộn không bị cụm nút che |
| FR-94 | đang làm (18/11) | AC-192: xterm dùng bảng độ rộng Unicode 11 (addon vendor), ✅ và chữ CJK chiếm 2 ô như tmux, bảng khung có emoji không vỡ |
| FR-93 | đang làm (18/11) | AC-191: thanh cuộn xterm không còn thanh đen dày ở đáy, cả hai cửa sổ |
| FR-90 | đang làm (18/11) | AC-186 (menu, ⌘⇧N, cửa sổ phụ), AC-187 (kéo thả ra ngoài), nhánh `jig-cuaso`. Chỉ đường pty |
| FR-89 | đã làm, chưa phát hành (18/11) | AC-185, nhánh `jig-cuaso`: `pty` là mặc định, `CAU_TERM=ttyd` là đường lui. Phương chốt 18/11 cùng FR-90. Bước 4 của lộ trình làm trước khi FR-75 phát hành |

## 1. Bối cảnh
Terminal của Jig hôm nay là một ttyd cho mỗi Phiên (cổng 8303–8308), nhúng bằng iframe khác origin trong trang SSH, và trang SSH lại là iframe trong `shell.html`. Cách đó cho Jig terminal mà không phải viết, nhưng nay đang chặn chính phase giao diện:
- Mỗi lúc chỉ thấy một terminal, nên cách B (hai terminal cạnh nhau, terminal cạnh tệp) bị xếp «Không làm» ở PRD giao diện SSH mục 6.
- ttyd 1.7.7 sập khi lệnh ~6 000 byte; lệnh của Host phải để trong tệp `lenh-<sha>`.
- Phím, bộ gõ tiếng Việt, dán ảnh, chống giành focus đều phải là script app tiêm vào khung khác origin (`app/phim.js`, `app/terminal_ime.js`; AC-20, AC-51, AC-53, AC-108, AC-1 đến AC-5).
- Đổi bố cục hay theme là nạp lại iframe ttyd (FR-65 chấp nhận chớp 1 s).
- Trạng thái Phiên đến trễ tới 4 s vì trang hỏi định kỳ.
- `devops_cau.py` 4 883 dòng một tệp; 37 kiểm trong `tests/ssh_luu.py` dò chuỗi mã thay vì đo hành vi.

Chi tiết từng điểm và mã đơn vị ở `adr.md` mục «Hiện trạng».

## 2. Mục tiêu
Sau phase này:
1. **Thấy được nhiều terminal cùng lúc.** Mở lại cách B của PRD giao diện SSH.
2. **Terminal là mã của trang, không phải khung lạ.** Phím, bộ gõ, dán ảnh, theme, đổi bố cục là mã thường trong một tài liệu, test được bằng `node:test` và e2e.
3. **Trạng thái đến ngay.** Đứt, nối lại, đổi tab thấy trong ≤ 1 s sau khi cầu biết.
4. **Sửa cầu và trang không phải lội năm nghìn dòng**, và test đỏ khi hành vi đổi, không đỏ khi đổi tên biến.

Không đổi với người dùng: cách terminal giữ chương trình (tmux trên Mac và trên Host), phím tắt, bố cục của PRD giao diện SSH.

## 3. Người dùng và việc
**P-OPS**, như PRD giao diện SSH mục 2 và `../personas-jig-2026-11-20.md`. Việc mới phase này mở ra (sau FR-78): xem Claude Code chạy ở terminal này trong khi gõ lệnh ở terminal kia, hoặc xem log cạnh tệp đang sửa.

## 4. Tính năng

#### FR-71: Tách `devops_cau.py` thành gói `cau/` (ADR-2)
- **Cho** gói `cau/`, **khi** đếm dòng, **thì** không module nào quá 800 dòng, và HTML/JS của trang Jenkins, Secret không còn trong chuỗi Python.
- **Cho** mọi hàm của `devops_cau.py` trước tách, **khi** chạy script chứng minh, **thì** `ast.dump` của hàm sau khi chuẩn hoá tham chiếu `module.tên` trùng hệt bản trước.
- **Cho** test hiện có (`import devops_cau as C`, 170 chỗ gán đè), **khi** chạy sau tách, **thì** kết quả như trước, không sửa dòng test nào ở commit tách.
- **Cho** mọi trang ghép ra, tập tuyến đường GET/POST và tiêu đề CSP, **khi** so trước/sau, **thì** trùng (sha256 trang, danh sách tuyến).
- **Cho** luật ranh giới (`ssh/*` không import `jenkins`, `sm`, `argo`; chỉ `server.py` biết đường dẫn HTTP), **khi** chạy `shield check`, **thì** có bài fitness chấm và XANH.

#### FR-72: Frontend module, định dạng tự động, test theo hành vi (ADR-5)
- **Cho** `ssh/js/`, **khi** cầu khởi động, **thì** ghép các module theo `ssh/js/THU_TU` thành trang như FR-70; commit tách đầu tiên cho trang ghép ra trùng byte trang trước tách.
- **Cho** `make check`, **khi** chạy, **thì** có bước kiểm định dạng (`--check`) và `node --check` cho từng module.
- **Cho** commit định dạng, **khi** so `esbuild --minify-whitespace` trước và sau, **thì** trùng byte.
- **Cho** `tests/`, **khi** đếm kiểm dạng `"…" in C.PAGE_SSH`, **thì** còn 0; mỗi kiểm thay thế giữ mã đơn vị, và đã được thấy đỏ khi đảo hành vi (ghi trong commit).

#### FR-73: Cầu mở PTY và WebSocket `/ssh/pty` (ADR-1, phía cầu)
- **Cho** một tab terminal, **khi** trang nối `ws://127.0.0.1:8301/ssh/pty?host=…&tab=…`, **thì** cầu mở PTY chạy `tmux attach` vào phiên nhóm của đúng cửa sổ đó, và byte hai chiều đi qua khung nhị phân.
- **Cho** yêu cầu nâng cấp có `Host` khác loopback, `Origin` khác `http://127.0.0.1:8301` (kể cả `null` từ khung xem trước sandbox), hoặc thiếu cookie phiên, **khi** cầu nhận, **thì** trả 403 và không mở PTY.
- **Cho** lệnh của tab dài 10 000 byte, **khi** mở tab, **thì** tab chạy đúng lệnh, không qua tệp (spike: mục 9).
- **Cho** lệnh dài hơn trần của tmux (~16 KB, spike: 16 384 byte bị từ chối), **khi** dựng lệnh, **thì** cầu tự đưa lệnh qua tệp như `lenh-<sha>` hôm nay, không mở tab hỏng.
- **Cho** trang vẽ chậm hơn chương trình in, **khi** byte chưa vẽ vượt 1 MB, **thì** cầu ngừng đọc PTY cho tới khi xuống 128 KB; bộ nhớ cầu không tăng theo độ lớn đầu ra.
- **Cho** đổi cỡ khung, **khi** trang gửi `{"t":"r"}`, **thì** `stty size` trong pane khớp cột, hàng của xterm.js.
- **Cho** khung WebSocket theo RFC 6455 (phân mảnh, che, ping, đóng, độ dài 0/125/126/65535/65536), **khi** chạy test đơn vị, **thì** đúng hết.

#### FR-74: Terminal là xterm.js trong trang SSH, có cờ (ADR-1, phía trang)
- **Cho** cờ `CAU_TERM=pty`, **khi** mở Host, **thì** khung terminal là `Terminal` của xterm.js trong tài liệu trang SSH, không còn iframe ttyd; với `CAU_TERM=ttyd` thì như hôm nay. Chuyển cờ giữa hai lần mở app không mất Phiên.
- **Cho** xterm.js, **khi** xem gói app, **thì** là bản vendor ghim phiên bản (6.0.0, addon-fit 0.11.0), có giấy phép MIT đi kèm, nạp từ cầu, không gọi mạng.
- **Cho** gõ Telex trên WKWebView, **khi** gõ «việt», sửa dấu, Shift giữa chừng, Shift+Enter, **thì** đúng các ca của AC-1 đến AC-5, AC-23, AC-38, AC-84 với `terminal_ime.js` gắn theo từng `Terminal`.
- **Cho** phím của app (Cmd+T, Cmd+W, Cmd+P, Cmd+J…), **khi** focus ở terminal, **thì** app nhận và xterm không gửi phím đó lên Host (AC-20, AC-21).
- **Cho** đổi theme hệ thống hoặc chuyển bố cục *panel*/*editor* (FR-65), **khi** khung đổi, **thì** không nạp lại, không chớp, không mất chữ.
- **Cho** dán khi clipboard chỉ có ảnh, **khi** focus ở terminal, **thì** như AC-108, không qua `postMessage`.
- **Cho** cầu khởi động lại, **khi** WebSocket đứt, **thì** trang tự nối lại trong ≤ 3 s và màn hình về đúng như trước (tmux vẽ lại).

#### FR-75: Đẩy trạng thái Phiên bằng SSE (ADR-4)
- **Cho** trang SSH, **khi** mở, **thì** nối `EventSource('/ssh/su-kien')`; mỗi sự kiện là ảnh chụp đủ như `/ssh/trang-thai`, có `id` là phiên bản.
- **Cho** Phiên đứt mạng, **khi** cầu biết (ssh thoát 255 hay tự nối lại bắt đầu), **thì** trang thấy trong ≤ 1 s, đo bằng e2e cắt master `ssh -O exit`.
- **Cho** SSE lỗi 3 lần liên tiếp, **khi** trang thấy, **thì** quay về hỏi định kỳ như nay và không báo gì sai.
- **Cho** sự kiện đến sau khi người dùng vừa bấm Host khác, **khi** trang vẽ, **thì** Host được chọn không đổi (AC-7, P-JG-AWAIT-1).

#### FR-76: Trang SSH gộp vào `shell.html` (ADR-3)
- **Cho** cờ `nhung`, **khi** mở màn SSH, **thì** trang SSH là phần của tài liệu `shell.html`, không iframe `/ssh`; không còn `postMessage` giữa shell và SSH.
- **Cho** khung xem trước HTML, **khi** mở, **thì** vẫn là iframe `sandbox=""` (Run JS: `allow-scripts`), các ca AC-34, AC-35, AC-53, AC-55 vẫn XANH.
- **Cho** CSS của SSH và của shell, **khi** chạy `tests/ui_kiem.py` và chụp trước/sau, **thì** không phần tử nào của Jenkins, Secret, API, Setup đổi computed style.

#### FR-77: Gỡ ttyd
Bước kế tiếp sau FR-89 (18/11): từ bản phát hành đầu tiên có FR-89, đếm ngày Phương dùng `pty` mặc định; lỗi nào phải lui `CAU_TERM=ttyd` thì ghi vào đây và đếm lại. Đủ ngày thì gỡ theo tiêu chí dưới, cùng lúc gỡ các `CAU_TERM=ttyd` đã đặt ở vỏ e2e và nhánh ttyd của `tests/e2e_telex.cjs`. FR-90 (cửa sổ phụ) không có ở ttyd nên không phải gỡ gì.
- **Cho** một bản Jig đã chạy `pty` mặc định không có lỗi mới trong ≥ 5 ngày dùng của Phương `[ASSUMPTION]`, **khi** gỡ, **thì** không còn `ttyd` trong mã, `build-app.sh`, hướng dẫn cài; CSP không còn `frame-src` tới dải 8303–8308; `TTYD_COMMAND_MAX` và tệp `lenh-<sha>` thôi là ràng buộc.

#### FR-89: Terminal PTY là mặc định, ttyd thành đường lui (thêm 18/11)
Phương chốt 18/11, cùng lúc với FR-90 (tách tab terminal ra cửa sổ riêng chỉ làm cho đường pty). Đây là phần «bật `pty` mặc định» của bước 4 ở mục 7. ttyd chưa gỡ: gỡ là FR-77.
- **Cho** cầu khởi động với `CAU_TERM` không đặt, rỗng, hay giá trị khác `ttyd`, **khi** mở Host, **thì** terminal là `Terminal` của xterm.js trong trang SSH (FR-74), nói WebSocket `/ssh/pty` (FR-73). Đo: `tests/pty_mac_dinh.py`, mỗi giá trị một tiến trình mới.
- **Cho** `CAU_TERM=ttyd` (không phân biệt hoa thường, bỏ khoảng trắng), **khi** mở Host, **thì** như trước FR-89: một ttyd mỗi Phiên, cổng 8303–8308, khung iframe.
- **Cho** đường pty và máy không có ttyd, **khi** mở Host, **thì** Phiên mở được và cầu không gọi ttyd; **khi** thiếu cả tmux, **thì** câu báo chỉ nói tmux và link Open Setup (FR-83), không đòi cài ttyd.
- **Cho** đường pty, **khi** mở Setup, **thì** hàng ttyd ghi *not needed* và «Only with CAU_TERM=ttyd», không tô đỏ, không tính vào số «n not found», và không kéo dò sâu khi mở Setup. **Cho** đường ttyd, **khi** thiếu ttyd, **thì** vẫn là *Not found* như FR-83.
- **Cho** e2e trên Mac, **khi** chạy, **thì** `tests/e2e_thu.sh` theo mặc định của cầu (không ép cờ); các vỏ đã đo ở ttyd (`e2e_xem_wk_mac.sh`, `e2e_ime_ngoai_mac.sh`, `e2e_dong_phien_mac.sh`, `e2e_tab_goi_y_mac.sh`, và các kịch bản tự dựng cầu `e2e_su_kien.sh`, `e2e_b2_bam.sh`, `e2e_proto.sh`, `e2e_cong_cu.sh`, `e2e_cai_dat.sh`, `e2e_hen.cjs`) đặt rõ `CAU_TERM=ttyd`; `tests/e2e_pty_mac.sh` chạy cùng các kịch bản terminal ở mặc định. Hai cờ đều còn được đo tới FR-77.
- Hướng dẫn cài (`app/Read-first.txt`, README) không còn bảo `brew install ttyd`. `cai-dat.sh` vẫn cài ttyd để đường lui còn chạy được, tới FR-77.

#### FR-90: Tách tab terminal ra cửa sổ riêng (thêm 18/11)
Phương dùng hai màn hình, muốn kéo tab terminal sang màn hình phụ thành cửa sổ riêng. Phương chốt 18/11: tab **chuyển hẳn** sang cửa sổ mới (không nhân bản); terminal trước, cửa sổ thư mục và tệp làm sau (không thuộc FR này); chỉ đường pty, bật cùng FR-89. Kiến trúc: app mở NSWindow thứ hai chứa trang `/ssh/tach?host=&tab=@id`; trang đó nối `/ssh/pty?…&tach=1` vào đúng cửa sổ tmux của tab qua một phiên nhóm mới (như mọi khung xem của FR-73), nên không có phiên SSH mới và chương trình đang chạy không bị đụng. Cầu ghi tab đó vào `phien[h].tach` của ảnh trạng thái; cửa sổ chính không vẽ tab có trong đó.
- **AC-186. Cho** đường pty trong app, **khi** chuột phải trên tab terminal chọn *Move to New Window*, hay bấm ⌘⇧N, hay chạy *Move Terminal to New Window* ở Bảng lệnh (menu Go của app cũng có), **thì** một cửa sổ mới mở, tiêu đề `<Host> · <tên tab>`, chỉ có terminal đó, chữ trên màn còn nguyên; tab rời hàng tab của cửa sổ chính ngay. Tên mặc định *Terminal N* của các tab khác không đổi số.
- **Cho** tab đang chọn vừa ra cửa sổ riêng, **khi** cửa sổ chính vẽ lại, **thì** nó chọn tab còn lại đầu tiên (ở cầu và ở khung xem); không còn tab nào thì khung xterm ở cửa sổ chính ẩn và hàng tab ghi *Terminals are in separate windows*, nút + vẫn còn. Một tab không bao giờ hiện ở hai cửa sổ.
- **Cho** cửa sổ phụ, **khi** bấm *Move to Main Window* (hay *Bring back* ở cửa sổ chính; nút đỏ và ⌘W từ AC-189 là tắt terminal, xem dưới), **thì** trang phụ gửi `{"t":"ve"}`, cầu bỏ dấu ngay, tab hiện lại ở cửa sổ chính đúng chỗ cũ; phiên tmux vẫn chạy. App chết hay WebSocket đứt không báo thì dấu tự hết sau 5 s (`TACH_GRACE`). App không mở được cửa sổ thì tab hiện lại sau 3 s.
- **Cho** cửa sổ phụ của một tab, **khi** mở lại lần sau, **thì** macOS đặt nó ở khung đã nhớ theo Host và tab (`JigTach <host> <@id>`); khung đó không còn chạm màn hình nào (màn hình phụ đã rút) thì cửa sổ mở giữa màn hình chính.
- **Cho** Phiên đứt mạng, sắp hết giờ (dưới 15 phút), hay đang nối lại, **khi** cửa sổ chính biết, **thì** cửa sổ phụ hiện cùng lúc: chấm đỏ và *Disconnected*, hay giờ còn lại, cùng chữ của `ttPhien` (FR-63). Ảnh trạng thái đi từ cửa sổ chính qua app tới mọi cửa sổ phụ, không mở SSE riêng ở mỗi cửa sổ (lý do: mọi WKWebView chung network process, một host chỉ 6 kết nối HTTP/1.1, mỗi SSE giữ một; cầu cũng chặn ở 4 luồng). Quá 8 s không nhận ảnh nào thì trang phụ tự hỏi `/ssh/trang-thai`.
- **Cho** Disconnect hay End on Host ở cửa sổ chính, hay tab thoát (gõ `exit`), **khi** ảnh trạng thái không còn Phiên hay tab đó, **thì** cửa sổ phụ của nó **đóng theo**. Chọn đóng thay vì báo đã ngắt: sau Disconnect phiên tmux trên Mac đã mất, mã cửa sổ `@id` không dùng lại được, nên không có gì để nối lại trong cửa sổ đó. Cầu vừa khởi động lại (Phiên còn trong `giu`) thì không đóng, terminal tự nối lại (FR-74).
- **Cho** focus ở cửa sổ phụ, **khi** bấm phím tắt hay chọn menu, **thì** ⌘W đóng cửa sổ phụ (tab về), ⌘⇧N không làm gì, phím khác của app (⌘O, ⌘⇧P, ⌘T…) đưa cửa sổ chính lên và chạy ở đó; ⌘R nạp lại cửa sổ phụ. Gõ tiếng Việt (Telex, bộ gõ ngoài) chạy như cửa sổ chính: cùng `terminal_ime.js`, `phim.js`, `JigIme.gan(term)`.
- **Cho** cờ `CAU_TERM=ttyd`, **khi** mở menu chuột phải, **thì** mục *Move to New Window* mờ, title ghi *Separate windows need the built-in terminal. Jig is running with CAU_TERM=ttyd.*; ⌘⇧N và Bảng lệnh báo câu đó. Ngoài app (trình duyệt) mục mờ với *Separate windows work only in the Jig app.*
- **Cho** tab ở cửa sổ phụ nhỏ hơn cửa sổ chính, **khi** cả hai đang mở, **thì** mỗi cửa sổ tmux theo cỡ xterm đang xem nó; tab ở cửa sổ chính không bị co (không có vùng chấm). Lỗi này thấy trên ảnh e2e 18/11: khung xem mới attach lúc còn đứng ở cửa sổ hiện hành của phiên gốc nên thành client mới nhất của cửa sổ đó (`window-size latest`). Nay khung xem dựng tách rời, chọn cửa sổ rồi mới attach.
- **Cho** khung đã nhớ, **khi** mở lại, **thì** Jig đọc thẳng chuỗi khung macOS đã ghi; «màn hình chính» là màn hình có thanh menu (`NSScreen.screens[0]`), không phải màn hình đang dùng (AppKit tự kéo khung lạc về màn hình đang dùng).
- **Cho** cửa sổ phụ đã mở rồi đóng (Move to Main Window, ⌘W, nút đỏ), **khi** bấm tab khác ở cửa sổ chính, kéo tách lại hay ⌘⇧N, lặp nhiều vòng, **thì** lần nào cũng chạy. Lỗi 1.14.0 (Phương báo 18/11, «sau khi ấn move to main thì bị đơ không chuyển tab được»): `/ssh/tab` chon chạy `select-window -t @id` trần, tmux tự chọn phiên chứa cửa sổ đó và chọn phiên xem vừa dùng, nên phiên gốc không đổi tab. Nay đích là `=<phiên gốc>:@id` (cả kill-window và chỗ chọn tab đầu khi khôi phục không gian).
- **AC-189 (sửa 18/11, Phương):** «tắt terminal ở màn hình mới thì terminal k tắt mà back về màn hình chính». Phương chọn «Tắt terminal, hỏi nếu đang chạy lệnh». Thay cho ý «đóng cửa sổ phụ thì tab về» ở trên:
  - **Cho** cửa sổ phụ, **khi** bấm nút đỏ hay ⌘W, **thì** đóng tab terminal như × ở cửa sổ chính, tab không quay về. Trước khi đóng, cầu hỏi Host qua master (hạn 1,5 s, `/ssh/tab` lam `chay`, `#{pane_current_command}` của phiên tmux trên Host): shell (sh, bash, zsh, fish…) đang rảnh thì `kill-window =<phiên gốc>:@id` luôn, cửa sổ phụ đóng.
  - **Cho** tab đang chạy lệnh khác, **khi** bấm nút đỏ hay ⌘W, **thì** hộp thoại ngay trong cửa sổ phụ: «Close <tab>?», «“sleep” is still running in <tab>. Closing the terminal stops it.», Cancel (chọn sẵn, Esc) / Close Terminal. Cancel giữ nguyên cửa sổ.
  - **Cho** Jig không dò được (Host không có tmux, không có master, đứt, quá 1,5 s, lỗi), **khi** đóng, **thì** vẫn hỏi với câu «Jig could not tell if a command is running.», không đóng mù.
  - **Cho** tab là tab cuối của Phiên, **khi** bấm nút đỏ hay ⌘W, **thì** hộp thoại «This is the last terminal of <Host>» với Cancel / Disconnect; Disconnect đi đúng đường Disconnect của cửa sổ chính (`/ssh/tat`), cửa sổ phụ đóng theo.
  - Đưa tab về: nút «Move to Main Window» trong cửa sổ phụ và «Bring back» ở cửa sổ chính, như cũ. ⌘Q hay app văng không tắt terminal: phiên tmux sống, tab về cửa sổ chính sau `TACH_GRACE`. Disconnect, End on Host: cửa sổ phụ đóng theo, như cũ. Trang phụ không trả lời nút đỏ trong 1 s thì app trả tab về, không tắt.
  - Từ 25/11 cửa sổ chính hỏi cùng luật này (FR-80 sửa 25/11).
  - Lỗi lộ ra khi đo trên Mac (Host dùng zsh): lệnh gửi Host có đích tmux `=phiên:` trần, zsh đọc `=chữ` là tìm lệnh tên đó («zsh: … not found»), nên dò lệnh luôn hỏng. Cùng lỗi có ở chỗ đọc thư mục của tab (nhớ thư mục khi Reconnect, AC-83) và tắt phiên trên Host (End on Host, đóng tab) khi Host dùng zsh. Nay mọi đích `=…` gửi Host nằm trong nháy đơn (`host_tmux.zq`).
- **AC-187. Cho** đường pty trong app, **khi** kéo tab terminal thả ra ngoài cửa sổ chính (kể cả sang màn hình khác), **thì** tách như AC-186 và cửa sổ mới mở với góc trên trái ngay chỗ thả, kẹp trong màn hình chứa điểm đó. Trang báo app khi `dragend` có `dropEffect` *none*; app xét `NSEvent.mouseLocation`: còn trong cửa sổ chính thì không làm gì. Kéo trong cửa sổ (lên hàng Tab tệp, xuống vùng thả, FR-65) không đổi.
- **Không thuộc FR này:** Jig không có khoá app (chốt 18/11), cửa sổ phụ chỉ đi theo ảnh trạng thái. Cửa sổ thư mục, tệp: việc sau.

#### FR-93: Thanh cuộn của terminal không thô (thêm 18/11)
Phương nói 18/11: «sao lại có thanh scroll trông thô thế». Đo trên Mac (WKWebView): thanh ấy là `.xterm-viewport` (nền `#000` của `xterm.css`, `overflow-y: scroll`), cao đủ khung 508 px khi phần chữ `.xterm-scrollable-element` chỉ 495 px (hàng chữ làm tròn xuống), nên 13 px dưới cùng lộ thành băng đen chạy hết bề ngang. Thanh cuộn ngang thật của xterm cao 0 và ẩn; không phải nguyên nhân. FitAddon đo đúng (cột, hàng không đổi).
- **AC-191. Cho** terminal pty ở cửa sổ chính và cửa sổ phụ, **khi** vẽ, **thì** không có băng đen hay thanh ngang ở đáy: viewport của xterm trong suốt (lộ nền terminal), thanh ngang ẩn hẳn, thanh dọc nếu hiện thì mảnh (4 px) màu `--muted` pha trong suốt, xterm tự ẩn khi không cuộn. Luật nằm ở `ssh/trang.css` và `ssh/tach/tach.css`, không sửa `ssh/vendor/*`. Số cột và hàng không đổi.
- **AC-191 (thêm cùng ngày, Phương: «cả thanh cuộn dọc nữa»). Cho** thanh cuộn dọc của terminal và các vùng cuộn khác của màn SSH (Explorer, hàng tab, bảng Ports, xem tệp), **khi** hiện, **thì** mảnh (thanh của xterm 8 px, thanh gốc 9 px theo `ui/thanh-phan.css`), nổi đè lên nội dung, chỉ hiện khi cuộn hay rê chuột, màu `--sb` (không xám đặc, không rãnh). `.xterm-viewport` ẩn rãnh cuộn gốc của nó. Các vùng cuộn khác đã dùng luật chung của `ui/thanh-phan.css`, không cần luật riêng; e2e đo rãnh của chúng.

#### FR-94: Chữ rộng (emoji, CJK) trong terminal không làm vỡ dòng (thêm 18/11)
Phương nói 18/11: «lỗi khi có bảng trong câu trả lời của phiên claude». Ảnh chụp Claude Code trong terminal Jig vẽ một bảng khung: ô có `✅` thì dòng gói thứ hai vỡ thành các chữ rời rạc cách nhau, `(①` và `(②` bị cắt. Nguyên nhân: `ssh/js/pty.js` không nạp addon Unicode nào nên xterm.js 6 dùng bảng độ rộng Unicode 6, coi `✅` (U+2705) và chữ CJK là 1 ô; tmux và Claude Code tính 2 ô, con trỏ lệch nên chữ vẽ sai chỗ.
- **AC-192. Cho** terminal pty ở cửa sổ chính và cửa sổ phụ (cùng `pty.js`), **khi** dòng có `✅`, chữ CJK hay ký tự rộng khác, **thì** xterm tính độ rộng ô theo Unicode 11 như tmux (`@xterm/addon-unicode11` 0.9.0 vendor ở `ssh/vendor/`, MIT, nạp từ cầu như `addon-fit.js`; `activeVersion = '11'`): `✅` và chữ CJK chiếm 2 ô, `①` 1 ô, con trỏ xterm trùng con trỏ tmux, một bảng khung có emoji giữ các cạnh `│` thẳng cột và dòng gói không vỡ. Không đổi ký tự nào khác của xterm.

#### FR-95: Gõ khi đang cuộn, và chỉ báo vị trí cuộn (thêm 18/11)
Phương nói 18/11: «có, sửa cả hai trong 1.14.3». Hai lỗi phát hiện khi đo AC-191 ở terminal pty chạy tmux với chuột bật. Một: lăn chuột lên thì tmux vào copy-mode, gõ chữ khi đó thì phím đi vào copy-mode chứ không vào shell nên không có chữ. Hai: copy-mode vẽ `[n/m]` nền vàng ở góc phải trên của pane, đúng chỗ cụm nút nổi `+ Ports ✻ Session` che.
Cách sửa: (1) bảng `copy-mode` của tmux được gán lại trong `config.SSH_SCROLL`, dùng chung cho tmux Mac, tmux Host và đường ttyd, nên đúng cho cả hai cửa sổ và cả GIU=0, GIU=1 mà client không cần biết pane đang ở chế độ nào; (2) client đọc đúng chỉ báo của tmux từ buffer xterm và hiện nhãn riêng chỗ không bị che.
- **AC-193. Cho** terminal pty ở cửa sổ chính và cửa sổ phụ, **khi** pane đang ở copy-mode (vừa lăn chuột lên) **và** người dùng gõ một phím in được (kể cả chữ Việt có dấu), Space, Enter, Backspace hay Tab, **thì** tmux thoát copy-mode, về đáy, rồi chính phím đó tới shell (`send-keys -H`), không mất phím đầu: cuộn lên rồi gõ `echo JIG-VE` Enter thì dòng đó chạy ở đáy, cả hai cửa sổ, cả tmux Mac (GIU=0) và tmux Host (GIU=1). PageUp/PageDown, mũi tên, Home/End, Esc, `q`, chuột (chọn chữ để chép) giữ nguyên hành vi của copy-mode. **Và khi** pane ở copy-mode **thì** Jig hiện nhãn «Scrolled · n/m · type to return» ở góc phải dưới terminal (`.xt-cuon`, không nhận chuột), đọc từ chỉ báo `[n/m]` nền vàng của tmux ở hàng đầu; nhãn ẩn khi thoát copy-mode và không bị cụm nút nổi che.

#### FR-78: Mở lại cách B, chia terminal (sau FR-74)
- **Cho** hai tab terminal của cùng một Host, **khi** kéo một tab sang mép phải panel hoặc chạy *Split Terminal*, **thì** hai terminal hiện cạnh nhau, mỗi cái một cửa sổ tmux, gõ ở cái nào thì chữ tới đúng cái đó.
- **Cho** một terminal ở bố cục *editor* (FR-65), **khi** kéo sang cạnh Tab tệp, **thì** thấy tệp và terminal cùng lúc.
- **Cho** cùng một cửa sổ tmux ở hai khung xem khác cỡ, **khi** hiện, **thì** dùng cỡ của khung được focus sau cùng (`window-size latest`) và khung kia không vỡ chữ `[ASSUMPTION]`.
- Thiết kế bố cục và mẫu là việc của PRD giao diện SSH, mở lại mục 6 ở đó khi FR-74 xong.

## 5. Thước đo thành công
| Mã | Thước đo | Hiện nay | Mục tiêu | Cách đo, nguồn |
|---|---|---|---|---|
| SM-20 | Số terminal thấy cùng lúc trên một màn | 1 | ≥ 2 | e2e hai khung, mỗi khung in một dấu khác nhau (spike: mục 9) |
| SM-21 | Độ dài lệnh của tab chạy được không qua tệp | < 6 000 byte (ttyd sập); Jig giữ dưới 2 000 | ≥ 10 000 byte (trần tmux ~16 KB) | spike `m=long`: 10 000 đạt, test đơn vị FR-73 |
| SM-22 | Số script app tiêm vào khung terminal | 2 (`phim.js`, `terminal_ime.js`), vào mọi frame | 0 (chỉ còn tiêm vào khung xem trước) | đọc `app/main.swift`, AD-2 |
| SM-23 | Thời gian từ lúc cầu biết đứt đến lúc trang hiện | tới 4 s (hỏi định kỳ) | ≤ 1 s | e2e `ssh -O exit`, đồng hồ cầu và trang |
| SM-24 | Độ trễ phím → chữ vọng, p95, WKWebView | ttyd: xem mục 9 | không tệ hơn ttyd quá 5 ms | `spike/pty/do.js` `D.echo`, sau là e2e |
| SM-25 | Thời gian `cat` tệp 5 MB qua tmux | ttyd: xem mục 9 | không chậm hơn ttyd | `D.cat`, cùng tệp, cùng máy |
| SM-26 | Dòng của module Python lớn nhất của cầu | 4 883 | ≤ 800 | `wc -l cau/**/*.py` |
| SM-27 | Kiểm dò chuỗi `"…" in C.PAGE_SSH` | 37 | 0 | `grep -c` trong `tests/` |
| SM-28 | Đổi bố cục hay theme làm khung terminal nạp lại | có (chớp ≤ 1 s) | không | e2e đếm sự kiện `load`, nội dung buffer giữ nguyên |

## 6. Không làm
- Bỏ tmux trên Host hay đổi `script_host_tmux` (AC-114). Giữ nguyên.
- Bỏ tmux trên Mac trong phase này. Cân nhắc ở ADR-1, câu hỏi mở Q20.
- Framework hay bước build cho trang (React, bundler). Module ghép lúc khởi động như FR-70; công cụ định dạng chỉ chạy ở máy làm.
- Gộp Jenkins, Secret, API, Setup vào `shell.html`. Chỉ SSH (ADR-3).
- Thêm gói Python ngoài stdlib cho cầu (như `websockets`).
- Đổi giao thức ssh, ControlMaster, Ports.
- Renderer WebGL của xterm.js. DOM renderer mặc định là đủ cho số đo ở mục 9 `[ASSUMPTION]`; xét lại nếu SM-24/25 trượt.

## 7. Lộ trình
Mỗi bước là một bản Jig dùng được, Phương thử trên Mac trước bước sau. Thứ tự theo Phương: tách trước (2 → 5), rồi đổi terminal cùng đẩy trạng thái và gộp trang (1 + 4 + 3), rồi mở lại cách B.

| Bước | FR | Bản `[ASSUMPTION]` | Vì sao ở đây |
|---|---|---|---|
| 0 | spike | không ra bản | Chứng minh ADR-1 làm được, có số (mục 9). Phần không trình duyệt xong 17/11; phần WKWebView chờ Mac, phải xong trước bước 3 |
| 1 | FR-71 | 1.12.0 | Không đổi hành vi; mọi bước sau sửa cầu. Làm khi các nhánh đang sửa `devops_cau.py` đã gộp |
| 2 | FR-72 | 1.12.x | Không đổi hành vi; FR-74, FR-76 sửa trang. Làm sau bước 3 của PRD giao diện SSH để không đụng FR-66 đến FR-69 |
| 3 | FR-73, FR-74 | 1.13.0 | Terminal mới sau cờ, ttyd còn là mặc định. e2e chạy cả hai cờ |
| 4 | FR-75, FR-89 | 1.13.x | Đẩy trạng thái; cùng lúc bật `pty` mặc định (FR-89, AC-185, làm 18/11) |
| 5 | FR-76 | 1.14.0 | Gộp trang SSH vào shell sau cờ; có thể dừng ở iframe cùng origin nếu Phương thấy đủ (Q21) |
| 6 | FR-77 | 1.14.x | Gỡ ttyd sau một bản `pty` mặc định ổn |
| 7 | FR-78 | 1.15.0 | Mở lại cách B của PRD giao diện SSH: thiết kế mẫu, rồi làm |

Ràng buộc chung: mỗi commit tối đa 30 tệp mã; `make check` và `shield check` XANH; e2e bấm thật trên Mac (Chrome qua CDP và WKWebView), không trỏ cầu thật 8301; mỗi bước có đường lui bằng cờ cho tới FR-77.

## 8. Rủi ro
| Rủi ro | Khả năng | Ảnh hưởng | Giảm |
|---|---|---|---|
| Mã WebSocket tự viết sai ở ca hiếm (phân mảnh, đóng giữa chừng) | vừa | terminal treo | test vector RFC 6455; cờ lui về ttyd tới FR-77 |
| Bộ gõ tiếng Việt khác ttyd ở ca chưa có test | vừa | gõ sai chữ, Phương thấy ngay | giữ `terminal_ime.js`, chạy lại đủ AC-1 đến AC-5, AC-23, AC-38, AC-84 trên WKWebView thật; Phương gõ thử một ngày trước khi bật mặc định |
| Phiên nhóm tmux để lại phiên rác khi cầu chết giữa chừng | thấp | `list-sessions` dài ra | `destroy-unattached on`; cầu dọn `*-v<n>` không có client lúc khởi động |
| Tách cầu đụng nhánh khác đang sửa | cao nếu làm ngay | xung đột gộp lớn | bước 1 chỉ làm khi không có nhánh mở sửa `devops_cau.py` |
| CSS va nhau khi gộp trang SSH vào shell | vừa | vỡ giao diện màn khác | lớp gốc/`@scope`, chụp trước/sau, FR-76 có cờ |
| SSE ăn kết nối HTTP/1.1 của tài liệu | thấp | fetch chờ | một luồng SSE mỗi tài liệu |
| Python 3.12+ cảnh báo `forkpty` trong tiến trình nhiều luồng | chắc chắn | chỉ cảnh báo | con exec ngay; hoặc đường `Popen` + `TIOCSCTTY` (ADR-1) |
| Lệnh của tab vượt trần ~16 KB của tmux khi `script_host_tmux` lớn lên | thấp (nay 3 235 byte) | tab không mở | test đơn vị chặn độ dài; quá thì đi qua tệp |
| Số đo WKWebView (độ trễ vẽ, bộ gõ) tệ hơn ttyd | chưa biết | chặn bước 3 | đo bằng `spike/pty/run.cjs` khi Mac lên, trước khi bắt đầu FR-73 |

## 9. Bằng chứng spike (17/11/2026)
Mã ở `spike/pty/` (README ở đó). Server Python stdlib (`http.server` + WebSocket viết tay + `os.forkpty`), trang dùng xterm.js 6.0.0 vendor, CSP như cầu (`script-src 'self'; connect-src 'self'`). Kế hoạch đo trên Mac: `/tmp/jigS`, cổng 8341 (spike), 8342 (ttyd 1.7.7 để so, cùng tmux), 8343 (ttyd với lệnh 10 KB), bằng `spike/pty/do.js` chèn vào trang trên **WKWebView thật** (`spike/pty/wk.swift`) và **Chrome qua CDP**; *parse* là từ lúc xterm nhận phím tới lúc parse xong byte vọng, *paint* là tới khung vẽ kế tiếp.

### Đã đo trên .203 (17/11), không trình duyệt
Mac offline suốt buổi chiều 17/11 (tailscale báo offline), nên phần không cần trình duyệt đo trên .203 (Linux, tmux 3.6, bash) bằng `spike/pty/khach.py`: một client WebSocket viết tay đóng vai trang, không vẽ gì. Số ở đây là phần của **server + PTY + tmux**, chưa gồm xterm.js vẽ. Chạy lại: `SPIKE_DIR=/tmp/jigS SPIKE_TMUX=$(command -v tmux) SPIKE_SHELL="/bin/bash --norc --noprofile" bash spike/pty/khach_chay.sh 18341` (dải 18341–18349 cho .203). Socket tmux không đặt được trong thư mục scratch của phiên: đường socket dài 131 ký tự, quá trần 108 của Unix socket, nên dùng `/tmp/jigS-adr` và xoá ngay sau khi đo. Hai lần chạy (cổng 8391 và 18341); số dưới là lần 1 / lần 2.

| Phép đo | Kết quả | Ghi chú |
|---|---|---|
| Hai terminal cùng lúc, hai cửa sổ của một phiên tmux | **Đạt.** Khung A thấy `WIN-A` không thấy `WIN-B`, khung B ngược lại; `list-clients`: `view-2 0 100x30`, `view-3 1 80x24`; gõ ở A không hiện ở B | Mỗi khung một phiên nhóm `new-session -t`. Đóng hai khung xong `list-sessions` chỉ còn `spike`: phiên nhóm tự tắt |
| Dán một dòng 10 000 byte vào shell | **Đạt.** `wc -c` in 10000 | `os.write` vào PTY phải ghi lặp tới hết |
| Lệnh của tab dài 10 000 byte (argv của `tmux new-session`) | **Đạt.** sh thấy đủ 9 930 byte đệm | ttyd 1.7.7 sập ở ~6 000 byte |
| Lệnh 50 000 và 200 000 byte | **Không đạt, do tmux, không do spike.** tmux từ chối: `command too long`; đo thẳng: 16 300 byte được, 16 384 byte không (trần một thông điệp client → server của tmux) | Lệnh thật của Jig: `script_host_tmux` 3 235 byte, tab Claude 3 072, `terminal_command` 675: dưới trần 5 lần. Lệnh trên ~16 KB thì vẫn phải đi qua tệp, như `lenh-<sha>` hôm nay |
| Đổi cỡ | **Đạt.** Không tmux: hỏi 30×100, `stty size` 30 100. Qua tmux: hỏi 20×90, `stty size` 20 90 | `TIOCSWINSZ` trên PTY có tty điều khiển (`forkpty`) |
| Phím → byte vọng, p50 / p95 / max (200 mẫu) | Không tmux 0,31 / 0,63 / 0,94 ms; lần 2: 0,25 / 0,70 / 0,91. Qua tmux 0,39 / 0,91 / 1,48 ms; lần 2: 0,57 / 1,06 / 1,41 | Chỉ server + PTY + tmux, chưa gồm trình duyệt |
| `cat` 5 MB | Không tmux 94 ms, lần 2 52 ms (5,31 MB qua WebSocket). Qua tmux 200 ms, lần 2 193 ms (6,17 MB: tmux thêm mã điều khiển khi vẽ lại) | Client không vẽ nên đây là trần dưới |
| Áp lực ngược | **Đạt.** Trong 1 s dừng: 0 byte tới; đọc tiếp thì `cat` chạy xong | `{"t":"p"}` / `{"t":"g"}` |
| Chặn | Host lạ 403, Origin lạ 403, Origin `null` (khung sandbox) 403, cookie sai 403; trang có `connect-src 'self'`, cookie `HttpOnly` | |
| Bộ nhớ server | 28 MB RSS sau toàn bộ phép đo (cả hai lần) | ttyd 1.7.7 trên Mac: chờ đo |

### Đã đo trên Mac (17/11, tối)
Mac lên lúc 21:47. MacBook Pro, macOS 15.7.3, Python 3.14.6, tmux và ttyd 1.7.7 của Homebrew, Chrome 157. Chạy `spike/pty/chay.sh` với thư mục `/tmp/jigX/S`, cổng 8411 (spike), 8412 (ttyd so sánh), 8413 (ttyd với lệnh 10 KB). Dọn hết sau khi đo. Lệnh, đổi `SPIKE_DIR` và cổng theo máy:
```
E="ssh -F ~/projects/phuonglh/.tailscale/ssh_config -o BatchMode=yes"
rsync -a -e "$E" cfm-devops-console/spike/pty/ mac:/tmp/jigS/src/
$E mac 'cd /tmp/jigS && bash src/chay.sh wk chrome; cat kq-wk.json kq-chrome.json rss.txt'
$E mac 'rm -rf /tmp/jigS'
```
Đo xong thì sửa ba lỗi của bộ đo, không sửa mã spike:
- `wk.swift`: cửa sổ WKWebView nằm ngoài màn hình nên WebKit ngừng `requestAnimationFrame`, và `D.echo` chờ khung vẽ mãi. Phải tắt `windowOcclusionDetectionEnabled` theo khuôn `tests/wk_do.swift`.
- `chay.sh`: `swiftc` cần `-parse-as-library` cho tệp có `@main`.
- `run.cjs`: trên WKWebView, `go()` trả về trước khi trang mới nạp, nên `do.js` bị chèn vào trang cũ. Nay phải chờ đúng `location.search` của trang mới.

WKWebView: số của lần chạy thứ hai, lần đầu có đủ bước. Chrome: ba lần chạy. Lần 1 và 2 chạy sau WKWebView trên cùng phiên tmux, lần 3 chạy một mình. Đồng hồ `performance.now()` của WKWebView chỉ chia tới 1 ms, nên số WK là số nguyên.

| Phép đo | WKWebView | Chrome qua CDP | Kết luận |
|---|---|---|---|
| WebSocket qua CSP `connect-src 'self'` | nối được cả hai khung | nối được | **Đạt.** CSP không phải ghi `ws://127.0.0.1:8301` riêng |
| Hai xterm.js cùng trang, hai cửa sổ tmux | A thấy `WIN-A`, B thấy `WIN-B`, không lẫn | B thấy `WIN-B`, không lẫn. Ở cả ba lần, A không thấy dấu nào | **Đạt.** A trống ở Chrome là lỗi của `chay.sh`: nó gõ `clear; echo WIN-A` khi zsh mới bật 0,5 s, chưa sẵn sàng, nên màn chỉ còn hai dấu nhắc. WKWebView cùng kịch bản và client không trình duyệt trên Mac đều đạt |
| `term.input` → vọng, p50 / p95 (50 mẫu). *parse* là lúc xterm parse xong, *paint* là khung vẽ kế tiếp | pty qua tmux: parse 2 / 3, paint 15 / 16 ms. ttyd: parse 2 / 3, paint 15 / 17 ms. Không tmux: parse 2 / 4, paint 15 / 17 ms | pty qua tmux: paint 15,1 / 18,4 · 14,3 / 18,8 · 15,4 / 17,2 ms. ttyd: 14,7 / 18,1 · 15,0 / 18,7 · 15,3 / 17,0 ms | **SM-24 đạt.** p95 vẽ của pty so với ttyd: WK −1 ms; Chrome +0,3, +0,1, +0,2 ms, dưới mức 5 ms. Gần như cả độ trễ là chờ khung vẽ 60 Hz; phần server, PTY và tmux dưới 1,2 ms (dòng dưới) |
| Phím thật → vọng (20 phím; WK: `NSEvent`, Chrome: `keyboard.press`), p50 / p95 | 3 / 5 ms | 2,2 / 20,8 · 2,1 / 4,5 · 2,8 / 5,1 ms | Đạt. Mức 20,8 ms là một mẫu lẻ trong 20 |
| `cat` 5 MB qua tmux, tới lúc xterm vẽ xong dấu kết thúc | pty 218 ms, lần đầu 224 ms; ttyd 234 ms; không tmux 178 ms | pty 446 · 446 · 451 ms; ttyd 460 · 256 · 463 ms; không tmux 165 · 159 · 196 ms | **SM-25 đạt.** pty không chậm hơn ttyd, trừ một lần ttyd 256 ms ở Chrome. Qua WebSocket chỉ có 85–260 KB, vì client chậm hơn đầu ra thì tmux bỏ bớt khung, chỉ vẽ lại màn cuối. ttyd cũng thế |
| Đổi cỡ khung (`flex: 0 0 400px`) | xterm 53 × 51, `stty size` 53 51 | 53 × 51, 53 51 | **Đạt** |
| Bộ gõ, chuỗi sự kiện Telex giả | composition: `onData` chỉ một lần `"việt"`, lúc `compositionend`; `insertText` v, i, e, t: bốn lần; `insertReplacementText`: không gửi gì | như WK | Đúng như đọc mã: AC-38 và AC-1 vẫn cần `terminal_ime.js` |
| IME thật qua CDP `Input.imeSetComposition` | (không có trên WK) | `onData` một lần `"việt"` lúc chốt | Chrome không cần nhánh composition riêng |
| Cmd+T khi focus ở terminal | trình nghe capture của trang nhận 1 lần, xterm không gửi gì | như WK | **Đạt.** AC-20, AC-21 làm được bằng trình nghe capture trong cùng tài liệu |
| ttyd :8413 với lệnh 10 KB | ttyd chết khi trang nối vào | `ERR_CONNECTION_REFUSED` ở lần sau | Xác nhận ttyd 1.7.7 sập (đối chứng) |
| Lệnh dài vào tmux qua argv | 10 000 byte: sh thấy 9 947 byte đệm; 50 000 và 200 000: tmux từ chối | như WK | Như .203: trần của tmux, không phải của trang |
| Dán một dòng 10 000 byte vào zsh qua xterm.js | `run.cjs` ghi `null` | `run.cjs` ghi `null`; đo riêng (`dan.cjs`): `LEN=10000` sau 1,0 s | **Đạt.** `null` là lỗi của bộ đo: bước này chạy ngay sau `cat` 5 MB trên cùng khung. Client không trình duyệt trên Mac cũng ra 10000 |
| Bộ nhớ server | 28 MB RSS lần 1, 32 MB lần 2 | | ttyd 1.7.7: 5,6–5,8 MB mỗi tiến trình, mỗi Phiên một tiến trình |

`khach.py` (client không trình duyệt) chạy trên Mac với zsh, cổng 8414:
- Chặn Host, Origin, Origin `null`, cookie: 403 cả bốn.
- Vọng p50 / p95 / max: không tmux 0,65 / 0,91 / 1,19 ms; qua tmux 0,83 / 1,13 / 1,96 ms.
- `cat` 5 MB: không tmux 63 ms (5,31 MB qua WebSocket), qua tmux 417 ms.
- Áp lực ngược: 0 byte trong 1 s dừng, `cat` chạy xong khi đọc tiếp.
- Hai khung đúng cửa sổ, `list-clients`: `view-20 100x30`, `view-31 80x24`.

**Kết luận: WKWebView không tệ hơn ttyd ở độ trễ vẽ và bộ gõ. Bước 3 (FR-73, FR-74) làm tiếp, không dừng.**

### Bước 3 (FR-73, FR-74) trên Mac, e2e hai cờ (17/11, khuya)
Cầu thử ở `/tmp/jigX`: cổng 8411, dải ttyd thử 8412–8417, socket tmux `jig-thu-pty`, sshd thử loopback, Host `srv`. Mỗi e2e một cầu mới. WKWebView qua `tests/wk_lai.swift`, Chrome qua CDP.

| e2e | `CAU_TERM=pty` | `CAU_TERM=ttyd` |
|---|---|---|
| `tests/e2e_xem_wk.sh` (AC-34, AC-35, AC-53, AC-55) | 70 ok, 0 HONG (3 lần) | 70 ok, 0 HONG ở 1 lần; 69 ok, 1 HONG ở 2 lần: AC-53 «trang ở tab ẩn không giành được phím của trình soạn» rơi một phím của CodeMirror. Ca này không chạm terminal. Mã gốc d3a382a cùng harness: 70 ok, 0 HONG cả 3 lần; mã mới HONG 2 trong 4 lần (một lần lúc harness còn để cầu cũ sống). Đường ttyd của trình soạn và khung xem trước không đổi ngữ nghĩa; lúc đo, Mac có e2e WKWebView của agent khác chạy song song. Coi là chập chờn, chưa đủ chứng cứ loại trừ |
| `tests/e2e_ime_ngoai.sh` (AC-130) | 101 ok, 0 HONG | 101 ok, 0 HONG |
| `tests/e2e_telex.cjs` (AC-1 đến AC-5, AC-23, AC-38) | 7 ok, 0 HONG: xterm.js 6.0.0 vendor + `JigIme.gan(term)` | 7 ok, 0 HONG: xterm của ttyd + bản tiêm |
| `tests/e2e_pty_noi_lai.sh` (FR-74, chỉ cờ pty) | 8 ok, 0 HONG. Cầu lên lại thì 209 ms sau terminal đã nối lại; tmux vẽ lại chữ cũ trên cùng Terminal. Đổi bố cục editor ↔ panel: cùng Terminal, cùng WebSocket, chữ còn (SM-28) | không áp dụng |

Lỗi chỉ thấy trên Mac: `BaseHTTPRequestHandler` của cầu trả `HTTP/1.0 101`, WKWebView đóng WebSocket ngay. Nay trả `HTTP/1.1 101`, và `tests/pty_cau.py` kiểm dòng trạng thái.

### Bộ gõ: điều đọc được từ mã (số đo ở bảng trên khớp)
Đọc mã xterm.js 6.0.0 (`CompositionHelper`) và `app/terminal_ime.js`:
- xterm.js nghe `compositionstart/update/end` trên ô nhập ẩn và **chỉ gửi chữ khi `compositionend`**, đọc lại từ `textarea.value`. Telex của macOS giữ cả từ làm chữ tạm, nên không có `terminal_ime.js` thì chữ chỉ hiện khi xong từ (đúng điều AC-38 sửa).
- Nhánh `input` của xterm chỉ nhận `insertText`; `insertReplacementText` (Telex sửa dấu chữ đã gửi) bị bỏ qua, nên AC-1 vẫn cần `terminal_ime.js`.
- `terminal_ime.js` dùng `document.querySelector('.xterm-helper-textarea')` và `window.term`: chỉ biết một terminal mỗi tài liệu. Nhiều terminal một trang thì phải thành `gan(term)` dùng `term.textarea` và `term.input` của từng cái. Logic thay chữ (`doi`) giữ nguyên.
- Phím 229 (AC-3) và Shift+Enter (AC-84) là trình nghe `keydown` capture: chuyển sang `term.attachCustomKeyEventHandler` hoặc giữ capture trên `term.textarea`.

## 10. Câu hỏi mở
| Mã | Câu hỏi | Đề xuất của tôi | Ảnh hưởng |
|---|---|---|---|
| Q19 | Làm bước 1 (tách cầu) ngay sau khi các nhánh giao diện hiện tại gộp, chặn nhánh mới sửa `devops_cau.py` trong lúc tách (khoảng một ngày)? | Có | FR-71, lộ trình |
| Q20 | Sau khi `pty` chạy ổn, có bỏ tmux trên Mac cho Host có tmux (để một tầng, cuộn và chép bằng xterm.js), chấp nhận đóng app là mất màn hình đang dở nhưng chương trình vẫn chạy trên Host? | Chưa; xét sau FR-77 với số đo | ADR-1 |
| Q21 | Gộp trang SSH vào `shell.html` (FR-76) có đáng không, hay dừng ở iframe `/ssh` cùng origin sau FR-74? | Làm, nhưng sau FR-75 và có cờ; là bước bỏ được nếu bận | FR-76 |
| Q22 | Công cụ định dạng: Biome (một tệp chạy) hay Prettier (cần node, đã có trên Mac và .203)? | Biome | FR-72 |

### Quyết định 17/11/2026
Phương bảo làm hết và không dừng hỏi; Q19 đến Q22 chốt theo đề xuất:
- Q19: có. Tách cầu ngay sau khi gộp FR-62, FR-65 đến FR-69; trong lúc tách không nhánh nào sửa `devops_cau.py`.
- Q20: chưa bỏ tmux trên Mac.
- Q21: làm FR-76, sau FR-75 và có cờ.
- Q22: Biome.

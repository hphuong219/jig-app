# Chuyển động cho Jig: hiện trạng, nghiên cứu, đề xuất

Ngày 25/11/2026. Nhánh đọc: `jig-fr123`, VERSION 1.15.1, cây làm việc đang có sửa chưa commit của phiên khác nên **số dòng là của lúc đọc**. Chỉ đọc mã và web: không chạy app, không trình duyệt, không test, không chạm Mac.

Ký hiệu: **[MÃ]** đọc từ mã, có `tệp:dòng`. **[URL n]** có nguồn, danh sách ở §8. **[SUY]** là suy luận, chưa đo trên WebKit.

---

## 0. Kết luận

1. Jig gần như chưa có chuyển động: 4 chỗ tự viết, 2 chỗ từ thư viện. PRD **không có quyết định nào** về animation, motion hay reduced motion (§1.4).
2. Vấn đề lớn nhất không phải thiếu animation mà là **bố cục nhảy làm terminal đổi cỡ**: dải kết nối và dòng báo đẩy terminal 44 px rồi trả lại, mỗi lần là một SIGWINCH. Phải sửa cái này trước, rồi mới nói tới trượt.
3. Nên thêm động ở chỗ **hiếm và có nghĩa**: báo trạng thái, việc chạy lâu, kéo thả, «đích vừa nhảy tới nằm đâu». Không động ở Bảng lệnh, menu, đổi tab, đổi Công cụ, gõ phím, PROD.
4. Kỹ thuật: `@keyframes` + `transition` + WAAPI, chỉ `opacity`, `translate`, `scale`, màu. **Không dùng View Transitions, không dùng `interpolate-size`**. Không chờ `finished`/`transitionend` để đổi trạng thái.
5. Công: hạ tầng và 8 mục đầu khoảng 4–6 ngày công [SUY].

---

## 1. Hiện trạng

### 1.1. Chuyển động đang có [MÃ]

| # | Chỗ | Tệp:dòng | Thuộc tính | Thời lượng, easing | Lặp | Tôn trọng reduced motion |
|---|---|---|---|---|---|---|
| 1 | Ô stage đang chạy của build Jenkins (`.bk-s.dang`, `@keyframes bk-nhay`) | `cau/trang/jenkins.css:4` | opacity 1 → .55 | 1,6 s ease-in-out | vô hạn | có, `cau/trang/jenkins.css:7` |
| 2 | Cuộn ngang hàng tab (`.j-tabs`) | `ui/thanh-phan.css:28` | `scroll-behavior:smooth` | do WebKit | không | có, `ui/thanh-phan.css:29` |
| 3 | Mũi nhóm ở trang API (`.ap-nhom .mui`) | `trang_api.html:8` | transform (xoay −90°) | 150 ms, ease mặc định | không | **không** |
| 4 | Cụm nút nổi của panel (`#pn.noi>.pn-dau`) | `ssh/trang.css:137` | opacity .75 → 1 | 120 ms, ease mặc định | không | không (chỉ opacity, WCAG không tính là motion animation) |
| 5 | Thanh cuộn xterm (thư viện) | `ssh/vendor/xterm.css:243`, `:252` | opacity | 100 ms và 800 ms linear | không | không (chỉ opacity) |
| 6 | Con trỏ CodeMirror (thư viện) | `ssh_cm.js` (`cm-blink 1.2s`), bật bởi `drawSelection()` ở `ssh_cm/entry.js:124` | opacity | 1,2 s, lặp | vô hạn | không |
| 7 | Con trỏ xterm, cuộn mượt xterm | mặc định của `ssh/vendor/xterm.js`: `cursorBlink:!1`, `smoothScrollDuration:0`; `taoXt` (`ssh/js/pty.js:168-187`) không bật | — | tắt | — | không cần |

`requestAnimationFrame` chỉ dùng để gom việc, không để vẽ chuyển động: `ssh/js/khung.js:131` (gọn hàng tab), `ssh/js/pty.js:152` (nhãn cuộn). Không có `Element.animate`, `startViewTransition`, `@starting-style`, `will-change`, `interpolate-size` ở mã của Jig. `app/main.swift` không có NSAnimation; cửa sổ dùng hoạt ảnh mặc định của macOS (`:433`, `:1045`).

Không có token thời lượng hay easing nào trong `ui/token.css`.

### 1.2. Khung kỹ thuật ảnh hưởng tới lựa chọn [MÃ]

- Đích dựng: `arm64-apple-macos13.0` (`build-app.sh:16`), `LSMinimumSystemVersion 13.0` (`build-app.sh:57`). Mac đo gần nhất: macOS 15.7.3 (`docs/prds/prd-jig-terminal-pty-2026-11-17/prd.md:225`).
- Shell là một tài liệu, mỗi Công cụ là một **iframe** (`shell.html:222`), ẩn bằng `.man{display:none}` (`shell.html:33`). Cửa sổ tách là WKWebView khác (`app/main.swift:335`).
- **Mọi danh sách vẽ lại cả khối**: Cây tệp `stDs.textContent=''` (`shell.html:343`), hàng đợi upload (`shell.html:332`), Tab tệp (`ssh/js/tabs.js:9`), tab terminal (`ssh/js/terminal.js:30`), dải (`ssh/js/dai.js:91`), build (`cau/trang/jenkins.js:116`), Argo (`cau/trang/jenkins.js:93`). Nút DOM là nút mới nên **CSS `transition` không bao giờ chạy** ở đó (mũi cây, thanh upload). Muốn động thì so khoá trước/sau rồi gọi WAAPI, hoặc vẽ theo khoá.
- Chuỗi đổi cỡ terminal: `ResizeObserver` → `datTerm` (`ssh/js/khoi.js:11`, `ssh/js/khung.js:137`) → `.xt` đổi cỡ → `ResizeObserver` → `fit()` (`ssh/js/pty.js:214-219`) → `onResize` gửi `{t:'r'}` (`ssh/js/pty.js:212`) → `TIOCSWINSZ` → SIGWINCH cho tmux (`cau/ssh/pty.py:213, 229, 294`). **Không có debounce.** FitAddon chỉ bỏ qua khi số cột, hàng không đổi (`ssh/vendor/addon-fit.js`).
- `[hidden]{display:none!important}` (`ui/thanh-phan.css:2`): ẩn là tức thì, hiện lại thì `@keyframes` trên phần tử tự chạy lại. Đây là cách làm «chỉ động lúc vào» không cần JS.
- `.bang` căn giữa bằng `transform:translateX(-50%)` (`shell.html:75`): động phải dùng thuộc tính rời `translate`/`scale`, không đè `transform`.
- Cửa sổ ngoài màn hình thì WebKit ngừng rAF (`docs/prds/prd-jig-terminal-pty-2026-11-17/prd.md:233`; harness phải tắt `windowOcclusionDetectionEnabled`, `tests/wk_do.swift:19`). Vì vậy `await anim.finished` có thể không bao giờ xong.
- CSP cho style và script inline (`cau/server.py:39`); WAAPI không vướng.

### 1.3. Chỗ nhảy cục [MÃ, trừ chỗ ghi SUY]

| # | Chỗ | Bằng chứng | Mất gì |
|---|---|---|---|
| N1 | Dải kết nối `#dai` cao ≥ 44 px nằm **trong luồng**; hiện lúc mất mạng, đổi chữ lúc về, 3 s sau biến mất | `ssh/trang.css:88-89`, `ssh/js/dai.js:3`, `:80-107`, `ssh/trang.html` (`#dai` trước `#than`) | terminal co rồi giãn, chương trình trên Host vẽ lại thêm hai lần, đúng lúc người dùng vừa nhìn lại |
| N2 | Dòng báo `#bao` ở màn SSH cũng trong luồng (`Pasting image…`, `Image pasted…`) | `ssh/trang.css:56`, `ssh/js/nen.js:54`, `ssh/js/pty.js` (`danAnh`) | như N1. Cửa sổ tách **đã** sửa cho nổi với đúng lý do này (`ssh/tach/tach.css:18-19`); cửa sổ chính thì chưa |
| N3 | Toast `baoNho`: nhiều toast đè cùng một điểm, biến mất đột ngột sau 4 s | `shell.html:32`, `:143` | toast sau che toast trước; liếc không kịp là mất |
| N4 | Ô stage nhấp nháy bị tạo lại mỗi 8 s nên nhịp nháy giật về đầu | `cau/trang/jenkins.js:116-118`, `:121`, `jenkins.css:4` | nhịp 8 s đúng bằng 5 vòng 1,6 s nhưng cộng thời gian mạng nên pha lệch; nút mới luôn bắt đầu từ opacity 1 [SUY, cần đo] |
| N5 | Build đang chạy chỉ có chữ «x of about y», không có thanh, cập nhật 8 s một lần dù có `estimatedDuration` | `cau/trang/jenkins.js:101`, `jenkins_cfm.py:342, 349` | không thấy tiến độ bằng mắt |
| N6 | Nút Refresh, *Checking the gate…*, *Reading…*: chỉ `disabled` mờ .45 và chữ tĩnh | `cau/trang/jenkins.js:20, 61, 78, 92`, `ui/thanh-phan.css:14` | không biết đang chạy hay treo |
| N7 | Danh sách chờ duyệt và *Waiting on me* tự nạp lại mỗi 60 s, thay cả khối, kể cả khi chuột đang ở nút Approve | `cau/trang/jenkins.js:61-64`, `:162`, `:200` | hàng dịch dưới con trỏ; **nguy cơ bấm nhầm** [SUY] |
| N8 | Explorer mở/đóng: cột lưới `auto` nhảy 260–300 px, terminal chảy lại một lần | `shell.html:12, 35, 518` | mắt mất mốc, không rõ cái gì vừa hiện |
| N9 | Nhảy tới đích không có dấu: *Reveal in Files* (`shell.html` `toiHang`), Fix in Setup (`cai_dat.html:122` `moO` chỉ `scrollIntoView` + focus), *Bring back* tab | như bên | phải dò xem đích ở đâu |
| N10 | Kéo tab terminal: `.tren` gắn vào `#ed-dau` nhưng **CSS không có luật `.ed-dau.tren`**, chỉ `.tha.tren` | `ssh/js/terminal.js:215-231`, `ssh/trang.css:54-55` | đang ở trên đích hay chưa trông y nhau |
| N11 | Chấm trạng thái (`.ttab .cham`, `.j-kn`, `.kn-cham`, `.cham-noi`) đổi màu tức thì, cỡ 7–10 px | `ssh/trang.css:11, 46`, `ui/thanh-phan.css:90` | đổi ở rìa mắt thì không thấy |
| N12 | Thanh upload 2 px dựng lại mỗi `onprogress` | `shell.html:331-334`, `:67` | nhảy nấc, không nội suy được |
| N13 | Cây tệp hiện *Reading…* ngay rồi thay bằng danh sách | `shell.html:328` | hai lần nhảy chiều cao khi Host trả lời nhanh |
| N14 | Đóng Tab tệp: tab bên phải dồn sang ngay | `ssh/js/tabs.js:2-43` | tab dưới con trỏ là tab khác |
| N15 | Đóng panel ⌘J, đổi bố cục editor ↔ panel: nhảy ngay; đổi bố cục có toast giải thích | `ssh/js/terminal.js:153-187`, `ssh/js/lenh-shell.js:13` | biết bằng chữ, không biết bằng mắt |
| N16 | `.j-tabs` cuộn mượt + dựng lại tab + `scrollIntoView` mỗi lần đổi tab | `ui/thanh-phan.css:28`, `ssh/js/tabs.js:9, 41-42` | có thể thấy hàng tab trượt mỗi lần ⌃Tab khi tràn [SUY, cần đo] |

Ngoài ra kéo mép Explorer (`shell.html:498-500`) và kéo `#chia-ke` (`ssh/js/khoi.js:43-46`) đổi cỡ theo từng `pointermove`, nên terminal resize liên tục ngay lúc này. Không phải animation nhưng cùng bệnh.

### 1.4. Quyết định đã chốt liên quan [MÃ]

Grep `animation|transition|motion|reduced|chuyển động|nhấp nháy|chớp` trong `docs/`: **không có quyết định về animation**. Ràng buộc gần nhất:
- `prd-jig-terminal-pty-2026-11-17/prd.md:82`, SM-28 `:165`: đổi bố cục, theme thì không nạp lại, không chớp, không mất chữ.
- `prd-jig-giao-dien-ssh-2026-11-17/prd.md:164`: hàng tab panel «hiện lại **ngay**, không chớp terminal».
- SM-24 `prd.md:161`: trễ phím → chữ vọng p95 không tệ hơn ttyd quá 5 ms.
- FR-66: dải «trên cùng vùng làm việc, trên cả Tab tệp lẫn terminal», *Reconnected* hiện 3 s.
- FR-101: PROD đỏ cả thanh, viền cửa sổ. FR-125 (`prd-jig-de-xuat-2026-11-20/prd.md:221`): mục *Appearance*, đổi là thấy ngay ở mọi màn.
- FR-126 (kế hoạch): tách Git, Argo, Jenkins; Argo hiện chỉ đọc, Sync còn là câu hỏi Q-P13.
- Prototype có một vòng xoay 0,8 s (`docs/prds/prototype-persona-2026-11-20/index.html:175`) nhưng không thành yêu cầu.

---

## 2. Nghiên cứu ngoài

### 2.1. Nguyên tắc

- **Apple HIG Motion** [URL 1]: «Don't add motion for the sake of adding motion»; làm motion tuỳ chọn, không dùng nó làm cách duy nhất để báo tin; phản hồi ngắn và chính xác; **«In apps, generally avoid adding motion to UI interactions that occur frequently»**; «don't make people wait for an animation to complete».
- **NN/g thời lượng** [URL 2]: 100–500 ms, phản hồi đơn giản ~100 ms, modal 200–300 ms, 500 ms đã thấy lê thê; vào dài hơn ra; càng thường xuyên càng phải ngắn và nhẹ; mặc định ease-out.
- **NN/g mục đích** [URL 3]: động để phản hồi, báo đổi trạng thái, dẫn không gian. Mắt ngoại vi rất nhạy với chuyển động nên vừa là lợi thế vừa là phiền; động ở khắp nơi thì mất tác dụng. Đừng tạo cảm giác gấp gáp.
- **NN/g, Nielsen thời gian chờ** [URL 4, 5]: 2–10 s hiện dấu đang làm; trên 10 s cần phần trăm.
- **Material** [URL 6]: short 50/100/150/200, medium 250–400 ms; standard `cubic-bezier(.2,0,0,1)`, decelerate `cubic-bezier(0,0,0,1)`, accelerate `cubic-bezier(.3,0,1,1)`.
- **WCAG 2.2**: 2.3.3 (AAA) motion do tương tác phải tắt được trừ khi thiết yếu; kỹ thuật C39, SCR40 [URL 7]. «Motion animation» không gồm đổi màu và opacity nếu không làm thay đổi kích thước, hình, vị trí cảm nhận [URL 8]. 2.2.2 (A): chuyển động hay nhấp nháy tự chạy, quá 5 s, song song nội dung khác thì phải có cách dừng; ngoại lệ khi không tương tác được trong lúc chờ [URL 9]. **`bk-nhay` vô hạn nên rơi vào 2.2.2**, lối dừng duy nhất hiện nay là cài đặt của macOS.

### 2.2. App cùng loại

- **Raycast, việc gọi bằng phím** (Emil Kowalski) [URL 10]: dùng hàng trăm lần một ngày, không có animation mở «That's the optimal experience»; hành động bằng phím: «You should never animate them»; UI dưới 300 ms. Đây là ý kiến một kỹ sư thiết kế, không phải tài liệu Raycast. Sổ tay Raycast không nhắc animation [URL 11].
- **VS Code** [URL 12]: `workbench.reduceMotion` = `on`/`off`/`auto` (mặc định `auto` theo hệ điều hành). Khuôn gần nhất cho lựa chọn của Jig. Hướng dẫn thông báo: một thông báo một lúc, tiến độ nên nằm ngay ở chỗ đang làm, thông báo là phương án cuối [URL 13].
- **Warp** [URL 14]: không có mục cài đặt animation; có bật/tắt nhấp nháy con trỏ, và thông báo lệnh dài, mặc định ngưỡng 30 s.
- **Ghostty** [URL 15]: chỉ hoạt ảnh cửa sổ quick terminal, mặc định 200 ms, đặt 0 là tắt.
- **iTerm2** [URL 16]: có tuỳ chọn tắt/bật hoạt ảnh làm mờ (bản 2.1); tài liệu gọi hoạt ảnh full screen của macOS là «annoying animation».
- **Linear, Arc, iTerm2 reduce motion**: tìm không ra nguồn chính thức về cách họ dùng animation. Không kết luận.

Điểm chung [SUY]: terminal và lệnh bằng phím đứng yên; động dành cho cửa sổ phụ, thông báo, và có công tắc.

### 2.3. CSS và WebKit

Safari 16.1 đi cùng macOS 13.0 [URL 17]. Tauri ghi WKWebView là thành phần hệ điều hành, cập nhật theo bản OS [URL 17]. Safari 18.0 có cho Ventura, Sonoma, Sequoia [URL 18] nhưng **không tìm được nguồn xác nhận cập nhật Safari trên Ventura có đổi WebKit của WKWebView hay không**. Vì vậy nền tối thiểu phải coi là WebKit của Safari 16.1, tính năng mới chỉ dùng kiểu lùi êm.

| Kỹ thuật | Safari | Dùng trong Jig? | Lý do |
|---|---|---|---|
| `transition`, `@keyframes`, `prefers-reduced-motion` | có từ trước 16 | **dùng** | nền |
| WAAPI `el.animate()` | 13.1 [URL 19] | **dùng** | hợp với DOM vẽ lại cả khối: so khoá xong mới chạy |
| `translate`, `scale`, `rotate` rời | trước 16 [SUY: 14.1] | **dùng** | không đè `transform` căn giữa |
| `linear()` (lò xo) | 17.2 [URL 20] | không cần | lò xo là trang trí; `cubic-bezier` đủ |
| `@starting-style` | 17.5 [URL 21] | không | `@keyframes` trên `[hidden]` làm được ở 16.1 |
| `transition-behavior:allow-discrete` cho `display` | thuộc tính 17.4 [URL 22], `display` động từ 18.0 [URL 18] | không | chỉ phục vụ hoạt ảnh thoát; Jig để thoát tức thì |
| View Transitions một tài liệu | 18.0 [URL 18, 23] | **không** | xem dưới |
| `interpolate-size`, `calc-size()` | chỉ Technology Preview (254); Safari ≤ 27.3 không [URL 24, 25] | **không** | chưa có ở bản ổn định; và động chiều cao là động layout |

**Vì sao không View Transitions:** mỗi Công cụ là tài liệu riêng nên chỉ chụp được iframe như một ảnh; lớp phủ `::view-transition` **nuốt cú bấm** trong lúc chạy, gỡ bằng `pointer-events:none` nhưng ảnh chụp vẫn không nhận bấm [URL 26]; terminal đang chảy chữ thì ảnh cũ là ảnh đứng [SUY]; thiếu ở macOS 13–14 gốc.

**Hiệu năng:** WebKit khuyên CSS Animation/Transition thay vì JS; chỉ `transform`, `opacity`, `filter` là không kéo theo vẽ lại; hoạt ảnh vô hạn giữ CPU/GPU bận kể cả khi không thấy [URL 27]. Low Power Mode hạ rAF xuống 30 fps trên iOS [URL 28] (macOS: không có nguồn). WebKit vừa sửa lỗi hoạt ảnh tăng tốc `opacity` về 0 có thể để phần tử **vẫn hiện hẳn** (Technology Preview 254, tháng 10/2026) [URL 24]: thêm lý do để không dựa vào hoạt ảnh thoát, và luôn gỡ DOM bằng `setTimeout`.

Cùng bản 254 còn sửa việc dựng lại thừa khi khung iframe **dời chỗ mà không đổi cỡ** [URL 24]: trên bản ổn định hiện tại, dời iframe theo từng khung là tốn. Đừng trượt iframe Công cụ.

---

## 3. Đề xuất, xếp hạng

Công: S ≤ nửa ngày, M 1–2 ngày, L > 2 ngày, gồm test [SUY]. Token ở §5. «Đo» dùng e2e WebKit sẵn có kiểu `tests/wk_*.swift`.

**Đ0. Hạ tầng (điều kiện của mọi mục). M.** Token ở `ui/token.css`; `html[data-dong]`; mục *Motion* trong Setup › Appearance; hàm `dong(el, khung, ms)` ở `cau/trang/chung.js` (tự trả về ngay khi Off). Tệp: `ui/token.css`, `ui/README.md`, `cau/trang/chung.js:91-98`, `cai_dat.html:33-47, 296`, `shell.html:7, 174-185`, `tests/giao_dien.test.cjs` (literal `MAC` phải thêm khoá), `tests/ui_kiem.py` (luật mới: không viết ms ngoài token). Không chạm Swift: WKWebView tự nhận `prefers-reduced-motion` từ macOS [SUY, cần đo một lần]. Sửa luôn mục 3 ở bảng 1.1.

| Hạng | Chỗ | Giải cái gì | Chuyển động cụ thể | Kỹ thuật | Tệp | Công | Rủi ro | Đo |
|---|---|---|---|---|---|---|---|---|
| **1** | SSH: dải `#dai`, dòng báo `#bao` | N1, N2. Terminal thôi nhảy khi báo tin | `#bao.tin` **nổi** góc phải dưới như cửa sổ tách; dải *Connection lost* giữ chỗ trong luồng, dải *Reconnected* **nổi, rời luồng ngay lúc nối xong** (gộp đổi cỡ với lượt vẽ lại sẵn có). Vào: `opacity` 0→1 + `translate:0 -6px`→0, `--tg-vua`, `--em-vao`; ra: opacity `--tg-nhanh`. Đổi màu vàng → xanh 200 ms | `@keyframes` + CSS vị trí | `ssh/trang.css:56, 88-92`, `ssh/js/dai.js:80-107`, `ssh/js/nen.js:54` | M | đổi chữ FR-66; nhãn nổi che dòng cuối terminal 3 s; `#bao` có nút (Open) phải bấm được | số `{t:'r'}` gửi lên trong một vòng mất/nối lại: nay ≥ 2, đích 1; dán ảnh: 0 |
| **2** | Toast `baoNho` (cửa sổ chính) | N3 | Xếp chồng trong một vùng, mới ở dưới, tối đa 3. Vào: opacity + `translate:0 8px`→0, `--tg-vua`; ra: opacity `--tg-nhanh`. Rê chuột thì dừng đếm 4 s. Toast trước dời lên bằng FLIP `--tg-vua` | WAAPI, gỡ bằng `setTimeout`, không chờ `finished` | `shell.html:32, 143` | S | test đọc `.bao-nho` ngay: DOM vẫn có ngay nên không vỡ; đếm toast cuối phải đổi bộ chọn | hai toast cách 1 s: không đè nhau (getBoundingClientRect), cả hai đọc được |
| **3** | Jenkins: build đang theo dõi, hộp `#bx` | N4, N5. Thấy tiến độ, hết giật | Thanh 3 px `scaleX` từ `tg/uoc` chạy linear tới tối đa .95 trong thời gian còn lại; quá ước lượng thì đứng ở .95 và chữ ghi *longer than usual*. Xong: thanh đầy rồi đổi màu ok/nang 200 ms, một lần. Ô stage: giữ nhịp 1,6 s nhưng **đồng bộ pha** (`startTime = 0` cho mọi hoạt ảnh `bk-nhay`) nên dựng lại không giật; chỉ nháy stage đang chạy, không nháy khi `cho` (chờ duyệt) | WAAPI `linear`, `transform-origin:left` | `cau/trang/jenkins.js:98-121`, `jenkins.css:2-7` | M | `estimatedDuration` của Jenkins có thể −1 hoặc sai nhiều: không có thì dùng thanh vô định của mục 4. Thanh không được nói «xong» sớm | phân số thanh ở giây t sai ≤ 2 %; số lần `bk-nhay` về đầu trong 60 s: 0 |
| **4** | Phản hồi lệnh dài: Refresh, *Check gate*, duyệt, merge, Compare, Fetch, Argo sign-in | N6 | **Sau 400 ms** mới hiện vạch 2 px chạy ngang ở đầu thẻ, 1,2 s/vòng; sau 10 s thêm chữ *Still reading, 12 s*. Dưới 400 ms: không hiện gì (khỏi chớp). Nút giữ bề rộng, không đổi chữ giật | `.j-cho::before` + `animation-delay:400ms` | `ui/thanh-phan.css`, `ui/mau.html` (bắt buộc có mẫu, `ui_kiem.py`), `cau/trang/chung.js` (bọc `gui`/`lay`), điểm gọi ở `jenkins.js`, `secret.js`, `trang_api.html` | M | vạch vô hạn → WCAG 2.2.2: gỡ ngay khi xong; Reduced: vạch đứng + chữ | trễ giả 200 ms: không có vạch; 3 s: có; sau khi xong `getAnimations()` rỗng |
| **5** | SSH: mở/đóng Explorer (⌘B, nút SSH, Hide) | N8 | **Bố cục nhảy một lần** như nay (một SIGWINCH). Chỉ nội dung trong cột (`.hp`, `.st`) trượt `translate:-10px`→0 (phải: +10) + opacity 0→1, `--tg-vua`, `--em-vao`. Đóng: tức thì. **Cấm động `width`, `grid-template-columns`** | `@keyframes` trên `.ssh-nav.mo>.hp, .mo>.st` | `shell.html:35, 73`, `:518` | S | `.mo` bị gỡ/gắn khi đổi màn nên có thể chạy lại: chỉ gắn lớp `vao` trong `moNav(true)` do người dùng | số `{t:'r'}` khi mở: 1; focus tới Hide ≤ 1 khung; phím gõ ngay sau ⌘B vào đúng chỗ |
| **6** | «Đích ở đây»: `toiHang`, `moO`, Go to Line, *Bring back* tab, build vừa duyệt | N9 | Nền hoặc viền `--accent-soft` → trong suốt, 900 ms, một lần, giữ 200 ms đầu. Không cuộn mượt: cuộn tức thì rồi nháy | WAAPI `background-color`/`outline-color`, hàm chung `nhayDich(el)` | `shell.html` (`toiHang`, `veTepNav`), `cai_dat.html:122`, `ssh/js/cua-so.js` (sau `veTab`), `ssh/js/soan.js` | S | Cây vẽ lại sau 5 s `doiFocus`: nháy theo đường dẫn, không theo nút DOM | sau ⌘⇧L đúng một hoạt ảnh ở đúng hàng |
| **7** | SSH: kéo tab terminal, đổi bố cục, tách cửa sổ | N10, N15 | Vào kéo: vùng thả opacity 0→1 `--tg-nhanh`. Trên đích (`.tren`): nền đậm hơn + viền liền, `--tg-nhanh`. Thả xong: hàng tab ở chỗ mới `nhayDich` 600 ms; **khung terminal không trượt**. Thả ra ngoài cửa sổ: tab mờ .4 lúc kéo | CSS transition + WAAPI | `ssh/trang.css:54-55` (thêm `.ed-dau.tren`), `ssh/js/terminal.js:189-231`, `:153` | S | `display:none`→hiện của `#tha` làm `dragover` trễ nếu động layout: chỉ opacity | có luật `.ed-dau.tren`; ảnh chụp hai trạng thái khác nhau; SM-28 giữ nguyên |
| **8** | SSH: mất/nối kết nối, *Connecting to…* | N11. Thấy bằng rìa mắt, hiểu đang thử | Chấm đổi sang xấu: quầng `scale` 1→1,8 + opacity .5→0, 600 ms, **đúng 3 lần** rồi đứng (< 5 s). Đang nối lại: không nháy liên tục, số lần thử nằm ở chữ như nay. Nối xong: chấm một quầng xanh 600 ms. Màn *Connecting/Restoring*: vạch của mục 4, sau 400 ms | `@keyframes` 3 vòng trên `::after` | `ssh/trang.css:10-11, 46, 58, 148`, `ui/thanh-phan.css:89-91`, `ssh/js/phien.js` (`veThanh`), `shell.html:823` | M | hàng tab vẽ lại là chạy lại: chỉ chạy khi trạng thái **đổi** (so `DAI`, `KN` trước đó) | đổi trạng thái 1 lần = 1 hoạt ảnh; 30 s ổn định: `getAnimations()` rỗng |
| 9 | Bảng Argo, Latest builds, *Builds awaiting approval*, *Waiting on me* | N7 | Ô **đổi giá trị** so với lần đọc trước: nền `--accent-soft` (xấu đi: `--nang-soft`) → trong suốt 1,2 s. **Không FLIP hàng.** Kèm sửa hành vi: chuột hay focus đang ở trong bảng, hoặc có ô tick, thì hoãn thay DOM và hiện *3 new, show* | so khoá `repo\|env`, WAAPI | `cau/trang/jenkins.js:41, 61-64, 93, 162, 196-200` | M | làm trước FR-126 thì phải dời: viết hàm ở `chung.js` | hoãn: hàng dưới chuột giữ nguyên `getBoundingClientRect` qua một nhịp 60 s |
| 10 | Upload vào Explorer | N12 | Thanh `scaleX` cập nhật tại chỗ, transition 200 ms linear; xong: hàng tệp mới `nhayDich` | vẽ hàng đợi theo `it.id` thay vì dựng lại | `shell.html:331-335, 67` | S–M | nút Cancel/Overwrite mất focus nếu dựng lại (nay đang vậy) | đổi `pt` không tạo nút mới |
| 11 | Activity (⌘⇧A), Request for DevOps | nói hướng «từ phải», nối mắt với nền | Activity: `translate:16px`→0 + opacity, `--tg-vua`, `--em-vao`; ra tức thì. Hộp Request: chỉ lớp nền opacity `--tg-nhanh` | `@keyframes` | `shell.html:86`, `ui/trang.css` (`.yc-nen`) | S | focus phải vào ô lọc ngay khung đầu | focus ở `#hd-o` trước khi hoạt ảnh xong |
| 12 | Cây tệp: mở thư mục | N13; mũi nhảy | Mũi của **hàng vừa bấm** xoay 0→90° `--tg-nhanh`. Hàng con không động. *Reading…* chỉ hiện sau 150 ms | WAAPI sau vẽ, `animation-delay` | `shell.html:63, 319-329` | S | cây lớn: chỉ một phần tử động | thư mục trả lời < 150 ms: không có khung nào có *Reading…* |
| 13 | Tab tệp: đóng bằng chuột | N14 | Các tab còn lại FLIP `translate` `--tg-nhanh`. Đóng bằng ⌘W: tức thì. Phương án rẻ hơn và tốt hơn: giữ bề rộng tab tới khi chuột rời hàng | WAAPI theo `duong` | `ssh/js/tabs.js:2-43` | M | bấm nhanh liên tiếp: FLIP phải huỷ cái cũ | 3 lần bấm × liên tiếp cùng toạ độ đóng 3 tab |
| 14 | Số *Waiting* trên rail, số SSH | thấy việc mới | Chỉ khi số **tăng**: `scale` 1→1,15→1, 200 ms, một lần | WAAPI | `shell.html:169, 22` | S | nhịp 60 s: không chạy nếu số không đổi | tăng 1 lần = 1 hoạt ảnh |
| 15 | Setup: bước 1–4, sắp thứ tự thanh công cụ | hướng đi, vật vừa kéo về đâu | Bước: opacity `--tg-nhanh`, không trượt. Thứ tự: FLIP `--tg-vua` | WAAPI theo `data-m` | `cai_dat.html:241, 290-296` | S | — | — |
| 16 | Hover nút, hàng, tab | mềm mắt | **Không làm**: hover vào tức thì là đúng. Nếu muốn, chỉ động lúc **rời** 80 ms | — | `ui/thanh-phan.css` | S | rê qua 50 hàng là 50 transition | — |
| 17 | Bỏ bớt: `.j-tabs` cuộn mượt | N16 | Đổi tab bằng phím hay lập trình: cuộn tức thì; chỉ để mượt khi người dùng lăn | bỏ `scroll-behavior` | `ui/thanh-phan.css:28-29` | S | — | đo trước: nếu không thấy trượt thì thôi |

### Ngoài bảng, nên sửa vì cùng bệnh
Gộp resize: `fit()` chạy mỗi lần `ResizeObserver` báo. Kéo `#chia-ke` hay mép Explorer nên **gửi `{t:'r'}` tối đa mỗi 100 ms và một lần cuối** (trailing), xterm vẫn fit ngay cho mượt [SUY]. Debounce không phải thuốc vạn năng: có báo cáo xterm.js debounce vẫn lệch, và `fit()` tự kích lại observer [URL 29, 30].

---

## 4. KHÔNG nên động, và vì sao

| Chỗ | Vì sao |
|---|---|
| **Bề rộng, chiều cao, toạ độ khung terminal** (Explorer, panel ⌘J, editor ↔ panel, ẩn rail, cửa sổ tách) | Mỗi khung hình đổi cột là một SIGWINCH (§1.2). Explorer 260–300 px ≈ 33–38 cột ở Menlo 13 (≈ 7,8 px/cột); 200 ms ở 60 fps là tới 12 lần resize, tmux và Claude Code/vim/htop vẽ lại từng lần [SUY từ mã] |
| **Nội dung terminal**: cuộn mượt, chữ hiện dần, con trỏ lướt, nhấp nháy | tmux giữ cuộn (`scrollback: 0`, `pty.js`), SM-24 |
| **Trượt/mờ iframe Công cụ khi ⌘1…⌘5, ⌘⌥←/→ đổi Host** | hàng trăm lần một ngày; dời iframe tốn ở WebKit hiện tại [URL 24]; terminal phải nhận phím ngay |
| **Bảng lệnh ⌘⇧P, ⌘O, ⌘P, ⌘⇧F** | gọi bằng phím, tần suất cao nhất [URL 1, 10]. Cùng một cách dù mở bằng chuột |
| **Menu chuột phải, *Session ▾*, popover Connections, gợi ý thư mục, tooltip** | menu macOS hiện tức thì; popover bám nút (`moKn`), người dùng bấm tiếp ngay |
| **Đổi Tab tệp, đổi tab terminal, mũi tên trong cây** | tần suất; ảnh chụp cũ/mới đè nhau chỉ làm mờ chữ |
| **PROD**: thanh đỏ, viền cửa sổ, dải PROD, nút khoá, hộp xác nhận, *End on Host*, *Delete* | an toàn phải có ngay ở khung đầu, không mờ dần; nút không được dời lúc người dùng ngắm; không đếm ngược tạo gấp [URL 3]. `haiLan` 3 s giữ như nay |
| **Hàng của bảng duyệt** (FLIP, sắp lại) | mục tiêu bấm không được chạy (N7) |
| **Skeleton shimmer, confetti, lò xo, parallax, hover bay bổng** | trang trí; shimmer vô hạn tốn pin [URL 27], vướng 2.2.2 |
| **Đổi theme, đổi cỡ (pageZoom)** | do AppKit đổi cả cửa sổ; mờ chéo chỉ web thì lệch thanh tiêu đề [SUY] |
| **Hoạt ảnh thoát dài** | chặn thao tác kế; lỗi opacity→0 của WebKit [URL 24]. Thoát tức thì, trừ toast và dải nổi 80 ms |

---

## 5. Token và công tắc

### 5.1. Token (đặt ở `ui/token.css`)

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--tg-nhanh` | 80 ms | hover lúc rời, vùng thả, mũi, thoát |
| `--tg-vua` | 140 ms | vào: toast, dải, Explorer, Activity, FLIP |
| `--tg-cham` | 200 ms | đổi màu trạng thái, thanh tiến độ giữa hai lần đọc |
| `--tg-nhay` | 900 ms | «đích ở đây» (mục 6, 7), chỉ màu |
| `--tg-quang` | 600 ms × 3 | quầng chấm trạng thái (tổng 1,8 s < 5 s) |
| `--tg-cho` | 1 200 ms lặp, trễ 400 ms | vạch đang làm |
| `--em-vao` | `cubic-bezier(.2,0,0,1)` | vào (Material standard) |
| `--em-ra` | `cubic-bezier(.3,0,1,1)` | ra (Material standard accelerate) |
| `--em-deu` | `linear` | tiến độ, màu |
| `--dich` | 1 | hệ số dời: mọi `translate`/`scale` viết dạng `calc(-10px * var(--dich))`; Reduced đặt 0 |

Trần: không gì quá 200 ms mà chặn thao tác; khoảng dời ≤ 16 px; không bao giờ động `width/height/top/left/margin/grid-*`; chỉ `opacity`, `translate`, `scale`, `rotate`, màu.

### 5.2. Công tắc

Setup › Appearance › **Motion**: `System` (mặc định) · `Reduced` · `Off`. Khoá `dong` trong `jig-giao-dien`: `auto` | `giam` | `tat`.

| | System, macOS bình thường | Reduced (hoặc System khi macOS bật Reduce Motion) | Off |
|---|---|---|---|
| Dời, phóng, FLIP | có | bỏ (`--dich:0`) | bỏ |
| Opacity vào | 140 ms | 80 ms | 0 |
| Đổi màu, nháy đích | 900 ms | 900 ms, chỉ màu | **tô đứng 900 ms rồi tắt** (không mất tin) |
| Quầng chấm | 3 vòng | chấm đậm hơn, không động | như Reduced |
| Vạch đang làm | chạy | vạch đứng + chữ giây | chữ giây |
| `bk-nhay`, con trỏ CodeMirror | có | đứng (`drawSelection({cursorBlinkRate:0})`) | đứng |
| Thanh tiến độ build | liên tục | nhảy theo lần đọc | nhảy theo lần đọc |
| Cuộn mượt | chỉ khi người dùng lăn | `auto` | `auto` |

```css
:root{--tg-nhanh:80ms;--tg-vua:140ms;--tg-cham:200ms;--tg-nhay:900ms;--dich:1;--em-vao:cubic-bezier(.2,0,0,1);--em-ra:cubic-bezier(.3,0,1,1)}
@media (prefers-reduced-motion:reduce){:root{--tg-vua:80ms;--dich:0}}
:root[data-dong=giam]{--tg-vua:80ms;--dich:0}
:root[data-dong=tat]{--tg-nhanh:0ms;--tg-vua:0ms;--tg-cham:0ms;--dich:0}
```
Off không được nâng ngược: chọn `System` mà macOS bật Reduce thì vẫn Reduced; không có lựa chọn *Full* để vượt cài đặt hệ thống.

Đường đi của giá trị: `chung.js` (`GD_MAC`, `gdSua`, `gdNghe`) đặt `data-dong` trên `<html>` của mọi iframe và cửa sổ tách; `shell.html:7` đặt trước khi vẽ như `rail-icon`. JS hỏi qua `dongMuc()` = `data-dong` + `matchMedia`, nghe `change`.

### 5.3. Luật viết mã

1. Trạng thái (`hidden`, focus, `aria-*`, gửi lệnh) đổi **ngay**; hoạt ảnh chạy theo sau, bỏ được, không ai chờ nó. Gỡ DOM bằng `setTimeout`, không bằng `finished`/`transitionend`.
2. `@keyframes` lúc vào chỉ đặt ở lớp nổi (toast, dải nổi, Activity, Explorer). Không đặt lên nội dung trong `.man` vì đổi mục là `display` đổi, mọi thứ chạy lại.
3. Chỉ động khi **giá trị đổi**, so với lần trước; tải lần đầu không động.
4. Không hoạt ảnh vô hạn trên phần tử bấm được: Playwright chờ phần tử đứng yên [SUY].
5. Mọi ms lấy từ token; `tests/ui_kiem.py` chặn `\d+m?s` trong `transition`/`animation` ngoài `ui/token.css`.
6. e2e chạy mặc định ở `dong:'tat'`; một bộ nhỏ chạy ở `auto` để đo.

---

## 6. Ba đợt

**Đợt 1, nền và hết nhảy (≈ 2–3 ngày):** Đ0, mục 1, 2, 5, 17 (đo rồi quyết), sửa mục 3 của bảng 1.1 để theo reduced motion. Xong khi: một vòng mất/nối mạng chỉ 1 resize, dán ảnh 0 resize, mở Explorer 1 resize; `Off` thì `document.getAnimations()` rỗng ở mọi màn; SM-24 không đổi.

**Đợt 2, trạng thái và kéo thả (≈ 2–3 ngày):** 6, 7, 8, 12, 14, 11. Xong khi: 30 s ổn định không có hoạt ảnh nào chạy (trừ `bk-nhay`, con trỏ).

**Đợt 3, việc dài (sau bước 1 của FR-126, ≈ 3–4 ngày):** 3, 4, 9, 10, 13, 15. Argo: chỉ nháy ô đổi; tiến độ Sync chỉ làm nếu Q-P13 chốt có Sync. Phần «hoãn thay bảng khi đang ngắm» của mục 9 là chuyện an toàn, **nên đưa lên đợt 1** nếu Phương đồng ý (câu 4).

---

## 7. Câu cần chốt

| # | Câu | Khuyến nghị |
|---|---|---|
| 1 | Có thêm mục *Motion: System / Reduced / Off* vào Appearance, mặc định System? | Có |
| 2 | Bảng lệnh, menu, đổi tab, đổi Công cụ: đứng yên hoàn toàn? | Có, kể cả khi mở bằng chuột |
| 3 | Dòng báo và dải *Reconnected* chuyển sang nổi, thôi đẩy terminal (sửa lời FR-66)? | Có; dải *Connection lost* vẫn giữ chỗ vì lúc đó terminal không dùng được |
| 4 | Bảng chờ duyệt: hoãn tự nạp khi chuột/focus ở trong hay đang có tick? | Có, làm ở đợt 1 |
| 5 | Phần Jenkins, Argo (đợt 3) đợi FR-126 tách trang? | Đợi bước 1 của FR-126; trước đó chỉ làm Đ0 và SSH/shell |

---

## 8. Nguồn

1. Apple HIG, Motion — https://developer.apple.com/design/human-interface-guidelines/motion.md
2. NN/g, Executing UX Animations — https://www.nngroup.com/articles/animation-duration/
3. NN/g, Animation purpose — https://www.nngroup.com/articles/animation-purpose-ux/
4. NN/g, Progress indicators — https://www.nngroup.com/videos/progress-indicators/ (chỉ đọc qua kết quả tìm)
5. J. Nielsen, The Need for Speed in AI — https://jakobnielsenphd.substack.com/p/the-need-for-speed-in-ai (chỉ đọc qua kết quả tìm)
6. Material motion tokens (material-web) — https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-sys-motion.scss ; trang m3.material.io không đọc được nội dung
7. WCAG, 2.3.3 Understanding — https://w3c.github.io/wcag/understanding/animation-from-interactions.html (bản nháp của biên tập)
8. WCAG, «motion animation» — https://raw.githubusercontent.com/w3c/wcag/main/guidelines/terms/21/motion-animation.html
9. WCAG, 2.2.2 Understanding — https://w3c.github.io/wcag/understanding/pause-stop-hide.html
10. E. Kowalski, You don't need animations — https://emilkowal.ski/ui/you-dont-need-animations
11. Raycast manual, Settings — https://manual.raycast.com/settings.md
12. VS Code 1.66, Reduce motion mode — https://code.visualstudio.com/updates/v1_66
13. VS Code UX, Notifications — https://code.visualstudio.com/api/ux-guidelines/notifications
14. Warp, All settings — https://docs.warp.dev/terminal/settings/all-settings/
15. Ghostty, Config reference — https://ghostty.org/docs/config/reference (qua kết quả tìm)
16. iTerm2 — https://iterm2.com/documentation/2.1/documentation-preferences.html , https://iterm2.com/documentation-one-page.html (qua kết quả tìm)
17. Tauri, Webview versions — https://v2.tauri.app/reference/webview-versions/
18. WebKit, Safari 18.0 — https://webkit.org/blog/15865/webkit-features-in-safari-18-0/
19. WebKit, Web Animations in Safari 13.1 — https://webkit.org/blog/10266/web-animations-in-safari-13-1/ (qua kết quả tìm)
20. WebKit, Safari 17.2 — https://webkit.org/blog/14787/webkit-features-in-safari-17-2/ ; https://caniuse.com/mdn-css_types_easing-function_linear-function
21. https://caniuse.com/mdn-css_at-rules_starting-style ; https://webkit.org/blog/15383/webkit-features-in-safari-17-5/
22. WebKit, Safari 17.4 — https://webkit.org/blog/15063/webkit-features-in-safari-17-4/ (qua kết quả tìm)
23. https://caniuse.com/view-transitions
24. Safari Technology Preview 254 — https://developer.apple.com/documentation/safari-technology-preview-release-notes/stp-release-254.md
25. https://caniuse.com/mdn-css_properties_interpolate-size
26. Bramus, View Transitions và tương tác — https://bram.us/2025/01/29/view-transitions-page-interactivity
27. WebKit, How web content can affect power usage — https://webkit.org/blog/8970/how-web-content-can-affect-power-usage/
28. WebKit bug 215745 (iOS) — https://bugs.webkit.org/show_bug.cgi?id=215745 (qua kết quả tìm)
29. xterm.js, Resize/reflow broken (bản chép của một issue) — https://lightrun.com/answers/xtermjs-xterm-js-resizereflow-broken- (qua kết quả tìm, chưa đọc trực tiếp)
30. https://github.com/huggingface/agent-manager/pull/3 (qua kết quả tìm)

## 9. Chưa biết, cần đo trên Mac trước khi làm

1. WebKit thật của WKWebView trên máy người dùng (in `CSS.supports('transition-behavior','allow-discrete')`, `'startViewTransition' in document`). Chỉ biết một Mac đo ngày 17/11 là macOS 15.7.3.
2. `matchMedia('(prefers-reduced-motion: reduce)')` trong WKWebView có đổi ngay khi bật Reduce Motion ở macOS không, kể cả trong iframe.
3. N16 (hàng tab có trượt mỗi lần ⌃Tab), N4 (độ giật thấy được), N7 (hàng dịch dưới chuột).
4. Số `{t:'r'}` thực khi mất/nối mạng và khi mở Explorer ở bản 1.15.1, làm mốc trước/sau.
5. Số cột đổi và số resize ở §4 là tính tay, chưa đo.

# XÉT — theme Frost + Midnight trung tính (vỏ `jig-svc-vo` · lõi `jig-svc-loi`)

Ngày 2026-12-14. Kiểu XÉT: chỉ đọc mã, không sửa tệp nào ngoài báo cáo này. Mã AC dưới đây là mã tạm `T-n`; lead cấp số thật (sau AC-361).
Nguồn thiết kế: `../zip/src/index.css`, `../zip/src/components/FrostAccents.tsx`, `../zip/src/App.tsx`.

## 0. Trạng thái gốc (chạy 2026-12-14, trước khi đổi gì)

| Lệnh | Kết quả |
|---|---|
| `python3 tests/ui_kiem.py` | xanh, 47 ok |
| `python3 tests/kiem_mau.py` | xanh: 0 mã màu thô trong 72 tệp (theme: midnight.css) |
| `node --test tests/khung_midnight.test.cjs` | xanh, 22/22 |
| `node --test man/setup/tests/setup_midnight.test.cjs` | xanh, 52/52 |
| `python3 tests/ranh_gioi.py` | xanh (nợ 1.22: 378 selector, 458 tên toàn cục) |
| `python3 tests/tach_cau.py` | **đỏ sẵn**, không liên quan theme: `git show b1f37e6:cfm-devops-console/devops_cau.py` không có trong repo này (tests/tach_cau.py:114) |

Kết luận gốc: toàn bộ màu đã nằm trong một tệp (`ui/theme/midnight.css`). `kiem_mau` xác nhận không còn mã màu thô ở ui/, man/*/trang/, shell.html. Vì vậy cả hai việc (thêm Frost, bỏ navy khỏi Midnight) chủ yếu là đổi token. Phần khó là: (a) phục vụ nhiều theme và đặt theme trước lần vẽ đầu ở mọi khung; (b) chuyển theme mượt; (c) lớp tuyết; (d) các khoá test ghim token theo prototype.

---

## 1. Đường đi để có hai theme chuyển được lúc chạy

### 1.1 Hiện trạng: chỉ một theme được phục vụ
- `cau/pages.py:11`: `THEME` chỉ đọc `ui/theme/midnight.css`. Ba khối ghép đều dựa vào nó:
  - `UI` (:12) = THEME + token.css + thanh-phan.css, cho shell `/*__UI__*/` và trang 1.22;
  - `CSS` (:13) = UI + trang.css, cho trang 1.22, cửa sổ tách, trang lỗi;
  - `MIDNIGHT` (:15) = THEME + ui.css, cho mọi trang dựng theo prototype qua `tool_page` (:33).
- Shell: `cau/core.py:19` thay `/*__MIDNIGHT__*/` và `/*__UI__*/`, nên shell nhận THEME hai lần (vô hại).
- Trang màn Midnight (`man/{cho,jenkins,git,argo,api,setup}/trang/*.html`, `man/secret/trang/sm.html`, `man/ssh/trang/sh.html`): có `<style>__MIDNIGHT__</style>` và `data-theme="midnight"` ghim cứng ở dòng 1.
- Trang 1.22: `man/secret/trang/secret.html`, `man/ssh/trang/ssh.html` (`/ssh/cu`), cửa sổ tách `man/ssh/trang/tach/tach.html` (`/ssh/tach`, man/ssh/cau/__init__.py:112). Ba trang này nhận `pages.CSS` và **không có** `data-theme`. Chúng vẫn ra Midnight là nhờ selector `:root` trong midnight.css:6.
- `ui/token.css` (trang 1.22, shell): mọi tên cũ đều là `var(--…Midnight)`, không có mã màu (ui/token.css:4-18). Đổi theme thì trang 1.22 và tách đổi theo, miễn là `data-theme` được đặt.
- Danh sách theme cho Setup: `man/setup/cau/midnight.py:656 _themes()` glob `ui/theme/*.css`; tên là `stem.capitalize()`.

**Selector:** midnight.css:6-7 là `:root, html[data-theme="midnight"]`. Tệp `frost.css` khai `html[data-theme="frost"]` (độ ưu tiên 0,1,1, cao hơn `:root` 0,1,0) nên thắng bất kể thứ tự ghép. Cái bẫy: **token nào Frost thiếu sẽ rơi về giá trị Midnight qua `:root`**, nên màu navy hay indigo lọt sang Frost mà không ai thấy. Bộ khoá của Frost phải bằng đúng bộ khoá của Midnight (xem T-V1).

### 1.2 `JIG.setTheme` chưa có ở đâu
- `ui/jig.js:146` (`export const JIG = {…}`) không có `setTheme`. `ui/chung.js` và shell.html cũng không có.
- Setup mở khoá thẻ theme khi `typeof JIG.setTheme === 'function'` (man/setup/trang/setup.js:322). Bấm thẻ thì ghi `ten_theme` bằng `lookSet` (setup.js:561, :28-34) rồi gọi `JIG.setTheme(id)`.
- Shell nạp `ui/jig.js` bằng module (shell.html:125-127), nên `window.JIG` có ở shell. Shell **không** nạp chung.js.

### 1.3 Lan sang mọi khung và cửa sổ
- Đường lan đã có: `storage` event của khoá `jig-giao-dien`.
  - shell.html:335 nghe để đổi rail;
  - `gdNghe` ở ui/chung.js:164 nghe trong mọi trang có chung.js, gồm trang màn, 1.22 và tách;
  - chú thích ui/chung.js:153 ghi rằng mọi màn và cửa sổ phụ cùng origin nhận ngay.
- Cửa sổ tách (main.swift:311-345) và cửa sổ workspace phụ `/?cua=phu` (main.swift:505-530) dùng chung processPool và websiteDataStore, nên cùng localStorage. Thực tế FR-125 đã dựa vào đường này (tests/e2e_gd_wk.sh).
- Hệ quả: **không cần app Mac chuyển tin và không cần đi dò `frames`**. Trang ghi `ten_theme` thì mọi document khác nhận `storage`. Riêng document vừa ghi phải tự áp.
- Iframe chưa nạp (`data-src`, shell.html:288 `napKhung`) đọc theme lúc nạp. Iframe đã nạp nhưng ẩn (`section.man{display:none}`, shell.html:45) vẫn nhận `storage`, nên đã đúng theme khi được hiện.

### 1.4 Tránh nháy màu cũ lúc mở
- Shell có script đầu `<head>` (shell.html:7) đọc `jig-giao-dien` trước lần vẽ đầu. Đây là chỗ đặt theme cho shell.
- Trang màn thì không có chỗ chạy sớm: `__CHUNG__` nằm ở cuối `<body>` (khuôn ở ui/README.md). Nếu đặt theme từ chung.js, WebKit có thể đã vẽ một khung hình Midnight trước đó.
- **Đề xuất (lõi):** một script khởi động nhỏ, chèn ngay sau `<head>` của **mọi** phản hồi HTML ở một chỗ duy nhất, là `Handler._send` khi `text/html` (cau/server.py:27), hay `pages.dau(body)` được gọi từ đó. Cách này phủ shell, mọi trang màn, trang 1.22, tách và trang lỗi mà không sửa 11 tệp HTML của các chủ màn. Nội dung script là tệp vỏ `ui/theme-dau.js` (đặt tên tạm), lõi chỉ chèn kèm danh sách id theme hợp lệ (glob ui/theme). Script làm ba việc:
  1. đọc `jig-giao-dien.ten_theme`, kiểm trong danh sách, đặt `html[data-theme]`;
  2. đặt lớp tuyết và chuyển động trên `<html>`;
  3. nghe `storage` để áp theme mới có chuyển mượt (mục 2), rồi phát `jig-theme` cho terminal.
- Phương án B: cookie `jig_theme` để cầu thay `data-theme` lúc phục vụ. Cách này không cần script, nhưng có hai nguồn sự thật (cookie và localStorage), trái D-41. Không khuyên dùng.

### 1.5 CSP (cau/server.py:36-37)
`default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'self'; font-src data:; img-src data:`.
- Style nội tuyến, `style.cssText` và script khởi động nội tuyến đều được phép. View Transitions và `@property` không phải tài nguyên nên CSP không chặn.
- **Font ngoài bị chặn.** Thiết kế zip nạp Red Hat Display, Instrument Sans, Source Code Pro và Material Symbols từ fonts.googleapis.com (zip/index.html). Muốn dùng thì có ba đường:
  - (a) vendor woff2 nhúng `data:` trong frost.css: mỗi trang, kể cả iframe, nặng thêm khoảng 150-250 KB;
  - (b) route `/ui/font/*` và `font-src 'self'`: đổi CSP ở lõi, vendor font OFL kèm LICENSE;
  - (c) giữ font hệ thống.

  Khuyên (c), trừ khi Authority muốn khác. Đổi font giữa hai theme làm chữ chảy lại (reflow), nên chuyển theme sẽ không mượt. Material Symbols **không** chuyển: `tests/kiem_icon.py` chỉ cho bộ icon prototype.
- `img-src data:` đủ cho viền tuyết và vân băng dạng `url("data:image/svg+xml,…")`.

### 1.6 Lỗi ngầm sẽ lộ khi có theme thứ hai (vỏ)
- **ui/chung.js:88**: chọn lớp của băng «Finish setup first» bằng `dataset.theme==='midnight' ? 'callout warn' : 'j-bao j-bao--vua'`. Nghĩa là nó dùng data-theme để phân biệt trang Midnight với trang 1.22.
  - Ở theme frost, trang Midnight sẽ nhận lớp 1.22 `j-bao`, lớp này không có trong ui.css.
  - Ngược lại, nếu script khởi động đặt `data-theme` cho trang 1.22 thì trang đó nhận `callout`, lớp không có trong CSS 1.22.

  Phải đổi sang dấu hiệu khác, ví dụ `document.querySelector('main.view#view')` hay `window.JIG`.
- **ui/chung.js:159-160 `gdSua`** chỉ giữ theme/co/font/tco/rail/rail_ben/ben/thu_tu. Nó bỏ `ten_theme`, `motion` và khoá tuyết sắp thêm. Vì vậy `gdDoc()` (:161) và `gdNghe` (:164) trả về đối tượng thiếu các khoá này; `gdLuu` (:163, hiện không ai gọi) mà được gọi sẽ xoá `ten_theme`. setup.js:14 đã phải ghi thẳng để né.
- `ui/token.css:52-53` và `ui/chung.js:96`: thuộc tính `data-dong` (giam/tat) **không ai đặt** (grep rỗng), nên là móc chết. Calm thật nằm ở `body.st-calm`: ui/jig.js:497 đặt khi mount, setup.js:33. Shell không có st-calm.

---

## 2. Chuyển MƯỢT

### 2.1 Cơ chế đề xuất (mặc định)
Lớp tạm `html.jig-doi-theme`, đặt **trong từng document** (shell, mỗi iframe, tách, cửa sổ phụ), bằng script khởi động khi nhận `storage` hoặc khi `setTheme` chạy:
```
html.jig-doi-theme *, html.jig-doi-theme *::before, html.jig-doi-theme *::after {
  transition: background-color var(--d-3) var(--ease), color …, border-color …, box-shadow …, fill …, stroke …, outline-color … !important }
```
Đặt lớp, đổi `data-theme` trong cùng tick, gỡ lớp sau khoảng 360 ms (`--d-3` 320 ms cộng đệm). Không đặt lớp khi `prefers-reduced-motion`, Calm hay tab ẩn: lúc đó đổi tức thì.

Vì sao chọn cách này:
- chạy ở mọi WebKit, mọi document đều tự làm như nhau;
- thử được trên DOM giả (`tests/dom_gia.cjs`);
- iframe ẩn (display:none) không tốn gì.

Hai cái giá:
- Trong khoảng 360 ms, `transition` của component (pill `.seg`, `.tabs .ink`, ui.css:99,103) bị đè.
- `!important` trong `@layer ui` thắng cả trang màn. Nên để quy tắc này **ngoài layer**, trong script hay CSS khởi động.

### 2.2 Thứ không nội suy được (sẽ nhảy nếu không xử lý thêm)
| Thứ | Ở đâu | Cách |
|---|---|---|
| Gradient: `--bg-grad` (body, ui.css:16; shell.html:15), `--accent-grad` (`.btn.primary` ui.css:71, vạch rail ui.css:36, `.tabs .ink` :99) | background-image không nội suy | Tách điểm màu của gradient thành token màu, đăng ký `@property --x{syntax:'<color>';inherits:true}` (Safari 16.4+), transition trên `:root` trong lúc đổi. WebKit cũ thì nhảy |
| `backdrop-filter` của `.topbar`, `.toast`, `.ag-pop`, `.selbar`, `--glass` | không nội suy màu nền mờ tốt | Chấp nhận |
| `color-scheme`, thanh cuộn (`scrollbar-color`), `::selection` | — | Chấp nhận (cả hai theme đều tối) |
| Shadow khác số lớp (`--glow` Midnight 2 lớp, Frost 2 lớp) | nội suy được nếu cùng số lớp | Giữ cùng số lớp giữa hai theme |
| xterm (DOM renderer, vendor không có addon canvas/webgl) | `man/ssh/trang/sh-term.js:18-21` đọc `--tm-*` một lần lúc tạo; `setTheme()` ở :140 **có nhưng không ai gọi** | Chủ SSH: nghe `jig-theme` rồi gọi `XT[*].setTheme()` (gần sh.js:1468). Cửa sổ tách và 1.22: `js/pty.js:283-287` chỉ nghe `prefers-color-scheme`, phải thêm `jig-theme`. ttyd lui (`js/theo-term.js`) đi theme qua query: phải nạp lại. Bảng màu đổi một lần (nhảy, không nội suy) |
| CodeMirror (`ssh_cm/entry.js`) | chỉ dùng `var(--t-*)`, `var(--ink)`, … | Tự đổi, nội suy theo lớp tạm |
| Canvas | Jig chỉ dùng canvas để đo font (setup.js:366) | Không ảnh hưởng |

### 2.3 View Transitions API
- `document.startViewTransition` có trong WebKit từ Safari 18. WKWebView dùng WebKit hệ thống, nên chỉ có khi máy đã cập nhật Safari 18 trở lên. Mức sàn trong stack là macOS 13, chưa bảo đảm.
- Nếu snapshot của shell chụp cả iframe cùng origin thì một cú cross-fade sẽ phủ luôn gradient, xterm và backdrop. Đó là bản đẹp nhất.
- **Chưa kiểm được ở đây** (cần Mac). Khuyên làm spike S trên Mac:
  - shell gọi `startViewTransition(() => setTheme trong mọi khung)`;
  - chụp ảnh giữa chừng xem iframe có cross-fade không.

  Có thì dùng VT ở shell, iframe bỏ lớp tạm; không thì dùng 2.1.
- Cửa sổ tách vẫn dùng 2.1.

---

## 3. Lớp tuyết rơi

Thiết kế zip (FrostAccents.tsx:59-84, index.css:254-280):
- 7 hạt `span` trong một dải `fixed` cao 288 px ở đáy, z-0, đặt sau nội dung;
- `snowFall` 12 s rơi 320 px;
- reduced-motion: tắt, opacity .35;
- Setup có công tắc «Ambient snowfall».

Đề xuất cho Jig:
- **Chỗ đặt: trong từng document, bằng pseudo-element, không thêm DOM.** Shell phủ lên iframe không ổn: iframe là document đục (body có `var(--bg-grad)`), nên lớp ở shell nằm dưới thì không thấy, nằm trên (pointer-events:none) thì tuyết đè lên chữ. Thiết kế đặt tuyết **sau** thẻ.
  - Dùng `body::before` và `html::after` (hay `body::after`), `position:fixed; inset:0; pointer-events:none; z-index:-1` trong stacking context gốc. Như vậy tuyết vẽ trên nền, dưới nội dung; thẻ đục gần hết (90-96 %) thì che, giống thiết kế.
  - Iframe ẩn display:none không chạy hoạt ảnh. Chỉ màn đang hiện và shell (rail, topbar) tốn.
  - Không thêm phần tử nên phép đo anatomy 1:1 (tests/proto/probe.js:30-41) không lệch, và không chủ màn nào phải sửa HTML.
- **Dày hơn:**
  - 2-3 lớp ảnh nền `radial-gradient` lặp ô (ô 180-260 px, 4-8 chấm mỗi ô, cỡ 1-3 px, độ mờ khác nhau). Mỗi lớp là một pseudo-element cao gấp đôi, động bằng `transform: translate3d(x, y)` lặp vô hạn, tốc độ khác nhau để có chiều sâu.
  - Mục tiêu: ≥ 80 hạt thấy được ở 1440×900, so với 7 của zip. Phủ cả chiều cao hoặc dải dưới 40-60 %: Authority chọn.
  - Mật độ và độ mờ là token `--fr-snow-*` trong frost.css.
  - **Không** động `background-position`, vì sẽ vẽ lại mỗi khung hình.
- **Tôn trọng reduced-motion: bẫy.** ui/ui.css:26 đặt `*::before,*::after{animation-duration:1ms!important}` trong `@layer ui`.
  - Với hoạt ảnh `infinite`, quy tắc này khiến hạt nháy giật mỗi 1 ms và đốt CPU.
  - Theo luật cascade, important ở layer sớm thắng important ở layer sau và cả không layer, nên không đè được bằng `animation:none!important`.
  - Phải tắt bằng **`content:none`** (hay `animation-name:none`, thuộc tính khác với cái ui.css ghim) trong bốn trường hợp: `@media (prefers-reduced-motion:reduce)`, Calm (`body.st-calm` và lớp trên `<html>` do script khởi động đặt cho shell), công tắc tuyết tắt, theme khác frost.
  - (Cùng bẫy này đang có sẵn với `.dot.run` pulse và `.spin` vô hạn ở reduced-motion: ngoài phạm vi, ghi để biết.)
- **Bật/tắt:** khoá mới `jig-giao-dien.tuyet` (mặc định bật ở frost). Script khởi động đặt `html.tuyet-tat`. Setup thêm công tắc (chủ Setup). `gdSua` phải giữ khoá này (1.6).
- **Chi phí:**
  - Pseudo-element động bằng transform là lớp GPU, chỉ ghép (composite), không layout hay paint mỗi khung.
  - Điểm đắt là `backdrop-filter: blur(12px)` của `.topbar` (ui.css:43), `--glass`, toast, `.ag-pop` nằm **trên** lớp tuyết: mỗi khung hình phải làm mờ lại.
  - Đề xuất ở frost: topbar dùng nền đặc 80 % như zip (`bg-dark-surface/80 backdrop-blur-md`) và đo. Nếu tốn thì loại tuyết khỏi dải topbar (mask).
  - Đo trên Mac: CPU của tiến trình WebContent khi rảnh 60 s, so frost có tuyết với frost không tuyết.

---

## 4. App Mac (`app/main.swift`)

- `GiaoDien` (main.swift:283-308):
  - `hopLe` chỉ nhận `theme ∈ {auto, light, dark}` và `co`;
  - `beNgoai` luôn là `.darkAqua` (D-26);
  - `ap()` chỉ đặt `pageZoom`.

  Không có mã màu navy hay giả định navy nào. Setup gửi `{theme:'dark', co}` (setup.js:30), không gửi `ten_theme`; khoá thừa không làm `hopLe` hỏng.
- `apGiaoDien` (main.swift:1080-1087) áp cho cửa sổ chính, mọi cửa sổ tách và workspace. Không có `underPageBackgroundColor` hay `drawsBackground`.
- Trang chờ «Starting…» (main.swift:1326) có `color:#778`, một màu xám hơi lam. Đổi sang xám trung tính nếu muốn sạch tuyệt đối (lõi, S, tuỳ chọn).
- **Đổi theme không cần báo app.** Cả hai theme đều tối và D-26 đứng vững. Chỉ khi có theme sáng mới phải mở lại D-26 (NSApp.appearance, prefers-color-scheme).
- Đổi `ui/theme/*.css` và `cau/pages.py` thì có cần dựng lại app không: `build-app.sh` chép `ui/`. Cần xác nhận trong danh sách `cp` khi làm. App chạy cầu từ Resources, nên muốn thử trong app thật phải dựng lại (deploy.sh).

---

## 5. Midnight còn ánh xanh: mọi chỗ phải đổi

`kiem_mau` bảo đảm không còn chỗ nào ngoài `ui/theme/midnight.css`, trừ app Swift ở mục 4. ui.css, shell.html, token.css và CSS các màn chỉ dùng `var(--…)`. Đổi tệp theme là đổi hết.

Token xanh hay indigo trong `ui/theme/midnight.css` (sắc độ 190-260°, độ bão hoà > 8 %):

| Nhóm | Token (dòng) | Ghi chú |
|---|---|---|
| Nền, bề mặt | `--bg` #070B17 (:11); `--bg-grad` hai quầng #1B2350, #12203F (:12-13); `--rail` (:14); `--surface`/`-2`/`-3` (:15-17); `--overlay` (:18); `--glass` (:19) | Navy, phải trung tính |
| Viền | `--line` (:22), `--line-strong` (:23), `--line-control` #636D8C (:25, M-K8) | Navy và xám lam |
| Chữ | `--ink` #E8ECF8, `--ink-2` #A4AECB, `--ink-3` #828BA5 (M-K8), `--ink-inv` (:28-31) | Trắng ngả lam, xám lam |
| Nhấn | `--accent` #7C8CFF, `--accent-hover`, `--accent-soft`, `--accent-ink`, `--on-accent`, `--accent-grad` (indigo → violet → teal) (:34-40); `--line-focus` (:24); `--glow` (:67); `--selection` (:75); `--ws-1` (:58) | **Quyết định Authority** (mục Q1) |
| Phụ | `--idle`, `--idle-soft` #6E7896 (:48); `--brand-tile` #E8ECF8 (:61); `--scroll` (:72); `--skeleton-a/b` (:73-74) | Trung tính được |
| Tô mã, terminal | `--t-cmt` #8E9AA7, `--t-fn` #9DB8FF, `--t-dong`, `--t-chon` (indigo) (:78-79); `--tm-background`, `--tm-cursorAccent` #070B17, `--tm-foreground`, `--tm-cursor` #E8ECF8, `--tm-selectionBackground` #34466F, `--tm-black` #2C3A63, `--tm-white`, `--tm-brightBlack`, `--tm-brightWhite` (:82-84) | Nền và chữ terminal phải trung tính. `--tm-blue`, `--tm-brightBlue` là màu ANSI «blue»: **giữ** |
| Ý nghĩa: giữ | `--info*` (:46), `--env-sit` (:51), `--run*`, `--env-pt` violet (:47, :52), `--glow-run` (:69), `--t-kw` (:78), `--tm-magenta`/`brightMagenta` | Mang nghĩa (SIT xanh dương, đang chạy tím). Đổi là đổi ngôn ngữ trạng thái: không đổi |

Giá trị trung tính mẫu, đã tính tương phản:

| Token | Giá trị | Tương phản |
|---|---|---|
| `--bg` | #0A0A0B | — |
| `--surface` | #141416 | — |
| `--surface-3` | #222226 | — |
| `--ink-2` | #A8A8B0 | 6.7 trên surface-3 |
| `--ink-3` | #8A8A93 | 4.63 trên surface-3, ≥ 4.5 nên đạt M-K8 |
| `--line-control` | #6B6B73 | 3.00, sát sàn; #707078 cho 3.23 |

Bộ mẫu theo zinc, vẫn hơi lạnh (~240°, độ bão hoà 3-5 %). Nếu Authority muốn đen tuyệt đối thì dùng R=G=B (Q2).

Ngoài tệp theme:
- Setup ghi chữ «Deep navy, indigo glow» (man/setup/trang/setup.js:323), phải đổi. Prototype cũng có chuỗi này, ảnh hưởng phép đo P2.
- main.swift:1326 `#778`.

---

## 6. Test và khoá sẽ đỏ

| # | Test (dòng) | Đỏ khi | Cách sửa hợp lệ |
|---|---|---|---|
| 1 | `tests/ui_kiem.py:119-125` **AC-260** «token Midnight đúng tên và giá trị prototype» | Đổi bất kỳ token Midnight nào (danh sách `sai`), hoặc thêm token mới vào midnight.css (`them`) | (a) **Khuyên:** Authority ghi quyết định «Midnight trung tính», cập nhật bản prototype `docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype/theme/midnight.css` cùng giá trị (giữ lệch M-K8, M-K5). Test giữ nguyên, phép đo 1:1 cũng xanh. (b) Mã lệch mới (M-K12) kèm danh sách khoá được lệch trong test, cộng dòng §9 PRD Midnight. Không thêm token trang trí vào midnight.css: để trong frost.css |
| 2 | `tests/ui_kiem.py:102-117` **AC-56** tương phản (bảng `GRANTS`, chỉ chạy Midnight) | Giá trị trung tính hụt sàn | Chọn giá trị đạt (mục 5). **Thêm** vòng cho Frost: `for name, table in (("Midnight",…),("Frost",…))`, đọc frost.css cộng bí danh token.css |
| 3 | `tests/ui_kiem.py:183` **AC-58** «đủ token terminal» | Chỉ kiểm Midnight | Thêm kiểm 21 khoá `--tm-*` cho Frost |
| 4 | `tests/ui_kiem.py:85-87` **AC-56** «các trang nhúng bộ dùng chung» đòi chuỗi `replace("/*__UI__*/", pages.UI)` trong mã cầu | Lõi viết lại cau/core.py:19 | Giữ nguyên chuỗi, hoặc sửa test cùng commit |
| 5 | `tests/ui_kiem.py:177-178` FR-168 đòi `"--rail-w: 72px"` trong midnight.css | Không đỏ nếu Frost không đổi `--rail-w`. Zip là 80 px (`w-20`) | Khuyên Frost giữ 72 px, vì đổi bề rộng là layout nhảy khi chuyển theme |
| 6 | `tests/kiem_mau.py:46-49` | frost.css thiếu `html[data-theme="frost"]` | Khai đúng. Mọi mã màu và data-URI của Frost nằm trong `ui/theme/frost.css` (thư mục được miễn). **Không** đặt quy tắc trang trí có rgba vào ui.css (sẽ đỏ :50-55) |
| 7 | `tests/khung_midnight.test.cjs:212-230` keyframe của prototype có mặt và **giống từng chữ** | Định nghĩa lại `viewIn`, `pop`, `flash`… trong `ui/*.css` | Không định nghĩa lại. Keyframe riêng của Frost đặt tên mới (`frSnow`…) trong `ui/theme/frost.css`. `kf` chỉ quét `ui/*.css` cấp một, không quét `ui/theme/` |
| 8 | `tests/khung_midnight.test.cjs:236-240` `--ease`, `--ease-spring`, `--d-1..3` như prototype: `mine` nối **mọi** tệp trong `ui/theme` theo thứ tự readdir, nên `frost.css` đứng trước `midnight.css` | frost.css khai `--d-*` khác (zip: 120/240/160 ms), regex bắt giá trị của frost | Frost không khai lại token chuyển động. Hoặc sửa test đọc riêng midnight.css (S, cùng commit) |
| 9 | `man/setup/tests/setup_midnight.test.cjs:550-556` AC-305 «lõi chưa có JIG.setTheme: daylight.css vẫn Coming soon» | Ngay khi `ui/jig.js` có `JIG.setTheme` (test nạp jig.js thật, setup_dom.cjs:101) | Chủ Setup sửa ca: dựng tình huống «không có tệp» bằng fixture `themes` thiếu id, thay vì dựa vào việc thiếu `setTheme`. Hoặc test tạm gán `JIG.setTheme = undefined` (ca :530 đã làm kiểu này) |
| 10 | `tests/e2e_gd_wk.sh:50,87` (Mac) chờ đúng `Midnight In use,Daylight Coming soon,Phosphor Coming soon` | Thẻ Frost xuất hiện (M.themes có frost) | Sửa chuỗi chờ, thêm ca: chọn Frost thì mọi khung có `data-theme=frost`, app vẫn nhớ `dark` (:103) |
| 11 | `tests/proto/*` (do-1-1, Mac): probe ghi `rail.bg` (probe.js:75), nhãn P2 | Midnight đổi nền rail; chữ «Deep navy, indigo glow» đổi | Như 1(a): cập nhật bản prototype (theme và `screens/setup.js`), không lệch. Nếu chọn 1(b) thì thêm mã vào `tests/proto/mien_tru.json` **và** §9 PRD Midnight (so.py từ chối mã không có trong §9) |
| 12 | `tests/ranh_gioi.py` | Selector Frost trong CSS màn không mang tiền tố. Thêm tệp test mà không khai ở `tests/LOI` hay `man/*/tests/TESTS` | Selector kiểu `html[data-theme="frost"] .jk-x` vẫn có `.jk-` nên qua. Khai test mới |
| 13 | `tests/kiem_icon.py` | Mang Material Symbols từ zip sang | Không mang; dùng `icon()` của ui/jig.js |

---

## 7. `ui/ui.css`: hoạt ảnh và trang trí

### 7.1 Keyframe chung: tất cả lấy màu qua token, nên tự đổi theo theme
| Keyframe (dòng) | Màu dùng | Frost |
|---|---|---|
| `viewIn` :48, `rowIn` :119, `pop` :148, `slideIn` :161, `toastIn` :169, `agPopIn` :233, `fade` :146, `spin` :180 | không có màu (opacity, transform) | Giữ nguyên |
| `flash` :121 | `--accent-soft` | Frost accent trắng thì chớp trắng 12 %: hợp «frost». Không cần biến thể |
| `pulse` :92 (`.dot.run`, glow `--glow-run`) | `--run`, `--glow-run` | Giữ violet (zip có `action-merge` #A78BFA) |
| `jkBeat` :217 | `--warn` | Giữ |
| `shimmer` :178 (`.skel`, `.jk-bar.flow` :220) | `--skeleton-a/b`; `--ok`, `--run` | Frost đặt skeleton theo zinc |
| Keyframe của màn: `jkNew`, `jkFlash`, `jkPop` (jenkins.css), `agLine`, `agBeat` (argo.css), `glReady` (git.css, `--glow`), `smSwap` (sm.css, `--glow`), `chNew`, `smDone`, `stOk`, `shFresh` | `--accent*`, `--glow`, `--ok*`, `--warn*`, `--err*` | Tự đổi. `--glow` của Frost lấy từ `.stitch-btn-glow` (`0 6px 20px -4px` trắng 24 %, `0 3px 8px` đen 55 %) |

Không keyframe nào cần biến thể riêng. «Giữ hay chuyển animation» được đáp bằng giá trị token của Frost: `--accent`, `--accent-soft`, `--glow`, `--accent-grad`, `--selection`, `--line-focus`.

Rủi ro thị giác cần duyệt khi Frost dùng accent trắng:
- `a{color:var(--accent-ink)}` (ui.css:20): link gần như chữ thường;
- `.check:checked` và `.switch:checked` nền trắng;
- `.rail-item .count` nền trắng (đúng zip);
- `.tabs .ink` gradient trắng tới xám.

### 7.2 Trang trí Frost (zip → Jig), đặt trong `ui/theme/frost.css` ở `@layer theme`
Cần lõi khai thứ tự `@layer ui, man, theme;` ở **đầu** chuỗi ghép (pages.py), trước tệp theme. Lý do:
- khối `@layer theme{}` xuất hiện trước `@layer ui, man;` của ui.css:11 sẽ thành layer **thấp nhất**;
- trang màn ghi đè `.card` trong `@layer man`, nên layer theme phải đứng sau man mới thắng.

| Zip | Jig | Cách (không thêm DOM) |
|---|---|---|
| `.snowy-panel-gradient` + `.snowy-dots-bg` | `--bg-grad` của Frost (body của shell và mọi trang) | Ba quầng radial và gradient 155°, cộng lớp chấm 18 px. Tất cả là token |
| `.stitch-card` | `.card` (ui.css:107; dùng ở 7 màn: cho 7, jenkins 14, git 15, argo 7, secret 37, api 3, setup 8 chỗ) | `background-image: var(--fr-card-grad)`, `box-shadow: var(--fr-card-shadow)` |
| `.stitch-kpi` | `.jk-stat` (jenkins.css), `.ag-stat` (argo.css), `.sm-stat` (sm.css) | Như trên với `--fr-kpi-*`. ui/ gọi tên lớp của màn đã có tiền lệ (`.jk-live`, `.ag-pop` trong ui.css). Cần chủ màn đồng ý, hoặc mỗi màn tự khai trong CSS của mình |
| `SnowbankRim` (SVG trắng 82 %) | mép trên `.card` | Thêm một lớp nền `url("data:image/svg+xml,…")` lấy từ token `--fr-rim` (top / 100 % 10 px no-repeat). Không dùng `::before`, để không đụng pseudo của màn (hiện không màn nào dùng `.card::before/::after`) |
| `FrostVeins` (nét #D4D4D8, 25 %) | góc trên phải `.card` | Lớp nền thứ hai, token `--fr-veins` |
| `.stitch-header` | `.topbar` (ui.css:43) | box-shadow token |
| `.stitch-rail` | `.rail` (ui.css:30) | box-shadow token |
| `.stitch-btn-glow` | `.btn.primary` (ui.css:71-72) | Qua `--glow`. Frost `--accent-grad` là gradient trắng tới zinc |
| `.stitch-glow-violet` | `.card.sel` hay thẻ đang chọn, nếu có | Tuỳ màn |

Rủi ro:
- Gradient thẻ đục 90-96 % che `background-color` trạng thái mà màn đặt trên `.card`, ví dụ thẻ lỗi hay thẻ chọn. Mỗi chủ màn phải duyệt màn mình ở Frost. Lối thoát: `.card:not([class*="-sel"])`, hoặc màn đặt `background-image:none` cho trạng thái.
- Bán kính: zip `rounded-xl` 24 px, Jig `--r-5` 16 px. Có thể đổi theo theme (border-radius nội suy được, không đổi layout), nhưng phải ghi là lệch so với zip.

---

## 8. Việc đề xuất (AC kèm falsifier)

### Lõi (`jig-svc-loi`)
| Mã | Việc | Tệp | Cỡ | Falsifier |
|---|---|---|---|---|
| **T-L1** | Ghép mọi `ui/theme/*.css` vào THEME (midnight trước, còn lại theo tên), đầu chuỗi có `@layer ui, man, theme;`; MIDNIGHT/UI/CSS đều mang đủ theme | `cau/pages.py:11-15` | S | GET `/`, `/jenkins`, `/ssh`, `/ssh/tach`, `/secret` (1.22) đều chứa `html[data-theme="frost"]`, và `@layer ui, man, theme` đứng trước khối `@layer` đầu tiên. Xoá frost.css thì cầu vẫn chạy, chỉ còn Midnight. Test ở `tests/LOI` (test mới) |
| **T-L2** | Chèn script khởi động sau `<head>` của **mọi** phản hồi `text/html`, kèm danh sách id theme. Nội dung lấy từ `ui/theme-dau.js` (vỏ) | `cau/server.py:27` (`_send`) hoặc `cau/pages.py` (hàm `dau`) | S | `ten_theme=frost` trong localStorage, mở app: `--bg` của `<html>` **ở requestAnimationFrame đầu tiên** là màu Frost ở shell, mọi iframe, tách, cửa sổ phụ. Gỡ chèn thì đo ra Midnight. Script chỉ đứng trước `<style>` đầu. CSP không đổi (tests/ui_kiem.py:95) |
| T-L3 | (tuỳ chọn) Trang «Starting…» bỏ `#778` | `app/main.swift:1326` | S | grep không còn mã có sắc lam; dựng app trên Mac |
| T-L4 | (chỉ khi Authority chọn font zip) Route `/ui/font/*`, `font-src 'self'`, vendor woff2 kèm LICENSE OFL | `cau/server.py:36`, `cau/core.py`, `docs/stack.md` | M, **đổi stack** | Trang Frost dùng Instrument Sans (`document.fonts.check`). Midnight không đổi |

### Vỏ (`jig-svc-vo`)
| Mã | Việc | Tệp | Cỡ | Falsifier |
|---|---|---|---|---|
| **T-V1** | `ui/theme/frost.css`: đủ **đúng bộ khoá** của midnight.css (62 khoá + `--t-*` + 21 `--tm-*`), `color-scheme:dark`, selector `html[data-theme="frost"], [data-theme="frost"]`, token trang trí `--fr-*`. Không khai lại token không phải màu (`--ease`, `--d-*`, `--rail-w`, font, cỡ). Lệch so với zip để đạt sàn: `--ink-3` #71717A thành ≥ #909099 (4.64 trên #27282E), `--line-control` ≥ #76767F | `ui/theme/frost.css` (mới), `tests/ui_kiem.py` (thêm kiểm) | M | Bỏ một khoá khỏi frost.css thì ca «bộ khoá Frost = Midnight» đỏ. Hạ `--ink-3` về #71717A thì ca tương phản Frost đỏ. kiem_mau xanh |
| **T-V2** | `JIG.setTheme(id)`: kiểm id, đặt `data-theme` ở document mình, ghi `jig-giao-dien.ten_theme`, phát `jig-theme`. Script khởi động: đặt lúc nạp, nghe `storage`, lớp chuyển `html.jig-doi-theme` ~360 ms (không dùng khi reduced-motion hay Calm) | `ui/jig.js:146`, `ui/theme-dau.js` (mới), `shell.html:7` (nếu shell không dùng bản chèn của lõi) | M | DOM giả (`tests/khung_midnight.test.cjs`): `setTheme('frost')` thì doc A có `data-theme=frost`, doc B nhận `storage` cũng thành frost. Lớp chuyển có lúc đổi, mất sau ≤ 400 ms. Giả `matchMedia(reduce)` thì không có lớp. `setTheme('khong-co')` thì không đổi gì, không ghi |
| **T-V3** | Sửa `chung.js:88` (không dựa `data-theme==='midnight'`). `gdSua` giữ `ten_theme`, `motion`, `tuyet` | `ui/chung.js:88,159-160` | S | Theme frost, trang Midnight thiếu Setup: băng là `.callout.warn`, không phải `.j-bao`. `gdLuu({co:110})` giữ nguyên `ten_theme:'frost'` và `motion:'calm'` |
| **T-V4** | Trang trí Frost (mục 7.2) trong `@layer theme` của frost.css: card, kpi, rim, veins, topbar, rail, nút glow, `--bg-grad` | `ui/theme/frost.css` | M | Ở frost, `getComputedStyle(.card).backgroundImage` chứa `gradient` và `data:image/svg`. Ở midnight thì giữ nguyên. Anatomy 1:1 không thêm phần tử. kiem_mau xanh. Chụp 8 màn so `../zip/design/*.html` |
| **T-V5** | Tuyết: pseudo-element trong mỗi document, ≥ 80 hạt ở 1440×900, sau nội dung. Tắt khi theme khác frost, `tuyet` tắt, Calm, reduced-motion (bằng `content:none`, không dùng animation-duration) | `ui/theme/frost.css`, `ui/theme-dau.js` | M | Giả reduced-motion: `getAnimations({subtree:true})` không có `frSnow`. Calm hay `tuyet:false`: không có. Theme midnight: không có. Frost: có, `pointer-events:none`, `elementFromPoint` vẫn ra nút bên dưới. Đo CPU WebContent trên Mac khi rảnh 60 s: tuyết tăng ≤ ngưỡng Authority chốt (đề nghị ≤ 5 điểm %) |
| **T-V6** | Midnight trung tính: đổi các token ở bảng mục 5. Accent theo Q1 | `ui/theme/midnight.css:11-84`, bản prototype (theo 6.1a), `ui/README.md` | S (mã) + quyết định | Thêm ca ui_kiem: mọi token midnight.css ngoài danh sách ý nghĩa (info, env-sit, run, env-pt, glow-run, t-kw, tm-blue/magenta…) có độ bão hoà ≤ 0,10 hoặc sắc độ ngoài 190-260°. Đặt lại `--bg` #070B17 thì đỏ. Tương phản AC-56 xanh |
| T-V7 | Gradient nội suy: `@property` cho các điểm màu của `--bg-grad`, `--accent-grad` | `ui/theme/*.css`, `ui/theme-dau.js` | S | Chụp giữa lúc chuyển (160 ms) trên Mac: nền là màu trung gian, không phải một trong hai |
| T-V8 | Spike View Transitions ở shell | `shell.html` (thử nhánh) | S | Ảnh giữa chừng: iframe cross-fade cùng shell. Không thì bỏ, giữ T-V2 |
| T-V9 | `ui/README.md`: hợp đồng theme (khoá bằng nhau, `@layer theme`, `jig-theme`, `tuyet`) | `ui/README.md` | S | — |

### Chủ khác (lead giao)
| Mã | Chủ | Việc | Cỡ | Falsifier |
|---|---|---|---|---|
| T-S1 | `jig-svc-setup` | Thẻ theme: chữ Midnight (bỏ «Deep navy, indigo glow», setup.js:323). Tên và mô tả Frost (thay `ui/theme/frost.css` ở :324; `_themes()` midnight.py:656 đọc chú thích đầu tệp theme). Xem trước `.st-th-prev` mang `data-theme="<id>"` để mỗi thẻ vẽ bằng token của chính theme đó (hiện `.st-th-midnight` setup.css:202-206 vẽ bằng token đang dùng, nên khi ở Frost thẻ Midnight trông như Frost). Công tắc «Snowfall» (khoá `tuyet`). Sửa test AC-305 (6.9) và e2e_gd_wk (6.10). Bố cục 4 thẻ trong lưới 3 cột (setup.css:187): Q5 | M | Ở Frost, thẻ Midnight vẫn có nền `--bg` Midnight. Bấm Frost: `ten_theme=frost`, toast «Theme applied», mọi khung frost |
| T-S2 | `jig-svc-ssh` | Nghe `jig-theme` để gọi `setTheme()` mọi terminal (sh.js:1468, sh-term.js:140). Tách và 1.22 `js/pty.js:283` dùng `mauTerm()`. ttyd lui nạp lại query | S | Terminal đang mở, đổi theme: `term.options.theme.background` bằng `--tm-background` mới, không nạp lại, phiên không đứt. Cửa sổ tách cũng vậy |
| T-S3 | mọi chủ màn (cho, jenkins, git, argo, secret, api, setup, ssh) | Duyệt màn ở Frost: thẻ có màu trạng thái bị gradient che; KPI `.jk-stat`/`.ag-stat`/`.sm-stat`; hoạt ảnh màn | S mỗi màn | Chụp mọi trạng thái `TRANG_THAI` của do-1-1 ở cả hai theme. Không có chữ dưới 4.5:1 |
| T-D | lead / Authority | Ghi quyết định: D (Midnight trung tính, cập nhật prototype hay mã lệch), D (Frost là theme thứ 2, lệch so với zip), cập nhật D-41 | — | — |

---

## 9. Câu hỏi cho Authority (chặn T-V1, T-V6, T-S1)
- **Q1.** «Không còn tông xanh» có tính cả accent indigo #7C8CFF và gradient indigo, violet, teal của Midnight không? Nếu bỏ thì Midnight dùng accent gì để vẫn khác Frost (accent trắng)? Màu ý nghĩa (SIT xanh dương, Running tím, info) đề xuất **giữ**.
- **Q2.** Trung tính kiểu zinc (hơi lạnh, như zip) hay xám tuyệt đối R=G=B?
- **Q3.** Midnight đổi thì cập nhật luôn bản prototype (khuyên dùng: test và phép đo 1:1 giữ nghĩa), hay ghi mã lệch?
- **Q4.** Font của zip (cần đổi CSP và stack) hay font hệ thống?
- **Q5.** Setup hiện bốn thẻ (Midnight, Frost, Daylight Coming soon, Phosphor Coming soon) hay bỏ hai thẻ «Coming soon»?
- **Q6.** Tuyết: phủ cả cửa sổ hay dải đáy như zip; mặc định bật; có trên màn SSH không (tuyết sau terminal đục thì không thấy, chỉ thấy ở thanh bên).

## 10. Rủi ro
1. Token Frost thiếu thì rơi về Midnight qua `:root`, làm navy lọt sang. Chặn bằng kiểm «bộ khoá bằng nhau» (T-V1).
2. Reduced-motion ghim `animation-duration:1ms!important` ở layer ui: tuyết vô hạn sẽ giật và tốn CPU nếu chỉ dùng `animation:none` (mục 3).
3. Lớp `@layer theme` khai sai chỗ thành layer thấp nhất, trang trí không hiện (mục 7.2).
4. `backdrop-filter` trên lớp tuyết tốn GPU, phải đo trên Mac.
5. Nháy Midnight ở khung đầu nếu theme đặt từ chung.js thay vì script đầu `<head>`.
6. View Transitions phụ thuộc phiên bản Safari của máy. Không làm nền chính.
7. `chung.js:88` hiện sai lớp ngay khi có theme thứ hai.
8. Repo đang có thay đổi dở (jenkins, argo, secret, `tests/proto/mien_tru.json`…). Lệch 1:1 và mien_tru.json có thể đụng nhau khi gộp.
9. `tests/tach_cau.py` đỏ sẵn (thiếu commit b1f37e6). Đừng đổ cho theme.

## 11. Thứ tự phụ thuộc
```
Q1–Q6 (Authority)
  └─ T-L1 (ghép mọi theme, @layer theme)  ─┐
  └─ T-V3 (chung.js:88, gdSua)            ─┤ song song
  └─ T-V6 (Midnight trung tính + prototype/test AC-260) ─ độc lập, làm sớm được
T-L1 → T-V1 (frost.css token + test khoá/tương phản)
T-V1 → T-L2 (chèn script khởi động; cần ui/theme-dau.js của T-V2) ⇄ T-V2 (JIG.setTheme + chuyển mượt)
T-V2 → T-S1 (Setup: thẻ, công tắc tuyết, sửa test AC-305, e2e_gd_wk) · T-S2 (xterm)
T-V1 → T-V4 (trang trí) → T-S3 (chủ màn duyệt)
T-V2 + T-V4 → T-V5 (tuyết) → đo CPU trên Mac
T-V7, T-V8 tuỳ chọn sau T-V2. T-L3, T-L4 chỉ khi Authority chọn.
Cuối: e2e trên Mac (e2e_gd_wk, do-1-1 cả 9 màn ở hai theme), tự trải nghiệm theo checklist từng màn và từng hoạt ảnh (mục 7.1).
```

Chạm lõi: có (T-L1, T-L2). Phần vỏ không làm thay được vì `pages.py` và `server.py` là nơi duy nhất ghép CSS và HTML. Chạm chủ khác: Setup, SSH, mọi màn (duyệt). Đổi stack: chỉ khi chọn font zip (Q4).

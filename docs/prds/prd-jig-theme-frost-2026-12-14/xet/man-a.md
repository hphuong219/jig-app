# XÉT theme frost — nhóm màn A: Waiting (cho) · Jenkins · Git · Argo

Kiểu: XÉT, chỉ đọc. Viết bởi bốn chủ màn `jig-svc-cho`, `jig-svc-jenkins`, `jig-svc-git`, `jig-svc-argo`, ngày 2026-12-14.
Nguồn: `yeu-cau.md`; thiết kế `../khoalv/zip/src/index.css`, `src/components/FrostAccents.tsx`, `src/views/{Waiting,Jenkins,GitLab,ArgoCd}View.tsx`.
Mã đọc ở cây làm việc hiện tại. `man/jenkins/trang/jenkins.css` và `jenkins.js` có thay đổi chưa commit của người khác (cột Argo, `jenkins.css:173-204`), nên số dòng ở đó có thể còn xê dịch.

Loại: **a** = tự đổi qua token, ổn · **b** = cần biến thể frost · **c** = hỏng hoặc không thấy được nếu frost.css đặt token sai (hoặc đặt theo design mà không sửa).

---

## 0. Phần chung

### 0.1 Token frost mà mọi phân loại dưới đây giả định

Bảng phân loại dựa trên các giá trị này (lấy từ zip `index.css:52-75`). Lệch khỏi chúng thì mục a có thể thành c.

| Token | Giá trị frost giả định | Vì sao bắt buộc |
|---|---|---|
| `--accent` | `#FFFFFF` | nhấn trắng |
| `--on-accent` | `#09090B` (design `dark-on-primary`) | **c nếu sáng**: chữ của `.btn.primary`, dấu tích của `.check:checked`, núm `.switch`, `.gl-bulk-n` (đều đặt trên nền `--accent` hoặc `--accent-grad`). `#09090B` trên `#FFFFFF` đạt 19,9:1 |
| `--accent-grad` | gradient trắng → zinc, hai đầu chênh nhau ≥ 1,5:1 | shimmer của `.ag-bar-track i` và `.tabs .ink` chỉ thấy được khi hai đầu gradient đủ khác nhau |
| `--accent-ink` | `#FFFFFF` hoặc `#F4F4F5` | gần trùng `--ink`, nên mọi hiệu ứng «đổi sang màu accent-ink» không còn thấy (xem J1, G15) |
| `--accent-soft` | `#FFFFFF1F` | `flash`, `jkNew`, `jkFlash`, `agLine`: đỉnh trên `#131316` ra `#2F2F32`, vẫn thấy |
| `--glow` | quầng trắng sương, như `stitch-btn-glow` (`0 6px 20px -4px #FFFFFF3D, …`) | `glReady`, `.gl-bulk`, `.tabs .ink`, `.btn.primary:hover`, `.jk-fix:hover` |
| `--glow-run`, `--run` | **chờ Authority (Q1)** | design giữ tím `#A78BFA` cho running, merge, progressing |
| `--skeleton-a/b` | khác `--surface` (ví dụ `#1E1F23` / `#2A2B31`) | nếu `--skeleton-a` = `--surface` (`#131316`) thì skeleton lẫn vào thẻ |
| `--ink-3` | ≥ 4,5:1 trên `--surface-3` | design `#71717A` trên `#27282E` chỉ đạt **3,04:1** (trên `#131316`: 3,84:1). Màn dùng `--ink-3` cho `.ch-pnote`, `.ch-age`, `.gl-iid`, `.ag-hs`, `.jk-nostep`… |
| `--overlay`, `--glass` | đen, không pha navy | `.backdrop`, `.toast`, `.ch-bar`, `.selbar`, `.ag-pop` |
| `--ws-1`, `--ws-5`, `--selection`, `--line-focus` | không phải indigo hay cyan | avatar `.jk-av`/`.gl-av` ở cả bốn màn đều lấy màu từ `--ws-N` (`cho.js:40-41`, `jenkins.js:366`); đó là «tông xanh» còn sót |

### 0.2 Animation dùng chung (`ui/ui.css`, `ui/jig.js`) mà bốn màn dùng

Chủ: `jig-svc-vo` (`ui/**`). Các bảng của từng màn trỏ về mã U-n ở đây.

| Mã | Tên | tệp:dòng | Kích hoạt | Token | Loại | Đề xuất |
|---|---|---|---|---|---|---|
| U1 | `viewIn` | ui.css:47-48 | nạp iframe của màn | — | a | — |
| U2 | `rowIn` (`.stagger>*`, trễ `--i`×28 ms) | ui.css:118-119 | lần vẽ có anim | — | a | — |
| U3 | `flash` | ui.css:120-121 | hàng vừa đổi (approve MR, tạo tag, việc Argo xong) | `--accent-soft` | a | — |
| U4 | `pulse` (`.dot.run`) | ui.css:91-92 | trạng thái running, Progressing | `--run`, `--glow-run` | b | glow tím → quyết theo Q1 |
| U5 | `spin` (`.spin`) | ui.css:179-180 | đang đọc, đang gửi | `--run-soft`, `--run` | a/b | theo Q1 |
| U6 | `shimmer` (`.skel`) | ui.css:177-178 | chờ dữ liệu | `--skeleton-a/b` | b | skeleton phải khác `--surface` |
| U7 | `.tabs .ink` (transition left/width) | ui.css:99; jig.js:204-207 | đổi tab | `--accent-grad`, `--glow` | b | gạch chân trắng có quầng; khớp design (`border-b-2 border-dark-primary`) |
| U8 | `.seg .pill` (transition left/width) | ui.css:103; jig.js:179,194 | đổi env, mode, bộ lọc | `--surface-3`, `--line-strong` | a | — |
| U9 | transition của `.btn`, `.btn.primary` | ui.css:66-72 | hover, active | `--accent` (viền hover), `--accent-grad`, `--on-accent`, `--glow` | b/c | `filter:brightness(1.06)` trên nền trắng không đổi gì: phản hồi hover chỉ còn quầng. Design để quầng `stitch-btn-glow` cả khi đứng yên. `.btn:hover{border-color:var(--accent)}` cho mọi nút viền trắng gắt. **c** nếu `--on-accent` sáng |
| U10 | transition của `.check`, `.switch` | ui.css:129-136 | tích, bật | `--accent`, `--on-accent` | c/a | **c** nếu `--on-accent` sáng (dấu tích trắng trên ô trắng); a nếu `#09090B` |
| U11 | focus của `.input` | ui.css:124-125 | focus | `--accent`, `--accent-soft` | a | — |
| U12 | `fade` (`.backdrop`, `.drawer-wrap`, `.out`) | ui.css:144-146,158,160; jig.js:249,332 | mở, đóng hộp và ngăn kéo | `--overlay` | a | overlay đen |
| U13 | `pop` (`.modal`) | ui.css:147-148 | mở hộp | `--surface`, `--shadow-3` | a | — |
| U14 | `slideIn` (`.drawer`) | ui.css:159-161 | mở ngăn kéo | — | a | — |
| U15 | `toastIn` (`.toast`, `.out`) | ui.css:166-169; jig.js:225 | toast | `--glass` | a | — |
| U16 | `fade` của tooltip | ui.css:186 | hover `[data-tip]` | `--surface-3` | a | — |
| U17 | `.jk-live`: vòng đếm ngược, busy, held | ui.css:192-199; jig.js:362-376 | poller mỗi giây; đang đọc; có hộp mở | `--accent`, `--run`, `--warn`, `color-mix(--run)` | a | — |
| U18 | `.jk-step.s-run`: vòng `spin` + glow | ui.css:212-213 | stage đang chạy | `--run`, `--glow-run` | b | theo Q1 |
| U19 | `jkBeat` (`.jk-step.s-wait`) | ui.css:214,217 | stage chờ (Approval) | `color-mix(--warn)` | a | — |
| U20 | `shimmer` của `.jk-bar.flow` | ui.css:220 | thanh nối trước stage đang chạy | `--ok`, `--run` | a | — |
| U21 | `agPopIn` (`.ag-pop`) | ui.css:231-233 | menu ⋯, Links, popover | `--glass` | a | — |
| U22 | `prefers-reduced-motion` → 1 ms | ui.css:26 | hệ thống bật giảm chuyển động | — | **c cho tuyết** | animation vô hạn bị ép 1 ms làm tuyết nháy liên tục. Tuyết phải `animation:none` (như zip `index.css:275-280`) |
| U23 | Calm | ui.css:189; jig.js:497 | Setup › Motion › Calm | — | b | thêm tuyết và mọi trang trí frost động vào danh sách tắt (FR-170: bỏ chuyển động trang trí, giữ chuyển trạng thái) |

### 0.3 Vấn đề chung chặn cả bốn màn (cần chủ khác)

1. **Tuyết ở shell bị iframe che.** Mỗi màn là iframe; `ui.css:16` cho `body` của trang màn nền đặc `var(--bg-grad)`. Lớp tuyết đặt ở shell (như `AmbientSnowfall`, `fixed bottom-0 left-20`) sẽ nằm dưới iframe và không thấy trên bốn màn này. Hướng đi: lớp tuyết nằm trong từng trang màn (ui.css + jig.js của `jig-svc-vo`, dạng `body::before/::after` hay một phần tử do `JIG.screen` chèn, `pointer-events:none`, nằm dưới `.view>*`), chỉ dưới `html[data-theme="frost"]`. Mỗi lần đổi màn, tuyết khởi động lại; dùng `animation-delay` âm như zip để không thấy chỗ nối. «Dày hơn» nghĩa là nhiều bông hơn mức 5–9 của design (`FrostAccents.tsx:61-69`); chỉ animate `transform`/`opacity`.
2. **Mỗi trang màn ghim `data-theme="midnight"`**: `man/cho/trang/cho.html:1`, `man/jenkins/trang/jenkins.html:1`, `man/git/trang/git.html:1`, `man/argo/trang/argo.html:1`. Phần chủ màn làm được: đổi thành chỗ giữ khi lõi cung cấp. Lõi (`cau/pages.py`, `jig-svc-loi`) cần làm hai việc:
   - ghép `ui/theme/frost.css` vào `__MIDNIGHT__`;
   - đặt theme ban đầu trước lần vẽ đầu (`chung.js` chạy ở cuối body, nên trang có thể nháy midnight một khung hình).

   Đổi theme lúc chạy đi qua sự kiện `storage` như FR-125 (`ui/chung.js:153`). `JIG.setTheme` mà Setup đã gọi sẵn (`man/setup/trang/*.js:561`) hiện chưa có.
3. **Đổi theme «mượt» và cái giá của nó.** Phần tử đã có `transition` màu (`.row`, `.btn`, `.check{transition:all}`, `.gl-count`, `.ag-stat`, `.jk-stat`) sẽ chuyển màu từ từ. Phần còn lại nhảy ngay, và gradient (`--accent-grad`, `--bg-grad`, `.jk-row.st-*`) thì không nội suy được. Nếu dùng luật `* {transition: …}` tạm thời lúc đổi, luật đó sẽ đè `transition:left,width` của `.seg .pill`/`.tabs .ink` và `stroke-dashoffset 1s` của `.jk-ring .fg` (ui.css:196), làm pill và vòng đếm giật. Nên dùng crossfade cả trang (View Transitions nếu WKWebView của app hỗ trợ; chưa kiểm phiên bản) thay cho transition từng thuộc tính.
4. **Luật kiểm hạn chế cách làm trang trí.**
   - `tests/kiem_mau.py`: không mã màu thô trong `man/*/trang` hay `ui/` (trừ `ui/theme/*.css`). Nên rim, veins, gradient thẻ, bóng sâu phải là **token chỉ có trong `ui/theme/frost.css`** (ví dụ `--frost-rim` = data-URI SVG của `SnowbankRim`, `--frost-veins`, `--frost-card`, `--frost-card-shadow`, `--frost-kpi`, `--frost-kpi-shadow`, `--frost-btn-glow`).
   - `tests/ui_kiem.py:119-121` (AC-260) so bộ token của midnight.css với prototype, nên **không thêm** các token này vào midnight.css. Màn chỉ dùng chúng dưới `html[data-theme="frost"]`, kèm fallback `var(--frost-rim, none)`.
   - `tests/ui_kiem.py:102` (AC-56) chỉ kiểm tương phản của midnight. Frost cần được thêm vào phép kiểm.
5. **Chỉ dùng pseudo-element, không thêm DOM.** Đo 1:1 (`tests/proto/probe.js`) so anatomy và `getAnimations()` của trang màn (`probe.js:62`). Thêm phần tử thì midnight lệch 1:1. Còn animation chỉ có dưới frost thì không ảnh hưởng, miễn là `do-1-1` chạy ở midnight.

### 0.4 Câu hỏi cho Authority

- **Q1** `--run` tím: design giữ `#A78BFA` cho running, merge, Progressing (`JenkinsView.tsx:392,441,453`, `ArgoCdView.tsx:169,403`, `GitLabView.tsx:314,346`). Đề xuất của chúng tôi: giữ tím làm màu ngữ nghĩa, chỉ đổi `--glow-run` thành quầng nhẹ. Hay đổi cả `--run`?
- **Q2** Nút Merge: Jig dùng `.btn.primary` (frost là trắng); design dùng tím `bg-action-merge` (`WaitingView.tsx:345`, `GitLabView.tsx:346`). Chọn cái nào?
- **Q3** Xanh ngữ nghĩa (`--info`, `--env-sit` `#60A5FA`) vẫn có trong design (`index.css:21`). Yêu cầu «không còn tông xanh» chỉ áp cho nền, viền và nhấn?
- **Q4** Viền `border-glow-violet` `#2E2B4A` của design pha tím. Thay bằng viền trung tính?
- **Q5** Tuyết nằm sau nội dung (như design `z-0`) hay phủ lên trên với độ mờ thấp? Bảng Jenkins và Argo kín màn hình, nên nếu tuyết nằm sau thì gần như chỉ thấy ở lề.
- **Q6** «Chuyển hẳn về đen»: Midnight vẫn giữ navy làm theme thứ hai, hay chính Midnight cũng phải đổi?

---

## 1. Waiting on me (`man/cho`)

### 1.1 Animation

| # | Tên | tệp:dòng | Kích hoạt | Token | Loại | Đề xuất |
|---|---|---|---|---|---|---|
| C1 | `chBump` (scale 1,35) | cho.css:9-10; cho.js:141,142-148 | số trên tab GitLab/Jenkins (`[data-n]`) hay số env (`[data-envn]`) đổi sau lượt đọc 30 s, Approve, Merge | `.ch-n`: `--warn-soft`, `--warn-ink`; `.zero`: `--idle-soft`, `--ink-3` | a | tùy chọn: design cho số của tab đang chọn nền trắng chữ đen (`WaitingView.tsx:107`) |
| C2 | `chLeave` (trượt phải, thu chiều cao, 420 ms) | cho.css:54-55; cho.js:306 (`leave`), 410 (Approve/Reject xong), 267 (build người khác xử lý, sau 1,5 s), 453 (Merge MR) | thao tác ghi thành công; lượt đọc thấy build biến mất | — | a | giữ `LEAVE_MS` |
| C3 | `chNew` (rơi xuống, nền vàng nhạt dần) | cho.css:56-57; cho.js:363 | lượt đọc có build mới ở env đang xem | `--warn-soft` | a | — |
| C4 | `pop` của badge «new» | cho.css:73; cho.js:365 | cùng C3 | `.badge.warn` | a | — |
| C5 | `.ch-gone` (mờ dần) + `pop` của `.ch-gnote` | cho.css:74-76; cho.js:264 | lượt đọc thấy build đã được người khác duyệt hay từ chối | `--surface-2`, `.badge ok/err` | a | — |
| C6 | `pop` của `.ch-okring` | cho.css:80; cho.js:333 | env đang chọn không còn build | `--ok-soft`, `color-mix(--ok 6%)` | a | khớp design (`WaitingView.tsx:185`) |
| C7 | `flash` (U3) trên hàng MR | cho.js:470,478 | Approve MR xong | `--accent-soft` | a | — |
| C8 | stagger (U2) | cho.js:352,436 | `draw(true)`: mở màn, đổi tab, đổi env | — | a | — |
| C9 | pill env (U8) | cho.js:317-318 | bấm env | — | a | — |
| C10 | gạch chân tab (U7) | cho.js:134 | đổi tab GitLab/Jenkins | `--accent-grad`, `--glow` | b | U7 |
| C11 | chip đọc tự động (U17) | cho.js:277,313 | poller 30 s | — | a | — |
| C12 | stepper: `jkBeat` ở Approval (U19), `s-run` (U18) | cho.js:43,366 | mọi hàng build đang dừng ở Approval nên luôn nhấp | `--warn` | a | — |
| C13 | transition của `.ch-pips i` + `--glow-ok` | cho.css:46-47 | đủ người duyệt | `--ok` | a | — |
| C14 | skeleton (U6) | cho.js:303,511 | mở màn lần đầu (ít nhất 420 ms) | `--skeleton-a/b` | b | U6 |
| C15 | `spin` của nút Refresh (U5) | cho.js:293 | bấm Refresh | `--run` | a | — |
| C16 | hộp guard, Merge, Approve; ngăn kéo Log; toast (U12-U15) | cho.js:387-399,441,463,373 | — | — | a | — |
| C17 | `spin` và `.dot` của `.gl-pipe` (U4, U5) | cho.js:48 | pipeline MR running | `--run`, `--glow-run` | b | Q1 |
| C18 | transition của hàng chọn và hover | ui.css:113-115; cho.css:65-66 | tích ô, rê chuột | `color-mix(--accent 6%)` | **b (gần c)** | frost: hàng chọn ra `#212124`, hàng hover `--surface-2` `#1E1F23`, chênh **1,03:1**, không phân biệt được. Midnight còn có sắc indigo để phân biệt. Thêm vạch `inset 2px 0 0 var(--accent)` (như `.ag-row.sel`, argo.css:205) hoặc pha 10–12 % |

### 1.2 Chỗ màn giả định nền navy

- cho.css:65 `color-mix(in srgb,var(--accent) 6%,transparent)`: xem C18.
- cho.css:27 `.ch-iid`, :30 `.ch-id`, :34 `.ch-pnote a` dùng `--accent-ink`. Ở frost chúng trùng màu `.ch-title` (`--ink`), nên mã MR, số build và link không còn nổi khác chữ thường. Cần chủ ý (đậm hơn, gạch chân khi hover) hoặc chấp nhận.
- cho.js:40-41: avatar `--c:var(--ws-N)` (xem 0.1).
- cho.js:194,312,333,346,351: `ENV_C` cho `.ch-envtag`, `.env-dot`, viền trái `.ch-env`. Màu env không đổi (Q3).
- Chữ trên nền `--accent`: nút Merge `.btn.sm.primary` (cho.js:486), `.check:checked` (U10). **c** nếu `--on-accent` sáng.
- Không có canvas, không có SVG tự tô màu; chỉ có icon `currentColor` và `brand()`.

### 1.3 Trang trí frost đề xuất (`cho.css`, dưới `html[data-theme="frost"]`, không đổi DOM)

- `.ch-env` và `.ch-jempty`, tương ứng `stitch-glow-violet` của design (`WaitingView.tsx:182,196`):
  - thẻ: `position:relative; background-image:var(--frost-card); box-shadow:var(--frost-card-shadow)`;
  - rim: `::before` cao 10 px, `background:var(--frost-rim) top/100% 100% no-repeat`, `pointer-events:none`;
  - veins: `::after` 160×112 px ở góc phải trên, `background:var(--frost-veins)`, `opacity:.25`.

  `.ch-env` đã có `overflow:hidden` (cho.css:20), nên rim bị cắt theo bo góc. Viền trái màu env `3px var(--c)` giữ nguyên.
- Thẻ bảng MR không có lớp riêng (`cho.js:434` `<div class="card">`): dùng `.card:has(>.ch-grow)` và thẻ rỗng `.card:has(.ch-empty)`. Selector có `.ch-` nên qua được `make ranh-gioi`.
- `.ch-bar` (thanh chọn sticky): `box-shadow:var(--frost-card-shadow)`, giữ `--glass` và blur (tuyết mờ đi phía sau).
- Tùy chọn: `.tabs [aria-selected=true] .ch-n:not(.zero)` dùng `--accent`/`--on-accent`, như design.

### 1.4 Test của màn

- `man/cho/tests/cho_midnight.test.cjs:211` (`ch-new`, `.ch-newb`), `:229-232` (`ch-gone`, `.ch-gnote.err`, `ch-leave` sau `tick(1500)`), `:255`: khoá tên lớp và `GONE_MS`. Đổi tên lớp hay hằng thì đỏ; thêm CSS frost thì không.
- Không test nào khoá màu, token hay keyframes. `cho_duyet.py` là test cầu, không liên quan.
- `make ranh-gioi`: mọi selector mới phải chứa `.ch-`. `make kiem-mau`: không mã màu thô.

### 1.5 AC đề xuất

| AC | Nội dung | Falsifier | Cỡ |
|---|---|---|---|
| W-F1 | Dưới frost, C1–C8 giữ nguyên tên lớp và thời lượng (`ch-bump` .45 s, `ch-leave` 420 ms, `ch-new` 1,4 s, giữ 1,5 s) | đổi `LEAVE_MS` hay tên `.ch-leave` → `cho_midnight.test.cjs:232` đỏ | S |
| W-F2 | Hàng `.ch-jrow.sel`/`.ch-grow.sel` phân biệt được với hover ở frost: nền chênh ≥ 1,15:1, hoặc có vạch nhấn | chỉ giữ `color-mix(accent 6%)` → đo ra `#212124` vs `#1E1F23` = 1,03:1 | S |
| W-F3 | Chữ «Merge» trên `.btn.primary` và dấu tích của `.check:checked` đạt ≥ 4,5:1 ở frost | frost đặt `--on-accent:#FFFFFF` → 1:1 | S (token của vo) |
| W-F4 | Rim, veins, thẻ gradient trên `.ch-env`, `.ch-jempty`, `.card:has(>.ch-grow)` chỉ bằng pseudo-element; 0 phần tử mới; `make kiem-mau`, `make ranh-gioi`, `make do-1-1 MAN=cho` (midnight) vẫn xanh | chèn `<svg>` vào hàng → `kiem_icon` và 1:1 đỏ; `#FFFFFF` trong cho.css → `kiem-mau` đỏ | M |
| W-F5 | Calm hay reduced-motion: trang trí và tuyết đứng yên; C2, C3, C5 vẫn chạy | thêm `.ch-leave` vào danh sách Calm → hàng biến mất không chuyển động | S |
| W-F6 | Đổi theme khi Waiting đang mở (đã tích 2 build) giữ lựa chọn và vị trí cuộn, không chạy lại stagger, không về skeleton | cài đổi theme bằng nạp lại iframe → mất `st.jk`, skeleton hiện lại | S (phần màn); M nếu tính lõi |

### 1.6 Kịch bản trải nghiệm tay

Chung: mở app, Setup › Appearance chọn Frost (khi lõi có). Dữ liệu giả lấy theo `man/cho/tests/trang_thai.cjs` (các trạng thái `jk-uat`, `jk-prod`, `jk-rong`, `gl-mr`, `gl-rong`, `hop-approve`, `hop-reject`, `hop-merge`). Chặn `GET /cho/doc` bằng `page.route` để trả bộ dữ liệu mình sửa giữa các lượt; `JIG.cho.reload()` vẽ lại như lần mở đầu (không toast, không đánh dấu build mới).

- **C14, C8:** xoá cache, mở `#cho`, cho `/cho/doc` trễ 1 s. Thấy skeleton (≥ 420 ms), rồi các hàng vào lần lượt. Kiểm skeleton có tách khỏi nền thẻ không.
- **C10, C9, C1:** bấm tab GitLab ↔ Jenkins (gạch chân trắng trượt); bấm PT → UAT → PROD (pill trượt; ở PROD shell có viền đỏ).
- **C3, C4, C1:** `jk-uat` có 2 build; sửa route thêm build thứ 3 ở UAT; bấm Refresh. Hàng mới rơi xuống, nền vàng nhạt dần, badge «new» nảy; số trên tab và số UAT nảy; toast «1 new build waiting on UAT».
- **C5, C2:** sửa route bỏ một build và cho `GET /cho/xu-ly` trả `{xu_ly:{"<url>":{ai:"Huy Pham",kq:"rejected"}}}`; bấm Refresh. Hàng mờ, badge đỏ «Rejected by Huy Pham» nảy, 1,5 s sau trượt ra.
- **C2 (Approve):** tích 2 build ở UAT → Approve. `GET /ma/nho` trả `{nho:true}`; `POST /cho/duyet/nhieu` trả `{kq:[{url,id,ok:true}…]}`. Hai hàng trượt ra, toast «Approved 2 on UAT…».
- **C6:** Approve hết build của env. Vòng tích xanh nảy, có nút «N waiting on PROD →».
- **C7, C13:** tab GitLab với `gl-mr`; Approve một MR (`POST /cho/mr/duyet` trả `{kq:[{pid,iid,ok:true}]}`). Hàng nháy trắng, chấm pips sáng xanh, ô tích thành ✓.
- **C2 (Merge):** bấm Merge một MR mergeable (`POST /cho/mr/gop` → `{ok:true}`). Kiểm chữ «Merge» đọc được trên nút trắng (W-F3), rồi hàng trượt ra.
- **C18:** tích một hàng rồi rê chuột qua hàng bên cạnh, so hai nền (W-F2).
- **C11, C12, C15, C17:** để yên 30 s xem vòng đếm; mở một hộp để thấy «· paused»; bấm Refresh để thấy «Reading…»; bước Approval nhấp vàng; MR có `pipeline:"running"` để thấy spin.
- **C16:** Reject (hộp guard có lý do), ngăn kéo Log (biểu tượng log trên hàng; `GET /cho/log` trả vài dòng có `ERROR`).

---

## 2. Jenkins (`man/jenkins`)

### 2.1 Animation

| # | Tên | tệp:dòng | Kích hoạt | Token | Loại | Đề xuất |
|---|---|---|---|---|---|---|
| J1 | `jkPop` (scale 1,25 + đổi màu chữ sang `--accent-ink`) | jenkins.css:19-20; jenkins.js:326 (`counts`), gọi ở :314 (gõ Filter) và :644 (lượt đọc 10 s) | số ở ô đếm đổi | `--accent-ink` | **b** | frost: `--accent-ink` ≈ `--ink`, nên nhịp đổi màu mất. Thêm `@keyframes jkPopFrost` (quầng `text-shadow` trắng sương, hoặc đổi sang `color:var(--c)` của ô) và `html[data-theme="frost"] .jk-pop{animation-name:jkPopFrost}` |
| J2 | `jkNew` (rơi + vạch trái + nền nhấn) | jenkins.css:83-84; jenkins.js:359,524 | Replay hay Retrigger Helm tạo build mới | `--accent-soft`, `inset 3px var(--accent)` | a | vạch trắng hợp với nhấn trắng |
| J3 | `jkFlash` | jenkins.css:85-86; jenkins.js:639,359,649 | trạng thái build đổi giữa hai lượt đọc 10 s | `--accent-soft` | a | — |
| J4 | `jkOpen` (mở bằng grid-rows) | jenkins.css:65-66; jenkins.js:452,862 | bấm «Why failed?» hay Enter trên hàng failed | `color-mix(--err 4%, --surface)` | a | — |
| J5 | `rowIn` của `.jk-sonarbar` | jenkins.css:122; jenkins.js:424 | có build hỏng ở SonarQube | `color-mix(--err 6%)` | a | — |
| J6 | transition của `.jk-stat` (hover nhấc lên, `.on`, vạch `::after`) | jenkins.css:9-13,16,18 | hover, bấm lọc | `--c` (mặc định `--accent`) | a | vạch và viền của «All builds» trắng; xem trang trí ở 2.3 |
| J7 | nền gradient theo trạng thái `.jk-row.st-*` | jenkins.css:31-33 | running, failed, waiting | `color-mix(--run/--err/--warn)` | a | đổi ngay, không nội suy |
| J8 | transition viền của `.jk-id` | jenkins.css:44-46 | hover số build | `--accent-soft`, `--accent-ink`, `--accent` | a | — |
| J9 | `.jk-fix:hover` glow | jenkins.css:61-62 | hover nút Replay/Fix | `--glow`, `color-mix(--accent 55%)` | b | theo `--glow` frost |
| J10 | `jkAgSink` (`.jk-ab.r-stop`) | jenkins.css:188-189,193 (chưa commit) | pod image cũ đang tắt | `--warn-ink` | a | — |
| J11 | `jkAgSpin` + `jkAgRise` (`.jk-ab.r-start`) | jenkins.css:190-192,194-195 (chưa commit) | pod image mới đang khởi động | `--run-ink` | a/b | Q1 |
| J12 | popover `.jk-agpop` (đổi display, không animation) | jenkins.css:183,197-198 | hover hay ghim icon pod | `--surface-3` | a | thẻ không được `overflow:hidden` (xem 2.3) |
| J13 | `spin`: «Checking Argo», cột trạng thái running | jenkins.js:110,78; jenkins.css:177 | đang đọc Argo, build running | `--run` | a/b | Q1 |
| J14 | `.jk-si.err` + `--glow-err` | jenkins.css:38 | build failed | — | a | — |
| J15 | stepper U18, U19, U20 | jenkins.js:84,364 | stage run, wait, thanh flow | — | a/b | U18 |
| J16 | pill env (U8) + pill mode | jig.js:179; jenkins.js:161-162 | đổi env, đổi Latest/Compare/History | — | a | — |
| J17 | chip đọc 10 s (U17) | jenkins.js:152,655 | poller | — | a | — |
| J18 | stagger: ô đếm, hàng, ma trận | jenkins.js:302,407,674 | lần vẽ có anim | — | a | — |
| J19 | skeleton (U6) | jenkins.js:279-280,377,659,691-693,813 | đọc env, Why, Compare, History, kiểm gate | `--skeleton-a/b` | b | U6 |
| J20 | ngăn kéo Trigger (U14), `spin` của «Checking gate…», «Triggering…» | jenkins.js:781,813,835 | Trigger builds | — | a | — |
| J21 | hộp guard Replay/Helm/Rebuild (U13), toast (U15) | jenkins.js:636-637 | — | — | a | — |
| J22 | `.switch` «Triggered by me» (U10) | jenkins.js:305 | bật tắt | `--accent`, `--on-accent` | c/a | U10 |
| J23 | `.btn.primary` «Trigger builds», «Promote» (U9) | jenkins.js:153,671 | hover | — | b | design để quầng khi đứng yên (`JenkinsView.tsx:130`) |
| J24 | `.jk-row:focus-visible`, `.jk-ab:focus-visible` | jenkins.css:172,184 | phím ↑↓ | `--accent` | a | — |

### 2.2 Chỗ màn giả định nền navy

- jenkins.css:12,16: `color-mix(var(--c,var(--accent)) 30%/14%)` ở «All builds». Ở frost ra trắng mờ, ổn.
- jenkins.css:44-45 `.jk-id` (`--accent-soft` + `--accent-ink`): chip trắng mờ chữ trắng, ổn, nhưng không còn sắc riêng.
- jenkins.css:61 `.jk-fix`: viền `color-mix(--accent 55%, --line-strong)`, chữ `--accent-ink`, ổn.
- jenkins.css:31-33,59,65,99,121-122,131: pha màu ngữ nghĩa, ổn.
- jenkins.js:366: avatar `--ws-N` (0.1). `brand('jenkins')` dùng đĩa `--brand-tile` (jig.js:102), ổn.
- Chữ trên nền nhấn: `.btn.primary` (:153,:671), `.switch` (:305,:787). **c** nếu `--on-accent` sáng.

### 2.3 Trang trí frost đề xuất (`jenkins.css`, dưới `html[data-theme="frost"]`)

- `.jk-stat`, tương ứng `stitch-kpi` (`JenkinsView.tsx:167-200`): `background-image:var(--frost-kpi); box-shadow:var(--frost-kpi-shadow)`. `::after` đã dùng cho vạch đáy, nên **không dùng `::after`**; KPI của design cũng không có veins. Ô skeleton của `jenkins.js:279` cũng mang lớp `.jk-stat`: loại ra bằng `:not(:has(.skel))`, để gradient không đè lên shimmer.
- `.jk-list`, `.jk-cmp`, `.jk-hist`, `.jk-batch`, tương ứng `stitch-card` (`JenkinsView.tsx:214,268`): gradient, bóng sâu, rim `::before`, veins `::after`.
  - **Không thêm `overflow:hidden`**: popover `.jk-agpop` (jenkins.css:197) nằm tuyệt đối dưới icon pod và tràn ra ngoài thẻ ở hàng cuối. Rim tự bo góc bằng `border-radius:var(--r-5) var(--r-5) 0 0`.
  - `.jk-list .card-head` có padding 12 px, đủ chỗ cho rim 10 px.
- Bản frost của stepper và chip đọc **không được đặt trong jenkins.css** (xem 2.4): giao `jig-svc-vo` đặt trong ui.css.
- Quầng của «Trigger builds»: `host.className='jk'` (jenkins.js:148) không có dấu `-`, nên selector `.jk [data-trigger]` trượt `make ranh-gioi`. Đề nghị vo cho `.btn.primary` có quầng frost chung cho mọi màn (design dùng `stitch-btn-glow` cho mọi nút chính).

### 2.4 Test của màn

- `jenkins_midnight.test.cjs:609-610`: luật CSS của jenkins.css **không được chứa** `.jk-live`, `.jk-ring`, `.jk-steps`, `.jk-step{`, `.jk-bar{`, `.jk-note{`, `.jk-pipe`, `.jk-prod`, `.jk-f{`, `.jk-bar-top`. Viết `html[data-theme="frost"] .jk-step.s-run{…}` hay `.jk-live…` trong jenkins.css sẽ **đỏ**. Bản frost của các lớp này phải nằm ở ui.css.
- `jenkins_midnight.test.cjs:600`: cấm `data:image/svg` trong jenkins.js và jenkins.css. Veins hay rim dạng data-URI phải là token ở `ui/theme/frost.css`.
- `jenkins_midnight.test.cjs:558` khoá lớp `jk-flash`. `so_dom.cjs:34` và `probe.js:20` coi `jk-flash`, `jk-new`, `st-*` là lớp trạng thái; không đổi tên.
- `jenkins_1_1_dom.test.cjs`: so DOM, nên pseudo-element không ảnh hưởng.
- `tests/TESTS` và test của cột Argo (`jenkins_argo.test.cjs`, chưa commit) là việc dở của người khác; xét lại khi họ commit.

### 2.5 AC đề xuất

| AC | Nội dung | Falsifier | Cỡ |
|---|---|---|---|
| J-F1 | Ở frost, ô đếm nảy (J1) có tín hiệu ngoài scale mà mắt thấy được | `jkPop` giữ `color:var(--accent-ink)` → màu ở mốc 40 % bằng màu `--ink` (`#F4F4F5` vs `#FFFFFF`) | S |
| J-F2 | Bản frost của stepper, `.jk-live`, `.jk-steps` chỉ ở ui.css; jenkins.css không khai lại lớp chung | thêm `.jk-step.s-run` vào jenkins.css → `jenkins_midnight.test.cjs:610` đỏ | S (vo làm phần ui.css) |
| J-F3 | Thẻ `.jk-list` có rim, veins, gradient; popover pod `.jk-agpop` ở hàng cuối vẫn hiện đủ | thêm `overflow:hidden` vào `.jk-list` → popover bị cắt ở đáy thẻ | M |
| J-F4 | `.jk-stat` frost không đè skeleton ô đếm: trong lúc đọc env, shimmer vẫn chạy | đặt `background-image` cho mọi `.jk-stat` → ô skeleton phẳng, không có `getAnimations()` thấy được | S |
| J-F5 | Mọi animation «đang chạy» (U5, U18, U20, J11, J13) dùng chung `--run`/`--glow-run`; đổi theo Q1 thì đổi cùng nhau | một chỗ ghi cứng tím hay dùng token khác (vd `--env-pt`) → còn tím sau khi `--run` đổi | S |
| J-F6 | J2, J3 thấy được ở frost: nền đỉnh của hàng chênh ≥ 1,2:1 so với `--surface` | `--accent-soft:#FFFFFF0A` → đỉnh `#1C1C1F` vs `#131316` < 1,2 | S |

### 2.6 Kịch bản trải nghiệm tay

Dữ liệu giả: `man/jenkins/tests/trang_thai.cjs` chặn `/jenkins/hang`, `/jenkins/bang`, `/jenkins/vi-sao`, `/toi`…. Các trạng thái có sẵn: `uat`, `why`, `replay`, `guard`, `helm`, `rebuild`, `compare`, `trigger1`, `trigger2`, `log`, `rong`. Mỗi env có 18 service: 3 running, 3 waiting (env có Approval), 4 failed (Sonar, Helm, Sonar, Unit Test), 1 rejected, còn lại success.

- **J19, J18:** mở `#jenkins` (SIT). Ô đếm và hàng skeleton, rồi stagger. Đổi sang UAT (pill trượt, skeleton lại).
- **J15, J13, J14:** nhìn hàng running (vòng spin tím quanh stage, thanh flow chạy), waiting (Approval nhấp vàng), failed (chấm đỏ có quầng).
- **J1:** gõ «bff» vào Filter services. Các số trong ô đếm nảy.
- **J6:** rê chuột qua ô đếm (nhấc 1 px), bấm Failed (viền và vạch đỏ, `aria-pressed`), bấm All builds (vạch trắng).
- **J3:** giữ chuột **ngoài** bảng; sửa route `/jenkins/hang` cho một hàng running → success; bấm Refresh (hoặc chờ 10 s). Hàng nháy, toast «… deployed SIT». Lặp lại khi chuột **trong** bảng (hàng thay tại chỗ, `jenkins.js:649`).
- **J4, J19:** bấm «Why failed?» trên hàng Sonar (trạng thái `why`). Khung mở dần, skeleton, rồi lý do và log.
- **J5, J2, J21:** trạng thái `replay`: tích 2 hàng hỏng Sonar. Thanh Sonar trượt vào. Bấm Replay → kế hoạch → guard (hộp nảy) → xác nhận (`POST /jenkins/replay` trả `made:[{…,moi:<số>}]`). Hàng mới rơi xuống với vạch trắng.
- **J20:** Trigger builds (trạng thái `trigger1`/`trigger2`): ngăn kéo trượt vào, «Checking gate…» có spin; bấm Trigger để thấy «Triggering…».
- **J10, J11, J12:** cột Argo (chưa commit): chặn `/jenkins/argo` trả pod `{tag:<rc cũ>, tt:"Terminating"}` (icon chìm dần) và pod `{tag:<rc mới>, ready:false}` (vòng quay + mũi tên lên). Rê chuột hay bấm icon để thấy popover, kể cả ở hàng cuối (J-F3).
- **J16, J17:** đổi Latest → Compare → History (pill), xem vòng đếm 10 s. Mở hộp guard để thấy «paused».
- **J22, J23, J24:** bật «Triggered by me» (núm đen trên nền trắng); rê chuột lên «Trigger builds»; dùng phím ↑↓ trên bảng (viền focus trắng).

---

## 3. Git (`man/git`)

### 3.1 Animation

| # | Tên | tệp:dòng | Kích hoạt | Token | Loại | Đề xuất |
|---|---|---|---|---|---|---|
| G1 | `glBump` | git.css:13-14; git.js:263 | số của bộ lọc đổi (approve, merge, close, đọc lại) | `.gl-count`: `--surface-3`/`--ink-2`; đang chọn: `--accent-soft`/`--accent-ink` | a | tùy chọn: design cho pill bộ lọc đang chọn nền trắng chữ đen + quầng (`GitLabView.tsx:178`) |
| G2 | transition của `.gl-count` | git.css:11-12 | đổi bộ lọc | như G1 | a | — |
| G3 | `gl-pop` (glBump trên vạch duyệt và số) | git.css:44; git.js:381 | Approve một MR (không ở lọc «Needs my approval») | `--warn`, `--ok`, `--glow-ok` | a | — |
| G4 | `glReady` (quầng nhấp 2 lần) | git.css:51-52; git.js:381 | MR thành mergeable sau Approve | `--glow` | **b** | nút Merge trắng thì quầng trắng chỉ thấy khi `--glow` có độ toả (≥ 12 px, alpha ≥ .2). Bản midnight `0 0 0 1px #7C8CFF40` đổi sang trắng thì lẫn vào mép nút |
| G5 | `glLeave` + nền merged/closed | git.css:58-64; git.js:471 | Merge, Close; Approve khi đang ở lọc «Needs my approval» (:380) | `--run-soft` (merged), `--err-soft` (closed) | a | tím của merged khớp `action-merge` của design |
| G6 | `glUp` (thanh chọn vào/ra) | git.css:67-71; git.js:329,332 | tích ≥ 1 MR / bỏ hết | `--glass`, `--shadow-2`, `--glow`; `.gl-bulk-n`: `--accent-grad` + `--on-accent` | b / **c** | quầng theo `--glow`; số đếm **c** nếu `--on-accent` sáng |
| G7 | `gl-rot` (icon refresh quay) | git.css:7; git.js:181-185 | bấm Refresh | — | a | — |
| G8 | `.gl-busy` | git.css:53-54; git.js:433,457 | đang merge | `--surface-2` | a | — |
| G9 | `spin` trong nút | git.js:361,389,433,609 | Approving, Merging, kiểm tag | `--run` | a/b | Q1 |
| G10 | stagger luôn bật trên danh sách | git.js:250 (`list stagger`) | **mỗi lần** `list()` vẽ lại: đổi lọc, **mỗi phím gõ ở ô tìm**, đọc lại | — | a | hành vi sẵn có, không do theme |
| G11 | `flash` trên hàng tag | git.js:622 | tạo tag xong từng repo | `--accent-soft` | a | — |
| G12 | gạch chân tab MR/Tags (U7) | git.js (JIG.tabs) | đổi tab | — | b | U7 |
| G13 | pill bộ lọc (U8) | git.js:255-257 | đổi lọc | — | a | — |
| G14 | skeleton (U6) | git.js:182,192,230,284,527,562,592 | đọc MR, drawer, tags | — | b | U6 |
| G15 | hover hàng: `.gl-title` đổi sang `--accent-ink` | git.css:29 | rê chuột | `--accent-ink` | b | ở frost bằng `--ink`, nên tín hiệu hover chỉ còn nền hàng (U2/`.row:hover`). Chấp nhận, hoặc gạch chân tiêu đề |
| G16 | `.gl-row:focus-visible` | git.css:21 | phím | `--line-focus` | a | — |
| G17 | transition của `.gl-bars i` | git.css:38-40 | đổi số duyệt | `--warn`, `--ok`, `--glow-ok` | a | — |
| G18 | ngăn kéo MR (U14) + stagger danh sách tệp | git.js:527,551 | bấm hàng | — | a | — |
| G19 | `.btn.primary` Merge (hàng, thanh chọn), «Build tag list» (U9) | git.js:304,335,576 | hover | — | b | Q2 |
| G20 | `.gl-pipe`: `spin` / `.dot.run` (U4, U5) | git.js:86 | pipeline running | `--glow-run` | b | Q1 |
| G21 | transition của `.gl-opt` | git.css:77-78 | hộp Merge | `--line-strong` | a | — |

### 3.2 Chỗ màn giả định nền navy

- git.css:12: đếm đang chọn `--accent-soft` + `--accent-ink` cho ra chữ trắng trên nền trắng mờ; đọc được (`--accent-soft` `#FFFFFF1F` trên `--surface` ra `#2F2F32`).
- git.css:29 và :121 (`a.gl-iid:hover`): xem G15.
- git.css:70 `.gl-bulk-n`: `--accent-grad` + `--on-accent`. **c** nếu `--on-accent` sáng.
- ui.css:245 `.gl-av`: `color-mix(--c 22%, --surface-2)` với `--c` lấy từ `--ws-N` (0.1).
- Không canvas, không SVG tự tô.

### 3.3 Trang trí frost đề xuất (`git.css`)

- `.gl-card` (đã có `overflow:hidden`, git.css:18), tương ứng `stitch-card` + `SnowbankRim` + `FrostVeins` (`GitLabView.tsx:219-221`): gradient, bóng sâu, `::before` rim, `::after` veins. `.gl-row` không dùng pseudo, nên không đụng.
- `.gl-tagform`, `.gl-tagout` (thẻ của tab Tags, `GitLabView.tsx:387`): như trên.
- `.gl-filter button[aria-selected=true] .gl-count`: `--accent`/`--on-accent` + `--frost-btn-glow` (design :178).
- `.gl-bulk`: giữ `--glass`, quầng `--glow` frost.
- Nếu Q2 chọn tím: `.gl-acts [data-act=merge]`, `.gl-bulk [data-b=merge]` dùng `background:var(--run);color:var(--ink-inv)`.

### 3.4 Test của màn

- `git_midnight.test.cjs:154-155` (lớp `gl-pop`, `gl-ready`), `:200` (`gl-bump`), `:338` (`gl-busy`): khoá tên lớp. Giữ nguyên thì CSS frost không làm đỏ.
- Không test nào đọc git.css hay khoá màu, token, keyframes. Các test `.py` là test cầu.
- `make ranh-gioi`: selector mới phải chứa `.gl-` hoặc `#gl-`.

### 3.5 AC đề xuất

| AC | Nội dung | Falsifier | Cỡ |
|---|---|---|---|
| G-F1 | Số `.gl-bulk-n` và chữ của `.btn.primary` (Merge, Build tag list) đạt ≥ 4,5:1 ở frost | `--on-accent:#FFFFFF` → 1:1 | S |
| G-F2 | `glReady` thấy được quanh nút Merge trắng: ở mốc 50 %, quầng cách mép nút ≥ 8 px với alpha ≥ .2 | `--glow` frost chỉ có `0 0 0 1px #FFFFFF40` → không phân biệt được với viền nút | S |
| G-F3 | Rim, veins, gradient trên `.gl-card`, `.gl-tagform`, `.gl-tagout`; pill đếm đang chọn kiểu design; `git_midnight.test.cjs` và `make do-1-1 MAN=git` (midnight) xanh | thêm phần tử rim vào DOM → 1:1 lệch anatomy | M |
| G-F4 | Hover hàng có tín hiệu thấy được ở frost: nền hover chênh nền thường ≥ 1,1:1 hoặc tiêu đề gạch chân | chỉ đổi màu tiêu đề sang `--accent-ink` (= `--ink`) → không đổi gì | S |
| G-F5 | `glLeave` merged/closed giữ nhịp 460 ms; nền merged theo `--run-soft` (đổi theo Q1) | đổi thời lượng CSS mà không đổi `setTimeout` 460 ms ở git.js:471 → hàng bị gỡ khi chưa trượt xong | S |

### 3.6 Kịch bản trải nghiệm tay

Dữ liệu giả: `man/git/tests/trang_thai.cjs` chặn `/git/mr/ds?state=`, `/git/mr/xem`, `/git/repos`, `/tag/ke-hoach` bằng MR mẫu của prototype (`mau_mr.cjs`). Các trạng thái: `co-mr`, `rong`, `loc-me`, `loc-mine`, `loc-merged`, `loc-closed`, `tim-rong`, `chon-nhieu`, `duyet-nhieu`, `merge-mot`, `merge-nhieu`, `close`, `drawer`, `tags`, `tags-ke-hoach`, `tags-tao`.

- **G14, G10:** mở `#git`. Skeleton, rồi hàng vào lần lượt. Gõ «bff» vào ô tìm: mỗi phím làm hàng chạy lại (G10).
- **G13, G1, G2:** bấm lần lượt Open → Needs my approval → Mine → Merged (pill trượt; số của Merged/Closed về sau và nảy).
- **G12:** tab MR ↔ Tags.
- **G3, G4, G17:** ở lọc Open, Approve một MR còn thiếu đúng 1 người duyệt (`POST /mr/duyet` trả `{ok:true, mr:{…approvals đủ…}}`). Vạch duyệt cuối và số nảy; quầng nhấp 2 lần quanh nút Merge.
- **G5 (approve-leave):** ở lọc Needs my approval, Approve một MR. Hàng trượt ra.
- **G6, G19:** tích 2 MR. Thanh chọn trượt lên, số trắng-chữ-đen đọc được. Bỏ tích hết thì thanh trượt xuống.
- **G8, G9, G5 (merged):** `merge-mot` → xác nhận (`POST` merge trả `{ok:true}`). Hàng xám, «Merging» có spin, rồi nền tím nhạt và trượt ra.
- **G5 (closed):** `close` → hàng nền đỏ nhạt trượt ra.
- **G7:** bấm Refresh: icon quay, skeleton.
- **G18:** bấm một hàng. Ngăn kéo trượt vào, skeleton, danh sách tệp vào lần lượt.
- **G11:** `tags-ke-hoach` → Create (`tags-tao`). Từng hàng tag có spin rồi nháy.
- **G15, G16, G20:** rê chuột qua hàng (G-F4); Tab/phím để thấy viền focus; MR có pipeline running.

---

## 4. Argo (`man/argo`)

### 4.1 Animation

| # | Tên | tệp:dòng | Kích hoạt | Token | Loại | Đề xuất |
|---|---|---|---|---|---|---|
| A1 | `rowIn` trên `.ag-stat` | argo.css:13; argo.js:201 | mỗi lần `drawSum()` vẽ lại; **`redrawRow` gọi `drawSum`** (argo.js:364), nên mở/đóng chi tiết một dòng hay mỗi nhịp việc làm cả hàng KPI mờ đi rồi hiện lại | — | a (màu) | lỗi chuyển động có sẵn. Với gradient KPI và bóng sâu của frost thì càng dễ thấy. AC A-F3 (tùy chọn) |
| A2 | `.ag-stat`: hover nhấc, vạch `::after` scaleX, `aria-pressed` | argo.css:16-21 | hover, bấm lọc | `--c`; `.all` dùng `--accent`; `color-mix(--c 55%/9%)` | a | vạch «All apps» trắng |
| A3 | `agBeat` | argo.css:22-23 | có app Degraded | `--glow-err`, `--err-soft` | a | — |
| A4 | `.dot` đứng yên khi `[data-zero]` | argo.css:17 | số = 0 | — | a | — |
| A5 | xoay `.ag-exp` | argo.css:40-41; argo.js:1209 | mở/đóng dòng | — | a | — |
| A6 | `agDrop` (`.ag-detail`) | argo.css:95; argo.js:1209 | mở dòng | `--surface-2` | a | — |
| A7 | `agDrop` (`.ag-prog`) | argo.css:76-78; argo.js:305,310-318 | Restart pods, Reload secrets, việc lô (không phải sync/hard) | `--run-soft`, `color-mix(--run 35%)`; `.done` ok; `.fail` err | a/b | Q1 |
| A8 | `shimmer` thanh tiến độ | argo.css:82 | đang chạy việc | **`--accent-grad`** | **b** | frost: gradient trắng → zinc trên vạch cao 4 px chỉ thấy khi hai đầu chênh ≥ 1,5:1. Đây là tiến độ «đang chạy», nên có thể dùng `linear-gradient(90deg,var(--run),var(--accent),var(--run))` dưới frost |
| A9 | `agPop` (dấu tích bước xong) | argo.css:88,92 | xong một bước | `--ok`, `--ink-inv` | a | — |
| A10 | transition màu của `.ag-steps li` | argo.css:85-86 | đổi bước | — | a | — |
| A11 | `pulse` của `.ag-pip i.wait` | argo.css:65 | pod chưa Ready | `--run` | a/b | Q1 |
| A12 | transition của `.ag-health .dot`; `.dot.run` (U4) | argo.css:54 | Progressing | `--glow-run` | b | Q1 |
| A13 | `spin` trong badge Syncing/Refreshing | argo.js:277-278 | Sync, Hard refresh | `--run` | a | — |
| A14 | `flash` trên dòng | argo.js:556,697 | việc xong; Sync xong | `--accent-soft` | a | — |
| A15 | stagger 700 ms | argo.js:351,355 | `draw()` | — | a | `trang_thai.cjs:175` chờ hết lớp này; giữ 700 ms |
| A16 | `animation:none` khi vẽ lại một dòng | argo.js:363 | redrawRow | — | a | — |
| A17 | `pulse` của `.ag-live-dot` | argo.css:155-156 | Pod logs, Live bật | `--ok`, `--glow-ok` | a | — |
| A18 | `agLine` (dòng log mới) | argo.css:161-162; argo.js:1109 | Live có dòng mới | `--accent-soft` | a | trên `.log` (nền `--bg` `#0B0B0D`) vẫn thấy |
| A19 | `agDrop` (`.ag-jump`) | argo.css:171; argo.js:1197 | lăn lên khi đang Live | `--shadow-2` | a | — |
| A20 | popover menu ⋯, Links (U21) | — | bấm ⋯, Links | `--glass` | a | — |
| A21 | `.ag-tag:hover` | argo.css:49-50 | hover tag | `--accent`, `--accent-ink` | a | — |
| A22 | `.ag-oos:hover` vòng vàng | argo.css:59-60 | hover OutOfSync | `--warn` | a | — |
| A23 | `.ag-sync:hover` | argo.css:70-71 | hover Sync | `--warn`, `--ink-inv` | a | — |
| A24 | vạch trái của `.ag-row.sel` | argo.css:205; argo.js:1257-1258 | phím ↑↓ | `--accent` | a | vạch trắng, đẹp |
| A25 | nền `.ag-item.busy` | argo.css:39 | có việc trên dòng | `color-mix(--run 5%)` | a | — |
| A26 | skeleton, «Reading Argo…» có spin (U5, U6) | argo.js:409-412,492,943,1086 | đọc bảng, Why, log | — | b | U6 |
| A27 | `.check` (cột chọn), `.selbar` (U10) | argo.js:289; ui.css:139 | tích app | `--accent`, `--on-accent` | c/a | U10 |
| A28 | pill env (U8) | jig.js:179 | đổi env | — | a | — |

### 4.2 Chỗ màn giả định nền navy

- argo.css:20,39,76-77,155,167,210: `color-mix` với màu ngữ nghĩa. `.ag-stat.all[aria-pressed=true]` ra `color-mix(#FFF 9%, --surface)`, ổn.
- argo.css:55 `.ag-why`, :107 `.ag-lnk`, :118 `.ag-lk-u`, :193 `.ag-sort i` dùng `--accent-ink`. Ở frost link trùng màu chữ thường; `.ag-why` và `.ag-lnk` có gạch chân hoặc gạch khi hover nên vẫn nhận ra.
- argo.css:118 `.ag-lk-u` nền `var(--bg)`: frost `#0B0B0D` tối hơn thẻ, ổn.
- argo.css:82: thanh tiến độ dùng `--accent-grad` (A8).
- Không canvas, không SVG tự tô.

### 4.3 Trang trí frost đề xuất (`argo.css`)

- `.ag-stat:not(.skel)`, tương ứng `stitch-kpi` (`ArgoCdView.tsx:182`): gradient, bóng. **Phải loại `.skel`**: `.ag-stat.skel` dùng nền gradient của `.skel` (ui.css:177) để chạy shimmer, `background-image` frost sẽ đè mất. `::after` đã dùng cho vạch đáy, nên không dùng.
- `.ag-card` và `.ag-cmp`, tương ứng `stitch-card` + rim + veins (`ArgoCdView.tsx:240-242,286-288`). Cả hai đang `overflow:visible` (argo.css:31,214) vì menu ⋯ và tooltip. **Không đổi sang hidden**; rim bo góc trên bằng `border-radius`. Rim nằm trên `.row.head`, cần `z-index` dưới tooltip `[data-tip]::after` (z-index 95).
- `.ag-prog .ag-bar-track i`: gradient frost như A8.
- `.ag-detail`: giữ `--surface-2`; tùy chọn bóng trong nhẹ.

### 4.4 Test của màn

- `argo_midnight.test.cjs:15,145-146`: đọc argo.css, đòi **nguyên văn** hai chuỗi lưới `26px minmax(170px,1fr) …` và `24px minmax(150px,1fr) …` cùng `@media (max-width:1320px)`. Khối frost thêm vào không được sửa hay xoá các dòng đó.
- `argo_lo.test.cjs:352-356`: regex `\.ag-row\{grid-template-columns:50px `, `\.ag-detail\{padding-left:74px\}`, media `70px`. Khối frost viết `html[data-theme="frost"] .ag-detail{background:…}` không khớp regex nên không làm đỏ. Không được gộp `padding-left` vào khối khác.
- `trang_thai.cjs:175`: đo 1:1 chờ `[data-list].stagger` biến mất. Giữ `setTimeout(…,700)` (argo.js:355).
- `argo_lo.test.cjs`: khoá `.toast` không `.out`, `.ag-prog`, `.backdrop`. Không khoá màu.
- `make ranh-gioi`: selector phải chứa `.ag-`. Luật `:where(body:has(.ag-card))` sẵn có vẫn qua.

### 4.5 AC đề xuất

| AC | Nội dung | Falsifier | Cỡ |
|---|---|---|---|
| A-F1 | Shimmer của `.ag-bar-track i` thấy được ở frost: hai điểm dừng gradient chênh ≥ 1,5:1 | `--accent-grad` frost `#FFFFFF→#F4F4F5` (≈ 1,1:1) → vạch tiến độ đứng yên | S |
| A-F2 | KPI frost không đè skeleton: khi đang đọc, `.ag-stat.skel` vẫn có animation `shimmer` | selector `.ag-stat` không loại `.skel` → `getAnimations()` của ô skeleton rỗng hoặc nền phẳng | S |
| A-F3 (tùy chọn, lỗi có sẵn) | Mở/đóng chi tiết một dòng không chạy lại `rowIn` của hàng KPI | bấm mở dòng → `document.querySelector('.ag-stat').getAnimations()` có `rowIn` đang chạy | S |
| A-F4 | Rim, veins, gradient trên `.ag-card`, `.ag-cmp`; menu ⋯ và tooltip ở dòng đầu không bị rim che; `argo_midnight.test.cjs:145`, `argo_lo.test.cjs:353-356` xanh | đặt `overflow:hidden` hay rim `z-index` cao → tooltip «Copy tag» ở dòng đầu bị cắt hoặc che | M |
| A-F5 | `agLine` và `flash` thấy được ở frost (đỉnh nền chênh ≥ 1,2:1) | `--accent-soft` quá nhạt | S |

### 4.6 Kịch bản trải nghiệm tay

Dữ liệu giả: `man/argo/tests/trang_thai.cjs` chạy `makeApps` của prototype (18 app EduAI, SIT) và chặn `/argo/bang`, `/argo/vi-sao`, `/argo/links`, `/argo/commit`, `/argo/log`, `/argo/xoa/mo`, `/argo/xoa`, `/argo/xoa/tien-do`, `/argo/sync/mo`; Live log là ReadableStream 900 ms/lần. Các trạng thái: `co-app`, `rong`, `chi-tiet`, `tien-do`, `menu`, `links`, `hop-sync`, `hop-restart`, `hop-reload`, `hop-delete-pod`, `hop-lo`, `why`, `log`, `log-tim`, `log-muc`, `chon`, `chon-het`. Với e2e thật: Argo giả có cờ `$W/co/khong-ready-<app>`, `$W/co/lech-<app>` (memory của argo).

- **A26, A15, A1:** mở `#argo`. 5 ô KPI và 7 dòng skeleton, «Reading Argo…», rồi dòng vào lần lượt trong 700 ms.
- **A2, A3, A4:** rê chuột qua KPI; bấm Degraded (vạch đỏ, chấm đỏ đập nhịp); ô số 0 có chấm đứng yên.
- **A5, A6, A1:** bấm mũi tên một dòng. Icon xoay, chi tiết rơi xuống. **Nhìn hàng KPI: nó mờ rồi hiện lại (A1/A-F3).**
- **A7, A8, A9, A10, A25, A14:** `tien-do` (Restart pods; route `/argo/xoa/tien-do` tiến từng bước). Khung tiến độ rơi xuống, vạch chạy shimmer (A-F1), bước xong có dấu tích nảy; xong thì nền xanh, dòng nháy.
- **A13, A14:** `hop-sync` → Sync (`/argo/sync/mo`, rồi `POST /argo/sync` → 200). Badge «Syncing» có spin, xong thì dòng nháy, toast.
- **A11, A12:** app Progressing có pod `ready:false`: vạch pod nhấp, chấm health nhấp.
- **A20, A21, A22, A23:** bấm ⋯ (menu bật ra), Links, rê chuột qua tag, OutOfSync, Sync.
- **A17, A18, A19:** `log` → Live: chấm xanh nhấp, dòng mới nháy. Lăn chuột lên: Live tắt, «Jump to latest» trượt vào.
- **A24, A27:** phím ↓ (vạch trắng bên trái dòng); tích 2 app (ô trắng dấu đen), thanh `.selbar` hiện, `hop-lo`.
- **A28:** đổi SIT → UAT (pill).

---

## 5. Cần chủ khác (tóm tắt cho jig-lead)

- **jig-svc-vo** (`ui/**`):
  - tạo `ui/theme/frost.css` với đủ token như 0.1, nhất là `--on-accent` tối, `--accent-grad` đủ chênh, `--glow` trắng sương, `--skeleton-a/b` khác `--surface`, `--ink-3` ≥ 4,5:1, `--ws-*` và `--selection` không xanh, cùng các token trang trí `--frost-*`;
  - trong ui.css, thêm bản frost cho U4, U7, U9 (quầng nghỉ của `.btn.primary`), U18 (dưới `html[data-theme="frost"]`), vì `jenkins_midnight.test.cjs:610` cấm khai lại ở màn;
  - lớp tuyết trong từng trang màn; reduced-motion dùng `animation:none` cho tuyết (U22); Calm tắt tuyết (U23);
  - `JIG.setTheme` và nhận sự kiện `storage`.
- **jig-svc-loi** (`cau/pages.py`): ghép frost.css vào trang; đặt `data-theme` ban đầu trước lần vẽ đầu (ngoài ra cả bốn màn cần đổi `data-theme="midnight"` ở `.html:1` khi có chỗ giữ); xét View Transitions trên WKWebView của app.
- **Lead hay người giữ `tests/`**: thêm frost vào kiểm tương phản `tests/ui_kiem.py:102` (AC-56); giữ AC-260 chỉ cho midnight.
- **Authority**: Q1–Q6.

## 6. Ghi nhớ đề xuất (chưa ghi vào `.claude/agent-memory/*`, vì đề bài cấm sửa tệp trong repo)

- cho: `.row.sel:is(.ch-jrow,.ch-grow)` dùng `color-mix(accent 6%)`; ở theme nhấn trắng thì trùng hover (1,03:1), cần vạch nhấn.
- jenkins: CSS frost của lớp chung (`.jk-step`, `.jk-live`…) không được đặt trong jenkins.css (`jenkins_midnight.test.cjs:610`); jenkins.css/js cũng cấm `data:image/svg` (:600).
- git: `[data-list]` luôn có lớp `stagger` (git.js:250), nên mỗi phím gõ ở ô tìm làm hàng chạy lại.
- argo: `redrawRow` gọi `drawSum` (argo.js:364) làm KPI chạy lại `rowIn`; trang trí `.ag-stat` phải loại `.skel`; `.ag-card` phải giữ `overflow:visible`.

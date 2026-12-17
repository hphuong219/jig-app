# XÉT — jig-svc-setup · PRD theme Autumn (2026-12-17)

Chỉ đọc mã, nhánh `release/2.4.4`. AC chạm Setup: **AC-723** (FR-319 phần thẻ, D-A2), **AC-724** (FR-323, D-A11), và nếu Q-A4 chọn ô phút thì thêm một AC nhỏ. Cách làm theo đúng khuôn Storm (AC-655/661/662), không cần cơ chế mới.

## 1. Mã hiện có liên quan
| Chỗ | Hiện trạng | Autumn cần |
|---|---|---|
| `man/setup/cau/midnight.py:740-741` `THEME_TEN` | midnight, frost, storm | thêm `"autumn": ("Autumn", "<câu Q-A6>")`. Thiếu thì thẻ mang câu dự phòng «ui/theme/autumn.css» |
| `man/setup/cau/midnight.py:744-750` `_themes()` | quét `ui/theme/*.css`, xếp midnight đầu rồi theo tên | theo tên: **autumn đứng trước frost** trong `M.themes`. Không sao, vì thứ tự thẻ do `THEME_ORDER` ở trang quyết định (`setup.js:377`). Test cầu `setup_cau.py:78` lấy `[:3] == midnight, frost, storm` sẽ **đỏ** khi có autumn.css (danh sách cầu thành midnight, autumn, frost, storm). QC phải sửa ca đó, hoặc tôi đổi khoá sắp xếp của `_themes` theo thứ tự cố định midnight, frost, storm, autumn (đề xuất làm vậy, chi phí một dòng) |
| `man/setup/trang/setup.js:373-374` `THEME_ORDER`, `THEME_CARD` | `['midnight','frost','storm']` | thêm `'autumn'` vào **cả hai** (bẫy của AC-655: thêm vào THEME_CARD mà quên ORDER thì thẻ vẫn còn, vì lọc theo ORDER; ngược lại thì không mất). Lọc `i < 2 \|\| has(id)` (`:377`) cho kết quả: thiếu autumn.css thì không có thẻ, không có Coming soon, giống Storm (quyet-dinh AC-655) |
| `setup.js:340` vẽ thẻ | lớp `st-th-<id>`, preview 5 ô `<i>` | không đổi mã vẽ; trang trí lá nằm hết trong CSS |
| `setup.js:432-447` `themeVars` / `themeGoc` | gộp biến của gốc `JIG_THEME.goc(id)`, rồi của chính id; chỉ khớp selector **đúng** `html[data-theme="<id>"]` | không đổi. Cần vo: `goc('autumn') === 'frost'`, và luật token autumn có `html[data-theme="autumn"]` trong danh sách selector (như storm.css) |
| `setup.js:344` hàng công tắc | `snowRow, dongRow, rainRow, setRow, gapRow` | thêm `leafRow()`, `sweepRow()` sau `gapRow()` |
| `setup.js:392-398` `rainOn` / `stormRow` | mẫu của hàng chỉ một theme, đọc detail `jig-theme` nếu là boolean | `leafOn(d)`: `leaves !== false`; `sweepOn(d)`: `sweeper !== false`; `sweepTip(d)` hai điều kiện theo mẫu `dongTip` (`:384`) |
| `setup.js:454-462` `themeMark` | lockRow cho snow, rain, set, dong, gap | thêm lockRow cho `[data-leaves]` và `sweepMark(b, d)` |
| `setup.js:667` wire | `wireSwitch(...)` | `wireSwitch(b,'[data-leaves]','leaves','Falling leaves',()=>sweepMark(b))`, `wireSwitch(b,'[data-sweep]','sweeper','Leaf sweeper')` |
| `man/setup/trang/setup.css:207` `.st-themes` | `repeat(3,minmax(0,1fr))` | xem §3 |
| `setup.css:230-231` vân thẻ, rim Frost | áp cho `.st-th-frost`, `.st-th-storm` | thêm `.st-th-autumn` (nếu Q-A1 = a) |
| `setup.css:232-233` `::after` của preview | vạch mưa / chấm tuyết | thêm `.st-th-autumn .st-th-prev::after`: lá (xem §4) |
| `setup.css:246` công tắc khoá | `.st-snow,.st-dong,.st-rain,.st-lightning` | thêm `.st-leaves,.st-sweep` |

## 2. Từng AC
### AC-723 — thẻ Autumn (cỡ **S**)
Sửa: `midnight.py:740-750`, `setup.js:371-374`, `setup.css:207,230-233`.
Đề xuất viết lại:
- Thẻ thứ tư «Autumn», câu Q-A6, xếp sau Storm. Thiếu autumn.css thì **không có thẻ**, không Coming soon (như Storm). Có autumn.css nhưng chưa có storm.css thì thẻ Autumn đứng thứ ba.
- Preview lấy biến của gốc frost rồi của autumn, có lá vẽ từ token. Đang ở Midnight thì preview không lấy màu Midnight.
- Chọn thì ghi `ten_theme:'autumn'` qua lookSet, gọi `JIG.setTheme('autumn')`, sửa tại chỗ (themeMark), không vẽ lại pane. Tải lại vẫn In use.

Falsifier (đo được bằng DOM giả của `setup_midnight.test.cjs`, khuôn ca AC-655):
- thứ tự `data-theme-pick` khác midnight, frost, storm, autumn; autumn xuất hiện hai lần;
- thiếu autumn.css mà vẫn có thẻ, hoặc thẻ Coming soon;
- thẻ preview Autumn khi đang ở Midnight có `--bg` của Midnight, hoặc không có token lá (`--au-leaf…`) trên `.st-th-prev`;
- chọn Autumn làm mất khoá khác (`snow`, `rain`, `co`…); chọn xong thẻ không «In use» khi mount lại;
- `ten_theme:'autumn'` còn trong kho mà tệp đã mất: không phải Midnight In use.

Ghi chú: «preview có lá» trong DOM giả chỉ kiểm được token trên `.st-th-prev` và lớp `st-th-autumn`. Hình lá thật thì phải kiểm mắt bằng Chromium.

### AC-724 — công tắc Falling leaves, Leaf sweeper (cỡ **S**)
Sửa: `setup.js:344`, sau `:398` (leafOn, sweepOn, sweepTip, leafRow, sweepRow, sweepMark), `:454-462`, `:667`; `setup.css:246`.
Đề xuất viết lại:
- Hai hàng dưới «Time between strikes»:
  - `label.st-opt.st-leaves[data-leaves-row]` có `input.switch[data-leaves]`, mặc định bật;
  - `label.st-opt.st-sweep[data-sweep-row]` có `input.switch[data-sweep]`, mặc định bật.
  - Không dùng `st-dong` hay `data-dong`, vì tên đó đã là Settled snow (AC-671).
- Khi theme ≠ autumn: khoá, kèm `data-tip="Autumn theme only"`.
- **Thêm vào AC:** khi Falling leaves tắt thì Leaf sweeper khoá, kèm «Turn on Falling leaves first» (mẫu dongTip/gapTip). Không có lá thì không có gì để quét. Lúc khoá, ô vẫn hiện giá trị đã lưu.
- Ghi `leaves` / `sweeper` qua lookSet. Không gửi app, không qua Save. Toast «Leaves on/off», «Sweeper on/off». Calm không khoá (D-A7).
- Cửa sổ khác hoặc Bảng lệnh đổi giá trị thì hàng cập nhật tại chỗ qua detail `jig-theme`.

Falsifier:
- tắt sweeper → đổi Text size → bật/tắt leaves → mount lại: sweeper bật lại, hoặc `rain`/`snow` đổi theo;
- ở Frost/Storm/Midnight bấm được một trong hai công tắc;
- kho `{}` mà một trong hai công tắc tắt;
- có postMessage hoặc POST khi bật/tắt;
- leaves tắt mà sweeper vẫn bấm được;
- chọn Autumn mà hai hàng vẫn khoá (themeMark quên);
- detail `jig-theme` có `sweeper:false` từ cửa sổ khác mà công tắc vẫn bật.

### (tuỳ Q-A4) AC-724b — ô khoảng phút (cỡ **S**)
Chỉ làm nếu Q-A4 chọn «chỉnh được». Khi đó chép mẫu gapRow/wireGap (`setup.js:400-430`) thành `sweepGapRow` với `don_min/don_max`, kẹp 1–30 phút, mặc định 3/6, đổi chỗ nếu min > max, khoá khi theme ≠ autumn hoặc sweeper tắt. **Không** gộp chung với gapRow, để không chạm ca AC-662. Đề xuất của tôi: **không làm** (Q-A4 chọn cố định). Setup đã có sáu hàng hiệu ứng; thêm một ô số nữa thì nặng mà ít người dùng tới.

## 3. Thẻ thứ tư có vừa lưới không?
- Hiện tại lưới cố định 3 cột (`setup.css:207`, D-F6). Thẻ thứ tư sẽ **rơi xuống hàng hai, nằm một mình** ở cột trái. Chạy được, nhưng xấu.
- Cửa sổ app nhỏ nhất rộng 820 px (`app/main.swift:1246`). Trừ rail, cột nav 200 px (`setup.css:354`) và padding, nội dung còn khoảng 470 px. Chia 4 cột thì mỗi thẻ khoảng 100 px, không đủ chỗ cho «Autumn» cạnh badge «In use». Chia 3 cột như hiện nay thì khoảng 143 px.
- Đề xuất:
  - `.st-themes:has(>.st-theme:nth-child(4)){grid-template-columns:repeat(4,minmax(0,1fr))}`, để có 4 thẻ thì chia 4 cột;
  - kèm `@media (max-width:1000px){.st-themes:has(>.st-theme:nth-child(4)){grid-template-columns:repeat(2,minmax(0,1fr))}}`, để màn hẹp thì xếp 2×2.
  - Khi chỉ có 3 thẻ thì giữ nguyên 3 cột, pixel không đổi. Setup đã dùng `:has` (`setup.css:396`), WKWebView chạy được.
  - Ngưỡng 1000 px chốt bằng ảnh QC ở các bề rộng 820, 1000, 1280, 1600.
- **Xung đột với AC-729:** khi có autumn.css, Setup › Appearance ở Midnight/Frost/Storm chắc chắn đổi pixel (thêm thẻ, đổi lưới). AC-729 phải **miễn trừ khung `.st-themes`** của Setup › Appearance, hoặc chụp mốc sau khi đã có thẻ.
- Theme lạ (ca «Ocean» `setup_midnight.test.cjs:515`) thì vẫn tràn xuống hàng như hiện nay.

## 4. Preview lá
- Thêm `.st-th-autumn .st-th-prev::after` (inset 0, `pointer-events:none`, opacity ≤ .7): 3–4 lá vẽ bằng `mask-image` từ một SVG data-URI chứa các đường lá ở vị trí cố định (chỉ là hình, không có màu). Màu lấy từ `background: linear-gradient(..., var(--au-leaf), var(--au-leaf-2))`, nên setup.css không chứa mã màu.
- Tuỳ chọn: thêm một dải lá đọng mỏng ở đáy preview, cao khoảng 6 px. Không vẽ công nhân trong preview, và preview không chuyển động.
- Không dùng `url(tệp)` qua biến của vo. url() trong custom property được phân giải theo tệp CSS nào là chỗ dễ lệch giữa WKWebView và Chromium. Data-URI ngay trong setup.css thì chắc chắn.

## 5. Cần gì từ vo (phải xong trước AC-723/724)
1. `ui/theme/autumn.css`. Không có tệp này thì cầu không liệt kê autumn và không có thẻ.
2. `GOC.autumn = 'frost'` trong `ui/theme-dau.js:4` (theo Q-A1 = a), để `JIG_THEME.goc('autumn') === 'frost'`.
3. Token trong luật có selector `html[data-theme="autumn"]` (đứng riêng trong danh sách, ví dụ `html[data-theme="frost"][data-troi="autumn"], html[data-theme="autumn"]{…}`): `--au-leaf`, `--au-leaf-2` (màu lá cam/đỏ, có alpha). Không gói trong `:is()` hay lớp chung, vì themeVars sẽ không thấy.
4. `gdSua` (`ui/chung.js:164`) giữ `leaves` và `sweeper` (chỉ nhận `false`, mặc định bật). Nếu có ô phút thì giữ thêm `don_min/don_max`, kẹp như ở trang.
5. `theme-dau.js:31,33`: đưa `leaves` và `sweeper` vào chuỗi `moi` và vào detail `jig-theme` dưới dạng boolean. themeMark đọc detail dạng boolean (hứa AC-661); không có thì đọc lookRaw.
6. **Dải đọng và công nhân không được che savebar của Setup.** `.st-savebar` dính `bottom:0` và dừng ở mép trong padding `.view`; Frost đo được 32 px (AC-677). Trước đây đã hứa với vo: trần lớp đọng ≤ 24 px, padding đáy Frost ≥ 28. Nhưng D-A4 cho dải đọng ≤ **28** px, vượt lời hứa 24. Công nhân cầm chổi chắc chắn cao hơn 28 px.
   - Đề xuất: dải đọng ≤ 24 px, như lời hứa. Công nhân thì một trong hai cách: (a) đặt z dưới `.st-savebar`; (b) ẩn khi `[data-savebar]:not([hidden])` có trong trang.
   - Falsifier: bấm Save trong lúc công nhân đi ngang mà click không ăn, hoặc nút bị che.

## 6. Test, prototype, miễn trừ (việc của QC, không phải của tôi)
- **Miễn trừ prototype mới M-ST23** (như M-ST20/21), ghi ở **hai chỗ**: `man/setup/tests/setup_proto.test.cjs` (bảng MIEN) và `tests/proto/mien_tru.json`.
  - anatomy: `div.st-themes>button.st-th-autumn.st-theme`, `label.st-opt.st-(leaves|sweep)`;
  - nhãn: Autumn, câu thẻ, Falling leaves, Leaf sweeper, hai câu small, Autumn theme only, Turn on Falling leaves first, Leaves on/off, Sweeper on/off.
  - Chữ Q-A6 đổi thì phải sửa cả hai chỗ.
- `setup_midnight.test.cjs`: ca `AC-723 …` (khuôn ca AC-655 ở `:551` và `:590`), ca `AC-724 …` (khuôn AC-661 ở `:1144`).
- `setup_cau.py:78`: sửa ca AC-655 hoặc thêm `check("AC-723", …)` về thứ tự và câu (xem §1). Cầu thật quét `ui/theme`, nên cần autumn.css.
- Fixture `setup_proto` chỉ có theme midnight (bẫy AC-655), nên thẻ mới chỉ lệch ở `do-1-1-mac`.
- Kiểm mắt: Setup › Appearance ở cả 4 theme, các bề rộng 820/1000/1280/1600; preview Autumn khi đang ở Midnight; savebar (tab Security đang dirty) trong lúc công nhân đi ngang.

## 7. Lõi, chủ khác, stack
- Lõi: không chạm. Cầu tự quét `ui/theme`; `cau/pages.py` không đổi.
- Chủ khác: vo (§5, phải xong trước). Không cần ssh hay màn khác cho phần Setup.
- Stack: không thêm gì (CSS mask, `:has`, data-URI SVG là CSS thuần).
- Cỡ phần Setup: **S + S** (thêm một S nếu Q-A4 chọn chỉnh được).

## 8. Câu hỏi mở thêm
- Q-A6 chữ, đề xuất theo mẫu các thẻ trước:
  - câu thẻ: «Obsidian autumn, falling leaves» (cùng khuôn «Obsidian rain, distant lightning»);
  - Falling leaves: «Leaves drift down and pile up along the bottom edge. Stops when Motion is Calm.»;
  - Leaf sweeper: «A sweeper clears the pile now and then. Stops when Motion is Calm.».
  - «Autumn — Falling leaves, a sweeper passes by» quá dài cho thẻ khoảng 147 px.
- Leaves tắt thì sweeper có khoá không? Đề xuất: khoá (§2). Nếu Authority muốn sweeper chạy độc lập thì bỏ điều kiện thứ hai.
- Có giữ `_themes()` theo thứ tự cố định không (§1)? Đề xuất: có, để danh sách của cầu và thẻ cùng thứ tự.
- AC-729: đồng ý miễn trừ `.st-themes` của Setup › Appearance?

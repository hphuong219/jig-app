# XÉT PRD sấm sét Frost — jig-svc-vo (2026-12-15)

Đọc: `prd.md`, `yeu-cau.md`. Mã đối chiếu ở nhánh `feat/frost-tuyet-set`, gồm cả thay đổi chưa commit «tuyết đè terminal SSH» (shell.html:55, frost.css:155). Chưa sửa mã.

## Tóm tắt
- Đồng ý cả 5 AC của vo (653, 655, 656, 657, 658). Có sửa câu chữ ở 653, 655, 657 (chi tiết bên dưới).
- Không chạm lõi, không cần stack mới, không cần jig-svc-ssh sửa mã. Phần của jig-svc-setup chỉ có AC-654.
- Tệp sẽ sửa: `ui/chung.js`, `ui/theme-dau.js`, `ui/jig.js`, `ui/theme/frost.css`, `shell.html` (đều thuộc vo). Test mới: `tests/khung_set.test.cjs`. `tests/**` nằm trong `ngoai` của chu.toml nên không cần thêm chủ.
- Thứ tự: **653 → (654 setup ‖ 655) → 656 → 657 → 658**.

## AC-653 — khoá `lightning` sống qua mọi lần lưu, phát trong `jig-theme` — đồng ý, sửa falsifier
- **Sửa:** falsifier đang ghi `gdSua({size:…})`, nhưng mã không có khoá `size`; cỡ chữ là `co`. Đổi thành: lưu `{lightning:true}`, rồi `gdLuu({co:110})` (cũng thử `gdLuu({snow:false})`), đọc lại `localStorage['jig-giao-dien']` mà thấy mất `lightning` thì sai.
- **Thêm vào nội dung:**
  - (a) `gdSua` chỉ nhận `lightning === true` là bật. Giá trị lạ hoặc thiếu khoá thì là `false`.
  - (b) Lớp html dạng dương `jig-set` chỉ có khi lightning bật. Đặt dương vì mặc định là tắt, ngược với `jig-tuyet-tat` của tuyết.
  - (c) Chuỗi `moi` trong theme-dau phải chứa lightning. Thiếu nó thì bật hay tắt Lightning không phát `jig-theme`, và shell không biết để gỡ.
  - (d) `JIG.setTheme` giữ nguyên khoá lightning và đưa nó vào detail.
- **Thêm falsifier:** bật Lightning mà không có sự kiện `jig-theme` với `detail.lightning === true`, hoặc html không có lớp `jig-set`.
- **Tệp:dòng:**
  - `ui/chung.js:162`: thêm `lightning:o.lightning===true` vào đối tượng mà `gdSua` trả về.
  - `ui/chung.js:155`: thêm `lightning:false` vào GD_MAC (không bắt buộc).
  - `ui/theme-dau.js:3`: sửa chú thích.
  - `ui/theme-dau.js:15`: thêm biến `set = g.lightning === true`.
  - `ui/theme-dau.js:16`: `toggle('jig-set', set)`.
  - `ui/theme-dau.js:21`: thêm `set` vào `moi`.
  - `ui/theme-dau.js:22`: thêm `lightning` vào detail.
  - `ui/jig.js:283`: thêm `lightning: g.lightning === true` vào detail của nhánh không có JIG_THEME.
- **Test:** `tests/khung_set.test.cjs`, ca «AC-653 gdSua giữ lightning…». Chạy chung.js và theme-dau.js (thay `__THEMES__`) trong `vm` với localStorage giả và CustomEvent, kiểm khoá được giữ, lớp html và detail. Không cần e2e.
- **Cỡ S.** Phải làm trước, vì AC-654 (setup) và AC-655 đều đọc khoá và lớp này.

## AC-655 — `.fr-set` hiện và gỡ lúc chạy — đồng ý, làm rõ
- **Làm rõ:**
  - «Cửa sổ khác» nghĩa là đổi ở một cửa sổ khác (vd Setup ở cửa sổ phụ), cửa sổ chính nhận qua `storage` → theme-dau `ap` → `jig-theme` → shell.
  - Chỉ shell ở cửa sổ chính có `.fr-set`. Cửa sổ tách `/ssh/tach`, trang mở riêng và cửa sổ phụ không có, vì chúng không có shell.
  - Phải ghi điều này vào AC để không ai đi đòi có sét trong cửa sổ tách.
- **Thêm falsifier:** sau khi gỡ, hẹn giờ vẫn còn. Kiểm bằng mock timers: số timer đang chờ phải bằng 0.
- **Tệp:dòng:**
  - `shell.html`, khối mới ngay sau khối tuyết (sau :378), làm theo khuôn `veTuyet` (:367-378) với điều kiện `frost ∧ html.jig-set ∧ ¬jig-calm ∧ ¬reduced-motion`.
  - Nghe ba nguồn: `jig-theme`, `matchMedia change`, `visibilitychange`.
  - Khi gỡ: `remove()` phần tử, `clearTimeout`, gán null. Khi tạo: chỉ tạo nếu đang null, nên không bao giờ có hai `.fr-set`.
  - Gắn `.fr-set` vào `#view`, `z-index:0`, dưới `section.man` (z 1, shell.html:53), cùng tầng với tuyết.
- **Test:** `tests/khung_set.test.cjs`, ca «AC-655 …». Lấy khối script của shell (cắt theo chú thích đầu khối, như cách khung_midnight cắt khối GD), chạy trên `tests/dom_gia.cjs` với `t.mock.timers`. Đổi lớp html rồi phát `jig-theme` cho từng trường hợp: tắt, Calm, Midnight, giảm chuyển động (matchMedia giả). Kiểm số `.fr-set` (0 hoặc 1) và số timer. Bật/tắt 10 lần thì vẫn tối đa một phần tử.
- **E2e:** Chromium headless trên .203, theo khuôn trong MEMORY: trang tĩnh ghép CSS cộng khối script, đổi localStorage ở một trang khác cùng origin để kiểm đường `storage`. Trên Mac thì dùng `tests/e2e_khung.cjs` với một cầu thử riêng (CONG ≥ 8571).
- **Cỡ M.** Chờ AC-653.

## AC-656 — an toàn ánh chớp — đồng ý, thêm cách đo
- **Thêm vào nội dung:**
  - Thời điểm ngẫu nhiên lấy qua một hàm có thể thay được, để test ép được cú sét. Đề xuất `window.jigSetThu()`: chỉ đánh một cú khi `.fr-set` đang có, không có thì không làm gì.
  - Một cú là một animation `frSet` dài ≤ 1000 ms, có ≤ 2 đỉnh opacity, đỉnh ≤ .12 trên lớp chớp.
  - `.fr-set` có `pointer-events:none` và `aria-hidden="true"`, không có `tabindex`, con SVG có `focusable="false"`.
  - Trang ẩn thì `clearTimeout`. Hiện lại thì hẹn lại 25–60 s, không đánh bù.
- **Thêm falsifier:** khoảng hẹn ra ngoài [25000, 60000] ms với `Math.random` = 0 và 0.999…
- **Tệp:dòng:**
  - `ui/theme/frost.css`, sau :156: luật `.fr-set` (absolute, inset 0, z 0, pointer-events none, mask giống tuyết) và `@keyframes frSet`.
  - Cũng thêm `html.jig-calm .fr-set, html:not([data-theme=frost]) .fr-set {display:none}` và `@media (prefers-reduced-motion: reduce) {.fr-set{display:none}}` để giữ hai lớp phòng thủ như tuyết.
  - Keyframe để ở ui/theme/frost.css, không ở ui/*.css cấp một, vì khung_midnight.test.cjs:226 quét ui/*.css cấp một và so với prototype.
- **Test:** `tests/khung_set.test.cjs`, ca «AC-656 …».
  - Đọc frost.css, tách `@keyframes frSet`: mọi `opacity ≤ .12`, đếm đỉnh ≤ 2, thời lượng animation ≤ 1s.
  - Chạy khối shell với mock timers: khoảng hẹn ở biên random, `visibilitychange` (hidden) thì còn 0 timer, thuộc tính a11y đúng.
- **E2e/ảnh:** Chromium headless gọi `jigSetThu()` và chụp 60 khung trong 1 s (rAF + `getComputedStyle(opacity)` của lớp chớp). Kiểm số lần đổi sáng ≤ 3 lần/giây và đỉnh ≤ .12. Thêm `elementFromPoint` ở giữa một nút lúc đang chớp: phải trả về nút, không trả `.fr-set`.
- **Cỡ S–M.** Chờ AC-655.

## AC-657 — SSH: không chớp ở vùng xterm — đồng ý, chọn cách đặt lớp
- **Hiện trạng:**
  - Trang màn trong #view có nền trong suốt ở Frost (frost.css:149, `html.jig-trong`).
  - Ở SSH, sidebar chỉ đục 80% (man/ssh/trang/sh.css:316). Nền terminal là `--bg` đục (frost.css:82).
  - Tuyết ở SSH được nâng lên z 2 nhờ luật `body[data-man=ssh] .fr-tuyet` (shell.html:55). Lớp sét **không được** trúng luật đó: dùng tên lớp riêng, không dùng chung bộ chọn.
- **Đề xuất cách đặt:** ở màn SSH thì ẩn hẳn lớp sét và không đánh cú nào.
  - CSS (khối Frost của shell.html, cạnh :55): `html[data-theme="frost"] body[data-man=ssh] .fr-set{display:none}`.
  - Script: lúc hẹn giờ tới mà `body.dataset.man === 'ssh'` thì bỏ cú đó và hẹn lại. Không cần nghe đổi màn.
  - Lý do không dựa vào «nằm dưới, terminal đục che»: lề quanh xterm, thanh tab và sidebar 80% vẫn để lộ chớp sát vùng terminal. Còn nếu sau này SSH làm terminal trong suốt thì chớp sẽ lọt vào xterm. Ẩn hẳn thì đúng chốt 2 mà không phụ thuộc mã SSH.
- **Cần jig-svc-ssh:** không phải sửa mã. Chỉ cần xác nhận nền xterm ở Frost vẫn đục, để ghi chú.
- **Sửa nội dung AC:** «màn SSH không có `.fr-set` hiển thị (display:none) và không có cú nào được đánh. Cửa sổ tách SSH không có lớp sét».
- **Falsifier:**
  - Ở SSH, `getComputedStyle(.fr-set).display ≠ none`.
  - `jigSetThu()` hoặc timer chạy trên SSH mà animation vẫn chạy.
  - Ảnh vùng xterm có khung khác nền khi ép một cú.
- **Test:** ca «AC-657 …» trong `tests/khung_set.test.cjs`: kiểm luật CSS và kiểm bỏ cú khi `data-man=ssh` (mock timers).
- **E2e:** Chromium headless đặt `data-man=ssh` với một khung đục giả ở vị trí xterm, ép cú sét, rồi so pixel vùng đó với ảnh trước cú sét: phải 0 px khác. Chạy thật trên Mac thì mở SSH, gọi `jigSetThu()`, rồi chụp.
- **Cỡ S.** Chờ AC-655 (dùng chung khối).

## AC-658 — Midnight 0 px — đồng ý
- Mọi luật mới đều nằm dưới `html[data-theme="frost"]`, hoặc trong khối Frost của shell. Script không tạo phần tử khi theme khác Frost, kể cả khi `lightning:true`.
- **Thêm falsifier:** Midnight với `lightning:true` mà có `.fr-set` hoặc có timer, hoặc phải sửa `tests/khung_midnight.test.cjs`.
- **Test:** ca «AC-658 …» trong `tests/khung_set.test.cjs`:
  - Midnight với `lightning:true` thì 0 phần tử, 0 timer.
  - Mọi bộ chọn có `fr-set` trong frost.css và shell.html đều gắn `[data-theme="frost"]` hoặc nằm trong luật ẩn.
  - `node --test tests/khung_midnight.test.cjs` xanh mà không cần sửa.
- **Ảnh:** Chromium headless trên .203, theo khuôn trong MEMORY: ghép CSS tĩnh rồi so `git show <gốc>:./x` với WT. Gốc là commit «tuyết đè terminal» của nhánh, không phải main, để không lẫn diff của tuyết. Chụp Midnight ở các màn khung với `lightning:true` và `false`. Tiêu chí: 0 px khác.
- **Cỡ S.** Làm cuối, sau 657.

## Gộp hoặc tách
- Đề xuất **gộp AC-656 và AC-657 vào cùng commit với AC-655**, vì cùng một khối shell và cùng luật frost.css. Vẫn giữ ba mã AC riêng, mỗi mã một ca test, để receipt và falsifier tách bạch. Nếu lead muốn mỗi AC một commit thì vẫn làm được theo thứ tự 655 → 656 → 657.
- AC-653 để riêng, làm sớm, để mở khoá cho AC-654 của setup.

## Câu hỏi cho Authority
1. **Q-S3:** giới hạn opacity đỉnh ≤ .12 chỉ áp cho lớp chớp nền, hay cả nét tia SVG? Đề xuất: lớp chớp ≤ .12, nét tia ≤ .35, mảnh 1.5 px. Nét tia là một vùng nhỏ, không phải flash diện rộng theo WCAG 2.3.1.
2. **Q-S4:** ở màn SSH, ẩn hẳn sét (đề xuất ở trên) hay vẫn cho sét ở vùng ngoài terminal (sidebar, thanh tab)? Ẩn hẳn đơn giản hơn và chắc chắn đúng chốt 2.
3. **Q-S2:** đồng ý giữ trạng thái bật khi đổi Midnight → Frost. Mã đã như vậy sẵn vì khoá được giữ độc lập với theme.

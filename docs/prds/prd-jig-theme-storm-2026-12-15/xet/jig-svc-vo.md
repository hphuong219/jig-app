# XÉT PRD theme Storm (vòng 2) — jig-svc-vo (2026-12-15)

Đọc: `prd.md`, `yeu-cau.md`, `xet/vong1/jig-svc-vo.md`. Mã đối chiếu ở nhánh `feat/frost-tuyet-set`, gồm cả phần tuyết chưa commit (shell.html:55, frost.css:155). Chưa sửa mã.

## Tóm tắt
- **Q-S9 / D-S13, đề xuất phương án 1 (theme phái sinh):** lưu `ten_theme:'storm'`; ở `<html>` đặt `data-theme="frost"` cộng `data-troi="storm"`. Màn nào cũng thừa hưởng 507 bộ chọn Frost mà không phải sửa một dòng nào. Không chạm lõi, không chạm các màn cho/jenkins/git/argo/secret/api/ssh. Chỉ Setup phải làm phần của Setup (vốn đã có AC-655).
- Đồng ý cả 7 AC của vo. Sửa câu chữ ở 653, 654, 657 và 660 (chi tiết bên dưới).
- Thứ tự: **653 → (655 setup ‖ 654) → 656 → 657 → 658 → 659 → 660**. Nên gộp 657, 658 và 659 vào cùng một commit (cùng một khối shell), mỗi mã vẫn có ca test riêng.
- Cỡ phần vo: tổng **L**. Gồm 653 M, 654 S, 656 M, 657 M, 658 S, 659 S, 660 S.
- Không cần thêm stack: chỉ CSS, SVG nội tuyến, JS thuần, CSP giữ nguyên.

## Q-S9 — Đếm chỗ dùng `frost` làm điều kiện (man/**, ui/**, shell.html, trừ tests và .md)

**CSS** có `[data-theme="frost"]`: 507 lần, nằm trong 12 tệp.

| Tệp | Số lần | Chủ |
|---|---|---|
| ui/ui.css | 123 | vo |
| man/jenkins/trang/jenkins.css | 69 | jenkins |
| man/argo/trang/argo.css | 48 | argo |
| man/setup/trang/setup.css | 45 | setup |
| man/api/trang/api.css | 45 | api |
| man/ssh/trang/sh.css | 39 | ssh |
| man/cho/trang/cho.css | 38 | cho |
| man/secret/trang/sm.css | 35 | secret |
| man/git/trang/git.css | 35 | git |
| shell.html | 14 | vo |
| ui/theme/frost.css | 10 | vo |
| man/ssh/trang/tach/tach.css | 6 | ssh |

**JS/Python** so sánh với `'frost'`: 5 tệp.
- `ui/jig.js:111`: `laFrost`, dùng cho brandTheo/FROST_ICO và stepper.
- `man/jenkins/trang/jenkins.js:80`: `frost()`, dùng ở :73, :90, :1024.
- `man/argo/trang/argo.js:692`: `envDot`.
- `man/setup/trang/setup.js`:
  - :372 `THEME_CARD`;
  - :375 thứ tự thẻ;
  - :381 và :403 là snowRow, khoá khi `themeNow() !== 'frost'`;
  - :386 `themeVars` tìm luật `html[data-theme="<id>"]`.
- `man/setup/cau/midnight.py:727`: `THEME_TEN`.

**Danh sách theme** (không cần sửa): `cau/pages.py:13-17` lấy `THEME_IDS` từ tên các tệp `ui/theme/*.css` rồi đưa vào `__THEMES__` của theme-dau. `midnight.py:730-736` (`_themes`) cũng liệt kê theo cách đó. Vì vậy chỉ cần thêm tệp `ui/theme/storm.css` (chủ vo) là `storm` vào `JIG_THEME.ds`, vào `gdSua` và có thẻ ở Setup. `cau/pages.py` và `cau/server.py` thuộc **jig-svc-loi**, và không phải động tới.

### So sánh phương án

| | (1) `data-theme="frost"` + `data-troi="storm"` | (2) `data-theme="storm"` + `:is([data-theme=frost],[data-theme=storm])` | (3) cầu viết lại bộ chọn lúc phục vụ |
|---|---|---|---|
| Sửa CSS màn | 0 | 507 bộ chọn, 12 tệp, 8 chủ (vo, jenkins, argo, setup, api, ssh, cho, secret, git) | 0 |
| Sửa JS | 0 (laFrost, jenkins `frost()`, argo `envDot` tự đúng) | 4 chỗ (jig.js, jenkins.js, argo.js, setup.js) | 4 chỗ |
| Lõi | không | không | **có** (cau/pages.py + mọi `man/*/cau` ghép CSS riêng) |
| Luật Frost viết sau này | tự áp cho Storm | mỗi luật mới phải nhớ ghi `:is(...)`. Quên là Storm lệch, và không test nào bắt được nếu không thêm kiểm | tự áp, nhưng là phép thuật ẩn trong cầu |
| Frost/Midnight 0 px | dễ: Frost không có `data-troi` | rủi ro: 507 lần sửa tay | rủi ro thấp, nhưng phải chạm lõi |
| Storm có màu riêng về sau | được: `html[data-troi="storm"]{--x:…}` (độ ưu tiên cao hơn) | được | được |

**Chọn (1).** Hệ quả cần ghi vào PRD (D-S13):
- `data-theme` là **bảng màu gốc**, `ten_theme` là **tên theme người dùng chọn**.
- Ở Storm, mọi mã đọc `dataset.theme` đều thấy `'frost'`. Đúng ý D-S1: icon nét, stepper, `envDot` và xterm (`--tm-*`) đều như Frost.
- Cửa sổ tách `/ssh/tach`, cửa sổ phụ và trang 1.22 cũng thành Frost, vì tất cả đi qua theme-dau. Mưa và sét chỉ có ở shell (D-S11).

### Hiện thực (1), toàn bộ trong phần vo
- `ui/theme-dau.js`:
  - :9 thêm `GOC = { storm: 'frost' }`. Danh sách cố định ở đây, không đọc từ CSS, để khỏi chạm `cau/pages.py`.
  - :15 `t = id(g.ten_theme)`, `goc = GOC[t] || t`.
  - :17-19 so `doi` theo `goc` (đổi màu mượt chỉ khi bảng màu đổi; Frost ↔ Storm chỉ đổi trang trí).
  - Đặt hoặc gỡ `data-troi` (`t !== goc ? t : bỏ thuộc tính`).
  - :21 chuỗi `moi` gồm `t|snow|rain|lightning|set_min|set_max|motion`.
  - :22 detail `{ theme: t, goc, snow, rain, lightning, set_min, set_max, motion, doi }`.
  - :40 `JIG_THEME = { ds, doc, ap, goc(id) }`.
- `ui/jig.js:283`: nhánh dự phòng (khung không có JIG_THEME) phải đặt `data-theme` theo gốc và `data-troi`, không đặt thẳng `id`. Chỉ cần gọi chung một hàm `JIG_THEME.goc` nếu có.
- `ui/theme/storm.css` (mới):
  - **không** có khối token. Chỉ có token trang trí `--st-*` (màu vạch mưa, màu tia, màu chớp) trong `html[data-theme="frost"][data-troi="storm"]{…}`. Mã màu thô chỉ được phép ở ui/theme (tests/kiem_mau.py); regex `html\[data-theme="[\w-]+"\]` của kiem_mau.py:46 vẫn khớp.
  - Luật mưa và sét trong `@layer theme`, keyframe `stMua` và `stSet` (để ở ui/theme, không ở ui/*.css cấp một, vì khung_midnight quét chỗ đó).
  - Phòng thủ: `html[data-troi="storm"] .fr-tuyet{display:none}`. Để luật này ở storm.css thay vì frost.css, để frost.css không đổi.
- `shell.html:371` (veTuyet): thêm `&& !h.dataset.troi`. Storm không có tuyết dù `snow` đang bật.
- `ui/README.md:112-116`: thêm mục «theme phái sinh» (`GOC`, `data-troi`, không có khối token, ui_kiem không kiểm khoá), cùng detail mới.
- **tests/ui_kiem.py**: chỉ kiểm midnight và frost theo tên (:125, :155-162), nên storm.css không làm đỏ. tests/khung_midnight.test.cjs:328 và :434 thay `__THEMES__` bằng `['midnight','frost']`, nên `GOC` không ảnh hưởng. Ca ở :236 chỉ đọc `--ease`/`--d-*` (storm.css không khai). Vì vậy **không phải sửa khung_midnight** (chặt hơn AC-660 đang cho phép).

### Setup cần làm (thuộc AC-655, jig-svc-setup)
- `setup.js:386` `themeVars(id)`: tìm theo `JIG_THEME.goc?.(id) || id`. Thiếu bước này thì thẻ Storm xem trước trống, vì không có luật `html[data-theme="storm"]`.
- `setup.js:372` và `midnight.py:727`: thêm tên và câu cho Storm (Q-S8).
- snowRow (:381, :403) giữ nguyên, Storm tự khoá «Frost theme only». Hàng Rain và Lightning khoá khi `themeNow() !== 'storm'`.
- Ghi qua `lookSet`. `gdSua` của vo giữ khoá.

## AC-653 — nền tảng — đồng ý, sửa nội dung
- **Thêm vào nội dung:**
  - (a) Phương án D-S13 ở trên: `data-theme` gốc + `data-troi`.
  - (b) `gdSua` (ui/chung.js:162):
    - `rain: o.rain !== false`;
    - `lightning: o.lightning === true`;
    - `set_min` và `set_max` là số nguyên, kẹp 5–600, mặc định 25/60, min > max thì đổi chỗ. Kẹp ở đây để localStorage do tay sửa cũng bị kẹp, khớp falsifier của AC-658.
  - (c) GD_MAC (:155) không cần đổi.
- **Sửa falsifier:**
  - Mã không có `gdSua({co:…})` như một lệnh ghi. Đúng là: lưu `{lightning:true,rain:false,set_min:7}`, rồi `gdLuu({co:110})`, đọc lại thấy mất khoá nào thì sai.
  - Chọn storm, tải lại, mà `ten_theme` về midnight hoặc `data-theme` khác `frost` thì sai.
  - Chọn storm mà `html` không có `data-troi="storm"` thì sai. Chọn frost hoặc midnight mà vẫn còn `data-troi` thì sai.
  - Đổi rain, lightning hoặc set_min ở cửa sổ khác (`storage`) mà không phát `jig-theme` thì sai.
- **Tệp:dòng:** `ui/chung.js:158-162`, `ui/theme-dau.js:3-7,9,15-23,40`, `ui/jig.js:270-283`, `ui/theme/storm.css` (mới, mới có khung), `shell.html:371`, `ui/README.md:112-116`.
- **Test** (`tests/khung_storm.test.cjs`):
  - «AC-653 gdSua giữ rain/lightning/set_min/set_max, kẹp và đổi chỗ»;
  - «AC-653 theme-dau: storm → data-theme frost + data-troi, frost/midnight không data-troi, đổi rain phát jig-theme, Frost↔Storm không bật jig-doi-theme»;
  - «AC-653 setTheme storm ở khung không có JIG_THEME».
  
  Dùng vm với `__THEMES__ = ['midnight','frost','storm']`.
- **Cỡ M.** Làm đầu tiên, vì AC-655 của Setup và mọi AC khác chờ nó.

## AC-654 — mọi màn như Frost — đồng ý, sửa falsifier
- Với phương án 1, AC này gần như không tốn mã: chỉ kiểm.
- **Thêm falsifier:**
  - Ở Storm, một màn có `getComputedStyle(html).getPropertyValue('--bg')` khác Frost (đo ở shell và ở iframe của từng màn).
  - Rail ở Storm vẽ logo hãng thay vì icon nét (brandTheo).
  - `/ssh/tach` ở Storm không phải bảng màu Frost.
- **Test:** «AC-654 storm dùng token frost» trong khung_storm (vm + DOM giả: sau `ap({ten_theme:'storm'})` thì `dataset.theme === 'frost'`, và laFrost của jig.js trả true).
- **Ảnh:** Chromium headless trên .203 (khuôn trong MEMORY). Chụp từng màn ở Frost và Storm với rain/lightning tắt (rain=false). Tiêu chí: 0 px khác. Kiểm này chặt hơn «chỉ khác lớp mưa/sét».
- **Cỡ S.** Chờ 653. Không cần chủ màn khác.

## AC-656 — mưa — đồng ý
- **Tệp:dòng:**
  - shell.html, khối mới sau veTuyet (:365-378), cùng khuôn: `div.st-mua` vào `#view`, `aria-hidden`, có ba `<i class="xa|giua|gan">`.
  - Điều kiện: `dataset.troi === 'storm' ∧ rain ∧ ¬jig-calm ∧ ¬reduced-motion`.
  - Nghe `jig-theme` và `matchMedia change`.
  - storm.css: `.st-mua` (absolute, inset 0, z 0, pointer-events none, cùng mask với tuyết), vạch là `box-shadow` trên phần tử 1×Npx xoay ~12°, `@keyframes stMua` chỉ dùng transform.
  - Luật ẩn phòng thủ: Calm, không có `data-troi`, reduced-motion.
  - Lớp html cho rain tắt: thêm `jig-mua-tat` (theme-dau :16), theo khuôn `jig-tuyet-tat`.
- **Thêm falsifier:**
  - Bật/tắt 10 lần mà có hơn một `.st-mua`.
  - Có `.st-mua` khi theme là Frost và `snow:true`.
  - `elementFromPoint` giữa một nút trả về `.st-mua`.
- **Test:** «AC-656 …» trong khung_storm. Cắt khối script của shell theo chú thích đầu khối, chạy trên tests/dom_gia.cjs, đếm phần tử ở từng trường hợp.
- **Ảnh/e2e:** Chromium headless trên .203, chụp 3 theme × Full/Calm. Đo `elementFromPoint`.
- **Cỡ M.** Chờ 653.

## AC-657 — sét hiện/gỡ — đồng ý, sửa câu
- **Tên lớp:** `.st-set`. Không dùng chung bộ chọn với `.fr-tuyet`, vì shell.html:55 nâng tuyết lên z 2 ở SSH.
- **Sửa câu:** «không có ở `/ssh/tach`, cửa sổ phụ, trang mở riêng»: chỉ shell ở cửa sổ chính có lớp sét.
- **Tệp:dòng:** shell.html, khối sét ngay sau khối mưa. Điều kiện `troi === 'storm' ∧ html.jig-set ∧ ¬jig-calm ∧ ¬reduced-motion`. Nghe `jig-theme`, `matchMedia change`, `visibilitychange`. Khi gỡ: `remove` + `clearTimeout` + gán null. theme-dau :16 thêm lớp `jig-set` (dương).
- **Thêm falsifier:**
  - Sau khi gỡ mà số timer đang chờ khác 0 (mock timers).
  - Đổi `set_max` từ 600 xuống 6 mà cú kế vẫn theo hẹn cũ: phải hẹn lại khi `jig-theme` mang set_* mới (D-S5).
- **Test:** «AC-657 …» trong khung_storm, DOM giả với `t.mock.timers`.
- **Cỡ M.** Chờ 656 (dùng chung khung khối).

## AC-658 — sét an toàn — đồng ý
- Khoảng hẹn = `set_min + random·(set_max − set_min)` giây, lấy từ `gdSua` đã kẹp.
- Một cú là animation `stSet` dài ≤ 1000 ms, ≤ 2 đỉnh. Lớp chớp có opacity ≤ .12. Tia là `<svg focusable="false">` với `stroke-opacity ≤ .35`, nét 1.5 px, vị trí ngẫu nhiên.
- Trang ẩn thì `clearTimeout`. Hiện lại thì hẹn lại, không đánh bù.
- Hook `window.jigSetThu()`: chỉ đánh khi `.st-set` đang có.
- **Thêm falsifier:** với `Math.random` = 0 và 0.9999, khoảng hẹn ra ngoài `[min, max]·1000`.
- **Test:** «AC-658 …»:
  - tách `@keyframes stSet` trong storm.css: mọi opacity ≤ .12 hoặc .35, đếm đỉnh ≤ 2, `animation-duration ≤ 1s`;
  - mock timers: kẹp `set_min:1` → 5 s;
  - a11y: `aria-hidden`, không `tabindex`, `pointer-events:none`.
- **E2e:** Chromium headless gọi `jigSetThu()`, đo opacity theo rAF trong 1 s (≤ 3 lần đổi sáng), kèm `elementFromPoint`.
- **Cỡ S.**

## AC-659 — SSH không có sét — đồng ý
- **Tệp:dòng:**
  - shell.html, khối Frost cạnh :55: `html[data-troi="storm"] body[data-man=ssh] .st-set{display:none}`.
  - Script: tới hạn mà `body.dataset.man === 'ssh'` thì bỏ cú và hẹn lại. `jigSetThu()` ở SSH không làm gì.
- **Test:** «AC-659 luật ẩn SSH + bỏ cú» trong khung_storm. Đột biến «gỡ luật ẩn» và «gỡ nhánh bỏ cú» thì mỗi đột biến làm đỏ một ca.
- **E2e:** Chromium headless đặt `data-man=ssh`, ép cú, chụp CDP vùng `.sh-xts` và Explorer: 0 px khác. Chạy thật trên Mac thì mở SSH và gọi `jigSetThu()`.
- **Cỡ S.** Không cần jig-svc-ssh sửa mã.

## AC-660 — Midnight và Frost 0 px — đồng ý, siết lại
- **Sửa:** «khung_midnight **không đổi**». Với phương án 1 thì không cần đổi dòng nào (xem Q-S9). frost.css cũng không đổi, so với mốc tuyết.
- **Thêm falsifier:**
  - Frost với `rain:true,lightning:true` mà có `.st-mua`, `.st-set`, timer, hoặc `data-troi`.
  - `git diff <mốc> -- ui/theme/frost.css tests/khung_midnight.test.cjs` khác rỗng.
- **Test:** «AC-660 frost/midnight không có lớp storm». Chạy `node --test tests/khung_midnight.test.cjs` và `python3 tests/ui_kiem.py` mà không phải sửa.
- **Ảnh:** mốc là commit «tuyết đè terminal» của nhánh (chưa commit; lead cần cho commit trước để có mốc). Chụp mọi màn × Midnight/Frost: 0 px khác.
- **Cỡ S.** Làm cuối.

## Q-S10 — mưa ở SSH
- Đồng ý với lead: **không vẽ mưa đè terminal.**
- Cách rẻ nhất là *không* nâng `.st-mua` ở SSH (không có luật kiểu shell.html:55). Mưa vẫn ở z 0 dưới iframe, và nền xterm đục (`.sh-xts{background:var(--tm-background)}`, sh.css:242) che kín.
- Nhưng sidebar SSH chỉ đục 80% (sh.css:316) và lề thanh tab để lộ vạch mưa chuyển động sát terminal. Vì vậy đề xuất **ẩn hẳn mưa ở SSH** (`body[data-man=ssh] .st-mua{display:none}`), giống sét. Đơn giản, không phụ thuộc mã SSH, và tiết kiệm GPU khi mở terminal cả ngày.
- **Falsifier:** ở SSH, `.st-mua` có `display ≠ none`, hoặc ảnh vùng `.sh-xts` qua 2 khung cách 500 ms khác nhau.
- Nếu Authority muốn mưa thấy được ngoài terminal ở SSH thì chọn z 0 (không ẩn), và ssh xác nhận nền xterm ở Storm vẫn đục.

## Q-S11 — mật độ mưa
- **Đề xuất:**
  - 3 lớp: xa, giữa, gần;
  - 24 + 20 + 12 = 56 vạch;
  - dài 10/14/20 px, rộng 1 px;
  - opacity .12/.18/.25;
  - chu kỳ 1.6/1.1/0.8 s, xiên ~12°;
  - mỗi vạch hai bản `box-shadow` cách 100vh như tuyết;
  - dùng chung mask mờ trên/dưới của tuyết.
- Mưa nhanh hơn tuyết khoảng 10 lần nên dễ phân tâm hơn. Đề xuất chốt bằng ảnh và video 5 s ở QA, và cho phép giảm xuống ~40 nếu thấy rối.
- Đáp ứng WCAG 2.2.2 (chuyển động > 5 s có cách dừng): công tắc Rain và Calm.

## Chạm lõi, stack, chủ khác
- **Lõi (jig-svc-loi):** không. `cau/pages.py` tự nhận storm.css.
- **Stack:** không.
- **Setup (jig-svc-setup):** AC-655, kèm thêm `themeVars` theo gốc (setup.js:386) và `THEME_TEN` (midnight.py:727).
- **SSH (jig-svc-ssh):** không sửa mã. Chỉ xác nhận nền xterm và Explorer ở Storm (= Frost) đục.
- **Các màn khác:** không.
- **Lead:** `tests/khung_storm.test.cjs` đang báo MỒ CÔI theo `chu.py ai`. Cần thêm vào scope đơn vị hoặc chu.toml. Cũng cần commit phần tuyết trước để có mốc ảnh cho AC-660.

# Đối chiếu PHẦN CHUNG: zip vs Jig Frost (XÉT, jig-svc-vo + jig-svc-loi, 2026-12-14)

Lời người dùng: «đối chiếu lại tất cả các màn với ui đã dựng trong zip và sửa cho giống về UI». Áp cho **Frost**. Midnight không đổi.
Phạm vi tệp này: thứ lặp lại ở nhiều màn. Gồm shell (rail, topbar, vùng nội dung), `ui/ui.css`, `ui/theme/frost.css`, font. Phần riêng của từng màn nằm ở tệp đối chiếu của màn đó.
Chỉ chẩn đoán, chưa sửa mã.

## 0. Cách đo

- **Zip.** Mở `design/Jenkins.html` và `design/Waiting_on_me.html` bằng Chromium 1259 headless, khung 1440×900, Tailwind CDN và Google Fonts đều tải được. Lấy `getComputedStyle` và `getBoundingClientRect`. Kết quả thô ở `scratchpad/doi-chieu-vo/zip-do.json`.
  - Cấu hình Tailwind của zip: `rounded-sm` 6, `DEFAULT` 10, `md` **12**, `lg` **16**, `xl` **24**, `full`; `gutter-xs/sm/md/lg/xl` = 4/8/16/24/32, `section` 48.
- **Jig Frost.** Dùng mock `mock-w2` ở cổng 8381, `jig-giao-dien.ten_theme = frost`, rồi nạp lại shell. Kết quả ở `scratchpad/doi-chieu-vo/jig-do.json` và `jig-shell.json`; ảnh mới ở `scratchpad/doi-chieu-vo/jig-frost-jenkins.png`. Mock đã dừng.
- **Ảnh cũ đã lỗi thời.** `doi-chieu/jig/frost-*.png` chụp trước bản sửa `FROST_ICO`, nên rail còn logo màu. Bản đo hiện tại đã có icon nét đơn sắc.
- **Ảnh chụp trên Linux nặng hơn trên Mac.** `--font` là `"Inter", system-ui, …`. Inter không được đóng kèm, nên trên Mac chữ ra SF Pro. Trên Linux chữ ra DejaVu, font này chỉ có 400 và 700, nên weight 600 hiện thành Bold. Vì vậy chữ trong ảnh Linux trông đậm hơn trên Mac. Phần đậm/nhạt nên duyệt lại trên Mac.

## 1. Ràng buộc quyết định cách sửa (đọc trước bảng)

1. **CSS phần chung Frost viết ở đâu.** Viết cuối `@layer ui` của `ui/ui.css`, selector `html[data-theme="frost"] …`, như khối F-V4 đang có (ui.css:254-264).
   - Midnight không đổi. Phép đo 1:1 (`tests/proto`) chạy trên Midnight nên không bị ảnh hưởng.
   - CSS màn (`@layer man`) luôn thắng phần chung. Màn nào tự đặt cỡ hoặc bo (vd `jenkins.css` đặt hàng 12 px, `.jk-stat`) thì chủ màn phải đè tiếp.
2. **Luật không có `@layer` luôn thắng luật có `@layer`, bất kể độ ưu tiên.**
   - `shell.html:17` viết `a{color:var(--accent-ink)}` không layer, nên đè `.rail-item{color:var(--ink-2)}` (ui.css:34). Hệ quả xem K6.
   - Muốn đổi màu chữ rail thì luật Frost phải viết ở `<style>` của `shell.html` (không layer).
3. **Token không phải màu không khai được trong `frost.css`.**
   - Test F-V1 (`tests/ui_kiem.py:153-157`) đòi `frost.css` có đúng bộ khoá màu, nên khai `--fs-*`, `--r-*`, `--h-*`, `--rail-w`, `--font` ở đây thì test đỏ.
   - Test bỏ qua khoá `--fr-*`, nên được thêm token hình học mang tiền tố `--fr-` (vd `--fr-r-card: 24px`).
   - Đè thẳng `--fs-*` cho cả theme cần sửa F-V1 và hợp đồng ở `ui/README.md` «Theme». Đó là quyết định của Authority (câu Q2).
4. **Không mã màu thô ngoài `ui/theme/`** (`tests/kiem_mau.py`). Màu mới của zip phải thành token `--fr-*` trong `frost.css`, gồm:
   - `#102A22` (nền ok), `#2D161A` (nền lỗi), `#2E2B4A` (viền glow-violet);
   - nền header `rgba(19,19,22,.8)`;
   - nền ô nhập tối nhất `#09090B`.
5. **Không SVG tay, không `data:image/svg`** (`tests/kiem_icon.py`). Vì vậy rim tuyết và vân băng không chép nguyên path của zip được (xem G11).
6. **Đổi cỡ thì bố cục nhảy khi đổi theme.** Chuyển mượt D-F7 chỉ áp cho màu. Mọi dòng đổi cỡ, đệm hay bo sẽ làm bố cục nhảy một bước lúc đổi Midnight ↔ Frost.

## 2. Font (đổi stack, cần Authority; D-F5 hiện chọn font hệ thống)

| | Zip | Jig Frost hiện |
|---|---|---|
| Tiêu đề (h1, h2, số KPI, ô workspace) | **Red Hat Display** 600 (700 chỉ ở display-lg, không dùng) | `--font` = Inter → SF Pro trên Mac, 600 |
| Thân, nhãn | **Instrument Sans** 400 (body-md 14/20 ls .1), 500 (label-lg 14/20, label-sm 12/16 ls .2) | Như trên, 400/500/600, cỡ 11.5–13.5 |
| Mã, kbd | **Source Code Pro** 400 (code-md 13/20) | `--mono` = JetBrains Mono (không đóng kèm) → SF Mono/Menlo |
| Icon | Material Symbols Outlined | Bộ icon prototype. Không đổi, vì `kiem_icon` chỉ nhận bộ này (C) |

**CSP hiện có `font-src data:`** (`cau/server.py:38`).
- Vì vậy đường (a) dưới đây không phải đổi CSP. Bản XÉT trước (`xet/vo-loi.md` §1.5) ghi `font-src` bị chặn hết: chỉ đúng với font tải từ URL.

**Cỡ tệp đo ngày 2026-12-14.** Woff2 biến thiên (variable) của Google Fonts, chỉ lấy dải weight zip dùng:

| Font | latin | latin-ext | vietnamese |
|---|---|---|---|
| Red Hat Display | 30,7 KB | 14,1 KB | không có subset |
| Instrument Sans | 29,9 KB | 11,1 KB | không có subset |
| Source Code Pro | 22,0 KB | 33,6 KB | 8,2 KB |

- Cộng lại: chỉ latin ≈ 82 KB; latin + latin-ext + vietnamese ≈ 150 KB.
- Nhúng base64 thì to thêm khoảng 34 %.

**Giấy phép.** Cả ba đều SIL OFL 1.1: Red Hat (RedHatOfficial/RedHatFont), Instrument (Instrument/instrument-sans), Adobe (adobe-fonts/source-code-pro). Phải vendor kèm `OFL.txt`. Lấy từ bản phát hành upstream, không lấy từ CSS của Google.

**Hai đường, nếu Authority đồng ý đổi stack:**
- **(a) Nhúng `data:`**: `@font-face` với `src:url(data:font/woff2;base64,…)` trong một tệp CSS font Frost mà cầu ghép vào `__MIDNIGHT__`, `__UI__` và shell.
  - Không đổi CSP.
  - Mọi trang và mọi iframe (shell + 8 màn + trang 1.22 + `/ssh/tach`) nặng thêm 110–200 KB nội tuyến. Cầu gửi `no-store` nên trang nào cũng mang lại phần này. Khi chạy trên loopback thì cái giá này nhỏ, nhưng mỗi lần parse vẫn tốn.
  - Phải sửa `cau/pages.py`: lõi, cỡ S.
- **(b) Route `/ui/font/*.woff2` và `font-src 'self'`.** Nên chọn đường này.
  - Sửa `cau/server.py:38` (CSP) và thêm route phục vụ tĩnh. Nên có `Cache-Control` riêng cho font vì `_send` đang đặt `no-store` cho mọi thứ.
  - Thêm dòng chép `ui/font/` vào `build-app.sh` (trí nhớ lõi: thiếu tệp thì cầu không lên).
  - Thêm dòng «Font» vào `docs/stack.md`.
  - Cỡ M. Chạm lõi (jig-svc-loi) và vỏ (`ui/theme`, `ui/ui.css`).

**Áp dụng.** Chỉ dưới Frost, trong khối frost của `ui.css`:
- `html[data-theme="frost"] body{font-family:"Instrument Sans",var(--font)}`;
- h1/h2/h3 cùng số KPI dùng `"Red Hat Display"`;
- `code,.mono,kbd` dùng `"Source Code Pro"`.

**Rủi ro:**
- Red Hat Display và Instrument Sans **không có subset tiếng Việt**. Chữ có dấu thuộc khối U+1EA0–1EF9 (ạ, ả, ế, ữ…) trong tên người, commit hay ghi chú sẽ rơi về font hệ thống ngay giữa chữ, nhìn thấy lẫn font.
- Chữ chảy lại (reflow) khi đổi theme.
- Cần đo lại mọi màn ở Frost vì độ rộng chữ khác.

**Không đổi stack thì:** giữ system-ui. Áp cỡ và weight theo zip (F2, F3) đã lấy lại phần lớn cảm giác. Chỉ mất nét riêng của Red Hat Display ở tiêu đề.

## 3. Bảng khác biệt chung

Loại:
- **A**: chỉ CSS dưới `html[data-theme="frost"]` hoặc token `--fr-*`. Không đổi DOM, Midnight không đổi.
- **B**: đổi DOM hoặc markup chung.
- **C**: khác nội dung hoặc tính năng, không chép.
- **Đ**: đổi stack.

Số đo dạng `cao/đệm/bo/cỡ chữ/weight`. Màu viết theo token zip (#hex).

### 3.1 Chữ

| # | Thành phần | Zip (số đo) | Jig Frost hiện (số đo) | Cách sửa | Loại |
|---|---|---|---|---|---|
| F1 | Họ font | Red Hat Display / Instrument Sans / Source Code Pro | Inter→system-ui / JetBrains Mono→ui-monospace | §2 | **Đ** |
| F2 | Thang cỡ chữ | label-sm 12/16, body-md 14/20, label-lg 14/20, title-lg 20/28, headline-md 24/32, code 13/20; cỡ thân của trang 14 | `--fs-xs` 11.5, `sm` 12.5, `md` 13.5, `lg` 15, `xl` 18, `2xl` 22; line-height 1.5 | (a) Đè từng thành phần ở các dòng bên dưới. Nên chọn cách này. (b) Đè `--fs-*` cho cả theme (12/13/14/16/20/24): cần sửa F-V1 và README (§1.3, câu Q2) | A |
| F3 | Weight | Tiêu đề 600, nhãn 500, thân 400. Không có 700 ở nhãn, badge, seg, crumb | crumb `<b>` 600, `.seg button` 600, `.badge` 600, `.row.head` 600, số `.jk-stat b` 700, `.rail-item .count` 700, `.rail-ws` 700 | Dưới Frost: 600→500 ở seg, badge, row.head, crumb; 700→600 ở số KPI, count, ô workspace | A |

### 3.2 Khung: cột nội dung, rail, topbar

| # | Thành phần | Zip | Jig Frost hiện | Cách sửa | Loại |
|---|---|---|---|---|---|
| K1 | Cột nội dung | `main`: `max-w-6xl` (1152, kể cả đệm 32 bốn phía) `w-full`, **canh trái** (không `mx-auto`). Ở 1440 px, nội dung chạy từ x=112 tới x=1200 (rộng 1088). Khối cách nhau 24 (flex gap). Cùng khuôn ở 7 màn; SSH không có `main` | `.view` (ui.css:47) rộng hết khung, đệm 20/24/32. Nội dung chạy từ x=96 tới x=1416 (rộng 1320) | `html[data-theme="frost"] body>.view:not(.full){padding:32px max(32px,calc(100% - 1120px)) 32px 32px}`. Không đổi DOM, thanh cuộn vẫn ở mép phải. Muốn canh giữa thì dùng `padding-inline:max(32px,calc((100% - 1088px)/2))` (câu Q3). SSH (`.view.full`) không áp | A |
| K3 | Rail rộng | 80 (`w-20`), đệm dọc 16, đệm ngang 8 | 72 (`--rail-w`), đệm dọc 12 | Viết trong `<style>` của `shell.html`: `html[data-theme="frost"]:not(.rail-icon){--rail-w:80px}`. Biến thể `rail-icon` 58 giữ nguyên | A |
| K4 | Mục rail | Cỡ 64×56. Đệm 8 dọc. Icon cách nhãn 4, mục cách mục 4. Bo 12. Icon 20. Nhãn 12/16 500 ls .2 | 60×54, gap 3, bo 12, icon 22, nhãn 10.5/15.75 500, mục cách mục 4 | Dưới Frost: `.rail-item{width:64px;min-height:56px;gap:4px;font-size:12px;letter-spacing:.2px}`, `.ico` 20 px | A |
| K5 | Mục rail đang chọn | Nền #27282E, viền 1 px #27282E, chữ #F4F4F5. **Không có vạch trái** | Nền #27282E, cộng `::before` vạch 3 px `--accent-grad` và `--glow` (ui.css:37) | `html[data-theme="frost"] .rail-item.on::before{display:none}` | A |
| K6 | Màu chữ rail | Mục thường #A1A1AA. Rê chuột: chữ #F4F4F5, nền #1E1F23. Mục chọn #F4F4F5 | **Mọi mục đều #D4D4D8** (`--accent-ink`). Lý do: `a{}` không layer ở shell.html:17 thắng `.rail-item` ở ui.css:34. Hệ quả: không phân biệt được mục chọn với mục thường qua màu chữ | `<style>` của shell (không layer): `html[data-theme="frost"] .rail-item{color:var(--ink-2)}` và `…:hover,…on{color:var(--ink)}`. Midnight cũng dính, xem §6 | A |
| K7 | Ô workspace | 40×40, bo 12, nền #FFF, chữ #09090B, Red Hat 20/28 600; cách nav 16 | 44×44, bo 12, nền `--ws` (theo workspace), 15/700, `shadow-1`, mb 8 | Cỡ 40, chữ 20/600, mb 16. Màu theo workspace giữ (C1) | A |
| K8 | Số đếm Waiting | Pill cao 16, đệm ngang 6, nền #FFF, 12/16 500, top 4 right 6 | Cao 16, min-width 16, đệm ngang 4, 10/700, top 4 right 8 | Dưới Frost: 12/500, đệm 0 6px, right 6 | A |
| K10 | Topbar | Cao 48, đệm ngang 24, nền rgba(19,19,22,.8), blur 12, viền dưới #27282E | Cao 48, đệm ngang 20, nền `--glass` #131316D9 (.85), blur 12 | `padding:0 24px`; nền dùng token mới `--fr-header-bg:#131316CC` | A |
| K11 | Crumb | Gap 8. Chấm 8 trắng. Đoạn 1 và 2: 14/20 400 #A1A1AA. «/» #71717A. Đoạn cuối: 14/20 **500** #F4F4F5 | Gap 6. Chấm theo màu workspace. Đoạn 1 `<b>`: 12.5/600 #F4F4F5. Đoạn giữa 12.5/400 #A1A1AA. «/» #92929A. Đoạn cuối `<b>` 12.5/600 | `.crumb{font-size:14px;gap:8px}`, `.crumb b:first-of-type{font-weight:400;color:var(--ink-2)}`, `.crumb b:last-of-type{font-weight:500}`. Chữ trong crumb khác nhau (C3) | A |
| K12 | Chip «All connected» | Cao 26, đệm 4/8, bo full, nền **#102A22** (đặc), viền rgba(52,211,153,.3), chấm 8, 12/16 500 #6EE7B7 | `.j-kn` cao 22, đệm 0 8, nền `--ok-soft`, không viền, 11.5/600 | Cao 26, 12/500, `border:1px solid color-mix(in srgb,var(--ok) 30%,transparent)`, nền token `--fr-ok-bg` | A |
| K13 | Activity và kbd | Chữ 12/500 #A1A1AA. kbd: Source Code Pro 13/20 400, đệm 2/4, bo 6, nền #1E1F23, viền #27282E (cao 26). Chip cách Activity 16 | `.hd-nut` cao 26, 11.5/500. kbd 10.5 mono, bo 4, viền dưới 2 px | `.hd-nut` 12/500; kbd 12–13 px, bo 6, viền 1 px đều; `.tb-phai{gap:16px}` | A |

### 3.3 Đầu trang

| # | Thành phần | Zip | Jig Frost hiện | Cách sửa | Loại |
|---|---|---|---|---|---|
| H1 | Ô icon đầu trang | 48×48, bo **16**, nền #1E1F23, viền #27282E. Icon 24 | 40×40, bo 12, cùng màu. **svg không được ghim cỡ** (bẫy AC-314), nên icon của `iconName` phình kín 40 px (Setup: bánh răng 40 px không thấy ô; Jenkins: cờ lê ~36). Logo `brandName` 24 | `.page-head .brand-badge{width:48px;height:48px;border-radius:16px}` và `.page-head .brand-badge>svg{width:24px;height:24px}` | A |
| H2 | h1 | 24/32 600 ls 0 (Red Hat) | 22/33 600 ls −.22 | `font-size:24px;line-height:32px;letter-spacing:0` | A |
| H3 | Dòng phụ | 14/20 400 #A1A1AA, cách h1 4 | 12.5/18.75, mt 2 | 14/20, `margin-top:4px` | A |
| H4 | Bố cục | Ô cách chữ 16. Nút cách nhau 8. Cách khối sau 24 | gap 12, actions gap 8, mb 16 (ui.css:58-62) | `.page-head{gap:16px;margin-bottom:24px}` | A |

### 3.4 Nút

| # | Thành phần | Zip | Jig Frost hiện | Cách sửa | Loại |
|---|---|---|---|---|---|
| N1 | `.btn` thường (button-secondary) | Cao **38** (đệm 8/16, dòng 20, viền 1). Bo **full**. Chữ 14/20 500. Nền #27282E, viền #27282E. Icon 18, cách chữ 4. Rê chuột: nền #32333B | Cao 32, đệm 0 12, bo 8, 12.5/500, nền #1E1F23, viền #32333B, icon 15, gap 6. Rê chuột: viền `--ink-3` | `height:38px;padding:0 16px;border-radius:999px;font-size:14px;gap:4px;background:var(--surface-3);border-color:var(--line)`; `.btn svg` 18; `.btn.icon` rộng 38. Nên dùng 36 nếu thấy hàng chật | A |
| N2 | `.btn.primary` | Nền **#FFFFFF đặc**, chữ #09090B, cao 36 (không viền), bóng stitch-btn-glow. Rê chuột: opacity .9 | Nền `--accent-grad` (#FFF → #E4E4E7 → #A1A1AA, 135°, nên mép phải xám), bóng giống zip | `background:var(--accent)`. Rê chuột: `opacity:.9`, bỏ `--glow` | A |
| N3 | `.btn.sm` và nút nhỏ (Replay, Why failed?, nút trong hộp) | Pill, đệm 4/16, 12/16 500, cao 24–26 | Cao 26, đệm 0 8, bo 6, 11.5/500 | `border-radius:999px;padding:0 12px;font-size:12px` (hàng bảng hẹp thì giữ đệm 8) | A |
| N4 | `.btn.danger` / `.ok` | danger: nền #2D161A, viền rgba(248,113,113,.5), chữ #FCA5A5. Bo full | `err-soft` + viền `--err`, bo 8 | Bo full theo N1. Nền đặc qua token `--fr-err-bg` nếu muốn khớp đúng | A |

### 3.5 Seg (env), seg (khung nhìn), tabs

| # | Thành phần | Zip | Jig Frost hiện | Cách sửa | Loại |
|---|---|---|---|---|---|
| S1 | Seg env (`.seg[aria-label=Environment]`) | Khung: bo full, đệm 4, gap 4, nền #16171B, viền #27282E, cao 36. Mục: đệm ngang 16, cao 24–26, 12/16 500 ls .2, chấm 6. Mục chọn: nền #27282E, viền #27282E, bo full | Khung: bo 12, đệm 3, gap 2, cao 38. Nút: cao 30, đệm ngang 12, 12.5/600, chấm 7. `.pill`: bo 8, nền #27282E, viền #32333B, `shadow-1` | `.seg[aria-label=Environment]{border-radius:999px;padding:4px;gap:4px}`, `button{height:26px;padding:0 16px;font:500 12px/16px …;letter-spacing:.2px;border-radius:999px}`, `.pill{top:4px;bottom:4px;border-radius:999px;border-color:var(--line);box-shadow:none}`. JS đặt `left/width` của pill theo nút nên pill tự đi theo | A |
| S2 | Seg khung nhìn (Latest/Compare/History, All/Backend/Web) | Khung bo **16**, đệm 4. Mục bo 12, đệm ngang 16, 12/500 | Giống S1: bo 12/8, 600 | `.seg:not([aria-label=Environment])` bo 16, pill bo 12, nút 12/500 | A |
| S3 | `.tabs` (gạch chân) | Tab cách nhau **24**, không đệm ngang, đệm dưới 8, cao ~30, 14/20 500, icon 18. Gạch 2 px **#FFF đặc, không glow**. Ô đếm: pill đệm ngang 4, 12/500, nền #27282E (tab chọn) hoặc #1E1F23 (tab thường) | gap 4, nút cao 40 đệm ngang 12, 13.5/500. `.ink` dùng `--accent-grad` + `--glow` | `.tabs{gap:24px}`, `.tabs button{height:30px;padding:0 0 8px;font-size:14px}`, `.tabs .ink{background:var(--accent);box-shadow:none}`. JS đặt `.ink` theo vị trí nút nên tự theo | A |

### 3.6 Thẻ, KPI, bảng

| # | Thành phần | Zip | Jig Frost hiện | Cách sửa | Loại |
|---|---|---|---|---|---|
| C1 | Bo `.card` | Thẻ bảng/section: bo **24** (`rounded-xl`), `overflow:hidden`. Thẻ nhỏ (nav Setup, KPI): 16 | `.card` bo 16 (`--r-5`) | `html[data-theme="frost"] .card{border-radius:24px}`. Con có nền ở góc (header hàng, `.row:hover`) cần `overflow:hidden` hoặc tự bo; chủ màn kiểm | A |
| C2 | `.card-head` | Đệm 16/24. Tiêu đề title-lg 20/28 600. gap 8 | Đệm 12/16, h3 15/22.5 600, gap 8 | `padding:16px 24px`, `h3{font-size:20px;line-height:28px}` | A |
| C3 | `.card-pad` | Đệm 24 (thẻ Setup) | 16/20 | `padding:24px` | A |
| C4 | KPI (`.jk-stat`, `.ag-stat`, `.sm-stat`: **riêng từng màn**) | Đệm 16, bo 16, cao 82. Ô icon 40, bo 12, nền #27282E (hoặc nền trạng thái). Số 24/32 600. Nhãn 12/16 500. Viền: thẻ nổi #2E2B4A, lỗi rgba(248,113,113,.25), thành công rgba(52,211,153,.25), còn lại #27282E | `.jk-stat`: đệm 12/16, bo 12, cao 68.5. Ô icon 34, bo 8, nền tô 14 %. Số 22/700. Nhãn 11.5/500. Viền pha theo `--c` | Chủ màn sửa trong CSS màn (`@layer man`). Vỏ thêm token `--fr-r-kpi:16px`, `--fr-line-hi` để ba màn dùng chung | A |
| C5 | Đầu bảng `.row.head` | 12/16 **500** ls .2 #A1A1AA, đệm 8/16, cao 32.5. Không nền, viền dưới #27282E. Chữ hoa do markup | 11.5/17.25 600 ls .06em (0.69 px), uppercase, #92929A (`--ink-3`), cao 34 | `font:500 12px/16px …;letter-spacing:.2px;color:var(--ink-2)`. Giữ uppercase | A |
| C6 | Hàng `.row` | Đệm 8/16, hàng 2 dòng cao 65, kẻ #27282E. Rê chuột: nền rgba(39,40,46,.5) | Đệm 8/16, min 40 (Jenkins tự đặt 12 nên cao 72). Rê chuột: #1E1F23 | Rê chuột `color-mix(in srgb,var(--surface-3) 50%,transparent)`. Cao hàng là việc chủ màn | A |
| C7 | Mã / `.tag` | Đệm 2/6, bo 6, nền **#09090B**, viền #27282E, Source Code Pro 13/20 400 #A1A1AA, cao 26 | Cao 22, đệm 0 6, bo 6, nền #27282E, viền `--line`, mono 11.5/500 `--ink` | Nền token `--fr-sunken:#09090B`, chữ `--ink-2`, cỡ 12.5–13, cao 24–26 | A |

### 3.7 Ô nhập, badge, chip

| # | Thành phần | Zip | Jig Frost hiện | Cách sửa | Loại |
|---|---|---|---|---|---|
| I1 | Ô tìm (`.search .input`) | Cao 30, bo **full**, đệm trái 36 phải 16, nền #16171B, viền **#27282E**, 14/20. Rộng 236–288 | Cao 30–34, bo 8, đệm trái 32, viền `--line-control` #78787F, 13.5. Rộng 200–260 | Bo full, đệm trái 36, 14 px. Viền: xem câu Q5 (#27282E trên #16171B chỉ 1,2:1, M-K8 chọn ≥ 3:1) | A |
| I2 | `.input` và `.select` trong form | Bo 12, đệm 8/16 (cao 38), nền **#09090B**, viền #27282E, 14 px (mono 13) | Cao 34, bo 8, đệm 0 12, nền #16171B, viền #78787F | `height:38px;border-radius:12px;padding:0 16px;background:var(--fr-sunken)`; viền như Q5. Chuỗi AC-260 trong ui.css:125 giữ nguyên (đè ở khối frost) | A |
| I3 | `.check` | 16×16, bo 6, nền #16171B, viền 1 px #27282E. Tích: nền #FFF | 17, bo 5, viền 1.5 #78787F. Tích: `--accent` (trắng) | Cỡ 16, bo 6. Viền như Q5 | A |
| I4 | `.badge` | Pill cao 22, đệm 2/8, 12/16 **500**, có viền 1 px. Badge env: nền và viền #27282E, chữ #F4F4F5. Badge trạng thái: nền container + viền tone/30 | Cao 22, đệm 0 8, 11.5/600, không viền, nền tô 12 % | 12/500. `.badge.ok/.err/…{border:1px solid color-mix(in srgb,var(--ok) 30%,transparent)}` | A |
| I5 | Chip đọc tự động `.jk-live` | Cao 26, đệm 4/16, bo full, nền #16171B, viền #27282E. Chấm 8 xanh (Waiting: icon đồng hồ 16). 12/16 500 tabular | Cao 28, đệm 0 8 0 6, vòng đếm 16, 11.5/500 | Cao 26, đệm 0 16 0 12, 12 px. Vòng đếm ngược giữ (C4) | A |

### 3.8 Hộp, ngăn kéo, toast, rỗng, khoảng cách

| # | Thành phần | Zip | Jig Frost hiện | Cách sửa | Loại |
|---|---|---|---|---|---|
| O1 | `.modal` (Confirm) | Rộng tối đa 448. Đệm 24. Bo **24**. Nền #1E1F23 + gradient glow-violet. Viền **#2E2B4A**. gap 16. Tiêu đề 20/28 600. Thân 14/20 #A1A1AA. Nút pill nhỏ (đệm 4/16, 12/500) canh phải, cách nhau 8. **Không có dải chân**. Nền phủ black/70 + blur 4 | Rộng 520. Bo 16. Đầu: đệm 16/20/6, h2 18. Thân: đệm 6/20/16. Chân: dải `--surface-2` + viền trên, đệm 12/20. Viền #32333B | `border-radius:24px;border-color:var(--fr-line-hi)`. `.modal-head{padding:24px 24px 4px}`, h2 20/28. `.modal-body{padding:4px 24px 16px}`. `.modal-foot{background:transparent;border-top:0;padding:0 24px 24px}`. Rộng giữ (C8) | A |
| O2 | `.drawer` | Ngăn kéo Activity: rộng 448, nền #131316, viền trái #27282E, bóng `shadow-2xl`. Đầu cao 48, đệm ngang 24, tiêu đề 14/500. **Không có rim hay vân**. Nền phủ black/60. Hộp log rộng 768 kiểu stitch-card thì **có** rim | Rộng 720–760 (theo nội dung). Nền #16171B + rim, vân, `--fr-card-grad`. Đầu đệm 12/16, h2 15/600. Nền phủ .70 | `.drawer-head{min-height:48px;padding:0 24px}`; h2 15–16/500. Giữ hay bỏ rim ở ngăn kéo: câu Q6 | A |
| O3 | `.toast` | Góc phải dưới cách 20. Rộng tối đa 384. Đệm 8/16. Bo **16**. **Nền đặc theo loại**: ok #102A22/#6EE7B7, err #2D161A/#FCA5A5, warn #27282E/#FBBF24, info #27282E/#F4F4F5. Viền tone/40. blur 12. `shadow-lg`. Chữ 12/16 500. Không icon | Cách 20. Rộng 260–420. Đệm 12/16. Bo 12. Nền `--glass`, viền #32333B. Icon màu. 12.5 px | Cách sạch: `ui/jig.js:252` thêm lớp loại (`toast ok\|err\|warn\|info`), rồi CSS Frost tô nền theo lớp. Midnight không đổi hình. Cách A thay thế: `.toast:has(>span[style*="var(--err)"])`, dễ gãy | **B** |
| O5a | `.empty` (chữ, icon) | Vòng icon 48, nền container. Tiêu đề title-lg 20/600. Thân 14 #A1A1AA, rộng tối đa 448. Đệm 48 | Đệm 32, chữ `--ink-3`, svg 40 mờ .6 | Đệm 48, chữ `--ink-2`, svg 24 trong vòng tròn bằng `box-shadow`/viền của chính svg (không thêm phần tử) | A |
| O5b | `.empty` (khung) | Khung thẻ glow-violet bo 24 | `.empty` nằm ngay trong `.card` hoặc trong vùng trống | Thêm khung cho `.empty` sẽ thành khung kép khi nó nằm trong `.card`. Cần lớp riêng (vd `.empty.box`) ở chỗ gọi | **B** |
| O6 | Khoảng giữa các khối | 24 đều (flex gap của `main`) | `.page-head` mb 16, `.toolbar` mb 12, `.tabs` mb 16, `.selbar` mb 12; màn tự đặt phần còn lại | Dưới Frost: các margin chung đổi thành 24 (`.selbar` 16). Màn tự chỉnh phần của mình | A |
| O7 | Thanh cuộn | `::-webkit-scrollbar` 8 px, thumb rgba(113,113,122,.35) bo full, rê chuột rgba(161,161,170,.55), track trong suốt | `scrollbar-width:thin`, `--scroll` #3F3F46 | Thêm `::-webkit-scrollbar*` dưới Frost (WKWebView nhận), màu qua token `--fr-scroll`, `--fr-scroll-hover` | A |

## 4. Chiều sâu và gradient: giá trị nguyên văn của zip

Nguồn: `zip/src/index.css`, khớp với `<style>` trong `design/*.html`. Phần «computed» đo trên `design/Jenkins.html`.

**G1 + G2. Nền vùng nội dung (`.snowy-panel-gradient`, đặt trên div bọc header và main, bắt đầu ở x=80):**
```css
.snowy-panel-gradient {
  background-color: #0D0D0F;
  background-image:
    radial-gradient(65% 45% at 50% 0%, rgba(255, 255, 255, 0.09) 0%, rgba(255, 255, 255, 0) 70%),
    radial-gradient(50% 55% at 88% 72%, rgba(255, 255, 255, 0.055) 0%, rgba(255, 255, 255, 0) 72%),
    radial-gradient(45% 45% at 12% 28%, rgba(212, 212, 216, 0.045) 0%, rgba(13, 13, 15, 0) 70%),
    linear-gradient(155deg, #0D0D0F 0%, #151518 58%, #1E1E22 100%);
}
.snowy-dots-bg {   /* đặt trên <body> */
  background-image: radial-gradient(rgba(255, 255, 255, 0.06) 1px, transparent 1px);
  background-size: 18px 18px;
}
```
- **Zip:** chấm 18 px nằm trên `body`, nhưng panel trên nó **đục**. Vì vậy vùng nội dung **không thấy chấm**, chỉ dưới rail (nền 90 %) thấy lờ mờ.
  - Gradient neo ở **đỉnh panel**, tức sau lưng header. Vùng sáng nhất bị header .8 che bớt.
- **Jig:** `--bg-grad` (frost.css:12-16) có đủ bốn lớp đúng giá trị, nhưng **đặt lớp chấm lên trên cùng**, nên vùng nội dung thấy rõ lưới chấm.
  - Mỗi iframe vẽ lại gradient từ đỉnh của chính nó, tức ngay **dưới** topbar. Vùng sáng nhất nằm ngay dưới header.
  - Đo pixel ở x=700: y=70 trong Jig là (35,35,36), trong zip là (30,30,33). Jig sáng hơn khoảng 5/255.

| # | Sửa | Loại |
|---|---|---|
| G1 | Bỏ lớp chấm khỏi `--bg-grad` của Frost (token màu, F-V1 cho phép). Nếu muốn có chấm thì chỉ đặt ở `.rail` | A |
| G2 | Để một gradient phủ chung header và nội dung như zip: shell đặt `--bg-grad` lên `.main` (không phải `body`), iframe Frost đặt `html,body{background:transparent}`. Iframe cùng `color-scheme:dark` nên trong suốt. Rủi ro M: cửa sổ tách `/ssh/tach` và trang 1.22 không nằm trong iframe nên cần giữ nền riêng. Cách nhẹ hơn: dời neo các radial lên 48 px trong iframe Frost | A |

**G3. Rail (`.stitch-rail` và lớp Tailwind):**
```css
/* bg-dark-surface-container-lowest/90 → */ background-color: rgba(9, 9, 11, 0.9);
border-right: 1px solid #27282E;  z-index: 20;
.stitch-rail { box-shadow: 8px 0 30px -12px rgba(0, 0, 0, 0.72); }
```
- Jig: nền `--rail` #0E0E10 đặc, cùng bóng (`--fr-rail-shadow`), `z-index:2`. Bóng hiện đúng.
- Sửa (A): `--rail` của Frost thành #09090B. Đây là token màu; chạy lại AC-56.

**G4 + G5. Header (`.stitch-header` và lớp Tailwind):**
```css
/* bg-dark-surface/80 backdrop-blur-md → */ background-color: rgba(19, 19, 22, 0.8); backdrop-filter: blur(12px);
border-bottom: 1px solid #27282E;  z-index: 10;  height: 48px;
.stitch-header { box-shadow: 0 8px 24px -12px rgba(0, 0, 0, 0.65), inset 0 -1px 0 rgba(255, 255, 255, 0.04); }
```
- Jig: nền `--glass` (.85), blur 12, bóng đúng nguyên văn (`--fr-header-shadow`).
- **Bóng ngoài của topbar không hiện.**
  - Nguyên nhân: `#view` có `position:relative` (shell.html:48) và đứng sau topbar trong cây DOM. Topbar không positioned, nên iframe đục vẽ đè lên bóng.
  - Đo pixel ngay dưới header (y=48→62): zip đi từ 25 lên 30 (có bóng tối), Jig phẳng 34–36.
- Sửa G4 (A): nền dùng token `--fr-header-bg:#131316CC`.
- Sửa G5 (A): `html[data-theme="frost"] .topbar{position:relative;z-index:4}`. Lớp tuyết có `z-index:3` nằm trong `#view`, nên header vẫn nằm trên tuyết như zip.

**G6. Thẻ (`.stitch-card`):**
```css
/* computed: */ background-color: rgba(30, 31, 35, 0.95); backdrop-filter: blur(12px); border: 1px solid #27282E; border-radius: 24px;
.stitch-card {
  background-image: linear-gradient(165deg, rgba(38, 38, 42, 0.90) 0%, rgba(20, 20, 23, 0.96) 100%);
  box-shadow: 0 22px 48px -14px rgba(0, 0, 0, 0.82), 0 8px 20px -6px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.09);
}
```
- Jig: nền `--surface` #16171B, thêm `--fr-card-grad: linear-gradient(165deg, #FFFFFF12 0%, #FFFFFF05 45%, #FFFFFF00 100%)`. Đây là lớp phủ trắng trong suốt, có chủ đích, để màu nền trạng thái của hàng vẫn hiện.
  - Bóng: `--fr-card-shadow` đúng nguyên văn.
- Màu thật:

| Vị trí | Jig | Zip |
|---|---|---|
| Đỉnh | ≈ #26272B | ≈ #25252A |
| Đáy | #16171B | ≈ #141518 |

  Jig sáng hơn 2–3/255 ở đáy. Gần đúng.
- Sửa (A): cho tối dần về đáy, vd `linear-gradient(165deg,#FFFFFF12 0%,#FFFFFF05 45%,#0000000F 100%)`. Bo 24 (C1).
- `backdrop-filter` thiếu trong Jig. Bỏ qua (C7): ở zip, tuyết nằm **dưới** thẻ nên blur mới có tác dụng; ở Jig, tuyết nằm trên.

**G8. KPI (`.stitch-kpi`):**
```css
/* computed: */ background-color: rgba(30, 31, 35, 0.9); border-radius: 16px;
.stitch-kpi {
  background-image: linear-gradient(180deg, rgba(38, 38, 42, 0.88) 0%, rgba(20, 20, 23, 0.94) 100%);
  box-shadow: 0 12px 26px -10px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
```
- Jig (`.jk-stat` đo được): nền #16171B + `--fr-kpi-grad: linear-gradient(180deg, #FFFFFF12 0%, #FFFFFF05 100%)`. Bóng đúng nguyên văn.
- Màu thật:

| Vị trí | Jig | Zip |
|---|---|---|
| Đỉnh | ≈ #26272A | ≈ #25252A |
| Đáy | ≈ #1B1C20 | ≈ #151518 |

  Đáy Jig sáng hơn khoảng 6/255, nên KPI trông **phẳng hơn**.
- Sửa (A): `--fr-kpi-grad: linear-gradient(180deg,#FFFFFF12 0%,#00000026 100%)`. Đáy tối hơn nền, giống độ sâu của zip.

**G9. Thẻ nổi, hộp thoại (`.stitch-glow-violet`):**
```css
/* đi kèm: */ border: 1px solid #2E2B4A;  border-radius: 24px;  background-color: #1E1F23 (/90 ở thẻ rỗng);
.stitch-glow-violet {
  background-image: linear-gradient(165deg, rgba(46, 46, 52, 0.92) 0%, rgba(20, 20, 23, 0.96) 100%);
  box-shadow: 0 16px 38px -12px rgba(255, 255, 255, 0.12), 0 22px 48px -14px rgba(0, 0, 0, 0.84), inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
```
- Jig: `--fr-hi-grad` (`linear-gradient(165deg, #FFFFFF1C 0%, #FFFFFF06 50%, #FFFFFF00 100%)`) và `--fr-hi-shadow` (đúng nguyên văn). `.modal` cộng thêm `--shadow-3`.
- Viền đang là `--line-strong` #32333B, chưa phải #2E2B4A.
- Sửa (A): token `--fr-line-hi:#2E2B4A` cho `.modal`, thẻ nổi, KPI «All»; đáy gradient tối dần như G6.

**G10. Nút chính (`.stitch-btn-glow`):**
```css
.stitch-btn-glow { box-shadow: 0 6px 20px -4px rgba(255, 255, 255, 0.24), 0 3px 8px rgba(0, 0, 0, 0.55); }
```
- `--fr-btn-glow` **khớp nguyên văn**. Chỉ lệch nền gradient (N2).

**G11. Rim tuyết (SnowbankRim, `FrostAccents.tsx`) và vân băng:**
```html
<svg class="pointer-events-none absolute top-0 left-0 right-0 w-full h-2.5 z-10" viewBox="0 0 1000 10" preserveAspectRatio="none">
  <path d="M0,0 L1000,0 L1000,3 C910,8 830,1 740,5 C640,9 560,2 470,4 C370,7 280,1 180,5 C90,8 40,2 0,4 Z" fill="#FFFFFF" fill-opacity="0.82"/></svg>
<!-- vân: w-40 h-28 (160×112) góc trên phải, opacity .25 -->
<path d="M160 4 L124 22 L104 42 M124 22 L132 48 M124 22 L92 16 M146 0 L138 14 L152 26 M104 42 L84 48 M104 42 L106 64" stroke="#D4D4D8" stroke-width="0.8"/>
```
- **Rim của zip** là **một dải lượn không lặp**, phủ hết bề rộng thẻ: đặc 3 px, chỗ dày nhất khoảng 9 px.
- **Rim của Jig** (`--fr-rim-a/b`) là hai radial **lặp đều** mỗi 46 px và 130 px. Nhìn thành viền ren răng cưa đều, khác hẳn zip (so `frost-jenkins.png` với `zip/jenkins.png`, mép trên thẻ bảng).
- Vân băng của Jig dựng 8 đoạn gradient, gần đúng.
- Cách sửa (A), hai đường:
  - (i) Dựng lại rim bằng một dải `linear-gradient` 3 px và 5–6 elip **không lặp**. Mỗi elip rộng 12–30 % thẻ, cao 5–9 px, đặt ở x ≈ 4/18/37/47/64/74/91 % (đỉnh lượn của path).
  - (ii) Xin miễn `kiem_icon` cho hai path trang trí này dưới dạng `url("data:image/svg+xml,…")` trong `frost.css`, chép nguyên văn. `img-src data:` đã cho phép. Cần lead hoặc Authority duyệt vì test đang cấm (câu Q7).

**G12. Overlay:**
- Zip: hộp thoại `bg-black/70 backdrop-blur-sm` (blur 4). Jig `--overlay` #000000B3 + blur 4: khớp.
- Ngăn kéo zip: `bg-black/60 backdrop-blur-xs`. Tailwind CDN v3 không có `blur-xs` nên ở đây thực tế không blur; Tailwind v4 thì blur 4.
- Jig: `.drawer-wrap` dùng `--overlay` .70, không blur. Lệch nhỏ, bỏ qua được.

**G13. Toast của zip:** `rounded-lg` (16), `backdrop-blur-md` (12), `shadow-lg` = `0 10px 15px -3px rgb(0 0 0 / .1), 0 4px 6px -4px rgb(0 0 0 / .1)`. Jig dùng `--shadow-2`, đậm hơn. Xem O3.

**G14. Thứ tự lớp z:**

| Lớp | Zip | Jig |
|---|---|---|
| Rail | z 20, trên panel | z 2 |
| Header | z 10 | không positioned → bị `#view` đè (G5) |
| Main | z 10 | `#view` relative, z auto |
| Tuyết | z 0, chỉ dải 288 px đáy, **dưới** nội dung (thẻ blur lên tuyết) | z 3, **trên** iframe, cả chiều cao (D-F2, D-F3 đã chốt, C6) |

Còn lệch đúng một chỗ: header (G5).

## 5. Thứ zip có mà Jig không chép (C), và ngược lại

| # | Nội dung | Lý do giữ Jig |
|---|---|---|
| C1 | Ô workspace luôn trắng (zip) / màu theo workspace (Jig) | Tính năng FR-130 |
| C2 | Icon Material Symbols | `kiem_icon` chỉ nhận bộ prototype. Frost đã có icon nét đơn sắc (`FROST_ICO`) |
| C3 | Chữ trong crumb: Org / workspace / Màn (zip) với Workspace / Project / Màn (Jig) | Mô hình dữ liệu Jig |
| C4 | Chip live: chấm tĩnh (zip) / vòng đếm ngược (Jig) | Tính năng `JIG.poller` |
| C5 | Popover, menu `.ag-pop` (zip không có; Find của zip là hộp glow-violet) | Chỉ đồng bộ bo 16 khi làm O1 |
| C6 | Tuyết: 7 hạt, dải đáy, dưới nội dung (zip) | D-F2, D-F3: 40 hạt, cả chiều cao, trên iframe |
| C7 | `backdrop-filter` trên thẻ | Vô tác dụng khi tuyết nằm trên |
| C8 | Rộng hộp thoại 448, ngăn kéo 448 (zip) | Nội dung Jig (guard, log, chi tiết) cần 520–760 |
| C9 | Header cuộn theo trang (zip) / cố định (Jig) | Khung app iframe |

## 6. Phát hiện phụ (ngoài «giống zip»)

- **Lỗi màu chữ rail ở cả hai theme (K6).**
  - `a{color:var(--accent-ink)}` không layer ở `shell.html:17` thắng `.rail-item{color:var(--ink-2)}` trong `@layer ui`.
  - Midnight hiện tô mọi mục rail #B4BDFF (đo được), trong khi prototype là `--ink-2`.
  - Sửa cho Midnight là đổi Midnight theo hướng đúng prototype. Phép đo 1:1 (`probe.js`) không đo màu nên không bắt được lỗi này. Cần lead quyết có sửa luôn cho Midnight không.
- **`pageHead({iconName})` không ghim cỡ svg (H1)**, bẫy giống AC-314. Midnight cũng phình (Setup, Waiting). Prototype có phình hay không thì chưa đối chiếu.
- **Dòng chú thích lỗi thời.** `xet/vo-loi.md` §1.5 ghi «Font ngoài bị chặn». Thực tế `font-src data:` đã mở, nên đường (a) ở §2 không cần đổi CSP.

## 7. Cỡ và rủi ro theo nhóm

| Nhóm | Dòng | Cỡ | Rủi ro |
|---|---|---|---|
| Khung (cột, rail, topbar, nền) | K1–K13, G1–G5 | M | Thấp–vừa. K1 làm bảng rộng (Argo 9 cột, Jenkins 7 cột, ma trận Secrets) hẹp đi 232 px ở 1440: chủ màn soát cắt chữ. G2 đụng cửa sổ tách. K3 đổi lưới rail, có transition sẵn |
| Chữ (thang, weight) | F2, F3 | M | Vừa. Chữ to thêm 0,5–2 px: tràn ở Explorer SSH, API, hàng bảng. Bố cục nhảy khi đổi theme |
| Font zip | F1 | M (lõi + vỏ) | Vừa–cao. Đổi stack. Lẫn font ở chữ Việt có dấu. +82–150 KB. Phải đo lại mọi màn |
| Đầu trang, nút, seg, tabs | H1–H4, N1–N4, S1–S3 | M | Vừa. Nút 32→38 làm thanh công cụ dày thêm. CSS màn có thể đè (`@layer man`) nên cần chủ màn soát. Midnight và 1:1 không đổi |
| Thẻ, KPI, bảng | C1–C7, G6, G8, G9 | M (KPI: S mỗi màn × 3 chủ màn) | Thấp–vừa. Bo 24 làm lộ nền ở góc của header hoặc hàng nếu thiếu `overflow:hidden` |
| Ô nhập, badge, chip | I1–I5 | S | Thấp, trừ câu tương phản viền (Q5): lùi M-K8 là hạ chuẩn truy cập |
| Hộp, toast, rỗng, khoảng cách | O1–O7, G11 | S–M | Thấp. O3 cần đổi `jig.js` (B, nhỏ). G11 (ii) cần miễn test |

**Đếm: A = 51 dòng, B = 2 (O3, O5b), C = 9 (§5), Đ = 1 (F1).**
- 51 dòng A gồm: F2, F3; K1, K3–K8, K10–K13; H1–H4; N1–N4; S1–S3; C1–C7; I1–I5; O1, O2, O5a, O6, O7; G1–G6, G8, G9, G11, G12.
- G10, G13, G14 khớp hoặc gộp vào dòng khác, không đếm.

## 8. Chạm chủ khác hoặc lõi

- **Vỏ** làm mọi dòng A chung: `ui/ui.css` khối frost, `shell.html` `<style>`, `ui/theme/frost.css` thêm `--fr-*`. B: `ui/jig.js` (O3), chỗ gọi `.empty` (O5b).
- **Chủ màn** (jenkins, argo, secret, cho, git, api, setup): KPI (C4), cao hàng (C6), luật `@layer man` đè seg, nút, card. Kiểm K1 (cột hẹp) ở màn có bảng rộng.
- **Lõi** (`jig-svc-loi`): chỉ khi chọn font (§2 đường b): `cau/server.py:38` CSP, route `/ui/font/*`, `build-app.sh`, `docs/stack.md`.
- **Test cần sửa nếu chọn:**
  - Đè `--fs-*` / `--r-*` trong `frost.css` (Q2): sửa `tests/ui_kiem.py` F-V1 và `ui/README.md`.
  - Rim bằng SVG (Q7): sửa `tests/kiem_icon.py`.
  - Lỗi K6 cho Midnight: soát `tests/khung_midnight.test.cjs`.

## 9. Câu hỏi cho Authority

1. **Q1 Font.** Giữ font hệ thống (D-F5) hay dùng font zip (đổi stack: vendor woff2 OFL + route + `font-src 'self'`, khoảng +150 KB, chữ Việt có dấu bị lẫn font)?
2. **Q2 Cỡ chữ.** Cho phép Frost đè thang cỡ chữ/bo cho cả theme qua token (sửa F-V1, chữ toàn app to thêm khoảng 0,5–1,5 px)? Hay chỉ đè từng thành phần chung như bảng trên?
3. **Q3 Cột nội dung.** Rộng tối đa 1152 **canh trái** đúng như zip, hay canh giữa (đẹp hơn trên màn ≥ 1920)?
4. **Q4 Bố cục nhảy.** Chấp nhận bố cục nhảy một bước khi đổi theme (cỡ, bo, đệm khác nhau giữa hai theme)?
5. **Q5 Viền ô nhập.** Dùng viền tối #27282E như zip (tương phản 1,2:1, dưới chuẩn 3:1) hay giữ viền sáng `--line-control` (M-K8)?
6. **Q6 Ngăn kéo.** Ngăn kéo chi tiết giữ rim tuyết và vân (như hộp log 768 của zip) hay trơn (như ngăn kéo Activity của zip)?
7. **Q7 Rim tuyết.** Cho phép chép nguyên path SVG của zip dưới dạng `data:` (miễn `kiem_icon`) để rim giống hệt? Hay dựng lại bằng gradient (gần giống)?
8. **Q8 Lỗi K6 ở Midnight.** Sửa luôn màu chữ rail cho Midnight (đúng prototype, nhưng là đổi Midnight)?

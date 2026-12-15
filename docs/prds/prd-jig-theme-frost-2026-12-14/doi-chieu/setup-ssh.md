# Đối chiếu Frost với zip: Setup và SSH (XÉT, 2026-12-14)

Vai: jig-svc-setup + jig-svc-ssh. Chỉ chẩn đoán, chưa sửa mã.
Lời người dùng: «đối chiếu lại tất cả các màn với ui đã dựng trong zip và sửa cho giống về UI», kèm yêu cầu bổ sung là xét cả chiều sâu và gradient.

## Cách đo
- **Zip:** Playwright/Chromium mở `../zip/design/Setup.html` và `SSH.html` ở 1440×900, đọc `getComputedStyle`. Kịch bản: `<scratchpad>/dc-ss/do-zip.cjs`, kết quả `zip-setup.json`, `zip-ssh.json`.
  - `Setup.html` chỉ vẽ tab General.
  - Các tab khác lấy từ `src/views/SetupView.tsx`, gồm 5 tab: không có Tools và Sharing.
  - `SshView.tsx` không có editor, menu hay cửa sổ tách.
- **Jig Frost:** mock 8361 (`mock-w5/khoi.sh`), `jig-giao-dien={"ten_theme":"frost"}`. Kịch bản `dc-ss/do-jig.cjs`, kết quả `dc-ss/jig.json`.
  - Setup: đo 7 tab.
  - SSH: lúc trống, lúc mở menu Host, khi terminal `srv` mở, khi mở tệp trong CodeMirror, menu chuột phải, cửa sổ tách `/ssh/tach`.
  - Ảnh mới ở `/tmp/claude-1006/s/006117871004/scratchpad/dc-ss/anh/*.png`.
- **Ảnh cũ đã lỗi thời:** `doi-chieu/jig/frost-setup.png` chụp trước bản sửa `FROST_ICO`, nên icon rail còn màu. Dùng ảnh trong `dc-ss/anh`.
- **Loại:**
  - (A) chỉ CSS dưới `html[data-theme="frost"]` trong `setup.css`, `sh.css` hoặc `tach.css`. Midnight không đổi. Test khoá (`setup_proto`, `setup_midnight`, `ssh_trang`, `ssh_frost`, `tests/proto`) không đọc luật Frost.
  - (B) cần đổi DOM hoặc JS.
  - (C) khác nội dung hay tính năng, hoặc đã có quyết định, nên không chép.
- **Kết quả:** không có dòng loại B. Mọi khác biệt về hình đều sửa được bằng luật CSS Frost.

---

## 1. Chiều sâu và gradient: zip dùng gì, Jig Frost đang có gì (giá trị computed nguyên văn)

### Setup (`design/Setup.html`)
| Phần tử | Zip (class → computed) | Jig Frost hiện (computed) | Nhận xét |
|---|---|---|---|
| Nền vùng nội dung | `.snowy-panel-gradient`: `background-color: rgb(13,13,15)`; `background-image: radial-gradient(65% 45% at 50% 0%, rgba(255,255,255,.09) 0%, rgba(255,255,255,0) 70%), radial-gradient(50% 55% at 88% 72%, rgba(255,255,255,.055) 0%, …0 72%), radial-gradient(45% 45% at 12% 28%, rgba(212,212,216,.043) 0%, rgba(13,13,15,0) 70%), linear-gradient(155deg, rgb(13,13,15) 0%, rgb(21,21,24) 58%, rgb(30,30,34) 100%)`. Trên `body` thêm `.snowy-dots-bg`: `radial-gradient(rgba(255,255,255,.06) 1px, transparent 1px) 18px 18px` | `body{background:var(--bg-grad)}`, cùng các lớp trên (ui/theme/frost.css) | Khớp. Thuộc phần chung |
| Menu trái `aside` | `.stitch-card`: `background-color: rgba(30,31,35,.9)`; `background-image: linear-gradient(165deg, rgba(38,38,42,.9) 0%, rgba(20,20,23,.96) 100%)`; `box-shadow: rgba(0,0,0,.82) 0 22px 48px -14px, rgba(0,0,0,.55) 0 8px 20px -6px, rgba(255,255,255,.09) 0 1px 0 0 inset`; `border: 1px rgb(39,40,46)`; `border-radius: 24px`; `backdrop-filter: blur(12px)` | `.st-nav`: `background-color: rgb(22,23,27)`; `background-image: linear-gradient(165deg, rgba(255,255,255,.07) 0%, rgba(255,255,255,.02) 45%, rgba(255,255,255,0) 100%)`; **bóng giống hệt**; `border-radius: 16px`; không blur | Gradient cho ra sắc độ tương đương (đỉnh ≈ #252629, đáy ≈ #16171B). Lệch ở bo góc và blur (ST-3) |
| Mục menu đang chọn | Phẳng: `background-color: rgb(39,40,46)`, `border 1px rgb(39,40,46)`, `radius 16px`. Không bóng, không gradient, không vạch | `.st-nav-ink`: `rgb(39,40,46)` + `linear-gradient(rgba(255,255,255,.07) 0%, rgba(255,255,255,.02) 100%)`, `box-shadow: rgba(0,0,0,.5) 0 1px 2px`, viền `rgb(50,51,59)`, radius 12. Thêm `::before` là vạch 3 px `--accent-grad` kèm `--glow` | **Jig thêm chiều sâu và glow mà zip không có** (ST-4) |
| Icon mục menu | Icon trần 18 px, không ô | `.st-nav-ico` là ô 30×30: `rgb(30,31,35)` + kpi-grad, viền. Ô đang chọn: `rgba(255,255,255,.12)`, viền `rgba(255,255,255,.45)` | Jig thêm ô (ST-5) |
| Thẻ «You», «Organization» | `.stitch-card` như menu trái, `padding 24px`, `radius 24px`. **Chỉ thẻ đầu** có SnowbankRim (svg 808×10, `fill #FFF` `fill-opacity .82`, path sóng dài liền một dải) và FrostVeins (svg 160×112, `stroke #D4D4D8` `.8px`, `opacity .25`) | `.card.st-card`: bóng giống hệt; `background-image` gồm rim (`radial-gradient(28px 7px …) 46px` và `radial-gradient(80px 10px …) 130px`, cả hai repeat-x), 8 nét vân, rồi `--fr-card-grad`. Mọi thẻ đều có, `radius 16px`, padding 16/20 | Rim của Jig là **chuỗi gợn lặp 46 px** (răng cưa), zip là **một dải liền sóng dài**. Thẻ thứ hai của zip không có rim và vân (ST-8, mục chung §3) |
| Nút «Check everything», «Import from file…», chip «Not checked yet» | Phẳng: `rgb(39,40,46)`, viền `rgb(39,40,46)`, `radius 9999px`. Không bóng, không glow (Setup không dùng `.stitch-btn-glow`) | `.btn`: `rgb(30,31,35)`, viền `rgb(50,51,59)`, radius 8 (nút nhỏ 6). Không bóng | Lệch hình dạng, không lệch chiều sâu (ST-2, ST-11, ST-12) |
| Ô nhập | Phẳng: `rgb(9,9,11)`, viền `rgb(39,40,46)`, radius 12, cao 38 | `.input`: `rgb(22,23,27)`, viền `rgb(120,120,127)` (`--line-control`, lệch có chủ đích để đạt 3:1), radius 8, cao 34 | Zip **lõm** (ô tối hơn thẻ), Jig cùng màu với thẻ (ST-10) |
| Thẻ theme, ô mã, khung PROD, logo kết nối | Zip không có | `.st-theme`, `.st-code`, `.st-prod`, `.st-conn-logo`: `linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02))` + `box-shadow: rgba(0,0,0,.68) 0 12px 26px -10px, inset 0 1px 0 rgba(255,255,255,.08)` (stitch-kpi). `.st-theme.on` thêm `--glow` (`0 6px 22px -4px rgba(255,255,255,.36), 0 0 14px rgba(255,255,255,.18)`) | Jig tự suy từ zip, không có bản để so (ST-C7) |

### SSH (`design/SSH.html`)
| Phần tử | Zip (class → computed) | Jig Frost hiện (computed) | Nhận xét |
|---|---|---|---|
| Nền cả vùng | `.snowy-panel-gradient` như Setup | `body` `--bg-grad`, nhưng `.sh-main` phủ `--bg` đặc | Explorer của zip trong suốt 80 % nên thấy gradient (SH-1) |
| Explorer (`section.w-64`) | **Phẳng**: `background-color: rgba(22,23,27,.8)`, `border-right 1px rgb(39,40,46)`. Không gradient, không bóng | `.sh-side`: `rgb(22,23,27)` + `linear-gradient(165deg, rgba(255,255,255,.07) 0%, rgba(255,255,255,.02) 45%, rgba(255,255,255,0) 100%)` + `box-shadow: rgba(0,0,0,.72) 8px 0 30px -12px` | Jig thêm gradient và bóng rail, zip không có (SH-1) |
| Ô Host | Phẳng: `rgb(30,31,35)`, viền `rgb(39,40,46)`, radius 12. Không rim | `.sh-hp-btn`: `rgb(30,31,35)`, viền `rgb(50,51,59)`, radius 8. `.sh-hp::before` = `--fr-rim`, opacity .55 | **Rim ở Explorer là Jig tự thêm** (SH-3) |
| Hàng tab (header) | `.stitch-header`: `background-color: rgba(19,19,22,.8)`; `box-shadow: rgba(0,0,0,.65) 0 8px 24px -12px, rgba(255,255,255,.04) 0 -1px 0 0 inset`; `backdrop-filter: blur(12px)`; cao 48 | `.sh-tabs`: `rgb(14,14,16)` + `linear-gradient(rgba(255,255,255,.07) 0%, rgba(255,255,255,.02) 100%)`. Không bóng, cao 42 | Jig dùng kpi-grad thay cho bóng header (SH-9) |
| Tab đang mở | Viên phẳng `rgb(30,31,35)`, viền `rgb(39,40,46)`, radius 12, chấm trắng 8 px | `.sh-tab.on`: `rgb(11,11,13)` liền xuống terminal, radius `8px 8px 0 0` | Hình dạng khác (SH-10) |
| Ask Claude, Detach | Viên phẳng: Ask `rgb(39,40,46)`, Detach `rgb(30,31,35)`, viền `rgb(39,40,46)`. Không glow | `.btn.sm.ghost`: nền trong suốt | SH-11 |
| Vùng terminal | Phẳng: `rgba(9,9,11,.9)`, padding 24 | `.sh-xt`: `--tm-background` `rgb(11,11,13)` đặc, padding 8/16 | SH-12 |
| Thanh prompt có tuyết | `.stitch-glow-violet`: `background-image: linear-gradient(165deg, rgba(46,46,52,.92) 0%, rgba(20,20,23,.96) 100%)`; `box-shadow: rgba(255,255,255,.12) 0 16px 38px -12px, rgba(0,0,0,.84) 0 22px 48px -14px, rgba(255,255,255,.14) 0 1px 0 0 inset`; `border 1px rgb(46,43,74)` (glow-violet); radius 24; có rim và vân (h-24) | Không có. Đây là chữ TUI của Claude Code trong xterm | C (SH-C1). Jig dùng cùng bộ bóng `--fr-hi-*` cho `.sh-hp-menu`, `.sh-menu` (khớp số), và `.sh-empty-ico` (kèm `--glow`) |
| Khối output đầu | Phẳng `rgb(22,23,27)`, radius 16, viền | Không có (xterm) | C |
| Tuyết | 3 hạt ở dải 224 px cuối màn SSH | ~~Ẩn trên SSH (D-F3)~~ 2026-12-15: rơi đè terminal (D-F3 đảo) | C |

---

## 2. Bảng khác biệt

### 2.1 Setup (`man/setup`)
Sửa đều ở khối Frost cuối `man/setup/trang/setup.css` (dòng 342–350): thêm luật hoặc bỏ luật cũ. Không đụng luật Midnight ở trên.

| # | Chỗ | Zip | Jig Frost hiện | Cách sửa (selector; `tệp:dòng` của luật gốc) | Loại | Cỡ |
|---|---|---|---|---|---|---|
| ST-1 | Chỉ số «ready» ở đầu trang | Chấm 8 px `#34D399` + «12/15 ready» 14 px/500 màu `--ok-ink` `#6EE7B7` | Vòng conic 22 px + «**10**/15 ready» 12.5 px màu ink-2 | `.st-health{color:var(--ok-ink);font-size:14px;font-weight:500;gap:var(--s-2)}`, `.st-health b{color:inherit;font-weight:inherit}`, `.st-ring{width:8px;height:8px;background:var(--ok);-webkit-mask:none;mask:none}` (setup.css:9–11; DOM ở setup.js:237). Hỏi: có giữ vòng tiến độ không (chấm của zip luôn xanh) | A | S |
| ST-2 | Nút «Check everything» | Viên `radius 9999`, cao 38, padding 8/16, nền `#27282E`, viền `#27282E`, 14 px/500, icon 18 | `.btn` radius 8, cao 32, nền `#1E1F23`, viền `#32333B`, 12.5 px | Chờ nhóm chung đổi `.btn`. Nếu chung không đổi: `[data-checkall]{border-radius:var(--r-full);height:38px;padding:0 var(--s-6);background:var(--surface-3);border-color:var(--line)}` (setup.js:103) | A | S |
| ST-3 | Khung menu trái | Rộng 254, radius 24, padding 8, gap 4, blur 12 | Rộng 228, radius 16, padding 6, gap 2. Mô tả «GitLab, Jenkins, Ar…» bị cắt | `.st-wrap{grid-template-columns:254px minmax(0,1fr)}`, `.st-nav{border-radius:24px;padding:var(--s-4);gap:var(--s-2)}` (setup.css:13–14). 254 = col-span-3 khi cột nội dung 1152 (phần chung) | A | S |
| ST-4 | Mục đang chọn (ink) | Phẳng `#27282E`, viền `#27282E`, radius 16. Không vạch, không glow | Thêm kpi-grad, `--shadow-1`, viền `#32333B`, radius 12, vạch trái 3 px `--accent-grad` có `--glow` | `.st-nav-ink{background-image:none;border-color:var(--line);border-radius:var(--r-5);box-shadow:none}`, `.st-nav-ink::before{content:none}`. Bỏ luật setup.css:346. Giữ transition top/height (hoạt ảnh trượt) | A | S |
| ST-5 | Icon mục menu | Icon trần 18 px. Chọn: `#F4F4F5`; không chọn: `#A1A1AA` | Ô 30×30 có nền và viền. Ô đang chọn nền trắng 12 %, viền trắng 45 % | `.st-nav-ico{width:18px;height:18px;background:none;border:0}`, `.st-nav-ico svg{width:18px;height:18px}`, `.st-nav [aria-selected=true] .st-nav-ico{background:none;border:0;color:var(--ink)}`. Bỏ `.st-nav-ico` khỏi danh sách ở setup.css:347 (luật gốc :20–22) | A | S |
| ST-6 | Chữ mục menu | Mọi tiêu đề 14 px/500 `#F4F4F5`; mô tả 12 px/500 `#A1A1AA`; padding 8, radius 16, gap 8 | Tiêu đề 13.5/600; mục không chọn màu ink-2; mô tả 11.5/400 `#92929A`; padding 8/12, radius 12, gap 12 | `.st-nav button{color:var(--ink);padding:var(--s-4);border-radius:var(--r-5);gap:var(--s-4)}`, `.st-nav-txt b{font-weight:500}`, `.st-nav-txt small{font-size:12px;font-weight:500;color:var(--ink-2)}` (setup.css:17,24–25) | A | S |
| ST-7 | Số cảnh báo trên menu | Viên cao 16, padding 0 6, nền `rgba(251,191,36,.2)`, chữ `#FBBF24` 12/500 | Cao 18, nền `--warn-soft` (.12), chữ `#FCD34D` 10.5/700 | `.st-nav-badge.warn{height:16px;line-height:16px;font-size:12px;font-weight:500;background:color-mix(in srgb,var(--warn) 20%,transparent);color:var(--warn)}` (setup.css:27–28) | A | S |
| ST-8 | Rim và vân trên thẻ | Chỉ thẻ đầu mỗi tab (General: «You» có; «Organization» không) | Mọi `.card`. Vân của thẻ thứ hai đè lên nút «Import from file…» | `.st-stack>.st-card~.st-card{background-image:var(--fr-card-grad);background-size:auto;background-position:0 0;background-repeat:no-repeat}`. **Không** dùng `--fr-deco-img:none` (bẫy, xem §3). Thẻ Connections xem ST-14 | A | S |
| ST-9 | Đầu và thân thẻ | Padding 24, tiêu đề 20 px/600 lh 28, mô tả 14 px ink-2 cách 4, gap 16 | Đầu thẻ padding 16 20 0, h3 15/600, p 12.5. Thân thẻ padding 16 20 20 | `.st-card-head{padding:var(--s-8) var(--s-8) 0}`, `.st-card-head h3{font-size:20px;line-height:28px}`, `.st-card-head p{font-size:14px;margin-top:var(--s-2)}`, `.st-card-body{padding:var(--s-6) var(--s-8) var(--s-8)}`; `.st-conn{padding:var(--s-8)}`, `.st-conn-head h3{font-size:20px}` (setup.css:36–41, 138, 148). Kiểm thẻ Connections 2 cột (min 380 px) và bảng endpoints không tràn | A | M |
| ST-10 | Ô nhập, ô chọn | Cao 38, radius 12, nền `#09090B` (lõm), padding 16, 14 px; mono 13 px | Cao 34, radius 8, nền `#16171B` = thẻ, 13.5 px. Mono 11.5 px cao 30 (endpoints) hoặc 26 (token) | Chờ nhóm chung (`.input`). Nếu chỉ Setup: `.st-field .input,.st-field .select{height:38px;border-radius:var(--r-4);background:var(--bg);padding:0 var(--s-6);font-size:14px}`, `.st-field .input.mono{font-size:13px}` (setup.css:46). Giữ viền `--line-control`: viền `#27282E` của zip chỉ 1.1:1, lệch có chủ đích trong frost.css | A | S |
| ST-11 | GitLab handle | Một viên «Not checked yet»: nền `#27282E`, viền, padding 4/16, 12/500 ink-2 | `<code>—</code>` + `.badge` 11.5/600 | `.st-ro>code:has(+.badge:not(.ok)){display:none}`, `.st-ro .badge{border-radius:var(--r-full);background:var(--surface-3);border:1px solid var(--line);padding:0 var(--s-6);font-weight:500;color:var(--ink-2)}` (setup.js:290, setup.css:54) | A | S |
| ST-12 | Nút nhỏ ở đầu thẻ (Import from file…, New workspace, …) | Viên `radius 9999`, nền `#27282E`, viền `#27282E`, padding 4/16, 12/500 | `.btn.sm` radius 6, nền `#1E1F23`, viền `#32333B` | `.st-card-head .btn{border-radius:var(--r-full);padding:0 var(--s-6);background:var(--surface-3);border-color:var(--line)}` (setup.js:293). Có thể gộp vào việc `.btn` của nhóm chung | A | S |
| ST-13 | Segmented (Text size, Motion, Rail …) | Hộp padding 4, radius 16, nền `#16171B`, viền. Mục 12/500 radius 12; mục chọn nền `#27282E`, không viền, không bóng | `.st-seg` padding 3, radius 12, nền `#1E1F23`; mục chọn có viền `#32333B` và `--shadow-1`, chữ 600 | `.st-seg{padding:var(--s-2);gap:var(--s-2);border-radius:var(--r-5);background:var(--surface)}`, `.st-seg span{font-weight:500;border-radius:var(--r-4)}`, `.st-seg input:checked+span{border-color:transparent;box-shadow:none}` (setup.css:218–223) | A | S |
| ST-14 | Vạch trạng thái 2 px của thẻ Connections | Zip có một thẻ «Service Connections», rim nằm trên cùng | `.st-conn::before` (xanh, đỏ, hay quét `stScan`) nằm ngay dưới rim tuyết, hai lớp chồng nhau ở mép trên (ảnh `setup-connections.png`) | Hai cách: dời vạch xuống mép dưới `.st-conn::before{inset:auto 0 0 0}`, hoặc bỏ rim riêng ở `.st-conn` như ST-8. Giữ màu và hoạt ảnh (setup.css:140–143). **Hỏi Authority** | A | S |
| ST-15 | Bo góc thẻ | 24 px | 16 px (`.card` `--r-5`) | Phần chung. Nếu chung giữ 16: `.st-card,.st-conn{border-radius:24px}` | A | S |
| ST-C1 | Workspaces | Một thẻ «Workspace API Base URLs» (env + URL) | Danh sách workspace, form, profile AWS | Nội dung khác | C | – |
| ST-C2 | Connections | Một thẻ dạng danh sách + «Needs attention» có nút Resolve | Mỗi dịch vụ một thẻ (logo, token, Test) | Nội dung khác | C | – |
| ST-C3 | Security | 2 dòng (checkbox, số phút) | Mã xác nhận, phiên PROD, idle | Nội dung khác | C | – |
| ST-C4 | Appearance | Seg dark/light + checkbox tuyết | Thẻ theme có preview (D-F6), Text and motion, Snowfall, Layout | Nội dung khác, D-F6 | C | – |
| ST-C5 | Tools, Sharing | Không có | Có | Tính năng Jig | C | – |
| ST-C6 | Bảng «Jenkins & Argo CD endpoints», dòng «Set by …» dưới ô | Không có | Có | Tính năng Jig | C | – |
| ST-C7 | Chiều sâu riêng của Jig (`.st-theme`, `.st-code`, `.st-prod`, `.st-conn-logo` dùng stitch-kpi; `.st-theme.on` có glow); blur 12 px của zip | Zip không có phần tử tương ứng; zip có `backdrop-filter` | Có kpi; không có blur | Giữ kpi (đúng từ vựng zip). Không thêm blur: lớp tuyết nằm trên nên không thấy, lại tốn GPU trên WKWebView | C | – |

### 2.2 SSH (`man/ssh`: sh.css, tach.css)
Sửa đều ở khối Frost cuối `man/ssh/trang/sh.css` (dòng 306–317). Luật viết phẳng như hiện có (ssh_md_rong.test tách luật bằng regex). Không thêm phần tử, giữ shFloat, shFresh, shGrow, shRoot, rowIn.

| # | Chỗ | Zip | Jig Frost hiện | Cách sửa | Loại | Cỡ |
|---|---|---|---|---|---|---|
| SH-1 | Nền Explorer | Phẳng `rgba(22,23,27,.8)` trên gradient nền. Không bóng, không gradient riêng | `.sh-side`: `#16171B` đặc + card-grad 165° + `--fr-rail-shadow` | Thay sh.css:309 bằng `.sh-side{background-color:color-mix(in srgb,var(--surface) 80%,transparent);background-image:none;box-shadow:none}`. `body` đã là `--bg-grad` (ui.css:17) nên gradient hiện qua. Bỏ luật :310 vì không còn bóng | A | S |
| SH-2 | Ô Host | Cao 30, radius 12, padding 4/8, nền `#1E1F23`, viền `#27282E`. Tên 14/500. Số «1» là viên nền `#27282E` chữ ink | Cao 36, radius 8, viền `#32333B`. Tên 12.5/600. Số là viên xanh `--ok-soft`/`--ok-ink` 700; có mũi tên ▾ | `.sh-hp-btn{height:30px;border-radius:var(--r-4);border-color:var(--line)}`, `.sh-hp-name{font-size:14px;font-weight:500}`, `.sh-hp-n.n{background:var(--surface-3);color:var(--ink);font-weight:500}` (sh.css:23–27). Giữ ▾ vì đó là nút mở menu | A | S |
| SH-3 | Rim tuyết trên ô Host | Không có; rim của zip chỉ ở thanh prompt (nội dung terminal) | `.sh-hp::before{background:var(--fr-rim);opacity:.55}` | Bỏ sh.css:314. Hỏi: Authority có muốn SSH còn một chỗ có rim không | A | S |
| SH-4 | Khoảng cách trong Explorer | Padding 16; host, tiêu đề, đường dẫn, cây cách nhau 16. Không gạch dưới ô Host | `.sh-hp` padding 8 có `border-bottom`; `.sh-ex-h` padding 8 6 4 12 | `.sh-hp{padding:var(--s-6) var(--s-6) var(--s-4);border-bottom:0}`, `.sh-ex-h{padding:var(--s-4) var(--s-5) var(--s-4) var(--s-6)}`, `.sh-path{padding:0 var(--s-5) var(--s-4)}` (sh.css:22,51,59) | A | S |
| SH-5 | Chữ «EXPLORER · n items» | 12/500 ink-2, không giãn chữ | 11.5/700, `letter-spacing:.08em`; số đếm ink-3 | `.sh-ex-h>b{font-size:12px;font-weight:500;letter-spacing:0}`, `.sh-count{color:var(--ink-2)}` (sh.css:52–53) | A | S |
| SH-6 | Ô đường dẫn | Cao 30, radius 12, nền `#09090B`, viền, mono 13 | `.sh-crumbs` cao 26, radius 6, nền `#0B0B0D`, 11.5 | `.sh-crumbs{height:30px;border-radius:var(--r-4);font-size:13px}` (sh.css:61). Nút back, up, bút chì giữ (SH-C4) | A | S |
| SH-7 | Hàng cây tệp | Cao 28, radius 12, padding 4/8, chữ 14 `#F4F4F5`; icon 16 `#A1A1AA` (thư mục và tệp như nhau) | Cao 26, radius 6, chữ 12.5 ink-2; icon 14; icon thư mục `#D4D4D8` | `.sh-row{height:28px;border-radius:var(--r-4);color:var(--ink);font-size:var(--fs-md)}`, `.sh-row>svg.ico,.sh-row.dir>svg.ico{width:16px;height:16px;color:var(--ink-2)}` (sh.css:82–91). Không có hằng số chiều cao hàng trong JS (đã grep sh.js, sh-lib.js). Chữ 14 với Explorer 300 px làm tên dài bị cắt sớm hơn, nên đề nghị 13.5 | A | S |
| SH-8 | Chân Explorer | Lùi vào 16 px, `border-top`, pt 8, «Updated 7s ago» 12/500 ink-2, icon refresh 16 | Hết bề ngang, cao 30, 10.5 ink-3, có vòng đếm ngược | `.sh-upd{margin:0 var(--s-6);padding:var(--s-4) 0 var(--s-6);height:auto;font-size:12px;color:var(--ink-2)}` (sh.css:136). Giữ vòng đếm ngược | A | S |
| SH-9 | Thanh tab | Cao 48, padding 0 16, nền `rgba(19,19,22,.8)` + blur, bóng `.stitch-header`, nút giữa theo chiều dọc | `.sh-tabs` cao 42, padding 6 6 0, nền `--rail` + kpi-grad, không bóng, tab bám đáy | `.sh-tabs{min-height:48px;align-items:center;padding:0 var(--s-6);background:var(--glass);box-shadow:var(--fr-header-shadow);position:relative;z-index:2}`, `.sh-tabs .btn{margin-bottom:0}`. Bỏ sh.css:311. `--glass` = `#131316D9`, gần zip. Không thêm blur (xterm đặc nằm dưới) | A | S |
| SH-10 | Tab | Viên radius 12, cao 26, padding 4/16, 12/500. Tab đang mở nền `#1E1F23` + viền + chấm trắng; tab khác trong suốt ink-2 | Kiểu tab trình duyệt: cao 32, radius `8 8 0 0`, không viền dưới. Tab đang mở nền `--bg` liền terminal (`top:1px`), 11.5/400 | `.sh-tab{height:26px;border-radius:var(--r-4);border-bottom:1px solid transparent;font-size:12px;font-weight:500}`, `.sh-tab.on{top:0;background:var(--surface-2);border-color:var(--line)}` (sh.css:174–177). **Ngược với F-SH2 của W6** (tab liền terminal). Chỉ sửa CSS, test khoá không đọc. Kiểm tab tệp, chấm dirty, nút ×, `.sh-new`, `.sh-pc` | A | M |
| SH-11 | Ask Claude / Detach | Viên `radius 9999`, cao 26, padding 4/16, 12/500. Ask: nền `#27282E` viền chữ ink. Detach: nền `#1E1F23` viền chữ ink-2 | `.btn.sm.ghost` trong suốt, 11.5 | `.sh-tabs [data-claude],.sh-tabs [data-detach]{border-radius:var(--r-full);border-color:var(--line);padding:0 var(--s-6);font-size:12px}`, `.sh-tabs [data-claude]{background:var(--surface-3);color:var(--ink)}`, `.sh-tabs [data-detach]{background:var(--surface-2)}` (DOM sh.js:281). Nút Clear (thùng rác) giữ ghost | A | S |
| SH-12 | Lề terminal | Padding 24, nền `rgba(9,9,11,.9)` | `.sh-xt` padding 8/16, nền `#0B0B0D` | `.sh-xt{padding:var(--s-8)}` (sh.css:244). FitAddon đo phần trong lề nên số cột tự tính lại. Màu nền giữ (xterm vẽ nền inline) | A | S |
| SH-13 | Cửa sổ tách `/ssh/tach` | Zip không có. Theo từ vựng zip là `.stitch-header` | `.dau` cao 28, nền `--surface`; `#khung>.xt` padding 12/16 | Thêm khối Frost cuối `man/ssh/trang/tach/tach.css`: `html[data-theme="frost"] .dau{background:var(--glass);box-shadow:var(--fr-header-shadow)}` và `html[data-theme="frost"] #khung>.xt{padding:24px}` (tach.css:3,10; token `--fr-*` đã có vì trang nạp CSS chung) | A | S |
| SH-C1 | Thanh prompt có rim, vân và bóng glow-violet; khối output bo 16 | Có | Đây là chữ TUI trong xterm, không phải khung app | Không chép | C | – |
| SH-C2 | Tuyết trên màn SSH | 3 hạt ở dải đáy | ~~Ẩn trên SSH~~ 2026-12-15: rơi đè terminal, không bắt chuột | D-F3 đảo (phương án B, người dùng gật) | C | – |
| SH-C3 | Bề ngang Explorer | 256 | 300, kéo được (`--sh-w`) | Người dùng tự chỉnh | C | – |
| SH-C4 | Nút ở Explorer (Find, ẩn dotfile, ⋯, back/up, bút chì, vòng đếm), nút ẩn Explorer trên hàng tab, nút Clear, số Ports | Zip chỉ có kính lúp và refresh | Có | Tính năng Jig | C | – |
| SH-C5 | Editor CodeMirror, hàng đầu tệp, menu Host, menu chuột phải, màn trống «No terminal open» | Zip không có | `.sh-ed`/`.sh-fh` nền `#16171B`, lề số dòng `#0B0B0D`. Menu dùng `--fr-hi-*` (cùng số với stitch-glow-violet). `.sh-empty-ico` có `--glow` | Giữ. Tuỳ chọn để hợp với terminal: `.sh-ed{background:var(--bg)}`, `.sh-fh{background:var(--glass)}` | C | – |

---

## 3. Phần chung ảnh hưởng nhiều đến Setup và SSH (báo nhóm chung, không thuộc bảng trên)
- **Hình rim tuyết** (`--fr-rim-a`, `--fr-rim-b`, `--fr-deco-*` ở `ui/theme/frost.css`, chủ là jig-svc-vo).
  - Zip: SnowbankRim là **một dải trắng liền** cao 10 px, `fill-opacity .82`, mép dưới sóng dài (path `C910,8 830,1 740,5 …`).
  - Jig: chuỗi gợn tròn lặp mỗi 46 px và 130 px, nhìn như răng cưa.
  - Setup có 2–6 thẻ mỗi tab nên lệch này thấy rõ nhất ở đây. Nên vẽ lại bằng một hai `radial-gradient` rất rộng không lặp (vd 400–700 px × 10 px) đặt trên một dải `linear-gradient` 3 px.
- **Bẫy trong hợp đồng** (`ui/README.md:68`: «Bỏ rim/vân trên một thẻ: `--fr-deco-img: none`»).
  - Đặt như vậy, `background-image` chỉ còn 2 lớp (`none`, `--fr-card-grad`), nhưng `background-size`, `-position`, `-repeat` vẫn là danh sách 11 mục. Lớp gradient của thẻ nhận mục thứ hai: `130px 10px`, `31px 0`, `repeat-x`. Kết quả là thẻ mất gradient, chỉ còn một dải 10 px ở đỉnh.
  - Đã thử trên mock (`dc-ss/thu-deco.cjs`): computed `background-image: none, linear-gradient(165deg …)` với size `46px 10px, 130px 10px, …`.
  - Cần sửa README, hoặc cho `.card` dùng `--fr-deco-size`/`-pos`/`-rep` tương ứng khi tắt.
- **`.card`:** radius 24 (Jig 16), padding 24.
- **`.input`:** nền `#09090B` (lõm), radius 12, cao 38.
- **`.btn`:** dạng viên `radius 9999` cho nút phụ.
- **`.page-head`:** ô icon 48×48 radius 16, icon 24; h1 24 px/600. Jig: 40×40 radius 12, h1 22.
- **Cột nội dung** `max-width` 1152 (zip `max-w-6xl`). Jig đang rộng 1320 ở 1440, nên Setup đang rộng hơn zip 168 px.
- **Font** Red Hat Display / Instrument Sans / Source Code Pro: D-F5 giữ font hệ thống.

## 4. Tổng
- **Setup:** A 15 (ST-1…ST-15; ST-2, ST-10, ST-12, ST-15 phụ thuộc phần chung), B 0, C 7.
- **SSH:** A 13 (SH-1…SH-13), B 0, C 5.
- **Test bị chạm:** không có (A chỉ thêm hoặc bỏ luật dưới `html[data-theme="frost"]`).
- **Nên thử sau khi sửa:**
  - Chạy lại `man/setup/tests/*`, `man/ssh/tests/ssh_frost.test.cjs`, `tests/ssh_trang.test.cjs`, `tests/kiem_mau.py` (luật mới chỉ dùng `var(--…)` và `color-mix`, không mã màu thô).
  - Mock 8361: chụp lại 7 tab Setup, rồi SSH lúc trống, có terminal, có tệp, và cửa sổ tách.

## 5. Câu hỏi cho Authority
1. ST-1: bỏ vòng tiến độ, thay bằng chấm xanh như zip (chấm luôn xanh, kể cả khi 10/15)?
2. SH-10: đổi tab SSH sang dạng viên như zip, bỏ kiểu tab liền terminal mà W6 đã chọn (F-SH2)?
3. SH-3 và ST-14: SSH không còn rim nào (zip chỉ đặt rim trong chữ terminal)? Thẻ Connections: vạch trạng thái xuống đáy hay bỏ rim?

# XÉT theme Frost — nhóm màn B: Secrets · Setup · API · SSH (2026-12-14)

Kiểu: XÉT, chỉ đọc. Không sửa mã, không commit. Người xét đóng vai `jig-svc-secret`, `jig-svc-setup`, `jig-svc-api`, `jig-svc-ssh`.
Nguồn đối chiếu: `ui/theme/midnight.css`, `ui/ui.css`, `ui/jig.js`, `ui/chung.js`, `cau/pages.py`, `man/{secret,setup,api,ssh}/trang/**` (trừ vendor), test `man/*/tests/*`,
thiết kế `../zip/src/index.css`, `../zip/src/components/FrostAccents.tsx`, `../zip/src/views/{Secrets,Setup,Api,Ssh}View.tsx`.

Quy ước phân loại:
- **(a)** tự đổi qua token, không cần làm gì ở màn.
- **(b)** đi qua token nhưng hình dáng hiệu ứng phụ thuộc giá trị frost của `--glow`, `--accent-grad`, `--accent-2`, `--run`, `--selection`, `--skeleton-*`, `--overlay`, `--glass`, `--t-dong`… Cần chọn giá trị trong `frost.css`, rồi nhìn tận mắt. Với vài chỗ cần thêm luật `html[data-theme="frost"]` trong CSS của màn.
- **(c)** hỏng hoặc không thấy được dưới frost nếu chỉ thêm `frost.css`.

---

## 0. Phần chung (chạm cả bốn màn, không thuộc màn nào)

Các điểm này quyết định màn có đổi được theme lúc chạy hay không. Chủ: `ui/**` và `shell.html` thuộc `jig-svc-vo`, `cau/pages.py` thuộc lõi (`.shield/chu.toml:27,39-40`).

| # | Hiện trạng | Hậu quả cho màn B | Đề xuất (chủ) |
|---|---|---|---|
| X1 | `cau/pages.py:11` chỉ đọc `theme/midnight.css`. Trang màn có `data-theme="midnight"` viết cứng (`man/{secret,setup,api}/trang/*.html:1`, `man/ssh/trang/sh.html:1`). | `frost.css` không vào trang nào. | `THEME` ghép mọi `ui/theme/*.css`. Đặt `data-theme` trước lần vẽ đầu (chung.js đọc `jig-giao-dien.ten_theme`). (lõi + vo) |
| X2 | `JIG.setTheme` chưa có (`man/setup/trang/setup.js:322` dò `typeof JIG.setTheme`). | Thẻ Frost ở Setup luôn «Coming soon». | `JIG.setTheme(id)` đặt `data-theme` cho shell và mọi iframe đã nạp, ghi `ten_theme`, phát sự kiện `jig:theme`. (vo) |
| X3 | `gdSua` (`ui/chung.js:159-160`) chỉ giữ theme/co/font/tco/rail/ben/thu_tu: bỏ `ten_theme`, `motion`, `snow`. `gdNghe` (`:164`) gọi callback bằng bản đã lọc. | Màn nghe `gdNghe` (sh.js:1468, pty.js:290) không biết theme đổi. `st-calm` chỉ đọc lúc render (`ui/jig.js:497`), màn khác không đổi tới khi nạp lại. | `gdSua` giữ thêm `ten_theme` (regex id), `motion`, `snow` (bool). (vo) |
| X4 | `@media (prefers-reduced-motion)` ép `animation-duration:1ms!important` (`ui/ui.css:26`). | Một hiệu ứng tuyết `infinite` mà không tự tắt sẽ chạy 1 ms mỗi vòng, tức là nháy liên tục. `!important` ở `@layer ui` thắng `@layer man`. | Luật tuyết phải đặt `animation:none` (tên = none) trong reduced-motion và `body.st-calm`, như zip `index.css:275-280`. (vo) |
| X5 | `kiem_mau.py` cấm mã màu thô ngoài `ui/theme/`. `kiem_icon.py` cấm `<svg` viết tay và `data:image/svg` trong `man/*/trang`. | `SnowbankRim`, `FrostVeins` (SVG, `#FFFFFF`, `#D4D4D8` trong FrostAccents.tsx:25-57) **không chép thẳng được** vào CSS màn. | Vẽ lại bằng gradient CSS và token, xem mẫu ở §6 từng màn. |
| X6 | Tương phản chỉ kiểm Midnight: `tests/ui_kiem.py:102` `light = dark = midnight()`. | Frost có `--ink-3` hay `--tm-*` dưới 4.5:1 mà test vẫn xanh. | Mở AC-56 cho mọi tệp `ui/theme/*.css`. (vo) |
| X7 | Tuyết đặt ở đâu? zip: một lớp `fixed bottom-0 h-72 z-0` nằm sau `main z-10` (App.tsx:617-805). Jig: mỗi màn là một iframe nền đục (`body{background:var(--bg-grad)}`, ui.css:16). | Lớp tuyết ở shell sẽ bị iframe che, hoặc nếu nổi lên trên thì rơi đè lên terminal và bảng. | Đặt tuyết **trong từng trang màn**: `html[data-theme="frost"] body::before`, fixed đáy, z 0, `.view` z 1. Trang `.view.full` (SSH) tắt (§SSH). iframe ẩn đã `display:none` (shell.html:45), nên hoạt ảnh của màn không hiện bị dừng, không tốn CPU. (vo) |
| X8 | «Midnight thành đen» hay «hai theme = dark/light»? Zip Setup › Appearance chỉ có **dark / light** (SetupView.tsx:370-381) và công tắc snowfall. Lời người dùng nói «2 theme… chuyển hẳn về đen». | Nếu theme thứ hai là **light**: thêm khoảng 15 mục (c) ở màn B (bóng đen, `--tm-*` sáng, `.sh-html` nền `--brand-tile`, D-26 app luôn darkAqua, `color-scheme`). | **Câu hỏi Q1 cho Authority**, phải chốt trước khi lập plan. Báo cáo này giả định: hai theme đều tối, Frost = zinc đen + trắng; Midnight hoặc giữ nguyên hoặc khử xanh. |

Chỗ giả định nền navy trong token (đổi trong `frost.css`, màn không phải sửa):
`--overlay #050812CC`, `--glass #121A33E6`, `--skeleton-a/b` navy, `--scroll #2C3A63`, `--selection #7C8CFF55`, `--line-focus #7C8CFF`, `--idle #6E7896`, `--brand-tile #E8ECF8`, `--t-dong`/`--t-chon` (alpha indigo), `--tm-black #2C3A63`, `--tm-selectionBackground #34466F`, `--glow` (indigo), `--accent-grad` (indigo→tím→teal), `--ws-1 #7C8CFF`.
`color-mix(in srgb, var(--x) N%, transparent)` trong màn B đều trộn với `transparent`, `--line` hoặc `--bg`, nên tự đúng dưới theme khác. Không có canvas vẽ màu, không có SVG tô màu thô. Canvas duy nhất (`setup.js:366`) chỉ đo font.

---

## 1. Secrets (`jig-svc-secret`): `man/secret/trang/sm.{css,js}`

Trang Midnight là `sm.*` (`man/secret/cau/__init__.py:14,24`). Trang 1.22 `/secret?cu=1` (`secret.*`) không còn chỗ nào trong `sm.js` mở tới, html không có `data-theme`, nên luôn Midnight. Trang này không có hoạt ảnh nào. Ngoài phạm vi, chỉ ghi để biết.

### 1.1 Kiểm kê hoạt ảnh

| Tên | tệp:dòng | Kích hoạt | Token | Loại | Đề xuất |
|---|---|---|---|---|---|
| viewIn | ui/ui.css:47-48 | nạp màn (`.view>*`) | — | a | — |
| tabs ink trượt | ui/ui.css:99; jig.js:203-207; sm.js:70-73 | đổi tab Secrets/Compare/Matrix/Push/Files | --accent-grad, --glow | b | frost: grad trắng→#D4D4D8, glow trắng mờ |
| seg pill (bộ lọc env, env Push) | ui/ui.css:100-103; sm.js:96-109, 1045-1051 | bấm env | --surface-3, --line-strong, --shadow-1 | a | — |
| smSwap | sm.css:15-16; sm.js:199 | chọn profile khác | --glow → --shadow-1 | b | glow trắng sương |
| sm-pick viền/vòng | sm.css:17-19 | rê chuột, mở menu | --accent, --accent-soft | b | viền trắng, vòng trắng 12% |
| sm-chev xoay | sm.css:24-25 | mở/đóng menu profile | --ink-3 | a | — |
| smMenu vào/ra | sm.css:42-44; sm.js:176-195 | mở/đóng menu profile | --surface-2, --shadow-3 | a | — |
| sm-opt rowIn so le 30 ms | sm.css:46-48; sm.js:180 | menu mở | --accent-soft (.on), --surface-3 (hover) | b | .on ≈ hover dưới frost; dấu tick vẫn phân biệt |
| sm-rot (spin icon refresh) | sm.css:5; sm.js:165-167 | bấm làm mới profile | — | a | — |
| sm-sess transition, .sm-sess-run | sm.css:31,36; sm.js:211-212 | Sign in | --run, --run-soft | b | theo quyết định --run (Q2) |
| .spin | ui/ui.css:179-180; sm.js:212, 561, 974, 1081 | đang chạy | --run, --run-soft | b | như trên |
| smDone | sm.css:38-39; sm.js:228 | đăng nhập SSO xong | --ok-soft, --surface | a | — |
| sm-gate rowIn | sm.css:58 | profile hết hạn/chưa có | --warn-soft | a | — |
| sm-signin rowIn | sm.css:62 | thẻ đăng nhập | — | a | — |
| sm-signin-ring spin (open 1.1 s, wait 1.8 s) | sm.css:65-66; sm.js:235 | pha open / wait | --run, --run-soft, **--accent-2** | b | frost --accent-2 = #D4D4D8; hai pha vẫn khác màu |
| sm-code pop so le 40 ms | sm.css:68; sm.js:238 | hiện mã thiết bị | --surface-2 | a | — |
| skel shimmer | ui/ui.css:177-178; sm.js:255, 413, 699, 1064, 1113, 1142 | đang tải | --skeleton-a/b | b | frost: #16171B / #27282E |
| stagger rowIn | ui/ui.css:118-119; sm.js:301, 360, 437-438, 509/521, 773, 1005, 1073, 1106, 1118 | danh sách vẽ | — | a | — |
| sm-busy + smBar | sm.css:86-90; sm.js:332 | Fetch một secret | --accent-soft, --accent-grad, --glow | b | vệt trắng; xem có lẫn vào nền xám không |
| flash | ui/ui.css:120-121; sm.js:340, 554 | hàng vừa fetch; chi tiết ô matrix | --accent-soft | b | chớp trắng 12% |
| sm-mx-c phóng to khi rê, .on | sm.css:122-128; sm.js:537 | rê/bấm ô matrix | --line-strong, --line-focus | b | vòng `--line-focus` trắng |
| smScan | sm.css:129-130; sm.js:562-570 | Compare with code (matrix) | opacity | a | — |
| sm-out (rowIn ngược) | sm.css:146; sm.js:1132 | xoá tệp (Files) | — | a | — |
| sm-fl-tw xoay | sm.css:183-184; sm.js:796 | thu/mở thẻ Fill | — | a | — |
| sm-keys transition | sm.css:82-83 | rê nút keys | --accent | b | viền trắng |
| drawer slideIn/fade | ui/ui.css:158-161; sm.js:354, 672 | ngăn kéo Keys, Fill/Compare | --overlay, --shadow-3 | b | --overlay navy → đen |
| modal pop/fade | ui/ui.css:144-148 | Add missing, confirm, guard | --overlay | b | như trên |
| popover agPopIn | ui/ui.css:231-233; sm.js:617 | menu Generate | --glass | b | --glass navy → #131316E6 |
| toast | ui/ui.css:166-169 | mọi thông báo | --glass | b | như trên |
| .btn / .btn.primary | ui/ui.css:66-72 | rê, bấm | --accent-grad, --on-accent, --glow | b | nút chính nền trắng, chữ #09090B |
| .check | ui/ui.css:129-133 | tick Push/Files | --accent, --on-accent | b | ô trắng, dấu tích đen; nhìn đạt |
| tooltip fade | ui/ui.css:186 | rê [data-tip] | --surface-3 | a | — |

### 1.2 (c) và bẫy
- Không có mục (c) nào chỉ do token: màn này đi hết qua token.
- **Bẫy khi trang trí:** zip đặt `overflow-hidden` trên banner profile (SecretsView.tsx:111). `.sm-prof` của Jig chứa `.sm-menu` absolute rơi xuống dưới (sm.css:14, 42). Thêm `overflow:hidden` là menu bị cắt. Viền tuyết phải là `::before` bo theo góc, không cắt.

### 1.3 Trang trí frost đề xuất (trong `sm.css`, phẳng, không lồng CSS)
```css
html[data-theme="frost"] .sm-prof::before{content:"";position:absolute;left:0;right:0;top:0;height:7px;border-radius:var(--r-4) var(--r-4) 0 0;pointer-events:none;
  background:radial-gradient(14px 5px at 50% 0,color-mix(in srgb,var(--ink) 82%,transparent) 96%,transparent) 0 0/28px 6px repeat-x,
             linear-gradient(color-mix(in srgb,var(--ink) 82%,transparent),color-mix(in srgb,var(--ink) 82%,transparent)) 0 0/100% 2px no-repeat}
html[data-theme="frost"] .sm-prof::after{content:"";position:absolute;top:0;right:0;width:160px;height:112px;pointer-events:none;opacity:.25;
  background:linear-gradient(152deg,transparent 49.5%,var(--accent-2) 50%,transparent 50.5%) 100% 0/120px 60px no-repeat,
             linear-gradient(118deg,transparent 49.5%,var(--accent-2) 50%,transparent 50.5%) 70% 20px/60px 40px no-repeat}
html[data-theme="frost"] .sm-signin::before{/* như .sm-prof::before */}
html[data-theme="frost"] .sm-prof .btn.primary,html[data-theme="frost"] .sm-pfoot .btn.primary{box-shadow:0 6px 20px -4px color-mix(in srgb,var(--ink) 24%,transparent),var(--shadow-1)}
```
Thẻ `.card` (zip `stitch-card`), `.modal` (`stitch-glow-violet`) nên làm **một lần ở `ui/ui.css`** (vo), không lặp ở màn.

### 1.4 Test có thể đỏ
- `sm_trang.test.cjs:103-106` (AC-311): mọi selector prototype phải còn. Chỉ **thêm** luật frost thì xanh.
- `sm_midnight.py` soi chuỗi trong `sm.js` (lát keysDrawer…). Không chạm nếu không sửa JS.
- `tests/kiem_mau.py`: luật frost dùng `rgba(255,255,255,.06)` như zip là đỏ. Phải viết bằng `color-mix(…var(--ink) N%, transparent)`.
- e2e `e2e_sm_*_wk.sh` chỉ đặt «theme dark» của WebKit, không chạm.

### 1.5 AC đề xuất
- **AC-F-SM1** (S): dưới `data-theme=frost`, `.sm-prof` có viền tuyết, menu profile mở vẫn thấy đủ (không bị cắt). *Falsifier:* thêm `overflow:hidden` vào `.sm-prof`, hoặc bỏ `::before` frost. e2e đo `getBoundingClientRect` của `.sm-menu` không bị cắt và `getComputedStyle(.sm-prof,'::before').content !== 'none'`.
- **AC-F-SM2** (S): đổi theme lúc màn đang mở và đang chạy smBar hoặc sm-signin-ring thì hoạt ảnh vẫn chạy tiếp, màu đổi trong ≤ 1 khung, không nạp lại iframe (dấu `window.__cu` còn). *Falsifier:* `JIG.setTheme` dùng `location.reload()` cho iframe.

### 1.6 Kịch bản trải nghiệm tay (Secrets)
Dữ liệu giả: `make do-1-1 MAN=secret TRANG_THAI=<x>` dùng `man/secret/tests/trang_thai.cjs` (page.route giả /sm/*), có các trạng thái `ok`, `menu`, `expired`, `none`, `signin-open`, `signin-wait`, `keys-ok`, `keys-miss`, `fetch`, `cmp`, `matrix`, `matrix-cell`, `push`, `push-lock`, `files`. Mỗi bước làm hai lần, ở Midnight rồi ở Frost, rồi đổi theme **giữa chừng**.
1. tabs ink: bấm lần lượt 5 tab. Nhìn vạch trượt và glow.
2. smSwap, sm-chev, smMenu, sm-opt: trạng thái `menu`. Bấm `[data-pick]`, chọn profile khác, nhìn banner chớp viền. Mở lại menu, bấm ngoài để đóng.
3. sm-gate: trạng thái `expired`, `none`.
4. sm-signin-ring hai pha, sm-code pop, smDone: `signin-open`, rồi `signin-wait` (mã thiết bị). Đăng nhập xong thì viền phiên chớp xanh lá.
5. skel và stagger: nạp lại màn (cầu chậm, `page.route` trễ 1 s).
6. sm-busy, smBar, flash: `fetch` (bấm Fetch một hàng).
7. Keys drawer slideIn: `keys-ok`, `keys-miss`.
8. Compare envs stagger, skel: `cmp`.
9. Matrix: rê ô (phóng to), bấm ô (`.on` và flash chi tiết), bấm Compare with code (smScan nháy 2 lần): `matrix`, `matrix-cell`.
10. Push: seg env, tick `.check`, `.spin` khi đẩy: `push`, `push-lock`.
11. Files: xoá một tệp thì thấy sm-out: `files`.
12. Fill secrets drawer: thu/mở thẻ (sm-fl-tw).
13. Motion = Calm: stagger và viewIn phải tắt, smBar và spin vẫn chạy.

---

## 2. Setup (`jig-svc-setup`): `man/setup/trang/setup.{css,js}`, `man/setup/cau/midnight.py`

### 2.1 Kiểm kê hoạt ảnh

| Tên | tệp:dòng | Kích hoạt | Token | Loại | Đề xuất |
|---|---|---|---|---|---|
| viewIn | ui/ui.css:47 | nạp | — | a | — |
| st-ring (vòng sẵn sàng) | setup.css:11; setup.js:236 | số kết nối sẵn sàng đổi | --ok, --surface-3 | a | — |
| st-nav-ink trượt + vạch grad | setup.css:15-16; setup.js:154-162, 569 | đổi tab trái | --surface-3, --accent-grad, --glow | b | grad trắng, glow trắng |
| st-nav button/icon | setup.css:17-22 | rê, chọn | --accent-soft, --accent-ink | b | — |
| st-nav-badge.dirty pulse | setup.css:29; setup.js:230 | có nháp chưa lưu | --warn | a | — |
| stIn (st-pane) | setup.css:32-33; setup.js:161 | đổi tab | — | a | — |
| stagger-child, trễ thẻ 50/100/150 ms | setup.css:56-57 | vẽ tab | — | a | — |
| stBar (thanh lưu) | setup.css:62-65; setup.js:166 | có thay đổi | --glass, --warn | b | --glass |
| st-ws-row rowIn | setup.css:80; setup.js:299 | tab Workspaces | — | a | — |
| st-scan stIn, spin theo env, st-scan-bar | setup.css:119-130; setup.js:786-811 | dò repo/env của Project | --c env, --run | b | --run (Q2) |
| st-conn nhấc lên khi rê, logo xoay | setup.css:135-136, 149-150 | rê thẻ Connections | --shadow-2 | a | — |
| stScan (vệt chạy ở đỉnh thẻ đang Test) | setup.css:140-141; setup.js:383, 407 | Test kết nối | --run | b | frost có thể đổi vệt thành trắng sương (§2.3) |
| st-c-ok/err ::before glow | setup.css:138-139 | kết quả | --glow-ok, --glow-err | a | — |
| stOk (st-pulse-ok) | setup.css:165-166, 325; setup.js:458, 493, 517 | Test đạt | --ok | a | — |
| stShake | setup.css:167-168; setup.js:190, 198, 458, 559 | Test hỏng, địa chỉ sai, bấm thẻ theme Coming soon | — | a | — |
| st-prod live, st-meter | setup.css:178-183 | phiên PROD bật, đếm giờ | --err-soft, --glow-err | a | — |
| flash thẻ sau Save | ui/ui.css:120; setup.js:206 | lưu xong | --accent-soft | b | — |
| st-theme rowIn, nhấc khi rê, .on glow | setup.css:188-190; setup.js:328 | tab Appearance | --accent, --glow | b | viền trắng + glow sương |
| st-seg transition | setup.css:221 | đổi Size/Motion/Layout | --surface-3 | a | — |
| st-preview: badge run + dot pulse | ui/ui.css:91-92; setup.js:332 | Appearance | --run, --glow-run | b | — |
| stBlink (con trỏ terminal mẫu) | setup.css:229-230; setup.js:337 | Appearance › Terminal | **--accent-2** | b | --accent-2 = #D4D4D8 |
| st-tool-row rowIn | setup.css:235; setup.js:418 | tab Tools | --warn-soft (miss) | a | — |
| st-share-list, st-part, st-ep-cell | setup.css:257, 280, 306 | Sharing; tách NP/PROD | — | a | — |
| st-ep-st fade, st-ep-err fade | setup.css:292-293; setup.js:446 | kết quả Test ô địa chỉ | — | a | — |
| .switch knob spring | ui/ui.css:134-136 | công tắc | --accent, --on-accent | b | nền trắng, núm đen: đạt |
| modal, toast | ui/ui.css:144-169 | đổi mã, Sign in PROD, cài công cụ | --overlay, --glass | b | — |

### 2.2 (c): thẻ chọn theme

1. **Preview của thẻ vẽ bằng token của theme ĐANG áp, không phải của theme trên thẻ.** `.st-th-midnight .st-th-prev{background:var(--bg-grad)}`, `.r{var(--rail)}`, `.b{var(--accent-grad)}`… (setup.css:202-206). Dưới frost, thẻ Midnight vẽ màu frost, hai thẻ trông như nhau. Thẻ `st-th-frost` không có luật nào, nên preview là hộp rỗng.
   *Sửa:* cho phần preview mang theme riêng, ví dụ `<span class="st-th-prev" data-theme-scope="midnight">`. Tệp theme khai thêm selector `[data-theme-scope="<id>"]` bên cạnh `html[data-theme="<id>"]` (kiem_mau.py chỉ đòi có `html[data-theme=…]`, thêm selector vẫn qua). Khi đó luật `.st-th-<id>` của thẻ nào cũng đọc đúng token của theme đó. Tệp theme thuộc vo. Nếu vo không đồng ý: thêm token preview `--pv-*` vào **mọi** tệp theme (nặng hơn).
   Luật mới trong setup.css: `.st-th-frost .st-th-prev{background:var(--bg-grad)}` `.st-th-frost .r{background:var(--rail)}` `.st-th-frost .c1,.st-th-frost .c2{background:var(--surface-2);border:1px solid var(--line)}` `.st-th-frost .b{background:var(--accent-grad)}`, cộng vài chấm tuyết bằng `radial-gradient(var(--ink) 1px,transparent 1.5px)` trên `.st-th-prev`.
2. **Thẻ Frost không chọn được** khi chưa có X1 và X2: `can(id)` (setup.js:322) đòi `JIG.setTheme`. Đây là đúng thiết kế (D-41), nhưng nó chặn toàn bộ AC.
3. **Tên và mô tả**: theme ngoài ba thẻ prototype lấy `name = stem.capitalize()` (`midnight.py:656-658`), `sub = "ui/theme/frost.css"` (setup.js:324). Cần một mục riêng `{id:'frost', name:'Frost', sub:'Black zinc, white frost, snowfall'}`, **chỉ hiện khi `M.themes` có frost**, để test AC-305 vẫn xanh. Nếu Midnight bị khử xanh thì sub «Deep navy, indigo glow» (setup.js:323) phải đổi, ví dụ thành «Black, indigo glow», tuỳ Q1.
4. **Công tắc Snowfall**: lưu `snow: true|false` trong `jig-giao-dien` qua `lookSet` (setup.js:28-34). lookSet ghi bản thô nên giữ được khoá, và phát `jig-gd`; các iframe khác nhận qua sự kiện `storage`. Nhưng `gdDoc`/`gdNghe` (chung.js) bỏ khoá này, xem X3. Không gửi khoá này qua `giaoDien` của app: app không cần. Hành vi đề xuất:
   - chỉ có tác dụng khi theme = frost;
   - mặc định bật;
   - Motion = Calm hoặc reduced-motion thì tuyết đứng yên, mờ 0.35 như zip.
   - Hàng hiện ở thẻ «Text and motion». Bị `disabled` kèm `data-tip="Frost theme only"` khi theme khác (theo cách M-K3).
5. `st-calm` chỉ bật ở iframe Setup (setup.js:33). Màn khác chỉ nhận khi nạp lại (jig.js:497). Đây là lỗi có sẵn. Với Snowfall thì thành rõ: tắt tuyết ở Setup mà màn khác vẫn rơi. Cần X3 cộng một bộ nghe ở `jig.js` (vo).

### 2.3 Trang trí frost đề xuất (setup.css)
```css
html[data-theme="frost"] .st-card{position:relative}
html[data-theme="frost"] .st-card::before{/* viền tuyết như §1.3 */}
html[data-theme="frost"] .st-stack>.st-card:first-child::after{/* vân sương như §1.3 */}
html[data-theme="frost"] .st-nav{background:linear-gradient(165deg,var(--surface-2),var(--surface));box-shadow:var(--shadow-2)}
html[data-theme="frost"] .st-theme.on{box-shadow:0 0 0 1px var(--accent),0 12px 28px -10px color-mix(in srgb,var(--ink) 18%,transparent)}
html[data-theme="frost"] .st-conn.st-c-run::before{background-image:linear-gradient(90deg,transparent,var(--accent-2),transparent)}
```
`.st-card` có `overflow:hidden` (setup.css:35), nên viền tuyết nằm gọn trong thẻ, không có bẫy như Secrets.

### 2.4 Test có thể đỏ
- `setup_proto.test.cjs` (so 1:1 với prototype ở tab `appearance`, :59): có hàng Snowfall thì sinh `chi_app anatomy` và `nhan | Snowfall…`. Đổi chữ «Deep navy, indigo glow» thì sinh `nhan | Deep navy, indigo glow` (chi_proto). Cả hai **đỏ** nếu không thêm mã miễn trừ mới (M-ST19, M-ST20) vào `MIEN` và vào §9 của PRD midnight (`AC-308` kiểm mã có trong §9). Thẻ Frost không làm đỏ vì fixture `themes` chỉ có midnight (`setup_dom.cjs:64`).
- `setup_midnight.test.cjs:541, 547, 553` khoá đúng danh sách thẻ `[Midnight, Daylight, Phosphor(, Ocean)]`. Frost viết cứng luôn hiện là **đỏ**. Chỉ hiện khi `M.themes` có thì xanh.
- `setup_midnight.test.cjs:493-527`: `lookSet` gửi `{theme, co}` cho app, test so `deepEqual`. Thêm khoá `snow` vào postMessage là **đỏ**, nên không gửi.
- `setup_cau.py:70` chỉ kiểm có khoá `themes`: xanh.

### 2.5 AC đề xuất
- **AC-F-ST1** (M, cần X1, X2): có `ui/theme/frost.css` và `JIG.setTheme` thì thẻ «Frost» chọn được, hiện «In use». Bấm thì `jig-giao-dien.ten_theme='frost'` và mọi iframe đã nạp có `data-theme=frost` trong ≤ 300 ms, không nạp lại. *Falsifier:* bỏ `frost` khỏi `M.themes` mà thẻ vẫn chọn được; hoặc iframe SSH đã nạp vẫn `midnight`.
- **AC-F-ST2** (S): preview thẻ Midnight và thẻ Frost khác nhau dưới **cả hai** theme: màu nền tính được của `.st-th-midnight .st-th-prev` ≠ của `.st-th-frost .st-th-prev`, và giống nhau giữa hai theme. *Falsifier:* bỏ `data-theme-scope`, preview Midnight đổi theo theme đang dùng.
- **AC-F-ST3** (M): hàng «Snowfall» (`[data-look=snow]`). Tắt thì `jig-giao-dien.snow=false` và màn khác ≤ 1 s không còn lớp tuyết đang chạy (`getAnimations()` rỗng). Bật lại thì có. Theme ≠ frost thì hàng disabled. *Falsifier:* lưu `snow` qua `gdLuu` (bị `gdSua` bỏ); hoặc chỉ màn Setup tắt.
- **AC-F-ST4** (S): Motion = Calm thì tuyết dừng (không còn animation chạy, độ mờ ≤ 0.35); reduced-motion cũng vậy, và không nháy. *Falsifier:* luật tuyết chỉ đặt `animation-duration`.
- **AC-F-ST5** (S, tuỳ Q1): mô tả Midnight không còn chữ «navy» nếu Midnight bị khử xanh, kèm mã miễn trừ §9. *Falsifier:* `setup_proto` đỏ ở `nhan | Deep navy…`.

### 2.6 Kịch bản trải nghiệm tay (Setup)
Dữ liệu giả: `make do-1-1 MAN=setup TRANG_THAI=<x>` (`_mac_dinh`, `dirty`, `test-ok`, `test-loi`, `not-set`). Ảnh `/setup/m` thật đi qua `page.route`. Cần `ui/theme/frost.css` thật để `themes` có frost.
1. st-nav-ink: bấm lần lượt 7 tab, nhìn vạch grad và glow.
2. stIn và trễ thẻ: đổi tab nhanh hai lần liên tiếp.
3. `dirty`: sửa Display name. Thấy chấm vàng pulse trên tab, thanh lưu trồi lên (stBar), viền vàng «edited». Bấm Save thì thẻ flash.
4. `test-ok`, `test-loi`: Test ô Jenkins NON-PROD. Thấy vệt stScan rồi stOk (ok) hoặc stShake (lỗi), st-ep-st fade.
5. Connections: rê thẻ (nhấc lên, logo xoay). Test GitLab (vệt chạy ở đỉnh thẻ).
6. Workspaces: New workspace, chọn Project. Thấy st-scan với spin theo màu env và thanh tiến độ.
7. Security: Sign in to PROD (hộp confirm gõ PROD). Thẻ `.st-prod.live` đỏ, glow.
8. Appearance:
   - rê thẻ theme (nhấc lên);
   - bấm Phosphor (Coming soon: rung, toast);
   - bấm Frost thì cả app đổi theme;
   - bấm Midnight thì đổi về;
   - đổi Motion Full/Calm;
   - nhìn con trỏ nhấp nháy ở mẫu terminal;
   - bật/tắt Snowfall rồi sang màn Jenkins/Secrets xem tuyết.
9. Đổi theme khi thanh lưu đang mở: thanh không mất, nháp còn.

---

## 3. API (`jig-svc-api`): `man/api/trang/api.{css,js}`

### 3.1 Kiểm kê hoạt ảnh

| Tên | tệp:dòng | Kích hoạt | Token | Loại | Đề xuất |
|---|---|---|---|---|---|
| viewIn | ui/ui.css:47 | nạp | — | a | — |
| envTabs pill | ui/ui.css:100-103; jig.js:173-194; api.js:118 | đổi env | --surface-3 | a | — |
| seg Project pill | api.js:594-600 | workspace nhiều Project | --surface-3 | a | — |
| tabs ink (Params/Headers/Body/Rules…) | ui/ui.css:99; api.js:274 | đổi tab request | --accent-grad, --glow | b | — |
| ap-car xoay + ap-kids mở (grid-rows) | api.css:20-21, 26-28; api.js:236 | bấm thư mục | — | a | — |
| ap-run hiện khi rê | api.css:22-25 | rê thư mục | --ok-ink, --ok-soft | a | — |
| ap-r transition, .on | api.css:29-31 | chọn request | --accent-soft, --accent | b | vạch trắng bên trái: đạt |
| skel shimmer | ui/ui.css:177; api.js:215, 510, 569 | tải cây; đang gửi; luồng | --skeleton-* | b | — |
| .spin (Send, trạng thái cây) | ui/ui.css:179; api.js:251, 475, 549 | đang gửi | --run | b | Q2 |
| .dot ok/err trên cây | ui/ui.css:89-90; api.js:251 | kết quả gửi | --glow-ok/err | a | — |
| apProg (vệt trên đầu Response) | api.css:64-65; api.js:510, 569 | đang gửi, đang chạy luồng | --accent, **--accent-2** | b | trắng → #D4D4D8 |
| ap-code-b pop | api.css:63; api.js:516, 579 | có mã HTTP, kết quả luồng | badge ok/warn/err | a | — |
| ap-json fade | api.css:71; api.js:518, 577 | hiện thân response | ink-2, .j-* | a | — |
| shFloatAp (logo Postman nổi) | api.css:76-78; api.js:512 | chưa gửi | — | a | — |
| ap-url focus ring | api.css:95 | gõ đường dẫn | --accent, --accent-soft | b | — |
| .btn.primary Send + kbd | ui/ui.css:71-72; api.css:47 | rê/bấm Send | --accent-grad, --on-accent | b | xem Q3 |
| popover menu collection | ui/ui.css:231-233; api.js:183 | bấm tên collection | --glass | b | — |
| drawer API settings, modal Save/Import, confirm ghi | ui/ui.css:144-161; api.js:200, 403, 435, 449, 455 | — | --overlay | b | — |
| toast, tooltip | ui/ui.css:166-169, 186 | — | --glass | b | — |

### 3.2 (c)
- `.ap-coll-h>button:hover b{color:var(--accent-ink)}` (api.css:88). Chữ `b` vốn là `--ink`. Frost có `--accent-ink` ≈ `--ink` (trắng), nên rê chuột **không thấy đổi**. Đề xuất: `html[data-theme="frost"] .ap-coll-h>button:hover b{text-decoration:underline;text-underline-offset:3px}`.
- `.ap-f>svg` và `.ap-m-head` dùng `--accent-ink`, thành trắng như chữ. Icon thư mục vẫn thấy, HEAD vẫn đọc được: chấp nhận được, chỉ mất điểm nhấn.
- **Q3 cho Authority:** zip tô Send bằng tím `bg-action-merge #A78BFA` (ApiView.tsx:273), không phải nút trắng. Jig dùng `.btn.primary` chung. Nếu muốn giống zip: `html[data-theme="frost"] .ap-send{background:var(--run);color:var(--on-accent)}`. Tương phản #09090B trên #A78BFA khoảng 7.9:1, đạt. Nhưng điều này đi ngược ý «không còn tông xanh/tím» nếu Authority hiểu tím là xanh.

### 3.3 Trang trí frost (api.css)
`html[data-theme="frost"] .ap-res{position:relative}`, `.ap-res::before` viền tuyết, `.ap-res::after` vân sương (zip «Response Card», ApiView.tsx:408-410). `.ap-res` đã `overflow:hidden` (api.css:41), nên không có bẫy. `.ap-coll`, `.ap-req` thuộc `.card` chung (vo).

### 3.4 Test có thể đỏ
`api_trang.test.cjs:688-697`: đòi một số luật **nguyên văn** của prototype (`.ap-prog…`, `@keyframes apProg…`, `.ap-code-b…`, `shFloatAp`, `.ap-r.on…`) và `doesNotMatch(/#hex|rgba?\(|hsl\(/)`. Thêm luật frost bằng token thì xanh. Sửa thẳng luật gốc (ví dụ đổi `.ap-prog` sang token khác) thì **đỏ**: phải đè bằng `html[data-theme="frost"] .ap-prog{…}`.

### 3.5 AC đề xuất
- **AC-F-AP1** (S): dưới frost, vệt `apProg` thấy được: tương phản giữa màu giữa vệt và `--surface` ≥ 3:1. *Falsifier:* frost đặt `--accent-2` = `--surface-3`.
- **AC-F-AP2** (S): rê tên collection thì có thay đổi thấy được dưới frost (gạch chân hoặc đổi màu, ΔE > 0). *Falsifier:* bỏ luật frost; `--accent-ink` == `--ink`.
- **AC-F-AP3** (S): đổi theme khi đang gửi (skel, apProg, spin) thì request không bị huỷ, response vẽ đúng màu mới.

### 3.6 Kịch bản trải nghiệm tay (API)
Dữ liệu giả: `make do-1-1 MAN=api TRANG_THAI=<x>` (`chua-gui`, `dang-gui` (server giả chậm), `co-response`, `loi`, `hop-ghi`) dùng server HTTP giả 127.0.0.1 trong `man/api/tests/trang_thai.cjs`.
1. `chua-gui`: logo nổi (shFloatAp). Bấm thư mục: mũi tên xoay, danh sách trượt mở. Rê thư mục: nút ▶ hiện.
2. Chọn request: `.ap-r.on`. Đổi tab request: ink trượt. Đổi env: pill trượt.
3. `dang-gui`: Send. Nhìn spin trên nút và trên cây, vệt apProg, skel. **Đổi theme ngay lúc này.**
4. `co-response`: badge pop, JSON fade, chấm ok trên cây.
5. `loi`: badge err, chấm đỏ.
6. `hop-ghi`: POST ở PREPROD, hộp guard. Nhìn modal pop và nền phủ.
7. Chạy cả thư mục (nút ▶): skel luồng, badge passed/failed pop.
8. Menu collection (popover), ngăn kéo API settings, hộp Import.
9. Workspace nhiều Project: seg Project.

---

## 4. SSH (`jig-svc-ssh`): `man/ssh/trang/sh.{css,js}`, `sh-term.js`, `tach/`, `ssh_cm/`

Cách ghép riêng:
- `/ssh` = `PAGE_SSH_M` dựng **lúc nạp module** (`man/ssh/cau/__init__.py:37`). Trang qua `pages.tool_page` (`__MIDNIGHT__` = THEME + ui.css), `__SSH_TERM__` = xterm.css (vendor, có `#000`) và script xterm. Trang này đi theo X1 tự nhiên. Nhưng `PAGE_SSH_M` là hằng: đổi `pages.THEME` phải xảy ra trước khi import màn SSH.
- `/ssh/tach` (cửa sổ tách, NSWindow riêng) = `tach.html`. Trang này **không có `data-theme`**, dùng `__CSS__` của 1.22 (theme + token.css + thanh-phan + trang.css, `__init__.py:39-42, 112`), và JS là `js/pty.js`, `js/phien.js`, `tach/tach.js` (`tach/THU_TU`).
- `/ssh/cu` (1.22, đường lui) cũng không có `data-theme`.

### 4.1 Kiểm kê hoạt ảnh (`/ssh`)

| Tên | tệp:dòng | Kích hoạt | Token | Loại | Đề xuất |
|---|---|---|---|---|---|
| sh-grid co Explorer, đổi bên | sh.css:6-16; sh.js:49, 64 | ⌘B, nút Explorer | — | a | — |
| sh-drag kéo rộng (glow) | sh.css:17-19; sh.js:58-61 | kéo mép | color-mix(--accent 70%), --glow | b | vạch trắng |
| sh-hp-car xoay, sh-hp-menu pop | sh.css:28-30; sh.js:51, 78 | mở chọn host | --shadow-3 | a | — |
| sh-host transition, .on | sh.css:35-37; sh.js:227 | chọn host | --accent-soft, color-mix(--accent 40%) | b | — |
| list stagger host | ui/ui.css:118; sh.js:222 | vẽ danh sách | — | a | — |
| .dot run/ok/err host | ui/ui.css:89-92; sh.js:227 | trạng thái kết nối | --run, --glow-* | b | — |
| sh-go trượt khi rê | sh.css:42 | rê host | --ink-3 | a | — |
| sh-sug/sh-goto pop | sh.css:69; sh.js:607, 890 | Go to Folder | --surface-2 | a | — |
| sh-tree drop | sh.css:78-79 | kéo tệp vào | --accent-soft, --accent | b | — |
| shRoot | sh.css:80-81; sh.js:656 | đổi gốc Explorer | — | a | — |
| sh-row transition, sh-car xoay | sh.css:82, 95 | mở thư mục | — | a | — |
| shGrow (cỡ tệp lớn lên) | sh.css:97-99; sh.js:676, 1113, 1324 | tệp lớn lên khi đọc lại | --ok-ink | a | — |
| sh-newb pop | sh.css:101; sh.js:675 | tệp mới | --ok-soft | a | — |
| shFresh | sh.css:102-103; sh.js:674, 801, 1267, 1305, 1323 | tệp mới (L.FRESH_MS) | color-mix(--ok 26%) | a | — |
| sh-row.gone | sh.css:104; sh.js:844, 1328 | xoá, hoặc tệp mất khi đọc lại | — | a | — |
| sh-inerr fade | sh.css:121; sh.js:808 | tên tệp sai | --err-ink | a | — |
| sh-qi rowIn + sh-qbar width | sh.css:128, 133; sh.js:1279-1281 | tải lên | --accent-grad | b | — |
| spinning (Refresh) | sh.css:140; sh.js:1313-1318 | làm mới Explorer | — | a | — |
| sh-ring (đếm tới lần đọc sau) | sh.css:141; sh.js:1297 | mỗi nhịp tick | --accent, --surface-3 | b | trắng: đạt |
| sh-menu pop | sh.css:146; sh.js:752 | chuột phải | --surface-2 | a | — |
| sh-tab rowIn (chỉ tab mới, data-seen) | sh.css:174, 239; sh.js:274-282 | mở tab | — | a | — |
| shFloat sh-empty-ico | sh.css:193-195; sh.js:575 | chưa có terminal | **--accent-2**, --glow | b | icon #D4D4D8, glow trắng |
| sh-file / sh-md fade | sh.css:198, 224; sh.js:1015, 1035 | mở tệp, Preview | — | a | — |
| sh-ed caret (editor dự phòng) | sh.css:221 | không có CodeMirror | --accent-2 | b | — |
| modal (Ports, Saved commands, Add host, Rename, xoá) | ui/ui.css:144-148; sh.js (26 chỗ) | — | --overlay | b | — |
| toast, tooltip, skel (sh-ed-load) | ui/ui.css; sh.css:219 | — | --glass, --skeleton-* | b | — |
| xterm: con trỏ nhấp nháy, vẽ chữ | sh-term.js:54, 140 | terminal | **--tm-*** (đọc một lần) | **c** | §4.2 |
| CodeMirror | ssh_cm/entry.js:62-89 | editor | `var(--t-*)`, `var(--surface)`… | a | tự đổi, không cần móc |

### 4.2 (c)
1. **Terminal không đổi màu khi đổi theme lúc chạy.** `createTerm` đọc `theme()` (getComputedStyle `--tm-*`) một lần (sh-term.js:19-22, 54). `setTheme()` có (sh-term.js:140) nhưng **không ai gọi**: `gdNghe` ở sh.js:1468-1473 chỉ gọi `setFont`. Kết quả: khung `.sh-xts{background:var(--tm-background)}` (sh.css:242) và lề `.sh-xt` (padding s-4/s-6) đổi màu, còn canvas xterm và `.xterm-viewport` (xterm đặt nền inline) giữ màu cũ. Thấy một viền lệch màu quanh terminal.
   *Móc:* trong sh.js, `new MutationObserver(() => Object.values(XT).forEach((x) => x?.setTheme?.())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })`. Phải bọc `typeof W.MutationObserver === 'function'`: DOM giả `sh_nap.cjs` không có MutationObserver. Cách này không phụ thuộc vo phát sự kiện gì. Thêm `addEventListener('jig:theme', …)` nếu X2 phát sự kiện đó.
2. **Seam giữa tab đang chọn và terminal.** `.sh-tab.on{background:var(--bg)}` (sh.css:177), terminal nền `--tm-background`. Midnight hai giá trị bằng nhau (#070B17). Frost theo zip thì `--bg` #0B0B0D, terminal `surface-container-lowest` #09090B, lệch nhau thành vạch. **frost.css phải có `--tm-background` = `--bg`** (đề xuất #0B0B0D), `--tm-cursorAccent` cùng giá trị.
3. **`--tm-*` frost**: thay `--tm-black` #2C3A63, `--tm-selectionBackground` #34466F (navy) bằng zinc (#3F3F46 / #3F3F46CC). 16 màu ANSI giữ ý nghĩa. Mọi màu chữ ≥ 4.5:1 trên `--tm-background` (AC-58 đòi đủ 21 khoá; `minimumContrastRatio:4.5` của xterm che bớt lỗi, nên test tĩnh vẫn cần).
4. **Cửa sổ tách `/ssh/tach` luôn Midnight**: html không `data-theme`, CSS 1.22 chỉ có midnight. `pty.js:282-288` chỉ đổi màu khi đổi `prefers-color-scheme`.
   *Cần:*
   - (lõi) `pages.CSS` có frost;
   - (ssh) `tach.html` đặt `data-theme` từ `jig-giao-dien.ten_theme` trước khi vẽ;
   - nghe `storage` của `jig-giao-dien` để đổi `data-theme` rồi gọi `x.term.options.theme = mauTerm()` (cùng chỗ `pty.js:284-287`).
   - Rủi ro: sự kiện `storage` giữa hai WKWebView khác NSWindow. Cùng data store thì thường có, nhưng **phải thử tay**. Nếu không có: app chuyển qua `jigTrangThai` (sh.js:158), là lõi (`main.swift`).
5. `/ssh/cu` (1.22) cũng luôn Midnight. Đường lui một bản phát hành: đề xuất không làm, ghi miễn trừ.
6. Editor dự phòng (không có CodeMirror, chỉ trong test): `.sh-ed .c-key{color:var(--accent-ink)}` (sh.css:223) trùng màu chữ dưới frost. Bỏ qua được.
7. `.sh-side-btn[aria-pressed=true]{color:var(--accent-ink)}` (sh.css:173). Nút ghost thường là `--ink-2`, khi rê là `--ink`. Frost `--accent-ink` ≈ `--ink`, nên **«đang bật» trông như «đang rê»**. Đề xuất: `html[data-theme="frost"] .sh-side-btn[aria-pressed=true]{background:var(--surface-3)}`.
8. **Tuyết không được rơi đè terminal.** Trang `/ssh` là `.view.full` (ui.css:52-53). Lớp tuyết theo X7 phải tắt khi `body` có `.view.full`, hoặc khi `html:has(.sh-grid)`. Nếu vo làm tuyết ở shell và nổi trên iframe thì chữ terminal ở 288 px đáy bị rơi đè: **chặn**.

### 4.3 Trang trí frost (sh.css)
- `html[data-theme="frost"] .sh-tabs{box-shadow:0 8px 24px -12px color-mix(in srgb,var(--bg) 65%,transparent)}` (zip `stitch-header`).
- `html[data-theme="frost"] .sh-side{box-shadow:8px 0 30px -12px color-mix(in srgb,var(--bg) 72%,transparent)}` (zip `stitch-rail`).
- `html[data-theme="frost"] .sh-empty-ico::before` viền tuyết nhỏ.
- Terminal và editor: **không trang trí** (đọc chữ là chính). Thanh prompt có viền tuyết của zip (SshView.tsx:367-370) không có ở Jig (Jig dùng xterm thật), nên không chép.

### 4.4 Test có thể đỏ
- `ssh_md_rong.test.cjs:9-11` tách luật bằng regex `([^{}]+)\{([^{}]*)\}` và lấy `max-width` cuối cùng của `.sh-md`. CSS lồng nhau (`html[data-theme=frost]{ .sh-md{…} }`) sẽ làm hỏng phép tách. Viết **phẳng**, không đặt `max-width` cho `.sh-md`.
- `ssh_midnight.test.cjs:565-567` giả `getComputedStyle` trả rỗng. Nếu `setTheme()` mà không lọc rỗng thì xterm giả nhận `{}`: an toàn, vì `theme()` đã `filter(([, v]) => v)`. Test mới cần giả MutationObserver.
- `tests/ui_kiem.py` AC-58: đòi đủ 21 khoá `--tm-*` trong bảng Midnight. Frost thiếu khoá thì test **không** bắt (X6).
- `tests/proto/mien_tru.json`, `do_1_1`: thêm `::before` không đổi anatomy DOM, nên xanh.

### 4.5 AC đề xuất
- **AC-F-SH1** (S): terminal đang mở, đổi theme thì sau ≤ 1 khung `term.options.theme.background` == `getComputedStyle(html).--tm-background` mới, WebSocket không nối lại (`x.tries` = 0, không `term.reset()`). *Falsifier:* bỏ MutationObserver; hoặc tạo lại Terminal.
- **AC-F-SH2** (S, ở frost.css của vo): `--tm-background` == `--bg` dưới frost. Mọi khoá chữ `--tm-*` ≥ 4.5:1. *Falsifier:* `--tm-background` #09090B khác `--bg` #0B0B0D, thấy seam ở `.sh-tab.on`.
- **AC-F-SH3** (M, chạm lõi): cửa sổ tách mở dưới frost thì dùng frost. Đổi theme ở cửa sổ chính thì cửa sổ tách đổi trong ≤ 1 s, không mất phiên. *Falsifier:* `tach.html` thiếu `data-theme`; e2e hai cửa sổ (AC-353 chưa chạy, xem trí nhớ ssh 03/12).
- **AC-F-SH4** (S): trên `/ssh` không có hoạt ảnh tuyết nào chạy (`document.getAnimations().filter(a=>a.animationName==='snowFall')` rỗng). *Falsifier:* lớp tuyết ở shell nổi trên iframe.
- **AC-F-SH5** (S): CodeMirror đang mở tệp, đổi theme thì màu từ khoá (`.tok-keyword` hoặc span `--t-kw`) đổi mà không dựng lại editor (con trỏ, vùng chọn còn). *Falsifier:* editor bị `drawEditor` dựng lại.

### 4.6 Kịch bản trải nghiệm tay (SSH)
Dữ liệu giả:
- màn không có Host thật: `make do-1-1 MAN=ssh TRANG_THAI=<x>` (`co-host`, `explorer-an`, `menu-host`, `menu-phai`, `go-to-folder`, `upload`, `tep-unsaved`, `changed`, `add-host`). Terminal không nối được, đúng M-S1.
- terminal thật: `THU_NHA=1 CONG=<cổng> /bin/bash tests/e2e_thu.sh …`, có cầu thử và sshd thử, Host `srv` (trí nhớ ssh 01/12). Chạy trên Mac.

Các bước:
1. Chưa có host: icon nổi (shFloat) và glow.
2. `menu-host`: mở menu host (pop, mũi tên xoay), chọn host. Thấy host .on và chấm run pulse khi đang nối.
3. Kéo mép Explorer (glow vạch). ⌘B: Explorer co lại/mở ra. Đổi bên Explorer ở Setup.
4. Explorer: mở thư mục (sh-car); `go-to-folder` (gợi ý pop, shRoot khi đổi gốc); `menu-phai` (menu pop).
5. Tạo tệp mới trên Host (`touch x` trong terminal) rồi chờ hoặc Refresh. Thấy shFresh + NEW pop. `echo >> x`: shGrow. `rm x`: sh-row.gone. Refresh: icon quay.
6. `upload`: hàng đợi rowIn, thanh sh-qbar chạy.
7. Mở tệp: sh-file fade, tab mới rowIn (một lần). Preview .md: fade.
8. **Terminal thật:** gõ `ls --color; printf '\e[31mred\e[0m'`, chọn chữ. Đổi theme Midnight ↔ Frost: nền, chữ, vùng chọn, con trỏ đổi ngay, không mất chữ, không nối lại, không có viền lệch ở `.sh-tab.on`.
9. Mở tệp .js trong CodeMirror, đặt con trỏ giữa dòng, chọn một đoạn. Đổi theme: màu tô đổi, con trỏ còn.
10. Move to New Window (cửa sổ tách, chỉ trong app Mac): đổi theme ở cửa sổ chính, nhìn cửa sổ tách.
11. Hộp Ports, Saved commands, Add host (`add-host`): modal pop trên nền phủ.
12. Frost + Snowfall bật: xác nhận không có tuyết trên terminal.

---

## 5. Câu hỏi cho Authority, và việc cần chủ khác làm trước
- **Q1:** hai theme là gì: «Midnight khử xanh + Frost», hay «Frost dark + Frost light» như Appearance của zip? Nếu có light thì phải xét lại cả bảng (c).
- **Q2:** `--run` (tím), `--info`/`--env-sit` (xanh dương), `--env-pt` (tím), `--ws-1` (indigo), `--ws-5` (cyan) có tính là «tông xanh» phải bỏ không? Đề xuất: giữ màu ngữ nghĩa và màu env/workspace (zip cũng giữ env, `action-merge` tím). Chỉ bỏ màu trang trí (`--accent*`, `--glow`, nền, viền, `--selection`, `--t-dong/chon`, `--tm-black/selection`).
- **Q3:** nút Send (API) và nút chạy (SSH) tím như zip, hay trắng như `.btn.primary`?
- **Cần vo:** X1 (một phần), X2, X3, X4, X6, X7, `.card`/`.modal` frost trong ui.css, `frost.css` (token, `--tm-background` = `--bg`), selector `[data-theme-scope]`.
- **Cần lõi:** `pages.THEME`/`pages.CSS` ghép mọi theme (X1). Nếu `storage` không qua được giữa các NSWindow: chuyển theme qua app sang `/ssh/tach`.
- **Ngoài stack:** không cần. Không thêm thư viện; tuyết làm bằng CSS thuần, ưu tiên `transform` trên một pseudo-element nhiều lớp `radial-gradient` để rơi dày hơn mà không thêm DOM.

## 6. Cỡ ước lượng
| Màn | Việc | Cỡ |
|---|---|---|
| Secrets | trang trí frost (banner, signin, nút chính), không có (c) | S |
| Setup | thẻ Frost + preview theo theme riêng + mô tả Midnight + Snowfall + miễn trừ §9 + test | M (L nếu Q1 = light) |
| API | trang trí Response, hover collection, tuỳ Q3 | S |
| SSH | móc setTheme xterm, seam tab/terminal, tắt tuyết, cửa sổ tách (chạm lõi), test DOM giả | M |

## 7. Ghi nhớ đề xuất (không ghi vào `.claude/agent-memory/` vì đề bài cấm sửa repo; lead chép nếu muốn)
- secret: `.sm-prof` không được `overflow:hidden` (menu profile absolute). Trang trí bằng `::before`.
- setup: preview thẻ theme (`.st-th-*`) đọc token của theme đang áp, nên cần phạm vi theme riêng. `lookSet` giữ khoá lạ, còn `gdSua` của chung.js bỏ chúng.
- api: `api_trang.test.cjs:688-697` khoá nguyên văn luật prototype và cấm `rgba(`. Đè bằng `html[data-theme=…]`, không sửa luật gốc.
- ssh: `setTheme()` của sh-term có nhưng chưa ai gọi. `.sh-tab.on` dùng `--bg`, terminal dùng `--tm-background`, hai giá trị phải bằng nhau. DOM giả `sh_nap.cjs` không có MutationObserver.

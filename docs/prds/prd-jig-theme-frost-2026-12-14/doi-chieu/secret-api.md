# Đối chiếu UI zip ↔ Jig Frost: màn Secrets (`man/secret`) và API (`man/api`)

Kiểu: XÉT (chỉ chẩn đoán, chưa sửa mã). Viết bởi `jig-svc-secret` và `jig-svc-api`, 2026-12-14.
Lời người dùng: «đối chiếu lại tất cả các màn với ui đã dựng trong zip và sửa cho giống về UI», bổ sung thêm «chú ý hiệu ứng CHIỀU SÂU và GRADIENT».

**Nguồn thiết kế:** `../zip/design/Secrets.html` và `../zip/design/API.html` (đo bằng getComputedStyle); `../zip/src/views/{SecretsView,ApiView}.tsx`, `src/components/{GlobalModals,FrostAccents}.tsx`
cho các trạng thái phụ không có trong design/*.html (tab Compare/Matrix/Push/Files, hộp Inspect, response đã gửi).
**Jig Frost:** mock `mock-w4` cổng 8351, `localStorage['jig-giao-dien']={"ten_theme":"frost","snow":false}` rồi **nạp lại shell**, Chromium headless 1440×900.
Bẫy khi đo: đặt localStorage rồi `goto(U+'#secret')` chỉ đổi hash, shell vẫn là Midnight, chỉ iframe là Frost (rail còn icon màu). Phải `reload()` trước.
**Số đo thô (chạy lại được)** ở `/tmp/claude-1006/s/006117871004/scratchpad/doi-chieu-sa/`:
- `do-zip.cjs` ghi `zip.json`, kèm ảnh `zip-{secret,api}.png`;
- `do-jig.cjs` ghi `jig/frost.json` và `jig/midnight.json`, ảnh ở `jig/{frost,midnight}-{secret,secret-menu,secret-keys,secret-compare,secret-matrix,secret-push,secret-files,secret-gate,api,api-res,api-menu}.png`;
- `px.cjs` lấy màu điểm ảnh;
- `thu-sua.cjs` chèn bản vá CSS đề xuất vào iframe mock (không sửa repo), ảnh `thu-{secret,secret-compare,api,api-res}.png`.

Loại:
- **A**: chỉ CSS dưới `html[data-theme="frost"]`, đặt ở khối Frost cuối CSS màn (`sm.css:238-264`, `api.css:151-165`). Không đổi DOM, Midnight không đổi, chỉ `var(--…)`/`color-mix` (không mã màu thô: `kiem_mau.py`, F-SM1, `api_trang:697`).
- **B**: đổi DOM hay JS (chạm Midnight, đo 1:1 `tests/proto`).
- **C**: khác nội dung hay tính năng của Jig, không chép.

Cỡ S/M/L.

Lưu ý tệp đang dở:
- `man/secret/trang/sm.js`, `man/secret/cau/sm.py`, `man/secret/tests/sm_repo_dung.py` có thay đổi chưa commit của người khác.
- Khối Frost `sm.css:238-264` và `api.css:151-165` (W4) cũng chưa commit.

Mọi sửa A chỉ chạm khối Frost này, không đụng `sm.js`/`sm.py`.

---

## 0. Lỗi thật tìm được khi đo (ưu tiên trước)

| # | Lỗi | Bằng chứng | Nguyên nhân `tệp:dòng` | Sửa |
|---|---|---|---|---|
| **E1** | **Thẻ bảng mất hẳn gradient chiều sâu** (`.stitch-card`) ở Secrets (nhóm secret, Compare, Matrix, Files, bảng key trong ngăn kéo Keys) và API (cột collection, khung request): thẻ phẳng một màu | Điểm ảnh trên ảnh chụp thẻ, ba điểm trên-trái → giữa → dưới-phải. **Jig:** `.sm-group` 22,23,27 → 22,23,27 → 22,23,27; `.ap-coll` 22,23,27 → 22,23,27; `.ap-req` 22,23,27 → 22,23,27. **zip:** danh sách 34,34,38 → 29,29,32 → 21,21,24; aside 34,34,38 → 25,25,28 → 13,13,15. Sau bản vá thử: `.sm-group` 32,33,37 → 25,26,30 → 22,23,27; `.ap-req` 33,34,38 → 25,26,30 → 22,23,27 (khớp zip ±4) | `--fr-deco-img:none` (`sm.css:255`, `api.css:156`) biến danh sách ảnh nền 11 lớp thành 2 lớp (`none`, `--fr-card-grad`). Trong khi đó `background-size/position/repeat` ở `ui/ui.css:254` vẫn là danh sách 11 phần tử, nên gradient thẻ nhận cỡ `130px 10px`, vị trí `31px 0`, `repeat-x` của lớp rim thứ hai. Kết quả: gradient chỉ là một dải cao 10 px ở mép trên, bị đầu nhóm che (đo: `background-size: 46px 10px, 130px 10px, …, auto`). Mẹo «bỏ rim/vân: `--fr-deco-img:none`» trong `ui/README.md:68` sai ở mọi màn dùng nó | Màn tự sửa (A, S): thay `--fr-deco-img:none` bằng `background-image:var(--fr-card-grad);background-size:auto;background-position:0 0;background-repeat:no-repeat`. Đề nghị `jig-svc-vo` sửa hợp đồng chung: một biến riêng `--fr-deco-on:0`, hoặc luật `.card.fr-tron`, hoặc nói rõ trong README |
| **E2** | **Rim tuyết đè lên chữ đầu bảng** | Xem ảnh `jig/frost-secret-compare.png`, `-files.png`, `-matrix.png`, `-keys.png`. Chữ SECRET/FIELD, ENV/FILE, SERVICE và hàng key đầu «DB_PASSWORD» trong ngăn kéo Keys bị dải rim 10 px phủ. Trên tab Secrets, rim nằm đè dải `.sm-ghead` | `sm.css:256`: `::before{position:absolute;inset:0;background:var(--fr-rim)}` không có `z-index`, nên vẽ trên con không định vị. Bảng không có padding trên. Trong zip, rim chỉ có ở băng profile, thẻ Response và hộp thoại, **không có trên bảng** | Bỏ rim khỏi thẻ bảng (S1, A1), không cần đẩy z-index |
| **E3** | **Vân băng của thẻ Response cắt nút «cURL»** khi đã có response | Xem `jig/frost-api-res.png`: vân 160×112 ở góc phải trên nằm sau các nút Pretty/Raw/Headers/copy/cURL. Trong zip, đầu Response chỉ có chữ, nên vân không đè gì | `api.css:154` dùng đủ `--fr-deco-img` (rim + vân) | A4 |

---

## 1. Chiều sâu và gradient (đo nguyên văn, so với Jig Frost)

Giá trị lớp của zip (`src/index.css`, getComputedStyle trên design/*.html):
- `.stitch-card`:
  - nền `linear-gradient(165deg, rgba(38,38,42,.90) 0%, rgba(20,20,23,.96) 100%)`;
  - bóng `0 22px 48px -14px rgba(0,0,0,.82), 0 8px 20px -6px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.09)`;
  - trên nền `rgba(30,31,35,.9)` với `backdrop-filter: blur(12px)`.
- `.stitch-glow-violet`:
  - nền `linear-gradient(165deg, rgba(46,46,52,.92), rgba(20,20,23,.96))`;
  - bóng `0 16px 38px -12px rgba(255,255,255,.12), 0 22px 48px -14px rgba(0,0,0,.84), inset 0 1px 0 rgba(255,255,255,.14)`;
  - **viền `#2E2B4A` (rgb 46,43,74, ánh tím)**.
- `.stitch-kpi`: nền `linear-gradient(180deg, rgba(38,38,42,.88), rgba(20,20,23,.94))`; bóng `0 12px 26px -10px rgba(0,0,0,.68), inset 0 1px 0 rgba(255,255,255,.08)`.
- `.stitch-btn-glow`: `0 6px 20px -4px rgba(255,255,255,.24), 0 3px 8px rgba(0,0,0,.55)`.

Token Frost của Jig (`ui/theme/frost.css`): `--fr-card-shadow`, `--fr-hi-shadow`, `--fr-kpi-shadow` và `--fr-btn-glow` **trùng giá trị zip**. Gradient thì khác cách dựng: Jig phủ lớp trắng trong suốt (`#FFFFFF12 → 05 → 00`) lên `--surface #16171B`, không phải nền tối đục như zip. Màu đo trên ảnh vẫn khớp ±4 khi gradient thực sự hiện (xem E1).

| Chỗ | zip dùng | zip đo (getComputedStyle hay điểm ảnh) | Jig Frost hiện | Kết luận |
|---|---|---|---|---|
| Băng AWS profile | `.stitch-card` + SnowbankRim + FrostVeins, bo 24, đệm 16, blur 12 | điểm ảnh 33,34,37 → 25,26,29 → 22,22,25; bóng card (không quầng trắng); cao 88 | `.sm-prof` dùng `--fr-hi-grad` + `--fr-hi-shadow` (**có quầng trắng .12** như glow-violet), bo 16, đệm 12/16, cao 80; điểm ảnh 40,41,45 → 26,27,31 → 24,25,29 (sáng hơn zip ở đỉnh) | Lệch: Jig nổi hơn zip. Đổi sang bóng card (S3) |
| Ô chọn profile | `bg #16171B` phẳng, viền `#27282E`, bo 16 | không gradient, không bóng | `.sm-pick` thêm `--fr-kpi-grad`, viền `#32333B`, bo 12 | S4 |
| Hộp «Signed in» | `bg #102A22` (status-success-container) đặc, viền `rgba(52,211,153,.3)`, bo 16 | không bóng, không glow | `.sm-sess-ok` nền `--surface #16171B`, viền ok 40 %, bo 12 | **Viền trạng thái có, nền trạng thái thiếu**: S9 |
| Bảng danh sách secret | `.stitch-card` bo 24 | 34,34,38 → 29,29,32 → 21,21,24 | `.sm-group` phẳng 22,23,27 (E1), rim đè (E2), dải đầu `.sm-ghead` đặc `#1E1F23` | S1, S2, S11 |
| Bảng Compare/Matrix/Push/Files (tsx) | `.stitch-card` bo 24, **không rim** | không có | thẻ bảng phẳng (E1) + rim (E2). Các thẻ `.sm-cmpbar`, `.sm-mx-det`, `.sm-gate` nhận đủ rim + vân của `.card` chung | S1, S2 |
| Ô số KPI | `.stitch-kpi` (zip không có ô số ở Secrets, lấy theo lớp) | — | `.sm-stat` = `--fr-kpi-grad` + `--fr-kpi-shadow` | Khớp |
| Hộp Inspect (tsx) | `.stitch-glow-violet` + rim, **viền `#2E2B4A`**, key màu tím `#A78BFA` | — | ngăn kéo `.drawer` chung (rim + vân); bảng key bên trong phẳng (E1) và rim đè hàng đầu (E2) | Khung khác (C); sửa E1/E2 |
| Menu profile | (zip không có menu, chỉ bấm đổi) | — | `.sm-menu` = `--fr-hi-grad` + `--fr-hi-shadow` + `--shadow-3`, viền `#32333B` | Hợp với bề mặt nổi của zip; chỉ khác viền tím (câu hỏi Q1) |
| Cột Requests (API) | `.stitch-card`, **không rim** | 34,34,38 → 25,25,28 → 13,13,15 | `.ap-coll` phẳng 22,23,27 (E1) + rim `::before` | A1, A2 |
| Khung request | `.stitch-card`, **không rim**, đệm 24 | 36,36,40 → 25,25,28 → 17,17,19 | `.ap-req` phẳng (E1) + rim | A1, A2, A13 |
| Thẻ Response | `.stitch-glow-violet` + rim + vân, **viền `#2E2B4A`** | 41,41,47 → 27,27,31 → 21,21,24 | `.ap-res` = `--fr-hi-grad` + `--fr-hi-shadow` + rim + vân (39,40,43 → 25,26,30): gradient và bóng khớp; **viền `#27282E` (thiếu ánh tím)** | A3, A4 |
| Chip method | `bg #102A22`, viền `rgba(52,211,153,.4)`, chữ `#6EE7B7` | viền màu theo trạng thái | `.ap-m.big` = `--surface-2` + `--fr-kpi-grad`, viền `#32333B`, chỉ chữ có màu | A9 |
| Chip trạng thái response | `bg #102A22` + viền ok 40 %, pill | có viền | `.badge` nền ok 12 %, không viền | A6 |
| Nút Send | `bg #A78BFA` tím, **không glow** | — | trắng `--accent-grad` + `--fr-btn-glow` (D-F8) | Màu: C theo D-F8. Hình: A11 |
| Nút chính khác (Push to AWS trong tsx, hộp Confirm) | trắng + `.stitch-btn-glow` | — | `.btn.primary` chung = `--fr-btn-glow` | Khớp |
| Glow của hiệu ứng Jig (smBar, apProg, ô matrix chọn, ô pick mở) | (zip không có) | — | `--glow`, `drop-shadow`, `--fr-btn-glow` | Giữ: đây là animation chuyển theo theme (yêu cầu của Authority) |

---

## 2. Phần chung ảnh hưởng riêng tới Secrets và API (để nhóm chung quyết)

| Chỗ | zip | Jig Frost | Ảnh hưởng ở Secrets/API |
|---|---|---|---|
| Hợp đồng `--fr-deco-img:none` (`ui/ui.css:254`, `ui/README.md:68`) | — | làm lệch 4 danh sách nền | **E1**: mất gradient ở 6 loại thẻ của hai màn. Các màn khác dùng mẹo này cũng dính |
| Hình rim `--fr-rim` (`frost.css`) | SVG một dải trắng 82 % liền mạch, gợn sóng nhẹ, cao 3–10 px | hai lớp elip `radial-gradient` lặp 46 px và 130 px, thành răng cưa xám đứt khúc | Băng profile, thẻ Response, ngăn kéo Keys |
| Tuyết | `z-0`, rơi **sau** thẻ (thẻ `z-10`, bán trong + blur 12 px) | lớp `.fr-tuyet` của shell nằm **trên** iframe (D-F3), rơi **đè** chữ bảng và JSON | Bảng secret, giá trị key, JSON response có hạt trắng chạy qua chữ |
| Bo `.card` | `rounded-xl` = 24 px | 16 px | mọi thẻ của hai màn |
| Cột nội dung | `max-w-6xl` → thẻ rộng 1088, x=112 | 1320 | bảng secret, lưới API thưa hơn |
| `.seg` | pill `rounded-full`, cao 36, đệm 4, nút 12px/500 | bo 12/8, cao 38, 12.5px/600 | Bộ lọc env của Secrets (`.sm-envf`), Push, Files, Matrix; env và Project của API |
| `.tabs` | gạch 2 px trắng đặc, không glow; khoảng 24; chữ 14/500 | `.ink` gradient + `--glow` | tab Secrets và tab Body/Headers/Variables của API |
| `.ag-pop` (menu collection của API) | bề mặt nổi `.stitch-glow-violet` | kính `--glass` blur 14, chỉ `--shadow-3`, không gradient, không inset | menu ⋯ của collection |
| Đầu trang | ô icon 48×48 bo 16; h1 24/600; nút phụ dạng pill đặc `#27282E`, cao 38 | ô 40×40 bo 12; h1 22/600; Import là `.btn` bo 8 cao 32; **AWS console là `.btn.ghost` trong suốt** | Xem S13 |
| Cỡ chữ | Instrument Sans 14 cho thân và nhãn, mono 13 | hệ thống, 12.5 và 13.5 (D-F5) | — |

---

## 3. Màn Secrets

Ảnh so sánh: `doi-chieu/zip/secret.png` ↔ `doi-chieu-sa/jig/frost-secret.png`; bản vá thử: `doi-chieu-sa/thu-secret.png`.

| # | Chỗ | zip (đo) | Jig Frost hiện (đo) | Cách sửa (selector, `tệp:dòng`) | Loại | Cỡ |
|---|---|---|---|---|---|---|
| S1 | Rim/vân trên thẻ bảng và thẻ phụ | rim chỉ ở băng profile (và hộp Inspect); bảng, thanh Compare, chi tiết ô Matrix không rim | rim trên `.sm-group`, `.sm-mx`, bảng Compare/Files/Keys/Compare-with-code (`sm.css:256`), đè chữ đầu bảng (E2); `.sm-cmpbar`, `.sm-mx-det`, `.sm-gate`, `.sm-fl-card` nhận đủ rim + vân của `.card` chung | Xoá `sm.css:256`; mở rộng danh sách ở `sm.css:255` thêm `.sm-mx-det,.sm-cmpbar,.sm-gate,.sm-fl-card` (gộp với S2). Giữ rim của `.sm-prof` (F-SM1 khoá `sm.css:243`) và `.sm-signin`. Test chạm: không (F-SM1 không khoá dòng 255-256; cập nhật chú thích 253-254) | A | S |
| S2 | Gradient thẻ bảng (E1) | `.stitch-card` 165deg, điểm ảnh 34 → 29 → 21 | phẳng 22,23,27 | `sm.css:255`: thay `--fr-deco-img:none;position:relative` bằng `background-image:var(--fr-card-grad);background-size:auto;background-position:0 0;background-repeat:no-repeat` (đã thử: 32 → 25 → 22) | A | S |
| S3 | Chiều sâu băng profile | `.stitch-card`: bóng không quầng trắng; đệm 16; cao 88 | `--fr-hi-grad` + `--fr-hi-shadow` (quầng trắng .12); đệm 12/16; cao 80 | `sm.css:242`: `background-image:var(--fr-card-grad),linear-gradient(180deg,var(--surface-2),var(--surface));box-shadow:var(--fr-card-shadow);padding:var(--s-6)`. `.sm-swap` (smSwap) vẫn chạy vì animation đè box-shadow | A | S |
| S4 | Ô chọn profile `.sm-pick` | bo 16; nền `#16171B` phẳng; viền `#27282E`; đệm 8/16 | bo 12; `--fr-kpi-grad`; viền `--line-strong #32333B`; đệm 6/8/6/6 | `sm.css:244` → `background-image:none;border-color:var(--line);border-radius:var(--r-5)`. Rê chuột và mở vẫn đổi viền sang `--accent` (luật prototype) | A | S |
| S5 | Ô logo AWS `.sm-awstile` | chip chữ «aws» mono 13, 31×24, bo 6, nền `#27282E`, **đơn sắc** | ô 40×40 có **logo AWS cam**: lệch chính sách icon đơn sắc của Frost (yêu cầu bổ sung «icon … vẫn của theme cũ») | `html[data-theme="frost"] .sm-awstile svg{filter:grayscale(1) brightness(1.7)}` (đã thử). Đổi thành chip chữ thì phải sửa DOM (B), không đề nghị | A | S |
| S6 | Chữ trong ô chọn | «AWS PROFILE» 12/500 `--ink-2`; tên 14/500 | 10px, chữ hoa, tracking .06em, `--ink-3`; tên 15/600 | Tuỳ chọn: `.sm-pick-sub{font-size:var(--fs-xs);letter-spacing:0;color:var(--ink-2)}`, `.sm-pick-acct{font-weight:500}` | A | S |
| S7 | Chip env trong băng `.sm-meta .sm-envchip` | pill nền `#27282E` không viền, 12/500 chữ `#F4F4F5`, chấm 6 px | nền `--surface-2` + viền `--line`, 10.5/600 `--ink-2` | `html[data-theme="frost"] .sm-meta .sm-envchip{background:var(--surface-3);border-color:transparent;color:var(--ink);font-weight:500}` | A | S |
| S8 | «Role · Region» | giá trị mono 13 `#F4F4F5` | 11.5 `--ink-2` | `html[data-theme="frost"] .sm-meta .mono{color:var(--ink)}` | A | S |
| S9 | Hộp phiên `.sm-sess` | Signed in: nền `#102A22` (container), viền ok 30 %, bo 16, đệm 8/16 | nền `--surface`, viền ok 40 %, bo 12, rộng cố định 330, hai dòng (còn «71h left») | `.sm-sess-ok{background:var(--ok-soft)}`, `.sm-sess-warn{background:var(--warn-soft)}`, `.sm-sess-err{background:var(--err-soft)}`, `.sm-sess{border-radius:var(--r-5)}` (đã thử). Rộng và hai dòng là C. Lưu ý: smDone kết thúc ở `--surface` rồi nhảy về `--ok-soft` sau 900 ms; khó thấy, chấp nhận được | A | S |
| S10 | Ô tìm secret | pill `rounded-full`, 288×30, viền `#27282E` | bo 8, 300×34, viền `--line-control #78787F` | `html[data-theme="frost"] .toolbar:has(.sm-scope) .search .input{border-radius:var(--r-full)}`. **Giữ** viền `--line-control` (cố ý cho tương phản 3:1, ghi ở `frost.css`) | A | S |
| S11 | Dải đầu nhóm `.sm-ghead` | zip không có dải: env là pill trên từng hàng | dải đặc `--surface-2` che phần sáng nhất của gradient thẻ | Tuỳ chọn: `html[data-theme="frost"] .sm-ghead{background:transparent}` (đã thử, vẫn đọc rõ nhờ đường kẻ dưới) | A | S |
| S12 | Nhịp dọc | 24 px giữa băng, thanh tìm, bảng | `.sm-prof` mb 16, `.sm-group` mb 16 (toolbar mb 12 là chung) | Tuỳ chọn: `.sm-prof,.sm-group{margin-bottom:var(--s-8)}` | A | S |
| S13 | Nút «AWS console» đầu trang | pill đặc `#27282E`, viền `#27282E`, 14/500, cao 38 | `.btn.ghost` trong suốt, không viền, cao 32 (API dùng `.btn` thường nên hai màn cũng khác nhau) | Không viết được selector có tiền tố `.sm-` (máy kiểm FR-215) mà không thêm class: thêm class `sm-aws` vào nút trong `sm.js` (đầu trang). Hoặc để nhóm chung quyết kiểu nút ở đầu trang. Test chạm: đo 1:1 tab Secrets (`tests/proto`, chỉ thêm class nên số đo không đổi) | B | S |
| S14 | Bố cục danh sách | một thẻ; mỗi hàng 72 px hai dòng (đường dẫn mono 13 + «18 keys · Updated 2h ago»); pill env; nút pill «Inspect» | nhóm theo env (đầu nhóm có đường dẫn tệp, Compare, Fetch SIT to file); bảng một dòng 43 px (SECRET/KEYS/UPDATED/ACTIONS); copy/Keys/Fetch; badge «fetched» | — (tính năng 1.22, prototype Midnight) | C | — |
| S15 | Đổi profile | nút bấm đổi qua lại hai profile | menu thả `.sm-menu` có trạng thái từng profile | — | C | — |
| S16 | Xem key | hộp Inspect (glow-violet, tên key tím `#A78BFA`, giá trị che, nút reveal/copy/edit) | ngăn kéo Keys (bảng, Copy Value/Key, cảnh báo tệp cũ) | Không tô tên key bằng `--run`: màu này mang nghĩa «đang chạy» (D-F4) | C | — |
| S17 | Compare envs | thẻ có tiêu đề title-lg 20 px, lưới 3 cột mono 13, **hàng lệch nền `warning/10` + chữ warning** | thanh From/To + ô KPI + bảng có badge kết luận | Bố cục là C. Tuỳ chọn A: tô nền hàng theo kết luận, ví dụ `html[data-theme="frost"] .sm-crow:has(.badge.warn){background:var(--warn-soft)}` (và `.badge.err`). Cần kiểm tên class badge thật trong `sm.js` trước khi làm | A (tuỳ) / C | S |
| S18 | Config matrix | bảng chữ («18 keys» xanh, «Missing» xám) | ô là nút có icon ✓ ✕ khiên trên nền 12 % | — | C | — |
| S19 | Push to AWS | form (đường dẫn, env, textarea, nút trắng có glow) | danh sách thay đổi theo env (mock báo «Could not compare with AWS» vì AWS giả không hỗ trợ, không phải lỗi theme) | — | C | — |
| S20 | Files on Mac | hàng đường dẫn + pill «Copy path» | bảng ENV/FILE/KIND/TIME/KEYS, chọn hai tệp để so | — (rim đè đầu bảng: S1) | C | — |
| S21 | Chưa đăng nhập / Sign in | zip không có | `.sm-gate` (rim + vân), `.sm-signin` (thẻ nổi + vòng chờ) | Giữ `.sm-signin` nổi; `.sm-gate` bỏ rim theo S1 | C | — |

## 4. Màn API

Ảnh so sánh: `doi-chieu/zip/api.png` ↔ `doi-chieu-sa/jig/frost-api.png`, `frost-api-res.png`, `frost-api-menu.png`; bản vá thử: `doi-chieu-sa/thu-api.png`, `thu-api-res.png`.

| # | Chỗ | zip (đo) | Jig Frost hiện (đo) | Cách sửa (selector, `tệp:dòng`) | Loại | Cỡ |
|---|---|---|---|---|---|---|
| A1 | Rim trên cột collection và khung request | không rim (chỉ Response có) | rim `::before` ở `.ap-coll`, `.ap-req` | Xoá `api.css:157`. Test chạm: không (F-AP1/F-AP2 không khoá) | A | S |
| A2 | Gradient cột collection và khung request (E1) | aside 34 → 25 → 13; request 36 → 25 → 17 | phẳng 22,23,27 | `api.css:156` → `html[data-theme="frost"] .ap-coll,html[data-theme="frost"] .ap-req{background-image:var(--fr-card-grad);background-size:auto;background-position:0 0;background-repeat:no-repeat}` (đã thử: 33 → 25 → 22) | A | S |
| A3 | Viền thẻ Response | `border-glow-violet` rgb(46,43,74) | `--line` rgb(39,40,46) | `html[data-theme="frost"] .ap-res{border-color:color-mix(in srgb,var(--run) 14%,var(--surface-2))}` ≈ rgb(49,46,65), không mã màu thô (đã thử). Xem Q1 | A | S |
| A4 | Vân băng đè nút cURL/Headers (E3) | đầu Response chỉ có chữ | vân sau các nút ở góc phải trên | `html[data-theme="frost"] .ap-res:has(.ap-rseg){background-image:var(--fr-rim-a),var(--fr-rim-b),var(--fr-hi-grad);background-size:46px 10px,130px 10px,auto;background-position:0 0,31px 0,0 0;background-repeat:repeat-x,repeat-x,no-repeat}`: khi có response chỉ giữ rim (đã thử). Lúc trống vẫn có vân như zip | A | S |
| A5 | Đường kẻ dưới `.ap-res-h` | không có (Response là chữ trong thẻ có đệm 24) | `border-bottom:1px var(--line)`, cao tối thiểu 48 | Tuỳ chọn: `.ap-res-h{border-bottom-color:transparent}` | A | S |
| A6 | Chip «200 OK» | pill nền `#102A22` + viền ok 40 %, mono 13 | `.badge` nền ok 12 %, không viền, 11.5/600 | `html[data-theme="frost"] .ap-res-h .badge{box-shadow:inset 0 0 0 1px color-mix(in srgb,currentColor 40%,transparent)}`: cũng đúng cho 4xx/5xx (đã thử) | A | S |
| A7 | Thân response | `pre` trong hộp nền `#09090B`, viền `#27282E`, bo 16, đệm 16; chữ cả khối xanh `#6EE7B7` | JSON nằm thẳng trên thẻ, tô màu theo cú pháp | Hộp: `html[data-theme="frost"] .ap-json{background:var(--bg);border:1px solid var(--line);border-radius:var(--r-5);padding:var(--s-6)}` (đã thử; animation `fade` giữ). Màu một khối xanh là C (giữ tô cú pháp) | A | S |
| A8 | Trạng thái trống của Response và logo Postman | icon «send» **đơn sắc** trong vòng tròn 40 px (nền `#27282E` + viền); tiêu đề 20/600; dòng phụ 14 | logo **Postman cam** 36 px bay nhẹ (`shFloatAp`); tiêu đề 13.5/700. Logo cam cũng ở đầu cột collection | `html[data-theme="frost"] .ap-empty .ico.brand,html[data-theme="frost"] .ap-coll-h>svg{filter:grayscale(1) brightness(1.7)}`; `html[data-theme="frost"] .ap-empty .ico.brand{width:40px;height:40px;padding:10px;border-radius:50%;background:var(--surface-3);border:1px solid var(--line)}` (shFloatAp vẫn chạy); `.ap-empty b{font-size:var(--fs-xl)}`. Test chạm: `api_trang` khoá `.ap-empty .ico.brand{…animation:shFloatAp…}` gốc, giữ nguyên | A | S |
| A9 | Chip method `.ap-m.big` | nền container trạng thái + viền trạng thái 40 % (GET: `#102A22`/ok), bo 12, cao 38 | `--surface-2` + `--fr-kpi-grad`, viền `#32333B`, chỉ chữ có màu | Bỏ `api.css:165`, thay bằng `.ap-m.big{background-image:none}` + từng method: `.ap-m.big.ap-m-get{background:var(--ok-soft);border-color:color-mix(in srgb,var(--ok) 40%,transparent)}`, tương tự post/warn, put/info, delete/err, patch/run, head/accent. Giữ `:focus-within` viền accent | A | S |
| A10 | Ô URL `.ap-url` | bo 12, nền `#09090B`, viền `#27282E`, cao 38, mono 13 | bo 8, nền `--bg #0B0B0D`, viền `--line-strong`, cao 34 | `html[data-theme="frost"] .ap-url{border-radius:var(--r-4)}` (gộp với `api.css:164`). Cao `--h-input` là chung | A | S |
| A11 | Nút Send và Save | Send pill `rounded-full`, cao 36, đệm 0/24, **tím** `#A78BFA`; Save pill phụ | bo 8, trắng + glow | `html[data-theme="frost"] .ap-send,html[data-theme="frost"] .ap-save{border-radius:var(--r-full)}` (đã thử). Màu tím: C theo **D-F8**, không chép | A (hình) / C (màu) | S |
| A12 | Khoảng giữa các thẻ | 24 px (aside ↔ cột; request ↔ response) | `.ap-grid` và `.ap-main` gap 12 | `html[data-theme="frost"] .ap-grid,html[data-theme="frost"] .ap-main{gap:var(--s-8)}`. Test `api_trang:688-697` khoá chuỗi gốc `.ap-grid{…gap:var(--s-5);`; luật Frost thêm sau nên không chạm (đã thử) | A | S |
| A13 | Đệm trong khung request | đệm 24, khoảng các khối 16; «GET request has no body.» 14 `--ink-2` | thanh URL đệm 12/12/0; đường dẫn đã giải 11.5; thân trống 12.5 `--ink-3` | Tuỳ chọn: `.ap-urlbar{padding:var(--s-8) var(--s-8) 0}`, `.ap-resolved,.ap-rtabs{padding-left:var(--s-8);padding-right:var(--s-8)}`, `.ap-none{padding:var(--s-6) var(--s-8)}`. Nhiều luật, cần nhìn lại chiều cao lưới | A | M |
| A14 | Request đang chọn `.ap-r.on` và ô lọc | mục chọn: nền `#27282E` + viền `#27282E`, bo 12, **không vạch trái**; ô lọc bo 12, cao 30 | `--accent-soft` + `--fr-kpi-grad` + vạch trắng 2 px bên trái (`api.css:163`); ô lọc bo 8 | Tuỳ chọn: `api.css:163` → `.ap-r.on{background:var(--surface-3);background-image:none;box-shadow:inset 0 0 0 1px var(--line)}` (vạch trắng đã chọn ở W4 để dễ thấy, nên hỏi lại); `.ap-search .input{border-radius:var(--r-4)}`. Luật gốc `.ap-r.on{…}` khoá ở `api_trang:694`, giữ nguyên | A | S |
| A15 | Cột collection | «Requests» 14/500 + số; danh sách phẳng; method mono luôn xanh | tên collection + logo + cây thư mục, nút ▶ chạy luồng, chữ W ghi, màu theo method | — | C | — |
| A16 | Dòng dưới URL | «No base URL for SIT. Set it in Settings.» hoặc «baseUrl → giá trị» (tím) | đường dẫn đã giải mono 11.5 + `{{var}}` tô `--run` | — | C | — |
| A17 | Thanh env | chỉ có env | env + Project (Pay Core/Tooling) + «Writes go to one project at a time.» | Hình seg là chung (§2) | C | — |
| A18 | Response đã gửi | chip + «ms» | chip + ms + cỡ + Pretty/Raw/Headers + copy + cURL; menu ⋯ collection (`.ag-pop` chung) | — | C | — |

---

## 5. Tổng

| | Secrets | API | Cộng |
|---|---|---|---|
| A | 13: S1-S12, S17 (tuỳ chọn) | 14: A1-A14 (A11 phần hình) | **27** |
| B | 1: S13 | 0 | **1** |
| C | 7: S14-S16, S18-S21 | 4: A15-A18 (+ màu Send ở A11, theo D-F8) | **11** |

Thứ tự đề nghị nếu làm:
1. E1 + E2 + E3: S1, S2, A1, A2, A4 (cùng một khối luật). Đây là chỗ lệch thấy rõ nhất: thẻ phẳng và rim đè chữ.
2. Chiều sâu và viền trạng thái: S3, S9, A3, A6, A9.
3. Icon đơn sắc: S5, A8.
4. Các mục còn lại.

Tất cả A gộp lại vẫn cỡ **S** cho mỗi màn (khoảng 10-15 luật mỗi tệp, chỉ trong khối Frost). Midnight không đổi.

Test cần chạy sau khi sửa:
- `node --test man/secret/tests/sm_trang.test.cjs` (F-SM1);
- `node --test man/api/tests/api_trang.test.cjs` (FR-214 688-697, F-AP1/F-AP2);
- `python3 tests/kiem_mau.py`;
- `thu-w4.cjs` cả hai theme (smSwap, smBar, smDone, apProg, shFloatAp, đổi theme giữa chừng).

Đo 1:1 `tests/proto` không bị chạm (chỉ Midnight).

## 6. Cần chủ khác

`jig-svc-vo`:
- (a) sửa hợp đồng `--fr-deco-img:none` (`ui/ui.css:254`, `ui/README.md:68`), lỗi E1 chung;
- (b) hình `--fr-rim` (răng cưa) so với dải liền của zip;
- (c) tuyết rơi đè chữ (D-F3) so với zip rơi sau thẻ;
- (d) `.ag-pop` chưa có bề mặt glow-violet;
- (e) bo 24 / max-width 1088 / seg pill / tabs không glow (§2).

## 7. Câu hỏi

- **Q1.** Viền ánh tím `#2E2B4A` của `.stitch-glow-violet` (thẻ Response, hộp thoại, Inspect của zip) có tính là «tím của zip» bị loại theo D-F8 không? D-F8 chỉ nói nút chính. Nếu được thì A3 (và `.sm-menu`, `.modal` chung) dùng `color-mix(var(--run) 14%, var(--surface-2))`.
- **Q2.** A14: giữ vạch trắng cho request đang chọn (dễ thấy, quyết ở W4) hay theo zip (nền + viền mảnh)?

Trí nhớ màn (`.claude/agent-memory/jig-svc-{secret,api}/MEMORY.md`) **chưa ghi**, vì đề bài cấm sửa tệp trong repo. Dòng đề nghị ghi khi được phép:
- `2026-12-14 [đối chiếu zip] --fr-deco-img:none làm lệch 4 danh sách nền của .card (ui.css:254) → mất gradient; bỏ rim bằng cách đặt thẳng background-image/size/position/repeat`.
- `2026-12-14 [mock] đặt jig-giao-dien rồi phải reload shell; goto chỉ đổi hash thì shell vẫn Midnight`.

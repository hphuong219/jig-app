# PRD — Theme Storm (mưa + sấm sét) · 2026-12-15

Đầu vào: `yeu-cau.md` (đủ lời Authority và các chốt). PRD anh em: `../prd-jig-theme-frost-2026-12-14/` (D-F*). Vòng xét 1 (sét gắn vào Frost) ở `xet/vong1/` — phần kỹ thuật về lớp sét, khoá lưu, SSH vẫn dùng được.

## 1. Mục tiêu và người dùng
- **P-OPS** (personas-jig-2026-11-20) ngồi cả ngày trong Jig. Muốn thêm một theme «trời giông»: như Frost nhưng mưa rơi thay tuyết, thỉnh thoảng sấm chớp. Không phân tâm khi đọc log/terminal, không nguy cơ co giật do ánh chớp.
- Midnight và Frost giữ nguyên pixel.

## 2. Quyết định (D-S*)
| Mã | Quyết định | Nguồn |
|---|---|---|
| D-S1 | Theme thứ ba `storm`, cạnh `midnight` và `frost`. Bảng màu, cỡ chữ, bố cục **như Frost** (zinc đen, nhấn trắng, full width lề 32); khác Frost ở trang trí: mưa thay tuyết, có sét | Authority «dựng Storm, theo đề xuất» |
| D-S2 | Setup › Appearance có thẻ thứ ba «Storm» («Obsidian rain, distant lightning» — Q-S8), preview vẽ bằng token của theme | lead |
| D-S3 | Mưa: hạt dạng vạch xiên mảnh, rơi cả chiều cao vùng nội dung, nhiều lớp xa/gần, `pointer-events:none`, độ mờ thấp; vẽ CSS (pseudo-element/gradient), không thư viện. Công tắc «Rain», mặc định **bật**, khoá `rain` | chốt 4 |
| D-S4 | Sét: tia SVG gấp khúc ở nền **dưới thẻ** + chớp nhẹ nền, không đè chữ. Công tắc «Lightning», mặc định **tắt**, khoá `lightning`; độc lập với Rain | chốt 1, 5, 6 |
| D-S5 | Khoảng giữa hai cú sét ngẫu nhiên trong [min, max] giây, mặc định 25–60, chỉnh ở Setup › Appearance (`set_min`/`set_max`), kẹp **5–600**, min > max thì đổi chỗ khi lưu; đổi giá trị → cú kế theo giá trị mới, không tải lại | Q-S7 |
| D-S6 | An toàn (WCAG 2.3.1), **không chỉnh được**: ≤ 2 nhịp/cú trong 1 s (≤ 3 đổi sáng/giây); lớp chớp nền opacity đỉnh ≤ .12; nét tia SVG ≤ .35. **Thời lượng và chiều dài đổi theo người dùng 2026-12-15** («hiệu ứng sét làm dài ra», AC-664): cú stSet 2.2 s (trước .9 s), hai đỉnh trong .55 s đầu rồi tắt dần tới ~1.1 s (trước ~.4 s sáng); tia xuống ≥ 88% chiều cao (trước ~60%); `jigSetThu` cách cú trước ≥ 2.2 s để cú không chồng. Giới hạn an toàn ở trên giữ nguyên | chốt 3, Q-S3; người dùng 2026-12-15 |
| D-S7 | ~~Màn SSH: **ẩn hẳn sét** (kể cả Explorer), cú tới hạn khi đang ở SSH thì bỏ~~ — **Đã đảo theo người dùng 2026-12-15** («làm ở SSH đi», AC-663): ở SSH sét (gồm chớp nền) vẫn đánh theo hẹn, lớp nổi z 2 trên terminal, `pointer-events:none`, như tuyết D-F3; `jigSetThu()` đánh cả ở SSH | Q-S4; người dùng 2026-12-15 |
| D-S8 | Tắt hẳn (không DOM, không hẹn giờ) khi: theme ≠ storm, công tắc tắt, Motion = Calm, `prefers-reduced-motion`. Trang ẩn → huỷ hẹn giờ sét; hiện lại → hẹn lại, không chớp bù. Áp cho cả mưa (mưa tắt bằng `animation:none`/`content:none` như D-F2) | chốt 6 |
| D-S9 | Motion = Calm không khoá công tắc Rain/Lightning (như Snowfall) | Q-S6 |
| D-S10 | Không âm thanh, không mục ⌘K; không thư viện, không đổi CSP, không chạm lõi | chốt 4, 8, XÉT vo |
| D-S11 | Chỉ cửa sổ chính (shell.html) có lớp mưa/sét; cửa sổ tách `/ssh/tach` không có | xet/vong1 |
| D-S12 | Frost giữ nguyên (không sét, không mưa). Đổi theme qua lại giữ trạng thái các công tắc | Authority, Q-S2 |
| D-S13 | Hiện thực: lưu `ten_theme:'storm'`; trên html đặt `data-theme="frost"` + `data-troi="storm"` (bảng `GOC={storm:'frost'}`, `JIG_THEME.goc` ở ui/theme-dau.js). Tệp `ui/theme/storm.css` chứa token/luật riêng của Storm (mưa, sét, `--st-rain`) dưới `[data-troi="storm"]`, để cầu (cau/pages.py:13) tự liệt kê `storm` theo tên tệp — không sửa lõi. Lý do: `[data-theme="frost"]` có 507 chỗ ở 12 tệp CSS của 9 chủ; cách này không màn nào phải sửa, frost.css không đổi | xet/jig-svc-vo (P/A 1), xet/jig-svc-ssh |
| D-S14 | ~~Mưa ở SSH: **ẩn hẳn** (chung luật ẩn với sét); không chép luật nâng tuyết shell.html:55~~ — **Đã đảo theo người dùng 2026-12-15** (AC-663): mưa ở SSH nổi z 2 trên terminal, `pointer-events:none`, luật cạnh luật nâng tuyết ở shell.html | Q-S10, vo + ssh; người dùng 2026-12-15 |
| D-S15 | Mưa: 3 lớp, ~56 vạch, opacity .12/.18/.25, chu kỳ 1.6/1.1/0.8 s; giảm ~40 nếu QA thấy rối | Q-S11, vo |
| D-S16 | `gdSua` kẹp `set_min/set_max` (5–600, min>max đổi chỗ) — Setup cũng kẹp ở ô | xet vo + setup |
| D-S17 | Hàng Rain/Lightning/ô giây luôn hiện ở Setup; theme ≠ Storm thì mờ + tip «Storm theme only» (như Snowfall) | xet setup |

## 3. FR
### FR-303
Theme `storm` chọn được ở Setup › Appearance (thẻ thứ ba), chuyển mượt như D-F7, lưu `ten_theme:'storm'`, mọi màn hiển thị như Frost về màu/bố cục.
### FR-304
Lớp mưa ở shell khi storm ∧ rain ∧ Motion ≠ Calm ∧ không reduced-motion.
### FR-305
Lớp sét `.st-set` (lớp mưa `.st-mua`) khi storm ∧ lightning ∧ Motion ≠ Calm ∧ không reduced-motion ∧ không ở màn SSH; an toàn theo D-S6; không chặn tương tác, không lộ với trình đọc màn hình.
### FR-306
Setup › Appearance (khi theme = Storm): công tắc Rain, công tắc Lightning, hai ô số «Every … to … seconds» (khoá khi Lightning tắt).

## 4. AC (mỗi AC có falsifier) — chủ và cỡ chốt sau XÉT vòng 2
| AC | Nội dung | Falsifier | Chủ dự kiến |
|---|---|---|---|
| AC-653 | Nền tảng: `storm` vào danh sách theme (`JIG_THEME.ds`), `data-theme` đặt lúc nạp, chuyển mượt; `gdSua` (ui/chung.js:162) giữ `rain`, `lightning`, `set_min`, `set_max`; `theme-dau.js` đưa các khoá vào chuỗi chống phát lại và detail `jig-theme` (cả ui/jig.js:283) | Lưu `lightning:true` → `gdSua({co:…})` → mất `lightning`; chọn storm → tải lại → về midnight; đổi Rain ở cửa sổ khác không phát `jig-theme` | vo |
| AC-654 | Mọi màn ở Storm (tắt Rain + Lightning) giống Frost 0 px; không màn nào phải sửa | Ảnh Storm (tắt hiệu ứng) vs Frost khác > 0 px ở một màn | vo |
| AC-655 | Setup: thẻ Storm thứ ba (THEME_CARD + mảng `ids` setup.js:372-375, THEME_TEN midnight.py:727), preview tra token theo gốc (`themeVars` setup.js:386) + vạch mưa `--st-rain` | Thẻ Storm không hiện hoặc thành «Coming soon»; preview Storm trống màu; chọn Storm → tải lại → mất | setup |
| AC-661 | Setup: công tắc Rain (mặc định bật), Lightning (mặc định tắt), luôn hiện, mờ + tip khi theme ≠ Storm; ghi qua `lookSet`; giữ sau tải lại và sau đổi Text size | Bật Lightning → đổi Text size → tải lại → về tắt; ở Frost công tắc bấm được; Rain mặc định tắt | setup |
| AC-662 | Setup: hàng «Time between strikes», ô «Every [25] to [60] seconds»; ghi khi `change`, làm tròn, kẹp 5–600, min>max đổi chỗ, rỗng không ghi; khoá khi Lightning tắt hoặc theme ≠ Storm | Nhập 3 → lưu 3; nhập 90/30 → lưu min 90; Lightning tắt mà ô sửa được; ô rỗng ghi 0 | setup |
| AC-656 | Mưa: hiện đúng một lớp khi storm+rain+Full+không reduced-motion; tắt/Calm/reduced-motion/theme khác → gỡ ngay, không tải lại; không chặn click | Calm vẫn mưa; Frost/Midnight có lớp mưa; click qua vùng mưa không ăn | vo |
| AC-657 | Sét hiện/gỡ: đúng một lớp sét khi đủ điều kiện; mất điều kiện → gỡ + huỷ hẹn giờ ngay; cửa sổ khác nhận qua `storage`; không có ở `/ssh/tach` | Chuyển Calm mà vẫn chớp; hai lớp sét sau bật/tắt nhiều lần; Frost có lớp sét | vo |
| AC-658 | Sét an toàn: khoảng cú theo `set_min/max` (thiếu → 25/60, ngoài 5–600 → kẹp); ≤ 2 nhịp/cú/1 s; chớp ≤ .12, tia ≤ .35; `pointer-events:none`; `aria-hidden`; không focus; trang ẩn → không hẹn giờ | Đặt 5–6 s mà khoảng đo ngoài [5,6]; `set_min:1` trong localStorage → cú cách < 5 s; 4 chớp trong 1 s; Tab dừng ở lớp sét | vo |
| AC-659 | ~~SSH: không có sét (ẩn hẳn, bỏ cú)~~ (thay bằng AC-663, người dùng 2026-12-15: SSH có mưa, sét nổi z 2); hook `window.jigSetThu()` ép cú để đo | Ép cú ở SSH, ảnh CDP vùng `.sh-xts`/Explorer khác 0 px; đột biến bỏ luật ẩn phải làm test đỏ | vo |
| AC-660 | Midnight và Frost: ảnh mọi màn khác 0 px so với mốc «tuyết đè terminal»; test khung_midnight chỉ đổi phần danh sách theme/detail sự kiện | Diff ảnh ≠ 0 px; khung_midnight đổi ngoài các dòng đó | vo |

Test: vo ở `tests/khung_storm.test.cjs` (tests/** không có chủ — giao qua scope đơn vị, xem Plan) (DOM giả, mock timers, mỗi ca mang mã AC); setup ở `man/setup/tests/setup_midnight.test.cjs` (ca `AC-655/661/662`) + check storm trong `setup_cau.py`; F-ST3/F-ST5 xanh không sửa (+ miễn trừ lệch prototype M-ST20, lead ghi §9 PRD midnight và `tests/proto/mien_tru.json`). Kiểm mắt: Chromium headless trên .203 (/dev/shm, MemoryMax), mọi màn × 3 theme.

## 5. Màn bị chạm
- **vo**: ui/theme-dau.js, ui/chung.js, ui/jig.js, ui/theme/storm.css (mới), shell.html, tests/khung_storm.test.cjs — AC-653, 654, 656–660. Cỡ M,S,M,M,S,S,S.
- **setup**: setup.js, setup.css, man/setup/cau/midnight.py, test setup — AC-655, 661, 662 (mỗi cái S).
- **ssh, cho, jenkins, git, argo, secret, api**: không sửa (D-S13). Lõi không sửa.
- **lead**: miễn trừ M-ST20 (§9 PRD midnight + tests/proto/mien_tru.json).
- Tổng cỡ **L** (10 AC, 2 chủ). Không đổi stack.
- Tiền đề: thay đổi «tuyết đè terminal» (chưa commit) của vo phải commit trước — làm mốc ảnh cho AC-660.

## 6. Câu hỏi mở (Q1 vòng 2)
- Q-S8: Chữ — thẻ «Storm — Obsidian rain, distant lightning»; «Rain falls behind the cards. Stops when Motion is Calm.»; «Lightning flickers behind the cards now and then. Stops when Motion is Calm.»; «Time between strikes — Every [25] to [60] seconds»; toast «Rain on/off», «Lightning on/off».
- Q-S10: Mưa ẩn hẳn ở SSH (đề xuất vo + ssh + lead).
- Q-S11: Mật độ mưa theo D-S15, chốt bằng ảnh/video ở QA.
- Q-S12: Hàng Rain/Lightning/giây ở theme khác hiện mờ (đề xuất) thay vì ẩn.

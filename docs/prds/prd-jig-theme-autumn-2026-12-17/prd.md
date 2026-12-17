# PRD — Theme Autumn (lá thu rơi, đọng, công nhân dọn lá) · 2026-12-17 · v1 — Q1 duyệt 2026-12-17 (mọi đề xuất)

Đầu vào: `yeu-cau.md`; XÉT: `xet/jig-svc-vo.md`, `xet/jig-svc-setup.md`, `xet/jig-svc-ssh.md`. PRD anh em: `../prd-jig-theme-frost-2026-12-14/` (D-F*, tuyết đọng + lao công AC-676..680), `../prd-jig-theme-storm-2026-12-15/` (D-S*). Mã cấp từ AC-721, FR-319 (lớn nhất trước đó AC-720, FR-318).

## 1. Mục tiêu và người dùng
- **P-OPS** (personas-jig-2026-11-20) ngồi cả ngày trong Jig. Muốn theme «mùa thu»: lá rơi lả tả, đọng thành lớp mỏng ở đáy, thỉnh thoảng một công nhân cầm chổi đi ngang quét sạch.
- Không che chữ, không chặn click, không đụng focus/IME terminal; tắt được.
- Midnight, Frost, Storm giữ nguyên pixel (trừ lưới thẻ ở Setup › Appearance, D-A13).

## 2. Quyết định (D-A*) — Authority duyệt Q1 2026-12-17 theo đề xuất
| Mã | Đề xuất | Nguồn |
|---|---|---|
| D-A1 | Theme thứ tư `autumn`, riêng, không gắn Frost/Storm. Bảng màu như Frost: lưu `ten_theme:'autumn'`, html `data-theme="frost"` + `data-troi="autumn"` (`GOC.autumn='frost'`), tệp `ui/theme/autumn.css` chỉ chứa token trang trí `--au-*` (Q-A1) | D-S13; xet vo §2 |
| D-A2 | Setup › Appearance thẻ thứ tư «Autumn», câu thẻ «Obsidian autumn, falling leaves» (Q-A6); preview vẽ lá bằng gradient CSS (không mask SVG data-URI — kiem_icon.py cấm), màu `--au-leaf-*`, không công nhân, không chuyển động | xet setup |
| D-A3 | Lá rơi: 14 phần tử `<i>` vẽ bằng CSS (border-radius), **không SVG** (kiem_icon cấm `<svg`/data:image); cam/đỏ/vàng ấm, độ mờ thấp, rơi chéo + lắc + xoay, `@keyframes` chỉ transform/opacity; `pointer-events:none`, `aria-hidden`. Công tắc «Falling leaves», mặc định bật, khoá `leaves` | xet vo §3 |
| D-A4 | Đọng: canvas `.au-dong` cao **24 px** ở đáy `#view`, z 2, không bắt click; lá chạm đáy (sự kiện `animationiteration`) được giữ với xác suất **p ≈ 0,12** (đầy sau ~4 phút); trần **N = 40**, quá trần bỏ lá cũ nhất, vài lá cũ nhất vẽ mờ dần. Ẩn khi có ngăn kéo/hộp thoại (co-nen) và ở SSH. Số phần tử DOM cố định (~16) | xet vo, setup; Q-A2 |
| D-A5 | Công nhân: vẽ canvas 2D trên `.au-dong`, theo khuôn lao công tuyết (AC-679/680, `veNguoi` shell.html:618 — **chép riêng**, Q-A11), rAF chỉ chạy trong lượt quét (~11 s), lá bị chổi qua thì bay lên/mờ rồi mất; đi hết = sạch. Xuất hiện khi dải đầy hoặc tới hẹn ngẫu nhiên **3–6 phút cố định** (Q-A4); tới hẹn mà < 5 lá thì bỏ lượt (Q-A8). Ẩn khi thanh Save/Revert của Setup đang hiện. Công tắc «Leaf sweeper», mặc định bật, khoá `sweeper`; tắt thì lá vẫn đọng tới trần rồi lá cũ mờ dần | xet vo, setup |
| D-A6 | Tắt hẳn (không DOM, không hẹn giờ) khi theme ≠ autumn, công tắc tắt, Motion = Calm, `prefers-reduced-motion` (D-S8). Trang ẩn → dừng, huỷ hẹn; hiện lại → hẹn lại, không bù | D-S8 |
| D-A7 | Motion = Calm không khoá công tắc (D-S9). Tắt «Falling leaves» thì công tắc «Leaf sweeper» khoá, tip «Turn on Falling leaves first» | D-S9; xet setup |
| D-A8 | SSH: lá rơi nổi trên terminal (z 2, `pointer-events:none`, luật cạnh shell.html:59-60). Dải đọng + công nhân ẩn (cạnh luật `.fr-dong` shell.html:66). Ở SSH lá chạm đáy **không** tích ngầm; công nhân đang đi mà chuyển sang SSH thì ẩn ngay, hẹn lùi tới khi rời SSH. JS lá/công nhân không gọi focus/blur, không gắn keydown/composition | xet ssh; Q-A3 |
| D-A9 | DOM + JS chỉ ở `shell.html` (khối mới sau `const hashMan`, :749-755 — không chen giữa khối sét và hashMan vì khung_storm:267 cắt đoạn đó). Không đặt vào `ui/chung.js`/`theme-dau.js` (sẽ lọt vào `/ssh/tach`) | xet vo, ssh |
| D-A10 | Không âm thanh, không mục ⌘K, không click gọi công nhân (Q-A10), không thư viện, không đổi CSP, không chạm lõi (`cau/pages.py` tự nhận autumn.css) | D-S10 |
| D-A11 | Hàng công tắc Autumn ở Setup luôn hiện; theme ≠ Autumn thì mờ + tip «Autumn theme only» (D-S17) | D-S17 |
| D-A12 | Đổi theme qua lại giữ trạng thái công tắc; lớp lá đọng không lưu (tải lại = sạch) | lead |
| D-A13 | Thẻ đứng **thứ tư**: `_themes()` (midnight.py:747) xếp theo thứ tự cố định midnight, frost, storm, autumn (Q-A9). Lưới thẻ: đủ 4 thẻ thì 4 cột, cửa sổ < ~1000 px thì 2×2 (`:has`); 3 thẻ giữ nguyên pixel. Miễn trừ prototype M-ST23 | xet setup, vo |

## 3. FR
- **FR-319** Theme `autumn` chọn được ở Setup › Appearance (thẻ thứ tư), lưu `ten_theme:'autumn'`, mọi màn như Frost về màu/bố cục.
- **FR-320** Lớp lá rơi ở shell khi autumn ∧ leaves ∧ Motion ≠ Calm ∧ không reduced-motion.
- **FR-321** Lá chạm đáy đọng ở dải 24 px theo D-A4, trần N, không chặn tương tác.
- **FR-322** Công nhân quét sạch dải theo D-A5; không chặn tương tác, không lộ với trình đọc màn hình.
- **FR-323** Setup › Appearance: công tắc Falling leaves, Leaf sweeper (D-A7, D-A11).

## 4. AC (mỗi AC có falsifier)
| AC | Nội dung | Falsifier | Chủ · cỡ |
|---|---|---|---|
| AC-721 | Nền tảng: `GOC.autumn='frost'`, `JIG_THEME.ds` có autumn; `gdSua` (chung.js:158-167) giữ `leaves`, `sweeper`; theme-dau.js (:12, :20-29) đưa khoá vào chuỗi `moi` và detail `jig-theme` 12 khoá; lớp `jig-la-tat`/`jig-don-tat`; `autumn.css` có token dưới `html[data-theme="frost"][data-troi="autumn"], html[data-theme="autumn"]`; jig.js:11, :302-304 | `gdSua({co})` làm mất `sweeper`; chọn autumn → tải lại → về midnight; bật/tắt leaves không phát `jig-theme` | vo · S |
| AC-722 | Mọi màn Autumn (tắt leaves + sweeper) giống Frost (`snow:false`) 0 px | Ảnh khác > 0 px ở một màn | vo · S |
| AC-723 | Setup: thẻ Autumn thứ tư (THEME_TEN midnight.py:740-750; THEME_ORDER + THEME_CARD setup.js:373-374; setup.css:207,230-233), `_themes()` xếp cố định, lưới 4 cột / 2×2, preview lá; chọn → tải lại vẫn giữ. Không có autumn.css thì không có thẻ, không «Coming soon» | Thẻ không hiện hoặc «Coming soon»; thẻ ở vị trí 2; preview trống màu; ở 820 px thẻ < 140 px rộng; tải lại mất | setup · S |
| AC-724 | Setup: công tắc Falling leaves, Leaf sweeper (mặc định bật), luôn hiện; theme ≠ Autumn mờ + tip; leaves tắt → sweeper khoá + tip; ghi qua `lookSet`; giữ sau tải lại và đổi Text size (setup.js:344, sau :398, :454-462, :667; setup.css:246) | Tắt sweeper → đổi Text size → tải lại → bật lại; ở Frost bấm được; leaves tắt mà sweeper bấm được | setup · S |
| AC-725 | Lá rơi: đúng một lớp khi đủ điều kiện; mất điều kiện → gỡ ngay không tải lại; không chặn click; `aria-hidden`; không ở `/ssh/tach` | Calm vẫn rơi; Storm có lá; click qua vùng lá không ăn; hai lớp sau bật/tắt nhiều lần | vo · M |
| AC-726 | Đọng: chỉ giữ ~p lá chạm đáy; hook `window.jigLaThu()` trả số lá đọng ≤ N; quá trần bỏ lá cũ; ẩn khi co-nen; dải 24 px không che nút đáy (đo hình học) | Sau 10 phút mock timer `jigLaThu()` > N; p = 1 (mọi lá đều đọng); nút đáy nằm trong vùng dải | vo · M |
| AC-727 | Công nhân: tới khi đầy hoặc hẹn 3–6 phút; < 5 lá bỏ lượt; một lượt ~11 s, xong `jigLaThu()` = 0; sweeper tắt → không xuất hiện, huỷ hẹn; trang ẩn → không hẹn; savebar Setup hiện → ẩn; chỉ một công nhân; hook `window.jigDonLa()` ép lượt; rAF dừng ngoài lượt | Ép lượt xong còn lá; sweeper tắt vẫn hiện; trang ẩn vẫn hẹn; rAF còn chạy sau lượt; hai công nhân cùng lúc | vo · M |
| AC-728 | SSH: ở `body[data-man=ssh]` lớp lá `zIndex` 2 + `pointer-events:none`; dải + công nhân `visibility:hidden`; `elementFromPoint` tâm terminal trả iframe; không tích ngầm; công nhân ẩn ngay khi vào SSH; `/ssh/tach` không có phần tử lá, không có `jigDonLa` | Bỏ luật ẩn → test vẫn xanh (đột biến); chuyển JS sang chung.js → ca tach vẫn xanh; vào SSH mà `jigLaThu()` vẫn tăng | vo · S |
| AC-729 | Midnight/Frost/Storm: mọi màn khác 0 px so với mốc trước thay đổi, trừ khung `.st-themes` của Setup › Appearance (miễn trừ) | Diff ảnh ≠ 0 px ngoài `.st-themes` | vo · S |

Test (QC lập phiếu ở Plan): vo `tests/khung_autumn.test.cjs` (DOM giả, mock timers, ca mang mã AC); setup ca AC-723/724 ở `man/setup/tests/setup_midnight.test.cjs`, sửa ca AC-655 `setup_cau.py:78`, miễn trừ M-ST23 ở `setup_proto.test.cjs` + `tests/proto/mien_tru.json`. **Test đang ghim sẽ đỏ, QC sửa kèm AC-721:** khung_storm:165-168 (danh sách theme), danh sách khoá detail ở giao_dien:58, khung_storm:71/102/549, khung_tuyet_dong:15/73/98, khung_midnight:451 (giữ một dòng — AC-660), setup_cau.py:78 (nới thứ tự tương đối). Kiểm mắt: Chromium headless .203 (/dev/shm, MemoryMax), mọi màn × 4 theme, video một lượt công nhân.

## 5. Màn bị chạm
- **vo**: ui/theme-dau.js, ui/chung.js, ui/jig.js, ui/theme/autumn.css (mới), shell.html — AC-721, 722, 725–729 (S,S,M,M,M,S,S).
- **setup**: setup.js, setup.css, man/setup/cau/midnight.py — AC-723, 724 (S,S). Phụ thuộc AC-721.
- **ssh**: không sửa tệp (xác nhận D-A8). **qc**: sửa test ghim + phiếu test.
- Lõi, màn khác: không sửa. **Không đổi stack.** Cỡ tổng **L** (9 AC, 2 chủ làm mã + QC).

## 6. Câu hỏi Q1 (đề xuất in đậm)
- Q-A1 Bảng màu: **như Frost, chỉ thêm lá + công nhân** / đè vài màu nhấn ấm (M, soát tương phản) / bảng màu riêng (L+, không nên).
- Q-A2 Mật độ: **14 lá rơi, giữ ~12% lá chạm đáy, trần 40, đầy sau ~4 phút**; chốt bằng video ở QA.
- Q-A3 SSH: **lá rơi đè terminal, ẩn dải đọng + công nhân** / ẩn hết lá ở SSH.
- Q-A4 Lịch công nhân: **cố định 3–6 phút + khi đầy** / thêm ô chỉnh phút ở Setup (+1 AC S).
- Q-A5 Hình công nhân: **phẳng tối giản, màu theo token** (như lao công tuyết) / hoạt hình có màu (áo cam, mũ).
- Q-A6 Chữ: thẻ **«Autumn — Obsidian autumn, falling leaves»**; «Leaves drift down and pile up at the bottom. Stops when Motion is Calm.»; «A sweeper clears the pile now and then.»; toast «Leaves on/off», «Sweeper on/off».
- Q-A7..A11 (nhỏ, đề xuất mặc định): tắt lá thì **khoá** công tắc công nhân; dải < 5 lá thì **bỏ lượt**; thẻ đứng **thứ tư**; **không** ⌘K/click gọi công nhân; vẽ công nhân **chép riêng** (không đụng test tuyết).

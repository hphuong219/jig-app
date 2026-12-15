# PRD — Frost: tuyết đọng ở đáy · 2026-12-15

Đầu vào: `yeu-cau.md`, `xet/jig-svc-vo.md` (phương án 1). PRD anh em: `../prd-jig-theme-frost-2026-12-14/`, `../prd-jig-theme-storm-2026-12-15/`.

## 1. Mục tiêu và người dùng
- **P-OPS** (personas-jig-2026-11-20) ngồi cả ngày trong Jig ở theme Frost. Muốn tuyết «rơi xuống đất» và đọng dày dần, nhưng không che nội dung, và xoá được bằng một cú bấm.

## 2. Quyết định (D-T*)
| Mã | Quyết định | Nguồn |
|---|---|---|
| D-T1 | Một lớp `div.fr-dong` ở đáy `#view`, cùng cấp `.fr-tuyet`, do `veTuyet` tạo/gỡ cùng điều kiện tuyết (Frost, không `data-troi`, Snowfall bật, **công tắc Settled snow bật (D-T12, shell đọc lớp `html.jig-tuyet-dong`; veTuyet tách biến `dong`, giữ biến `bat` cho `.fr-tuyet`)**, không Calm, không reduced-motion). z 0 dưới iframe, `pointer-events:none`, `aria-hidden` | XÉT vo (1) |
| D-T2 | Cao tối đa 24 px (< đệm đáy 32 px của `.view`) → không che thẻ, nút, thanh dính (Setup savebar, Git bulk, Argo jump) | Authority, XÉT vo |
| D-T3 | Dày dần bằng keyframe `transform: scaleY(.04→1)`, origin bottom, 15 phút, `forwards`; hai gò lệch nhịp; không hẹn giờ JS. Vẽ bằng radial-gradient (không `data:image/svg`, không `<svg>`) | Authority, XÉT vo |
| D-T4 | Mặt nạ hạt tuyết nới tới ~96% chiều cao để hạt «chìm» vào lớp đọng; ghi đè trong shell, **không sửa `ui/theme/frost.css`** | XÉT vo |
| D-T5 | Màn SSH: lớp đọng ẩn bằng `visibility:hidden` (không gỡ) → rời SSH quay lại vẫn giữ độ dày | Authority |
| D-T6 | Không lưu **độ dày**: không localStorage, không sessionStorage cho độ dày. Nạp lại shell, tắt/bật Snowfall hay Settled snow, đổi theme → về 0. (Khoá bật/tắt ở D-T12 là thứ duy nhất được lưu) | Authority (đã chốt) |
| D-T12 | Công tắc **«Settled snow»** ở Setup › Appearance, ngay dưới Snowfall; khoá `jig-giao-dien.snow_dong` (bool) qua `gdSua`/`lookSet`, vào chuỗi `moi` và detail `jig-theme` (theme-dau.js, nhánh dự phòng jig.js). Hàng luôn hiện; mờ + tip «Frost theme only» khi theme ≠ Frost, «Turn on Snowfall first» khi Snowfall tắt (như Snowfall/Rain). Mặc định **TẮT** (Q-T4): `snow_dong === true`, lớp dương `jig-tuyet-dong`. Câu phụ (Q-T5): «Snow builds up along the bottom edge over 15 minutes. Stops when Motion is Calm.» Calm không khoá công tắc. Tắt → gỡ `.fr-dong` và ẩn nút xoá | Authority «thêm button để bật» |
| D-T7 | Nút `button#rail-tuyet` ngay trên `#rail-tim` (Find) ở rail; icon có sẵn **`sparkle`** (Q-T2) (32×32), `title`/`aria-label` «Clear settled snow»; KHÔNG lớp `.rail-item` (tránh test đếm rail), KHÔNG icon mới (LINE = 54) | Authority, XÉT vo |
| D-T8 | Nút hiện khi và chỉ khi có `.fr-dong` và màn ≠ SSH, ngay từ lúc lớp mới tạo (Q-T3). Bấm: gỡ và tạo lại `.fr-dong` (tích lại từ 0); focus giữ trên nút; không ghi storage | Authority, XÉT vo |
| D-T9 | Bảng lệnh (⌘⇧P «Find any action») có lệnh «Clear settled snow» khi và chỉ khi nút hiện. Không thêm lệnh bật/tắt Settled snow (Q-T6) | Authority |
| D-T10 | Storm, Midnight: không có phần tử; thêm luật phòng thủ `display:none` trong shell (không đụng `storm.css`) | XÉT vo |
| D-T11 | Ràng buộc «Frost 0 px so với mốc 09a9a18» của đợt Storm (AC-660, D-S12, §1 PRD Storm) chỉ ràng buộc đợt Storm; từ đợt này Frost được khác mốc ở đúng hai chỗ: lớp đọng và mặt nạ nới. `frost.css` vẫn không đổi (test AC-660 giữ xanh) | Authority 15/12 (Q-T1) |

## 3. FR
### FR-307
Lớp tuyết đọng ở đáy vùng màn theo D-T1…D-T6, D-T10.
### FR-308
Nút xoá tuyết đọng trên Find và lệnh «Clear settled snow» trong bảng lệnh theo D-T7…D-T9.
### FR-309
Công tắc bật/tắt «Settled snow» ở Setup › Appearance và khoá lưu `snow_dong` theo D-T12.

## 4. AC
| AC | Đo được | Falsifier (làm nó sai) | Chủ |
|---|---|---|---|
| AC-668 | Frost + Snowfall: đúng 1 `.fr-dong` trong `#view` sau `.fr-tuyet`; z 0, pointer-events none, bottom 0; lúc tạo cao ≤ 2 px, tua 15 phút (currentTime) đạt 24 ±1 px, playState `finished`; `elementFromPoint` ở đáy−10 trả iframe; hạt rơi tới ≥ 94% chiều cao; ở SSH `visibility:hidden`, rời SSH quay lại độ dày giữ nguyên; `veTuyet` đọc `snow_dong` bằng biến riêng (giữ chuỗi khung_storm:118) | Có `.fr-dong` ở Midnight/Storm/Calm/Snowfall tắt/reduced-motion; z ≥ 1 hoặc bắt chuột; đầy ngay lúc tạo hoặc còn `running` sau 15 phút; thấy ở SSH; quay lại SSH→màn khác mà về 0; `git diff 09a9a18 -- ui/theme/frost.css` khác rỗng; shell.html có `data:image/svg` hoặc `<svg`; `snow_dong` tắt mà vẫn có `.fr-dong`; bật/tắt `snow_dong` làm tạo lại `.fr-tuyet`; tắt rồi bật mà độ dày không về 0 | vo |
| AC-669 | `button#rail-tuyet` ngay trước `#rail-tim` trong `#rail`; hiện ⇔ có `.fr-dong` ∧ màn ≠ SSH; bấm → `.fr-dong` là phần tử mới, cao ≤ 2 px rồi tích lại; localStorage/sessionStorage không đổi; Find/Setup và thứ tự Tab giữ; bảng lệnh có «Clear settled snow» ⇔ nút hiện | Nút hiện ở Midnight/Storm/Snowfall tắt/Calm/SSH; bấm mà không về 0 hoặc không tích lại; bấm ghi storage; `snow_dong` tắt mà nút hoặc lệnh vẫn hiện; `giao_dien.test.cjs:127` hay `khung_midnight.test.cjs:205` đổi kết quả; LINE icon ≠ 54 | vo |

| AC-670 | Khoá `snow_dong`: `gdSua` (ui/chung.js:165) chuẩn hoá theo Q-T4; ui/theme-dau.js :21 đọc, :25 lớp html, :31 vào chuỗi `moi`, :33 detail (10 khoá); nhánh dự phòng ui/jig.js:293; đổi `snow_dong` phát `jig-theme` và shell cập nhật không nạp lại. shell.html không sửa | Giá trị lạ không về mặc định; lưu khoá khác làm mất `snow_dong`; đổi mà không phát `jig-theme`; lớp html không khớp khoá; detail/JSON thiếu khoá (cả nhánh dự phòng) | vo |
| AC-671 | Setup › Appearance có hàng «Settled snow» ngay sau Snowfall (`dongRow`, setup.js:344, mẫu `gapTip`/`gapMark`); bấm ghi `jig-giao-dien.snow_dong` qua `lookSet` (không qua Save, không đổi khoá khác); khoá theo thứ tự tip «Frost theme only» rồi «Turn on Snowfall first»; tắt Snowfall ngay trong Setup thì hàng khoá tại chỗ; mặc định Setup = mặc định `gdSua`; preview Setup KHÔNG vẽ lớp đọng | Bấm mà localStorage không đổi; ở Midnight/Storm hoặc Snowfall tắt mà bấm được; hàng không ngay sau Snowfall; tắt Snowfall trong Setup mà hàng vẫn bấm được; bấm làm mất khoá khác/gửi sang app/đi qua Save; mặc định lệch gdSua; tip sai thứ tự | setup |

Phụ thuộc: AC-670 → AC-668 → AC-669 (cùng shell.html, tuần tự); AC-671 sau AC-670 (cần khoá), song song với AC-668/669 (khác tệp).

## 5. Màn bị chạm
- `jig-svc-vo` (shell.html, ui/chung.js gdSua, ui/theme-dau.js, nhánh dự phòng ui/jig.js; có thể khối Frost của ui/ui.css).
- `jig-svc-setup` (setup.js hàng Settled snow, setup.css:246 `.st-dong`; sửa `setup_midnight.test.cjs:1153-1154` vì ca AC-661 ghim ba hàng sau Snowfall; thêm ca AC-671). Cần miễn trừ prototype mới **M-ST21** (`label.st-opt.st-dong` và nhãn mới): lead ghi §9 PRD Midnight; `tests/proto/mien_tru.json` và MIEN ở `setup_proto.test.cjs:34` giao setup trong scope AC-671.
- Không chạm lõi, không đổi stack.
- Bẫy thêm khoá (AC-670 sửa đúng các dòng): `giao_dien.test.cjs:58` (MAC), `khung_storm.test.cjs:71` (9→10 khoá), `:102` (detail nhánh dự phòng), `:516` (JSON trong ca AC-660), `khung_midnight.test.cjs:451`.
- Test (tests/** là ngoài): ca AC-668/669/670 đặt trong **tệp test mới** `tests/khung_tuyet_dong.test.cjs` — KHÔNG thêm ca vào `khung_midnight.test.cjs` (khung_storm:525-527 chỉ cho tệp đó khác mốc 09a9a18 đúng dòng :451); phải giữ xanh `giao_dien.test.cjs`, `khung_storm.test.cjs` (AC-660 diff frost.css, :118 chuỗi điều kiện veTuyet), `khung_midnight.test.cjs:322-349` (chuỗi `.fr-tuyet` — chỉ THÊM luật), `kiem_icon.py`.

## 6. Câu hỏi (đã đóng)
Q1 DUYỆT 2026-12-15, Authority «duyệt, theo đề xuất» cho Q-T1…Q-T6: Q-T1 ràng buộc 0 px của AC-660 chỉ cho đợt Storm; Q-T2 `sparkle`; Q-T3 nút hiện ngay; Q-T4 mặc định TẮT; Q-T5 câu phụ như D-T12; Q-T6 không thêm lệnh bật/tắt.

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

---
## Vòng 2 — tuyết đọng tích không đều, thấy rõ (2026-12-15)
Lý do: Authority chê AC-668 «mọc lên đều tăm tắp», «không thấy rõ». Nghiên cứu: `nghien-cuu/tuyet-dong-tham-khao.md`.

### Quyết định (Authority «duyệt, theo đề xuất»)
| Mã | Quyết định | Thay |
|---|---|---|
| D-T13 (Q-T7) | Lớp đọng vẽ bằng **canvas 2D heightmap** ở đáy `#view`: mảng độ cao theo cột ~2 px; bồi bump nhỏ ở x ngẫu nhiên (trọng số noise tần thấp, hoặc theo chỗ bông `.gan`/`.giua` chạm đáy); lở theo góc nghỉ (cột kề chênh > ~1.2 px chuyển một phần); cao ban đầu ~4 px, tăng nhanh rồi chậm dần tới trần 24 px; mép cong, thân gradient trắng xanh → xanh xám lạnh, viền sáng 1 px, vài điểm lấp lánh. Vẽ lại thưa (~2 Hz) chỉ khi có bồi, dừng hẳn timer khi đầy hoặc trang ẩn; không rAF liên tục; không thư viện, không SVG, không đổi CSP | D-T3 (scaleY một khối) |
| D-T14 (Q-T8) | Lớp đọng nằm **TRÊN** nội dung (z 2, `pointer-events:none`, aria-hidden), cao ≤ 24 px. Màn có thanh dính đáy (Setup `.st-savebar`, Git `.gl-bulk`, Argo `.ag-jump`) không bị che — cách làm chờ XÉT | D-T1/D-T2 (z 0 dưới iframe, «không che gì») |
| D-T15 (Q-T9) | Giữ «Settled snow» mặc định TẮT (Q-T4) | — |
Giữ nguyên: SSH ẩn nhưng giữ độ dày (D-T5, Authority chốt lại); không lưu độ dày (D-T6); nút xoá + lệnh (D-T7..T9) — bấm xoá thì heightmap về 0; tắt ở Midnight/Storm/Calm/reduced-motion.

### FR-310
Tuyết đọng tích không đều trên canvas heightmap và thấy rõ trên nội dung, theo D-T13, D-T14.

### Sau XÉT vòng 2 (xet/*-vong2.md)
- vo: AC-676 cỡ M, chỉ shell.html + test. Canvas theo `#view` (DPR ≤ 2, ResizeObserver nội suy mảng), tick `setTimeout` 500 ms theo khuôn khối sét, dừng khi đầy/ẩn trang/SSH/gỡ; hook `globalThis.jigDongThu(n)` cho QA; màu canvas đọc từ token (kiem_mau cấm rgba/#hex cả trong JS). Trần riêng từng cột 14–24 px để lúc đầy không thành dải phẳng.
- setup, git, argo: thanh dính đáy (`.st-savebar`, `.gl-bulk`) dừng cách đáy iframe 32 px (đệm `.view`) → dải ≤ 24 px không che (đo Chromium; **chưa đo WKWebView**). `.ag-jump` nằm trong ngăn kéo, cách đáy ~54 px. Chỗ bị che thật: chân ngăn kéo/hộp thoại (Argo `.ag-lg-foot`, Git thân ngăn kéo, Secrets `.sm-fl-foot`).
- Không chủ màn nào phải sửa tệp: shell ẩn lớp đọng khi có ngăn kéo/hộp thoại (`body.co-nen`). Dự phòng của Argo: argo.css tăng đệm chân ngăn kéo log khi `html.jig-tuyet-dong`. Dự phòng Git: `git.css:67` `bottom:var(--s-8)` nếu Mac đặt thanh sát đáy.
- Toast (ui/ui.css:185, bottom 20) lấn 4 px vào dải, chữ không bị che — không làm.

### AC
| AC | Đo được | Falsifier | Chủ |
|---|---|---|---|
| AC-676 | Canvas `.fr-dong` z 2, pointer-events none, aria-hidden ở đáy `#view`; lúc bật trung bình 3–5 px; heightmap không đều (bồi bump Gauss ở x ngẫu nhiên, lở khi hai cột kề chênh > ngưỡng); hai cột kề chênh ≤ 1,5 px sau lở; mỗi cột ≤ trần riêng (14–24 px), không cột nào > 24 px; lúc đầy độ lệch chuẩn ≥ 1,5 px; tick ≤ 2 Hz bằng setTimeout, dừng khi đầy/trang ẩn/SSH/tắt; SSH ẩn giữ mảng; nút xoá/lệnh (AC-669) → mảng về 0 rồi tích lại; resize giữ hình (nội suy); màu từ token; tắt ở Midnight/Storm/Calm/reduced-motion/snow_dong tắt | Mọi cột bằng nhau ở một thời điểm (dâng đều); lúc đầy std < 1,5 px; rAF liên tục hoặc timer còn sau khi đầy/ẩn/SSH; cột > 24 px; bắt chuột; xoá mà còn cột > 0; resize về 0; thấy ở SSH; có ở chế độ bị tắt; rgba/#hex thô, `<svg`, thư viện; frost.css khác 09a9a18; chuỗi `bat` khung_storm:118 đổi | vo |
| AC-677 | Shell ẩn lớp đọng (visibility, giữ mảng) khi có ngăn kéo/hộp thoại (`body.co-nen`); thanh dính đáy Setup/Git và chân ngăn kéo Argo/Secrets không bị che: đo hình học `rect(#view).bottom − (rect(iframe).top + rect(thanh).bottom) ≥ 25 px` hoặc lớp ẩn | Mở ngăn kéo/hộp thoại mà lớp đọng vẫn hiện; khoảng cách < 25 px khi lớp hiện; đóng ngăn kéo mà mảng về 0 | vo |
| AC-678 | Bồi theo chỗ bông `.gan`/`.giua` chạm đáy (đọc box-shadow px + currentTime animation), kèm nới mặt nạ hạt ~98% | Đống mọc ở x không có bông nào chạm; bông tắt trước khi chạm đống | vo (tuỳ chọn, chờ Q-T10) |

### Câu hỏi Q1 vòng 2 — DUYỆT 2026-12-15 «duyệt, theo đề xuất»: Q-T10 làm AC-678; Q-T11 xoá về 0 rồi tích; Q-T12 không sửa git.css, Authority thử tay Mac
- Q-T10: làm AC-678 (đống mọc đúng chỗ bông chạm, +S) không? Đề xuất: CÓ.
- Q-T11 (Q-V1): bấm xoá → về 0 rồi tích lại (đề xuất) hay về nền 4 px?
- Q-T12: thanh Git `.gl-bulk` trên WKWebView chưa đo. Đề xuất: không sửa git.css; Authority thử tay trên Mac (tick 1 MR, cuộn hết, tuyết đầy) — nếu bị che thì mở AC cho jig-svc-git.

## Vòng 3 — người lao công dọn tuyết (2026-12-16)
Nguồn: `yeu-cau.md` vòng 3; XÉT vo (thân nút shell.html:546 → goDong :532 → taoDong(false) :525-531; lệnh bảng :1374 gọi nút.click()). XÉT ssh + vo: SSH chiếm trọn `#view` (không dải đáy) → giữ ẩn ở SSH (D-T5 không đổi).

### Quyết định
| Mã | Quyết định | Thay |
|---|---|---|
| D-T16 | Bấm «Clear settled snow» (nút hoặc lệnh) → người lao công cầm chổi, vẽ canvas 2D trên chính canvas `.fr-dong`, cao ≤ 24 px, màu từ token, không SVG/asset; đi trái → phải trong 5 s cố định; cột sau lưng về 0, cột trước giữ nguyên, vài hạt bắn lên; tới mép phải thì người biến mất | D-T8 phần «xoá tức thì» |
| D-T17 | Trong lúc quét, tick bồi (chayDong) **vẫn chạy**: tuyết rơi xuống phần đã dọn sau lưng người vẫn đọng lại; phía trước người không bị xoá hộ | Đề xuất XÉT «dừng tích khi quét» |
| D-T18 | Nới D-T13: rAF chỉ trong lúc quét, ≤ 6 s, huỷ hẳn khi xong | D-T13 «không rAF» |
| D-T19 | Mọi trường hợp không quét được (đang quét mà bấm lại, rời màn sang SSH/ngăn kéo/ẩn trang giữa chừng, đổi theme/tắt tuyết/reduced-motion, không có rAF) → **hành vi như thường của AC-669**: xoá tức thì về 0 rồi tích lại, không người | AC-B đề xuất (không làm riêng) |
| — | Không công tắc Setup; SSH vẫn ẩn lớp đọng | — |

### FR-311
Dọn tuyết đọng có hình người lao công quét dần từ trái sang phải, theo D-T16..T19.

### AC
| AC | Đo được | Falsifier | Chủ |
|---|---|---|---|
| AC-679 | Bấm nút/lệnh khi lớp đọng hiện, có rAF, không reduced-motion: người vẽ trên canvas `.fr-dong`, cao ≤ 24 px, x tăng đơn điệu từ trái sang phải trong 5 s (±0,5 s); tại mọi khung, cột có x < vị trí người lúc bị quét qua = 0 (trừ phần bồi mới sau đó), cột x > vị trí người giữ nguyên; tick bồi vẫn chạy và có thể bồi lên vùng đã dọn; hết 5 s không còn người, rAF huỷ; mọi trường hợp D-T19 → về 0 tức thì như AC-669; hook `jigQuetThu(ms)` tua cho test | Mọi cột về 0 trong cùng một khung; cột trước người đã về 0 hoặc cột sau lưng còn tuyết cũ; vùng đã dọn không bồi được trong lúc quét; còn rAF/hình người sau khi xong; người hiện ở SSH; rgba/#hex thô, `<svg`, asset ngoài; frost.css khác 09a9a18; chuỗi `bat` khung_storm:118 đổi; thêm ca vào khung_midnight | vo |

Test phải nới: `tests/khung_tuyet_dong.test.cjs:397` (cấm rAF trong khối tuyết) → cho phép rAF chỉ trong hàm quét. Cỡ M, chỉ `shell.html` + `tests/khung_tuyet_dong.test.cjs`. Không lõi, không chủ khác, không đổi stack.

### Q1 vòng 3 — DUYỆT 2026-12-16 «duyệt, theo đề xuất» (Q-L7 đúng D-T19; Q-L1..L5 theo đề xuất; nhánh 2.4.1)
- Q-L7: «nếu không chọn thì trả lại action như thường» hiểu là D-T19 (mọi ca không quét được → xoá tức thì như cũ) — đúng không?
- Q-L1..L5 lấy theo đề xuất: người ≤ 24 px trên canvas sẵn có; 5 s cố định; chỉ xoá sau lưng + hạt bắn; nới rAF ≤ 6 s; bấm lại khi đang quét → xoá nốt tức thì (D-T19).
- Nhánh: làm trên feat/frost-tuyet-dong-2.4.1 (worktree ../jig-app-td-241, nơi có v2), sau mang về feat/frost-tuyet-set như v2.

### Sau LÀM AC-679 — Authority 2026-12-16 «đồng ý giữ hai chỗ lệch»
- D-T20: hết vòng quét KHÔNG gọi taoDong(false); giữ canvas và phần đã bồi trong lúc quét (chỉ đặt lại tg, day) — theo D-T17.
- D-T21: trong lúc quét, lở (lo) không vượt ranh chổi, để đống phía trước không trượt vào vùng đã dọn.

### Vòng 3b — tốc độ quét theo độ cao (2026-12-16, Authority «duyệt, theo đề xuất»)
XÉT vo: shell.html:551 QUET=5000/QUET_TOI=6000, :559 choiX tuyến tính, :560-573 buocQuet, :583 trần rAF, :600 nhịp chân, :648 jigQuetThu.
| Mã | Quyết định | Thay |
|---|---|---|
| D-T22 | Lúc bấm chụp độ cao từng cột h; thời gian người qua mỗi cột (2 px) = (2/V0)·(1+h/H0), V0 = 240 px/s, H0 = 8 px (h=24 → 60 px/s, chậm 4×); tổng = clamp(Σ, 3 s, 20 s), vượt trần thì co đều; chân bước theo quãng đường, chổi lắc theo giờ, biên độ lớn hơn ở đống cao | D-T16 «5 s cố định» |
| D-T23 | rAF ≤ tổng + 1 s (≤ 21 s) | D-T18 «≤ 6 s» |
Giữ D-T17, D-T19..T21.

| AC | Đo được | Falsifier | Chủ |
|---|---|---|---|
| AC-680 | Thời gian qua mỗi đoạn ∝ 1+h/8 theo độ cao lúc bấm; tổng = clamp(Σ,3 s,20 s); rAF ≤ tổng+1 s; jigQuetThu trả thêm `tong`; bất biến AC-679 giữ | Nửa trái h=24, nửa phải h=4 mà thời gian nửa trái ≤ 1,5× nửa phải; lớp đầy rộng 1280 mà tổng < 15 s hoặc > 20 s; lớp rỗng mà tổng ≠ max(3 s,(rộng+21)/240 s); x lùi; đổi rộng giữa chừng làm tổng lệch quá một khung; rAF sau tổng+1 s | vo |
Test phải sửa: tests/khung_tuyet_dong.test.cjs :692, :729, :750, :763, :829 (ghim 5 s/6 s). Cỡ S–M, không lõi/chủ khác/stack.

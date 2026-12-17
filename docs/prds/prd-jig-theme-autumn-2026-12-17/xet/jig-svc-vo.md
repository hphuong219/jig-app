# XÉT PRD Autumn v0 — jig-svc-vo (khung) · 2026-12-17

Soát trên `release/2.4.4` (đã có tuyết đọng AC-676..680, gồm người lao công quét AC-679/680 trên canvas `.fr-dong`).

## 0. Điều lead cần biết trước
1. **Đã có một người lao công trong mã.** Tuyết đọng + lao công quét (shell.html:403-680) là canvas heightmap cao 24 px, rAF chỉ chạy lúc quét, người vẽ canvas 2D bằng màu token (`veNguoi` shell.html:618-639). Autumn nên đi đúng khuôn này (canvas + rAF có hạn), không dùng DOM-mỗi-lá và không dùng SVG sprite. Lý do ở §3.
2. **Lá đọng nhanh hơn PRD tưởng.** 14 lá, chu kỳ ~10 s thì ~1,4 lá chạm đáy mỗi giây: N = 40 đầy sau ~30 s, nên công nhân ra mỗi ~30 s (phiền). Chỉ được giữ lại một phần lá chạm đáy (p ≈ 0,12, hoặc chỉ lớp `gan`) để đầy trong khoảng 3–6 phút. Phải chốt ở Q-A2.
3. **Thứ tự thẻ.** `THEME_IDS` (cau/pages.py:13, lõi) và `_themes()` (man/setup/cau/midnight.py:747, setup) xếp theo tên ⇒ `autumn` đứng **thứ hai** (midnight, autumn, frost, storm), không phải thứ tư như D-A2/FR-319. Muốn thứ tư thì setup sắp lại trong `_themes()`; không cần chạm lõi (thứ tự `ds` không ảnh hưởng gì; CSS nối autumn.css trước frost.css cũng vô hại vì bộ chọn `[data-theme="frost"][data-troi="autumn"]` có độ ưu tiên cao hơn).
4. **Test đang ghim sẽ đỏ** (QC sửa, không phải mình): khung_storm.test.cjs:165-168 (tệp CSS nào trong ui/ có `data-troi` mà không phải storm.css thì đỏ ⇒ phải loại cả autumn.css); bộ khoá detail jig-theme ở giao_dien.test.cjs:58 (MAC), khung_storm.test.cjs:71, :102, :516, khung_midnight.test.cjs:451 (dòng này được phép đổi theo AC-660, khung_storm:553-557), khung_tuyet_dong (detail 10 khoá).

## 1. Từng AC
| AC | Tệp:dòng sẽ sửa | Cỡ | Falsifier đo được? | Sửa gì trong AC |
|---|---|---|---|---|
| 721 | ui/theme-dau.js:12 (`GOC` thêm `autumn:'frost'`), :20-23 (`leaves = g.leaves !== false`, `sweeper = g.sweeper !== false`, lớp âm `jig-la-tat`, `jig-don-tat`), :27 (chuỗi `moi`), :29 (detail), chú thích :1-10; ui/chung.js:158-167 (`gdSua`: `leaves:o.leaves!==false, sweeper:o.sweeper!==false`); ui/jig.js:11 (`GOC_DU`), :302-304 (det); ui/theme/autumn.css (mới, chỉ token `--au-*`) | S | Có (DOM giả, như AC-653/670) | Bỏ `don_min/don_max` nếu Q-A4 = cố định. Detail thành 12 khoá `{theme,goc,snow,snow_dong,rain,lightning,set_min,set_max,leaves,sweeper,motion,doi}`. Thêm falsifier: «bật/tắt leaves không phát jig-theme» (thiếu khoá trong `moi`, bẫy đã dính ở Storm). Ghi rõ autumn.css phải có `html[data-theme="autumn"]` (kiem_mau.py:47 bắt buộc, Setup themeVars cũng chép theo bộ chọn này) |
| 722 | Không sửa thêm (tự đúng nếu khối tuyết loại `data-troi`: shell.html:646 và luật `.fr-dong` :70 đã làm vậy) | S (QA) | Có, theo khuôn AC-654 (cầu chỉ-đọc 8655, tắt animation mọi frame, chụp Frost₁/Autumn/Frost₂) | Ghi rõ là so với **Frost có `snow:false`** (Autumn không có tuyết, nút `#rail-tuyet` ẩn). «Tắt hiệu ứng» = `leaves:false` (sweeper không có lá thì không có gì để vẽ) |
| 725 | shell.html: khối JS mới **đặt sau `const hashMan = … };` (:749-755), trước `// ── FR-109`**, mốc `// AC-725 (theme Autumn` … `// AC-725 hết`; CSS lá ở autumn.css (@layer theme); luật SSH z 2 ở shell.html cạnh :59-60 | M | Có | Thêm: «không tạo khi theme storm/frost» (Storm có lá), «đổi theme Autumn→Frost→Autumn 20 lần thì vẫn đúng 1 `.au-la` và 0 listener thừa». **Không** đặt khối giữa sét và `hashMan`: khung_storm.test.cjs:267 cắt sét tới `const hashMan` nên khối mới sẽ chạy chung trong test sét. Khối nằm trong đoạn giao_dien.test.cjs:124 cắt (RAIL_MA→hashMan) chỉ khi đặt trước hashMan, đặt sau thì tránh được |
| 726 | Cùng khối: canvas `.au-dong` (một phần tử) ở đáy `#view`; luật ẩn ở autumn.css | M | Có, nếu có hook `jigLaThu(n)` trả `{la, tran, chay}` | Thay «> N phần tử lá đọng» bằng «hook trả `la` ≤ N sau n lần chạm» (canvas không có phần tử con để đếm; DOM mỗi lá không nên làm, §3). Thêm: «co-nen (ngăn kéo/hộp thoại) ⇒ ẩn dải», như AC-677. Cao **24 px** chứ không 28 (AC-677 đã đo: thanh dính đáy dừng cách đáy 32 px, lúc trượt vào còn ~18 px; 28 px chưa ai đo). **Bẫy đo:** elementFromPoint bỏ qua phần tử có pointer-events:none, nên «nút đáy bấm được» phải đo bằng hình học hoặc so pixel |
| 727 | Cùng khối, đoạn mốc riêng `// AC-727 quét: bắt đầu/hết` (rAF chỉ trong đoạn này) | M | Có (hook `jigDonLa()` + lái tay như `jigQuetThu`) | Thêm: «rAF chỉ chạy lúc quét, ≤ 10 s + 1 s, huỷ hẳn khi xong» (D-T23), «đang quét mà sang SSH/co-nen/ẩn trang ⇒ huỷ, xoá ngay, hẹn lại». Hỏi: tới hẹn mà dải gần rỗng (< 5 lá) thì có bỏ lượt không (đề xuất: bỏ, hẹn lại) |
| 728 | shell.html cạnh :59-60 (`body[data-man=ssh] .au-la{z-index:2;pointer-events:none}`); `.au-dong` ở SSH: `visibility:hidden` ở autumn.css | S | Có | Thêm: «lá chạm đáy lúc đang ở SSH không được tính vào dải». `/ssh/tach` tự đúng (trang đó không chạy JS của shell), chỉ cần đo |
| 729 | Không sửa | S (QA) | Có (khuôn AC-660: `git worktree` mốc + hai cầu chỉ-đọc) | Mốc = commit ngay trước AC-721. Thêm Storm vào phép so (AC-660 cũ chỉ so Midnight/Frost) |

Tổng phần vo: **M–L** (721 S, 725/726/727 mỗi AC M, còn lại QA).

## 2. D-A1 / Q-A1 — bảng màu
- **(a) Như Frost, gắn `data-troi="autumn"` (D-S13): ổn, đề xuất chọn.** `data-theme` vẫn là `frost` nên ~508 bộ chọn `[data-theme="frost"]` ở 21 tệp, `laFrost`, rail icon nét, /ssh/tach và themeVars của Setup đều dùng lại (theo gốc). Lá và công nhân lấy màu ấm từ token trang trí `--au-leaf-1..4` và `--au-*` trong autumn.css. Ở shell, kiem_mau cấm hex/rgb kể cả trong JS ⇒ canvas phải đọc màu từ token, như tuyết.
- **(b-nhẹ) Frost + đè vài token nhấn** (`--accent*`, `--line-focus`, `--bg-grad`, `--accent-grad`) dưới `html[data-theme="frost"][data-troi="autumn"]` trong autumn.css. Không màn nào phải sửa (bộ chọn này thắng khối Frost về độ ưu tiên). Tốn: soát tương phản (`--accent-ink` 4,5:1, `--line-focus` 3:1 trên `--surface-3`) ở mọi màn; AC-722 «0 px» đổi thành «chỉ khác ở các token liệt kê». Ánh trắng `--fr-*` của thẻ/kính sẽ lệch tông với nhấn cam. Cỡ M, thêm vòng QA ảnh.
- **(c) Bảng riêng `data-theme="autumn"`:** mất cả ~508 bộ chọn Frost của 8 chủ, mỗi màn phải thêm nhánh hoặc chịu rơi về Midnight. Cỡ L+, không nên làm.

## 3. D-A4 / D-A5 — dải đọng và công nhân
- **Vị trí dải:** canvas `.au-dong` ở đáy `#view` (`position:absolute; bottom:0; height:24px; z-index:2; pointer-events:none`), giống `.fr-dong` (shell.html:65). Dải nằm trong đệm đáy 32 px của `.view`, nên không đè thân thanh dính đáy. Ẩn khi `body.co-nen`, vì ngăn kéo/hộp thoại có chân dính đáy (`.sm-fl-foot`), và ẩn ở SSH. Dùng `visibility` để giữ mảng lá, tick dừng.
- **Lá rơi:** một `div.au-la` chứa 14 `<i>`. Hình lá vẽ bằng CSS `border-radius` (vd `0 70% 0 70%`) + nền token, keyframe chỉ đổi transform, mỗi lá có biến `--au-x/--au-dx/--au-t/--au-tre` do JS đặt. **Không dùng SVG:** kiem_icon.py cấm chuỗi `<svg` và `data:image/svg` trong shell và ui/**. Mặt nạ phải cho lá tới ~98% chiều cao (không dùng `--fr-snow-mask`, vì mặt nạ đó tan hạt ở 84%).
- **Chạm đáy → đọng:** nghe sự kiện `animationiteration` của từng `<i>`. Toạ độ x lúc chạm đã biết từ biến JS đặt, nên không phải đọc computed style và không cần hẹn giờ. Giữ một lá với xác suất p (Q-A2), không giữ khi đang ẩn trang, ở SSH hay có co-nen. Mảng `{x, góc, màu}` có tối đa N phần tử. Quá N thì bỏ lá cũ nhất, vài lá cũ nhất vẽ alpha giảm dần ⇒ «mờ dần» mà không cần timer. Mỗi lần chạm vẽ lại canvas một lần.
- **Công nhân:** vẽ canvas 2D trên chính `.au-dong`, rAF chỉ trong đoạn quét (≤ ~11 s), lá có x ≤ chổi thì bay lên/mờ rồi bị bỏ khỏi mảng. Hẹn bằng một `setTimeout` [3, 6] phút: ẩn trang thì huỷ, hiện lại thì hẹn lại, không bù (khuôn sét shell.html:715-748). `veNguoi` (:618) có thể **chép** sang khối mới (~20 dòng) thay vì tách ra hàm chung, vì tách phải sửa đoạn mốc quét mà khung_tuyet_dong cắt (MOC_QUET, :117) ⇒ churn test tuyết. Nếu Authority muốn dùng chung thì QC sửa mốc. **Vì sao không dùng SVG + CSS steps:** (1) không có ảnh sprite (data:image bị cấm, mỗi khung phải là path dựng bằng createElementNS); (2) quét phải đồng bộ với việc xoá lá theo x, nên đằng nào cũng cần JS; (3) khuôn canvas đã có test và QA (AC-679/680). CSP không đổi: script nội tuyến của shell vẫn như cũ, không tải gì thêm.
- **Hiệu năng / rò:** DOM cố định 1 div + 14 i + 1 canvas, không tăng theo thời gian. Animation chỉ transform (compositor). Mỗi giây ≤ ~1,5 sự kiện, mỗi sự kiện vẽ ≤ 40 lá. rAF chỉ trong lượt quét. Rủi ro rò nằm ở listener/observer: `jig-theme`, `visibilitychange`, MutationObserver chỉ gắn **một lần** lúc nạp khối; ResizeObserver gỡ khi gỡ lớp (như `goDong` :546); listener `animationiteration` gắn trên phần tử nên đi theo phần tử. Observer riêng của khối, không đụng observer của tuyết (chuỗi đó đang bị test ghim). Khối phải dùng `globalThis`, không `window.`.

## 4. Hợp đồng phát cho Setup (như C-ST1..5)
- **C-A1** (autumn.css): token `--au-leaf-1..4`, `--au-broom`, `--au-coat` dưới `html[data-theme="frost"][data-troi="autumn"], html[data-theme="autumn"]`, để preview của themeVars lấy được. Bảng màu preview tra theo gốc frost (đã có từ D-S13).
- **C-A2** (jig-giao-dien): `leaves` (mặc định true, chỉ `=== false` mới tắt), `sweeper` (như trên); `gdSua` giữ hai khoá này. Setup ghi bằng `gdLuu({leaves})`.
- **C-A3** (lớp html): `jig-la-tat`, `jig-don-tat` (lớp âm, cùng kiểu với `jig-tuyet-tat`, `jig-mua-tat`). Setup dùng lớp này để làm mờ hàng khi theme ≠ autumn (D-A11) nếu cần.
- **C-A4** (detail `jig-theme`): 12 khoá như §1; `theme:'autumn'`, `goc:'frost'`.
- **C-A5** (thứ tự thẻ): Setup tự sắp `autumn` về thứ tư trong `_themes()`. `JIG.setTheme('autumn')` dùng được ngay khi có tệp autumn.css.
- Hook QA (không phải hợp đồng Setup): `jigLaThu(n)`, `jigDonLa()`.

## 5. Lõi / chủ khác / stack
- Lõi: không chạm. Thêm tệp `ui/theme/autumn.css` là tự vào THEME_IDS (cau/pages.py:13).
- Setup: AC-723/724 + sắp thứ tự thẻ (C-A5).
- SSH: chỉ xác nhận Q-A3; không phải sửa tệp, vì luật z 2 nằm ở shell như tuyết/mưa.
- QC: sửa các ca đang ghim ở §0.4; test mới đặt ở tệp riêng `tests/khung_autumn.test.cjs` (không thêm ca vào khung_midnight, vì AC-660 ghim tệp đó) và thêm dòng vào tests/LOI.
- Stack: không đổi (CSS + canvas 2D + JS thuần).

## 6. Câu hỏi thêm cho Authority
- Q-A7 Tỉ lệ đọng: chỉ giữ một phần lá chạm đáy để đầy sau ~4 phút (đề xuất p ≈ 0,12)? Hay giữ mọi lá, nâng N, chấp nhận công nhân ra thường xuyên?
- Q-A8 Tới hẹn mà dải gần rỗng (< 5 lá) thì công nhân có bỏ lượt không? (đề xuất: bỏ)
- Q-A9 Thứ tự thẻ: thứ tư (Setup phải sắp lại) hay để theo tên (thứ hai, không tốn gì)?
- Q-A10 Có cho click hoặc lệnh ⌘K gọi công nhân như nút `#rail-tuyet` của Frost không? (D-A10 nói không có ⌘K; đề xuất giữ không có)
- Q-A11 Công nhân dùng chung hàm vẽ với lao công tuyết (phải sửa mốc test tuyết) hay chép riêng (đề xuất)?

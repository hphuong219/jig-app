# XÉT jig-svc-setup — PRD Frost tuyết đọng (2026-12-15)

Đọc: prd.md (D-T12, FR-309, AC-671), man/setup/trang/setup.js, setup.css, man/setup/tests/{setup_midnight,setup_proto}.test.cjs, tests/proto/mien_tru.json, ui/theme-dau.js (chỉ đọc).

## 1. AC chạm màn Setup
- **AC-671** (chủ setup). Gián tiếp: **AC-670** (vo, khoá `snow_dong`, `moi`, detail) — Setup phụ thuộc mặc định và tên khoá.

## 2. Hành vi đang có (tệp:dòng)
- Hàng tuyết: `snowOn`/`snowRow` setup.js:383-384; hàng Storm dùng chung `stormRow` :389, `rainRow`/`setRow` :390-391; chèn vào pane ở **setup.js:344** `${snowRow()}${rainRow()}${setRow()}${gapRow()}`.
- Khoá phụ thuộc hai điều kiện đã có mẫu: `gapTip` :402 («Storm theme only» trước, rồi «Turn on Lightning first») + `gapMark` :406. Settled snow nên chép đúng mẫu này (không phải mẫu `lockRow` một điều kiện).
- Cập nhật tại chỗ: `themeMark(b, d)` :447-454 (gọi khi chọn thẻ :657 và khi `jig-theme` :131); `lockRow` :456; `wireSwitch` :461 có tham số `then`; nối công tắc :659.
- Ghi: `lookSet` :31 trộn thô `jig-giao-dien` (không qua gdSua), phát `jig-gd` trong document Setup. Shell nhận qua sự kiện `storage` → `ui/theme-dau.js:50` → `ap()` → phát `jig-theme` chỉ khi chuỗi `moi` (:31) đổi. **Shell cập nhật không nạp lại phụ thuộc hoàn toàn AC-670 thêm `snow_dong` vào `moi`** — Setup không làm gì thêm được.
- CSS mờ: setup.css:246 `.st-snow .switch:disabled,.st-rain …,.st-set …{opacity:.45}` → thêm `.st-dong`.

## 3. Đề xuất cho AC-671 (cỡ S)
1. setup.js sau :384: `dongOn(d)` = `d.snow_dong` nếu boolean, không thì `lookRaw().snow_dong === true` (mặc định theo Q-T4; PHẢI trùng mặc định gdSua của AC-670 — nếu Q-T4 chốt BẬT thì `!== false`). `dongTip(d)` = theme ≠ frost → «Frost theme only»; `!snowOn()` → «Turn on Snowfall first»; không thì ''. `dongRow()` dạng `label.st-opt.st-dong[data-dong-row]` + `input.switch[data-dong]` aria-label «Settled snow», small đề xuất «Snow builds up along the bottom edge over 15 minutes. Stops when Motion is Calm.» (chờ Authority duyệt chữ).
2. :344 → `${snowRow()}${dongRow()}${rainRow()}…` (ngay dưới Snowfall, trên Rain).
3. `dongMark(b, d)` (như gapMark) gọi trong `themeMark` :447-454.
4. :659 → `wireSwitch(b,'[data-snow]','snow','Snowfall', () => dongMark(b))` (tắt Snowfall ở chính Setup phải khoá Settled snow tại chỗ — mẫu Lightning→gap) và `wireSwitch(b,'[data-dong]','snow_dong','Settled snow')`.
5. setup.css:246 thêm `.st-dong .switch:disabled`.
- Calm: không khoá (giống Snowfall/Rain, shell tự dừng) — ghi rõ trong AC để khỏi hiểu khác.
- Khi khoá: công tắc giữ giá trị đã lưu (checked) nhưng disabled, như Lightning/gap.

## 4. Preview thẻ Frost
**Không cần vẽ lớp đọng.** `.st-th-frost .st-th-prev::after` (setup.css:233) chấm tuyết là đặc trưng theme; lớp đọng là tuỳ chọn mặc định tắt, vẽ vào preview gây lệch anatomy/ảnh đo 1:1 và cần thêm miễn trừ. Nếu Authority muốn thì là AC riêng.

## 5. Test
- **Phải sửa** setup_midnight.test.cjs:1153-1154 (AC-661: `rows.slice(iS, iS+3)` = Snowfall, Rain, Lightning) → thành bốn hàng Snowfall, Settled snow, Rain, Lightning. Sửa cùng commit AC-671, ghi lý do.
- **Thêm** ca `AC-671` trong setup_midnight.test.cjs (theo khuôn F-ST3 :522 và AC-661 :1144): hàng ngay sau Snowfall; kho `{}` → tắt (hoặc theo Q-T4); Midnight/Storm disabled + tip «Frost theme only»; Frost + snow:false → disabled + «Turn on Snowfall first»; Frost + snow bật → mở; bấm ghi `snow_dong` bool, giữ khoá khác (co, snow, ten_theme), không postMessage app, không POST /setup/luu, toast «Settled snow on/off»; tắt Snowfall bằng công tắc trong trang → Settled snow khoá tại chỗ (không vẽ lại pane); phát `jig-theme` detail `{snow_dong:true}` / `{snow:false}` → cập nhật tại chỗ; đổi theme hàng vẫn còn.
- Bẫy DOM giả (trí nhớ AC-661): listener `jig-theme` của mount cũ còn trên window → phát sự kiện thì gọi từng f bọc try.
- F-ST3, AC-655, AC-662 giữ xanh không sửa (đã soát: không đếm hàng ngoài :1154).
- Không chạm setup_cau.py (không có cầu).

## 6. Miễn trừ prototype (cần lead ghi, không phải tệp của tôi)
Hàng mới lệch prototype (anatomy `label.st-opt.st-dong`, nhãn mới qua aria-label/data-tip mà probe đếm). M-ST19 không phủ (regex `st-snow(>.*)?$`). Đề xuất **M-ST21**:
- §9 docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md: `| M-ST21 | Setup | Appearance: không có tuyết đọng | hàng «Settled snow» (label.st-opt.st-dong) dưới Snowfall, chỉ bật ở Frost khi Snowfall bật | Authority 15/12 (PRD Frost tuyết đọng, D-T12) |`
- tests/proto/mien_tru.json: `"^chi_app \\| anatomy \\|  \\| [^|]*>label\\.st-opt\\.st-dong(>[^|]*)?$"` và nhãn `(Settled snow|<câu small>|Turn on Snowfall first|Settled snow on|Settled snow off)` (thêm «Frost theme only» không cần, M-ST19 đã có).
- MIEN của setup_proto.test.cjs:34 thêm khoá 'M-ST21' (tôi sửa, tệp của đơn vị) — test AC-308 :77 đòi mã có ở §9 nên lead ghi §9 TRƯỚC.

## 7. Falsifier đề xuất chỉnh cho AC-671
Hiện: «Bấm mà localStorage không đổi; ở Midnight/Storm hoặc Snowfall tắt mà bấm được; hàng mất khi đổi theme». Thêm:
- Hàng không nằm ngay sau Snowfall (thứ tự label.st-opt ≠ Snowfall, Settled snow, Rain, Lightning).
- Tắt Snowfall ngay trong Setup mà Settled snow vẫn bật được (chỉ khoá sau khi vẽ lại pane).
- Ghi làm mất khoá khác, gửi app (postMessage) hoặc đi qua Save.
- Mặc định khác mặc định gdSua của AC-670 (kho `{}`: Setup hiện bật mà shell coi tắt, hay ngược lại).
- Tip sai thứ tự (theme ≠ Frost mà hiện «Turn on Snowfall first»).
Bỏ khỏi AC-671 phần «shell cập nhật không nạp lại» → đo ở AC-670 (vo: `moi` có snow_dong, storage → jig-theme); Setup chỉ đo được localStorage + jig-gd.

## 8. Chủ khác / lõi / stack
- vo (AC-670) phải xong trước: tên khoá `snow_dong`, mặc định (Q-T4), `snow_dong` trong `moi` và detail. Không cần vo đổi gì thêm cho Setup.
- lead: §9 PRD midnight + mien_tru.json (M-ST21).
- Không chạm lõi, không đổi stack. Cỡ **S**.
- Câu hỏi: Q-T4 (mặc định); chữ `<small>` của hàng.

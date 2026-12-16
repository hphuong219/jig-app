# Plan — Frost tuyết đọng · 2026-12-15

Đầu vào: `prd.md` (Q1 duyệt 2026-12-15), `xet/jig-svc-vo.md` (AC-668/669), `xet/jig-svc-vo-2.md` (AC-670), `xet/jig-svc-setup.md` (AC-671). Lead lập từ báo cáo XÉT (hook chỉ nhận XÉT/LÀM MỘT AC).
Nhánh: `feat/frost-tuyet-set`. Mốc `09a9a18` (AC-660): `ui/theme/frost.css` vẫn phải bằng mốc; `tests/khung_midnight.test.cjs` chỉ được khác mốc đúng dòng :451.

## Hợp đồng giữa hai chủ (lead chốt)
| Mã | Hợp đồng | Bên phát | Bên dùng |
|---|---|---|---|
| C-T1 | Khoá `jig-giao-dien.snow_dong`: bool, mặc định **false**, `gdSua` → `o.snow_dong===true` | vo AC-670 | setup AC-671 (`dongOn` cũng `=== true`) |
| C-T2 | `snow_dong` nằm trong chuỗi `moi` (theme-dau.js:31) → đổi khoá thì phát `jig-theme`; detail có `snow_dong` ngay sau `snow` (10 khoá), cả nhánh dự phòng jig.js:293 | vo AC-670 | setup (`themeMark` qua :131), shell |
| C-T3 | Lớp html dương `jig-tuyet-dong` ⇔ `snow_dong` | vo AC-670 | vo AC-668 (veTuyet) |

## Bảng việc
| Thứ tự | AC | Chủ | Cỡ | Phụ thuộc | Tệp:dòng (từ XÉT) | Test (ca mang mã AC) | e2e / ảnh |
|---|---|---|---|---|---|---|---|
| 1 | AC-670 | jig-svc-vo | S | — | ui/chung.js:158-165; ui/theme-dau.js:3-8,21,25,31,33; ui/jig.js:292-293; ui/README.md (khoá mới). Test sửa đúng dòng: giao_dien.test.cjs:58, khung_storm.test.cjs:71,:102,:516, khung_midnight.test.cjs:451 | tests/khung_tuyet_dong.test.cjs (mới, khuôn chayDau khung_storm:26-80) «AC-670 …»; chạy giao_dien, khung_storm, khung_midnight | — |
| 2a | AC-668 | jig-svc-vo | S-M | 670 | shell.html:48-55 (CSS khối Frost: `.fr-dong`, mặt nạ ~96%, ẩn ở SSH bằng visibility, luật phòng thủ `html[data-troi] .fr-dong`, `html:not([data-theme="frost"]) .fr-dong`, `html:not(.jig-tuyet-dong) .fr-dong`); shell.html:365-379 veTuyet (biến `dong` riêng, giữ chuỗi `bat` mà khung_storm:118 ghim); keyframe `frDong` trong shell hoặc khối Frost ui/ui.css ~:268. KHÔNG sửa ui/theme/frost.css, storm.css | khung_tuyet_dong «AC-668 …» (có/không .fr-dong theo từng trạng thái; .fr-tuyet không bị tạo lại khi đổi snow_dong; tắt-bật về 0); khung_storm (AC-660), khung_midnight :322-349, kiem_icon.py giữ xanh | Chromium .203 (cầu chỉ-đọc): tua `currentTime` 15 phút → 24±1 px, `finished`; `elementFromPoint` đáy−10 = iframe; SSH visibility hidden, quay lại giữ độ cao |
| 2b | AC-671 | jig-svc-setup | S | 670 | man/setup/trang/setup.js:344 (`${snowRow()}${dongRow()}${rainRow()}…`), sau :384 (`dongOn`/`dongTip`/`dongRow`), :402-406 mẫu gapTip/gapMark → `dongMark`, :447-454 themeMark gọi dongMark, :659 wireSwitch snow có `then` dongMark + wireSwitch `[data-dong]`; setup.css:246 thêm `.st-dong`; tests/proto/mien_tru.json (M-ST21, mẫu ở xet/jig-svc-setup.md §6); setup_proto.test.cjs:34 MIEN thêm M-ST21; sửa setup_midnight.test.cjs:1153-1154 (bốn hàng) | setup_midnight «AC-671 …» (khuôn F-ST3 :522, AC-661 :1144; bẫy listener mount cũ); setup_proto | thử tay mục dưới |
| 3 | AC-669 | jig-svc-vo | S | 668 | shell.html:157-158 chèn `button#rail-tuyet` (lớp riêng `.rail-nut.fr-quet`, KHÔNG `.rail-item`; icon `sparkle` ui/jig.js:73); bật/tắt hidden trong veTuyet và khi đổi `body.dataset.man`; bảng lệnh thêm «Clear settled snow» khi nút hiện | khung_tuyet_dong «AC-669 …»; giao_dien :127-135, khung_midnight :205, :33 (LINE=54) giữ xanh | Chromium: bấm → `.fr-dong` mới, cao ≤ 2 px; storage không đổi; thứ tự Tab |

AC-671 chạy song song với AC-668 (không chung tệp: setup không chạm ui/**, shell.html; vo không chạm man/setup/**, tests/proto/**).

## Đường găng
**670 → 668 → 669** (vo, tuần tự vì cùng shell.html). Nhánh setup **671** sau 670.
Hai chủ cùng worktree: `git add <tệp cụ thể>`, không gom cả cây.

## Lead đã làm (trước LÀM)
- M-ST21 ghi vào §9 `docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md` (test AC-308 đòi mã có ở §9).

## Đăng ký đơn vị
Chỉ khai vào `.shield/units.toml` lúc giao LÀM từng AC (bài học 2026-12-08). `tests/khung_tuyet_dong.test.cjs` vào scope AC-670/668/669; năm dòng test ghim khoá vào scope AC-670.

## Việc Authority thử thật (Mac)
- Frost, bật Snowfall → Setup bật «Settled snow» → để 15 phút: dải tuyết đáy dày tới ~24 px, không che thanh Save của Setup, thanh bulk của Git, Argo jump.
- Vào SSH: không thấy dải; quay lại màn khác: độ dày còn nguyên.
- Bấm nút sparkle trên Find, hoặc ⌘⇧P «Clear settled snow»: dải về 0 rồi tích lại.
- Tắt Snowfall trong Setup: hàng Settled snow mờ, tip «Turn on Snowfall first»; ⌘R: dải về 0, công tắc giữ trạng thái.
- WKWebView: hiệu năng (một lớp composited thêm).

---
## Vòng 2 (Q1 duyệt 2026-12-15) — nhánh feat/frost-tuyet-dong-2.4.1, worktree ../jig-app-td-241
| Thứ tự | AC | Chủ | Cỡ | Phụ thuộc | Tệp:dòng (xet/jig-svc-vo-vong2.md) | Test | QA |
|---|---|---|---|---|---|---|---|
| 1 | AC-676 | jig-svc-vo | M | — | shell.html:58-70 (CSS .fr-dong → canvas z 2, bỏ scaleY/keyframes/radial-gradient), :390-408 (lopDong → <canvas>, heightmap, tick setTimeout 500 ms theo khuôn khối sét :442-476, ResizeObserver, DPR ≤ 2, màu từ token, hook globalThis.jigDongThu) | khung_tuyet_dong: viết lại :179, :277-280; giữ :137, :160, :219; mock.timers + Math.random hạt giống; giữ khung_storm (:118, AC-660), khung_midnight, khung_nen, giao_dien, kiem_mau, kiem_icon, chon_host:195 | Chromium .203: jigDongThu(1800) → std ≥ 1,5 px, max ≤ 24, ảnh |
| 2 | AC-677 | jig-svc-vo | S | 676 | shell.html: `body.co-nen .fr-dong{visibility:hidden}` (giữ mảng) | khung_tuyet_dong «AC-677» | Chromium: khoảng cách thanh ≥ 25 px |
| 3 | AC-678 | jig-svc-vo | S | 677 | shell.html: bồi theo box-shadow px + currentTime của .gan/.giua; nới mặt nạ ~98% | khung_tuyet_dong «AC-678» | Chromium: đống ở x bông chạm |
Đường găng: 676 → 677 → 678 (cùng shell.html). Sau cùng: mang về feat/frost-tuyet-set (cherry-pick).
Authority thử tay Mac: tuyết nhấp nhô, mọc không đều; mở ngăn kéo MR/Pod logs thì tuyết ẩn; Git tick 1 MR cuộn hết khi tuyết đầy (Q-T12).

## Vòng 3 — AC-679 người lao công dọn tuyết (2026-12-16)
Lead lập từ XÉT vo (hook guard_chu không nhận kiểu LẬP PLAN).

| AC | Chủ | Phụ thuộc | Thứ tự | e2e |
|---|---|---|---|---|
| AC-679 | jig-svc-vo | AC-676..678 (df36681) | 1 | QA Chromium trang tĩnh: chụp 0/1,25/2,5/3,75/5 s qua `jigQuetThu(ms)`; Authority thử tay Mac |

Chỗ sửa (shell.html ở ../jig-app-td-241):
- :546 onclick nút `#rail-tuyet` → hàm `quet()`; :1374 lệnh bảng đã gọi `nt.click()` nên đi cùng đường.
- :532 `goDong`, :525-531 `taoDong(false)`: giữ làm đường «như thường» (D-T19) và bước cuối của quét.
- :519 `chayDong`: KHÔNG dừng trong lúc quét (D-T17); vẽ người sau khi vẽ heightmap.
- :551 cạnh `jigDongThu`: thêm `globalThis.jigQuetThu(ms)`.
- Test `tests/khung_tuyet_dong.test.cjs`: nới :397 (rAF chỉ trong `quet`); :302-318, :432-443 giữ xanh; thêm ca rAF giả cho AC-679.
Bẫy: không thêm ca vào khung_midnight (khung_storm:525), không sửa frost.css (khung_storm:524), không đổi chuỗi `bat` (khung_storm:118); kiem_mau/kiem_icon quét JS trong shell.
Đường găng: một AC, không song song.

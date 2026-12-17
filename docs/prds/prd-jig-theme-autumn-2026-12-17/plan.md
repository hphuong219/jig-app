# Plan — Theme Autumn · 2026-12-17 · chờ Q2

Đầu vào: `prd.md` (Q1 duyệt 2026-12-17), `xet/jig-svc-vo.md`, `xet/jig-svc-setup.md`, `xet/jig-svc-ssh.md`, `xet/jig-svc-qc.md` (phiếu test). Lead lập từ báo cáo XÉT.
Nhánh đề xuất: `feat/theme-autumn` tách từ `release/2.4.4`. **Mốc ảnh AC-729: `d7226bb`** (HEAD trước AC-721).

## Hợp đồng giữa các chủ (lead chốt)
| Mã | Hợp đồng | Bên phát | Bên dùng |
|---|---|---|---|
| C-A1 | `ui/theme/autumn.css`: token `--au-leaf-1..4`, `--au-broom`, `--au-coat` dưới bộ chọn phẩy `html[data-theme="frost"][data-troi="autumn"], html[data-theme="autumn"]` (vế 2 cho `themeVars` của Setup + kiem_mau.py:47). Không khai token màu, không `--ease`/`--d-*` (khung_midnight:236), không nhắm `.st-leaves`/`.st-sweep` | vo AC-721 | setup AC-723 |
| C-A2 | `JIG_THEME.goc('autumn')` → `'frost'` | vo AC-721 | setup AC-723 |
| C-A3 | Khoá `jig-giao-dien`: `leaves`, `sweeper` (mặc định true, chỉ `=== false` mới tắt); `gdSua` giữ | vo AC-721 | setup AC-724 (ghi qua `lookSet`) |
| C-A4 | Detail `jig-theme` 12 khoá `{theme,goc,snow,snow_dong,rain,lightning,set_min,set_max,leaves,sweeper,motion,doi}`, phát khi bất kỳ khoá nào đổi (chuỗi `moi`) | vo AC-721 | setup, shell |
| C-A5 | Lớp html âm `jig-la-tat`, `jig-don-tat`; `data-troi="autumn"` chỉ ở Autumn | vo AC-721 | vo AC-725..728 |
| C-A6 | Thứ tự thẻ: Setup sắp `_themes()` cố định midnight, frost, storm, autumn | setup AC-723 | — |
| C-A7 | Hook QA: `jigLaThu(n)` → `{la, tran, chay}`, `jigDonLa()` ép lượt; dùng `globalThis` | vo AC-726/727 | QC |

## Bảng việc
| Thứ tự | AC | Chủ | Cỡ | Phụ thuộc | Tệp:dòng (từ XÉT) | Test (QC viết, ca mang mã AC) | e2e / ảnh |
|---|---|---|---|---|---|---|---|
| 1 | AC-721 | jig-svc-vo | S | — | ui/theme-dau.js:1-10,12,20-23,27,29; ui/chung.js:158-167; ui/jig.js:11,302-304; ui/theme/autumn.css (mới, C-A1) | tests/khung_autumn.test.cjs «AC-721 …» (gdSua, theme-dau, phát jig-theme khi đổi leaves); **sửa test ghim cùng commit**: khung_storm:71,102,165-168,549; khung_tuyet_dong:15,73,98; giao_dien:58; khung_midnight:451 (một dòng); setup_cau.py:78 (nới thứ tự tương đối); tách `tests/gia_canvas.cjs`; thêm dòng tests/LOI | — |
| 2a | AC-722 | jig-svc-vo | S (QA) | 721 | (chỉ kiểm) | khung_autumn «AC-722 autumn dùng token frost» | Chromium .203: mọi màn Frost (`snow:false`) vs Autumn (`leaves:false`) 0 px |
| 2b | AC-723 | jig-svc-setup | S | 721 | midnight.py:740-750 (THEME_TEN, `_themes` thứ tự cố định); setup.js:373-374 (THEME_ORDER **và** THEME_CARD); setup.css:207 (lưới 4 cột/2×2 `:has`), :230-233 (`.st-th-autumn`, lá bằng **gradient**, không SVG data-URI) | setup_midnight «AC-723 …»; setup_cau.py check chặt AC-723; setup_proto MIEN M-ST23 + tests/proto/mien_tru.json; kiem_icon.py xanh | Chromium .203: Appearance 4 theme × 820/1280 px, preview lá |
| 3a | AC-724 | jig-svc-setup | S | 723 | setup.js:344, sau :398 (leafOn/sweepOn/sweepTip/leafRow/sweepRow/sweepMark), :454-462, :667; setup.css:246 | setup_midnight «AC-724 …» | thử tay Mac |
| 3b | AC-725 | jig-svc-vo | M | 721 | shell.html khối mới **sau `const hashMan` (:749-755)**, mốc `// AC-725 (theme Autumn` … `// AC-725 hết`; autumn.css (@layer theme) lá `.au-la` | khung_autumn «AC-725 …» (đúng 1 lớp, gỡ khi Calm/theme khác, 20 lần đổi theme không dư listener) | Chromium .203: 4 theme × Full/Calm, video 10 s mật độ |
| 4 | AC-726 | jig-svc-vo | M | 725 | cùng khối: canvas `.au-dong` 24 px đáy `#view`, `animationiteration`, p ≈ 0,12, trần 40, ẩn khi co-nen; hook `jigLaThu` | khung_autumn «AC-726 …» (Math.random hạt giống, mock timers) | Chromium: đo hình học nút đáy vs dải |
| 5 | AC-727 | jig-svc-vo | M | 726 | cùng khối, đoạn `// AC-727 quét`: hẹn 3–6 phút, < 5 lá bỏ lượt, rAF ≤ 11 s, ẩn khi savebar Setup hiện; `veNguoi` chép riêng; hook `jigDonLa` | khung_autumn «AC-727 …» (gia_canvas rAF giả) | video một lượt công nhân |
| 6 | AC-728 | jig-svc-vo | S | 727 | shell.html cạnh :59-60 (`.au-la` z 2), cạnh :66 (`.au-dong` ẩn ở SSH); không tích ngầm ở SSH | khung_autumn «AC-728 …» + đột biến (bỏ luật ẩn; JS sang chung.js → ca tach đỏ) | Chromium: `body[data-man=ssh]`, `/ssh/tach` |
| 7 | AC-729 | jig-svc-vo | S (QA) | tất cả | — | khung_autumn «AC-729 …» | Chromium: mọi màn × Midnight/Frost/Storm vs `d7226bb`, 0 px trừ bbox `.st-themes`; ghi qa/ac-729.md |

Mỗi AC: chủ LÀM → phiên mới `jig-svc-qc` kiểu «LÀM — KIỂM AC-n» viết/chạy test → `python3 .sas-jig/sword/sj_dau.py AC-n`. QC chạy make check một lần sau AC-729.

Lead (sau Q2, trước AC-723): ghi M-ST23 vào §9 PRD midnight.

## Đường găng
**721 → 725 → 726 → 727 → 728 → 729** (vo, tuần tự vì chung shell.html/autumn.css). Nhánh setup **723 → 724** chạy song song sau 721 (không chung tệp với vo). AC-722 chen sau 721. AC-729 đợi cả 724.
Chung worktree: commit `git add <tệp cụ thể>`; vo không chạm man/setup/**, setup không chạm ui/** hay shell.html.

## Đăng ký đơn vị
Khai vào `.shield/units.toml` **lúc giao LÀM** từng AC, `chu = "<chủ>"`, scope như cột Tệp:dòng. Scope AC-721 gồm cả các test ghim ở cột Test, `tests/khung_autumn.test.cjs`, `tests/gia_canvas.cjs`, `tests/LOI`.

## Việc Authority thử thật (Mac)
- Mật độ lá, lá đọng có rối mắt không (chỉnh p/N nếu cần).
- Setup có thay đổi chưa lưu → công nhân không che Save/Revert.
- SSH: gõ Telex khi lá rơi, dòng prompt cuối không bị che.
- CPU WKWebView khi chạy lâu (Linux không đo được).

## Rủi ro
- Preview lá bằng SVG data-URI làm đỏ kiem_icon.py → đã chốt gradient.
- Thêm autumn vào THEME_CARD mà quên THEME_ORDER → thẻ mất (falsifier AC-723).
- Khối JS chen giữa sét và hashMan → test sét chạy lẫn (D-A9).
- Chromium headless không đo được WKWebView; phần cần Mac ghi rõ chưa kiểm.

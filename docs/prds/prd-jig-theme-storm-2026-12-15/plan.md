# Plan — Theme Storm · 2026-12-15

Đầu vào: `prd.md` (Q1 duyệt 2026-12-15), `xet/jig-svc-vo.md`, `xet/jig-svc-setup.md`, `xet/jig-svc-ssh.md`. Lead lập từ báo cáo XÉT (hook chỉ nhận XÉT/LÀM MỘT AC).
Nhánh: `feat/frost-tuyet-set`. **Mốc ảnh AC-660: `09a9a18`** (commit «tuyết đè terminal SSH»).

## Hợp đồng giữa hai chủ (lead chốt)
| Mã | Hợp đồng | Bên phát | Bên dùng |
|---|---|---|---|
| C-ST1 | `ui/theme/storm.css` có token trang trí `--st-rain`, `--st-bolt`, `--st-flash` dưới bộ chọn phẩy **`html[data-theme="frost"][data-troi="storm"], html[data-theme="storm"]`**. Vế thứ hai để `themeVars` của Setup (chép theo bộ chọn đúng `html[data-theme="<id>"]`) lấy được `--st-rain`; khớp regex kiem_mau.py:46. Không khai khối token màu (bảng màu = Frost) | vo AC-653 | setup AC-655 |
| C-ST2 | `window.JIG_THEME.goc(id)` → `'frost'` cho `storm`, id cho theme khác | vo AC-653 | setup AC-655 (`themeVars` gộp biến của `goc(id)` rồi của `id`) |
| C-ST3 | Khoá `jig-giao-dien`: `rain` (mặc định true), `lightning` (mặc định false), `set_min`/`set_max` (nguyên, 5–600, mặc định 25/60, min>max đổi chỗ — kẹp trong `gdSua`) | vo AC-653 | setup AC-661, 662 ghi qua `lookSet` |
| C-ST4 | Sự kiện `jig-theme` detail `{theme, goc, snow, rain, lightning, set_min, set_max, motion, doi}`; phát khi bất kỳ khoá nào đổi (chuỗi `moi` theme-dau.js) | vo AC-653 | setup (`setup.js:131`), shell |
| C-ST5 | Lớp html: `jig-mua-tat` (rain tắt), `jig-set` (lightning bật); `data-troi="storm"` chỉ có ở Storm | vo AC-653 | vo AC-656..660 |

## Bảng việc
| Thứ tự | AC | Chủ | Cỡ | Phụ thuộc | Tệp:dòng (từ XÉT) | Test (ca mang mã AC) | e2e / ảnh |
|---|---|---|---|---|---|---|---|
| 1 | AC-653 | jig-svc-vo | M | — | ui/chung.js:158-162; ui/theme-dau.js:3-7,9,15-23,40; ui/jig.js:270-283; ui/theme/storm.css (mới, C-ST1); shell.html:371 (`&& !h.dataset.troi` cho tuyết); ui/README.md:112-116; tests/LOI (+khung_storm) | tests/khung_storm.test.cjs: «AC-653 gdSua …», «AC-653 theme-dau …», «AC-653 setTheme storm không JIG_THEME» | — |
| 2a | AC-655 | jig-svc-setup | S | 653 | man/setup/cau/midnight.py:727; setup.js:372-376 (THEME_CARD + mảng `ids` cùng lúc), :385-394 themeVars (C-ST2); setup.css:229-231 `.st-th-storm` | setup_midnight.test.cjs «AC-655 …»; setup_cau.py check AC-655; setup_proto MIEN M-ST20 | `make do-1-1-mac MAN=setup TRANG_THAI=appearance CONG=8577` (lệch chỉ M-ST19/20) |
| 2b | AC-654 | jig-svc-vo | S | 653 | (chỉ kiểm) | khung_storm «AC-654 storm dùng token frost» | Chromium .203: mọi màn Frost vs Storm (rain/lightning tắt) 0 px |
| 3 | AC-661 | jig-svc-setup | S | 655 | setup.js:344, sau :381 (rainRow/setRow), :399-405 themeMark (bỏ return sớm, `lockRow` chung), :406-409, :604; setup.css:244 | setup_midnight «AC-661 …» | thử tay mục Q-thật |
| 4 | AC-656 | jig-svc-vo | M | 653 | shell.html sau :365-378 (khối mưa `.st-mua`), storm.css (`stMua`, ẩn ở SSH `body[data-man=ssh] .st-mua{display:none}`), theme-dau :16 `jig-mua-tat` | khung_storm «AC-656 …» (dom_gia, đếm phần tử) | Chromium .203: 3 theme × Full/Calm, `elementFromPoint`, video 5 s mật độ (D-S15) |
| 5 | AC-662 | jig-svc-setup | S | 661 | setup.js gapRow/wireGap, setup.css cỡ ô | setup_midnight «AC-662 …» | thử tay |
| 6 | AC-657 | jig-svc-vo | M | 656 | shell.html khối sét `.st-set` sau khối mưa; theme-dau `jig-set` | khung_storm «AC-657 …» (mock timers, hẹn lại khi set_* đổi) | — |
| 7 | AC-658 | jig-svc-vo | S | 657 | storm.css `@keyframes stSet`, SVG `focusable=false`, `jigSetThu()` | khung_storm «AC-658 …» (tách keyframe, opacity ≤ .12/.35, ≤ 2 đỉnh, kẹp 1→5 s, a11y) | Chromium .203: `jigSetThu()`, opacity theo rAF ≤ 3 đổi/giây |
| 8 | AC-659 | jig-svc-vo | S | 658 | shell.html cạnh :55 `html[data-troi="storm"] body[data-man=ssh] .st-set{display:none}` + bỏ cú | khung_storm «AC-659 …» (đột biến làm đỏ) | Chromium: data-man=ssh, ép cú, `.sh-xts`/Explorer 0 px |
| 9 | AC-660 | jig-svc-vo | S | tất cả | — | khung_storm «AC-660 …»; `node --test tests/khung_midnight.test.cjs`, `python3 tests/ui_kiem.py` không sửa; `git diff 09a9a18 -- ui/theme/frost.css tests/khung_midnight.test.cjs` rỗng | Chromium: mọi màn × Midnight/Frost vs 09a9a18, 0 px |

Lead (sau Q2, trước AC-655): ghi M-ST20 vào §9 PRD midnight (cạnh dòng M-ST19) và `tests/proto/mien_tru.json` theo nội dung ở `xet/jig-svc-setup.md` §5.

## Đường găng
**653 → 656 → 657 → 658 → 659 → 660** (vo, tuần tự vì cùng shell.html/storm.css). Nhánh setup **655 → 661 → 662** chạy song song sau 653 (không chung tệp với vo). AC-654 chen sau 653.
Hai chủ cùng worktree: commit bằng `git add <tệp cụ thể>`, không `commit -a`; vo không chạm man/setup/**, setup không chạm ui/** hay shell.html.

## Đăng ký đơn vị
Theo bài học 2026-12-08: chỉ khai đơn vị vào `.shield/units.toml` **lúc giao LÀM** từng AC (khai trước làm P-FIT-J-DO đỏ, guard_commit chặn). Mỗi đơn vị `chu = "<chủ>"`, scope như cột Tệp:dòng; `tests/khung_storm.test.cjs` và `tests/LOI` vào scope của AC-653.

## Việc Authority thử thật (Mac)
- Storm → bật Lightning → đặt 90/30 → đổi Text size → ⌘R: Lightning vẫn bật, ô hiện 30/90.
- Ở Frost/Midnight: hàng Rain/Lightning/giây mờ, tip «Storm theme only».
- Storm mở SSH: không mưa, không sét; Explorer không thấy vạch mưa.
- Mật độ mưa nhìn có rối không (D-S15 cho phép giảm ~40).
- CPU khi mưa + sét chạy lâu trong WKWebView (Linux không đo được).

## Rủi ro
- `themeVars` không gộp biến theo `goc` → preview Storm trống: C-ST1/C-ST2 giữ.
- Thêm `storm` vào THEME_CARD mà quên mảng `ids` → thẻ biến mất (falsifier AC-655).
- Chromium headless không đo được WKWebView; phần cần Mac ghi rõ chưa kiểm.

## Ghi chú khi làm
- 2026-12-15 AC-653 (8951000): vì khung_midnight.test.cjs:446 so cả detail, các khoá mới gắn bằng Object.defineProperties (không liệt kê được; đọc `e.detail.rain` vẫn được). **AC-660 làm cho khoá liệt kê được** và sửa đúng dòng :446 (PRD AC-660 cho phép) — falsifier `git diff 09a9a18 -- tests/khung_midnight.test.cjs` nới thành «chỉ dòng detail». tests/giao_dien.test.cjs (MAC thêm 4 khoá) vào scope AC-653.

# XÉT vòng 2 — jig-svc-setup · PRD theme Storm (2026-12-15)

Chỉ đọc mã, nhánh `feat/frost-tuyet-set`. AC chạm Setup: **AC-655** (FR-303 phần thẻ, FR-306). Phần mã của `xet/vong1/jig-svc-setup.md` vẫn đúng (lookSet trộn thô, themeMark, wireSnow). Bản này chỉ ghi phần mới.

## 1. Danh sách theme cố định: có ba chỗ, và một bẫy
| Chỗ | Hiện trạng | Storm cần gì |
|---|---|---|
| `ui/theme-dau.js:9` `T = __THEMES__` | Cầu chèn danh sách id **theo tệp có trong `ui/theme/`** | Phải có tệp `ui/theme/storm.css` (vo, AC-653). Không có tệp thì `JIG_THEME.ds` không có storm, và `id()` trả về midnight |
| `man/setup/cau/midnight.py:727-736` `THEME_TEN`, `_themes()` | Quét `ui/theme/*.css`, xếp midnight đầu rồi theo tên (midnight, frost, storm) | Thêm `"storm": ("Storm", "<câu Q-S8>")`. Thiếu thì thẻ vẫn hiện, nhưng mang tên «Storm» và câu «ui/theme/storm.css» |
| `man/setup/trang/setup.js:372-376` `THEME_CARD` và `ids` | `ids = ['midnight','frost', ...M.themes lọc id không có trong THEME_CARD]` | **Bẫy:** nếu thêm `storm` vào `THEME_CARD` (câu dự phòng) mà không thêm `'storm'` vào mảng cố định của `ids`, bộ lọc `!(id in THEME_CARD)` sẽ **xoá thẻ Storm**. Phải sửa cả hai cùng lúc |

Thẻ chọn được khi `can(id)` = có `JIG.setTheme` và `M.themes` chứa storm (`setup.js:374`). Cả hai điều kiện đều phụ thuộc tệp `storm.css`. Nếu thiếu, thẻ sẽ «Coming soon» và toast `Storm is on the way…` (`:599`).

## 2. Preview thẻ (D-F6, F-ST2)
- `themeVars` (`setup.js:385-394`) chép biến `--*` từ những luật có selector **đúng** `html[data-theme="storm"]`, sau khi tách theo dấu phẩy. Vì vậy cách D-S13 của vo phải giữ được selector này: `html[data-theme="frost"],html[data-theme="storm"]{…}` thì chạy được. Dùng lớp chung (vd `.jig-frostlike`), `:is()` hay `[data-theme^=…]` thì preview mất màu và rơi về màu của theme đang áp. **Falsifier** cho AC-654/D-S13: thẻ Storm xem lúc đang ở Midnight mà nền preview có màu navy hoặc indigo.
- Trang trí preview: `setup.css:229-231` hiện chỉ có `.st-th-frost` (vân thẻ, rim, chấm tuyết qua `--fr-card-grad`, `--fr-rim`, `--fr-snow`). Storm cần:
  - `.st-th-storm .st-th-prev .c1,.c2,.h` dùng cùng biến như Frost, nếu storm.css có các biến `--fr-*` (vo chốt);
  - `.st-th-storm .st-th-prev::after`: vạch xiên bằng `repeating-linear-gradient(…, var(--st-rain, transparent) …)`, độ mờ ≤ .6. Không viết màu trong setup.css: **xin vo cấp token `--st-rain`** trong `html[data-theme="storm"]`.
  - Không vẽ sét trong preview (sét mặc định tắt, và tránh chớp trong Setup).

## 3. AC-655: đồng ý hướng, xin sửa và tách
Bốn chỗ cần sửa trong AC hiện tại:
1. «**chỉ hiện/bấm được** khi theme = Storm» đọc được hai nghĩa. Đề xuất làm giống Snowfall (D-F2): hàng **luôn hiện**, `disabled` kèm `data-tip="Storm theme only"` khi theme ≠ storm, và mở ra tại chỗ khi chọn Storm. Lý do: themeMark sửa tại chỗ được, không phải vẽ lại pane, và falsifier rõ.
2. Ô giây cần khoá vì **hai lý do**: theme ≠ storm, hoặc Lightning tắt. Tip là «Storm theme only» hoặc «Turn on Lightning first».
3. Ghi khi nào: lúc `change` (blur hoặc Enter), không ghi theo từng phím. Giá trị:
   - rỗng hoặc không phải số: không ghi, ô trả về giá trị cũ;
   - số lẻ: làm tròn;
   - kẹp vào 5–600;
   - nếu min > max: ghi **đổi chỗ** và cả hai ô hiện giá trị đã đổi.

   Kho tay ghi `set_min:1` thì ô hiện 5 nhưng không ghi lại (luật kẹp lúc chạy là của vo, AC-658).
4. Hàng Snowfall giữ «Frost theme only» và vẫn khoá ở Storm (D-S12). Motion = Calm không khoá Rain hay Lightning (D-S9).

**Đề xuất tách** (cỡ cả khối là M):
- **AC-655a — thẻ Storm (S).**
  - Thẻ thứ ba «Storm» có câu của Q-S8, xếp sau Frost.
  - Preview lấy token storm và có vạch mưa.
  - `THEME_TEN` và `THEME_CARD` được sửa cùng mảng `ids`.
  - Chọn được khi có storm.css và JIG.setTheme. Chọn thì ghi `ten_theme:'storm'` qua lookSet, không vẽ lại pane.
  - Falsifier:
    - thêm storm vào THEME_CARD thì thẻ biến mất;
    - preview Storm lấy màu Midnight khi đang ở Midnight;
    - thứ tự khác midnight, frost, storm;
    - thiếu storm.css mà vẫn chọn được.
- **AC-655b — Rain và Lightning (S).**
  - Hai hàng dưới Snowfall: `label.st-opt.st-rain[data-rain-row]` có `input.switch[data-rain]` (mặc định bật, `rain !== false`), và `label.st-opt.st-set[data-set-row]` có `[data-set]` (mặc định tắt, `lightning === true`).
  - Ghi `rain` / `lightning` qua lookSet. Không gửi `giaoDien`, không `POST /setup/luu`. Toast on/off.
  - Khoá khi theme ≠ storm. Cửa sổ khác đổi thì cập nhật tại chỗ qua `jig-theme`.
  - Falsifier:
    - bật Lightning → đổi Text size → bật/tắt Rain → mount lại thì Lightning về tắt hoặc `snow` đổi theo;
    - ở Frost bấm được Rain hoặc Lightning;
    - kho `{}` mà Lightning bật hoặc Rain tắt;
    - có postMessage hoặc POST;
    - themeMark chỉ sửa hàng Snowfall: chọn Storm mà hai hàng vẫn khoá.
- **AC-655c — ô giây (S).**
  - Hàng `div.st-opt.st-set-gap[data-set-gap]`: «Every [25] to [60] seconds», hai `input.input[type=number][min=5][max=600][step=1]`.
  - Đọc từ `set_min` / `set_max` (thiếu thì 25/60). Kẹp, đổi chỗ, làm tròn như mục 3. Khoá khi Lightning tắt hoặc theme ≠ storm.
  - Falsifier:
    - nhập 3 mà lưu 3;
    - nhập 700 mà lưu 700;
    - min 90, max 30 mà lưu 90/30, hoặc ô không đổi theo;
    - Lightning tắt mà ô sửa được;
    - nhập «abc» mà ghi NaN hoặc null;
    - đổi ô làm mất `lightning`.

Nếu lead muốn giữ một mã thì giữ AC-655 làm một commit. Mỗi phần có ca test riêng: `AC-655 (a|b|c)`.

## 4. Tệp:dòng sẽ sửa
| Tệp | Chỗ | Đổi |
|---|---|---|
| `man/setup/cau/midnight.py` | `:727` | thêm `storm` vào THEME_TEN (655a) |
| `man/setup/trang/setup.js` | `:372-375` | THEME_CARD.storm, `ids = ['midnight','frost','storm', …]` (655a) |
| | `:344` | `${rainRow()}${setRow()}${gapRow()}` sau `snowRow()` (655b/c) |
| | sau `:381` | `rainOn`, `setOn`, `gapNow` (đọc và kẹp), `rainRow`, `setRow`, `gapRow` |
| | `:399-405` themeMark | bỏ `return` sớm; một hàm `lockRow(input, off, tip)` dùng chung cho snow, rain, set và hai ô giây |
| | `:406-409`, `:604` | `wireRain`, `wireSet`, `wireGap` (lookSet, toast) |
| `man/setup/trang/setup.css` | `:229-231` | `.st-th-storm` (preview, chỉ dùng biến) |
| | `:244` | `.st-snow,.st-rain,.st-set,.st-set-gap` khi `:disabled`; cỡ ô số (≈ 72 px), không thêm màu |
| `man/setup/tests/setup_midnight.test.cjs` | sau F-ST3 `:549` | ca `AC-655a …`, `AC-655b …`, `AC-655c …` (khuôn fx/mountJig/w.kho của F-ST3) |
| `man/setup/tests/setup_cau.py` | `:71-78` | thêm `check("AC-655", "themes: Storm …")` (cầu thật quét ui/theme, nên cần storm.css) |
| `man/setup/tests/setup_proto.test.cjs` | `MIEN :30-32` | thêm **M-ST20** (dưới đây) |

## 5. Miễn trừ prototype: cần M-ST20 (lead ghi)
- Mã `AC-655` không dùng được trong MIEN, vì `setup_proto.test.cjs:69-70` chỉ nhận khoá AC- có trong PRD bỏ phiên PROD. `tests/proto/so.py` đòi mã nằm ở §9 PRD midnight.
- M-ST19 không nên nới: dòng §9 `:782` của nó nói về Frost và Snowfall.
- **M-ST20**, regex của MIEN:
  - anatomy `.*>div\.st-themes>button\.st-th-storm\.st-theme(>.*)?$`
  - anatomy `.*>label\.st-opt\.st-(rain|set)(>.*)?$`
  - anatomy `.*>div\.st-opt\.st-set-gap(>.*)?$`
  - nhãn `(Storm|<câu thẻ>|Rain|<câu Rain>|Lightning|<câu Lightning>|Storm theme only|Turn on Lightning first|Every|to|seconds|Rain on|Rain off|Lightning on|Lightning off)`
- Dòng §9 PRD midnight (cạnh `:782`): `| M-ST20 | Setup | Appearance: không có Storm, mưa, sét | thẻ Storm (preview token storm), hàng Rain, Lightning (label.st-opt.st-rain/.st-set), hàng giây (div.st-opt.st-set-gap), chỉ bật ở Storm | Authority 15/12 (PRD theme Storm, D-S2..S5) |`.
- `tests/proto/mien_tru.json`: khoá `"M-ST20"` theo dạng `^chi_app \| …` như M-ST19 (`:115-121`).
- Ghi chú: fixture của `setup_proto` chỉ có theme midnight (`setup_dom.cjs:74`), nên thẻ Storm chỉ lệch ở `make do-1-1-mac` (cầu thật). Hàng Rain, Lightning, giây lệch ở cả hai.
- Mã `M-ST20` của PRD Frost-sét cũ (prd-jig-frost-set) chưa ghi vào đâu, nên dùng lại số này được.

## 6. Test và e2e
- Hẹp: `node --test man/setup/tests/setup_midnight.test.cjs man/setup/tests/setup_proto.test.cjs`, rồi `python3 man/setup/tests/setup_cau.py`. F-ST3 và AC-305 F-ST5 (`:504`, dùng fixture hai thẻ) phải xanh mà không sửa.
- Trước commit: `make test-man MAN=setup`, rồi `shield.py check` một lần.
- Mac: `make do-1-1-mac MAN=setup TRANG_THAI=appearance CONG=8577`, lệch chỉ còn M-ST19 và M-ST20. Không có bộ e2e WK cho Appearance.
- Thử tay:
  - Storm → bật Lightning → đặt 90/30 → Text size → ⌘R: Lightning vẫn bật, ô hiện 30/90;
  - Frost: ba hàng mờ, có tip;
  - Kiểm mắt preview cả ba thẻ ở cả ba theme (Chromium .203 của vo).

## 7. Phụ thuộc vào vo (AC-653, AC-654)
- **Cứng:** cần tệp `ui/theme/storm.css` có luật `html[data-theme="storm"]` hoặc selector phẩy chứa nó. Thiếu tệp thì không có thẻ chọn được, `setup_cau` không thấy storm, preview rỗng. Ca DOM của 655b/c chạy được trước (fixture tự khai themes), còn 655a cần storm.css mới xanh ở cầu thật.
- **Cứng:** `theme-dau.js:24` chuỗi `moi` phải có `rain|lightning|set_min|set_max`. Thiếu thì cửa sổ khác đổi mà Setup đang mở không cập nhật (`setup.js:131`). AC-653 đã ghi việc này, đồng ý.
- **Xin thêm:** token `--st-rain` cho preview. Nếu D-S13 chọn `[data-theme=storm]` thừa hưởng `--fr-card-grad`, `--fr-rim` thì preview Storm có vân thẻ như Frost.
- Merge AC-653 trước hoặc cùng đợt với AC-655a.

## 8. Ý kiến về chữ (Q-S8)
- Thẻ: «Obsidian rain, distant thunder» song song tốt với «Obsidian winter, snowfall». Có điều Jig không phát tiếng (D-S10) và sét mặc định tắt, nên «thunder» gợi âm thanh không có thật. Đề xuất **«Obsidian rain, distant lightning»**. Authority chọn.
- Công tắc: theo khuôn Snowfall, thêm câu Calm cho đồng bộ:
  - «Rain falls behind the cards. Stops when Motion is Calm.»
  - «Lightning flickers behind the cards now and then. Stops when Motion is Calm.»

  Nếu Q-S10 chốt mưa ẩn ở terminal thì câu Rain vẫn đúng.
- Hàng giây: tiêu đề «Time between strikes», câu nhỏ «A random gap between the two values, 5 to 600 seconds.», ô «Every [25] to [60] seconds».
- Toast:
  - «Rain on/off», «Lightning on/off»: đồng ý;
  - đổi ô giây: «Lightning every 30–90 s»;
  - đã kẹp hoặc đổi chỗ thì toast vẫn hiện giá trị thật đã lưu.
- Tip khoá: «Storm theme only», «Turn on Lightning first».

## 9. Lõi, stack, chủ khác
- Không chạm lõi: `__THEMES__` do cầu chèn theo tệp, không cần sửa.
- Không đổi stack, không thêm thư viện.
- Chủ khác: vo (storm.css, `--st-rain`, theme-dau `moi`). Lead ghi §9 PRD midnight và `mien_tru.json` (M-ST20).

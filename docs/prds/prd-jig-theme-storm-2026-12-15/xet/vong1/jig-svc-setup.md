# XÉT — jig-svc-setup · PRD sấm sét Frost (2026-12-15)

Chỉ đọc mã, nhánh `feat/frost-tuyet-set`. AC chạm màn Setup: **AC-654** (FR-303). Các AC khác không chạm Setup.

## 1. AC-654: đồng ý, xin sửa ba chỗ

**Hiện trạng (dẫn mã):**
- Hàng Snowfall: `man/setup/trang/setup.js:344` (gọi `snowRow()`), `:380-381` (`snowOn`, `snowRow`), `:399-405` (`themeMark` sửa tại chỗ), `:406-409` (`wireSnow`), `:604` (gắn trong `appearance(b)`), `:131` (nghe `jig-theme` để sửa tại chỗ khi đổi từ Bảng lệnh hay cửa sổ khác).
- Setup ghi bằng `lookSet` (`setup.js:31-37`): **trộn thô** `{...lookRaw(), ...patch}` rồi `setItem`, **không đi qua `gdSua`**. `gdLuu` của `ui/chung.js:166` không có chỗ gọi nào trong mã app (rg). Vậy bẫy «đổi Text size/Snowfall sẽ xoá `lightning`» **không xảy ra ở đường ghi của Setup**. `gdSua` chỉ dùng khi đọc (`gdDoc`). Thiếu khoá ở `gdSua` thì shell không thấy `lightning`, nhưng Setup vẫn giữ được khoá.
- Hệ quả: falsifier của AC-654 trong PRD («bật → đổi Text size → tải lại → về tắt») **không bắt được** lỗi `gdSua`. Lỗi đó thuộc AC-653 (vo). Falsifier này vẫn giữ được cho Setup, vì nó đỏ khi `lookSet` đổi sang lọc khoá.

**Đề nghị viết lại AC-654:**
> Setup › Appearance › Text and motion có hàng «Lightning» ngay dưới «Snowfall» (`label.st-opt.st-set[data-set-row]`, công tắc `input.switch[data-set]`, aria-label «Lightning»). Trạng thái lấy từ `lookRaw().lightning === true`: thiếu khoá hoặc giá trị lạ thì là tắt. Theme ≠ Frost thì công tắc `disabled` và có `data-tip="Frost theme only"`. Chọn Frost thì mở ra tại chỗ, không vẽ lại pane. Bật hoặc tắt ghi `lightning` (bool) qua `lookSet`: giữ mọi khoá khác (kể cả `snow`), không gửi app (`giaoDien`), không qua Save, toast «Lightning on» / «Lightning off». Giá trị còn sau khi tải lại, sau khi đổi Text size, Snowfall, Motion và sau khi đổi qua Midnight rồi về Frost (Q-S2). Hàng Snowfall giữ nguyên hành vi (test F-ST3 xanh, không sửa). Khi cửa sổ khác đổi `lightning`, công tắc đang mở cập nhật tại chỗ.

**Falsifier (mỗi điều làm AC đỏ):**
1. Bật Lightning → đổi Text size → bật/tắt Snowfall → mount lại: công tắc về tắt, hoặc `snow` bị đổi theo.
2. Ở Midnight: công tắc bấm được, hoặc thiếu `data-tip`.
3. Kho rỗng (`{}`) hoặc `lightning:"x"`: công tắc bật (sai mặc định).
4. Bật Lightning có `postMessage` tới `giaoDien`, hoặc có `POST /setup/luu`.
5. Chỉnh `themeMark` sai (vd vẫn `return` sớm khi thiếu `[data-snow]`, hoặc chỉ sửa một hàng): chọn Frost mà Lightning vẫn disabled. Hoặc: kho đổi `lightning` rồi phát `jig-theme`, công tắc không đổi theo.
6. Hàng Lightning nằm trên Snowfall hoặc ngoài sec «Text and motion».

Chữ mô tả của hàng (đề xuất, cần Authority gật vì chữ không có trong zip): **«Lightning flickers behind the cards now and then. Stops when Motion is Calm.»**

## 2. Tệp:dòng sẽ sửa (phần Setup)
| Tệp | Chỗ | Đổi gì |
|---|---|---|
| `man/setup/trang/setup.js` | `:344` | thêm `${setRow()}` sau `${snowRow()}` |
| | sau `:381` | `setOn = () => lookRaw().lightning === true`; `setRow()` giống `snowRow`, lớp `st-set`, `data-set-row`, `data-set` |
| | `:399-405` `themeMark` | bỏ `return` sớm, sửa tại chỗ cả `[data-snow]` lẫn `[data-set]` bằng một hàm nhỏ dùng chung (checked, disabled, data-tip) |
| | `:406-409` | `wireSet(r)`: `lookSet({ lightning: i.checked })` kèm toast |
| | `:604` | gọi thêm `wireSet(b.querySelector('[data-set-row]'))` |
| `man/setup/trang/setup.css` | `:243-244` | selector thành `.st-snow .switch:disabled,.st-set .switch:disabled` (không thêm màu) |
| `man/setup/tests/setup_midnight.test.cjs` | sau ca F-ST3 (`:522-549`) | ca mới `AC-654 (FR-303): công tắc Lightning …` phủ falsifier 1–6 (dùng lại khuôn `fx`/`mountJig`/`w.kho` của F-ST3) |
| `man/setup/tests/setup_proto.test.cjs` | `MIEN` `:30-32` | thêm `'M-ST20': [/^anatomy \| .*>label\.st-opt\.st-set(>.*)?$/, /^nhan \| (Lightning\|<câu mô tả>)$/]` |

**Miễn trừ lệch prototype.** Có cần. Prototype không có hàng Lightning. Tab `appearance` của `setup_proto.test.cjs` (vòng `:75`, `outside(rows)`) sẽ đỏ, và `make do-1-1 MAN=setup TRANG_THAI=appearance` cũng đỏ. M-ST19 hiện chỉ khớp `label\.st-opt\.st-snow(>.*)?$` và nhãn Snowfall. Không nên nới regex M-ST19 vì dòng §9 của nó chỉ nói về Snowfall. Mã `AC-654` cũng không dùng được: `setup_proto.test.cjs:70` chỉ chấp nhận khoá `AC-` có trong PRD bỏ phiên PROD. Còn `tests/proto/so.py:62-70` đòi mọi mã của `mien_tru.json` phải nằm trong §9 PRD midnight. Vì vậy cần **M-ST20**.

## 3. Test và e2e
- Hẹp, trong vòng sửa: `node --test man/setup/tests/setup_midnight.test.cjs man/setup/tests/setup_proto.test.cjs`. Ca mới có tên chứa `AC-654`. F-ST3 phải xanh mà không sửa.
- Trước commit: `make test-man MAN=setup` rồi `python3 .shield/core/shield.py check` một lần (chạy nền, có thể >5 phút trên .203).
- Trên Mac: `make do-1-1-mac MAN=setup TRANG_THAI=appearance CONG=8577`, lệch chỉ còn M-ST19 và M-ST20. Không có bộ e2e WK riêng cho Appearance (`tests/e2e_setup_prod_mac.sh` chỉ phủ PROD). Thử tay: Frost → bật Lightning → đổi Text size → ⌘R → công tắc vẫn bật. Midnight → công tắc mờ, có tip.

## 4. Phụ thuộc và chủ khác
- **AC-653 (jig-svc-vo):** về ghi lưu, AC-654 không cần AC-653 vì `lookSet` không lọc khoá. Có một chỗ **cần**: cập nhật tại chỗ khi cửa sổ khác đổi `lightning`. `ui/theme-dau.js:24` chỉ phát `jig-theme` khi `theme|snow|motion` đổi (khoá chống phát lại `moi`). Nếu vo không thêm `lightning` vào khoá đó, đổi Lightning ở cửa sổ khác sẽ không phát sự kiện, và Setup đang mở (`setup.js:131`) không cập nhật. Đề nghị AC-653 ghi rõ thêm `lightning` vào `detail` **và** vào khoá chống phát lại ở `theme-dau.js:24`, kèm falsifier: chỉ đổi `lightning` thì `jig-theme` không phát. `ui/jig.js:283` (nhánh dự phòng không có `JIG_THEME`) cũng nên thêm `lightning` vào detail. Test `tests/khung_midnight.test.cjs:451` đang `deepStrictEqual` detail `{theme,snow,motion,doi}`: thêm khoá thì test đó phải đổi, đụng điều kiện «không sửa khung_midnight» của AC-658. Lead cần chọn: chấp nhận sửa dòng `:451`, hoặc đặt test detail mới ở `tests/khung_set.test.cjs`.
- Thứ tự gợi ý: AC-653 merge trước hoặc cùng đợt. Ca AC-654 cho phần «cửa sổ khác» phát `jig-theme` giả nên chạy được trước AC-653.
- **Lead / docs (thư mục `ngoai`, không có chủ):** thêm dòng `| M-ST20 | Setup | … không có Lightning | hàng Lightning (label.st-opt.st-set, chỉ bật ở Frost) dưới Snowfall | Authority 15/12 (PRD sấm sét, FR-303) |` vào §9 của `docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md` (cạnh dòng M-ST19 `:782`). Thêm khoá `"M-ST20"` vào `tests/proto/mien_tru.json` (cạnh `:115-121`), dạng `^chi_app \| anatomy \|  \| [^|]*>label\.st-opt\.st-set(>[^|]*)?$` và `^chi_app \| nhãn \|  \| (Lightning|<câu mô tả>|Lightning on|Lightning off)$`.
- Không chạm lõi, không đổi stack, không thêm thư viện.

## 5. Cỡ
Phần Setup: **S** (khoảng 15 dòng mã, 1 dòng css, 1 ca test, 1 mã miễn trừ).

## 6. Câu hỏi cho Authority
- Q-S3: Duyệt câu mô tả «Lightning flickers behind the cards now and then. Stops when Motion is Calm.» và toast «Lightning on/off»?
- Q-S4: Khi Motion = Calm, công tắc Lightning có khoá không? Đề xuất: **không khoá**, giống Snowfall (câu mô tả đã báo), để giữ lựa chọn khi về Full.
- Q-S2: đồng ý giữ trạng thái bật khi đi Midnight rồi về Frost. Setup giữ được vì `lookSet` không xoá khoá. Falsifier 1/5 có kiểm điều này.

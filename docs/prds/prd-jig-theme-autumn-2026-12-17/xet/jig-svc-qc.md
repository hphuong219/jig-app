# XÉT QC — phiếu test cho Plan · PRD theme Autumn (AC-721..729) · 2026-12-17

jig-svc-qc. Chỉ đọc, không sửa mã, không viết test. Nhánh `release/2.4.4`, HEAD `d7226bb`. Q1 đã duyệt theo mọi đề xuất (Q-A1 a, Q-A4 cố định nên không có AC-724b).
Đo nền (chạy riêng từng tệp, .203): khung_tuyet_dong 16,3 s; setup_midnight 6,3 s; khung_midnight 3,5 s; setup_cau.py 3,1 s; khung_storm 0,13 s; giao_dien 0,10 s. Tất cả đang xanh.

## 0. Điều Plan cần biết trước
1. **Mốc ảnh AC-722/729 là `d7226bb`**, tức HEAD ngay trước AC-721. Cây hiện chỉ có thay đổi ở `.claude/agent-memory/**`, `.shield/pack/**` và thư mục PRD, không có mã. Mốc này phải ghi vào `plan.md` trước khi giao AC-721. Nếu lead commit gì chạm `ui/`, `shell.html` hay `man/` trước AC-721 thì dời mốc sang commit đó.
2. **Đề xuất preview lá của setup sẽ làm đỏ `tests/kiem_icon.py`.** XÉT setup §4 đề xuất mask bằng SVG data-URI trong setup.css, nhưng `tests/kiem_icon.py:5-6,50` cấm `data:image/svg` trong `man/*/trang/**`. Preview phải vẽ lá bằng `radial-gradient`/`conic-gradient` hoặc mask gradient, không có data-URI SVG. Ghi điều này vào AC-723 trước khi giao.
3. **Hai bẫy khi viết autumn.css** (vo, AC-721):
   - (a) `khung_midnight.test.cjs:236` nối mọi `ui/theme/*.css` theo thứ tự tên rồi lấy giá trị `--ease`/`--d-*` **đầu tiên**. `autumn.css` đứng đầu theo tên, nên nó không được khai các biến này.
   - (b) `setup_midnight.test.cjs:1206-1221` (AC-661 D-S17) cấm theme CSS nhắm lớp hàng của Setup, nên autumn.css không được dùng `.st-leaves`/`.st-sweep`.
4. **Tệp test mới `tests/khung_autumn.test.cjs` phải giữ dưới 3 s.** khung_tuyet_dong đã 16 s vì lái rAF từng khung. Lượt quét lái bằng hook `jigDonLa(ms)` (tua tới mốc, khuôn `jigQuetThu`), không chạy 11 s × 60 khung.
5. **Giả lập canvas.** Canvas/rAF/ResizeObserver giả đang nằm trong `chayTuyet` (`khung_tuyet_dong.test.cjs:120-190`), không xuất ra ngoài. Đề xuất tách phần canvas giả (getContext ghi lệnh, rAF đếm, ResizeObserver) ra `tests/gia_canvas.cjs` để khung_autumn dùng. Ở đợt này khung_tuyet_dong giữ nguyên để không churn; khi DUYỆT sẽ chuyển nó sang gia_canvas.
6. **Mọi khung giờ dùng `t.mock.timers`, Math.random dùng `lcg` có hạt giống**, như khung_tuyet_dong:119. Cổng `check` không đo giây thật.

## 1. Phiếu từng AC

Quy ước: «đột biến» là sửa tạm mã thật trong thư mục nháp (bản sao cây ở scratchpad, không đụng index). Test phải đỏ với mỗi đột biến, và phải đỏ trên `d7226bb` (falsifier trước AC).
Tầng chạy: `check` = `node --test tests/*.test.cjs` / `man/*/tests/*.test.cjs` và các dòng python của Makefile; `phát hành`/`Mac` = e2e.

### AC-721 — nền tảng (vo · S)
**Test:** `tests/khung_autumn.test.cjs` (mới, tầng `check`, ~0,3 s), khuôn `chayDau`/`nenGd` của khung_storm:43-58 và khung_tuyet_dong:18-48.
- `AC-721 gdSua: leaves, sweeper chỉ false mới tắt, mặc định true; gdLuu khoá khác giữ leaves:false, sweeper:false`
  - Các giá trị `'false'`, `0`, `null`, `{}` đều cho ra true. `gdSua({co:110, sweeper:false}).sweeper === false`.
- `AC-721 theme-dau: autumn → data-theme frost + data-troi autumn; GOC.autumn frost; lớp jig-la-tat/jig-don-tat; detail 12 khoá đúng thứ tự; đổi leaves/sweeper phát jig-theme, không đổi gì không phát`
  - Thứ tự `Object.keys(detail)` theo hợp đồng C-A4: `theme, goc, snow, snow_dong, rain, lightning, set_min, set_max, leaves, sweeper, motion, doi`.
  - Autumn ↔ Frost không có lớp `jig-doi-theme` (cùng gốc). Autumn ↔ Midnight có lớp đó.
- `AC-721 setTheme autumn không JIG_THEME (nhánh dự phòng jig.js:11, :302-304): data-theme frost + data-troi autumn, lưu ten_theme autumn, JSON detail đủ 12 khoá`.
- `AC-721 autumn.css: token --au-* dưới bộ chọn phẩy html[data-theme="frost"][data-troi="autumn"], html[data-theme="autumn"]; mọi bộ chọn có data-troi="autumn"|data-theme="autumn"; không khối token màu, không --ease/--d-*`
  - Khuôn khung_storm:171-174. Kiểm cú pháp CSS và hợp đồng C-A1, không kiểm hình.
- `AC-721 chọn autumn → tải lại → vẫn autumn`: chạy theme-dau hai lần trên cùng kho, `__THEMES__` có autumn.

**Falsifier, mỗi đột biến làm đỏ ít nhất một ca:**
- `gdSua` bỏ dòng `sweeper` → `gdSua({co}).sweeper` là undefined hoặc mất `false` đã lưu.
- Bỏ `leaves` khỏi chuỗi `moi` (theme-dau.js:27) → bật/tắt leaves không phát (bẫy đã dính ở Storm).
- Bỏ `GOC.autumn` → data-theme là `autumn` (không có tệp màu) hoặc về midnight.
- Nhánh dự phòng jig.js:11 thiếu autumn → setTheme('autumn') trả false.
- Bỏ vế `html[data-theme="autumn"]` trong autumn.css → ca C-A1 đỏ. Setup themeVars cũng không thấy token, ca AC-723 bắt.

**Đảm bảo:** khoá và sự kiện mà Setup, lá, công nhân dựa vào đều đúng. **Không chạy thì mất:** Setup ghi khoá mà shell không nghe; tải lại thì về midnight.

### AC-722 — Autumn (tắt hiệu ứng) giống Frost 0 px (vo · S, chỉ QA)
- **Test tĩnh** (khung_autumn, `check`): `AC-722 autumn dùng token frost: themeVars/brandTheo/laFrost ở autumn như frost; khối tuyết và rail-tuyet không tạo khi data-troi`. Khuôn ca AC-654 của khung_storm:150-163.
- **Ảnh**: Chromium headless .203, khuôn `qa/ac-654.md` của Storm.
  - Cầu chỉ-đọc cổng 8655; /dev/shm; `systemd-run --scope MemoryMax=2G CPUQuota=200%` + nice + timeout; 1280×800, `reduced_motion=reduce`; chèn `animation:none` ở mọi frame.
  - Chụp Frost₁ `{ten_theme:'frost',snow:false,snow_dong:false}` / Autumn `{ten_theme:'autumn',leaves:false,sweeper:false}` / Frost₂.
  - Màn: cho, jenkins, git, argo, secret, ssh, api, setup (tab mặc định), /ssh/tach.
  - Kết quả ghi `qa/ac-722.md`. Script để ở scratchpad, chép vào `qa/ac-722-qa.py`.
  - Mốc: cây làm việc sau AC-721, không cần `d7226bb`.
- **Falsifier:** đột biến autumn.css khai `--bg` → khác > 0 px ngoài phần nhiễu Frost₁/Frost₂. Đột biến bỏ `!h.dataset.troi` ở khối tuyết → tuyết hiện ở Autumn.
- **Mac:** Authority nhìn trên WKWebView (Chromium không đo được WKWebView).

### AC-723 — thẻ Autumn ở Setup (setup · S)
**Test:**
- `man/setup/tests/setup_midnight.test.cjs` (`check`, +~0,4 s), chép khuôn ca AC-655 ở :551 và :590:
  - `AC-723 D-A13: thẻ Autumn thứ tư sau Storm «Obsidian autumn, falling leaves»; thiếu autumn.css không có thẻ, không Coming soon; có autumn.css mà thiếu storm.css thì Autumn thứ ba; chọn → lookSet ten_theme autumn, setTheme('autumn'), In use sau mount lại; giữ snow/rain/co`
  - `AC-723 C-A1: preview Autumn gộp biến frost rồi autumn (--au-leaf, --au-leaf-2), đang ở Midnight không lấy --bg Midnight`
- `man/setup/tests/setup_cau.py` (`check`), thêm `check("AC-723", …)`: `[t["id"] for t in themes] == ["midnight","frost","storm","autumn"]` và câu Q-A6, đọc từ cầu thật quét `ui/theme`.
- Lưới 4 cột / 2×2 (`:has`, `@media`): DOM giả không chạy CSS. Kiểm tĩnh trong ca AC-723: luật `:has(>.st-theme:nth-child(4))` có `repeat(4,…)` và `@media (max-width:1000px)` có `repeat(2,…)`; luật `repeat(3,…)` gốc giữ nguyên chữ. Kích thước thật đo bằng ảnh.

**Falsifier (đột biến):**
- Thêm autumn vào THEME_CARD mà quên THEME_ORDER → không có thẻ.
- `_themes()` xếp theo tên → cầu trả midnight, autumn, frost, storm.
- Bỏ `.st-th-autumn .st-th-prev::after` → không còn token lá trên preview.
- `aria-disabled` hoặc «Coming soon» khi thiếu tệp.
- Preview dùng data-URI SVG → `kiem_icon.py` đỏ (cổng có sẵn, không cần ca mới).

**Ảnh:** Chromium .203, `make do-1-1-mac MAN=setup TRANG_THAI=appearance`. Bề rộng 820, 1000, 1280, 1600 × 4 theme; chấp nhận khi mỗi thẻ ≥ 140 px ở 820. Preview Autumn khi đang ở Midnight. Ghi `qa/ac-723.md`.

**Miễn trừ M-ST23:** xem §3.

### AC-724 — công tắc Falling leaves, Leaf sweeper (setup · S)
**Test:** `setup_midnight.test.cjs` (`check`, +~0,5 s), khuôn ca AC-661 :1144 và AC-671 :1233:
- `AC-724 D-A11: hàng Falling leaves, Leaf sweeper (mặc định bật, kho {} bật) luôn hiện; theme ≠ Autumn khoá «Autumn theme only»; chọn Autumn mở tại chỗ`
- `AC-724 D-A7: leaves tắt → sweeper khoá «Turn on Falling leaves first», vẫn hiện giá trị đã lưu; Calm không khoá`
- `AC-724 lookSet: tắt sweeper → đổi Text size → bật/tắt leaves → mount lại: sweeper vẫn tắt, rain/snow/snow_dong không đổi; không postMessage, không POST, không qua Save; toast Leaves/Sweeper on/off`
- `AC-724 jig-theme: detail sweeper:false từ cửa sổ khác → công tắc tắt tại chỗ`
- Mở rộng ca AC-661 D-S17 (:1210-1212): thêm `st-leaves`, `st-sweep` vào danh sách lớp phải thu được. Nếu hàng không đi qua `stormRow(` thì thêm regex thu lớp. autumn.css không được nhắm hai lớp này.

**Falsifier (đột biến):**
- themeMark quên lockRow `[data-leaves]` → ở Frost bấm được.
- `sweepTip` bỏ điều kiện leaves → leaves tắt mà sweeper bấm được.
- `sweepOn` dùng `=== true` → kho `{}` tắt.
- wireSwitch gửi qua Save → có POST.

### AC-725 — lá rơi (vo · M)
**Test:** khung_autumn (`check`, ~0,5 s). Khối `// AC-725 (theme Autumn` … `// AC-725 hết` cắt từ shell.html chạy trên `taoDom` + `t.mock.timers`, khuôn `chayMua` của khung_storm:183.
- `AC-725 đúng một .au-la với 14 <i> aria-hidden khi autumn ∧ leaves ∧ ¬calm ∧ ¬reduced; mỗi điều kiện mất → gỡ ngay (0 phần tử, 0 hẹn)`
  - Bảng ca: frost, storm, midnight, `jig-la-tat`, `jig-calm`, `matchMedia` reduce, `data-troi` storm.
- `AC-725 bật/tắt 20 lần (Autumn→Frost→Autumn, leaves on/off) vẫn đúng 1 .au-la; số listener jig-theme/visibilitychange không tăng`
  - Đếm `nghe[t].length` của window/document giả trước và sau.
- `AC-725 CSS: luật gốc .au-la pointer-events:none, @keyframes lá chỉ transform/opacity, không luật nào bật lại pointer-events, không svg/data:image`
  - Kiểm hợp đồng CSS mà DOM giả không chạy được.
- `AC-725 khối lá không gọi focus/blur, không gắn keydown/composition*`: dùng document và window giả đếm addEventListener theo loại, gọi `.focus` thì ném lỗi.

**Falsifier (đột biến):**
- Bỏ điều kiện `jig-calm` → Calm vẫn rơi.
- Bỏ kiểm `data-troi === 'autumn'` → Storm có lá.
- Không gỡ phần tử cũ trước khi tạo → hai lớp.
- `pointer-events:auto` → ca CSS đỏ.

**e2e:** Chromium .203: 4 theme × Full/Calm; `elementFromPoint` ở 5 điểm trong vùng lá trả nút hoặc ô của màn, không trả `.au-la i`; click thật vào nút dưới lá có tác dụng. Video 10 s mật độ lá để chốt Q-A2. Ghi `qa/ac-725.md`.

### AC-726 — lá đọng (vo · M)
**Test:** khung_autumn (`check`, ~0,6 s), canvas giả từ `gia_canvas.cjs`, `lcg` hạt giống, phát `animationiteration` trên từng `<i>` bằng `dispatchEvent` của dom_gia.
- `AC-726 p: 1000 lần chạm → số lá giữ trong [60, 200] (p≈0,12); jigLaThu().la ≤ 40 mọi lúc; quá trần bỏ lá cũ nhất (x của lá đầu đổi theo FIFO)`
- `AC-726 mờ dần: vài lá cũ nhất vẽ globalAlpha < 1 khi đầy; mỗi chạm giữ lá vẽ ≤ 1 lần; không vẽ khi đứng yên (không setInterval, không rAF ngoài đoạn quét)`
- `AC-726 ẩn: body.co-nen, data-man=ssh, document.hidden → không giữ lá; luật CSS .au-dong visibility:hidden ở co-nen/SSH (không display:none), cao 24px, z 2, pointer-events none`
  - Khuôn ca AC-676/677 của khung_tuyet_dong:238, :495.
- `AC-726 10 phút mock timer: jigLaThu().la ≤ 40, số phần tử DOM của khối không đổi (~16)`

**Falsifier (đột biến):**
- p = 1 → vượt 200.
- Bỏ trần → la > 40.
- Bỏ kiểm co-nen → giữ lá khi có ngăn kéo.
- `height:28px` → ca CSS đỏ.

**e2e hình học** (Chromium .203): Setup tab Security đang sửa (savebar hiện), Git có ngăn kéo, Jenkins cuộn cuối trang. Đo `rect(.au-dong).top ≥ rect(nút đáy).bottom` hoặc dải ẩn. Không dùng elementFromPoint để chứng minh «nút đáy bấm được» vì nó bỏ qua phần tử pointer-events:none. Ảnh đầy sau `jigLaThu` nạp sẵn. Ghi `qa/ac-726.md`.

### AC-727 — công nhân (vo · M)
**Test:** khung_autumn (`check`, ~0,8 s). Đoạn mốc riêng `// AC-727 quét: bắt đầu` … `// AC-727 quét: hết`, khuôn MOC_QUET của khung_tuyet_dong:116-118.
- `AC-727 hẹn: một setTimeout trong [180000, 360000] ms (random 0 và 0,9999); tới hẹn mà < 5 lá thì bỏ lượt và hẹn lại; dải đầy thì ra ngay`
- `AC-727 jigDonLa(): một lượt, rAF chỉ trong lượt; tua tới ~11 s thì jigLaThu().la = 0, cancelAnimationFrame, 0 rAF chờ; gọi lần hai lúc đang quét không thêm công nhân thứ hai`
  - Đếm rAF đang chờ ≤ 1. Hình người: `arc` đúng một cái mỗi khung.
- `AC-727 sweeper tắt → huỷ hẹn, không ra (jigDonLa trả false); lá vẫn đọng tới trần`
- `AC-727 trang ẩn → 0 hẹn; hiện lại → một hẹn mới, không bù; đang quét mà ẩn trang/co-nen/SSH → huỷ rAF, ẩn ngay, hẹn lại`
- `AC-727 savebar Setup hiện (nút [data-savebar]:not([hidden]) trong khung) → công nhân không ra/ẩn`
- `AC-727 màu chỉ từ token (--au-*, getComputedStyle giả), không màu thô, không svg/Image/url( trong đoạn quét`
  - Khuôn khung_tuyet_dong:697-702. kiem_mau đã cấm màu thô ở shell, ca này chỉ bổ sung cho đoạn quét.

**Falsifier (đột biến):**
- Không xoá lá sau chổi → còn lá sau lượt.
- Không kiểm sweeper → vẫn hiện.
- Không huỷ hẹn ở visibilitychange → vẫn hẹn.
- Bỏ `cancelAnimationFrame` → rAF còn.
- Không chặn lượt chồng → hai `arc`.

**Video:** Chromium .203, một lượt đầy đủ ~11 s (khuôn `ac-679-qa.py`). Thêm ảnh khi savebar hiện. Ghi `qa/ac-727.md`.

### AC-728 — SSH (vo · S; ssh chỉ xác nhận)
**Test:** khung_autumn (`check`, ~0,3 s).
- `AC-728 CSS: html[data-troi="autumn"] body[data-man=ssh] .au-la{z-index:2;pointer-events:none}; .au-dong visibility:hidden ở SSH (không display:none)`
- `AC-728 vào SSH: jigLaThu().la không tăng qua 200 lần chạm; công nhân đang đi thì huỷ rAF ngay; hẹn lùi tới khi rời SSH`
- `AC-728 /ssh/tach: chạy ui/chung.js + ui/theme-dau.js (đúng __CHUNG__ của tach) trên DOM giả theme autumn → 0 phần tử .au-*, không có globalThis.jigDonLa/jigLaThu`
  - Kiểm hành vi, không dò chuỗi.

**Falsifier (đột biến, ghi rõ trong qa):**
- Bỏ luật ẩn `.au-dong` ở SSH → ca CSS đỏ.
- Chuyển khối JS lá sang `ui/chung.js` → ca tach đỏ.
- Bỏ kiểm `data-man` ở chỗ giữ lá → lá tích ngầm.

**e2e:** Chromium .203: `elementFromPoint` ở tâm vùng terminal trả iframe SSH; `getComputedStyle(.au-dong).visibility === 'hidden'`; mở `/ssh/tach?…` ở autumn thì `querySelector('.au-la,.au-dong') === null`. **Mac (Authority):** gõ Telex trong terminal lúc lá rơi, chọn chữ bằng chuột.

### AC-729 — Midnight/Frost/Storm giữ pixel (vo · S, chỉ QA)
**Test tĩnh:** khung_autumn (`check`, ~0,1 s; skip nếu không có mốc, khuôn khung_storm:551-560).
- `AC-729 git diff d7226bb -- ui/theme/frost.css ui/theme/midnight.css ui/theme/storm.css rỗng; ở frost/midnight/storm (leaves/sweeper bật) không có .au-*, không hẹn, jigDonLa không ra`

**Ảnh:** Chromium .203, khuôn AC-660.
- `git worktree add` mốc `d7226bb` ở scratchpad. Hai cầu chỉ-đọc (mốc 8655, HEAD 8656).
- Mọi màn × Midnight/Frost/Storm, chụp mốc₁/HEAD/mốc₂.
- Mặt nạ: `.st-themes` ở Setup › Appearance (miễn trừ, §3). Ngoài mặt nạ phải 0 px trừ nhiễu mốc₁/mốc₂ (đồng hồ Argo, số đếm Git).
- Ghi `qa/ac-729.md`.

**Falsifier:** đột biến autumn.css viết luật không có tiền tố `data-troi` → Frost đổi pixel; ca tĩnh AC-721 (mọi bộ chọn có data-troi) cũng đỏ.

## 2. Test đang ghim sẽ đỏ — sửa ở đâu, ai sửa
Tất cả do **QC sửa trong phiên KIỂM AC-721** và vào cùng commit AC-721. Lead phải khai các tệp này vào scope đơn vị AC-721 trong `.shield/units.toml` lúc giao LÀM.

| Chỗ | Vì sao đỏ | Gây đỏ ở | Sửa |
|---|---|---|---|
| khung_storm:165-168 | lọc CSS trong `ui/` có `data-troi` ngoài storm.css → autumn.css lọt vào | AC-721 (thêm autumn.css) | loại cả `ui/theme/autumn.css`. Ca AC-721 riêng đã kiểm «autumn.css chỉ chạm trang có data-troi autumn» |
| khung_storm:71 (`Object.keys(d)`), :102 (`thuong(d)` nhánh dự phòng), :549 (JSON detail của AC-660) | detail thành 12 khoá | AC-721 | thêm `leaves:true, sweeper:true` vào đúng chỗ thứ tự C-A4 |
| khung_storm:70 | không đỏ (so một tập con khoá) | — | giữ |
| khung_tuyet_dong:15 (`KHOA`), :73, :98 | detail 12 khoá | AC-721 | như trên |
| giao_dien:58 (`MAC` = gdDoc mặc định) | gdSua thêm `leaves`, `sweeper` | AC-721 | thêm `leaves: true, sweeper: true` |
| khung_midnight:451 | detail đủ khoá | AC-721 | chỉ sửa **đúng dòng này, giữ trên một dòng**: khung_storm:558-560 (AC-660) đòi diff với `09a9a18` đúng 2 dòng và dòng đó chứa chuỗi `assert.deepStrictEqual(JSON.parse(JSON.stringify(x.phat)), [{ theme: 'midnight'` |
| man/setup/tests/setup_cau.py:78-80 (AC-655) | `_themes()` theo tên cho ra midnight, autumn, frost, storm ngay khi có autumn.css | AC-721 (chưa có AC-723) | ở AC-721 nới thành thứ tự tương đối (lọc còn midnight/frost/storm thì đúng thứ tự). AC-723 thêm check chặt `== [midnight, frost, storm, autumn]` |
| setup_midnight:1206-1221 | không đỏ nếu autumn.css tránh `.st-*` | — | mở rộng ở AC-724 (thêm `st-leaves`, `st-sweep`) |

Không đỏ, đã soát:
- giao_dien:124 (cắt RAIL_MA→hashMan) và khung_storm:267 (cắt sét→hashMan): khối mới phải đặt **sau** `const hashMan`, theo D-A9.
- khung_tuyet_dong:107 (cắt tuyết→AC-656) và các luật `.fr-dong`.
- setup_midnight:558: fixture không có autumn.
- `kiem_mau.py:47`: autumn.css có `html[data-theme="autumn"]`.

## 3. Miễn trừ
- **M-ST23** (anatomy `div.st-themes>button.st-th-autumn.st-theme`, `label.st-opt.st-(leaves|sweep)`; nhãn Autumn, câu thẻ, Falling leaves, Leaf sweeper, hai câu small, Autumn theme only, Turn on Falling leaves first, Leaves/Sweeper on/off) ghi ở **ba chỗ**:
  1. bảng `MIEN` trong `man/setup/tests/setup_proto.test.cjs` (cạnh M-ST20/21/22 ở :34-40) — QC, trong phiên KIỂM AC-723 (nhãn công tắc bổ sung ở AC-724);
  2. `tests/proto/mien_tru.json` (cạnh M-ST20/21 ở :122-128) — QC, cùng lúc;
  3. §9 PRD midnight (cạnh M-ST19/20) — lead, trước khi giao AC-723, theo tiền lệ Storm.
  - Chữ Q-A6 đổi thì sửa cả ba.
- **Miễn trừ khung `.st-themes` cho AC-729** ghi ở:
  - (a) chính `prd.md` AC-729 (đã có);
  - (b) `qa/ac-729.md`: mặt nạ là bbox `.st-themes` đo bằng getBoundingClientRect ở từng theme, chỉ ở `#setup/appearance`;
  - (c) script `qa/ac-729-qa.py` đặt mặt nạ bằng mã, không bằng toạ độ cứng.
  - Không cần mục trong `mien_tru.json`: đó là miễn trừ so prototype, không phải so mốc.

## 4. Thứ tự gợi ý (mỗi commit `shield check`/`make check` xanh)
1. **AC-721** (vo) → QC KIỂM AC-721, sửa toàn bộ §2 và viết `tests/khung_autumn.test.cjs`, `tests/gia_canvas.cjs`, dòng trong `tests/LOI` → commit chung. Sau commit này autumn.css đã có nhưng Setup chưa có thẻ, vì THEME_ORDER lọc. Không màn nào đổi pixel.
2. **AC-722** (chỉ QA, ảnh), chen ngay sau 721.
3. **AC-723** (setup) → QC: ca setup_midnight, check chặt ở setup_cau, M-ST23 ×2 (lead đã ghi §9 midnight). Chạy `make do-1-1-mac MAN=setup TRANG_THAI=appearance`: lệch chỉ M-ST19..23.
4. **AC-724** (setup), sau 723 (cùng setup.js).
5. **AC-725 → 726 → 727 → 728** (vo, tuần tự vì cùng khối shell.html). Nhánh setup 723→724 chạy song song sau 721; hai bên không chung tệp (vo không chạm `man/setup/**`).
6. **AC-729** cuối cùng (ảnh so `d7226bb`, mặt nạ `.st-themes`).
7. QC CHẠY CHECK một lần cho cả đợt.

Mỗi AC trong khung_autumn có receipt riêng: `node --test --test-name-pattern='AC-72n' tests/khung_autumn.test.cjs`. Đơn vị chỉ khai lúc giao LÀM (bài học 2026-12-08).

## 5. Việc Authority thử trên Mac
- Mật độ lá và nhịp đọng (Q-A2) trong WKWebView.
- Công nhân đi ngang lúc savebar Setup hiện.
- Gõ Telex trong SSH lúc lá rơi.
- CPU khi chạy lâu.
- Lưới 2×2 ở cửa sổ 820 px.

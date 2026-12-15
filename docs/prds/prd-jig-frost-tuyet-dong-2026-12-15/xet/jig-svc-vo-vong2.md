# XÉT vòng 2 — jig-svc-vo (AC-676, AC-677) · 2026-12-15

Worktree `jig-app-td-241` @ a027926. Chỉ đọc mã; có một phép đo Chromium nhỏ (headless, scratchpad) cho thanh dính đáy.

## 0. Kết luận ngắn
- AC-676 làm được trọn trong `shell.html` (khối tuyết `// D-F2, D-F3` … `// AC-656 (theme Storm`) + `tests/khung_tuyet_dong.test.cjs`. Cỡ **M**. Không lõi, không stack, không chủ khác.
- AC-677: **đo được là thanh dính Setup/Git không bị che nhờ hình học**: `.st-savebar`/`.gl-bulk` `position:sticky;bottom:0` dừng ở mép đệm đáy 32 px của `.view` (Chromium: đáy thanh cách đáy iframe đúng 32 px, cả Frost lẫn Midnight). `.ag-jump` nằm trong ngăn kéo log, trên `.ag-lg-foot`, không sát đáy. Chỗ thật sự bị che là **ngăn kéo/hộp thoại** (drawer foot, `.sm-fl-foot` của Secrets dính đáy ngăn kéo) → shell ẩn lớp khi `body.co-nen`. Cách (a) biến thể, **không sửa tệp chủ khác**. Cỡ **S**.
- Hai falsifier trong PRD phải sửa: (1) AC-677 «elementFromPoint trả canvas» **không bao giờ xảy ra** vì canvas `pointer-events:none` bị elementFromPoint bỏ qua; (2) AC-676 cần thêm «lúc đầy vẫn không đều», nếu không heightmap kẹp trần chung sẽ thành dải phẳng 24 px, lại «đều tăm tắp».

## 1. AC-676 — tệp:dòng, tổ chức canvas, tick, hook test

### Sửa ở đâu
| Chỗ | Hiện tại | Đổi |
|---|---|---|
| `shell.html:58-60` | chú thích AC-668 | chú thích AC-676 (canvas, z 2) |
| `shell.html:61` | mặt nạ hạt nới 94% | nới ~97-98% để hạt chạm mặt đống (vẫn chỉ khi `html.jig-tuyet-dong` và ngoài SSH; frost.css không đổi) |
| `shell.html:62-65,69-70` | luật `.fr-dong` scaleY, `::before/::after` radial-gradient, `@keyframes frDong/frDongGo` | xoá; một luật `html[data-theme="frost"] .fr-dong{position:absolute;left:0;bottom:0;width:100%;height:24px;z-index:2;pointer-events:none}` |
| `shell.html:66-68` | SSH `visibility:hidden`, phòng thủ, reduced-motion | giữ nguyên; thêm `body.co-nen .fr-dong{visibility:hidden}` (AC-677) |
| `shell.html:390-404` | `lopDong` là div | `lopDong` là `<canvas class="fr-dong" aria-hidden="true">`, vẫn `tuyet.after(lopDong)`; tạo kèm mảng, gỡ kèm `clearTimeout` |
| `shell.html:393,408` | `veNut` + MutationObserver `data-man` | observer gọi thêm `chay()` (dừng ở SSH, chạy lại khi rời) |
| `shell.html:407` | nút xoá gỡ rồi tạo lại | giữ (phần tử mới, mảng mới); xem Q-V1 về độ cao sau xoá |
| `shell.html:1224` | lệnh «Clear settled snow» | không đổi |
Ước ~100-130 dòng JS mới, nằm trong đúng khối mà `khoiTuyet()` (test :107) cắt, giữ hai mốc chú thích.

### Canvas
- Kích thước: CSS `width:100%;height:24px`; bộ đệm `canvas.width = round(view.clientWidth·r)`, `height = round(24·r)`, `r = min(devicePixelRatio||1, 2)`; `ctx.setTransform(r,0,0,r,0,0)`. Không đặt `style` tay (test AC-669 :274 còn dùng được).
- Mảng: `Float32Array` cột 2 CSS px, `N = ceil(w/2)+1`.
- Resize: `ResizeObserver(#view)` (bọc try; DOM giả không có) → rộng đổi thì **nội suy lại mảng** (không về 0), đổi bộ đệm, vẽ một lần, kể cả khi đã đầy. Đổi DPR khi kéo sang màn hình khác: `matchMedia('(resolution: …dppx)')` change → như resize. Phần này tuỳ chọn.
- Màu: **kiem_mau (AC-260) cấm `#hex`, `rgb(`, `rgba(`, `hsl(` ở mọi dòng shell.html, kể cả JS**. Vậy đọc token: `getComputedStyle(documentElement).getPropertyValue('--fr-snow' | '--accent-2' | '--info-ink')` rồi dùng `globalAlpha` cho độ mờ. Thân gradient `--fr-snow` → `--accent-2`, viền 1 px `--fr-snow` α 1, quầng `shadowColor` `--info-ink` α ~.3, bóng mảnh dưới viền `--info-ink` α .35. Không thêm token: frost.css bị khoá (AC-660, AC-668 :219).

### Mô hình (để «không đều» kể cả lúc đầy)
- Giờ hoạt động `t` cộng **0,5 s mỗi tick** (không đọc đồng hồ tường): ẩn trang hay ở SSH thì không tính giờ, và test chạy tất định.
- Đích trung bình `H(t) = 4 + 16·(1 − e^(−t/300))`. Lượng bồi mỗi tick tỉ lệ phần thiếu `H(t) − mean`, chia 1-3 cục Gauss (σ 2-6 cột, biên độ ≤ .8 px), x chọn theo trọng số `noise(x)` (3 sin lệch pha, pha ngẫu nhiên lúc tạo lớp).
- **Trần riêng từng cột** `tran(x) = 14 + 10·noise(x)`, nằm trong [14, 24]. Kẹp mỗi cột về `[0, tran(x)]`. Lúc đầy là dãy gò cao 14-24 px, không phải dải phẳng.
- Lở: sau mỗi lần bồi, quét trái↔phải lặp tới khi mọi chênh kề ≤ 1,5 px (tối đa 6 lượt). Mỗi lượt chuyển 30-50% phần vượt ngưỡng.
- Nền lúc bật: `cot[i] = 3,5 + noise·1 + random·.3` (≈4 px, std > 0 ngay khung đầu).
- Đầy khi `mean ≥ H∞ − .3` hoặc `t ≥ 1200 s`. Khi đó cờ `day = true`, `clearTimeout`, không hẹn lại.

### Tick
- `setTimeout` nối chuỗi 500 ms, theo khuôn khối sét `shell.html:442-476` (`hen`, `huy`, `visibilitychange`). Không `setInterval`, không `requestAnimationFrame` (test cấm chuỗi rAF trong khối).
- `chay()` hẹn tick khi và chỉ khi: có `lopDong` ∧ `!document.hidden` ∧ `man ≠ ssh` ∧ `!day` ∧ chưa có hẹn.
- Dừng (`hen = null`): gỡ lớp (veTuyet, nút xoá), trang ẩn, vào SSH, đầy. Mỗi tick bồi một lần rồi **vẽ một lần**. Đứng yên thì không vẽ, trừ khi resize.

### Hook test
- `globalThis.jigDongThu = (n = 0) => …` chạy đồng bộ n tick (bồi, rồi vẽ một lần), trả `{cot: Array.from(cot), t, chay: hen !== null, day, r}`. Không có lớp thì trả `null`. QA Chromium tua 15 phút bằng `jigDongThu(1800)` rồi chụp ảnh. Có tiền lệ `jigSetThu` (:473).
- Test đơn vị không cần hook. Truyền vào ngữ cảnh vm: `Math` với `random` LCG có hạt giống, `setTimeout/clearTimeout` của `t.mock.timers`, `document.hidden`, canvas giả có `getContext()` ghi lại lệnh vẽ, `getComputedStyle` trả token, `devicePixelRatio`. Rồi tua `mock.timers.tick(900_000)`.

### Bồi theo chỗ bông `.gan`/`.giua` chạm đáy: khả thi, cỡ +S, đề nghị tách AC-678
- `getComputedStyle(i).boxShadow` trả toạ độ đã đổi sang px (`… 47.4px 328px 0px 0px, …`). Tách bằng `/(-?[\d.]+)px (-?[\d.]+)px/g`; chuỗi màu nằm trong giá trị lúc chạy, không nằm trong mã, nên kiem_mau vẫn xanh.
- Pha lấy từ `i.getAnimations()[0].currentTime`, chu kỳ từ `--fr-t`. `y(τ) = y0 + (τ mod T)/T · innerHeight`. Độ trôi x nội suy từ keyframe frTuyet (±`--fr-troi` ở 25%/75%).
- Mỗi tick xét bông nào vượt `viewH − cot(x)` trong (τtrước, τ] thì bồi tại x đó. Lượng đến khoảng 13/16 + 9/11 ≈ 1,6 bông/giây trên cả bề ngang (lớp xa không tính), nên vẫn cần cục bồi theo noise để bám `H(t)`.
- Rủi ro: định dạng boxShadow khác nhau giữa các engine (WebKit để màu trước). Nếu tách không ra thì lùi về noise thuần. Giữ AC-676 độc lập với phần này.

## 2. AC-677 — z 2 che gì, cách không che thanh dính

### Đo (Chromium headless, CSS thật midnight+frost+ui+setup+git, `.view` 600 px, sau khi animation vào xong)
| Ca | Đáy thanh cách đáy iframe |
|---|---|
| `.st-savebar`, trang dài (setup.css:65 `sticky;bottom:0`) | **32 px** (= đệm `.view`, ui.css:48 `--s-9`, Frost ui.css:312 `32px`) |
| `.gl-bulk`, trang dài (git.css:67) | **32 px** |
| `.st-savebar`, trang ngắn | 415 px |
Lúc animation vào (`stBar`, `glUp`) có một khoảnh khắc thanh nằm ở 18 px. Thân thanh không bao giờ vào dải ≤ 24 px; chỉ phần bóng đổ xuống (`--shadow-3`) chạm mép tuyết. `.ag-jump` (argo.css:171) là `absolute;bottom:12px` trong `.ag-lg-box`, phía trên `.ag-lg-foot`, trong ngăn kéo, nên không sát đáy.

### z 2 che gì, theo từng chỗ
- Nội dung khi đang cuộn giữa trang (dòng bảng, thẻ cuối khung nhìn): bị che 14-24 px với α ≤ .85. Đây là cái giá D-T14 đã duyệt; bấm và cuộn vẫn xuyên qua.
- Thanh cuộn ngang của `.view` nếu trang tràn ngang, và đoạn cuối thanh cuộn dọc: che về hình, kéo vẫn được. Thanh cuộn macOS kiểu overlay chỉ hiện khi cuộn.
- Toast trong iframe (ui.css:185 `.toasts` bottom 20 px): mép dưới chồng ~4 px khi đống cao 24 px. Toast của shell (`.bao-nho`, z 90) nằm trên, không bị gì.
- **Ngăn kéo và hộp thoại của màn** (JIG.drawer jig.js:607, JIG.modal :524): drawer-foot, `.sm-fl-foot` của Secrets (sm.css:208, sticky −16 px, dính đáy ngăn kéo) bị che. Thêm nữa, `body.co-nen #view{z-index:61}` (shell.html:78) đưa cả canvas lên trên nền tối.
- Shell: `.jig-nen` (60), `.bang` (81), `.hd` (55), `.ws-menu` (85), `.bao-nho` (90), viền PROD (100) đều cao hơn, nên không bị che. SSH: lớp vẫn `visibility:hidden`.

### Đề xuất: (a) biến thể, chỉ shell
1. Giữ cột ≤ 24 px < đệm 32 px. Thanh dính đáy của Setup/Git (và mọi `sticky;bottom:0` trong `.view`) không bị che nhờ hình học, không cần khoét.
2. `html[data-theme="frost"] body.co-nen .fr-dong{visibility:hidden}`: hộp thoại hay ngăn kéo mở thì đống ẩn và giữ mảng, đóng lại thì hiện. Có thể dừng tick khi `co-nen` (MutationObserver `class` trên body, cùng observer với `data-man`).
3. Không sửa tệp của setup/git/argo/secret. Test chỉ **đọc** setup.css:65, git.css:67 (`sticky;bottom:0`) và ui.css:48/312 (đệm 32). Chủ màn đổi `bottom` hay đệm thì test đỏ, đúng là cảnh báo.
- Phương án dự phòng (c), nếu Authority muốn khoét cả toast hay nội dung: `ui/jig.js` (của vo) quan sát trong mỗi iframe các phần tử `fixed/sticky` chạm dải 24 px đáy, rồi báo `shellCall('jigDayBan', [[x0,x1]…], W)`; shell hạ các cột dưới đó về 0, dốc 3 cột. Cũng không sửa tệp chủ khác, nhưng cỡ M và thêm MutationObserver ở mọi màn. Chưa cần.
- Phương án (b) (màn báo chiều cao qua postMessage) bắt setup/git/argo sửa tệp, nên loại.
- Lưu ý: `co-nen` có lỗi đã biết ở release/2.4.1 (AC-666: nền chung một `dongNen`, đổi màn không vẽ lại). Nếu lỗi đó chưa vá ở nhánh này thì đống có thể ẩn hoặc hiện lệch theo nền. Không chặn AC-677.

## 3. Test

### Viết lại (`tests/khung_tuyet_dong.test.cjs`)
- :137 (AC-668 cấu trúc): giữ gần hết (một lớp, ngay sau `.fr-tuyet`, phòng thủ lúc nạp/lúc chạy). Đổi `createElement` sang canvas: ngữ cảnh vm thêm `getContext` giả, `setTimeout` giả, `Math`.
- :160 (đổi snow_dong/SSH/storage): giữ. Thêm: tắt rồi bật thì mảng mới; vào SSH thì mảng không đổi qua N tick và `chay=false`; rời SSH thì chạy lại.
- :179 (CSS): **viết lại**. Bỏ `z-index:0`, `transform:scaleY`, `animation:frDong 900s`, keyframes, `::before/::after`, radial-gradient (:183-201). Ghim `z-index:2`, `pointer-events:none`, `height:24px`; giữ SSH visibility (:203-204), phòng thủ (:206-208), reduced-motion, mặt nạ ≥ 94 (:210-213), không svg (:215); thêm `co-nen`.
- :219 (frost.css so mốc 09a9a18): giữ.
- :265 (AC-669 bấm): giữ phần tử mới, focus, storage, không chuyển màn. **Thay :277-280** (keyframes frDong, 900s) bằng: sau bấm mọi cột = 0 (hoặc ≈ nền, tuỳ Q-V1), rồi tick thì tăng lại; hẹn giờ cũ đã huỷ (không có hai chuỗi tick).
- Ca mới cho AC-676: std > 0 lúc tạo; argmax đổi giữa các cửa sổ; max ≤ 24; chênh kề ≤ 1,5; lúc đầy std ≥ 1,5 và `chay=false`; không `requestAnimationFrame`/`setInterval` trong khối; ẩn trang thì `hen` null và `t` không tăng; DPR 3 thì bộ đệm ≤ 2×; resize giữ hình (không về 0); không màu thô.

### Giữ xanh (bẫy)
- `kiem_mau.py`: không `#hex/rgb(/rgba(/hsl(` trong JS canvas → đọc token.
- `kiem_icon.py`: không `<svg`, không `data:image/svg`, không ký tự cấm (mũi tên ngoài `→↑↓…`, khối 2190-21FF trừ tập cho phép) **trong mã ngoài chú thích**.
- `khung_storm.test.cjs:118` và `khung_tuyet_dong:175`: giữ nguyên văn `h.dataset.theme === 'frost' && !h.dataset.troi &&`, giữ `const dong = bat && h.classList.contains('jig-tuyet-dong');`.
- AC-660 (`khung_storm.test.cjs:531`): frost.css không đổi; `khung_midnight.test.cjs` không thêm ca.
- `chon_host.test.cjs:195`: không thêm `data-ico` trong `<aside>` (nút giữ nguyên).
- `khung_midnight.test.cjs:320-349`: chỉ đụng `.fr-dong`, không đụng chuỗi `.fr-tuyet`. `giao_dien.test.cjs:127` (đếm rail) không đổi.
- Trước commit: `node --test $(rg -l "shell\.html" tests/*.cjs)`, `python3 tests/kiem_mau.py`, `python3 tests/kiem_icon.py`.
- QA: `qa/ac-668-qa.py` dùng div và currentTime, cần viết lại thành `qa/ac-676-qa.py` (tua `jigDongThu(1800)`, ảnh lúc tạo/3 phút/15 phút, iframe có thẻ đục để thấy z 2) và `qa/ac-677-qa.py` (trang có `.st-savebar`, `.gl-bulk`; so pixel vùng thanh khi bật/tắt đọng; mở drawer thì lớp hidden).

## 4. AC/falsifier đề nghị chỉnh
**AC-676 thêm hoặc sửa:**
- «cao ban đầu ~4 px» → «lúc bật: trung bình cột ∈ [3, 5] px, std > 0».
- Thêm «lúc đầy: std cột ≥ 1,5 px; max ≤ 24». Falsifier: đầy thành dải phẳng (mọi cột = trần).
- «hai cột kề không chênh quá ngưỡng» → «≤ 1,5 px sau mỗi tick».
- «tick ≤ ~2 Hz» → «setTimeout 500 ms, ≤ 1 hẹn chờ; không rAF/setInterval trong khối; đầy/ẩn trang/SSH/gỡ thì không còn hẹn; 60 s tua sau khi đầy thì 0 lệnh vẽ». Giờ hoạt động tính theo tick (ẩn trang không cộng).
- Thêm «bộ đệm canvas theo DPR ≤ 2; resize rộng giữ hình (nội suy), không về 0».
- Thêm «màu đọc từ token theme (không màu thô, kiem_mau xanh)».
- Q-V1 (hỏi lead/Authority): bấm xoá thì về 0 rồi tích lại từ 0 (thấy rõ đã sạch, PRD «mọi cột 0»), hay về nền 4 px như lúc bật? Đề xuất: **xoá → 0, không tiêm nền**; chỉ lúc bật mới có nền 4 px.

**AC-677 sửa falsifier:**
- Bỏ «elementFromPoint trên nút của thanh trả canvas» (không thể xảy ra vì canvas pointer-events none). Thay bằng: (i) đáy `.st-savebar`/`.gl-bulk` cách đáy iframe ≥ 25 px khi dính (đo Chromium, trang dài); (ii) ảnh vùng thanh giống nhau từng pixel khi bật và tắt Settled snow sau `jigDongThu(1800)`; (iii) mở JIG.drawer/JIG.modal thì `.fr-dong` `visibility:hidden`, đóng thì hiện lại với cùng mảng. Falsifier: thanh có ≥ 1 px nằm trong dải 24 px; ảnh vùng thanh khác; ngăn kéo mở mà đống còn hiện.
- Chủ: **vo** một mình.

**AC-678 (tuỳ chọn, mới):** bồi theo chỗ bông `.gan`/`.giua` chạm đáy. Falsifier: với bông giả chỉ ở x = 100 px, sau N tick đỉnh cao nhất nằm ngoài ±12 px quanh 100. Cỡ S, sau AC-676.

## 5. Cỡ, phạm vi
- AC-676: **M**. AC-677: **S**, cùng shell.html nên làm tuần tự sau AC-676. AC-678: S (tuỳ chọn).
- Không chạm lõi, không thêm thư viện, không đổi CSP (canvas 2D là API có sẵn), không sửa tệp setup/git/argo/secret.

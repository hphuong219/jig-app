# Tuyết đọng Frost: tham khảo sản phẩm cùng loại và phương án vẽ lại

Ngày 2026-12-15. Nghiên cứu, không sửa mã. Nguồn mã đang xét: `jig-app-td-241/shell.html:58-70` (CSS `.fr-dong`, `@keyframes frDong`/`frDongGo`), `shell.html:395-404` (`veTuyet`), tuyết rơi ở `ui/theme/frost.css:150-157`. Ảnh QA: `qa/ac-668-15-phut-day.png`, `qa/ac-668-15-phut.png`.

Authority nhận xét: «hơi xấu», «không thấy hiệu ứng rõ ràng», rồi làm rõ thêm: **«thấy nhưng nó mọc lên đều tăm tắp hiệu ứng xấu»**.

Vậy **lỗi chính là cả dải dâng đều một lượt**: một `scaleY` chung cho cả div, hai gò lớn theo cùng một nhịp. Tuyết tích thật thì **không đều**: đống nhỏ mọc ở chỗ bông chạm, lan ra, lở nhẹ, và mép thay đổi theo thời gian. Độ rõ (phần 0) là yêu cầu thứ hai. Thứ tự xếp hạng ở phần 3 theo đúng ưu tiên này.

---

## 0'. Vì sao «đều tăm tắp»

- `shell.html:62,69`: **một** animation `frDong` `scaleY(.04→1)` `linear` trên cả div. Mọi điểm của mép tăng theo cùng một tỉ lệ, cùng một lúc.
- `shell.html:64-65,70`: hai lớp `::before` và `::after` chỉ khác easing (`ease-out` và `ease-in`), cùng `frDongGo` và cùng 900 s. Năm gò giữ nguyên vị trí và tỉ lệ từ đầu đến cuối; hình dạng mép **không bao giờ đổi**, chỉ phóng to.
- Không có dữ liệu theo vị trí nào (không có mảng cột, không có biến theo đoạn). Vì vậy không thể có «đống mọc chỗ này trước chỗ kia».

Muốn hết «đều tăm tắp» thì cần **trạng thái riêng cho từng vị trí x** (cột hoặc đoạn), mỗi vị trí tăng theo nhịp riêng và ngẫu nhiên, cùng một cơ chế lan hoặc lở giữa các vị trí kề nhau.

---

## 0. Vì sao bản hiện tại khó thấy

Các nguyên nhân dưới đây cộng dồn với nhau. Mức nặng: **A** là chặn hẳn, **B** làm mờ rõ rệt, **C** góp thêm.

| # | Nguyên nhân | Bằng chứng | Mức |
|---|---|---|---|
| 1 | **Mặc định tắt.** `snow_dong` chỉ bật khi đúng `true`, phải vào Setup › Appearance để bật. Authority có thể chưa bật, hoặc đã bật nhưng chưa có Snowfall/Frost thì hàng bị khoá. | `ui/chung.js:166` (`snow_dong:o.snow_dong===true`), AC-671 | A |
| 2 | **Lớp nằm dưới iframe màn (z 0).** Nền trang màn trong suốt nhưng **thẻ thì đục** (`--surface:#16171B`). Đệm đáy `.view` là `--s-9` = 32 px, nhưng đệm đó **chỉ lộ khi cuộn tới cuối trang**. Khi đang cuộn giữa chừng, hoặc trang dài, thẻ và bảng nằm đè lên đáy, nên dải 24 px bị che gần hết. QA chỉ đo với iframe rỗng trong suốt, nên không bắt được ca này. | `ui/ui.css:48`, `ui/theme/midnight.css:93`, `ui/theme/frost.css:17,145`, `qa/ac-668.md` («#view có section.man (iframe trong suốt)») | A |
| 3 | **Bắt đầu gần như bằng 0 và lớn tuyến tính trong 15 phút.** `scaleY(.04)` cho ra ~1 px. Phút thứ 2 cao ~4 px, phút thứ 5 ~9 px, nhưng đó là cao của **đỉnh gò**; phần đặc thì mỏng hơn nhiều vì `linear-gradient(0deg, snow 0 28%, transparent 46%)`. Trong vài phút đầu người dùng không thấy gì cả. | `shell.html:62,65,69` | B |
| 4 | **Độ mờ thấp và mép nhòe.** `::before` có opacity .5, `::after` .82. Mỗi gò radial-gradient đi từ đặc ở 50–52% sang trong suốt ở 70%, tức gần một phần ba bán kính là dải mờ. `scaleY` lại ép dải mờ đó theo chiều dọc, nên mép trông như **sương** hoặc vệt sáng nền, không phải tuyết. Ảnh `ac-668-15-phut-day.png` cho thấy một dải trắng gần đều, mép trên mờ xám, giống thanh cuộn hay quầng sáng; ở ảnh toàn khung `ac-668-15-phut.png` thì hầu như không nhận ra. | `shell.html:64-65` | B |
| 5 | **Không gắn với bông đang rơi.** Mặt nạ hạt `--fr-snow-mask` mờ dần từ 94% về trong suốt ở 100%, nên hạt **biến mất ngay trước khi chạm** lớp đọng. Mắt không nối được «bông rơi» với «tuyết tích», nên dải trắng đứng tách riêng. | `shell.html:61` | C |
| 6 | **Hình dạng quá đều.** Chỉ có 5 gò rộng (30–40% bề ngang), không có chi tiết nhỏ, không có viền sáng, không có bóng hay sắc lạnh. Ở cỡ 24 px, 5 gò rộng trông như một dải phẳng. | `shell.html:64-65` | C |
| 7 | **Ẩn ở màn SSH** (cố ý, D-T10). Nếu Authority thử ở màn SSH thì sẽ không thấy gì. | `shell.html:66` | C |

Hệ quả cho thiết kế: chỉ vẽ đẹp hơn mà **giữ z 0** thì vẫn bị thẻ đục che (nguyên nhân 2). Mọi phương án phải chọn một trong ba cách:
(a) nâng lớp lên trên iframe, có giới hạn;
(b) khoét đáy vùng cuộn của màn để lộ lớp dưới;
(c) đặt tuyết lên khung shell (chỗ không có nội dung màn).

---

## 1. Sản phẩm và mã tham khảo

| Mục | Link | Cách vẽ | Đẹp / xấu | Chi phí |
|---|---|---|---|---|
| **Obsidian «Let It Snow»** (viroforg) | https://github.com/viroforg/obsidian-let-it-snow (mã: `src/snow.ts`), trang plugin https://community.obsidian.md/plugins/let-it-snow | Canvas phủ cửa sổ, `pointer-events:none`. **Heightmap cột 3 px** (`COL_W = 3`): bông chạm đất cộng cao vào cột của nó; mỗi khung các cột kề nhau «chảy» sang nhau nên sườn thoai thoải; `maxDepth` chặn trần. Fill là một path polyline với `linearGradient` dọc, trên đặc hơn dưới (`opacity*1.6` → `opacity*1.1`); nền tối dùng trắng, nền sáng dùng xanh xám `165,185,210`. Không stroke, không bóng. Có chổi chuột hất tuyết và người tuyết. | Gần nhất với Jig: một app làm việc, tuyết tích dần thành **lớp mỏng dọc đáy cửa sổ**, gắn thật với bông rơi. Xấu: mép polyline hơi răng cưa, không có viền sáng. | Vẽ lại toàn canvas **mỗi khung** (rAF). Chế độ tiết kiệm chặn ~30 fps và dừng khi mất focus. Mặc định tốn hơn mức Jig chấp nhận. |
| **Canop/snow** | https://github.com/Canop/snow (mã `snow.js`) | Canvas. `heights[]` **mỗi px một cột**. Bông chạm thì `heights[i] += radius*stickingRatio`; trần `maxHeightRatio` .25 màn hình. Mỗi tick có một lượt san bằng đổi chiều trái/phải (cột cao hơn cột kề quá 1 px thì dồn .7·d sang ba cột kế). Fill polygon trắng trơn, không gradient. | Hình đống tự nhiên (sườn, gò lệch) vì sinh ra từ va chạm thật. Xấu: trắng đặc, phẳng, không khối. | `setTimeout(draw, 25)` ≈ 40 fps, xoá và vẽ cả canvas. 800 hạt. Nặng. |
| **p5 «Falling Snow with Accumulation»** | https://p5-ai-studio.pages.dev/sketchdocs/s/falling-snow-with-accumulation-xelsedai | `snowHeight[]` mỗi px; bông chạm cộng `size/5`; `beginShape/vertex/endShape` trắng trên nền navy. | Minh hoạ thuật toán gọn nhất. Mép bậc thang vì không làm mượt. | Vẽ mỗi khung. |
| **Framer «Real Snow»** | https://www.framer.com/marketplace/components/real-snow/ | Canvas, đống tạo từ **cột**, có «Slide ease» cho bông trượt xuống cột thấp hơn (góc nghỉ). Bông đọng phai rồi bị gỡ sau một thời gian nên đống không cao mãi. Có «Auto pause» khi ra khỏi khung nhìn và trần DPR. | Ý hay: **góc nghỉ** và **phai theo tuổi** (đống «sống»). | Xoá canvas mỗi khung; có các nút để hạ tải. |
| **Snowstorm** (Scott Schiller) | https://www.schillmania.com/projects/snowstorm/ | Mỗi bông là một phần tử DOM chứa ký tự `•`. `snowStick` cho bông **dừng lại ở đáy cửa sổ**; `useMeltEffect` cho bông đọng co lại và phai trước khi tái dùng. `flakesMaxActive` 64, `animationInterval` 33 ms, `freezeOnBlur`. | «Đọng» chỉ là từng chấm nằm rải ở đáy, không thành lớp. Đẹp nhờ **tan dần**; chưa phải đống. | Nhiều phần tử DOM di chuyển cùng lúc. Kiểu cũ, không hợp chạy cả ngày. |
| **xsnow** (X11, kinh điển) | https://sourceforge.net/p/xsnow/ , man page https://www.mankier.com/6/xsnow | Tuyết đọng **trên mép trên các cửa sổ** (dày tối đa mặc định 30 px) và ở đáy màn hình (50 px). Đọng theo chỗ bông chạm. | Cái làm người ta nhớ xsnow là **tuyết nằm trên mép vật thể**, không chỉ ở đáy. Ý này dẫn tới phương án 3. | Ứng dụng native, không áp dụng trực tiếp được. |
| **Snowy** (GNOME Shell) | https://github.com/ExposedCat/snowy | Tuyết rơi trên desktop, «piles on top of windows». | Cùng ý với xsnow: đọng trên mép cửa sổ. | Không đọc được chi tiết kỹ thuật. |
| **tsParticles preset-snow**, **magic-snowflakes** | https://www.npmjs.com/package/@tsparticles/preset-snow , https://www.npmjs.com/package/magic-snowflakes | Chỉ có tuyết rơi; bông ra khỏi đáy thì tái sinh ở trên (`outModes: out`). **Không có tích tụ.** | Không dùng làm mẫu được. | n/a |
| **Google «let it snow»** (2011, nhớ lại, chưa kiểm lại nguồn) | (trang tìm kiếm cũ, không còn chạy) | Gõ «let it snow» thì tuyết rơi và **màn hình đóng băng mờ dần**; kéo chuột để lau kính, có nút «Defrost». | Tích tụ dạng **sương giá phủ kính** chứ không thành đống. Rất dễ thấy, nhưng che nội dung, nên không hợp một công cụ làm việc. | n/a |

Không tìm thấy extension VS Code hay JetBrains nào có tuyết **đọng**; các extension «snow» chỉ có tuyết rơi. App «Snow» trên macOS và các skin Rainmeter cũng không cho kết quả đáng tin về tuyết đọng. Hai CodePen có tên hợp («snow accumulation»: https://codepen.io/nhasdarjian/pen/zYxEzdX , https://codepen.io/hollandblumer/pen/QwEZVYw) không tải được để kiểm mã; tôi ghi lại để chủ màn tự mở nếu cần.

**Điểm chung của các bản làm được việc:** tất cả đều là **canvas 2D + heightmap theo cột + san bằng theo góc nghỉ**. Không bản nào dùng gradient CSS để giả đống.

---

## 2. Điều gì làm tuyết đọng trông thật, dễ thấy trên nền zinc đen, và điều gì làm nó trông rẻ

**Trông thật và dễ thấy:**
1. **Mép trên rõ, sáng nhất.** Tuyết thật nhận sáng ở mặt trên. Một viền 1 px trắng đặc (α ≈ 1) chạy theo mép, ngay dưới là thân hơi tối và lạnh hơn. Trên nền `#16171B` mép đặc là thứ mắt bắt đầu tiên. Mép mờ thì đọc thành sương.
2. **Thân đục, có khối.** Gradient dọc từ trắng hơi xanh (`#F4F8FF` α .95) ở mặt xuống xanh xám lạnh (`#AFC3D9` α .75) ở đáy, có thể thêm một dải bóng xanh lam mảnh ngay dưới viền. Màu xanh lạnh làm tuyết tách khỏi «vệt sáng UI» trắng xám.
3. **Mép không đều ở nhiều tỉ lệ.** Có gò lớn (100–300 px), gợn vừa (20–40 px) và răng nhỏ (2–6 px). Chỉ một tỉ lệ (như 5 gò hiện tại) thì đọc thành hình vẽ.
4. **Quầng sáng mảnh phía trên mép** (glow trắng xanh α .2–.3, 4–8 px). Trên nền tối, quầng làm lớp «nổi» và thấy được từ xa mà không cần dày.
5. **Gắn với bông đang rơi.** Bông phải **chạm** mép rồi mới biến mất, và chỗ chạm nhích cao lên. Đây là khác biệt lớn nhất giữa bản Obsidian/Canop và một dải trang trí.
6. **Lấp lánh thưa.** 5–10 điểm 1 px sáng α .9 đổi chỗ mỗi lần vẽ lại. Rẻ mà gợi «tinh thể».
7. **Thấy ngay rồi mới dày dần.** Có lớp nền 3–5 px ngay từ đầu, lớn nhanh lúc đầu rồi chậm lại (dạng `1 − e^(−t/τ)`), thay vì tuyến tính từ 1 px.

**Trông rẻ:**
- Gò radial-gradient trắng phẳng, mép nhòe, đối xứng, ít gò (đúng bản hiện tại).
- Lớn bằng `scaleY`. Mép bị ép thì viền và chi tiết cũng bị ép theo, nên đống non trông như vệt mờ. Nên **trượt lên** (translateY) hoặc vẽ lại theo cao thật.
- Trắng tinh đặc không sắc độ (Canop, p5): giống thanh hay khối UI.
- Mép bậc thang hoặc răng cưa đều do mỗi cột một đỉnh mà không làm mượt.
- Bông biến mất trước khi tới mặt đống (mặt nạ 94% hiện tại).

---

## 3. Phương án cho Jig (xếp hạng)

Ràng buộc nhắc lại: R1 không thêm thư viện; R2 không đổi CSP; R3 không có `data:image/svg`, không có `<svg` viết tay trong `shell.html` (`tests/kiem_icon.py:47,50` đếm cả hai); R4 lớp không che nút hay thanh (z 0, `pointer-events:none`); R5 nền tối; R6 chạy cả ngày, tránh repaint liên tục; R7 tắt hẳn khi reduced-motion hoặc Calm (và khi Midnight, Storm, tắt Snowfall, như hiện tại).

### Phương án 1 (đề xuất): canvas 2D heightmap, vẽ thưa, gắn với chỗ bông chạm, nâng lên trên nội dung trong một dải mỏng

**Hình:** dải tuyết dọc đáy `#view`, nhấp nhô ở ba tỉ lệ. Mép trên có viền trắng 1 px và quầng xanh trắng mảnh; thân là gradient trắng xanh sang xanh xám lạnh; vài điểm lấp lánh. Ngay khi bật đã cao ~4 px. Sau ~3 phút khoảng 12 px, sau 15 phút chạm trần 20–24 px; đỉnh gò có thể cao hơn trung bình 1.5 lần nhưng vẫn ≤ trần. Bông `.gan` và `.giua` đi hẳn xuống mặt đống rồi mới tắt, chỗ chạm nhích lên.

**Kỹ thuật:**
- Một `<canvas class="fr-dong">` thay cho div. Tạo trong `veTuyet` ở đúng chỗ đang tạo `lopDong`. Kích thước là `#view.clientWidth × 32` CSS px, nhân `devicePixelRatio` (chặn ≤ 2). `ResizeObserver` theo dõi `#view`; khi đổi rộng thì nội suy lại mảng.
- `Float32Array` cao theo cột 2 CSS px (khoảng 600–900 cột).
- **Bồi tuyết:** mỗi 500 ms thêm 1–3 «cục»; mỗi cục là một bump Gauss (σ 2–6 cột, biên độ .2–.8 px) ở x ngẫu nhiên. Để có gò lớn, nhân xác suất chọn x với một noise 1D tần thấp cố định (cộng 3 sin lệch pha, không cần thư viện). Tốc độ bồi giảm theo tổng cao: mục tiêu trung bình `H(t) = 4 + 20·(1 − e^(−t/300s))` px; trước khi vẽ khung đầu, tiêm sẵn nền 4 px có nhiễu.
- **Gắn với bông thật (tuỳ chọn, cỡ +S):** vị trí x của bông lấy được từ chuỗi `box-shadow` của `.fr-tuyet > .gan/.giua` (đọc `getComputedStyle(...).boxShadow` một lần, tách `vw`). Thời điểm chạm suy ra từ chu kỳ `--fr-t`, `--fr-tre` và `--fr-troi` của từng lớp. Đặt các cục bồi đúng x và đúng lúc các bông đó tới đáy. Đồng thời nới `--fr-snow-mask` cho hạt còn đục tới ~98% để chúng chạm mặt tuyết. Làm thế thì có được hiệu ứng «tích theo chỗ bông chạm» mà không phải mô phỏng bông bằng JS.
- **San bằng góc nghỉ:** sau mỗi lần bồi chạy 2 lượt (đổi chiều): nếu chênh giữa hai cột kề > 1.2 px thì chuyển 30% phần chênh. Kẹp mọi cột về `[0, trần]`.
- **Vẽ** chỉ sau mỗi lần bồi, khoảng 2 Hz; không dùng rAF liên tục:
  1. `clearRect`.
  2. Path mép trên bằng `quadraticCurveTo` qua trung điểm các cột (mượt, không răng cưa).
  3. Fill thân bằng `createLinearGradient(0, đỉnh, 0, đáy)`: `rgba(244,248,255,.95)` → `rgba(175,195,217,.75)`.
  4. Stroke mép bằng 1 px `rgba(255,255,255,1)` với `shadowColor rgba(205,225,255,.35)`, `shadowBlur 6`, `shadowOffsetY -1`. Đây là quầng trên nền tối, chỉ tốn lúc vẽ.
  5. Viền tối mảnh: stroke lại cùng path dịch xuống 2 px, `rgba(120,150,185,.35)`, 1 px.
  6. 6–10 điểm lấp lánh 1 px.
- **Nâng lớp:** canvas để `z-index:2`, `pointer-events:none` (giống `.fr-tuyet` ở SSH, `shell.html:56`), cao tối đa 24 px. Phần trên mép hoàn toàn trong suốt. Để giảm che, thân dùng α ≤ .85, nên chữ hay viền nằm dưới vẫn lờ mờ.
- **Che gì:** khoảng 12–24 px đáy của iframe màn đang hiển thị. Khi trang đã cuộn tới cuối thì chỗ đó là đệm 32 px (không che gì). Khi đang cuộn giữa chừng thì che phần dưới thẻ hoặc dòng bảng cuối khung nhìn, và **thanh cuộn ngang** nếu có. `pointer-events:none` nên bấm và cuộn vẫn đi xuyên qua. Cần chủ màn rà màn nào có thanh dính đáy (thanh hành động, chân bảng, toast) để thêm `body[data-man=…] .fr-dong{visibility:hidden}` như SSH, hoặc hạ trần còn 12 px ở màn đó.
- **Biến thể không nâng lớp (chọn nếu Authority không chịu che):** giữ canvas ở z 0, rồi trong CSS chung của màn (`ui/theme/frost.css`, chỉ khi `html.jig-tuyet-dong`) cho `.view` (khối cuộn của trang màn) `mask-image: linear-gradient(180deg,#000 calc(100% - 28px),transparent)`. Mặt nạ cố định theo khung nên nội dung «chìm» dần xuống tuyết ở 28 px đáy, và tuyết lộ ra từ dưới. Đổi lại: (i) lớp `.view` của mỗi iframe phải ghép qua mặt nạ khi cuộn, tốn GPU hơn chút; (ii) cờ `jig-tuyet-dong` phải truyền vào iframe (hiện theme đã truyền qua `theme-dau.js`); (iii) chạm tệp của chủ khác hoặc tệp dùng chung.
- **Tắt:** giữ nguyên các bộ chọn `display:none` ở `shell.html:66-68`. Thêm vào đó, khi lớp bị gỡ hoặc ẩn thì `clearInterval`. Dừng bồi khi `document.hidden` (`visibilitychange`) và khi đang ở SSH.

**Hiệu năng:** mỗi lần vẽ là một path ~800 điểm, một fill, hai stroke trên canvas ~1500×32 (×2 DPR), cỡ < 1 ms. Ở 2 Hz thì repaint chỉ nằm trong một layer nhỏ ở đáy, không đụng iframe. Hết trần (sau ~15 phút) thì **ngừng hẳn timer**; trạng thái đứng yên tốn 0. Không có rAF liên tục. So với Obsidian (60 fps cả màn) và Canop (40 fps) thì rẻ hơn hai bậc.

**Ràng buộc:** R1, R2 và R3 đạt (canvas không cần SVG hay ảnh). R4: **phạm** ở bản nâng z 2. Lớp vẫn không bắt chuột, nhưng che hình đáy màn; cần Authority duyệt đổi D-T (z 0 → z 2), hoặc dùng biến thể mặt nạ (không phạm R4 nhưng chạm tệp dùng chung). R5 đạt. R6 đạt (2 Hz rồi dừng). R7 đạt nếu giữ các bộ chọn hiện có và dọn timer. Test AC-668 hiện ghim `scaleY`, `900s` và radial-gradient nên phải viết lại.

**Cỡ:** **M** (một khối JS ~80–120 dòng trong `shell.html`, CSS ~6 dòng, viết lại test AC-668 và QA). Phần gắn bông thật cộng thêm S. Biến thể mặt nạ chạm thêm `ui/theme/frost.css` hoặc CSS màn, có thể vượt S và chạm chủ khác.

**Đáp đúng điểm chê «đều tăm tắp»:** cao là mảng theo cột, chỉ tăng ở chỗ có cục bồi, và mỗi cục bồi rơi ở x khác nhau, cỡ khác nhau. Diễn biến:
1. đầu tiên mọc những **đống nhỏ rời** (σ vài cột);
2. lượt san bằng góc nghỉ làm đống **lan và lở** sang hai bên;
3. noise tần thấp làm một số vùng tích nhanh hơn, thành **gò lớn hình thành dần**, không định trước;
4. lấp lánh và các cục mới làm mép **đổi liên tục** cho tới khi chạm trần.

Để đống «sống» sau khi đầy (tuỳ chọn): mỗi 30–60 s lấy bớt một ít ở một cột ngẫu nhiên (gió thổi hoặc tan, như «Slide ease» và «phai theo tuổi» của Framer Real Snow), rồi vẽ lại một lần. Chi phí gần như 0.

### Phương án 2: nhiều đoạn CSS, mỗi đoạn tự tăng theo nhịp riêng (không vẽ bằng JS)

Phương án dự phòng khi không muốn có canvas. Đổi bản «một div `scaleY` đều» thành **N đoạn nhỏ, mỗi đoạn một nhịp**.

**Hình:** dọc đáy có 32–48 «ụ» chồng mép nhau. Mỗi ụ mọc lên vào thời điểm riêng, với tốc độ và cao cuối riêng, nên mép **nhấp nhô và đổi theo thời gian**: chỗ này đã thành gò khi chỗ kia mới lấm tấm. Không có lan hay lở thật giữa các ụ.

**Kỹ thuật:**
- JS trong `veTuyet` tạo `div.fr-dong` chứa N `<i>`. Mỗi `<i>` có `left` ngẫu nhiên (phủ kín, chồng nhau 30–50%), `width` 3–9% bề ngang, và các biến `--h` (cao cuối 10–24 px), `--t` (thời gian 300–1200 s), `--tre` (trễ âm hoặc dương 0–300 s, để có ụ mọc trước ụ mọc sau). Seed cố định theo phiên.
- Mỗi `<i>` là một ụ: `border-radius: 50% 50% 0 0 / 100% 100% 0 0`, nền `linear-gradient(180deg,#F4F8FF,#AFC3D9cc)`, viền trên `box-shadow: inset 0 1px 0 #fff`.
- Animation **`transform: translateY(100%) → translateY(calc(100% - var(--h)))`** (trượt lên, không ép, nên mép và viền giữ nét), với `steps(24)` cho nhịp «từng nhúm». Hoặc dùng `scaleY` riêng cho từng ụ: ép một ụ nhỏ thì không lộ như ép cả dải.
- Chồng 2 hàng ụ, hàng sau mờ .6 và lệch x, để có chiều sâu. Phải dùng mép nét, không dùng radial mờ.
- Quầng trên nền tối: `filter: drop-shadow(0 0 4px #cfe2ff55)` trên div cha (xem phần hiệu năng).

**Hiệu năng:** N ≤ 48 phần tử, mỗi phần tử có animation `transform` chạy trên compositor; với `steps` thì mỗi ụ chỉ đổi khoảng 24 lần trong 15 phút. Filter trên cha có thể buộc rasterize lại mỗi khi một ụ nhích; nếu đo thấy đắt trên WKWebView thì bỏ filter, chỉ giữ viền inset. Hết animation (`forwards`) thì đứng yên, tốn 0.

**Ràng buộc:** R1–R3 đạt, R5–R7 đạt. R4: như phương án 1 (muốn thấy rõ khi thẻ đè thì phải nâng z hoặc dùng mặt nạ `.view`).

**Cỡ:** **S/M**. Yếu hơn phương án 1: không gắn với chỗ bông chạm, không lan hay lở thật, và nhìn kỹ vẫn thấy «các viên ụ».

### Phương án 2b: nâng cấp CSS một khối (mask nhiều chu kỳ, translateY). KHÔNG khuyến nghị nữa

Bản này vẫn **dâng đều một lượt**, chỉ đẹp hơn ở mép, nên không giải quyết lời chê chính. Giữ lại phần mô tả bên dưới để tham khảo kỹ thuật mép, viền và quầng.

**Hình:** dải tuyết có mép **nét**, gợn nhiều tỉ lệ, viền sáng và quầng, thân trắng xanh. Ngay từ đầu cao 4 px, rồi trồi lên.

**Kỹ thuật:**
- Thân là `linear-gradient(180deg, #F4F8FF 0, #DCE7F3 30%, #AFC3D9cc 100%)` (bỏ hết radial mờ).
- **Mép:** `mask-image` ghép 3 lớp `radial-gradient(circle at 50% 100%, #000 69%, transparent 71%)` (chuyển mép ~2% nên nét) có chu kỳ lệch nhau, ví dụ `0 100%/37px 10px repeat-x`, `11px 100%/113px 18px repeat-x`, `0 100%/263px 24px repeat-x`, cùng một `linear-gradient` đặc cho phần đáy, `mask-composite: add`. Ba chu kỳ nguyên tố cùng nhau nên mép trông «ngẫu nhiên» trên bề ngang app. `-webkit-mask-*` hợp với WKWebView.
- **Viền và quầng:** đặt `filter: drop-shadow(0 -1px 0 #fff) drop-shadow(0 0 6px #cfe2ff66)` trên **phần tử cha không biến đổi**; phần tử con mang mask. Filter chỉ rasterize lại khi con đổi.
- **Lớn lên:** thay `scaleY` bằng `transform: translateY(…)` của con (cao cố định 24 px) trong cha `overflow:hidden`, từ `translateY(20px)` (lộ 4 px) về 0 trong 900 s với `cubic-bezier(.2,.7,.3,1)` (nhanh đầu, chậm cuối). Mép giữ nguyên độ nét suốt quá trình. Lưu ý: con transform bên trong cha có filter thì WebKit có thể phải rasterize lại drop-shadow mỗi khung. Nếu đo thấy đắt thì dùng `steps(60)` cho animation (mỗi 15 s nhích một lần).
- Nới `--fr-snow-mask` tới ~98% để hạt chạm mặt tuyết. Không thật sự «tích theo chỗ chạm».
- **Nâng lớp:** cùng lựa chọn như phương án 1 (z 2 trong dải ≤ 24 px, hoặc biến thể mặt nạ `.view`). Giữ z 0 thì vẫn khó thấy khi thẻ che.

**Hiệu năng:** tốt nếu dùng `steps()`. Với animation liên tục, translateY chạy trên compositor, nhưng drop-shadow trên cha có thể buộc vẽ lại. Phải đo trên WKWebView.

**Ràng buộc:** R1, R2 đạt. R3 đạt (mask bằng gradient, không phải `data:image/svg`). R4 như phương án 1. R5, R7 đạt. R6 đạt nếu dùng `steps`.

**Cỡ:** **S** (chỉ CSS ở `shell.html:61-70` và test). Đổi lại, đẹp kém phương án 1: mép vẫn có tính chu kỳ, không gắn với bông, không lấp lánh.

### Phương án 3: tuyết đọng trên khung shell thay vì đáy nội dung (kiểu xsnow / Snowy)

**Hình:** một lớp tuyết mỏng 4–8 px «đắp» trên **mép trên của thanh đầu trang** (topbar) và đọng ở **đáy rail điều hướng** bên trái, có thể thêm đáy cửa sổ dưới rail. Như tuyết đọng trên mái và bậu cửa: dễ thấy vì nằm trên chrome, không bị nội dung màn che.

**Kỹ thuật:** dùng lại bộ vẽ canvas của phương án 1 (heightmap, viền, quầng), áp lên 1–2 canvas nhỏ gắn vào phần tử shell. Hoặc rẻ hơn, dùng mask CSS của phương án 2 trên `::after` của `.topbar` và `.rail`. Trần thấp (6–8 px) vì chrome chật.

**Nâng lớp:** không cần nâng trên nội dung màn, vì chrome do shell sở hữu và không có iframe đè. Phải tránh che nút rail và nút đầu trang: chỉ vẽ ở phần đệm hoặc mép ngoài.

**Ràng buộc:** R1–R3, R5–R7 đạt. R4 đạt nếu đặt đúng chỗ đệm. Nhưng phương án này **đổi ý FR-307/D-T** (tuyết ở đáy `#view`), nên cần quay lại PRD; chạm khung (`jig-svc-vo`), có thể chạm AC-669 (nút xoá ở rail).

**Cỡ:** **M** (đổi PRD + vẽ). Nên xem là phần bổ sung cho phương án 1, không phải thay thế.

### Xếp hạng

1. **Phương án 1 (canvas heightmap):** tích **không đều thật** (đống nhỏ mọc theo chỗ bông chạm, lan và lở theo góc nghỉ, mép đổi liên tục). Đây là cách mọi bản tham khảo làm. Nhẹ: cập nhật ~2 Hz, ngừng hẳn khi đầy. Cần Authority chọn giữa z 2 trong dải ≤ 24 px và mặt nạ `.view`.
2. **Phương án 2 (nhiều ụ CSS mỗi ụ một nhịp):** hết «đều tăm tắp» mà không cần canvas, cỡ S/M, nhưng không lan hay lở thật và không gắn với bông.
3. **Phương án 3 (tuyết trên chrome):** dễ thấy nhất mà không che nội dung, nhưng đổi phạm vi PRD. Nên coi là phần bổ sung.
- Phương án 2b (một khối CSS) bị loại vì vẫn dâng đều.

**Bất kể chọn phương án nào**, nên làm kèm (cỡ XS, cũng cần Authority duyệt):
- bật `snow_dong` mặc định khi đang ở Frost + Snowfall, hoặc hiện gợi ý trong Setup;
- có lớp nền ban đầu ≥ 4 px (không bắt đầu từ 1 px);
- QA lại với **màn có thẻ đục và nội dung đang cuộn giữa chừng**, không chỉ với iframe rỗng.
